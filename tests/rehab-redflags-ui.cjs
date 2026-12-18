// Rehab red flags in the real app (comparison doc 2026-12-06, Part 1 gap #4): the under-18 gate on the safety check,
// "Stop: something feels wrong" pausing the programme, and the discharge screen. Run: node tests/rehab-redflags-ui.cjs
const { launch } = require('./browser.cjs');
const { signUp: walkSignUp } = require('./lib/signup.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.task': 'application/octet-stream' };
let fails = 0;
const check = (name, ok, detail = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
const serve = r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); };
async function signUp(b, errs) {
  const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } }); await c.route('https://shred.local/**', serve);
  await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
  const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  const tap = async sel => { await p.click(sel); await p.waitForTimeout(150); };
  await p.goto('https://shred.local/'); await p.waitForTimeout(400);
  // Short sign-up (2026-12-12): focus first, no posture/activity/food/mind/bloods steps; the name is on the plan screen.
  // complete brief 13 Dec 2026 §2: sign-up is now Welcome → about you → body → route → week → route questions → food → optional health → plan (shared helper).
  await walkSignUp(p, { route: 'rehab', injury: 'Knee', name: 'Test' }); await p.waitForTimeout(800);
  return { c, p, tap };
}
const answer = async (p, pick = () => 'no') => {
  for (let i = 0; ; i++) {
    const rows = await p.$$('#flagList .flag-q'); if (i >= rows.length) break;
    const id = await rows[i].getAttribute('data-i'), txt = await rows[i].textContent();
    await (await rows[i].$(pick(id, txt) === 'yes' ? '.yes' : '.no')).click(); await p.waitForTimeout(40);
  }
};
(async () => {
  const b = await launch(), errs = [];
  try {
    // Under-18 gate: the app has no age, so it asks; "yes" adds the clearance question; "no" to that stops.
    let { c, p, tap } = await signUp(b, errs);
    await p.evaluate(() => { window.__shred.S.profile.age = null; });
    await tap('#condList [data-screen]');
    check('safety check asks "Are you under 18?" when the age is unknown', await p.$('#flagList [data-i=u18]') !== null);
    check('the clearance question is not shown until "under 18" is yes', await p.$('#flagList [data-i=u18ok]') === null);
    await answer(p, id => (id === 'u18' ? 'yes' : 'no'));
    check('"under 18: yes" adds the clinician-and-guardian question', await p.$('#flagList [data-i=u18ok]') !== null);
    await answer(p, id => (id === 'u18' ? 'yes' : 'no'));
    await tap('#safetyGo');
    check('under 18 without clearance: stopped with "Get assessed first"', /Get assessed first/.test(await p.textContent('#rsheetBody')) && /parent or guardian/.test(await p.textContent('#rsheetBody')));
    await tap('#stopOk');
    await tap('#condList [data-screen]');
    await answer(p, id => (['u18', 'u18ok'].includes(id) ? 'yes' : 'no'));
    await answer(p, id => (['u18', 'u18ok'].includes(id) ? 'yes' : 'no'));
    await tap('#safetyGo');
    check('under 18 with clearance: goes on to the pain form', /Step 2 of 4/.test(await p.textContent('#rsheetBody')));
    await tap('#skipCam'); await tap('#startPlan'); await p.waitForTimeout(300);
    const st = await p.evaluate(() => window.__shred.S.rehab.active);
    check('under-18 start is marked and logged as unverified', st?.minor === true && /not verified/.test(st.notes[0].text), JSON.stringify(st?.notes));

    // Stop a session: chest pain → emergency screen, programme paused, stop button gone.
    check('dashboard has "Stop: something feels wrong"', await p.isVisible('#sessionStop'));
    await tap('#sessionStop');
    check('stop sheet lists the exercise stop signs first', /Chest pain or pressure/.test(await p.textContent('#stopList .flag-q:first-child')));
    await p.click('#stopList .flag-q:first-child .yes'); await tap('#stopSave');
    check('chest pain → "Get emergency help now"', /Get emergency help now/.test(await p.textContent('#rsheetBody')));
    await tap('#stopOk');
    const paused = await p.evaluate(() => window.__shred.S.rehab.active.paused);
    check('programme paused at emergency level', paused?.level === 'emergency' && /Session stopped/.test(paused.reason), JSON.stringify(paused));
    check('paused banner shown, stop button hidden', await p.isVisible('#rehabPaused') && !(await p.$('#sessionStop')));
    check('programme log records the pause', /Programme paused/.test(await p.textContent('#rehabActive')));
    // 18 Dec 2026 (V300 audit, Phase 1): the paused member gets no step or training challenge for points.
    const gate = await p.evaluate(async () => { const L = await import('/js/leaderboard.js'), G = await import('/js/activity-gate.js'); const S = window.__shred.S, r = L.weekScore(S);
      return { parts: r.suggestions.map(t => t.part), why: r.restriction?.reason, gate: G.activityGate(S).reason }; });
    check('paused programme: no step or training challenge on the board, and the reason is given', !gate.parts.includes('steps') && !gate.parts.includes('train') && gate.why === 'safety-stop' && gate.gate === 'safety-stop', JSON.stringify(gate));
    await c.close();

    // Session stop with no warning sign: logged, not paused.
    ({ c, p, tap } = await signUp(b, errs));
    await p.evaluate(() => { window.__shred.S.profile.age = 30; });
    await tap('#condList [data-screen]');
    check('adult with an age: no under-18 question', await p.$('#flagList [data-i=u18]') === null);
    await answer(p); await tap('#safetyGo');
    await tap('#skipCam'); await tap('#startPlan'); await p.waitForTimeout(300);
    await tap('#sessionStop'); await tap('#stopSave');
    const p2 = await p.evaluate(() => window.__shred.S.rehab.active);
    check('stop with no warning sign: not paused, logged', !p2.paused && p2.notes.some(n => /stopped early/.test(n.text)));

    // Discharge: a readiness "yes" keeps it open; all clear moves it to history with the summary.
    await p.evaluate(() => window.__shred.openDischarge()); await p.waitForTimeout(200);
    await p.click('#disItems .flag-q[data-i="2"] .yes'); await tap('#disSave');
    check('discharge: fear of re-injury → "Not quite yet" with advice', await p.isVisible('#disNotYet') && /Confidence/.test(await p.textContent('#disNotYet')));
    await tap('#disOk');
    await p.evaluate(() => window.__shred.openDischarge()); await p.waitForTimeout(200); await tap('#disSave');
    check('discharge: all clear → "Programme complete" with flare-up advice', await p.isVisible('#disDone') && /flares up/.test(await p.textContent('#disDone')));
    const h = await p.evaluate(() => ({ a: window.__shred.S.rehab.active, h: window.__shred.S.rehab.history.slice(-1)[0] }));
    check('discharge moves the programme to history with a dated summary', !h.a && h.h?.discharge?.at > 0 && h.h.notes.some(n => /Discharged/.test(n.text)));
    await c.close();
    check('no page errors', !errs.length, errs.join(' | '));
  } catch (e) { console.error(e); fails++; }
  await b.close();
  console.log(fails ? `${fails} FAILED` : 'rehab-redflags-ui: all pass'); process.exit(fails ? 1 : 0);
})();
