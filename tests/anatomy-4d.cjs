// 4D anatomy viewer (QK master brief rev 3, 17 Dec 2026), on move-preview.html with the anatomyViewer switch shown on.
// Deterministic: software WebGL2, reduced motion, the preview's made-up squat. Checks: real meshes load; muscles are
// shown by default; no arc and no lime in any default state (pixel checks: demo, paused, rehab, fallback); the measured
// side is the body's own; turning, zooming, layers and speed never change the source frames or any number; the trace,
// phases, elapsed time and data-type label; "tracking unsure" greying; cleanup after destroy and navigation; missing
// muscle files and no-WebGL fallbacks. Run: node tests/anatomy-4d.cjs
const { launch } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
let fails = 0, n = 0;
const check = (name, ok, detail = '') => { n++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
const serve = (block = null) => r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
  if ((block && block.test(p)) || !fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
  r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); };
// Pixel census of a canvas (WebGL or 2D): lime = the brand accent family; red = muscle; ivory = bone.
const CENSUS = `(sel) => { const g = document.querySelector(sel); if (!g) return null; const c2 = document.createElement('canvas'); c2.width = g.width; c2.height = g.height;
  const x = c2.getContext('2d'); x.drawImage(g, 0, 0); const d = x.getImageData(0, 0, g.width, g.height).data; let lime = 0, red = 0, ivory = 0;
  for (let i = 0; i < d.length; i += 4) { const [r, gg, b] = [d[i], d[i + 1], d[i + 2]]; if (gg > 110 && gg > r + 6 && gg > b + 70) lime++; else if (r > 90 && r > gg + 45 && r > b + 45) red++; else if (r > 170 && gg > 160 && b > 130 && Math.abs(r - gg) < 30) ivory++; }
  return { lime, red, ivory }; }`;
const overlayInk = `(sel) => { const g = document.querySelector(sel); if (!g) return 0; const d = g.getContext('2d').getImageData(0, 0, g.width, g.height).data; let k = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 40) k++; return k; }`;

(async () => {
  const b = await launch({ chromiumArgs: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), errs = [];
  const ctxOf = async (opts = {}) => { const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, reducedMotion: 'reduce', ...opts.ctx });
    await c.route('https://shred.local/**', serve(opts.block)); await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '' }));
    if (opts.init) await c.addInitScript(opts.init); return c; };
  try {
    const c = await ctxOf(), p = await c.newPage(); p.on('pageerror', e => errs.push(e.message));
    await p.goto('https://shred.local/move-preview.html', { timeout: 90000 });
    const ready = await p.evaluate(() => window.__mv.ready);
    check('real BodyParts3D bone meshes load and draw with WebGL2', ready === true && await p.evaluate(() => window.__mv.viewer.is3d));
    await p.evaluate(() => window.__mv.viewer.muscles?.ready);
    const m = await p.evaluate(() => window.__mv.viewer.muscles);
    // 17 Dec 2026: 55 muscles added from the full BodyParts3D is-a archive, 84 → 198 meshes.
    check('real muscle meshes load by default (198: 99 muscles, both sides), no toggle', m.loaded && m.count === 198 && m.layer === 'combined', JSON.stringify(m));
    const fetched = await p.evaluate(() => performance.getEntriesByType('resource').map(e => new URL(e.name).pathname).filter(x => /\.glb$/.test(x)));
    check('bone and muscle GLB files fetched from the local models folder', fetched.some(x => /skeleton.*\.glb/.test(x)) && fetched.some(x => /muscles-\w+\.glb/.test(x)), fetched.join(','));
    const d0 = await p.evaluate(`(${CENSUS})('#viewer .mv-canvas3d')`);
    check('muscles visible by default (deep red pixels)', d0.red > 4000, JSON.stringify(d0));
    check('default (demo, paused): no lime inside the body viewport', d0.lime < 20, JSON.stringify(d0));
    check('default: no arc, no measurement overlay', !(await p.$('#viewer .mv-arc')) && (await p.evaluate(() => window.__mv.viewer.measure.on)) === false);
    check('default: no exercise-target highlight', (await p.evaluate(() => window.__mv.viewer.muscles.targets)) === false);
    check('data type labelled: demo, made-up movement', /Demo: made-up movement/.test(await p.textContent('#viewer .mv-type')));
    check('true elapsed time shown as "x s of y s"', /^\d+\.\d\d s of \d+\.\d\d s$/.test(await p.textContent('#viewer .mv-time')));
    // Correct side: the measured left knee is the body's left knee (MediaPipe 25), never mirrored.
    const side = await p.evaluate(async () => { const K = await import('/js/skeleton3d.js'), sk = await K.loadSkeleton(), f = window.__mv.frames[10], s = K.solvePose(sk.manifest, f);
      const lk = K.pointOf(f, 25).at, rk = K.pointOf(f, 26).at, d = (a, b2) => Math.hypot(a[0] - b2[0], a[1] - b2[1], a[2] - b2[2]);
      return { side: window.__mv.viewer.measure.side, leftIsLeft: d(s.joints.kneeL, lk) < d(s.joints.kneeL, rk), line: K.measureLine(s, 'knee', 'L')[1] === s.joints.kneeL }; });
    check('correct side: left knee measured on the body\'s left', side.side === 'L' && side.leftIsLeft && side.line, JSON.stringify(side));
    // Orbit, zoom, views, layers, mirror, speed: the frames and every number stay exactly the same.
    const snap = () => p.evaluate(() => JSON.stringify({ f: window.__mv.frames, tr: window.__mv.viewer.trace?.values, ph: window.__mv.viewer.phases, un: window.__mv.viewer.unsure, i: window.__mv.viewer.clock.i, t: window.__mv.viewer.clock.t, m: window.__mv.viewer.measure.label }));
    const s0 = await snap();
    await p.evaluate(() => { const v = window.__mv.viewer; v.setOrbit(70, 30); v.setZoom(2.5); v.setView('back'); v.setView('oblique'); });
    for (const k of ['bones', 'muscles', 'combined']) await p.click(`#viewer [data-layer="${k}"]`);
    await p.click('#viewer [data-speed="0.25"]'); await p.click('#viewer [data-speed="0.5"]'); await p.click('#viewer [data-speed="1"]');
    await p.click('#viewer [data-act="mirror"]'); await p.click('#viewer [data-act="mirror"]');
    check('orbit, zoom, views, layers, mirror and speed change no frame and no number', (await snap()) === s0);
    // Zoom aims at the measured joint: the knee stays inside the picture at close zoom (front view).
    const zk = await p.evaluate(async () => { const K = await import('/js/skeleton3d.js'), sk = await K.loadSkeleton(), v = window.__mv.viewer; v.setView('front'); v.clock.scrub(0.25); v.setZoom(3.2);
      const s = K.solvePose(sk.manifest, window.__mv.frames[v.clock.i], null, { scale: v.proportions?.scale }), q = K.toScreen(v.camera().vp, s.joints.kneeL, 720, 960); v.setZoom(1); return q; });
    check('Zoom + aims at the measured knee (stays in view at 3.2×)', zk && zk[0] > 60 && zk[0] < 660 && zk[1] > 60 && zk[1] < 900, JSON.stringify(zk));
    // Fixed framing: the camera target is the same at every frame (stable across reps).
    const cams = await p.evaluate(() => { const v = window.__mv.viewer, out = []; v.setView('side'); for (const k of [0, 0.3, 0.6, 0.9]) { v.clock.scrub(k); v.draw(); out.push(v.camera().target.map(x => x.toFixed(4)).join()); } return out; });
    check('camera stays still across reps (one framing for the recording)', new Set(cams).size === 1, cams.join(' | '));
    // Trace: one clock. Scrubbing the trace scrubs the replay; the cursor follows.
    const tr = await p.$('#viewer .mv-tracesvg'), bb = await tr.boundingBox();
    await p.mouse.click(bb.x + bb.width * 0.75, bb.y + bb.height / 2);
    const after = await p.evaluate(() => { const v = window.__mv.viewer; return { frac: (v.clock.t - window.__mv.frames[0].t) / (window.__mv.frames.at(-1).t - window.__mv.frames[0].t), cx: +document.querySelector('#viewer .mv-cursor').getAttribute('x1') }; });
    check('scrubbing the angle trace moves the replay to that time', Math.abs(after.frac - 0.75) < 0.05, JSON.stringify(after));
    check('the trace cursor follows the replay clock', Math.abs(after.cx - (8 + 0.75 * 584)) < 25, JSON.stringify(after));
    // Phases: from the frames, two reps; Bottom loops the bottom of the current rep.
    const ph = await p.evaluate(() => window.__mv.viewer.phases.reps.length);
    check('squat: reps and descent / bottom / ascent buttons from the frames', ph === 2 && !!(await p.$('#viewer [data-loop="phase:bottom"]')) && !!(await p.$('#viewer [data-loop="rep:2"]')), `reps=${ph}`);
    await p.click('#viewer [data-loop="phase:bottom"]');
    const lp = await p.evaluate(() => { const v = window.__mv.viewer, r = v.phases.reps, [a, b2] = r[Math.max(0, r.findIndex(x => v.clock.t >= x.from && v.clock.t <= x.to))].phases.bottom; return { loop: v.loop, inside: v.clock.t >= a && v.clock.t <= b2, clockLoop: v.clock.loop }; });
    check('Bottom loops the bottom phase on the same clock', lp.loop === 'phase:bottom' && lp.inside && Array.isArray(lp.clockLoop), JSON.stringify(lp));
    await p.click('#viewer [data-loop=""]');
    // Measurement on request: thin neutral line, label outside the silhouette, the one wording.
    await p.click('#viewer [data-act="measure"]');
    const ink = await p.evaluate(`(${overlayInk})('#viewer .mv-arc')`), d1 = await p.evaluate(`(${CENSUS})('#viewer .mv-canvas3d')`);
    check('measurement: thin line and label, no wedge, no lime', ink > 300 && ink < 40000 && d1.lime < 20, `ink=${ink}`);
    check('measurement: one wording "Knee bend … (0° = straight)"', /^Knee bend: \d+° to \d+° \(0° = straight\)$/.test(await p.evaluate(() => window.__mv.viewer.measure.drawn)));
    await p.click('#viewer [data-act="measure"]');
    // Rehab default state: same viewer, the check's own number; nothing drawn until asked.
    const rehab = await p.evaluate(async c0 => { const U = await import('/js/move-ui.js'), K = await import('/js/skeleton3d.js'), sk = await K.loadSkeleton(), root = document.createElement('div'); document.body.appendChild(root);
      const v = U.mountViewer(root, window.__mv.frames, { skeleton: sk, reduceMotion: true, inspect: U.romInspect('kneeFlexion', { value: 112, side: 'L', units: 'deg', method: 'camera', level: 'good' }, { frames: window.__mv.frames }), /* 18 Dec 2026: §6 checks the record is a good camera measurement in degrees before drawing */ muscleLayer: 'combined', loadMuscles: () => Promise.reject(new Error('missing')) });
      await v.muscles.ready; v.draw(); const c = eval(c0)(`#${root.id = 'rehabRoot'} .mv-canvas3d`);
      const out = { c, arc: !!root.querySelector('.mv-arc'), on: v.measure.on, label: v.measure.label, failed: v.muscles.failed, layer: v.muscles.layer, note: root.querySelector('.mv-muscles').textContent };
      v.destroy(); out.cleared = root.innerHTML === '' && !root.classList.contains('mv-viewer'); root.remove(); return out; }, CENSUS);
    check('rehab default: no arc, no lime, measurement off, one wording', !rehab.arc && !rehab.on && rehab.c.lime < 20 && rehab.label === 'Knee bend: about 112° (0° = straight)', JSON.stringify(rehab));
    check('missing muscle file: bones carry on, the reason is said', rehab.failed && rehab.layer === 'bones' && /could not load/.test(rehab.note) && rehab.c.ivory > 1000, JSON.stringify(rehab));
    check('cleanup: destroy empties the root', rehab.cleared);
    // Tracking unsure: an impossible frame is greyed and says so, never drawn as fact.
    const un = await p.evaluate(async c0 => { const U = await import('/js/move-ui.js'), K = await import('/js/skeleton3d.js'), sk = await K.loadSkeleton(), root = document.createElement('div'); root.id = 'unsureRoot'; document.body.appendChild(root);
      const F = window.__mv.frames.map(f => ({ ...f, w: f.w.map(q => q && q.slice()) })); for (const i of [40, 41, 42]) F[i].w[27] = [F[i].w[27][0] + 0.9, F[i].w[27][1] - 0.6, F[i].w[27][2]];
      const warm = sel => { const g = document.querySelector(sel), c2 = document.createElement('canvas'); c2.width = g.width; c2.height = g.height; const x = c2.getContext('2d'); x.drawImage(g, 0, 0);
        const d = x.getImageData(0, 0, g.width, g.height).data; let lit = 0, w = 0; for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 420) { lit++; if (d[i] - d[i + 2] > 22) w++; } return lit ? w / lit : 0; };
      let v = U.mountViewer(root, F, { skeleton: sk, reduceMotion: true, muscleLayer: 'bones' }); v.clock.seekIndex(41); v.draw();
      const out = { spans: v.unsure.spans, badge: !root.querySelector('.mv-unsure').hidden, label: root.querySelector('.mv-label').textContent, grey: root.querySelectorAll('.mv-unsure-span').length, warmBad: warm('#unsureRoot .mv-canvas3d') };
      v.clock.seekIndex(5); v.draw(); out.later = !root.querySelector('.mv-unsure').hidden; v.destroy();
      // the same frame, unflagged (its frame's bone made plausible again by giving the viewer the clean recording's frame 41 as well)
      const G = F.map((f, i) => (i >= 40 && i <= 42 ? window.__mv.frames[i] : f)); v = U.mountViewer(root, G, { skeleton: sk, reduceMotion: true, muscleLayer: 'bones' }); v.clock.seekIndex(41); v.draw();
      out.warmClean = warm('#unsureRoot .mv-canvas3d'); out.cleanFlag = v.unsure.flags[41]; v.destroy(); root.remove(); return out; }, CENSUS);
    check('impossible pose: "Tracking unsure here", badge shown, span greyed on the trace', un.spans.length >= 1 && un.badge && /Tracking unsure here/.test(un.label) && un.grey >= 1, JSON.stringify(un));
    check('the unsure frame is greyed (warm ivory turns grey); clean frames are not flagged', un.warmBad < un.warmClean * 0.5 && !un.later && !un.cleanFlag, JSON.stringify(un));
    // Cleanup after navigation: no errors, nothing left running.
    const live = await p.evaluate(() => { window.__mv.viewer.destroy(); return document.querySelectorAll('.mv-viewer').length; });
    await p.goto('about:blank');
    check('cleanup after navigation: viewer destroyed, page leaves cleanly', live === 0);
    check('no page errors on the main page', errs.length === 0, errs.join(' | '));
    await c.close();

    // No WebGL: the 2D fallback, still no lime and no arc.
    const c2 = await ctxOf({ init: () => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...a) { return /webgl/.test(t) ? null : g.call(this, t, ...a); }; } });
    const p2 = await c2.newPage(); const e2 = []; p2.on('pageerror', e => e2.push(e.message));
    await p2.goto('https://shred.local/move-preview.html', { timeout: 90000 }); await p2.waitForSelector('#viewer .mv-canvas'); await p2.waitForTimeout(300);
    const flat = await p2.evaluate(async c0 => ({ is3d: window.__mv.viewer.is3d, c: eval(c0)('#viewer .mv-canvas'), arc: !!document.querySelector('#viewer .mv-arc') }), CENSUS);
    check('no WebGL2: the 2D fallback draws, with no lime and no arc', flat.is3d === false && flat.c.ivory > 200 && flat.c.lime < 20 && !flat.arc, JSON.stringify(flat));
    check('no WebGL2: no page errors', e2.length === 0, e2.join(' | '));
    await c2.close();

    // Missing bone files: the preview still works in 2D.
    const c3 = await ctxOf({ block: /models\/skeleton\// }), p3 = await c3.newPage(); const e3 = []; p3.on('pageerror', e => e3.push(e.message));
    await p3.goto('https://shred.local/move-preview.html', { timeout: 90000 }); await p3.waitForSelector('#viewer .mv-canvas');
    const r3 = await p3.evaluate(() => window.__mv.ready);
    check('missing skeleton files: falls back to the 2D drawing, no errors', r3 === false && !(await p3.$('#viewer .mv-canvas3d')) && e3.length === 0, `ready=${r3} ${e3.join(' | ')}`);
    await c3.close();
  } finally { await b.close(); }
  console.log(fails ? `${fails} of ${n} FAILED` : `anatomy-4d: ALL PASS (${n})`); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
