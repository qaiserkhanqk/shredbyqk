// Shred's hand-written form rules vs a small trained model, on public labelled rehab movement data.
//
// Reproduce (nothing here is kept in the repo; the derived data lives outside git):
//   1. ~/.local/bin/modal run tools/rehab-eval/modal_prep.py
//        downloads UI-PRMD (Wayback copy of the University of Idaho page, ODC PDDL) and IntelliRehabDS SkeletonData.zip
//        (Zenodo 4610859, CC BY 4.0) on Modal, maps the joints to BlazePose landmarks and brings back a compact copy
//        (int16 millimetres, 30 frames/s) to $REHAB_DIR (default: the session scratchpad folder below).
//   2. node tools/rehab-eval/eval.mjs [--dir <folder>] [--boot 2000]
//        prints the tables used in docs/rehab-form-vs-trained-2026-12-11.md and writes results.json to the folder.
//
// What it does, per exercise that overlaps Shred's library:
//   - projects each 3D recording to the 2D phone view the exercise's Shred set-up asks for (side-on or facing),
//   - joins one person's labelled episodes into one set (as someone would do them in the app) and runs Shred's REAL
//     rep engine on it through tools/lib/motion-run.mjs (same smoothing, visibility gate and RepEngine as js/app.js),
//   - Shred calls an episode clean when a rep is counted, judged, and shows no fault, no screening check, no
//     continuous fault and no "not deep enough" during it,
//   - trains a logistic regression on per-episode angle features from the same 2D landmarks, scored with
//     leave-one-person-out only (the person being scored is never in the training data),
//   - reports balanced accuracy, sensitivity (incorrect episodes caught), specificity (correct episodes left alone),
//     with 95% intervals from a bootstrap over people, plus a paired bootstrap of (model - Shred).
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { exFor } from '../../js/library.js';
import { runSet } from '../lib/motion-run.mjs';
import { proportions } from '../../js/lockon.js';
import { standingFor } from '../../js/exercises.js';
import { angle, fromVertical, dist, mid } from '../../js/angles.js';

const args = process.argv.slice(2);
const argv = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const DIR = argv('--dir') || process.env.REHAB_DIR || '/private/tmp/claude-501/s/318321176662/scratchpad/rehab';
const BOOT = +(argv('--boot') || 2000);
const FPS = 30, W = 720, H = 1280, FOCAL = 1400;

// ---------- data ----------
const meta = JSON.parse(readFileSync(join(DIR, 'meta.json'), 'utf8'));
const buf = readFileSync(join(DIR, 'frames.bin'));
const I16 = new Int16Array(buf.buffer, buf.byteOffset, buf.byteLength / 2);
const LMS = meta.landmarks, NL = LMS.length;
export function frames3d(ep) { // -> [[{x,y,z} x33]] in metres, Y up
  const out = [];
  for (let f = 0; f < ep.n; f++) {
    const fr = new Array(33).fill(null), base = (ep.off + f * NL) * 3;
    for (let j = 0; j < NL; j++) fr[LMS[j]] = { x: I16[base + j * 3] / 1000, y: I16[base + j * 3 + 1] / 1000, z: I16[base + j * 3 + 2] / 1000 };
    out.push(fr);
  }
  return out;
}

// ---------- geometry ----------
const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const add = (a, b) => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });
const mul = (a, k) => ({ x: a.x * k, y: a.y * k, z: a.z * k });
const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a, b) => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
const norm = a => { const l = Math.hypot(a.x, a.y, a.z) || 1; return mul(a, 1 / l); };
const avg3 = (a, b) => mul(add(a, b), 0.5);
const UP = { x: 0, y: 1, z: 0 };
const horiz = v => norm({ x: v.x, y: 0, z: v.z });

/**
 * The person's left and forward directions over the first 10 frames. Lab data (UI-PRMD Vicon): from the hips, signed by
 * the face (nose ahead of the ears). Kinect data (IntelliRehabDS): people faced the sensor, so forward = towards it.
 */
function bodyAxes(fr3, ds) {
  const n = Math.min(10, fr3.length);
  let left = { x: 0, y: 0, z: 0 }, face = { x: 0, y: 0, z: 0 };
  for (let i = 0; i < n; i++) {
    const f = fr3[i];
    left = add(left, sub(f[23], f[24])); left = add(left, sub(f[11], f[12]));
    face = add(face, sub(f[0], avg3(f[7], f[8])));
  }
  left = horiz(left);
  let fwd = norm(cross(left, UP));
  if (ds === 'irds') { const toCam = horiz(mul(avg3(fr3[0][23], fr3[0][24]), -1)); if (dot(fwd, toCam) < 0) fwd = mul(fwd, -1); }
  else if (dot(fwd, face) < 0) fwd = mul(fwd, -1);
  left = norm(cross(UP, fwd)); // re-orthogonalised, consistent handedness
  return { left, fwd };
}

/**
 * Perspective camera 3.5 m away, level, at `heightOf` the body. view 'side': on the person's `side` ('L'|'R');
 * 'front': in front. Returns BlazePose-style pixel landmarks { x, y, z, v } on a 720 x 1280 portrait frame.
 * Visibility: 0.95 for joints facing the camera; side-on, the far side 0.7 (MediaPipe gives the hidden side lower
 * visibility; Shred picks the near side from it). Kinect has no heel: heel visibility 0.3, so heel rules stay off.
 */
export function projector(fr3, ds, view, side, heightKey) {
  const { left, fwd } = bodyAxes(fr3, ds);
  const f0 = fr3[0], pelvis = avg3(f0[23], f0[24]);
  const yOf = { hip: pelvis.y, chest: avg3(f0[11], f0[12]).y * 0.6 + pelvis.y * 0.4 }[heightKey] ?? pelvis.y;
  const dir = view === 'front' ? fwd : (side === 'R' ? mul(left, -1) : left);
  const cam = { x: pelvis.x + dir.x * 3.5, y: yOf, z: pelvis.z + dir.z * 3.5 };
  const F = mul(dir, -1), R = norm(cross(F, UP));
  const near = side === 'R' ? 'R' : 'L';
  const isL = i => [7, 11, 13, 15, 19, 23, 25, 27, 29, 31].includes(i), isR = i => [8, 12, 14, 16, 20, 24, 26, 28, 30, 32].includes(i);
  return fr => {
    const px = new Array(33);
    for (let i = 0; i < 33; i++) {
      const p = fr[i] || fr[i === 1 || i === 2 || i === 3 ? 0 : i === 4 || i === 5 || i === 6 ? 0 : i === 9 || i === 10 ? 0 : i === 17 || i === 21 ? 15 : i === 18 || i === 22 ? 16 : 0];
      const d = sub(p, cam), zc = dot(d, F) || 1e-6;
      let v = 0.95;
      if (view === 'side') { if ((near === 'L' && isR(i)) || (near === 'R' && isL(i))) v = 0.7; }
      if (ds === 'irds' && (i === 29 || i === 30)) v = 0.3;
      px[i] = { x: W / 2 + FOCAL * dot(d, R) / zc, y: H / 2 - FOCAL * dot(d, UP) / zc, z: zc, v };
    }
    return px;
  };
}

// ---------- exercises ----------
// view: what Shred's set-up text asks for. libId: the library exercise run. seatedName: the same pattern done seated
// (the library's 'raise'/'curl' items are standing; the engine refuses standing exercises done sitting unless the
// name says seated, so seated IntelliRehabDS reps are run under a seated name, as a seated library item would be).
export const TASKS = [
  { key: 'uiprmd-squat-side', ds: 'uiprmd', move: 'm01', libId: 'gobletSquat', view: 'side', h: 'hip', label: 'Deep squat (side-on)' },
  { key: 'uiprmd-squat-front', ds: 'uiprmd', move: 'm01', libId: 'gobletSquat', view: 'front', h: 'hip', label: 'Deep squat (facing)' },
  { key: 'uiprmd-lunge', ds: 'uiprmd', move: 'm03', libId: 'reverseLunge', view: 'side', h: 'hip', label: 'Inline lunge (side-on)' },
  { key: 'uiprmd-sts', ds: 'uiprmd', move: 'm05', libId: 'sitToStand', view: 'side', h: 'hip', label: 'Sit to stand (side-on)' },
  { key: 'uiprmd-abd', ds: 'uiprmd', move: 'm07', libId: 'lateralRaise', view: 'front', h: 'chest', label: 'Shoulder abduction (facing)' },
  { key: 'uiprmd-scap', ds: 'uiprmd', move: 'm10', libId: 'lateralRaise', view: 'front', h: 'chest', label: 'Shoulder scaption (facing)' },
  { key: 'irds-curl', ds: 'irds', move: ['0', '1'], libId: 'curl', view: 'side', h: 'chest', label: 'Elbow flexion (side-on)', seatedName: 'Seated Dumbbell Curl' },
  { key: 'irds-flex', ds: 'irds', move: ['2', '3'], libId: 'frontRaise', view: 'side', h: 'chest', label: 'Shoulder flexion (side-on)', seatedName: 'Seated Front Raise' },
  { key: 'irds-abd', ds: 'irds', move: ['4', '5'], libId: 'lateralRaise', view: 'front', h: 'chest', label: 'Shoulder abduction (facing)', seatedName: 'Seated Lateral Raise' },
  // Almost all incorrect IntelliRehabDS reps come from patients, so a model could learn "patient or not" instead of form.
  // The same tasks on patients only remove that shortcut.
  { key: 'irds-curl-pat', ds: 'irds', move: ['0', '1'], libId: 'curl', view: 'side', h: 'chest', label: 'Elbow flexion, patients only', seatedName: 'Seated Dumbbell Curl', patients: true },
  { key: 'irds-flex-pat', ds: 'irds', move: ['2', '3'], libId: 'frontRaise', view: 'side', h: 'chest', label: 'Shoulder flexion, patients only', seatedName: 'Seated Front Raise', patients: true },
  { key: 'irds-abd-pat', ds: 'irds', move: ['4', '5'], libId: 'lateralRaise', view: 'front', h: 'chest', label: 'Shoulder abduction, patients only', seatedName: 'Seated Lateral Raise', patients: true },
  // The same shoulder movements run as the full-range rehab raise (EXERCISES.rehabRaise, added 2026-12-11 after this
  // check showed the gym raise's "stop at shoulder height" rule flags nearly every correct rehab raise).
  { key: 'uiprmd-abd-rehab', ds: 'uiprmd', move: 'm07', libId: 'shoulderAbdRaise', view: 'front', h: 'chest', label: 'Shoulder abduction (facing), rehab raise' },
  { key: 'uiprmd-scap-rehab', ds: 'uiprmd', move: 'm10', libId: 'shoulderScapRaise', view: 'front', h: 'chest', label: 'Shoulder scaption (facing), rehab raise' },
  { key: 'irds-flex-rehab', ds: 'irds', move: ['2', '3'], libId: 'shoulderFlexRaise', view: 'side', h: 'chest', label: 'Shoulder flexion (side-on), rehab raise', seatedName: 'Seated Shoulder Forward Raise (rehab)' },
  { key: 'irds-abd-rehab', ds: 'irds', move: ['4', '5'], libId: 'shoulderAbdRaise', view: 'front', h: 'chest', label: 'Shoulder abduction (facing), rehab raise', seatedName: 'Seated Shoulder Side Raise (rehab)' },
  { key: 'irds-flex-rehab-pat', ds: 'irds', move: ['2', '3'], libId: 'shoulderFlexRaise', view: 'side', h: 'chest', label: 'Shoulder flexion, patients only, rehab raise', seatedName: 'Seated Shoulder Forward Raise (rehab)', patients: true },
  { key: 'irds-abd-rehab-pat', ds: 'irds', move: ['4', '5'], libId: 'shoulderAbdRaise', view: 'front', h: 'chest', label: 'Shoulder abduction, patients only, rehab raise', seatedName: 'Seated Shoulder Side Raise (rehab)', patients: true },
];
// The limb that moves. UI-PRMD: set in modal_prep.py from which wrist/ankle travels further. IntelliRehabDS: the same
// test here, on the wrists of the set's episodes; the gesture names ("left"/"right") turned out to be the opposite of
// the Kinect joint that moves (checked on subject 103: "elbow flexion left" bends the Kinect ElbowRight), so the data
// decides, not the name.
const irdsSide = new Map();
const sideOf = (ep, task, fr3) => {
  if (task.ds !== 'irds') return ep.side || 'L';
  const k = `${ep.subj}|${ep.sess}|${ep.move}|${ep.pos}`;
  if (!irdsSide.has(k) && fr3) {
    const path = j => fr3.slice(1).reduce((a, f, i) => a + Math.hypot(f[j].x - fr3[i][j].x, f[j].y - fr3[i][j].y, f[j].z - fr3[i][j].z), 0);
    irdsSide.set(k, path(15) >= path(16) ? 'L' : 'R');
  }
  return irdsSide.get(k) || 'L';
};

// ---------- Shred's verdict ----------
const HOLD = 20, BLEND = 10; // frames held still before/after, and blended between episodes (an episode is one rep)
function lerpFrame(a, b, k) { return a.map((p, i) => (p && b[i] ? { x: p.x + (b[i].x - p.x) * k, y: p.y + (b[i].y - p.y) * k, z: p.z + (b[i].z - p.z) * k } : p)); }
export function buildSet(eps) { // eps: [{ep, fr3}] in order -> { frames3d, windows: [{start, end}] }
  const all = [], win = [];
  eps.forEach(({ fr3 }, k) => {
    if (k === 0) for (let i = 0; i < HOLD; i++) all.push(fr3[0]);
    else { const prev = all[all.length - 1]; for (let i = 1; i <= BLEND; i++) all.push(lerpFrame(prev, fr3[0], i / BLEND)); for (let i = 0; i < 5; i++) all.push(fr3[0]); }
    const s = all.length; fr3.forEach(f => all.push(f)); const e = all.length;
    for (let i = 0; i < HOLD; i++) all.push(fr3[fr3.length - 1]);
    win.push({ start: s, end: e });
  });
  return { all, win };
}

const viewStat = { n: 0, off: 0 };
function shredVerdicts(task, eps, ex) {
  const { all, win } = buildSet(eps);
  const proj = projector(eps[0].fr3, task.ds, task.view, sideOf(eps[0].ep, task, eps[0].fr3), task.h);
  const frames = all.map((fr, i) => ({ t: i * 1000 / FPS, px: proj(fr) }));
  // The app first maps the person standing still (js/lockon.js) and judges "back to standing" against that standing
  // height. The 'stand in view' step itself is skipped here (UI-PRMD's squat is done with the arms overhead, which
  // lifts the shoulders so the lock's thigh-length test fails on some people even when standing); instead the person's
  // standing proportions are taken from their most upright frame of the first episode (highest hips), as the lock would.
  const f0 = eps[0].fr3, tall = f0.reduce((b, f) => (f[23].y + f[24].y > b[23].y + b[24].y ? f : b), f0[0]);
  const standRef = proportions(proj(tall)).standH;
  // The camera is placed where the exercise's set-up asks, so the engine is told that view (its own guess, viewOf, is
  // kept as a finding: how often it would have disagreed).
  const run = runSet(frames, ex, { w: W, h: H, lock: false, collect: true, model: !!task.useModel, P: task.P || null, onFrame: (t, m, e) => {
    if (standingFor(ex)) e.standRef = standRef;
    if (e.view !== task.view && !e.forced) { e.view = task.view; e.autoView = false; e.forced = true; }
    viewStat.n++; if (m.viewGuess && m.viewGuess !== task.view) viewStat.off++;
  } });
  // An episode owns the time from its first frame to the next episode's first frame (its rep is counted as the person
  // gets back to the start, and judged up to 12 frames later, inside the hold).
  const owner = tMs => { const f = tMs * FPS / 1000; let o = -1; for (let k = 0; k < win.length; k++) if (win[k].start <= f + 0.5) o = k; return o; };
  const out = eps.map(() => ({ counted: 0, unsure: false, faults: new Set(), checks: new Set(), always: new Set(), notDeep: false, rows: null, model: null, modelUnsure: false }));
  for (const r of run.reps) { const k = owner(r.t); if (k < 0) continue; const o = out[k]; o.counted++; o.unsure ||= r.unsure; if (!o.rows) { o.rows = r.rows; o.model = r.model; o.modelUnsure = r.modelUnsure; o.ruleFlag = r.ruleFlag; o.view = run.engine?.view; } r.faults.forEach(x => o.faults.add(x)); r.checks.forEach(x => o.checks.add(x)); }
  for (const ev of run.events) {
    const k = owner(ev.t); if (k < 0) continue;
    if (ev.type === 'fault' || ev.type === 'active') ev.ids.forEach(x => out[k].always.add(x));
    if (ev.type === 'live' && (ev.notDeep || ev.shallow)) out[k].notDeep = true; // not deep enough (squats) / too short to count (others)
  }
  return out.map(o => {
    const judged = o.counted > 0 && !o.unsure;
    const engineClean = judged && !o.faults.size;
    const strictClean = engineClean && !o.checks.size && !o.always.size && !o.notDeep;
    return { counted: o.counted, judged, engineClean, strictClean, rows: o.rows, model: o.model, modelUnsure: o.modelUnsure, ruleFlag: !!o.ruleFlag, view: o.view, ids: [...o.faults, ...o.checks, ...o.always, ...(o.notDeep ? [ex.depthRule ? 'not_deep' : 'too_short'] : [])] };
  });
}

// ---------- features for the trained model ----------
const SIGNALS = ['knee', 'hip', 'elbow', 'armOut', 'torsoLean', 'neck', 'sideTilt', 'shoulderAbd', 'kneeRatio', 'pelvisTilt', 'hipX', 'ankleX', 'wristH'];
function frameSignals(px, ex, view, side) {
  const m = ex.metrics(px, view, view === 'side' ? (side === 'R' ? 'right' : 'left') : null);
  const T = dist(mid(px[11], px[12]), mid(px[23], px[24])) || 1;
  const sh = side === 'R' ? [px[24], px[12], px[14]] : [px[23], px[11], px[13]];
  return {
    knee: m.knee, hip: m.hip, elbow: m.elbow, armOut: m.armOut, torsoLean: m.torsoLean, neck: m.neck, sideTilt: m.sideTilt,
    shoulderAbd: angle(...sh),
    kneeRatio: dist(px[25], px[26]) / (dist(px[27], px[28]) || 1),
    pelvisTilt: Math.atan2(px[24].y - px[23].y, Math.abs(px[24].x - px[23].x) || 1e-6) * 180 / Math.PI,
    hipX: mid(px[23], px[24]).x / T, ankleX: mid(px[27], px[28]).x / T,
    wristH: ((side === 'R' ? px[12] : px[11]).y - (side === 'R' ? px[16] : px[15]).y) / T,
  };
}
export function featureNames(timing = true) {
  const n = [];
  for (const s of SIGNALS) n.push(`${s}_min`, `${s}_max`, `${s}_range`, `${s}_mean`);
  if (timing) n.push('duration_s', 'time_to_extreme');
  return n;
}
function features(task, ep, fr3, ex, timing = true) {
  const side = sideOf(ep, task, fr3), proj = projector(fr3, task.ds, task.view, side, task.h);
  const rows = fr3.map(f => frameSignals(proj(f), ex, task.view, side));
  const v = [];
  for (const s of SIGNALS) {
    const x = rows.map(r => r[s]).filter(Number.isFinite);
    if (!x.length) { v.push(NaN, NaN, NaN, NaN); continue; }
    const mn = Math.min(...x), mx = Math.max(...x);
    v.push(mn, mx, mx - mn, x.reduce((a, b) => a + b, 0) / x.length);
  }
  if (timing) {
    const p = rows.map(r => r[ex.primary === 'knee' ? 'knee' : ex.primary === 'elbow' ? 'elbow' : 'shoulderAbd']);
    const ref = p[0]; let ext = 0, best = -1; p.forEach((x, i) => { if (Number.isFinite(x) && Math.abs(x - ref) > best) { best = Math.abs(x - ref); ext = i; } });
    v.push(fr3.length / FPS, ext / FPS);
  }
  return v;
}

/**
 * Per-frame signals for tuning Shred's own rules (tools/rehab-eval/tune.mjs): the same projection and ex.metrics the
 * engine sees. shoulder: arm elevation; lean / sideTilt: trunk angles; hipXn: hip position in torso lengths (middle of
 * the body facing the camera); elbow; shrug: ear above shoulder on the moving side, in torso lengths.
 */
function series(task, ep, fr3, ex) {
  const side = sideOf(ep, task, fr3), proj = projector(fr3, task.ds, task.view, side, task.h);
  const out = { shoulder: [], lean: [], sideTilt: [], hipXn: [], elbow: [], shrug: [] };
  for (const f of fr3) {
    const px = proj(f), m = ex.metrics(px, task.view, task.view === 'side' ? (side === 'R' ? 'right' : 'left') : null);
    const T = m.T || 1, sh = side === 'R' ? px[12] : px[11], ear = side === 'R' ? px[8] : px[7];
    out.shoulder.push(m.shoulder); out.lean.push(m.torsoLean); out.sideTilt.push(m.sideTilt);
    out.hipXn.push(task.view === 'front' ? m.pos?.mid?.hipXn ?? m.hipXn : m.hipXn); out.elbow.push(m.elbow);
    out.shrug.push(ear && sh ? (sh.y - ear.y) / T : NaN);
  }
  return out;
}

// ---------- logistic regression (L2, class-balanced, Newton steps) ----------
function fitLR(X, y, lambda = 1) {
  const d = X[0].length, mu = new Array(d).fill(0), sd = new Array(d).fill(0);
  for (let j = 0; j < d; j++) {
    const col = X.map(r => r[j]).filter(Number.isFinite); const m = col.length ? col.reduce((a, b) => a + b, 0) / col.length : 0;
    mu[j] = m; sd[j] = Math.sqrt(col.reduce((a, b) => a + (b - m) ** 2, 0) / Math.max(1, col.length)) || 1;
  }
  const Z = X.map(r => [1, ...r.map((x, j) => (Number.isFinite(x) ? (x - mu[j]) / sd[j] : 0))]);
  const n1 = y.filter(v => v === 1).length, n0 = y.length - n1;
  const wt = y.map(v => (v === 1 ? y.length / (2 * n1 || 1) : y.length / (2 * n0 || 1)));
  let b = new Array(d + 1).fill(0);
  for (let it = 0; it < 30; it++) {
    const g = new Array(d + 1).fill(0), Hm = Array.from({ length: d + 1 }, () => new Array(d + 1).fill(0));
    Z.forEach((z, i) => {
      const p = 1 / (1 + Math.exp(-z.reduce((a, x, j) => a + x * b[j], 0))), w = wt[i];
      for (let j = 0; j <= d; j++) { g[j] += w * (p - y[i]) * z[j]; const s = w * p * (1 - p) * z[j]; for (let k = 0; k <= d; k++) Hm[j][k] += s * z[k]; }
    });
    for (let j = 1; j <= d; j++) { g[j] += lambda * b[j]; Hm[j][j] += lambda; }
    Hm[0][0] += 1e-6;
    const step = solve(Hm, g); if (!step) break;
    b = b.map((x, j) => x - step[j]);
    if (Math.max(...step.map(Math.abs)) < 1e-6) break;
  }
  return { b, mu, sd, predict: r => 1 / (1 + Math.exp(-(b[0] + r.reduce((a, x, j) => a + (Number.isFinite(x) ? (x - mu[j]) / sd[j] : 0) * b[j + 1], 0)))) };
}
function solve(A, g) {
  const n = g.length, M = A.map((r, i) => [...r, g[i]]);
  for (let c = 0; c < n; c++) {
    let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    if (Math.abs(M[p][c]) < 1e-12) return null; [M[c], M[p]] = [M[p], M[c]];
    for (let r = 0; r < n; r++) if (r !== c) { const f = M[r][c] / M[c][c]; for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k]; }
  }
  return M.map((r, i) => r[n] / r[i]);
}

// ---------- metrics ----------
// truth: 1 = labelled incorrect (positive class), pred: 1 = flagged (not called clean).
function metrics(truth, pred) {
  let tp = 0, fn = 0, tn = 0, fp = 0;
  truth.forEach((t, i) => { if (t) pred[i] ? tp++ : fn++; else pred[i] ? fp++ : tn++; });
  const sens = tp + fn ? tp / (tp + fn) : NaN, spec = tn + fp ? tn / (tn + fp) : NaN;
  return { tp, fn, tn, fp, sens, spec, ba: (sens + spec) / 2 };
}
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32); }
function bootstrap(rows, preds, B = BOOT) { // rows: [{subj, truth}], preds: {name: [0/1]}
  const subs = [...new Set(rows.map(r => r.subj))], by = Object.fromEntries(subs.map(s => [s, []]));
  rows.forEach((r, i) => by[r.subj].push(i));
  const R = rng(12345), names = Object.keys(preds), dist = Object.fromEntries(names.map(n => [n, { ba: [], sens: [], spec: [] }])), diff = [];
  for (let b = 0; b < B; b++) {
    const idx = []; for (let k = 0; k < subs.length; k++) idx.push(...by[subs[Math.floor(R() * subs.length)]]);
    const t = idx.map(i => rows[i].truth), got = {};
    for (const n of names) { const m = metrics(t, idx.map(i => preds[n][i])); got[n] = m; for (const k of ['ba', 'sens', 'spec']) if (Number.isFinite(m[k])) dist[n][k].push(m[k]); }
    if (names.length >= 2 && Number.isFinite(got[names[1]].ba) && Number.isFinite(got[names[0]].ba)) diff.push(got[names[1]].ba - got[names[0]].ba);
  }
  const ci = a => { const s = [...a].sort((x, y) => x - y); return s.length ? [s[Math.floor(0.025 * s.length)], s[Math.floor(0.975 * s.length) - 1]] : [NaN, NaN]; };
  return { ci: Object.fromEntries(names.map(n => [n, { ba: ci(dist[n].ba), sens: ci(dist[n].sens), spec: ci(dist[n].spec) }])), diff: ci(diff), pDiffLe0: diff.length ? diff.filter(d => d <= 0).length / diff.length : NaN };
}

// ---------- main ----------
/** The labelled episodes of a task, each with Shred's verdict and the trained model's features. */
export function buildRows(task) {
  const moves = [].concat(task.move);
  const eps = meta.episodes.filter(e => e.ds === task.ds && moves.includes(e.move) && (e.label === 0 || e.label === 1) && (!task.patients || /^2/.test(e.subj)));
  viewStat.n = 0; viewStat.off = 0;
  if (!eps.length) return null;
  const base = exFor(task.libId);
  const exFor2 = ep => (task.seatedName && ep.pos && !['standing', 'stand'].includes(ep.pos) ? { ...base, name: task.seatedName } : base);
  // Sets: UI-PRMD = one person, one movement, one label (the 10 correct, then the 10 incorrect, as separate sets);
  // IntelliRehabDS = one person, one session, one gesture, in repetition order (labels mixed, as recorded).
  const key = e => (task.ds === 'uiprmd' ? `${e.subj}|${e.move}|${e.label}` : `${e.subj}|${e.sess}|${e.move}|${e.pos}`);
  const groups = {}; eps.forEach(e => (groups[key(e)] ||= []).push(e));
  const rows = [];
  for (const g of Object.values(groups)) {
    g.sort((a, b) => a.rep - b.rep);
    const items = g.map(ep => ({ ep, fr3: frames3d(ep) })).filter(x => x.fr3.length >= 5);
    if (!items.length) continue;
    if (task.ds === 'irds') { // the moving arm, from all of the set's episodes together
      const path = j => items.reduce((t, { fr3 }) => t + fr3.slice(1).reduce((a, f, i) => a + Math.hypot(f[j].x - fr3[i][j].x, f[j].y - fr3[i][j].y, f[j].z - fr3[i][j].z), 0), 0);
      const e0 = items[0].ep; irdsSide.set(`${e0.subj}|${e0.sess}|${e0.move}|${e0.pos}`, path(15) >= path(16) ? 'L' : 'R');
    }
    const ex = exFor2(items[0].ep);
    const v = shredVerdicts(task, items, ex);
    if (args.includes('--debug')) items.forEach((it, k) => { if (!v[k].counted) console.log('uncounted', it.ep.subj, it.ep.move, it.ep.label, it.ep.rep, 'set pos', k, 'frames', it.fr3.length); });
    items.forEach((it, k) => rows.push({ subj: it.ep.subj, truth: it.ep.label === 0 ? 1 : 0, pos: it.ep.pos, shred: v[k], feat: features(task, it.ep, it.fr3, ex, true), featNoT: features(task, it.ep, it.fr3, ex, false), sig: args.includes('--series') || process.env.REHAB_SERIES ? series(task, it.ep, it.fr3, ex) : null }));
  }
  return rows;
}

function runTask(task) {
  const rows = buildRows(task); if (!rows) return null;
  if (args.includes('--diag')) { // which Shred checks fire on correct vs incorrect reps, and how many are not counted
    for (const [lab, t] of [['correct', 0], ['incorrect', 1]]) {
      const rs = rows.filter(r => r.truth === t), ids = {};
      rs.forEach(r => new Set(r.shred.ids).forEach(id => { ids[id] = (ids[id] || 0) + 1; }));
      console.log(`  diag ${lab}: n=${rs.length} notCounted=${rs.filter(r => !r.shred.counted).length} unsure=${rs.filter(r => r.shred.counted && !r.shred.judged).length} clean=${rs.filter(r => r.shred.strictClean).length}`, JSON.stringify(ids));
    }
  }
  // Leave-one-person-out
  const subs = [...new Set(rows.map(r => r.subj))];
  const pModel = new Array(rows.length).fill(0), pNoT = new Array(rows.length).fill(0);
  let skipped = 0;
  for (const s of subs) {
    const tr = rows.filter(r => r.subj !== s), te = rows.map((r, i) => [r, i]).filter(([r]) => r.subj === s);
    if (new Set(tr.map(r => r.truth)).size < 2) { skipped++; te.forEach(([, i]) => { pModel[i] = 0; pNoT[i] = 0; }); continue; }
    const m1 = fitLR(tr.map(r => r.feat), tr.map(r => r.truth)), m2 = fitLR(tr.map(r => r.featNoT), tr.map(r => r.truth));
    te.forEach(([r, i]) => { pModel[i] = m1.predict(r.feat) >= 0.5 ? 1 : 0; pNoT[i] = m2.predict(r.featNoT) >= 0.5 ? 1 : 0; });
  }
  const full = fitLR(rows.map(r => r.feat), rows.map(r => r.truth));
  const names = featureNames(true), top = full.b.slice(1).map((w, j) => [names[j], w]).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 6);
  const truth = rows.map(r => r.truth);
  const preds = {
    shredStrict: rows.map(r => (r.shred.strictClean ? 0 : 1)),
    model: pModel,
    modelNoTiming: pNoT,
    shredEngine: rows.map(r => (r.shred.engineClean ? 0 : 1)),
  };
  const res = Object.fromEntries(Object.entries(preds).map(([n, p]) => [n, metrics(truth, p)]));
  const boot = bootstrap(rows, { shredStrict: preds.shredStrict, model: preds.model });
  const boot2 = bootstrap(rows, { shredStrict: preds.shredStrict, modelNoTiming: preds.modelNoTiming });
  const boot3 = bootstrap(rows, { shredEngine: preds.shredEngine, x: preds.shredEngine });
  // What Shred flagged, on correct and on incorrect episodes
  const why = { correct: {}, incorrect: {} };
  rows.forEach(r => { const b = r.truth ? why.incorrect : why.correct; (r.shred.ids.length ? r.shred.ids : (r.shred.counted ? ['(clean)'] : ['(not counted)'])).forEach(id => (b[id] = (b[id] || 0) + 1)); });
  const notCounted = rows.filter(r => !r.shred.counted).length;
  return { task: task.key, label: task.label, viewGuessOff: viewStat.n ? viewStat.off / viewStat.n : null, n: rows.length, people: subs.length, nIncorrect: truth.filter(Boolean).length, notCounted, skippedFolds: skipped, res, ci: { ...boot.ci, modelNoTiming: boot2.ci.modelNoTiming, shredEngine: boot3.ci.shredEngine }, diffModelMinusShred: boot.diff, pModelNotBetter: boot.pDiffLe0, diffNoTimingMinusShred: boot2.diff, why, topFeatures: top, rowsSummary: rowSignals(task, rows) };
}

// Simple per-label medians of a few features, to check Shred thresholds against the data.
function rowSignals(task, rows) {
  const names = featureNames(true), pick = ['knee_min', 'torsoLean_max', 'kneeRatio_min', 'shoulderAbd_max', 'elbow_min', 'elbow_max', 'hip_min', 'sideTilt_max', 'hipX_range', 'ankleX_range', 'duration_s'];
  const med = a => { const s = a.filter(Number.isFinite).sort((x, y) => x - y); return s.length ? Math.round(10 * s[s.length >> 1]) / 10 : null; };
  const q = (a, p) => { const s = a.filter(Number.isFinite).sort((x, y) => x - y); return s.length ? Math.round(10 * s[Math.floor(p * (s.length - 1))]) / 10 : null; };
  const out = {};
  for (const k of pick) { const j = names.indexOf(k); for (const [lab, t] of [['correct', 0], ['incorrect', 1]]) { const v = rows.filter(r => r.truth === t).map(r => r.feat[j]); out[`${k}|${lab}`] = { p10: q(v, 0.1), med: med(v), p90: q(v, 0.9) }; } }
  return out;
}

export { meta, W, H, FPS, fitLR, metrics };
const only = argv('--task');
if (import.meta.url === `file://${process.argv[1]}`) {
const results = [];
for (const t of TASKS) {
  if (only && t.key !== only) continue;
  const r = runTask(t); if (!r) { console.log('no data for', t.key); continue; }
  results.push(r);
  const f = x => (Number.isFinite(x) ? (100 * x).toFixed(0) : '–'), c = a => `${f(a[0])}–${f(a[1])}`;
  console.log(`\n== ${r.label}  (${r.n} episodes, ${r.nIncorrect} labelled incorrect, ${r.people} people, Shred counted no rep on ${r.notCounted}; Shred's own view guess disagreed on ${f(r.viewGuessOff)}% of frames)`);
  for (const n of ['shredStrict', 'shredEngine', 'model', 'modelNoTiming']) {
    const m = r.res[n], ci = r.ci[n];
    console.log(`  ${n.padEnd(14)} BA ${f(m.ba)}% [${ci ? c(ci.ba) : ''}]  sens ${f(m.sens)}% (${m.tp}/${m.tp + m.fn}) [${ci ? c(ci.sens) : ''}]  spec ${f(m.spec)}% (${m.tn}/${m.tn + m.fp}) [${ci ? c(ci.spec) : ''}]`);
  }
  console.log(`  model - Shred BA: [${c(r.diffModelMinusShred)}] (share of resamples where the model is not better: ${f(r.pModelNotBetter)}%); no-timing model - Shred: [${c(r.diffNoTimingMinusShred)}]`);
  console.log('  Shred flags on correct:', JSON.stringify(r.why.correct), '\n  Shred flags on incorrect:', JSON.stringify(r.why.incorrect));
  console.log('  top model weights:', r.topFeatures.map(([k, w]) => `${k} ${w.toFixed(2)}`).join(', '));
}
writeFileSync(join(DIR, 'results.json'), JSON.stringify(results, null, 1));
}
