// First open (25 Dec 2026): the Welcome screen answers a new person's first taps before the app has arrived.
// Run: node tests/first-open-ui.cjs      SHRED_ROOT=<dir> checks another copy of the app (the published copy).
//
// A real browser. The app's main file (js/app.js) is HELD by this test until it says "release", which is what a slow
// connection does to a new person: the page and the small start file (js/first-open.js) are there, the app is not.
//
//  A  held: the start file is running, the app is not; the look is already the final one.
//  B  "Build my plan" opens the first question at once; a choice, a name and an age work; the under-13 line is the
//     app's own wording; "Next" checks the answers and shows the next question; the choice there is held, in words.
//  C  released: the app presses the held taps itself. What was typed is still there, the step moves on, the answers
//     are saved, and the finished sign-up equals a sign-up made with no early taps at all.
//  D  "Try something now" and "Sign in" tapped early end in the same place as the same taps made after the app is up.
//  E  nobody else is touched: a returning person, a link to a particular place and a half-finished sign-up all start
//     as before.
const path = require('path'), fs = require('fs');
const { launch, fixClock } = require('./browser.cjs');
const { signUp } = require('./lib/signup.cjs');
const ROOT = process.env.SHRED_ROOT || path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
const KEY = 'shred_qk_v1';
let fails = 0, n = 0; const check = (name, ok, got) => { n++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : `  — ${String(got ?? '').slice(0, 500)}`}`); if (!ok) fails++; };

(async () => {
  const PERSON = await import('file://' + path.join(ROOT, 'js/person.js'));
  const FO = fs.readFileSync(path.join(ROOT, 'js/first-open.js'), 'utf8');
  // The waiting line, read from the file under test. The published copy has its spacing removed and its quotes
  // changed, so the pattern allows both spellings.
  const WAIT_TEXT = /WAIT_TEXT\s*=\s*(['"])(.*?)\1/.exec(FO)?.[2];
  if (!WAIT_TEXT) { console.log('FAIL the waiting line could not be read from js/first-open.js'); process.exit(1); }
  const b = await launch(), errs = [];
  /** A page on the app. hold: js/app.js is not answered until release() is called. */
  async function open({ hold = false, query = '', seed = null, short = true } = {}) {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', timezoneId: 'Asia/Dubai', locale: 'en-GB' });
    await fixClock(c);
    let release; const gate = hold ? new Promise(r => { release = r; }) : null;
    await c.route('https://shred.local/**', async r => {
      let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html';
      const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
      if (gate && u === '/js/app.js') await gate;
      r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' } }).catch(() => {});
    });
    await c.route(/supabase\.co|fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, body: '' }));
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    // The launch switch lives under its own key, so a new person with the short sign-up switched on is still "new".
    if (short) await p.addInitScript(() => localStorage.setItem('shred_launch_flags_v1', JSON.stringify({ shortPlan: true })));
    if (seed) await p.addInitScript(s => { for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v); }, seed);
    await p.goto('https://shred.local/' + query, { waitUntil: hold ? 'commit' : 'load' });
    if (hold) await p.waitForFunction(() => window.__firstOpen, null, { timeout: 30000 });
    else await p.waitForFunction(() => window.__shred, null, { timeout: 60000 });
    const up = async () => { release?.(); await p.waitForFunction(() => window.__shred && window.__firstOpen?.state().active === false, null, { timeout: 60000 }); await p.waitForTimeout(300); };
    return { c, p, up };
  }
  const fo = p => p.evaluate(() => window.__firstOpen?.state());
  const shown = p => p.evaluate(() => [...document.querySelectorAll('#welcome > .ob')].filter(e => !e.hidden).map(e => e.id));
  const store = p => p.evaluate(k => JSON.parse(localStorage.getItem(k) || 'null'), KEY);
  /** Where the person is: for comparing an early tap with the same tap made after the app is up. */
  const place = p => p.evaluate(() => ({ welcome: !document.querySelector('#welcome').hidden, steps: [...document.querySelectorAll('#welcome > .ob')].filter(e => !e.hidden).map(e => e.id), screen: document.querySelector('.screen.on')?.id || null,
    quick: !document.querySelector('#qkStart').hidden, start: !document.querySelector('#obStart').hidden, pressed: [...document.querySelectorAll('#qkStart [aria-pressed=true]')].map(e => e.dataset.qsIntent || e.dataset.qsMin || e.id),
    mins: !document.querySelector('#qkStartMins').hidden, hint: document.querySelector('#qkStartHint').textContent.trim(), wait: !!document.querySelector('#firstOpenWait') }));

  try {
    // ---------- A · held ----------
    const A = await open({ hold: true }), p = A.p;
    const a0 = await p.evaluate(() => ({ app: !!window.__shred, st: window.__firstOpen.state(), theme: document.documentElement.getAttribute('data-qk-theme'), css: !!document.getElementById('studioCss'), welcome: !document.querySelector('#welcome').hidden }));
    check('A the start file is running and the app is not', a0.st.active === true && a0.app === false && a0.welcome, JSON.stringify(a0));
    check('A the final look is already on (attribute and stylesheet)', a0.theme === 'studio' && a0.css, JSON.stringify(a0));

    // ---------- B · the first question works before the app ----------
    await p.click('#obMake');
    check('B "Build my plan" opens the first question at once', (await shown(p)).join() === 'obAbout' && !(await p.evaluate(() => !!window.__shred)), (await shown(p)).join());
    check('B the question is drawn: three ways to describe yourself and an age box', await p.evaluate(() => document.querySelectorAll('#aboutYou [data-about=gender]').length >= 3 && !!document.querySelector('#aboutYears')));
    await p.click('#aboutYou [data-about=gender][data-val=woman]');
    check('B a choice is taken', await p.evaluate(() => document.querySelector('#aboutYou [data-val=woman]').getAttribute('aria-pressed') === 'true'));
    await p.fill('#aboutName', 'Hana');
    await p.fill('#aboutYears', '12'); await p.locator('#aboutYears').blur(); await p.waitForTimeout(80);
    const u13 = await p.evaluate(() => ({ hidden: document.querySelector('#aboutErr').hidden, text: document.querySelector('#aboutErr').textContent }));
    check('B under 13 is told so, in the app\'s own words, before the app is here', !u13.hidden && u13.text === PERSON.UNDER13_TEXT, JSON.stringify(u13));
    await p.fill('#aboutYears', '31'); await p.locator('#aboutYears').blur(); await p.waitForTimeout(80);
    check('B a valid age clears that line and keeps the choice', await p.evaluate(() => document.querySelector('#aboutErr').hidden && document.querySelector('#aboutYou [data-val=woman]').getAttribute('aria-pressed') === 'true' && document.querySelector('#aboutYears').value === '31'));
    check('B nothing is saved by the start file', (await store(p)) === null);
    await p.click('#aboutNext');
    const r1 = await p.evaluate(() => ({ steps: [...document.querySelectorAll('#welcome > .ob')].filter(e => !e.hidden).map(e => e.id), routes: [...document.querySelectorAll('#obAreas [data-main]')].map(e => e.dataset.main), app: !!window.__shred, st: window.__firstOpen.state() }));
    check('B "Next" with the answers given shows the next question ("main focus") at once, still before the app', r1.steps.join() === 'obRoute' && r1.routes.join() === 'lose,muscle,strength,sport,well,recomp,rehab' /* 27 Dec 2026 (QK approved the new flow) */ && !r1.app && r1.st.steps.join() === '#aboutNext', JSON.stringify(r1));
    check('B …and still nothing is saved: the app saves when it arrives', (await store(p)) === null);
    await p.click('#obAreas [data-main=lose]');
    const held = await p.evaluate(() => ({ wait: document.querySelector('#firstOpenWait')?.textContent, busy: document.querySelector('#obAreas [data-main=lose]').getAttribute('aria-busy'), role: document.querySelector('#firstOpenWait')?.getAttribute('role'), st: window.__firstOpen.state() }));
    check('B the focus choice is held and says so in words', held.wait === WAIT_TEXT && held.busy === 'true' && held.role === 'status' && /data-main="lose"/.test(held.st.pending || '') && (await shown(p)).join() === 'obRoute', JSON.stringify(held));

    // ---------- C · released ----------
    await A.up();
    const c1 = await p.evaluate(() => ({ steps: [...document.querySelectorAll('#welcome > .ob')].filter(e => !e.hidden).map(e => e.id), wait: !!document.querySelector('#firstOpenWait'), busy: !!document.querySelector('#welcome [aria-busy]'), progress: !document.querySelector('#obProgress').hidden, back: !document.querySelector('#obBack').hidden }));
    check('C the app pressed the held taps: past "main focus", with its counter and Back', c1.steps.length === 1 && !['obAbout', 'ob2', 'obRoute'].includes(c1.steps[0]) && !c1.wait && !c1.busy && c1.progress && c1.back, JSON.stringify(c1));
    const s1 = await store(p);
    check('C the answers given early are the ones saved', s1?.profile?.name === 'Hana' && s1.profile.gender === 'woman' && s1.profile.age === 31 && s1.profile.ageBand === '18+' && s1.profile.aboutDone === true, JSON.stringify(s1?.profile).slice(0, 300));
    await A.c.close();

    // "Next" with nothing answered, before the app: the app's own line, and no step change.
    const M = await open({ hold: true }); await M.p.click('#obMake'); await M.p.click('#aboutNext');
    const m0 = await M.p.evaluate(() => ({ hidden: document.querySelector('#aboutErr').hidden, text: document.querySelector('#aboutErr').textContent, steps: [...document.querySelectorAll('#welcome > .ob')].filter(e => !e.hidden).map(e => e.id), st: window.__firstOpen.state() }));
    check('C "Next" with nothing answered: told what is needed in the app\'s own words, and stays', !m0.hidden && m0.text === PERSON.ABOUT_NEED.both && m0.steps.join() === 'obAbout' && !m0.st.steps.length, JSON.stringify(m0));
    await M.p.click('#aboutYou [data-about=gender][data-val=man]'); await M.p.fill('#aboutYears', '9'); await M.p.click('#aboutNext');
    const m1 = await M.p.evaluate(() => ({ text: document.querySelector('#aboutErr').textContent, steps: [...document.querySelectorAll('#welcome > .ob')].filter(e => !e.hidden).map(e => e.id), st: window.__firstOpen.state() }));
    check('C under 13 cannot pass "Next" before the app either', m1.text === PERSON.UNDER13_TEXT && m1.steps.join() === 'obAbout' && !m1.st.steps.length, JSON.stringify(m1));
    await M.up(); check('C …and nothing about that child is saved when the app arrives', !(await store(M.p))?.profile?.age && !(await store(M.p))?.profile?.aboutDone, JSON.stringify((await store(M.p))?.profile).slice(0, 200)); await M.c.close();

    // The full sign-up (short path switched off): the step after About is the app's, so "Next" is held.
    const F = await open({ hold: true, short: false }); await F.p.click('#obMake'); await F.p.click('#aboutYou [data-about=gender][data-val=woman]'); await F.p.fill('#aboutYears', '31'); await F.p.click('#aboutNext');
    const f0 = await F.p.evaluate(() => ({ wait: document.querySelector('#firstOpenWait')?.textContent, steps: [...document.querySelectorAll('#welcome > .ob')].filter(e => !e.hidden).map(e => e.id), st: window.__firstOpen.state() }));
    check('C full sign-up: "Next" is held, in words', f0.wait === WAIT_TEXT && f0.steps.join() === 'obAbout' && f0.st.pending === 'aboutNext', JSON.stringify(f0));
    await F.up(); check('C …and goes on to height and weight when the app arrives', (await shown(F.p)).join() === 'obBody', (await shown(F.p)).join()); await F.c.close();

    // The whole sign-up, three ways: no early taps; early taps up to an age still being typed; early taps through
    // "main focus". The helper's taps that were already made before the app arrived are skipped in the early runs.
    const WHO = { route: 'physical', gender: 'woman', age: 31, name: 'Hana', short: true };
    const pick = s => s && { profile: Object.fromEntries(['name', 'gender', 'age', 'ageBand', 'sex', 'sexGiven', 'aboutDone', 'signedUp', 'area', 'focus', 'goal', 'trainPlace', 'limitationNone'].map(k => [k, s.profile?.[k]])), days: s.plan?.days, program: s.program?.id ?? s.program ?? null };
    const skipping = (pg, done) => new Proxy(pg, { get: (t, k) => (k === 'click' || k === 'fill' ? async (sel, ...a) => (done.includes(sel) ? undefined : t[k](sel, ...a)) : typeof t[k] === 'function' ? t[k].bind(t) : t[k]) });
    const N = await open({}); await signUp(N.p, WHO); await N.p.waitForTimeout(600); const plain = pick(await store(N.p)); const plainPlace = await place(N.p); await N.c.close();
    const E = await open({ hold: true }); await E.p.click('#obMake'); await E.p.fill('#aboutName', 'Hana'); await E.p.click('#aboutYou [data-about=gender][data-val=woman]');
    await E.p.fill('#aboutYears', '31'); // still in the box: not left, so not yet an answer
    await E.up();
    const typed = await E.p.evaluate(() => ({ years: document.querySelector('#aboutYears').value, name: document.querySelector('#aboutName').value, pressed: document.querySelector('#aboutYou [data-val=woman]').getAttribute('aria-pressed'), steps: [...document.querySelectorAll('#welcome > .ob')].filter(e => !e.hidden).map(e => e.id), progress: !document.querySelector('#obProgress').hidden }));
    check('C an age still being typed, the name and the choice survive the app arriving', typed.years === '31' && typed.name === 'Hana' && typed.pressed === 'true' && typed.steps.join() === 'obAbout' && typed.progress, JSON.stringify(typed));
    await signUp(skipping(E.p, ['#obMake']), WHO); await E.p.waitForTimeout(600);
    const early = pick(await store(E.p)), earlyPlace = await place(E.p); await E.c.close();
    check('C a sign-up begun early ends with the same person and plan as one begun late', plain?.profile?.signedUp !== undefined && JSON.stringify(early) === JSON.stringify(plain), `early ${JSON.stringify(early)} plain ${JSON.stringify(plain)}`);
    check('C …and on the same screen', JSON.stringify(earlyPlace) === JSON.stringify(plainPlace), `early ${JSON.stringify(earlyPlace)} plain ${JSON.stringify(plainPlace)}`);
    const G = await open({ hold: true }); await G.p.click('#obMake'); await G.p.fill('#aboutName', 'Hana'); await G.p.click('#aboutYou [data-about=gender][data-val=woman]'); await G.p.fill('#aboutYears', '31');
    await G.p.click('#aboutNext'); await G.p.click('#obAreas [data-main=lose]'); await G.up();
    await signUp(skipping(G.p, ['#obMake', '#aboutName', '#aboutYou [data-about=gender][data-val=woman]', '#aboutYears', '#aboutNext', '#obAreas [data-main=lose]']), WHO); await G.p.waitForTimeout(600);
    const far = pick(await store(G.p)), farPlace = await place(G.p); await G.c.close();
    check('C a sign-up taken through "main focus" before the app ends the same too', JSON.stringify(far) === JSON.stringify(plain) && JSON.stringify(farPlace) === JSON.stringify(plainPlace), `early ${JSON.stringify(far)} ${JSON.stringify(farPlace)} plain ${JSON.stringify(plain)} ${JSON.stringify(plainPlace)}`);

    // ---------- D · the other two buttons ----------
    for (const [name, taps] of [['"Try something now", then a choice', ['#obExplore', '#qkStart [data-qs-intent=quiet]']], ['"Try something now" alone', ['#obExplore']], ['"Sign in"', ['#obSignIn']]]) {
      const L = await open({}); for (const t of taps) { await L.p.click(t); await L.p.waitForTimeout(150); } await L.p.waitForTimeout(700); const late = await place(L.p); await L.c.close();
      const H = await open({ hold: true }); for (const t of taps) { await H.p.click(t); await H.p.waitForTimeout(80); }
      const before = await place(H.p);
      if (taps[0] === '#obExplore') check(`D ${name}: the choices show at once`, before.quick && !before.start, JSON.stringify(before));
      if (taps.length > 1 || taps[0] === '#obSignIn') check(`D ${name}: the tap the app must answer is held, in words`, before.wait && before.welcome, JSON.stringify(before));
      await H.up(); await H.p.waitForTimeout(700); const after = await place(H.p); await H.c.close();
      check(`D ${name}: tapped early, it ends where the same taps end after the app is up`, JSON.stringify(after) === JSON.stringify(late), `early ${JSON.stringify(after)} late ${JSON.stringify(late)}`);
    }

    // ---------- E · nobody else is touched ----------
    const S0 = await open({}); await signUp(S0.p, WHO); await S0.p.waitForTimeout(600);
    const saved = await S0.p.evaluate(() => Object.fromEntries(Object.keys(localStorage).map(k => [k, localStorage.getItem(k)]))); await S0.c.close();
    const R = await open({ hold: true, seed: saved });
    const r0 = await R.p.evaluate(() => ({ st: window.__firstOpen.state(), theme: document.documentElement.getAttribute('data-qk-theme'), welcome: !document.querySelector('#welcome').hidden, app: !!window.__shred, home: document.querySelector('.screen.on')?.id, tabs: !!document.querySelector('.tabs nav')?.getClientRects().length }));
    check('E a returning person: no early sign-up taps, and the final look', r0.st.active === false && r0.st.readyAt === null && r0.theme === 'studio', JSON.stringify(r0));
    check('E a returning person never sees the Welcome screen: it is off before the app is here, Home\'s frame shows', !r0.welcome && !r0.app && r0.st.hidWelcome === true && r0.home === 'today' && r0.tabs, JSON.stringify(r0));
    const back = await R.p.evaluate(() => { const did = window.__firstOpen.notJoined(); return { did, welcome: !document.querySelector('#welcome').hidden, again: window.__firstOpen.notJoined() }; });
    check('E if the app disagreed, Welcome goes back (once)', back.did === true && back.welcome && back.again === false, JSON.stringify(back));
    await R.up(); check('E …and Home opens as before', await R.p.evaluate(() => document.querySelector('#welcome').hidden && document.querySelector('.screen.on')?.id === 'today')); await R.c.close();
    const X = await open({ hold: true, seed: { [KEY]: JSON.stringify({ profile: {}, sessions: [] }) } });
    const x0 = await X.p.evaluate(() => ({ st: window.__firstOpen.state(), welcome: !document.querySelector('#welcome').hidden }));
    check('E something saved but never joined: Welcome stays, and the taps are left to the app', x0.welcome && x0.st.hidWelcome === false && x0.st.active === false, JSON.stringify(x0)); await X.up();
    check('E …and the app keeps Welcome up for them', await X.p.evaluate(() => !document.querySelector('#welcome').hidden)); await X.c.close();
    const U = await open({ hold: true, seed: { [KEY]: '{not json' } });
    const u0 = await U.p.evaluate(() => ({ st: window.__firstOpen.state(), welcome: !document.querySelector('#welcome').hidden }));
    check('E an unreadable record: the page is left as written', u0.welcome && u0.st.hidWelcome === false && u0.st.active === false, JSON.stringify(u0)); await U.up(); await U.c.close();
    const Q = await open({ hold: true, query: '?tab=food' });
    check('E a link to a particular place is left to the app', (await fo(Q.p)).active === false); await Q.up(); await Q.c.close();
    const D = await open({ hold: true, seed: { shred_signup_draft: JSON.stringify({ v: 1, owner: null, route: 'physical', screen: 'obRoute', answers: {} }) } });
    check('E a half-finished sign-up is left to the app', (await fo(D.p)).active === false); await D.up(); await D.c.close();
    const C = await open({ hold: true, query: '?qkTheme=classic' });
    const c0 = await C.p.evaluate(() => ({ st: window.__firstOpen.state(), theme: document.documentElement.getAttribute('data-qk-theme'), css: !!document.getElementById('studioCss') }));
    check('E the classic look asked for by name: no Studio attribute or stylesheet, early taps still served', c0.st.active === true && c0.theme === null && !c0.css, JSON.stringify(c0)); await C.up(); await C.c.close();

    check('no JavaScript errors', errs.length === 0, errs.slice(0, 3).join(' | '));
  } catch (e) { check('the test ran to its end', false, e.stack || e.message); }
  await b.close();
  console.log(fails ? `first-open-ui: ${fails} FAILED of ${n}` : `first-open-ui: all ${n} pass`);
  process.exit(fails ? 1 : 0);
})();
