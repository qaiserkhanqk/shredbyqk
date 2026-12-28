// Retention moments on Training (15 Dec 2026, launch brief §09). Synthetic data only.
// First 60 seconds, busy day, and repeated friction: one optional "What got in the way?", one proposed change,
// Accept / Keep my plan, Undo, Not now / Don't ask again. Run: node tests/retention-1215.cjs
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + String(detail).slice(0, 300) : ''}`); if (!ok) fails++; };

(async () => {
  const b = await launch();
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await c.route('https://shred.local/**', r => { let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html'; const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); });
  await c.route(/supabase\.co|fonts\.(googleapis|gstatic)/, r => r.fulfill({ status: 200, body: '' }));
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.clock.install({ time: new Date('2026-12-15T14:00:00+04:00') });
  await p.goto('https://shred.local/'); await p.waitForTimeout(800);
  for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p); await p.waitForTimeout(400); }
  const vis = s => p.isVisible(s).catch(() => false);
  // First 60 seconds: straight after sign-up, Home shows something to do now in the first screenful, and needs no device.
  await p.click('.tabs [data-tab=today]'); await p.waitForTimeout(500);
  const first = await p.evaluate(() => { const H = innerHeight - (document.querySelector('nav')?.getBoundingClientRect().height || 0);
    const xs = [...document.querySelectorAll('#today button')].filter(x => x.offsetParent && x.getBoundingClientRect().top < H && x.getBoundingClientRect().height >= 44 && !x.closest('nav'));
    return { n: xs.length, text: xs.slice(0, 4).map(x => x.innerText.trim().split('\n')[0]), connectFirst: /^(connect|pair)/i.test(xs[0]?.innerText || '') }; });
  check('first 60 seconds: Home offers an action in the first screen, no device needed first', first.n > 0 && !first.connectFirst, JSON.stringify(first));
  await p.click('.tabs [data-tab=train]'); await p.waitForTimeout(600);
  check('busy day: "Short on time?" is a single tap away on today\'s plan', await p.evaluate(() => !!document.querySelector('#planTime [data-cap="30"]')));
  check('no question for a new account', !(await vis('#barrierCard')));
  // 17 Dec 2026 (QK master prompt rev 3, §4 and section B): deliberate change. Silence is not a miss: with nothing
  // logged the question must NOT show. It shows only after confirmed skips ("Skipping today", S.oppLog 'missed').
  // "Too tired" offers a today-only change first; a weekly change is a separate before/after preview, and the day
  // dropped is the one that keeps the others spaced (Wednesday from Mon/Wed/Fri), not simply the last one.
  // 18 Dec 2026: sign-up now really confirms the plan (brief §1C) and stamps planAcceptedAt; skips before that do not
  // count (js/opportunity.js), so the seed backdates it with the rest of the 30-day-old plan.
  const seed = skips => p.evaluate(sk => { const k = 'shred_qk_v1', S = JSON.parse(localStorage.getItem(k)); S.plan = { ...(S.plan || {}), days: [1, 3, 5], minutes: 60, setAt: Date.now() - 30 * 864e5 }; S.profile.startedAt = Date.now() - 30 * 864e5; if (S.profile.planAcceptedAt) S.profile.planAcceptedAt = Date.now() - 30 * 864e5; if (S.program) S.program.start = Date.now() - 30 * 864e5; S.sessions = []; delete S.barrier; delete S.opps;
    const keys = []; for (let i = 1; i <= 14; i++) { const d = new Date(Date.now() - i * 864e5); if ([1, 3, 5].includes(d.getDay())) keys.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`); }
    S.oppLog = sk ? keys.map(day => ({ day, id: 'plan', status: 'missed', at: Date.now() - 864e5 })) : []; localStorage.setItem(k, JSON.stringify(S)); }, skips);
  await seed(false);
  await p.reload(); await p.waitForTimeout(900); await p.click('.tabs [data-tab=train]'); await p.waitForTimeout(600);
  check('silence: two weeks with nothing logged → no question (unknown is not missed)', !(await vis('#barrierCard')));
  await seed(true);
  await p.reload(); await p.waitForTimeout(900); await p.click('.tabs [data-tab=train]'); await p.waitForTimeout(600);
  check('after missed planned sessions: one optional question, no blame', await vis('#barrierCard') && /What got in the way\?/.test(await p.innerText('#barrierCard')) && /Optional/i.test(await p.innerText('#barrierCard')) && !/streak|lazy|fail/i.test(await p.innerText('#barrierCard')));
  const before = await p.evaluate(() => JSON.stringify(JSON.parse(localStorage.getItem('shred_qk_v1')).plan));
  await p.click('#barrierCard [data-barrier="pick:energy"]'); await p.waitForTimeout(300);
  check('answer → one idea for today shown, nothing changed yet', /Take today easier/.test(await p.innerText('#barrierCard')) && await p.evaluate(b => JSON.stringify(JSON.parse(localStorage.getItem('shred_qk_v1')).plan) === b, before));
  await p.click('#barrierCard [data-barrier=forward]'); await p.waitForTimeout(300);
  check('going forward → a before and after preview, still nothing changed', /Now: Monday, Wednesday, Friday/.test(await p.innerText('#barrierCard')) && /After: Monday, Friday/.test(await p.innerText('#barrierCard')) && await p.evaluate(b => JSON.stringify(JSON.parse(localStorage.getItem('shred_qk_v1')).plan) === b, before), await p.innerText('#barrierCard'));
  await p.click('#barrierCard [data-barrier=commit]'); await p.waitForTimeout(400);
  const daysAfter = await p.evaluate(() => JSON.parse(localStorage.getItem('shred_qk_v1')).plan.days);
  check('Accept applies only that change', JSON.stringify(daysAfter) === '[1,5]', JSON.stringify(daysAfter));
  await p.click('#barrierCard [data-barrier=undo]'); await p.waitForTimeout(400);
  check('Undo puts the plan back', await p.evaluate(b => JSON.stringify(JSON.parse(localStorage.getItem('shred_qk_v1')).plan) === b, before));
  check('asked once: the question does not come straight back', !(await vis('#barrierCard [data-barrier^=pick]')));
  // "Don't ask again" path on a fresh state.
  await seed(true);
  await p.reload(); await p.waitForTimeout(900); await p.click('.tabs [data-tab=train]'); await p.waitForTimeout(600);
  await p.click('#barrierCard [data-barrier=stop]'); await p.waitForTimeout(300);
  await p.reload(); await p.waitForTimeout(900); await p.click('.tabs [data-tab=train]'); await p.waitForTimeout(600);
  check('"Don\'t ask again" is respected after a reload', !(await vis('#barrierCard')));
  // 320 px: the card's buttons fit and stay 44 px tall.
  await seed(true);
  await p.setViewportSize({ width: 320, height: 568 }); await p.reload(); await p.waitForTimeout(900); await p.click('.tabs [data-tab=train]'); await p.waitForTimeout(600);
  const box = await p.$eval('#barrierCard', e => ({ over: e.scrollWidth > e.clientWidth + 1, small: [...e.querySelectorAll('button')].filter(b => b.getBoundingClientRect().height < 44).map(b => b.innerText) }));
  check('320 px: no overflow, every button at least 44 px tall', !box.over && !box.small.length, JSON.stringify(box));
  check('no page errors', !errs.length, errs.join(' | '));
  await b.close();
  process.exit(fails ? 1 : 0);
})();
