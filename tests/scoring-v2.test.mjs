// Proposed leaderboard training rule, version 2 (owner's brief §2A, 18 Dec 2026). OFF in production: these tests ask
// for the rule explicitly (opts.rule) or switch it on locally with a future competition boundary (SCORING.v2From or
// S.flags.scoringV2From). Synthetic data only. Run: TZ=Asia/Dubai node tests/scoring-v2.test.mjs
//
// The deterministic four-day plan from the brief: training is worth 30 points over 4 planned days (Mon, Tue, Thu,
// Fri), so one training day is round(30 / 4) = 8 points. Under the current rule (v1) an isolated one-rep stop and a
// completed day each earn 8. Under v2 the stop earns 0 and a full or agreed-adjusted day earns 8, all else equal.
import { weekScore, ranked, SCORING, MAX } from '../js/leaderboard.js';
import { planUploads, RULES_VERSION } from '../js/scoresync.js';
import { compWeekStart } from '../js/periods.js';
import { trainingWin, dayWins } from '../js/wins.js';
import { dayEvidence } from '../js/evidence.js';

let pass = 0, fail = 0;
const ok = (name, cond, info) => { if (cond) { pass++; console.log('ok  ', name); } else { fail++; console.log('FAIL', name, info === undefined ? '' : JSON.stringify(info)); } };

// 22 Dec 2026: the scenario is a member whose phone is on Dubai time (instants at +04:00, day keys are Dubai dates).
// The activity gate behind the tips reads the phone's own day by design (js/activity-gate.js), so the phone's zone is
// part of the scenario: set it. Before, "no train-more tip on the day of the stop" failed on a machine at UTC+14,
// where Tuesday 21:00 Dubai is already Wednesday on the phone.
process.env.TZ = 'Asia/Dubai';
const DXB = 'Asia/Dubai';
const at = (key, hm, off = '+04:00') => new Date(`${key}T${hm}:00${off}`).getTime();
const MON = '2026-12-14', TUE = '2026-12-15', WED = '2026-12-16', THU = '2026-12-17', FRI = '2026-12-18', SAT = '2026-12-19', SUN = '2026-12-20';
const WS = compWeekStart(at(WED, '12:00'));
const NOW = at(SUN, '21:00');
const PLAN = { plan: { days: [1, 2, 4, 5] }, profile: { startedAt: at('2026-11-01', '09:00') } }; // four planned days
const stamp = (id, key, hm) => ({ workoutId: 'w-' + id, opportunityId: 'o-' + id, workoutStart: at(key, hm), workoutDay: key, workoutSlot: +hm.slice(0, 2) < 12 ? 'am' : 'pm', workoutZone: DXB });
const set = (id, key, hm, extra = {}) => ({ ...stamp(id, key, hm), at: at(key, hm), ex: 'squat', reps: 5, kg: 60, setId: `${id}-${hm}`, ...extra });
const outcome = (id, key, status = 'completed', extra = {}) => ({ id: 'o-' + id, workoutId: 'w-' + id, day: key, slot: 'pm', status, at: at(key, '20:00'), rev: 1, ...extra });
const completedDay = (id, key) => ({ sessions: [set(id, key, '18:00'), set(id, key, '18:05'), set(id, key, '18:10')], opportunities: [outcome(id, key)] });
const merge = (...xs) => xs.reduce((a, x) => ({ ...a, ...x, sessions: [...(a.sessions || []), ...(x.sessions || [])], opportunities: [...(a.opportunities || []), ...(x.opportunities || [])], classes: [...(a.classes || []), ...(x.classes || [])] }), {});
const v1 = (S, now = NOW, ws = WS) => weekScore(S, ws, now, { rule: 'v1' });
const v2 = (S, now = NOW, ws = WS) => weekScore(S, ws, now, { rule: 'v2' });
const same = (a, b, keys) => keys.every(k => a.parts[k] === b.parts[k]);
const OTHER = ['food', 'steps', 'fitness', 'recovery', 'sleep', 'mind'];

// ---------- Defaults: the rule is OFF ----------
ok('SCORING names today\'s rule and the proposal', SCORING.current === 'v1' && SCORING.proposed === 'v2');
ok('v2From is null in this build (never switches on by itself)', SCORING.v2From === null);
ok('no opts.rule: every week today is scored v1', weekScore(merge(PLAN), WS, NOW).rule === 'v1' && SCORING.ruleFor({}, WS) === 'v1');
ok('a training day is 8 points on the four-day plan', Math.round(MAX.train / 4) === 8);

// ---------- 1. Isolated one-rep stop vs a completed day (the brief's example) ----------
const stop = merge(PLAN, { sessions: [set('s', MON, '18:00', { reps: 1 })], opportunities: [outcome('s', MON, 'stopped')] });
const full = merge(PLAN, completedDay('c', MON));
ok('v1: an isolated one-rep stop earns 8 training points', v1(stop).parts.train === 8 && v1(stop).trainDays === 1, v1(stop).parts);
ok('v1: a completed day earns 8 training points', v1(full).parts.train === 8 && v1(full).trainDays === 1);
ok('v2: the isolated stop earns 0 training points and 0 qualifying days', v2(stop).parts.train === 0 && v2(stop).trainDays === 0, v2(stop));
ok('v2: the completed day earns 8 training points and 1 qualifying day', v2(full).parts.train === 8 && v2(full).trainDays === 1);
ok('v2: the stop is still recognised privately as a day with logged activity', v2(stop).loggedDays === 1);
ok('v2: totals differ only by the training component', v1(stop).score - v2(stop).score === 8 && same(v1(stop), v2(stop), OTHER));
ok('every result names the rule used', v1(stop).rule === 'v1' && v2(stop).rule === 'v2');
const adjusted = merge(PLAN, { sessions: [set('a', MON, '18:00'), set('a', MON, '18:05')], opportunities: [outcome('a', MON, 'completed', { adjusted: true })] });
ok('v2: an agreed shorter plan, completed, earns normal day credit (8)', v2(adjusted).parts.train === 8 && v2(adjusted).trainDays === 1);
const noFinish = merge(PLAN, { sessions: [set('n', MON, '18:00'), set('n', MON, '18:05')] });
ok('v2: sets with no finish record are not assumed complete (0)', v2(noFinish).parts.train === 0 && v1(noFinish).parts.train === 8);
const legacy = merge(PLAN, { sessions: [{ at: at(MON, '18:00'), ex: 'squat', reps: 5, kg: 60 }] });
ok('v2: unlinked legacy sets earn no assumed completion (0)', v2(legacy).parts.train === 0 && v1(legacy).parts.train === 8);
const partial = merge(PLAN, { sessions: [set('p', MON, '18:00')], opportunities: [outcome('p', MON, 'partial')] });
const interrupted = merge(PLAN, { sessions: [set('i', MON, '18:00')], opportunities: [outcome('i', MON, 'interrupted')] });
ok('v2: partial and interrupted sessions earn 0', v2(partial).parts.train === 0 && v2(interrupted).parts.train === 0);

// ---------- 2. A full week already at the cap ----------
const capped = merge(PLAN, completedDay('m', MON), completedDay('t', TUE), completedDay('w', WED), completedDay('h', THU), completedDay('f', FRI));
ok('full week: v1 and v2 both 30 (the cap), raw qualifying days 5', v1(capped).parts.train === 30 && v2(capped).parts.train === 30 && v2(capped).trainDays === 5, [v1(capped).parts.train, v2(capped).parts.train, v2(capped).trainDays]);
const cappedPlusStop = merge(capped, { sessions: [set('x', SAT, '10:00', { reps: 1 })], opportunities: [{ ...outcome('x', SAT, 'stopped'), slot: 'am' }] });
ok('full week plus a stop: still 30 under both rules, never above the cap', v1(cappedPlusStop).parts.train === 30 && v2(cappedPlusStop).parts.train === 30);

// ---------- 3. A valid class ----------
const cls = merge(PLAN, { classes: [{ at: at(TUE, '19:00'), name: 'Spin', mins: 45 }] });
ok('a finished class earns normal day credit under both rules (8)', v1(cls).parts.train === 8 && v2(cls).parts.train === 8 && v2(cls).trainDays === 1);

// ---------- 4. An independently earned step target ----------
const steps = merge(stop, { food: { steps: { [MON]: 9000, [TUE]: 12000 } } });
ok('steps earned independently are untouched by v2 (same steps points)', v1(steps).parts.steps === v2(steps).parts.steps && v2(steps).parts.steps === 4 && v2(steps).stepDays === 2, [v1(steps).parts.steps, v2(steps).parts.steps]);
ok('steps day + stop: v2 total = v1 total minus the 8 training points only', v1(steps).score - v2(steps).score === 8);

// ---------- 5. A confirmed single-set prescription ----------
const one = merge(PLAN, { sessions: [set('o', TUE, '18:00', { planSets: 1 })], opportunities: [outcome('o', TUE)] });
ok('a confirmed one-set prescription is complete: 8 under both rules', v1(one).parts.train === 8 && v2(one).parts.train === 8 && dayEvidence(one, TUE, { now: NOW, tz: DXB }).training.planDone === 1);

// ---------- 6. A safety stop and an active hold ----------
const tueEve = at(TUE, '21:00');
const safety = merge(PLAN, completedDay('m', MON), { sessions: [set('k', TUE, '18:00')], opportunities: [outcome('k', TUE, 'safety-stop')] });
const s1 = v1(safety, tueEve), s2 = v2(safety, tueEve);
ok('safety stop: v1 counts the stopped day as training (15)', s1.parts.train === 15 && s1.trainDays === 2, s1.parts);
ok('safety stop: v2 gives 0 for the stop, excuses that opportunity (1 of 3 → 10)', s2.parts.train === 10 && s2.trainDays === 1 && s2.excused === 1 && s2.opportunities === 3, s2);
ok('safety stop: the denominator is explained in private wording', s2.trainNote === '1 of 3 planned training days (1 excused)', s2.trainNote);
ok('safety stop: no "train more" tip on the day of the stop (v1 and v2)', !s2.tips.some(t => t.part === 'train') && !s1.tips.some(t => t.part === 'train'), [s1.tips, s2.tips]);
const hold = merge(PLAN, completedDay('m', MON), completedDay('t', TUE), { holdDays: [THU, FRI] });
const h1 = v1(hold), h2 = v2(hold);
ok('active hold: v1 still divides by 4 (15)', h1.parts.train === 15);
ok('active hold: v2 excuses the two held opportunities (2 of 2 → 30)', h2.parts.train === 30 && h2.excused === 2 && h2.opportunities === 2 && h2.trainNote === '2 of 2 planned training days (2 excused)', h2);
const holdToday = merge(PLAN, { holdDays: [MON, TUE, WED] });
ok('a hold today: no tip urges training (v1 and v2)', !v1(holdToday, at(WED, '09:00')).tips.some(t => t.part === 'train') && !v2(holdToday, at(WED, '09:00')).tips.some(t => t.part === 'train'));
const plannedLeft = merge(PLAN, completedDay('m', MON));
ok('no hold: the training tip is still offered (one tip, plain words)', v2(plannedLeft, tueEve).tips.find(t => t.part === 'train')?.text === 'Train 3 more days this week', v2(plannedLeft, tueEve).tips);
// The hold's reason never reaches anything public: the uploaded row holds only scores.
SCORING.v2From = '2026-12-14';
const safetyHeld = { ...safety, holdDays: [THU] };
const up = planUploads(safetyHeld, { now: tueEve, uid: 'u1', sent: {} });
SCORING.v2From = null;
const row = up.rows.find(r => r.week === MON);
ok('uploaded row under v2: rules version 2, only score fields, no hold or stop words', row && row.rules_version === 2 && row.score === v2(safetyHeld, tueEve).score && row.parts.train === 15 && Object.keys(row.parts).sort().join() === 'fitness,food,mind,recovery,sleep,steps,train' && !/hold|safety|stop|excus|medical|ill\b|pause/i.test(JSON.stringify(row)), row);

// ---------- 7. No eligible opportunities; an all-excused week ----------
const allHold = merge(PLAN, { holdDays: [MON, TUE, WED, THU, FRI, SAT, SUN] });
const a2 = v2(allHold);
ok('no eligible opportunities: 0 training points, no NaN, no tip, wording says so', a2.parts.train === 0 && a2.opportunities === 0 && Number.isFinite(a2.score) && !a2.tips.some(t => t.part === 'train') && a2.trainNote === 'No training opportunities this week (all excused)', a2);
const allSafety = merge(PLAN, ...[['a', MON], ['b', TUE], ['c', THU], ['d', FRI]].map(([id, k]) => ({ sessions: [set(id, k, '18:00')], opportunities: [outcome(id, k, 'safety-stop')] })));
const e1 = v1(allSafety), e2 = v2(allSafety);
ok('all-excused week: v2 never divides by zero and never grants a perfect score', e2.parts.train === 0 && e2.excused === 4 && e2.opportunities === 0 && Number.isFinite(e2.score), e2);
ok('all-excused week: v1 (today) gave 30 for four safety stops', e1.parts.train === 30);

// ---------- 8. Duplicates: watch import, offline retry, two sessions in a day ----------
const watch = merge(PLAN, completedDay('d', WED), { sessions: [0, 1].flatMap(() => [{ at: at(WED, '18:00'), ex: 'squat', reps: 5, kg: 60, setId: 'd-18:00', sameWorkoutAs: 'w-d', device: 'watch' }]) },
  { opportunities: [outcome('d', WED)] }); // the same outcome record retried offline
ok('duplicate watch import and offline retry: one qualifying day (8)', v2(watch).trainDays === 1 && v2(watch).parts.train === 8);
const twoSame = merge(PLAN, completedDay('am', THU), completedDay('pm', THU));
ok('two completed sessions on one day: at most one training day (8)', v2(twoSame).trainDays === 1 && v2(twoSame).parts.train === 8 && v1(twoSame).parts.train === 8);
const stopThenDone = merge(PLAN, { sessions: [set('e', THU, '07:00', { reps: 1 })], opportunities: [{ ...outcome('e', THU, 'stopped'), slot: 'am' }] }, completedDay('l', THU));
ok('a stop and a valid completion on the same day: the completion counts once (8)', v2(stopThenDone).parts.train === 8 && v2(stopThenDone).trainDays === 1);

// ---------- 9. Across midnight ----------
// 18 Dec 2026: the two sets straddle the PHONE's midnight (v1 groups by the phone's day), so they are built in the
// process's local time, not fixed at +04:00. The test now passes on a Mac set to Pakistan or UTC as well as Dubai.
// 19 Dec 2026: since the 18 Dec competition-evidence layer (js/compevidence.js) v1 groups by the COMMUNITY day
// (Asia/Dubai), not the phone's, so the sets now straddle Dubai midnight. With phone-local times this check failed on a
// Mac set to Asia/Karachi (both sets fell on Monday in Dubai). Test-only fix; the assertion is unchanged.
const atLocal = (key, hm) => at(key, hm);
const late = { ...stamp('z', MON, '23:50') };
const midnight = merge(PLAN, { sessions: [{ ...late, at: atLocal(MON, '23:50'), ex: 'squat', reps: 5, kg: 60, setId: 'z1' }, { ...late, at: atLocal(TUE, '00:10'), ex: 'squat', reps: 5, kg: 60, setId: 'z2' }],
  opportunities: [{ ...outcome('z', MON), at: at(TUE, '00:20') }] });
ok('cross-midnight: v1 counts two days (15), v2 one day on the day it started (8)', v1(midnight).parts.train === 15 && v2(midnight).parts.train === 8 && v2(midnight).trainDays === 1, [v1(midnight).parts.train, v2(midnight).parts.train]);

// ---------- 10. A resumed session ----------
const resumedOpp = [outcome('r', FRI, 'stopped'), { ...outcome('r', FRI), rev: 2, at: at(FRI, '21:00') }];
const halfway = merge(PLAN, { sessions: [set('r', FRI, '18:00')], opportunities: [resumedOpp[0]] });
const resumed = merge(PLAN, { sessions: [set('r', FRI, '18:00'), set('r', FRI, '20:40'), set('r', FRI, '20:45')], opportunities: resumedOpp });
ok('resumed: stopped first (0), then genuinely completed (8, counted once)', v2(halfway).parts.train === 0 && v2(resumed).parts.train === 8 && v2(resumed).trainDays === 1);

// ---------- 11. A run on a strength day ----------
const run = (extra = {}) => ({ at: at(WED, '18:40'), ex: 'run', name: 'Run', reps: 0, guided: true, kind: 'run', km: 4, ...extra });
const isolatedRun = merge(PLAN, { sessions: [run()] });
const approved = merge(PLAN, { sessions: [run({ ...stamp('q', WED, '18:00'), setId: 'q1' })], opportunities: [outcome('q', WED, 'completed', { kind: 'run', replaces: 'plan-' + WED, approved: true })] });
ok('isolated 4 km run on a strength plan: v1 8, v2 0', v1(isolatedRun).parts.train === 8 && v2(isolatedRun).parts.train === 0);
ok('run with an approved, named replacement: v2 8', v2(approved).parts.train === 8 && v2(approved).trainDays === 1);
const notApproved = merge(PLAN, { sessions: [run({ ...stamp('u', WED, '18:00'), setId: 'u1' })], opportunities: [outcome('u', WED, 'completed', { kind: 'run', replaces: 'plan-' + WED })] });
ok('a replacement that names the session but was not approved: v2 0', v2(notApproved).parts.train === 0);

// ---------- 12. Eligible prescribed rehab ----------
const rehab = merge(PLAN, { rehab: { active: { checkins: [{ at: at(TUE, '18:00'), during: 2, after: 1 }] } } });
ok('a completed prescribed rehab session earns normal day credit under v2 (8)', v2(rehab).parts.train === 8 && v2(rehab).trainDays === 1);
const symptom = merge(PLAN, { rehab: { active: { checkins: [{ at: at(TUE, '08:00'), after: 4, nextMorning: 4 }] } } });
ok('a symptom note alone earns nothing under v2', v2(symptom).parts.train === 0);

// ---------- 13. Locked past periods and the effective date ----------
SCORING.v2From = '2026-12-21'; // the next competition week (a future boundary)
ok('v2From in the future: this week stays on v1', weekScore(stop, WS, NOW).rule === 'v1' && weekScore(stop, WS, NOW).parts.train === 8);
const nextWs = compWeekStart(at('2026-12-23', '12:00'));
ok('v2From reached: the first competition week uses v2', SCORING.ruleFor({}, nextWs) === 'v2');
const pastWeek = compWeekStart(at('2026-12-02', '12:00'));
const past = merge(PLAN, { sessions: [set('old', '2026-12-01', '18:00', { reps: 1 })], opportunities: [outcome('old', '2026-12-01', 'stopped')] });
ok('a locked past week keeps v1 exactly (same parts, same total)', JSON.stringify(weekScore(past, pastWeek, NOW)) === JSON.stringify(weekScore(past, pastWeek, NOW, { rule: 'v1' })));
const sentPast = { [MON]: { score: v1(stop).score, rev: 1 } };
const upPast = planUploads(stop, { now: NOW, uid: 'u1', sent: sentPast });
ok('switch scheduled ahead: no upload or correction changes this week', !upPast.rows.some(r => r.week === MON) && !upPast.corrections.length && upPast.rows.every(r => r.rules_version === RULES_VERSION), upPast);
ok('an invalid or non-Monday v2From never switches anything on', (() => { SCORING.v2From = '2026-12-16'; const a = SCORING.ruleFor({}, nextWs); SCORING.v2From = 'soon'; const b = SCORING.ruleFor({}, nextWs); return a === 'v1' && b === 'v1'; })());
SCORING.v2From = null;
ok('local test override: S.flags.scoringV2From switches v2 on for this phone only', weekScore({ ...stop, flags: { scoringV2From: MON } }, WS, NOW).rule === 'v2' && weekScore({ ...stop, flags: { scoringV2From: MON } }, WS, NOW).parts.train === 0);
const upLocal = planUploads({ ...stop, flags: { scoringV2From: MON } }, { now: NOW, uid: 'u1', sent: {} });
ok('the local override never reaches the server (uploads stay v1)', upLocal.rows.every(r => r.rules_version === RULES_VERSION) && upLocal.rows.find(r => r.week === MON)?.parts.train === 8, upLocal.rows);
ok('rollback: v2From back to null puts every week on v1', SCORING.ruleFor({}, nextWs) === 'v1');

// ---------- 14. Rank effect ----------
const board = rule => ranked([{ id: 'stopper', score: weekScore(stop, WS, NOW, { rule }).score }, { id: 'finisher', score: weekScore(full, WS, NOW, { rule }).score }, { id: 'class', score: weekScore(cls, WS, NOW, { rule }).score }]);
const r1 = board('v1'), r2 = board('v2');
ok('rank v1: the stop ties with the completed day (all share rank 1)', r1.every(r => r.rank === 1), r1);
ok('rank v2: the completed day and the class share rank 1, the stop drops to 3', r2.find(r => r.id === 'finisher').rank === 1 && r2.find(r => r.id === 'class').rank === 1 && r2.find(r => r.id === 'stopper').rank === 3, r2);

// ---------- 15. What the person sees (wording, live now; not scoring) ----------
const D = (S, key, now = NOW) => dayEvidence(S, key, { now, tz: DXB }).training;
const three = merge(PLAN, { sessions: [set('3', TUE, '18:00'), set('3', TUE, '18:05', { ex: 'bench' }), set('3', TUE, '18:10', { ex: 'row' })], opportunities: [outcome('3', TUE, 'interrupted')] });
const w3 = trainingWin(D(three, TUE, tueEve));
ok('ordinary interruption: "You logged three exercises today. Your work is saved."', w3.title === 'You logged three exercises today' && /^Your work is saved\./.test(w3.why), w3);
ok('ordinary interruption today: one option, to resume', w3.option?.kind === 'resume' && !/reschedule/i.test(w3.why), w3);
const wPast = trainingWin(D(three, TUE, NOW));
ok('ordinary interruption on an earlier day: one option, to reschedule', wPast.option?.kind === 'reschedule', wPast);
const wSafe = trainingWin(D(safety, TUE, tueEve));
ok('safety stop: no resume or catch-up prompt', !wSafe.option && !/resume|catch up|make up|reschedule|finish/i.test(wSafe.title + ' ' + wSafe.why), wSafe);
const onHold = merge(three, { holdDays: [TUE] });
ok('an ordinary stop on a hold day: no option offered', !trainingWin(D(onHold, TUE, tueEve)).option);
const dw = dayWins(three, { now: tueEve, key: TUE, tz: DXB }).find(w => w.cat === 'training');
ok('the Home win carries the same words and the option', dw && dw.title === w3.title && dw.option?.kind === 'resume', dw);
const words = [w3, wPast, wSafe].map(w => w.title + ' ' + w.why).join(' ') + [s2, h2, a2].map(r => r.trainNote + ' ' + r.tips.map(t => t.text).join(' ')).join(' ');
ok('no banned words in any line', !/\b(accurate|validated|diagnose|treat|cure|unlock|elevate)\b/i.test(words));

console.log(fail ? `scoring-v2: ${fail} FAILED, ${pass} passed` : `scoring-v2: all pass (${pass})`);
if (fail) process.exit(1);
