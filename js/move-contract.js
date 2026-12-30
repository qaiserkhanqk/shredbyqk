// The shared movement contract (QK movement brief, 15 Dec 2026, section 1): one engine, separate layers.
//
//   raw evidence (camera frames, sensor samples)  →  observations (each joint: visible / low / missing / inferred / manual)
//   →  measurements (a metric is either measured or withheld, one at a time)  →  presentation (avatar, replay, words)
//
// Rules this file enforces, so every screen gets them for free:
//  • Missing is not zero. A metric that could not be measured is { status: 'withheld', value: null, reason }.
//  • A model's visibility score is a tracking-quality signal, NOT a measure of anatomical accuracy: it can only stop a
//    measurement, never certify one. A visible skeleton alone never authorises a measurement: the view, the joints the
//    metric needs and the sampling rate must all be right too.
//  • One unsupported metric is withheld on its own; the others stay available.
//  • Frames the app interpolated for display (frame.interpolated) are never counted or measured.
//  • Mirroring (selfie camera) and phone rotation never change which side of the body a number belongs to.
//  • Rates are recorded separately: acquisition (camera), inference (pose model), measurement, rendering, playback.
//  • When the tracked person cannot be followed with confidence (another person enters, a jump in position or size),
//    the app stops counting until it re-acquires the same person: no silent switch, no phantom reps.
//
// Pure: no DOM, storage or clock reads. Every number below is our judgement [J] unless marked otherwise; none of them
// describes measurement error. Tested by tests/move-contract.test.mjs (scenarios Q01, Q02).

export const CONTRACT_VERSION = 'move-contract-1';

/** Feature switches for the movement brief. Pure logic is always available to tests; screens use it only when on. */
// QK, 18 Dec 2026: "switch on each and every feature of the app" (licences for Atlas, Oxford Scores and FRAX confirmed; held-back research and sponsored switches included): every movement switch on.
export const MOVEMENT_FLAGS = Object.freeze({
  setReview: true, //   the short "10 reps completed, I could check 8" line in the rest timer
  cueCoach: true, //    one-cue-at-a-time coaching with effectiveness tracking
  planLedger: true, //  versioned between-set plan proposals (Accept / Keep original / Edit / Undo)
  anatomyViewer: true, // the anatomical 3D skeleton replay (BodyParts3D, js/skeleton3d.js); ON 17 Dec 2026 (QK: "turn on 3D anatomy")
  bodyTape: true, //     tape-measured limb lengths on the Biomechanics Scan (override the camera's proportions)
  rehabGuard: true, //   rehab comparison and progression guard (ON 15 Dec 2026, QK: rules signed off, physio reviewed)
  sportPriority: true, // Performance Lab Develop / Maintain / Monitor / Deprioritize
  pairCapture: true, // two-phone assessment lifecycle, sync checks and approval workflow
  // The set summary's "Reps left in the tank" row guessed reps in reserve from how much the reps slowed. The brief
  // treats velocity-loss thresholds as research-only until checked for each exercise, so the row was off (15 Dec 2026).
  // 26 Dec 2026: on, because QK asked for every feature on; the row says "rough guess".
  videoRir: true,
  rehabResults: true, //  "What could we check? / next step / when again" page after a rehab movement check (ON 15 Dec 2026, QK)
  athleteReceipt: true, // the athlete's plain-words receipt in Performance Lab (status until approved, then lines)
});

/** Per-device override of a switch (owner testing only, never synced). Shipped defaults above are all on (18 Dec 2026). */
const MOVE_FLAGS_KEY = 'shred_move_flags_v1';
export function moveFlag(name, storage = globalThis.localStorage) {
  if (!(name in MOVEMENT_FLAGS)) return false;
  try { const v = JSON.parse(storage?.getItem(MOVE_FLAGS_KEY) || '{}')[name]; return typeof v === 'boolean' ? v : MOVEMENT_FLAGS[name]; } catch { return MOVEMENT_FLAGS[name]; }
}
export function setMoveFlag(name, on, storage = globalThis.localStorage) {
  if (!(name in MOVEMENT_FLAGS)) throw new Error('unknown switch');
  let f = {}; try { f = JSON.parse(storage?.getItem(MOVE_FLAGS_KEY) || '{}'); } catch {}
  f[name] = !!on; try { storage.setItem(MOVE_FLAGS_KEY, JSON.stringify(f)); } catch {}
  return f;
}

/**
 * A set's pose frames for the replay (movement brief, 15 Dec 2026). Memory only: never stored, never sent, and the
 * caller drops it when the set summary closes. Permitted data only: body landmark x, y and visibility, rounded; the
 * eye and mouth points (ids 1-6, 9, 10) and any image are never kept. Bounded: about 15 frames a second and at most
 * 900 frames (one minute). [J] for both numbers.
 * Longer sets (17 Dec 2026, brief §6): the first `head` frames (20 s) are kept so the first rep can still be replayed,
 * and the newest frames after them; frames are dropped from the middle. The first frame after the dropped stretch is
 * marked gapBefore, so the replay shows an explicit gap and says coverage is partial. Nothing is filled in.
 */
// 18 Dec 2026 (V300 audit, phase 5): dropping from the middle left one growing hole (a 1,200-frame set at 70 ms lost
// 21.07 s). Now, when the buffer is full, frames after the first 20 s are first thinned: a frame is kept only when it is
// at least `thinMs` (190 ms) after the previous kept one, and never where that would leave a step longer than
// `thinMaxMs` (below the 250 ms replay hold, js/replay-pose.js HOLD_MS), so thinning never opens a gap. One level only:
// a stretch already thinned to 2 frames in 3 could not be thinned again without a step longer than the hold.
// That keeps a whole set of up to about 2 minutes 20 s within the same 900 frames (300 at 15 a second, then 600 at
// about 5 a second). Only when that is used up is the middle dropped, as before, with an explicit gapBefore mark.
// Kept frames are never moved or changed except for an `every` mark (ms) saying they come from a thinned stretch.
// Memory stays bounded at maxFrames. [J] for thinMs and thinMaxMs.
export const POSE_KEEP = Object.freeze({ hz: 15, maxFrames: 900, head: 300, thinMs: 190, thinMaxMs: 225 });
const FACE_DROP = new Set([1, 2, 3, 4, 5, 6, 9, 10]);
/**
 * Drop stray frames kept before a pause at the start (e.g. one frame during the countdown), so a replay doesn't open
 * on a frozen picture. Only the first few frames are looked at; later pauses are part of the set and stay.
 */
export function trimLeadGap(frames, gapMs = 1000, look = 3) {
  if (!Array.isArray(frames)) return [];
  let from = 0;
  for (let i = 1; i < Math.min(frames.length, look); i++) if (frames[i].t - frames[i - 1].t > gapMs) from = i;
  return from ? frames.slice(from) : frames;
}
export const newPoseBuffer = () => ({ frames: [], lastT: -Infinity, dropped: 0, thinned: 0, thinFrom: POSE_KEEP.head });
/** Thin the frames after the head from buf.thinFrom on (see POSE_KEEP). In place; bounded work per call. */
/** The big joints a replay is judged on: shoulders, elbows, wrists, hips, knees, ankles. */
export const BIG_JOINTS = Object.freeze([11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28]);
/** The length of the trunk in one picture (pixels), or 0 when it is not all there. */
export const trunkOf = P => { const t = [11, 12, 23, 24].every(j => P[j]) ? Math.hypot(P[11].x + P[12].x - P[23].x - P[24].x, P[11].y + P[12].y - P[23].y - P[24].y) / 2 : 0; return t > 0 ? t : 0; };
/** How far frame g lies from the straight line between a and b, as a share of the trunk (its worst big joint). */
function offLine(a, g, b) {
  const k = (g.t - a.t) / (b.t - a.t), t = trunkOf(g.px); if (!t) return Infinity;
  return Math.max(0, ...BIG_JOINTS.map(j => { const [p, q, r] = [a.px[j], g.px[j], b.px[j]]; return p && q && r ? Math.hypot(p.x + (r.x - p.x) * k - q.x, p.y + (r.y - p.y) * k - q.y) / t : 0; }));
}
// 29 Dec 2026 (independent review): miss, on a kept frame, is how far the frames thinned out before it lay from the line a
// replay draws between the two that are left. Measured here because it cannot be known afterwards: a landing between two
// kept moments used to be drawn 39% of the trunk off the body.
function thinPoses(buf, step) {
  const F = buf.frames, i0 = Math.max(POSE_KEEP.head, buf.thinFrom || 0); if (i0 < 1 || i0 >= F.length - 1) return;
  const out = F.slice(0, i0); let prev = F[i0 - 1], gone = [];
  // What an earlier pass measured is added, so the figure is never too small.
  const keep = (f, mark) => {
    const miss = gone.length ? Math.max(f.miss || 0, ...gone.map(g => g.miss || 0)) + Math.max(...gone.map(g => offLine(prev, g, f))) : 0;
    out.push(!mark && !gone.length ? f : { ...f, every: Math.max(f.every || 0, step), ...(gone.length ? { miss } : {}) }); prev = out.at(-1); gone = [];
  };
  for (let i = i0; i < F.length - 1; i++) {
    const f = F[i], next = F[i + 1];
    if (f.t - prev.t < step && next.t - prev.t <= POSE_KEEP.thinMaxMs && !f.gapBefore && !next.gapBefore) { buf.thinned++; gone.push(f); continue; }
    keep(f, true);
  }
  keep(F.at(-1), false); // marked only when the frame before it was thinned out, so that step is never read as a hole
  buf.frames = out; buf.thinFrom = out.length - 1;
}
export function pushPose(buf, px, t) {
  if (!buf || !Array.isArray(px) || !Number.isFinite(t) || t - buf.lastT < 1000 / POSE_KEEP.hz) return false;
  const r1 = v => Math.round(v * 10) / 10;
  const fr = { t, px: px.slice(0, 33).map((p, i) => (p && !FACE_DROP.has(i) && Number.isFinite(p.x) && Number.isFinite(p.y)
    ? { x: r1(p.x), y: r1(p.y), visibility: Math.round((p.visibility ?? p.v ?? 1) * 100) / 100 } : null)) };
  // The pose model's 3D "world" points (metres, hip-centred), for the 3D skeleton replay: same face points dropped,
  // rounded to the millimetre. Pose points only: no picture, no face mesh.
  const mm = v => Math.round(v * 1000) / 1000;
  if (Array.isArray(px.world)) fr.w = px.world.slice(0, 33).map((p, i) => (p && !FACE_DROP.has(i) && [p.x, p.y, p.z].every(Number.isFinite) ? [mm(p.x), mm(p.y), mm(p.z)] : null));
  buf.frames.push(fr);
  buf.lastT = t;
  if (buf.frames.length > POSE_KEEP.maxFrames) {
    const h = POSE_KEEP.head;
    thinPoses(buf, POSE_KEEP.thinMs); // first thin the frames after the head (see POSE_KEEP)
    if (buf.frames.length > POSE_KEEP.maxFrames) { // thinning used up: drop from the middle, with an explicit gap mark
      buf.frames.splice(h, 1); buf.dropped++;
      buf.frames[h] = { ...buf.frames[h], gapBefore: true }; buf.thinFrom = Math.max(h, buf.thinFrom - 1);
    }
  }
  return true;
}
/**
 * 27 Dec 2026 (safety brief, phase 9): the frame list for an exercise the camera recognised by itself. One list per
 * exercise, so a replay never mixes two. Null (no replay offered) unless the recognition was sure, at the level already
 * needed to switch exercises (0.8, js/app.js autoFrame) [J]. When the person names the exercise the list starts then:
 * what came before may have been another movement. seen: the frames that led to the recognition, with their real times.
 */
export const AUTO_REPLAY_MIN = 0.8;
export function autoPoseBuffer(res, seen = []) {
  const c = res?.confidence, sure = typeof c === 'number' && c >= AUTO_REPLAY_MIN && c <= 1;
  if (!res || !(res.picked === true || sure)) return null;
  const buf = newPoseBuffer();
  if (res.picked !== true) for (const f of seen) pushPose(buf, f.px, f.t);
  return buf;
}

/** Observation states for one joint in one frame. */
export const OBS = Object.freeze({ VISIBLE: 'visible', LOW: 'low', MISSING: 'missing', INFERRED: 'inferred', MANUAL: 'manual' });
export const VIS_OK = 0.5; //  [J] tracking-quality gate, not an accuracy level
export const VIS_LOW = 0.3; // [J]

/** One landmark → its observation state. Inferred (gap-filled or guessed) points are never treated as seen. */
export function observe(p) {
  if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return OBS.MISSING;
  if (p.manual) return OBS.MANUAL;
  if (p.inferred) return OBS.INFERRED;
  const v = Number.isFinite(p.v) ? p.v : Number.isFinite(p.visibility) ? p.visibility : 0;
  return v >= VIS_OK ? OBS.VISIBLE : v >= VIS_LOW ? OBS.LOW : OBS.MISSING;
}

// MediaPipe BlazePose ids (as js/angles.js LM). Left ids are the person's left as the model reports it.
const SIDE_IDS = { L: { sh: 11, el: 13, wr: 15, hip: 23, kn: 25, an: 27 }, R: { sh: 12, el: 14, wr: 16, hip: 24, kn: 26, an: 28 } };
const PAIRS = [[1, 4], [2, 5], [3, 6], [7, 8], [9, 10], [11, 12], [13, 14], [15, 16], [17, 18], [19, 20], [21, 22], [23, 24], [25, 26], [27, 28], [29, 30], [31, 32]];

/**
 * Bring a frame to one canonical form before anything is measured: undo a mirrored image (the pose model then
 * labels the person's left as right) and undo a phone rotation (0/90/180/270 degrees clockwise). Angles and sides
 * measured afterwards do not depend on how the phone was held.
 */
export function canonical(px, { mirrored = false, rotation = 0 } = {}) {
  let pts = px.map(p => (p ? { ...p } : p));
  const r = ((rotation % 360) + 360) % 360;
  if (r) pts = pts.map(p => (p ? rotate(p, r) : p));
  if (mirrored) {
    pts = pts.map(p => (p ? { ...p, x: -p.x } : p));
    for (const [a, b] of PAIRS) if (a < pts.length && b < pts.length) [pts[a], pts[b]] = [pts[b], pts[a]];
  }
  return pts;
}
// Undo a clockwise screen rotation (works on any units: only angles and relative positions matter afterwards).
const rotate = (p, r) => (r === 90 ? { ...p, x: p.y, y: -p.x } : r === 180 ? { ...p, x: -p.x, y: -p.y } : r === 270 ? { ...p, x: -p.y, y: p.x } : p);

const ang = (a, b, c) => {
  const ux = a.x - b.x, uy = a.y - b.y, vx = c.x - b.x, vy = c.y - b.y, m = Math.hypot(ux, uy) * Math.hypot(vx, vy);
  return m ? Math.acos(Math.max(-1, Math.min(1, (ux * vx + uy * vy) / m))) * 180 / Math.PI : NaN;
};

/**
 * What each metric needs before it may be measured. view: the camera views it is supported from; joints: the
 * landmarks that must be seen (not inferred) in at least minSeen of the frames; minHz: the slowest usable inference
 * rate. Timing metrics (tempo, rep duration) need only the moving joint, from any view.
 */
export const METRICS = Object.freeze({
  kneeBend: { name: 'knee bend', units: 'deg', view: ['side'], joints: ['hip', 'kn', 'an'], minSeen: 0.8, minHz: 10, fallback: 'Film from the side to check knee bend, or log the set by hand.' }, // [J]
  elbowBend: { name: 'elbow bend', units: 'deg', view: ['side', 'front'], joints: ['sh', 'el', 'wr'], minSeen: 0.8, minHz: 10, fallback: 'Keep your arm in view to check elbow bend.' }, // [J]
  repTempo: { name: 'rep timing', units: 's', view: ['side', 'front', 'back'], joints: ['kn'], minSeen: 0.6, minHz: 10, fallback: 'Timing needs the moving joint in view.' }, // [J]
});

/**
 * May this metric be measured from these frames? Returns { status:'ok'|'withheld', reason, seen }. The visibility
 * score only ever withholds; passing this gate says the evidence is sufficient to try, not that the number is right.
 */
export function gateMetric(key, { view, frames = [], hz, side = 'L' } = {}) {
  const m = METRICS[key];
  if (!m) return { status: 'withheld', reason: 'This measurement is not supported.', seen: 0 };
  if (!m.view.includes(view)) return { status: 'withheld', reason: m.fallback, seen: 0 };
  if (!(hz >= m.minHz)) return { status: 'withheld', reason: 'The video was too slow or jerky to measure this.', seen: 0 };
  const ids = (m.joints).map(j => SIDE_IDS[side][j]);
  const usable = frames.filter(f => !f.interpolated);
  const seen = usable.length ? usable.filter(f => ids.every(i => observe(f.px?.[i]) === OBS.VISIBLE)).length / usable.length : 0;
  if (seen < m.minSeen) return { status: 'withheld', reason: m.fallback, seen };
  return { status: 'ok', reason: null, seen };
}

/** A versioned identity for every assessment (account or club scope, mode, protocol, view, side, rates, provider). */
export function makeAssessment(o = {}) {
  const need = ['scope', 'mode', 'exercise', 'view', 'provider', 'modelRevision', 'capturedAt'];
  const missing = need.filter(k => o[k] == null);
  if (missing.length) return { ok: false, missing };
  const a = {
    v: CONTRACT_VERSION, scope: o.scope, mode: o.mode, protocol: o.protocol || null, exercise: o.exercise, variant: o.variant || null,
    view: o.view, side: o.side || null, units: o.units || 'deg', calibration: o.calibration || null,
    capturedAt: o.capturedAt, nativeTimestamps: !!o.nativeTimestamps, provider: o.provider, modelRevision: o.modelRevision,
    rates: rates(o.rates),
  };
  a.id = `${a.scope}:${a.mode}:${a.exercise}:${a.view}:${a.capturedAt}`;
  return { ok: true, assessment: Object.freeze(a) };
}
/** The five rates, kept apart. Unknown stays null: a display rate never stands in for a measurement rate. */
export const rates = (r = {}) => Object.freeze({ acquisitionHz: r.acquisitionHz ?? null, inferenceHz: r.inferenceHz ?? null, measurementHz: r.measurementHz ?? null, renderHz: r.renderHz ?? null, playbackRate: r.playbackRate ?? 1 });

/**
 * Follow ONE person through a set. frames[i].people = [{ cx, cy, size }] (centre and torso size, same units as the
 * frame width w). The tracked person is the one nearest the last confident position; the frame is marked lost when
 * nobody is near enough, and uncertain when two people are about equally near or the nearest jumped. Counting
 * resumes only after `settle` confident frames of the same person.
 */
export const TRACK = { jump: 0.25, sizeJump: 0.35, tie: 0.08, settle: 5 }; // [J] fractions of the frame width
export function trackIdentity(frames, { w = 1 } = {}) {
  let last = null, good = 0;
  return frames.map(f => {
    const ppl = f.people || [];
    if (!ppl.length) { good = 0; return 'lost'; }
    if (!last) { last = ppl[0]; good = 1; return ppl.length > 1 ? 'uncertain' : 'settling'; }
    const d = ppl.map(p => Math.hypot(p.cx - last.cx, p.cy - last.cy) / w).map((x, i) => ({ x, p: ppl[i] })).sort((a, b) => a.x - b.x);
    const best = d[0], tie = d[1] && d[1].x - best.x < TRACK.tie;
    const sizeJump = Math.abs(best.p.size - last.size) / (last.size || 1) > TRACK.sizeJump;
    if (best.x > TRACK.jump || sizeJump || tie) { good = 0; return 'uncertain'; } // keep `last`: never adopt the stranger
    last = best.p; good++;
    return good >= TRACK.settle ? 'tracked' : 'settling';
  });
}

/**
 * Reps of one joint from canonical frames. A rep counts only when every frame from its start to its end was
 * really measured (not interpolated), the person was 'tracked' throughout, and it began after the set started
 * (`readyAt`: setup movement is never counted). Reps the tracker could not follow are 'attempted', not completed.
 * opts: { joint: 'knee'|'elbow', side: 'L'|'R', readyAt (ms), down/up thresholds in degrees }.
 */
export function measureReps(frames, { joint = 'knee', side = 'L', readyAt = -Infinity, down = 110, up = 150, identity = null, mirrored = false, rotation = 0 } = {}) { // [J] thresholds
  const ids = SIDE_IDS[side], [a, b, c] = joint === 'knee' ? [ids.hip, ids.kn, ids.an] : [ids.sh, ids.el, ids.wr];
  const states = identity || frames.map(() => 'tracked');
  const reps = []; let cur = null, phase = 'up', attempted = 0;
  frames.forEach((f, i) => {
    if (f.interpolated) return; // display frames are never data
    const p = canonical(f.px || [], { mirrored: f.mirrored ?? mirrored, rotation: f.rotation ?? rotation });
    const seen = [a, b, c].every(k => observe(p[k]) === OBS.VISIBLE);
    const v = seen ? ang(p[a], p[b], p[c]) : NaN;
    const okFrame = seen && states[i] === 'tracked' && f.t >= readyAt;
    if (phase === 'up' && v < down) { phase = 'down'; cur = { start: f.t, min: v, clean: okFrame }; }
    else if (phase === 'down') {
      if (cur) { if (Number.isFinite(v)) cur.min = Math.min(cur.min, v); if (!okFrame) cur.clean = false; }
      if (v > up) { phase = 'up'; if (cur) { if (cur.start >= readyAt) { attempted++; if (cur.clean) reps.push({ start: cur.start, end: f.t, minAngle: Math.round(cur.min), side }); } } cur = null; }
    }
  });
  return { side, attempted, completed: reps.length, reps };
}

/**
 * The counts for a set, kept apart (brief section 2): attempted (movement looked like a rep), completed (counted),
 * assessed (form could be checked), manual (the person corrected the count). Unassessed is never "poor".
 */
export function setCounts({ attempted = 0, completed = 0, assessed = 0, manual = null } = {}) {
  const done = manual ?? completed;
  return { attempted: Math.max(attempted, completed), completed, assessed: Math.min(assessed, completed), manual, final: done, unassessed: Math.max(0, Math.min(done, completed) - Math.min(assessed, completed)) };
}
