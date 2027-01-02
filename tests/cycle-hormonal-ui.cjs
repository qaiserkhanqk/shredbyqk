// The top of Cycle in use (1 Jan 2027): three numbers, the phase strip, her numbers by phase, in every state, at 375 and
// 320 wide, as it ships. Made-up women only. SHOTS=<folder> also saves a picture of each.
// 1 Jan 2027, changed on purpose (QK: "the page is way too long"): members now get the short page. The ring leads, and her
// three numbers and "by phase" are one tap away under "My numbers". So this opens that row before looking at them, checks
// the ring comes first instead of the numbers, and adds: the ring shows exactly when the phases are estimated, and the
// "not contraception" banner is in view in every state. Nothing about safety was taken out.
const { launch, fixClock } = require('./browser.cjs'), { serve, eightWeeks, WHEN, DAY } = require('../tools/simplify/lib.cjs');
let ok = 0, bad = 0; const check = (n, v, d) => { v ? ok++ : bad++; console.log(`${v ? 'ok  ' : 'FAIL'} ${n}${v || d === undefined ? '' : `  → ${JSON.stringify(d)}`}`); };
const day = n => new Date(+new Date(WHEN) + n * DAY).toLocaleDateString('en-CA', { timeZone: 'Asia/Dubai' });
const REG = [-109, -81, -53, -25], NAT = { contraception: 'no', affects: ['none'] };
// Allowed, word for word: the two ways the app says what this is not, and a condition she says a doctor diagnosed (js/cycle/status.js diagnosisClaim).
const SAID = /(not|isn['’]t) a diagnosis|never diagnoses|\(diagnosed\)/gi;
const STATES = {
  few: { starts: [-33, -5], setup: NAT, want: { nums: true, strip: false, by: false } },
  regular: { starts: REG, setup: NAT, want: { nums: true, strip: true, by: true } },
  // day 13 of 28, inside her likely fertile days: a High day. Day 9 sits between two parts, where today gets no label at all.
  highday: { starts: [-96, -68, -40, -12], setup: NAT, want: { nums: true, strip: true, by: true } },
  checkin: { starts: [-96, -68, -40, -12], setup: NAT, ready: { sleep: 'ok', sore: 'very', energy: 'ok' }, want: { nums: true, strip: true, by: true, stop: /Today: you are sore/ } },
  outside: { starts: [-140, -98, -56, -14], setup: NAT, want: { nums: true, strip: true, by: true, out: true } },
  contraception: { starts: REG, setup: { contraception: 'pill', affects: ['none'] }, want: { nums: false, strip: false, by: false } },
  pregnant: { starts: REG, setup: { contraception: 'no', affects: ['pregnant'] }, due: 140, want: { nums: false, strip: false, by: false } },
  perimenopause: { starts: REG, setup: { contraception: 'no', affects: ['perimenopause'] }, want: { nums: true, strip: false, by: false, noMark: true } },
};
(async () => {
  const b = await launch(), errs = [], base = await eightWeeks();
  for (const [name, st] of Object.entries(STATES)) {
    const c = await b.newContext({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 2, serviceWorkers: 'block', timezoneId: 'Asia/Dubai', reducedMotion: 'reduce' }); await fixClock(c); await serve(c, 'work');
    await c.addInitScript(() => { try { localStorage.setItem('shred_launch_flags_v1', '{}'); for (const k of ['qk_meopen', 'qk_openfolds', 'qk_unfold']) localStorage.setItem(k, '0'); } catch {} });
    const p = await c.newPage(); p.setDefaultTimeout(60000); p.on('pageerror', e => errs.push(`${name}: ${e.message}`)); p.on('dialog', d => d.accept());
    const load = async () => { await p.waitForFunction(() => window.__shred, null, { timeout: 90000 }); await p.evaluate(() => window.__shred.tab('cycle')); await p.waitForTimeout(1500); };
    await p.goto('https://shred.local/', { waitUntil: 'domcontentloaded', timeout: 90000 }); await p.waitForSelector('#welcome', { state: 'visible' });
    const s = structuredClone(base), starts = st.starts, late = k => { const x = starts.filter(a => a <= k).at(-1); return x != null && k - x >= (name === 'outside' ? 29 : 15); }, wob = k => ((k * 7) % 5 + 5) % 5 - 2;
    const days = Array.from({ length: 118 }, (_, i) => i - 117), map = f => Object.fromEntries(days.map(k => [day(k), { value: f(k), source: 'watch', sourceName: 'Watch', n: 1 }]));
    s.health = { ...(s.health || {}), data: { nights: Object.fromEntries(days.map(k => [day(k), { asleepMin: 425 + wob(k) * 6 - (late(k) ? 12 : 0), start: 0, end: 1, source: 'watch', sourceName: 'Watch' }])), daily: { resting_hr: map(k => 60 + (late(k) ? 4 : 0) + wob(k) / 2), vo2max: {} }, nightly: { hrv_sdnn: map(k => 58 - (late(k) ? 8 : 0) + wob(k)) } } };
    s.food = { ...(s.food || {}), log: [] }; // the sample member logs too little food, which rightly reads "Today: low energy" in place of the day's label; this file is about the label
    s.readiness = (s.readiness || []).filter(x => new Date(x.at).toLocaleDateString('en-CA', { timeZone: 'Asia/Dubai' }) !== day(0)); // nor the sample's own low check-in today
    if (st.ready) s.readiness = [...(s.readiness || []), { at: +new Date(WHEN) - 3 * 36e5, ...st.ready }]; // this morning's check-in
    await p.evaluate(x => localStorage.setItem('shred_qk_v1', x), JSON.stringify(s)); await p.reload({ waitUntil: 'domcontentloaded', timeout: 90000 }); await load();
    if (await p.isVisible('[data-cyexplore]')) { await p.click('[data-cyexplore]'); await p.waitForTimeout(600); }
    await p.check('#cyAgree'); await p.click('[data-act=consent]'); await p.waitForTimeout(900);
    await p.evaluate(`(async () => { const S = await import('/js/cycle/store.js'), M = await import('/js/cycle/model.js'), D = await import('/js/cycle/dates.js'), CS = await import('/js/cycle/status.js'), PG = await import('/js/cycle/pregnancy.js');
      const repo = await S.openCycleRepo({ storage: S.indexedDbStorage(), keys: S.indexedDbKeys(), userId: localStorage.getItem('shred_cycle_uid') }), today = ${JSON.stringify(day(0))};
      await repo.update(s => { CS.applySetup(s, ${JSON.stringify(st.setup)}, M.setSituation, { at: ${JSON.stringify(day(-200) + 'T08:00:00.000Z')} }); M.setPlanPermission(s, false);
        for (const d of ${JSON.stringify(starts.map(day))}) { const per = M.logPeriodStart(s, d, { today }); M.logPeriodEnd(s, per.id, D.addDays(d, 4), { today }); }
        ${st.due ? `PG.startPregnancy(s, { dueDate: ${JSON.stringify(day(st.due))}, today });` : ''} }); })()`);
    await p.reload({ waitUntil: 'domcontentloaded', timeout: 90000 }); await load();
    for (const width of [375, 320]) {
      await p.setViewportSize({ width, height: 812 }); await p.waitForTimeout(400);
      const closed = await p.evaluate(() => { const b = document.querySelector('#cyNumBox'), shut = !b || !b.open; if (b) b.open = true; return shut; }); await p.waitForTimeout(200);
      const r = await p.evaluate(() => { const q = x => document.querySelector('#cycleRoot ' + x), vis = x => !!q(x)?.offsetHeight, top = x => q(x)?.getBoundingClientRect().top ?? null;
        const spill = [...document.querySelectorAll('#cyToday *, #cyNumbers *, #cyParts *, #cyByPhase *')].filter(e => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline').map(e => e.className || e.tagName);
        return { nums: vis('#cyNumbers'), strip: vis('#cyParts'), by: vis('#cyByPhase'), parts: q('#cyParts')?.innerText || '', heart: !!q('#cyPregHeart'), train: vis('#cyTraining'), trainText: q('#cyTraining')?.innerText || '', marks: [...document.querySelectorAll('.cy-num')].map(e => e.dataset.mark || null), text: q('')?.innerText || document.querySelector('#cycleRoot').innerText, ring: vis('.cy-dial'), banner: vis('.cy-banner'), order: top('.cy-dial') < Math.min(...['#cyParts', '.cy-banner', '#cyNumbers'].map(x => top(x) ?? Infinity)), spill, wide: document.documentElement.scrollWidth > innerWidth, usual: vis('#cyUsualNow') }; });
      const w = st.want, at = `${name} ${width}`;
      check(`${at}: numbers, strip and by-phase show only where they should`, r.nums === w.nums && r.strip === w.strip && r.by === w.by, [r.nums, r.strip, r.by]);
      check(`${at}: nothing spills or scrolls sideways`, !r.spill.length && !r.wide, r.spill);
      check(`${at}: the pregnancy heart chart is off`, !r.heart);
      check(`${at}: the ring shows only when the phases are estimated`, r.ring === w.strip, r.ring);
      if (w.strip) check(`${at}: the ring comes first`, r.order);
      check(`${at}: the not-contraception banner is in view`, r.banner);
      if (width === 375) check(`${at}: "My numbers" starts closed`, closed);
      check(`${at}: the training guide shows only with the phases`, r.train === w.strip && (!w.strip || /Low|High/.test(r.trainText)), r.trainText);
      if (w.stop) check(`${at}: the check-in is shown, not High, and nothing is offered`, w.stop.test(r.parts) && !/Make today lighter/.test(r.parts), r.parts);
      if (w.out) check(`${at}: outside is marked`, r.marks.includes('out'), r.marks);
      if (w.noMark) check(`${at}: no mark where the limits do not apply`, r.marks.every(m => m === null), r.marks);
      check(`${at}: no banned word or high/low training advice`, !/accurate|validated|diagnos|\bcure\b|unlock|elevate|revolutionis|game-changer|train (harder|easier)/i.test(r.text.replace(SAID, '') ), r.text.replace(SAID, '').match(/.{0,80}(accurate|validated|diagnos|\bcure\b|train (harder|easier)).{0,40}/i)?.[0]);
      if (width === 375) console.log(`     ${name}: "usual for you" line ${r.usual ? 'shown' : 'not shown'}; today: ${r.parts.match(/Today: [^\n]*|High|Low/g)?.join(' | ') || 'no strip'}`);
      if (process.env.SHOTS) { await p.evaluate(() => scrollTo(0, 0)); await p.screenshot({ path: `${process.env.SHOTS}/${name}-${width}.png`, fullPage: true }); }
    }
    if (name === 'regular') { // a Low day: one tap makes today lighter, and Undo puts it back. Nothing else may change.
      await p.setViewportSize({ width: 375, height: 812 }); await p.waitForTimeout(400);
      const btn = a => `#cyParts [data-energy=${a}]`, date = () => p.evaluate(() => localStorage.getItem('shred_energy_lighter')), plan = () => p.evaluate(() => { const s = JSON.parse(localStorage.getItem('shred_qk_v1')); return JSON.stringify([s.profile, s.weights, s.sessions]); });
      const shot = async n => { if (process.env.SHOTS) await (await p.$('#cyParts')).screenshot({ path: `${process.env.SHOTS}/lighter-${n}.png` }); }, was = await plan();
      check('Low day: the offer is there', await p.isVisible(btn('lighter'))); await shot('1-offer');
      await p.click(btn('lighter')); await p.waitForTimeout(1500); check('One tap: today is lighter, with Undo', !!(await date()) && await p.isVisible(btn('undo')) && !(await p.isVisible(btn('lighter')))); await shot('2-chosen');
      await p.click(btn('undo')); await p.waitForTimeout(1500); check('Undo: the offer is back and nothing is kept', !(await date()) && await p.isVisible(btn('lighter'))); await shot('3-undone');
      check('The profile, weights and sessions did not change', (await plan()) === was);
    }
    await c.close();
  }
  check('No page errors', !errs.length, errs); console.log(`cycle-hormonal-ui: ${ok} passed, ${bad} failed`); await b.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
