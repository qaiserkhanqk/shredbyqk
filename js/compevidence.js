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
import { occurred, checkAnswers, keyOf } from './evidence.js';
import { opportunityFacts } from './workout-evidence.js';
import { DEFAULT_TZ } from './periods.js';

export const COMP_EVIDENCE_VERSION = 2; // 1 = the 15 Dec 2026 filters (js/evidence.js EVIDENCE_VERSION)
const num = v => (v === null || v === undefined || v === '' || typeof v === 'boolean') ? null : (Number.isFinite(+v) ? +v : null);
const deleted = x => !!x.deleted || x.deletedAt != null || x.status === 'deleted';
const unconfirmed = x => x.unconfirmed === true || x.confirmed === false || x.status === 'unconfirmed' || x.status === 'pending';

/**
 * Why a record cannot count for the competition, or null if it can. kind: 'set' | 'class' | 'calm' | 'meal' | 'check'.
 * Reasons: demo, preview, aborted, deleted, unconfirmed, future, pending, invalid, warmup, unfinished.
 */
export function compWhy(kind, x, now = Date.now()) {
  if (!x || typeof x !== 'object') return 'invalid';
  if (x.demo) return 'demo';
  if (x.preview) return 'preview';
  if (x.aborted) return 'aborted';
  if (deleted(x)) return 'deleted';
  if (x.invalid) return 'invalid';
  if (unconfirmed(x)) return 'unconfirmed';
  const o = occurred(x.at, now);
  if (o !== 'ok') return o; // 'future' | 'pending' | 'invalid'
  if (kind === 'set') {
    if (x.type === 'W') return 'warmup';
    if (!(x.guided === true || (num(x.reps) || 0) > 0 || (num(x.secs) || 0) > 0 || (num(x.mins) || 0) > 0 || (num(x.km) || 0) > 0)) return 'invalid';
  }
  if (kind === 'calm' && (x.early === true || num(x.minutes) === 0)) return 'unfinished';
  if (kind === 'meal' && !(num(x.kcal) >= 0 && num(x.protein) >= 0)) return 'invalid';
  return null;
}

const setSig = s => s.setId || s.importId || `${s.ex}|${s.at}|${s.reps ?? ''}|${s.kg ?? ''}|${s.secs ?? ''}|${s.km ?? ''}`;
const mealSig = e => (typeof e.id === 'string' || typeof e.id === 'number') ? `id:${e.id}` : `${e.at}|${e.name ?? ''}|${e.kcal}|${e.protein}`;

/**
 * The eligible records from `from` to `to` (YYYY-MM-DD, inclusive, community days). Returns
 * { tz, sets, classes, calm, meals, checks (Map day → validated answers, the last of the day), trainDays (Set),
 *   calmDays (Set), food (Map day → { meals: Set, kcal, protein }), excluded: { reason: count } }.
 */
export function compRecords(S = {}, { from, to, now = Date.now(), tz = DEFAULT_TZ } = {}) {
  const excluded = {}, drop = r => { excluded[r] = (excluded[r] || 0) + 1; };
  const day = t => keyOf(typeof t === 'string' ? Date.parse(t) : t, tz), inRange = k => (!from || k >= from) && (!to || k <= to);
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
  const food = new Map();
  for (const e of meals) {
    const f = food.get(e.day) || { meals: new Set(), kcal: 0, protein: 0 };
    f.meals.add(e.meal || e.at); f.kcal += num(e.kcal) || 0; f.protein += num(e.protein) || 0; food.set(e.day, f);
  }
  return { tz, sets, classes, calm, meals, checks, food, excluded,
    trainDays: new Set([...sets, ...classes].map(x => x.day)), calmDays: new Set(calm.map(c => c.day)) };
}
