// Shared helpers for the daily-journey checks (UX audit, 18 Dec 2026, ux-journeys). Synthetic data only: every page is
// served from the working tree at https://shred.local/, Supabase and web fonts are stubbed, no request leaves the machine.
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..', '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.wasm': 'application/wasm', '.task': 'application/octet-stream' };
const serve = r => {
  let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html';
  const f = path.join(ROOT, u); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' });
  r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } });
};
/** A context serving the app, remote writes stubbed. opts: viewport, clock (ISO), offline routes. */
async function context(b, { width = 375, height = 667, clock = '2026-12-16T14:00:00+04:00' } = {}) {
  const c = await b.newContext({ viewport: { width, height }, serviceWorkers: 'block' });
  await c.route('https://shred.local/**', serve);
  await c.route(/supabase\.co|fonts\.(googleapis|gstatic)\.com|api\.|anthropic|openai|googleapis/, r => r.fulfill({ status: 200, body: '{}', headers: { 'content-type': 'application/json' } }));
  const p = await c.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); p.on('dialog', d => d.accept());
  if (clock) await p.clock.install({ time: new Date(clock) });
  return { c, p };
}
const KEY = 'shred_qk_v1';
const state = p => p.evaluate(k => JSON.parse(localStorage.getItem(k) || '{}'), KEY);
/** Change the saved state in place and reload, so the app starts from it. */
async function seed(p, fn, arg) {
  // The live state when the app exposes it (window.__shred.S): writing only localStorage could be overwritten by the
  // app's own save before the reload (seen once: a safety-hold seed lost, so Home showed a workout).
  await p.evaluate(([src, k, a]) => { const S = window.__shred?.S || JSON.parse(localStorage.getItem(k) || '{}'); new Function('S', 'a', src)(S, a); localStorage.setItem(k, JSON.stringify(S)); }, [`(${fn.toString()})(S, a)`, KEY, arg]);
  await p.reload({ waitUntil: 'domcontentloaded' }); await p.waitForTimeout(1200);
}
/** Real hit area of an element: from its centre, walk out until elementFromPoint stops landing on it (pseudo-element
 *  extensions count, neighbours that cover it do not). Returns CSS px. */
const HIT = `(el, cap = 40) => {
  el.scrollIntoView({ block: 'center', inline: 'center' });
  const r = el.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  const on = (x, y) => { const t = document.elementFromPoint(x, y); return !!t && (t === el || el.contains(t)); };
  if (!on(cx, cy)) return { w: 0, h: 0, covered: true };
  let l = 0, rr = 0, u = 0, d = 0;
  while (l < r.width / 2 + cap && on(cx - l - 1, cy)) l++;
  while (rr < r.width / 2 + cap && on(cx + rr + 1, cy)) rr++;
  while (u < r.height / 2 + cap && on(cx, cy - u - 1)) u++;
  while (d < r.height / 2 + cap && on(cx, cy + d + 1)) d++;
  return { w: l + rr + 1, h: u + d + 1, covered: false };
}`;
const vis = `el => !!el && !el.hidden && el.getClientRects().length > 0 && el.getBoundingClientRect().height > 0 && getComputedStyle(el).visibility !== 'hidden' && !el.closest('[hidden]') && !el.closest('details:not([open]) > :not(summary)')`;
/** Hit areas of every visible match of sel on the current screen: [{ name, w, h }]. */
const hits = (p, sel) => p.evaluate(([sel, HIT, vis]) => {
  const hit = eval(HIT), isVis = eval(vis), out = [];
  for (const el of document.querySelectorAll(sel)) {
    if (!isVis(el) || el.closest('.screen:not(.on)')) continue;
    const h = hit(el); out.push({ name: (el.id ? '#' + el.id + ' ' : '') + (el.getAttribute('aria-label') || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40), ...h });
  }
  scrollTo(0, 0); return out;
}, [sel, HIT, vis]);
async function home(p) { await p.click('.tabs [data-tab=today]'); await p.waitForTimeout(500); await p.evaluate(() => scrollTo(0, 0)); }
module.exports = { ROOT, context, state, seed, hits, home, KEY, HIT, vis };
