/* =====================================================================
   AETHERIS OPS — Autonomous AI Marketing Agency (front-end only)

   Storage: there is no backend or database, so everything is kept in
   the browser's localStorage (key "aetheris.data.v1"). The logged-in
   session is kept in sessionStorage (per tab), so you can be the boss
   in one tab and the client in another and watch the chat sync.

   Login: DEMO LOGIN. Passwords are stored only as salted SHA-256
   hashes, but because everything runs in the browser this is NOT real
   security. A real deployment needs a server with sessions.

   Email: nothing in this app ever sends an email. "Send" buttons only
   change statuses and show a "Demo — no email sent" notice.
   ===================================================================== */
(function () {
  "use strict";

  const STORE_KEY = "aetheris.data.v1";
  const SESSION_KEY = "aetheris.session";
  const SESSION_HOURS = 8;

  // ---------------------------------------------------------------
  // Demo accounts (salted SHA-256; plaintext passwords are not stored)
  // ---------------------------------------------------------------
  const USERS = {
    boss: {
      role: "boss",
      display: "Agency Boss",
      salt: "e6867f132f4c8cc087d164cb",
      hash: "2815551387e48c8aa64aa96753fb2f6ff68716822f47e39be494feea5c6842d8",
    },
    client: {
      role: "client",
      display: "Baltic Brew Coffee Co.",
      clientId: "CL-001",
      salt: "43fd995e5869d7e80bc9a766",
      hash: "6748ebb1c1f891e87e46f1d83f455069dc8c1dcea143208bdd126ea807b9e738",
    },
  };

  const PLANS = {
    Silver: { price: 49, limits: { images: 15, copy: 10, videos: 1 }, perks: ["15 AI Graphics / Images", "10 Ad Copy & Social Posts", "1 Short Promo Video (15s)", "Top-up: €5 for 3 extra images"] },
    Gold: { price: 149, limits: { images: 60, copy: 40, videos: 5 }, perks: ["60 AI Graphics / Images", "40 Ad Copy & Email Flows", "5 Promo Videos / Reels (30s)", "Top-up: €5 for 4 extra images"] },
    Platinum: { price: 349, limits: { images: 200, copy: null, videos: 15 }, perks: ["200 AI Graphics / Images", "Unlimited Ad Copy & Funnels", "15 Videos + A/B Variants", "Priority 2-hour Agent Turnaround"] },
  };
  const PLAN_ORDER = ["Silver", "Gold", "Platinum"];

  const STATUSES = {
    new: { label: "New Lead", badge: "badge-new" },
    ready: { label: "Proposal Ready", badge: "badge-ready" },
    info: { label: "Information", badge: "badge-info" },
    waiting: { label: "Waiting for client", badge: "badge-waiting" },
    client: { label: "Client", badge: "badge-client" },
  };
  const FILTER_ORDER = [
    ["ready", "Proposal Ready (Edit & Send)"],
    ["new", "New Lead"],
    ["info", "Information"],
    ["waiting", "Waiting for client"],
    ["client", "Client"],
  ];

  // Demo base MRR shown on the original site; won leads add to it.
  const DEMO_BASE_MRR = 4969;

  // ---------------------------------------------------------------
  // Helpers
  // ---------------------------------------------------------------
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const uid = (p) => p + "-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const nowIso = () => new Date().toISOString();
  const fmtEUR = (n) => "€" + Number(n).toLocaleString("en-US");
  const DEMO = '<span class="demo-pill" title="Sample data for demonstration">Demo data</span>';

  function fmtTime(iso) {
    const d = new Date(iso);
    const today = new Date();
    const sameDay = d.toDateString() === today.toDateString();
    const t = d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    return sameDay ? "Today, " + t : d.toLocaleDateString([], { month: "short", day: "numeric" }) + ", " + t;
  }
  function fmtDate(ymd) {
    if (!ymd) return "—";
    const d = new Date(ymd + "T00:00:00");
    return d.toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" });
  }
  function todayYmd(offsetDays = 0) {
    const d = new Date();
    d.setDate(d.getDate() + offsetDays);
    return d.toISOString().slice(0, 10);
  }
  function isOverdue(task) {
    return !task.done && task.due && task.due < todayYmd(0);
  }
  function fmtBytes(n) {
    if (!n && n !== 0) return "";
    if (n < 1024) return n + " B";
    if (n < 1024 * 1024) return (n / 1024).toFixed(0) + " KB";
    return (n / 1024 / 1024).toFixed(1) + " MB";
  }

  async function sha256Hex(text) {
    if (!window.crypto || !crypto.subtle) throw new Error("Secure context required (open the site over https or localhost).");
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
    return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
  }

  // Deterministic PRNG so the 1,000 demo leads are identical on every load
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // ---------------------------------------------------------------
  // Demo data (generated, not stored in full: only lead changes are saved)
  // ---------------------------------------------------------------
  const BASE_LEADS = (function generateLeads() {
    const rnd = mulberry32(2026);
    const pre = ["Stratos", "Nordic", "Aether", "Vertex", "Veloce", "Pulse", "Nova", "Kinetix"];
    const suf = ["Works", "Dynamics", "Systems", "Studio", "Flow", "Commerce", "Group", "Labs", "Digital"];
    const ind = ["FinTech", "Cybersecurity", "E-Commerce", "HealthTech", "SaaS", "EdTech", "Local Retail", "Real Estate"];
    const contacts = ["founder", "ceo", "marketing", "growth", "hello"];
    const leads = [];
    for (let i = 1; i <= 1000; i++) {
      const name = pre[Math.floor(rnd() * pre.length)] + " " + suf[Math.floor(rnd() * suf.length)] + " #" + i;
      const slug = name.replace(/ #\d+$/, "").replace(/\s+/g, "").toLowerCase() + i;
      const plan = PLAN_ORDER[Math.floor(rnd() * 3)];
      let status = "new";
      if (i <= 18) status = "ready";
      else if (i <= 24) status = "waiting";
      else if (i <= 27) status = "info";
      leads.push({
        id: "LD-" + (1000 + i),
        company: name,
        email: contacts[i <= 18 ? 0 : Math.floor(rnd() * contacts.length)] + "@" + slug + ".io",
        industry: ind[Math.floor(rnd() * ind.length)],
        plan,
        status,
        employees: 10 + Math.floor(rnd() * 490),
        country: ["Latvia", "Estonia", "Lithuania", "Finland", "Sweden", "Germany", "Poland"][Math.floor(rnd() * 7)],
        demo: true,
      });
    }
    return leads;
  })();

  function defaultProposal(lead) {
    return {
      subject: `Scaling ${lead.company}'s Paid Acquisition with Autonomous AI Creative`,
      body:
        `Hi ${lead.company} Team,\n\n` +
        `Our Lead Research Agent identified high-growth potential in your ${lead.plan} segment. We propose deploying our 8-agent autonomous creative pod on the ${lead.plan} (€${PLANS[lead.plan].price})/mo plan—delivering scroll-stopping ad visuals, conversion copy, and short-form video reels within 24 hours.\n\n` +
        `Need quick bursts? Top up anytime at €5 per 3 custom AI graphics.\n\n` +
        `Best,\nAutonomous Growth Team`,
    };
  }

  function seedData() {
    const t0 = Date.now();
    const ago = (min) => new Date(t0 - min * 60000).toISOString();
    return {
      version: 1,
      leadState: {}, // leadId -> { status, subject, body, notes, history[] }
      agents: [
        { id: "A01", name: "Atlas — Lead Generator", team: "Sales Team", desc: "Enriching batch #42 (250 SaaS & E-com domains) to maintain 1,000-lead pool", done: 148 },
        { id: "A02", name: "Vesper — Lead Closer", team: "Sales Team", desc: "Drafting custom Gold-tier pitch decks for 12 high-intent leads", done: 19 },
        { id: "A03", name: "Clara — Account Manager", team: "Client & Growth", desc: "Converting client raw uploads & text notes into structured creative briefs", done: 11 },
        { id: "A04", name: "Marcus — Business Dev Manager", team: "Client & Growth", desc: "Scanning client credit balances for €5 image pack & tier upgrade triggers", done: 7 },
        { id: "A05", name: "Nova — Brand & Content Strategist", team: "Strategy", desc: "Benchmarking Q4 competitor ad hooks and audience sentiment", done: 9 },
        { id: "A06", name: "Julian — Creative Director & Copywriter", team: "Creative & Production", desc: "Writing 15-sec video scripts & Meta ad headlines for active Gold clients", done: 34 },
        { id: "A07", name: "Kira — Graphic/UI & Video Producer", team: "Creative & Production", desc: "Rendering 1080×1920 promo reels and ad carousel variants", done: 28 },
        { id: "A08", name: "Sentinel — Autonomous Project Manager", team: "Operations & Governance", desc: "Syncing 8-agent telemetry to Google Sheets & compiling Daily Executive Brief", done: 24 },
      ],
      tasks: [
        { id: "T-demo1", agentId: "A02", title: "Follow up on Platinum proposal", leadId: "LD-1019", due: todayYmd(2), done: false, createdAt: ago(300), demo: true },
        { id: "T-demo2", agentId: "A07", title: "Winter espresso carousel — 3 variants", leadId: null, due: todayYmd(1), done: false, createdAt: ago(200), demo: true },
      ],
      clients: [
        {
          id: "CL-001", username: "client", name: "Baltic Brew Coffee Co.", industry: "E-Commerce / Specialty Beverage", website: "https://balticbrew.example.com", tone: "Bold, minimalist, energetic",
          plan: "Gold", usage: { images: 42, copy: 29, videos: 3 }, extra: { images: 0, videos: 0 }, renews: "2027-01-03", logo: null,
          files: [{ id: "F-demo1", name: "new_pouch_mockup.png", size: 248000, type: "image/png", dataUrl: null, note: "Focus next week's graphics on sustainable packaging + student discount.", kind: "brief", at: ago(90), demo: true }],
          demo: true,
        },
        {
          id: "CL-002", username: null, name: "Nordlys Skincare", industry: "Beauty / DTC", website: "https://nordlys.example.com", tone: "Calm, clean, Scandinavian",
          plan: "Silver", usage: { images: 9, copy: 6, videos: 1 }, extra: { images: 0, videos: 0 }, renews: "2027-01-14", logo: null, files: [], demo: true,
        },
        {
          id: "CL-003", username: null, name: "Riga Bike Works", industry: "Local Retail / Sports", website: "https://rigabike.example.com", tone: "Adventurous, gritty, urban",
          plan: "Platinum", usage: { images: 121, copy: 55, videos: 8 }, extra: { images: 0, videos: 0 }, renews: "2026-12-28", logo: null, files: [], demo: true,
        },
      ],
      messages: [
        { id: "M-demo1", clientId: "CL-001", from: "boss", text: "Welcome aboard, Baltic Brew! I'm your project manager — message me here any time.", at: ago(180), read: { boss: true, client: true }, demo: true },
        { id: "M-demo2", clientId: "CL-001", from: "client", text: "Thanks! Could the next carousel lean into our winter blend?", at: ago(150), read: { boss: false, client: true }, demo: true },
        { id: "M-demo3", clientId: "CL-003", from: "client", text: "Are the A/B reel variants ready for review?", at: ago(60), read: { boss: false, client: true }, demo: true },
      ],
      deliverables: {
        "CL-001": [
          { kind: "IMAGE", by: "Kira (Designer)", title: "Winter Espresso Carousel (3 Variants)", at: ago(160), demo: true },
          { kind: "COPY", by: "Julian (Copywriter)", title: "Meta & LinkedIn Ad Hook Pack (10 Angles)", at: ago(255), demo: true },
          { kind: "VIDEO", by: "Kira (Video Producer)", title: "15s Cold Brew Launch Reel (1080x1920)", at: ago(60 * 26), demo: true },
        ],
      },
    };
  }

  // ---------------------------------------------------------------
  // Persistence
  // ---------------------------------------------------------------
  let DB;
  function load() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      DB = raw ? JSON.parse(raw) : null;
    } catch (e) {
      DB = null;
    }
    if (!DB || DB.version !== 1) {
      DB = seedData();
      save();
    }
  }
  function save() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(DB));
      return true;
    } catch (e) {
      toast("Browser storage is full — the last change could not be saved. Try a smaller file.", "error");
      return false;
    }
  }

  function lead(id) {
    const base = BASE_LEADS.find((l) => l.id === id);
    if (!base) return null;
    return Object.assign({}, base, DB.leadState[id] || {});
  }
  function allLeads() {
    return BASE_LEADS.map((b) => (DB.leadState[b.id] ? Object.assign({}, b, DB.leadState[b.id]) : b));
  }
  function updateLead(id, patch, historyText) {
    const st = DB.leadState[id] || (DB.leadState[id] = {});
    Object.assign(st, patch);
    if (historyText) {
      st.history = st.history || [];
      st.history.push({ at: nowIso(), text: historyText });
    }
    save();
  }
  const client = (id) => DB.clients.find((c) => c.id === id);
  const agent = (id) => DB.agents.find((a) => a.id === id);

  // ---------------------------------------------------------------
  // Session (demo login)
  // ---------------------------------------------------------------
  function getSession() {
    try {
      const s = JSON.parse(sessionStorage.getItem(SESSION_KEY) || "null");
      if (!s || !USERS[s.username] || Date.now() > s.exp) return null;
      return s;
    } catch (e) {
      return null;
    }
  }
  async function login(username, password) {
    const u = USERS[String(username || "").trim().toLowerCase()];
    if (!u) return null;
    const h = await sha256Hex(u.salt + ":" + password);
    if (h !== u.hash) return null;
    const name = String(username).trim().toLowerCase();
    const s = { username: name, role: u.role, clientId: u.clientId || null, token: uid("S"), exp: Date.now() + SESSION_HOURS * 3600 * 1000 };
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(s));
    return s;
  }
  function logout() {
    sessionStorage.removeItem(SESSION_KEY);
    closeModal();
    render();
  }

  // ---------------------------------------------------------------
  // UI primitives: toast + modal
  // ---------------------------------------------------------------
  function toast(text, kind) {
    const el = document.createElement("div");
    el.className = "toast" + (kind ? " " + kind : "");
    el.textContent = text;
    $("#toast-root").appendChild(el);
    setTimeout(() => el.remove(), 4200);
  }
  function openModal(html, { wide = false } = {}) {
    $("#modal-root").innerHTML = `<div class="modal-backdrop" data-close-backdrop><div class="modal${wide ? " wide" : ""}" role="dialog" aria-modal="true">${html}</div></div>`;
    const first = $("#modal-root .modal input, #modal-root .modal textarea, #modal-root .modal select");
    if (first) first.focus();
    return $("#modal-root .modal");
  }
  function closeModal() {
    $("#modal-root").innerHTML = "";
  }
  document.addEventListener("click", (e) => {
    if (e.target.matches("[data-close-backdrop]") || e.target.closest("[data-close]")) closeModal();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && $("#modal-root").innerHTML) closeModal();
  });

  // ---------------------------------------------------------------
  // Top-level render
  // ---------------------------------------------------------------
  const UI = { leadFilter: "ready", leadSearch: "", leadLimit: 50, chatClient: null, clientTab: "dash", pendingLogo: undefined };

  function render() {
    const s = getSession();
    const bar = $("#session-bar");
    if (!s) {
      bar.innerHTML = '<span class="demo-pill">Demo login</span>';
      renderLogin();
      return;
    }
    const u = USERS[s.username];
    bar.innerHTML = `
      <span class="demo-pill" title="Front-end demo login, not production security">Demo login</span>
      <div class="user-chip">
        <span>${esc(s.role === "client" && client(s.clientId) ? client(s.clientId).name : u.display)}</span>
        <span class="role-tag ${s.role}">${s.role}</span>
      </div>
      <button class="btn btn-lg" id="logout-btn">Log out</button>`;
    $("#logout-btn").onclick = logout;
    if (s.role === "boss") renderBoss();
    else renderClient(s.clientId);
  }

  // ---------------------------------------------------------------
  // Login page
  // ---------------------------------------------------------------
  function renderLogin() {
    $("#app").innerHTML = `
      <div class="login-wrap">
        <div class="login-card">
          <span class="demo-pill">Demo login — front-end only</span>
          <h1 style="margin-top:12px">Sign in to Aetheris Ops</h1>
          <p class="muted small" style="margin-top:6px">Boss accounts see the agency dashboard. Client accounts see only their client portal.</p>
          <form id="login-form" autocomplete="on">
            <div class="field"><label for="lg-user">Username</label><input class="input" id="lg-user" name="username" autocomplete="username" required /></div>
            <div class="field"><label for="lg-pass">Password</label><input class="input" id="lg-pass" name="password" type="password" autocomplete="current-password" required /></div>
            <div class="login-error" id="lg-err" role="alert"></div>
            <button class="btn btn-primary btn-lg" type="submit">Log in</button>
          </form>
          <div class="demo-accounts">
            <div class="label">Demo accounts (for testing)</div>
            <div class="demo-acc"><span>boss / Boss-2026</span><button class="btn" data-fill="boss|Boss-2026">Use</button></div>
            <div class="demo-acc"><span>client / Client-2026</span><button class="btn" data-fill="client|Client-2026">Use</button></div>
            <p class="dim small">Passwords are checked against salted SHA-256 hashes in the browser. There is no server, so this is a demo login, not real security.</p>
          </div>
        </div>
      </div>`;
    $$("[data-fill]").forEach((b) =>
      (b.onclick = () => {
        const [u, p] = b.dataset.fill.split("|");
        $("#lg-user").value = u;
        $("#lg-pass").value = p;
      })
    );
    $("#login-form").onsubmit = async (e) => {
      e.preventDefault();
      const err = $("#lg-err");
      err.textContent = "";
      try {
        const s = await login($("#lg-user").value, $("#lg-pass").value);
        if (!s) {
          err.textContent = "Wrong username or password.";
          $("#lg-pass").value = "";
          return;
        }
        UI.clientTab = "dash";
        render();
        window.scrollTo(0, 0);
      } catch (ex) {
        err.textContent = ex.message;
      }
    };
  }

  // =================================================================
  // BOSS DASHBOARD
  // =================================================================
  function renderBoss() {
    $("#app").innerHTML = `
      <div class="stack">
        <div class="demo-banner">Items marked <span class="demo-pill">Demo data</span> are sample data for this university project. Nothing here sends real emails or takes payments.</div>
        <section id="b-stats" class="stats"></section>
        <section class="sentinel">
          <div>
            <div class="sentinel-title"><span class="tag-green">AGENT 08 • PROJECT MANAGER</span> Google Sheet Tracker &amp; Daily Boss Brief</div>
            <p>Sentinel audits all 7 agents, syncs task rows to Google Sheets, and compiles your daily executive report. <span class="demo-pill">Demo — no email sent</span></p>
          </div>
          <div class="sentinel-actions">
            <input class="input" id="brief-email" value="boss@aetheris-agency.ai" aria-label="Brief email" />
            <button class="btn btn-primary btn-lg" id="brief-btn">Sync Sheet &amp; Send Daily Brief</button>
          </div>
        </section>
        <section>
          <div class="section-head">
            <h2>Autonomous AI Workforce (8 Agents) ${DEMO}</h2>
            <span class="mono small muted">Repo Architecture: markfulton/ai-employees</span>
          </div>
          <div class="agents" id="b-agents"></div>
        </section>
        <section class="table-card" id="b-tasks"></section>
        <section class="table-card" id="b-clients"></section>
        <section class="table-card" id="b-chat"></section>
        <section class="table-card" id="b-leads"></section>
        <div class="dim small" style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap">
          <span>Data is saved in this browser (localStorage).</span>
          <button class="btn-link" id="reset-demo">Reset demo data</button>
        </div>
      </div>`;
    $("#brief-btn").onclick = openBrief;
    $("#reset-demo").onclick = () => {
      if (!confirm("Reset all demo data in this browser? Chats, uploads, tasks and lead changes will be cleared.")) return;
      DB = seedData();
      save();
      UI.chatClient = null;
      renderBoss();
      toast("Demo data reset.");
    };
    renderBossStats();
    renderAgents();
    renderTasks();
    renderClientsTable();
    renderBossChat();
    renderLeads();
  }

  function renderBossStats() {
    const leads = allLeads();
    const ready = leads.filter((l) => l.status === "ready").length;
    const won = DB.clients.filter((c) => c.fromLead);
    const mrr = DEMO_BASE_MRR + won.reduce((s, c) => s + PLANS[c.plan].price, 0);
    $("#b-stats").innerHTML = `
      <div class="stat"><div class="stat-label">Autonomous Workforce</div><div class="stat-row"><span class="stat-value">8 / 8 Online</span><span class="stat-note live">Live</span></div></div>
      <div class="stat">${DEMO}<div class="stat-label">Lead Generator Pool</div><div class="stat-row"><span class="stat-value">${leads.length.toLocaleString("en-US")}</span><span class="stat-note">Enriched B2B Leads</span></div></div>
      <div class="stat"><div class="stat-label">Proposals Ready to Send</div><div class="stat-row"><span class="stat-value amber">${ready}</span><span class="stat-note">Drafted by Agent 02</span></div></div>
      <div class="stat">${DEMO}<div class="stat-label">Active Agency MRR</div><div class="stat-row"><span class="stat-value green">${fmtEUR(mrr)}</span><span class="stat-note">Silver/Gold/Platinum</span></div></div>`;
  }

  // ---------- Agents ----------
  function renderAgents() {
    const html = DB.agents
      .map((a) => {
        const open = DB.tasks.filter((t) => t.agentId === a.id && !t.done).sort((x, y) => (x.due || "").localeCompare(y.due || ""));
        const taskHtml = open.length
          ? `<div class="agent-tasks"><div class="t-head"><span>Assigned tasks</span><span>${open.length} open</span></div>${open
              .slice(0, 2)
              .map((t) => `<div class="t-item"><span title="${esc(t.title)}">${esc(t.title)}${t.leadId ? ` <span class="dim mono">${esc(t.leadId)}</span>` : ""}</span><span class="${isOverdue(t) ? "badge badge-overdue" : "dim"}">${isOverdue(t) ? "Overdue" : "Due " + esc(fmtDate(t.due).replace(/, \d{4}$/, ""))}</span></div>`)
              .join("")}${open.length > 2 ? `<div class="dim small">+${open.length - 2} more in Task Board</div>` : ""}</div>`
          : "";
        return `
        <article class="agent" data-agent="${a.id}">
          <div class="agent-top"><span class="team-tag">${esc(a.team)}</span><span class="status-dot">● Active</span></div>
          <h3>${esc(a.name)}</h3>
          <p class="desc">${esc(a.desc)}</p>
          ${taskHtml}
          <div class="agent-foot">
            <span>Done: <strong>${a.done}</strong></span>
            <span class="btns"><button class="btn" data-assign="${a.id}">+ Assign</button><button class="btn btn-run" data-run="${a.id}">▶ Run Step</button></span>
          </div>
        </article>`;
      })
      .join("");
    const box = $("#b-agents");
    box.innerHTML = html;
    $$("[data-run]", box).forEach(
      (b) =>
        (b.onclick = () => {
          const a = agent(b.dataset.run);
          a.done++;
          save();
          renderAgents();
          const card = $(`[data-agent="${a.id}"]`);
          card.classList.add("flash");
          toast(`${a.name.split(" — ")[0]} completed a step (simulated).`);
        })
    );
    $$("[data-assign]", box).forEach((b) => (b.onclick = () => openAssign({ agentId: b.dataset.assign })));
  }

  // ---------- Task assignment ----------
  function openAssign({ agentId = "", leadId = "" } = {}) {
    const ld = leadId ? lead(leadId) : null;
    openModal(`
      <div class="modal-head"><div><div class="modal-kicker">TASK ASSIGNMENT</div><h3>Assign a lead or task to an agent</h3></div><button class="modal-close" data-close aria-label="Close">✕</button></div>
      <form id="assign-form" class="modal-body">
        <div class="field"><label for="as-agent">Agent</label>
          <select class="input" id="as-agent" required>
            <option value="">Choose an agent…</option>
            ${DB.agents.map((a) => `<option value="${a.id}" ${a.id === agentId ? "selected" : ""}>${esc(a.name)}</option>`).join("")}
          </select></div>
        <div class="field"><label for="as-title">Task title</label><input class="input" id="as-title" required maxlength="120" value="${ld ? esc("Work lead: " + ld.company) : ""}" placeholder="e.g. Draft Platinum proposal follow-up" /></div>
        <div class="form-grid">
          <div class="field"><label for="as-lead">Lead ID (optional)</label><input class="input" id="as-lead" value="${esc(leadId)}" placeholder="e.g. LD-1004" list="lead-ids" /></div>
          <div class="field"><label for="as-due">Due date</label><input class="input" id="as-due" type="date" required min="${todayYmd(-365)}" value="${todayYmd(3)}" /></div>
        </div>
        <datalist id="lead-ids">${allLeads().filter((l) => l.status !== "new").map((l) => `<option value="${l.id}">${esc(l.company)}</option>`).join("")}</datalist>
        <div class="login-error" id="as-err"></div>
        <div class="modal-foot" style="margin-top:0"><button type="button" class="btn btn-lg" data-close>Cancel</button><button class="btn btn-primary btn-lg" type="submit">Assign task</button></div>
      </form>`);
    $("#assign-form").onsubmit = (e) => {
      e.preventDefault();
      const agentId = $("#as-agent").value;
      const title = $("#as-title").value.trim();
      const due = $("#as-due").value;
      let lid = $("#as-lead").value.trim().toUpperCase();
      if (lid && /^\d{4}$/.test(lid)) lid = "LD-" + lid;
      if (!agentId || !title || !due) return ($("#as-err").textContent = "Agent, title and due date are required.");
      if (lid && !lead(lid)) return ($("#as-err").textContent = `Lead ${lid} not found.`);
      DB.tasks.push({ id: uid("T"), agentId, title, leadId: lid || null, due, done: false, createdAt: nowIso() });
      if (lid) updateLead(lid, {}, `Assigned to ${agent(agentId).name.split(" — ")[0]}: "${title}" (due ${due})`);
      save();
      closeModal();
      renderAgents();
      renderTasks();
      toast(`Task assigned to ${agent(agentId).name.split(" — ")[0]}.`);
    };
  }

  function renderTasks() {
    const tasks = DB.tasks.slice().sort((a, b) => a.done - b.done || (a.due || "").localeCompare(b.due || ""));
    const openCount = tasks.filter((t) => !t.done).length;
    $("#b-tasks").innerHTML = `
      <div class="card-head">
        <div><h2>Task Board</h2><p>Assign leads or tasks to agents with a due date. ${openCount} open.</p></div>
        <button class="btn btn-primary btn-lg" id="new-task">+ Assign task</button>
      </div>
      <div class="table-wrap"><table>
        <thead><tr><th>Task</th><th>Agent</th><th>Lead</th><th>Due</th><th>Status</th><th class="right">Actions</th></tr></thead>
        <tbody>${
          tasks.length
            ? tasks
                .map((t) => {
                  const a = agent(t.agentId);
                  const ld = t.leadId ? lead(t.leadId) : null;
                  const st = t.done ? '<span class="badge badge-done">Done</span>' : isOverdue(t) ? '<span class="badge badge-overdue">Overdue</span>' : '<span class="badge badge-ready">Open</span>';
                  return `<tr>
                    <td>${esc(t.title)} ${t.demo ? DEMO : ""}</td>
                    <td>${esc(a ? a.name.split(" — ")[0] : t.agentId)}<span class="sub">${esc(a ? a.name.split(" — ")[1] : "")}</span></td>
                    <td>${ld ? `<button class="btn-link" data-lead-detail="${ld.id}">${esc(ld.id)}</button><span class="sub">${esc(ld.company)}</span>` : '<span class="dim">—</span>'}</td>
                    <td class="mono small">${esc(fmtDate(t.due))}</td>
                    <td>${st}</td>
                    <td class="right"><div class="row-actions"><button class="btn" data-task-toggle="${t.id}">${t.done ? "Reopen" : "Mark done"}</button><button class="btn btn-danger" data-task-del="${t.id}">Delete</button></div></td>
                  </tr>`;
                })
                .join("")
            : '<tr><td colspan="6" class="empty">No tasks yet. Use “+ Assign task”.</td></tr>'
        }</tbody>
      </table></div>`;
    $("#new-task").onclick = () => openAssign();
    $$("[data-task-toggle]").forEach(
      (b) =>
        (b.onclick = () => {
          const t = DB.tasks.find((x) => x.id === b.dataset.taskToggle);
          t.done = !t.done;
          if (t.done) {
            const a = agent(t.agentId);
            if (a) a.done++;
          }
          save();
          renderTasks();
          renderAgents();
        })
    );
    $$("[data-task-del]").forEach(
      (b) =>
        (b.onclick = () => {
          DB.tasks = DB.tasks.filter((x) => x.id !== b.dataset.taskDel);
          save();
          renderTasks();
          renderAgents();
        })
    );
    bindLeadDetailLinks($("#b-tasks"));
  }

  // ---------- Clients ----------
  function usageText(c) {
    const lim = PLANS[c.plan].limits;
    const L = (k) => (lim[k] == null ? "∞" : lim[k] + (c.extra && c.extra[k] ? c.extra[k] : 0));
    return `Img ${c.usage.images}/${L("images")} · Copy ${c.usage.copy}/${L("copy")} · Video ${c.usage.videos}/${L("videos")}`;
  }
  function unreadFor(clientId, who) {
    return DB.messages.filter((m) => m.clientId === clientId && m.from !== who && !m.read[who]).length;
  }

  function renderClientsTable() {
    $("#b-clients").innerHTML = `
      <div class="card-head"><div><h2>Clients</h2><p>Plan, usage, uploaded files and brand details for every client. Won leads are added here automatically.</p></div></div>
      <div class="table-wrap"><table>
        <thead><tr><th>Client</th><th>Plan</th><th>Usage this month</th><th>Uploaded files</th><th>Brand details</th><th class="right">Chat</th></tr></thead>
        <tbody>${DB.clients
          .map((c) => {
            const unread = unreadFor(c.id, "boss");
            const fileCount = c.files.length + (c.logo ? 1 : 0);
            return `<tr>
              <td><div style="display:flex;gap:10px;align-items:center">${c.logo ? `<img class="logo-thumb sm" src="${esc(c.logo.dataUrl || "")}" alt="${esc(c.name)} logo" />` : ""}<div><strong>${esc(c.name)}</strong> ${c.demo ? DEMO : ""}<span class="sub">${esc(c.id)}${c.username ? " · login: " + esc(c.username) : ""}${c.fromLead ? " · won from " + esc(c.fromLead) : ""}</span></div></div></td>
              <td><span class="tier ${c.plan}">${c.plan.toUpperCase()}</span><span class="sub">${fmtEUR(PLANS[c.plan].price)}/mo · renews ${esc(fmtDate(c.renews))}</span></td>
              <td class="mono small">${esc(usageText(c))}</td>
              <td>${fileCount ? `<button class="btn" data-files="${c.id}">View ${fileCount} file${fileCount > 1 ? "s" : ""}</button>` : '<span class="dim">None yet</span>'}</td>
              <td class="small">${esc(c.industry || "—")}<span class="sub">${esc(c.tone || "")}${/^https?:\/\//i.test(c.website || "") ? ` · <a href="${esc(c.website)}" target="_blank" rel="noopener noreferrer">${esc(c.website.replace(/^https?:\/\//i, ""))}</a>` : c.website ? " · " + esc(c.website) : ""}</span></td>
              <td class="right"><button class="btn btn-green-o" data-open-chat="${c.id}">Open chat${unread ? ` <span class="unread">${unread}</span>` : ""}</button></td>
            </tr>`;
          })
          .join("")}</tbody>
      </table></div>`;
    $$("[data-files]").forEach((b) => (b.onclick = () => openFiles(b.dataset.files)));
    $$("[data-open-chat]").forEach(
      (b) =>
        (b.onclick = () => {
          UI.chatClient = b.dataset.openChat;
          renderBossChat();
          $("#b-chat").scrollIntoView({ behavior: "smooth", block: "start" });
          setTimeout(() => $("#chat-input") && $("#chat-input").focus(), 400);
        })
    );
  }

  function fileItemHtml(f) {
    const isImg = f.dataUrl && /^data:image\//.test(f.dataUrl);
    return `<div class="file-item">
      ${isImg ? `<img src="${esc(f.dataUrl)}" alt="" />` : `<div class="ficon">${esc((f.name.split(".").pop() || "FILE").slice(0, 4).toUpperCase())}</div>`}
      <div class="finfo">
        <div class="fname">${esc(f.name)} ${f.demo ? DEMO : ""}</div>
        <div class="fnote">${esc(f.kind === "logo" ? "Brand logo" : f.kind === "brief" ? "Delivery brief upload" : "Upload")} · ${esc(fmtBytes(f.size))} · ${esc(fmtTime(f.at))}</div>
        ${f.note ? `<div class="fnote">“${esc(f.note)}”</div>` : ""}
        ${!f.dataUrl && !f.demo ? '<div class="fnote dim">Preview not stored (file too large for browser storage).</div>' : ""}
      </div>
      ${f.dataUrl ? `<a class="btn" href="${esc(f.dataUrl)}" download="${esc(f.name)}">Download</a>` : ""}
    </div>`;
  }

  function openFiles(clientId) {
    const c = client(clientId);
    const files = (c.logo ? [Object.assign({ kind: "logo" }, c.logo)] : []).concat(c.files.slice().reverse());
    openModal(
      `<div class="modal-head"><div><div class="modal-kicker">CLIENT UPLOADS</div><h3>${esc(c.name)}</h3></div><button class="modal-close" data-close aria-label="Close">✕</button></div>
       <div class="file-list">${files.map(fileItemHtml).join("") || '<div class="empty">No uploads yet.</div>'}</div>
       <div class="modal-foot"><button class="btn btn-lg" data-close>Close</button></div>`,
      { wide: true }
    );
  }

  // ---------- Boss chat ----------
  function threadHtml(clientId, viewer) {
    const msgs = DB.messages.filter((m) => m.clientId === clientId);
    if (!msgs.length) return '<div class="empty">No messages yet.</div>';
    const c = client(clientId);
    return msgs
      .map((m) => {
        if (m.from === "system") return `<div class="msg system">${esc(m.text)}<span class="meta">${esc(fmtTime(m.at))}</span></div>`;
        const mine = m.from === viewer;
        const who = m.from === "boss" ? "Project Manager" : c.name;
        return `<div class="msg ${mine ? "me" : "them"}"><span class="meta">${esc(who)} · ${esc(fmtTime(m.at))}${m.demo ? " · demo data" : ""}</span>${esc(m.text)}</div>`;
      })
      .join("");
  }
  function markRead(clientId, who) {
    let changed = false;
    DB.messages.forEach((m) => {
      if (m.clientId === clientId && !m.read[who]) {
        m.read[who] = true;
        changed = true;
      }
    });
    if (changed) save();
  }
  function sendMessage(clientId, from, text) {
    text = text.trim();
    if (!text) return false;
    DB.messages.push({ id: uid("M"), clientId, from, text: text.slice(0, 2000), at: nowIso(), read: { boss: from === "boss", client: from === "client" } });
    return save();
  }

  function renderBossChat() {
    const box = $("#b-chat");
    if (!box) return;
    const sorted = DB.clients.slice().sort((a, b) => {
      const la = DB.messages.filter((m) => m.clientId === a.id).pop();
      const lb = DB.messages.filter((m) => m.clientId === b.id).pop();
      return (lb ? lb.at : "").localeCompare(la ? la.at : "");
    });
    if (!UI.chatClient || !client(UI.chatClient)) UI.chatClient = sorted[0] && sorted[0].id;
    const c = client(UI.chatClient);
    if (c) markRead(c.id, "boss");
    box.innerHTML = `
      <div class="card-head"><div><h2>Client Chats</h2><p>Messages from clients to their project manager. Replies appear in the client's portal and are saved across refresh.</p></div></div>
      <div class="chat-layout">
        <div class="chat-list">${sorted
          .map((cl) => {
            const last = DB.messages.filter((m) => m.clientId === cl.id).pop();
            const unread = unreadFor(cl.id, "boss");
            return `<button data-chat="${cl.id}" class="${cl.id === UI.chatClient ? "active" : ""}"><span style="min-width:0"><span class="name">${esc(cl.name)}</span><span class="preview">${last ? esc((last.from === "boss" ? "You: " : "") + last.text) : "No messages yet"}</span></span>${unread ? `<span class="unread">${unread}</span>` : ""}</button>`;
          })
          .join("")}</div>
        <div class="chat-pane">
          ${
            c
              ? `<div class="chat-pane-head"><div><strong>${esc(c.name)}</strong> <span class="tier ${c.plan}">${c.plan.toUpperCase()}</span>${c.username ? "" : ' <span class="dim small">· no client login (messages are stored only)</span>'}</div><button class="btn" data-files="${c.id}">Files &amp; brand</button></div>
                 <div class="thread" id="thread">${threadHtml(c.id, "boss")}</div>
                 <form class="chat-form" id="chat-form"><textarea class="input" id="chat-input" rows="1" placeholder="Reply to ${esc(c.name)}…" maxlength="2000"></textarea><button class="btn btn-primary btn-lg" type="submit">Send</button></form>`
              : '<div class="empty">No clients yet.</div>'
          }
        </div>
      </div>`;
    $$("[data-chat]", box).forEach(
      (b) =>
        (b.onclick = () => {
          UI.chatClient = b.dataset.chat;
          renderBossChat();
          renderClientsTable();
        })
    );
    $$("[data-files]", box).forEach((b) => (b.onclick = () => openFiles(b.dataset.files)));
    const th = $("#thread");
    if (th) th.scrollTop = th.scrollHeight;
    const form = $("#chat-form");
    if (form) {
      const input = $("#chat-input");
      input.onkeydown = (e) => {
        if (e.key === "Enter" && !e.shiftKey) {
          e.preventDefault();
          form.requestSubmit();
        }
      };
      form.onsubmit = (e) => {
        e.preventDefault();
        if (sendMessage(c.id, "boss", input.value)) {
          renderBossChat();
          renderClientsTable();
          $("#chat-input").focus();
        }
      };
    }
    renderClientsTable();
  }

  // ---------- Leads ----------
  function statusBadge(st) {
    const s = STATUSES[st] || STATUSES.new;
    return `<span class="badge ${s.badge}">${s.label}</span>`;
  }

  function renderLeads() {
    const leads = allLeads();
    const counts = {};
    leads.forEach((l) => (counts[l.status] = (counts[l.status] || 0) + 1));
    const q = UI.leadSearch.trim().toLowerCase();
    const rows = leads.filter((l) => (UI.leadFilter === "all" || l.status === UI.leadFilter) && (!q || l.company.toLowerCase().includes(q) || l.industry.toLowerCase().includes(q) || l.id.toLowerCase().includes(q)));
    const shown = rows.slice(0, UI.leadLimit);
    const box = $("#b-leads");
    const hadFocus = document.activeElement && document.activeElement.id === "lead-search";
    box.innerHTML = `
      <div class="card-head">
        <div><h2>Sales Pipeline &amp; Proposal Queue (${leads.length.toLocaleString("en-US")} Leads) ${DEMO}</h2>
        <p>Agent 01 generates 1,000 leads • Agent 02 drafts proposals ready for Boss review, edit &amp; send. Sent proposals move to “Waiting for client”.</p></div>
        <div class="table-tools">
          <input class="input" id="lead-search" placeholder="Search company or industry..." value="${esc(UI.leadSearch)}" />
          <select class="input" id="lead-filter" aria-label="Status filter">
            <option value="all" ${UI.leadFilter === "all" ? "selected" : ""}>All Statuses (${leads.length.toLocaleString("en-US")})</option>
            ${FILTER_ORDER.map(([k, label]) => `<option value="${k}" ${UI.leadFilter === k ? "selected" : ""}>${label} (${counts[k] || 0})</option>`).join("")}
          </select>
        </div>
      </div>
      <div class="table-wrap"><table>
        <thead><tr><th>Lead ID</th><th>Company &amp; Contact</th><th>Industry</th><th>Recommended Plan</th><th>Status</th><th class="right">Boss Actions</th></tr></thead>
        <tbody>${
          shown.length
            ? shown
                .map(
                  (l) => `<tr>
              <td class="lead-id">${l.id}</td>
              <td><strong>${esc(l.company)}</strong><span class="sub">${esc(l.email)}</span></td>
              <td>${esc(l.industry)}</td>
              <td class="plan-txt">${l.plan} (€${PLANS[l.plan].price})</td>
              <td>${statusBadge(l.status)}</td>
              <td class="right"><div class="row-actions">${leadActions(l)}</div></td>
            </tr>`
                )
                .join("")
            : '<tr><td colspan="6" class="empty">No leads match this filter.</td></tr>'
        }</tbody>
      </table></div>
      <div class="table-foot"><span>Showing ${shown.length} of ${rows.length}</span>${rows.length > shown.length ? '<button class="btn" id="lead-more">Show 50 more</button>' : ""}</div>`;
    const search = $("#lead-search");
    search.oninput = () => {
      UI.leadSearch = search.value;
      UI.leadLimit = 50;
      renderLeads();
    };
    if (hadFocus) {
      search.focus();
      search.setSelectionRange(search.value.length, search.value.length);
    }
    $("#lead-filter").onchange = (e) => {
      UI.leadFilter = e.target.value;
      UI.leadLimit = 50;
      renderLeads();
    };
    const more = $("#lead-more");
    if (more) more.onclick = () => ((UI.leadLimit += 50), renderLeads());
    $$("[data-proposal]", box).forEach((b) => (b.onclick = () => openProposal(b.dataset.proposal)));
    $$("[data-won]", box).forEach((b) => (b.onclick = () => markWon(b.dataset.won)));
    bindLeadDetailLinks(box);
  }

  function leadActions(l) {
    const info = `<button class="btn" data-lead-detail="${l.id}">Info</button>`;
    if (l.status === "ready") return info + `<button class="btn" data-proposal="${l.id}">View / Edit Proposal</button>`;
    if (l.status === "waiting") return info + `<button class="btn btn-green-o" data-won="${l.id}">Mark as won</button>`;
    if (l.status === "client") return info + `<span class="badge badge-client">Won ✓</span>`;
    return info + `<button class="btn" data-proposal="${l.id}">Draft Proposal</button>`;
  }

  function bindLeadDetailLinks(root) {
    $$("[data-lead-detail]", root).forEach((b) => (b.onclick = () => openLeadDetail(b.dataset.leadDetail)));
  }

  function refreshLeadViews() {
    renderBossStats();
    renderLeads();
    renderClientsTable();
    renderTasks();
  }

  function openProposal(id) {
    const l = lead(id);
    const d = defaultProposal(l);
    openModal(`
      <div class="modal-head"><div><div class="modal-kicker">AGENT 02 • LEAD CLOSER DRAFT</div><h3>${esc(l.company)} (${l.plan} (€${PLANS[l.plan].price}))</h3></div><button class="modal-close" data-close aria-label="Close">✕</button></div>
      <div class="modal-body">
        <div class="field"><label for="pr-subj">Email Subject Line</label><input class="input" id="pr-subj" value="${esc(l.subject || d.subject)}" /></div>
        <div class="field"><label for="pr-body">Proposal Pitch Body (Editable)</label><textarea class="input" id="pr-body" rows="9">${esc(l.body || d.body)}</textarea></div>
        <div class="demo-banner">Demo mode — “Approve &amp; Send” does not send an email to ${esc(l.email)}. It marks the lead as “Waiting for client”.</div>
      </div>
      <div class="modal-foot"><button class="btn btn-lg" id="pr-save">Save Draft</button><button class="btn btn-primary btn-lg" id="pr-send">Approve &amp; Send Proposal</button></div>`);
    const collect = () => ({ subject: $("#pr-subj").value, body: $("#pr-body").value });
    $("#pr-save").onclick = () => {
      updateLead(id, Object.assign(collect(), l.status === "new" || l.status === "info" ? { status: "ready" } : {}), "Proposal draft saved");
      closeModal();
      refreshLeadViews();
      toast("Draft saved.");
    };
    $("#pr-send").onclick = () => {
      updateLead(id, Object.assign(collect(), { status: "waiting", sentAt: nowIso() }), "Proposal approved & marked sent (demo — no email) → Waiting for client");
      closeModal();
      refreshLeadViews();
      toast(`Demo — no email sent. ${l.company} is now “Waiting for client”.`, "warn");
    };
  }

  function markWon(id) {
    const l = lead(id);
    if (l.status === "client") return;
    updateLead(id, { status: "client", wonAt: nowIso() }, "Marked as won → Client");
    if (!DB.clients.some((c) => c.fromLead === id)) {
      const renew = new Date();
      renew.setMonth(renew.getMonth() + 1);
      DB.clients.push({
        id: "CL-" + id.replace("LD-", ""), username: null, name: l.company, industry: l.industry, website: "", tone: "", plan: l.plan,
        usage: { images: 0, copy: 0, videos: 0 }, extra: { images: 0, videos: 0 }, renews: renew.toISOString().slice(0, 10), logo: null, files: [], fromLead: id, demo: true,
      });
      DB.messages.push({ id: uid("M"), clientId: "CL-" + id.replace("LD-", ""), from: "system", text: `${l.company} became a client on the ${l.plan} plan.`, at: nowIso(), read: { boss: true, client: true } });
      save();
    }
    closeModal();
    refreshLeadViews();
    renderBossChat();
    toast(`${l.company} marked as won and added to Clients.`);
  }

  function openLeadDetail(id) {
    const l = lead(id);
    const tasks = DB.tasks.filter((t) => t.leadId === id);
    openModal(
      `
      <div class="modal-head"><div><div class="modal-kicker">LEAD INFORMATION ${l.demo ? "• DEMO DATA" : ""}</div><h3>${esc(l.company)}</h3></div><button class="modal-close" data-close aria-label="Close">✕</button></div>
      <div class="modal-body">
        <dl class="kv">
          <dt>Lead ID</dt><dd class="mono">${l.id}</dd>
          <dt>Status</dt><dd>${statusBadge(l.status)}</dd>
          <dt>Contact</dt><dd>${esc(l.email)}</dd>
          <dt>Industry</dt><dd>${esc(l.industry)}</dd>
          <dt>Company size</dt><dd>${l.employees} employees · ${esc(l.country)}</dd>
          <dt>Recommended plan</dt><dd class="plan-txt">${l.plan} (€${PLANS[l.plan].price}/mo)</dd>
          ${l.sentAt ? `<dt>Proposal sent</dt><dd>${esc(fmtTime(l.sentAt))} <span class="dim">(demo — no email)</span></dd>` : ""}
          <dt>Assigned tasks</dt><dd>${tasks.length ? tasks.map((t) => `${esc(t.title)} → ${esc(agent(t.agentId).name.split(" — ")[0])} (due ${esc(fmtDate(t.due))}${t.done ? ", done" : ""})`).join("<br>") : '<span class="dim">None</span>'}</dd>
        </dl>
        <div class="field"><label for="ld-notes">Research notes</label><textarea class="input" id="ld-notes" rows="3" placeholder="What do we still need to find out?">${esc(l.notes || "")}</textarea></div>
        ${l.history && l.history.length ? `<div class="field"><span class="label">History</span><div class="history">${l.history.map((h) => `<div>${esc(fmtTime(h.at))} — ${esc(h.text)}</div>`).join("")}</div></div>` : ""}
      </div>
      <div class="modal-foot">
        <button class="btn btn-lg" id="ld-assign">Assign to agent</button>
        <button class="btn btn-lg" id="ld-save">Save notes</button>
        ${l.status !== "client" && l.status !== "info" ? '<button class="btn btn-lg" id="ld-info" style="color:var(--blue)">Set status: Information</button>' : ""}
        ${l.status !== "client" && l.status !== "waiting" ? '<button class="btn btn-lg" id="ld-proposal">Open proposal</button>' : ""}
        ${l.status === "waiting" ? '<button class="btn btn-primary btn-lg" id="ld-won">Mark as won</button>' : ""}
      </div>`,
      { wide: true }
    );
    const notes = () => $("#ld-notes").value;
    $("#ld-save").onclick = () => {
      updateLead(id, { notes: notes() }, "Notes updated");
      closeModal();
      toast("Notes saved.");
    };
    $("#ld-assign").onclick = () => {
      updateLead(id, { notes: notes() });
      openAssign({ leadId: id });
    };
    const info = $("#ld-info");
    if (info)
      info.onclick = () => {
        updateLead(id, { status: "info", notes: notes() }, "Status → Information (gathering details)");
        closeModal();
        refreshLeadViews();
        toast(`${l.company} set to “Information”.`);
      };
    const pr = $("#ld-proposal");
    if (pr) pr.onclick = () => (updateLead(id, { notes: notes() }), openProposal(id));
    const won = $("#ld-won");
    if (won) won.onclick = () => markWon(id);
  }

  // ---------- Daily brief (no email) ----------
  function openBrief() {
    const leads = allLeads();
    const c = (s) => leads.filter((l) => l.status === s).length;
    const openTasks = DB.tasks.filter((t) => !t.done);
    const overdue = openTasks.filter(isOverdue);
    const unread = DB.clients.reduce((s, cl) => s + unreadFor(cl.id, "boss"), 0);
    const to = $("#brief-email").value || "(no address)";
    const text = [
      `DAILY EXECUTIVE BRIEF — ${new Date().toLocaleDateString([], { weekday: "long", year: "numeric", month: "long", day: "numeric" })}`,
      `Compiled by Sentinel (Agent 08)`,
      ``,
      `PIPELINE`,
      `  Proposals ready: ${c("ready")}   Waiting for client: ${c("waiting")}   Information: ${c("info")}   Won: ${c("client")}`,
      ``,
      `CLIENTS`,
      ...DB.clients.map((cl) => `  ${cl.name} — ${cl.plan} — ${usageText(cl)}`),
      `  Unread client messages: ${unread}`,
      ``,
      `TASKS`,
      `  Open: ${openTasks.length}   Overdue: ${overdue.length}`,
      ...openTasks.slice(0, 8).map((t) => `  • ${t.title} → ${agent(t.agentId).name.split(" — ")[0]} (due ${t.due})`),
      ``,
      `AGENTS`,
      ...DB.agents.map((a) => `  ${a.name.split(" — ")[0].padEnd(9)} steps done: ${a.done}`),
    ].join("\n");
    openModal(
      `<div class="modal-head"><div><div class="modal-kicker">AGENT 08 • SENTINEL</div><h3>Daily Boss Brief</h3></div><button class="modal-close" data-close aria-label="Close">✕</button></div>
       <div class="demo-banner" style="margin-bottom:14px">Demo mode — this brief was NOT emailed to ${esc(to)} and no Google Sheet was changed. Copy it if you need it.</div>
       <pre class="brief" id="brief-text">${esc(text)}</pre>
       <div class="modal-foot"><button class="btn btn-lg" id="brief-copy">Copy brief</button><button class="btn btn-primary btn-lg" data-close>Done</button></div>`,
      { wide: true }
    );
    $("#brief-copy").onclick = async () => {
      try {
        await navigator.clipboard.writeText(text);
        toast("Brief copied.");
      } catch (e) {
        toast("Copy failed — select the text manually.", "warn");
      }
    };
  }

  // =================================================================
  // CLIENT DASHBOARD
  // =================================================================
  function renderClient(clientId) {
    const c = client(clientId);
    if (!c) {
      $("#app").innerHTML = '<div class="empty">Client record not found. Ask the boss to reset demo data.</div>';
      return;
    }
    $("#app").innerHTML = `
      <div class="stack">
        <div class="client-head">
          <div class="client-title">
            ${c.logo && c.logo.dataUrl ? `<img class="logo-thumb" src="${esc(c.logo.dataUrl)}" alt="${esc(c.name)} logo" />` : ""}
            <div><h1>${esc(c.name)} — Client Portal</h1><p>Manage your subscription package, view AI-generated media, and upload raw assets for your next delivery.</p></div>
          </div>
          <div class="subtabs">
            <button class="subtab ${UI.clientTab === "dash" ? "active" : ""}" data-tab="dash">Dashboard &amp; Deliveries</button>
            <button class="subtab ${UI.clientTab === "profile" ? "active" : ""}" data-tab="profile">Welcome Profile &amp; Plan Setup</button>
          </div>
        </div>
        <div id="c-body"></div>
      </div>`;
    $$("[data-tab]").forEach(
      (b) =>
        (b.onclick = () => {
          UI.clientTab = b.dataset.tab;
          UI.pendingLogo = undefined;
          renderClient(clientId);
        })
    );
    if (UI.clientTab === "profile") renderClientProfile(c);
    else renderClientDash(c);
  }

  function limitOf(c, k) {
    const base = PLANS[c.plan].limits[k];
    if (base == null) return null;
    return base + ((c.extra && c.extra[k]) || 0);
  }

  function renderClientDash(c) {
    const p = PLANS[c.plan];
    const isTop = c.plan === "Platinum";
    const meter = (k) => {
      const lim = limitOf(c, k);
      const pct = lim ? Math.min(100, Math.round((c.usage[k] / lim) * 100)) : 0;
      return lim == null ? "" : `<div class="meter"><span style="width:${pct}%"></span></div>`;
    };
    const delivs = (DB.deliverables[c.id] || []).slice();
    const briefs = c.files.filter((f) => f.kind === "brief").slice().reverse();
    $("#c-body").innerHTML = `
      <div class="stack">
        <div class="grid-plan">
          <div class="card plan-card">
            <div class="plan-label"><span>My Enrolled Plan ${c.demo ? DEMO : ""}</span><span class="tier ${c.plan}">${c.plan.toUpperCase()} TIER</span></div>
            <div class="plan-price">€${p.price} / month</div>
            <div class="plan-meta">${esc(c.name)} • ${esc(c.industry)} • Monthly (Renews ${esc(fmtDate(c.renews))})</div>
            <div class="plan-actions">
              <button class="btn btn-primary" id="upgrade-btn" ${isTop ? "disabled title='You are on the top plan'" : ""}>${isTop ? "Top plan ✓" : "⬆ Upgrade plan"}</button>
              <button class="btn btn-green-o" data-topup="images">+ Buy ${c.plan === "Silver" ? 3 : 4} Images (€5)</button>
              <button class="btn btn-purple-o" data-topup="videos">+ Buy 1 Video (€12)</button>
            </div>
          </div>
          <div class="card"><div class="usage-grid">
            <div class="usage"><div class="u-label">Images Generated</div><div class="u-val">${c.usage.images} / ${limitOf(c, "images")}</div>${meter("images")}<div class="u-by">Produced by Kira (Agent 07)</div></div>
            <div class="usage"><div class="u-label">Copy &amp; Content Packs</div><div class="u-val">${c.usage.copy} / ${limitOf(c, "copy") == null ? "∞" : limitOf(c, "copy")}</div>${meter("copy")}<div class="u-by">Written by Julian (Agent 06)</div></div>
            <div class="usage"><div class="u-label">Promo Videos Rendered</div><div class="u-val">${c.usage.videos} / ${limitOf(c, "videos")}</div>${meter("videos")}<div class="u-by">Produced by Kira (Agent 07)</div></div>
          </div></div>
        </div>

        <div class="grid-2">
          <div class="card">
            <h3>Request Next Delivery (Raw Assets &amp; Prompt)</h3>
            <p class="muted small" style="margin:6px 0 16px">Upload raw product photos/logos and add instructions. Account Manager Clara (Agent 03) will route your brief to the Creative Pod. Your project manager can see every upload.</p>
            <form id="brief-form" class="modal-body">
              <div class="field"><label for="br-file">Attach Raw Graphic / Logo / Product Photo</label><input class="input" type="file" id="br-file" accept="image/*,.pdf,.txt,.doc,.docx" /></div>
              <div class="field"><label for="br-text">Text Suggestions for Next Batch</label><textarea class="input" id="br-text" rows="3" maxlength="1000" placeholder="e.g., Create 3 Instagram story graphics highlighting our weekend €5 bundle offer..."></textarea></div>
              <div><button class="btn btn-primary btn-lg" type="submit">Send Brief to Account Manager (Agent 03)</button></div>
            </form>
          </div>
          <div class="card">
            <h3 style="margin-bottom:16px">Recent AI Deliverables &amp; Active Briefs</h3>
            <div class="deliv-list">
              ${briefs
                .slice(0, 3)
                .map(
                  (f) => `<div class="deliv brief"><div><div class="kind">NEXT DELIVERY BRIEF${f.name ? " • " + esc(f.name) : ""}</div><div class="title">${esc(f.note || "(no instructions)")}</div></div><div style="display:flex;flex-direction:column;align-items:flex-end;gap:6px"><span class="chip-green">Assigned to Clara &amp; Nova</span>${f.demo ? DEMO : `<span class="when">${esc(fmtTime(f.at))}</span>`}</div></div>`
                )
                .join("")}
              ${delivs
                .map((d) => `<div class="deliv"><div><div class="kind">[${esc(d.kind)}] • ${esc(d.by)}</div><div class="title">${esc(d.title)}</div></div><div style="display:flex;flex-direction:column;align-items:flex-end;gap:6px"><span class="when">${esc(fmtTime(d.at))}</span>${d.demo ? DEMO : ""}</div></div>`)
                .join("")}
              ${!briefs.length && !delivs.length ? '<div class="empty">No deliverables yet.</div>' : ""}
            </div>
          </div>
        </div>

        <section class="table-card" id="c-chat"></section>
      </div>`;

    const up = $("#upgrade-btn");
    if (!isTop) up.onclick = () => openUpgrade(client(c.id));
    $$("[data-topup]").forEach(
      (b) =>
        (b.onclick = () => {
          const k = b.dataset.topup;
          const cc = client(c.id);
          cc.extra = cc.extra || { images: 0, videos: 0 };
          cc.extra[k] = (cc.extra[k] || 0) + (k === "images" ? (cc.plan === "Silver" ? 3 : 4) : 1);
          save();
          renderClientDash(cc);
          toast("Top-up added. Demo — no payment taken.", "warn");
        })
    );
    $("#brief-form").onsubmit = async (e) => {
      e.preventDefault();
      const file = $("#br-file").files[0];
      const note = $("#br-text").value.trim();
      if (!file && !note) return toast("Attach a file or write instructions first.", "warn");
      const entry = { id: uid("F"), name: file ? file.name : "", size: file ? file.size : 0, type: file ? file.type : "", dataUrl: null, note, kind: "brief", at: nowIso() };
      if (file) entry.dataUrl = await fileToStoredDataUrl(file, 900);
      c = client(c.id);
      c.files.push(entry);
      if (!save()) {
        entry.dataUrl = null;
        if (!save()) {
          c.files.pop();
          return;
        }
        toast("File saved without preview (too large for browser storage).", "warn");
      }
      DB.messages.push({ id: uid("M"), clientId: c.id, from: "system", text: `New delivery brief uploaded${file ? ": " + file.name : ""}.`, at: nowIso(), read: { boss: false, client: true } });
      save();
      renderClientDash(c);
      toast("Brief sent to Clara (Agent 03). Your project manager can see it.");
    };
    renderClientChat(c);
  }

  function renderClientChat(c) {
    const box = $("#c-chat");
    if (!box) return;
    markRead(c.id, "client");
    box.innerHTML = `
      <div class="card-head"><div><h2>Chat with your Project Manager</h2><p>Ask questions about your plan or deliveries. Messages are saved and answered from the agency dashboard.</p></div></div>
      <div class="chat-pane" style="border-top:1px solid var(--line)">
        <div class="thread" id="c-thread">${threadHtml(c.id, "client")}</div>
        <form class="chat-form" id="c-chat-form"><textarea class="input" id="c-chat-input" rows="1" maxlength="2000" placeholder="Message your project manager…"></textarea><button class="btn btn-primary btn-lg" type="submit">Send</button></form>
      </div>`;
    const th = $("#c-thread");
    th.scrollTop = th.scrollHeight;
    const input = $("#c-chat-input");
    input.onkeydown = (e) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        $("#c-chat-form").requestSubmit();
      }
    };
    $("#c-chat-form").onsubmit = (e) => {
      e.preventDefault();
      if (sendMessage(c.id, "client", input.value)) {
        renderClientChat(client(c.id));
        $("#c-chat-input").focus();
      }
    };
  }

  function planCardsHtml(selected, minPlan, name = "plan") {
    const minIdx = PLAN_ORDER.indexOf(minPlan);
    return PLAN_ORDER.map((k, i) => {
      const p = PLANS[k];
      const disabled = i < minIdx;
      return `<label class="plan-opt ${k === selected ? "selected" : ""} ${disabled ? "disabled" : ""}">
        <input type="radio" name="${name}" value="${k}" ${k === selected ? "checked" : ""} ${disabled ? "disabled" : ""} />
        <div class="p-name ${k}">${k.toUpperCase()}${k === "Gold" ? " (MOST POPULAR)" : ""}</div>
        <div class="p-price">€${p.price}<small>/ month</small></div>
        <ul>${p.perks.map((x) => `<li>• ${esc(x)}</li>`).join("")}</ul>
      </label>`;
    }).join("");
  }
  function bindPlanCards(root) {
    $$(".plan-opt input", root).forEach(
      (r) =>
        (r.onchange = () => {
          $$(".plan-opt", root).forEach((l) => l.classList.toggle("selected", l.querySelector("input").checked));
        })
    );
  }

  function changePlan(c, newPlan, how) {
    const old = c.plan;
    if (old === newPlan) return false;
    c.plan = newPlan;
    DB.messages.push({ id: uid("M"), clientId: c.id, from: "system", text: `${c.name} ${how} from ${old} to ${newPlan} (€${PLANS[newPlan].price}/mo). Demo — no payment taken.`, at: nowIso(), read: { boss: false, client: true } });
    return true;
  }

  function openUpgrade(c) {
    const nextIdx = PLAN_ORDER.indexOf(c.plan) + 1;
    const modal = openModal(
      `<div class="modal-head"><div><div class="modal-kicker">UPGRADE PLAN</div><h3>Choose a higher plan for ${esc(c.name)}</h3></div><button class="modal-close" data-close aria-label="Close">✕</button></div>
       <p class="muted small">Current plan: <strong>${c.plan}</strong> (€${PLANS[c.plan].price}/mo). Your usage carries over and limits increase right away.</p>
       <div class="plan-options">${planCardsHtml(PLAN_ORDER[nextIdx], PLAN_ORDER[nextIdx], "upg")}</div>
       <div class="demo-banner">Demo mode — no payment is taken. Your project manager is notified in chat.</div>
       <div class="modal-foot"><button class="btn btn-lg" data-close>Cancel</button><button class="btn btn-primary btn-lg" id="upg-confirm">Confirm upgrade</button></div>`,
      { wide: true }
    );
    bindPlanCards(modal);
    $("#upg-confirm").onclick = () => {
      const sel = $('input[name="upg"]:checked', modal);
      if (!sel) return;
      c = client(c.id);
      changePlan(c, sel.value, "upgraded");
      save();
      closeModal();
      renderClient(c.id);
      toast(`Upgraded to ${sel.value}. Demo — no payment taken.`, "warn");
    };
  }

  function renderClientProfile(c) {
    const logoNow = UI.pendingLogo !== undefined ? UI.pendingLogo : c.logo;
    $("#c-body").innerHTML = `
      <div class="card" style="padding:24px">
        <h2>Welcome Brand Onboarding &amp; Package Selection</h2>
        <p class="muted small" style="margin-top:6px">Configure your brand profile so Agents 03–07 automatically tailor visuals, copy, and videos to your identity.</p>
        <form id="profile-form">
          <div class="plan-options">${planCardsHtml(c.plan, "Silver")}</div>
          <div class="form-grid">
            <div class="field"><label for="pf-name">Company / Brand Name</label><input class="input" id="pf-name" required maxlength="80" value="${esc(c.name)}" /></div>
            <div class="field"><label for="pf-ind">Industry / Niche</label><input class="input" id="pf-ind" maxlength="80" value="${esc(c.industry)}" /></div>
            <div class="field"><label for="pf-web">Website URL</label><input class="input" id="pf-web" type="url" maxlength="200" value="${esc(c.website)}" placeholder="https://" /></div>
            <div class="field"><label for="pf-tone">Brand Tone &amp; Visual Style</label><input class="input" id="pf-tone" maxlength="120" value="${esc(c.tone)}" /></div>
            <div class="field full"><label for="pf-logo">Brand Logo</label>
              <div class="logo-row">
                <div class="logo-preview" id="pf-logo-prev">${logoNow && logoNow.dataUrl ? `<img src="${esc(logoNow.dataUrl)}" alt="Logo preview" />` : "No logo"}</div>
                <div style="flex:1;display:flex;flex-direction:column;gap:6px">
                  <input class="input" type="file" id="pf-logo" accept="image/png,image/jpeg,image/svg+xml,image/webp" />
                  <span class="dim small">PNG, JPG, SVG or WebP. It's resized and saved with your brand profile; your project manager can see it.${logoNow ? ' <button type="button" class="btn-link" id="pf-logo-rm">Remove logo</button>' : ""}</span>
                </div>
              </div>
            </div>
          </div>
          <div style="margin-top:20px"><button class="btn btn-primary btn-lg" type="submit">Save Brand Profile &amp; Activate Subscription</button></div>
        </form>
      </div>`;
    bindPlanCards($("#c-body"));
    $("#pf-logo").onchange = async (e) => {
      const f = e.target.files[0];
      if (!f) return;
      if (!/^image\//.test(f.type)) return toast("Please choose an image file.", "warn");
      const dataUrl = await fileToStoredDataUrl(f, 256);
      UI.pendingLogo = { name: f.name, size: f.size, type: f.type, dataUrl, at: nowIso() };
      $("#pf-logo-prev").innerHTML = dataUrl ? `<img src="${esc(dataUrl)}" alt="Logo preview" />` : "Too large";
    };
    const rm = $("#pf-logo-rm");
    if (rm)
      rm.onclick = () => {
        UI.pendingLogo = null;
        renderClientProfile(c);
      };
    $("#profile-form").onsubmit = (e) => {
      e.preventDefault();
      c = client(c.id);
      const prev = JSON.parse(JSON.stringify(c));
      c.name = $("#pf-name").value.trim() || c.name;
      c.industry = $("#pf-ind").value.trim();
      c.website = $("#pf-web").value.trim();
      c.tone = $("#pf-tone").value.trim();
      if (UI.pendingLogo !== undefined) c.logo = UI.pendingLogo;
      const sel = $('#profile-form input[name="plan"]:checked');
      if (sel && sel.value !== c.plan) changePlan(c, sel.value, PLAN_ORDER.indexOf(sel.value) > PLAN_ORDER.indexOf(c.plan) ? "upgraded" : "changed plan");
      if (!save()) {
        Object.assign(c, prev);
        return;
      }
      UI.pendingLogo = undefined;
      render();
      toast("Brand profile saved.");
    };
  }

  // ---------------------------------------------------------------
  // File handling: images are downscaled so they fit in localStorage
  // ---------------------------------------------------------------
  function readAsDataUrl(file) {
    return new Promise((res, rej) => {
      const r = new FileReader();
      r.onload = () => res(r.result);
      r.onerror = rej;
      r.readAsDataURL(file);
    });
  }
  async function fileToStoredDataUrl(file, maxDim) {
    try {
      if (file.type === "image/svg+xml") return file.size < 150 * 1024 ? await readAsDataUrl(file) : null;
      if (/^image\//.test(file.type)) {
        const src = await readAsDataUrl(file);
        const img = await new Promise((res, rej) => {
          const i = new Image();
          i.onload = () => res(i);
          i.onerror = rej;
          i.src = src;
        });
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const cv = document.createElement("canvas");
        cv.width = Math.max(1, Math.round(img.width * scale));
        cv.height = Math.max(1, Math.round(img.height * scale));
        cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
        return file.type === "image/png" || file.type === "image/webp" ? cv.toDataURL("image/png") : cv.toDataURL("image/jpeg", 0.82);
      }
      return file.size < 200 * 1024 ? await readAsDataUrl(file) : null;
    } catch (e) {
      return null;
    }
  }

  // ---------------------------------------------------------------
  // Live sync between tabs (boss in one tab, client in another)
  // ---------------------------------------------------------------
  window.addEventListener("storage", (e) => {
    if (e.key !== STORE_KEY) return;
    load();
    const s = getSession();
    if (!s) return;
    if (s.role === "boss") {
      if (document.activeElement && document.activeElement.id === "chat-input") {
        const draft = document.activeElement.value;
        renderBossChat();
        const inp = $("#chat-input");
        if (inp) (inp.value = draft), inp.focus();
      } else renderBossChat();
      renderBossStats();
    } else {
      const c = client(s.clientId);
      if (c && $("#c-chat")) {
        const inp = $("#c-chat-input");
        const draft = inp ? inp.value : "";
        const focused = document.activeElement === inp;
        renderClientChat(c);
        const n = $("#c-chat-input");
        n.value = draft;
        if (focused) n.focus();
      }
    }
  });

  load();
  render();
})();
