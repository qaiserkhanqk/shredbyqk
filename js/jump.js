// Jump test (countermovement jump) from one camera.
//
// Method: flight time. Height h = g·t² / 8, where t = time in the air (Bosco et al. 1983).
// This is the same principle as jump mats and the "My Jump" phone app: it only needs the TIMING of
// take-off and landing, not distances, which is what one camera does best.
// Timing: in the air the foot follows a parabola (it falls under gravity), so a parabola is fitted by least
// squares to the airborne samples clearly above the floor, and its two zero crossings are take-off and landing.
// This removes the bias of reading the events off the frames either side of the floor (audit 2026-12-06: +1.9 cm
// on a 40 cm jump at 30 fps). If the fit fails its checks, the older threshold method is used.
// Precision is still reported as ±½ frame per event (30 fps → ±~4 cm on a 40 cm jump; 120 fps → ±~1 cm;
// 240 fps → ±~0.5 cm). The fit removes the bias, but pose noise and a real foot that isn't a perfect
// point mass still limit it, so the conservative figure stays.
// Side-on, the far leg is hidden behind the body and its landmarks are guesses, so only the leg nearest
// the camera is used (for a single-leg jump: the standing leg, which must be the near one).
// Cross-check: if a scale is known, the hip rise is measured too; tucking the legs in the air
// inflates flight time, and the two methods then disagree, so the jump is flagged.
import { G, measuredFps } from './measure.js';

export const LEG = { L: { h: 23, k: 25, a: 27, heel: 29, toe: 31 }, R: { h: 24, k: 26, a: 28, heel: 30, toe: 32 } };
const vis = p => p?.v ?? 1;
/** Leg nearest the camera: higher summed visibility of hip, knee, ankle, heel and toe across all frames. */
export function nearSide(frames) {
  const sum = j => frames.reduce((s, f) => s + vis(f.px[j.h]) + vis(f.px[j.k]) + vis(f.px[j.a]) + vis(f.px[j.heel]) + vis(f.px[j.toe]), 0);
  return sum(LEG.R) > sum(LEG.L) ? 'R' : 'L';
}
/** Lowest point (largest y) of one foot: ankle, heel or toe. */
export const sideFootY = (px, side) => { const j = LEG[side]; return Math.max(px[j.a].y, px[j.heel].y, px[j.toe].y); };

/**
 * Take-off and landing for one flight from a parabola fitted to the airborne samples.
 * ts: frame times (ms); lift: foot height above the floor (px, + = up); i: first frame over the threshold;
 * j: first frame back under it; thresh: airborne threshold (px); tOff/tOn: threshold-crossing times (ms).
 * Fits lift(t) = a t² + b t + c to samples with lift ≥ 2×thresh (at least 4). Accepts it only if it opens
 * downward and the fitted curve crosses the threshold within 1.5 frame intervals of where the frames crossed it,
 * so the floor roots sit just outside the threshold crossings.
 * @returns { tOff, tOn } in ms at lift = 0, or null (use the threshold method instead).
 */
export function fitFlight(ts, lift, i, j, thresh, tOff, tOn) {
  const idx = []; for (let k = i; k < j; k++) if (lift[k] >= 2 * thresh) idx.push(k);
  if (idx.length < 4) return null;
  const dts = []; for (let k = Math.max(1, i - 2); k <= Math.min(ts.length - 1, j + 1); k++) dts.push(ts[k] - ts[k - 1]);
  const dt = median(dts); if (!(dt > 0)) return null;
  // Least squares in seconds from the first sample (keeps the normal equations well conditioned).
  const t0 = ts[idx[0]]; let s0 = 0, s1 = 0, s2 = 0, s3 = 0, s4 = 0, y0 = 0, y1 = 0, y2 = 0;
  for (const k of idx) { const x = (ts[k] - t0) / 1000, y = lift[k], x2 = x * x; s0++; s1 += x; s2 += x2; s3 += x2 * x; s4 += x2 * x2; y0 += y; y1 += x * y; y2 += x2 * y; }
  const det3 = (m) => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
  const M = [[s4, s3, s2], [s3, s2, s1], [s2, s1, s0]], D = det3(M);
  if (!D) return null;
  const col = (c, v) => M.map((r, n) => r.map((x, m) => (m === c ? v[n] : x)));
  const Y = [y2, y1, y0], a = det3(col(0, Y)) / D, b = det3(col(1, Y)) / D, c = det3(col(2, Y)) / D;
  if (!(a < 0)) return null;
  const roots = level => { const d = b * b - 4 * a * (c - level); return d > 0 ? [t0 + 1000 * (-b + Math.sqrt(d)) / (2 * a), t0 + 1000 * (-b - Math.sqrt(d)) / (2 * a)] : null; }; // a < 0 → [early, late]
  const r = roots(0), q = roots(thresh);
  if (!r || !q) return null;
  // The fitted curve must cross the threshold where the frames did (within 1.5 frame intervals); its floor
  // crossings then lie that far outside, plus the time the foot takes to rise through the threshold.
  if (Math.abs(q[0] - tOff) > 1.5 * dt || Math.abs(q[1] - tOn) > 1.5 * dt) return null;
  return { tOff: r[0], tOn: r[1] };
}

/**
 * @param frames [{t ms, px}]
 * @param opts { mPerPx?, singleLeg?, side? }  scale enables the hip-rise cross-check. singleLeg: the athlete
 *   jumps on one leg, which must be the leg nearest the camera; side ('L'|'R') is the leg they were asked to use.
 * @returns { ok, side, jumps:[{heightCm, flightMs, hipRiseCm?, flagged?}], best, fps, precisionCm, issues[] }
 */
export function analyseJumps(frames, { mPerPx = null, singleLeg = false, side: askedSide = null } = {}) {
  const issues = [];
  if (frames.length < 20) return { ok: false, jumps: [], issues: ['Recording is too short. Stand still for a second, then jump.'] };
  const fps = measuredFps(frames.map(f => f.t));
  if (fps < 50) issues.push(`Recorded at ${Math.round(fps)} fps. Use slow-motion (120 fps or more) for a precise result.`);

  // Standing baseline from the first ~0.5 s (the lifter stands still before jumping).
  const nBase = Math.max(5, Math.round((fps || 30) * 0.5));
  const baseFr = frames.slice(0, nBase);
  const near = nearSide(frames);
  let side = near;
  if (singleLeg) {
    // Standing foot = the lower foot by geometry (side-on, the pose model sometimes swaps leg labels).
    const yL = median(baseFr.map(f => sideFootY(f.px, 'L'))), yR = median(baseFr.map(f => sideFootY(f.px, 'R')));
    const shinN = median(baseFr.map(f => Math.abs(f.px[LEG[near].a].y - f.px[LEG[near].k].y)));
    const clear = Math.abs(yL - yR) >= Math.max(3, shinN * 0.06);
    const stand = clear ? (yL > yR ? 'L' : 'R') : near; // both feet down: can't tell, use the near leg
    const want = askedSide === 'L' || askedSide === 'R' ? askedSide : near;
    const name = want === 'L' ? 'left' : 'right';
    if (stand !== near || stand !== want) return { ok: false, jumps: [], fps: Math.round(fps), issues: [`Keep your ${name} leg nearest the camera and jump on it.`] };
    side = stand;
  }
  const J = LEG[side], footY = px => sideFootY(px, side);
  const base = baseFr.map(f => footY(f.px)).sort((a, b) => a - b);
  const ground = base[Math.floor(base.length / 2)];
  const shin = median(baseFr.map(f => Math.abs(f.px[J.a].y - f.px[J.k].y)));
  const thresh = Math.max(3, shin * 0.06); // feet this far above the floor = airborne
  const hip0 = median(baseFr.map(f => f.px[J.h].y));

  // Find take-off (foot rises past threshold) and landing (back below it), interpolated between frames.
  const lift = frames.map(f => ground - footY(f.px)); // + = above floor
  const ts = frames.map(f => f.t);
  const jumps = [];
  // Fallback only. Time (s) to add at both ends: from the threshold crossing back to the floor, using the 2×threshold crossing.
  const floorPad = (i, j, th, tOff, tOn) => {
    let up = null, dn = null;
    for (let k = i; k < j; k++) if (lift[k - 1] < 2 * th && lift[k] >= 2 * th) { up = interp(frames[k - 1].t, frames[k].t, lift[k - 1], lift[k], 2 * th); break; }
    for (let k = j; k > i; k--) if (lift[k - 1] >= 2 * th && lift[k] < 2 * th) { dn = interp(frames[k - 1].t, frames[k].t, lift[k - 1], lift[k], 2 * th); break; }
    const a = up != null && up > tOff && (dn == null || up < dn) ? up - tOff : 0;
    const b = dn != null && dn < tOn && (up == null || dn > up) ? tOn - dn : 0;
    return (a + b) / 1000;
  };
  for (let i = 1; i < frames.length; i++) {
    if (lift[i - 1] < thresh && lift[i] >= thresh) {
      const tOff = interp(frames[i - 1].t, frames[i].t, lift[i - 1], lift[i], thresh);
      let j = i + 1; while (j < frames.length && lift[j] >= thresh) j++;
      if (j >= frames.length) { issues.push('A landing was cut off. Keep recording until you\'ve landed.'); break; }
      const tOn = interp(frames[j - 1].t, frames[j].t, lift[j - 1], lift[j], thresh);
      const flight = (tOn - tOff) / 1000;
      if (flight > 0.1 && flight < 1.2) {
        // Preferred: the parabola's roots at the floor (same for both branches). Fallback when the fit fails:
        // each event is detected `thresh` above the floor, which trims a little flight time at both ends.
        // With a scale: the foot passes that height at about take-off speed v = g·t/2, so each end loses
        // ≈ threshold ÷ v. Without one: near the floor the foot moves at about constant speed, so
        // 2×threshold → threshold takes as long as threshold → floor.
        const fit = fitFlight(ts, lift, i, j, thresh, tOff, tOn);
        const t = fit ? (fit.tOn - fit.tOff) / 1000
          : mPerPx ? flight + 2 * (thresh * mPerPx) / (G * flight / 2) : flight + floorPad(i, j, thresh, tOff, tOn);
        const heightCm = (G * t * t) / 8 * 100;
        const jump = { heightCm: +heightCm.toFixed(1), flightMs: Math.round(t * 1000) };
        if (mPerPx) {
          const peakHip = Math.min(...frames.slice(i, j).map(f => f.px[J.h].y));
          jump.hipRiseCm = +((hip0 - peakHip) * mPerPx * 100).toFixed(1);
          if (Math.abs(jump.hipRiseCm - heightCm) > Math.max(6, heightCm * 0.3)) jump.flagged = 'Flight time and hip rise disagree. Land with straight legs, don\'t tuck your knees.';
        }
        jumps.push(jump);
      }
      i = j;
    }
  }
  if (!jumps.length) issues.push('No jump detected. Keep your feet in view and jump straight up.');
  const best = jumps.length ? jumps.reduce((a, b) => (b.heightCm > a.heightCm ? b : a)) : null;
  // Precision from timing resolution: dt ≈ 1/(2·fps) per event, two events; dh = g·t·dt/4 per event.
  const precisionCm = best && fps ? +((G * (best.flightMs / 1000) * (1 / fps)) / 4 * 100).toFixed(1) : null;
  return { ok: jumps.length > 0, side, jumps, best, fps: Math.round(fps), precisionCm, issues };
}

const median = a => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)] ?? 0; };
const interp = (t0, t1, v0, v1, target) => (v1 === v0 ? t1 : t0 + (t1 - t0) * (target - v0) / (v1 - v0));

/** Readiness from jump height vs the athlete's own recent baseline (a common monitoring use). */
export function jumpReadiness(todayCm, history) {
  if (history.length < 3) return null;
  const recent = history.slice(-10), mean = recent.reduce((s, v) => s + v, 0) / recent.length;
  const sd = Math.sqrt(recent.reduce((s, v) => s + (v - mean) ** 2, 0) / recent.length) || 0.5;
  const z = (todayCm - mean) / sd;
  return { z: +z.toFixed(2), pct: +((todayCm / mean - 1) * 100).toFixed(1), status: z < -1.5 ? 'fatigued' : z < -0.75 ? 'slightly down' : 'ready' };
}
