// One auditable goal record per client, goal and revision (owner's brief §5A, 18 Dec 2026), plus department finding T1
// (a weight personal best ignored technique faults). Written before js/goalrecord.js existed.
// Run: TZ=Asia/Dubai node tests/goal-record.test.mjs
import * as GR from '../js/goalrecord.js';
import * as BE from '../js/bests.js';
import * as BR from '../js/barrier.js';
import * as M from '../js/membership.js';
let pass = 0, fail = 0;
const ok = (n, c, d) => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${!c && d !== undefined ? '  — ' + JSON.stringify(d) : ''}`); };
const TZ = 'Asia/Dubai', DAY = 864e5;
const T = (d, h = 9, m = 0) => Date.UTC(2026, 11, d, h - 4, m); // Dubai local, December 2026
const J = (d, h = 9) => Date.UTC(2027, 0, d, h - 4);           // Dubai local, January 2027
const base = () => ({ ownerUid: 'u1', profile: {}, sessions: [], runs: [], food: { weights: [] }, opportunities: [] });
const weigh = (S, d, kg, x = {}) => S.food.weights.push({ at: T(d, 7), kg, ...x });

/* ---------- No goal, the API shape ---------- */
{
  const S = base(), st = GR.goalStatus(S, 'nope', { now: T(10) });
  ok('no record: state no-goal, nothing achieved', st.state === 'no-goal' && st.firstAchievedAt === null && st.recognisedAt === null, st);
  ok('the state list is the one the simulator reads', ['no-goal', 'achieved', 'progressing', 'pending', 'missed', 'revised', 'withdrawn', 'paused', 'insufficient-evidence'].every(s => GR.STATES.includes(s)) && GR.STATES.length === 9);
}

/* ---------- Weight: on time, late, just short, insufficient, conflicting, retest with sensible weights ---------- */
const weightGoal = (S, x = {}) => GR.createGoal(S, { kind: 'weight', baseline: 82, target: 78, units: 'kg', direction: 'down', start: '2026-12-01', deadline: '2026-12-20', tz: TZ, source: 'profile', ...x }, T(1));
{
  const S = base(), g = weightGoal(S);
  ok('a record holds baseline, target, direction, units, start, deadline, evidence rule and source', g.id && g.rev === 1 && g.baseline === 82 && g.target === 78 && g.direction === 'down' && g.units === 'kg' && g.start === '2026-12-01' && g.deadline === '2026-12-20' && g.evidence?.need === 'measured' && g.source === 'profile', g);
  ok('the record is small (under 2 KB) and lives in S.goalRecords', JSON.stringify(S.goalRecords).length < 2048 && S.goalRecords.length === 1);
  ok('creating the same goal again (a retry) does not add a second record', GR.createGoal(S, { kind: 'weight', baseline: 82, target: 78, units: 'kg', direction: 'down', start: '2026-12-01', deadline: '2026-12-20', tz: TZ, source: 'profile' }, T(1)).id === g.id && S.goalRecords.length === 1);
  for (const [d, kg] of [[2, 81], [6, 79.6]]) weigh(S, d, kg);
  ok('progress with too few recent weigh-ins: insufficient evidence', GR.goalStatus(S, g.id, { now: T(9) }).state === 'insufficient-evidence');
  for (const [d, kg] of [[10, 78.6], [11, 78.3], [12, 78.2]]) weigh(S, d, kg);
  const short = GR.goalStatus(S, g.id, { now: T(12, 12) });
  ok('just short (7-day average 78.7 vs 78): progressing, not achieved', short.state === 'progressing' && short.firstAchievedAt === null && Math.abs(short.evidence.value - 78.675) < 0.02, short);
  const w1 = GR.winAndNext(S, g.id, { now: T(12, 12) });
  ok('just short: one plain win that acknowledges effort without saying the goal was reached', w1.win && !/reached|achieved|did it/i.test(w1.win) && w1.next?.id, w1);
  for (const [d, kg] of [[14, 77.6], [15, 77.4], [16, 77.2]]) weigh(S, d, kg);
  const on = GR.goalStatus(S, g.id, { now: T(17) });
  ok('achieved on time: first achievement is the weigh-in that brought the average to the target', on.state === 'achieved' && on.firstAchievedAt === T(16, 7) && on.evidence.late === false && on.evidence.phase === 'first', on);
  ok('achieved: one plain win and one next choice (maintenance first)', (() => { const w = GR.winAndNext(S, g.id, { now: T(17) }); return /reached/i.test(w.win) && w.next.id === 'keep' && w.others.some(o => o.id === 'finish') && w.others.some(o => o.id === 'pause'); })());
  ok('evaluating again changes nothing (pure: no write on read)', (() => { const b = JSON.stringify(S); GR.goalStatus(S, g.id, { now: T(17) }); GR.winAndNext(S, g.id, { now: T(17) }); return JSON.stringify(S) === b; })());
}
{
  const S = base(), g = weightGoal(S);
  for (const [d, kg] of [[18, 79], [19, 78.8], [20, 78.9], [22, 77], [23, 76.8], [24, 76.6]]) weigh(S, d, kg);
  const late = GR.goalStatus(S, g.id, { now: T(25) });
  ok('achieved late: still achieved, marked late', late.state === 'achieved' && late.evidence.late === true, late);
  const S2 = base(), g2 = weightGoal(S2);
  for (const [d, kg] of [[18, 79], [19, 78.8], [20, 78.9]]) weigh(S2, d, kg);
  ok('deadline passed with valid evidence above target: missed (never "reached")', GR.goalStatus(S2, g2.id, { now: T(22) }).state === 'missed' && !/reached/i.test(GR.winAndNext(S2, g2.id, { now: T(22) }).win));
  const S3 = base(), g3 = weightGoal(S3);
  ok('deadline passed with no evidence at all: insufficient evidence, not missed', GR.goalStatus(S3, g3.id, { now: T(22) }).state === 'insufficient-evidence');
}
{
  // Retest with sensible fixture weights: grams typed as kg, zero and an impossible jump are ignored, a retest counts.
  const S = base(), g = weightGoal(S);
  for (const [d, kg] of [[14, 77700], [15, 0], [15, 7.7], [16, 77.8]]) weigh(S, d, kg);
  ok('implausible weigh-ins (grams, zero, 7.7 kg) are dropped, so one real reading is not enough', GR.goalStatus(S, g.id, { now: T(16, 12) }).state !== 'achieved');
  for (const [d, kg] of [[17, 77.9], [18, 77.6]]) weigh(S, d, kg);
  const st = GR.goalStatus(S, g.id, { now: T(18, 12) });
  ok('…and the retest readings achieve it', st.state === 'achieved' && st.evidence.dropped >= 3, st);
}
{
  // Conflicting sources: a smart scale and a manual entry 3 kg apart on the same morning.
  const S = base(), g = weightGoal(S);
  for (const [d, kg] of [[14, 77.8], [15, 77.7]]) weigh(S, d, kg);
  weigh(S, 16, 77.6, { src: 'scale' }); weigh(S, 16, 80.9, { src: 'manual' });
  const st = GR.goalStatus(S, g.id, { now: T(16, 12) });
  ok('conflicting sources on one day: that day is withheld and a neutral check-in is offered', st.state !== 'achieved' && st.evidence.conflicts === 1 && /which|check/i.test(st.evidence.ask || ''), st);
}

/* ---------- Relapse, regain; first vs repeated vs sustained ---------- */
{
  const S = base(), g = weightGoal(S, { deadline: null });
  for (const d of [8, 9, 10]) weigh(S, d, 77.5);
  ok('first achievement', GR.goalStatus(S, g.id, { now: T(11) }).evidence.phase === 'first');
  for (const d of [20, 21, 22]) weigh(S, d, 79.5);
  const rel = GR.goalStatus(S, g.id, { now: T(23) });
  ok('relapsed: the first achievement stands, the current result does not', rel.state === 'achieved' && rel.firstAchievedAt === T(10, 7) && rel.evidence.phase === 'relapsed' && rel.evidence.current === false, rel);
  for (const d of [29, 30, 31]) weigh(S, d, 77.4);
  const reg = GR.goalStatus(S, g.id, { now: T(31, 12) });
  ok('regained: phase regained, first achievement date unchanged', reg.evidence.phase === 'regained' && reg.firstAchievedAt === T(10, 7), reg);
  const S2 = base(), g2 = weightGoal(S2, { deadline: null });
  for (let d = 8; d <= 31; d += 2) weigh(S2, d, 77.5); for (let d = 2; d <= 14; d += 2) S2.food.weights.push({ at: J(d, 7), kg: 77.4 });
  ok('sustained: still met 4+ weeks after the first achievement', GR.goalStatus(S2, g2.id, { now: J(14, 12) }).evidence.phase === 'sustained');
  ok('repeated progress is not a new first achievement', GR.goalStatus(S2, g2.id, { now: J(14, 12) }).firstAchievedAt === T(12, 7));
}

/* ---------- Strength: comparable movement, technique, rep range, load (and T1) ---------- */
const liftGoal = (S, x = {}) => GR.createGoal(S, { kind: 'strength', ex: 'squat', baseline: 90, target: 100, reps: 5, repMax: 8, units: 'kg', direction: 'up', start: '2026-12-01', deadline: '2026-12-31', tz: TZ, source: 'client' , ...x }, T(1));
const set = (d, kg, reps, x = {}) => ({ ex: 'squat', at: T(d, 18), kg, reps, ...x });
{
  const S = base(), g = liftGoal(S);
  S.sessions.push(set(3, 95, 5), set(5, 100, 3));
  ok('heavier but below the rep range: not achieved (100 kg × 3 is not 100 kg × 5)', GR.goalStatus(S, g.id, { now: T(6) }).state === 'progressing');
  S.sessions.push(set(7, 100, 5, { ex: 'frontSquat' }), set(7, 100, 5, { type: 'W' }), set(7, 100, 5, { guided: true }));
  ok('a different movement, a warm-up or a guided practice set never counts', GR.goalStatus(S, g.id, { now: T(8) }).state === 'progressing');
  S.sessions.push(set(9, 102.5, 5, { good: 1, faults: { depth: 4 } }));
  const flt = GR.goalStatus(S, g.id, { now: T(10) });
  ok('T1: a heavier camera set with technique faults is withheld, with a neutral retest offer', flt.state === 'progressing' && flt.evidence.withheld?.reason === 'technique' && /retest|another go|check/i.test(flt.evidence.ask || ''), flt);
  S.sessions.push(set(11, 100, 6, { good: 6, faults: {} }));
  const okd = GR.goalStatus(S, g.id, { now: T(12) });
  ok('a clean 100 kg × 6 (inside 5–8) achieves it', okd.state === 'achieved' && okd.firstAchievedAt === T(11, 18) && okd.evidence.quality === 'camera-clean', okd);
  S.sessions.push(set(13, 100, 12));
  ok('a set above the rep range is not the comparison (but the first achievement stands)', GR.goalStatus(S, g.id, { now: T(14) }).firstAchievedAt === T(11, 18));
}
{
  const log = [{ ex: 'squat', at: T(1), kg: 100, reps: 5 }, { ex: 'squat', at: T(3), kg: 100, reps: 5 }];
  ok('T1 personal best: a heavier set with faults is not "Heaviest weight"', BE.newBests(log, { ex: 'squat', at: T(5), kg: 110, reps: 5, good: 1, faults: { depth: 4 } }).length === 0);
  ok('T1 personal best: the withheld best is reported for a neutral note', BE.withheldBest(log, { ex: 'squat', at: T(5), kg: 110, reps: 5, good: 1, faults: { depth: 4 } })?.reason === 'technique');
  ok('T1 personal best: a clean camera set still counts', BE.newBests(log, { ex: 'squat', at: T(5), kg: 110, reps: 5, good: 5, faults: {} })[0]?.kind === 'weight');
  ok('T1 personal best: a manual set (no camera) still counts', BE.newBests(log, { ex: 'squat', at: T(5), kg: 110, reps: 5, manual: true })[0]?.kind === 'weight');
  ok('T1 personal best: reps the camera could not judge are not faults', BE.newBests(log, { ex: 'squat', at: T(5), kg: 110, reps: 5, good: 4, unsure: 1, faults: {} })[0]?.kind === 'weight');
  ok('T1 personal best: a set marked as a technique mismatch is withheld', BE.newBests(log, { ex: 'squat', at: T(5), kg: 110, reps: 5, mismatch: true }).length === 0);
}

/* ---------- Deletion and correction ---------- */
{
  const S = base(), g = liftGoal(S);
  const s = set(11, 100, 5); S.sessions.push(set(3, 95, 5), s);
  ok('achieved from one set', GR.goalStatus(S, g.id, { now: T(12) }).state === 'achieved');
  GR.recognise(S, g.id, { now: T(12, 10), visible: true });
  s.deleted = true;
  const st = GR.goalStatus(S, g.id, { now: T(12, 11) });
  ok('deleting the set retracts the achievement; recognition stays on the record as a fact', st.state === 'progressing' && st.firstAchievedAt === null && st.recognisedAt === T(12, 10) && st.evidence.retracted === true, st);
  delete s.deleted;
  GR.correct(S, g.id, { exclude: [GR.evidenceId('set', s)], note: 'logged the wrong weight' }, T(12, 12));
  const c = GR.goalStatus(S, g.id, { now: T(12, 13) });
  ok('the client can correct the record: an excluded set no longer counts, and the correction is audited', c.state === 'progressing' && S.goalRecords[0].corrections.length === 1 && S.goalRecords[0].audit.some(a => a.event === 'corrected'), c);
}

/* ---------- 5 km: eligible distance, comparable timing (treadmill, missing GPS, paused, partial, hybrid) ---------- */
const runGoal = (S, x = {}) => GR.createGoal(S, { kind: 'run5k', baseline: 1800, target: 1560, units: 's', direction: 'down', start: '2026-12-01', deadline: '2026-12-31', tz: TZ, source: 'client', ...x }, T(1));
const run = (d, x) => ({ id: `r${d}${x.tag || ''}`, at: T(d, 6), source: 'gps', trk: 'x', ...x });
{
  const S = base(), g = runGoal(S);
  S.runs.push(run(3, { distM: 4800, movingSec: 1400, elapsedSec: 1400, tag: 'p' }));
  ok('partial run (4.8 km): not eligible', GR.goalStatus(S, g.id, { now: T(4) }).state === 'progressing' || GR.goalStatus(S, g.id, { now: T(4) }).state === 'insufficient-evidence');
  S.runs.push(run(5, { source: 'gps', distM: 0, movingSec: 1500, trk: null, tag: 'g' }));
  S.runs.push(run(6, { distM: 5000, movingSec: 1500, elapsedSec: 1500, treadmill: true, tag: 't' }));
  S.runs.push(run(7, { distM: 6200, movingSec: 1700, elapsedSec: 2100, pauses: 3, best: { '5k': 1380 }, tag: 'z' }));
  S.runs.push(run(8, { distM: 5000, movingSec: 1300, elapsedSec: 1300, hybrid: true, tag: 'h' }));
  const st = GR.goalStatus(S, g.id, { now: T(9) });
  const why = Object.fromEntries((st.evidence.ineligible || []).map(x => [x.id, x.reason]));
  ok('missing GPS, treadmill (outdoor goal), paused and hybrid runs are each set aside with a reason', st.state !== 'achieved' && why.r5g === 'no-distance' && why.r6t === 'treadmill' && why.r7z === 'paused' && why.r8h === 'hybrid' && why.r3p === 'partial', st.evidence);
  S.runs.push(run(10, { distM: 7100, movingSec: 2000, elapsedSec: 2000, best: { '5k': 1540 }, tag: 'ok' }));
  const a = GR.goalStatus(S, g.id, { now: T(11) });
  ok('a continuous GPS run with a 5 km split of 25:40 achieves 26:00', a.state === 'achieved' && a.evidence.value === 1540 && a.firstAchievedAt === T(10, 6), a);
  const S2 = base(), g2 = runGoal(S2, { protocol: 'treadmill' });
  S2.runs.push(run(6, { distM: 5000, movingSec: 1500, elapsedSec: 1500, treadmill: true }));
  ok('a treadmill goal accepts a treadmill 5 km', GR.goalStatus(S2, g2.id, { now: T(7) }).state === 'achieved');
  const S3 = base(), g3 = runGoal(S3);
  S3.runs.push(run(6, { source: 'manual', distM: 5000, movingSec: 1500, elapsedSec: 1500, trk: null }));
  const m = GR.goalStatus(S3, g3.id, { now: T(7) });
  ok('a typed-in 5 km is a self-report: kept distinct, needs the client\'s confirmation', m.state === 'pending' && m.evidence.selfReport === true, m);
  GR.confirm(S3, g3.id, 'yes', T(7, 10));
  const mc = GR.goalStatus(S3, g3.id, { now: T(7, 11) });
  ok('…confirmed: achieved, still marked as self-reported', mc.state === 'achieved' && mc.evidence.selfReport === true && mc.evidence.quality === 'self-report', mc);
}

/* ---------- Habits: eligible opportunities, confirmed completions, planned rest ---------- */
const habitGoal = (S, x = {}) => GR.createGoal(S, { kind: 'habit', habit: 'training', target: 3, per: 'week', weeks: 2, units: 'sessions', direction: 'up', start: '2026-11-30', deadline: '2026-12-27', tz: TZ, source: 'client', ...x }, T(1));
const finished = (S, d, i = 0) => { const id = `w${d}${i}`; S.sessions.push({ ex: 'squat', at: T(d, 18), kg: 60, reps: 5, workoutId: id, workoutDay: `2026-12-${String(d).padStart(2, '0')}` }); S.opportunities.push({ id: `o${d}${i}`, day: `2026-12-${String(d).padStart(2, '0')}`, slot: 'pm', status: 'completed', at: T(d, 19), rev: 1, workoutId: id }); };
{
  const S = base(), g = habitGoal(S);
  for (let i = 0; i < 12; i++) S.sessions.push({ ex: 'squat', at: T(1, 18, i), kg: 60, reps: 5 });
  ok('raw sets are not workouts: 12 sets and no finished session count as no completions', GR.goalStatus(S, g.id, { now: T(7, 20) }).evidence.weeks?.[0]?.done === 0, GR.goalStatus(S, g.id, { now: T(7, 20) }).evidence);
  S.checkins = [{ at: T(2, 20), trained: true }];
  ok('a "Did you train?" yes is a self-report, kept apart from completions', GR.goalStatus(S, g.id, { now: T(7, 20) }).evidence.weeks?.[0]?.self === 1 && GR.goalStatus(S, g.id, { now: T(7, 20) }).evidence.weeks?.[0]?.done === 0);
  for (const d of [1, 3, 5, 8, 10]) finished(S, d);
  ok('two weeks of three needed, week two has two: progressing', GR.goalStatus(S, g.id, { now: T(13, 20) }).state === 'progressing');
  finished(S, 12);
  const a = GR.goalStatus(S, g.id, { now: T(13, 20) });
  ok('third completion in week two: achieved at that completion', a.state === 'achieved' && a.firstAchievedAt === T(12, 18), a);
}
{
  const S = base(), g = habitGoal(S);
  for (const d of [1, 3, 5]) finished(S, d);
  S.opps = { pause: { kind: 'pause', from: '2026-12-07', until: '2026-12-13', at: T(6) } };
  for (const d of [15, 17, 19]) finished(S, d);
  const st = GR.goalStatus(S, g.id, { now: T(20, 20) });
  ok('planned rest: a fully paused week is skipped, not missed, so weeks 1 and 3 achieve it', st.state === 'achieved' && st.evidence.weeks.some(w => w.rest), st.evidence);
  const S2 = base(), g2 = habitGoal(S2);
  S2.opps = { pause: { kind: 'pause', from: '2026-12-01', until: null, at: T(1) } };
  ok('an open pause with nothing achieved: paused', GR.goalStatus(S2, g2.id, { now: T(10) }).state === 'paused');
  const S3 = base(), g3 = habitGoal(S3); GR.pause(S3, g3.id, T(2));
  ok('a goal the client paused: paused', GR.goalStatus(S3, g3.id, { now: T(10) }).state === 'paused');
}

/* ---------- Goals needing a measurement or the client's word (nutrition, sleep, recovery, rehab) ---------- */
{
  const S = base();
  const g = GR.createGoal(S, { kind: 'confirm', domain: 'rehab', label: 'Back to running without knee pain', start: '2026-12-01', deadline: '2026-12-20', tz: TZ, source: 'client', checkEvery: 14 }, T(1));
  S.rehab = { active: { checkins: Array.from({ length: 20 }, (_, i) => ({ at: T(1 + i, 8), pain: 0 })) } };
  const st = GR.goalStatus(S, g.id, { now: T(10) });
  ok('rehab: twenty logged sessions never infer recovery', st.state !== 'achieved' && st.firstAchievedAt === null, st);
  const due = GR.goalStatus(S, g.id, { now: T(16) });
  ok('rehab: a neutral check-in is due, worded without claiming recovery', due.state === 'pending' && due.evidence.ask && !/recover|healed|better/i.test(due.evidence.ask), due);
  ok('rehab: past the date with no word from the client is pending, never missed', GR.goalStatus(S, g.id, { now: T(24) }).state === 'pending');
  GR.confirm(S, g.id, 'yes', T(17));
  const c = GR.goalStatus(S, g.id, { now: T(18) });
  ok('rehab: the client\'s own yes is achieved, kept as a self-report', c.state === 'achieved' && c.evidence.selfReport === true, c);
  ok('rehab: the win repeats their words, not a recovery claim', !/recover|healed|cured/i.test(GR.winAndNext(S, g.id, { now: T(18) }).win));
  GR.confirm(S, g.id, 'not-yet', T(19));
  ok('a later "not yet" withdraws the confirmation (latest answer wins)', GR.goalStatus(S, g.id, { now: T(20) }).state !== 'achieved');
  const n = GR.createGoal(S, { kind: 'habit', habit: 'nutrition', target: 5, per: 'week', weeks: 1, units: 'days', direction: 'up', start: '2026-11-30', tz: TZ, source: 'client' }, T(1));
  ok('nutrition habit with no food logged: insufficient evidence', GR.goalStatus(S, n.id, { now: T(10) }).state === 'insufficient-evidence' || GR.goalStatus(S, n.id, { now: T(10) }).state === 'progressing');
  const sl = GR.createGoal(S, { kind: 'habit', habit: 'sleep', target: 2, per: 'week', weeks: 1, units: 'nights', direction: 'up', start: '2026-11-30', tz: TZ, source: 'client' }, T(1));
  S.readiness = [{ at: T(2, 7), sleepH: 7 }, { at: T(3, 7), sleepH: 7.5 }];
  const sst = GR.goalStatus(S, sl.id, { now: T(4) });
  ok('sleep routine from morning check-ins: a self-report, pending the client\'s confirmation', sst.evidence.selfReport === true && sst.state === 'pending', sst);
}

/* ---------- Withdrawal stops the evidence clock (study finding I, 19 Dec 2026) ---------- */
// The 100k study found withdrawn goals still collecting an "achieved" date from sessions logged after the client gave
// the goal up (replay QK000094: withdrawn day 62, "achieved" day 88). The screen said withdrawn, but the record kept a
// date the client never earned while the goal was theirs.
{
  const S = base(), g = liftGoal(S);
  GR.withdraw(S, g.id, T(4));
  S.sessions.push(set(5, 100, 5));
  const st = GR.goalStatus(S, g.id, { now: T(6) });
  ok('a set after withdrawal never gives a withdrawn goal an achieved date', st.state === 'withdrawn' && st.firstAchievedAt === null, st);
  const S2 = base(), g2 = liftGoal(S2);
  S2.sessions.push(set(5, 100, 5)); GR.withdraw(S2, g2.id, T(7));
  const st2 = GR.goalStatus(S2, g2.id, { now: T(8) });
  ok('…but an achievement before withdrawal is kept', st2.state === 'withdrawn' && st2.firstAchievedAt === T(5, 18), st2);
}
/* ---------- Revisions, withdrawal, multiple goals ---------- */
{
  const S = base(), g = liftGoal(S);
  S.sessions.push(set(5, 100, 5));
  ok('achieved at 100 kg', GR.goalStatus(S, g.id, { now: T(6) }).state === 'achieved');
  const r2 = GR.revise(S, g.id, { target: 110 }, T(7));
  ok('changing the target makes revision 2', r2.rev === 2 && S.goalRecords.length === 1 && S.goalRecords[0].revs.length === 2);
  ok('revision 2 is not achieved by the 100 kg set', GR.goalStatus(S, g.id, { now: T(8) }).state === 'progressing');
  const old = GR.goalStatus(S, g.id, { now: T(8), rev: 1 });
  ok('asking about revision 1: revised, and it keeps what it achieved', old.state === 'revised' && old.firstAchievedAt === T(5, 18), old);
  const lower = GR.revise(S, g.id, { target: 95 }, T(9));
  ok('lowering the target never re-marks an old set: it needs a set after the change', GR.goalStatus(S, g.id, { now: T(10) }).state === 'progressing' && lower.rev === 3);
  S.sessions.push(set(11, 95, 5));
  ok('…a new set after the change achieves revision 3', GR.goalStatus(S, g.id, { now: T(12) }).state === 'achieved');
  GR.withdraw(S, g.id, T(13));
  ok('withdrawn goal: withdrawn, and the audit trail has every step', GR.goalStatus(S, g.id, { now: T(14) }).state === 'withdrawn' && ['created', 'revised', 'withdrawn'].every(e => S.goalRecords[0].audit.some(a => a.event === e)));
}
{
  const S = base(), a = weightGoal(S), b = liftGoal(S), c = runGoal(S);
  for (const d of [14, 15, 16]) weigh(S, d, 77.5);
  S.sessions.push(set(15, 95, 5));
  const all = GR.goalStatuses(S, { now: T(17) });
  ok('multiple goals are independent', all.length === 3 && all.find(x => x.id === a.id).state === 'achieved' && all.find(x => x.id === b.id).state === 'progressing' && ['insufficient-evidence', 'progressing'].includes(all.find(x => x.id === c.id).state), all.map(x => x.state));
}

/* ---------- Timezone boundary: Dubai to Karachi near midnight ---------- */
{
  const S = base(), g = liftGoal(S, { deadline: '2026-12-20' });
  // 19:30 UTC on 20 Dec is 23:30 in Dubai (deadline day) and 00:30 on 21 Dec in Karachi.
  S.sessions.push({ ex: 'squat', at: Date.UTC(2026, 11, 20, 19, 30), kg: 100, reps: 5 });
  const st = GR.goalStatus(S, g.id, { now: Date.UTC(2026, 11, 21, 3), tz: 'Asia/Karachi' });
  ok('a set at 23:30 Dubai on the deadline is on time even when the phone is now in Karachi', st.state === 'achieved' && st.evidence.late === false, st);
  const S2 = base(), g2 = liftGoal(S2, { deadline: '2026-12-20' });
  S2.sessions.push({ ex: 'squat', at: Date.UTC(2026, 11, 20, 20, 30), kg: 100, reps: 5, workoutDay: '2026-12-20', workoutZone: 'Asia/Karachi' });
  ok('a workout stamped for 20 Dec keeps that day (00:30 Dubai, 01:30 Karachi): on time', GR.goalStatus(S2, g2.id, { now: Date.UTC(2026, 11, 21, 3) }).evidence.late === false);
}

/* ---------- Recognition vs message eligibility; idempotent across devices, retries, restarts ---------- */
{
  const S = base(), g = liftGoal(S);
  S.sessions.push(set(11, 100, 5));
  ok('recognition needs a visible presentation', GR.recognise(S, g.id, { now: T(12, 10), visible: false }).recognised === false && GR.goalStatus(S, g.id, { now: T(12, 10) }).recognisedAt === null);
  const r1 = GR.recognise(S, g.id, { now: T(12, 10), visible: true }), r2 = GR.recognise(S, g.id, { now: T(12, 11), visible: true });
  ok('recognised once: a retry or re-render is not a second celebration', r1.first === true && r2.first === false && GR.goalStatus(S, g.id, { now: T(12, 12) }).recognisedAt === T(12, 10));
  const restarted = JSON.parse(JSON.stringify(S));
  ok('after an app restart (state reloaded) it is still recognised once', GR.recognise(restarted, g.id, { now: T(13), visible: true }).first === false);
  const other = base(); other.sessions = JSON.parse(JSON.stringify(S.sessions));
  liftGoal(other); GR.recognise(other, g.id, { now: T(12, 9), visible: true });
  const merged = GR.merge(S.goalRecords, other.goalRecords);
  ok('two devices that each showed it merge to one record, earliest recognition kept', merged.length === 1 && merged[0].recognised['1'].at === T(12, 9));
  ok('merging is order-independent and repeatable', JSON.stringify(GR.merge(other.goalRecords, S.goalRecords)) === JSON.stringify(merged) && JSON.stringify(GR.merge(merged, merged)) === JSON.stringify(merged));
  ok('a delayed sync does not move the first achievement (it is the time of the evidence)', (() => { const D2 = base(); D2.sessions = JSON.parse(JSON.stringify(S.sessions)); liftGoal(D2); return GR.goalStatus(D2, g.id, { now: T(30) }).firstAchievedAt === T(11, 18); })());

  // Message eligibility is separate from recognition.
  const q = GR.messageEligible(S, g.id, { now: T(13, 23, 30), tz: TZ });
  ok('no message in quiet hours (23:00–08:00)', q.eligible === false && q.reason === 'quiet-hours', q);
  const m = GR.messageEligible(S, g.id, { now: T(13, 10), tz: TZ });
  ok('eligible in the day, once', m.eligible === true);
  GR.markMessaged(S, g.id, T(13, 10));
  ok('…not again after it was sent', GR.messageEligible(S, g.id, { now: T(14, 10), tz: TZ }).reason === 'already-sent');
  const S4 = base(), g4 = liftGoal(S4); S4.sessions.push(set(11, 100, 5));
  GR.promptShown(S4, g4.id, T(12, 10)); GR.promptShown(S4, g4.id, T(13, 10));
  ok('two ignored prompts on different days: stop asking', GR.messageEligible(S4, g4.id, { now: T(14, 10), tz: TZ }).reason === 'ignored');
  const S5 = base(), g5 = liftGoal(S5); S5.sessions.push(set(11, 100, 5)); GR.optOut(S5, g5.id, T(12));
  ok('opted out: no message, but the goal is still recognised in the app', GR.messageEligible(S5, g5.id, { now: T(13, 10), tz: TZ }).reason === 'opted-out' && GR.goalStatus(S5, g5.id, { now: T(13) }).state === 'achieved');
  const S6 = base(), g6 = liftGoal(S6);
  ok('an unmet goal is never eligible for a message', GR.messageEligible(S6, g6.id, { now: T(13, 10), tz: TZ }).eligible === false);
}

/* ---------- Next choice, follow-up, existing goal-reached choices still work ---------- */
{
  const S = base(), g = liftGoal(S); S.sessions.push(set(11, 100, 5)); S.plan = { days: [1, 3, 5], minutes: 40 };
  ok('a next choice is refused for an unmet goal', (() => { const S2 = base(), g2 = liftGoal(S2); return GR.setNext(S2, g2.id, 'keep', T(12)) === null; })());
  const r = M.afterGoal(S, 'keep', T(12), { goalId: g.id });
  ok('membership "Keep my routine" still replies, and the goal record keeps the choice with a follow-up date', /routine stays/i.test(r.reply) && S.goalRecords[0].next.choice === 'keep' && S.goalRecords[0].followUp > T(12));
  // 23 Dec 2026, deliberate change (acceptance journey 16): "Take a break" is a fifth choice at a reached goal. The four
  // earlier choices are still there, in the same order and words; nothing else was relaxed.
  ok('…the existing four choices are unchanged', M.GOAL_REACHED.options.map(o => o.id).join() === 'keep,new,less,pause,finish');
  M.afterGoal(S, 'finish', T(13), { goalId: g.id });
  ok('"Finish" is a successful outcome with no follow-up nagging', S.goalRecords[0].next.choice === 'finish' && S.goalRecords[0].followUp === null && GR.goalStatus(S, g.id, { now: T(14) }).state === 'achieved');
  ok('Home\'s goal card offers the goal only until a next choice is made', GR.cardGoal(S, { now: T(14) }) === null);
  const S2 = base(), g2 = liftGoal(S2); S2.sessions.push(set(11, 100, 5));
  ok('an achieved goal with no next choice is offered on the goal card', GR.cardGoal(S2, { now: T(12) })?.id === g2.id);
  const S3 = base(); liftGoal(S3); S3.sessions.push(set(11, 95, 5));
  ok('…an unmet goal never is', GR.cardGoal(S3, { now: T(12) }) === null);
}
{
  // The weight goal from the profile (existing goal flow): created once, revised when goalKg changes, withdrawn when the goal changes.
  const S = base(); S.profile = { goal: 'lose', goalKg: 75, weight: 82 };
  const a = GR.fromProfile(S, { now: T(1), tz: TZ });
  ok('profile goal → one weight record', a && S.goalRecords.length === 1 && S.goalRecords[0].kind === 'weight' && S.goalRecords[0].target === 75 && S.goalRecords[0].direction === 'down');
  GR.fromProfile(S, { now: T(2), tz: TZ });
  ok('…running it again changes nothing', S.goalRecords.length === 1 && S.goalRecords[0].rev === 1);
  S.profile.goalKg = 74; GR.fromProfile(S, { now: T(3), tz: TZ });
  ok('…a new goal weight is a revision', S.goalRecords[0].rev === 2 && S.goalRecords[0].target === 74);
  S.profile.goal = 'strength'; GR.fromProfile(S, { now: T(4), tz: TZ });
  ok('…switching away from a weight goal withdraws it', S.goalRecords[0].status === 'withdrawn');
  const Y = base(); Y.profile = { goal: 'lose', goalKg: 50, age: 15 };
  ok('under-18s get no weight goal record (they see no weight)', GR.fromProfile(Y, { now: T(1), tz: TZ }) === null && !(Y.goalRecords || []).length);
}

/* ---------- Time pressure: shorter, new time or rest; ask once if it is recurring; quiet hours; ignored ---------- */
{
  const S = { plan: { days: [1, 3, 5], minutes: 60 }, sessions: [] };
  const sc = BR.somethingChanged(S, 'time', { now: T(14, 9) });
  ok('time is short: a shorter version first, with another day or rest one tap away', sc.rec.kind === 'exception' && /minute/.test(sc.rec.line) && sc.others.some(o => /another day or rest/i.test(o.label)));
  ok('nothing is asked before the person mentions a time conflict', BR.recurringAsk(S, T(14, 10)) === null);
  BR.timeConflict(S, T(14, 9));
  const q = BR.recurringAsk(S, T(14, 10));
  ok('after a time conflict: ask once whether it is a one-off or keeps happening', q && q.options.map(o => o.id).join() === 'once,recurring', q);
  // 22 Dec 2026: 23:30 on the machine's own clock (was 23:30 Dubai). This question is shown in the app, so its quiet
  // hours are the phone's own (js/barrier.js quietHour); 23:30 Dubai is late morning in Los Angeles and 09:30 at UTC+14,
  // where asking is right. The 21:00 check alongside shows the same evening is otherwise still open for the question.
  const eve = (h, m = 0) => new Date(2026, 11, 14, h, m).getTime();
  ok('…not in quiet hours', BR.recurringAsk(S, eve(23, 30)) === null && BR.recurringAsk(S, eve(21)) !== null);
  BR.recurringShown(S, T(14, 10)); BR.recurringShown(S, T(15, 10));
  ok('…shown on two days and ignored: not asked again', BR.recurringAsk(S, T(16, 10)) === null);
  const S2 = { plan: { days: [1, 3, 5], minutes: 60 }, sessions: [] }; BR.timeConflict(S2, T(14, 9));
  const once = BR.answerRecurring(S2, 'once', T(14, 10));
  ok('"Just this once": nothing changes and it is not asked again', once.next === null && BR.recurringAsk(S2, T(20, 10)) === null && JSON.stringify(S2.plan) === JSON.stringify({ days: [1, 3, 5], minutes: 60 }));
  BR.timeConflict(S2, T(21, 9));
  ok('…a later time conflict does not re-ask (asked once)', BR.recurringAsk(S2, T(21, 10)) === null);
  const S3 = { plan: { days: [1, 3, 5], minutes: 60 }, sessions: [] }; BR.timeConflict(S3, T(14, 9));
  const rec = BR.answerRecurring(S3, 'recurring', T(14, 10));
  ok('"It keeps happening": a going-forward proposal to preview, nothing applied yet', rec.next?.kind === 'change' && rec.next.scope === 'recurring' && S3.plan.minutes === 60, rec);
  const S4 = { plan: { days: [1, 3, 5], minutes: 60 }, sessions: [], barrier: { off: true } }; BR.timeConflict(S4, T(14, 9));
  ok('"Don\'t ask again" is respected', BR.recurringAsk(S4, T(14, 10)) === null);
}

console.log(`\ngoal-record: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
