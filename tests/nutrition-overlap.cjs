// Nutrition summary overlap (QK UX & retention master brief, 16 Dec 2026, P0 §4). Failing-first browser regression.
// Layout fixtures only, never shown to a client: 2,580/2,400 kcal, 185/160 g protein, 310/260 g carbs, 108/80 g fat,
// 32/30 g fibre, reached by adding food one entry at a time so the counts cross 999 → 1,000 and 99 → 100.
// The check uses each text node's own rectangles (Range.getClientRects), every clipping ancestor and every
// neighbouring text or control, not document scrollWidth. Fonts from Google are blocked, so the fallback font is used
// (the failing case QK saw on a phone before the web font loads).
// Run: NODE_PATH=…/node_modules node tests/nutrition-overlap.cjs   (SHOTS=1 also saves before/after screenshots)
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
let fails = 0, passes = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + String(typeof detail === 'string' ? detail : JSON.stringify(detail)).slice(0, 400) : ''}`); ok ? passes++ : fails++; };
const SHOTS = process.env.SHOTS ? path.join(ROOT, 'docs/ux-retention/shots', process.env.SHOTS) : null;

// Target 2,400 kcal is reached with kcalAdjust on a real profile; the macro targets are whatever the app derives from it.
const STEPS = [ // cumulative food added, one entry at a time
  { kcal: 640, protein: 45, carbs: 70, fat: 22, fibre: 8 },
  { kcal: 380, protein: 40, carbs: 40, fat: 10, fibre: 6 },  // 1,020 kcal (999 → 1,000), protein 85
  { kcal: 760, protein: 40, carbs: 110, fat: 30, fibre: 10 }, // 1,780 kcal, protein 125 (99 → 100), carbs 220
  { kcal: 800, protein: 60, carbs: 90, fat: 46, fibre: 8 },   // 2,580 kcal, 185 g, 310 g, 108 g, 32 g
];

async function open(b, { w = 390, h = 844, scale = 1, ur = false } = {}) {
  const c = await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block' });
  await c.route('https://shred.local/**', r => { let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html'; const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); });
  await c.route(/supabase\.co|fonts\.(googleapis|gstatic)|openfoodfacts/, r => r.fulfill({ status: 200, body: '' }));
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.clock.install({ time: new Date('2026-12-15T20:00:00+04:00') });
  await p.goto('https://shred.local/'); await p.waitForTimeout(800);
  for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p); await p.waitForTimeout(400); }
  // Profile: a 34-year-old man, maintain. kcalAdjust moves the day's target to exactly 2,400 (training-day shift off).
  await p.evaluate(async ({ ur }) => {
    const S = JSON.parse(localStorage.getItem('shred_qk_v1'));
    Object.assign(S.profile, { weightKg: 80, heightCm: 178, age: 34, sex: 'male', dietGoal: 'maintain', trainShift: 'off', kcalAdjust: 0 });
    S.food ||= {}; S.food.log = []; if (ur) S.food.lang = 'ur';
    const N = await import('/js/nutrition.js'); const base = N.targets(S.profile).kcal; S.profile.kcalAdjust = 2400 - base;
    localStorage.setItem('shred_qk_v1', JSON.stringify(S)); }, { ur });
  await p.reload(); await p.waitForTimeout(700);
  if (scale !== 1) await p.addStyleTag({ content: `html{font-size:${scale * 100}% !important}` });
  await p.click('.tabs [data-tab=food]'); await p.waitForTimeout(500);
  return { c, p, errs };
}

// Adds one food entry through app state and re-renders through the app's own renderFood (same module instance).
async function add(p, i) {
  await p.evaluate(async ({ e, i }) => {
    const S = window.__shred.S; S.food.log.push({ ref: { t: 'bc', id: 'layout-fixture' }, opts: {}, source: 'fixture', id: 'fx' + i, at: Date.now() - (5 - i) * 60000, name: 'Layout fixture ' + (i + 1), label: '1 portion', kcal: e.kcal, protein: e.protein, carbs: e.carbs, fat: e.fat, fibre: e.fibre, low: e.kcal - 30, high: e.kcal + 30, meal: 'Dinner' });
    localStorage.setItem('shred_qk_v1', JSON.stringify(S)); const F = await import('/js/food.js'); F.renderFood();
  }, { e: STEPS[i], i });
  await p.waitForTimeout(150);
}

// The geometry audit: every visible text node inside the summary must sit inside its own element, inside every
// clipping ancestor, inside the viewport horizontally, never under the sticky tab bar while it is meant to be read,
// and never intersect another text node or control. Bars stay inside their tracks.
async function audit(p) {
  return p.evaluate(() => {
    const root = document.querySelector('#foodToday'); if (!root) return { problems: ['no #foodToday'] };
    const problems = [], boxes = [];
    const clipAnc = el => { const out = []; for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) { const cs = getComputedStyle(a); if (/(hidden|clip|auto|scroll)/.test(cs.overflowX + cs.overflowY)) out.push(a); } return out; };
    const name = el => (el.id ? '#' + el.id : '') + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).join('.') : '') || el.tagName;
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n;
    while ((n = w.nextNode())) {
      if (!n.textContent.trim()) continue; const el = n.parentElement; const cs = getComputedStyle(el);
      if (cs.visibility === 'hidden' || el.closest('[hidden]') || !el.getClientRects().length) continue;
      // Exempt, with reason: the optional protein-idea chips are a deliberate sideways scroller of buttons
      // (.chips-scroll), not required values; their own test is food.e2e.cjs.
      if (el.closest('.chips-scroll')) continue;
      const r = document.createRange(); r.selectNodeContents(n);
      for (const q of r.getClientRects()) {
        if (q.width < 0.5) continue;
        const t = n.textContent.trim().slice(0, 30);
        if (q.left < -0.5 || q.right > innerWidth + 0.5) problems.push(`off screen: "${t}" ${Math.round(q.left)}–${Math.round(q.right)}`);
        for (const a of clipAnc(el)) { const b = a.getBoundingClientRect(); if (q.left < b.left - 0.5 || q.right > b.right + 0.5 || q.top < b.top - 0.5 || q.bottom > b.bottom + 0.5) problems.push(`clipped by ${name(a)}: "${t}"`); }
        // the text's own block (cell) must contain it: overflowing a 1fr grid cell into the neighbour is the reported bug
        const cell = el.closest('.mcell, .food-sum > div, .mbar, .vt') || el; const cb = cell.getBoundingClientRect();
        if (q.left < cb.left - 0.5 || q.right > cb.right + 0.5) problems.push(`outside its own box ${name(cell)}: "${t}" ${Math.round(q.left)}–${Math.round(q.right)} vs ${Math.round(cb.left)}–${Math.round(cb.right)}`);
        boxes.push({ t, q: { l: q.left, r: q.right, t: q.top, b: q.bottom }, el });
      }
      if (cs.textOverflow === 'ellipsis' && el.scrollWidth > el.clientWidth + 1) problems.push(`ellipsis hides digits: "${el.textContent.trim().slice(0, 30)}"`);
    }
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i], b = boxes[j]; if (a.el === b.el || a.el.contains(b.el) || b.el.contains(a.el)) continue;
      const ix = Math.min(a.q.r, b.q.r) - Math.max(a.q.l, b.q.l), iy = Math.min(a.q.b, b.q.b) - Math.max(a.q.t, b.q.t);
      if (ix > 1 && iy > 1) problems.push(`text collision: "${a.t}" × "${b.t}"`);
    }
    for (const ctl of root.querySelectorAll('button, a, input, select')) { const c = ctl.getBoundingClientRect(); if (!c.width) continue;
      for (const bx of boxes) { if (ctl.contains(bx.el)) continue; const ix = Math.min(bx.q.r, c.right) - Math.max(bx.q.l, c.left), iy = Math.min(bx.q.b, c.bottom) - Math.max(bx.q.t, c.top); if (ix > 1 && iy > 1) problems.push(`text under control: "${bx.t}"`); } }
    for (const tr of root.querySelectorAll('.mbar i, .vt-track')) { const tb = tr.getBoundingClientRect(); for (const f of tr.querySelectorAll('b')) { const fb = f.getBoundingClientRect(); if (fb.right > tb.right + 0.5 || fb.left < tb.left - 0.5) problems.push('bar fill outside its track'); } }
    return { problems: [...new Set(problems)], text: root.innerText.replace(/\s+/g, ' ').slice(0, 400) };
  });
}

(async () => {
  const b = await launch();
  const cases = [{ w: 390 }, { w: 320 }, { w: 360 }, { w: 375 }, { w: 414 }, { w: 430 }, { w: 390, scale: 1.25 }, { w: 390, scale: 1.5 }, { w: 390, scale: 2 }, { w: 320, ur: true, scale: 1.5 }, { w: 390, ur: true }];
  for (const cs of cases) {
    const tag = `${cs.w}px${cs.scale ? ' text ' + cs.scale * 100 + '%' : ''}${cs.ur ? ' Urdu' : ''}`;
    const { c, p, errs } = await open(b, cs);
    const seen = [];
    for (let i = 0; i < STEPS.length; i++) { await add(p, i); const a = await audit(p); seen.push(...a.problems.map(x => `after entry ${i + 1}: ${x}`)); if (i === STEPS.length - 1) cs.text = a.text; }
    check(`${tag}: summary readable after each entry (999→1,000, 99→100, above target), no clipping or collisions`, !seen.length, seen.slice(0, 6));
    if (!cs.ur && !cs.scale) {
      check(`${tag}: exact values shown (2,580 eaten, 2,400 target, 180 above)`, /2,580/.test(cs.text) && /2,400/.test(cs.text) && /180/.test(cs.text), cs.text);
      check(`${tag}: no negative "left" when above target`, !/-\s?180|−180/.test(cs.text) && !/180\s*left/i.test(cs.text), cs.text);
      const kcalShown = (cs.text.match(/2,580/g) || []).length;
      check(`${tag}: calories are presented once (no duplicate calorie cell)`, kcalShown === 1, `2,580 shown ${kcalShown}×: ${cs.text}`);
    }
    // edit, delete and undo through the app: totals and layout follow
    if (cs.w === 390 && !cs.scale && !cs.ur) {
      await p.evaluate(async () => { const S = window.__shred.S; S.food.log.pop(); localStorage.setItem('shred_qk_v1', JSON.stringify(S)); const F = await import('/js/food.js'); F.renderFood(); });
      const a = await audit(p); check(`${tag}: after deleting the last entry (1,780 kcal) still fits`, !a.problems.length && /1,780/.test(a.text), a.problems.slice(0, 4).join(' | ') || a.text);
      await p.reload(); await p.waitForTimeout(600); await p.click('.tabs [data-tab=food]'); await p.waitForTimeout(400);
      const a2 = await audit(p); check(`${tag}: after reload the saved day (1,780 kcal) still fits`, !a2.problems.length && /1,780/.test(a2.text), a2.problems.slice(0, 4).join(' | ') || a2.text);
      // sticky tab bar: the summary values must be readable, i.e. not under the fixed tab bar at scroll 0
      const under = await p.evaluate(() => { const bar = document.querySelector('.tabs').getBoundingClientRect().top; const s = document.querySelector('#foodToday').getBoundingClientRect(); return s.bottom > bar ? Math.round(s.bottom - bar) : 0; });
      check(`${tag}: the summary is above the sticky tab bar at the top of Nutrition`, under === 0, `${under}px under the bar`);
      await p.setViewportSize({ width: 844, height: 390 }); await p.waitForTimeout(300); // rotate
      const a3 = await audit(p); check('landscape 844×390: still fits', !a3.problems.length, a3.problems.slice(0, 4));
    }
    if (SHOTS && (cs.w === 320 && !cs.ur || cs.ur && cs.w === 320 || cs.w === 390 && !cs.scale && !cs.ur)) {
      fs.mkdirSync(SHOTS, { recursive: true }); await p.setViewportSize({ width: cs.w, height: 700 }); await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(200);
      await p.locator('#foodToday').screenshot({ path: path.join(SHOTS, `nutrition-${cs.w}${cs.ur ? '-ur' : ''}${cs.scale ? '-x' + cs.scale : ''}.png`) });
    }
    check(`${tag}: no page errors`, !errs.length, errs);
    await c.close();
  }
  await b.close();
  console.log(fails ? `nutrition-overlap: ${fails} FAILED, ${passes} passed` : `nutrition-overlap: all ${passes} pass`);
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
