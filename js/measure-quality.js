// How much to trust one camera result: good / fair / poor (14 Dec 2026 5/5 work (measurement)).
// No camera number in the app has been checked against lab equipment on real people yet (docs/ACCURACY-AUDIT.md §3,
// §8), so this label does not say a number is right. It says whether THIS recording gave the method a fair chance:
// were the joints clearly seen, was the frame rate high enough for what is being timed, was it long enough, and did
// the landmarks hold still or jitter. Each result carries { level, reasons[] }.
//  - good: the camera saw what it needed. The number can be tracked against the person's own earlier ones.
//  - fair / poor: "practice feedback". Shown as a guide, never used to change a plan by itself.
// Unknown (old saved results with no label) stays unknown: it is never turned into good or poor.
// Pure functions, no DOM. Tests: tests/measure-5of5.test.mjs.

export const LEVELS = ['good', 'fair', 'poor'];
const RANK = { good: 0, fair: 1, poor: 2 };
export const worst = (...ls) => ls.filter(l => l in RANK).reduce((a, b) => (RANK[b] > RANK[a] ? b : a), 'good');

// Limits per kind of measurement: [good at or above, fair at or above]; below fair is poor.
//  angle:  joint angles, range of motion, form. Angles don't need fast frames; 25 fps is plenty for slow tests.
//  timing: events timed to a frame (jump flight, hop contact). ±1 frame is ±4.7 cm on a jump at 30 fps, ±1 cm at
//          120 fps (docs/ACCURACY-AUDIT.md 3.1), so 100+ fps is good and under 50 is poor.
//  gait:   steps timed to a frame, over several seconds.
export const KIND = {
  angle: { fps: [24, 14], frames: [45, 20] },
  timing: { fps: [100, 50], frames: [40, 20] },
  gait: { fps: [50, 25], frames: [150, 60] },
};
// Joint confidence from the pose model (0–1): the average of the weakest needed joint per frame, and the share of
// frames where every needed joint is at 0.6 or more (the gate that lifted knee agreement from ICC 0.43 to 0.77,
// PMID 42976294).
export const VIS = { good: 0.8, fair: 0.6 };
export const CLEAR = { good: 0.9, fair: 0.6 };
// Landmark jitter: frame-to-frame noise in joint position as a share of torso length (robust estimate from second
// differences, which smooth movement barely affects). 1% of torso is about 5 mm, roughly 1° on a joint angle.
export const JITTER = { good: 0.012, fair: 0.03 };

const med = a => { const s = a.filter(Number.isFinite).sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : NaN; };
const torso = px => {
  const s = px[11] && px[12] ? { x: (px[11].x + px[12].x) / 2, y: (px[11].y + px[12].y) / 2 } : null;
  const h = px[23] && px[24] ? { x: (px[23].x + px[24].x) / 2, y: (px[23].y + px[24].y) / 2 } : null;
  return s && h ? Math.hypot(s.x - h.x, s.y - h.y) : NaN;
};
/** Effective frame rate from frame times in ms (median interval, so one dropped frame doesn't skew it). */
export function fpsOf(frames) {
  const d = []; for (let i = 1; i < frames.length; i++) d.push(frames[i].t - frames[i - 1].t);
  const m = med(d); return m > 0 ? 1000 / m : 0;
}
/**
 * Landmark jitter as a share of torso length (noise per axis): for each joint, the median length of the second
 * difference of its 2D position over frames where it is seen, divided by √6 and 1.1774 (white noise on positions gives
 * second differences with 6× the variance; the median length of a 2D vector of independent normal parts is 1.1774σ).
 * The median over joints is returned. NaN when not measurable.
 */
export function jitterOf(frames, joints) {
  const T = med(frames.map(f => torso(f.px))); if (!(T > 0)) return NaN;
  const per = joints.map(i => {
    const d = [];
    for (let k = 2; k < frames.length; k++) {
      const a = frames[k - 2].px[i], b = frames[k - 1].px[i], c = frames[k].px[i];
      if (!(a?.v >= 0.5 && b?.v >= 0.5 && c?.v >= 0.5)) continue;
      d.push(Math.hypot(a.x - 2 * b.x + c.x, a.y - 2 * b.y + c.y));
    }
    return d.length >= 5 ? med(d) / (1.1774 * Math.sqrt(6)) / T : NaN;
  });
  return med(per);
}

const fmt = n => Math.round(n);
/**
 * Level from measured facts. Any fact left out (undefined) is not judged.
 * @param f { fps, frames, visibility (0–1), clearShare (0–1), jitter (share of torso) }
 * @returns { level, reasons[] } reasons are plain words for the person, one per thing that lowered the level.
 */
export function levelFrom(f = {}, kind = 'angle') {
  const K = KIND[kind] || KIND.angle, reasons = [];
  let level = 'good';
  const lower = (to, why) => { if (RANK[to] > RANK[level]) level = to; if (why) reasons.push(why); };
  if (Number.isFinite(f.fps) && f.fps > 0) {
    if (f.fps < K.fps[1]) lower('poor', `filmed at ${fmt(f.fps)} frames a second, too few to time this closely`);
    else if (f.fps < K.fps[0]) lower('fair', `filmed at ${fmt(f.fps)} frames a second; ${K.fps[0]}+ times it more closely`);
  }
  if (Number.isFinite(f.frames)) {
    if (f.frames < K.frames[1]) lower('poor', 'the recording was very short');
    else if (f.frames < K.frames[0]) lower('fair', 'the recording was short');
  }
  if (Number.isFinite(f.visibility)) {
    if (f.visibility < VIS.fair) lower('poor', 'the joints were hard to see');
    else if (f.visibility < VIS.good) lower('fair', 'some joints were only partly seen');
  }
  if (Number.isFinite(f.clearShare)) {
    if (f.clearShare < CLEAR.fair) lower('poor', 'the joints were clearly seen in too few frames');
    else if (f.clearShare < CLEAR.good) lower('fair', 'the joints were unclear in some frames');
  }
  if (Number.isFinite(f.jitter)) {
    if (f.jitter > JITTER.fair) lower('poor', 'the body points jumped about from frame to frame');
    else if (f.jitter > JITTER.good) lower('fair', 'the body points were a little jumpy');
  }
  return { level, reasons: [...new Set(reasons)] };
}

/**
 * Quality of one camera recording for the joints a measurement uses.
 * @param frames [{ t: ms, px: 33 landmarks {x, y, v} }]
 * @param o { joints: landmark ids used, kind: 'angle'|'timing'|'gait', fps: override, extra: { level, why }[] }
 */
export function poseQuality(frames = [], { joints = [23, 25, 27], kind = 'angle', fps = null, extra = [] } = {}) {
  const n = frames.length;
  const minVis = frames.map(f => Math.min(...joints.map(i => f.px?.[i]?.v ?? 0)));
  const visibility = n ? minVis.reduce((a, b) => a + b, 0) / n : 0, clearShare = n ? minVis.filter(v => v >= 0.6).length / n : 0;
  const rate = Number.isFinite(fps) && fps > 0 ? fps : fpsOf(frames), jitter = jitterOf(frames, joints);
  const q = levelFrom({ fps: rate, frames: n, visibility, clearShare, jitter }, kind);
  for (const e of extra || []) if (e && e.level in RANK) { if (RANK[e.level] > RANK[q.level]) q.level = e.level; if (e.why) q.reasons.push(e.why); }
  const r2 = x => Math.round(x * 100) / 100;
  return { ...q, kind, fps: Math.round(rate), frames: n, visibility: r2(visibility), clearShare: r2(clearShare), jitter: Number.isFinite(jitter) ? Math.round(jitter * 1000) / 1000 : null };
}

/**
 * The level of something already saved, or null when it has none (older results). Accepts a level word, an object
 * with .level, or the 0–100 recording score from js/measure.js assessQuality (stored as `quality` on rehab range
 * tests and knee checks): 80+ good, 50–79 fair, under 50 poor.
 */
export function levelOf(q) {
  if (q == null) return null;
  if (typeof q === 'string') return q in RANK ? q : null;
  if (typeof q === 'number') return Number.isFinite(q) ? (q >= 80 ? 'good' : q >= 50 ? 'fair' : 'poor') : null;
  if (typeof q === 'object') return levelOf(q.level ?? q.confidence?.level ?? null);
  return null;
}

/**
 * A saved camera set (S.sessions[]): its label, else one worked out from what the set already stores: the average joint
 * visibility (`vis`) and the reps the camera couldn't judge (`unsure`). null when the set has neither.
 */
export function setLevel(s) {
  const own = levelOf(s?.quality); if (own) return own;
  const hasVis = Number.isFinite(s?.vis), reps = s?.reps > 0 ? s.reps : 0, share = reps && Number.isFinite(s?.unsure) ? s.unsure / reps : null;
  if (!hasVis && share == null) return null;
  return levelFrom({ visibility: hasVis ? s.vis : undefined, clearShare: share == null ? undefined : 1 - share }).level;
}

/**
 * A result as a range from the person's own tries, "88–92°", or '' when there are fewer than 2 tries in degrees
 * (31 Dec 2026, camera accuracy step 3). It says how alike the tries were. It is NOT how far the number may be from the
 * truth: a camera can be wrong by the same amount every time. Never call it an error or an accuracy figure.
 */
export function rangeOfTries(r, unit = '°') {
  const t = (r?.trials || []).filter(Number.isFinite);
  if (!String(unit).startsWith('°') || !Number.isFinite(r?.value) || t.length < 2) return '';
  const all = [...t, r.value].map(v => Math.max(0, Math.round(v))), lo = Math.min(...all), hi = Math.max(...all), rest = String(unit).slice(1);
  return `${lo === hi ? lo : `${lo}–${hi}`}°${rest}`;
}

/** May this result change a plan by itself (automatic correctives)? Only a good one; unknown (old data) keeps the old rule. */
export const canDrive = q => { const l = levelOf(q); return l == null || l === 'good'; };

/**
 * Words to show next to a fair or poor result ("practice feedback"); '' for good or unknown.
 * No claim about the number being right or wrong: it says the recording was limited and how to do better.
 */
export function practiceNote(q, { angles = false } = {}) { // angles: only the timing is limited, and the angles may still add exercises (js/weaklinks.js), so no promise about the plan
  const l = levelOf(q); if (l !== 'fair' && l !== 'poor') return '';
  const why = (typeof q === 'object' && q.reasons?.length) ? ` (${q.reasons.slice(0, 2).join('; ')})` : '';
  return l === 'poor'
    ? `Practice feedback only: the camera's view was limited${why}. Use this as a rough guide, not a number to track. Film again in good light, set up as the instructions show, with your whole body in view.`
    : `Practice feedback: the camera's view was not ideal${why}, so treat ${angles ? 'the timing' : 'this'} as a guide.${angles ? '' : ' It won\'t change your plan by itself.'}`;
}
