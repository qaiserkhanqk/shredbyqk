// Single-leg squat knee test (front view).
//
// Measures the frontal plane projection angle (FPPA): the 2D angle between the thigh (hip→knee) and
// the shin (knee→ankle) seen from the front. 0° = hip, knee and ankle in a straight line.
// Positive = knee moves toward the midline (dynamic knee valgus). This single-camera measure is
// widely used in clinics and research to describe how the knee moves on one leg
// (Willson & Davis 2008; Munro et al. 2012). Typical values are small (single digits);
// thresholds here are movement lines to discuss with a physio, not a diagnosis.
import { measuredFps } from './measure.js';
import { poseQuality } from './measure-quality.js';
import { viewOf } from './angles.js';

export const SIDE = { L: { hip: 23, knee: 25, ankle: 27 }, R: { hip: 24, knee: 26, ankle: 28 } };

/** Signed FPPA in degrees for one leg in one frame. + = knee toward the body's midline (valgus). */
export function fppa(px, side) {
  const s = SIDE[side], hip = px[s.hip], knee = px[s.knee], ankle = px[s.ankle];
  const ux = knee.x - hip.x, uy = knee.y - hip.y, vx = ankle.x - knee.x, vy = ankle.y - knee.y;
  const ang = Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy) * 180 / Math.PI; // signed turn from thigh to shin
  const midX = (px[23].x + px[24].x) / 2;
  // If the knee sits on the midline side of the hip→ankle line, the deviation is valgus (+).
  const t = (knee.y - hip.y) / ((ankle.y - hip.y) || 1), lineX = hip.x + t * (ankle.x - hip.x);
  const towardMid = Math.sign(midX - lineX) === Math.sign(knee.x - lineX) ? 1 : -1;
  return towardMid * Math.abs(ang);
}

/* ---------- What counts as a squat, and when a conclusion is withheld (25 Dec 2026, Digital Twin brief, requirement 12) ----------
 * Auditor's replay: 180 front-view frames in which the hips moved one pixel were scored as 3 squats with "Good knee
 * control" (and the spoken line praised both legs although one was recorded); a 14.7° inward movement was explained as
 * "weak hip abductors". The old counter took any local low point of the hip as a rep, however small, and needed no
 * return to standing, no clear view and no second leg.
 * Now a squat is counted only when the standing leg really bends and straightens again:
 *   - depth: the hip-to-ankle line of the standing leg shortens by minDepth of its standing length (a ratio of two
 *     lengths in the same picture, so it does not depend on distance, and it does not change when the phone is tilted);
 *   - full phases: it starts near standing (topBand), goes down past minDepth and comes back to near standing;
 *   - time: it lasts at least minRepSec, and the depth is several times the landmark noise in that recording;
 *   - confidence: the standing leg's hip, knee and ankle and the other hip are clearly seen (0.6, the gate used in
 *     js/measure-quality.js, PMID 42976294) in clearShare of that squat's frames.
 * The whole result is withheld (ok: false, with what to change) when the person is not facing the camera, the picture
 * is tilted, the video stalled, or the recording's quality label is poor. One camera is a movement screen: results are
 * a description of what was seen (Gholami et al., single-camera lower-limb motion capture, PubMed 43113508,
 * sources.csv 25), and an inward knee movement is NOT explained by hip strength (Cashman et al., hip strength and
 * dynamic knee valgus, PubMed 42476040, sources.csv 24): no cause, no muscle weakness or imbalance, no injury risk.
 * The numbers below have no published cut-off for a phone camera; each is the developer's judgement [J] and is listed
 * for the clinician queue. valgusFlagDeg (10°) and asymFlagDeg (5°) are unchanged screening lines. */
export const SLS = Object.freeze({
  minDepth: 0.08,   // [J] hip-to-ankle line 8% shorter than standing: about 45° of knee bend, a shallow quarter squat
  topBand: 0.03,    // [J] "standing" = within 3% of the standing length (knee under about 30° bent)
  shallow: 0.04,    // [J] a dip past 4% that never reaches minDepth is reported as "too shallow", not counted
  minRepSec: 0.5,   // [J] down and up in under half a second is not a controlled squat (and is usually noise)
  noiseTimes: 4,    // [J] the depth must be at least 4x the landmark noise of the leg length in this recording
  minReps: 2,       // [J] one squat on a leg is not reported: nothing shows it repeats
  praiseReps: 3,    // [J] "good control" needs 3+ squats on EACH leg (the test asks for 3–5)
  clear: 0.6, clearShare: 0.8, // joint confidence per frame, and the share of a squat's frames that must reach it
  viewShare: 0.7,   // share of frames that must be front-on (the same share js/measure.js assessQuality asks for)
  tiltDeg: 10,      // [J] shoulders more than 10° off level while standing: the picture is tilted, retake
  stallShare: 0.25, // [J] a quarter of frames exactly repeating the one before: the video stalled
});
const seen = (p, v = SLS.clear) => !!p && (p.v ?? 0) >= v && Number.isFinite(p.x) && Number.isFinite(p.y);
const smooth5 = a => a.map((_, k) => med(a.slice(Math.max(0, k - 2), k + 3)));
const NAME = { L: 'left', R: 'right' };
const RETAKE = 'Set the phone upright at hip height, facing you, in good light, and record again.';

/**
 * Analyse a single-leg squat recording (either or both legs, several reps).
 * @param frames [{t, px}]
 * @returns { ok, legs: {L?: {reps, maxFppa, meanFppa, pelvicDrop}, R?: ...}, asymmetry, findings[], issues[], fps,
 *   quality, withheld: null|'view'|'tilt'|'stalled'|'quality', bothSides, praise, facing: 'front'|'back',
 *   counted: {L, R: {reps, shallow, incomplete, unclear, tooFast}} }
 */
export function analyseSingleLegSquat(frames, { valgusFlagDeg = 10, asymFlagDeg = 5 } = {}) {
  const issues = [];
  if (!Array.isArray(frames) || frames.length < 30) return { ok: false, legs: {}, asymmetry: null, findings: [], issues: ['Recording is too short. Do 3–5 single-leg squats on each leg.'], withheld: null, bothSides: false, praise: false, counted: {} };
  const fps = measuredFps(frames.map(f => f.t));
  const quality = poseQuality(frames, { joints: [23, 24, 25, 26, 27, 28], kind: 'angle', fps });
  const out = (o) => ({ ok: false, legs: {}, asymmetry: null, findings: [], issues, fps: Math.round(fps), quality, withheld: null, bothSides: false, praise: false, counted: {}, ...o });
  const n = frames.length; let back = false;
  // --- Is this recording something the test can read at all? Each check withholds the whole result.
  const front = frames.filter(f => seen(f.px[11]) && seen(f.px[12]) && seen(f.px[23]) && seen(f.px[24]));
  if (front.length / n >= 0.5) {
    const wide = front.filter(f => viewOf(f.px) === 'front').length / front.length;
    if (wide < SLS.viewShare) { issues.push('Face the camera straight on. This test reads the knee from the front.'); return out({ withheld: 'view' }); }
    // Facing the camera, the person's left side is on the right of the picture. The other way round means the film is
    // from behind (left and right are still the person's own) or the picture is flipped. The knee angle reads the same
    // from behind, so the result is kept, with a line asking the person to check the sides. A mirrored selfie video
    // can't be told from a normal one by the picture alone, so the sides are never used to decide anything silently.
    back = front.filter(f => f.px[11].x < f.px[12].x && f.px[23].x < f.px[24].x).length / front.length > 0.5;
  }
  const legJ = [23, 24, 25, 26, 27, 28];
  let same = 0; for (let k = 1; k < n; k++) if (legJ.every(i => frames[k].px[i] && frames[k - 1].px[i] && frames[k].px[i].x === frames[k - 1].px[i].x && frames[k].px[i].y === frames[k - 1].px[i].y)) same++;
  const allStill = same === n - 1;
  if (!allStill && same / (n - 1) > SLS.stallShare) { issues.push('The video stalled part of the way through, so the squats can\'t be read. Close other apps and record again.'); return out({ withheld: 'stalled' }); }

  // Stance leg per frame: the other foot is lifted clearly off the floor.
  const shin = med(frames.map(f => Math.abs(f.px[27].y - f.px[25].y) + Math.abs(f.px[28].y - f.px[26].y))) / 2;
  const legOf = f => { const d = f.px[27].y - f.px[28].y; return d > shin * 0.15 ? 'L' : d < -shin * 0.15 ? 'R' : null; };
  const legs = {}, counted = {}, tilts = [];
  for (const side of ['L', 'R']) {
    const s = SIDE[side], other = side === 'L' ? 24 : 23;
    const all = frames.map((f, i) => ({ i, f, on: legOf(f) === side })).filter(x => x.on);
    const c = counted[side] = { reps: 0, shallow: 0, incomplete: 0, unclear: 0, tooFast: 0, frames: all.length };
    if (all.length < 15) continue;
    // Standing length of the leg: the 90th percentile of hip-to-ankle distance while this leg is the standing one.
    const lenOf = x => Math.hypot(x.f.px[s.hip].x - x.f.px[s.ankle].x, x.f.px[s.hip].y - x.f.px[s.ankle].y);
    const sorted = all.map(lenOf).filter(Number.isFinite).sort((a, b) => a - b), L0 = sorted[Math.floor(sorted.length * 0.9)] || 0;
    if (!(L0 > 20)) continue;
    // Runs of consecutive frames on this leg (a few missing frames allowed); squats are found inside a run.
    const runs = []; for (const x of all) { const r = runs[runs.length - 1]; if (r && x.i - r[r.length - 1].i <= 3) r.push(x); else runs.push([x]); }
    const vals = [];
    for (const seq of runs) {
      if (seq.length < 15) continue;
      const raw = seq.map(lenOf), d = smooth5(raw).map(v => (L0 - v) / L0);
      const dd = []; for (let k = 2; k < raw.length; k++) dd.push(Math.abs(raw[k] - 2 * raw[k - 1] + raw[k - 2]));
      const noise = dd.length ? med(dd) / (0.6745 * Math.sqrt(6)) / L0 : 0; // 1-D landmark noise of the length, as a share of L0
      let start = d[0] < SLS.topBand ? 0 : -1, peak = -1;
      const close = (end) => {
        if (peak < 0) return;
        const depth = d[peak];
        if (depth < SLS.minDepth || depth < SLS.noiseTimes * noise) { if (depth >= SLS.shallow && depth >= SLS.noiseTimes * noise) c.shallow++; }
        else if (start < 0 || end < 0) c.incomplete++;
        else if ((seq[end].f.t - seq[start].f.t) / 1000 < SLS.minRepSec) c.tooFast++;
        else {
          const part = seq.slice(start, end + 1), clear = part.filter(x => seen(x.f.px[s.hip]) && seen(x.f.px[s.knee]) && seen(x.f.px[s.ankle]) && seen(x.f.px[other])).length / part.length;
          if (clear < SLS.clearShare) c.unclear++;
          else {
            // FPPA around the deepest point (±3 frames), take the median to resist jitter.
            const win = seq.slice(Math.max(0, peak - 3), peak + 4);
            vals.push({ fppa: med(win.map(x => fppa(x.f.px, side))), drop: med(win.map(x => pelvicDrop(x.f.px, side))) });
          }
        }
        peak = -1;
      };
      for (let k = 0; k < d.length; k++) {
        if (d[k] < SLS.topBand) { if (peak >= 0) close(k); start = k; }
        else if (d[k] >= SLS.shallow && (peak < 0 || d[k] > d[peak])) peak = k;
      }
      if (peak >= 0) close(-1); // the run ended before the person stood up again
      // Picture tilt, read while standing: the shoulder line should be level.
      for (let k = 0; k < seq.length; k++) if (d[k] < SLS.topBand) { const a = seq[k].f.px[11], b = seq[k].f.px[12]; if (seen(a) && seen(b)) tilts.push(Math.atan2(Math.abs(a.y - b.y), Math.abs(a.x - b.x) || 1e-6) * 180 / Math.PI); }
    }
    c.reps = vals.length;
    if (vals.length < SLS.minReps) continue;
    legs[side] = {
      reps: vals.length,
      maxFppa: +Math.max(...vals.map(v => v.fppa)).toFixed(1),
      meanFppa: +(vals.reduce((a, v) => a + v.fppa, 0) / vals.length).toFixed(1),
      pelvicDrop: +med(vals.map(v => v.drop)).toFixed(1),
    };
  }
  const some = Object.values(counted), sum = k => some.reduce((a, c) => a + (c[k] || 0), 0);
  if (!legs.L && !legs.R) {
    issues.push(sum('unclear') ? 'The squats could not be read: the hip, knee or ankle of the standing leg was hidden or hard to see. Keep your whole body in view, in good light, with nothing in front of your legs.'
      : sum('shallow') ? 'The squats were too shallow to count. Bend the standing knee to about a quarter squat, and stand up fully between squats.'
      : sum('incomplete') || sum('tooFast') ? 'No full squat was found. Go down and come all the way back up, slowly, before the recording ends.'
      : sum('reps') ? 'Only one full squat was found on a leg. Do 3–5 single-leg squats on each leg.'
      : some.some(c => c.frames >= 15) ? 'No squats were found: the standing knee did not bend enough to count. Go down to about a quarter squat and stand up fully, 3–5 times on each leg.'
      : 'No single-leg squats found. Face the camera and lift one foot clearly off the floor.');
    return out({ counted });
  }
  if (tilts.length >= 5 && med(tilts) > SLS.tiltDeg) { issues.push('The picture looks tilted, so left, right and level can\'t be trusted. Stand the phone upright and level, then record again.'); return out({ withheld: 'tilt', counted }); }
  if (quality.level === 'poor') { issues.push(`The camera's view was too limited to read the knees${quality.reasons?.length ? ` (${quality.reasons.slice(0, 2).join('; ')})` : ''}. ${RETAKE}`); return out({ withheld: 'quality', counted }); }

  const findings = [], SEEN = 'This is what one camera saw of the movement. It does not show the reason for it.';
  for (const [side, r] of Object.entries(legs)) {
    if (r.meanFppa > valgusFlagDeg) findings.push({ title: `${cap(NAME[side])} knee moves inward (${r.meanFppa}°)`, why: `On your ${NAME[side]} leg the knee moved about ${r.meanFppa}° toward the midline at the bottom of the squat, on average over ${r.reps} squats. ${SEEN}`, fix: ['Slow single-leg squats to a comfortable depth, knee over the middle of the foot', 'Banded single-leg squats, knee pushed out', 'Test again another day, set up the same way, to see if it repeats'] });
    if (r.pelvicDrop > 5) findings.push({ title: `Hip drops when standing on the ${NAME[side]} leg (${r.pelvicDrop}°)`, why: `Your hips weren't level: the opposite hip sank. ${SEEN}`, fix: ['Single-leg stance with level hips', 'Lateral step-downs', 'Test again another day, set up the same way, to see if it repeats'] });
  }
  let asymmetry = null;
  const bothSides = !!(legs.L && legs.R);
  if (bothSides) {
    asymmetry = +Math.abs(legs.L.meanFppa - legs.R.meanFppa).toFixed(1);
    if (asymmetry > asymFlagDeg) findings.push({ title: `Left and right knees differ by ${asymmetry}°`, why: `Your left and right knees moved differently in this recording. ${SEEN}`, fix: ['Test both legs again another day, set up the same way, to see if the difference repeats'] });
  } else {
    const got = legs.L ? 'L' : 'R', miss = got === 'L' ? 'R' : 'L', mc = counted[miss] || {};
    issues.push(mc.frames >= 15 ? `Only the ${NAME[got]} leg gave squats that could be counted. On the ${NAME[miss]} leg, go down to about a quarter squat and stand up fully each time, then test again to compare.` : 'Only one leg was recorded. Test both legs to compare them.');
  }
  for (const side of ['L', 'R']) { const c = counted[side]; if (legs[side] && c && (c.shallow || c.incomplete || c.unclear || c.tooFast)) issues.push(`${cap(NAME[side])} leg: ${c.reps} full ${c.reps === 1 ? 'squat' : 'squats'} counted; ${c.shallow + c.incomplete + c.unclear + c.tooFast} more were too shallow, unfinished or hard to see and were left out.`); }
  if (back) issues.push('This looks filmed from behind, or the picture is flipped. Check that left and right here match your own left and right.');
  // Praise needs everything: both legs, 3+ squats on each, a good view. Anything less gets a plain statement of what was
  // seen on the leg or legs recorded, and never a word about a leg that was not.
  const praise = !findings.length && bothSides && legs.L.reps >= SLS.praiseReps && legs.R.reps >= SLS.praiseReps && quality.level === 'good';
  if (praise) findings.push({ ok: true, title: 'Good knee control', why: 'On both legs your knee stayed in line over your foot in every squat counted.', fix: [] });
  else if (!findings.length) findings.push(bothSides
    ? { ok: true, neutral: true, title: 'Both knees stayed in line in the squats counted', why: `${legs.L.reps} left and ${legs.R.reps} right ${legs.L.reps + legs.R.reps === 2 ? 'squat' : 'squats'} were counted${quality.level !== 'good' ? ', and the camera\'s view was not ideal' : ''}. Do 3–5 on each leg with a clear view for a fuller check.`, fix: [] }
    : { ok: true, neutral: true, side: legs.L ? 'L' : 'R', title: `${cap(NAME[legs.L ? 'L' : 'R'])} knee stayed in line (${(legs.L || legs.R).reps} squats)`, why: `Only your ${NAME[legs.L ? 'L' : 'R']} leg was read, so this says nothing about your ${NAME[legs.L ? 'R' : 'L']} leg.`, fix: [] });
  return { ok: true, legs, asymmetry, findings, issues, fps: Math.round(fps), quality, withheld: null, bothSides, praise, counted, facing: back ? 'back' : 'front' };
}

/** The one sentence spoken after the test. It never mentions a leg that gave no result, and praises only on `praise`. */
export function kneeSay(r) {
  if (!r?.ok) return r?.issues?.[0] || 'No single-leg squats found.';
  const issue = r.findings.find(f => !f.ok);
  if (issue) return `Knee test done. ${issue.title}. The details are below.`;
  if (r.praise) return 'Knee test done. Good knee control on both legs.';
  if (!r.bothSides) { const got = r.legs.L ? 'L' : 'R'; return `Knee test done. Your ${NAME[got]} knee stayed in line. Record your ${NAME[got === 'L' ? 'R' : 'L']} leg to compare.`; }
  return 'Knee test done. Both knees stayed in line in the squats counted.';
}

// Pelvic drop (°): how far the free-leg side of the pelvis sinks below the stance side.
function pelvicDrop(px, stance) {
  const st = stance === 'L' ? px[23] : px[24], fr = stance === 'L' ? px[24] : px[23];
  return Math.atan2(fr.y - st.y, Math.abs(fr.x - st.x)) * 180 / Math.PI;
}
const med = a => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)] ?? 0; };
const cap = s => s[0].toUpperCase() + s.slice(1);
