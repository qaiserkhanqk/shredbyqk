// Hungry days around a period: her food stays at her everyday level, then her usual plan comes back (QK, 29 Dec 2026).
// Pure: no storage, no DOM. js/cycle/ui.js careToday calls it, only with her named permission (model.js linkUse).
//
// What it reads: the days SHE logged as hungrier or with strong cravings (Cycle, or the mood check-in's own chip). A date
// on its own never changes her food: no hungry log, no hold. What leaves Cycle is the last day of the hold, nothing else.
// After the hold her plan goes back to exactly what it was. No bigger cut is made to "make up" for it (QK offered both;
// this is the one that does not punish a hungry week, and the app's food rules already say nothing needs making up for).
//
// Evidence: women eat somewhat more before a period, about 168 kcal a day on average (Tucker 2025, PMID 39008822, women
// without disordered eating). Emotional eating rises at the same time (Klump 2008, PMID 18307829, very small samples).
// One trial fitted a diet and exercise plan to the cycle: no clear extra weight loss over all women, more in those who
// kept to it (Geiker 2016, PMID 27281304). So the hold is QK's coaching decision [J], not a proven way to lose more.
import { addDays, diffDays } from './dates.js';

export const HOLD = Object.freeze({
  PRE_DAYS: 7,      // [J] hungry days count from a week before the earliest expected day of her next period
  PERIOD_DAYS: 7,   // [J] a period with no logged end is taken as 7 days, for this only
  BEFORE_DAYS: 7,   // [J] the longest hold before a period starts. With the period's 7 days: 14 days in one cycle at most
  MAX_DAYS: 14,
});
const hungry = d => d?.cravings === 'strong' || d?.appetite === 'more';

/**
 * @param o { est: the next-period estimate, or null when none is shown for her; paused: her estimates are paused
 *            (pregnant, after a birth); also: more hungry days, as dates, from the mood check-in }
 * @returns null | { from, until }: held today, up to and including `until`
 */
export function foodHold(s, today, { est = null, paused = false, also = [] } = {}) {
  if (paused || s.situation?.pregnant || s.pregnancy || s.situation?.postpartum || s.postpartum) return null;
  const last = s.periods.filter(p => p.start <= today).sort((a, b) => a.start.localeCompare(b.start)).at(-1) || null;
  const week = last && addDays(last.start, HOLD.PERIOD_DAYS - 1), end = last && (last.end && last.end < week ? last.end : week), on = !!last && today <= end;
  let from, until;
  if (on) { from = addDays(last.start, -HOLD.PRE_DAYS); until = end; }
  else if (est?.rangeStart && !est.overdue && today >= addDays(est.rangeStart, -HOLD.PRE_DAYS)) {
    from = addDays(est.rangeStart, -HOLD.PRE_DAYS); until = addDays(est.rangeEnd, HOLD.PERIOD_DAYS - 1);
    if (last && from <= end) from = addDays(end, 1); // never the last period's own hungry days
  } else return null;
  const days = [...Object.entries(s.days).filter(([, d]) => hungry(d)).map(([k]) => k), ...also].filter(k => k >= from && k <= today).sort();
  if (!days.length) return null;
  const cap = addDays(days[0], HOLD.BEFORE_DAYS - 1); if (!on && cap < until) until = cap; // before: a week from her first hungry day. In her period: to its end
  return until < today ? null : { from: days[0], until, days: diffDays(days[0], until) + 1 };
}
