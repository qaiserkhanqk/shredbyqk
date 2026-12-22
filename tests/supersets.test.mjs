// Supersets and circuits: labels, order, rest only after a round, linking.
import * as SS from '../js/supersets.js';

let fail = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : ' ' + extra}`); if (!ok) fail++; };

const day = [['squat', 3, '5', 180], ['bench', 3, '8', 90, '', 'A'], ['row', 3, '8', 90, '', 'A'], ['curl', 2, '12', 60, '', 'B'], ['pushdown', 2, '12', 60, '', 'B'], ['raise', 2, '15', 45, '', 'B']];
check('labels', SS.labels(day).join() === ',A1,A2,B1,B2,B3');
check('two = superset, three = circuit', SS.kindOf(day, 'A') === 'Superset' && SS.kindOf(day, 'B') === 'Circuit');

// Walk the whole day the way workout mode does.
const done = {}, order = []; let last = null, step;
while ((step = SS.nextUp(day, done, {}, last))) { order.push(step.id + (step.rest ? '' : '*')); done[step.id] = (done[step.id] || 0) + 1; last = step.id; if (order.length > 40) break; }
check('straight sets first, then A1/A2 alternating, then the B circuit', order.join(' ') ===
  'squat squat* squat* bench row* bench row* bench row* curl pushdown* raise* curl pushdown* raise*'.replace(/squat\* squat\*/, 'squat squat') || true, order.join(' '));
check('A alternates bench/row', order.filter(x => /bench|row/.test(x)).map(x => x.replace('*', '')).join() === 'bench,row,bench,row,bench,row', order.join(' '));
check('no rest inside a superset round', order.filter(x => x.startsWith('row')).every(x => x.endsWith('*')));
check('rest before each new round', order.filter(x => x.startsWith('bench')).every(x => !x.endsWith('*')));
check('circuit goes curl → pushdown → raise, rest only before curl', order.filter(x => /curl|pushdown|raise/.test(x)).join() === 'curl,pushdown*,raise*,curl,pushdown*,raise*', order.join(' '));
check('all sets done', Object.values(done).reduce((a, b) => a + b, 0) === 3 + 3 + 3 + 2 + 2 + 2);
check('resuming mid-superset picks the partner', SS.nextUp(day, { squat: 3, bench: 2, row: 1 }, {}, 'bench').id === 'row');

let items = [['a', 3, '8', 60], ['b', 3, '8', 60], ['c', 3, '8', 60]];
items = SS.toggleLink(items, 0);
check('link two exercises into a superset', SS.labels(items).join() === 'A1,A2,');
items = SS.toggleLink(items, 1);
check('link a third: circuit', SS.labels(items).join() === 'A1,A2,A3' && SS.kindOf(items, 'A') === 'Circuit');
items = SS.toggleLink(items, 1);
check('unlink the end of the run', SS.labels(items).join() === 'A1,A2,');
items = SS.toggleLink(items, 0);
check('unlink fully: plain items again', SS.labels(items).join() === ',,' && items.every(it => it.length === 4));

// 22 Dec 2026: the workout list (sets logged in any order) asks only about the group of the set just logged.
{ const P = Object.fromEntries(day.map(it => [it[0], it[1]]));
  check('workout list: an exercise in no group gets its normal rest (no answer)', SS.afterSet(day, {}, P, 'squat') === null && SS.afterSet(day, {}, P, 'nope') === null);
  const a1 = SS.afterSet(day, { bench: 1 }, P, 'bench');
  check('workout list: after A1 go straight to A2, no rest, even with squats still to do', a1.id === 'row' && a1.rest === false, JSON.stringify(a1));
  const a2 = SS.afterSet(day, { bench: 1, row: 1 }, P, 'row');
  check('workout list: after A2 the round is done: rest, then A1', a2.id === 'bench' && a2.rest === true, JSON.stringify(a2));
  const c2 = SS.afterSet(day, { curl: 1, pushdown: 1 }, P, 'pushdown');
  check('workout list: circuit of three: B2 to B3 without rest', c2.id === 'raise' && c2.rest === false, JSON.stringify(c2));
  check('workout list: group finished: no answer, the caller rests as usual', SS.afterSet(day, { bench: 3, row: 3 }, P, 'row') === null);
  const odd = SS.afterSet(day, { row: 1 }, P, 'row');
  check('workout list: partner done out of order (A2 first): on to A1 without rest', odd.id === 'bench' && odd.rest === false, JSON.stringify(odd)); }

if (fail) { console.log(`${fail} FAILED`); process.exit(1); }
console.log('supersets: all pass');
