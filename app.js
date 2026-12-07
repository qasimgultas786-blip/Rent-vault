let currentMode = 'login';
let currentUser = null;
let currentProfile = null;

// SEO-Rich Blog Articles Data for Google Indexing & User Trust
const blogPosts = [
  {
    id: 1,
    category: "Legal & Compliance",
    readTime: "4 min read",
    title: "Tenant Police Verification in Pakistan (2026 Complete Guide)",
    excerpt: "Learn why biometric and police verification is mandatory before handing over house or flat keys in Karachi, Lahore, and Islamabad.",
    content: `
      <p>Renting out a residential or commercial property in Pakistan without proper tenant verification can expose landlords to serious legal penalties under provincial tenancy acts.</p>
      <h4 class="font-bold text-white mt-3">Essential Documents Required:</h4>
      <ul class="list-disc pl-5 space-y-1 text-slate-300">
        <li>Valid CNIC copies of the primary tenant and adult family members.</li>
        <li>Duly signed Rent Agreement on official stamp paper registered with the local cantonment or registrar.</li>
        <li>Police Khidmat Markaz tenant registration slip (available online in Punjab, Sindh, and ICT).</li>
      </ul>
      <p class="mt-3"><strong>Pro Tip:</strong> Store all tenant details and monthly rent history digitally inside <strong>RentVault</strong> so you have instant proof of tenancy whenever needed.</p>
    `
  },
  {
    id: 2,
    category: "Landlord Tips",
    readTime: "3 min read",
    title: "Why Digital Rent Receipts Beat Paper Registers in 2026",
    excerpt: "Paper registers get lost and cash payments cause disputes. Discover how digital rent tracking builds trust between owners and tenants.",
    content: `
      <p>Misunderstandings over partial payments, security deposits, and utility adjustments are the #1 cause of friction between landlords and kirayedars.</p>
      <h4 class="font-bold text-white mt-3">Benefits of a Digital Rent Ledger:</h4>
      <ul class="list-disc pl-5 space-y-1 text-slate-300">
        <li><strong>Zero Disputes:</strong> Both landlord and tenant view the exact same payment status and due dates.</li>
        <li><strong>Automated Reminders:</strong> Polite WhatsApp alerts prevent late payments without awkward phone calls.</li>
        <li><strong>Tax & Audit Ready:</strong> Easily calculate annual rental income for FBR tax filing.</li>
      </ul>
    `
  },
  {
    id: 3,
    category: "Rental Laws",
    readTime: "5 min read",
    title: "Standard Rent Increase & Security Deposit Rules in Pakistan",
    excerpt: "How much security advance should a landlord take, and what is the standard annual rent increment clause in Pakistani rental agreements?",
    content: `
      <p>In major cities like Karachi, Lahore, and Rawalpindi, residential leases typically follow standard market conventions unless otherwise agreed in writing.</p>
      <ul class="list-disc pl-5 space-y-1 text-slate-300">
        <li><strong>Security Deposit:</strong> Usually 2 to 3 months of rent, refundable at the end of tenancy after deducting unpaid utility bills or property damages.</li>
        <li><strong>Annual Increment:</strong> Most 11-month or 1-year agreements include a 10% annual rent increase clause upon renewal.</li>
        <li><strong>Notice Period:</strong> A 1-month written notice is standard for either party wishing to vacate or terminate the lease.</li>
      </ul>
    `
  }
];

function renderBlogs() {
  const grid = document.getElementById('blog-grid');
  if (!grid) return;
  grid.innerHTML = blogPosts.map(post => `
    <article class="p-6 rounded-2xl bg-slate-900/70 border border-slate-800 hover:border-purple-500/40 transition flex flex-col justify-between">
      <div>
        <div class="flex items-center justify-between text-xs mb-3">
          <span class="px-2.5 py-1 rounded-full bg-purple-500/15 text-purple-300 font-semibold">${post.category}</span>
          <span class="text-slate-500">${post.readTime}</span>
        </div>
        <h3 class="text-lg font-bold text-white mb-2 leading-snug">${post.title}</h3>
        <p class="text-sm text-slate-400 leading-relaxed mb-4">${post.excerpt}</p>
      </div>
      <button onclick="openBlogModal(${post.id})" class="text-sm font-semibold text-purple-400 hover:text-purple-300 inline-flex items-center gap-1 mt-2">
        Read Full Guide →
      </button>
    </article>
  `).join('');
}

function openBlogModal(id) {
  const post = blogPosts.find(p => p.id === id);
  if (!post) return;
  document.getElementById('modal-title').textContent = post.title;
  document.getElementById('modal-body').innerHTML = `
    <div class="text-xs text-purple-400 font-semibold mb-2">${post.category} • ${post.readTime}</div>
    ${post.content}
  `;
  document.getElementById('custom-modal').classList.remove('hidden');
}

function closeModal() {
  document.getElementById('custom-modal').classList.add('hidden');
}

function switchAuthTab(mode) {
  currentMode = mode;
  const signupFields = document.getElementById('signup-fields');
  const btn = document.getElementById('auth-btn');
  const tabLogin = document.getElementById('tab-login');
  const tabSignup = document.getElementById('tab-signup');
  document.getElementById('auth-msg').textContent = '';

  if (mode === 'signup') {
    signupFields.classList.remove('hidden');
    btn.textContent = 'Create Free Account';
    tabSignup.className = 'w-1/2 py-2 text-xs sm:text-sm font-semibold rounded-lg bg-purple-600 text-white transition';
    tabLogin.className = 'w-1/2 py-2 text-xs sm:text-sm font-semibold rounded-lg text-slate-400 hover:text-white transition';
  } else {
    signupFields.classList.add('hidden');
    btn.textContent = 'Login to Dashboard';
    tabLogin.className = 'w-1/2 py-2 text-xs sm:text-sm font-semibold rounded-lg bg-purple-600 text-white transition';
    tabSignup.className = 'w-1/2 py-2 text-xs sm:text-sm font-semibold rounded-lg text-slate-400 hover:text-white transition';
  }
}

async function handleAuth(e) {
  e.preventDefault();
  const msg = document.getElementById('auth-msg');
  const btn = document.getElementById('auth-btn');
  msg.textContent = 'Authenticating securely...';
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
        msg.textContent = 'Account created! You can now log in.';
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
    msg.textContent = `Error: ${err.message || err}`;
  } finally {
    btn.disabled = false;
  }
}

async function checkSession() {
  const { data: { session } } = await supabaseClient.auth.getSession();
  const landing = document.getElementById('landing-wrapper');
  const dashboard = document.getElementById('dashboard-section');
  const navActions = document.getElementById('nav-actions');
  const publicLinks = document.getElementById('public-nav-links');

  if (!session) {
    landing.classList.remove('hidden');
    dashboard.classList.add('hidden');
    navActions.classList.add('hidden');
    if (publicLinks) publicLinks.classList.remove('hidden');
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
  landing.classList.add('hidden');
  dashboard.classList.remove('hidden');
  navActions.classList.remove('hidden');
  if (publicLinks) publicLinks.classList.add('hidden');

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
    actions.innerHTML = `<span class="px-4 py-2 rounded-xl bg-purple-500/15 text-purple-300 border border-purple-500/30 font-bold text-xs uppercase tracking-wider">Super Admin Control</span>`;
    const { count: totalUsers } = await supabaseClient.from('profiles').select('*', { count: 'exact', head: true });
    const { count: totalOwners } = await supabaseClient.from('profiles').select('*', { count: 'exact', head: true }).eq('role', 'owner');
    const { count: totalTenants } = await supabaseClient.from('profiles').select('*', { count: 'exact', head: true }).eq('role', 'tenant');

    content.innerHTML = `
      <div class="glass-card rounded-2xl p-6 md:col-span-2">
        <h3 class="text-lg font-bold text-white mb-4">Platform Analytics Overview</h3>
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div class="p-5 rounded-xl bg-[#09090f] border border-slate-800"><p class="text-xs text-slate-400">Total Registered Users</p><p class="text-3xl font-extrabold text-white mt-1">${totalUsers || 0}</p></div>
          <div class="p-5 rounded-xl bg-[#09090f] border border-slate-800"><p class="text-xs text-slate-400">Property Owners</p><p class="text-3xl font-extrabold text-purple-400 mt-1">${totalOwners || 0}</p></div>
          <div class="p-5 rounded-xl bg-[#09090f] border border-slate-800"><p class="text-xs text-slate-400">Active Tenants</p><p class="text-3xl font-extrabold text-emerald-400 mt-1">${totalTenants || 0}</p></div>
        </div>
      </div>
    `;
  } else if (role === 'owner') {
    actions.innerHTML = `<button onclick="openAddPropertyModal()" class="px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-semibold text-sm shadow-lg shadow-purple-600/25 transition">+ Add New Property</button>`;
    const { data: properties } = await supabaseClient.from('properties').select('*');
    const { data: rents } = await supabaseClient.from('rent_records').select('*').order('due_date', { ascending: false });

    content.innerHTML = `
      <div class="glass-card rounded-2xl p-6">
        <h3 class="text-lg font-bold text-white mb-4">My Properties (${properties?.length || 0})</h3>
        <div class="space-y-3">
          ${(properties && properties.length) ? properties.map(p => `
            <div class="p-4 rounded-xl bg-[#09090f] border border-slate-800 flex justify-between items-center">
              <div><p class="font-bold text-white">${p.name}</p><p class="text-xs text-slate-400 mt-0.5">${p.address}, ${p.city}</p></div>
              <span class="text-xs px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-medium">Active</span>
            </div>
          `).join('') : '<p class="text-sm text-slate-500">No properties added yet. Click "+ Add New Property" to start.</p>'}
        </div>
      </div>
      <div class="glass-card rounded-2xl p-6">
        <h3 class="text-lg font-bold text-white mb-4">Rent Ledger & WhatsApp Alerts (${rents?.length || 0})</h3>
        <div class="space-y-3">
          ${(rents && rents.length) ? rents.map(r => `
            <div class="p-4 rounded-xl bg-[#09090f] border border-slate-800 flex justify-between items-center">
              <div><p class="font-bold text-white">PKR ${r.total_amount_pkr}</p><p class="text-xs text-slate-400 mt-0.5">Due: ${r.due_date} • Status: ${r.status}</p></div>
              <button onclick="sendWhatsAppReminder('${r.total_amount_pkr}', '${r.due_date}')" class="text-xs px-3 py-1.5 rounded-lg bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/25 font-semibold transition">WhatsApp</button>
            </div>
          `).join('') : '<p class="text-sm text-slate-500">No rent records found.</p>'}
        </div>
      </div>
    `;
  } else {
    const { data: rents } = await supabaseClient.from('rent_records').select('*').eq('tenant_id', currentUser.id);
    content.innerHTML = `
      <div class="glass-card rounded-2xl p-6 md:col-span-2">
        <h3 class="text-lg font-bold text-white mb-4">My Rent Invoices & Digital Receipts</h3>
        <div class="space-y-3">
          ${(rents && rents.length) ? rents.map(r => `
            <div class="p-4 rounded-xl bg-[#09090f] border border-slate-800 flex justify-between items-center">
              <div><p class="font-bold text-white">PKR ${r.total_amount_pkr}</p><p class="text-xs text-slate-400 mt-0.5">Due Date: ${r.due_date}</p></div>
              <span class="text-xs px-3 py-1 rounded-full bg-purple-500/15 text-purple-300 border border-purple-500/30 uppercase font-semibold">${r.status}</span>
            </div>
          `).join('') : '<p class="text-sm text-slate-500">No active rent invoices assigned to your account yet.</p>'}
        </div>
      </div>
    `;
  }
}

function openAddPropertyModal() {
  document.getElementById('modal-title').textContent = 'Add New Property';
  document.getElementById('modal-body').innerHTML = `
    <form onsubmit="submitNewProperty(event)" class="space-y-4">
      <div>
        <label class="block text-xs text-slate-400 mb-1">Building / House Name</label>
        <input type="text" id="prop-name" required placeholder="e.g. Al-Noor Heights, Flat 4B" class="w-full px-3.5 py-2.5 rounded-xl bg-[#09090f] border border-slate-800 text-white focus:border-purple-500 focus:outline-none" />
      </div>
      <div>
        <label class="block text-xs text-slate-400 mb-1">Full Address</label>
        <input type="text" id="prop-address" required placeholder="Block 6, PECHS" class="w-full px-3.5 py-2.5 rounded-xl bg-[#09090f] border border-slate-800 text-white focus:border-purple-500 focus:outline-none" />
      </div>
      <div>
        <label class="block text-xs text-slate-400 mb-1">City</label>
        <select id="prop-city" class="w-full px-3.5 py-2.5 rounded-xl bg-[#09090f] border border-slate-800 text-white focus:border-purple-500 focus:outline-none">
          <option value="Karachi">Karachi</option>
          <option value="Lahore">Lahore</option>
          <option value="Islamabad">Islamabad</option>
          <option value="Rawalpindi">Rawalpindi</option>
          <option value="Faisalabad">Faisalabad</option>
          <option value="Multan">Multan</option>
        </select>
      </div>
      <button type="submit" class="w-full py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold">Save Property</button>
    </form>
  `;
  document.getElementById('custom-modal').classList.remove('hidden');
}

async function submitNewProperty(e) {
  e.preventDefault();
  const name = document.getElementById('prop-name').value.trim();
  const address = document.getElementById('prop-address').value.trim();
  const city = document.getElementById('prop-city').value;

  const { error } = await supabaseClient.from('properties').insert({
    owner_id: currentUser.id,
    name,
    address,
    city
  });

  if (error) {
    alert(error.message);
  } else {
    closeModal();
    renderDashboard(currentProfile.role);
  }
}

function sendWhatsAppReminder(amount, dueDate) {
  const text = encodeURIComponent(`Assalam-o-Alaikum! RentVault Digital Reminder: Your monthly rent of PKR ${amount} is due on ${dueDate}. Thank you!`);
  window.open(`https://wa.me/?text=${text}`, '_blank');
}

async function logout() {
  await supabaseClient.auth.signOut();
  checkSession();
}

renderBlogs();
checkSession();
