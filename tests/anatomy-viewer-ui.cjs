// The shared anatomy viewer sheet in a real browser (js/anatomy-viewer-ui.js, 17 Dec 2026). Opens it as the rehab plan
// and Daily Gym do, checks it draws the bundled model, that a part can be found and selected from the list and by
// tapping, that the layers change the picture, that it gives the GPU back on close, and the fallback when WebGL is off.
// Screens: docs/anatomy/.
// Run: NODE_PATH=<playwright> node tests/anatomy-viewer-ui.cjs
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), OUT = path.join(ROOT, 'docs/anatomy');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.glb': 'model/gltf-binary', '.webmanifest': 'application/manifest+json' };
let fails = 0, count = 0;
const check = (name, ok, detail = '') => { count++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
fs.mkdirSync(OUT, { recursive: true });

(async () => {
  const b = await launch(), errs = [];
  const serve = r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, decodeURIComponent(p));
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); };
  const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 }, timezoneId: 'Asia/Dubai' });
  await c.route('https://shred.local/**', serve);
  await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
  const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message));
  // Non-background pixels on the 3D canvas (the studio background is near-black graphite).
  const lit = () => p.evaluate(() => {
    const cv = document.querySelector('.av-canvas'); if (!cv || cv.hidden) return -1;
    const t = document.createElement('canvas'); t.width = 90; t.height = 112; const g = t.getContext('2d'); g.drawImage(cv, 0, 0, 90, 112);
    const d = g.getImageData(0, 0, 90, 112).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 240) n++; return n;
  });
  const open = ctx => p.evaluate(async ctx => { const m = await import('/js/anatomy-viewer-ui.js'); window.__av = m.openAnatomy(ctx, { S: { sessions: [] }, lib: {} }); }, ctx);
  const waitDrawn = async () => { for (let i = 0; i < 40; i++) { if ((await lit()) > 30) return true; await p.waitForTimeout(250); } return false; };

  try {
    await p.goto('https://shred.local/'); await p.waitForTimeout(600); await finishSignUp(p); await p.waitForTimeout(500);
    const webgl2 = await p.evaluate(() => !!document.createElement('canvas').getContext('webgl2'));
    check('this browser offers WebGL 2', webgl2);

    // Rehab: right knee, bones layer, the knee isolated.
    const t0 = Date.now(); await open({ feature: 'rehab', joint: 'knee', side: 'R' });
    check('sheet opens as a dialog', await p.isVisible('.av-sheet[role=dialog][aria-modal=true]'));
    check('labelled reference anatomy', (await p.textContent('.av-kind')).trim() === 'Reference anatomy');
    check('title names the side and joint', (await p.textContent('#avTitle')).trim() === 'Right knee', await p.textContent('#avTitle'));
    check('close button has focus', await p.evaluate(() => document.activeElement?.dataset?.av === 'close'));
    check('says cross-sections are not available', /Cross-sections and cut-away slices are not available/.test(await p.textContent('.av-note')));
    const drawn = await waitDrawn(), firstDraw = Date.now() - t0;
    check('the bundled model draws', drawn, String(await lit()));
    console.log(`     first picture after ${firstDraw} ms (local files, headless)`);
    check('the right thigh bone is selected first', /Right thigh bone/.test(await p.textContent('.av-info h3')), await p.textContent('.av-info'));
    await p.locator('.av-sheet').screenshot({ path: path.join(OUT, 'viewer-rehab-knee.png') });

    // Search, missing deep muscle, list selection.
    // 17 Dec 2026: vastus intermedius is now in the bundled file; the missing case is latissimus dorsi (not in BodyParts3D 4.0).
    await p.fill('.av-sheet [data-av=q]', 'latissimus dorsi');
    check('a muscle not in the model is said to be missing', /latissimus dorsi: not in the bundled model/.test(await p.textContent('.av-list')));
    await p.fill('.av-sheet [data-av=q]', 'glutes');
    await p.click('.av-list [data-id="gluteus maximus|L"]'); await p.waitForTimeout(200);
    check('picking from the list selects it', /Left gluteus maximus/.test(await p.textContent('.av-info h3')));
    check('what it does is shown, marked for review', /Extends the hip/.test(await p.textContent('.av-info')) && /pending review by a physiotherapist/.test(await p.textContent('.av-info')));
    check('the selected list item is pressed', (await p.getAttribute('.av-list [data-id="gluteus maximus|L"]', 'aria-pressed')) === 'true');

    // Layers change the picture.
    await p.click('.av-sheet [data-layer=combined]'); await p.waitForTimeout(1500); const both = await lit();
    await p.click('.av-sheet [data-layer=bones]'); await p.waitForTimeout(400); const bonesOnly = await lit();
    check('Both and Bones draw different pictures', both !== bonesOnly, `${both} vs ${bonesOnly}`);
    check('layer buttons report their state', (await p.getAttribute('.av-sheet [data-layer=bones]', 'aria-pressed')) === 'true');

    // Rotate by dragging; tap selects a part.
    const box = await p.locator('.av-canvas').boundingBox();
    const before = await lit();
    await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await p.mouse.down(); await p.mouse.move(box.x + box.width / 2 + 120, box.y + box.height / 2, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(300);
    check('dragging turns the body', (await lit()) !== before);
    await p.fill('.av-sheet [data-av=q]', ''); await p.click('.av-sheet [data-layer=muscles]'); await p.waitForTimeout(200);
    const mlist = await p.evaluate(() => [...document.querySelectorAll('.av-list [data-id]')].map(b => b.dataset.id));
    check('Muscles layer, no search: hand, foot and neck muscles listed once each', mlist.length === 99 && ['dorsal interossei of hand|L', 'abductor hallucis|L', 'sternocleidomastoid|L'].every(i => mlist.includes(i)), `${mlist.length} ${mlist.filter(i => !i.endsWith('|L')).join()}`);
    await p.click('.av-sheet [data-av=reset]'); await p.waitForTimeout(300);
    await p.click('.av-sheet [data-layer=bones]'); await p.waitForTimeout(300);
    // 17 Dec 2026: with 99 muscles the empty list is grouped by region and follows the layer, so bones are never cut off.
    await p.fill('.av-sheet [data-av=q]', '');
    check('Bones layer, no search: every bone listed, no muscles', await p.evaluate(() => { const ids = [...document.querySelectorAll('.av-list [data-id]')].map(b => b.dataset.id); return ids.length === 17 && !ids.some(i => i.includes('|')); }));
    check('the list has region headings', (await p.$$('.av-list .av-region')).length >= 8);
    await p.fill('.av-sheet [data-av=q]', ''); await p.click('.av-list [data-id="femurL"]'); // select something else first, so the tap has to change it
    await p.locator('.av-canvas').scrollIntoViewIfNeeded(); const box2 = await p.locator('.av-canvas').boundingBox(); // the list click scrolls the sheet
    await p.mouse.click(box2.x + box2.width / 2, box2.y + box2.height / 2); await p.waitForTimeout(300);
    const tapped = (await p.textContent('.av-info h3')).trim();
    check('the knee view is centred on the knee: a tap in the middle selects a right thigh or shin bone', /Right (thigh|shin) bone/.test(tapped), tapped);

    // Close gives the GPU back.
    await p.evaluate(() => { const cv = document.querySelector('.av-canvas'); window.__gl = cv.getContext('webgl2'); });
    await p.click('.av-sheet [data-av=close]'); await p.waitForTimeout(200);
    check('close removes the sheet', !(await p.$('.av-sheet')));
    check('close releases the graphics context', await p.evaluate(() => window.__gl.isContextLost()));

    // Gym: squat, the main target on the left side, muscles in view.
    await open({ feature: 'gym', muscles: ['Quads', 'Glutes'], exercise: 'Squat' });
    await waitDrawn(); await p.waitForTimeout(1500);
    check('gym title names the group and exercise', (await p.textContent('#avTitle')).trim() === 'Quads · Squat');
    check('gym opens on the main target', /Left rectus femoris/.test(await p.textContent('.av-info h3')));
    check('gym note says it is not measured from the set', /Not measured from your set/.test(await p.textContent('.av-note')));
    await p.locator('.av-sheet').screenshot({ path: path.join(OUT, 'viewer-gym-squat.png') });
    await p.keyboard.press('Escape'); await p.waitForTimeout(200);
    check('Escape closes it', !(await p.$('.av-sheet')));

    // Opening twice keeps one sheet.
    await open({ feature: 'rehab', joint: 'hip', side: 'L' }); await open({ feature: 'rehab', joint: 'hip', side: 'L' });
    check('only one sheet at a time', (await p.$$('.av-sheet')).length === 1);
    await p.evaluate(() => window.__av.close());

    check('no page errors', !errs.length, errs.join(' | '));
    // No WebGL: a plain-words fallback and the list still works. (Turning off every canvas also breaks the app's own 2D
    // drawing behind the sheet, so page errors are checked above, before this step.)
    await p.evaluate(() => { HTMLCanvasElement.prototype.getContext = function () { return null; }; });
    await open({ feature: 'rehab', joint: 'knee', side: 'L' }); await p.waitForTimeout(1500);
    check('fallback text when 3D is not available', /needs WebGL 2/.test(await p.textContent('.av-fallback')));
    await p.click('.av-list [data-id="femurL"]');
    check('the list and facts still work without 3D', /Left thigh bone/.test(await p.textContent('.av-info h3')));
    await p.locator('.av-sheet').screenshot({ path: path.join(OUT, 'viewer-no-webgl.png') });
    await p.evaluate(() => window.__av.close());
  } catch (e) { check('ran without throwing', false, e.stack); }
  await b.close();
  console.log(`anatomy-viewer-ui: ${count - fails}/${count} passed`);
  process.exit(fails ? 1 : 0);
})();
