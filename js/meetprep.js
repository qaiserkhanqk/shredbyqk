// Powerlifting: the weeks before a meet (QK, 29 Dec 2026). Counts back from the meet date: build, strength, peak, taper,
// meet week, then one easy week. Without a date the plan keeps its own months and lighter weeks.
//
// WHERE THE NUMBERS COME FROM. No trial tests a whole meet plan. The week table is JUDGEMENT [J], fitted to:
//   most volume 5-8 weeks out, heaviest work about 2 weeks out, taper 7-10 days with 41-50% less volume, last heavy squat
//   and deadlift 7-10 days out, bench under 7, last light session 4-6 days out, 2-3 days of rest: what 364 lifters
//   reported [C] PMID 34846328. Lighter weeks every 4-6 weeks [C] 38499934. Loads over 80% rank best for strength
//   [E] 37414459; failure adds nothing [E] 33497853. Openers averaged 92% of the day's best squat [C] 33721983.
//   Second and third attempts are [J]: no study tests them.
// Pure; tested by tests/meetprep.test.mjs.
const DAY = 864e5;
export const LIFTS = Object.freeze(['squat', 'benchPress', 'deadlift']);
export const MAX_WEEKS = 16;

/** By whole weeks to the meet (0 = meet week). sets: a week for squat, bench, deadlift.
 *  reps are one number, not a range: js/progression.js uses the % only for a fixed rep target. single: one heavier rep first. */
export const WEEKS = Object.freeze([
  { block: 'meet', name: 'Meet week', pct: 0.75, reps: '2', sets: [3, 3, 3] },
  { block: 'taper', name: 'Taper', pct: 0.775, reps: '2', sets: [5, 7, 3], single: 0.9 },
  { block: 'peak', name: 'Peak', pct: 0.8, reps: '3', sets: [6, 8, 4], single: 0.9 },
  { block: 'peak', name: 'Peak', pct: 0.875, reps: '2', sets: [7, 9, 4] },
  { block: 'peak', name: 'Peak', pct: 0.85, reps: '3', sets: [9, 11, 5] },
  { block: 'peak', name: 'Peak', pct: 0.825, reps: '3', sets: [10, 12, 6] },
  { block: 'easy', name: 'Easy week', pct: 0.7, reps: '3', sets: [5, 6, 3] },
  { block: 'strength', name: 'Strength', pct: 0.825, reps: '3', sets: [12, 14, 7] },
  { block: 'strength', name: 'Strength', pct: 0.8, reps: '4', sets: [12, 14, 7] },
  { block: 'strength', name: 'Strength', pct: 0.775, reps: '5', sets: [12, 14, 7] },
  { block: 'strength', name: 'Strength', pct: 0.75, reps: '5', sets: [11, 13, 6] },
  { block: 'easy', name: 'Easy week', pct: 0.65, reps: '4', sets: [5, 6, 3] },
  { block: 'build', name: 'Build', pct: 0.725, reps: '6', sets: [11, 13, 6] },
  { block: 'build', name: 'Build', pct: 0.7, reps: '7', sets: [10, 12, 6] },
  { block: 'build', name: 'Build', pct: 0.675, reps: '8', sets: [9, 11, 5] },
  { block: 'build', name: 'Build', pct: 0.65, reps: '8', sets: [9, 11, 5] },
]);
export const AFTER = Object.freeze({ block: 'after', name: 'Easy week', pct: 0.6, reps: '5', sets: [3, 3, 2] });

const midnight = t => new Date(t).setHours(0, 0, 0, 0);
export const daysTo = (meet, now = Date.now()) => Math.round((midnight(meet) - midnight(now)) / DAY);

/** May this person peak? Adults on a powerlifting plan who are past the beginner stage, with nothing that rules out heavy singles. */
export const canPeak = (def, who = {}) => /^Powerlifting/.test(def?.goal || '') && def.level !== 'Beginner' && !(who.beginner || who.minor || who.ageUnknown || who.pregnant || who.bp || who.pain || who.rehab || who.limited); // limited: any rule against all-out efforts (age, bones, a joint replacement, some medicines)

/** This week's row, or null: no date, over 16 weeks away, or more than a week past. */
export function meetWeek(meet, now = Date.now()) {
  if (!(meet > 0)) return null;
  const d = daysTo(meet, now);
  if (d < 0) return d >= -7 ? { ...AFTER, days: d, weeks: -1 } : null;
  const w = Math.floor(d / 7);
  return w < MAX_WEEKS ? { ...WEEKS[w], days: d, weeks: w } : null;
}

/** Has this lift been trained heavy lately? Two sessions in 28 days at 75% or more of the estimated best [J]. */
export const heavyLately = (days, max, now = Date.now()) => max > 0 && (days || []).filter(d => now - d[0].at < 28 * DAY && Math.max(...d.map(s => s.kg)) >= max * 0.75).length >= 2;
/** Close to a meet without recent heavy work: 75% at most and no heavy single until two such sessions are done [J]. */
export const easeIn = row => (row && row.weeks >= 1 && row.weeks <= 9 ? { ...row, pct: Math.min(row.pct, 0.75), single: undefined, eased: true } : row);

const share = (total, n, i) => Math.floor(total / n) + (i < total % n ? 1 : 0);

/**
 * The plan's sessions for this meet week. Same number of sessions, so the rotation holds.
 * level: 'Intermediate' gets two-thirds of the sets [J]. done: lifts already trained in meet week, before today: not repeated.
 */
export function meetPlan(plan, row, { level = 'Advanced', done = [] } = {}) {
  if (!row) return plan;
  if (row.block === 'meet') {
    const only = row.days >= 5 && !done.includes('deadlift') ? { name: 'Last deadlifts', focus: 'Light and fast', items: [['deadlift', 3, '1', 180]] }
      : row.days >= 3 && row.days < 5 && !done.includes('squat') ? { name: 'Last squats + bench', focus: 'Light and fast', items: [['squat', 3, '2', 180], ['benchPress', 3, '3', 180]] }
        : { name: 'Rest for the meet', focus: 'No lifting now', items: [['walk', 1, '15 min', 0]], kind: 'easy' };
    return plan.map(() => ({ ...only, items: only.items.map(x => [...x]) }));
  }
  const scale = level === 'Intermediate' ? 2 / 3 : 1, seen = {}, count = {};
  for (const d of plan) for (const it of d.items) if (LIFTS.includes(it[0])) count[it[0]] = (count[it[0]] || 0) + 1;
  const late = ['taper', 'after'].includes(row.block), trim = late || row.block === 'peak' || row.block === 'easy';
  return plan.map(d => {
    let extras = 0;
    const items = d.items.map(it => {
      const li = LIFTS.indexOf(it[0]);
      if (li >= 0) {
        const i = seen[it[0]] = (seen[it[0]] ?? -1) + 1, total = Math.max(count[it[0]], Math.round(row.sets[li] * scale));
        return [it[0], Math.max(1, share(total, count[it[0]], i)), row.reps, Math.max(180, it[3] || 0), ...(row.single && i === 0 ? ['Meet single'] : [])];
      }
      // Extras shrink as the meet gets close: two sets each in the peak and easy weeks, one exercise a day in the taper.
      if (late && extras >= 1) return null;
      extras++;
      return trim ? [it[0], Math.min(it[1], 2), ...it.slice(2)] : it;
    }).filter(Boolean);
    return { ...d, items };
  });
}

const down = (kg, step) => Math.floor(kg / step + 1e-9) * step;
/** The heavy first rep, rounded down. max: the estimated best single. */
export const singleKg = (row, max, step = 2.5) => (row?.single && max > 0 ? down(max * row.single, step) : null);
/** Three suggested attempts. A missed lift is repeated, not raised. */
export const attempts = (max, step = 2.5) => (max > 0 ? { first: down(max * 0.91, step), second: down(max * 0.96, step), third: down(max, step) } : null);
