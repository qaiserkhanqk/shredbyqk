// Resting heart rate by week of pregnancy, beside a published trend (QK, 1 Jan 2027). Pure. OFF for everyone until a
// clinician has signed REVIEW_ITEM: heartWeeks() returns null while REVIEWED is empty. The app never fills REVIEWED.
//
// Source, full paper read 1 Jan 2027: Mishra et al. 2024, AJOG Global Reports, doi:10.1016/j.xagr.2024.100388, table 2
// (612 pregnancies with heart data): middle value 65 before, 67, 72 and 75.5 in the three trimesters, 62 after the birth.
// What the reviewer should weigh: the authors work for Apple and the US NIEHS; 80% of the women were white and all were
// in the US with an Apple Watch; half had at least one complication, so this is what happened, not what is healthy;
// heart rate fell again in the last weeks, which three flat steps do not show.
// It raises no alarm and draws no conclusion. It is not drawn at all on a day she is unwell or anything is held.
import { addDays } from './dates.js';
import { pregnancyToday, urgentFindingOpen } from './pregnancy.js';
import { primarySource } from '../health.js';

export const TREND = Object.freeze([{ from: 0, value: 67 }, { from: 14, value: 72 }, { from: 28, value: 75.5 }]);
export const HEART = Object.freeze({ MIN_DAYS: 3, MIN_WEEKS: 3 }); // [J] readings in a week, and weeks, before anything is drawn
const ITEM = { id: 'CY-PREG-HR', version: 1, tier: 'prescriptive', evidence: 'J', source: 'Mishra et al. 2024, doi:10.1016/j.xagr.2024.100388',
  rule: 'In pregnancy, show her own resting heart rate by week beside the published middle value for each trimester. No alarm, no verdict, hidden when she is unwell or any safety hold is open, and always with the line that it cannot tell her if she or her baby are well.' };
const REVIEWED = Object.freeze({}); // a real person only: { 'CY-PREG-HR@1': { by, reg, on } }
export const heartLive = () => { const r = REVIEWED[`${ITEM.id}@${ITEM.version}`]; return !!(r?.by && r?.on); };
export const REVIEW_ITEM = Object.freeze({ ...ITEM, status: heartLive() ? 'approved' : 'not-reviewed (off)' });

/** @param live a clinician's preview or a test only; the page never passes it
 *  @returns null | { weeks: [{ week, value }], trend: TREND } */
export function heartWeeks(s, body, today, { live = heartLive() } = {}) {
  if (!live || !body || body.held !== false) return null;
  const p = pregnancyToday(s, today); if (!p || urgentFindingOpen(s, today) || [0, 1, 2].some(i => s.days[addDays(today, -i)]?.unwell)) return null;
  const map = body.health?.daily?.resting_hr || {}, src = primarySource(map), by = new Map();
  for (let ga = p.gestationalDays; ga >= 0; ga--) { const v = map[addDays(today, ga - p.gestationalDays)]; if (v?.source === src && +v.value > 0) by.set(Math.floor(ga / 7), [...(by.get(Math.floor(ga / 7)) || []), +v.value]); }
  const weeks = [...by].filter(([, v]) => v.length >= HEART.MIN_DAYS).map(([week, v]) => ({ week, value: Math.round(v.sort((a, b) => a - b)[v.length >> 1]) })).sort((a, b) => a.week - b.week);
  return weeks.length >= HEART.MIN_WEEKS ? { weeks, trend: TREND } : null;
}
