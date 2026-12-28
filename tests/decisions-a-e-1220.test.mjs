// QK's product decisions A–E (pre-launch brief, 20 Dec 2026), as acceptance tests. Synthetic data only.
//   NODE_PATH=/Users/qaiserkhan/shredbyqk-device/node_modules TZ=Asia/Dubai node tests/decisions-a-e-1220.test.mjs
// A  finished + meaningful activity = reactivated; opening the app is not; four after-goal states kept apart.
// B  an honestly marked partial food day is engagement, not a full day, and earns no leaderboard food credit.
// C  a real entry with a positive portion and no calories counts for engagement and patterns; nothing is invented.
// D  one sleep resolver: recorded preferred, explicit correction wins, never added, history kept.
// E  form % hidden below half the reps judged [J, provisional]; assessed count shown; visibility never holds back.
import * as GR from '../js/goalrecord.js';
import * as BR from '../js/barrier.js';
import * as U from '../js/usage.js';
import { cohortReport } from '../js/cohort.js';
import { weekScore, weekStart } from '../js/leaderboard.js';
import { eligibleActions } from '../js/firstaction.js';
import * as EV from '../js/evidence.js';
import * as N from '../js/nutrition.js';
import * as FD from '../js/fooddays.js';
import * as DIN from '../js/daily-inputs.js';
import { withBandSleep } from '../js/load.js';
import * as FS from '../js/formscore.js';
import { workoutSummary } from '../js/volume.js';
import { judge } from '../js/progression.js';
import { brainScore } from '../js/brain.js';
import { scoreTiles } from '../js/homecard.js';

let pass = 0, fail = 0;
const ok = (n, c, d) => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${!c && d !== undefined ? '  — ' + JSON.stringify(d).slice(0, 400) : ''}`); };
// 22 Dec 2026: the scenario is a member whose phone is on Dubai time (T() below writes every instant at Dubai time and
// the member-state checks pass tz: TZ). The food day total (C2) and typed sleep hours (D) take no zone: the app dates
// them on the phone's own clock by design. So the phone's zone is part of the scenario: set it. Before, C2 and D2–D8
// failed on machines far from Dubai (21:00 Dubai is the next morning at UTC+14, so "today's" meals were yesterday's).
process.env.TZ = 'Asia/Dubai';
const TZ = 'Asia/Dubai', DAY = 864e5;
const T = (d, h = 9) => Date.UTC(2026, 11, d, h - 4); // Dubai local, December 2026
const base = () => ({ ownerUid: 'u1', profile: {}, sessions: [], runs: [], food: { weights: [] }, opportunities: [] });
const liftGoal = S => GR.createGoal(S, { kind: 'strength', ex: 'squat', baseline: 90, target: 100, reps: 5, repMax: 8, units: 'kg', direction: 'up', start: '2026-12-01', deadline: '2026-12-31', tz: TZ, source: 'client' }, T(1));
const set = (d, kg = 100, reps = 5) => ({ ex: 'squat', at: T(d, 18), kg, reps });
const FAIL_WORDS = /fail|failed|gave up|quit|lapsed|churn|dropped out|behind/i;

/* ---------- A · reactivation, graduation, maintenance, new goal ---------- */
{
  const finished = () => { const S = base(), g = liftGoal(S); S.sessions.push(set(10)); U.milestone(S, 'first_start', T(1)); BR.goalChoice(S, 'finish', T(12)); GR.setNext(S, g.id, 'finish', T(12)); return { S, g }; };
  const { S } = finished();
  ok('A1 finished, nothing since: graduated', U.memberState(S, { now: T(14), tz: TZ }).state === 'graduated');
  // Opening the app (and the visit counters) is not reactivation.
  U.track(S, 'home_open', { now: T(15) }); U.track(S, 'home_visit', { now: T(15) }); S.cloud = { uid: 'u1', lastSyncAt: T(15) };
  ok('A2 opening the app and syncing after a finish: still graduated, not reactivated', U.memberState(S, { now: T(15, 12), tz: TZ }).state === 'graduated', U.memberFacts(S, { now: T(15, 12), tz: TZ }));
  // A real training session after the finish day is.
  S.sessions.push(set(16));
  const st = U.memberState(S, { now: T(16, 20), tz: TZ });
  ok('A3 a completed workout after the finish: reactivated', st.state === 'reactivated' && /active again/.test(st.basis), st);
  ok('A4 the state is never failure wording', !FAIL_WORDS.test(st.label + ' ' + st.basis) && !U.CHURN_STATES.includes('reactivated'), st);
  ok('A5 activity on the finish day itself is not reactivation (it is the finishing session)', (() => { const { S: S2 } = finished(); S2.sessions.push(set(12, 100, 5)); return U.memberState(S2, { now: T(13), tz: TZ }).state === 'graduated'; })());
  ok('A6 reactivation lapses back to graduated after 14 quiet days [J], never "inactive"', U.memberState(S, { now: T(31), tz: TZ }).state === 'graduated', U.memberState(S, { now: T(31), tz: TZ }));
  // Maintenance stays maintenance (training on is expected there, not "reactivation").
  const M = base(), gm = liftGoal(M); M.sessions.push(set(10)); GR.setNext(M, gm.id, 'keep', T(12)); M.goalNext = { choice: 'keep', at: T(12), recordId: gm.id }; M.sessions.push(set(14));
  ok('A7 maintenance chosen, training continues: maintenance', U.memberState(M, { now: T(14, 20), tz: TZ }).state === 'maintenance', U.memberState(M, { now: T(14, 20), tz: TZ }));
  // New goal after a finish: new-goal activation, for two weeks, then the usual states.
  const { S: NG } = finished();
  GR.createGoal(NG, { kind: 'strength', ex: 'deadlift', baseline: 120, target: 140, reps: 5, repMax: 8, units: 'kg', direction: 'up', start: '2026-12-15', deadline: '2027-01-31', tz: TZ, source: 'client' }, T(15));
  NG.sessions.push(set(16));
  ok('A8 a new goal after a finish: new-goal, not graduated or reactivated', U.memberState(NG, { now: T(16, 20), tz: TZ }).state === 'new-goal', U.memberState(NG, { now: T(16, 20), tz: TZ }));
  ok('A9 after two weeks [J] the new goal is ordinary active coaching', U.memberState(NG, { now: T(30), tz: TZ, }).state !== 'new-goal');
  // Coach card: reportState with the phone's facts; opens alone never reactivate.
  ok('A10 coach side: a finished client seen only through opens/syncs stays graduated', U.reportState({ now: T(20), pause: { kind: 'finished' }, goalChoice: 'finish', goalAchieved: true, lastActiveDays: 0 }).state === 'graduated');
  ok('A11 coach side: with the phone\'s meaningful-day count, reactivated', U.reportState({ now: T(20), pause: { kind: 'finished' }, goalChoice: 'finish', goalAchieved: true, activeAfterFinishDays: 2, lastActiveDays: 1 }).state === 'reactivated');
  // Cohort: the four after-goal states are counted apart; none is churn.
  const mem = (state, i) => ({ start: '2026-11-02', startAt: Date.UTC(2026, 10, 2, 6) + i, firstActionAt: null, days: [], route: 'physical', onboarded: true, state });
  const rep = cohortReport([...Array(10)].flatMap((_, i) => ['graduated', 'reactivated', 'new-goal', 'maintenance'].map(s => mem(s, i))), { now: T(18), minCohort: 10 });
  ok('A12 cohort report: graduated, reactivated, new-goal and maintenance each counted apart, churn 0', rep.states.graduated === 10 && rep.states.reactivated === 10 && rep.states.newGoal === 10 && rep.states.byState.maintenance === 10 && rep.states.churn === 0, rep.states);
}

/* ---------- B · an honest partial food day ---------- */
{
  const now = T(18, 21), S = { profile: { sex: 'male', age: 30, heightCm: 178, weightKg: 80, activity: 'moderate', goal: 'maintain' }, sessions: [], food: { log: [], incomplete: {} } };
  const t = N.targets(S.profile), mon = weekStart(now);
  // Four days eaten to plan (two meals each, on target).
  for (let d = 14; d <= 17; d++) for (const [h, f] of [[9, 0.45], [19, 0.55]]) S.food.log.push({ id: `m${d}${h}`, at: T(d, h), name: 'Plan meal', ref: 'plan', kcal: Math.round(t.kcal * f), protein: Math.round(t.protein * f), meal: h < 12 ? 'Breakfast' : 'Dinner' });
  const before = weekScore(S, mon, now);
  const day = '2026-12-17'; S.food.incomplete[day] = true;
  const after = weekScore(S, mon, now);
  ok('B1 a day marked "I didn\'t log everything" earns no leaderboard food credit', after.parts.food < before.parts.food, { before: before.parts.food, after: after.parts.food });
  ok('B2 …but it still counts as a meaningful day (engagement)', eligibleActions(S, { now, tz: TZ }).some(a => a.kind === 'meal' && a.day === day));
  const dayEntries = S.food.log.filter(e => e.id.startsWith('m17'));
  const cls = FD.classifyDay(dayEntries, { marked: true, target: t.kcal });
  ok('B3 …and it is "partly logged", never a full day and never zero', cls.status === 'partial' && cls.kcal > 0, cls);
  const nothing = FD.classifyDay([], { marked: false, target: t.kcal });
  ok('B4 missing food is "nothing logged" with unknown intake, never 0 kcal', nothing.status === 'none' && nothing.kcal === null, nothing);
}

/* ---------- C · real entries with no calorie data ---------- */
{
  const now = T(18, 21), seen = new Set();
  const milk = { id: 'c1', at: T(18, 8), name: 'Milk', ref: 'milk', grams: 200 };                    // no calorie data
  const water = { id: 'c2', at: T(18, 9), name: 'Water', ref: 'water', grams: 250, kcal: 0, protein: 0 }; // calorie-free
  const eggs = { id: 'c3', at: T(18, 10), name: 'Eggs', ref: 'egg', grams: 100, kcal: 155, protein: 13 };
  const kinds = [milk, water, { ...milk }, { ...eggs, deleted: true }, { ...eggs, id: 'c4', draft: true }, { ...eggs, id: 'c5', grams: 0 }, { ...eggs, id: 'c6', kcal: -50 }, eggs].map(e => EV.foodEntryKind(e, { now, seen }));
  ok('C1 every entry kind is told apart', JSON.stringify(kinds) === JSON.stringify(['no-calorie-data', 'calorie-free', 'duplicate', 'deleted', 'pending', 'invalid', 'invalid', 'counted']), kinds);
  const log = [milk, water, eggs];
  const tot = N.dayTotals(log, now);
  ok('C2 the day total never invents calories: known part only, unknown counted, finite', tot.kcal === 155 && tot.unknown === 1 && tot.kcalComplete === false && Number.isFinite(tot.low) && Number.isFinite(tot.high), tot);
  ok('C3 the no-calorie entry is engagement (a genuine meal) and is eaten food for patterns', eligibleActions({ food: { log } }, { now, tz: TZ }).filter(a => a.kind === 'meal').length === 3 && EV.eatenFood(log, now).includes(milk));
  ok('C4 it never counts toward calories or protein (recordWhy meal stays strict)', EV.recordWhy('meal', milk, now) !== null && EV.mealNumbers(milk) === null);
  const day = FD.classifyDay(log, { marked: false, target: 2000 });
  ok('C5 a day holding it is never a full day (uncertain), and its kcal is not a made-up figure', day.status === 'uncertain' && day.unknownNumbers === true && day.kcal === 155, day);
  ok('C6 an explicit 0 kcal is a real 0, not unknown', N.dayTotals([water], now).unknown === 0 && N.dayTotals([water], now).kcal === 0);
}

/* ---------- D · one sleep resolver ---------- */
{
  const now = T(18, 10);
  const night = (d, h) => [`2026-12-${String(d - 1).padStart(2, '0')}`, { asleepMin: h * 60, end: T(d, 6), start: T(d, 6) - h * 36e5, tz: 240, sourceName: 'Apple Health' }];
  const typed = (d, h, extra = {}) => ({ at: T(d, 8), sleepH: h, ...extra });
  const S = { health: { data: { nights: Object.fromEntries([night(16, 5), night(17, 5), night(18, 5)]) } }, readiness: [typed(18, 7)], sessions: [] };
  const r = DIN.resolveSleepDay({ h: 5, at: T(18, 6) }, typed(18, 7));
  ok('D1 recorded preferred: a routine typed figure does not replace a recorded night', r.h === 5 && r.src === 'recorded' && r.reportedH === 7, r);
  ok('D2 never added: one figure per wake day', DIN.sleepWindow(S, { now }).h === 5 && DIN.sleepWindow(S, { now }).nights === 3, DIN.sleepWindow(S, { now }));
  const fx = DIN.resolveSleepDay({ h: 5, at: T(18, 6) }, typed(18, 7, { sleepFix: { from: 5, at: T(18, 8) }, sleepFixes: [{ from: 4.5, at: T(18, 7) }] }));
  ok('D3 an explicit correction overrides the device record, with source, time and correction history', fx.h === 7 && fx.src === 'corrected' && fx.recordedH === 5 && fx.at === T(18, 8) && fx.fixes.length === 2 && fx.fixes[1].from === 5, fx);
  const C = { ...S, readiness: [typed(18, 7, { sleepFix: { from: 5, at: T(18, 8) } })] };
  const days = DIN.sleepDays(C, { now });
  ok('D4 the corrected day reads 7 everywhere the resolver is used; the others stay recorded', days.map(d => d.h).join() === '5,5,7' && days.at(-1).src === 'corrected', days);
  const home = scoreTiles({}, brainScore(C, now), C).find(t => t.key === 'sleep');
  ok('D5 Home (Brain score sleep tile) uses the resolver: (5+5+7)/3 = 5.7', home.value === 5.7, home);
  ok('D6 Training readiness: routine typed loses to the device, a correction wins', withBandSleep(typed(18, 7), { sleep: { hours: 5, source: 'Apple Health' } }).sleepH === 5 && withBandSleep(typed(18, 7, { sleepFix: { from: 5, at: T(18, 8) } }), { sleep: { hours: 5 } }).sleepH === 7);
  ok('D7 no device: typed hours are the night (legacy input still counts)', DIN.sleepWindow({ readiness: [typed(17, 6), typed(18, 8)] }, { now }).h === 7);
  ok('D8 sleepRecent (recovery score, weekly report, coach signals, Mind, Longevity) agrees with Home', DIN.sleepRecent(C, { now, days: 7 }).avg === 5.67, DIN.sleepRecent(C, { now, days: 7 }));
  ok('D9 history: the outranked typed figure is kept, not lost', DIN.sleepByWakeDay(S, { now }).days.find(d => d.day === '2026-12-18').reportedH === 7 && DIN.sleepByWakeDay(S, { now }).dropped.overlap === 1);
}

/* ---------- E · form coverage ---------- */
{
  ok('E1 the half-the-reps rule is labelled provisional [J] pending real-world validation', FS.FORM_COVERAGE.minShare === 0.5 && FS.FORM_COVERAGE.provisional === true && /\[J\].*provisional.*validation/.test(FS.FORM_COVERAGE.basis));
  const thin = [{ reps: 10, good: 4, unsure: 6 }];   // 4 of 10 judged: hidden
  const wide = [{ reps: 10, good: 4, unsure: 4 }];   // 6 of 10 judged: shown (4/6 = 67%)
  ok('E2 below half judged: no % on Progress or Finish', FS.formScore(thin) === null && workoutSummary(thin.map(s => ({ ...s, ex: 'squat', kg: 40, at: T(18) }))).form === null);
  ok('E3 at or above half: the % of judged reps', FS.formScore(wide) === 67);
  ok('E4 how many reps were assessed is always available', FS.formCoverage(thin).assessed === 4 && FS.formCoverage(thin).counted === 10 && FS.assessedLine(4, 10) === '4 of 10 reps assessed');
  const tlThin = { reps: 10, clean: 4, notJudged: 6, judged: 4, faulty: 0, score: 100 }, tlWide = { reps: 10, clean: 4, notJudged: 4, judged: 6, faulty: 2, score: 67 };
  ok('E5 one set: the per-set summary hides its % below half judged (was shown before 20 Dec 2026)', FS.shownSetScore(tlThin) === null && FS.shownSetScore(tlWide) === 67);
  ok('E6 the hidden line blames the view, never technique, and promises no hold-back', /not your technique/.test(FS.HIDDEN_FORM_LINE) && /does not hold back/.test(FS.HIDDEN_FORM_LINE) && !/poor form|bad form|sloppy/i.test(FS.HIDDEN_FORM_LINE));
  const day = [1, 2, 3].map(i => ({ ex: 'squat', kg: 60, reps: 8, good: 1, unsure: 7, at: T(18, 10) + i }));
  const j = judge(day, { reps: 8 });
  ok('E7 poor visibility never holds back progression (cleanOk, quality partial)', j.cleanOk === true && j.clean === null && j.quality === 'partial', j);
  const seen = [1, 2, 3].map(i => ({ ex: 'squat', kg: 60, reps: 8, good: 2, unsure: 0, at: T(18, 10) + i }));
  ok('E8 control: well-seen reps with poor form do hold the weight (the rule still works)', judge(seen, { reps: 8 }).cleanOk === false);
}

console.log(`decisions-a-e-1220: ${fail ? `${pass} passed, ${fail} failed` : `all ${pass} pass`}`);
if (fail) process.exit(1);
