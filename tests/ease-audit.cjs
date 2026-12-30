// 26 Dec 2026, deliberate (QK: "all scores on the home page", "Longevity is the assessments", "extremely simple"): one home for the scores, no All scores or All checks to open.
// Ease-of-use audit of the shipped app (QK five-star roadmap, batch 2 "Design and ease of use", 22 Dec 2026).
// A real browser on the shipped look (Studio shell and the short sign-up, both ON by default), two phones
// (390 × 844 and 320 × 568) and large text (root font size 130%), for a NEW account and an ACTIVE account
// (training history, food diary, blood results, a rehab programme, a cycle record). Synthetic people only.
//
// What it measures on every tab, the main screens and the main sheets:
//   targets    visible controls smaller than 44 × 44 CSS px (Apple's minimum; inline links in a sentence are exempt)
//   tinyText   visible text smaller than 12 px
//   overflow   sideways scrolling, or something wider than the screen
//   clipped    text cut off by its own box (not counting a deliberate "…")
//   overlap    two controls drawn on top of each other
//   noName     buttons and links with no accessible name
//   noLabel    inputs, menus and text boxes with no label
//   contrast   axe-core colour-contrast failures (390 px, normal text size; needs AXE_PATH or axe-core)
//   primaries  the most primary-styled buttons that can be on screen at once (the rule is one)
//   deadEnd    a sheet or screen with no visible way back
//   empty      a blank card, or a bare "0" / "–" standing for "nothing yet"
// and it counts real taps for the six daily jobs from Home.
//
// It is BOTH the measuring tool and the regression test:
//   EASE_REPORT=<file.json>  writes every finding (the before/after tables in docs/roadmap/design.md come from this)
//   EASE_SHOTS=<dir>         saves 390 px screenshots of the screens named in SHOT_SCREENS
//   SHRED_ROOT=<dir>         serves another copy of the app (a "before" snapshot) with the same measurements
// The assertions at the end are the defects fixed in this pass; they must stay fixed.
// Run: node tests/ease-audit.cjs   (one browser test at a time, through the shared lock)
const path = require('path'), fs = require('fs');
const { launch, fixClock } = require('./browser.cjs');
const ROOT = process.env.SHRED_ROOT || path.resolve(__dirname, '..');
const REPORT = process.env.EASE_REPORT || '', SHOTS = process.env.EASE_SHOTS || '';
const ONLY = (process.env.EASE_ONLY || 'fresh,active,taps').split(',');
let AXE = process.env.AXE_PATH; try { AXE ||= require.resolve('axe-core/axe.min.js'); } catch { /* reported below */ }
const AXE_SRC = AXE && fs.existsSync(AXE) ? fs.readFileSync(AXE, 'utf8') : null;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff': 'font/woff', '.woff2': 'font/woff2', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json' };
const KEY = 'shred_qk_v1', NOW = '2026-12-16T08:10:00+04:00'; // a Wednesday morning in Dubai: breakfast time, a training day
let fails = 0, n = 0;
const check = (name, ok, got) => { n++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : `  — ${String(got ?? '').slice(0, 500)}`}`); if (!ok) fails++; };
const out = { root: ROOT, at: NOW, screens: {}, taps: {}, errors: [] };

/* ---------- runs in the page: measures what a person can see right now ---------- */
function measure(opts) {
  const W = window.innerWidth, H = window.innerHeight, light = !!opts.light;
  const wrap = [...document.querySelectorAll('.sheet-wrap, dialog[open], .overlay, #welcome')].filter(e => !e.hidden && e.getClientRects().length && getComputedStyle(e).display !== 'none' && getComputedStyle(e).visibility !== 'hidden').pop() || null;
  const scopeEls = wrap ? [wrap] : [...document.querySelectorAll('.screen.on, body > header, .app > header, .topbar, .tabs')];
  const inScope = el => scopeEls.some(s => s.contains(el));
  const vis = el => { if (!el.getClientRects().length) return false; const r = el.getBoundingClientRect(), cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && +cs.opacity !== 0 && !el.closest('[hidden]') && (!el.checkVisibility || el.checkVisibility()); };
  const name = el => { const id = el.id ? `#${el.id}` : '', cls = !id && el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : '';
    const txt = (el.getAttribute('aria-label') || el.textContent || el.value || el.placeholder || el.name || '').trim().replace(/\s+/g, ' ').slice(0, 28); return `${el.tagName.toLowerCase()}${id}${cls}${txt ? ` "${txt}"` : ''}`; };
  const inScroller = el => { for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) { const o = getComputedStyle(p).overflowX; if (o === 'auto' || o === 'scroll' || o === 'hidden' || o === 'clip') return true; } return false; };
  const isFixed = el => { for (let p = el; p && p !== document.body; p = p.parentElement) { const ps = getComputedStyle(p).position; if (ps === 'fixed' || ps === 'sticky') return true; } return false; };
  const accName = el => { const lb = el.getAttribute('aria-labelledby'); const byId = lb ? lb.split(/\s+/).map(i => document.getElementById(i)?.textContent || '').join(' ').trim() : '';
    return (el.getAttribute('aria-label') || byId || el.textContent || el.getAttribute('title') || el.querySelector?.('img[alt]')?.alt || el.querySelector?.('svg[aria-label]')?.getAttribute('aria-label') || el.querySelector?.('title')?.textContent || (el.tagName === 'INPUT' ? el.value : '') || '').trim(); };
  const res = { scope: wrap ? (wrap.id || wrap.className) : (document.querySelector('.screen.on')?.id || '?'), overflowPx: Math.max(0, document.scrollingElement.scrollWidth - W), wide: [], targets: [], tinyText: [], clipped: [], overlap: [], noName: [], noLabel: [], primaries: { max: 0, labels: [] }, deadEnd: null, empty: [], underBar: [] };
  const all = scopeEls.flatMap(s => [s, ...s.querySelectorAll('*')]).filter(vis);
  // overflow and clipping
  for (const el of all) {
    const r = el.getBoundingClientRect();
    if ((r.right > W + 1 || r.left < -1) && !inScroller(el) && getComputedStyle(el).position !== 'fixed' && r.width < W * 3) res.wide.push(`${name(el)} (${Math.round(r.left)}…${Math.round(r.right)} of ${W})`);
    const own = [...el.childNodes].some(nd => nd.nodeType === 3 && nd.textContent.trim().length > 1);
    if (own && r.width > 2 && r.height > 2) { const cs = getComputedStyle(el), hidX = ['hidden', 'clip'].includes(cs.overflowX), hidY = ['hidden', 'clip'].includes(cs.overflowY);
      if (hidX && el.scrollWidth > el.clientWidth + 1 && cs.textOverflow !== 'ellipsis') res.clipped.push(`${name(el)} (sideways, ${el.scrollWidth - el.clientWidth}px lost)`);
      else if (hidY && el.scrollHeight > el.clientHeight + 3 && !cs.webkitLineClamp?.match?.(/\d/) && cs.display !== 'inline') res.clipped.push(`${name(el)} (height, ${el.scrollHeight - el.clientHeight}px lost)`); }
  }
  // controls
  const ctl = all.filter(el => el.matches('button, a[href], input:not([type=hidden]), select, textarea, summary, [role=button]') && !el.disabled
    // 31 Dec 2026: a stored value behind one-tap buttons (js/cycle/ui.js drawPicks) is not a control: it must be all three of
    // hidden from screen readers, out of the tab order and closed to touch. Its buttons are measured here like any other.
    && !(el.closest('[aria-hidden=true]') && el.tabIndex === -1 && getComputedStyle(el).pointerEvents === 'none'));
  const boxes = [];
  for (const el of ctl) {
    const t = (el.type === 'checkbox' || el.type === 'radio') && el.closest('label') ? el.closest('label') : el;
    const inline = el.tagName === 'A' && getComputedStyle(el).display === 'inline' && el.parentElement && /^(P|LI|SPAN|SMALL|TD|DD|DIV|FIGCAPTION)$/.test(el.parentElement.tagName) && el.parentElement.textContent.trim().length > el.textContent.trim().length + 8;
    const r = t.getBoundingClientRect();
    // The app widens small links and chips with an invisible ::after (css/styles.css ".linkbtn::after ... inset: -6px -4px"):
    // a tap there still reaches the button, so the hit area is the box plus that overhang.
    let hw = r.width, hh = r.height;
    for (const ps of ['::before', '::after']) { const q = getComputedStyle(t, ps); if (q.content === 'none' || q.position !== 'absolute' || q.pointerEvents === 'none') continue;
      const n = v => { const x = parseFloat(v); return Number.isFinite(x) && x < 0 ? -x : 0; }; hw = Math.max(hw, r.width + n(q.left) + n(q.right)); hh = Math.max(hh, r.height + n(q.top) + n(q.bottom)); }
    if (!inline && (hw < 43.5 || hh < 43.5)) res.targets.push(`${name(el)} ${Math.round(hw)}×${Math.round(hh)}`);
    boxes.push({ el, r, fixed: isFixed(el) });
    if (el.matches('button, a[href], [role=button], summary') && !accName(el)) res.noName.push(name(el));
    if (el.matches('input, select, textarea') && !['button', 'submit', 'reset', 'image'].includes(el.type)) {
      const lab = el.getAttribute('aria-label') || (el.getAttribute('aria-labelledby') && document.getElementById(el.getAttribute('aria-labelledby').split(/\s+/)[0])?.textContent) || (el.id && document.querySelector(`label[for="${CSS.escape(el.id)}"]`)?.textContent) || el.closest('label')?.textContent || el.getAttribute('title') || '';
      if (!lab.trim()) res.noLabel.push(name(el));
    }
  }
  if (!light) {
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i], b = boxes[j]; if (a.fixed !== b.fixed || a.el.contains(b.el) || b.el.contains(a.el)) continue;
      if ((a.el.closest('label') && a.el.closest('label') === b.el.closest('label'))) continue;
      if ((a.el.matches('.tw-tag') && b.el.id === 'twinOpen') || (b.el.matches('.tw-tag') && a.el.id === 'twinOpen')) continue; // 27 Dec 2026, deliberate: a body part's tag sits on the twin picture by design; the tag is on top
      { // 28 Dec 2026, deliberate: "Add my photo" sits on the twin picture by design (the twin QK approved). Allowed only while a tap anywhere on it reaches it.
        const add = [a, b].find(x => x.el.id === 'twinAdd'), fig = [a, b].find(x => x.el.id === 'twinOpen');
        if (add && fig) { const r = add.el.getBoundingClientRect(), pts = [[0.5, 0.5], [0.1, 0.5], [0.9, 0.5], [0.5, 0.1], [0.5, 0.9]].map(([x, y]) => [r.left + r.width * x, r.top + r.height * y]).filter(([, y]) => y > 0 && y < innerHeight).map(([x, y]) => document.elementFromPoint(x, y)).filter(e => e && !e.closest('.tabs, .topbar, header'));
          if (pts.every(e => add.el.contains(e))) continue; } }
      { // 28 Dec 2026, deliberate (QK: "keep Start workout fixed at the bottom"): the list scrolls under this solid bar. Allowed only while a tap on Start reaches it and the other control scrolls clear of the bar.
        const st = [a, b].find(x => x.el.id === 'planStart' && x.el.closest('#ovStart')), other = st && (st === a ? b : a), sh = st?.el.closest('.sheet');
        if (sh && other.el.closest('.sheet') === sh) { const at = sh.scrollTop, bar = st.el.closest('#ovStart'), solid = !/rgba\([^)]*, ?0(\.\d+)?\)|transparent/.test(getComputedStyle(bar).backgroundColor), hit = document.elementFromPoint((st.r.left + st.r.right) / 2, (st.r.top + st.r.bottom) / 2);
          sh.scrollTop = 1e6; const clear = other.el.getBoundingClientRect().bottom <= bar.getBoundingClientRect().top + 1; sh.scrollTop = at;
          if (solid && clear && st.el.contains(hit)) continue; } }
      const w = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left), h = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
      if (w > 6 && h > 6) res.overlap.push(`${name(a.el)} over ${name(b.el)} (${Math.round(w)}×${Math.round(h)})`);
    }
    // text smaller than 12 px
    const tw = document.createTreeWalker(wrap || document.body, NodeFilter.SHOW_TEXT), seen = new Set();
    for (let nd = tw.nextNode(); nd; nd = tw.nextNode()) {
      const txt = nd.textContent.trim(); if (txt.length < 2) continue; const el = nd.parentElement; if (!el || !inScope(el) || !vis(el) || el.closest('svg, .sr, .sr-only, [aria-hidden=true]')) continue;
      const fs = parseFloat(getComputedStyle(el).fontSize); if (fs < 11.9) { const k = `${name(el).split(' "')[0]} ${fs.toFixed(1)}px "${txt.replace(/\s+/g, ' ').slice(0, 24)}"`; if (!seen.has(k)) { seen.add(k); res.tinyText.push(k); } }
    }
    // primary-styled buttons that can share one screen
    const tabsTop = (() => { const t = document.querySelector('.tabs'); return t && vis(t) && !wrap ? t.getBoundingClientRect().top : H; })();
    const prim = all.filter(el => el.matches('button.cta, a.cta, button.st-cta, a.st-cta') && !el.disabled && !el.matches('.st-urgent, .help-btn') && (() => { const cs = getComputedStyle(el), m = cs.backgroundColor.match(/[\d.]+/g) || []; return cs.backgroundImage !== 'none' || (m.length < 4 ? m.length === 3 : +m[3] > 0.5); })()).map(el => { const r = el.getBoundingClientRect(); return { top: r.top + scrollY, bottom: r.bottom + scrollY, label: (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 30) }; }).sort((a, b) => a.top - b.top);
    const win = Math.max(200, tabsTop - 70);
    for (let i = 0; i < prim.length; i++) { const grp = prim.filter(q => q.top >= prim[i].top && q.bottom - prim[i].top <= win); if (grp.length > res.primaries.max) res.primaries = { max: grp.length, labels: grp.map(g => g.label) }; }
    res.primaries.all = prim.map(q => q.label);
    // a way back
    const backRe = /(^|\b)(back|close|cancel|done|not now|skip|later|no thanks|home)(\b|$)|[‹×✕←]/i;
    const exits = ctl.filter(el => el.matches('.back, .sheet-back, [data-back], [data-close]') || backRe.test(accName(el)));
    const tabsShown = !wrap && !!document.querySelector('.tabs') && vis(document.querySelector('.tabs'));
    res.deadEnd = exits.length || tabsShown ? null : 'no Back, Close or tab bar on screen';
    res.exit = exits.length ? name(exits[0]) : tabsShown ? 'tab bar' : '';
    // empty states
    for (const el of all) {
      if (el.matches('.card, .st-card, .tile') && el.getBoundingClientRect().height > 24 && !el.textContent.trim() && !el.querySelector('img, svg, canvas, video, input, select, textarea')) res.empty.push(`blank card ${name(el)}`);
      if (!el.children.length && !el.closest('svg, input, select, textarea, button.st-chip, .st-day, [data-st-day], .fcal-d, option, .tabs, .wm-dash, .wordmark') ) {
        const t = el.textContent.trim();
        if (/^(0|0%|0\.0+|[-–—]|0 ?\/ ?0|0:00|0 ?(kg|kcal|g|ml|min|h|bpm|steps|pts|points))$/i.test(t)) { const ctx = (el.closest('.card, .st-card, section, li, dl, .wl-stats') || el.parentElement).textContent.trim().replace(/\s+/g, ' ').slice(0, 60); res.empty.push(`bare "${t}" in ${name(el).split(' "')[0]} · ${ctx}`); }
      }
    }
    // the last control must be able to scroll clear of the fixed tab bar
    if (tabsTop < H) { const docH = document.scrollingElement.scrollHeight, reach = docH - (H - tabsTop);
      for (const b of boxes) if (!b.fixed && b.r.bottom + scrollY > reach + 2) res.underBar.push(`${name(b.el)} (ends ${Math.round(b.r.bottom + scrollY - reach)}px under the tab bar at full scroll)`); }
  }
  for (const k of ['wide', 'targets', 'tinyText', 'clipped', 'overlap', 'noName', 'noLabel', 'empty', 'underBar']) res[k] = [...new Set(res[k])];
  return res;
}

(async () => {
  const b = await launch(), errs = [];
  async function open(tag) {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', timezoneId: 'Asia/Dubai', locale: 'en-GB' });
    // The shipped defaults: Studio look and the short sign-up (tests/browser.cjs pins the classic full path for older files).
    await c.addInitScript(() => { try { localStorage.setItem('shred_launch_flags_v1', JSON.stringify({ studioShell: true, shortPlan: true })); } catch {} });
    await c.addInitScript(() => document.addEventListener('DOMContentLoaded', () => { const s = +sessionStorage.getItem('ease_scale') || 1; if (s !== 1) { const e = document.createElement('style'); e.textContent = `html{font-size:${s * 100}% !important}`; document.head.appendChild(e); } }));
    await fixClock(c, NOW);
    await c.route('https://shred.local/**', r => { let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html'; const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
      r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' } }); });
    await c.route(/supabase\.co|fonts\.(googleapis|gstatic)\.com|openfoodfacts/, r => r.fulfill({ status: 200, body: '' }));
    const p = await c.newPage(); p.on('pageerror', e => errs.push(`${tag}: ${e.message}`)); p.on('dialog', d => d.accept());
    await p.goto('https://shred.local/'); await p.waitForFunction(() => window.__shred, null, { timeout: 90000 }).catch(() => {}); await p.waitForTimeout(600);
    return { c, p };
  }
  const wait = (p, ms) => p.waitForTimeout(ms);
  const vis = (p, sel) => p.locator(sel).first().isVisible().catch(() => false);
  const tapIf = async (p, sel) => { if (await vis(p, sel)) { await p.locator(sel).first().click({ timeout: 5000 }).catch(() => {}); await wait(p, 350); return true; } return false; };
  const closeSheets = p => p.evaluate(() => { for (const w of document.querySelectorAll('.sheet-wrap:not([hidden])')) { (w.querySelector('.sheet-back, [data-close]') || w).click(); if (!w.hidden) w.hidden = true; } });
  const reload = async (p, { w, h, scale }) => { await p.setViewportSize({ width: w, height: h }); await p.evaluate(s => sessionStorage.setItem('ease_scale', String(s)), scale); await p.reload(); await p.waitForFunction(() => window.__shred, null, { timeout: 90000 }).catch(() => {}); await wait(p, 700); };
  async function record(p, acct, mode, label, { light = false, axe = false } = {}) {
    await wait(p, 450);
    try {
      const m = await p.evaluate(measure, { light });
      if (axe && AXE_SRC) {
        if (!(await p.evaluate(() => !!window.axe))) await p.evaluate(AXE_SRC);
        m.contrast = await p.evaluate(async () => { const sc = [...document.querySelectorAll('.sheet-wrap, #welcome')].filter(e => !e.hidden && e.getClientRects().length).pop() || document;
          const r = await axe.run(sc, { runOnly: ['color-contrast'] }); return r.violations.flatMap(v => v.nodes.map(nd => `${nd.target.join(' ').slice(0, 60)} ${(nd.any[0]?.data?.contrastRatio ?? '?')}:1 "${(nd.html.replace(/<[^>]+>/g, ' ').trim().replace(/\s+/g, ' ')).slice(0, 24)}"`)); });
      }
      ((out.screens[acct] ||= {})[mode] ||= {})[label] = m;
      if (SHOTS && mode === '390') { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, `${acct}-${label.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.png`), fullPage: !m.scope.match(/sheet|rsheet|welcome/i) }); }
    } catch (e) { out.errors.push(`${acct} ${mode} ${label}: ${e.message.split('\n')[0]}`); }
  }

  /* ---------- the screens a member meets, in the order they meet them ---------- */
  const goTab = async (p, t) => { await closeSheets(p); await p.evaluate(t => window.__shred.tab(t), t); await wait(p, 500); await p.evaluate(() => scrollTo(0, 0)); };
  const SCREENS = [
    ['Home', p => goTab(p, 'today')],
    ['Training', p => goTab(p, 'train')],
    ['Nutrition', p => goTab(p, 'food')],
    ['Longevity', p => goTab(p, 'longevity')],
    ['Mind', p => goTab(p, 'brain')],
    ['Home: morning check-in sheet', async p => { await goTab(p, 'today'); await p.evaluate(() => document.querySelector('#morningCheck')?.click()); await wait(p, 300); }],
    ['Workout: start sheet', async p => { await goTab(p, 'train'); if (!(await tapIf(p, '#train [data-st-logset]'))) await tapIf(p, '#nextBtn'); await wait(p, 500); }],
    // Starting a workout changes what Home shows afterwards, so the saved state is put back once this screen is measured.
    ['Workout (logging sets)', async p => { await closeSheets(p); await goTab(p, 'train'); p.__stash = await p.evaluate(K => localStorage.getItem(K), KEY); if (!(await tapIf(p, '#train [data-st-logset]'))) await tapIf(p, '#nextBtn'); await wait(p, 500); await tapIf(p, '#planStart'); await wait(p, 900); }],
    ['Nutrition: Log a meal open', async p => { await goTab(p, 'food'); await tapIf(p, '#food [data-st-log]'); }],
    ['Nutrition: add by hand sheet', async p => { await goTab(p, 'food'); await p.evaluate(() => document.querySelector('#foodManual')?.click()); await wait(p, 300); }],
    ['Blood results', p => goTab(p, 'bloods')],
    ['Rehab', p => goTab(p, 'rehab')],
    ['Cycle', p => goTab(p, 'cycle')],
    ['Me (progress and settings)', p => goTab(p, 'progress')],
    ['Help now', p => goTab(p, 'help')],
    ['Peace', p => goTab(p, 'calm')],
    ['Talk to QK', async p => { await goTab(p, 'today'); await tapIf(p, '#talkBtn'); await wait(p, 300); }],
  ];
  async function sweep(p, acct) {
    for (const [mode, vp, o] of [['390', { w: 390, h: 844, scale: 1 }, { axe: true }], ['320', { w: 320, h: 568, scale: 1 }, { light: true }], ['390 large text', { w: 390, h: 844, scale: 1.3 }, { light: true }]]) {
      await reload(p, vp);
      for (const [label, go] of SCREENS) { try { await go(p); } catch (e) { out.errors.push(`${acct} ${mode} ${label} (opening): ${e.message.split('\n')[0]}`); } await record(p, acct, mode, label, o);
        if (p.__stash) { await p.evaluate(([K, v]) => localStorage.setItem(K, v), [KEY, p.__stash]); p.__stash = null; await reload(p, vp); } }
      await closeSheets(p); await goTab(p, 'today');
    }
    await reload(p, { w: 390, h: 844, scale: 1 });
  }

  /* ---------- NEW account: sign-up, screen by screen, then every screen ---------- */
  let fresh;
  if (ONLY.includes('fresh') || ONLY.includes('active') || ONLY.includes('taps')) {
    fresh = await open('new');
    const { p } = fresh, cl = async s => { await p.click(s, { timeout: 15000 }); await wait(p, 300); };
    const signup = async (mode, o) => {
      await record(p, 'sign-up', mode, '1 Welcome', o); await cl('#obMake');
      await p.fill('#aboutName', 'Sara'); await cl('#aboutYou [data-about=gender][data-val=woman]'); await p.fill('#aboutYears', '31'); await p.dispatchEvent('#aboutYears', 'change');
      await record(p, 'sign-up', mode, '2 About you', o); await cl('#aboutNext');
      await record(p, 'sign-up', mode, '3 Main goal', o); await cl('#obAreas [data-main=lose]'); // 27 Dec 2026 (QK approved the new flow)
      await record(p, 'sign-up', mode, '4 Anything else', o); await cl('#obAddsBox [data-faddgo]');
      await record(p, 'sign-up', mode, '4a Your week', o); await cl('#obTrainNext');
      // 23 Dec 2026 (audit fixes): About you needs a gender and an age, and one health step (conditions, then a safety check) comes before the plan.
      // 23 Dec 2026 (female brief, deliberate): an adult woman is shown the optional Cycle & life stage card first. It is measured as its own screen, then skipped.
      await record(p, 'sign-up', mode, '4b Cycle and life stage (optional)', o); await cl('#obHealth [data-lc=skip]');
      await record(p, 'sign-up', mode, '5 Health question', o); await cl('#obHealth [data-hpc=none]');
      await record(p, 'sign-up', mode, '6 Safety check', o); await cl('#obHealth [data-hps=none]');
      await record(p, 'sign-up', mode, '7 Your plan', o);
    };
    try {
      // Sign-up is measured three times (it has no saved state to reload into): 320, large text, then 390 to finish.
      await reload(p, { w: 320, h: 568, scale: 1 }); await signup('320', { light: true });
      await p.evaluate(() => localStorage.clear()); await reload(p, { w: 390, h: 844, scale: 1.3 }); await p.evaluate(() => localStorage.setItem('shred_launch_flags_v1', JSON.stringify({ studioShell: true, shortPlan: true }))); await signup('390 large text', { light: true });
      await p.evaluate(() => localStorage.clear()); await reload(p, { w: 390, h: 844, scale: 1 }); await signup('390', { axe: true });
      await cl('#obDone'); await wait(p, 900);
      await p.waitForFunction(K => localStorage.getItem(K), KEY, { timeout: 20000 });
    } catch (e) { out.errors.push(`sign-up: ${e.message.split('\n')[0]}`); check('sign-up: reached Home', false, e.message); }
    if (ONLY.includes('fresh')) await sweep(p, 'new');
  }

  /* ---------- ACTIVE account: the same person three weeks in ---------- */
  if (fresh && (ONLY.includes('active') || ONLY.includes('taps'))) {
    const { p } = fresh;
    try {
      await p.evaluate(() => window.__shred.tab('cycle')); await wait(p, 600);
      if (await vis(p, '[data-cyexplore]')) { await p.click('[data-cyexplore]'); await wait(p, 500); }
      if (await vis(p, '#cyAgree')) { await p.check('#cyAgree'); await p.click('[data-act=consent]'); await wait(p, 500); }
      await p.evaluate(async () => {
        const today = (() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; })();
        const S = await import('/js/cycle/store.js'), M = await import('/js/cycle/model.js'), D = await import('/js/cycle/dates.js');
        const repo = await S.openCycleRepo({ storage: S.indexedDbStorage(), keys: S.indexedDbKeys(), userId: localStorage.getItem('shred_cycle_uid') });
        await repo.update(s => { const last = D.addDays(today, -28), starts = Array.from({ length: 5 }, (_, i) => D.addDays(last, -29 * (4 - i))); for (const st of starts) { M.logPeriodStart(s, st, { today }); const pr = s.periods.find(x => x.start === st); if (pr) M.logPeriodEnd(s, pr.id, D.addDays(st, 4), { today }); } });
      }).catch(e => out.errors.push(`cycle seed: ${e.message.split('\n')[0]}`));
      await p.evaluate(K => {
        const S = JSON.parse(localStorage.getItem(K)), D = 864e5, now = Date.now();
        if (S.program) { S.program.start = now - 21 * D; S.program.blockStart = now - 21 * D; S.program.log = [0, 2, 4, 7, 9, 11, 14, 16].map((k, i) => ({ day: i % 4, at: now - (21 - k) * D })); }
        S.moodLog = [1, 2, 3, 5, 6, 8, 9, 12].map(k => { const d = new Date(now - k * D); return { day: d.toISOString().slice(0, 10), at: +d, mood: 2 + (k % 4), energy: 1 + (k % 3) }; });
        S.profile = { ...S.profile, weightKg: 64, heightCm: 163, sex: 'female', dietGoal: 'lose' };
        S.food ||= {}; S.food.log ||= [];
        for (let k = 1; k <= 5; k++) { const at = new Date(now - k * D); at.setHours(8, 5, 0, 0);
          S.food.log.push({ id: `eb${k}`, at: +at, meal: 'Breakfast', source: 'search', ref: { t: 'dish', id: 'anda_paratha' }, opts: { servings: 1 }, name: 'Anda paratha', label: '1 paratha', kcal: 330, protein: 11, carbs: 30, fat: 18 });
          S.food.log.push({ id: `el${k}`, at: +at + 5 * 3600e3, meal: 'Lunch', source: 'search', ref: { t: 'dish', id: 'chicken_biryani' }, opts: { servings: 1 }, name: 'Chicken biryani', label: '1 plate', kcal: 520, protein: 24, carbs: 62, fat: 18 }); }
        S.longevity ||= {};
        S.longevity.bloods = [
          { id: 'ldl', si: 3.6, value: 3.6, unit: 'mmol/L', at: now - 40 * D, lo: null, hi: 3, via: 'report', confirmed: true, source: 'City Lab' },
          { id: 'ldl', si: 3.1, value: 3.1, unit: 'mmol/L', at: now - 3 * D, lo: null, hi: 3, via: 'typed', confirmed: true },
          { id: 'hdl', si: 1.4, value: 1.4, unit: 'mmol/L', at: now - 3 * D, via: 'typed', confirmed: true },
          { id: 'hba1c', si: 5.7, value: 5.7, unit: '%', at: now - 3 * D, via: 'typed', confirmed: true }];
        const start = now - 26 * D; S.rehab ||= {};
        S.rehab.active = { cond: 'hamstring', startedAt: start, phase: 1, phaseStartedAt: now - 20 * D, injured: 'R', postOp: false, diagnosed: true, acts: [], psfs: [{ at: start, score: 5, ratings: [5] }], usualMorning: 2,
          checkins: Array.from({ length: 9 }, (_, i) => ({ at: start + (i * 2 + 1) * D, during: 2, after: 2 })), tests: [], notes: [], consult: null, painLimit: 3, doseLevel: 1, sessionsPerWeek: 2, lastReassessAt: start };
        localStorage.setItem(K, JSON.stringify(S));
      }, KEY);
      await reload(p, { w: 390, h: 844, scale: 1 });
    } catch (e) { out.errors.push(`active seed: ${e.message.split('\n')[0]}`); }
    if (ONLY.includes('active')) await sweep(p, 'active');

    /* ---------- taps for the six daily jobs, from Home, with real taps ---------- */
    if (ONLY.includes('taps')) {
      const S = () => p.evaluate(K => JSON.parse(localStorage.getItem(K) || '{}'), KEY);
      const outline = () => p.evaluate(() => { const v = el => el.getClientRects().length && !el.closest('[hidden]') && getComputedStyle(el).visibility !== 'hidden'; const w = [...document.querySelectorAll('.sheet-wrap')].filter(e => !e.hidden).pop();
        return `[${document.querySelector('.screen.on')?.id}${w ? ' + sheet ' + w.id : ''}] ` + [...(w || document.querySelector('.screen.on')).querySelectorAll('button, a[href], summary')].filter(v).slice(0, 40).map(e => `${e.id ? '#' + e.id : ''}${[...e.attributes].filter(a => a.name.startsWith('data-')).map(a => `[${a.name}=${a.value.slice(0, 18)}]`).join('')}"${(e.textContent || e.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 22)}"`).join(' · '); });
      // steps: [what the member taps, candidate selectors]; a step whose control is not on screen is not a tap.
      async function job(id, title, steps, done) {
        await closeSheets(p); await p.evaluate(() => window.__shred.tab('today')); await wait(p, 600); await p.evaluate(() => scrollTo(0, 0));
        const before = await S(), pathTaken = []; let taps = 0, scroll = 0, stuck = '';
        for (const [what, sels, optional] of steps) {
          // 23 Dec 2026: a step may be an action that is not one tap on one control (four sliders). It returns how many touches it took.
          if (typeof sels === 'function') { const n = await sels().catch(e => { stuck = `"${what}" failed: ${e.message.split('\n')[0]}`; return 0; }); if (stuck) break; taps += n; pathTaken.push(what); await wait(p, 300); continue; }
          let hit = null; for (const s of sels) if (await vis(p, s)) { hit = s; break; }
          if (!hit) { if (!optional) { stuck = `"${what}" was not on screen. ${await outline()}`; break; } continue; }
          const y = await p.locator(hit).first().evaluate(el => Math.max(0, Math.round(el.getBoundingClientRect().bottom + scrollY - (document.querySelector('.tabs')?.getBoundingClientRect().top || innerHeight)))); if (y > 0) scroll += y;
          await p.locator(hit).first().click({ timeout: 8000 }).catch(e => { stuck = `tap on "${what}" failed: ${e.message.split('\n')[0]}`; }); if (stuck) break;
          taps++; pathTaken.push(what); await wait(p, 700);
        }
        const after = await S(), ok = !stuck && await done(before, after);
        out.taps[id] = { title, taps, path: pathTaken, scrollPx: scroll, ok: !!ok, note: stuck || (ok ? '' : `ended at ${await outline()}`) };
        console.log(`taps ${id} ${title}: ${taps} tap${taps === 1 ? '' : 's'} (${pathTaken.join(' → ')})${scroll ? `, ${scroll}px of scrolling` : ''}${ok ? '' : '  NOT COMPLETED: ' + out.taps[id].note}`);
      }
      const today0 = () => new Date(NOW).setHours(0, 0, 0, 0);
      // Rehab takes over Home's main button when a plan is active, so the other five jobs are counted for a member
      // without one, and the rehab job with it put back.
      const withRehab = await p.evaluate(K => localStorage.getItem(K), KEY);
      await p.evaluate(K => { const S = JSON.parse(localStorage.getItem(K)); if (S.rehab) S.rehab.active = null; localStorage.setItem(K, JSON.stringify(S)); }, KEY);
      await reload(p, { w: 390, h: 844, scale: 1 });
      // Cycle, Studio card: "Open your log" must only open the log. Before 22 Dec 2026 it also pressed the Today button,
      // which saves a period start or end.
      // It runs before the period job, while the Today button ("My period started today") is still there to be pressed by mistake.
      try { await closeSheets(p); await goTab(p, 'cycle'); await wait(p, 600);
        const read = () => p.evaluate(() => ({ btn: document.querySelector('#cyTodayBtn')?.textContent || '', line: document.querySelector('#cyTodayLine')?.textContent || '', toast: [...document.querySelectorAll('.toast, #toast')].map(t => t.textContent).join(' ') }));
        const b4 = await read(); const had = await tapIf(p, '#cycle [data-st=gap-act]'); await wait(p, 900); out.cycleOpenLog = { had, gone: await p.evaluate(() => !!document.querySelector('#cycleRoot')?.textContent.trim() && !document.querySelector('#cycle [data-st=gap-act]') /* 31 Dec 2026: the card's last line left Cycle too (fe316b62), so 'gone' means no such button and the log's own page drawn */), before: b4, after: await read() };
      } catch (e) { out.errors.push(`cycle open-log probe: ${e.message.split('\n')[0]}`); }
      await job('set', 'Log a set in today\'s workout', [['Start today\'s workout', ['#today [data-st-act]', '#hwStart']], ['Start workout', ['#planStart'], true], ['Log set', ['#workout [data-st-logset]', '#workout [data-wltick]']]],
        (a, z) => JSON.stringify(z) !== JSON.stringify(a));
      await p.evaluate(([K, v]) => { const S = JSON.parse(v); if (S.rehab) S.rehab.active = null; localStorage.setItem(K, JSON.stringify(S)); }, [KEY, withRehab]); await reload(p, { w: 390, h: 844, scale: 1 });
      await job('checkin4', 'Answer the morning check-in (all four questions)', [['Full check-in', ['#morningCheck']],
        // 23 Dec 2026: since QK's 22 Dec decision (only full answers count for weekly Recovery) Save keeps nothing until a
        // slider is moved, so the job now moves all four, as a member does. One touch each.
        ['Move the four sliders', async () => { for (const id of ['rdS', 'rdF', 'rdT', 'rdM']) await p.locator('#' + id).evaluate(el => { el.value = String(Math.min(+el.max || 5, (+el.value || 3) + 1)); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); }); return 4; }],
        ['Save', ['#rdSave']]], (a, z) => JSON.stringify(z.readiness) !== JSON.stringify(a.readiness) || JSON.stringify(z.checks) !== JSON.stringify(a.checks) || JSON.stringify(z) !== JSON.stringify(a));
      await p.evaluate(([K, v]) => { const S = JSON.parse(v); if (S.rehab) S.rehab.active = null; localStorage.setItem(K, JSON.stringify(S)); }, [KEY, withRehab]); await reload(p, { w: 390, h: 844, scale: 1 });
      await job('checkin', 'Answer the morning check-in (one tap)', [['OK (how do you feel today?)', ['#readyCard [data-feel=ok]', /* 28 Dec 2026: Studio asks it in the top card; still one tap, and it must still save */ '#today [data-st-feel=ok]']]], (a, z) => JSON.stringify(z) !== JSON.stringify(a));
      await job('breakfast', 'Log a usual breakfast', [['Nutrition tab', ['.tabs [data-tab=food]']], /* 22 Dec 2026 (design pass 2): the optional "Log a meal" tap is gone from this path; the usual-meal chips now sit at the top of Nutrition and are tapped directly. The job still has to add a meal to today's log. */ ['The usual breakfast chip', ['#foodQuick [data-qusual]', '#foodQuick [data-qyest]', '#foodQuick [data-qday]']]],
        (a, z) => (z.food?.log || []).filter(e => e.at >= today0()).length > (a.food?.log || []).filter(e => e.at >= today0()).length);
      await job('period', 'Log a period day', [['Cycle card on Home', ['#hcAct', '#homeCycle .hc-open']], ['Period started', ['#cyTodayBtn', '#cycle [data-act=logStart]', '#cycle [data-act=logStartOn]'], true]], async () => /day 1\b|period (started|logged)|on your period|undo/i.test(await p.evaluate(() => (document.querySelector('.screen.on')?.id === 'cycle' ? document.querySelector('#cycle').innerText : document.querySelector('#homeCycle')?.innerText || '') + ' ' + (document.querySelector('.toast, #toast')?.innerText || ''))));
      await job('bloods', 'Open the latest blood result', [['Longevity tab', ['.tabs [data-tab=longevity]']], ['Blood results', ['#longevity [data-stgo=bloods]', '#lgBio [data-bio=bloods]']]], async () => (await p.evaluate(() => document.querySelector('.screen.on')?.id === 'bloods' && /LDL/i.test(document.querySelector('#bloods').innerText))));
      await p.evaluate(([K, v]) => localStorage.setItem(K, v), [KEY, withRehab]); await reload(p, { w: 390, h: 844, scale: 1 });
      await job('rehab', 'Start today\'s rehab session', [['Open rehab (Home\'s main button)', ['#today [data-st-act=rehab]', '#today [data-st-go=rehab]', '#rehabToday']], ['Start with the first exercise', ['#rsStart', '#rehabActive .cta'], true]], async () => (await p.evaluate(() => document.querySelector('.screen.on')?.id)) !== 'today');
      for (const id of Object.keys(out.taps)) console.log(`  end of ${id}: ${out.taps[id].note || 'completed'}`);
    }
  }
  if (fresh) await fresh.c.close();
  await b.close();

  /* ---------- totals, and the report ---------- */
  const KINDS = ['targets', 'tinyText', 'wide', 'clipped', 'overlap', 'noName', 'noLabel', 'contrast', 'empty', 'underBar'];
  const totals = {};
  for (const [acct, modes] of Object.entries(out.screens)) for (const [mode, scr] of Object.entries(modes)) for (const [label, m] of Object.entries(scr)) {
    const t = (totals[`${acct} · ${mode}`] ||= { screens: 0, deadEnds: 0, multiPrimary: 0, overflowScreens: 0 }); t.screens++;
    for (const k of KINDS) t[k] = (t[k] || 0) + (m[k]?.length || 0);
    if (m.deadEnd) t.deadEnds++; if ((m.primaries?.max || 0) > 1) t.multiPrimary++; if (m.overflowPx > 1 || m.wide.length) t.overflowScreens++;
  }
  out.totals = totals; out.jsErrors = errs;
  console.log('\nTotals (findings summed over screens):'); for (const [k, t] of Object.entries(totals)) console.log(`  ${k}: ${JSON.stringify(t)}`);
  if (out.errors.length) console.log('\nCould not measure:\n  ' + out.errors.join('\n  '));
  if (REPORT) { fs.mkdirSync(path.dirname(REPORT), { recursive: true }); fs.writeFileSync(REPORT, JSON.stringify(out, null, 1)); console.log(`report: ${REPORT}`); }

  /* ---------- the regression checks: what this pass fixed must stay fixed ---------- */
  const scr = (acct, mode, label) => out.screens[acct]?.[mode]?.[label];
  check('the audit ran: sign-up, the new account and the active account were measured', Object.keys(out.screens['sign-up']?.['390'] || {}).length === 9 /* 27 Dec 2026 (new flow): 9, was 8; "Anything else?" and "Your week" replace one screen. */ /* 23 Dec 2026: was 5; the health question and the safety check are two more views. 25 Dec 2026 (female brief, deliberate): 8, was 7; the optional Cycle & life stage card ('4b') is measured as its own view */ && (!ONLY.includes('fresh') || Object.keys(out.screens.new?.['390'] || {}).length === SCREENS.length) && (!ONLY.includes('active') || Object.keys(out.screens.active?.['390'] || {}).length === SCREENS.length), JSON.stringify(out.errors));
  check('no JavaScript errors during the audit', errs.length === 0, errs.slice(0, 4).join(' | '));
  require('./ease-audit-rules.cjs')({ check, scr, out, SCREENS: SCREENS.map(s => s[0]), ONLY });
  console.log(fails ? `${fails} FAILED of ${n}` : `ALL PASS (${n})`); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
