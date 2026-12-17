// 3D Lab with Apple 3D pose (js/body3d.js + js/lab-ui.js), end to end in a real browser with a stand-in native plugin:
//  1. On an iPhone where Apple 3D pose is available, one side-on video is enough: the result names the engine
//     ("Apple 3D pose"), shows confidence words, marks the front-view knee angle as a rough estimate, and shows no
//     rotation rows. A "Record with Apple 3D" button appears.
//  2. When Apple's pose can't follow the body, the lab falls back to the 2D camera method and says so.
//  3. On the web (no plugin), nothing changes: no record button, engine "2D camera".
// Run: node tests/body3d-lab.cjs   (E2E_BROWSER=chromium|firefox|webkit)
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), FIX = path.join(ROOT, 'tests/fixtures/video');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.webm': 'video/webm' };
let fails = 0, count = 0;
const check = (name, ok, detail = '') => { count++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + String(detail).slice(0, 400) : ''}`); if (!ok) fails++; };

/** What the native plugin would send for a side-on squat: Apple's 17 joints, camera-relative metres, gravity. */
function appleClip() {
  const frames = [], rad = d => (d * Math.PI) / 180;
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mul = (a, k) => a.map(v => v * k);
  const C = [-3.5, 1.0, 0]; // camera on the athlete's right, level, looking at them (+X); camera axes: x = +Z, y = up, z = -X
  const cam = p => [p[2] - C[2], p[1] - C[1], -(p[0] - C[0])];
  for (let i = 0; i < 150; i++) {
    const t = i / 30, k = 5 + 50 * (1 - Math.cos((2 * Math.PI * t) / 2.5)), s = 0.4 * k, th = 0.6 * k, tau = 0.35 * k, J = {};
    for (const [side, x] of [['left', 0.11], ['right', -0.11]]) {
      const A = [x, 0.08, 0], K = add(A, mul([0, Math.cos(rad(s)), Math.sin(rad(s))], 0.43)), H = add(K, mul([0, Math.cos(rad(th)), -Math.sin(rad(th))], 0.45));
      J[`${side}Ankle`] = A; J[`${side}Knee`] = K; J[`${side}Hip`] = H;
    }
    const root = mul(add(J.leftHip, J.rightHip), 0.5), up = [0, Math.cos(rad(tau)), Math.sin(rad(tau))];
    J.root = root; J.spine = add(root, mul(up, 0.25)); J.centerShoulder = add(root, mul(up, 0.5)); J.centerHead = add(J.centerShoulder, mul(up, 0.2)); J.topHead = add(J.centerHead, mul(up, 0.12));
    for (const [side, x] of [['left', 0.18], ['right', -0.18]]) { const S = add(J.centerShoulder, [x, 0, 0]); J[`${side}Shoulder`] = S; J[`${side}Elbow`] = add(S, [0, -0.28, 0.05]); J[`${side}Wrist`] = add(J[`${side}Elbow`], [0, -0.05, 0.26]); }
    frames.push({ t: i / 30, c: 0.9, j: Object.fromEntries(Object.entries(J).map(([n, p]) => [n, cam(p)])) });
  }
  return { engine: 'apple-vision-3d', frames, fps: 30, depthFrames: 150, lidar: true, fromCamera: false, heightMeasured: true, bodyHeight: 1.75, gravity: [0, -1, 0], tiltDeg: 0 };
}

// Stand-in 2D pose model for the fallback path (a still side-on person, enough for a result).
const FAKE = () => {
  const pose = () => { const L = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, z: 0, visibility: 0.9 })); const put = (i, x, y) => { L[i] = { x, y, z: 0, visibility: 0.95 }; L[i + 1] = { x: x + 0.02, y, z: 0, visibility: 0.95 }; };
    L[0] = { x: 0.55, y: 0.08, z: 0, visibility: 0.95 }; put(7, 0.5, 0.08); put(11, 0.5, 0.2); put(13, 0.5, 0.33); put(15, 0.52, 0.45); put(23, 0.5, 0.47); put(25, 0.53, 0.64); put(27, 0.5, 0.8); put(29, 0.48, 0.83); put(31, 0.56, 0.83); return L; };
  window.__qkFakePose = { detectForVideo: () => ({ landmarks: [pose()], worldLandmarks: [] }) };
};

(async () => {
  const b = await launch();
  const CLIP = appleClip();
  const run = async ({ native, analyseResult }) => {
    const c = await b.newContext({ viewport: { width: 400, height: 860 }, serviceWorkers: 'block' });
    await c.route('https://shred.local/**', r => { let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html'; const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); });
    await c.route(/supabase\.co/, r => r.fulfill({ status: 200, body: '' }));
    await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
    await c.addInitScript(FAKE);
    const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto('https://shred.local/'); await p.waitForTimeout(800);
    for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p); await p.waitForTimeout(400); }
    // The stand-in plugin goes in after the app has started, so only the lab sees it.
    await p.evaluate(({ native, analyseResult }) => {
      document.body.classList.add('lab-open');
      if (!native) return;
      window.__b3 = { bytes: 0, calls: [] };
      window.Capacitor = { isNativePlatform: () => true, Plugins: { Body3D: {
        isAvailable: async () => ({ available: true, lidar: true }),
        beginFile: async () => { window.__b3.calls.push('begin'); return { id: 'clip1' }; },
        appendFile: async ({ data }) => { window.__b3.bytes += data.length; return {}; },
        addListener: async (_, fn) => { fn({ done: 10, of: 150 }); return { remove: async () => {} }; },
        analyse: async ({ id }) => { window.__b3.calls.push('analyse:' + id); return analyseResult; },
        record: async () => ({ id: 'rec1' }),
      } } };
    }, { native, analyseResult });
    await p.evaluate(async () => { await import('/js/lab-ui.js').then(m => m.initLab && !window.__qkLab && m.initLab({ S: window.__shred.S, persist() {}, toast: t => { window.__toast = t; }, say() {}, cloud: () => null })); });
    await p.waitForFunction(() => !!window.__qkLab, null, { timeout: 15000 });
    await p.waitForTimeout(200);
    return { c, p, errs };
  };
  const waitResult = async p => {
    const t0 = Date.now();
    while (Date.now() - t0 < 90000) {
      const st = await p.evaluate(() => ({ res: !document.querySelector('#labResult').hidden, toast: window.__toast || '' }));
      if (st.res || st.toast) return st;
      await p.waitForTimeout(250);
    }
    return { res: false };
  };

  // 1. Apple 3D pose available: one side-on video.
  try {
    const { c, p, errs } = await run({ native: true, analyseResult: CLIP });
    check('Apple 3D: a "Record with Apple 3D (LiDAR)" button appears', await p.evaluate(() => /Record with Apple 3D \(LiDAR\)/.test(document.querySelector('#labRec3d')?.textContent || '')));
    await p.setInputFiles('#labCamSideR', path.join(FIX, 'real-30fps.webm'));
    await p.evaluate(() => document.querySelector('#labGo').click());
    const st = await waitResult(p);
    const r = await p.evaluate(() => ({ sync: document.querySelector('#labSync').textContent, table: document.querySelector('#labTable').innerText, now: document.querySelector('#labNow').textContent, calls: window.__b3.calls, bytes: window.__b3.bytes, all: document.querySelector('#labResult').innerText }));
    check('Apple 3D: one side-on video gives a result', st.res, st.toast);
    check('Apple 3D: the file went to the plugin and was analysed', r.calls.join() === 'begin,analyse:clip1' && r.bytes > 0, r.calls.join());
    check('Apple 3D: the engine is named "Apple 3D pose", with LiDAR depth', /Engine: Apple 3D pose/.test(r.sync) && /LiDAR depth/.test(r.sync), r.sync);
    check('Apple 3D: confidence words shown, front-view knee a rough estimate', /higher confidence/.test(r.table) && /rough estimate, lower confidence/.test(r.table), r.table);
    check('Apple 3D: no rotation rows from one camera', !/separation|rotation|side-bend/i.test(r.table), r.table);
    check('Apple 3D: deepest knee bend about 105°', /Knee bend, left[\s\S]*?10[3-7]°/.test(r.table), r.table);
    check('Apple 3D: no "accurate" or "validated" wording', !/accura|validat/i.test(r.all));
    // 17 Dec 2026, QK master brief rev 3: one wording, "knee bend about N° (0° = straight)".
    check('Apple 3D: frame readout says "about" and has no separation', /knee bend about .*\(0° = straight\)/.test(r.now) && !/separation/.test(r.now), r.now);
    check('Apple 3D: no JavaScript errors', errs.length === 0, errs.join(' | '));
    await c.close();
  } catch (e) { check('Apple 3D run completed', false, e.stack); }

  // 2. Apple 3D can't follow the body → the 2D camera method, and it says so.
  try {
    const { c, p, errs } = await run({ native: true, analyseResult: { frames: [], depthFrames: 0 } });
    await p.setInputFiles('#labCamSideR', path.join(FIX, 'real-30fps.webm'));
    await p.setInputFiles('#labCamFront', path.join(FIX, 'real-60fps.webm'));
    await p.evaluate(() => document.querySelector('#labGo').click());
    const st = await waitResult(p);
    const sync = await p.evaluate(() => document.querySelector('#labSync').textContent);
    check('fallback: a result from the 2D camera method', st.res && /Engine: 2D camera/.test(sync), `${st.toast} ${sync}`);
    check('fallback: says Apple 3D pose couldn\'t follow the body', /Apple 3D pose couldn't follow the body/.test(sync), sync);
    check('fallback: no JavaScript errors', errs.length === 0, errs.join(' | '));
    await c.close();
  } catch (e) { check('fallback run completed', false, e.stack); }

  // 3. Web: no plugin.
  try {
    const { c, p, errs } = await run({ native: false });
    check('web: no Apple 3D record button', await p.evaluate(() => !document.querySelector('#labRec3d')));
    await p.setInputFiles('#labCamSideR', path.join(FIX, 'real-30fps.webm'));
    await p.evaluate(() => document.querySelector('#labGo').click());
    await p.waitForTimeout(300);
    check('web: one video still asks for a front or back video', /front or back video/.test(await p.evaluate(() => window.__toast || '')));
    check('web: no JavaScript errors', errs.length === 0, errs.join(' | '));
    await c.close();
  } catch (e) { check('web run completed', false, e.stack); }

  await b.close();
  console.log(fails ? `${fails} FAILED of ${count}` : `ALL PASS (${count})`); process.exit(fails ? 1 : 0);
})();
