// Assessment beyond joint angles: how big a change has to be before it's real, strength checks,
// short validated questions, and the statistics for checking the app against a physio's goniometer.

// ---------------- Measurement error ----------------
// The app's working margin: the smallest change it counts as real, in degrees. These are working
// estimates from published studies (phone inclinometer close to a goniometer; single camera about 4–5° at
// best for hip and knee, worse for the shoulder and ankle), doubled to allow for home conditions.
// Replace them with the numbers from our own accuracy study (see TESTING.md) once it has been run.
export const MEASURE_ERROR = {
  // Ankle (knee-to-wall, phone on the shin): one study gives MDC95 3.47°, rounded up to 4. Working value until our own study.
  // Kept at 5° (4° for the ankle) after the SAME-Limb comparison: Signed off by QK, 12 Dec 2026 (physio-approved).
  sensor: { default: 5, ankleDorsiflexion: 4 },
  camera: { default: 8, shoulderFlexion: 12, shoulderAbduction: 12, ankleDorsiflexion: 10, trunkFlexion: 10, trunkExtension: 10, landingFPPA: 8 },
  // Clinician's goniometer: inter-rater error of about 5° for most joints, worse at the shoulder (Gajdosik & Bohannon 1987).
  clinician: { default: 5, shoulderFlexion: 8, shoulderAbduction: 8 },
  // A reading the patient types in (from a physio's note or their own measure): instrument unknown, so the camera bands apply.
  entered: { default: 8, shoulderFlexion: 12, shoulderAbduction: 12, ankleDorsiflexion: 10, trunkFlexion: 10, trunkExtension: 10, landingFPPA: 8 },
};
export const errorFor = (test, method = 'camera') => {
  const m = MEASURE_ERROR[method] || MEASURE_ERROR.camera;
  return m[test] ?? m.default;
};
// Tests measured in degrees. Counts, distances and times have no angle error band.
export const ANGLE_TESTS = ['shoulderER', 'shoulderIR', 'wristFlexion', 'wristExtension', 'shoulderFlexion', 'shoulderAbduction', 'trunkFlexion', 'trunkExtension', 'kneeFlexion', 'kneeExtension', 'ankleDorsiflexion', 'landingFPPA'];
/** Error band for a progress check, in the test's own units: degrees for angle tests, 0 for everything else. */
export const errorBand = (test, method = 'camera') => (ANGLE_TESTS.includes(test) ? errorFor(test, method) : 0);
/**
 * Where a reading sits against a goal: 'met', 'retest' (short of the goal, but by less than the app can measure,
 * so it is not called a fail) or 'short'. gap = how far short, in the test's units (0 or less = met).
 */
export const gapVerdict = (gap, band) => (gap <= 0 ? 'met' : gap <= band ? 'retest' : 'short');

/**
 * Is the change from `before` to `after` bigger than measurement error?
 * Returns { change, real, band }. When the two readings came from different methods, the larger error counts.
 */
export function realChange(test, before, after) {
  if (!before || !after || !Number.isFinite(before.value) || !Number.isFinite(after.value)) return null;
  const band = Math.max(errorFor(test, before.method), errorFor(test, after.method));
  const change = Math.round((after.value - before.value) * 10) / 10;
  return { change, real: Math.abs(change) > band, band };
}

// ---------------- Strength checks ----------------
// Joint angles don't show strength, and strength is what most rehab works on. These checks need no equipment:
// reps are counted by the person, holds are timed by the app. Each side is tested, so the two can be compared.
// kind: 'reps' (counted) or 'hold' (seconds, timed in the app).
export const STRENGTH_TESTS = {
  slSitToStand: { name: 'Single-leg sit-to-stand', kind: 'reps', unit: 'reps', sides: true, areas: ['Knee', 'Hip', 'Thigh'],
    how: 'Sit on a chair next to a wall, arms crossed. Stand up and sit down on one leg, slowly, as many times as you can with good control. Steady yourself on the wall if you need to. Stop when your knee wobbles inwards, you need your hands, or pain goes above your limit.' },
  slBridge: { name: 'Single-leg bridge', kind: 'reps', unit: 'reps', sides: true, areas: ['Knee', 'Hip', 'Thigh', 'Lower back'],
    how: 'Lie on your back, one foot flat with the knee bent, the other leg straight up. Lift your hips until they are level and lower again, as many times as you can with good control. Stop when your hips twist or drop, or pain goes above your limit.' },
  sidePlank: { name: 'Side plank hold', kind: 'hold', unit: 's', sides: true, areas: ['Lower back', 'Hip'],
    how: 'Lie on your side, propped on the elbow, knees straight. Lift your hips into a straight line and hold as long as you can with good form. Stop when the hips drop or pain goes above your limit.' },
  calfRaiseCount: { name: 'Single-leg calf raises (counted)', kind: 'reps', unit: 'reps', sides: true, areas: ['Ankle & foot', 'Shin'],
    how: 'Stand on one leg, fingertips on a wall. Rise onto your toes as high as you can and lower slowly, as many times as you can at the same height. Stop when you can\'t rise as high, or pain goes above your limit.' },
  armHold: { name: 'Straight-arm side hold', kind: 'hold', unit: 's', sides: true, areas: ['Shoulder', 'Elbow'],
    how: 'Stand holding a full 500 ml water bottle. Raise the straight arm out to the side to shoulder height, or as high as is comfortable if that\'s lower, and hold as long as you can. Stop when the arm drops, or pain goes above your limit.' },
  // ---- Checks added with the full-body programmes (2026-11-29). All typed in or timed by the person. ----
  // kind: 'reps' and 'hold' as above; 'distance' (cm, tape-measured), 'weight' (kg), 'time' (seconds or minutes) and 'score' (a number
  // the person enters). sides: false = one value, not left and right. lower: true = a lower number is better.
  stepDown30: { name: 'Step-downs in 30 seconds', kind: 'reps', unit: 'reps', sides: true, areas: ['Knee'],
    how: 'Stand on a low step on one leg. Lower the other heel to touch the floor and come back up, as many times as you can in 30 seconds with the knee over the middle toes. Stop when the knee wobbles inwards, or pain goes above your limit.' },
  hopSingle: { name: 'Single hop for distance', kind: 'distance', unit: 'cm', sides: true, areas: ['Knee', 'Ankle & foot'],
    how: 'Only if you have been cleared to hop. Stand on one leg behind a line, hop forward as far as you can and land on the same leg, holding the landing for 2 seconds. Measure from the line to your heel with a tape, in centimetres. Best of 2 tries. Stop when a landing feels unsteady, or pain goes above your limit.' },
  hopTriple: { name: 'Triple hop for distance', kind: 'distance', unit: 'cm', sides: true, areas: ['Knee'],
    how: 'Only if you have been cleared to hop. Three hops in a row on one leg, as far as you can, holding the last landing. Measure the total distance with a tape, in centimetres. Best of 2 tries. Stop when a landing feels unsteady, or pain goes above your limit.' },
  hopCrossover: { name: 'Crossover hop for distance', kind: 'distance', unit: 'cm', sides: true, areas: ['Knee'],
    how: 'Only if you have been cleared to hop. Three hops in a row on one leg, crossing over a line on the floor with each hop, holding the last landing. Measure the total distance with a tape, in centimetres. Best of 2 tries. Stop when a landing feels unsteady, or pain goes above your limit.' },
  hopTimed6m: { name: '6-metre timed hop', kind: 'time', unit: 's', sides: true, lower: true, areas: ['Knee'],
    how: 'Only if you have been cleared to hop. Mark out 6 metres. Hop the distance on one leg as fast as you safely can and time it in seconds. Best of 2 tries. A lower time is better. Stop when a landing feels unsteady, or pain goes above your limit.' },
  sportReadiness: { name: 'How ready you feel for your sport (0–100)', kind: 'score', unit: '/100', sides: false, areas: ['Knee'],
    how: 'Think about going back to your sport. Give one number from 0 to 100 for how ready and confident you feel. 0 = not at all, 100 = completely. Enter the number.' },
  slBalanceEC: { name: 'Single-leg balance, eyes closed', kind: 'hold', unit: 's', sides: true, areas: ['Ankle & foot'],
    how: 'Stand near a wall on one leg, hands on your hips, and close your eyes. Time how long you stay steady, up to 30 seconds. Stop when you put the foot down, hop or open your eyes, or pain goes above your limit.' },
  sideHop: { name: 'Side hops in 30 seconds', kind: 'reps', unit: 'hops', sides: true, areas: ['Ankle & foot'],
    how: 'Only if you have been cleared to hop. Put two lines 30 cm apart. On one leg, hop side to side over both lines for 30 seconds and count the hops that land cleanly. Stop when the ankle feels unsteady, or pain goes above your limit.' },
  figure8Hop: { name: 'Figure-of-8 hop time', kind: 'time', unit: 's', sides: true, lower: true, areas: ['Ankle & foot'],
    how: 'Only if you have been cleared to hop. Put two markers 5 metres apart. Hop a figure of 8 around them twice on one leg and time it in seconds. A lower time is better. Stop when the ankle feels unsteady, or pain goes above your limit.' },
  starReach: { name: 'Balance reach', kind: 'distance', unit: 'cm', sides: true, areas: ['Ankle & foot'],
    how: 'Stand on one leg at the centre of a tape on the floor. Reach the other foot forward along the tape as far as you can, touch lightly, and come back without losing balance. Enter the distance in centimetres for the leg you stood on. Stop when you lose balance, or pain goes above your limit.' },
  kneeToWall: { name: 'Knee-to-wall distance', kind: 'distance', unit: 'cm', sides: true, areas: ['Ankle & foot'],
    how: 'Face a wall with one foot flat. Bend the knee to touch the wall with the heel staying down. Move the foot back until the knee only just touches. Measure from the big toe to the wall with a tape, in centimetres. Stop when the heel lifts, or pain goes above your limit.' },
  slBalance: { name: 'Single-leg balance, eyes open', kind: 'hold', unit: 's', sides: true, areas: ['Hip', 'General'],
    how: 'Stand near a wall or worktop on one leg. Time how long you stay steady, up to 30 seconds. Stop when you put the foot down or hold on, or pain goes above your limit.' },
  deepNeckFlexHold: { name: 'Chin-tuck head-lift hold', kind: 'hold', unit: 's', sides: false, areas: ['Neck'],
    how: 'Lie on your back. Tuck your chin gently and lift your head 2 cm off the floor. Time how long you hold it with the chin tucked. Stop when the chin pokes forward, the head drops, or pain goes above your limit.' },
  headacheDays: { name: 'Headache days in the last 7 days', kind: 'score', unit: 'days', sides: false, lower: true, areas: ['Neck'],
    how: 'Count the days in the last 7 on which you had a headache. Enter the number once a week.' },
  gripScale: { name: 'Pain-free grip (squeeze on a bathroom scale)', kind: 'weight', unit: 'kg', sides: true, areas: ['Elbow', 'Wrist & hand', 'Neck'],
    how: 'Hold a bathroom scale in both hands at chest height and squeeze with one hand only. Squeeze up to the point where pain starts, not beyond, and read the number in kilograms. Test the other hand the same way. Stop when pain starts: never squeeze so hard that pain goes above your limit.' },
  sprintStep: { name: 'Sprint ladder: highest step finished (70, 80, 90 or 100)', kind: 'score', unit: '% effort', sides: false, areas: ['Thigh'],
    how: 'The sprint ladder has 4 steps: 70%, 80%, 90% and 100% effort. A step is finished when you have done it in 3 sessions with pain at 2/10 or less. Enter the highest step you have finished.' },
  walkTime: { name: 'Walking time before symptoms start', kind: 'time', unit: 'min', sides: false, areas: ['Lower back', 'General'],
    how: 'Walk on flat ground at your usual pace. Enter how many minutes you walk before leg symptoms start or you need to sit. If you reach 30 minutes, enter 30. Stop when symptoms start, or pain goes above your limit.' },
  aslr: { name: 'Leg-lift difficulty (1 easy to 6 unable)', kind: 'score', unit: '', sides: false, lower: true, areas: ['Pelvis'],
    how: 'Lie on your back, legs straight. Lift one leg 20 cm off the floor, then the other. Rate the harder side from 1 (not difficult at all) to 6 (unable to do it). Enter one number.' },
  tug: { name: 'Timed up and go', kind: 'time', unit: 's', sides: false, lower: true, areas: ['General'],
    how: 'Sit on a chair. On "go", stand, walk 3 metres at your usual pace, turn, walk back and sit down. Time it in seconds. Use your walking aid if you normally use one. Stop when you feel unsteady, or pain goes above your limit.' },
};
export const strengthFor = area => Object.entries(STRENGTH_TESTS).filter(([, t]) => t.areas.includes(area)).map(([id]) => id);

// Muscle groups a clinician can enter handheld dynamometer readings for (kg, each side).
export const DYNAMOMETER_GROUPS = {
  kneeExt: 'Knee straighteners (quadriceps)', kneeFlex: 'Knee benders (hamstrings)', hipAbd: 'Hip side-lifters (abductors)',
  hipExt: 'Hip extensors (glutes)', ankle: 'Ankle pushers (calf)', shoulderER: 'Shoulder outward rotators', shoulderAbd: 'Shoulder side-lifters', grip: 'Grip',
};

/** Latest result of a strength check, with the injured side as a % of the other side. */
export function strengthSummary(rows = [], injured = null) {
  const out = [];
  for (const test of [...new Set(rows.map(r => r.test))]) {
    const r = rows.filter(x => x.test === test);
    // Each side is often tested on its own, so take the first and latest reading per side.
    const pick = (list, side) => list.find(x => x[side] != null)?.[side] ?? null;
    const rev = [...r].reverse();
    const first = { L: pick(r, 'L'), R: pick(r, 'R') }, last = { L: pick(rev, 'L'), R: pick(rev, 'R'), method: rev[0].method };
    const name = STRENGTH_TESTS[test]?.name || (test.startsWith('dyn_') ? `Dynamometer: ${DYNAMOMETER_GROUPS[test.slice(4)] || test.slice(4)}` : test);
    const unit = STRENGTH_TESTS[test]?.unit || 'kg';
    const pct = (a, b) => (a != null && b ? Math.round(a / b * 100) : null);
    const inj = injured || (last.L != null && last.R != null ? (last.L <= last.R ? 'L' : 'R') : null);
    const oth = inj === 'L' ? 'R' : inj === 'R' ? 'L' : null;
    out.push({ test, name, unit, method: last.method || 'self', first, latest: { L: last.L, R: last.R },
      weaker: inj, lsi: inj ? pct(last[inj], last[oth]) : null });
  }
  return out;
}

// ---------------- Questions ----------------
// SANE (Single Assessment Numeric Evaluation): one question, 0–100 % of normal, validated across joints and free
// to use. GROC (global rating of change) at the weekly check-in: how it is now compared with the start.
// Longer licensed questionnaires (KOOS, ODI, QuickDASH) are NOT built in: their wording must be copied exactly,
// and several need a commercial licence. Add them only once a licence is confirmed.
const SANE_PART = { 'Ankle & foot': 'ankle or foot', 'Wrist & hand': 'wrist or hand', General: 'body' };
export const saneQuestion = area => `How would you rate your ${SANE_PART[area] || (area || 'injury').toLowerCase()} today, as a percentage of normal? (0 = can't use it at all, 100 = completely normal)`;
export const GROC = [
  [-3, 'A lot worse'], [-2, 'Worse'], [-1, 'A little worse'], [0, 'About the same'], [1, 'A little better'], [2, 'Better'], [3, 'A lot better'],
];
export const GROC_QUESTION = 'Compared with when you started this programme, how is it now?';
// SANE change of about 10–20 points is often reported as meaningful; 15 is used here as the working mark.
export const SANE_MEANINGFUL = 15;
export function saneTrend(rows = []) {
  if (!rows.length) return null;
  const first = rows[0].value, latest = rows[rows.length - 1].value;
  return { first, latest, change: latest - first, meaningful: Math.abs(latest - first) >= SANE_MEANINGFUL };
}

// ---------------- Accuracy check against a physio's goniometer ----------------
/**
 * Bland–Altman agreement between app readings and a reference (goniometer) reading of the same movement.
 * pairs: [{ app, ref }]. Returns n, bias (mean app − ref), sd, 95% limits of agreement, mean absolute error.
 */
export function agreement(pairs = []) {
  const p = pairs.filter(x => Number.isFinite(x.app) && Number.isFinite(x.ref));
  const n = p.length;
  if (!n) return { n: 0 };
  const d = p.map(x => x.app - x.ref);
  const bias = d.reduce((s, v) => s + v, 0) / n;
  const sd = n > 1 ? Math.sqrt(d.reduce((s, v) => s + (v - bias) ** 2, 0) / (n - 1)) : 0;
  const mae = d.reduce((s, v) => s + Math.abs(v), 0) / n;
  const r1 = v => Math.round(v * 10) / 10;
  return { n, bias: r1(bias), sd: r1(sd), loaLow: r1(bias - 1.96 * sd), loaHigh: r1(bias + 1.96 * sd), mae: r1(mae) };
}

// Summaries of app-vs-goniometer pairs are only shown from this many pairs: fewer looks like a validation result.
export const AGREEMENT_MIN_PAIRS = 5;

/**
 * CSV for a formal accuracy study (lab or ethics-approved clinic study; NOT wired to the app until consent and
 * ethics approval exist, see TESTING.md), in the format `npm run validate` reads (subject,metric,app,reference first).
 * One row per pair. The metric is test + method, so camera and phone-sensor accuracy are reported separately.
 * No names: subject is a pair number only.
 */
export function agreementCsv(pairs = []) {
  const head = 'subject,metric,app,reference,date,side,entered_by_role';
  const rows = pairs.map((x, i) => [`pair${i + 1}`, `${x.test}_${x.method || 'camera'}`, x.app, x.ref, new Date(x.at).toISOString().slice(0, 10),
    x.side || '', (x.role || '').replace(/,/g, ' ')].join(','));
  return [head, ...rows].join('\n');
}
