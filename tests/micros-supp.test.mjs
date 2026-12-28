// Supplements beside the food figures on the vitamins and minerals card (js/micros-supp.js), and the small fixes of
// 25 Dec 2026 in js/micros.js and js/micro-notes.js. Five-star roadmap batch 4: micronutrients.
// Run: NODE_PATH=/Users/qaiserkhan/shredbyqk-device/node_modules TZ=Asia/Dubai node tests/micros-supp.test.mjs
import { readFileSync } from 'node:fs';
import * as M from '../js/micros.js';
import * as MS from '../js/micros-supp.js';
import * as MN from '../js/micro-notes.js';
import * as SC from '../js/suppcheck.js';
import { LAUNCH_FLAGS, launchFlag, LAUNCH_KEY } from '../js/launch-flags.js';
import { ING, DISH, estimateDish } from '../js/nutrition.js';

let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok || !detail ? '' : '  — ' + JSON.stringify(detail)}`); if (!ok) fails++; };
const mem = (o = {}) => ({ getItem: k => o[k] ?? null, setItem: (k, v) => { o[k] = v; } });
const adult = { age: 30, sex: 'female', flags: [], confirmedNone: true };
const product = (name, amount, unit, perDay = 1) => ({ product: name, perDay, confirmed: true, ingredients: [{ name, amount, unit }] });
const totals = items => SC.assess(items, adult).totals;
const food = (key, amount, share = 1) => ({ kcal: 2000, n: { [key]: { amount, share, shown: share >= M.MIN_SHARE } } });

/* ---------- the switch ---------- */
check('the switch ships ON for everyone, and one phone can still turn it off', LAUNCH_FLAGS.microsSupplements === true && launchFlag('microsSupplements', mem()) === true && launchFlag('microsSupplements', mem({ [LAUNCH_KEY]: '{"microsSupplements":false}' })) === false); // 26 Dec 2026, deliberate: QK turned this on for clients
{ const src = readFileSync(new URL('../js/food.js', import.meta.url), 'utf8');
  check('the Food tab passes supplement totals only when the switch is on', /suppTotals: \(\) => \{ try \{ if \(!launchFlag\('microsSupplements'\)\) return null;/.test(src)); }

/* ---------- supplements per nutrient ---------- */
const t1 = totals([product('Calcium', 600, 'mg', 2), product('Vitamin D3', 1000, 'IU')]);
const s1 = MS.suppByNutrient(t1);
check('a 600 mg calcium tablet twice a day is 1,200 mg, named by product', s1.ca?.amount === 1200 && s1.ca.unit === 'mg' && s1.ca.sources.join() === 'Calcium', s1.ca);
check('vitamin D in IU arrives in the card\'s own unit (1,000 IU = 25 µg)', s1.vitD?.amount === 25 && s1.vitD.unit === 'µg', s1.vitD);
check('every mapped nutrient uses the same unit on both screens', Object.entries(MS.SUPP_KEY).every(([id, key]) => SC.TABLE.find(r => r.id === id)?.unit === M.NUTRIENTS.find(n => n.key === key)?.unit), Object.entries(MS.SUPP_KEY).filter(([id, key]) => SC.TABLE.find(r => r.id === id)?.unit !== M.NUTRIENTS.find(n => n.key === key)?.unit));
check('vitamin A is never mapped (the food figure includes carotene; the level is for retinol)', !('vita' in MS.SUPP_KEY) && !MS.suppByNutrient(totals([product('Vitamin A', 3000, 'µg')])).vitA);
check('a total in another unit is left out, never converted by guesswork', !MS.suppByNutrient([{ key: 'calcium', amount: 2, unit: 'g', sources: ['x'], gaps: 0 }]).ca);
check('nothing saved: nothing shown', Object.keys(MS.suppByNutrient([])).length === 0 && MS.suppLine('ca', {}) === '');
check('the line names the amount and the product, and says it is not in the food figure', /about 1,200 mg a day \(Calcium\)/.test(MS.suppLine('ca', s1)) && /not in the food figure/.test(MS.suppLine('ca', s1)), MS.suppLine('ca', s1));
{ const gap = MS.suppByNutrient([{ key: 'zinc', amount: 15, unit: 'mg', sources: ['Zinc', 'Multi'], gaps: 1 }]);
  check('an unclear amount in one product makes the line say "at least"', gap.zn.atLeast === true && /at least 15 mg/.test(MS.suppLine('zn', gap))); }

/* ---------- food and supplements together ---------- */
{ const over = MS.combinedOver(food('ca', 1500), s1, { age: 30, sex: 'female' });
  check('1,500 mg from food + 1,200 mg from a tablet passes 2,500 mg: one line', over.length === 1 && over[0].key === 'ca' && over[0].total === 2700 && over[0].ul === 2500, over);
  check('the line gives both figures, the level and its source, and points to a pharmacist or doctor', /about 1,500 mg of calcium/.test(over[0].text) && /add 1,200 mg/.test(over[0].text) && /about 2,700 mg together/.test(over[0].text) && /2,500 mg a day for food and supplements together \(NASEM 2011; EFSA 2012\)/.test(over[0].text) && /pharmacist or doctor/.test(over[0].text), over[0].text);
  check('either alone does not fire', MS.combinedOver(food('ca', 1500), {}, { age: 30 }).length === 0 && MS.combinedOver(food('ca', 600), s1, { age: 30 }).length === 0);
  check('from age 51 the calcium level is 2,000 mg', MS.combinedOver(food('ca', 900), s1, { age: 60, sex: 'female' })[0]?.ul === 2000);
  check('food the card cannot read (under 60%) is never added up', MS.combinedOver(food('ca', 1500, 0.5), s1, { age: 30 }).length === 0);
  check('a partly read day says "at least"', /at least 2,700 mg together/.test(MS.combinedOver(food('ca', 1500, 0.7), s1, { age: 30 })[0].text));
  check('food alone already over the level: left to the existing food line, not said twice', MS.combinedOver(food('ca', 2600), s1, { age: 30 }).length === 0 && MN.microNotes({ profile: { age: 30 } }, food('ca', 2600)).over.length === 1);
  check('under 18: no line (adult levels do not apply)', MS.combinedOver(food('ca', 1500), s1, { age: 16, sex: 'female' }).length === 0);
  check('pregnant or breastfeeding: no line (the doctor or midwife decides)', MS.combinedOver(food('ca', 1500), s1, { age: 30, sex: 'female', healthFlags: ['pregnant'] }).length === 0 && MS.combinedOver(food('ca', 1500), s1, { age: 30, sex: 'female', breastfeeding: true }).length === 0); }
{ const d = MS.suppByNutrient(totals([product('Vitamin D3', 3800, 'IU')])); // 95 µg
  check('vitamin D: 10 µg food + 95 µg supplement passes the 100 µg level (EFSA)', MS.combinedOver(food('vitD', 10), d, { age: 40 })[0]?.ul === 100 && /EFSA/.test(MS.combinedOver(food('vitD', 10), d, { age: 40 })[0].text)); }
{ const mg = MS.suppByNutrient(totals([product('Magnesium', 300, 'mg')])), fol = MS.suppByNutrient(totals([product('Folic acid', 800, 'µg')]));
  check('magnesium and folic acid: the level is for supplements alone, so no combined line', MS.totalUpper('mg', { age: 30 }) === null && MS.totalUpper('fol', { age: 30 }) === null && MS.combinedOver(food('mg', 400), mg, { age: 30 }).length === 0 && MS.combinedOver(food('fol', 600), fol, { age: 30 }).length === 0);
  check('they still show as "your supplements add"', /300 mg a day/.test(MS.suppLine('mg', mg)) && /800 µg a day/.test(MS.suppLine('fol', fol))); }
check('nutrients with no held level get no combined line (vitamin C, B12)', MS.totalUpper('vitC', { age: 30 }) === null && MS.totalUpper('b12', { age: 30 }) === null);
check('zinc uses the card\'s own stricter level (25 mg), the same on both lines', MS.totalUpper('zn', { age: 30 }).ul === 25 && MN.upperFor('zn', { age: 30 }) === 25);

/* ---------- wording ---------- */
{ const all = [MS.suppLine('ca', s1), ...MS.combinedOver(food('ca', 1500), s1, { age: 30 }).map(o => o.text)].join(' ');
  check('no banned word, no verdict, no promise', !/accurate|validated|diagnos|\btreat|\bcure|unlock|elevate|revolutionis|game-changer|deficien|too much|dangerous|you should take/i.test(all), all); }

/* ---------- 25 Dec fixes in js/micros.js and js/micro-notes.js ---------- */
check('upper levels are adult levels: none under 18, unchanged from 18 and with no age saved', MN.upperFor('zn', { age: 16 }) === null && MN.upperFor('zn', { age: 18 }) === 25 && MN.upperFor('zn', {}) === 25);
check('a 16-year-old with a high-zinc day gets no adult upper-level line', MN.microNotes({ profile: { age: 16 } }, food('zn', 31)).over.length === 0 && MN.microNotes({ profile: { age: 30 } }, food('zn', 31)).over.length === 1);
{ const r = M.rows({ n: { fe: { amount: 5, share: 0.72, shown: true }, ca: { amount: 0, share: 0.4, shown: false } } }, null);
  check('each row carries how much of the food had a figure for it', r.find(x => x.key === 'fe').sharePct === 72 && r.find(x => x.key === 'ca').sharePct === 40 && r.find(x => x.key === 'zn').sharePct === 0);
  check('"at least" is one named rule (under 90% read)', M.PARTIAL_UNDER === 0.9 && r.find(x => x.key === 'fe').partial === true); }
// The 7-day view names where each nutrient came from.
{ const now = new Date(2026, 11, 20, 20).getTime(), log = [];
  const dish = (id, at) => { const opts = { servings: 2, style: 'home' }, e = estimateDish(DISH[id], opts); return { ref: { t: 'dish', id }, opts, name: DISH[id].name, kcal: e.kcal, protein: e.protein, meal: 'Lunch', at }; };
  const ing = (id, grams, at) => ({ ref: { t: 'ing', id }, opts: { grams }, name: ING[id][0], kcal: ING[id][1] * grams / 100, protein: ING[id][2] * grams / 100, meal: 'Snack', at });
  const ids = Object.keys(DISH).filter(id => !DISH[id].fixed).slice(0, 3);
  for (let i = 0; i < 4; i++) { const at = now - i * 864e5; for (const id of ids) log.push(dish(id, at)); log.push(ing('milk', 500, at), ing('egg', 150, at), ing('atta', 150, at)); }
  const w = M.weekMicros(log, { now });
  check('7-day average: enough complete days in the fixture', w.enough === true && w.days >= 3, w.days);
  check('7-day average lists the top sources of each nutrient, per day', Array.isArray(w.top?.ca) && w.top.ca.length > 0 && w.top.ca.length <= 3 && w.top.ca[0].amount >= (w.top.ca[1]?.amount ?? 0) && typeof w.top.ca[0].name === 'string', w.top?.ca);
  check('the named sources never add up to more than the row itself', M.NUTRIENTS.every(nu => (w.top[nu.key] || []).reduce((a, x) => a + x.amount, 0) <= w.n[nu.key].amount + 1e-6)); }

console.log(fails ? `\n${fails} failed` : '\nmicros-supp: all pass');
process.exit(fails ? 1 : 0);
