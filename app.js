// =====================================================
// RENTVAULT - APPLICATION JAVASCRIPT
// Supabase Authentication + Owner & Tenant Portals
// =====================================================

let currentMode = 'login';
let currentUser = null;
let currentProfile = null;

const $ = (id) => document.getElementById(id);

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
}[c]));

const pkr = (n) => Number(n || 0).toLocaleString('en-PK');

const INPUT = 'w-full px-3.5 py-2.5 rounded-lg bg-slate-950 border border-slate-800 text-white focus:outline-none focus:border-emerald-500';

const CARD = 'bg-slate-900 border border-slate-800 rounded-2xl p-6';

const ROW = 'p-3.5 rounded-xl bg-slate-950 border border-slate-800 flex justify-between items-center gap-3';

function statusStyle(s) {
  const k = String(s || '').toLowerCase();

  if (k === 'paid') {
    return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30';
  }

  if (k === 'overdue') {
    return 'bg-red-500/10 text-red-400 border-red-500/30';
  }

  return 'bg-amber-500/10 text-amber-400 border-amber-500/30';
}

function setMsg(text, isError = false) {
  const m = $('auth-msg');

  if (!m) return;

  m.textContent = text;

  m.className = `text-xs text-center mt-4 ${
    isError ? 'text-red-400' : 'text-emerald-400'
  }`;
}

// =====================================================
// LOGIN / SIGNUP
// =====================================================

function switchAuthTab(mode) {
  currentMode = mode;

  const on = 'w-1/2 py-2 text-sm font-medium rounded-md bg-emerald-500 text-slate-950';

  const off = 'w-1/2 py-2 text-sm font-medium rounded-md text-slate-400';

  setMsg('');

  $('signup-fields').classList.toggle('hidden', mode !== 'signup');

  $('auth-btn').textContent =
    mode === 'signup' ? 'Create RentVault Account' : 'Login';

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

      if (!full_name) {
        return setMsg('Please enter your full name.', true);
      }

      if (password.length < 6) {
        return setMsg('Password must be at least 6 characters.', true);
      }

      const { data, error } = await supabaseClient.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name,
            phone_whatsapp,
            role
          }
        }
      });

      if (error) {
        return setMsg(`Signup Error: ${error.message}`, true);
      }

      if (
        data.user &&
        data.user.identities &&
        data.user.identities.length === 0
      ) {
        return setMsg(
          'This email is already registered. Please log in.',
          true
        );
      }

      if (data.session) {

        await checkSession();

      } else {

        switchAuthTab('login');

        setMsg(
          'Account created! Check your email to confirm it, then log in.'
        );
      }

    } else {

      const { error } = await supabaseClient.auth.signInWithPassword({
        email,
        password
      });

      if (error) {
        return setMsg(`Login Error: ${error.message}`, true);
      }

      setMsg('');

      await checkSession();
    }

  } catch (err) {

    setMsg(`Unexpected Error: ${err.message || err}`, true);

  } finally {

    btn.disabled = false;

  }
}

// =====================================================
// AUTHENTICATION SESSION
// =====================================================

function showAuth() {
  $('auth-section').classList.remove('hidden');

  $('dashboard-section').classList.add('hidden');

  $('nav-actions').classList.add('hidden');
}

async function loadProfile(user) {

  const { data, error } = await supabaseClient
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .maybeSingle();

  if (error) throw error;

  if (data) return data;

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

  const {
    data: { session }
  } = await supabaseClient.auth.getSession();

  if (!session) {

    currentUser = null;

    currentProfile = null;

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

  $('welcome-title').textContent =
    `Assalam-o-Alaikum, ${currentProfile.full_name || ''}`;

  renderDashboard(currentProfile.role);
}

// =====================================================
// DASHBOARD ROUTING
// =====================================================

async function renderDashboard(role) {

  const actions = $('quick-actions');

  const content = $('dashboard-content');

  actions.innerHTML = '';

  content.innerHTML =
    '<p class="text-sm text-slate-500">Loading...</p>';

  try {

    if (role === 'admin') {

      actions.innerHTML = `
        <span class="px-4 py-2 rounded-lg bg-purple-500/10 text-purple-400 border border-purple-500/30 font-semibold text-sm">
          Super Admin Control
        </span>
      `;

      const count = async (r) => {

        let q = supabaseClient
          .from('profiles')
          .select('*', { count: 'exact', head: true });

        if (r) q = q.eq('role', r);

        const { count: c, error } = await q;

        if (error) throw error;

        return c || 0;
      };

      const [users, owners, tenants] = await Promise.all([
        count(),
        count('owner'),
        count('tenant')
      ]);

      content.innerHTML = `
        <div class="${CARD} md:col-span-2">

          <h3 class="text-lg font-bold text-white mb-4">
            Admin System Overview
          </h3>

          <div class="grid grid-cols-1 md:grid-cols-3 gap-4">

            <div class="p-4 rounded-xl bg-slate-950 border border-slate-800">
              <p class="text-xs text-slate-400">Total Users</p>
              <p class="text-2xl font-bold text-white">${users}</p>
            </div>

            <div class="p-4 rounded-xl bg-slate-950 border border-slate-800">
              <p class="text-xs text-slate-400">Total Owners</p>
              <p class="text-2xl font-bold text-emerald-400">${owners}</p>
            </div>

            <div class="p-4 rounded-xl bg-slate-950 border border-slate-800">
              <p class="text-xs text-slate-400">Total Tenants</p>
              <p class="text-2xl font-bold text-amber-400">${tenants}</p>
            </div>

          </div>
        </div>
      `;

    } else if (role === 'owner') {

      await renderOwner(actions, content);

    } else {

      await renderTenant(content);

    }

  } catch (err) {

    console.error('Dashboard error:', err);

    content.innerHTML = `
      <div class="${CARD} md:col-span-2">
        <p class="text-sm text-red-400">
          Could not load data: ${esc(err.message)}
        </p>
      </div>
    `;
  }
}

// =====================================================
// OWNER PORTAL
// =====================================================

let DB = {};

const today = () => new Date().toISOString().slice(0, 10);

const run = async (q) => (await q).error?.message || null;

const phoneOf = (p) => {
  const d = String(p || '').replace(/\D/g, '');

  return d.startsWith('0') ? '92' + d.slice(1) : d;
};

const BC = {
  g: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30',
  r: 'bg-red-500/10 text-red-400 border-red-500/30',
  s: 'bg-slate-800 text-slate-200 border-slate-700'
};

const btn = (k, fn, label) => `
  <button onclick="${fn}"
    class="text-xs px-2.5 py-1 rounded-lg border ${BC[k]}">
    ${label}
  </button>
`;

// =====================================================
// POPUP FORM
// =====================================================

function openForm(title, fields, onSubmit) {

  const old = $('form-modal');

  if (old) old.remove();

  const el = document.createElement('div');

  el.id = 'form-modal';

  el.className =
    'fixed inset-0 z-[60] flex items-start justify-center bg-black/70 p-4 overflow-y-auto';

  el.innerHTML = `
    <form class="w-full max-w-sm mt-10 bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-3">

      <h3 class="text-lg font-bold text-white">
        ${esc(title)}
      </h3>

      ${fields.map((f) => `
        <div>

          <label class="block text-xs text-slate-400 mb-1">
            ${esc(f.label)}
          </label>

          ${f.options
            ? `
              <select name="${f.name}" class="${INPUT}">
                ${f.options.map((o) => `
                  <option value="${esc(o.value)}">
                    ${esc(o.label)}
                  </option>
                `).join('')}
              </select>
            `
            : `
              <input
                name="${f.name}"
                type="${f.type || 'text'}"
                value="${esc(f.value ?? '')}"
                ${f.required === false ? '' : 'required'}
                ${f.accept ? `accept="${f.accept}"` : ''}
                class="${INPUT}"
              />
            `
          }

        </div>
      `).join('')}

      <p class="err text-xs text-red-400"></p>

      <div class="flex gap-3">

        <button
          type="button"
          class="cancel w-1/2 py-2.5 rounded-lg border border-slate-700 text-slate-300">
          Cancel
        </button>

        <button
          type="submit"
          class="w-1/2 py-2.5 rounded-lg bg-emerald-500 text-slate-950 font-semibold">
          ${fields.length ? 'Save' : 'Yes'}
        </button>

      </div>

    </form>
  `;

  document.body.appendChild(el);

  const form = el.querySelector('form');

  el.querySelector('.cancel').onclick = () => el.remove();

  form.onsubmit = async (e) => {

    e.preventDefault();

    const b = form.querySelector('[type=submit]');

    b.disabled = true;

    const err = await onSubmit(
      Object.fromEntries(new FormData(form))
    );

    if (err) {

      form.querySelector('.err').textContent = err;

      b.disabled = false;

    } else {

      el.remove();

      if (currentProfile) {
        renderDashboard(currentProfile.role);
      } else {
        checkSession();
      }
    }
  };
}

// =====================================================
// OWNER DATA LOADING
// =====================================================

async function renderOwner(actions, content) {

  actions.innerHTML =
    btn('g', 'addProperty()', '+ Property') +
    btn('s', 'addRent()', '+ Rent Record') +
    btn('s', 'genRent()', 'Generate monthly rent');

  const me = currentUser.id;

  const sb = supabaseClient;

  const [p, u, t, r, c] = await Promise.all([

    sb.from('properties')
      .select('*')
      .eq('owner_id', me)
      .order('created_at'),

    sb.from('units')
      .select('*')
      .eq('owner_id', me)
      .order('unit_number'),

    sb.from('tenancies')
      .select('*')
      .eq('owner_id', me)
      .eq('is_active', true),

    sb.from('rent_records')
      .select('*')
      .eq('owner_id', me)
      .order('due_date', { ascending: false }),

    sb.rpc('my_tenant_contacts')

  ]);

  for (const x of [p, u, t, r]) {
    if (x.error) throw x.error;
  }

  DB = {
    props: p.data || [],
    units: u.data || [],
    tenancies: t.data || [],
    rents: r.data || [],
    contacts: c.error ? [] : (c.data || [])
  };

  const who = Object.fromEntries(
    DB.contacts.map((x) => [x.tenant_id, x])
  );

  const tenOf = Object.fromEntries(
    DB.tenancies.map((x) => [x.unit_id, x])
  );

  const unitRow = (un) => {

    const tn = tenOf[un.id];

    const w = tn && who[tn.tenant_id];

    return `
      <div class="flex justify-between items-center gap-2 text-sm border-t border-slate-800 pt-2">

        <div>

          <span class="text-white">
            Unit ${esc(un.unit_number)}
          </span>

          <span class="text-xs text-slate-400">
            PKR ${pkr(un.monthly_rent_pkr)}
          </span>

          <p class="text-xs ${tn ? 'text-emerald-400' : 'text-amber-400'}">
            ${tn ? esc(w ? w.full_name : 'Tenant assigned') : 'Vacant'}
          </p>

        </div>

        <div class="flex gap-2">

          ${
            tn
              ? btn('r', `endTenancy('${tn.id}','${un.id}')`, 'End lease')
              : btn('g', `addTenant('${un.id}')`, 'Assign tenant') +
                btn('r', `delUnit('${un.id}')`, 'Delete')
          }

        </div>

      </div>
    `;
  };

  content.innerHTML = ownerStats() + `

    <div class="${CARD}">

      <h3 class="text-lg font-bold text-white mb-4">
        Your Properties (${DB.props.length})
      </h3>

      <div class="space-y-3">

        ${
          DB.props.length
            ? DB.props.map((x) => `

              <div class="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2">

                <div class="flex justify-between items-start gap-3">

                  <div>

                    <p class="font-semibold text-white">
                      ${esc(x.name)}
                    </p>

                    <p class="text-xs text-slate-400">
                      ${esc(x.address)}, ${esc(x.city)}
                    </p>

                  </div>

                  <div class="flex gap-2 shrink-0">

                    ${btn('g', `addUnit('${x.id}')`, '+ Unit')}

                    ${btn('r', `delProperty('${x.id}')`, 'Delete')}

                  </div>

                </div>

                ${DB.units
                  .filter((un) => un.property_id === x.id)
                  .map(unitRow)
                  .join('')}

              </div>

            `).join('')
            : '<p class="text-sm text-slate-500">No properties added yet.</p>'
        }

      </div>

    </div>

    <div class="${CARD}">

      <h3 class="text-lg font-bold text-white mb-4">
        Rent Ledger & Receipts (${DB.rents.length})
      </h3>

      ${chips()}

      <div class="space-y-3">

        ${
          shown().length
            ? shown().map((x) => {

              const w = who[x.tenant_id];

              const paid = String(x.status).toLowerCase() === 'paid';

              return `

                <div class="${ROW}">

                  <div>

                    <p class="font-semibold text-white">
                      PKR ${pkr(x.total_amount_pkr)}
                    </p>

                    <p class="text-xs text-slate-400">
                      ${esc(w ? w.full_name : 'Tenant')}
                      • ${esc(String(x.billing_month).slice(0, 7))}
                      • Due ${esc(x.due_date)}
                    </p>

                    <span class="text-[10px] px-2 py-0.5 rounded-full border uppercase ${statusStyle(effStatus(x))}">
                      ${esc(effStatus(x))}
                    </span>

                  </div>

                  <div class="flex flex-col gap-1.5">

                    ${
                      paid
                        ? btn('g', `receipt('${x.id}')`, 'Receipt PDF')
                        : btn('g', `markPaid('${x.id}')`, 'Mark paid')
                    }

                    ${
                      x.receipt_proof_url
                        ? btn('s', `viewProof('${x.id}')`, 'View proof')
                        : ''
                    }

                    ${
                      paid
                        ? ''
                        : btn('s', `remind('${x.id}')`, 'WhatsApp') +
                          btn('r', `delRent('${x.id}')`, 'Delete')
                    }

                  </div>

                </div>

              `;

            }).join('')
            : '<p class="text-sm text-slate-500">No rent records yet. Assign a tenant to a unit, then tap + Rent Record.</p>'
        }

      </div>

    </div>

  `;
}

// =====================================================
// PROPERTY MANAGEMENT
// =====================================================

function addProperty() {

  openForm('Add Property', [

    {
      name: 'name',
      label: 'Property / Building Name'
    },

    {
      name: 'address',
      label: 'Full Address'
    },

    {
      name: 'city',
      label: 'City',
      value: 'Karachi'
    }

  ], (v) => run(

    supabaseClient.from('properties').insert({

      owner_id: currentUser.id,

      name: v.name.trim(),

      address: v.address.trim(),

      city: v.city.trim()

    })

  ));
}

function delProperty(id) {

  openForm('Delete this property?', [], () =>

    run(
      supabaseClient
        .from('properties')
        .delete()
        .eq('id', id)
    )

  );
}

// =====================================================
// UNIT MANAGEMENT
// =====================================================

function addUnit(propertyId) {

  openForm('Add Unit', [

    {
      name: 'unit_number',
      label: 'Unit / Flat / Shop number'
    },

    {
      name: 'monthly_rent_pkr',
      label: 'Monthly rent (PKR)',
      type: 'number'
    },

    {
      name: 'security_deposit_pkr',
      label: 'Security deposit (PKR)',
      type: 'number',
      value: 0,
      required: false
    }

  ], (v) => run(

    supabaseClient.from('units').insert({

      property_id: propertyId,

      owner_id: currentUser.id,

      unit_number: v.unit_number.trim(),

      monthly_rent_pkr: +v.monthly_rent_pkr,

      security_deposit_pkr: +v.security_deposit_pkr || 0

    })

  ));
}

// =====================================================
// TENANT ASSIGNMENT
// =====================================================

function addTenant(unitId) {

  openForm('Assign Tenant', [

    {
      name: 'phone',
      label: "Tenant's WhatsApp number (they must sign up as Tenant first)"
    },

    {
      name: 'lease_start',
      label: 'Lease start',
      type: 'date',
      value: today()
    },

    {
      name: 'rent_due_day',
      label: 'Rent due day of month',
      type: 'number',
      value: 1
    }

  ], async (v) => {

    const { data, error } = await supabaseClient.rpc(
      'find_tenant',
      {
        p_phone: v.phone
      }
    );

    if (error) return error.message;

    if (!data || !data.length) {

      return 'No tenant account found with this number. Ask the tenant to sign up as "Tenant" first.';

    }

    const e = await run(

      supabaseClient.from('tenancies').insert({

        unit_id: unitId,

        owner_id: currentUser.id,

        tenant_id: data[0].id,

        lease_start: v.lease_start,

        rent_due_day: +v.rent_due_day,

        is_active: true

      })

    );

    if (e) return e;

    return run(

      supabaseClient.from('units')
        .update({ is_occupied: true })
        .eq('id', unitId)

    );

  });
}

function endTenancy(tenancyId, unitId) {

  openForm('End this lease?', [], async () => {

    const e = await run(

      supabaseClient.from('tenancies')
        .update({
          is_active: false,
          lease_end: today()
        })
        .eq('id', tenancyId)

    );

    if (e) return e;

    return run(

      supabaseClient.from('units')
        .update({ is_occupied: false })
        .eq('id', unitId)

    );

  });
}

// =====================================================
// RENT RECORDS
// =====================================================

function addRent() {

  if (!DB.tenancies.length) {

    return openForm(
      'Assign a tenant first',
      [],
      () => 'Tap "Assign tenant" on a unit, then come back here.'
    );

  }

  const name = (tn) => {

    const un = DB.units.find((x) => x.id === tn.unit_id);

    const w = DB.contacts.find((x) => x.tenant_id === tn.tenant_id);

    return `Unit ${un ? un.unit_number : '?'} - ${w ? w.full_name : 'Tenant'}`;

  };

  const first = DB.units.find(
    (x) => x.id === DB.tenancies[0].unit_id
  );

  openForm('Add Rent Record', [

    {
      name: 'tenancy_id',
      label: 'Tenant / Unit',
      options: DB.tenancies.map((tn) => ({
        value: tn.id,
        label: name(tn)
      }))
    },

    {
      name: 'billing_month',
      label: 'Billing month',
      type: 'month',
      value: today().slice(0, 7)
    },

    {
      name: 'due_date',
      label: 'Due date',
      type: 'date',
      value: today()
    },

    {
      name: 'rent_amount_pkr',
      label: 'Rent (PKR)',
      type: 'number',
      value: first ? first.monthly_rent_pkr : ''
    },

    {
      name: 'utility_charges_pkr',
      label: 'Utility charges (PKR)',
      type: 'number',
      value: 0,
      required: false
    }

  ], async (v) => {

    const tn = DB.tenancies.find(
      (x) => x.id === v.tenancy_id
    );

    const rent = +v.rent_amount_pkr;

    const util = +v.utility_charges_pkr || 0;

    const row = {

      tenancy_id: tn.id,

      owner_id: currentUser.id,

      tenant_id: tn.tenant_id,

      billing_month: v.billing_month + '-01',

      due_date: v.due_date,

      rent_amount_pkr: rent,

      utility_charges_pkr: util,

      total_amount_pkr: rent + util

    };

    let e = await run(

      supabaseClient.from('rent_records').insert(row)

    );

    if (e && /generated|non-default/i.test(e)) {

      delete row.total_amount_pkr;

      e = await run(
        supabaseClient.from('rent_records').insert(row)
      );

    }

    return e;

  });
}

// =====================================================
// MARK RENT AS PAID
// =====================================================

function markPaid(id) {

  openForm('Mark as paid', [

    {
      name: 'payment_method',
      label: 'Payment method',
      value: 'cash'
    },

    {
      name: 'transaction_ref',
      label: 'Transaction reference (optional)',
      required: false
    }

  ], (v) => run(

    supabaseClient.from('rent_records')
      .update({

        status: 'paid',

        paid_at: new Date().toISOString(),

        payment_method: v.payment_method.trim(),

        transaction_ref: v.transaction_ref.trim() || null

      })
      .eq('id', id)

  ));
}

// =====================================================
// WHATSAPP REMINDERS
// =====================================================

function remind(id) {

  const rec = DB.rents.find((x) => x.id === id);

  if (!rec) return;

  const w = DB.contacts.find(
    (x) => x.tenant_id === rec.tenant_id
  );

  const text = encodeURIComponent(

    `Assalam-o-Alaikum ${w ? w.full_name : ''}! RentVault Reminder: your rent of PKR ${pkr(rec.total_amount_pkr)} for ${String(rec.billing_month).slice(0, 7)} is due on ${rec.due_date}.`

  );

  const phone = w ? phoneOf(w.phone_whatsapp) : '';

  window.open(
    `https://wa.me/${phone}?text=${text}`,
    '_blank'
  );
}

// =====================================================
// RECEIPTS & TENANT PORTAL
// =====================================================

let TN = [];

const effStatus = (x) => (

  String(x.status).toLowerCase() !== 'paid' &&
  x.due_date &&
  x.due_date < today()
    ? 'overdue'
    : (x.status || 'pending')

);

const dateStr = (d) => {

  const v = new Date(d);

  return d && !isNaN(v)
    ? v.toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric'
      })
    : '-';

};

const monthStr = (m) => {

  const v = new Date(String(m).slice(0, 7) + '-01');

  return isNaN(v)
    ? String(m)
    : v.toLocaleDateString('en-GB', {
        month: 'long',
        year: 'numeric'
      });

};

const findRec = (id) => [
  ...(DB.rents || []),
  ...TN
].find((x) => x.id === id);

const sum = (a) => a.reduce(
  (t, x) => t + Number(x.total_amount_pkr || 0),
  0
);

const statCard = (label, val, cls) => `

  <div class="p-4 rounded-xl bg-slate-900 border border-slate-800">

    <p class="text-xs text-slate-400">${label}</p>

    <p class="text-xl font-bold ${cls}">
      ${val}
    </p>

  </div>

`;

function toast(msg) {

  const t = document.createElement('div');

  t.className =
    'fixed bottom-6 left-1/2 -translate-x-1/2 z-[70] px-4 py-2 rounded-lg bg-slate-800 border border-slate-700 text-sm text-white';

  t.textContent = msg;

  document.body.appendChild(t);

  setTimeout(() => t.remove(), 3500);
}

// =====================================================
// OWNER STATISTICS
// =====================================================

function ownerStats() {

  const paid = DB.rents.filter(
    (x) => String(x.status).toLowerCase() === 'paid'
  );

  const m = today().slice(0, 7);

  const got = sum(
    paid.filter(
      (x) => String(x.paid_at || x.due_date).slice(0, 7) === m
    )
  );

  const pend = sum(
    DB.rents.filter(
      (x) =>
        effStatus(x) !== 'paid' &&
        effStatus(x) !== 'overdue'
    )
  );

  const over = sum(
    DB.rents.filter(
      (x) => effStatus(x) === 'overdue'
    )
  );

  const occ = DB.units.filter(
    (x) => x.is_occupied
  ).length;

  return `

    <div class="md:col-span-2 grid grid-cols-2 md:grid-cols-4 gap-3">

      ${statCard(
        'Collected this month',
        'PKR ' + pkr(got),
        'text-emerald-400'
      )}

      ${statCard(
        'Pending',
        'PKR ' + pkr(pend),
        'text-amber-400'
      )}

      ${statCard(
        'Overdue',
        'PKR ' + pkr(over),
        over ? 'text-red-400' : 'text-slate-300'
      )}

      ${statCard(
        'Occupancy',
        `${occ} / ${DB.units.length} units`,
        'text-white'
      )}

    </div>

  `;
}

// =====================================================
// PROPERTY LOCATION
// =====================================================

function placeOf(rec) {

  const tn = DB.tenancies.find(
    (x) => x.id === rec.tenancy_id
  );

  const un = tn && DB.units.find(
    (x) => x.id === tn.unit_id
  );

  const pr = un && DB.props.find(
    (x) => x.id === un.property_id
  );

  return pr
    ? `${pr.name}, Unit ${un.unit_number} - ${pr.address}, ${pr.city}`
    : '';

}

// =====================================================
// RECEIPT GENERATION
// =====================================================

function receipt(id) {

  const rec = findRec(id);

  if (!rec) return;

  const owner = currentProfile.role === 'owner';

  const w = owner
    ? DB.contacts.find((x) => x.tenant_id === rec.tenant_id)
    : null;

  printReceipt(

    rec,

    owner
      ? (w ? w.full_name : 'Tenant')
      : currentProfile.full_name,

    owner ? placeOf(rec) : ''

  );
}

function printReceipt(rec, tenant, place) {

  const w = window.open('', '_blank');

  if (!w) {
    return toast('Please allow pop-ups to open the receipt.');
  }

  const row = (k, v) => `
    <tr>
      <td class="k">${k}</td>
      <td>${esc(v || '-')}</td>
    </tr>
  `;

  const no =
    'RV-' + String(rec.id).slice(0, 8).toUpperCase();

  w.document.write(`

    <!DOCTYPE html>

    <html>

    <head>

      <meta charset="utf-8">

      <meta name="viewport" content="width=device-width,initial-scale=1">

      <title>Receipt ${no}</title>

      <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;600;800&display=swap" rel="stylesheet">

      <style>

        body {
          font-family: 'Plus Jakarta Sans', Arial, sans-serif;
          font-variant-numeric: tabular-nums;
          -webkit-font-smoothing: antialiased;
          max-width: 640px;
          margin: 24px auto;
          padding: 0 16px;
          color: #0B2A33;
        }

        .hd {
          display: flex;
          justify-content: space-between;
          align-items: flex-end;
          border-bottom: 3px solid #0B7A45;
          padding-bottom: 12px;
        }

        .m {
          color: #64748b;
          font-size: 12px;
        }

        table {
          width: 100%;
          border-collapse: collapse;
          margin-top: 18px;
        }

        td {
          padding: 9px 6px;
          border-bottom: 1px solid #e2e8f0;
          font-size: 14px;
        }

        .k {
          color: #64748b;
          width: 42%;
        }

        .tot td {
          font-weight: bold;
          font-size: 16px;
          border-top: 2px solid #0B2A33;
        }

        .stamp {
          display: inline-block;
          margin: 22px 0;
          border: 3px solid #0B7A45;
          color: #0B7A45;
          font-weight: bold;
          font-size: 22px;
          padding: 4px 18px;
          transform: rotate(-4deg);
        }

        button {
          margin-top: 16px;
          padding: 10px 18px;
          border: 0;
          border-radius: 8px;
          background: #0B7A45;
          color: #fff;
          font-size: 15px;
        }

        @media print {
          button {
            display: none;
          }
        }

      </style>

    </head>

    <body>

      <div class="hd">

        <div>

          <b style="font-size:24px">
            Rent<span style="color:#0B7A45">Vault</span>
          </b>

          <div class="m">Rent Receipt</div>

        </div>

        <div style="text-align:right">

          <div class="m">Receipt No.</div>

          <b>${no}</b>

        </div>

      </div>

      <table>

        ${row('Received from', tenant)}

        ${place ? row('Property', place) : ''}

        ${row('Billing month', monthStr(rec.billing_month))}

        ${row('Due date', dateStr(rec.due_date))}

        ${row('Paid on', dateStr(rec.paid_at))}

        ${row('Payment method', rec.payment_method)}

        ${row('Reference', rec.transaction_ref)}

        ${row('Rent', 'PKR ' + pkr(rec.rent_amount_pkr))}

        ${row('Utility charges', 'PKR ' + pkr(rec.utility_charges_pkr))}

        <tr class="tot">

          <td>Total paid</td>

          <td>PKR ${pkr(rec.total_amount_pkr)}</td>

        </tr>

      </table>

      <div class="stamp">PAID</div>

      <p class="m">
        This is a computer-generated receipt and does not require a signature.
      </p>

      <button onclick="window.print()">
        Save as PDF / Print
      </button>

    </body>

    </html>

  `);

  w.document.close();

  Promise.race([

    w.document.fonts
      ? w.document.fonts.ready
      : Promise.resolve(),

    new Promise((r) => setTimeout(r, 2500))

  ]).then(() => setTimeout(() => w.print(), 200));

}

// =====================================================
// VIEW PAYMENT PROOF
// =====================================================

async function viewProof(id) {

  const rec = findRec(id);

  if (!rec || !rec.receipt_proof_url) {
    return toast('Payment proof not found.');
  }

  const w = window.open('', '_blank');

  const { data, error } = await supabaseClient
    .storage
    .from('receipts')
    .createSignedUrl(rec.receipt_proof_url, 300);

  if (error) {

    if (w) w.close();

    return toast(error.message);

  }

  if (w) {
    w.location.href = data.signedUrl;
  } else {
    location.href = data.signedUrl;
  }
}

// =====================================================
// UPLOAD PAYMENT PROOF
// =====================================================

function uploadProof(id) {

  openForm('Upload payment proof', [

    {
      name: 'file',
      label: 'Photo or PDF of your payment slip / screenshot (max 5 MB)',
      type: 'file',
      accept: 'image/*,application/pdf'
    }

  ], async (v) => {

    const f = v.file;

    if (!f || !f.size) {
      return 'Please choose a file.';
    }

    if (f.size > 5 * 1024 * 1024) {
      return 'File must be under 5 MB.';
    }

    const ext = (f.name.split('.').pop() || 'jpg')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '');

    const path =
      `${currentUser.id}/${id}-${Date.now()}.${ext}`;

    const up = await supabaseClient
      .storage
      .from('receipts')
      .upload(path, f, {
        contentType: f.type
      });

    if (up.error) {
      return up.error.message;
    }

    return run(

      supabaseClient.rpc('submit_payment_proof', {
        p_record: id,
        p_path: path
      })

    );

  });
}

// =====================================================
// TENANT DASHBOARD
// =====================================================

async function renderTenant(content) {

  const { data, error } = await supabaseClient
    .from('rent_records')
    .select('*')
    .eq('tenant_id', currentUser.id)
    .order('due_date', { ascending: false });

  if (error) throw error;

  TN = data || [];

  const unpaid = TN.filter(
    (x) => String(x.status).toLowerCase() !== 'paid'
  );

  content.innerHTML = `

    <div class="md:col-span-2 grid grid-cols-2 gap-3">

      ${statCard(
        'Total due',
        'PKR ' + pkr(sum(unpaid)),
        unpaid.length ? 'text-amber-400' : 'text-emerald-400'
      )}

      ${statCard(
        'Invoices paid',
        TN.length - unpaid.length,
        'text-emerald-400'
      )}

    </div>

    <div class="${CARD} md:col-span-2">

      <h3 class="text-lg font-bold text-white mb-4">
        My Rent Invoices & Digital Receipts
      </h3>

      <div class="space-y-3">

        ${
          TN.length
            ? TN.map((x) => {

              const paid =
                String(x.status).toLowerCase() === 'paid';

              return `

                <div class="${ROW}">

                  <div>

                    <p class="font-semibold text-white">

                      PKR ${pkr(x.total_amount_pkr)}

                      <span class="text-xs font-normal text-slate-400">
                        ${esc(monthStr(x.billing_month))}
                      </span>

                    </p>

                    <p class="text-xs text-slate-400">

                      Rent ${pkr(x.rent_amount_pkr)}
                      + Utilities ${pkr(x.utility_charges_pkr)}
                      • Due ${esc(dateStr(x.due_date))}

                    </p>

                    <span class="text-[10px] px-2 py-0.5 rounded-full border uppercase ${statusStyle(effStatus(x))}">

                      ${esc(effStatus(x))}

                    </span>

                  </div>

                  <div class="flex flex-col gap-1.5">

                    ${
                      paid
                        ? btn('g', `receipt('${x.id}')`, 'Receipt PDF')
                        : btn(
                            'g',
                            `uploadProof('${x.id}')`,
                            x.receipt_proof_url
                              ? 'Replace proof'
                              : 'Upload proof'
                          )
                    }

                    ${
                      x.receipt_proof_url
                        ? btn('s', `viewProof('${x.id}')`, 'View proof')
                        : ''
                    }

                  </div>

                </div>

              `;

            }).join('')
            : '<p class="text-sm text-slate-500">No invoices yet. Your landlord will add them here.</p>'
        }

      </div>

    </div>

  `;
}

// =====================================================
// RENT FILTERS
// =====================================================

let FILTER = 'all';

const shown = () => DB.rents.filter((x) =>

  FILTER === 'all' ||

  (
    FILTER === 'paid'
      ? String(x.status).toLowerCase() === 'paid'
      : effStatus(x) === FILTER
  )

);

const chips = () => `

  <div class="flex gap-2 mb-4 overflow-x-auto">

    ${['all', 'pending', 'overdue', 'paid'].map((k) => `

      <button
        onclick="setFilter('${k}')"
        class="text-xs px-3 py-1 rounded-full border capitalize ${
          FILTER === k
            ? 'bg-emerald-500 text-slate-950 border-emerald-500'
            : 'border-slate-700 text-slate-400'
        }">

        ${k}

      </button>

    `).join('')}

  </div>

`;

const setFilter = (k) => {

  FILTER = k;

  renderDashboard(currentProfile.role);

};

// =====================================================
// GENERATE MONTHLY RENT
// =====================================================

function genRent() {

  if (!DB.tenancies.length) {
    return toast('Assign a tenant to a unit first.');
  }

  openForm('Generate rent for all tenants', [

    {
      name: 'billing_month',
      label: 'Billing month',
      type: 'month',
      value: today().slice(0, 7)
    }

  ], async (v) => {

    const rows = DB.tenancies

      .filter((tn) =>

        !DB.rents.some((r) =>

          r.tenancy_id === tn.id &&

          String(r.billing_month).slice(0, 7) === v.billing_month

        )

      )

      .map((tn) => {

        const un = DB.units.find(
          (x) => x.id === tn.unit_id
        );

        const rent = Number(
          un ? un.monthly_rent_pkr : 0
        );

        const day = String(
          Math.min(
            Math.max(+tn.rent_due_day || 1, 1),
            28
          )
        ).padStart(2, '0');

        return {

          tenancy_id: tn.id,

          owner_id: currentUser.id,

          tenant_id: tn.tenant_id,

          billing_month: v.billing_month + '-01',

          due_date: `${v.billing_month}-${day}`,

          rent_amount_pkr: rent,

          utility_charges_pkr: 0,

          total_amount_pkr: rent

        };

      });

    if (!rows.length) {
      return 'Every tenant already has a record for this month.';
    }

    let e = await run(

      supabaseClient.from('rent_records').insert(rows)

    );

    if (e && /generated|non-default/i.test(e)) {

      rows.forEach((r) => delete r.total_amount_pkr);

      e = await run(
        supabaseClient.from('rent_records').insert(rows)
      );

    }

    return e;

  });
}

// =====================================================
// DELETE UNIT
// =====================================================

function delUnit(id) {

  openForm('Delete this unit?', [], () =>

    run(

      supabaseClient
        .from('units')
        .delete()
        .eq('id', id)

    )

  );
}

// =====================================================
// DELETE RENT RECORD
// =====================================================

function delRent(id) {

  openForm('Delete this invoice?', [], async () => {

    const { data, error } = await supabaseClient
      .from('rent_records')
      .delete()
      .eq('id', id)
      .select();

    return error
      ? error.message
      : (data && data.length
          ? null
          : 'You are not allowed to delete this record.');

  });
}

// =====================================================
// EDIT PROFILE
// =====================================================

function editProfile() {

  openForm('My Profile', [

    {
      name: 'full_name',
      label: 'Full name',
      value: currentProfile.full_name
    },

    {
      name: 'phone_whatsapp',
      label: 'WhatsApp number',
      value: currentProfile.phone_whatsapp || ''
    }

  ], async (v) => {

    const { data, error } = await supabaseClient
      .from('profiles')
      .update({

        full_name: v.full_name.trim(),

        phone_whatsapp: v.phone_whatsapp.replace(/\D/g, '')

      })
      .eq('id', currentUser.id)
      .select();

    if (error) return error.message;

    if (!data || !data.length) {
      return 'Could not update your profile.';
    }

    currentProfile = data[0];

    $('welcome-title').textContent =
      `Assalam-o-Alaikum, ${currentProfile.full_name}`;

  });
}

// =====================================================
// FORGOT PASSWORD
// =====================================================

async function forgotPassword() {

  const email = $('email').value.trim();

  if (!email) {

    return setMsg(
      'Enter your email above first, then tap "Forgot password?".',
      true
    );

  }

  const { error } = await supabaseClient.auth
    .resetPasswordForEmail(email, {
      redirectTo: location.origin
    });

  setMsg(

    error
      ? error.message
      : 'Password reset link sent. Please check your email.',

    !!error

  );
}

// =====================================================
// NEW PASSWORD
// =====================================================

function newPassword() {

  openForm('Set a new password', [

    {
      name: 'pw',
      label: 'New password (min 6 characters)',
      type: 'password'
    }

  ], async (v) => {

    if (v.pw.length < 6) {
      return 'Password must be at least 6 characters.';
    }

    const { error } = await supabaseClient.auth.updateUser({
      password: v.pw
    });

    return error ? error.message : null;

  });
}

// =====================================================
// PASSWORD RECOVERY EVENT
// =====================================================

supabaseClient.auth.onAuthStateChange((ev) => {

  if (ev === 'PASSWORD_RECOVERY') {

    setTimeout(newPassword, 400);

  }

});

// =====================================================
// LOGOUT
// =====================================================

async function logout() {

  await supabaseClient.auth.signOut();

  currentUser = null;

  currentProfile = null;

  await checkSession();

}

// =====================================================
// APPLICATION START
// =====================================================

checkSession();
