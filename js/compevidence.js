// Competition evidence: ONE eligibility layer for every record the weekly leaderboard score reads (V300 audit, Phase 2,
// 18 Dec 2026). Pure; tested in tests/comp-evidence.test.mjs. js/leaderboard.js weekScore reads only what this returns.
//
// Reproduced on 80ccedf4: a deleted one-rep workout earned training points, two demo meals earned food points, a
// zero-minute calm session ended early earned mind points, and the same records scored differently on phones set to
// Asia/Karachi, Asia/Dubai or UTC. Each component had its own partial filter and grouped by the phone's own day.
//
// Rules (docs/launch/scoring-v2.md, "Competition evidence"):
//   • Excluded, with a named reason: demo, preview, aborted, deleted (a flag, a deletion time, or a deleted outcome
//     record for its workout), invalid (no real work, bad numbers or time), future or pending (ahead of the clock),
//     unconfirmed, unfinished (calm ended early or at zero minutes), warm-up sets, and duplicates (the same record
//     seen twice, e.g. replayed after an offline sync). Duplicates count once.
//   • Every record is grouped by its calendar day on the COMMUNITY clock (js/periods.js DEFAULT_TZ, Asia/Dubai), the
//     same clock as the week boundary, so a phone's own time zone can never change a score.
//   • Daily step totals are stored by the phone under a calendar date (YYYY-MM-DD) and carry no time of day; that date
//     is used as it is (the only competition component on the personal date).
//   • The v2 training rule keeps its published "intended workout day" (js/evidence.js sessionIndex) and is not read
//     from here; v1 training days are the community day of each eligible set or finished class.
import { checkAnswers, keyOf, recordWhy, mealSig, mealNumbers } from './evidence.js';
import { opportunityFacts } from './workout-evidence.js';
import { DEFAULT_TZ } from './periods.js';

// 19 Dec 2026 (QK final brief §3): 3 = the competition reads the SAME eligibility rule as coaching (js/evidence.js
// recordWhy): drafts, zero or negative portions, meals with blank or non-numeric values and unfinished classes no
// longer count either. Only open weeks are re-scored and re-sent; closed weeks become corrections for review.
export const COMP_EVIDENCE_VERSION = 3; // 1 = the 15 Dec 2026 filters; 2 = one competition layer, community days (18 Dec)

/**
 * Why a record cannot count for the competition, or null if it can. kind: 'set' | 'class' | 'calm' | 'meal' | 'check'.
 * This IS the coaching rule (js/evidence.js recordWhy), so the two can never disagree about a record. Reasons: demo,
 * preview, aborted, deleted, invalid, draft, unconfirmed, future, pending, warmup, unfinished.
 */
export const compWhy = recordWhy;

/**
 * Was this meal eaten on a day the person marked "I didn't log everything"? (audit J16, 26 Dec 2026). The mark belongs to
 * a day on the phone's own calendar (js/food.js), so it is matched to the meal before meals are grouped by community day.
 * incompleteSpan holds when that day started and ended, so travelling later does not move it; marks made before
 * 26 Dec 2026 have no span and are read on the phone's present clock.
 */
export function markedMeal(food) {
  const inc = food?.incomplete || {}, days = Object.keys(inc).filter(k => inc[k]); if (!days.length) return () => false;
  const spans = [], loose = new Set();
  for (const k of days) { const x = food.incompleteSpan?.[k]; if (Array.isArray(x) && x[0] < x[1]) spans.push(x); else loose.add(k); }
  return at => { const t = typeof at === 'string' ? Date.parse(at) : at; return spans.some(([a, b]) => t >= a && t < b) || (loose.size > 0 && loose.has(keyOf(t))); };
}

const setSig = s => s.setId || s.importId || `${s.ex}|${s.at}|${s.reps ?? ''}|${s.kg ?? ''}|${s.secs ?? ''}|${s.km ?? ''}`;

/**
 * The eligible records from `from` to `to` (YYYY-MM-DD, inclusive, community days). Returns
 * { tz, sets, classes, calm, meals, checks (Map day → validated answers, the last of the day), trainDays (Set),
 *   calmDays (Set), food (Map day → { meals: Set, kcal, protein }), excluded: { reason: count } }.
 */
export function compRecords(S = {}, { from, to, now = Date.now(), tz = DEFAULT_TZ, dayOf = null } = {}) {
  const excluded = {}, drop = r => { excluded[r] = (excluded[r] || 0) + 1; };
  // dayOf (20 Dec 2026, QK decision J): the member's community day, which follows a change of community zone.
  const day = t => { const ms = typeof t === 'string' ? Date.parse(t) : t; return dayOf ? dayOf(ms) : keyOf(ms, tz); }, inRange = k => (!from || k >= from) && (!to || k <= to);
  // A workout deleted through its outcome record (js/workout-evidence.js: the newest revision wins).
  const gone = new Set();
  for (const r of opportunityFacts(S.opportunities, now)) if (r.status === 'deleted') { gone.add('o:' + r.id); if (r.workoutId) gone.add('w:' + r.workoutId); }
  const take = (kind, list, sig) => {
    const seen = new Set(), out = [];
    for (const x of list || []) {
      let why = compWhy(kind, x, now);
      if (!why && kind === 'set' && (gone.has('w:' + (x.sameWorkoutAs || x.workoutId)) || gone.has('o:' + x.opportunityId))) why = 'deleted';
      if (why) { drop(why); continue; }
      const k = day(x.at); if (!inRange(k)) continue;
      const id = sig(x); if (seen.has(id)) { drop('duplicate'); continue; }
      seen.add(id); out.push({ ...x, day: k });
    }
    return out;
  };
  const sets = take('set', S.sessions, setSig);
  const classes = take('class', S.classes, c => `${c.at}|${c.name ?? ''}`);
  const calm = take('calm', S.calm, c => String(c.at));
  const meals = take('meal', S.food?.log, mealSig);
  const checks = new Map();
  for (const r of S.readiness || []) {
    const why = compWhy('check', r, now); if (why) { drop(why); continue; }
    const a = checkAnswers(r, now); if (!a) { drop('invalid'); continue; }
    const k = day(a.at); if (!inRange(k)) continue;
    const p = checks.get(k); if (!p || a.at >= p.at) checks.set(k, a);
  }
  const food = new Map(), partial = markedMeal(S.food);
  for (const e of meals) {
    if (partial(e.at)) { drop('incomplete-day'); continue; }
    const f = food.get(e.day) || { meals: new Set(), kcal: 0, protein: 0 };
    const v = mealNumbers(e); f.meals.add(e.meal || e.at); f.kcal += v.kcal; f.protein += v.protein; food.set(e.day, f);
  }
  return { tz, sets, classes, calm, meals, checks, food, excluded,
    trainDays: new Set([...sets, ...classes].map(x => x.day)), calmDays: new Set(calm.map(c => c.day)) };
}

/**
 * Weekly and monthly reports read the same eligible records as points and Home (19 Dec 2026, QK final brief §3;
 * ported from the reference patch after review). The person's own calendar (tz null = the phone's zone) and all valid
 * history are kept for comparisons; saved records are never changed and raw check-ins are not collapsed.
 * Reproduced on 5a617201: a deleted set, a demo meal and an unfinished calm session became reported wins and totals.
 */
export function reportRecords(S = {}, now = Date.now()) {
  const { sets, classes, calm, meals } = compRecords(S, { now, tz: null });
  return { ...S, sessions: sets, classes, calm, food: { ...(S.food || {}), log: meals.map(e => ({ ...e, ...mealNumbers(e) })) } };
}
