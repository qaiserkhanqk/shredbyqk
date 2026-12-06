// Workout list rows and the month lock (js/worklog.js). Run: node tests/worklog.test.mjs
import { exerciseRows, previousSets, todaySets, progress, volume, lockState, reasonAction, BLOCK_DAYS, farOff, nextType, overrideHolds } from '../js/worklog.js';

let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + d : ''}`); };
const now = new Date(2026, 11, 4, 18, 0).getTime(), H = 36e5, D = 864e5;
const S = [
  // Last week: squat 3 sets
  { ex: 'squat', at: now - 7 * D, kg: 60, reps: 8 }, { ex: 'squat', at: now - 7 * D + 300e3, kg: 60, reps: 8 }, { ex: 'squat', at: now - 7 * D + 600e3, kg: 60, reps: 7 },
  // Two weeks ago: older, should not be "previous"
  { ex: 'squat', at: now - 14 * D, kg: 50, reps: 8 },
  // Today: one set done
  { ex: 'squat', at: now - H, kg: 62.5, reps: 8, rir: 2.5 },
  { ex: 'squat', at: now - 2 * H, kg: 20, reps: 6, demo: true },
];
const plan = { sets: 4, kg: 62.5, reps: 8 };

{
  const p = previousSets(S, 'squat', now);
  check('previous = the last earlier day only, in order', p.length === 3 && p[0].kg === 60 && p[2].reps === 7);
  check('today excludes demo sets', todaySets(S, 'squat', now).length === 1);
}
{
  const e = exerciseRows(S, 'squat', plan, { now });
  check('4 planned rows, first done', e.rows.length === 4 && e.rows[0].done && !e.rows[1].done);
  check('previous column lines up by set number', e.rows[0].prev.kg === 60 && e.rows[2].prev.reps === 7 && e.rows[3].prev === null);
  check('not-done rows carry today\'s last weight', e.rows[1].kg === 62.5 && e.rows[1].reps === 8);
  check('not complete at 1 of 4', !e.complete && e.doneCount === 1);
}
{
  // Skipping ahead: more sets logged than planned still show; extra sets add rows.
  const many = [...S, ...[2, 3, 4, 5].map(i => ({ ex: 'squat', at: now - H + i * 60e3, kg: 65, reps: 6 }))];
  const e = exerciseRows(many, 'squat', plan, { now });
  check('a 5th set beyond the plan still shows', e.rows.length === 5 && e.complete);
  const x = exerciseRows(S, 'squat', plan, { now, extra: 1 });
  check('added set: 5 rows', x.rows.length === 5 && x.planned === 5);
}
{
  const e = exerciseRows([], 'pushup', { sets: 3, kg: null, reps: 10 }, { now });
  check('new exercise, bodyweight: 3 rows, no weight, no previous', e.rows.length === 3 && e.rows.every(r => r.kg === null && r.prev === null && r.reps === 10));
}
{
  const a = exerciseRows(S, 'squat', plan, { now }), b = exerciseRows([], 'row', { sets: 3, kg: 40, reps: 10 }, { now });
  const pr = progress([a, b]);
  check('progress counts done of planned', pr.done === 1 && pr.total === 7);
  check('volume = kg × reps of logged sets', volume([a, b]) === 500);
}
{
  check('no programme: not locked', !lockState(null, now).locked);
  const l = lockState({ id: 'x', blockStart: now - 10 * D }, now);
  check('day 10: locked, week 2, 18 days left', l.locked && l.week === 2 && l.daysLeft === 18);
  const u = lockState({ id: 'x', blockStart: now - BLOCK_DAYS * D }, now);
  check('day 28: unlocked', !u.locked && u.daysLeft === 0);
  check('pain and equipment route to a swap, not a new programme', reasonAction('pain') === 'swap' && reasonAction('equipment') === 'swap');
  check('goal change is allowed', reasonAction('goal') === 'allow');
}
// Set 1 far from the plan (either way) asks how it felt, so QK re-plans; no typo question (2026-12-04).
check('40 kg on a 20 kg plan is far off: ask how it felt', farOff(20, 40));
check('15 kg on a 20 kg plan is far off too (25% under)', farOff(20, 15));
check('22.5 kg on a 20 kg plan is close enough', !farOff(20, 22.5));
check('no plan weight: never far off', !farOff(null, 60));
// Set types: tap the set number to cycle working → warm-up → drop → to failure.
check('set types cycle: working → W → D → F → working', nextType('') === 'W' && nextType('W') === 'D' && nextType('D') === 'F' && nextType('F') === '');
check('a warm-up row is left out of today\'s volume', volume([{ rows: [{ done: true, kg: 40, reps: 10, type: 'W' }, { done: true, kg: 60, reps: 8, type: '' }] }]) === 480);
// Warm-up rows: a working set ticked before the warm-ups are done goes to a working row, not a W row.
{ const now = Date.now(), t = new Date(now); t.setHours(10, 0, 0, 0); const T = t.getTime();
  const ss = [{ ex: 'squat', at: T, kg: 40, reps: 8, type: 'W' }, { ex: 'squat', at: T + 6e4, kg: 100, reps: 5 }];
  const r = exerciseRows(ss, 'squat', { sets: 3, kg: 100, reps: 5 }, { extra: 3, now: T + 1e5, types: { 1: 'W', 2: 'W', 3: 'W' } }).rows;
  check('warm-ups fill W rows, working sets fill working rows, in any tick order', r[0].done && r[0].type === 'W' && !r[1].done && r[1].type === 'W' && !r[2].done && r[3].done && r[3].kg === 100 && !r[4].done && r[4].kg === 100, JSON.stringify(r.map(x => [x.done, x.type, x.kg]))); }
// Regression (2026-12-05): a working weight set today holds through today's warm-ups and sets; older days at 80 kg
// must not take over. It ends once a working set is logged on a later day.
{ const T = new Date(2026, 11, 5, 18, 0).getTime(), o = { kg: 100, at: T - 2 * H };
  const old = [0, 1, 2].map(i => ({ ex: 'squat', at: T - 4 * D + i * 6e4, kg: 80, reps: 5 }));
  const warm = [40, 60, 80].map((kg, i) => ({ ex: 'squat', at: T - H + i * 6e4, kg, reps: 5, type: 'W' }));
  check('a weight set today holds after today\'s warm-ups (not back to 80 kg)', overrideHolds(o, [...old, ...warm], 'squat', T));
  check('…and after today\'s own working sets', overrideHolds(o, [...old, ...warm, { ex: 'squat', at: T - 30 * 6e4, kg: 100, reps: 5 }], 'squat', T));
  check('…but not once a working set is logged on a later day', !overrideHolds(o, [...old, { ex: 'squat', at: T, kg: 100, reps: 5 }], 'squat', T + D));
  check('…a warm-up on a later day does not end it', overrideHolds(o, [...old, { ex: 'squat', at: T + D - H, kg: 40, reps: 8, type: 'W' }], 'squat', T + D));
  check('…a weight set before the last session has ended', !overrideHolds({ kg: 100, at: T - 5 * D }, old, 'squat', T));
  check('…no weight set: nothing holds', !overrideHolds(null, old, 'squat', T)); }
console.log(fails ? `worklog: ${fails} FAILED` : 'worklog: all pass');
process.exitCode = fails ? 1 : 0;
