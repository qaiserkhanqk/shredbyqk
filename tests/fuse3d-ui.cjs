// Hybrid 3D in the 3D Lab, in a real browser with the server faked by routing (js/fuse3d.js + js/lab-ui.js):
//  1. Web, 2D camera result first. With server 3D switched on and agreed, the side video goes to the server by
//     itself; when the result comes back the table is replaced in place with one combined "about" value per angle,
//     a note of which engine(s) each came from, and an "Engines disagree" mark where they don't match.
//  2. iPhone with Apple 3D pose (stand-in plugin), recorded in the app: the clip is kept, read back and sent with the
//     LiDAR height and leg lengths; the engine label becomes "Apple 3D + server 3D".
// Run: node tests/fuse3d-ui.cjs   (E2E_BROWSER=chromium|firefox|webkit)
// 23 Dec 2026 (build 2, backend), deliberate: the pretend 3D server's address changed from srv.test to srv-test.modal.run.
// index.html now has a Content-Security-Policy and the app may only send to hosts it lists; a made-up host outside the
// list is refused by the browser before the test's stand-in can answer. Nothing else in this file changed.
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.wasm': 'application/wasm' };
let fails = 0, count = 0;
const check = (name, ok, detail = '') => { count++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + String(detail).slice(0, 500) : ''}`); if (!ok) fails++; };

/** Apple's 17 joints for a side-on squat (same stand-in as tests/body3d-lab.cjs), with LiDAR depth. */
function appleClip() {
  const frames = [], rad = d => (d * Math.PI) / 180;
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mul = (a, k) => a.map(v => v * k);
  const C = [-3.5, 1.0, 0], cam = p => [p[2] - C[2], p[1] - C[1], -(p[0] - C[0])];
  for (let i = 0; i < 180; i++) {
    const t = i / 30, k = 5 + 90 * Math.exp(-((t - 2.2) ** 2) / 0.5) + 45 * Math.exp(-((t - 4.4) ** 2) / 0.3), s = 0.4 * k, th = 0.6 * k, tau = 0.35 * k, J = {};
    for (const [side, x] of [['left', 0.11], ['right', -0.11]]) {
      const A = [x, 0.08, 0], K = add(A, mul([0, Math.cos(rad(s)), Math.sin(rad(s))], 0.43)), H = add(K, mul([0, Math.cos(rad(th)), -Math.sin(rad(th))], 0.45));
      J[`${side}Ankle`] = A; J[`${side}Knee`] = K; J[`${side}Hip`] = H;
    }
    const root = mul(add(J.leftHip, J.rightHip), 0.5), up = [0, Math.cos(rad(tau)), Math.sin(rad(tau))];
    J.root = root; J.spine = add(root, mul(up, 0.25)); J.centerShoulder = add(root, mul(up, 0.5)); J.centerHead = add(J.centerShoulder, mul(up, 0.2)); J.topHead = add(J.centerHead, mul(up, 0.12));
    for (const [side, x] of [['left', 0.18], ['right', -0.18]]) { const S = add(J.centerShoulder, [x, 0, 0]); J[`${side}Shoulder`] = S; J[`${side}Elbow`] = add(S, [0, -0.28, 0.05]); J[`${side}Wrist`] = add(J[`${side}Elbow`], [0, -0.05, 0.26]); }
    frames.push({ t: i / 30, c: 0.9, j: Object.fromEntries(Object.entries(J).map(([n, p]) => [n, cam(p)])) });
  }
  return { engine: 'apple-vision-3d', frames, fps: 30, depthFrames: 180, lidar: true, fromCamera: true, heightMeasured: true, bodyHeight: 1.75, gravity: [0, -1, 0], tiltDeg: 0 };
}

/** In the page: a server result built from the instant series, 25 a second, starting `lag` s later, right knee off by
 * `bias` degrees in the middle of the clip, hip in the server's own definition (+12°), plus hip in/out (server only). */
const SERVER_FROM_INSTANT = ({ lag, bias }) => {
  const c = window.__qkLab.current(), t = c.t, S = c.series;
  const at = (k, x) => { let lo = 0; while (lo < t.length - 2 && t[lo + 1] <= x) lo++; const a = S[lo]?.[k], b = S[lo + 1]?.[k]; if (!Number.isFinite(a) || !Number.isFinite(b)) return null; return a + (b - a) * Math.max(0, Math.min(1, (x - t[lo]) / (t[lo + 1] - t[lo]))); };
  const T = [], end = t[t.length - 1] - lag; for (let x = 0; x <= end; x += 0.04) T.push(+x.toFixed(3));
  const col = (k, f = v => v) => T.map(x => { const v = at(k, x + lag); return v == null ? null : +f(v, x + lag).toFixed(1); });
  const mid = [t[0] + (t[t.length - 1] - t[0]) * 0.3, t[0] + (t[t.length - 1] - t[0]) * 0.75];
  return { engine: { name: 'SAM 3D Body + OpenSim (server)' }, info: { trackedFraction: 0.97, hz: 25, scaledFrom: 'lidar' },
    summary: { preset: 'Squat / landing', key: { label: 'Deepest point' }, rows: [{ k: 'hipAddL', name: 'Hip in/out, left (in +)', min: 3, max: 4, range: 1, at: 4 }, { k: 'hipAddR', name: 'Hip in/out, right (in +)', min: 3, max: 4, range: 1, at: 4 }], flags: [], notes: [] },
    series: { t: T, kneeL: col('kneeL'), kneeR: col('kneeR', (v, x) => v + (x >= mid[0] && x < mid[1] ? bias : 0)), hipL: col('hipL', v => v + 12), hipR: col('hipR', v => v + 12),
      trunkLean: col('trunkLean'), hipAddL: T.map(() => 4), hipAddR: T.map(() => 3.5), pelvisRot: T.map(() => null) } };
};

(async () => {
  const b = await launch();
  const setup = async ({ native = false } = {}) => {
    const c = await b.newContext({ viewport: { width: 400, height: 860 }, serviceWorkers: 'block' });
    await c.route('https://shred.local/**', r => { let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html'; const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); });
    await c.route(/supabase\.co/, r => r.fulfill({ status: 200, body: '' }));
    await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
    const srv = { calls: [], result: null };
    await c.route('https://srv-test.modal.run/**', r => {
      const req = r.request(), cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, content-type', 'access-control-allow-methods': 'GET, POST, DELETE, OPTIONS' };
      if (req.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors });
      srv.calls.push({ method: req.method(), url: req.url(), size: (req.postDataBuffer() || Buffer.alloc(0)).length });
      const json = o => r.fulfill({ status: req.method() === 'POST' ? 202 : 200, headers: { ...cors, 'content-type': 'application/json' }, body: JSON.stringify(o) });
      if (req.method() === 'POST') return json({ id: 'a'.repeat(32), status: 'queued' });
      if (req.method() === 'DELETE') return json({});
      return json(srv.result ? { id: 'x', status: 'done', progress: 1, result: srv.result } : { id: 'x', status: 'running', progress: 0.5 });
    });
    const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto('https://shred.local/'); await p.waitForTimeout(800);
    for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p); await p.waitForTimeout(400); }
    await p.evaluate(async ({ native, clip }) => {
      document.body.classList.add('lab-open');
      const S = window.__shred.S; S.profile.age = 30; S.profile.ageSetAt = Date.now();
      const s3 = await import('/js/server3d.js'); Object.assign(s3.SERVER3D_CONFIG, { feature: true, endpoint: 'https://srv-test.modal.run/body3d/jobs', pollMs: 50 });
      S.labServer3d = s3.consentOn();
      if (native) {
        window.__b3 = { calls: [] };
        const bytes = btoa(String.fromCharCode(...new Uint8Array(4096).map((_, i) => i % 251)));
        window.Capacitor = { isNativePlatform: () => true, Plugins: { Body3D: {
          isAvailable: async () => ({ available: true, lidar: true }),
          addListener: async () => ({ remove: async () => {} }),
          record: async () => { window.__b3.calls.push('record'); return { id: 'rec1', depth: true, lidar: true }; },
          analyse: async ({ id, keep }) => { window.__b3.calls.push(`analyse:${id}:${keep ? 'keep' : 'drop'}`); return clip; },
          readFile: async ({ offset, length }) => { window.__b3.calls.push('read'); const all = atob(bytes); return { data: btoa(all.slice(offset, offset + length)), size: all.length }; },
          discard: async ({ id }) => { window.__b3.calls.push('discard:' + id); },
        } } };
      }
      const m = await import('/js/lab-ui.js');
      if (!window.__qkLab) m.initLab({ S, persist() {}, toast: t => { window.__toast = t; }, say() {}, cloud: () => null });
    }, { native, clip: native ? appleClip() : null });
    await p.waitForFunction(() => !!window.__qkLab, null, { timeout: 15000 });
    await p.waitForTimeout(300);
    return { c, p, errs, srv };
  };
  const table = p => p.evaluate(() => ({ engine: document.querySelector('#labTable').dataset.engine, text: document.querySelector('#labTable').innerText, sync: document.querySelector('#labSync').textContent,
    flags: document.querySelector('#labFlags').innerText, rows: [...document.querySelectorAll('#labTable .lab-row.fused')].map(r => ({ k: r.dataset.k, src: r.dataset.src, flag: r.dataset.flag === '1', text: r.innerText })),
    card: document.querySelector('#labServer3d')?.innerText || '', all: document.querySelector('#labResult').innerText }));

  // 1. Web: 2D camera first, then server 3D, combined in place.
  try {
    const { c, p, errs, srv } = await setup();
    await p.evaluate(async () => { const { demoVideos4 } = await import('/js/lab-demo.js'); await window.__qkLab.analyse(demoVideos4(), { sideFile: new File([new Uint8Array(3000)], 'side.mp4', { type: 'video/mp4' }) }); });
    await p.waitForFunction(() => !document.querySelector('#labResult').hidden, null, { timeout: 30000 });
    const before = await table(p);
    check('instant result shown first (2D camera), not combined yet', before.engine === '2D camera' && before.rows.length === 0, before.engine);
    await p.waitForFunction(() => document.querySelector('#s3dStatus') && !document.querySelector('#s3dStatus').hidden || false, null, { timeout: 5000 }).catch(() => {});
    const post = srv.calls.find(x => x.method === 'POST');
    check('switched on and agreed: the side video went to the server by itself (no tap)', post && /preset=/.test(post.url) && post.size === 3000, JSON.stringify(srv.calls.slice(0, 3)));
    srv.result = await p.evaluate(SERVER_FROM_INSTANT, { lag: 0.3, bias: 35 });
    await p.waitForFunction(() => document.querySelectorAll('#labTable .lab-row.fused').length > 0, null, { timeout: 15000 });
    const after = await table(p);
    const row = k => after.rows.find(r => r.k === k) || {};
    check('replaced in place: engine "2D camera + server 3D"', after.engine === '2D camera + server 3D' && /Engine: 2D camera \+ server 3D/.test(after.sync), after.sync);
    check('one value per angle, with "about"', new Set(after.rows.map(r => r.k)).size === after.rows.length && /about \d+°/.test(after.text) && !/\n\d+°/.test(after.text), after.text);
    check('knee bend, left: from both engines, no disagreement', row('kneeL').src === 'camera2d,server' && !row('kneeL').flag && /From 2D camera and server 3D/.test(row('kneeL').text), JSON.stringify(row('kneeL')));
    check('knee bend, right: engines disagree, marked', row('kneeR').flag && /Engines disagree/.test(row('kneeR').text) && /disagreed in \d+% of the clip/.test(row('kneeR').text), JSON.stringify(row('kneeR')));
    check('the flags name the disagreement', /disagreed on knee bend, right/.test(after.flags), after.flags);
    check('server-only frontal angle shown as an estimate', row('hipAddL').src === 'server' && /Server 3D only\. Side-to-side angle: an estimate/.test(row('hipAddL').text), JSON.stringify(row('hipAddL')));
    check('hip bend: server definition shifted to the app\'s', /app's definition/.test(row('hipL').text) && !row('hipL').flag, JSON.stringify(row('hipL')));
    check('lined up in time, said plainly', /Lined up in time by knee/.test(after.sync), after.sync);
    check('the server card says it was combined (no second table)', /combined with the on-phone result above/.test(after.card) && !/Engine: SAM/.test(after.card), after.card);
    const hist = await p.evaluate(() => window.__shred.S.lab.slice(-2));
    check('history: the same test updated to the combined result, no series kept', hist.at(-1).engine === '2D camera + server 3D' && hist.at(-1).rows.some(r => r.k === 'kneeR' && r.disagree) && !('series' in hist.at(-1)) && hist.at(-2)?.engine !== '2D camera + server 3D', JSON.stringify(hist.at(-1)).slice(0, 300));
    check('the result was deleted from the server after collecting it', srv.calls.some(x => x.method === 'DELETE'));
    check('no "accurate" or "validated" wording', !/accura|validat/i.test(after.all));
    check('no page errors', errs.length === 0, errs.join(' | '));
    await c.close();
  } catch (e) { check('web run completed', false, e.stack); }

  // 2. iPhone: recorded with Apple 3D (LiDAR), then server 3D.
  try {
    const { c, p, errs, srv } = await setup({ native: true });
    await p.waitForSelector('#labRec3d', { state: 'attached', timeout: 10000 });
    await p.evaluate(() => document.querySelector('#labRec3d').click());
    await p.waitForFunction(() => !document.querySelector('#labResult').hidden, null, { timeout: 30000 });
    const before = await table(p);
    check('Apple 3D instant result first', before.engine === 'Apple 3D pose' && before.rows.length === 0, before.engine);
    await p.waitForFunction(() => window.__qkLab.current()?.series, null, { timeout: 5000 });
    for (let i = 0; i < 40 && !srv.calls.some(x => x.method === 'POST'); i++) await p.waitForTimeout(100);
    const calls = await p.evaluate(() => window.__b3.calls);
    check('recorded clip kept for the server, read back, then deleted on the phone', calls[0] === 'record' && calls.includes('analyse:rec1:keep') && calls.includes('read') && calls.includes('discard:rec1'), calls.join());
    const post = srv.calls.find(x => x.method === 'POST');
    check('LiDAR height and leg lengths sent for OpenSim scaling', post && /heightCm=175/.test(post.url) && /thighM=0\.4\d\d/.test(post.url) && /shankM=0\.4\d\d/.test(post.url) && post.size === 4096, post?.url);
    srv.result = await p.evaluate(SERVER_FROM_INSTANT, { lag: 0.2, bias: 0 });
    await p.waitForFunction(() => document.querySelectorAll('#labTable .lab-row.fused').length > 0, null, { timeout: 15000 });
    const after = await table(p);
    const row = k => after.rows.find(r => r.k === k) || {};
    check('engine label "Apple 3D + server 3D"', after.engine === 'Apple 3D + server 3D' && /Engine: Apple 3D \+ server 3D/.test(after.sync) && /LiDAR/.test(after.sync), after.sync);
    check('knee from both engines, no disagreement', row('kneeL').src === 'apple,server' && !after.rows.some(r => r.flag), JSON.stringify(after.rows.map(r => [r.k, r.src, r.flag])));
    check('Apple front-view knee kept as lower confidence', /Apple 3D only, lower confidence/.test(row('valgusL').text || ''), JSON.stringify(row('valgusL')));
    check('no page errors', errs.length === 0, errs.join(' | '));
    await c.close();
  } catch (e) { check('iPhone run completed', false, e.stack); }

  await b.close();
  console.log(`\n${count - fails}/${count} hybrid 3D UI checks passed`);
  process.exit(fails ? 1 : 0);
})();
