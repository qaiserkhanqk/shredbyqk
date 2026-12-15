// Home scorecard and leaderboard screenshots at 320/375/390/430 CSS px (Home, daily wins and leaderboard brief §2, §10).
// Synthetic data only, frozen clock (Tue 15 Dec 2026 14:00 Dubai). Usage:
//   node tools/shots-home-board.cjs <out-dir> [label]
// Writes <out-dir>/<label>-<scenario>-<width>.png and <out-dir>/<label>-boxes.json (true bounding boxes of the score
// card, the Today card and its button, so a reviewer can check "visible in the first screen" with numbers, not just
// "the element exists").
const { launch, finishSignUp } = require('../tests/browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const OUT = path.resolve(process.argv[2] || 'docs/test-logs/home-wins'), LABEL = process.argv[3] || 'after';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.glb': 'model/gltf-binary' };
const NOW = new Date('2026-12-15T14:00:00+04:00').getTime(), DAY = 864e5;
const dk = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

// Scenario "active": a member a few weeks in with steps, check-ins, food and two sessions this week. "new": just signed up.
function seed(S, kind) {
  if (kind === 'new') return S;
  const sessions = [];
  for (const d of [1, 3, 8, 10, 12]) sessions.push({ at: NOW - d * DAY, ex: 'squat', reps: 10, good: 9, sets: 3, kg: 60 });
  sessions.push({ at: NOW - 2 * 3600e3, ex: 'squat', reps: 10, good: 10, sets: 3, kg: 62 });
  const steps = {}; for (let d = 1; d < 8; d++) steps[dk(NOW - d * DAY)] = 6500 + d * 400;
  const readiness = []; for (let d = 1; d < 6; d++) readiness.push({ at: NOW - d * DAY + 3600e3, sleepH: 7, sleepQ: 3, fatigue: 3, stress: 3, soreness: 3 });
  return { ...S, sessions: [...(S.sessions || []), ...sessions], readiness, food: { ...(S.food || {}), steps }, profile: { ...S.profile, startedAt: NOW - 30 * DAY } };
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await launch(), boxes = {};
  for (const kind of ['new', 'active']) for (const w of [320, 375, 390, 430]) {
    const c = await b.newContext({ viewport: { width: w, height: 700 }, serviceWorkers: 'block', deviceScaleFactor: 2 });
    await c.route('https://shred.local/**', r => { let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html'; const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); });
    await c.route(/supabase\.co|fonts\.(googleapis|gstatic)/, r => r.fulfill({ status: 200, body: '' }));
    const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.clock.install({ time: new Date(NOW) });
    await p.goto('https://shred.local/'); await p.waitForTimeout(700);
    for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p, { route: 'physical' }); await p.waitForTimeout(300); }
    if (kind !== 'new') {
      await p.evaluate(([k, f]) => { const S = JSON.parse(localStorage.getItem('shred_qk_v1')); localStorage.setItem('shred_qk_v1', JSON.stringify(eval(f)(S, k))); }, [kind, `(${seed.toString()})`.replace(/NOW/g, NOW).replace(/DAY/g, DAY).replace(/dk\(/g, `(${dk.toString()})(`)]);
      await p.reload(); await p.waitForTimeout(900);
    }
    await p.click('.tabs [data-tab=today]').catch(() => {}); await p.waitForTimeout(500);
    await p.evaluate(() => scrollTo(0, 0));
    await p.screenshot({ path: path.join(OUT, `${LABEL}-home-${kind}-${w}.png`) });
    boxes[`${kind}-${w}`] = await p.evaluate(() => {
      const r = s => { const e = document.querySelector(s); if (!e || !e.offsetParent) return null; const b = e.getBoundingClientRect(); return { top: Math.round(b.top), bottom: Math.round(b.bottom), left: Math.round(b.left), right: Math.round(b.right) }; };
      return { viewport: innerHeight, scrollWidth: document.documentElement.scrollWidth, width: innerWidth, scoreCard: r('#scoreCard'), todayCard: r('#todayCard'), startBtn: r('#hwStart') || r('#tcBtn'), nav: r('nav.tabs') || r('.tabs') };
    });
    boxes[`${kind}-${w}`].errors = errs.slice(0, 5);
    // The leaderboard from Progress (no coach connected in these synthetic runs: private mode).
    await p.evaluate(() => document.querySelector('[data-go=board]')?.click()); await p.waitForTimeout(500);
    if (!(await p.isVisible('#board').catch(() => false))) { await p.click('.tabs [data-tab=progress]').catch(() => {}); await p.waitForTimeout(300); await p.evaluate(() => document.querySelector('[data-go=board]')?.click()); await p.waitForTimeout(500); }
    await p.evaluate(() => scrollTo(0, 0));
    await p.screenshot({ path: path.join(OUT, `${LABEL}-board-${kind}-${w}.png`) });
    await c.close();
  }
  fs.writeFileSync(path.join(OUT, `${LABEL}-boxes.json`), JSON.stringify(boxes, null, 1));
  await b.close();
  console.log('wrote', OUT);
})().catch(e => { console.error(e); process.exit(1); });
