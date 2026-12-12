// Brisk walking plan (js/walking.js) and its Apple Health reader (js/health.js readStepSamples).
// Run: node tests/walking.test.mjs
import { minuteSteps, briskRuns, daysFromSamples, timerWalk, dayBouts, startWalking, nextTarget, walkingWeeks, weekWords, dayKeyOf, PLAN } from '../js/walking.js';
import { readStepSamples } from '../js/health.js';

let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + d : ''}`); };
const MIN = 60e3, D = 864e5;
const t0 = Date.UTC(2026, 11, 7, 6, 0); // 07:00 Monday, UTC+0 samples below use tzOffsetMin 0
const watch = { bundleId: 'com.apple.health.watch', name: 'Apple Watch' }, phone = { bundleId: 'com.apple.health.phone', name: 'iPhone' };
// n one-minute samples at a cadence, starting at minute `from`.
const run = (from, n, cadence, source = watch) => Array.from({ length: n }, (_, i) => ({ type: 'steps', start: t0 + (from + i) * MIN, end: t0 + (from + i + 1) * MIN, value: cadence, tzOffsetMin: 0, source }));

let m = minuteSteps(run(0, 3, 110)).minutes;
check('one-minute samples map to steps per minute', m.size === 3 && [...m.values()].every(v => Math.abs(v - 110) < 1e-9));
m = minuteSteps([{ start: t0, end: t0 + 5 * MIN, value: 550, source: phone }]).minutes;
check('a 5-minute phone sample spreads evenly (110 a minute)', m.size === 5 && [...m.values()].every(v => Math.abs(v - 110) < 1e-9));
const both = minuteSteps([...run(0, 10, 112, watch), { start: t0, end: t0 + 10 * MIN, value: 1000, source: phone }]).minutes;
check('phone and watch for the same minutes: the higher source counts, never the sum', [...both.values()].every(v => Math.abs(v - 112) < 1e-9));
const coarse = minuteSteps([{ start: t0, end: t0 + 60 * MIN, value: 6600, source: phone }]);
check('a sample longer than 15 minutes is left out as too coarse', coarse.minutes.size === 0 && coarse.coarse === 1);
check('samples this app saved, empty or backwards samples are ignored', minuteSteps([{ start: t0, end: t0 + MIN, value: 120, mine: true }, { start: t0, end: t0 + MIN, value: 0 }, { start: t0 + MIN, end: t0, value: 100 }]).minutes.size === 0);

let r = briskRuns(minuteSteps(run(0, 12, 105)).minutes);
check('12 minutes at 105 a minute → one run, one brisk 10', r.length === 1 && r[0].briskMin === 12 && r[0].bouts === 1);
r = briskRuns(minuteSteps(run(0, 9, 120)).minutes);
check('9 brisk minutes → no brisk 10', r.length === 1 && r[0].bouts === 0);
r = briskRuns(minuteSteps(run(0, 12, 95)).minutes);
check('95 a minute is not brisk', r.length === 0);
r = briskRuns(minuteSteps([...run(0, 6, 110), ...run(6, 1, 60), ...run(7, 6, 110)]).minutes);
check('one slow minute (a road crossing) doesn\'t break a run, and isn\'t counted', r.length === 1 && r[0].briskMin === 12 && r[0].bouts === 1);
r = briskRuns(minuteSteps([...run(0, 6, 110), ...run(6, 3, 60), ...run(9, 6, 110)]).minutes);
check('three slow minutes split it into two runs, neither a brisk 10', r.length === 2 && r.every(x => x.bouts === 0));
r = briskRuns(minuteSteps(run(0, 25, 118)).minutes);
check('25 brisk minutes → 2 brisk 10s', r[0].bouts === 2);

const days = daysFromSamples([...run(0, 12, 110), ...run(600, 22, 120), ...run(24 * 60, 5, 120)]);
const k1 = dayKeyOf(t0, 0), k2 = dayKeyOf(t0 + D, 0);
check('samples grouped by local day: day 1 has 3 brisk 10s from 34 minutes', days[k1]?.bouts === 3 && days[k1].briskMin === 34, JSON.stringify(days));
check('day 2 with only 5 brisk minutes has none', days[k2]?.bouts === 0 && days[k2].briskMin === 0);
check('the sample\'s own UTC offset decides its day (23:30 UTC at +4 is the next day)', dayKeyOf(Date.UTC(2026, 11, 7, 23, 30), 240) === '2026-12-08');

check('timer: 23 minutes → 2 brisk 10s', JSON.stringify(timerWalk(0, 23 * MIN + 5e3)) === JSON.stringify({ minutes: 23, bouts: 2 }));
check('timer: under 10 minutes → no brisk 10', timerWalk(0, 9 * MIN).bouts === 0);
check('timer: negative or over 3 hours → nothing (a mistake)', timerWalk(10, 0).minutes === 0 && timerWalk(0, 200 * MIN).minutes === 0);
check('a day with both Health and the timer counts the higher, never the sum', dayBouts({ health: { bouts: 2 }, timer: [{ bouts: 1 }, { bouts: 2 }] }) === 3 && dayBouts({ health: { bouts: 4 }, timer: [{ bouts: 1 }] }) === 4 && dayBouts() === 0);

check('weekly rule: met → +2', nextTarget(5, 5) === 7 && nextTarget(5, 9) === 7);
check('weekly rule: 60% or more → same', nextTarget(5, 3) === 5 && nextTarget(10, 6) === 10);
check('weekly rule: less → 2 fewer, never below 3', nextTarget(7, 1) === 5 && nextTarget(5, 0) === 3 && nextTarget(3, 0) === 3);
check('weekly rule: never above 21 (three a day)', nextTarget(21, 30) === 21 && nextTarget(20, 20) === PLAN.cap);

const start = new Date(2026, 11, 7, 9).getTime(), W = startWalking(null, start);
check('a new plan is on, starts now, with no days', W.on && W.startedAt === start && !Object.keys(W.days).length && W.timerStart === null);
check('starting again keeps a plan that is on', startWalking(W, start + D) === W);
check('restarting a stopped plan keeps what was logged', startWalking({ on: false, days: { x: { timer: [] } } }, start).days.x);
const key = i => dayKeyOf(start + i * D);
for (let i = 0; i < 5; i++) W.days[key(i)] = { timer: [{ bouts: 1 }] };          // week 1: 5 of 5
for (let i = 7; i < 12; i++) W.days[key(i)] = { health: { bouts: 1 } };          // week 2: 5 of 7 (≥60% → hold)
const weeks = walkingWeeks(W, start + 15 * D);
check('week 1 target 5, done 5', weeks[0].target === 5 && weeks[0].done === 5);
check('week 2 target 7 (met week 1), done 5', weeks[1].target === 7 && weeks[1].done === 5);
check('week 3 holds at 7 (5 of 7 is 60% or more)', weeks[2].target === 7 && weeks.length === 3);
check('the card words', weekWords(weeks[0]) === 'Week 1: 5 of 5 brisk 10s ✓' && weekWords(weeks[1]) === 'Week 2: 5 of 7 brisk 10s');
check('no plan → no weeks', walkingWeeks(null).length === 0);

// Health reader: web → 'web'; iPhone → only steps samples that aren't the app's own.
check('on the website there is no Health: status web', (await readStepSamples('2026-12-01', '2026-12-07')).status === 'web');
const fake = { read: async ({ types }) => ({ samples: [{ type: 'steps', value: 100, start: 1, end: 2 }, { type: 'steps', value: 50, start: 1, end: 2, mine: true }, { type: 'resting_hr', value: 60 }, { type: 'steps', value: 0 }], asked: types }) };
const got = await readStepSamples('2026-12-01', '2026-12-07', fake);
check('the reader asks for "steps" and keeps only real step samples', got.status === 'ok' && got.samples.length === 1 && got.samples[0].value === 100);
check('a Health error is reported, not thrown', (await readStepSamples('a', 'b', { read: async () => { throw new Error('Health data unavailable'); } })).status === 'unavailable');

console.log(fails ? `${fails} FAILED` : 'walking: all pass'); if (fails) process.exit(1);
