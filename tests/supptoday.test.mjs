// Supplements on the day (QK, 1 Jan 2027; js/supptoday.js): a powder counts as food once, and a label fills only what it prints.
import * as S from '../js/supptoday.js'; import * as N from '../js/nutrition.js'; import { registerProduct } from '../js/nutrition.js';
import fs from 'node:fs';
let n = 0, bad = 0; const ok = (m, c, x) => { n++; if (!c) { bad++; console.log('FAIL', m, JSON.stringify(x)); } };
const e = (m, k) => { const f = S.foodOf(m); return N.estimate(f.ref, f.one(k)); };
ok('two scoops of whey: 240 kcal, 48 g protein', Math.round(e({ name: 'Whey protein' }, 2).kcal) === 240 && Math.round(e({ name: 'Whey protein' }, 2).protein) === 48);
for (const x of ['Creatine', 'Magnesium', 'Vitamin D3', 'Fish oil']) ok(x + ' is a tick, not food', S.foodOf({ name: x }) === null);
registerProduct({ code: 'lx', kind: 'label', name: 'My whey', per100: { kcal: 400, protein: 75, carbs: 8, fat: 6, fibre: 0 }, servingG: 32, servingLabel: '32 g' });
ok('a saved label uses its own numbers', Math.round(e({ name: 'My whey', food: { code: 'lx' } }, 2).protein) === 48 && Math.round(e({ name: 'My whey', food: { code: 'lx' } }, 1).kcal) === 128);
ok('scoops stay between 1 and 4', S.scoops(0) === 1 && S.scoops(9) === 4 && S.scoops(undefined) === 1);
ok('its slot is not a meal of the plan', !N.MEALS?.includes?.(S.MEAL));
ok('a shake already logged is seen', S.shakeLogged([{ ref: { id: 'protein_shake' }, name: 'Protein shake' }]) && S.shakeLogged([{ ref: { id: 'whey' }, name: 'x' }]) && !S.shakeLogged([{ ref: { id: 'whey' }, supp: 'a', name: 'Whey' }]) && !S.shakeLogged([{ ref: { id: 'roti' }, name: 'Roti' }]));
ok('search finds whey, and by another name', S.find('whey')[0] === 'Whey protein' && S.find('fish').includes('Fish oil') && !S.find('zzz').length);
const w = S.readLabel(['ON Gold Standard 100% Whey', 'Serving size: 1 scoop (30.4 g)', 'Calories 120', 'Total Fat 1.5 g', 'Total Carbohydrate 3g', 'Protein 24 g']);
ok('a whey label', w.name === 'Whey protein' && w.servingG === 30.4 && w.kcal === 120 && w.protein === 24 && w.carbs === 3 && w.fat === 1.5 && w.per === 'serving', w);
const p = S.readLabel(['Nutrition per 100 g', 'Whey isolate', 'Energy 1580 kJ / 373 kcal', 'Protein 80 g', 'Fat 5,5 g']);
ok('per 100 g is said, kJ is never read as calories', p.per === '100g' && p.kcal === 373 && p.fat === 5.5 && p.servingG === null, p);
const k = S.readLabel(['Whey', 'Energy 1580 kJ', 'Protein 24 g']); ok('only kJ on the pack: calories stay empty', k.kcal === null, k);
ok('a tablet label gives its amount', S.readLabel(['NOW', 'Magnesium Citrate', 'Serving Size 2 Tablets', 'Magnesium 400 mg 95%']).dose === '400 mg');
ok('one amount on its own line', S.readLabel(['Vitamin D3', '1,000 IU', '100 softgels']).dose === '1,000 IU');
ok('two different amounts: left for the member', S.readLabel(['Vitamin D3', '1,000 IU', 'or 2,000 IU', '100 softgels']).dose === '');
ok('something else gives no amounts', (r => !r.dose && r.kcal === null && r.protein === null)(S.readLabel(['TOTAL 30.00', 'Thank you'])));
// The card is moved out of #planNow by js/foodviews.js, so it needs its own handler: without one every button on it is dead.
ok('the supplements card handles its own taps', /\$\('#suppToday'\)\.onclick = e =>/.test(fs.readFileSync(new URL('../js/food.js', import.meta.url), 'utf8')));
console.log(bad ? `supptoday: ${bad} of ${n} FAILED` : `supptoday: all ${n} pass`); process.exit(bad ? 1 : 0);
