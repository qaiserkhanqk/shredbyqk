// Live skeleton over the camera: the on-screen part (live skeleton brief, 26 Dec 2026). Loaded only when a path's switch
// is on (js/live-skeleton-flags.js). It is handed each camera frame's points after the coach has them, and draws. It
// returns nothing to counting, scoring, rehab or plans, and any slip in here ends the layer, never the session.
import { createTracker, createPace, isStale, containRect, toBox, LS } from './live-skeleton.js';
import { createLiveRenderer } from './live-skeleton-gl.js';
import { loadSkeleton, deviceLod, parseGLB } from './skeleton3d.js';
import { loadMuscles, musclesFor } from './muscles3d.js';

export const LAYER_KEY = 'shred_live_layer', STATS_KEY = 'shred_live_layer_stats';
const NAMES = { skeleton: 'Skeleton', names: 'Bone names', muscles: 'Muscles', focus: 'Focus', off: 'Body layer off' };
const LABEL = 'Illustrative anatomy';
const half = (a, b) => a.map((v, i) => (v + b[i]) / 2), side2 = n => ['R', 'L'].map(s => n + s); // one of a pair is named
const BONES = [ // name, the parts it can be read from, and where on the bone the line starts
  ['Skull', ['head'], J => [J.nose[0], J.nose[1] + 0.07, J.earL[2]]], ['Ribs', ['torso'], J => [J.shoulderL[0] * 0.6, J.shoulderL[1] - 0.14, J.shoulderL[2]]], ['Humerus', side2('humerus'), (J, s) => half(J['shoulder' + s], J['elbow' + s])],
  ['Spine', ['lumbar'], J => half(J.L5, J.L1)], ['Radius and ulna', side2('forearm'), (J, s) => half(J['elbow' + s], J['wrist' + s])], ['Pelvis', ['pelvis'], J => [J.hipL[0] * 0.9, J.hipL[1] + 0.08, J.hipL[2]]], ['Hand bones', side2('hand'), (J, s) => half(J['wrist' + s], J['index' + s])],
  ['Femur', side2('femur'), (J, s) => half(J['hip' + s], J['knee' + s])], ['Kneecap', side2('femur'), (J, s) => J['knee' + s]], ['Tibia and fibula', side2('shank'), (J, s) => half(J['knee' + s], J['ankle' + s])], ['Foot bones', side2('foot'), (J, s) => half(J['heel' + s], J['toe' + s])]];
/** Every bone name it can write, for the Urdu check. */
export const BONE_NAMES = BONES.map(b => b[0]);
const WHY = { slow: 'Skeleton off: this phone cannot keep up', gpu: 'Skeleton not available on this phone', files: 'Skeleton could not load', lost: 'Skeleton stopped. Your session carries on' };
const mem = { get(k) { try { return globalThis.localStorage?.getItem(k); } catch { return null; } }, set(k, v) { try { globalThis.localStorage?.setItem(k, v); } catch {} } };
const spread = a => { if (!a.length) return null; const b = [...a].sort((x, y) => x - y), at = q => Math.round(b[Math.min(b.length - 1, Math.floor(q * b.length))] * 10) / 10; return { n: b.length, median: at(0.5), p95: at(0.95) }; };
const keep = (a, v, max = 3000) => { if (Number.isFinite(v)) { a.push(v); if (a.length > max) a.shift(); } };

/** Longest side of the drawing: the screen's own pixels at full detail, so the bones are as sharp as the phone can show. */
export const SHARP = { full: 2560, light: 960 };
/** The next choice when the button is tapped. */
export const nextLayer = (now, hasMuscles, hasFocus = false) => { const o = ['skeleton', 'names', hasMuscles && 'muscles', hasFocus && 'focus', 'off'].filter(Boolean); return o[(o.indexOf(now) + 1) % o.length]; };

/**
 * One camera session's layer. els: { media, overlay, viewport }. muscles: the exercise's own list from
 * the library. focus: js/live-skeleton-flags.js focusOf (rehab). Everything after the first line is optional.
 */
export function createLiveLayer({ els, path, muscles = null, emph = [], focus = null, reduceMotion = false, translate = null,
  now = () => performance.now(), make = createLiveRenderer, load = loadSkeleton, loadM = loadMuscles, lod = deviceLod() }) {
  const doc = els.media.ownerDocument, canvas = doc.createElement('canvas'), chip = doc.createElement('div'), btn = doc.createElement('button');
  canvas.id = 'liveAnatomy'; canvas.setAttribute('aria-hidden', 'true'); els.media.insertBefore(canvas, els.overlay);
  const tr = t => translate?.(t) || t;
  const board = doc.createElement('canvas'); board.id = 'liveBoneNames'; board.setAttribute('aria-hidden', 'true'); els.media.insertBefore(board, els.overlay);
  chip.id = 'liveAnatLabel'; chip.className = 'anat-chip'; chip.hidden = true; chip.textContent = LABEL; els.viewport.appendChild(chip);
  btn.id = 'liveLayerBtn'; btn.type = 'button'; btn.className = 'anat-btn'; els.viewport.appendChild(btn); // on the picture: a fourth button in the bottom row pushed End set off a narrow phone
  let R = null, tracker = null, joints = null, dead = false, failed = null, shown = false, lastPose = null, lastDraw = null, lastFrame = null, size = null, chipT = 0, muscleState = 'none', targets = null, traces = [], loading = false, drew = 0;
  const pace = createPace(), M = { lag: [], draw: [], gap: [], err: [], frames: 0, drawn: 0, repeats: 0, drops: {} };
  const pick = list => { const p = list?.length ? musclesFor(list) : null; return p?.main.length ? p : null; };
  targets = pick(muscles);
  let layer = mem.get(LAYER_KEY); if (!NAMES[layer]) layer = 'skeleton'; if ((layer === 'muscles' && !targets) || (layer === 'focus' && !focus?.spot)) layer = 'skeleton';

  const label = () => { btn.textContent = failed ? 'Skeleton off' : NAMES[layer]; btn.disabled = !!failed; btn.setAttribute('aria-label', failed ? WHY[failed] : `Body layer: ${NAMES[layer]}. Tap to change.`); };
  const say = why => { chip.textContent = WHY[why]; chip.hidden = false; clearTimeout(chipT); chipT = setTimeout(() => { chip.hidden = true; chip.textContent = LABEL; }, 4000); };
  function hide(forget = false) {
    if (shown) { shown = false; try { R?.clear(); } catch {} canvas.style.visibility = board.style.visibility = 'hidden'; if (!failed) chip.hidden = true; }
    lastPose = null; lastFrame = null; traces = []; if (forget) { tracker?.reset(); lastDraw = null; }
  }
  function fail(why, e) { if (dead || failed) return; failed = why; if (e) console.warn('[live skeleton]', why, e?.message || e); hide(true); try { R?.destroy(); } catch {} R = null; label(); if (layer !== 'off') say(why); }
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
  btn.onclick = () => { if (dead || failed) return; layer = nextLayer(layer, !!targets && muscleState !== 'failed' && pace.level === 'full', !!focus?.spot); mem.set(LAYER_KEY, layer); label(); if (layer === 'off') hide(true); else start(); if (layer === 'muscles') needMuscles(); };
  // Clears an old drawing even when no new frame ever comes (the camera froze, the pose model stopped).
  const timer = setInterval(() => { if (shown && isStale(now(), lastPose)) hide(); }, 80);
  const onHidden = () => { if (doc.hidden) hide(true); };
  doc.addEventListener('visibilitychange', onHidden);
  label(); if (layer !== 'off') start();

  function sizeTo(w, h) {
    const box = els.media.clientWidth ? containRect(w, h, els.media.clientWidth, els.media.clientHeight).k * (globalThis.devicePixelRatio || 1) : 1;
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
  // Bone names on thin lines beside the body, as in the reel. Each side of the person takes the names nearest to it.
  function drawNames(f) {
    const c = board.getContext('2d'), W = canvas.width, H = canvas.height, k = W / size.w, flip = els.viewport.classList?.contains('mirror');
    if (board.width !== W || board.height !== H) { board.width = W; board.height = H; } c.clearRect(0, 0, W, H);
    const list = []; for (const [text, segs, at] of BONES) {
      const n = segs.find(s => f.segs[s]); if (!n) continue;
      const m = f.segs[n].mat, p = at(joints, n.slice(-1)), x = (m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) * k, y = -(m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) * k;
      if (x > 0 && y > 0 && x < W && y < H) list.push({ text, x, y });
    }
    if (!list.length) return; const fs = Math.max(11 * (globalThis.devicePixelRatio || 1), W / 46), mid = list.reduce((s, l) => s + l.x, 0) / list.length, reach = Math.max(f.trunkPx * k * 0.75, ...list.map(l => Math.abs(l.x - mid) + fs));
    c.save(); c.font = `500 ${fs}px system-ui, sans-serif`; c.textBaseline = 'middle'; c.lineWidth = Math.max(1, fs / 14); c.shadowColor = 'black'; c.shadowBlur = fs / 3;
    for (const side of [-1, 1]) {
      let last = -Infinity; for (const l of list.filter((q, i) => (i % 2 ? 1 : -1) === side).sort((a, b) => a.y - b.y)) {
        const wide = c.measureText(tr(l.text)).width, y = Math.max(l.y, last + fs * 1.35), x = Math.min(W - wide - fs, Math.max(wide + fs, mid + side * reach)); last = y;
        c.strokeStyle = '#E6F2FF'; c.beginPath(); c.moveTo(l.x, l.y); c.lineTo(x - side * fs * 0.6, y); c.lineTo(x, y); c.stroke();
        c.fillStyle = 'white'; c.save(); c.translate(x + side * fs * 0.3, y); if (flip) c.scale(-1, 1); c.textAlign = (side > 0) !== !!flip ? 'left' : 'right'; c.fillText(tr(l.text), 0, 0); c.restore();
      }
    }
    c.restore();
  }
  return {
    /** One camera frame. t: the frame's own time (ms, performance.now clock); w, h: the picture the points belong to. */
    push(px, t, { w, h } = {}) {
      if (dead || failed || layer === 'off' || !R || !tracker) return;
      try {
        if (size && (size.w !== w || size.h !== h)) hide(true); // the picture changed shape (phone turned, other camera)
        sizeTo(w, h);
        const f = tracker.push(px, t, { w, h }), at = now();
        if (!f) { M.repeats++; if (shown && isStale(at, lastPose)) hide(); return; }
        M.frames++;
        const any = f.ok && Object.keys(f.segs).length > 0;
        if (!any) { const why = f.reason || 'hidden'; M.drops[why] = (M.drops[why] || 0) + 1; hide(); lastDraw = null; return; }
        const spot = layer === 'focus' ? spotOf(f, w, h) : null; if (layer === 'focus' && !(spot?.fade > 0.02)) { M.drops.focus = (M.drops.focus || 0) + 1; hide(); lastDraw = null; return; }
        const t0 = now(), showM = layer === 'muscles' && muscleState === 'ready' && pace.level === 'full';
        drew = R.draw(f, { w, h, emph: focus?.emph || emph, targets: showM ? targets : null, ...(spot ? { only: focus.spot.near, alpha: 0.88 * spot.fade } : {}) });
        canvas.style.maskImage = canvas.style.webkitMaskImage = spot ? spot.mask : 'none';
        if (layer === 'names') { drawNames(f); board.style.visibility = 'visible'; } else board.style.visibility = 'hidden';
        if (R.lost) return fail('lost');
        const t1 = now();
        if (!shown) { shown = true; canvas.style.visibility = 'visible'; chip.hidden = false; chip.textContent = LABEL; }
        M.drawn++; keep(M.lag, t1 - t); keep(M.draw, t1 - t0); for (const s of Object.values(f.segs)) keep(M.err, s.err * 100, 20000);
        if (lastDraw != null) { keep(M.gap, t - lastDraw); if (pace.push(t - lastDraw, t1 - t0) === 'off') return fail('slow'); }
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
    get active() { return !dead && shown && !isStale(now(), lastPose); },
    get layer() { return failed ? 'off' : layer; }, get failed() { return failed; }, get frame() { return lastFrame; },
    /** Clear at once: another person, a pause, a flip. forget: also learn the body again. */
    clear(forget = false) { if (!dead) hide(forget); },
    /** Another exercise: clear, and take its muscles and main joint. */
    exercise(list, nextEmph = []) {
      if (dead) return; hide(true); emph = nextEmph; targets = pick(list); if (muscleState === 'ready') muscleState = 'none';
      if (layer === 'muscles') { if (targets) needMuscles(); else layer = 'skeleton'; } label();
    },
    stats: () => ({ path, layer, failed, level: pace.level, lod, frames: M.frames, drawn: M.drawn, repeats: M.repeats, notDrawn: { ...M.drops }, lagMs: spread(M.lag), drawMs: spread(M.draw), gapMs: spread(M.gap), jointErrPctTrunk: spread(M.err) }),
    destroy() {
      if (dead) return; const s = this.stats(); hide(true); dead = true; clearInterval(timer); clearTimeout(chipT); doc.removeEventListener('visibilitychange', onHidden);
      try { R?.destroy(); } catch {} R = tracker = null; canvas.width = canvas.height = board.width = board.height = 1; canvas.remove(); board.remove(); chip.remove(); btn.remove();
      if (s.frames) { mem.set(STATS_KEY, JSON.stringify(s)); console.log('[live skeleton] ' + JSON.stringify(s)); } // numbers only, on this phone
    },
  };
}
