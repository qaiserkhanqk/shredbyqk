// 3D heroes for the five "3D science" options (17 Dec 2026). Same small WebGL2 engine, no library, no model files,
// so they also work on the hosted preview. Each returns null when the phone has no WebGL2 (the page then shows its flat fallback).
import { makeStage, orbitCam, M, sphere, box, rod, rodBetween, torus } from './engine.js';
import { orbit, reduced, Spring, animate, haptic } from './ui.js';

/** Project a world point to canvas pixels; returns null when behind the camera. */
function toScreen(vp, p, w, h) {
  const x = vp[0] * p[0] + vp[4] * p[1] + vp[8] * p[2] + vp[12], y = vp[1] * p[0] + vp[5] * p[1] + vp[9] * p[2] + vp[13], q = vp[3] * p[0] + vp[7] * p[1] + vp[11] * p[2] + vp[15];
  if (q <= 0) return null; return [(x / q * 0.5 + 0.5) * w, (1 - (y / q * 0.5 + 0.5)) * h];
}
/** Index of the point nearest a tap (or -1 when nothing is within reach). */
function pick(cam, pts, e, canvas, reach = 48) {
  const r = canvas.getBoundingClientRect(), tx = e.clientX - r.left, ty = e.clientY - r.top;
  let best = -1, bd = reach;
  pts.forEach((p, i) => { const s = toScreen(cam.vp, p, r.width, r.height); if (!s) return; const d = Math.hypot(s[0] - tx, s[1] - ty); if (d < bd) { bd = d; best = i; } });
  return best;
}
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

/* ---------- 2 · Anatomy Atlas: a stylised figure (capsules and spheres, not a medical model) ---------- */
// Joint positions in metres, roughly an adult standing (from the app's skeleton pivots).
const J = { head: [0, 1.6, 0.06], neck: [0, 1.44, 0.06], shL: [0.18, 1.36, 0.06], elL: [0.24, 1.07, 0.06], wrL: [0.27, 0.82, 0.1], hipL: [0.09, 0.9, 0.07], knL: [0.09, 0.48, 0.08], anL: [0.08, 0.07, 0.06] };
const mirror = p => [-p[0], p[1], p[2]];
const PARTS = [ // [region, from, to, radius]
  ['arms', J.shL, J.elL, 0.05], ['arms', J.elL, J.wrL, 0.04], ['arms', mirror(J.shL), mirror(J.elL), 0.05], ['arms', mirror(J.elL), mirror(J.wrL), 0.04],
  ['quads', J.hipL, J.knL, 0.075], ['quads', mirror(J.hipL), mirror(J.knL), 0.075], ['calves', J.knL, J.anL, 0.055], ['calves', mirror(J.knL), mirror(J.anL), 0.055],
  ['neck', J.neck, [0, 1.36, 0.06], 0.045],
];
export const REGIONS = { chest: [0, 1.22, 0.14], core: [0, 1.0, 0.12], glutes: [0, 0.88, -0.02], quads: [0.09, 0.68, 0.12], calves: [0.09, 0.26, 0.1], arms: [0.24, 1.05, 0.06], head: J.head };
export function mannequinHero(canvas, { body, hot, glow, rim, highlight = [], onRegion, dist = 3.7, yaw = 20, idle = true } = {}) {
  if (!canvas) return null;
  let ms, mr, mb, hl = new Set(highlight), sel = null, zoomK = 1;
  let st = { yaw, pitch: 6 }; const pulse = new Spring(0, { k: 60, c: 9 });
  let lastCam = null;
  const col = r => r === sel ? glow : hl.has(r) ? hot : body, em = r => (r === sel ? 0.3 : hl.has(r) ? 0.16 + pulse.v * 0.2 : 0);
  const stage = makeStage(canvas, (t, aspect) => {
    if (idle && !reduced() && !st.dragging) st.yaw += 0.1;
    const cam = orbitCam({ yaw: st.yaw, pitch: st.pitch, dist: dist / zoomK, aspect, fov: 30, target: [0, 0.86 + (zoomK - 1) * 0.15, 0] }); lastCam = cam;
    const items = [];
    for (const [r, a, b, rad] of PARTS) { items.push({ mesh: mr, model: rodBetween(a, b, rad), color: col(r), gloss: 0.5, emit: em(r) }); for (const p of [a, b]) items.push({ mesh: ms, model: M.chain(M.T(...p), M.S(rad)), color: col(r), gloss: 0.5, emit: em(r) }); }
    items.push({ mesh: ms, model: M.chain(M.T(...J.head), M.S(0.1, 0.12, 0.11)), color: col('head'), gloss: 0.5, emit: em('head') });
    items.push({ mesh: mb, model: M.chain(M.T(0, 1.24, 0.06), M.S(0.34, 0.24, 0.2)), color: col('chest'), gloss: 0.5, emit: em('chest') });
    items.push({ mesh: mb, model: M.chain(M.T(0, 1.03, 0.06), M.S(0.27, 0.2, 0.17)), color: col('core'), gloss: 0.5, emit: em('core') });
    items.push({ mesh: mb, model: M.chain(M.T(0, 0.88, 0.04), M.S(0.3, 0.16, 0.2)), color: col('glutes'), gloss: 0.5, emit: em('glutes') });
    return { cam, items, shadows: [{ c: [0, 0.002, 0.05], r: 0.5, k: 0.3 }] };
  }, { rim });
  if (!stage) return null;
  ms = stage.mesh(sphere(1, 24, 16)); mr = stage.mesh(rod(16)); mb = stage.mesh(box(1, 1, 1, 0.45));
  const go = animate(dt => { const m = pulse.step(dt); stage.dirty(); return m; });
  const names = Object.keys(REGIONS), pts = names.map(n => REGIONS[n]);
  st = orbit(canvas, { yaw, pitch: 6, minPitch: -20, onRotate: () => stage.dirty(),
    onPinch: r => { zoomK = Math.max(0.8, Math.min(1.9, zoomK * r)); stage.dirty(); },
    onTap: e => { if (!lastCam) return; const i = e.clientX == null ? (names.indexOf(sel) + 1) % names.length : pick(lastCam, pts, e, canvas, 70); if (i < 0) return; sel = names[i]; haptic('select'); stage.dirty(); onRegion?.(sel); } });
  const keep = () => { if (!reduced() && idle) stage.run(1e9); else stage.dirty(); };
  addEventListener('motionchange', keep); keep();
  return { stage, highlight(list) { hl = new Set(list); pulse.snap(1); pulse.set(0); go(); }, select(r) { sel = r; stage.dirty(); }, zoom(k) { zoomK = Math.max(0.8, Math.min(1.9, zoomK * k)); stage.dirty(); } };
}

/* ---------- 3 · Cell Studio: habits as a drifting molecular network ---------- */
export function networkHero(canvas, { nodes, links, a, b, bond, glow, rim, onPick } = {}) {
  let ms, mr, sel = -1, lastCam = null, st = { yaw: 0, pitch: 10 };
  const size = nodes.map(n => new Spring(0.08 + n.v * 0.18, { k: 70, c: 9 }));
  // fixed layout: points spread over a sphere (Fibonacci), so it reads as one molecule
  const base = nodes.map((_, i) => { const k = nodes.length, y = 1 - (i + 0.5) / k * 2, r = Math.sqrt(1 - y * y), t = i * 2.39996; return [Math.cos(t) * r * 1.05, y * 0.95, Math.sin(t) * r * 1.05]; });
  const at = (i, t) => reduced() ? base[i] : base[i].map((v, k) => v + Math.sin(t / 1400 + i * 1.7 + k) * 0.04);
  let pos = base;
  const stage = makeStage(canvas, (t, aspect) => {
    if (!reduced() && !st.dragging) st.yaw += 0.06;
    pos = nodes.map((_, i) => at(i, t));
    const cam = orbitCam({ yaw: st.yaw, pitch: st.pitch, dist: 5.4, aspect, fov: 30 }); lastCam = cam;
    const items = [];
    for (const [i, j] of links) items.push({ mesh: mr, model: rodBetween(pos[i], pos[j], 0.022), color: bond, gloss: 0.4, alpha: 0.7 });
    nodes.forEach((n, i) => items.push({ mesh: ms, model: M.chain(M.T(...pos[i]), M.S(size[i].v)), color: i === sel ? glow : (n.v >= 0.7 ? a : b), gloss: 0.85, emit: i === sel ? 0.3 : 0.05 }));
    return { cam, items };
  }, { rim });
  if (!stage) return null;
  ms = stage.mesh(sphere(1, 28, 18)); mr = stage.mesh(rod(10));
  const go = animate(dt => { const m = size.map(s => s.step(dt)).some(Boolean); stage.dirty(); return m; });
  st = orbit(canvas, { pitch: 10, minPitch: -30, maxPitch: 40, onRotate: () => stage.dirty(),
    onTap: e => { if (!lastCam) return; const i = e.clientX == null ? (sel + 1) % nodes.length : pick(lastCam, pos, e, canvas, 56); if (i < 0) return; sel = i; haptic('select'); onPick?.(i); stage.dirty(); } });
  const keep = () => { if (!reduced()) stage.run(1e9); else stage.dirty(); };
  addEventListener('motionchange', keep); keep();
  return {
    stage,
    select(i) { sel = i; stage.dirty(); },
    /** A gentle pulse on node i, e.g. when something is completed. */
    pulse(i) { const v = size[i].to; size[i].snap(v * 1.45); size[i].set(v); go(); },
    /** Change how on-track a habit is (0..1); the node grows or shrinks with a small bounce. */
    setValue(i, v) { nodes[i].v = v; size[i].snap(size[i].v * 1.3); size[i].set(0.08 + v * 0.18); go(); },
    rebuild: () => new Promise(res => { size.forEach(s => { const v = s.to; s.snap(0.02); s.set(v); }); go(); setTimeout(res, reduced() ? 50 : 900); }),
  };
}

/* ---------- 4 · Orbital Observatory: you at the centre, measures as planets; closer = more on track ---------- */
export function orbitSysHero(canvas, { onTrack, colors, sun, ring, glow, rim, onPick } = {}) {
  const n = onTrack.length;
  let ms, mt, sel = -1, lastCam = null, spin = 0;
  const rad = onTrack.map(v => new Spring(0.75 + (1 - v) * 1.55, { k: 50, c: 11 }));
  const tilt = new Spring(0, { k: 60, c: 12 });
  let st = { yaw: 0, pitch: 28 };
  const phase = Array.from({ length: n }, (_, i) => i * 2.4);
  let pos = [];
  const stage = makeStage(canvas, (t, aspect) => {
    if (!reduced() && !st.dragging) spin += 0.0035;
    const cam = orbitCam({ yaw: st.yaw, pitch: st.pitch, dist: 6.3, aspect, fov: 30 }); lastCam = cam;
    const items = [{ mesh: ms, model: M.S(0.36), color: sun, gloss: 0.9, emit: 0.35 }];
    pos = [];
    for (let i = 0; i < n; i++) {
      const R = rad[i].v, a = phase[i] + spin * (1.6 - R * 0.35);
      const p = [Math.cos(a) * R, 0, Math.sin(a) * R]; pos.push(p);
      items.push({ mesh: mt, model: M.chain(M.RX(Math.PI / 2), M.S(R)), color: i === sel ? glow : ring, gloss: 0.2, alpha: i === sel ? 0.9 : 0.35 });
      items.push({ mesh: ms, model: M.chain(M.T(...p), M.S(i === sel ? 0.17 : 0.13)), color: i === sel ? glow : colors[i % colors.length], gloss: 0.8, emit: i === sel ? 0.25 : 0.04 });
    }
    return { cam, items };
  }, { rim });
  if (!stage) return null;
  ms = stage.mesh(sphere(1, 28, 18)); mt = stage.mesh(torus(1, 0.006, 0, 1, 120, 6));
  const go = animate(dt => { const m = [...rad.map(s => s.step(dt)), tilt.step(dt)].some(Boolean); stage.dirty(); return m; });
  st = orbit(canvas, { pitch: 28, minPitch: 8, maxPitch: 80, onRotate: () => stage.dirty(),
    onTap: e => { if (!lastCam) return; const i = e.clientX == null ? (sel + 1) % n : pick(lastCam, pos, e, canvas, 44); if (i < 0) return; sel = i; haptic('select'); onPick?.(i); stage.dirty(); } });
  const keep = () => { if (!reduced()) stage.run(1e9); else stage.dirty(); };
  addEventListener('motionchange', keep); keep();
  return {
    stage,
    select(i) { sel = i; stage.dirty(); },
    /** Move every planet to a new set of on-track values (0..1), e.g. from the time dial. */
    set(vals) { vals.forEach((v, i) => rad[i].set(0.75 + (1 - v) * 1.55)); go(); },
    rebuild: () => new Promise(res => { rad.forEach(s => { const v = s.to; s.snap(3); s.set(v); }); go(); setTimeout(res, reduced() ? 50 : 900); }),
  };
}

/* ---------- 5 · Data Terrain: 12 weeks × 7 days, height = training load, colour = recovery ---------- */
export function terrainHero(canvas, { load, recovery, low, high, plate, glow, rim, onPick } = {}) {
  const W = load.length, D = load[0].length, maxL = Math.max(...load.flat()) || 1;
  let mb, sel = null, lastCam = null, zoomK = 1;
  let st = { yaw: -32, pitch: 38 }; const grow = new Spring(1, { k: 40, c: 11 });
  const cx = w => (w - (W - 1) / 2) * 0.32, cz = d => (d - (D - 1) / 2) * 0.32;
  const cells = []; for (let w = 0; w < W; w++) for (let d = 0; d < D; d++) cells.push([w, d]);
  let tops = [];
  const stage = makeStage(canvas, (t, aspect) => {
    const cam = orbitCam({ yaw: st.yaw, pitch: st.pitch, dist: 8.8 / zoomK, aspect, fov: 30, target: [0, 0.25, 0] }); lastCam = cam;
    const items = [{ mesh: mb, model: M.chain(M.T(0, -0.04, 0), M.S(W * 0.32 + 0.2, 0.06, D * 0.32 + 0.2)), color: plate, gloss: 0.1 }];
    tops = [];
    for (const [w, d] of cells) {
      const g = Math.max(0, Math.min(1, grow.v * 1.6 - w / W * 0.6));
      const h = 0.03 + (load[w][d] / maxL) * 1.05 * g, on = sel && sel[0] === w && sel[1] === d;
      tops.push([cx(w), h, cz(d)]);
      items.push({ mesh: mb, model: M.chain(M.T(cx(w), h / 2, cz(d)), M.S(0.27, h, 0.27)), color: on ? glow : mix(low, high, recovery[w][d]), gloss: 0.45, emit: on ? 0.25 : 0 });
    }
    return { cam, items };
  }, { rim });
  if (!stage) return null;
  mb = stage.mesh(box(1, 1, 1, 0.35));
  const go = animate(dt => { const m = grow.step(dt); stage.dirty(); return m; });
  st = orbit(canvas, { yaw: -32, pitch: 38, minPitch: 12, maxPitch: 80, onRotate: () => stage.dirty(),
    onPinch: r => { zoomK = Math.max(0.75, Math.min(2.2, zoomK * r)); stage.dirty(); },
    onTap: e => { if (!lastCam) return; const i = e.clientX == null ? 76 : pick(lastCam, tops, e, canvas, 34); if (i < 0) return; sel = cells[i]; haptic('select'); onPick?.(...sel); stage.dirty(); } });
  stage.dirty();
  return {
    stage,
    select(w, d) { sel = [w, d]; stage.dirty(); },
    zoom(k) { zoomK = Math.max(0.75, Math.min(2.2, zoomK * k)); stage.dirty(); },
    rebuild: () => new Promise(res => { grow.snap(0); grow.set(1); go(); setTimeout(res, reduced() ? 50 : 1100); }),
  };
}
