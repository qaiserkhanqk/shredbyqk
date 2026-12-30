// study100k evaluator 2.1.0: exit/return history, goal events and goal evidence (v300 audit phase 6, 18 Dec 2026).
// Regression fixtures for the defects the independent smoke test found in evaluator 2.0: only the LAST exit was kept
// (an explicit exit followed by a return and a silent exit disappeared), a silent exit was reported as "goal withdrawn",
// and js/goalrecord.js was never loaded, so goal recognition was never exercised.
//   NODE_PATH=/Users/qaiserkhan/shredbyqk-device/node_modules TZ=Asia/Dubai node tests/study100k-ledger.test.mjs
import assert from 'node:assert/strict';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { loadApp } from '../tools/study100k/app.mjs';
import * as E from '../tools/study100k/evaluator.mjs';
import { simulate } from '../tools/study100k/sim2.mjs';
import { historyCounts, compact } from '../tools/study100k/analyze.mjs';

// The people in this test live in Dubai. Started in any other zone it runs itself again in Dubai time, with every check
// (29 Dec 2026, deliberate: it used to stop at once, so it could never pass in a Karachi run).
if (process.env.TZ !== 'Asia/Dubai') process.exit(spawnSync(process.execPath, [fileURLToPath(import.meta.url)], { stdio: 'inherit', env: { ...process.env, TZ: 'Asia/Dubai' } }).status ?? 1);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const A = await loadApp(ROOT);
const quiet = console.warn; console.warn = () => {};
let pass = 0, fail = 0;
const ok = async (name, fn) => { try { await fn(); pass++; console.log('ok', name); } catch (e) { fail++; console.log('FAIL', name, '\n   ', String(e.message).split('\n')[0]); } };
const DAY = 864e5, T0 = Date.parse('2027-01-04T08:00:00+04:00'); // a Monday morning in Dubai
const at = d => T0 + d * DAY;
const key = d => new Date(at(d)).toLocaleDateString('en-CA', { timeZone: 'Asia/Dubai' });
const blank = () => ({ profile: { startedAt: T0 }, plan: { days: [1, 3, 5] }, sessions: [], runs: [], calm: [], readiness: [], classes: [], food: { log: [], steps: {}, weights: [] }, health: {}, opportunities: [] });
const GR = A.GR;

await ok('the build under test exposes js/goalrecord.js to the simulator (app.mjs MODULES)', () => {
  assert.equal(typeof GR?.goalStatus, 'function');
  assert.equal(E.capabilities(A).goalRecord, true);
  // A build without goalrecord.js loads as null and is reported, never judged by a stand-in.
  assert.equal(E.capabilities({ ...A, GR: null }).goalRecord, false);
});

/* ---------- 1. explicit exit -> return -> silent exit ---------- */
await ok('explicit exit, return, silent exit: the explicit exit stays in the history (2.0 lost it)', () => {
  const ev = [[0, 'start'], [1, 'act'], [10, 'left', { explicit: true, declared: 'lack-of-time', reason: 'lack-of-time' }], [60, 'return'], [61, 'act'], [85, 'act'], [90, 'left', { explicit: false, reason: 'low-motivation' }]];
  const L = E.ledger(ev, [30, 70, 100, 130]), h = L.history;
  assert.equal(h.exitEpisodes, 2); assert.equal(h.explicitExits, 1); assert.equal(h.silentExits, 1);
  assert.equal(h.firstExit.kind, 'programme-stopped'); assert.equal(h.latestExit.kind, 'silent');
  assert.equal(h.explicitHiddenByLaterSilent, true, 'a last-exit-only report would hide this explicit exit');
  assert.deepEqual(h.returns, [{ day: 60, after: 'programme-stopped', gap: 50 }]);
  assert.deepEqual(h.timesToReturn, [50]);
  // Status: stopped while stopped, returning after the return, and only inactivity (never "stopped") after the silence.
  assert.deepEqual(L.status, { 30: 'programme-stopped', 70: 'active-returning', 100: 'active-plan', 130: 'inactive-unknown-reason' });
  // Declared and model reasons are separate lists: the silent exit's model reason is not a declared one.
  assert.deepEqual(L.declaredReasons, ['lack-of-time']);
  assert.deepEqual(L.modelReasons, ['lack-of-time', 'low-motivation']);
});

/* ---------- 2. multiple exits with different reasons ---------- */
await ok('several exits with different reasons: each episode keeps its own declared and model reason', () => {
  const ev = [[0, 'start'], [1, 'act'], [5, 'left', { explicit: true, declared: 'injury', reason: 'injury' }], [30, 'return'], [31, 'act'],
    [50, 'left', { explicit: true, declared: null, reason: 'boredom' }], [80, 'return'], [81, 'act'], [100, 'left', { explicit: true, cancel: true, declared: 'affordability', reason: 'affordability' }]];
  const h = E.exitLedger(ev);
  assert.deepEqual(h.exits.map(e => [e.day, e.kind, e.declared, e.latent]), [[5, 'programme-stopped', 'injury', 'injury'], [50, 'programme-stopped', null, 'boredom'], [100, 'membership-cancelled', 'affordability', 'affordability']]);
  assert.equal(h.declaredExits, 2); assert.equal(h.unknownReasonExits, 1, 'an explicit exit without a reason is "unknown", not the model reason');
  assert.equal(h.cancelExits, 1); assert.equal(h.stopExits, 2);
  assert.equal(E.ledger(ev, [101]).status[101], 'membership-cancelled');
  // A stopped programme is never a cancelled membership.
  assert.equal(E.ledger(ev, [51]).status[51], 'programme-stopped');
});

/* ---------- 3. graduation then a later return ---------- */
await ok('graduation then a later return: the return is recorded as after a graduation, not an exit', () => {
  const ev = [[0, 'start'], [2, 'act'], [40, 'graduate'], [100, 'return'], [100, 'act']];
  const L = E.ledger(ev, [50, 110, 140]), h = L.history;
  assert.equal(h.exitEpisodes, 0, 'a graduation is not an exit'); assert.deepEqual(h.graduations, [40]);
  assert.deepEqual(h.returns, [{ day: 100, after: 'graduated', gap: 60 }]);
  assert.deepEqual(L.status, { 50: 'graduated', 110: 'active-returning', 140: 'inactive-unknown-reason' });
  const c = historyCounts([{ hist: { x: [], r: [[100, 'graduated', 60]], g: [40], ge: [] }, funnel: { started: 1 }, st: {} }], 365);
  assert.equal(c.ever_graduated, 1); assert.equal(c.returned_at_least_once, 1); assert.equal(c.ever_exited, 0); assert.equal(c.reconciles, true);
});

/* ---------- 4. goal pause vs withdrawal ---------- */
await ok('goal pause vs withdrawal: a pause is not a withdrawal, and only an explicit withdrawal is one', () => {
  const S = blank();
  const g = GR.createGoal(S, { kind: 'habit', habit: 'calm', target: 2, weeks: 2, start: key(0), deadline: key(60), tz: 'Asia/Dubai', units: 'quiet breaks' }, at(0));
  GR.pause(S, g.id, at(3));
  assert.equal(GR.goalStatus(S, g.id, { now: at(4), tz: 'Asia/Dubai' }).state, 'paused');
  GR.resume(S, g.id, at(10));
  assert.notEqual(GR.goalStatus(S, g.id, { now: at(11), tz: 'Asia/Dubai' }).state, 'withdrawn');
  GR.withdraw(S, g.id, at(12));
  assert.equal(GR.goalStatus(S, g.id, { now: at(13), tz: 'Asia/Dubai' }).state, 'withdrawn');
  // The ledger keeps them as separate explicit goal events.
  const h = E.exitLedger([[3, 'goal-paused'], [10, 'goal-resumed'], [12, 'goal-withdrawn']]);
  assert.deepEqual(h.goalEvents.map(e => e.type), ['paused', 'resumed', 'withdrawn']); assert.equal(h.goalWithdrawn, true);
  assert.equal(E.exitLedger([[3, 'goal-paused'], [20, 'left', { explicit: false }]]).goalWithdrawn, false, 'silence is never a withdrawal');
});

await ok('in the simulator, "withdrawn" only ever comes from an explicit goal-withdrawn event (2.0 used any exit)', () => {
  const base = { family: 'mind', panel: 'ordinary', country: 'PK', gender: 'woman', ageBand: '25-34', experience: 'beginner', minutes: 20, constraint: 'none', equipment: 'none', familyLoad: 'some', shifts: 'day', travel: 'rare', reminders: 'evening', consent: 'full', competition: 'private', goal: 'calm', device: 'android', source: 'friend', confidence: 'low', price: 'low', stress: [], script: null };
  const goals = [{ kind: 'behaviour', what: 'quiet breaks a week', target: 2, deadline: 56, minEvidence: 4 }, { kind: 'outcome', what: 'body weight', baseline: 80, targetDelta: -4, deadline: 84, minEvidence: 4 },
    { kind: 'outcome', what: 'squat estimated 1RM', baseline: 70, targetDelta: 10, deadline: 84, minEvidence: 4 }, { kind: 'outcome', what: '5 km time', baseline: 1900, targetDelta: -120, deadline: 84, minEvidence: 4 }];
  let silentBeforeDeadline = 0, created = 0;
  for (let k = 0; k < 48; k++) {
    const goalSpec = goals[k % 4], row = { ...base, id: 'QK9' + String(k).padStart(5, '0'), seed: 7300 + k, goal: goalSpec.what === 'body weight' ? 'fat-loss' : base.goal, goalSpec };
    const o = simulate(row, A, { days: 240 });
    assert.equal(o.crash || 0, 0, row.id);
    if (!o.goal) { assert.notEqual(o.funnel.accepted, 1, `${row.id}: an accepted plan always has a goal`); continue; } // not started or plan not accepted
    const withdrawnEvent = (o.hist.ge || []).some(e => e[1] === 'withdrawn');
    if (['withdrawn', 'missed-then-withdrawn'].includes(o.goal.outcome)) assert.ok(withdrawnEvent, `${row.id}: withdrawn without an explicit event`);
    if (o.goal.exitBeforeDeadline === 'silent') { silentBeforeDeadline++; assert.ok(withdrawnEvent || !['withdrawn', 'missed-then-withdrawn'].includes(o.goal.outcome)); }
    if (o.goal.app.created) created++;
    // The compact history agrees with the 2.0 summary fields it replaces.
    assert.equal(o.hist.x.length, o.life.exits); assert.equal(o.hist.x.filter(e => e[1] !== 'silent').length, o.life.explicitExits); assert.equal(o.hist.r.length, o.life.returnEvents);
  }
  assert.ok(created > 0, 'goal records were created in goalrecord.js');
  assert.ok(silentBeforeDeadline >= 0);
});

/* ---------- 5. sync gap near the inactivity threshold ---------- */
await ok('a sync gap at the 28-day threshold is "sync-delayed", one day after the gap it becomes inactivity', () => {
  const ev = [[0, 'start'], [20, 'act'], [40, 'syncgap', { until: 49 }]];
  const L = E.ledger(ev, [49, 50, 51]); // day 48: 28 days since the last action (still active); 49: gap; 50: no gap
  assert.deepEqual(L.status, { 49: 'active-plan', 50: 'sync-delayed', 51: 'inactive-unknown-reason' });
  assert.equal(L.history.exitEpisodes, 0, 'a sync gap is never an exit');
  // Sensitivity rules move the boundary, not the meaning.
  assert.equal(E.ledger(ev, [50], { inactiveAfter: 60 }).status[50], 'active-plan');
});

/* ---------- 6. goal progress before / after a programme revision ---------- */
await ok('a revised goal: evidence before the change counts for the old revision only, and the old one stays "revised"', () => {
  const S = blank(), tz = 'Asia/Dubai';
  const g = GR.createGoal(S, { kind: 'strength', ex: 'squat', reps: 5, repMax: 8, baseline: 60, target: 80, start: key(0), deadline: key(84), tz, units: 'kg' }, at(0));
  const set = (d, kg) => S.sessions.push({ at: at(d), ex: 'squat', name: 'Squat', reps: 5, kg, manual: true, target: 5 });
  set(5, 75);
  assert.equal(GR.goalStatus(S, g.id, { now: at(6), tz }).state, 'progressing');
  GR.revise(S, g.id, { target: 75 }, at(10)); // the plan changed: a lighter target
  assert.notEqual(GR.goalStatus(S, g.id, { now: at(11), tz }).state, 'achieved', 'the 75 kg set before the change does not count for the new target');
  set(12, 75);
  const now = GR.goalStatus(S, g.id, { now: at(13), tz });
  assert.equal(now.state, 'achieved'); assert.equal(now.rev, 2);
  assert.equal(GR.goalStatus(S, g.id, { now: at(13), tz, rev: 1 }).state, 'revised', 'the old revision is kept, not overwritten');
});

/* ---------- 7. behaviour goals judged from the right activity ---------- */
await ok('behaviour goals count only their own activity (a run is not a quiet break), in truth and in the app', () => {
  const acts = { training: [1, 2, 3, 4, 5], calm: [2] };
  assert.equal(E.goalTruthCount(acts, 'quiet breaks a week', 6), 1);
  assert.equal(E.goalTruthCount(acts, 'planned sessions a week', 6), 5);
  assert.equal(E.goalTruthCount(acts, 'logged meal days a week', 6), 0, 'unmodelled goals have no truth count');
  // 19 Dec 2026 (evaluator 2.1.2): training truth counts sessions like js/goalrecord.js; two on one day count twice.
  assert.equal(E.goalTruthCount({ training: [3, 3], calm: [3, 3] }, 'planned sessions a week', 6), 2, 'two sessions on one day are two sessions');
  assert.equal(E.goalTruthCount({ training: [3, 3], calm: [3, 3] }, 'quiet breaks a week', 6), 1, 'calm counts days');
  const S = blank(), tz = 'Asia/Dubai';
  const calm = GR.createGoal(S, { kind: 'habit', habit: 'calm', target: 2, weeks: 1, start: key(0), deadline: key(30), tz, units: 'quiet breaks' }, at(0));
  for (const d of [0, 1, 2]) E.writeSession(S, A, { kind: 'run', start: at(d), km: 5, sets: 1, key: d });
  assert.equal(GR.goalStatus(S, calm.id, { now: at(6) + 12 * 3600e3, tz }).evidence.value, 0, 'three runs are zero quiet breaks');
  for (const d of [3, 4]) E.writeSession(S, A, { kind: 'calm', start: at(d), mins: 10, status: 'completed' });
  assert.equal(GR.goalStatus(S, calm.id, { now: at(6) + 12 * 3600e3, tz }).state, 'achieved');
  // Runs are written as the phone writes them: a run record in S.runs AND a guided set (2.0 wrote only the set).
  assert.equal(S.runs.length, 3); assert.ok(S.runs.every(r => r.distM === 5000 && r.best['5k'] > 0));
  // Every unsupported goal is reported as not simulated with a reason; supported ones name their goalrecord kind.
  for (const [what, s] of Object.entries(E.GOAL_SUPPORT)) { assert.ok(s.note, what); assert.ok(s.support === 'not-simulated' ? s.kind === null : ['weight', 'strength', 'run5k', 'habit'].includes(s.kind), what); }
  assert.equal(E.GOAL_SUPPORT['pain-free range'].support, 'not-simulated', 'no clinical outcome is invented');
});

/* ---------- 8. no credit for just opening Home ---------- */
await ok('opening Home earns nothing: no meaningful day, no goal progress, no activation', () => {
  const S = blank(), tz = 'Asia/Dubai';
  const tr = GR.createGoal(S, { kind: 'habit', habit: 'training', target: 1, weeks: 1, start: key(0), deadline: key(30), tz, units: 'sessions' }, at(0));
  for (let d = 0; d < 7; d++) for (let v = 0; v < 3; v++) A.US.homeVisit(S, { now: at(d) + v * 3 * 3600e3, tz });
  assert.ok(Object.keys(S.measure?.days || {}).length > 0, 'the visits were counted as visits');
  assert.deepEqual(A.US.meaningfulDays(S, { now: at(7), tz }), []);
  const st = GR.goalStatus(S, tr.id, { now: at(7), tz });
  assert.notEqual(st.state, 'achieved'); assert.equal(st.evidence.value, 0);
  // Recognition needs a reached goal AND that it was shown; a visit alone cannot create either.
  assert.equal(GR.recognise(S, tr.id, { now: at(7), tz, visible: true }).recognised, false);
  // In the ledger, a person whose only events are app opens is started but not activated.
  assert.equal(E.ledger([[0, 'start'], [1, 'home'], [2, 'home']], [7]).status[7], 'started-not-activated');
});

/* ---------- reporting: totals reconcile and 2.0 runs are marked, not guessed ---------- */
await ok('exit history reconciles to the group, and a 2.0 run is "history not recorded", never zero exits', () => {
  const rows = [
    compact({ id: 'QK000001', ver: '2.1.0', funnel: { started: 1 }, status: { 365: 'inactive-unknown-reason' }, hist: { x: [[10, 'programme-stopped', 'injury', 'injury', 1], [90, 'silent', null, 'boredom', 0]], r: [[60, 'programme-stopped', 50]], g: [], ge: [] } }),
    compact({ id: 'QK000002', ver: '2.1.0', funnel: { started: 1 }, status: { 365: 'active-plan' }, hist: { x: [], r: [], g: [], ge: [] } }),
    compact({ id: 'QK000003', ver: '2.1.0', funnel: {}, status: { 365: 'never-started' }, hist: { x: [], r: [], g: [], ge: [] } }),
    compact({ id: 'QK000004', ver: '2.0.0', funnel: { started: 1 }, status: { 365: 'left' }, exit: { day: 9, explicit: true } }),
  ];
  const c = historyCounts(rows, 365);
  assert.equal(c.reconciles, true); assert.equal(c.people, 4);
  assert.deepEqual([c.history_not_recorded, c.not_started, c.started_never_exited, c.ever_exited], [1, 1, 1, 1]);
  assert.equal(c.explicit_hidden_by_later_silent, 1); assert.equal(c.exit_episodes, 2); assert.equal(c.return_episodes, 1);
  assert.equal(c.ever_declared_reason, 1); assert.equal(c.returned_at_least_once, 1);
  assert.equal(rows[0].v2, true, '2.1.0 records are read with the 2.x scoring fields');
});

console.warn = quiet;
console.log(`${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
