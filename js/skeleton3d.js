// Anatomical 3D skeleton for the movement replay (QK movement brief, 15 Dec 2026, "Premium anatomical viewer").
//
// Bones: BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International
// (models/skeleton/, built by tools/build-skeleton.mjs; changes listed in models/skeleton/MODIFICATIONS.md).
//
// How it moves: the 237 bones are grouped into 17 rigid segments (pelvis, lumbar spine, rib cage with shoulder girdle,
// neck, skull, and upper arm / forearm / hand / thigh / shin / foot on each side). Each segment keeps the real shape
// and length of its bones; only the joints rotate, so the pose model's points decide the DIRECTION of each segment and
// never its size. It is display only, exactly like js/anatomy-rig.js: nothing here feeds measurement, scoring,
// progression or clinical rules. A segment whose points were not seen holds its last pose and is drawn dimmed.
//
// Pure parts (parseGLB, solvePose) are tested in tests/skeleton3d.test.mjs; the WebGL2 renderer needs a browser.
import { REQUIRED_GROUPS } from './anatomy-rig.js';

import { organColour, organOf, MUSCLE_ALPHA_WITH_ORGANS } from './organs3d.js';
export const SKELETON_URL = 'models/skeleton/skeleton.glb';
export const MANIFEST_URL = 'models/skeleton/manifest.json';
export const ATTRIBUTION = 'BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International';
export const VIS_MIN = 0.5; // [J] same gate as move-contract VIS_OK
// 17 Dec 2026 (QK master brief rev 3): graphite studio, warm ivory bone, neutral pearl for an explicit highlight. No lime in
// the body viewport (the brand accent stays on the controls outside it).
export const COLORS = Object.freeze({ bg: [0.071, 0.078, 0.09], bone: [0.90, 0.85, 0.745], pearl: [0.70, 0.74, 0.80] });

/** The asset descriptor checked by js/anatomy-rig.js checkAsset (rig bone names each segment covers). */
export const SEGMENT_RIG = Object.freeze({
  head: ['skull'], neck: ['cervicalSpine'], torso: ['thoracicSpine', 'ribcage', 'clavicleL', 'clavicleR', 'scapulaL', 'scapulaR'],
  lumbar: ['lumbarSpine'], pelvis: ['pelvis'], humerusL: ['humerusL'], humerusR: ['humerusR'], forearmL: ['forearmL'], forearmR: ['forearmR'],
  handL: ['handL'], handR: ['handR'], femurL: ['femurL'], femurR: ['femurR'], shankL: ['tibiaL'], shankR: ['tibiaR'], footL: ['footL'], footR: ['footR'],
});
export function assetDescriptor(manifest) {
  return { name: manifest.name, source: manifest.source, license: manifest.license, attribution: manifest.attribution, modifications: manifest.modifications,
    file: manifest.file, commercialUse: manifest.commercialUse, redistributable: manifest.redistributable, illustrative: true,
    bones: manifest.segments.flatMap(s => SEGMENT_RIG[s.name] || []) };
}
export { REQUIRED_GROUPS };

/* ---------------- GLB ---------------- */

/** GLB → { segments: { name: { pos: Float32Array, nrm: Float32Array, idx: Uint16Array|Uint32Array } }, copyright }. */
export function parseGLB(buf) {
  const dv = new DataView(buf);
  if (dv.getUint32(0, true) !== 0x46546c67 || dv.getUint32(4, true) !== 2) throw new Error('Not a glTF 2.0 binary.');
  const jsonLen = dv.getUint32(12, true);
  const json = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, jsonLen)));
  const binStart = 20 + jsonLen + 8;
  const typed = { 5126: Float32Array, 5123: Uint16Array, 5125: Uint32Array };
  const size = { SCALAR: 1, VEC2: 2, VEC3: 3 };
  const read = i => { const a = json.accessors[i], v = json.bufferViews[a.bufferView]; return new typed[a.componentType](buf, binStart + (v.byteOffset || 0) + (a.byteOffset || 0), a.count * size[a.type]); };
  const segments = {};
  for (const n of json.nodes) {
    const p = json.meshes[n.mesh].primitives[0];
    segments[n.name] = { pos: read(p.attributes.POSITION), nrm: read(p.attributes.NORMAL), idx: read(p.indices) };
    // muscles (tools/build-muscles.mjs): two segment slots and a blend weight per vertex, slot names in extras.segs
    if (p.attributes._SEGS != null) Object.assign(segments[n.name], { slots: read(p.attributes._SEGS), wt: read(p.attributes._WEIGHT), segs: n.extras?.segs || [] });
  }
  return { segments, copyright: json.asset?.copyright || '' };
}

/* ---------------- Small maths (3-vectors, 3×3 column-major as [x, y, z] columns) ---------------- */

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const scl = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = a => Math.hypot(a[0], a[1], a[2]);
const nrm = a => { const l = len(a); return l > 1e-9 ? scl(a, 1 / l) : null; };
const midp = (a, b) => scl(add(a, b), 0.5);
export const M3 = {
  I: () => [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
  mulV: (m, v) => add(add(scl(m[0], v[0]), scl(m[1], v[1])), scl(m[2], v[2])),
  mul: (a, b) => b.map(col => M3.mulV(a, col)),
  T: m => [[m[0][0], m[1][0], m[2][0]], [m[0][1], m[1][1], m[2][1]], [m[0][2], m[1][2], m[2][2]]],
};
/** Orthonormal frame from a lateral axis (x) and an up hint (y). */
function frameXY(x, y) {
  const X = nrm(x); if (!X) return null;
  const Y = nrm(sub(y, scl(X, dot(X, y)))); if (!Y) return null;
  return [X, Y, crs(X, Y)];
}
/** Orthonormal frame from a lateral axis (x) and a forward hint (z). */
function frameXZ(x, z) {
  const X = nrm(x); if (!X) return null;
  const Z = nrm(sub(z, scl(X, dot(X, z)))); if (!Z) return null;
  return [X, crs(Z, X), Z];
}
/** Smallest rotation taking unit a to unit b (Rodrigues). */
function rotBetween(a, b) {
  const v = crs(a, b), c = dot(a, b), s = len(v);
  if (s < 1e-8) return c > 0 ? M3.I() : (() => { const ax = nrm(Math.abs(a[0]) < 0.9 ? crs(a, [1, 0, 0]) : crs(a, [0, 1, 0])); return rotAxis(ax, Math.PI); })();
  return rotAxis(scl(v, 1 / s), Math.atan2(s, c));
}
function rotAxis(k, t) {
  const c = Math.cos(t), s = Math.sin(t), C = 1 - c, [x, y, z] = k;
  return [[c + x * x * C, y * x * C + z * s, z * x * C - y * s], [x * y * C - z * s, c + y * y * C, z * y * C + x * s], [x * z * C + y * s, y * z * C - x * s, c + z * z * C]];
}
const toQ = m => { // column-major 3×3 → quaternion [x, y, z, w]
  const [a, b, c] = m, t = a[0] + b[1] + c[2];
  if (t > 0) { const s = Math.sqrt(t + 1) * 2; return [(b[2] - c[1]) / s, (c[0] - a[2]) / s, (a[1] - b[0]) / s, s / 4]; }
  if (a[0] > b[1] && a[0] > c[2]) { const s = Math.sqrt(1 + a[0] - b[1] - c[2]) * 2; return [s / 4, (b[0] + a[1]) / s, (c[0] + a[2]) / s, (b[2] - c[1]) / s]; }
  if (b[1] > c[2]) { const s = Math.sqrt(1 + b[1] - a[0] - c[2]) * 2; return [(b[0] + a[1]) / s, s / 4, (c[1] + b[2]) / s, (c[0] - a[2]) / s]; }
  const s = Math.sqrt(1 + c[2] - a[0] - b[1]) * 2; return [(c[0] + a[2]) / s, (c[1] + b[2]) / s, s / 4, (a[1] - b[0]) / s];
};
const fromQ = ([x, y, z, w]) => [[1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w)], [2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w)], [2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y)]];
function slerpM(a, b, t) {
  const qa = toQ(a); let qb = toQ(b), d = qa.reduce((s, v, i) => s + v * qb[i], 0);
  if (d < 0) { qb = qb.map(v => -v); d = -d; }
  let q;
  if (d > 0.9995) q = qa.map((v, i) => v + (qb[i] - v) * t);
  else { const th = Math.acos(d), s = Math.sin(th); q = qa.map((v, i) => (v * Math.sin((1 - t) * th) + qb[i] * Math.sin(t * th)) / s); }
  const l = Math.hypot(...q); return fromQ(q.map(v => v / l));
}

/* ---------------- Pose points → viewer axes ---------------- */

/**
 * One frame's point i in viewer axes (+X body/image left-right, +Y up, +Z towards the camera) and whether it was seen.
 * Uses the pose model's 3D world points (frame.w, metres) when present, otherwise the 2D picture points (flat).
 */
export function pointOf(frame, i) {
  const p = frame?.px?.[i], vis = p ? (p.visibility ?? p.v ?? 1) : 0;
  if (typeof i === 'string') { // 'mid:a,b'
    const ids = i.slice(4).split(',').map(Number), ps = ids.map(k => pointOf(frame, k));
    if (ps.some(q => !q.at)) return { at: null, seen: false };
    return { at: scl(ps.reduce((s, q) => add(s, q.at), [0, 0, 0]), 1 / ps.length), seen: ps.every(q => q.seen) };
  }
  const w = frame?.w?.[i];
  if (w) return { at: [w[0], -w[1], -w[2]], seen: vis >= VIS_MIN };
  if (p && Number.isFinite(p.x)) return { at: [p.x / 400, -p.y / 400, -(p.z ?? 0) / 400], seen: vis >= VIS_MIN };
  return { at: null, seen: false };
}
export const has3D = frames => frames.some(f => Array.isArray(f.w));

/* ---------------- Solve one frame ---------------- */

/**
 * Rotations and world placement of every segment for one frame.
 * Returns { R: {seg: 3×3}, W: {seg: pivot position}, mats: {seg: Float32Array(16)}, estimated: Set, joints: {...} }.
 * prev: the previous result, so an unseen segment holds its pose instead of swinging.
 */
export function solvePose(manifest, frame, prev = null, { scale = null } = {}) {
  const J = manifest.joints, segs = manifest.segments, R = {}, estimated = new Set();
  const S = n => scale?.[SCALE_GROUP[n]] || 1; // display-only proportions (measureProportions), 1 = reference model
  const g = i => pointOf(frame, i);
  const restUp = sub(midp(J.shoulderL, J.shoulderR), midp(J.hipL, J.hipR));
  const rest = {
    pelvis: frameXY(sub(J.hipL, J.hipR), restUp),
    torso: frameXY(sub(J.shoulderL, J.shoulderR), restUp),
    head: frameXZ(sub(J.earL, J.earR), sub(J.nose, midp(J.earL, J.earR))),
  };
  const hl = g(23), hr = g(24), sl = g(11), sr = g(12), el = g(7), er = g(8), no = g(0);
  const up = hl.at && hr.at && sl.at && sr.at ? sub(midp(sl.at, sr.at), midp(hl.at, hr.at)) : null;
  const trunk = {
    pelvis: up && hl.seen && hr.seen && sl.seen && sr.seen ? frameXY(sub(hl.at, hr.at), up) : null,
    torso: up && hl.seen && hr.seen && sl.seen && sr.seen ? frameXY(sub(sl.at, sr.at), up) : null,
    head: el.at && er.at && no.at && el.seen && er.seen && no.seen ? frameXZ(sub(el.at, er.at), sub(no.at, midp(el.at, er.at))) : null,
  };
  for (const k of ['pelvis', 'torso', 'head']) if (trunk[k] && rest[k]) R[k] = M3.mul(trunk[k], M3.T(rest[k]));
  for (const s of segs) {
    if (s.drive === 'limb') continue;
    if (s.drive === 'blend') continue;
    if (!R[s.name]) { R[s.name] = prev?.R?.[s.name] || (s.name === 'head' ? R.torso : null) || R.pelvis || M3.I(); estimated.add(s.name); }
  }
  for (const s of segs) {
    if (s.drive === 'blend') { R[s.name] = slerpM(R[s.blend[0]], R[s.blend[1]], s.blend[2]); if (estimated.has(s.blend[0]) || estimated.has(s.blend[1])) estimated.add(s.name); }
    else if (s.drive === 'limb') {
      const Rp = R[s.parent], a = g(s.lm[0]), b = g(s.lm[1]);
      const restDir = nrm(sub(s.to, s.restFrom || s.pivot)), poseDir = a.at && b.at && a.seen && b.seen ? nrm(sub(b.at, a.at)) : null;
      if (poseDir && restDir) R[s.name] = M3.mul(rotBetween(nrm(M3.mulV(Rp, restDir)), poseDir), Rp);
      else { R[s.name] = prev?.R?.[s.name] || Rp; estimated.add(s.name); }
    }
  }
  return finishPose(manifest, R, estimated, S);
}

/** Forward kinematics from segment rotations: placement, ground contact, matrices and joint centres. */
function finishPose(manifest, R, estimated, S) {
  const J = manifest.joints, segs = manifest.segments, W = {};
  // Forward kinematics: each segment hangs from its parent at its own pivot; lengths come from the bones.
  const place = (name, v) => { const s = byName(manifest, name); return add(M3.mulV(R[name], scl(sub(v, s.pivot), S(name))), W[name]); };
  for (const s of segs) W[s.name] = s.parent ? place(s.parent, s.pivot) : [0, 0, 0];
  // Stand on the ground: the lowest heel or toe sits on y = 0, between the ankles at x = z = 0.
  const feet = ['L', 'R'].flatMap(k => [place('foot' + k, J['heel' + k]), place('foot' + k, J['toe' + k])]);
  const ank = midp(place('footL', J.ankleL), place('footR', J.ankleR));
  const shift = [-ank[0], -Math.min(...feet.map(p => p[1])) + 0.012, -ank[2]];
  for (const k in W) W[k] = add(W[k], shift);
  const mats = {};
  for (const s of segs) {
    const k = S(s.name), r = R[s.name].map(row => scl(row, k)), t = sub(W[s.name], M3.mulV(r, s.pivot));
    mats[s.name] = new Float32Array([...r[0], 0, ...r[1], 0, ...r[2], 0, ...t, 1]);
  }
  const joints = {}; // world joint centres, for tests and the label
  for (const [seg, key] of [['femurL', 'kneeL'], ['femurR', 'kneeR'], ['shankL', 'ankleL'], ['shankR', 'ankleR'], ['pelvis', 'hipL'], ['pelvis', 'hipR'], ['humerusL', 'elbowL'], ['humerusR', 'elbowR'], ['torso', 'shoulderL'], ['torso', 'shoulderR'], ['forearmL', 'wristL'], ['forearmR', 'wristR']])
    joints[key] = place(seg, J[key]);
  return { R, W, mats, estimated, joints };
}
// Which proportion each segment takes. Unlisted segments (pelvis, spine, skull, hands, feet) keep the model's size.
/**
 * Pose from joint angles (degrees), for the Performance Lab's server estimate (server/deep `series`, OpenSim
 * LaiUhlrich2022 coordinates plus trunk lean and side-bend), which sends angles rather than points. Display only.
 * frame: { a: {kneeL, hipL, hipAddL, hipRotL, ankleL, elbowL, ...R, trunkLean, sideBend, separation, pelvisRot},
 * hidden: [keys] }. Signs follow the server: flexion +, adduction (in) +, internal rotation +, ankle dorsiflexion +,
 * trunk lean forward +, side-bend to the left +.
 * Not sent by the server, so drawn as held and dimmed ("estimated"): shoulders (arms hang straight down, illustrative), the head
 * and the pelvis's forward tilt, which takes half the trunk lean [J] so a bent-over trunk doesn't fold at the waist.
 * A missing or hidden main angle holds the previous frame's pose (or neutral) and dims that segment; a missing
 * secondary angle (in/out, twist, side-bend, turn) is drawn neutral.
 */
export function solveFromAngles(manifest, frame, prev = null, { scale = null } = {}) {
  const S = n => scale?.[SCALE_GROUP[n]] || 1, a = frame?.a || {}, hidden = new Set(frame?.hidden || []);
  const R = {}, estimated = new Set(['humerusL', 'humerusR', 'head', 'neck']), illustrative = new Set();
  const deg = Math.PI / 180, X = t => rotAxis([1, 0, 0], t * deg), Y = t => rotAxis([0, 1, 0], t * deg), Z = t => rotAxis([0, 0, 1], t * deg);
  // A segment is dimmed only when the angle that sets its main direction is missing (hip bend for the thigh, knee
  // bend for the shin...). Secondary angles (hip in/out and twist, side-bend, turns) are drawn neutral when missing:
  // the report already lists them as left out.
  const val = (k, seg) => { const v = a[k]; if (Number.isFinite(v) && !hidden.has(k)) return v; seg.forEach(x => estimated.add(x)); return null; };
  const held = (seg, Rp, f) => (f === null ? (prev?.R?.[seg] || Rp) : f);
  const yaw = val('pelvisRot', []) ?? 0, lean = val('trunkLean', ['torso', 'lumbar']), side = val('sideBend', []) ?? 0, sep = val('separation', []) ?? 0;
  estimated.add('pelvis'); // its forward tilt is never measured
  R.pelvis = M3.mul(Y(yaw), X(0.5 * (lean ?? 0)));
  R.torso = lean === null && prev?.R?.torso ? prev.R.torso : M3.mul(Y(yaw + sep), M3.mul(X(lean ?? 0), Z(-side)));
  R.lumbar = slerpM(R.pelvis, R.torso, 0.5); R.neck = R.torso; R.head = R.torso;
  for (const sd of ['L', 'R']) {
    const m = sd === 'L' ? -1 : 1; // left leg: adduction and internal rotation turn towards -X
    const fl = val('hip' + sd, ['femur' + sd]), ad = val('hipAdd' + sd, []) ?? 0, ro = val('hipRot' + sd, []) ?? 0;
    R['femur' + sd] = held('femur' + sd, R.pelvis, fl === null ? null : M3.mul(R.pelvis, M3.mul(X(-fl), M3.mul(Z(m * ad), Y(m * ro)))));
    const kn = val('knee' + sd, ['shank' + sd]);
    R['shank' + sd] = held('shank' + sd, R['femur' + sd], kn === null ? null : M3.mul(R['femur' + sd], X(kn)));
    const an = val('ankle' + sd, ['foot' + sd]);
    R['foot' + sd] = held('foot' + sd, R['shank' + sd], an === null ? null : M3.mul(R['shank' + sd], X(-an)));
    // Shoulders (17 Dec 2026, QK master brief rev 3): a sent shoulder flexion is used; otherwise the upper arm hangs
    // straight down under gravity (not glued to a leaning trunk) and is labelled illustrative. No motion is invented.
    const sh = a['shoulder' + sd];
    if (Number.isFinite(sh) && !hidden.has('shoulder' + sd)) { R['humerus' + sd] = M3.mul(R.torso, X(-sh)); estimated.delete('humerus' + sd); }
    else {
      const seg = byName(manifest, 'humerus' + sd), rd = nrm(sub(seg.to, seg.restFrom || seg.pivot)), now = rd && nrm(M3.mulV(R.torso, rd));
      R['humerus' + sd] = now ? M3.mul(rotBetween(now, [0, -1, 0]), R.torso) : R.torso; illustrative.add('humerus' + sd);
    }
    const el = val('elbow' + sd, ['forearm' + sd]);
    R['forearm' + sd] = held('forearm' + sd, R['humerus' + sd], el === null ? null : M3.mul(R['humerus' + sd], X(-el)));
    R['hand' + sd] = R['forearm' + sd]; if (estimated.has('forearm' + sd)) estimated.add('hand' + sd);
  }
  return Object.assign(finishPose(manifest, R, estimated, S), { illustrative });
}
/** Angle frames for solveFromAngles from stored curves ({ t: [s], key: [deg] }, js/perflab.js report.curves). */
export function angleFrames(curves, hidden = []) {
  const t = curves?.t || [], keys = Object.keys(curves || {}).filter(k => k !== 't' && Array.isArray(curves[k]));
  return t.map((ts, i) => ({ t: Math.round(ts * 1000), px: [], hidden, a: Object.fromEntries(keys.map(k => [k, curves[k][i]])) }));
}
const SCALE_GROUP = { femurL: 'thigh', femurR: 'thigh', shankL: 'shin', shankR: 'shin', humerusL: 'upperArm', humerusR: 'upperArm', forearmL: 'forearm', forearmR: 'forearm', torso: 'trunk', lumbar: 'trunk' };
export const PROPORTION_LIMITS = { min: 0.85, max: 1.15, minFrames: 10 }; // [J] display clamp: no cartoon limbs from noisy points
const LEN_PAIRS = { thigh: [[23, 25], [24, 26]], shin: [[25, 27], [26, 28]], upperArm: [[11, 13], [12, 14]], forearm: [[13, 15], [14, 16]] };

/**
 * Display-only body proportions from the camera's own 3D points: thigh, shin, upper-arm, forearm and trunk length, each
 * relative to the person's hip-to-ankle-plus-trunk height and compared with the same ratio in the reference skeleton.
 * A long femur gives thigh > 1, so the drawn squat leans forward the way the person's does. Left and right are averaged
 * (the camera's noise is larger than most real side-to-side differences). Never used for any measurement or score.
 * Returns { scale: {thigh, shin, upperArm, forearm, trunk}, frames, note } or null when there are too few good frames.
 */
export function measureProportions(manifest, frames) {
  const J = manifest.joints, len = (a, b) => Math.hypot(...sub(a, b));
  const model = {
    thigh: (len(J.hipL, J.kneeL) + len(J.hipR, J.kneeR)) / 2, shin: (len(J.kneeL, J.ankleL) + len(J.kneeR, J.ankleR)) / 2,
    upperArm: (len(J.shoulderL, J.elbowL) + len(J.shoulderR, J.elbowR)) / 2, forearm: (len(J.elbowL, J.wristL) + len(J.elbowR, J.wristR)) / 2,
    trunk: len(midp(J.hipL, J.hipR), midp(J.shoulderL, J.shoulderR)),
  };
  const per = { thigh: [], shin: [], upperArm: [], forearm: [], trunk: [] };
  for (const fr of frames || []) {
    if (!fr?.w) continue;
    const p = i => { const q = pointOf(fr, i); return q.seen && Array.isArray(fr.w) ? q.at : null; };
    const L = {};
    for (const [k, pairs] of Object.entries(LEN_PAIRS)) {
      const v = pairs.map(([a, b]) => (p(a) && p(b) ? len(p(a), p(b)) : null)).filter(x => x != null);
      if (v.length) L[k] = v.reduce((x, y) => x + y, 0) / v.length;
    }
    if (p(11) && p(12) && p(23) && p(24)) L.trunk = len(midp(p(23), p(24)), midp(p(11), p(12)));
    if (!(L.thigh && L.shin && L.trunk)) continue; // need the height reference in this frame
    const h = L.thigh + L.shin + L.trunk, hm = model.thigh + model.shin + model.trunk;
    for (const k in L) per[k].push((L[k] / h) / (model[k] / hm));
  }
  const med = a => { const b = [...a].sort((x, y) => x - y); return b.length ? b[b.length >> 1] : null; };
  const n = per.thigh.length;
  if (n < PROPORTION_LIMITS.minFrames) return null;
  const scale = {};
  for (const k in per) { const m = med(per[k]); scale[k] = m == null ? 1 : Math.min(PROPORTION_LIMITS.max, Math.max(PROPORTION_LIMITS.min, m)); }
  return { scale, frames: n, note: 'Limb lengths roughly matched to your camera points, for the picture only.' };
}

/**
 * Display scales from a body scan's ratios (js/bodymap.js: femurTorso, tibiaFemur, armTorso; tape values when given).
 * Torso, thigh and shin keep the reference skeleton's total height between them, so only the proportions change; arms
 * keep the model's upper-arm/forearm split. Clamped like measureProportions. Display only.
 */
export function scaleFromBody(manifest, b) {
  if (!b?.femurTorso) return null;
  const J = manifest.joints, len = (a, c) => Math.hypot(...sub(a, c)), cl = v => Math.min(PROPORTION_LIMITS.max, Math.max(PROPORTION_LIMITS.min, v));
  const mT = len(midp(J.hipL, J.hipR), midp(J.shoulderL, J.shoulderR)), mF = len(J.hipL, J.kneeL), mS = len(J.kneeL, J.ankleL);
  const mU = len(J.shoulderL, J.elbowL), mA = len(J.elbowL, J.wristL);
  const tf = b.tibiaFemur || mS / mF, torso = 1, thigh = b.femurTorso, shin = thigh * tf, k = (mT + mF + mS) / (torso + thigh + shin);
  const scale = { trunk: cl(k * torso / mT), thigh: cl(k * thigh / mF), shin: cl(k * shin / mS), upperArm: 1, forearm: 1 };
  if (b.armTorso) { const arm = cl((b.armTorso * k * torso) / (mU + mA)); scale.upperArm = arm; scale.forearm = arm; }
  return { scale, source: b.ratioSource === 'tape' ? 'tape' : 'scan', note: b.ratioSource === 'tape' ? 'Limb lengths from your tape measurements, for the picture only.' : 'Limb lengths from your Biomechanics Scan, for the picture only.' };
}

const byName = (m, n) => (m._by ||= Object.fromEntries(m.segments.map(s => [s.name, s])))[n];

/** Where the camera should look: follows the body down into a squat and keeps reaching hands in view. */
export function focusOf(sol) {
  // Centre of the box around feet, pelvis, skull top and hands, so reaching arms stay in the picture.
  const ps = [sol.joints.ankleL, sol.joints.ankleR, sol.W.pelvis, add(sol.W.head, [0, 0.14, 0]), sol.joints.wristL, sol.joints.wristR].filter(Boolean);
  const lo = [0, 1, 2].map(k => Math.min(...ps.map(p => p[k]))), hi = [0, 1, 2].map(k => Math.max(...ps.map(p => p[k])));
  return [(lo[0] + hi[0]) / 2, Math.max(0.35, (lo[1] + hi[1]) / 2), (lo[2] + hi[2]) / 2];
}

/** Which way the body faces (degrees about the vertical) in a solved frame: 0 = facing the camera. */
export const facingDeg = sol => { const f = M3.mulV(sol.R.pelvis, [0, 0, 1]); return Math.atan2(f[0], f[2]) * 180 / Math.PI; };

/* ---------------- WebGL2 renderer ---------------- */

// Studio look (QK master brief rev 3, 17 Dec 2026): dark graphite studio with a faint horizon and floor rings for
// scale, warm ivory bones, deep natural red muscle with a faint fibre grain, soft key and fill, a restrained cool rim
// and a contact shadow. Matte, not plastic: low, broad specular. No lime or neon inside the body viewport; the only
// tint (an explicit educational highlight) is a neutral pearl.
const VS = `#version 300 es
in vec3 aPos; in vec3 aNrm; uniform mat4 uModel; uniform mat4 uVP; out vec3 vN; out vec3 vW; out vec3 vL;
void main(){ vec4 w = uModel * vec4(aPos,1.0); vW = w.xyz; vL = aPos; vN = mat3(uModel) * aNrm; gl_Position = uVP * w; }`;
// Physically based look (QK's laboratory brief §5, 18 Dec 2026; on for everyone, QK: "build all those 3D materials").
// uPbr 1: GGX microfacet highlight with Schlick Fresnel, energy-conserving diffuse, a sky/ground ambient term standing
// in for an environment map, curvature-darkened creases (a cheap ambient-occlusion stand-in from screen-space normal
// change), roughness that varies across the surface, a soft wet sheen on muscle, filmic (ACES) tone mapping and sRGB
// output. uPbr 0 is the earlier studio look, kept for the lightest detail level so older phones keep their frame rate.
// Roughness per tissue [J], chosen by eye against anatomy atlases: bone 0.62 (dry, porous), muscle 0.42 (moist fascia).
const FS = `#version 300 es
precision highp float; in vec3 vN; in vec3 vW; in vec3 vL; uniform vec3 uEye; uniform vec3 uBase; uniform vec3 uTint; uniform float uTintK; uniform float uDim;
uniform vec3 uBg; uniform float uAlpha; uniform float uMuscle; uniform float uGrey; uniform float uPbr; out vec4 o;
const float PI = 3.14159265;
float hash(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vnoise(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f);
  return mix(mix(mix(hash(i), hash(i+vec3(1,0,0)), f.x), mix(hash(i+vec3(0,1,0)), hash(i+vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i+vec3(0,0,1)), hash(i+vec3(1,0,1)), f.x), mix(hash(i+vec3(0,1,1)), hash(i+vec3(1,1,1)), f.x), f.y), f.z); }
vec3 aces(vec3 x){ return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14), 0.0, 1.0); }
float ggx(float nh, float a){ float a2 = a*a, d = nh*nh*(a2-1.0)+1.0; return a2 / (PI*d*d); }
float smithG(float nv, float nl, float a){ float k = (a+1.0)*(a+1.0)/8.0; return (nv/(nv*(1.0-k)+k)) * (nl/(nl*(1.0-k)+k)); }
vec3 lightPbr(vec3 n, vec3 v, vec3 l, vec3 col, vec3 alb, float r, float f0, float wrap){
  vec3 h = normalize(l+v); float nl = max((dot(n,l)+wrap)/(1.0+wrap), 0.0), nv = max(dot(n,v),1e-3), nh = max(dot(n,h),0.0), vh = max(dot(v,h),0.0);
  float a = r*r, F = f0 + (1.0-f0)*pow(1.0-vh, 5.0);
  float spec = ggx(nh,a) * smithG(nv, max(dot(n,l),1e-3), r) * F / max(4.0*nv*max(dot(n,l),1e-3), 1e-3);
  return col * (alb*(1.0-F)/PI*PI*nl + vec3(spec)*max(dot(n,l),0.0)); }
void main(){
  vec3 n = normalize(vN); vec3 v = normalize(uEye - vW); if (dot(n,v) < 0.0) n = -n;
  vec3 key = normalize(vec3(-0.45, 0.85, 0.6)), fill = normalize(vec3(0.75, 0.2, 0.5)), rimL = normalize(vec3(0.2, 0.4, -1.0));
  vec3 base = mix(uBase, uTint, uTintK);
  float fib = sin(vL.x * 620.0 + vL.z * 470.0 + sin(vL.y * 30.0) * 2.5);
  base *= 1.0 - uMuscle * 0.07 * (0.5 + 0.5 * fib);
  float ndk = dot(n,key);
  vec3 c;
  if (uPbr > 0.5) {
    vec3 alb = pow(base, vec3(2.2));                                   // colours are authored in sRGB
    float grain = vnoise(vL * 90.0) * 0.6 + vnoise(vL * 260.0) * 0.4;  // pores on bone, fascia texture on muscle
    float r = clamp(mix(0.62, 0.42, uMuscle) + (grain - 0.5) * 0.16 + uMuscle * 0.10 * fib, 0.2, 0.9);
    alb *= 1.0 - uMuscle * 0.22 * (0.5 + 0.5 * fib);                // fibre bundles read in the albedo too
    float f0 = mix(0.035, 0.028, uMuscle);
    alb *= 1.0 - (1.0 - uMuscle) * 0.10 * grain;                     // faint mottling of bone
    float crease = clamp(length(fwidth(n)) * 6.0, 0.0, 1.0);           // sharp normal change = crease or contact
    float ao = 1.0 - 0.45 * crease;
    vec3 sky = vec3(0.55, 0.60, 0.68), ground = vec3(0.22, 0.19, 0.17);
    vec3 amb = alb * mix(ground, sky, 0.5 + 0.5 * n.y) * 0.42 * ao;
    vec3 rr = reflect(-v, n); float envSpec = mix(0.05, 0.22, smoothstep(-0.2, 0.8, rr.y)) * (1.0 - r) * (f0 + (1.0-f0)*pow(1.0-max(dot(n,v),0.0),5.0)) * 4.0;
    c = amb + lightPbr(n, v, key, vec3(1.25, 1.18, 1.08), alb, r, f0, 0.25 * uMuscle)
            + lightPbr(n, v, fill, vec3(0.32, 0.35, 0.42), alb, r, f0, 0.4)
            + vec3(envSpec) * ao;
    c += uMuscle * vec3(0.30, 0.03, 0.02) * alb.r * max(0.0, 0.35 - ndk) * 0.8;      // light let through the edge of muscle
    c += pow(1.0 - max(dot(n,v),0.0), 4.0) * max(dot(-v, rimL) * 0.5 + 0.5, 0.25) * vec3(0.40,0.48,0.62) * 0.35;
    c = pow(aces(c * 0.95), vec3(1.0/2.2));
    c = mix(vec3(dot(c, vec3(0.3,0.59,0.11))), c, mix(1.0, 0.72, uMuscle)); // deep natural red, not cartoon red
  } else {
    float wrapK = max((ndk + 0.3) / 1.3, 0.0), wrapF = max((dot(n,fill) + 0.5) / 1.5, 0.0), hemi = 0.5 + 0.5 * n.y;
    vec3 h = normalize(key + v);
    float spec = pow(max(dot(n,h),0.0), mix(22.0, 14.0, uMuscle)) * mix(0.10, 0.05, uMuscle);
    float rim = pow(1.0 - max(dot(n,v),0.0), 3.5) * max(dot(-v, rimL) * 0.5 + 0.5, 0.25);
    vec3 sss = uMuscle * vec3(0.20, 0.03, 0.02) * max(0.0, 0.35 - ndk);
    c = base * (0.13 + 0.68*wrapK + 0.20*wrapF + 0.14*hemi) + sss + vec3(spec) + rim * vec3(0.42,0.50,0.62) * 0.30;
  }
  c = mix(c, vec3(dot(c, vec3(0.3,0.59,0.11))), uGrey * 0.85); // "tracking unsure": greyed, never drawn as fact
  c *= mix(1.0, 0.45, uDim);
  float fog = clamp((length(uEye - vW) - 2.4) / 7.0, 0.0, 0.3);
  o = vec4(mix(c, uBg, fog), uAlpha);
}`;
// Muscles: each vertex follows up to two bones (slots into uM), blended near a joint so the muscle bends with it.
const MVS = `#version 300 es
in vec3 aPos; in vec3 aNrm; in vec2 aSeg; in float aW; uniform mat4 uM[3]; uniform mat4 uVP; out vec3 vN; out vec3 vW; out vec3 vL;
void main(){ mat4 m = uM[int(aSeg.x + 0.5)] * aW + uM[int(aSeg.y + 0.5)] * (1.0 - aW);
  vec4 w = m * vec4(aPos,1.0); vW = w.xyz; vL = aPos; vN = mat3(m) * aNrm; gl_Position = uVP * w; }`;
/**
 * Muscle colours. neutral: the whole-body layer (deep natural red, the default). target: muscles the exercise usually
 * works, shown only when asked; other: the rest while targets are shown (muted, not hidden). Never activation.
 */
export const MUSCLE_COLORS = Object.freeze({ neutral: [0.50, 0.11, 0.09], target: [0.62, 0.14, 0.11], other: [0.36, 0.25, 0.24], main: [0.62, 0.14, 0.11], also: [0.50, 0.11, 0.09] });
// Studio backdrop: graphite gradient with a soft horizon band (screen space).
const BVS = `#version 300 es
in vec2 aP; out vec2 vS; void main(){ vS = aP; gl_Position = vec4(aP, 0.999, 1.0); }`;
const BFS = `#version 300 es
precision highp float; in vec2 vS; uniform vec3 uBg; uniform float uHz; out vec4 o;
void main(){ float y = vS.y; vec3 top = uBg * 1.35, low = uBg * 0.8;
  vec3 c = mix(low, top, smoothstep(-1.0, 1.0, y));
  c += vec3(0.022, 0.024, 0.028) * exp(-pow((y - uHz) * 9.0, 2.0)); // horizon
  c *= 1.0 - 0.25 * pow(length(vS * vec2(0.8, 0.6)), 2.0); // vignette
  o = vec4(c, 1.0); }`;
const GVS = `#version 300 es
in vec2 aP; uniform mat4 uVP; uniform vec2 uC; out vec2 vP; void main(){ vP = aP; gl_Position = uVP * vec4(aP.x*2.4+uC.x, 0.0, aP.y*2.4+uC.y, 1.0); }`;
// Floor: faint rings every half metre for scale, and a soft contact shadow under the feet.
const GFS = `#version 300 es
precision highp float; in vec2 vP; uniform vec3 uBg; out vec4 o;
void main(){ float r = length(vP), m = r * 2.4;
  float ring = (1.0 - smoothstep(0.0, 0.012, abs(fract(m * 2.0 + 0.5) - 0.5) / 2.0)) * 0.05 * smoothstep(1.0, 0.3, r);
  float sh = smoothstep(0.17, 0.0, length(vP*vec2(1.0,1.25))) * 0.6;
  vec3 c = uBg * 1.25 + vec3(ring);
  o = vec4(c * (1.0 - sh), smoothstep(1.0, 0.55, r) * 0.95); }`;

const mat4 = {
  persp(fov, asp, n, f) { const t = 1 / Math.tan(fov / 2); return [t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]; },
  look(e, c, u) { const z = nrm(sub(e, c)), x = nrm(crs(u, z)), y = crs(z, x); return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1]; },
  mul(a, b) { const o = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; },
};

export const FOV_DEG = 32;
/** Camera from orbit angles. yaw 0 = looking from the recording camera's side (+Z). dist: distance at zoom 1. */
export function cameraFor({ yaw = 0, pitch = 8, zoom = 1, target = [0, 0.82, 0], aspect = 0.75, dist = 3.9 } = {}) {
  const a = yaw * Math.PI / 180, b = pitch * Math.PI / 180, d = dist / zoom;
  const eye = [target[0] + d * Math.sin(a) * Math.cos(b), target[1] + d * Math.sin(b), target[2] + d * Math.cos(a) * Math.cos(b)];
  return { eye, target, vp: mat4.mul(mat4.persp(FOV_DEG * Math.PI / 180, aspect, 0.05, 30), mat4.look(eye, target, [0, 1, 0])) };
}

/**
 * One fixed framing for a whole recording (17 Dec 2026): the box around every frame's feet, hands and head, so the
 * camera stays still across reps and nothing is clipped. Returns { target, dist } for cameraFor at zoom 1 [J]: 8%
 * margin, the box's horizontal reach counted for any orbit angle. sols: solved frames.
 */
export function fitView(sols, { aspect = 0.75, margin = 1.08, pitch = 8 } = {}) {
  const ps = [];
  for (const s of sols || []) {
    if (!s?.joints) continue;
    for (const k of ['ankleL', 'ankleR', 'kneeL', 'kneeR', 'hipL', 'hipR', 'shoulderL', 'shoulderR', 'elbowL', 'elbowR', 'wristL', 'wristR']) if (s.joints[k]) ps.push(s.joints[k]);
    if (s.W?.head) ps.push(add(s.W.head, M3.mulV(s.R.head, [0, 0.16, 0])));
    for (const k of ['wristL', 'wristR']) { const seg = k === 'wristL' ? 'forearmL' : 'forearmR'; if (s.joints[k] && s.R?.[seg]) ps.push(add(s.joints[k], M3.mulV(s.R[seg], [0, -0.17, 0]))); } // fingertips
  }
  if (!ps.length) return { target: [0, 0.85, 0], dist: 3.9 };
  ps.push([ps[0][0], 0, ps[0][2]]); // the floor
  const lo = [0, 1, 2].map(k => Math.min(...ps.map(p => p[k]))), hi = [0, 1, 2].map(k => Math.max(...ps.map(p => p[k])));
  const c = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2];
  const reach = Math.max(...ps.map(p => Math.hypot(p[0] - c[0], p[2] - c[2]))), halfH = (hi[1] - lo[1]) / 2;
  const t = Math.tan(FOV_DEG * Math.PI / 360), tilt = Math.cos(pitch * Math.PI / 180);
  const dist = Math.max(halfH * margin / (t * tilt), reach * margin / (t * aspect)) + reach * 0.3; // nearer parts sit closer to the camera
  return { target: c, dist };
}

/** Make a renderer on a canvas. Returns null when WebGL2 is not available (the caller falls back to the 2D viewer). */
export function createRenderer(canvas, glb, { pbr: pbrOn = savedLod() !== 'low' } = {}) {
  let pbr = pbrOn;
  const gl = canvas.getContext?.('webgl2', { antialias: true, alpha: false, preserveDrawingBuffer: true });
  if (!gl) return null;
  const prog = (vs, fs) => {
    const p = gl.createProgram();
    for (const [t, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    return p;
  };
  const P = prog(VS, FS), G = prog(GVS, GFS), B = prog(BVS, BFS);
  const cache = p => { const L = {}; return n => (n in L ? L[n] : (L[n] = gl.getUniformLocation(p, n))); };
  const U = cache(P), GU = cache(G), BU = cache(B);
  let MP = null, MU = null; const muscles = {}, organs = {}; // built on first addMuscles/addOrgans, so the bones-only viewer costs nothing extra
  const meshes = {};
  for (const [name, m] of Object.entries(glb.segments)) {
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    for (const [loc, data] of [[gl.getAttribLocation(P, 'aPos'), m.pos], [gl.getAttribLocation(P, 'aNrm'), m.nrm]]) {
      const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 3, gl.FLOAT, false, 0, 0);
    }
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.idx, gl.STATIC_DRAW);
    meshes[name] = { vao, n: m.idx.length, type: m.idx instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT };
  }
  const quad = prog0 => { const vao = gl.createVertexArray(); gl.bindVertexArray(vao); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const l = gl.getAttribLocation(prog0, 'aP'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0); return vao; };
  const gvao = quad(G), bvao = quad(B);
  gl.bindVertexArray(null);
  const ID = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  const common = (u, cam, grey) => { gl.uniformMatrix4fv(u('uVP'), false, cam.vp); gl.uniform3fv(u('uEye'), cam.eye); gl.uniform3fv(u('uTint'), COLORS.pearl); gl.uniform3fv(u('uBg'), COLORS.bg); gl.uniform1f(u('uGrey'), grey ? 1 : 0); gl.uniform1f(u('uPbr'), pbr ? 1 : 0); };
  // Muscles and organs share one skinned path (two segment slots and a weight per vertex; same GLB format).
  // uMuscle: 1 adds the muscle fibre grain and edge glow; organs draw with 0 (smooth).
  function drawSkinned(store, sol, cam, { names, colour, alpha, grey, muscle = 1 }) {
    gl.useProgram(MP); common(MU, cam, grey); gl.uniform1f(MU('uTintK'), 0); gl.uniform1f(MU('uMuscle'), muscle);
    const see = alpha < 0.999;
    if (see) { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); }
    gl.uniform1f(MU('uAlpha'), alpha);
    for (const name of names) {
      const m = store[name]; if (!m || !sol.mats[m.segs[0]]) continue;
      const mats = [0, 1, 2].map(i => sol.mats[m.segs[i]] || sol.mats[m.segs[0]] || ID);
      gl.uniformMatrix4fv(MU('uM'), false, new Float32Array([...mats[0], ...mats[1], ...mats[2]]));
      gl.uniform3fv(MU('uBase'), colour(name)); gl.uniform1f(MU('uDim'), m.segs.some(s => sol.estimated.has(s)) ? 1 : 0);
      gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.n, m.type, 0);
    }
    if (see) { gl.depthMask(true); gl.disable(gl.BLEND); }
  }
  function upload(store, glb) {
    if (!MP) { MP = prog(MVS, FS); MU = cache(MP); }
    for (const [name, m] of Object.entries(glb.segments)) {
      if (!m.slots) continue;
      const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
      for (const [attr, data, k] of [['aPos', m.pos, 3], ['aNrm', m.nrm, 3], ['aSeg', m.slots, 2], ['aW', m.wt, 1]]) {
        const loc = gl.getAttribLocation(MP, attr), b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
        gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, k, gl.FLOAT, false, 0, 0);
      }
      const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.idx, gl.STATIC_DRAW);
      store[name] = { vao, n: m.idx.length, type: m.idx instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, segs: m.segs };
    }
    gl.bindVertexArray(null);
    return Object.keys(store).length;
  }
  return {
    /** Physically based shading on or off (off at the lightest detail level). */
    get pbr() { return pbr; }, setPbr(on) { pbr = !!on; },
    // Release every buffer, shader and texture this renderer made: losing the context frees all of them at once
    // (brief §9: a destroyed viewer must not keep GPU memory). Safe to call twice.
    destroy() { try { gl.getExtension('WEBGL_lose_context')?.loseContext(); } catch {} },
    gl,
    /** Add muscle meshes (parseGLB of muscles-<lod>.glb). Returns how many muscle meshes are ready. */
    addMuscles(mglb) { return upload(muscles, mglb); },
    /**
     * Add organ meshes (parseGLB of organs-<lod>.glb, js/organs3d.js). Only called while ORGAN_FLAGS.organViews is on;
     * with no organs added, draw() is exactly what it was before the organ layer existed.
     */
    addOrgans(oglb) { return upload(organs, oglb); },
    hasOrgans: () => Object.keys(organs).length > 0,
    organNames: () => Object.keys(organs),
    hasMuscles: () => Object.keys(muscles).length > 0,
    muscleNames: () => Object.keys(muscles),
    /**
     * Draw one frame. layer: 'combined' (bones under muscles; muscles hide what they cover), 'bones', 'muscles'.
     * muscleAlpha: 1 opaque … lower lets the bones show through (the see-through control). targets: { main, also }
     * mesh names drawn in the target colour with the rest muted, only when the person asked for them.
     * highlight: bone segments tinted pearl (explicit only). isolate: segments solid, the rest ghosted.
     * unsure: the whole body greyed ("tracking unsure here").
     * organs: draw the organ layer (only when addOrgans ran, i.e. ORGAN_FLAGS.organViews is on). Organs are opaque, in
     * their own colours, drawn after the bones; the muscles then become see-through (at most MUSCLE_ALPHA_WITH_ORGANS)
     * so the organs inside the trunk stay visible. With organs false the frame is unchanged.
     */
    draw(sol, cam, { highlight = [], isolate = null, layer = 'combined', muscleAlpha = 1, targets = null, unsure = false, muscles: legacy = null, organs: showOrgans = false, organFocus = null } = {}) {
      const w = canvas.width, h = canvas.height; gl.viewport(0, 0, w, h);
      gl.clearColor(...COLORS.bg, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.disable(gl.DEPTH_TEST);
      const hz = toScreen(cam.vp, add(cam.eye, scl(nrm([cam.target[0] - cam.eye[0], 0, cam.target[2] - cam.eye[2]]) || [0, 0, -1], 25)).map((v, i) => (i === 1 ? 0 : v)), 2, 2);
      gl.useProgram(B); gl.uniform3fv(BU('uBg'), COLORS.bg); gl.uniform1f(BU('uHz'), hz ? 1 - hz[1] : 0); gl.bindVertexArray(bvao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(G); gl.uniformMatrix4fv(GU('uVP'), false, cam.vp); gl.uniform3fv(GU('uBg'), COLORS.bg); gl.uniform2fv(GU('uC'), [0, 0.05]);
      gl.bindVertexArray(gvao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
      const haveM = !!MP && Object.keys(muscles).length > 0, lay = haveM ? layer : 'bones';
      const haveO = !!showOrgans && !!MP && Object.keys(organs).length > 0;
      if (lay !== 'muscles') {
        gl.useProgram(P); common(U, cam, unsure); gl.uniform3fv(U('uBase'), COLORS.bone); gl.uniform1f(U('uMuscle'), 0);
        const solid = isolate?.length ? new Set(isolate) : null;
        const pass = (names, alpha) => {
          gl.uniform1f(U('uAlpha'), alpha);
          for (const name of names) {
            const m = meshes[name], mat = sol.mats[name]; if (!m || !mat) continue;
            gl.uniformMatrix4fv(U('uModel'), false, mat);
            gl.uniform1f(U('uTintK'), highlight.includes(name) ? 0.55 : 0);
            gl.uniform1f(U('uDim'), sol.estimated.has(name) ? 1 : 0);
            gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.n, m.type, 0);
          }
        };
        const all = Object.keys(meshes);
        if (!solid) pass(all, 1);
        else { // the isolated joint solid first, then the rest as a faint ghost that never hides it
          pass(all.filter(n => solid.has(n)), 1);
          gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
          pass(all.filter(n => !solid.has(n)), 0.13);
          gl.depthMask(true); gl.disable(gl.BLEND);
        }
      }
      // organFocus (18 Dec 2026): the organ the person picked is lit and the others dimmed, so a tap shows where it is.
      const oc = !organFocus ? organColour : n => { const c = organColour(n); return organOf(n) === organFocus ? c.map(v => Math.min(1, v * 1.35 + 0.08)) : c.map(v => v * 0.45); };
      if (haveO) drawSkinned(organs, sol, cam, { names: Object.keys(organs), colour: oc, alpha: 1, grey: unsure, muscle: 0 });
      if (haveM && lay !== 'bones') {
        const tg = targets || legacy, main = new Set(tg?.main || []), also = new Set(tg?.also || []);
        const colour = !tg ? () => MUSCLE_COLORS.neutral : n => (main.has(n) ? MUSCLE_COLORS.target : also.has(n) ? MUSCLE_COLORS.neutral : MUSCLE_COLORS.other);
        const alpha = lay === 'muscles' ? 1 : Math.max(0.15, Math.min(1, muscleAlpha));
        drawSkinned(muscles, sol, cam, { names: Object.keys(muscles), colour, alpha: haveO ? Math.min(alpha, MUSCLE_ALPHA_WITH_ORGANS) : alpha, grey: unsure });
      }
      gl.bindVertexArray(null);
    },
  };
}

/**
 * Detail level for this device [J], 15 Dec 2026. 'high' (4.7 MB, 206k triangles), 'medium' (3.3 MB, 132k), 'low'
 * (2.2 MB, 78k). From what the browser tells us: few cores or little memory → lower. iPhones don't report memory, so
 * they start from the cores (an iPhone 12 has 6). A saved level wins: the viewer drops a level itself when frames run
 * slow (slowFrames), and remembers it.
 */
export const LOD_ORDER = ['high', 'medium', 'low'];
export function pickLod({ cores = 8, memoryGB = null, saved = null, reduceData = false } = {}) {
  if (LOD_ORDER.includes(saved)) return saved;
  if (reduceData) return 'low';
  if ((memoryGB != null && memoryGB <= 2) || cores <= 2) return 'low';
  if ((memoryGB != null && memoryGB <= 4) || cores <= 4) return 'medium';
  return 'high';
}
/** The next lighter level, or null at the lightest. */
export const lighterLod = lod => LOD_ORDER[LOD_ORDER.indexOf(lod) + 1] || null;
/** Median frame time over a window above this (ms) means the device can't keep up: drop a level [J] (~40 fps). */
export const SLOW_FRAME_MS = 25;
export const slowFrames = ms => { const a = ms.filter(Number.isFinite).sort((x, y) => x - y); return a.length >= 20 && a[a.length >> 1] > SLOW_FRAME_MS; };
const LOD_KEY = 'shred_skeleton_lod_v1';
export const savedLod = () => { try { return globalThis.localStorage?.getItem(LOD_KEY) || null; } catch { return null; } };
export const saveLod = lod => { try { globalThis.localStorage?.setItem(LOD_KEY, lod); } catch {} };
export function deviceLod() {
  const n = globalThis.navigator || {};
  return pickLod({ cores: n.hardwareConcurrency || 8, memoryGB: n.deviceMemory ?? null, saved: savedLod(), reduceData: !!n.connection?.saveData });
}

/** Fetch and parse the bundled skeleton at this device's level (local files; cached by the service worker after first use). */
export async function loadSkeleton({ fetchFn = globalThis.fetch, base = '', lod = null } = {}) {
  const m = await fetchFn(base + MANIFEST_URL);
  if (!m.ok) throw new Error('Skeleton files missing.');
  const manifest = await m.json(), level = lod || deviceLod();
  const file = level !== 'high' && manifest.lods?.[level]?.file ? manifest.lods[level].file : SKELETON_URL;
  const g = await fetchFn(base + file);
  if (!g.ok) throw new Error('Skeleton files missing.');
  return { glb: parseGLB(await g.arrayBuffer()), manifest, lod: file === SKELETON_URL ? 'high' : level };
}

/**
 * Joint inspection (rehab, 15 Dec 2026): the segments shown solid when one joint is isolated, and the three joint
 * centres that make its angle (end, centre, end). side: 'L' | 'R'.
 */
// bend: the segment whose own axis the joint bends towards (rest space: +Z front), so the arc lies in the joint's
// bending plane even when the limb is straight (a hinge's plane can't be read from two nearly parallel lines).
export const INSPECT = {
  knee: { segs: s => ['femur' + s, 'shank' + s], pts: s => ['hip' + s, 'knee' + s, 'ankle' + s], bend: s => ['femur' + s, [0, 0, -1]], name: 'Knee' },
  hip: { segs: s => ['pelvis', 'femur' + s], pts: s => ['shoulder' + s, 'hip' + s, 'knee' + s], bend: () => ['pelvis', [0, 0, 1]], name: 'Hip' },
  elbow: { segs: s => ['humerus' + s, 'forearm' + s], pts: s => ['shoulder' + s, 'elbow' + s, 'wrist' + s], bend: s => ['humerus' + s, [0, 0, 1]], name: 'Elbow' },
};
/**
 * The arc of a measured range at one joint, in world space, for drawing: points from the angle lo to hi (degrees,
 * the angle between the two ends, 180 = straight), in the joint's bending plane. Draws numbers it is given; it
 * measures nothing. null when the joint can't be placed.
 */
export function rangeArc(sol, joint, side, lo, hi, { radius = 0.13, steps = 24 } = {}) {
  const J = INSPECT[joint]; if (!J || !sol?.joints || !Number.isFinite(lo) || !Number.isFinite(hi)) return null;
  const [a, c] = J.pts(side).map(k => sol.joints[k]); if (!a || !c) return null;
  const [seg, dir] = J.bend(side), Rb = sol.R?.[seg]; if (!Rb) return null;
  const u = nrm(sub(a, c)), w = M3.mulV(Rb, dir); if (!u) return null;
  const v = nrm(sub(w, scl(u, dot(u, w)))); if (!v) return null;
  const pt = d => add(c, scl(add(scl(u, Math.cos(d * Math.PI / 180)), scl(v, Math.sin(d * Math.PI / 180))), radius));
  const [l, h] = lo <= hi ? [lo, hi] : [hi, lo];
  return { centre: c, points: Array.from({ length: steps + 1 }, (_, i) => pt(l + (h - l) * i / steps)), ends: [pt(l), pt(h)] };
}
/**
 * The thin neutral measurement line at one joint (17 Dec 2026, replaces the drawn arc): the three joint centres the
 * angle is taken between (end, joint, end), in world space. Draws the bones' own positions; it measures nothing.
 */
export function measureLine(sol, joint, side) {
  const J = INSPECT[joint]; if (!J || !sol?.joints) return null;
  const pts = J.pts(side).map(k => sol.joints[k]); return pts.every(Boolean) ? pts : null;
}
/** World point → canvas pixels with a camera from cameraFor (null behind the camera). */
export function toScreen(vp, p, w, h) {
  const x = vp[0] * p[0] + vp[4] * p[1] + vp[8] * p[2] + vp[12], y = vp[1] * p[0] + vp[5] * p[1] + vp[9] * p[2] + vp[13], q = vp[3] * p[0] + vp[7] * p[1] + vp[11] * p[2] + vp[15];
  if (q <= 1e-6) return null;
  return [(x / q + 1) / 2 * w, (1 - y / q) / 2 * h];
}

/* ---------------- Close-up, movement paths, comparison (17 Dec 2026, brief §9) ---------------- */
// Display only. None of these feeds a measurement, a score or a finding (tests/anatomy-isolation.test.mjs).
const mid = (a, b) => (a && b ? midp(a, b) : a || b || null);
/** Close-up regions: where the camera looks and how far it zooms in [J] (framing only). */
export const REGIONS = Object.freeze({
  head: { name: 'Skull and jaw', zoom: 3.2, at: sol => add(sol.W.head, [0, 0.05, 0]) },
  spine: { name: 'Spine', zoom: 1.9, at: sol => mid(sol.W.lumbar, sol.W.neck) },
  // One hand at a time: hands are often far apart (arms out, a press), and between them is only the chest.
  handL: { name: 'Left hand', zoom: 3.4, at: sol => sol.joints.wristL && add(sol.joints.wristL, M3.mulV(sol.R.forearmL, [0, -0.07, 0])) },
  handR: { name: 'Right hand', zoom: 3.4, at: sol => sol.joints.wristR && add(sol.joints.wristR, M3.mulV(sol.R.forearmR, [0, -0.07, 0])) },
  feet: { name: 'Feet', zoom: 2.6, at: sol => add(mid(sol.joints.ankleL, sol.joints.ankleR), [0, -0.04, 0.05]) },
});
/** { target, zoom } for a close-up region, or null (whole body). Follows the body as it moves. */
export function regionFocus(sol, region) {
  const R = REGIONS[region]; if (!R || !sol?.W) return null;
  const t = R.at(sol); return t ? { target: t, zoom: R.zoom } : null;
}
// Which segment a joint centre hangs from: a path point is "not measured" when that segment was held or dimmed.
const JOINT_SEG = { kneeL: 'femurL', kneeR: 'femurR', ankleL: 'shankL', ankleR: 'shankR', hipL: 'pelvis', hipR: 'pelvis', elbowL: 'humerusL', elbowR: 'humerusR', wristL: 'forearmL', wristR: 'forearmR', shoulderL: 'torso', shoulderR: 'torso' };
/**
 * Movement paths: each joint's world position on every frame (frames from the same solve the viewer uses).
 * Points from a held or not-measured segment are kept but marked est, so the drawing can leave a gap there
 * instead of drawing a path that was never recorded.
 */
export function jointPaths(manifest, frames, keys, { solve = solvePose, scale = null, poses = null } = {}) {
  // poses(i): the viewer's own chronological poses (js/replay-pose.js), so paths hold and lapse exactly as drawn.
  const out = Object.fromEntries(keys.map(k => [k, []])); let prev = null;
  frames.forEach((f, i) => {
    const sol = poses ? poses(i) : solve(manifest, f, prev, { scale }); prev = sol;
    for (const k of keys) { const p = sol.joints[k]; out[k].push(p ? { t: f.t, p, est: sol.estimated.has(JOINT_SEG[k]), ...(sol.gapBefore ? { gap: true } : {}) } : null); }
  });
  return out;
}
/** The frame of another recording at the same share of its movement (0–100%), for a matched comparison. */
export function matchFrame(frames, i, other) {
  if (!other?.length) return -1; if (frames.length < 2) return 0;
  const t0 = frames[0].t, t1 = frames.at(-1).t, share = t1 > t0 ? (frames[i].t - t0) / (t1 - t0) : 0;
  const o0 = other[0].t, o1 = other.at(-1).t, want = o0 + share * (o1 - o0);
  let best = 0; for (let j = 1; j < other.length; j++) if (Math.abs(other[j].t - want) < Math.abs(other[best].t - want)) best = j;
  return best;
}
const HELD_WORDS = [[['head', 'neck'], 'head and neck'], [['humerusL', 'humerusR'], 'upper arms'], [['forearmL', 'forearmR', 'handL', 'handR'], 'forearms and hands'],
  [['torso', 'lumbar'], 'trunk'], [['pelvis'], 'pelvis tilt'], [['femurL', 'femurR'], 'thighs'], [['shankL', 'shankR'], 'shins'], [['footL', 'footR'], 'feet']];
/** Plain words for the parts drawn held or not measured in this frame (the dimmed bones). */
export function heldWords(sol) {
  const e = sol?.estimated; if (!e?.size) return [];
  return HELD_WORDS.filter(([segs]) => segs.some(s => e.has(s))).map(([, w]) => w);
}
/** Stick lines for a comparison pose: [joint, joint] pairs drawn as a dashed outline. */
export const STICK = [['shoulderL', 'shoulderR'], ['hipL', 'hipR'], ['shoulderL', 'hipL'], ['shoulderR', 'hipR'], ['hipL', 'kneeL'], ['kneeL', 'ankleL'], ['hipR', 'kneeR'], ['kneeR', 'ankleR'],
  ['shoulderL', 'elbowL'], ['elbowL', 'wristL'], ['shoulderR', 'elbowR'], ['elbowR', 'wristR']];

/** Rig groups from the brief's highlight names (e.g. ['leg']) → segment names to tint lime. */
export function highlightSegments(groups = []) {
  if (typeof groups === 'string') groups = [groups];
  const JOINT = { knee: ['femur', 'shank'], hip: ['femur'], elbow: ['humerus', 'forearm'], shoulder: ['humerus'], ankle: ['shank', 'foot'], wrist: ['forearm', 'hand'] };
  const joint = (groups || []).flatMap(k => { const m = /^(knee|hip|elbow|shoulder|ankle|wrist)([LR])$/.exec(k); return m ? JOINT[m[1]].map(x => x + m[2]) : []; });
  if (joint.length) return joint;
  const G = { head: ['head'], spine: ['neck', 'lumbar'], trunk: ['torso', 'pelvis'], shoulder: ['torso'], arm: ['humerusL', 'humerusR', 'forearmL', 'forearmR'],
    hand: ['handL', 'handR'], leg: ['femurL', 'femurR', 'shankL', 'shankR'], foot: ['footL', 'footR'], hip: ['pelvis', 'femurL', 'femurR'], knee: ['femurL', 'femurR', 'shankL', 'shankR'] };
  return [...new Set((groups || []).flatMap(k => G[k] || (SEGMENT_RIG[k] ? [k] : [])))];
}
