// Movement replay in a real browser (V300 audit, phase 5, 18 Dec 2026): unrecorded stretches ("No recording here",
// Skip, screen-reader text, broken trace), the time-indexed table, no-WebGL and lost-context fallbacks, high / medium /
// low skeleton assets, reduced motion, keyboard, repeated open and close, orientation changes, a long recording and
// slow rendering. Software WebGL (SwiftShader) on a desktop: no phone was attached, so no device numbers are claimed.
// Sample data only. Run: NODE_PATH=<playwright> AXE_PATH=<axe.min.js> node tests/replay-gap.cjs
const { launch } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
let AXE = process.env.AXE_PATH; try { AXE ||= require.resolve('axe-core/axe.min.js'); } catch { /* reported below */ }
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.glb': 'model/gltf-binary' };
let fails = 0, n = 0;
const check = (name, ok, detail = '') => { n++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
const serve = r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); };

// In the page: a gapped recording made from the preview's sample squat (the old buffer's shape: start, a hole, the end).
const GAPPED = `(src) => { const step = src[1].t - src[0].t, out = []; let k = 0;
  for (let r = 0; out.length < 120; r++) for (const f of src) { if (out.length >= 120) break; out.push({ ...f, t: k++ * step }); }
  return out.map((f, i) => (i >= 60 ? { ...f, t: f.t + 21070, ...(i === 60 ? { gapBefore: true } : {}) } : f)); }`;

(async () => {
  const b = await launch({ chromiumArgs: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), errs = [];
  const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 1000, height: 900 }, reducedMotion: 'reduce' });
  await c.route('https://shred.local/**', serve);
  await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
  const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message));
  try {
    /* ---------- 2D drawing (no skeleton): the hole, Skip, keyboard, screen-reader text, trace, table ---------- */
    await p.goto('https://shred.local/move-preview.html?flat', { timeout: 120000 }); await p.waitForSelector('.mv-canvas');
    const flat = await p.evaluate(async GAPPED => {
      const { mountViewer } = await import('/js/move-ui.js'), frames = eval(GAPPED)(window.__mv.frames);
      const root = document.createElement('div'); document.body.appendChild(root);
      const v = mountViewer(root, frames, { recordedView: 'side', reduceMotion: true, autoplay: true, movement: 'squat' });
      const notPlaying = !v.clock.playing; // reduced motion: no autoplay
      const gapFrom = frames[59].t, gapTo = frames[60].t, mid = (gapFrom + gapTo) / 2;
      v.clock.seekTime(mid); v.draw();
      const box = root.querySelector('.mv-gapnow'), cv = root.querySelector('.mv-canvas');
      const inGap = { shown: !box.hidden, label: root.querySelector('.mv-label').textContent, text: root.querySelector('.mv-gaptext').textContent, role: root.querySelector('.mv-gaptext').getAttribute('role'),
        live: root.querySelector('.mv-gaptext').getAttribute('aria-live'), skip: root.querySelector('[data-act="skipgap"]').textContent, canvas: getComputedStyle(cv).visibility,
        time: root.querySelector('.mv-time').textContent, clockT: v.clock.t, i: v.clock.i, want: ((mid - frames[0].t) / 1000).toFixed(2) };
      // Keyboard: Tab reaches Skip; Enter skips and leaves focus on Play.
      root.querySelector('[data-act="skipgap"]').focus(); const focusable = document.activeElement?.dataset.act === 'skipgap';
      root.querySelector('[data-act="skipgap"]').click();
      const after = { hidden: box.hidden, t: v.clock.t, i: v.clock.i, focus: document.activeElement?.dataset.act, canvas: getComputedStyle(cv).visibility, label: root.querySelector('.mv-label').textContent };
      // Arrow keys step over the hole to recorded frames only.
      v.clock.seekIndex(59); v.draw(); root.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
      const arrow = { i: v.clock.i, gap: !root.querySelector('.mv-gapnow').hidden };
      const trace = root.querySelector('.mv-tracesvg'), path = trace?.querySelector('.mv-line-path')?.getAttribute('d') || '';
      const tr = { gapRect: !!trace?.querySelector('.mv-gap'), title: trace?.querySelector('.mv-gap title')?.textContent, label: trace?.getAttribute('aria-label') || '', runs: (path.match(/M/g) || []).length };
      const alt = root.querySelector('details.mv-alt'), rows = [...(alt?.querySelectorAll('tbody tr') || [])];
      const table = { present: !!alt, open: !!alt?.open, gapRow: rows.some(r => r.classList.contains('mv-gaprow') && /No recording here/.test(r.textContent)), times: rows.filter(r => r.dataset.t).map(r => +r.dataset.t), current: alt?.querySelector('tr[aria-current]')?.dataset.t };
      table.recordedOnly = table.times.every(t => frames.some(f => f.t === t));
      const key = root.querySelector('.mv-key')?.textContent || '';
      // Playing straight into the hole keeps real time and shows the panel.
      v.clock.seekTime(gapFrom - 100); v.clock.play(); v.clock.tick(5000); v.draw(); const playing = { t: v.clock.t, gap: !root.querySelector('.mv-gapnow').hidden, time: root.querySelector('.mv-time').textContent };
      v.clock.pause(); v.destroy();
      return { notPlaying, inGap, focusable, after, arrow, tr, table, key, playing, gapFrom, gapTo };
    }, GAPPED);
    check('reduced motion: autoplay does not start', flat.notPlaying);
    check('2D: in the hole the panel says "No recording here"', flat.inGap.shown && flat.inGap.label === 'No recording here', JSON.stringify(flat.inGap));
    check('2D: the previous pose is not shown (drawing hidden)', flat.inGap.canvas === 'hidden', flat.inGap.canvas);
    check('2D: the clock keeps its own time (no jump back to the last frame)', flat.inGap.clockT === (flat.gapFrom + flat.gapTo) / 2 && flat.inGap.time.startsWith(flat.inGap.want + ' s'), JSON.stringify(flat.inGap));
    check('screen reader: the hole is announced once in a polite status line with its times', flat.inGap.role === 'status' && flat.inGap.live === 'polite' && /No movement was recorded for 21\.\d\d s, from .* s to .* s\. Nothing is drawn or measured/.test(flat.inGap.text), flat.inGap.text);
    check('Skip names where it goes', /^Skip to the next recorded part \(\d+\.\d\d s\)$/.test(flat.inGap.skip), flat.inGap.skip);
    check('keyboard: Skip is focusable; it lands on the next recorded frame and focus moves to Play', flat.focusable && flat.after.hidden && flat.after.t === flat.gapTo && flat.after.i === 60 && flat.after.focus === 'play' && flat.after.canvas === 'visible', JSON.stringify(flat.after));
    check('keyboard: the right arrow steps over the hole to a recorded frame', flat.arrow.i === 60 && !flat.arrow.gap, JSON.stringify(flat.arrow));
    check('trace: the hole is shaded "Not recorded", the line breaks there, and its label says so', flat.tr.gapRect && flat.tr.title === 'Not recorded' && flat.tr.runs >= 2 && /not recorded and is left blank/.test(flat.tr.label), JSON.stringify(flat.tr));
    check('table: offered (closed when the drawing works), a row for the hole, recorded frame times only', flat.table.present && !flat.table.open && flat.table.gapRow && flat.table.recordedOnly && flat.table.times.length > 20, JSON.stringify({ ...flat.table, times: flat.table.times.length }));
    check('table: the current time is marked for screen readers', flat.table.current != null);
    check('key: reference model, measured, estimated and not measured kept apart', /reference model, the same for everyone, not your own/.test(flat.key) && /Not measured: your own bones, what your muscles were doing, and anything under the skin/.test(flat.key), flat.key);
    check('playing into the hole: real time, the panel is shown', flat.playing.gap && Math.abs(flat.playing.t - (flat.gapFrom - 100 + 5000)) < 1e-6, JSON.stringify(flat.playing));

    if (AXE && fs.existsSync(AXE)) { // accessibility of the gap state itself
      await p.evaluate(async GAPPED => { const { mountViewer } = await import('/js/move-ui.js'), frames = eval(GAPPED)(window.__mv.frames);
        window.__mv.viewer.destroy(); const v = mountViewer(document.querySelector('#viewer'), frames, { recordedView: 'side', reduceMotion: true }); v.clock.seekTime((frames[59].t + frames[60].t) / 2); v.draw(); window.__mv.viewer = v; }, GAPPED);
      await p.addScriptTag({ path: AXE });
      const r = await p.evaluate(() => axe.run(document.querySelector('#viewer'), { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } }));
      check('axe WCAG A/AA on the viewer in the "No recording here" state: no violations', r.violations.length === 0, r.violations.map(v => `${v.id} (${v.nodes.length})`).join(', '));
    } else check('axe-core available (AXE_PATH)', false);

    /* ---------- WebGL not available: flat drawing, the table opened and the reason given ---------- */
    const nogl = await p.evaluate(async () => {
      const { mountViewer } = await import('/js/move-ui.js'), K = await import('/js/skeleton3d.js'), skeleton = await K.loadSkeleton({ lod: 'low' });
      const orig = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (k, ...a) { return /webgl/.test(k) ? null : orig.call(this, k, ...a); };
      const root = document.createElement('div'); document.body.appendChild(root);
      let v; try { v = mountViewer(root, window.__mv.frames, { skeleton, reduceMotion: true }); } finally { HTMLCanvasElement.prototype.getContext = orig; }
      const out = { is3d: v.is3d, why: root.querySelector('.mv-nogl')?.textContent || '', open: !!root.querySelector('details.mv-alt')?.open, rows: root.querySelectorAll('details.mv-alt tbody tr').length };
      v.destroy(); return out;
    });
    check('no WebGL: flat drawing, the reason said, the angles table opened', !nogl.is3d && /3D drawing is not available on this device/.test(nogl.why) && nogl.open && nogl.rows > 5, JSON.stringify(nogl));

    /* ---------- 3D: high / medium / low assets, the hole, context loss, open and close, orientation ---------- */
    await p.goto('https://shred.local/move-preview.html', { timeout: 120000 }); await p.waitForSelector('.mv-canvas');
    const ready = await p.evaluate(() => window.__mv.ready);
    if (!ready) check('3D viewer available in this browser (software WebGL2)', false, 'WebGL2 not available; 3D checks not run');
    else {
      const lods = await p.evaluate(async GAPPED => {
        const { mountViewer } = await import('/js/move-ui.js'), K = await import('/js/skeleton3d.js'), out = {};
        const frames = eval(GAPPED)(window.__mv.frames);
        for (const lod of ['high', 'medium', 'low']) {
          const t0 = performance.now(), skeleton = await K.loadSkeleton({ lod }), loadMs = performance.now() - t0;
          const root = document.createElement('div'); document.body.appendChild(root);
          const v = mountViewer(root, frames, { skeleton, reduceMotion: true, muscles: ['Quads'] });
          const cv = root.querySelector('.mv-canvas3d'), px = () => { const g = cv.getContext('webgl2'), a = new Uint8Array(4 * 64 * 64); g.readPixels(328, 448, 64, 64, g.RGBA, g.UNSIGNED_BYTE, a); return new Set(a).size; };
          v.clock.seekIndex(10); v.draw(); const drawn = px();
          v.clock.seekTime((frames[59].t + frames[60].t) / 2); v.draw();
          const hole = { vis: getComputedStyle(cv).visibility, panel: !root.querySelector('.mv-gapnow').hidden };
          await v.muscles?.ready; const layer = v.muscles?.layer;
          v.destroy(); out[lod] = { is3d: true, loadMs: Math.round(loadMs), drawn, hole, layer };
        }
        return out;
      }, GAPPED);
      for (const lod of ['high', 'medium', 'low']) {
        const r = lods[lod];
        check(`3D ${lod} assets: loads and draws a skeleton`, r && r.drawn > 3, JSON.stringify(r));
        check(`3D ${lod} assets: in the hole the picture is hidden and the panel shown`, r && r.hole.vis === 'hidden' && r.hole.panel, JSON.stringify(r?.hole));
      }
      check('3D low assets: bones only by default (no muscle download on the lightest level)', lods.low?.layer === 'bones' && lods.high?.layer !== 'bones', JSON.stringify({ low: lods.low?.layer, high: lods.high?.layer }));
      console.log(`     (software WebGL on this Mac, not a phone: load ms high ${lods.high?.loadMs}, medium ${lods.medium?.loadMs}, low ${lods.low?.loadMs})`);

      const lost = await p.evaluate(async () => {
        const { mountViewer } = await import('/js/move-ui.js'), K = await import('/js/skeleton3d.js'), skeleton = await K.loadSkeleton({ lod: 'low' });
        const root = document.createElement('div'); document.body.appendChild(root);
        const v = mountViewer(root, window.__mv.frames, { skeleton, reduceMotion: true });
        root.querySelector('[data-act="play"]').click();
        const cv = root.querySelector('.mv-canvas3d'); cv.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext();
        await new Promise(r => setTimeout(r, 300));
        const out = { why: root.querySelector('.mv-nogl')?.textContent || '', open: !!root.querySelector('details.mv-alt')?.open, playing: v.clock.playing, vis: getComputedStyle(cv).visibility };
        const t0 = root.querySelector('.mv-time').textContent; root.querySelector('[data-act="fwd"]').click(); out.steps = root.querySelector('.mv-time').textContent !== t0;
        out.label = root.querySelector('.mv-label').textContent; v.destroy(); out.empty = root.innerHTML === ''; return out;
      });
      check('context loss: says the 3D view stopped, opens the table, stops playing, hides the dead canvas', /The 3D view stopped/.test(lost.why) && lost.open && !lost.playing && lost.vis === 'hidden', JSON.stringify(lost));
      check('context loss: frame stepping and the time readout still work; close still cleans up', lost.steps && lost.empty, JSON.stringify(lost));

      const cycles = await p.evaluate(async () => {
        const { mountViewer } = await import('/js/move-ui.js'), K = await import('/js/skeleton3d.js'), skeleton = await K.loadSkeleton({ lod: 'medium' });
        const root = document.createElement('div'); document.body.appendChild(root); const gls = [];
        const heap0 = performance.memory?.usedJSHeapSize || 0;
        for (let k = 0; k < 20; k++) { const v = mountViewer(root, window.__mv.frames, { skeleton, reduceMotion: true }); gls.push(root.querySelector('.mv-canvas3d').getContext('webgl2')); v.clock.seekIndex(5); v.draw(); v.destroy(); }
        const heap1 = performance.memory?.usedJSHeapSize || 0;
        return { allLost: gls.every(g => g.isContextLost()), left: root.childElementCount, heapMB: heap0 && heap1 ? Math.round((heap1 - heap0) / 1e6) : null };
      });
      check('20 open/close cycles: every graphics context released, nothing left behind', cycles.allLost && cycles.left === 0, JSON.stringify(cycles));
      console.log(`     (JS heap change over 20 cycles without forced GC: ${cycles.heapMB} MB; indicative only)`);

      // Orientation: portrait phone size, then landscape. The viewer re-lays out and keeps working; no sideways page scroll.
      const shapes = [];
      for (const [w, h] of [[390, 844], [844, 390], [1000, 900]]) {
        await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(150);
        shapes.push(await p.evaluate(() => { const v = window.__mv.viewer; v.clock.seekIndex(8); v.draw(); return { w: innerWidth, scroll: document.documentElement.scrollWidth, label: document.querySelector('#viewer .mv-label')?.textContent || '' }; }));
      }
      check('orientation: portrait and landscape keep working with no sideways page scroll', shapes.every(s => s.scroll <= s.w + 1 && s.label.length > 0), JSON.stringify(shapes));

      // A long recording through the real buffer: 4 minutes at 15 Hz, bounded, mounted and scrubbed end to end.
      const long = await p.evaluate(async () => {
        const { mountViewer } = await import('/js/move-ui.js'), C = await import('/js/move-contract.js'), K = await import('/js/skeleton3d.js'), skeleton = await K.loadSkeleton({ lod: 'low' });
        const src = window.__mv.frames, buf = C.newPoseBuffer();
        for (let i = 0; i < 240 * 15; i++) { const f = src[i % src.length], px = f.px.map(q => (q ? { ...q } : q)); px.world = f.w.map(q => (q ? { x: q[0], y: q[1], z: q[2] } : q)); C.pushPose(buf, px, i * 67); }
        const root = document.createElement('div'); document.body.appendChild(root);
        const t0 = performance.now(), v = mountViewer(root, buf.frames, { skeleton, reduceMotion: true }), mountMs = performance.now() - t0;
        const t1 = performance.now(); for (let k = 0; k <= 50; k++) { v.clock.scrub(k / 50); v.draw(); } const scrubMs = (performance.now() - t1) / 51;
        const out = { frames: buf.frames.length, cover: root.querySelector('.mv-cover:not(.mv-thin)')?.textContent || '', thin: root.querySelector('.mv-thin')?.textContent || '', mountMs: Math.round(mountMs), scrubMs: +scrubMs.toFixed(1), end: v.clock.i === buf.frames.length - 1 };
        v.destroy(); return out;
      });
      check('long recording (4 min): bounded at 900 frames, partial coverage and the lower frame rate both said', long.frames === 900 && /Partial coverage/.test(long.cover) && /about 5 frames a second instead of 15/.test(long.thin) && long.end, JSON.stringify(long));
      console.log(`     (software WebGL on this Mac: mount ${long.mountMs} ms, ${long.scrubMs} ms per scrubbed frame; not a phone measurement)`);

      // Slow rendering: frames arriving 60 ms apart make the next replay use a lighter skeleton level.
      const slow = await p.evaluate(async () => {
        const { mountViewer } = await import('/js/move-ui.js'), K = await import('/js/skeleton3d.js'), skeleton = await K.loadSkeleton({ lod: 'high' });
        localStorage.removeItem('shred_skeleton_lod_v1');
        const raf = window.requestAnimationFrame, caf = window.cancelAnimationFrame; let now = 0;
        window.requestAnimationFrame = cb => setTimeout(() => cb((now += 60)), 0); window.cancelAnimationFrame = id => clearTimeout(id);
        const root = document.createElement('div'); document.body.appendChild(root);
        const v = mountViewer(root, window.__mv.frames, { skeleton: { ...skeleton, lod: 'high' }, reduceMotion: true });
        v.clock.setSpeed(0.25); root.querySelector('[data-act="play"]').click();
        await new Promise(r => setTimeout(r, 800));
        v.destroy(); window.requestAnimationFrame = raf; window.cancelAnimationFrame = caf;
        const saved = localStorage.getItem('shred_skeleton_lod_v1'); localStorage.removeItem('shred_skeleton_lod_v1'); return { saved };
      });
      check('slow rendering: the next replay is set to the lighter (medium) skeleton', slow.saved === 'medium', JSON.stringify(slow));
    }
  } catch (e) { check('crashed: ' + e.message, false); }
  check('no page errors', !errs.length, errs.join(' | '));
  await b.close();
  console.log(fails ? `replay-gap (browser): ${fails} of ${n} FAILED` : `replay-gap (browser): all pass (${n})`); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
