// App start on a throttled CPU (Chromium, CDP Emulation.setCPUThrottlingRate 4 = DevTools "mid-tier mobile").
// Measures navigation start → the Today tab drawn (first #today content) and → load event, median of 3 cold loads.
// Run: node tools/domaintrain/startperf.cjs [rate]
const { launch } = require('../../tests/browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '../..'), REF = process.env.BASE_REF; // BASE_REF=<commit>: serve that commit's files (before/after)
const { execFileSync } = require('child_process'), cache = new Map();
const read = (p, f) => { if (!REF) return fs.existsSync(f) ? fs.readFileSync(f) : null; if (!cache.has(p)) { try { cache.set(p, execFileSync('git', ['show', `${REF}:${p.slice(1)}`], { cwd: ROOT, maxBuffer: 1 << 28 })); } catch { cache.set(p, null); } } return cache.get(p); };
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm' };
(async () => {
  const rate = +process.argv[2] || 4, b = await launch({}), out = [];
  for (let i = 0; i < 3; i++) {
    const ctx = await b.newContext({ viewport: { width: 400, height: 860 }, serviceWorkers: 'block' });
    await ctx.route('https://shred.local/**', r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p), body = read(p, f); if (!body) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body, headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); });
    await ctx.route(u => !u.href.startsWith('https://shred.local/'), r => r.abort());
    const p = await ctx.newPage(), cdp = await ctx.newCDPSession(p);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate });
    await p.goto('https://shred.local/', { waitUntil: 'load' });
    await p.waitForFunction(() => document.querySelector('#today, [data-tab="today"], main')?.textContent?.trim().length > 20, null, { timeout: 60000 }).catch(() => {});
    const t = await p.evaluate(() => { const n = performance.getEntriesByType('navigation')[0]; const fcp = performance.getEntriesByName('first-contentful-paint')[0]; return { dcl: Math.round(n.domContentLoadedEventEnd), load: Math.round(n.loadEventEnd), fcp: Math.round(fcp?.startTime || 0), now: Math.round(performance.now()) }; });
    out.push(t); await ctx.close();
  }
  await b.close();
  const med = k => out.map(x => x[k]).sort((a, b) => a - b)[1];
  console.log(`${REF ? REF + ': ' : ''}app start at ${rate}× CPU throttle (median of 3): first paint ${med('fcp')} ms, DOMContentLoaded ${med('dcl')} ms, load ${med('load')} ms`);
})().catch(e => { console.error(e); process.exit(1); });
