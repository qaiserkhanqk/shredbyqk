// The one switch for "blood results change the plan" (owner decision, 27 Dec 2026). Pure; no DOM, no storage.
//
// TO TURN IT ALL OFF: set `on: false` below. That is the only edit needed. Everything that decides whether a blood
// result may change training, meals or today's notes asks switchAllows() here, through js/bloodsplan.js.
//
// What this records, and what it does not: the app's owner (QK) states that signed pages are held offline. This file
// does not know who signed, when, or which rules a page covers, so it says none of that. It is not a clinical review
// record. That is REVIEWED in js/bloods-rules.js, which stays empty, and no screen may say "reviewed" because of this
// switch. Discussion points about which tests to ask for (js/bloods-tests.js) do not read this switch.
import { RULE, ruleApproved } from './bloods-rules.js';

export const BLOOD_PLAN_SWITCH = Object.freeze({
  on: true,
  statement: 'QK states signed pages are held offline',
  stated: '2026-12-27',
});

/**
 * Left off even while the switch is on, because the check on 27 Dec 2026 found the idea unsafe or not supported by its
 * source. Key: 'rule' (the whole rule) or 'rule:action'. The member is not shown these. The full table, with links, is
 * in docs/clinical-review/bloods-switch.md. An entry comes off this list only when its reason has been answered.
 */
export const LEFT_OFF = Object.freeze({
  'hb:ironFoods': 'Low haemoglobin has many causes. With thalassaemia or iron overload, more iron can harm, and a doctor has to find the cause first (BSG 2021, PMID 34497146).',
  'ldl:oilyFish': 'Oily fish did not change LDL in the pooled trials (PMID 28992469).',
  'hdl:lessFried': 'No source shows that eating less fried food raises HDL. Cutting saturated fat can lower HDL as well as LDL (PMID 12716665).',
  'hdl:easyCardio': 'HDL rose in trials from about 120 minutes a week (PMID 17533202). Two easy sessions here add about 40.',
  'tg:lessFried': 'Swapping fat for carbohydrate raised triglycerides in the pooled trials (PMID 12716665), so this could work against the aim.',
  crp: 'The source for these bands reads CRP from two samples two weeks apart (PMID 12551878). The rule acts on one sample.',
});

export const isOn = (sw = BLOOD_PLAN_SWITCH) => sw?.on === true;
/** Why this idea is left off, or null. */
export const leftOff = (rule, action) => LEFT_OFF[rule] || LEFT_OFF[`${rule}:${action}`] || null;
/** Marks an agreement as given while blood results could change the plan. Older "notes" carry no mark. */
export const agreedMark = (sw = BLOOD_PLAN_SWITCH) => (isOn(sw) ? `switch-${sw.stated}` : null);
/** May this rule's action change the plan? Off = nothing may, whatever else is recorded. */
export function switchAllows(rule, action, sw = BLOOD_PLAN_SWITCH) {
  if (!isOn(sw) || !RULE[rule] || RULE[rule].privateReview) return false;
  return !leftOff(rule, action) || ruleApproved(rule);
}
