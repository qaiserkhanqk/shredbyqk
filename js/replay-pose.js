// Deterministic replay poses (owner's brief §6, 17 Dec 2026). Display only: nothing here reads or writes a measurement,
// a score, a rep count, a plan or a rehab rule (tests/anatomy-isolation.test.mjs lists this file as drawing code).
//
// The problem it fixes: a part of the body that was not seen in a frame is drawn "held" from the previous pose. The
// viewer used to pass whatever pose it had drawn last, so the same frame looked different depending on where you came
// from (seek to it from the start and the knee was held at 10°; from the end, at 90°). Here every frame's pose is
// resolved in recording order, from the first frame, always. Bounded checkpoints and a small cache keep a seek cheap.
//
// Rules:
//  • Same frame, same pose, same "held" marks, wherever you seek from (tests/replay-pose.test.mjs).
//  • A part is held from the last frame that measured it for at most HOLD_MS. After that it is not held: it is drawn
//    in its neutral place (following its parent) and marked "not measured". No pose is held indefinitely.
//  • A gap in the timestamps longer than HOLD_MS is an explicit boundary: nothing is carried across it.
//  • Nothing is filled in for scoring. Held and not-measured parts are only for the picture, and are marked so.
//  • Frames are never written to, and no frame is invented: pose i is always drawn from recorded frame i.

export const REPLAY_POSE_VERSION = 'replay-pose-1';
export const HOLD_MS = 250; //       [J] longest a part is held from its last measured frame (about 4 frames at 15 Hz)
export const CHECKPOINT_EVERY = 32; // [J] one stored state per 32 frames: a seek recomputes at most 31 frames
const CACHE = 8; //                     [J] recently drawn poses kept, for stepping back and forth

/**
 * A chronological resolver over any per-frame step that may carry state from the frame before.
 * step(i, state) → { value, state }. state is opaque; it must not be mutated by step (return a new one).
 * Returns { length, at(i), values() (iterator, in order), stats() }.
 */
export function chronoTimeline(n, step, { every = CHECKPOINT_EVERY, cache = CACHE } = {}) {
  const marks = [null]; // marks[k]: state before frame k × every (state before frame 0 is null)
  const recent = new Map(); // i → value, most recent last
  let cur = { i: -1, state: null }, computed = 0;
  const remember = (i, v) => { recent.delete(i); recent.set(i, v); if (recent.size > cache) recent.delete(recent.keys().next().value); };
  const advance = () => {
    const i = cur.i + 1, r = step(i, cur.state); computed++;
    cur = { i, state: r.state };
    if ((i + 1) % every === 0 && marks.length === (i + 1) / every) marks.push(r.state);
    remember(i, r.value); return r.value;
  };
  function at(i) {
    if (!(i >= 0 && i < n)) return null;
    if (recent.has(i)) { const v = recent.get(i); remember(i, v); return v; }
    if (!(cur.i < i && i - cur.i <= every)) {
      // Restart from the latest checkpoint at or before i; past the last one computed, carry on in order from there.
      const k = Math.floor(i / every);
      if (k < marks.length) cur = { i: k * every - 1, state: marks[k] };
      else { const kk = marks.length - 1; if (!(cur.i >= kk * every - 1 && cur.i < i)) cur = { i: kk * every - 1, state: marks[kk] }; }
    }
    let v = null; while (cur.i < i) v = advance();
    return v;
  }
  function* values() { for (let i = 0; i < n; i++) yield at(i); }
  return { length: n, at, values, stats: () => ({ computed, checkpoints: marks.length, cached: recent.size }) };
}

/**
 * Poses for a recording, for js/skeleton3d.js solvePose (camera points) or solveFromAngles (Performance Lab angles).
 * Each pose is the solver's result plus: t, held ({ segment: ms since it was last measured }), lapsed (Set: parts
 * whose hold ran out, drawn neutral and "not measured") and gapBefore (ms of missing recording before this frame,
 * or 0). The solver's estimated set still marks every dimmed part.
 */
export function poseTimeline(manifest, frames, { solve, scale = null, holdMs = HOLD_MS, every = CHECKPOINT_EVERY } = {}) {
  const F = frames || [];
  const step = (i, st) => {
    const f = F[i], t = f?.t ?? 0, last = st?.src || {};
    const gap = i > 0 ? t - (F[i - 1]?.t ?? t) : 0, gapBefore = gap > holdMs || f?.gapBefore ? Math.max(gap, 0) : 0;
    // Only parts measured within holdMs (and not across a gap) may be carried into this frame.
    const keep = {};
    if (st?.prev && !gapBefore) for (const [seg, R] of Object.entries(st.prev.R || {})) if (last[seg] != null && t - last[seg] <= holdMs) keep[seg] = R;
    const sol = solve(manifest, f || { px: [] }, st?.prev ? { R: keep } : null, { scale });
    const src = {}, held = {}, lapsed = new Set();
    for (const seg of Object.keys(sol.R || {})) {
      if (!sol.estimated?.has(seg)) { src[seg] = t; continue; }
      if (last[seg] == null) continue; // never measured: dimmed, not held
      src[seg] = last[seg];
      if (keep[seg] && sol.R[seg] === keep[seg]) held[seg] = t - last[seg]; else lapsed.add(seg); // hold ran out
    }
    const value = Object.assign(sol, { t, held, lapsed, gapBefore });
    return { value, state: { prev: sol, src } };
  };
  return chronoTimeline(F.length, step, { every });
}

/**
 * 2D fallback (no WebGL): rigs from js/anatomy-rig.js fitRig with the same hold limit. project(i) gives frame i's
 * display points (the caller's current view); rebuild the timeline when the view changes.
 */
export function rigTimeline(frames, { fit, project, holdMs = HOLD_MS, every = CHECKPOINT_EVERY } = {}) {
  const F = frames || [];
  const step = (i, st) => {
    const t = F[i]?.t ?? 0, gap = i > 0 ? t - (F[i - 1]?.t ?? t) : 0, last = st?.src || {};
    const keep = {};
    if (st?.prev && !(gap > holdMs) && !F[i]?.gapBefore) for (const [k, b] of Object.entries(st.prev.bones || {})) if (b && last[k] != null && t - last[k] <= holdMs) keep[k] = b;
    const rig = fit(project(i), st?.prev ? { bones: keep } : null), src = {};
    for (const [k, b] of Object.entries(rig.bones || {})) if (b) src[k] = b.estimated ? last[k] : t;
    return { value: rig, state: { prev: rig, src } };
  };
  return chronoTimeline(F.length, step, { every });
}

/** Plain words for the time a part has been held: "held 0.12 s". */
export const heldFor = ms => `held ${(ms / 1000).toFixed(2)} s`;

/**
 * Coverage of a kept recording: frames whose timestamps leave a gap longer than holdMs (or marked gapBefore by the
 * pose buffer) split it into stretches. Returns { partial, gaps: [{ at (index), ms }], keptMs, spanMs, thinned, everyMs }.
 */
export function coverage(frames, { holdMs = HOLD_MS } = {}) {
  const F = frames || [], gaps = [];
  for (let i = 1; i < F.length; i++) { const d = F[i].t - F[i - 1].t; if (d > holdMs || F[i].gapBefore) gaps.push({ at: i, ms: d }); }
  const spanMs = F.length > 1 ? F.at(-1).t - F[0].t : 0;
  // thinned / everyMs (18 Dec 2026): part of the set was kept at a lower frame rate to stay within memory (js/move-contract.js).
  const everyMs = F.reduce((m, f) => Math.max(m, f.every || 0), 0);
  return { partial: gaps.some(g => F[g.at].gapBefore), gaps, keptMs: spanMs - gaps.reduce((s, g) => s + g.ms, 0), spanMs, thinned: everyMs > 0, everyMs };
}

/* ---------------- Performance Lab: may two trials be compared? ---------------- */
export const COMPARE_LIMITS = Object.freeze({ stepRatio: 1.5, minFrames: 8 }); // [J] sampling steps within 1.5× of each other
const medianStep = t => { const d = []; for (let i = 1; i < t.length; i++) d.push(t[i] - t[i - 1]); d.sort((a, b) => a - b); return d.length ? d[d.length >> 1] : null; };
/**
 * Before two Performance Lab trials are drawn side by side: the same protocol (movement preset), the same athlete, sane
 * frame timing on both (increasing timestamps, enough frames, similar sampling), the same camera convention (method and
 * engine) and, for a squat, a complete rep in each so the phases can be matched. Returns { ok, reasons: [plain words] }.
 * phasesOf(test) → { reps: [...] } (js/anatomy-4d.js squatPhases on the knee curve), only called for squats.
 */
export function compareCheck(a, b, { phasesOf = null } = {}) {
  const reasons = [], ra = a?.report || {}, rb = b?.report || {};
  if (!a || !b) return { ok: false, reasons: ['There is no earlier test to compare with.'] };
  if (a.preset !== b.preset) reasons.push('The two tests are different movements.');
  if (a.athleteId !== b.athleteId) reasons.push('The two tests are of different athletes.');
  for (const [r, when] of [[ra, 'this test'], [rb, 'the earlier test']]) {
    const t = r.curves?.t || [];
    if (t.length < COMPARE_LIMITS.minFrames) reasons.push(`Too few frames in ${when} to compare.`);
    else if (t.some((x, i) => i && !(x > t[i - 1]))) reasons.push(`The frame times in ${when} are out of order.`);
    // 18 Dec 2026 (V300 audit, phase 5): a stretch with no frames (longer than 3 normal steps [J]; curve times may be
    // seconds, so no fixed limit) means part of the movement is missing, so its phases cannot be lined up with another test.
    else { const step = medianStep(t); if (step > 0 && t.some((x, i) => i && x - t[i - 1] > 3 * step)) reasons.push(`Part of ${when} was not recorded, so the two cannot be matched.`); }
  }
  const sa = medianStep(ra.curves?.t || []), sb = medianStep(rb.curves?.t || []);
  if (sa > 0 && sb > 0 && Math.max(sa, sb) / Math.min(sa, sb) > COMPARE_LIMITS.stepRatio) reasons.push('The two tests were sampled at very different rates.');
  if ((ra.deep?.method || null) !== (rb.deep?.method || null) || (ra.engine || null) !== (rb.engine || null)) reasons.push('The two tests used a different camera set-up or analysis.');
  if (!reasons.length && a.preset === 'squat' && phasesOf) {
    if (!phasesOf(a)?.reps?.length || !phasesOf(b)?.reps?.length) reasons.push('A complete squat rep was not found in both tests, so the phases cannot be matched.');
  }
  return { ok: !reasons.length, reasons };
}

/**
 * The replay's two inputs, prepared independently (23 Dec 2026, Codex regression brief, Phase 10). The angle frames
 * come from the report and need no download; the reference skeleton is an asset that can be missing, damaged, offline
 * or unsupported. The frames are built first and are returned whatever happens to the asset, so the screen can list
 * the same angles as numbers. Returns { frames, skeleton, why }: why is null, 'missing' or 'offline'. Never throws.
 */
export async function prepareReplay({ makeFrames, loadSkeleton } = {}) {
  let frames = [];
  try { const f = makeFrames?.(); if (Array.isArray(f)) frames = f; } catch { frames = []; }
  try { const skeleton = await loadSkeleton?.(); return skeleton ? { frames, skeleton, why: null } : { frames, skeleton: null, why: 'missing' }; }
  catch { return { frames, skeleton: null, why: globalThis.navigator?.onLine === false ? 'offline' : 'missing' }; }
}
