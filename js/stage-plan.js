// Life-stage plan paths (QK female brief, 23 Dec 2026). Pure: no DOM, storage or clock.
// Tests: tests/stage-resolver.test.mjs, tests/female-acceptance.test.mjs. Sign-off sheets: docs/clinical-review/life-stage.md.
//
// Two things live here, and they are kept apart on purpose:
//   dayPlan()      the LIVE card on Home. It uses safer-tier rules only (js/stage-resolver.js): her own plan with the
//                  swaps already made, one easier option, the reason in one sentence, and urgent help first. It never
//                  adds load, never reads a predicted cycle phase and never invents a hormone or readiness number.
//   previewWeek()  PREVIEW ONLY. The fuller prenatal, postnatal, lactation, menstrual, midlife and preconception
//                  content written for the clinician to review. Every item names its unsigned rule. Nothing from a
//                  preview reaches the live plan until that rule version is signed (ruleApproved). The report and the
//                  tests print previews; the app's screens do not.
import { resolve, ruleKey } from './stage-resolver.js';
import { cardOf, feelToday, lighterWeekOn, patternOffer, askHelped } from './lifestage-card.js';

export { PLAN_VERSION } from './stage-plan-version.js';

/** The prompts a life stage pauses, in plain words (shown on the card, so she can see exactly what stopped). */
export function pausedList(r, S) {
  const x = r.restrictions, out = [], losing = /lose|fat/i.test(String(S?.profile?.goal || '') + String(S?.profile?.dietGoal || ''));
  if (x.noCalorieCut) out.push(losing ? 'Your calorie cut and weight-loss target' : 'Calorie cuts');
  if (x.noImpact) out.push(x.noRun ? 'Running, jumping and interval sessions' : 'Jumping and all-out intervals');
  if (x.noMaxTest) out.push('All-out tests');
  if (x.noFastingPrompt) out.push('The app\'s fasting plan');
  if (x.supplementsFoodOnly) out.push('Supplement doses');
  if (x.pauseCycleForecast) out.push('Period and ovulation estimates');
  if (x.noCycleTimedTest) out.push('Cycle-timed blood test reminders');
  return out;
}
const A = (text, act = null) => ({ text, act });
/**
 * Today's card. ctx: { day: 'YYYY-MM-DD', now, session: { planned: boolean } | null, checkedIn: boolean (a morning
 * check-in already answered today: the feel question is not asked twice) }.
 * @returns null (nothing to show) | { urgent, action, alt, reason, paused, ask, offer, helped, lighter, rules, hash }
 */
export function dayPlan(S, ctx = {}) {
  const r = resolve(S, { now: ctx.now }), c = cardOf(S), st = r.stages, x = r.restrictions;
  const staged = st.pregnant || st.unclear || st.postpartum || st.breastfeeding || st.trying || st.perimenopause || st.menopause || !!r.pattern;
  if (!staged || r.minor) return null;
  const permitted = !!c?.consent?.plan, feel = permitted ? feelToday(S, ctx.day) : null, planned = !!ctx.session?.planned;
  const base = { rules: r.rules.map(ruleKey), hash: r.hash, reason: r.reason, paused: pausedList(r, S), lighter: permitted && lighterWeekOn(S, ctx.day),
    offer: permitted ? patternOffer(S, ctx.day) : null, helped: permitted && askHelped(S, ctx.day) };
  // 1. Urgent first: no workout, food or product prompt sits beside it.
  if (feel === 'wrong') return { ...base, urgent: true, ask: false, action: A('Check the warning signs now. If one fits, get medical help now.', 'urgent'), alt: null, offer: null, helped: false,
    paused: ['Workout, food and product prompts for today'], reason: 'You said something feels wrong, so help comes first today.' };
  // Training is off for a safety reason, and Home already says so: no "Your plan today, as usual" under it (30 Dec 2026).
  if (ctx.held) return null;
  // The feel question is asked only where the answer can change today: a session is planned, or a stage holds part
  // of the plan. Never twice: a morning check-in already answered today counts.
  const canChange = planned || x.moderateLoad || x.careLimit;
  const ask = permitted && canChange && !feel && !ctx.checkedIn;
  const easier = feel === 'easier' || base.lighter;
  // 2. Her care team's own limits.
  if (x.careLimit) return { ...base, urgent: false, ask, action: A('Do only what your care team said is fine today.'), alt: A('A few slow breaths, if you like.', 'calm') };
  // 3. Safer-tier life-stage rules: her own session with the swaps, or something easier. Nothing is added.
  let action, alt;
  if (st.pregnant || st.unclear) {
    action = planned ? (easier ? A('A shorter session today, with the swaps already made.', 'shorter') : A('Your session today, with the swaps already made.', 'train')) : A('An easy walk today, if you feel up to it.');
    alt = planned ? A('Or an easy walk at a pace where you can talk. Rest counts too.') : A('Rest counts too.');
  } else if (st.postpartum) {
    const back = r.ready.ok;
    action = planned ? (easier ? A('A shorter session today. Heavy sets stay out.', 'shorter') : A(back ? 'Your session today. Heavy sets stay out while you recover.' : 'Your session today, without running, jumping or heavy sets.', 'train')) : A('A gentle walk today, if it feels fine.');
    alt = planned ? A('Or a gentle walk. Rest counts too.') : A('Rest counts too.');
  } else {
    action = planned ? (easier ? A('A shorter session today.', 'shorter') : A('Your plan today, as usual.', 'train')) : A('Your plan today, as usual.');
    alt = planned && !easier ? A('Or a shorter session, if today is a hard day.', 'shorter') : A('Rest counts too.');
  }
  return { ...base, urgent: false, ask, action, alt };
}

// The clinician previews (previewWeek, nextWeek, PATHS) live in js/stage-preview.js: not member text and
// never drawn by a screen. Re-exported here so tests and the report have one door.
export { PATHS, previewWeek, nextWeek } from './stage-preview.js';
