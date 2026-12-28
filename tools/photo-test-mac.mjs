// Try food photos on this Mac before the Supabase server is set up (QK, 18 Dec 2026).
//
//   npm run photo-test        then open http://localhost:8080 in Chrome and use Snap.
//
// The Gemini key is read from `.env.photo` in this folder (ignored by git, readable only by you). The first run
// creates that file empty: open it, paste your key after GEMINI_API_KEY=, save, and run again. Without a key it runs in
// practice mode (made-up answers, no cost) so the screens can still be tried. The key never goes into the app: the
// app talks to the local server, and only the server talks to Google.
//
// Only this local copy of the app is pointed at the local server (js/foodphoto.js is changed as it is served, not on
// disk). The depth camera needs the iPhone, so this tests photo reading only.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ENV = path.join(ROOT, '.env.photo');
const APP_PORT = +process.env.APP_PORT || 8080, AI_PORT = +process.env.PORT || 8787;

if (!fs.existsSync(ENV)) fs.writeFileSync(ENV, '# Paste your Gemini key after the = sign, save, then run npm run photo-test again.\nGEMINI_API_KEY=\n', { mode: 0o600 });
for (const line of fs.readFileSync(ENV, 'utf8').split('\n')) {
  const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/);
  if (m && m[2] && !process.env[m[1]]) process.env[m[1]] = m[2];
}
const real = !!process.env.GEMINI_API_KEY;
if (!real) process.env.FOOD_AI = 'mock';
process.env.PORT = String(AI_PORT);

// Imported after the key is in place: the server reads its settings when it loads.
const { server: ai } = await import('./food-vision-server.mjs');
await new Promise(r => ai.listen(AI_PORT, r));

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json', '.wasm': 'application/wasm', '.task': 'application/octet-stream', '.glb': 'model/gltf-binary', '.mp4': 'video/mp4', '.mp3': 'audio/mpeg', '.pdf': 'application/pdf' };
const app = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p === '/') p = '/index.html';
  const file = path.join(ROOT, p);
  if (!file.startsWith(ROOT + path.sep) || /\/\.env/.test(p) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.statusCode = 404; return res.end('not found'); }
  res.setHeader('content-type', TYPES[path.extname(file)] || 'application/octet-stream');
  res.setHeader('cache-control', 'no-store');
  if (p === '/js/foodphoto.js') return res.end(fs.readFileSync(file, 'utf8').replace("  endpoint: '',", `  endpoint: 'http://localhost:${AI_PORT}/food-vision',`));
  // No offline cache on this test copy, so a change shows on the next reload.
  if (p === '/sw.js') return res.end('self.addEventListener("install", () => self.skipWaiting());');
  fs.createReadStream(file).pipe(res);
});
await new Promise(r => app.listen(APP_PORT, r));

console.log(`\nShred photo test is running.
  Open: http://localhost:${APP_PORT}   (Chrome), go to Food and use Snap or pick a photo.
  ${real ? 'Using your Gemini key: each photo costs a fraction of a cent.' : 'PRACTICE MODE: no key in .env.photo, so answers are made up. Paste your key there and run again.'}
  Stop: Ctrl+C\n`);
export { app, ai };
