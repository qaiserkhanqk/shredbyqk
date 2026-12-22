// Home's one current context (owner's brief §4, 17 Dec 2026). Run: TZ=Asia/Dubai node tests/homecontext.test.mjs
import { homeContext, fresh, walkMode, stepLine, dayIn } from '../js/homecontext.js';
let n = 0, f = 0; const ok = (m, c) => { n++; if (!c) { f++; console.log('FAIL', m); } else console.log('ok  ', m); };

// 22 Dec 2026: the two Dubai times in this file are written at +04:00. They were built on the machine's own clock and
// then read in Asia/Dubai, which is only the same thing on a Dubai machine (in Los Angeles "23:30" was 11:30 the next
// morning in Dubai, so 2e failed). 2f, the device-day fallback, keeps a time on the machine's own clock.
const now = Date.parse('2026-12-17T10:00:00+04:00'); // Thursday 17 Dec 2026, 10:00 Dubai
const base = { now, tz: 'Asia/Dubai', plan: { days: [1, 3, 4], accepted: true } };

const c1 = homeContext({ ...base, step: { kind: 'workout', eyebrow: 'Today\'s workout', title: 'Push' }, minutes: 38, goals: ['muscle'] });
ok('1a the step carries today\'s day', c1.step.day === '2026-12-17' && c1.day === '2026-12-17');
ok('1b a training day reads as one', c1.plan.trainingDay === true && c1.minutes === 38 && c1.goals[0] === 'muscle');
ok('1c the context is frozen (no card can change it for the others)', Object.isFrozen(c1) && Object.isFrozen(c1.step));
ok('1d a plain training day is not a recovery day', !c1.recovery && !c1.rest && !c1.restricted);

// Stale steps are never used.
ok('2a yesterday\'s step is stale today', !fresh({ kind: 'rest', day: '2026-12-16' }, '2026-12-17'));
ok('2b a step with no day is stale', !fresh({ kind: 'rest' }, '2026-12-17'));
ok('2c no step at all is stale', !fresh(null, '2026-12-17'));
ok('2d today\'s step is fresh', fresh(c1.step, '2026-12-17'));
ok('2e the day follows the member\'s time zone, not UTC (23:30 Dubai is still the same day)', dayIn(Date.parse('2026-12-17T23:30:00+04:00'), 'Asia/Dubai') === '2026-12-17');
ok('2f an unknown time zone falls back to the device day', dayIn(new Date(2026, 11, 17, 10, 0).getTime(), 'Not/AZone') === '2026-12-17');

// Safety first: a hold makes the day a recovery day whatever the step says.
const h = homeContext({ ...base, step: { kind: 'hold', eyebrow: 'Recovery day', sub: 'Your check-in or health data says rest today.' }, hold: 'Your check-in or health data says rest today.', inProgress: true });
ok('3a a hold is a recovery day and restricted', h.hold && h.recovery && h.restricted);
ok('3b the hold keeps its own reason', /rest today/.test(h.holdWhy));
ok('3c a workout in progress is recorded but never overrides the hold', h.inProgress && h.kind === 'hold');
const r = homeContext({ ...base, step: { kind: 'restTrain', eyebrow: 'Rest day' } });
ok('3d a planned rest day reads as rest (score card: "Rest is part of today\'s plan")', walkMode(r).rest && walkMode(r).recovery && !walkMode(r).restricted);
const rough = homeContext({ ...base, step: { kind: 'restTrain', eyebrow: 'Recovery day' }, readiness: 'recover' });
ok('3e a "Rough" check-in is a recovery day: no walk goal pushed', walkMode(rough).recovery);
const rh = homeContext({ ...base, step: { kind: 'rehab', eyebrow: 'Rehab · phase 1 of 3', title: 'Knee' }, rehab: { name: 'Knee' } });
ok('3f active rehab restricts goal pushes but is not a rest day', rh.restricted && !rh.rest && rh.rehab.name === 'Knee');
ok('3g no context: nothing is assumed', JSON.stringify(walkMode(null)) === JSON.stringify({ rest: false, recovery: false, restricted: false }));

// Steps against the target, from Home: no reading is never shown as zero.
ok('4a no reading yet: says so, with the target', stepLine(null, 8000) === 'Step target 8,000 · no steps read yet today');
ok('4b an observed zero shows 0', stepLine(0, 8000) === '0 of 8,000 steps today');
ok('4c progress against the target', stepLine(4210, 8000) === '4,210 of 8,000 steps today');
ok('4d target reached says so plainly', /target reached$/.test(stepLine(9100, 8000)));
ok('4e no target: the plain count, or nothing', stepLine(5000, null) === '5,000 steps today' && stepLine(null, null) === '');
ok('4f no banned words anywhere', ![stepLine(null, 8000), stepLine(9100, 8000)].some(t => /accurate|validated|diagnos|treat|cure|unlock|elevate/i.test(t)));

console.log(f ? `homecontext: ${f} FAILED of ${n}` : `homecontext: all ${n} pass`); if (f) process.exit(1);
