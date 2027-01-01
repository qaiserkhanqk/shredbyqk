// Injury & Recovery reports in the real app at 390 px (Injury & Recovery brief 02 and 08, 25 Dec 2026):
// the weekly rehab report from Progress and from the weekly review in one tap, "View technical details" in one tap,
// the monthly chapter, the private copy, a hold, large text and Urdu. Fictional data only; every screenshot is labelled.
// Screenshots: docs/injury-recovery/shots/reports-*.png
// Run: TZ=Asia/Dubai node tests/rehab-reports-ui.cjs
const { launch } = require('./browser.cjs');
const { signUp } = require('./lib/signup.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), SHOTS = path.join(ROOT, 'docs/injury-recovery/shots'), KEY = 'shred_qk_v1';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.task': 'application/octet-stream' };
let fails = 0;
const check = (name, ok, detail = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + String(typeof detail === 'string' ? detail : JSON.stringify(detail)).slice(0, 500) : ''}`); };
const serve = r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); };
const BANNED = /\b(accurate|accuracy|validated|diagnos(e|es|ed|ing)|treat(s|ed|ing|ment)?|cure[sd]?|unlock\w*|elevate\w*|revolutionise\w*|game-changer)\b/i;
(async () => {
  fs.mkdirSync(SHOTS, { recursive: true });
  const b = await launch(), errs = []; require('./lib/midmonth.cjs').midMonth(b); // 1 Jan 2027: 'this month' is empty on the 1st
  try {
    const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } }); await c.route('https://shred.local/**', serve);
    await require('./browser.cjs').withUrdu(c); // 30 Dec 2026: Urdu is tested here, and it ships paused (js/urdu-pause.js)
    await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    const tap = async sel => { await p.click(sel); await p.waitForTimeout(200); };
    const vis = sel => p.evaluate(s => { const e = document.querySelector(s); return !!e && !e.closest('[hidden]') && e.getClientRects().length > 0; }, sel);
    const text = sel => p.evaluate(s => (document.querySelector(s)?.innerText || '').replace(/\s+/g, ' ').trim(), sel);
    // Every screenshot carries a visible label saying the data is made up.
    const shot = async name => { await p.evaluate(() => { let l = document.getElementById('fictionLabel'); if (!l) { l = document.createElement('div'); l.id = 'fictionLabel'; l.textContent = 'FICTIONAL TEST DATA · not a real person'; l.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:99999;background:#111;color:#fff;font:600 12px/1.6 system-ui;text-align:center;padding:2px 4px;pointer-events:none'; document.body.appendChild(l); } });
      await p.screenshot({ path: path.join(SHOTS, `reports-${name}.png`) }); };
    const save = () => p.evaluate(k => localStorage.setItem(k, JSON.stringify(window.__shred.S)), KEY);
    const closeSheet = () => p.evaluate(() => { document.querySelector('#rsheet').hidden = true; });

    await p.goto('https://shred.local/'); await p.waitForTimeout(400);
    await signUp(p, { route: 'rehab', injury: 'Knee', name: 'Test' }); await p.waitForTimeout(800);
    await p.evaluate(() => { window.__shred.S.profile.age = 30; });
    await tap('#condList [data-cond=mcl]');
    for (let i = 0; ; i++) { const rows = await p.$$('#flagList .flag-q'); if (i >= rows.length) break; await (await rows[i].$((await rows[i].getAttribute('data-i')) === 'dx' ? '[data-v="1"]' : '[data-v="0"]')).click(); }
    await tap('#safetyGo'); await tap('#seePlan'); await tap('#startPlan'); await p.waitForTimeout(300);

    // ---------- Example 1 (fictional): a left knee, three weeks in, last week fully recorded ----------
    await p.evaluate(() => { const S = window.__shred.S, a = S.rehab.active, D = 864e5;
      const mon = (() => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.getTime(); })(), last = mon - 7 * D;
      S.profile.name = 'Test Member (fictional)';
      a.injured = 'L'; a.startedAt = last - 14 * D; a.phaseStartedAt = a.startedAt; a.sessionsPerWeek = 4; a.acts = ['Walking downstairs']; a.usualMorning = 2; a.lastReassessAt = last + 2 * D; a.paused = null;
      a.psfs = [{ at: a.startedAt, score: 3, ratings: [3] }, { at: last - 5 * D, score: 4, ratings: [4] }, { at: last + 2 * D, score: 6, ratings: [6] }];
      a.checkins = [{ at: last, during: 2, after: 2, nextMorning: 1 }, { at: last + 2 * D, during: 2, after: 1, nextMorning: null }, { at: last + 4 * D, during: 1, after: 1, nextMorning: null }];
      a.tests = [{ at: last - 2 * D, test: 'kneeFlexion', side: 'L', value: 105, method: 'camera' }];
      a.restrictions = { at: a.startedAt + D, by: 'Physio Example (fictional)', text: 'No running until reviewed' };
      a.notes = (a.notes || []).filter(n => !/paused/i.test(n.text)); delete S.rehabReports; });
    await save(); await p.reload(); await p.waitForTimeout(2200);

    const made = await p.evaluate(k => JSON.parse(localStorage.getItem(k)).rehabReports, KEY);
    const weekRecs = Object.values(made?.records || {}).filter(r => r.cadence === 'week');
    check('first open after the week closed: the weekly report is made on this phone, once, with the real time', weekRecs.length >= 1 && weekRecs.every(r => r.generatedBy === 'open' && Math.abs(r.generatedAt - Date.now()) < 60000) && !!made.zone, made);
    await p.reload(); await p.waitForTimeout(2200);
    const made2 = await p.evaluate(k => JSON.parse(localStorage.getItem(k)).rehabReports, KEY);
    check('a second open makes no second report', Object.keys(made2.records).length === Object.keys(made.records).length && Object.values(made2.records).every(r => r.revisions.length === 1));

    // From Injury & Recovery → Progress: one quiet link, one tap.
    await p.evaluate(() => window.__shred.tab('rehab')); await p.waitForTimeout(500);
    check('Injury & Recovery shows a quiet "Weekly rehab report" link, and the daily screen keeps its own Start', await vis('#rrOpenWeek') && (await text('#rrOpenWeek')) === 'Weekly rehab report' && await vis('#rehabActive'));
    const before = await p.evaluate(() => JSON.stringify(window.__shred.S.rehab.active));
    await tap('#rrOpenWeek');
    const w = await text('#rrReport');
    check('one tap opens the weekly report: the three plain answers first', await vis('#rrReport') && /What changed in my everyday activity/.test(w) && /What still needs attention/.test(w) && /My next step and when/.test(w) && w.indexOf('What changed') < w.indexOf('View technical details'), w.slice(0, 300));
    check('the summary says only what this fictional record supports', /By your own rating, Walking downstairs felt easier\./.test(w) && /You completed 3 of 4 planned sessions\./.test(w) && /No comparable movement retest this week\./.test(w) && /Your recorded instruction still applies\./.test(w) && /Left knee/.test(w), w.slice(0, 600));
    check('it states when and where it was made, and claims no background job', /Made on this phone on .*, when the app was opened\./.test(w) && /Final/.test(w) && !/sent|push/i.test(w), w.slice(0, 200));
    check('technical details start closed', await p.evaluate(() => [...document.querySelectorAll('#rrReport details.rr-tech')].every(d => !d.open)));
    await shot('01-weekly-summary');
    await tap('#rrReport details.rr-tech > summary');
    const tech = await text('#rrReport details.rr-tech');
    check('one tap on "View technical details" opens all eight sections', await p.evaluate(() => document.querySelector('#rrReport details.rr-tech').open && document.querySelectorAll('#rrReport [data-rr-dom]').length === 8) && ['Goal and daily function', 'Symptoms and response', 'Movement and camera', 'Plan and what was done', 'Clinical status', 'Safety and decisions', 'Connected factors', 'Next week'].every(h => tech.includes(h)));
    check('figures carry their source, date, unit and count', /Member-reported/.test(tech) && /Camera estimate/.test(tech) && /Calculated/.test(tech) && /Last measured: about 105° on \d+ \w+ \d{4}\. No comparable retest this week\./.test(tech) && /Lowest 1\/10, highest 2\/10\. Answers: 3\./.test(tech) && /Pain or stiffness next morning Every answer was 1\/10\. Answers: 1\./.test(tech) && /Verified order None on file\./.test(tech), tech.slice(0, 900));
    check('no banned word and no score in the report', !BANNED.test(w + tech) && !/\bscore\b|\bgrade\b/i.test(w + tech), (w + tech).match(BANNED)?.[0]);
    await p.evaluate(() => document.querySelector('#rrReport details.rr-tech').scrollIntoView()); await shot('02-weekly-technical');
    check('the details fold works from the keyboard', await p.evaluate(() => { const s = document.querySelector('#rrReport details.rr-tech > summary'); return s.tabIndex === 0 && getComputedStyle(s).minHeight === '44px'; }));
    check('opening and reading the report changed nothing in the programme', (await p.evaluate(() => JSON.stringify(window.__shred.S.rehab.active))) === before);
    check('at 390 px nothing in the report runs off the side', await p.evaluate(() => { const r = document.querySelector('#rrReport'); return r.scrollWidth <= r.clientWidth + 1 && [...r.querySelectorAll('*')].every(e => e.getBoundingClientRect().right <= innerWidth + 1); }));

    // The private copy: preview, sections, permission.
    await p.evaluate(() => document.querySelector('[data-rr="export"]').scrollIntoView()); await tap('[data-rr="export"]');
    const ex = await p.evaluate(() => ({ on: !!document.querySelector('#rrExport'), disabled: document.querySelector('#rrSave').disabled, ticked: [...document.querySelectorAll('#rrExport [data-rr-sec]')].filter(x => x.checked).map(x => x.dataset.rrSec), all: document.querySelectorAll('#rrExport [data-rr-sec]').length, pre: document.querySelector('#rrPreview').textContent, period: document.querySelectorAll('#rrExportPeriod option').length }));
    check('private copy: a preview, a period choice and section tick-boxes; clinical, safety and connected start unticked', ex.on && ex.all === 8 && ex.ticked.join() === 'goal,symptoms,movement,plan,next' && ex.period >= 1 && /Weekly rehab report/.test(ex.pre) && !/-- Clinical status --/.test(ex.pre), ex.ticked);
    check('private copy: nothing can be saved until the member ticks the permission box', ex.disabled === true);
    await p.fill('#rrTo', 'Physio Example (fictional)'); await p.click('#rrExport [data-rr-sec="clinical"]'); await p.click('#rrOk'); await p.waitForTimeout(150);
    const ex2 = await p.evaluate(() => ({ disabled: document.querySelector('#rrSave').disabled, pre: document.querySelector('#rrPreview').textContent }));
    check('private copy: the preview follows the choices, then saving is allowed', ex2.disabled === false && /Prepared by the member for: Physio Example \(fictional\)/.test(ex2.pre) && /-- Clinical status --/.test(ex2.pre) && !/-- Safety and decisions --/.test(ex2.pre));
    await shot('03-private-copy');
    await closeSheet();

    // From the weekly review ("Your week in review"): one tap.
    await p.evaluate(() => window.__shred.tab('report')); await p.waitForTimeout(600);
    const card = await text('#rpRehab');
    check('weekly review: an Injury & Recovery card with sessions and check-ins apart, private', await vis('#rrFromReview') && /Sessions completed: 3\. Check-ins: 3\. Pain during exercise: lowest 1\/10, highest 2\/10\. Only you see this\./.test(card), card);
    await p.evaluate(() => document.querySelector('#rrFromReview').scrollIntoView()); await shot('04-weekly-review-card');
    await tap('#rrFromReview');
    check('weekly review: one tap opens the same weekly rehab report', await vis('#rrReport') && /You completed 3 of 4 planned sessions\./.test(await text('#rrReport')));
    await closeSheet();

    // The monthly report with its Injury & Recovery chapter.
    await p.goto('https://shred.local/?report=1'); await p.waitForTimeout(2600);
    const ch = await text('#rrChapter');
    check('monthly report: a chapter named "Injury & Recovery", labelled "Month to date" before the month closes', await vis('#rrChapter') && (await text('#rrChapterTitle')) === 'Injury & Recovery' && /Month to date/.test(ch) && /It can still change\./.test(ch), ch.slice(0, 300));
    check('monthly chapter: full depth, not cut to a few metrics: three answers, week by week, all eight sections', /What changed in my everyday activity/.test(ch) && /Week by week/.test(ch) && await p.evaluate(() => document.querySelectorAll('#rrChapter [data-rr-dom]').length === 8));
    check('monthly chapter: each closed week links back to its weekly report', await p.evaluate(() => document.querySelectorAll('#rrChapter [data-rr-week]').length >= 1));
    await p.evaluate(() => document.querySelector('#rrChapter').scrollIntoView()); await shot('05-monthly-chapter');
    await p.evaluate(() => { document.querySelector('#rrChapter details.rr-tech > summary').click(); document.querySelector('#rrChapter details.rr-tech').scrollIntoView(); }); await p.waitForTimeout(200); await shot('06-monthly-chapter-technical');
    const st = await p.evaluate(k => JSON.parse(localStorage.getItem(k)), KEY);
    check('the chapter is not in the copies that can reach a coach', !/rrChapter|ep:\d|Walking downstairs|sourceRevision/.test(JSON.stringify(st.dayBrain?.reports || {})) && !/rehab|Walking|ep:\d/.test(JSON.stringify(st.reports || {})), JSON.stringify(st.dayBrain?.reports || {}).slice(0, 300));
    await p.evaluate(() => document.querySelector('#rrChapter [data-rr-week]').click()); await p.waitForTimeout(300);
    check('monthly chapter: the week link opens that weekly report', await vis('#rrReport') && /Weekly rehab report/.test(await text('#rrReport')));
    await closeSheet();
    await p.goto('https://shred.local/'); await p.waitForTimeout(1500);

    // ---------- Example 2 (fictional): pain missing and no movement retest ----------
    await p.evaluate(() => { const S = window.__shred.S, a = S.rehab.active, D = 864e5;
      const mon = (() => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.getTime(); })(), last = mon - 7 * D;
      a.psfs = [{ at: a.startedAt, score: 3, ratings: [3] }]; a.tests = []; a.restrictions = null;
      a.checkins = [{ at: last + D, during: null, after: null, nextMorning: null, symptomOnly: true }]; });
    await p.evaluate(() => window.__shred.tab('rehab')); await p.evaluate(() => window.__shred.renderRehab()); await p.waitForTimeout(400);
    await tap('#rrOpenWeek');
    const w2 = await text('#rrReport');
    check('example 2: missing pain and no retest are said plainly, with none of example 1\'s claims', /Pain during exercise was not recorded this week\./.test(w2) && /No comparable movement retest this week\./.test(w2) && /No activity rating this week, so a change cannot be shown\./.test(w2) && /You completed 0 of 4 planned sessions\./.test(w2) && !/felt easier|105/.test(w2), w2.slice(0, 600));
    check('example 2: the report shows it was updated, because the records behind a closed week changed', /Updated on .*: a late or corrected entry changed it\./.test(w2), w2.slice(0, 300));
    await shot('07-example2-weekly-summary');
    await tap('#rrReport details.rr-tech > summary');
    const tech2 = await text('#rrReport details.rr-tech');
    check('example 2: technical details say "not recorded", "unknown" and "no measurement", never 0', /Pain during exercise Not recorded this week\./.test(tech2) && /Days over your limit Unknown: pain during exercise was not recorded\./.test(tech2) && /No measurement on record\. No comparable retest this week\./.test(tech2) && /Check-ins 1/.test(tech2) && /Sessions completed 0/.test(tech2) && !/\b0\/10/.test(tech2), tech2.slice(0, 700));
    await p.evaluate(() => document.querySelector('#rrReport details.rr-tech').scrollIntoView()); await shot('08-example2-weekly-technical');
    await p.evaluate(() => document.querySelector('.rr-months [data-rr="month"]').click()); await p.waitForTimeout(400);
    const ch2 = await text('#rrChapter');
    check('example 2: the monthly chapter opens from the weekly report and says the same', await vis('#rrChapter') && /Month to date/.test(ch2) && /Pain during exercise was not recorded this month\./.test(ch2) && /No comparable movement retest this month\./.test(ch2), ch2.slice(0, 400));
    await shot('09-example2-monthly-chapter');
    await closeSheet();

    // ---------- A hold: the report's button asks today's safety check and starts nothing ----------
    await p.evaluate(() => { const a = window.__shred.S.rehab.active; a.paused = { at: Date.now() - 3600e3, reason: 'Check-in: warning sign reported (urgent).', where: 'Check-in', level: 'urgent' }; (a.notes ||= []).push({ at: a.paused.at, text: `Programme paused. ${a.paused.reason}`, kind: 'safety' }); });
    await p.evaluate(() => window.__shred.renderRehab()); await p.waitForTimeout(300);
    await tap('#rrOpenWeek');
    const w3 = await text('#rrReport'), held = await p.evaluate(() => JSON.stringify(window.__shred.S.rehab.active));
    check('hold: the report\'s next step is the hold, not a session', /Your programme has been on hold since/.test(w3) && /Exercises stay hidden until the hold is cleared\./.test(w3) && !/Keep to your plan/.test(w3), w3.slice(0, 500));
    await shot('10-safety-hold');
    await p.evaluate(() => document.querySelector('#rrPlan').scrollIntoView()); await tap('#rrPlan'); await p.waitForTimeout(400);
    const after = await p.evaluate(() => ({ plan: JSON.stringify(window.__shred.S.rehab.active), hold: document.querySelector('#rehabActive')?.dataset.hold, start: !!document.querySelector('#rehabActive #rsStart[data-train]'), sheet: !document.querySelector('#rsheet').hidden, training: !!document.querySelector('#train:not([hidden]) video, #trainSheet:not([hidden])') }));
    check('hold: the button leads to the Injury & Recovery screen with the hold on; nothing starts, nothing is released', after.plan === held && after.hold === 'paused' && !after.start && !after.training, after);
    await p.evaluate(() => { const a = window.__shred.S.rehab.active; a.paused = null; a.notes = a.notes.filter(n => !/Programme paused/.test(n.text)); window.__shred.renderRehab(); });

    // ---------- The reminder is the member's own choice, off by default ----------
    await tap('#rrOpenWeek');
    check('reminder: off until the member ticks it; the text shown is generic', await p.evaluate(() => document.querySelector('#rrNote').checked === false) && /The reminder says only "Your weekly report is ready\." It carries no health detail\./.test(await p.evaluate(() => document.querySelector('#rsheetBody').innerText.replace(/\s+/g, ' '))));
    await p.evaluate(() => document.querySelector('#rrNote').scrollIntoView()); await p.click('#rrNote'); await p.waitForTimeout(200);
    check('reminder: ticking it saves only the preference', await p.evaluate(() => window.__shred.S.prefs.rehabReportNote === true));
    await p.click('#rrNote'); await closeSheet();

    // ---------- Large text ----------
    await p.evaluate(() => { document.documentElement.style.fontSize = '200%'; }); await tap('#rrOpenWeek'); await tap('#rrReport details.rr-tech > summary');
    check('large text (200%): the report reflows in one column; nothing is clipped or runs off the side', await p.evaluate(() => { const r = document.querySelector('#rrReport'); return r.scrollWidth <= r.clientWidth + 1 && [...r.querySelectorAll('.rr-row, .rr-q p, h3, h4, summary')].every(e => { const b = e.getBoundingClientRect(); return b.right <= innerWidth + 1 && b.left >= -1 && e.scrollWidth <= e.clientWidth + 1; }); }));
    await shot('11-large-text');
    await p.evaluate(() => { document.documentElement.style.fontSize = ''; }); await closeSheet();

    // ---------- Urdu ----------
    await p.evaluate(() => { const S = window.__shred.S; (S.food ||= {}).lang = 'ur'; }); await save(); await p.reload(); await p.waitForTimeout(2200);
    await p.evaluate(() => window.__shred.tab('rehab')); await p.waitForTimeout(500); await tap('#rrOpenWeek'); await p.waitForTimeout(300);
    const ur = await p.evaluate(() => { const r = document.querySelector('#rrReport'); return { dir: r?.getAttribute('dir'), lang: r?.getAttribute('lang'), text: r?.innerText || '', left: [...r.querySelectorAll('.rr-q p, .rr-q h4, summary')].map(e => e.textContent).filter(t => /[A-Za-z]{4,}/.test(t.replace(/Walking downstairs|Injury & Recovery|MCL|[A-Z][a-z]+ [a-z]+ \(.*?\)/g, ''))) }; });
    check('Urdu: the report is right-to-left with lang="ur" and its sentences are in Urdu', ur.dir === 'rtl' && ur.lang === 'ur' && /[\u0600-\u06FF]{3}/.test(ur.text) && /آپ/.test(ur.text), ur.left.slice(0, 4));
    check('Urdu: figures and dates stay readable inside the Urdu sentences', /\d+\/10|\d{4}/.test(ur.text));
    await shot('12-urdu-weekly');
    await p.evaluate(() => { document.querySelector('#rrReport details.rr-tech > summary').click(); document.querySelector('#rrReport details.rr-tech').scrollIntoView(); }); await p.waitForTimeout(300); await shot('13-urdu-technical');

    check('no page errors', errs.length === 0, errs.join(' | '));
  } catch (e) { fails++; console.log('FAIL (exception)', e.stack || e.message); }
  finally { await b.close(); }
  console.log(`\n${fails ? fails + ' FAILED' : 'ALL PASS'}`); process.exit(fails ? 1 : 0);
})();
