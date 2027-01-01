// The journeys as they were BEFORE any community screen existed (Implementation Brief 03 §02 and §12 row 01).
// Recorded once on the untouched base (commit bcd79a8c, build v332) and kept; every later run compares against it with
// all ten community switches off, so "nothing a member sees changed" is checked, not asserted.
//
//   node tests/club-baseline.cjs                 compare with docs/community/baseline/baseline-<engine>.json (fails on any difference)
//   CLUB_BASELINE=write node tests/club-baseline.cjs    record it (done once, on the clean base; do not re-record to make a failure pass)
//   27 Dec 2026: recorded again after QK's approved redesign of Home and Training (rings, twin, folds, version 340). Compared
//   word by word with the version 332 record first: no community word, storage key or request is new; only Home's and
//   Training's own words, cards and buttons, and which files load at start (fewer), changed.
//   28 Dec 2026: recorded again after QK's "way too crowded" round (version 342). Compared word by word first: no community
//   word or request is new. Me has two halves with one Reminders card and one row for charts; Home folds one more row. New
//   keys: qk_wlopen and qk_doneall (set by the test fixture only) and shred_cut_off_v1 (the app's own cut-off note).
//   28 Dec 2026: recorded again (version 344). One hash changed: Training on a held day, where QK took "Calm now" off the
//   page. Checked by hash: the old words are today's words plus "Calm now", nothing else.
//   CLUB_SHOTS=1 …                               also save small screenshots beside it
//   E2E_BROWSER=webkit …                         the same in WebKit
// Synthetic members only; every remote call is stubbed (tests/lib/journeys.cjs), the clock is fixed, 375 × 667.
// What is recorded for each situation: the tab order, what Home and Me show (their visible words), which cards Me
// holds, the taps each core action takes, the storage keys the app wrote and the requests it made.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const { launch, finishSignUp, chosen } = require('./browser.cjs');
const { signUp } = require('./lib/signup.cjs');
const J = require('./lib/journeys.cjs');
// 29 Dec 2026, deliberate: recorded again. 347 (f013bf14) gave the old recording exactly, so every difference came from the training plans QK
// asked for, and each word that differed was read first: five training days instead of three (rest days now planned, "0/5", a 1-of-5
// Workout score, a planned Tuesday not done ends "Plan kept"), McGill's Big 3 first ("Core" after the first set), and 3 to 4 minutes
// less because slow held reps keep their planned 6 instead of 12-20 (js/reprange.js HELD_REPS). Nothing in the sign-up, tabs or controls.
// 1 Jan 2027, deliberate: recorded again. Every word on Home, Me and Training was compared between 351 and 352 (CLUB_WORDS) in all seven
// situations first. Only these differ, each asked for by QK: 75 minutes of lifting at most with "+ 20 min cardio" named (Full body B has
// 10 exercises, the cardio being the tenth), "Recovery day" is "Rest day", and "Strength and charts" comes straight after this week on Me.
const DIR = path.join(J.ROOT, 'docs', 'community', 'baseline'), WRITE = process.env.CLUB_BASELINE === 'write', SHOTS = !!process.env.CLUB_SHOTS;
const NOW = +new Date('2026-12-16T14:00:00+04:00');
let fails = 0; const check = (n, ok, d = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + String(d).slice(0, 600) : ''}`); if (!ok) fails++; };
const hash = s => crypto.createHash('sha256').update(s).digest('hex').slice(0, 16);

const SITUATIONS = {
  fresh: null, // signed up, nothing done yet
  active: (S, a) => { S.plan = { ...(S.plan || {}), days: [1, 3, 5] }; S.sessions = [3, 5, 8, 10, 12].map(d => ({ at: a - d * 864e5, ex: 'squat', reps: 8, kg: 40, manual: true })); },
  coach: (S, a) => { S.sessions = [{ at: a - 2 * 864e5, ex: 'squat', reps: 8, kg: 40, manual: true }]; const d = new Date(a), k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; S.dayBrain = { ...(S.dayBrain || {}), coach: { locks: { [k]: { lock: true } }, note: 'Keep it steady today.' } }; },
  returning: (S, a) => { S.profile.planAcceptedAt = S.profile.startedAt = a - 60 * 864e5; if (S.program) S.program.start = a - 60 * 864e5; S.sessions = [{ at: a - 30 * 864e5, ex: 'squat', reps: 8, kg: 40, manual: true }]; },
  hold: (S, a) => { S.holdDays = ['2026-12-16']; S.sessions = [{ at: a - 2 * 864e5, ex: 'squat', reps: 8, kg: 40, manual: true }]; },
  workout: 'workout', offline: 'offline',
};
const look = (p, sel) => p.evaluate(([sel, vis]) => {
  const isVis = eval(vis), root = document.querySelector(sel); if (!root) return null;
  // 26 Dec 2026, deliberate: the recording is older than the Digital Twin's "Why today?" button (js/twin-home.js, 25 Dec
  // 2026). That one element, by its id and exact words, is left out; anything else new on Home still fails. Not re-recorded.
  const why = root.querySelector('#tcWhyToday'); if (why && why.textContent.trim() === 'Why today?') why.style.display = 'none';
  // 26 Dec 2026 (audit A07): the policy link says "(draft)" while the policy has blanks. Only that marked word is left out.
  const drafts = [...root.querySelectorAll('[data-policy-draft]:not([hidden])')].filter(e => e.textContent.trim() === '(draft)'); drafts.forEach(e => { e.hidden = true; e.dataset.was = e.textContent; e.textContent = ''; });
  const words = root.innerText.replace(/\s+/g, ' ').trim();
  const cards = [...root.querySelectorAll('[id]')].filter(e => (e.classList.contains('card') || e.tagName === 'SECTION' || e.tagName === 'DETAILS') && isVis(e)).map(e => e.id);
  const buttons = [...root.querySelectorAll('button, a[href], [role=button], summary')].filter(isVis).map(b => (b.id ? '#' + b.id + ' ' : '') + (b.getAttribute('aria-label') || b.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40));
  if (why) why.style.display = '';
  drafts.forEach(e => { e.textContent = e.dataset.was; delete e.dataset.was; e.hidden = false; });
  return { words, cards, buttons };
}, [sel, J.vis]);

(async () => {
  const b = await launch(), engine = chosen(), file = path.join(DIR, `baseline-${engine}.json`), out = { build: null, engine, clock: new Date(NOW).toISOString(), viewport: '375x667', states: {} };
  // The sign-up itself: how many taps, and what the first screen offers before any account exists.
  {
    const { c, p } = await J.context(b); const reqs = [];
    p.on('request', r => reqs.push(new URL(r.url()).host));
    await p.goto('https://shred.local/'); await p.waitForTimeout(900);
    const first = await look(p, '#welcome');
    const taps = await signUp(p, { route: 'physical', name: 'Test' }); // the full sign-up, which tests/browser.cjs pins for every suite await p.waitForTimeout(900);
    out.signUp = { taps, firstScreen: hash(first?.words || ''), firstButtons: first?.buttons || [], hosts: [...new Set(reqs)].sort() };
    out.build = await p.evaluate(() => (document.querySelector('meta[name=build]')?.content) || (window.__shred?.build) || null);
    await c.close();
  }
  for (const [name, fn] of Object.entries(SITUATIONS)) {
    const { c, p } = await J.context(b); const reqs = [], hosts = new Set(); let moduleFiles = [];
    p.on('request', r => { const u = new URL(r.url()); hosts.add(u.host); reqs.push(u.pathname); });
    await p.goto('https://shred.local/'); await p.waitForTimeout(600);
    await finishSignUp(p, { route: 'physical' });
    await J.seed(p, S => { S.prefs = { ...(S.prefs || {}), checkin: false, logMode: 'quick' }; S.prog = { ...(S.prog || {}), skipDrills: true }; });
    if (typeof fn === 'function') await J.seed(p, fn, NOW);
    const taps = {};
    if (fn === 'workout') { await J.home(p); await p.evaluate(() => document.querySelector('#hwStart')?.scrollIntoView({ block: 'center' })); await p.click('#hwStart'); await p.waitForTimeout(900); taps.start = 1; if (await p.isVisible('#rsheet #planStart')) { await p.click('#rsheet #planStart'); taps.start++; await p.waitForTimeout(1200); } await p.click('#wlList .wl-row[data-wln="1"] [data-wltick]'); await p.waitForTimeout(500); taps.firstSet = taps.start + 1; }
    if (fn === 'offline') { await c.route(/supabase\.co|googleapis|anthropic|openai/, r => r.abort()); await p.reload(); await p.waitForTimeout(1300); }
    reqs.length = 0;
    await J.home(p); await p.waitForTimeout(700);
    const tabs = await p.$$eval('.tabs nav [data-tab]', els => els.filter(e => e.getClientRects().length).map(e => e.dataset.tab));
    const top = await p.$$eval('header button, header a, .topbar button', els => els.filter(e => e.getClientRects().length).map(e => e.id || e.getAttribute('aria-label') || e.textContent.trim().slice(0, 20)));
    const home = await look(p, '#today');
    if (SHOTS) await p.screenshot({ path: path.join(DIR, `${engine}-${name}-home.jpg`), type: 'jpeg', quality: 35 });
    await p.click('#meBtn'); taps.me = 1; await p.waitForTimeout(700);
    const me = await look(p, '#progress');
    if (SHOTS) await p.screenshot({ path: path.join(DIR, `${engine}-${name}-me.jpg`), type: 'jpeg', quality: 35 });
    const boardShown = await p.evaluate(vis => { const e = document.querySelector('#progress [data-go=board]'); return !!e && eval(vis)(e); }, J.vis);
    await p.click('.tabs [data-tab=train]'); taps.train = 1; await p.waitForTimeout(700);
    const train = await look(p, '.screen.on');
    const changed = await p.isVisible('#tcChange').catch(() => false);
    const keys = await p.evaluate(() => Object.keys(localStorage).sort()), sKeys = Object.keys(await J.state(p)).sort();
    moduleFiles = [...new Set(reqs.filter(u => u.startsWith('/js/')))].sort();
    if (process.env.CLUB_WORDS) fs.appendFileSync(process.env.CLUB_WORDS, JSON.stringify({ name, home: home.words, me: me.words, train: train.words }) + '\n'); // every word, to compare two versions by reading
    out.states[name] = { tabs, top, taps, boardShown, changeOffered: changed,
      home: { hash: hash(home.words), words: home.words.slice(0, 260), cards: home.cards, buttons: home.buttons },
      me: { hash: hash(me.words), cards: me.cards, buttons: me.buttons },
      train: { hash: hash(train.words), cards: train.cards },
      storageKeys: keys, stateKeys: sKeys, hosts: [...hosts].sort(), modulesAfterStart: moduleFiles, pageErrors: p.errs.slice(0, 3) };
    await c.close();
  }
  await b.close();
  if (WRITE) { fs.mkdirSync(DIR, { recursive: true }); fs.writeFileSync(file, JSON.stringify(out, null, 1) + '\n'); console.log(`baseline recorded: ${path.relative(J.ROOT, file)} (${Object.keys(out.states).length} situations, sign-up ${out.signUp.taps} taps)`); process.exit(0); }
  if (!fs.existsSync(file)) { console.log(`club-baseline: SKIPPED for ${engine} (no recorded baseline for this engine; record on the clean base with CLUB_BASELINE=write)`); process.exit(0); }
  const base = JSON.parse(fs.readFileSync(file, 'utf8'));
  // 31 Dec 2026, deliberate and stricter: the baseline also allowed Google Fonts. The fonts are now in the app, so only its own host may be asked.
  const ownHostOnly = hosts => JSON.stringify(hosts) === JSON.stringify(['shred.local']);
  check('sign-up: the same number of taps and the same first screen', out.signUp.taps === base.signUp.taps && out.signUp.firstScreen === base.signUp.firstScreen && JSON.stringify(out.signUp.firstButtons) === JSON.stringify(base.signUp.firstButtons), `${out.signUp.taps} vs ${base.signUp.taps}`);
  check('sign-up: no new host is contacted', ownHostOnly(out.signUp.hosts), out.signUp.hosts.join(' '));
  for (const [name, was] of Object.entries(base.states)) {
    const is = out.states[name], diff = k => JSON.stringify(is[k]) === JSON.stringify(was[k]);
    check(`${name}: tabs in the same order (${was.tabs.join(', ')})`, diff('tabs'), is.tabs);
    check(`${name}: the same top controls`, diff('top'), is.top);
    check(`${name}: Home shows the same words, cards and buttons`, diff('home'), `${is.home.words} | ${is.home.buttons.filter(x => !was.home.buttons.includes(x)).join(', ')}`);
    check(`${name}: Me shows the same words, cards and buttons`, diff('me'), `new cards: ${is.me.cards.filter(x => !was.me.cards.includes(x)).join(', ')} new buttons: ${is.me.buttons.filter(x => !was.me.buttons.includes(x)).join(', ')}`);
    check(`${name}: Training shows the same words and cards`, diff('train'), is.train.cards.filter(x => !was.train.cards.includes(x)).join(', '));
    check(`${name}: the same taps to each core action`, diff('taps'), JSON.stringify(is.taps));
    check(`${name}: the leaderboard is shown under its original condition (${was.boardShown ? 'shown' : 'hidden'})`, diff('boardShown'));
    check(`${name}: "Change today's session" offered as before`, diff('changeOffered'));
    check(`${name}: no new storage key, no new key in the member's state`, diff('storageKeys') && diff('stateKeys'), [...is.storageKeys.filter(x => !was.storageKeys.includes(x)), ...is.stateKeys.filter(x => !was.stateKeys.includes(x))].join(', '));
    check(`${name}: no new host contacted and no community file fetched`, ownHostOnly(is.hosts) && !is.modulesAfterStart.some(u => /\/community\//.test(u)), is.modulesAfterStart.filter(u => /community/.test(u)).join(' '));
    check(`${name}: no page error that was not there before`, is.pageErrors.length <= was.pageErrors.length, is.pageErrors.join(' | '));
  }
  console.log(fails ? `\nclub-baseline: ${fails} difference(s) from the recorded baseline` : `\nclub-baseline: identical to the recorded baseline (${engine}, ${Object.keys(base.states).length} situations)`);
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
