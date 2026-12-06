let currentMode = 'login';
let currentUser = null;
let currentProfile = null;

function switchAuthTab(mode) {
  currentMode = mode;
  const signupFields = document.getElementById('signup-fields');
  const btn = document.getElementById('auth-btn');
  const tabLogin = document.getElementById('tab-login');
  const tabSignup = document.getElementById('tab-signup');
  document.getElementById('auth-msg').textContent = '';

  if (mode === 'signup') {
    signupFields.classList.remove('hidden');
    btn.textContent = 'Create RentVault Account';
    tabSignup.className = 'w-1/2 py-2 text-sm font-medium rounded-md bg-emerald-500 text-slate-950';
    tabLogin.className = 'w-1/2 py-2 text-sm font-medium rounded-md text-slate-400';
  } else {
    signupFields.classList.add('hidden');
    btn.textContent = 'Login';
    tabLogin.className = 'w-1/2 py-2 text-sm font-medium rounded-md bg-emerald-500 text-slate-950';
    tabSignup.className = 'w-1/2 py-2 text-sm font-medium rounded-md text-slate-400';
  }
}

async function handleAuth(e) {
  e.preventDefault();
  const msg = document.getElementById('auth-msg');
  const btn = document.getElementById('auth-btn');
  msg.textContent = 'Processing...';
  btn.disabled = true;

  try {
    const email = document.getElementById('email').value.trim();
    const password = document.getElementById('password').value;

    if (currentMode === 'signup') {
      const full_name = document.getElementById('full_name').value.trim();
      const phone_whatsapp = document.getElementById('phone_whatsapp').value.trim();
      const role = document.getElementById('role').value;

      const { error } = await supabaseClient.auth.signUp({
        email,
        password,
        options: { data: { full_name, phone_whatsapp, role } }
      });

      if (error) {
        msg.textContent = `Signup Error: ${error.message}`;
      } else {
        msg.textContent = 'Account created successfully! Now login.';
        switchAuthTab('login');
      }
    } else {
      const { error } = await supabaseClient.auth.signInWithPassword({ email, password });
      if (error) {
        msg.textContent = `Login Error: ${error.message}`;
      } else {
        msg.textContent = '';
        await checkSession();
      }
    }
  } catch (err) {
    msg.textContent = `Unexpected Error: ${err.message || err}`;
  } finally {
    btn.disabled = false;
  }
}

async function checkSession() {
  const { data: { session } } = await supabaseClient.auth.getSession();
  if (!session) {
    document.getElementById('auth-section').classList.remove('hidden');
    document.getElementById('dashboard-section').classList.add('hidden');
    document.getElementById('nav-actions').classList.add('hidden');
    return;
  }

  currentUser = session.user;
  const { data: profile } = await supabaseClient
    .from('profiles')
    .select('*')
    .eq('id', currentUser.id)
    .single();

  if (!profile) return;

  currentProfile = profile;
  document.getElementById('auth-section').classList.add('hidden');
  document.getElementById('dashboard-section').classList.remove('hidden');
  document.getElementById('nav-actions').classList.remove('hidden');
  document.getElementById('user-badge').textContent = `${profile.role} Portal`;
  document.getElementById('welcome-title').textContent = `Assalam-o-Alaikum, ${profile.full_name}`;

  renderDashboard(profile.role);
}

async function renderDashboard(role) {
  const actions = document.getElementById('quick-actions');
  const content = document.getElementById('dashboard-content');
  actions.innerHTML = '';
  content.innerHTML = '';

  if (role === 'admin') {
    actions.innerHTML = `<span class="px-4 py-2 rounded-lg bg-purple-500/10 text-purple-400 border border-purple-500/30 font-semibold text-sm">Super Admin Control</span>`;
    const { count: totalUsers } = await supabaseClient.from('profiles').select('*', { count: 'exact', head: true });
    const { count: totalOwners } = await supabaseClient.from('profiles').select('*', { count: 'exact', head: true }).eq('role', 'owner');
    const { count: totalTenants } = await supabaseClient.from('profiles').select('*', { count: 'exact', head: true }).eq('role', 'tenant');

    content.innerHTML = `
      <div class="bg-slate-900 border border-slate-800 rounded-2xl p-6 md:col-span-2">
        <h3 class="text-lg font-bold text-white mb-4">Admin System Overview</h3>
        <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div class="p-4 rounded-xl bg-slate-950 border border-slate-800"><p class="text-xs text-slate-400">Total Users</p><p class="text-2xl font-bold text-white">${totalUsers || 0}</p></div>
          <div class="p-4 rounded-xl bg-slate-950 border border-slate-800"><p class="text-xs text-slate-400">Total Owners</p><p class="text-2xl font-bold text-emerald-400">${totalOwners || 0}</p></div>
          <div class="p-4 rounded-xl bg-slate-950 border border-slate-800"><p class="text-xs text-slate-400">Total Tenants</p><p class="text-2xl font-bold text-amber-400">${totalTenants || 0}</p></div>
        </div>
      </div>
    `;
  } else if (role === 'owner') {
    actions.innerHTML = `<button onclick="addPropertyPrompt()" class="px-4 py-2 rounded-lg bg-emerald-500 text-slate-950 font-semibold text-sm hover:bg-emerald-400">+ Add Property</button>`;
    const { data: properties } = await supabaseClient.from('properties').select('*');
    const { data: rents } = await supabaseClient.from('rent_records').select('*').order('due_date', { ascending: false });

    content.innerHTML = `
      <div class="bg-slate-900 border border-slate-800 rounded-2xl p-6">
        <h3 class="text-lg font-bold text-white mb-4">Your Properties (${properties?.length || 0})</h3>
        <div class="space-y-3">
          ${(properties && properties.length) ? properties.map(p => `
            <div class="p-3.5 rounded-xl bg-slate-950 border border-slate-800 flex justify-between items-center">
              <div><p class="font-semibold text-white">${p.name}</p><p class="text-xs text-slate-400">${p.address}, ${p.city}</p></div>
              <span class="text-xs text-emerald-400 font-medium">Active</span>
            </div>
          `).join('') : '<p class="text-sm text-slate-500">No properties added yet.</p>'}
        </div>
      </div>
      <div class="bg-slate-900 border border-slate-800 rounded-2xl p-6">
        <h3 class="text-lg font-bold text-white mb-4">Rent Ledger & Receipts (${rents?.length || 0})</h3>
        <div class="space-y-3">
          ${(rents && rents.length) ? rents.map(r => `
            <div class="p-3.5 rounded-xl bg-slate-950 border border-slate-800 flex justify-between items-center">
              <div><p class="font-semibold text-white">PKR ${r.total_amount_pkr}</p><p class="text-xs text-slate-400">Due: ${r.due_date} • Status: ${r.status}</p></div>
              <button onclick="sendWhatsAppReminder('${r.total_amount_pkr}', '${r.due_date}')" class="text-xs px-3 py-1.5 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">WhatsApp</button>
            </div>
          `).join('') : '<p class="text-sm text-slate-500">No rent records.</p>'}
        </div>
      </div>
    `;
  } else {
    const { data: rents } = await supabaseClient.from('rent_records').select('*').eq('tenant_id', currentUser.id);
    content.innerHTML = `
      <div class="bg-slate-900 border border-slate-800 rounded-2xl p-6 md:col-span-2">
        <h3 class="text-lg font-bold text-white mb-4">My Rent Invoices & Digital Receipts</h3>
        <div class="space-y-3">
          ${(rents && rents.length) ? rents.map(r => `
            <div class="p-4 rounded-xl bg-slate-950 border border-slate-800 flex justify-between items-center">
              <div><p class="font-semibold text-white">PKR ${r.total_amount_pkr}</p><p class="text-xs text-slate-400">Due Date: ${r.due_date}</p></div>
              <span class="text-xs px-3 py-1 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/30 uppercase">${r.status}</span>
            </div>
          `).join('') : '<p class="text-sm text-slate-500">No active invoices assigned yet.</p>'}
        </div>
      </div>
    `;
  }
}

async function addPropertyPrompt() {
  const name = prompt('Property / Building Name:');
  if (!name) return;
  const address = prompt('Full Address:');
  const city = prompt('City:', 'Karachi');
  const { error } = await supabaseClient.from('properties').insert({
    owner_id: currentUser.id,
    name,
    address: address || 'Main Boulevard',
    city: city || 'Karachi'
  });
  if (error) alert(error.message);
  else renderDashboard(currentProfile.role);
}

function sendWhatsAppReminder(amount, dueDate) {
  const text = encodeURIComponent(`Assalam-o-Alaikum! RentVault Reminder: Your rent of PKR ${amount} is due on ${dueDate}.`);
  window.open(`https://wa.me/?text=${text}`, '_blank');
}

async function logout() {
  await supabaseClient.auth.signOut();
  checkSession();
}

checkSession();
