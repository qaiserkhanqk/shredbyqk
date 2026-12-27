// A timed camera test that runs out by itself must show its result page, never "Something went wrong on this screen".
// Found 27 Dec 2026 by the live skeleton work: the frame loop wrote to `live` after the last frame had cleared it.
// A drawn body and the browser's fake camera only: nobody is filmed.   Run: node tests/timed-test-end-ui.cjs
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.wasm': 'application/wasm' };
let fails = 0, count = 0;
const check = (name, ok, detail = '') => { count++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok ? '  — ' + String(detail).slice(0, 400) : ''}`); if (!ok) fails++; };
const FAKE = () => {
  const pose = () => { const L = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, z: 0, visibility: 0.9 })), put = (i, x, y) => { L[i] = { x: x + 0.06, y, z: 0, visibility: 0.95 }; L[i + 1] = { x: x - 0.06, y, z: 0, visibility: 0.95 }; };
    L[0] = { x: 0.5, y: 0.08, z: 0, visibility: 0.95 }; put(7, 0.5, 0.08); put(11, 0.5, 0.2); put(13, 0.5, 0.33); put(15, 0.5, 0.45); put(23, 0.5, 0.47); put(25, 0.5, 0.64); put(27, 0.5, 0.8); put(29, 0.5, 0.83); put(31, 0.5, 0.85); return L; };
  window.__reads = 0; window.__qkFakePose = { detectForVideo: () => { window.__reads++; return { landmarks: [pose()], worldLandmarks: [] }; }, close() {} };
};
(async () => {
  const b = await launch({ chromiumArgs: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'], firefoxUserPrefs: { 'media.navigator.streams.fake': true, 'media.navigator.permission.disabled': true } });
  try {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', ...(b.browserType().name() === 'webkit' ? { permissions: ['camera', 'microphone'] } : {}) });
    await c.route('**/*', r => { const x = new URL(r.request().url()); if (x.origin !== 'https://shred.local') return r.fulfill({ status: 200, body: '' }); const f = path.join(ROOT, x.pathname === '/' ? '/index.html' : x.pathname);
      if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); });
    await c.addInitScript(FAKE);
    const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept()); p.setDefaultTimeout(60000);
    await p.goto('https://shred.local/', { waitUntil: 'domcontentloaded' }); await finishSignUp(p);
    await p.evaluate(() => { document.body.classList.add('lab-open'); window.__shred.tab('gait'); document.querySelector('[data-test=land]').click(); document.querySelector('#testLive').click(); });
    await p.waitForFunction(() => !document.querySelector('#live').hidden); await p.waitForFunction(() => window.__reads > 5); check('the timed test is running and reads the camera', true);
    await p.waitForFunction(() => document.querySelector('#live').hidden, null, { timeout: 60000 }); check('it ends by itself when the time is up', true);
    await p.waitForTimeout(800);
    const text = await p.evaluate(() => document.body.innerText);
    check('no "Something went wrong" message', !/Something went wrong/i.test(text), (text.match(/.{0,60}Something went wrong.{0,60}/i) || [])[0]);
    check('the result area answers', await p.evaluate(() => { const g = document.querySelector('#gaitResult'); return !!g && !g.hidden && g.textContent.trim().length > 10; }));
    check('no page errors', errs.length === 0, errs.join(' | '));
  } catch (e) { check('run completed', false, e.stack); }
  await b.close(); console.log(fails ? `${fails} FAILED of ${count}` : `timed-test-end-ui: all ${count} pass`); process.exit(fails ? 1 : 0);
})();
