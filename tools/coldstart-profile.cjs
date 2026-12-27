// Cold-start profile (QK 4.7 brief Batch 2, 21 Dec 2026). Headless Chromium BROWSER EMULATION on this computer, never a
// device result. Phone viewport 390×844, CPU slowed 4×, "slow 4G" (150 ms round trip, 1.6 Mb/s down, 750 kb/s up), as
// tools/studio-perf.cjs.
//
// Two ways of serving the same files, reported side by side:
//   plain  HTTP/1.1, no compression, no caching: how tools/studio-perf.cjs measured the recorded 42.7 s (377 requests).
//   prod   HTTPS + HTTP/2 + gzip, cache-control max-age=600: how GitHub Pages (.github/workflows/pages.yml) serves the
//          live app. A local imitation: real CDN latency, TLS and edge caching differ.
// Three visits each (RUNS, default 3; the median is reported, and the slowest as a rough upper value):
//   first    nothing stored, nothing cached → the welcome screen's Start button is visible and enabled
//   return   signed-in data stored, nothing cached → the opened screen's first control (as studio-perf "first useful action")
//   warm     signed-in, second visit in the same browser (HTTP cache filled; the service worker is blocked, as in every
//            other browser test here, so this is an upper value for a real return with the offline cache)
// Usage: NODE_PATH=<playwright> node tools/coldstart-profile.cjs [out.json]   env: RUNS, SHRED_ROOT, MODES=plain,prod
const http = require('http'), http2 = require('http2'), fs = require('fs'), path = require('path'), zlib = require('zlib'), os = require('os');
const { execFileSync } = require('child_process');
const { chromium } = require('playwright');
const { signUp } = require('../tests/lib/signup.cjs');
const ROOT = process.env.SHRED_ROOT || path.resolve(__dirname, '..');
const RUNS = Number(process.env.RUNS) || 3, OUT = process.argv[2] || process.env.OUT || null;
const MODES = (process.env.MODES || 'plain,prod').split(',');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.glb': 'model/gltf-binary', '.mp4': 'video/mp4', '.task': 'application/octet-stream' };
const SLOW4G = { offline: false, latency: 150, downloadThroughput: 1638400 / 8, uploadThroughput: 768000 / 8 };
const TEXT = /\.(html|js|mjs|css|json|svg|webmanifest)$/;
const med = xs => { const s = xs.filter(Number.isFinite).sort((a, b) => a - b); return s.length ? s[Math.floor((s.length - 1) / 2)] : null; };

function file(p) {
  if (p === '/') p = '/index.html';
  const f = path.join(ROOT, decodeURIComponent(p.split('?')[0]));
  return f.startsWith(ROOT) && fs.existsSync(f) && !fs.statSync(f).isDirectory() ? f : null;
}
const gzCache = new Map();
const body = (f, gz) => { if (!gz) return fs.readFileSync(f); if (!gzCache.has(f)) gzCache.set(f, zlib.gzipSync(fs.readFileSync(f), { level: 9 })); return gzCache.get(f); };

function servePlain() {
  const srv = http.createServer((req, res) => {
    const f = file(new URL(req.url, 'http://x').pathname); if (!f) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); res.end(body(f, false));
  });
  return new Promise(r => srv.listen(0, 'localhost', () => r({ srv, origin: `http://localhost:${srv.address().port}` })));
}
function serveProd() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'shred-cert-')), key = path.join(dir, 'k.pem'), cert = path.join(dir, 'c.pem');
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', key, '-out', cert, '-days', '1', '-subj', '/CN=localhost'], { stdio: 'ignore' });
  const srv = http2.createSecureServer({ key: fs.readFileSync(key), cert: fs.readFileSync(cert), allowHTTP1: true });
  // Chromium's DevTools network throttling did not slow this HTTP/2 server (first try: 2.8 MB in 1.2 s), so the server
  // shapes the link itself: each response waits one round trip (150 ms), then all responses share 1.6 Mb/s down,
  // sent in 16 KB slices in arrival order (a single shared link, as on a phone).
  let free = 0; const RATE = SLOW4G.downloadThroughput, SLICE = 16384;
  const send = (st, buf) => { let off = 0; const next = () => { if (st.destroyed) return; if (off >= buf.length) return st.end();
    const part = buf.subarray(off, off + SLICE); off += part.length; const now = Date.now(); free = Math.max(free, now) + part.length / RATE * 1000;
    st.write(part); setTimeout(next, Math.max(0, free - now)); }; next(); };
  srv.on('stream', (st, h) => {
    const f = file(new URL(h[':path'], 'https://x').pathname); if (!f) { st.respond({ ':status': 404 }); return st.end(); }
    const gz = TEXT.test(f) && /gzip/.test(h['accept-encoding'] || '');
    st.respond({ ':status': 200, 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'max-age=600', ...(gz ? { 'content-encoding': 'gzip', vary: 'Accept-Encoding' } : {}) });
    const buf = body(f, gz); setTimeout(() => send(st, buf), SLOW4G.latency);
  });
  return new Promise(r => srv.listen(0, 'localhost', () => r({ srv, origin: `https://localhost:${srv.address().port}`, dir })));
}

const PROBE = () => {
  window.__perf = { fua: null };
  const usable = () => {
    // First visit: the sign-up's first button (#obMake, as tests/braincheck-ui.cjs waits for) visible and enabled.
    // #obMake is in the static HTML, so the app must also be running (window.__shred) before it counts.
    const b = document.querySelector('#obMake');
    if (window.__shred && b && !b.disabled && b.getClientRects().length > 0 && getComputedStyle(b).visibility !== 'hidden') return true;
    const sc = document.querySelector('.screen.on'); if (!sc || !window.__shred) return false;
    return [...sc.querySelectorAll('button, a[href], input, select, summary')].some(e => !e.closest('[hidden]') && !e.classList.contains('back') && !e.disabled && e.getClientRects().length);
  };
  const tick = () => { if (window.__perf.fua == null && usable()) window.__perf.fua = performance.now(); if (window.__perf.fua == null) requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
};
async function visit(c, origin, serverShaped) {
  const p = await c.newPage(), cdp = await c.newCDPSession(p);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 }); await cdp.send('Network.enable'); if (!serverShaped) await cdp.send('Network.emulateNetworkConditions', SLOW4G);
  let n = 0, bytes = 0, cached = 0; cdp.on('Network.loadingFinished', e => { n++; bytes += e.encodedDataLength || 0; }); cdp.on('Network.requestServedFromCache', () => { cached++; });
  await p.goto(origin + '/', { waitUntil: 'load', timeout: 180000 });
  await p.waitForFunction(() => window.__perf?.fua != null, null, { timeout: 180000, polling: 100 });
  const fua = await p.evaluate(() => Math.round(window.__perf.fua));
  await p.close();
  return { fua, requests: n, kb: Math.round(bytes / 1024), fromCache: cached };
}
async function storeFor(b, origin) {
  const c = await b.newContext({ ignoreHTTPSErrors: true, viewport: { width: 390, height: 844 }, serviceWorkers: 'block', timezoneId: 'Asia/Dubai' }), p = await c.newPage();
  await p.goto(origin + '/'); await p.waitForSelector('#welcome', { state: 'visible', timeout: 60000 }).catch(() => {});
  await signUp(p, { route: 'physical', short: true, name: 'Hana' }); await p.waitForTimeout(800);
  const s = await p.evaluate(() => JSON.stringify(Object.fromEntries(Object.keys(localStorage).map(k => [k, localStorage.getItem(k)]))));
  await c.close(); return s;
}
const ctx = (b, store) => b.newContext({ ignoreHTTPSErrors: true, viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: 'block', timezoneId: 'Asia/Dubai' })
  .then(async c => { await c.addInitScript(PROBE); if (store) await c.addInitScript(s => { try { for (const [k, v] of Object.entries(JSON.parse(s))) if (localStorage.getItem(k) == null) localStorage.setItem(k, v); } catch {} }, store); return c; });

module.exports = { serveProd, SLOW4G, med }; // tools/milestones-profile.cjs uses the same compressed server
if (require.main === module) (async () => {
  const b = await chromium.launch(), out = { at: new Date().toISOString(), root: ROOT, runs: RUNS, profile: 'slow 4G 150 ms / 1.6 Mb/s, CPU 4×, 390×844', modes: {} };
  try {
    for (const mode of MODES) {
      const s = mode === 'prod' ? await serveProd() : await servePlain(), store = await storeFor(b, s.origin), r = { first: [], ret: [], warm: [] };
      for (let i = 0; i < RUNS; i++) {
        let c = await ctx(b, null); r.first.push(await visit(c, s.origin, mode === 'prod')); await c.close();
        c = await ctx(b, store); r.ret.push(await visit(c, s.origin, mode === 'prod')); r.warm.push(await visit(c, s.origin, mode === 'prod')); await c.close();
      }
      const sum = k => ({ medianMs: med(r[k].map(x => x.fua)), slowestMs: Math.max(...r[k].map(x => x.fua)), requests: med(r[k].map(x => x.requests)), kb: med(r[k].map(x => x.kb)), fromCache: med(r[k].map(x => x.fromCache)), all: r[k].map(x => x.fua) });
      out.modes[mode] = { first: sum('first'), return: sum('ret'), warm: sum('warm') };
      console.log(mode, JSON.stringify(out.modes[mode]));
      s.srv.close(); if (s.dir) fs.rmSync(s.dir, { recursive: true, force: true });
    }
  } finally { await b.close(); }
  if (OUT) fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
})().catch(e => { console.error(e); process.exit(1); });
