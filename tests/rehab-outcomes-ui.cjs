// Outcome questionnaires in the real app (comparison doc 2026-12-06, Part 1 gap #5): the patient enters a total score,
// a clinician enters one in clinician mode, and the report shows the trend against the MCID.
// Run: node tests/rehab-outcomes-ui.cjs
const { launch } = require('./browser.cjs');
const { signUp } = require('./lib/signup.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.task': 'application/octet-stream' };
let fails = 0;
const check = (name, ok, detail = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
const serve = r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); };
(async () => {
  const b = await launch(), errs = [];
  try {
    const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } }); await c.route('https://shred.local/**', serve);
    await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    const tap = async sel => { await p.click(sel); await p.waitForTimeout(150); };
    await p.goto('https://shred.local/'); await p.waitForTimeout(400);
    // Short sign-up (2026-12-12): focus first, no posture/activity/food/mind/bloods steps; the name is on the plan screen.
    // complete brief 13 Dec 2026 §2: sign-up is now Welcome → about you → body → route → week → route questions → food → optional health → plan (shared helper).
    await signUp(p, { route: 'rehab', injury: 'Knee', name: 'Test' }); await p.waitForTimeout(800);
    await p.evaluate(() => { window.__shred.S.profile.age = 30; });
    if (await p.$('#areaChips') && !(await p.$('#condList [data-screen]'))) await tap('#areaChips [data-area="Knee"]'); await tap('#condList [data-screen]');
    for (let i = 0; ; i++) { const rows = await p.$$('#flagList .flag-q'); if (i >= rows.length) break; await (await rows[i].$('.no')).click(); }
    await tap('#safetyGo'); await tap('#skipCam'); await tap('#startPlan'); await p.waitForTimeout(300);

    check('knee programme shows the questionnaire card', await p.isVisible('#outcomeCard') && /LEFS/.test(await p.textContent('#outcomeCard')) && /KOOS/.test(await p.textContent('#outcomeCard')));
    check('no questionnaire items are shown, only totals', !/Any of your usual work|Getting into or out of the bath/i.test(await p.textContent('#rehabActive')));
    await p.click('#outcomeCard [data-outcome=lefs]'); await p.waitForTimeout(150);
    await p.fill('#omVal', '95'); await tap('#omSave');
    check('a score out of range is refused with the range', /0 to 80/.test(await p.textContent('#omMsg')));
    await p.fill('#omVal', '40'); await tap('#omSave');
    check('a valid score is saved and shown as the first score', /40 \(first score\)/.test(await p.textContent('#outcomeCard')));

    // Clinician mode: set up access, enter a second LEFS score.
    await tap('#clinicianBtn');
    await p.fill('#cName', 'Dr Test'); await p.fill('#cPin', '4321'); await p.fill('#cPin2', '4321'); await tap('#cSave'); await p.waitForTimeout(1500);
    check('clinician panel offers the questionnaire score', await p.isVisible('#clOm'));
    await p.selectOption('#clOm', 'lefs'); await p.fill('#clOmVal', '52'); await tap('#clOmSave'); await p.waitForTimeout(300);
    const rows = await p.evaluate(() => window.__shred.S.rehab.active.outcomes);
    check('clinician score stored under the clinician\'s name', rows.length === 2 && rows[1].method === 'clinician' && rows[1].by === 'Dr Test', JSON.stringify(rows));
    await tap('#clDone');
    check('dashboard shows the change and that it reaches the 9-point MCID', /40 → 52 \(\+12; reaches the 9-point meaningful change\)/.test(await p.textContent('#outcomeCard')));
    check('both entries are in the programme log', /LEFS\): 40|LEFS.*40/.test(await p.textContent('#rehabActive')) && /Dr Test.*LEFS.*52/.test(await p.textContent('#rehabActive')));
    await tap('#shareReport'); await p.waitForTimeout(300);
    const rep = await p.textContent('#rsheetBody');
    check('report lists the questionnaire with first → latest and who entered it', /Outcome questionnaires/.test(rep) && /40 → 52/.test(rep) && /clinician mode/.test(rep));
    await c.close();
    check('no page errors', !errs.length, errs.join(' | '));
  } catch (e) { console.error(e); fails++; }
  await b.close();
  console.log(fails ? `${fails} FAILED` : 'rehab-outcomes-ui: all pass'); process.exit(fails ? 1 : 0);
})();
