/* SCADA Guide 2026: vanilla ES modules-style (IIFE-scoped) app. All URLs relative. */
'use strict';

const CONFIG = {
  // ---- EDIT BEFORE PUBLISHING ----
  // phone: shown in the Call dialog and dialled via a tel: link (any format; non-digits are stripped for dialling).
  // email: recipient of the Enquire form (mailto: link) and shown at the top of "Copy Enquiry to Clipboard".
  phone: '+971 0 000 0000',
  email: 'scada.support@example.com',
  swUrl: './sw.js',
  storage: { theme: 'scada-theme', checklist: 'scada-checklist-v1', queue: 'scada-enquiry-queue', installDismissed: 'scada-install-dismissed', welcome: 'scada-welcome-dismissed', sites: 'scada-sites-v2', overview: 'scada-overview-open', contacts: 'scada-contacts', notes: 'scada-notes', refs: 'scada-refs', meta: 'scada-meta', pins: 'scada-pins' }
};

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const memStore = {};
const store = {
  warned: false,
  get(k, d) {
    if (Object.prototype.hasOwnProperty.call(memStore, k)) return memStore[k];
    try { const v = localStorage.getItem(k); if (v !== null) return JSON.parse(v); } catch (e) { /* private mode or corrupt value: use the default */ }
    return d;
  },
  set(k, v) {
    memStore[k] = v;
    try { localStorage.setItem(k, JSON.stringify(v)); return true; }
    catch (e) {
      if (!this.warned) { this.warned = true; setTimeout(() => toast('Storage is unavailable or full. Changes last only until you close the app. Use Export Full Backup.'), 0); }
      return false;
    }
  }
};

/* ------------------------------------------------------------ data */
const PROJECTS = [
  { id: 'tunnel', cat: 'Tunnel', plain: 'Keeps the fans, lights and fire safety equipment of a road tunnel running automatically, with a backup ready if anything fails.', title: 'Tunnel automation: S7-400H hot standby', text: 'Redundant S7-400H pair, WinCC SCADA station and WinCC Flexible HMI over a dual fiber ring. Ventilation, lighting, fire detection and traffic control with bumpless failover.', tags: ['S7-400H', 'WinCC', 'MRP ring', 'PROFINET'] },
  { id: 'grid', cat: 'Power', plain: 'Lets an electrical substation protect itself and report to the control centre in a fraction of a second, keeping the lights on.', title: 'Smart grid substation: IEC 61850 / DNP3', text: 'Substation automation with IEC 61850 GOOSE for protection interlocking, MMS to the gateway and DNP3 to the control centre. HSR/PRP station bus for zero-recovery-time redundancy.', tags: ['IEC 61850', 'DNP3', 'GOOSE', 'HSR/PRP'] },
  { id: 'water', cat: 'Water', plain: 'Runs the pumps and filtration that make drinking water, so supply continues without constant manual attention.', title: 'Desalination and pumping: OPC-UA / Modbus TCP', text: 'Pump station and RO train control with Modbus TCP field devices aggregated to OPC UA servers. Redundant SCADA servers, VFD integration and historian trending.', tags: ['OPC UA', 'Modbus TCP', 'VFD', 'Historian'] },
  { id: 'uns', cat: 'Data', plain: 'Puts all plant data in one organised place, so managers and analytics tools see the same live picture.', title: 'AI-ready Unified Namespace: MQTT Sparkplug B', text: 'Edge gateways publish Sparkplug B births and data to a clustered broker, giving one semantic namespace for SCADA, MES and analytics models. Store-and-forward on edge for link loss.', tags: ['MQTT', 'Sparkplug B', 'UNS', 'Edge'] }
];

const STANDARDS = [
  { id: 'isa112', title: 'ANSI/ISA-112 SCADA lifecycle', badge: 'Lifecycle', plain: 'A roadmap for planning, building and maintaining a control system, so projects stay on track and nothing is forgotten.', body: [
    'ISA-112 defines a lifecycle for SCADA systems, from requirements through decommissioning, so owners and integrators work to one common process.',
    'Lifecycle stages to plan and document: requirements and philosophy, architecture and design, procurement, development, FAT, installation and SAT, operation, maintenance, and decommissioning.',
    'Artefacts to keep under change control: SCADA philosophy, network and security architecture, I/O and tag database, alarm philosophy, test protocols and as-built records.' ] },
  { id: 'iec62443', title: 'IEC 62443 zones and conduits', badge: 'Security', plain: 'Rules for protecting plant control systems from cyber attacks, so outsiders cannot interfere with critical infrastructure.', body: [
    'Group assets into zones with common security requirements, then connect zones only through conduits that carry controlled traffic (firewalls, DMZ, data diodes where justified).',
    'Set a target security level (SL-T) per zone and conduit from the risk assessment, then show the achieved level (SL-A) from the controls actually implemented.',
    'Typical zones: field/PLC cell, control network, SCADA servers, DMZ / historian, and enterprise. Keep remote access terminated in the DMZ with MFA.' ] },
  { id: 'redundancy', title: 'Redundancy topologies', badge: 'Availability', plain: 'Spare equipment and backup network paths that take over automatically, so one fault never means a shutdown.', body: [
    'Hot-standby servers: two SCADA servers with state synchronisation and a dedicated heartbeat. Clients reconnect to the surviving node; verify alarm and archive consistency after switchover.',
    'MRP (IEC 62439-2) fiber ring: a ring manager blocks one port and reconfigures on a break. Typical recovery is in the order of 200 ms (configurable profiles go lower); check this against your process tolerance.',
    'HSR/PRP (IEC 62439-3): frames travel both paths, so a single failure causes zero recovery time. Used for protection-grade substation buses.',
    'S7-400H: two CPUs in lockstep over sync modules, redundant I/O optional. Test every failure case in FAT: CPU, sync link, power, and I/O module.' ] },
  { id: 'isa182', title: 'ISA-18.2 alarm management KPIs', badge: 'Alarms', plain: 'Guidelines for keeping alarms few and useful, so operators notice real problems instead of drowning in false ones.', body: [
    'Steady-state alarm rate: fewer than 6 alarms per hour per operator.',
    'Flood threshold: fewer than 10 alarms in any 10-minute period.',
    'Priority distribution: 80% Low, 15% Medium, 5% High.',
    'Chattering and stale alarms: below 5% of the alarm population.',
    'Fix chattering and repeating alarms first; they usually make up most of the alarm load.' ] }
];

const SLS = [
  ['SL1', 'Casual or coincidental violation', 'Unintentional misuse, simple mistakes', 'Basic access control, patching, backups'],
  ['SL2', 'Intentional, simple means, low resources', 'Generic skills, low motivation', 'Role-based access, authenticated remote access, logging'],
  ['SL3', 'Intentional, sophisticated means, moderate resources', 'IACS-specific skills, moderate motivation', 'MFA, segmented zones, signed firmware, monitoring'],
  ['SL4', 'Intentional, sophisticated means, extended resources', 'IACS-specific skills, high motivation', 'Hardware-backed trust, strict conduits, continuous detection and response']
];

const CHECKLIST = [
  { g: 'FAT: factory acceptance', items: ['Hardware inventory matches the BOM and serial numbers recorded', 'PLC program and SCADA project backed up with checksums', 'I/O loop check: every DI, DO, AI and AO simulated end to end', 'Redundancy test: CPU failover, sync link, and power loss', 'Alarm list and priorities verified against the alarm philosophy', 'Network ring break and recovery time measured and logged', 'Cause-and-effect matrix tested and signed off', 'FAT punch list agreed with the client'] },
  { g: 'SAT: site acceptance', items: ['Installation checked: cabinets, earthing, fiber terminations, labelling', 'Fiber OTDR / power-meter results recorded for each segment', 'Field loop checks completed with instrument technicians', 'SCADA server failover tested on site', 'Time synchronisation (NTP / PTP) verified across all nodes', 'Remote access and firewall rules tested and documented', 'Operators trained; handover documents delivered', 'Final backup taken and archived off the system'] }
];

const TAG_TYPES = { PMP: 'Pump', VLV: 'Valve', XMTR: 'Transmitter', PID: 'PID controller', MTR: 'Motor', FAN: 'Fan', LSH: 'Level switch high', ZSC: 'Position closed', FIT: 'Flow transmitter', LIT: 'Level transmitter', PIT: 'Pressure transmitter', TIT: 'Temperature transmitter' };

/* ------------------------------------------------------------ ui helpers */
let toastTimer;
function toast(msg, action) {
  const t = $('#toast');
  t.replaceChildren();
  const s = document.createElement('span');
  s.textContent = msg;
  t.append(s);
  if (action) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = action.label;
    b.addEventListener('click', () => { action.fn(); t.hidden = true; });
    t.append(b);
  }
  t.hidden = false;
  clearTimeout(toastTimer);
  if (!action) toastTimer = setTimeout(() => { t.hidden = true; }, 3500);
}

async function copyText(text, msg) {
  try { await navigator.clipboard.writeText(text); toast(msg || 'Copied'); return true; }
  catch (e) {
    const ta = el('textarea', { readonly: '', style: 'position:fixed;opacity:0;font-size:16px' });
    ta.value = text; document.body.append(ta); ta.select(); ta.setSelectionRange(0, text.length);
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (x) { ok = false; }
    ta.remove();
    toast(ok ? (msg || 'Copied') : 'Copy failed. Select the text and copy it manually.');
    return ok;
  }
}

function download(name, mime, text) {
  const url = URL.createObjectURL(new Blob([text], { type: mime }));
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function el(tag, props = {}, ...kids) {
  const n = document.createElement(tag);
  Object.entries(props).forEach(([k, v]) => { if (k === 'class') n.className = v; else if (k === 'text') n.textContent = v; else n.setAttribute(k, v); });
  kids.forEach((k) => n.append(k));
  return n;
}

/* ------------------------------------------------------------ theme */
const Theme = {
  init() {
    ['#theme-btn', '#theme-btn-side'].forEach((s) => $(s).addEventListener('click', () => this.toggle()));
    matchMedia('(prefers-color-scheme: light)').addEventListener('change', (e) => {
      if (!store.get(CONFIG.storage.theme, null)) this.apply(e.matches ? 'light' : 'dark');
    });
    this.apply(document.documentElement.dataset.theme || 'dark');
  },
  apply(t) {
    document.documentElement.dataset.theme = t;
    $$('meta[name="theme-color"]').forEach((m) => m.remove());
    document.head.append(el('meta', { name: 'theme-color', content: { light: '#F8F9FA', sun: '#FFFFFF' }[t] || '#181A1F' }));
  },
  toggle() {
    const order = ['dark', 'light', 'sun'], cur = document.documentElement.dataset.theme;
    const next = order[(order.indexOf(cur) + 1) % 3];
    store.set(CONFIG.storage.theme, next);
    try { localStorage.setItem(CONFIG.storage.theme, next); } catch (e) { /* ignore */ }
    this.apply(next);
    toast({ dark: 'Dark mode', light: 'Light mode', sun: 'Sunlight mode: high contrast' }[next]);
  }
};

/* ------------------------------------------------------------ navigation */
const Nav = {
  views: ['showcase', 'standards', 'tools', 'field'],
  init() {
    $$('.nav-btn').forEach((b) => b.addEventListener('click', () => this.go(b.dataset.view, true)));
    window.addEventListener('hashchange', () => this.go(this.fromHash(), false));
    this.go(this.fromHash(), false);
  },
  fromHash() { const h = location.hash.replace('#', ''); return this.views.includes(h) ? h : 'showcase'; },
  go(v, push, instant) {
    const run = () => this.apply(v, push);
    if (!instant && this.shown && document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) document.startViewTransition(run); else run();
    this.shown = true;
  },
  apply(v, push) {
    this.views.forEach((n) => { $('#view-' + n).hidden = n !== v; });
    $$('.nav-btn').forEach((b) => { if (b.dataset.view === v) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    if (push && location.hash !== '#' + v) history.pushState(null, '', '#' + v);
    Terms.hide();
    document.body.dataset.view = v;
    if (typeof SubNav !== 'undefined' && SubNav.tools) SubNav.fadeAll();
    $('#support-top').hidden = v === 'showcase';
    window.scrollTo({ top: 0 });
    document.title = { showcase: 'Project showcase', standards: 'Standards guide', tools: 'Field tools', field: 'Field kit' }[v] + ' | SCADA Guide 2026';
  }
};

/* ------------------------------------------------------------ showcase */
const Showcase = {
  cat: 'All',
  init() {
    const cats = ['All', ...new Set(PROJECTS.map((p) => p.cat))];
    const box = $('#proj-filters');
    cats.forEach((c) => {
      const b = el('button', { type: 'button', 'aria-pressed': String(c === 'All'), text: c });
      b.addEventListener('click', () => { this.cat = c; $$('button', box).forEach((x) => x.setAttribute('aria-pressed', String(x === b))); this.render(); });
      box.append(b);
    });
    $('#proj-search').addEventListener('input', () => this.render());
    this.render();
  },
  render() {
    const q = $('#proj-search').value.trim().toLowerCase();
    const list = PROJECTS.filter((p) => (this.cat === 'All' || p.cat === this.cat) && (p.title + ' ' + p.plain + ' ' + p.text + ' ' + p.tags.join(' ')).toLowerCase().includes(q));
    const grid = $('#proj-grid');
    grid.replaceChildren(...list.map((p) => {
      const tags = el('ul', { class: 'chips' }, ...p.tags.map((t) => el('li', { class: 'tag', text: t })));
      return el('article', { class: 'proj' }, el('h3', { text: p.title }), el('p', { class: 'purpose', text: p.plain }), el('p', { text: p.text }), tags);
    }));
    $('#proj-empty').hidden = list.length > 0;
    Terms.scan(grid);
  }
};

/* ------------------------------------------------------------ standards */
const Standards = {
  init() {
    const box = $('#std-list');
    STANDARDS.forEach((s, i) => {
      const d = el('details', { class: 'std', id: 'std-' + s.id });
      if (i === 0) d.open = true;
      d.append(el('summary', {}, el('span', { class: 'sum' }, el('strong', { text: s.title }), el('span', { class: 'purpose', text: s.plain })), el('span', { class: 'tag', text: s.badge })));
      const body = el('div', { class: 'body' });
      s.body.forEach((t) => body.append(el('p', { text: t })));
      d.append(body);
      box.append(d);
    });
    const tbl = $('#sl-table');
    const thead = el('thead', {}, el('tr', {}, ...['Level', 'Protects against', 'Attacker profile', 'Typical controls'].map((h) => el('th', { scope: 'col', text: h }))));
    const tbody = el('tbody', {}, ...SLS.map((r) => el('tr', {}, el('th', { scope: 'row', class: 'mono', text: r[0] }), ...r.slice(1).map((c) => el('td', { text: c })))));
    tbl.append(thead, tbody);
  }
};

/* ------------------------------------------------------------ checklist */
const Checklist = {
  data: null,
  uid() { return 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); },
  load() {
    let d = store.get(CONFIG.storage.sites, null);
    if (!d || typeof d !== 'object' || !d.sites || !d.sites[d.active]) {
      const old = store.get(CONFIG.storage.checklist, {});
      const id = this.uid();
      d = { active: id, sites: { [id]: { name: 'Site 1', engineer: '', state: old && typeof old === 'object' && !Array.isArray(old) ? old : {} } } };
    }
    this.data = d;
  },
  site() { return this.data.sites[this.data.active]; },
  save() { store.set(CONFIG.storage.sites, this.data); Meta.touch(); },
  ids() { return CHECKLIST.flatMap((g, gi) => g.items.map((t, i) => ({ id: `c${gi}-${i}`, group: g.g, text: t }))); },
  init() {
    this.load();
    const box = $('#cl-list');
    CHECKLIST.forEach((g, gi) => {
      const wrap = el('fieldset', { class: 'cl-group', style: 'border:0;margin:0 0 16px;padding:0' }, el('legend', { class: 'cl-legend', style: 'font-weight:700;padding:0;margin-bottom:8px', text: g.g }));
      g.items.forEach((t, i) => {
        const id = `c${gi}-${i}`;
        const cb = el('input', { type: 'checkbox', id, 'data-id': id });
        cb.addEventListener('change', () => { this.site().state[id] = cb.checked; this.save(); this.progress(); });
        wrap.append(el('label', { class: 'cl-item', for: id }, cb, el('span', { text: t })));
      });
      box.append(wrap);
    });
    $('#site-select').addEventListener('change', (e) => this.pick(e.target.value));
    $('#cl-engineer').addEventListener('input', (e) => { this.site().engineer = e.target.value.slice(0, 60); this.save(); });
    $('#site-del').addEventListener('click', () => this.removeSite());
    $('#cl-json').addEventListener('click', () => this.exportJSON());
    $('#cl-csv').addEventListener('click', () => this.exportCSV());
    $('#cl-print').addEventListener('click', () => this.print());
    $('#cl-reset').addEventListener('click', () => {
      if (!confirm(`Clear checklist progress for "${this.site().name}"?`)) return;
      this.site().state = {}; this.save(); this.refresh();
    });
    this.refresh();
  },
  refresh() {
    const sel = $('#site-select');
    sel.replaceChildren(...Object.entries(this.data.sites).map(([id, s]) => el('option', { value: id, text: s.name })), el('option', { value: '__add__', text: '+ Add Site' }));
    sel.value = this.data.active;
    $('#cl-engineer').value = this.site().engineer || '';
    $('#site-del').disabled = Object.keys(this.data.sites).length < 2;
    const st = this.site().state;
    $$('input[data-id]').forEach((c) => { c.checked = !!st[c.dataset.id]; });
    this.progress();
  },
  pick(v) {
    if (v === '__add__') {
      const name = (prompt('Site name, for example Dibba tunnel north') || '').trim().slice(0, 60);
      if (!name) { $('#site-select').value = this.data.active; return; }
      const id = this.uid();
      this.data.sites[id] = { name, engineer: this.site().engineer || '', state: {} };
      this.data.active = id;
    } else if (this.data.sites[v]) {
      this.data.active = v;
    }
    this.save(); this.refresh();
  },
  removeSite() {
    const keys = Object.keys(this.data.sites);
    if (keys.length < 2) return;
    if (!confirm(`Delete site "${this.site().name}" and its checklist progress? This cannot be undone.`)) return;
    delete this.data.sites[this.data.active];
    this.data.active = Object.keys(this.data.sites)[0];
    this.save(); this.refresh();
  },
  progress() {
    const all = this.ids(), st = this.site().state, done = all.filter((x) => st[x.id]).length;
    $('#cl-progress').textContent = `${done} / ${all.length}`;
    $('#cl-bar').style.width = (all.length ? (done / all.length) * 100 : 0) + '%';
  },
  rows() { const st = this.site().state; return this.ids().map((x) => ({ stage: x.group, item: x.text, done: !!st[x.id] })); },
  stamp() { return new Date().toISOString().slice(0, 10); },
  slug() { return this.site().name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'site'; },
  exportJSON() {
    const s = this.site();
    download(`fat-sat-${this.slug()}-${this.stamp()}.json`, 'application/json', JSON.stringify({ site: s.name, engineer: s.engineer, exported: new Date().toISOString(), items: this.rows() }, null, 2));
    toast('Checklist exported as JSON');
  },
  exportCSV() {
    const q = (v) => '"' + String(v).replace(/"/g, '""') + '"', site = this.site().name;
    const csv = ['Site,Stage,Item,Done', ...this.rows().map((r) => [q(site), q(r.stage), q(r.item), r.done ? 'Yes' : 'No'].join(','))].join('\r\n');
    download(`fat-sat-${this.slug()}-${this.stamp()}.csv`, 'text/csv', csv);
    toast('Checklist exported as CSV');
  },
  report() {
    const s = this.site(), rows = this.rows(), done = rows.filter((r) => r.done).length;
    const pct = rows.length ? Math.round((done / rows.length) * 100) : 0;
    const box = $('#print-report');
    const meta = el('table', { class: 'rp-meta' }, el('tbody', {},
      el('tr', {}, el('th', { text: 'Site name' }), el('td', { text: s.name })),
      el('tr', {}, el('th', { text: 'Engineer name' }), el('td', { text: s.engineer || '' })),
      el('tr', {}, el('th', { text: 'Date' }), el('td', { text: this.stamp() })),
      el('tr', {}, el('th', { text: 'Progress' }), el('td', { text: `${done} / ${rows.length} items (${pct} %)` }))));
    box.replaceChildren(el('h1', { text: 'FAT / SAT Commissioning Report' }), meta);
    CHECKLIST.forEach((g) => {
      const body = el('tbody', {}, ...rows.filter((r) => r.stage === g.g).map((r) => el('tr', {}, el('td', { class: 'rp-box', text: r.done ? '[X]' : '[ ]' }), el('td', { text: r.item }))));
      box.append(el('h2', { text: g.g }), el('table', { class: 'rp-table' }, body));
    });
    box.append(el('div', { class: 'rp-sign' },
      el('div', { text: 'Engineer signature' + (s.engineer ? ': ' + s.engineer : '') }), el('div', { text: 'Date' }),
      el('div', { text: 'Client / witness name and signature' }), el('div', { text: 'Date' })));
  },
  print() {
    this.report();
    document.body.classList.add('report-mode');
    const done = () => document.body.classList.remove('report-mode');
    window.addEventListener('afterprint', done, { once: true });
    window.addEventListener('pointerdown', done, { once: true });
    setTimeout(() => window.print(), 60);
  }
};

/* ------------------------------------------------------------ tag generator */
const Tags = {
  init() {
    const sel = $('#tg-type');
    Object.entries(TAG_TYPES).forEach(([k, v]) => sel.append(el('option', { value: k, text: `${k}: ${v}` })));
    $('#tag-form').addEventListener('input', () => this.render());
    $('#tag-form').addEventListener('submit', (e) => e.preventDefault());
    $('#tg-copy').addEventListener('click', () => this.copy());
    this.render();
  },
  clean(v) { return v.toUpperCase().replace(/[^A-Z0-9_]/g, ''); },
  list() {
    const site = this.clean($('#tg-site').value) || 'SITE', area = this.clean($('#tg-area').value) || 'AREA';
    const type = $('#tg-type').value, suf = this.clean($('#tg-suffix').value);
    const start = Math.max(1, parseInt($('#tg-num').value, 10) || 1);
    const count = Math.min(50, Math.max(1, parseInt($('#tg-count').value, 10) || 1));
    return Array.from({ length: count }, (_, i) => [site, area, type + String(start + i).padStart(3, '0')].join('-') + (suf ? '_' + suf : ''));
  },
  render() { this.cur = this.list(); $('#tg-out').textContent = this.cur.join('\n'); },
  copy() { $('#tg-msg').textContent = ''; copyText(this.cur.join('\n'), 'Tags copied'); }
};

/* ------------------------------------------------------------ bandwidth */
const Bandwidth = {
  init() { $('#bw-form').addEventListener('input', () => this.render()); $('#bw-form').addEventListener('submit', (e) => e.preventDefault()); this.render(); },
  num(id, d) { const v = parseFloat($(id).value); return Number.isFinite(v) && v > 0 ? v : d; },
  render() {
    const tags = this.num('#bw-tags', 1), bytes = this.num('#bw-bytes', 1), intv = this.num('#bw-int', 1), ovh = this.num('#bw-ovh', 1);
    const link = this.num('#bw-link', 100), maxU = this.num('#bw-max', 30);
    const bps = (tags * bytes * ovh * 8) / intv, mbps = bps / 1e6, util = (mbps / link) * 100;
    const maxTags = Math.floor(((link * 1e6 * (maxU / 100)) * intv) / (bytes * ovh * 8));
    const rows = [
      ['Payload load', (bps / 1000).toFixed(1) + ' kbit/s', ''],
      ['Link utilisation', util.toFixed(2) + ' %', util <= maxU ? 'good' : 'bad'],
      ['Tags at max utilisation', maxTags.toLocaleString(), ''],
      ['Verdict', util <= maxU ? 'Within budget' : 'Over budget: slow polling or segment', util <= maxU ? 'good' : 'bad']
    ];
    $('#bw-out').replaceChildren(...rows.map(([k, v, c]) => el('div', { class: c }, el('dt', { text: k }), el('dd', { text: v }))));
  }
};

/* ------------------------------------------------------------ S7-400H topology */
const TOPO = {
  cpu0: { title: 'S7-400H CPU 0 (rack 0)', role: 'Starts as primary (master). Runs the program in lockstep with CPU 1 and drives the process outputs.',
    failover: 'If CPU 0 stops or fails, CPU 1 continues from synchronised memory without interrupting the process (bumpless). Check the switchover time in the H-system manual for your CPU and configuration.',
    protocol: 'Redundancy (sync) modules and fibre-optic cables between the CPUs; PROFINET or PROFIBUS DP to I/O; Industrial Ethernet with S7 communication to WinCC.' },
  cpu1: { title: 'S7-400H CPU 1 (rack 1)', role: 'Starts as standby. Receives all updates from the primary over the sync link and keeps an identical state.',
    failover: 'Takes over as master when the primary fails. After a failed CPU is repaired and restarted, it links up, updates from the running CPU and rejoins as standby.',
    protocol: 'Same sync link and I/O connections as CPU 0. Only the master (MSTR LED) controls the outputs.' },
  ring: { title: 'Redundant fibre-optic ring', role: 'Industrial Ethernet backbone linking the CPUs, SCADA servers and switches in the tunnel portals and cabinets.',
    failover: 'MRP (IEC 62439-2): the ring manager blocks one port in normal operation and opens it when a link breaks. Recovery is typically within 200 ms depending on profile. Pull a fibre during FAT to prove it.',
    protocol: 'Fibre-optic Ethernet with MRP. One ring manager, all other switches are clients.' },
  srv1: { title: 'WinCC SCADA server A', role: 'One of a redundant WinCC server pair serving operator clients with synoptics, alarms, trends and archives.',
    failover: 'The partner server takes over if this one fails and clients switch automatically. Alarms and archives are synchronised after the failed server returns.',
    protocol: 'S7 communication to the CPUs, a dedicated link between the servers to monitor each other, optional OPC UA for third-party systems.' },
  srv2: { title: 'WinCC SCADA server B', role: 'The second server of the redundant WinCC pair, active in parallel with server A.',
    failover: 'Operator clients keep working on the surviving server. Check alarm and archive consistency after every switchover test.',
    protocol: 'Same as server A: S7 communication to the CPUs and a server-to-server redundancy link.' },
  rio: { title: 'Field RIO (remote I/O)', role: 'Collects field signals such as 4–20 mA, digital inputs and outputs from fans, lighting, sensors and fire detection.',
    failover: 'Redundant interface modules connect the remote I/O to both CPUs, so losing one path or one CPU keeps the I/O online.',
    protocol: 'PROFIBUS DP or PROFINET depending on the design, for example ET 200M with redundant IM 153-2 interface modules.' }
};
const TOPO_STATES = [
  ['Normal: CPU 0 is master (MSTR), CPU 1 is standby, redundancy is intact.', 'PRIMARY', 'STANDBY'],
  ['CPU 0 failed (STOP, REDF): CPU 1 took over as master with a bumpless switchover of < 50 ms (typical figure; confirm by measuring it in FAT).', 'STOP / REDF', 'PRIMARY (single)'],
  ['CPU 0 restored: it resynced as standby. CPU 1 stays master (MSTR). Redundancy is back.', 'STANDBY', 'PRIMARY']
];
const TOPO_BTN = ['Simulate CPU 0 failure', 'Restore CPU 0 (resync as standby)', 'Reset diagram'];
const Topology = {
  state: 0, sel: 'cpu0',
  init() {
    $$('.tp-node').forEach((n) => {
      const k = n.dataset.node;
      n.addEventListener('click', () => this.select(k));
      n.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this.select(k); } });
    });
    $('#topo-fail').addEventListener('click', () => { this.state = (this.state + 1) % 3; this.apply(); });
    this.apply();
  },
  select(k) { this.sel = k; this.apply(); },
  apply() {
    const st = TOPO_STATES[this.state];
    $('#tp-s0').textContent = st[1];
    $('#tp-s1').textContent = st[2];
    $('#tp-cpu0').classList.toggle('tp-fault', this.state === 1);
    $('#tp-m0').classList.toggle('off', this.state !== 0);
    $('#tp-m1').classList.toggle('off', this.state === 0);
    $('#tp-sw').classList.toggle('off', this.state !== 1);
    $$('.tp-node').forEach((n) => n.classList.toggle('sel', n.dataset.node === this.sel));
    const btn = $('#topo-fail');
    btn.textContent = TOPO_BTN[this.state];
    btn.setAttribute('aria-pressed', String(this.state === 1));
    const d = TOPO[this.sel];
    const rows = [['Role', d.role], ['Failover', d.failover], ['Protocol', d.protocol], ['Simulated state', st[0]]];
    const dl = el('dl', {});
    rows.forEach(([k, v]) => { dl.append(el('dt', { text: k }), el('dd', { text: v })); });
    $('#topo-detail').replaceChildren(el('h3', { text: d.title }), dl);
  }
};

/* ------------------------------------------------------------ analog scaling */
const Analog = {
  last: 'ma',
  init() {
    ['ma', 'raw', 'pct', 'eu'].forEach((k) => $('#an-' + k).addEventListener('input', () => { this.last = k; this.calc(k); }));
    ['lrv', 'urv', 'unit'].forEach((k) => $('#an-' + k).addEventListener('input', () => this.calc(this.last === 'eu' ? 'pct' : this.last)));
    $('#an-form').addEventListener('submit', (e) => e.preventDefault());
    $('#an-copy').addEventListener('click', () => copyText(this.summary(), 'Scaling result copied'));
    this.calc('ma');
  },
  summary() {
    const g = (k) => $('#an-' + k).value, u = $('#an-unit').value.trim();
    return `${g('ma')} mA = ${g('raw')} counts = ${g('pct')} % = ${g('eu')}${u ? ' ' + u : ''} (LRV ${g('lrv')}, URV ${g('urv')})`;
  },
  status(cls, text) { const s = $('#an-status'); s.className = 'an-status ' + cls; s.textContent = text; },
  calc(src) {
    const lrv = parseFloat($('#an-lrv').value), urv = parseFloat($('#an-urv').value);
    const unit = $('#an-unit').value.trim();
    const v = parseFloat($('#an-' + src).value);
    if (!Number.isFinite(lrv) || !Number.isFinite(urv) || !Number.isFinite(v)) { this.status('warn', 'Enter numbers in LRV, URV and the field you are editing.'); return; }
    const span = urv - lrv;
    let ma;
    if (src === 'ma') ma = v;
    else if (src === 'raw') ma = 4 + (v / 27648) * 16;
    else if (src === 'pct') ma = 4 + (v / 100) * 16;
    else {
      if (span === 0) { this.status('warn', 'URV and LRV must be different to scale engineering units.'); return; }
      ma = 4 + ((v - lrv) / span) * 16;
    }
    const pct = ((ma - 4) / 16) * 100, raw = ((ma - 4) / 16) * 27648, eu = lrv + (pct / 100) * span;
    const out = { ma: String(+ma.toFixed(3)), raw: String(Math.round(raw)), pct: String(+pct.toFixed(2)), eu: String(+eu.toFixed(3)) };
    Object.keys(out).forEach((k) => { const f = $('#an-' + k); if (k !== src && f !== document.activeElement) f.value = out[k]; });
    const u = unit ? ' ' + unit : '';
    if (ma < 3.6) this.status('bad', `FAULT: ${out.ma} mA is below 3.6 mA. Wire break or dead transmitter.`);
    else if (ma < 4) this.status('warn', `Under-range: ${out.ma} mA is between 3.6 and 4 mA, below the LRV. Reading ${out.eu}${u}.`);
    else if (ma > 20.5) this.status('bad', `FAULT: ${out.ma} mA is above 20.5 mA. Overflow or transmitter fault.`);
    else if (ma > 20) this.status('warn', `Over-range: ${out.ma} mA is between 20 and 20.5 mA, above the URV. Reading ${out.eu}${u}.`);
    else this.status('ok', `In range: ${out.eu}${u} at ${out.pct} % (${out.raw} counts).`);
  }
};

/* ------------------------------------------------------------ OT lookup */
const LOOKUP = [
  ['Modbus', '01', 'Illegal function', 'The function code is not supported by the device or not allowed in its current state.'],
  ['Modbus', '02', 'Illegal data address', 'The register or coil address is outside what the device supports. Check 0-based versus 1-based addressing.'],
  ['Modbus', '03', 'Illegal data value', 'A value in the request is not allowed, for example a quantity that is too large or a write outside the permitted range.'],
  ['Modbus', '04', 'Server device failure', 'An unrecoverable error occurred in the device while it handled the request.'],
  ['Modbus', '05', 'Acknowledge', 'The request was accepted but needs a long time to finish. Poll again later for completion.'],
  ['Modbus', '06', 'Server device busy', 'The device is busy with a long command. Retry later.'],
  ['Modbus', '08', 'Memory parity error', 'Extended memory failed a parity check. Retry, then service the device if it repeats.'],
  ['Modbus', '0A', 'Gateway path unavailable', 'The gateway could not allocate a path to the target. Check gateway configuration and routing.'],
  ['Modbus', '0B', 'Gateway target failed to respond', 'No response from the device behind the gateway. Check wiring, address and power.'],
  ['S7-400H LED', 'RUN lit', 'CPU in RUN (green)', 'Normal operation. In an H system also check MSTR, REDF and the RACK LEDs to confirm the redundant state.'],
  ['S7-400H LED', 'STOP lit', 'CPU in STOP (yellow)', 'The program is not running. Read the diagnostic buffer for the cause before restarting.'],
  ['S7-400H LED', 'RUN flashing', 'Startup or update in progress', 'The CPU is starting or updating from its partner. Wait for steady RUN, then check the diagnostic buffer if it never settles.'],
  ['S7-400H LED', 'REDF', 'Redundancy error', 'Lit: the H system lost redundancy. Causes: partner CPU stopped or failed, sync module or fibre cable fault, or a rack or configuration mismatch. Flashing typically means link-up and update with the partner is in progress. Check IFM1F / IFM2F and the partner CPU first.'],
  ['S7-400H LED', 'MSTR', 'Master CPU', 'Lit: this CPU is the active master and controls the process outputs. Off: this is the standby CPU. Only one CPU of a healthy pair shows MSTR. LED colour can differ by variant, so check your CPU manual.'],
  ['S7-400H LED', 'RACK0 / RACK1', 'Rack identification', 'Shows whether this CPU is configured as rack 0 or rack 1 of the H system. The two CPUs must be on different racks.'],
  ['S7-400H LED', 'IFM1F / IFM2F', 'Synchronization submodule 1 / 2 fault', 'Lit: the fibre sync link on that submodule is broken, or the submodule has a hardware error. Check the connectors, the cable and its cleanliness, then the submodule.'],
  ['S7-400H LED', 'INTF', 'Internal fault (red)', 'Internal error such as a programming error, memory error or hardware error. Read the diagnostic buffer.'],
  ['S7-400H LED', 'EXTF', 'External fault (red)', 'Fault outside the CPU, for example a field I/O module, peripheral or bus error reported to the CPU. Read the diagnostic buffer.'],
  ['S7-400H LED', 'BUS1F / BUS2F', 'Bus fault, interface 1 / 2 (red)', 'Fault on the CPU bus interface, such as PROFIBUS DP. PROFINET variants add their own bus fault LED (for example BUS5F). Interface assignment varies by CPU variant. Check cabling, terminations, addresses and the remote station.']
].concat(SLS.map((r) => ['IEC 62443', r[0], r[1], `Attacker profile: ${r[2]}. Typical controls: ${r[3]}.`]));

const Lookup = {
  cat: 'All',
  init() {
    const box = $('#lk-filters');
    ['All', 'Modbus', 'S7-400H LED', 'IEC 62443'].forEach((c) => {
      const b = el('button', { type: 'button', 'aria-pressed': String(c === 'All'), text: c });
      b.addEventListener('click', () => { this.cat = c; $$('button', box).forEach((x) => x.setAttribute('aria-pressed', String(x === b))); this.render(); });
      box.append(b);
    });
    $('#lk-search').addEventListener('input', () => this.render());
    this.render();
  },
  focus(cat, q) {
    this.cat = cat;
    $$('#lk-filters button').forEach((x) => x.setAttribute('aria-pressed', String(x.textContent === cat)));
    $('#lk-search').value = q;
    this.render();
  },
  render() {
    const q = $('#lk-search').value.trim().toLowerCase();
    const list = LOOKUP.filter((r) => (this.cat === 'All' || r[0] === this.cat) && r.join(' ').toLowerCase().includes(q));
    $('#lk-list').replaceChildren(...list.map((r) => el('li', {},
      el('div', { class: 'hd' }, el('span', { class: 'k', text: r[1] }), el('span', { class: 'tag', text: r[0] })),
      el('strong', { text: r[2] }), el('p', { text: r[3] }))));
    $('#lk-empty').hidden = list.length > 0;
  }
};

/* ------------------------------------------------------------ welcome guide */
const Welcome = {
  init() {
    if (store.get(CONFIG.storage.welcome, false)) return;
    const box = $('#welcome');
    box.hidden = false;
    const done = () => { store.set(CONFIG.storage.welcome, true); box.hidden = true; };
    $('#wl-close').addEventListener('click', done);
    $('#wl-done').addEventListener('click', done);
  }
};

/* ------------------------------------------------------------ enquiry topics */
const TOPICS = {
  spec: { label: 'Tunnel Automation Spec', type: 'Spec sheet request', text: 'Hello, please send the specification sheet for the tunnel automation system (S7-400H PLC, WinCC SCADA, redundant fibre-optic ring).\nProject and location: \nRequired by: ' },
  arch: { label: 'S7-400H / WinCC Architecture', type: 'Project enquiry', text: 'Hello, I would like to discuss a redundant S7-400H and WinCC architecture.\nApproximate I/O count: \nRedundancy requirements: \nProject and location: ' },
  audit: { label: '2026 SCADA Audit', type: 'SCADA audit', text: 'Hello, I would like to request a 2026 SCADA audit covering architecture, IEC 62443 zones and conduits, and ISA-18.2 alarm management.\nSite and system: \nCurrent SCADA platform: ' },
  consult: { label: 'New Project Consultation', type: 'Project enquiry', text: 'Hello, I am planning a project and would like a friendly, non-technical conversation about how a monitoring and control system could help.\nWhat the project is (for example a tunnel, pump station or building): \nWhere it is: \nWhen I would like to start: \nAnything I am unsure or worried about: ' }
};

/* ------------------------------------------------------------ plain-English layer: overview + tappable terms */
const TERMS = {
  'PLC': ['PLC (Programmable Logic Controller)', 'A rugged industrial computer that runs equipment automatically, around the clock.'],
  'SCADA': ['SCADA (Supervisory Control and Data Acquisition)', 'Software that gathers live data from a whole site and shows it to operators on screens.'],
  'HMI': ['HMI (Human-Machine Interface)', 'A screen where a person sees what equipment is doing and can give it commands.'],
  'FAT / SAT': ['FAT / SAT (Factory and Site Acceptance Tests)', 'Checks that the system works before it leaves the factory (FAT) and again once it is installed on site (SAT).'],
  'Redundancy': ['Redundancy', 'Keeping a spare unit ready to take over automatically if the main one fails.']
};
const TERM_RE = /\b(PLCs?|SCADA|HMIs?|FAT ?\/ ?SAT|FAT|SAT|[Rr]edundan(?:cy|t))\b/g;
const Overview = {
  init() {
    const d = $('#overview');
    if (store.get(CONFIG.storage.overview, true) === false) d.open = false;
    d.addEventListener('toggle', () => store.set(CONFIG.storage.overview, d.open));
  }
};
const Terms = {
  sel: '.overview, .welcome, .panel, .purpose, .lead, .proj, details.std .body',
  skip: 'button,label,summary,a,option,textarea,select,svg,script,style,pre,dialog,input,h1,h2,h3,h4,.term-tip',
  active: null,
  key(m) {
    if (/^PLC/.test(m)) return 'PLC';
    if (/^SCADA/.test(m)) return 'SCADA';
    if (/^HMI/.test(m)) return 'HMI';
    if (/^(FAT|SAT)/.test(m)) return 'FAT / SAT';
    return 'Redundancy';
  },
  init() {
    document.addEventListener('click', (e) => {
      const b = e.target.closest('.term-tip');
      if (b) { if (this.active === b && !$('#term-pop').hidden) this.hide(); else this.show(b); return; }
      if (!e.target.closest('#term-pop')) this.hide();
    });
    $('#term-pop-close').addEventListener('click', () => this.hide());
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') this.hide(); });
    this.scan(document);
  },
  show(btn) {
    const t = TERMS[btn.dataset.term];
    if (!t) return;
    if (this.active) this.active.setAttribute('aria-expanded', 'false');
    this.active = btn;
    btn.setAttribute('aria-expanded', 'true');
    $('#term-pop-title').textContent = t[0];
    $('#term-pop-text').textContent = t[1];
    $('#term-pop').hidden = false;
  },
  hide() {
    $('#term-pop').hidden = true;
    if (this.active) this.active.setAttribute('aria-expanded', 'false');
    this.active = null;
  },
  scan(root) {
    const list = new Set(root.querySelectorAll ? root.querySelectorAll(this.sel) : []);
    if (root.matches && root.matches(this.sel)) list.add(root);
    list.forEach((c) => {
      const seen = new Set($$('.term-tip', c).map((b) => b.dataset.term));
      const walker = document.createTreeWalker(c, NodeFilter.SHOW_TEXT);
      const nodes = [];
      while (walker.nextNode()) nodes.push(walker.currentNode);
      nodes.forEach((n) => {
        const p = n.parentElement;
        if (!p || p.closest(this.skip)) return;
        const text = n.nodeValue, frag = document.createDocumentFragment();
        let last = 0, hit = false;
        for (const m of text.matchAll(TERM_RE)) {
          const k = this.key(m[0]);
          if (seen.has(k)) continue;
          seen.add(k); hit = true;
          frag.append(text.slice(last, m.index), el('button', { type: 'button', class: 'term-tip', 'data-term': k, 'aria-expanded': 'false', text: m[0] }));
          last = m.index + m[0].length;
        }
        if (!hit) return;
        frag.append(text.slice(last));
        n.replaceWith(frag);
      });
    });
  }
};

/* ------------------------------------------------------------ field kit: data, offline storage, status */
const GLOSSARY = [["AI (analog input)", "A changing reading coming into the PLC, such as pressure or level from a 4–20 mA sensor."], ["Alarm", "A warning that something needs attention, shown to the operator and usually logged."], ["AO (analog output)", "A changing command sent out by the PLC, such as a valve position from 0 to 100 %."], ["Bandwidth", "How much data a network link can carry per second."], ["Bumpless transfer", "Switching to a backup controller without the process noticing any jump."], ["Chattering alarm", "An alarm that switches on and off repeatedly, usually from a noisy signal."], ["Commissioning", "Testing and starting up a new system on site until it works as designed."], ["Conduit (IEC 62443)", "The controlled path that lets traffic move between two security zones."], ["DCS", "Distributed control system: a control system for continuous processes such as refineries."], ["Deadband", "A small range around a limit where nothing changes, to stop constant flicker."], ["DI (digital input)", "An on/off signal coming in, such as a switch or contact closing."], ["DMZ", "A buffer network between the plant network and the office network."], ["DNP3", "A communication protocol common in electricity and water utilities."], ["DO (digital output)", "An on/off command sent out, such as starting a motor."], ["Dual redundant ring", "Two network paths in a loop, so one cable break does not cut anyone off."], ["Event", "A logged happening, such as an operator action or a state change, that is not necessarily a warning."], ["Failover", "The automatic switch to the backup when the main unit fails."], ["FAT", "Factory Acceptance Test: proving the system works before it leaves the factory."], ["Fibre-optic cable", "Cable that carries data as light, good for long distances and electrical noise."], ["Firewall", "A device that only lets approved network traffic through."], ["GOOSE", "A very fast message type in IEC 61850 substations, used for protection signals."], ["Historian", "A database that stores process values over time so trends can be viewed later."], ["HMI", "Human-machine interface: the screen where a person sees equipment status and gives commands."], ["Hot standby", "A backup unit that runs in step with the main one, ready to take over at once."], ["Hysteresis", "Different on and off thresholds so a signal does not flicker around one limit."], ["I/O list", "The master list of every signal in the system with its tag, address and description."], ["IEC 104", "A communication protocol used between control centres and remote stations in power systems."], ["IEC 61850", "A standard for substation automation and fast, structured communication."], ["Interlock", "A rule that blocks an action unless it is safe, such as no start while a door is open."], ["Latency", "The delay between sending data and it arriving."], ["Loop check", "A test that a signal works end to end from the field device to the SCADA screen."], ["LOTO", "Lock-out, tag-out: locking and labelling an isolator so equipment cannot be switched on during work."], ["LRV / URV", "Lower and upper range values: the sensor readings that equal 0 % and 100 %."], ["Modbus", "A simple, widely used industrial communication protocol."], ["MQTT", "A light messaging protocol that publishes data to a central broker."], ["MRP", "Media Redundancy Protocol: a ring network that heals itself within about 200 ms."], ["NTP", "Network Time Protocol: keeps all clocks in the system the same."], ["OPC UA", "A secure, vendor-neutral way for software and devices to exchange data."], ["OT", "Operational technology: the computers and networks that run physical equipment."], ["OTDR", "A tester that sends light down a fibre to find breaks and measure losses."], ["P&ID", "Piping and instrumentation diagram: the drawing showing equipment, pipes and instruments."], ["PID", "A control method that keeps a value, such as temperature, steady at its setpoint."], ["PLC", "Programmable logic controller: a rugged computer that runs equipment automatically."], ["Polling", "Asking a device for its latest values at regular intervals."], ["PROFIBUS DP", "A long-established fieldbus linking PLCs to remote I/O and drives."], ["PROFINET", "Siemens-backed industrial Ethernet that links PLCs, I/O and drives."], ["Punch list", "A list of faults or unfinished jobs that must be fixed before handover."], ["Raw counts", "The number the PLC input module produces, for Siemens 0 to 27648 for 4–20 mA."], ["Redundancy", "A spare unit or path ready to take over if the main one fails."], ["RTU", "Remote terminal unit: a small field device that collects data and sends it to SCADA."], ["SAT", "Site Acceptance Test: proving the system works once installed on site."], ["SCADA", "Software that gathers live data from a whole site and shows it to operators."], ["Security level (SL)", "In IEC 62443, how strong an attacker a zone is designed to resist, from SL1 to SL4."], ["Setpoint (SP)", "The target value you want the process to hold."], ["SFP", "A small plug-in module that turns network signals into light, and back."], ["Sparkplug B", "A set of rules for MQTT that keeps industrial data organised and self-describing."], ["Tag", "The name given to one signal or value, such as a pump status or a pressure."], ["UNS", "Unified Namespace: one organised place where all plant data is published."], ["VLAN", "A way to split one physical network into separate virtual networks."], ["Wire break", "A broken or disconnected signal wire; for 4–20 mA it shows as less than 3.6 mA."], ["Zone (IEC 62443)", "A group of equipment that shares the same security needs."]];
const TREES = {"comms": {"title": "No comms to PLC", "nodes": {"start": {"q": "Can your laptop ping the PLC IP address?", "y": "ping_ok", "n": "power"}, "ping_ok": {"q": "Does SCADA show the PLC as connected?", "y": "tags", "n": "scada_cfg"}, "tags": {"title": "Comms are fine", "a": ["Check the specific tag address, data type and byte order.", "Check the PLC program is writing the value you expect.", "Compare against the I/O list."]}, "scada_cfg": {"title": "Network works but SCADA cannot connect", "a": ["Check the PLC IP, rack and slot in the SCADA connection match the PLC.", "Check any firewall allows port 102 (S7) or 502 (Modbus TCP).", "Check the PLC is in RUN and has free connection resources.", "Check for a duplicate IP address."]}, "power": {"q": "Is the PLC powered, with the Ethernet link light on?", "y": "ring", "n": "pwr_a"}, "pwr_a": {"title": "No power or no link", "a": ["Check the 24 V supply and its breaker.", "Check the patch lead and port; try another lead or port.", "Check the switch port is enabled and not error-disabled."]}, "ring": {"q": "Are other devices on the same fibre ring also unreachable?", "y": "ring_a", "n": "ip_a"}, "ring_a": {"title": "Likely a ring or switch problem", "a": ["Check the ring manager status and which segment is open.", "Check link lights and fibre connectors on both ends of the suspected segment.", "A single break should not isolate devices in a healthy MRP ring: if it does, check for a second break or a failed switch."]}, "ip_a": {"title": "Likely an addressing or switch setting problem", "a": ["Check your laptop is in the same subnet as the PLC.", "Check VLAN and port settings on the switch.", "Check for a duplicate IP address or a wrong subnet mask."]}}}, "stop": {"title": "PLC in STOP", "nodes": {"start": {"q": "Is the INTF or EXTF fault LED lit?", "y": "fault", "n": "key"}, "fault": {"title": "The CPU reports a fault", "a": ["Open the diagnostic buffer in the engineering software.", "Fix the cause it lists, such as a module fault or program error.", "Restart the CPU only when it is safe for the process."]}, "key": {"q": "Did someone switch it to STOP, or is the mode key not in RUN?", "y": "key_a", "n": "red"}, "key_a": {"title": "Stopped on purpose", "a": ["Ask the team and control room if it is safe to run.", "Return the mode to RUN, then check outputs before releasing control."]}, "red": {"q": "Is this an H system with the REDF LED lit?", "y": "red_a", "n": "other"}, "red_a": {"title": "Redundancy problem", "a": ["Check the partner CPU state.", "Check the sync modules and fibre cables (IFM1F / IFM2F LEDs).", "Read the diagnostic buffer for the exact event."]}, "other": {"title": "Unknown stop reason", "a": ["Read the diagnostic buffer for the stop event and time.", "Look for a power dip, watchdog time-out or program error.", "Take a backup before changing anything."]}}}, "reading": {"title": "Reading looks wrong", "nodes": {"start": {"q": "Measuring the loop current: is it between 4 and 20 mA?", "y": "raw", "n": "low"}, "raw": {"q": "Does the raw count match the current (4 mA = 0, 20 mA = 27648)?", "y": "scale", "n": "chan"}, "scale": {"title": "Scaling problem", "a": ["Check the LRV and URV in the PLC and SCADA match the transmitter range.", "Compare with Tools > 4–20 mA scaling.", "Check units and any square-root or offset setting."]}, "chan": {"title": "Input module setting problem", "a": ["Check the channel type is 4–20 mA, not 0–20 mA or voltage.", "Check the channel is enabled and the module is configured for it.", "Check for a wrong or missing module in the hardware configuration."]}, "low": {"q": "Is the current below 3.6 mA?", "y": "wire", "n": "over"}, "wire": {"title": "Wire break or dead transmitter", "a": ["Check loop power, polarity and terminals.", "Check for a broken wire or loose screw.", "Replace or bench-test the transmitter."]}, "over": {"title": "Out of range", "a": ["3.6 to 4 mA: below the LRV, check the process and the transmitter zero.", "20 to 20.5 mA: above the URV, the process exceeds the range.", "Over 20.5 mA: overflow, check for a fault or short."]}}}, "flood": {"title": "Alarm flood", "nodes": {"start": {"q": "Did one event (a trip or power loss) start the flood?", "y": "first", "n": "chat"}, "first": {"title": "One cause behind many alarms", "a": ["Find the first alarm by time: that is usually the cause.", "Acknowledge in groups once the plant is stable.", "Record the event for the alarm review."]}, "chat": {"q": "Are the same few alarms repeating again and again?", "y": "chat_a", "n": "comms"}, "chat_a": {"title": "Chattering alarms", "a": ["Note the tags and check for a noisy sensor or loose wiring.", "Raise a change request for a deadband or delay, with approval.", "Do not disable alarms without authorisation."]}, "comms": {"title": "Possible comms or server problem", "a": ["A failed link can mark many tags as bad quality at once.", "Check SCADA server and network status first.", "Check the time source (NTP) if timestamps look wrong."]}}}};
const TEMPLATES = [["Daily commissioning report", "DAILY REPORT\nDate: \nSite / area: \nEngineer: \n\nWork done today:\n- \n\nTests passed / failed:\n- \n\nIssues and punch items:\n- \n\nPlan for tomorrow:\n- \n\nSigned: "], ["Punch list entry", "PUNCH ITEM\nRef: \nDate raised: \nRaised by: \nLocation / tag: \nDescription: \nPriority (High / Medium / Low): \nAssigned to: \nTarget date: \nStatus: "], ["Change request", "CHANGE REQUEST\nRef: \nDate: \nRequested by: \nSystem / tags affected: \nReason for change: \nWhat will change: \nRisk and rollback plan: \nBackup taken (Y/N): \nApproved by: \nDate done: "], ["Shift handover", "SHIFT HANDOVER\nDate / shift: \nFrom: \nTo: \nCurrent plant state: \nOpen faults and alarms: \nWork in progress / permits: \nForced values or bypasses: \nThings to watch: \nBackups done (Y/N): "]];

async function shareFile(name, mime, text) {
  try {
    const f = new File([text], name, { type: mime });
    if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], title: name }); return true; }
  } catch (e) { if (e && e.name === 'AbortError') return true; }
  download(name, mime, text);
  return false;
}

const Meta = {
  asked: false,
  get() { const m = store.get(CONFIG.storage.meta, null); return m && typeof m === 'object' ? m : { changed: 0, backup: 0 }; },
  touch() { const m = this.get(); m.changed = Date.now(); store.set(CONFIG.storage.meta, m); if (typeof Status !== 'undefined') { Status.render(); if (!this.asked) { this.asked = true; Status.persist(); } } },
  backedUp() { const m = this.get(); m.backup = Date.now(); store.set(CONFIG.storage.meta, m); Status.render(); },
  dirty() { const m = this.get(); return m.changed > m.backup; },
  nudge() {
    const m = this.get();
    if (m.changed > m.backup && Date.now() - m.backup > 12 * 3600 * 1000) {
      toast('You have work that is not in a backup yet.', { label: 'Back up', fn: () => Backup.exportAll(true) });
      setTimeout(() => { $('#toast').hidden = true; }, 15000);
    }
  }
};

const DB = {
  db: null, mem: { punch: [], io: [] }, _p: null,
  open() {
    if (this._p) return this._p;
    this._p = new Promise((res) => {
      try {
        const r = indexedDB.open('scada-guide', 1);
        r.onupgradeneeded = () => { r.result.createObjectStore('punch', { keyPath: 'id' }); r.result.createObjectStore('io', { keyPath: 'id' }); };
        r.onsuccess = () => { this.db = r.result; res(true); };
        r.onerror = () => res(false);
        r.onblocked = () => res(false);
      } catch (e) { res(false); }
    });
    return this._p;
  },
  async all(store) {
    await this.open();
    if (!this.db) return this.mem[store].slice();
    return new Promise((res) => { try { const q = this.db.transaction(store, 'readonly').objectStore(store).getAll(); q.onsuccess = () => res(q.result); q.onerror = () => res([]); } catch (e) { res([]); } });
  },
  async put(store, val) {
    await this.open();
    if (!this.db) { const a = this.mem[store], i = a.findIndex((x) => x.id === val.id); if (i >= 0) a[i] = val; else a.push(val); return false; }
    return new Promise((res) => { try { const t = this.db.transaction(store, 'readwrite'); t.objectStore(store).put(val); t.oncomplete = () => res(true); t.onerror = () => res(false); t.onabort = () => res(false); } catch (e) { res(false); } });
  },
  async del(store, id) {
    await this.open();
    if (!this.db) { this.mem[store] = this.mem[store].filter((x) => x.id !== id); return; }
    return new Promise((res) => { try { const t = this.db.transaction(store, 'readwrite'); t.objectStore(store).delete(id); t.oncomplete = () => res(true); t.onerror = () => res(false); t.onabort = () => res(false); } catch (e) { res(false); } });
  },
  async clear(store) {
    await this.open();
    if (!this.db) { this.mem[store] = []; return; }
    return new Promise((res) => { try { const t = this.db.transaction(store, 'readwrite'); t.objectStore(store).clear(); t.oncomplete = () => res(true); t.onerror = () => res(false); t.onabort = () => res(false); } catch (e) { res(false); } });
  }
};

const Status = {
  ready: false, persisted: null,
  async init() {
    $('#ks-backup').addEventListener('click', () => Backup.exportAll(false));
    $('#ks-share').addEventListener('click', () => Backup.exportAll(true));
    window.addEventListener('online', () => this.check());
    await this.check();
  },
  async check() {
    let ready = false;
    try {
      if ('serviceWorker' in navigator && window.caches) {
        await Promise.race([navigator.serviceWorker.ready, new Promise((r) => setTimeout(r, 4000))]);
        ready = !!(await caches.match('./index.html'));
      }
    } catch (e) { ready = false; }
    this.ready = ready;
    try { if (navigator.storage && navigator.storage.persisted) this.persisted = await navigator.storage.persisted(); } catch (e) { this.persisted = null; }
    this.render();
  },
  async persist() {
    try { if (navigator.storage && navigator.storage.persist && !this.persisted) { this.persisted = await navigator.storage.persist(); this.render(); } } catch (e) { /* not supported */ }
  },
  render() {
    const badge = $('#ready-badge'), out = $('#ks-out');
    if (!badge || !out) return;
    badge.hidden = !this.ready;
    const m = Meta.get(), when = (t) => (t ? new Date(t).toLocaleString() : 'never');
    const rows = [
      ['Works offline', this.ready ? 'Yes, ready' : 'Not yet: stay online a few seconds, then reload', this.ready ? 'good' : 'warn'],
      ['Storage protection', this.persisted === true ? 'Protected' : this.persisted === false ? 'Not guaranteed: back up' : 'Unknown on this browser', this.persisted === true ? 'good' : 'warn'],
      ['Last backup', when(m.backup), m.backup ? '' : 'warn'],
      ['Unsaved changes', Meta.dirty() ? 'Yes: back up now' : 'None', Meta.dirty() ? 'warn' : 'good']
    ];
    out.replaceChildren(...rows.map(([k, v, c]) => el('div', { class: c }, el('dt', { text: k }), el('dd', { text: v }))));
    const bk = $('#bk-last');
    if (bk) bk.textContent = 'Last backup: ' + when(m.backup);
  }
};

/* ------------------------------------------------------------ field kit: guides, glossary, templates, subnet */
const Kit = {
  tree: null, stack: [],
  init() { this.glossary(); this.trees(); this.templates(); this.subnet(); },
  glossary() {
    const render = () => {
      const q = $('#gl-search').value.trim().toLowerCase();
      const list = GLOSSARY.filter((g) => (g[0] + ' ' + g[1]).toLowerCase().includes(q));
      $('#gl-list').replaceChildren(...list.map((g) => el('li', {}, el('div', { class: 'hd' }, el('span', { class: 'k', text: g[0] })), el('p', { text: g[1] }))));
      $('#gl-empty').hidden = list.length > 0;
    };
    $('#gl-search').addEventListener('input', render);
    render();
  },
  trees() {
    const pick = $('#ts-pick');
    Object.entries(TREES).forEach(([k, t]) => {
      const b = el('button', { type: 'button', 'aria-pressed': 'false', text: t.title });
      b.addEventListener('click', () => { $$('button', pick).forEach((x) => x.setAttribute('aria-pressed', String(x === b))); this.tree = k; this.stack = ['start']; this.step(); });
      pick.append(b);
    });
    $('#ts-box').append(el('p', { class: 'hint', text: 'Choose a problem above to start.' }));
  },
  step() {
    const t = TREES[this.tree], n = t.nodes[this.stack[this.stack.length - 1]], box = $('#ts-box');
    box.replaceChildren();
    if (n.q) {
      box.append(el('p', { class: 'ts-q', text: n.q }));
      const row = el('div', { class: 'row wrap' });
      [['Yes', n.y], ['No', n.n]].forEach(([label, to]) => {
        const b = el('button', { type: 'button', class: 'btn small', text: label });
        b.addEventListener('click', () => { this.stack.push(to); this.step(); });
        row.append(b);
      });
      box.append(row);
    } else {
      box.append(el('p', { class: 'ts-q', text: n.title }), el('ol', {}, ...n.a.map((x) => el('li', { text: x }))));
    }
    const nav = el('div', { class: 'row wrap' });
    if (this.stack.length > 1) {
      const back = el('button', { type: 'button', class: 'btn small ghost', text: 'Back' });
      back.addEventListener('click', () => { this.stack.pop(); this.step(); });
      nav.append(back);
    }
    const again = el('button', { type: 'button', class: 'btn small ghost', text: 'Start over' });
    again.addEventListener('click', () => { this.stack = ['start']; this.step(); });
    nav.append(again);
    box.append(nav);
  },
  templates() {
    $('#tpl-list').replaceChildren(...TEMPLATES.map(([name, text]) => {
      const b = el('button', { type: 'button', class: 'btn small', 'aria-label': 'Copy ' + name + ' template', text: 'Copy' });
      b.addEventListener('click', () => copyText(text, name + ' copied'));
      return el('div', { class: 'tpl' }, el('div', { class: 'row between' }, el('strong', { text: name }), b), el('pre', { class: 'out', text }));
    }));
  },
  subnet() {
    const ip4 = (t) => {
      const p = t.trim().split('.');
      if (p.length !== 4 || p.some((x) => !/^\d{1,3}$/.test(x) || +x > 255)) return null;
      return p[0] * 16777216 + p[1] * 65536 + p[2] * 256 + +p[3];
    };
    const fmt = (n) => [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join('.');
    const render = () => {
      const ip = ip4($('#sn-ip').value), pre = parseInt($('#sn-pre').value, 10), out = $('#sn-out');
      if (ip === null || !(pre >= 0 && pre <= 32)) { out.replaceChildren(el('div', { class: 'bad' }, el('dt', { text: 'Check input' }), el('dd', { text: 'Use an IPv4 address like 192.168.10.25 and a prefix from 0 to 32' }))); return; }
      const mask = pre === 0 ? 0 : (0xFFFFFFFF << (32 - pre)) >>> 0;
      const net = (ip & mask) >>> 0, bc = (net | (~mask >>> 0)) >>> 0;
      const first = pre >= 31 ? net : net + 1, last = pre >= 31 ? bc : bc - 1;
      const hosts = pre === 32 ? 1 : pre === 31 ? 2 : Math.pow(2, 32 - pre) - 2;
      const rows = [['Subnet mask', fmt(mask)], ['Network address', fmt(net)], ['Broadcast', fmt(bc)], ['Usable range', fmt(first) + ' to ' + fmt(last)], ['Usable hosts', hosts.toLocaleString()]];
      out.replaceChildren(...rows.map(([k, v]) => el('div', {}, el('dt', { text: k }), el('dd', { text: v }))));
    };
    $('#sn-form').addEventListener('input', render);
    $('#sn-form').addEventListener('submit', (e) => e.preventDefault());
    render();
  }
};

/* ------------------------------------------------------------ field kit: punch list, I/O list, contacts, notes */
const Punch = {
  items: [],
  async init() {
    this.items = (await DB.all('punch')).sort((a, b) => b.created - a.created);
    $('#pl-form').addEventListener('submit', (e) => { e.preventDefault(); this.add(); });
    $('#pl-csv').addEventListener('click', () => this.exportCSV());
    this.render();
  },
  async reload() { this.items = (await DB.all('punch')).sort((a, b) => b.created - a.created); this.render(); },
  photo(file) {
    return new Promise((res) => {
      const url = URL.createObjectURL(file), img = new Image();
      img.onload = () => {
        const k = Math.min(1, 1024 / Math.max(img.width, img.height)), c = document.createElement('canvas');
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        res(c.toDataURL('image/jpeg', 0.7));
      };
      img.onerror = () => { URL.revokeObjectURL(url); res(''); };
      img.src = url;
    });
  },
  async add() {
    const text = $('#pl-text').value.trim(), msg = $('#pl-msg');
    if (text.length < 3) { msg.textContent = 'Describe the issue (at least 3 characters).'; $('#pl-text').focus(); return; }
    msg.textContent = 'Saving...';
    const f = $('#pl-photo').files[0];
    const item = { id: Checklist.uid(), text, area: $('#pl-area').value.trim(), photo: f ? await this.photo(f) : '', done: false, created: Date.now() };
    const ok = await DB.put('punch', item);
    this.items.unshift(item);
    Meta.touch();
    this.render();
    $('#pl-form').reset();
    msg.textContent = ok ? 'Saved on this device.' : 'Saved for this session only: browser storage is unavailable.';
  },
  async toggle(it) { it.done = !it.done; await DB.put('punch', it); Meta.touch(); this.render(); },
  async remove(it) {
    if (!confirm('Delete this punch item?')) return;
    await DB.del('punch', it.id);
    this.items = this.items.filter((x) => x !== it);
    Meta.touch(); this.render();
  },
  render() {
    Backup.sizeInfo();
    const ul = $('#pl-list');
    if (!this.items.length) { ul.replaceChildren(el('li', { class: 'empty', text: 'No items yet. Add the first issue above.' })); return; }
    ul.replaceChildren(...this.items.map((it) => {
      const cb = el('input', { type: 'checkbox', 'aria-label': 'Mark done: ' + it.text });
      cb.checked = it.done;
      cb.addEventListener('change', () => this.toggle(it));
      const del = el('button', { type: 'button', class: 'btn small ghost', 'aria-label': 'Delete: ' + it.text, text: 'Delete' });
      del.addEventListener('click', () => this.remove(it));
      const kids = [];
      if (it.photo) { const im = el('img', { src: it.photo, alt: 'Photo of issue', class: 'pl-thumb' }); im.addEventListener('click', () => im.classList.toggle('big')); kids.push(im); }
      return el('li', { class: 'pl-item' + (it.done ? ' done' : '') }, cb, el('div', { class: 'pl-main' }, el('strong', { text: it.text }), el('span', { class: 'hint', text: [it.area, new Date(it.created).toLocaleDateString()].filter(Boolean).join(' | ') }), ...kids), del);
    }));
  },
  exportCSV() {
    const q = (v) => '"' + String(v).replace(/"/g, '""') + '"';
    const csv = ['Done,Issue,Area,Date', ...this.items.map((i) => [i.done ? 'Yes' : 'No', q(i.text), q(i.area), new Date(i.created).toISOString().slice(0, 10)].join(','))].join('\r\n');
    shareFile(`punch-list-${Checklist.stamp()}.csv`, 'text/csv', csv);
  }
};

const IOList = {
  rec: null, idx: null, limit: 50, t: null,
  async init() {
    this.rec = (await DB.all('io')).find((r) => r.id === 'rows') || null;
    $('#io-file').addEventListener('change', (e) => { const f = e.target.files && e.target.files[0]; if (f) this.load(f); e.target.value = ''; });
    $('#io-search').addEventListener('input', () => { clearTimeout(this.t); this.t = setTimeout(() => { this.limit = 50; this.render(); }, 150); });
    $('#io-more').addEventListener('click', () => { this.limit += 50; this.render(); });
    $('#io-clear').addEventListener('click', async () => { if (!this.rec || !confirm('Remove the imported I/O list from this device?')) return; await DB.del('io', 'rows'); this.rec = null; this.idx = null; this.render(); });
    this.render();
  },
  parse(text) {
    text = text.replace(/^\uFEFF/, '');
    const first = text.split(/\r?\n/, 1)[0] || '';
    const delim = [',', ';', '\t'].map((d) => [d, first.split(d).length]).sort((a, b) => b[1] - a[1])[0][0];
    const rows = [];
    let row = [], cur = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (q) { if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
      else if (ch === '"') q = true;
      else if (ch === delim) { row.push(cur); cur = ''; }
      else if (ch === '\n') { row.push(cur); rows.push(row); row = []; cur = ''; }
      else if (ch !== '\r') cur += ch;
    }
    if (cur || row.length) { row.push(cur); rows.push(row); }
    return rows;
  },
  async load(file) {
    const info = $('#io-info');
    try {
      if (file.size > 5e6) { info.textContent = 'File is over 5 MB. Remove unused columns or split the list.'; return; }
      const rows = this.parse(await Backup.read(file)).filter((r) => r.some((c) => c.trim())).slice(0, 20001);
      if (rows.length < 2) { info.textContent = 'No data rows found. The first row must be column names.'; return; }
      this.rec = { id: 'rows', name: file.name, rows, imported: Date.now() };
      this.idx = null; this.limit = 50;
      const ok = await DB.put('io', this.rec);
      this.render();
      if (!ok) info.textContent += ' Storage is unavailable, so it lasts only for this session.';
    } catch (e) { info.textContent = 'Could not read that file.'; }
  },
  index() { if (!this.idx) this.idx = this.rec.rows.slice(1).map((r) => r.join(' ').toLowerCase()); return this.idx; },
  find(q, max) {
    const body = this.rec.rows, idx = this.index(), out = [];
    for (let i = 0; i < idx.length && out.length < max; i++) if (idx[i].includes(q)) out.push(body[i + 1]);
    return out;
  },
  render() {
    const info = $('#io-info'), tbl = $('#io-table'), more = $('#io-more');
    if (!this.rec) { info.textContent = 'No list imported yet. Export your I/O list from Excel as CSV and import it here.'; tbl.replaceChildren(); more.hidden = true; return; }
    const rows = this.rec.rows, head = rows[0], q = $('#io-search').value.trim().toLowerCase(), idx = this.index(), shown = [];
    let hits = 0;
    for (let i = 0; i < idx.length; i++) { if (!q || idx[i].includes(q)) { hits++; if (shown.length < this.limit) shown.push(rows[i + 1]); } }
    info.textContent = `${this.rec.name}: ${idx.length.toLocaleString()} rows. ${q ? hits.toLocaleString() + ' match. ' : ''}Showing ${shown.length}.`;
    tbl.replaceChildren(el('thead', {}, el('tr', {}, ...head.map((h) => el('th', { scope: 'col', text: h })))), el('tbody', {}, ...shown.map((r) => el('tr', {}, ...head.map((_, i) => el('td', { text: r[i] || '' }))))));
    more.hidden = hits <= shown.length;
    more.textContent = `Show 50 more (${(hits - shown.length).toLocaleString()} left)`;
  }
};

const Contacts = {
  list() { const l = store.get(CONFIG.storage.contacts, []); return Array.isArray(l) ? l : []; },
  init() {
    $('#ct-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const name = $('#ct-name').value.trim(), role = $('#ct-role').value.trim(), phone = $('#ct-phone').value.trim(), msg = $('#ct-msg');
      if (!name || !/^[+\d\s().-]{3,25}$/.test(phone)) { msg.textContent = 'Enter a name and a phone number (digits, +, spaces).'; return; }
      const l = this.list(); l.push({ name: name.slice(0, 60), role: role.slice(0, 60), phone });
      store.set(CONFIG.storage.contacts, l); Meta.touch();
      $('#ct-form').reset(); msg.textContent = 'Contact saved.'; this.render();
    });
    this.render();
  },
  render() {
    const l = this.list(), ul = $('#ct-list');
    if (!l.length) { ul.replaceChildren(el('li', { text: 'No contacts yet. Add vendor support, the site manager and on-call numbers.' })); return; }
    ul.replaceChildren(...l.map((c, i) => {
      const call = el('a', { class: 'btn small', href: 'tel:' + String(c.phone).replace(/[^+\d]/g, ''), 'aria-label': 'Call ' + c.name, text: 'Call' });
      const del = el('button', { type: 'button', class: 'btn small ghost', 'aria-label': 'Delete ' + c.name, text: 'Delete' });
      del.addEventListener('click', () => { if (!confirm('Delete ' + c.name + '?')) return; const n = this.list(); n.splice(i, 1); store.set(CONFIG.storage.contacts, n); Meta.touch(); this.render(); });
      return el('li', {}, el('div', { class: 'who' }, el('strong', { text: c.name }), el('span', { class: 'hint', text: [c.role, c.phone].filter(Boolean).join(' | ') })), el('div', { class: 'row' }, call, del));
    }));
  }
};

const Notes = {
  refs() { const l = store.get(CONFIG.storage.refs, []); return Array.isArray(l) ? l : []; },
  init() {
    const t = $('#notes-text');
    t.value = String(store.get(CONFIG.storage.notes, ''));
    let timer;
    t.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => { store.set(CONFIG.storage.notes, t.value.slice(0, 20000)); Meta.touch(); }, 500); });
    $('#rf-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const title = $('#rf-title').value.trim(), detail = $('#rf-detail').value.trim();
      if (!title) { $('#rf-title').focus(); return; }
      const l = this.refs(); l.push({ title: title.slice(0, 80), detail: detail.slice(0, 120) });
      store.set(CONFIG.storage.refs, l); Meta.touch(); $('#rf-form').reset(); this.render();
    });
    this.render();
  },
  reload() { $('#notes-text').value = String(store.get(CONFIG.storage.notes, '')); this.render(); },
  render() {
    const l = this.refs(), ul = $('#rf-list');
    if (!l.length) { ul.replaceChildren(el('li', { text: 'No references yet.' })); return; }
    ul.replaceChildren(...l.map((r, i) => {
      const del = el('button', { type: 'button', class: 'btn small ghost', 'aria-label': 'Delete ' + r.title, text: 'Delete' });
      del.addEventListener('click', () => { const n = this.refs(); n.splice(i, 1); store.set(CONFIG.storage.refs, n); Meta.touch(); this.render(); });
      return el('li', {}, el('div', { class: 'who' }, el('strong', { text: r.title }), el('span', { class: 'hint', text: r.detail })), del);
    }));
  }
};

/* ------------------------------------------------------------ backup and restore */
/* backup module follows */

/* ------------------------------------------------------------ sticky sub-navigation pills */
const SubNav = {
  labels: {
    tools: { 'card-checklist': 'Checklist', 'card-backup': 'Backup', 'card-tags': 'Tags', 'card-bw': 'Bandwidth', 'card-fiber': 'Fibre', 'card-analog': 'Scaling', 'card-lookup': 'Lookup' },
    field: ['Status', 'Troubleshoot', 'SCADA 101', 'Glossary', 'Cheat sheets', 'Safety', 'Templates', 'Punch list', 'I/O list', 'Contacts', 'Notes']
  },
  ticking: false,
  init() {
    this.measure();
    window.addEventListener('resize', () => { this.measure(); this.fadeAll(); });
    window.addEventListener('scroll', () => this.spy(), { passive: true });
    this.build('tools', $$('#view-tools > .card'));
    this.build('field', [$('#kit-status'), ...$$('#view-field > details.kit')]);
  },
  measure() { const t = $('.topbar'); if (t) document.documentElement.style.setProperty('--top-h', t.offsetHeight + 'px'); },
  build(view, targets) {
    const host = $('#view-' + view), track = el('div', { class: 'sn-track', role: 'group', 'aria-label': 'Jump to a section' });
    targets.forEach((t, i) => {
      t.dataset.sn = String(i);
      const L = this.labels[view], b = el('button', { type: 'button', text: (Array.isArray(L) ? L[i] : L[t.id]) || 'Section ' + (i + 1) });
      b.addEventListener('click', () => this.jump(t));
      track.append(b);
    });
    const bar = el('nav', { class: 'subnav', 'aria-label': view === 'tools' ? 'Tools sections' : 'Field kit sections' }, track);
    const intro = host.querySelector(':scope > .purpose');
    if (intro) intro.after(bar); else host.prepend(bar);
    this[view] = { track, targets, cur: -1 };
    track.addEventListener('scroll', () => this.fade(track), { passive: true });
    this.fade(track);
  },
  rebuild(view) {
    const g = this[view];
    if (g) g.track.closest('.subnav').remove();
    this.build(view, $$('#view-' + view + ' > .card'));
  },
  fade(track) {
    const max = track.scrollWidth - track.clientWidth;
    track.style.setProperty('--fl', track.scrollLeft > 4 ? '28px' : '0px');
    track.style.setProperty('--fr', max > 4 && track.scrollLeft < max - 4 ? '28px' : '0px');
  },
  fadeAll() { requestAnimationFrame(() => ['tools', 'field'].forEach((v) => { if (this[v]) this.fade(this[v].track); })); },
  jump(t) {
    if (t.tagName === 'DETAILS') t.open = true;
    t.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  },
  spy() {
    if (this.ticking) return;
    this.ticking = true;
    requestAnimationFrame(() => {
      this.ticking = false;
      ['tools', 'field'].forEach((v) => {
        const g = this[v];
        if (!g || $('#view-' + v).hidden) return;
        const line = (parseInt(getComputedStyle(document.documentElement).getPropertyValue('--top-h'), 10) || 64) + 90;
        let idx = 0;
        g.targets.forEach((t, i) => { if (t.getBoundingClientRect().top <= line) idx = i; });
        if (idx === g.cur) return;
        g.cur = idx;
        $$('button', g.track).forEach((b, i) => {
          if (i === idx) { b.setAttribute('aria-current', 'true'); g.track.scrollTo({ left: Math.max(0, b.offsetLeft - 16), behavior: 'auto' }); }
          else b.removeAttribute('aria-current');
        });
      });
    });
  }
};

/* ------------------------------------------------------------ unified quick search */
const QuickSearch = {
  items: null, timer: null,
  init() {
    $('#qs-btn').addEventListener('click', () => this.open());
    $('#qs-close').addEventListener('click', () => $('#qs-dialog').close());
    $('#qs-input').addEventListener('input', () => { clearTimeout(this.timer); this.timer = setTimeout(() => this.run(), 150); });
  },
  build() {
    if (this.items) return;
    const mk = (type, title, text, go) => ({ type, title, text, go, hay: (title + ' ' + text).toLowerCase() });
    this.items = [
      ...GLOSSARY.map((g) => mk('Glossary', g[0], g[1], () => this.toGlossary(g[0]))),
      ...LOOKUP.map((r) => mk(r[0], r[1] + ': ' + r[2], r[3], () => this.toLookup(r[0], r[1]))),
      ...STANDARDS.map((x) => mk('Standard', x.title, x.plain, () => this.toStandard(x.id)))
    ];
  },
  open() {
    this.build();
    $('#qs-input').value = '';
    this.run();
    $('#qs-dialog').showModal();
    $('#qs-input').focus();
  },
  run() {
    const q = $('#qs-input').value.trim().toLowerCase(), list = $('#qs-list'), hint = $('#qs-hint');
    if (!q) { hint.textContent = 'Type a term, LED, Modbus code, standard or I/O tag. On a computer, press / or Ctrl+K anytime.'; list.replaceChildren(); return; }
    const toks = q.split(/\s+/), per = {}, out = [];
    this.items.filter((i) => toks.every((t) => i.hay.includes(t)))
      .sort((a, b) => (b.title.toLowerCase().startsWith(q) ? 1 : 0) - (a.title.toLowerCase().startsWith(q) ? 1 : 0))
      .forEach((i) => { per[i.type] = (per[i.type] || 0) + 1; if (per[i.type] <= 6 && out.length < 30) out.push(i); });
    if (IOList.rec) {
      IOList.find(q, 8).forEach((r) => out.push({ type: 'I/O tag', title: r[0] + (r[1] ? ' | ' + r[1] : ''), text: r.slice(0, 6).join(' | '), go: () => this.toIO(r[0] || q) }));
    }
    hint.textContent = out.length ? `${out.length} result${out.length === 1 ? '' : 's'}. Tap one to jump to it.` : 'No match. Try a shorter word.';
    list.replaceChildren(...out.map((i) => {
      const b = el('button', { type: 'button', class: 'qs-item' }, el('span', { class: 't' }, el('strong', { text: i.title }), el('span', { class: 'tag', text: i.type })), el('small', { text: i.text.slice(0, 110) }));
      b.addEventListener('click', () => { $('#qs-dialog').close(); i.go(); });
      return el('li', {}, b);
    }));
  },
  group(name) { return $$('#view-field details.kit').find((d) => d.querySelector('strong').textContent === name); },
  toGlossary(term) {
    Nav.go('field', true, true);
    $('#gl-search').value = term; $('#gl-search').dispatchEvent(new Event('input'));
    SubNav.jump(this.group('Glossary'));
  },
  toLookup(cat, key) {
    Nav.go('tools', true, true);
    Lookup.focus(cat, key);
    SubNav.jump($('#card-lookup'));
  },
  toStandard(id) {
    Nav.go('standards', true, true);
    const d = $('#std-' + id);
    d.open = true;
    d.scrollIntoView({ behavior: 'auto', block: 'start' });
  },
  toIO(tag) {
    Nav.go('field', true, true);
    IOList.limit = 50;
    $('#io-search').value = tag;
    IOList.render();
    SubNav.jump(this.group('I/O list lookup'));
  }
};

/* ------------------------------------------------------------ pin tools to the top */
const STAR_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/></svg>';
const Pins = {
  order: [],
  init() {
    this.order = $$('#view-tools > .card').map((c) => c.id);
    this.order.forEach((id) => {
      const c = $('#' + id), b = el('button', { type: 'button', class: 'pin', 'aria-pressed': 'false' });
      c.classList.add('pinnable');
      b.innerHTML = STAR_SVG;
      b.addEventListener('click', () => this.toggle(id));
      c.prepend(b);
    });
    this.apply();
  },
  list() { const l = store.get(CONFIG.storage.pins, []); return Array.isArray(l) ? l.filter((id) => this.order.includes(id)).slice(0, 3) : []; },
  toggle(id) {
    let l = this.list();
    const name = SubNav.labels.tools[id];
    if (l.includes(id)) { l = l.filter((x) => x !== id); toast('Unpinned: ' + name); }
    else {
      if (l.length >= 3) { toast('You can pin up to 3 tools. Unpin one first.'); return; }
      l.push(id); toast('Pinned to top: ' + name);
    }
    store.set(CONFIG.storage.pins, l);
    this.apply();
  },
  apply() {
    const l = this.list(), host = $('#view-tools');
    [...l, ...this.order.filter((id) => !l.includes(id))].forEach((id) => host.append($('#' + id)));
    this.order.forEach((id) => {
      const b = $('#' + id + ' > .pin'), on = l.includes(id), name = SubNav.labels.tools[id];
      b.setAttribute('aria-pressed', String(on));
      b.setAttribute('aria-label', (on ? 'Unpin ' : 'Pin to top: ') + name);
    });
    SubNav.rebuild('tools');
  }
};

/* ------------------------------------------------------------ bottom-sheet keyboard offset + desktop shortcuts */
const Shortcuts = {
  init() {
    const vv = window.visualViewport;
    if (vv) {
      const upd = () => {
        const r = document.documentElement.style;
        r.setProperty('--kb', Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop)) + 'px');
        r.setProperty('--vvh', Math.round(vv.height) + 'px');
      };
      vv.addEventListener('resize', upd); vv.addEventListener('scroll', upd); upd();
    }
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { $$('dialog[open]').forEach((d) => d.close()); Terms.hide(); return; }
      if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
      const t = e.target, typing = t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
      const mod = (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k';
      if (!(mod || (e.key === '/' && !typing && !e.ctrlKey && !e.metaKey && !e.altKey))) return;
      const open = $$('dialog[open]');
      if (open.length && open[0].id !== 'qs-dialog') return;
      e.preventDefault();
      if (open.length) $('#qs-input').focus(); else QuickSearch.open();
    });
  }
};

const Backup = {
  init() {
    $('#bk-export').addEventListener('click', () => this.exportAll(false, false));
    $('#bk-quick').addEventListener('click', () => this.exportAll(false, true));
    this.sizeInfo();
    $('#bk-share').addEventListener('click', () => this.exportAll(true));
    $('#bk-import').addEventListener('click', () => $('#bk-file').click());
    $('#bk-file').addEventListener('change', (e) => { const f = e.target.files && e.target.files[0]; if (f) this.importFile(f); e.target.value = ''; });
  },
  stats() { const p = Punch.items.filter((i) => i.photo); return { count: p.length, bytes: p.reduce((n, i) => n + i.photo.length, 0) }; },
  sizeInfo() {
    const out = $('#bk-size');
    if (!out) return;
    const st = this.stats();
    out.textContent = `Photos: ${st.count} (about ${(st.bytes / 1e6).toFixed(1)} MB). ` + (st.bytes > 15e6 ? 'Large: Share and Back up now will use Quick Backup. Use Full Backup on a computer or Wi-Fi.' : 'Full Backup is safe at this size.');
  },
  async payload(quick) {
    const punch = await DB.all('punch');
    return { app: 'scada-guide-2026', version: 3, includesPhotos: !quick, exported: new Date().toISOString(), checklist: Checklist.data, queue: store.get(CONFIG.storage.queue, []),
      contacts: Contacts.list(), notes: String(store.get(CONFIG.storage.notes, '')), refs: Notes.refs(), punch: quick ? punch.map((p) => ({ ...p, photo: '' })) : punch };
  },
  async exportAll(share, quick) {
    const auto = quick === undefined;
    if (auto) quick = this.stats().bytes > 15e6;
    const name = `scada-guide-${quick ? 'quick' : 'full'}-backup-${Checklist.stamp()}.json`, text = JSON.stringify(await this.payload(quick), null, 2);
    if (share) await shareFile(name, 'application/json', text); else download(name, 'application/json', text);
    Meta.backedUp();
    toast((share ? 'Backup ready to share' : quick ? 'Quick backup exported' : 'Full backup exported') + (auto && quick ? ' (photos left out: too large)' : ''));
  },
  read(file) { return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = () => rej(r.error); r.readAsText(file); }); },
  clean(obj) {
    if (!obj || obj.app !== 'scada-guide-2026' || !obj.checklist || typeof obj.checklist.sites !== 'object' || !obj.checklist.sites) throw new Error('this is not a SCADA Guide backup');
    const cap = (v, n) => String(v == null ? '' : v).slice(0, n);
    const sites = {}, ids = {};
    Object.entries(obj.checklist.sites).slice(0, 50).forEach(([rawId, s]) => {
      if (!s || typeof s !== 'object') return;
      let id = String(rawId).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 24);
      if (!id || ['__proto__', 'constructor', 'prototype'].includes(id) || sites[id]) id = Checklist.uid();
      const state = {};
      if (s.state && typeof s.state === 'object') Object.keys(s.state).forEach((k) => { if (/^c\d+-\d+$/.test(k) && s.state[k] === true) state[k] = true; });
      sites[id] = { name: cap(s.name || 'Site', 60), engineer: cap(s.engineer, 60), state };
      ids[rawId] = id;
    });
    const keys = Object.keys(sites);
    if (!keys.length) throw new Error('the backup has no sites');
    const active = ids[obj.checklist.active] || keys[0];
    const arr = (a, n) => (Array.isArray(a) ? a.slice(0, n) : []);
    const queue = arr(obj.queue, 50).filter((q) => q && typeof q === 'object' && q.name && q.email && q.message).map((q) => ({
      name: cap(q.name, 100), email: cap(q.email, 200), type: cap(q.type || 'Project enquiry', 60), subject: cap(q.subject || q.type || 'Enquiry', 120), message: cap(q.message, 4000), created: cap(q.created || new Date().toISOString(), 40) }));
    const contacts = arr(obj.contacts, 100).filter((c) => c && c.name && /^[+\d\s().-]{3,25}$/.test(String(c.phone || ''))).map((c) => ({ name: cap(c.name, 60), role: cap(c.role, 60), phone: cap(c.phone, 25) }));
    const refs = arr(obj.refs, 200).filter((r) => r && r.title).map((r) => ({ title: cap(r.title, 80), detail: cap(r.detail, 120) }));
    const punch = arr(obj.punch, 200).filter((p) => p && p.text).map((p) => {
      let id = cap(p.id, 32).replace(/[^A-Za-z0-9_-]/g, '');
      if (!id || ['__proto__', 'constructor', 'prototype'].includes(id)) id = Checklist.uid();
      const photo = typeof p.photo === 'string' && p.photo.length < 3000000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(p.photo) ? p.photo : '';
      return { id, text: cap(p.text, 300), area: cap(p.area, 80), photo, done: p.done === true, created: Number.isFinite(p.created) ? p.created : Date.now() };
    });
    return { data: { active, sites }, queue, contacts, refs, punch, notes: cap(obj.notes, 20000), includesPhotos: obj.includesPhotos !== false };
  },
  async importFile(file) {
    try {
      const c = this.clean(JSON.parse(await this.read(file)));
      const n = Object.keys(c.data.sites).length;
      if (!confirm(`Restore ${n} site${n === 1 ? '' : 's'}, ${c.punch.length} punch item${c.punch.length === 1 ? '' : 's'}, ${c.contacts.length} contact${c.contacts.length === 1 ? '' : 's'} and ${c.queue.length} queued enquir${c.queue.length === 1 ? 'y' : 'ies'}? This replaces the data on this device.${c.includesPhotos ? '' : ' Photos already on this device are kept for matching items.'}`)) return;
      if (!c.includesPhotos) c.punch.forEach((p) => { const old = Punch.items.find((i) => i.id === p.id); if (old && old.photo) p.photo = old.photo; });
      Checklist.data = c.data; Checklist.save(); Checklist.refresh();
      store.set(CONFIG.storage.queue, c.queue); store.set(CONFIG.storage.contacts, c.contacts); store.set(CONFIG.storage.notes, c.notes); store.set(CONFIG.storage.refs, c.refs);
      await DB.clear('punch');
      for (const p of c.punch) await DB.put('punch', p);
      Contacts.render(); Notes.reload(); await Punch.reload();
      Meta.backedUp();
      toast('Backup restored');
      Enquiry.flush();
    } catch (e) { toast('Import failed: ' + (e && e.message ? e.message : 'invalid file')); }
  }
};

/* ------------------------------------------------------------ fibre loss budget */
const Fiber = {
  init() { $('#fb-form').addEventListener('input', () => this.render()); $('#fb-form').addEventListener('submit', (e) => e.preventDefault()); this.render(); },
  num(id, d) { const v = parseFloat($(id).value); return Number.isFinite(v) && v >= 0 ? v : d; },
  render() {
    const km = this.num('#fb-km', 0), att = this.num('#fb-wl', 0.35), con = Math.floor(this.num('#fb-con', 0)), spl = Math.floor(this.num('#fb-spl', 0));
    const cl = this.num('#fb-cl', 0.5), sl = this.num('#fb-sl', 0.1), bud = this.num('#fb-bud', 0), mar = this.num('#fb-mar', 0);
    const fib = km * att, cn = con * cl, sp = spl * sl, tot = fib + cn + sp, avail = bud - tot;
    let cls, verdict;
    if (avail >= mar) { cls = 'good'; verdict = 'PASS'; }
    else if (avail >= 0) { cls = 'warn'; verdict = 'MARGINAL: below safety margin'; }
    else { cls = 'bad'; verdict = 'FAIL: loss exceeds budget'; }
    const f = (n) => n.toFixed(2) + ' dB';
    const rows = [['Fibre loss', f(fib), ''], ['Connector loss', f(cn), ''], ['Splice loss', f(sp), ''], ['Total link loss', f(tot), ''],
      ['Remaining margin', f(avail), cls], ['Status', verdict, cls]];
    $('#fb-out').replaceChildren(...rows.map(([k, v, c]) => el('div', { class: c }, el('dt', { text: k }), el('dd', { text: v }))));
  }
};

/* ------------------------------------------------------------ modal state (hides sticky bars) */
const ModalState = {
  init() {
    if (typeof HTMLDialogElement === 'undefined') return;
    const sm = HTMLDialogElement.prototype.showModal;
    HTMLDialogElement.prototype.showModal = function () { document.body.classList.add('modal-open'); return sm.call(this); };
    $$('dialog').forEach((d) => d.addEventListener('close', () => { if (!$$('dialog[open]').length) document.body.classList.remove('modal-open'); }));
  }
};

/* ------------------------------------------------------------ keyboard-aware bars (iOS) */
const Keyboard = {
  field: 'input:not([type=checkbox]):not([type=radio]):not([type=button]),select,textarea',
  init() {
    document.addEventListener('focusin', (e) => { if (e.target.matches(this.field)) document.body.classList.add('kb-open'); });
    document.addEventListener('focusout', () => setTimeout(() => { if (!document.activeElement || !document.activeElement.matches(this.field)) document.body.classList.remove('kb-open'); }, 60));
  }
};

/* ------------------------------------------------------------ enquiry + call */
const Enquiry = {
  init() {
    const call = $('#call-dialog'), enq = $('#enq-dialog');
    $('#call-link').href = 'tel:' + CONFIG.phone.replace(/[^+\d]/g, '');
    $('#call-link').textContent = 'Call ' + CONFIG.phone;
    $('#call-btn').addEventListener('click', () => call.showModal());
    $('#support-top').addEventListener('click', () => call.showModal());
    $('#call-enquire').addEventListener('click', () => { call.close(); $('#enq-status').textContent = ''; enq.showModal(); });
    $('#enq-btn').addEventListener('click', () => { $('#enq-status').textContent = ''; enq.showModal(); });
    $('#enq-cancel').addEventListener('click', () => enq.close());
    $('#enq-copy').addEventListener('click', () => this.copy());
    $$('[data-topic]').forEach((b) => b.addEventListener('click', () => this.topic(b.dataset.topic)));
    $('#enq-form').addEventListener('submit', (e) => { e.preventDefault(); this.submit(); });
    window.addEventListener('online', () => this.flush());
    this.flush();
  },
  validate() {
    const name = $('#enq-name').value.trim(), email = $('#enq-email').value.trim(), msg = $('#enq-msg').value.trim();
    const e = { name: name.length < 2 ? 'Enter your name.' : '', email: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) ? '' : 'Enter a valid email address.', msg: msg.length < 10 ? 'Write at least 10 characters.' : '' };
    $('#err-name').textContent = e.name; $('#err-email').textContent = e.email; $('#err-msg').textContent = e.msg;
    const bad = e.name || e.email || e.msg;
    if (bad) { (e.name ? $('#enq-name') : e.email ? $('#enq-email') : $('#enq-msg')).focus(); return null; }
    return { name, email, type: $('#enq-type').value, subject: $('#enq-subject').value.trim() || $('#enq-type').value, message: msg, created: new Date().toISOString() };
  },
  tpl: '',
  topic(key) {
    const t = TOPICS[key], m = $('#enq-msg');
    $('#enq-subject').value = t.label;
    $('#enq-type').value = t.type;
    if (!m.value.trim() || m.value === this.tpl) m.value = t.text;
    else if (!m.value.includes(t.text)) m.value += '\n\n' + t.text;
    this.tpl = t.text;
    $$('[data-topic]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.topic === key)));
  },
  async copy() {
    const d = this.validate();
    if (!d) return;
    const text = `To: ${CONFIG.email}\nSubject: [SCADA Guide] ${d.subject}\n\nName: ${d.name}\nEmail: ${d.email}\nType: ${d.type}\n\n${d.message}`;
    const st = $('#enq-status');
    try {
      await navigator.clipboard.writeText(text);
      st.textContent = 'Enquiry copied. Paste it into any email or messaging app.';
    } catch (e) {
      const ta = el('textarea', { readonly: '', style: 'position:fixed;opacity:0' });
      ta.value = text; document.body.append(ta); ta.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch (x) { ok = false; }
      ta.remove();
      st.textContent = ok ? 'Enquiry copied. Paste it into any email or messaging app.' : 'Copy failed. Select the message text and copy it manually.';
    }
  },
  mailto(d) {
    const body = `Name: ${d.name}\nEmail: ${d.email}\nType: ${d.type}\n\n${d.message}`;
    return `mailto:${CONFIG.email}?subject=${encodeURIComponent('[SCADA Guide] ' + d.subject)}&body=${encodeURIComponent(body)}`;
  },
  submit() {
    const d = this.validate();
    if (!d) return;
    if (navigator.onLine) {
      location.href = this.mailto(d);
      $('#enq-status').textContent = 'Opening your email app with the enquiry filled in.';
    } else {
      const q = store.get(CONFIG.storage.queue, []);
      q.push(d); store.set(CONFIG.storage.queue, q);
      $('#enq-status').textContent = 'You are offline. Enquiry saved and will be sent when you reconnect.';
      toast('Enquiry queued for when you are back online');
    }
    $('#enq-form').reset();
    this.tpl = '';
    $$('[data-topic]').forEach((b) => b.setAttribute('aria-pressed', 'false'));
  },
  flush() {
    const q = store.get(CONFIG.storage.queue, []);
    if (!q.length || !navigator.onLine) return;
    const d = q.shift();
    store.set(CONFIG.storage.queue, q);
    toast(`Queued enquiry from ${d.name} is ready to send`, { label: 'Send', fn: () => { location.href = this.mailto(d); setTimeout(() => this.flush(), 1500); } });
  }
};

/* ------------------------------------------------------------ PWA: SW, install, network */
const PWA = {
  deferred: null,
  init() {
    this.network();
    this.install();
    this.register();
  },
  network() {
    const upd = () => { $('#offline-badge').hidden = navigator.onLine; };
    window.addEventListener('online', () => { upd(); toast('Back online'); });
    window.addEventListener('offline', upd);
    upd();
  },
  isIOS: /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1),
  standalone() { return matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; },
  install() {
    const banner = $('#install-banner');
    const dismissed = store.get(CONFIG.storage.installDismissed, false);
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault(); this.deferred = e;
      if (!dismissed && !this.standalone()) banner.hidden = false;
    });
    window.addEventListener('appinstalled', () => { banner.hidden = true; this.deferred = null; $('#install-top').hidden = true; $('#install-dialog').close(); toast('App installed'); });
    ['#install-top', '#install-btn', '#wl-install'].forEach((s) => $(s).addEventListener('click', () => this.open()));
    $('#install-dismiss').addEventListener('click', () => { banner.hidden = true; store.set(CONFIG.storage.installDismissed, true); });
    $('#install-close').addEventListener('click', () => $('#install-dialog').close());
    $('#install-go').addEventListener('click', async () => {
      if (!this.deferred) return;
      this.deferred.prompt();
      await this.deferred.userChoice;
      this.deferred = null; banner.hidden = true; $('#install-dialog').close();
    });
    if (this.standalone()) $('#install-top').hidden = true;
    if (this.isIOS && !this.standalone() && !dismissed) banner.hidden = false;
  },
  open() {
    const body = $('#install-body'), go = $('#install-go');
    const share = '<svg class="ico-share" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12M8 7l4-4 4 4M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    body.replaceChildren(); go.hidden = true;
    if (this.standalone()) {
      body.append(el('p', { text: 'The guide is already installed on this device.' }));
    } else if (this.deferred) {
      body.append(el('p', { text: 'Install the guide to open it full screen and use it without signal.' }));
      go.hidden = false;
    } else if (this.isIOS) {
      body.innerHTML = '<p class="ios-visual">Tap Share ' + share + ' → Add to Home Screen</p><ol><li>Open this page in <strong>Safari</strong>.</li><li>Tap the Share button ' + share + ' in the toolbar.</li><li>Scroll down and tap <strong>Add to Home Screen</strong>, then tap <strong>Add</strong>.</li></ol>';
    } else {
      body.append(el('p', { text: 'Open your browser menu and choose Install app or Add to Home screen. If the option is missing, use Chrome or Edge and open the site from its https address.' }));
    }
    $('#install-dialog').showModal();
  },
  register() {
    if (!('serviceWorker' in navigator)) return;
    window.addEventListener('load', async () => {
      try {
        const reg = await navigator.serviceWorker.register(CONFIG.swUrl, { scope: './' });
        const prompt = (w) => toast('A new version is available', { label: 'Update', fn: () => w.postMessage({ type: 'SKIP_WAITING' }) });
        if (reg.waiting && navigator.serviceWorker.controller) prompt(reg.waiting);
        reg.addEventListener('updatefound', () => {
          const w = reg.installing;
          if (!w) return;
          w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) prompt(w); });
        });
        let reloaded = false;
        navigator.serviceWorker.addEventListener('controllerchange', () => { if (reloaded) return; reloaded = true; location.reload(); });
      } catch (err) { console.warn('Service worker registration failed:', err); }
    });
  }
};

/* ------------------------------------------------------------ boot */
function boot() {
  Theme.init(); Showcase.init(); Standards.init(); Checklist.init(); Tags.init(); Bandwidth.init(); Fiber.init(); Backup.init(); ModalState.init(); Analog.init(); Lookup.init(); Topology.init(); Welcome.init(); Overview.init(); Kit.init(); Contacts.init(); Notes.init(); Punch.init(); IOList.init(); Status.init(); SubNav.init(); Pins.init(); QuickSearch.init(); Shortcuts.init(); Enquiry.init(); PWA.init();
  $('#skeleton').remove();
  ['#shell', '#actionbar', '#bottomnav'].forEach((s) => { $(s).hidden = false; });
  Nav.init();
  SubNav.measure();
  Keyboard.init();
  Terms.init();
  setTimeout(() => Meta.nudge(), 4000);
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
