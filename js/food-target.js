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
//   • The target for a date is worked out for THAT date (its weekday, its events, its bigger-meal day). A past
//     date uses the numbers kept for it (keepDayTarget, 29 Dec 2026); with none kept it is worked out and marked estimated: readers say so (or, like the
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
/** How many days of targets are kept, on this phone only (js/foodsync.js never sends them). [J] */
export const KEEP_DAYS = 60;
const FIGS = ['kcal', 'protein', 'carbs', 'fat'];
/**
 * Keep today's target, so the day is later judged against what it really was. Written for every day, numbers only: an
 * entry never says that a day was different, or why. Returns true when something changed.
 */
export function keepDayTarget(S, now = Date.now()) {
  if (!S?.food) return false;
  const key = dayKey(now), t = targetOn(S, key, now); if (!t || t.trackOnly || !(t.kcal > 0)) return false;
  const kept = S.food.dayTargets && typeof S.food.dayTargets === 'object' && !Array.isArray(S.food.dayTargets) ? S.food.dayTargets : {};
  const next = Object.fromEntries(FIGS.map(f => [f, Number.isFinite(t[f]) ? Math.round(t[f]) : null])), was = kept[key];
  if (was && FIGS.every(f => was[f] === next[f])) return false;
  const from = new Date(now); from.setDate(from.getDate() - KEEP_DAYS); const oldest = dayKey(from.getTime());
  S.food.dayTargets = Object.fromEntries([...Object.entries(kept).filter(([k]) => k > oldest && k !== key), [key, next]]);
  return true;
}
/** A past day's kept numbers over the worked-out ones. A health hold in force now, and today's floor, still win. */
function withKept(S, key, t) {
  const was = S.food?.dayTargets?.[key];
  if (!(+was?.kcal > 0) || t.trackOnly || (t.held && t.held !== 'break' && t.held !== 'hunger')) return t;
  const n = f => (t[f] == null || !(+was[f] > 0) ? t[f] : +was[f]); // withheld now (protein, carbs): stays withheld
  return { ...t, kcal: Math.max(+was.kcal, t.floor || 0), protein: n('protein'), carbs: n('carbs'), fat: n('fat'), estimated: false };
}
/** How far the last `days` finished days' kept targets were above (+) or below today's rules, on average, in kcal. */
export function pastTargetShift(S, now = Date.now(), days = 14) {
  const d = new Date(now); let sum = 0;
  for (let i = 0; i < days; i++) { d.setDate(d.getDate() - 1); const k = dayKey(d.getTime()), a = targetOn(S, k, now), b = targetOn({ ...S, food: { ...S.food, dayTargets: null } }, k, now); sum += a && b ? a.kcal - b.kcal : 0; }
  return Math.round(sum / days);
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
  const out = { ...c, scheduled: td.scheduled, completed: td.completed, estimated: key < today };
  return key < today ? withKept(S, key, out) : out;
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
