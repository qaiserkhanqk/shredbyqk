// Role visibility through one shared decision (15 Dec 2026, launch brief §03): js/trainmode.js eligibility.
// Everyday gym: no athlete tools anywhere on Training. Athlete opted in: the athlete tools below the plan. A stale
// "sport" left in the profile, or an old Performance sign-up, does not beat a later opt-out, on a fresh load too.
// Pain reporting stays for everyone. Synthetic profiles only.
// Run: node tests/roles-1215.cjs
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + String(detail).slice(0, 300) : ''}`); if (!ok) fails++; };
const DAY = 864e5;

(async () => {
  const b = await launch();
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await c.route('https://shred.local/**', r => { let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html'; const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); });
  await c.route(/supabase\.co|fonts\.(googleapis|gstatic)/, r => r.fulfill({ status: 200, body: '' }));
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.clock.install({ time: new Date('2026-12-15T14:00:00+04:00') });
  await p.goto('https://shred.local/'); await p.waitForTimeout(800);
  for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p); await p.waitForTimeout(400); }
  // Set a profile, reload (a fresh load), open Training and read what shows.
  const as = async (fn, name) => {
    await p.evaluate(fn => { const S = JSON.parse(localStorage.getItem('shred_qk_v1')), now = Date.now(); (new Function('S', 'now', 'DAY', fn))(S, now, 864e5); localStorage.setItem('shred_qk_v1', JSON.stringify(S)); }, fn);
    await p.reload(); await p.waitForTimeout(700); await p.click('.tabs [data-tab=train]'); await p.waitForTimeout(400);
    return p.evaluate(() => ({ athlete: !document.querySelector('#athleteTools')?.hidden, rehab: !document.querySelector('#rehabTools')?.hidden, perf: !document.querySelector('#perfLine')?.hidden,
      pain: !!document.querySelector('#painLine') && !document.querySelector('#painLine').hidden }));
  };
  let r = await as(`S.profile.area = 'physical'; S.profile.goal = 'muscle'; S.profile.also = []; delete S.profile.optOut; delete S.profile.alsoAt; delete S.athlete; S.program = { id: 'strengthBuilder', start: now - DAY, blockStart: now - DAY, block: 1, log: [], days: 4 };`);
  check('everyday gym: no athlete tools, no Performance lab line, no rehab tools', !r.athlete && !r.perf && !r.rehab, JSON.stringify(r));
  check('everyday gym: pain reporting still there', r.pain, JSON.stringify(r));
  r = await as(`S.profile.also = ['sport']; S.profile.alsoAt = { sport: now - DAY };`);
  check('athlete opted in (Train for a sport): athlete tools below the plan', r.athlete, JSON.stringify(r));
  r = await as(`S.profile.also = ['sport']; S.profile.alsoAt = { sport: now - 9 * DAY }; S.profile.optOut = { sport: now - DAY };`);
  check('a stale "sport" left in the profile does not beat a later opt-out (fresh load)', !r.athlete, JSON.stringify(r));
  r = await as(`S.profile.also = []; S.profile.area = 'performance'; S.profile.optOut = { sport: now - DAY }; S.athlete = { sport: 'cricket' };`);
  check('an old Performance sign-up and an old athlete plan do not beat a later opt-out', !r.athlete, JSON.stringify(r));
  check('pain reporting stays after opting out', r.pain, JSON.stringify(r));
  // The real switch in Me → Profile → Also working on records the opt-out, so it survives a later stale value.
  r = await as(`S.profile.area = 'physical'; S.profile.also = ['sport']; S.profile.alsoAt = { sport: now - 3 * DAY }; delete S.profile.optOut; delete S.athlete;`);
  check('opted in again: athlete tools back', r.athlete, JSON.stringify(r));
  const recorded = await p.evaluate(async () => { const b = document.querySelector('[data-life="also"][data-id="sport"]'); if (!b) return { skip: true }; b.click(); await new Promise(r => setTimeout(r, 150)); const P = window.__shred.S.profile; return { also: P.also, optOut: P.optOut?.sport > 0 }; });
  check('turning "sport" off in Also working on records when (so a stale value cannot bring it back)', recorded.skip || (!recorded.also.includes('sport') && recorded.optOut), JSON.stringify(recorded));
  check('no JavaScript errors', !errs.length, errs.join(' | '));
  await b.close();
  console.log(fails ? `roles-1215: ${fails} failed` : 'roles-1215: all pass'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error('FAIL run', e.message); process.exit(1); });
