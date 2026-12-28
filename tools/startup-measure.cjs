// Start-up measurement (22 Dec 2026, docs/roadmap/reliability.md).
// Opens the app in a real browser at 390x844 with the processor slowed 4x on a slow-3G-like link (400 ms round trip,
// 400 kbit/s shared, text compressed as a real host does) and reports, for a member who has finished sign-up:
//   first paint, time until Home can be used, requests and bytes before that, the largest files, and the same for a
//   second open (service worker installed) and an open with no signal.
// Run: NODE_PATH=<playwright> [STARTUP_JSON=out.json] [STARTUP_FAST=1] node tools/startup-measure.cjs   (STARTUP_FAST=1: no throttling, to check the tool)
const path = require('path'), fs = require('fs');
const { launch, finishSignUp } = require('../tests/browser.cjs');
const { start, CHROMIUM_ARGS } = require('../tests/lib/slow-server.cjs');
const ROOT = process.env.STARTUP_ROOT ? path.resolve(process.env.STARTUP_ROOT) : path.resolve(__dirname, '..'); // STARTUP_ROOT: measure another copy of the app (e.g. an older commit)
const FAST = process.env.STARTUP_FAST === '1', OUT = process.env.STARTUP_JSON || null;
const LINK = FAST ? { latencyMs: 0, kbps: 0 } : { latencyMs: 400, kbps: 400 }, CPU = FAST ? 1 : 4;
const USABLE = () => { const d = document.querySelector('#dateLine'), w = document.querySelector('#welcome'); return !!d && d.textContent.trim() !== '' && (!w || w.hidden || getComputedStyle(w).display === 'none'); };

(async () => {
  const srv = await start({ root: ROOT });
  const b = await launch({ chromiumArgs: CHROMIUM_ARGS });
  const out = { link: LINK, cpu: CPU, viewport: '390x844', runs: {} };
  try {
    // 1. A signed-up member's saved state (made once, unthrottled, without a service worker).
    const c0 = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', ignoreHTTPSErrors: true });
    const p0 = await c0.newPage(); await p0.goto(srv.url);
    await p0.waitForSelector('#welcome', { state: 'visible', timeout: 30000 }).catch(() => {});
    for (let i = 0; i < 8 && await p0.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p0); await p0.waitForTimeout(400); }
    await p0.waitForFunction(() => localStorage.getItem('shred_qk_v1'), null, { timeout: 30000 });
    const saved = await p0.evaluate(() => Object.fromEntries(Object.keys(localStorage).map(k => [k, localStorage.getItem(k)])));
    await c0.close();

    // 2. The phone: one browser profile, opened three times.
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, ignoreHTTPSErrors: true, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
    await c.addInitScript(s => { try { if (!localStorage.getItem('shred_qk_v1')) for (const k in s) localStorage.setItem(k, s[k]); } catch {} }, saved);
    const open = async (name, { offline = false } = {}) => {
      const p = await c.newPage(), cdp = await c.newCDPSession(p);
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU });
      const errors = []; p.on('pageerror', e => errors.push(e.message));
      srv.set(LINK); srv.offline(offline); const from = srv.log.length, t0 = Date.now();
      await p.goto(srv.url, { waitUntil: 'commit', timeout: 600000 }).catch(e => errors.push('goto: ' + e.message));
      let usable = null;
      try { await p.waitForFunction(USABLE, null, { timeout: 600000, polling: 100 }); usable = Date.now() - t0; } catch (e) { errors.push('never usable: ' + e.message.split('\n')[0]); }
      const mid = srv.log.length;
      const paint = await p.evaluate(() => { const e = performance.getEntriesByType('paint'); return Object.fromEntries(e.map(x => [x.name, Math.round(x.startTime)])); }).catch(() => ({}));
      // Does a tap work? Open another tab and come back.
      let tapMs = null;
      if (usable != null) { const t1 = Date.now(); await p.click('[data-tab="food"]', { timeout: 20000 }).then(() => p.waitForSelector('#food.on', { timeout: 20000 })).then(() => { tapMs = Date.now() - t1; }).catch(e => errors.push('tap: ' + e.message.split('\n')[0])); }
      const reqs = srv.log.slice(from, mid).filter(r => r.status === 200), js = reqs.filter(r => /\.js$/.test(r.path));
      const sum = a => a.reduce((n, r) => n + r.bytes, 0);
      const raw = r => { try { return fs.statSync(path.join(ROOT, r.path)).size; } catch { return 0; } };
      out.runs[name] = {
        firstPaintMs: paint['first-contentful-paint'] ?? paint['first-paint'] ?? null, usableMs: usable, firstTapMs: tapMs,
        requestsBeforeUsable: reqs.length, jsModulesBeforeUsable: js.length,
        kBSentBeforeUsable: Math.round(sum(reqs) / 1024), jskBSent: Math.round(sum(js) / 1024), jskBUncompressed: Math.round(js.reduce((n, r) => n + raw(r), 0) / 1024),
        largest: [...js].sort((a, b) => raw(b) - raw(a)).slice(0, 12).map(r => `${r.path} ${Math.round(raw(r) / 1024)} kB (${Math.round(r.bytes / 1024)} kB sent)`),
        modules: js.map(r => r.path), errors,
      };
      console.log(`${name}: first paint ${out.runs[name].firstPaintMs} ms, usable ${usable} ms, ${reqs.length} requests (${js.length} JS), ${out.runs[name].kBSentBeforeUsable} kB sent${errors.length ? ', errors: ' + errors.join(' | ') : ''}`);
      return p;
    };
    let p = await open('first open (nothing cached)');
    // Let the service worker finish installing with the link unthrottled (this is not part of any timing).
    srv.set({ latencyMs: 0, kbps: 0 }); const fromSw = srv.log.length;
    const swOk = await p.evaluate(() => Promise.race([navigator.serviceWorker.ready.then(() => true), new Promise(r => setTimeout(() => r(false), 240000))])).catch(() => false);
    await p.waitForTimeout(1500);
    const pre = srv.log.slice(fromSw).filter(r => r.status === 200);
    out.serviceWorker = { installed: swOk, precacheRequestsAfterUsable: pre.length, precachekBSent: Math.round(pre.reduce((n, r) => n + r.bytes, 0) / 1024) };
    console.log('service worker installed:', swOk, JSON.stringify(out.serviceWorker));
    await p.close();
    p = await open('second open (service worker, online)'); await p.close();
    p = await open('open with no signal (service worker)', { offline: true }); await p.close();
    srv.offline(false);
    await c.close();
  } finally { await b.close(); await srv.close(); }
  if (OUT) fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
  for (const [k, r] of Object.entries(out.runs)) console.log(`\n${k}\n  largest JS: ${r.largest.slice(0, 8).join('; ')}`);
})().catch(e => { console.error('FAIL', e); process.exit(1); });
