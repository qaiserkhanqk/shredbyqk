// Hybrid 3D: the instant on-phone result (Apple 3D pose, or the 2D camera method) fused with the later server result
// (SAM 3D Body + OpenSim, js/server3d.js), one joint angle at a time. Pure maths; tests: tests/fuse3d.test.mjs.
//  1. each engine's series is cleaned of single-frame spikes;
//  2. the two clips are lined up in time by cross-correlating a shared signal (knee bend, else hip bend, else trunk
//     lean), after resampling both to one rate (the engines run at different frame rates);
//  3. per frame and per angle the values are combined with inverse-variance weights. Each engine's spread (degrees)
//     comes from its own per-angle confidence (Apple) or a plane prior (server, 2D camera) taken from published
//     single-camera tests (RESEARCH-3D-BIOMECH-2026-12-10): side-on bending is trusted from both; side-to-side and
//     turning angles lean on the server, with Apple's front-view knee angle kept as lower confidence;
//  4. where the two disagree by more than a threshold the less trusted value is dropped for that frame and counted;
//     an angle where that happens often is flagged.
// Nothing here makes a number "accurate": it is still an estimate from one camera.
// Missing stays missing (13 Dec 2026 review): a hidden or missing point arrives as NaN (js/lab3d.js), null, '' or junk;
// none of it is read as 0°, an angle the instant report calls "not measured" (seen in too few frames) is not fused
// from its few frames, a key moment with no value is null (not NaN), and the report names what stayed unmeasured.
import { MIN_COVERAGE } from './lab3d.js';

export const ENGINE_LABEL = { apple: 'Apple 3D', camera2d: '2D camera', server: 'server 3D' };
export const fusedEngineName = instant => `${ENGINE_LABEL[instant] || ENGINE_LABEL.camera2d} + ${ENGINE_LABEL.server}`;

export const PLANE = {
  kneeL: 'sagittal', kneeR: 'sagittal', hipL: 'sagittal', hipR: 'sagittal', trunkLean: 'sagittal', elbowL: 'sagittal',
  elbowR: 'sagittal', ankleL: 'sagittal', ankleR: 'sagittal',
  valgusL: 'frontal', valgusR: 'frontal', hipAddL: 'frontal', hipAddR: 'frontal', sideBend: 'frontal',
  separation: 'transverse', pelvisRot: 'transverse', shoulderRot: 'transverse', hipRotL: 'transverse', hipRotR: 'transverse',
};
/** Typical spread (degrees) of the server pipeline per angle (published SAM 3D Body / OpenSim figures, rounded up). */
const SERVER_SIGMA = { kneeL: 5, kneeR: 5, hipL: 6.5, hipR: 6.5, trunkLean: 6, elbowL: 6, elbowR: 6, ankleL: 7, ankleR: 7, frontal: 7.5, transverse: 9 };
/** Apple 3D: spread at full confidence by plane; divided by the per-angle confidence. Rotations aren't reported. */
const APPLE_BASE = { sagittal: 6, frontal: 10, transverse: Infinity };
/** The two-camera 2D method (no per-angle confidence): plane priors. The front camera sees side-to-side well. */
const CAMERA2D_SIGMA = { sagittal: 7, frontal: 8, transverse: 12 };
/** Hip bend: the server measures thigh against pelvis, the app thigh against trunk. A constant offset is removed. */
const DEF_OFFSET = new Set(['hipL', 'hipR']);

export const FUSE_OPTS = { spikeDeg: 25, minDisagreeDeg: 10, disagreeSigmas: 2, flagFraction: 0.2, maxLagSec: 3, weakSync: 0.5 };

const fin = Number.isFinite;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const median = a => { const s = a.filter(fin).sort((x, y) => x - y); if (!s.length) return NaN; const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
/** A number, or NaN: only real numbers and numeric text count. null, '', true, [] and objects are missing, not 0°. */
const num = v => (typeof v === 'number' ? (fin(v) ? v : NaN) : typeof v === 'string' && v.trim() !== '' && fin(+v) ? +v : NaN);
/** Same rule as js/lab3d.js report(): seen in too few frames means "not measured", so the few values are dropped. */
const covered = v => v.filter(fin).length >= Math.max(2, MIN_COVERAGE * v.length);

/** Spread (degrees) of one engine for one angle. */
export function sigmaFor(engine, key, { conf = null, tracked = 1 } = {}) {
  const plane = PLANE[key] || 'sagittal';
  if (engine === 'server') return (SERVER_SIGMA[key] ?? SERVER_SIGMA[plane] ?? 7) / clamp(fin(tracked) ? tracked : 1, 0.3, 1);
  if (engine === 'apple') { const c = fin(conf) ? conf : 0.5; return APPLE_BASE[plane] / clamp(c, 0.15, 1); }
  return CAMERA2D_SIGMA[plane];
}

/** Single-frame spikes: more than spikeDeg from the 5-frame running median → empty. */
export function despike(v, spikeDeg = FUSE_OPTS.spikeDeg) {
  return v.map((x, i) => {
    if (!fin(x)) return NaN;
    const m = median(v.slice(Math.max(0, i - 2), i + 3));
    return fin(m) && Math.abs(x - m) > spikeDeg ? NaN : x;
  });
}

/** Linear interpolation of (t, v) at time x; NaN outside the clip or next to a gap. t ascending. */
export function interpAt(t, v, x) {
  const n = t.length; if (!n || !(x >= t[0] - 1e-9) || !(x <= t[n - 1] + 1e-9)) return NaN;
  let lo = 0, hi = n - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (t[m] <= x) lo = m; else hi = m; }
  if (Math.abs(t[lo] - x) < 1e-9) return v[lo];
  if (Math.abs(t[hi] - x) < 1e-9) return v[hi];
  const a = v[lo], b = v[hi]; if (!fin(a) || !fin(b)) return NaN;
  return a + (b - a) * ((x - t[lo]) / (t[hi] - t[lo]));
}

const hzOf = t => { const d = []; for (let i = 1; i < t.length; i++) d.push(t[i] - t[i - 1]); const m = median(d); return fin(m) && m > 0 ? 1 / m : 30; };

/** The shared signal used to line the clips up: mean knee bend, else hip bend, else trunk lean. */
export function syncSignal(s, n) {
  for (const pair of [['kneeL', 'kneeR'], ['hipL', 'hipR'], ['trunkLean']]) {
    const sig = Array.from({ length: n }, (_, i) => { const v = pair.map(k => s[k]?.[i]).filter(fin); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : NaN; });
    if (sig.filter(fin).length >= Math.max(5, n * 0.3)) return { name: pair[0].replace(/[LR]$/, ''), sig };
  }
  return null;
}

/**
 * Time offset between two engines: tA ≈ tB + lag. Both series are resampled to one rate (the faster of the two,
 * at most 60 a second), then Pearson-correlated over every lag up to maxLagSec. Returns { lag, r, hz, signal }.
 */
export function align(A, B, { maxLagSec = FUSE_OPTS.maxLagSec } = {}) {
  const sa = syncSignal(A.s, A.t.length), sb = sa ? syncSignal(B.s, B.t.length) : null;
  if (!sa || !sb) return { lag: 0, r: NaN, hz: NaN, signal: null };
  const hz = Math.min(60, Math.max(hzOf(A.t), hzOf(B.t))), dt = 1 / hz;
  const grid = (t, v) => { const out = []; for (let x = t[0]; x <= t[t.length - 1] + 1e-9; x += dt) out.push(interpAt(t, v, x)); return out; };
  const ga = grid(A.t, sa.sig), gb = grid(B.t, sb.sig);
  const durA = A.t[A.t.length - 1] - A.t[0], durB = B.t[B.t.length - 1] - B.t[0];
  const maxLag = Math.round(Math.min(maxLagSec, 0.5 * Math.min(durA, durB) + Math.abs((A.t[0] - B.t[0]))) * hz);
  const off0 = Math.round((A.t[0] - B.t[0]) * hz); // grid index 0 of A sits at B grid index -off0 when lag is 0
  const minN = Math.max(8, Math.floor(0.4 * Math.min(ga.length, gb.length)));
  const corr = L => { // A[i] vs B[j], j = i + off0 - L  (tB = tA - lag)
    let n = 0, sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0;
    for (let i = 0; i < ga.length; i++) {
      const j = i + off0 - L, x = ga[i], y = gb[j];
      if (j < 0 || j >= gb.length || !fin(x) || !fin(y)) continue;
      n++; sx += x; sy += y; sxx += x * x; syy += y * y; sxy += x * y;
    }
    if (n < minN) return NaN;
    const vx = sxx - sx * sx / n, vy = syy - sy * sy / n;
    return vx > 1e-9 && vy > 1e-9 ? (sxy - sx * sy / n) / Math.sqrt(vx * vy) : NaN;
  };
  let best = 0, br = -Infinity; const rs = {};
  for (let L = -maxLag; L <= maxLag; L++) { const r = corr(L); rs[L] = r; if (fin(r) && r > br) { br = r; best = L; } }
  if (!fin(br)) return { lag: 0, r: NaN, hz, signal: sa.name };
  let frac = 0; const r0 = rs[best - 1], r2 = rs[best + 1];
  if (fin(r0) && fin(r2)) { const den = r0 - 2 * br + r2; if (den < 0) frac = clamp(0.5 * (r0 - r2) / den, -0.5, 0.5); }
  return { lag: (best + frac) / hz, r: +br.toFixed(3), hz, signal: sa.name };
}

/* ---------- Engine inputs ---------- */
/**
 * The instant engine. out: Apple's body3d.process() result, or { engine:'camera2d', t, series } for the 2D method.
 * Returns { engine, t, s: { key: [] }, conf: { key: 0–1 } }.
 */
export function instantInput({ engine, t, series, angles = null }) {
  const keys = new Set(); series.forEach(m => Object.keys(m || {}).forEach(k => PLANE[k] && keys.add(k)));
  const s = {}, notMeasured = [];
  for (const k of keys) { const v = despike(series.map(m => num(m?.[k]))); if (covered(v)) s[k] = v; else notMeasured.push(k); }
  const conf = angles ? Object.fromEntries(Object.entries(angles).map(([k, a]) => [k, num(a?.confidence)])) : null;
  return { engine: engine === 'apple' ? 'apple' : 'camera2d', t: (t || []).map(num), s, conf, notMeasured };
}
/** The server's result: { series: { t: [], key: [] }, info: { trackedFraction } }. */
export function serverInput(result) {
  const S = result?.series || {}, t0 = (Array.isArray(S.t) ? S.t : []).map(num);
  // Frames without a usable time (or out of order) can't be placed on the clock: they are dropped from every angle.
  const keep = []; let last = -Infinity; t0.forEach((x, i) => { if (fin(x) && x > last) { keep.push(i); last = x; } });
  const t = keep.map(i => t0[i]);
  const s = {}; for (const [k, v] of Object.entries(S)) if (k !== 't' && PLANE[k] && Array.isArray(v)) { const d = despike(keep.map(i => num(v[i]))); if (d.some(fin)) s[k] = d; }
  return { engine: 'server', t, s, tracked: num(result?.info?.trackedFraction) };
}

/* ---------- Fusion ---------- */
/**
 * Fuse the instant result (A, reference clock: its frame indices stay valid) with the server result (B).
 * names: { key: display name }. keyIndex: the instant report's key frame (deepest point, release) or null.
 * Returns { engine, sync: { lag, r, weak, signal }, t, angles: { key: { k, name, plane, sources, series, min, max,
 * range, at, sigma, serverShare, disagreeFrac, flag, note } }, order }.
 */
export function fuse(A, B, { names = {}, keyIndex = null, opts = {} } = {}) {
  const o = { ...FUSE_OPTS, ...opts };
  const sync = align(A, B, { maxLagSec: o.maxLagSec });
  const weak = !(sync.r >= o.weakSync);
  const keys = [...new Set([...Object.keys(A.s), ...Object.keys(B.s)])].filter(k => PLANE[k]);
  const angles = {};
  for (const k of keys) {
    const plane = PLANE[k];
    const a = A.s[k] || A.t.map(() => NaN);
    let b = A.t.map(x => (B.s[k] ? interpAt(B.t, B.s[k], x - sync.lag) : NaN));
    const sa = sigmaFor(A.engine, k, { conf: A.conf?.[k] }), sb = sigmaFor('server', k, { tracked: B.tracked });
    let offset = 0;
    if (DEF_OFFSET.has(k)) {
      const d = a.map((x, i) => b[i] - x).filter(fin);
      if (d.length >= 5) { offset = median(d); b = b.map(x => x - offset); }
    }
    const wa = fin(sa) && sa > 0 ? 1 / (sa * sa) : 0, wb = 1 / (sb * sb);
    const thr = Math.max(o.minDisagreeDeg, o.disagreeSigmas * Math.sqrt((fin(sa) ? sa * sa : 0) + sb * sb));
    let both = 0, dis = 0, onlyA = 0, onlyB = 0;
    const series = a.map((x, i) => {
      const y = b[i], hx = fin(x) && wa > 0, hy = fin(y);
      if (hx && hy) {
        both++;
        if (Math.abs(x - y) > thr) { dis++; return sa <= sb ? x : y; }
        return (x * wa + y * wb) / (wa + wb);
      }
      if (hx) { onlyA++; return x; }
      if (hy) { onlyB++; return y; }
      return NaN;
    });
    const v = series.filter(fin);
    if (!v.length) continue;
    const sources = [];
    if (both + onlyA > 0) sources.push(A.engine);
    if (both + onlyB > 0) sources.push('server');
    const sigma = both ? 1 / Math.sqrt(wa + wb) : onlyA >= onlyB ? sa : sb;
    const disagreeFrac = both ? dis / both : 0;
    const flag = both >= 10 && disagreeFrac > o.flagFraction;
    angles[k] = {
      k, name: names[k] || k, plane, sources, series,
      min: Math.min(...v), max: Math.max(...v), range: Math.max(...v) - Math.min(...v),
      at: keyIndex == null || !fin(series[keyIndex]) ? null : series[keyIndex],
      sigma: +sigma.toFixed(1), serverShare: both ? +(wb / (wa + wb)).toFixed(2) : sources.includes('server') ? 1 : 0,
      disagreeFrac: +disagreeFrac.toFixed(2), flag, offset: +offset.toFixed(1),
    };
    angles[k].note = noteFor(angles[k], A.engine);
  }
  // Angles nobody measured (instant "not measured" or empty, and nothing usable from the server): kept by key so the
  // report can say "not measured".
  const missing = [...new Set([...(A.notMeasured || []), ...keys])].filter(k => PLANE[k] && !angles[k]);
  return { engine: fusedEngineName(A.engine), sync: { ...sync, weak }, t: A.t.slice(), angles, missing, names };
}

/** A short line under each angle: which engines it came from, and whether they disagreed. */
export function noteFor(a, instant) {
  const I = ENGINE_LABEL[instant] || ENGINE_LABEL.camera2d, est = a.plane !== 'sagittal';
  let s;
  if (a.sources.length === 2) s = `From ${I} and ${ENGINE_LABEL.server} (server weighted ${Math.round(a.serverShare * 100)}%).`;
  else if (a.sources[0] === 'server') s = `${ENGINE_LABEL.server[0].toUpperCase()}${ENGINE_LABEL.server.slice(1)} only.`;
  else s = `${I} only${est ? ', lower confidence' : ''}.`;
  if (est) s += a.plane === 'frontal' ? ' Side-to-side angle: an estimate.' : ' Turning angle: a rough estimate.';
  if (a.offset && a.sources.length === 2) s += ' Server hip bend shifted to the app\'s definition (thigh against trunk).';
  if (a.flag) s += ` The two disagreed in ${Math.round(a.disagreeFrac * 100)}% of the clip; the more reliable one was used there. Use this number with care.`;
  return s;
}

/**
 * Report rows for the result screen, in the instant report's order, then angles only the server gives.
 * Also left–right flags worked out from the fused values, and one flag naming any angles the engines disagreed on.
 */
export function fusedReport(f, { order = [], keyLabel = null, preset = '', otherFlags = [] } = {}) {
  const ks = [...order.filter(k => f.angles[k]), ...Object.keys(f.angles).filter(k => !order.includes(k))];
  const rows = ks.map(k => { const a = f.angles[k]; return { key: k, name: a.name, min: a.min, max: a.max, range: a.range, at: a.at, sources: a.sources, flag: a.flag, note: a.note, sigma: a.sigma }; });
  // Rows of the instant report that neither engine measured: named here as "not measured" (no number, no row that a
  // caller could round to 0°). js/lab-ui.js shows them through flagsHTML(..., notMeasured).
  const notMeasured = [...new Set([...order.filter(k => !f.angles[k]), ...(f.missing || []).filter(k => order.includes(k))])].map(k => f.names?.[k] || k);
  const flags = [];
  for (const [l, r, nm] of [['kneeL', 'kneeR', 'Knee bend'], ['hipL', 'hipR', 'Hip bend']]) {
    const A = f.angles[l]?.max, B = f.angles[r]?.max;
    if (!fin(A) || !fin(B)) continue;
    const d = Math.abs(A - B), pct = Math.round(d / Math.max(1, Math.max(A, B)) * 100);
    if (d >= 10 && pct >= 10) flags.push(`${nm}: about ${Math.round(d)}° difference between left and right. Worth checking strength and mobility on the ${A < B ? 'left' : 'right'}.`);
  }
  flags.push(...otherFlags.filter(x => !/^(Knee bend|Hip bend):/.test(x)));
  const dis = rows.filter(r => r.flag).map(r => r.name.toLowerCase());
  if (dis.length) flags.push(`The two engines disagreed on ${dis.join(', ')}. Those numbers are less certain: film again side-on with the whole body in view.`);
  if (f.sync.weak) flags.push('The two results couldn\'t be lined up in time with confidence, so the combined numbers are less certain.');
  return { preset, key: keyLabel, rows, flags, engine: f.engine, notMeasured };
}

/* ---------- Scaling input for the server (OpenSim) ---------- */
const SEG = { thighM: [['leftHip>leftKnee', 'rightHip>rightKnee'], 0.28, 0.65], shankM: [['leftKnee>leftAnkle', 'rightKnee>rightAnkle'], 0.28, 0.6],
  upperArmM: [['leftShoulder>leftElbow', 'rightShoulder>rightElbow'], 0.18, 0.45], forearmM: [['leftElbow>leftWrist', 'rightElbow>rightWrist'], 0.15, 0.4] };
/**
 * Height and segment lengths for the server's OpenSim scaling, from Apple's result when it used LiDAR depth
 * (real metres). Without depth Apple's sizes are a guess, so only the profile height is sent.
 * Returns { heightCm, segments: { thighM, shankM, upperArmM, forearmM } | null, source: 'lidar' | 'profile' }.
 */
export function scalingInput(appleOut, profileHeightCm = null) {
  const info = appleOut?.ok ? appleOut.info : null;
  const prof = fin(+profileHeightCm) && profileHeightCm >= 100 && profileHeightCm <= 230 ? Math.round(profileHeightCm) : null;
  if (!info || !info.depth || !info.lidar) return { heightCm: prof, segments: null, source: 'profile' };
  const segments = {};
  for (const [name, [pair, lo, hi]] of Object.entries(SEG)) {
    const v = pair.map(p => info.bones?.[p]).filter(x => fin(x) && x >= lo && x <= hi);
    if (v.length) segments[name] = +(v.reduce((a, b) => a + b, 0) / v.length).toFixed(3);
  }
  const h = info.heightMeasured && fin(info.bodyHeight) && info.bodyHeight >= 1 && info.bodyHeight <= 2.3 ? Math.round(info.bodyHeight * 100) : prof;
  const ok = segments.thighM && segments.shankM;
  return { heightCm: h, segments: ok ? segments : null, source: ok || (info.heightMeasured && h) ? 'lidar' : 'profile' };
}
