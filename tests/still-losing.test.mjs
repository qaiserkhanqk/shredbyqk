// Underweight, held at maintenance, still losing → a doctor prompt (js/nutrition.js stillLosing). Found by the 150,000-person
// simulation on 12 Dec 2026 (a 136 cm woman went from 51 to 30 kg while the app correctly held her cut). Run: node tests/still-losing.test.mjs
import * as N from '../js/nutrition.js';
import { weightTrend } from '../js/weekly.js';
let pass = 0, fail = 0;
const ok = (n, c, d = '') => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${!c ? '  — ' + JSON.stringify(d) : ''}`); };
const NOW = Date.parse('2026-12-12T08:00:00Z'), D = 864e5;
const ws = (start, perWeek, days = 28) => Array.from({ length: days / 2 + 1 }, (_, k) => ({ at: NOW - (days - 2 * k) * D, kg: start + perWeek * (2 * k) / 7 }));
const under = { sex: 'female', age: 30, heightCm: 136, weightKg: 33, goal: 'lose' };
ok('underweight and losing 0.3 kg a week: prompt', N.stillLosing(under, weightTrend(ws(34.2, -0.3), NOW, 28), NOW));
ok('underweight but steady: no prompt', !N.stillLosing(under, weightTrend(ws(33, 0), NOW, 28), NOW));
ok('underweight, losing, but only one week of weigh-ins: no prompt yet', !N.stillLosing(under, weightTrend(ws(33.3, -0.3, 8), NOW, 28), NOW));
ok('healthy weight and losing on a cut: no prompt (that is the plan)', !N.stillLosing({ ...under, weightKg: 60, heightCm: 165 }, weightTrend(ws(61, -0.5), NOW, 28), NOW));
ok('no trend at all: no prompt', !N.stillLosing(under, null, NOW));
ok('wording: points to a doctor, no diagnosis or blame', /doctor/.test(N.STILL_LOSING) && !/(disorder|anorex|diagnos|fail|bad)/i.test(N.STILL_LOSING));
console.log(fail ? `still-losing: ${fail} of ${pass + fail} FAILED` : `still-losing: all ${pass} pass`);
process.exit(fail ? 1 : 0);
