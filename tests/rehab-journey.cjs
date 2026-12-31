// The rehab client journey (QK, 2026-12-03, after the rehab-app research): sign-up → injury area → rehab screen →
// "not sure" → safety check → short pain form → start without the camera → programme. Counts taps; the optional
// questions sit in a fold, and the camera check can wait.
// Run: node tests/rehab-journey.cjs
const { launch } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.task': 'application/octet-stream' };
let fails = 0;
const check = (name, ok, detail = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
(async () => {
  const b = await launch(), errs = [];
  const serve = r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); };
  try {
    const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } }); await c.route('https://shred.local/**', serve);
    await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    let taps = 0; const tap = async sel => { taps++; await p.click(sel); await p.waitForTimeout(150); };
    await p.goto('https://shred.local/'); await p.waitForTimeout(400);
    // complete brief 13 Dec 2026 §2: sign-up is Welcome → about you → body → route → week → injury → optional health → plan
    // (rehab has no food step). Tapped one by one here (not the shared helper) so the tap count stays honest.
    await tap('#obMake'); await p.fill('#aboutName', 'Test'); await tap('#aboutYou [data-about=gender][data-val=man]'); await p.fill('#aboutYears', '30'); await tap('#aboutNext'); /* 23 Dec 2026 (audit fixes): About you needs a gender and an age, and one health step (conditions, then a safety check) comes before the plan. */ await tap('#obBodySkip');
    await tap('#obAreas [data-area=rehab]'); await tap('#obLifeSkip'); await tap('#obInjuries [data-obinjury=Knee]');
    await tap('#obMindSkip'); /* 23 Dec 2026 (female brief, deliberate): the health step now comes before bloods */ await tap('#obHealth [data-hpc=none]'); await tap('#obHealth [data-hps=none]'); await tap('#obBloodsLater'); await tap('#obDone'); await p.waitForTimeout(800);
    check('lands on rehab for the knee', (await p.evaluate(() => document.querySelector('.screen.on')?.id)) === 'rehab' && /knee/i.test(await p.textContent('#rehabTitle')));
    if (await p.$('#areaChips') && !(await p.$('#condList [data-screen]'))) await tap('#areaChips [data-area="Knee"]'); await tap('#condList [data-screen]');
    const nq = await p.$$eval('#flagList .flag-q', r => r.length);
    for (let i = 0; i < nq; i++) { taps++; await p.click(`#flagList .flag-q:nth-child(${i + 1}) .no`); }
    await tap('#safetyGo');
    check('pain form: the optional questions are folded away', await p.$eval('#rsheetBody details.fold', d => !d.open && /Sharpen your plan/.test(d.textContent)));
    check('pain form: the camera can wait', await p.isVisible('#skipCam'));
    await tap('#skipCam');
    check('plan shown without a camera section', !(await p.textContent('#rsheetBody')).includes('What the camera measured') && await p.isVisible('#startPlan'));
    await tap('#startPlan'); await p.waitForTimeout(400);
    const st = await p.evaluate(() => JSON.parse(localStorage.getItem('shred_qk_v1') || '{}').rehab?.active);
    check('programme started, gentle, not marked as camera-screened', st && st.consult?.irritability === 'high' && !st.screened, JSON.stringify(st?.consult));
    check('programme dashboard showing', await p.isVisible('#rehabActive'));
    console.log(`taps from sign-up to programme: ${taps} (${nq} safety questions)`);
    check('no page errors', !errs.length, errs.join(' | '));
    await c.close();
  } catch (e) { console.error(e); fails++; }
  await b.close();
  console.log(fails ? `${fails} FAILED` : 'rehab-journey: all pass'); process.exit(fails ? 1 : 0);
})();
