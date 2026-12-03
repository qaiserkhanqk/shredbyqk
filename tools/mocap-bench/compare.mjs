// Compares the app's camera knee and hip angles with motion capture (an OpenSim inverse-kinematics .mot file, e.g. from
// the OpenCap lab-validation dataset, Uhlrich et al. 2023, doi 10.1371/journal.pcbi.1011462).
//   node tools/mocap-bench/compare.mjs <landmarks.json from landmarks.cjs> <ik.mot> [--side r|l] [--json]
// The angles are computed with the app's own code (js/angles.js): knee bend = 180 − hip-knee-ankle angle on the
// chosen side; hip bend = 180 − shoulder-hip-knee angle. Frames are used only when those joints are seen at
// confidence ≥ 0.6, as the app's range tests do (js/rom.js). The two clocks are lined up by the time shift (±3 s)
// that best matches the knee curves, because the video and the mocap do not start together.
// Hip: OpenSim's hip_flexion is the thigh against the PELVIS; the app's is the thigh against the TRUNK (shoulder-hip
// line), which also contains the lower-back bend. A hip bias is partly this difference in definition, not error.
// Reports mean absolute error, bias (app minus mocap), RMSE, and the error at the deepest point of each repetition.
// What this shows: the error of a 2D single-camera angle against markers for that camera view. Not a clinical
// validation, and one subject's numbers are not the app's accuracy: report across subjects and views.
import fs from 'fs';
import { angle } from '../../js/angles.js';

export function readMot(text) {
  const lines = text.split(/\r?\n/), h = lines.findIndex(l => /^endheader/i.test(l.trim()));
  const head = lines[h + 1].trim().split(/\s+/), rows = [];
  for (const l of lines.slice(h + 2)) { const v = l.trim().split(/\s+/).map(Number); if (v.length === head.length && v.every(Number.isFinite)) rows.push(v); }
  const col = name => { const i = head.indexOf(name); return i < 0 ? null : rows.map(r => r[i]); };
  return { t: col('time'), col, head, header: lines.slice(0, h).join('\n') };
}

/** The app's 2D angles per frame, NaN where the joints are not seen clearly. */
export function appAngles(lm, side = 'r') {
  const [sh, hip, kn, an] = side === 'r' ? [12, 24, 26, 28] : [11, 23, 25, 27];
  const ok = (px, ids) => px && ids.every(i => px[i] && px[i].v >= 0.6);
  return lm.frames.map(f => ({ t: f.t / 1000,
    knee: ok(f.px, [hip, kn, an]) ? 180 - angle(f.px[hip], f.px[kn], f.px[an]) : NaN,
    hip: ok(f.px, [sh, hip, kn]) ? 180 - angle(f.px[sh], f.px[hip], f.px[kn]) : NaN }));
}

const interp = (ts, ys, t) => { if (t < ts[0] || t > ts.at(-1)) return NaN; let lo = 0, hi = ts.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (ts[m] <= t) lo = m; else hi = m; } const f = (t - ts[lo]) / ((ts[hi] - ts[lo]) || 1); return ys[lo] + f * (ys[hi] - ys[lo]); };

/** Best time shift (s) of the app clock onto the mocap clock: largest correlation of the knee curves. */
export function bestShift(app, mt, my, range = 3, step = 1 / 60, tie = 0.002) {
  let best = { shift: 0, r: -Infinity };
  for (let s = -range; s <= range + 1e-9; s += step) {
    const xs = [], ys = [];
    for (const a of app) { if (!Number.isFinite(a.knee)) continue; const m = interp(mt, my, a.t + s); if (Number.isFinite(m)) { xs.push(a.knee); ys.push(m); } }
    if (xs.length < 30) continue;
    const mx = xs.reduce((p, v) => p + v, 0) / xs.length, mm = ys.reduce((p, v) => p + v, 0) / ys.length;
    let sxy = 0, sxx = 0, syy = 0; for (let i = 0; i < xs.length; i++) { const dx = xs[i] - mx, dy = ys[i] - mm; sxy += dx * dy; sxx += dx * dx; syy += dy * dy; }
    // Squats repeat, so a whole-rep slip can fit almost as well: on a near-tie keep the smaller shift.
    const r = sxy / Math.sqrt(sxx * syy); if (r > best.r + tie || (r > best.r - tie && Math.abs(s) < Math.abs(best.shift))) best = { shift: +s.toFixed(4), r: Math.max(r, best.r) };
  }
  return best;
}

export function errors(pairs) {
  const d = pairs.map(([a, m]) => a - m);
  if (!d.length) return null;
  const mean = d.reduce((p, v) => p + v, 0) / d.length;
  return { n: d.length, mae: d.reduce((p, v) => p + Math.abs(v), 0) / d.length, bias: mean, rmse: Math.sqrt(d.reduce((p, v) => p + v * v, 0) / d.length) };
}

/** Deepest point of each repetition in the mocap knee curve (runs above 60% of its range), app vs mocap there. */
export function peakErrors(pairs) {
  const m = pairs.map(p => p[1]), lo = Math.min(...m), hi = Math.max(...m), thr = lo + 0.6 * (hi - lo), out = [];
  let run = [];
  for (const p of [...pairs, null]) {
    if (p && p[1] > thr) run.push(p);
    else { if (run.length >= 5) { const pk = run.reduce((a, b) => (b[1] > a[1] ? b : a)); out.push(pk[0] - pk[1]); } run = []; }
  }
  return out;
}

export function compare(lm, mot, side = 'r') {
  const app = appAngles(lm, side), mt = mot.t;
  let mk = mot.col(`knee_angle_${side}`), mh = mot.col(`hip_flexion_${side}`);
  if (!mt || !mk) throw new Error(`the .mot has no time or knee_angle_${side} column`);
  // Some OpenSim models store knee bend as negative degrees; the app's is positive. Radians are converted too.
  const med = a => [...a].sort((x, y) => x - y)[a.length >> 1];
  const flipped = med(mk) < 0; if (flipped) mk = mk.map(v => -v);
  if (/inDegrees\s*=\s*no/i.test(mot.header || '')) { mk = mk.map(v => v * 180 / Math.PI); mh &&= mh.map(v => v * 180 / Math.PI); }
  const coarse = bestShift(app, mt, mk), fine = bestShift(app.map(a => ({ ...a, t: a.t + coarse.shift })), mt, mk, 1 / 60, 1 / 600, 0);
  const shift = +(coarse.shift + fine.shift).toFixed(4), r = fine.r;
  const knee = [], hip = [];
  for (const a of app) {
    const k = interp(mt, mk, a.t + shift); if (Number.isFinite(a.knee) && Number.isFinite(k)) knee.push([a.knee, k]);
    if (mh) { const h = interp(mt, mh, a.t + shift); if (Number.isFinite(a.hip) && Number.isFinite(h)) hip.push([a.hip, h]); }
  }
  return { side, shift, flipped, corr: +r.toFixed(3), framesSeen: app.filter(a => Number.isFinite(a.knee)).length, frames: app.length,
    knee: errors(knee), kneePeaks: peakErrors(knee), hip: errors(hip) };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [lmFile, motFile] = process.argv.slice(2), side = process.argv.includes('--side') ? process.argv[process.argv.indexOf('--side') + 1] : 'r';
  if (!lmFile || !motFile) { console.error('usage: node tools/mocap-bench/compare.mjs <landmarks.json> <ik.mot> [--side r|l] [--json]'); process.exit(2); }
  const res = compare(JSON.parse(fs.readFileSync(lmFile, 'utf8')), readMot(fs.readFileSync(motFile, 'utf8')), side);
  if (process.argv.includes('--json')) { console.log(JSON.stringify(res)); process.exit(0); }
  const f = e => (e ? `MAE ${e.mae.toFixed(1)}°, bias ${e.bias >= 0 ? '+' : ''}${e.bias.toFixed(1)}°, RMSE ${e.rmse.toFixed(1)}° (${e.n} frames)` : 'no frames');
  console.log(`clocks lined up: app + ${res.shift} s (knee curves correlate ${res.corr}); joints seen clearly in ${res.framesSeen}/${res.frames} frames`);
  console.log(`knee bend: ${f(res.knee)}`);
  console.log(`  deepest point of each rep, app minus mocap: ${res.kneePeaks.map(v => `${v >= 0 ? '+' : ''}${v.toFixed(1)}°`).join(', ') || '–'}`);
  console.log(`hip bend: ${f(res.hip)}`);
}
