// Training, Everfit-style (QK, 2026-12-04): one card and one programme line on the tab; Start opens a workout
// overview (plan, optional "How are you today?", warm-up choice); the set list asks how a set felt only on a lift's
// first and last set; tapping an exercise shows its history; Back returns to Training, which offers "Continue
// workout" (also after the app is closed) or "End workout"; the finish is one screen with the rating and a note.
// Run: node tests/train-flow.cjs   (E2E_BROWSER=chromium|firefox|webkit)
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.wasm': 'application/wasm' };
let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + String(detail).slice(0, 300) : ''}`); if (!ok) fails++; };

(async () => {
  const b = await launch(); require('./lib/midmonth.cjs').midMonth(b); // 1 Jan 2027: 'this month' is empty on the 1st
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' }); await c.addInitScript(() => { try { localStorage.setItem('qk_openfolds', '1'); } catch {} });
  await c.route('https://shred.local/**', r => { let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html'; const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); });
  await c.route(/supabase\.co/, r => r.fulfill({ status: 200, body: '' }));
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  // Visible: rendered and not inside anything hidden (offsetParent is null for fixed overlays, so check rects).
  const vis = s => p.evaluate(s => { const e = document.querySelector(s); if (!e) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; }, s);
  const text = s => p.evaluate(s => document.querySelector(s)?.innerText || '', s);
  const S = () => p.evaluate(() => JSON.parse(localStorage.getItem('shred_qk_v1')));
  const shot = n => process.env.SHOTS ? p.screenshot({ path: path.join(process.env.SHOTS, n + '.png') }) : null; // SHOTS=dir to save screens
  const tap = async sel => { await p.$eval(sel, el => { for (let d = el.closest('details'); d; d = d.parentElement?.closest('details')) if (!el.closest('summary') || el.closest('summary').parentElement !== d) d.open = true; el.scrollIntoView({ block: 'center' }); }); /* opens folds such as Training's "More" (2026-12-09) */ await p.click(sel); await p.waitForTimeout(350); };

  await p.goto('https://shred.local/'); await p.waitForTimeout(800);
  for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p); await p.waitForTimeout(400); }
  // A fresh morning: no check-in yet, so the overview asks (optionally).
  await p.evaluate(() => { const S = JSON.parse(localStorage.getItem('shred_qk_v1')); S.readiness = []; delete S.checkin; S.checkinLog = []; S.program = { id: 'strengthBuilder', start: Date.now(), blockStart: Date.now(), block: 1, log: [], days: 4 }; S.prefs.logMode = 'quick'; S.profile.pain = []; S.profile.weightKg = 80; S.profile.equip = []; localStorage.setItem('shred_qk_v1', JSON.stringify(S)); });
  await p.reload(); await p.waitForTimeout(700);
  await p.click('.tabs [data-tab=train]'); await p.waitForTimeout(500);

  check('Training: one workout card with Start, no exercise fold on it', await vis('#nextCard') && /Start/.test(await text('#nextBtn')) && !(await vis('#todayDetails')) && !(await vis('#qkPlan')));
  check('Training: the programme is one line, not the list of every session', await vis('#progLine') && /\d of \d this week/.test(await text('#progLine')) && !(await vis('#train .hero-day')));
  { // UX sweep 2026-12-05: on a rest day in the calendar the line said "today: Day A". It says "next:" then.
    const rest = await p.evaluate(() => !!document.querySelector('#trainCal .tcal-d.now.rest')), line = await text('#progLine');
    // 27 Dec 2026, deliberate (QK: simplify Training): the line no longer names a session; the card above does. So it can never disagree.
    check('Training: the programme line names no session, so it cannot disagree with the calendar', !/(next|today|done today):/.test(line) && /week \d of 4/i.test(line), `rest=${rest} ${line}`); }
  await tap('#progLine');
  check('…the line opens the full week with every session', await vis('#rsheet .hero-day') && (await p.$$('#rsheet .hero-day')).length >= 2);
  await tap('#rsheetBack');

  await tap('#nextBtn');
  check('Start opens the workout overview: today\'s exercises and minutes in one place', await vis('#rsheet #qkPlan') && (await p.$$('#rsheet #planRows .plan-row')).length > 0 && /min/.test(await text('#planMins')));
  // Optimise pass 2026-12-10: Start at the top; the one readiness question (Home's Great / OK / Rough), optional;
  // no warm-up tick (the warm-up is the first card of the workout list); Log it and the camera under "Other ways".
  check('…"How do you feel today?" is on it, optional (Great / OK / Rough), not a pop-up', await vis('#ovReady') && (await p.$$('#ovReady [data-ovfeel]')).length === 3);
  check('…quick mode: no warm-up tick on the sheet', !(await p.$('#ovWarm')));
  check('…one Start button at the top, and Log it for training done elsewhere', await vis('#rsheetBody #ovStart > #planStart') && !!(await p.$('#rsheet [data-ovlog=log]')));
  check('…and the camera coach, for training without a plan', !!(await p.$('#rsheet [data-ovcam]')));
  await tap('#rsheetBack');
  check('closing the overview puts QK\'s plan back off the tab', !(await vis('#qkPlan')) && await p.evaluate(() => document.querySelector('#qkPlan').parentElement.id === 'qkHome'));

  await tap('#nextBtn'); await tap('#planStart'); await p.waitForTimeout(400);
  check('Start goes straight to the set list (no warm-up, no question pop-up)', await vis('#workout') && await vis('[data-wlex]') && await p.evaluate(() => document.querySelector('#rsheet').hidden));
  check('…the warm-up is the first card of the set list', await p.$eval('#wlList > :first-child', el => el.id === 'wlWarmCard').catch(() => false));
  check('the help line shows for a first workout', await vis('#wlHelp'));
  const ex = await p.evaluate(() => [...document.querySelectorAll('[data-wlex]')].find(e => e.querySelectorAll('.wl-row').length >= 3)?.dataset.wlex); // set 2 must be a middle set
  const row = n => `[data-wlex="${ex}"] .wl-row[data-wln="${n}"]`;
  await tap(`${row(1)} [data-wltick]`);
  check('first set of a new lift: "How did it feel?" (it sets the working weight)', await vis(`${row(1)} .wl-feel`));
  await tap(`${row(1)} [data-wlfeel="2.5"]`);
  await tap(`${row(2)} [data-wltick]`);
  // 28 Dec 2026 (QK, "yes, build it with all four rules", rule 1): any easy set may bring a heavier next one, so a middle set is asked too. Left unanswered below: it never blocks.
  check('a middle set: the feel question is there and marked optional', /optional/.test(await p.$eval(`${row(2)} .wl-feel`, e => e.textContent).catch(() => '')));
  await tap(`[data-wlex="${ex}"] [data-wlhist]`);
  check('tapping the exercise name shows its history and best set', await p.evaluate(() => !document.querySelector('#rsheet').hidden) && /history/i.test(await text('#rsheetBody')) && /Best set/.test(await text('#rsheetBody')), await text('#rsheetBody') + ' / ' + ex);
  await tap('#rsheetBack');

  await tap('#wlBack');
  check('Back from the workout goes to Training', await p.evaluate(() => document.querySelector('#train').classList.contains('on')));
  check('…which now says Continue workout, with End workout', /Continue workout/.test(await text('#nextBtn')) && /End workout/.test(await text('#nextAlt')) && /2 of \d+ sets done/.test(await text('#nextSub')), await text('#nextCard'));
  await p.reload(); await p.waitForTimeout(700); await p.click('.tabs [data-tab=train]'); await p.waitForTimeout(400);
  check('closing the app keeps the workout: still Continue workout after a reload', /Continue workout/.test(await text('#nextBtn')));
  await tap('#nextBtn');
  check('Continue reopens the set list with the ticked sets', await vis('#workout') && (await p.$$(`[data-wlex="${ex}"] .wl-row.done`)).length === 2);
  await tap('#wlBack');

  // 19 Dec 2026 (journey brief check 08, real UI path): an earlier workout today (its own id) is not part of this one.
  const seeded = await p.evaluate(() => { const S = window.__shred.S, d0 = new Date().setHours(0, 0, 0, 0); if (Date.now() - d0 < 2 * 36e5) return false;
    S.sessions.push({ at: d0 + 60e3, ex: 'squat', name: 'Squat', reps: 5, kg: 40, workoutId: 'w-earlier-today' }); return true; });
  await tap('#nextAlt'); await p.waitForTimeout(600);
  if (seeded) {
    const st = await S(), wid = st.wl?.identity?.workoutId, row = (st.workouts || []).find(x => x.workoutId === wid);
    check('Finish summarises this workout only: its own row, "this session", not the earlier one', !!wid && !!row && row.minutes < 120 && /this session/.test(await text('#done')) && !(st.workouts || []).some(x => x.workoutId === 'w-earlier-today'), JSON.stringify({ wid, rows: st.workouts }));
    await p.evaluate(() => { const S = window.__shred.S; S.sessions = S.sessions.filter(x => x.workoutId !== 'w-earlier-today'); }); // later steps use a clean history
  }
  check('End workout: one finish screen with the rating, a note for QK and the cool-down', await vis('#done') && await vis('#done #feelSeg') && await vis('#doneNote') && await vis('#doneStretch'));
  check('…and about how many calories, saying where the number comes from (no watch here: an estimate)', await vis('#doneBurn') && /about \d+ kcal/.test(await text('#doneBurn')) && /Estimate from your weight, time and effort/.test(await text('#doneBurn')), await text('#doneBurn'));
  // How each muscle felt (QK, 2026-12-05): one row per main muscle trained; answers set next time's sets.
  const mrows = await p.$$eval('#done .mf-row > span', els => els.map(e => e.textContent));
  check('…it asks how each main muscle felt (one tap each)', mrows.length >= 1 && mrows.length <= 4, mrows.join());
  // A-to-Z #6 (2026-12-06): the overall Too easy / Just right / Too hard row is always on the finish screen; the
  // per-muscle question sits under it in an optional fold.
  check('…the overall rating is one visible row; each muscle is an optional fold', await vis('#done #feelSeg [data-feelr="right"]') && !!(await p.$('#done details.mf')) && !(await p.$eval('#done details.mf', d => d.open)));
  await p.$eval('#done details.mf', d => { d.open = true; d.scrollIntoView({ block: 'center' }); }); await shot('muscle-feel');
  await p.click('#done .mf-row:first-child [data-v="1"]'); await p.waitForTimeout(200);
  const mf1 = (await S()).muscleFeel || [];
  check('…"Easy" on a muscle is saved and says +1 set next time', mf1.length === 1 && mf1[0].v === 1 && mf1[0].muscle === mrows[0] && /\+1 set/.test(await text('#toast')), JSON.stringify(mf1) + ' ' + await text('#toast'));
  for (const sel of await p.$$('#done .mf-row:not(:first-child) [data-v="0"]')) await sel.click();
  // Joint pain (2026-12-05): optional, one tap on the area per exercise.
  check('…an optional "Any joint pain?" fold lists today\'s exercises with the six areas', await p.$('#done details.jf') && (await p.$$('#done .jf-row')).length >= 1 && (await p.$$('#done .jf-row:first-child [data-jf]')).length === 6);
  await p.$eval('#done details.jf', d => { d.open = true; d.scrollIntoView({ block: 'center' }); });
  const jfEx = await p.$eval('#done .jf-row:first-child [data-jf]', b => b.dataset.jf);
  await p.click('#done .jf-row:first-child [data-area="elbow"]'); await p.waitForTimeout(200);
  check('…one tap flags elbow pain on that exercise and says what happens next time', (await S()).jointFlags?.some(f => f.ex === jfEx && f.area === 'elbow') && /offers a swap/.test(await text('#jfNote')), JSON.stringify((await S()).jointFlags) + ' ' + await text('#jfNote'));
  await p.click('#done .jf-row:first-child [data-area="elbow"]'); await p.waitForTimeout(200);
  check('…tapping it again takes it off', !(await S()).jointFlags?.length);
  await p.fill('#doneNote', 'Left shoulder a bit tight on the last set'); await p.click('#doneClose'); await p.waitForTimeout(400);
  const s = await S();
  check('…the rating and the note are saved for QK', s.feels?.slice(-1)[0]?.rating === (mrows.length > 1 ? 'right' : 'easy') && /shoulder/.test(s.workoutNotes?.slice(-1)[0]?.text || ''), JSON.stringify({ f: s.feels, n: s.workoutNotes }));
  check('…the workout is closed: no Continue, and no second sheet afterwards', s.wl?.done === true && !/Continue/.test(await text('#nextBtn')) && await p.evaluate(() => document.querySelector('#rsheet').hidden));
  // Done today: the session stays in the programme, open to check or change; every session can be opened and started.
  check('done today: the programme still shows today\'s session: "Done today", Today\'s workout, no play icon', await vis('#nextCard') && /done today/i.test(await text('#nextEyebrow')) && /Today's workout/.test(await text('#nextBtn')) && !(await vis('#nextBtn svg')) && /Pick another session/.test(await text('#nextAlt')) && !/Open it to/.test(await text('#nextCard')));
  // 15 Dec 2026 (launch brief §04): today's workout and its Start come first; the programme line follows it.
  check('…above the programme line, so Start is on the first screen', await p.evaluate(() => !!(document.querySelector('#nextCard').compareDocumentPosition(document.querySelector('#progHero')) & Node.DOCUMENT_POSITION_FOLLOWING)));
  await tap('#nextBtn');
  check('"See or change" reopens today\'s sets, ticked and editable', await vis('#workout') && (await p.$$(`[data-wlex="${ex}"] .wl-row.done`)).length >= 2 && /Save changes/.test(await text('#wlFinish')));
  await p.fill(`[data-wlex="${ex}"] .wl-row[data-wln="1"] [data-wlf=reps]`, '7'); await p.dispatchEvent(`[data-wlex="${ex}"] .wl-row[data-wln="1"] [data-wlf=reps]`, 'change');
  await tap('#wlFinish');
  check('…a change is saved, with no second finish screen', (await S()).sessions.filter(x => x.ex === ex).some(x => x.reps === 7) && !(await vis('#done')) && await p.evaluate(() => document.querySelector('#train').classList.contains('on')));
  await tap('#progLine');
  check('the week opens with today\'s session on top', await vis('#rsheet [data-dayreview]'));
  await p.click('#rsheet [data-pday="1"]'); await p.waitForTimeout(250);
  check('another session: Start this workout, with Previous / Next and back to the week', await vis('#rsheet [data-daystart="1"]') && /Start this workout/.test(await text('#rsheet [data-daystart="1"]')) && await vis('#rsheet [data-daygo]') && await vis('#rsheet [data-dayweek]'));
  const t1 = await text('#rsheetTitle'); await p.click('#rsheet [data-daygo="2"]'); await p.waitForTimeout(200);
  check('…Next goes to the next session', (await text('#rsheetTitle')) !== t1 && /session 3 of/i.test(await text('#rsheetBody')), t1 + ' → ' + (await text('#rsheetBody')).slice(0, 200));
  await p.click('#rsheet [aria-label="Previous session"]'); await p.waitForTimeout(200);
  check('…Previous goes back', (await text('#rsheetTitle')) === t1, await text('#rsheetTitle'));
  await p.click('#rsheet [data-daystart="1"]'); await p.waitForTimeout(400);
  check('…and it starts today, after today\'s session was done', await vis('#rsheet #planStart') && (await text('#rsheetTitle')).includes(t1.split(':').pop().trim()), await text('#rsheetTitle'));
  await tap('#rsheetBack');
  await p.evaluate(() => { delete window.__shred.S.program.pick; const S = JSON.parse(localStorage.getItem("shred_qk_v1")); delete S.program.pick; localStorage.setItem("shred_qk_v1", JSON.stringify(S)); });
  // Cardio after the weights: pick the machine and minutes, Done, about how many calories (same in every workout).
  await p.evaluate(() => { window.__shred.S.profile.weightKg = 80; window.__shred.openWorkLog(['cardio20']); }); await p.waitForTimeout(300);
  check('the workout screen lights Training in the tab bar, not Home', await p.evaluate(() => document.querySelector('.tabs [data-tab=train]').classList.contains('on')));
  const cd = '[data-wlcardio="cardio20"]';
  check('cardio: every machine to pick, minutes, no timer', (await p.$$(`${cd} [data-cdm]`)).length >= 6 && (await p.$$(`${cd} [data-cdmin]`)).length >= 4 && !/QK coaches this one with a timer/.test(await text(cd)));
  // 2026-12-12: rower uses the 2024 Compendium steady value (02071, 5.0); the air bike has no source, so it says so.
  await p.click(`${cd} [data-cdm=rower]`); await p.click(`${cd} [data-cdmin="30"]`); await p.waitForTimeout(150);
  check('…80 kg, 30 min rower: about 200 kcal, no estimate note', /About 200 kcal for 80 kg/.test(await text(cd)) && !(await p.$(`${cd} #cdEstNote`)), await text(cd));
  await p.click(`${cd} [data-cdm=airbike]`); await p.waitForTimeout(150);
  check('…air bike: the calories are labelled a rough estimate', /Rough estimate: there is no published figure for air bikes/.test(await text(cd)), await text(cd));
  await p.click(`${cd} [data-cdm=treadmill]`); await p.click(`${cd} [data-cdmin="10"]`); await p.waitForTimeout(150);
  check('…80 kg, 10 min treadmill: about 70 kcal', /About 70 kcal for 80 kg/.test(await text(cd)), await text(cd));
  await p.click(`${cd} [data-cddone]`); await p.waitForTimeout(200);
  check('…Done logs it and keeps the calories', /Done ✓/.test(await text(cd)) && /Treadmill · 10 min/.test(await text(cd)) && /about 70 kcal/.test(await text(cd)) && (await S()).sessions.some(x => x.ex === 'cardio20' && x.kcal === 70));
  await tap('#wlBack');
  // A sport picked once, then a gym programme: no sport tools on Training (QK, 2026-12-04).
  await p.evaluate(() => { const S = JSON.parse(localStorage.getItem('shred_qk_v1')); S.athlete = { sport: 'cricket', role: 'fast', phase: 'off', season: { start: Date.now() } }; if (S.profile.area === 'performance') S.profile.area = 'physical'; localStorage.setItem('shred_qk_v1', JSON.stringify(S)); });
  await p.reload(); await p.waitForTimeout(700); await p.click('.tabs [data-tab=train]'); await p.waitForTimeout(400);
  check('a gym programme hides the Performance lab, even after a sport was picked once', !(await vis('#athleteTools')) && !(await vis('#situationsBtn')));
  check('Training tools: map my body, test how you move, check how you stand', await vis('#bodyMapTile') && await vis('#train [data-go=gait]') && await vis('#postureTile'));

  // Next day, set 1 far heavier than planned (QK, 2026-12-04): no typo question; "How did it feel?" re-plans the rest.
  // 14 Dec 2026 5/5 work (training): a known lift now starts with an automatic lighter warm-up row (QK's rule), which
  // would become row 1. The checks below are about working sets, so "Warm-up set first" is switched off here; the
  // default itself is tested in tests/qk-1214-sets.cjs.
  await p.evaluate(() => { const S = JSON.parse(localStorage.getItem('shred_qk_v1')); S.sessions.forEach(x => { x.at -= 864e5; }); delete S.wl; delete S.checkin; S.prog = { ...(S.prog || {}), override: {} }; S.program.log = []; delete S.program.pick; S.prefs = { ...(S.prefs || {}), warmFirst: false }; localStorage.setItem('shred_qk_v1', JSON.stringify(S)); });
  await p.reload(); await p.waitForTimeout(700); await p.click('.tabs [data-tab=train]'); await p.waitForTimeout(400);
  await tap('#nextBtn'); await tap('#planStart'); await p.waitForTimeout(400);
  const r1 = `[data-wlex="${ex}"] .wl-row[data-wln="1"]`, r2 = `[data-wlex="${ex}"] .wl-row[data-wln="2"]`;
  const planKg = +(await p.inputValue(`${r1} [data-wlf=kg]`));
  await p.fill(`${r1} [data-wlf=kg]`, String(planKg * 2)); await tap(`${r1} [data-wltick]`);
  check('set 1 at double the plan is logged on the first tap (no typo question)', await p.evaluate(s => document.querySelector(s)?.classList.contains('done'), r1), `plan ${planKg}`);
  // Personal best: heavier than ever on this exercise → a 🏆 line under the set.
  check('…and it is marked as a new best (heaviest weight)', /New best · Heaviest weight/.test(await text(`${r1} .wl-pbline`)), await text(`[data-wlex="${ex}"]`));
  // Exercise notes stay for next time.
  await tap(`[data-wlex="${ex}"] [data-wlnote]`);
  await p.fill(`[data-wlnotein="${ex}"]`, 'Seat on hole 4'); await p.press(`[data-wlnotein="${ex}"]`, 'Enter'); await p.waitForTimeout(300);
  await p.$eval(`[data-wlex="${ex}"]`, e => e.scrollIntoView()); await shot('best-note');
  check('a note on an exercise is saved and shown on its card', /Seat on hole 4/.test(await text(`[data-wlex="${ex}"] .wl-note`)) && (await S()).exNotes?.[ex] === 'Seat on hole 4');
  check('…and QK asks how it felt, though the lift is not new', await vis(`${r1} .wl-feel`));
  await tap(`${r1} [data-wlfeel="2.5"]`);
  const next = +(await p.inputValue(`${r2} [data-wlf=kg]`));
  check('…"Good" re-plans set 2 from the heavier set, not the old plan', next > planKg * 1.5, `plan ${planKg}, set 2 ${next}`);
  // Week 4 of the month is a deload in a gym programme; Strength Builder (Get strong) waves in % of the estimated max.
  await p.evaluate(() => { const S = JSON.parse(localStorage.getItem('shred_qk_v1')); S.program.blockStart = Date.now() - 22 * 864e5; S.sessions.forEach(x => { x.at -= 2 * 864e5; }); S.program.log = []; delete S.wl; localStorage.setItem('shred_qk_v1', JSON.stringify(S)); });
  await p.reload(); await p.waitForTimeout(700); await p.click('.tabs [data-tab=train]'); await p.waitForTimeout(400);
  await shot('training');
  // 27 Dec 2026, deliberate (QK: simplify Training): "easy week" for deload, and the line gives one count, "0 of 2 this week".
  check('week 4 of the month: the programme line says it is an easy week', /week 4 of 4 · easy week/i.test(await text('#progLine')), await text('#progLine'));
  await tap('#nextBtn');
  check('…and the plan says why: deload week, fewer sets', /Deload week, the last week of the month: fewer sets/.test(await text('#rsheetBody')), (await text('#rsheetBody')).slice(0, 400));
  await tap('#rsheetBack');
  // Day calendar on top of Training (QK, 2026-12-05): 21 days, today selected, trained days ticked, splits shown.
  await p.evaluate(() => { const S = JSON.parse(localStorage.getItem('shred_qk_v1')); S.plan = { ...(S.plan || {}), days: [1, 2, 3, 4, 5, 6, 0] }; localStorage.setItem('shred_qk_v1', JSON.stringify(S)); });
  await p.reload(); await p.waitForTimeout(700); await p.click('.tabs [data-tab=train]'); await p.waitForTimeout(400);
  // Training redesign (v221, 2026-12-12): the programme leads and the day calendar sits below it.
  // 15 Dec 2026 (launch brief §04 replaces QK 2026-12-05): the week leads Training, the programme sits below today's workout.
  check('the week leads Training, with the programme below it', await vis('#trainCal') && await p.evaluate(() => { const c = document.querySelector('#trainCal'), h = document.querySelector('#progHero'); return !!(c.compareDocumentPosition(h) & Node.DOCUMENT_POSITION_FOLLOWING); }));
  check('…21 days: two weeks back, today, one week ahead', (await p.$$('#trainCal .tcal-d')).length === 21, (await p.$$('#trainCal .tcal-d')).length);
  check('…today is selected and in view', await p.evaluate(() => { const t = document.querySelector('#trainCal .tcal-d.sel'), s = document.querySelector('#trainCal .tcal-strip'); if (!t || t.dataset.tcal !== '0' || !/Today/.test(t.innerText)) return false; const a = t.getBoundingClientRect(), b = s.getBoundingClientRect(); return a.left >= b.left - 1 && a.right <= b.right + 1; }));
  check('…the date shows on every day', await p.evaluate(() => [...document.querySelectorAll('#trainCal .tcal-n')].every(n => /^\d{1,2}$/.test(n.textContent))));
  check('…a trained day is ticked', (await p.$$('#trainCal .tcal-d.done')).length >= 1 && /✓/.test(await text('#trainCal .tcal-d.done')), await text('#trainCal'));
  const splits = await p.evaluate(() => [...document.querySelectorAll('#trainCal .tcal-d.plan .tcal-s')].map(x => x.textContent));
  check('…coming training days show the split planned (Squat, Bench, Deadlift, Press)', splits.length >= 4 && splits.every(x => /Squat|Bench|Deadlift|Press/.test(x)), splits.join(','));
  await shot('training-calendar');
  await tap('#progLine');
  const whens = await p.evaluate(() => [...document.querySelectorAll('#rsheet .hero-when')].map(x => x.textContent));
  check('…the week\'s sessions carry their dates', whens.length >= 2 && whens.every(x => /\b\d{1,2} [A-Z][a-z]{2}\b/.test(x)), whens.join(' | '));
  await tap('#rsheetBack');
  // A past day opens in a panel under the calendar, not in History (QK, 2026-12-05: "It takes me to the history page… I don't want that").
  const doneN = await p.$eval('#trainCal .tcal-d.done', b => b.dataset.tcal);
  await tap(`#trainCal [data-tcal="${doneN}"]`);
  check('…tapping a past trained day opens its panel under the calendar, with sets (weight × reps)', await vis('#trainDay') && (await p.$$('#trainDay .tday-list li')).length >= 1 && /\d+(\.\d+)? ?kg × \d+/.test(await text('#trainDay')), await text('#trainDay'));
  check('…it does not open History', !(await vis('#rsheet')) && !(await vis('#histDayBox')));
  check('…the panel shows the session name, sets and volume', /Squat|Bench|Deadlift|Press|Workout/.test(await text('#trainDay .tday-name')) && /\d+ sets/.test(await text('#trainDay')) && /lifted/.test(await text('#trainDay')), await text('#trainDay'));
  check('…that day is now the selected one', await p.$eval(`#trainCal [data-tcal="${doneN}"]`, b => b.classList.contains('sel')) && !(await p.$eval('#trainCal [data-tcal="0"]', b => b.classList.contains('sel'))));
  await shot('training-day-panel');
  await tap(`#trainCal [data-tcal="${doneN}"]`);
  check('…tapping the same day again closes it', !(await vis('#trainDay')));
  await tap(`#trainCal [data-tcal="${doneN}"]`); await tap('#trainDay [data-tdayclose]');
  check('…✕ closes it too', !(await vis('#trainDay')));
  const emptyN = await p.$$eval('#trainCal .tcal-d', bs => (bs.find(b => +b.dataset.tcal < 0 && !b.classList.contains('done')) || {}).dataset?.tcal);
  await tap(`#trainCal [data-tcal="${emptyN}"]`);
  check('…a past day with nothing says "Nothing logged"', await vis('#trainDay') && /Nothing logged/.test(await text('#trainDay')), await text('#trainDay'));
  await p.$eval('#trainDay', el => { const t = (y) => [{ clientY: y }]; el.dispatchEvent(Object.assign(new Event('touchstart'), { touches: t(100) })); el.dispatchEvent(Object.assign(new Event('touchend'), { changedTouches: t(200) })); });
  await p.waitForTimeout(250);
  check('…swiping down closes it', !(await vis('#trainDay')));
  await tap(`#trainCal [data-tcal="${doneN}"]`); await tap('#trainDay [data-tdayhist]');
  check('…the small "See it in History" link still opens History on that day', await vis('#rsheet #histDayBox') && (await p.$$('#rsheetBody .cal-d.sel')).length === 1);
  await tap('#rsheetBack'); await tap('#trainDay [data-tdayclose]');
  // Log a workout on an earlier day (QK, 2026-12-05): from the empty day's panel, saved with that day's date.
  const k0 = await p.evaluate(() => window.__shred.dayItems().map(x => x[0]).find(k => window.__shred.rxFor(k)?.kg > 0));
  const rx0 = await p.evaluate(k => window.__shred.rxFor(k)?.kg, k0);
  const nSets0 = await p.evaluate(() => window.__shred.S.sessions.length), line0 = await text('#progLine');
  await tap(`#trainCal [data-tcal="${emptyN}"]`);
  check('an empty past day offers "Log a workout for this day"', await vis('#trainDay [data-tdaylog]') && !(await vis('#trainDay [data-tdayadd]')));
  await tap('#trainDay [data-tdaylog]');
  check('…it opens the log sheet for that day, with the programme\'s sessions to pick from', await vis('#rsheet #pastLog') && (await p.$$('#pastLog [data-plday]')).length >= 2 && (await p.$$('#pastLog .pl-ex')).length >= 1, (await text('#rsheetBody')).slice(0, 300));
  check('…untouched rows are empty (the plan\'s reps are only a hint)', await p.$$eval('#pastLog [data-plreps]', is => is.every(i => i.value === '')));
  const k0name = await p.evaluate(k => window.__shred.S && document.querySelector('#pastLog') && [...document.querySelectorAll('#pastLog .pl-ex b')].map(b => b.textContent), k0);
  const libName = await p.evaluate(async k => (await import('./js/library.js')).LIB[k].name, k0);
  if (!k0name.includes(libName)) { await p.selectOption('#plAdd', k0); await p.waitForTimeout(250); }
  const idx = await p.$$eval('#pastLog .pl-ex', (els, n) => els.findIndex(e => e.querySelector('b').textContent === n), libName);
  await p.fill(`#pastLog [data-plkg="${idx}:0"]`, '20'); await p.fill(`#pastLog [data-plreps="${idx}:0"]`, '7');
  await p.fill(`#pastLog [data-plkg="${idx}:1"]`, '20'); await p.fill(`#pastLog [data-plreps="${idx}:1"]`, '6');
  await shot('past-log-sheet'); await tap('#pastLog [data-plsave]');
  const saved = await p.evaluate(() => window.__shred.S.sessions.filter(x => x.past));
  const emptyKey = await p.$eval(`#trainCal [data-tcal="${emptyN}"]`, b => b.getAttribute('aria-label'));
  check('…saving stores two sets with that day\'s date, normal shape, in time order', saved.length === 2 && saved.every(x => x.ex === k0 && x.kg === 20 && x.manual && new Date(x.at).getHours() === 18) && (await p.evaluate(() => window.__shred.S.sessions.every((x, i, a) => !i || a[i - 1].at <= x.at))) && (await p.evaluate(() => window.__shred.S.sessions.length)) === nSets0 + 2, JSON.stringify(saved));
  check('…the panel then shows the sets', !(await vis('#rsheet')) && await vis('#trainDay') && new RegExp(`${libName}`).test(await text('#trainDay')) && /20 ?kg × 7/.test(await text('#trainDay')) && /20 ?kg × 6/.test(await text('#trainDay')), await text('#trainDay'));
  check('…the calendar ticks that day as trained', await p.$eval(`#trainCal [data-tcal="${emptyN}"]`, b => b.classList.contains('done')), emptyKey);
  check('…today\'s plan weight is unchanged', (await p.evaluate(k => window.__shred.rxFor(k)?.kg, k0)) === rx0, `${rx0} → ${await p.evaluate(k => window.__shred.rxFor(k)?.kg, k0)}`);
  check('…and the programme line (today\'s session, sessions this week) is unchanged', (await text('#progLine')) === line0, `${line0} → ${await text('#progLine')}`);
  await shot('past-log-saved');
  check('a day with sets offers "Add a set"', await vis('#trainDay [data-tdayadd]') && !(await vis('#trainDay [data-tdaylog]')));
  await tap('#trainDay [data-tdayadd]');
  check('…the sheet opens with that day\'s exercise and its last set filled in', await vis('#pastLog') && (await p.$$('#pastLog .pl-ex')).length === 1 && (await p.inputValue('#pastLog [data-plkg="0:0"]')) === '20' && (await p.inputValue('#pastLog [data-plreps="0:0"]')) === '6');
  await p.fill('#pastLog [data-plreps="0:0"]', '5'); await tap('#pastLog [data-plsave]');
  check('…saving adds the set to that day', /20 ?kg × 5/.test(await text('#trainDay')) && (await p.evaluate(() => window.__shred.S.sessions.filter(x => x.past).length)) === 3, await text('#trainDay'));
  // A weight set by hand holds through back-dated sets.
  await p.evaluate(k => { const S = window.__shred.S; ((S.prog ||= {}).override ||= {})[k] = { kg: 77.5, at: Date.now() - 6e4 }; }, k0);
  const rxSet = await p.evaluate(k => window.__shred.rxFor(k)?.kg, k0);
  await tap('#trainDay [data-tdayadd]'); await p.fill('#pastLog [data-plkg="0:0"]', '30'); await p.fill('#pastLog [data-plreps="0:0"]', '3'); await tap('#pastLog [data-plsave]');
  check('a weight set by hand is not cancelled by a back-dated set', rxSet === 77.5 && (await p.evaluate(k => window.__shred.rxFor(k)?.kg, k0)) === 77.5, `${rxSet}`);
  const tomorrow = await p.evaluate(() => { const d = new Date(Date.now() + 864e5); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; });
  const today0 = await p.evaluate(() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; });
  await tap('#trainDay [data-tdayclose]');
  await p.evaluate(k => window.__shred.openPastLog(k, false), tomorrow); await p.waitForTimeout(250);
  const fut = await vis('#pastLog');
  await p.evaluate(k => window.__shred.openPastLog(k, false), today0); await p.waitForTimeout(250);
  check('a future day (or today) can never be logged this way', !fut && !(await vis('#pastLog')));
  await p.evaluate(k => { const S = window.__shred.S; delete S.prog.override[k]; S.sessions = S.sessions.filter(x => !x.past); }, k0);
  await p.evaluate(() => { document.querySelector('#rsheet').hidden = true; });
  await tap('#trainCal .tcal-d.plan.fut');
  check('…tapping a coming day shows its planned session and date', await vis('#rsheet .prog-day') && /Planned [a-z]{3} \d{1,2} [a-z]{3}/i.test(await text('#rsheetBody')), (await text('#rsheetBody')).slice(0, 200));
  await tap('#rsheetBack');
  // 31 Dec 2026: the day is set before the month. On the 31st, month minus three was "31 September", which rolls into October.
  // Months back (QK, 2026-12-05: "if I want to go to 3 months back… it should have that yearly calendar as well").
  await p.evaluate(() => { const S = window.__shred.S, t = new Date(); t.setDate(10); t.setMonth(t.getMonth() - 3); t.setHours(18, 0, 0, 0);
    for (let i = 0; i < 3; i++) S.sessions.push({ ex: 'benchPress', name: 'Bench Press', at: t.getTime() + i * 6e4, kg: 60, reps: 8, manual: true }); });
  const old3 = await p.evaluate(() => { const t = new Date(); t.setDate(10); t.setMonth(t.getMonth() - 3); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-10`; });
  await tap('#trainCal [data-tcalpick]');
  check('the month title opens a month calendar with today marked', await vis('#rsheet #cpBox .cp-grid') && (await p.$$('#rsheetBody .cp-d.now')).length === 1);
  for (let i = 0; i < 3; i++) await tap('#rsheetBody [data-cpnav="-1"]');
  check('…‹ three times goes back three months, and the trained day there is dotted', (await p.$$(`#rsheetBody .cp-d.on[data-cpday="${old3}"]`)).length === 1, await text('#cpBox'));
  await tap('#rsheetBody [data-cpview="year"]');
  check('…the title shows the whole year: 12 small months', (await p.$$('#rsheetBody .cp-mini')).length === 12);
  await tap(`#rsheetBody [data-cpmonth="${+old3.slice(0, 4)}-${+old3.slice(5, 7) - 1}"]`);
  await tap(`#rsheetBody [data-cpday="${old3}"]`);
  check('…picking that day opens its panel under the calendar with its sets, not History', !(await vis('#rsheet')) && await vis('#trainDay') && /Bench Press/.test(await text('#trainDay')) && /60 ?kg × 8/.test(await text('#trainDay')), (await text('#trainDay')).slice(-200));
  await tap('#trainDay [data-tdayclose]');
  await p.evaluate(() => { const S = window.__shred.S; S.sessions = S.sessions.filter(x => !(x.ex === 'benchPress' && x.manual)); });
  const before = (await p.$$('#trainCal .tcal-d')).length;
  await p.$eval('#trainCal .tcal-strip', s => { s.scrollLeft = 0; s.dispatchEvent(new Event('scroll')); }); await p.waitForTimeout(250);
  check('swiping the strip to its start loads two more weeks', (await p.$$('#trainCal .tcal-d')).length === before + 14, `${before} → ${(await p.$$('#trainCal .tcal-d')).length}`);
  // History: calendar with trained days, sets per muscle this week, one day's sets.
  check('History line shows on Training once something is logged', await vis('#histLine') && /muscles this week/.test(await text('#histLine')), await text('#histLine'));
  await tap('#histLine');
  check('…opens sets per muscle (all groups) and a month calendar', (await p.$$('#rsheetBody .mb-row')).length === 11 && (await p.$$('#rsheetBody .cal-d')).length >= 28);
  // 2 Jan 2027: the calendar opens on this month, and in the first days of a month every trained day in this test is still in the
  // last one (the file stopped here on 1 January). Then it is opened one month back, as a member would; the checks are unchanged.
  if (await p.evaluate(() => { const m = t => { const d = new Date(t); return d.getFullYear() * 12 + d.getMonth(); }; return !window.__shred.S.sessions.some(x => !x.demo && m(x.at) === m(Date.now())); })) await tap('#rsheetBody [data-histm="-1"]');
  check('…trained days carry a dot', (await p.$$('#rsheetBody .cal-d.on')).length >= 1);
  await shot('history-week');
  await tap('#rsheetBody .cal-d.on');
  await shot('history-day');
  check('…tapping a trained day lists its exercises and sets', (await p.$$('#rsheetBody .hist-day li')).length >= 1, (await text('#rsheetBody')).slice(-300));
  await tap('#rsheetBody [data-histm="-1"]');
  check('…and the month can be changed', (await p.$$('#rsheetBody .cal-d')).length >= 28);
  await tap('#rsheetBack');
  // Warm-up suggestion before a heavy barbell lift: back squat, 100 kg × 5 last time.
  await p.evaluate(() => { const S = window.__shred.S, t = Date.now() - 3 * 864e5; S.sessions = S.sessions.filter(x => x.ex !== 'squat');
    for (let i = 0; i < 3; i++) S.sessions.push({ ex: 'squat', name: 'Back Squat', at: t + i * 6e4, kg: 100, reps: 5, rir: 2.5, manual: true });
    // …after about 12 weeks off, so the app's own plan would be a lighter "welcome back" weight: the 100 kg set by hand
    // must hold for the whole workout, even once a warm-up set is logged (bug fixed 2026-12-05).
    S.sessions.push({ ex: 'squat', name: 'Back Squat', at: Date.now() - 90 * 864e5, kg: 100, reps: 5, rir: 2.5, manual: true, old: true });
    (S.prog ||= {}).override = { squat: { kg: 100, at: Date.now() } }; window.__shred.openWorkLog(['squat']); });
  await p.waitForTimeout(500);
  const sq = '[data-wlex="squat"]';
  await p.$eval(sq, e => e.scrollIntoView()); await shot('warmup');
  check('a heavy barbell lift suggests warm-ups: 40 × 8, 60 × 5, 80 × 3', /Warm up first: 40 kg × 8 · 60 kg × 5 · 80 kg × 3/.test(await text(`${sq} .wl-warm`)), await text(sq));
  await tap(`${sq} [data-wlwarm]`);
  const rowKg = n => p.inputValue(`${sq} .wl-row[data-wln="${n}"] [data-wlf=kg]`);
  check('…Add puts them first as W rows, then the working sets at 100 kg', (await text(`${sq} .wl-row[data-wln="1"] .wl-type`)) === 'W' && await rowKg(1) === '40' && await rowKg(3) === '80' && await rowKg(4) === '100', `${await rowKg(1)} ${await rowKg(3)} ${await rowKg(4)}`);
  check('…and "Previous" lines up with the working sets', /100 kg × 5/.test(await text(`${sq} .wl-row[data-wln="4"] .prev`)) && (await text(`${sq} .wl-row[data-wln="1"] .prev`)) === '–');
  await tap(`${sq} .wl-row[data-wln="1"] [data-wltick]`);
  check('…a ticked warm-up is not a best and asks nothing', !(await p.$(`${sq} .wl-pbline`)) && !(await p.$(`${sq} .wl-feel`)) && !(await vis(`${sq} .wl-warm`)));
  await tap(`${sq} .wl-row[data-wln="4"] [data-wltick]`);
  await p.$eval(sq, e => e.scrollIntoView()); await shot('warmup-added');
  check('…the first working set after warm-ups keeps 100 kg (not the warm-up weight)', await rowKg(5) === '100', await rowKg(5));
  check('…and that working set was logged at 100 kg', await p.evaluate(() => { const d = new Date(); d.setHours(0, 0, 0, 0); const w = window.__shred.S.sessions.filter(x => x.ex === 'squat' && x.at >= d.getTime() && x.type !== 'W'); return w.length === 1 && w[0].kg === 100; }));
  check('…and the working set stays in its own row while warm-ups 2 and 3 wait', await p.evaluate(s => { const r = n => document.querySelector(`${s} .wl-row[data-wln="${n}"]`); return !r(2).classList.contains('done') && !r(3).classList.contains('done') && r(4).classList.contains('done') && r(2).querySelector('.wl-type').textContent === 'W'; }, sq));
  // Regression (2026-12-05): older days at 80 kg, today's working weight set to 100 kg before training. Ticking the
  // warm-ups must not drop the working weight back to the old days' 80 kg.
  await p.evaluate(() => { const S = window.__shred.S, t = Date.now() - 4 * 864e5; S.sessions = S.sessions.filter(x => x.ex !== 'squat');
    for (let i = 0; i < 3; i++) S.sessions.push({ ex: 'squat', name: 'Back Squat', at: t + i * 6e4, kg: 80, reps: 5, rir: 2.5, manual: true, target: 5 });
    (S.prog ||= {}).override = { squat: { kg: 100, at: Date.now() - 60e3 } }; const w = window.__shred.S.wl; if (w) { w.types = {}; w.edit = {}; w.extra = {}; w.warm = {}; w.next = {}; }
    window.__shred.openWorkLog(['squat']); });
  await p.waitForTimeout(400);
  await tap(`${sq} [data-wlwarm]`);
  for (const n of [1, 2, 3]) await tap(`${sq} .wl-row[data-wln="${n}"] [data-wltick]`);
  check('…older days at 80 kg: after all three warm-ups the first working set is still 100 kg', await rowKg(4) === '100', await rowKg(4));
  await tap('#wlBack');
  // Joint pain flagged on bench press last session: next time a swap that loads the elbow differently, or keep it.
  await p.evaluate(() => { const S = window.__shred.S, t = Date.now() - 2 * 864e5; S.sessions = S.sessions.filter(x => x.ex !== 'benchPress'); delete S.jointKeep; delete S.todaySwap;
    S.sessions.push({ ex: 'benchPress', name: 'Bench Press', at: t, kg: 60, reps: 8, rir: 2.5, manual: true }); S.jointFlags = [{ at: t + 6e4, ex: 'benchPress', area: 'elbow' }];
    window.__shred.openWorkLog(['benchPress']); });
  await p.waitForTimeout(400);
  const bp = '[data-wlex="benchPress"]';
  check('joint pain last time: the exercise offers a swap for the same muscles that loads the elbow differently', /Elbow pain flagged here last time/.test(await text(`${bp} .wl-joint`)) && /loads your elbow differently/.test(await text(`${bp} .wl-joint`)) && await vis(`${bp} [data-wljoint=swap]`) && await vis(`${bp} [data-wljoint=keep]`), await text(bp));
  check('…one session only: no pattern note yet', !(await p.$(`${bp} .jnote`)));
  await shot('joint-swap');
  const swapTo = await p.$eval(`${bp} [data-wljoint=swap]`, b => b.dataset.to);
  await tap(`${bp} [data-wljoint=swap]`);
  check('…Swap for today puts the related exercise in the list for today', await p.evaluate(to => window.__shred.S.wl.ids.includes(to) && !window.__shred.S.wl.ids.includes('benchPress') && window.__shred.S.todaySwap?.map?.benchPress === to, swapTo) && !!(await p.$(`[data-wlex="${swapTo}"]`)), swapTo);
  // Same joint in the last two sessions: a calm note pointing to Rehab and a professional; Keep leaves the exercise in.
  await p.evaluate(() => { const S = window.__shred.S, t = Date.now() - 864e5; delete S.todaySwap; delete S.jointKeep;
    S.sessions.push({ ex: 'benchPress', name: 'Bench Press', at: t, kg: 60, reps: 8, rir: 2.5, manual: true }); S.jointFlags.push({ at: t + 6e4, ex: 'benchPress', area: 'elbow' });
    S.wl.ids = ['benchPress']; window.__shred.openWorkLog(['benchPress']); });
  await p.waitForTimeout(400);
  check('…elbow flagged 2 sessions in a row: a calm note with Rehab and a physiotherapist or doctor', /pattern worth checking/.test(await text(`${bp} .jnote`)) && /physiotherapist or doctor/.test(await text(`${bp} .jnote`)) && await vis(`${bp} [data-wljoint=rehab]`), await text(bp));
  await tap(`${bp} [data-wljoint=keep]`);
  check('…Keep leaves bench press in and the offer goes', !!(await p.$(bp)) && !(await p.$(`${bp} .wl-joint`)) && (await S()).jointKeep?.benchPress > 0);
  check('…the flags go in the weekly lines for the coach', await p.evaluate(() => window.__shred.progressionLines()).then(t => /Joint pain flagged by the client this week:\n(Barbell )?Bench Press: elbow pain flagged \(2 sessions\)/.test(t)));
  await p.evaluate(() => { const S = window.__shred.S; S.jointFlags = []; S.sessions = S.sessions.filter(x => x.ex !== 'benchPress'); });
  await tap('#wlBack');
  // Progress photos: add one, it shows; a second pose starts empty.
  // How each muscle felt changes the sets: "Easy" twice on today's first muscle → +2 sets on its first exercise.
  // Week 1 of a fresh month (the deload check above left it in week 4, where the change is off on purpose).
  const adj = await p.evaluate(() => { const S = window.__shred.S; S.program.blockStart = Date.now() - 2 * 864e5; S.prog.lastDeload = 0; S.prog.lightAt = 0; S.muscleFeel = []; const before = window.__shred.dayItems().map(x => [x[0], +x[1]]); return { before, first: before[0][0] }; });
  const firstMuscle = await p.evaluate(async id => (await import('./js/library.js')).LIB[id].muscles[0], adj.first);
  const after = await p.evaluate(m => { const H = window.__shred, now = Date.now(); H.S.muscleFeel = [{ at: now - 2 * 864e5, muscle: m, v: 1 }, { at: now - 864e5, muscle: m, v: 1 }]; return H.dayItems().map(x => [x[0], +x[1]]); }, firstMuscle);
  check('…two "Easy" answers on a muscle: its first exercise gets +2 sets', after[0][1] === adj.before[0][1] + 2, `${firstMuscle} ${JSON.stringify(adj.before[0])} → ${JSON.stringify(after[0])}`);
  const deloadAfter = await p.evaluate(() => { const S = window.__shred.S; S.program.blockStart = Date.now() - 22 * 864e5; return window.__shred.dayItems().map(x => +x[1])[0]; });
  check('…but not in the deload week', deloadAfter <= adj.before[0][1], `${deloadAfter} vs ${adj.before[0][1]}`);
  check('…other exercises keep their sets', after.slice(1).every((x, i) => x[0] !== adj.before[i + 1][0] || x[1] === adj.before[i + 1][1] || adj.before.findIndex(y => y[0] === x[0]) === 0));
  await p.evaluate(() => { window.__shred.S.muscleFeel = []; });
  // 29 Dec 2026, deliberate (independent review): the squat is on the weekly build-up (js/loadplan.js), which goes down as well as
  // up on purpose, so it says nothing there. The message is checked on a lift outside the build-up, the Romanian deadlift.
  const flat = ex => p.evaluate(ex => { const S = window.__shred.S, t = Date.now() - 12 * 864e5; S.sessions = S.sessions.filter(x => x.ex !== ex); (S.prog ||= {}).resets = []; delete S.prog.stallSeen; S.prog.override = {};
    for (let d = 0; d < 4; d++) for (let i = 0; i < 3; i++) S.sessions.push({ ex, name: ex, at: t + d * 3 * 864e5 + i * 6e4, kg: 100, reps: 5, rir: 2.5, manual: true });
    window.__shred.openWorkLog([ex]); }, ex);
  await flat('squat'); await p.waitForTimeout(500);
  check('a squat on the weekly build-up is never called stuck', await vis('[data-wlex="squat"]') && !(await p.$('[data-wlex="squat"] .wl-stall')), await text('[data-wlex="squat"]'));
  // A lift stuck for 3 sessions: offer a 10% reset or a swap.
  await flat('rdl');
  await p.waitForTimeout(500);
  check('a lift flat for 3 sessions: "Stuck for 3 sessions" with a reset and a swap', /Stuck for 3 sessions/.test(await text('[data-wlex="rdl"] .wl-stall')) && /Reset to 90 kg/.test(await text('[data-wlex="rdl"] .wl-stall')), await text('[data-wlex="rdl"]'));
  await p.$eval('[data-wlex="rdl"]', e => e.scrollIntoView()); await shot('stall');
  await tap('[data-wlex="rdl"] [data-wlstall=reset]');
  const firstWork = await p.evaluate(() => [...document.querySelectorAll('[data-wlex="rdl"] .wl-row')].find(r => r.querySelector('.wl-type').textContent !== 'W')?.querySelector('[data-wlf=kg]').value);
  check('…Reset sets today\'s working sets at 90 kg and the prompt goes', firstWork === '90' && !(await p.$('[data-wlex="rdl"] .wl-stall')), firstWork);
  await tap('#wlBack');
  // Rest day (QK, 2026-12-05): "Train anyway" opens the whole workout, not one exercise on its own.
  await p.evaluate(() => { const S = JSON.parse(localStorage.getItem('shred_qk_v1')), wd = new Date().getDay(); S.plan = { ...(S.plan || {}), days: [(wd + 2) % 7, (wd + 4) % 7] };
    S.sessions.forEach(x => { x.at -= 3 * 864e5; }); delete S.wl; S.program.log = []; delete S.program.pick; S.checkinLog = []; S.readiness = []; localStorage.setItem('shred_qk_v1', JSON.stringify(S)); });
  await p.reload(); await p.waitForTimeout(700); await p.click('.tabs [data-tab=train]'); await p.waitForTimeout(400);
  check('rest day on Training: the card says rest day and offers Train anyway first', /Rest day/i.test(await text('#nextEyebrow')) && /Train anyway/.test(await text('#nextCta')) && !(await p.isVisible('#nextAlt')) /* 28 Dec 2026, deliberate (QK: training is just for training): no Calm now here */, `${await text('#nextEyebrow')} | ${await text('#nextCta')} | ${await text('#nextAlt')}`);
  await tap('#nextBtn');
  check('…Train anyway opens the workout overview with every exercise', (await vis('#planStart')) && !(await vis('#setup')), (await text('#rsheetBody')).slice(0, 200));
  await tap('#planStart'); await p.waitForTimeout(400);
  check('…and starting it shows the whole workout list', (await p.$$('#wlList .wl-ex')).length >= 3, String((await p.$$('#wlList .wl-ex')).length));
  await tap('#wlBack');
  await p.click('#meBtn'); await p.waitForTimeout(500);
  check('Progress has the photos card, front first', await vis('#photoCard') && /No photo yet/.test(await text('#photoCard')));
  const png = await p.evaluate(async () => { const c = document.createElement('canvas'); c.width = 900; c.height = 1200; const g = c.getContext('2d'); g.fillStyle = '#c55'; g.fillRect(0, 0, 900, 1200); return c.toDataURL('image/png').split(',')[1]; });
  await p.setInputFiles('#phFile', { name: 'front.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
  await p.waitForTimeout(900);
  check('…a photo is saved, shrunk, and shown with its date', (await p.$$('#photoCard .ph-pair img')).length === 1 && /Take another one/.test(await text('#photoCard')), await text('#photoCard'));
  check('…stored on the phone only, not in the synced data', !JSON.stringify(await S()).includes('front.png') && !(await S()).photos);
  await p.$eval('#photoCard', e => e.scrollIntoView()); await shot('photos');
  await tap('#photoCard [data-ppose=side]');
  check('…the side pose has its own photos', /No photo yet/.test(await text('#photoCard')));
  { // Training days that leave today out: the calendar says Rest, and the programme line says "next:", not "today:".
    await p.evaluate(() => { const S = JSON.parse(localStorage.getItem('shred_qk_v1')); const t = new Date().getDay(); S.plan = { ...(S.plan || {}), days: [1, 3, 5].includes(t) ? [2, 4] : [1, 3, 5] }; localStorage.setItem('shred_qk_v1', JSON.stringify(S)); });
    await p.reload(); await p.waitForTimeout(700); await p.click('.tabs [data-tab=train]'); await p.waitForTimeout(500);
    const rest = await p.evaluate(() => !!document.querySelector('#trainCal .tcal-d.now.rest')), line = await text('#progLine');
    // 27 Dec 2026, deliberate (QK: simplify Training): the line names no session any more, on a rest day or a training day.
    check('rest day in the calendar → the programme line does not name a session for today', !/(next|today|done today):/.test(line), `rest=${rest} ${line}`); }
  { // UX sweep #23: one weekly count. The client chose 2 days; the programme has 4: "of 2", the other 2 optional.
    await p.evaluate(() => { const S = JSON.parse(localStorage.getItem('shred_qk_v1')); S.profile.weeklyGoal = 2; delete S.commit; S.program.days = 4; S.program.log = []; localStorage.setItem('shred_qk_v1', JSON.stringify(S)); });
    await p.reload(); await p.waitForTimeout(700); await p.click('.tabs [data-tab=train]'); await p.waitForTimeout(500);
    const line = await text('#progLine');
    check('#23 Training counts the days the client chose ("0 of 2"), never the programme\'s four', /0 of 2 this week/.test(line), line);
    await tap('#progLine');
    check('#23 …the week sheet marks the extra sessions "Optional" and shows 2 dots', (await text('#rsheet .hero-days')).includes('Optional') && (await p.$$('#rsheet .wk-dots i')).length === 2, await text('#rsheet .wk-row'));
    await tap('#rsheetBack');
    await p.click('.tabs [data-tab=today]'); await p.waitForTimeout(400);
    check('#23 …and Home says the same number', /of 2 this week/.test(await text('#hwSub')), await text('#hwSub')); }
  { // UX sweep #24: a first workout offered on a day that isn't one of their training days says so.
    // 17 Dec 2026: sign-up now really confirms the week (brief §1C), and a confirmed rest day stays a rest day (complete
    // brief stage 9). This case is a week never confirmed (e.g. quick start), so the setup clears planAcceptedAt.
    await p.evaluate(() => { const S = JSON.parse(localStorage.getItem('shred_qk_v1')), wd = new Date().getDay(); delete S.profile.planAcceptedAt; S.plan = { ...(S.plan || {}), days: [(wd + 2) % 7, (wd + 4) % 7] }; S.sessions = []; S.classes = []; if (S.run) S.run.log = []; S.program.log = []; localStorage.setItem('shred_qk_v1', JSON.stringify(S)); });
    await p.reload(); await p.waitForTimeout(700); await p.click('.tabs [data-tab=train]'); await p.waitForTimeout(500);
    const eb = await text('#nextEyebrow');
    check('#24 a workout on a rest day says "Optional today", not "Today\'s workout"', /Optional today/i.test(eb), eb);
    await p.click('.tabs [data-tab=today]'); await p.waitForTimeout(400);
    check('#24 …Home\'s workout line says the same', (await text('#hwEyebrow')) === eb, await text('#hwEyebrow')); }
  { // UX sweep #15: rehab is one tap from Training for everyone, not only for people who chose rehab at sign-up.
    await p.evaluate(() => { const S = JSON.parse(localStorage.getItem('shred_qk_v1')); S.profile.area = 'physical'; S.profile.also = []; delete S.rehab; localStorage.setItem('shred_qk_v1', JSON.stringify(S)); });
    await p.reload(); await p.waitForTimeout(700); await p.click('.tabs [data-tab=train]'); await p.waitForTimeout(500);
    await p.evaluate(() => { const d = document.querySelector('#progSwitch'); if (d) d.open = true; }); // other programmes sit under one fold (QK 2026-12-11)
    check('#15 Training ends with "Pain or injury?" for a client who didn\'t pick rehab', await vis('#painLine') && /Pain or injury/i.test(await text('#painLine')), await text('#painLine'));
    await tap('#painLine');
    check('#15 …it opens Rehab', await p.evaluate(() => document.querySelector('#rehab')?.classList.contains('on')));
    await p.evaluate(() => { const S = JSON.parse(localStorage.getItem('shred_qk_v1')); S.profile.area = 'rehab'; S.rehab = { ...(S.rehab || {}), active: { cond: 'lbp', startedAt: Date.now(), phase: 0, phaseStartedAt: Date.now(), acts: [], psfs: [], checkins: [], tests: [], kneeTests: [], notes: [], lastReassessAt: Date.now() } }; localStorage.setItem('shred_qk_v1', JSON.stringify(S)); }); // rehab shows on Training with a plan running (QK 2026-12-11)
    await p.reload(); await p.waitForTimeout(700); await p.evaluate(() => document.querySelector('.tabs [data-tab=train]').click()); await p.waitForTimeout(500); // a rehab check-in sheet may be open over the tabs
    await p.evaluate(() => { const d = document.querySelector('#progSwitch'); if (d) d.open = true; });
    check('#15 …and is hidden when the Rehab section is already on Training', !(await vis('#painLine'))); }
  check('no page errors', !errs.length, errs.join(' | '));
  await b.close();
  console.log(fails ? `train-flow: ${fails} FAILED` : 'train-flow: all pass'); process.exit(fails ? 1 : 0);
})();
