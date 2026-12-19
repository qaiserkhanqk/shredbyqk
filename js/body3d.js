// Apple 3D body pose → the app's joints and angles (research doc RESEARCH-3D-BIOMECH-2026-12-10, "Tier A").
//
// The native plugin (ios/App/App/Body3DPlugin.swift, iOS 17+) runs Apple Vision's 3D body pose on every frame of a
// clip, using the LiDAR depth when the clip was recorded in the app, and returns 17 joints per frame in metres,
// relative to the camera, plus the phone's gravity reading from the recording. This file turns that into steady
// angles:
//  1. gaps of a few frames are filled; longer gaps stay empty (no angle there);
//  2. a gravity-aligned body frame: Y = up (from the gravity sensor when the clip was recorded here, otherwise from the
//     body standing tall), X = the athlete's left, Z = forward. Camera tilt is removed this way;
//  3. smoothing over time: a One-Euro filter run forwards and backwards (no lag for a recorded clip);
//  4. bone lengths fixed per person (median over the clip), so a joint can't stretch or shrink between frames;
//  5. joint limits: angles outside what a body can do are clamped and count against that angle's confidence;
//  6. knee bend, hip bend, trunk lean, and the front-view knee angle (an ESTIMATE, always lower confidence from one
//     camera), each with a confidence 0–1 and a plain word for it.
// Nothing here makes the numbers "accurate": Apple's 3D pose has no published independent test. Pure maths, unit
// tested on synthetic skeletons (tests/body3d.test.mjs).
import { measure, METRICS } from './lab3d.js';

export const ENGINE = { apple: 'Apple 3D pose', camera2d: '2D camera' };

/** Apple's 17 joints (VNHumanBodyPose3DObservation.JointName), by the names the plugin sends. */
export const APPLE_JOINTS = ['root', 'spine', 'centerShoulder', 'centerHead', 'topHead', 'leftShoulder', 'leftElbow', 'leftWrist',
  'rightShoulder', 'rightElbow', 'rightWrist', 'leftHip', 'leftKnee', 'leftAnkle', 'rightHip', 'rightKnee', 'rightAnkle'];
/** The skeleton as a tree from the root (parent, child). */
export const BONES = [['root', 'leftHip'], ['root', 'rightHip'], ['leftHip', 'leftKnee'], ['leftKnee', 'leftAnkle'], ['rightHip', 'rightKnee'],
  ['rightKnee', 'rightAnkle'], ['root', 'spine'], ['spine', 'centerShoulder'], ['centerShoulder', 'centerHead'], ['centerHead', 'topHead'],
  ['centerShoulder', 'leftShoulder'], ['leftShoulder', 'leftElbow'], ['leftElbow', 'leftWrist'], ['centerShoulder', 'rightShoulder'],
  ['rightShoulder', 'rightElbow'], ['rightElbow', 'rightWrist']];
/** Apple joint → the app's landmark slots (MediaPipe's 33). Hands and feet take the wrist and ankle; the face, the head. */
export const TO_APP = {
  leftShoulder: [11], rightShoulder: [12], leftElbow: [13], rightElbow: [14], leftWrist: [15, 17, 19, 21], rightWrist: [16, 18, 20, 22],
  leftHip: [23], rightHip: [24], leftKnee: [25], rightKnee: [26], leftAnkle: [27, 29, 31], rightAnkle: [28, 30, 32],
  centerHead: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
};
/** Joint limits (degrees, the app's angle conventions: flexion 0 = straight). */
export const JOINT_LIMITS = { kneeL: [0, 165], kneeR: [0, 165], hipL: [-30, 150], hipR: [-30, 150], trunkLean: [-45, 95],
  elbowL: [0, 160], elbowR: [0, 160], valgusL: [-30, 30], valgusR: [-30, 30] };
/** Angles reported from one phone. Rotations (pelvis, shoulders, separation) and side-bend are left out on purpose. */
export const SINGLE_CAMERA_KEYS = ['kneeL', 'kneeR', 'hipL', 'hipR', 'trunkLean', 'valgusL', 'valgusR', 'elbowL', 'elbowR'];
const SAGITTAL = new Set(['kneeL', 'kneeR', 'hipL', 'hipR', 'trunkLean', 'elbowL', 'elbowR']);
const FRONTAL = new Set(['valgusL', 'valgusR']);
/** Which joints each angle needs (for coverage). */
const NEEDS = {
  kneeL: ['leftHip', 'leftKnee', 'leftAnkle'], kneeR: ['rightHip', 'rightKnee', 'rightAnkle'],
  hipL: ['leftShoulder', 'rightShoulder', 'leftHip', 'leftKnee'], hipR: ['leftShoulder', 'rightShoulder', 'rightHip', 'rightKnee'],
  trunkLean: ['leftShoulder', 'rightShoulder', 'leftHip', 'rightHip'],
  valgusL: ['leftHip', 'leftKnee', 'leftAnkle'], valgusR: ['rightHip', 'rightKnee', 'rightAnkle'],
  elbowL: ['leftShoulder', 'leftElbow', 'leftWrist'], elbowR: ['rightShoulder', 'rightElbow', 'rightWrist'],
};

/* ---------- small vector maths on [x, y, z] ---------- */
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = a => Math.hypot(a[0], a[1], a[2]);
const unit = a => { const n = norm(a); return n > 1e-9 ? mul(a, 1 / n) : null; };
const mid = (a, b) => mul(add(a, b), 0.5);
const deg = r => (r * 180) / Math.PI;
const median = arr => { const s = arr.filter(Number.isFinite).sort((x, y) => x - y); return s.length ? s[s.length >> 1] : NaN; };
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const isVec = p => Array.isArray(p) && p.length >= 3 && p.slice(0, 3).every(Number.isFinite);
const angleAt = (a, b, c) => { const u = sub(a, b), w = sub(c, b), m = norm(u) * norm(w); return m ? deg(Math.acos(clamp(dot(u, w) / m, -1, 1))) : NaN; };

/* ---------- 1. Input and gaps ---------- */
/** Clean the plugin's frames: [{ t, c, j: { name: [x,y,z] } }] → [{ t, c, J: { name: [x,y,z] | null } }], by time. */
export function normalise(raw) {
  const frames = (raw?.frames || []).filter(f => f && Number.isFinite(f.t)).map(f => {
    const J = {};
    for (const n of APPLE_JOINTS) { const p = f.j?.[n]; J[n] = isVec(p) ? [+p[0], +p[1], +p[2]] : null; }
    return { t: +f.t, c: Number.isFinite(f.c) ? clamp(f.c, 0, 1) : null, J };
  });
  return frames.sort((a, b) => a.t - b.t);
}

/**
 * Fill short gaps (up to maxGap frames) in each joint by straight-line interpolation in time. Longer gaps, and gaps
 * at the start or end, stay empty. Returns { frames, present: { joint: fraction of frames seen, not filled } }.
 */
export function fillGaps(frames, { maxGap = 6 } = {}) {
  const out = frames.map(f => ({ ...f, J: { ...f.J } })), present = {};
  for (const n of APPLE_JOINTS) {
    let seen = 0, last = -1;
    for (let i = 0; i < out.length; i++) {
      if (!out[i].J[n]) continue;
      seen++;
      const gap = i - last - 1;
      if (last >= 0 && gap > 0 && gap <= maxGap) {
        const a = out[last], b = out[i];
        for (let k = last + 1; k < i; k++) { const s = (out[k].t - a.t) / ((b.t - a.t) || 1); out[k].J[n] = add(a.J[n], mul(sub(b.J[n], a.J[n]), s)); }
      }
      last = i;
    }
    present[n] = out.length ? seen / out.length : 0;
  }
  return { frames: out, present };
}

/* ---------- 2. Which way is up ---------- */
/**
 * Up from the body itself: the ankles-to-shoulders line in frames where both knees are nearly straight (standing).
 * null when the person never stands tall in the clip.
 */
export function skeletonUp(frames) {
  let acc = [0, 0, 0], n = 0;
  for (const f of frames) {
    const J = f.J; if (!['leftHip', 'leftKnee', 'leftAnkle', 'rightHip', 'rightKnee', 'rightAnkle', 'centerShoulder'].every(k => J[k])) continue;
    const kl = 180 - angleAt(J.leftHip, J.leftKnee, J.leftAnkle), kr = 180 - angleAt(J.rightHip, J.rightKnee, J.rightAnkle);
    if (!(kl < 20 && kr < 20)) continue;
    const u = unit(sub(J.centerShoulder, mid(J.leftAnkle, J.rightAnkle))); if (!u) continue;
    acc = add(acc, u); n++;
  }
  return n >= 3 ? unit(acc) : null;
}

/**
 * Choose "up". The gravity sensor (phone frame, in g, pointing down) is best, but the camera frame Apple's joints are
 * given in might use the other common convention (y down, z forward), so the gravity reading is checked against the
 * body: the version that agrees with the standing body is used. With no gravity reading, the standing body gives up;
 * failing that, the camera's own y axis (assumes the phone was upright).
 * Returns { up, source: 'gravity' | 'gravity-flipped' | 'body' | 'camera' }.
 */
export function chooseUp(gravity, bodyUp) {
  const g = isVec(gravity) ? unit(gravity) : null;
  if (g) {
    const cands = [{ up: mul(g, -1), source: 'gravity' }, { up: [-g[0], g[1], g[2]], source: 'gravity-flipped' }]; // (x, -y, -z) camera convention
    if (!bodyUp) return cands[0];
    const best = cands.map(c => ({ ...c, d: dot(c.up, bodyUp) })).sort((a, b) => b.d - a.d)[0];
    if (best.d > 0.8) return { up: best.up, source: best.source };
    return { up: bodyUp, source: 'body' };
  }
  if (bodyUp) return { up: bodyUp, source: 'body' };
  return { up: [0, 1, 0], source: 'camera' };
}

/**
 * The body frame: Y = up, X = the athlete's left (hips' left–right line, median over the clip, made level), Z = X × Y
 * = forward. Returns { R: rows [X, Y, Z] (camera → body), origin (camera coords: between the ankles, first frame,
 * on the floor) }.
 */
export function bodyFrame(frames, up) {
  const lefts = frames.filter(f => f.J.leftHip && f.J.rightHip).map(f => sub(f.J.leftHip, f.J.rightHip));
  const raw = [median(lefts.map(v => v[0])), median(lefts.map(v => v[1])), median(lefts.map(v => v[2]))];
  let X = unit(sub(raw, mul(up, dot(raw, up))));
  if (!X) X = unit(cross(up, [0, 0, 1])) || [1, 0, 0];
  const Z = cross(X, up);
  const f0 = frames.find(f => f.J.leftAnkle && f.J.rightAnkle);
  let origin = f0 ? mid(f0.J.leftAnkle, f0.J.rightAnkle) : (frames.find(f => f.J.root)?.J.root || [0, 0, 0]);
  // Floor: the lowest ankle height in the clip, less a typical ankle-joint height (8 cm).
  const ys = frames.flatMap(f => ['leftAnkle', 'rightAnkle'].filter(k => f.J[k]).map(k => dot(sub(f.J[k], origin), up)));
  if (ys.length) origin = add(origin, mul(up, Math.min(...ys) - 0.08));
  return { R: [X, up, Z], origin };
}
const toBodyPt = (p, R, o) => { const d = sub(p, o); return [dot(d, R[0]), dot(d, R[1]), dot(d, R[2])]; };

/* ---------- 3. Smoothing ---------- */
/**
 * One-Euro filter (Casiez 2012) over a series with times. Steady values are smoothed hard; fast movement lets more
 * through, so a jump isn't flattened. values: numbers (NaN breaks are the caller's job).
 */
export function oneEuro(values, times, { minCutoff = 2.0, beta = 0.7, dCutoff = 1.0 } = {}) {
  const out = new Array(values.length);
  const alpha = (cut, dt) => { const tau = 1 / (2 * Math.PI * cut); return 1 / (1 + tau / dt); };
  let x = values[0], dx = 0; out[0] = x;
  for (let i = 1; i < values.length; i++) {
    const dt = Math.max(1e-4, Math.abs(times[i] - times[i - 1]) || 1 / 30);
    const rawDx = (values[i] - x) / dt, ad = alpha(dCutoff, dt);
    dx = ad * rawDx + (1 - ad) * dx;
    const a = alpha(minCutoff + beta * Math.abs(dx), dt);
    x = a * values[i] + (1 - a) * x; out[i] = x;
  }
  return out;
}
/** One-Euro forwards and backwards, averaged: no time lag for a recorded clip. */
export function smoothZeroLag(values, times, opts) {
  if (values.length < 3) return values.slice();
  const f = oneEuro(values, times, opts);
  const b = oneEuro(values.slice().reverse(), times.slice().reverse(), opts).reverse();
  return f.map((v, i) => (v + b[i]) / 2);
}
/** Smooth every joint coordinate over its runs of present frames. */
export function smoothFrames(frames, opts) {
  const out = frames.map(f => ({ ...f, J: { ...f.J } }));
  for (const n of APPLE_JOINTS) {
    let i = 0;
    while (i < out.length) {
      if (!out[i].J[n]) { i++; continue; }
      let j = i; while (j < out.length && out[j].J[n]) j++;
      const run = out.slice(i, j), ts = run.map(f => f.t);
      const axes = [0, 1, 2].map(a => smoothZeroLag(run.map(f => f.J[n][a]), ts, opts));
      run.forEach((f, k) => { f.J[n] = [axes[0][k], axes[1][k], axes[2][k]]; });
      i = j;
    }
  }
  return out;
}

/* ---------- 4. Bone lengths ---------- */
/**
 * Fix each bone to this person's median length over the clip: walk the skeleton from the root, keep each bone's
 * direction, set its length. Joint angles keep their values; only stretching and shrinking is removed.
 * Returns { frames, lengths: { 'parent>child': metres }, glitches: { child: frames where the raw length was more than
 * 30% off the median } }.
 */
export function fixBones(frames) {
  const lengths = {}, glitches = {};
  for (const [a, b] of BONES) {
    const ls = frames.filter(f => f.J[a] && f.J[b]).map(f => norm(sub(f.J[b], f.J[a])));
    const m = median(ls); lengths[`${a}>${b}`] = m;
    glitches[b] = Number.isFinite(m) ? ls.filter(l => Math.abs(l - m) > 0.3 * m).length : 0;
  }
  const out = frames.map(f => {
    const J = { ...f.J };
    for (const [a, b] of BONES) { // BONES is in tree order: a parent is always fixed before its children
      if (!f.J[a] || !f.J[b] || !J[a]) continue;
      const d = unit(sub(f.J[b], f.J[a])), L = lengths[`${a}>${b}`];
      if (d && Number.isFinite(L)) J[b] = add(J[a], mul(d, L));
    }
    return { ...f, J };
  });
  return { frames: out, lengths, glitches };
}

/* ---------- 5. The app's landmarks ---------- */
/** Apple joints (body frame) → the app's 33 landmarks { x, y, z, v } (v 0 where Apple has no such joint). */
export function toLandmarks(J) {
  const P = Array.from({ length: 33 }, () => ({ x: 0, y: 0, z: 0, v: 0 }));
  for (const [name, slots] of Object.entries(TO_APP)) {
    const p = J[name]; if (!p) continue;
    slots.forEach((i, k) => { P[i] = { x: p[0], y: p[1], z: p[2], v: k === 0 && name !== 'centerHead' ? 1 : 0.5 }; });
  }
  return P;
}

const level = c => (c >= 0.75 ? 'higher' : c >= 0.5 ? 'medium' : 'lower');
export const CONFIDENCE_WORDS = { higher: 'higher confidence', medium: 'medium confidence', lower: 'lower confidence' };

/**
 * The whole pipeline. raw: the plugin's result. opts: { heightM (rescales when Apple had no depth), maxGap, smooth
 * (One-Euro options) }. Returns { ok, reason, engine, frames: [{ t, P, A }], angles: { key: { name, min, max, range,
 * confidence, level, estimate, clamped } }, rec (for lab3d.report), series (clamped measurements per frame), info }.
 */
export function process(raw, opts = {}) {
  const { heightM = null, maxGap = 6, smooth = {} } = opts;
  const input = normalise(raw);
  const core = ['leftHip', 'rightHip', 'leftKnee', 'rightKnee', 'leftAnkle', 'rightAnkle', 'centerShoulder'];
  const usable = input.filter(f => core.every(k => f.J[k])).length;
  if (input.length < 10 || usable < 10) return { ok: false, reason: 'Not enough of the body was found in the video. The whole body should be in view the whole time.', engine: ENGINE.apple };

  const filled = fillGaps(input, { maxGap });
  const bodyUp = skeletonUp(filled.frames);
  const upPick = chooseUp(raw.gravity, bodyUp);
  const frame = bodyFrame(filled.frames, upPick.up);
  const bodyRaw = filled.frames.map(f => ({ ...f, J: Object.fromEntries(APPLE_JOINTS.map(n => [n, f.J[n] ? toBodyPt(f.J[n], frame.R, frame.origin) : null])) }));

  // Where the camera stood relative to the body: 0° = facing the front (or back), 90° = side-on.
  const camDirs = filled.frames.filter(f => f.J.root).map(f => { const d = [dot(f.J.root, frame.R[0]), 0, dot(f.J.root, frame.R[2])]; return unit(d); }).filter(Boolean);
  const viewDeg = camDirs.length ? median(camDirs.map(d => deg(Math.acos(clamp(Math.abs(d[2]), 0, 1))))) : NaN;

  const smoothed = smoothFrames(bodyRaw, smooth);
  const bones = fixBones(smoothed);
  let fr = bones.frames;
  // Scale: without depth Apple assumes a reference body height; the athlete's height (when known) fixes that.
  let scale = 1;
  if (!raw.heightMeasured && heightM > 1 && heightM < 2.5) {
    const heads = fr.filter(f => f.J.topHead).map(f => f.J.topHead[1]).sort((a, b) => b - a);
    const tall = median(heads.slice(0, Math.max(1, Math.floor(heads.length * 0.2)))); // the tallest 20%: standing
    if (tall > 0.5) { scale = heightM / (tall + 0.02); fr = fr.map(f => ({ ...f, J: Object.fromEntries(APPLE_JOINTS.map(n => [n, f.J[n] ? mul(f.J[n], scale) : null])) })); }
  }

  const P = fr.map(f => toLandmarks(f.J));
  const has = (f, keys) => keys.every(k => f.J[k]);
  const rawM = bodyRaw.map(f => measure(toLandmarks(f.J)));
  const clampedCount = Object.fromEntries(SINGLE_CAMERA_KEYS.map(k => [k, 0]));
  const series = fr.map((f, i) => {
    const m = measure(P[i]);
    for (const k of SINGLE_CAMERA_KEYS) {
      if (!has(f, NEEDS[k])) { m[k] = NaN; continue; }
      const [lo, hi] = JOINT_LIMITS[k];
      if (Number.isFinite(m[k]) && (m[k] < lo || m[k] > hi)) { m[k] = clamp(m[k], lo, hi); clampedCount[k]++; }
    }
    // Rotations and side-bend are not reported from one phone.
    m.pelvisRot = m.shoulderRot = m.separation = m.sideBend = NaN;
    return m;
  });

  const n = fr.length, confs = input.map(f => f.c).filter(Number.isFinite);
  const obsConf = confs.length ? confs.reduce((a, b) => a + b, 0) / confs.length : 0.7;
  const depthFrac = raw.depthFrames > 0 && n ? Math.min(1, raw.depthFrames / n) : 0;
  const gravityKnown = upPick.source === 'gravity' || upPick.source === 'gravity-flipped';
  const view = Number.isFinite(viewDeg) ? viewDeg : 45, side = Math.sin((view * Math.PI) / 180), front = Math.cos((view * Math.PI) / 180);
  const angles = {};
  for (const k of SINGLE_CAMERA_KEYS) {
    const vals = series.map(m => m[k]).filter(Number.isFinite);
    if (!vals.length) { angles[k] = { name: METRICS[k], min: NaN, max: NaN, range: NaN, confidence: 0, level: 'lower', estimate: FRONTAL.has(k), clamped: 0, note: 'Not enough of these joints in view.' }; continue; }
    const coverage = Math.min(...NEEDS[k].map(j => filled.present[j] ?? 0)) * (vals.length / n);
    const diffs = series.map((m, i) => m[k] - rawM[i][k]).filter(Number.isFinite);
    const jitter = diffs.length ? Math.sqrt(diffs.reduce((a, b) => a + b * b, 0) / diffs.length) : 0;
    const glitch = Math.max(...NEEDS[k].map(j => bones.glitches[j] || 0)) / n;
    let c = (0.55 + 0.45 * obsConf) * coverage * (0.85 + 0.15 * depthFrac) * clamp(1 - jitter / 15, 0.3, 1) * (1 - Math.min(0.6, clampedCount[k] / n + glitch));
    if (SAGITTAL.has(k)) c *= 0.6 + 0.4 * side; // bending is seen best side-on
    if (k === 'trunkLean' && !gravityKnown) c *= 0.85; // lean needs a true vertical
    if (FRONTAL.has(k)) c = Math.min(0.45, c * (0.6 + 0.4 * front)); // one camera: always an estimate
    c = +clamp(c, 0, 1).toFixed(2);
    angles[k] = { name: METRICS[k], min: Math.min(...vals), max: Math.max(...vals), range: Math.max(...vals) - Math.min(...vals),
      confidence: c, level: FRONTAL.has(k) ? 'lower' : level(c), estimate: FRONTAL.has(k), clamped: clampedCount[k] };
  }

  const dts = []; for (let i = 1; i < n; i++) dts.push(fr[i].t - fr[i - 1].t);
  const hz = Math.max(1, Math.round(1 / (median(dts) || 1 / 30)));
  const t0 = fr[0].t;
  const frames = fr.map((f, i) => ({ t: f.t - t0, P: P[i], A: series[i] }));
  return {
    ok: true, engine: ENGINE.apple, frames, angles, series,
    rec: { frames: frames.map(f => ({ t: f.t, P: f.P })), info: { hz, duration: n ? fr[n - 1].t - t0 : 0, cameras: ['apple3d'], engine: ENGINE.apple } },
    info: { hz, frames: n, up: upPick.source, gravityKnown, depth: depthFrac > 0, depthFraction: +depthFrac.toFixed(2), lidar: !!raw.lidar,
      tiltDeg: Number.isFinite(raw.tiltDeg) ? raw.tiltDeg : null, viewDeg: Number.isFinite(viewDeg) ? Math.round(viewDeg) : null,
      bones: bones.lengths, scale: +scale.toFixed(3), observationConfidence: +obsConf.toFixed(2),
      heightMeasured: !!raw.heightMeasured, bodyHeight: Number.isFinite(raw.bodyHeight) ? raw.bodyHeight : null },
  };
}

/** One line for the result card: which engine, and what it used. */
export function engineLine(out) {
  if (!out?.ok) return `Engine: ${ENGINE.camera2d}`;
  const bits = [out.info.depth ? 'with LiDAR depth' : 'without depth', out.info.gravityKnown ? 'camera tilt from the phone\'s motion sensor' : 'vertical taken from the body standing tall'];
  if (Number.isFinite(out.info.viewDeg)) bits.push(out.info.viewDeg >= 60 ? 'filmed side-on' : out.info.viewDeg <= 30 ? 'filmed front-on' : `filmed at about ${out.info.viewDeg}° to the side`);
  return `Engine: ${ENGINE.apple} (${bits.join(', ')}). One camera: rotations are not shown and the front-view knee angle is a rough estimate.`;
}

/* ---------- Native bridge (iPhone app only) ---------- */
export const nativeBody3D = () => (globalThis.Capacitor?.isNativePlatform?.() && globalThis.Capacitor.Plugins?.Body3D) || null;
/** { available, lidar, reason }. On the web or older iPhones: available false. */
export async function body3dAvailable() {
  const P = nativeBody3D(); if (!P) return { available: false, lidar: false, reason: 'web' };
  try { const r = await P.isAvailable(); return { available: !!r?.available, lidar: !!r?.lidar, reason: r?.reason || '' }; } catch { return { available: false, lidar: false, reason: 'error' }; }
}
/** Largest file sent to the native side (it goes over in pieces). Bigger files use the 2D camera path. */
export const MAX_NATIVE_BYTES = 250 * 1024 * 1024;
const CHUNK = 3 * 1024 * 1024;
const b64 = blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = () => no(r.error); r.readAsDataURL(blob); });
/** Copy a picked video file to the native side in pieces; resolves the clip id. */
export async function sendFile(file, onProgress = () => {}) {
  const P = nativeBody3D(); if (!P) throw new Error('Apple 3D pose needs the iPhone app.');
  if (file.size > MAX_NATIVE_BYTES) throw new Error('This video is too large for Apple 3D pose.');
  const ext = (String(file.name || '').split('.').pop() || 'mov').toLowerCase().replace(/[^a-z0-9]/g, '') || 'mov';
  const { id } = await P.beginFile({ ext });
  for (let at = 0; at < file.size; at += CHUNK) { await P.appendFile({ id, data: await b64(file.slice(at, at + CHUNK)) }); onProgress(Math.min(1, (at + CHUNK) / file.size)); }
  return id;
}
/** Run Apple 3D pose on a clip (from sendFile or record). Resolves the plugin's raw result. */
export async function analyseClip(id, { maxFrames = 600, onProgress = () => {}, keep = false } = {}) {
  const P = nativeBody3D(); if (!P) throw new Error('Apple 3D pose needs the iPhone app.');
  let h = null;
  try { h = await P.addListener?.('progress', e => onProgress(e)); } catch {}
  try { return await P.analyse({ id, maxFrames, keep }); } finally { try { await h?.remove?.(); } catch {} }
}
/**
 * A clip recorded in the app (kept with analyse({ keep: true })) read back as a File, in pieces, so the person can
 * send it for the server 3D analysis they switched on. Call discardClip(id) afterwards; the file is deleted then.
 */
export async function readClip(id, { maxBytes = 80 * 1024 * 1024 } = {}) {
  const P = nativeBody3D(); if (!P) throw new Error('Apple 3D pose needs the iPhone app.');
  const parts = [];
  let at = 0, size = Infinity;
  while (at < size) {
    const r = await P.readFile({ id, offset: at, length: CHUNK });
    size = r.size; if (size > maxBytes) throw new Error('The recorded video is too large to send.');
    const bin = atob(r.data || ''); if (!bin.length) break;
    const u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    parts.push(u8); at += u8.length;
  }
  return new File(parts, 'recorded.mov', { type: 'video/quicktime' });
}
export async function discardClip(id) { try { await nativeBody3D()?.discard({ id }); } catch {} }
