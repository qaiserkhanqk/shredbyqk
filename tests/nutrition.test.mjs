// Desi nutrition engine and photo consensus. Run: node tests/nutrition.test.mjs
const PURE_FAT = new Set(['ghee_tsp', 'butter_tsp', 'oil_tsp']); // a spoon of ghee or butter on its own is nearly all fat
const SAUCES = new Set(['toum']); // oil-based sauces are legitimately denser than any cooked dish
// Dry sweets made mostly of ghee, nuts, sugar or frying fat with little water (pk-foods research, 2026-12-10): 520-600 kcal/100 g is real.
const DENSE = new Set(['pinni', 'panjiri', 'patisa', 'khajla', 'tasapi', 'muskut', 'peanut_butter', 'dark_chocolate']); // the last two: USDA 588 and 598
const USDA_VEG = new Set(['cucumber_plain']); // raw cucumber: USDA's own vegetable energy factors differ from 4/4/9 (15 against 17 kcal)
// 26 Dec 2026: nuts and seeds logged on their own have almost no water; food tables give 520 to 690 kcal per 100 g
// (USDA FoodData Central; McCance and Widdowson CoFID, UK; each row's source is in js/nutrition.js). Named foods only: the general limit stays 520.
const NUTS_SEEDS = new Set(['moongphali', 'kaju', 'akhrot', 'badam', 'pista', 'shinay', 'chilgoza', 'kaddu_beej', 'suraj_mukhi_beej', 'magaz']);
const ZERO = new Set(['diet_cola']); // 30 Dec 2026: a zero-sugar drink is checked to be exactly 0, nothing else may be
const BLACK = new Set(['americano', 'cold_brew', 'pour_over']); // black coffee is ~2 kcal/100 g
import * as N from '../js/nutrition.js';
import { INDB } from '../js/foods-indb.js';
import { consensus } from '../js/foodphoto.js';
let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? '  — ' + detail : ''}`); if (!ok) fails++; };
const kcal = (id, o) => N.estimateDish(N.DISH[id], o).kcal;

// 1. Every dish uses known ingredients and has sane numbers.
let bad = [];
for (const d of N.DISHES) {
  try {
    for (const st of ['home', 'restaurant', 'shaadi']) {
      const e = N.estimateDish(d, { style: st });
      if (ZERO.has(d.id)) { if (e.kcal !== 0 || e.high !== 0 || !(e.grams > 0)) bad.push(`${d.id} should be 0 kcal`); continue; }
      if (!(e.kcal > 0 && e.low <= e.kcal + 5 && e.high >= e.kcal - 5)) bad.push(d.id + ' range');
      // Atwater check: energy should match 4/4/9 from macros within 12%. USDA carbs include fibre, which gives ~2 kcal/g.
      const atw = e.protein * 4 + (e.carbs - e.fibre) * 4 + e.fibre * 2 + e.fat * 9;
      if (Math.abs(atw - e.kcal) / e.kcal > (USDA_VEG.has(d.id) ? 0.16 : 0.12)) bad.push(`${d.id} atwater ${Math.round(atw)} vs ${Math.round(e.kcal)}`);
      // Energy density should be possible for cooked food (water-rich drinks to fried snacks).
      const per100 = e.kcal / e.grams * 100;
      if (per100 < (BLACK.has(d.id) ? 1 : 5) || per100 > (PURE_FAT.has(d.id) ? 900 : SAUCES.has(d.id) || NUTS_SEEDS.has(d.id) ? 700 : DENSE.has(d.id) ? 600 : 520)) bad.push(`${d.id} ${Math.round(per100)} kcal/100 g`);
    }
    if (d.fat.home > d.fat.restaurant || d.fat.restaurant > d.fat.shaadi) bad.push(d.id + ' fat order');
  } catch (e) { bad.push(d.id + ': ' + e.message); }
}
check(`all ${N.DISHES.length} dish models are valid`, !bad.length, bad.join('; '));
check('ids are unique', new Set(N.DISHES.map(d => d.id)).size === N.DISHES.length);

// 2. Cross-check against INDB home recipes (kcal per 100 g cooked, within 25%).
// Fried foods are excluded on purpose: INDB counts the whole frying oil as eaten.
const indb = code => INDB.find(r => r[0] === code);
const pairs = [
  ['chicken_qorma', 'BFP222'], ['mutton_biryani', 'ASC122'], ['roti', 'ASC096'], ['paratha', 'ASC097'],
  ['aloo_gobi', 'ASC171'], ['rajma', 'ASC165'], ['zeera_rice', 'ASC114'],
];
for (const [id, code] of pairs) {
  const d = N.DISH[id], e = N.estimateDish(d, { style: 'home' }), ours = e.kcal / e.grams * 100, ref = indb(code)[2];
  const diff = (ours - ref) / ref;
  check(`${d.name} (home) vs INDB ${indb(code)[1]}`, Math.abs(diff) <= 0.25, `${Math.round(ours)} vs ${Math.round(ref)} kcal/100 g (${diff > 0 ? '+' : ''}${Math.round(diff * 100)}%)`);
}
// Mutton qorma and chana daal follow the Pakistani lab instead (Khan et al., Progress in Nutrition 2019: korma 194,
// split-chickpea daal 229 kcal/100 g, home recipes with 12-20% fat). Home sits between the leaner INDB recipe and the lab.
for (const [id, code, khan] of [['mutton_qorma', 'BFP194', 194], ['daal_chana', 'OSR142', 229]]) {
  const d = N.DISH[id], e = N.estimateDish(d, { style: 'home' }), ours = e.kcal / e.grams * 100, ref = indb(code)[2];
  check(`${d.name} (home) between INDB ${indb(code)[1]} and Khan 2019 lab`, ours > ref && ours < khan, `${Math.round(ours)} (INDB ${Math.round(ref)}, lab ${khan}) kcal/100 g`);
}
const samosa = indb('ASC361');
check('INDB samosa is flagged as fried (counts all frying oil)', samosa[9] === 1 && samosa[2] > 500, `${samosa[2]} kcal/100 g`);
check('our samosa sits in the measured range (220–330 kcal/100 g)', (() => { const e = N.estimateDish(N.DISH.samosa, { style: 'restaurant' }); const v = e.kcal / e.grams * 100; return v > 220 && v < 330; })());

// 3. The choices move the number the right way.
check('restaurant karahi > home karahi', kcal('chicken_karahi', { style: 'restaurant' }) > kcal('chicken_karahi', { style: 'home' }) * 1.25);
check('shaadi > restaurant', kcal('nihari', { style: 'shaadi' }) > kcal('nihari', { style: 'restaurant' }));
check('oil on top adds calories', kcal('chicken_karahi', { oil: 'oily' }) > kcal('chicken_karahi', { oil: 'normal' }));
const pm = o => N.estimateDish(N.DISH.chicken_karahi, o).protein;
check('mostly meat → more protein', pm({ meat: 'more' }) > pm({ meat: 'normal' }) * 1.3 && pm({ meat: 'less' }) < pm({ meat: 'normal' }));
check('mostly meat → less oil (less gravy)', N.estimateDish(N.DISH.chicken_karahi, { meat: 'more' }).fatGrams < N.estimateDish(N.DISH.chicken_karahi, {}).fatGrams);
check('2 servings = 2 × 1 serving', Math.abs(kcal('chicken_biryani', { servings: 2 }) - 2 * kcal('chicken_biryani', {})) < 1e-6);
check('grams override servings', Math.abs(kcal('plain_rice', { grams: 320 }) - 2 * kcal('plain_rice', {})) < 1e-6);
check('large roti > medium > small', kcal('roti', { size: 'l' }) > kcal('roti', { size: 'm' }) && kcal('roti', { size: 'm' }) > kcal('roti', { size: 's' }));
check('ghee on roti adds ~44 kcal', Math.round(kcal('roti', { topping: true }) - kcal('roti', {})) === 44);
const r = o => N.estimateDish(N.DISH.chicken_karahi, o);
check('knowing who cooked it narrows the range', r({ styleKnown: true }).high - r({ styleKnown: true }).low < r({}).high - r({}).low);
check('a photo portion widens the range', r({ portionSd: 0.3 }).high - r({ portionSd: 0.3 }).low > r({}).high - r({}).low);
check('same inputs → same answer (deterministic)', kcal('haleem', { style: 'restaurant', meat: 'more' }) === kcal('haleem', { style: 'restaurant', meat: 'more' }));

// Plausibility against well-known reference values.
check('1 cup boiled rice ≈ 205 kcal (USDA)', Math.abs(kcal('plain_rice', {}) - 205) < 15, Math.round(kcal('plain_rice', {})) + '');
check('1 boiled egg ≈ 72 kcal', Math.abs(kcal('boiled_egg', {}) - 72) < 5);
check('medium roti (80 g, QK\'s standard) ≈ 200 kcal', Math.abs(kcal('roti', {}) - 200) < 15, Math.round(kcal('roti', {})) + '');
check('chest-piece tikka has more than a leg piece', kcal('chicken_tikka_chest', {}) > kcal('chicken_tikka', {}));

// 4. Search finds desi names and puts the desi models first.
const top = q => N.search(q)[0];
check('"karahi" → a karahi dish model', /karahi/i.test(top('karahi').name) && top('karahi').ref.t === 'dish');
check('"chole" alias → cholay', top('chole').ref.id === 'cholay');
check('"keema" spelling → qeema', /qeema/i.test(top('keema').name));
check('"nehari" → nihari', top('nehari').ref.id === 'nihari');
check('Urdu script "روٹی" → roti', top('روٹی')?.ref.id === 'roti');
check('INDB recipes are searchable ("dhokla")', N.search('dhokla').some(e => e.ref.t === 'indb'));
check('ingredients are searchable ("chicken breast")', N.search('chicken breast').some(e => e.ref.t === 'ing'));
check('all 1,014 INDB recipes loaded', INDB.length === 1014);

// 5. Targets.
const t = N.targets({ weightKg: 80, heightCm: 178, age: 30, sex: 'male', goal: 'maintain', activity: 'mid' });
check('Mifflin-St Jeor BMR for 80 kg, 178 cm, 30 y male = 1,768', t.bmr === 1768);
check('maintenance ≈ BMR × 1.55', Math.abs(t.kcal - 1768 * 1.55) < 10);
check('macros add up to the calorie target', Math.abs(t.protein * 4 + t.carbs * 4 + t.fat * 9 - t.kcal) < 15);
check('cutting: −20% calories, more protein', (() => { const c = N.targets({ weightKg: 80, heightCm: 178, age: 30, sex: 'male', goal: 'lose' }); return c.kcal < t.kcal * 0.82 && c.protein > t.protein; })());
check('sign-up goal "Build muscle" → eat to gain', N.dietGoal({ goal: 'muscle' }) === 'gain' && N.targets({ weightKg: 80, heightCm: 178, age: 30, goal: 'muscle' }).kcal > t.kcal);
check('sign-up goal "Race HYROX" → maintain; food goal overrides it', N.dietGoal({ goal: 'hyrox' }) === 'maintain' && N.dietGoal({ goal: 'hyrox', dietGoal: 'lose' }) === 'lose');
check('no weight → no target (never guess)', N.targets({ heightCm: 170, age: 30 }) === null);
const day = N.dayTotals([{ at: Date.now(), kcal: 300, protein: 20, carbs: 10, fat: 15, low: 250, high: 350 }, { at: Date.now() - 2 * 86400000, kcal: 999, protein: 0, carbs: 0, fat: 0, low: 0, high: 0 }]);
check('day totals only count today', day.kcal === 300 && day.items.length === 1);
const two = N.dayTotals([{ at: Date.now(), kcal: 300, protein: 0, carbs: 0, fat: 0, low: 200, high: 400 }, { at: Date.now(), kcal: 300, protein: 0, carbs: 0, fat: 0, low: 200, high: 400 }]);
check('day range combines independent errors (narrower than adding ranges)', two.low === 460 && two.high === 740, `${two.low}–${two.high}`);

// 6. Photo consensus: the model's answers are combined so one odd answer can't swing the calories.
const s = (items, setting = 'home') => ({ items, setting });
const it = (dish, servings, extra = {}) => ({ dish, servings, meat_share: 'normal', oil: 'normal', confidence: 0.9, other_name: '', ...extra });
const c = consensus([
  s([it('chicken_karahi', 1), it('roti', 2)]),
  s([it('chicken_karahi', 1.5, { oil: 'oily' }), it('roti', 2), it('raita', 1)]),
  s([it('chicken_karahi', 1, { oil: 'oily' }), it('naan', 1)], 'restaurant'),
]);
check('majority dishes kept, one-off guesses dropped', c.items.map(i => i.dish).join() === 'chicken_karahi,roti', c.items.map(i => i.dish).join());
check('portion is the median, not the mean', c.items[0].servings === 1);
check('oil cue is the majority', c.items[0].oil === 'oily');
check('agreement reported', c.agreement > 0.6 && c.agreement < 1);
check('same samples → same consensus', JSON.stringify(consensus([s([it('nihari', 1)]), s([it('nihari', 1)])])) === JSON.stringify(consensus([s([it('nihari', 1)]), s([it('nihari', 1)])])));
check('unknown dish ids become "other" names', consensus([s([it('beef_wellington', 2, { other_name: 'Beef Wellington' })])]).items[0].otherName === 'Beef Wellington');
check('two piles of the same dish are added', consensus([s([it('roti', 1), it('roti', 2)])]).items[0].servings === 3);
check('broken samples are ignored', consensus([null, { error: 'x' }, s([it('chai', 1)])]).items[0].dish === 'chai');

{ // Protein for a heavy client uses a reference weight, not total weight.
  const t = N.targets({ sex: 'male', age: 35, heightCm: 175, weightKg: 130, job: 'desk', trainDays: 3, dietGoal: 'lose' });
  check('obese protein uses a reference weight', t.protein >= 150 && t.protein < 200, t.protein);
  check('protein within 35% of kcal', t.protein * 4 <= t.kcal * 0.35 + 4);
  const lean = N.targets({ sex: 'male', age: 30, heightCm: 180, weightKg: 80, job: 'desk', trainDays: 4, dietGoal: 'lose' });
  check('normal weight keeps 2 g/kg on a cut', lean.protein === 160, lean.protein);
}

{ // Western café and restaurant dishes land where published values put them (restaurant style, one serving).
  const range = (id, lo, hi) => { const v = kcal(id, { style: 'restaurant' }); check(`${N.DISH[id].name}: ${lo}–${hi} kcal`, v >= lo && v <= hi, Math.round(v) + ''); };
  range('cheesecake', 300, 480); range('fish_and_chips', 700, 1100); range('steak', 400, 700); range('pancakes', 420, 560);
  range('english_breakfast', 750, 1050); range('spaghetti_bolognese', 600, 850); range('caesar_salad', 400, 700); range('brownie', 300, 450);
  range('latte', 150, 250); range('mocha', 230, 380); range('sushi_roll', 250, 450); range('lamb_shank', 750, 1100); range('creme_brulee', 300, 420);
  range('doner_kebab', 550, 900); range('crepe', 400, 600); range('bubble_tea', 250, 450); range('tom_yum', 80, 250);
  check('americano < 20 kcal, espresso < 10', kcal('americano', {}) < 20 && kcal('espresso', {}) < 10);
  check('a splash of milk in the americano is counted', kcal('americano', { topping: true }) > kcal('americano', {}) + 10);
  check('"cheesecake" → cheesecake, "brownie" → brownie, "americano" → americano',
    top('cheesecake').ref.id === 'cheesecake' && top('brownie').ref.id === 'brownie' && top('americano').ref.id === 'americano');
  check('every dish sits in at most one family; new families exist', ['Breakfast (café)', 'Pasta', 'Salads', 'Desserts (café)', 'Mexican', 'Asian (café)'].every(f => N.DISHES.some(d => d.fam === f)));
}
{ // Restaurant-menu dishes (BBQ, Peshawari, street, Asian starters, bakery) land where references put them.
  const range = (id, lo, hi) => { const v = kcal(id, { style: 'restaurant' }); check(`${N.DISH[id].name}: ${lo}–${hi} kcal`, v >= lo && v <= hi, Math.round(v) + ''); };
  const per100 = (id, lo, hi) => { const e = N.estimateDish(N.DISH[id], { style: 'restaurant' }), v = e.kcal / e.grams * 100; check(`${N.DISH[id].name}: ${lo}–${hi} kcal/100 g`, v >= lo && v <= hi, Math.round(v) + ''); };
  range('kaleji', 450, 650); range('lamb_tikka', 700, 950); range('reshmi_kebab', 350, 500); range('gola_kebab', 400, 550);
  range('cheese_naan', 520, 720); range('hot_sour_soup', 90, 180); range('dynamite_shrimp', 550, 850); range('prawn_tempura', 280, 420);
  range('scones', 500, 750); range('macarons', 160, 230); range('pastry', 220, 340); range('kachori', 200, 320);
  per100('hot_sour_soup', 30, 60); per100('pastry', 230, 370); per100('cupcake', 340, 420); per100('white_karahi', 180, 250);
  check('cold brew is black coffee (< 10 kcal) until milk is added', kcal('cold_brew', {}) < 10 && kcal('cold_brew', { topping: true }) > kcal('cold_brew', {}) + 10);
  check('"cupcake" no longer lands on the muffin', top('cupcake').ref.id === 'cupcake' && !/cupcake/.test(N.DISH.muffin.alias));
  check('new kebabs and Peshawari dishes have families', ['reshmi_kebab', 'gola_kebab', 'behari_boti'].every(id => N.DISH[id].fam === 'Kebab') && N.DISH.lamb_tikka.fam === N.DISH.lamb_sajji.fam);
}

{ // Menu gaps (café, bakery, international, desi specials) land where published values put them.
  const range = (id, lo, hi) => { const v = kcal(id, { style: 'restaurant' }); check(`${N.DISH[id].name}: ${lo}–${hi} kcal`, v >= lo && v <= hi, Math.round(v) + ''); };
  range('cortado', 30, 70); range('iced_matcha', 170, 260); range('matcha_frappe', 300, 440); range('danish_pastry', 300, 420);
  range('pastel_de_nata', 180, 260); range('eclair', 230, 320); range('baklava', 150, 200); range('gelato', 130, 200);
  range('cookie_skillet', 700, 1200); range('acai_bowl', 380, 600); range('chicken_waffles', 800, 1200); range('bubble_tea_large', 420, 620);
  range('sashimi', 110, 200); range('nigiri', 90, 150); range('sushi_platter', 500, 750); range('peking_duck', 500, 720);
  range('mango_sticky_rice', 420, 560); range('tom_kha', 330, 470); range('khao_suey', 650, 920); range('salmon_fillet', 520, 760);
  range('lobster', 250, 420); range('grilled_prawns', 180, 320); range('uzbek_plov', 650, 900); range('masala_dosa', 380, 560);
  range('medu_vada', 190, 290); range('shahi_tukra', 350, 480); range('mutton_nihari', 400, 560); range('kashmiri_chai', 170, 260);
  check('pour-over is black coffee (< 10 kcal) until milk is added', kcal('pour_over', {}) < 10 && kcal('pour_over', { topping: true }) > kcal('pour_over', {}) + 10);
  check('goat nihari is leaner than beef nihari', kcal('mutton_nihari', {}) < kcal('nihari', {}));
  check('Sindhi biryani (aloo, more oil) > plain chicken biryani', kcal('sindhi_biryani', {}) > kcal('chicken_biryani', {}));
  check('large bubble tea > regular', kcal('bubble_tea_large', {}) > kcal('bubble_tea', {}) * 1.3);
  check('a whole kg of lamb sajji is ~1,600-2,100 kcal', (v => v > 1600 && v < 2100)(kcal('lamb_sajji_kg', {})));
  check('"black coffee" stays americano, "bubble tea" stays regular; new dishes are found by name',
    top('black coffee').ref.id === 'americano' && top('bubble tea').ref.id === 'bubble_tea' && top('peking duck').ref.id === 'peking_duck' && top('khao suey').ref.id === 'khao_suey');
  check('new families exist', ['Japanese', 'Chinese and Thai', 'Tawa offal', 'South Indian'].every(f => N.DISHES.filter(d => d.fam === f).length >= 2));
}

check('portions read to the nearest quarter (a shared karahi is ¼ katori, not 0)', [0.25, 0.5, 0.75, 1.5, 2.75].map(N.fmtN).join(' ') === '¼ ½ ¾ 1½ 2¾' && N.serveLabel(N.DISH.chicken_karahi, 0.25).startsWith('¼ katori'));

console.log(fails ? `\n${fails} FAILED` : '\nall nutrition checks passed');
process.exit(fails ? 1 : 0);

