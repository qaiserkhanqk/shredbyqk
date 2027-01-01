// Gait analysis from a phone video (walking or running).
//
// Method (see SCIENCE.md §5):
//  - Gait events from landmark coordinates (Zeni et al. 2008): heel strike = the foot's
//    most-forward point relative to the pelvis, toe-off = its most-backward point.
//  - Side view (sagittal): cadence, stance %, step length, knee flexion at contact and in swing,
//    hip extension in late stance, trunk lean, left/right symmetry (Robinson et al. 1987).
//  - Front view (frontal): pelvic drop (hips level or not), knee alignment, step width.
//  - Norms: walking (Perry & Burnfield, Gait Analysis), running (Heiderscheit 2011 on cadence
//    and overstriding). This is a movement screen, not a clinical gait lab.
import { angle, dist, mid, viewOf, fromVertical } from './angles.js';
import { poseQuality } from './measure-quality.js';
import { onePerson, OTHER_PERSON } from './lockon.js';

const SIDE = {
  L: { hip: 23, knee: 25, ankle: 27, heel: 29, toe: 31 },
  R: { hip: 24, knee: 26, ankle: 28, heel: 30, toe: 32 },
};

const median = a => { if (!a.length) return NaN; const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN;
const smooth = (a, k = 2) => a.map((_, i) => { let s = 0, n = 0; for (let j = i - k; j <= i + k; j++) if (a[j] != null && !Number.isNaN(a[j])) { s += a[j]; n++; } return n ? s / n : NaN; });
// Robinson symmetry index: 0 = perfect symmetry. >10% is usually considered clinically notable.
export const symmetry = (l, r) => (Number.isFinite(l) && Number.isFinite(r) && (l + r)) ? Math.abs(l - r) / (0.5 * Math.abs(l + r)) * 100 : NaN;

// Local maxima (or minima) at least minGap frames apart. Equal values are not extrema (13 Dec 2026 review, movement.md:
// 300 identical frames counted 56 "steps"): an earlier equal value beats a later one, so a flat stretch gives no peak
// and a flat top counts once, at its first frame.
function peaks(sig, minGap, wantMax = true) {
  const out = [];
  for (let i = 1; i < sig.length - 1; i++) {
    const v = sig[i]; if (!Number.isFinite(v)) continue;
    let ok = true;
    for (let j = Math.max(0, i - minGap); j <= Math.min(sig.length - 1, i + minGap); j++) {
      if (j === i || !Number.isFinite(sig[j])) continue;
      const beats = wantMax ? sig[j] > v : sig[j] < v;
      if (beats || (j < i && sig[j] === v)) { ok = false; break; }
    }
    if (ok && (!out.length || i - out[out.length - 1] >= minGap)) out.push(i);
  }
  return out;
}

const NORMS = {
  walk: { cadence: [100, 125], stance: [57, 65], swingKnee: [55, 72], hipExt: [8, 25], trunk: [-5, 8] },
  run: { cadence: [160, 190], stance: [25, 45], swingKnee: [80, 130], hipExt: [5, 30], trunk: [2, 20], contactKnee: [12, 30] },
};

// Running lines signed off by QK, 11 Dec 2026, after checking them against AddBiomechanics lab running at 2–5 m/s
// (docs/norms-addbiomechanics-2026-12-11.md). Cadence, trunk lean and how far the foot lands ahead all rise with speed:
//  - cadence: never flagged for being over 190 (median 193 at 5 m/s); under 160 is flagged only above about 2.5 m/s
//    (median 161 at 2 m/s). With no speed known the 160 line still applies.
//  - trunk lean 2–20° (15° flagged 8 of 16 lab runners).
//  - overstride: ankle at heel strike more than OVERSTRIDE_LEG leg lengths ahead of the hips, or with a known speed,
//    the lab median at that speed (0.21 at 2 m/s rising to 0.41 at 5 m/s) plus 0.06, kept between 0.30 and 0.50.
/** A leg (hip, knee and ankle together) counts as seen at this tracker confidence or more. [J] audit B6 value, unchanged. */
export const LEG_SEEN = 0.6;
export const CADENCE_LOW_MIN_SPEED = 2.5, OVERSTRIDE_LEG = 0.40;
/** Overstride line in leg lengths for a running speed in m/s (null or unknown speed: OVERSTRIDE_LEG). */
export function overstrideLimit(speed) {
  if (!Number.isFinite(speed) || speed <= 0) return OVERSTRIDE_LEG;
  return Math.round(Math.min(0.5, Math.max(0.3, 0.21 + (speed - 2) * 0.2 / 3 + 0.06)) * 100) / 100;
}

/**
 * frames: [{ t: ms, px: 33 landmarks in pixels {x,y,v} }]
 * speed: running speed in m/s when known (treadmill setting or GPS); makes the cadence and overstride lines speed-aware.
 * returns { ok, reason?, view, mode, metrics:[...], findings:[...], curves:{L,R} }
 */
/** Fewest pictures a second with the person in them. [J] A step lasts about half a second, so 12 gives about six looks at each. */
export const MIN_SEEN_FPS = 12;
/** Steps while filming, for the number on the screen: the same swings as the result, side-on from the ankles' distance apart.
 *  Only pictures with a foot really in them count: an ankle seen as clearly as the result asks, and inside the picture (w, h). A film with
 *  the legs cut off counted 7 steps from guessed ankles (31 Dec 2026). One ankle is enough: side-on, the far one is hidden. */
export function stepsSoFar(frames, mode = 'walk', { w = Infinity, h = Infinity } = {}) {
  const foot = p => p?.v >= LEG_SEEN && p.x >= 0 && p.x <= w && p.y >= 0 && p.y <= h;
  const f = frames.filter(x => x.px?.[27] && x.px[28] && (foot(x.px[27]) || foot(x.px[28]))); if (f.length < 20) return 0;
  const fps = (f.length - 1) / ((f.at(-1).t - f[0].t) / 1000) || 30, side = f.filter(x => viewOf(x.px) === 'side').length >= f.length / 2;
  return frontSteps(smooth(f.map(x => (side ? x.px[27].x - x.px[28].x : x.px[27].y - x.px[28].y))), Math.max(3, Math.round(fps * (mode === 'run' ? 0.22 : 0.35))));
}
/** THE SWITCH for "your walk stopped part of the way" (31 Dec 2026). false = version 351's behaviour: a stop is not looked for. */
export const STOP_CHECK = true;
export function analyseGait(frames, { mode = 'walk', speed = null, stopCheck = STOP_CHECK } = {}) {
  // Two people in the film (31 Dec 2026): the tracker can change from one to the other without saying so. Nothing is judged then.
  if (!onePerson(frames, { walk: mode === 'walk' })) return { ok: false, otherPerson: true, reason: OTHER_PERSON };
  // A frame is kept when at least ONE leg's hip, knee and ankle are seen (audit 2026-12-06: side-on, the far leg is hidden
  // behind the body, so demanding both legs dropped every frame). Which legs get numbers is decided per leg below.
  frames = frames.filter(f => f.px && Object.values(SIDE).some(s => [s.hip, s.knee, s.ankle].every(i => f.px[i]?.v > 0.3)));
  if (frames.length < 30) return { ok: false, reason: 'I need about 6 seconds of ' + (mode === 'run' ? 'running' : 'walking') + ' with your whole body in view. Try again a little further from the camera.' };
  const fps = (frames.length - 1) / ((frames[frames.length - 1].t - frames[0].t) / 1000);
  // A walk that stops part of the way gets no numbers, and is told so (31 Dec 2026). Before the next check, so it is still said when
  // the walker was seen clearly for a while and then lost.
  const spells = stopCheck && mode === 'walk' ? stepSpells(frames) : null;
  if (spells?.stopped && footTravel(frames) >= MIN_FOOT_TRAVEL) return { ok: false, stopped: true, reason: WALK_STOPPED };
  // Seen in too few of the pictures: no numbers, and no advice built on them (31 Dec 2026: a real person with Parkinson's, seen
  // in one frame in six, was given a side view, 3 steps and "brisk walking intervals").
  if (fps < MIN_SEEN_FPS) return { ok: false, reason: 'You could only be seen in part of this recording. Film again with your whole body, head to feet, in view all the way.' };
  // Real walking before any number (13 Dec 2026 review, movement.md): a person standing still filmed perfectly scored
  // 100/100 with 337 "steps"/min. A clear picture is not proof of motion, so the feet must move against the hips first.
  if (!(footTravel(frames) >= MIN_FOOT_TRAVEL)) return { ok: false, still: true, reason: notMoving(mode) };
  // Still in every part of the film, though the feet drifted over the whole of it: a helper standing beside a treadmill was given
  // 44 steps a minute when a real film was replayed (31 Dec 2026).
  if (spells?.still) return { ok: false, still: true, reason: notMoving(mode) };
  const views = frames.map(f => viewOf(f.px));
  const view = views.filter(v => v === 'side').length >= views.length / 2 ? 'side' : 'front';
  const r = view === 'side' ? sideView(frames, fps, mode, speed) : frontView(frames, fps, mode);
  // good / fair / poor for this film (14 Dec 2026 5/5 work (measurement)): leg joints seen, frame rate, length, jitter.
  // Side-on only the measured leg(s) count; front-on both legs.
  if (r.ok) { const legs = r.legs === 'L' ? ['L'] : r.legs === 'R' ? ['R'] : ['L', 'R']; r.quality = poseQuality(frames, { joints: legs.flatMap(k => [SIDE[k].hip, SIDE[k].knee, SIDE[k].ankle]), kind: 'gait', fps }); }
  return r;
}

export const NOT_WALKING = 'We couldn\'t see you walking, so there is no result this time. Try again: walk at your usual pace for about 6 seconds with your whole body in view and only you in the picture.';
export const NOT_RUNNING = 'We couldn\'t see you running, so there is no result this time. Try again: run at an easy pace for about 6 seconds with your whole body in view and only you in the picture.';
const notMoving = mode => (mode === 'run' ? NOT_RUNNING : NOT_WALKING);
// How far the feet must move against the hips, in leg lengths (spread between the 10th and 90th percentile of the
// ankle's position). Side-on walking moves the ankle about 0.5–1 leg length;
// tracker wobble on a person standing still is a few hundredths.
export const MIN_FOOT_TRAVEL = 0.06;
const pct = (a, q) => { const s = a.filter(Number.isFinite).sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.round(q * (s.length - 1)))] : NaN; };
/** Largest movement of either ankle against the middle of the hips, in leg lengths (only frames where that ankle is seen). */
export function footTravel(frames) {
  const legLen = median(frames.map(f => (dist(f.px[23], f.px[27]) + dist(f.px[24], f.px[28])) / 2));
  if (!(legLen > 0)) return 0;
  let best = 0;
  for (const s of Object.values(SIDE)) {
    const xs = [], ys = [];
    for (const f of frames) { const a = f.px[s.ankle]; if (!(a?.v > 0.3)) continue; const h = mid(f.px[23], f.px[24]); xs.push((a.x - h.x) / legLen); ys.push((a.y - h.y) / legLen); }
    if (xs.length < 10) continue;
    best = Math.max(best, pct(xs, 0.9) - pct(xs, 0.1), pct(ys, 0.9) - pct(ys, 0.1));
  }
  return best;
}

// ---------- A walk that stops and starts (31 Dec 2026) ----------
// A real walk that stopped and went on in short slow steps was given a cadence and advice. Steps a minute mean nothing over
// a film like that. This says only what was seen: the feet stopped. It never says why, and gives no health advice until a clinician has written it (docs/clinical-review/training-rehab.md).
export const WALK_STOPPED = 'Your walk stopped part of the way, so there is no result this time. Film again: one straight walk at your usual pace, only you in the picture, whole body in view.';
/** A second of film counts as still when the feet move less against the hips than MIN_FOOT_TRAVEL, or than STILL_SHARE of this
 *  walker's own full step. [J] In seven real walks (read with Apple Vision, 31 Dec 2026) the smallest second was 0.4 of it or more. */
export const STILL_SHARE = 0.3;
/** [J] Somewhere in the film the feet must really step (twice the least travel) before a stop can be named: otherwise nobody walked. */
export const REAL_STEP = 2 * MIN_FOOT_TRAVEL;
export const STOP_MS = 1250;    // [J] feet still this long, with steps before and after, is a stop
export const STILL_FILM = 1 / 3; // [J] or still for this much of the film, wherever it is: a moment's stand at the start or end is ordinary
const SPAN = 1000, HOP = 250;   // [J] one second at a time (a slow step lasts about that), four looks a second
/** { stopped, still }: stopped part of the way; or no steps in any part of the film. Parts where the walker was not seen count as neither. */
export function stepSpells(frames) {
  const w = [], views = []; let a = 0;
  for (let s = frames[0]?.t; s + SPAN <= frames.at(-1)?.t; s += HOP) {
    while (frames[a].t < s) a++;
    let b = a; while (b < frames.length && frames[b].t < s + SPAN) b++;
    const f = frames.slice(a, b), seen = [27, 28].some(k => f.filter(x => x.px[k]?.v >= LEG_SEEN).length >= 10) && // [J] 10 pictures; a foot not seen is not a foot standing still
      f.every((x, i) => !i || x.t - f[i - 1].t <= HOP) && f.at(-1).t - f[0].t >= SPAN - HOP;
    w.push(seen ? footTravel(f) : null); views.push(f.filter(x => viewOf(x.px) === 'side').length * 2 >= f.length ? 'side' : 'front');
  }
  const known = w.filter(Number.isFinite); if (!known.length) return { stopped: false, still: false };
  // The full step is taken from the parts filmed from the same side: feet coming towards the phone move far less in the picture than
  // feet crossing it, so somebody who turned the corner was told the walk had stopped (review, 31 Dec 2026).
  const full = v => pct(w.filter((x, i) => x != null && views[i] === v), 0.9), lines = { side: Math.max(MIN_FOOT_TRAVEL, STILL_SHARE * full('side') || 0), front: Math.max(MIN_FOOT_TRAVEL, STILL_SHARE * full('front') || 0) };
  const still = w.map((v, i) => (v == null ? null : v < lines[views[i]])), low = still.filter(Boolean).length;
  if (Math.max(...known) < REAL_STEP && low * 2 > known.length || low === known.length) return { stopped: false, still: true };
  if (low >= STILL_FILM * known.length) return { stopped: true, still: false };
  const first = still.indexOf(false), last = still.lastIndexOf(false), need = 1 + Math.ceil((STOP_MS - SPAN) / HOP);
  for (let i = first, n = 0; i <= last; i++) { n = still[i] ? n + 1 : 0; if (n >= need) return { stopped: true, still: false }; }
  return { stopped: false, still: false };
}
export const walkStops = frames => stepSpells(frames).stopped;

/**
 * The straight crossings of a side-on film: [{ a, b, dir }], pictures a to b-1, all walked one way (dir 1 = to the right of the picture).
 * Somebody walking back and forth in a room turns round, and "ahead" turns with them (1 Jan 2027: one direction was used for the whole
 * film, so real good walks were told "stiff-knee swing"). The way they face comes from the feet (toe ahead of heel), over a second at a
 * time so a few bad pictures are not a turn. Pictures of the turn itself, where the body is not side-on, belong to no crossing.
 * A film walked one way, or on a treadmill, is one crossing with every picture in it, and reads exactly as it did before.
 */
export function crossings(frames) {
  const toe = frames.map(f => (f.px[31].x - f.px[29].x) + (f.px[32].x - f.px[30].x)), all = [{ a: 0, b: frames.length, dir: Math.sign(mean(toe)) || 1 }];
  const way = []; let lo = 0, hi = 0, sum = 0;
  for (let i = 0; i < frames.length; i++) {
    while (hi < frames.length && frames[hi].t <= frames[i].t + SPAN / 2) sum += Math.sign(toe[hi++]) || 0;
    while (frames[lo].t < frames[i].t - SPAN / 2) sum -= Math.sign(toe[lo++]) || 0;
    way.push(Math.sign(sum) || way[i - 1] || all[0].dir);
  }
  if (way.every(w => w === way[0])) return all;
  const out = [];
  for (let a = 0, b = 1; b <= frames.length; b++) if (b === frames.length || way[b] !== way[a]) {
    let x = a, y = b; while (x < y && viewOf(frames[x].px) !== 'side') x++; while (y > x && viewOf(frames[y - 1].px) !== 'side') y--;
    if (y > x) out.push({ a: x, b: y, dir: way[a] }); a = b;
  }
  return out.length ? out : all;
}

function sideView(frames, fps, mode, speed = null) {
  const N = NORMS[mode];
  // Walking direction from the feet (toe ahead of heel) — works on a treadmill and overground. One for each straight crossing.
  const parts = crossings(frames), partOf = new Array(frames.length).fill(-1); parts.forEach((p, n) => partOf.fill(n, p.a, p.b));
  const dirAt = i => parts[partOf[i]].dir, by = f => { const out = new Array(frames.length).fill(NaN); for (const p of parts) smooth(frames.slice(p.a, p.b).map(x => f(x, p.dir))).forEach((v, i) => { out[p.a + i] = v; }); return out; };
  const tops = (sig, max) => parts.flatMap(p => peaks(sig.slice(p.a, p.b), minGap, max).map(i => i + p.a));
  const legLen = median(frames.map(f => (dist(f.px[23], f.px[27]) + dist(f.px[24], f.px[28])) / 2));
  const T = frames.map(f => f.t / 1000);
  const minGap = Math.max(3, Math.round(fps * (mode === 'run' ? 0.22 : 0.35)));

  const per = {};
  for (const [k, s] of Object.entries(SIDE)) {
    const fwd = by((f, dir) => dir * (f.px[s.ankle].x - mid(f.px[23], f.px[24]).x) / legLen);
    const knee = by(f => 180 - angle(f.px[s.hip], f.px[s.knee], f.px[s.ankle]));
    // Thigh angle from vertical, + = in front of the body (hip flexion), − = behind (hip extension).
    const thigh = by((f, dir) => Math.atan2(dir * (f.px[s.knee].x - f.px[s.hip].x), f.px[s.knee].y - f.px[s.hip].y) * 180 / Math.PI);
    // 15 Dec 2026 (movement brief, Q03): a heel strike found on a frame where that leg's hip, knee or ankle was not seen
    // (visibility under LEG_SEEN) is a guess, not a step: it is dropped even when the leg is seen well on most frames.
    const legV = i => Math.min(frames[i].px[s.hip].v, frames[i].px[s.knee].v, frames[i].px[s.ankle].v);
    const hs = tops(fwd, true).filter(i => fwd[i] > 0.05 && legV(i) >= LEG_SEEN);
    const to = tops(fwd, false).filter(i => fwd[i] < 0);
    per[k] = { fwd, knee, thigh, hs, to };
  }

  // Audit B6: side-on, the far leg is hidden behind the body and the tracker mostly guesses it. A leg counts only when
  // its hip, knee and ankle are seen at a median confidence of 0.6 or more; otherwise it gets no numbers and no
  // left/right comparison is made (a guessed leg produced asymmetries that were never there).
  // Asked of each crossing: after a turn the other leg is the near one. A leg's events count only from the crossings where it was seen.
  const seen = {}, seenIn = {};
  for (const [k, s] of Object.entries(SIDE)) {
    seenIn[k] = parts.map(p => median(frames.slice(p.a, p.b).map(f => Math.min(f.px[s.hip].v, f.px[s.knee].v, f.px[s.ankle].v))) >= LEG_SEEN); seen[k] = seenIn[k].some(Boolean);
    for (const e of ['hs', 'to']) per[k][e] = per[k][e].filter(i => seenIn[k][partOf[i]]);
  }
  if (!seen.L && !seen.R) return { ok: false, reason: 'I couldn\'t see your legs clearly. Film side-on in good light, with your whole body in view.' };
  // A clearly seen leg also needs its own steps (13 Dec 2026 review, movement.md): a far leg with high confidence but no
  // heel strikes (a still foot, a mobility aid, a tracker stuck on the wrong spot) still had its step length marked
  // acceptable. Each side is measured only from its own events; a seen leg with fewer than 2 heel strikes gets no numbers.
  const stepless = {};
  for (const k of ['L', 'R']) if (seen[k] && per[k].hs.length < 2) { seen[k] = false; stepless[k] = seenIn[k].every(Boolean); } // near the camera only for a moment after a turn: not seen clearly
  if (!seen.L && !seen.R) return { ok: false, still: true, reason: notMoving(mode) };
  const both = seen.L && seen.R;
  const allHS = [...(seen.L ? per.L.hs.map(i => ({ i, s: 'L' })) : []), ...(seen.R ? per.R.hs.map(i => ({ i, s: 'R' })) : [])].sort((a, b) => a.i - b.i);
  if (allHS.length < (both ? 4 : 2)) return { ok: false, reason: 'I couldn\'t pick out enough steps. ' + (mode === 'run' ? 'Run' : 'Walk') + ' side-on to the camera for at least 6 seconds, or use a treadmill.' };

  // One leg seen: its heel strikes are a full stride apart, so steps per minute is twice the strides.
  const bothIn = n => both && seenIn.L[n] && seenIn.R[n]; // asked of the crossing, and a step never spans a turn
  const stepTimes = []; for (let j = 1; j < allHS.length; j++) { const n = partOf[allHS[j].i]; if (partOf[allHS[j - 1].i] === n) stepTimes.push((T[allHS[j].i] - T[allHS[j - 1].i]) / (bothIn(n) ? 1 : 2)); }
  const cadence = 60 / median(stepTimes.filter(x => x > 0.15 && x < 1.5));

  const stats = {};
  const curves = {};
  for (const k of ['L', 'R']) {
    const o = k === 'L' ? 'R' : 'L', p = per[k], q = per[o];
    if (!seen[k]) { stats[k] = { stance: NaN, swingKnee: NaN, contactKnee: NaN, hipExt: NaN, stepLen: NaN, strike: NaN, n: 0 }; curves[k] = []; continue; }
    const stance = [], swingKnee = [], contactKnee = [], hipExt = [], stepLen = [], strike = [], cycles = [];
    for (let j = 0; j < p.hs.length - 1; j++) {
      const a = p.hs[j], b = p.hs[j + 1], dur = T[b] - T[a];
      if (partOf[a] !== partOf[b] || dur < 0.3 || dur > 2.5) continue;
      const toe = p.to.find(i => i > a && i < b);
      if (toe != null) {
        stance.push((T[toe] - T[a]) / dur * 100);
        swingKnee.push(Math.max(...p.knee.slice(toe, b + 1)));
        hipExt.push(-Math.min(...p.thigh.slice(a, toe + 1)));
      }
      contactKnee.push(p.knee[a]);
      if (both && Math.min(frames[a].px[SIDE[o].hip].v, frames[a].px[SIDE[o].knee].v, frames[a].px[SIDE[o].ankle].v) >= LEG_SEEN) stepLen.push(p.fwd[a] - q.fwd[a]); // needs the other leg really seen at that moment
      strike.push(p.fwd[a]);
      // Knee curve over one gait cycle, resampled to 0–100 %.
      cycles.push(Array.from({ length: 51 }, (_, n) => { const x = a + (b - a) * n / 50, lo = Math.floor(x), hi = Math.min(b, lo + 1); return p.knee[lo] + (p.knee[hi] - p.knee[lo]) * (x - lo); }));
    }
    stats[k] = { stance: median(stance), swingKnee: median(swingKnee), contactKnee: median(contactKnee), hipExt: median(hipExt), stepLen: median(stepLen), strike: median(strike), n: cycles.length };
    curves[k] = cycles.length ? cycles[0].map((_, n) => mean(cycles.map(c => c[n]))) : [];
  }
  const trunk = median(frames.flatMap((f, i) => {
    if (partOf[i] < 0) return [];
    const h = mid(f.px[23], f.px[24]), s = mid(f.px[11], f.px[12]);
    return [Math.sign(dirAt(i) * (s.x - h.x)) * fromVertical(h, s)];
  }));

  const metrics = [], findings = [];
  const inRange = (v, [lo, hi]) => v >= lo && v <= hi;
  const fmt = (v, d = 0) => Number.isFinite(v) ? v.toFixed(d) : '–';
  const avg = key => mean([stats.L[key], stats.R[key]].filter(Number.isFinite));
  const lowest = key => Math.min(...[stats.L[key], stats.R[key]].filter(Number.isFinite));
  const m = (label, value, unit, norm, ok, si) => metrics.push({ label, value, unit, norm, ok, si });

  // Running: a high cadence is never a fault, and a low one only counts above about 2.5 m/s (or when speed is unknown).
  const run = mode === 'run', slowJog = run && Number.isFinite(speed) && speed <= CADENCE_LOW_MIN_SPEED;
  const cadenceLow = !slowJog && cadence < N.cadence[0];
  const cadenceNorm = !run ? `${N.cadence[0]}–${N.cadence[1]}` : slowJog ? 'no target at a slow jog' : Number.isFinite(speed) ? `${N.cadence[0]}+` : `${N.cadence[0]}–${N.cadence[1]} (higher is fine at speed)`;
  m('Cadence', fmt(cadence), 'steps/min', cadenceNorm, run ? !cadenceLow : inRange(cadence, N.cadence));
  const stSI = symmetry(stats.L.stance, stats.R.stance);
  // Stance % from a phone camera rests on guessed foot-contact frames and reads a few points high (master brief, 13 Dec
  // 2026: the neutral simulated walker read 67% and was flagged). The absolute value gets a 3-point margin; the left/right
  // comparison, which is what a limp changes, keeps its strict 10% limit.
  const STANCE_MARGIN = 3;
  // 13 Dec 2026 review (movement.md): 67% sat under a "57–65%" label, marked in range, next to "Balanced, efficient
  // gait". What is shown and what is judged must agree: a value outside the shown reference is never in range. Inside
  // the camera margin it gets its own plain note (recheck, not a fault); beyond the margin it is outside the range.
  const stAvg = avg('stance'), stIn = inRange(stAvg, N.stance), stNear = !stIn && inRange(stAvg, [N.stance[0] - STANCE_MARGIN, N.stance[1] + STANCE_MARGIN]);
  m('Stance time', `${fmt(stats.L.stance)} / ${fmt(stats.R.stance)}`, '% L / R', `${N.stance[0]}–${N.stance[1]}% (camera estimate, ±${STANCE_MARGIN} margin)`, Number.isFinite(stAvg) ? stIn && !(stSI > 10) : null, stSI);
  const slSI = symmetry(stats.L.stepLen, stats.R.stepLen);
  m('Step length', `${fmt(stats.L.stepLen * 100)} / ${fmt(stats.R.stepLen * 100)}`, '% leg L / R', 'symmetry < 10%', !(slSI > 10), slSI);
  const skSI = symmetry(stats.L.swingKnee, stats.R.swingKnee);
  m('Knee bend in swing', `${fmt(stats.L.swingKnee)}° / ${fmt(stats.R.swingKnee)}°`, 'L / R', `${N.swingKnee[0]}–${N.swingKnee[1]}°`, inRange(avg('swingKnee'), N.swingKnee) && !(skSI > 10), skSI);
  const heSI = symmetry(stats.L.hipExt, stats.R.hipExt);
  m('Hip extension', `${fmt(stats.L.hipExt)}° / ${fmt(stats.R.hipExt)}°`, 'L / R', `${N.hipExt[0]}°+`, lowest('hipExt') >= N.hipExt[0], heSI);
  m('Trunk lean', fmt(trunk), '° forward', `${N.trunk[0]}–${N.trunk[1]}°`, inRange(trunk, N.trunk));
  if (mode === 'run') m('Knee bend at landing', `${fmt(stats.L.contactKnee)}° / ${fmt(stats.R.contactKnee)}°`, 'L / R', `${N.contactKnee[0]}°+`, avg('contactKnee') >= N.contactKnee[0]);

  const weaker = a => (!both ? (seen.L ? 'left' : 'right') : stats.L[a] < stats.R[a] ? 'left' : 'right');
  if (cadenceLow) findings.push(mode === 'run'
    ? { title: 'Low running cadence', why: 'Fewer, longer steps raise braking and impact loads at the knee and hip. A 5–10% cadence increase lowers them (Heiderscheit 2011).', fix: [`Run to a ${Math.round(cadence * 1.07)} bpm metronome`, 'Shorter, quicker steps', 'Land with the foot under the hip'] }
    : { title: 'Slow cadence', why: 'Slower stepping is linked to lower walking confidence and leg power.', fix: ['Brisk walking intervals', 'Calf raises 3×15', 'Step-ups'] });
  const strikeMax = overstrideLimit(speed);
  if (mode === 'run' && (stats.L.strike > strikeMax || stats.R.strike > strikeMax || avg('contactKnee') < N.contactKnee[0])) findings.push({ title: 'Overstriding', why: 'The foot lands well ahead of the hips with a near-straight knee, which acts like a brake on every step.', fix: ['Raise cadence 5–10%', 'Think "land under you"', 'A-skips and quick-feet drills'] });
  if (lowest('hipExt') < N.hipExt[0]) findings.push({ title: `Limited hip extension (${weaker('hipExt')} side)`, why: 'The thigh doesn\'t travel far enough behind the body at push-off. Common with tight hip flexors from sitting and under-active glutes; it shortens the stride.', fix: ['Half-kneeling hip-flexor stretch 2×45 s', 'Glute bridges and hip thrusts', 'Split squats'] });
  if (avg('swingKnee') < N.swingKnee[0]) findings.push({ title: 'Stiff-knee swing', why: 'The knee doesn\'t bend enough while the leg swings through, which reduces toe clearance and can mean tight quads or weak hip flexors.', fix: ['Quad stretch', 'High-knee marching', 'Hamstring curls'] });
  if (slSI > 10 || stSI > 10) findings.push({ title: `Uneven steps (${slSI > 10 ? 'step length' : 'stance time'} differs ${fmt(Math.max(slSI || 0, stSI || 0))}%)`, why: 'Your two sides moved differently in this film. A difference over 10% is worth working on; after an injury, check it with your physio.' /* 14 Dec 2026 5/5 work (measurement): no rehab verdict from one film */, fix: ['Single-leg work, weaker side first', 'Single-leg balance 3×30 s', 'See a physio if there was an injury'] });
  if (stNear && !(stSI > 10)) findings.push({ title: `Stance time outside the typical range, but only slightly (within the camera margin)`, why: `Your stance time read ${fmt(stAvg)}%, just outside the ${N.stance[0]}–${N.stance[1]}% reference. A phone camera reads this a few points high, so treat it as something to recheck rather than a fault.`, fix: [] });
  if (trunk > N.trunk[1]) findings.push({ title: 'Leaning forward', why: 'Extra forward trunk lean often compensates for weak glutes or limited hip extension.', fix: ['Tall posture cue: "head to the ceiling"', 'Glute and back-extensor strength'] });
  // The summary must agree with the numbers (ChatGPT review 02D, 2026-12-12): a side comparison needs both legs, a
  // metric with no value is not "in range", and the positive summary needs every metric in range and both legs seen.
  for (const x of metrics) if (/^–°? \/ –°?$|^–$/.test(x.value)) x.ok = null; // no value on either side: not judged
  // One leg seen (15 Dec 2026 audit: a leg at 0.59 visibility was dropped, and "step length symmetry < 10%" was still ticked
  // because a comparison that could not be made counted as "not over 10%"). A row that is only a left/right comparison is
  // "not assessed", and no row carries a symmetry figure.
  if (!both) for (const x of metrics) { if (x.label === 'Step length') { x.ok = null; x.norm = 'not assessed: only one leg seen clearly'; } x.si = null; }
  const outOf = metrics.filter(x => x.ok === false && !findings.some(f => f.title.toLowerCase().includes(x.label.toLowerCase().split(' ')[0])));
  if (outOf.length) findings.push({ title: `${outOf.map(x => x.label).join(', ')} outside the typical range`, why: 'This is a single film, so treat it as something to recheck rather than a conclusion. Film again on a flat path at your usual pace.', fix: [] });
  if (!findings.length && both && metrics.every(x => x.ok !== false)) findings.push({ ok: true, title: 'Balanced, efficient gait', why: 'All measures are inside typical ranges and your left and right sides are well matched.', fix: [] });
  else if (!findings.length && !both) findings.push({ ok: true, title: 'The leg we could see moved within typical ranges', why: 'Only one leg was filmed clearly, so nothing here compares your left and right sides.', fix: [] });

  const quiet = stepless.L ? 'left' : stepless.R ? 'right' : null;
  if (quiet) findings.push({ title: `No steps found for your ${quiet} leg`, why: `Your ${quiet} leg was in view but we couldn't find it stepping, so it has no numbers and nothing compares your two sides. This can happen with a walking aid or a prosthesis, or if the tracker lost that foot.`, fix: ['Film again side-on at your usual pace', `Walk the other way to film your ${quiet} leg from the near side`] });
  else if (!both) findings.push({ title: `Only your ${seen.L ? 'left' : 'right'} leg was seen clearly`, why: 'Side-on, the far leg is hidden behind the body, so its numbers would be guesses. Left/right comparison is left out.', fix: [`Film again walking the other way to measure your ${seen.L ? 'right' : 'left'} leg, then compare`] });
  return { ok: true, view: 'side', mode, metrics, findings, curves, cadence, steps: allHS.length, cycles: stats.L.n + stats.R.n, legs: both ? 'both' : seen.L ? 'L' : 'R' };
}

/** Degrees of hip drop where the member is also told to film again and see a physio. [J], 30 Dec 2026, not yet checked by a physio. */
export const HIP_DROP_CHECK = 12;
/** Steps from the front or back: the ankles' height difference swings from one side to the other, once a step. A swing under
 *  STEP_SWING of the clip's usual full swing is a wobble, not a step: one such wobble was counted on one read of a real walk
 *  and missed on the next (15 steps by eye; 15 then 16, 31 Dec 2026). It only takes steps away from what peaks() finds. */
export const STEP_SWING = 0.4; // [J]
export function frontSteps(diff, minGap) {
  const v = diff.filter(Number.isFinite).sort((a, b) => a - b); if (!v.length) return 0;
  const need = STEP_SWING * (v[Math.floor((v.length - 1) * 0.95)] - v[Math.floor((v.length - 1) * 0.05)]);
  const all = [...peaks(diff, minGap, true).map(i => [i, 1]), ...peaks(diff, minGap, false).map(i => [i, -1])].sort((a, b) => a[0] - b[0]), kept = [];
  for (const [i, k] of all) { const p = kept.at(-1); // the ends of real swings, turn about
    if (!p) kept.push([i, k]);
    else if (p[1] === k) { if (k * (diff[i] - diff[p[0]]) > 0) p[0] = i; }
    else if (k * (diff[i] - diff[p[0]]) >= need) kept.push([i, k]); }
  return kept.length;
}
function frontView(frames, fps, mode) {
  // Pelvic tilt per frame, + = right hip lower. The drop on each side happens while standing on the opposite leg.
  const tiltSig = smooth(frames.map(f => {
    const a = f.px[23], b = f.px[24];
    let d = Math.atan2(b.y - a.y, Math.abs(b.x - a.x)) * 180 / Math.PI; return d;
  }));
  const base = median(tiltSig);
  const dev = tiltSig.map(v => v - base);
  // 90th percentile, not the maximum: a few glitchy frames set the maximum (audit 2026-12-06), a real drop repeats every step.
  const fin = dev.filter(Number.isFinite), p90 = a => { const q = [...a].sort((x, y) => x - y); return q.length ? q[Math.min(q.length - 1, Math.round(0.9 * (q.length - 1)))] : NaN; };
  const dropR = Math.max(0, p90(fin)), dropL = Math.max(0, p90(fin.map(x => -x)));
  const hipW = median(frames.map(f => dist(f.px[23], f.px[24])));
  const valgus = k => median(frames.map(f => {
    const s = SIDE[k], hip = f.px[s.hip], kn = f.px[s.knee], an = f.px[s.ankle];
    const t = (kn.y - hip.y) / ((an.y - hip.y) || 1), lineX = hip.x + t * (an.x - hip.x);
    const midX = (f.px[23].x + f.px[24].x) / 2;
    return Math.sign(midX - lineX) * (kn.x - lineX) / (dist(hip, an) || 1) * 100;
  }));
  const vL = valgus('L'), vR = valgus('R');
  const width = median(frames.map(f => Math.abs(f.px[27].x - f.px[28].x) / hipW));
  // Steps from the alternating vertical position of the ankles.
  const minGap = Math.max(3, Math.round(fps * (mode === 'run' ? 0.22 : 0.35)));
  const diff = smooth(frames.map(f => f.px[27].y - f.px[28].y));
  const steps = frontSteps(diff, minGap);
  const dur = (frames[frames.length - 1].t - frames[0].t) / 1000;
  // Front-on, steps are counted from the ankles' alternating height. 13 Dec 2026 review (movement.md): this cadence was
  // always marked acceptable, even at 337 steps/min from a person standing still. It now needs at least 4 counted steps
  // and a rate a person can walk or run at; otherwise there is no front-view result.
  if (steps < 4) return { ok: false, still: true, reason: notMoving(mode) };
  const cadence = steps / dur * 60;
  const plausible = mode === 'run' ? [120, 240] : [40, 160];
  if (!(cadence >= plausible[0] && cadence <= plausible[1])) return { ok: false, reason: 'We couldn\'t count your steps reliably from the front. Try again side-on to the camera, ' + (mode === 'run' ? 'running at an easy' : 'walking at your usual') + ' pace for about 6 seconds.' };
  const cadNorm = mode === 'run' ? [160, 190] : [100, 125];

  const fmt = (v, d = 1) => Number.isFinite(v) ? v.toFixed(d) : '–';
  const metrics = [
    { label: 'Pelvic drop', value: `${fmt(dropL)}° / ${fmt(dropR)}°`, unit: 'L / R hip', norm: 'under 5°', ok: Math.max(dropL, dropR) < 5, si: symmetry(dropL, dropR) },
    { label: 'Knee alignment', value: `${fmt(vL)}% / ${fmt(vR)}%`, unit: 'in(+) L / R', norm: 'under 5%', ok: Math.max(vL, vR) < 5 },
    { label: 'Step width', value: fmt(width * 100, 0), unit: '% hip width', norm: '40–110%', ok: width > 0.4 && width < 1.1 },
    { label: 'Cadence (estimate)', value: fmt(cadence, 0), unit: 'steps/min', norm: `${cadNorm[0]}–${cadNorm[1]}`, ok: mode === 'run' ? cadence >= cadNorm[0] : cadence >= cadNorm[0] && cadence <= cadNorm[1] },
  ];
  const findings = [];
  // 14 Dec 2026 5/5 work (measurement): one camera can't see a cause, so the finding says what was seen, not why (audit 3.2 wording).
  if (Math.max(dropL, dropR) >= 5) findings.push({ title: `Hip drop on the ${dropR > dropL ? 'right' : 'left'}`, why: `When you stood on your ${dropR > dropL ? 'left' : 'right'} leg, your hips weren't level: the opposite hip sank. Hip strength work on the standing side is a common way to train this.${Math.max(dropL, dropR) >= HIP_DROP_CHECK ? ' This is a large drop for one film. Film it again. If it shows again, or you have pain, weakness or numbness, see a physio.' : ''}`, fix: [`Side-lying abduction, ${dropR > dropL ? 'left' : 'right'} side first`, 'Single-leg stance with level hips', 'Lateral band walks'] });
  if (Math.max(vL, vR) >= 5) findings.push({ title: `Knee drifts inward (${vL > vR ? 'left' : 'right'})`, why: 'Dynamic knee valgus loads the inside of the knee and is linked to patellofemoral pain.', fix: ['Clamshells', 'Banded squats, knees out', 'Short-foot drill'] });
  if (width < 0.4) findings.push({ title: 'Narrow, crossover steps', why: 'Feet landing close to or across the midline increase hip and IT-band load.', fix: ['Run or walk along a line, feet either side', 'Hip abductor strength'] });
  // The summary must agree with the numbers: a metric with no number is "not measured", and a red metric without its
  // own finding (a wide step, a cadence outside the reference) gets a plain note, so the all-clear never sits beside it.
  for (const x of metrics) if (!/\d/.test(x.value)) x.ok = null;
  const covered = { 'Pelvic drop': /Hip drop/, 'Knee alignment': /Knee drifts/, 'Step width': /Narrow/ };
  const unmeasured = metrics.filter(x => x.ok === null), outOf = metrics.filter(x => x.ok === false && !findings.some(f => covered[x.label]?.test(f.title)));
  if (outOf.length) findings.push({ title: `${outOf.map(x => x.label).join(', ')} outside the typical range`, why: 'This is a single film from the front, so treat it as something to recheck rather than a conclusion. Filming side-on gives a fuller picture.', fix: [] });
  if (unmeasured.length) findings.push({ title: `${unmeasured.map(x => x.label).join(', ')} not measured`, why: 'We couldn\'t read this clearly enough from this film, so there is no number for it.', fix: ['Film again in good light with your whole body in view'] });
  if (!findings.length) findings.push({ ok: true, title: 'Hips and knees stay well aligned', why: 'No pelvic drop or knee collapse beyond normal ranges.', fix: [] });
  return { ok: true, view: 'front', mode, metrics, findings, curves: null, cadence, steps };
}

// ---------- Simulated walker (demo mode + tests) ----------
// Sagittal-plane forward kinematics with textbook joint-angle patterns. The right leg is given
// reduced hip extension so the demo has something real to find.
export function simulateWalker(t, { cycle = 1.1, w = 720, h = 600, asym = true, farVis = 1 } = {}) {
  const g = (p, c, s) => { let d = Math.abs(p - c); d = Math.min(d, 1 - d); return Math.exp(-(d * d) / (2 * s * s)); };
  const T = 125, S = 120, Lt = 150;
  const H = { x: w * 0.45, y: h * 0.42 + 4 * Math.cos(4 * Math.PI * t / cycle) };
  const leg = (p, right) => {
    const flex = (right && asym ? 15 : 20) * Math.cos(2 * Math.PI * p) + (right && asym ? 13 : 8);
    const knee = 5 + 12 * g(p, 0.12, 0.05) + 60 * g(p, 0.72, 0.09);
    const r = flex * Math.PI / 180, sh = (flex - knee) * Math.PI / 180;
    const K = { x: H.x + T * Math.sin(r), y: H.y + T * Math.cos(r) };
    const A = { x: K.x + S * Math.sin(sh), y: K.y + S * Math.cos(sh) };
    return { K, A, heel: { x: A.x - 12, y: A.y + 10 }, toe: { x: A.x + 30, y: A.y + 12 } };
  };
  const p = (t / cycle) % 1, L = leg(p, false), R = leg((p + 0.5) % 1, true);
  const lean = 4 * Math.PI / 180;
  const Sh = { x: H.x + Lt * Math.sin(lean), y: H.y - Lt * Math.cos(lean) };
  const pt = (o, v = 1) => ({ x: o.x, y: o.y, v });
  const px = Array.from({ length: 33 }, () => pt(H, 0.2));
  px[0] = pt({ x: Sh.x + 14, y: Sh.y - 46 }); px[7] = pt({ x: Sh.x + 4, y: Sh.y - 44 }); px[8] = pt({ x: Sh.x + 4, y: Sh.y - 44 }, .5);
  px[11] = pt(Sh); px[12] = pt({ x: Sh.x + 3, y: Sh.y });
  const arm = (ph, i) => { const a = 18 * Math.cos(2 * Math.PI * ph) * Math.PI / 180; const E = { x: Sh.x - 75 * Math.sin(a), y: Sh.y + 75 * Math.cos(a) }; px[i] = pt(E); px[i + 2] = pt({ x: E.x - 60 * Math.sin(a - .3), y: E.y + 60 * Math.cos(a - .3) }); };
  arm((p + 0.5) % 1, 13); arm(p, 14);
  px[23] = pt(H); px[24] = pt({ x: H.x + 3, y: H.y });
  px[25] = pt(L.K); px[27] = pt(L.A); px[29] = pt(L.heel); px[31] = pt(L.toe);
  px[26] = pt(R.K, farVis); px[28] = pt(R.A, farVis); px[30] = pt(R.heel, farVis); px[32] = pt(R.toe, farVis);
  return px;
}
