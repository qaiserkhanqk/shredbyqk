// 26 Dec 2026, deliberate (QK: extremely simple Mind): the weekly mood check sits in Mind's "More", so that is opened first.
// 26 Dec 2026, deliberate (QK: "all scores on the home page, Longevity is the assessments, extremely simple"): the assessments are tiles at the top of Longevity (#lgAssess), so nothing has to be opened first.
// UX audit 18–19 Dec 2026, "Fix these first" (docs/review/ux-audit-2026-12-18/ux-nav.md), in the real app:
// nested Back names and targets, Brain check's origin and lit tab, Weekly mood check, Cycle exit by tap and swipe,
// one aria-current="page", the Training calendar's today vs picked day, Home week → Training day (incl. run only),
// non-screen and unknown route ids, and a lazy screen that fails to load (retry, leave before it loads).
// Run: NODE_PATH=... node tests/nav-route-ui.cjs   (SHRED_ROOT=<dir> runs it against another copy of the app)
const path = require('path'), fs = require('fs');
const { launch, fixClock } = require('./browser.cjs');
const { signUp } = require('./lib/signup.cjs');
const ROOT = process.env.SHRED_ROOT || path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
let fails = 0, n = 0; const check = (name, ok, got) => { n++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : `  — ${String(got ?? '').slice(0, 300)}`}`); if (!ok) fails++; };
const SHOTS = process.env.SHOTS_DIR || null; // before/after screenshots for the write-up
(async () => {
  const b = await launch(), c = await b.newContext({ viewport: { width: 375, height: 667 }, serviceWorkers: 'block', timezoneId: 'Asia/Dubai' });
  // 19 Dec 2026: listening practice (the senses → hearing route) is off for clients; switched on here to check its Back.
  await c.addInitScript(() => { try { const k = 'shred_proto_flags_v1', f = JSON.parse(localStorage.getItem(k) || '{}'); f.listeningPractice = true; localStorage.setItem(k, JSON.stringify(f)); } catch {} });
  await fixClock(c);
  let block = null, delay = null; // a lazy file to fail or slow down
  await c.route('https://shred.local/**', async r => {
    let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html';
    if (block && u.endsWith(block)) return r.abort('internetdisconnected');
    if (delay && u.endsWith(delay.file)) await new Promise(res => setTimeout(res, delay.ms));
    const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' } });
  });
  await c.route(/supabase\.co|fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, body: '' }));
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  const screen = () => p.evaluate(() => document.querySelector('.screen.on')?.id);
  const wait = ms => p.waitForTimeout(ms);
  const go = async (id, how) => { await p.evaluate(([i, h]) => window.__shred.tab(i, h), [id, how]); await wait(500); };
  const tabBar = async t => { await p.click(`.tabs [data-tab=${t}]`); await wait(500); };
  const backInfo = id => p.evaluate(i => { const bb = document.querySelector(`#${i} > .back`); return bb ? { text: bb.textContent.trim(), name: bb.getAttribute('aria-label') || bb.textContent.trim(), to: bb.dataset.to || bb.dataset.back || null, hidden: bb.hidden || !bb.offsetParent } : null; }, id);
  const lit = () => p.evaluate(() => ({ on: [...document.querySelectorAll('.tabs button.on')].map(x => x.dataset.tab), cur: [...document.querySelectorAll('[aria-current="page"]')].map(x => x.dataset.tab || x.id) }));
  const swipeBack = () => p.evaluate(() => {
    const mk = (x, y) => new Touch({ identifier: 1, target: document.body, clientX: x, clientY: y });
    document.dispatchEvent(new TouchEvent('touchstart', { touches: [mk(6, 400)], changedTouches: [mk(6, 400)], bubbles: true }));
    document.dispatchEvent(new TouchEvent('touchend', { touches: [], changedTouches: [mk(160, 405)], bubbles: true }));
  });
  try {
    await p.goto('https://shred.local/'); await p.waitForSelector('#welcome', { state: 'visible', timeout: 20000 }).catch(() => {});
    await signUp(p, { route: 'physical', gender: 'woman', age: 31, name: 'Hana' }); await wait(800);
    await p.waitForFunction(() => localStorage.getItem('shred_qk_v1'), null, { timeout: 20000 });
    // Every screen used below on; the cycle switch on for this adult woman (consent is asked on the Cycle screen itself).
    await p.evaluate(() => { const f = JSON.parse(localStorage.getItem('shred_flags_v2') || '{}'); f.cycleTracking = true; localStorage.setItem('shred_flags_v2', JSON.stringify(f));
    });
    await p.reload(); await wait(1500);

    /* ---- Row 4: one aria-current="page", the lit tab ---- */
    for (const t of ['train', 'food', 'today', 'longevity', 'brain']) {
      await tabBar(t); const l = await lit();
      check(`tab ${t}: exactly one aria-current="page", on the lit tab`, l.on.length === 1 && l.on[0] === t && l.cur.length === 1 && l.cur[0] === t, JSON.stringify(l));
    }
    await p.click('#meBtn'); await wait(500);
    { const l = await lit(); check('Me: exactly one aria-current="page" (the Me button)', l.cur.length === 1 && l.cur[0] === 'meBtn', JSON.stringify(l)); }

    /* ---- Row 1: nested Back names its real target; label, accessible name, destination and restored scroll ---- */
    for (const [parent, child, name] of [['skin', 'skinroutine', 'Skin'], ['skin', 'skincheck', 'Skin'], ['hair', 'scalp', 'Hair'], ['senses', 'hearing', 'Mouth, eyes and ears']]) {
      await tabBar('longevity'); await go(parent);
      const y = await p.evaluate(() => { const y = Math.min(260, Math.max(0, document.scrollingElement.scrollHeight - innerHeight - 5)); scrollTo(0, y); return Math.round(scrollY); });
      await go(child);
      const bi = await backInfo(child);
      check(`${parent} → ${child}: Back reads "‹ ${name}" (not "‹ Longevity")`, bi && bi.text === `‹ ${name}` && !bi.hidden, JSON.stringify(bi));
      check(`…its accessible name is "Back to ${name}"`, bi && bi.name === `Back to ${name}`, JSON.stringify(bi));
      await p.click(`#${child} > .back`); await wait(700);
      const yy = await p.evaluate(() => Math.round(scrollY));
      check(`…and it returns to ${parent} at the same scroll (${y}px)`, await screen() === parent && Math.abs(yy - y) <= 4, `${await screen()} y=${yy}`);
      const pb = await backInfo(parent);
      check(`…where ${parent}'s own Back goes to Longevity`, pb && pb.to === 'longevity' && pb.text === '‹ Longevity', JSON.stringify(pb));
    }

    /* ---- Row 2: Brain check from Mind (two buttons), Longevity, direct entry, reload and repeated switches ---- */
    await tabBar('brain'); await p.click('.mind-seg [data-mindview=mental]').catch(() => {}); await wait(200);
    await p.evaluate(() => document.querySelector('#moodCheckGo')?.closest('details.fold-more')?.setAttribute('open', '')); await p.click('#moodCheckGo'); await wait(900);
    let l = await lit(), bi = await backInfo('braincheck');
    check('Mind › Weekly mood check: opens Brain check with Mind lit', await screen() === 'braincheck' && l.on.join() === 'brain' && l.cur.join() === 'brain', JSON.stringify(l));
    const qs = await p.evaluate(() => { const f = document.querySelector('#bcForm'); return f && !f.hidden ? f.querySelectorAll('.bc-q').length : 0; });
    check('…and shows the promised four questions straight away', qs === 4, qs);
    check('…Back says Mind and goes to Mind', bi.text === '‹ Mind' && bi.to === 'brain', JSON.stringify(bi));
    await p.click('#braincheck > .back'); await wait(600);
    check('…back on Mind', await screen() === 'brain');
    // after a finished mood check the button still opens the four questions (the form had closed itself)
    await p.evaluate(() => document.querySelector('#moodCheckGo')?.closest('details.fold-more')?.setAttribute('open', '')); await p.click('#moodCheckGo'); await wait(800);
    for (let i = 0; i < 4; i++) await p.click(`#bcForm [data-bcans="${i}"][data-v="0"]`);
    await p.click('#bcForm [data-bcsave]'); await wait(500);
    await p.click('#braincheck > .back'); await wait(500); await p.evaluate(() => document.querySelector('#moodCheckGo')?.closest('details.fold-more')?.setAttribute('open', '')); await p.click('#moodCheckGo'); await wait(800);
    check('a second Weekly mood check still opens the four questions, not a detour', await p.evaluate(() => { const f = document.querySelector('#bcForm'); return !!f && !f.hidden && f.querySelectorAll('.bc-q').length === 4; }));
    await p.click('#braincheck > .back'); await wait(500);
    await p.click('.mind-seg [data-mindview=brain]'); await wait(300); await p.click('#brainCheckGo'); await wait(800);
    l = await lit(); bi = await backInfo('braincheck');
    check('Mind › Brain optimisation › Open the brain check: Mind lit, Back to Mind', await screen() === 'braincheck' && l.on.join() === 'brain' && bi.to === 'brain', JSON.stringify([l, bi]));
    await p.click('#braincheck > .back'); await wait(500);
    check('…back on Mind', await screen() === 'brain');
    for (let round = 1; round <= 2; round++) {
      await tabBar('longevity'); await p.waitForSelector('#lgAssess', { timeout: 5000 }); await p.waitForSelector('#lgBio [data-go=braincheck]', { timeout: 5000 }); await p.click('#lgBio [data-go=braincheck]'); await wait(800);
      l = await lit(); bi = await backInfo('braincheck');
      check(`Longevity tile › Brain check (round ${round}): Longevity stays lit`, l.on.join() === 'longevity' && l.cur.join() === 'longevity', JSON.stringify(l));
      check(`…Back says "‹ Longevity", accessible name "Back to Longevity"`, bi.text === '‹ Longevity' && bi.name === 'Back to Longevity', JSON.stringify(bi));
      await p.click('#braincheck > .back'); await wait(600);
      check(`…Back returns to Longevity, not Mind`, await screen() === 'longevity', await screen());
      await tabBar('brain'); await p.click('#brainCheckGo').catch(() => p.click('#moodCheckGo')); await wait(600);
      check(`…then from Mind it is Mind again (round ${round})`, (await lit()).on.join() === 'brain' && (await backInfo('braincheck')).to === 'brain');
      await p.click('#braincheck > .back'); await wait(400);
    }
    await go('braincheck', 'link');
    l = await lit(); bi = await backInfo('braincheck');
    check('direct entry (a link or notification): Mind lit, Back to Mind (the documented fallback)', l.on.join() === 'brain' && bi.to === 'brain', JSON.stringify([l, bi]));
    await tabBar('longevity'); await p.click('#lgBio [data-go=braincheck]'); await wait(600);
    await p.reload(); await wait(1500);
    { const sc = await screen(), li = await lit(); check('reload while on Brain check: the app opens on Home with nothing stale', sc === 'today' && li.cur.join() === 'today' && (await p.evaluate(() => window.__shred.nav().length)) === 0, JSON.stringify([sc, li])); }
    await tabBar('longevity'); await p.click('#lgBio [data-go=braincheck]'); await wait(700);
    check('…and Longevity › Brain check still returns to Longevity after the reload', (await backInfo('braincheck')).to === 'longevity');

    /* ---- Row 3: Cycle exit by tap and by swipe, from Home, Me and Longevity; decline; tracking off ---- */
    await tabBar('today');
    const hc = await p.isVisible('#homeCycle .hc-open');
    check('Home shows the Cycle card for an adult woman with tracking on', hc);
    if (hc) {
      await p.click('#homeCycle .hc-open'); await wait(1000);
      bi = await backInfo('cycle');
      check('Home › Cycle: Back is visible, says Home', await screen() === 'cycle' && bi && !bi.hidden && bi.text === '‹ Home', JSON.stringify(bi));
      check('…before consent nothing is switched on (the consent screen shows)', await p.isVisible('#cyConsent'));
      await p.click('#cycle > .back'); await wait(600);
      check('…tapping Back (declining) returns to Home', await screen() === 'today', await screen());
      await p.click('#homeCycle .hc-open'); await wait(900); await swipeBack(); await wait(600);
      check('…an edge swipe also returns to Home', await screen() === 'today', await screen());
      await p.click('#homeCycle .hc-open'); await wait(900);
      check('…and declining saved no consent: the consent screen is shown again', await p.isVisible('#cyConsent'));
      await p.click('#cycle > .back'); await wait(500);
    }
    await p.click('#meBtn'); await wait(600);
    await p.evaluate(() => { const d = document.querySelector('#meCycle')?.closest('details'); if (d) d.open = true; }); await wait(200); // Profile & coach fold
    if (await p.isVisible('#meCycle')) {
      await p.click('#meCycle'); await wait(1000);
      bi = await backInfo('cycle');
      check('Me › Cycle: Back says Me and returns to Me', bi && bi.text === '‹ Me' && !bi.hidden, JSON.stringify(bi));
      await p.click('#cycle > .back'); await wait(600);
      check('…back on Me', await screen() === 'progress', await screen());
    } else check('Me has a Cycle entry', false, 'no #meCycle');
    await tabBar('longevity');
    if (await p.isVisible('#longevity [data-go=cycle]')) {
      await p.click('#longevity [data-go=cycle]'); await wait(1000);
      check('Longevity › Cycle: Back says Longevity', (await backInfo('cycle'))?.text === '‹ Longevity');
      await swipeBack(); await wait(600);
      check('…a swipe returns to Longevity', await screen() === 'longevity', await screen());
    } else check('Longevity lists Cycle for someone who tracks', false, 'no [data-go=cycle]');
    // tracking switched off while Cycle is open: the app leaves Cycle for Home, and Home has no Back to loop into
    await tabBar('today'); if (await p.isVisible('#homeCycle .hc-open')) { await p.click('#homeCycle .hc-open'); await wait(900); }
    await p.evaluate(() => { const c = document.querySelector('#flagCycle'); c.checked = false; c.dispatchEvent(new Event('change', { bubbles: true })); }); await wait(700);
    check('tracking switched off while Cycle is open: back on Home, no Cycle card', await screen() === 'today' && !(await p.isVisible('#homeCycle .hc-open')), await screen());
    await p.evaluate(() => { const c = document.querySelector('#flagCycle'); c.checked = true; c.dispatchEvent(new Event('change', { bubbles: true })); }); await wait(300);

    /* ---- Sheets close before leaving ---- */
    await tabBar('longevity'); await go('skin');
    await p.evaluate(() => { document.querySelector('#rsheetBody').innerHTML = '<h2 id="rsheetTitle">Test sheet</h2>'; document.querySelector('#rsheet').hidden = false; });
    await swipeBack(); await wait(500);
    check('a swipe with a sheet open closes the sheet and stays on the screen', await screen() === 'skin' && await p.evaluate(() => document.querySelector('#rsheet').hidden), await screen());

    /* ---- Row 6+4: Training calendar (yesterday picked, today stays today) and Home week → Training day ---- */
    await tabBar('train'); await p.waitForSelector('#trainCal .tcal-d', { timeout: 6000 }).catch(() => {});
    await p.click('#trainCal [data-tcal="-1"]'); await wait(600);
    const cal = await p.evaluate(() => ({ today: document.querySelector('#trainCal [data-tcal="0"]'), y: document.querySelector('#trainCal [data-tcal="-1"]') })).catch(() => null);
    const st = await p.evaluate(() => { const t = document.querySelector('#trainCal [data-tcal="0"]'), y = document.querySelector('#trainCal [data-tcal="-1"]'); return { tCur: t?.getAttribute('aria-current'), tPr: t?.getAttribute('aria-pressed'), yCur: y?.getAttribute('aria-current'), yPr: y?.getAttribute('aria-pressed'), pressed: document.querySelectorAll('#trainCal [aria-pressed="true"]').length, dates: document.querySelectorAll('#trainCal [aria-current="date"]').length }; });
    check('yesterday picked: it says aria-pressed="true"', st.yPr === 'true' && st.yCur == null, JSON.stringify(st));
    check('…today still says aria-current="date" and is not pressed', st.tCur === 'date' && st.tPr === 'false', JSON.stringify(st));
    check('…exactly one picked day and one today', st.pressed === 1 && st.dates === 1, JSON.stringify(st));
    await p.click('#trainDay [data-tdayclose]').catch(() => {}); await wait(300);
    await tabBar('today');
    const hcal = await p.evaluate(() => { const y = [...document.querySelectorAll('#homeCal [data-homecal]')]; return y.map(x => x.dataset.homecal); });
    const yKey = await p.evaluate(() => { const d = new Date(Date.now() - 864e5); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; });
    check('Home shows this week (programme member, default flags)', hcal.length === 7, hcal.join());
    if (hcal.includes(yKey)) {
      await p.click(`#homeCal [data-homecal="${yKey}"]`); await wait(800);
      const s2 = await p.evaluate(() => { const y = document.querySelector('#trainCal [data-tcal="-1"]'); return { on: document.querySelector('.screen.on')?.id, pr: y?.getAttribute('aria-pressed'), day: !document.querySelector('#trainDay')?.hidden }; });
      check('Home › yesterday opens Training on yesterday (picked, day panel open)', s2.on === 'train' && s2.pr === 'true' && s2.day, JSON.stringify(s2));
      await p.click('#trainDay [data-tdayclose]').catch(() => {});
    }
    // run only: no programme, no sessions, a running plan → both calendars show the week
    await p.evaluate(() => { const S = window.__shred.S, D = 864e5; S.program = null; S.sessions = []; S.run = { plan: { id: 'k10', days: 3, startedAt: Date.now() - 2 * D, weeklyKm: 20, longestKm: 8 }, test: { vdot: 40 }, done: {}, log: [] }; localStorage.setItem('shred_qk_v1', JSON.stringify(S)); });
    await p.reload(); await wait(1500);
    const runHome = await p.evaluate(() => document.querySelectorAll('#homeCal [data-homecal]').length);
    await tabBar('train'); const runTrain = await p.evaluate(() => document.querySelectorAll('#trainCal .tcal-d').length);
    check('run only: Training shows its calendar', runTrain > 0, runTrain);
    check('run only: Home shows the same week (it was hidden)', runHome === 7, runHome);
    await tabBar('today');

    /* ---- Row 7: page targets ---- */
    await go('toast'); check('a non-screen id (#toast) opens Home, not a blank page', await screen() === 'today' && await p.evaluate(() => document.querySelectorAll('.screen.on').length === 1));
    await tabBar('longevity'); await go('nowhere-at-all'); check('an unknown id opens Home', await screen() === 'today');
    await go('health'); check('the old Health id still opens Longevity', await screen() === 'longevity');
    await go('me'); check('me / settings still open Me (progress)', await screen() === 'progress');
    await go('mind'); check('mind still opens Mind', await screen() === 'brain');

    /* ---- Row 8: a lazy screen that fails to load ---- */
    await tabBar('longevity'); block = 'js/gut-ui.js';
    await go('gut'); await wait(600);
    const err = await p.evaluate(() => { const e = document.querySelector('#gut > .route-err'); return e ? { role: e.getAttribute('role'), retry: !!e.querySelector('[data-routeretry]'), back: !!e.querySelector('[data-routeback]'), focusIn: e.contains(document.activeElement) } : null; });
    check('blocked chunk: Gut shows an inline alert with Try again and Back', err && err.role === 'alert' && err.retry && err.back, JSON.stringify(err));
    check('…it does not take focus', err && !err.focusIn);
    if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'lazy-fail.png') });
    await p.click('#gut [data-routeretry]'); await wait(700);
    check('…Try again while still offline keeps the alert (one, not two)', await p.evaluate(() => document.querySelectorAll('#gut > .route-err').length) === 1);
    block = null; await p.click('#gut [data-routeretry]'); await wait(1000);
    check('…after reconnecting, Try again loads Gut and the alert goes', await p.evaluate(() => !document.querySelector('#gut > .route-err') && (document.querySelector('#gut')?.innerText || '').length > 80));
    await tabBar('longevity'); block = 'js/senses-ui.js'; await go('senses'); await wait(500);
    await p.click('#senses [data-routeback]'); await wait(500);
    check('…its Back leaves the failed screen', await screen() === 'longevity', await screen());
    block = null; delay = { file: 'js/senses-ui.js', ms: 1500 };
    await go('senses'); await tabBar('food'); await wait(2200);
    check('left before it loaded: the late load does not change the screen', await screen() === 'food', await screen());
    check('…or take focus', await p.evaluate(() => !document.querySelector('#senses')?.contains(document.activeElement)));
    delay = null; await tabBar('longevity'); await go('senses'); await wait(800);
    check('…and Senses draws normally on the next visit, once', await p.evaluate(() => !document.querySelector('#senses > .route-err') && (document.querySelector('#senses')?.innerText || '').length > 80));
    check('no error on the page', !errs.length, errs.join(' | '));
  } catch (e) { check('suite ran', false, e.stack); }
  await b.close();
  console.log(fails ? `\n${fails} of ${n} FAILED` : `\nnav-route-ui: all ${n} pass`); process.exit(fails ? 1 : 0);
})();
