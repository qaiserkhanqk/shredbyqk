// The touchable 3D heroes. Each returns null when the phone has no WebGL2, so the page shows its flat fallback.
import { makeStage, orbitCam, M, hex, torus, sphere, box, rod, rodBetween, loadSkeletonInto, squatPose } from './engine.js';
import { orbit, reduced, Spring, animate, haptic } from './ui.js';

const ease = t => t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;

/* ---------- anatomical skeleton: drag to turn, tap to play one squat rep ---------- */
export async function skeletonHero(canvas, { bone, tint, rim, highlight = [], yaw = 25, dist = 3.5, onState, zoom = true } = {}) {
  if (!canvas) return null;
  const D0 = dist; let zoomK = 1; // pinch or +/- buttons: 0.6× to 1.6× closer
  let sol = null, sk = null, depth = 0, rep = null, hl = new Set(highlight);
  const st = { yaw, pitch: 6 };
  const stage = makeStage(canvas, (t, aspect) => {
    if (rep) { const p = (t - rep) / 2400; depth = p >= 1 ? 0 : ease(p < 0.5 ? p * 2 : 2 - p * 2); if (p >= 1) { rep = null; onState?.('idle'); } }
    if (!reduced() && !rep && !drag.dragging) st.yaw += 0.08; // slow idle turn (off when motion is reduced)
    if (sk && (!sol || sol.d !== depth)) { sol = squatPose(sk.manifest, depth); sol.d = depth; }
    const cam = orbitCam({ yaw: st.yaw, pitch: st.pitch, dist: D0 / zoomK, target: [0, 0.82 - depth * 0.12 + (zoomK - 1) * 0.12, 0], aspect });
    const items = sk ? Object.entries(sk.meshes).map(([k, mesh]) => ({ mesh, model: sol.mats[k], color: hl.has(k) ? tint : bone, gloss: 0.35, emit: hl.has(k) ? 0.12 : 0 })) : [];
    return { cam, items, shadows: [{ c: [0, 0.002, 0.05], r: 0.7, k: 0.35 }] };
  }, { rim });
  if (!stage) return null;
  const setZoom = k => { zoomK = Math.max(0.75, Math.min(1.8, k)); stage.dirty(); };
  const drag = orbit(canvas, { yaw, pitch: 6, onRotate: s => { st.yaw = s.yaw; st.pitch = s.pitch; stage.dirty(); }, onTap: () => api.rep(), onPinch: zoom ? r => setZoom(zoomK * r) : null });
  if (zoom && canvas.parentElement) {
    const z = document.createElement('div'); z.className = 'zoom';
    z.innerHTML = '<button type="button" aria-label="Zoom out">−</button><button type="button" aria-label="Zoom in">+</button>';
    const [out, inn] = z.children; out.onclick = () => { setZoom(zoomK / 1.25); haptic('select'); }; inn.onclick = () => { setZoom(zoomK * 1.25); haptic('select'); };
    canvas.after(z);
  }
  try { sk = await loadSkeletonInto(stage, 'low'); }
  catch { // the model is missing (for example in the hosted preview): show a short note instead of an empty card
    stage.destroy();
    const note = Object.assign(document.createElement('p'), { className: 'muted small sk-missing', textContent: 'The 3D skeleton shows here in the app. Open the prototype from the project to turn it and play a rep.' });
    note.style.cssText = 'margin:auto;padding:24px;text-align:center;max-width:24ch';
    canvas.replaceWith(note); return null;
  }
  const keep = () => { if (!reduced()) stage.run(1e9); else stage.dirty(); };
  addEventListener('motionchange', keep); keep();
  const api = {
    stage,
    rep() { rep = performance.now(); onState?.('rep'); haptic('light'); stage.run(2600); },
    zoom: setZoom,
    highlight(list) { hl = new Set(list); stage.dirty(); },
  };
  return api;
}

/* ---------- score ring: a 3D dial; drag to tilt it, it springs back ---------- */
export function ringHero(canvas, { score = 75, track, fill, rim, knob = true, thick = 0.13 } = {}) {
  let meshT, meshF, meshK, shown = 0;
  const rx = new Spring(0.35, { k: 90, c: 12 }), ry = new Spring(-0.35, { k: 90, c: 12 }), fillS = new Spring(0, { k: 26, c: 10 });
  const stage = makeStage(canvas, (t, aspect) => {
    const cam = orbitCam({ yaw: 0, pitch: 0, dist: 4.4, aspect, fov: 30 });
    const base = M.chain(M.RX(rx.v), M.RY(ry.v));
    const f = Math.max(0.002, Math.min(1, fillS.v / 100));
    if (Math.abs(f - shown) > 0.004) { meshF = stage.mesh(torus(1, thick * 1.08, 0, f, 120, 22)); shown = f; }
    const items = [{ mesh: meshT, model: base, color: track, gloss: 0.2 }, { mesh: meshF, model: base, color: fill, gloss: 0.75, emit: 0.05 }];
    if (knob) { const a = Math.PI / 2 - f * 2 * Math.PI; items.push({ mesh: meshK, model: M.chain(base, M.T(Math.cos(a), Math.sin(a), 0), M.S(0.2)), color: fill, gloss: 0.9 }); }
    return { cam, items };
  }, { rim });
  if (!stage) return null;
  meshT = stage.mesh(torus(1, thick, 0, 1)); meshF = stage.mesh(torus(1, thick, 0, 0.01)); meshK = stage.mesh(sphere(1, 24, 16));
  const go = animate(dt => { const a = [rx.step(dt), ry.step(dt), fillS.step(dt)].some(Boolean); stage.dirty(); return a; });
  orbit(canvas, { onRotate: s => { ry.set(Math.max(-0.9, Math.min(0.9, (s.yaw) * 0.012))); rx.set(Math.max(-0.9, Math.min(0.9, -(s.pitch - 10) * 0.03))); go(); }, onTap: () => { fillS.snap(0); fillS.set(score); go(); } })
    .dragging = false;
  canvas.addEventListener('pointerup', () => { rx.set(0.35); ry.set(-0.35); go(); });
  fillS.set(score); go();
  return { stage, set(v) { score = v; fillS.set(v); go(); } };
}

/* ---------- DNA-style helix: 7 steps are 7 of your measures (not genetic data).
   Drag or flick to turn it: it snaps so one step faces you. Tap a step to open it. Pull-to-refresh replays the build. ---------- */
export function helixHero(canvas, { a, b, rung, glow, rim, count = 14, onPick, onOpen } = {}) {
  let ms, mr, pick = 0;
  const K = Math.floor(count / 2), TW = 0.55; // rung i sits at angle i*TW; step k = rungs 2k and 2k+1
  const yawFor = k => -(2 * k + 0.5) * TW * 180 / Math.PI; // degrees that turn step k to face the viewer
  const yawS = new Spring(yawFor(0), { k: 60, c: 13 }), grow = new Spring(1, { k: 40, c: 11 }), pitchS = new Spring(8, { k: 80, c: 14 });
  const R = 0.62, H = 2.9, yOf = i => -H / 2 + H * i / (count - 1);
  const stage = makeStage(canvas, (t, aspect) => {
    const cam = orbitCam({ yaw: 0, pitch: pitchS.v, dist: 6.4, aspect, fov: 30, target: [0, 0, 0] });
    const items = [], yw = yawS.v * Math.PI / 180;
    for (let i = 0; i < count; i++) {
      const g = Math.max(0, Math.min(1, grow.v * count * 1.15 - i * 0.9)); // steps build up from the bottom on refresh
      if (g <= 0) continue;
      const y = yOf(i), ang = i * TW + yw, on = Math.floor(i / 2) === pick;
      const p1 = [Math.cos(ang) * R * g, y, Math.sin(ang) * R * g], p2 = [-p1[0], y, -p1[2]];
      const sz = (on ? 0.115 : 0.085) * g;
      items.push({ mesh: ms, model: M.chain(M.T(...p1), M.S(sz)), color: on ? glow : a, gloss: 0.8, emit: on ? 0.25 : 0 });
      items.push({ mesh: ms, model: M.chain(M.T(...p2), M.S(sz)), color: on ? glow : b, gloss: 0.8, emit: on ? 0.25 : 0 });
      items.push({ mesh: mr, model: rodBetween(p1, p2, on ? 0.032 : 0.018), color: on ? glow : rung, gloss: 0.4, alpha: on ? 1 : 0.5, emit: on ? 0.2 : 0 });
      if (i < count - 1 && g >= 1) { const y2 = yOf(i + 1), an2 = (i + 1) * TW + yw;
        items.push({ mesh: mr, model: rodBetween(p1, [Math.cos(an2) * R, y2, Math.sin(an2) * R], 0.03), color: a, gloss: 0.6 });
        items.push({ mesh: mr, model: rodBetween(p2, [-Math.cos(an2) * R, y2, -Math.sin(an2) * R], 0.03), color: b, gloss: 0.6 }); }
    }
    return { cam, items };
  }, { rim });
  if (!stage) return null;
  ms = stage.mesh(sphere(1, 20, 14)); mr = stage.mesh(rod(12));
  const go = animate(dt => { const m = [yawS.step(dt), grow.step(dt), pitchS.step(dt)].some(Boolean); stage.dirty(); return m; });
  // nearest snap to a yaw (degrees), over all steps and whole half-turns
  const snapTo = target => { let best = null;
    for (let k = 0; k < K; k++) { const base = yawFor(k), n = Math.round((target - base) / 180); const y = base + n * 180; if (!best || Math.abs(y - target) < Math.abs(best.y - target)) best = { y, k }; }
    return best; };
  const select = (k, { open = false, y = null } = {}) => {
    const changed = k !== pick; pick = k; onPick?.(k);
    const base = yawFor(k); yawS.set(y ?? base + Math.round((yawS.v - base) / 180) * 180); go();
    if (changed) haptic('select'); if (open) onOpen?.(k);
  };
  let lastYaw = 0, lastT = 0, vel = 0;
  orbit(canvas, {
    onRotate: s => { // the shared drag gives total yaw; turn the helix by the change
      const now = performance.now(), dy = s.yaw - lastYaw; lastYaw = s.yaw;
      if (now - lastT < 120) vel = vel * 0.6 + (dy / Math.max(1, now - lastT)) * 0.4 * 16; else vel = 0; lastT = now;
      yawS.snap(yawS.v + dy); pitchS.set(Math.max(-15, Math.min(25, s.pitch))); stage.dirty();
      const k = snapTo(yawS.v).k; if (k !== pick) { pick = k; onPick?.(k); haptic('select'); }
    },
    onRelease: () => { const proj = yawS.v + (reduced() ? 0 : vel * 9); const s = snapTo(proj); pick = s.k; onPick?.(s.k); yawS.set(s.y); pitchS.set(8); vel = 0; go(); haptic('light'); },
    onTap: e => { // tap a step: its height on screen picks it
      const r = canvas.getBoundingClientRect(), f = e?.clientY ? (e.clientY - r.top) / r.height : 0.5;
      const half = 6.4 * Math.tan(15 * Math.PI / 180), wy = (0.5 - f) * 2 * half; // world height under the finger
      const i = Math.max(0, Math.min(count - 1, Math.round((wy + H / 2) / H * (count - 1))));
      const k = e?.clientY ? Math.min(K - 1, Math.floor(i / 2)) : pick;
      select(k, { open: true });
    },
  });
  canvas.addEventListener('keydown', e => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { select((pick + (e.key === 'ArrowUp' ? 1 : K - 1)) % K); e.preventDefault(); } });
  addEventListener('motionchange', () => stage.dirty());
  stage.dirty();
  const api = {
    stage,
    pick: (k, open) => select(k, { open }),
    rebuild: () => new Promise(res => { grow.snap(0); grow.set(1); go(); setTimeout(res, reduced() ? 50 : 1100); }),
  };
  return api;
}

/* ---------- breathing orb: press and hold to breathe in, let go to breathe out ---------- */
export function orbHero(canvas, { color, inner, rim, onPhase } = {}) {
  let mesh, mi;
  const sc = new Spring(0.78, { k: 14, c: 6 });
  const st = { yaw: 20, pitch: 10 };
  const stage = makeStage(canvas, (t, aspect) => {
    const cam = orbitCam({ yaw: st.yaw, pitch: st.pitch, dist: 4.2, aspect, fov: 30 });
    const s = sc.v, wob = reduced() ? 0 : Math.sin(t / 900) * 0.012;
    return { cam, items: [
      { mesh: mi, model: M.S(s * 0.62 + wob), color: inner, gloss: 0.2, emit: 0.25 },
      { mesh, model: M.chain(M.RY(t / 4000), M.S(s + wob, s - wob, s + wob)), color, gloss: 0.95, alpha: 0.55 },
    ], shadows: [{ c: [0, -1.25, 0], r: s * 1.1, k: 0.1 }] };
  }, { rim, amb: 0.3 });
  if (!stage) return null;
  mesh = stage.mesh(sphere(1, 56, 36)); mi = stage.mesh(sphere(1, 36, 24));
  const go = animate(dt => { const m = sc.step(dt); stage.dirty(); return m || !reduced(); });
  canvas.addEventListener('pointerdown', () => { sc.set(1.08); onPhase?.('in'); go(); });
  const out = () => { sc.set(0.78); onPhase?.('out'); go(); };
  canvas.addEventListener('pointerup', out); canvas.addEventListener('pointercancel', out);
  canvas.style.touchAction = 'none';
  const keep = () => { if (!reduced()) stage.run(1e9); else stage.dirty(); };
  addEventListener('motionchange', keep); keep(); go();
  return { stage };
}

/* ---------- candy blobs: three jelly shapes for three scores; tap one and it wobbles ---------- */
export function blobHero(canvas, { colors, rim, values = [75, 64, 72], onTap } = {}) {
  let ms, mt, mb;
  const pos = [[-1.15, 0.15, 0], [0, -0.1, 0.2], [1.15, 0.2, 0]];
  const sp = values.map(() => new Spring(1, { k: 260, c: 7 }));
  const st = { yaw: 0, pitch: 6 };
  const stage = makeStage(canvas, (t, aspect) => {
    const cam = orbitCam({ yaw: st.yaw * 0.3, pitch: st.pitch, dist: 5, aspect, fov: 30 });
    const bob = i => reduced() ? 0 : Math.sin(t / 700 + i * 2) * 0.06;
    const items = [];
    pos.forEach((p, i) => {
      const s = sp[i].v, base = M.T(p[0], p[1] + bob(i), p[2]), squash = M.S(0.55 * (2 - s), 0.55 * s, 0.55 * (2 - s));
      const shape = [ms, mt, mb][i], rot = M.chain(M.RX(0.5), M.RY(t / 2200 + i));
      items.push({ mesh: shape, model: M.chain(base, squash, i === 1 ? rot : M.RY(t / 3000 + i)), color: colors[i], gloss: 0.9, emit: 0.08 });
    });
    return { cam, items, shadows: pos.map(p => ({ c: [p[0], -0.75, p[2]], r: 0.55, k: 0.25 })) };
  }, { rim, amb: 0.32 });
  if (!stage) return null;
  ms = stage.mesh(sphere(1, 40, 28)); mt = stage.mesh(torus(0.75, 0.32, 0, 1, 64, 24)); mb = stage.mesh(box(1.6, 1.6, 1.6, 0.35));
  const go = animate(dt => { const m = sp.map(s => s.step(dt)).some(Boolean); stage.dirty(); return m || !reduced(); });
  orbit(canvas, { onRotate: s => { st.yaw = s.yaw; st.pitch = Math.max(-10, Math.min(25, s.pitch)); stage.dirty(); }, onTap: e => {
    const r = canvas.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, i = x < 0.37 ? 0 : x > 0.63 ? 2 : 1;
    sp[i].v = reduced() ? 1 : 0.55; sp[i].vel = 0; sp[i].set(1); onTap?.(i); go();
  } });
  const keep = () => { if (!reduced()) stage.run(1e9); else stage.dirty(); go(); };
  addEventListener('motionchange', keep); keep();
  return { stage };
}

/* ---------- the week in 3D: seven pillars; scrub time (the 4th dimension) and they grow day by day ---------- */
export function weekHero(canvas, { days, color, today, line, rim, onDay, colors = null, gap = 0.82, dist = 11.5, yaw = -20 } = {}) {
  const n = days.length;
  let mb, mg;
  const h = days.map(() => new Spring(0.02, { k: 120, c: 13 }));
  const st = { yaw, pitch: 24 };
  let upto = days.length - 1, sel = -1, lastVP = null;
  const stage = makeStage(canvas, (t, aspect) => {
    const cam = orbitCam({ yaw: st.yaw, pitch: st.pitch, dist, aspect, fov: 30, target: [0, 0.6, 0] }); lastVP = cam.vp;
    const items = [{ mesh: mg, model: M.chain(M.T(0, -0.06, 0), M.S(n * gap + 0.5, 0.08, 1.6)), color: line, gloss: 0.1 }];
    days.forEach((d, i) => {
      const x = (i - (n - 1) / 2) * gap, v = Math.max(0.04, h[i].v);
      items.push({ mesh: mb, model: M.chain(M.T(x, v * 1.6 / 2, 0), M.S(0.56, v * 1.6, 0.56)), color: i === sel ? today : (colors?.[i] || color), gloss: 0.6, emit: i === sel ? 0.15 : 0 });
    });
    return { cam, items, shadows: [] };
  }, { rim });
  if (!stage) return null;
  mb = stage.mesh(box(1, 1, 1, 0.3)); mg = stage.mesh(box(1, 1, 1, 0.2));
  const go = animate(dt => { const m = h.map(s => s.step(dt)).some(Boolean); stage.dirty(); return m; });
  const api = {
    stage,
    /** Show the week up to day i (time scrub). */
    upto(i) { upto = i; days.forEach((d, k) => h[k].set(k <= i ? d / 100 : 0.02)); go(); },
    select(i) { sel = i; stage.dirty(); onDay?.(i); },
  };
  orbit(canvas, { yaw, pitch: st.pitch, minPitch: 5, maxPitch: 60, onRotate: s => { st.yaw = s.yaw; st.pitch = s.pitch; stage.dirty(); }, onTap: e => {
    const r = canvas.getBoundingClientRect(); if (e.clientX == null) return api.select((sel + 1) % n);
    // nearest column on screen (by its projected centre), so taps land right from any angle
    let i = 0, bd = Infinity; days.forEach((d, k) => { const p = [(k - (n - 1) / 2) * gap, Math.max(0.04, h[k].v) * 0.8, 0], v = lastVP;
      const q = v[3] * p[0] + v[7] * p[1] + v[11] * p[2] + v[15], x = ((v[0] * p[0] + v[4] * p[1] + v[8] * p[2] + v[12]) / q * 0.5 + 0.5) * r.width; const dd = Math.abs(x - (e.clientX - r.left)); if (dd < bd) { bd = dd; i = k; } });
    api.select(i);
  } });
  api.upto(upto);
  return api;
}

export const rgb = hex;
