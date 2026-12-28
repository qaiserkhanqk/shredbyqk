// The rehab guard, wired in (build 2, 23 Dec 2026). js/rehab-guard.js was written on 15 Dec 2026 and never imported:
// the audit (02, finding 1 and 10) asked for it to be wired or retired. This file wires it, COMPLETE, behind a gate.
//
// THE GATE. The guard changes when a programme may move to its next phase. That is clinical flow, so it acts only when
// the physiotherapist's own record in js/rehab-guard.js RULE_SIGNOFF.physio carries a name AND a registration number.
// Today both are null, so `acting` is false and the rehab screens behave exactly as they did before this file:
// nothing is held, nothing is added, no line is shown. The app never fills that record. One edit by QK, with the
// physiotherapist's real details, switches the guard on.
//
// WHAT IT DOES WHEN ACTING. It can only HOLD a phase change that the existing checklist (js/rehab.js evaluatePhase,
// advanceBlock) would have allowed. It never moves anyone on, never lifts a restriction, never ticks a criterion and
// never signs anyone off for sport. In order (js/rehab-guard.js progressionGuard, most protective first):
//   1. an open warning sign                          → no phase change; the safety wording is shown
//   2. a surgeon's restriction still in force        → no phase change; only the surgeon or physio lifts it
//   3. pain during the last session more than 1 point above the session before → hold, even if range looks better
//   4. no pain answer for the last two sessions      → check in first
//   5. this phase has a range goal that was passed between the last two readings, and those two do not differ by more
//      than the measurement can tell apart (js/assess.js MEASURE_ERROR, signed-off margins only), or were measured in
//      different ways → hold: "we can't say your range changed yet". Measure again the same way.
// Step 5 never applies when the goal was already met before the last reading, or when no range goal is set.
// Every threshold is the guard's own, already in docs/clinical-review. Pure: no DOM, storage or clock.
// Tested in tests/rehab-progress.test.mjs.
import { progressionGuard, compareReadings, repoMargins, RULE_SIGNOFF } from './rehab-guard.js';
import { checkinDays } from './rehab.js';

/** Is the physiotherapist's own record filled? A name and a registration number, both real text. Never set here. */
export const physioRecordFilled = (signoff = RULE_SIGNOFF) => {
  const p = signoff?.physio || {}, text = v => typeof v === 'string' && v.trim().length >= 2;
  return signoff?.active === true && text(p.name) && text(p.registration);
};

/** The range test a phase's own checklist names (the first one), or null. */
export const phaseRangeGoal = phase => (phase?.criteria || []).find(k => k && typeof k.test === 'string' && k.type === 'test' && !k.advisory && Number.isFinite(+k.v)) ?? null;
export const phaseRangeTest = phase => phaseRangeGoal(phase)?.test ?? null;
const meets = (goal, v) => (goal.op === '>=' ? +v >= goal.v : +v <= goal.v);

/** The last two readings of one test on the plan's side, oldest first, with a value. */
function lastTwo(plan, test) {
  const rs = (plan?.tests || []).filter(t => t?.test === test && t.value != null && Number.isFinite(+t.value) && (t.side ?? null) === (plan.injured ?? t.side ?? null));
  return rs.slice(-2);
}

/**
 * What the guard reads from a saved programme. Nothing is invented: a missing answer stays missing.
 * @param plan  S.rehab.active   @param cond its condition (js/rehab.js COND)   @param o { flagOpen: boolean, flagLevel }
 */
export function guardInputs(plan, cond, { flagOpen = false, flagLevel = 'assess' } = {}) {
  const phase = cond?.phases?.[plan?.phase], goal = phaseRangeGoal(phase), test = goal?.test ?? null, two = test ? lastTwo(plan, test) : [];
  // The range step matters only when the goal was passed between the last two readings: the earlier one short of it,
  // the latest one over it. Then the question is real: is that step bigger than the measurement can tell apart?
  const crossed = two.length === 2 && !meets(goal, two[0].value) && meets(goal, two[1].value);
  const days = checkinDays(plan?.checkins || [], plan?.phaseStartedAt || 0).slice(-2);
  const symptoms = days.length >= 2 ? { now: days[1].during, before: days[0].during } : { now: days[0]?.during ?? null, before: null };
  let rangeChange = null;
  if (two.length === 2) { const method = two[1].method || 'camera'; rangeChange = compareReadings(two[0], two[1], { margins: repoMargins(method) }); }
  // A surgeon's restriction entered in clinician mode protects until a clinician clears it (plan.restrictions.cleared).
  // A surgeon's restriction entered in clinician mode protects until a clinician approves leaving THIS phase in
  // clinician mode (plan.approval.phase, the same record js/rehab.js advanceBlock reads). The app never clears it.
  const ok = !!(plan?.approval && plan.approval.phase === plan.phase);
  const restrictions = plan?.restrictions ? [{ id: 'surgeon', label: 'your surgeon\'s restrictions', active: !ok, clearedBy: ok ? 'clinician' : null }] : [];
  return { test, hasRangeGoal: !!test, readings: two.length, crossed, rangeChange, symptoms, restrictions, redFlag: flagOpen ? flagLevel : null };
}

/**
 * May this programme move to its next phase, as far as the guard is concerned?
 * @returns { acting, hold, route, message, shadow }
 *   acting  false until the physiotherapist's record is filled: then hold is ALWAYS false and message ''.
 *   hold    true when the guard stops a phase change the checklist allowed.
 *   shadow  the decision the guard would make (kept for the tests and the review document; never shown when not acting).
 */
export function progressGate(plan, cond, o = {}) {
  const signoff = o.signoff || RULE_SIGNOFF, acting = physioRecordFilled(signoff);
  let shadow = null;
  try {
    const g = guardInputs(plan, cond, o);
    // The decision is always worked out as if signed, so the tests and the review document can show it (shadow).
    // Whether it may ACT is the separate question answered by `acting` above, from the physiotherapist's record only.
    const d = progressionGuard({ rangeChange: g.rangeChange, symptoms: g.symptoms, restrictions: g.restrictions, redFlag: g.redFlag, rule: { signedOff: true } });
    // Step 5 only where the phase names a range goal and two comparable readings exist; otherwise range is no reason to hold.
    const rangeStep = d.route === 'hold' && !/symptoms are worse/i.test(d.message);
    const applies = !(rangeStep && !g.crossed);
    shadow = { ...d, inputs: g, rangeStep, hold: !d.allowed && applies };
  } catch { shadow = null; } // a guard error never blocks or allows anything: the existing checklist stands
  if (!acting || !shadow) return { acting, hold: false, route: null, message: '', shadow };
  const next = !shadow.hold ? '' : shadow.rangeStep ? (shadow.inputs.rangeChange?.label === 'no-label' ? ' Measure it with the phone on the limb, or ask your physio to measure it.' : ' Measure it again, the same way as last time.') : '';
  return { acting, hold: shadow.hold, route: shadow.hold ? shadow.route : null, message: shadow.hold ? shadow.message + next : '', shadow };
}

/** The existing rule and the guard together: the button shows only when both agree. `canAdvance` is js/rehab.js's answer. */
export const mayAdvance = (canAdvance, gate) => !!canAdvance && !(gate?.acting && gate.hold);

/** One line for the regulator file: is the guard acting, and why not. */
export const gateStatus = (signoff = RULE_SIGNOFF) => (physioRecordFilled(signoff)
  ? 'Acting: the physiotherapist\'s name and registration are recorded.'
  : `Not acting: the physiotherapist's name and registration are not recorded in js/rehab-guard.js RULE_SIGNOFF.physio. The owner sign-off alone does not switch this on.`);

/* ---------- When to see the physio (always shown; not gated: it only sends people to a person) ---------- */
/** Plain reasons to see a physiotherapist or doctor, from what the programme already knows. Never a clearance. */
export function seePhysioWhen(plan, cond, { flagOpen = false, review = false } = {}) {
  const out = [];
  if (flagOpen) out.push('A warning sign is open. See a physio or doctor before doing more.');
  if (plan?.paused) out.push('Your programme is paused. A physio or doctor can restart it.');
  if (review) out.push('Your last 2 sessions were flare-ups. Ask a physio to review the plan.');
  const last = cond?.phases ? plan?.phase === cond.phases.length - 1 : false;
  out.push(last ? 'Before you go back to sport or heavy work, see a physio. The app cannot clear you for sport.' : 'The app cannot clear you for sport. A physio decides that, after seeing you move.');
  out.push('See a physio if pain is getting worse week by week, or it is not getting better.');
  return out;
}
export const NO_CLEARANCE = 'The app never signs you off for sport. Only a physio or doctor who has seen you can.';
