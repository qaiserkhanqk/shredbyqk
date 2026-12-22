// One answer to "is anything holding this rehab programme back right now?" (five-star build-out, rehab, 22 Dec 2026).
//
// Reproduced before this file: a programme paused by a stop rule ("Stop: something feels wrong", a "no" on a stop-rule
// self-check, a warning sign at the weekly check-in) showed "Programme paused … see your physio or doctor before doing
// more" BELOW the exercise list, and the list above it still opened every exercise with one tap. The pause was right;
// the screen did not let it win. Home, the board and the reminders already ask js/activity-gate.js; the rehab screen
// itself had no single answer.
//
// This file adds NO clinical rule, threshold or wording. It only reads the records the reviewed rules already keep and
// puts them in one fixed order, most protective first, so every part of the rehab screen can ask the same question:
//   paused       plan.paused (js/rehab.js pauseForFlag, recordSelfCheck stop rule): cleared only by a clinician
//   scan-stop    the scan tick-list says stop (js/rehab-scan-rules.js decide; passed in, null unless that switch is on)
//   warning      an emergency or urgent warning sign that is still open (js/rehab-flow.js flagOpen / openWarning)
//   restrictions after surgery or a fracture, the surgeon's restrictions are not entered yet (js/rehab.js advanceBlock)
//   review       two flare-up sessions in a row (js/rehab.js needsReview)
//   ease         the last check-in was a flare-up (js/rehab.js painLight 'red')
// `stop: true` means the app offers no exercise at all (the existing rule for a pause and a scan stop). The others keep
// the exercises available, as the reviewed flow already does, but the advice leads and Start is not the main action.
// Pure: no DOM, no storage, no clock (pass `now`). Tested by tests/rehab-stop.test.mjs.
import { COND, needsReview, advanceBlock, isSurgeonLed, painLight, isQuota, checkinDays } from './rehab.js';
import { flagOpen, openWarning, flagBanner } from './rehab-flow.js';

export const HOLD_ORDER = Object.freeze(['paused', 'scan-stop', 'warning', 'restrictions', 'review', 'ease']);
/** Holds under which no exercise is offered. */
export const STOP_HOLDS = Object.freeze(['paused', 'scan-stop']);

// Wording below is copied from the screens that already show it (js/app.js renderRehabDashboard, js/activity-gate.js
// GATE_TEXT.warning, js/rehab-scan-ui.js noticeHtml), so the same hold never reads two ways.
const PAUSED_TAIL = 'See your physio or doctor before doing more. They can restart it in Clinician mode.';
const WARNING_ADVICE = 'Our advice: get this checked before you exercise.';
const REVIEW_TEXT = 'Your last 2 sessions were flare-ups. Ease off to the exercises that don\'t flare it, and ask a physiotherapist to review the plan before you progress.';

/** The last check-in day's traffic light for a plan, by the programme's own pain rule. Null with no check-in. */
export function lastLight(plan, cond = COND[plan?.cond]) {
  if (!plan || !cond) return null;
  const k = checkinDays((plan.checkins || []).filter(x => x && Number.isFinite(x.during))).slice(-1)[0];
  if (!k) return null;
  return painLight({ ...k, usualMorning: plan.usualMorning ?? null }, plan.painLimit ?? cond.painLimit, { quota: isQuota(cond, plan) });
}

/**
 * Every hold on the person's rehab, most protective first. S: the app state (S.rehab). scan: the scan decision, or null.
 * Returns [{ id, stop, level, title, text }]. An unknown programme id returns one 'paused'-style stop (fail safe).
 */
export function rehabHolds(S = {}, { scan = null } = {}) {
  const p = S.rehab?.active || null, c = p ? COND[p.cond] : null, out = [];
  if (p && !c) return [{ id: 'paused', stop: true, level: 'assess', title: 'This programme can\'t be opened', text: 'This version of the app does not know this programme, so it shows no exercises for it. Your records are kept.' }];
  if (p?.paused) out.push({ id: 'paused', stop: true, level: p.paused.level || 'assess', title: 'Programme paused', text: `${p.paused.reason || 'A safety check stopped the programme.'} ${PAUSED_TAIL}` });
  if (p && scan?.stop) out.push({ id: 'scan-stop', stop: true, level: scan.stop.level || 'assess', title: 'See a physio or doctor first', text: `${scan.stop.why || ''} The exercises are hidden until a clinician reads your report.`.trim() });
  const w = openWarning(S);
  if (w) { const b = flagBanner(w, at => new Date(at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }));
    out.push({ id: 'warning', stop: false, level: w.level, title: b.title, text: WARNING_ADVICE }); }
  if (p && c) {
    if (isSurgeonLed(c, p) && !p.restrictions) out.push({ id: 'restrictions', stop: false, level: 'assess', title: 'Your surgeon\'s restrictions come first', text: advanceBlock(p) || '' });
    if (needsReview(c, p)) out.push({ id: 'review', stop: false, level: 'assess', title: 'Get your plan reviewed by a physio', text: REVIEW_TEXT });
    else { const l = lastLight(p, c); if (l?.light === 'red') out.push({ id: 'ease', stop: false, level: null, title: 'Ease off next session', text: l.advice }); }
  }
  return out.sort((a, b) => HOLD_ORDER.indexOf(a.id) - HOLD_ORDER.indexOf(b.id));
}

/** The one hold that leads the screen, or null. */
export const topHold = (S, opts) => rehabHolds(S, opts)[0] || null;

/** May the app offer today's exercises at all? False with no programme, an unknown programme, a pause or a scan stop. */
export function sessionOffered(S = {}, opts = {}) {
  const p = S.rehab?.active;
  if (!p || !COND[p.cond]) return false;
  return !rehabHolds(S, opts).some(h => h.stop);
}

/** May "Start" be the main (filled) action? Only with no hold at all: any hold puts its advice first. */
export const startIsMain = (S, opts) => sessionOffered(S, opts) && !rehabHolds(S, opts).length;

/** Is the open warning one the programme itself carries (so its own banner already shows the detail)? */
export const warningOnPlan = S => flagOpen(S?.rehab?.active?.flagAck);
