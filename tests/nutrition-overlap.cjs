// Nutrition summary overlap (QK UX & retention master brief, 16 Dec 2026, P0 §4). Failing-first browser regression.
// Layout fixtures only, never shown to a client: 2,580/2,400 kcal, 185/160 g protein, 310/260 g carbs, 108/80 g fat,
// 32/30 g fibre, reached by adding food one entry at a time so the counts cross 999 → 1,000 and 99 → 100.
// The check uses each text node's own rectangles (Range.getClientRects), every clipping ancestor and every
// neighbouring text or control, not document scrollWidth. Fonts from Google are blocked, so the fallback font is used
// (the failing case QK saw on a phone before the web font loads).
// Run: NODE_PATH=…/node_modules node tests/nutrition-overlap.cjs   (SHOTS=1 also saves before/after screenshots)
const { launch, finishSignUp, settled } = require('./browser.cjs');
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

async function open(b, { w = 390, h = 844, scale = 1, ur = false, classic = false } = {}) {
  const c = await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block' });
  await require('./browser.cjs').withUrdu(c); // 30 Dec 2026: Urdu is tested here, and it ships paused (js/urdu-pause.js)
  await c.route('https://shred.local/**', r => { let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html'; const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); });
  await c.route(/supabase\.co|fonts\.(googleapis|gstatic)|openfoodfacts/, r => r.fulfill({ status: 200, body: '' }));
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.clock.install({ time: new Date('2026-12-15T20:00:00+04:00') });
  await p.goto('https://shred.local/'); await p.waitForTimeout(800);
  for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p); await p.waitForTimeout(400); }
  // Profile: a 34-year-old man, maintain. kcalAdjust moves the day's target to exactly 2,400 (training-day shift off).
  await p.evaluate(async ({ ur, classic }) => {
    if (classic) localStorage.setItem('shred_launch_flags_v1', JSON.stringify({ shortPlan: false, studioShell: false }));
    const S = JSON.parse(localStorage.getItem('shred_qk_v1'));
    Object.assign(S.profile, { weightKg: 80, heightCm: 178, age: 34, sex: 'male', dietGoal: 'maintain', trainShift: 'off', kcalAdjust: 0 });
    S.food ||= {}; S.food.log = []; if (ur) S.food.lang = 'ur';
    const N = await import('/js/nutrition.js'); const base = N.targets(S.profile).kcal; S.profile.kcalAdjust = 2400 - base;
    localStorage.setItem('shred_qk_v1', JSON.stringify(S)); }, { ur, classic });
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
  const res = await p.evaluate(() => {
    const root = document.querySelector('#foodToday'); if (!root) return { problems: ['no #foodToday'] };
    const problems = [], boxes = [], pairs = []; root.querySelectorAll('[data-ink-id]').forEach(e => delete e.dataset.inkId);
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
      if (ix > 1 && iy > 1) { // line boxes meet: inkCollisions decides from the painted pixels
        a.el.dataset.inkId ||= String(i); b.el.dataset.inkId ||= String(j);
        pairs.push({ a: a.el.dataset.inkId, b: b.el.dataset.inkId, at: a.t, bt: b.t });
      }
    }
    for (const ctl of root.querySelectorAll('button, a, input, select')) { const c = ctl.getBoundingClientRect(); if (!c.width) continue;
      for (const bx of boxes) { if (ctl.contains(bx.el)) continue; const ix = Math.min(bx.q.r, c.right) - Math.max(bx.q.l, c.left), iy = Math.min(bx.q.b, c.bottom) - Math.max(bx.q.t, c.top); if (ix > 1 && iy > 1) problems.push(`text under control: "${bx.t}"`); } }
    for (const tr of root.querySelectorAll('.mbar i, .vt-track')) { const tb = tr.getBoundingClientRect(); for (const f of tr.querySelectorAll('b')) { const fb = f.getBoundingClientRect(); if (fb.right > tb.right + 0.5 || fb.left < tb.left - 0.5) problems.push('bar fill outside its track'); } }
    return { problems: [...new Set(problems)], pairs, text: root.innerText.replace(/\s+/g, ' ').slice(0, 400) };
  });
  if (res.pairs?.length) res.problems.push(...await inkCollisions(p, res.pairs));
  return res;
}

// 26 Dec 2026 (launch audit U01): two line boxes may cross while the letters do not touch: a tall line-height, or a large
// number whose box has empty space above its digits. The old check failed on the boxes alone. Each text of such a pair is
// now hidden on its own and the picture compared: the pixels that change are its ink. Ink of two texts on the same pixel,
// or a text that changes nothing (covered), is a collision. The other checks (off screen, clipped, outside its box,
// cut digits, text under a control) are unchanged.
async function inkCollisions(p, pairs) {
  const root = p.locator('#foodToday'), shot = async () => (await root.screenshot({ animations: 'disabled', caret: 'hide' })).toString('base64');
  const base = await shot(), shots = {};
  for (const id of new Set(pairs.flatMap(x => [x.a, x.b]))) {
    const el = root.locator(`[data-ink-id="${id}"]`);
    await el.evaluate(e => { e.dataset.inkWas = e.getAttribute('style') || ''; for (const [k, v] of [['transition', 'none'], ['color', 'transparent'], ['-webkit-text-fill-color', 'transparent'], ['text-shadow', 'none']]) e.style.setProperty(k, v, 'important'); });
    shots[id] = await shot();
    await el.evaluate(e => { const w = e.dataset.inkWas; if (w) e.setAttribute('style', w); else e.removeAttribute('style'); delete e.dataset.inkWas; });
  }
  return p.evaluate(async ({ base, shots, pairs }) => { // the browser reads its own pictures: no picture library is needed
    const px = async b64 => { const bmp = await createImageBitmap(new Blob([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], { type: 'image/png' })); const c = new OffscreenCanvas(bmp.width, bmp.height), g = c.getContext('2d'); g.drawImage(bmp, 0, 0); return g.getImageData(0, 0, bmp.width, bmp.height); };
    const B = await px(base), ink = {}, out = [];
    for (const id in shots) { const H = await px(shots[id]); if (H.width !== B.width || H.height !== B.height) { out.push(`the summary changed size while text ${id} was hidden`); continue; }
      const set = ink[id] = new Set(); for (let i = 0; i < B.data.length; i += 4) if ([0, 1, 2].some(k => Math.abs(B.data[i + k] - H.data[i + k]) >= 10)) set.add(i / 4); }
    for (const x of pairs) { const a = ink[x.a], b = ink[x.b]; if (!a || !b) continue;
      if (!a.size || !b.size) { out.push(`text can't be seen: "${a.size ? x.bt : x.at}"`); continue; }
      let n = 0; for (const i of a) if (b.has(i)) n++; if (n) out.push(`text collision: "${x.at}" × "${x.bt}" (${n} painted pixels)`); }
    return out;
  }, { base, shots, pairs });
}

(async () => {
  const b = await launch();
  const cases = [{ w: 390 }, { w: 320 }, { w: 360 }, { w: 375 }, { w: 414 }, { w: 430 }, { w: 390, scale: 1.25 }, { w: 390, scale: 1.5 }, { w: 390, scale: 2 }, { w: 320, ur: true, scale: 1.5 }, { w: 390, ur: true },
    { w: 390, classic: true }, { w: 320, classic: true }, { w: 390, classic: true, scale: 1.5 }, { w: 390, classic: true, scale: 2 }]; // both looks (26 Dec 2026)
  for (const cs of cases) {
    const tag = `${cs.w}px${cs.scale ? ' text ' + cs.scale * 100 + '%' : ''}${cs.ur ? ' Urdu' : ''}${cs.classic ? ' classic' : ''}`;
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
    if (cs.w === 390 && !cs.scale && !cs.ur && !cs.classic) {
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
    if (SHOTS && (cs.w === 320 && !cs.ur || cs.ur && cs.w === 320 || cs.w === 390 && !cs.scale && !cs.ur && !cs.classic)) {
      fs.mkdirSync(SHOTS, { recursive: true }); await p.setViewportSize({ width: cs.w, height: 700 }); await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(200);
      await p.locator('#foodToday').screenshot({ path: path.join(SHOTS, `nutrition-${cs.w}${cs.ur ? '-ur' : ''}${cs.scale ? '-x' + cs.scale : ''}.png`) });
    }
    // Deliberate failures (26 Dec 2026): the check must refuse letters printed over letters, and a covered number.
    if (cs.w === 390 && !cs.scale && !cs.ur) {
      await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(200);
      // 31 Dec 2026: a change saved moments ago is announced once, at most 3 s later (js/announce.js), and then this card is
      // drawn again. Measure after that, not in the middle of it.
      await settled(p, '#foodToday', { quietMs: 3500, timeout: 15000 });
      const bad = async css => { const t = await p.addStyleTag({ content: css }); await p.waitForTimeout(150); const a = await audit(p); await t.evaluate(e => e.remove()); return a.problems; };
      const over = await bad('#foodToday .fs-eat .num { margin-top: -20px !important; margin-left: -90px !important }');
      check(`${tag}: deliberate failure caught: the number moved over its label`, over.some(x => /^text collision: .*painted pixels/.test(x)), over);
      const clean = await audit(p); check(`${tag}: and clean again once it is put back`, !clean.problems.length, clean.problems);
    }
    check(`${tag}: no page errors`, !errs.length, errs);
    await c.close();
  }
  await b.close();
  console.log(fails ? `nutrition-overlap: ${fails} FAILED, ${passes} passed` : `nutrition-overlap: all ${passes} pass`);
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
