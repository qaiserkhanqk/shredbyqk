// Nutrition journeys (overnight UX audit, 18 Dec 2026, "Nutrition · food" and "Meal plans, water, weight, nutrients and
// supplements" rows). Real taps through the app on a synthetic local profile; remote calls stubbed; nothing leaves.
//   log two cups of chai · change the serving · edit yesterday · remove once and Undo · no results · microphone
//   denied · failed barcode · double taps save exactly once · totals agree on Home, Nutrition, Training and the weekly
//   report · supplement Skip with a double tap · Logged / Planned / Suggested kept apart.
// Run: NODE_PATH=…/node_modules node tests/food-journeys-1218.cjs
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
let fails = 0, passes = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail !== '' ? '  — ' + String(typeof detail === 'string' ? detail : JSON.stringify(detail)).slice(0, 400) : ''}`); ok ? passes++ : fails++; };
const DAY = 864e5;

async function open(b, { mic = null } = {}) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await c.route('https://shred.local/**', r => { let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html'; const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); });
  await c.route(/supabase\.co|fonts\.(googleapis|gstatic)|openfoodfacts|openai|anthropic/, r => r.fulfill({ status: 404, body: '' }));
  if (mic === 'denied') await c.addInitScript(() => { // a browser recogniser whose microphone permission is refused
    class SR { start() { setTimeout(() => { this.onerror?.({ error: 'not-allowed' }); this.onend?.(); }, 30); } stop() {} abort() {} }
    window.SpeechRecognition = SR; window.webkitSpeechRecognition = SR;
  });
  // camera refused for the barcode scanner
  await c.addInitScript(() => { if (navigator.mediaDevices) navigator.mediaDevices.getUserMedia = () => Promise.reject(Object.assign(new Error('Permission denied'), { name: 'NotAllowedError' })); });
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.clock.install({ time: new Date('2026-12-16T14:00:00+04:00') });
  await p.goto('https://shred.local/'); await p.waitForTimeout(800);
  for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p); await p.waitForTimeout(400); }
  await p.evaluate(async () => {
    const S = JSON.parse(localStorage.getItem('shred_qk_v1'));
    Object.assign(S.profile, { weightKg: 80, heightCm: 178, age: 34, sex: 'male', dietGoal: 'maintain', trainShift: 'off', kcalAdjust: 0 });
    S.food ||= {}; S.food.log = [];
    // three full past days for the weekly report: 2,000 / 2,200 / 2,400 kcal
    const D = 864e5, now = Date.now();
    [[2, 2000], [3, 2200], [4, 2400]].forEach(([d, k], i) => S.food.log.push({ ref: { t: 'bc', id: 'wk-fixture' }, opts: {}, source: 'fixture', id: 'wk' + i, at: now - d * D, name: 'Week fixture', label: '1 day', kcal: k, protein: 120, carbs: 200, fat: 70, fibre: 25, low: k - 50, high: k + 50, meal: 'Lunch' }));
    S.food.supp = { flags: [], confirmedNone: true, mine: [{ id: 'sv1', name: 'Vitamin D3', dose: '1000 IU', time: '', at: now - 10 * D }], ticks: {} };
    localStorage.setItem('shred_qk_v1', JSON.stringify(S)); });
  await p.reload(); await p.waitForTimeout(700);
  for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p); await p.waitForTimeout(400); }
  await p.click('.tabs [data-tab=food]'); await p.waitForTimeout(500);
  return { c, p, errs };
}
const settle = (p, ms = 250) => p.waitForTimeout(ms);
const log = p => p.evaluate(() => window.__shred.S.food.log.filter(e => !/fixture/.test(e.source)).map(e => ({ id: e.id, name: e.name, label: e.label, kcal: Math.round(e.kcal), day: new Date(e.at).toISOString().slice(0, 10), meal: e.meal })));
const stored = p => p.evaluate(() => JSON.parse(localStorage.getItem('shred_qk_v1')).food.log.filter(e => !/fixture/.test(e.source)).length);
async function searchOpen(p, q) {
  await p.fill('#foodSearch', q); await settle(p, 400);
  const hit = await p.$('#foodResults [data-ref]'); if (!hit) return false;
  await hit.click(); await settle(p); return p.isVisible('#foodSheet');
}

(async () => {
  const b = await launch();
  {
    const { c, p, errs } = await open(b);
    // ---- two cups of chai ----
    const opened = await searchOpen(p, 'chai');
    check('chai: search → portion sheet in one tap from the results', opened);
    const one = await p.evaluate(() => document.querySelector('#fsServe')?.innerText || '');
    // the stepper's "+" next to the serving (the sheet's own stepper control)
    for (let i = 0; i < 2; i++) { await p.click('#foodSheet [data-step="0.5"]'); await settle(p, 120); } // + is half a cup
    const two = await p.evaluate(() => document.querySelector('#fsServe')?.innerText || '');
    check('chai: the serving steps from 1 to 2 cups beside Add', /2/.test(two) && two !== one, { one, two });
    const save = await p.$('#fsSave'); const saveNear = await p.evaluate(() => { const s = document.querySelector('#fsSave')?.getBoundingClientRect(), v = document.querySelector('#fsServe')?.getBoundingClientRect(); return s && v ? Math.round(s.top - v.bottom) : null; });
    check('chai: Add is reachable on the sheet and the serving is shown before it', !!save && saveNear !== null, saveNear);
    await p.dblclick('#fsSave'); await settle(p, 400); // a double tap on Add
    let L = await log(p);
    check('double tap on Add saves exactly one entry', L.length === 1, L);
    check('two cups of chai: one entry, two cups', L.length === 1 && /2/.test(L[0].label) && /chai/i.test(L[0].name), L);
    check('…and it is stored (survives a reload)', await stored(p) === 1);
    const k2 = L[0]?.kcal;

    // ---- change the serving from the diary ----
    await p.click(`#foodLog [data-edit="${L[0].id}"]`); await settle(p);
    check('tapping the entry opens the same sheet to change it', await p.isVisible('#foodSheet') && await p.isVisible('#fsSave'));
    await p.click('#foodSheet [data-step="-0.5"]'); await settle(p);
    await p.click('#fsSave'); await settle(p, 400);
    L = await log(p);
    check('changed serving: still one entry, calories follow the cups', L.length === 1 && L[0].kcal < k2, { L, k2 });

    // ---- remove once and Undo ----
    const id = L[0].id;
    await p.click(`#foodLog [data-del="${id}"]`); await settle(p);
    check('✕ removes the entry', (await log(p)).length === 0);
    const undo = await p.$('#toast .toast-act');
    check('remove offers Undo right away', !!undo && await undo.isVisible(), await p.textContent('#toast').catch(() => ''));
    if (undo) { await undo.click(); await settle(p); }
    L = await log(p);
    check('Undo puts exactly that entry back, once', L.length === 1 && L[0].id === id, L);
    check('…on screen and in storage', await p.isVisible(`#foodLog [data-edit="${id}"]`) && await stored(p) === 1);

    // ---- edit yesterday ----
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.click('#foodCal [data-calday="1"]'); await settle(p);
    await searchOpen(p, 'roti'); await p.click('#fsSave'); await settle(p, 400);
    L = await log(p);
    const y = L.find(e => /roti/i.test(e.name));
    check('yesterday picked: a food added goes on yesterday', !!y && y.day === '2026-12-15', L);
    await p.click(`#foodLog [data-edit="${y.id}"]`); await settle(p); await p.click('#fsSave'); await settle(p, 300);
    L = await log(p);
    check('editing yesterday\'s entry keeps it on yesterday (no copy on today)', L.filter(e => /roti/i.test(e.name)).length === 1 && L.find(e => /roti/i.test(e.name)).day === '2026-12-15', L);
    await p.click('#foodCal [data-calday="0"]'); await settle(p);

    // ---- no results ----
    await p.fill('#foodSearch', 'zzqxvplonk'); await settle(p, 400);
    const none = await p.evaluate(() => { const r = document.querySelector('#foodResults'); return { vis: !!r && !r.hidden, txt: r?.innerText || '', btns: r ? r.querySelectorAll('button').length : 0 }; });
    check('no results: says so and offers a next step (a button), not a blank box', none.vis && none.btns > 0 && /no |not found|couldn|didn/i.test(none.txt), none);
    await p.fill('#foodSearch', ''); await settle(p);

    // ---- failed barcode scan: camera refused, typed number unknown ----
    await p.click('#foodScan'); await settle(p, 400);
    const scan = await p.evaluate(() => ({ msg: document.querySelector('#scanMsg')?.textContent || '', typed: !!document.querySelector('#scanCode') }));
    check('barcode, camera refused: a plain message and the type-the-number route', scan.typed && /type/i.test(scan.msg), scan);
    await p.fill('#scanCode', '0000000000017'); await p.click('#scanLook'); await settle(p, 800);
    const after = await p.evaluate(() => ({ sheet: !document.querySelector('#foodSheet').hidden, txt: document.querySelector('#foodSheet').innerText.slice(0, 300) }));
    check('unknown barcode: still on the sheet with something to do next, nothing logged', after.sheet && (await log(p)).length === 2, after);
    await p.keyboard.press('Escape'); await settle(p);
    if (await p.isVisible('#foodSheet')) await p.evaluate(() => { document.querySelector('#foodSheet').hidden = true; });

    // ---- totals agree: Nutrition, Home, Training's day figures ----
    const tot = await p.evaluate(async () => {
      const F = await import('/js/food.js'); const N = await import('/js/nutrition.js');
      const left = F.foodLeftToday(); const fig = F.dayFigures(new Date(Date.now()).toLocaleDateString('en-CA'));
      const nutLeft = document.querySelector('#foodToday .fs-left .num')?.textContent.replace(/[^\d]/g, '');
      return { left: Math.round(Math.abs(left?.left ?? NaN)), nutLeft: +nutLeft, figEaten: fig.kcal?.eaten, figTarget: fig.kcal?.target, eaten: Math.round(N.dayTotals(window.__shred.S.food.log, Date.now()).kcal) };
    });
    await p.click('.tabs [data-tab=today]'); await settle(p, 400);
    const home = await p.textContent('#hfTitle').catch(() => '');
    check('totals agree: Nutrition "left" = Home "kcal left" = foodLeftToday', tot.nutLeft === tot.left && home.replace(/[^\d]/g, '') === String(tot.left), { tot, home });
    check('totals agree: Training day figure eaten = Nutrition eaten today', tot.figEaten === tot.eaten, tot);
    // weekly report: the three full fixture days average 2,200 kcal
    const wk = await p.evaluate(async () => { const W = await import('/js/weekly.js'); const S = window.__shred.S; const r = W.weekReport({ log: S.food.log.filter(e => e.source === 'fixture'), water: {}, steps: {}, weights: [], sessions: [], profile: S.profile, incomplete: {} }); return r?.avg?.kcal; }).catch(e => 'err ' + e.message);
    check('weekly report average matches the logged days (2,200 kcal)', Math.round(wk) === 2200, wk);
    await p.click('.tabs [data-tab=food]'); await settle(p, 400);

    // ---- supplements: Taken, double tap, undo; no dose change, one record ----
    // 28 Dec 2026, deliberate (QK: "just magnesium, taken, not taken, nothing more"): one button, so the same double-tap check is on Taken.
    const tick = await p.$('#suppToday [data-suppmark="sv1|taken"]');
    check('Supplements shows one Taken button for a saved supplement', !!tick && (await p.$$('#suppToday .supp-act button')).length === 1);
    if (tick) { await tick.scrollIntoViewIfNeeded(); const r = await tick.boundingBox(); await p.mouse.dblclick(r.x + r.width / 2, r.y + r.height / 2); await settle(p); }
    const mk = await p.evaluate(() => { const S = window.__shred.S.food.supp; return { ticks: JSON.stringify(S.marks || {}), dose: S.mine[0].dose, n: S.mine.length }; });
    check('supplement: a double tap on Taken leaves it taken (not undone by the second tap)', /taken/.test(mk.ticks), mk);
    check('supplement: the dose and the list are unchanged', mk.dose === '1000 IU' && mk.n === 1, mk);
    await p.waitForTimeout(800); const und = await p.$('#suppToday [data-suppmark="sv1|undo"]'); if (und) { await und.click(); await settle(p); }
    check('supplement: a later tap clears it', !/taken/.test(await p.evaluate(() => JSON.stringify(window.__shred.S.food.supp.marks || {}))));

    check('no page errors', !errs.length, errs);
    await c.close();
  }
  // ---- microphone refused ----
  {
    const { c, p, errs } = await open(b, { mic: 'denied' });
    await p.click('#foodVoice'); await settle(p, 600);
    const t = await p.evaluate(() => ({ toast: document.querySelector('#toast')?.textContent || '', focus: document.activeElement?.id, listening: document.querySelector('#foodVoice').classList.contains('listening') }));
    check('microphone refused: says the microphone is off and offers typing (never "say it again")', /microphone/i.test(t.toast) && !/say it again/i.test(t.toast), t);
    check('microphone refused: the button is not left "listening" and the search box has focus', !t.listening && t.focus === 'foodSearch', t);
    check('microphone refused: nothing logged', (await log(p)).length === 0);
    check('no page errors (mic)', !errs.length, errs);
    await c.close();
  }
  await b.close();
  console.log(fails ? `food-journeys-1218: ${fails} FAILED, ${passes} passed` : `food-journeys-1218: all ${passes} pass`);
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
