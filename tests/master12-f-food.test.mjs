/**
 * Master brief 23 Dec 2026, section 12 case F (Food): independent regression checks.
 * Run from the repository root:
 *   NODE_PATH=/Users/qaiserkhan/shredbyqk-device/node_modules TZ=Asia/Dubai   node tests/master12-f-food.test.mjs
 *   NODE_PATH=/Users/qaiserkhan/shredbyqk-device/node_modules TZ=Asia/Karachi node tests/master12-f-food.test.mjs
 *
 * Every check imports the real production module from js/ (no copies of logic). Synthetic meals only. One line per
 * check: PASS|GAP  <id>  <title>; a gap prints what was observed; exit 1 on any gap.
 *
 * The rule under test for weights: an explicit weight ("40g chicken biryani") must either be saved as exactly that
 * weight, or come back in `unknown` so the person is asked before anything is saved. Rounding it to another weight,
 * or dropping it without a word, is a gap. Nutrition values are never asserted against invented numbers here: the
 * checks compare the module with itself (grams in, grams out; one figure against another).
 *
 * The provenance checks at the end are static: they read the repository's own files and quote file and line.
 * They cannot settle a licence question; that needs a person.
 *
 * A failing check here is left failing on purpose. Do not bend a fixture to make it pass.
 */
import indbSwitch from '../tools/lib/indb-switch.cjs';
import { readFileSync, existsSync } from 'node:fs';
import { parseMeal, collapseRepeats } from '../js/foodtext.js';
import * as N from '../js/nutrition.js';
import { sharedCount, stripShared, splitShared, isShared, copyOf, usualMeals, dayKey } from '../js/foodquick.js';
import { fromOFF } from '../js/barcode.js';
import { scaleGrams, applyShare } from '../js/portion.js';
import { classifyDay, STATUS } from '../js/fooddays.js';

let gaps = 0, count = 0;
function check(id, title, pass, observed) {
  count++; if (!pass) gaps++;
  console.log((pass ? 'PASS ' : 'GAP  ') + id + '  ' + title);
  if (!pass) console.log('   ' + JSON.stringify(observed));
}
console.log('Master 12 F · food · ' + Intl.DateTimeFormat().resolvedOptions().timeZone);

const read = text => { const r = parseMeal(text); return { items: r.items.map(i => ({ id: i.ref.id, opts: i.opts, said: i.said })), unknown: r.unknown }; };
// Grams the app would save for a parsed item, by the production estimator (js/nutrition.js estimate → grams).
const gramsOf = it => { const d = N.DISH[it.id]; return it.opts.grams ?? Math.round((it.opts.servings ?? 1) * d.cooked * 100) / 100; };
const kcalOf = it => N.estimate({ t: 'dish', id: it.id }, { style: 'home', ...it.opts }).kcal;
const asked = (r, re) => r.unknown.some(u => re.test(u));

// ---------------------------------------------------------------- F01–F06: "1 roti aur 40g chicken biryani", then 45 g and 300 g
const weights = {};
for (const [id, g] of [['F01', 40], ['F02', 45], ['F03', 300]]) {
  const r = read(`1 roti aur ${g}g chicken biryani`);
  const roti = r.items.find(i => i.id === 'roti'), bir = r.items.find(i => /biryani/.test(i.id));
  const saved = bir ? gramsOf(bir) : null, clar = asked(r, /biryani/);
  weights[g] = { savedGrams: saved, askedToClarify: clar, servings: bir?.opts.servings ?? null };
  check(id, `"1 roti aur ${g}g chicken biryani": 1 roti kept, and the ${g} g stays ${g} g or a clarification is required`,
    roti?.opts.servings === 1 && ((saved === g && !clar) || (!bir && clar)), { roti: roti?.opts, biryani: bir || null, savedGrams: saved, unknown: r.unknown, onePlateGrams: N.DISH.chicken_biryani.cooked });
}
{
  const r = read('1 roti aur 40g chicken biryani');
  check('F04', '40 g is never dropped without a word (it is saved, or it is in "unknown")', r.items.some(i => /biryani/.test(i.id)) || asked(r, /biryani/), r);
  // The estimator itself keeps an explicit weight exact when it is given one (the route the fix should use).
  const e40 = N.estimate({ t: 'dish', id: 'chicken_biryani' }, { style: 'home', grams: 40 }), e300 = N.estimate({ t: 'dish', id: 'chicken_biryani' }, { style: 'home', grams: 300 });
  check('F05', 'estimator: grams in, grams out; 300 g is 7.5 times 40 g (the weight route exists in js/nutrition.js)', e40.grams === 40 && e300.grams === 300 && Math.abs(e300.kcal / e40.kcal - 7.5) < 1e-6, { g40: e40.grams, g300: e300.grams, ratio: e300.kcal / e40.kcal });
  // Negative control: a weight that sits exactly on a serving (one 350 g plate) is read exactly today.
  const whole = read(`${N.DISH.chicken_biryani.cooked}g chicken biryani`), w = whole.items[0];
  check('F06', 'control: a weight equal to one whole serving is saved as exactly that weight', !!w && gramsOf(w) === N.DISH.chicken_biryani.cooked && !whole.unknown.length, whole);
}

// ---------------------------------------------------------------- F07–F10: two cups of chai, one and three teaspoons of sugar
{
  const one = read('2 cups chai with 1 teaspoon sugar'), three = read('2 cups chai with 3 teaspoons sugar'), plain = read('2 cups chai');
  const kc = r => Math.round(r.items.reduce((a, i) => a + kcalOf(i), 0));
  const cups = r => r.items.find(i => i.id === 'chai')?.opts.servings;
  check('F07', 'two cups of chai are two cups in both sentences', cups(one) === 2 && cups(three) === 2, { one: one.items, three: three.items });
  const sugarAsked = r => asked(r, /sugar|cheeni|teaspoon|tsp/);
  const differs = kc(one) !== kc(three);
  check('F08', 'one versus three teaspoons of sugar: the totals differ, or both sentences ask about the sugar before saving', differs || (sugarAsked(one) && sugarAsked(three)),
    { kcalOneTsp: kc(one), kcalThreeTsp: kc(three), kcalNoSugarSaid: kc(plain), unknownOne: one.unknown, unknownThree: three.unknown });
  check('F09', 'the two sentences are treated the same way (not one silent and one "didn\'t catch")', JSON.stringify(one.unknown.map(u => u.replace(/s$/, ''))) === JSON.stringify(three.unknown.map(u => u.replace(/s$/, ''))), { unknownOne: one.unknown, unknownThree: three.unknown });
  // Per cup or in total: is there any question, field or flag that settles it?
  const src = ['foodtext.js', 'food.js', 'voicetier.js', 'foodvoicematch.js', 'chatui.js'].map(f => readFileSync(new URL('../js/' + f, import.meta.url), 'utf8')).join('\n');
  const perCup = /per cup|each cup|in each|har cup|in total|altogether/i.test(src) && /sugar|cheeni/i.test(src.match(/.{0,200}(?:per cup|each cup|in each|har cup).{0,200}/is)?.[0] || '');
  check('F10', 'static: a "per cup or in total?" clarification for sugar exists in the food-reading code', perCup, { searched: ['js/foodtext.js', 'js/food.js', 'js/voicetier.js', 'js/foodvoicematch.js', 'js/chatui.js'], found: perCup, note: 'js/foodtext.js line 41 lists sugar/cheeni as a SIDE word (dropped as "already in the dish")' });
  // Control: "no sugar" is honoured (the existing route), so sugar words are not simply ignored everywhere.
  const none = read('2 cups chai without sugar');
  check('F11', 'control: "2 cups chai without sugar" is read as the no-sugar chai and is lower than plain chai', none.items.length === 1 && none.items[0].opts.servings === 2 && none.items[0].id !== 'chai' && kc(none) < kc(plain), { none: none.items, kcalNone: kc(none), kcalPlain: kc(plain) });
}

// ---------------------------------------------------------------- F12–F13: Urdu script
{
  const ur = read('۲ روٹی اور آدھی کٹوری دال'), ro = read('2 roti aur aadhi katori daal');
  const roti = ur.items.find(i => i.id === 'roti'), daal = ur.items.find(i => /daal|dal/.test(i.id));
  check('F12', '"۲ روٹی اور آدھی کٹوری دال": two rotis and half a katori of daal, nothing left unread', roti?.opts.servings === 2 && daal?.opts.servings === 0.5 && ur.items.length === 2 && !ur.unknown.length, ur);
  check('F13', 'the Urdu-script sentence and its Roman Urdu twin give the same foods and amounts', JSON.stringify(ur.items.map(i => [i.id, i.opts.servings])) === JSON.stringify(ro.items.map(i => [i.id, i.opts.servings])), { urdu: ur.items, roman: ro.items });
}

// ---------------------------------------------------------------- F14–F17: a family curry split
{
  const text = 'hum 4 the, chicken karahi aur 2 roti';
  const n = sharedCount(text), r = parseMeal(stripShared(text)), split = splitShared(r.items, n);
  const karahi = split.find(i => /karahi/.test(i.ref.id)), roti = split.find(i => i.ref.id === 'roti');
  check('F14', '"hum 4 the, chicken karahi aur 2 roti": four people; "hum 4 the" is not read as a food', n === 4 && r.items.length === 2 && !r.unknown.length, { people: n, items: r.items.map(i => [i.ref.id, i.opts.servings]), unknown: r.unknown });
  check('F15', 'the pot is divided by four and says so; the rotis stay as said', karahi?.opts.servings === 0.25 && karahi.opts.sharedBy === 4 && karahi.opts.wholeServings === 1 && roti?.opts.servings === 2 && !roti.opts.sharedBy, { karahi: karahi?.opts, roti: roti?.opts });
  const again = splitShared(split, 1);
  check('F16', 'control: a meal for one is not divided; counted foods (roti) are never shared', splitShared(r.items, 1) === r.items && !isShared({ t: 'dish', id: 'roti' }) && isShared(karahi.ref) && again === split, { shared: isShared(karahi.ref) });
  const k1 = N.estimate(karahi.ref, { style: 'home', servings: 1 }).kcal, kq = N.estimate(karahi.ref, { style: 'home', ...karahi.opts }).kcal;
  check('F17', 'a quarter share is a quarter of the pot\'s calories', Math.abs(kq / k1 - 0.25) < 1e-6, { whole: k1, share: kq });
}

// ---------------------------------------------------------------- F18–F20: a barcode with incomplete nutrition
{
  const p = fromOFF('0000000000017', { status: 1, product: { product_name: 'Synthetic bar', nutriments: { 'energy-kcal_100g': 280 }, serving_quantity: 40, serving_quantity_unit: 'g' } });
  check('F18', 'barcode with calories only: protein, carbs, fat and fibre are unknown (null), never 0, and listed as missing', !!p && p.per100.kcal === 280 && ['protein', 'carbs', 'fat', 'fibre'].every(k => p.per100[k] === null) && JSON.stringify(p.missing) === JSON.stringify(['protein', 'carbs', 'fat', 'fibre']), p);
  N.registerProduct(p);
  const e = N.estimate({ t: 'bc', id: p.code }, { servings: 1 });
  check('F19', 'one 40 g serving: 112 kcal from the label; the missing nutrients stay unknown in the entry', e.grams === 40 && Math.abs(e.kcal - 112) < 1e-9 && e.protein === null && e.fat === null && e.unknown?.length === 4, e);
  const none = fromOFF('0000000000024', { status: 1, product: { product_name: 'No energy', nutriments: { proteins_100g: 10 } } });
  const full = fromOFF('0000000000031', { status: 1, product: { product_name: 'Full', nutriments: { 'energy-kcal_100g': 100, proteins_100g: 5, carbohydrates_100g: 10, fat_100g: 2, fiber_100g: 1 } } });
  check('F20', 'no calories on the label: no product is made up; control: a full label has nothing missing', none === null && !!full && full.missing === undefined, { none, fullMissing: full?.missing });
  // A day holding that entry: totals add the known parts and never turn into NaN.
  const at = new Date(2026, 11, 23, 13).getTime();
  const log = [{ at, meal: 'Lunch', ref: { t: 'bc', id: p.code }, kcal: e.kcal, protein: e.protein, carbs: e.carbs, fat: e.fat }, { at, meal: 'Lunch', ref: { t: 'dish', id: 'roti' }, kcal: 100, protein: 3, carbs: 20, fat: 1 }];
  const t = N.dayTotals(log, at);
  check('F21', 'daily totals with an incomplete barcode entry: calories add up, protein adds the known part, nothing is NaN', Math.abs(t.kcal - 212) < 1e-9 && t.protein === 3 && Object.values({ k: t.kcal, p: t.protein, c: t.carbs, f: t.fat }).every(Number.isFinite), { kcal: t.kcal, protein: t.protein, carbs: t.carbs, fat: t.fat });
}

// ---------------------------------------------------------------- F22–F27: repeat log, unit conversion, daily totals, duplicates
{
  const noon = new Date(2026, 11, 23, 13).getTime(), DAYMS = 864e5;
  const entry = (at, id, servings, kcal, meal = 'Lunch', extra = {}) => ({ id: 'e' + at + id, at, meal, ref: { t: 'dish', id }, opts: { servings }, name: N.DISH[id].name, kcal, protein: 5, carbs: 10, fat: 2, ...extra });
  const log = [entry(noon - DAYMS, 'roti', 2, 240), entry(noon - DAYMS + 1, 'daal_masoor', 0.5, 90), entry(noon - DAYMS + 2, 'chai', 1, 80, 'Snack'), entry(noon - 2 * DAYMS, 'roti', 2, 240), entry(noon - 2 * DAYMS + 1, 'daal_masoor', 0.5, 90)];
  const copy = copyOf(log, 1, 'Lunch', noon);
  check('F22', 'repeat log: "same as yesterday\'s lunch" copies that meal only, with the same amounts', copy.length === 2 && copy[0].ref.id === 'roti' && copy[0].opts.servings === 2 && copy[1].opts.servings === 0.5 && copy.every(c => c.meal === 'Lunch'), copy);
  copy[0].opts.servings = 9;
  check('F23', 'repeat log: the copy is a new record; changing it does not change yesterday', log[0].opts.servings === 2, log[0].opts);
  const usual = usualMeals(log, 'Lunch', noon);
  const loggedToday = usualMeals([...log, entry(noon - 120000, 'roti', 2, 240), entry(noon - 60000, 'daal_masoor', 0.5, 90)], 'Lunch', noon); // logged a minute or two ago, today
  check('F24', 'duplicate prevention: a usual meal is offered once, and not again once it is logged today', usual.filter(u => u.key === 'dish:daal_masoor+dish:roti').length === 1 && !loggedToday.some(u => u.key === 'dish:daal_masoor+dish:roti'), { usual: usual.map(u => u.key), afterLogging: loggedToday.map(u => u.key) });
  // The recogniser writing one thing twice is one food; a number each time is two.
  const twice = parseMeal('french toast khaya french toast'), counted = parseMeal('do roti, ek roti');
  check('F25', 'duplicate prevention: words heard twice are one food; "do roti, ek roti" stays two entries (three rotis)', twice.items.length === 1 && collapseRepeats('pai pai, pai') === 'pai' && counted.items.length === 2 && counted.items.reduce((a, i) => a + i.opts.servings, 0) === 3, { twice: twice.items.map(i => [i.ref.id, i.opts.servings]), counted: counted.items.map(i => [i.ref.id, i.opts.servings]), collapse: collapseRepeats('pai pai, pai') });
  // Daily totals: only that local day, and a second copy of the same entry would count twice (so the log must not hold one).
  const t = N.dayTotals(log, noon - DAYMS), today = N.dayTotals(log, noon);
  check('F26', 'daily totals: yesterday is 240 + 90 + 80 = 410 kcal; today (nothing logged) is 0 and classed as "none", not a low day', t.kcal === 410 && t.items.length === 3 && today.kcal === 0 && classifyDay(today.items).status === STATUS.NONE && dayKey(noon - DAYMS) !== dayKey(noon), { yesterday: t.kcal, today: today.kcal, status: classifyDay(today.items) });
  // Unit conversion.
  const kg = read('1 kg chicken biryani'), g1000 = read('1000 g chicken biryani'), ml = read('500 ml lassi'), l = read('0.5 litre lassi');
  const same = (a, b) => JSON.stringify(a.items.map(i => [i.id, i.opts])) === JSON.stringify(b.items.map(i => [i.id, i.opts])) && JSON.stringify(a.unknown.length) === JSON.stringify(b.unknown.length);
  check('F27', 'unit conversion: 1 kg reads the same as 1000 g, and 0.5 litre the same as 500 ml', same(kg, g1000) && same(ml, l) && (kg.items.length || kg.unknown.length) > 0 && (ml.items.length || ml.unknown.length) > 0, { kg, g1000, ml, l });
  check('F28', 'unit conversion: typed grams follow the amount (150 g at 1 serving is 75 g at a half); a share halves a serving', scaleGrams(150, 1, 0.5) === 75 && scaleGrams(40, 1, 1) === 40 && JSON.stringify(applyShare({ servings: 1, grams: 300 }, '0.5')) === JSON.stringify({ servings: 0.5, grams: 150 }), { half: scaleGrams(150, 1, 0.5), share: applyShare({ servings: 1, grams: 300 }, '0.5') });
}

// ---------------------------------------------------------------- F29–F32: rights and provenance of bundled food data (static)
{
  const file = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8').split('\n');
  const find = (p, re) => { const L = file(p), i = L.findIndex(l => re.test(l)); return i < 0 ? null : { file: p, line: i + 1, text: L[i].trim().slice(0, 300) }; };
  const head = file('js/foods-indb.js').slice(0, 4).map((t, i) => ({ line: i + 1, text: t.slice(0, 200) }));
  const names = find('js/foods-indb.js', /Indian Nutrient Databank/) && find('js/foods-indb.js', /PMC11277795/);
  check('F29', 'INDB recipes: the bundled file names its source (paper and repository) in its header', !!names, head);
  const noLicence = find('docs/NUTRITION.md', /no licence file/i), permission = find('docs/NUTRITION.md', /^\*\*Licence:\*\*/);
  const headerLicence = head.some(h => /licen[cs]e|CC[ -]BY|CC0|permission/i.test(h.text));
  const rootLicence = ['LICENSE', 'LICENSE.md', 'LICENCE', 'LICENCE.md', 'NOTICE', 'NOTICE.md', 'THIRD-PARTY-NOTICES.md'].filter(f => existsSync(new URL('../' + f, import.meta.url)));
  // 26 Dec 2026 (launch audit E05): the same launch check as tools/indb-launch-check.cjs. It passes only when an approval is
  // recorded in docs/NUTRITION.md or the build leaves the recipes out (tools/indb.json); a stray licence word no longer does.
  const launch = indbSwitch.launchCheck();
  check('F30', 'INDB recipes: the repository carries a licence or written permission that allows redistribution', launch.ok,
    { statementFound: noLicence, alsoSays: permission, headerHasLicence: headerLicence, rootLicenceFiles: rootLicence, distributedBy: find('sw.js', /foods-indb\.js/) });
  const off = find('js/barcode.js', /ODbL/), usda = find('docs/NUTRITION.md', /Public domain \(CC0\)/);
  check('F31', 'other bundled or fetched food data names its licence: Open Food Facts (ODbL) and USDA (CC0)', !!off && !!usda, { openFoodFacts: off, usda });
  const chains = find('js/food-chains.js', /basis/), places = find('js/places-chains2.js', /official/);
  check('F32', 'restaurant-chain items say whose table each figure came from (basis and source fields)', !!chains && !!places, { chains, places });
}

console.log('observed weights (grams saved for "1 roti aur N g chicken biryani"): ' + JSON.stringify(weights));
console.log(`master12-f-food: ${count - gaps} PASS, ${gaps} GAP of ${count}`);
if (gaps) process.exit(1);
