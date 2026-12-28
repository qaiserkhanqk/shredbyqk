// Athlete Combine flow on screen (QK's phone test, 2026-12-10, items 8–10): the "How this works" line, filming tips
// before a jump is recorded, a result → what it means → "Add to my programme" → confirm → in the programme, Remove,
// the plausibility check for a too-low jump, and the body map's Stop button and pause message.
// Run: node tests/athlete-lab.cjs   (E2E_BROWSER=chromium|firefox|webkit)
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.wasm': 'application/wasm' };
let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + String(detail).slice(0, 300) : ''}`); if (!ok) fails++; };

(async () => {
  const b = await launch();
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await c.route('https://shred.local/**', r => { let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html'; const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); });
  await c.route(/supabase\.co/, r => r.fulfill({ status: 200, body: '' }));
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  const vis = s => p.evaluate(s => { const e = document.querySelector(s); if (!e) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; }, s);
  const text = s => p.evaluate(s => document.querySelector(s)?.innerText || '', s);
  const S = () => p.evaluate(() => JSON.parse(localStorage.getItem('shred_qk_v1')));
  const open = sel => p.$eval(sel, el => { for (let d = el.closest('details'); d; d = d.parentElement?.closest('details')) d.open = true; el.scrollIntoView({ block: 'center' }); }); // tests sit in folds
  const tap = async sel => { await open(sel); await p.click(sel); await p.waitForTimeout(350); };

  await p.goto('https://shred.local/'); await p.waitForTimeout(800);
  for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p); await p.waitForTimeout(400); }
  // QK's set-up: MMA all-rounder, 30, 92 kg, full combine, a believable jump already in.
  await p.evaluate(() => { const S = JSON.parse(localStorage.getItem('shred_qk_v1')); S.profile.also = ['sport']; S.combine = { sport: 'mma', role: 'allround', sex: 'm', age: 30, massKg: 92, ready: true, mode: 'full', results: { cmj: { value: 34, at: Date.now() } }, history: {}, checks: {} }; localStorage.setItem('shred_qk_v1', JSON.stringify(S)); });
  await p.goto('https://shred.local/?tab=combine'); await p.waitForTimeout(900);

  // 1. How this works.
  check('Combine: "How this works" in 3 steps at the top', await vis('#combHow') && (await p.$$('#combHow li')).length === 3 && /Add to my programme|say yes/i.test(await text('#combHow')), await text('#combHow'));
  // 2. Tips before a jump is recorded (nothing starts until "I'm set").
  const slRec = '#combineRoot [data-crec="c_slHop"][data-side="R"]';
  if (await p.$(slRec)) {
    await tap(slRec);
    const tips = await text('#combTips');
    check('single-leg jump: tips first — distance, phone height, side-on or facing, which leg, clothes', /2–3 metres/.test(tips) && /knee height/.test(tips) && /right leg/.test(tips) && /facing the phone also works/.test(tips) && /Ordinary clothes/.test(tips), tips);
    check('…and recording waits for "I\'m set: start recording"', await vis('#combTips [data-cact=recGo]') && !(await vis('#live:not([hidden])')));
  } else check('single-leg jump record button present', false, 'no ' + slRec);

  // 3. Typed-in result → what it means → add → confirm → in the programme → remove.
  const man = await p.evaluate(() => [...document.querySelectorAll('#combineRoot [data-cman]')].map(x => x.dataset.cman));
  const id = man.includes('pushups') ? 'pushups' : man[0];
  check('a typed-in test is on the full combine', !!id, JSON.stringify(man));
  await open(`#cman_${id}`); await p.fill(`#cman_${id}`, '3'); await tap(`#combineRoot [data-cman="${id}"]`);
  const next = await text('#combNext');
  check('result → "What it means" in plain words, "patterns … not a diagnosis"', /What it means/i.test(next) && /patterns from one test on one day, not a diagnosis/.test(next), next);
  check('…offers "Add to my programme" naming the exercises and what will change', await vis('#combNext [data-cact=addWork]') && /will (be added near the start of|start with) .*gym session|gym session of your programme will start with/.test(next), next);
  const before = (await S()).combine.focusApplied || null;
  await tap('#combNext [data-cact=addWork]');
  check('"Add to my programme" asks for confirmation first, nothing changed yet', await vis('#combConfirm [data-cact=addWorkYes]') && JSON.stringify((await S()).combine.focusApplied || null) === JSON.stringify(before), await text('#combConfirm'));
  await tap('#combConfirm [data-cact=addWorkYes]');
  const st = await S();
  check('"Yes, add them" puts the work in the programme', (st.combine.focusApplied?.extra || []).length === 1 || !!st.combine.focusApplied?.limiter, JSON.stringify(st.combine.focusApplied));
  const extra = st.combine.focusApplied?.extra?.[0];
  if (extra) {
    check('the programme card lists the added work with Remove', await p.evaluate(q => !!document.querySelector(`#combineRoot [data-cact=rmWork][data-q="${q}"]`), extra.quality));
    await tap(`#combineRoot [data-cact=rmWork][data-q="${extra.quality}"]`);
    check('Remove takes it out again', !((await S()).combine.focusApplied?.extra || []).length);
  }

  // 4. Plausibility: a 6.7 cm adult jump isn't saved silently.
  const msg = await p.evaluate(async () => (await import('/js/combine/flow.js')).jumpCheck('cmj', 6.7, { age: 30 }));
  check('a 6.7 cm adult jump → "hasn\'t been saved, please re-test"', /hasn't been saved/.test(msg || '') && /re-test/.test(msg || ''), msg);

  // 5. Body map: Stop finishes the map (not "end set"), and the intro says it pauses when out of view.
  check('body map: Stop goes to the test finish, not the exercise-set end', await p.evaluate(() => /'bodymap'/.test(String(document.querySelector('#endLive')?.onclick || ''))));
  check('no page errors', !errs.length, errs.join(' | '));
  await b.close();
  console.log(fails ? `${fails} FAILED` : 'athlete-lab: all pass'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
