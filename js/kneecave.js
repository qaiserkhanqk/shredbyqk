// Knee cave (dynamic knee valgus) from one phone camera, judged against the person's own feet instead of one fixed line.
//
// Why: the old check flagged a squat when the knees were narrower than 0.9 of the ankle gap. That catches only severe
// cave. Raising the line doesn't work: a person squatting toes-forward with the knees straight over the feet reads
// about 1.0, the same as someone with toes turned out whose knees cave a little. Where the knees SHOULD be depends on
// the person's stance and how far their feet turn out.
//
// How (squat facing the camera or about three-quarter on, lunge square on; side-on can't see the knee move in, so nothing):
//   1. From the standing frames before the first rep: each shin's length on screen and how far each toe sits out from
//      its heel (the foot's angle).
//   2. At the bottom and early in the drive up: where a knee that follows the line of its own foot would be (the knee
//      travels forward along the foot by the shin's forward tilt, read from how much shorter the shin looks), and how
//      far the real knee sits inside that, in shin lengths ("kneeIn"). 0 = over the foot, + = inside it (cave).
//   3. A rep is flagged when kneeIn is past KNEE_IN_MAX, or past the person's own first reps by KNEE_IN_DROP (cave that
//      starts part-way through a set). The old knee-width line stays as a backstop for severe cave.
//
// Thresholds (synthetic people only, tools/eval-kneecave.mjs, 2026-12-11; real front-view clips must confirm them):
//   KNEE_IN_MAX 0.14 shin lengths (squat) is about 8° of the shin tipping in from the foot line. On noisy landmarks good
//   reps reached about 0.10–0.14 (wide stance, toes out 30°, phone close), so a lower line gave 7–15% false alarms there.
//   LUNGE_IN_MAX 0.10 (front leg); lunges are judged only square on (within 30°): turned 45° the front knee's travel
//   along the foot and its drift inwards land on the same line on screen and can't be told apart.
//   KNEE_IN_DROP 0.08 against the person's own first reps. In degrees that is close to the 7.5–9° smallest change a
//   2D knee-angle measure can tell apart from noise between sessions (Munro, Herrington & Carolan 2012, J Sport Rehabil
//   21:7, doi 10.1123/jsr.21.1.7), so smaller changes are not flagged.
// Why not the frontal plane projection angle (hip–knee–ankle angle on screen) for squats: on double-leg tasks it agreed
// poorly with 3D measurement (ICC 0–0.57), while knee-to-ankle width measures agreed well (ICC 0.94–0.96) (Ortiz et al.
// 2016, Open Access J Sports Med 7:65, doi 10.2147/OAJSM.S100242). On one leg it holds up better (r = 0.79 with 3D knee
// abduction in a single-leg squat: Herrington et al. 2017, J Electromyogr Kinesiol 34:80, doi
// 10.1016/j.jelekin.2017.04.004), and on synthetic sets it also folded thigh foreshortening into the angle, so the
// lunge uses the same knee-over-foot measure on the front leg. None of these studies tested a phone pose model.
//
// This is a coaching cue, not an assessment: it never names a condition.

/** Foot length (heel to toe) as a share of shin length (knee to ankle): Winter's ratios, 0.152 H / 0.246 H. */
export const FOOT_SHIN = 0.62, SHIN_TILT_GAIN = 1;
export const KNEE_IN_MAX = 0.14, KNEE_IN_DROP = 0.08;
export const LUNGE_IN_MAX = 0.10, LUNGE_FACE_MAX_DEG = 30;
/** Facing the camera within this many degrees (0 = square on, 45 = three-quarter, 90 = side-on). */
export const FACE_MAX_DEG = 60;
const LEGS = { L: { hip: 23, kn: 25, an: 27, he: 29, toe: 31 }, R: { hip: 24, kn: 26, an: 28, he: 30, toe: 32 } };
const seen = (...q) => q.every(p => p && p.v >= 0.5 && !p.out); // out: past the picture's edge, only guessed (js/angles.js)

/**
 * Per-leg numbers to remember from a standing frame (added to the rep engine's averaged start position).
 * kcShinL/R: shin length on screen (px). kcToeL/R: toe x minus heel x (px), the foot's turn-out as seen on screen.
 */
export function standRef(p) {
  const out = {};
  for (const [s, j] of Object.entries(LEGS)) {
    if (!seen(p[j.kn], p[j.an])) continue;
    out['kcShin' + s] = Math.hypot(p[j.kn].x - p[j.an].x, p[j.kn].y - p[j.an].y);
    if (seen(p[j.he], p[j.toe])) out['kcToe' + s] = p[j.toe].x - p[j.he].x;
  }
  return out;
}

/**
 * How far each knee sits inside the line of its own foot, in standing shin lengths (+ = towards the midline).
 * p: landmarks now; ref: the standing start position (with kcShin*, kcToe*). legs: which legs ('LR', or 'L' / 'R').
 * Returns { L, R, max } (null for a leg that can't be judged), or null.
 */
export function kneeIn(p, ref, legs = 'LR') {
  if (!p || !ref) return null;
  // Inward = along the hip line towards the other hip (holds three-quarter on and in a split stance, where the midpoint
  // of the feet lies behind the front foot, not beside it).
  const hipDir = Math.sign(p[24].x - p[23].x), out = { L: null, R: null };
  for (const s of legs) {
    const j = LEGS[s], shin = ref['kcShin' + s];
    if (!(shin > 0) || !seen(p[j.kn], p[j.an])) continue;
    // Shin forward tilt from how much shorter it looks on screen (it points towards the camera as the knee travels).
    // SHIN_TILT_GAIN stays 1: raising it to make up for the camera looking down at the shin over-corrected three-quarter views.
    const cosT = Math.min(1, Math.abs(p[j.an].y - p[j.kn].y) / shin), sinT = Math.min(1, SHIN_TILT_GAIN * Math.sqrt(1 - cosT * cosT));
    // A knee following its foot moves along the foot's on-screen direction: toe offset × (knee travel ÷ foot length).
    const toe = ref['kcToe' + s] ?? (seen(p[j.he], p[j.toe]) ? p[j.toe].x - p[j.he].x : 0);
    const wantX = p[j.an].x + toe * sinT / FOOT_SHIN;
    const inward = (s === 'L' ? hipDir : -hipDir) || (s === 'L' ? -1 : 1);
    out[s] = (p[j.kn].x - wantX) * inward / shin;
  }
  const v = [out.L, out.R].filter(Number.isFinite);
  return v.length ? { ...out, max: Math.max(...v) } : null;
}

/** kneeIn over a few frames: the median per leg, then the larger of the legs (one jittery frame can't flag a rep). */
export function kneeInNear(frames, ref, legs = 'LR') {
  const per = { L: [], R: [] };
  for (const p of frames) { const k = kneeIn(p, ref, legs); if (k) for (const s of ['L', 'R']) if (Number.isFinite(k[s])) per[s].push(k[s]); }
  const med = a => { if (!a.length) return null; const b = [...a].sort((x, y) => x - y); return b.length % 2 ? b[b.length >> 1] : (b[b.length / 2 - 1] + b[b.length / 2]) / 2; };
  const v = [med(per.L), med(per.R)].filter(Number.isFinite);
  return v.length ? Math.max(...v) : null;
}

/** Is the person facing the camera enough to see the knees move in? turn: degrees from square on (null = unknown). */
export function facing(m, ref, maxDeg = FACE_MAX_DEG) {
  const turn = ref?.turn ?? m?.turn;
  if (Number.isFinite(turn)) return turn <= maxDeg;
  // No turn reading (no 3D landmarks): go by the view guess, and when there is none either, judge as before.
  return m?.viewGuess ? m.viewGuess === 'front' : true;
}

/**
 * The person's own reference from their first reps in this set (history: earlier reps' { bottom, ascent } snapshots,
 * oldest first). Capped so a person who caved from the first rep still meets the fixed line.
 */
export function ownRef(history, key = 'kcIn', max = KNEE_IN_MAX) {
  const v = (history || []).slice(0, 2).flatMap(h => [h.bottom?.[key], h.ascent?.[key]]).filter(Number.isFinite);
  if (v.length < 2) return null;
  return Math.min(max - KNEE_IN_DROP, v.reduce((a, b) => a + b, 0) / v.length);
}

/** The flag for one snapshot: past the fixed line, or past the person's own reference by KNEE_IN_DROP. */
export function caved(x, ref, max = KNEE_IN_MAX) {
  if (!Number.isFinite(x)) return false;
  return x > max || (ref != null && x > ref + KNEE_IN_DROP);
}
