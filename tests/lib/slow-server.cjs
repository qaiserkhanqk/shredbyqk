// A small local web server for the reliability tests (22 Dec 2026, docs/roadmap/reliability.md).
// It serves the app over HTTPS + HTTP/2 from this checkout (so the service worker registers exactly as on the real
// site), compresses text like a real host, and can behave like a weak phone connection:
//   • latencyMs: wait before the first byte of every answer (round-trip time);
//   • kbps: one shared download budget for all answers (a slow link is shared by every request);
//   • offline(true): every request is dropped, as with no signal;
//   • fail(pattern) / hang(pattern): requests whose path matches fail at once / never answer;
//   • overlay(path, text): serve other content for one file (a "new deploy") without touching the checkout.
// It records every request (path, bytes sent, when) so a test can count what a screen needed.
// The certificate is made on the spot in a temporary folder and never stored in the repository.
// Browsers must be launched with chromiumArgs ['--ignore-certificate-errors'] (the certificate is self-signed).
const http2 = require('http2'), fs = require('fs'), path = require('path'), os = require('os'), zlib = require('zlib');
const { execFileSync } = require('child_process');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.task': 'application/octet-stream' };
const TEXT = /\.(html|js|mjs|css|json|svg|webmanifest)$/;

function cert() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'shred-cert-'));
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', path.join(dir, 'k.pem'), '-out', path.join(dir, 'c.pem'), '-days', '2', '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost,IP:127.0.0.1'], { stdio: 'ignore' });
  const out = { key: fs.readFileSync(path.join(dir, 'k.pem')), cert: fs.readFileSync(path.join(dir, 'c.pem')) };
  fs.rmSync(dir, { recursive: true, force: true });
  return out;
}

/** start({ root, latencyMs, kbps }) → { url, log, set(), offline(), fail(), hang(), overlay(), clearRules(), close() } */
async function start({ root, latencyMs = 0, kbps = 0 } = {}) {
  let net = { latencyMs, kbps }, off = false, nextFree = 0;
  const failing = [], hanging = [], overlays = new Map(), log = [], gz = new Map(), open = new Set();
  const body = rel => {
    if (overlays.has(rel)) return Buffer.from(overlays.get(rel));
    const f = path.join(root, rel);
    if (!f.startsWith(root) || !fs.existsSync(f) || !fs.statSync(f).isFile()) return null;
    return fs.readFileSync(f);
  };
  const packed = (rel, raw) => {
    if (!TEXT.test(rel)) return null;
    // By content, not length: two "deploys" of one file can be the same length (found 22 Dec 2026: v2 was served for v3).
    const k = rel + ':' + require('crypto').createHash('sha1').update(raw).digest('hex');
    if (!gz.has(k)) gz.set(k, zlib.gzipSync(raw, { level: 6 }));
    return gz.get(k);
  };
  // One shared budget: each piece of every answer takes its turn on the link.
  const paced = n => { if (!net.kbps) return 0; const now = Date.now(), at = Math.max(now, nextFree); nextFree = at + n / (net.kbps * 125) * 1000; return nextFree - now; };
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const server = http2.createSecureServer({ ...cert(), allowHTTP1: true }, async (req, res) => {
    let rel = decodeURIComponent(new URL(req.url, 'https://x').pathname).replace(/^\/+/, ''); if (rel === '' || rel.endsWith('/')) rel += 'index.html';
    const entry = { path: rel, at: Date.now(), bytes: 0, status: 0, method: req.method }; log.push(entry);
    const drop = () => { entry.status = -1; try { (res.stream || req.socket).destroy(); } catch {} };
    if (off || failing.some(p => p.test(rel))) return drop();
    if (hanging.some(p => p.test(rel))) { entry.status = -2; return; } // never answers
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(204); return res.end(); }
    const raw = body(rel);
    if (net.latencyMs) await wait(net.latencyMs);
    if (off) return drop();
    if (!raw) { entry.status = 404; res.writeHead(404); return res.end(); }
    const z = /gzip/.test(req.headers['accept-encoding'] || '') ? packed(rel, raw) : null, out = z || raw;
    const head = { 'content-type': TYPES[path.extname(rel)] || 'application/octet-stream', 'content-length': out.length, 'cache-control': 'no-cache' };
    if (z) head['content-encoding'] = 'gzip';
    head.etag = '"' + require('crypto').createHash('sha1').update(raw).digest('hex').slice(0, 16) + '"'; // as real hosts send: the service worker compares it
    if (req.method === 'HEAD') { entry.status = 200; res.writeHead(200, head); return res.end(); }
    if (req.headers['if-none-match'] === head.etag) { entry.status = 304; res.writeHead(304, { etag: head.etag, 'cache-control': 'no-cache' }); return res.end(); } // unchanged: no body, as a real host answers
    if (rel === 'sw.js') head['service-worker-allowed'] = '/';
    entry.status = 200; res.writeHead(200, head);
    for (let i = 0; i < out.length; i += 4096) {
      const piece = out.subarray(i, i + 4096), d = paced(piece.length);
      if (d > 0) await wait(d);
      if (off || res.destroyed) return drop();
      res.write(piece); entry.bytes += piece.length;
    }
    res.end(); entry.done = Date.now();
  });
  server.on('session', s => { open.add(s); s.on('close', () => open.delete(s)); });
  server.on('error', () => {});
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const kill = () => { for (const s of open) { try { s.destroy(); } catch {} } };
  return {
    url: `https://localhost:${server.address().port}/`, log,
    set(o) { net = { ...net, ...o }; nextFree = 0; },
    offline(v = true) { off = v; if (v) kill(); },
    fail(p) { failing.push(p); }, hang(p) { hanging.push(p); },
    overlay(rel, text) { text == null ? overlays.delete(rel) : overlays.set(rel, text); },
    clearRules() { failing.length = 0; hanging.length = 0; },
    read: rel => { const b = body(rel); return b ? b.toString('utf8') : null; },
    close: () => new Promise(r => { kill(); server.close(() => r()); setTimeout(r, 500); }),
  };
}
module.exports = { start, CHROMIUM_ARGS: ['--ignore-certificate-errors'] };
