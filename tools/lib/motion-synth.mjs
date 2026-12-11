// Synthetic pose sequences with known answers, for tools/eval-motion.mjs and tests/motion-eval.test.mjs.
//
// A 3D stick body (segment lengths from Winter's anthropometric ratios, scaled by height and limb proportions) is moved
// through each exercise by joint angles, then "filmed": a pinhole camera at a chosen angle (front 0°, 45°, side 90°),
// distance and height turns it into the 33 BlazePose landmarks the app reads (pixels, visibility, px.world), or into an
// ARKit body frame ({ t, j, p, tr }) for js/arlive.js toLandmarks. Faults are changes to the joint angles at mild,
// moderate and severe levels; every rep carries its label (counted or not, which fault, how much).
//
// What this is NOT: real people. The pose model's own errors are imitated only crudely (Gaussian jitter, bursts of low
// visibility, the far side of the body seen less clearly, world depth much noisier than x/y). Numbers from it show how
// the app's rules behave on clean geometry plus noise; they say nothing about accuracy on real footage.
//
// Conventions (body frame): metres, y up, the person faces +x, their LEFT is +z. Floor at y = 0.

const D2R = Math.PI / 180;
export const sin = d => Math.sin(d * D2R), cos = d => Math.cos(d * D2R);

/* ---------- random numbers (seeded, so every run is the same) ---------- */
export function rng(seed = 1) {
  let a = seed >>> 0;
  const next = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const gauss = () => { let u = 0, v = 0; while (!u) u = next(); while (!v) v = next(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  return { next, gauss, pick: arr => arr[Math.floor(next() * arr.length)], range: (lo, hi) => lo + (hi - lo) * next() };
}

/* ---------- bodies ---------- */
// femur / torso / arm scale the segment against the height-based default (tall-and-long-femur, short-and-long-torso…).
export const BODIES = {
  average: { H: 1.75, femur: 1, torso: 1, arm: 1 },
  tall: { H: 1.92, femur: 1.06, torso: 0.97, arm: 1.02 },
  short: { H: 1.56, femur: 0.95, torso: 1.04, arm: 0.98 },
};
export function dims(b = BODIES.average) {
  const H = b.H;
  return {
    H, ankleH: 0.039 * H, footFwd: 0.11 * H, heelBack: 0.04 * H, shank: 0.246 * H, thigh: 0.245 * H * b.femur,
    hipHalf: 0.055 * H, lumbar: 0.12 * H * b.torso, thoracic: 0.168 * H * b.torso, shHalf: 0.11 * H,
    upperArm: 0.186 * H * b.arm, forearm: 0.146 * H * b.arm, hand: 0.05 * H, neck: 0.1 * H, face: 0.06 * H,
  };
}

/* ---------- vector helpers ---------- */
const V = (x = 0, y = 0, z = 0) => ({ x, y, z });
const add = (...vs) => vs.reduce((a, b) => V(a.x + b.x, a.y + b.y, a.z + b.z), V());
const mul = (a, k) => V(a.x * k, a.y * k, a.z * k);
const sub = (a, b) => V(a.x - b.x, a.y - b.y, a.z - b.z);
const len = a => Math.hypot(a.x, a.y, a.z);
const norm = a => { const l = len(a) || 1; return mul(a, 1 / l); };
const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a, b) => V(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);
/** Rotate v about the unit axis k by deg (Rodrigues). */
function rot(v, k, deg) { const c = cos(deg), s = sin(deg); return add(mul(v, c), mul(cross(k, v), s), mul(k, dot(k, v) * (1 - c))); }

/** Two-link solve (hip → knee → ankle, shoulder → elbow → wrist): the middle joint, bent towards `hint`. */
export function ik(a, c, l1, l2, hint) {
  const ac = sub(c, a), d = Math.min(l1 + l2 - 1e-6, Math.max(Math.abs(l1 - l2) + 1e-6, len(ac))), u = norm(ac);
  const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - along * along));
  const p = norm(sub(hint, mul(u, dot(hint, u))));
  return add(a, mul(u, along), mul(p, h));
}

/* ---------- the skeleton from a few angles ---------- */
/**
 * Trunk, head and arms on top of a pelvis.
 * T: { hipC, lean (deg from vertical, + forward), flex (spine flexion, deg: rounding), ext (lumbar extension, deg:
 *      arching), side (side bend, deg, + towards the left), turn (thoracic rotation, deg, + = left shoulder forward),
 *      neck (deg, + = head tipped back), protract (m, shoulders forward), world arms? }
 * arms: { L: { el, az, fel, faz, frame }, R: … } upper arm and forearm directions: el = elevation from straight down,
 *       az = 0 forward, 90 out to the side; frame 'trunk' (default) or 'world'.
 */
function upper(d, T, arms) {
  const hipC = T.hipC, flex = T.flex || 0, ext = T.ext || 0;
  // Lumbar segment and thoracic segment angles (sagittal, from vertical, + forward). Flexion rounds both, more at the
  // top; extension (arching) tips the upper trunk back over the pelvis.
  const a1 = T.lean + 0.35 * flex - 0.6 * ext, a2 = T.lean + flex - 1.0 * ext;
  const sideAx = V(1, 0, 0), up1 = rot(V(sin(a1), cos(a1), 0), sideAx, T.side || 0), up2 = rot(V(sin(a2), cos(a2), 0), sideAx, T.side || 0);
  const spine4 = add(hipC, mul(up1, d.lumbar)), shC0 = add(spine4, mul(up2, d.thoracic));
  const fwd = norm(V(cos(a2), -sin(a2), 0)), lat0 = norm(cross(fwd, up2)); // lat0 points to the person's left (+z)
  const lat = rot(lat0, up2, T.turn || 0), fwdT = rot(fwd, up2, T.turn || 0);
  const shC = add(shC0, mul(fwdT, T.protract || 0));
  const lSh = add(shC, mul(lat, d.shHalf)), rSh = add(shC, mul(lat, -d.shHalf));
  const neckUp = rot(up2, lat, T.neck || 0), neck1 = add(shC, mul(neckUp, 0.04 * d.H));
  const earC = add(shC, mul(neckUp, d.neck)), nose = add(earC, mul(rot(fwdT, lat, T.neck || 0), d.face));
  const lEar = add(earC, mul(lat, 0.04 * d.H)), rEar = add(earC, mul(lat, -0.04 * d.H));
  const J = { hipsC: hipC, spine4, neck1, lSh, rSh, nose, lEar, rEar };
  for (const s of ['L', 'R']) {
    const A = arms?.[s] || { el: 0, az: 0, fel: 0, faz: 0 }, sg = s === 'L' ? 1 : -1;
    const world = A.frame === 'world', u = world ? V(0, 1, 0) : up2, f = world ? V(1, 0, 0) : fwdT, l = world ? V(0, 0, 1) : lat;
    const dir = (el, az) => norm(add(mul(u, -cos(el)), mul(add(mul(f, cos(az)), mul(l, sg * sin(az))), sin(el))));
    const sh = s === 'L' ? lSh : rSh;
    let el, wr;
    if (A.wrist) { wr = A.wrist; el = ik(sh, wr, d.upperArm, d.forearm, A.hint || V(-1, 0, 0)); } // a hand held at a point (bar, floor)
    else { el = add(sh, mul(dir(A.el, A.az), d.upperArm)); wr = add(el, mul(dir(A.fel ?? A.el, A.faz ?? A.az), d.forearm)); }
    const hand = add(wr, mul(norm(sub(wr, el)), d.hand));
    J[s === 'L' ? 'lEl' : 'rEl'] = el; J[s === 'L' ? 'lWr' : 'rWr'] = wr; J[s === 'L' ? 'lHand' : 'rHand'] = hand;
  }
  return J;
}

/** A planted foot: ankle, heel and toe. toeOut deg, heelLift deg (the foot pivots about the toe). */
function foot(d, x, z, toeOut = 0, heelLift = 0, sideSign = 1) {
  const dir = V(cos(toeOut), 0, sideSign * sin(toeOut)), toe = add(V(x, 0, z), mul(dir, d.footFwd));
  const back = norm(sub(V(x, 0, z), toe)), L = d.footFwd + d.heelBack;
  const heel = add(toe, mul(back, L * cos(heelLift)), V(0, L * sin(heelLift), 0));
  const an = add(toe, mul(back, d.footFwd * cos(heelLift)), V(0, d.footFwd * sin(heelLift) + d.ankleH, 0));
  return { an, he: heel, toe };
}

/** A leg from a planted ankle: shank and thigh angles (deg from vertical; shank + = knee forward, thigh + = hip back). */
function legUp(d, an, shank, thigh, medial = 0, sideSign = 1, kneeOut = 0) {
  const kn = add(an, V(d.shank * sin(shank), d.shank * cos(shank), -sideSign * medial + sideSign * kneeOut));
  const hip = add(kn, V(-d.thigh * sin(thigh), d.thigh * cos(thigh), 0));
  return { kn, hip };
}

/* ---------- exercise kinematics: pose(d, fault, d, opts) for depth d in 0..1 ---------- */
// sev: fault size; f.kind names the fault, f.sev its size (numbers in FAULTS below). phase: 'down' | 'up' (with u = how
// far up the rising part is, 0..1) so faults that only happen on the way up can be shaped.
const ease = x => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);

/**
 * Knee cave (valgus) size for this frame, in metres towards the midline at the knee. f.kind:
 *   'valgus'   grows with depth and holds on the way up (the original shape);
 *   'valgusUp' small at the bottom, largest early in the drive up (where cave usually shows), gone at the top.
 * f.one: only the LEFT knee caves (one-sided cave is common).
 */
function caveOf(f, d, ph) {
  if (f.kind === 'valgus') return f.sev * d;
  if (f.kind !== 'valgusUp') return 0;
  if (ph.phase !== 'up') return 0.3 * f.sev * d;
  return f.sev * Math.max(0.3 * d, Math.sin(Math.PI * Math.min(1, ph.u * 1.5)));
}

/**
 * The person (o.who in makeSet): squat stance and how the knees travel. Defaults are the original single squatter.
 *   stance  half the distance between the ankles, share of height (0.1 = the original)
 *   toeOut  degrees each foot turns out (15)
 *   track   how far the knee follows the line of the toes: 1 = straight over the toes, 0.8 = a little inside the toe
 *           line, 1.2 = pushed a little further out (all good reps)
 *   push    extra knee travel out to the side, metres, at the bottom (a lifter who shoves the knees out; can be 0)
 */
const WHO = { stance: 0.1, toeOut: 15, track: 1, push: 0 };

function squat(D, d, f, ph) {
  const who = { ...WHO, ...(ph.who || {}) };
  const w = who.stance * D.H, toeOut = who.toeOut, k = ph.depth ?? 1, shank = 32 * d * k, thigh = 98 * d * k;
  const heel = f.kind === 'heels' ? f.sev * d : 0;
  const L = foot(D, 0, w, toeOut, heel, 1), R = foot(D, 0, -w, toeOut, heel, -1);
  // Good: knees track over the toes (out a little with the toe-out); valgus pulls them in towards the midline.
  const out = who.track * Math.sin(toeOut * D2R) * D.shank * sin(shank) + who.push * d * k, cave = caveOf(f, d * k, ph);
  const lk = legUp(D, L.an, shank, thigh, cave, 1, out), rk = legUp(D, R.an, shank, thigh, f.one ? 0 : cave, -1, out);
  const hipC = mul(add(lk.hip, rk.hip), 0.5);
  let lean = 40 * d * k + (f.kind === 'lean' ? f.sev * d : 0);
  if (f.kind === 'hipsFirst' && ph.phase === 'up') lean += f.sev * Math.sin(Math.PI * Math.min(1, ph.u * 1.25));
  const flex = f.kind === 'butt' ? f.sev * Math.max(0, d - 0.6) / 0.4 : 0;
  const lHip = add(hipC, V(0, 0, D.hipHalf)), rHip = add(hipC, V(0, 0, -D.hipHalf));
  // Arms: a bar on the back (hands by the shoulders).
  const arms = { L: { el: 35, az: 80, fel: 160, faz: 40 }, R: { el: 35, az: 80, fel: 160, faz: 40 } };
  return { ...upper(D, { hipC, lean, flex }, arms), lHip, rHip, lKn: lk.kn, rKn: rk.kn, lAn: L.an, rAn: R.an, lHe: L.he, rHe: R.he, lToe: L.toe, rToe: R.toe };
}

function rdl(D, d, f, ph) {
  const w = 0.075 * D.H, k = ph.depth ?? 1;
  const L = foot(D, 0, w, 5, 0, 1), R = foot(D, 0, -w, 5, 0, -1);
  const sq = f.kind === 'squatting' ? f.sev : 0;
  const shank = (7 + sq * 0.45) * d * k, thigh = (32 + sq * 0.55) * d * k;
  const lk = legUp(D, L.an, shank, thigh, 0, 1), rk = legUp(D, R.an, shank, thigh, 0, -1);
  const hipC = mul(add(lk.hip, rk.hip), 0.5);
  const flex = f.kind === 'round' ? f.sev * d : 0;
  // Rounding the back usually comes with less hinge at the hip for the same bar height.
  let lean = (68 - 0.55 * flex) * d * k - sq * 0.5 * d;
  const ext = f.kind === 'arch' ? f.sev * Math.max(0, 1 - d * 3) : 0; // leaning back over the hips at lockout
  const mid = add(mul(add(L.an, R.an), 0.5), V(0.03 * D.H, 0, 0));
  const off = f.kind === 'barAway' ? f.sev * d : 0;
  const T = { hipC, lean, flex, ext, protract: 0.02 * D.H * d };
  const tmp = upper(D, T, {});
  // Hands hold the bar over mid-foot (plus the fault's drift), hanging from the shoulders.
  const handAt = sh => { const x = mid.x + off; const dx = x - sh.x, a = D.upperArm + D.forearm; const dy = Math.sqrt(Math.max(0, a * a * 0.995 - dx * dx)); return V(x, sh.y - dy, sh.z); };
  const arms = { L: { wrist: handAt(tmp.lSh), hint: V(1, 0, 0.3) }, R: { wrist: handAt(tmp.rSh), hint: V(1, 0, -0.3) } };
  return { ...upper(D, T, arms), lHip: add(hipC, V(0, 0, D.hipHalf)), rHip: add(hipC, V(0, 0, -D.hipHalf)), lKn: lk.kn, rKn: rk.kn, lAn: L.an, rAn: R.an, lHe: L.he, rHe: R.he, lToe: L.toe, rToe: R.toe };
}

function lunge(D, d, f, ph) {
  // Reverse-lunge style split stance: the LEFT foot in front. Hips go straight down.
  // o.who for lunges: stance = half the side-to-side gap between the feet (share of height, 0.06 original), toeOut of
  // the front foot (0), track = how far the front knee follows the toe line (1 = over the toes).
  const who = { stance: 0.06, toeOut: 0, track: 1, push: 0, ...(ph.who || {}) };
  const legLen = D.shank + D.thigh, w = who.stance * D.H, stride = (f.kind === 'shortStride' ? 0.8 - f.sev : 0.8) * legLen, k = ph.depth ?? 1;
  const L = foot(D, stride / 2, w, who.toeOut, 0, 1);
  const backToe = V(-stride / 2 + D.footFwd, 0, -w);
  const drop = (0.42 * legLen) * d * k;
  // Top of the rep: split stance, hips midway between the feet, both legs nearly straight.
  const bx = -stride / 2 + D.footFwd * 0.3, hx = (L.an.x + bx) / 2, half = Math.max(L.an.x - hx, hx - bx);
  const hip0 = V(hx, D.ankleH + Math.sqrt(Math.max(0, legLen * legLen - half * half)) * 0.995, 0);
  const hipC = add(hip0, V(-0.06 * D.H * d, -drop, 0));
  const lHip = add(hipC, V(0, 0, D.hipHalf)), rHip = add(hipC, V(0, 0, -D.hipHalf));
  // The front knee bends along the line of the front foot (toe-out turns it out with the foot), then knee cave pulls it
  // towards the midline (−z for the left leg).
  let lKn = ik(lHip, L.an, D.thigh, D.shank, V(cos(who.toeOut * who.track), 0, sin(who.toeOut * who.track)));
  const cave = caveOf(f, d * k, ph), push = who.push * d * k;
  if (cave || push) lKn = add(lKn, V(0, 0, push - cave));
  // Back foot: on the toes, heel up; the back knee bends towards the floor.
  const rAn = V(bx, D.ankleH, -w), rHe = add(rAn, V(-0.03 * D.H, 0.01 * D.H, 0));
  const rKn = ik(rHip, rAn, D.thigh, D.shank, V(0.5, -1, 0));
  const lean = 6 * d * k + (f.kind === 'lean' ? f.sev * d : 0);
  const arms = { L: { el: 8, az: 0 }, R: { el: 8, az: 0 } };
  return { ...upper(D, { hipC, lean }, arms), lHip, rHip, lKn, rKn, lAn: L.an, rAn, lHe: L.he, rHe, lToe: L.toe, rToe: backToe };
}

function standingLegs(D, w = 0.08) {
  const L = foot(D, 0, w * D.H, 8, 0, 1), R = foot(D, 0, -w * D.H, 8, 0, -1);
  const lk = legUp(D, L.an, 0, 0, 0, 1), rk = legUp(D, R.an, 0, 0, 0, -1);
  const hipC = mul(add(lk.hip, rk.hip), 0.5);
  return { hipC, legs: { lHip: add(hipC, V(0, 0, D.hipHalf)), rHip: add(hipC, V(0, 0, -D.hipHalf)), lKn: lk.kn, rKn: rk.kn, lAn: L.an, rAn: R.an, lHe: L.he, rHe: R.he, lToe: L.toe, rToe: R.toe } };
}

function press(D, d, f, ph) {
  const { hipC, legs } = standingLegs(D, 0.09);
  // d = 0 at the top (arms overhead), 1 at the bottom (bar at the shoulders). Upper arms out to the side and a little
  // forward, forearms vertical.
  const k = ph.depth ?? 1, dd = d * k;
  // stack: forearms tilted out to the side (wrists outside the elbows) at the bottom.
  const arm = lag => { const x = Math.min(1, Math.max(0, dd + lag)); return { el: 172 - 100 * x, az: 72, fel: 178 - (f.kind === 'stack' ? f.sev * x : 0), faz: 72 }; };
  // uneven: one arm finishes lower than the other (never quite as high), the way a weaker side shows at lockout.
  const lag = f.kind === 'uneven' ? f.sev : 0;
  const side = f.kind === 'sideLean' ? f.sev * (1 - 0.5 * d) : 0;
  const ext = f.kind === 'arch' ? f.sev * (1 - d) : 0;
  return { ...upper(D, { hipC, lean: 0, side, ext }, { L: arm(lag), R: arm(0) }), ...legs };
}

function curl(D, d, f, ph) {
  const { hipC, legs } = standingLegs(D, 0.08), k = ph.depth ?? 1;
  // d = 0 arms straight down, 1 fully curled. Elbow interior = 180 − forearm elevation.
  const swing = f.kind === 'elbowSwing' ? f.sev * d : 0, sway = f.kind === 'bodySway' ? f.sev * Math.sin(Math.PI * d) : 0;
  const arm = { el: 4 + swing, az: 0, fel: 4 + swing + 142 * d * k, faz: 0 };
  return { ...upper(D, { hipC, lean: -sway }, { L: arm, R: arm }), ...legs };
}

function raise(D, d, f, ph) {
  const { hipC, legs } = standingLegs(D, 0.08), k = ph.depth ?? 1;
  const top = f.kind === 'tooHigh' ? 90 + f.sev : 90;
  const arm = { el: 8 + (top - 8) * d * k, az: 85, fel: 12 + (top - 12) * d * k, faz: 85 };
  const lean = f.kind === 'swing' ? f.sev * Math.sin(Math.PI * d) : 0;
  return { ...upper(D, { hipC, lean: -lean }, { L: arm, R: arm }), ...legs };
}

function row(D, d, f, ph) {
  const w = 0.08 * D.H, L = foot(D, 0, w, 5, 0, 1), R = foot(D, 0, -w, 5, 0, -1);
  const lk = legUp(D, L.an, 12, 35, 0, 1), rk = legUp(D, R.an, 12, 35, 0, -1), hipC = mul(add(lk.hip, rk.hip), 0.5);
  const heave = f.kind === 'heave' ? f.sev * d : 0, k = ph.depth ?? 1;
  const lean = 70 - heave;
  // Arms in the world frame: hanging straight down at the bottom (d = 0); elbows pulled up and back at the top.
  const arm = { el: 4 + 70 * d * k, az: 180, fel: 4 + 70 * d * k - 100 * d * k, faz: 180, frame: 'world' };
  return { ...upper(D, { hipC, lean }, { L: arm, R: arm }), lHip: add(hipC, V(0, 0, D.hipHalf)), rHip: add(hipC, V(0, 0, -D.hipHalf)), lKn: lk.kn, rKn: rk.kn, lAn: L.an, rAn: R.an, lHe: L.he, rHe: R.he, lToe: L.toe, rToe: R.toe };
}

function pushUp(D, d, f, ph) {
  // Prone plank on the toes, facing +x. Hands under the shoulders on the floor; the body lowers by bending the elbows.
  const k = ph.depth ?? 1, toes = V(0, 0, 0);
  const bodyLen = D.ankleH + D.shank + D.thigh + D.lumbar + D.thoracic;
  const armLen = D.upperArm + D.forearm, hShTop = armLen * 0.97, hShBot = 0.1 * D.H;
  const hSh = hShTop - (hShTop - hShBot) * d * k;
  const sag = f.kind === 'sag' ? f.sev : f.kind === 'pike' ? -f.sev : 0; // + hips drop (deg at the hip)
  const legL = D.ankleH + D.shank + D.thigh;
  // Body angle from the floor, solved so the shoulders sit at hSh whatever the hip bend (a pike lifts them).
  let ang = Math.asin(Math.min(0.9, hSh / bodyLen)) / D2R, dir, legDir, hipC, trunkDir, lean, tmp;
  for (let it = 0; it < 4; it++) {
    dir = V(cos(ang), sin(ang), 0); legDir = rot(dir, V(0, 0, 1), -sag / 2); hipC = add(toes, mul(legDir, legL));
    trunkDir = rot(dir, V(0, 0, 1), sag / 2); lean = 90 - Math.atan2(trunkDir.y, trunkDir.x) / D2R;
    tmp = upper(D, { hipC, lean }, {});
    ang += Math.asin(Math.max(-0.5, Math.min(0.5, (hSh - tmp.lSh.y) / bodyLen))) / D2R;
  }
  const an = add(toes, mul(dir, D.ankleH)), kn = add(toes, mul(legDir, D.ankleH + D.shank));
  const handX = tmp.lSh.x + (f.kind === 'handsFwd' ? f.sev * D.H : 0);
  const arms = { L: { wrist: V(handX, 0.03, tmp.lSh.z + 0.03 * D.H), hint: V(-0.4, 1, 0.5) }, R: { wrist: V(handX, 0.03, tmp.rSh.z - 0.03 * D.H), hint: V(-0.4, 1, -0.5) } };
  const J = upper(D, { hipC, lean, neck: f.kind === 'headDrop' ? -f.sev : 0 }, arms);
  const z = s => V(0, 0, s * D.hipHalf);
  return { ...J, lHip: add(hipC, z(1)), rHip: add(hipC, z(-1)), lKn: add(kn, z(1)), rKn: add(kn, z(-1)), lAn: add(an, z(1)), rAn: add(an, z(-1)),
    lHe: add(an, z(1), V(-0.03 * D.H, 0.04 * D.H, 0)), rHe: add(an, z(-1), V(-0.03 * D.H, 0.04 * D.H, 0)), lToe: add(toes, z(1)), rToe: add(toes, z(-1)) };
}

function hipThrust(D, d, f, ph) {
  // Upper back on a bench (shoulders fixed), feet on the floor; hips rise from low (d = 1) to bridge (d = 0).
  const benchH = 0.24 * D.H, sh = V(0, benchH, 0), k = ph.depth ?? 1;
  const trunkL = D.lumbar + D.thoracic, footK = f.kind === 'feetFar' ? 1 + f.sev : f.kind === 'feetClose' ? 1 - f.sev : 1;
  const an = V(trunkL + D.thigh * footK, D.ankleH, 0);
  const theta = -6 + 62 * d * k - (f.kind === 'arch' ? f.sev * (1 - d) : 0); // trunk angle below horizontal (+ = hips low)
  const trunk = D.lumbar + D.thoracic;
  const hipC = add(sh, V(trunk * cos(theta), -trunk * sin(theta), 0));
  const kn = ik(hipC, an, D.thigh, D.shank, V(0, 1, 0));
  // upper(): lean is the trunk from vertical, measured from the hip to the shoulder.
  const v = sub(sh, hipC), lean = Math.atan2(v.x, v.y) / D2R;
  const arms = { L: { el: 20, az: 10 }, R: { el: 20, az: 10 } };
  const J = upper(D, { hipC, lean }, arms), z = s => V(0, 0, s * D.hipHalf);
  return { ...J, lHip: add(hipC, z(1)), rHip: add(hipC, z(-1)), lKn: add(kn, z(1)), rKn: add(kn, z(-1)), lAn: add(an, z(1)), rAn: add(an, z(-1)),
    lHe: add(an, z(1), V(-0.03 * D.H, -D.ankleH + 0.01, 0)), rHe: add(an, z(-1), V(-0.03 * D.H, -D.ankleH + 0.01, 0)), lToe: add(an, z(1), V(D.footFwd, -D.ankleH + 0.01, 0)), rToe: add(an, z(-1), V(D.footFwd, -D.ankleH + 0.01, 0)) };
}

/* ---------- assessments (rehab and weak-link checks): pose(x) with x = the angle being tested, degrees ---------- */
/** Seated hip turn-in (internal rotation), facing the camera: sitting on a box, knees bent 90°, the test foot swings OUT. */
function hipIRPose(D, x, side = 'L', comp = 0) {
  const seatH = D.shank + D.ankleH, hipC = V(0, seatH, 0);
  const J = upper(D, { hipC, lean: -2, side: comp }, { L: { el: 15, az: 30, fel: 60, faz: 10 }, R: { el: 15, az: 30, fel: 60, faz: 10 } });
  const leg = (s, ang) => {
    const sg = s === 'L' ? 1 : -1, hip = add(hipC, V(0, 0, sg * D.hipHalf * 1.4)), kn = add(hip, V(D.thigh, -0.01, 0));
    // Internal rotation swings the shin out to the side (away from the midline), about the thigh's long axis.
    const an = add(kn, V(0, -D.shank * cos(ang), sg * D.shank * sin(ang)));
    return { hip, kn, an, he: add(an, V(-0.03 * D.H, -0.02, 0)), toe: add(an, V(D.footFwd * 0.9, -0.03, 0)) };
  };
  const l = leg('L', side === 'L' ? x : 0), r = leg('R', side === 'R' ? x : 0);
  return { ...J, lHip: l.hip, rHip: r.hip, lKn: l.kn, rKn: r.kn, lAn: l.an, rAn: r.an, lHe: l.he, rHe: r.he, lToe: l.toe, rToe: r.toe };
}
/** Kneeling, sat back on the heels, chest low (lumbar locked): the upper back turns to one side. Built facing +x with
 *  the spine horizontal; the camera looks down the spine from in front of the head (yaw 0, camera at floor height). */
function thoracicRotPose(D, x, side = 'L') {
  const hipC = V(0, 0.33 * D.H, 0);
  // side 'L': turning to the left, left shoulder up to the ceiling (with the chest facing the floor, + turn would take
  // the left shoulder down).
  const T = { hipC, lean: 78, turn: side === 'L' ? -x : x, neck: -10 };
  const J = upper(D, T, { L: { el: 90, az: 0, fel: 100, faz: 0 }, R: { el: 90, az: 0, fel: 100, faz: 0 } });
  const z = s => V(0, 0, s * D.hipHalf);
  const kn = V(0.05 * D.H, D.ankleH * 0.6, 0), an = V(-0.2 * D.H, D.ankleH * 0.6, 0);
  return { ...J, lHip: add(hipC, z(1)), rHip: add(hipC, z(-1)), lKn: add(kn, z(1)), rKn: add(kn, z(-1)), lAn: add(an, z(1)), rAn: add(an, z(-1)),
    lHe: add(an, z(1), V(0, 0.03 * D.H, 0)), rHe: add(an, z(-1), V(0, 0.03 * D.H, 0)), lToe: add(an, z(1), V(-D.footFwd, 0, 0)), rToe: add(an, z(-1), V(-D.footFwd, 0, 0)) };
}
/** Standing tests side-on: shoulder forward raise, standing knee raise (hip flexion), forward bend (trunk), knee-to-wall
 *  (ankle). x = the true joint angle as the app defines it. */
function standingTest(D, test, x) {
  const { hipC, legs } = standingLegs(D, 0.07);
  if (test === 'shoulderFlexion') return { ...upper(D, { hipC, lean: 0 }, { L: { el: x, az: 0 }, R: { el: 5, az: 0 } }), ...legs };
  if (test === 'trunkFlexion') return { ...upper(D, { hipC, lean: x }, { L: { el: x, az: 0, frame: 'trunk' }, R: { el: x, az: 0 } }), ...legs };
  if (test === 'hipFlexion') {
    // Thigh raised x° in front of the trunk, knee bent 90°.
    const hip = legs.lHip, kn = add(hip, V(D.thigh * sin(x), -D.thigh * cos(x), 0)), an = add(kn, V(0, -D.shank, 0));
    return { ...upper(D, { hipC, lean: 0 }, { L: { el: 30, az: 40 }, R: { el: 30, az: 40 } }), ...legs, lKn: kn, lAn: an, lHe: add(an, V(-0.03 * D.H, -0.02, 0)), lToe: add(an, V(D.footFwd, -0.02, 0)) };
  }
  if (test === 'ankleDorsiflexion') {
    // Lunge stance, front (left) foot flat, shin tilted x° forward over the toes.
    const L = foot(D, 0.25 * D.H, 0.07 * D.H, 0, 0, 1), kn = add(L.an, V(D.shank * sin(x), D.shank * cos(x), 0));
    const hip = add(kn, V(-D.thigh * sin(25), D.thigh * cos(25), 0)), hC = add(hip, V(0, 0, -D.hipHalf));
    const R = foot(D, -0.2 * D.H, -0.07 * D.H, 0, 30, -1), rHip = add(hC, V(0, 0, -D.hipHalf)), rKn = ik(rHip, R.an, D.thigh, D.shank, V(1, 0, 0));
    return { ...upper(D, { hipC: hC, lean: 10 }, { L: { el: 60, az: 0 }, R: { el: 60, az: 0 } }), lHip: hip, rHip, lKn: kn, rKn, lAn: L.an, rAn: R.an, lHe: L.he, rHe: R.he, lToe: L.toe, rToe: R.toe };
  }
  throw new Error('unknown test ' + test);
}
/** Lying on the back, the left heel slides towards the bottom: knee flexion x (0 = straight). Side-on. */
function kneeFlexPose(D, x) {
  const hipC = V(0, 0.1 * D.H, 0), z = s => V(0, 0, s * D.hipHalf);
  const J = upper(D, { hipC, lean: -90 }, { L: { el: 10, az: 0 }, R: { el: 10, az: 0 } });
  // Leg along +x on the floor; the thigh lifts as the knee bends (heel stays on the floor).
  const hip = add(hipC, z(1)), A = D.thigh, B = D.shank, c = Math.sqrt(A * A + B * B - 2 * A * B * cos(180 - x));
  const an = add(hip, V(c, -0.03 * D.H, 0)), kn = ik(hip, an, A, B, V(0, 1, 0));
  const rHip = add(hipC, z(-1)), rKn = add(rHip, V(A, 0, 0)), rAn = add(rKn, V(B, 0, 0));
  return { ...J, lHip: hip, rHip, lKn: kn, rKn, lAn: an, rAn, lHe: add(an, V(0.01, -0.03, 0)), rHe: add(rAn, V(0.01, -0.03, 0)), lToe: add(an, V(0.03, 0.12, 0)), rToe: add(rAn, V(0.03, 0.12, 0)) };
}

export const POSES = { squat, rdl, lunge, press, curl, raise, row, pushUp, hipThrust };

/* ---------- the camera ---------- */
// MediaPipe landmark slots filled from the body joints.
const SLOT = {
  0: 'nose', 1: 'nose', 2: 'nose', 3: 'nose', 4: 'nose', 5: 'nose', 6: 'nose', 7: 'lEar', 8: 'rEar', 9: 'nose', 10: 'nose',
  11: 'lSh', 12: 'rSh', 13: 'lEl', 14: 'rEl', 15: 'lWr', 16: 'rWr', 17: 'lHand', 18: 'rHand', 19: 'lHand', 20: 'rHand', 21: 'lHand', 22: 'rHand',
  23: 'lHip', 24: 'rHip', 25: 'lKn', 26: 'rKn', 27: 'lAn', 28: 'rAn', 29: 'lHe', 30: 'rHe', 31: 'lToe', 32: 'rToe',
};
const LEFT_SLOTS = new Set([1, 2, 3, 7, 9, 11, 13, 15, 17, 19, 21, 23, 25, 27, 29, 31]);
/**
 * A camera looking at the body. yaw: 0 = in front of the person (they face it), 90 = on their LEFT side, -90 = right side.
 * dist (m) from the pelvis, height (m), image w×h (portrait phone), vertical field of view, mirror (selfie camera).
 * aim: the point it looks at (default the pelvis at standing height).
 */
export function camera({ yaw = 0, dist = 3.5, height = 1.0, w = 720, h = 1280, fovV = 62, mirror = false, aim = null, pitch = null } = {}) {
  const f = (h / 2) / Math.tan(fovV / 2 * D2R);
  const target = aim || V(0, height, 0);
  const pos = V(dist * cos(yaw), height, dist * sin(yaw));
  const fwd = norm(sub(target, pos)), right0 = norm(cross(fwd, V(0, 1, 0))), up = cross(right0, fwd);
  void pitch;
  return {
    yaw, pos, fwd, right: right0, up, f, w, h, mirror,
    /** World point → { x, y (pixels, y down), depth (m) }. */
    project(p) {
      const r = sub(p, pos), zc = dot(r, fwd), xc = dot(r, right0), yc = dot(r, up);
      let x = w / 2 - f * xc / zc; const y = h / 2 - f * yc / zc;
      if (mirror) x = w - x;
      return { x, y, depth: zc };
    },
  };
}

/** How squarely a body side faces the camera: +1 straight at it, −1 turned away (the far side of the body). */
function sideFacing(J, cam, left) {
  const lat = norm(sub(J.lSh, J.rSh)), latH = norm(sub(J.lHip, J.rHip)), l = norm(add(lat, latH));
  const toCam = norm(sub(cam.pos, J.hipsC));
  return (left ? 1 : -1) * dot(l, toCam);
}

/**
 * One frame as the app's MediaPipe reader gives it: 33 { x, y, z, v } in pixels, plus px.world (metres, hips at the
 * origin, y down, smaller z = nearer the camera).
 * noise: { jitter (share of body height on screen), vis (extra visibility noise), worldZ (m, depth noise) }
 */
export function toMediaPipe(J, cam, R, noise = {}) {
  const proj = {}, out = new Array(33);
  const hipP = cam.project(J.hipsC), headP = cam.project(J.nose), footP = cam.project(J.lAn);
  const bodyPx = Math.max(60, Math.abs(footP.y - headP.y));
  const jit = (noise.jitter ?? 0.004) * bodyPx;
  const fL = sideFacing(J, cam, true), fR = sideFacing(J, cam, false);
  const visOf = left => {
    const f = left ? fL : fR; // far side of the body: the model still guesses it, with less confidence
    // Fully seen until the side turns well away (three-quarter view: ~0.8), about 0.45 when straight side-on.
    return Math.max(0.05, Math.min(0.99, 0.93 - 0.48 * Math.min(1, Math.max(0, (-f - 0.6) / 0.4)) + (noise.vis ?? 0.03) * R.gauss()));
  };
  const vL = visOf(true), vR = visOf(false);
  for (let i = 0; i < 33; i++) {
    const name = SLOT[i];
    const p = proj[name] ||= cam.project(J[name]);
    let side = LEFT_SLOTS.has(i) ? true : [0, 9, 10].includes(i) ? null : false;
    const v = side == null ? Math.max(vL, vR) : side ? vL : vR;
    out[i] = { x: p.x + jit * R.gauss(), y: p.y + jit * R.gauss(), z: (p.depth - hipP.depth) * cam.f / 3, v: Math.max(0.05, Math.min(0.99, v + 0.02 * R.gauss())) };
  }
  // The selfie camera shows a mirror image; MediaPipe still names joints by the image, so left and right swap.
  const px = cam.mirror ? out.map((_, i) => out[mirrorIdx(i)]) : out;
  const wz = noise.worldZ ?? 0.06;
  px.world = Array.from({ length: 33 }, (_, i) => {
    const j = J[SLOT[cam.mirror ? mirrorIdx(i) : i]], r = sub(j, J.hipsC);
    // camera-aligned axes: x right on screen, y down, z away from the camera
    const x = -dot(r, cam.right) * (cam.mirror ? -1 : 1), y = -dot(r, cam.up), z = dot(r, cam.fwd);
    return { x: x + 0.01 * R.gauss(), y: y + 0.01 * R.gauss(), z: z + wz * R.gauss(), visibility: px[i].v };
  });
  return px;
}
const mirrorIdx = i => (i >= 1 && i <= 32 && ![9, 10].includes(i) ? (i <= 6 ? (i <= 3 ? i + 3 : i - 3) : LEFT_SLOTS.has(i) ? i + 1 : i - 1) : i === 9 ? 10 : i === 10 ? 9 : i);

/** ARKit joint names (js/arlive.js JOINT_NAMES) from the body joints. */
const AR = { hips: 'hipsC', spine: 'spine4', neck: 'neck1', head: 'nose', lShoulder: 'lSh', rShoulder: 'rSh', lElbow: 'lEl', rElbow: 'rEl', lWrist: 'lWr', rWrist: 'rWr',
  lHip: 'lHip', rHip: 'rHip', lKnee: 'lKn', rKnee: 'rKn', lAnkle: 'lAn', rAnkle: 'rAn', lToe: 'lToe', rToe: 'rToe' };
/**
 * One ARKit body frame ({ t, j: camera space metres, x right y up z towards the viewer; p: normalised image points;
 * tr: tracked flags }), as ios/App/App/ARBodyLivePlugin.swift sends it. noise.ar3d: joint noise in metres.
 */
export function toArkit(J, cam, R, t, noise = {}) {
  const j = {}, p = {}, tr = {}, s = noise.ar3d ?? 0.012;
  for (const [name, key] of Object.entries(AR)) {
    const q = add(J[key], V(s * R.gauss(), s * R.gauss(), s * R.gauss()));
    const r = sub(q, cam.pos);
    j[name] = [-dot(r, cam.right), dot(r, cam.up), -dot(r, cam.fwd)];
    const pr = cam.project(q);
    p[name] = [pr.x / cam.w, pr.y / cam.h];
    tr[name] = true;
  }
  return { t, j, p, tr };
}

/* ---------- reps and sessions ---------- */
/**
 * A set as a timeline. reps: [{ fault: { kind, sev } | null, depth (share of a full rep, 1 = full), pauseBottom (s),
 * pauseTop (s) }]. Returns a function t(ms) → { d, phase, u, rep } and the rep windows.
 * startAtBottom: exercises that begin at the bottom of the movement (hip thrust: hips down).
 */
export function timeline(reps, { ecc = 1.4, con = 1.1, hold = 0.8, lead = 3.0, tail = 1.2, startAtBottom = false } = {}) {
  const seg = []; let t = lead;
  for (const [i, r] of reps.entries()) {
    const e = ecc * (r.slow || 1), c = con * (r.slow || 1), pb = r.pauseBottom ?? 0.15, pt = (r.pauseTop ?? 0) + hold;
    seg.push({ i, start: t, bottomAt: t + e, upAt: t + e + pb, end: t + e + pb + c, next: t + e + pb + c + pt, rep: r });
    t += e + pb + c + pt;
  }
  const total = t + tail;
  const at = ms => {
    const s = ms / 1000;
    for (const g of seg) {
      if (s < g.start) break;
      if (s < g.bottomAt) return { d: ease((s - g.start) / (g.bottomAt - g.start)), phase: 'down', u: 0, rep: g.rep, i: g.i };
      if (s < g.upAt) return { d: 1, phase: 'bottom', u: 0, rep: g.rep, i: g.i };
      if (s < g.end) { const u = (s - g.upAt) / (g.end - g.upAt); return { d: 1 - ease(u), phase: 'up', u, rep: g.rep, i: g.i }; }
      // The hold at the top still belongs to the rep: a fault at lockout (leaning back, one arm short) is held there.
      if (s < g.next) return { d: 0, phase: 'hold', u: 1, rep: g.rep, i: g.i };
    }
    return { d: 0, phase: 'top', u: 1, rep: null, i: -1 };
  };
  return { at, seg, totalMs: total * 1000, startAtBottom };
}

/**
 * Frames for one synthetic set.
 * o: { pattern, body, cam (camera() options), noise, fps, reps, tl (timeline options), tracker 'mediapipe' | 'arkit',
 *      dropouts: { rate (bursts per second), len (frames) }, seed, mirrorWho (left-handed: the lead side swapped),
 *      who (the person's stance and knee travel: see WHO, squat and lunge only) }
 */
export function makeSet(o) {
  const R = rng(o.seed || 1), D = dims(o.body || BODIES.average), pose = POSES[o.pattern];
  const cam = camera(o.cam || {}), tl = timeline(o.reps, o.tl || {}), fps = o.fps || 30, frames = [];
  const inv = o.startAtBottom;
  let drop = 0, dropJ = null;
  for (let ms = 0; ms < tl.totalMs; ms += 1000 / fps) {
    const st = tl.at(ms), r = st.rep, f = r?.fault || { kind: null, sev: 0 };
    // Exercises that start at the bottom (hip thrust): a partial rep stops short of the TOP, not of the bottom.
    let d = st.d, depth = r?.depth ?? 1; if (inv) { d = 1 - d * depth; depth = 1; }
    const J = pose(D, d, f, { phase: st.phase, u: st.u, depth, who: o.who });
    if (o.swapSides) swapLR(J);
    if (o.tracker === 'arkit') { frames.push({ t: ms, ar: toArkit(J, cam, R, ms, o.noise || {}) }); continue; }
    const px = toMediaPipe(J, cam, R, o.noise || {});
    // Dropouts: bursts where a few joints (or the whole body) are poorly seen, like an arm passing in front of the body.
    if (!drop && o.dropouts && R.next() < (o.dropouts.rate || 0) / fps) { drop = o.dropouts.len || 6; dropJ = R.next() < 0.3 ? 'all' : R.pick([[25, 27], [23, 25], [13, 15], [26, 28], [11, 23]]); }
    if (drop) {
      drop--;
      const ids = dropJ === 'all' ? [...Array(33).keys()] : dropJ;
      for (const i of ids) { const k = cam.mirror ? i : i; px[k] = { ...px[k], v: 0.15 + 0.2 * R.next(), x: px[k].x + 25 * R.gauss(), y: px[k].y + 25 * R.gauss() }; }
    }
    frames.push({ t: ms, px, truth: st });
  }
  return { frames, tl, cam, D };
}
function swapLR(J) {
  for (const [a, b] of [['lSh', 'rSh'], ['lEl', 'rEl'], ['lWr', 'rWr'], ['lHand', 'rHand'], ['lHip', 'rHip'], ['lKn', 'rKn'], ['lAn', 'rAn'], ['lHe', 'rHe'], ['lToe', 'rToe'], ['lEar', 'rEar']]) {
    const A = J[a], B = J[b]; J[a] = V(B.x, B.y, -B.z); J[b] = V(A.x, A.y, -A.z);
  }
  for (const k of ['hipsC', 'spine4', 'neck1', 'nose']) J[k] = V(J[k].x, J[k].y, -J[k].z);
}

/* ---------- assessment recordings (rehab range tests, weak-link checks) ---------- */
/**
 * A range test: the joint goes from 0 to `peak` and back, `tries` times, filmed by `cam`.
 * test: 'shoulderFlexion' | 'trunkFlexion' | 'hipFlexion' | 'ankleDorsiflexion' | 'kneeFlexion' | 'hipIR' | 'thoracicRot'
 */
export function makeRangeTest({ test, peak, body = BODIES.average, cam = {}, noise = {}, fps = 30, tries = 3, seed = 1, side = 'L', comp = 0, rest = 0 }) {
  const R = rng(seed), D = dims(body), c = camera(cam), frames = [], per = 3.2;
  const total = 0.8 + tries * per + 0.6;
  for (let ms = 0; ms < total * 1000; ms += 1000 / fps) {
    const s = ms / 1000 - 0.8, k = s < 0 ? 0 : Math.floor(s / per), u = s < 0 || k >= tries ? 0 : (s - k * per) / per;
    const x = rest + (peak - rest) * (u < 0.35 ? ease(u / 0.35) : u < 0.6 ? 1 : u < 0.95 ? 1 - ease((u - 0.6) / 0.35) : 0);
    const J = test === 'hipIR' ? hipIRPose(D, x, side, comp) : test === 'thoracicRot' ? thoracicRotPose(D, x, side) : test === 'kneeFlexion' ? kneeFlexPose(D, x) : standingTest(D, test, x);
    frames.push({ t: ms, px: toMediaPipe(J, c, R, noise), truth: x });
  }
  return frames;
}

/* ---------- phone-on-the-limb (synthetic motion-sensor traces) ---------- */
/**
 * Gravity readings for a phone strapped or held on a limb segment, at a known angle from the start position.
 * Returns samples [{ t, x, y, z }] in m/s². o: { angle (deg, about the phone's x axis), placement (deg: the phone sat
 * this much off the plane of the movement), twist (deg: turned on the skin, in the screen's plane), tremor (deg, hand tremor amplitude ~8–10 Hz), sway (deg, slow drift),
 * noise (m/s², sensor noise), bias (m/s², per axis), ms (length), rate (Hz), startT, seed, move (deg/s settling) }
 */
export function gravityTrace(o) {
  const R = rng(o.seed || 7), rate = o.rate || 60, n = Math.round((o.ms || 2500) * rate / 1000), out = [];
  const g = 9.81, bias = { x: (o.bias || 0) * R.gauss(), y: (o.bias || 0) * R.gauss(), z: (o.bias || 0) * R.gauss() };
  const ph1 = R.next() * 6.28, ph2 = R.next() * 6.28, fT = 8 + 2 * R.next(), fS = 0.3 + 0.3 * R.next();
  for (let i = 0; i < n; i++) {
    const t = (o.startT || 0) + i * 1000 / rate, s = i / rate;
    const settle = o.move ? Math.max(0, 1 - s / 0.6) * o.move : 0; // the limb still arriving in the first 0.6 s
    const a = o.angle + settle + (o.tremor || 0) * Math.sin(2 * Math.PI * fT * s + ph1) + (o.sway || 0) * Math.sin(2 * Math.PI * fS * s + ph2);
    const b = (o.placement || 0) + (o.tremor || 0) * 0.5 * Math.sin(2 * Math.PI * fT * 1.1 * s + ph2);
    // gravity in the phone frame: start with the top of the phone pointing down the limb (gravity along −y), turn about
    // x by a (the movement), then about y by b (how far off the plane the phone sits).
    let v = { x: 0, y: -g, z: 0 };
    v = { x: v.x, y: v.y * cos(a) - v.z * sin(a), z: v.y * sin(a) + v.z * cos(a) };
    v = { x: v.x * cos(b) + v.z * sin(b), y: v.y, z: -v.x * sin(b) + v.z * cos(b) };
    // twist: the phone turned on the skin (in the plane of its screen), so its long edge is not along the limb.
    const tw = o.twist || 0; v = { x: v.x * cos(tw) - v.y * sin(tw), y: v.x * sin(tw) + v.y * cos(tw), z: v.z };
    out.push({ t, x: v.x + bias.x + (o.noise ?? 0.03) * R.gauss(), y: v.y + bias.y + (o.noise ?? 0.03) * R.gauss(), z: v.z + bias.z + (o.noise ?? 0.03) * R.gauss() });
  }
  return out;
}
