// A reached goal is recognised, and counted as a prompt shown, only once the goal card has actually been in front of the
// client (owner's audit brief, Phase 4, 18 Dec 2026). Before: js/barrier-ui.js renderBarrier ran on every Training render,
// including the one at start-up while Home is on screen, and called recognise() and promptShown() straight away. A
// hidden Training render recorded the recognition, and two hidden renders on separate days used up the two "ignored"
// days, so the card was suppressed before the client ever saw it. Now the card is offered to the same presentation gate
// Home uses (js/usage.js presenceGate: app in front, Training showing, card on screen for 600 ms, or announced).
// Synthetic data only. Run: node tests/goal-present-1218.cjs
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + String(detail).slice(0, 400) : ''}`); if (!ok) fails++; };

(async () => {
  const b = await launch();
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await c.route('https://shred.local/**', r => { let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html'; const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); });
  await c.route(/supabase\.co|fonts\.(googleapis|gstatic)/, r => r.fulfill({ status: 200, body: '' }));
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

  // One strength goal, reached by a logged 100 kg × 5 squat two days ago. rev: which revision to seed.
  const seed = async ({ hidden = false, url = 'https://shred.local/', rev = 1 } = {}) => {
    await p.evaluate(({ h, rev }) => {
      const S = window.__shred.S, now = Date.now();
      S.sessions = [{ ex: 'squat', at: now - 2 * 864e5, kg: 100, reps: 5 }];
      S.goalRecords = [{ v: 1, id: 'g:test:squat', kind: 'strength', ex: 'squat', baseline: 90, target: 100, reps: 5, repMax: 8, units: 'kg', direction: 'up',
        start: '2026-12-01', deadline: '2027-01-31', tz: 'Asia/Dubai', source: 'client', evidence: { need: 'logged' }, status: 'active', rev,
        revs: [{ rev, at: Date.parse('2026-12-01T09:00:00+04:00'), target: 100, deadline: '2027-01-31', direction: 'up', reps: 5, repMax: 8 }], createdAt: Date.parse('2026-12-01T09:00:00+04:00'), updatedAt: Date.parse('2026-12-01T09:00:00+04:00'), audit: [] }];
      S.barrier = {}; S.goalNext = null; if (S.profile) { delete S.profile.goalReachedAt; delete S.profile.goal; }
      localStorage.setItem('shred_qk_v1', JSON.stringify(S)); sessionStorage.setItem('test_hidden', h ? '1' : '0');
    }, { h: hidden, rev });
    await p.goto(url); await p.waitForTimeout(1500);
  };
  const st = () => p.evaluate(() => {
    const S = window.__shred.S, r = (S.goalRecords || []).find(x => x.id === 'g:test:squat') || {}, el = document.getElementById('barrierCard');
    return { rev: r.rev, recognised: Object.keys(r.recognised || {}), shown: (r.prompts?.shown || []).length, audit: (r.audit || []).filter(a => a.event === 'recognised').length,
      card: !!el && !el.hidden && /reached your goal/i.test(el.textContent || ''), train: document.getElementById('train')?.classList.contains('on') };
  });

  // 1. The reproduced defect: Home on screen, Training rendered behind it, on two separate days.
  await seed();
  let s = await st();
  check('Home open, Training rendered behind it: the goal is not recognised and no prompt exposure is counted', s.recognised.length === 0 && s.shown === 0 && s.audit === 0 && !s.train, JSON.stringify(s));
  await p.clock.setSystemTime(new Date('2026-12-18T14:00:00+04:00'));
  await p.goto('https://shred.local/'); await p.waitForTimeout(1500);
  s = await st();
  check('a second hidden Training render on the next day: still zero goal exposures (not suppressed as ignored)', s.recognised.length === 0 && s.shown === 0, JSON.stringify(s));
  // 2. The first actual presentation celebrates it.
  await p.click('.tabs [data-tab=train]'); await p.waitForTimeout(1300);
  s = await st();
  check('the client opens Training and the card stays on screen: the goal card shows the win', s.card && s.train, JSON.stringify(s));
  check('…recognised once for this revision, one prompt day counted, one audit entry', s.recognised.join() === '1' && s.shown === 1 && s.audit === 1, JSON.stringify(s));
  await p.click('.tabs [data-tab=today]'); await p.waitForTimeout(300); await p.click('.tabs [data-tab=train]'); await p.waitForTimeout(1300);
  s = await st();
  check('leaving and coming back the same day: no second recognition, still one prompt day', s.recognised.join() === '1' && s.shown === 1 && s.audit === 1, JSON.stringify(s));

  // 3. The app started in the background on Training: nothing until it comes to the front.
  await seed({ hidden: true, url: 'https://shred.local/?tab=train', rev: 2 });
  s = await st();
  check('app woken in the background on Training: not recognised, no exposure', s.recognised.length === 0 && s.shown === 0, JSON.stringify(s));
  await p.evaluate(() => window.__show(true)); await p.waitForTimeout(1300);
  s = await st();
  check('the app comes to the front on Training: recognised for revision 2', s.recognised.join() === '2' && s.shown === 1, JSON.stringify(s));

  // 4. Navigation cancels: Training for a split second, then Home.
  await seed({ rev: 3 });
  await p.evaluate(() => { document.querySelector('.tabs [data-tab=train]').click(); setTimeout(() => document.querySelector('.tabs [data-tab=today]').click(), 150); }); await p.waitForTimeout(1300);
  s = await st();
  check('Training for 150 ms, then Home: not recognised, no exposure', s.recognised.length === 0 && s.shown === 0, JSON.stringify(s));
  // 5. Backgrounding cancels.
  await p.evaluate(() => { document.querySelector('.tabs [data-tab=train]').click(); setTimeout(() => window.__show(false), 150); }); await p.waitForTimeout(1300);
  s = await st();
  check('Training, then the app goes to the background within the 600 ms: not recognised', s.recognised.length === 0 && s.shown === 0, JSON.stringify(s));
  await p.evaluate(() => window.__show(true)); await p.waitForTimeout(1300);
  s = await st();
  check('…back in front on Training and left there: recognised once', s.recognised.join() === '3' && s.shown === 1, JSON.stringify(s));

  // 6. An evidence correction while the card is waiting: the set is deleted, so nothing is recognised and the card goes.
  await seed({ rev: 4 });
  await p.evaluate(() => { document.querySelector('.tabs [data-tab=train]').click(); setTimeout(() => { const S = window.__shred.S; S.sessions[0].deleted = true; window.__shred.tab('train'); }, 150); }); await p.waitForTimeout(1300);
  s = await st();
  check('the qualifying set is deleted during the wait: no recognition, no exposure, no "reached" claim on screen', s.recognised.length === 0 && s.shown === 0 && !s.card, JSON.stringify(s));

  // 7. Account change while waiting: another owner on this phone.
  await seed({ rev: 5 });
  await p.evaluate(() => { document.querySelector('.tabs [data-tab=train]').click(); setTimeout(() => { window.__shred.S.ownerUid = 'someone-else'; }, 150); }); await p.waitForTimeout(1300);
  s = await st();
  check('the account changes during the wait: the pending recognition is cancelled', s.recognised.length === 0 && s.shown === 0, JSON.stringify(s));

  check('no page errors', !errs.length, errs.join(' | '));
  await b.close();
  console.log(fails ? `goal-present: ${fails} FAILED` : 'goal-present: all pass'); process.exit(fails ? 1 : 0);
})();
