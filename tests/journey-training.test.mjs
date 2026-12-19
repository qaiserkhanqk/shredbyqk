// Journey brief 19 Dec 2026, training evidence (checks 06, 07, 08, 09, 23 and the run / device-data paths).
// Synthetic records only. Each block names the defect it reproduces; every case here failed on 22d27c26 unless it is
// marked "control" (a behaviour that was already right and must stay right).
// Run: TZ=Asia/Dubai node tests/journey-training.test.mjs  (and TZ=Asia/Karachi)
import { rollup, workoutSummary, workoutsIn, uniqueSets } from '../js/volume.js';
import { todaySummary } from '../js/done-ui.js';
import { formScore, formCoverage } from '../js/formscore.js';
import * as store from '../js/store.js';
import * as BO from '../js/brain-outcomes.js';
import * as OPP from '../js/opportunity.js';
import * as BR from '../js/barrier.js';
import * as M from '../js/membership.js';
import { activityGate } from '../js/activity-gate.js';
import { dueToday } from '../js/reminders.js';

let fail = 0, n = 0;
const ok = (name, pass, extra) => { n++; if (!pass) fail++; console.log(`${pass ? 'ok  ' : 'FAIL'} ${name}${pass ? '' : ' ' + JSON.stringify(extra ?? '')}`); };
const at = (d, h, m = 0) => new Date(2026, 11, d, h, m).getTime();

/* ---------- 08 · durable workout ids ---------- */
{
  const sets = [
    { at: at(19, 8), workoutId: 'w-am', ex: 'squat', reps: 10, kg: 10 }, { at: at(19, 8, 20), workoutId: 'w-am', ex: 'squat', reps: 10, kg: 10 },
    { at: at(19, 17), workoutId: 'w-pm', ex: 'bench', reps: 5, kg: 20 }, { at: at(19, 17, 25), workoutId: 'w-pm', ex: 'bench', reps: 5, kg: 20 },
  ];
  const T = rollup({ sessions: sets });
  ok('two same-day workouts: two sessions, one active day', T.workouts === 2 && T.activeDays === 1, { w: T.workouts, d: T.activeDays });
  const S = { sessions: sets };
  const pm = todaySummary(S, at(19, 18)), am = todaySummary(S, at(19, 18), { workoutId: 'w-am' });
  ok('Finish summarises the evening session only (no 542-minute span)', pm.minutes === 27 && pm.sets === 2 && pm.kg === 200 && pm.sessionsToday === 2, pm);
  ok('…and the morning one by its id', am.minutes === 22 && am.kg === 200 && am.workoutId === 'w-am', am);
  ok('the morning session is history for the evening one, not part of it', pm.number === 2, pm.number);
  const stale = todaySummary({ sessions: [...sets, { at: at(10, 9), workoutId: 'w-old', ex: 'row', reps: 8, kg: 30 }] }, at(19, 18), { workoutId: 'w-old' });
  ok('a stale workout id never hides the session just finished', stale?.workoutId === 'w-pm', stale?.workoutId);

  // Offline duplicates: the same set saved twice (a retry, a restored copy) has the same sync key ex@at.
  const dup = [...sets, { ...sets[2] }, { ...sets[3] }];
  const D = rollup({ sessions: dup });
  ok('offline duplicate sets count once in totals', D.sets === 4 && D.kg === 400 && D.workouts === 2, D);
  ok('…and once in the Finish summary', todaySummary({ sessions: dup }, at(19, 18)).kg === 200);
  ok('control: two real sets a minute apart both count', uniqueSets([{ ex: 'squat', at: 1, reps: 5 }, { ex: 'squat', at: 60001, reps: 5 }]).length === 2);

  // A linked device copy (the watch's set names the phone workout) is the same workout.
  const watch = [{ at: at(19, 8), workoutId: 'w-am', ex: 'squat', reps: 10, kg: 10 }, { at: at(19, 8, 5), sameWorkoutAs: 'w-am', workoutId: 'watch-9', ex: 'squat', reps: 10, kg: 10, device: 'watch' }];
  ok('a linked watch copy is the same workout', rollup({ sessions: watch }).workouts === 1);

  // Overnight: started 23:30 on the 18th, finished 00:40 on the 19th. One workout, on its intended day.
  const night = [{ at: at(18, 23, 30), workoutId: 'w-n', workoutDay: '2026-12-18', ex: 'squat', reps: 5, kg: 50 }, { at: at(19, 0, 40), workoutId: 'w-n', workoutDay: '2026-12-18', ex: 'squat', reps: 5, kg: 50 }];
  const N = rollup({ sessions: night });
  ok('overnight session: one workout and one active day, on the day it started', N.workouts === 1 && N.activeDays === 1 && N.days['2026-12-18'] === 500, N);
  const ns = todaySummary({ sessions: night }, at(19, 0, 45));
  ok('overnight Finish keeps every set of the session', ns?.sets === 2 && ns.minutes === 72, ns);
  ok('Finish for an old workout is not shown the next afternoon', todaySummary({ sessions: night }, at(20, 15)) === null);

  // Legacy input: sets without any id. Same-day sets stay one workout, as before (old phones, imported backups).
  const legacy = [{ at: at(19, 8), ex: 'squat', reps: 5, kg: 50 }, { at: at(19, 9), ex: 'squat', reps: 5, kg: 50 }, { at: at(18, 9), ex: 'squat', reps: 5, kg: 40 }];
  const L = rollup({ sessions: legacy });
  ok('legacy sets without ids: one workout per day', L.workouts === 2 && L.activeDays === 2, L);
  ok('legacy Finish: today\'s sets, yesterday as history', todaySummary({ sessions: legacy }, at(19, 10)).sets === 2);
  ok('legacy Finish: nothing today, nothing shown', todaySummary({ sessions: legacy.slice(2) }, at(19, 10)) === null);
  const old = { sessions: legacy, totals: { upTo: Date.now(), kg: 1, reps: 1, sets: 1, workouts: 1, days: {}, weeks: {}, months: {} } };
  ok('totals saved by an older version are recounted once', rollup(old).v === 2 && old.totals.workouts === 2, old.totals);
  ok('like-for-like: "vs last time" compares with the last workout, not the whole day',
    workoutSummary([{ at: at(19, 17), workoutId: 'b', ex: 'squat', reps: 10, kg: 20 }], [{ at: at(19, 8), workoutId: 'a', ex: 'squat', reps: 10, kg: 10 }, { at: at(12, 8), workoutId: 'z', ex: 'squat', reps: 10, kg: 40 }]).change === 100);
  ok('workoutsIn orders sessions by start', workoutsIn(sets).map(g => g.id).join() === 'w-am,w-pm');
}

/* ---------- 09 · judged reps and coverage ---------- */
{
  const cam = [{ ex: 'squat', at: at(19, 8), reps: 10, good: 8, unsure: 2 }];
  ok('Finish and Progress agree: 8 clean of 8 judged is 100%', workoutSummary(cam).form === 100 && formScore(cam) === 100);
  ok('Finish carries the coverage it used', JSON.stringify(workoutSummary(cam).formCoverage) === '{"assessed":8,"counted":10}');
  const thin = [{ ex: 'squat', at: at(19, 8), reps: 10, good: 3, unsure: 7 }];
  ok('fewer than half the reps judged: no percentage on either screen', workoutSummary(thin).form === null && formScore(thin) === null, formCoverage(thin));
  ok('unassessed sets (no clean count, hand-logged) never enter the score', formCoverage([{ reps: 10 }, { reps: 10, good: 0, manual: true }, ...cam]).counted === 10);
  ok('Finish still needs 5 judged reps', workoutSummary([{ ex: 'squat', at: 1, reps: 4, good: 4 }]).form === null);
  ok('demo sets are never judged', formScore([{ reps: 10, good: 2, demo: true }]) === null);
}

/* ---------- 23 · Home weekly total and streak ---------- */
{
  const now = Date.now();
  const S = { sessions: [{ at: now - 60e3, reps: 6, demo: true }, { at: now - 60e3, reps: 6, deleted: true }, { at: now - 60e3, reps: 5, type: 'W' }, { at: now + 3 * 36e5, reps: 5 }], checkins: [{ at: now - 60e3, confirmed: false }] };
  ok('demo, deleted, warm-up, future and unconfirmed entries make no active day', store.thisWeek(S) === 0 && store.streak(S) === 0 && store.daysSinceLast(S) === null);
  const R = { sessions: [{ at: now - 60e3, ex: 'squat', reps: 6 }, { at: now - 120e3, ex: 'bench', reps: 6 }], checkins: [] };
  ok('control: real work today is one active day', store.thisWeek(R) === 1 && store.activeDays(R).size === 1);
}

/* ---------- 06 · lighter days: unknown is not "not done" ---------- */
{
  const now = at(19, 20), base = { profile: { planAcceptedAt: now - 35 * 864e5 }, plan: { days: [1, 3, 6] }, sessions: [], checkins: [] };
  const lighter = [{ rule: 'r', setting: 'intensity', value: 'lighter' }];
  const S = structuredClone(base);
  for (const d of ['2026-12-07', '2026-12-09', '2026-12-14', '2026-12-16']) BO.record(S, { day: d, changes: lighter }, now);
  BO.score(S, now);
  // Scored as unknown once a week has passed (late logs are picked up until then); never "not done".
  ok('four unlogged planned lighter days stay unknown', S.dayBrain.outcomes.log.every(e => e.result?.done !== false) && S.dayBrain.outcomes.tally.r.unknown === 2 && S.dayBrain.outcomes.tally.r.pending === 2 && S.dayBrain.outcomes.tally.r.noDifference === 0, S.dayBrain.outcomes.tally);
  ok('…and the plan card says nothing', BO.lighterLine(S.dayBrain.outcomes.log, lighter, '2026-12-19') === null);
  const T = structuredClone(base); T.oppLog = [{ day: '2026-12-07', id: 'plan', status: 'missed' }, { day: '2026-12-09', id: 'plan', status: 'completed' }];
  T.sessions = [{ at: at(14, 18), ex: 'squat', reps: 5, kg: 40 }, { at: at(16, 18), ex: 'squat', reps: 5, kg: 40 }];
  for (const d of ['2026-12-07', '2026-12-09', '2026-12-14', '2026-12-16']) BO.record(T, { day: d, changes: lighter }, now);
  BO.score(T, now);
  ok('control: a confirmed miss, a reported session and logged sets are known', T.dayBrain.outcomes.log.map(e => e.result?.done).join() === 'false,true,true,true');
  ok('control: line with 4 known days', BO.lighterLine(T.dayBrain.outcomes.log, lighter, '2026-12-19') === 'Last 4 lighter days: you finished 3 of 4');
}

/* ---------- 07 · one Finish exit from both entries ---------- */
{
  const now = at(19, 20), day = OPP.todayKey(now);
  const mk = () => ({ profile: { planAcceptedAt: now - 35 * 864e5 }, plan: { days: [1, 2, 3, 4, 5, 6, 0], time: '07:00' }, sessions: [{ at: now - 864e5, ex: 'squat', reps: 5, kg: 50 }], checkins: [], barrier: { pending: { kind: 'recurring' } }, membership: { source: 'fixture', name: 'Coaching', status: 'active' } });
  for (const [label, go] of [['Home goal card', S => BR.goalChoice(S, 'finish', now)], ['Me → goal reached', S => M.afterGoal(S, 'finish', now)]]) {
    const S = mk(), before = JSON.stringify({ s: S.sessions, m: S.membership });
    go(S);
    const nextWeek = OPP.range(S, day, OPP.keyAdd(day, 7), now);
    ok(`${label}: future planned days are retired`, nextWeek.length > 0 && nextWeek.every(x => x.status === 'void'), nextWeek.map(x => x.status));
    ok(`${label}: no training prompt or reminder`, activityGate(S, { now }).exercise === false && dueToday(S.plan, { now: at(20, 6, 30), skip: d => !activityGate(S, { now: d.getTime() }).exercise }) === false);
    ok(`${label}: pending question dropped, private summary saved`, S.barrier.pending === null && /Your plan to keep/.test(S.goalNext?.summary || '') && S.goalNext.choice === 'finish');
    ok(`${label}: history and membership untouched`, JSON.stringify({ s: S.sessions, m: S.membership }) === before);
  }
  ok('control: "Keep my routine" retires nothing', (() => { const S = mk(); BR.goalChoice(S, 'routine', now); return OPP.range(S, OPP.keyAdd(day, 1), OPP.keyAdd(day, 1), now)[0]?.status === 'planned' && !S.goalNext; })());
}

console.log(`\njourney-training: ${n - fail} of ${n} passed`);
if (fail) process.exit(1);
