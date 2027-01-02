// Personal bests and warm-up suggestions.
import { newBests, bestsFor, e1rm, blockRecap } from '../js/bests.js';
import { warmupSets } from '../js/worklog.js';
let fail = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : ' ' + extra}`); if (!ok) fail++; };
const T = 1e12, set = (kg, reps, d, x = {}) => ({ ex: 'squat', kg, reps, at: T + d * 864e5, ...x });
const log = [set(80, 5, 0), set(80, 5, 0.01), set(90, 3, 2)];
const kinds = s => newBests([...log, s], s).map(b => b.kind).join(',');
check('heavier than ever: heaviest weight', kinds(set(95, 2, 5)) === 'weight');
check('same top weight, more reps: best 1-rep max and most reps at this weight', kinds(set(90, 5, 5)) === 'e1rm,reps', kinds(set(90, 5, 5)));
check('lighter but more reps than ever at that weight or more: most reps at this weight', kinds(set(80, 7, 5)) === 'reps', kinds(set(80, 7, 5)));
check('an ordinary set: no best', kinds(set(80, 5, 5)) === '');
check('the first time an exercise is logged is not a best', newBests([set(60, 5, 0)], set(60, 5, 0)).length === 0);
// 1 Jan 2027, seen on screen: set 2 of a first-ever bench press said "New best" for beating set 1 a minute earlier, on all five lifts.
{ const day1 = [set(20, 6, 0), set(20, 7, 0.002), set(22.5, 7, 0.004)]; check('no best anywhere in the first workout with a lift', day1.every(s => !newBests(day1, s).length), JSON.stringify(day1.map(s => newBests(day1, s))));
  const day2 = [...day1, set(22.5, 8, 3), set(22.5, 9, 3.002)]; check('from the next day on it counts, and again inside that day', newBests(day2, day2[3]).length > 0 && newBests(day2, day2[4]).length > 0);
  check('a weight already lifted today is still the mark to beat', !newBests([...day2, set(22.5, 9, 3.004)], set(22.5, 9, 3.004)).length); }
check('warm-up sets are never bests and never beaten', kinds(set(100, 1, 5, { type: 'W' })) === '' && newBests([...log, set(200, 1, 3, { type: 'W' }), set(95, 2, 5)], set(95, 2, 5))[0]?.kind === 'weight');
check('only earlier sets count (editing an old set does not re-badge it)', newBests([...log, set(95, 2, 5)], log[2]).length === 1 && newBests([...log, set(95, 2, 5)], log[2])[0].kind === 'weight');
const bw = [{ ex: 'pushup', reps: 15, at: T }, { ex: 'pushup', reps: 18, at: T + 864e5 }];
check('bodyweight: most reps', newBests(bw, bw[1])[0]?.label === 'Most reps');
check('1-rep max estimate only up to 12 reps', e1rm(100, 5) > 116 && e1rm(100, 5) < 117 && e1rm(50, 20) === 0);
const b = bestsFor([...log, set(95, 2, 5)], 'squat');
check('records for the history sheet', b.heaviest.kg === 95 && b.bestE1.kg === 95 && b.mostReps.reps === 5);
check('warm-ups for a 100 kg squat: 40×8, 60×5, 80×3', JSON.stringify(warmupSets(100, 'big-lower')) === '[{"kg":40,"reps":8},{"kg":60,"reps":5},{"kg":80,"reps":3}]');
check('warm-ups never below the empty bar or repeated', JSON.stringify(warmupSets(40, 'big-upper')) === '[{"kg":20,"reps":8},{"kg":22.5,"reps":5},{"kg":30,"reps":3}]', JSON.stringify(warmupSets(40, 'big-upper')));
check('no warm-ups for light or non-barbell lifts', !warmupSets(30, 'big-lower').length && !warmupSets(100, 'mid').length && !warmupSets(100, null).length);
{ // End-of-block recap (comparison doc 2026-12-06 fix #13)
  const D = 864e5, L = [{ ex: 'squat', kg: 80, reps: 5, at: D }, { ex: 'squat', kg: 90, reps: 5, at: 25 * D }, { ex: 'bench', kg: 60, reps: 8, at: 2 * D }, { ex: 'squat', kg: 40, reps: 8, at: 26 * D, type: 'W' }];
  const r = blockRecap(L, 0, 28 * D);
  check('block recap: start vs now for a lift trained at both ends', r.length === 1 && r[0].ex === 'squat' && r[0].from === 93.5 && r[0].to === 105, JSON.stringify(r));
  check('block recap: warm-ups and lifts done only once are left out', !r.some(x => x.ex === 'bench'));
}
if (fail) { console.log(`${fail} FAILED`); process.exit(1); }
console.log('bests: all pass');
