// Optimise pass 2026-12-10 in the real app: Start at the top of the workout sheet, one readiness answer, the warm-up as
// the first card of the workout list, no notification ask mid-workout, morning HRV on Home, sport and season changed
// from Training, Peace and Brain the same on Home and Mind, "programme" spelling, training days from the programme.
// Run: NODE_PATH=... node tests/optimise-ui.cjs
const path = require('path'), fs = require('fs');
const { launch, finishSignUp, fixClock, until } = require('./browser.cjs');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
let fails = 0; const check = (n, ok, got) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${ok ? '' : `  — ${String(got ?? '').slice(0, 300)}`}`); if (!ok) fails++; };
(async () => {
  const b = await launch(), c = await b.newContext({ viewport: { width: 400, height: 860 }, serviceWorkers: 'block' });
  await fixClock(c); // 18 Dec 2026 (brief §8): same moment every run; SHRED_TEST_DATE picks another weekday
  await c.route('https://shred.local/**', r => {
    let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html';
    const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } });
  });
  await c.route(/supabase\.co|fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, body: '' }));
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  const state = () => p.evaluate(() => JSON.parse(localStorage.getItem('shred_qk_v1')));
  try {
    await p.goto('https://shred.local/'); await p.waitForSelector('#welcome', { state: 'visible', timeout: 20000 }).catch(() => {});
    for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p); await p.waitForTimeout(400); }
    await p.waitForFunction(() => localStorage.getItem('shred_qk_v1'), null, { timeout: 20000 });
    // A lifting programme, an old start-sheet check-in list (to be moved) and an old Combine jump (to be merged).
    await p.evaluate(() => {
      const S = JSON.parse(localStorage.getItem('shred_qk_v1')), t = Date.now() - 5 * 864e5;
      S.program = { id: 'massMonster', start: t, blockStart: t, block: 1, log: [], days: 4 };
      S.plan = { ...(S.plan || {}), days: [1, 3, 5, 6] };
      S.prefs = { ...(S.prefs || {}), logMode: 'quick' }; S.prog = { ...(S.prog || {}) }; delete S.prog.skipDrills;
      S.readiness = (S.readiness || []).filter(r => new Date(r.at).toDateString() !== new Date().toDateString());
      S.checkinLog = [{ at: t, sleep: 'bad', sore: 'yes', energy: 'low', level: 'rest' }];
      S.jumps = [{ at: t - 864e5, cm: 39.5 }];
      S.combine = { sport: null, role: null, sex: null, age: '', massKg: '', ready: false, results: {}, history: { cmj: [{ at: t, v: 41 }] }, checks: {} };
      localStorage.setItem('shred_qk_v1', JSON.stringify(S));
    });
    await p.reload(); await until(p, () => !!window.__shred && !!document.querySelector('#readyHrv')); // ready, not a fixed sleep (18 Dec 2026)
    let S = await state();
    check('old start-sheet check-ins moved into the one readiness list', !('checkinLog' in S) && S.readiness.some(r => r.level === 'rest' && r.from === 'workout'));
    check('old Combine jump merged into the one jump list', S.jumps.length === 2 && S.jumps.some(j => j.cm === 41));

    // Morning HRV on Home.
    await p.click('[data-tab="today"]').catch(() => {}); await until(p, () => document.querySelector('#today')?.classList.contains('on'));
    // 18 Dec 2026 (brief §8): the page's hour, not this machine's (the page clock is fixed by fixClock).
    const h = await p.evaluate(() => new Date().getHours()), morning = h >= 4 && h < 12;
    check(`HRV button on Home is ${morning ? 'shown (morning)' : 'hidden (not morning)'}`, (await p.isVisible('#readyHrv')) === morning);
    check('HRV button says what it does', /Measure HRV · 1 min/.test(await p.textContent('#readyHrv')));

    // Start sheet: Start first, no tick box, the same one readiness question.
    await p.evaluate(() => window.__shred.openOverview()); await until(p, () => !!document.querySelector('#rsheetBody #planStart') && !!document.querySelector('#ovReady [data-ovfeel]'));
    // 28 Dec 2026 (QK: "keep Start workout fixed at the bottom"), changed on purpose: Start is in reach the moment the sheet opens, wherever the list is scrolled.
    await p.waitForTimeout(700); // the sheet slides up first
    const reach = await p.evaluate(() => [0, 99999].map(y => { document.querySelector('#rsheet .sheet').scrollTop = y; const r = document.querySelector('#rsheetBody #planStart').getBoundingClientRect(), e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return r.bottom <= innerHeight && !!e?.closest('#planStart'); }));
    check('Start is in reach at the top and at the end of the sheet', reach.every(Boolean), JSON.stringify(reach));
    check('quick mode: no "Warm up first" tick in the sheet', !(await p.$('#ovWarm')));
    check('Log it and Rate effort fold away; the camera line stays one tap', !!(await p.$('#ovOther [data-ovlog="log"]')) && !(await p.isVisible('#ovOther [data-ovlog="log"]')) && await p.isVisible('#rsheet [data-ovcam]'));
    check('the sheet asks the same Great / OK / Rough question as Home', (await p.$$('#ovReady [data-ovfeel]')).length === 3 && !(await p.$('#ovReady [data-rq]')));
    await p.click('#ovReady [data-ovfeel="ok"]'); await until(p, () => (JSON.parse(localStorage.getItem('shred_qk_v1')).readiness || []).some(r => new Date(r.at).toDateString() === new Date().toDateString())).catch(() => {}); // the check below reports it
    S = await state();
    const pageToday = await p.evaluate(() => new Date().toDateString()); // the page's day (18 Dec 2026, brief §8)
    const todays = S.readiness.filter(r => new Date(r.at).toDateString() === pageToday);
    check('the answer is saved once, in the one readiness list', todays.length === 1 && todays[0].feel === 'ok' && !('checkinLog' in S), JSON.stringify(todays));
    check('the sheet then shows today\'s answer with Change', /Today: OK/.test(await p.textContent('#ovReady')) && !!(await p.$('#ovReady [data-ovfeelchange]')));
    await p.click('[data-tab="today"]').catch(() => {}); await p.evaluate(() => document.querySelector('#rsheetBack').click()); await p.waitForTimeout(300);
    check('Home shows the same answer', await p.isVisible('#readyResult'));

    // Start → the workout list, warm-up as its first card, no warm-up class in between.
    await p.evaluate(() => window.__shred.openOverview()); await p.waitForTimeout(400);
    await p.evaluate(() => document.querySelector('#planStart').click()); await p.waitForTimeout(1200);
    check('Start goes straight to the workout list', await p.isVisible('#workout'));
    check('the warm-up is the first card in the list', await p.$eval('#wlList > :first-child', el => el.id === 'wlWarmCard').catch(() => false));
    await p.click('#wlWarmCard [data-wlwu="skip"]'); await p.waitForTimeout(300);
    check('Skip folds the warm-up to one line, with Do it now', /Warm-up skipped/.test(await p.textContent('#wlWarmCard')) && !!(await p.$('#wlWarmCard [data-wlwu="start"]')));

    // No notification permission ask when the first rest starts.
    await p.evaluate(() => { window.__asked = 0; window.Capacitor = { isNativePlatform: () => true, Plugins: { LocalNotifications: { checkPermissions: async () => ({ display: 'prompt' }), requestPermissions: async () => { window.__asked++; return { display: 'granted' }; }, cancel: async () => {}, schedule: async () => {} } } }; });
    await p.click('#wlList .wl-row[data-wln="1"] [data-wltick]'); await p.waitForTimeout(600);
    check('first set: rest starts, no "allow notifications?" ask', await p.isVisible('#wlRest') && (await p.evaluate(() => window.__asked)) === 0);

    // Programme spelling.
    await p.click('[data-tab="train"]'); await p.waitForTimeout(300);
    // 15 Dec 2026 (launch brief §04): the Training title is now the selected date; "programme" stays on the programme parts.
    // 28 Dec 2026: since 27 Dec the programme card shows "Week 1 of 4", the name and a bar; the word is in the card's spoken name.
    check('"programme" on Training', /^Your programme: \S/.test(await p.getAttribute('#progLine', 'aria-label')) && (await p.innerText('#heroName')).trim() !== '' && !/\bprogram\b/i.test(await p.textContent('#progHero')) && /programme/.test(await p.textContent('#pickEyebrow')) && /programme/.test(await p.textContent('#buildNew')));

    // Training days: read-only from the programme in Nutrition.
    await p.evaluate(() => { const S = window.__shred.S; S.profile.trainDays = 2; });
    await p.click('[data-tab="food"]').catch(() => {}); await p.waitForTimeout(500);
    await p.evaluate(() => document.querySelectorAll('#food details').forEach(d => d.open = true)); await p.waitForTimeout(200);
    const from = await p.textContent('#tTrainFrom').catch(() => '');
    check('Nutrition shows training days from the programme, with a link to change them', /4/.test(from) && /from your programme/.test(from) && !!(await p.$('#tTrainGo')), from);
    check('the old editable box is hidden', await p.$eval('#tTrainField', el => el.hidden).catch(() => null) === true);

    // Athlete: sport, position and season from Training.
    await p.evaluate(() => { const S = window.__shred.S; S.athlete = { sport: 'cricket', role: 'fastSide', phase: 'in' }; });
    const ath = await p.evaluate(() => { const S = window.__shred.S; return S.athlete; });
    await p.evaluate(() => { const S = window.__shred.S; S.program = { id: 'ath-cricket-' + (S.athlete.role) + '-in', start: Date.now(), blockStart: Date.now(), block: 1, log: [] }; localStorage.setItem('shred_qk_v1', JSON.stringify(S)); });
    await p.reload(); await p.waitForTimeout(1500);
    await p.click('[data-tab="train"]'); await p.waitForTimeout(500);
    const roleOk = await p.evaluate(() => !!document.querySelector('#athSportLine'));
    check('Training has a Sport and position line', roleOk && await p.isVisible('#athSportLine'), JSON.stringify(ath));
    await p.click('#athSportLine'); await p.waitForTimeout(300);
    check('it opens the sport picker', (await p.$$('#rsheetBody [data-sport]')).length > 3);
    await p.evaluate(() => document.querySelector('#rsheetBack').click()); await p.waitForTimeout(200);

    check('season and level line under the programme, one tap to change', await p.isVisible('#athSeasonLine') && /In-season/.test(await p.textContent('#athSeasonLine')));
    await p.click('#athSeasonLine'); await p.waitForTimeout(300);
    check('it opens season and level choices', (await p.$$('#rsheetBody [data-athphase]')).length >= 3);
    await p.evaluate(() => document.querySelector('#rsheetBack').click()); await p.waitForTimeout(200);

    // Combine set-up re-uses sign-up answers: straight to the tests.
    await p.evaluate(() => { const S = window.__shred.S; Object.assign(S.profile, { gender: 'man', age: 24, weightKg: 75 }); S.combine = { ready: false, results: {}, history: {}, checks: {} }; });
    await p.evaluate(() => document.querySelector('[data-go="combine"]')?.click()); await p.waitForTimeout(800);
    S = await state();
    check('Combine skips set-up when sport, position, sex, age and weight are known', S.combine?.ready === true && S.combine.sport === 'cricket' && S.combine.sex === 'm' && !!(await p.$('#combineRoot [data-cact="edit"]')), JSON.stringify(S.combine));
    check('Combine shows the merged jump', S.combine.results?.cmj?.value > 0);

    // Peace and Brain behave the same on Home and Mind.
    const go = await p.evaluate(() => ({ homePeace: document.querySelector('#today .quick [data-go^="calm"]')?.dataset.go, mindPeace: document.querySelector('#brain .mind-quick [data-go^="calm"]')?.dataset.go, homeBrain: document.querySelector('#today .quick [data-go="brain"]')?.dataset.scrollto, mindBrain: document.querySelector('#brain .mind-quick [data-scrollto]')?.dataset.scrollto }));
    check('Peace does the same on Home and Mind', go.homePeace && go.homePeace === go.mindPeace, JSON.stringify(go));
    // 15 Dec 2026 (launch brief §06): Mind's own way in is now its "Brain Optimisation" choice, not a scroll button; Home's shortcut opens that same choice.
    check('Brain goes to the same place on Home and Mind', go.homeBrain === '#brainMain .next-brain' && await p.evaluate(() => document.querySelector('#today .quick [data-go="brain"]')?.dataset.mindview === 'brain' && !!document.querySelector('#brain .mind-seg [data-mindview="brain"]')), JSON.stringify(go));
    check('no page errors', !errs.length, errs.join(' | '));
  } catch (e) { check('suite ran', false, e.stack); }
  await b.close();
  console.log(fails ? `\n${fails} FAILED` : '\nALL PASS'); process.exit(fails ? 1 : 0);
})();
