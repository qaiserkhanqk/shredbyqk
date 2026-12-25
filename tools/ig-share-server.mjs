// LOCAL TEST SERVER for "From Instagram" (QK brief 02). This is NOT an Instagram connection.
// It runs the real function handler (supabase/functions/ig-webhook/handler.js) on this computer with an in-memory
// store, a made-up app secret and made-up accounts, so the app's screens can be tried and photographed with test data.
// Nothing here talks to Meta, Supabase or any paid service. Everything is lost when the server stops.
//
//   node tools/ig-share-server.mjs            → http://127.0.0.1:8791
//   The app itself is served from the same address (http://127.0.0.1:8791/), because the app's content security
//   policy only lets it talk to its own address and to QK's real servers.
//   App routes:   /functions/v1/ig-webhook/...   with  Authorization: Bearer dev-<any id>   (local sign-in stand-in)
//   Test sender:  POST /dev/share { from, text?, attachments? }  → signs a fixture with the local secret and
//                 delivers it to the webhook exactly as a real delivery would arrive.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { makeHandler } from '../supabase/functions/ig-webhook/handler.js';
import { memStore, sign } from '../supabase/functions/_shared/igshare.js';

const PORT = +process.env.IG_LOCAL_PORT || 8791, SECRET = randomBytes(16).toString('hex'), ACCOUNT = '17840000000000000';
const env = n => ({ IG_SHARE_ENABLED: '1', IG_VERIFY_TOKEN: 'local-verify', IG_APP_SECRET: SECRET, IG_ACCOUNT_ID: ACCOUNT, IG_PEPPER: 'local', IG_INBOX: 'local-test-inbox', IG_WORKER_KEY: 'local-worker', SUPABASE_URL: 'http://local.invalid' })[n];
// The sign-in check is answered here: a token "dev-<id>" is the made-up account <id>.
const fakeFetch = async (url, o = {}) => { const m = /^Bearer dev-([\w-]{1,40})$/.exec(o.headers?.authorization || ''); return String(url).endsWith('/auth/v1/user') && m ? new Response(JSON.stringify({ id: `local-${m[1]}` })) : new Response('', { status: 401 }); };
const handler = makeHandler({ env, fetch: fakeFetch, store: memStore() });
let n = 0;
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
const server = http.createServer(async (req, res) => {
  const chunks = []; for await (const c of req) chunks.push(c);
  const body = Buffer.concat(chunks), url = `http://127.0.0.1:${PORT}${req.url}`;
  const out = (r) => r.arrayBuffer().then(b => { res.writeHead(r.status, Object.fromEntries(r.headers)); res.end(Buffer.from(b)); }); // same address as the app: no cross-site access is offered
  try {
    if (req.method === 'GET' && !req.url.startsWith('/functions/')) { // the app's own files, read-only, inside this folder only
      const rel = decodeURIComponent(req.url.split('?')[0]), file = path.join(ROOT, rel === '/' ? 'index.html' : rel);
      if (!file.startsWith(ROOT + path.sep) || /(^|\/)\./.test(rel)) { res.writeHead(404); return res.end(''); }
      try { const data = await readFile(file); res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' }); return res.end(data); } catch { res.writeHead(404); return res.end(''); }
    }
    if (req.url === '/dev/share' && req.method === 'POST') {
      const j = JSON.parse(body.toString() || '{}'), t = Date.now();
      const raw = new TextEncoder().encode(JSON.stringify({ object: 'instagram', entry: [{ id: ACCOUNT, time: t, messaging: [{ sender: { id: String(j.from || '1000001') }, recipient: { id: ACCOUNT }, timestamp: t, message: { mid: `local-${t}-${++n}`, ...(j.text ? { text: j.text } : {}), ...(j.attachments ? { attachments: j.attachments } : {}) } }] }] }));
      const r = await handler(new Request(`http://127.0.0.1:${PORT}/functions/v1/ig-webhook`, { method: 'POST', body: raw, headers: { 'x-hub-signature-256': await sign(SECRET, raw) } }));
      await handler.intake.work(); return out(r);
    }
    return out(await handler(new Request(url, { method: req.method, headers: req.headers, body: ['GET', 'HEAD'].includes(req.method) ? undefined : body })));
  } catch (e) { res.writeHead(500); res.end(''); }
});
server.listen(PORT, '127.0.0.1', () => console.log(`LOCAL TEST server for "From Instagram" on http://127.0.0.1:${PORT} (not connected to Instagram)`));
