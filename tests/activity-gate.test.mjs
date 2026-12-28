// One shared eligibility decision for physical-activity suggestions (V300 audit, Phase 1, 18 Dec 2026).
// Reproduced defect: a member whose rehab was paused because a session was stopped was still told "Reach 8,000 steps on
// 5 more days" on the leaderboard, even on a Friday when only 3 days of the week are left.
// Synthetic data only. Run: TZ=Asia/Dubai node tests/activity-gate.test.mjs
import { weekScore } from '../js/leaderboard.js';
import { compWeekStart } from '../js/periods.js';
import { dayEvidence } from '../js/evidence.js';
import { homeContext, walkMode } from '../js/homecontext.js';
import { nextStep } from '../js/today.js';
import { upcomingTraining } from '../js/reminders.js';
import { allScores } from '../js/scores.js';

// 22 Dec 2026: this scenario is a member whose phone is on Dubai time in a Dubai community (every instant below is
// written at +04:00 and every recorded day key is the Dubai date). The gate, reminders and Today read the phone's own
// day by design (js/activity-gate.js, QK final brief §3), so the phone's zone is part of the scenario: set it here.
// Before, the file only passed when the machine itself was on Dubai or Karachi time (Los Angeles: "Friday 10:00" was
// Thursday night on the phone, so the Friday safety stop was not "today").
process.env.TZ = 'Asia/Dubai';
let gateMod = null;
try { gateMod = await import('../js/activity-gate.js'); } catch { /* not built yet: the checks that need it fail */ }
const G = gateMod || {};
let pass = 0, fail = 0;
const ok = (name, cond, info) => { if (cond) { pass++; console.log('ok  ', name); } else { fail++; console.log('FAIL', name, info === undefined ? '' : JSON.stringify(info)); } };

const at = (key, hm) => new Date(`${key}T${hm}:00+04:00`).getTime();
const MON = '2026-12-14', TUE = '2026-12-15', WED = '2026-12-16', THU = '2026-12-17', FRI = '2026-12-18', SAT = '2026-12-19', SUN = '2026-12-20';
const WS = compWeekStart(at(WED, '12:00'));
const FRI10 = at(FRI, '10:00');
const PLAN = { plan: { days: [1, 2, 4, 5], time: '18:00' }, profile: { startedAt: at('2026-11-01', '09:00') } };
const set = (id, key, hm, extra = {}) => ({ workoutId: 'w-' + id, opportunityId: 'o-' + id, workoutStart: at(key, hm), workoutDay: key, workoutZone: 'Asia/Dubai', at: at(key, hm), ex: 'squat', reps: 5, kg: 60, setId: `${id}-${hm}`, ...extra });
const outcome = (id, key, status = 'completed') => ({ id: 'o-' + id, workoutId: 'w-' + id, day: key, slot: 'pm', status, at: at(key, '19:00'), rev: 1 });
// Rehab paused because the member pressed "Stop: something feels wrong" on Wednesday evening (js/app.js pauseForFlag).
const PAUSED = { rehab: { active: { cond: 'knee', phase: 0, checkins: [], paused: { at: at(WED, '18:30'), where: 'Session stopped', reason: 'Sharp pain during the session.' } } } };
const progress = { sessions: [set('m', MON, '18:00')], opportunities: [outcome('m', MON)], food: { steps: { [MON]: 9000, [TUE]: 9500 } } };
const S1 = { ...PLAN, ...progress, ...PAUSED };
const phys = t => t.part === 'steps' || t.part === 'train';
const daysIn = t => +((t.text.match(/on (\d+) more day|Train (\d+) more day/) || []).slice(1).find(Boolean) || NaN);

for (const rule of ['v1', 'v2']) {
  const r = weekScore(S1, WS, FRI10, { rule });
  // ---------- 1. Active rehab pause: no conflicting step or exercise challenge ----------
  ok(`1 ${rule}: rehab paused after a stopped session gives no step or training challenge`, !(r.suggestions || r.tips).some(phys), r.tips);
  ok(`1 ${rule}: the reason is said once, with recovery information that prescribes nothing new`, r.restriction?.reason === 'safety-stop' && /physio or doctor/.test(r.restriction.text) && !/walk|steps a day|mobility/i.test(r.restriction.text), r.restriction);
  // ---------- 4. Recovery days keep the facts ----------
  const free = weekScore({ ...PLAN, ...progress }, WS, FRI10, { rule });
  ok(`4 ${rule}: steps already earned stay (2 step days, ${free.parts.steps} points)`, r.stepDays === 2 && r.parts.steps === free.parts.steps && r.parts.steps === 4, [r.stepDays, r.parts.steps]);
  ok(`4 ${rule}: logged training stays in the facts (1 day)`, r.loggedDays === 1 && r.loggedDays === free.loggedDays);
  // ---------- 3. Friday: never more qualifying days than remain ----------
  const friday = weekScore({ ...PLAN }, WS, FRI10, { rule });
  const st = friday.suggestions.find(t => t.part === 'steps');
  ok(`3 ${rule}: on Friday the step tip asks for at most 3 days (Fri, Sat, Sun)`, st && daysIn(st) === 3 && st.pts === 6, friday.tips);
  ok(`3 ${rule}: no tip asks for more days than are left`, friday.suggestions.every(t => !(daysIn(t) > 3)), friday.tips);
  const sunday = weekScore({ ...PLAN, food: { steps: { [SUN]: 9000 } } }, WS, at(SUN, '20:00'), { rule });
  ok(`3 ${rule}: Sunday evening with today's steps already reached: no step tip at all`, !sunday.tips.some(t => t.part === 'steps'), sunday.tips);
  ok(`3 ${rule}: Sunday evening: nothing asks for more than one day`, sunday.tips.every(t => !(daysIn(t) > 1)), sunday.tips);
  // ---------- 2. Safety stop today: no exercise-for-points ----------
  const stopToday = { ...PLAN, sessions: [set('x', FRI, '08:00', { reps: 1 })], opportunities: [{ ...outcome('x', FRI, 'safety-stop'), at: at(FRI, '08:10') }] };
  const s2 = weekScore(stopToday, WS, FRI10, { rule });
  ok(`2 ${rule}: a safety stop today gives no training or step challenge`, !(s2.suggestions || s2.tips).some(phys), s2.tips);
  // ---------- 5. Restriction lifted: only eligible suggestions come back ----------
  const restarted = { ...S1, rehab: { history: [{ ...S1.rehab.active, finishedAt: at(THU, '09:00') }] } };
  const back = weekScore(restarted, WS, FRI10, { rule });
  ok(`5 ${rule}: after the rehab plan ends, the step tip returns, capped to the days left`, back.suggestions.some(t => t.part === 'steps' && daysIn(t) === 3), back.suggestions);
  const noSteps = weekScore({ ...restarted, profile: { ...restarted.profile, stepGoal: 0 } }, WS, FRI10, { rule });
  ok(`5 ${rule}: a member whose step goal is 0 still gets no step tip`, !noSteps.suggestions.some(t => t.part === 'steps'), noSteps.suggestions);
  const clin = weekScore({ ...S1, rehab: { active: { ...S1.rehab.active, paused: null } } }, WS, FRI10, { rule });
  ok(`5 ${rule}: clinician restarted the plan: training may be suggested again (capped), steps stay off during active rehab [J]`,
    clin.suggestions.some(t => t.part === 'train' && daysIn(t) <= 3) && !clin.suggestions.some(t => t.part === 'steps'), clin.suggestions);
}

// ---------- The shared decision ----------
// Personal safety applies for the full local day. Keep the competition clock and earned totals unchanged.
{
  const saved = process.env.TZ;
  try {
    for (const [zone, stamp, date] of [
      ['Asia/Karachi', '2026-12-19T00:10:00+05:00', SAT],
      ['America/New_York', '2026-03-08T23:55:00-04:00', '2026-03-08'], // spring forward
      ['America/New_York', '2026-11-01T23:55:00-05:00', '2026-11-01'], // fall back
    ]) {
      process.env.TZ = zone;
      const now = Date.parse(stamp), held = { ...PLAN, ...progress, dayBrain: { days: { [date]: { ill: true } } } };
      const gate = G.activityGate(held, { now }), result = weekScore(held, null, now);
      ok(zone + ' ' + date + ' local hold blocks activity despite Dubai midnight',
        gate.day === date && !gate.exercise && !gate.steps && gate.reason === 'ill' &&
        result.restriction?.reason === 'ill' && !result.suggestions.some(phys));
      ok(zone + ' ' + date + ' points use the community clock', result.score === weekScore({ ...PLAN, ...progress }, null, now).score);
      const rest = G.activityGate({ dayBrain: { days: { [date]: { set: { intensity: 'rest' } } } } }, { now });
      ok(zone + ' ' + date + ' a local rest day also blocks training', rest.reason === 'rest' && !rest.exercise);
    }
  } finally {
    if (saved === undefined) delete process.env.TZ; else process.env.TZ = saved;
  }
}
ok('gate: module exists with one decision function', typeof G.activityGate === 'function');
if (G.activityGate) {
  const g = G.activityGate(S1, { now: FRI10, tz: 'Asia/Dubai' });
  ok('gate: rehab paused after a stopped session blocks exercise and step challenges', g.restricted && !g.exercise && !g.steps && g.reason === 'safety-stop', g);
  const ill = G.activityGate({ dayBrain: { days: { [FRI]: { ill: true } } } }, { now: FRI10, tz: 'Asia/Dubai' });
  ok('gate: an ill day blocks both', ill.reason === 'ill' && !ill.exercise && !ill.steps);
  const pause = G.activityGate({ opps: { pause: { kind: 'pause', from: THU, until: SAT } } }, { now: FRI10, tz: 'Asia/Dubai' });
  ok('gate: an approved pause blocks both', pause.reason === 'pause' && !pause.exercise && !pause.steps);
  const held = G.activityGate({ holdDays: [FRI] }, { now: FRI10, tz: 'Asia/Dubai' });
  ok('gate: a medical hold day blocks both', held.reason === 'hold' && !held.exercise);
  const rest = G.activityGate({ dayBrain: { days: { [FRI]: { set: { intensity: 'rest' } } } } }, { now: FRI10, tz: 'Asia/Dubai' });
  ok('gate: a prescribed rest day blocks both', rest.reason === 'rest' && !rest.exercise && !rest.steps);
  const undone = G.activityGate({ dayBrain: { days: { [FRI]: { set: { intensity: 'rest' }, undone: { intensity: true } } } } }, { now: FRI10, tz: 'Asia/Dubai' });
  ok('gate: a rest day the member undid is not a restriction', !undone.restricted);
  const rec = G.activityGate({}, { now: FRI10, tz: 'Asia/Dubai', readiness: 'recover' });
  ok('gate: a check-in that says recover blocks both', rec.reason === 'recover' && !rec.exercise && !rec.steps);
  const hold = G.activityGate({}, { now: FRI10, tz: 'Asia/Dubai', hold: 'Your check-in or health data says rest today.' });
  ok('gate: a readiness hold from the day plan blocks both', hold.reason === 'hold' && !hold.exercise);
  const none = G.activityGate({ ...PLAN }, { now: FRI10, tz: 'Asia/Dubai' });
  ok('gate: no restriction, both allowed', !none.restricted && none.exercise && none.steps && none.reason === null);
  ok('gate: an injury (active rehab) blocks step challenges only [J]', (x => x.reason === 'rehab' && x.exercise && !x.steps)(G.activityGate({ rehab: { active: { cond: 'knee', checkins: [] } } }, { now: FRI10, tz: 'Asia/Dubai' })));
  ok('gate: paused rehab blocks every later day, not only the day of the stop', !G.activityGate(S1, { now: at(SUN, '10:00'), tz: 'Asia/Dubai' }).steps);
  ok('gate: never more qualifying days than remain (Friday: 3, Sunday: 1, today done: 2)', G.daysLeft && G.daysLeft(WS, FRI10) === 3 && G.daysLeft(WS, at(SUN, '10:00')) === 1 && G.daysLeft(WS, FRI10, { todayDone: true }) === 2);
  ok('gate: held days later in the week are not available days', G.daysLeft && G.daysLeft(WS, FRI10, { S: { opps: { pause: { kind: 'pause', from: SAT, until: SUN } } } }) === 1);
}

// ---------- Home, daily wins, Today, reminders and scores read the same decision ----------
if (G.activityGate) {
  const g = G.activityGate(S1, { now: FRI10, tz: 'Asia/Dubai' });
  const ctx = homeContext({ now: FRI10, tz: 'Asia/Dubai', step: { kind: 'workout' }, plan: { days: [1, 2, 4, 5] }, gate: g });
  ok('home: the gate makes Home restricted and a recovery day (no walk or goal push, wins keep facts)', walkMode(ctx).restricted && walkMode(ctx).recovery && ctx.gate?.reason === 'safety-stop');
  const step = nextStep({ hour: 10, weekday: 5, plan: { days: [1, 2, 4, 5] }, readiness: null, rehab: null, workout: { name: 'Legs', minutes: 40, count: 5 }, hold: g.text, holdStrict: true });
  ok('today: the paused member is told to rest, with no walk or mobility suggested', step.kind === 'hold' && !/walk|mobility/i.test(step.sub), step);
  const relaxed = nextStep({ hour: 10, weekday: 5, plan: { days: [1, 2, 4, 5] }, readiness: null, rehab: null, workout: { name: 'Legs', minutes: 40, count: 5 }, hold: 'Your check-in or health data says rest today.' });
  ok('today: an ordinary readiness hold keeps its existing wording', /walk or gentle mobility/.test(relaxed.sub));
  const list = upcomingTraining({ days: [5, 6], time: '18:00' }, { now: FRI10, skip: d => !G.activityGate(S1, { now: d.getTime(), tz: 'Asia/Dubai' }).exercise });
  ok('reminders: no training reminder while the programme is paused', list.length === 0, list);
  const free = upcomingTraining({ days: [5, 6], time: '18:00' }, { now: FRI10, skip: d => !G.activityGate({}, { now: d.getTime(), tz: 'Asia/Dubai' }).exercise });
  ok('reminders: without a restriction the reminders are unchanged', free.length === 2);
  const sc = allScores({ ...S1, sessions: [set('m', MON, '18:00'), set('t', TUE, '18:00')], food: { steps: { [MON]: 3000, [TUE]: 3000, [WED]: 3000 } } }, FRI10);
  ok('scores: no "train more" or "walk more" advice while the programme is paused', !/Train \d|Walk \d/.test(`${sc.workout.fix} ${sc.activity.fix}`), [sc.workout.fix, sc.activity.fix]);
}
// Progress advice: never more training days than are left in the week (Sunday, nothing done today: at most 1).
const sun = allScores({ ...PLAN, sessions: [set('m', MON, '18:00')] }, at(SUN, '10:00'));
ok('scores: on Sunday the workout advice asks for at most one more day', !/Train [2-9]/.test(sun.workout.fix), sun.workout.fix);
// History is untouched by any of this.
ok('facts: Monday\'s evidence is the same with and without the pause', JSON.stringify(dayEvidence(S1, MON, { now: FRI10, tz: 'Asia/Dubai' }).activity) === JSON.stringify(dayEvidence({ ...PLAN, ...progress }, MON, { now: FRI10, tz: 'Asia/Dubai' }).activity));

console.log(fail ? `activity-gate: ${fail} failed, ${pass} passed` : `activity-gate: all pass (${pass})`);
process.exit(fail ? 1 : 0);
