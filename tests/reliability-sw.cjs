// Reliability: the installed app, offline use and updates, in a real browser with the real service worker
// (22 Dec 2026, docs/roadmap/reliability.md). The app is served over HTTPS by tests/lib/slow-server.cjs, which can
// drop the connection, never answer, fail one file, or serve a "new deploy" of chosen files.
//   1. first open installs the whole build;
//   2. the next open asks the network for no app code at all (it used to download every file again);
//   3. no signal: every tab opens, a check-in can be logged and is still there after a reload with no signal;
//   4. a connection that never answers: the app still opens and can be used;
//   5. a new deploy while the app is open: the open page keeps getting the old build only (no mix of old and new
//      files), is offered "Update now", and after it every file is from the new build;
//   6. a deploy whose download loses one file: nothing changes, the app keeps working on the build it had;
//   7. a new deploy found while the app is starting and untouched: applied at once, no question asked.
// Run: NODE_PATH=<playwright> node tests/reliability-sw.cjs      (SW_ROOT=<folder> runs another copy of the app)
const path = require('path');
const { launch, finishSignUp } = require('./browser.cjs');
const { start, CHROMIUM_ARGS } = require('./lib/slow-server.cjs');
const ROOT = process.env.SW_ROOT ? path.resolve(process.env.SW_ROOT) : path.resolve(__dirname, '..');
let fails = 0; const check = (n, ok, got) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${ok ? '' : `  — ${String(got ?? '').slice(0, 400)}`}`); if (!ok) fails++; };
const KEY = 'shred_qk_v1', TABS = ['today', 'train', 'food', 'brain', 'longevity'];
const USABLE = () => { const d = document.querySelector('#dateLine'), w = document.querySelector('#welcome'); return !!d && d.textContent.trim() !== '' && (!w || w.hidden || getComputedStyle(w).display === 'none'); };
// A run that stops moving must end by itself: other sessions wait for the same browser.
setTimeout(() => { console.log('FAIL the run did not finish within 15 minutes'); process.exit(1); }, 15 * 60e3).unref();
(async () => {
  const srv = await start({ root: ROOT }), b = await launch({ chromiumArgs: CHROMIUM_ARGS });
  const errs = [];
  try {
    // A signed-up member's saved state (made once, without a service worker).
    const c0 = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', ignoreHTTPSErrors: true });
    const p0 = await c0.newPage(); await p0.goto(srv.url);
    await p0.waitForSelector('#welcome', { state: 'visible', timeout: 30000 }).catch(() => {});
    for (let i = 0; i < 8 && await p0.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p0); await p0.waitForTimeout(400); }
    await p0.waitForFunction(k => localStorage.getItem(k), KEY, { timeout: 30000 });
    const saved = await p0.evaluate(() => Object.fromEntries(Object.keys(localStorage).map(k => [k, localStorage.getItem(k)])));
    await c0.close();

    const c = await b.newContext({ viewport: { width: 390, height: 844 }, ignoreHTTPSErrors: true });
    await c.addInitScript(s => { try { if (!localStorage.getItem('shred_qk_v1')) for (const k in s) localStorage.setItem(k, s[k]); } catch {} }, saved);
    const open = async ({ wait = 30000 } = {}) => {
      const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message));
      const t0 = Date.now(); await p.goto(srv.url, { waitUntil: 'commit', timeout: wait }).catch(() => {});
      const ok = await p.waitForFunction(USABLE, null, { timeout: wait, polling: 100 }).then(() => true, () => false);
      return { p, ok, ms: Date.now() - t0 };
    };
    const build = p => p.evaluate(() => window.__testBuild ?? 1).catch(() => null);
    const cacheNames = p => p.evaluate(() => caches.keys());
    const orig = Object.fromEntries(['sw.js', 'js/crash-guard.js', 'index.html'].map(f => [f, srv.read(f)])); // as on disk, before any deploy
    const deploy = n => { // a "new deploy": a new cache name and a mark in two files that the page can read
      srv.overlay('sw.js', orig['sw.js'].replace(/const CACHE = '([^']+)'/, (m, id) => `const CACHE = '${id}-t${n}'`));
      srv.overlay('js/crash-guard.js', orig['js/crash-guard.js'] + `\n;window.__testBuild = ${n};\n`);
      srv.overlay('index.html', orig['index.html'].replace('</head>', `<meta name="shred-test-build" content="${n}"></head>`));
    };
    const mark = p => p.evaluate(async () => ({ js: /__testBuild = (\d+)/.exec(await (await fetch('js/crash-guard.js')).text())?.[1] || '1', html: /shred-test-build" content="(\d+)"/.exec(await (await fetch('index.html')).text())?.[1] || '1' }));
    // Asks the browser to look for a new sw.js now. Not awaited to its end: the check can outlast a test step.
    const update = p => p.evaluate(() => { navigator.serviceWorker.getRegistration().then(r => r && r.update()).catch(() => {}); return true; });

    // ---- 1. First open ----
    let { p, ok } = await open();
    check('first open: Home can be used', ok);
    const installed = await p.evaluate(async () => { await navigator.serviceWorker.ready; for (let i = 0; i < 300; i++) { for (const k of await caches.keys()) if (/^shred-qk-v[^-]+$/.test(k) && (await (await caches.open(k)).keys()).length > 400) return (await (await caches.open(k)).keys()).length; await new Promise(r => setTimeout(r, 200)); } return 0; });
    check('first open: the whole build is installed for offline use', installed > 400, installed);
    await p.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 15000 }).catch(() => {});
    await p.close();

    // ---- 2. The next open ----
    let from = srv.log.length; ({ p, ok } = await open());
    const got = srv.log.slice(from).filter(r => r.status === 200 && r.method === 'GET'), js = got.filter(r => /\.js$/.test(r.path) && r.path !== 'sw.js');
    check('second open: Home can be used', ok);
    check('second open: no app code is downloaded again', js.length === 0, `${js.length} JS files, e.g. ${js.slice(0, 5).map(r => r.path).join(' ')}`);
    check('second open: the page is not asked for by the network either', !got.some(r => /^(index\.html)?$/.test(r.path) || /\.css$/.test(r.path)), got.map(r => r.path).slice(0, 8).join(' '));

    // ---- 3. No signal ----
    srv.offline(true); await p.close(); ({ p, ok } = await open());
    check('no signal: the app opens', ok);
    const opened = [];
    for (const t of TABS) { await p.click(`.tabs [data-tab=${t}]`).catch(() => {}); await p.waitForTimeout(500); if (await p.evaluate(t => document.querySelector('#' + t)?.classList.contains('on'), t)) opened.push(t); }
    check('no signal: every tab opens', opened.length === TABS.length, opened.join(' '));
    await p.click('.tabs [data-tab=today]'); await p.waitForTimeout(400);
    const n0 = await p.evaluate(k => JSON.parse(localStorage.getItem(k)).checkins.length, KEY);
    await p.evaluate(() => document.querySelector('#checkinBtn').click()); await p.waitForTimeout(400);
    await p.reload({ waitUntil: 'commit' }).catch(() => {}); ok = await p.waitForFunction(USABLE, null, { timeout: 30000 }).then(() => true, () => false);
    check('no signal: a check-in is logged and is still there after a reload', ok && await p.evaluate(k => JSON.parse(localStorage.getItem(k)).checkins.length, KEY) === n0 + 1);
    check('no signal: no error reached the member', errs.length === 0 && !(await p.evaluate(() => document.querySelector('#crashNote')?.textContent || '')), errs.slice(0, 3).join(' | '));

    // ---- 4. A connection that never answers ----
    srv.offline(false); srv.hang(/./); await p.close(); let ms; ({ p, ok, ms } = await open({ wait: 20000 }));
    check('a connection that never answers: the app still opens', ok, `not usable after ${ms} ms`);
    await p.click('.tabs [data-tab=food]').catch(() => {}); await p.waitForTimeout(500);
    check('…and can be used', await p.evaluate(() => document.querySelector('#food')?.classList.contains('on')).catch(() => false));
    srv.clearRules(); srv.offline(true); srv.offline(false); // drop the connections that were left waiting, as a phone does when signal returns

    // ---- 5. A new deploy while the app is open ----
    await p.close(); ({ p, ok } = await open()); await p.click('.tabs [data-tab=food]'); await p.waitForTimeout(300); // the member is using the app
    deploy(2); from = srv.log.length; await update(p);
    const offered = await p.waitForSelector('#updateNow', { state: 'visible', timeout: 90000 }).then(() => true, () => false);
    check('new deploy: the open app is offered "Update now" (it is not reloaded under the member)', offered && await build(p) === 1, await p.evaluate(() => document.querySelector('#crashNote')?.textContent || 'no notice'));
    let m = await mark(p);
    check('new deploy: until then the open page gets only the old build (no mix of old and new files)', m.js === '1' && m.html === '1', JSON.stringify(m));
    check('…and is still on the Food tab it was using', await p.evaluate(() => document.querySelector('#food')?.classList.contains('on')));
    if (offered) await Promise.all([p.waitForEvent('load', { timeout: 30000 }).catch(() => {}), p.click('#updateNow')]);
    ok = await p.waitForFunction(USABLE, null, { timeout: 30000 }).then(() => true, () => false); m = await mark(p).catch(() => ({}));
    check('after "Update now": the app is on the new build, every file', ok && await build(p) === 2 && m.js === '2' && m.html === '2', `${await build(p)} ${JSON.stringify(m)}`);
    check('…the old build is gone from the phone', !(await cacheNames(p)).some(k => /^shred-qk-v[^-]+$/.test(k)), (await cacheNames(p)).join(' '));
    check('…saved data is untouched by the update', await p.evaluate(k => JSON.parse(localStorage.getItem(k)).checkins.length, KEY) === n0 + 1);

    // ---- 6. A deploy whose download loses one file ----
    await p.click('.tabs [data-tab=today]'); await p.waitForTimeout(300);
    deploy(3); srv.fail(/^js\/food\.js$/); from = srv.log.length; await update(p);
    for (let i = 0; i < 300 && !srv.log.slice(from).some(r => r.path === 'js/food.js' && r.status === -1); i++) await p.waitForTimeout(200);
    await p.waitForTimeout(2500);
    check('broken deploy: the download was tried and lost a file', srv.log.slice(from).some(r => r.path === 'js/food.js' && r.status === -1));
    check('broken deploy: no update is offered and no part-built copy is kept', !(await p.isVisible('#updateNow').catch(() => false)) && !(await cacheNames(p)).some(k => /-t3$/.test(k)), (await cacheNames(p)).join(' '));
    srv.offline(true); await p.reload({ waitUntil: 'commit' }).catch(() => {}); ok = await p.waitForFunction(USABLE, null, { timeout: 30000 }).then(() => true, () => false); m = await mark(p).catch(() => ({}));
    check('broken deploy: the app still opens with no signal, whole, on the build it had', ok && await build(p) === 2 && m.js === '2' && m.html === '2', `${await build(p)} ${JSON.stringify(m)}`);
    srv.offline(false); srv.clearRules();

    // ---- 7. A new deploy found while the app is starting ----
    await p.close(); p = await c.newPage(); p.on('pageerror', e => errs.push(e.message));
    // 29 Dec 2026: this check failed once on a busy Mac, and nothing showed whether build 3 was still downloading, was asked to
    // take over and did not, or was never noticed. A timeline only: the check below and its 90 seconds are as they were.
    const t7 = Date.now(), log7 = srv.log.length, at7 = t => String((t ?? Date.now()) - t7).padStart(6), line7 = []; const say7 = (what, t) => line7.push(`     ${at7(t)} ms  ${what}  (${srv.log.length - log7} requests so far)`);
    p.on('console', m => { const x = /^\[sw7\] (\d+) (.*)$/.exec(m.text()); if (x) say7(x[2], +x[1]); });
    p.on('framenavigated', f => { if (f === p.mainFrame()) say7('page opened or reloaded'); });
    await p.addInitScript(() => { const sw = navigator.serviceWorker; if (!sw) return; const say = t => console.log(`[sw7] ${Date.now()} ${t}`), ids = new Map(), was = new Map(), name = w => ids.get(w) || (ids.set(w, 'worker ' + (ids.size + 1)), ids.get(w));
      const see = (w, how) => { if (!w) return; const id = name(w), st = w.state; if (was.get(w) === st) return; if (!was.has(w)) w.addEventListener('statechange', () => see(w, 'event')); was.set(w, st); say(`${id} ${st} [${how}]`); };
      const ask = ServiceWorker.prototype.postMessage; ServiceWorker.prototype.postMessage = function (...a) { say(`page sends "${typeof a[0] === 'string' ? a[0] : a[0]?.type || 'message'}" to ${name(this)} (${this.state})`); return ask.apply(this, a); };
      say(`page starts, ${sw.controller ? 'run by ' + name(sw.controller) : 'no worker in charge'}`); see(sw.controller, 'in charge');
      sw.addEventListener('controllerchange', () => { say(`new worker in charge: ${sw.controller ? name(sw.controller) : 'none'}`); see(sw.controller, 'in charge'); });
      addEventListener('pagehide', () => say('page leaves')); setInterval(() => sw.getRegistration().then(r => { if (r) { see(r.installing, 'installing slot'); see(r.waiting, 'waiting slot'); see(r.active, 'active slot'); } }).catch(() => {}), 250); });
    await p.goto(srv.url, { waitUntil: 'commit' }).catch(() => {});
    const auto = await p.waitForFunction(() => window.__testBuild === 3 && !!document.querySelector('#dateLine')?.textContent.trim(), null, { timeout: 90000, polling: 200 }).then(() => true, () => false);
    say7(`the wait ended: ${auto ? 'on build 3' : 'not on build 3'}, page on build ${await build(p)}, copies kept: ${(await cacheNames(p).catch(() => [])).join(' ')}`); console.log(line7.join('\n'));
    m = await mark(p).catch(() => ({}));
    // 30 Dec 2026, its own check for a starved processor (SLOWED=1, run under `taskpolicy -b`): there the browser can hold
    // the new build back for minutes. Then the member must be told within the same 90 s, the page must not have reloaded by
    // itself, and one tap must open the app again. The check after it is for every other run and is unchanged.
    if (process.env.SLOWED) {
      const note = await p.isVisible('#updateNow').catch(() => false); let after = null;
      if (!auto && note) { await Promise.all([p.waitForEvent('load', { timeout: 90000 }).catch(() => {}), p.click('#updateNow')]); const open = await p.waitForFunction(USABLE, null, { timeout: 90000 }).then(() => true, () => false); after = { open, build: await build(p) }; console.log(`     after the tap: ${JSON.stringify(after)}`); }
      check('slowed: the new build is applied by itself, or the member is told and one tap opens the app', (auto && m.js === '3' && m.html === '3') || (note && after?.open && [2, 3].includes(after.build)), JSON.stringify({ auto, note, after }));
    } else check('a deploy found while the app starts (nothing tapped yet) is applied by itself', auto && m.js === '3' && m.html === '3', `${await build(p)} ${JSON.stringify(m)} ${await p.evaluate(() => document.querySelector('#crashNote')?.textContent || '').catch(() => '')}`);
    check('no JavaScript error in the whole run', errs.length === 0, [...new Set(errs)].slice(0, 4).join(' | '));
  } catch (e) { check('the run finished', false, e.stack || e.message); }
  await b.close(); await srv.close();
  console.log(fails ? `\nreliability-sw: ${fails} FAILED` : '\nreliability-sw: all pass');
  process.exit(fails ? 1 : 0);
})();
