let currentMode = 'login';
let currentUser = null;
let currentProfile = null;

const $ = (id) => document.getElementById(id);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pkr = (n) => Number(n || 0).toLocaleString('en-PK');
const INPUT = 'w-full px-3.5 py-2.5 rounded-lg bg-slate-950 border border-slate-800 text-white focus:outline-none focus:border-emerald-500';
const CARD = 'bg-slate-900 border border-slate-800 rounded-2xl p-6';
const ROW = 'p-3.5 rounded-xl bg-slate-950 border border-slate-800 flex justify-between items-center gap-3';

function statusStyle(s) {
  const k = String(s || '').toLowerCase();
  if (k === 'paid') return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30';
  if (k === 'overdue') return 'bg-red-500/10 text-red-400 border-red-500/30';
  return 'bg-amber-500/10 text-amber-400 border-amber-500/30';
}

function setMsg(text, isError = false) {
  const m = $('auth-msg');
  m.textContent = text;
  m.className = `text-xs text-center mt-4 ${isError ? 'text-red-400' : 'text-emerald-400'}`;
}

function switchAuthTab(mode) {
  currentMode = mode;
  const on = 'w-1/2 py-2 text-sm font-medium rounded-md bg-emerald-500 text-slate-950';
  const off = 'w-1/2 py-2 text-sm font-medium rounded-md text-slate-400';
  setMsg('');
  $('signup-fields').classList.toggle('hidden', mode !== 'signup');
  $('auth-btn').textContent = mode === 'signup' ? 'Create RentVault Account' : 'Login';
  $('tab-signup').className = mode === 'signup' ? on : off;
  $('tab-login').className = mode === 'signup' ? off : on;
}

async function handleAuth(e) {
  e.preventDefault();
  const btn = $('auth-btn');
  setMsg('Processing...');
  btn.disabled = true;

  try {
    const email = $('email').value.trim();
    const password = $('password').value;

    if (currentMode === 'signup') {
      const full_name = $('full_name').value.trim();
      const phone_whatsapp = $('phone_whatsapp').value.replace(/\D/g, '');
      const role = $('role').value === 'owner' ? 'owner' : 'tenant';

      if (!full_name) return setMsg('Please enter your full name.', true);
      if (password.length < 6) return setMsg('Password must be at least 6 characters.', true);

      const { data, error } = await supabaseClient.auth.signUp({
        email,
        password,
        options: { data: { full_name, phone_whatsapp, role } }
      });

      if (error) return setMsg(`Signup Error: ${error.message}`, true);

      // Supabase returns no error and an empty identities list for an email that already exists
      if (data.user && data.user.identities && data.user.identities.length === 0) {
        return setMsg('This email is already registered. Please log in.', true);
      }

      if (data.session) {
        await checkSession(); // email confirmation is off: user is already logged in
      } else {
        switchAuthTab('login'); // must run BEFORE setMsg, it clears the message
        setMsg('Account created! Check your email to confirm it, then log in.');
      }
    } else {
      const { error } = await supabaseClient.auth.signInWithPassword({ email, password });
      if (error) return setMsg(`Login Error: ${error.message}`, true);
      setMsg('');
      await checkSession();
    }
  } catch (err) {
    setMsg(`Unexpected Error: ${err.message || err}`, true);
  } finally {
    btn.disabled = false;
  }
}

function showAuth() {
  $('auth-section').classList.remove('hidden');
  $('dashboard-section').classList.add('hidden');
  $('nav-actions').classList.add('hidden');
}

async function loadProfile(user) {
  const { data, error } = await supabaseClient.from('profiles').select('*').eq('id', user.id).maybeSingle();
  if (error) throw error;
  if (data) return data;

  // No profile row (e.g. the DB trigger is missing): create one. Role is never admin from the client.
  const meta = user.user_metadata || {};
  const { data: created, error: insErr } = await supabaseClient
    .from('profiles')
    .insert({
      id: user.id,
      full_name: meta.full_name || user.email,
      phone_whatsapp: meta.phone_whatsapp || null,
      role: meta.role === 'owner' ? 'owner' : 'tenant'
    })
    .select()
    .single();
  if (insErr) throw insErr;
  return created;
}

async function checkSession() {
  const { data: { session } } = await supabaseClient.auth.getSession();
  if (!session) {
    showAuth();
    return;
  }

  currentUser = session.user;
  try {
    currentProfile = await loadProfile(currentUser);
  } catch (err) {
    console.error('Profile error:', err);
    showAuth();
    setMsg(`Could not load your profile: ${err.message}`, true);
    await supabaseClient.auth.signOut();
    return;
  }

  $('auth-section').classList.add('hidden');
  $('dashboard-section').classList.remove('hidden');
  $('nav-actions').classList.remove('hidden');
  $('user-badge').textContent = `${currentProfile.role} Portal`;
  $('welcome-title').textContent = `Assalam-o-Alaikum, ${currentProfile.full_name || ''}`;

  renderDashboard(currentProfile.role);
}

async function renderDashboard(role) {
  const actions = $('quick-actions');
  const content = $('dashboard-content');
  actions.innerHTML = '';
  content.innerHTML = '<p class="text-sm text-slate-500">Loading...</p>';

  try {
    if (role === 'admin') {
      actions.innerHTML = `<span class="px-4 py-2 rounded-lg bg-purple-500/10 text-purple-400 border border-purple-500/30 font-semibold text-sm">Super Admin Control</span>`;
      const count = async (r) => {
        let q = supabaseClient.from('profiles').select('*', { count: 'exact', head: true });
        if (r) q = q.eq('role', r);
        const { count: c, error } = await q;
        if (error) throw error;
        return c || 0;
      };
      const [users, owners, tenants] = await Promise.all([count(), count('owner'), count('tenant')]);

      content.innerHTML = `
        <div class="${CARD} md:col-span-2">
          <h3 class="text-lg font-bold text-white mb-4">Admin System Overview</h3>
          <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div class="p-4 rounded-xl bg-slate-950 border border-slate-800"><p class="text-xs text-slate-400">Total Users</p><p class="text-2xl font-bold text-white">${users}</p></div>
            <div class="p-4 rounded-xl bg-slate-950 border border-slate-800"><p class="text-xs text-slate-400">Total Owners</p><p class="text-2xl font-bold text-emerald-400">${owners}</p></div>
            <div class="p-4 rounded-xl bg-slate-950 border border-slate-800"><p class="text-xs text-slate-400">Total Tenants</p><p class="text-2xl font-bold text-amber-400">${tenants}</p></div>
          </div>
        </div>`;
    } else if (role === 'owner') {
      actions.innerHTML = `<button onclick="openAddProperty()" class="px-4 py-2 rounded-lg bg-emerald-500 text-slate-950 font-semibold text-sm hover:bg-emerald-400">+ Add Property</button>`;
      const [p, r] = await Promise.all([
        supabaseClient.from('properties').select('*').eq('owner_id', currentUser.id),
        supabaseClient.from('rent_records').select('*').order('due_date', { ascending: false })
      ]);
      if (p.error) throw p.error;
      if (r.error) throw r.error;
      const properties = p.data || [];
      const rents = r.data || [];

      content.innerHTML = `
        <div class="${CARD}">
          <h3 class="text-lg font-bold text-white mb-4">Your Properties (${properties.length})</h3>
          <div class="space-y-3">
            ${properties.length ? properties.map((x) => `
              <div class="${ROW}">
                <div><p class="font-semibold text-white">${esc(x.name)}</p><p class="text-xs text-slate-400">${esc(x.address)}, ${esc(x.city)}</p></div>
                <span class="text-xs text-emerald-400 font-medium">Active</span>
              </div>`).join('') : '<p class="text-sm text-slate-500">No properties added yet.</p>'}
          </div>
        </div>
        <div class="${CARD}">
          <h3 class="text-lg font-bold text-white mb-4">Rent Ledger & Receipts (${rents.length})</h3>
          <div class="space-y-3">
            ${rents.length ? rents.map((x) => `
              <div class="${ROW}">
                <div>
                  <p class="font-semibold text-white">PKR ${pkr(x.total_amount_pkr)}</p>
                  <p class="text-xs text-slate-400">Due: ${esc(x.due_date)} • <span class="uppercase">${esc(x.status)}</span></p>
                </div>
                <button onclick="sendWhatsAppReminder('${esc(x.total_amount_pkr)}', '${esc(x.due_date)}')" class="text-xs px-3 py-1.5 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">WhatsApp</button>
              </div>`).join('') : '<p class="text-sm text-slate-500">No rent records.</p>'}
          </div>
        </div>`;
    } else {
      const { data, error } = await supabaseClient.from('rent_records').select('*').eq('tenant_id', currentUser.id).order('due_date', { ascending: false });
      if (error) throw error;
      const rents = data || [];

      content.innerHTML = `
        <div class="${CARD} md:col-span-2">
          <h3 class="text-lg font-bold text-white mb-4">My Rent Invoices & Digital Receipts</h3>
          <div class="space-y-3">
            ${rents.length ? rents.map((x) => `
              <div class="${ROW}">
                <div><p class="font-semibold text-white">PKR ${pkr(x.total_amount_pkr)}</p><p class="text-xs text-slate-400">Due Date: ${esc(x.due_date)}</p></div>
                <span class="text-xs px-3 py-1 rounded-full border uppercase ${statusStyle(x.status)}">${esc(x.status)}</span>
              </div>`).join('') : '<p class="text-sm text-slate-500">No active invoices assigned yet.</p>'}
          </div>
        </div>`;
    }
  } catch (err) {
    console.error('Dashboard error:', err);
    content.innerHTML = `<div class="${CARD} md:col-span-2"><p class="text-sm text-red-400">Could not load data: ${esc(err.message)}</p></div>`;
  }
}

// In-page form instead of prompt(), which many in-app browsers (WhatsApp, Facebook) block
function openAddProperty() {
  if ($('prop-modal')) return;
  const el = document.createElement('div');
  el.id = 'prop-modal';
  el.className = 'fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4';
  el.innerHTML = `
    <form id="prop-form" class="w-full max-w-sm bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
      <h3 class="text-lg font-bold text-white">Add Property</h3>
      <input id="prop-name" required placeholder="Property / Building Name" class="${INPUT}" />
      <input id="prop-address" required placeholder="Full Address" class="${INPUT}" />
      <input id="prop-city" required value="Karachi" placeholder="City" class="${INPUT}" />
      <p id="prop-err" class="text-xs text-red-400"></p>
      <div class="flex gap-3">
        <button type="button" id="prop-cancel" class="w-1/2 py-2.5 rounded-lg border border-slate-700 text-slate-300">Cancel</button>
        <button type="submit" id="prop-save" class="w-1/2 py-2.5 rounded-lg bg-emerald-500 text-slate-950 font-semibold">Save</button>
      </div>
    </form>`;
  document.body.appendChild(el);
  $('prop-name').focus();
  $('prop-cancel').onclick = () => el.remove();

  $('prop-form').onsubmit = async (ev) => {
    ev.preventDefault();
    const save = $('prop-save');
    save.disabled = true;
    const { error } = await supabaseClient.from('properties').insert({
      owner_id: currentUser.id,
      name: $('prop-name').value.trim(),
      address: $('prop-address').value.trim(),
      city: $('prop-city').value.trim()
    });
    if (error) {
      $('prop-err').textContent = error.message;
      save.disabled = false;
    } else {
      el.remove();
      renderDashboard(currentProfile.role);
    }
  };
}

function sendWhatsAppReminder(amount, dueDate) {
  const text = encodeURIComponent(`Assalam-o-Alaikum! RentVault Reminder: Your rent of PKR ${pkr(amount)} is due on ${dueDate}.`);
  window.open(`https://wa.me/?text=${text}`, '_blank');
}

async function logout() {
  await supabaseClient.auth.signOut();
  currentUser = null;
  currentProfile = null;
  await checkSession();
}

checkSession();
