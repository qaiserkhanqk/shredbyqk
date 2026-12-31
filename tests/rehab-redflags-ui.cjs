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
    // 25 Dec 2026 (Injury & Recovery brief 05 B4): the age-group row has three choices, not Yes/No; it is answered by name below.
    const btn = await rows[i].$(pick(id, txt) === 'yes' ? '.yes' : '.no'); if (!btn) continue;
    await btn.click(); await p.waitForTimeout(40);
  }
};
(async () => {
  const b = await launch(), errs = [];
  try {
    // 25 Dec 2026 (Injury & Recovery brief 05 B4, QA-037, helper "safety"). This block used to expect "Are you under 18?" (yes/no)
    // and one combined clearance question; an unknown age with "yes" was then passed on as the number 17. The app now asks
    // the real age group (under 13 / 13 to 17 / 18 or over) and asks about the clinician's check and the guardian's
    // agreement separately. The expectations below are the stricter ones; the old data-i=u18 row no longer exists.
    let { c, p, tap } = await signUp(b, errs);
    await p.evaluate(() => { const pr = window.__shred.S.profile; pr.age = null; delete pr.ageBand; });
    if (await p.$('#areaChips') && !(await p.$('#condList [data-screen]'))) await tap('#areaChips [data-area="Knee"]'); await tap('#condList [data-screen]');
    check('safety check asks the age group when the age is unknown', (await p.$$('#ageBandRow [data-band]')).length === 3 && await p.$('#flagList [data-i=u18]') === null);
    check('the clinician and guardian questions are not shown until "13 to 17" is chosen', await p.$('#flagList [data-i=u18ok]') === null && await p.$('#flagList [data-i=u18dr]') === null);
    await tap('#ageBandRow [data-band="13-17"]');
    check('"13 to 17" adds the clinician question and the guardian question, separately', await p.$('#flagList [data-i=u18dr]') !== null && await p.$('#flagList [data-i=u18ok]') !== null);
    await answer(p, id => (id === 'u18dr' ? 'yes' : 'no'));
    await tap('#safetyGo');
    check('13 to 17 without a guardian\'s agreement: stopped with "Get assessed first"', /Get assessed first/.test(await p.textContent('#rsheetBody')) && /parent or guardian/.test(await p.textContent('#rsheetBody')));
    await tap('#stopOk');
    if (await p.$('#areaChips') && !(await p.$('#condList [data-screen]'))) await tap('#areaChips [data-area="Knee"]'); await tap('#condList [data-screen]');
    await tap('#ageBandRow [data-band="13-17"]');
    await answer(p, id => (id === 'u18ok' ? 'yes' : 'no'));
    await tap('#safetyGo');
    check('13 to 17 without a clinician\'s check: stopped as well', /Get assessed first/.test(await p.textContent('#rsheetBody')) && /physio or doctor should check/.test(await p.textContent('#rsheetBody')));
    await tap('#stopOk');
    if (await p.$('#areaChips') && !(await p.$('#condList [data-screen]'))) await tap('#areaChips [data-area="Knee"]'); await tap('#condList [data-screen]');
    await tap('#ageBandRow [data-band="13-17"]');
    await answer(p, id => (['u18dr', 'u18ok'].includes(id) ? 'yes' : 'no'));
    await tap('#safetyGo');
    check('13 to 17 with both: goes on to the pain form', /Step 2 of 4/.test(await p.textContent('#rsheetBody')));
    await tap('#skipCam'); await tap('#startPlan'); await p.waitForTimeout(300);
    check('no age number was invented', await p.evaluate(() => { const s = window.__shred.S; return !s.profile.age && s.rehab.ageBand === '13-17' && s.profile.ageBand === 'under18'; }));
    const st = await p.evaluate(() => window.__shred.S.rehab.active);
    check('under-18 start is marked and logged as unverified', st?.minor === true && /not verified/.test(st.notes[0].text), JSON.stringify(st?.notes));

    // Stop a session: chest pain → emergency screen, programme paused, stop button gone.
    check('dashboard has "Stop: something feels wrong"', await p.isVisible('#sessionStop'));
    await tap('#sessionStop');
    check('stop sheet lists the exercise stop signs first', /Chest pain or pressure/.test(await p.textContent('#stopList .flag-q:first-child')));
    // 25 Dec 2026 (brief 05 B2): an emergency "yes" acts at the tap now, so there is no Done to press first.
    check('stop sheet: nothing is chosen for the person', (await p.$$('#stopList .on')).length === 0);
    await p.click('#stopList .flag-q:first-child .yes'); await p.waitForTimeout(200);
    check('the emergency advice replaced the form at the tap', !(await p.$('#stopSave')));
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
    if (await p.$('#areaChips') && !(await p.$('#condList [data-screen]'))) await tap('#areaChips [data-area="Knee"]'); await tap('#condList [data-screen]');
    check('adult with an age: no under-18 question', await p.$('#flagList [data-i=u18]') === null);
    await answer(p); await tap('#safetyGo');
    await tap('#skipCam'); await tap('#startPlan'); await p.waitForTimeout(300);
    await tap('#sessionStop'); await tap('#stopSave');
    const p2 = await p.evaluate(() => window.__shred.S.rehab.active);
    // 25 Dec 2026 (brief 04 B): Done with every row blank used to log "No warning signs reported" (the rows came with "No"
    // chosen). Nothing is chosen now, so the log says the questions were not answered. The stop itself is still logged.
    check('stop with no answers: not paused, the stop is logged, and blanks are logged as not answered', !p2.paused && p2.notes.some(n => /Session stopped by the user/.test(n.text)) && p2.notes.some(n => /not answered/.test(n.text)) && !p2.notes.some(n => /No warning signs reported/.test(n.text)) && p2.stops?.length === 1 && p2.stops[0].answered === 0);

    // Discharge: a readiness "yes" keeps it open; all clear moves it to history with the summary.
    // 25 Dec 2026 (Injury & Recovery brief 04 B; kit probe G4, G5, helper "safety"). This block used to open the finish form on a
    // programme still in phase 1 with no session on record, press Finish with the rows left on their pre-chosen "No", and
    // expect "Programme complete". That is the defect the brief names. The checks now are: in phase 1 nothing finishes; a
    // blank form finishes nothing; and a real completion (last phase, three in-limit session days with morning answers,
    // an activity rating, every answer given as "No") still works.
    const ynu = async (list, pick = () => 'no') => { for (const r of await p.$$(`${list} .flag-q`)) await (await r.$(`.${pick(await r.getAttribute('data-i'))}`)).click(); };
    await p.evaluate(() => window.__shred.openDischarge()); await p.waitForTimeout(200);
    await ynu('#disFlags'); await ynu('#disItems'); await tap('#disSave');
    check('discharge in phase 1, every answer "no": the programme stays open', await p.isVisible('#disBlocked') && await p.evaluate(() => !!window.__shred.S.rehab.active));
    await tap('#disOk');
    await p.evaluate(async () => { const R = await import('/js/rehab.js'), a = window.__shred.S.rehab.active, c = R.COND[a.cond], D = 864e5, now = Date.now();
      // 27 Dec 2026 (safety brief): the plan is back-dated, so the day its evidence starts goes back with it (js/ir-safety.js evidenceStart).
      a.phase = c.phases.length - 1; a.phaseStartedAt = now - 100 * D; a.startedAt = a.evidenceFrom = now - 200 * D;
      a.checkins = [3, 2, 1].map(d => ({ at: now - d * D, during: 0, after: 0, nextMorning: 0 })); a.psfs = [{ at: now - D, score: 10, ratings: [10] }]; window.__shred.renderRehab(); });
    await p.evaluate(() => window.__shred.openDischarge()); await p.waitForTimeout(200);
    await tap('#disSave');
    check('discharge: a blank form finishes nothing', /answer every question/i.test(await p.textContent('#disMsg')) && await p.evaluate(() => !!window.__shred.S.rehab.active));
    await ynu('#disFlags'); await ynu('#disItems', id => (id === 'fear' ? 'yes' : 'no')); await tap('#disSave');
    check('discharge: fear of re-injury → "Not quite yet" with advice', await p.isVisible('#disNotYet') && /Confidence/.test(await p.textContent('#disNotYet')));
    await tap('#disOk');
    await p.evaluate(() => window.__shred.openDischarge()); await p.waitForTimeout(200); await ynu('#disFlags'); await ynu('#disItems'); await tap('#disSave');
    check('discharge: all clear → "Programme complete" with flare-up advice', await p.isVisible('#disDone') && /flares up/.test(await p.textContent('#disDone')));
    const h = await p.evaluate(() => ({ a: window.__shred.S.rehab.active, h: window.__shred.S.rehab.history.slice(-1)[0] }));
    check('discharge moves the programme to history with a dated summary', !h.a && h.h?.discharge?.at > 0 && h.h.notes.some(n => /Discharged/.test(n.text)));
    await c.close();
    check('no page errors', !errs.length, errs.join(' | '));
  } catch (e) { console.error(e); fails++; }
  await b.close();
  console.log(fails ? `${fails} FAILED` : 'rehab-redflags-ui: all pass'); process.exit(fails ? 1 : 0);
})();
