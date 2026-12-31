// 14 Dec 2026 5/5 work (food): finding a food, the foods added with a named source, "not known" for vitamins and
// minerals, and household measures. Numbers and method: docs/research/food-logging-2026-12-14.md.
// Run: node tests/food-search-5of5.test.mjs
import * as N from '../js/nutrition.js';
import { rewrites, URDU_FOOD } from '../js/foodrank.js';
import { searchEval, queries, dbStats } from '../tools/food-eval.mjs';
let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? '  — ' + detail : ''}`); if (!ok) fails++; };
const names = (q, n = 5) => N.search(q, n).map(h => h.name);

// ---- The 300 held-out searches (written before the search was measured: 68% found before this work) ----
const E = searchEval(), pct = c => c.top5 / c.n;
check('the held-out list is 300 searches in 6 groups', queries().length === 300 && Object.keys(E.by).length === 6);
check('right food in the top 5 for at least 90% of the 300 (was 68%)', pct(E.all) >= 0.9, `${E.all.top5}/300`);
check('right food FIRST for at least 88% (was 67%)', E.all.top1 / E.all.n >= 0.88, `${E.all.top1}/300`);
check('Urdu script: at least 90% (was 63%)', pct(E.by.ur) >= 0.9, `${E.by.ur.top5}/40`);
check('misspellings: at least 90% (was 35%)', pct(E.by.typo) >= 0.9, `${E.by.typo.top5}/40`);
check('Roman Urdu and English: at least 93% each', pct(E.by.ru) >= 0.93 && pct(E.by.en) >= 0.93, `${E.by.ru.top5}/80, ${E.by.en.top5}/60`);
check('brand names: at least 70% (was 15%); the rest need a product database (barcode path)', pct(E.by.brand) >= 0.7, `${E.by.brand.top5}/40`);

// ---- The strict search is unchanged where it already worked ----
check('"apple" still puts the fruit first, with no loose results', names('apple')[0] === 'Apple (seb)' && N.search('apple', 30).every(h => !h.loose));
check('"chicken karahi": exact results only', N.search('chicken karahi', 10).every(h => !h.loose) && /chicken karahi/i.test(names('chicken karahi')[0]));
check('typing part of a word still works ("biry")', names('biry').some(n => /biryani/i.test(n)) && N.search('biry').every(h => !h.loose));
// ---- Looser readings ----
check('"biryanni" → biryani, marked as the closest match', /biryani/i.test(names('biryanni')[0]) && N.search('biryanni')[0].loose === 'spelling' && N.search('biryanni')[0].readAs === 'biryani');
check('"nan" shows naan above nankhatai', /^naan/i.test(names('nan')[0]) && names('nan', 10).some(n => /nankhatai/i.test(n)), names('nan', 3).join(' ; '));
check('Urdu script: آم → mango, آلو پراٹھا → aloo paratha, ابلا انڈا → boiled egg', /mango/i.test(names('آم')[0]) && /aloo paratha/i.test(names('آلو پراٹھا')[0]) && /boiled egg/i.test(names('ابلا انڈا')[0]));
check('"masoor ki daal": small words are dropped', names('masoor ki daal').some(n => /masoor/i.test(n)));
check('"starbucks latte" → latte (the place word is dropped, and the result says so)', /latte/i.test(names('starbucks latte')[0]) && N.search('starbucks latte')[0].loose === 'fewer words');
// 30 Dec 2026: the list now has a zero-sugar drink, so "coke zero" finds it. The rule stays: never the sugary cola.
for (const q of ['coke zero', 'diet coke', 'pepsi max']) { const r = N.search(q); check(`"${q}" finds the zero-sugar drink at 0 kcal, and never the sugary cola`, r[0]?.ref.id === 'diet_cola' && !r.some(x => x.ref.id === 'cola') && N.estimateDish(N.DISH.diet_cola, {}).kcal === 0, names(q).join(' ; ')); }
check('"chicken breast" opens with plain cooked chicken, not a tikka', N.search('chicken breast')[0]?.ref.id === 'chicken_breast_plain', names('chicken breast').join(' ; '));
check('a far-off word is not "corrected": milo is not malida, bueno is not bun', N.spellFix('milo') !== 'malida' && N.spellFix('bueno') !== 'bun' && N.spellFix('zzzzqq') === null);
check('spelling help: chiken → chicken, shawerma → shawarma, halim → haleem, pulaw → pulao', N.spellFix('chiken') === 'chicken' && N.spellFix('shawerma') === 'shawarma' && N.spellFix('halim') === 'haleem' && N.spellFix('pulaw') === 'pulao', [N.spellFix('chiken'), N.spellFix('shawerma'), N.spellFix('halim'), N.spellFix('pulaw')].join(','));
check('nonsense finds nothing', N.search('xqzvw').length === 0 && N.search('').length === 0);
check('rewrites never return the typed text itself', rewrites('roti').every(r => r.q !== 'roti') && Object.keys(URDU_FOOD).length > 100);

// ---- Foods added with a named source ----
const meta = Object.entries(N.ING_META);
check('10 foods added, each with a source that names the table and its record, and "needs dietitian check"', meta.filter(([, m]) => /Retrieved 14 Dec 2026/.test(m.src)).length === 10 && meta.every(([id, m]) => N.ING[id] && /USDA FoodData Central \((SR Legacy|Survey \(FNDDS\))\), FDC ID \d+/.test(m.src) && /Retrieved (14|30) Dec 2026/.test(m.src) && m.check === 'needs dietitian check'));
check('…and 11 more on 30 Dec 2026, held to the same rule', meta.filter(([, m]) => /Retrieved 30 Dec 2026/.test(m.src)).length === 11 && meta.length === 21);
{ // 30 Dec 2026: recipes whose frying oil was counted as eaten are never offered (one mutton chop was 2,323 kcal).
  const all = ['kela', 'gulab jamun', 'chops', 'kofta', 'pakora', 'poori', 'tomato', 'cutlet', 'vada', 'cake', 'pie', 'lasagne', 'chicken'].flatMap(q => N.search(q, 60)).filter(h => h.ref.t === 'indb');
  const worst = all.map(h => [h.name, Math.round(N.estimate(h.ref, { servings: 1 }).kcal)]).sort((a, b) => b[1] - a[1])[0];
  check('no recipe portion in search is over 1,000 kcal', all.length > 20 && worst[1] <= 1000, JSON.stringify(worst));
  check('one already in a log keeps its figures', N.estimate({ t: 'indb', id: 'ASC202' }, { grams: 100 }).kcal > 600);
  const top = q => N.search(q, 3)[0]?.name || '';
  check('plain foods lead: kiwi, coconut water, brown bread, popcorn', top('kiwi') === 'Kiwi' && top('coconut water') === 'Coconut water' && top('brown bread') === 'Brown bread (slice)' && top('popcorn') === 'Popcorn', ['kiwi', 'coconut water', 'brown bread', 'popcorn'].map(top).join());
}
check('their calories agree with their protein, carbs and fat (4/4/9, fibre at 2) within 15%', meta.every(([id]) => { const [, k, p, c, f, fib] = N.ING[id]; const a = 4 * p + 4 * (c - fib) + 2 * fib + 9 * f; return Math.abs(a - k) / k < 0.15; }), meta.map(([id]) => { const [, k, p, c, f, fib] = N.ING[id]; return `${id} ${Math.round((4 * p + 4 * (c - fib) + 2 * fib + 9 * f) / k * 100)}%`; }).join(', '));
check('they can be found and logged', ['watermelon', 'dark chocolate', 'olive oil', 'kitkat', 'kit kat', 'snickers', 'twix', 'mars bar', 'bounty', 'oreo', 'dairy milk'].every(q => N.search(q, 3).some(h => h.ref.t === 'ing' && N.ING_META[h.ref.id])));
check('sourceOf: new foods say where the figures come from; older ones return null (their sources are in the file header)', /FDC ID 167765/.test(N.sourceOf({ t: 'ing', id: 'watermelon' }).src) && N.sourceOf({ t: 'ing', id: 'rice' }) === null);

// ---- Vitamins and minerals: "not known" is never 0 ----
{ const dark = N.microsFor({ t: 'ing', id: 'darkChocolate' }, 50), rice = N.microsFor({ t: 'ing', id: 'rice' }, 100), dish = N.microsFor({ t: 'dish', id: 'chicken_karahi' }, 240);
  check('a figure the table does not give is listed as not known (dark chocolate: vitamin C, vitamin D, folate)', dark.unknown.join(',') === 'vitamin C,vitamin D,folate' && /Not known: vitamin C, vitamin D, folate\./.test(dark.text) && !dark.known.some(k => ['vitamin C', 'vitamin D', 'folate'].includes(k[0])));
  check('…and the known ones scale with the amount (50 g: magnesium 114 mg)', dark.known.find(k => k[0] === 'magnesium')[1] === 114 && /^In 50 g:/.test(dark.text));
  check('a real zero from the table is shown as 0, not hidden (watermelon vitamin D 0)', N.microsFor({ t: 'ing', id: 'watermelon' }, 100).known.find(k => k[0] === 'vitamin D')[1] === 0);
  check('a food with no table says "not known", and never shows a number', rice.known.length === 0 && dish.known.length === 0 && /not known for this food yet/.test(rice.text) && /not counted as zero/.test(rice.text) && !/\d/.test(rice.text));
  check('iron is stored but not put on screen (product rule: the app never advises on iron)', N.MICRO['ing:darkChocolate'].fe === 11.9 && !/iron/i.test(dark.text));
  // 26 Dec 2026: 129 new dishes and 62 new ingredients (2,258 before); none has a vitamin table yet.
  const d = dbStats(); check('coverage is reported as it is: 21 of 2,490 foods have vitamins and minerals', d.micronutrients.itemsWithAny === 21 && d.total === 2490 && d.micronutrients.share < 0.01, JSON.stringify(d.micronutrients)); }

// ---- Household measures ----
check('oil and ghee: teaspoon 4.5 g, chammach (tablespoon) 13.5 g', ['oil', 'ghee', 'oliveOil'].every(id => N.ingUnits(id).map(u => u.g).join() === '4.5,13.5') && /chammach/.test(N.ingUnits('oil')[1].label));
check('milk and dahi: chammach, katori, cup, glass', N.ingUnits('milk').map(u => `${u.id}${u.g}`).join() === 'tbsp15,katori150,cup240,glass250' && N.ingUnits('dahi').length === 4);
check('nuts and dates: a mutthi (handful) of 30 g; foods with no fair measure get none (grams only)', N.ingUnits('nuts')[0].g === 30 && N.ingUnits('rice').length === 0 && N.ingUnits('chicken').length === 0);

{ // 30 Dec 2026: what a plain word means on its own (js/foodtext.js wholeFood), used to lead the typed list.
  const { wholeFood, looksLikeMeal } = await import('../js/foodtext.js');
  const want = { daal: 'daal_masoor', coke: 'cola', 'white rice': 'plain_rice', kheer: 'kheer', 'seekh kebab': 'seekh_kebab', 'fish and chips': 'fish_and_chips' };
  for (const [q, id] of Object.entries(want)) check(`"${q}" means one food`, wholeFood(q) === id, String(wholeFood(q)));
  { const { search } = await import('../js/nutrition.js'); // 31 Dec 2026: these four found the wrong food
    for (const [q, name] of [['chicken thigh', /^Chicken thigh/], ['150 g chicken thigh', /^Chicken thigh/], ['protein bar', /^Protein bar/], ['baked potato', /^Baked potato/], ['tuna', /^Tuna/]]) check(`"${q}" finds it first`, name.test(search(q)[0]?.name || ''), search(q)[0]?.name); }
  check('two foods, an amount, a brand item or a half-known food are not "one food"', ['daal chawal', '2 roti', 'chicken wotsit', 'protein bar', 'roti and water', ''].every(q => wholeFood(q) === null), ['daal chawal', '2 roti', 'chicken wotsit', 'protein bar', 'roti and water'].map(wholeFood).join());
  check('"hot dog" is a food, not "hot, two g"', !looksLikeMeal('hot dog') && looksLikeMeal('daal half bowl') && looksLikeMeal('chicken biryani 1 plate') && looksLikeMeal('daal do plates'));
}
console.log(fails ? `\n${fails} FAILED` : '\nfood-search-5of5: all pass');
process.exit(fails ? 1 : 0);
