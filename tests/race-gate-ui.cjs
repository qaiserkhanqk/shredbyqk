// No new race or sprint plan in pregnancy, on the real screens (QK, 29 Dec 2026; pending clinical review). The rule and the full list
// of routes: tests/race-gate.test.mjs. Here: the ways in a member uses most. Run: node tests/race-gate-ui.cjs
// SHOTS=/some/folder saves a picture of every state (never in the repo).
process.env.SHRED_DEFAULT_FLAGS = '1'; // the short sign-up, as clients see it
const { launch } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), SHOTS = process.env.SHOTS || '';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d !== '' ? '  — ' + (typeof d === 'string' ? d : JSON.stringify(d)).slice(0, 500) : ''}`); };
const WAIT = /Race plans can wait for now\./, EASY = /Easy running is here for you\./, NEVER = /pregnan|baby|weeks? (left|to go)|until (you|after)|risk|danger/i;
(async () => {
  const b = await launch(), errs = [];
  async function page(width = 390, scheme = 'dark') {
    const c = await b.newContext({ serviceWorkers: 'block', viewport: { width, height: 844 }, colorScheme: scheme });
    await c.route('https://shred.local/**', r => { let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html'; const f = path.join(ROOT, decodeURIComponent(u)); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' } }); });
    await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
    await c.addInitScript(() => { try { localStorage.setItem('qk_openfolds', '1'); } catch {} });
    const p = await c.newPage(); p.setDefaultTimeout(20000); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    const t = async (...sel) => { for (const s of sel) { await p.click(s); await p.waitForTimeout(150); } };
    const text = s => p.evaluate(s => document.querySelector(s)?.innerText.replace(/\s+/g, ' ') || '', s);
    const S = f => p.evaluate(`(${f})(window.__shred.S)`);
    const shot = async n => { if (!SHOTS) return; fs.mkdirSync(SHOTS, { recursive: true }); await p.waitForTimeout(300); await p.screenshot({ path: path.join(SHOTS, `${n}.png`) }); };
    const fits = () => p.evaluate(() => [...document.querySelectorAll('#rsheetBody, #welcome, #hybrid')].filter(x => x.offsetParent || !x.hidden).every(x => x.scrollWidth <= x.clientWidth + 1));
    return { c, p, t, text, S, shot, fits };
  }
  const start = async ({ p, t }) => { await p.goto('https://shred.local/'); await p.waitForFunction(() => window.__shred, null, { timeout: 60000 }); await t('#obMake', '#aboutYou [data-about=gender][data-val=woman]'); await p.fill('#aboutYears', '30'); await t('#aboutNext'); };
  const health = async ({ p, t }, stage) => { await p.waitForSelector('#obHealth [data-lc=continue]'); await t(`#obHealth [data-lcp=${stage}]`, '#obHealth [data-lc=continue]'); if (await p.isVisible('#obHealth [data-lc=use]')) await t('#obHealth [data-lc=use]'); if (await p.isVisible('#obHealth [data-lc=fuSkip]')) await t('#obHealth [data-lc=fuSkip]');
    await p.waitForSelector('#obHealth [data-hpc=none]'); await t('#obHealth [data-hpc=none]'); if (await p.isVisible('#obHealth [data-hps=none]')) await t('#obHealth [data-hps=none]'); };
  const close = x => x.p.evaluate(() => { const r = document.querySelector('#rsheet'); if (!r.hidden) document.querySelector('#rsheetBack').click(); });
  const setStage = (x, stage) => x.p.evaluate(async s => { const { S } = window.__shred, L = await import('/js/lifestage.js'); L.setLifeStage(S.profile, 'health', s, Date.now() - 864e5 * 30); window.__shred.persist?.(); }, stage);
  try {
    /* ---- 1. Sign-up: HYROX is picked first, the pregnancy is said after it ---- */
    { const x = await page(390), { p, t, text, S, shot, fits } = x; await start(x);
      await t('#obAreas [data-main=sport]', '[data-fsport=hyrox]', '#obRaceNext', '[data-faddgo]', '#obDaysN [data-daysn="4"]', '#obTrainNext'); await health(x, 'pregnant');
      await p.waitForSelector('#ob3:not([hidden])'); const plan = await text('#obPlan');
      check('sign-up: the preview says Running, not HYROX, with the kind line', WAIT.test(plan) && /Running, 4 days/.test(plan) && !/HYROX/.test(plan), plan); check('sign-up: no hard run in the week shown', !/hard/i.test(await text('#obWeek')), await text('#obWeek')); check('sign-up: fits', await fits());
      await shot('1-sign-up'); await t('#obDone'); await p.waitForTimeout(900);
      const h = await S('S => ({ goal: S.hybrid?.run?.goal, race: S.hybrid?.race || null, wait: S.profile.stageRace?.closed })'); check('sign-up: easy running is what was saved, no race date', h.goal === 'general' && !h.race && h.wait === true, h);

      /* ---- 2. The Running page ---- */
      const run = async () => { await p.evaluate(() => document.querySelector('#runBtn').click()); await p.waitForSelector('#rsheet:not([hidden]) #runPicker, #rsheet:not([hidden]) #runPlanCard'); await p.waitForTimeout(300); };
      await run(); const opts = await p.$$eval('#runPlanId option', l => l.map(o => o.value));
      check('Running: only easy plans in the list', opts.join() === 'first5k,general,base', opts); check('Running: the kind line', WAIT.test(await text('#runRaceWait')) && EASY.test(await text('#runRaceWait'))); check('Running: fits', await fits());
      await p.evaluate(() => document.querySelector('#runPicker').scrollIntoView()); await shot('2-running');
      await p.evaluate(() => { const o = document.createElement('option'); o.value = 'marathon'; document.querySelector('#runPlanId').append(o); document.querySelector('#runPlanId').value = 'marathon'; document.querySelector('#runPlanStart').click(); }); await p.waitForTimeout(300);
      check('Running: a race forced through Start is not started', await S('S => !S.run?.plan && !S.run?.pendingPlan'));
      await t('#runPlanStart'); if (await p.isVisible('#runSkipFilm')) await t('#runSkipFilm'); check('Running: easy running starts', await S('S => S.run?.plan?.id') === 'general', await text('#rsheetBody')); await shot('3-easy-plan');
      check('Running: no fast strides in the easy plan', !/strides/i.test(await text('#rsheetBody')), await text('#rsheetBody')); await close(x); await p.evaluate(() => { window.__shred.S.run.plan = null; window.__shred.tab('train'); }); await p.waitForTimeout(400);

      /* ---- 3. Change goal ---- */
      await t('#flowGoal', '#fwBox [data-main=sport]', '[data-fsport=hyrox]'); const race = await text('#rsheet');
      check('Change goal: the kind line, no race choices, no date', WAIT.test(race) && !(await p.$('#fwBox [data-fdate], #fwBox [data-fdiv], #fwBox [data-frun]')) && !/HYROX/.test(race), race); await shot('4-change-goal');
      await t('[data-fnext]', '[data-fdays="4"]', '[data-fnext]'); const rev = await text('#rsheet'); check('Change goal: the review offers Running with easy runs only', /Switch to Running/.test(rev) && !/hard/i.test(rev), rev); await shot('5-review');
      await t('[data-fyes]'); check('Change goal: saved as easy running', await S('S => S.hybrid.run.goal') === 'general');

      /* ---- 4. Train for your sport, and the programme list ---- */
      for (const sport of ['marathon', 'hyrox']) { await p.evaluate(() => document.querySelector('#athleteBtn').click()); await t(`#rsheetBody [data-sport=${sport}]`); const s = await text('#rsheet');
        check(`Train for your sport, ${sport}: waits, and offers easy running`, WAIT.test(s) && await p.isVisible('#raceEasy') && !NEVER.test(s), s); if (sport === 'marathon') await shot('6-sport'); }
      await t('#raceEasy'); check('Easy running opens the running set-up', WAIT.test(await text('#fwBox')) && await p.isVisible('[data-fnext]')); await close(x);

      /* ---- 5. The hybrid week ---- */
      await p.evaluate(() => window.__shred.tab('hybrid')); await p.waitForSelector('#hyEdit'); await t('#hyEdit'); const g = await p.$$eval('#hyRunGoal option', l => l.map(o => o.value)); check('Hybrid week: only easy running as the goal', g.join() === 'general', g); check('Hybrid week: the kind line', WAIT.test(await text('#hyRaceWait'))); await shot('7-hybrid');
      await t('#hySave'); check('Hybrid week: saved as easy running', await S('S => S.hybrid.run.goal') === 'general');
      await x.c.close(); }

    /* ---- 6. A plan she already has stays; the day it ends nothing reopens; a small phone in light mode ---- */
    { const x = await page(320, 'light'), { p, t, text, S, shot, fits } = x; await start(x);
      await t('#obAreas [data-main=sport]', '[data-fsport=running]', '[data-frun=k10]', '#obRaceNext', '[data-faddgo]', '#obDaysN [data-daysn="4"]', '#obTrainNext'); await health(x, 'none'); await p.waitForSelector('#ob3:not([hidden])');
      check('not pregnant: sign-up keeps the 10K and says nothing about waiting', !WAIT.test(await text('#obPlan'))); await t('#obDone'); await p.waitForTimeout(900); check('not pregnant: the 10K is saved', await S('S => S.hybrid.run.goal') === 'k10');
      await p.evaluate(() => { const S = window.__shred.S; S.run = { test: null, done: {}, log: [], plan: { id: 'half', days: 4, startedAt: Date.now() - 3 * 864e5, weeklyKm: 24, longestKm: 10 } }; document.querySelector('#runBtn').click(); }); await p.waitForSelector('#runPlanCard'); check('not pregnant: the half has hard runs', (await p.$$('#runPlanCard [data-rk=fast], #runPlanCard [data-rk=steady]')).length > 0);
      const light = await p.evaluate(async () => { // a lighter day she chose herself, on a day with a hard run
        const S = window.__shred.S, R = await import('/js/running.js'), D = 864e5, keep = S.run.plan, wd = new Date().getDay(), t = new Date(), iso = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`, label = () => /run: (.*?), (planned|rest day|trained)/.exec(document.querySelector('#trainCal [data-tcal="0"]').getAttribute('aria-label'))?.[1], wait = () => new Promise(r => setTimeout(r, 900));
        let hard = null; for (let b = 0; b < 7 && !hard; b++) for (let k = 0; k < 7 && !hard; k++) { S.run.plan = { ...keep, startedAt: Date.now() - (14 + b) * D, weekdays: [0, 2, 4, 5].map(i => (wd + i + k) % 7) }; hard = R.runningDay(S, Date.now()).find(i => i.band === 'interval' || i.band === 'threshold') || null; /* 1 Jan 2027: the plan puts intervals early in the week, so Friday to Sunday use the other hard run */ }
        document.querySelector('#rsheetBack').click(); window.__shred.tab('train'); await wait(); const before = label();
        const F = await import('/js/cycle/flags.js'), was = F.readFlags(); F.setFlag('cycleTracking', true); F.setFlag('energyTraining', true); localStorage.setItem('shred_energy_lighter', iso); window.__shred.tab('today'); await wait(); window.__shred.tab('train'); await wait(); const after = label(); document.querySelector('#runBtn').click(); await wait(); const page = document.querySelector('#runToday').textContent;
        localStorage.removeItem('shred_energy_lighter'); F.setFlag('cycleTracking', !!was.cycleTracking); F.setFlag('energyTraining', !!was.energyTraining); S.run.plan = keep; return { hard: hard?.title, before, after, page }; });
      check('a lighter day she chose: the calendar gives the same easy run as the Running page', !!light.hard && light.before === light.hard && light.after !== light.hard && light.page.includes(light.after), light);
      await setStage(x, { pregnant: true }); await p.evaluate(() => document.querySelector('#runBtn').click()); await p.waitForTimeout(400);
      // 30 Dec 2026: today and later only, in every week. A run on a day already gone stays as it was planned, so this used to fail once the week's hard run was in the past.
      const hardAhead = await p.evaluate(async () => { const R = await import('/js/running.js'), S = window.__shred.S, d = new Date(), today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, hard = [], past = []; let seen = 0;
        for (let w = 1; w <= 12; w++) { const day = Object.fromEntries(R.runningWeek(S, w).days.flatMap(x => x.items.map(i => [i.key, x.key]))); document.querySelector(`#runPlanBars [data-runweek="${w}"]`).click(); await new Promise(r => setTimeout(r, 60));
          for (const el of document.querySelectorAll('#runPlanCard .run-sess[data-key]')) { const h = !!el.querySelector('[data-rk=fast], [data-rk=interval], [data-rk=threshold], [data-rk=steady], [data-rk=strides]'); if (day[el.dataset.key] < today) { if (h) past.push(day[el.dataset.key]); continue; } seen++; if (h) hard.push([day[el.dataset.key], el.querySelector('b').textContent]); } }
        document.querySelector('#runPlanBars [data-runweek="1"]').click(); return { seen, hard, past }; });
      check('pregnant: her half plan is still there, and its runs are easy', await S('S => S.run.plan.id') === 'half' && !hardAhead.hard.length && hardAhead.seen > 0, hardAhead); check('320 px: fits', await fits()); await shot('8-her-plan-320');
      const same = () => p.evaluate(async () => { // the calendar strips against the Running page, day by day
        const S = window.__shred.S, ui = {}, wd = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], bad = []; let n = 0;
        for (const w of [1, 2, 3]) { document.querySelector(`#runPlanBars [data-runweek="${w}"]`).click(); await new Promise(r => setTimeout(r, 150)); for (const d of document.querySelectorAll('#runPlanCard .run-day')) { const b = d.querySelector('.run-sess[data-key] b'); if (b) ui[d.querySelector('.eyebrow').textContent.replace(/ ·.*/, '').trim()] = b.textContent.replace(/today only/, '').trim(); } }
        document.querySelector('#rsheetBack').click(); window.__shred.tab('train'); await new Promise(r => setTimeout(r, 900)); window.__shred.tab('today'); await new Promise(r => setTimeout(r, 900));
        for (const el of document.querySelectorAll('#trainCal [data-tcal], #homeCal [data-homecal]')) { const l = el.getAttribute('aria-label'), at = el.dataset.homecal ? new Date(el.dataset.homecal + 'T12:00') : new Date(Date.now() + el.dataset.tcal * 864e5); if (at < new Date(new Date().toDateString())) continue; const run = /run: (.*?), (planned|rest day|trained)/.exec(l)?.[1] || '', want = ui[`${wd[at.getDay()]} ${at.getDate()}`] || ''; if (run) n++; if (run !== want && (run || el.dataset.homecal)) bad.push([l, want]); }
        return { n, bad, ui }; });
      const s1 = await same(); check('pregnant: the calendar on Training and Home names the same easy runs as the Running page', s1.n > 0 && !s1.bad.length && !/run: [^"]*(hard|interval|threshold|steady|strides)/i.test(JSON.stringify(s1)), s1);
      const hy = await p.evaluate(async () => { // the hybrid week: Home's card names today's run as the week does
        const S = window.__shred.S, m = await import('/js/hybrid-ui.js'), keep = S.hybrid; S.hybrid = { ...keep, run: { ...keep.run, goal: 'k10', days: 4, level: 'returning' } }; const bad = [], t = (new Date().getDay() + 6) % 7;
        for (let b = 0; b < 21; b++) { S.hybrid.startedAt = Date.now() - b * 864e5; const d = m.currentWeek().w.days[t]; if (m.homeToday().title !== (d.items.map(i => i.title).join(' + ') || 'Rest day') || d.items.some(i => i.kind === 'run' && i.hard)) bad.push([b, m.homeToday().title]); } S.hybrid = keep; return bad; });
      check('pregnant, hybrid week: Home and the week name the same easy run, whatever day the week began', !hy.length, hy);
      await p.evaluate(() => document.querySelector('#runBtn').click()); await p.waitForTimeout(400);
      check('kept easy: no race time and no "today only" on a rule that lasts longer', !(await p.$('#runEstimate')) && !/today only|Interval|Strides/i.test((await text('#runPlanCard')).replace(await text('#runPlanCard .run-key'), '')), await text('#runPlanCard'));
      await p.evaluate(() => { window.__shred.S.run.plan = null; document.querySelector('#runBtn').click(); }); await p.waitForTimeout(400); check('320 px: the kind line', WAIT.test(await text('#runRaceWait'))); await p.evaluate(() => document.querySelector('#runPicker').scrollIntoView()); await shot('9-running-320-light');
      await t('#runPlanStart'); if (await p.isVisible('#runSkipFilm')) await t('#runSkipFilm'); // a save, so the pause is kept
      await setStage(x, { pregnant: false }); await p.evaluate(() => { window.__shred.S.run.plan = null; document.querySelector('#runBtn').click(); }); await p.waitForTimeout(400);
      check('the day it ends: race plans stay closed', (await p.$$eval('#runPlanId option', l => l.map(o => o.value))).join() === 'first5k,general,base');
      await x.c.close(); }
    check('no page errors', !errs.length, errs.join(' | '));
  } catch (e) { fails++; console.log('FAIL crashed: ' + e.message.split('\n').slice(0, 6).join(' ')); }
  finally { await b.close(); }
  console.log(fails ? `race-gate-ui: ${fails} failing` : 'race-gate-ui: all pass'); process.exit(fails ? 1 : 0);
})();
