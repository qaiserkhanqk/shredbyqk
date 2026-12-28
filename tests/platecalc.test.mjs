// Plate calculator (js/platecalc.js): plates per side for the lifter's bar and plates, nearest loadable weight.
// Run: node tests/platecalc.test.mjs
import * as P from '../js/platecalc.js';
import { plates as oldPlates } from '../js/progression.js';
let pass = 0, fail = 0; const ok = (n, c, got) => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${c || got === undefined ? '' : `  — ${JSON.stringify(got)}`}`); };
const side = (t, o) => P.plan(t, o)?.side.join('+');
ok('100 kg on a 20 kg bar: 25 + 15 a side', side(100) === '25+15' && P.plan(100).exact && P.plan(100).text === '20 kg bar + 25 + 15 each side', P.plan(100));
ok('60 kg: one 20 a side', side(60) === '20');
ok('the empty bar', P.plan(20).exact && P.plan(20).side.length === 0 && P.plan(20).text === 'Just the 20 kg bar');
ok('140 kg: 25 × 2 + 10 a side, written with ×', side(140) === '25+25+10' && P.plan(140).text === '20 kg bar + 25 × 2 + 10 each side', P.plan(140).text);
ok('62.5 kg uses the 1.25 plates', side(62.5) === '20+1.25');
ok('lighter than the bar says so, loads nothing', P.plan(15).under && !P.plan(15).exact && P.plan(15).side.length === 0 && /Lighter than the 20 kg bar/.test(P.plan(15).text));
ok('no weight: no answer', P.plan(0) === null && P.plan(NaN) === null && P.plan(-20) === null);
// The bar.
ok('15 kg bar: 55 kg is 20 a side', side(55, { bar: 15 }) === '20' && P.plan(55, { bar: 15 }).text === '15 kg bar + 20 each side');
ok('10 kg bar: 30 kg is 10 a side', side(30, { bar: 10 }) === '10');
ok('bars on offer: 20, 15, 10 kg and 45, 35, 15 lb', P.BARS.kg.map(b => b.w).join() === '20,15,10' && P.BARS.lb.map(b => b.w).join() === '45,35,15');
// Nearest loadable weight.
{ const r = P.plan(61); ok('61 kg cannot be loaded: nearest below 60, above 62.5, the nearer one shown', !r.exact && r.below.total === 60 && r.above.total === 62.5 && r.total === 60 && /^Nearest: 60 kg/.test(r.text), r); }
{ const r = P.plan(62); ok('62 kg: 62.5 is nearer', r.total === 62.5 && r.side.join('+') === '20+1.25', r); }
{ const r = P.plan(61.25); ok('a tie goes to the lighter weight', r.below.total === 60 && r.above.total === 62.5 && r.total === 60, r); }
{ const r = P.plan(100.5); ok('100.5 kg without micro plates is not exact', !r.exact && r.below.total === 100 && r.above.total === 102.5, r); }
ok('with 0.5 kg plates 101 kg loads exactly', P.plan(101, { plates: P.allPlates('kg') }).exact && side(101, { plates: P.allPlates('kg') }) === '25+15+0.5');
// Only the plates the gym has.
ok('only 20s and 15s: 80 kg is 15 × 2 a side (a greedy pick of 20 would fail)', side(80, { plates: [20, 15] }) === '15+15' && P.plan(80, { plates: [20, 15] }).exact);
ok('only 20s and 15s: 90 kg is 20 + 15', side(90, { plates: [20, 15] }) === '20+15');
ok('fewest plates: 70 kg is 25 a side, not 20 + 5', side(70) === '25');
ok('fewest plates, heavier first on a tie: 50 kg is 15 a side', side(50) === '15');
{ const r = P.plan(75, { plates: [20] }); ok('only 20s: 75 kg gives 60 below and 100 above', !r.exact && r.below.total === 60 && r.above.total === 100 && r.total === 60, r); }
// Every answer adds up, and exact answers agree with the plan line already in the app (js/progression.js plates).
{ let bad = [], differ = [];
  for (let kg = 20; kg <= 300; kg += 1.25) { const r = P.plan(kg, { plates: P.allPlates('kg') }); const sum = r.bar + 2 * r.side.reduce((a, b) => a + b, 0);
    if (Math.abs(sum - r.total) > 1e-9 || (r.exact && Math.abs(r.total - kg) > 1e-9)) bad.push(kg);
    const o = oldPlates(kg, 'kg'); if (!!o !== r.exact) differ.push(kg); else if (o && Math.abs(o.side.reduce((a, b) => a + b, 0) - r.side.reduce((a, b) => a + b, 0)) > 1e-9) differ.push(kg); }
  ok('20 to 300 kg in 1.25 kg steps: bar + 2 × side always equals the weight shown', !bad.length, bad.slice(0, 5));
  ok('…and loads exactly whenever the app\'s plan line does, with the same weight per side', !differ.length, differ.slice(0, 5)); }
{ let bad = []; for (let kg = 20; kg <= 250; kg += 0.5) { const r = P.plan(kg); if (!r.exact && !(r.below.total <= kg && (!r.above || r.above.total >= kg))) bad.push(kg); if (!r.exact && Math.abs(r.total - kg) > 1.25 + 1e-9) bad.push(kg); }
  ok('a weight that cannot be loaded is always bracketed, and the nearest is within 1.25 kg', !bad.length, bad.slice(0, 5)); }
// Pounds.
ok('135 lb: one 45 a side', side(135, { unit: 'lb' }) === '45' && P.plan(135, { unit: 'lb' }).text === '45 lb bar + 45 each side');
ok('225 lb: two 45s a side', side(225, { unit: 'lb' }) === '45+45');
ok('185 lb: 45 + 25', side(185, { unit: 'lb' }) === '45+25');
// Settings.
{ const d = P.settings(null, 'kg'); ok('defaults: 20 kg bar, plates 25 to 1.25, no 0.5', d.bar === 20 && d.plates.join() === '25,20,15,10,5,2.5,1.25' && !d.custom, d); }
ok('micro plates (Settings) add the 0.5 kg plate', P.settings({}, 'kg', { micro: true }).plates.includes(0.5) && P.settings({}, 'lb', { micro: true }).plates.includes(1.25));
{ const P1 = P.saveSettings({}, 'kg', { bar: 15, plates: [20, 10, 5, 2.5] }), s = P.settings(P1, 'kg'); ok('a saved bar and plate set come back', s.bar === 15 && s.plates.join() === '20,10,5,2.5' && s.custom && P1.plateCalc.kg.bar === 15, P1); }
{ const s = P.settings({ plateCalc: { kg: { bar: 500, plates: [7, 'x', 20] } } }, 'kg'); ok('a broken saved choice is made safe: silly bar ignored, unknown plates dropped', s.bar === 20 && s.plates.join() === '20', s); }
{ const s = P.settings({ plateCalc: { kg: { bar: 12.5, plates: [] } } }, 'kg'); ok('any bar from 5 to 30 kg may be typed in; no plates ticked means the default set', s.bar === 12.5 && s.plates.length === 7); }
{ const P1 = P.saveSettings({ plateCalc: { kg: { bar: 15 } } }, 'kg', { bar: 20, plates: [...P.PLATES.kg] }); ok('going back to the defaults stores nothing', !P1.plateCalc, P1); }
ok('kg and lb choices are kept apart', (() => { const x = P.saveSettings({}, 'kg', { bar: 15 }); return P.settings(x, 'lb').bar === 45 && P.settings(x, 'kg').bar === 15; })());
// Which lifts get a plate line.
ok('only straight-barbell lifts: an EZ bar or trap bar has no standard weight', P.usesBar({ equipment: 'Barbell' }) && !P.usesBar({ equipment: 'EZ bar' }) && !P.usesBar({ equipment: 'Trap bar' }) && !P.usesBar({ equipment: 'Dumbbells' }) && !P.usesBar(null));
ok('side text groups repeats', P.sideText([25, 25, 25, 5]) === '25 × 3 + 5' && P.sideText([]) === '');
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
