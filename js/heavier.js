// Clients whose joints carry a lot of extra load (waist 0.6 of height or more; 23 Dec 2026, js/whtr.js). They are at
// more health risk and have the most to gain,
// but the plan has to be one they can keep: joints first, hunger listened to, and breaks planned into a long diet.
// What changes for them (product owner, 2026-11-29: "they need to lose fast but sustainability and their hunger
// hormones should be kept in mind"):
//   1. Training: jumping and other high-impact moves are swapped out, and month one starts with fewer sets
//      (the same reason the running plan starts gentler: the joints carry more load).
//   2. (No "see your doctor first" note: product owner, 2026-11-29. Clients have already spoken to their doctor
//      before they come. The lawyer may still want a line in the terms.)
//   3. A weekly hunger question (asked of everyone who is losing weight). Two hungry weeks in a row: the app offers
//      100 kcal more a day. It never offers less food because someone is not hungry.
//   4. After 12 weeks of dieting, a planned 2-week break at maintenance is offered.
// The pace limits themselves (1.0% of body weight a week, never over 1.5 kg) live in js/goalweight.js.
// PROVISIONAL until the doctor reviews it: the size line (waist 0.6 of height; fallback 30), the 12-week and 2-week numbers and the 100 kcal
// step are sensible defaults, not figures taken from a guideline. Diet-break trials disagree on whether a break
// speeds up fat loss, so the app only says it makes a long diet easier to keep.
// Pure; tested by tests/heavier.test.mjs.
import * as W from './whtr.js';
const DAY = 864e5;
// 23 Dec 2026 (QK: waist to height is the app's body-shape measure). With a current waist on file the line is a waist
// of 0.6 of height or more [J] (js/whtr.js; docs/clinical-review/body-measure.md) and there is one step, 'higher'.
// With no waist the old weight-for-height calculation stays as a silent FALLBACK, so nobody loses the protection:
// 'higher' (30 to 34.9) | 'high' (35 to 39.9) | 'veryHigh' (40+). It is never shown or named to the member.
export const massForHeight = W.massForHeight;
/** null | 'higher' | 'high' | 'veryHigh' */
export function tier(p, now = Date.now()) {
  // 23 Dec 2026 (merge review): either measure switches it on, so a waist reading can add the protection but never remove it.
  const b = massForHeight(p);
  if (b != null && b >= 30) return b < 35 ? 'higher' : b < 40 ? 'high' : 'veryHigh';
  return W.jointLoadHigh(p, now) ? 'higher' : null;
}

/* ---------- 1. Training that is kind to the joints ---------- */
const IMPACT = /\b(jump|jumps|jumping|bound|bounds|bounding|burpee|burpees|hop|hops|hopping|skater|skaters|sprint|sprints|tuck|plyo|depth drop|box jump)\b/i;
/** On unless they switch it off in settings (profile.lowImpact === false), or they come under the size line above. */
export const lowImpactOn = p => tier(p) != null && p?.lowImpact !== false;
export const isImpact = x => !!x && (x.kind === 'plyo' || (IMPACT.test(x.name || '') && !/chin.?tuck/i.test(x.name || ''))); // a chin tuck is a neck exercise, not a tuck jump (30 Dec 2026)
/** The exercise ids to swap out for this client ([] when low-impact is off). */
export function impactIds(lib, p) { return lowImpactOn(p) ? Object.values(lib).filter(isImpact).map(x => x.id) : []; }
export const TRAIN_NOTE = 'Jumps and other high-impact moves are swapped for joint-friendly ones, and your first month starts with fewer sets. You can change this in Me.';

/* ---------- 2. Hunger ---------- */
export const HUNGER = Object.freeze({ ask: 'How hungry have you been this week?', choices: [{ level: 1, label: 'Not hungry' }, { level: 2, label: 'A little' }, { level: 3, label: 'Hungry before meals' }, { level: 4, label: 'Hungry most of the day' }, { level: 5, label: 'Hungry all the time' }] });
export const HUNGER_STEP = 100, HUNGER_MAX = 200; // kcal a day added back per offer, and in total
/** Ask once a week while they are losing weight. log: [{ at, level }] */
export const hungerDue = (log = [], { goal, now = Date.now() } = {}) => goal === 'lose' && !(log.length && now - log[log.length - 1].at < 7 * DAY);
/**
 * What to do with the latest answer.
 * @returns { kind: 'ease'|'tips'|'fine', text, delta?: kcal to add }  (ease only when the last two answers were 4 or 5)
 */
export function hungerAdvice(log = [], { eased = 0 } = {}) {
  const last = log[log.length - 1], prev = log[log.length - 2];
  if (!last) return null;
  if (last.level >= 4 && prev && prev.level >= 4 && last.at - prev.at <= 21 * DAY) {
    if (eased >= HUNGER_MAX) return { kind: 'tips', text: 'Still very hungry, and your food has already gone up. This is one to talk through with QK: message him from the chat.' };
    return { kind: 'ease', delta: HUNGER_STEP, text: `Two hungry weeks in a row. A plan you can keep beats a faster one you can't. Add ${HUNGER_STEP} kcal a day? You will lose a little slower.` };
  }
  if (last.level >= 4) return { kind: 'tips', text: 'That is a hard week. Three things that help most: protein at every meal, vegetables or salad first, and 7 hours of sleep. If next week is the same, I will offer more food.' };
  return { kind: 'fine', text: last.level <= 2 ? 'Good. That is the sign of a pace you can keep.' : 'Hungry before meals is normal while losing weight. Keep going.' };
}

/* ---------- 3. A planned break in a long diet ---------- */
export const BREAK_AFTER_WEEKS = 12, BREAK_WEEKS = 2, BREAK_SNOOZE_WEEKS = 4;
/** @param o { since: when this stretch of dieting began, lastBreakEnd, snoozedAt, onBreakUntil, now } */
export function breakDue({ since, lastBreakEnd = 0, snoozedAt = 0, onBreakUntil = 0, now = Date.now() } = {}) {
  if (!since || onBreakUntil > now) return null;
  const from = Math.max(since, lastBreakEnd), weeks = Math.floor((now - from) / (7 * DAY));
  if (weeks < BREAK_AFTER_WEEKS || (snoozedAt && now - snoozedAt < BREAK_SNOOZE_WEEKS * 7 * DAY)) return null;
  return { weeks, title: `${weeks} weeks of dieting`, text: `You have been eating under your needs for ${weeks} weeks. Take ${BREAK_WEEKS} weeks at maintenance? You eat more, hold your weight, then carry on. A break does not undo your progress; it makes a long diet easier to keep.`, yes: `Start a ${BREAK_WEEKS}-week break`, no: 'Not now' };
}
export const breakUntil = (now = Date.now()) => now + BREAK_WEEKS * 7 * DAY;
// Either record shape (js/phase.js startBreak writes end, older Home breaks wrote until).
const breakEndOf = p => Math.max(+p?.dietBreak?.end || 0, +p?.dietBreak?.until || 0);
export const onBreak = (p, now = Date.now()) => breakEndOf(p) > now;
export const breakLine = (p, now = Date.now()) => (onBreak(p, now) ? `Diet break: eating at maintenance until ${new Date(breakEndOf(p)).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}. Your weight should hold steady.` : '');
