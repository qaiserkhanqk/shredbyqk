/**
 * Codex regression brief 23 Dec 2026, Phase 1: one consistent safety decision.
 *
 * Reproduced defect: with an approved pause active, sleep down from 450 to 360 minutes, steps down from 5,000 to
 * 2,000 and training history present, js/activity-gate.js says exercise:false while the weekly twin
 * (js/twin/lab-core.js coordinated) says "Keep your planned sessions, but make them shorter" and "a 10-minute walk
 * still counts". Every check drives the production functions. Synthetic people only.
 *
 * Run: NODE_PATH=<node_modules> TZ=Asia/Dubai node tests/codex-p1-twin-gate.test.mjs   (and TZ=Asia/Karachi)
 */
import { readFileSync } from 'node:fs';
import { snapshot, shift } from '../js/twin/core.js';
import { coordinated, muscleMap } from '../js/twin/lab-core.js';
import { subjectOf, observationsFrom, sessionsFrom } from '../js/twin/records.js';
import { dailyRow } from '../js/twin/bridge.js';
import { activityGate, GATE_TEXT } from '../js/activity-gate.js';
import { LIB } from '../js/library.js';

let fails = 0, count = 0;
const check = (id, title, pass, observed) => { count++; if (!pass) fails++; console.log((pass ? 'PASS ' : 'FAIL ') + id + '  ' + title); if (!pass) console.log('     observed: ' + JSON.stringify(observed)?.slice(0, 700)); };
const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
console.log('codex P1 · weekly twin obeys the activity decision · ' + zone);

const T = (k, h = 12) => new Date(`${k}T00:00:00`).getTime() + h * 3600e3;
const DAY = '2026-12-23', NOW = T(DAY, 15);
const EXERCISE = /session|workout|train|exercise/i, STEPS = /walk|step/i;

/** A member whose sleep and steps both slipped this week, with training history in both weeks. */
function member(extra = {}) {
  const S = { profile: {}, food: { steps: {} }, moodLog: [], sessions: [], opportunities: [], health: { data: { daily: {} } }, ...extra };
  for (let i = 1; i <= 14; i++) S.food.steps[shift(DAY, -i)] = i <= 7 ? 2000 : 5000;
  for (const back of [2, 4, 9, 11]) S.sessions.push({ at: T(shift(DAY, -back), 18), ex: 'squat', reps: 8, kg: 40, workoutId: 'w' + back, workoutDay: shift(DAY, -back) });
  return S;
}
function view(S) {
  const subject = subjectOf(S), rows = observationsFrom(S, { subject, day: DAY, now: NOW });
  for (let i = 0; i < 14; i++) rows.push(dailyRow(subject, shift(DAY, -i), 'sleep', i < 7 ? 360 : 450, 'device', 'sleep-wearable'));
  return snapshot({ subject, day: DAY, consent: true, rows, sessions: sessionsFrom(S, { subject, day: DAY, lib: LIB, now: NOW }) });
}

/* ---------- the audited case ---------- */
{
  const S = member({ opps: { pause: { kind: 'pause', from: shift(DAY, -1), until: shift(DAY, 5), at: NOW - 864e5 } } });
  const gate = activityGate(S, { now: NOW }), co = coordinated(view(S), { gate });
  check('P1-01', 'audited case: the gate says no exercise and no step challenge during an approved pause', gate.exercise === false && gate.steps === false && gate.reason === 'pause', gate);
  check('P1-02', 'audited case: the weekly twin still appears (two signals) and names no session, workout or walk', !!co && !co.steps.some(x => x !== gate.text && (EXERCISE.test(x) || STEPS.test(x))), { steps: co?.steps });
  check('P1-03', 'audited case: permitted content stays (bedtime) and the pause is explained once, in the gate\'s own words', !!co && co.steps.some(x => /bedtime/i.test(x)) && co.steps.filter(x => x === GATE_TEXT.pause).length === 1, { steps: co?.steps });
  check('P1-04', 'the suggestion carries the gate it was built under, so the screen can show why', co?.gate?.reason === 'pause' && co?.gate?.exercise === false, co?.gate);
}

/* ---------- every restriction the gate knows ---------- */
const CASES = {
  doctor: () => member({ profile: { exSafety: { answeredAt: NOW - 1, doctorNo: true } } }),
  'safety-stop': () => member({ rehab: { active: { cond: 'acl', paused: { at: NOW - 3600e3, where: 'Session stopped' } } } }),
  medical: () => member({ rehab: { active: { cond: 'acl', paused: { at: NOW - 3600e3, where: 'Safety check' } } } }),
  ill: () => member({ dayBrain: { days: { [DAY]: { ill: true } } } }),
  hold: () => member({ holdDays: [DAY] }),
  pause: () => member({ opps: { pause: { kind: 'pause', from: DAY, at: NOW - 1 } } }),
  finished: () => member({ opps: { pause: { kind: 'finished', from: DAY, at: NOW - 1 } } }),
};
for (const [want, make] of Object.entries(CASES)) {
  const S = make(), gate = activityGate(S, { now: NOW }), co = coordinated(view(S), { gate });
  const okGate = gate.exercise === false;
  check('P1-10-' + want, `${want}: gate blocks exercise, and the weekly twin recommends none`, okGate && (!co || !co.steps.some(x => (EXERCISE.test(x) || STEPS.test(x)) && x !== gate.text)), { reason: gate.reason, reasons: gate.reasons, steps: co?.steps });
}
{
  // A check-in that says recover, and a day-plan hold, reach the gate through the caller (js/app.js gateNow).
  for (const [id, opts] of [['recover', { readiness: 'recover' }], ['dayhold', { hold: 'Your check-in or health data says rest today.' }]]) {
    const S = member(), gate = activityGate(S, { now: NOW, ...opts }), co = coordinated(view(S), { gate });
    check('P1-11-' + id, `${id}: no session or walk line`, gate.exercise === false && !!co && !co.steps.some(x => (EXERCISE.test(x) || STEPS.test(x)) && x !== gate.text), { reason: gate.reason, steps: co?.steps });
  }
  // Active rehab, not paused: training may be suggested, a step or walk challenge may not ([J], js/activity-gate.js).
  // 25 Dec 2026 (Digital Twin brief, requirement 17, G07), deliberate change: "planned sessions" is only said when the
  // caller states a plan exists, so these two checks now pass plan: true, and P1-20b covers a member with no plan.
  const S = member({ rehab: { active: { cond: 'acl' } } }), gate = activityGate(S, { now: NOW }), co = coordinated(view(S), { gate, plan: true });
  check('P1-12', 'running rehab: the session line may stay, the walk line does not', gate.exercise === true && gate.steps === false && !!co && co.steps.some(x => /planned sessions/.test(x)) && !co.steps.some(x => /walk/i.test(x)), { gate: gate.reasons, steps: co?.steps });
}

/* ---------- controls: nothing is taken from a member who is free to train ---------- */
{
  const S = member(), gate = activityGate(S, { now: NOW }), co = coordinated(view(S), { gate, plan: true });
  const np = coordinated(view(S), { gate, plan: false });
  check('P1-20b', 'no plan: workouts logged, so shorter sessions are suggested without the words "planned sessions"', !!np && np.steps.some(x => /keep sessions shorter/.test(x)) && !np.steps.some(x => /planned sessions/.test(x)), { steps: np?.steps });
  check('P1-20', 'control: no restriction → the session and walk lines are both offered, as before', gate.restricted === false && !!co && co.steps.some(x => /planned sessions/.test(x)) && co.steps.some(x => /10-minute walk/.test(x)) && co.gate == null, { steps: co?.steps, gate: co?.gate });
  const bare = coordinated(view(S), { plan: true });
  check('P1-21', 'control: the pure function without a gate is unchanged (callers must pass one; see P1-30)', JSON.stringify(bare?.steps) === JSON.stringify(co?.steps), { bare: bare?.steps });
  // Recent pain still goes to the pain check first.
  const P = member(); P.jointFlags = [{ area: 'knee', ex: 'squat', at: T(shift(DAY, -2), 18) }];
  check('P1-22', 'kept: pain logged this week still returns no joined-up suggestion at all', coordinated(view(P), { gate: activityGate(P, { now: NOW }) }) === null, null);
  // A restriction never invents content: with exercise blocked and only a steps signal + sessions signal, what is left is honest.
  const R = member({ holdDays: [DAY] }), g = activityGate(R, { now: NOW }), c = coordinated(view(R), { gate: g });
  check('P1-23', 'restricted: every remaining line is rest, a non-exercise action or the gate\'s explanation', !!c && c.steps.length >= 1 && c.steps.every(x => x === g.text || /bedtime|Mind/.test(x)), { steps: c?.steps });
}

/* ---------- the live route passes the real decision (static: the screen needs a browser) ---------- */
{
  const src = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
  const ui = src('js/twin/twin-ui.js'), lab = src('js/twin/lab.js'), app = src('js/app.js');
  check('P1-30', 'js/app.js hands the review the one activity decision (gateNow), not a copy of its rules', /twinHost = \(\) => \(\{[^\n]*gate: \(\) => gateNow\(\)/.test(app), null);
  check('P1-31', 'js/twin/twin-ui.js labOpts passes that decision on and no longer hardcodes unwell:false', /gate\b/.test(ui.slice(ui.indexOf('function labOpts'), ui.indexOf('const isLive'))) && !/unwell: false/.test(ui), null);
  check('P1-32', 'js/twin/lab.js gives the decision to coordinated()', /coordinated\(s, \{ gate, plan \}\)/.test(lab), null);
  check('P1-33', 'missing decision is never read as cleared: without a gate the screen drops exercise and walk lines', /NO_GATE/.test(lab), null);
  // muscleMap's "unwell" note now follows a real ill day.
  const rows = muscleMap(view(member()), { unwell: true });
  check('P1-34', 'muscle map carries unwell through when the gate says ill', rows.every(r => r.unwell === true), null);
}

console.log(`\ncodex P1: ${count - fails} PASS, ${fails} FAIL of ${count} (${zone})`);
process.exit(fails ? 1 : 0);
