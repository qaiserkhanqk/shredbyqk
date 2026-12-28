// 13 Dec 2026 review (food.md F1–F4): allergies, diets and negation across every food surface.
// Run: TZ=Asia/Dubai node tests/review-food-exclusions.test.mjs
import * as N from '../js/nutrition.js';
import * as D from '../js/dietplan.js';
import { allergiesIn, prefsFromText, refusedFoods, kindsRefused, dietIn, saysDislike } from '../js/dietvoice.js';
import { proteinNudge, extrasFor, usualMeals, PROTEIN_IDEAS } from '../js/foodquick.js';
import { parseMeal } from '../js/foodtext.js';
import { voiceFoodText } from '../js/voicefood.js';
import { consensus } from '../js/foodphoto.js';
import { fromOFF, productTags } from '../js/barcode.js';
let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? '  — ' + detail : ''}`); if (!ok) fails++; };
const T = N.targets({ sex: 'female', weightKg: 70, heightCm: 160, age: 33, dietGoal: 'lose', activity: 'mid' });
const planFor = (said, extra = {}) => {
  const a = prefsFromText(said).answers;
  const answers = { ...D.localise({ ...a, where: 'ae', budget: 'normal' }), refuse: D.refuseFrom(refusedFoods(said).map(r => r.key)), noTags: kindsRefused(said), ...extra };
  return { a, plan: D.makePlan(answers, T) };
};
const ids = p => [...new Set(p.meals.flatMap(m => m.options.flatMap(o => o.items.map(i => i.id))))];
const tagged = (p, tags) => ids(p).filter(id => D.FOODS[id].tags.some(t => tags.includes(t)));

// ---- F1: the five sentences ----
{ const { a, plan } = planFor('I am allergic to peanuts');
  check('"I am allergic to peanuts" records a peanut exclusion', a.avoid.includes('peanut'), a.avoid.join());
  check('…and no peanut butter or peanut food anywhere in the plan', !ids(plan).some(id => id === 'peanutButter' || D.FOODS[id].tags.includes('peanut')), ids(plan).join()); }
{ const { a, plan } = planFor('I am vegan');
  check('"I am vegan" → vegan diet', a.diet === 'vegan', a.diet);
  check('…the plan has no meat, fish, egg, dairy or honey', !tagged(plan, ['meat', 'chicken', 'fish', 'redmeat', 'shellfish', 'egg', 'dairy', 'honey']).length, tagged(plan, ['meat', 'chicken', 'fish', 'redmeat', 'egg', 'dairy', 'honey']).join()); }
check('"I am not allergic to dairy" adds nothing', !allergiesIn('I am not allergic to dairy').length && !prefsFromText('I am not allergic to dairy').answers.avoid.length);
check('"میں دودھ پیتا ہوں" (I drink milk) adds nothing', !allergiesIn('میں دودھ پیتا ہوں').length);
check('"mujhe doodh se allergy nahi hai" adds nothing', !allergiesIn('mujhe doodh se allergy nahi hai').length);
check('"I am allergic to nuts" still keeps nuts and peanut butter out', allergiesIn('I am allergic to nuts').includes('nuts') && !ids(planFor('I am allergic to nuts').plan).some(id => ['nuts', 'peanutButter'].includes(id)));
for (const [said, tag] of [['Mujhe doodh se allergy hai', 'dairy'], ['مجھے دودھ سے الرجی ہے', 'dairy'], ['مجھے مونگ پھلی سے الرجی ہے', 'peanut'], ['I have a shellfish allergy', 'shellfish'], ['allergic to sesame', 'sesame'], ['soy allergy', 'soy'], ['fish se allergy hai', 'fish'], ['I cant eat wheat', 'gluten'], ['egg allergy', 'egg']])
  check(`"${said}" → ${tag}`, allergiesIn(said).includes(tag), allergiesIn(said).join());
check('"not allergic to dairy but allergic to peanuts" → peanut only', allergiesIn("I'm not allergic to dairy but allergic to peanuts").join() === 'peanut');
check('a statement about one meal is not a rule: "I ate two rotis and no eggs"', !allergiesIn('I ate two rotis and no eggs').length);
check('"no eggs" for the plan still keeps eggs out', allergiesIn('no eggs please').includes('egg'));
check('Urdu allergy and vegan messages reach the "kept out" path', saysDislike('مجھے دودھ سے الرجی ہے') && saysDislike('I am vegan'));
check('"I am not vegan" is not a diet', dietIn('I am not vegan') === null && dietIn('I am vegan') === 'vegan');

// ---- F1/F2: an unknown diet fails closed; vegan is a real diet ----
check('vegan is offered as a diet', D.DIETS.some(d => d.id === 'vegan'));
check('an unknown diet keeps out what vegan does, never "everything"', D.dietRule('keto-ish').join() === D.dietRule('vegan').join() && !D.allowed(D.FOODS.boiledEgg, { diet: 'xyz' }) && !D.allowed(D.FOODS.chai, { diet: 'xyz' }));
for (const seed of [0, 1, 2]) for (const where of ['pk', 'ae', 'uk']) {
  const plan = D.makePlan(D.localise({ ...D.DEFAULT_ANSWERS, where, budget: 'normal', diet: 'vegan' }), T, seed);
  const bad = tagged(plan, ['meat', 'chicken', 'fish', 'redmeat', 'shellfish', 'egg', 'dairy', 'honey']);
  check(`vegan plan (${where}, seed ${seed}): no animal foods`, !bad.length, bad.join());
}
// ---- F2: a plan that can't meet protein shows the gap and never re-adds an excluded food ----
{ const plan = D.makePlan(D.localise({ ...D.DEFAULT_ANSWERS, where: 'pk', budget: 'tight', diet: 'veg', avoid: ['dairy', 'soy', 'gluten', 'nuts', 'peanut'] }), T, 0);
  const bad = tagged(plan, ['dairy', 'soy', 'gluten', 'nuts', 'peanut', 'egg', 'meat']);
  check('heavily restricted plan: nothing excluded comes back to close the gap', !bad.length, bad.join());
  check('…and it says the plan is short', plan.short === 'protein' || plan.short === 'kcal' || D.planGap(plan).protein >= -15, `${plan.short} ${JSON.stringify(D.planGap(plan))}`); }
check('ghee counts as dairy (fail closed for a milk allergy)', D.FOODS.daal.tags.includes('dairy') && D.FOODS.paratha.tags.includes('dairy'));

// ---- F1: protein shortcut, extras and usual meals honour the rules ----
const now = Date.parse('2026-02-24T15:00:00+04:00');
{ const all = proteinNudge(50, now, []).ideas.map(i => i.id);
  check('no rules: the protein shortcut is unchanged', all.join() === 'tikka,shake,eggs', all.join());
  const vegan = proteinNudge(50, now, [], { diet: 'vegan' });
  check('vegan: no tikka, shake, eggs or dahi in the protein shortcut', !vegan.ideas.some(i => ['tikka', 'shake', 'eggs', 'dahi'].includes(i.id)), vegan.ideas.map(i => i.id).join());
  check('…the gap is still shown when no idea fits', vegan.left === 50);
  const egg = proteinNudge(50, now, [], { avoid: ['egg'] }).ideas.map(i => i.id);
  check('egg allergy: no eggs in the protein shortcut', !egg.includes('eggs') && egg.length, egg.join());
  const dairy = proteinNudge(25, now, [], { avoid: ['dairy'] }).ideas.map(i => i.id);
  check('dairy allergy: no shake or dahi', !dairy.some(x => ['shake', 'dahi'].includes(x)), dairy.join()); }
check('extras: no chai, raita or mithai for a dairy allergy', !extrasFor([{ ref: { t: 'dish', id: 'roti' } }], 'Lunch', { avoid: ['dairy'] }).some(x => ['chai', 'raita', 'mithai'].includes(x.id)));
check('extras: unchanged without rules', extrasFor([{ ref: { t: 'dish', id: 'roti' } }], 'Lunch').some(x => x.id === 'chai'));
{ const DAY = 864e5, log = [1, 2, 3].flatMap(d => [{ id: 'a' + d, at: now - d * DAY, meal: 'Snack', ref: { t: 'dish', id: 'peanut_butter_toast' }, opts: { servings: 1 }, name: 'Peanut butter toast', kcal: 300 }]);
  check('usual meals: peanut butter toast is offered without rules', usualMeals(log, 'Snack', now, 4).length === 1);
  check('usual meals: not offered once peanuts are ruled out', usualMeals(log, 'Snack', now, 4, { avoid: ['peanut'] }).length === 0); }
check('a food with unknown ingredients is not suggested while a rule is set', !D.refAllowed({ t: 'indb', id: 'x' }, { avoid: ['peanut'] }) && D.refAllowed({ t: 'indb', id: 'x' }, {}));
check('every protein idea has known ingredients', PROTEIN_IDEAS.every(i => D.tagsOfRef(i.ref)));

// ---- F3: negation and rule statements are not logged ----
const logged = s => parseMeal(voiceFoodText(s)).items.map(i => `${i.ref.id}×${i.opts.servings}`).join();
check('"I did not eat two rotis" logs nothing', logged('I did not eat two rotis') === '', logged('I did not eat two rotis'));
check('"I didn\'t eat two rotis" logs nothing', logged("I didn't eat two rotis") === '');
check('"I ate two rotis and no eggs" → two rotis, no egg', logged('I ate two rotis and no eggs') === 'roti×2', logged('I ate two rotis and no eggs'));
check('"do roti khayi, ande nahi khaye" → two rotis only', logged('do roti khayi, ande nahi khaye') === 'roti×2', logged('do roti khayi, ande nahi khaye'));
check('"میں نے انڈے نہیں کھائے" logs nothing', logged('میں نے انڈے نہیں کھائے') === '');
check('"I skipped breakfast but had 2 parathas" → 2 parathas', logged('I skipped breakfast but had 2 parathas') === 'paratha×2', logged('I skipped breakfast but had 2 parathas'));
for (const s of ['Mujhe doodh se allergy hai', 'مجھے دودھ سے الرجی ہے', 'I am allergic to peanuts', 'I am vegan'])
  check(`"${s}" logs no food`, logged(s) === '', logged(s));
check('controls: "two rotis", "دو روٹیاں", tea without sugar, chai bina cheeni', logged('two rotis') === 'roti×2' && logged('دو روٹیاں') === 'roti×2' && logged('I had tea without sugar') === 'chai_no_sugar×1' && logged('chai bina cheeni') === 'chai_no_sugar×1');
check('"roti without ghee" is still a roti', logged('roti without ghee') === 'roti×1');

// ---- F4: photo and barcode ----
{ const c = consensus([{ items: [{ dish: 'dahi', servings: 0, confidence: 0 }] }]);
  check('photo: a zero-serving, zero-confidence detection is not one serving', c.items.length === 0, JSON.stringify(c.items));
  const z = consensus([{ items: [{ dish: 'dahi', servings: 1, confidence: 0 }] }]);
  check('photo: zero confidence is not raised to 0.5', z.items.length === 0, JSON.stringify(z.items));
  const two = consensus([{ items: [{ dish: 'dahi', servings: 1, confidence: 0.7 }] }, { items: [{ dish: 'boiled_egg', servings: 1, confidence: 0.7 }] }]);
  check('photo: each item says how many answers saw it', two.items.every(i => i.support === 1 && i.of === 2)); }
{ const off = fromOFF('fixture', { product: { nutriments: { 'energy-kcal_100g': 280 }, serving_size: '2 bars', serving_quantity: 2, serving_quantity_unit: 'bar', allergens_tags: ['en:milk'] } });
  check('barcode: "2 bars" with no gram mass is not 2 g', off.servingG === null, String(off.servingG));
  check('barcode: missing protein, carbs and fat stay unknown, not 0', off.per100.protein === null && off.per100.carbs === null && off.per100.fat === null && off.missing.join() === 'protein,carbs,fat,fibre');
  check('barcode: the label\'s allergen tag is kept', off.allergens.join() === 'en:milk' && productTags(off).join() === 'dairy');
  check('barcode: "1 pack (25 g)" still reads 25 g', fromOFF('x', { product: { nutriments: { 'energy-kcal_100g': 400 }, serving_size: '1 pack (25 g)', serving_quantity: '25' } }).servingG === 25);
  check('barcode: no allergen list → unknown, not "none"', productTags({ allergens: [] }) === null && productTags({}) === null);
  N.registerProduct({ ...off, code: 'fixture' });
  check('barcode product with milk is not suggested for a dairy allergy; vegan can\'t be checked from a label', !D.refAllowed({ t: 'bc', id: 'fixture' }, { avoid: ['dairy'] }) && !D.refAllowed({ t: 'bc', id: 'fixture' }, { diet: 'vegan' }) && D.refAllowed({ t: 'bc', id: 'fixture' }, { avoid: ['peanut'] })); }

console.log(fails ? `\n${fails} FAILED` : '\nreview-food-exclusions: all pass');
process.exit(fails ? 1 : 0);
