// UX sweep, December 2026 (docs/ux-sweep-2026-12.md): navigation and Home fixes #16–#20, #25, #26.
// Run: node tests/ux-nav.cjs   (E2E_BROWSER=chromium|firefox|webkit)
const { launch, finishSignUp } = require('./browser.cjs');
const { signUp } = require('./lib/signup.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.wasm': 'application/wasm' };
let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + String(detail).slice(0, 300) : ''}`); if (!ok) fails++; };

(async () => {
  const b = await launch();
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' }); await c.addInitScript(() => { try { localStorage.setItem('qk_openfolds', '1'); } catch {} });
  await c.route('https://shred.local/**', r => { let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html'; const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); });
  await c.route(/supabase\.co/, r => r.fulfill({ status: 200, body: '' }));
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  const vis = s => p.evaluate(s => { const e = document.querySelector(s); if (!e) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; }, s);
  const text = s => p.evaluate(s => document.querySelector(s)?.innerText || '', s);
  const tap = async sel => { await p.$eval(sel, el => el.scrollIntoView({ block: 'center' })); await p.click(sel); await p.waitForTimeout(350); };
  const setS = fn => p.evaluate(fn);
  const words = s => p.evaluate(s => (document.querySelector(s)?.innerText || '').split(/\s+/).filter(Boolean).length, s);

  // #19 (deleted 2026-12-12): it read the sign-up food step ("under 130 words", "Calories stay the same", Skip). The short
  // sign-up has no food step; the eating question is asked later on Home (#laterQ). Sign-up here is just the way in.
  await p.goto('https://shred.local/'); await p.waitForTimeout(800);
  await p.waitForSelector('#welcome', { timeout: 5000 }).catch(() => {});
  // complete brief 13 Dec 2026 §2: Welcome → … → plan; the name (for #16's "S") is typed on About you now. Wellbeing route as before (the old "calm" focus).
  await signUp(p, { route: 'wellbeing', name: 'Sara' }); await p.waitForTimeout(400);
  for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p); await p.waitForTimeout(400); }

  // #26: the tour is the first thing under the greeting while it's unfinished.
  await setS(() => { const S = JSON.parse(localStorage.getItem('shred_qk_v1')); S.profile.startedAt = Date.now(); S.prefs.guided = false; S.prefs.guideStep = 0; localStorage.setItem('shred_qk_v1', JSON.stringify(S)); });
  await p.reload(); await p.waitForTimeout(800);
  // The daily name of Allah sits first on Home (QK, 2026-12-11), so the tour is the first card after it.
  const firstCard = await p.evaluate(() => { const c = [...document.querySelectorAll('#today > *')].filter(e => e.offsetHeight > 0 && !e.classList.contains('hero') && e.id !== 'faithCard' && e.id !== 'qkHelp' && e.id !== 'scoreCard' && e.id !== 'twinHome' /* 27 Dec 2026: the twin holds the score rings (#scoreCard) */ && e.id !== 'homeStanding' /* 19 Dec 2026: My standing sits with the scores (QK final brief §4) */ && e.id !== 'todayCard' && e.id !== 'qkToday' && e.id !== 'tcChange')[0]; /* 17 Dec 2026 (UX & retention brief P0 §2): the tour sits right under the one next action, never above it */ // "Get help now" sits above the tour (first-launch quick start)
    // 15 Dec 2026 (Home, daily wins and leaderboard brief §2): the always-visible score card now sits straight under the
    // greeting too, so the tour is the first card after the daily name, Get help now and the score card.
    return c?.querySelector('.guide-card, #guideCard')?.id || c?.id; });
  check('#26 Muhammad\'s tour card is the first card after the one next action (changed 17 Dec 2026)', firstCard === 'guideCard', firstCard);
  check('#26 …and above the scores and the workout line', await p.evaluate(() => { const g = document.querySelector('#guideCard'), w = document.querySelector('#homeWorkout'); return !!g && !!(g.compareDocumentPosition(w) & Node.DOCUMENT_POSITION_FOLLOWING); }));
  await tap('#guideCard [data-guide=skip]');
  check('#26 …Skip removes it', !(await p.$('#guideCard')));

  // #25: Home's food line, the same number as Nutrition's "Left".
  check('#25 Home has a Nutrition line even before targets exist, asking for weight, height and age', await vis('#homeFood') && /weight, height and age/.test(await text('#homeFood')), await text('#homeFood'));
  await setS(() => { const S = JSON.parse(localStorage.getItem('shred_qk_v1')); Object.assign(S.profile, { weightKg: 80, heightCm: 178, age: 30, sex: 'm' }); localStorage.setItem('shred_qk_v1', JSON.stringify(S)); });
  await p.reload(); await p.waitForTimeout(800);
  const home = await text('#hfTitle');
  check('#25 Home says "N kcal left" and "log a meal"', /^[\d,]+ kcal left$/.test(home) && /log a meal/.test(await text('#hfSub')), `${home} | ${await text('#hfSub')}`);
  await tap('#homeFood');
  check('#25 …a tap opens Nutrition', await p.evaluate(() => document.querySelector('#food')?.classList.contains('on')));
  const left = await p.evaluate(() => document.querySelector('#food .left .num')?.textContent.trim());
  // 28 Dec 2026, deliberate: Nutrition now says the whole phrase ("2,140 kcal left"), not the bare number. The two must read the same.
  check('#25 …where "Left" is the same number', /^[\d,]+ kcal left$/.test(left || '') && home === left, `home "${home}" vs food "${left}"`);

  // #16: "Me" under the initial, and a Settings link at the top of Progress.
  await p.click('.tabs [data-tab=today]'); await p.waitForTimeout(300);
  check('#16 the round "S" button has a small "Me" label under it', (await text('#meInitial')) === 'S' && await vis('#meBtn .me-label') && (await text('#meBtn .me-label')) === 'Me', await text('#meBtn'));
  await tap('#meBtn');
  check('#16 Progress opens with a Settings link at the top', await vis('#toSettings') && await p.evaluate(() => document.querySelector('#toSettings').getBoundingClientRect().top < 200));
  await p.click('#toSettings'); await p.waitForTimeout(900);
  // 27 Dec 2026, deliberate (QK: "way too crowded"): Me has two halves, so the link swaps to Settings instead of scrolling (this fixture shows both).
  await p.evaluate(() => localStorage.setItem('qk_meopen', '0')); await p.click('[data-mehalf=progress]'); await p.click('#toSettings'); await p.waitForTimeout(300);
  check('#16 …which shows Settings, on the first screen', !(await vis('#meProgress')) && await p.evaluate(() => { const r = document.querySelector('#settingsHead').getBoundingClientRect(); return r.top >= -2 && r.top < 400; }), await p.evaluate(() => document.querySelector('#settingsHead').getBoundingClientRect().top));

  // #17: no coach dashboard for a client.
  check('#17 "Coach dashboard" is hidden for a client account', !(await vis('#coachDashLink')) && await p.evaluate(() => document.querySelector('#coachDashLink').hidden));

  // #18: the leaderboard is two taps from Home (Me → the Leaderboard card under "This week") once the client has trained.
  // Before the first workout it is left out on purpose (QK, 2026-11-30: no 0-point board on a new account).
  check('#18 a new account has no 0-point leaderboard card on Progress (by design)', !(await vis('#progress [data-go=board]')));
  await setS(() => { const S = JSON.parse(localStorage.getItem('shred_qk_v1')); S.sessions.push({ ex: 'squat', name: 'Back Squat', at: Date.now() - 864e5, kg: 60, reps: 5, rir: 2, manual: true }); localStorage.setItem('shred_qk_v1', JSON.stringify(S)); });
  await p.reload(); await p.waitForTimeout(800); await p.click('#meBtn'); await p.waitForTimeout(500);
  check('#18 after a workout, Progress shows the Leaderboard card right after "This week"', await vis('#progress [data-go=board]') && await p.evaluate(() => { let n = document.querySelector('#weekTitle').closest('.card').nextElementSibling; while (n && (n.offsetHeight === 0 || n.dataset.go === 'report' || n.id === 'meCharts' /* 1 Jan 2027: charts come straight after this week (scores first) */ || n.hasAttribute('data-twin-entry'))) n = n.nextElementSibling; return n?.dataset.go === 'board'; })); // 18 Dec 2026: Review my body (now on) sits under the weekly report by design
  await tap('#progress [data-go=board]');
  check('#18 …and it opens the leaderboard', await p.evaluate(() => document.querySelector('#board')?.classList.contains('on')));

  // #20: Mind lists Peace and Quran once (the three buttons at the top); Quran memory keeps its tile.
  await p.click('.tabs [data-tab=brain]'); await p.waitForTimeout(500);
  check('#20 no duplicate "Read the Quran" or "Calm: Sukoon" tiles below the top buttons', !(await p.$('#brainMain .tile[data-go=reader], #brainMain .tile[data-go=calm]')) && await vis('#brain .mind-quick [data-go=calm]') && await vis('#brain .mind-quick [data-go=reader]'));
  // 15 Dec 2026 (launch brief §06): Quran memory is in Brain Optimisation's practice library, one tap on that choice.
  await p.click('#brain .mind-seg [data-mindview=brain]'); await p.waitForTimeout(200);
  check('#20 …Quran memory still has its way in', await vis('[data-brain=quran]'));

  check('no page errors', !errs.length, errs.join(' | '));
  await b.close();
  console.log(fails ? `ux-nav: ${fails} FAILED` : 'ux-nav: all pass'); process.exit(fails ? 1 : 0);
})();
