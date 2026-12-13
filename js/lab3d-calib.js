// 3D Lab calibration: work out where the cameras really were, instead of assuming 90° apart and level.
//
// The old method (lab3d.js reconstructMulti) treats the side camera as exactly side-on and the second camera as exactly
// 90° round and level. Real tripods are rarely there. This file solves, from the video itself:
//  - the angle between the two cameras about the vertical (30°–150° supported; 90° is the classic setup),
//  - each camera's tilt (pitch, from the phone's gravity sensor when the phone recorded it; level otherwise),
//  - each camera's roll (gravity sensor, or the standing body's vertical line when there's no sensor reading),
//  - each camera's scale (the athlete's height) and its rough distance.
// Two sources, best first:
//  1. A printed board (8 × 6 squares of 3 cm, 7 × 5 inner corners) seen by both cameras at the start: each camera's
//     pose comes from the board's corners (homography), like a lab calibration wand, on a smaller scale.
//  2. The body: 2 seconds standing still at the start of the clip, arms slightly out. In that pose the hip and
//     shoulder lines are square to the feet and the face, so only one camera angle makes them square in 3D. A small
//     search over the camera angle finds it. Over the movement, bones should keep their length and left should match
//     right: a lighter second check. (On the synthetic athlete the movement alone did not pin the angle down: camera
//     perspective changes bone lengths more than a wrong angle does. So without the still pose it falls back.)
// If neither is usable it falls back to the old method and says so. Everything is an estimate: coaching and screening
// grade, not a lab. Tested on a synthetic athlete filmed by virtual pinhole cameras (tests/lab3d.test.mjs).
import { resample, facingSign, reconstructMulti, LANDMARK as L, MIN_VIS_3D } from './lab3d.js';

const RAD = Math.PI / 180, DEG = 180 / Math.PI;
const median = a => { const s = a.filter(Number.isFinite).sort((x, y) => x - y); return s.length ? s[s.length >> 1] : NaN; };
const KEYS = [0, 7, 8, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32];
const BONES = [[11, 13], [13, 15], [12, 14], [14, 16], [23, 25], [25, 27], [24, 26], [26, 28], [11, 12], [23, 24], [11, 23], [12, 24]];
const PAIRS = [[0, 2], [1, 3], [4, 6], [5, 7], [10, 11]]; // left/right bone pairs (indices into BONES)
const LEFT = i => i >= 11 && i % 2 === 1, RIGHT = i => i >= 12 && i % 2 === 0;
// Where each camera stands round the athlete (degrees about the vertical; 0 = in front, -90 = athlete's right side).
const AZ = { front: 0, back: 180, sideR: -90, sideL: 90 };

/* ---------- 1. The still calibration pose ---------- */
/**
 * The still pose (standing, arms slightly out; asked for 2 s, 1.5 s is enough) near the start. frames: one camera, resampled at hz.
 * Returns { i0, i1, t0, t1, motion } (frame indices, inclusive) or null when nobody stood still long enough.
 * Still = the key joints' spread is under 1.2% of the body's height over the window; standing = the body is near its
 * full height (so a paused squat doesn't count).
 */
export function findStill(frames, { hz = 60, sec = 1.5, within = 8, w = 1, h = 1 } = {}) {
  const n = Math.round(sec * hz), last = Math.min(frames.length, Math.round(within * hz));
  if (frames.length < n) return null;
  const ext = f => Math.abs((f.lm[L.lAn].y + f.lm[L.rAn].y) / 2 - f.lm[L.nose].y);
  const tall = Math.max(...frames.map(ext));
  if (!(tall > 0)) return null;
  const J = [0, 11, 12, 15, 16, 23, 24, 25, 26, 27, 28];
  // Pose trackers jitter by a pixel or two even on a still person, so stillness is the spread (standard deviation) of
  // each joint, not its full range.
  let best = null;
  for (let s = 0; s + n <= last; s += Math.max(1, Math.round(hz / 10))) {
    let sum = 0, low = Infinity;
    for (const j of J) {
      let mx = 0, my = 0, qx = 0, qy = 0;
      for (let i = s; i < s + n; i++) { const p = frames[i].lm[j], x = p.x * w, y = p.y * h; mx += x; my += y; qx += x * x; qy += y * y; }
      mx /= n; my /= n;
      sum += Math.sqrt(Math.max(0, qx / n - mx * mx + qy / n - my * my));
    }
    for (let i = s; i < s + n; i++) low = Math.min(low, ext(frames[i]));
    const motion = sum / J.length / (tall * h);
    if (motion < 0.012 && low > tall * 0.9 && (!best || motion < best.motion - 0.0005)) best = { i0: s, i1: s + n - 1, t0: frames[s].t, t1: frames[s + n - 1].t, motion };
    if (best && s > best.i0 + n) break; // the earliest good window is the calibration pose; don't wander into the movement
  }
  return best;
}

/* ---------- 2. Per camera: image → camera-centred units ---------- */
// Each view becomes, per frame and landmark, (U, V) in pixels: right and up from the image centre, with the camera's
// roll taken out. Pitch and the angle about the vertical are solved later.
function prepView(v, hz, t0, t1, roll) {
  const W = v.w || 1, H = v.h || 1, c = Math.cos(roll * RAD), s = Math.sin(roll * RAD);
  const F = resample(v.frames.map(f => ({ ...f, t: f.t + (v.lag || 0) })), hz);
  const pick = t => F[Math.min(F.length - 1, Math.max(0, Math.round((t - F[0].t) * hz)))];
  const out = [];
  for (let t = t0; t <= t1 + 1e-9; t += 1 / hz) {
    const f = pick(t);
    out.push(f.lm.map(p => { const U = p.x * W - W / 2, V = H / 2 - p.y * H; return { U: U * c + V * s, V: -U * s + V * c, w: p.v ?? 1 }; }));
  }
  return out;
}
/** Camera roll from the standing body (no gravity reading): the ankle→shoulder line should be vertical. Degrees. */
export function bodyRoll(frames, still, { w = 1, h = 1 } = {}) {
  if (!still) return 0;
  const a = [];
  for (let i = still.i0; i <= still.i1; i++) {
    const m = frames[i].lm, dU = ((m[L.lSh].x + m[L.rSh].x) - (m[L.lAn].x + m[L.rAn].x)) / 2 * w, dV = -((m[L.lSh].y + m[L.rSh].y) - (m[L.lAn].y + m[L.rAn].y)) / 2 * h;
    a.push(-Math.atan2(dU, dV) * DEG);
  }
  const r = median(a);
  return Number.isFinite(r) ? Math.max(-8, Math.min(8, r)) : 0; // more than 8° is more likely the person than the phone
}
/** The phone's gravity reading (as Body3D/TwoPhone report it) → camera pitch (down +) and roll (clockwise from behind +). */
export function tiltToCam(t) {
  if (!t || !Number.isFinite(t.tiltDeg)) return null;
  let roll = Number.isFinite(t.rollDeg) ? t.rollDeg : 0;
  roll -= Math.round(roll / 90) * 90; // a landscape recording is turned upright by the video itself
  return { pitch: -t.tiltDeg, roll };
}

/* ---------- 3. Triangulation for given camera angles (scaled orthographic, shared vertical) ---------- */
// World' coordinates (a, y, b), metres: a = along the first camera's image-right, y = up, b = a turned 90° about the
// vertical (right-handed). Camera c: image-right h = (cos g, sin g) in (a, b), looking along f = (sin g, -cos g),
// pitched down by p. Seen point: U = h·(a,b); V = cos p · y + sin p · f·(a,b) (in metres, after scale and origin).
function camRows(c) {
  const cg = Math.cos(c.g * RAD), sg = Math.sin(c.g * RAD), cp = Math.cos(c.p * RAD), sp = Math.sin(c.p * RAD);
  return { ru: [cg, 0, sg], rv: [sp * sg, cp, -sp * cg] };
}
function solve3(A, b) {
  const [a, d, e, , f, g, , , i] = [A[0], A[1], A[2], A[3], A[4], A[5], A[6], A[7], A[8]];
  // symmetric 3×3: [[a,d,e],[d,f,g],[e,g,i]]
  const det = a * (f * i - g * g) - d * (d * i - g * e) + e * (d * g - f * e);
  if (Math.abs(det) < 1e-12) return null;
  const x = (b[0] * (f * i - g * g) - d * (b[1] * i - g * b[2]) + e * (b[1] * g - f * b[2])) / det;
  const y = (a * (b[1] * i - g * b[2]) - b[0] * (d * i - g * e) + e * (d * b[2] - b[1] * e)) / det;
  const z = (a * (f * b[2] - b[1] * g) - d * (d * b[2] - b[1] * e) + b[0] * (d * g - f * e)) / det;
  return [x, y, z];
}
/** One 3D point from several cameras' (U, V) in metres. obs: [{ U, V, w }] matching cams. */
function triangulate(obs, rows) {
  const A = [0, 0, 0, 0, 0, 0, 0, 0, 0], b = [0, 0, 0];
  for (let k = 0; k < obs.length; k++) {
    const o = obs[k]; if (!o || !(o.w > 0)) continue;
    for (const [r, val] of [[rows[k].ru, o.U], [rows[k].rv, o.V]]) {
      for (let i = 0; i < 3; i++) { b[i] += o.w * r[i] * val; for (let j = 0; j < 3; j++) A[i * 3 + j] += o.w * r[i] * r[j]; }
    }
  }
  return solve3(A, b);
}

/* ---------- 4. Scale and origin ---------- */
function scaleAndOrigin(P, cams, still, heightM, refIdx) {
  const ext = fr => fr[L.nose].V - (fr[L.lAn].V + fr[L.rAn].V) / 2;
  const n = P[refIdx].length, idx = still ? Array.from({ length: still.i1 - still.i0 + 1 }, (_, k) => still.i0 + k) : null;
  // Standing frames: the still pose, or the tallest 20% of the reference camera's frames.
  const tallIdx = idx || Array.from({ length: n }, (_, i) => i).sort((x, y) => ext(P[refIdx][y]) - ext(P[refIdx][x])).slice(0, Math.max(1, Math.floor(n * 0.2)));
  const sRef = median(tallIdx.map(i => ext(P[refIdx][i]))) / (heightM * 0.88 * Math.cos(cams[refIdx].p * RAD));
  return cams.map((c, k) => {
    const ratio = k === refIdx ? 1 : median(Array.from({ length: n }, (_, i) => ext(P[k][i]) / (ext(P[refIdx][i]) || NaN)));
    const s = sRef * ratio * Math.cos(cams[refIdx].p * RAD) / Math.cos(c.p * RAD);
    const at = idx || [0, 1, 2];
    const u0 = median(at.map(i => (P[k][i][L.lAn].U + P[k][i][L.rAn].U) / 2)), v0 = median(at.map(i => (P[k][i][L.lAn].V + P[k][i][L.rAn].V) / 2));
    return { ...c, s, u0, v0 };
  });
}
const toMetres = (o, c) => ({ U: (o.U - c.u0) / c.s, V: (o.V - c.v0) / c.s, w: o.w });

/* ---------- 5. How wrong a camera angle is: still-pose squareness + bone constancy ---------- */
const hz2 = (p, q) => [p[0] - q[0], p[2] - q[2]];
const nrm = v => { const m = Math.hypot(v[0], v[1]) || 1; return [v[0] / m, v[1] / m]; };
function stillCost(pts) {
  // pts: mean 3D still-pose points by landmark. Lateral lines (hips, shoulders, ears) should be square to the
  // forward lines (each foot heel→toe, and the face: ears' middle → nose).
  const g = i => pts[i];
  if (![23, 24, 11, 12, 29, 30, 31, 32].every(i => g(i))) return NaN;
  const hips = nrm(hz2(g(23), g(24))), sh = nrm(hz2(g(11), g(12)));
  const lat = nrm([hips[0] + sh[0], hips[1] + sh[1]]);
  const fl = nrm(hz2(g(31), g(29))), fr = nrm(hz2(g(32), g(30)));
  let fwd = [fl[0] + fr[0], fl[1] + fr[1]];
  if (g(0) && g(7) && g(8)) { const mid = [(g(7)[0] + g(8)[0]) / 2, 0, (g(7)[2] + g(8)[2]) / 2], face = nrm(hz2(g(0), mid)); fwd = [fwd[0] + 0.5 * face[0], fwd[1] + 0.5 * face[1]]; }
  fwd = nrm(fwd);
  const c = lat[0] * fwd[0] + lat[1] * fwd[1];
  return c * c;
}
function motionCost(framesPts) {
  // Each bone's length should stay the same through the movement, and left should match right.
  const len = BONES.map(() => []);
  for (const P of framesPts) BONES.forEach(([a, b], k) => { const p = P[a], q = P[b]; if (p && q) len[k].push(Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])); });
  let cost = 0;
  const mean = len.map(v => v.reduce((x, y) => x + y, 0) / (v.length || 1));
  len.forEach((v, k) => { if (v.length < 3 || !(mean[k] > 0)) return; let s = 0; for (const x of v) s += (x - mean[k]) ** 2; cost += s / v.length / mean[k] ** 2; });
  for (const [l, r] of PAIRS) { const m = (mean[l] + mean[r]) / 2; if (m > 0) cost += ((mean[l] - mean[r]) / m) ** 2; }
  return cost;
}

/* ---------- 6. Solve ---------- */
/**
 * Work out the camera geometry. views: [{ pos, frames, w, h, lag }] as for reconstructMulti (first must be a side
 * camera). opts: { heightM, hz, tilts: [{ tiltDeg, rollDeg } | null] per view (phone gravity), boards: [corners | null]
 * per view (from detectBoard) }. Returns a calibration: { method: 'board' | 'body' | 'assumed', cams, still, note, ... }.
 */
export function calibrate(views, { heightM = 1.75, hz = 60, tilts = [], boards = [] } = {}) {
  const R = views.map(v => ({ ...v, F: resample(v.frames.map(f => ({ ...f, t: f.t + (v.lag || 0) })), hz) }));
  const t0 = Math.max(...R.map(v => v.F[0].t)), t1 = Math.min(...R.map(v => v.F[v.F.length - 1].t));
  if (!(t1 - t0 > 0.5)) throw new Error('The videos overlap by less than half a second. Record them at the same time.');
  const refIdx = Math.max(0, views.findIndex(v => /^side/.test(v.pos)));
  const refF = R[refIdx].F.filter(f => f.t >= t0 - 1e-9 && f.t <= t1 + 1e-9);
  const still = findStill(refF, { hz, w: R[refIdx].w || 1, h: R[refIdx].h || 1 });
  const facing = facingSign(R[refIdx].F);
  // Expected place of each camera round the athlete, from its label (the reference side camera's side comes from the
  // way the athlete faces in it: facing image-right means the camera is on the athlete's right).
  const azOf = (v, k) => (k === refIdx || v.pos === 'side') ? (facingSign(R[k].F) > 0 ? AZ.sideR : AZ.sideL) : AZ[v.pos] ?? 0;
  const az0 = R.map(azOf);
  const wrap = d => ((d + 540) % 360) - 180;
  const expect = az0.map(a => wrap(az0[refIdx] - a)); // expected angle of each camera's image-right from the reference's
  // Gravity first; else roll from the body, pitch assumed level.
  const sensor = R.map((_, k) => tiltToCam(tilts[k]));
  const cams = R.map((v, k) => ({ pos: v.pos, g: expect[k], p: sensor[k]?.pitch ?? 0, r: sensor[k]?.roll ?? bodyRoll(v.F.filter(f => f.t >= t0 - 1e-9), still, v), tilt: sensor[k] ? 'sensor' : 'body' }));
  // Board calibration, when every camera saw it.
  const fromBoard = boards.length === views.length && boards.every(Boolean) ? boardGeometry(boards, R, refIdx) : null;
  if (fromBoard?.ok) fromBoard.cams.forEach((b, k) => { cams[k].g = b.g; if (!sensor[k]) { cams[k].p = b.p; cams[k].r = b.r; cams[k].tilt = 'board'; } });
  // Prepare views in pixels (roll removed), then scale and origin.
  const P = R.map((v, k) => prepView(v, hz, t0, t1, cams[k].r));
  let C = scaleAndOrigin(P, cams, still, heightM, refIdx);
  const M = P.map((fr, k) => fr.map(lm => lm.map(o => toMetres(o, C[k]))));
  const nF = M[refIdx].length;
  // For the search only: smooth each track over about 0.15 s. Tracker jitter is fast; movement is slow. Unsmoothed,
  // jitter adds the same noise to every candidate angle and hides which one keeps the bones constant.
  const half = Math.max(1, Math.round(hz * 0.075));
  const S = M.map(fr => fr.map((lm, i) => lm.map((o, j) => { let U = 0, V = 0, w = 0, n = 0; for (let q = Math.max(0, i - half); q <= Math.min(fr.length - 1, i + half); q++) { const z = fr[q][j]; U += z.U; V += z.V; w += z.w; n++; } return { U: U / n, V: V / n, w: w / n }; })));
  const stillPts = (rows, use) => {
    if (!still) return null;
    const out = [];
    for (const j of KEYS) {
      const obs = use.map(k => { let U = 0, V = 0, w = 0; for (let i = still.i0; i <= Math.min(still.i1, nF - 1); i++) { const o = S[k][i][j]; U += o.U * o.w; V += o.V * o.w; w += o.w; } return w ? { U: U / w, V: V / w, w: w / (still.i1 - still.i0 + 1) } : null; });
      out[j] = triangulate(obs, rows);
    }
    return out;
  };
  const sel = []; const step = Math.max(1, Math.floor(nF / 60)); for (let i = 0; i < nF; i += step) sel.push(i);
  const pairCost = (cs, use) => {
    const rows = use.map(k => camRows(cs[k])), fp = [];
    for (const i of sel) { const P = []; for (const j of KEYS) P[j] = triangulate(use.map(k => S[k][i][j]), rows); fp.push(P); }
    const sp = stillPts(rows, use), sc = sp ? stillCost(sp) : NaN;
    return (Number.isFinite(sc) ? sc : 0) + 0.3 * motionCost(fp);
  };
  let method = fromBoard?.ok ? 'board' : 'body', sharp = Infinity, note = '';
  if (!fromBoard?.ok) {
    // Solve each other camera's angle against one already solved that it can be paired with (roughly 45°–135° apart).
    const done = new Set([refIdx]), order = R.map((_, k) => k).filter(k => k !== refIdx);
    let guard = 0;
    while (order.length && guard++ < 8) {
      const k = order.shift(), partner = [...done].find(d => { const a = Math.abs(wrap(expect[k] - expect[d])); return a >= 40 && a <= 140; });
      if (partner == null) { order.push(k); continue; }
      const sign = Math.sign(wrap(expect[k] - expect[partner])) || 1, curve = [];
      const at = d => { const cs = C.map(c => ({ ...c })); cs[k].g = cs[partner].g + sign * d; return pairCost(cs, [partner, k]); };
      for (let d = 20; d <= 160; d += 4) curve.push({ d, c: at(d) });
      let best = curve.reduce((a, b) => (b.c < a.c ? b : a));
      let lo = Math.max(20, best.d - 4), hi = Math.min(160, best.d + 4);
      for (let it = 0; it < 14; it++) { const m1 = lo + (hi - lo) / 3, m2 = hi - (hi - lo) / 3; if (at(m1) < at(m2)) hi = m2; else lo = m1; }
      const d = (lo + hi) / 2, c0 = at(d);
      // How clearly the cost prefers this angle: compare 12° either side.
      const side = Math.min(at(Math.max(20, d - 12)), at(Math.min(160, d + 12)));
      sharp = Math.min(sharp, side / Math.max(c0, 1e-12));
      C[k].g = C[partner].g + sign * d; done.add(k);
    }
    if (order.length) { method = 'assumed'; note = 'The camera positions couldn\'t be paired for calibration.'; }
    else if (!(sharp > 1.25)) { method = 'assumed'; note = still ? 'The movement and the still pose didn\'t pin down the camera angle clearly.' : 'No still pose at the start, and the movement alone didn\'t pin down the camera angle.'; }
  }
  // Distances (rough): an iPhone main camera's focal length is about 0.75 × the long side of the video in pixels.
  C = C.map((c, k) => ({ ...c, distM: Math.round(((views[k].w > 1 ? Math.max(views[k].w, views[k].h) : 1920) * 0.75 / c.s) * 10) / 10 }));
  return { method, cams: C, refIdx, still, t0, t1, hz, sharp, note, board: fromBoard, M, nF };
}

/* ---------- 7. Reconstruct with the solved cameras ---------- */
/**
 * Like reconstructMulti, but with calibrated cameras. Falls back to reconstructMulti (assumed 90°, level) when the
 * calibration didn't work, and always says which was used in info.calib.
 */
export function reconstructCalibrated(views, { heightM = 1.75, hz = 60, tilts = [], boards = [] } = {}) {
  const cal = calibrate(views, { heightM, hz, tilts, boards });
  if (cal.method === 'assumed') {
    const rec = reconstructMulti(views, { heightM, hz });
    rec.info.calib = { method: 'assumed', note: cal.note, still: !!cal.still };
    return rec;
  }
  const { cams, M, nF, refIdx, still } = cal, rows = cams.map(camRows);
  const near = cams.map(c => c.pos === 'sideL' ? LEFT : c.pos === 'sideR' ? RIGHT : null);
  const raw = [];
  for (let i = 0; i < nF; i++) {
    const P = [];
    for (let j = 0; j < 33; j++) {
      const obs = cams.map((c, k) => { const o = M[k][i][j]; const w = o.w * (near[k] && (LEFT(j) || RIGHT(j)) && !near[k](j) ? 0.35 : 1); return { ...o, w }; });
      // Fewer than two cameras seeing the point: unknown, not 0 (13 Dec 2026 review, movement.md).
      const seenBy = obs.filter(o => o.w >= MIN_VIS_3D).length;
      P[j] = (seenBy >= 2 && triangulate(obs.map(o => (o.w >= MIN_VIS_3D ? o : { ...o, w: 0 })), rows)) || [NaN, NaN, NaN];
      P[j].v = seenBy >= 2 ? Math.min(...cams.map((_, k) => M[k][i][j].w)) : 0;
    }
    raw.push(P);
  }
  // Turn into the athlete's frame: X = their left (right hip → left hip), Y = up, Z = forward. From the still pose, or
  // the median over the clip.
  const span = still ? [still.i0, Math.min(still.i1, nF - 1)] : [0, nF - 1];
  const hx = median(raw.slice(span[0], span[1] + 1).map(P => P[L.lHip][0] - P[L.rHip][0])), hb = median(raw.slice(span[0], span[1] + 1).map(P => P[L.lHip][2] - P[L.rHip][2]));
  const m = Math.hypot(hx, hb) || 1, X = [hx / m, hb / m], Z = [-X[1], X[0]];
  const f0 = raw.find(P => [L.lAn, L.rAn].every(j => P[j].every(Number.isFinite))) || raw[0], ox = (f0[L.lAn][0] + f0[L.rAn][0]) / 2, ob = (f0[L.lAn][2] + f0[L.rAn][2]) / 2, oy = (f0[L.lAn][1] + f0[L.rAn][1]) / 2;
  const frames = raw.map((P, i) => ({ t: i / hz, P: P.map(p => { const a = p[0] - ox, b = p[2] - ob; return { x: a * X[0] + b * X[1], y: p[1] - oy, z: a * Z[0] + b * Z[1], v: p.v }; }) }));
  // Where each camera stood round the athlete (0 = in front, 90 = their right, 180 = behind), from its viewing direction.
  const placeDeg = c => { const f = [Math.sin(c.g * RAD), -Math.cos(c.g * RAD)], pos = [-f[0], -f[1]]; const x = pos[0] * X[0] + pos[1] * X[1], z = pos[0] * Z[0] + pos[1] * Z[1]; return Math.round(Math.atan2(-x, z) * DEG); };
  const between = cams.length > 1 ? Math.round(Math.abs(((cams.find((_, k) => k !== refIdx).g - cams[refIdx].g + 540) % 360) - 180)) : null;
  const calib = {
    method: cal.method, between, still: !!still, sharp: Number.isFinite(cal.sharp) ? Math.round(cal.sharp * 100) / 100 : null,
    cams: cams.map(c => ({ pos: c.pos, place: placeDeg(c), angleDeg: Math.round(((c.g - cams[refIdx].g + 540) % 360) - 180), pitchDeg: Math.round(c.p * 10) / 10, rollDeg: Math.round(c.r * 10) / 10, tilt: c.tilt, distM: c.distM })),
  };
  return { frames, info: { hz, duration: (nF - 1) / hz, cameras: views.map(v => v.pos), calib, scale: Object.fromEntries(cams.map(c => [c.pos, 1 / c.s])) } };
}

/** One plain sentence about how the cameras were set up, for the report. */
export function calibLine(calib) {
  if (!calib) return '';
  if (calib.method === 'assumed') return `Camera set-up: assumed 90° apart and level (not measured). ${calib.note || ''} Next time, start with 2 seconds standing still, arms slightly out.`.replace(/\s+/g, ' ').trim();
  const by = calib.method === 'board' ? 'from the printed board' : 'from the body (still pose and bone lengths)';
  const tilt = calib.cams.map(c => `${({ sideR: 'side', sideL: 'left side', side: 'side', front: 'front', back: 'back' })[c.pos] || c.pos} phone ${Math.abs(c.pitchDeg) < 1 ? 'level' : `${Math.abs(c.pitchDeg)}° ${c.pitchDeg > 0 ? 'down' : 'up'}`}${c.tilt === 'sensor' ? ' (tilt sensor)' : ''}, about ${c.distM} m away`).join('; ');
  return `Camera set-up measured ${by}: the phones were about ${calib.between}° apart. ${tilt}. An estimate.`;
}

/* ---------- 8. Printed board: corner detection (ChESS-style) and camera pose ---------- */
export const BOARD = { cols: 7, rows: 5, square: 0.03 }; // inner corners of an 8 × 6 board of 3 cm squares

/**
 * Find the board's 7 × 5 inner corners in a greyscale image (Uint8 or Float array, w × h). Returns 35 corners
 * ({ x, y } pixels, row by row from the top-left as the camera sees it) or null. Corner response: the ChESS detector
 * (Bennett & Lasenby 2014): 16 samples on a ring; opposite quadrants alike, neighbouring quadrants different.
 */
export function detectBoard(gray, w, h, { cols = BOARD.cols, rows = BOARD.rows, r = 4 } = {}) {
  const off = new Int32Array(16); for (let k = 0; k < 16; k++) off[k] = Math.round(r * Math.sin(k * Math.PI / 8)) * w + Math.round(r * Math.cos(k * Math.PI / 8));
  const resp = new Float32Array(w * h), I = new Float32Array(16); let maxR = 0;
  for (let y = r + 1; y < h - r - 1; y++) for (let x = r + 1; x < w - r - 1; x++) {
    const o = y * w + x;
    let mean = 0; for (let n = 0; n < 16; n++) { I[n] = gray[o + off[n]]; mean += I[n]; }
    let sr = 0, dr = 0;
    for (let n = 0; n < 4; n++) sr += Math.abs(I[n] + I[n + 8] - I[n + 4] - I[n + 12]);
    for (let n = 0; n < 8; n++) dr += Math.abs(I[n] - I[n + 8]);
    const loc = gray[o - w - 1] + gray[o - w] + gray[o - w + 1] + gray[o - 1] + gray[o] + gray[o + 1] + gray[o + w - 1] + gray[o + w] + gray[o + w + 1];
    const v = sr - dr - 16 * Math.abs(mean / 16 - loc / 9);
    resp[o] = v; if (v > maxR) maxR = v;
  }
  if (!(maxR > 0)) return null;
  // Peaks: local maxima above 8% of the strongest, with sub-pixel refinement.
  const cand = [], thr = maxR * 0.08, R2 = Math.max(2, r);
  for (let y = R2; y < h - R2; y++) for (let x = R2; x < w - R2; x++) {
    const v = resp[y * w + x]; if (v < thr) continue;
    let peak = true;
    for (let dy = -R2; dy <= R2 && peak; dy++) for (let dx = -R2; dx <= R2; dx++) { if ((dx || dy) && resp[(y + dy) * w + x + dx] > v) { peak = false; break; } }
    if (!peak) continue;
    const sub = (a, b, c) => { const d = a - 2 * b + c; return d < 0 ? Math.max(-0.5, Math.min(0.5, (a - c) / (2 * d))) : 0; };
    cand.push({ x: x + sub(resp[y * w + x - 1], v, resp[y * w + x + 1]), y: y + sub(resp[(y - 1) * w + x], v, resp[(y + 1) * w + x]), v });
  }
  if (cand.length < cols * rows) return null;
  cand.sort((a, b) => b.v - a.v); const C = cand.slice(0, 400);
  const near = (p, tol) => { let best = null, bd = tol; for (const c of C) { const d = Math.hypot(c.x - p[0], c.y - p[1]); if (d < bd) { bd = d; best = c; } } return best; };
  for (const seed of C.slice(0, 60)) {
    const nb = C.filter(c => c !== seed).map(c => ({ c, d: Math.hypot(c.x - seed.x, c.y - seed.y) })).sort((a, b) => a.d - b.d).slice(0, 6);
    if (nb.length < 2) continue;
    const v1 = [nb[0].c.x - seed.x, nb[0].c.y - seed.y];
    const o2 = nb.slice(1).find(n => { const v = [n.c.x - seed.x, n.c.y - seed.y]; const cs = Math.abs(v[0] * v1[0] + v[1] * v1[1]) / (Math.hypot(...v) * Math.hypot(...v1)); return cs < 0.5; });
    if (!o2) continue;
    const v2 = [o2.c.x - seed.x, o2.c.y - seed.y];
    // Grow the lattice from the seed, predicting each neighbour from the points already found.
    const G = new Map(), key = (i, j) => `${i},${j}`; G.set(key(0, 0), seed);
    const queue = [[0, 0]];
    while (queue.length && G.size < 80) {
      const [i, j] = queue.shift(), p = G.get(key(i, j));
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const ni = i + di, nj = j + dj; if (G.has(key(ni, nj))) continue;
        const back = G.get(key(i - di, j - dj));
        const step = back ? [p.x - back.x, p.y - back.y] : [di * v1[0] + dj * v2[0], di * v1[1] + dj * v2[1]];
        const q = near([p.x + step[0], p.y + step[1]], 0.35 * Math.hypot(...step));
        if (q && ![...G.values()].includes(q)) { G.set(key(ni, nj), q); queue.push([ni, nj]); }
      }
    }
    const ks = [...G.keys()].map(k => k.split(',').map(Number)), is = ks.map(k => k[0]), js = ks.map(k => k[1]);
    const ni = Math.max(...is) - Math.min(...is) + 1, nj = Math.max(...js) - Math.min(...js) + 1;
    if (G.size !== cols * rows || !((ni === cols && nj === rows) || (ni === rows && nj === cols))) continue;
    // Order: the long side (cols) along the more horizontal image direction, left→right, then top→bottom.
    const i0 = Math.min(...is), j0 = Math.min(...js), at = (i, j) => G.get(key(i0 + i, j0 + j));
    let grid = [];
    const longI = ni === cols;
    for (let rr = 0; rr < rows; rr++) for (let cc = 0; cc < cols; cc++) grid.push(longI ? at(cc, rr) : at(rr, cc));
    const colDir = [grid[cols - 1].x - grid[0].x, grid[cols - 1].y - grid[0].y], rowDir = [grid[cols * (rows - 1)].x - grid[0].x, grid[cols * (rows - 1)].y - grid[0].y];
    if (Math.abs(colDir[1]) > Math.abs(colDir[0]) * 1.2) continue; // the board should be landscape, upright
    if (colDir[0] < 0) grid = Array.from({ length: rows }, (_, rr) => grid.slice(rr * cols, rr * cols + cols).reverse()).flat();
    if (rowDir[1] < 0) grid = Array.from({ length: rows }, (_, rr) => grid.slice((rows - 1 - rr) * cols, (rows - rr) * cols)).flat();
    // Check the squares alternate dark/light (so it's the board, not a pattern of lights).
    let alt = 0, tot = 0;
    for (let rr = 0; rr < rows - 1; rr++) for (let cc = 0; cc < cols - 1; cc++) {
      const a = grid[rr * cols + cc], b = grid[rr * cols + cc + 1], c = grid[(rr + 1) * cols + cc], d = grid[(rr + 1) * cols + cc + 1];
      const cx = Math.round((a.x + b.x + c.x + d.x) / 4), cy = Math.round((a.y + b.y + c.y + d.y) / 4);
      const val = gray[cy * w + cx];
      const nx = cc + 1 < cols - 1 ? grid[rr * cols + cc + 2] : null;
      if (nx) { const cx2 = Math.round((b.x + nx.x + d.x + grid[(rr + 1) * cols + cc + 2].x) / 4), cy2 = Math.round((b.y + nx.y + d.y + grid[(rr + 1) * cols + cc + 2].y) / 4); tot++; if (Math.abs(val - gray[cy2 * w + cx2]) > 25) alt++; }
    }
    if (tot && alt / tot < 0.8) continue;
    const sq = Math.hypot(grid[1].x - grid[0].x, grid[1].y - grid[0].y);
    return grid.map(p => refineCorner(gray, w, h, p.x, p.y, Math.max(2, Math.min(6, Math.round(sq / 3)))));
  }
  return null;
}
/**
 * Sub-pixel corner: at the true corner every image gradient nearby points across a line through the corner, so the
 * corner q minimises Σ (g · (q − p))² over the window (the classic corner refinement used by lab calibration tools).
 */
function refineCorner(gray, w, h, x, y, half) {
  let qx = x, qy = y;
  for (let it = 0; it < 6; it++) {
    let a = 0, b = 0, c = 0, bx = 0, by = 0;
    const cx = Math.round(qx), cy = Math.round(qy);
    for (let dy = -half; dy <= half; dy++) for (let dx = -half; dx <= half; dx++) {
      const px = cx + dx, py = cy + dy; if (px < 1 || py < 1 || px >= w - 1 || py >= h - 1) continue;
      const gx = (gray[py * w + px + 1] - gray[py * w + px - 1]) / 2, gy = (gray[(py + 1) * w + px] - gray[(py - 1) * w + px]) / 2;
      a += gx * gx; b += gx * gy; c += gy * gy; bx += gx * gx * px + gx * gy * py; by += gx * gy * px + gy * gy * py;
    }
    const det = a * c - b * b; if (Math.abs(det) < 1e-9) break;
    const nx = (c * bx - b * by) / det, ny = (a * by - b * bx) / det;
    if (Math.hypot(nx - x, ny - y) > half) break; // wandered off: keep the last good estimate
    const moved = Math.hypot(nx - qx, ny - qy); qx = nx; qy = ny; if (moved < 0.01) break;
  }
  return { x: qx, y: qy };
}

/** Homography (board plane metres → image pixels) from point pairs, by normalised DLT with h33 = 1. */
export function homography(src, dst) {
  const norm = pts => { const mx = pts.reduce((a, p) => a + p[0], 0) / pts.length, my = pts.reduce((a, p) => a + p[1], 0) / pts.length; const d = pts.reduce((a, p) => a + Math.hypot(p[0] - mx, p[1] - my), 0) / pts.length || 1; const s = Math.SQRT2 / d; return { T: [s, 0, -s * mx, 0, s, -s * my, 0, 0, 1], P: pts.map(p => [s * (p[0] - mx), s * (p[1] - my)]) }; };
  const A = norm(src), B = norm(dst), N = Array.from({ length: 8 }, () => new Array(9).fill(0));
  for (let k = 0; k < src.length; k++) {
    const [x, y] = A.P[k], [u, v] = B.P[k];
    const r1 = [x, y, 1, 0, 0, 0, -u * x, -u * y, u], r2 = [0, 0, 0, x, y, 1, -v * x, -v * y, v];
    for (const r of [r1, r2]) for (let i = 0; i < 8; i++) for (let j = 0; j < 9; j++) N[i][j] += r[i] * (j < 8 ? r[j] : r[8]);
  }
  // Solve N[:, :8] h = N[:, 8] (Gaussian elimination with pivoting).
  for (let c = 0; c < 8; c++) {
    let p = c; for (let r = c + 1; r < 8; r++) if (Math.abs(N[r][c]) > Math.abs(N[p][c])) p = r;
    [N[c], N[p]] = [N[p], N[c]];
    if (Math.abs(N[c][c]) < 1e-14) return null;
    for (let r = 0; r < 8; r++) if (r !== c) { const f = N[r][c] / N[c][c]; for (let j = c; j < 9; j++) N[r][j] -= f * N[c][j]; }
  }
  const hN = [...Array.from({ length: 8 }, (_, i) => N[i][8] / N[i][i]), 1];
  // Denormalise: H = inv(TB) · Hn · TA
  const mul = (X, Y) => { const Z = new Array(9).fill(0); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) for (let k = 0; k < 3; k++) Z[i * 3 + j] += X[i * 3 + k] * Y[k * 3 + j]; return Z; };
  const TB = B.T, inv = [1 / TB[0], 0, -TB[2] / TB[0], 0, 1 / TB[4], -TB[5] / TB[4], 0, 0, 1];
  const H = mul(mul(inv, hN), A.T);
  return H.map(v => v / H[8]);
}

/**
 * A camera's rotation from the board: corners (35, in detectBoard order), image size. Board frame: x along the rows
 * (right), y up, z out of the board towards the camera. Returns { R (rows: camera right, down, forward in board
 * coordinates), f (focal length, pixels), t } or null.
 */
export function boardPose(corners, w, h, { cols = BOARD.cols, rows = BOARD.rows, square = BOARD.square } = {}) {
  const src = [], dst = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { src.push([c * square, -r * square]); dst.push([corners[r * cols + c].x - w / 2, corners[r * cols + c].y - h / 2]); }
  const H = homography(src, dst); if (!H) return null;
  const h1 = [H[0], H[3], H[6]], h2 = [H[1], H[4], H[7]], h3 = [H[2], H[5], H[8]];
  // Focal length from the two conditions a rotation must meet (columns 1 and 2 square and of equal length).
  const fs = [];
  const fa = -(h1[0] * h2[0] + h1[1] * h2[1]) / (h1[2] * h2[2]); if (fa > 0 && Math.abs(h1[2] * h2[2]) > 1e-12) fs.push(Math.sqrt(fa));
  const den = h1[2] ** 2 - h2[2] ** 2; const fb = (h2[0] ** 2 + h2[1] ** 2 - h1[0] ** 2 - h1[1] ** 2) / den; if (fb > 0 && Math.abs(den) > 1e-12) fs.push(Math.sqrt(fb));
  const long = Math.max(w, h); let f = median(fs.filter(x => x > long * 0.4 && x < long * 1.6));
  if (!Number.isFinite(f)) f = long * 0.75;
  const k1 = [h1[0] / f, h1[1] / f, h1[2]], k2 = [h2[0] / f, h2[1] / f, h2[2]], k3 = [h3[0] / f, h3[1] / f, h3[2]];
  let lam = 1 / Math.hypot(...k1); if (k3[2] * lam < 0) lam = -lam;
  let r1 = k1.map(v => v * lam), r2 = k2.map(v => v * lam);
  const n1 = Math.hypot(...r1); r1 = r1.map(v => v / n1);
  const d = r1[0] * r2[0] + r1[1] * r2[1] + r1[2] * r2[2]; r2 = r2.map((v, i) => v - d * r1[i]); const n2 = Math.hypot(...r2); r2 = r2.map(v => v / n2);
  const r3 = [r1[1] * r2[2] - r1[2] * r2[1], r1[2] * r2[0] - r1[0] * r2[2], r1[0] * r2[1] - r1[1] * r2[0]];
  // Columns r1, r2, r3 map board → camera; the rows are the camera's axes in board coordinates.
  const R = [[r1[0], r2[0], r3[0]], [r1[1], r2[1], r3[1]], [r1[2], r2[2], r3[2]]];
  return { R, f, t: k3.map(v => v * lam) };
}
/** Camera angles from each view's board pose (board upright: its y axis is vertical). */
function boardGeometry(boards, R, refIdx) {
  const poses = boards.map((b, k) => boardPose(b.corners || b, b.w || R[k].w, b.h || R[k].h));
  if (poses.some(p => !p)) return { ok: false };
  const cams = poses.map(p => {
    const right = p.R[0], down = p.R[1], fwd = p.R[2];
    const yaw = Math.atan2(right[2], right[0]) * DEG;      // angle of image-right about the vertical
    const pitch = Math.asin(Math.max(-1, Math.min(1, -fwd[1]))) * DEG; // looking down +
    // Roll: how far image-right dips below horizontal, clockwise from behind +.
    const roll = Math.atan2(-right[1], -down[1]) * DEG;
    return { yaw, p: pitch, r: roll };
  });
  return { ok: true, cams: cams.map(c => ({ g: ((c.yaw - cams[refIdx].yaw + 540) % 360) - 180, p: c.p, r: c.r })) };
}
