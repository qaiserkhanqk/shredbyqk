// Live skeleton over the camera: the on-screen part (live skeleton brief, 26 Dec 2026). Loaded only when a path's switch
// is on (js/live-skeleton-flags.js). It is handed each camera frame's points after the coach has them, and draws. It
// returns nothing to counting, scoring, rehab or plans, and any slip in here ends the layer, never the session.
import { createTracker, createPace, isStale, containRect, toBox, LS } from './live-skeleton.js';
import { createLiveRenderer } from './live-skeleton-gl.js';
import { loadSkeleton, deviceLod, parseGLB } from './skeleton3d.js';
import { loadMuscles, musclesFor } from './muscles3d.js';

export const COMING_MS = 3000; // [J] a body in view this long with no bones drawn: the plain lines come back until the bones do
export const LAYER_KEY = 'shred_live_layer', STATS_KEY = 'shred_live_layer_stats';
const NAMES = { skeleton: 'Skeleton', muscles: 'Muscles', focus: 'Focus', off: 'Body layer off' };
const LABEL = 'Illustrative anatomy';
const WHY = { slow: 'Skeleton off: this phone cannot keep up', gpu: 'Skeleton not available on this phone', files: 'Skeleton could not load', lost: 'Skeleton stopped. Your session carries on' };
const mem = { get(k) { try { return globalThis.localStorage?.getItem(k); } catch { return null; } }, set(k, v) { try { globalThis.localStorage?.setItem(k, v); } catch {} } };
const spread = a => { if (!a.length) return null; const b = [...a].sort((x, y) => x - y), at = q => Math.round(b[Math.min(b.length - 1, Math.floor(q * b.length))] * 10) / 10; return { n: b.length, median: at(0.5), p95: at(0.95) }; };
const keep = (a, v, max = 3000) => { if (Number.isFinite(v)) { a.push(v); if (a.length > max) a.shift(); } };

/** Longest side of the drawing: the screen's own pixels at full detail, so the bones are as sharp as the phone can show. */
export const SHARP = { full: 2560, light: 960 };
/** The next choice when the button is tapped. */
export const nextLayer = (now, hasMuscles, hasFocus = false) => { const o = ['skeleton', hasMuscles && 'muscles', hasFocus && 'focus', 'off'].filter(Boolean); return o[(o.indexOf(now) + 1) % o.length]; };

/* What each department opens on, until the person picks another view there (QK, 27 Dec 2026): a workout lights the working
   muscles, rehab looks at the injured joint, the Performance Lab shows the skeleton. The pick is kept per department. */
const DEPT = { workout: 'workout', rehab: 'rehab' }, deptOf = path => DEPT[path] || 'lab';
export function openingLayer(path, { muscles = false, focus = null, emph = [] } = {}) {
  const d = deptOf(path); if (d === 'workout' && muscles) return 'muscles';
  // A set for another part of the body during a rehab plan shows the whole skeleton: the injured joint may not be in it.
  return d === 'rehab' && focus?.spot && (!emph.length || emph.some(e => focus.emph.includes(e))) ? 'focus' : 'skeleton';
}
/** The saved pick for this department, or null. Before 27 Dec 2026 one word was kept for all: only its "off" still counts. */
export function savedLayer(path) { const raw = mem.get(LAYER_KEY); if (raw === 'off') return 'off'; try { const v = JSON.parse(raw)?.[deptOf(path)]; return NAMES[v] ? v : null; } catch { return null; } }
function saveLayer(path, v) { let m = {}; const raw = mem.get(LAYER_KEY); if (raw === 'off') m = { workout: 'off', rehab: 'off', lab: 'off' }; else try { const o = JSON.parse(raw); if (o && typeof o === 'object') m = o; } catch {} m[deptOf(path)] = v; mem.set(LAYER_KEY, JSON.stringify(m)); }

/**
 * One camera session's layer. els: { media, overlay, viewport, tags }. tags: the row under the picture for the label. muscles: the exercise's own list from
 * the library. focus: js/live-skeleton-flags.js focusOf (rehab). hold: an uploaded video read frame by frame: each frame
 * waits on screen while the next is read, so a drawing stays until the next frame replaces or clears it, and the wait is
 * not counted as a slow phone. fixed: always this layer, with no button and no message when it stops (One Scan shows one
 * instruction at a time). cover: the picture fills its box instead of fitting inside it. Everything after the first line is optional.
 */
export function createLiveLayer({ els, path, muscles = null, emph = [], focus = null, reduceMotion = false, hold = false, fixed = null, cover = false,
  now = () => performance.now(), make = createLiveRenderer, load = loadSkeleton, loadM = loadMuscles, lod = deviceLod() }) {
  const doc = els.media.ownerDocument, canvas = doc.createElement('canvas'), chip = doc.createElement('div'), btn = doc.createElement('button');
  canvas.id = 'liveAnatomy'; canvas.setAttribute('aria-hidden', 'true'); els.media.insertBefore(canvas, els.overlay);
  chip.id = 'liveAnatLabel'; chip.className = 'anat-chip'; chip.hidden = true; chip.textContent = LABEL; (els.tags || els.viewport).appendChild(chip);
  btn.id = 'liveLayerBtn'; btn.type = 'button'; btn.className = 'anat-btn'; if (!fixed) els.viewport.appendChild(btn); // on the picture: a fourth button in the bottom row pushed End set off a narrow phone
  let R = null, tracker = null, joints = null, dead = false, failed = null, shown = false, lastPose = null, lastDraw = null, lastFrame = null, size = null, chipT = 0, muscleState = 'none', targets = null, traces = [], loading = false, drew = 0, waitFrom = null;
  const stale = (t, at) => (hold ? at == null : isStale(t, at)), pace = createPace(), M = { lag: [], draw: [], gap: [], err: [], frames: 0, drawn: 0, repeats: 0, drops: {} };
  const pick = list => { const p = list?.length ? musclesFor(list) : null; return p?.main.length ? p : null; };
  targets = pick(muscles);
  const choose = () => { if (fixed) return fixed; const l = savedLayer(path) || openingLayer(path, { muscles: !!targets, focus, emph }); return (l === 'muscles' && (!targets || muscleState === 'failed')) || (l === 'focus' && !focus?.spot) ? 'skeleton' : l; };
  let layer = choose();

  const label = () => { btn.textContent = failed ? 'Skeleton off' : NAMES[layer]; btn.disabled = !!failed; btn.setAttribute('aria-label', failed ? WHY[failed] : `Body layer: ${NAMES[layer]}. Tap to change.`); };
  const say = why => { chip.textContent = WHY[why]; chip.hidden = false; clearTimeout(chipT); chipT = setTimeout(() => { chip.hidden = true; chip.textContent = LABEL; }, 4000); };
  function hide(forget = false) {
    if (shown) { shown = false; try { R?.clear(); } catch {} canvas.style.visibility = 'hidden'; if (!failed) chip.hidden = true; }
    lastPose = null; lastFrame = null; traces = []; if (forget) { tracker?.reset(); lastDraw = null; }
  }
  function fail(why, e) { if (dead || failed) return; failed = why; if (e) console.warn('[live skeleton]', why, e?.message || e); hide(true); try { R?.destroy(); } catch {} R = null; label(); if (fixed) chip.hidden = true; else if (layer !== 'off') say(why); }
  async function start() {
    if (R || loading || failed || dead) return; loading = true;
    let sk; try { sk = await load({ lod }); } catch (e) { loading = false; return fail('files', e); }
    if (dead) return; loading = false;
    try { R = make(canvas, sk.glb, { onLost: () => fail('lost') }); } catch (e) { return fail('gpu', e); }
    if (!R) return fail('gpu');
    joints = sk.manifest.joints; tracker = createTracker(sk.manifest, { path }); if (layer === 'muscles') needMuscles();
  }
  async function needMuscles() {
    if (!targets || muscleState !== 'none' || !R) return; muscleState = 'loading';
    try { const g = await loadM({ lod: 'low', parse: buf => parseGLB(buf) }); if (dead || !R) return; R.addMuscles(g, [...targets.main, ...targets.also]); muscleState = 'ready'; }
    catch (e) { muscleState = 'failed'; console.warn('[live skeleton] muscles', e?.message || e); if (!dead && layer === 'muscles') { layer = 'skeleton'; label(); } } // the bones stay
  }
  btn.onclick = () => { if (dead || failed) return; waitFrom = null; layer = nextLayer(layer, !!targets && muscleState !== 'failed' && pace.level === 'full', !!focus?.spot); saveLayer(path, layer); label(); if (layer === 'off') hide(true); else start(); if (layer === 'muscles') needMuscles(); };
  // Clears an old drawing even when no new frame ever comes (the camera froze, the pose model stopped).
  const timer = setInterval(() => { if (shown && stale(now(), lastPose)) hide(); }, 80);
  const onHidden = () => { if (doc.hidden) hide(true); };
  doc.addEventListener('visibilitychange', onHidden);
  label(); if (layer !== 'off') start();

  function sizeTo(w, h) {
    const mw = els.media.clientWidth, mh = els.media.clientHeight, box = mw ? (cover ? Math.max(mw / w, mh / h) : containRect(w, h, mw, mh).k) * (globalThis.devicePixelRatio || 1) : 1;
    const k = Math.min(Math.max(0.5, box), SHARP[pace.level === 'full' ? 'full' : 'light'] / Math.max(w, h)), cw = Math.max(2, Math.round(w * k)), ch = Math.max(2, Math.round(h * k));
    if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
    size = { w, h };
  }
  // Focus (rehab, optional): a round window with a soft edge that rides on the chosen joint. It fades as the joint nears
  // the edge of the picture and is gone when the joint is not drawn. The window is in the canvas's own, unmirrored box.
  function spotOf(f, w, h) {
    const n = focus.spot.on.find(s => f.segs[s]); if (!n) return null;
    const m = f.segs[n].mat, ps = focus.spot.at.map(j => joints[j]), p = [0, 1, 2].map(i => ps.reduce((s, q) => s + q[i], 0) / ps.length);
    const x = m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], y = -(m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]), r = f.trunkPx * 0.95; // [J] wide enough for the shoulder and the whole upper arm
    const fade = Math.max(0, Math.min(1, Math.min(x, y, w - x, h - y) / (r * 0.35))), W = els.media.clientWidth || w, H = els.media.clientHeight || h, c = toBox({ x, y }, w, h, W, H), k = containRect(w, h, W, H).k;
    return { x, y, r, fade, mask: `radial-gradient(circle ${(r * k).toFixed(1)}px at ${c.x.toFixed(1)}px ${c.y.toFixed(1)}px, black 55%, transparent 100%)` };
  }
  return {
    /** One camera frame. t: the frame's own time (ms, performance.now clock); w, h: the picture the points belong to. */
    push(px, t, { w, h } = {}) {
      if (dead || failed || layer === 'off') return;
      if (!shown) waitFrom ??= now();
      if (!R || !tracker) return;
      try {
        if (size && (size.w !== w || size.h !== h)) hide(true); // the picture changed shape (phone turned, other camera)
        sizeTo(w, h);
        const f = tracker.push(px, t, { w, h }), at = now();
        if (!f) { M.repeats++; if (shown && stale(at, lastPose)) hide(); return; }
        M.frames++;
        const any = f.ok && Object.keys(f.segs).length > 0;
        if (!any) { const why = f.reason || 'hidden'; M.drops[why] = (M.drops[why] || 0) + 1; hide(); lastDraw = null; return; }
        const spot = layer === 'focus' ? spotOf(f, w, h) : null; if (layer === 'focus' && !(spot?.fade > 0.02)) { M.drops.focus = (M.drops.focus || 0) + 1; hide(); lastDraw = null; return; }
        const t0 = now(), showM = layer === 'muscles' && muscleState === 'ready' && pace.level === 'full';
        drew = R.draw(f, { w, h, emph: focus?.emph || emph, targets: showM ? targets : null, ...(spot ? { only: focus.spot.near, alpha: 0.88 * spot.fade } : {}) });
        canvas.style.maskImage = canvas.style.webkitMaskImage = spot ? spot.mask : 'none';
        if (R.lost) return fail('lost');
        const t1 = now();
        waitFrom = null; if (!shown) { shown = true; canvas.style.visibility = 'visible'; chip.hidden = false; chip.textContent = LABEL; }
        M.drawn++; keep(M.lag, t1 - t); keep(M.draw, t1 - t0); for (const s of Object.values(f.segs)) keep(M.err, s.err * 100, 20000);
        if (lastDraw != null) { keep(M.gap, t - lastDraw); if (pace.push(hold ? Math.min(t - lastDraw, 33) : t - lastDraw, t1 - t0) === 'off') return fail('slow'); }
        lastDraw = t; lastPose = Math.min(t1, Math.max(t, t1 - LS.STALE_MS / 2)); lastFrame = f;
        if (focus?.trace && !reduceMotion) { traces.push({ t, p: focus.trace.map(n => (f.segs[n] ? f.joints[n]?.end : null)) }); while (traces.length && t - traces[0].t > 2500) traces.shift(); }
      } catch (e) { fail('gpu', e); }
    },
    /** A thin line of where the moving joint has just been (rehab checks), on the ordinary drawing canvas. Draws only. */
    trace(ctx) {
      if (!shown || traces.length < 2) return;
      ctx.save(); ctx.strokeStyle = '#F2E9D4'; ctx.globalAlpha = 0.75; ctx.lineWidth = Math.max(1.5, ctx.canvas.width / 480); ctx.lineJoin = ctx.lineCap = 'round';
      for (let i = 0; i < focus.trace.length; i++) { ctx.beginPath(); let on = false; for (const q of traces) { const p = q.p[i]; if (!p) { on = false; continue; } on ? ctx.lineTo(p[0], -p[1]) : ctx.moveTo(p[0], -p[1]); on = true; } ctx.stroke(); }
      ctx.restore();
    },
    /** True while bones are on screen: the caller then leaves out the plain lines that say the same thing. */
    get active() { return !dead && shown && !stale(now(), lastPose); },
    /** True unless it is switched off or cannot run on this phone: no plain lines are drawn while it loads or finds the body (QK, 31 Dec 2026). */
    get coming() { return !dead && !failed && layer !== 'off' && !(waitFrom != null && now() - waitFrom > COMING_MS); },
    get layer() { return failed ? 'off' : layer; }, get failed() { return failed; }, get frame() { return lastFrame; },
    /** Clear at once: another person, a pause, a flip. forget: also learn the body again. */
    clear(forget = false) { waitFrom = null; if (!dead) hide(forget); }, // nobody to draw: the wait starts again with the next body
    /** Another exercise: clear, and take its muscles and main joint. */
    exercise(list, nextEmph = []) {
      if (dead) return; hide(true); emph = nextEmph; targets = pick(list); if (muscleState === 'ready') muscleState = 'none';
      layer = choose(); if (layer === 'muscles') needMuscles(); label();
    },
    stats: () => ({ path, layer, failed, level: pace.level, lod, frames: M.frames, drawn: M.drawn, repeats: M.repeats, notDrawn: { ...M.drops }, lagMs: spread(M.lag), drawMs: spread(M.draw), gapMs: spread(M.gap), jointErrPctTrunk: spread(M.err) }),
    destroy() {
      if (dead) return; const s = this.stats(); hide(true); dead = true; clearInterval(timer); clearTimeout(chipT); doc.removeEventListener('visibilitychange', onHidden);
      try { R?.destroy(); } catch {} R = tracker = null; canvas.width = canvas.height = 1; canvas.remove(); chip.remove(); btn.remove();
      if (s.frames) { mem.set(STATS_KEY, JSON.stringify(s)); console.log('[live skeleton] ' + JSON.stringify(s)); } // numbers only, on this phone
    },
  };
}
