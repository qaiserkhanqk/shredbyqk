// Training adherence that tells a full session from a short one (build 2, 23 Dec 2026).
// Before this, any day with one logged set counted as a training day, so "3 of 4 days" could mean three single sets.
// The coach now sees full and short days apart, with the set counts behind them. Nothing here judges the member:
// a short day is shown as short, never as missed, and a day with no data is never counted as a skip.
//
// FULL_SETS and FULL_MIN are [J]: no published line says how many sets make a session. They are printed on the
// coach's screen next to the count, so the coach can read the numbers and decide. Warm-up sets and demo sets do not
// count. Pure: no DOM, no storage, no clock (pass `now`). Tested in tests/train-adherence.test.mjs.
export const ADH = Object.freeze({ FULL_SETS: 6, FULL_MIN: 20 }); // [J]
export const ADH_RULE = `A full session is ${ADH.FULL_SETS} working sets or more, or ${ADH.FULL_MIN} minutes or more of cardio or a class. Anything less is a short session. A judgement line, not a published one.`;

const D = 864e5;
const key = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const mins = s => (+s.mins > 0 ? +s.mins : +s.secs > 0 && !(+s.reps > 0) ? s.secs / 60 : 0);

/** One row per day with any logged training: { day, sets, minutes, kind: 'full' | 'short' }. Oldest first. */
export function trainDays(sets = [], { from = -Infinity, to = Infinity } = {}) {
  const by = new Map();
  for (const s of sets) {
    const at = typeof s?.at === 'number' ? s.at : Date.parse(s?.at); if (!Number.isFinite(at) || at < from || at > to) continue;
    if (s.demo || s.deleted_at || s.type === 'W') continue;
    const k = key(at), d = by.get(k) || { day: k, sets: 0, minutes: 0 }; by.set(k, d);
    const m = mins(s); if (m > 0) d.minutes += m; else d.sets += 1;
  }
  return [...by.values()].sort((a, b) => (a.day < b.day ? -1 : 1)).map(d => ({ ...d, minutes: Math.round(d.minutes), kind: d.sets >= ADH.FULL_SETS || d.minutes >= ADH.FULL_MIN ? 'full' : 'short' }));
}

const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
/**
 * This week against the weekly goal.
 * @param sets  session rows (phone or server shape)   @param o { now, weekStart (ms), goal }
 * @returns { full, short, goal, days, hit, line, chip }
 */
export function weekAdherence(sets = [], { now, weekStart, goal = 0 } = {}) {
  const days = trainDays(sets, { from: weekStart, to: now }), full = days.filter(d => d.kind === 'full').length, short = days.length - full;
  const g = Math.max(0, Math.round(+goal || 0));
  const line = g ? `${full} of ${g} full sessions this week${short ? `, ${plural(short, 'short one')}` : ''}` : `${plural(full, 'full session')} this week${short ? `, ${plural(short, 'short one')}` : ''}`;
  return { full, short, goal: g, days, hit: g > 0 && full >= g, line, chip: `${full}${short ? '+' + short : ''}/${g || '–'}` };
}
/** The last `weeks` weeks, oldest first: [{ start, full, short }]. For the coach's trend row. */
export function adherenceWeeks(sets = [], { now, weekStart, weeks = 6 } = {}) {
  const out = [];
  for (let i = weeks - 1; i >= 0; i--) { const from = weekStart - i * 7 * D, to = i === 0 ? now : from + 7 * D - 1, ds = trainDays(sets, { from, to }); out.push({ start: key(from), full: ds.filter(d => d.kind === 'full').length, short: ds.filter(d => d.kind === 'short').length }); }
  return out;
}
/** What the coach reads under the count: each day this week with its numbers. */
export const dayLine = d => `${d.day.slice(5).split('-').reverse().join('/')}: ${d.sets ? plural(d.sets, 'set') : ''}${d.sets && d.minutes ? ', ' : ''}${d.minutes ? `${d.minutes} min` : ''} (${d.kind})`;
