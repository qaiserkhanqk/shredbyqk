// Condition and medicine guards for blood-result suggestions (build brief 23 Dec 2026). Pure.
// A guard is safer-by-default: it can only HOLD a suggestion behind "ask your doctor first" or add a caution line.
// It never adds a suggestion, never changes a medicine, and stays in force even after a rule has been reviewed.
// Every guard is coaching judgement [J]; each is listed for clinical review in docs/clinical-review/bloods.md.
// Declared conditions are read only through js/health-profile.js. Tested by tests/bloods-report-plan.test.mjs.
import { healthFlagsOf } from './health-profile.js';
import { lifeStage } from './lifestage.js';

/**
 * The declared flags the guards read, plus the life stage (23 Dec 2026, female brief, Layer 2). The "Cycle & life stage"
 * card records pregnancy, the months after a birth and breastfeeding in its own place; without this the pregnancy guard
 * only saw the older health tick. Pregnant, postpartum, breastfeeding or the unclear older tick all raise the same
 * `pregnant` guard flag: it only ever HOLDS a suggestion. [J], sign-off: docs/clinical-review/bloods.md §11.
 */
export function guardFlags(S) {
  const flags = new Set(healthFlagsOf(S)), ls = lifeStage(S || {});
  if (ls.pregnant || ls.postpartum || ls.breastfeeding || ls.unclear || flags.has('breastfeeding')) flags.add('pregnant');
  if (S?.profile?.renalReview) flags.add('kidneyResult'); // the saved kidney result waits for a doctor (js/bloodsplan.js syncRenalReview)
  if ([...flags].some(f => /eating|anorex|bulimi/i.test(f))) flags.add('eatingHistory'); // no chip asks this yet; read if it was ever recorded
  return flags;
}

/** Which of the four levers an action belongs to (ids from js/bloods-rules.js). */
export const LEVER_OF = Object.freeze({
  ironFoods: 'food', oilyFish: 'food', lessFried: 'food', fibreFoods: 'food', lessSugar: 'food', vitDFoods: 'food', b12Foods: 'food',
  lighterDay: 'training', deloadCheck: 'training',
  easyCardio: 'movement', walkAfterMeals: 'movement', daylight: 'movement',
  sleepUp: 'recovery', watchFatigue: 'recovery',
});
export const leverOf = c => LEVER_OF[c?.action || c?.id] || (c?.area === 'food' ? 'food' : c?.area === 'training' ? 'training' : c?.area === 'recovery' ? 'recovery' : null);

const SUGAR = ['hba1c', 'glucose', 'tg']; // tg added 27 Dec 2026: it asks for the same "less sugar, move more" changes
/** hold: the suggestion waits behind "ask first". rules/actions: null = every rule or action on those levers. */
export const GUARDS = Object.freeze([
  { id: 'g-pregnant', flags: ['pregnant'], levers: ['food', 'training', 'movement', 'recovery'], rules: null, hold: true,
    text: 'Pregnant or breastfeeding: blood ranges and needs are different. Take this report to your doctor or midwife before changing food or training.' },
  { id: 'g-pregnant-liver', flags: ['pregnant'], levers: ['food'], rules: null, actions: ['ironFoods', 'b12Foods'], hold: true,
    text: 'Leave out kaleji (liver) while pregnant: it is very high in vitamin A. Ask your doctor or midwife about iron and B12.' },
  { id: 'g-kidney', flags: ['kidney'], levers: ['food'], rules: null, hold: true,
    text: 'Kidney condition: food changes need your kidney doctor or dietitian first.' },
  { id: 'g-liver', flags: ['liver'], levers: ['food'], rules: null, hold: true,
    text: 'Liver condition: check food changes with your doctor or dietitian first.' },
  { id: 'g-heart', flags: ['heart', 'bpMeds', 'betaBlockers'], levers: ['training', 'movement'], rules: null, actions: ['easyCardio'], hold: true,
    text: 'Heart or blood pressure condition: agree any new cardio with your doctor first.' },
  { id: 'g-sugar-meds', flags: ['meds', 'diabetes', 'insulin', 'sulfonylurea'], levers: ['food', 'movement'], rules: SUGAR, hold: true,
    text: 'You told us about a regular medicine or diabetes. If you take anything for blood sugar, eating less sugar or moving more can drop your sugar too far: agree changes with your doctor first.' },
  // 27 Dec 2026, added before blood results could change the plan. All [J], all hold only.
  { id: 'g-kidney-result', flags: ['kidneyResult'], levers: ['food'], rules: null, hold: true,
    text: 'Your kidney result needs a doctor to look at it first. Food changes wait until then.' },
  { id: 'g-warfarin', flags: ['warfarin'], levers: ['food'], rules: null, hold: true,
    text: 'You take warfarin: a change in food can change how it works. Ask your doctor or clinic first.' },
  { id: 'g-gout', flags: ['gout'], levers: ['food'], rules: null, actions: ['ironFoods', 'oilyFish', 'b12Foods', 'vitDFoods'], hold: true,
    text: 'You told us about gout: some fish and meat, kaleji above all, can set it off. Ask your doctor first.' },
  { id: 'g-gut', flags: ['gut', 'coeliac', 'ibs'], levers: ['food'], rules: null, actions: ['fibreFoods'], hold: true,
    text: 'You told us about a digestive condition: more oats, daal and beans may not suit you. Ask your doctor or dietitian first.' },
  { id: 'g-eating', flags: ['eatingHistory'], levers: ['food'], rules: null, actions: ['lessFried', 'lessSugar'], hold: true,
    text: 'The app does not suggest cutting foods for you. Talk to your doctor or dietitian.' },
  { id: 'g-sun-meds', flags: ['meds'], levers: ['movement'], rules: null, actions: ['daylight'], hold: true,
    text: 'Some medicines make skin burn more easily. Ask your doctor or pharmacist before more sun.' },
  { id: 'g-meds', flags: ['meds', 'thyroidMeds', 'bpMeds', 'betaBlockers'], levers: ['food', 'training', 'movement', 'recovery'], rules: null, hold: false,
    text: 'Never stop or change a medicine because of this page. Your doctor reads the result with your medicine in mind.' },
  { id: 'g-veg', flags: ['veg'], levers: ['food'], rules: null, actions: ['ironFoods', 'oilyFish', 'b12Foods', 'vitDFoods'], hold: false,
    text: 'You eat vegetarian or vegan: skip the meat and fish options. A dietitian can advise on other sources.' },
]);

/** Guards that apply to one suggestion. flags: a Set from healthFlagsOf. */
export function guardsFor(flags, ruleId, actionId) {
  const lever = LEVER_OF[actionId] || null;
  return GUARDS.filter(g => g.flags.some(f => flags.has(f)) && (!lever || g.levers.includes(lever)) && (!g.rules || g.rules.includes(ruleId)) && (!g.actions || g.actions.includes(actionId)));
}
/** The first holding guard for a suggestion, or null. */
export const holdFor = (flags, ruleId, actionId) => guardsFor(flags, ruleId, actionId).find(g => g.hold) || null;

/**
 * Mark each saved change that a declared condition holds (c.held = guard id), and clear the mark when the condition is
 * no longer declared. Held changes never reach the plan (js/bloodsplan.js applied). Returns true when anything changed.
 */
export function syncHeld(S, w, sampleHold = null) {
  if (!w?.changes) return false;
  const flags = guardFlags(S); let changed = false;
  for (const c of Object.values(w.changes)) {
    if (c.area === 'nudge') continue;
    // 23 Dec 2026 (build 2): the sample's own context can hold a change too (not fasting, unwell, questions not answered).
    const g = holdFor(flags, c.rule, c.action) || (typeof sampleHold === 'function' && sampleHold(c) ? SAMPLE_HOLD : null);
    if (g && c.held !== g.id) { c.held = g.id; changed = true; } else if (!g && c.held) { delete c.held; changed = true; }
  }
  return changed;
}
/** Held by the blood sample's context (js/bloods-context.js), not by a declared condition. */
export const SAMPLE_HOLD = Object.freeze({ id: 'g-sample', text: 'This idea waits for the questions about your blood sample, or for a repeat test.' });
export const guardText = id => (id === SAMPLE_HOLD.id ? SAMPLE_HOLD.text : GUARDS.find(g => g.id === id)?.text || '');
