// What the rest of the app may read from Cycle. ONE rule, in this file only (QK, 29 Dec 2026).
//
//   'off'        she has not agreed to Cycle, or withdrew it: nothing
//   'safety'     she said no to "Use Cycle for my plan": three yes/no answers, for the safety checks only: pregnant,
//                breastfeeding, recovering after a birth. No phase, date, symptom, fertile day, contraception, trying for
//                a baby, week of pregnancy or anything else. (QK first said "Only pregnancy", then widened it the same day.)
//   'all'        she said yes, or was never asked: as before
//
// Every function of js/cycle/ui.js that gives something to another page is listed in READERS and goes through share().
// tests/cycle-outside.test.mjs fails when a new one is not listed, or when a page outside Cycle opens the store itself.
// Pure: no storage, no DOM.
import { hasConsent, planPermission } from './model.js';
import { statusOf } from './status.js';

/** name: [who reads it, what they get after a no when one of the three answers is yes]. None of the three: nothing. */
export const READERS = Object.freeze({
  careToday: ['Training card, Food line, hungry-days hold, Twin, today\'s decision', 'nothing'],
  careAccess: ['the same', 'nothing: reads as off'],
  conditionsSaid: ['Food, supplement, skin and hair checks: PMOS and thyroid she told Cycle', 'nothing'],
  energyCard: ['Training: easier day', 'nothing'],
  pregnancyWeekToday: ['Training: limits by week', 'nothing: the general pregnancy limits apply, through the life stage'],
  homeSummary: ['Home: Cycle card', 'the words "Open Cycle"'],
  morningInfo: ['Home: morning questions', 'nothing'],
  cycleTagsFor: ['Skin check and skin routine patterns', 'nothing'],
  hormoneInputs: ['Hormones on Bloods, today\'s decision, Food and supplement checks, Bloods plan, Skin', 'the three yes/no answers, and nothing else'],
  periodStartsForHair: ['Hair patterns, weigh-ins, the day of a blood test', 'nothing'],
});

export const outsideLevel = s => (!s || !hasConsent(s) ? 'off' : planPermission(s) === 'no' ? 'safety' : 'all');
/** Said by her on any of Cycle's own questions. Never worked out from a log. Used after a yes as well as after a no.
 *  Breastfeeding alone is not a recent birth (js/cycle/status.js): the breastfeeding chip also sets situation.postpartum,
 *  so that tick counts as a birth only without the chip, or when she started postpartum mode with a birth date. */
export function safetySaid(s) {
  const a = new Set(s?.setup?.affects || []), sit = s?.situation || {}, pregnant = a.has('pregnant') || !!sit.pregnant, breastfeeding = a.has('breastfeeding');
  return { pregnant, breastfeeding, postpartum: a.has('recentBaby') || (!pregnant && (!!s?.postpartum || (!!sit.postpartum && !breastfeeding))) };
}
const anySafety = s => Object.values(safetySaid(s)).some(Boolean);

/** The one door. full, safety and off are functions, so nothing private is even worked out when it may not be read. */
export function share(name, s, { full, safety = () => null, off = () => null }) {
  if (!Object.hasOwn(READERS, name)) throw new Error(`cycle reader not listed: ${name}`);
  const level = outsideLevel(s);
  return level === 'off' ? off() : level === 'safety' ? (anySafety(s) ? safety(s) : null) : full(s);
}
/** hormoneInputs after a no: a status made from the three answers alone, so nothing else she told Cycle can show in it. */
export function safetyOnly(s, today) {
  const x = safetySaid(s), status = statusOf({ affects: [x.pregnant && 'pregnant', x.breastfeeding && 'breastfeeding', x.postpartum && 'recentBaby'].filter(Boolean) }, { starts: [], today });
  return { starts: [], lh: {}, symptoms: {}, training: {}, status, declared: status, setup: null, phase: null };
}
/** What goes to the plan's life stage after a no (js/app.js onLifeStage): the three answers, each a yes or a no,
 *  so an ending is passed on as one (js/lifestage.js openChange) and nothing else is. */
export function stageAfterNo(s) {
  const x = safetySaid(s);
  return { permission: 'no', breastfeeding: x.breastfeeding, urgent: false, stage: x };
}
