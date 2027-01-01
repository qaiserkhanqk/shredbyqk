// 26 Dec 2026, deliberate (QK: "all scores on the home page, Longevity is the assessments, extremely simple"): the assessments are tiles at the top of Longevity (#lgAssess), so nothing has to be opened first.
// Bloods plan on screen. Sign-up's bloods step offers "I'll do it later" (complete brief 13 Dec 2026 §2); Home asks "Have recent blood
// results?" as one of its daily questions and results go in on the Bloods page → the plan has the bloods changes and
// the Home card says what changed (Why line, Undo); no results → the normal plan, and the reminder on day 7; "Don't
// ask again" stops it; the simplified Bloods page (header, needs attention, plan changes, everything else folded); a
// mock PDF upload → card → plan; the hormones section with a home test strip; and the coach demo edit.
// Saves a screenshot to docs/screenshots/bloods-simple.png. Run: node tests/bloodsplan-ui.cjs
const { launch } = require('./browser.cjs');
const { passLife, passHealth } = require('./lib/signup.cjs'); // 23 Dec 2026: the health step now comes before the bloods step
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.wasm': 'application/wasm' };
const K = 'shred_qk_v1', DAY = 864e5;
let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + String(detail).slice(0, 300) : ''}`); if (!ok) fails++; };

// A one-page text PDF lab report (the same shape as tests/pdftext.test.mjs).
function reportPdf() {
  const rows = [[50, 800, 'City Lab - Blood report'], [50, 780, 'Collected: 02/12/2026'], [50, 740, 'Ferritin'], [250, 740, '18'], [320, 740, 'ug/L'], [400, 740, '30 - 400'], [50, 720, 'HbA1c'], [250, 720, '6.1'], [320, 720, '%'], [400, 720, '4.0 - 5.6']];
  const c = `BT /F1 10 Tf ${rows.map(([x, y, t]) => `1 0 0 1 ${x} ${y} Tm (${t}) Tj`).join(' ')} ET`;
  const objs = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [4 0 R] /Count 1 >>', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents 5 0 R >>', `<< /Length ${c.length} >>\nstream\n${c}\nendstream`];
  let out = '%PDF-1.4\n'; objs.forEach((o, i) => { out += `${i + 1} 0 obj\n${o}\nendobj\n`; }); out += 'trailer\n<< /Root 1 0 R >>\n%%EOF';
  return Buffer.from(out, 'latin1');
}

(async () => {
  const b = await launch();
  const ctx = async () => {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' }); await c.addInitScript(() => { try { localStorage.setItem('qk_openfolds', '1'); } catch {} });
    await c.route('https://shred.local/**', r => { let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html'; const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); });
    await c.route(/supabase\.co|fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, body: '' }));
    const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
    // 15 Dec 2026: a fixed afternoon clock. Before noon the app first asks "Did you train yesterday?" (one question a day),
    // so the Home question this test expects failed every morning; at 2 pm on a Wednesday that question is not due.
    await p.clock.install({ time: new Date('2026-12-16T14:00:00+04:00') });
    return { c, p, errs };
  };
  const helpers = p => ({
    vis: s => p.evaluate(s => { const e = document.querySelector(s); if (!e || e.closest('[hidden]')) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; }, s),
    text: s => p.evaluate(s => document.querySelector(s)?.innerText || '', s),
    S: () => p.evaluate(k => JSON.parse(localStorage.getItem(k)), K),
    setS: f => p.evaluate(([k, f]) => { const S = JSON.parse(localStorage.getItem(k)); new Function('S', f)(S); localStorage.setItem(k, JSON.stringify(S)); }, [K, f]),
    tap: async s => { await p.click(s); await p.waitForTimeout(200); },
  });
  const toBloods = async p => { await p.click('.tabs [data-tab=longevity]'); await p.waitForTimeout(300); await p.click('#lgBio [data-bio=bloods]'); await p.waitForTimeout(500); };
  // complete brief 13 Dec 2026 §2: Welcome → about you (name) → height and weight → route → usual week → goal →
  // training → food → optional health → bloods ("I'll do it later") → plan. Returns what the bloods step offered.
  const signUp = async p => {
    const seen = { bloods: false, later: false };
    await p.goto('https://shred.local/'); await p.waitForTimeout(500);
    await p.click('#obMake'); await p.fill('#aboutName', 'Sara'); await p.click('#aboutYou [data-about=gender][data-val=man]'); await p.fill('#aboutYears', '30'); // 23 Dec 2026 (audit fixes): About you needs a gender and an age, and one health step (conditions, then a safety check) comes before the plan.
    for (const s of ['#aboutNext', '#obBodySkip', '#obAreas [data-area=physical]', '#obLifeSkip', '#obGoals [data-goal=muscle]', '#obTrainNext', '#obFoodSkip', '#obMindSkip']) { await p.click(s); await p.waitForTimeout(150); }
    // 23 Dec 2026 (female brief, Layer 2): deliberate change of order in sign-up (js/app.js OB_STEPS). The health step,
    // with the optional "Cycle & life stage" card for an adult woman, now comes BEFORE the bloods step, so nothing about
    // blood tests is shown before the health answers. Same taps as before, health first (helpers: tests/lib/signup.cjs).
    await passLife(p); await passHealth(p); await p.waitForTimeout(150);
    seen.bloods = await p.isVisible('#obBloods').catch(() => false); seen.later = await p.isVisible('#obBloodsLater').catch(() => false);
    await p.click('#obBloodsLater'); await p.click('#obDone');
    return seen;
  };

  try {
    /* ---------- 1. No bloods step at sign-up; Home asks; a result typed on the Bloods page changes the plan ---------- */
    {
      const { c, p, errs } = await ctx(), h = helpers(p);
      const saw = await signUp(p); await p.waitForTimeout(1000);
      const s0 = await h.S();
      // complete brief 13 Dec 2026 §2: sign-up has a bloods step again (stage 7), with "I'll do it later" (was: no
      // bloods step). Choosing later saves only that choice (longevity.signup = later) and no blood results or plan changes.
      check('sign-up: the bloods step can be put off with "I\'ll do it later", and no results or plan changes are saved', saw.bloods && saw.later && (!s0.longevity?.signup || s0.longevity.signup.choice === 'later') && !Object.keys(s0.bloodPlan?.changes || {}).length, JSON.stringify({ saw, l: s0.longevity || null }));
      // Home asks it as the last of the daily questions; the earlier ones are marked answered here (seeded in localStorage).
      await h.setS(`S.profile.laterQ = { done: Object.fromEntries(['level', 'activity', 'twin' /* 31 Dec 2026: the Twin question */, 'sleep', 'diet', 'stress', 'posture', 'style', 'sport'].map(i => [i, Date.now()])) }; for (const k of ['quickStart', 'startedAt', 'signedUpAt']) if (S.profile[k]) S.profile[k] -= 864e5;`); // not day one (master brief)
      await p.goto('https://shred.local/'); await p.waitForTimeout(900);
      check('Home asks "Have recent blood results?" with one button, and "Not now"', /Have recent blood results\?/.test(await h.text('#laterQ')) && /Add my results/.test(await h.text('#laterQ [data-lq=go]')) && await h.vis('#laterQ [data-lq=skip]'), await h.text('#laterQ'));
      await h.tap('#laterQ [data-lq=go]'); await p.waitForTimeout(500);
      await p.waitForTimeout(600);
      check('"Add my results" opens the Bloods page', (await p.evaluate(() => document.querySelector('.screen.on')?.id)) === 'bloods', await p.evaluate(() => document.querySelector('.screen.on')?.id));
      if (!(await h.vis('#bdAdd'))) await h.tap('[data-bdup]');
      check('Bloods page: a PDF or typing (no photo reader in a browser)', await p.isDisabled('[data-lgbscan]') && !!(await p.$('#bdPdf')) && !!(await p.$('#lgbVal')));
      await p.evaluate(() => document.querySelectorAll('#bdAdd details').forEach(d => { d.open = true; }));
      // 13 Dec 2026 review (clinical.md missing range): plan changes need the lab's printed range, so it is typed too.
      await p.selectOption('#lgbId', 'hb'); await p.fill('#lgbVal', '105'); await p.fill('#lgbLo', '120'); await p.fill('#lgbHi', '155'); await h.tap('[data-lgbadd]'); await p.waitForTimeout(600);
      check('typed result saved', ((await h.S()).longevity?.bloods || []).some(x => x.id === 'hb'), JSON.stringify((await h.S()).longevity?.bloods || null));
      await p.click('.tabs [data-tab=today]'); await p.waitForTimeout(1200);
      const st = await h.S();
      check('the plan has the bloods changes (haemoglobin below range: watch tiredness, see the doctor)', !!st.bloodPlan?.changes?.['hb:watchFatigue'] && !!st.bloodPlan.changes['hb:seeDoctor'], Object.keys(st.bloodPlan?.changes || {}));
      // 18 Dec 2026 (department finding L1): the changes are suggested in ONE preview and apply only when accepted.
      const pv = await h.text('#bpHome');
      // 27 Dec 2026 (QK's order, js/bloods-switch.js): deliberate change. Blood results can now change the plan once she says yes. The old
      // "notes only" wording is still checked, with the switch off, in tests/bloodsplan.test.mjs and tests/bloods-report-plan.test.mjs.
      check('L1: the Home card is one plan preview (calories, meals, activity, strength, stress, recovery): ideas, not medical advice, and no claim of a review', await h.vis('#bpHome #bpPreview') && ['Calories', 'Meals', 'Activity', 'Strength training', 'Stress', 'Recovery and sleep'].every(x => pv.includes(x)) && /Coaching ideas, not medical advice\./.test(pv) && /Nothing changes until you choose/.test(pv) && !/reviewed|signed off|approved/i.test(pv), pv); // 22 Dec 2026 (one-phone brief §4): was "Nothing changes until you choose"; unreviewed rules are now information only
      check('L1: nothing is applied before accepting', Object.values((await h.S()).bloodPlan.changes).filter(c => c.area !== 'nudge').every(c => c.pending));
      await p.evaluate(() => document.querySelectorAll('#bpPreview details').forEach(d => { d.open = true; }));
      check('L1: the result behind it shows date, value and unit, lab range and how it was entered', /Haemoglobin 105 g\/L · sample/.test(await h.text('#bpPreview')) && /lab range 120–155/.test(await h.text('#bpPreview')) && /Typed in by you/.test(await h.text('#bpPreview')), await h.text('#bpPreview'));
      await h.tap('#bpPreview [data-bppreview=accept]'); await p.waitForTimeout(400);
      check('L1: "Add the ticked changes" applies them', Object.values((await h.S()).bloodPlan.changes).every(c => !c.pending));
      const card = await h.text('#bpHome');
      check('the Home card explains what changed, each with a Why line', await h.vis('#bpHome .bp-card') && /from your blood results/i.test(card) && /Why: Haemoglobin 105/.test(card), card);
      check('each change has Undo', (await p.$$('#bpHome [data-bp=undo]')).length >= 2);
      check('no diagnose/treat/cure words on the card', !/diagnos(?!is\.)|treat|cure|prevent/i.test(card.replace(/not a diagnosis/i, '')), card);
      await h.tap('#bpHome [data-bp=undo][data-key="hb:watchFatigue"]');
      check('Undo takes that change out of the plan', !(await h.S()).bloodPlan.changes['hb:watchFatigue']);
      check('no page errors', !errs.length, errs.join(' | '));
      await c.close();
    }

    /* ---------- 2. No results → normal plan, reminder on day 7, Don't ask again ---------- */
    {
      const { c, p, errs } = await ctx(), h = helpers(p);
      await signUp(p); await p.waitForTimeout(1000);
      let st = await h.S();
      // complete brief 13 Dec 2026 §2: "I'll do it later" at the bloods step is saved again (longevity.signup), and the
      // day-7 reminder counts from that choice (was: no such choice; the count started from ask.since only).
      const since = st.longevity?.signup?.at || st.bloodPlan?.ask?.since || 0;
      check('no results: normal plan, no bloods changes, no card', !Object.keys(st.bloodPlan?.changes || {}).length && !(await h.vis('#bpHome .bp-card')) && (!st.longevity?.signup || st.longevity.signup.choice === 'later'));
      check('no results: no reminder before day 7, and the count starts at sign-up', !(await h.vis('#bpNudge')) && (await p.evaluate(() => Date.now())) - since < 60000, /* 17 Dec 2026: the page clock is fixed, so compare with it, not the real date */ JSON.stringify({ ask: st.bloodPlan?.ask || null, signup: st.longevity?.signup || null }));
      await h.setS(`S.profile.sex = 'female'; S.bloodPlan.ask.since = Date.now() - 7 * ${DAY} - 1000; if (S.longevity?.signup) S.longevity.signup.at = Date.now() - 7 * ${DAY} - 1000;`); await p.goto('https://shred.local/'); await p.waitForTimeout(1500);
      const nudge = await h.text('#bpNudge');
      // 23 Dec 2026 (female brief, Layer 2): deliberate change. The old check asserted that the reminder told every woman to
      // "Ask the lab for: CBC … TSH, Prolactin". The reminder no longer lists tests from sex alone: it says a blood test is
      // optional and where to add a report she already has.
      check('day 7: the reminder on Home, tied to what bloods add for her, with no list of tests to ask for', /We can link your cycle, cramps, mood and energy to your results/.test(nudge) && /Blood tests are optional/.test(nudge) && !/Ask the lab for|CBC|TSH|Prolactin/.test(nudge), nudge);
      check('…with Upload results, Remind me next month, Stop these reminders', await h.vis('#bpNudge [data-bp=upload]') && await h.vis('#bpNudge [data-bp=later]') && await h.vis('#bpNudge [data-bp=never]'));
      check('…counted once (one a week)', (await h.S()).bloodPlan.ask.n === 1);
      await h.tap('#bpNudge [data-bp=never]');
      await h.setS(`S.bloodPlan.ask.since = Date.now() - 90 * ${DAY};`); await p.goto('https://shred.local/'); await p.waitForTimeout(1200);
      check('"Stop these reminders": no more reminders', !(await h.vis('#bpNudge')) && !!(await h.S()).bloodPlan.ask.stopped);
      check('…and Settings shows them off, ready to turn back on', !(await p.isChecked('#flagBloodRemind')));
      check('no page errors', !errs.length, errs.join(' | '));
      await c.close();
    }

    /* ---------- 3. Bloods page: simple layout, mock PDF upload → card → plan, hormones ---------- */
    {
      const { c, p, errs } = await ctx(), h = helpers(p);
      await signUp(p); await p.waitForTimeout(800);
      await h.setS(`S.profile.sex = 'female';`); await p.goto('https://shred.local/'); await p.waitForTimeout(800);
      await toBloods(p);
      // 23 Dec 2026 (female brief, Layer 2): the fold is now "What should I bring?". There is no default list of tests any more.
      check('no results: "No results yet", Upload results and "What should I bring?"', /No results yet/.test(await h.text('#bdHead')) && await h.vis('[data-bdup]') && /What should I bring\?/.test(await h.text('#bdWhat')) && !/What should I test\?/.test(await h.text('#bdWhat')));
      // 23 Dec 2026 (female brief, Layer 2): deliberate change. The old check asserted Serum Ferritin, Prolactin, a timed
      // Progesterone and "Optional extras" for every woman. Tests are no longer listed from sex alone, so the same page must now
      // show none of them, and say a blood test is not needed.
      await p.evaluate(() => { const d = document.getElementById('bdWhat'); if (d) d.open = true; }); // closed until tapped since 28 Dec 2026 (QK: extremely simple)
      check('"What should I bring?": no test is listed for her from sex alone (no Ferritin, Prolactin, Progesterone, no optional extras)', !/Serum Ferritin|Prolactin|Progesterone|Optional extras|Ask the lab for/.test((await h.text('#bdWhat')).replace(/My clinician asked for[\s\S]*?Add/, '')) && !(await p.$('#bdWhatCore')) && /No further information needed/.test(await h.text('#bdWhat')) && /do not need a blood test/.test(await h.text('#bdWhat')), await h.text('#bdWhat'));
      await p.evaluate(() => { const d = document.getElementById('bdWhat'); if (d) d.open = true; });
      check('she can say what her clinician asked for: the test is then listed under "Requested by my clinician", with timing questions and no cycle-day instruction', await (async () => { await p.selectOption('#bdReqId', 'progesterone'); await h.tap('[data-bdreqadd]'); await p.waitForTimeout(300); const t = await h.text('#bdWhat'); return /Requested by my clinician/.test(t) && /Progesterone/.test(await h.text('#bdWhatCore')) && /Ask your clinician which day of your cycle to test/.test(t) && !/7 days before|day 21/i.test(t) && await h.vis('#bdLabCard'); })(), await h.text('#bdWhat'));
      check('Remove takes it off again, and the lab card goes with it', await (async () => { await h.tap('[data-bdreqdel="progesterone"]'); await p.waitForTimeout(300); const t = await h.text('#bdWhat'); return !/Requested by my clinician/.test(t) && !(await p.$('#bdLabCard')); })(), await h.text('#bdWhat'));
      check('no counts like "45 tests" up front', !/\b\d+ tests?\b/.test(await h.text('#bdHead')));
      await h.tap('[data-bdup]');
      await p.setInputFiles('#bdPdf', { name: 'report.pdf', mimeType: 'application/pdf', buffer: reportPdf() }); await p.waitForTimeout(800);
      const rev = await h.text('#lgReview');
      // 28 Dec 2026 (QK: upload once and it is done), changed on purpose: this report prints no name, so whose it is is the one question; then it saves.
      check('PDF read on the phone: no name printed, so it asks whose it is and saves nothing yet', /Is this your report\?/.test(rev) && /No name could be read/.test(rev) && !((await h.S()).longevity?.bloods || []).some(x => x.id === 'ferritin'), rev.slice(0, 200));
      await h.tap('[data-bime]'); await p.waitForTimeout(800);
      check('header: "Your last results: 2 Dec · 2 need attention"', /Your last results: 2 Dec/.test(await h.text('#bdHeadLine')) && /2 need attention/.test(await h.text('#bdHeadLine')), await h.text('#bdHeadLine'));
      const need = await h.text('#bdNeed');
      check('only the markers that need attention, plain names first, Low / High', /Iron stores \(ferritin\)/.test(need) && /Low/.test(need) && /Average blood sugar \(HbA1c\)/.test(need) && /High/.test(need), need);
      { const open = await p.$eval('#bdAll', d => d.open), seen = await p.$eval('#bdSearch', e => e.checkVisibility()); check('everything else is folded and closed (search inside it)', !open && !seen && !!(await p.$('#bdAll #bdSearch')), `open=${open} search=${seen}`); }
      // 18 Dec 2026 (L1): suggestions wait in one preview on the Bloods page; accept them, then each has Undo.
      check('L1: Bloods page shows the plan preview before anything applies', await h.vis('#bpPlan #bpPreview'), await h.text('#bpPlan'));
      // 23 Dec 2026 (audit 04 fix 1): one joined-up view of the report, by lever, above the preview.
      { const t = await p.evaluate(() => document.querySelector('#brpPlan')?.textContent || ''), levers = await p.$$eval('#brpPlan [data-brplever]', xs => [...new Set(xs.map(x => x.dataset.brplever))]);
        check('"Your plan from this report": you choose what joins, each marker with its levers and re-test, no claim of a review', /Your plan from this report/.test(t) && /You choose what joins your plan, and you can undo it\./.test(t) && !/reviewed by|has reviewed|signed off/i.test(t) && /You choose what joins your plan/.test(await h.text('#brpReview')) && (await p.$$('#brpPlan [data-brprule]')).length >= 1 && levers.length >= 1 && /Idea to discuss|Ask first/.test(t) && /Re-test|re-test/.test(t) && !/In your plan/.test(t), t.slice(0, 400));
        check('report plan: no diagnose/treat/cure words; "not a diagnosis" stays', !/diagnos(?!is)|\btreat|\bcure/i.test(t) && /not a diagnosis/i.test(t)); }
      await h.tap('#bpPlan [data-bppreview=accept]'); await p.waitForTimeout(400);
      // 22 Dec 2026 (QK one-phone brief §4): expected behaviour changed. No blood rule has a recorded clinical review,
      // so what the person keeps is listed as notes (still with Undo), and the page says the plan has not changed.
      // 27 Dec 2026 (QK's order, js/bloods-switch.js): deliberate change. Blood results can now change the plan once she says yes. The old
      // "notes only" wording is still checked, with the switch off, in tests/bloodsplan.test.mjs and tests/bloods-report-plan.test.mjs.
      check('accepted changes are listed as plan changes, each with its reason in one line and Undo', /changes to your plan from your blood results/.test(await h.text('#bpPlan')) && !(await h.vis('#bpNotesOnly')) && (await p.$$eval('#bpPlan [data-bp=undo]', b => b.every(x => /Why: /.test(x.closest('div, li')?.parentElement?.textContent || '')))) && (await p.$$('#bpPlan [data-bp=undo]')).length >= 3, await h.text('#bpPlan'));
      fs.mkdirSync(path.join(ROOT, 'docs/screenshots'), { recursive: true });
      await p.waitForTimeout(2500); await p.evaluate(() => { const r = document.querySelector('#bdHead').getBoundingClientRect(); window.scrollBy(0, r.top - 70); }); await p.waitForTimeout(300);
      await p.screenshot({ path: path.join(ROOT, 'docs/screenshots/bloods-simple.png') });
      await h.tap('#bdNeed [data-bdneed=ferritin]');
      const det = await h.text('#bdDetail');
      check('tap ferritin: its result line, and no plan changes from it (QK health update: a ferritin flag changes nothing by itself)', /Ferritin/.test(det) && !/Changes to your plan/.test(det), det);
      const st = await h.S();
      check('plan: HbA1c adds easy cardio and a walk after meals', !!st.bloodPlan.changes['hba1c:easyCardio'] && !!st.bloodPlan.changes['hba1c:walkAfterMeals']);
      // Hormones: a home test strip
      await h.tap('#bdHormonesFold summary');
      check('hormones section: lab results, strips and patterns in one view', /Lab results/i.test(await h.text("#bdHormonesFold")) && /Home test strips/i.test(await h.text("#bdHormonesFold")) && /Your patterns/i.test(await h.text("#bdHormonesFold")));
      await p.selectOption('#hmKind', 'lh'); await p.selectOption('#hmResult', 'positive'); await h.tap('[data-hm=add]'); await p.waitForTimeout(300);
      // 25 Dec 2026 (Twin brief 07): this used to expect the window straight after logging. Logging a result is not a
      // choice to see an estimate, so the window appears only after she ticks the box (not run by the helper: browser tests are off under load).
      const hm0 = await h.text('#bdHormonesFold');
      check('strip saved, and logging alone shows no window', /Positive/.test(hm0) && !/Likely ovulation window/.test(hm0), hm0.slice(0, 300));
      await p.check('#bdHormonesFold [data-hmwindow]'); await p.waitForTimeout(300);
      const hm = await h.text('#bdHormonesFold');
      check('with her choice the likely window is shown, as an estimate, not contraception', /Likely ovulation window/.test(hm) && /not contraception/.test(hm) && !/confirmed/i.test(hm), hm.slice(0, 300));
      check('fertility: "talk to your doctor", never safe days', /talk to your doctor/.test(hm) && !/safe day/i.test(hm));
      // Workout plan shows the bloods line
      await p.click('.tabs [data-tab=train]').catch(() => {}); await p.waitForTimeout(600);
      const tr = await h.text('#bpTrain');
      // 22 Dec 2026 (same change): was "the workout plan shows the bloods line". Unreviewed rules add nothing to a workout.
      check('workout plan: the agreed cardio and walk are in it', /From your bloods plan/i.test(tr) && /two easy cardio sessions a week/i.test(tr) && /10-minute walk after/i.test(tr), tr);
      // 27 Dec 2026: a condition said later takes the changes it touches out at once, with one line why.
      await h.setS(`S.profile.healthFlags = ['diabetes']; S.profile.healthConfirmedNone = false; S.food.supp.confirmedNone = false;`); await p.goto('https://shred.local/'); await p.waitForTimeout(900);
      await p.click('.tabs [data-tab=train]').catch(() => {}); await p.waitForTimeout(600);
      check('diabetes said later: the sugar-result changes leave the workout plan', !/cardio sessions a week|walk after/i.test(await h.text('#bpTrain')), await h.text('#bpTrain'));
      await toBloods(p); check('…and the Bloods page says they wait, in one line', (await p.$$('#bpPlan [data-bpwait]')).length >= 1, await h.text('#bpPlan'));
      check('no page errors', !errs.length, errs.join(' | '));
      await c.close();
    }

    /* ---------- 4. Coach demo edit reaches the phone ---------- */
    {
      const { c, p, errs } = await ctx(), h = helpers(p);
      await signUp(p); await p.waitForTimeout(600);
      await h.setS(`S.longevity ||= {}; S.longevity.bloods = [{ id: 'hba1c', si: 6.0, unit: '%', hi: 5.6, at: Date.now() - 3 * ${DAY} }]; /* lab range: 13 Dec 2026 review */`); await p.goto('https://shred.local/'); await p.waitForTimeout(1200);
      check('HbA1c 6.0 → changes', !!(await h.S()).bloodPlan.changes['hba1c:easyCardio']);
      await p.evaluate(() => localStorage.setItem('qk_coach_bloodplan', JSON.stringify({ 'this-phone': { at: new Date(Date.now() + 1000).toISOString(), edits: { 'hba1c:lessSugar': { remove: true }, 'hba1c:easyCardio': { perWeek: 3, note: 'Walk after iftar' } } } })));
      await p.goto('https://shred.local/'); await p.waitForTimeout(1500);
      const st = await h.S();
      check('coach removal and edit applied on the phone', !!st.bloodPlan.changes['hba1c:lessSugar'].coachRemoved && st.bloodPlan.changes['hba1c:easyCardio'].perWeek === 3);
      check('…and a card tells the client', /Changed by your coach/i.test(await h.text('#bpHome')), await h.text('#bpHome'));
      check('no page errors', !errs.length, errs.join(' | '));
      await c.close();
    }

    /* ---------- 5. Cycle set-up at sign-up (focus first, then about you; short sign-up 2026-12-12) → cycle page status; morning temperature on Bloods ---------- */
    {
      const { c, p, errs } = await ctx(), h = helpers(p);
      // complete brief 13 Dec 2026 §2: sign-up asks no period, contraception or cycle question (was: "Your cycle"
      // questions after a Yes on About you). Adult women are offered Cycle privately at the optional-health step; the
      // contraception answer is given inside Cycle, after consent, in its own settings (#cySetup).
      await p.goto('https://shred.local/'); await p.waitForTimeout(500); await p.click('#obMake'); await p.fill('#aboutName', 'Hina');
      await p.click('#aboutYou [data-about=gender][data-val=woman]'); await p.fill('#aboutYears', '30'); await p.dispatchEvent('#aboutYears', 'change'); await p.waitForTimeout(100);
      check('sign-up: no period, contraception or cycle question on About you', !(await h.vis('#obCycleSetup')) && !(await h.vis('#aboutPeriods')) && !/contracep|period/i.test(await h.text('#obAbout')));
      for (const sel of ['#aboutNext', '#obBodySkip', '#obAreas [data-area=mental]', '#obLifeSkip', '#obWellNext']) { await p.click(sel); await p.waitForTimeout(150); }
      check('sign-up: Cycle is offered privately on the optional health step', await h.vis('#obCycleOffer'));
      await p.click('#obCycleOffer [data-cyoffer=explore]'); await p.click('#obMindNext'); /* 23 Dec 2026 (female brief, Layer 2): health (and her life-stage card) before bloods, see signUp above */ await passLife(p); await passHealth(p); await p.waitForTimeout(150); await p.click('#obBloodsLater'); /* 23 Dec 2026 (audit fixes): About you needs a gender and an age, and one health step (conditions, then a safety check) comes before the plan. */ await p.click('#obDone');
      await p.waitForTimeout(1500);
      // "Explore Cycle" should open Cycle with its consent. If it doesn't (reported separately by onboarding-ui), turn
      // tracking on the way the app offers, in Me > Profile, so the Cycle checks below still run.
      if (!(await h.vis('#cyAgree'))) { await p.click('#meBtn'); await p.waitForTimeout(300); if (!(await p.$eval('#profileCard', d => d.open))) await p.click('#profileCard summary'); if (!(await p.isChecked('#profileCycle'))) await p.click('#profileCycle'); await p.waitForTimeout(400); }
      if (!(await h.vis('#cyAgree'))) { /* QK 13 Dec 2026: five tabs for everyone; Cycle opens from the Home card */ await p.click('.tabs [data-tab=today]').catch(() => {}); await p.click('#homeCycle .hc-open').catch(() => {}); await p.waitForTimeout(500); }
      await p.check('#cyAgree'); await p.click('[data-act=consent]'); await p.waitForTimeout(1200);
      await p.evaluate(() => { const d = document.querySelector('#cyYourCycle'); if (d) d.open = true; });
      await h.tap('#cySetup [data-cysetup=contraception][data-val=pill]'); await p.waitForTimeout(600);
      check('answers are marked as chosen', await p.getAttribute('#cySetup [data-cysetup=contraception][data-val=pill]', 'aria-pressed') === 'true');
      const card = await h.text('#cyStatus');
      check('cycle page: the pill → no ovulation estimate, says why in one line', /hormonal contraception usually stops ovulation/.test(card), card);
      check('…and the answers are kept in the cycle settings', await p.getAttribute('#cySetup [data-cysetup=contraception][data-val=pill]', 'aria-pressed') === 'true');
      await p.evaluate(() => { document.querySelector('#cyYourCycle').open = true; });
      await h.tap('#cySetup [data-cysetup=contraception][data-val=pill]'); await p.evaluate(() => { document.querySelector('#cyYourCycle').open = true; }); await h.tap('#cySetup [data-cysetup=affects][data-val=pmos]'); await p.waitForTimeout(600);
      const card2 = await h.text('#cyStatus');
      check('changed in settings to PMOS: LH tests are not used, confirmation by temperature or PdG', /PMOS \(previously called PCOS\)/i.test(card2) && /does not estimate from them/.test(card2), card2);
      check('no "safe days" and no diagnosis words', !/safe day|you have/i.test(card2));
      await h.setS(`S.profile.sex = 'female';`); await p.goto('https://shred.local/'); await p.waitForTimeout(800);
      await toBloods(p); await h.tap('#bdHormonesFold summary');
      check('Bloods > Hormones: morning temperature entry and the honest no-evidence line', await h.vis('#hmTemp') && /The app does not confirm ovulation/.test(await h.text('#bdHormonesFold')) /* 25 Dec 2026 (Twin brief 07): new wording of the same honest line */, await h.text('#bdHormonesFold'));
      await p.fill('#hmTemp', '36.42'); await h.tap('[data-hm=temp]'); await p.waitForTimeout(300);
      check('one tap saves today\'s reading', (await h.S()).hormones.temps.some(t => t.kind === 'bbt' && t.value === 36.42));
      check('no page errors', !errs.length, errs.join(' | '));
      await c.close();
    }

    /* ---------- 6. What to test, how to prepare, the lab card; supplements from results (coached client) ---------- */
    {
      const { c, p, errs } = await ctx(), h = helpers(p);
      await signUp(p); await p.waitForTimeout(600);
      await h.setS(`S.profile.sex = 'male'; S.profile.age = 32; S.profile.name = 'Bilal Ahmed'; S.cloud = { ...(S.cloud || {}), coach: true };`);
      await p.goto('https://shred.local/'); await p.waitForTimeout(900);
      await toBloods(p); await p.evaluate(() => { const d = document.getElementById('bdWhat'); if (d) d.open = true; });
      const what = await h.text('#bdWhat');
      // 23 Dec 2026 (female brief, Layer 2): deliberate change. The old check asserted that every man is shown CBC, Total
      // Testosterone and SHBG. Nothing is listed from sex or age now; he adds what his clinician asked for.
      check('what to bring: nothing is listed for a man of 32 from sex or age (no Testosterone, no SHBG, no default panel)', !/Total Testosterone|SHBG|CBC \(complete blood count\)/.test(what.replace(/My clinician asked for[\s\S]*?Add/, '')) && /No further information needed/.test(what), what);
      await p.selectOption('#bdReqId', 'lipid'); await h.tap('[data-bdreqadd]'); await p.waitForTimeout(300); await p.selectOption('#bdReqId', 'tsh'); await h.tap('[data-bdreqadd]'); await p.waitForTimeout(300);
      const what2 = await h.text('#bdWhat');
      // 23 Dec 2026 (female brief, Layer 2): deliberate change. The old check asserted "Fast for 10–12 hours" and a biotin
      // "stop" note. There is no universal fasting instruction and no "stop your supplement" line now: each line is a question.
      check('before you go: questions for the lab, no fasting hours and no "stop" instruction', /Ask the lab if you need to fast/.test(what2) && /Do not stop any for a test unless your clinician says so/.test(what2) && !/Fast for 10–12 hours|Stop biotin/i.test(what2), what2);
      const card = await h.text('#bdLabCard');
      // 23 Dec 2026 (female brief, Layer 2): the card is now titled "Tests my clinician requested" and lists only those.
      check('"Tests my clinician requested" card: first name only, no Rx, lab or doctor can advise', /Tests my clinician requested/.test(card) && /Lipid Profile/.test(card) && /TSH/.test(card) && /Bilal/.test(card) && !/Ahmed|℞|\bRx\b/.test(card) && /lab or your doctor can advise/.test(card), card);
      // 23 Dec 2026 (audit fixes): sign-up's "None" now counts as the confirmation, so this person is put back to
      // "never answered" (as a member from before the health question is) to check the unconfirmed state.
      await h.setS(`S.longevity ||= {}; S.longevity.bloods = [{ id: 'vitd', si: 35, unit: 'nmol/L', at: Date.now() - 2 * ${DAY}, lo: 50, hi: 150 }]; S.profile.healthConfirmedNone = false; delete S.profile.healthAsk; if (S.food?.supp) S.food.supp.confirmedNone = false;`);
      await p.goto('https://shred.local/'); await p.waitForTimeout(1000); await toBloods(p);
      // 13 Dec 2026 review (clinical.md medication): no dose until the person confirms no conditions and no regular medicines.
      const pre = await h.text('#bpSupps');
      check('unconfirmed: food first, no dose, and the "no conditions, no medicines" button', /Food first/.test(pre) && !/4,000 IU|top up faster/.test(pre) && await h.vis('#bpSupps [data-bpsupp=confirmnone]'), pre);
      await h.tap('#bpSupps [data-bpsupp=confirmnone]'); await p.waitForTimeout(400);
      check('…the answer is saved', (await h.S()).food?.supp?.confirmedNone === true);
      const sup = await h.text('#bpSupps');
      check('supplements from results: food first, then "if you\'d rather top up faster"', sup.indexOf('Food first') >= 0 && sup.indexOf('Food first') < sup.indexOf('top up faster') && /4,000 IU/.test(sup), sup);
      check('…no routine doctor line on the card', !/doctor|pharmacist/i.test(await h.text('[data-suppcard^="vitd"]')));
      check('…"Message your coach" for a coached client', await h.vis('#bpSupps [data-bpcoach]'));
      await h.tap('#bpSupps [data-bpcoach]'); await p.waitForTimeout(500);
      check('…which opens the chat with a starter line', await h.vis('#chatSheet') && /About my/.test(await p.inputValue('#chatText').catch(() => '')));
      check('no page errors', !errs.length, errs.join(' | '));
      await c.close();
    }
  } catch (e) { check('ran without throwing', false, e.message); }
  await b.close();
  console.log(fails ? `bloodsplan-ui: ${fails} FAILED` : 'bloodsplan-ui: all pass');
  process.exit(fails ? 1 : 0);
})();
