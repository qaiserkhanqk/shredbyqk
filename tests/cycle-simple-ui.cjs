// The simpler Cycle page in use (27 Dec 2026, QK: "menstrual cycle as well"), as it ships: nothing pre-opened.
// One made-up woman: three logged cycles, then day 7 of the next. Checks that logging gained no tap and that the
// warnings, privacy, export and delete are where they were.
// 1 Jan 2027, changed on purpose (QK: "the page is way too long", "the inner pages of the cycle logging... simple and no
// explanations"): logging is its own page and goes back to the front when saved; the quick answers went, because the same
// answers now sit right below the date; explanations are out of view but still in the page; the next period, reminders and
// situation are under "More". Warnings, the contraception banner, consent, and export and delete one tap away are unchanged.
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
  // 29 Dec 2026, deliberate (QK chose this front): one line and two round buttons; the calendar and the strip wait in their folds.
  check('The front: the next period is a range, and two buttons', /expected \d+ \w+ to \d+ \w+/.test(await p.innerText('#cyTodayLine')) && await see('[data-act=logPeriod]') && await see('#cyToday [data-act=goLog]') && (await p.$$eval('#cyToday button', l => l.filter(e => e.offsetParent).length)) === 2);
  check('Nothing else is on the front but her numbers, the phases and the folds (1 Jan 2027, QK)', await p.evaluate(() => [...document.querySelectorAll('#cycleRoot > *')].filter(e => e.offsetHeight).every(e => e.matches('.cy-banner, #cyNumbers, #cyParts, #cyByPhase, #cyToday, details, .cy-ask, #cyCompanion, #cyDoctor'))), await p.evaluate(() => [...document.querySelectorAll('#cycleRoot > *')].filter(e => e.offsetHeight).map(e => e.id || e.className)));
  check('The log, history, reminders and settings are closed', !(await see('#cyLog')) && !(await see('#cyHistory')) && !(await see('#cyReminders')) && !(await see('[data-act=deleteAll]')));
  // 31 Dec 2026: "Symptoms" must show symptoms, and must not put the cursor in the date box (an iPhone opens its date wheel over the form).
  const sym0 = async on => { await p.evaluate(`(async () => { const S = await import('/js/cycle/store.js'), M = await import('/js/cycle/model.js'); const r = await S.openCycleRepo({ storage: S.indexedDbStorage(), keys: S.indexedDbKeys(), userId: localStorage.getItem('shred_cycle_uid') }); await r.update(s => { M.setCategory(s, 'pain', ${on}); }); })()`); await p.reload({ waitUntil: 'domcontentloaded', timeout: 60000 }); await load(); };
  await sym0(false); await p.click('#cyToday [data-act=goLog]'); await wait(700);
  check('Symptoms, none chosen yet: the choice of symptoms is on the screen, and the date box is not focused', await p.evaluate(() => { const r = document.querySelector('#cyPickFirst')?.getBoundingClientRect(); return !!r && r.top >= 0 && r.top < innerHeight / 2 && document.activeElement?.id !== 'cyDate'; }));
  await sym0(true);
  await p.click('#cyToday [data-act=goLog]'); await wait(300); check('Symptoms: the form is open in one tap, as before', await see('#cyLog [data-sym=pain]') && await see('#cyLog > [data-act=saveDay]'));
  // 29 Dec 2026: every answer is one tap; the select underneath holds it.
  const pain = '#cyLog label:has([data-sym=pain]) + .cy-picks', painIs = () => p.evaluate(() => document.querySelector('#cyLog [data-sym=pain]').value);
  check('No dropdowns to open: every question shows its answers', await p.evaluate(() => { const s = [...document.querySelectorAll('#cyLog select')]; return s.length > 2 && s.every(x => x.getBoundingClientRect().width <= 1 && x.closest('label').nextElementSibling.children.length === x.options.length - 1); }));
  await p.click(`${pain} [data-cypick=severe]`); check('One tap answers', await painIs() === 'severe' && await p.getAttribute(`${pain} [data-cypick=severe]`, 'aria-pressed') === 'true');
  await p.click(`${pain} [data-cypick=severe]`); check('The same tap again clears it to not logged', await painIs() === '' && !(await p.$(`${pain} .on`)));
  await p.click(`${pain} [data-cypick=mild]`); await p.click('#cyLog > [data-act=saveDay]'); await wait(700); check('Saved: back on the front, with the form put away', !(await see('#cyLog')) && await see('#cyToday')); await p.click('#cyToday [data-act=goLog]'); await wait(300); check('The saved answer still shows as chosen', await painIs() === 'mild' && !!(await p.$(`${pain} .on[data-cypick=mild]`)));
  check('No answer is offered twice on the short form', !(await see('#cyLikely')));
  await p.click('[data-act=logBack]'); await wait(300); check('Back: the front again, and nothing is lost', await see('#cyToday') && !(await see('#cyLog')) && await painIs() === 'mild');
  // Ticking period days. "Log period" → "Pick days".
  const store = () => p.evaluate(`(async () => { const S = await import('/js/cycle/store.js'); const r = await S.openCycleRepo({ storage: S.indexedDbStorage(), keys: S.indexedDbKeys(), userId: localStorage.getItem('shred_cycle_uid') }), s = r.read(); return { p: s.periods.map(x => [x.start, x.end]), d: JSON.stringify(s.days) }; })()`), cell = n => `#cyCalendar [data-date="${day(n)}"]`, ticked = n => p.getAttribute(cell(n), 'aria-checked');
  const before = await store();
  check('"Log period" keeps its choices closed until it is tapped', !(await see('#cyTodayBtn'))); await p.click('[data-act=logPeriod]'); check('Log period: today in one more tap, or pick days', await see('#cyTodayBtn') && await see('#cyLogChoice [data-act=tickOpen]'));
  await p.click('#cyLogChoice [data-act=tickOpen]'); await wait(300);
  check('Ticking: the saved days are ticked', await see(cell(-3)) && await ticked(-6) === 'true' && await ticked(-2) === 'true' && await ticked(-1) === 'false');
  check('Ticking: a day to come cannot be ticked', await p.evaluate(t => [...document.querySelectorAll('#cyCalendar [data-date]')].every(e => e.disabled === (e.dataset.date > t)), day(0)));
  await p.click(cell(-1)); check('A tap ticks it', await ticked(-1) === 'true'); check('…and saves nothing yet', JSON.stringify(await store()) === JSON.stringify(before));
  await p.click('#cyCalendar [data-act=calPrev]'); await wait(200); await p.click('#cyCalendar [data-act=calNext]'); await wait(200); check('Turning the month keeps the ticks', await ticked(-1) === 'true');
  await p.click('[data-act=tickCancel]'); await wait(300); check('Cancel changes nothing', JSON.stringify(await store()) === JSON.stringify(before) && await see('#cyCalendar [data-act=tickOpen]'));
  await p.click('#cyCalendar [data-act=tickOpen]'); await wait(200); await p.click(cell(-4)); await p.click('[data-act=tickSave]'); await wait(300);
  check('A gap is asked about, not decided', await see('#cyTickAsk') && JSON.stringify(await store()) === JSON.stringify(before)); await p.click('[data-act=tickBack]'); await wait(200); check('"No" goes back to the ticks', await ticked(-4) === 'false');
  await p.click(cell(-4)); await p.click(cell(-2)); await p.click('[data-act=tickSave]'); await wait(700); const after = await store();
  check('Save: that period is a day shorter, nothing else moved', after.p.at(-1)[1] === day(-3) && JSON.stringify(after.p.slice(0, -1)) === JSON.stringify(before.p.slice(0, -1)) && after.d === before.d, after);
  await p.click(`#cyCalendar [data-date="${day(-6)}"]`); await wait(300); await p.click('#cyCalDay [data-act=calEdit]'); await wait(300);
  check('Calendar: change a day opens the form on that day', await see('#cyDate') && (await p.inputValue('#cyDate')) === day(-6)); await p.click('[data-act=logBack]'); await wait(300);
  // Rows of dots, day numbers and the one-page report (QK, 29 Dec 2026).
  check('Your cycles: a row of dots each, with words for the marks', (await p.$$('#cyCycles .cy-cyc')).length >= 2 && /Period\s*Today\s*Other days/.test(await p.innerText('#cyCycles')));
  check('The calendar numbers her cycle days, never a day to come', await p.evaluate(t => { const l = [...document.querySelectorAll('#cyCalendar [data-date]')]; return l.some(e => e.querySelector('.cy-cal-nth')) && l.every(e => e.dataset.date <= t || !e.querySelector('.cy-cal-nth')); }, day(0)));
  await p.click('#cyReportBtn'); await wait(400); const lines = await p.$$eval('#cyPage > *', l => l.map(e => e.textContent)); check('Report: one tap opens a preview', lines.length > 6 && await see('#cySummary [data-act=shareSummary]') && await see('#cySummary [data-act=printSummary]'));
  await p.evaluate(() => { window.__sent = []; navigator.canShare = () => true; navigator.share = async d => { const t = new TextDecoder('latin1').decode(await d.files[0].arrayBuffer()); window.__sent.push([d.files[0].name, d.files[0].type, [...t.matchAll(/Tm \((.*?)\) Tj/g)].map(m => m[1].replace(/\\(.)/g, '$1')).join(' ')]); }; });
  await p.click('[data-act=shareSummary]'); await wait(400); const sent = await p.evaluate(() => window.__sent);
  check('Share gives the phone one PDF with exactly the previewed words', sent.length === 1 && /\.pdf$/.test(sent[0][0]) && sent[0][2].replace(/\s+/g, ' ') === lines.join(' ').replace(/\s+/g, ' '), sent);
  await p.click('[data-act=closeSummary]'); await wait(300); check('Close puts it away', !(await see('#cySummary')));
  await p.click('#cySettings > summary'); await wait(200); check('Export and delete are one tap away, as before', await see('[data-act=export]') && await see('[data-act=deleteAll]'));
  // Hide sex and pregnancy topics: wording goes, the contraception warning stays, and it can be turned back.
  await p.check('#cyHideTopics'); await wait(600); const tiles = () => p.$$eval('#cyStage [data-to]', l => l.map(e => e.dataset.to));
  check('Hide topics: the two tiles and the pregnancy form go', !(await tiles()).some(t => t === 'trying' || t === 'pregnant') && !(await p.$('#cyPregStart')));
  check('Hide topics: "not for contraception" stays', /Don't use them for contraception\./.test(await p.innerText('.cy-banner')));
  await p.uncheck('#cyHideTopics'); await wait(600); check('…and comes back', (await tiles()).includes('pregnant'));
  await p.click('#cyRest > summary'); await wait(150); await p.click('#cyNextBox > summary'); await wait(150); check('The estimate is a range, and says it can come earlier or later', /\d+ \w+ – \d+ \w+/.test(await p.innerText('#cyEstimate')) && /earlier or later/.test(await p.innerText('#cyNextBox')));
  check('The calendar says it is not for contraception, and the grid is there', /Not for contraception/.test(await p.innerText('#cyCalendar')) && await see('#cyGrid')); await p.click('#cyMoreBox > summary'); await wait(150); check('Nothing was dropped', (await Promise.all(['#cyHistory', '#cyReminders', '#cyYourCycle', '#cySituation', '#cyStage', '#cyStrip'].map(see))).every(Boolean) && await p.evaluate(() => ['#cyGlance', '#cyWearable'].every(q => document.querySelector(q))));
  await p.click('#cyLearnBox > summary'); await wait(150); check('When to see a doctor is in view there', await see('#cyLearn_doctor') && !(await see('#cyLearn_parts')));
  check('Nothing runs past the edge', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await p.click('[data-act=logPeriod]'); await p.click('#cyTodayBtn'); await wait(700); check('Period started today: Log period, then one tap', /Day 1|ended/.test(await p.innerText('#cyToday')), await p.innerText('#cyToday'));
  check('no page errors', !errs.length, errs); console.log(`\n${ok} passed, ${bad} failed`); await b.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e.message.slice(0, 900)); process.exit(1); });
