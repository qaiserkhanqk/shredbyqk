// The day log's four quick answers (js/cycle/likely.js). Synthetic dates only. 29 Dec 2026.
import assert from 'node:assert/strict';
import * as M from '../js/cycle/model.js';
import { likelyFour, PLAIN, LIKELY } from '../js/cycle/likely.js';
import { addDays } from '../js/cycle/dates.js';
let n = 0; const eq = (a, b, m) => { assert.deepEqual(a, b, m); n++; }; const ok = (v, m) => { assert.ok(v, m); n++; };
const T = '2026-12-29', ago = k => addDays(T, -k), ids = l => l.map(x => `${x.key}:${x.value}`), CATS = ['pain', 'energy', 'mood', 'sleep', 'bloating', 'headache'];
const woman = (starts, cats = CATS) => { const s = M.blankState('t'); M.giveConsent(s, '2026-01-01T00:00:00.000Z'); for (const c of cats) M.setCategory(s, c, true); for (const d of starts) { const p = M.logPeriodStart(s, d, { today: T }); if (addDays(d, 4) <= T) M.logPeriodEnd(s, p.id, addDays(d, 4), { today: T }); } return s; };
const log = (s, day, f) => M.logDay(s, day, f, { today: T });

eq(likelyFour(M.blankState('x'), T), [], 'no agreement: nothing');
// Too little history: the fixed order, marked as not hers.
{ const s = woman([]); eq(ids(likelyFour(s, T)), ['pain:mild', 'energy:usual', 'mood:okay', 'sleep:ok']); ok(likelyFour(s, T).every(x => !x.own)); eq(likelyFour(s, T)[0].label, 'Pain: Mild'); }
{ const s = woman([], ['headache', 'mood']); eq(ids(likelyFour(s, T)), ['mood:okay', 'headache:mild'], 'only what she switched on'); eq(likelyFour(woman([], []), T), [], 'nothing on: no row'); }
eq(ids(likelyFour(woman([ago(1)]), T))[0], 'flow:medium', 'flow only on period days');
for (const [k, v] of PLAIN) ok(M.CATEGORIES[k] && !M.CATEGORIES[k].group && M.CATEGORIES[k].options.some(([o]) => o === v), `${k}: a real answer, with no safety line of its own`);

// Her own: today is day 15 of the fourth cycle. Two of three past cycles at the same day, give or take 2.
const s = woman([ago(98), ago(70), ago(42), ago(14)]);
log(s, ago(98 - 14), { headache: 'moderate', bloating: 'severe' }); log(s, ago(70 - 15), { headache: 'moderate' }); log(s, ago(42 - 12), { headache: 'moderate', energy: 'low' }); log(s, ago(70 - 14), { energy: 'low' });
{ const l = likelyFour(s, T); eq(ids(l), ['headache:moderate', 'energy:low', 'pain:mild', 'mood:okay'], 'three cycles before two, then the fixed order'); eq(l.map(x => x.own), [true, true, false, false]); }
ok(!ids(likelyFour(s, T)).includes('bloating:severe'), 'an answer from one cycle only is not hers yet');
eq(ids(likelyFour(s, ago(14))).filter(x => x === 'headache:moderate'), [], 'far from that day: not used');
{ const x = structuredClone(s); M.setCategory(x, 'headache', false); ok(!ids(likelyFour(x, T)).some(i => i.startsWith('headache')), 'switched off: gone'); }
{ const x = structuredClone(s); for (const c of [98, 70, 42]) log(x, ago(c - 14), { pain: 'mild' }); for (const c of [98, 70]) log(x, ago(c - 13), { pain: 'severe' }); eq(ids(likelyFour(x, T)).filter(i => i.startsWith('pain')), ['pain:mild'], 'one answer per question, the most frequent'); }
{ const x = structuredClone(s); M.setSituation(x, 'pregnant', true); ok(likelyFour(x, T).every(i => !i.own), 'pregnant: a cycle day means nothing'); }
{ const x = structuredClone(s); x.pregnancies = [{ dueDate: null, endDate: ago(20), outcome: 'ended' }]; ok(likelyFour(x, T).every(i => !i.own), 'cycles from before a pregnancy are not used'); }
{ const x = woman([ago(98), ago(90), ago(14)]); log(x, ago(98 - 14), { pain: 'severe' }); log(x, ago(98 - 13), { pain: 'severe' }); ok(!ids(likelyFour(x, T)).includes('pain:severe'), 'two days of one cycle count once'); }
{ const b = JSON.stringify(s); likelyFour(s, T); eq(JSON.stringify(s), b, 'her data is never changed'); }
ok(likelyFour(s, T).length <= LIKELY.SHOW);
console.log(`cycle-likely: all pass (${n})`);
