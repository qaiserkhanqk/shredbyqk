// The anatomy viewer reached the way a person reaches it (17 Dec 2026): the "Explore the muscles in 3D" button on a
// Daily Gym exercise, and the "See the knee in 3D" button on an active knee programme. anatomyViewer is on (QK, 17 Dec).
// Run: NODE_PATH=<playwright> node tests/anatomy-entry-ui.cjs
const { launch } = require('./browser.cjs');
const { signUp } = require('./lib/signup.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.glb': 'model/gltf-binary', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json' };
let fails = 0, count = 0;
const check = (name, ok, detail = '') => { count++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
const serve = r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, decodeURIComponent(p));
  if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); };

(async () => {
  const b = await launch(), errs = [];
  try {
    const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } }); await c.route('https://shred.local/**', serve);
    await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    const tap = async sel => { await p.click(sel); await p.waitForTimeout(150); };
    await p.goto('https://shred.local/'); await p.waitForTimeout(400);
    await signUp(p, { route: 'rehab', injury: 'Knee', name: 'Test' }); await p.waitForTimeout(800);
    check('the anatomy switch is on', await p.evaluate(async () => (await import('/js/move-contract.js')).moveFlag('anatomyViewer')));

    // Rehab: start the knee OA programme, then open the knee from the plan.
    await tap('#condList [data-cond=oaClass]');
    // 31 Dec 2026: only rows that ask something ([data-i]). The arthritis check now also shows the saved age, a line with a Change button and no yes/no.
    for (let i = 0; ; i++) { const rows = await p.$$('#flagList .flag-q[data-i]'); if (i >= rows.length) break; await (await rows[i].$((await rows[i].getAttribute('data-i')) === 'dx' ? '[data-v="1"]' : '[data-v="0"]')).click(); }
    await tap('#safetyGo'); await tap('#seePlan'); await tap('#startPlan'); await p.waitForTimeout(500);
    await p.evaluate(() => { window.__shred.S.rehab.active.injured = 'R'; window.__shred.renderRehab(); }); await p.waitForTimeout(300);
    const btn = await p.$('#rehabActive [data-anatrehab]');
    check('the plan offers the knee in 3D, labelled reference anatomy', !!btn && /See the knee in 3D \(reference anatomy\)/.test(await btn.textContent()));
    if (btn) { await btn.click(); await p.waitForSelector('.av-sheet', { timeout: 5000 }).catch(() => {}); }
    check('it opens the viewer on the right knee', (await p.textContent('#avTitle').catch(() => '')).trim() === 'Right knee');
    await p.click('.av-sheet [data-av=close]').catch(() => {}); await p.waitForTimeout(200);
    check('closing returns to the plan', !(await p.$('.av-sheet')) && await p.isVisible('#rehabActive'));

    // Daily Gym: the squat card offers the muscles in 3D and opens on the quads.
    await p.evaluate(() => window.__shred.openWorkLog(['squat'])); await p.waitForTimeout(600);
    const gb = await p.$('#wlList [data-anat="squat"]');
    check('the squat card offers "Explore the muscles in 3D"', !!gb && /Explore the muscles in 3D/.test(await gb.textContent()));
    if (gb) { await gb.click(); await p.waitForSelector('.av-sheet', { timeout: 5000 }).catch(() => {}); }
    check('it opens on the squat\'s main muscles', (await p.textContent('#avTitle').catch(() => '')).trim() === 'Quads · Back Squat');
    check('the info panel names the main muscle', /Left rectus femoris/.test(await p.textContent('.av-info h3').catch(() => '')));
    await p.keyboard.press('Escape'); await p.waitForTimeout(200);
    check('Escape closes it and the workout is still there', !(await p.$('.av-sheet')) && !!(await p.$('#wlList [data-wlex="squat"]')));
    check('opening the viewer saved nothing new', await p.evaluate(() => !JSON.stringify(window.__shred.S).includes('av-')));
    check('no page errors', !errs.length, errs.join(' | '));
  } catch (e) { check('ran without throwing', false, e.stack); }
  await b.close();
  console.log(`anatomy-entry-ui: ${count - fails}/${count} passed`);
  process.exit(fails ? 1 : 0);
})();
