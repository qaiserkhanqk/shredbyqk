// Clinical measurement tests from one camera, used by the Rehab clinic to track progress objectively.
// Each test says which camera view it needs. Only movements that happen ACROSS the camera's view are
// measured (twisting movements, such as shoulder rotation with the arm at the side, are not, because one camera can't do them reliably).
// Results are compared with the client's other side and their own earlier results, which matters more
// than population norms: a ratio between sides cancels most camera and scale error.
import { angle, fromVertical, bestSide, mid, dist } from './angles.js';
import { measuredFps } from './measure.js';
import { poseQuality } from './measure-quality.js';

const med = a => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)] ?? NaN; };
// Robust peak: the 95th percentile, not the single max, so one jittery frame can't inflate a result.
const p95 = a => { const s = a.filter(Number.isFinite).sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * 0.95))] : NaN; };
const p05 = a => { const s = a.filter(Number.isFinite).sort((x, y) => x - y); return s.length ? s[Math.floor(s.length * 0.05)] : NaN; };
const vis = (px, ids) => ids.every(i => px[i] && px[i].v >= 0.6);
const sideName = s => (s === 'left' || s === 'L' ? 'L' : 'R');
// Side-on leg tests (audit B5): the side is fixed for the whole recording (the side the camera saw best overall), and
// a frame counts only when the joints the test uses are seen with confidence 0.6 or more. Before, each frame picked its
// own side and low-confidence guesses counted; that confidence gate is what lifts camera knee agreement with a
// goniometer in published work. Returns [side, frames as { hip, kn, an } or null when not seen clearly].
const MIN_CLEAR = 10;
const LEG = { left: { hip: 23, kn: 25, an: 27 }, right: { hip: 24, kn: 26, an: 28 } };
export function legFrames(frames, need = ['hip', 'kn', 'an'], fixed = null) {
  const tot = side => frames.reduce((s, f) => s + Object.values(LEG[side]).reduce((t, i) => t + (f.px[i]?.v || 0), 0), 0);
  const side = fixed || (tot('left') >= tot('right') ? 'left' : 'right'), ids = LEG[side];
  const L = frames.map(f => { const j = { hip: f.px[ids.hip], kn: f.px[ids.kn], an: f.px[ids.an] }; return need.every(k => j[k] && j[k].v >= 0.6) ? j : null; });
  return [side, L.filter(Boolean).length >= MIN_CLEAR ? L : L.map(() => null)]; // too few clear frames: no result, not a guess
}

// One side's landmarks for side-on tests. The side is chosen once per recording (runRomTest), never per frame:
// per-frame choice could read the far, hidden limb whenever its confidence happened to be a little higher.
const SIDE = { left: { sh: 11, el: 13, hip: 23, kn: 25, an: 27, he: 29, ft: 31 }, right: { sh: 12, el: 14, hip: 24, kn: 26, an: 28, he: 30, ft: 32 } };
const pick = (f, side) => Object.fromEntries(Object.entries(SIDE[side] || SIDE.left).map(([k, i]) => [k, f.px[i]]));
const ok6 = (...q) => q.every(p => p && p.v >= 0.6);
// Which way the person faces along x (+1 = toes point right), from the near foot over the whole recording.
const facing = (frames, side) => Math.sign(med(frames.map(f => { const j = pick(f, side); return ok6(j.he, j.ft) ? j.ft.x - j.he.x : NaN; }).filter(Number.isFinite))) || 1;
// Which way the person faces, from the feet when they are seen in enough frames, else from the head: the nose is ahead
// of the ear. The backward bend used to need the feet (QK's phone, 2026-12-09: "couldn't be measured"): standing far
// enough back for the whole body is rare when the phone leans on a wall, and feet at the frame edge are poorly seen.
function facingAny(frames, side) {
  const foot = frames.map(f => { const j = pick(f, side); return ok6(j.he, j.ft) ? j.ft.x - j.he.x : NaN; }).filter(Number.isFinite);
  if (foot.length >= 10) return Math.sign(med(foot)) || 1;
  const ear = side === 'right' ? 8 : 7;
  const head = frames.map(f => { const n = f.px[0], e = f.px[ear]; return n?.v >= 0.5 && e?.v >= 0.5 ? n.x - e.x : NaN; }).filter(Number.isFinite);
  return head.length >= 10 ? Math.sign(med(head)) || 1 : null;
}
// Shoulder side raise: the trunk line the arm angle is measured from. The hip on that side when it is clearly seen,
// else a line straight down from the shoulder at right angles to the shoulder line. Front-on with the arms up, the
// hips are often out of the bottom of the frame and the pose model guesses them (QK, 2026-12-09: side raise not measured).
function trunkRef(px, sh, other, hip) {
  if (hip && hip.v >= 0.6) return hip;
  const ux = other.x - sh.x, uy = other.y - sh.y, n = Math.hypot(ux, uy) || 1;
  let dx = -uy / n, dy = ux / n; if (dy < 0) { dx = -dx; dy = -dy; }
  return { x: sh.x + dx * 100, y: sh.y + dy * 100, v: 1 };
}
/** Front-on for the shoulder side raise: both shoulders seen, and the shoulders wider apart than about 0.6 upper-arm
 *  lengths (side-on they overlap). Needs no hips, unlike the general view check. */
export function armsFrontView(px) {
  if (!(px[11]?.v >= 0.5 && px[12]?.v >= 0.5)) return 'side';
  const arm = Math.max(dist(px[11], px[13] || px[11]), dist(px[12], px[14] || px[12])) || 1;
  return dist(px[11], px[12]) / arm > 0.6 ? 'front' : 'side';
}
// Hip angle against the trunk, side-on, signed: positive = the thigh behind the trunk line (extension), negative =
// in front (flexion). Facing from the feet when seen, else the head (facingAny). NaN where the joints aren't clear.
function hipSigned(frames, side) {
  const dir = facingAny(frames, side); if (dir == null) return frames.map(() => NaN);
  return frames.map(f => {
    const b = pick(f, side); if (!ok6(b.sh, b.hip, b.kn)) return NaN;
    const tx = b.hip.x - b.sh.x, ty = b.hip.y - b.sh.y, gx = b.kn.x - b.hip.x, gy = b.kn.y - b.hip.y;
    return dir * Math.atan2(tx * gy - ty * gx, tx * gx + ty * gy) * 180 / Math.PI;
  });
}
// Knee flexion with a sign: positive = bent, negative = past straight (hyperextension). The unsigned joint angle can't
// tell 5° bent from 5° past straight. Facing +x, bending swings the shin back, which makes thigh × shin positive.
const signedKneeFlex = (j, dir) => { const tx = j.kn.x - j.hip.x, ty = j.kn.y - j.hip.y, sx = j.an.x - j.kn.x, sy = j.an.y - j.kn.y; return (Math.sign(dir * (tx * sy - ty * sx)) || 1) * (180 - angle(j.hip, j.kn, j.an)); };

/** Count repetitions of a signal crossing low→high thresholds (hysteresis), e.g. sit-to-stands. */
function countCycles(sig, lowT, highT) {
  let state = 'high', n = 0;
  for (const v of sig) { if (!Number.isFinite(v)) continue; if (state === 'high' && v < lowT) state = 'low'; else if (state === 'low' && v > highT) { state = 'high'; n++; } }
  return n;
}

/**
 * Peak of each repetition in an angle signal: runs of frames above 60% of the way from low to high.
 * Used to see whether the 3 tries agree. Runs shorter than 3 frames are jitter, not a rep.
 */
export function repPeaks(sig) {
  const f = sig.filter(Number.isFinite);
  if (f.length < 6) return [];
  const lo = p05(f), hi = p95(f);
  if (hi - lo < 5) return [hi];
  const thr = lo + 0.6 * (hi - lo), peaks = [];
  // A tracking drop of up to 5 frames inside a try is bridged, so one try isn't split into two.
  let run = [], gap = 0;
  for (const v of [...sig, -Infinity]) {
    if (Number.isNaN(v) && run.length && gap < 5) { gap++; continue; }
    if (Number.isFinite(v) && v > thr) { run.push(v); gap = 0; }
    else { if (run.length >= 3) peaks.push(p95(run)); run = []; gap = 0; }
  }
  return peaks;
}

// The limb segment that must lie across the camera's view for each side-on test (MediaPipe ids, left side;
// the right side is +1). If it points towards or away from the camera, the 2D angle is foreshortened.
const PLANE_SEG = { kneeFlexion: [23, 25], kneeExtension: [23, 25], ankleDorsiflexion: [25, 27], shoulderFlexion: [11, 13], trunkFlexion: [23, 11], trunkExtension: [23, 11], hipFlexion: [23, 25], hipExtension: [23, 25] };
const OUT_OF_PLANE_MAX = 30;

/**
 * Median angle (degrees) by which the tested segment points out of the camera's view, from MediaPipe's 3D
 * world landmarks (frames[i].px.world). null when the recording has no 3D landmarks.
 */
export function outOfPlane(id, frames, side = null) {
  const seg = PLANE_SEG[id];
  if (!seg) return null;
  const vals = [];
  for (const f of frames) {
    const w = f.px.world; if (!w) continue;
    const off = (side || bestSide(f.px).side) === 'left' ? 0 : 1, a = w[seg[0] + off], b = w[seg[1] + off];
    if (!a || !b) continue;
    vals.push(Math.atan2(Math.abs(b.z - a.z), Math.hypot(b.x - a.x, b.y - a.y)) * 180 / Math.PI);
  }
  return vals.length >= 10 ? Math.round(med(vals)) : null;
}

export const ROM_TESTS = {
  // Phone-on-limb only (sensorOnly): a single camera can't see these rotations, so js/limb.js measures them.
  shoulderER: { name: 'Shoulder turn out (external rotation)', view: 'side', unit: '°', secs: 0, norm: 'about 90°; compare sides', higher: true, sensorOnly: true, bothSides: false,
    how: 'Lie on your back, arm out to the side at shoulder height, elbow bent to a right angle so the forearm points at the ceiling. Turn the forearm back towards the floor behind your head as far as is comfortable.', measure: () => ({ value: NaN }) },
  shoulderIR: { name: 'Shoulder turn in (internal rotation)', view: 'side', unit: '°', secs: 0, norm: 'about 70°; compare sides', higher: true, sensorOnly: true, bothSides: false,
    how: 'Lie on your back, arm out to the side at shoulder height, elbow bent to a right angle so the forearm points at the ceiling. Turn the forearm forward towards the floor by your hip as far as is comfortable, keeping the shoulder blade down.', measure: () => ({ value: NaN }) },
  wristFlexion: { name: 'Wrist bend down (flexion)', view: 'side', unit: '°', secs: 0, norm: 'about 80°; compare sides', higher: true, sensorOnly: true, bothSides: false,
    how: 'Rest the forearm on a table, palm down, hand over the edge. Bend the wrist down as far as is comfortable.', measure: () => ({ value: NaN }) },
  wristExtension: { name: 'Wrist bend up (extension)', view: 'side', unit: '°', secs: 0, norm: 'about 70°; compare sides', higher: true, sensorOnly: true, bothSides: false,
    how: 'Rest the forearm on a table, palm down, hand over the edge. Bend the wrist up as far as is comfortable.', measure: () => ({ value: NaN }) },
  shoulderFlexion: {
    name: 'Shoulder forward raise', joints: [11, 13, 23], view: 'side', unit: '°', secs: 12, norm: '160–180°', higher: true,
    how: 'Stand side-on, the arm to test nearest the camera. Raise your straight arm forward and up as high as you can, 3 times, slowly.',
    measure: (frames, { side }) => { const v = frames.map(f => { const b = pick(f, side); return ok6(b.hip, b.sh, b.el) ? angle(b.hip, b.sh, b.el) : NaN; }); return { value: p95(v), side: sideName(side), trials: repPeaks(v) }; }, // side-on: only the near arm is visible
  },
  shoulderAbduction: {
    name: 'Shoulder side raise', joints: [11, 12, 13, 14], view: 'front', viewOf: armsFrontView, unit: '°', secs: 12, norm: '160–180°', higher: true, bothSides: true,
    how: 'Face the camera from 2–3 metres, so your hands stay in view when they are above your head. Your hips don\'t need to be in view. Raise both straight arms out to the side and up as high as you can, 3 times, slowly.',
    measure: frames => ({
      L: p95(frames.map(f => vis(f.px, [11, 12, 13]) ? angle(trunkRef(f.px, f.px[11], f.px[12], f.px[23]), f.px[11], f.px[13]) : NaN)),
      R: p95(frames.map(f => vis(f.px, [11, 12, 14]) ? angle(trunkRef(f.px, f.px[12], f.px[11], f.px[24]), f.px[12], f.px[14]) : NaN)),
    }),
  },
  trunkFlexion: {
    name: 'Forward bend', joints: [11, 23], view: 'side', midline: true, unit: '°', secs: 12, norm: 'compare with your own baseline (the number includes bending at the hips)', higher: true,
    how: 'Stand side-on, knees straight. Slowly bend forward as far as is comfortable, reaching towards your toes, then come back up. 3 times.',
    measure: (frames, { side }) => {
      // Signed trunk angle, 0 upright to 180 head-down, so a deep bend past horizontal keeps counting (an unsigned
      // angle from vertical folds back at 90°). Forward = the way the trunk leans most during the recording.
      const tr = frames.map(f => { const b = pick(f, side); return ok6(b.sh, b.hip) ? b : null; });
      const dir = Math.sign(med(tr.filter(b => b && fromVertical(b.hip, b.sh) > 20).map(b => b.sh.x - b.hip.x))) || 1;
      const v = tr.map(b => (b ? Math.atan2(dir * (b.sh.x - b.hip.x), b.hip.y - b.sh.y) * 180 / Math.PI : NaN));
      return { value: Math.max(0, p95(v)), trials: repPeaks(v) };
    },
  },
  trunkExtension: {
    name: 'Backward bend', joints: [11, 23], view: 'side', midline: true, unit: '°', secs: 12, norm: 'about 20–30°', higher: true,
    how: 'Stand side-on, 2–3 metres from the camera, hands on your lower back. Your head, shoulders and hips need to be in view. Slowly lean backwards as far as is comfortable, then return. 3 times.',
    measure: (frames, { side }) => {
      // Facing from the near foot when seen, else from the head (facingAny). Backward = the shoulder behind the hip.
      const dir = facingAny(frames, side);
      if (dir == null) return { value: NaN, issue: 'The camera couldn\'t tell which way you were facing. Keep your head and feet in view, side-on, and try again.' };
      return { value: p95(frames.map(f => { const b = pick(f, side); if (!ok6(b.sh, b.hip)) return NaN; return Math.sign(dir * (b.sh.x - b.hip.x)) < 0 ? fromVertical(b.hip, b.sh) : 0; })) };
    },
  },
  kneeFlexion: {
    name: 'Knee bend', joints: [23, 25, 27], view: 'side', unit: '°', secs: 12, norm: '135°+ (full bend)', higher: true,
    how: 'Lie or sit side-on, the knee to test nearest the camera. Slide your heel towards your bottom as far as you can, 3 times.',
    measure: (frames, { side }) => { const [s, L] = legFrames(frames, undefined, side); const v = L.map(j => (j ? 180 - angle(j.hip, j.kn, j.an) : NaN)); return { value: p95(v), side: sideName(s), trials: repPeaks(v) }; },
  },
  kneeExtension: {
    name: 'Knee straightening', joints: [23, 25, 27, 29, 31], view: 'side', unit: '° short of straight', secs: 10, norm: '0° (fully straight)', higher: false,
    how: 'Sit or lie side-on, the knee to test nearest the camera. Straighten the knee as fully as you can and hold for 3 seconds, twice.',
    measure: (frames, { side }) => {
      // Signed, so a knee that goes past straight reads 0 (straight), not "5° short of straight".
      // Which way is "bent": taken from the frames bent more than 15° (knees don't go that far past straight), so a
      // seated foot pointing up can't flip it. Only when the whole recording stays near straight does the foot decide.
      const [s, L] = legFrames(frames, undefined, side);
      const raw = L.map(j => (j ? signedKneeFlex(j, 1) : NaN)), bent = raw.filter(x => Math.abs(x) > 15);
      const dir = bent.length >= 5 ? Math.sign(med(bent)) || 1 : facing(frames, s);
      const v = raw.map(x => x * dir);
      return { value: Math.max(0, p05(v)), side: sideName(s), pastStraight: p05(v) < -2 ? Math.round(-p05(v)) : 0 };
    },
  },
  ankleDorsiflexion: {
    name: 'Knee-to-wall ankle bend', joints: [25, 27], view: 'side', unit: '° shin angle', secs: 12, norm: 'about 35°+; compare sides', higher: true,
    how: 'Side-on, facing a wall, test foot in front. Keeping your heel down, push your knee forward towards the wall as far as you can, 3 times.',
    measure: (frames, { side }) => {
      // The front leg's shin angle from vertical at its most forward point (weight-bearing lunge test).
      const [s, L] = legFrames(frames, ['kn', 'an'], side);
      const v = L.map(j => (j ? fromVertical(j.an, j.kn) : NaN));
      return { value: p95(v), side: sideName(s), trials: repPeaks(v) };
    },
  },
  // Hip tests for the pelvis and hip (QK phone test, 2026-12-10: the SI joint had no camera test). They measure how far
  // the thigh moves against the trunk line, side-on. They don't test the SI joint itself: tilting the pelvis or leaning
  // adds to the number, which is why the instructions ask for a tall trunk and the result is compared between sides.
  hipFlexion: {
    name: 'Hip forward lift (standing knee raise)', joints: [11, 23, 25], view: 'side', unit: '°', secs: 12, norm: 'about 90° or more standing; compare sides', higher: true, chooseSide: true,
    measures: 'How far your thigh lifts forward against your trunk. Tilting the pelvis adds to it. It doesn\'t test the SI joint itself.',
    how: 'Stand side-on, the leg to test nearest the camera, a hand on a wall or chair for balance. Stand tall and lift that knee up in front as high as is comfortable, 3 times, slowly.',
    measure: (frames, { side }) => { const v = hipSigned(frames, side).map(x => (Number.isFinite(x) ? -x : NaN)); return { value: Math.max(0, p95(v)), side: sideName(side), trials: repPeaks(v) }; },
  },
  hipExtension: {
    name: 'Hip backward reach (standing leg swing back)', joints: [11, 23, 25], view: 'side', unit: '°', secs: 12, norm: 'about 10–20°; compare sides', higher: true, chooseSide: true,
    measures: 'How far your thigh reaches back behind your trunk. Arching the lower back adds to it. It doesn\'t test the SI joint itself.',
    how: 'Stand side-on, the leg to test nearest the camera, both hands on a wall or chair. Keep your trunk upright and the knee straight, and take that leg back as far as is comfortable, 3 times, slowly.',
    measure: (frames, { side }) => {
      const v = hipSigned(frames, side);
      if (!v.some(Number.isFinite)) return { value: NaN, issue: 'The camera couldn\'t tell which way you were facing. Keep your head and feet in view, side-on, and try again.' };
      return { value: Math.max(0, p95(v)), side: sideName(side), trials: repPeaks(v) };
    },
  },
  chairStand30: {
    name: '30-second sit-to-stand', joints: [23, 25, 27], view: 'side', midline: true, unit: 'reps', secs: 30, norm: 'compare with age norms and your baseline', higher: true,
    how: 'Side-on, arms crossed on your chest, sitting on a firm chair. Stand fully up and sit back down as many times as you can in 30 seconds.',
    measure: (frames, { side }) => ({ value: countCycles(frames.map(f => { const b = pick(f, side); return ok6(b.hip, b.kn, b.an) ? angle(b.hip, b.kn, b.an) : NaN; }), 115, 155) }),
  },
  calfRaiseEndurance: {
    name: 'Single-leg calf raise endurance', joints: [27, 29, 31], view: 'side', unit: 'reps', secs: 60, norm: '25+ reps is a common return-to-running mark', higher: true, chooseSide: true,
    how: 'Side-on, on one leg, fingertips on a wall for balance. Rise as high as you can and lower fully, one per 2 seconds, until you can\'t keep the height.',
    measure: (frames, { side }) => {
      // Heel height relative to the toes, normalised by foot length; count full rises. One side for the whole recording.
      const lift = frames.map(f => { const b = pick(f, side); if (!ok6(b.he, b.ft)) return NaN; const foot = dist(b.he, b.ft) || 1; return (b.ft.y - b.he.y) / foot; });
      const lo = p05(lift), hi = p95(lift), span = hi - lo;
      return { value: span > 0.15 ? countCycles(lift.map(v => -v), -(lo + span * 0.75), -(lo + span * 0.25)) : 0 };
    },
  },
  // Hip turn-in (internal rotation), seated, facing the camera (QK brief 2026-12-10: weak links had no hip-rotation
  // test). Sitting tall on a box, knees bent to a right angle, the foot swings OUT while the knee stays still, which turns
  // the hip in. The shin's angle from vertical is the turn. Facing the camera the shin swings across the picture, so it
  // stays in the camera's plane. Norms vary widely (about 30–45° seated); a side much lower than the other is the useful
  // part. Synthetic check (tools/eval-motion.mjs): about 1–3° from the true angle on clean geometry. [J]
  hipInternalRotation: {
    name: 'Hip turn-in (seated)', joints: [23, 24, 25, 26, 27, 28], view: 'front', unit: '°', secs: 15, norm: 'about 30–45°; compare sides', higher: true, bothSides: true,
    measures: 'How far your shin swings out while the knee stays still, which turns the hip in. Leaning or lifting the bottom adds to it.',
    how: 'Sit tall on a box or bench facing the camera, knees bent to a right angle and together. Keep the knee still and let one foot swing out to the side as far as is comfortable, 3 times, then the other foot.',
    measure: frames => {
      // Signed shin angle from vertical, + = ankle further from the middle of the body than the knee (foot out).
      const leg = (h, k, a) => frames.map(f => {
        const p = f.px; if (!vis(p, [23, 24, k, a])) return NaN;
        const out = Math.sign(p[h].x - (p[23].x + p[24].x) / 2) || 1;
        return Math.atan2((p[a].x - p[k].x) * out, p[a].y - p[k].y) * 180 / Math.PI;
      });
      return { L: Math.max(0, p95(leg(23, 25, 27))), R: Math.max(0, p95(leg(24, 26, 28))) };
    },
  },
  // Upper-back turn with the lower back locked: kneeling, sat back on the heels, chest low, one hand behind the head,
  // the elbow turns up to the ceiling. The camera sits on the floor in front of the head, looking along the spine, so
  // the turn shows as the shoulder line tilting in the picture. Norms are rough (about 45°+); compare sides. Synthetic
  // check: a few degrees from the true angle with the camera straight along the spine. [J]
  thoracicRotation: {
    name: 'Upper-back turn (kneeling)', joints: [11, 12, 13, 14], view: 'front', viewOf: () => 'front', unit: '°', secs: 15, norm: 'about 45° or more; compare sides', higher: true, bothSides: true,
    measures: 'How far your upper back turns when the lower back is locked by sitting back on your heels. Lifting the hips off the heels adds to it.',
    how: 'Put the phone on the floor in front of you, about 2 metres away, facing you. Kneel, sit back on your heels and lean forward onto one forearm. Put the other hand behind your head and turn that elbow up to the ceiling as far as is comfortable, 3 times. Then the other side.',
    measure: frames => {
      // Shoulder line tilt in the picture, + = the left shoulder higher (turned to the left). Left and right separately.
      const tilt = frames.map(f => { const p = f.px; if (!vis(p, [11, 12])) return NaN; return Math.atan2(p[12].y - p[11].y, Math.abs(p[11].x - p[12].x) || 1e-6) * 180 / Math.PI; });
      return { L: Math.max(0, p95(tilt)), R: Math.max(0, p95(tilt.map(v => -v))) };
    },
  },
  hop: {
    name: 'Single-leg hop for distance', joints: [23, 25, 27, 29, 31], view: 'side', unit: 'cm', secs: 15, norm: '90%+ of the other leg to return to sport', higher: true, chooseSide: true, needsScale: true,
    how: 'Side-on, 3–4 m from the camera with space in front. Hop as far as you can on the leg you chose and stick the landing for 2 seconds. 2 hops, then record the other leg separately.',
    measure: (frames, { mPerPx, side }) => {
      if (!mPerPx) return { value: NaN, issue: 'Add your height in Profile so hop distance can be measured.' };
      // Only the hopping leg, which faces the camera: the far leg's landmarks are hidden guesses side-on.
      const L = SIDE[side] || SIDE.left;
      const footY = f => Math.max(f.px[L.an].y, f.px[L.he].y, f.px[L.ft].y);
      const ground = med(frames.slice(0, 15).map(footY));
      const shin = med(frames.slice(0, 15).map(f => Math.abs(f.px[L.an].y - f.px[L.kn].y))) || 50;
      const air = frames.map(f => ground - footY(f) > shin * 0.08);
      const ankleX = f => f.px[L.an].x;
      const hops = [];
      for (let i = 1; i < frames.length; i++) if (air[i] && !air[i - 1]) {
        let j = i; while (j < frames.length && air[j]) j++;
        if (j < frames.length && j - i >= 2) hops.push(Math.abs(ankleX(frames[Math.min(j + 2, frames.length - 1)]) - ankleX(frames[Math.max(0, i - 1)])) * mPerPx * 100);
        i = j;
      }
      return { value: hops.length ? Math.max(...hops) : NaN, trials: hops.map(h => Math.round(h)) };
    },
  },
  landingFPPA: {
    name: 'Drop-landing knee control', joints: [23, 24, 25, 26, 27, 28], view: 'front', unit: '° knee drift', secs: 15, norm: 'under about 10°; compare sides', higher: false, bothSides: true,
    how: 'Face the camera, standing on a 30 cm box. Drop off, land on both feet and jump straight up. 3 times. Watch whether your knees cave in on landing.',
    measure: async frames => {
      const { fppa } = await import('./kneetest.js');
      // Landing = the 0.25 s after the hips are lowest following a drop; take the worst (95th percentile) drift.
      const hipY = frames.map(f => (f.px[23].y + f.px[24].y) / 2), deep = [];
      for (let i = 3; i < frames.length - 3; i++) if (hipY[i] >= Math.max(...hipY.slice(i - 3, i + 4)) && hipY[i] > med(hipY) + 10) deep.push(i);
      const win = deep.flatMap(i => frames.slice(Math.max(0, i - 4), i + 4));
      const use = win.length ? win : frames;
      return { L: p95(use.map(f => fppa(f.px, 'L'))), R: p95(use.map(f => fppa(f.px, 'R'))) };
    },
  },
};

// Which joints the recording-quality check needs for a test (js/measure.js assessQuality). Each test lists the
// joints its measurement uses, written for the left side. Side-on, the far side is hidden behind the body and the pose
// model gives it low confidence, so only the side facing the camera is asked for: before 2026-12-06 the check wanted
// both sides of the body and rejected clear side-on recordings ("wear fitted clothing", QK's phone, forward bend 4/4).
const MIRROR = i => (i >= 11 && i % 2 === 1 ? i + 1 : i);
/** The side the camera saw best over the whole recording, for a side-on test: 'left' | 'right'. */
export function seenSide(id, frames = []) {
  const js = ROM_TESTS[id]?.joints || [11, 23, 25, 27];
  const sum = side => frames.reduce((s, f) => s + js.reduce((a, i) => a + (f.px[side === 'left' ? i : MIRROR(i)]?.v || 0), 0), 0);
  return sum('left') >= sum('right') ? 'left' : 'right';
}
/** stated: the side the person said they are testing ('L' | 'R'), which wins over the side seen, except for midline tests. */
export function qualityJoints(id, frames = [], stated = null) {
  const t = ROM_TESTS[id], js = t?.joints || [11, 12, 23, 24, 25, 26, 27, 28];
  if (t?.view !== 'side') return js;
  const side = stated && !t.midline ? (stated === 'R' ? 'right' : 'left') : seenSide(id, frames);
  return side === 'left' ? js : js.map(MIRROR);
}

/**
 * Run a test. Returns { ok, value | L,R, unit, lsi?, issues[] }.
 * LSI (limb symmetry index) = tested side ÷ other side × 100, when the other side has a result.
 */
export async function runRomTest(id, frames, { mPerPx = null, side: stated = null } = {}) {
  const t = ROM_TESTS[id];
  if (!t) throw new Error('Unknown test ' + id);
  const issues = [];
  if (!frames.length) return { ok: false, issues: ['No picture came from the camera. Check that camera access is allowed, then try again.'] }; // a blocked camera used to read "too short" (30 Dec 2026)
  if (frames.length < 20) return { ok: false, issues: ['The recording was too short. Follow the instructions for the full time.'] };
  const fps = measuredFps(frames.map(f => f.t));
  // Side-on tests: if the limb pointed towards the camera, the angle is foreshortened and can't be trusted.
  // Side-on: one side for the whole recording. When the person named the side they are testing, the camera must be
  // seeing that side; otherwise the other leg would be measured and saved under the wrong side.
  let side = null;
  if (t.view === 'side') {
    const seen = seenSide(id, frames), want = stated && !t.midline ? (stated === 'R' ? 'right' : 'left') : null;
    if (want && want !== seen) return { ok: false, wrongSide: true, issues: [`The camera saw your ${seen} side. Turn so your ${want} side is nearest the camera and try again.`] };
    side = want || seen;
  }
  const oop = t.view === 'side' ? outOfPlane(id, frames, side) : null;
  if (oop != null && oop > OUT_OF_PLANE_MAX) return { ok: false, outOfPlane: oop, issues: [`The limb was turned about ${oop}° towards the camera, so the angle can't be measured. Turn fully side-on and try again.`] };
  const r = await t.measure(frames, { mPerPx, side });
  if (r.issue) issues.push(r.issue);
  // The 3 tries should agree. A big spread means the movement wasn't repeated the same way, or the camera lost the limb.
  const tr = (r.trials || []).filter(Number.isFinite);
  const spread = tr.length >= 2 && t.unit.startsWith('°') ? Math.round(Math.max(...tr) - Math.min(...tr)) : null;
  if (spread != null && spread > 10) issues.push(`Your tries differed by about ${spread}°, so this result is less certain.`);
  const vals = t.bothSides ? [r.L, r.R] : [r.value];
  if (!vals.some(Number.isFinite)) return { ok: false, issues: issues.length ? issues : ['No clear movement was measured. Check the camera view in the instructions and try again.'] };
  const round = v => (Number.isFinite(v) ? Math.round(v * 10) / 10 : null);
  // How much to trust this recording (14 Dec 2026 5/5 work (measurement)): joints seen, frame rate, length, jitter,
  // plus tries that disagree or a limb turned part-way to the camera. Fair or poor = practice feedback only.
  const quality = poseQuality(frames, { joints: qualityJoints(id, frames, stated), kind: 'angle', extra: [
    spread != null && spread > 10 ? { level: 'fair', why: `your tries differed by about ${spread}°` } : null,
    oop != null && oop > 20 ? { level: 'fair', why: `the limb turned about ${oop}° towards the camera` } : null] });
  return { ok: true, test: id, unit: t.unit, fps: Math.round(fps), value: round(r.value), side: r.side, L: round(r.L), R: round(r.R), trials: r.trials, spread, outOfPlane: oop, method: 'camera', issues, quality };
}

/** Limb symmetry index (%). For "lower is better" measures (e.g. knee drift) the ratio is inverted. */
export function lsi(tested, other, higherIsBetter = true) {
  if (!Number.isFinite(tested) || !Number.isFinite(other) || other === 0 || tested === 0) return null;
  return Math.round((higherIsBetter ? tested / other : other / tested) * 100);
}
