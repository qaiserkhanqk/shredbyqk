// A new build that takes over late, in a real browser with the real service worker (30 Dec 2026).
// Found with tests/reliability-sw.cjs on a starved Mac: the browser accepted the new build and held it back for about five
// minutes, nothing was said, and the page then reloaded by itself. The hold-back is made here by keeping the page's
// request to switch and sending it when the test wants; the switch itself is the browser's own.
//   1. no switch: after 5 s the notice, no reload; its button reloads, and the app opens although the switch is still held;
//   2. a late switch during an open workout with a set just logged: no reload, no notice over the workout, the set is
//      kept, and files loaded on demand are the page's own (also after the worker was stopped, and with no signal);
//   3. two tabs, one old and one reloaded; the old build goes once the old tab is closed;
//   4. the first update to this code: a page still running version 347's js/reliability.js.
// Run: NODE_PATH=<playwright> node tests/update-late.cjs
const path = require('path'), { execFileSync } = require('child_process');
const { launch, finishSignUp } = require('./browser.cjs');
const { start, CHROMIUM_ARGS } = require('./lib/slow-server.cjs');
const ROOT = path.resolve(__dirname, '..'), KEY = 'shred_qk_v1';
let fails = 0; const check = (n, ok, got) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${ok ? '' : `  — ${(typeof got === 'string' ? got : JSON.stringify(got) ?? '').slice(0, 500)}`}`); if (!ok) fails++; };
setTimeout(() => { console.log('FAIL the run did not finish within 12 minutes'); process.exit(1); }, 12 * 60e3).unref();
const USABLE = () => !!document.querySelector('#dateLine')?.textContent.trim();
const ONLY = process.env.PART; // e.g. PART=4: one part only, while working on it
(async () => {
  const srv = await start({ root: ROOT }), b = await launch({ chromiumArgs: CHROMIUM_ARGS }), errs = [];
  const orig = Object.fromEntries(['sw.js', 'js/crash-guard.js', 'js/reliability.js', 'js/person.js', 'js/must-update.js', 'js/heart3d.js', 'js/heart3d-worker.js'].map(f => [f, srv.read(f)]));
  const deploy = n => { // build n: its number in the page, and an on-demand file that needs something only build n's core file has
    srv.overlay('sw.js', orig['sw.js'].replace(/const CACHE = '([^']+)'/, (m, id) => `const CACHE = '${id}t${n}'`));
    srv.overlay('js/crash-guard.js', orig['js/crash-guard.js'] + `\n;window.__testBuild = ${n};\n`);
    srv.overlay('js/person.js', orig['js/person.js'] + `\nexport const onlyInBuild${n} = ${n};\n`);
    srv.overlay('js/must-update.js', orig['js/must-update.js'] + `\nimport { onlyInBuild${n} } from './person.js'; export const core = onlyInBuild${n};\n`);
    srv.overlay('js/heart3d.js', orig['js/heart3d.js'] + `\nexport const heartOf${n} = ${n};\n`); // the same for a background worker and the file it imports
    srv.overlay('js/heart3d-worker.js', orig['js/heart3d-worker.js'] + `\nimport { heartOf${n} } from './heart3d.js'; postMessage({ madeBy: heartOf${n} });\n`);
  };
  try {
    deploy(1);
    const c0 = await b.newContext({ serviceWorkers: 'block', ignoreHTTPSErrors: true, viewport: { width: 390, height: 844 } }), p0 = await c0.newPage(); await p0.goto(srv.url);
    await p0.waitForSelector('#welcome', { state: 'visible', timeout: 30000 }).catch(() => {}); for (let i = 0; i < 8 && await p0.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p0); await p0.waitForTimeout(400); }
    await p0.waitForFunction(k => localStorage.getItem(k), KEY, { timeout: 30000 });
    await p0.evaluate(k => { const S = JSON.parse(localStorage.getItem(k)), t = Date.now() - 5 * 864e5; S.program = { id: 'massMonster', start: t, blockStart: t, block: 1, log: [], days: 4 }; S.prefs = { ...(S.prefs || {}), checkin: false, logMode: 'quick' }; S.prog = { ...(S.prog || {}), skipDrills: true }; localStorage.setItem(k, JSON.stringify(S)); }, KEY);
    const saved = await p0.evaluate(() => Object.fromEntries(Object.keys(localStorage).map(k => [k, localStorage.getItem(k)]))); await c0.close();

    const phone = async () => { const c = await b.newContext({ ignoreHTTPSErrors: true, viewport: { width: 390, height: 844 } });
      await c.addInitScript(s => { try { if (!localStorage.getItem('shred_qk_v1')) for (const k in s) localStorage.setItem(k, s[k]); } catch {} const ask = ServiceWorker.prototype.postMessage; window.__held = []; ServiceWorker.prototype.postMessage = function (m, ...x) { if (m === 'skipWaiting' && sessionStorage.getItem('hold')) { window.__held.push(this); return; } return ask.call(this, m, ...x); };
        window.__let = async () => { const r = await navigator.serviceWorker.getRegistration(); ask.call(r.waiting, 'skipWaiting'); }; }, saved);
      const tab = async (hold = false) => { const p = await c.newPage(); p.loads = 0; p.on('framenavigated', f => { if (f === p.mainFrame()) p.loads++; }); p.on('pageerror', e => errs.push(e.message)); if (hold) await p.addInitScript(() => sessionStorage.setItem('hold', '1')); await p.goto(srv.url, { waitUntil: 'commit' }); await p.waitForFunction(USABLE, null, { timeout: 45000 }); return p; };
      const p = await tab(); await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 60000 }); await p.close(); return { c, tab }; };
    const build = p => p.evaluate(() => window.__testBuild ?? null).catch(() => null), copies = p => p.evaluate(async () => (await caches.keys()).filter(k => /^shred-qk-v\d+t\d$/.test(k)).map(k => k.slice(-1)).sort().join());
    // Polled from here: a page function that returns a promise counts as "yes" at once in waitForFunction.
    const until = async (p, f, arg, ms) => { for (const end = Date.now() + ms; Date.now() < end;) { if (await p.evaluate(f, arg).catch(() => false)) return true; await p.waitForTimeout(150); } return false; };
    const waiting = p => until(p, async () => !!(await navigator.serviceWorker.getRegistration())?.waiting, null, 60000);
    const took = (p, n) => until(p, async n => { const r = await navigator.serviceWorker.getRegistration(); return !r.waiting && !r.installing && r.active?.state === 'activated' && (await caches.keys()).some(k => k.endsWith('t' + n)); }, n, 30000);
    const seek = p => p.evaluate(() => { navigator.serviceWorker.getRegistration().then(r => r.update()).catch(() => {}); });
    const core = p => p.evaluate(() => import('./js/must-update.js?' + Math.random()).then(m => m.core, e => 'ERROR ' + e.message.slice(0, 120)));
    const worker3d = p => p.evaluate(() => new Promise(r => { const m = new Worker('./js/heart3d-worker.js', { type: 'module' }); const end = x => { m.terminate(); r(x); }; m.addEventListener('message', e => { if (e.data?.madeBy) end(e.data.madeBy); }); m.onerror = e => end('ERROR ' + (e.message || 'did not load')); setTimeout(() => end('no answer'), 8000); }));
    const tapNotice = p => Promise.all([p.waitForEvent('load', { timeout: 45000 }).catch(() => {}), p.click('#updateNow')]).then(() => p.waitForFunction(USABLE, null, { timeout: 45000 }).then(() => true, () => false));

    // ---- 1. The switch never comes ----
    if (!ONLY || ONLY === '1') { const { c, tab } = await phone(); deploy(2); const p = await tab(true); const w = await waiting(p);
      const seen = await p.waitForSelector('#updateNow', { state: 'visible', timeout: 20000 }).then(() => true, () => false);
      check('no switch: the member is told, and the page did not reload by itself', w && seen && p.loads === 1 && await build(p) === 1, { w, seen, loads: p.loads });
      const open = await tapNotice(p); check('its button reloads the page, and the app opens although the switch is still held back', open && p.loads === 2 && await build(p) === 1, { open, loads: p.loads, build: await build(p) });
      check('...on whole files', await core(p) === 1, await core(p));
      await p.evaluate(() => { sessionStorage.removeItem('hold'); }); await p.close(); const q = await tab(); const auto = await q.waitForFunction(() => window.__testBuild === 2, null, { timeout: 60000 }).then(() => true, () => false);
      check('the next time the app opens it takes the new build by itself', auto && await copies(q) === '2', await copies(q)); await c.close(); }

    // ---- 2. A late switch during an open workout ----
    if (!ONLY || ONLY === '2') { deploy(1); const { c, tab } = await phone(), p = await tab(true);
      await p.click('[data-tab="today"]').catch(() => {}); await p.waitForTimeout(400); await p.evaluate(() => document.querySelector('#planStart').click()); await p.waitForTimeout(1200);
      const sets = () => p.evaluate(k => JSON.parse(localStorage.getItem(k)).sessions.filter(x => x.manual && !x.demo).length, KEY), n0 = await sets();
      deploy(2); await seek(p); await waiting(p); await p.waitForTimeout(1500);
      check('open workout: a new build is ready and nothing covers the workout', await p.isVisible('#workout') && !(await p.isVisible('#crashNote').catch(() => false)));
      await p.click('#wlList .wl-row:not(.done) [data-wltick]'); await p.evaluate(() => window.__let()); const t = await took(p, 2); await p.waitForTimeout(3000);
      check('the new build takes over just after a set is ticked: no reload, still in the workout', t && p.loads === 1 && await build(p) === 1 && await p.isVisible('#workout'), { t, loads: p.loads });
      check('...the set is kept, and the next one is logged too', await sets() === n0 + 1 && (await p.click('#wlList .wl-row:not(.done) [data-wltick]').then(() => p.waitForTimeout(600)), await sets()) === n0 + 2, await sets());
      check('...still no notice over the workout', !(await p.isVisible('#crashNote').catch(() => false)));
      check('files loaded on demand are the page\'s own', await core(p) === 1, await core(p));
      const x = await b.newBrowserCDPSession().catch(() => null); let stopped = false;
      { const s = await c.newCDPSession(p); await s.send('ServiceWorker.enable'); await s.send('ServiceWorker.stopAllWorkers').then(() => { stopped = true; }, () => {}); await p.waitForTimeout(800); await s.detach(); } await x?.detach().catch(() => {});
      check('...also after the worker was stopped and started again', stopped && await core(p) === 1, { stopped, core: await core(p) });
      srv.offline(true); check('...and with no signal', await core(p) === 1, await core(p)); srv.offline(false);
      const wk = await worker3d(p); check('...a background worker started now runs on the page\'s own files', wk === 1, wk);
      check('...and the member can go on ticking sets', await p.isEnabled('#wlList .wl-row:not(.done) [data-wltick]'));
      await p.click('#wlBack'); const shown = await p.waitForSelector('#updateNow', { state: 'visible', timeout: 8000 }).then(() => true, () => false);
      check('the workout is closed: now the notice comes', shown && p.loads === 1, { shown, loads: p.loads });
      await p.click('[data-tab="today"]').catch(() => {}); await p.evaluate(() => document.querySelector('#planStart').click()); await p.waitForTimeout(2500);
      check('the workout is opened again under the notice: it gets out of the way', await p.isVisible('#workout') && !(await p.isVisible('#crashNote').catch(() => false)));
      await p.click('#wlBack'); await p.waitForSelector('#updateNow', { state: 'visible', timeout: 8000 }).catch(() => {});
      const open = await tapNotice(p); check('Update now: the new build, whole, with both sets', open && await build(p) === 2 && await core(p) === 2 && await worker3d(p) === 2 && await sets() === n0 + 2, { open, build: await build(p), core: await core(p), sets: await sets() }); await c.close(); }

    // ---- 3. Two tabs ----
    if (!ONLY || ONLY === '3') { deploy(1); const { c, tab } = await phone(), A = await tab(), B = await tab(); for (const p of [A, B]) { await p.click('.tabs [data-tab=train]'); await p.waitForTimeout(300); }
      deploy(2); await seek(A); await A.waitForSelector('#updateNow', { state: 'visible', timeout: 60000 }).catch(() => {}); const open = await tapNotice(A); await took(A, 2); await B.waitForTimeout(1500);
      check('two tabs: the one that chose is on the new build', open && await build(A) === 2 && await core(A) === 2, { b: await build(A), c: await core(A) });
      check('...the other is not reloaded under the member, keeps its own files and is offered the update', B.loads === 1 && await build(B) === 1 && await core(B) === 1 && await B.isVisible('#updateNow'), { loads: B.loads, core: await core(B) });
      srv.offline(true); check('...no signal: both tabs load their own files', await core(A) === 2 && await core(B) === 1, [await core(A), await core(B)]); srv.offline(false);
      check('...both builds are kept meanwhile', await copies(A) === '1,2', await copies(A));
      await B.close(); await A.reload({ waitUntil: 'commit' }); await A.waitForFunction(USABLE, null, { timeout: 45000 }); await A.waitForTimeout(800);
      check('the old tab is closed: the old build goes at the next page load', await copies(A) === '2', await copies(A)); await c.close(); }

    // ---- 4. A page still running version 347 ----
    if (!ONLY || ONLY === '4') { let old = null; try { old = execFileSync('git', ['show', 'v347-source:js/reliability.js'], { cwd: ROOT }).toString(); } catch {}
      if (!old) check('version 347 is in this checkout', false, 'tag v347-source not found'); else {
        const sw347 = execFileSync('git', ['show', 'v347-source:sw.js'], { cwd: ROOT, maxBuffer: 1e8 }).toString(), list = /const SHELL = \[[\s\S]*?\n\];/;
        deploy(1); srv.overlay('js/reliability.js', old); srv.overlay('sw.js', sw347.replace(/const CACHE = '([^']+)'/, (m, id) => `const CACHE = '${id}t1'`).replace(list, () => list.exec(orig['sw.js'])[0]));
        const { c, tab } = await phone(), p = await tab(true); await p.click('.tabs [data-tab=train]'); deploy(2); srv.overlay('js/reliability.js', orig['js/reliability.js']); await seek(p); const w = await waiting(p); check('from 347: the new build is ready', w, await p.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); return JSON.stringify({ i: r?.installing?.state, w: r?.waiting?.state, a: r?.active?.state, b: window.__testBuild, k: await caches.keys() }); }));
        await Promise.all([p.waitForEvent('load', { timeout: 45000 }).catch(() => {}), p.evaluate(() => window.__let())]); const open = await p.waitForFunction(() => window.__testBuild === 2, null, { timeout: 45000 }).then(() => p.waitForFunction(USABLE, null, { timeout: 45000 })).then(() => true, () => false);
        check('from 347: its page reloads itself at the switch, as it always did, onto the new build, whole', open && p.loads === 2 && await core(p) === 2, { open, loads: p.loads, core: await core(p) });
        await p.reload({ waitUntil: 'commit' }); await p.waitForFunction(USABLE, null, { timeout: 45000 }); await p.waitForTimeout(800); check('...and 347\'s copy is gone by the next page load', await copies(p) === '2', await copies(p)); await c.close(); } }
    check('no JavaScript error in the whole run', errs.length === 0, [...new Set(errs)].slice(0, 4).join(' | '));
  } catch (e) { check('the run finished', false, e.stack || e.message); }
  await b.close(); await srv.close(); console.log(fails ? `\nupdate-late: ${fails} FAILED` : '\nupdate-late: all pass'); process.exit(fails ? 1 : 0);
})();
