// Phone-on-the-limb measurements: the phone's own motion sensor used as a digital inclinometer.
// Published studies put a phone held on the limb close to a physio's goniometer for the knee
// (ICC about 0.8–0.99), which is better than a single camera. So any number that decides a phase change
// should come from here when the person can do it; the camera stays for screening and movement quality.
//
// How it works: the accelerometer reports gravity in the phone's own axes. Holding the phone flat on a body
// segment, the angle between two gravity readings is how far that segment (or the next one) turned.
// Only the ANGLE BETWEEN readings is used, so it doesn't matter that iOS and Android report gravity with
// opposite signs, or which way round the phone is, as long as it sits the same way for each reading.

const DEG = 180 / Math.PI;
const len = g => Math.hypot(g.x, g.y, g.z);

/** Angle in degrees between two gravity vectors {x,y,z}. */
export function angleBetween(a, b) {
  const la = len(a), lb = len(b);
  if (!la || !lb) return NaN;
  const c = (a.x * b.x + a.y * b.y + a.z * b.z) / (la * lb);
  return Math.acos(Math.max(-1, Math.min(1, c))) * DEG;
}

/**
 * Knee angle with a sign, from the thigh and shin readings: positive = bent, negative = past straight (hyperextension),
 * like signedKneeFlex in rom.js for the camera. The size is angleBetween. The sign comes from which way gravity turned
 * about the phone's x axis (across the leg), the x part of thigh × shin. Flipping both readings (iOS vs Android) doesn't
 * change it. Positive for a bend with the phone as the steps say: flat on the front of the leg, screen facing out, top
 * pointing down the leg. A phone held the other way round flips the sign; kneeDir (below) corrects that from the data.
 */
export function signedKneeBend(thigh, shin) {
  const a = angleBetween(thigh, shin), cx = thigh.y * shin.z - thigh.z * shin.y;
  return Number.isFinite(a) ? (Math.sign(cx) || 1) * a : NaN;
}
/** Knees don't go more than about 15° past straight, so a reading bigger than that is a bend whatever its sign. */
export const KNEE_BENT_MIN = 15;
/**
 * "Past straight" is only reported when the knee reads MORE than this many degrees past straight; from 0° to this it is
 * shown as straight. 5° matches the phone's working margin (js/assess.js MEASURE_ERROR.sensor); it was 2°.
 * Signed off by QK, 12 Dec 2026 (physio-approved). See docs/rehab-sensor-vs-mocap-2026-12-11.md.
 */
export const PAST_STRAIGHT_MIN = 5;
/** Shown to the person with every "past straight" result. Signed off by QK, 12 Dec 2026 (physio-approved). */
export const PAST_STRAIGHT_PHYSIO = 'Check with your physio if this says past straight.';
/** The words for a past-straight result ('' when there is none): how far, then the physio line. */
export const pastStraightNote = past => (past > 0 ? `The phone read about ${past}° past straight. ${PAST_STRAIGHT_PHYSIO}` : '');
/** Which sign means "bent" for a set of signed knee readings: from the clearly bent ones; if none, the placement the steps ask for. */
export function kneeDir(vals) {
  const bent = vals.filter(v => Math.abs(v) > KNEE_BENT_MIN);
  return bent.length ? Math.sign(median(bent)) || 1 : 1;
}

/** How far the phone's long edge leans from vertical (0° = upright, 90° = lying flat or sideways). */
export function tiltFromVertical(g) {
  const l = len(g);
  return l ? Math.acos(Math.min(1, Math.abs(g.y) / l)) * DEG : NaN;
}

/**
 * A steady reading: the average of the last `ms` of samples, if every sample in that window is within
 * `tol` degrees of the average. Otherwise null (the limb is still moving).
 * samples: [{ t: ms, x, y, z }], oldest first.
 */
export function steadyReading(samples, { ms = 1000, tol = 1.5, minSamples = 8 } = {}) {
  if (!samples.length) return null;
  const end = samples[samples.length - 1].t;
  if (end - samples[0].t < ms) return null;
  const win = samples.filter(s => s.t >= end - ms);
  if (win.length < minSamples) return null;
  const m = { x: 0, y: 0, z: 0 };
  for (const s of win) { m.x += s.x; m.y += s.y; m.z += s.z; }
  m.x /= win.length; m.y /= win.length; m.z /= win.length;
  // Gravity should be about 9.8 m/s². Much more or less means the phone is being moved, not held.
  if (Math.abs(len(m) - 9.81) > 1.5) return null;
  return win.every(s => angleBetween(s, m) <= tol) ? m : null;
}

/**
 * Is the phone being moved right now? True when, in the last `ms`, the readings swing more than `tol` degrees
 * or gravity jumps away from 1 g (the phone is being lifted or carried). Used to know the person has moved the
 * phone to the next position, so the same position can't be captured twice.
 */
export function isMoving(samples, { ms = 400, tol = 4 } = {}) {
  if (samples.length < 3) return false;
  const end = samples[samples.length - 1].t, win = samples.filter(s => s.t >= end - ms);
  return win.some(s => Math.abs(len(s) - 9.81) > 1.2 || angleBetween(s, win[0]) > tol);
}

const median = a => { const s = [...a].sort((x, y) => x - y); const n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : NaN; };

/**
 * Tests the phone can measure. Ids match ROM_TESTS, so results feed the same phase checks and report.
 * Each test is a list of positions; the phone takes one steady reading per position, and `compute`
 * turns the readings of one try into a value. Every test is done 3 times and the median is kept.
 */
export const SENSOR_TESTS = {
  // Shoulder rotation: lying down with the arm out at 90°, the forearm turns in a vertical plane, so gravity shows it
  // (a phone can't sense turning about the vertical, which is why standing tests don't work). Wrist: forearm on a table.
  // Phone inclinometers for these: Werner et al. 2014 (shoulder), Pourahmadi et al. 2017 (wrist) [VERIFY figures].
  shoulderER: {
    name: 'Shoulder turn out', unit: '°', where: 'forearm',
    steps: [
      { say: 'Lie on your back, arm out to the side at shoulder height, elbow bent to a right angle so the forearm points at the ceiling. Hold the phone flat on the inside of your forearm, top pointing to your hand. Hold still.' },
      { say: 'Keep the elbow where it is. Turn the forearm BACK towards the floor behind your head, as far as is comfortable. Hold still.' },
    ],
    compute: ([start, end]) => angleBetween(start, end),
  },
  shoulderIR: {
    name: 'Shoulder turn in', unit: '°', where: 'forearm',
    steps: [
      { say: 'Lie on your back, arm out to the side at shoulder height, elbow bent to a right angle so the forearm points at the ceiling. Hold the phone flat on the inside of your forearm, top pointing to your hand. Hold still.' },
      { say: 'Keep the elbow and shoulder blade down. Turn the forearm FORWARD towards the floor by your hip, as far as is comfortable. Hold still.' },
    ],
    compute: ([start, end]) => angleBetween(start, end),
  },
  wristFlexion: {
    name: 'Wrist bend down', unit: '°', where: 'hand',
    steps: [
      { say: 'Rest your forearm on a table, palm down, hand over the edge and level with the forearm. Hold the phone flat on the back of your hand, top pointing to your fingers. Hold still.' },
      { say: 'Keep the forearm on the table. Bend the wrist DOWN as far as is comfortable, phone still on the back of your hand. Hold still.' },
    ],
    compute: ([level, bent]) => angleBetween(level, bent),
  },
  wristExtension: {
    name: 'Wrist bend up', unit: '°', where: 'hand',
    steps: [
      { say: 'Rest your forearm on a table, palm down, hand over the edge and level with the forearm. Hold the phone flat on the back of your hand, top pointing to your fingers. Hold still.' },
      { say: 'Keep the forearm on the table. Bend the wrist UP as far as is comfortable, phone still on the back of your hand. Hold still.' },
    ],
    compute: ([level, bent]) => angleBetween(level, bent),
  },
  kneeFlexion: {
    name: 'Knee bend', unit: '°', where: 'leg',
    steps: [
      { say: 'Bend your knee as far as you comfortably can and keep it there. Hold the phone flat on the front of your THIGH, top of the phone pointing to your knee. Hold still.' },
      { say: 'Keep the knee bent. Move the phone to the front of your SHIN, top still pointing towards your foot. Hold still.' },
    ],
    // signed: one try's raw value is signedKneeBend; sensorResult decides which sign is "bent" across all the tries.
    signed: true, compute: ([thigh, shin]) => { const v = signedKneeBend(thigh, shin); return v * kneeDir([v]); },
  },
  kneeExtension: {
    name: 'Knee straightening', unit: '° short of straight', where: 'leg',
    steps: [
      { say: 'Sit with your leg out in front and straighten the knee as much as you comfortably can. Hold the phone flat on the front of your THIGH, top pointing to your knee. Hold still.' },
      { say: 'Keep the knee straight. Move the phone to the front of your SHIN, top still pointing towards your foot. Hold still.' },
    ],
    // Negative = past straight. sensorResult reports that as 0° short of straight plus pastStraight (only when more than
    // PAST_STRAIGHT_MIN past straight).
    signed: true, compute: ([thigh, shin]) => { const v = signedKneeBend(thigh, shin); return v * kneeDir([v]); },
  },
  ankleDorsiflexion: {
    name: 'Knee-to-wall ankle bend', unit: '° shin angle', where: 'leg',
    steps: [
      { say: 'Stand facing a wall in a lunge, test foot in front. Push the knee forward over the toes as far as you comfortably can, heel down. Hold the phone flat on the front of your shin, top pointing up. Hold still.' },
    ],
    compute: ([shin]) => tiltFromVertical(shin),
  },
  shoulderFlexion: {
    name: 'Shoulder forward raise', unit: '°', where: 'arm',
    steps: [
      { say: 'Let the arm hang by your side. Hold the phone flat against the outside of your upper arm, top pointing up to the shoulder. Hold still.' },
      { say: 'Keep the phone on your upper arm and raise the straight arm FORWARD and up as high as you comfortably can. Hold still.' },
    ],
    compute: ([down, up]) => angleBetween(down, up),
  },
  // Hip turn-in, seated (the camera version is rom.js hipInternalRotation): phone on the shin, the foot swings out.
  hipInternalRotation: {
    name: 'Hip turn-in (seated)', unit: '°', where: 'leg',
    steps: [
      { say: 'Sit tall on a box or bench, knee bent to a right angle, foot under the knee. Hold the phone flat on the front of your shin, top pointing down to your foot. Hold still.' },
      { say: 'Keep the knee still and let the foot swing OUT to the side as far as is comfortable, phone still on your shin. Hold still.' },
    ],
    compute: ([start, end]) => angleBetween(start, end),
  },
  shoulderAbduction: {
    name: 'Shoulder side raise', unit: '°', where: 'arm',
    steps: [
      { say: 'Let the arm hang by your side. Hold the phone flat against the front of your upper arm, top pointing up to the shoulder. Hold still.' },
      { say: 'Keep the phone on your upper arm and raise the straight arm OUT TO THE SIDE and up as high as you comfortably can. Hold still.' },
    ],
    compute: ([down, up]) => angleBetween(down, up),
  },
};

export const TRIES = 3;

/**
 * Combine the tries of one test. tries: [[reading, reading, …], …].
 * Returns { ok, value, trials, spread, issues }. A spread of more than 6° between tries means the
 * positions weren't repeated the same way; the result is kept but marked less certain.
 */
export function sensorResult(id, tries) {
  const t = SENSOR_TESTS[id];
  if (!t) throw new Error('Unknown sensor test ' + id);
  // Knee tests: the sign that means "bent" is decided once from all the tries (a try clearly bent sets it), so a phone
  // held the other way round, or one try near straight, can't turn a bend into "past straight".
  let raw = tries.map(r => (t.signed ? signedKneeBend(r[0], r[1]) : t.compute(r))).filter(Number.isFinite);
  if (t.signed) { const d = kneeDir(raw); raw = raw.map(v => v * d); }
  const vals = raw.map(v => Math.round(v * 10) / 10);
  if (!vals.length) return { ok: false, issues: ['No steady reading. Hold the phone flat on the limb and keep still for a second.'] };
  const spread = Math.round((Math.max(...vals) - Math.min(...vals)) * 10) / 10;
  const issues = spread > 6 ? [`Your ${vals.length} tries differed by ${spread}°, so this result is less certain. Repeat it the same way each time.`] : [];
  const mid = Math.round(median(vals) * 10) / 10;
  // A knee past straight is 0° short of straight (never a negative bend), and how far past is kept as pastStraight, as
  // the camera test does (rom.js). Only more than PAST_STRAIGHT_MIN past straight is reported; up to that it is straight.
  if (t.signed) {
    const pastStraight = -mid > PAST_STRAIGHT_MIN ? Math.round(-mid) : 0;
    return { ok: true, test: id, unit: t.unit, value: Math.max(0, mid), trials: vals, spread, method: 'sensor', issues, pastStraight, ...(pastStraight ? { pastStraightNote: pastStraightNote(pastStraight) } : {}) };
  }
  return { ok: true, test: id, unit: t.unit, value: mid, trials: vals, spread, method: 'sensor', issues };
}

/**
 * Start listening to gravity readings. Calls onSample({t, x, y, z}).
 * Returns a stop function, or throws 'sensor_denied' / 'sensor_unavailable'.
 * On iOS, permission must be requested from a tap, so call this from a click handler.
 */
export async function listenGravity(onSample) {
  const DM = globalThis.DeviceMotionEvent;
  if (!DM) throw new Error('sensor_unavailable');
  if (typeof DM.requestPermission === 'function') {
    const res = await DM.requestPermission().catch(() => 'denied');
    if (res !== 'granted') throw new Error('sensor_denied');
  }
  const h = e => {
    const g = e.accelerationIncludingGravity;
    if (!g || g.x == null) return;
    onSample({ t: performance.now(), x: g.x, y: g.y, z: g.z });
  };
  window.addEventListener('devicemotion', h);
  return () => window.removeEventListener('devicemotion', h);
}
