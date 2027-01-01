// An easy cardio or walking day never collects lifting (31 Dec 2026). Found by a 3-month run in the app: the get-stronger
// plan's "Easy cardio" went from 1 exercise and 36 minutes to 8 exercises and 86 minutes, because the weak-point
// exercises went to the day with the fewest sets, and 30 minutes of cycling is one set.
import assert from 'node:assert/strict';
import { addWeak } from '../js/personal.js';
import { nextBlock } from '../js/refresh.js';
import { adapt } from '../js/frequency.js';
import { PROGRAMS } from '../js/programs.js';
import { LIB } from '../js/library.js';
let n = 0; const ok = (name, f) => { f(); n++; console.log('ok  ' + name); };
const programById = id => PROGRAMS.find(p => p.id === id);
const week = adapt(programById('gainsEngine'), 5, LIB), easy = p => p.filter(d => d.kind === 'aerobic');
const weak = [{ id: 'gobletSquat', muscle: 'Quads' }, { id: 'lyingLegCurl', muscle: 'Hamstrings' }];
ok('the plan under test has one easy day of one exercise', () => { assert.equal(easy(week.plan).length, 1); assert.equal(easy(week.plan)[0].items.length, 1); });
ok('weak-point exercises go to lifting days, never the easy day', () => {
  const out = addWeak(week.plan, weak); assert.deepEqual(easy(out), easy(week.plan));
  assert.equal(out.flatMap(d => d.items).length, week.plan.flatMap(d => d.items).length + 2);
});
ok('they still go to the lifting day with the fewest sets', () => {
  const plan = [{ name: 'A', items: [['squat', 5, '5', 180]] }, { name: 'B', items: [['press', 3, '5', 180]] }];
  assert.equal(addWeak(plan, weak.slice(0, 1))[1].items.length, 2);
});
ok('a plan with only easy days gets nothing added', () => { const p = [{ name: 'Walk', kind: 'walk', items: [['bikeEasy', 1, '30 min', 0]] }]; assert.deepEqual(addWeak(p, weak), p); });
ok('a plan that already has lifting on its easy day loses it when the next month starts', () => {
  const bad = week.plan.map(d => (d.kind === 'aerobic' ? { ...d, items: [...d.items, ['gobletSquat', 3, '8-12', 75, 'Weak point: quads']] } : d));
  const nb = nextBlock(week, { block: 2, plan: bad }, { lib: LIB }); assert.deepEqual(easy(nb.plan)[0].items.map(i => i[0]), easy(week.plan)[0].items.map(i => i[0]));
});
ok('extras on a lifting day are kept by the next month', () => {
  const nb = nextBlock(week, { block: 2, plan: addWeak(week.plan, weak) }, { lib: LIB });
  assert.equal(nb.plan.flatMap(d => d.items).length, week.plan.flatMap(d => d.items).length + 2);
});
console.log(`${n} passed`);
