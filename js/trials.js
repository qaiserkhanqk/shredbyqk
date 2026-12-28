// Performance Lab trial log (QK Wellness Lab brief §06 "Performance Lab", appendix perflab/combine/gait, 20 Dec 2026).
// Every camera attempt at a combine test is written here with what happened to it, so the screen can keep three kinds
// apart and never mix them:
//   practice  the athlete said "practice" first: shown, never stored as a result, never scored, never changes the plan;
//   failed    the recording could not be read (quality, frame rate, no movement found): the reason is kept so the
//             screen can say why and offer a retake;
//   held      read, but outside what the app trusts (the plausibility check): waits for a retake or "save anyway";
//   accepted  stored as a result, the only kind the profile, bands and programme use.
// Pure: no DOM, storage or clock reads. The caller passes `now` and saves `S`.
export const STATUSES = Object.freeze(['practice', 'failed', 'held', 'accepted']);
export const KEEP = 60; // the newest trials kept on the phone (older ones drop off; results themselves are kept elsewhere)

const clean = s => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, 240);
/** Add one trial. Returns the stored entry, or null for nonsense input (nothing is stored then). */
export function logTrial(S, { test, status, reason = '', confidence = null, at = Date.now() } = {}) {
  if (!S || !test || !STATUSES.includes(status) || !Number.isFinite(at)) return null;
  const t = { test: String(test), status, at, ...(reason ? { reason: clean(reason) } : {}), ...(Number.isFinite(confidence) ? { confidence: Math.max(0, Math.min(100, Math.round(confidence))) } : {}) };
  const log = Array.isArray(S.trials) ? S.trials : (S.trials = []);
  log.push(t);
  if (log.length > KEEP) log.splice(0, log.length - KEEP);
  return t;
}
/** Status of a finished combine attempt, from what finishCombine returned. */
export function statusOf(out, { practice = false, held = false } = {}) {
  if (practice) return 'practice';
  if (out?.ok) return 'accepted';
  return held ? 'held' : 'failed';
}
/** Trials grouped by status, newest first, optionally for one test. Unknown statuses are dropped, never guessed. */
export function groupTrials(S, test = null) {
  const out = { practice: [], failed: [], held: [], accepted: [] };
  for (const t of Array.isArray(S?.trials) ? S.trials : []) {
    if (!t || !out[t.status] || (test && t.test !== test)) continue;
    out[t.status].push(t);
  }
  for (const k of STATUSES) out[k].sort((a, b) => b.at - a.at);
  return out;
}
/** Confidence in words. The number is the recording-quality score (js/quality.js), not a measurement accuracy. */
export const confidenceWord = c => !Number.isFinite(c) ? 'not rated' : c >= 70 ? 'good view' : c >= 40 ? 'fair view' : 'poor view';
