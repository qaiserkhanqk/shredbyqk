// The rehab screen's hold order, sessions by week, dated trend, why lines and past-programme report in the real app
// (js/rehab-now-ui.js; five-star build-out, rehab, 22 Dec 2026). Includes: every stop rule still wins.
// Run (shared lock): run-browser.sh "$PWD" tests/rehab-now-ui.cjs Asia/Dubai
const { launch } = require('./browser.cjs');
const { signUp } = require('./lib/signup.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.task': 'application/octet-stream' };
let fails = 0;
const check = (name, ok, detail = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + String(detail).slice(0, 400) : ''}`); };
const serve = r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); };
const BANNED = /\b(accurate|accuracy|validated|diagnos(e|es|ed|ing)|treat(s|ed|ing|ment)?|cure[sd]?|heal(s|ed|ing)?|unlock\w*|elevate\w*|revolutionise\w*|game-changer)\b/i;
(async () => {
  const b = await launch(), errs = [];
  try {
    const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } }); await c.route('https://shred.local/**', serve);
    await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    const tap = async sel => { await p.click(sel); await p.waitForTimeout(150); };
    await p.goto('https://shred.local/'); await p.waitForTimeout(400);
    await signUp(p, { route: 'rehab', injury: 'Knee', name: 'Test' }); await p.waitForTimeout(800);
    await p.evaluate(() => { window.__shred.S.profile.age = 30; });
    await tap('#condList [data-cond=mcl]');
    for (let i = 0; ; i++) { const rows = await p.$$('#flagList .flag-q'); if (i >= rows.length) break; await (await rows[i].$((await rows[i].getAttribute('data-i')) === 'dx' ? '[data-v="1"]' : '[data-v="0"]')).click(); }
    await tap('#safetyGo'); await tap('#seePlan'); await tap('#startPlan'); await p.waitForTimeout(300);
    // set(fn): change the programme, redraw, return a snapshot of what the screen shows
    const snap = () => p.evaluate(() => { const r = document.querySelector('#rehabActive'), q = s => r.querySelector(s), s = q('#rsStart');
      return { hold: r.dataset.hold, first: r.firstElementChild?.id || r.firstElementChild?.className, rows: r.querySelectorAll('#rehabExList .ex-row').length, open: r.querySelectorAll('#rehabExList [data-train]').length,
        disabled: r.querySelectorAll('#rehabExList .ex-row[disabled]').length, start: s ? { cta: s.classList.contains('cta'), ghost: s.classList.contains('ghost'), train: s.dataset.train || null } : null,
        session: !!q('#rehabSession'), why: r.querySelectorAll('#rhWhy li').length, heldNote: !!q('#rhHeldNote'), rhHold: q('#rhHold')?.dataset.hold || null, holdText: q('#rhHold')?.textContent || '',
        adh: q('#rhAdhHead')?.textContent || '', weeks: [...r.querySelectorAll('#rhAdherence .rh-wk')].map(x => x.className.replace('rh-wk ', '') + ':' + x.querySelector('[aria-hidden]').textContent),
        pain: [...r.querySelectorAll('#rhPainTable tr')].slice(1).map(tr => tr.textContent.replace(/\s+/g, ' ').trim()), func: r.querySelectorAll('#rhFuncTable tr').length, empty: !!q('#rhTrendEmpty'), csv: !!q('#rhTrendCsv') }; });
    const set = async fn => { await p.evaluate(fn); await p.evaluate(() => window.__shred.renderRehab()); await p.waitForTimeout(150); return snap(); };

    // ---------- a new programme: nothing held, empty states say what will appear ----------
    let s = await set(() => { const a = window.__shred.S.rehab.active; a.injured = 'L'; a.rangeCautious = true; });
    check('new programme: no hold, Start is the one filled action and opens the first exercise', s.hold === '' && s.start?.cta && !s.start.ghost && !!s.start.train && s.session, JSON.stringify(s.start));
    check('new programme: every exercise row opens', s.rows > 0 && s.open === s.rows && s.disabled === 0, `${s.open}/${s.rows}`);
    check('sessions card: 0 of the planned sessions, with the empty-state line', /This week: 0 of \d planned sessions? done/.test(s.adh) && /No session checked in yet/.test(await p.textContent('#rhAdherence')), s.adh);
    check('trend fold: empty state, no export button yet', s.empty && !s.csv);
    check('why fold: one line per exercise, from the phase and the library', s.why === s.rows && /This phase \(1, /.test(await p.textContent('#rhWhy')), `${s.why}/${s.rows}`);
    check('the earlier "this week" line is still there', /This week:/.test(await p.textContent('#weekSessions')));
    // 23 Dec 2026 (build 2): the rehab guard is wired in but does not act until the physio's record is filled.
    check('when to see a physio: a fold, with the line that the app never signs anyone off for sport', await p.$('#rhSeePhysio') && /never signs you off for sport/.test(await p.textContent('#rhNoClear')) && /cannot clear you for sport/.test(await p.textContent('#rhSeePhysio')));
    check('the guard shows no hold line while the physio record is empty', !(await p.$('#rhGuardHold')));

    // ---------- three weeks of entries ----------
    s = await set(() => { const a = window.__shred.S.rehab.active, D = 864e5, now = Date.now(), mon = (() => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.getTime(); })();
      a.startedAt = mon - 14 * D; a.phaseStartedAt = a.startedAt; a.sessionsPerWeek = 3;
      a.checkins = [0, 2, 4].map(i => ({ at: mon - 14 * D + i * D, during: 2, after: 1, nextMorning: 1 })).concat([{ at: mon - 7 * D, during: 3, after: 2, nextMorning: null }]);
      if (now - mon > D) a.checkins.push({ at: mon, during: 1, after: 1, nextMorning: 0 });
      a.psfs = [{ at: mon - 14 * D, score: 4, ratings: [4] }, { at: mon - 7 * D, score: 6, ratings: [6] }]; a.sane = [{ at: mon - 7 * D, value: 60 }]; });
    check('sessions by week: a full week, a part week, then this week', s.weeks.length === 3 && s.weeks[0] === 'full:3/3' && s.weeks[1] === 'part:1/3' && /^(open|full):/.test(s.weeks[2]), s.weeks.join(' '));
    const adhText = await p.textContent('#rhAdherence');
    check('sessions card counts without blame', /sessions? checked in since you started/.test(adhText) && /1 week with every planned session/.test(adhText) && !/\b(missed|failed|behind|lost|streak|lazy)\b/i.test(adhText), adhText.slice(0, 200));
    check('pain table: one dated row per session day with /10 units, newest first', s.pain.length >= 4 && /\/10/.test(s.pain[0]) && s.pain.every(r => /^\d{1,2} \w{3}|^\w{3} \d{1,2}/.test(r)), s.pain.join(' | '));
    check('a missing next-morning answer shows a dash, not 0', s.pain.some(r => /–/.test(r)), s.pain.join(' | '));
    check('function table and CSV export are offered', s.func >= 4 && s.csv);
    const trendText = await p.textContent('#rhTrend');
    check('trend states the scale, the programme pain limit, and gives no verdict', /0 = no pain, 10 = worst imaginable/.test(trendText) && /Programme pain limit during exercise: \d\/10/.test(trendText) && /gives no verdict/.test(trendText) && !/\b(improving|getting better|getting worse|on track|well done)\b/i.test(trendText));
    const csv = await p.evaluate(async () => (await import('/js/rehab-trend.js')).trendCsv(window.__shred.S.rehab.active));
    check('the CSV has pain after the session (it was missing from the old export)', /pain after the session,\d,0-10,patient/.test(csv) && csv.split('\n')[0] === 'date,measure,value,scale,entered by');

    // ---------- pain spike: the advice leads, Start steps back, exercises stay ----------
    s = await set(() => { const a = window.__shred.S.rehab.active; a.checkins = a.checkins.filter(k => Date.now() - k.at > 30 * 3600e3); a.checkins.push({ at: Date.now() - 26 * 3600e3, during: 9, after: 8, nextMorning: 7 }); });
    check('one flare-up: "Ease off next session" is the first thing on the screen', s.hold === 'ease' && s.first === 'rhHold' && s.rhHold === 'ease' && /Ease off next session/.test(s.holdText), JSON.stringify([s.hold, s.first]));
    check('one flare-up: Start is no longer the filled action, exercises still open', s.start && !s.start.cta && s.start.ghost && s.open === s.rows, JSON.stringify(s.start));
    s = await set(() => { const a = window.__shred.S.rehab.active; a.checkins.push({ at: Date.now() - 26 * 3600e3 - 864e5 /* the same hour one day earlier: 25 h put both on one calendar day when run at 1 am (31 Dec 2026) */, during: 9, after: 8, nextMorning: 7 }); a.checkins.sort((x, y) => x.at - y.at); });
    check('two flare-ups: the existing physio-review alert leads, with no second banner', s.hold === 'review' && /alert/.test(s.first) && !s.rhHold && /Get your plan reviewed by a physio/.test(await p.textContent('#rehabActive .alert')), JSON.stringify([s.hold, s.first, s.rhHold]));
    check('two flare-ups: Start is not the filled action', s.start && !s.start.cta);

    // ---------- an open warning sign ----------
    s = await set(async () => { const F = await import('/js/rehab-flow.js'), a = window.__shred.S.rehab.active; a.checkins = a.checkins.filter(k => k.during < 9); a.flagAck = F.flagAck('urgent', [{ q: 'Test sign' }], Date.now()); });
    // 25 Dec 2026 (Digital Twin brief, requirement 11): this used to assert "Start steps back, exercises stay"
    // (s.start present and s.open === s.rows). That was the audited fault: urgent advice above exercises that still
    // opened. An open urgent warning is now a stop: no row opens, no Start, and the note says who clears it.
    check('open warning sign: its banner leads, no exercise row opens and Start is not shown', s.hold === 'warning' && !s.start && !s.session && s.open === 0 && s.disabled === s.rows && s.heldNote, JSON.stringify([s.hold, s.start, s.open, s.rows]));
    const gateW = await p.evaluate(async () => (await import('/js/activity-gate.js')).activityGate(window.__shred.S).reason);
    check('open warning sign: Home and training are held by the same record', gateW === 'warning', gateW);

    // ---------- STOP: a paused programme ----------
    s = await set(async () => { const R = await import('/js/rehab.js'), F = await import('/js/rehab-flow.js'), S = window.__shred.S, a = S.rehab.active; a.flagAck = null; S.rehab.warning = null; S.rehab.warnings = [];
      const hits = [{ q: 'Chest pain (test)' }]; R.pauseForFlag(a, 'emergency', hits, 'Session stopped'); F.recordWarning(S.rehab, 'emergency', hits, { where: 'Session stopped' }); });
    check('paused: "Programme paused" is the first thing on the screen (it was below the exercise list)', s.hold === 'paused' && s.first === 'rehabPaused', JSON.stringify([s.hold, s.first]));
    check('paused: no exercise can be opened and Start is gone', s.open === 0 && s.disabled === s.rows && s.rows > 0 && !s.start && !s.session, JSON.stringify([s.open, s.disabled, s.rows]));
    check('paused: the list says why it is on hold; the why fold is not offered', s.heldNote && s.why === 0);
    await p.evaluate(() => document.querySelector('#rehabExList .ex-row')?.click()); await p.waitForTimeout(200);
    check('paused: tapping a held row opens nothing', await p.evaluate(() => (location.hash || '') .indexOf('train') < 0 && !document.querySelector('#setup.active, #setupSheet.open')));
    check('paused: the stop button is hidden and the pause is in the log', !(await p.$('#sessionStop')) && /Programme paused/.test(await p.textContent('#rehabActive')));
    const held = await p.evaluate(async () => { const G = await import('/js/activity-gate.js'), T = await import('/js/rehab-stop.js'); return { gate: G.activityGate(window.__shred.S).reason, rem: window.__shred.rehabReminders().length, offered: T.sessionOffered(window.__shred.S) }; });
    check('paused: Home, the board and reminders are held too', held.gate === 'safety-stop' && held.rem === 0 && held.offered === false, JSON.stringify(held));
    check('paused week reads as paused, not as short', /programme paused/i.test(s.adh) && s.weeks.slice(-1)[0].startsWith('paused') || s.weeks.slice(-1)[0].startsWith('full'), s.adh + ' ' + s.weeks.join(' '));

    // ---------- the report carries the dated rows and the weeks ----------
    await tap('#shareReport'); await p.waitForTimeout(200);
    const rep = await p.textContent('.report-preview');
    check('report: pain by date, function by date and sessions by week are in the preview and the print copy', /Pain by date/.test(rep) && /Function ratings by date/.test(rep) && /Sessions by week/.test(rep) && !!(await p.$('#reportPrint #rhWeeksTable')));
    check('report: a paused week is marked paused; a by-date CSV is offered', /paused/.test(await p.textContent('.report-preview #rhWeeksTable')) && await p.isVisible('#rpTrend'));
    await p.evaluate(() => document.querySelector('#rsheet .close, #rsheetClose, [data-close-sheet]')?.click()); await p.keyboard.press('Escape'); await p.waitForTimeout(200);

    // ---------- a clinician restarts it: the hold goes ----------
    s = await set(async () => { const R = await import('/js/rehab.js'), F = await import('/js/rehab-flow.js'), S = window.__shred.S, a = S.rehab.active;
      R.applyClinician(a, { type: 'resume', reason: 'checked in clinic (test)' }, { name: 'Dr Test', role: 'Physiotherapist' }); if (S.rehab.warning) F.resolveWarning(S.rehab, 'clinician', { by: 'Dr Test' }); a.flagAck = null; });
    check('restarted in clinician mode: exercises open again and Start is back', (s.hold === '' || s.hold === 'warning') && s.open === s.rows && s.disabled === 0 && !!s.start, JSON.stringify([s.hold, s.open, s.rows, s.start]));

    // ---------- wording ----------
    const added = await p.evaluate(() => ['#rhAdherence', '#rhTrend', '#rhWhy', '#rhHold', '#rhHeldNote'].map(q => document.querySelector(q)?.textContent || '').join(' ').replace(/not a diagnosis/gi, ''));
    check('no banned word in anything this build adds to the screen', !BANNED.test(added), (added.match(BANNED) || [])[0]);

    // ---------- an ended programme keeps a report ----------
    await p.evaluate(() => { const S = window.__shred.S; S.rehab.history.push({ ...S.rehab.active, endedAt: Date.now() }); S.rehab.active = null; window.__shred.renderRehab(); }); await p.waitForTimeout(200);
    check('start screen: the ended programme is listed with a Report button', await p.isVisible('#rhPast [data-past="0"]') && /MCL|knee/i.test(await p.textContent('#rhPast')));
    await tap('#rhPast [data-past="0"]'); await p.waitForTimeout(200);
    check('its report opens with the dated rows, and can be printed or exported', /Rehab progress report/.test(await p.textContent('.report-preview')) && /Pain by date/.test(await p.textContent('.report-preview')) && await p.isVisible('#rpPrint') && await p.isVisible('#rpCsv'));
    await p.keyboard.press('Escape'); await p.waitForTimeout(150);

    // ---------- a programme this version does not know ----------
    await p.evaluate(() => { const S = window.__shred.S; S.rehab.active = { ...S.rehab.history.slice(-1)[0], cond: 'noSuchProgramme', endedAt: undefined }; window.__shred.renderRehab(); }); await p.waitForTimeout(150);
    check('unknown programme: a plain notice, no exercises, no blank screen', await p.isVisible('#rhUnknown') && !(await p.$('#rehabExList')) && /records are kept/.test(await p.textContent('#rhUnknown')));
    await p.evaluate(() => { window.__shred.S.rehab.active = null; window.__shred.renderRehab(); });
    await c.close();
    check('no page errors', !errs.length, errs.join(' | '));
  } catch (e) { console.error(e); fails++; }
  await b.close();
  console.log(fails ? `${fails} FAILED` : 'rehab-now-ui: all pass'); process.exit(fails ? 1 : 0);
})();
