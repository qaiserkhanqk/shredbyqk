// Food search order: the food the person typed comes first, then foods that start with it, then foods that contain it
// as a word, then anything else. Plain whole foods before drinks, menu items and mixed dishes within a tier; the
// person's own foods move up only within their tier. QK, 2026-12-03: "apple" and "banana" showed sodas and shakes
// at the top. Run: node tests/foodrank.test.mjs
import * as N from '../js/nutrition.js';
import { searchPlaces } from '../js/menus.js';
import { matchTier, rankHits, usesFrom } from '../js/foodrank.js';
let fails = 0;
const check = (name, ok, got) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${got !== undefined ? `  — ${JSON.stringify(got)}` : ''}`); if (!ok) fails++; };

// The list the Nutrition search box shows: foods, place menus and barcode products, ranked together (js/food.js).
function results(q, { city = 'Dubai', log = [], products = [] } = {}) {
  const foods = N.search(q, 20).map(e => ({ name: e.name, kind: e.ref.t, key: `${e.ref.t}:${e.ref.id}`, alias: e.alias }));
  const menu = searchPlaces(q, [], 8, city).map(({ place, item }) => ({ name: item.name, kind: 'menu', key: `menu:${place.name} · ${item.name}`, also: `${place.name} ${place.city || ''}` }));
  const prods = products.map(p => ({ name: p.name, kind: 'bc', key: `bc:${p.code}` }));
  return rankHits(q, [...prods, ...menu, ...foods], usesFrom(log));
}
const first = (q, o) => results(q, o)[0];

// 1. Tiers.
check('exact name', matchTier('apple', 'Apple').tier === 1);
check('exact once the Urdu name in brackets is set aside', matchTier('apple', 'Apple (seb)').tier === 1);
check('"plain"/"boiled" and ", raw" don\'t stop an exact match', matchTier('rice', 'Plain boiled rice').tier === 1 && matchTier('egg', 'Egg, whole').tier === 1);
check('either side of "Roti / chapati" is exact', matchTier('roti', 'Roti / chapati').tier === 1 && matchTier('chapati', 'Roti / chapati').tier === 1);
check('starts with the query', matchTier('banana', 'Banana shake').tier === 2 && matchTier('milk', 'Milkshake').tier === 2);
check('whole first word beats a bare prefix', matchTier('milk', 'Milk cake').sub < matchTier('milk', 'Milkshake').sub);
check('whole word later in the name', matchTier('apple', 'Green apple iced tea').tier === 3);
check('substring only', matchTier('apple', 'Pineapple cake').tier === 4);
check('the Urdu name in brackets is a side name, not the name', matchTier('kela', 'Banana (kela)').tier === 2);
check('nothing in the name', matchTier('apple', 'Chicken chutney roll').tier === 0);

// 2. The plain food comes first, everywhere QK searches.
const want = {
  apple: /^Apple( \(seb\))?$/, banana: /^Banana( \(kela\))?$/, egg: /^(Boiled egg|Egg, whole)$/, rice: /^Plain boiled rice$/,
  chicken: /^Chicken(, meat only| breast)/, roti: /^Roti \/ chapati$/, milk: /^(Milk \(glass\)|Milk, whole)$/, dates: /^Dates \(khajoor\)$/,
  kela: /^Banana \(kela\)$/, seb: /^Apple \(seb\)$/,
};
for (const [q, re] of Object.entries(want)) for (const city of ['Dubai', '']) {
  const top = results(q, { city }).slice(0, 5).map(h => h.name);
  check(`"${q}"${city ? ' in ' + city : ''} → the plain food first`, re.test(top[0] || ''), top);
}
check('"apple": no drink in the top 3', !results('apple').slice(0, 3).some(h => /tea|juice|shake|smoothie|soda/i.test(h.name)), results('apple').slice(0, 3).map(h => h.name));
check('"banana": no shake or smoothie in the top 3', !results('banana').slice(0, 3).some(h => /shake|smoothie|juice/i.test(h.name)), results('banana').slice(0, 3).map(h => h.name));
check('"milk": milk before milkshake', results('milk').findIndex(h => /^Milk \(glass\)$/.test(h.name)) < results('milk').findIndex(h => /^Milkshake$/.test(h.name)));
check('a drink search still finds the drink first ("banana shake")', /shake/i.test(first('banana shake').name), first('banana shake').name);
check('a place search still lists the place ("kfc zinger")', results('kfc zinger').some(h => h.kind === 'menu' && /Zinger/.test(h.name)));

// 3. Your own foods: up within the tier, never over a better match.
const now = Date.now(), D = 864e5, ate = (key, n, daysAgo = 1) => Array.from({ length: n }, (_, i) => ({ at: now - (daysAgo + i) * D, ref: { t: key.split(':')[0], id: key.split(':')[1] } }));
const bananaBread = results('banana').find(h => /^Banana bread/.test(h.name));
const withBread = results('banana', { log: ate(bananaBread.key, 10) });
check('banana bread eaten 10 times this month still sits under plain banana', /^Banana \(kela\)$/.test(withBread[0].name), withBread.slice(0, 3).map(h => h.name));
check('…but rises above the other "banana …" foods', withBread.findIndex(h => h === withBread.find(x => /^Banana bread/.test(x.name))) < withBread.findIndex(h => /^Banana chutney|^Banana milkshake|^Banana cake|^Banana souffle|^Banana raita/.test(h.name)));
const tier1 = results('egg').filter(h => h.tier === 1).map(h => h.key);
check('"egg" has two plain eggs to choose between', tier1.length >= 2, tier1);
const mine = tier1[tier1.length - 1];
check('the one you eat comes first among equals', results('egg', { log: ate(mine, 3) })[0].key === mine, mine);
check('a food eaten months ago gives no lift', results('egg', { log: ate(mine, 3, 120) })[0].key === tier1[0]);
const zinger = results('kfc zinger').find(h => h.kind === 'menu' && /Zinger/.test(h.name)); // a place's menu item (chain dishes are found too now)
check('menu items you log count too (by place and item)', usesFrom([{ at: now, name: zinger.key.slice(5), ref: { t: 'dish', id: 'x' } }])[zinger.key] > 0);

// 4. Order is stable for equal scores (the engine's own order: desi models first).
const dup = rankHits('x', [{ name: 'X', kind: 'dish', key: 'a' }, { name: 'X', kind: 'dish', key: 'b' }]);
check('ties keep their order', dup.map(h => h.key).join() === 'a,b');
// 26 Dec 2026: the ranking's own numbers never leave it, and the list passed in is not changed.
const own = [{ name: 'Apple', kind: 'ing', key: 'a', rank: 2, i: 7 }], ranked = rankHits('apple', own)[0];
check('a result carries its tier, not the ranking numbers', ranked.tier === 1 && !('rank' in ranked) && !('i' in ranked) && own[0].rank === 2 && !('tier' in own[0]));

console.log(fails ? `\n${fails} failing` : '\nall food-rank checks pass');
process.exit(fails ? 1 : 0);
