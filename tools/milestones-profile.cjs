// A new person's three milestones, timed apart (safety brief, phase 6, 27 Dec 2026). Headless Chromium BROWSER EMULATION
// on this computer, never a device result: phone viewport, CPU slowed 4x, the compressed HTTP/2 "slow 4G" server of
// tools/coldstart-profile.cjs. The taps follow each other with no reading or thinking time, so 2 and 3 are the app's
// share of the wait only; a real person takes longer.
//   1 control  first interactive control: the Welcome button answers a tap (the About step opens)
//   2 result   first useful personalised result: the plan made from the answers is on screen
//   3 action   first completed meaningful action: a meal is saved and the app's own rule counts it (js/firstaction.js)
// cold = nothing stored, nothing cached. warm = still a new person, files already cached (service worker blocked).
// Run: node tools/milestones-profile.cjs [out.json]   env: RUNS (default 1)
const fs = require('fs'), os = require('os');
const { chromium } = require('playwright');
const { serveProd, med } = require('./coldstart-profile.cjs');
const { signUp } = require('../tests/lib/signup.cjs');
const RUNS = Number(process.env.RUNS) || 1, T = 180000;
async function person(c, origin) {
  const p = await c.newPage(), cdp = await c.newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 }); p.setDefaultTimeout(T);
  const t0 = Date.now(), since = () => Date.now() - t0, out = {};
  await p.goto(origin + '/', { waitUntil: 'commit', timeout: T });
  await p.evaluate(() => { const tick = () => { const a = document.querySelector('#aboutYou'); if (a?.getClientRects().length) window.__m1 = performance.now(); else { const b = document.querySelector('#obMake'); if (b?.getClientRects().length && window.__firstOpen) b.click(); requestAnimationFrame(tick); } }; tick(); });
  await p.waitForFunction(() => window.__m1, null, { polling: 50 }); out.control = Math.round(await p.evaluate(() => window.__m1));
  await p.waitForFunction(() => window.__shred && window.__firstOpen?.state().active === false, null, { polling: 100 }); out.wholeApp = since();
  await p.evaluate(() => document.querySelector('#obBack')?.click()); await p.waitForSelector('#obMake', { state: 'visible' });
  await signUp(p, { route: 'physical', short: true, name: 'Hana', gender: 'woman', age: 31, finish: false });
  await p.waitForSelector('#obDone', { state: 'visible' }); out.result = since();
  await p.click('#obDone'); await p.waitForFunction(() => document.querySelector('#welcome').hidden);
  await p.evaluate(() => document.querySelector('[data-tab=food]').click()); await p.waitForSelector('#foodLog [data-addmeal]', { state: 'attached' });
  await p.evaluate(() => document.querySelector('#foodLog [data-addmeal]').click()); await p.waitForSelector('#foodAdd [data-plus=quick]', { state: 'visible' });
  await p.click('#foodAdd [data-plus=quick]'); await p.fill('#qkKcal', '320'); await p.fill('#qkP', '25'); await p.click('[data-psave=quick]');
  await p.waitForFunction(async () => { const m = await import('/js/firstaction.js'), S = JSON.parse(localStorage.getItem('shred_qk_v1')); return m.eligibleActions(S, { now: Date.now() + 1000 }).some(a => a.kind === 'meal'); }, null, { polling: 200 }); out.action = since();
  out.cached = await p.evaluate(() => performance.getEntriesByType('resource').filter(r => r.transferSize === 0 && r.decodedBodySize > 0).length);
  await p.evaluate(() => { localStorage.clear(); sessionStorage.clear(); }); await p.close(); return out;
}
(async () => {
  const b = await chromium.launch(), s = await serveProd(), load0 = os.loadavg()[0], rows = { cold: [], warm: [] };
  try {
    for (let i = 0; i < RUNS; i++) {
      const c = await b.newContext({ ignoreHTTPSErrors: true, viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block', timezoneId: 'Asia/Dubai' });
      await c.addInitScript(() => localStorage.setItem('shred_launch_flags_v1', JSON.stringify({ shortPlan: true })));
      for (const k of ['cold', 'warm']) rows[k].push(await person(c, s.origin)); await c.close();
    }
  } finally { await b.close(); s.srv.close(); fs.rmSync(s.dir, { recursive: true, force: true }); }
  const cores = os.cpus().length, load = [load0, os.loadavg()[0]].map(x => +x.toFixed(1)), sum = k => Object.fromEntries(['control', 'wholeApp', 'result', 'action'].map(m => [m, med(rows[k].map(r => r[m]))]));
  const out = { runs: RUNS, load, cores, reliable: Math.max(...load) <= cores, cold: sum('cold'), warm: sum('warm'), rows };
  console.log(JSON.stringify(out, null, 1)); if (!out.reliable) console.log('The computer was busy (load above its core count): these times are too long. Measure again on a quiet one.');
  if (!rows.warm.some(r => r.cached > 50)) console.log('Warm is NOT valid: the browser kept almost no files from the first visit, so it downloaded them again.');
  if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify(out, null, 1));
})().catch(e => { console.error(e); process.exit(1); });
