// Camera shutdown on End (final brief §7, 19 Dec 2026). The overnight audit (perf.md) saw End ignored for 15 s on the
// first camera session after opening the app, and a track still live 8 s after End. Cause: Start opens the camera, THEN
// loads the pose model (getVideoLandmarker); a first load can hold the page, and after it resolved startLive carried on
// (loop, countdown) even when End had already been pressed. Written BEFORE the fix. A stand-in pose model that takes 3 s
// to load (window.__qkFakePose as a promise) plays the cold start; the main thread stays free, so End can be pressed.
//  1. End pressed while the model loads: every camera track ends within 1 s, and stays ended after the model arrives
//     (no frame loop, no restart, no page error).
//  2. The model starts loading when the setup screen opens, before Start (warm-up), so Start no longer waits for it.
//  3. Leaving the live screen another way (a route change while live) ends the session and turns the camera off.
// Run: node tests/camera-end-1219.cjs
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.task': 'application/octet-stream', '.webmanifest': 'application/manifest+json' };
let fails = 0, count = 0;
const check = (name, ok, detail = '') => { count++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
// Every getUserMedia stream, so the test can see whether a camera track is still live.
const INSTRUMENT = `(() => { window.__streams = []; const g = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
  navigator.mediaDevices.getUserMedia = async c => { const s = await g(c); window.__streams.push(s); return s; };
  window.__poseReads = 0; let slow = null;
  Object.defineProperty(window, '__qkFakePose', { configurable: true, get() { window.__poseReads++;
    return slow ||= new Promise(r => setTimeout(() => r({ detectForVideo: () => ({ landmarks: [], worldLandmarks: [] }), close() {} }), 3000)); } }); })();`;
const liveTracks = p => p.evaluate(() => window.__streams.flatMap(s => s.getTracks()).filter(t => t.readyState === 'live').length);

(async () => {
  const b = await launch({ chromiumArgs: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  const c = await b.newContext({ viewport: { width: 400, height: 860 }, serviceWorkers: 'block' });
  await c.route('https://shred.local/**', r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); });
  await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
  await c.addInitScript(INSTRUMENT);
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  const openSquat = () => p.evaluate(() => { document.querySelector('#summary').hidden = true; __shred.tab('train'); __shred.openSetup('squat'); });
  try {
    await p.goto('https://shred.local/'); await finishSignUp(p); await p.waitForTimeout(600);
    // 2. warm-up: opening the setup screen asks for the pose model before Start is pressed.
    const before = await p.evaluate(() => window.__poseReads);
    await openSquat(); await p.waitForTimeout(1200);
    check('opening the setup screen starts loading the pose model before Start (warm-up)', await p.evaluate(() => window.__poseReads) > before);
    // 1. End during the (cold) model load.
    await p.evaluate(() => document.querySelector('#startCam').click());
    await p.waitForFunction(() => window.__streams.some(s => s.getTracks().some(t => t.readyState === 'live')), null, { timeout: 10000 });
    const t0 = Date.now(); await p.evaluate(() => document.querySelector('#endLive').click());
    const ended = await p.waitForFunction(() => window.__streams.every(s => s.getTracks().every(t => t.readyState === 'ended')), null, { timeout: 1000 }).then(() => true).catch(() => false);
    check('End pressed while the pose model is still loading turns every camera track off within 1 s', ended, `${Date.now() - t0} ms, live ${await liveTracks(p)}`);
    await p.waitForTimeout(3500); // the stand-in model arrives
    check('…and the camera stays off after the model arrives (no restart)', await liveTracks(p) === 0, `live ${await liveTracks(p)}`);
    check('…the live screen does not come back', await p.evaluate(() => document.querySelector('#live').hidden));
    check('…and nothing throws', errs.length === 0, errs.join(' | '));
    // 3. A route change while live (a link or notification; the tabs are hidden in live view) ends the session.
    await openSquat(); await p.waitForTimeout(400);
    await p.evaluate(() => document.querySelector('#startCam').click());
    await p.waitForFunction(() => window.__streams.some(s => s.getTracks().some(t => t.readyState === 'live')), null, { timeout: 10000 });
    await p.waitForTimeout(3500);
    await p.evaluate(() => __shred.tab('today')); await p.waitForTimeout(1500);
    check('leaving the live screen by a route change turns the camera off', await liveTracks(p) === 0, `live ${await liveTracks(p)}`);
    check('…and the live screen is closed', await p.evaluate(() => document.querySelector('#live').hidden));
    check('…with no page errors', errs.length === 0, errs.join(' | '));
  } catch (e) { check('run', false, e.message.split('\n')[0]); }
  await b.close();
  console.log(`camera-end-1219: ${count - fails} passed, ${fails} failed`);
  process.exit(fails ? 1 : 0);
})();
