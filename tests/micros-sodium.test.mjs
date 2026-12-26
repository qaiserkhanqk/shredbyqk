// Label sodium of scanned packaged food in the card's sodium line (js/micros-main.js sodiumFloor, js/nutrition.js
// estimateProduct), five-star roadmap batch 4, second round, 25 Dec 2026. Switch microsPackagedSodium, off by default.
// Run: NODE_PATH=/Users/qaiserkhan/shredbyqk-device/node_modules TZ=Asia/Dubai node tests/micros-sodium.test.mjs
// The rules pinned here: a label with no salt figure is unknown, never 0; with the switch off nothing changes; the
// day stays a floor because cooking and table salt are still not in it.
import { readFileSync } from 'node:fs';
import * as MM from '../js/micros-main.js';
import * as N from '../js/nutrition.js';
import { fromOFF } from '../js/barcode.js';
import { LAUNCH_FLAGS, launchFlag, LAUNCH_KEY } from '../js/launch-flags.js';

let fails = 0, n = 0;
const check = (name, ok, detail = '') => { n++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok || detail === '' ? '' : '  — ' + JSON.stringify(detail)}`); if (!ok) fails++; };
const mem = (o = {}) => ({ getItem: k => o[k] ?? null, setItem: (k, v) => { o[k] = v; } });
const near = (a, b, tol = 0.5) => Math.abs(a - b) <= tol;
const ing = (id, grams) => ({ ref: { t: 'ing', id }, opts: { grams }, name: N.ING[id][0], kcal: N.ING[id][1] * grams / 100 });

check('the switch ships ON for everyone, and one phone can still turn it off', LAUNCH_FLAGS.microsPackagedSodium === true && launchFlag('microsPackagedSodium', mem()) === true && launchFlag('microsPackagedSodium', mem({ [LAUNCH_KEY]: '{"microsPackagedSodium":false}' })) === false); // 26 Dec 2026, deliberate: QK turned this on for clients
{ const ui = readFileSync(new URL('../js/micros-ui.js', import.meta.url), 'utf8');
  check('the card counts label sodium only when the switch is on', /const pack = \{ packaged: flag\('microsPackagedSodium'\) \};/.test(ui) && /MM\.sodiumFloorDays\(dayLists, pack\) : MM\.sodiumFloor\(entries, pack\)/.test(ui)); }

/* ---------- the label figure ---------- */
// A made-up product as Open Food Facts returns one: 1.5 g of salt per 100 g, 30 g serving.
const crisps = N.registerProduct(fromOFF('5000000000017', { status: 1, product: { product_name: 'Test crisps', brands: 'Test', nutriments: { 'energy-kcal_100g': 520, proteins_100g: 6, carbohydrates_100g: 52, fat_100g: 31, fiber_100g: 4, salt_100g: 1.5 }, serving_quantity: 30, serving_size: '30 g' } }));
const noSalt = N.registerProduct(fromOFF('5000000000024', { status: 1, product: { product_name: 'Test biscuits', nutriments: { 'energy-kcal_100g': 480, proteins_100g: 6, carbohydrates_100g: 66, fat_100g: 21 }, serving_quantity: 25, serving_size: '25 g' } }));
const zeroSalt = N.registerProduct(fromOFF('5000000000031', { status: 1, product: { product_name: 'Test juice', nutriments: { 'energy-kcal_100g': 45, proteins_100g: 0.5, carbohydrates_100g: 10, fat_100g: 0, salt_100g: 0 }, serving_quantity: 200, serving_size: '200 ml' } }));
check('salt on a label is sodium × 2.5 (EU Regulation 1169/2011, Annex I)', N.SALT_LABEL_FACTOR === 2.5);
check('one 30 g serving of 1.5 g salt per 100 g: 0.45 g salt = 180 mg sodium', near(N.estimate({ t: 'bc', id: crisps.code }, { servings: 1 }).sodiumMg, 180, 0.01), N.estimate({ t: 'bc', id: crisps.code }, { servings: 1 }).sodiumMg);
check('by weight: 100 g is 600 mg sodium', near(N.estimate({ t: 'bc', id: crisps.code }, { grams: 100 }).sodiumMg, 600, 0.01));
check('a label with no salt figure: no sodium field at all, never 0', !('sodiumMg' in N.estimate({ t: 'bc', id: noSalt.code }, { servings: 1 })));
check('a label that says 0 g of salt: 0 mg, a real figure', N.estimate({ t: 'bc', id: zeroSalt.code }, { servings: 1 }).sodiumMg === 0);
check('calories and macros of a product are unchanged by this', (e => e.kcal === 156 && near(e.protein, 1.8, 0.001) && near(e.fat, 9.3, 0.001))(N.estimate({ t: 'bc', id: crisps.code }, { servings: 1 })));
{ const src = readFileSync(new URL('../js/food.js', import.meta.url), 'utf8');
  check('the log entry keeps the label sodium when the label gives it', /\.\.\.\(Number\.isFinite\(e\.sodiumMg\) \? \{ sodiumMg: Math\.round\(e\.sodiumMg\) \} : \{\}\)/.test(src)); }

/* ---------- the sodium line ---------- */
const eCrisps = { ref: { t: 'bc', id: crisps.code }, opts: { servings: 1 }, name: crisps.name, kcal: 156, sodiumMg: 180 };
const eOld = { ref: { t: 'bc', id: crisps.code }, opts: { servings: 2 }, name: crisps.name, kcal: 312 }; // logged before 25 Dec: no figure on the entry
const eNoSalt = { ref: { t: 'bc', id: noSalt.code }, opts: { servings: 1 }, name: noSalt.name, kcal: 120 };
const eGone = { ref: { t: 'bc', id: 'not-saved' }, opts: {}, name: 'Unknown pack', kcal: 300 };
const bread = ing('bread', 100), fBread = MM.sodiumFloor([bread]);
{ const off = MM.sodiumFloor([bread, eCrisps]), def = MM.sodiumFloor([bread, eCrisps], {});
  check('switch off: a packaged food adds nothing and lowers the share, exactly as before', off.mg === fBread.mg && off.packMg === 0 && near(off.share, fBread.kcal / (fBread.kcal + 156), 0.001) && def.mg === off.mg && def.share === off.share, off); }
{ const on = MM.sodiumFloor([bread, eCrisps], { packaged: true });
  check('switch on: the label\'s 180 mg is added and that food counts as read', near(on.mg, fBread.mg + 180, 0.01) && on.packMg === 180 && near(on.share, 1, 0.001), on);
  const line = MM.sodiumLine(on);
  check('the line says how much came from labels, and that cooking salt is still not counted', line.state === 'floor' && /^at least [\d,]+ mg \(about [\d.]+ g of salt\): 180 mg from the labels of packaged food you logged, the rest from the foods themselves\. Salt added in cooking or at the table is not counted, so your real figure is higher\.$/.test(line.text), line.text); }
check('an older entry with no figure on it is worked out again from the saved product (2 servings = 360 mg)', near(MM.labelSodium(eOld), 360, 0.01) && near(MM.sodiumFloor([eOld], { packaged: true }).mg, 360, 0.01));
check('a label with no salt figure: unknown, nothing added, the share falls', (f => f.mg === 0 && f.packMg === 0 && f.share === 0)(MM.sodiumFloor([eNoSalt], { packaged: true })) && MM.labelSodium(eNoSalt) === null);
check('a product that is no longer saved: unknown, not 0', MM.labelSodium(eGone) === null && MM.sodiumLine(MM.sodiumFloor([eGone], { packaged: true })).state === 'gap');
check('only scanned products are read this way: a databank recipe or a restaurant item adds nothing', MM.labelSodium({ ref: { t: 'indb', id: 'ASC001' }, kcal: 100, sodiumMg: 500 }) === null && MM.labelSodium({ ref: { t: 'dish', id: 'roti' }, official: { kcal: 100 }, sodiumMg: 500 }) === null);
check('a nonsense figure on an entry is ignored', MM.labelSodium({ ...eGone, sodiumMg: -5 }) === null && MM.labelSodium({ ...eGone, sodiumMg: 'lots' }) === null);
{ const days = [[bread, eCrisps], [bread], []], avg = MM.sodiumFloorDays(days, { packaged: true }), off = MM.sodiumFloorDays(days);
  check('the 7-day average carries the label part too (180 mg over 2 days = 90)', near(avg.packMg, 90, 0.01) && near(avg.mg, fBread.mg + 90, 0.01) && off.packMg === 0 && near(off.mg, fBread.mg, 0.01), avg); }
check('with no packaged food the line is word for word what it was', MM.sodiumLine(MM.sodiumFloor([bread], { packaged: true })).text === MM.sodiumLine(fBread).text && /from the foods themselves \(about/.test(MM.sodiumLine(fBread).text));
check('the "Why?" line explains the label rule in plain words', /salt divided by 2\.5/.test(MM.WHY_SODIUM_PACK) && /adds nothing/.test(MM.WHY_SODIUM_PACK));

console.log(fails ? `\n${fails} FAILED (${n})` : `\nALL PASS (${n})`);
process.exit(fails ? 1 : 0);
