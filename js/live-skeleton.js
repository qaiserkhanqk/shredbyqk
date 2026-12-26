// Live skeleton over the person on camera: the placement maths (live skeleton brief, 26 Dec 2026). Display only.
//
// It answers one question per camera frame: where does each bone group go in THIS picture? Everything is worked out in
// the picture's own pixels, so there is no floor, no ankle recentring (that is js/skeleton3d.js finishPose, for the
// replay) and no template: a jump, a sideways step or lying down moves the bones because the person moved.
//
//  1. Scale: pixels per metre from the pose model's own 3D points against the same points in the picture.
//  2. Lengths: thigh, shin, arms, trunk and widths are medians over many good frames, in session memory only, bounded
//     against the reference skeleton. A bone is never stretched to reach a joint on one frame.
//  3. Placement: each limb starts at its joint and points at the tracked joint. When it looks shorter than its known
//     length it must be tilted in depth, so depth = ±√(length² − seen²) (scaled orthographic, Taylor 2000); the pose
//     model's 3D point only picks the sign. The end of the bone then lands on the tracked joint unless something is wrong.
//  4. Checks: what is left between the drawn joint and the tracked one is a real error. Too big, not seen, out of the
//     picture, the far limb in a side view, a swapped leg or a jump to another body: that part is hidden at once.
//
// These errors are against the tracker's own points. They say the drawing follows the tracker, not that the tracker is
// right about the person. Nothing here is returned to counting, scoring, rehab or plans (tests/anatomy-isolation).
// Never writes to the points it is given. Pure: no DOM, clock or storage. Tests: tests/live-skeleton.test.mjs.
// Numbers marked [J] are our judgement for drawing, not measurement limits.

export const LS = Object.freeze({
  VIS_ON: 0.6, VIS_OFF: 0.5, //   [J] a joint must be clearly seen to appear, and goes as soon as it drops under 0.5
  VIS_FAR: 0.8, //                [J] the far arm or leg in a side view sits behind the body: only when very clear
  VIS_CAL: 0.7, //                [J] frames used to learn lengths
  ERR_ON: 0.12, ERR_OFF: 0.17, // [J] joint error allowed, as a share of trunk length
  CAL_MIN: 8, CAL_MAX: 90, //     [J] frames before a length is used; then it is fixed for the session
  SETTLE: 6, RESETTLE: 4, //      [J] good frames in a row before anything is drawn, and after a loss
  GAP_MS: 400, //                 [J] longer without a frame: settle again
  STALE_MS: 250, //               [J] the picture is cleared this long after the last pose
  WORLD_HOLD_MS: 300, //          [J] native preview: how long the last 3D points may lend depth to newer 2D ones
  FADE_MS: 140, SHOW_AFTER_MS: 90,
});
/** What is drawn: the whole skeleton (QK, 26 Dec 2026: "exactly like the video", which shows the skull and the hands). */
export const LIVE_SEGS = Object.freeze(['head', 'neck', 'handL', 'handR', 'footL', 'footR', 'pelvis', 'lumbar', 'torso', 'humerusL', 'humerusR', 'forearmL', 'forearmR', 'femurL', 'femurR', 'shankL', 'shankR']);
/** How fast a body can cross the picture, in trunk lengths a second [J]. Faster than this is another person or a slip. */
export const MAX_SPEED = Object.freeze({ workout: 6, rehab: 5, sport: 18, running: 24, native: 24 });

const PAIRS = { thigh: [[23, 25], [24, 26]], shin: [[25, 27], [26, 28]], upperArm: [[11, 13], [12, 14]], forearm: [[13, 15], [14, 16]] };
const SCALE_PAIRS = [[11, 12], [23, 24], [11, 23], [12, 24], [11, 24], [12, 23], ...Object.values(PAIRS).flat()];
const USED = [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28];
const ENDS = [0, 7, 8, 17, 18, 19, 20, 29, 30, 31, 32], ALL = [...USED, ...ENDS]; // nose, ears, knuckles, heels and toes: only for the skull, hands and feet
const LIMBS = [ // name, parent, joints, length group, body side
  ['humerusL', 'torso', 11, 13, 'upperArm', 'L'], ['forearmL', 'humerusL', 13, 15, 'forearm', 'L'], ['humerusR', 'torso', 12, 14, 'upperArm', 'R'], ['forearmR', 'humerusR', 14, 16, 'forearm', 'R'],
  ['femurL', 'pelvis', 23, 25, 'thigh', 'L'], ['shankL', 'femurL', 25, 27, 'shin', 'L'], ['femurR', 'pelvis', 24, 26, 'thigh', 'R'], ['shankR', 'femurR', 26, 28, 'shin', 'R'],
];

/* ---------- small maths: vectors, and 3×3 as [x, y, z] columns ---------- */
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const scl = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = a => Math.hypot(a[0], a[1], a[2]);
const unit = a => { const l = len(a); return l > 1e-9 ? scl(a, 1 / l) : null; };
const mid = (a, b) => scl(add(a, b), 0.5);
const mulV = (m, v) => add(add(scl(m[0], v[0]), scl(m[1], v[1])), scl(m[2], v[2]));
const T = m => [[m[0][0], m[1][0], m[2][0]], [m[0][1], m[1][1], m[2][1]], [m[0][2], m[1][2], m[2][2]]];
const mul = (a, b) => b.map(c => mulV(a, c));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
const median = a => { const b = [...a].sort((x, y) => x - y); return b.length ? b[b.length >> 1] : null; };
const quant = (a, q) => { const b = [...a].sort((x, y) => x - y); return b.length ? b[Math.min(b.length - 1, Math.floor(q * b.length))] : null; };
/** Axes from an exact up (y) and a hint for sideways (x); from an exact sideways and a hint for up. */
const axesY = (y, xh) => { const Y = unit(y); if (!Y) return null; const X = unit(sub(xh, scl(Y, dot(Y, xh)))); return X && [X, Y, crs(X, Y)]; };
const axesX = (x, yh) => { const X = unit(x); if (!X) return null; const Y = unit(sub(yh, scl(X, dot(X, yh)))); return Y && [X, Y, crs(X, Y)]; };
/** v turned by the smallest rotation that takes unit a to unit b. */
function turn(v, a, b) {
  const k = crs(a, b), c = dot(a, b);
  if (c < -0.9999) return v;
  return add(add(scl(v, c), crs(k, v)), scl(k, dot(k, v) / (1 + c)));
}

/** The reference skeleton's own lengths (metres) from models/skeleton/manifest.json. */
export function modelLengths(J) {
  const d = (a, b) => len(sub(J[a], J[b])), two = (a, b) => (d(a + 'L', b + 'L') + d(a + 'R', b + 'R')) / 2;
  return { thigh: two('hip', 'knee'), shin: two('knee', 'ankle'), upperArm: two('shoulder', 'elbow'), forearm: two('elbow', 'wrist'),
    trunk: len(sub(mid(J.hipL, J.hipR), mid(J.shoulderL, J.shoulderR))), shoulders: d('shoulderL', 'shoulderR'), hips: d('hipL', 'hipR') };
}

const visOf = p => (p ? p.v ?? p.visibility ?? 0 : 0);
const okXY = p => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
const okW = p => !!p && Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z);

/**
 * A tracker for one camera session. push(px, t, { w, h }) takes the same landmarks the coach reads (pixels, with
 * px.world in metres) and returns what to draw, or null when the frame brings nothing new (the same picture again, an
 * old time). { ok, reason, segs: { name: { mat, alpha, err } }, hidden: { name: why }, joints, scale, trunkPx }.
 */
export function createTracker(manifest, { path = 'workout' } = {}) {
  const J = manifest.joints, M = modelLengths(J), seg = Object.fromEntries(manifest.segments.map(s => [s.name, s]));
  const rest = { pelvis: axesX(sub(J.hipL, J.hipR), sub(mid(J.shoulderL, J.shoulderR), mid(J.hipL, J.hipR))), torso: axesX(sub(J.shoulderL, J.shoulderR), sub(mid(J.shoulderL, J.shoulderR), mid(J.hipL, J.hipR))) };
  const maxSpeed = MAX_SPEED[path] || MAX_SPEED.workout;
  let st, clock = -Infinity, seenRaw = null; // the clock and the last picture outlive a loss, so an old or repeated frame never counts
  const fresh = (keep = {}) => ({ lastT: null, raw: null, seen: {}, pts: {}, s: null, sign: {}, axis: {}, show: {}, settled: 0, need: LS.SETTLE, world: null, centre: null, wide: null, legsBad: 0, obs: {}, seen2d: {}, fixed: {}, ...keep });
  st = fresh();
  const drop = (reason, forget = false) => { const { obs, seen2d, fixed } = st; st = fresh(forget ? { need: LS.RESETTLE } : { obs, seen2d, fixed, need: LS.RESETTLE }); return { ok: false, reason, segs: {}, hidden: {} }; };

  function lengths() { // metres, bounded against the reference skeleton; null until enough good frames
    const own = {};
    for (const k of Object.keys(M)) {
      if (st.fixed[k]) { own[k] = st.fixed[k]; continue; }
      const o = st.obs[k]; if (!o || o.length < LS.CAL_MIN) continue;
      let v = median(o); const far = st.seen2d[k]?.length >= LS.CAL_MIN ? quant(st.seen2d[k], 0.9) : 0; // a limb is never shorter than it has clearly looked
      if (far > v) v = Math.min(far, v * 1.15);
      own[k] = v; if (o.length >= LS.CAL_MAX) st.fixed[k] = v;
    }
    const ks = Object.keys(own); if (!ks.length) return null;
    const body = clamp(median(ks.map(k => own[k] / M[k])), 0.55, 1.4), out = { body };
    for (const k of Object.keys(M)) out[k] = own[k] ? clamp(own[k], M[k] * body * 0.8, M[k] * body * 1.25) : null;
    return out;
  }

  function push(px, t, { w = Infinity, h = Infinity } = {}) {
    if (!px || px.length < 29 || !Number.isFinite(t)) return null;
    if (t <= clock) return null; // a late answer about an older picture
    if (seenRaw && USED.every(i => px[i]?.x === seenRaw[i]?.x && px[i]?.y === seenRaw[i]?.y)) return null; // the same picture again: no new evidence
    const dt = st.lastT == null ? null : t - st.lastT;
    if (dt != null && dt > LS.GAP_MS) drop('gap');
    const prevRaw = st.raw, live = st.lastT != null;
    const raw = {}; for (const i of ALL) raw[i] = okXY(px[i]) ? { x: px[i].x, y: px[i].y } : null;
    st.raw = seenRaw = raw; st.lastT = clock = t;

    // Seen: clear enough, and inside the picture (the pose model guesses joints outside it).
    const mx = (Number.isFinite(w) ? w : 0) * 0.01, my = (Number.isFinite(h) ? h : 0) * 0.01, seen = {};
    for (const i of ALL) {
      const p = px[i], inside = okXY(p) && p.x >= -mx && p.y >= -my && p.x <= w + mx && p.y <= h + my;
      seen[i] = inside && visOf(p) >= (st.seen[i] ? LS.VIS_OFF : LS.VIS_ON);
    }
    st.seen = seen;

    // 3D points: this frame's, or (native preview) the last ones for a moment.
    const has = px.world && USED.some(i => okW(px.world[i]) && (px.world[i].x || px.world[i].y || px.world[i].z));
    if (has) st.world = { t, p: Object.fromEntries(ALL.map(i => [i, okW(px.world[i]) ? [px.world[i].x, -px.world[i].y, -px.world[i].z] : null])) };
    const W = st.world && t - st.world.t <= LS.WORLD_HOLD_MS ? st.world.p : null;
    if (!W) return drop('no-3d');

    // Scale: pixels per metre, a weighted median over the clearly seen pairs.
    let s = st.s;
    if (has) {
      const r = [];
      for (const [a, b] of SCALE_PAIRS) {
        if (!seen[a] || !seen[b] || !W[a] || !W[b]) continue;
        const m = Math.hypot(W[a][0] - W[b][0], W[a][1] - W[b][1]); if (m < 0.1) continue;
        r.push([Math.hypot(raw[a].x - raw[b].x, raw[a].y - raw[b].y) / m, m]);
      }
      if (r.length < 2) return drop('not-seen');
      r.sort((x, y) => x[0] - y[0]); const half = r.reduce((q, x) => q + x[1], 0) / 2; let acc = 0, now = r[0][0];
      for (const [v, m] of r) { acc += m; now = v; if (acc >= half) break; }
      if (!(now > 1)) return drop('not-seen');
      if (s && live && Math.abs(Math.log(now / s)) > 0.3 + 2 * dt / 1000) return drop('other-body', true); // suddenly much bigger or smaller
      s = s && dt ? s + (now - s) * (1 - Math.exp(-dt / 120)) : now;
    }
    if (!s) return drop('not-seen');
    st.s = s;

    // Same body? The middle of the seen trunk cannot jump further than a body can move.
    const tr = [11, 12, 23, 24].filter(i => seen[i]), use = tr.length ? tr : USED.filter(i => seen[i]);
    if (use.length < 2) return drop('not-seen');
    const L0 = lengths(), trunkPx = (L0?.trunk || M.trunk * (L0?.body || 1)) * s;
    if (st.centre && dt) {
      const same = use.filter(i => st.centre[i]);
      if (same.length >= 2) {
        const mv = Math.hypot(...['x', 'y'].map(k => same.reduce((q, i) => q + raw[i][k] - st.centre[i][k], 0) / same.length)) / trunkPx;
        if (mv > 0.35 + maxSpeed * dt / 1000) return drop('other-body', true);
      }
    }
    st.centre = Object.fromEntries(use.map(i => [i, raw[i]]));
    // Left and right swapped: a clearly front-on or back-on body cannot flip between two frames.
    const wide = seen[11] && seen[12] ? (raw[11].x - raw[12].x) / trunkPx : null;
    if (wide != null && st.wide && Math.abs(wide) > 0.35 && Math.abs(st.wide.v) > 0.35 && Math.sign(wide) !== Math.sign(st.wide.v) && t - st.wide.t < 250) return drop('sides-swapped');
    if (wide != null) st.wide = { v: wide, t };
    // Swapped legs in a side view: each knee and ankle lands where the other one was.
    if (prevRaw && dt && dt <= 170 && [25, 26, 27, 28].every(i => seen[i] && prevRaw[i])) {
      const D = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), stay = D(raw[25], prevRaw[25]) + D(raw[26], prevRaw[26]) + D(raw[27], prevRaw[27]) + D(raw[28], prevRaw[28]);
      const cross = D(raw[25], prevRaw[26]) + D(raw[26], prevRaw[25]) + D(raw[27], prevRaw[28]) + D(raw[28], prevRaw[27]);
      if (stay > 0.8 * trunkPx && cross < 0.4 * stay) { st.legsBad = LS.SETTLE; delete st.axis.femurL; delete st.axis.femurR; }
    }
    const legsBad = st.legsBad > 0; if (legsBad) st.legsBad--;

    // Learn lengths from clear frames only.
    if (has) {
      const note = (k, a, b) => {
        if (st.fixed[k] || !W[a] || !W[b] || visOf(px[a]) < LS.VIS_CAL || visOf(px[b]) < LS.VIS_CAL || !seen[a] || !seen[b]) return;
        const v = len(sub(W[a], W[b])); if (v > 0.03 && v < 1.2) (st.obs[k] ||= []).push(v);
        (st.seen2d[k] ||= []).push(Math.hypot(raw[a].x - raw[b].x, raw[a].y - raw[b].y) / s);
      };
      for (const [k, ps] of Object.entries(PAIRS)) for (const [a, b] of ps) note(k, a, b);
      if ([11, 12, 23, 24].every(i => seen[i] && W[i] && visOf(px[i]) >= LS.VIS_CAL) && !st.fixed.trunk) {
        (st.obs.trunk ||= []).push(len(sub(mid(W[11], W[12]), mid(W[23], W[24]))));
        (st.seen2d.trunk ||= []).push(Math.hypot(raw[11].x + raw[12].x - raw[23].x - raw[24].x, raw[11].y + raw[12].y - raw[23].y - raw[24].y) / 2 / s);
      }
      for (const [k, a, b] of [['shoulders', 11, 12], ['hips', 23, 24]]) if (!st.fixed[k] && seen[a] && seen[b] && W[a] && W[b] && visOf(px[a]) >= LS.VIS_CAL && visOf(px[b]) >= LS.VIS_CAL) (st.obs[k] ||= []).push(len(sub(W[a], W[b])));
    }
    const L = lengths();
    st.settled++;
    if (!L || st.settled < st.need) return { ok: false, reason: 'settling', segs: {}, hidden: {} };

    // Steady points: a One-Euro filter on each joint, timed by the frames themselves. Fast movement passes almost untouched.
    const P = {}, U = L.body * s;
    for (const i of ALL) {
      if (!seen[i]) { delete st.pts[i]; P[i] = null; continue; }
      const v = [raw[i].x, -raw[i].y, W[i] ? W[i][2] * s : 0], o = st.pts[i];
      if (!o || !dt) { st.pts[i] = { v, d: [0, 0, 0] }; P[i] = v; continue; }
      const sec = dt / 1000, al = fc => 1 / (1 + 1 / (2 * Math.PI * fc * sec)), ad = al(4);
      const d = o.d.map((q, k) => q + ad * ((v[k] - o.v[k]) / sec - q)), sp = Math.hypot(d[0], d[1]) / (M.trunk * U), a = al(4 + 14 * sp);
      const nv = o.v.map((q, k) => q + a * (v[k] - q)); st.pts[i] = { v: nv, d }; P[i] = nv;
    }
    const tol = trunkPx, errOf = (p, i) => Math.hypot(p[0] - raw[i].x, p[1] + raw[i].y) / tol;

    /** A limb of fixed length from a root towards a tracked joint; depth from foreshortening, its sign from the 3D points. */
    const reach = (key, root, to, length, dz) => {
      const dx = to[0] - root[0], dy = to[1] - root[1], m = Math.hypot(dx, dy);
      if (!(m > 1e-6) && !(length > 0)) return null;
      if (Math.abs(dz) > 0.12 * length || !st.sign[key]) st.sign[key] = dz < 0 ? -1 : 1;
      if (m >= length) return [dx / m, dy / m, 0];
      return [dx / length, dy / length, st.sign[key] * Math.sqrt(1 - (m / length) ** 2)];
    };
    const out = {}, why = {}, err = {}, X = {}, at = {};
    const put = (name, R, k, pivot, where) => { // rest space → picture space
      const c = R.map((col, i) => scl(col, k[i]));
      const RK = mul(c, T(restOf[name])), t0 = sub(where, mulV(RK, pivot));
      out[name] = { m: RK, t: t0 }; return p => add(mulV(RK, p), t0);
    };
    const restOf = { pelvis: rest.pelvis, torso: rest.torso };

    /* Trunk */
    const hips = P[23] && P[24], shs = P[11] && P[12];
    const hipMid = hips ? mid(P[23], P[24]) : null, sho = shs ? mid(P[11], P[12]) : null;
    let place = {}, up = null;
    if (hips && shs) {
      const Lt = (L.trunk || M.trunk * L.body) * s, d = reach('trunk', hipMid, sho, Lt, sho[2] - hipMid[2]);
      up = d; const short = Math.max(0, Math.hypot(sho[0] - hipMid[0], sho[1] - hipMid[1]) - Lt) / tol;
      const base = [hipMid[0], hipMid[1], 0], top = [sho[0], sho[1], d[2] * Lt];
      const wH = clamp((L.hips || M.hips * L.body) / (M.hips * L.body), 0.9, 1.25), wS = clamp((L.shoulders || M.shoulders * L.body) / (M.shoulders * L.body), 0.85, 1.25);
      const Rp = axesX(sub(P[23], P[24]), d), Rt = axesX(sub(P[11], P[12]), d);
      if (Rp && Rt) {
        place.pelvis = put('pelvis', Rp, [U * wH, U, U], mid(J.hipL, J.hipR), base);
        place.torso = put('torso', Rt, [U * wS, Lt / M.trunk, U], mid(J.shoulderL, J.shoulderR), top);
        X.pelvis = Rp[0]; X.torso = Rt[0];
        err.pelvis = short + (errOf(place.pelvis(J.hipL), 23) + errOf(place.pelvis(J.hipR), 24)) / 2;
        err.torso = short + (errOf(place.torso(J.shoulderL), 11) + errOf(place.torso(J.shoulderR), 12)) / 2;
        // The lower back bridges the two; it may only bend, not stretch far.
        const A = place.pelvis(seg.lumbar.pivot), B = place.torso(seg.torso.pivot), rd = sub(seg.torso.pivot, seg.lumbar.pivot), k = len(sub(B, A)) / (len(rd) * U);
        restOf.lumbar = axesY(rd, [1, 0, 0]);
        const Rl = axesY(sub(B, A), add(Rp[0], Rt[0]));
        if (Rl && k > 0.6 && k < 1.6) { place.lumbar = put('lumbar', Rl, [U, k * U, U], seg.lumbar.pivot, A); err.lumbar = Math.max(err.pelvis, err.torso); } else why.lumbar = 'fit';
      }
    } else if (shs) { // hips out of the picture (a close shoulder check): the rib cage hangs square from the shoulder line
      const side = unit([P[11][0] - P[12][0], P[11][1] - P[12][1], P[11][2] - P[12][2]]);
      if (side && Math.abs(side[1]) < 0.42) {
        up = unit(sub([0, 1, 0], scl(side, side[1]))); const Rt = axesX(side, up);
        place.torso = put('torso', Rt, [U * clamp((L.shoulders || M.shoulders * L.body) / (M.shoulders * L.body), 0.85, 1.25), U, U], mid(J.shoulderL, J.shoulderR), [sho[0], sho[1], 0]);
        X.torso = Rt[0]; err.torso = (errOf(place.torso(J.shoulderL), 11) + errOf(place.torso(J.shoulderR), 12)) / 2;
      }
      why.pelvis = why.lumbar = 'not-seen';
    }
    for (const n of ['pelvis', 'lumbar', 'torso']) if (!place[n]) why[n] ||= 'not-seen';

    /* Which side is nearer, when side-on */
    const sideOn = hips && shs && Math.abs(P[11][0] - P[12][0]) < 0.5 * (L.shoulders || M.shoulders * L.body) * s;
    const near = sideOn ? ((P[11][2] + P[23][2]) >= (P[12][2] + P[24][2]) ? 'L' : 'R') : null;

    /* Limbs, from the trunk outwards */
    const joints = {};
    for (const [name, parent, a, b, grp, sd] of LIMBS) {
      const Lm = (L[grp] || M[grp] * L.body) * s, limb = grp === 'thigh' || grp === 'shin' ? 'leg' : 'arm';
      if (!P[a] || !P[b]) { why[name] = 'not-seen'; continue; }
      if (limb === 'leg' && legsBad) { why[name] = 'legs-swapped'; continue; }
      const socket = place[parent] && !['humerusL', 'humerusR', 'femurL', 'femurR'].includes(parent) ? place[parent](J[(limb === 'leg' ? 'hip' : 'shoulder') + sd]) : at[parent];
      const root = socket || [P[a][0], P[a][1], P[a][2] - (hipMid ? hipMid[2] : 0)];
      const dz = W[a] && W[b] ? (W[b][2] - W[a][2]) * s : 0, dir = reach(name, root, P[b], Lm, dz); if (!dir) { why[name] = 'fit'; continue; }
      const end = add(root, scl(dir, Lm)); at[name] = end;
      err[name] = Math.max(errOf(root, a), errOf(end, b));
      joints[name] = { root, end };
      // Sideways axis: from the bend of the knee or elbow when it is bent, else carried over from the part above.
      const S = seg[name], rd = unit(sub(S.to, S.pivot));
      const from = X[parent] && (parent === 'pelvis' || parent === 'torso') ? turn(X[parent], unit(scl(up, -1)), dir) : X[parent] || st.axis[name] || [Math.sign((W[23]?.[0] ?? 0) - (W[24]?.[0] ?? 0) || (W[11]?.[0] ?? 0) - (W[12]?.[0] ?? 0)) || 1, 0, 0];
      let ax = from;
      const upper = grp === 'thigh' || grp === 'upperArm';
      if (upper) {
        const c = LIMBS.find(q => q[1] === name), Lc = (L[c[4]] || M[c[4]] * L.body) * s;
        if (P[c[3]]) {
          const dzc = W[c[2]] && W[c[3]] ? (W[c[3]][2] - W[c[2]][2]) * s : 0, dc = reach(c[0], end, P[c[3]], Lc, dzc), hx = dc && crs(dir, dc), bend = hx ? Math.atan2(len(hx), dot(dir, dc)) * 180 / Math.PI : 0;
          const hinge = hx && unit(scl(hx, grp === 'thigh' ? 1 : -1)); // a knee folds back, an elbow folds forward
          if (hinge && dot(hinge, unit(from)) > (grp === 'thigh' ? -0.1 : -0.75)) { const k = smooth(12, 40, bend); ax = add(scl(unit(from), 1 - k), scl(hinge, k)); }
        }
        const o = st.axis[name]; if (o && dt) { const k = 1 - Math.exp(-dt / 70), v = unit(add(scl(o, 1 - k), scl(unit(ax) || o, k))); if (v) ax = v; }
        st.axis[name] = unit(ax) || from;
      }
      X[name] = unit(ax) || from;
      restOf[name] = axesY(scl(rd, -1), [1, 0, 0]);
      const R = axesY(scl(dir, -1), X[name]); if (!R) { why[name] = 'fit'; continue; }
      const k = Lm / len(sub(S.to, S.pivot));
      place[name] = put(name, R, [k, k, k], S.pivot, root);
      if (sideOn && sd !== near && Math.min(visOf(px[a]), visOf(px[b])) < LS.VIS_FAR) why[name] = 'far-side';
    }

    /* Skull, neck, hands and feet: each rides on the part it is joined to and turns with its own points. A hand is one
       piece: the pose model gives the knuckles, not the fingers. */
    const steady = (k, v) => { const o = st.axis[k], u = unit(v); if (!u) return o || null; const q = o && dt ? unit(add(scl(o, Math.exp(-dt / 70)), scl(u, 1 - Math.exp(-dt / 70)))) : u; return (st.axis[k] = q || u); };
    if (raw[0] && seen[0] && (seen[7] || seen[8]) && P[0] && raw[7] && raw[8] && W[0] && W[7] && W[8]) {
      const em = mid(J.earL, J.earR), ew = mid(W[7], W[8]), ax = (x, z) => { const X = unit(x), Z = X && unit(sub(z, scl(X, dot(X, z)))); return Z && [X, crs(Z, X), Z]; };
      const x = steady('headX', sub(W[7], W[8])), z = steady('headZ', sub(W[0], ew)), Rh = x && z && ax(x, z); restOf.head = ax(sub(J.earL, J.earR), sub(J.nose, em));
      const pt = i => (P[i] || [raw[i].x, -raw[i].y, 0]), c = scl(add(add(pt(0), pt(7)), pt(8)), 1 / 3), base = place.torso ? place.torso(seg.neck.pivot)[2] : 0, sh = W[11] && W[12] ? mid(W[11], W[12]) : null;
      if (Rh) {
        place.head = put('head', Rh, [U, U, U], scl(add(add(J.nose, J.earL), J.earR), 1 / 3), [c[0], c[1], base + (sh ? (W[0][2] + 2 * ew[2]) / 3 - sh[2] : 0) * s]);
        err.head = (errOf(place.head(J.nose), 0) + errOf(place.head(J.earL), 7) + errOf(place.head(J.earR), 8)) / 3;
      }
    }
    if (place.head && place.torso) { // the neck bridges the two, like the lower back
      const A = place.torso(seg.neck.pivot), B = place.head(seg.head.pivot), rd = sub(seg.head.pivot, seg.neck.pivot), k = len(sub(B, A)) / (len(rd) * U), Rn = axesY(sub(B, A), add(X.torso, st.axis.headX));
      restOf.neck = axesY(rd, [1, 0, 0]);
      if (Rn && k > 0.45 && k < 1.9) { place.neck = put('neck', Rn, [U, k * U, U], seg.neck.pivot, A); err.neck = Math.max(err.head, err.torso); } else why.neck = 'fit';
    }
    for (const [sd, wr, ix, pk, an, he, to] of [['L', 15, 19, 17, 27, 29, 31], ['R', 16, 20, 18, 28, 30, 32]]) {
      const hand = 'hand' + sd, foot = 'foot' + sd, arm = 'forearm' + sd, leg = 'shank' + sd;
      if (P[wr] && P[ix] && P[pk] && at[arm]) {
        const S = seg[hand], rd = sub(S.to, S.pivot), end = mid(P[ix], P[pk]), dz = W[wr] && W[ix] && W[pk] ? ((W[ix][2] + W[pk][2]) / 2 - W[wr][2]) * s : 0, dir = reach(hand, at[arm], end, len(rd) * U, dz);
        const across = W[ix] && W[pk] ? steady(hand, sub(W[ix], W[pk])) : null, R = dir && axesY(scl(dir, -1), across || X[arm]);
        restOf[hand] = axesY(scl(rd, -1), sub(J['index' + sd], J['pinky' + sd]));
        if (R) { place[hand] = put(hand, R, [U, U, U], S.pivot, at[arm]); err[hand] = Math.hypot(place[hand](S.to)[0] - end[0], place[hand](S.to)[1] - end[1]) / tol * 0.7; if (why[arm] === 'far-side') why[hand] = 'far-side'; }
      }
      if (P[he] && P[to] && at[leg] && !legsBad) {
        const S = seg[foot], rd = sub(J['toe' + sd], J['heel' + sd]), dir = reach(foot, P[he], P[to], len(rd) * U, W[he] && W[to] ? (W[to][2] - W[he][2]) * s : 0), upL = unit(sub(joints[leg].root, at[leg]));
        const R = dir && upL && axesY(dir, upL); restOf[foot] = axesY(rd, unit(sub(J['knee' + sd], J['ankle' + sd])));
        if (R) { place[foot] = put(foot, R, [U, U, U], S.pivot, at[leg]); err[foot] = errOf(place[foot](J['toe' + sd]), to) * 0.7; if (why[leg] === 'far-side') why[foot] = 'far-side'; }
      }
    }

    /* Show, or hide at once */
    const segs = {}, hidden = {};
    for (const n of [...LIVE_SEGS].sort((a, b) => /^(hand|foot)/.test(a) - /^(hand|foot)/.test(b))) { // limbs before the hands and feet that hang on them
      const q = (st.show[n] ||= { on: false, since: null, want: null });
      const parent = /^hand/.test(n) ? 'forearm' + n.slice(-1) : /^foot/.test(n) ? 'shank' + n.slice(-1) : LIMBS.find(l => l[0] === n)?.[1], limbParent = parent && parent !== 'pelvis' && parent !== 'torso' ? parent : null;
      const reason = why[n] || (!place[n] ? 'not-seen' : !(err[n] <= (q.on ? LS.ERR_OFF : LS.ERR_ON)) ? 'fit' : limbParent && hidden[limbParent] && hidden[limbParent] !== 'settling' ? hidden[limbParent] : null);
      if (reason) { q.on = false; q.want = null; hidden[n] = reason; continue; }
      if (q.want == null) q.want = t;
      if (!q.on && t - q.want >= LS.SHOW_AFTER_MS) { q.on = true; q.since = t; }
      if (!q.on) { hidden[n] = 'settling'; continue; }
      const { m, t: tt } = out[n], mat = new Float32Array([...m[0], 0, ...m[1], 0, ...m[2], 0, ...tt, 1]);
      if (!mat.every(Number.isFinite)) { q.on = false; hidden[n] = 'fit'; continue; }
      segs[n] = { mat, alpha: clamp((t - q.since) / LS.FADE_MS, 0.15, 1), err: err[n] };
    }
    return { ok: Object.keys(segs).length > 0, reason: Object.keys(segs).length ? null : 'hidden', t, segs, hidden, scale: s, trunkPx, sideOn: !!sideOn, near, joints };
  }
  return { push, reset: () => { st = fresh(); clock = -Infinity; seenRaw = null; }, lengths, get settled() { return st.settled >= st.need; } };
}

/** Pixels → clip space for a w × h picture. Depth keeps nearer parts in front; there is no camera, floor or orbit. */
export function pixelProjection(w, h, scale) {
  const r = 2.2 * scale; // metres of depth either side [J]
  return new Float32Array([2 / w, 0, 0, 0, 0, 2 / h, 0, 0, 0, 0, -1 / r, 0, -1, 1, 0, 1]);
}
/** The picture's rectangle inside a box with object-fit: contain, and a picture point → box point (mirrored once if asked). */
export function containRect(w, h, bw, bh) { const k = Math.min(bw / w, bh / h); return { x: (bw - w * k) / 2, y: (bh - h * k) / 2, w: w * k, h: h * k, k }; }
export function toBox(p, w, h, bw, bh, mirror = false) { const r = containRect(w, h, bw, bh), x = r.x + p.x * r.k; return { x: mirror ? bw - x : x, y: r.y + p.y * r.k }; }

/**
 * Is what is on screen still fresh? now and at: the same clock (performance.now). Held here so the clearing rule is
 * tested without a browser: no new pose for STALE_MS means nothing is drawn.
 */
export const isStale = (now, at) => at == null || now - at > LS.STALE_MS;

/**
 * Keeping up: drop drawing detail first, then the layer, and never the camera or the counting. push(poseGapMs, drawMs)
 * → 'full' | 'light' (no muscles, smaller picture) | 'off'. Works on the middle of the last 40 frames [J].
 */
export function createPace() {
  const gaps = [], draws = []; let level = 'full', n = 0;
  return {
    push(gap, draw) {
      if (Number.isFinite(gap)) { gaps.push(gap); if (gaps.length > 40) gaps.shift(); }
      if (Number.isFinite(draw)) { draws.push(draw); if (draws.length > 40) draws.shift(); }
      if (++n < 30 || gaps.length < 20) return level;
      const g = median(gaps), d = median(draws) || 0;
      if (g > 170) { if (level !== 'off') { level = level === 'full' ? 'light' : 'off'; n = 0; } }
      else if (d > 12 && level === 'full') { level = 'light'; n = 0; }
      return level;
    },
    get level() { return level; }, reset() { gaps.length = draws.length = 0; n = 0; level = 'full'; },
  };
}
