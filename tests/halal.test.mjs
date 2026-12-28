// Halal by default (23 Dec 2026, audit 03 finding 3): pork and alcohol items are tagged, the plan, ideas and search never
// offer them unless "Show non-halal foods" is on, and the WHOLE food data is scanned so a new one cannot slip in untagged.
import * as N from '../js/nutrition.js';
import { INDB } from '../js/foods-indb.js';
import { CHAINS, CHAIN_ITEMS } from '../js/food-chains.js';
import { allPlaces, searchPlaces } from '../js/menus.js';
import * as H from '../js/halal.js';
import { refAllowed, rulesOf, allowed, FOODS, makePlan } from '../js/dietplan.js';

let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : '  ' + detail}`); if (!ok) fails++; };

/* ---------- The words ---------- */
for (const n of ['Pork chop', 'Bacon and egg roll', 'Ham sandwich', 'Pepperoni pizza', 'Prosciutto melon', 'Salami sub', 'Chorizo taco', 'Red wine', 'Beer battered fish', 'Rum cake', 'Whisky sour', 'Baileys cheesecake', 'Vodka pasta', 'Pancetta carbonara'])
  check(`non-halal: ${n}`, !!H.nonHalal(n));
for (const n of ['Hamburger', 'Ham burger', 'Turkey bacon sandwich', 'Beef pepperoni pizza', 'Chicken chorizo', 'Ginger beer', 'Root beer', 'Virgin mojito', 'Non-alcoholic beer', 'Hammour fish', 'Chicken shawarma', 'Graham crackers', 'Glute-Ham Raise', 'Beef bacon burger', 'Champignon soup', 'Original chicken', 'Ginger chicken', 'Bagel'])
  check(`allowed: ${n}`, !H.nonHalal(n), String(H.nonHalal(n)));
check('pork and alcohol are told apart', H.nonHalal('Pork ribs') === 'pork' && H.nonHalal('White wine') === 'alcohol');
check('a tagged reference is non-halal whatever it is called', H.nonHalal('anything', { t: 'indb', id: 'ASC035' }) === 'pork');

/* ---------- The whole food data: every hard or suspect word is a reviewed decision ---------- */
const rows = [];
for (const d of N.DISHES) rows.push({ src: 'js/nutrition.js dish', name: d.name, ref: { t: 'dish', id: d.id } });
for (const [id, v] of Object.entries(N.ING)) rows.push({ src: 'js/nutrition.js ingredient', name: Array.isArray(v) ? v[0] : v.name, ref: { t: 'ing', id } });
for (const r of INDB) rows.push({ src: 'js/foods-indb.js', name: r[1], ref: { t: 'indb', id: r[0] } });
for (const c of CHAIN_ITEMS) rows.push({ src: 'js/food-chains.js', name: c.item, ref: null });
for (const c of CHAINS) rows.push({ src: 'js/food-chains.js chain', name: c.chain, ref: null });
const PLACES = allPlaces();
for (const p of PLACES) for (const it of p.items || []) rows.push({ src: `menu: ${p.name}`, name: it.name, ref: null });
check('the scan reads the whole food data', rows.length > 5000 && PLACES.length > 100, `${rows.length} rows, ${PLACES.length} places`);

const unreviewed = [], leaks = [];
let tagged = 0;
for (const r of rows) {
  if (!r.name) continue;
  const w = H.wordIn(r.name), verdict = H.nonHalal(r.name, r.ref);
  if (verdict) { tagged++; if (!H.reviewed(r.name, r.ref)) unreviewed.push(`${r.src}: "${r.name}" (${verdict}; add it to TAGGED, or to CLEARED if it is halal as sold)`); continue; }
  // A suspect word (sausage, tiramisu, mojito…) or a hard word explained by its own name ("turkey bacon"): somebody
  // must have looked at it. A name that explains itself (beef, chicken, turkey, virgin, ginger…) counts as reviewed.
  if (w && w.kind === 'suspect' && !H.reviewed(r.name, r.ref) && !H.selfExplained(r.name)) unreviewed.push(`${r.src}: "${r.name}" (has "${w.word}"; add it to CLEARED or TAGGED in js/halal.js)`);
}
check('every pork, alcohol or suspect item in the food data is a reviewed decision (js/halal.js TAGGED / CLEARED)', !unreviewed.length, `\n  ${unreviewed.slice(0, 40).join('\n  ')}${unreviewed.length > 40 ? `\n  …and ${unreviewed.length - 40} more` : ''}`);
check('the three known pork items are caught', tagged >= 3, String(tagged));

/* ---------- Nothing non-halal is offered ---------- */
const off = { food: {} }, on = { food: { showNonHalal: true } };
check('the switch is off by default', H.showNonHalal({}) === false && H.showNonHalal(off) === false && H.showNonHalal(on) === true);
const salami = { t: 'indb', id: 'ASC035' };
check('a suggestion never offers a tagged food, even with no other rule set', refAllowed(salami, rulesOf(off)) === false && refAllowed(salami, {}) === false);
check('…and offers it once the member switches non-halal foods on', refAllowed(salami, rulesOf(on)) === true);
check('ordinary foods are untouched', refAllowed({ t: 'dish', id: 'biryani' }, rulesOf(off)) === true);
for (const r of rows) if (r.ref && H.nonHalal(r.name, r.ref) && refAllowed(r.ref, rulesOf(off))) leaks.push(r.name);
check('no non-halal reference in the data passes refAllowed by default', !leaks.length, leaks.join(', '));
check('no plan food is non-halal', Object.values(FOODS).every(f => !H.nonHalal(f.name, f.ref)));
check('a plan food that was non-halal would be left out', allowed({ id: 'x', name: 'Bacon', ref: { t: 'ing', id: 'x' }, tags: [] }, {}) === false && allowed({ id: 'x', name: 'Bacon', ref: { t: 'ing', id: 'x' }, tags: [] }, { showNonHalal: true }) === true);
const plan = makePlan({}, N.targets({ weightKg: 80, heightCm: 178, age: 28, sex: 'male', dietGoal: 'lose', activity: 'mid' }));
check('a built plan has nothing non-halal in it', plan.meals.every(m => m.options.every(o => o.items.every(it => !H.nonHalal(it.name || FOODS[it.id]?.name, it.ref)))));

/* ---------- Search ---------- */
const hits = N.search('salami sandwich', 20);
check('the databank still finds the item (so the switch has something to show)', hits.some(h => h.ref.id === 'ASC035'));
check('search results are filtered when the switch is off', !H.keepHalal(off, hits, h => h.name, h => h.ref).some(h => h.ref.id === 'ASC035'));
check('…and shown when it is on', H.keepHalal(on, hits, h => h.name, h => h.ref).some(h => h.ref.id === 'ASC035'));
const menu = searchPlaces('pepperoni pizza', [{ id: 'own1', name: 'My pizza place', items: [{ name: 'Pork pepperoni pizza', dish: 'pizza_slice', opts: {} }] }], 12);
check('a member\'s own restaurant item with pork is filtered too', !H.keepHalal(off, menu, m => m.item.name, () => null).some(m => /pork/i.test(m.item.name)));
check('the setting text has no banned words', !/accurate|validated|diagnos|treat|cure|unlock|elevate/i.test(Object.values(H.SETTING).join(' ')));

console.log(fails ? `\n${fails} failed` : '\nhalal: all pass');
process.exit(fails ? 1 : 0);
