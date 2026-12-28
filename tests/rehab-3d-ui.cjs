// Rehab movement check in 3D (15 Dec 2026), switch anatomyViewer ON and OFF on this device only.
// A knee movement check is fed two made-up results (a knee-bend reading with made-up skeleton frames, through the
// same storeRom path a camera check uses; window.__shred.romSample exists on demo devices only). Checks:
//  ON: the results page offers "View in 3D" for the measured check only; it opens the 3D skeleton with the knee
//      isolated and the check's own number in words; no storage write holds the frames; the plan drops them.
//  OFF: no "View in 3D" anywhere, results page unchanged.
// Synthetic data only. Run: node tests/rehab-3d-ui.cjs
const { launch } = require('./browser.cjs');
const { signUp } = require('./lib/signup.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.task': 'application/octet-stream', '.png': 'image/png', '.woff2': 'font/woff2', '.glb': 'model/gltf-binary' };
let fails = 0, n = 0;
const check = (name, ok, detail = '') => { n++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + String(detail).slice(0, 300) : ''}`); };
const serve = r => { const u = new URL(r.request().url()); if (u.host !== 'shred.local') return r.fulfill({ status: 200, body: '' });
  let p = u.pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); };
const answer = async p => { for (let i = 0; ; i++) { const rows = await p.$$('#flagList .flag-q'); if (i >= rows.length) break; const id = await rows[i].getAttribute('data-i'); await (await rows[i].$(id === 'dx' ? '[data-v="1"]' : '[data-v="0"]')).click(); } };
const SHOT = path.join(ROOT, 'docs/validation/2026-12-15-movement/user-journeys/rehab-7-check-in-3d.png');

async function run(b, on) {
  const tag = on ? 'ON' : 'OFF', errs = [];
  const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  await c.route('**/*', serve);
  await c.addInitScript(f => { try { localStorage.setItem('qk_demo', '1'); localStorage.setItem('shred_move_flags_v1', f); } catch {} }, JSON.stringify({ anatomyViewer: on, rehabResults: true }));
  const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.clock.install({ time: new Date('2026-12-16T14:00:00+04:00') });
  await p.goto('https://shred.local/'); await p.waitForTimeout(500);
  await signUp(p, { route: 'physical', name: 'Test' }); await p.waitForTimeout(600);
  await p.evaluate(() => { window.__shred.S.profile.age = 30; window.__shred.S.profile.ageSetAt = Date.now(); });
  await p.click('.tabs [data-tab=train]'); await p.waitForTimeout(200);
  await p.evaluate(() => ['#rehabTools', '#athleteTools'].forEach(s => { const e = document.querySelector(s); if (e) e.hidden = false; }));
  await p.click('#train [data-go=rehab]').catch(() => {}); await p.waitForTimeout(300);
  await p.click('[data-area=Knee]'); await p.click('[data-screen=Knee]'); await p.waitForTimeout(200);
  await answer(p); await p.click('#safetyGo'); await p.click('#seePlan'); await p.waitForTimeout(300);
  // Step 1: knee bend (left) "measured" from made-up frames; then skip the rest.
  const fed = await p.evaluate(async () => { const { sampleSquat3d } = await import('/js/move-preview.js'); return window.__shred.romSample(sampleSquat3d(), 112); });
  check(`${tag}: a made-up knee-bend result fed through the camera check's save path`, fed === true);
  await p.waitForTimeout(300);
  await p.click('#scrPain'); for (let i = 0; i < 3; i++) { await p.click('#scrCant'); await p.waitForTimeout(80); }
  await p.waitForTimeout(400);
  const btns = await p.$$('#rsheetBody [data-view3d]');
  if (!on) check(`${tag}: no "View in 3D" on the results page`, btns.length === 0 && /What could we check\?/.test(await p.textContent('#rsheetBody')));
  else {
    check(`${tag}: "View in 3D" offered for the measured check only`, btns.length === 1 && (await btns[0].getAttribute('data-view3d')) === 'kneeFlexion|L', btns.length);
    check(`${tag}: frames not written to storage`, await p.evaluate(() => !Object.keys(localStorage).some(k => /"w":\[\[|"px":\[/.test(localStorage.getItem(k) || ''))));
    await btns[0].click();
    await p.waitForSelector('#rsheetBody [data-r3d] .mv-canvas3d', { timeout: 20000 }).catch(() => {});
    const three = !!(await p.$('#rsheetBody [data-r3d] .mv-canvas3d'));
    check(`${tag}: the 3D skeleton opens inside the results page`, three);
    // 17 Dec 2026, QK master brief rev 3: no arc by default; "Measure knee" is offered and draws a thin neutral line,
    // with the one wording "Knee bend: about 112° (0° = straight)".
    const iso = await p.$('#rsheetBody [data-r3d] [data-act="measure"]');
    check(`${tag}: knee measurement offered, off at first`, !!iso && (await iso.getAttribute('aria-pressed')) === 'false' && !(await p.$('#rsheetBody [data-r3d] .mv-arc')));
    if (iso) await iso.click();
    const txt = (await p.textContent('#rsheetBody [data-r3d] .mv-inspect')) || '';
    check(`${tag}: the check's own number in words, an estimate, nothing measured by the view`, /Knee bend this check: about 112° \(0° = straight\)/.test(txt) && /estimates, not clinical measurements/.test(txt), txt);
    check(`${tag}: no diagnosis or accuracy words`, !/diagnos|accurate|validated|treat|cure/i.test(await p.textContent('#rsheetBody [data-r3d]')));
    check(`${tag}: privacy line says memory only, no video`, /memory/.test(await p.textContent('#rsheetBody [data-r3d]')) && /No video is kept/.test(await p.textContent('#rsheetBody [data-r3d]')));
    const arc = await p.evaluate(() => { const g = document.querySelector('#rsheetBody [data-r3d] .mv-arc'); if (!g) return 0; const d = g.getContext('2d').getImageData(0, 0, g.width, g.height).data; let k = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 40) k++; return k; });
    check(`${tag}: the measurement line and label drawn at the knee`, arc > 300, arc);
    // Screenshot at the made-up movement's deepest point (one rep every 2 s, so 1 s in), whole phone screen.
    await p.$eval('#rsheetBody [data-r3d] [data-act="scrub"]', el => { el.value = '250'; el.dispatchEvent(new Event('input', { bubbles: true })); });
    await p.waitForTimeout(200);
    await p.$eval('#rsheetBody [data-r3d] .mv-stage', el => el.scrollIntoView({ block: 'start' })); await p.waitForTimeout(150);
    await p.screenshot({ path: SHOT });
    await p.click('#rrPlan'); await p.waitForTimeout(300);
    check(`${tag}: opening the plan drops the 3D view`, (await p.$$('.mv-canvas3d')).length === 0 && /Step 4 of 4/.test(await p.textContent('#rsheetBody')));
  }
  check(`${tag}: no page errors`, errs.length === 0, errs.slice(0, 3).join(' | '));
  await c.close();
}

(async () => {
  const b = await launch({ chromiumArgs: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try { await run(b, false); await run(b, true); } catch (e) { check('crashed: ' + e.message, false); }
  await b.close();
  console.log(fails ? `${fails} FAILED of ${n}` : `ALL PASS (${n})`); process.exit(fails ? 1 : 0);
})();
