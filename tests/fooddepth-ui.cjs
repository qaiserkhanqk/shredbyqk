// Depth scan test screen (js/fooddepth-ui.js), 18 Dec 2026: hidden until the owner card is revealed and its switch
// ticked; on the web it says it needs the iPhone app; with a fake LiDAR plugin (a plate with a known dome of rice) the
// three scans agree, a weighed test is saved on this phone, copied as CSV, and no calories appear anywhere.
// Run: NODE_PATH=<playwright> node tests/fooddepth-ui.cjs
const path = require('path'), fs = require('fs');
const { launch, finishSignUp } = require('./browser.cjs');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.png': 'image/png' };
let fails = 0; const check = (n, ok, got) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${ok ? '' : `  — ${String(got ?? '').slice(0, 300)}`}`); if (!ok) fails++; };

// A fake FoodDepth plugin: 80×80 cells of 4 mm; a 260 mm plate 12 mm thick with a rice dome (radius 60, height 40).
const FAKE = () => {
  const w = 80, cell = 4, heights = [];
  for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) {
    const x = (i - (w - 1) / 2) * cell, y = (j - (w - 1) / 2) * cell, r = Math.hypot(x, y), a = 60, hh = 40, R = (a * a + hh * hh) / (2 * hh);
    heights.push(r > 130 ? 0 : r < a ? 12 + Math.sqrt(R * R - r * r) - (R - hh) : 12);
  }
  window.__depthCalls = [];
  window.Capacitor = { isNativePlatform: () => true, Plugins: { FoodDepth: {
    isSupported: async () => ({ supported: true, lidar: true }),
    start: async rect => { window.__depthCalls.push(['start', rect]); return { started: true }; },
    scan: async () => { window.__depthCalls.push(['scan']); return { w, h: w, cellMm: cell, heights, conf: heights.map(() => 2), distMm: 300, tiltDeg: 4, planeFound: true, frames: 12 }; },
    stop: async () => { window.__depthCalls.push(['stop']); },
  } } };
};

(async () => {
  const b = await launch(), c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', permissions: ['clipboard-read', 'clipboard-write'] });
  await c.route('https://shred.local/**', r => {
    let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html';
    const f = path.join(ROOT, p); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } });
  });
  await c.route(/supabase\.co/, r => r.fulfill({ status: 200, body: '[]' }));
  await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  const openDiag = async () => { await p.click('#meBtn'); await p.waitForTimeout(250); await p.evaluate(() => { const d = document.getElementById('diagCard'); d.open = true; d.scrollIntoView(); }); await p.waitForSelector('#diagTable [data-appver]'); };
  try {
    await p.goto('https://shred.local/'); await p.waitForSelector('#welcome', { state: 'visible', timeout: 20000 }).catch(() => {});
    for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p); await p.waitForTimeout(400); }
    await p.waitForFunction(() => localStorage.getItem('shred_qk_v1'), null, { timeout: 20000 });
    await openDiag();
    check('the depth test switch is hidden by default', !(await p.isVisible('#opDepth').catch(() => false)));
    for (let i = 0; i < 7; i++) await p.click('#diagTable [data-appver]');
    await p.waitForTimeout(200);
    check('after 7 taps the owner card offers the depth scan test, off', await p.isVisible('#opDepth') && !(await p.isChecked('#opDepth')));
    check('no Open button while the switch is off', !(await p.isVisible('[data-op="depth"]').catch(() => false)));
    await p.check('#opDepth'); await p.waitForTimeout(200);
    check('switch on: kept on this phone only, not in the synced state', await p.evaluate(() => localStorage.getItem('shred_depth_test_v1') === '1' && !/depth_test/.test(localStorage.getItem('shred_qk_v1'))));
    await p.click('[data-op="depth"]'); await p.waitForSelector('#dtSheet');
    check('on the web: says it needs the iPhone app, and Scan is off', /needs the iPhone app/.test(await p.textContent('#dtSheet')) && await p.isDisabled('[data-dt="scan"]'));
    check('the screen is a labelled dialog', await p.getAttribute('#dtSheet', 'role') === 'dialog' && /Depth scan test/.test(await p.textContent('#dtTitle')));
    await p.click('[data-dt="close"]');
    check('close removes it', !(await p.$('#dtSheet')));

    // The iPhone app with LiDAR (fake plugin).
    await p.evaluate(FAKE);
    await p.click('[data-op="depth"]'); await p.waitForSelector('#dtCam'); await p.waitForTimeout(200);
    await p.waitForTimeout(200);
    const started = await p.evaluate(() => window.__depthCalls.find(x => x[0] === 'start'));
    check('the camera starts inside the camera box', started && started[1].width > 300 && started[1].height > 200, JSON.stringify(started));
    check('while the camera runs the page is see-through and the app behind is hidden', await p.evaluate(() => document.documentElement.classList.contains('dt-live') && getComputedStyle(document.getElementById('app') || document.querySelector('main') || document.body.firstElementChild).visibility === 'hidden'));
    await p.screenshot({ path: path.join(ROOT, 'docs/food/depth-test-start.png') });
    for (let i = 0; i < 3; i++) { await p.click('[data-dt="scan"]'); await p.waitForFunction(n => document.querySelectorAll('.dt-scans li').length === n, i + 1); }
    const capMl = Math.PI * 40 * (3 * 60 * 60 + 40 * 40) / 6 / 1000;
    const shown = Number((await p.textContent('.dt-big')).match(/(\d+) ml/)?.[1]);
    check('three plate scans agree and show the volume (dome of rice within 8%)', Math.abs(shown - capMl) / capMl < 0.08, shown + ' vs ' + capMl.toFixed(0));
    check('each scan says the highest point in mm', /highest point 4\d mm|highest point 3\d mm/.test(await p.textContent('#dtMsg')), await p.textContent('#dtMsg'));
    check('Scan is off after three scans', await p.isDisabled('[data-dt="scan"]'));
    await p.click('[data-dt="save"]');
    check('save needs the dish and the scale weight', /Add the dish and the scale weight/.test(await p.textContent('#dtMsg')));
    await p.fill('#dtDish', 'Boiled rice'); await p.fill('#dtScale', '68'); await p.click('[data-dt="save"]');
    check('saved test is listed with grams per ml', /Boiled rice: 68 g, \d+ ml, [\d.]+ g per ml/.test(await p.textContent('.dt-rows')), await p.textContent('.dt-rows'));
    await p.screenshot({ path: path.join(ROOT, 'docs/food/depth-test-saved.png') });
    await p.click('[data-dt="copy"]'); await p.waitForTimeout(150);
    const csv = await p.evaluate(() => navigator.clipboard.readText());
    check('Copy results gives a CSV row for the check', /^date,dish,mode,scale_g/.test(csv) && /Boiled rice,plate,68,/.test(csv), csv);
    check('no calories anywhere on the screen', !/kcal|calorie/i.test(await p.textContent('#dtSheet')));
    await p.click('[data-dt="mode"][data-m="diff"]');
    check('before and after: food scan waits for the empty scan', await p.isDisabled('[data-dt="scan"]') && await p.isEnabled('[data-dt="empty"]'));
    await p.click('[data-dt="empty"]'); await p.waitForFunction(() => /Empty dish saved/.test(document.getElementById('dtMsg').textContent));
    await p.click('[data-dt="scan"]'); await p.waitForFunction(() => document.querySelectorAll('.dt-scans li').length === 1);
    check('before and after with nothing added says so', /Nothing was added/.test(await p.textContent('#dtMsg')), await p.textContent('#dtMsg'));
    await p.click('[data-dt="close"]'); await p.waitForTimeout(150);
    check('close stops the camera and the app shows again', await p.evaluate(() => window.__depthCalls.some(x => x[0] === 'stop') && !document.documentElement.classList.contains('dt-live')));
    check('no page errors', errs.length === 0, errs.join(' | '));
  } catch (e) { check('run completed', false, e.message); }
  await b.close();
  console.log(fails ? `fooddepth-ui: ${fails} FAILED` : 'fooddepth-ui: all pass');
  process.exit(fails ? 1 : 0);
})();
