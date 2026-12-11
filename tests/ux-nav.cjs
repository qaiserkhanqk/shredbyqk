// UX sweep, December 2026 (docs/ux-sweep-2026-12.md): navigation and Home fixes #16–#20, #25, #26.
// Run: node tests/ux-nav.cjs   (E2E_BROWSER=chromium|firefox|webkit)
const { launch, finishSignUp } = require('./browser.cjs');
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

  // #19: walk sign-up by hand up to the food step to read it, then finish.
  await p.goto('https://shred.local/'); await p.waitForTimeout(800);
  await p.waitForSelector('#welcome', { timeout: 5000 }).catch(() => {});
  if (await p.isVisible('#welcomeName').catch(() => false)) await p.fill('#welcomeName', 'Sara');
  if (await p.isVisible('#welcomeBtn').catch(() => false)) await p.click('#welcomeBtn');
  for (const sel of ['#ob2 [data-focus=calm]', '#aboutNext', '#obBodySkip', '#obPostureSkip', '[data-steps=light]']) if (await p.isVisible(sel).catch(() => false)) { await p.click(sel); await p.waitForTimeout(150); }
  if (await vis('#obFood')) {
    const n = await words('#obFood');
    check('#19 the sign-up food step is short (under 130 words; it was 193)', n < 130, `${n} words: ${await text('#obFood')}`);
    check('#19 …still says the calories stay the same, and offers Skip', /Calories stay the same/.test(await text('#obFood')) && await vis('#obFoodSkip'));
  } else check('#19 the sign-up reaches the food step', false, await p.evaluate(() => document.querySelector('.ob:not([hidden])')?.id));
  for (const sel of ['#obFoodSkip', '#obMindSkip', '#obBloodsLater', '#obDone']) if (await p.isVisible(sel).catch(() => false)) { await p.click(sel); await p.waitForTimeout(200); }
  for (let i = 0; i < 8 && await p.isVisible('#welcomeBtn').catch(() => false); i++) { await finishSignUp(p); await p.waitForTimeout(400); }

  // #26: the tour is the first thing under the greeting while it's unfinished.
  await setS(() => { const S = JSON.parse(localStorage.getItem('shred_qk_v1')); S.profile.startedAt = Date.now(); S.prefs.guided = false; S.prefs.guideStep = 0; localStorage.setItem('shred_qk_v1', JSON.stringify(S)); });
  await p.reload(); await p.waitForTimeout(800);
  // The daily name of Allah sits first on Home (QK, 2026-12-11), so the tour is the first card after it.
  const firstCard = await p.evaluate(() => { const c = [...document.querySelectorAll('#today > *')].filter(e => e.offsetHeight > 0 && !e.classList.contains('hero') && e.id !== 'faithCard')[0];
    return c?.querySelector('.guide-card, #guideCard')?.id || c?.id; });
  check('#26 Muhammad\'s tour card is right under the greeting (after the daily name of Allah)', firstCard === 'guideCard', firstCard);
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
  check('#25 …where "Left" is the same number', !!left && home.startsWith(left + ' '), `home "${home}" vs food "${left}"`);

  // #16: "Me" under the initial, and a Settings link at the top of Progress.
  await p.click('.tabs [data-tab=today]'); await p.waitForTimeout(300);
  check('#16 the round "S" button has a small "Me" label under it', (await text('#meInitial')) === 'S' && await vis('#meBtn .me-label') && (await text('#meBtn .me-label')) === 'Me', await text('#meBtn'));
  await tap('#meBtn');
  check('#16 Progress opens with a Settings link at the top', await vis('#toSettings') && await p.evaluate(() => document.querySelector('#toSettings').getBoundingClientRect().top < 200));
  await p.click('#toSettings'); await p.waitForTimeout(900);
  check('#16 …which scrolls to Settings', await p.evaluate(() => { const r = document.querySelector('#settingsHead').getBoundingClientRect(); return r.top >= -2 && r.top < 300; }), await p.evaluate(() => document.querySelector('#settingsHead').getBoundingClientRect().top));

  // #17: no coach dashboard for a client.
  check('#17 "Coach dashboard" is hidden for a client account', !(await vis('#coachDashLink')) && await p.evaluate(() => document.querySelector('#coachDashLink').hidden));

  // #18: the leaderboard is two taps from Home (Me → the Leaderboard card under "This week") once the client has trained.
  // Before the first workout it is left out on purpose (QK, 2026-11-30: no 0-point board on a new account).
  check('#18 a new account has no 0-point leaderboard card on Progress (by design)', !(await vis('#progress [data-go=board]')));
  await setS(() => { const S = JSON.parse(localStorage.getItem('shred_qk_v1')); S.sessions.push({ ex: 'squat', name: 'Back Squat', at: Date.now() - 864e5, kg: 60, reps: 5, rir: 2, manual: true }); localStorage.setItem('shred_qk_v1', JSON.stringify(S)); });
  await p.reload(); await p.waitForTimeout(800); await p.click('#meBtn'); await p.waitForTimeout(500);
  check('#18 after a workout, Progress shows the Leaderboard card right after "This week"', await vis('#progress [data-go=board]') && await p.evaluate(() => { let n = document.querySelector('#weekTitle').closest('.card').nextElementSibling; while (n && (n.offsetHeight === 0 || n.dataset.go === 'report')) n = n.nextElementSibling; return n?.dataset.go === 'board'; }));
  await tap('#progress [data-go=board]');
  check('#18 …and it opens the leaderboard', await p.evaluate(() => document.querySelector('#board')?.classList.contains('on')));

  // #20: Mind lists Peace and Quran once (the three buttons at the top); Quran memory keeps its tile.
  await p.click('.tabs [data-tab=brain]'); await p.waitForTimeout(500);
  check('#20 no duplicate "Read the Quran" or "Calm: Sukoon" tiles below the top buttons', !(await p.$('#brainMain .tile[data-go=reader], #brainMain .tile[data-go=calm]')) && await vis('#brain .mind-quick [data-go=calm]') && await vis('#brain .mind-quick [data-go=reader]'));
  check('#20 …Quran memory still has its way in', await vis('[data-brain=quran]'));

  check('no page errors', !errs.length, errs.join(' | '));
  await b.close();
  console.log(fails ? `ux-nav: ${fails} FAILED` : 'ux-nav: all pass'); process.exit(fails ? 1 : 0);
})();
