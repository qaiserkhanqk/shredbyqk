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
import { runDone, runUndo } from '../js/run-ui.js';
import { sessionIndex } from '../js/evidence.js';
import * as PROG from '../js/progression.js';
import * as WALK from '../js/walking.js';
import { stepGoal } from '../js/evidence.js';
import { daysLeft } from '../js/activity-gate.js';
import { forgetHealth, FORGET_TEXT, healthCardHTML } from '../js/health-ui.js';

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
  // 22 Dec 2026: for the totals, the same overnight session is dated two days before the real clock. rollup takes no
  // clock and drops day-level detail older than 400 days from the real one (js/volume.js), so with the fixed
  // 18 Dec 2026 date "N.days[...] === 500" would have failed from January 2028.
  const d0 = new Date(); d0.setDate(d0.getDate() - 2); d0.setHours(23, 30, 0, 0);
  const k0 = `${d0.getFullYear()}-${String(d0.getMonth() + 1).padStart(2, '0')}-${String(d0.getDate()).padStart(2, '0')}`;
  const N = rollup({ sessions: night.map((s, i) => ({ ...s, at: d0.getTime() + i * 70 * 60e3, workoutDay: k0 })) });
  ok('overnight session: one workout and one active day, on the day it started', N.workouts === 1 && N.activeDays === 1 && N.days[k0] === 500 && Object.keys(N.days).length === 1, N);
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

/* ---------- Strength row: a poor camera view never holds back the next target; two sessions stay two ---------- */
{
  const SQ = { id: 'squat', equipment: 'Barbell', pattern: 'squat' }, t = at(10, 8);
  const sets = (unsure, good = 8 - unsure) => [0, 1, 2].map(i => ({ ex: 'squat', at: t + i * 60e3, kg: 60, reps: 8, good, unsure, vl: 0.1, target: 8 }));
  const clear = PROG.nextFor(SQ, sets(0)), poor = PROG.nextFor(SQ, sets(6)), faults = PROG.nextFor(SQ, sets(0, 4));
  ok('control: all reps judged clean → weight goes up', clear.action === 'add' && clear.kg === 65, clear);
  ok('a poor camera view (6 of 8 reps not judged) does not hold the weight back', poor.action === 'add' && poor.kg === 65, poor);
  ok('…and the reason says form was not checked on every set', /wasn.t checked by the camera/.test(poor.why), poor.why);
  ok('control: judged form faults still keep the same weight', faults.action === 'same' && faults.kg === 60, faults);
  const two = [...[0, 1].map(i => ({ ex: 'squat', at: at(10, 8) + i * 60e3, kg: 60, reps: 8, good: 8, workoutId: 'w-am' })), ...[0, 1].map(i => ({ ex: 'squat', at: at(10, 18) + i * 60e3, kg: 40, reps: 12, good: 12, workoutId: 'w-pm' }))];
  ok('two workouts with the same lift on one day are two sessions, not one', PROG.sessionsOf(two, 'squat').length === 2);
  ok('legacy sets without ids still group by day', PROG.sessionsOf(two.map(({ workoutId, ...x }) => x), 'squat').length === 1);
}

/* ---------- Steps row (controls: already right on 22d27c26, pinned so they stay right) ---------- */
{
  const m = WALK.minuteSteps([{ start: at(19, 7), end: at(19, 7, 10), value: 1200, source: { name: 'Watch' } }, { start: at(19, 7), end: at(19, 7, 10), value: 1150, source: { name: 'iPhone' } }]).minutes;
  ok('control: a watch and a phone counting the same walk count once (highest per minute)', Math.round([...m.values()].reduce((a, v) => a + v, 0)) === 1200);
  ok('control: a step goal of 0 is valid and not "failed"', stepGoal({ profile: { stepGoal: 0 } }).eligible === false);
  const ill = { dayBrain: { days: { [OPP.todayKey(at(19, 9))]: { ill: true } } } };
  ok('control: an ill day sets no step or training challenge', activityGate(ill, { now: at(19, 9) }).steps === false && activityGate(ill, { now: at(19, 9) }).exercise === false);
  ok('control: days already on hold are not counted as days left to catch up', daysLeft(at(14, 0), at(17, 9), { S: { holdDays: ['2026-12-19', '2026-12-20'] } }) < daysLeft(at(14, 0), at(17, 9)));
  const W = WALK.startWalking(null, at(1, 9));
  ok('control: a week with no step record keeps the walking target (unknown is not zero)', WALK.walkingWeeks(W, at(9, 12)).at(-1).target === WALK.PLAN.start);
}

/* ---------- Run completion: Done → Undo → Done (additional path) ---------- */
{
  const t0 = at(19, 7), S = { sessions: [], run: { plan: { id: '5k', startedAt: at(1, 9) }, done: {}, log: [] } };
  runDone(S, '3-0', { km: 5, prescribedKm: 5, now: t0 });
  runUndo(S, '3-0');
  runDone(S, '3-0', { km: 5.4, prescribedKm: 5, source: 'actual', now: t0 + 60e3 });
  const runs = S.sessions.filter(s => s.ex === 'run'), d = S.run.done['3-0'];
  ok('Done → Undo → Done leaves exactly one confirmed run', runs.length === 1 && S.run.log.length === 1, { runs: runs.length, log: S.run.log.length });
  ok('…linked by one event id to the plan revision, the plan session and the log row', runs[0].workoutId === d.eventId && S.run.log[0].eventId === d.eventId && runs[0].runKey === '3-0' && runs[0].planId === '5k' && runs[0].planStartedAt === at(1, 9), { run: runs[0], d });
  ok('…with the distance the person ran, the prescription kept beside it', runs[0].km === 5.4 && runs[0].kmSource === 'actual' && runs[0].prescribedKm === 5);
  ok('a second Done on a done session adds nothing', runDone(S, '3-0', { km: 5, now: t0 + 120e3 }) === null && S.sessions.length === 1);
  const day = '2026-12-19', idx = sessionIndex({ sessions: [...S.sessions, { at: at(19, 18), workoutId: 'w-pm', ex: 'squat', reps: 5, kg: 50 }] }, day, day, { now: at(19, 20) })[day] || [];
  ok('a plan run and an evening lift are two sessions on one day', idx.length === 2 && idx.some(x => x.kind === 'run' && x.km === 5.4), idx.map(x => [x.kind, x.km]));
  ok('confirming the prescription is recorded as such', (() => { const X = { sessions: [], run: { done: {}, log: [] } }; runDone(X, '1-0', { km: 3, prescribedKm: 3, now: t0 }); return X.sessions[0].kmSource === 'prescribed'; })());
  // GPS + plan: the plan session links to the recorded run instead of adding a second run; Undo keeps the run.
  const G = { sessions: [{ at: t0, ex: 'run', kind: 'run', km: 5.2, guided: true, workoutId: 'r1', setId: 'r1', runId: 'r1', kmSource: 'gps' }], run: { plan: { id: '5k', startedAt: 1 }, done: {}, log: [] } };
  runDone(G, '3-1', { linkRunId: 'r1', prescribedKm: 5, now: t0 + 600e3 });
  ok('a plan session ticked for a GPS run links to it: one run, GPS distance, plan revision kept', G.sessions.length === 1 && G.sessions[0].runKey === '3-1' && G.sessions[0].km === 5.2 && G.sessions[0].planId === '5k' && G.run.done['3-1'].eventId === 'r1', G);
  runUndo(G, '3-1');
  ok('Undo on a linked GPS run removes the link, never the recorded run', G.sessions.length === 1 && !G.sessions[0].runKey && !G.run.done['3-1'] && !G.run.log.length);
  // Legacy: a run marked done before 19 Dec 2026 (done = a timestamp, no event id) is still undone cleanly.
  const L = { sessions: [{ at: t0 + 3, ex: 'run', name: 'Run', reps: 0, secs: 0, good: 0, guided: true, kind: 'run', km: 5 }, { at: t0 - 864e5, ex: 'run', kind: 'run', km: 5, guided: true }], run: { done: { '2-1': t0 }, log: [{ at: t0 + 1, km: 5, key: '2-1' }] } };
  ok('legacy run entry: Undo removes its session and keeps the older run', runUndo(L, '2-1') && L.sessions.length === 1 && L.sessions[0].at === t0 - 864e5 && !L.run.log.length && !L.run.done['2-1']);
  ok('runner strength (no distance) marks done without a run session', (() => { const X = { sessions: [], run: { done: {}, log: [] } }; runDone(X, '1-s1', { km: 0, now: t0 }); return !!X.run.done['1-s1'] && !X.sessions.length; })());
}

/* ---------- Device data: delete states and honours its exact scope (additional path) ---------- */
{
  const S = {
    health: { asked: { resting_hr: true, sleep: true }, granted: ['resting_hr'], at: 5, status: 'ok', data: { nights: { '2026-12-18': { hrs: 7 } }, daily: { resting_hr: { '2026-12-18': 58 } }, nightly: { hrv_sdnn: { '2026-12-18': 40 } } }, weight: { on: true, write: true, seen: [1] }, food: { on: true, since: 1 } },
    outside: [{ id: 'cricket|1|2', activity: 'cricket', start: 1, end: 2, mins: 60 }],
    healthBody: { fat: [{ at: 1, pct: 20 }], lean: [] }, modelCoverage: { health: '2026-11-01', sleep: 'x' },
    food: { weights: [{ at: 1, kg: 80, src: 'health', hk: 1 }, { at: 2, kg: 79.5 }], log: [{ id: 'm1', at: 3, name: 'Oats' }] },
    sessions: [{ at: 4, ex: 'squat', reps: 5 }], checkins: [{ at: 4, weight: 80 }], healthSaved: [99],
  };
  const keep = JSON.stringify({ s: S.sessions, c: S.checkins, m: S.food.log, saved: S.healthSaved });
  const r = forgetHealth(S);
  ok('delete disconnects: nothing asked or granted, reading switched off, weight and food links off', !Object.keys(S.health.asked).length && S.health.granted === null && S.health.off === true && !S.health.weight.on && !S.health.food.on);
  ok('delete removes every imported copy: readings, outside workouts, scale weigh-ins, body composition, learning window',
    !Object.keys(S.health.data.daily.resting_hr).length && !Object.keys(S.health.data.nights).length && !S.outside.length && !S.healthBody && !S.food.weights.some(w => w.src === 'health') && S.modelCoverage.health === undefined && S.modelCoverage.sleep === 'x', S);
  ok('delete keeps manual records: typed weigh-in, meals, sessions, check-ins, saved-workout list', S.food.weights.length === 1 && S.food.weights[0].kg === 79.5 && JSON.stringify({ s: S.sessions, c: S.checkins, m: S.food.log, saved: S.healthSaved }) === keep);
  ok('it reports what it removed', r.workouts === 1 && r.weighIns === 1 && r.body === true && r.readings >= 3, r);
  ok('the message never claims deletion from the device store', /keeps its own copy/.test(FORGET_TEXT) && !/deleted from (Apple Health|Health Connect)/i.test(FORGET_TEXT));
  ok('after delete, no "delete" button is offered for an empty store', !/healthForget"/.test(healthCardHTML(S)));
  ok('control: connected with readings, the card states the exact scope', (() => { const h = healthCardHTML({ health: { asked: { resting_hr: true }, data: { daily: { resting_hr: { d: 1 } } } } }); return /id="healthForget"/.test(h) && /What you typed in yourself stays/.test(h) && /Nothing is deleted from/.test(h); })());
}

console.log(`\njourney-training: ${n - fail} of ${n} passed`);
if (fail) process.exit(1);
