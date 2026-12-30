// The weekly check-in, explained in one line (23 Dec 2026, build 2: nutrition). Pure: no DOM, no storage.
//
// js/adapt.js decides; this file only SAYS what the decision was read from, which safety rules are holding the target,
// and what to say after a missed check-in. It never changes a target, an offer or a guard. No calorie number appears in
// any line here, so every line also works in calorie-free mode (js/nocal.js).
//
// Why: MacroFactor shows what moved the target. Shred's check-in gave a paragraph and a button; the reason was inside
// the paragraph. One short line under the title names the inputs: the 14-day weight trend, how many days were logged,
// and whether the burn estimate was used.
import { DEFAULT_CUT_MAX_KCAL } from './nutrition-targets.js';

const DAY = 864e5;
const kgText = kg => (kg <= -0.05 ? `down ${Math.abs(kg)} kg` : kg >= 0.05 ? `up ${kg} kg` : 'steady');
const logged = n => (n == null ? '' : `${Math.min(14, n)} of 14 days fully logged`);
// What each decision was read from. `t` = the trend words, `l` = the logged-days words.
const WHY = {
  more: () => 'two weeks of weigh-ins are needed before the app reads a trend.',
  settle: () => 'last week\'s change needs about two weeks to show on the scale.',
  check: () => 'the scale moved more than a body does in two weeks.',
  unusual: () => 'you marked this week as not a normal one, so it is not read.',
  ramadan: () => 'in Ramadan the scale follows water and meal times, so targets stay.',
  cycle: () => 'the days before a period can read high, so targets stay.',
  'rough-week': (t) => `your 14-day trend is ${t}, and sleep or mornings were rough.`,
  'strength-drop': (t) => `your 14-day trend is ${t}, and your lifts dipped.`,
  'over-target': t => `your 14-day trend is ${t}, and your log sits above your target.`,
  'under-target': t => `your 14-day trend is ${t}, and your log sits under your target.`,
};
/**
 * One line for under the check-in title, or '' when there is nothing to explain (kind "weigh").
 * ctx: { loggedDays (of the last 14, or null), usedBurn (bool) }.
 */
export function reasonLine(decision, { loggedDays = null, usedBurn = false } = {}) {
  if (decision?.coachSteady) return ''; // its message says all there is: no change of last week's is being waited for
  if (!decision || decision.kind === 'weigh') return '';
  const kg = decision.change?.kg, t = kg == null ? 'not clear yet' : kgText(kg), l = logged(loggedDays);
  const f = WHY[decision.kind];
  const body = f ? f(t, l) : `your 14-day weight trend is ${t}${l ? `, with ${l}` : ''}${usedBurn ? ', and your burn estimate' : ''}.`;
  return `Why: ${body}`;
}

/**
 * The safety rules holding the target right now, in plain words: [{ id, text }].
 * target: js/nutrition.js targets(profile). Each is read from the target itself, never re-worked-out here.
 */
export function guardsHolding(target, decision = null) {
  const out = [];
  if (!target) return out;
  if (target.held) out.push({ id: 'held', text: target.held === 'hunger' ? 'Your cut is paused for a few days. Your usual plan comes back by itself.' : 'No cut for now. Your details mean the app keeps you at maintenance.' });
  if (target.condHeld) out.push({ id: 'condition', text: 'The cut stays small because of a medicine or condition you told us about.' });
  if (!target.held && !target.onBreak && target.kcal <= target.floor) out.push({ id: 'floor', text: target.eaFloor >= target.floor && target.eaFloor > 0 ? 'Your target sits on the energy floor. The app does not plan less than your training needs.' : 'Your target sits on the safety floor. The app will not go lower.' });
  if (target.onBreak) out.push({ id: 'break', text: 'You are on a diet break, so the target is at maintenance.' });
  if (decision?.kind === 'cycle' && target.held !== 'hunger') out.push({ id: 'cycle', text: 'Cycle hold: no change is offered on the days before a period.' });
  if (decision?.kind === 'ramadan') out.push({ id: 'ramadan', text: 'Ramadan hold: no cut is offered while fasting.' });
  return out;
}
/** The standing limits, for the "Why?" fold. Sentences only; the numbers are the app's own constants. */
export function limitsText({ noCal = false } = {}) {
  return [
    noCal ? 'A planned cut is capped. The app never plans a bigger daily gap than its limit.' : `A planned cut is never more than ${DEFAULT_CUT_MAX_KCAL} kcal a day under your burn.`,
    noCal ? 'One check-in moves the target by a small step only.' : 'One check-in moves the target by 300 kcal at most, and check-ins together by 600 kcal at most.',
    'Eating less is only offered when at least 7 of the last 14 days are logged.',
    'Pregnancy, breastfeeding, under-18s and some medicines switch the cut off or keep it small.',
  ];
}

/* ---------- a missed check-in ---------- */
/**
 * Whole check-ins missed since the last one: 0 when on time. weights sorted or not; adapt = S.food.adapt.
 * A check-in is "missed" once it is more than 7 days overdue.
 */
export function missedCheckins(weights = [], adapt = {}, now = Date.now()) {
  const last = Math.max(adapt.lastAt || 0, ...((weights || []).map(w => +w.at || 0)));
  if (!last) return 0;
  return Math.max(0, Math.floor((now - last) / (7 * DAY)) - 1);
}
/** The line for the weigh-in card after a gap, or ''. Kind by design: no streaks, no catching up. */
export function welcomeBack(weights = [], adapt = {}, now = Date.now()) {
  const n = missedCheckins(weights, adapt, now);
  if (n < 1) return '';
  return `${n === 1 ? 'You missed a check-in' : `It has been about ${n + 1} weeks since your last weigh-in`}. Nothing to catch up on. Your targets stayed the same. Weigh in tomorrow morning and we carry on from there.`;
}
/** A plateau, said kindly: true for the kinds where the scale is flat on a cut. */
export const isPlateau = d => !!d && ['stalled', 'over-target', 'rough-week'].includes(d.kind);
export const PLATEAU_LINE = 'A pause is normal on a cut. It is not a failure, and no cut is added without your say.';
