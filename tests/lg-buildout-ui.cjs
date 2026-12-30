// 26 Dec 2026, deliberate (QK: "all scores on the home page, Longevity is the assessments, extremely simple"): the assessments are tiles at the top of Longevity (#lgAssess), so nothing has to be opened first.
// Longevity build-out on screen (five-star roadmap, 25 Dec 2026). Synthetic data only.
//   A. Switches off (set by hand since 26 Dec 2026, when they began to ship on): none of the four new things is on any screen.
//   B. Switches on (on this phone only): "Earlier results", "What changed", "Wrong sample date?" and the spreadsheet
//      file all work; the file is made on the phone and no request leaves the page for it.
//   C. A member known to be under 18: the Bloods page shows the notice and their saved numbers, no adult reading and
//      no way to add; an urgent result still shows its alert. No switch changes this.
// Run: node tests/lg-buildout-ui.cjs   (all three parts)
//      LG_PART=C node tests/lg-buildout-ui.cjs   (one part on its own: A, B or C; useful on a busy machine, where a
//      run of twenty page loads can lose one to the 30-second page-load limit. The checks are the same.)
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.wasm': 'application/wasm' };
let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + String(detail).slice(0, 500) : ''}`); if (!ok) fails++; };
const PART = (process.env.LG_PART || 'ABC').toUpperCase();
const ALL_OFF = { lgEarlier: false, bioChange: false, sampleDateFix: false, bloodCsv: false };
const ALL_ON = { lgEarlier: true, bioChange: true, sampleDateFix: true, bloodCsv: true };

(async () => {
  const b = await launch();
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', acceptDownloads: true });
  const outside = [];
  await c.route('https://shred.local/**', r => { let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html'; const f = path.join(ROOT, decodeURIComponent(u)); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), contentType: TYPES[path.extname(f)] || 'application/octet-stream' }); });
  await c.route(u => !/^https:\/\/shred\.local\//.test(u.toString()) && !/^(blob|data):/.test(u.toString()), r => { outside.push(r.request().url()); r.fulfill({ status: 200, body: '' }); });
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.clock.install({ time: new Date('2026-12-25T14:00:00+04:00') });
  const text = s => p.evaluate(s => document.querySelector(s)?.innerText || '', s);
  // A closed fold only gives its heading to innerText, so the earlier lists are opened first (as a member would tap them).
  const fold = s => p.evaluate(s => { const d = document.querySelector(s); if (!d) return ''; d.open = true; return d.innerText || ''; }, s);
  const has = s => p.evaluate(s => !!document.querySelector(s), s);
  // Home draws its cards a moment after the page loads (later on a busy machine), so a card is waited for, not slept for.
  const appears = (s, ms = 20000) => p.waitForSelector(s, { state: 'attached', timeout: ms }).then(() => true, () => false);
  const vis = s => p.evaluate(s => { const e = document.querySelector(s); if (!e || e.closest('[hidden]')) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; }, s);
  // Seed one synthetic person. Every value is invented for the test.
  const seed = (o = {}) => p.evaluate(o => { // 26 Dec 2026: the four now ship on (QK: all features for clients), so "off" is set by hand
    const S = JSON.parse(localStorage.getItem('shred_qk_v1'));
    const at = d => new Date(`${d}T09:30:00`).getTime(), X = { albumin: [43, 'g/L'], creat: [88.4, 'µmol/L'], glucose: [5, 'mmol/L'], crp: [2, 'mg/L'], lymphpct: [30, '%'], mcv: [90, 'fL'], rdw: [13, '%'], alp: [70, 'U/L'], wbc: [6, '×10⁹/L'] };
    const panel = (d, draw, over = {}) => Object.entries(X).map(([id, [v, u]]) => ({ id, value: over[id] ?? v, si: over[id] ?? v, unit: u, at: at(d), draw, drawDate: d, drawConfirmed: true, confirmed: true, via: 'report' }));
    S.profile = { ...(S.profile || {}), sex: 'female', age: o.age ?? 50, ageSetAt: Date.now(), ageBand: (o.age ?? 50) >= 18 ? '18+' : 'under18', healthConfirmedNone: true };
    S.longevity = { ...(S.longevity || {}), bloods: [...panel('2026-06-02', 'a'), ...panel('2026-12-10', 'b', { rdw: 14, albumin: 46 }),
      { id: 'ldl', value: 3.6, si: 3.6, unit: 'mmol/L', lo: 0, hi: 3, at: at('2026-12-10'), draw: 'b', drawDate: '2026-12-10', drawConfirmed: true, confirmed: true, via: 'report' }] };
    if (o.urgent) S.longevity.bloods.push({ id: 'k', value: 6.9, si: 6.9, unit: 'mmol/L', lo: 3.5, hi: 5.1, at: at('2026-12-10'), draw: 'b', drawDate: '2026-12-10', drawConfirmed: true, confirmed: true, via: 'report' });
    // A haemoglobin under the plan rule's own urgent line: this one opens the hold that "I've seen a doctor" lifts.
    if (o.lowHb) S.longevity.bloods.push({ id: 'hb', value: 8.5, si: 85, unit: 'g/dL', lo: 120, hi: 155, at: at('2026-12-10'), draw: 'b', drawDate: '2026-12-10', drawConfirmed: true, confirmed: true, via: 'report' });
    S.lg = { drawAge: { a: 49, b: 50 }, fitHistory: [{ date: '2026-10-01', ecrf: 30.4, band: 'Similar to the 50–59 group average', age: 50, waistCm: 88, rhr: 70, version: 'v1' }],
      bpHistory: [{ date: '2026-10-01', dated: true, sys: 128, dia: 84, setting: 'clinic' }], metHistory: [{ date: '2026-10-01', k: 1, n: 3, flagged: ['waist'], version: 'v1' }] };
    if (o.fitage) S.fitage = [{ at: Date.now() - 3 * 864e5, fitnessAge: 44, vo2: 34.1, age: 50, sex: 'female', waist: 84, rhr: 64, active: true, activityConfirmed: true }];
    S.bloodPlan = undefined; S.readiness = [];
    localStorage.setItem('shred_qk_v1', JSON.stringify(S));
    localStorage.setItem('shred_launch_flags_v1', JSON.stringify({ ...o.allOff, ...(o.flags || {}) })); localStorage.setItem('shred_lg_flags_v1', JSON.stringify({ overview: true }));
  }, { ...o, allOff: ALL_OFF });
  const home = async () => { await p.goto('https://shred.local/'); await p.waitForTimeout(1200); };
  const toLongevity = async () => { await home(); await p.click('.tabs [data-tab=longevity]'); await p.waitForTimeout(800); };
  const toBloods = async () => { await toLongevity(); await p.evaluate(() => document.querySelector('#lgBio [data-go=bloods]').click()); await p.waitForTimeout(900); };
  const ring = async k => { await p.evaluate(() => window.__shred.tab('today')); await p.waitForSelector(`#scoreCard [data-lgring=${k}]`, { timeout: 30000 }); await p.waitForFunction(k => { const e = document.querySelector(`#scoreCard [data-lgring=${k}]`); return e && e.getAttribute('aria-label') !== e.querySelector('.hs-name')?.firstChild?.textContent; /* 27 Dec 2026: on the simpler Home only one empty ring shows a plus and the rest are blank, so its spoken name says when it is loaded */ }, k, { timeout: 30000 }); await p.click(`#scoreCard [data-lgring=${k}]`); await p.waitForSelector('#lgFour .lg4 h2, #lgFour h2', { timeout: 30000 }); };
  const detail = async k => { await home(); await ring(k); await p.waitForTimeout(300); };
  const BAD = /\b(accurate|validated|diagnose|treat|cure|unlock|elevate|revolutionise|game-changer)\b|undefined|NaN/i;
  try {
    await home();
    for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p); await p.waitForTimeout(400); }
    await p.waitForFunction(() => localStorage.getItem('shred_qk_v1'), null, { timeout: 20000 });

    if (PART.includes('A')) {
    /* ---------- A. switches off: nothing new is shown ---------- */
    // 26 Dec 2026: QK switched these four on for everyone, so "off" is now saved on this phone instead of being the default.
    await seed({ flags: { lgEarlier: false, bioChange: false, sampleDateFix: false, bloodCsv: false }, fitage: false }); await toBloods();
    check('off: the Bloods page is drawn for an adult', await vis('#bdHead') && !(await has('#bdMinor')));
    check('off: the Studio blood page above it shows the adult its saved results', await has('[data-st="all-results"]') && !(await has('[data-st="bloods-minor"]')));
    check('off: no spreadsheet card', !(await has('#bdCsvCard')) && !(await has('[data-bdcsv]')));
    await p.evaluate(() => document.querySelector('#brTimeline [data-bropen]').click()); await p.waitForTimeout(400);
    check('off: an open report has no "Wrong sample date?"', await has('#brReport') && !(await has('#brDateFix')));
    // 26 Dec 2026, deliberate change (Longevity brief): one dated history replaced the separate rows. Fitness checks and readings
    // are listed on their screens without a switch; lgEarlier now shows only the five-check counts.
    await detail('fit'); check('off: Fitness Age lists its dated check', /Your checks \(1\)/i.test(await fold('[data-fitchecks]')) && !(await has('#lg4Earlier_fit')));
    await detail('met'); check('off: the reading is listed, the five-check counts are not', /128\/84 mmHg/.test(await fold('#lg4BpList')) && !(await has('#lg4Earlier_met')));
    await detail('bio'); check('off: Biological Age has no "What changed"', /Biological Age/i.test(await text('#lgFour')) && !(await has('#lg4BioChange')));
    const kept = await p.evaluate(() => { const S = JSON.parse(localStorage.getItem('shred_qk_v1')); return [S.lg.fitLog.length, S.lg.bpLog.length, S.lg.metHistory.length, S.lg.fitHistory === undefined && S.lg.bpHistory === undefined]; });
    check('off: the saved rows are kept once, in the one history', kept.join() === '1,1,1,true', kept);

    }
    if (PART.includes('B')) {
    /* ---------- B. switches on ---------- */
    await seed({ flags: ALL_ON, fitage: true });
    // Biological Age: what changed
    await detail('bio');
    const ch = await text('#lg4BioChange');
    check('on: "What changed since your last estimate" names the results that moved it', /What changed since your last estimate/i.test(ch) && /Pushed it up \(biggest first\): RDW-CV/.test(ch) && /Pushed it down \(biggest first\): Albumin/.test(ch), ch);
    check('on: it says the two dates, the year of age and its limits', /2 Jun 2026/.test(ch) && /10 Dec 2026/.test(ch) && /1 year older/.test(ch) && /not why a result changed/.test(ch), ch);
    check('on: "What changed" wording is clean', !BAD.test(ch) && !/better|worse|younger/i.test(ch), ch);
    // Fitness Age: the form starts from the Fitness estimate screen, then a save adds a second row
    await detail('fit');
    const pre = await p.evaluate(() => ['lg4FAge', 'lg4FWaist', 'lg4FRhr'].map(id => document.getElementById(id).value));
    check('on: the empty Fitness Age form starts from the Fitness estimate screen (50, 84, 64)', pre.join() === '50,84,64' && /Filled in from 22 Dec 2026/.test(await text('#lgFour')), pre);
    check('on: nothing was saved by opening the form', await p.evaluate(() => !JSON.parse(localStorage.getItem('shred_qk_v1')).lg.fit));
    check('on: both earlier checks are listed before the save', /Your checks \(2\)/i.test(await fold('[data-fitchecks]')));
    await p.click('#lg4FQ input[value=unsure]');
    for (const [id, v] of [['lg4FMd', 5], ['lg4FMm', 35], ['lg4FVd', 1], ['lg4FVm', 20]]) await p.fill('#' + id, String(v));
    await p.click('[data-lg4fit=save]'); await p.waitForTimeout(500);
    const fitE = await fold('[data-fitchecks]');
    check('on: the missing answer completes the check of 22 Dec; both dates stay, newest first', /Your checks \(2\)/i.test(fitE) && fitE.indexOf('22 Dec 2026') >= 0 && fitE.indexOf('22 Dec 2026') < fitE.indexOf('1 Oct 2026'), fitE);
    // Metabolic Health: blood pressure and the five checks
    await detail('met');
    await p.evaluate(() => { const d = document.querySelector('#lg4MetForm'); if (d) d.open = true; });
    await p.evaluate(() => { document.querySelector('#lg4MetMore').open = true; }); // dates and medicine fold away (30 Dec 2026)
    await p.selectOption('#lg4Region', 'south-asian'); await p.fill('#lg4MWaist', '91'); await p.fill('#lg4MWaistD', '2026-12-20'); await p.fill('#lg4Sys', '136'); await p.fill('#lg4Dia', '86');
    await p.selectOption('#lg4BpSet', 'clinic'); await p.fill('#lg4BpD', '2026-12-20'); for (const k of ['tg', 'hdl', 'bp', 'glucose']) await p.selectOption('#lg4T_' + k, 'no');
    await p.click('[data-lg4met=save]'); await p.waitForTimeout(500);
    const bpE = await fold('#lg4BpList'), metE = await fold('#lg4Earlier_met');
    check('on: both blood pressure readings are listed with their dates', /\(2\)/.test(bpE) && /136\/86 mmHg/.test(bpE) && /128\/84 mmHg/.test(bpE) && /20 Dec 2026 · clinic/.test(bpE) && /1 Oct 2026 · clinic/.test(bpE), bpE);
    check('on: the five-check counts are listed, with what was flagged', /\(2\)/.test(metE) && /flagged \(Waist, Blood pressure\)/.test(metE), metE);
    check('on: the earlier lists carry no judgement words', !/\b(high|normal|better|worse|improv)\b/i.test(bpE) && !BAD.test(bpE + metE + fitE));
    // Bloods: spreadsheet file
    await toBloods();
    check('on: the spreadsheet card is shown with its note', await vis('#bdCsv') && /sends it nowhere/.test(await text('#bdCsvNote')));
    outside.length = 0;
    const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 15000 }), p.click('#bdCsv')]);
    const file = path.join(require('os').tmpdir(), `lg-buildout-${process.pid}.csv`); await dl.saveAs(file);
    const csv = fs.readFileSync(file, 'utf8'); fs.unlinkSync(file);
    const lines = csv.replace(/^\ufeff/, '').trimEnd().split('\r\n');
    check('on: the file is named for today and holds a header and all 19 confirmed results', /^blood-results-2026-12-25\.csv$/.test(dl.suggestedFilename()) && lines.length === 20 && /^Sample date,Sample time,Group,Test,Sign,Result,Unit,/.test(lines[0]), `${dl.suggestedFilename()} ${lines.length}`);
    check('on: it holds the lab\'s own range and no reading of a result', lines.some(l => /,3\.6,mmol\/L,0,3,/.test(l)) && !/\b(low|high|urgent|outside|within)\b/i.test(csv), lines.find(l => /3\.6/.test(l)));
    check('on: making the file sent nothing outside the page', outside.length === 0, outside.join(' '));
    // Bloods: wrong sample date
    await p.evaluate(() => document.querySelector('#brTimeline [data-bropen]').click()); await p.waitForTimeout(400);
    check('on: an open report offers "Wrong sample date?"', await has('#brDateFix') && /10 December 2026/.test(await text('#brReport')));
    await p.evaluate(() => { document.querySelector('#brDateFix').open = true; });
    await p.fill('#brDateNew', '2027-01-05'); await p.click('[data-brdatego]'); await p.waitForTimeout(400);
    check('on: a date in the future is refused in plain words and nothing moves', /in the future/.test(await text('#brDateErr')) && /10 December 2026/.test(await text('#brReport')), await text('#brDateErr'));
    await p.fill('#brDateNew', '2026-12-08'); await p.click('[data-brdatego]'); await p.waitForTimeout(600);
    check('on: the sample moves to 8 December and the report follows it', /8 December 2026/.test(await text('#brReport')) && !/10 December 2026/.test(await text('#brReport').then(t => t.split('\n')[1] || t)), (await text('#brReport')).slice(0, 120));
    const moved = await p.evaluate(() => { const S = JSON.parse(localStorage.getItem('shred_qk_v1')), live = S.longevity.bloods.filter(e => !e.superseded && !e.deletedAt), day = e => e.drawDate; return { b: [...new Set(live.filter(e => e.draw === 'b').map(day))].join(), a: [...new Set(live.filter(e => e.draw === 'a').map(day))].join(), history: S.longevity.bloods.filter(e => e.superseded && e.draw === 'b').length }; });
    check('on: only that sample moved; the earlier date is kept as history', moved.b === '2026-12-08' && moved.a === '2026-06-02' && moved.history === 10, JSON.stringify(moved));

    }
    if (PART.includes('C')) {
    /* ---------- C. under 18 ---------- */
    await seed({ flags: ALL_ON, age: 16, urgent: true }); await toBloods();
    const minor = await text('#lgBloods');
    check('under 18: the Bloods page shows the notice', await vis('#bdMinor') && /Blood results here are for adults/.test(minor) && /parent or guardian/.test(minor), minor.slice(0, 200));
    check('under 18: no adult reading and no way to add or export', !(await has('#bdHead')) && !(await has('[data-bdup]')) && !(await has('#bdAdd')) && !(await has('#bpPlan')) && !(await has('#bpSupps')) && !(await has('#bdNeed')) && !(await has('#brCard')) && !(await has('#bdTrends')) && !(await has('#bdCsvCard')) && !(await has('#bdHormones')));
    check('under 18: the Studio blood page shows one line and no body map, range reading or share view', await vis('[data-st="bloods-minor"]') && !(await has('[data-st="body"]')) && !(await has('[data-st="all-results"]')) && !(await has('[data-st="share"]')) && !(await has('[data-stfocus="#lgBloods"]')), await text('[data-st="bloods-minor"]'));
    check('under 18: the urgent result still shows its alert, and the notice says it applies', await vis('#bdAlerts [data-ba=urgent]') && /Potassium/.test(await text('#bdAlerts')) && await vis('#bdMinorUrgent'), (await text('#bdAlerts')).slice(0, 160));
    check('under 18: saved numbers are listed with no reading of them', await vis('#bdMinorList') && /6\.9 mmol\/L/.test(await text('#bdMinorList')) && !/\b(low|high|good|above|below|within)\b/i.test(await text('#bdMinorSaved')), (await text('#bdMinorSaved')).slice(0, 200));
    check('under 18: the training hold from the urgent result is said', await vis('#bdMinorHold') && /No increase in your training until a doctor has seen your result/.test(await text('#bdMinorHold')));
    check('under 18: the notice wording is clean', !BAD.test(await text('#bdMinor')));
    await home();
    check('under 18: Home still shows the blood safety banner', await appears('[data-ba=alerts] [data-ba=urgent]'));
    // Home keeps one secondary card on the first screen and folds the rest under "More for today" (js/ux-fold.js), the
    // adult blood card included. A folded card has no innerText, so its words are read from textContent, and the test
    // checks it is in Home's own blood slot (on the first screen or in that fold), not somewhere else.
    const holdCard = await appears('#bpMinorHold') ? await p.evaluate(() => { const e = document.querySelector('#bpMinorHold'); return { words: e.textContent, slot: !!e.closest('#bpHome'), where: e.closest('#homeMore') ? 'More for today' : 'first screen' }; }) : null;
    check('under 18: Home still says "see your doctor" and "no increase in your training" while the result is open', !!holdCard && holdCard.slot && /Please see your doctor about your blood result/.test(holdCard.words) && /No increase in your training/.test(holdCard.words), JSON.stringify(holdCard));
    // A result past a plan rule's own urgent line: the same "I've seen a doctor" step an adult has.
    await seed({ flags: ALL_ON, age: 16, lowHb: true }); await toBloods();
    check('under 18: a hold a doctor\'s visit can lift has its button', await vis('#bdMinorHold') && await has('#bdMinor [data-bp=resolve]'));
    await p.evaluate(() => document.querySelector('#bdMinor [data-bp=resolve]').click()); await p.waitForTimeout(600);
    const after = await p.evaluate(() => { const S = JSON.parse(localStorage.getItem('shred_qk_v1')); return { resolved: !!S.bloodPlan?.resolved?.hb, open: Object.keys(S.bloodPlan?.urgentOpen || {}).length }; });
    check('under 18: "I\'ve seen a doctor" is recorded, the button goes, and the page stays the under-18 page', after.resolved && after.open === 0 && !(await has('#bdMinor [data-bp=resolve]')) && await vis('#bdMinor'), JSON.stringify(after));
    await home();
    check('under 18: Home shows no blood plan card, plan preview or upload reminder', !(await has('#bpHome [data-bpcard]')) && !(await has('#bpHome #bpPreview')) && !(await has('#bpNudge')), await text('#bpHome'));
    await seed({ flags: {}, age: 16 }); await toBloods();
    check('under 18 with every switch off: the same notice (the gate has no switch)', await vis('#bdMinor') && !(await has('#bdHead')));
    await seed({ flags: {}, age: 18 }); await toBloods();
    check('18: the ordinary Bloods page', await vis('#bdHead') && !(await has('#bdMinor')));

    }
    check('no page errors', errs.length === 0, errs.join(' | '));
  } catch (e) { check('run completed', false, e.stack || e.message); }
  await b.close();
  console.log(fails ? `${fails} FAILED` : `lg-buildout-ui: all pass${PART === 'ABC' ? '' : ` (part ${PART} only)`}`); process.exit(fails ? 1 : 0);
})();
