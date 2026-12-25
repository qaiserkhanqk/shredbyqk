// Injury & Recovery brief, section 05 (camera helper, 25 Dec 2026): the immutable capture request.
//
// Reproduced before this file: the camera test kept its settings in one shared object (TEST.rom in js/app.js). A
// recording that finished late (a slow phone, a cancelled check, the app sent to the background, another programme
// started meanwhile) was saved against whatever programme was open when it finished.
//
// A capture request is written once, frozen, and carried through the recording. It is checked again before launch,
// after the reading is worked out, before it is saved, when the app comes back, when a preview is shown and when an
// exercise would start. Any mismatch means: nothing is written. No clinical rule lives here.
// Pure: no DOM, no storage, no clock (pass `now`). Tested by tests/ir-capture-request.test.mjs.

/** How long a request stays usable. 10 minutes covers set-up, a countdown and a 30-second recording. [J] */
export const CAPTURE_TTL_MS = 10 * 60 * 1000;
export const CAPTURE_STAGES = Object.freeze(['launch', 'inference', 'save', 'resume', 'preview', 'execution']);
const FIELDS = ['member', 'episode', 'condition', 'side', 'task', 'attemptId', 'device', 'model', 'method', 'view', 'setup', 'protocol', 'decisionVersion'];
const str = x => typeof x === 'string' && x.length > 0;
const time = x => Number.isSafeInteger(x) && x >= 0;

/**
 * Open one request. Every field is needed; a missing one returns { error }. consent: { camera: true, at } is the
 * person's tap on "Start camera" (or the file they chose). keepRecording is separate and off: nothing is kept.
 */
export function openCaptureRequest(x = {}, now) {
  const req = { ...Object.fromEntries(FIELDS.map(k => [k, x[k]])), at: now, expires: now + (x.ttlMs > 0 ? x.ttlMs : CAPTURE_TTL_MS),
    consent: Object.freeze({ camera: x.consent?.camera === true, at: x.consent?.at ?? now, keepRecording: false, share: false }) };
  const missing = FIELDS.filter(k => !str(req[k]));
  if (missing.length) return { error: 'missing', missing };
  if (!time(now)) return { error: 'clock' };
  if (!['L', 'R', 'both', 'midline'].includes(req.side)) return { error: 'side' };
  if (!['camera', 'file', 'sensor'].includes(req.method)) return { error: 'method' };
  if (req.consent.camera !== true) return { error: 'consent' };
  return { request: Object.freeze(req) };
}

// One live request at a time. Closing or cancelling it makes every later callback for it a no-op.
const closed = new Map(); // attemptId -> why
let liveId = null;
export function beginCapture(req) { if (liveId && liveId !== req.attemptId) closed.set(liveId, 'superseded'); liveId = req.attemptId; return req; }
export function cancelCapture(attemptId, why = 'cancelled') { if (!attemptId) return; closed.set(attemptId, why); if (liveId === attemptId) liveId = null; if (closed.size > 50) closed.delete(closed.keys().next().value); }
export const endCapture = attemptId => cancelCapture(attemptId, 'done');
export const liveCapture = () => liveId;
export const _resetCaptures = () => { closed.clear(); liveId = null; };

/**
 * Is this request still the one in force? ctx is read fresh from the app each time:
 * { member, episode, condition, decisionVersion, stop (a safety hold or warning is on), consent (camera still agreed),
 *   backgroundedAt (last time the app left the screen, or null), blockedTasks: [task ids a verified or reported limit holds] }.
 * Returns { ok: true } or { ok: false, why }.
 */
export function checkCaptureRequest(req, ctx = {}, now, stage = 'save') {
  const no = why => ({ ok: false, why, stage });
  if (!req || !Object.isFrozen(req) || FIELDS.some(k => !str(req[k]))) return no('no-request');
  if (!CAPTURE_STAGES.includes(stage)) return no('stage');
  if (closed.has(req.attemptId)) return no(closed.get(req.attemptId) === 'done' ? 'replayed' : closed.get(req.attemptId));
  if (liveId !== req.attemptId) return no('superseded');
  if (!time(now) || now < req.at) return no('clock');
  if (now >= req.expires) return no('expired');
  if (ctx.member !== req.member) return no('member');
  if (ctx.episode !== req.episode) return no('episode');
  if (ctx.condition !== req.condition) return no('condition');
  if (ctx.decisionVersion !== req.decisionVersion) return no('decision');
  if (ctx.stop) return no('safety');
  if (ctx.consent === false || req.consent.camera !== true) return no('consent');
  if (Array.isArray(ctx.blockedTasks) && ctx.blockedTasks.includes(req.task)) return no('limit');
  // A recording that the app left and came back to is not one take. A file is read in one go, so this is for the camera.
  if (req.method === 'camera' && time(ctx.backgroundedAt) && ctx.backgroundedAt >= req.at) return no('backgrounded');
  return { ok: true, stage };
}

/** Plain words for a closed request. It says what happened and that nothing was saved; it never blames the person. */
export function captureClosedWords(why) {
  if (why === 'safety') return 'This check was stopped because a safety hold is on. Nothing was saved.';
  if (why === 'limit') return 'This check is on hold because of a limit on your plan. Nothing was saved.';
  if (why === 'backgrounded') return 'The app left the screen during the recording, so it was not used. Nothing was saved. Start the check again.';
  if (why === 'expired') return 'That check timed out. Nothing was saved. Start the check again.';
  return 'That check was closed before it finished. Nothing was saved.';
}

/**
 * The decision version: a short stamp of everything a saved reading depends on. If any part changes between the tap
 * and the save, the reading belongs to an older decision and is dropped. Not a hash for security, only for equality.
 */
export function decisionVersionOf({ cond = '', startedAt = 0, phase = 0, paused = false, warning = 0, intakeAt = 0, holds = 0, rules = '' } = {}) {
  return ['d1', cond, startedAt, phase, paused ? 1 : 0, warning, intakeAt, holds, rules].join('|');
}
