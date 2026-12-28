// One date-aware calorie target and one "eaten / left" figure for every reader (21 Dec 2026, QK 4.7 brief Batch 1
// item 4). Reproduced on 2b12b641: the food screen (js/food.js dayT) gave 2,280 kcal on a training day, but Ask Muhammad
// (js/askqk.js mealAnswer) and the voice/chat food line (js/food.js chatFoodToday → js/assist.js) used the plain base
// target (no training-day, bigger-meal or event change), so 2,280 − 650 = 1,630 on one screen and another number on the
// next; none of the three checked "Hide calories", so a person who chose no calorie numbers still heard and read them.
// The training-day change also fired on ANY set that day (a single warm-up included).
//
// Rules:
//   • A training day is a SCHEDULED day (plan weekday) or a day with a COMPLETED session (js/evidence.js planDayFacts).
//     The two are kept apart in the result (scheduled, completed). A warm-up or an unfinished set is neither.
//   • The target for a date is worked out for THAT date (its weekday, its events, its bigger-meal day). The app keeps no
//     record of an old day's target, so a past date's target is marked estimated: readers say so (or, like the
//     Training screen's day figures, show none). A future date: the planned target, nothing eaten.
//   • Calorie visibility is applied FIRST: when calories are hidden, no calorie number is returned at all, so no text,
//     label or speech can be built from one.
// Pure: no DOM; pass `now`.
import { targets, dayTotals } from './nutrition.js';
import { dayTargets, dayKey } from './foodplus.js';
import { planDayFacts } from './evidence.js';
import { on as noCalOn } from './nocal.js';
import { carbsForTraining } from './nutrition-targets.js';
import { foodFlags } from './nutrition-conditions.js';

const keyNoon = k => Date.parse(k + 'T12:00');
/** { scheduled, completed } for a date: the plan's weekday, and a finished session that day (not a warm-up or a set). */
export function trainingDay(S = {}, key, now = Date.now()) {
  const planned = S.plan?.days || [], scheduled = planned.includes(new Date(keyNoon(key)).getDay());
  let completed = false;
  try { completed = planDayFacts(S, key, { now }).status === 'completed'; } catch { completed = false; }
  return { scheduled, completed };
}
/** The calorie target for a date (YYYY-MM-DD), the same one the Food screen shows; null without body details. */
export function targetOn(S = {}, key, now = Date.now()) {
  const p = S.profile || {}, base = targets(p); if (!base) return null;
  const td = trainingDay(S, key, now), planned = S.plan?.days || [], today = dayKey(now);
  const t = dayTargets(base, { k: key, today, trainDay: td.scheduled || td.completed, n: planned.length || +p.trainDays || 3,
    trainShift: p.trainShift === 'on', events: S.food?.events || [], style: base.style, bigDays: p.bigDays || [], bigExtra: p.bigExtra || 300 });
  if (!t) return null;
  // 23 Dec 2026 (audit 03 finding 2): carbohydrate follows the training load and the day type, inside the same calories
  // (js/nutrition-targets.js; ACSM 2016, PMID 26891166). Diabetes: kept the same every day (ADA 2026 Rec 5.28).
  const flags = foodFlags(S), sessions = planned.length || +p.trainDays || 0;
  const c = t.onBreak || t.held || t.proteinHeld ? t : carbsForTraining(t, { weightKg: +p.weightKg, heightCm: +p.heightCm, waistCm: p.waistCm, waistAt: p.waistAt, healthFlags: p.healthFlags, pregnant: p.pregnant, sessions, minutes: +p.sessionMin || 60, trainDay: td.scheduled || td.completed, style: base.style, steady: flags.has('diabetes') });
  return { ...c, scheduled: td.scheduled, completed: td.completed, estimated: key < today };
}
/**
 * The figures for one date, after the visibility choice: { key, visible, eaten: { count, protein, kcal?, unknown?,
 * complete? }, target: { kcal, protein, estimated } | null, left }. visible false (calories hidden): no kcal anywhere.
 */
export function dayFoodFigures(S = {}, key, now = Date.now()) {
  const visible = !noCalOn(S), future = key > dayKey(now);
  const d = future ? null : dayTotals(S.food?.log || [], keyNoon(key), now);
  const eaten = { count: d ? d.items.length : 0, protein: d ? Math.round(d.protein) : 0, ...(d?.unknownProtein ? { unknownProtein: d.unknownProtein } : {}) }; // some items carry no protein figure: the number is the known part
  if (!visible) return { key, visible, eaten, target: null, left: null };
  const t = targetOn(S, key, now);
  Object.assign(eaten, d ? { kcal: Math.round(d.kcal), unknown: d.unknown || 0, complete: d.kcalComplete !== false } : { kcal: 0, unknown: 0, complete: true });
  const target = t ? { kcal: t.kcal, protein: t.protein, estimated: t.estimated, scheduled: t.scheduled, completed: t.completed } : null;
  return { key, visible, eaten, target, left: target ? target.kcal - eaten.kcal : null };
}
