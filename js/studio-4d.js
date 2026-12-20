// QK Studio 4D player (20 Dec 2026, QK Wellness Lab brief §02 "realistic 4D"): the interaction logic of the kit's
// anatomy4d.js / leg4d.js / neural.js, ported onto the app's own engines. No second 3D engine:
//   knee   → js/skeleton3d.js createRenderer + solveFromAngles + js/muscles3d.js (BodyParts3D, CC BY 4.0)
//   heart  → js/heart3d-worker.js (the same worker the pulse check uses), driven by an 'illus' message with a fixed
//            phase, so its playback is independent of any pulse
//   neuron → js/studio-neuron.js, a 2D canvas drawing (no WebGL)
//
// The rules (brief §02):
//   • camera state ({ yaw, pitch, zoom }) is separate from animation time ({ t, playing, speed }); turning the model
//     never moves time, and moving time never turns the model. The adapters are pure renders of (t, camera).
//   • drag turns, two fingers pinch, the wheel zooms, double-tap resets the view; pause, ¼ speed, scrub, step.
//   • scrubbing pauses; letting go of the timeline leaves the frame still (no snap, no resume).
//   • pausing at 50 %, turning 90° and pressing play continues from 50 % (tests compare rendered pixels).
//   • every view says "Illustrative motion"; a text description and a labelled still image are always there.
//   • loaded only when the person asks (poster first); disposed on exit; a lost WebGL context shows the still image
//     with the time kept; reduced motion starts paused on a still frame.
// Nothing here reads a health record: the motion is never driven by stress, sleep, focus, pulse or results.

export const ILLUSTRATIVE = 'Illustrative motion';
const STEP = 1 / 24;                 // [J] one step = 1/24 of the cycle
const ZOOM = [0.85, 2.2];            // kit leg4d clamp
const PITCH = 80;                    // degrees either way
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const wrap = t => ((t % 1) + 1) % 1;

/** Animation time, pure. tick(dtMs) moves t only while playing. */
export function makeClock({ periodMs = 2400, t = 0, playing = true, speed = 1 } = {}) {
  const s = { t: wrap(t), playing, speed, periodMs };
  return {
    get: () => ({ ...s }),
    tick(dt) { if (s.playing && dt > 0) s.t = wrap(s.t + Math.min(dt, 250) * s.speed / s.periodMs); return s.t; },
    play() { s.playing = true; }, pause() { s.playing = false; },
    toggle() { s.playing = !s.playing; return s.playing; },
    slow(on = s.speed === 1) { s.speed = on ? 0.25 : 1; return s.speed; },
    scrub(f) { s.playing = false; s.t = clamp(+f || 0, 0, 1) >= 1 ? 0.999 : clamp(+f || 0, 0, 1); return s.t; },
    step(n) { s.playing = false; s.t = wrap(s.t + n * STEP); return s.t; },
  };
}
/** Camera, pure: degrees and zoom. Never touched by the clock. */
export function makeCamera(home = { yaw: 0, pitch: 8, zoom: 1 }) {
  const c = { ...home };
  return {
    get: () => ({ ...c }),
    drag(dx, dy) { c.yaw = ((c.yaw + dx * 0.45 + 540) % 360) - 180; c.pitch = clamp(c.pitch + dy * 0.35, -PITCH, PITCH); },
    turn(deg) { c.yaw = ((c.yaw + deg + 540) % 360) - 180; },
    pinch(r) { if (r > 0 && Number.isFinite(r)) c.zoom = clamp(c.zoom * r, ZOOM[0], ZOOM[1]); },
    reset() { Object.assign(c, home); },
  };
}

const esc = s => String(s ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
const reducedNow = () => !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * Mount a player in `host`. opts: { subject, label (aria), text (description), still {src, alt}, caption(t) → words,
 * periodMs, home (camera), adapter: async (canvas, { lost }) → { render(t, cam), dispose() } | null, reduced }.
 * Returns { dispose, state(), frames(), element }. Also kept on element._st4d for tests.
 */
export function mountPlayer(host, opts) {
  const doc = host.ownerDocument, reduced = opts.reduced ?? reducedNow();
  const clock = makeClock({ periodMs: opts.periodMs || 2400, t: reduced ? 0.25 : 0, playing: !reduced });
  const cam = makeCamera(opts.home);
  const fig = doc.createElement('figure');
  fig.className = 'st4d'; fig.dataset.st4d = opts.subject;
  fig.innerHTML = `<div class="st4d-stage"><canvas class="st4d-cv" role="img" aria-label="${esc(opts.label)}"></canvas>
      <img class="st4d-still" src="${esc(opts.still?.src || '')}" alt="${esc(opts.still?.alt || '')}" hidden decoding="async">
      <span class="st4d-tag">${ILLUSTRATIVE}</span><p class="st4d-msg" role="status" hidden></p></div>
    <div class="st4d-ctl" role="group" aria-label="Motion controls">
      <button type="button" data-4d="play" aria-pressed="false"></button>
      <button type="button" data-4d="back" aria-label="Step back">‹</button>
      <input type="range" data-4d="scrub" min="0" max="1000" step="1" value="0" aria-label="Time in the motion">
      <button type="button" data-4d="fwd" aria-label="Step forward">›</button>
      <button type="button" data-4d="slow" aria-pressed="false">¼ speed</button>
      <button type="button" data-4d="reset">Reset view</button>
    </div>
    <figcaption class="st4d-cap"><span class="st4d-now" aria-live="off"></span><span class="st4d-credit">${esc(opts.credit || '')}</span></figcaption>
    <details class="st4d-text"><summary>Describe this motion</summary><p>${esc(opts.text)}</p></details>`;
  host.append(fig);
  const $ = s => fig.querySelector(s), cv = $('.st4d-cv'), still = $('.st4d-still'), msg = $('.st4d-msg');
  const playBtn = $('[data-4d=play]'), scrub = $('[data-4d=scrub]'), slow = $('[data-4d=slow]'), now = $('.st4d-now');
  let ad = null, raf = 0, last = 0, dead = false, frames = 0, failed = false, dirty = true, slowPaused = false;
  const offs = [];
  const on = (el, ev, f, o) => { el.addEventListener(ev, f, o); offs.push(() => el.removeEventListener(ev, f, o)); };

  const ui = () => {
    const s = clock.get();
    playBtn.textContent = s.playing ? 'Pause' : 'Play'; playBtn.setAttribute('aria-pressed', String(!s.playing));
    slow.setAttribute('aria-pressed', String(s.speed !== 1));
    if (!scrubbing) scrub.value = String(Math.round(s.t * 1000));
    now.textContent = opts.caption ? opts.caption(s.t) : '';
  };
  const draw = () => { if (dead || !ad || failed) return; ad.render(clock.get().t, cam.get()); frames++; dirty = false; };
  // A choppy model is worse than a still one: if playback runs below about 15 frames a second ([J]) over 12 frames, it
  // pauses once on the current frame and says so. The slider, step buttons and turning still work.
  let slowN = 0, slowSum = 0, slowChecked = false; // decided after 12 frames or one second of playback, whichever is first
  const loop = ts => {
    raf = 0; if (dead) return;
    const s = clock.get();
    if (s.playing && !doc.hidden) {
      if (ad && !failed && frames > 1 && last && !slowChecked) { slowSum += ts - last; if (++slowN >= 12 || (slowSum >= 1000 && slowN >= 2)) { slowChecked = true; if (slowSum / slowN > 1000 / 15) { clock.pause(); slowPaused = true; msg.hidden = false; msg.textContent = 'Paused: this device draws the motion slowly, so it is shown still. Use the slider or the step buttons to move through it.'; ui(); return; } } }
      clock.tick(last ? ts - last : 0); dirty = true;
    }
    last = ts;
    if (dirty) { draw(); ui(); }
    if (clock.get().playing && !doc.hidden) raf = requestAnimationFrame(loop);
  };
  const kick = () => { if (!raf && !dead) raf = requestAnimationFrame(loop); };
  const changed = () => { dirty = true; kick(); };

  // Time controls
  let scrubbing = false;
  on(playBtn, 'click', () => { clock.toggle(); last = 0; ui(); changed(); });
  on(slow, 'click', () => { clock.slow(); ui(); });
  on($('[data-4d=back]'), 'click', () => { clock.step(-1); ui(); changed(); });
  on($('[data-4d=fwd]'), 'click', () => { clock.step(1); ui(); changed(); });
  on(scrub, 'input', () => { scrubbing = true; clock.scrub(+scrub.value / 1000); ui(); changed(); });
  on(scrub, 'change', () => { scrubbing = false; ui(); }); // letting go leaves the frame still: no resume
  on(scrub, 'pointerup', () => { scrubbing = false; });
  on($('[data-4d=reset]'), 'click', () => { cam.reset(); changed(); });
  // Camera: drag, pinch, wheel, double-tap reset. None of these touch the clock.
  cv.style.touchAction = 'none';
  const ptrs = new Map(); let pinch0 = 0;
  on(cv, 'pointerdown', e => { ptrs.set(e.pointerId, [e.clientX, e.clientY]); cv.setPointerCapture?.(e.pointerId); if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch0 = Math.hypot(a[0] - b[0], a[1] - b[1]); } });
  on(cv, 'pointermove', e => {
    const p = ptrs.get(e.pointerId); if (!p) return;
    if (ptrs.size === 1) { cam.drag(e.clientX - p[0], e.clientY - p[1]); }
    ptrs.set(e.pointerId, [e.clientX, e.clientY]);
    if (ptrs.size === 2) { const [a, b] = [...ptrs.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch0) cam.pinch(d / pinch0); pinch0 = d; }
    changed();
  });
  const up = e => { ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch0 = 0; };
  on(cv, 'pointerup', up); on(cv, 'pointercancel', up); on(cv, 'lostpointercapture', up);
  on(cv, 'wheel', e => { e.preventDefault(); cam.pinch(e.deltaY < 0 ? 1.08 : 1 / 1.08); changed(); }, { passive: false });
  on(cv, 'dblclick', () => { cam.reset(); changed(); });
  on(fig, 'keydown', e => { if (e.target === scrub) return; if (e.key === 'ArrowLeft' && e.target === cv) { cam.turn(-10); changed(); } if (e.key === 'ArrowRight' && e.target === cv) { cam.turn(10); changed(); } });
  cv.tabIndex = 0;
  on(doc, 'visibilitychange', () => { last = 0; if (!doc.hidden) changed(); });

  // Size the canvas to its box (device pixels, at most 2×) and redraw on resize.
  const size = () => { const w = Math.max(1, Math.round(cv.clientWidth || host.clientWidth || 320)), dpr = Math.min(2, globalThis.devicePixelRatio || 1), h = Math.round(w * (opts.aspect || 1.1)); if (cv.width !== Math.round(w * dpr) && !cv.dataset.offscreen) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); } cv.style.height = h + 'px'; };
  size();
  const ro = globalThis.ResizeObserver ? new ResizeObserver(() => { if (!cv.dataset.offscreen) { size(); changed(); } }) : null; ro?.observe(fig);

  const fallback = words => {
    failed = true; if (raf) cancelAnimationFrame(raf); raf = 0;
    still.hidden = false; cv.hidden = true; msg.hidden = false; msg.textContent = words;
    fig.classList.add('st4d-still-on'); ui();
  };
  const lost = () => { ad?.dispose?.(); ad = null; fallback('The 3D view stopped because the device needed its graphics memory. The still image and the description below still work. Close and reopen to try again.'); };
  on(cv, 'webglcontextlost', e => { e.preventDefault(); lost(); });

  ui();
  const ready = (async () => {
    try { ad = await opts.adapter(cv, { lost }); } catch (e) { console.warn('4D', e); ad = null; }
    if (dead) { ad?.dispose?.(); ad = null; return false; }
    if (!ad) { fallback(opts.noGl || '3D is not available on this device or browser. The still image and the description below show the same motion.'); return false; }
    changed(); return true;
  })();

  const api = {
    element: fig, ready, frames: () => frames,
    /** Test hook: pixel checksum from an adapter that draws off the page (the heart). */
    probe: () => ad?.probe?.(clock.get().t, cam.get()) ?? Promise.resolve(null),
    state: () => ({ ...clock.get(), cam: cam.get(), failed, disposed: dead, slowPaused }),
    /** For tests and the keyboard: turn the camera by degrees (never time). */
    turn: deg => { cam.turn(deg); changed(); },
    dispose() {
      if (dead) return; dead = true; if (raf) cancelAnimationFrame(raf); raf = 0;
      offs.splice(0).forEach(f => f()); ro?.disconnect();
      try { ad?.dispose?.(); } catch {} ad = null; fig.remove();
    },
  };
  fig._st4d = api;
  if (reduced) fig.classList.add('st4d-reduced');
  return api;
}

/* ---------------- Adapters: pure renders of (t, camera) on the app's engines ---------------- */

/** Knee bend on the skeleton + muscle model. side 'L' | 'R'. bend(t) in degrees. */
export function kneeAdapter({ side = 'R', bend }) {
  return async (canvas) => {
    const [{ createRenderer, loadSkeleton, solveFromAngles, cameraFor, deviceLod, parseGLB }, { loadMuscles, musclesFor }] = await Promise.all([import('./skeleton3d.js'), import('./muscles3d.js')]);
    const lod = deviceLod(), sk = await loadSkeleton({ lod });
    let r3 = null; try { r3 = createRenderer(canvas, sk.glb); } catch { r3 = null; }
    if (!r3) return null;
    try { const m = await loadMuscles({ lod: sk.lod || lod, parse: parseGLB }); r3.addMuscles(m); } catch (e) { console.warn('4D muscles', e); }
    const ham = musclesFor(['Hamstrings']).main.filter(n => n.endsWith('|' + side));
    const other = side === 'R' ? 'L' : 'R';
    let prev = null;
    return {
      render(t, c) {
        const k = bend(t), sol = solveFromAngles(sk.manifest, { a: { ['knee' + side]: k, ['hip' + side]: 8, ['ankle' + side]: 0, ['knee' + other]: 4, ['hip' + other]: 0, ['ankle' + other]: 0, trunkLean: 0, pelvisRot: 0 } }, prev);
        prev = sol;
        const target = sol.joints['knee' + side] || [0, 0.5, 0];
        r3.draw(sol, cameraFor({ yaw: c.yaw, pitch: c.pitch, zoom: c.zoom, target: [target[0], target[1] + 0.05, target[2]], aspect: canvas.width / canvas.height, dist: 2.1 }),
          { layer: 'combined', targets: { main: ham, also: [] }, muscleAlpha: 0.9 });
      },
      dispose() { try { r3.destroy?.(); } catch {} try { r3.gl?.getExtension('WEBGL_lose_context')?.loseContext(); } catch {} r3 = null; },
    };
  };
}

/** The heart, drawn by the pulse-check worker in illustrative mode: t is one cardiac cycle, no pulse involved. */
export function heartAdapter() {
  return async (canvas, { lost }) => {
    if (typeof canvas.transferControlToOffscreen !== 'function' || typeof Worker !== 'function') return null;
    const { HEART_URL } = await import('./heart3d.js');
    const dpr = Math.min(2, globalThis.devicePixelRatio || 1), size = Math.round(canvas.clientWidth || 300);
    canvas.width = canvas.height = Math.round(size * dpr); canvas.style.height = size + 'px'; canvas.dataset.offscreen = '1';
    const worker = new Worker(new URL('./heart3d-worker.js', import.meta.url), { type: 'module' });
    const oc = canvas.transferControlToOffscreen(), probes = [];
    const ok = await new Promise(res => {
      worker.onmessage = ({ data: m }) => { if (m.type === 'ready') res(!!m.ok); else if (m.type === 'lost') lost(); else if (m.type === 'flat') res(false); else if (m.type === 'probe') probes.shift()?.(m); };
      worker.onerror = () => res(false);
      worker.postMessage({ type: 'init', canvas: oc, strip: null, url: new URL(HEART_URL, globalThis.location?.href).href, size, dpr, reducedMotion: false, illustrative: true }, [oc]);
      setTimeout(() => res(false), 20000);
    });
    if (!ok) { worker.terminate(); return null; }
    return {
      render(t, c) { worker.postMessage({ type: 'illus', t, yaw: c.yaw * Math.PI / 180, tilt: c.pitch * Math.PI / 180, zoom: c.zoom }); },
      dispose() { try { worker.postMessage({ type: 'stop' }); } catch {} worker.terminate(); },
      /** Test hook: ask the worker to drop its context, as a phone under memory pressure would. */
      loseForTest() { worker.postMessage({ type: 'lose' }); },
      /** Test hook: draw the current frame and return a checksum of its pixels (the canvas lives in the worker). */
      probe(t, c) { return new Promise(r => { probes.push(r); worker.postMessage({ type: 'illus', t, yaw: c.yaw * Math.PI / 180, tilt: c.pitch * Math.PI / 180, zoom: c.zoom }); worker.postMessage({ type: 'probe' }); }); },
    };
  };
}

/** The neuron illustration (2D canvas). t → the travelling signal; camera → the turn. Never driven by any data. */
export function neuronAdapter({ periodMs = 6000 } = {}) {
  return async (canvas) => {
    const { createNeuron } = await import('./studio-neuron.js');
    const n = createNeuron(canvas); if (!n) return null;
    return { render(t, c) { n.draw(t * periodMs / 1000, c.yaw * Math.PI / 180, c.pitch * Math.PI / 180, c.zoom); }, dispose() { n.dispose(); } };
  };
}
