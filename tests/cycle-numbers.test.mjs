// The three numbers at the top of Cycle (js/cycle/numbers.js). Made-up dates only. 1 Jan 2027.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as M from '../js/cycle/model.js';
import { threeNumbers } from '../js/cycle/numbers.js';
import { numbersHTML } from '../js/cycle/overview-ui.js';
import { doctorChecks } from '../js/cycle/doctorchecks.js';
import { addDays } from '../js/cycle/dates.js';
let n = 0; const eq = (a, b, m) => { assert.deepEqual(a, b, m); n++; }, ok = (v, m) => { assert.ok(v, m); n++; };
const T = '2026-12-22';
/** lengths: finished cycles, oldest first; the current one began `ago` days back. */
const woman = (lengths, { ago = 6, period = 5 } = {}) => {
  const s = M.blankState('t'); M.giveConsent(s, '2026-01-01T00:00:00.000Z');
  let d = addDays(T, -ago - lengths.reduce((a, b) => a + b, 0));
  for (const l of [...lengths, 0]) { const p = M.logPeriodStart(s, d, { today: T }); if (addDays(d, period - 1) <= T) M.logPeriodEnd(s, p.id, addDays(d, period - 1), { today: T }); d = addDays(d, l); }
  return s;
};
const by = (s, id) => threeNumbers(s, T).items.find(i => i.id === id);

{ const s = woman([28, 30, 27, 29]), r = threeNumbers(s, T);
  eq(r.items.map(i => i.id), ['period', 'cycle', 'variation']);
  eq(r.items.map(i => i.value), [5, 29, 3]); // the median 28.5 is shown, and judged, as 29
  eq(r.items.map(i => i.mark), ['in', 'in', 'in']); eq(by(s, 'cycle').range, [27, 30]); }
// The limits are the doctor checks' own, inclusive.
for (const [l, m] of [[24, 'in'], [23, 'out'], [38, 'in'], [39, 'out']]) eq(by(woman([l, l, l]), 'cycle').mark, m, `cycle ${l}`);
for (const [p, m] of [[8, 'in'], [9, 'out']]) eq(by(woman([28, 28], { ago: 12, period: p }), 'period').mark, m, `period ${p}`);
for (const [a, m] of [[[26, 30, 35], 'in'], [[26, 30, 36], 'out']]) eq(by(woman(a), 'variation').mark, m, `variation ${a}`);
// A doctor check about the same thing always wins: the mark never says "usual" above that card.
{ const s = woman([28, 28, 28, 40, 41].reverse()); ok(doctorChecks(s, T).checks.some(c => c.id === 'cycleLength')); eq([by(s, 'cycle').value, by(s, 'cycle').mark], [28, 'out']); }
// Too few: how many more, never a figure.
{ const s = woman([28]); eq(by(s, 'cycle'), { id: 'cycle', label: 'Cycle', value: null, range: null, mark: null, more: 1, of: 'cycle' }); eq(by(s, 'variation').more, 2); eq(by(s, 'period').value, 5); }
{ const s = woman([], { ago: 2 }); eq(threeNumbers(s, T).items.map(i => i.more), [1, 2, 3]); }
// Those limits are for a natural cycle only.
for (const k of ['pregnant', 'postpartum', 'hormonalContraception']) { const s = woman([28, 28, 28]); M.setSituation(s, k, true); eq(threeNumbers(s, T), null, k); eq(numbersHTML(s, T), ''); }
{ const s = woman([20, 50, 28]); M.setSituation(s, 'perimenopause', true); ok(threeNumbers(s, T).items.every(i => i.mark === null)); ok(!/usual/i.test(numbersHTML(s, T))); }
eq(threeNumbers(M.blankState('x'), T), null, 'nothing before she agrees');
{ const s = woman([28, 29, 30]), was = JSON.stringify(s); numbersHTML(s, T); eq(JSON.stringify(s), was); }
// On screen: a word beside the mark, never colour alone, and no cause.
{ const h = numbersHTML(woman([45, 24, 45]), T); ok(/Outside usual/.test(h) && /24 to 45/.test(h)); ok(!/because|caus|abnormal|diagnos|PCOS|thyroid/i.test(h)); }
ok(/1 more cycle/.test(numbersHTML(woman([28]), T)) && /2 more cycles/.test(numbersHTML(woman([28]), T)));
{ const ui = readFileSync(new URL('../js/cycle/ui.js', import.meta.url), 'utf8'), a = ui.indexOf('root.innerHTML = [banner()'), at = k => ui.indexOf(k, a); ok(at('numbersHTML(') > a && at('numbersHTML(') < at('todayHTML('), 'numbers lead the page'); }
console.log(`cycle-numbers: ${n} passed`);
