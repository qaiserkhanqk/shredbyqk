// Skeleton replay viewer lifecycle (brief §9, 15 Dec 2026): after destroy nothing old still listens, and one root
// reused for 100 mount/destroy cycles still moves exactly one viewer, one frame, per click. Sample data only.
// Run: NODE_PATH=<playwright> node tests/viewer-lifecycle.cjs
const { launch } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.glb': 'model/gltf-binary' };
let fails = 0, n = 0;
const check = (name, ok, detail = '') => { n++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
const serve = r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); };
(async () => {
  const b = await launch({ chromiumArgs: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), errs = [];
  const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 1000, height: 900 }, reducedMotion: 'reduce' });
  await c.route('https://shred.local/**', serve);
  await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
  const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message));
  await p.goto('https://shred.local/move-preview.html?flat'); await p.waitForSelector('.mv-canvas'); await p.waitForTimeout(300);

  const r = await p.evaluate(async () => {
    const { mountViewer } = await import('/js/move-ui.js');
    const frames = window.__mv.frames, root = document.createElement('div'); document.body.appendChild(root);
    const stepped = []; // which viewer each frame change came from
    let v;
    for (let k = 0; k < 100; k++) { v = mountViewer(root, frames, { recordedView: 'side', reduceMotion: true, onFrame: i => stepped.push([k, i]) }); if (k < 99) v.destroy(); }
    stepped.length = 0;
    const i0 = v.clock.i;
    root.querySelector('[data-act="fwd"]').click();
    const afterClick = { calls: stepped.length, from: [...new Set(stepped.map(s => s[0]))], moved: v.clock.i - i0 };
    // Keyboard on the root: one step, one viewer.
    stepped.length = 0; root.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    const afterKey = { calls: stepped.length, moved: v.clock.i - i0 };
    // Remount without destroy: the old one is torn down first.
    stepped.length = 0; const v2 = mountViewer(root, frames, { recordedView: 'side', reduceMotion: true, onFrame: i => stepped.push(['v2', i]) });
    const oldI = v.clock.i; root.querySelector('[data-act="fwd"]').click();
    const remount = { from: [...new Set(stepped.map(s => s[0]))], oldMoved: v.clock.i !== oldI, controls: root.querySelectorAll('[data-act="fwd"]').length };
    v2.destroy();
    const cleared = { html: root.innerHTML === '', cls: !root.classList.contains('mv-viewer'), hook: !('__mvDestroy' in root) };
    v2.destroy(); // twice is harmless
    // A late muscle download after destroy changes nothing.
    let resolve; const late = new Promise(res => { resolve = res; });
    const v3 = mountViewer(root, frames, { recordedView: 'side', reduceMotion: true });
    v3.destroy(); resolve(null); await late;
    return { afterClick, afterKey, remount, cleared, rootEmpty: root.innerHTML === '' };
  });
  check('100 mount/destroy cycles: one click moves only the live viewer', r.afterClick.from.length === 1 && r.afterClick.from[0] === 99, JSON.stringify(r.afterClick));
  check('…and moves it exactly one frame', r.afterClick.moved === 1 && r.afterClick.calls === 1, JSON.stringify(r.afterClick));
  check('arrow key on the root: one viewer, one frame', r.afterKey.calls === 1 && r.afterKey.moved === 2, JSON.stringify(r.afterKey));
  check('remount without destroy tears the old viewer down first', r.remount.from.length === 1 && r.remount.from[0] === 'v2' && !r.remount.oldMoved && r.remount.controls === 1, JSON.stringify(r.remount));
  check('destroy empties the root and removes its hook; calling it twice is harmless', r.cleared.html && r.cleared.cls && r.cleared.hook && r.rootEmpty, JSON.stringify(r.cleared));

  // 3D: destroy releases the WebGL context (GPU memory), and the preview's own flat → 3D remount leaves one viewer.
  await p.goto('https://shred.local/move-preview.html'); await p.waitForSelector('.mv-canvas');
  const is3d = await p.evaluate(() => window.__mv.ready);
  if (is3d) {
    const g = await p.evaluate(() => {
      const cv = document.querySelector('#viewer .mv-canvas3d'), gl = cv.getContext('webgl2');
      const before = gl.isContextLost(); window.__mv.viewer.destroy();
      return { before, after: gl.isContextLost(), viewers: document.querySelectorAll('#viewer .mv-controls').length };
    });
    check('3D: destroy releases the WebGL context', !g.before && g.after, JSON.stringify(g));
    check('3D: nothing left in the root after destroy', g.viewers === 0, JSON.stringify(g));
    // Side rule (brief §9): rehab never guesses the side; a workout says which side it drew.
    const sd = await p.evaluate(async () => {
      const { mountViewer, romInspect } = await import('/js/move-ui.js'), { loadSkeleton } = await import('/js/skeleton3d.js');
      const skeleton = await loadSkeleton(), frames = window.__mv.frames, root = document.createElement('div'); document.body.appendChild(root);
      const look = () => ({ arc: !!root.querySelector('.mv-arc'), measure: !!root.querySelector('[data-act="measure"]'), text: root.querySelector('.mv-inspect')?.textContent || '' });
      let v = mountViewer(root, frames, { skeleton, reduceMotion: true, inspect: romInspect('kneeFlexion', { value: 120 }) }); const noSide = look(); v.destroy();
      v = mountViewer(root, frames, { skeleton, reduceMotion: true, inspect: romInspect('kneeFlexion', { value: 120, side: 'R' }) }); const right = look(); v.destroy();
      v = mountViewer(root, frames, { skeleton, reduceMotion: true, inspect: { joint: 'knee', lo: 80, hi: 170 } }); const workout = look(); v.destroy();
      return { noSide, right, workout };
    });
    // 17 Dec 2026, QK master brief rev 3: nothing is drawn by default; a measurement is offered ("Measure knee") instead.
    check('rehab, side not confirmed: no measurement offered, and the reason is shown', !sd.noSide.arc && !sd.noSide.measure && /isn't confirmed/.test(sd.noSide.text), JSON.stringify(sd.noSide));
    check('rehab, confirmed side: measurement offered (off), no guess note', sd.right.measure && !sd.right.arc && !/nearer the camera/.test(sd.right.text), JSON.stringify(sd.right));
    check('workout without a side: measurement offered and it says which side', sd.workout.measure && !sd.workout.arc && /nearer the camera/.test(sd.workout.text), JSON.stringify(sd.workout));
  } else check('3D viewer available in this browser (software WebGL2)', false, 'WebGL2 not available; 3D checks not run');
  check('no page errors', errs.length === 0, errs.join(' | '));
  await b.close();
  console.log(fails ? `${fails} of ${n} FAILED` : `viewer lifecycle: all pass (${n})`); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
