// The simpler Cycle page in use (27 Dec 2026, QK: "menstrual cycle as well"), as it ships: nothing pre-opened.
// One made-up woman: three logged cycles, then day 7 of the next. Checks that logging gained no tap and that the
// warnings, privacy, export and delete are where they were.
const { launch, fixClock } = require('./browser.cjs'), { serve, eightWeeks, WHEN, DAY } = require('../tools/simplify/lib.cjs');
let ok = 0, bad = 0; const check = (n, v, d) => { v ? ok++ : bad++; console.log(`${v ? 'ok  ' : 'FAIL'} ${n}${v || d === undefined ? '' : `  → ${JSON.stringify(d)}`}`); };
const day = n => new Date(+new Date(WHEN) + n * DAY).toLocaleDateString('en-CA', { timeZone: 'Asia/Dubai' });
(async () => {
  const b = await launch(), errs = [], c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', timezoneId: 'Asia/Dubai', reducedMotion: 'reduce' }); await fixClock(c); await serve(c, 'work');
  await c.addInitScript(() => { try { localStorage.setItem('shred_launch_flags_v1', '{}'); for (const k of ['qk_meopen', 'qk_openfolds', 'qk_unfold']) localStorage.setItem(k, '0'); } catch {} });
  const p = await c.newPage(); p.setDefaultTimeout(25000); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept()); const wait = ms => p.waitForTimeout(ms), see = q => p.isVisible(q);
  const load = async () => { await p.waitForFunction(() => window.__shred, null, { timeout: 60000 }); await p.evaluate(() => window.__shred.tab('cycle')); await wait(1300); };
  await p.goto('https://shred.local/', { waitUntil: 'domcontentloaded', timeout: 60000 }); await p.waitForSelector('#welcome', { state: 'visible' });
  await p.evaluate(s => localStorage.setItem('shred_qk_v1', s), JSON.stringify(await eightWeeks())); await p.reload({ waitUntil: 'domcontentloaded', timeout: 60000 }); await load();
  if (await see('[data-cyexplore]')) { await p.click('[data-cyexplore]'); await wait(600); }
  check('Before she agrees: the page says what is kept, and nothing is ticked', await see('#cyAgree') && !(await p.isChecked('#cyAgree')));
  await p.check('#cyAgree'); await p.click('[data-act=consent]'); await wait(900);
  await p.evaluate(`(async () => { const S = await import('/js/cycle/store.js'), M = await import('/js/cycle/model.js'), D = await import('/js/cycle/dates.js');
    const repo = await S.openCycleRepo({ storage: S.indexedDbStorage(), keys: S.indexedDbKeys(), userId: localStorage.getItem('shred_cycle_uid') }), today = ${JSON.stringify(day(0))};
    await repo.update(s => { M.setCategory(s, 'pain', true); for (const st of ${JSON.stringify([-90, -62, -34, -6].map(day))}) { const per = M.logPeriodStart(s, st, { today }); M.logPeriodEnd(s, per.id, D.addDays(st, 4), { today }); } }); })()`);
  await p.reload({ waitUntil: 'domcontentloaded', timeout: 60000 }); await load();
  check('The not-for-contraception line shows', /Don't use them for contraception/.test(await p.innerText('#cycleRoot .cy-banner')));
  check('Today: the next period is a range, and one big button', /expected \d+ \w+ to \d+ \w+/.test(await p.innerText('#cyTodayLine')) && await see('#cyTodayBtn'));
  check('The calendar shows without a tap', await see('#cyCalendar .cy-cal-day'));
  check('The calendar still says a blank day is unknown', /never\s+means "no bleeding"/.test(await p.innerText('#cyCalendar')));
  check('The log, history, reminders and settings are closed', !(await see('#cyLog')) && !(await see('#cyHistory')) && !(await see('#cyReminders')) && !(await see('[data-act=deleteAll]')));
  await p.click('#cyToday [data-act=goLog]'); await wait(300); check('Log how today feels: the form is open in one tap, as before', await see('#cyLog [data-sym=pain]') && await see('#cyLog [data-act=saveDay]'));
  await p.selectOption('#cyLog [data-sym=pain]', 'mild'); await p.click('#cyLog [data-act=saveDay]'); await wait(700); check('A saved day keeps the form open', await see('#cyLog'));
  await p.click('#cyLogBox > summary'); await wait(100); await p.click('#cyToday [data-act=todayOtherDay]'); await wait(300); check('"It started on another day" opens the date in one tap', await see('#cyDate'));
  await p.click('#cyLogBox > summary'); await wait(100); await p.click(`#cyCalendar [data-date="${day(-6)}"]`); await wait(300); await p.click('#cyCalDay [data-act=calEdit]'); await wait(300);
  check('Calendar: change a day opens the form on that day', await see('#cyDate') && (await p.inputValue('#cyDate')) === day(-6));
  await p.click('#cySettings > summary'); await wait(200); check('Export and delete are one tap away, as before', await see('[data-act=export]') && await see('[data-act=deleteAll]'));
  await p.click('#cyNextBox > summary'); await wait(150); check('The estimate, its limits and "Why this estimate?" are one tap away', /Yours may come earlier or later/.test(await p.innerText('#cyEstimate')));
  await p.click('#cyHistoryBox > summary'); await p.click('#cyMoreBox > summary'); await wait(150); check('Nothing was dropped', (await Promise.all(['#cyHistory', '#cyGlance', '#cyReminders', '#cyWearable', '#cyYourCycle', '#cySituation'].map(see))).every(Boolean));
  check('Nothing runs past the edge', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await p.click('#cyTodayBtn'); await wait(700); check('Period started: saved in one tap', /Day 1|ended/.test(await p.innerText('#cyToday')), await p.innerText('#cyToday'));
  check('no page errors', !errs.length, errs); console.log(`\n${ok} passed, ${bad} failed`); await b.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e.message.slice(0, 900)); process.exit(1); });
