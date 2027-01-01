// Exercise library: how to measure each lift, count reps, time them, and which faults to cue.
//
// Cue wording follows motor-learning research (see SCIENCE.md):
//  - External focus of attention (Wulf 2013): cues point at the floor/bench/bar/effect, not muscles.
//  - Each rule has a priority: 1 = safety (joint load), 2 = effectiveness, 3 = refinement.
//    Only ONE cue is given per rep, highest priority first (working-memory limits).
//  - `yes` is the specific praise given when a previously-cued fault is corrected
//    (feedback after good trials improves learning — Chiviacowsky & Wulf 2007).
// Thresholds are starting points from coaching standards; tune with real client footage.
import { angle, fromVertical, dist, bestSide, sideJoints, mid, viewOf, VIS_MIN } from './angles.js';
import { depthApplies, depthLine, depthOf, thighDeg, thighRise } from './squatdepth.js';
import { frameSignals, judgeRep, modelFor, PRE_FRAMES, MODEL_FLAG } from './rehab-model.js';
import { standRef, kneeInNear, facing, ownRef, caved, KNEE_IN_MAX, LUNGE_IN_MAX, FACE_MAX_DEG, LUNGE_FACE_MAX_DEG } from './kneecave.js';

// NSCA sources behind the rules (src: on each rule). Read directly from NSCA's own publications;
// every cue is the app's own wording. Full list with pages in SCIENCE.md §11.
export const SOURCES = {
  S1: { short: 'NSCA TSAC Exercise Technique module', url: 'https://www.nsca.com/contentassets/24f7e187e9aa4a588439c9612231c7fd/tsac-module-3.0--3.3.pdf' },
  S2: { short: 'NSCA Position Statement on Weightlifting (2023)', url: 'https://www.nsca.com/contentassets/d8cfbfa7955544a78832822bbada99b7/nsca-position-statement-on-weightlifting.pdf' },
  S3: { short: 'NSCA Personal Training Quarterly 1.3', url: 'https://www.nsca.com/globalassets/education/ptq/ptq-1.3.pdf' },
  S5: { short: 'NSCA Coach 4.1, Stability and Weightlifting', url: 'https://www.nsca.com/contentassets/53f0e82e0e664f91898f1060e0a29883/coach-4.1.3-stability-and-weightlifting-mechanics-of-stabilization-part-11.pdf' },
  S6: { short: 'NSCA Position Statement on Resistance Training for Older Adults', url: 'https://www.nsca.com/contentassets/2a4112fb355a4a48853bbafbe070fb8e/resistance_training_for_older_adults__position.1.pdf' },
  S7: { short: 'NSCA PTQ 4.4, The Undervalued Lunge', url: 'https://www.nsca.com/contentassets/24dd7222ed1b4caeb8a0a46b81bd11f3/ptq-4.4.9-the-undervalued-lunge.pdf' },
  S8: { short: 'NSCA TSAC Report 80, the shoulder', url: 'https://www.nsca.com/globalassets/education/articles/tsac/tsac-80/tsac-report-80.1.3_rehabilitation-to-performance-of-the-shoulder-for-the-tactical-athlete.pdf' },
  S9: { short: 'NSCA PTQ 10.2, Teaching Fundamental Movement Patterns', url: 'https://www.nsca.com/contentassets/3d09f06f0b4c4f6fbd8cc382ed1f3d4a/ptq-10.2.1-progressive-strategies-for-teaching-fundamental-resistance-training-movement-patterns.pdf' },
};

// QK's spoken setup commands: what a coach would tell you before the first rep, for the things a
// phone camera can't check (bracing, grip, bar start, head). Short and imperative, said out loud at the
// start of a set rather than shown as text. Sources (src) are NSCA, listed in SCIENCE.md section 11.
export const TIPS = {
  squat: [['Big breath into your belly, ribs down.', 'S5'], ['Head in line, eyes forward.', 'S3']],
  rdl: [['Bar close to your shins.', 'S1'], ['Back flat the whole way.', 'S1']],
  lunge: [['Toes and knees pointing forward.', 'S7'], ['Drive through your front heel.', 'S7']],
  bench: [['Head, back and hips on the bench, feet flat.', 'S1'], ['Grip just wider than your shoulders.', 'S1']],
  press: [['Forearms straight up and down.', 'S9'], ['Move your head back, not the bar around it.', 'S9']],
  row: [['Pull to your stomach. Shoulders down.', 'S1']],
  vPull: [['Pull to the front, never behind your head.', 'S8']],
  pushUp: [['Body tight like a plank.', 'S9']],
};
// Breathing: brace for heavy lifts (S5); breathe out instead for higher-risk people (S6), said once per session.
export const BREATHING = { cue: 'Brace, and go.', safety: "If you have high blood pressure or a heart condition, breathe out as you lift. Don't hold your breath." };

// A personal limit from the lifter's body map (bodymap.js → personalFor), or the textbook default.
const lim = (c, k, d) => c?.P?.[k] ?? d;

/**
 * Rehab shoulder raise (EXERCISES.rehabRaise). Degrees as the camera reports them. Tuned 12 Dec 2026 on 1,601 labelled
 * lab reps (UI-PRMD, IntelliRehabDS) with each person scored by numbers chosen without them (tools/rehab-eval/tune.mjs;
 * docs/rehab-form-vs-trained-2026-12-11.md). [J] pending physio sign-off: docs/rehab-range-rules.md section 7.
 *  relRise / relBack: a rep starts once the arm is relRise° above where it rested and ends once it is back within
 *          relBack° of it, so small-range reps count (a fixed height line missed most patients' reps).
 *  low: top of the lift below this is cued "a little higher if comfortable", per raise (side-on forward raise,
 *          facing side raise, facing scaption). A measured range lower than the line gives the person's own line:
 *          their range less personalMargin (bodymap.js personalFor 'rehabRaise').
 *  leanD / tiltD: the trunk leaning forwards or back, or bending sideways, by more than this from the start of the rep
 *          while the arm is up (armUpD° above rest) is cued.
 */
export const REHAB_RAISE = Object.freeze({ relRise: 30, relBack: 15, low: Object.freeze({ shoulderFlexRaise: 120, shoulderAbdRaise: 140, shoulderScapRaise: 90 }),
  lowDefault: 120, personalMargin: 15, leanD: 10, tiltD: 10, armUpD: 20 });
// The "short of range" line for the raise being done: the default for that raise, or the person's own when lower.
export function rehabRaiseLine(c) {
  const id = c?.ex?.libId, def = REHAB_RAISE.low[id] ?? REHAB_RAISE.lowDefault;
  const range = id === 'shoulderFlexRaise' ? c?.P?.rehabFlexRange : c?.P?.rehabAbdRange;
  return Number.isFinite(range) ? Math.min(def, range - REHAB_RAISE.personalMargin) : def;
}

function bodyScale(s) {
  const ok = q => q && (q.v ?? 1) >= 0.3, seg = (a, b) => (ok(a) && ok(b) ? dist(a, b) : 0);
  const v = Math.max(seg(s.sh, s.hip), seg(s.hip, s.kn), seg(s.kn, s.an));
  return v > 0 ? v : null;
}
// Signed offset of p from line a->c as a fraction of |ac|. Negative = above the line on screen.
function offsetFromLine(a, p, c) {
  const L = dist(a, c) || 1;
  const t = ((p.x - a.x) * (c.x - a.x) + (p.y - a.y) * (c.y - a.y)) / (L * L);
  return (p.y - (a.y + t * (c.y - a.y))) / L;
}

// side: the side to measure ('left'/'right'), normally the rep engine's locked side (RepEngine.lockedSide). Without it,
// the side that is clearer in this frame (bestSide).
function hip3d(p, side) {
  const o = side === 'right' ? 1 : 0, w = p?.world, a = w?.[11 + o], b = w?.[23 + o], c = w?.[25 + o];
  if (![a, b, c].every(q => q && Number.isFinite(q.x + q.y + q.z))) return null;
  const u = [a.x - b.x, a.y - b.y, a.z - b.z], v = [c.x - b.x, c.y - b.y, c.z - b.z], n = Math.hypot(...u) * Math.hypot(...v);
  return n ? Math.acos(Math.max(-1, Math.min(1, (u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) / n))) * 180 / Math.PI : null;
}
function common(p, side) {
  const s = side ? sideJoints(p, side) : bestSide(p);
  return {
    s, px: p, // px: the landmarks, so the rep engine can re-measure on its locked side

    knee: angle(s.hip, s.kn, s.an),
    hip: angle(s.sh, s.hip, s.kn),
    elbow: angle(s.sh, s.el, s.wr),
    // Where the upper arm points from the body: ~0 down by the side, ~90 straight out in front or up from a bench, ~170
    // overhead. A press ends with the arm away from the body; a curl keeps it by the side.
    armOut: angle(s.hip, s.sh, s.el),
    // Knee below the hip, in torso lengths: ~0.8–1 standing, ~0–0.3 sitting (thigh level), in side and front views.
    thighDrop: s.kn && s.hip && s.kn.v >= 0.5 && s.hip.v >= 0.5 ? (s.kn.y - s.hip.y) / (dist(s.sh, s.hip) || 1) : null,
    // Hips above the ankles, in torso lengths: ~1.6-2 standing, ~0.7-1.1 sitting. Unlike thighDrop this works facing the
    // camera too, where a seated thigh points at the lens and the knee can look as low as when standing (QK's phone,
    // 2026-11-30: seated, arms up, counted as a power clean). null when the legs aren't clearly seen.
    standH: s.an && s.hip && s.kn && s.an.v >= 0.5 && s.hip.v >= 0.5 && s.kn.v >= 0.5 ? (Math.max(s.an.y, p[27]?.v >= 0.5 ? p[27].y : -Infinity, p[28]?.v >= 0.5 ? p[28].y : -Infinity) - s.hip.y) / (dist(s.sh, s.hip) || 1) : null, // the foot on the floor (a split squat's back foot is up on a bench)
    // Head in line with the back: ear-shoulder-hip, ~170-180 neutral; looking up hard or letting the head drop bends it.
    neck: s.ear && s.ear.v >= 0.5 ? angle(s.ear, s.sh, s.hip) : null,
    hip3: hip3d(p, s.side), // the same bend in 3D, when the tracker gives depth: a thigh pointing at the lens still shows
    torsoLean: fromVertical(s.hip, s.sh),
    // Thigh from vertical, degrees: ~0-20 standing or hinging, 60-90 in a push-up or plank (posture gates, 14 Dec 2026).
    thighLean: s.hip && s.kn && (s.hip.v ?? 1) >= 0.3 && (s.kn.v ?? 1) >= 0.3 ? fromVertical(s.hip, s.kn) : null,
    // Body size in the picture, pixels: the longest of torso, thigh and shin (one of them is always close to side-on to
    // the lens, so leaning or squatting barely changes it). It grows when the person walks towards the camera.
    scale: bodyScale(s),
    // Segment ratios: limb proportions change "correct" positions from person to person.
    femurTorso: dist(s.hip, s.kn) / (dist(s.sh, s.hip) || 1),
    // Side-on or facing the camera, from this frame alone (the rep engine can re-decide its view from these: autoView).
    viewGuess: viewOf(p),
    // Lower-back bend, degrees, + = rounding (3D trackers only: js/arlive.js toLandmarks sets px.spineBend).
    spineBend: Number.isFinite(p.spineBend) ? p.spineBend : null,
    ...steadiness(p, s),
  };
}

// Positions used by the "moving too much" checks, in torso lengths so camera distance doesn't matter.
// Each check compares the lifter with their OWN position at the start of the rep (ctx.top), so standing
// a little off-centre or leaning slightly by build is never flagged, only movement during the rep.
// The same positions are also given for each side and for the middle of the body (pos), so the rep engine can keep
// to ONE side for the whole set (side view) or use the middle of the body (facing the camera), instead of whichever
// side looked clearer in this frame. Audit 2026-12-06: facing the camera both sides are equally clear, the side swapped
// frame to frame, and the hip "moved" by a whole hip width: "body still" and "feet planted" fired on a still body.
function steadiness(p, s) {
  const T = dist(s.sh, s.hip) || 1, mh = mid(p[23], p[24]), ms = mid(p[11], p[12]), ma = mid(p[27], p[28]);
  const at = (sh, hip, an) => { const t = dist(sh, hip) || 1; return { hipXn: hip.x / t, anXn: an.x / t, anX: an.x, T: t }; };
  const pos = { left: at(p[11], p[23], p[27]), right: at(p[12], p[24], p[28]), mid: at(ms, mh, ma) };
  const vis = side => SIDE_JOINTS[side].reduce((a, i) => a + (p[i]?.v ?? 0), 0);
  return { hipXn: s.hip.x / T, anXn: s.an.x / T, shiftXn: (mh.x - ma.x) / T, sideTilt: fromVertical(mh, ms), anX: s.an.x, T,
    pos, sideVis: { left: vis('left'), right: vis('right') }, turn: turnOf(p) };
}
/**
 * How far the body is turned from square-on to the camera, degrees (0 = facing it, 90 = side-on), from the 3D world
 * landmarks (both trackers give them): the shoulder and hip lines' angle out of the picture. null without them.
 * A three-quarter camera turns sitting back into an apparent sideways shift on screen (synthetic check 2026-12-10:
 * "shifting to one side" on 43% of clean squats filmed at 45°), so the side-shift checks need a square-on view.
 */
function turnOf(p) {
  const w = p?.world; if (!w?.[24]) return null;
  const yaw = (a, b) => (a && b ? Math.atan2(Math.abs(a.z - b.z), Math.abs(a.x - b.x) || 1e-6) * 180 / Math.PI : null);
  const v = [yaw(w[11], w[12]), yaw(w[23], w[24])].filter(Number.isFinite);
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
}
// The joints bestSide() sums to pick the side facing the camera.
const SIDE_JOINTS = { left: [11, 13, 15, 23, 25, 27], right: [12, 14, 16, 24, 26, 28] };
// The feet barely move, but the torso looks shorter as the lifter leans (most of all facing the camera), so the
// ankle is measured in STANDING torso lengths (the start-of-rep reference), not in the current, shrinking one.
const feetMoved = (m, c, lim) => !!c?.top && c.top.anX != null && c.top.T > 0 && Math.abs(m.anX - c.top.anX) / c.top.T > lim;
// Facing the camera the knees bend towards the lens, so the 2D knee angle hardly changes. Depth is read
// from how far the hips drop towards the ankles instead, scaled by shin length (the shin stays nearly
// upright, so it barely foreshortens): standing ≈ 180°, hips near knee height ≈ 85°. Mapped to a knee
// angle so the same depth and rep thresholds apply in both views.
function frontKnee(p) {
  const shin = (dist(p[25], p[27]) + dist(p[26], p[28])) / 2 || 1;
  const ext = ((p[27].y + p[28].y) - (p[23].y + p[24].y)) / 2;
  const r = Math.max(0, Math.min(1, ext / (2.1 * shin)));
  return Math.max(40, 85 + (r - 0.5) / 0.5 * 95);
}
// Rehab raise: the arm is clearly up (armUpD° above where it rested at the start of the rep).
const armUp = (m, c) => c?.top?.shoulder != null && m.shoulder > c.top.shoulder + REHAB_RAISE.armUpD;
const movedBy = (m, c, k, lim) => !!c?.top && c.top[k] != null && Math.abs(m[k] - c.top[k]) > lim;
// Tuned on synthetic sets (tools/eval-motion.mjs, 2026-12-10); see docs/motion-accuracy.md for before/after numbers.
// VALGUS_RATIO: knees narrower than this share of the ankle gap at the bottom = caving in. 0.8 caught only the most
//   severe cases (knee about 20°+ in from the hip-ankle line); 0.9 catches about 15° and up. Clean reps sat at 1.18+.
//   Not raised further (checked 2026-12-10): 1.05–1.15 caught more mild/moderate cave on synthetic squats with no extra
//   false alarms, but only because every synthetic squatter pushes the knees out the same way. A real person squatting
//   toes-forward with the knees straight over the feet sits near 1.0, so a line at or above 1.0 would flag good reps.
//   Needs real front-view clips (docs/motion-training-plan.md #1) before it moves.
//   2026-12-11: mild and moderate cave are now judged against the person's own feet and first reps (js/kneecave.js);
//   this ratio stays as the severe-cave backstop.
// STACK_MAX: wrist outside the elbow, in upper-arm lengths. At 0.45 the forearm had to tilt ~35°, which also stops the
//   elbow bending past the rep line, so a counted rep could never show it. 0.35 is about 26°.
// ROUND_DEG: 3D trackers only (ARKit gives a spine joint): the lower-back bend at the bottom more than this past the
//   person's own standing bend = rounding under load. A single 2D camera has no point on the lower back, so the
//   standard tracker can't see it (synthetic check: no usable signal in shoulder–hip distance or neck angle).
// ARCH_DEG: side-on, the trunk leaning back behind the hips at the top of a hinge (over-arching, pelvis tipped forward).
// STAND_KNEE_RATIO: knees-to-ankles width standing in a squat stance is usually about 0.75 (hips narrower than the
//   feet). Only a person who stands with the knees closer than that (knock-kneed) gets a lower line; before, everyone's
//   ordinary standing ratio (~0.78) lowered the line, so the 0.8 rule in practice needed knees at about 0.62 of the ankles.
export const STAND_KNEE_RATIO = 0.75;
// LUNGE_HIP_MAX: lunge bottom, hips above the floor as a share of standing (see lu_depth).
export const LUNGE_HIP_MAX = 0.7;
// HEEL_LIFT (14 Dec 2026, QK's goblet squats with 25 kg: heels lifting, not caught). The heel's rise above its own
//   standing position, as a share of foot length (heel to toes): 0.17 is the foot tipped about 10° (sin 10° = 0.17),
//   roughly 3-4 cm under the heel of an adult foot. It was 0.3 (about 17°, 6 cm+): only a heel far off the floor showed.
//   OUR JUDGEMENT, not a published cut-off: research links limited ankle bend to heel lift and knee/trunk changes in the
//   squat (docs/research/sets-warmup-failure-2026-12-14.md, part C) but gives no camera threshold. Needs real clips.
// FEET_VIS: the heel and toe landmarks must be at least this clear, else the heels are "not seen", never "fine".
export const HEEL_LIFT = 0.17, FEET_VIS = 0.5;
export const VALGUS_RATIO = 0.9, STACK_MAX = 0.35, ROUND_DEG = 15, ARCH_DEG = 8, SQUARE_MAX_DEG = 30;
// Side-shift checks need the body square to the camera (turnOf below); unknown turn (no 3D landmarks) = judged as before.
const squareOn = c => !(c?.top?.turn > SQUARE_MAX_DEG);
/**
 * Knee cave against the person's own feet (js/kneecave.js): at the bottom (m) or early in the drive up (c.ascent), past
 * the fixed line or past this person's first reps of the set (c.history). legs 'LR' (squat) or 'front' (lunge: the leg
 * whose foot is nearer the camera, lower on screen). Never side-on.
 */
function kneeCave(m, c, legs) {
  const lunge = legs === 'front', max = lunge ? LUNGE_IN_MAX : KNEE_IN_MAX;
  const base = c?.base; if (!base || !facing(m, base, lunge ? LUNGE_FACE_MAX_DEG : FACE_MAX_DEG)) return false;
  const pick = snap => {
    if (!snap?.px) return null;
    const p = snap.px, l = legs === 'front' ? (p[27].y > p[28].y ? 'L' : 'R') : legs;
    return kneeInNear(snap.pxNear?.length ? snap.pxNear : [p], base, l);
  };
  const ref = ownRef((c.history || []).map(h => ({ bottom: { kcIn: pick(h.bottom) }, ascent: { kcIn: pick(h.ascent) } })), 'kcIn', max);
  return caved(pick(m), ref, max) || caved(pick(c.ascent), ref, max);
}
const roundedBack = (m, c) => m.spineBend != null && c?.top?.spineBend != null && m.spineBend - c.top.spineBend > ROUND_DEG;
const bodySway = (m, c, lean = 12) => movedBy(m, c, 'torsoLean', lean) || movedBy(m, c, 'hipXn', 0.15);

// Squat: a long femur for the torso puts the hips further back, so staying balanced over mid-foot takes more
// forward lean. The allowed lean scales with the person's proportions instead of one number for everyone. This is a
// balance model [J] with mixed evidence (bodymap.js top note: Fry 2003, Demers 2018 support it in part; Fuglsang
// 2017 found ankle mobility, not segment ratios, linked to lean), so a body scan also uses the person's own lean.
// Which library exercises a rule applies to is set by flags on each exercise (js/library.js):
//   free: true      free-standing squat (not a leg press, hack squat or slant board)
//   bench: 'feet'   lying on a bench with feet on the floor; bench: 'scap' = lying, feet hooked / on the floor
const FREE_SQUATS = ex => !!ex.free;
// Flat or incline pressing with feet on the floor (decline has the feet hooked; machines have no bench).
const FEET_DOWN_PRESS = ex => ex.bench === 'feet';
const BENCH_PRESS = ex => !!ex.bench;

// Posture gates (14 Dec 2026, QK's phone). All OUR JUDGEMENT (set on synthetic poses, tests/qk-1214-camera.test.mjs):
// PRONE: push-up / plank position. torsoMin and thighMin: trunk and thigh at least this far from vertical (an incline
//   push-up on a table is about 40-45°; standing or a standing hinge leaves the thigh under 25°). A wall push-up
//   (body 15-20° from upright) is NOT counted by the camera: it cannot be told from standing. handBelow: wrists below the shoulders by this share of the trunk. shRise: shoulders rise this share of
//   the trunk from the bottom of the rep to the top.
// THRUST_TORSO_MIN: hip thrust / bridge top, trunk from vertical. HINGE_TORSO_MIN + KNEE_LIFT_THIGH: a "hinge" whose
//   trunk stays within 20° of upright while the thigh swings past 40° is a knee lift, not a hinge.
export const PRONE = Object.freeze({ torsoMin: 35, thighMin: 30, handBelow: 0.2, shRise: 0.08 });
export const THRUST_TORSO_MIN = 40, HINGE_TORSO_MIN = 20, KNEE_LIFT_THIGH = 40;
// Floor and seat exercises (crunch, leg raise, leg extension, leg curl): degrees from upright. [J], 14 Dec 2026.
export const FLOOR = { trunkDown: 50, thighSeat: 45, thighUp: 30 };
const proneBody = m => (m.torsoLean == null || m.torsoLean >= PRONE.torsoMin) && (m.thighLean == null || m.thighLean >= PRONE.thighMin);
const handsBelow = m => { const s = m.s; if (!s?.wr || !s?.sh || (s.wr.v ?? 1) < 0.3) return true; return s.wr.y - s.sh.y > PRONE.handBelow * (dist(s.sh, s.hip) || 1); };

const squatLeanLimit = m => Math.min(60, Math.max(38, 45 + (m.femurTorso - 0.85) * 60));

export const EXERCISES = {
  squat: {
    track: 'hip', name: 'Squat', view: 'either', primary: 'knee', downT: 115, upT: 160, concentric: 'up',
    // A rep counts only at about thigh-parallel or deeper (js/squatdepth.js: knee 90° side-on, hip drop facing the
    // camera). downT stays the line where the counter starts following the bottom of the rep.
    depthRule: true,
    setup: 'Phone at hip height, side-on to the camera, whole body in frame.',
    metrics(p, view, side) {
      const m = common(p, side), s = m.s;
      m.thighDeg = thighDeg(s.hip, s.kn); // thigh above horizontal, for the depth line
      if (view === 'front') m.thighRise = thighRise(p);
      m.armFlex = angle(s.hip, s.sh, s.el); // upper arm vs torso: high in a front rack, low if the elbows drop
      // Heel rise: how far the heel sits above the toe, as a fraction of foot length.
      // Judged against the lifter's own standing value (ctx.base), so camera tilt cancels out.
      // Only when the heel and toes are clearly seen (FEET_VIS): a guessed foot gives a guessed heel.
      if (s.he && s.ft && s.he.v >= FEET_VIS && s.ft.v >= FEET_VIS && !s.he.out && !s.ft.out) m.heelLift = (s.ft.y - s.he.y) / (dist(s.he, s.ft) || 1);
      // Knee and ankle gaps and each foot's standing reference (js/kneecave.js) in every view: the knee-cave check
      // decides from the body's turn whether it can see the knees (square on or three-quarter), not from the view.
      m.kneeGap = dist(p[25], p[26]);
      m.ankleGap = dist(p[27], p[28]);
      Object.assign(m, standRef(p));
      if (view === 'front') m.knee = frontKnee(p);
      return m;
    },
    bottom: [
      // Knee cave: each knee against the line of its own foot, judged against the person's stance and first reps
      // (js/kneecave.js), at the bottom and early in the drive up. The old knee-width line stays for severe cave.
      // Only facing the camera or about three-quarter on; side-on it says nothing.
      { id: 'sq_valgus', priority: 1, screen: true, test: (m, c) => kneeCave(m, c, 'LR') || (facing(m, c?.base) && m.kneeGap < m.ankleGap * (c?.P?.sqValgus ?? VALGUS_RATIO) * (c?.base?.kneeGap && c.base.ankleGap ? Math.min(1, c.base.kneeGap / c.base.ankleGap / STAND_KNEE_RATIO) : 1)),
        cue: 'Knees drifting in. Push them out over your toes.', yes: 'Yes, knees tracking out. That\'s it.', tag: 'Knees out', src: 'S1',
        why: 'Knees caving in (valgus) shifts load onto the inner knee ligaments.' },
      { id: 'sq_heels', view: 'side', only: FREE_SQUATS, priority: 2,
        test: (m, c) => m.heelLift != null && c?.base?.heelLift != null && m.heelLift - c.base.heelLift > HEEL_LIFT,
        cue: 'Keep your whole foot down and push the floor away through your heels.', yes: 'Heels down. Much better.', tag: 'Heels down', src: 'S1',
        why: 'When the heels lift, the weight rolls onto the toes and the knees take load the hips should share.' },
      { id: 'sq_feet', priority: 2, test: (m, c) => feetMoved(m, c, 0.2),
        cue: 'Keep your feet planted. Stay rooted to the floor.', yes: 'Feet planted. Good.', tag: 'Feet planted',
        why: 'Feet that shift mid-rep mean the balance is off, and the load moves somewhere it shouldn\'t.' },
      { id: 'sq_shift', view: 'front', priority: 2, test: (m, c) => squareOn(c) && movedBy(m, c, 'shiftXn', 0.12),
        cue: 'Stay centred. Push evenly through both feet.', yes: 'Centred. Nice and even.', tag: 'Stay centred',
        why: 'Shifting to one side loads one hip and knee more than the other.' },
      // NSCA (S1): in the front squat the elbow position must be maintained; dropped elbows tip the bar forward.
      { id: 'fsq_elbows', view: 'side', only: ex => !!ex.rack, priority: 2, test: m => m.armFlex < 55,
        cue: 'Elbows up high, pointing forward.', yes: 'Elbows high. Good rack.', tag: 'Elbows up', src: 'S1',
        why: 'Dropped elbows let the bar roll forward and pull the chest down with it.' },
      { id: 'sq_chest', view: 'side', priority: 2, test: (m, c) => m.torsoLean > (c?.P?.sqLean ?? squatLeanLimit(m)),
        cue: 'Show the logo on your shirt to the wall in front.', yes: 'Better, chest stayed proud.', tag: 'Chest up', src: 'S3',
        why: 'Leaning past what your limb proportions need moves load to the lower back.' },
      // Lower back rounding at the bottom (3D tracking only, see ROUND_DEG).
      { id: 'sq_round', priority: 1, src: 'S1', test: (m, c) => roundedBack(m, c),
        cue: 'Keep your back flat at the bottom. Brace and only go as low as you can stay flat.', yes: 'Flat back. Good.', tag: 'Flat back',
        why: 'A lower back that rounds at the bottom takes the load on the spine. The depth you can hold flat is your depth for now.' },
      { id: 'sq_depth', priority: 3, test: (m, c) => m.knee > (c?.P?.sqDepth ?? 105),
        cue: 'Sit down between your heels, a little deeper.', yes: 'Great depth.', tag: 'Deeper', src: 'S1',
        why: 'Deeper squats train the glutes and quads through a longer range (Kubo 2019).' },
    ],
    // Judged early in the drive up (40% of the way from the bottom), where "hips shoot up" shows.
    ascent: [
      { id: 'sq_hips_first', view: 'side', only: FREE_SQUATS, priority: 2,
        test: (m, c) => c?.bottom && m.torsoLean - c.bottom.torsoLean > 10,
        cue: 'Lead with your chest. Hips and shoulders rise together.', yes: 'Yes, chest and hips together.', tag: 'Chest leads',
        why: 'If the hips rise before the shoulders, the squat turns into a good morning and the lower back takes the load.' },
    ],
    top: [
      { id: 'sq_lockout', priority: 3, test: (m, c) => m.knee < lim(c, 'lockKnee', 165),
        cue: 'Push the floor away and stand tall.', yes: 'Full lockout, nice.', tag: 'Stand tall',
        why: 'Finishing each rep completes hip extension.' },
    ],
  },

  hipThrust: {
    track: 'hip', name: 'Hip Thrust', view: 'side', primary: 'hip', downT: 125, upT: 155, concentric: 'up',
    // Shoulders on the bench or the floor: the trunk is tipped well back at the top. A standing hinge opens the hip the
    // same way with the trunk upright, so it is not a hip thrust rep (posture audit, 14 Dec 2026).
    posture: m => m.torsoLean == null || m.torsoLean >= THRUST_TORSO_MIN, postureAt: 'top',
    postureSay: 'is done with your shoulders on a bench or the floor',
    setup: 'Side-on, camera at bench height about two metres away. Shoulders, hips, knees and feet visible.',
    metrics(p, view, side) {
      const m = common(p, side);
      m.arch = offsetFromLine(m.s.sh, m.s.hip, m.s.kn); // negative = hips above shoulder–knee line
      // Past straight (hips pushed above the shoulder–knee line) the hip reads over 180°, not back under it. Before
      // 2026-12-10 an over-arched top read as LESS open, so the top of the rep was taken before the arch and ht_arch never
      // saw it (synthetic check, tools/eval-motion.mjs: 0% of arched reps flagged).
      if (m.arch < 0 && Number.isFinite(m.hip)) m.hip = 360 - m.hip;
      return m;
    },
    top: [
      { id: 'ht_arch', priority: 1, test: m => m.arch < -0.12,
        cue: 'Keep your ribs down, eyes on your knees, and finish with your glutes.', yes: 'Yes, ribs down. Perfect.',
        why: 'Over-arching finishes the rep with the lower back instead of the glutes.' },
      // Foot position is judged by YOUR shin angle at lockout (knee ≈ 90°, shin vertical),
      // so it adapts to each person's leg length rather than a fixed foot distance.
      { id: 'ht_feet_far', priority: 2, test: m => m.knee > 105,
        cue: 'Walk your feet back toward the bench, shins vertical at the top.', yes: 'That\'s the spot. Shins vertical.',
        why: 'Feet too far out shifts the work to the hamstrings.' },
      { id: 'ht_feet_close', priority: 2, test: m => m.knee < 72,
        cue: 'Move your feet a little further from the bench.', yes: 'Better foot position.',
        why: 'Feet too close makes it quad-dominant and loads the knee.' },
      { id: 'ht_lockout', priority: 3, test: (m, c) => m.hip < lim(c, 'lockHip', 165),
        cue: 'Drive your hips up to the ceiling and pause.', yes: 'Full lockout. Glutes on fire.',
        why: 'Glute activation peaks at full hip extension (Contreras 2015).' },
    ],
    bottom: [],
  },

  pushUp: {
    track: 'sh', name: 'Push-up', view: 'side', primary: 'elbow', downT: 105, upT: 150, concentric: 'up',
    // QK's phone, 14 Dec 2026: standing and hip-hinging counted as a push-up, and so did standing and pushing the arms
    // forward. A push-up rep needs the push-up position from start to finish: body near horizontal (trunk AND thighs),
    // hands on the floor or a support below the shoulders, and the shoulders travelling up as the arms straighten.
    posture: m => proneBody(m) && handsBelow(m), minShRise: PRONE.shRise,
    postureSay: 'is done in the push-up position: hands down, body in one line',
    setup: 'Camera on the floor, side-on, about two metres away.',
    metrics(p, view, side) {
      const m = common(p, side);
      m.line = angle(m.s.sh, m.s.hip, m.s.an);
      m.sag = offsetFromLine(m.s.sh, m.s.hip, m.s.an);
      m.handOff = Math.abs(m.s.wr.x - m.s.sh.x) / (dist(m.s.sh, m.s.hip) || 1);
      return m;
    },
    top: [
      { id: 'pu_hands', priority: 2, test: m => m.handOff > 0.35,
        cue: 'Put your hands right under your shoulders.', yes: 'Hands under shoulders. Good.', tag: 'Hands under shoulders', src: 'S9',
        why: 'Hands under the shoulders keeps the push straight and spares the shoulder joint.' },
    ],
    bottom: [
      // NSCA technique checkpoints (S1): neutral neck, head in line with the spine.
      { id: 'pu_head', view: 'side', priority: 2, live: true, src: 'S1', test: m => m.neck != null && m.neck < 140,
        cue: "Keep your head in line with your body. Don't let it drop.", yes: 'Head in line. Good.', tag: 'Head in line',
        why: "A dropping head is usually the first sign the body line is breaking." },
      { id: 'pu_depth', priority: 3, test: (m, c) => m.elbow > lim(c, 'pressDepth', 100),
        cue: 'Bring your chest to the floor.', yes: 'Good depth.',
        why: 'Full range trains the chest through its stretched position.' },
    ],
    always: [
      { id: 'pu_sag', priority: 1, test: (m, c) => m.line < lim(c, 'line', 160) && m.sag > 0,
        cue: 'Push the floor away and lift your belt buckle.', yes: 'Solid plank. Good.', src: 'S9',
        why: 'Sagging hips extend the lower back under load.' },
      { id: 'pu_pike', priority: 2, test: (m, c) => m.line < lim(c, 'line', 160) && m.sag < 0,
        cue: 'Make one straight line from head to heels.', yes: 'Straight line, nice.', src: 'S9',
        why: 'Piking shortens the range and takes load off the chest.' },
    ],
  },

  rdl: {
    track: 'wr', name: 'Romanian Deadlift', view: 'side', primary: 'hip', downT: 120, upT: 165, concentric: 'up',
    // A hinge keeps the knees soft: a squat (knees well bent at the bottom) is not an RDL rep. Not for lifts that start
    // from the floor with bent knees (deadlift, clean and snatch deadlifts, swings, pull-throughs).
    shape: (_t, bottom, ex) => bottom?.knee == null || ex?.skipRules?.includes('rdl_squat') || /clean|snatch/i.test(ex?.name || '') || bottom.knee >= SHAPE.hingeKneeMin,
    // A hinge tips the trunk forward. Lifting a knee (a step, a march) closes the hip angle with the trunk upright and the
    // thigh swung up: not a rep.
    bottomOk: b => !(b?.thighLean > KNEE_LIFT_THIGH && b?.torsoLean < HINGE_TORSO_MIN),
    setup: 'Side-on, camera at hip height, whole body in frame.',
    metrics(p, view, side) {
      const m = common(p, side), s = m.s, T = dist(s.sh, s.hip) || 1;
      // Bar (wrists) relative to mid-foot, in torso lengths: NSCA wants it over the mid-foot and close to the legs.
      const mf = s.he && s.ft ? mid(s.he, s.ft) : s.an;
      m.barOff = Math.abs(s.wr.x - mf.x) / T;
      // Trunk leaning back behind the hips, degrees (facing from the foot, heel → toe): + = shoulders behind the hips.
      if (s.he && s.ft && s.he.v >= 0.4 && s.ft.v >= 0.4) {
        const dir = Math.sign(s.ft.x - s.he.x) || 1;
        m.leanBack = Math.atan2(-(s.sh.x - s.hip.x) * dir, s.hip.y - s.sh.y) * 180 / Math.PI;
        // Past straight (trunk tipped back further than the thigh) the hip reads over 180°, as for the hip thrust, so the
        // top of the rep is the most leaned-back moment and rdl_arch can see it.
        const thighBack = Math.atan2(-(s.hip.x - s.kn.x) * dir, s.kn.y - s.hip.y) * 180 / Math.PI;
        if (m.leanBack > thighBack && Number.isFinite(m.hip)) m.hip = 180 + (m.leanBack - thighBack);
      }
      return m;
    },
    bottom: [
      // Rounding the lower back under the bar (3D tracking only, see ROUND_DEG). Safety first: priority 1, cued live.
      { id: 'rdl_round', priority: 1, src: 'S1', test: (m, c) => roundedBack(m, c),
        cue: 'Keep your back flat. Chest proud and push your hips back.', yes: 'Flat back. Good.', tag: 'Flat back',
        why: 'A lower back that rounds under the bar takes the load on the spine instead of the hips and hamstrings.' },
      // NSCA technique checkpoints (S1): neutral neck, head in line with the spine.
      { id: 'rdl_head', view: 'side', priority: 2, live: true, src: 'S1', test: m => m.neck != null && m.neck < 125, // only a hard look-up: eyes a little ahead is fine
        cue: "Keep your head in line with your back. Eyes on the floor a little ahead.", yes: 'Head in line. Good.', tag: 'Head in line',
        why: "Looking up hard while hinging arches the neck; keeping it neutral keeps the whole spine in line." },
      { id: 'rdl_bar', only: ex => !ex.barOnBack && !ex.swing, priority: 2, test: m => m.barOff > 0.35,
        cue: 'Keep the bar close. Slide it down your legs.', yes: 'Bar close. Good.', tag: 'Bar close', src: 'S2',
        why: 'A bar drifting away from the legs loads the lower back far more for the same weight.' },
      { id: 'rdl_arms', only: ex => !ex.barOnBack, priority: 2, test: m => m.elbow < 155,
        cue: 'Arms are ropes: let the bar hang and slide it down your legs.', yes: 'Straight arms. Good.', tag: 'Straight arms', src: 'S1',
        why: 'Bending the arms in a pull wastes the leg drive and lets the bar drift.' },
      { id: 'rdl_locked', only: ex => !!ex.softKnee, priority: 2, test: m => m.knee > 174,
        cue: 'Push your hips back toward the wall behind you, knees soft.', yes: 'Soft knees. Good.', tag: 'Soft knees', src: 'S1',
        why: 'Locked knees put the hamstring stretch onto the back of the knee and lower back instead.' },
      { id: 'rdl_squat', only: ex => !ex.dl, priority: 2, test: m => m.knee < 135,
        cue: 'Push your hips back to touch the wall behind you.', yes: 'Beautiful hinge.',
        why: 'Too much knee bend turns the hinge into a squat and unloads the hamstrings.' },
      // Hinge depth depends on hamstring length, so it's only judged once the body map knows it.
      { id: 'rdl_short', priority: 3, test: (m, c) => m.hip > lim(c, 'hingeDepth', 999),
        cue: 'Push your hips further back until you feel your hamstrings stretch.', yes: 'Full stretch. Good.', tag: 'Hips back',
        why: 'The hamstrings grow most when trained through their full stretched range, which is set by your own flexibility.' },
    ],
    // NSCA (S1, S2): in a pull from the floor the hips and chest rise together; hips shooting up first is a common error.
    ascent: [
      { id: 'dl_hips_first', only: ex => !!ex.dl, priority: 2, view: 'side',
        // Knees straighten by 25°+ while the chest has barely risen (lean down less than 5°): the hips shot up first.
        continuous: true, test: (m, c) => c?.bottom && m.knee - c.bottom.knee > 25 && c.bottom.torsoLean - m.torsoLean < 5,
        cue: 'Chest and hips rise together. Push the floor away.', yes: 'Together. That\'s the pull.', tag: 'Chest up', src: 'S2',
        why: 'When the hips rise first, the back takes the weight the legs should be lifting.' },
    ],
    top: [
      // Side-on: leaning back at the top over-arches the lower back (pelvis tipped forward). Finish with the hips instead.
      { id: 'rdl_arch', view: 'side', priority: 2, src: 'S1', test: m => m.leanBack != null && m.leanBack > ARCH_DEG,
        cue: 'Finish tall with your glutes, ribs down. Don\'t lean back.', yes: 'Tall finish. Good.', tag: 'Ribs down',
        why: 'Leaning back at the top arches the lower back instead of finishing the lift with the hips.' },
      { id: 'rdl_lockout', priority: 3, test: (m, c) => m.hip < lim(c, 'lockHip', 168),
        cue: 'Stand tall and bring your hips to the bar.', yes: 'Locked out.',
        why: 'Finishing the hinge completes glute and hamstring contraction.' },
    ],
  },

  // Clean and snatch family, filmed side-on (NSCA S1/S2 technique checkpoints a single camera can see). A rep counts
  // when the hips reach full extension; the catch and stand in the next 3 s are not a second rep (afterRepMs). The catch,
  // the jerk and bar speed are not judged here.
  olyPull: {
    track: 'wr', name: 'Olympic Pull', view: 'side', primary: 'hip', downT: 120, upT: 165, concentric: 'up', afterRepMs: 3000,
    // From the hang or blocks the hips start only partly bent (bar at the thigh), so the start line is higher.
    downTFor: ex => (/hang|block/i.test(ex.name || '') && !/below the knee|below knees/i.test(ex.name || '') ? 148 : 120),
    // From the floor the hips rise about a thigh's length to full extension; from the hang, much less.
    minHipRise: ex => (/hang|block/i.test(ex.name || '') ? 0.06 : 0.15),
    // Minimum hip opening for a rep. The engine measures it at the first frame past the top line, not at full extension,
    // so from the hang or blocks (start line 148°, top line 165°) a real lift (hip about 130-145° → 175°+) can read as
    // only 18-24°, under the general 25° (MIN_ROM_DEG): high-hang reps were thrown away. 15° keeps a margin under the
    // 17° band and still rejects a small wobble when a personal top line (body map) narrows the band.
    minRangeFor: ex => (/hang|block/i.test(ex.name || '') && !/below the knee|below knees/i.test(ex.name || '') ? 15 : undefined),
    // NSCA start (floor or hang): chest over the bar, torso leaning forward, hands (the bar) below the hips. Sitting
    // upright on a chair and then standing up also raises the hips, but starts upright with nothing in the hands low.
    startOk: b => (b.torsoLean == null || b.torsoLean >= 20) && (!b.s?.wr || !b.s?.hip || b.s.wr.y > b.s.hip.y),
    setup: 'Side-on, camera at hip height, about three metres away, whole body and bar in frame.',
    metrics(p, view, side) {
      const m = common(p, side), s = m.s, T = dist(s.sh, s.hip) || 1;
      const mf = s.he && s.ft ? mid(s.he, s.ft) : s.an;
      m.barOff = Math.abs(s.wr.x - mf.x) / T;
      // Facing direction from the foot (heel → toe), so "shoulders ahead of the bar" works whichever way they face.
      const dir = s.ft && s.he ? Math.sign(s.ft.x - s.he.x) || 1 : 1;
      m.shAhead = (s.sh.x - s.wr.x) * dir / T;       // > 0: shoulders in front of the bar
      m.hipsLow = (s.hip.y - s.kn.y) / T;            // > 0: hips below the knees
      m.barAboveKnee = s.wr.y < s.kn.y;
      return m;
    },
    bottom: [
      { id: 'oly_hips_low', only: ex => !/hang|block/i.test(ex.name || ''), priority: 2, src: 'S1', test: m => m.hipsLow > 0.05,
        cue: 'Start with your hips a little higher, above your knees, like a deadlift.', yes: 'Good start position.', tag: 'Hips up',
        why: 'Starting with the hips below the knees turns the first pull into a squat and the bar swings around the knees.' },
      { id: 'oly_shoulders', priority: 2, src: 'S1', test: m => m.shAhead < -0.08,
        cue: 'Shoulders over the bar, or just in front of it.', yes: 'Shoulders over the bar.', tag: 'Shoulders over',
        why: 'With the shoulders behind the bar, it drifts forward off the floor and the pull goes out instead of up.' },
      { id: 'oly_arms', priority: 2, src: 'S1', test: m => m.elbow < 160,
        cue: 'Arms long and straight at the start. They are hooks, not the engine.', yes: 'Long arms. Good.', tag: 'Long arms',
        why: 'Bent arms at the start shorten the pull and take power away from the legs and hips.' },
    ],
    ascent: [
      { id: 'oly_hips_first', only: ex => !/hang|block/i.test(ex.name || ''), priority: 2, continuous: true, src: 'S2',
        test: (m, c) => c?.bottom && !m.barAboveKnee && m.knee - c.bottom.knee > 25 && c.bottom.torsoLean - m.torsoLean < 5,
        cue: 'Off the floor, hips and chest rise together. Keep your back angle.', yes: 'Together. That\'s the first pull.', tag: 'Chest up',
        why: 'When the hips shoot up first, the back does the lifting and the bar drifts away.' },
      { id: 'oly_bar_away', priority: 2, continuous: true, src: 'S1', test: m => m.barOff > 0.45,
        cue: 'Keep the bar close. Brush your thighs on the way up.', yes: 'Bar close. Good.', tag: 'Bar close',
        why: 'A bar that swings away has to be chased forward, which costs height and makes the catch hard.' },
      { id: 'oly_early_arms', priority: 2, continuous: true, src: 'S1', test: m => m.elbow < 150 && m.hip < 155,
        cue: 'Arms stay straight until your hips have opened all the way.', yes: 'Patient arms. Good.', tag: 'Straight arms',
        why: 'Bending the arms early cuts the hip drive short, the most powerful part of the lift.' },
      { id: 'oly_extension', priority: 2, continuous: true, src: 'S1', test: m => m.hip > 160 && m.knee < 145,
        cue: 'Finish the pull: stand all the way tall, hips and knees, before you drop under.', yes: 'Full extension. That\'s it.', tag: 'Finish tall',
        why: 'Pulling under before the hips and knees fully extend leaves power behind, so the bar doesn\'t get high enough.' },
    ],
  },

  lunge: {
    track: 'hip', name: 'Lunge', view: 'side', primary: 'knee', downT: 115, upT: 155, concentric: 'up',
    // The hips drop in a lunge, split squat or step-up and come back up. Walking bends the knee as far without the hips
    // dropping, so a rep needs the hips to rise from the bottom by a tenth of the trunk length (true when unseen).
    minHipRise: 0.1,
    setup: 'Side-on, camera at hip height. Leave room in frame for the step.',
    metrics(p, view, side) {
      const m = common(p, side), s = m.s;
      // Split squats (Bulgarian, rear foot up): the back knee never straightens, so the rep is judged on the FRONT knee,
      // the leg whose foot is on the floor (lower ankle on screen). QK's phone, 2026-12-02: 5 Bulgarians, 1 counted.
      // Side-on the far leg is hidden behind the body and its knee and ankle are guesses (audit 2026-12-06: with the front
      // ankle hidden, min() picked the bent back knee on the bench, which never straightens, so 0 reps counted). A knee or
      // ankle below 0.4 visibility is ignored. With one leg seen on a split squat: if its foot is the higher one, it's the
      // back leg up on the bench, so the other (front) knee is measured.
      const kL = angle(p[23], p[25], p[27]), kR = angle(p[24], p[26], p[28]);
      const seenL = p[25].v >= 0.4 && p[27].v >= 0.4, seenR = p[26].v >= 0.4 && p[28].v >= 0.4;
      const split = /split|bulgarian|rear.?foot/i.test(this?.name || '');
      let front = null; // 'L' or 'R': the leg whose foot is on the floor, when it can be told
      if (seenL && seenR) { m.knee = split ? (p[27].y > p[28].y ? kL : kR) : Math.min(kL, kR); if (split) front = p[27].y > p[28].y ? 'L' : 'R'; }
      else if (seenL !== seenR) {
        const [kSeen, kOther, footSeen, footOther] = seenL ? [kL, kR, p[27], p[28]] : [kR, kL, p[28], p[27]];
        const otherIsFront = split && footSeen.y < footOther.y - 0.25 * (dist(s.sh, s.hip) || 1);
        m.knee = otherIsFront ? kOther : kSeen;
        if (split && !otherIsFront) front = seenL ? 'L' : 'R';
      } else m.knee = Math.min(kL, kR);
      // Front shin on a split squat (QK, 2026-12-09: front foot too close to the bench, rep counted, knee not flagged).
      // shinFwd: front shin's forward lean from vertical, degrees (forward = the way the front foot points, heel to toe).
      // kneePastToe: how far the knee is ahead of the toes, as a share of shin length. Only from a clearly seen front leg.
      if (front) {
        const [k, a, heel, toe] = front === 'L' ? [p[25], p[27], p[29], p[31]] : [p[26], p[28], p[30], p[32]];
        if ([k, a, heel, toe].every(q => q && q.v >= 0.4)) {
          const fwd = Math.sign(toe.x - heel.x) || 1, shin = dist(k, a) || 1;
          m.shinFwd = Math.atan2((k.x - a.x) * fwd, a.y - k.y) * 180 / Math.PI;
          m.kneePastToe = (k.x - toe.x) * fwd / shin;
        }
      }
      // Stride: distance between the feet, in leg lengths (only when both ankles are clearly seen).
      if (p[27].v > 0.5 && p[28].v > 0.5) m.stride = Math.abs(p[27].x - p[28].x) / ((dist(s.hip, s.kn) + dist(s.kn, s.an)) || 1);
      Object.assign(m, standRef(p)); // each foot's standing reference, for the knee-cave check (js/kneecave.js)
      return m;
    },
    bottom: [
      { id: 'lu_stride', only: ex => !ex.step && !/bulgarian|rear.?foot|elevated/i.test(ex.name || ''), priority: 2, test: m => m.stride != null && m.stride < 0.6,
        cue: 'Take a longer step, so both knees can bend to ninety degrees.', yes: 'Good stride.', tag: 'Longer step', src: 'S7',
        why: 'With the feet too close the front knee takes much more stress.' },
      // Split squats only (the back foot on a bench): the front foot planted too close to the bench shows as the front
      // shin leaning far forward with the knee well past the toes at the bottom. Some forward knee travel is normal; this
      // flags only a shin past about 35° from vertical with the knee more than a quarter of a shin length past the toes.
      // In a good rep the shin is near vertical to moderately forward (Mackey & Riemann 2021, J Sports Sci Med 20:736;
      // forward knee travel shifts the load toward the knee joint: Fry, Smith & Schilling 2003, J Strength Cond Res 17:629).
      { id: 'lu_front_shin', only: ex => /split|bulgarian|rear.?foot/i.test(ex.name || ''), priority: 1, src: 'S7',
        test: m => m.shinFwd != null && m.shinFwd > 35 && m.kneePastToe > 0.25,
        cue: 'Move your front foot further from the bench, so your knee stays over your foot.', yes: 'Front shin steady. Good.', tag: 'Foot further out',
        why: 'With the front foot close to the bench, the knee travels well past the toes and the knee takes more of the load than the hip.' },
      // Front knee caving in, facing the camera or about three-quarter on (js/kneecave.js); side-on it says nothing.
      { id: 'lu_valgus', priority: 1, screen: true, test: (m, c) => kneeCave(m, c, 'front'),
        cue: 'Front knee drifting in. Push it out over your toes.', yes: 'Front knee over your toes. Good.', tag: 'Knee out', src: 'S7',
        why: 'A front knee that drifts in puts more load on the inside of the knee.' },
      { id: 'lu_torso', priority: 2, test: (m, c) => m.torsoLean > lim(c, 'luLean', 25),
        cue: 'Stay tall, like a string pulling your head to the ceiling.', yes: 'Tall torso, good.',
        why: 'Excess lean reduces quad loading and stresses the lower back.' },
      // Not deep enough: the front knee still above 105°, or the hips still more than LUNGE_HIP_MAX of their standing
      // height above the floor (hip height is a vertical distance, so it reads the same from the side or three-quarter on
      // and doesn't depend on which leg is hidden). A full lunge, back knee near the floor, brings the hips to about
      // half their standing height. Synthetic check 2026-12-10: half-depth lunges were counted and never flagged
      // (front knee about 94°), full reps sat at 0.55–0.64, half reps at 0.75–0.81.
      { id: 'lu_depth', priority: 3, test: (m, c) => m.knee > lim(c, 'luDepth', 105)
        || (m.standH != null && c?.base?.standH > 0 && m.standH / c.base.standH > LUNGE_HIP_MAX),
        cue: 'Kiss the floor with your back knee.', yes: 'Good depth.', src: 'S7',
        why: 'Full depth trains the glutes in their lengthened position.' },
    ],
  },

  curl: {
    track: 'wr', name: 'Bicep Curl', view: 'either', primary: 'elbow', downT: 60, upT: 145, concentric: 'down',
    // The arm hangs by the side when straight: a press (arm pointing away when straight) is not a curl.
    // Not for curls done with the arm on a pad or behind the body (preacher, spider, machine, concentration, incline).
    shape: (top, _b, ex) => top.armOut == null || /preacher|spider|machine|concentration|incline/i.test(ex?.name || '') || top.armOut <= SHAPE.curlMax,
    setup: 'Side-on or facing the camera, upper body clearly visible.',
    metrics(p, view, side) {
      const m = common(p, side);
      m.upperArmSwing = fromVertical(m.s.sh, m.s.el);
      return m;
    },
    always: [
      { id: 'cu_body', priority: 2, test: (m, c) => bodySway(m, c),
        cue: 'Keep the bar path close and smooth: no swinging the weight.', yes: 'Body still. That\'s it.', tag: 'Body still',
        why: 'Rocking the body uses momentum, so the biceps do less of the work.' },
      { id: 'cu_swing', priority: 2, test: m => m.upperArmSwing > 30,
        cue: 'Pin the weight close to your sides, like holding a newspaper under each arm.', yes: 'Elbows still. Perfect.',
        why: 'Swinging uses momentum and the shoulders instead of the biceps.' },
    ],
    bottom: [
      { id: 'cu_squeeze', priority: 3, test: m => m.elbow > 55,
        cue: 'Bring the weight all the way to your shoulders.', yes: 'Full squeeze.',
        why: 'Full range of motion maximises the training stimulus.' },
    ],
    top: [
      { id: 'cu_extend', priority: 3, test: (m, c) => m.elbow < lim(c, 'reachElbow', 150),
        cue: 'Lower the weight all the way down to your thighs.', yes: 'Full stretch, good.',
        why: 'The lengthened position is where much of the growth stimulus comes from (Pedrosa 2022).' },
    ],
  },

  press: {
    track: 'wr', name: 'Overhead Press', view: 'front', primary: 'elbow', downT: 95, upT: 155, concentric: 'up',
    shape: top => top.armOut == null || top.armOut >= SHAPE.overheadMin,
    setup: 'Facing the camera, upper body and arms fully in frame.',
    metrics(p, view, side) {
      const m = common(p, side);
      m.elbow = Math.min(angle(p[11], p[13], p[15]), angle(p[12], p[14], p[16]));
      m.wristDiff = Math.abs(p[15].y - p[16].y) / (dist(p[11], p[12]) || 1);
      // Wrist straight over elbow: forearm tilt as a share of upper-arm length, the worse arm.
      m.stack = Math.max(Math.abs(p[15].x - p[13].x) / (dist(p[11], p[13]) || 1), Math.abs(p[16].x - p[14].x) / (dist(p[12], p[14]) || 1));
      return m;
    },
    bottom: [
      { id: 'pr_stack', priority: 2, test: m => m.stack > STACK_MAX,
        cue: 'Stack your wrists right above your elbows.', yes: 'Stacked. Good.', tag: 'Wrists over elbows', src: 'S1',
        why: 'Hands, elbows and shoulders should line up vertically; tilted forearms push the load forward onto the shoulder.' },
    ],
    always: [
      { id: 'pr_lean', priority: 1, test: (m, c) => m.sideTilt > 10 || (squareOn(c) && movedBy(m, c, 'shiftXn', 0.12)),
        cue: 'Stay tall and square. Don\'t lean to one side.', yes: 'Tall and square. Good.', tag: 'Stay square',
        why: 'Leaning to one side under a weight overhead loads the lower back unevenly.' },
    ],
    top: [
      { id: 'pr_even', priority: 2, test: m => m.wristDiff > 0.25,
        cue: 'Push both hands to the ceiling at the same time.', yes: 'Even press. Good.',
        why: 'An uneven press shows a side-to-side strength imbalance.' },
      { id: 'pr_lockout', priority: 3, test: (m, c) => m.elbow < lim(c, 'lockElbow', 160),
        cue: 'Punch the ceiling and lock out.', yes: 'Full lockout.',
        why: 'Full lockout trains the upper traps and triceps through range.' },
    ],
  },

  // ---- Additional movement patterns. Each one powers many exercises in js/library.js. ----
  row: {
    track: 'wr', name: 'Row', view: 'side', primary: 'elbow', downT: 95, upT: 145, concentric: 'down',
    setup: 'Side-on, camera at hip height. Arms, torso and hips in frame.',
    metrics(p, view, side) { const m = common(p, side); return m; },
    bottom: [
      { id: 'row_angle', only: ex => !!ex.bentOver, priority: 2, test: m => m.torsoLean < 45,
        cue: 'Hinge further. Bring your chest closer to parallel with the floor.', yes: 'Good hinge.', tag: 'Hinge more', src: 'S1',
        why: 'With your torso near parallel to the floor, your back muscles pull straight up against gravity.' },
      { id: 'row_body', priority: 2, test: (m, c) => movedBy(m, c, 'torsoLean', 15),
        cue: 'Keep your chest on the same spot and pull the weight to you.', yes: 'Torso still. Strict reps.', tag: 'Chest still', src: 'S1',
        why: 'Heaving the torso up turns the row into a swing and takes work off the back muscles.' },
      { id: 'row_short', priority: 3, test: m => m.elbow > 85, cue: 'Pull the weight all the way to your belly button.', yes: 'Full squeeze. Good.',
        why: 'The mid-back muscles (rhomboids, mid-traps) work hardest at the end of the pull.' },
    ],
    top: [
      { id: 'row_reach', priority: 3, test: (m, c) => m.elbow < lim(c, 'reachElbow', 150), cue: 'Let your arms reach all the way forward.', yes: 'Full stretch, nice.',
        why: 'Reaching lets the shoulder blades move, training the lats through their full length.' },
    ],
  },

  vPull: {
    track: 'wr', name: 'Vertical Pull', view: 'front', primary: 'elbow', downT: 85, upT: 150, concentric: 'down',
    // The arms finish long ABOVE the shoulders (a pull-up's hang, a pulldown's top). A curl straightens the arm by the side.
    shape: top => top.armOut == null || top.armOut >= SHAPE.pullOverheadMin,
    setup: 'Facing the camera, arms and hands fully in frame at the top.',
    metrics(p, view, side) {
      const m = common(p, side);
      m.elbow = Math.max(angle(p[11], p[13], p[15]), angle(p[12], p[14], p[16]));
      m.wristDiff = Math.abs(p[15].y - p[16].y) / (dist(p[11], p[12]) || 1);
      return m;
    },
    bottom: [
      { id: 'vp_short', priority: 3, test: m => m.elbow > 80, cue: 'Pull the bar down to your collarbone.', yes: 'That\'s a full pull.',
        why: 'Pulling the elbows all the way down fully contracts the lats.' },
      { id: 'vp_even', priority: 2, test: m => m.wristDiff > 0.25, cue: 'Pull both hands down evenly.', yes: 'Even pull, good.',
        why: 'An uneven pull means one side is doing more of the work.' },
    ],
    top: [
      { id: 'vp_hang', priority: 3, test: (m, c) => m.elbow < lim(c, 'lockElbow', 155), cue: 'Let your arms go fully straight at the top.', yes: 'Full stretch.',
        why: 'The stretched position at the top builds lat length and strength.' },
    ],
  },

  bench: {
    track: 'wr', name: 'Press', view: 'side', primary: 'elbow', downT: 105, upT: 150, concentric: 'up', lying: true,
    // Arms finish pointing away from the body: a curl done in the same position (arm by the side) is not a press
    // (QK's phone, 2026-11-30: curls on the bench were counted as presses).
    shape: top => top.armOut == null || top.armOut >= SHAPE.pressMin,
    setup: 'Side-on, camera at bench height, about two metres away.',
    metrics(p, view, side) {
      const m = common(p, side), s = m.s;
      m.upperArm = dist(s.sh, s.el); m.torso = dist(s.sh, s.hip);
      m.shY = s.sh.y; m.hipY = s.hip.y;
      m.feetUp = s.an.y < s.hip.y; // ankles above the bench line = feet off the floor
      m.headY = s.ear.y; m.headX = s.ear.x;
      return m;
    },
    bottom: [
      { id: 'bp_legs', only: FEET_DOWN_PRESS, priority: 2, test: m => m.knee > 140 || m.feetUp,
        cue: 'Pull your feet back under your knees and drive them into the floor.', yes: 'Feet set. Good leg drive.', tag: 'Leg drive',
        why: 'Planted feet give a stable base and transfer force from the legs into the press.' },
      // Head and hips off the bench are said the first time they're seen (priority 1): QK lifted both on purpose on his
      // phone (2026-11-30) and heard nothing, because other faults wait for two reps in a row.
      { id: 'bp_head', only: ex => !!ex.bench, priority: 1, live: true, test: (m, c) => c?.base && (c.base.headY - m.headY) / (m.torso || 1) > 0.1, // ~5 cm: a head lifted off the bench
        cue: 'Keep your head down on the bench.', yes: 'Head down. Five points of contact.', tag: 'Head down', src: 'S1',
        why: 'Head, upper back, buttocks and both feet stay in contact for a stable base.' },
      { id: 'bp_depth', priority: 3, test: (m, c) => m.elbow > lim(c, 'pressDepth', 100), cue: 'Bring the weight all the way down to your chest.', yes: 'Good depth.', tag: 'Touch chest',
        why: 'Full range loads the chest in its stretched position, where much of the growth comes from.' },
    ],
    ascent: [
      { id: 'bp_butt', only: BENCH_PRESS, priority: 1, continuous: true,
        test: (m, c) => c?.base && (c.base.hipY - m.hipY) / (m.torso || 1) > 0.1,
        cue: 'Keep your glutes on the bench. Push with your legs, not your hips.', yes: 'Glutes down. That\'s it.', tag: 'Glutes down',
        why: 'Lifting the hips shortens the press and puts the lower back in extension under load.' },
      // Seated machine or cable press: hips stay on the seat, head and back on the pad.
      { id: 'bp_seat', only: ex => !ex.bench, priority: 1, continuous: true,
        test: (m, c) => c?.base && (c.base.hipY - m.hipY) / (m.torso || 1) > 0.1,
        cue: 'Keep your hips on the seat and your back on the pad.', yes: 'Back on the pad. Good.', tag: 'Back on the pad',
        why: 'Lifting off the seat turns the chest press into a whole-body push and takes the load off the chest.' },
      { id: 'bp_seat_head', only: ex => !ex.bench, priority: 1, continuous: true,
        test: (m, c) => c?.base && Math.hypot(c.base.headX - m.headX, c.base.headY - m.headY) / (m.torso || 1) > 0.2,
        cue: 'Keep your head back against the pad.', yes: 'Head back. Good.', tag: 'Head back',
        why: 'Pushing the head forward strains the neck and usually means the shoulders are rolling forward.' },
    ],
    top: [
      // 2D proxy for scapular retraction: if the shoulder rises off the bench as the arms lock out,
      // the shoulder blades have rolled forward (protracted) instead of staying pinned back.
      { id: 'bp_scap', only: BENCH_PRESS, priority: 2,
        test: (m, c) => c?.bottom && (c.bottom.shY - m.shY) / (c.bottom.upperArm || 1) > 0.2,
        cue: 'Bend the bar into a smile and pin your back into the bench.', yes: 'Shoulders stayed pinned. Perfect.', tag: 'Pin shoulders',
        why: 'Retracted shoulder blades protect the shoulder joint and give the chest a stable base to press from.' },
      { id: 'bp_lockout', priority: 3, test: (m, c) => m.elbow < lim(c, 'lockElbow', 155), cue: 'Press all the way up until your arms are straight.', yes: 'Locked out.', tag: 'Lock out',
        why: 'Finishing each rep trains the triceps through range.' },
    ],
  },

  dip: {
    track: 'sh', name: 'Dip', view: 'side', primary: 'elbow', downT: 110, upT: 150, concentric: 'up',
    // Arms straighten down by the sides (or behind, on a bench). Pushing the hands out in front is not a dip.
    shape: top => top.armOut == null || top.armOut <= SHAPE.dipArmMax,
    setup: 'Side-on, camera at chest height. Whole upper body in frame.',
    metrics: (p, view, side) => common(p, side),
    bottom: [
      { id: 'dip_depth', priority: 3, test: m => m.elbow > 100, cue: 'Lower until your upper arms are level with the floor.', yes: 'Good depth.',
        why: 'Upper arms at parallel trains the chest and triceps without overloading the shoulder.' },
      { id: 'dip_deep', priority: 1, test: m => m.elbow < 60, cue: 'Not so deep. Stop when your upper arms are level.', yes: 'Better depth.',
        why: 'Going very deep puts a lot of stress on the front of the shoulder.' },
    ],
    top: [{ id: 'dip_lockout', priority: 3, test: (m, c) => m.elbow < lim(c, 'lockElbow', 155), cue: 'Push all the way up and lock out.', yes: 'Locked out.', why: 'Full lockout trains the triceps.' }],
  },

  fly: {
    track: 'wr', name: 'Fly', view: 'front', primary: 'spread', downT: 90, upT: 140, concentric: 'down',
    setup: 'Facing the camera, arms and hands fully in frame.',
    metrics(p, view, side) {
      const m = common(p, side);
      m.spread = dist(p[15], p[16]) / (dist(p[11], p[12]) || 1) * 60;
      m.elbowBend = Math.min(angle(p[11], p[13], p[15]), angle(p[12], p[14], p[16]));
      return m;
    },
    always: [
      { id: 'fly_bend', priority: 2, test: m => m.elbowBend < 110, cue: 'Hug a big tree: keep the same wide arc every rep.', yes: 'Good arm shape.',
        why: 'Bending the elbows more turns the fly into a press and takes load off the chest.' },
    ],
  },

  triExt: {
    track: 'wr', name: 'Triceps Extension', view: 'side', primary: 'elbow', downT: 95, upT: 155, concentric: 'up',
    setup: 'Side-on, camera at chest height. Shoulder, elbow and hand in frame.',
    metrics(p, view, side) { const m = common(p, side); m.upperArmSwing = fromVertical(m.s.sh, m.s.el); return m; },
    always: [
      // NSCA (S1): upper arms stay still; only the forearms move.
      { id: 'tri_elbow', priority: 2, src: 'S1', test: (m, c) => c?.base?.upperArmSwing != null && Math.abs(m.upperArmSwing - c.base.upperArmSwing) > 22,
        cue: 'Keep your elbows still. Only your forearms move.', yes: 'Elbows still. Perfect.', tag: 'Elbows still',
        why: 'When the upper arm moves, the shoulder and lats take over from the triceps.' },
      { id: 'tri_body', priority: 2, test: (m, c) => bodySway(m, c),
        cue: 'Smooth curl: the weight travels, your body stays put.', yes: 'Steady. Good.', tag: 'Body still',
        why: 'Leaning into the rep lets the shoulders and body weight do the triceps\' job.' },
    ],
    top: [
      { id: 'tri_lockout', priority: 3, test: (m, c) => m.elbow < lim(c, 'lockElbow', 160), cue: 'Push the weight all the way out until it stops.', yes: 'Full lockout.',
        why: 'The triceps are fully shortened at lockout, so finishing the rep matters.' },
    ],
  },

  raise: {
    track: 'wr', name: 'Raise', view: 'either', primary: 'shoulderClosed', downT: 105, upT: 150, concentric: 'down',
    setup: 'Facing the camera for side raises, side-on for front raises. Arms fully in frame.',
    metrics(p, view, side) {
      const m = common(p, side);
      const abd = view === 'front' ? Math.max(angle(p[23], p[11], p[13]), angle(p[24], p[12], p[14])) : angle(m.s.hip, m.s.sh, m.s.el);
      m.shoulder = abd; m.shoulderClosed = 180 - abd;
      return m;
    },
    bottom: [
      { id: 'raise_low', priority: 3, test: (m, c) => m.shoulder < lim(c, 'raiseLow', 75), cue: 'Lift your hands up to shoulder height.', yes: 'Right height.',
        why: 'The shoulder muscle does most of its work in the last part of the lift.' },
      { id: 'raise_high', priority: 2, test: m => m.shoulder > 110, cue: 'Stop at shoulder height. No higher.', yes: 'Good height.',
        why: 'Going above shoulder height shifts the work to the upper traps.' },
    ],
    always: [
      { id: 'raise_body', priority: 2, test: (m, c) => bodySway(m, c, 10),
        cue: 'Keep the weights floating out wide, body still like a statue.', yes: 'Steady body. Good.', tag: 'Body still',
        why: 'Rocking the body flings the weight up with momentum instead of the shoulder muscles.' },
      { id: 'raise_swing', priority: 2, test: m => m.torsoLean > 15, cue: 'Stay tall and float the weights up slowly, no swing.', yes: 'Strict reps. Nice.',
        why: 'Swinging the torso uses momentum instead of the target muscle.' },
    ],
  },

  // Rehab shoulder raise: forward (flexion, side-on) or out to the side (abduction, facing), lifted through the FULL range
  // the person has, not stopped at shoulder height. Kept separate from the gym raise above, whose "stop at shoulder
  // height" rule flagged nearly every correct full-range rehab raise on public lab data (docs/rehab-form-vs-trained-2026-12-11.md).
  // Every number is in REHAB_RAISE below and marked [J] in docs/rehab-range-rules.md, pending physio sign-off.
  rehabRaise: {
    track: 'wr', name: 'Rehab Shoulder Raise', view: 'either', primary: 'shoulderClosed', downT: 105, upT: 150, concentric: 'down',
    relRise: REHAB_RAISE.relRise, relBack: REHAB_RAISE.relBack, minRange: REHAB_RAISE.relRise - REHAB_RAISE.relBack, // counted where it crosses back (relBack from rest)
    setup: 'Side-on to the camera for the forward raise, facing it for the side and scaption raises. Whole arm in frame.',
    metrics(p, view, side) { return EXERCISES.raise.metrics(p, view, side); },
    bottom: [
      { id: 'rr_low', priority: 3, test: (m, c) => m.shoulder < rehabRaiseLine(c), cue: 'Lift a little higher if it stays comfortable.', yes: 'Good range.',
        tag: 'Higher if comfortable', why: 'Using the range you have keeps the shoulder moving. Stay within mild discomfort.' },
    ],
    always: [
      { id: 'rr_lean', priority: 2, test: (m, c) => armUp(m, c) && movedBy(m, c, 'torsoLean', REHAB_RAISE.leanD), cue: 'Stand tall. Let the arm do the lifting, not your body.', yes: 'Tall and steady.',
        tag: 'Stand tall', why: 'Leaning the body makes the arm look higher than the shoulder is really moving.' },
      { id: 'rr_tilt', priority: 2, test: (m, c) => armUp(m, c) && movedBy(m, c, 'sideTilt', REHAB_RAISE.tiltD), cue: 'Keep your body upright. Don\'t lean to the side to lift higher.', yes: 'Upright. Good.',
        tag: 'Stay upright', why: 'Bending sideways lifts the hand without the shoulder doing the work.' },
    ],
  },

  calf: {
    // minRange: the heel lift its own "full height" cue accepts (lift 0.35 = heelDrop 79) has to count as a rep. With the
    // old fixed 25-unit range a rep needed lift 0.48 by the time it passed upT, so calf raises never counted (audit 2026-12-06).
    track: 'an', name: 'Calf Raise', view: 'side', primary: 'heelDrop', downT: 88, upT: 96, concentric: 'down', minRange: 14,
    setup: 'Side-on, camera at ankle height, feet clearly visible.',
    metrics(p, view, side) {
      const m = common(p, side), s = m.s, heel = s.side === 'left' ? p[29] : p[30];
      const foot = dist(heel, s.ft) || 1;
      m.lift = (s.ft.y - heel.y) / foot; // + when the heel is above the toes
      m.heelDrop = 100 - m.lift * 60;
      return m;
    },
    bottom: [
      { id: 'calf_high', priority: 3, test: (m, c) => m.lift < lim(c, 'calfLift', 0.35), cue: 'Push up higher onto the balls of your feet, and pause.', yes: 'Full height.',
        why: 'The calves are strongest at the top. A one-second pause removes bounce.' },
    ],
  },

  torsoCurl: {
    // minRange: cr_short accepts a 68° trunk, which is 14° from upT, so that depth has to count (it needed 57° before).
    track: 'sh', name: 'Crunch', view: 'side', primary: 'torsoAngle', downT: 72, upT: 82, concentric: 'down', minRange: 12,
    setup: 'Lying side-on to the camera, camera on the floor about two metres away.',
    metrics(p, view, side) { const m = common(p, side); m.torsoAngle = fromVertical(m.s.hip, m.s.sh); return m; },
    // Standing and bowing forward (straight legs under the hips) is not a crunch (14 Dec 2026 posture audit). [J]
    bottomOk: b => !(b?.thighLean != null && b.thighLean < FLOOR.thighUp && b?.knee != null && b.knee > 150),
    bottom: [
      { id: 'cr_short', priority: 3, test: m => m.torsoAngle > 68, cue: 'Bring your chest down toward your belt.', yes: 'Good crunch.',
        why: 'The abs flex the spine. Curling, not just lifting the head, is what trains them.' },
    ],
  },

  legRaise: {
    track: 'an', name: 'Leg Raise', view: 'side', primary: 'hipLine', downT: 125, upT: 160, concentric: 'down',
    setup: 'Side-on to the camera, whole body in frame.',
    metrics(p, view, side) { const m = common(p, side); m.hipLine = angle(m.s.sh, m.s.hip, m.s.an); return m; },
    // The trunk is lying down, or hanging with the hands above the shoulders, at both ends of the rep: a standing hip
    // hinge closes the same angle but starts upright with the hands down (14 Dec 2026 posture audit). [J]
    posture: m => m.torsoLean == null || m.torsoLean >= FLOOR.trunkDown || !!(m.s?.wr && m.s?.sh && m.s.wr.y < m.s.sh.y),
    bottom: [
      { id: 'lr_high', priority: 3, test: (m, c) => m.hipLine > lim(c, 'legRaise', 115), cue: 'Lift your legs up to ninety degrees.', yes: 'Good height.',
        why: 'Lifting higher makes the lower abs curl the pelvis, not just the hip flexors.' },
    ],
  },

  kneeExt: {
    track: 'an', name: 'Leg Extension', view: 'side', primary: 'knee', downT: 110, upT: 160, concentric: 'up',
    setup: 'Side-on to the camera, hip, knee and ankle in frame.',
    metrics: (p, view, side) => common(p, side),
    // Seated: the thigh rests on the seat. Standing up from a squat straightens the knee too, with the thigh upright
    // at the top (14 Dec 2026 posture audit). [J]
    posture: m => m.thighLean == null || m.thighLean >= FLOOR.thighSeat, postureAt: 'top',
    top: [{ id: 'ke_lockout', priority: 3, test: (m, c) => m.knee < lim(c, 'lockKnee', 165), cue: 'Kick the pad all the way up until it stops.', yes: 'Full squeeze.', why: 'The quads are fully contracted only at full knee extension.' }],
  },

  kneeFlex: {
    track: 'an', name: 'Leg Curl', view: 'side', primary: 'knee', downT: 95, upT: 150, concentric: 'down',
    setup: 'Side-on to the camera, hip, knee and ankle in frame.',
    metrics: (p, view, side) => common(p, side),
    // Lying or seated: with the leg straight the thigh is near level. Standing and squatting or kicking a heel back
    // bends the knee the same way with the thigh upright (14 Dec 2026 posture audit). [J]
    posture: m => m.thighLean == null || m.thighLean >= FLOOR.thighSeat, postureAt: 'top',
    bottom: [{ id: 'kf_short', priority: 3, test: m => m.knee > 85, cue: 'Curl your heels all the way towards your glutes.', yes: 'Full curl.', why: 'Hamstrings are trained best through their full range.' }],
    top: [{ id: 'kf_extend', priority: 3, test: (m, c) => m.knee < lim(c, 'reachKnee', 150), cue: 'Let your legs straighten fully between reps.', yes: 'Full stretch.', why: 'The stretched position builds the most hamstring strength.' }],
  },

  plank: {
    track: 'hip', name: 'Plank', view: 'side', primary: 'line', downT: -1, upT: 999, hold: true, concentric: 'up',
    // Seconds only count in the plank position (body near horizontal): standing in front of the camera is not a plank.
    posture: m => proneBody(m),
    setup: 'Side-on to the camera, camera on the floor about two metres away.',
    metrics(p, view, side) {
      const m = common(p, side);
      m.line = angle(m.s.sh, m.s.hip, m.s.an);
      m.sag = offsetFromLine(m.s.sh, m.s.hip, m.s.an);
      return m;
    },
    always: [
      { id: 'pl_head', priority: 2, src: 'S1', test: m => m.neck != null && m.neck < 145,
        cue: 'Keep your head in line with your body. Eyes on the floor.', yes: 'Head in line. Good.', tag: 'Head in line',
        why: 'Letting the head drop or crane up strains the neck and breaks the straight line.' },
      { id: 'pl_sag', priority: 1, test: (m, c) => m.line < lim(c, 'line', 162) && m.sag > 0, cue: 'Lift your hips. Squeeze your glutes and brace like someone\'s about to poke your stomach.', yes: 'Solid. Hold it.',
        why: 'Sagging hips put the load on your lower back instead of your core.' },
      { id: 'pl_pike', priority: 2, test: (m, c) => m.line < lim(c, 'line', 162) && m.sag < 0, cue: 'Lower your hips into one straight line.', yes: 'Straight line, good.',
        why: 'Piking the hips up makes the plank much easier for the abs.' },
    ],
  },
};

// Faults that can be judged mid-rep (posture, alignment), not ones that need the end of the rep
// (depth, lockout, range). These are cued the moment they show.
const LIVE = new Set(['rdl_round', 'sq_round', 'fsq_elbows', 'rdl_bar', 'rdl_arms', 'rdl_locked', 'lu_stride', 'row_angle', 'sq_feet', 'sq_shift', 'row_body', 'sq_valgus', 'sq_heels', 'sq_chest', 'bp_legs', 'pu_sag', 'pu_pike', 'rdl_squat', 'lu_torso', 'cu_swing', 'raise_swing', 'fly_bend', 'dip_deep']);
// What the lifter is doing wrong, in plain words, shown on screen next to the fix.
export const WRONG = {
  fsq_elbows: 'Elbows dropping', rdl_bar: 'Bar drifting away from your legs', rdl_arms: 'Bending your arms', rdl_locked: 'Knees locked straight',
  dl_hips_first: 'Hips rising before your chest', lu_stride: 'Step too short', bp_head: 'Head lifting off the bench', pr_stack: 'Wrists not over your elbows',
  row_angle: 'Torso too upright', pu_hands: 'Hands too far forward',
  sq_feet: 'Feet moving', sq_shift: 'Shifting to one side', cu_body: 'Swinging your body', tri_body: 'Moving your body',
  pr_lean: 'Leaning to one side', row_body: 'Heaving with your body', raise_body: 'Swinging your body',
  sq_valgus: 'Knees caving in', lu_valgus: 'Front knee caving in', sq_heels: 'Heels lifting', sq_chest: 'Leaning too far forward', sq_depth: 'Not deep enough',
  sq_hips_first: 'Hips shooting up first', sq_lockout: 'Not standing all the way up',
  bp_legs: 'No leg drive', bp_butt: 'Hips coming off the bench', bp_scap: 'Shoulders rolling off the bench', bp_depth: 'Not touching your chest', bp_lockout: 'Not locking out',
  rdl_round: 'Lower back rounding', sq_round: 'Lower back rounding at the bottom', rdl_arch: 'Leaning back at the top',
  ht_arch: 'Arching your lower back', ht_feet_far: 'Feet too far away', ht_feet_close: 'Feet too close', ht_lockout: 'Hips not all the way up',
  pu_sag: 'Hips sagging', pu_pike: 'Hips too high', pu_depth: 'Not going low enough',
  rdl_squat: 'Squatting, not hinging', rdl_short: 'Not hinging far enough', rdl_lockout: 'Not standing tall', lu_torso: 'Leaning forward', lu_depth: 'Not deep enough',
  cu_swing: 'Swinging your elbows', cu_squeeze: 'Not curling all the way', cu_extend: 'Not lowering all the way',
  pr_even: 'Pressing unevenly', pr_lockout: 'Not locking out', raise_swing: 'Using momentum', raise_high: 'Lifting too high', raise_low: 'Not lifting high enough', rr_low: 'Short of your range', rr_lean: 'Leaning the body', rr_tilt: 'Leaning to the side',
  dip_deep: 'Going too deep', fly_bend: 'Bending your elbows too much', pl_sag: 'Hips sagging', pl_pike: 'Hips too high',
  // 31 Dec 2026: these had no name, so 13 of them were shown as "Check your form".
  pu_head: 'Head dropping', rdl_head: 'Head out of line', pl_head: 'Head out of line', lu_front_shin: 'Front foot too close to the bench',
  oly_hips_low: 'Hips too low at the start', oly_shoulders: 'Shoulders behind the bar', oly_arms: 'Arms bent at the start', oly_hips_first: 'Hips rising before your chest',
  oly_bar_away: 'Bar drifting away from you', oly_early_arms: 'Bending your arms too early', oly_extension: 'Not standing tall before you drop',
  row_short: 'Not pulling all the way in', row_reach: 'Not reaching all the way out', vp_short: 'Not pulling low enough', vp_even: 'Pulling unevenly', vp_hang: 'Arms not straight at the top',
  bp_seat: 'Coming off the pad', bp_seat_head: 'Head coming off the pad', dip_depth: 'Not going low enough', dip_lockout: 'Not pushing all the way up',
  tri_lockout: 'Not straightening your arms', tri_elbow: 'Elbows moving', calf_high: 'Not rising high enough', cr_short: 'Not curling up far enough', lr_high: 'Legs not high enough',
  ke_lockout: 'Not straightening your knees', kf_short: 'Not curling all the way in', kf_extend: 'Not straightening between reps',
};
// Short coach's shout used once the full cue has been said twice.
const SHOUT = {
  ht_arch: 'Ribs down', ht_feet_far: 'Feet back', ht_feet_close: 'Feet out', ht_lockout: 'Hips up',
  pu_sag: 'Hips up', pu_pike: 'Hips down', pu_depth: 'Chest down', rdl_squat: 'Hips back', rdl_lockout: 'Stand tall',
  lu_torso: 'Stay tall', lu_depth: 'Knee down', cu_swing: 'Elbows still', cu_squeeze: 'All the way up', cu_extend: 'All the way down',
  pr_even: 'Even', pr_lockout: 'Lock out', raise_swing: 'No swinging', raise_high: 'Shoulder height', raise_low: 'Higher',
  dip_deep: 'Not so deep', dip_depth: 'Lower', fly_bend: 'Soft elbows', pl_sag: 'Hips up', pl_pike: 'Hips down',
  row_short: 'All the way in', row_reach: 'Reach', vp_short: 'Lower', vp_even: 'Even', vp_hang: 'Arms long', dip_lockout: 'Lock out', tri_lockout: 'Lock out', calf_high: 'Higher',
  cr_short: 'Curl up', lr_high: 'Legs higher', ke_lockout: 'Kick up', kf_short: 'Heels in', kf_extend: 'Straighten',
};
for (const ex of Object.values(EXERCISES)) {
  for (const r of ex.bottom || []) if (LIVE.has(r.id)) r.live = true;
  for (const r of [...(ex.bottom || []), ...(ex.ascent || []), ...(ex.top || []), ...(ex.always || [])]) { r.wrong ||= WRONG[r.id]; r.tag ||= SHOUT[r.id]; }
}

// Upper-body exercises: the legs are not used to count or judge them, so the set-up check doesn't need the feet in the
// picture (audit 2026-12-06: curls were told "move the phone back so your head and feet are both in view").
for (const k of ['curl', 'press', 'raise', 'rehabRaise', 'row', 'vPull', 'fly', 'triExt', 'dip']) EXERCISES[k].legs = false;
/** Does this exercise need the legs (hips to feet) in the picture? Library exercises carry `legs` from their pattern. */
export const needsLegs = ex => ex?.legs !== false;

export const allRules = ex => [...(ex.bottom || []), ...(ex.ascent || []), ...(ex.top || []), ...(ex.always || [])];

/**
 * Rep counter, fault detector and tempo/fatigue tracker.
 * Feed it smoothed metrics + a timestamp (ms) every frame; it returns events.
 */
// A rep takes at least this long from leaving the top to getting back (fast reps are ~0.8–1 s), and moves the main
// joint at least this far. Lying exercises need the torso at least this far from upright.
const STEADY_KEYS = ['anXn', 'hipXn', 'shiftXn', 'sideTilt', 'anX', 'T', 'armOut', 'turn', 'spineBend', 'leanBack', 'standH', 'kcShinL', 'kcShinR', 'kcToeL', 'kcToeR', 'heelLift', 'scale'];
/** Movement fingerprints (degrees of upper arm from the body, at the straight-arm end of the rep). */
/** Counting starts only after this many steady frames in the start position (a new camera's first frames jump). */
export const READY_FRAMES = 15, SIT_MAX_DROP = 0.45, STAND_MIN = 1.3, STAND_OF_MAP = 0.8, OPEN_HIP = 140;
/** Not standing at the top of a standing exercise: knee level with the hip (side view), or hips too close to the ankles
 *  (any view; against the lifter's own mapped standing height when there is one). Legs blurred: counted, not judged.
 *  Not mapped (an uploaded film): legs that only LOOK short, with the hip open in 3D, are standing. Measured 31 Dec 2026 on
 *  309 photos of real adults whose captions say sitting or standing: standing called sitting 28% before, 2% with the 3D
 *  hip; sitting caught 85% before, 84% after. */
export function notStanding(m, ex, standRef) {
  if (m.thighDrop != null && m.thighDrop < SIT_MAX_DROP) return true;
  if (m.standH == null || standRef) return m.standH != null && m.standH < standRef * STAND_OF_MAP;
  return m.standH < STAND_MIN && !(m.hip3 >= OPEN_HIP);
}
export const SHAPE = { curlMax: 45, pressMin: 55, overheadMin: 120, hingeKneeMin: 110, pullOverheadMin: 100, dipArmMax: 75, WRONG_REPS: 2 };
export const MIN_REP_MS = 500, MIN_ROM_DEG = 25, LYING_MIN = 40, WRONG_POSE_FRAMES = 45; // 40: an incline bench (up to 45° from flat) still counts
/** Side lock: the other side must look clearer by this much summed visibility (6 joints) for this many frames in a row. */
export const SIDE_SWITCH_VIS = 0.1, SIDE_SWITCH_FRAMES = 10;
/** autoView: switch view at the start of a set only when this share of the ready frames disagree with the current one. */
export const AUTO_VIEW_SHARE = 0.7;
export const ARM_IDLE_MS = 8000; // [J] longer than one slow curl
export const FILM_TOP_FRAMES = 3; // [J] about a tenth of a second at the top
/** About 2 s of start-position frames where the joints were unclear and the counter couldn't start (engine.unclear). */
export const UNCLEAR_FRAMES = 60;
// Said once a set when a rep turns back before reaching the bottom line (or a press before its top line), so it doesn't count. Raised to priority 1 only
// so the feedback coach says it the first time it is seen (the engine sends it at most once a set). Not a form fault:
// it is never added to the rep's faults or the fault tally.
export const SHALLOW = { id: 'shallow', priority: 1, cue: 'That one was too short to count. Use the full range.', yes: 'That one counted.', tag: 'Full range', wrong: 'Too short to count',
  why: 'A rep only counts when it goes through the full range.' };
// A squat that turned back above about thigh-parallel (js/squatdepth.js). Sent as a live event every time it happens,
// with the depth reached, so the screen can say "Not counted" on that rep. Not a form fault: never in the fault tally.
export const NOT_DEEP = { id: 'not_deep', priority: 1, cue: 'Not counted. Go down to about thigh-parallel.', yes: 'That one counted.', tag: 'Lower', wrong: 'Not deep enough to count',
  why: 'A squat rep counts at about thigh-parallel (knee bent to about 90°) or deeper.' };

// "Set ended" guard (14 Dec 2026, QK's phone: after a set, walking to pick up the phone counted 2 more reps).
// When the counter starts it remembers where the lifter is and how big they are in the picture (home). Counting pauses
// ('away' event) when, for `frames` frames in a row, the body is `grow`× bigger or `shrink`× smaller than at home
// (walking to or from the camera), or the hips are more than `walk` body-lengths (longest of trunk, thigh, shin) sideways from home, or the exercise position is
// lost for `poseFrames` (stood up from push-ups). It starts again only back near home (within `backScale` in size and
// `backWalk` in place) in the start position. All OUR JUDGEMENT, set on synthetic walks; needs real clips.
// 31 Dec 2026 (real gym films, tests/real-gym-films.test.mjs): filmed from the front or three-quarter, a deep squat makes
// every body part point at the lens, the body "shrank" below 0.65 and 9 squats out of 9 paused the set. So size is only
// compared when the joint being counted is within `sameDeg` of where it was at home: standing against standing.
export const AWAY = Object.freeze({ grow: 1.35, shrink: 0.65, walk: 1.0, frames: 8, poseFrames: 30, backScale: 0.25, backWalk: 0.6, notHomeFrames: 30, sameDeg: 25 });
/** A rep's bottom frame was unclear: a clear frame within this many degrees of it is judged instead (14 Dec 2026). */
export const NEAR_BOTTOM_DEG = 8;

/** Is this exercise done standing? Leg patterns always; arm patterns unless the name says seated, bench, machine… */
export const standingFor = ex => ['squat', 'rdl', 'lunge', 'calf', 'olyPull'].includes(ex.patternKey || '') ||
  (['curl', 'press', 'raise', 'rehabRaise', 'row', 'triExt'].includes(ex.patternKey || '') && !/seated|sitting|bench|machine|incline|preacher|lying|kneel|floor|cable|smith|spider|concentration|bent|chest supported|lat pull|pulldown/i.test(ex.name || ''));
export class RepEngine {
  /**
   * @param P personal thresholds from the lifter's body map (bodymap.js), or null for defaults
   * @param opts.autoView for exercises filmed either way (ex.view 'either'): re-decide side/front at the start of each
   *   set (when the counter arms) from the majority of the start-position frames, instead of keeping the view of the
   *   very first frame. Read engine.view every frame; it can change while the counter is not armed.
   */
  constructor(ex, view, P = null, opts = {}) {
    this.ex = ex; this.view = view; this.P = P;
    this.autoView = !!opts?.autoView && (!ex.view || ex.view === 'either');
    // opts.film: an uploaded film, often cut to the middle of a set, where nobody ever holds still. There, a few clear
    // frames at the top of the movement are the start position too (31 Dec 2026, real gym films). Never on the live camera.
    this.film = !!opts?.film;
    this.side = null; // the body side the "moving too much" checks follow in side view (locked per set, see pickSide)
    this.downT = P?.downT ?? ex.downTFor?.(ex) ?? ex.downT; this.upT = P?.upT ?? ex.upT;
    this.minRange = ex.minRangeFor?.(ex) ?? ex.minRange ?? MIN_ROM_DEG; // smallest movement that can be a rep
    this.phase = 'top'; this.reps = 0; this.goodReps = 0;
    this.bottomSnap = null; this.topSnap = null; this.alwaysCount = {};
    this.faultTally = {}; this.tempo = []; // [{ecc, con}] seconds per rep
    this.tLeaveTop = null; this.tBottom = null; this.roms = [];
    this.base = null; this.ascentSnap = null; // base = start position (standing / set up on the bench)
    this.liveSeen = new Set(); this.liveCount = {}; this.bottomSure = null;
    this.unsureReps = 0; this.checkTally = {}; // reps counted but not judged (joint hidden); screening flags
    // Depth line (squats): a rep counts only at about 90° knee / thigh-parallel or deeper, unless a rehab plan or the
    // lifter's own range sets a smaller one. this.dep follows the deepest point of the rep in progress.
    this.depthOn = depthApplies(ex, P); this.depthLine = this.depthOn ? depthLine(P) : null;
    this.shallowReps = 0; this.dep = this.newDep(); this.depthNow = null;
    // Rehab form model (js/rehab-model.js): on for a rehab exercise that has one, or any exercise with one inside a
    // rehab plan (P.rehab). opts.collect keeps each rep's frames on the rep event (modelRows), for training and logs.
    this.modelOn = opts?.model !== false && !!(modelFor(ex.libId, 'side') || modelFor(ex.libId, 'front')) && (!!ex.rehab || !!P?.rehab);
    this.collect = this.modelOn || !!opts?.collect; this.modelLog = []; this.pre = []; this.repRows = null; this.repAlways = new Set();
    // One tally for "clean": goodReps is the ONLY clean count (live label, voice, streak, summary, saved set all read it).
    this.alwaysReps = {}; this.feetUnseenReps = 0; this.cleanStreak = 0; this.bestStreak = 0;
    this.home = null; this.away = null; this.awayN = 0; this.offPoseN = 0; this.notHomeN = 0;
    // Walking exercises move through the picture on purpose: no place check (lunge family), no guard at all (walks, carries).
    this.guardOff = !!ex.hold || /walking|sandbag|carry|sled/i.test(ex.name || '');
    this.placeOff = this.guardOff || (ex.patternKey || '') === 'lunge' || /lunge|step/i.test(ex.name || '');
  }
  /** Reps counted but not judged, and reps judged: clean + faulty = judged; judged + notJudged = reps. */
  get judgedReps() { return this.reps - this.unsureReps - (this.modelUnsureReps || 0) - (this.pendingTop ? 1 : 0); }
  /** Is the lifter near where the set started (size in the picture, and place unless the exercise travels)? */
  nearHome(m) {
    const h = this.home; if (!h || !(m.scale > 0)) return true;
    if (Math.abs(m.scale / h.scale - 1) > AWAY.backScale) return false;
    const x = m.s?.hip?.x;
    return this.placeOff || h.x == null || x == null || Math.abs(x - h.x) / h.scale <= AWAY.backWalk;
  }
  /** Pause counting: the lifter left the spot or the exercise position. A rep in progress is dropped; a rep already
   *  counted and waiting for its lockout check is judged now. Returns the events to send. */
  leave(why, t) {
    const ev = [];
    if (this.pendingTop) ev.push(...this.finishRep());
    this.away = { why, t }; this.awayN = 0; this.offPoseN = 0; this.notHomeN = 0;
    this.phase = 'top'; this.dep = this.newDep(); this.gapPending = false; this.gapLow = null; this.dipMin = null;
    this.disarm(); this.topSnap = null;
    if (this.film && !this.reps) { this.home = null; this.away = null; return ev; } // walked in first: that spot was never the set's
    ev.push({ type: 'away', why, reps: this.reps });
    return ev;
  }
  /** The app's "carry on here" button: the lifter really did move; this is the new spot. */
  rehome() { this.away = null; this.home = null; this.disarm(); }
  /** The rep's shoulders rose from the bottom by the exercise's minimum (true when it can't be measured). */
  shRose(m) {
    const b = this.bottomSnap, r = this.ex.minShRise;
    if (!r || !b?.s?.sh || !m.s?.sh || (b.s.sh.v ?? 1) < 0.3 || (m.s.sh.v ?? 1) < 0.3) return true;
    return (b.s.sh.y - m.s.sh.y) / (b.T || dist(b.s.sh, b.s.hip) || 1) >= r;
  }
  newDep() { return { reached: false, n: 0, known: false, gap: false, best: null }; }
  /** Is a rep under way (past the start of the way down)? A short loss of the body then mustn't restart the set. */
  midRep() { return !!this.armed && (this.phase === 'bottom' || !!this.dep?.gap); }
  /**
   * The caller had no usable frame (joints lost, a low-confidence pose). At the bottom of a deep squat the hips and
   * knees often disappear behind the thighs or the weight (QK's phone, 2026-12-10: a rep taken deeper on purpose was
   * "not counted"). A gap that starts on the way down or at the bottom is remembered; if the lifter comes back up
   * without the bottom being seen, the rep is counted but not judged, instead of being lost or called too short.
   */
  gap(t) {
    if (!this.armed) return;
    const top = this.topSnap?.[this.ex.primary], last = this.hist?.[this.hist.length - 1];
    if (last == null) return;
    if (this.phase === 'bottom' || (top != null && top - last >= 0.5 * (top - this.downT))) {
      this.dep.gap = true; this.gapLow = Math.min(this.gapLow ?? Infinity, this.phase === 'bottom' ? this.bottomSnap?.[this.ex.primary] ?? last : last);
      this.gapPending = true; this.dipMin = null;
    }
  }
  /** The live event for a squat that didn't reach the line. */
  notDeep(best) {
    this.shallowReps++;
    return { type: 'live', faults: [NOT_DEEP], shallow: true, notDeep: true, n: this.shallowReps, depth: best || null, line: this.depthLine, view: this.view };
  }
  /** Follow the depth of the rep in progress (squats with a depth line). */
  trackDepth(m) {
    const ref = this.base || this.topSnap, d = depthOf(m, this.view, ref, this.depthLine);
    this.depthNow = d;
    const D = this.dep;
    if (d.known && !m.unsure) D.known = true;
    if (d.reached) { if (++D.n >= 2) D.reached = true; } else D.n = 0;
    if (d.known && (!D.best || d.pct > D.best.pct)) D.best = d;
  }

  // `only` limits a rule to some library exercises (e.g. heel rise is meaningless on a leg press).
  // skipRules: a library exercise can switch off a rule that doesn't fit it (e.g. "elbow swing" on a
  // preacher curl, where the arm rests on a pad at an angle).
  rules(list) {
    const ex = this.ex;
    return (list || []).filter(r => (!r.view || r.view === this.view) && (!r.only || r.only(ex)) && !ex.skipRules?.includes(r.id));
  }
  /** Hips rose from the bottom of the rep by the exercise's minimum, in torso lengths (true when it can't be measured). */
  hipsRose(m) {
    const b = this.bottomSnap, r = typeof this.ex.minHipRise === 'function' ? this.ex.minHipRise(this.ex) : this.ex.minHipRise;
    if (!b?.s?.hip || !m.s?.hip) return true;
    return (b.s.hip.y - m.s.hip.y) / (b.T || 1) >= r;
  }
  /** The body was lost from view: the next rep needs the start position again. */
  disarm() { this.armed = false; this.readyN = 0; this.filmTopN = 0; this.hist = []; this.sideVotes = []; this.viewVotes = []; }
  /**
   * Which body side the position checks follow. While setting up: the side that was clearer over the start-position
   * frames. Once counting: that side is kept, and only changes if the other side looks clearer by SIDE_SWITCH_VIS for
   * SIDE_SWITCH_FRAMES frames in a row (the lifter really turned), never on one noisy frame.
   */
  pickSide(sv) {
    if (!this.armed || !this.side) {
      (this.sideVotes ||= []).push(sv.left - sv.right); if (this.sideVotes.length > READY_FRAMES) this.sideVotes.shift();
      this.side = this.sideVotes.reduce((a, b) => a + b, 0) >= 0 ? 'left' : 'right'; this.sideRun = 0;
      return this.side;
    }
    const other = this.side === 'left' ? 'right' : 'left';
    this.sideRun = sv[other] - sv[this.side] >= SIDE_SWITCH_VIS ? (this.sideRun || 0) + 1 : 0;
    if (this.sideRun >= SIDE_SWITCH_FRAMES) { this.side = other; this.sideRun = 0; }
    return this.side;
  }
  // history: this set's first counted reps ({ bottom, ascent } snapshots), for checks judged against the person's own reps.
  ctx() { return { base: this.base, bottom: this.bottomSnap, top: this.topSnap, ascent: this.ascentSnap, P: this.P, history: this.repHist || [], ex: this.ex }; }
  // The start-of-rep reference for the "moving too much" checks: positions averaged over the last 8 frames, so one
  // shaky frame from a real phone camera doesn't become the reference (a single noisy frame caused false
  // "feet moving" cues on shaky footage).
  steadySnap(m) {
    const snap = { ...m }, r = this.recent || [];
    for (const k of STEADY_KEYS) { const v = r.map(x => x[k]).filter(Number.isFinite); if (v.length) snap[k] = v.reduce((a, b) => a + b, 0) / v.length; }
    return snap;
  }

  /**
   * A rep that turns back before reaching the bottom line (downT) is not counted and was never mentioned (audit
   * 2026-12-06). When the movement clearly goes down from the top (at least half the way to downT, and a quarter of the
   * rep band) and then clearly comes back up (half of that again), SHALLOW is said, once a set. Not in the settle time
   * after a counted rep (afterRepMs: an Olympic lift's catch is a dip that is part of the same lift).
   */
  watchShallow(v, m, t, events) {
    const top = this.topSnap?.[this.ex.primary];
    // Squats with a depth line say "not counted" on every shallow rep; other exercises say SHALLOW once a set.
    if ((this.saidShallow && !this.depthOn) || top == null || this.ex.hold) return;
    if (this.ex.afterRepMs && t - (this.tCounted ?? -1e9) < this.ex.afterRepMs) { this.dipMin = null; return; }
    if (this.dep?.gap) { this.dipMin = null; return; } // the bottom wasn't seen: never called too short
    if (this.dipMin == null || v >= top) this.dipMin = v;
    this.dipMin = Math.min(this.dipMin, v);
    const dip = top - this.dipMin, need = Math.max(0.5 * (top - this.downT), 0.25 * (this.upT - this.downT));
    if (!this.dipFired && !m.unsure && this.dipMin > this.downT && dip >= need && v - this.dipMin >= 0.5 * dip) {
      this.dipFired = true; this.dipMin = null;
      if (this.depthOn) { events.push(this.notDeep(this.dep.best)); this.dep = this.newDep(); }
      else { this.saidShallow = true; events.push({ type: 'live', faults: [SHALLOW], shallow: true }); }
    } else if (v - this.dipMin >= 0.5 * dip && v >= top - 0.1 * (top - this.downT)) { this.dipMin = v; this.dipFired = false; } // back at the top
  }

  /**
   * The other end of watchShallow: a press that turns back before the arms are straight (upT). It never counted and the
   * app never said so (1 Jan 2027, real gym films: about 15 presses in a row in silence). Presses only, where it was
   * seen. The line itself is unchanged; SHALLOW is said once a set, after SHAPE.WRONG_REPS in a row, so one press that
   * stalls, sinks and then finishes is never called short. Same shares of the range as watchShallow.
   */
  watchShortTop(v, m, events) {
    if (this.saidShallow || this.ex.patternKey !== 'press' || this.ex.hold || this.ex.afterRepMs || m.unsure) return;
    if (this.shortTop?.reps !== this.reps) this.shortTop = { reps: this.reps, n: 0, low: v, high: null };
    const w = this.shortTop, need = Math.max(0.5 * (this.upT - w.low), 0.25 * (this.upT - this.downT));
    if (w.high == null) { w.low = Math.min(w.low, v); if (v - w.low >= need) w.high = v; return; }
    w.high = Math.max(w.high, v);
    if (w.high - v < 0.5 * (w.high - w.low)) return;
    w.low = v; w.high = null;
    if (++w.n >= SHAPE.WRONG_REPS) { this.saidShallow = true; events.push({ type: 'live', faults: [SHALLOW], shallow: true }); }
  }

  // Velocity loss within a set (Sánchez-Medina & González-Badillo 2011): slowing of the lifting
  // phase vs the fastest of the first reps tracks how close the set is to failure.
  velocityLoss() {
    const con = this.tempo.map(t => t.con).filter(Boolean);
    if (con.length < 3) return 0;
    const best = Math.min(...con.slice(0, 3));
    return Math.max(0, 1 - best / con[con.length - 1]);
  }

  /**
   * The more bent of the two arms, among the arms that have been straight in the last ARM_IDLE_MS: a hand resting on
   * the hip is bent too, but never straightens, so it is never taken for the lifting arm. null when neither has
   * (31 Dec 2026, real gym films: 16 alternating curls were counted as 1, because the hanging arm was watched).
   */
  liftingArm(px, t) {
    const S = (this.armStraight ||= { left: null, right: null }); let best = null, low = Infinity;
    for (const side of ['left', 'right']) {
      const j = sideJoints(px, side); if (Math.min(j.sh.v ?? 1, j.el.v ?? 1, j.wr.v ?? 1) < VIS_MIN) continue;
      const a = angle(j.sh, j.el, j.wr); if (!Number.isFinite(a)) continue;
      if (a > this.upT) S[side] = t;
      if (S[side] != null && t - S[side] <= ARM_IDLE_MS && a < low) { low = a; best = side; }
    }
    return best;
  }

  /** The side to measure joint angles on (pass to ex.metrics), or null: side-on, the locked side once there is one. */
  lockedSide() { return this.view === 'side' ? this.side : null; }

  update(m, t) {
    const ex = this.ex, events = [];
    if (m[ex.primary] == null || Number.isNaN(m[ex.primary])) return events;
    // Positions for the "moving too much" checks: the middle of the body facing the camera (both sides are equally
    // clear there, so following one side swapped sides frame to frame), one locked side when side-on.
    if (m.pos) {
      const side = m.sideVis ? this.pickSide(m.sideVis) : null, src = this.view === 'front' ? m.pos.mid : m.pos[side];
      // Side-on, the joint angles follow the locked side too (audit 2026-12-06: only the positions did, so when the far
      // side flickered clearer for a few frames, the knee or hip angle jumped to the hidden leg's). Metrics measured on
      // another side are measured again on the locked one; the caller's own flags (unsure) are kept.
      if (this.view === 'side' && side && m.s?.side && m.s.side !== side && m.px) {
        const again = ex.metrics(m.px, this.view, side);
        if (again?.[ex.primary] != null && !Number.isNaN(again[ex.primary])) m = { ...again, unsure: m.unsure };
      }
      if (src) m = { ...m, ...src };
    }
    // Curls facing the camera, one arm at a time: follow the arm that is lifting, not the one that is easier to see.
    if (this.view === 'front' && ex.patternKey === 'curl' && m.px) {
      const arm = this.liftingArm(m.px, t);
      if (arm && arm !== m.s?.side) { const again = ex.metrics(m.px, this.view, arm); if (Number.isFinite(again?.elbow)) m = { ...again, unsure: m.unsure, ...(m.pos?.mid || {}) }; }
    }
    const raw = m[ex.primary];
    // Found on a real iPhone (2026-11-30): ~10 bodyweight reps were counted as 45, because a jittery joint angle
    // crossed the rep thresholds again and again. Now: the angle is smoothed (median of the last 5 frames); a lying
    // exercise (bench press) needs the body lying down; and a
    // rep must cover a real range and take a real amount of time (checked when it ends, below).
    (this.hist ||= []).push(raw); if (this.hist.length > 5) this.hist.shift();
    const v = [...this.hist].sort((a, b) => a - b)[this.hist.length >> 1];
    m = { ...m, [ex.primary]: v }; // snapshots keep the same smoothed value the thresholds use
    (this.recent ||= []).push(m); if (this.recent.length > 8) this.recent.shift();
    // The last few frames' landmarks travel with each snapshot, so a check can take the median instead of one jittery frame.
    if (m.px) m.pxNear = this.recent.slice(-4).map(r => r.px).filter(Boolean);
    if (ex.lying && m.torsoLean != null && m.torsoLean < LYING_MIN) {
      if (++this.wrongPose === WRONG_POSE_FRAMES) events.push({ type: 'posture', need: 'lying' });
      this.phase = 'top'; this.topSnap = null; this.hist = [];
      return events;
    }
    this.wrongPose = 0;
    const poseGate = ex.posture && ex.postureAt !== 'top' && !ex.hold ? ex.posture : null;
    // Paused after leaving the spot or the position: nothing arms or counts until the lifter is back near home, in the
    // exercise position, for a few frames. Then the usual start-position wait runs again.
    if (this.away) {
      const back = this.nearHome(m) && (!poseGate || poseGate(m));
      this.awayN = back ? this.awayN + 1 : 0;
      if (this.awayN < AWAY.frames) return events;
      this.away = null; this.awayN = 0; events.push({ type: 'back' });
    }
    // Start position first (QK's phone, 2026-11-30: switching camera counted 2 reps): nothing counts until the lifter
    // has been seen steadily at the start of the movement for READY_FRAMES frames. Re-armed after losing the body.
    if (!this.armed) {
      // Steady: the last frames within a few degrees (set-up can be at the top, like a press, or the bottom, like a hip
      // thrust; what matters is that the picture has settled after the camera started).
      // Arms on steadiness alone (audit 2026-12-06: with borderline visibility every frame was "unsure", the counter never
      // started and said nothing). Reps seen unclearly are still counted but not judged (per-rep unsure, below).
      // engine.unclear: ~2 s at the start with the joints unclear, for the caller to ask for a better camera position.
      // 14 Dec 2026: the start position must also be THIS exercise's position (push-ups: down on the hands, body in one
      // line), and, once reps have been counted, near where the set started: a new "start" beside the phone is not the
      // same set. Steady but somewhere else for ~1 s: the set is paused and the app says so.
      const h = this.hist, inPose = !poseGate || poseGate(m), atHome = this.guardOff || !this.reps || this.nearHome(m);
      const steady = h.length >= 5 && Math.max(...h) - Math.min(...h) < 8 && inPose && atHome;
      if (!atHome && inPose) { if (++this.notHomeN >= AWAY.notHomeFrames) return this.leave('moved', t); } else this.notHomeN = 0;
      this.readyN = steady ? (this.readyN || 0) + 1 : 0;
      this.filmTopN = this.film && !ex.hold && !m.unsure && inPose && atHome && h.length >= 5 && v > this.upT ? (this.filmTopN || 0) + 1 : 0;
      if (this.filmTopN >= FILM_TOP_FRAMES) this.readyN = Math.max(this.readyN, READY_FRAMES);
      this.unclearN = m.unsure ? (this.unclearN || 0) + 1 : 0; this.unclear = this.unclearN >= UNCLEAR_FRAMES;
      if (this.autoView && m.viewGuess) { (this.viewVotes ||= []).push(m.viewGuess); if (this.viewVotes.length > READY_FRAMES) this.viewVotes.shift(); }
      this.topSnap = this.steadySnap(m); this.tLeaveTop = t;
      // autoView: at the moment the counter would start, re-decide the view from the start-position frames. On a change,
      // the counter waits 5 more steady frames, so the start position is measured in the new view.
      if (this.readyN >= READY_FRAMES && this.autoView && this.viewVotes?.length) {
        const other = this.view === 'front' ? 'side' : 'front', n = this.viewVotes.filter(x => x === other).length;
        if (n >= AUTO_VIEW_SHARE * this.viewVotes.length) { this.view = other; this.readyN = READY_FRAMES - 5; this.recent = []; this.viewVotes = []; return events; }
      }
      if (this.readyN >= READY_FRAMES) {
        // Home: where the set starts and how big the lifter is there. Kept for the whole set once a rep has counted.
        if ((!this.home || !this.reps) && this.topSnap?.scale > 0) this.home = { scale: this.topSnap.scale, x: this.topSnap.s?.hip?.x ?? null, v: this.topSnap[ex.primary] ?? null };
        this.offPoseN = 0; this.driftN = 0;
      }
      if (this.readyN >= READY_FRAMES) { this.armed = true; this.unclearN = 0; this.unclear = false; this.phase = v < this.downT ? 'bottom' : 'top'; if (this.phase === 'bottom') { this.base ||= { ...this.topSnap }; this.bottomSnap = { ...m }; this.tBottom = t; this.ascentSnap = null; this.liveSeen = new Set(); this.liveCount = {}; this.bottomSure = null; } }
      return events;
    }

    // Set-ended guard: bigger or smaller in the picture, feet far from home, or the exercise position lost.
    if (!this.guardOff && this.home && m.scale > 0) {
      const k = m.scale / this.home.scale, hx = m.s?.hip?.x, far = !this.placeOff && this.home.x != null && hx != null && Math.abs(hx - this.home.x) / this.home.scale > AWAY.walk;
      const same = this.home.v == null || Math.abs(v - this.home.v) <= AWAY.sameDeg; // mid-rep: size says nothing, so wait
      this.driftN = far || (same && (k > AWAY.grow || k < AWAY.shrink)) ? (this.driftN || 0) + 1 : same ? 0 : this.driftN || 0;
      if (this.driftN >= AWAY.frames) return [...events, ...this.leave(k > AWAY.grow ? 'closer' : k < AWAY.shrink ? 'further' : 'moved', t)];
    }
    if (poseGate) {
      this.offPoseN = poseGate(m) ? 0 : this.offPoseN + 1;
      if (this.offPoseN >= AWAY.poseFrames) { if (this.reps) return [...events, ...this.leave('position', t)]; this.disarm(); this.offPoseN = 0; return events; }
    }
    // First frame after frames were lost (gap): still going down → the bottom will be seen; otherwise the lifter turned
    // round while unseen, so the bottom of the rep is taken as unseen (counted, not judged, if they stand back up).
    if (this.gapPending) {
      this.gapPending = false;
      if (v < this.gapLow - 3) this.dep.gap = false;
      else if (this.phase === 'top') {
        this.base ||= { ...this.topSnap }; this.phase = 'bottom'; this.bottomSnap = { ...m, [ex.primary]: Math.min(this.gapLow, v), unsure: true };
        this.tBottom = t; this.ascentSnap = null; this.liveSeen = new Set(); this.liveCount = {}; this.bottomSure = null;
      }
      this.gapLow = null;
    }
    if (this.depthOn) this.trackDepth(m);

    if (this.phase === 'top') {
      if (!this.topSnap || v > this.topSnap[ex.primary]) { this.topSnap = this.steadySnap(m); this.tLeaveTop = t; if (!this.dep.gap) this.dep = this.newDep(); }
      // Relative lines (rehab raise): measured from where this person rests, so a small-range rep still counts.
      if (ex.relRise && this.topSnap) { const rest = this.topSnap[ex.primary]; this.downT = rest - ex.relRise; this.upT = rest - ex.relBack; }
      this.watchShallow(v, m, t, events);
      if (v < this.downT) { this.base ||= { ...this.topSnap }; this.phase = 'bottom'; this.bottomSnap = { ...m }; this.tBottom = t; this.ascentSnap = null; this.liveSeen = new Set(); this.liveCount = {}; this.bottomSure = null; }
    } else {
      if (v < this.bottomSnap[ex.primary]) { this.bottomSnap = { ...m }; this.tBottom = t; this.ascentSnap = null; }
      this.watchShortTop(v, m, events);
      // The deepest frame that was seen clearly (see NEAR_BOTTOM_DEG).
      if (!m.unsure && (!this.bottomSure || v <= this.bottomSure[ex.primary])) this.bottomSure = { ...m };
      const b = this.bottomSnap[ex.primary];
      // LIVE: faults that can be judged mid-rep are reported the moment they show (held ~0.2 s),
      // so the coach can correct the rep while it's happening, like a coach standing next to you.
      // Bottom-position faults are watched on the way down and at the bottom; once the lifter is
      // clearly rising, the drive-up (ascent) rules take over, so one mistake isn't cued twice.
      const lc = this.ctx(), rising = v > b + 0.15 * (this.upT - b);
      for (const r of this.rules(ex.bottom)) {
        if (!r.live || r.screen || rising || this.liveSeen.has(r.id)) continue;
        this.liveCount[r.id] = !m.unsure && r.test(m, lc) ? (this.liveCount[r.id] || 0) + 1 : 0;
        if (this.liveCount[r.id] >= 6) { this.liveSeen.add(r.id); events.push({ type: 'live', faults: [r] }); }
      }
      if (!this.ascentSnap && v >= b + 0.4 * (this.upT - b)) {
        this.ascentSnap = { ...m };
        for (const r of this.rules(ex.ascent)) if (!r.continuous && !r.screen && !m.unsure && !this.liveSeen.has(r.id) && r.test(this.ascentSnap, this.ctx())) { this.liveSeen.add(r.id); events.push({ type: 'live', faults: [r] }); }
      }
      // Continuous drive-up rules are checked on every frame of the way up, not at one moment.
      if (rising) for (const r of this.rules(ex.ascent)) {
        if (r.continuous && !r.screen && !m.unsure && !this.liveSeen.has(r.id) && r.test(m, lc)) { this.liveSeen.add(r.id); events.push({ type: 'live', faults: [r] }); }
      }
      // Not a rep: too fast to be a real one, or too small a movement (jitter that crossed both thresholds).
      if (v > this.upT && ((t - (this.tLeaveTop ?? t)) < MIN_REP_MS || (ex.afterRepMs && t - (this.tCounted ?? -1e9) < ex.afterRepMs) || Math.abs(v - this.bottomSnap[ex.primary]) < this.minRange)) {
        this.phase = 'top'; this.topSnap = this.steadySnap(m); this.tLeaveTop = t; this.rejected = (this.rejected || 0) + 1; this.dep = this.newDep();
      }
      // A different movement that bends the elbow the same way (curls while set for a press): not a rep of this
      // exercise. Said once, after two in a row.
      // A standing exercise done sitting (QK's phone: seated, arms lifted, counted as a rep): not counted. Said once.
      // An Olympic pull is triple extension (NSCA): the hips have to travel UP, not just open. Arms raised while seated
      // or leaning back in a chair opens the hip angle without lifting anything.
      else if (v > this.upT && ((standingFor(ex) && notStanding(m, ex, this.standRef)) || (ex.minHipRise && !this.hipsRose(m)) || (ex.startOk && this.bottomSnap && !ex.startOk(this.bottomSnap)))) {
        this.phase = 'top'; this.topSnap = this.steadySnap(m); this.tLeaveTop = t; this.rejected = (this.rejected || 0) + 1; this.dep = this.newDep();
        if ((this.sitting = (this.sitting || 0) + 1) === 1) events.push({ type: 'posture', need: 'standing' });
      }
      // Not this exercise's position (14 Dec 2026): standing and hinging or pushing the arms forward is not a push-up; a
      // knee lift is not a hinge. Not counted. Said once a set.
      else if (v > this.upT && ((ex.posture && ((ex.postureAt !== 'top' && !ex.posture(this.bottomSnap)) || !ex.posture(m))) || (ex.bottomOk && !ex.bottomOk(this.bottomSnap)) || !this.shRose(m))) {
        this.phase = 'top'; this.topSnap = this.steadySnap(m); this.tLeaveTop = t; this.rejected = (this.rejected || 0) + 1; this.dep = this.newDep();
        if ((this.offPosition = (this.offPosition || 0) + 1) === 1) events.push({ type: 'posture', need: 'position' });
      }
      else if (v > this.upT && ex.shape && !ex.shape(this.steadySnap(m), this.bottomSnap, ex)) {
        this.phase = 'top'; this.topSnap = this.steadySnap(m); this.tLeaveTop = t; this.rejected = (this.rejected || 0) + 1; this.dep = this.newDep();
        if ((this.wrongShape = (this.wrongShape || 0) + 1) === SHAPE.WRONG_REPS) events.push({ type: 'posture', need: 'shape' });
      }
      // Squats: the rep has to reach the depth line. Seen clearly and above it: not counted, said on screen every time.
      // Depth not seen (joints hidden at the bottom, or lost for a moment): counted but not judged, never refused.
      else if (v > this.upT && this.depthOn && !this.dep.reached && this.dep.known && !this.dep.gap) {
        this.phase = 'top'; this.topSnap = this.steadySnap(m); this.tLeaveTop = t; this.rejected = (this.rejected || 0) + 1;
        events.push(this.notDeep(this.dep.best)); this.dep = this.newDep(); this.dipFired = true;
      }
      else if (v > this.upT) {
        this.wrongShape = 0; this.tCounted = t;
        const depthUnseen = this.depthOn && !this.dep.reached; // only here when the depth couldn't be seen
        if (depthUnseen) this.bottomSnap = { ...this.bottomSnap, unsure: true };
        // The very bottom frame was unclear (a weight or an arm in front of the knee) but a clear frame sits within a few
        // degrees of it: judge the rep on that frame, at the depth that was counted, instead of leaving it "not judged"
        // (QK's goblet squats, 14 Dec 2026: 13 good reps, 1 judged).
        else if (this.bottomSnap.unsure && this.bottomSure && this.bottomSure[ex.primary] - this.bottomSnap[ex.primary] <= NEAR_BOTTOM_DEG) this.bottomSnap = { ...this.bottomSure, [ex.primary]: this.bottomSnap[ex.primary] };
        this.repDepth = this.depthOn ? { reached: this.dep.reached, unseen: depthUnseen, best: this.dep.best } : null; this.dep = this.newDep();
        const bs = this.bottomSnap, r2 = x => x == null ? null : Math.round(x * 100) / 100;
        this.lastCount = { bottom: Math.round(bs[ex.primary]), top: Math.round(v), standH: r2(m.standH), standRef: r2(this.standRef), thighDrop: r2(m.thighDrop),
          rise: bs?.s?.hip && m.s?.hip ? r2((bs.s.hip.y - m.s.hip.y) / (bs.T || 1)) : null, knee: Math.round(m.knee ?? -1) }; // for the phone log
        this.phase = 'top';
        this.reps++;
        // Phase durations: top→bottom and bottom→top. Which is "lifting" depends on the exercise.
        const down = (this.tBottom - this.tLeaveTop) / 1000, up = (t - this.tBottom) / 1000;
        this.tempo.push(ex.concentric === 'down' ? { ecc: up, con: down } : { ecc: down, con: up });
        const c = this.ctx();
        const all = [...this.rules(ex.bottom), ...this.rules(ex.ascent)];
        this.repUnsure = !!this.bottomSnap.unsure;
        this.repFaults = [...(this.repUnsure ? [] : this.rules(ex.bottom).filter(r => r.test(this.bottomSnap, c))),
          ...(this.ascentSnap && !this.ascentSnap.unsure ? this.rules(ex.ascent).filter(r => r.test(this.ascentSnap, c)) : [])];
        // Faults caught live during the rep count for the rep even if the bottom snapshot missed them.
        for (const r of all) if (this.liveSeen.has(r.id) && !this.repFaults.includes(r)) this.repFaults.push(r);
        if ((this.repHist ||= []).length < 3 && !this.repUnsure) this.repHist.push({ bottom: this.bottomSnap, ascent: this.ascentSnap });
        this.repLive = [...this.liveSeen];
        this.repBottom = this.bottomSnap;
        this.pendingTop = true; this.topSnap = this.steadySnap(m); this.topFrames = 0; this.tLeaveTop = t;
      }
    }

    // Frames for the form model: a few from the start position, then every frame of the rep until it is judged.
    if (this.collect) {
      const r = frameSignals(m, this.view, this.lockedSide());
      if (this.phase === 'bottom' || this.pendingTop) { if (!this.repRows) { this.repRows = [...this.pre]; this.repAlways = new Set(); } this.repRows.push(r); }
      else { this.repRows = null; this.pre.push(r); if (this.pre.length > PRE_FRAMES) this.pre.shift(); }
    }
    // Give ~12 frames at the top to reach full lockout before judging it.
    if (this.pendingTop) {
      if (v > this.topSnap[ex.primary]) { this.topSnap = this.steadySnap(m); this.tLeaveTop = t; }
      if (++this.topFrames >= 12 || this.phase === 'bottom') events.push(...this.finishRep());
    }

    // Continuous faults must persist ~10 frames (~0.33 s) — a "bandwidth" so brief wobbles are ignored.
    // In the tally a continuous fault counts once for every REP it showed in (14 Dec 2026): it used to count once per
    // unbroken spell, so hips held too high for a whole set of push-ups was "1" and never reached the weak-link rules.
    // A hold has no reps: there it still counts once per spell.
    for (const r of this.rules(ex.always)) {
      this.alwaysCount[r.id] = !m.unsure && !r.screen && r.test(m, this.ctx()) ? (this.alwaysCount[r.id] || 0) + 1 : 0;
      const inRep = this.phase === 'bottom' || this.pendingTop;
      if (this.alwaysCount[r.id] >= 10 && inRep) { this.repAlways.add(r.id); (this.repCont ||= new Set()).add(r.id); }
      if (this.alwaysCount[r.id] === 10) {
        if (ex.hold) this.faultTally[r.id] = (this.faultTally[r.id] || 0) + 1;
        events.push({ type: 'fault', faults: [r] });
      }
    }
    return events;
  }

  /** Judge the rep that was just counted (called ~12 frames after it, or as the next rep starts). Returns [rep event]. */
  finishRep() {
    const ex = this.ex;
    this.pendingTop = false;
    const c = { ...this.ctx(), bottom: this.repBottom };
    const found = [...this.repFaults, ...(this.topSnap.unsure ? [] : this.rules(ex.top).filter(r => r.test(this.topSnap, c)))]
      .sort((a, b) => a.priority - b.priority);
    let faults = found.filter(f => !f.screen), checks = found.filter(f => f.screen);
    const unsure = this.repUnsure;
    // Heels (free squats, side-on): were the feet seen at the bottom of this rep? Not seen is "couldn't check", never
    // "heels fine", and never a heel fault from one glimpse on the way down (30 Dec 2026: a rep was told both).
    const heels = this.rules(ex.bottom).some(r => r.id === 'sq_heels');
    const feetUnseen = heels && !unsure && (this.repBottom?.heelLift == null || this.base?.heelLift == null);
    if (feetUnseen) faults = faults.filter(f => f.id !== 'sq_heels');
    // Form model (js/rehab-model.js): decides the rep where it beat the rules on the lab data. Rule faults it clears
    // become replay notes (checks), not dropped; a fault only it sees gets the general "check this rep" flag; strong
    // disagreement is shown as "not sure".
    const rows = this.repRows || [], ruleFlag = faults.length > 0 || this.repAlways.size > 0;
    const model = this.modelOn && !unsure ? judgeRep(ex.libId, this.view, rows, ruleFlag) : null;
    // A priority-1 (safety) fault is never softened by the model: it stays a counted fault with its cue
    // (ChatGPT review 04E, 2026-12-12). Only lower-priority faults become replay notes.
    if (model?.demote) { checks = [...checks, ...faults.filter(f => f.priority !== 1)]; faults = faults.filter(f => f.priority === 1); }
    if (model?.flagged && !faults.length) faults.push(MODEL_FLAG);
    const modelUnsure = !!model?.unsure;
    // Both verdicts logged with the set, so the model can be checked on real phone clips later.
    if (model) this.modelLog.push({ rep: this.reps, p: model.p, rule: model.ruleFlag ? 1 : 0, flagged: model.flagged ? 1 : 0, unsure: modelUnsure ? 1 : 0, mode: model.mode, v: model.version });
    // Continuous faults (hips sagging, body swinging) that showed during this rep. Where the form model cleared the
    // rep's rule faults, they stay with the model's verdict (replay notes), as before.
    const always = unsure || model?.demote ? [] : [...(this.repCont || [])]; this.repCont = new Set();
    faults.forEach(f => { this.faultTally[f.id] = (this.faultTally[f.id] || 0) + 1; });
    always.forEach(id => { this.faultTally[id] = (this.faultTally[id] || 0) + 1; this.alwaysReps[id] = (this.alwaysReps[id] || 0) + 1; });
    checks.forEach(f => { this.checkTally[f.id] = (this.checkTally[f.id] || 0) + 1; });
    // ONE definition of a clean rep (14 Dec 2026): seen clearly, judged, and no fault of any kind. The live "N clean"
    // label, the spoken streak and milestones, the summary and the saved set all use this flag and goodReps. A rep that
    // was counted but not judged is neither clean nor faulty: it leaves the streak as it is.
    const judged = !unsure && !modelUnsure, clean = judged && !faults.length && !always.length;
    if (unsure) this.unsureReps++;
    else if (modelUnsure) this.modelUnsureReps = (this.modelUnsureReps || 0) + 1;
    if (clean) this.goodReps++;
    if (judged) { this.cleanStreak = clean ? this.cleanStreak + 1 : 0; this.bestStreak = Math.max(this.bestStreak, this.cleanStreak); }
    if (feetUnseen) this.feetUnseenReps++;
    const rom = Math.abs(this.topSnap[ex.primary] - this.bottomSnap[ex.primary]);
    // top / bottom: the primary angle at each end of the rep (the 3D replay's joint inspection draws this range).
    // judged: this rep's own flag (23 Dec 2026, acceptance journey 07), so the Finish screen never takes "the first N" as the judged ones.
    this.roms.push({ rom, clean, judged, top: this.topSnap[ex.primary], bottom: this.bottomSnap[ex.primary] });
    const ev = { type: 'rep', reps: this.reps, faults, checks, unsure, clean, judged, always, streak: this.cleanStreak, goodReps: this.goodReps, feetUnseen: feetUnseen || undefined,
      live: this.repLive || [], tempo: this.tempo[this.tempo.length - 1], vl: this.velocityLoss(), rom, depth: this.repDepth || undefined,
      model: model || undefined, modelUnsure: modelUnsure || undefined, ruleFlag, modelRows: this.collect ? rows : undefined };
    this.repRows = null;
    return [ev];
  }

}

// Reps-in-reserve from velocity loss (approximate, from VBT literature: ~20% loss ≈ half the
// possible reps done; 40%+ ≈ near failure on squats). Used for summaries, not as a hard rule.
export function estimateRIR(vl) {
  if (vl < 0.1) return '3+';
  if (vl < 0.2) return '2–3';
  if (vl < 0.3) return '1–2';
  return '0–1';
}
