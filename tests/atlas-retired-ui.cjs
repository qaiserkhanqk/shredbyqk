// Atlas and the skin cross-section are retired (QK final brief "Remove Atlas comprehensively", 19 Dec 2026).
// An upgraded phone is simulated: the old switches are saved (atlasV2, skinTissue3D), the old ?atlas=1 tab latch is in
// sessionStorage, the link is opened with ?atlas=1, and an older cache still holds Atlas files. The real service worker
// runs. Checks: zero requests for retired files reach the server, an older cached copy is never served, the switches
// and latch are cleared, and no screen shows an Atlas or cross-section way in. Shared models (skeleton, heart) still load.
// Run: node tests/atlas-retired-ui.cjs
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.bin': 'application/octet-stream', '.glb': 'model/gltf-binary', '.webmanifest': 'application/manifest+json' };
const RETIRED = /\/(models\/atlas-v2\/|js\/atlas-v2\/|js\/skin3d(-worker)?\.js)/;
let fails = 0;
const check = (name, ok, detail = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };

(async () => {
  const b = await launch(), served = [], errs = [];
  try {
    const c = await b.newContext({ serviceWorkers: 'allow', viewport: { width: 390, height: 844 } });
    await c.route('https://shred.local/**', r => { const u = new URL(r.request().url()); let p = u.pathname; if (p === '/') p = '/index.html';
      served.push(p); const f = path.join(ROOT, p);
      if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' });
      r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); });
    await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
    await c.route(u => !/^https:\/\/(shred\.local|fonts\.(googleapis|gstatic)\.com)\//.test(u.href) && !/^(data|blob):/.test(u.href), r => r.abort());
    // The upgraded phone: old switches and the old tab latch.
    await c.addInitScript(() => { try {
      if (!sessionStorage.getItem('__seeded')) { sessionStorage.setItem('__seeded', '1'); sessionStorage.setItem('qk_atlas', '1');
        localStorage.setItem('shred_proto_flags_v1', JSON.stringify({ atlasV2: true, skinTissue3D: true, scalpScanner: true }));
        // An older build's cache still holds Atlas files (seeded before the new service worker installs).
        caches.open('shred-qk-v1').then(old => Promise.all([old.put('/js/atlas-v2/host.js', new Response('export const x = 1;', { headers: { 'content-type': 'text/javascript' } })), old.put('/models/atlas-v2/body.bin', new Response(new Uint8Array(8)))])); }
    } catch {} });
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());

    await p.goto('https://shred.local/?atlas=1'); await finishSignUp(p);
    await p.evaluate(() => navigator.serviceWorker.ready.then(() => true)); await p.reload(); await p.waitForTimeout(800);
    await p.goto('https://shred.local/?atlas=1#atlas'); await p.waitForTimeout(1500);
    check('the service worker controls the page', await p.evaluate(() => !!navigator.serviceWorker.controller));
    const flags = await p.evaluate(() => JSON.parse(localStorage.getItem('shred_proto_flags_v1') || '{}'));
    check('old Atlas and cross-section switches are cleared from saved flags (other flags kept)', !('atlasV2' in flags) && !('skinTissue3D' in flags) && flags.scalpScanner === true, JSON.stringify(flags));
    check('the old ?atlas=1 tab latch is cleared', await p.evaluate(() => sessionStorage.getItem('qk_atlas') === null));
    check('the Atlas gate stays off even with ?atlas=1 in the link', await p.evaluate(async () => (await import('/js/proto-flags.js')).atlasOn() === false));

    // A cached older module asking for retired files gets nothing back, and nothing reaches the server.
    const before = served.length;
    const got = await p.evaluate(async () => Promise.all(['/js/atlas-v2/host.js', '/js/atlas-v2/viewer.js', '/models/atlas-v2/body.bin', '/js/skin3d.js', '/js/skin3d-worker.js'].map(u => fetch(u).then(r => r.status, () => 'error'))));
    check('retired files answer 410 from the service worker, even when an old cache holds them', got.every(s => s === 410), got.join(','));
    check('no request for a retired file reached the server', !served.slice(before).some(x => RETIRED.test(x)) && !served.some(x => RETIRED.test(x)), served.filter(x => RETIRED.test(x)).join(','));

    // Walk the screens that used to offer Atlas or the cross-section.
    for (const id of ['today', 'move', 'longevity', 'skin', 'hair', 'twin', 'brain']) { await p.evaluate(t => window.__shred.tab(t), id); await p.waitForTimeout(500); }
    const words = await p.evaluate(() => [...document.querySelectorAll('button, a, [role=button], summary')].filter(e => e.offsetParent || e.closest('details')).map(e => e.textContent.trim()).filter(t => /\batlas\b|explore (the|your) body|cutaway|cross-section|under the skin/i.test(t)));
    check('no Atlas, cutaway or cross-section button or link anywhere', words.length === 0, words.join(' | '));
    check('no skin cross-section boxes left in the page', await p.evaluate(() => !document.querySelector('#skTissue, #hrTissue, #atlasBox')));
    check('still zero retired-file requests after walking every screen', !served.some(x => RETIRED.test(x)), served.filter(x => RETIRED.test(x)).join(','));
    // 26 Dec 2026 (audit A09): an update removes only this app's own builds, named shred-qk-v… as every real one has been.
    check('the old cache was removed when the new service worker took over', await p.evaluate(async () => !(await caches.keys()).includes('shred-qk-v1')));
    check('no page errors', !errs.length, errs.join(' | '));
  } finally { await b.close(); }
  console.log(fails ? `${fails} FAILED` : 'atlas-retired-ui: all pass');
  process.exit(fails ? 1 : 0);
})();
