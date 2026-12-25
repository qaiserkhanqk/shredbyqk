// Injury & Recovery brief, sections 05 and G (camera helper, 25 Dec 2026): the small pieces js/app.js calls, so the
// edits there stay short. No rule is decided here: each function reads the reviewed modules and puts their answers
// into the words and checks the rehab screens need.
//   capture request   js/ir-capture-request.js (open, check at each stage, close)
//   capture check     js/rehab.js cameraCaptureOK / cameraCaptureWhy (js/ir-rom-adapter.js)
//   prescription      js/ir-prescription.js (one list, one timer, one cue)
//   limits            js/rehab-limits.js (what the person was told to avoid)
//   start             js/ir-entry.js (first phase; later entry is preview-only and off)
import { openCaptureRequest, beginCapture, cancelCapture, endCapture, checkCaptureRequest, captureClosedWords, decisionVersionOf } from './ir-capture-request.js';
import { COND, cameraCaptureOK, cameraCaptureWhy } from './rehab.js';
import { resolveRows, asItem } from './ir-prescription.js';
import { episodeFor, narrowRows, limitBlocks, limitsHoldProgress, limitsNotice, migrateScanHolds, activeLimits } from './rehab-limits.js';
import { startFor } from './ir-entry.js';
import { heldLine } from './ir-range-hold.js';
import { launchFlag } from './launch-flags.js';

export { cameraCaptureOK, endCapture, cancelCapture, asItem, heldLine, limitsNotice, limitsHoldProgress };
export const RULES_STAMP = 'ir-2026-12-25';
const MODEL = 'pose-2d-v1'; // the app's own name for its camera reading; no claim about what it can tell apart

let backgroundedAt = null;
/** The app left the screen (or came back). A camera recording across that gap is not one take. */
export const noteHidden = (hidden, now) => { if (hidden) backgroundedAt = now; };

// Which record a reading would be written to: the movement check in progress, the running programme, or neither.
const scopeOf = (S, kind) => {
  const p = S.rehab?.active, ik = S.rehab?.intake;
  if (kind === 'intake') return ik ? { episode: `intake:${ik.cond}:${ik.startedAt}`, condition: ik.cond } : { episode: 'intake:none', condition: 'none' };
  if (kind === 'plan') return p ? { episode: `plan:${p.cond}:${p.startedAt}`, condition: p.cond } : { episode: 'plan:none', condition: 'none' };
  return { episode: 'free', condition: 'none' };
};
const versionOf = S => { const p = S.rehab?.active, ik = S.rehab?.intake, w = S.rehab?.warning;
  return decisionVersionOf({ cond: p?.cond || '', startedAt: p?.startedAt || 0, phase: p?.phase || 0, paused: !!p?.paused, warning: (w?.at || 0) + (p?.flagAck?.at || 0) + (w?.resolved || p?.flagAck?.resolved ? 1 : 0), intakeAt: ik?.startedAt || 0, holds: activeLimits(S).length, rules: RULES_STAMP }); };

/** The injury the open check or programme is about (for limits). */
export function episodeNow(S, kind = null) {
  const p = S.rehab?.active, ik = S.rehab?.intake;
  if ((kind === 'intake' || (!kind && !p)) && ik) return episodeFor(ik.info?.area || COND[ik.cond]?.area, ik.a?.side || null);
  if (p && COND[p.cond]) return episodeFor(COND[p.cond].area, p.injured);
  return null;
}

/**
 * Open the request for one check. kind: 'intake' | 'plan' | 'free'. def: the ROM_TESTS entry. Returns the frozen
 * request, or null when one cannot be made (then nothing starts).
 */
export function openRequest(S, { kind, romId, side = null, def, method = 'camera', member = 'local', device = '', now }) {
  const sc = scopeOf(S, kind);
  const r = openCaptureRequest({ member: String(member || 'local'), ...sc, side: def?.midline ? 'midline' : def?.bothSides ? 'both' : side || '', task: romId,
    attemptId: `${romId}:${now}:${Math.random().toString(36).slice(2, 8)}`, device: String(device || 'this-phone').slice(0, 120), model: method === 'sensor' ? 'tilt-v1' : MODEL, method,
    view: def?.view || 'side', setup: kind, protocol: `rom:${romId}:${def?.secs || 0}s`, decisionVersion: versionOf(S), consent: { camera: true, at: now } }, now);
  return r.request ? beginCapture(r.request) : null;
}

/** Check a request against the app as it is now. stop: is a safety hold on? Returns { ok } or { ok: false, why, words }. */
export function checkRequest(S, req, stage, { member = 'local', stop = false, now }) {
  const kind = req?.setup, sc = scopeOf(S, kind), ep = episodeNow(S, kind);
  const blocked = req && ep && limitBlocks(S, req.task, { ep, kind: 'test' }) ? [req.task] : [];
  const c = checkCaptureRequest(req, { member: String(member || 'local'), ...sc, decisionVersion: versionOf(S), stop, consent: true, backgroundedAt, blockedTasks: blocked }, now, stage);
  if (!c.ok) { cancelCapture(req?.attemptId, c.why); return { ...c, words: captureClosedWords(c.why) }; }
  return c;
}

/** Why a recording was not a result, in plain words. It is about the recording, never about the person. */
export function retryWords(run, def, q, r) {
  const why = cameraCaptureWhy(run, def, q, r), tip = q?.issues?.[0] || r?.quality?.reasons?.[0] || r?.issues?.[0] || 'check the camera view and the light.';
  if (why === 'wrong-side' || why === 'not-measured') return r?.issues?.[0] || 'The camera could not read that movement.';
  if (why === 'missing-side') return 'The camera needs to see both sides in the same recording.';
  if (why === 'side-not-stated') return 'Choose which side you are testing, then record again.';
  if (why === 'sensor-only') return 'The camera can\'t see this movement. It is measured with the phone on the limb.';
  return `The recording was not clear enough to read: ${tip} This is about the camera, not about you.`;
}

/** Today's rows as prescriptions: after range, scan and limit rules. rows/changes from js/rehab-range.js adaptExercises. */
export function prescriptions(S, rows, { cond, phaseIndex, doseText, changes, lib }) {
  return resolveRows(rows, { cond, phaseIndex, doseText, changes, lib });
}
export function limitRows(S, rows, kind = 'exercise') { const ep = episodeNow(S, 'plan'); return ep ? narrowRows(S, rows, { ep, kind }) : { rows, paused: [], pauseAll: false, state: 'unchanged', holds: [] }; }
export function testHeld(S, id, { kind = null, lower = false } = {}) { const ep = episodeNow(S, kind); return !!ep && limitBlocks(S, id, { ep, kind: 'test', lower }); }
export function exerciseHeld(S, id) { const ep = episodeNow(S, 'plan'); return !!ep && limitBlocks(S, id, { ep, kind: 'exercise' }); }
export const HELD_TEST = 'This check is on hold because of a limit on your plan. Only a clinician can confirm when to restart.';
export const HELD_EXERCISE = 'This exercise is on hold because of a limit on your plan. Only a clinician can confirm when to restart.';

/** Run the one-time tick-list carry-over for every saved report. */
export function carryScanHolds(S, now) { try { const p = S.rehab?.active, c = p && COND[p.cond]; return migrateScanHolds(S, { area: c?.area || null, injured: p?.injured || null, now }); } catch { return 0; } }

/** Where the plan starts (always the first phase in this build) and the words for "Why this plan?". */
export function planStart(condId, storage) {
  const on = launchFlag('irLaterEntryPreview', storage), s = startFor({ on, condition: condId });
  return { ...s, previewOn: on,
    why: ['The movement check shows how you are moving today. It does not choose your phase.',
      'Every plan starts in phase 1. You move on when you pass that phase\'s checks.',
      'Starting in a later phase needs a clinician\'s reviewed entry rules for this condition. The app has none yet, so it does not offer that.',
      'Camera angles are estimates. A reading does not show how well tissue has healed, the grade of an injury, or that you are ready for sport.'] };
}

/**
 * "How you're moving today": one line per check in the order it was asked. A reading is "about N° today" (or the
 * count, for a timed test); a check that was not done stays plainly "not measured". results: the intake's own list.
 */
export function movingToday(results = [], defs = {}, sideWord = () => '') {
  return results.map(r => { const d = defs[r.test] || {}, n = d.name || r.test, name = `${n}${r.side ? ` (${sideWord(r.side)})` : ''}`;
    if (r.skipped) return { test: r.test, measured: false, text: `${name}: not measured` };
    const one = v => (String(d.unit || '').startsWith('°') ? `about ${Math.round(v)}${d.unit}` : `${Math.round(v * 10) / 10}${d.unit ? ' ' + d.unit : ''}`);
    const txt = r.L != null && r.R != null ? `${one(r.L)} left, ${one(r.R)} right today` : r.value != null && Number.isFinite(r.value) ? `${one(r.value)} today` : null;
    return { test: r.test, measured: txt != null, text: txt == null ? `${name}: not measured` : `${name}: ${txt}` }; });
}
