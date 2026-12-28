// The rehab start flow in the real app (QK phone test, 2026-12-10, items 1–7): warning sign → advice and stop (25 Dec 2026: no continue),
// test first, plans set to the measured range, questions once, one Sources fold, the easy bike/walk screen folded,
// and the hip tests for the pelvis.
// Run: node tests/rehab-flow-ui.cjs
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
    // 15 Dec 2026: a fixed afternoon clock. Before noon the app first asks "Did you train yesterday?" (one question a day),
    // so the Home question this test expects failed every morning; at 2 pm on a Wednesday that question is not due.
    await p.clock.install({ time: new Date('2026-12-16T14:00:00+04:00') });
    const tap = async sel => { await p.click(sel); await p.waitForTimeout(150); };
    const text = async sel => (await p.textContent(sel)) || '';
    const answer = async (yes = () => false) => { for (let i = 0; ; i++) { const rows = await p.$$('#flagList .flag-q'); if (i >= rows.length) break; const id = await rows[i].getAttribute('data-i'); await (await rows[i].$(id === 'dx' || yes(id) ? '[data-v="1"]' : '[data-v="0"]')).click(); } };
    const exNames = () => p.$$eval('#rehabActive [data-train] b', bs => bs.map(x => x.textContent));
    await p.goto('https://shred.local/'); await p.waitForTimeout(400);
    // Short sign-up (2026-12-12): focus first, no posture/activity/food/mind/bloods steps; the name is on the plan screen.
    // complete brief 13 Dec 2026 §2: sign-up is now Welcome → about you → body → route → week → route questions → food → optional health → plan (shared helper).
    await signUp(p, { route: 'rehab', injury: 'Knee', name: 'Test' }); await p.waitForTimeout(800);
    await p.evaluate(() => { window.__shred.S.profile.age = 30; });

    // Item 2: the SI joint / pelvis programme now lists camera tests.
    await tap('#areaChips [data-area=Pelvis]');
    check('pelvic girdle / SI joint pain shows 2 camera tests', /2 camera tests/.test(await text('#condList [data-cond=pelvicGirdle]')));

    // Item 3: an emergency sign stops the flow (QK, 2026-12-12, ChatGPT review 02B): advice and number, no "continue".
    await tap('#areaChips [data-area="Lower back"]'); await tap('#condList [data-cond=lbp]');
    // 25 Dec 2026 (Injury & Recovery brief 05 B2, QA-001, helper "safety"): this used to answer every row and tap Continue.
    // An emergency "yes" now shows the emergency advice at the tap, with every other row still blank, so the test taps
    // that one row only and checks the advice is there with no Continue pressed. Stricter than before, not looser.
    await (await p.$('#flagList .flag-q[data-i="0"] [data-v="1"]')).click(); await p.waitForTimeout(200);
    check('an emergency "yes" routes at once: the form is gone, the other rows were never answered', !(await p.$('#safetyGo')) && !(await p.$('#flagList')));
    const warn = await text('#rsheetBody');
    // 20 Dec 2026: the card gives the ambulance number for where the phone is (Pakistan: Rescue 1122; UAE: 998), so the
    // check expects the number for the zone the test runs in. Before, it accepted only 998/999 and failed in Pakistan time.
    const tzNow = await p.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone);
    const want = tzNow === 'Asia/Karachi' ? /1122/ : /998/;
    check('emergency card keeps the advice and the local emergency number', /Get emergency help now/.test(warn) && want.test(warn), `${tzNow}: ${warn.slice(0, 120)}`);
    check('emergency: no way to continue to a plan', !(await p.$('#flagContinue')) && !(await p.$('#flagTick')));
    await tap('#stopOk');
    // 25 Dec 2026 (Digital Twin brief, requirement 11): the open emergency sign now holds every new start. Choosing a
    // condition again shows the held card, with no safety questions and no way on. Before, the flow simply started over.
    await tap('#areaChips [data-area="Lower back"]'); await tap('#condList [data-cond=lbp]');
    check('an open emergency sign holds a new start: held card, no questions', await p.isVisible('#startHeld') && !(await p.$('#safetyGo')) && !(await p.$('#flagContinue')), (await text('#rsheetBody')).slice(0, 160));
    check('the held start closes activity in the one gate', await p.evaluate(async () => { const G = await import('/js/activity-gate.js'); return G.activityGate(window.__shred.S).exercise === false; }));
    await tap('#stopOk');
    // The rest of this file tests the flow for a member with no open sign, so the sign is marked checked the way
    // Clinician mode does it (js/rehab-flow.js resolveWarning), never by the member's own tap.
    await p.evaluate(async () => { const R = await import('/js/rehab-flow.js'), S = window.__shred.S; R.resolveWarning(S.rehab, 'clinician', { by: 'Test physio (synthetic)' }); R.syncJointUrgent(S, Date.now()); window.__shred.persist?.(); });
    check('once a clinician marks it checked, the hold is lifted', await p.evaluate(async () => { const G = await import('/js/activity-gate.js'), E = await import('/js/exercise-safety.js'), S = window.__shred.S; return { ex: G.activityGate(S).exercise, urgent: E.urgentOpen(S) }; }).then(r => r.urgent.length === 0), '');
    // 25 Dec 2026 (Injury & Recovery brief 05 B3, QA-002, helper "safety"). This block used to answer "yes" to "pain down both legs",
    // expect a "soon" sign with an "I understand, continue" button, press it, and go on to build a plan. That expectation
    // rewarded the unsafe path. Pain down both legs is now an emergency sign: the advice shows at the tap, there is no
    // continue, and it is kept on the record. The plan-building checks below then run for a member with no sign at all.
    await tap('#areaChips [data-area="Lower back"]'); await tap('#condList [data-cond=lbp]');
    check('the both-legs question is still asked', /both legs at the same time/.test(await text('#flagList .flag-q[data-i="3"]')));
    await (await p.$('#flagList .flag-q[data-i="3"] [data-v="1"]')).click(); await p.waitForTimeout(200);
    const both = await text('#rsheetBody');
    check('pain down both legs: emergency advice at once, with the local emergency number', /Get emergency help now/.test(both) && want.test(both) && /both legs/.test(both), both.slice(0, 160));
    check('pain down both legs: no "continue", no tick box, no 2-week wait', !(await p.$('#flagContinue')) && !(await p.$('#flagTick')) && !(await p.$('#safetyGo')) && !/within 2 weeks/.test(both));
    check('pain down both legs: kept on the record and exercise is closed', await p.evaluate(async () => { const G = await import('/js/activity-gate.js'), S = window.__shred.S; return S.rehab.warning?.level === 'emergency' && /both legs/.test(S.rehab.warning.hits[0]) && G.activityGate(S).exercise === false; }));
    await tap('#stopOk');
    await p.evaluate(async () => { const R = await import('/js/rehab-flow.js'), S = window.__shred.S; R.resolveWarning(S.rehab, 'clinician', { by: 'Test physio (synthetic)' }); R.syncJointUrgent(S, Date.now()); window.__shred.persist?.(); });
    // A sign that is not an emergency (two inflammatory signs: "see a doctor within 2 weeks", asked even after a diagnosis)
    // also ends the start now.
    await tap('#areaChips [data-area="Lower back"]'); await tap('#condList [data-cond=lbp]');
    const soonIdx = await p.$$eval('#flagList .flag-q', rows => rows.map((r, i) => (/stiff for more than 30 minutes|psoriasis/.test(r.textContent) ? r.dataset.i : null)).filter(Boolean));
    await answer(id => soonIdx.includes(id)); await tap('#safetyGo');
    check('two rows were found for the see-a-doctor sign', soonIdx.length === 2, soonIdx.join());
    check('a "see a doctor within 2 weeks" sign: the advice, and no way on to the tests or a plan', await p.isVisible('#stopOk') && !(await p.$('#flagContinue')) && !/Step 2 of/.test(await text('#rsheetBody')), (await text('#rsheetBody')).slice(0, 140));
    await tap('#stopOk');
    await tap('#areaChips [data-area="Lower back"]'); await tap('#condList [data-cond=lbp]');
    await answer(); await tap('#safetyGo');
    check('no sign: on to the pain questions (4 steps)', /Step 2 of 4/.test(await text('#rsheetBody')));

    // Items 7 and 1: test first; skipping gives a cautious plan.
    await tap('#seePlan');
    const pl = await text('#rsheetBody');
    check('the range tests come first, before the exercises', await p.isVisible('#testFirst') && /Forward bend/.test(await text('#testFirst')) && /Backward bend/.test(await text('#testFirst')) && await p.isVisible('#tfStart'));
    check('"Skip and use a cautious plan" is offered', /Skip and use a cautious plan/.test(await text('#startPlan')));
    check('the plan preview says it is cautious until measured', /No range measured yet/.test(pl) && /cautious version/.test(pl));
    check('no warning-sign banner on a plan started with no sign', !(await p.$('#rsheetBody #flagBanner'))); // 25 Dec 2026: was "the banner shows", from the removed continue path
    check('one "Sources" fold on the plan', (await p.$$('#rsheetBody #planSources')).length === 1 && !/sources behind/i.test(pl));
    await tap('#startPlan'); await p.waitForTimeout(300);
    const st = await p.evaluate(() => window.__shred.S.rehab.active);
    // 25 Dec 2026 (same change): these two checked the logged "You chose to continue" and its banner. Nothing is continued now.
    check('no acknowledgement is recorded, because none was offered', !st.flagAck && !st.notes.some(n => /You chose to continue/.test(n.text)), JSON.stringify(st.flagAck));
    check('the programme carries no warning banner', !(await p.$('#rehabActive #flagBanner')));
    check('cautious plan: the range line offers to measure now', /No range measured yet/.test(await text('#rangeLine')) && await p.isVisible('#rangeLine [data-romtest]'));

    // Item 1: full vs half lumbar range give different exercise lists.
    const setTests = (phase, fl, ex) => p.evaluate(([ph, f, e]) => { const a = window.__shred.S.rehab.active; a.phase = ph; a.tests = [{ at: Date.now(), test: 'trunkFlexion', value: f, method: 'camera' }, { at: Date.now(), test: 'trunkExtension', value: e, method: 'camera' }]; window.__shred.renderRehab(); }, [phase, fl, ex]);
    await setTests(2, 105, 24); const fullList = await exNames();
    check('full range, phase 3: RDL and back squat are in', fullList.includes('Romanian Deadlift') && fullList.includes('Back Squat'), fullList.join());
    check('full range: "set to your range" line with the angles', /forward bend about 105°, backward bend about 24°/.test(await text('#rangeLine')));
    await setTests(2, 45, 8); const halfList = await exNames();
    check('half range, phase 3: no RDL, back squat or loaded back extension', !['Romanian Deadlift', 'Back Squat', 'Back Extension'].some(x => halfList.includes(x)), halfList.join());
    check('…and the list says what changed and why', /What changed for your range/.test(await text('#rangeChanges')) && /forward bend was about 45°/.test(await p.$eval('#rangeChanges', d => d.textContent)));
    await setTests(0, 45, 8); const half1 = await exNames(); await setTests(0, 105, 24); const full1 = await exNames();
    check('phase 1 differs too (cat-camel vs pelvic tilt)', full1.includes('Cat-Camel') && !half1.includes('Cat-Camel') && half1.includes('Pelvic Tilt'), `${full1} | ${half1}`);

    // Item 5: one Sources fold per plan, no per-exercise sources.
    const sums = await p.$$eval('#rehabActive details > summary', s => s.map(x => x.textContent.trim()));
    check('programme screen: exactly one "Sources" fold', sums.filter(x => x === 'Sources').length === 1, sums.join(' | '));

    // Item 4: the walk / easy bike screen is one line, details folded.
    // 27 Dec 2026, on purpose: Start now runs the whole session, so one exercise is opened from the list.
    await tap('#rehabExList [data-train=walk]');
    check('walk: one short instruction, the rest folded', (await p.$$('#setupSteps > li')).length === 1 && (await p.$$('#setupSteps details')).length === 1 && /QK times your session/.test(await text('#setupTitle')));
    await p.evaluate(() => { document.querySelector('#setup').hidden = true; });

    // Item 6: questions once. End the programme and start the same one again: straight to tests and plan.
    await p.evaluate(() => { const r = window.__shred.S.rehab; r.history.push({ ...r.active, endedAt: Date.now() }); r.active = null; window.__shred.renderRehab(); });
    await tap('#areaChips [data-area="Lower back"]'); await tap('#condList [data-cond=lbp]');
    // 15 Dec 2026: since the 13 Dec review (movement.md) saved answers never skip safety on their own: a repeat visit asks one
    // question first ("Anything new since…?"), not the full list. "No, nothing new" then goes straight to tests and plan.
    check('second visit: one quick safety question, not the full list', !(await p.$('#flagList')) && await p.isVisible('#rkNothing') && await p.isVisible('#rkNew'));
    await tap('#rkNothing');
    check('second visit: "nothing new" goes straight to tests and plan', !(await p.$('#flagList')) && await p.isVisible('#tfStart'));
    check('…with "Update my answers"', await p.isVisible('#updAnswers'));
    await tap('#updAnswers');
    check('"Update my answers" asks the questions again', !!(await p.$('#flagList')));
    await p.evaluate(() => { document.querySelector('#rsheet').hidden = true; });
    // Answers over 6 weeks old: asked again, gently.
    await p.evaluate(() => { window.__shred.S.rehab.answers.lbp.at -= 50 * 864e5; });
    await tap('#condList [data-cond=lbp]');
    check('answers over 6 weeks old: asked again, saying why', !!(await p.$('#flagList')) && /over 6 weeks/.test(await text('#rsheetBody')));
    await p.evaluate(() => { document.querySelector('#rsheet').hidden = true; });

    // Item 7: limited shoulder forward raise removes overhead items.
    await tap('#areaChips [data-area=Shoulder]'); await tap('#condList [data-cond=cuff]');
    await answer(); await tap('#safetyGo'); await tap('#seePlan'); await tap('#startPlan'); await p.waitForTimeout(300);
    const setSh = v => p.evaluate(x => { const a = window.__shred.S.rehab.active; a.phase = 2; a.injured = 'R'; a.tests = [{ at: Date.now(), test: 'shoulderFlexion', value: x, side: 'R', method: 'camera' }, { at: Date.now(), test: 'shoulderAbduction', L: 170, R: x, method: 'camera' }]; window.__shred.renderRehab(); }, v);
    await setSh(100); const low = await exNames();
    check('shoulder forward raise about 100°: no overhead press or pulldown', !['Seated Dumbbell Press', 'Lat Pulldown'].some(x => low.includes(x)), low.join());
    await setSh(165); const high = await exNames();
    check('about 165°: the overhead press is back', high.includes('Seated Dumbbell Press'), high.join());
    await c.close();
    check('no page errors', !errs.length, errs.join(' | '));
  } catch (e) { console.error(e); fails++; }
  await b.close();
  console.log(fails ? `${fails} FAILED` : 'rehab-flow-ui: all pass'); process.exit(fails ? 1 : 0);
})();
