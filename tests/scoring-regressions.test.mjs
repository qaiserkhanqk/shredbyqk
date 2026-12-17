// Scoring and ranking regressions (Home, daily wins and leaderboard brief §5), written to FAIL on baseline 07991b4
// before the fixes. Synthetic data, frozen clock: Tuesday 15 December 2026, 14:00 in Dubai.
// Run: TZ=Asia/Dubai node tests/scoring-regressions.test.mjs
import assert from 'node:assert/strict';
import { weekScore, weekStart, weekKey, MAX } from '../js/leaderboard.js';
import { activityScore } from '../js/scores.js';
import { keyOf } from '../js/evidence.js';
const K = t => keyOf(t); // step days are stored as YYYY-MM-DD (js/weekly.js dayKey)
let n = 0, fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); n++; if (!ok) fails++; };

const NOW = new Date('2026-12-15T14:00:00+04:00').getTime(), H = 3600e3, D = 864e5, WS = weekStart(NOW);
const base = () => ({ profile: {}, plan: { days: [1, 3, 5] }, sessions: [], readiness: [], calm: [], food: { log: [], steps: {} } });

// §5.1 Future step dates: Wed, Thu and Fri of this week at 12,000 steps gave 6 points on Tuesday.
{
  const S = base(); for (const d of [1, 2, 3]) S.food.steps[K(NOW + d * D)] = 12000;
  const r = weekScore(S, WS, NOW);
  check('§5.1 future step days earn no points', r.parts.steps === 0, `steps=${r.parts.steps}`);
  S.food.steps[K(NOW - D)] = 12000; S.food.steps.garbage = 12000; S.food.steps[K(NOW - 2 * D)] = 'lots';
  check('§5.1 a past day counts once; malformed keys and numbers are ignored', weekScore(S, WS, NOW).parts.steps === 2, JSON.stringify(weekScore(S, WS, NOW).parts));
  const T = base(); T.food.steps[K(NOW - D)] = 900000;
  check('§5.1 an implausible step count is rejected', weekScore(T, WS, NOW).parts.steps === 0);
  // Future sessions, check-ins and calm never count either.
  const F = base(); F.sessions.push({ at: NOW + D, ex: 'squat', reps: 5 }); F.calm.push({ at: NOW + D }); F.readiness.push({ at: NOW + D, fatigue: 1, sleepQ: 1, stress: 1 });
  const f = weekScore(F, WS, NOW); check('§5.1 future sessions, calm and check-ins earn nothing', f.parts.train + f.parts.mind + f.parts.recovery + f.parts.sleep === 0, JSON.stringify(f.parts));
}
// §5.2 Missing readiness values fell back to 4 and paid a point each for recovery, sleep and mind.
{
  const S = base(); S.readiness.push({ at: NOW - H });
  const r = weekScore(S, WS, NOW);
  check('§5.2 a timestamp-only check-in earns no recovery, sleep or mind points', r.parts.recovery === 0 && r.parts.sleep === 0 && r.parts.mind === 0, JSON.stringify(r.parts));
  const P = base(); P.readiness.push({ at: NOW - H, fatigue: 2 });
  const p = weekScore(P, WS, NOW);
  check('§5.2 each answer counts on its own: fatigue answered, sleep and stress not', p.parts.recovery > 0 && p.parts.sleep === 0 && p.parts.mind === 0, JSON.stringify(p.parts));
  const B = base(); B.readiness.push({ at: NOW - H, fatigue: 99, sleepQ: -3, stress: 'x' });
  const b = weekScore(B, WS, NOW); check('§5.2 out-of-range answers are not answers', b.parts.recovery + b.parts.sleep + b.parts.mind === 0, JSON.stringify(b.parts));
}
// §5.3 Repeated calm records in one day accumulated points; credited workouts must be real.
{
  const S = base(); for (let i = 0; i < 5; i++) S.calm.push({ at: NOW - H - i * 60e3 });
  check('§5.3 five calm sessions in one day count as one day (2 points)', weekScore(S, WS, NOW).parts.mind === 2, `mind=${weekScore(S, WS, NOW).parts.mind}`);
  const T = base(); T.calm.push({ at: NOW - D }, { at: NOW - H });
  check('§5.3 calm on two different days: 4 points', weekScore(T, WS, NOW).parts.mind === 4);
  const W = base(); W.sessions.push({ at: NOW - H, ex: 'squat', reps: 0 }, { at: NOW - D, ex: 'squat', reps: 8, aborted: true }, { at: NOW - D, ex: 'squat', reps: 8, preview: true }, { at: NOW - 2 * D, ex: 'squat', reps: 8, demo: true });
  check('§5.3 aborted, preview, empty and demo sets credit no training day', weekScore(W, WS, NOW).parts.train === 0, JSON.stringify(weekScore(W, WS, NOW)));
  // Plan edits must not raise a past week: last week was scored against 3 planned days; cutting the plan to 1 day now
  // must not turn 1 session into full marks for that week.
  const E = base(); E.sessions.push({ at: NOW - 7 * D, ex: 'squat', reps: 8 }); E.weekTargets = { [weekKey(WS - 7 * D)]: 3 };
  const before = weekScore(E, WS - 7 * D, NOW).parts.train; E.plan.days = [1];
  check('§5.3 a plan edit does not retroactively increase a past week', weekScore(E, WS - 7 * D, NOW).parts.train === before, `before=${before} after=${weekScore(E, WS - 7 * D, NOW).parts.train}`);
}
// §4 one canonical step goal: Home's Activity score and the leaderboard agree (baseline: 8,000 vs 7,500).
{
  const S = base(); for (let d = 0; d < 3; d++) S.food.steps[K(NOW - d * D)] = 7800;
  const home = activityScore(S, NOW), board = weekScore(S, WS, NOW);
  check('§4 Home and the leaderboard use the same step goal (7,800 is under it in both)', home.score < 100 && board.parts.steps === 0, `home=${home.score} board=${board.parts.steps}`);
  S.profile.stepGoal = 0;
  check('§4 a step goal of 0 means steps are not one of their goals (no points, no failure)', weekScore(S, WS, NOW).parts.steps === 0 && weekScore(S, WS, NOW).tips.every(t => t.part !== 'steps'));
}
// Totals stay 0–100 with every category capped.
{
  const S = base(); for (let d = 0; d < 7; d++) { S.sessions.push({ at: WS + d * D + 9 * H, ex: 'squat', reps: 8 }); S.calm.push({ at: WS + d * D + 10 * H }); S.food.steps[K(WS + d * D)] = 20000; S.readiness.push({ at: WS + d * D + 7 * H, fatigue: 1, sleepQ: 1, stress: 1, soreness: 1 }); }
  const r = weekScore(S, WS, WS + 7 * D - 1);
  check('caps: every part within its maximum and the total within 0–100', Object.entries(r.parts).every(([k, v]) => v >= 0 && v <= MAX[k]) && r.score >= 0 && r.score <= 100, JSON.stringify(r.parts));
}
console.log(fails ? `scoring regressions: ${fails} of ${n} FAILED` : `scoring regressions: all ${n} pass`);
process.exit(fails ? 1 : 0);
