// Home scores: missing data is never a zero, a made-up normal or a penalty (QK one-phone brief §2, 22 Dec 2026).
// Run: TZ=Asia/Dubai node tests/scores-missing.test.mjs
import { nutritionScore, workoutScore, activityScore, recoveryScore, band } from '../js/scores.js';
import * as N from '../js/nutrition.js';
let pass = 0, fail = 0;
const ok = (n, c, d = '') => { c ? pass++ : fail++; if (!c) console.log(`FAIL ${n}${d !== '' ? '  — ' + JSON.stringify(d).slice(0, 500) : ''}`); };
const NOW = new Date('2026-12-22T20:00:00').getTime(), DAY = 864e5;
const profile = { name: 'Ali', weightKg: 80, heightCm: 178, age: 30, sex: 'male', dietGoal: 'lose', job: 'desk', trainDays: 4, weeklyGoal: 4 };
// Real dishes from the app's own food list, so each logged day is a real, on-target day (the same day tests/scores.test.mjs uses).
const entry = (at, id, servings = 1) => { const ref = { t: 'dish', id }, opts = { servings, style: 'home' }; const e = N.estimate(ref, opts); return { at, ref, opts, name: id, kcal: e.kcal, protein: e.protein, carbs: e.carbs, fat: e.fat, low: e.low, high: e.high }; };
const GOOD = [['anda_fry', 2], ['roti', 2], ['chicken_tikka', 2], ['salad', 2], ['chapati_thin', 2], ['chicken_karahi', 1], ['dahi', 1], ['banana', 1], ['apple', 1]], POOR = [['roti', 1]];
const dayOf = (ago, items = GOOD) => items.map(([id, n], k) => entry(NOW - ago * DAY - (3 + k) * 3600e3, id, n));
const S = (days, items = GOOD) => ({ profile, food: { log: days.flatMap(d => dayOf(d, items)), steps: {} }, sessions: [], checkins: [], readiness: [] });

/* Nutrition */
{
  const none = nutritionScore(S([]), NOW);
  ok('nothing logged: no score, grey, with a way to start (never 0)', none.score === null && band(none.score).id === 'none' && /Log your first meal/.test(none.why));
  const one = nutritionScore(S([0]), NOW), seven = nutritionScore(S([0, 1, 2, 3, 4, 5, 6]), NOW);
  ok('one good day scores the same as seven identical good days: unlogged days are not a penalty', one.score === seven.score && one.score >= 60, [one.score, seven.score, one.parts]);
  ok('the score has no logging part any more', !('logging' in one.parts) && Object.keys(one.parts).join() === 'calories,protein,vegFruit');
  ok('coverage is shown beside it instead', one.coverage.logged === 1 && one.coverage.of === 7 && /From 1 of the last 7 days logged; days not logged are left out, not counted against you/.test(one.why), one.why);
  ok('one day is still labelled an early score', one.early === true && /Early score from 1 day/.test(one.why) && seven.early === false);
  ok('seven days logged: the tip is never "log more days"', !/Log every day/.test(seven.fix), [one.fix, seven.fix]);
  const marked = S([0, 1, 2]); marked.food.incomplete = { [new Date(NOW - 1 * DAY).toLocaleDateString('en-CA')]: true };
  ok('a day marked "I didn\'t log everything" is left out, not scored low', nutritionScore(marked, NOW).coverage.logged === 2);
  const low = nutritionScore(S([0, 1, 2], POOR), NOW);
  ok('food that really is far off target still scores low (the fix did not flatten the score)', low.score < 50 && low.score < seven.score, low.score);
}
/* Workout */
{
  const none = workoutScore({ profile, sessions: [], checkins: [] }, NOW);
  ok('no workouts in the app: no score, grey', none.score === null && /Do your first workout/.test(none.why));
  // Checked-in training days with no camera sets and no strength history: consistency is the only thing known.
  const ck = { profile, plan: { days: [{}, {}, {}] }, sessions: [], checkins: [0, 2, 4, 5].map(d => ({ at: NOW - d * DAY })) };
  const w = workoutScore(ck, NOW);
  ok('4 of 4 training days with no rep or strength data scores on what is known (100); before it was 94, pulled down by a made-up 75 for strength', w.score === 100, w);
  ok('the reason names only what was measured', /4 of 4 training days\.$/.test(w.why) && !/strength|clean reps/.test(w.why), w.why);
  const demo = workoutScore({ profile, sessions: [{ at: NOW, ex: 'squat', reps: 8, good: 2, demo: true }], checkins: [] }, NOW);
  ok('demo sets are not workouts', demo.score === null);
}
/* Activity and recovery: already grey when short of data; pinned here so they stay that way */
{
  const a = activityScore({ profile, food: { steps: {} } }, NOW);
  ok('no steps: no Activity score (never 0 steps)', a.score === null);
  const days = Object.fromEntries([0, 1, 2].map(d => [new Date(NOW - d * DAY).toLocaleDateString('en-CA'), 8000]));
  const three = activityScore({ profile, food: { steps: days } }, NOW);
  ok('three days of steps: scored on those three; the four missing days are not zeros', three.score === null || /About 8,000 steps a day/.test(three.why), three);
  const r = recoveryScore({ profile, readiness: [] }, NOW);
  ok('no check-ins: no Recovery score, with "0 of 3 full check-ins"', r.score === null && /0 of 3 full check-ins/.test(r.why));
}
console.log(`scores-missing: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
