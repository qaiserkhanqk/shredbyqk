// Shared by the simplify tools (27 Dec 2026): serves the app from this folder or from a folder with
// an earlier version's code, and builds the two made-up members: a new one, and one with 8 weeks of history.
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '../..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json' };
const DAY = 864e5, WHEN = process.env.SHRED_TEST_DATE || '2026-12-16T14:00:00+04:00';

// rev: 'work' (this folder) or a folder holding another version's code (git archive <commit> index.html js css … | tar -x).
// A file the other version's folder does not hold (pictures, data) comes from here.
function reader(rev) {
  const dirs = !rev || rev === 'work' ? [ROOT] : [path.resolve(rev), ROOT], seen = new Map();
  return p => {
    if (seen.has(p)) return seen.get(p);
    const code = /^\/(js|css)\//.test(p), f = (code ? dirs.slice(0, 1) : dirs).map(d => path.join(d, p)).find(x => fs.existsSync(x) && fs.statSync(x).isFile());
    const body = f ? fs.readFileSync(f) : null; seen.set(p, body); return body;
  };
}
async function serve(ctx, rev) {
  const read = reader(rev);
  await ctx.route('https://shred.local/**', r => {
    let u = decodeURIComponent(new URL(r.request().url()).pathname); if (u === '/') u = '/index.html';
    const body = read(u); if (!body) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ status: 200, body, headers: { 'content-type': TYPES[path.extname(u)] || 'application/octet-stream', 'cache-control': 'no-store' } });
  });
  await ctx.route(/supabase\.co|open-meteo|fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
}
/** Eight weeks of the made-up member `id`: the 12-week simulation with its first 4 weeks taken off, moved to `when`. */
async function eightWeeks(id = 'very-motivated', when = WHEN) {
  const { shiftTimes } = await import(path.join(ROOT, 'js/scenarios.js'));
  const snap = JSON.parse(fs.readFileSync(path.join(ROOT, `data/scenarios/${id}/w12.json`))), { __meta, __cycle, ...S } = snap;
  const from = __meta.simNow - 56 * DAY, old = x => x && typeof x === 'object' && typeof x.at === 'number' && x.at < from;
  const walk = v => Array.isArray(v) ? v.filter(x => !old(x)).map(walk) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x)])) : v;
  const out = walk(S); out.profile.startedAt = from; if (out.program?.start < from) out.program.start = from;
  return shiftTimes(out, __meta.simNow, +new Date(when));
}
module.exports = { ROOT, DAY, WHEN, serve, eightWeeks };
