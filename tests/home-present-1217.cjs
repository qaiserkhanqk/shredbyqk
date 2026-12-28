// Home visits and win celebrations count only once Home has been on screen (17 Dec 2026, owner's brief §5B).
// Before: every render of Home's card counted home_open and marked the newest win as celebrated, so a background
// render, opening Progress (which draws Home's card) or the day-change refresh used up a celebration nobody saw.
// Synthetic data only. Run: node tests/home-present-1217.cjs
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
  // The page can start hidden (a phone waking the app in the background): sessionStorage 'test_hidden' = '1'.
  await c.addInitScript(() => {
    window.__hid = sessionStorage.getItem('test_hidden') === '1';
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => window.__hid });
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (window.__hid ? 'hidden' : 'visible') });
    window.__show = v => { window.__hid = !v; document.dispatchEvent(new Event('visibilitychange')); };
  });
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.clock.install({ time: new Date('2026-12-17T14:00:00+04:00') });
  await p.goto('https://shred.local/'); await p.waitForTimeout(800);
  for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p, { route: 'physical' }); await p.waitForTimeout(400); }
  const st = () => p.evaluate(() => { const S = window.__shred.S, d = Object.values(S.measure?.days || {}).reduce((a, x) => ({ v: a.v + (x.home_visit || 0), o: a.o + (x.home_open || 0), c: a.c + (x.win_celebrated || 0) }), { v: 0, o: 0, c: 0 }); return { ...d, seen: (S.winsSeen || []).length, ms: S.measure?.milestones || {} }; });
  const seed = async (hidden, url = 'https://shred.local/') => {
    await p.evaluate(h => { const S = window.__shred.S; S.sessions = [{ at: Date.now() - 2 * 3600e3, ex: 'squat', reps: 8, kg: 40 }]; S.winsSeen = []; S.measure = { v: 3, days: {}, sent: {}, milestones: S.measure?.milestones || {} }; localStorage.setItem('shred_qk_v1', JSON.stringify(S)); sessionStorage.setItem('test_hidden', h ? '1' : '0'); }, hidden);
    await p.goto(url); await p.waitForTimeout(1500);
  };

  const m0 = (await st()).ms;
  check('sign-up writes its steps separately (begun, route, draft, preview, finished, accepted)', ['first_start', 'signup', 'route_selected', 'draft_saved', 'preview_shown', 'onboarding_done', 'plan_accepted'].every(k => Number.isFinite(m0[k])) && m0.signup < m0.onboarding_done, JSON.stringify(m0));

  // 1. Hidden → visible.
  await seed(true);
  let s = await st();
  check('app started in the background on Home: no visit, the win is not marked as celebrated', s.v === 0 && s.o === 0 && s.seen === 0 && s.c === 0, JSON.stringify(s));
  await p.evaluate(() => window.__show(true)); await p.waitForTimeout(1200);
  s = await st();
  check('the app comes to the front: one visit, the win celebrated once', s.v === 1 && s.seen === 1 && s.c === 1, JSON.stringify(s));
  await p.evaluate(() => { window.__show(false); window.__show(true); }); await p.waitForTimeout(1200); // a re-render within 5 minutes
  check('a quick background-and-back re-render adds nothing (same visit, win already seen)', JSON.stringify(await st()) === JSON.stringify(s), JSON.stringify(await st()));

  // 2. Opening Progress (which draws Home's card) and an immediate switch away from Home.
  await seed(false, 'https://shred.local/?tab=progress');
  s = await st();
  check('opening Progress: no Home visit and no celebration, though Home\'s card was drawn', s.v === 0 && s.o === 0 && s.seen === 0 && s.c === 0, JSON.stringify(s));
  await p.evaluate(() => { document.querySelector('.tabs [data-tab=today]').click(); setTimeout(() => document.querySelector('.tabs [data-tab=train]').click(), 100); }); await p.waitForTimeout(1200); // in the page, so a slow test machine cannot stretch the 100 ms
  s = await st();
  check('Home for a split second, then Training: not counted, not celebrated', s.v === 0 && s.seen === 0, JSON.stringify(s));
  await p.click('.tabs [data-tab=today]'); await p.waitForTimeout(1200);
  s = await st();
  check('back on Home and left there: one visit, celebrated once', s.v === 1 && s.seen === 1 && s.c === 1, JSON.stringify(s));

  // 3. Celebrations turned off: nothing is marked or counted as celebrated.
  await p.evaluate(() => { const S = window.__shred.S; S.prefs.celebrations = false; });
  await seed(false);
  s = await st();
  check('celebrations off: Home visit counted, no win marked or counted as celebrated', s.v === 1 && s.seen === 0 && s.c === 0, JSON.stringify(s));

  check('no page errors', !errs.length, errs.join(' | '));
  await b.close();
  console.log(fails ? `home-present: ${fails} FAILED` : 'home-present: all pass'); process.exit(fails ? 1 : 0);
})();
