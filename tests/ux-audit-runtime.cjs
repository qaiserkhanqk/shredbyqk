// 23 Dec 2026, deliberate change on QK's answer (one assistant name): "Talk to QK" and "Ask QK" now read "Talk to Muhammad"
// and "Ask Muhammad". The expected words in this file changed with them; nothing else was relaxed.
// Runtime UX coverage audit (overnight UX audit, 18 Dec 2026). One command, synthetic people, every remote call mocked.
//
//   NODE_PATH=<node_modules with playwright> TZ=Asia/Dubai OUT=<dir> node tests/ux-audit-runtime.cjs     (npm run audit:ux)
//
// What it does, per viewport (320×568, 375×667, 390×844, 428×926, 1280×800, and 375×667 at 150% and 200% text):
//  - opens the client app on a synthetic member made by the real sign-up (physical route, woman, 32), visits all 37
//    screen sections plus the first-run Welcome, and the coach page (demo mode, sample clients);
//  - collects every visible control on the page, including ones the app draws at runtime, keyed by app, role, route,
//    state, accessible name and a stable selector (repeated list rows grouped: first, middle and last tested);
//  - for each: rectangle, accessible name, enabled state, hit area against the 44×44 design target (and the 24×24 WCAG
//    2.5.8 minimum with its spacing exception), elementFromPoint at the centre and four inset corners after scrolling it
//    to the middle (catches sticky header, bottom tabs, fixed bars and sheets on top), horizontal clipping and clipped labels;
//  - keyboard: real Tab presses at 375×667 and 1280×800, recording reach, a visible focus change and focus hidden under a bar;
//  - real pointer taps (touch on phones) on navigation controls only (data-go, data-tab, data-tabgo, data-back, data-home),
//    checked against the route graph (tools/ux-audit/route-graph.mjs), then Back, checked for the round trip, the Back
//    label and the scroll restore. Nothing else is tapped: no saves, sends, deletes, camera starts or force-clicks.
//  - console errors and page errors, by screen; any request that leaves the app is answered locally and listed.
// Then performance on the same fixture (5 runs each): cold start to interactive, warm switch to each of the five tabs,
// typing in food search and Tab focus moves, camera start and teardown with Chromium's fake camera, and leftovers after
// leaving screens: window/document listeners, intervals, animation-frame loops, media tracks, audio and WebGL contexts.
//
// Output (OUT, default /private/tmp/claude-501/s/487708574527/scratchpad/ux-coverage/run): coverage-ledger.md/.csv/.json,
// perf.md, perf.json. PHASES=coverage,perf (default both). AUDIT_QUICK=1: two viewports, eight screens (a smoke run).
// E2E_BROWSER=webkit|firefox runs on those if installed (tests/browser.cjs); the fake camera is Chromium only.
// Exit code 0 when the audit ran (findings are data for the ledger, not test failures); 1 when it could not run.
const path = require('path'), fs = require('fs'), crypto = require('crypto');
const { launch, chosen, fixClock, settled } = require('./browser.cjs');
const { signUp } = require('./lib/signup.cjs');
const ROOT = process.env.SHRED_ROOT || path.resolve(__dirname, '..');
const OUT = path.resolve(process.env.OUT || '/private/tmp/claude-501/s/487708574527/scratchpad/ux-coverage/run');
const PHASES = (process.env.PHASES || 'coverage,perf').split(',');
const QUICK = process.env.AUDIT_QUICK === '1';
// Time budget for the coverage phase (minutes); configs not started in time are listed as not run. Perf runs after it.
const BUDGET_MS = (+process.env.AUDIT_BUDGET_MIN || 20) * 60e3;
const BROWSER = chosen();
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json', '.task': 'application/octet-stream', '.glb': 'model/gltf-binary', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4' };
const T0 = Date.now(); const elapsed = () => `${Math.round((Date.now() - T0) / 1000)}s`;
const log = (...a) => console.log(`[${elapsed()}]`, ...a);

const CONFIGS = [ // in priority order: when the time budget runs out, the last ones are listed as not run
  { name: '390x844', w: 390, h: 844, phone: true, tap: true },
  { name: '375x667', w: 375, h: 667, phone: true, keyboard: true, frames: 1 },
  { name: '320x568', w: 320, h: 568, phone: true, frames: 1 },
  { name: '375x667@200%', w: 375, h: 667, phone: true, text: 2 },
  { name: '1280x800', w: 1280, h: 800, phone: false, keyboard: true },
  { name: '428x926', w: 428, h: 926, phone: true },
  { name: '375x667@150%', w: 375, h: 667, phone: true, text: 1.5 },
  { name: '390x844 active', w: 390, h: 844, phone: true, fixture: 'active', tap: true },
];
const ROLE = { new: 'client-new', active: 'client-active' };
// Owning area per route (the four teams in tonight's audit).
const FOOD = new Set(['food']);
const JOURNEYS = new Set(['today', 'train', 'workout', 'progress', 'report', 'board', 'talk', 'welcome', 'hybrid', 'coach']);
const NAV_CODES = new Set(['BACK_LABEL', 'WRONG_DEST', 'ROUNDTRIP', 'DEAD_BACK', 'BACK_TO_TAB', 'BACK_TWO_TAPS', 'SCROLL_NOT_RESTORED', 'NO_ARIA_CURRENT', 'NO_CHANGE', 'UNREACHABLE_SCREEN', 'SEL_STATE']);
const ownerOf = (route, code) => NAV_CODES.has(code) || route === 'chrome' ? 'nav' : FOOD.has(route) ? 'food' : JOURNEYS.has(route) || route.startsWith('coach') ? 'journeys' : 'specialist';
const SEV = { WRONG_DEST: 'P1', ROUNDTRIP: 'P1', DEAD_BACK: 'P1', BACK_TO_TAB: 'P3', BACK_TWO_TAPS: 'P2', BACK_LABEL: 'P1', NO_ARIA_CURRENT: 'P1', OBSCURED: 'P2', OFFSCREEN_X: 'P2', NO_NAME: 'P2', NO_CHANGE: 'P2', SCROLL_NOT_RESTORED: 'P2', FOCUS_HIDDEN: 'P2', NO_FOCUS_STYLE: 'P2', TARGET_24: 'P2', LABEL_CLIPPED: 'P3', PARTLY_COVERED: 'P3', UNREACHABLE_SCREEN: 'P3', PAGE_ERROR: 'P2', CONSOLE_ERROR: 'P3', H_SCROLL: 'P2', REMOTE_WRITE: 'P0' };
const fid = (...parts) => 'UXA-' + crypto.createHash('sha1').update(parts.join('|')).digest('hex').slice(0, 6).toUpperCase();

function serveFactory(remote) {
  return r => {
    const req = r.request(), u = new URL(req.url());
    if (u.host !== 'shred.local') { // every remote call is answered here; writes are listed
      remote.push({ method: req.method(), host: u.host, path: u.pathname, at: remote.ctx?.() || null });
      return r.fulfill({ status: 200, body: u.host.includes('fonts.') ? '' : '{}', headers: { 'content-type': u.host.includes('fonts.') ? 'text/css' : 'application/json', 'access-control-allow-origin': '*' } });
    }
    let p = decodeURIComponent(u.pathname); if (p === '/') p = '/index.html';
    if (p === '/__blank__') return r.fulfill({ status: 200, body: '<!doctype html><title>fixture</title>', headers: { 'content-type': 'text/html' } }); // the fixture edits storage with the app closed
    const f = path.join(ROOT, p);
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { (remote.missing ||= []).push({ path: p, at: remote.ctx?.() || 'fixture' }); return r.fulfill({ status: 404, body: '' }); }
    r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } });
  };
}

// Instrumentation for leaks (perf phase): counts, nothing changes behaviour.
const INSTRUMENT = () => {
  const R = window.__uxa = { listeners: new Map(), intervals: new Map(), audio: [], gl: [], streams: [], raf: 0, lt: [] };
  const key = (t, type) => (t === window ? 'window' : t === document ? 'document' : null) && `${t === window ? 'window' : 'document'}:${type}`;
  const add = EventTarget.prototype.addEventListener, rem = EventTarget.prototype.removeEventListener;
  const seen = new WeakMap();
  EventTarget.prototype.addEventListener = function (type, fn, o) { const k = key(this, type); if (k && fn) { let s = seen.get(fn); if (!s) seen.set(fn, s = new Set()); const kk = k + (typeof o === 'boolean' ? o : !!o?.capture); if (!s.has(kk)) { s.add(kk); R.listeners.set(k, (R.listeners.get(k) || 0) + 1); } } return add.call(this, type, fn, o); };
  EventTarget.prototype.removeEventListener = function (type, fn, o) { const k = key(this, type); if (k && fn) { const s = seen.get(fn), kk = k + (typeof o === 'boolean' ? o : !!o?.capture); if (s?.has(kk)) { s.delete(kk); R.listeners.set(k, (R.listeners.get(k) || 1) - 1); } } return rem.call(this, type, fn, o); };
  const si = window.setInterval, ci = window.clearInterval;
  window.setInterval = function (fn, ms, ...a) { const id = si.call(window, fn, ms, ...a); R.intervals.set(id, { ms, screen: document.querySelector('.screen.on')?.id || null }); return id; };
  window.clearInterval = function (id) { R.intervals.delete(id); return ci.call(window, id); };
  R.rafBy = new Map(); const raf = window.requestAnimationFrame; window.requestAnimationFrame = function (cb) { R.raf++; const k = (cb && (cb.name || String(cb).replace(/\s+/g, ' ').slice(0, 70))) || '?'; R.rafBy.set(k, (R.rafBy.get(k) || 0) + 1); return raf.call(window, cb); };
  for (const n of ['AudioContext', 'webkitAudioContext']) { const A = window[n]; if (!A) continue; window[n] = class extends A { constructor(...a) { super(...a); R.audio.push({ ctx: this, screen: document.querySelector('.screen.on')?.id || null }); } }; }
  const gc = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (t, ...a) { const c = gc.call(this, t, ...a); if (c && /webgl/.test(t) && !R.gl.some(g => g.ctx === c)) R.gl.push({ ctx: c, canvas: this, screen: document.querySelector('.screen.on')?.id || null }); return c; };
  const md = navigator.mediaDevices; if (md?.getUserMedia) { const g = md.getUserMedia.bind(md); md.getUserMedia = async c => { const s = await g(c); R.streams.push({ s, at: performance.now() }); return s; }; }
  try { new PerformanceObserver(l => { for (const e of l.getEntries()) R.lt.push([e.startTime, e.duration]); }).observe({ type: 'longtask', buffered: true }); } catch {}
};

// ---------- In-page collector: every visible control, measured ----------
// Runs in the page. Returns { controls: [...], screen: {...} }. Assigns data-uxa ids to controls for the keyboard pass.
const COLLECT = async ({ scope, route, frames }) => {
  const SEL = 'button, a[href], input:not([type=hidden]), select, textarea, summary, [role=button], [role=tab], [role=link], [role=switch], [role=checkbox], [role=radio], [role=menuitem], [contenteditable=""], [contenteditable=true], [tabindex]:not([tabindex="-1"])';
  const root = scope ? document.querySelector(scope) : document;
  const raf = () => new Promise(r => requestAnimationFrame(() => r()));
  const vis = el => { if (!el.isConnected || el.closest('[hidden], [inert]')) return false; if (el.checkVisibility && !el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const txt = el => (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim();
  const nameOf = el => {
    const lb = el.getAttribute('aria-labelledby'); if (lb) { const t = lb.split(/\s+/).map(id => document.getElementById(id)).filter(Boolean).map(txt).join(' ').trim(); if (t) return { name: t, src: 'aria-labelledby' }; }
    const al = (el.getAttribute('aria-label') || '').trim(); if (al) return { name: al, src: 'aria-label' };
    if (/^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName)) {
      if (el.type === 'button' || el.type === 'submit') { if (el.value) return { name: el.value, src: 'value' }; }
      const l = [...(el.labels || [])].map(x => { const c = x.cloneNode(true); c.querySelectorAll('input,select,textarea').forEach(n => n.remove()); return txt(c); }).join(' ').trim(); if (l) return { name: l, src: 'label' };
      if (el.title) return { name: el.title, src: 'title' }; if (el.placeholder) return { name: el.placeholder, src: 'placeholder' }; return { name: '', src: '' };
    }
    const c = el.cloneNode(true); c.querySelectorAll('[aria-hidden=true]').forEach(n => n.remove()); c.querySelectorAll('img[alt]').forEach(n => n.replaceWith(n.alt)); c.querySelectorAll('svg title').forEach(n => n.replaceWith(n.textContent));
    const t = (c.textContent || '').replace(/\s+/g, ' ').trim(); if (t) return { name: t, src: 'text' };
    if (el.title) return { name: el.title, src: 'title' }; return { name: '', src: '' };
  };
  const dataAttrs = el => { const o = {}; for (const a of el.attributes) if (a.name.startsWith('data-') && !/^data-(t|uxa|to)$/.test(a.name)) o[a.name] = a.value; return o; };
  const desc = n => { if (!n || n.nodeType !== 1) return String(n); const id = n.id ? '#' + n.id : ''; const cl = typeof n.className === 'string' && n.className.trim() ? '.' + n.className.trim().split(/\s+/).slice(0, 2).join('.') : ''; return n.tagName.toLowerCase() + id + cl; };
  const anchor = el => { let a = el.parentElement; while (a && !a.id) a = a.parentElement; return a; };
  const cssEsc = s => (window.CSS && CSS.escape) ? CSS.escape(s) : s;
  const stable = el => {
    if (el.id && document.querySelectorAll('#' + cssEsc(el.id)).length === 1) return '#' + el.id;
    const d = dataAttrs(el), keys = Object.keys(d);
    const a = anchor(el), base = a ? '#' + a.id + ' ' : '';
    for (const k of keys) { const s = `${base}${el.tagName.toLowerCase()}[${k}="${cssEsc(d[k])}"]`; try { if (document.querySelectorAll(s).length === 1) return s; } catch {} }
    // structural path from the nearest id
    const parts = []; let n = el;
    while (n && n !== a && n.parentElement) { const p = n.parentElement; const same = [...p.children].filter(x => x.tagName === n.tagName); parts.unshift(n.tagName.toLowerCase() + (same.length > 1 ? `:nth-of-type(${same.indexOf(n) + 1})` : '')); n = p; }
    return base + parts.join(' > ');
  };
  const group = el => { const a = anchor(el); return `${a ? '#' + a.id : ''}>${el.tagName.toLowerCase()}.${(typeof el.className === 'string' ? el.className : '').trim().split(/\s+/).sort().join('.')}[${Object.keys(dataAttrs(el)).sort().join(',')}]`; };
  const owner = el => { const s = el.closest('section.screen'); if (s) return s.id; for (const id of ['welcome', 'setup', 'live', 'summary']) if (el.closest('#' + id)) return id; if (el.closest('.sheet-wrap, .sheet, dialog')) return 'sheet:' + (el.closest('[id]')?.id || ''); if (el.closest('.tabs, header, .topbar, #chatFab, .chat-fab')) return 'chrome'; const cs = el.closest('main section[id], section[id]'); return cs ? cs.id : 'page'; };
  const els = [...root.querySelectorAll(SEL)].filter(el => !(el.tagName === 'LABEL'));
  const out = []; let i = 0, rerendered = 0;
  const lab = el => (el.labels && el.labels[0] && el.labels[0].contains(el)) ? el.labels[0] : null;
  for (const el of els) {
    if (!vis(el)) continue;
    const id = 'u' + (++i); el.setAttribute('data-uxa', id);
    el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
    for (let f = 0; f < frames; f++) await raf();
    // a screen that redraws itself while it is measured (food and training calendars) leaves detached nodes: not a control
    if (!el.isConnected || !el.getClientRects().length) { el.removeAttribute('data-uxa'); rerendered++; continue; }
    const r = el.getBoundingClientRect(), W = innerWidth, H = innerHeight;
    // an inline link that wraps has several boxes; its bounding box centre can fall between them, so test the largest box
    const rs = [...el.getClientRects()], big = rs.length > 1 ? rs.reduce((a, b) => a.width * a.height >= b.width * b.height ? a : b) : r;
    const L = lab(el), hr = L ? L.getBoundingClientRect() : big; // a wrapping label is part of the hit area
    const hitOk = h => !!h && (el.contains(h) || h === L || (L && L.contains(h)) || (el.tagName === 'SUMMARY' && h === el.parentElement));
    const ix = Math.max(2, hr.width * 0.2), iy = Math.max(2, hr.height * 0.2);
    const pts = [[hr.left + hr.width / 2, hr.top + hr.height / 2], [hr.left + ix, hr.top + iy], [hr.right - ix, hr.top + iy], [hr.left + ix, hr.bottom - iy], [hr.right - ix, hr.bottom - iy]];
    const hits = pts.map(([x, y]) => { if (x < 0 || y < 0 || x >= W || y >= H) return { ok: false, by: 'offscreen' }; const h = document.elementFromPoint(x, y); return hitOk(h) ? { ok: true } : { ok: false, by: desc(h), fixed: (() => { for (let n = h; n && n.nodeType === 1; n = n.parentElement) { const p = getComputedStyle(n).position; if (p === 'fixed' || p === 'sticky') return desc(n); } return null; })() }; });
    const cs = getComputedStyle(el);
    const clipped = (cs.overflow !== 'visible' || cs.textOverflow === 'ellipsis') && (el.scrollWidth > el.clientWidth + 1) && el.clientWidth > 0 && !/^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName);
    const nm = nameOf(el), d = dataAttrs(el);
    out.push({ uxa: id, route: owner(el), tag: el.tagName.toLowerCase(), type: el.type || '', id: el.id || '', cls: typeof el.className === 'string' ? el.className.trim() : '', name: nm.name.slice(0, 120), nameSrc: nm.src, text: txt(el).slice(0, 80),
      data: d, to: el.dataset.to || null, selector: stable(el), group: group(el), enabled: !(el.disabled || el.getAttribute('aria-disabled') === 'true'),
      rect: [Math.round(hr.left), Math.round(hr.top + scrollY), Math.round(hr.width), Math.round(hr.height)], vpRect: [Math.round(hr.left), Math.round(hr.top), Math.round(hr.width), Math.round(hr.height)],
      centre: hits[0], corners: hits.slice(1), offX: r.right > W + 1 || r.left < -1, clipped,
      ariaCurrent: el.getAttribute('aria-current'), ariaPressed: el.getAttribute('aria-pressed'), ariaExpanded: el.getAttribute('aria-expanded'),
      style: { outline: cs.outlineStyle + ' ' + cs.outlineWidth, shadow: cs.boxShadow, bg: cs.backgroundColor, border: cs.borderColor } });
  }
  // spacing exception (WCAG 2.5.8): an undersized target passes when a 24 px circle on its centre touches no other target
  for (const c of out) { const [x, y, w, h] = c.vpRect; c.small44 = w < 44 || h < 44; c.small24 = w < 24 || h < 24; }
  for (const c of out) if (c.small24) { const cx = c.rect[0] + c.rect[2] / 2, cy = c.rect[1] + c.rect[3] / 2; c.spaced = !out.some(o => o !== c && (() => { const nx = Math.max(o.rect[0], Math.min(cx, o.rect[0] + o.rect[2])), ny = Math.max(o.rect[1], Math.min(cy, o.rect[1] + o.rect[3])); return Math.hypot(nx - cx, ny - cy) < 12; })()); }
  scrollTo(0, 0);
  const se = document.scrollingElement;
  return { controls: out, screen: { route, rerendered, hScroll: se.scrollWidth > innerWidth + 1, height: se.scrollHeight, canvases: [...root.querySelectorAll('canvas')].filter(vis).length, rootFont: getComputedStyle(document.documentElement).fontSize,
    tabsOn: [...document.querySelectorAll('.tabs button.on')].map(b => b.dataset.tab), ariaCurrentPage: [...document.querySelectorAll('[aria-current="page"]')].map(desc) } };
};

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const { buildRouteGraph } = await import(path.join(ROOT, 'tools/ux-audit/route-graph.mjs'));
  const { parseControls } = await import(path.join(ROOT, 'tools/ux-audit/inventory.mjs'));
  const graph = buildRouteGraph();
  const SCREENS = QUICK ? ['today', 'train', 'food', 'longevity', 'brain', 'skinroutine', 'braincheck', 'progress'] : graph.screens;
  const configs = QUICK ? CONFIGS.filter(c => ['375x667', '390x844'].includes(c.name)) : CONFIGS;
  const chromium = BROWSER === 'chromium';
  const browser = await launch({ chromiumArgs: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required', '--enable-unsafe-swiftshader'] });
  const remote = []; const serve = serveFactory(remote);
  const newCtx = async (cfg, storageState) => {
    const c = await browser.newContext({ viewport: { width: cfg.w, height: cfg.h }, serviceWorkers: 'block', timezoneId: 'Asia/Dubai', locale: 'en-GB', ...(cfg.phone && BROWSER !== 'firefox' ? { isMobile: true, hasTouch: true } : {}), ...(storageState ? { storageState } : {}) });
    await c.route('**/*', serve);
    await fixClock(c, undefined, { dateOnly: true });
    if (chromium) await c.grantPermissions(['camera', 'microphone'], { origin: 'https://shred.local' }).catch(() => {});
    if (cfg.text) await c.addInitScript(s => { const st = () => { const e = document.createElement('style'); e.textContent = `html{font-size:${s * 100}% !important}`; document.documentElement.appendChild(e); }; if (document.documentElement) st(); else document.addEventListener('DOMContentLoaded', st); }, cfg.text);
    return c;
  };
  const errors = []; // { config, route, kind, text }
  const watch = (p, cfg, where) => { p.on('pageerror', e => errors.push({ config: cfg.name, route: where(), kind: 'pageerror', text: e.message.slice(0, 300) })); p.on('console', m => { if (m.type() === 'error') errors.push({ config: cfg.name, route: where(), kind: 'console', text: m.text().slice(0, 300) }); }); p.on('dialog', d => d.dismiss().catch(() => {})); };

  // ---------- Fixtures: made by the real sign-up, saved as storage state ----------
  log(`browser ${BROWSER} ${browser.version()}; out ${OUT}`);
  const fixtures = {};
  {
    const cfg = { name: 'fixture', w: 390, h: 844, phone: true }; const c = await newCtx(cfg); const p = await c.newPage(); watch(p, cfg, () => 'signup');
    await p.goto('https://shred.local/'); await p.waitForSelector('#obMake', { timeout: 60000 });
    await signUp(p, { route: 'physical', name: 'Test', gender: 'woman', age: 32, tap: cfg.phone ? 'tap' : 'click' });
    await p.waitForFunction(() => window.__shred && document.querySelector('#today.on') && localStorage.getItem('shred_qk_v1'), null, { timeout: 20000 });
    await p.waitForTimeout(800);
    fixtures.new = await c.storageState();
    // active: three weeks of training and mood history on top (synthetic)
    await p.goto('https://shred.local/__blank__');
    await p.evaluate(() => { const S = JSON.parse(localStorage.getItem('shred_qk_v1')); const D = 864e5, now = Date.now();
      if (S.program) { S.program.start = now - 21 * D; S.program.blockStart = now - 21 * D; S.program.log = [0, 2, 4, 7, 9, 11, 14, 16].map((k, i) => ({ day: i % 4, at: now - (21 - k) * D })); }
      S.moodLog = [1, 2, 3, 5, 6, 8, 9, 12].map(k => { const d = new Date(now - k * D); return { day: d.toISOString().slice(0, 10), at: +d, mood: 2 + (k % 4), energy: 1 + (k % 3) }; });
      localStorage.setItem('shred_qk_v1', JSON.stringify(S)); });
    fixtures.active = await c.storageState();
    await c.close();
    log('fixtures ready');
  }

  const results = { meta: { browser: BROWSER, version: browser.version(), started: new Date(T0).toISOString(), root: ROOT, quick: QUICK, testDate: process.env.SHRED_TEST_DATE || '2026-12-16T14:00:00+04:00 (tests/browser.cjs)' }, observations: [], screens: [], taps: [], keyboard: [], coach: [], errors, remote };
  const obsCtx = { config: null, route: null }; remote.ctx = () => `${obsCtx.config}/${obsCtx.route}`;

  if (PHASES.includes('coverage')) {
    results.meta.notRun = [];
    const tapped = new Set(); // a control already tapped in an earlier config is not tapped again (state variants add new ones)
    for (const cfg of configs) {
      if (Date.now() - T0 > BUDGET_MS) { results.meta.notRun.push(cfg.name); log(`skip ${cfg.name}: time budget`); continue; }
      const role = ROLE[cfg.fixture || 'new'];
      obsCtx.config = cfg.name;
      // first run: Welcome (fresh install, no storage)
      if (!cfg.fixture) {
        const c = await newCtx(cfg); const p = await c.newPage(); obsCtx.route = 'welcome'; watch(p, cfg, () => 'welcome');
        await p.goto('https://shred.local/'); await p.waitForSelector('#obMake', { timeout: 60000 }).catch(() => {}); await p.waitForTimeout(400);
        const r = await p.evaluate(COLLECT, { scope: '#welcome', route: 'welcome', frames: 1 }).catch(e => ({ error: e.message }));
        if (r.error) results.screens.push({ app: 'client', role: 'first-run', config: cfg.name, route: 'welcome', error: r.error });
        else { results.screens.push({ app: 'client', role: 'first-run', config: cfg.name, route: 'welcome', state: 'first-run', ...r.screen, count: r.controls.length }); for (const o of r.controls) results.observations.push({ app: 'client', role: 'first-run', config: cfg.name, state: 'first-run', ...o, route: 'welcome' }); }
        await c.close();
      }
      const c = await newCtx(cfg, fixtures[cfg.fixture || 'new']); const p = await c.newPage(); watch(p, cfg, () => obsCtx.route);
      obsCtx.route = 'boot';
      await p.goto('https://shred.local/'); await p.waitForFunction(() => window.__shred && document.querySelector('#today.on'), null, { timeout: 60000 });
      await p.waitForTimeout(700);
      const home = async () => { await p.evaluate(() => __shred.tab('today')); await p.waitForTimeout(150); };
      for (const id of SCREENS) {
        obsCtx.route = id;
        try {
          // 20 Dec 2026: a section marked data-proto="<switch>" is a prototype screen the router shows only with that switch
          // on (e.g. #hearing, listeningPractice, off for clients). Switch it on for this visit, so the screen is checked
          // rather than reported unreachable; it is switched back off straight after. Gated screens are listed as such.
          const gate = await p.evaluate(id => document.getElementById(id)?.dataset.proto || null, id);
          if (gate) await p.evaluate(f => { const k = 'shred_proto_flags_v1', s = JSON.parse(localStorage.getItem(k) || '{}'); s[f] = true; localStorage.setItem(k, JSON.stringify(s)); }, gate);
          await p.evaluate(id => { document.querySelectorAll('.sheet-wrap:not([hidden]), #setup:not([hidden])').forEach(s => { s.hidden = true; }); __shred.tab(id); }, id);
          await settled(p, `#${id}`, { quietMs: 250, timeout: 1500 }).catch(() => {});
          const on = await p.evaluate(() => document.querySelector('.screen.on')?.id);
          const ungate = () => gate && p.evaluate(f => { const k = 'shred_proto_flags_v1', s = JSON.parse(localStorage.getItem(k) || '{}'); delete s[f]; localStorage.setItem(k, JSON.stringify(s)); }, gate);
          if (on !== id) { await ungate(); results.screens.push({ app: 'client', role, config: cfg.name, route: id, landed: on, unreachable: true }); continue; }
          const r = await p.evaluate(COLLECT, { scope: null, route: id, frames: cfg.frames || (id === 'food' ? 1 : 0) });
          results.screens.push({ app: 'client', role, config: cfg.name, route: id, state: role, ...r.screen, count: r.controls.length, ...(gate ? { gate } : {}) });
          for (const o of r.controls) results.observations.push({ app: 'client', role, config: cfg.name, state: role, screenRoute: id, ...o });
          // keyboard: real Tab presses from the top of the screen
          if (cfg.keyboard) {
            await p.evaluate(() => { document.activeElement?.blur?.(); scrollTo(0, 0); });
            const seen = new Set(); const n = Math.min(r.controls.length + 6, 60);
            for (let k = 0; k < n; k++) {
              await p.keyboard.press('Tab');
              const f = await p.evaluate(async () => { await new Promise(r => requestAnimationFrame(() => r())); const el = document.activeElement; if (!el || el === document.body) return null; const id = el.getAttribute('data-uxa'); const r = el.getBoundingClientRect(); const cs = getComputedStyle(el);
                const h = document.elementFromPoint(Math.min(innerWidth - 1, Math.max(0, r.left + r.width / 2)), Math.min(innerHeight - 1, Math.max(0, r.top + r.height / 2)));
                return { uxa: id, tag: el.tagName.toLowerCase(), inView: r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth, covered: !(h && (el.contains(h) || h.contains(el) || (el.labels && [...el.labels].some(l => l.contains(h))))),
                  coveredBy: (() => { if (!h) return null; for (let n = h; n && n.nodeType === 1; n = n.parentElement) { const p = getComputedStyle(n).position; if (p === 'fixed' || p === 'sticky') return (n.id ? '#' + n.id : n.tagName.toLowerCase() + (typeof n.className === 'string' && n.className ? '.' + n.className.trim().split(/\s+/)[0] : '')) + ' (' + p + ')'; } return null; })(),
                  style: { outline: cs.outlineStyle + ' ' + cs.outlineWidth, shadow: cs.boxShadow, bg: cs.backgroundColor, border: cs.borderColor }, screen: document.querySelector('.screen.on')?.id }; });
              if (!f) continue; if (f.screen !== id) { await p.evaluate(id => __shred.tab(id), id); break; }
              if (f.uxa && seen.has(f.uxa)) break; if (f.uxa) seen.add(f.uxa);
              results.keyboard.push({ config: cfg.name, role, route: id, ...f });
            }
          }
          // real taps on navigation controls (safe only), then Back
          if (cfg.tap) {
            const navs = r.controls.filter(o => o.route === id && o.enabled && (o.data['data-go'] != null || o.data['data-tab'] != null || o.data['data-tabgo'] != null || o.data['data-back'] != null || o.data['data-home'] != null) && o.data['data-go'] !== 'calm-now');
            const groups = new Map(); for (const o of navs) (groups.get(o.group) || groups.set(o.group, []).get(o.group)).push(o);
            const pick = []; for (const [, l] of groups) { const idx = [...new Set([0, Math.floor((l.length - 1) / 2), l.length - 1])]; for (const k of idx) pick.push({ ...l[k], groupSize: l.length, groupPos: k === 0 ? 'first' : k === l.length - 1 ? 'last' : 'middle' }); }
            for (const o of pick) {
              if (tapped.has(`${id}|${o.selector}`)) continue; tapped.add(`${id}|${o.selector}`);
              const exp = (() => { const a = o.data; const canon = t => t === 'calm-now' ? 'calm' : graph.aliases[t] || t; const ok = t => graph.screens.includes(canon(t)) ? canon(t) : 'today';
                if (a['data-go'] != null) return { kind: 'data-go', to: ok(a['data-go']) }; if (a['data-tab'] != null) return { kind: 'tab', to: ok(a['data-tab']) }; if (a['data-tabgo'] != null) return { kind: 'data-tabgo', to: ok(a['data-tabgo']) };
                if (a['data-back'] != null) return { kind: 'back', to: ok(o.to || a['data-back'] || 'today') }; return { kind: 'data-home', to: 'today' }; })();
              const rec = { config: cfg.name, role, origin: id, selector: o.selector, name: o.name, group: o.group, groupSize: o.groupSize, groupPos: o.groupPos, expected: exp.to, kind: exp.kind };
              try {
                // re-enter the origin as a person would have it: on screen, the control scrolled into view
                await p.evaluate(id => { if (document.querySelector('.screen.on')?.id !== id) __shred.tab(id); }, id); await p.waitForTimeout(120);
                const pos = await p.evaluate(sel => { const el = document.querySelector(sel); if (!el || el.closest('[hidden]')) return null; el.scrollIntoView({ block: 'center', behavior: 'instant' }); const r = el.getBoundingClientRect(); const x = r.left + r.width / 2, y = r.top + r.height / 2; const h = document.elementFromPoint(x, y); return { x, y, ok: !!h && (el.contains(h)), by: h ? h.tagName.toLowerCase() + (h.id ? '#' + h.id : '') : null, scrollY, label: (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60), to: el.dataset.to || null }; }, o.selector);
                if (!pos) { rec.result = 'blocked'; rec.why = 'control not present when re-entering the screen'; results.taps.push(rec); continue; }
                if (!pos.ok) { rec.result = 'blocked'; rec.why = `centre covered by ${pos.by}; no force tap`; results.taps.push(rec); continue; }
                if (exp.kind === 'back' && pos.to) rec.expected = graph.screens.includes(pos.to) ? pos.to : 'today';
                const y0 = pos.scrollY;
                if (cfg.phone) await p.touchscreen.tap(pos.x, pos.y); else await p.mouse.click(pos.x, pos.y);
                await p.waitForFunction(id => document.querySelector('.screen.on')?.id !== id, id, { timeout: 900 }).catch(() => {});
                await p.waitForTimeout(250);
                const land = await p.evaluate(() => ({ on: document.querySelector('.screen.on')?.id, sheet: !!document.querySelector('.sheet-wrap:not([hidden])'), tabsOn: [...document.querySelectorAll('.tabs button.on')].map(b => b.dataset.tab), ariaCurrent: [...document.querySelectorAll('.tabs [aria-current="page"], #meBtn[aria-current="page"]')].map(b => b.dataset.tab), back: (() => { const b = document.querySelector('.screen.on > .back'); return b && !b.hidden && b.offsetParent ? { label: b.textContent.replace(/\s+/g, ' ').trim(), to: b.dataset.to || b.dataset.back || b.dataset.tabgo || null } : null; })(), url: location.href }));
                rec.actual = land.on; rec.tabsOn = land.tabsOn; rec.ariaCurrent = land.ariaCurrent; rec.backOnArrival = land.back;
                rec.hubExpected = graph.hubs[land.on] || null;
                if (land.on === id && exp.to !== id) rec.result = land.sheet ? 'opened-sheet' : 'no-change';
                else rec.result = land.on === rec.expected ? 'pass' : 'wrong-destination';
                if (exp.kind === 'back' && rec.result === 'pass') { // the label must name where Back goes
                  const want = { today: 'Home', train: 'Training', food: 'Nutrition', longevity: 'Longevity', brain: 'Mind', progress: 'Me', cycle: 'Cycle' }[rec.expected];
                  const said = pos.label.replace(/^‹\s*/, '').trim();
                  rec.backLabel = said; rec.backLabelOk = want ? said === want : !['Home', 'Training', 'Nutrition', 'Longevity', 'Mind', 'Me'].includes(said);
                }
                // round trip: the destination's Back should return to where the tap was made, with the scroll kept
                if (exp.kind !== 'back' && exp.kind !== 'tab' && land.on !== id && land.back) {
                  // let any scroll the tap started (data-scrollto is smooth) come to rest first: the Back button moves with it
                  const rest = () => p.waitForFunction(() => new Promise(r => { const y = scrollY; setTimeout(() => r(scrollY === y), 150); }), null, { timeout: 3000, polling: 50 }).catch(() => {});
                  const where = () => p.evaluate(() => { const b = document.querySelector('.screen.on > .back'); if (!b || b.hidden) return { ok: false }; const r = b.getBoundingClientRect(); const h = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return { x: r.left + r.width / 2, y: r.top + r.height / 2, ok: !!h && b.contains(h) }; });
                  await rest(); let bpos = await where();
                  if (bpos.ok) {
                    const tapBack = async () => { if (cfg.phone) await p.touchscreen.tap(bpos.x, bpos.y); else await p.mouse.click(bpos.x, bpos.y); await p.waitForTimeout(600); return p.evaluate(() => ({ on: document.querySelector('.screen.on')?.id, y: scrollY })); };
                    let back = await tapBack(), taps = 1;
                    if (back.on === land.on) { await rest(); bpos = await where(); if (bpos.ok) { back = await tapBack(); taps = 2; } } // one retry tells a dead button from a missed tap
                    rec.roundTrip = { backLabel: land.back.label, returnedTo: back.on, taps, ok: back.on === id, scrollBefore: Math.round(y0), scrollAfter: Math.round(back.y), scrollOk: Math.abs(back.y - y0) <= 8 || y0 < 8 };
                  } else rec.roundTrip = { blocked: 'Back covered' };
                }
              } catch (e) { rec.result = 'blocked'; rec.why = e.message.split('\n')[0].slice(0, 160); }
              results.taps.push(rec);
              await p.evaluate(() => document.querySelectorAll('.sheet-wrap:not([hidden])').forEach(s => { s.hidden = true; })).catch(() => {});
            }
            await p.evaluate(id => __shred.tab(id), id).catch(() => {});
          }
          // A gated screen leaves itself as the 'previous screen' for the next one's Back; with the switch off again that
          // Back would go where a client can never have been. Start the next screen from Home instead (20 Dec 2026).
          if (gate) { await ungate(); await p.evaluate(() => __shred.tab('today')).catch(() => {}); }
        } catch (e) { results.screens.push({ app: 'client', role, config: cfg.name, route: id, error: e.message.split('\n')[0].slice(0, 200) }); }
      }
      // chrome taps once per config with taps: the five tabs, Me and Talk to Muhammad from Home
      if (cfg.tap && !cfg.fixture) {
        await home(); obsCtx.route = 'chrome';
        for (const sel of ['.tabs [data-tab=train]', '.tabs [data-tab=food]', '.tabs [data-tab=longevity]', '.tabs [data-tab=brain]', '.tabs [data-tab=today]', '#meBtn', '#talkBtn']) {
          const rec = { config: cfg.name, role, origin: 'today', selector: sel, kind: sel.startsWith('.tabs') ? 'tab' : 'chrome', expected: sel.startsWith('.tabs') ? sel.match(/=(\w+)/)[1] : sel === '#meBtn' ? 'progress' : 'talk' };
          try {
            if (sel !== '.tabs [data-tab=today]') await home(); else await p.evaluate(() => __shred.tab('train'));
            const pos = await p.evaluate(sel => { const el = document.querySelector(sel); if (!el || !el.offsetParent) return null; const r = el.getBoundingClientRect(); const x = r.left + r.width / 2, y = r.top + r.height / 2; const h = document.elementFromPoint(x, y); return { x, y, ok: !!h && el.contains(h), by: h?.tagName }; }, sel);
            if (!pos) { rec.result = 'blocked'; rec.why = 'not visible'; } else if (!pos.ok) { rec.result = 'blocked'; rec.why = 'covered by ' + pos.by; }
            else { if (cfg.phone) await p.touchscreen.tap(pos.x, pos.y); else await p.mouse.click(pos.x, pos.y); await p.waitForTimeout(400);
              const land = await p.evaluate(() => ({ on: document.querySelector('.screen.on')?.id, tabsOn: [...document.querySelectorAll('.tabs button.on')].map(b => b.dataset.tab), ariaCurrent: [...document.querySelectorAll('.tabs [aria-current="page"], #meBtn[aria-current="page"]')].map(b => b.dataset.tab) }));
              Object.assign(rec, { actual: land.on, tabsOn: land.tabsOn, ariaCurrent: land.ariaCurrent, result: land.on === rec.expected ? 'pass' : 'wrong-destination' }); }
          } catch (e) { rec.result = 'blocked'; rec.why = e.message.split('\n')[0]; }
          results.taps.push(rec);
        }
      }
      await c.close();
      log(`client ${cfg.name}: ${results.observations.filter(o => o.config === cfg.name).length} control observations, ${results.taps.filter(t => t.config === cfg.name).length} taps, ${results.keyboard.filter(k => k.config === cfg.name).length} focus stops`);
    }
    // ---------- Coach page (demo mode, sample clients) ----------
    for (const cfg of configs.filter(c => !c.fixture && !c.text)) {
      obsCtx.config = cfg.name; obsCtx.route = 'coach';
      const c = await newCtx(cfg); const p = await c.newPage(); watch(p, cfg, () => 'coach');
      try {
        await p.goto('https://shred.local/coach.html'); await p.waitForTimeout(1500);
        const r = await p.evaluate(COLLECT, { scope: null, route: 'coach', frames: 0 });
        const secs = await p.evaluate(() => [...document.querySelectorAll('main section[id]')].map(s => ({ id: s.id, shown: !s.closest('[hidden]') && s.getBoundingClientRect().height > 0 })));
        results.screens.push({ app: 'coach', role: 'coach-demo', config: cfg.name, route: 'coach', ...r.screen, count: r.controls.length, sections: secs });
        for (const o of r.controls) results.observations.push({ app: 'coach', role: 'coach-demo', config: cfg.name, state: 'demo', screenRoute: 'coach', ...o, route: 'coach:' + o.route });
        if (cfg.tap) for (const a of r.controls.filter(o => o.tag === 'a' && /^#/.test(o.data.href || '') || (o.tag === 'a' && o.selector.includes('cdNav')))) {
          const rec = { config: cfg.name, role: 'coach-demo', origin: 'coach', selector: a.selector, name: a.name, kind: 'anchor' };
          const pos = await p.evaluate(sel => { const el = document.querySelector(sel); el.scrollIntoView({ block: 'center', behavior: 'instant' }); const r = el.getBoundingClientRect(); const x = r.left + r.width / 2, y = r.top + r.height / 2; const h = document.elementFromPoint(x, y); return { x, y, ok: !!h && el.contains(h), by: h?.tagName, href: el.getAttribute('href') }; }, a.selector);
          rec.expected = pos.href;
          if (!pos.ok) { rec.result = 'blocked'; rec.why = 'covered by ' + pos.by; results.taps.push(rec); continue; }
          if (cfg.phone) await p.touchscreen.tap(pos.x, pos.y); else await p.mouse.click(pos.x, pos.y); await p.waitForTimeout(500);
          const got = await p.evaluate(h => { const t = document.querySelector(h); if (!t) return { exists: false }; const r = t.getBoundingClientRect(); return { exists: true, shown: !t.closest('[hidden]'), top: Math.round(r.top), inView: r.top < innerHeight && r.bottom > 0, hash: location.hash }; }, pos.href);
          rec.actual = got; rec.result = got.exists && got.shown && got.inView ? 'pass' : got.exists && !got.shown ? 'target-hidden' : 'wrong-destination';
          results.taps.push(rec);
        }
      } catch (e) { results.screens.push({ app: 'coach', role: 'coach-demo', config: cfg.name, route: 'coach', error: e.message.split('\n')[0] }); }
      await c.close();
    }
    log('coverage phase done');
  }

  // ---------- Performance ----------
  let perf = null;
  if (PHASES.includes('perf')) perf = await perfPhase({ browser, newCtx, fixtures, chromium, SCREENS, graph });
  await browser.close();

  // ---------- Ledger ----------
  const client = parseControls(path.join(ROOT, 'index.html'), 'client'), coach = parseControls(path.join(ROOT, 'coach.html'), 'coach');
  writeLedger({ results, graph, staticControls: [...client.controls, ...coach.controls], staticSections: [...client.sections, ...coach.sections], configs, perf });
  log(`done; wrote ${OUT}`);
}

// ---------- Performance phase ----------
async function perfPhase({ browser, newCtx, fixtures, chromium, SCREENS, graph }) {
  const N = 5, cfg = { name: 'perf 390x844', w: 390, h: 844, phone: true };
  const P = { runs: N, viewport: '390x844 phone', fixture: 'client-new', notes: [] };
  const stats = a => { const s = [...a].filter(Number.isFinite).sort((x, y) => x - y); if (!s.length) return null; const med = s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2; return { n: s.length, median: Math.round(med), worst: Math.round(s.at(-1)), best: Math.round(s[0]) }; };
  // cold start: a new context each run (empty memory cache), app files served from disk (no network time)
  const cold = { dcl: [], ready: [], interactive: [], longTasks: [] };
  for (let i = 0; i < N; i++) {
    const c = await newCtx(cfg, fixtures.new); await c.addInitScript(INSTRUMENT); const p = await c.newPage();
    await p.goto('https://shred.local/'); await p.waitForFunction(() => window.__shred && document.querySelector('#today.on'), null, { timeout: 60000 });
    const ready = await p.evaluate(() => performance.now());
    await p.waitForFunction(() => { const lt = window.__uxa.lt; const end = lt.length ? Math.max(...lt.map(([s, d]) => s + d)) : 0; return performance.now() - Math.max(end, window.__uxaReady || 0) > 500; }, null, { timeout: 15000, polling: 100 }).catch(() => {});
    const m = await p.evaluate(r => { const nav = performance.getEntriesByType('navigation')[0]; const lt = window.__uxa.lt; const end = lt.length ? Math.max(...lt.map(([s, d]) => s + d)) : 0; return { dcl: nav?.domContentLoadedEventEnd, ready: r, interactive: Math.max(r, end), longTasks: lt.length, longTaskMs: Math.round(lt.reduce((a, [, d]) => a + d, 0)) }; }, ready);
    cold.dcl.push(m.dcl); cold.ready.push(m.ready); cold.interactive.push(m.interactive); cold.longTasks.push(m.longTaskMs);
    await c.close();
  }
  P.coldStart = { domContentLoaded: stats(cold.dcl), homeShown: stats(cold.ready), interactive: stats(cold.interactive), longTaskMsTotal: stats(cold.longTasks),
    definition: 'interactive = Home on screen and window.__shred ready, then the end of the last long task (≥50 ms) once 500 ms pass with none' };
  log('perf: cold start');
  // warm tab switches
  {
    const c = await newCtx(cfg, fixtures.new); await c.addInitScript(INSTRUMENT); const p = await c.newPage();
    await p.goto('https://shred.local/'); await p.waitForFunction(() => window.__shred && document.querySelector('#today.on'), null, { timeout: 60000 }); await p.waitForTimeout(1500);
    const tabs = ['train', 'food', 'longevity', 'brain', 'today'];
    for (const t of tabs) { await p.click(`.tabs [data-tab=${t}]`); await p.waitForTimeout(600); } // warm-up: every module loaded once
    const sw = Object.fromEntries(tabs.map(t => [t, { handler: [], frame: [], settled: [] }]));
    for (let i = 0; i < N; i++) for (const t of tabs) {
      await p.evaluate(t => __shred.tab(t === 'today' ? 'train' : 'today'), t); await p.waitForTimeout(400);
      const m = await p.evaluate(t => new Promise(res => { const b = document.querySelector(`.tabs [data-tab=${t}]`), scr = document.getElementById(t);
        const t0 = performance.now(); b.click(); const t1 = performance.now();
        requestAnimationFrame(() => requestAnimationFrame(() => { const t2 = performance.now(); let last = performance.now(); const obs = new MutationObserver(() => { last = performance.now(); }); obs.observe(scr, { subtree: true, childList: true, attributes: true, characterData: true });
          const end = () => { obs.disconnect(); res({ handler: t1 - t0, frame: t2 - t0, settled: Math.max(t2, last) - t0 }); };
          const tick = () => performance.now() - last > 300 || performance.now() - t0 > 4000 ? end() : setTimeout(tick, 50); setTimeout(tick, 50); })); }), t);
      sw[t].handler.push(m.handler); sw[t].frame.push(m.frame); sw[t].settled.push(m.settled);
    }
    P.tabSwitch = Object.fromEntries(Object.entries(sw).map(([t, v]) => [t, { handler: stats(v.handler), firstFrame: stats(v.frame), settled: stats(v.settled) }]));
    P.tabSwitch.definition = 'tap handler = the synchronous click handler; first frame = two animation frames after the tap; settled = last change in the screen before 300 ms of quiet (cap 4 s). From Home (to Home: from Training). Warm: each tab opened once first.';
    // keyboard: typing in food search, per keystroke to the next frame; Tab focus moves on Home
    await p.evaluate(() => __shred.tab('food')); await p.waitForTimeout(800);
    const keys = [], results = [];
    for (let i = 0; i < N; i++) {
      await p.evaluate(() => { const s = document.querySelector('#foodSearch'); s.value = ''; s.dispatchEvent(new Event('input', { bubbles: true })); s.focus(); }); await p.waitForTimeout(300);
      await p.evaluate(() => { window.__kt = []; const s = document.querySelector('#foodSearch'); if (!window.__ktOn) { window.__ktOn = true; s.addEventListener('keydown', () => { const t0 = performance.now(); requestAnimationFrame(() => requestAnimationFrame(() => window.__kt.push(performance.now() - t0))); }); } });
      const t0 = Date.now(); for (const ch of 'chai') await p.keyboard.type(ch, { delay: 120 });
      const vis = await p.waitForFunction(() => { const r = document.querySelector('#foodResults'); return r && !r.hidden && r.textContent.trim().length > 0; }, null, { timeout: 4000 }).then(() => Date.now() - t0 - 4 * 120).catch(() => null);
      keys.push(...await p.evaluate(() => window.__kt)); results.push(vis);
    }
    await p.evaluate(() => { const s = document.querySelector('#foodSearch'); s.value = ''; s.blur(); __shred.tab('today'); }); await p.waitForTimeout(500);
    const tabm = [];
    for (let i = 0; i < N * 4; i++) { await p.evaluate(() => { window.__tf = null; window.__tk = null; document.addEventListener('keydown', e => { if (e.key === 'Tab') window.__tk = performance.now(); }, { once: true }); document.addEventListener('focusin', () => requestAnimationFrame(() => requestAnimationFrame(() => { window.__tf = performance.now(); })), { once: true }); }); await p.keyboard.press('Tab'); await p.waitForTimeout(120); const d = await p.evaluate(() => window.__tf && window.__tk ? window.__tf - window.__tk : null); tabm.push(d); }
    P.keyboard = { keystrokeToFrame: stats(keys), resultsAfterLastKey: stats(results), tabFocusToFrame: stats(tabm.filter(x => x != null)),
      definition: 'typing "chai" in food search at 120 ms per key: keydown to two frames later; results = time from the last key to #foodResults showing text; Tab = keydown to two frames after focus moved (Home). The phone keyboard opening itself cannot be emulated.' };
    log('perf: tab switch and keyboard');
    // leftovers: every screen visited from Home twice; growth on the second pass is the leak signal
    const snap = () => p.evaluate(() => { const R = window.__uxa; return { listeners: Object.fromEntries(R.listeners), intervals: R.intervals.size, intervalScreens: [...R.intervals.values()].map(v => v.screen), audio: R.audio.map(a => ({ screen: a.screen, state: a.ctx.state })), gl: R.gl.map(g => ({ screen: g.screen, attached: g.canvas.isConnected, lost: g.ctx.isContextLost() })), tracks: R.streams.flatMap(s => s.s.getTracks().map(t => t.readyState)) }; });
    const rafRate = () => p.evaluate(() => new Promise(r => { const a = window.__uxa.raf; window.__uxa.rafBy.clear(); setTimeout(() => r(window.__uxa.raf - a), 1000); }));
    const rafSources = () => p.evaluate(() => [...window.__uxa.rafBy].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, n]) => `${n}/s ${k}`));
    const sum = o => Object.values(o).reduce((a, b) => a + b, 0);
    await p.evaluate(() => __shred.tab('today')); await p.waitForTimeout(600);
    const before = await snap(); const idleRafBefore = await rafRate(); const idleRafBy = await rafSources();
    const perScreen = {};
    for (let pass = 1; pass <= 2; pass++) for (const id of SCREENS) {
      const a = await snap();
      await p.evaluate(id => __shred.tab(id), id); await p.waitForTimeout(pass === 1 ? 700 : 450);
      await p.evaluate(() => __shred.tab('today')); await p.waitForTimeout(250);
      const b = await snap();
      if (pass === 2) perScreen[id] = { listeners: sum(b.listeners) - sum(a.listeners), intervals: b.intervals - a.intervals, gl: b.gl.length - a.gl.length, audio: b.audio.length - a.audio.length,
        listenerTypes: Object.entries(b.listeners).filter(([k, v]) => v !== (a.listeners[k] || 0)).map(([k, v]) => `${k} ${v - (a.listeners[k] || 0) > 0 ? '+' : ''}${v - (a.listeners[k] || 0)}`) };
    }
    const after = await snap(); const idleRafAfter = await rafRate();
    P.leftovers = { before: { listeners: sum(before.listeners), intervals: before.intervals, idleRafPerSec: idleRafBefore, idleRafSources: idleRafBy }, after: { listeners: sum(after.listeners), intervals: after.intervals, idleRafPerSec: idleRafAfter, intervalScreens: after.intervalScreens, audio: after.audio, gl: after.gl, liveTracks: after.tracks.filter(t => t === 'live').length },
      growthOnSecondVisit: Object.fromEntries(Object.entries(perScreen).filter(([, v]) => v.listeners > 0 || v.intervals > 0 || v.gl > 0 || v.audio > 0)),
      definition: 'Each screen opened from Home and closed back to Home twice. Second-pass growth = window/document listeners, intervals, WebGL or audio contexts added by one more visit and not removed. Idle rAF = animation-frame callbacks per second on Home with nothing moving (0 when no loop runs).' };
    log('perf: leftovers');
    await c.close();
  }
  // camera start and teardown (Chromium fake camera)
  if (chromium) {
    const c = await newCtx(cfg, fixtures.new); await c.addInitScript(INSTRUMENT); let p = await c.newPage();
    const errs = []; let crashed = 0; const hook = pg => { pg.on('pageerror', e => errs.push(e.message)); pg.on('dialog', d => d.dismiss().catch(() => {})); pg.on('crash', () => { crashed++; }); }; hook(p);
    await p.goto('https://shred.local/'); await p.waitForFunction(() => window.__shred && document.querySelector('#today.on'), null, { timeout: 60000 }); await p.waitForTimeout(1000);
    const start = [], teardown = [], notes = [];
    const reopen = async () => { try { await p.close(); } catch {} p = await c.newPage(); hook(p); await p.goto('https://shred.local/'); await p.waitForFunction(() => window.__shred && document.querySelector('#today.on'), null, { timeout: 60000 }); await p.waitForTimeout(800); };
    for (let i = 0; i < N; i++) {
      try {
        if (p.isClosed() || crashed) { notes.push(`run ${i + 1}: page reopened after a renderer crash`); crashed = 0; await reopen(); }
        await p.evaluate(() => { document.querySelector('#summary').hidden = true; __shred.tab('train'); __shred.openSetup('squat'); }); await p.waitForTimeout(1500);
        await p.evaluate(() => document.querySelector('#startCam').scrollIntoView({ block: 'center' })); await p.waitForTimeout(200);
        const t0 = Date.now(); await p.evaluate(() => document.querySelector('#startCam').click());
        const live = await p.waitForFunction(() => window.__uxa.streams.some(s => s.s.getTracks().some(t => t.readyState === 'live')) && !document.querySelector('#live').hidden, null, { timeout: 15000 }).then(() => Date.now() - t0).catch(() => null);
        if (live == null) { notes.push(`run ${i + 1}: camera did not start within 15 s`); await p.evaluate(() => { document.querySelector('#endLive')?.click(); }).catch(() => {}); continue; }
        start.push(live); await p.waitForTimeout(1500);
        const t1 = Date.now(); const ended = await Promise.race([p.evaluate(() => { document.querySelector('#endLive').click(); return true; }), new Promise(r => setTimeout(() => r(false), 15000))]); if (!ended) notes.push(`run ${i + 1}: page did not respond to End within 15 s (main thread busy)`);
        const td = await p.waitForFunction(() => window.__uxa.streams.every(s => s.s.getTracks().every(t => t.readyState === 'ended')), null, { timeout: 8000 }).then(() => Date.now() - t1).catch(() => null);
        teardown.push(td); if (td == null) notes.push(`run ${i + 1}: a camera track was still live 8 s after End`);
        await p.evaluate(() => { document.querySelector('#summary').hidden = true; document.querySelector('#doneBtn')?.click?.(); }).catch(() => {}); await p.waitForTimeout(400);
      } catch (e) { notes.push(`run ${i + 1}: ${e.message.split('\n')[0]}`); }
    }
    // leaving the live screen another way: the app's own route change while the camera runs (tabs are hidden in live view)
    let leave = null;
    try {
      if (p.isClosed() || crashed) { crashed = 0; await reopen(); }
      await p.evaluate(() => { document.querySelector('#summary').hidden = true; __shred.tab('train'); __shred.openSetup('squat'); }); await p.waitForTimeout(1500); await p.evaluate(() => document.querySelector('#startCam').click());
      await p.waitForFunction(() => window.__uxa.streams.some(s => s.s.getTracks().some(t => t.readyState === 'live')), null, { timeout: 15000 }); await p.waitForTimeout(1000);
      await p.evaluate(() => __shred.tab('today')); await p.waitForTimeout(2000);
      leave = await p.evaluate(() => ({ liveTracks: window.__uxa.streams.flatMap(s => s.s.getTracks()).filter(t => t.readyState === 'live').length, liveOverlayShown: !document.querySelector('#live').hidden, screen: document.querySelector('.screen.on')?.id }));
      await p.evaluate(() => document.querySelector('#endLive')?.click()).catch(() => {});
    } catch (e) { leave = { error: e.message.split('\n')[0] }; }
    const gl = await p.evaluate(() => window.__uxa.gl.map(g => ({ screen: g.screen, attached: g.canvas.isConnected, lost: g.ctx.isContextLost() }))).catch(() => 'page closed');
    P.camera = { start: stats(start), teardown: stats(teardown), runs: start.length, notes, leaveWithoutEnd: leave, webglAfter: gl, pageErrors: errs.slice(0, 5), rendererCrashes: notes.filter(n => /crash/.test(n)).length + crashed,
      definition: 'Training > squat setup > Start camera (Chromium fake camera, permission granted; Start and End pressed with a DOM click, this is a timing run, not a tap test). start = press to a live track with the live view shown; teardown = End to every track ended. leaveWithoutEnd: route change to Home while the camera runs (programmatic: the tabs are hidden during live view).' };
    log('perf: camera');
    await c.close();
  } else P.camera = { skipped: `fake camera is Chromium only (browser: ${BROWSER})` };
  return P;
}

// ---------- Ledger writer ----------
function writeLedger({ results, graph, staticControls, staticSections, configs, perf }) {
  const failures = new Map(); // id -> failure
  const fail = (code, f) => { const id = fid(f.app, f.route, f.selector || '', code); const ex = failures.get(id); if (ex) { if (!ex.configs.includes(f.config)) ex.configs.push(f.config); return id; }
    failures.set(id, { id, code, severity: SEV[code] || 'P3', owner: ownerOf(f.route, code), app: f.app, route: f.route, selector: f.selector || '', name: f.name || '', detail: f.detail || '', repro: f.repro || '', configs: [f.config] }); return id; };
  const reproBase = (o, how) => `${BROWSER} ${o.config}${o.config.includes('@') ? ' (root font-size raised)' : ''}, ${o.role === 'coach-demo' ? 'coach.html demo mode' : o.role === 'first-run' ? 'fresh install (no storage)' : `fixture ${o.role} (real sign-up: physical, woman 32${o.role === 'client-active' ? ', plus 3 weeks of sessions and moods' : ''})`}; ${how}`;
  const openHow = o => o.app === 'coach' ? 'open coach.html' : o.route === 'welcome' ? 'open the app' : `open the screen with __shred.tab('${o.screenRoute || o.route}')`;
  // per-control observations → unique controls
  const uniq = new Map();
  for (const o of results.observations) {
    const route = o.route === 'chrome' || o.route.startsWith('sheet:') || ['setup', 'live', 'summary', 'welcome', 'page'].includes(o.route) ? o.route : o.route;
    const key = `${o.app}|${route}|${o.selector}`;
    let u = uniq.get(key); if (!u) uniq.set(key, u = { key, app: o.app, route, selector: o.selector, group: o.group, tag: o.tag, id: o.id, name: o.name, nameSrc: o.nameSrc, data: o.data, roles: new Set(), states: new Set(), configs: new Set(), failures: new Set(), minW: Infinity, minH: Infinity, below44: 0, seen: 0 });
    u.roles.add(o.role); u.states.add(o.state); u.configs.add(o.config); u.seen++; if (!u.name && o.name) u.name = o.name;
    u.minW = Math.min(u.minW, o.vpRect[2]); u.minH = Math.min(u.minH, o.vpRect[3]); if (o.small44) u.below44++;
    const f = { app: o.app, route, selector: o.selector, name: o.name, config: o.config };
    const how = `${openHow(o)}; scroll '${o.selector}' to the middle of the screen`;
    if (!o.name) u.failures.add(fail('NO_NAME', { ...f, detail: `${o.tag}${o.type ? '[' + o.type + ']' : ''} with no accessible name (aria-label, label, text or title)`, repro: reproBase(o, how) }));
    if (!o.centre.ok) u.failures.add(fail('OBSCURED', { ...f, detail: `centre point hits ${o.centre.by}${o.centre.fixed ? ` (fixed/sticky: ${o.centre.fixed})` : ''}`, repro: reproBase(o, `${how}; elementFromPoint at its centre returns ${o.centre.by}`) }));
    else if (o.corners.filter(c => !c.ok).length >= 2) { const by = [...new Set(o.corners.filter(c => !c.ok).map(c => c.fixed || c.by))].join(', '); u.failures.add(fail('PARTLY_COVERED', { ...f, detail: `${o.corners.filter(c => !c.ok).length}/4 inset corners hit ${by}`, repro: reproBase(o, `${how}; elementFromPoint at the inset corners returns ${by}`) })); }
    if (o.offX) u.failures.add(fail('OFFSCREEN_X', { ...f, detail: `extends past the side of the screen (x ${o.vpRect[0]}, width ${o.vpRect[2]}, viewport ${o.config})`, repro: reproBase(o, how) }));
    if (o.clipped) u.failures.add(fail('LABEL_CLIPPED', { ...f, detail: `label wider than its box (text: "${o.text.slice(0, 50)}")`, repro: reproBase(o, how) }));
    if (o.small24 && o.spaced === false) u.failures.add(fail('TARGET_24', { ...f, detail: `${o.vpRect[2]}×${o.vpRect[3]} px and another target within 12 px of its centre (WCAG 2.5.8)`, repro: reproBase(o, how) }));
  }
  // keyboard
  const kbByUxa = new Map(); for (const k of results.keyboard) kbByUxa.set(`${k.config}|${k.route}|${k.uxa}`, k);
  const obsByUxa = new Map(); for (const o of results.observations) obsByUxa.set(`${o.config}|${o.screenRoute || o.route}|${o.uxa}`, o);
  for (const k of results.keyboard) {
    const o = obsByUxa.get(`${k.config}|${k.route}|${k.uxa}`); if (!o) continue;
    const u = uniq.get(`${o.app}|${o.route}|${o.selector}`); if (!u) continue; u.kb = true;
    const same = JSON.stringify(k.style) === JSON.stringify(o.style);
    const f = { app: o.app, route: o.route, selector: o.selector, name: o.name, config: k.config };
    if (same) u.failures.add(fail('NO_FOCUS_STYLE', { ...f, detail: 'Tab focus changes no outline, shadow, background or border', repro: reproBase(o, `${openHow(o)}; press Tab until '${o.selector}' is focused; compare its computed outline/box-shadow/background/border with the unfocused state`) }));
    if (k.inView && k.covered && k.coveredBy) u.failures.add(fail('FOCUS_HIDDEN', { ...f, detail: `focused control covered by ${k.coveredBy} (WCAG 2.4.11)`, repro: reproBase(o, `${openHow(o)}; press Tab until '${o.selector}' is focused; its centre is under ${k.coveredBy}`) }));
  }
  // taps
  for (const t of results.taps) {
    const app = t.role === 'coach-demo' ? 'coach' : 'client', route = t.kind === 'tab' || t.kind === 'chrome' ? 'chrome' : t.origin;
    const f = { app, route, selector: t.selector, name: t.name, config: t.config };
    const how = `${app === 'coach' ? 'open coach.html' : `open '${t.origin}' (__shred.tab)`}; tap '${t.selector}'${t.name ? ` ("${String(t.name).slice(0, 40)}")` : ''}`;
    const o = { config: t.config, role: t.role };
    const add = (code, detail, extra = '') => { const id = fail(code, { ...f, detail, repro: reproBase(o, how + extra) }); const u = uniq.get(`${app}|${route === 'chrome' ? 'chrome' : t.origin}|${t.selector}`); if (u) u.failures.add(id); };
    if (t.result === 'wrong-destination') add('WRONG_DEST', `expected ${t.kind === 'anchor' ? t.expected : `'${t.expected}'`}, landed on ${typeof t.actual === 'object' ? JSON.stringify(t.actual) : `'${t.actual}'`}`);
    if (t.result === 'no-change') add('NO_CHANGE', `tap left the screen unchanged (expected '${t.expected}')`);
    if (t.result === 'target-hidden') add('WRONG_DEST', `anchor target ${t.expected} is hidden in this state`);
    if (t.backLabelOk === false) add('BACK_LABEL', `Back says "${t.backLabel}" but goes to '${t.expected}'`);
    if (t.roundTrip && t.roundTrip.taps === 2 && t.roundTrip.returnedTo !== t.actual) add('BACK_TWO_TAPS', `the first tap on Back ("${t.roundTrip.backLabel}") on '${t.actual}' did nothing; the second worked`, `, then tap the Back button on '${t.actual}' once`);
    if (t.roundTrip && t.roundTrip.ok === false) {
      const rt = t.roundTrip, how2 = `, then tap the Back button on '${t.actual}'`;
      if (rt.returnedTo === t.actual) add('DEAD_BACK', `the Back button on '${t.actual}' ("${rt.backLabel}") does nothing on two taps`, how2);
      else if (graph.hubs[t.origin] === graph.hubs[t.actual] && rt.returnedTo === graph.hubs[t.actual]) add('BACK_TO_TAB', `'${t.origin}' → '${t.actual}' → Back ("${rt.backLabel}") goes to the tab '${rt.returnedTo}', not back to '${t.origin}' (both screens are in one tab; setBacks in js/app.js only returns to the origin across tabs)`, how2);
      else add('ROUNDTRIP', `'${t.origin}' → '${t.actual}' → Back ("${rt.backLabel}") returned to '${rt.returnedTo}', not '${t.origin}'`, how2);
    }
    if (t.roundTrip && t.roundTrip.ok && t.roundTrip.scrollOk === false) add('SCROLL_NOT_RESTORED', `back on '${t.origin}' at scroll ${t.roundTrip.scrollAfter}, was ${t.roundTrip.scrollBefore}`, `, then Back on '${t.actual}'`);
    // 19 Dec 2026 (integrator): on the Me screen the header's Me button, not a tab, is the one current page (ux-nav design).
    if (app === 'client' && t.result === 'pass' && t.tabsOn && (!t.ariaCurrent || t.ariaCurrent.length !== 1)) fail('NO_ARIA_CURRENT', { app, route: 'chrome', selector: '.tabs button.on', name: 'active tab', config: t.config, detail: `after landing on '${t.actual}' the lit tab is ${JSON.stringify(t.tabsOn)} and tabs with aria-current="page": ${JSON.stringify(t.ariaCurrent)}`, repro: reproBase(o, how + '; inspect .tabs buttons for aria-current="page"') });
  }
  // screens
  for (const s of results.screens) if (s.unreachable) fail('UNREACHABLE_SCREEN', { app: 'client', route: s.route, selector: `section#${s.route}`, config: s.config, detail: `tab('${s.route}') shows '${s.landed}' (alias in js/healthhub.js canonicalTab); the section is never shown`, repro: reproBase({ config: s.config, role: s.role }, `__shred.tab('${s.route}')`) });
  for (const s of results.screens) if (s.hScroll) fail('H_SCROLL', { app: s.app, route: s.route, selector: s.app === 'coach' ? 'html' : `section#${s.route}`, config: s.config, detail: 'the page scrolls sideways (scrollWidth > viewport)', repro: reproBase({ config: s.config, role: s.role }, `open '${s.route}'; compare document.scrollingElement.scrollWidth with innerWidth`) });
  const errGroups = new Map(); for (const e of results.errors) { const k = `${e.kind}|${e.route}|${e.text.slice(0, 120)}`; const g = errGroups.get(k) || errGroups.set(k, { ...e, configs: new Set() }).get(k); g.configs.add(e.config); }
  for (const g of errGroups.values()) fail(g.kind === 'pageerror' ? 'PAGE_ERROR' : 'CONSOLE_ERROR', { app: g.route === 'coach' ? 'coach' : 'client', route: g.route || 'boot', selector: '', config: [...g.configs][0], detail: g.text, repro: `${BROWSER}; open '${g.route}' (configs: ${[...g.configs].join(', ')}); read the console` });
  const writes = results.remote.filter(r => !/^(GET|HEAD|OPTIONS)$/.test(r.method));
  for (const w of writes) fail('REMOTE_WRITE', { app: 'client', route: (w.at || '').split('/')[1] || 'unknown', selector: `${w.method} ${w.host}${w.path}`, config: (w.at || '').split('/')[0], detail: 'a write left the app during a read-only audit (answered locally, never sent)', repro: `during ${w.at}` });

  // ---------- static ↔ runtime matching ----------
  const norm = t => String(t || '').replace(/\s+/g, ' ').trim().toLowerCase();
  const sKey = c => c.id ? `id:${c.app}:${c.id}` : `sig:${c.app}:${c.element}:${Object.entries(c.data).sort().map(([k, v]) => k + '=' + v).join(',')}:${norm(c.text).slice(0, 30)}`;
  const staticByKey = new Map(); for (const c of staticControls) { const k = sKey(c); (staticByKey.get(k) || staticByKey.set(k, []).get(k)).push(c); }
  const matchedStatic = new Set();
  for (const u of uniq.values()) {
    const o = { app: u.app, id: u.id, element: u.tag, data: u.data, text: '' };
    let hits = u.id ? staticByKey.get(`id:${u.app}:${u.id}`) : null;
    if (!hits) { // signature without text, then with the runtime name
      const sig = `sig:${u.app}:${u.tag}:${Object.entries(u.data).sort().map(([k, v]) => k + '=' + v).join(',')}:`;
      hits = [...staticByKey.entries()].filter(([k]) => k.startsWith(sig)).flatMap(([, v]) => v).filter(c => !c.id && (Object.keys(c.data).length || norm(c.text) && norm(u.name).startsWith(norm(c.text).slice(0, 20))));
      const area = u.route.replace(/^coach:/, '');
      if (hits.length > 1) { const byArea = hits.filter(c => c.area === area || (u.route === 'chrome' && ['header', 'nav', 'Outside screens'].includes(c.area))); if (byArea.length) hits = byArea; }
    }
    if (hits && hits.length) { u.static = hits.map(h => `${h.file}:${h.line}`); for (const h of hits) matchedStatic.add(h); } else u.dynamic = true;
  }
  // ---------- totals ----------
  const EXCLUDED = c => c.inTemplate ? 'template (cloned at runtime; clones counted as runtime controls)'
    : c.app === 'client' && ['setup', 'live', 'summary'].some(x => c.container === x) ? null : c.app === 'client' && c.area === 'health' ? 'legacy Health section: tab(\'health\') opens Longevity' : null;
  const staticRows = staticControls.map(c => { const ex = EXCLUDED(c); return { c, status: matchedStatic.has(c) ? 'exercised' : ex ? 'excluded' : 'blocked', why: matchedStatic.has(c) ? '' : ex || (c.hiddenAncestry ? 'hidden in every tested state (hidden attribute in markup; shown by data or flags)' : c.inClosedDetails ? 'inside a closed fold in every tested state' : 'not visible in any tested state or viewport') }; });
  const unique = [...uniq.values()].map(u => ({ ...u, status: u.failures.size ? 'failed' : 'passed' }));
  const roleOf = u => u.app === 'coach' ? ['coach-demo'] : [...u.roles];
  const T = {}; const bump = (app, role, k, n = 1) => { ((T[app] ||= {})[role] ||= { discovered: 0, exercised: 0, passed: 0, failed: 0, blocked: 0, excluded: 0 })[k] += n; };
  // controls: discovered = static (by its app, role 'all') + dynamic runtime controls; exercised = runtime-seen
  for (const r of staticRows) { bump(r.c.app, 'all', 'discovered'); if (r.status !== 'exercised') bump(r.c.app, 'all', r.status); }
  for (const u of unique) {
    if (u.dynamic) bump(u.app, 'all', 'discovered');
    bump(u.app, 'all', 'exercised'); bump(u.app, 'all', u.status);
    for (const role of roleOf(u)) { bump(u.app, role, 'discovered'); bump(u.app, role, 'exercised'); bump(u.app, role, u.status); }
  }
  // Reconcile: static exercised rows may map to several runtime controls (a template row drawn many times) and several
  // static rows may map to one; the ledger counts runtime controls as exercised and static rows as discovered.
  const recon = {};
  for (const app of Object.keys(T)) { const a = T[app].all; recon[app] = { staticRows: staticRows.filter(r => r.c.app === app).length, staticExercised: staticRows.filter(r => r.c.app === app && r.status === 'exercised').length, staticBlocked: a.blocked, staticExcluded: a.excluded, runtimeUnique: unique.filter(u => u.app === app).length, runtimeMatchedToStatic: unique.filter(u => u.app === app && !u.dynamic).length, runtimeDynamic: unique.filter(u => u.app === app && u.dynamic).length, passed: a.passed, failed: a.failed,
    check: `${a.passed} passed + ${a.failed} failed = ${a.passed + a.failed} exercised (${a.exercised}); static ${staticRows.filter(r => r.c.app === app).length} = ${staticRows.filter(r => r.c.app === app && r.status === 'exercised').length} seen + ${a.blocked} blocked + ${a.excluded} excluded`,
    ok: a.passed + a.failed === a.exercised && staticRows.filter(r => r.c.app === app).length === staticRows.filter(r => r.c.app === app && r.status === 'exercised').length + a.blocked + a.excluded } }
  // screens
  const scr = []; const addScr = (app, id, kind) => { const obs = results.screens.filter(s => s.app === app && s.route === id); const errored = obs.filter(s => s.error); const unreachable = obs.some(s => s.unreachable); const visited = obs.filter(s => !s.error && !s.unreachable);
    const fs_ = [...failures.values()].filter(f => f.app === app && (f.route === id || (app === 'coach' && f.route.startsWith('coach'))));
    scr.push({ app, id, kind, status: unreachable ? 'excluded' : !visited.length ? (errored.length ? 'blocked' : 'not visited') : fs_.length ? 'failed' : 'passed', configs: visited.map(s => s.config), controlsMax: Math.max(0, ...visited.map(s => s.count || 0)), failures: fs_.length, why: unreachable ? `tab('${id}') lands on '${obs[0].landed}'` : errored.map(e => e.error)[0] || (visited.some(s => s.gate) ? `prototype screen: checked with switch ${visited.find(s => s.gate).gate} on (off for clients)` : '') }); };
  for (const s of staticSections.filter(s => s.app === 'client')) addScr('client', s.id, 'screen');
  addScr('client', 'welcome', 'overlay (first run)');
  addScr('coach', 'coach', 'page');
  const coachSecs = (results.screens.find(s => s.app === 'coach' && s.sections) || {}).sections || [];
  const screenTotals = {}; for (const s of scr) { const t = screenTotals[s.app] ||= { discovered: 0, exercised: 0, passed: 0, failed: 0, blocked: 0, excluded: 0 }; t.discovered++; if (s.status === 'passed' || s.status === 'failed') { t.exercised++; t[s.status]++; } else if (s.status === 'excluded') t.excluded++; else t.blocked++; }
  const fl = [...failures.values()].sort((a, b) => a.severity.localeCompare(b.severity) || a.owner.localeCompare(b.owner) || a.code.localeCompare(b.code) || a.route.localeCompare(b.route));
  const taps = results.taps; const tapSum = taps.reduce((o, t) => { o[t.result] = (o[t.result] || 0) + 1; return o; }, {});
  const dynamicRows = unique.filter(u => u.dynamic && u.app === 'client');
  const ledger = { meta: { ...results.meta, finished: new Date().toISOString(), runtimeSec: Math.round((Date.now() - T0) / 1000), configs: configs.map(c => c.name), command: 'npm run audit:ux  (OUT=<dir>)' },
    totals: { controls: T, screens: screenTotals, reconcile: recon, taps: tapSum, keyboardStops: results.keyboard.length, failuresBySeverity: fl.reduce((o, f) => { o[f.severity] = (o[f.severity] || 0) + 1; return o; }, {}), failuresByOwner: fl.reduce((o, f) => { o[f.owner] = (o[f.owner] || 0) + 1; return o; }, {}), failuresByCode: fl.reduce((o, f) => { o[f.code] = (o[f.code] || 0) + 1; return o; }, {}), remoteRequests: results.remote.length, remoteWrites: writes.length },
    screens: scr, coachSections: coachSecs, failures: fl,
    controls: unique.map(u => ({ app: u.app, route: u.route, selector: u.selector, name: u.name, tag: u.tag, roles: [...u.roles], configs: [...u.configs].length, status: u.status, failures: [...u.failures], minW: u.minW, minH: u.minH, below44In: u.below44, keyboardReached: !!u.kb, static: u.static || null, dynamic: !!u.dynamic, group: u.group })),
    blockedStatic: staticRows.filter(r => r.status !== 'exercised').map(r => ({ app: r.c.app, file: r.c.file, line: r.c.line, area: r.c.area, element: r.c.element, id: r.c.id, text: r.c.text.slice(0, 60), status: r.status, why: r.why })),
    dynamicNotInStarter: dynamicRows.map(u => ({ route: u.route, selector: u.selector, name: u.name, tag: u.tag, group: u.group })),
    taps: taps.map(t => ({ config: t.config, role: t.role, origin: t.origin, selector: t.selector, name: t.name, kind: t.kind, expected: t.expected, actual: t.actual, result: t.result, why: t.why, groupPos: t.groupPos, groupSize: t.groupSize, backLabel: t.backLabel, backLabelOk: t.backLabelOk, roundTrip: t.roundTrip })),
    errors: [...errGroups.values()].map(g => ({ kind: g.kind, route: g.route, text: g.text, configs: [...g.configs] })),
    missingFiles: [...new Set((results.remote.missing || []).map(m => `${m.path} (${m.at})`))],
    remote: results.remote.reduce((o, r) => { const k = `${r.method} ${r.host}`; o[k] = (o[k] || 0) + 1; return o; }, {}) };
  if (PHASES.includes('coverage')) fs.writeFileSync(path.join(OUT, 'coverage-ledger.json'), JSON.stringify(ledger, null, 1));
  const csvCell = v => { const s = v == null ? '' : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const cols = ['app', 'route', 'selector', 'name', 'tag', 'roles', 'configs', 'status', 'failures', 'minW', 'minH', 'below44In', 'keyboardReached', 'static', 'dynamic'];
  const csvRows = [...ledger.controls.map(c => cols.map(k => csvCell(Array.isArray(c[k]) ? c[k].join(' ') : c[k])).join(',')),
    ...ledger.blockedStatic.map(b => cols.map(k => csvCell({ app: b.app, route: b.area, selector: b.id ? '#' + b.id : `${b.file}:${b.line}`, name: b.text, tag: b.element, status: b.status, failures: b.why, static: `${b.file}:${b.line}` }[k])).join(','))];
  if (PHASES.includes('coverage')) fs.writeFileSync(path.join(OUT, 'coverage-ledger.csv'), [cols.join(','), ...csvRows].join('\n') + '\n');
  // Markdown
  const pct = (a, b) => b ? `${Math.round(a / b * 100)}%` : '–';
  const tbl = (head, rows) => [`| ${head.join(' | ')} |`, `|${head.map(() => '---').join('|')}|`, ...rows.map(r => `| ${r.map(x => String(x ?? '').replace(/\|/g, '/').replace(/\n/g, ' ')).join(' | ')} |`)];
  const md = [`# Coverage ledger: runtime UX audit`, '',
    `Generated by \`npm run audit:ux\` (tests/ux-audit-runtime.cjs) on ${ledger.meta.finished.slice(0, 16).replace('T', ' ')} UTC in ${ledger.meta.runtimeSec} s. Browser: ${BROWSER} ${results.meta.version}. Page clock: ${results.meta.testDate}. Synthetic people only; every request that leaves the app is answered locally (${results.remote.length} requests, ${writes.length} writes).`,
    `Viewports: ${configs.map(c => c.name).join(', ')}${results.meta.notRun?.length ? ` (not run, time budget: ${results.meta.notRun.join(', ')})` : ''}. Roles: client-new (made by the real sign-up: physical route, woman 32, first plan), client-active (the same plus three weeks of sessions and mood check-ins, 390×844 only), first-run (Welcome, no storage), coach-demo (coach.html demo mode, sample clients).`, '',
    'What counts. A **control** is any visible button, link, input, select, text area, summary or element with a control role. Exercised = seen visible and measured in at least one viewport (hit test at the centre and four inset corners after scrolling it to the middle; name; enabled state; size). Navigation controls were also tapped with a real pointer or touch and their destination checked against the route graph. Passed = exercised with no finding. Blocked = in the markup but never visible in the tested states. Excluded = deliberately not exercised (templates, the unreachable legacy Health section). Nothing that saves, sends, deletes, starts the camera or plays audio was tapped.', '',
    '## Totals', '', '### Screens', '', ...tbl(['app', 'discovered', 'exercised', 'passed', 'failed', 'blocked', 'excluded'], Object.entries(screenTotals).map(([a, t]) => [a, t.discovered, t.exercised, t.passed, t.failed, t.blocked, t.excluded])), '',
    '### Controls by app and role', '', ...tbl(['app', 'role', 'discovered', 'exercised', 'passed', 'failed', 'blocked', 'excluded'], Object.entries(T).flatMap(([a, roles]) => Object.entries(roles).map(([r, t]) => [a, r === 'all' ? '**all roles**' : r, t.discovered, t.exercised, t.passed, t.failed, r === 'all' ? t.blocked : '–', r === 'all' ? t.excluded : '–']))), '',
    'Per-role rows count runtime controls seen in that role (a control seen in two roles is in both rows); the **all roles** row is the reconciled total.', '',
    '### Reconciliation', '', ...tbl(['app', 'static rows', 'static seen at runtime', 'blocked', 'excluded', 'runtime controls', 'matched to markup', 'dynamic (drawn by JS)', 'check', 'ok'], Object.entries(recon).map(([a, r]) => [a, r.staticRows, r.staticExercised, r.staticBlocked, r.staticExcluded, r.runtimeUnique, r.runtimeMatchedToStatic, r.runtimeDynamic, r.check, r.ok ? 'yes' : '**no**'])), '',
    `Discovered (all roles) = static rows + dynamic runtime controls. Some static rows map to several runtime controls (a list row in the markup drawn once per item, the orb template cloned per slot) and some runtime controls share one static row, so "static seen" and "matched to markup" differ.`, '',
    '### Root causes behind repeated findings', '', ...tbl(['code', 'covered by', 'controls', 'screens'], [...fl.filter(f => ['FOCUS_HIDDEN', 'OBSCURED', 'PARTLY_COVERED'].includes(f.code)).reduce((m, f) => { const by = (f.detail.match(/(?:covered by|hits?) (\S+)/) || [])[1] || '?'; const k = f.code + '|' + by; const v = m.get(k) || m.set(k, { n: 0, r: new Set() }).get(k); v.n++; v.r.add(f.route); return m; }, new Map())].sort((a, b) => b[1].n - a[1].n).map(([k, v]) => [k.split('|')[0], `\`${k.split('|')[1]}\``, v.n, v.r.size])), '',
    '### Navigation taps', '', ...tbl(['result', 'count'], Object.entries(tapSum).map(([k, v]) => [k, v])), '', `Keyboard focus stops recorded: ${results.keyboard.length} (375×667 and 1280×800).`, '',
    '### Findings', '', ...tbl(['severity', 'count'], Object.entries(ledger.totals.failuresBySeverity).sort()), '', ...tbl(['owner', 'count'], Object.entries(ledger.totals.failuresByOwner)), '', ...tbl(['code', 'count', 'meaning'], Object.entries(ledger.totals.failuresByCode).sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, v, {
      WRONG_DEST: 'a navigation tap landed somewhere other than the route graph says', DEAD_BACK: 'a visible Back button that does nothing (two taps tried)', BACK_TWO_TAPS: 'Back needed a second tap', BACK_TO_TAB: 'Back goes to the tab root rather than the screen you came from (one-tab rule; a [J] question, not a defect)', ROUNDTRIP: 'Back after a navigation tap did not return to the screen the tap was made on', BACK_LABEL: 'the Back label names a different place than Back goes to', NO_ARIA_CURRENT: 'no single tab carries aria-current="page" after navigating',
      OBSCURED: 'something else is on top of the control centre when it is scrolled to the middle', PARTLY_COVERED: 'two or more inset corners are under another element', OFFSCREEN_X: 'the control runs past the side of the screen', NO_NAME: 'no accessible name', LABEL_CLIPPED: 'label text wider than its box',
      TARGET_24: 'under 24×24 px with another target within 12 px (WCAG 2.5.8 fails)', NO_FOCUS_STYLE: 'Tab focus shows no visible change', FOCUS_HIDDEN: 'Tab focus lands under a bar or sheet', NO_CHANGE: 'a navigation tap did nothing visible', SCROLL_NOT_RESTORED: 'Back returned to the right screen but not the same scroll position',
      UNREACHABLE_SCREEN: 'a screen section the router never shows', PAGE_ERROR: 'uncaught page error', CONSOLE_ERROR: 'console error', H_SCROLL: 'the page scrolls sideways', REMOTE_WRITE: 'a write request left the app' }[k] || ''])), '',
    `Hit areas below the 44×44 design target are counted per control (\`below44In\`, \`minW\`, \`minH\` in the CSV/JSON); they are flagged as findings only when they also fail the 24 px minimum with its spacing exception. ${ledger.controls.filter(c => c.below44In > 0).length} of ${ledger.controls.length} runtime controls are under 44 px in at least one viewport.`, '',
    '## Failures', '', 'Each has a stable ID (hash of app, route, selector and code), so a rerun on another branch reports the same ID while the defect remains.', '',
    ...tbl(['ID', 'sev', 'owner', 'code', 'app', 'route', 'control', 'detail', 'viewports', 'reproduction'], fl.map(f => [f.id, f.severity, f.owner, f.code, f.app, f.route, `\`${f.selector}\`${f.name ? ' ' + String(f.name).slice(0, 40) : ''}`, f.detail, f.configs.join(', '), f.repro])), '',
    '## Screens', '', ...tbl(['app', 'screen', 'kind', 'status', 'viewports', 'max controls', 'findings', 'note'], scr.map(s => [s.app, s.id, s.kind, s.status, s.configs.length, s.controlsMax, s.failures, s.why])), '',
    coachSecs.length ? `Coach page sections (demo mode, 390×844 or first config): ${coachSecs.map(s => `${s.id}${s.shown ? '' : ' (hidden)'}`).join(', ')}.` : '', '',
    '## Dynamic controls missing from the starter CSV', '', `${dynamicRows.length} client controls were drawn at runtime with no matching row in index.html (so none in QK-Control-Inventory.csv, which lists markup only). Grouped by route and list template:`, '',
    ...tbl(['route', 'template group', 'count', 'examples'], [...dynamicRows.reduce((m, u) => { const k = `${u.route}|${u.group}`; (m.get(k) || m.set(k, []).get(k)).push(u); return m; }, new Map())].map(([k, l]) => [k.split('|')[0], `\`${k.split('|')[1]}\``, l.length, l.slice(0, 3).map(u => `"${String(u.name).slice(0, 30)}"`).join('; ')])), '',
    '## Markup controls never visible in the tested states', '', `${ledger.blockedStatic.length} rows (full list in coverage-ledger.json → blockedStatic). By area:`, '',
    ...tbl(['app', 'area', 'blocked', 'excluded'], [...ledger.blockedStatic.reduce((m, b) => { const k = `${b.app}|${b.area}`; const v = m.get(k) || m.set(k, { blocked: 0, excluded: 0 }).get(k); v[b.status]++; return m; }, new Map())].map(([k, v]) => [...k.split('|'), v.blocked, v.excluded])), '',
    '## Console and page errors', '', ...(ledger.errors.length ? tbl(['kind', 'route', 'text', 'viewports'], ledger.errors.map(e => [e.kind, e.route, e.text.slice(0, 160), e.configs.length])) : ['None.']), '',
    '## App files requested but missing (answered 404)', '', ...(ledger.missingFiles.length ? ledger.missingFiles.map(m => `- \`${m}\``) : ['None.']), '',
    '## Requests that left the app (all answered locally)', '', ...(Object.keys(ledger.remote).length ? tbl(['request', 'count'], Object.entries(ledger.remote)) : ['None.']), '',
    '## Not covered by this run', '', '- WebKit and Firefox: see perf.md → environment. Emulated viewports and touch do not certify iOS gestures, VoiceOver, Dynamic Type, the phone keyboard, camera hardware or a watch.',
    '- Larger text is simulated by raising the root font size (rem-based sizes grow; the 15 px body text does not), not by iOS Dynamic Type.',
    '- Accessible names are computed from aria-labelledby, aria-label, labels, text, title and placeholder (an approximation of the browser\'s accessibility tree).',
    '- Only navigation controls are tapped. Saves, edits, sends, deletes, camera, audio and payments need journey tests with mocked transports (other helpers\' suites).',
    '- States: new member with a plan and an active member. Not exercised here: safety hold, rehab, cycle tracking on, coach-linked, expired trial, offline, empty and very long lists.', ''];
  if (PHASES.includes('coverage')) fs.writeFileSync(path.join(OUT, 'coverage-ledger.md'), md.join('\n')); // a perf-only run keeps the last ledger
  // perf
  if (perf) {
    fs.writeFileSync(path.join(OUT, 'perf.json'), JSON.stringify(perf, null, 1));
    const s = x => x ? `${x.median} ms (worst ${x.worst}, best ${x.best}, n=${x.n})` : 'not measured';
    const pm = ['# Performance on the audit fixture', '', `Generated by \`npm run audit:ux\` (perf phase) on ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC. ${BROWSER} ${results.meta.version}, headless, on the shared 8-core Mac while other helpers ran tests (absolute numbers are noisy; compare runs on the same machine and load). Fixture: client-new at 390×844 phone emulation. App files served from disk (no network time), service worker blocked. ${perf.runs} runs each; median and worst.`, '',
      '## Cold start', '', ...tbl(['measure', 'median / worst'], [['DOMContentLoaded', s(perf.coldStart?.domContentLoaded)], ['Home shown and app ready', s(perf.coldStart?.homeShown)], ['Interactive (no long task for 500 ms)', s(perf.coldStart?.interactive)], ['Long-task time during start', s(perf.coldStart?.longTaskMsTotal)]]), '', perf.coldStart?.definition || '', '',
      '## Warm tab switch', '', ...tbl(['tab', 'tap handler', 'first frame', 'settled'], Object.entries(perf.tabSwitch || {}).filter(([k]) => k !== 'definition').map(([t, v]) => [t, s(v.handler), s(v.firstFrame), s(v.settled)])), '', perf.tabSwitch?.definition || '', '',
      '## Keyboard', '', ...tbl(['measure', 'median / worst'], [['keystroke to frame (food search)', s(perf.keyboard?.keystrokeToFrame)], ['results shown after last key', s(perf.keyboard?.resultsAfterLastKey)], ['Tab focus move to frame (Home)', s(perf.keyboard?.tabFocusToFrame)]]), '', perf.keyboard?.definition || '', '',
      '## Camera start and teardown', '', perf.camera?.skipped ? perf.camera.skipped : [...tbl(['measure', 'median / worst'], [['start (tap to live track)', s(perf.camera.start)], ['teardown (End to all tracks ended)', s(perf.camera.teardown)]]), '', `Runs completed: ${perf.camera.runs}/${perf.runs}. ${perf.camera.notes.join(' ')}`, '', `Leaving without End (route change to Home while live): ${JSON.stringify(perf.camera.leaveWithoutEnd)}.`, '', `WebGL contexts after the camera runs: ${JSON.stringify(perf.camera.webglAfter)}.`, perf.camera.pageErrors?.length ? `Page errors: ${perf.camera.pageErrors.join(' / ')}` : '', '', perf.camera.definition].join('\n'), '',
      '## Leftovers after leaving screens', '', `Before visiting screens: ${perf.leftovers?.before.listeners} window/document listeners, ${perf.leftovers?.before.intervals} intervals, ${perf.leftovers?.before.idleRafPerSec} animation frames per second on idle Home (sources: ${(perf.leftovers?.before.idleRafSources || []).map(x => '`' + x.replace(/`/g, "'") + '`').join('; ') || 'none'}).`,
      `After two passes over every screen: ${perf.leftovers?.after.listeners} listeners, ${perf.leftovers?.after.intervals} intervals (started on: ${JSON.stringify((perf.leftovers?.after.intervalScreens || []).reduce((o, x) => { o[x] = (o[x] || 0) + 1; return o; }, {}))}), ${perf.leftovers?.after.idleRafPerSec} animation frames per second on idle Home, ${perf.leftovers?.after.liveTracks} live media tracks, audio contexts ${JSON.stringify(perf.leftovers?.after.audio)}, WebGL contexts ${JSON.stringify(perf.leftovers?.after.gl)}.`, '',
      'Growth on the second visit (a leak signal: the same screen opened once more added something that was not removed):', '',
      ...(Object.keys(perf.leftovers?.growthOnSecondVisit || {}).length ? tbl(['screen', 'listeners', 'intervals', 'WebGL', 'audio', 'listener types'], Object.entries(perf.leftovers.growthOnSecondVisit).map(([k, v]) => [k, v.listeners, v.intervals, v.gl, v.audio, v.listenerTypes.join(', ')])) : ['None.']), '', perf.leftovers?.definition || '', '',
      '## Environment', '', `- Browser: ${BROWSER} ${results.meta.version} (Playwright ${require('playwright/package.json').version}).`, `- Node ${process.version}, ${process.platform} ${require('os').release()}, ${require('os').cpus().length} cores.`, `- WebKit and Firefox: ${process.env.UXA_OTHER_BROWSERS || 'not installed (only Chromium is present in ~/Library/Caches/ms-playwright). Installing them is a ~0.5 GB download that needs the owner\'s approval: npx playwright install webkit firefox, then E2E_BROWSER=webkit npm run audit:ux.'}`, ''];
    fs.writeFileSync(path.join(OUT, 'perf.md'), pm.join('\n'));
  }
  console.log(JSON.stringify(ledger.totals, null, 1));
}

main().catch(e => { console.error('ux audit could not run:', e); process.exit(1); });
