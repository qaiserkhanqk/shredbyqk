// Load-speed probe: how much code the app pulls in on first open and on a returning open.
// Chromium only (needs the DevTools protocol for CPU throttling and heap size). Phone viewport 390x844, CPU 4x slower.
// Files are served from this checkout through page.route (no server, no service worker), like tests/camera-live.cjs.
// Run: node tools/perf-probe.cjs [runs=3]      Prints each run, then the median of each number.
//   files / KB    = every request served from the repo (js, css, html, json, images...) until the page is idle
//   js files / KB = the .js part of that
//   load ms       = navigation start to the load event (all static imports parsed and run)
//   ready ms      = navigation start to the first screen being usable (#welcome on first open, the tab bar after)
//   heap MB       = JS heap used once idle, after a forced garbage collection (and before it)
// PROBE_LIST=1 node tools/perf-probe.cjs   lists the files of the first open instead.
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const { finishSignUp } = require('../tests/browser.cjs');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.task': 'application/octet-stream', '.webmanifest': 'application/manifest+json', '.png': 'image/png' };
const RUNS = Number(process.argv[2]) || 3;

async function open(c, url, readySel, counter) {
  const p = await c.newPage(), cdp = await c.newCDPSession(p);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await cdp.send('HeapProfiler.enable').catch(() => {});
  counter.on = true; counter.files = 0; counter.bytes = 0; counter.js = 0; counter.jsBytes = 0;
  const t0 = Date.now();
  await p.goto(url, { waitUntil: 'load' });
  const loadMs = await p.evaluate(() => { const n = performance.getEntriesByType('navigation')[0]; return Math.round(n.loadEventStart); });
  await p.waitForSelector(readySel, { state: 'visible', timeout: 30000 });
  const readyMs = await p.evaluate(() => Math.round(performance.now()));
  await p.waitForLoadState('networkidle').catch(() => {}); await p.waitForTimeout(800);
  counter.on = false;
  const pre = (await cdp.send("Runtime.getHeapUsage")).usedSize;
  await cdp.send("HeapProfiler.collectGarbage").catch(() => {});
  const { usedSize } = await cdp.send('Runtime.getHeapUsage');
  const r = { files: counter.files, kb: Math.round(counter.bytes / 1024), jsFiles: counter.js, jsKb: Math.round(counter.jsBytes / 1024), loadMs, readyMs, heapMb: +(usedSize / 1048576).toFixed(1), heapPreGcMb: +(pre / 1048576).toFixed(1), wallMs: Date.now() - t0 };
  return { p, r };
}

async function run() {
  const b = await chromium.launch();
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  const counter = { on: false };
  await c.route('https://shred.local/**', r => {
    let pth = new URL(r.request().url()).pathname; if (pth === '/') pth = '/index.html';
    const f = path.join(ROOT, pth);
    if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' });
    const body = fs.readFileSync(f);
    if (counter.on) { if (process.env.PROBE_LIST) (counter.list ||= []).push(pth); counter.files++; counter.bytes += body.length; if (/\.m?js$/.test(f)) { counter.js++; counter.jsBytes += body.length; } }
    r.fulfill({ status: 200, body, headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' } });
  });
  await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
  await c.route(/^https?:\/\/(?!shred\.local)/, r => r.abort());
  const errs = [];
  // First open: a new user sees the sign-up.
  const first = await open(c, 'https://shred.local/', '#welcome', counter);
  first.p.on('pageerror', e => errs.push(e.message));
  await finishSignUp(first.p);
  await first.p.close();
  // Returning open: signed up, lands on the app itself.
  if (process.env.PROBE_LIST) { console.log(counter.list.join('\n')); process.exit(0); }
  const back = await open(c, 'https://shred.local/', '.tabs', counter);
  back.p.on('pageerror', e => errs.push(e.message));
  await back.p.close();
  await b.close();
  return { first: first.r, back: back.r, errs };
}

const med = a => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
(async () => {
  const all = [];
  for (let i = 0; i < RUNS; i++) { const x = await run(); all.push(x); console.log(`run ${i + 1}: first ${JSON.stringify(x.first)}\n       back  ${JSON.stringify(x.back)}${x.errs.length ? '\n       errors: ' + x.errs.join(' | ') : ''}`); }
  for (const k of ['first', 'back']) {
    const keys = Object.keys(all[0][k]), m = {};
    for (const key of keys) m[key] = med(all.map(x => x[k][key]));
    console.log(`median ${k === 'first' ? 'first open    ' : 'returning open'}: ${m.files} files ${(m.kb / 1024).toFixed(2)} MB (js ${m.jsFiles} files ${(m.jsKb / 1024).toFixed(2)} MB), load ${m.loadMs} ms, ready ${m.readyMs} ms, heap ${m.heapMb} MB after GC (${m.heapPreGcMb} MB before)`);
  }
})();
