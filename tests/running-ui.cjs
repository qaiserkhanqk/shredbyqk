// Running sheet in the real app (js/run-ui.js, 2026-12-10): new plans, gait check first, "Add to my plan",
// week on the schedule, drills library, sprint form check (demo result), re-check card.
// Run: node tests/running-ui.cjs
const { launch } = require('./browser.cjs');
const { signUp } = require('./lib/signup.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.task': 'application/octet-stream' };
let fails = 0;
const check = (name, ok, detail = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
const serve = r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); };
const BANNED = /unlock|elevate|game-changer|prevents? injur|guarantee|\bcures?\b|diagnos|accurate|validated/i;
(async () => {
  const b = await launch(), errs = [];
  try {
    const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } }); await c.route('https://shred.local/**', serve);
    await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    const tap = async sel => { await p.click(sel); await p.waitForTimeout(200); };
    const text = async sel => (await p.textContent(sel).catch(() => '')) || '';
    await p.goto('https://shred.local/'); await p.waitForTimeout(400); // short sign-up 2026-12-12: focus, injury, about, body, plan (name optional, on the plan)
    // complete brief 13 Dec 2026 §2: sign-up is now Welcome → about you → body → route → week → route questions → food → optional health → plan (shared helper).
    await signUp(p, { route: 'rehab', injury: 'Knee', name: 'Test' }); await p.waitForTimeout(800);
    await p.evaluate(() => { const S = window.__shred.S; S.profile.age = 35; S.gaits = []; });
    const openRun = async () => { await p.evaluate(() => document.querySelector('#runBtn').click()); await p.waitForSelector('#rsheet:not([hidden]) #runTestSave', { state: 'attached' /* 29 Dec 2026: with a plan the paces fold under My paces */, timeout: 5000 }); await p.waitForTimeout(200); };

    // 1. Picker lists the new plans; marathon shows levels, Hyrox-style shows divisions, sprint shows sports.
    await openRun();
    const goals = await p.$$eval('#runPlanId option', o => o.map(x => x.textContent));
    check('goals include general, marathon, Hyrox-style and sprint', ['General running', 'Marathon', 'Hyrox-style', 'Sprint and speed'].every(g => goals.some(x => x.includes(g))), goals.join(' | '));
    await p.selectOption('#runPlanId', 'marathon'); await p.waitForTimeout(250);
    check('marathon shows beginner / intermediate / advanced', (await p.$$eval('#runLevel option', o => o.map(x => x.value))).join() === 'beginner,intermediate,advanced');
    // 29 Dec 2026 (QK): at a low weekly distance the marathon becomes a half first, said on the page; nothing starts by itself.
    await p.fill('#runWeekly', '15'); await p.fill('#runLongest', '7'); await tap('#runPlanStart'); await p.waitForTimeout(250);
    const hf = await p.evaluate(() => ({ goal: document.querySelector('#runPlanId')?.value, say: document.querySelector('#runHalfFirst')?.innerText || '', km: document.querySelector('#runWeekly')?.value, plan: window.__shred.S.run.plan, pending: window.__shred.S.run.pendingPlan || null }));
    check('marathon at 15 km a week offers a half marathon first', hf.goal === 'half' && /Half marathon first/.test(hf.say) && /longest run/.test(hf.say) && hf.km === '15' && !hf.plan && !hf.pending, JSON.stringify(hf));
    await p.selectOption('#runPlanId', 'marathon'); await p.waitForTimeout(250); await p.fill('#runWeekly', '40'); await p.fill('#runLongest', '15'); /* 29 Dec 2026: the 7 km longest run above was still in the form, and 40 km a week with 7 km is rightly a half first */ await tap('#runPlanStart'); await p.waitForTimeout(250);
    await tap('#runSkipFilm'); check('marathon at 40 km a week goes ahead', await p.evaluate(() => window.__shred.S.run.plan?.id === 'marathon'));
    await tap('#runPlanStop'); await p.waitForTimeout(250); if (!(await p.isVisible('#runPlanId'))) await openRun();
    // 27 Dec 2026 (QK approved one HYROX plan): choosing it here opens the same set-up as sign-up, with the divisions.
    await p.selectOption('#runPlanId', 'hyrox'); await p.waitForSelector('#fwBox [data-fdiv]', { timeout: 5000 });
    check('HYROX opens its one set-up, with the divisions and a race date', (await p.$$('#fwBox [data-fdiv]')).length >= 4 && (await p.$$('#fwBox [data-fdate]')).length === 2);
    await p.keyboard.press('Escape'); await p.waitForTimeout(250); await openRun();
    await p.selectOption('#runPlanId', 'sprint'); await p.waitForTimeout(250);
    const sports = await p.$$eval('#runSport option', o => o.map(x => x.value));
    check('sprint shows sports incl. football, cricket, hockey and MMA', ['football', 'cricket', 'hockey', 'mma'].every(x => sports.includes(x)), sports.join(','));

    // 2. Paces, then a 10K plan: offered the gait check first (skippable).
    await p.fill('#runTestTime', '25:00'); await p.selectOption('#runTestKind', '5000'); await tap('#runTestSave');
    await p.selectOption('#runPlanId', 'k10'); await p.waitForTimeout(250); await p.fill('#runLongest', '8'); await p.fill('#runWeekly', '20'); await tap('#runPlanStart');
    check('starting a plan offers a 1-minute running video first', await p.isVisible('#runGaitFirst') && /Film my running first/.test(await text('#runGaitFirst')));
    check('…and it can be skipped', await p.isVisible('#runSkipFilm'));

    // 3. Film first → gait result → "Add to my plan" builds the plan with the add-ons.
    await tap('#runFilmFirst');
    check('film first goes to the gait check in running mode', await p.evaluate(() => !document.querySelector('#rsheet').hidden === false) && await p.evaluate(() => document.querySelector('[data-gmode="run"]')?.classList.contains('on') ?? true));
    await p.evaluate(async () => {
      const S = window.__shred.S; S.gaits.push({ at: Date.now(), mode: 'run', view: 'side', cadence: 150, findings: ['Low running cadence', 'Overstriding'], quality: 90 });
      const m = await import('/js/run-ui.js'), box = document.querySelector('#gaitResult'); box.hidden = false; box.innerHTML = '';
      m.afterGait({ mode: 'run', cadence: 150, findings: [{ title: 'Low running cadence' }, { title: 'Overstriding' }], metrics: [{ label: 'Hip extension', value: 'L 9° · R 12°' }] }, false, box);
    });
    await p.waitForTimeout(200);
    const addTxt = await text('#runAddCard');
    check('after the check: "Added because your gait check showed …" with drills', /Added because your gait check showed/.test(addTxt) && /Metronome|strides|Ankling/i.test(addTxt), addTxt.slice(0, 200));
    check('the user confirms with "Add these and build my plan"', /Add these and build my plan/.test(await text('#runAddConfirm')));
    check('the gait snapshot was saved for the re-check', await p.evaluate(() => !!window.__shred.S.gaits.at(-1).snap));
    await p.evaluate(() => document.querySelector('#runAddConfirm').click()); await p.waitForTimeout(500);
    const st = await p.evaluate(() => { const R = window.__shred.S.run; return { plan: R.plan?.id, adds: (R.addons || []).map(a => a.id) }; });
    check('plan built with the confirmed add-ons', st.plan === 'k10' && st.adds.length >= 1, JSON.stringify(st));

    // 4. The plan card: days, targets, warm-up, strength, add-ons with Remove, re-check card.
    await p.waitForSelector('#runPlanCard', { timeout: 3000 }).catch(() => {});
    const plan = await text('#runPlanCard');
    check('the week shows runs on days with targets', /Week 1 of 10/.test(plan) && /Target:/.test(plan) && /(Mon|Tue|Wed|Thu|Fri|Sat|Sun) \d/.test(plan), plan.slice(0, 200));
    // 29 Dec 2026: this member's knee swaps a run due today for a bike, so on a run day there were two warm-ups, not three. Every real run is checked now, on any weekday. 30 Dec 2026: runs named by minutes ("2 × 4 min hard") are counted too.
    const realRuns = await p.$$eval('#runPlanCard .run-sess', l => l.filter(x => x.querySelector('.run-dot') && !x.dataset.changed).map(x => /Warm-up/.test(x.querySelector('details')?.innerText || '')));
    const swapped = await p.$$eval('#runPlanCard .run-sess[data-changed]', l => l.length);
    check('every run has a warm-up with drills', realRuns.length >= 2 && realRuns.length + swapped >= 3 && realRuns.every(Boolean), JSON.stringify({ realRuns, swapped }));
    check('runner strength appears with the gait add-on marked', /Runner strength/.test(plan) && /from your check/.test(plan));
    check('add-ons are listed and removable', await p.isVisible('#runAddons [data-runremove]'));
    check('a re-check card counts down to 4 weeks', /Re-check in 2[78] days/.test(await text('#runRecheck')));
    await tap('[data-runweek="2"]');
    check('week navigation moves to week 2', /Week 2 of 10/.test(await text('#runPlanCard')));
    const before = await p.evaluate(() => window.__shred.S.run.addons.length);
    await tap('#runAddons [data-runremove]');
    check('Remove takes an add-on out of the plan', await p.evaluate(() => window.__shred.S.run.addons.length) === before - 1);
    const shown = await text('#rsheet');
    check('no banned or medical-claim words on the running sheet', !BANNED.test(shown), shown.match(BANNED)?.[0]);

    // 5. Done on a session logs it.
    await tap('[data-runweek="1"]');
    // 19 Dec 2026 (journey brief, run completion): Done on a run now asks the distance (the plan's is one tap). Kept:
    // one tap on "I ran N km" marks it done and logs it. Added: Done → Undo → Done leaves exactly one confirmed run.
    // 30 Dec 2026: Done shows on today and past days only, so on some weekdays week 1 of a plan started today has none yet. Checked here; then the plan is put a week back so its first week is behind them, and a run there is ticked.
    const ahead = () => p.evaluate(() => { const l = [...document.querySelectorAll('#runPlanCard .run-day')], i = l.findIndex(d => d.classList.contains('today')); return { today: i, later: l.slice(i + 1).filter(d => d.querySelector('[data-rundone]')).length, days: l.length }; });
    const first = await ahead();
    check('no Done on a day to come', first.days >= 3 && first.later === 0, JSON.stringify(first));
    await p.evaluate(() => { window.__shred.S.run.plan.startedAt -= 7 * 864e5; document.querySelector('#runBtn').click(); }); await p.waitForTimeout(400); await tap('[data-runweek="1"]');
    const runKey = await p.evaluate(() => [...document.querySelectorAll('#runPlanCard [data-rundone]')].find(b => +b.dataset.km > 0).dataset.rundone);
    const runBtn = `#runPlanCard [data-rundone="${runKey}"]`, runs = () => p.evaluate(() => window.__shred.S.sessions.filter(s => s.ex === 'run').map(s => ({ km: s.km, src: s.kmSource, id: s.workoutId })));
    await p.evaluate(sel => document.querySelector(sel).click(), runBtn); await p.waitForTimeout(300);
    check('Done on a run asks how far, with the plan\'s distance one tap away', /How far did you run\?/.test(await text('#rsheet')) && await p.$('#runDoneAsPlanned') !== null);
    await tap('#runDoneAsPlanned'); await p.waitForTimeout(300);
    check('marking a run done logs it', await p.evaluate(() => Object.keys(window.__shred.S.run.done).length === 1) && (await runs()).length === 1);
    await p.evaluate(sel => document.querySelector(sel).click(), runBtn); await p.waitForTimeout(300);
    check('Undo removes the run from the log and from training', await p.evaluate(() => Object.keys(window.__shred.S.run.done).length === 0) && (await runs()).length === 0, await runs());
    await p.evaluate(sel => document.querySelector(sel).click(), runBtn); await p.waitForTimeout(300);
    await p.fill('#runDoneKm', '5.4'); await tap('#runDoneSave'); await p.waitForTimeout(300);
    const after = await runs(), done = await p.evaluate(k => window.__shred.S.run.done[k], runKey);
    check('Done → Undo → Done: exactly one confirmed run, the distance typed, linked by one event id', after.length === 1 && after[0].km === 5.4 && after[0].src === 'actual' && after[0].id === done?.eventId, { after, done });

    // 6. Re-check due: after 4 weeks, film again and see before/after.
    await p.evaluate(() => { const R = window.__shred.S.run, S = window.__shred.S, old = Date.now() - 30 * 864e5; R.addons.forEach(a => { a.gaitAt = old; a.at = old; }); S.gaits.at(-1).at = old; S.gaits.at(-1).snap = { cadence: 150, hipExt: 9 }; });
    await openRun();
    check('after 4 weeks the re-check card asks to film again', /Time to film your running again/.test(await text('#runRecheck')));
    await p.evaluate(async () => { window.__shred.S.gaits.push({ at: Date.now(), mode: 'run', view: 'side', cadence: 163, findings: [], quality: 90 }); const m = await import('/js/run-ui.js'), box = document.querySelector('#gaitResult'); box.innerHTML = ''; m.afterGait({ mode: 'run', cadence: 163, findings: [], metrics: [{ label: 'Hip extension', value: 'L 15° · R 16°' }] }, false, box); });
    const cmp = await text('#runCompare');
    check('before/after table with "about" numbers and plain words', /Step rate/.test(cmp) && /about 150/.test(cmp) && /about 163/.test(cmp) && /moved the way the drills aim for/.test(cmp), cmp.slice(0, 200));
    check('the comparison talks about patterns, not accuracy', /patterns/.test(cmp) && !/accura|improved accuracy/i.test(cmp));

    // 7. Drills library.
    await openRun(); await tap('#runDrills');
    const lib = await text('#rsheet');
    check('drills library lists A-skip, wickets, pogo hops, Nordic curl, with no evidence labels', ['A-skip', 'Wickets', 'Pogo', 'Nordic'].every(x => lib.includes(x)) && !/Coaching practice|Good evidence|Some evidence/.test(lib) && !/evidence/i.test(lib), (lib.match(/.{0,60}(Coaching practice|evidence).{0,60}/i) || [''])[0] || ['A-skip', 'Wickets', 'Pogo', 'Nordic'].filter(x => !lib.includes(x)).join(', '));
    await tap('#runBack');

    // 8. Sprint form check: filming tips, then a demo result with honest precision.
    await tap('#sprintCheck');
    const tips = await text('#rsheet');
    check('sprint check shows filming tips (side-on, distance, hip height, slow motion)', /side-on/i.test(tips) && /8–10 m/.test(tips) && /hip height/.test(tips) && /slow motion/i.test(tips));
    await p.evaluate(async () => { const m = await import('/js/run-ui.js'), box = document.querySelector('#gaitResult'); box.hidden = false; m.afterSprint(null, { score: 100 }, { demo: true, box }); });
    const spr = await text('#gaitResult');
    check('sprint result: contact, flight, step rate/length, trunk, thigh, foot landing', ['Ground contact', 'Flight', 'Step rate', 'Step length', 'Trunk angle', 'Front thigh', 'Foot landing'].every(x => spr.includes(x)), spr.slice(0, 200));
    check('sprint result states its precision from the frame rate', /fps/.test(spr) && /each frame is/.test(spr));
    check('sprint demo is not saved', await p.evaluate(() => !(window.__shred.S.sprints || []).length));

    // 9. Running on the weekly schedule.
    await p.evaluate(() => { document.querySelector('#rsheet').hidden = true; document.querySelector('[data-tab="train"]').click(); }); await p.waitForTimeout(600);
    const cal = await p.evaluate(() => { const b = document.querySelector('#trainCal'); return { hidden: b.hidden, runs: b.querySelectorAll('.tcal-d.run').length, txt: b.textContent }; });
    check('the training week strip shows planned runs', !cal.hidden && cal.runs >= 3 && /Run/.test(cal.txt), JSON.stringify({ ...cal, txt: cal.txt.slice(0, 120) }));

    // 10. Accessibility basics on the running sheet: every button has a name, every input a label.
    await openRun();
    const a11y = await p.evaluate(() => {
      const sheet = document.querySelector('#rsheet'), bad = [];
      for (const el of sheet.querySelectorAll('button')) if (!(el.textContent.trim() || el.getAttribute('aria-label'))) bad.push('button');
      for (const el of sheet.querySelectorAll('input, select')) if (!el.closest('label') && !el.getAttribute('aria-label') && !(el.id && sheet.querySelector(`label[for="${el.id}"]`))) bad.push(el.id || el.tagName);
      return bad;
    });
    check('running sheet: buttons named, inputs labelled', !a11y.length, a11y.join(','));
    // WCAG A/AA audit of the running sheet with axe-core when it is installed (tests/a11y.cjs needs it too).
    let AXE = process.env.AXE_PATH; try { AXE ||= require.resolve('axe-core/axe.min.js'); } catch { /* optional */ }
    if (AXE && fs.existsSync(AXE)) {
      await p.evaluate(() => document.querySelectorAll('#rsheet details').forEach(d => { d.open = true; })); await p.addScriptTag({ path: AXE });
      const v = await p.evaluate(async () => (await axe.run('#rsheet', { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } })).violations.filter(x => ['critical', 'serious'].includes(x.impact)).map(x => `${x.id}: ${x.nodes.slice(0, 2).map(n => n.target.join(' ')).join(' | ')}`));
      check('running sheet: no critical or serious WCAG A/AA violations (axe)', !v.length, v.join(' ;; '));
    } else console.log('note: axe-core not installed, WCAG audit of the running sheet skipped');
    // The setup's intro line says the same minutes as the timer will run (today's plan dose, not the library default).
    for (const k of ['runEasy', 'runLong', 'runTempo']) {
      const r = await p.evaluate(k => { const sh = window.__shred; sh.openSetup(k); const d = document.querySelector('#setupSteps details'); if (d) d.open = true;
        return { mins: sh.timerMins(k), text: document.querySelector('#setupSteps')?.textContent || '' }; }, k);
      check(`${k}: intro line says the timer's ${r.mins} minutes`, r.mins > 0 && new RegExp(`\\b${r.mins} minutes`).test(r.text) && !/\b10 minutes\b/.test(k === 'runEasy' ? r.text : ''), r.text.slice(0, 200));
    }
    check('no page errors', !errs.length, errs.join(' | '));
  } catch (e) { fails++; console.log('FAIL crashed: ' + e.message); }
  finally { await b.close(); }
  console.log(fails ? `running-ui: ${fails} failing` : 'running-ui: all pass'); process.exit(fails ? 1 : 0);
})();
