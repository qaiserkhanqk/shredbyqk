// Squat depth on the workout list's camera path (QK's phone test, 2026-12-10): Form check on a goblet squat from the
// workout list, fed scripted side-on frames (window.__qkFormFeed, ?demo only). Two shallow reps (knee about 105°) are
// shown as "Not counted: go down to about thigh-parallel" and not counted; two deep reps (knee about 65°) count; the
// live depth meter shows under the rep line; the saved set has 2 reps.
// Run: NODE_PATH=$PWD/node_modules node tests/squatdepth-ui.cjs   (E2E_BROWSER=chromium|firefox|webkit)
const path = require('path'), fs = require('fs');
const { launch, finishSignUp } = require('./browser.cjs');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
let fails = 0; const check = (n, ok, got) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${ok ? '' : `  — ${String(got ?? '').slice(0, 300)}`}`); if (!ok) fails++; };

// Runs in the page: side-on landmarks for a knee angle (included, 180 = straight), and a scripted set of reps.
function installFeed(bottoms) {
  const rad = d => d * Math.PI / 180;
  const pose = knee => {
    const bend = (180 - knee) / 90, s = rad(Math.min(30, 25 * bend));
    const A = { x: 380, y: 520 }, shin = 110, thigh = 115, torso = 130;
    const K = { x: A.x + shin * Math.sin(s), y: A.y - shin * Math.cos(s) };
    const ta = Math.atan2(Math.cos(s), -Math.sin(s)) + rad(knee);
    const H = { x: K.x + thigh * Math.cos(ta), y: K.y + thigh * Math.sin(ta) };
    const lean = rad(Math.min(45, 40 * bend)), S = { x: H.x + torso * Math.sin(lean), y: H.y - torso * Math.cos(lean) };
    const c = (p, v = 0.95) => ({ x: p.x, y: p.y, v });
    const px = Array.from({ length: 33 }, () => c(H, 0.1));
    px[0] = c({ x: S.x + 20, y: S.y - 40 }); px[7] = c({ x: S.x + 5, y: S.y - 35 });
    px[11] = c(S); px[13] = c({ x: S.x + 20, y: S.y + 40 }); px[15] = c({ x: S.x + 30, y: S.y + 10 });
    px[23] = c(H); px[25] = c(K); px[27] = c(A); px[29] = c({ x: A.x - 10, y: A.y + 12 }); px[31] = c({ x: A.x + 40, y: A.y + 16 });
    for (const [n, f] of [[11, 12], [13, 14], [15, 16], [23, 24], [25, 26], [27, 28], [29, 30], [31, 32], [7, 8]]) px[f] = { ...px[n], v: 0.3 };
    return px;
  };
  // Timeline (ms): 2 s standing, then each rep 1.5 s down, 0.3 s hold, 1 s up, 0.8 s standing.
  const steps = [[2000, 178, 178]];
  for (const b of bottoms) steps.push([1500, 178, b], [300, b, b], [1000, b, 178], [800, 178, 178]);
  const total = steps.reduce((a, s) => a + s[0], 0);
  let t0 = null;
  window.__qkFeedDone = false;
  window.__qkFormFeed = now => {
    if (t0 == null) t0 = now;
    let e = now - t0; if (e >= total) { window.__qkFeedDone = true; return pose(178); }
    for (const [d, a, b] of steps) { if (e < d) return pose(a + (b - a) * (e / d)); e -= d; }
    return pose(178);
  };
  // Every text the rep line showed during the set.
  window.__repLines = [];
  new MutationObserver(() => { const t = document.querySelector('#repLine')?.textContent; if (t && window.__repLines.at(-1) !== t) window.__repLines.push(t); })
    .observe(document.querySelector('#repLine'), { childList: true, characterData: true, subtree: true });
}

(async () => {
  const b = await launch(), c = await b.newContext({ viewport: { width: 400, height: 860 }, serviceWorkers: 'block' });
  await c.route('https://shred.local/**', r => {
    let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html';
    const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } });
  });
  await c.route(/supabase\.co|fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, body: '' }));
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  const camErrs = []; p.on('console', m => { if (m.type() === 'error' && /\[cam\]/.test(m.text())) camErrs.push(m.text()); });
  const state = () => p.evaluate(() => JSON.parse(localStorage.getItem('shred_qk_v1')));
  try {
    await p.goto('https://shred.local/?demo'); await p.waitForSelector('#welcome', { state: 'visible', timeout: 20000 }).catch(() => {});
    for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p); await p.waitForTimeout(400); }
    await p.waitForFunction(() => localStorage.getItem('shred_qk_v1'), null, { timeout: 20000 });
    await p.evaluate(() => { const S = JSON.parse(localStorage.getItem('shred_qk_v1')); S.prefs = { ...(S.prefs || {}), checkin: false, logMode: 'quick' }; localStorage.setItem('shred_qk_v1', JSON.stringify(S)); });
    await p.reload(); await p.waitForTimeout(1500);
    await p.evaluate(() => window.__shred.openWorkLog(['gobletSquat'])); await p.waitForTimeout(800);
    check('the workout list shows the goblet squat with a Form check button', await p.isVisible('#wlList [data-wlcam="gobletSquat"]'));
    await p.evaluate(installFeed, [105, 104, 65, 62]);
    await p.click('#wlList [data-wlcam="gobletSquat"]');
    await p.waitForFunction(() => window.__qkFeedDone, null, { timeout: 40000 });
    await p.waitForTimeout(800);
    const reps = (await p.textContent('#repNum')).trim(), lines = await p.evaluate(() => window.__repLines);
    check('shallow reps (knee about 105°) are shown as "Not counted: go down to about thigh-parallel"', lines.filter(l => /^Not counted: go down to about thigh-parallel/.test(l)).length >= 1, lines.join(' | '));
    check('only the two deep reps (knee about 65°) count', reps === '2', `reps ${reps}; lines: ${lines.join(' | ')}`);
    check('a counted deep rep reads "Rep 1"/"Rep 2" on the rep line', lines.some(l => /^Rep 2\b/.test(l)), lines.join(' | '));
    check('the live depth meter shows under the rep line', await p.isVisible('#depthMeter'));
    const meter = await p.textContent('#depthMeter');
    check('the depth meter talks in "about" degrees or says depth reached', /Depth reached|about \d+°/.test(meter), meter);
    await p.evaluate(() => document.querySelector('#endLive').click()); await p.waitForTimeout(800);
    check('ending the set shows the summary', await p.isVisible('#summary'));
    const S = await state(), set = (S.sessions || []).filter(s => s.ex === 'gobletSquat').at(-1);
    check('the saved goblet squat set has 2 reps', set?.reps === 2, JSON.stringify(set));
    await p.evaluate(() => document.querySelector('#doneBtn').click()); await p.waitForTimeout(400);
    check('Done returns to the workout list', await p.isVisible('#wlList'));
  } catch (e) { check('ran without throwing', false, e.stack); }
  check('no page errors', !errs.length, errs.join(' | '));
  check('the camera loop logged no frame errors', !camErrs.length, camErrs.slice(0, 3).join(' | '));
  await b.close(); console.log(fails ? `squatdepth-ui: ${fails} FAILED` : 'squatdepth-ui: all pass'); process.exitCode = fails ? 1 : 0;
})();
