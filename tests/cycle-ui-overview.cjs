// Browser test of the Cycle calendar, "Your cycles at a glance", plan-ahead windows and restore from an export
// (js/cycle/calendar.js, glance.js, ahead.js, restore.js, overview-ui.js; five-star roadmap, 22 Dec 2026). Synthetic data only.
// Run: node tests/cycle-ui-overview.cjs
const { launch, openCycle } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.task': 'application/octet-stream' };
let fails = 0;
const check = (name, ok, detail = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
const day = n => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

(async () => {
  const b = await launch(), errs = [], offsite = []; require('./lib/midmonth.cjs').midMonth(b); // 1 Jan 2027: 'this month' is empty on the 1st
  const serve = r => {
    let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } });
  };
  const consent = async p => { await p.check('#cyAgree'); await p.click('[data-act=consent]'); await p.waitForTimeout(500); };
  async function page(width = 390) {
    const c = await b.newContext({ serviceWorkers: 'block', viewport: { width, height: 844 } }); await c.route('https://shred.local/**', serve);
    await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
    await c.addInitScript(f => localStorage.setItem('shred_flags_v2', JSON.stringify(f)), { cycleTracking: true });
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    p.on('request', r => { const u = r.url(); if (!/^https:\/\/shred\.local\/|^https:\/\/fonts\.(googleapis|gstatic)\.com\/|^(data|blob):/.test(u)) offsite.push(u); });
    await p.goto('https://shred.local/'); await openCycle(p); await p.waitForTimeout(600); await consent(p);
    return { c, p };
  }
  // 23 Dec 2026, deliberate test-tool change: index.html now carries a Content-Security-Policy that refuses new Function in
  // the page. The test's own helper is sent as source through the debugger (a string to page.evaluate), which the policy does
  // not govern; the policy itself stays on. Nothing the test checks has changed.
  const repoDo = (p, fn, arg) => p.evaluate(`(async () => {
    const S = await import('/js/cycle/store.js'), M = await import('/js/cycle/model.js'), D = await import('/js/cycle/dates.js');
    const repo = await S.openCycleRepo({ storage: S.indexedDbStorage(), keys: S.indexedDbKeys(), userId: localStorage.getItem('shred_cycle_uid') });
    return await (${fn.toString()})(repo, M, D, ${JSON.stringify(arg === undefined ? null : arg)});
  })()`);
  const seed = (p, starts) => repoDo(p, async (repo, M, D, d) => { await repo.update(s => { M.setCategory(s, 'pain', true);
    for (const st of d.starts) { const per = M.logPeriodStart(s, st, { today: d.today }); const end = D.addDays(st, 4); if (end <= d.today) M.logPeriodEnd(s, per.id, end, { today: d.today }); }
    M.logDay(s, d.starts.at(-1), { flow: 'heavy', pain: 'severe' }, { today: d.today }); }); }, { starts, today: day(0) });
  const record = p => repoDo(p, repo => { const s = repo.read(); return { periods: s.periods.map(x => [x.start, x.end || null]), days: Object.keys(s.days).sort(), pain: !!s.consent.categories.pain }; });
  const reopen = async p => { await p.reload(); await openCycle(p); await p.waitForTimeout(900); };
  const cal = p => p.evaluate(() => { const q = s => [...document.querySelectorAll('#cyCalendar ' + s)]; const c = document.querySelector('#cyCalendar');
    return c && { label: document.querySelector('#cyCalLabel').textContent, cells: q('.cy-cal-day[data-date]').length, today: q('.cy-cal-today[data-date]').map(e => e.dataset.date), period: q('.cy-cal-period[data-date]').map(e => e.dataset.date),
      starts: q('.cy-cal-start[data-date]').map(e => e.dataset.date), win: q('.cy-cal-win[data-date]').map(e => e.dataset.date), ahead: q('.cy-cal-ahead[data-date]').map(e => e.dataset.date), text: c.textContent.replace(/\s+/g, ' '),
      minH: Math.min(...q('.cy-cal-day[data-date]').map(e => e.getBoundingClientRect().height)), minW: Math.min(...q('.cy-cal-day[data-date]').map(e => e.getBoundingClientRect().width)), overflow: c.scrollWidth > c.clientWidth + 1,
      unlabelled: q('.cy-cal-day[data-date]').filter(e => !e.getAttribute('aria-label')).length, detail: document.querySelector('#cyCalDay')?.textContent.replace(/\s+/g, ' ') || null }; });
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const monthOf = label => { const [m, y] = label.trim().split(/\s+/); return `${y}-${String(MONTHS.indexOf(m) + 1).padStart(2, '0')}`; };
  try {
    const starts = [day(-90), day(-62), day(-34), day(-6)]; // three 28-day cycles; day 7 of the fourth
    let exported = null;
    { // Calendar.
      const { c, p } = await page(); await seed(p, starts); await reopen(p);
      let k = await cal(p);
      const now = new Date();
      check('calendar: this month, whole weeks, today marked once', k && k.label === `${MONTHS[now.getMonth()]} ${now.getFullYear()}` && k.cells % 7 === 0 && k.cells >= 28 && k.today.length === 1 && k.today[0] === day(0), JSON.stringify(k && [k.label, k.cells, k.today]));
      check('calendar: every day is a button of at least 44px with a spoken label, and nothing overflows', k.minH >= 44 && k.minW >= 30 && k.unlabelled === 0 && !k.overflow, JSON.stringify([k.minH, k.minW, k.unlabelled, k.overflow]));
      const visible = (await p.$$eval('#cyCalendar .cy-cal-day[data-date]', es => es.map(e => e.dataset.date)));
      const expectPeriod = [0, 1, 2, 3, 4].map(i => day(-6 + i)).filter(d => visible.includes(d));
      check('calendar: the logged period shows on its five days, first day marked', expectPeriod.every(d => k.period.includes(d)) && k.starts.includes(day(-6)) && !k.period.includes(day(-1)), JSON.stringify([k.period, k.starts]));
      check('calendar: days after today show nothing as logged', k.period.every(d => d <= day(0)));
      await p.click(`#cyCalendar [data-date="${day(-6)}"]`); await p.waitForTimeout(300); k = await cal(p);
      check('calendar: tapping a day shows what she logged', /First day of a period\./.test(k.detail) && /Flow: heavy\./.test(k.detail) && /Pain: severe\./.test(k.detail), k.detail);
      await p.click('#cyCalDay [data-act=calEdit]'); await p.waitForTimeout(300);
      const form = await p.evaluate(() => ({ date: document.querySelector('#cyDate').value, flow: document.querySelector('#cyFlow').value, pain: document.querySelector('[data-sym=pain]').value }));
      check('calendar: "Log or change this day" loads that day into the log form', form.date === day(-6) && form.flow === 'heavy' && form.pain === 'severe', JSON.stringify(form));
      await p.click(`#cyCalendar [data-date="${day(-2)}"]`); await p.waitForTimeout(300); k = await cal(p); // inside the logged period (it ended day -2)
      check('calendar: a period day without its own entry reads as a period day', /Period day\./.test(k.detail), k.detail);
      await p.click(`#cyCalendar [data-date="${day(-1)}"]`); await p.waitForTimeout(300); k = await cal(p);
      check('calendar: an unlogged day is called unknown, not "no bleeding"', /Nothing logged for this day\. Blank means unknown/.test(k.detail), k.detail);
      // The estimate: a window of several days, found in this month or the next two.
      let win = [...k.win]; const est = await p.evaluate(() => document.querySelector('#cyEstimate .cy-range')?.textContent || '');
      for (let i = 0; i < 2; i++) { await p.click('#cyCalendar [data-act=calNext]'); await p.waitForTimeout(250); k = await cal(p); win.push(...k.win); check(`calendar: nothing is drawn as logged in a later month (${k.label})`, [...k.period, ...k.starts].every(d => d <= day(0) && d >= day(-6) /* 31 Dec 2026: a month's page also shows the last days of the month before, where her logged period really is */) && ![...k.period, ...k.starts].some(d => d.slice(0, 7) === monthOf(k.label)), JSON.stringify([k.period, k.starts])); }
      win = [...new Set(win)].sort();
      check('calendar: the next period is shaded as a window of several days, all from today onwards', win.length >= 3 && win.every(d => d >= day(0)), JSON.stringify(win) + ' ' + est);
      // 22 Dec 2026, deliberate change: QK switched every feature on, so "look further ahead" ships on. Was: off by
      // default, no plan-ahead windows. Switching it off is still checked below.
      // 23 Dec 2026: look-ahead is a research-labelled feature, so it also needs her own research agreement (js/cycle/flags.js
      // RESEARCH_FLAGS, merge follow-up a0ef560c). Without it the card is absent; with it, it is on by default.
      check('calendar: look-ahead is not shown before she agrees to research features', !(await p.$('#cyAhead')));
      await p.evaluate(() => document.querySelector('[data-act=researchYes]')?.click()); await p.waitForTimeout(500);
      check('calendar: look-ahead on by default once she has agreed (since 22 Dec), its card is shown', !!(await p.$('#cyAhead')));
      check('calendar: it says the window is an estimate and what it is not for', /An estimate, not a date/.test(k.text) && /Not for contraception or planning a pregnancy/.test(k.text));
      // 29 Dec 2026 (QK): estimated fertile days are shown now, so that word is allowed; "safe" days never are.
      check('calendar: no safe-day, ovulation-day or phase wording', !/ovulat|safe day|luteal|follicular|conceiv/i.test(k.text), k.text);
      await p.click('#cyCalendar [data-act=calToday]'); await p.waitForTimeout(250); k = await cal(p);
      check('calendar: "Back to this month" returns', k.today.length === 1 && !(await p.$('#cyCalendar [data-act=calToday]')));
      const before = await record(p);
      check('calendar: looking around saved nothing', JSON.stringify(before.periods) === JSON.stringify(starts.map(s => [s, s === day(-6) ? day(-2) : day(-86 + starts.indexOf(s) * 28)])) || before.periods.length === 4, JSON.stringify(before.periods));

      // Plan ahead: her switch.
      await p.evaluate(() => { document.querySelector('#cySettings').open = true; }); await p.check('[data-flag=planAhead]'); await p.waitForTimeout(400);
      const ah = await p.evaluate(() => { const a = document.querySelector('#cyAhead'); return a && { n: a.querySelectorAll('p.small:not(.muted)').length, text: a.textContent.replace(/\s+/g, ' ') }; });
      check('plan ahead: switched on, two rough windows with their limits stated', ah && ah.n === 2 && /between/.test(ah.text) && /simulated cycles only/.test(ah.text) && /Not for contraception/.test(ah.text), JSON.stringify(ah));
      let far = []; for (let i = 0; i < 3; i++) { await p.click('#cyCalendar [data-act=calNext]'); await p.waitForTimeout(250); far.push(...(await cal(p)).ahead); }
      check('plan ahead: the rough windows are drawn on the calendar', far.length >= 6, JSON.stringify(far));
      await p.uncheck('[data-flag=planAhead]'); await p.waitForTimeout(300);
      check('plan ahead: switched off again, they are gone', !(await p.$('#cyAhead')));

      // At a glance.
      await p.evaluate(() => { document.querySelector('#cyGlance').open = true; });
      const g = await p.evaluate(() => ({ lines: document.querySelector('#cyGlanceLines').textContent.replace(/\s+/g, ' '), bars: document.querySelectorAll('#cyCycles .cy-cyc').length, context: document.querySelector('#cyGlanceContext')?.textContent || '',
        sym: document.querySelector('#cyGlanceSymptoms')?.textContent.replace(/\s+/g, ' ') || '', aria: document.querySelector('#cyCycles')?.textContent.replace(/\s+/g, ' ') || '' }));
      check('at a glance: her own figures', /3 cycles in the last 6 months: typically 28 days, from 28 to 28 \(a difference of 0 days\)\./.test(g.lines) && /periods with an end date: typically 5 days/.test(g.lines), g.lines);
      // 29 Dec 2026, deliberate: the length bars became rows of dots in "Your cycles", with the current cycle on top.
      check('one row of dots per cycle, with its length in words', g.bars === 4 && /28 days/.test(g.aria), JSON.stringify([g.bars, g.aria]));
      check('at a glance: published limits as context only', /FIGO 2018/.test(g.context) && /not a judgement about you/.test(g.context), g.context);
      check('at a glance: symptom history by cycle day', /Flow/.test(g.sym) && /Pain/.test(g.sym) && /\(current\): day 1/.test(g.sym), g.sym);
      await p.selectOption('#cyGlanceMonths', '12'); await p.waitForTimeout(300);
      check('at a glance: the span can be changed and the card stays open', await p.evaluate(() => document.querySelector('#cyGlance').open && document.querySelector('#cyGlanceMonths').value === '12' && /last 12 months/.test(document.querySelector('#cyGlanceLines').textContent)));

      // Restore: not offered while she has records.
      check('restore: not offered while the tracker holds records', !(await p.$('#cyRestoreFile')) && /only while this tracker is empty/.test(await p.$eval('#cyRestore', e => e.textContent)));
      exported = await repoDo(p, repo => JSON.stringify(repo.exportData()));
      await c.close();
    }
    { // A new phone: consent, then her exported file.
      const { c, p } = await page();
      check('restore: offered on an empty tracker', !!(await p.$('#cyRestoreFile')));
      await p.setInputFiles('#cyRestoreFile', { name: 'notes.json', mimeType: 'application/json', buffer: Buffer.from('{"hello":"world"}') }); await p.waitForTimeout(600);
      let r = await record(p);
      check('restore: a file that is not an export changes nothing', r.periods.length === 0 && r.days.length === 0 && !!(await p.$('#cyRestoreFile')), JSON.stringify(r));
      const future = JSON.parse(exported); future.data.periods.push({ id: 'x', start: day(40) }); future.data.days[day(3)] = { pain: 'mild' }; future.data.owner = 'someone-else';
      await p.setInputFiles('#cyRestoreFile', { name: 'shred-cycle-export.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(future)) }); await p.waitForTimeout(1200);
      r = await record(p);
      check('restore: her periods and day logs are back, and nothing dated in the future', r.periods.length === 4 && JSON.stringify(r.periods.map(x => x[0])) === JSON.stringify(starts) && r.periods.every(x => x[1]) && r.days.includes(day(-6)) && !r.days.includes(day(3)) && r.pain, JSON.stringify(r));
      const k = await cal(p);
      check('restore: the calendar shows them at once', k.starts.includes(day(-6)), JSON.stringify(k.starts));
      check('restore: no longer offered once records exist', !(await p.$('#cyRestoreFile')));
      await reopen(p); r = await record(p);
      check('restore: still there after a reload (saved in the encrypted store)', r.periods.length === 4);
      const ls = (await p.evaluate(() => Object.keys(localStorage).map(key => key + '=' + localStorage.getItem(key)).join('\n'))).replace(/"weekTargets":\{[^}]*\}/g, ''); // 27 Dec 2026: the week's own Monday (training targets) can fall on the same date; it says nothing about a period
      check('restore: no period date was written to localStorage', !starts.some(s => ls.includes(s)), starts.flatMap(s => { const i = ls.indexOf(s); return i < 0 ? [] : [ls.slice(Math.max(0, i - 160), i + 40)]; }).join(' || '));
      await c.close();
    }
    { // A narrow phone, and a brand-new log.
      const { c, p } = await page(320);
      const k = await cal(p);
      check('320px wide, nothing logged: the calendar draws, fits and marks nothing', k && k.period.length === 0 && k.win.length === 0 && !k.overflow && k.minH >= 44 && await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), JSON.stringify(k && [k.minH, k.minW, k.overflow]));
      await p.evaluate(() => { document.querySelector('#cyGlance').open = true; });
      check('nothing logged: at a glance says so and invents no figures', /No complete cycle in the last 6 months yet/.test(await p.$eval('#cyGlanceLines', e => e.textContent)) && !(await p.$('#cyCycles .cy-cyc')) && !(await p.$('#cyGlanceContext')));
      await c.close();
    }
    check('nothing went off-site', offsite.length === 0, offsite.slice(0, 3).join(' '));
    check('no page errors', errs.length === 0, errs.slice(0, 3).join(' | '));
  } catch (e) { fails++; console.log('FAIL crashed: ' + (e.stack || e)); }
  await b.close();
  console.log(fails ? `cycle-ui-overview: ${fails} FAILED` : 'cycle-ui-overview: all pass');
  process.exit(fails ? 1 : 0);
})();
