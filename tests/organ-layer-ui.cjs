// Organ layer in the anatomy viewer, in a real browser (17 Dec 2026). With ORGAN_FLAGS.organViews off (as shipped):
// no Organs button, no organ file fetched, the picture unchanged. Switched on for this test only (passed as the
// viewer's flags option; the shipped switch is not touched): the Organs button draws the organs inside the rib cage
// and pelvis, in their own colours, with the muscles turned see-through. Screens: docs/anatomy/organ-layer-*.png.
// Run: NODE_PATH=<playwright> node tests/organ-layer-ui.cjs
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), OUT = path.join(ROOT, 'docs/anatomy');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.glb': 'model/gltf-binary', '.webmanifest': 'application/manifest+json' };
let fails = 0, count = 0;
const check = (name, ok, detail = '') => { count++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
fs.mkdirSync(OUT, { recursive: true });

(async () => {
  const b = await launch(), errs = [], fetched = [];
  const serve = r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, decodeURIComponent(p)); fetched.push(p);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); };
  const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 }, timezoneId: 'Asia/Dubai' });
  await c.route('https://shred.local/**', serve);
  await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
  const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message));
  const open = (ctx, flags) => p.evaluate(async ([ctx, flags]) => { const m = await import('/js/anatomy-viewer-ui.js'); window.__av = m.openAnatomy(ctx, { S: { sessions: [] }, lib: {}, ...(flags ? { flags } : {}) }); }, [ctx, flags]);
  // Canvas frames are kept in the page (window.__px[name], RGBA) and compared there: copying 2.6 M values out is slow.
  const snap = name => p.evaluate(name => { const cv = document.querySelector('.av-canvas'), t = document.createElement('canvas'); t.width = cv.width; t.height = cv.height;
    const g = t.getContext('2d'); g.drawImage(cv, 0, 0); const d = g.getImageData(0, 0, t.width, t.height).data; (window.__px ||= {})[name] = d;
    let h = 2166136261; for (let i = 0; i < d.length; i++) h = Math.imul(h ^ d[i], 16777619) >>> 0; return h; }, name);
  const settle = async () => { await p.waitForTimeout(400); for (let i = 0; i < 30; i++) { const a = await snap('_'); await p.waitForTimeout(300); if (a === await snap('_')) return; } };
  // Pixels that differ between two kept frames: count, bounding box (canvas px), and the share within rows y0..y1.
  const diffBox = (a, b, rows = null) => p.evaluate(([a, b, rows]) => { const A = window.__px[a], B = window.__px[b], W = document.querySelector('.av-canvas').width;
    let n = 0, inn = 0, x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
    for (let i = 0; i < A.length; i += 4) if (Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2]) > 24) { n++; const x = (i / 4) % W, y = Math.floor(i / 4 / W); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); if (rows && y >= rows[0] && y <= rows[1]) inn++; }
    return { n, x0, y0, x1, y1, share: inn / (n || 1) }; }, [a, b, rows]);
  // Frame the trunk: look at the middle of the trunk, closer in, straight on.
  const frameTrunk = () => p.evaluate(() => { Object.assign(window.__av.state, { pan: [0, 0.22], zoom: 2.1, pitch: 0, yaw: 0 }); });
  const redraw = () => p.click('.av-sheet [data-av=zin]').then(() => p.click('.av-sheet [data-av=zout]'));

  try {
    await p.goto('https://shred.local/'); await p.waitForTimeout(600); await finishSignUp(p); await p.waitForTimeout(500);

    // ---- Switch OFF. 18 Dec 2026 (QK: "turn it on"): organ views now ship ON, so "off" is passed explicitly; turning
    // the switch off must still give exactly the viewer from before the organ layer.
    const shipped = await p.evaluate(async () => (await import('/js/organs.js')).ORGAN_FLAGS.organViews);
    check('organ views ship switched on (QK, 18 Dec 2026)', shipped === true);
    fetched.length = 0;
    await open({ feature: 'gym', muscles: ['Core'], exercise: 'Side plank' }, { organViews: false });
    await p.waitForTimeout(500); await settle(); await frameTrunk(); await redraw(); await settle();
    check('off: no Organs button', !(await p.$('.av-sheet [data-av=organs]')));
    check('off: no organ note', !(await p.$('.av-organ-note')));
    check('off: the organ file is never fetched', !fetched.some(f => /organs-\w+\.glb/.test(f)), fetched.filter(f => f.endsWith('.glb')).join());
    check('off: bones and muscles still load', fetched.some(f => /skeleton/.test(f)) && fetched.some(f => /muscles-\w+\.glb/.test(f)));
    const offPx = await snap('off');
    await p.locator('.av-sheet').screenshot({ path: path.join(OUT, 'organ-layer-off.png') });
    await p.evaluate(() => window.__av.close());

    // ---- Switch ON for this test: organs offered, not shown until asked.
    fetched.length = 0;
    await open({ feature: 'gym', muscles: ['Core'], exercise: 'Side plank' }, { organViews: true });
    await p.waitForTimeout(500); await settle(); await frameTrunk(); await redraw(); await settle();
    check('on: Organs button offered, not pressed', (await p.getAttribute('.av-sheet [data-av=organs]', 'aria-pressed')) === 'false');
    check('on: the organ file is fetched', fetched.some(f => /organs-\w+\.glb/.test(f)));
    const onIdle = await snap('onIdle');
    check('on, organs not chosen: the picture is the same as with the switch off', onIdle === offPx, `${(await diffBox('off', 'onIdle')).n} pixels differ`);

    // Bones layer: organs vs none, so the change is the organs alone; it must lie inside the rib cage / pelvis on screen.
    await p.click('.av-sheet [data-layer=bones]'); await settle(); await snap('bonesOff');
    await p.click('.av-sheet [data-av=organs]'); await settle(); await snap('bonesOn');
    check('Organs button reports its state', (await p.getAttribute('.av-sheet [data-av=organs]', 'aria-pressed')) === 'true');
    check('the organ note appears, reference anatomy', await p.isVisible('.av-organ-note') && /Reference anatomy, not a picture of your organs/.test(await p.textContent('.av-organ-note')));
    const trunk = await p.evaluate(() => { const pts = window.__av.projected().filter(q => ['torso', 'pelvis', 'neck', 'lumbar'].includes(q.id));
      const by = id => { const s = pts.filter(q => q.id === id); return { x0: Math.min(...s.map(q => q.x)), x1: Math.max(...s.map(q => q.x)), y0: Math.min(...s.map(q => q.y)), y1: Math.max(...s.map(q => q.y)) }; };
      return { torso: by('torso'), pelvis: by('pelvis'), neck: by('neck') }; });
    const d = await diffBox('bonesOff', 'bonesOn', [trunk.torso.y0, trunk.pelvis.y1]);
    console.log('     organs on screen', JSON.stringify(d), 'rib cage', JSON.stringify(trunk.torso), 'pelvis', JSON.stringify(trunk.pelvis));
    check('organs are drawn (a real area of the frame changes)', d.n > 4000, String(d.n));
    const pad = 12;
    check('organs stay within the rib cage and pelvis left to right', d.x0 >= Math.min(trunk.torso.x0, trunk.pelvis.x0) - pad && d.x1 <= Math.max(trunk.torso.x1, trunk.pelvis.x1) + pad, JSON.stringify(d));
    check('organs run from the neck (carotids) down into the pelvis, no lower', d.y0 >= trunk.neck.y0 - pad && d.y1 <= trunk.pelvis.y1 + pad && d.y1 > trunk.pelvis.y0, JSON.stringify(d));
    // Most organ pixels sit between the top of the rib cage and the bottom of the pelvis.
    check('almost all organ pixels lie between the top of the rib cage and the bottom of the pelvis', d.share > 0.95, d.share.toFixed(3));
    await p.locator('.av-sheet').screenshot({ path: path.join(OUT, 'organ-layer-bones.png') });

    // Both layer: muscles become see-through, so the organs still change the picture.
    await p.click('.av-sheet [data-layer=combined]'); await settle(); await snap('bothOn');
    await p.click('.av-sheet [data-av=organs]'); await settle(); const bothOff = await snap('bothOff');
    const db = await diffBox('bothOff', 'bothOn');
    check('Both layer: organs show through the muscles', db.n > 4000, String(db.n));
    check('Both layer with organs off is the plain picture again', bothOff === offPx, `${(await diffBox('off', 'bothOff')).n} differ`);
    await p.click('.av-sheet [data-av=organs]'); await settle();
    await p.locator('.av-sheet').screenshot({ path: path.join(OUT, 'organ-layer-both.png') });
    // Turned to the side: still inside the body outline.
    await p.evaluate(() => { window.__av.state.yaw = 90; }); await redraw(); await settle();
    await p.locator('.av-sheet').screenshot({ path: path.join(OUT, 'organ-layer-side.png') });
    await p.evaluate(() => window.__av.close());
    check('no page errors', !errs.length, errs.join(' | '));
  } catch (e) { check('ran without throwing', false, e.stack); }
  await b.close();
  console.log(`organ-layer-ui: ${count - fails}/${count} passed`);
  process.exit(fails ? 1 : 0);
})();
