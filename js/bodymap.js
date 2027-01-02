// "Map my body": a one-minute guided calibration that measures THIS person, so every camera
// exercise is judged against their own body instead of one textbook number for everyone.
//
// Steps (QK talks the lifter through them; each is detected from the movement itself, not the clock):
//   side-on   1 stand still        → limb proportions, how straight knees/hips/elbows go, posture line
//             2 rise onto the toes → calf-raise height
//             3 3 slow squats      → comfortable depth, ankle bend (shin angle), heel rise, lean
//             4 reach overhead     → shoulder flexion range
//             5 2 slow hinges      → hip-hinge range (hamstring length)
//   facing    6 stand still        → natural knee width
//             7 arms out and up    → shoulder abduction range
//             8 2 slow squats      → knee tracking at depth
// Proportions: a longer thigh for the torso moves the hips back in a squat, so keeping the body balanced over the feet
// takes more forward lean. That is a balance model [J]; the studies are mixed (checked on PubMed 15 Dec 2026):
// Fry et al. 2003 (doi:10.1519/1533-4287(2003)017<0629:eokpoh>2.0.co;2) show restricting knee travel adds trunk lean;
// Demers et al. 2018 (doi:10.70252/BWZE8275) link a long thigh-to-shin ratio to larger knee and ankle angles and suggest
// a wider stance; Fuglsang et al. 2017 (doi:10.1519/JSC.0000000000001872, n = 11) found NO significant link between
// segment ratios and trunk lean, while ankle mobility was linked. So the squat limit also takes the person's own lean
// at depth from the scan (which carries their ankles), never the ratio alone.
// Mobility: ankle dorsiflexion limits squat depth and adds trunk lean (Kim et al. 2015; Macrum et al.
// 2012). Normal-range references for the explanations: AAOS / Norkin & White.
import { angle, fromVertical, dist, bestSide, viewOf } from './angles.js';

const med = a => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const pct = (a, q) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.max(0, Math.round(q * (s.length - 1))))]; };
const r2 = x => (x == null ? null : Math.round(x * 100) / 100);
const rd = x => (x == null ? null : Math.round(x));
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

// Readings no body can give (1 Jan 2027). A tracker that is losing the person can draw them upside down, shoulders below hips, with the legs
// still standing: seen in saved joint points of one person alone. Such a reading counts as not measured. It is never moved to a likelier number.
export const REAL = Object.freeze({
  hingeMin: 30,        // [J] trunk to thigh, degrees, knees nearly straight and back flat. No published limit found. For the physio to check.
  foldDeg: 60, foldMs: 200, // [J] a slow hinge never folds or opens this far this fast; the tracker's jumps do
  seenMs: 500,         // [J] a bend counts only if standing was seen this shortly before it
  leanOnly: 120,       // [J] shallower than this is a lean, not the hinge that was asked for, once another bend has been thrown out
  kneeMin: 11,         // 180 - (157 + 2 x 6): mean and SD of the deepest squats, Hemmerich et al. 2006, doi:10.1002/jor.20114 (n = 30); using 2 SD as the limit is [J]
});
/** The hinge this person showed, or null: also for a number saved before these checks. */
export const hingeOf = b => (b?.hingeMin >= REAL.hingeMin ? b.hingeMin : null);

// Each step's name in plain words, for "measured" / "not measured this time" (a map stopped part-way keeps what it
// measured: QK, 2026-12-10, "body mapping stopped midway and never completed").
export const BM_PARTS = { stand: 'proportions and posture', toes: 'calf raise', squat: 'squat depth and ankles', reach: 'overhead reach', hinge: 'hamstrings (hinge)', front: 'knee tracking and arms out (facing the camera)' };
/** Which parts a result measured, and which it didn't. */
export function bmParts(b) {
  const has = { stand: b?.femurTorso != null, toes: b?.calfLift != null, squat: b?.kneeMin != null, reach: b?.shoulderFlex != null, hinge: hingeOf(b) != null, front: b?.kneeRatioStand != null || b?.shoulderAbd != null };
  const keys = Object.keys(BM_PARTS);
  return { done: keys.filter(k => has[k]), missing: keys.filter(k => !has[k]) };
}
/**
 * A new map that is ok but missed some optional steps keeps those measurements from the person's previous complete
 * map (marked in kept[]), so a map cut short never wipes what was measured before.
 */
export function mergeBodyMap(b, prev) {
  if (!b?.ok || !prev?.ok) return b;
  const out = { ...b }, kept = []; prev = { ...prev, hingeMin: hingeOf(prev) };
  const groups = { toes: ['calfLift'], reach: ['shoulderFlex'], hinge: ['hingeMin'], front: ['kneeRatioStand', 'kneeRatioBottom', 'shoulderAbd'] };
  for (const [part, keys] of Object.entries(groups)) if (keys.every(k => out[k] == null) && keys.some(k => prev[k] != null)) { keys.forEach(k => { if (prev[k] != null) out[k] = prev[k]; }); kept.push(part); }
  if (kept.length) out.kept = kept;
  return out;
}

// ---------------------------------------------------------------------------------------------
// Tape measurements (optional, 15 Dec 2026, QK: "map out their length and each and everything"). A tape is more exact
// than the camera, so when given it sets the proportions; the camera's own ratios are kept beside it (b.camera).
// Landmarks are the same joint centres the camera uses. Ranges only catch typos (adult, cm) [J].
export const TAPE = Object.freeze({
  thigh: { min: 30, max: 70, label: 'Thigh', how: 'Bony point on the side of your hip (where your leg turns) to the side of your knee joint' },
  shin: { min: 25, max: 60, label: 'Shin', how: 'Side of your knee joint to the bony point on the outside of your ankle' },
  torso: { min: 35, max: 75, label: 'Torso', how: 'Bony point on the side of your hip up to the top of your shoulder' },
  upperArm: { min: 20, max: 45, label: 'Upper arm', how: 'Top of your shoulder to the point of your elbow' },
  forearm: { min: 18, max: 40, label: 'Forearm', how: 'Point of your elbow to the bony bump on the little-finger side of your wrist' },
});
const TAPE_KEYS = ['femurTorso', 'tibiaFemur', 'armTorso'];
/** Checks typed tape values (cm). Thigh and torso are needed; the rest are optional. */
export function checkTape(t) {
  const values = {}, issues = [];
  for (const [k, f] of Object.entries(TAPE)) {
    const v = t?.[k] === '' || t?.[k] == null ? null : Number(t[k]);
    if (v == null) continue;
    if (!Number.isFinite(v) || v < f.min || v > f.max) issues.push(`${f.label}: ${f.min}–${f.max} cm`);
    else values[k] = Math.round(v * 10) / 10;
  }
  if (!issues.length && (values.thigh == null || values.torso == null)) issues.push('Thigh and torso are needed');
  if (!issues.length && (values.upperArm == null) !== (values.forearm == null)) issues.push('Give both arm lengths, or neither');
  return { ok: !issues.length, values, issues };
}
/** The camera's own ratios from a map that may already carry tape values. */
export const cameraBody = b => (b?.camera ? { ...b, ...b.camera, camera: undefined, ratioSource: undefined, tape: undefined } : b);
/**
 * The map with the tape's proportions in place of the camera's (the camera's kept in b.camera). Returns the map
 * unchanged when the tape values don't pass checkTape. Only ratios change; every range of motion stays as measured.
 */
export function withTape(b, tape) {
  if (!b?.ok) return b;
  const base = cameraBody(b), c = checkTape(tape);
  if (!c.ok) return base;
  const v = c.values, out = { ...base, camera: Object.fromEntries(TAPE_KEYS.map(k => [k, base[k] ?? null])), ratioSource: 'tape', tape: v };
  out.femurTorso = r2(v.thigh / v.torso);
  if (v.shin != null) out.tibiaFemur = r2(v.shin / v.thigh);
  if (v.upperArm != null) out.armTorso = r2((v.upperArm + v.forearm) / v.torso);
  return out;
}
/** Where tape and camera disagree by more than 15% [J]: one of them is probably off (a re-measure or a re-scan helps). */
export function tapeVsCamera(b) {
  if (b?.ratioSource !== 'tape' || !b.camera) return [];
  const name = { femurTorso: 'thigh : torso', tibiaFemur: 'shin : thigh', armTorso: 'arm : torso' };
  return TAPE_KEYS.filter(k => b[k] != null && b.camera[k] != null && Math.abs(b[k] / b.camera[k] - 1) > 0.15)
    .map(k => `${name[k]}: tape ${b[k]}, camera ${b.camera[k]}`);
}

/** @param frames [{t, px}] covering the whole calibration (side then front) */
export function analyseBodyMap(frames) {
  const side = [], front = [];
  for (const f of frames) {
    const p = f.px; if (!p) continue;
    const s = bestSide(p); if (s.conf < 0.55) continue;
    (viewOf(p) === 'side' ? side : front).push({ ...f, s });
  }
  const out = { at: Date.now(), ok: false, issues: [], v: 2 };
  if (side.length < 30) { out.issues.push('I couldn\'t see you side-on for long enough. Stand side-on, whole body in view.'); return out; }

  const heelOf = s => (s.he && s.ft && s.he.v > 0.4 && s.ft.v > 0.4 ? (s.ft.y - s.he.y) / (dist(s.he, s.ft) || 1) : null);
  const F = side.map(f => {
    const s = f.s;
    return { f, s, knee: angle(s.hip, s.kn, s.an), hip: angle(s.sh, s.hip, s.kn), elbow: angle(s.sh, s.el, s.wr), flex: angle(s.hip, s.sh, s.el), heel: heelOf(s) };
  });

  // 1. Standing still: knees and hips straight, arms by the sides.
  const stand = F.filter(x => x.knee > 165 && x.hip > 160 && x.flex < 35);
  if (stand.length < 8) { out.issues.push('Stand still and tall for a few seconds at the start, arms by your sides.'); return out; }
  out.partial = true; // from here on, whatever was measured is kept even if a later step is missing
  const L = k => med(stand.map(x => k(x.s)));
  const torso = L(s => dist(s.sh, s.hip)), femur = L(s => dist(s.hip, s.kn)), tibia = L(s => dist(s.kn, s.an));
  const upperArm = L(s => dist(s.sh, s.el)), forearm = L(s => dist(s.el, s.wr));
  out.femurTorso = r2(femur / torso); out.tibiaFemur = r2(tibia / femur); out.armTorso = r2((upperArm + forearm) / torso);
  out.kneeStraight = rd(med(stand.map(x => x.knee)));
  out.hipStraight = rd(med(stand.map(x => x.hip)));
  out.elbowStraight = rd(pct(stand.map(x => x.elbow), 0.75));
  out.line = rd(med(stand.map(x => angle(x.s.sh, x.s.hip, x.s.an))));
  const heelStand = med(stand.map(x => x.heel).filter(v => v != null));

  // 2. Rising onto the toes (knees straight).
  if (heelStand != null) {
    const toes = F.filter(x => x.knee > 160 && x.heel != null).map(x => x.heel - heelStand);
    const top = pct(toes, 0.97);
    if (top > 0.15) out.calfLift = r2(top);
  }

  // 3. Squats: each rep's deepest frame (knee below 140° between standing phases).
  const bottoms = []; let cur = null;
  // On the feet, the knees are above the ankles and the shoulders above the hips. A picture that says otherwise is the tracker's, not the body's.
  const real = x => x.knee >= REAL.kneeMin && x.s.kn.y < x.s.an.y && x.s.sh.y < x.s.hip.y;
  F.forEach(x => {
    if (x.knee < 140 && !real(x)) return;
    if (x.knee < 140) { if (!cur || x.knee < cur.knee) cur = x; }
    else if (x.knee > 155 && cur) { bottoms.push(cur); cur = null; }
  });
  if (cur) bottoms.push(cur);
  if (bottoms.length < 2) {
    out.issues.push('Do three slow squats side-on, as deep as is comfortable.');
    // Still read the overhead reach if it was done (the steps run in order, so usually it wasn't).
    const over0 = F.filter(x => x.knee > 160 && x.hip > 150 && x.flex > 110);
    if (over0.length >= 5) out.shoulderFlex = rd(pct(over0.map(x => x.flex), 0.9));
    return out;
  }
  out.reps = bottoms.length;
  out.kneeMin = rd(med(bottoms.map(b => b.knee)));
  out.leanAtDepth = rd(med(bottoms.map(b => fromVertical(b.s.hip, b.s.sh))));
  out.shinAtDepth = rd(med(bottoms.map(b => fromVertical(b.s.an, b.s.kn))));
  const hb = bottoms.map(b => b.heel).filter(v => v != null);
  out.heelRise = heelStand != null && hb.length ? r2(Math.max(0, med(hb) - heelStand)) : null;

  // 4. Overhead reach (knees straight): shoulder flexion, measured between trunk and upper arm.
  const over = F.filter(x => x.knee > 160 && x.hip > 150 && x.flex > 110);
  if (over.length >= 5) out.shoulderFlex = rd(pct(over.map(x => x.flex), 0.9));

  // 5. Hinge (knees soft, not a squat): smallest trunk-to-thigh angle. Frames that belong to a squat (a run of bent-knee
  // frames that reaches squat depth, knee < 140) are left out: when the hinge step was skipped, the way down into each
  // squat (knee 145–165, hip < 150) was read as a hinge and reported as tight hamstrings (audit 2026-12-06).
  const inSquat = new Set(); let run = [];
  const closeRun = () => { if (run.some(x => x.knee < 140)) run.forEach(x => inSquat.add(x)); run = []; };
  F.forEach(x => { if (x.knee < 165) run.push(x); else closeRun(); }); closeRun();
  // One bend = every picture from leaving standing until standing again. One impossible picture spoils its bend, not the others.
  const bends = []; let bend = null, tall = null;
  F.forEach((x, i) => {
    const up = x.hip >= 150;
    if (!up && !bend) bends.push(bend = { all: [], ok: !!tall && x.f.t - tall.f.t <= REAL.seenMs });
    if (bend) for (let j = i - 1; j >= 0 && x.f.t - F[j].f.t <= REAL.foldMs; j--) if (Math.abs(x.hip - F[j].hip) > REAL.foldDeg) bend.ok = false; // on the way down and on the way up
    if (up) { tall = x; bend = null; return; }
    bend.all.push(x); if (x.hip < REAL.hingeMin) bend.ok = false;
  });
  const hinge = bends.filter(q => q.ok).flatMap(q => q.all).filter(x => !inSquat.has(x) && x.knee > 145);
  const fold = hinge.length >= 5 ? rd(pct(hinge.map(x => x.hip), 0.05)) : null;
  if (fold != null && (fold <= REAL.leanOnly || bends.every(q => q.ok))) out.hingeMin = fold;

  // 6–8. Facing the camera: knee width standing / at the bottom, and arms out to the side.
  if (front.length >= 20) {
    const ratio = f => dist(f.px[25], f.px[26]) / (dist(f.px[27], f.px[28]) || 1);
    const hipY = f => (f.px[23].y + f.px[24].y) / 2;
    const ys = front.map(hipY), top = Math.min(...ys), low = Math.max(...ys), span = low - top;
    const st = front.filter(f => hipY(f) < top + span * 0.15), deep = front.filter(f => hipY(f) > low - span * 0.15);
    if (span > 20 && st.length >= 5 && deep.length >= 3) { out.kneeRatioStand = r2(med(st.map(ratio))); out.kneeRatioBottom = r2(med(deep.map(ratio))); }
    const abd = front.map(f => Math.max(angle(f.px[23], f.px[11], f.px[13]), angle(f.px[24], f.px[12], f.px[14])));
    const a = pct(abd, 0.95); if (a > 100) out.shoulderAbd = rd(a);
  }
  out.ok = true; delete out.partial;
  return out;
}

// ---------------------------------------------------------------------------------------------
// Personal limits per movement pattern. Each one only moves where the body explains it, and never
// asks for more range than the person showed they have. Keys are read by the rules in exercises.js
// (via lim()), plus downT / upT, which set where a rep counts.

// Shin tilt from vertical at the bottom of a squat below which ankles count as tight. Was 28°, which flagged all 10
// healthy lab squatters (AddBiomechanics, worse side 22.9°, P10–P90 16.1–26.2°). 17° signed off by QK, 11 Dec 2026.
// docs/norms-addbiomechanics-2026-12-11.md.
export const TIGHT_SHIN_DEG = 17;
export const anthroLeanLimit = femurTorso => // [J] balance model, see the evidence note at the top
  Math.min(60, Math.max(38, 45 + (femurTorso - 0.85) * 60));

// Lockout: "straight" is judged against how straight THEIR joint goes, standing relaxed.
const lockFrom = (straight, def, margin = 8) => (straight == null ? def : Math.min(def, straight - margin));

/** @returns personal limits for one pattern, or null if the body map doesn't change anything */
export function personalFor(pattern, b) {
  if (!b?.ok) return null;
  const P = { personal: true };
  const elbowLock = d => lockFrom(b.elbowStraight, d, 10), elbowTop = d => lockFrom(b.elbowStraight, d, 15);
  const kneeLock = d => lockFrom(b.kneeStraight, d, 8), kneeTop = d => lockFrom(b.kneeStraight, d, 12);
  const hipLock = d => lockFrom(b.hipStraight, d, 8), hipTop = d => lockFrom(b.hipStraight, d, 10);
  // Pressing depth: shorter arms (relative to the torso) reach the chest/floor with the elbow less bent.
  const pressDepth = b.armTorso ? Math.round(clamp(100 + (1.15 - b.armTorso) * 80, 90, 115)) : 100;
  const line = def => (b.line == null ? def : Math.min(def, b.line - 12));

  switch (pattern) {
    case 'squat':
      P.sqDepth = Math.max(105, b.kneeMin + 10);
      P.downT = Math.max(115, b.kneeMin + 20); // rep counting follows their range too
      // Reps count at about 90° (js/squatdepth.js). Someone whose deepest comfortable squat stops above that is held to
      // their own range instead (never more range than they showed): a little past their deepest.
      if (b.kneeMin > 85) P.depthLine = Math.round(b.kneeMin + 5);
      P.upT = kneeTop(160); P.lockKnee = kneeLock(165);
      P.sqLean = Math.round(Math.min(62, Math.max(anthroLeanLimit(b.femurTorso), b.leanAtDepth + 6)));
      P.femurTorso = b.femurTorso;
      P.sqValgus = b.kneeRatioStand ? Math.min(0.8, r2(b.kneeRatioStand * 0.85)) : 0.8;
      P.tightAnkles = (b.shinAtDepth != null && b.shinAtDepth < TIGHT_SHIN_DEG) || (b.heelRise != null && b.heelRise > 0.2);
      break;
    case 'lunge':
      P.luLean = Math.round(clamp(25 + (b.femurTorso - 0.85) * 40, 20, 35));
      P.luDepth = Math.max(105, b.kneeMin + 5); P.downT = Math.max(115, P.luDepth + 10); P.upT = kneeTop(155);
      break;
    case 'rdl':
      if (hingeOf(b) != null) { P.hingeDepth = b.hingeMin + 20; P.downT = Math.max(120, b.hingeMin + 30); }
      P.upT = hipTop(165); P.lockHip = hipLock(168);
      break;
    // Cleans and snatches: full extension judged against how far their hips actually open (the start line stays the
    // lift's own: floor, hang or blocks).
    case 'olyPull': P.upT = hipTop(165); break;
    case 'hipThrust': P.upT = hipTop(155); P.lockHip = hipLock(165); break;
    case 'bench': P.pressDepth = pressDepth; P.downT = Math.max(105, pressDepth + 5); P.upT = elbowTop(150); P.lockElbow = elbowLock(155); break;
    case 'pushUp': P.pressDepth = pressDepth; P.downT = Math.max(105, pressDepth + 5); P.upT = elbowTop(150); P.line = line(160); break;
    case 'press': P.upT = elbowTop(155); P.lockElbow = elbowLock(160); break;
    case 'dip': P.upT = elbowTop(150); P.lockElbow = elbowLock(155); break;
    case 'triExt': P.upT = elbowTop(155); P.lockElbow = elbowLock(160); break;
    case 'vPull': P.upT = elbowTop(150); P.lockElbow = elbowLock(155); break;
    case 'row': P.upT = elbowTop(145); P.reachElbow = lockFrom(b.elbowStraight, 150, 15); break;
    case 'curl': P.upT = elbowTop(145); P.reachElbow = lockFrom(b.elbowStraight, 150, 15); break;
    case 'raise': {
      const range = Math.min(b.shoulderAbd ?? 180, b.shoulderFlex ?? 180);
      P.raiseLow = range < 100 ? range - 15 : 75;
      break;
    }
    case 'rehabRaise': // [J] the measured ranges; exercises.js rehabRaiseLine takes the range less a margin when lower than the line
      if (Number.isFinite(b.shoulderFlex)) P.rehabFlexRange = b.shoulderFlex;
      if (Number.isFinite(b.shoulderAbd)) P.rehabAbdRange = b.shoulderAbd;
      break;
    case 'calf': if (b.calfLift) P.calfLift = r2(Math.min(0.35, b.calfLift * 0.8)); break;
    case 'legRaise': if (hingeOf(b) != null) P.legRaise = Math.max(115, b.hingeMin + 10); break;
    case 'kneeExt': P.upT = kneeTop(160); P.lockKnee = kneeLock(165); break;
    case 'kneeFlex': P.upT = lockFrom(b.kneeStraight, 150, 20); P.reachKnee = lockFrom(b.kneeStraight, 150, 20); break;
    case 'plank': P.line = line(162); break;
    default: return null; // fly, crunch: nothing in the body map changes what's correct
  }
  return P;
}

/** Back-compat: squat thresholds. */
export const personalThresholds = b => personalFor('squat', b);

// What the body map changed for a pattern, in plain words (shown on the setup sheet). A line appears
// only when this person's limit differs from what a typical body would get. Lean and shin at depth are the
// AddBiomechanics lab medians (59° and 23°, signed off by QK, 11 Dec 2026; docs/norms-addbiomechanics-2026-12-11.md).
const TYPICAL = { ok: true, femurTorso: 0.85, armTorso: 1.15, kneeStraight: 180, hipStraight: 180, elbowStraight: 180, line: 180, calfLift: 0.5,
  kneeMin: 70, leanAtDepth: 59, shinAtDepth: 23, heelRise: 0, hingeMin: 60, shoulderFlex: 175, shoulderAbd: 175, kneeRatioStand: 1 };
export function fitLines(pattern, b) {
  const P = personalFor(pattern, b), D = personalFor(pattern, TYPICAL); if (!P) return [];
  const ch = k => P[k] != null && P[k] !== D[k], out = [];
  if (ch('sqLean')) out.push(`Forward lean allowed: ${P.sqLean}° (typical ${D.sqLean}°), from your proportions`);
  if (ch('sqDepth')) out.push(`Depth judged against your range: knees to ${P.sqDepth}°`);
  if (ch('sqValgus')) out.push(`Knee caving judged from your natural knee position (${Math.round(P.sqValgus * 100)}% of foot width)`);
  if (ch('luLean')) out.push(`Torso lean allowed: ${P.luLean}° (typical ${D.luLean}°), from your proportions`);
  if (ch('luDepth')) out.push(`Depth judged against your range: knee to ${P.luDepth}°`);
  if (ch('hingeDepth')) out.push(`Hinge depth set by your hamstrings: fold to ${P.hingeDepth}° (typical ${D.hingeDepth}°)`);
  if (ch('lockElbow')) out.push(`Lockout matched to your elbows (they straighten to ${b.elbowStraight}°)`);
  if (ch('reachElbow')) out.push(`Full stretch matched to your elbows (they straighten to ${b.elbowStraight}°)`);
  if (ch('lockKnee') || ch('reachKnee')) out.push(`Lockout matched to your knees (they straighten to ${b.kneeStraight}°)`);
  if (ch('lockHip')) out.push(`Hip lockout matched to your standing posture (${b.hipStraight}°)`);
  if (ch('pressDepth')) out.push(`Depth matched to your arm length: elbows to ${P.pressDepth}° (typical ${D.pressDepth}°)`);
  if (ch('raiseLow')) out.push(`Raise height matched to your shoulder range (${Math.min(b.shoulderAbd ?? 180, b.shoulderFlex ?? 180)}°)`);
  if (ch('calfLift')) out.push('Calf-raise height matched to how high you rose on your toes');
  if (ch('legRaise')) out.push(`Leg height matched to your hamstrings (${P.legRaise}°)`);
  if (ch('line')) out.push(`Body line matched to your natural posture (${b.line}°)`);
  if (['press', 'vPull', 'triExt'].includes(pattern) && b.shoulderFlex != null && b.shoulderFlex < 160) out.push(`Your overhead reach is ${b.shoulderFlex}°, so keep your ribs down rather than arching to get your arms by your ears`);
  return out;
}

/** Plain-language findings for the "Your body" card. */
export function explainBodyMap(b) {
  if (!b?.ok) return [];
  const sq = personalFor('squat', b), out = [];
  const ft = b.femurTorso;
  out.push(ft >= 0.95
    ? { title: 'Long thighs for your torso', detail: `Your thigh-to-torso ratio is ${ft} (about 0.85 is typical). To stay balanced over your feet you have to lean forward more in squats and lunges, so that's normal for you. QK allows you up to ${sq.sqLean}° of lean in a squat, more than the 45° starting point for typical proportions. A slightly wider stance often lets long-legged lifters sit deeper and more upright (Demers et al. 2018).` }
    : ft <= 0.78
      ? { title: 'Short thighs for your torso', detail: `Your thigh-to-torso ratio is ${ft}. You can squat quite upright, so QK expects your chest to stay tall (up to ${sq.sqLean}° of lean).` }
      : { title: 'Typical proportions', detail: `Your thigh-to-torso ratio is ${ft}. QK allows up to ${sq.sqLean}° of forward lean at the bottom of your squat.` });
  out.push({ title: 'How your proportions were measured', detail: b.ratioSource === 'tape'
    ? `From your tape measurements${tapeVsCamera(b).length ? `. The camera read some of them differently (${tapeVsCamera(b).join('; ')}), so a re-measure may help` : ', and the camera agreed'}.`
    : 'From the camera, standing side-on. A tape measure is more exact: add your measurements to sharpen them.' });
  if (b.armTorso) out.push(b.armTorso >= 1.25
    ? { title: 'Long arms', detail: `Your arms are long for your torso (${b.armTorso}). Presses and push-ups travel further for you, so QK asks for a deeper elbow bend (${personalFor('bench', b).pressDepth}°).` }
    : b.armTorso <= 1.05
      ? { title: 'Short arms', detail: `Your arms are short for your torso (${b.armTorso}). The bar reaches your chest sooner, so QK accepts a smaller elbow bend on presses and push-ups (${personalFor('bench', b).pressDepth}°).` }
      : { title: 'Arm length', detail: `Your arm-to-torso ratio is ${b.armTorso}. QK uses the standard pressing depth for you.` });
  out.push(sq.sqDepth > 105
    ? { title: 'Your squat depth', detail: `Your deepest comfortable squat bends your knees to ${b.kneeMin}°. QK judges your depth against your own range (${sq.sqDepth}° or deeper), not a textbook number. The mobility work below will let you go deeper over time.` }
    : { title: 'Your squat depth', detail: `You squat deep comfortably (knees to ${b.kneeMin}°). QK asks for at least ${sq.sqDepth}° on every rep.` });
  if (sq.tightAnkles) out.push({ title: 'Tight ankles', detail: `Your shins only tilt forward to ${b.shinAtDepth}° at the bottom${b.heelRise > 0.2 ? ' and your heels lift' : ''}, which means your ankles don't bend much. That pushes your chest forward and your heels up in squats and lunges. Try small plates under your heels or a slightly wider stance, and stretch your calves daily (knee-to-wall drill, 3 × 30 s each side).`, fix: true });
  else if (b.shinAtDepth != null) out.push({ title: 'Ankles move well', detail: `Your shins tilt forward to ${b.shinAtDepth}° with your heels down. That's good ankle mobility for squatting.` });
  // Trunk-to-thigh angle in a soft-knee hinge. A straight-leg raise under 80° (trunk-thigh > 100°
  // with straight legs) marks reduced hamstring length (NSCA PTQ 7.1); soft knees add ~15°, so > 85° here.
  if (hingeOf(b) != null) out.push(b.hingeMin > 85
    ? { title: 'Tight hamstrings', detail: `In a hinge your trunk only folds to ${b.hingeMin}° from your thighs, which points to short hamstrings. The app sets your Romanian deadlift depth to your range (folding to ${b.hingeMin + 20}° or deeper) and won't ask you to go lower than your back can stay flat. Hamstring stretches and slow RDLs will raise it.`, fix: true }
    : { title: 'Hamstrings', detail: `You hinge to ${b.hingeMin}° with soft knees: good hamstring length. QK expects you to fold to ${b.hingeMin + 20}° or deeper on Romanian deadlifts.` });
  if (b.shoulderFlex != null) out.push(b.shoulderFlex < 160
    ? { title: 'Limited overhead reach', detail: `Your arms reach ${b.shoulderFlex}° overhead (about 170–180° is typical). In overhead presses and pull-downs your lower back may arch to make up for it. Keep your ribs down, press slightly in front of your head, and work on lat and chest stretches.`, fix: true }
    : { title: 'Shoulders reach overhead well', detail: `Your arms reach ${b.shoulderFlex}° overhead, enough for presses and pull-ups without arching.` });
  if (b.elbowStraight != null && b.elbowStraight < 170) out.push({ title: 'Your elbows don\'t fully straighten', detail: `Your elbows straighten to about ${b.elbowStraight}°. That's common, often from bone shape. QK judges lockouts against that, so you're never told to straighten past what your joints allow.` });
  if (b.kneeRatioStand != null) {
    const caved = b.kneeRatioBottom != null && b.kneeRatioBottom < sq.sqValgus;
    out.push(caved
      ? { title: 'Knees drift in at the bottom', detail: `Your knees came in to ${Math.round(b.kneeRatioBottom * 100)}% of your foot width at the bottom, even with no weight. The app will watch this closely in squats and lunges. Strengthen the outside of your hips (banded side steps, 3 × 15) and think "spread the floor".`, fix: true }
      : { title: 'Knees track well', detail: `Your knees stay in line with your feet as you squat. The app will call it out if that changes under load.` });
  }
  return out;
}
