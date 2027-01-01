// Diet plans the way QK writes them: the client says what they like, and every food gets an exact amount
// ("200 g chicken, 2 roti") so the day lands on their calories, protein, carbs and fat.
//
// How it works:
//   1. Each meal gets a share of the day's targets (breakfast 25%, lunch 30%, …).
//   2. A meal is built from templates ("eggs + roti + chai", "chicken + rice + salad") filled with foods the
//      client likes and is allowed (diet type, allergies). Each meal offers up to 3 options of equal size.
//   3. The amounts are solved: a small search over real portion steps (25 g of chicken, 1 roti, 1 egg) that
//      gets closest to the meal's calories and protein first, then carbs and fat.
// Every number comes from js/nutrition.js (USDA ingredients, desi dish models cooked at home), so logging
// a plan meal is exact: the grams logged are the grams planned.
import * as N from './nutrition.js';
import { productTags } from './barcode.js';
import { nonHalal } from './halal.js'; // halal by default (23 Dec 2026): js/halal.js
import { checkRecipeRef, recipeTotals, refId, productCode, RX, MAX_SERVINGS_EATEN } from './recipe-ref.js'; // 25 Dec 2026 (brief 02): measured recipes from a share

// unit: 'g' (amount is grams), or a counted unit with `per` grams (ingredients) or 1 serving (dishes).
// cook: add 1 tsp oil when the plan says to cook it plain. yield: cooked weight / raw weight.
const f = (id, name, ref, unit, step, min, max, x = {}) => ({ id, name, ref, unit, step, min, max, tags: [], per: 1, ...x });
const ing = id => ({ t: 'ing', id }), dish = id => ({ t: 'dish', id });
// Kept in this file (not js/nutrition.js) so the food tables stay data only.
// 26 Dec 2026 (provincial foods): the sweets taken from a laboratory paper (mungiDabra, besanDabra, alsiPinni) are one
// ingredient here, so what is in them is not listed. They are winter sweets of flour, ghee and nuts: every one of those
// tags is on (fail closed). Coconut and the melon, pumpkin and sunflower seeds are not tree nuts and carry no nut tag.
const ING_TAGS = {
  // Ghee is clarified butter: it still carries milk protein, so a dairy allergy keeps it out too (13 Dec 2026 review,
  // food.md F1: fail closed). Chocolate and chocolate spread are counted as dairy unless known otherwise.
  dairy: ['dahi', 'milk', 'milkLow', 'paneer', 'cream', 'khoya', 'butter', 'ghee', 'cheese', 'mozzarella', 'greekYogurt', 'whey', 'creamCheese', 'mascarpone', 'feta', 'halloumi', 'burrata', 'evapMilk', 'condensedMilk', 'iceCream', 'frozenYogurt', 'qurut', 'chocolate', 'chocSauce', 'hazelnutSpread',
    // 14 Dec 2026: the chocolate bars added from USDA (food-logging round). Dark chocolate and the coconut bar are counted too: fail closed.
    'kitkat', 'snickers', 'twix', 'marsBar', 'milkChocolate', 'coconutChocBar', 'chocSandwichBiscuit', 'darkChocolate',
    'buffaloMilk', 'goatMilk', 'balai', 'seviyanMilk', 'mungiDabra', 'besanDabra', 'alsiPinni'],
  egg: ['egg', 'eggWhite', 'mayo', 'duckEgg'],
  gluten: ['atta', 'maida', 'suji', 'bread', 'brownBread', 'bun', 'pasta', 'pita', 'bagel', 'tortilla', 'couscous', 'phyllo', 'dalia', 'vermicelli', 'barley', 'granola', 'kitkat', 'twix', 'chocSandwichBiscuit', 'seviyanMilk', 'mungiDabra', 'besanDabra', 'alsiPinni'],
  // "Nuts" keeps peanuts out as well (fail closed); a peanut allergy alone uses the peanut tag.
  nuts: ['nuts', 'peanutButter', 'peanuts', 'hazelnutSpread', 'pineNuts', 'snickers',
    'almond', 'walnut', 'pistachio', 'cashew', 'chilgoza', 'mungiDabra', 'besanDabra', 'alsiPinni'],
  peanut: ['peanutButter', 'peanuts', 'snickers', 'mungiDabra', 'besanDabra', 'alsiPinni'],
  sesame: ['sesame', 'tahini'],
  soy: ['tofu', 'soyaChunks', 'soySauce', 'miso'],
  fish: ['fish', 'salmon', 'tuna'],
  shellfish: ['shrimp', 'squid', 'lobster', 'crab'],
  chicken: ['chicken', 'chickenBreast', 'chickenMince', 'chickenSkin'],
  beef: ['beef', 'beefMince', 'beefSteak'],
  redmeat: ['mutton', 'beef', 'beefMince', 'lamb', 'beefSteak', 'sausage'],
  mutton: ['mutton', 'lamb'],
  // Any animal flesh, for vegetarian and vegan plans (organ meat, quail and duck had no tag before).
  meat: ['chicken', 'chickenBreast', 'chickenMince', 'chickenSkin', 'mutton', 'beef', 'beefMince', 'beefSteak', 'lamb', 'sausage', 'liver', 'quail', 'brain', 'kidney', 'duckRoast', 'boneMarrow', 'rabbit', 'fish', 'salmon', 'tuna', 'shrimp', 'squid', 'lobster', 'crab'],
  honey: ['honey', 'granola'],
  // Condition guards (23 Dec 2026, js/nutrition-conditions.js): organ meats for gout (ACR 2020, PMID 32391934), liver in
  // pregnancy (NHS), ordinary oats for coeliac disease (ACG 2023, PMID 36602836). Used only as "noTags"; no diet uses them.
  organ: ['liver', 'brain', 'kidney', 'boneMarrow'],
  liver: ['liver'],
  oats: ['oats', 'granola'],
};
/** Allergen and diet tags a food's ingredients carry (dairy, egg, peanut, meat…). null when its ingredients are unknown. */
// A title never names a food the meal no longer has (14 Dec: "Fruit and nuts"; 15 Dec, 100k study: 2,212 nut-free
// options still titled "Chai and nuts" when the dates were kept instead).
const NUTTY = ['nuts', 'peanutButter'];
function titleFor(name, kept) {
  const hasNut = kept.some(it => NUTTY.includes(it.id));
  if (name === 'Fruit and nuts' && !hasNut) return 'Fruit snack';
  if (name === 'Chai and nuts' && !hasNut) return kept.some(it => it.id === 'dates') ? 'Chai and dates' : 'Chai and a snack';
  // 26 Dec 2026: peanut butter is an extra here; a client with a nut allergy was shown it in the title of a nut-free meal.
  if (name === 'Bread, peanut butter and eggs' && !kept.some(it => it.id === 'peanutButter')) return 'Bread and eggs';
  return name;
}

export function tagsOfIngredients(ings) {
  if (!Array.isArray(ings)) return null;
  const ids = ings.map(i => (Array.isArray(i) ? i[0] : i));
  return Object.entries(ING_TAGS).filter(([, list]) => list.some(id => ids.includes(id))).map(([tag]) => tag);
}
/** Tags for any logged-food reference ({ t: 'dish'|'ing', id }): from its ingredients. null when unknown. */
export function tagsOfRef(ref) {
  if (!ref) return null;
  if (ref.t === 'bc') return productTags(N.lookup(ref)?.food); // a scanned product: its label's allergen tags, if any
  const ings = N.ingredientsOf(ref, ref.t === 'dish' ? { servings: 1, style: 'home', styleKnown: true } : { grams: 100 });
  return tagsOfIngredients(ings);
}
export const FOODS = Object.fromEntries([
  // Protein
  f('chicken', 'Chicken breast', ing('chickenBreast'), 'g', 25, 100, 300, { tags: ['chicken'], raw: true, cook: true, yield: 0.75 }),
  f('chickenSalan', 'Chicken salan (home-cooked)', dish('chicken_salan'), 'katori', 0.5, 1, 2, { tags: ['chicken'] }),
  f('fish', 'Fish (rohu, sole or any white fish)', ing('fish'), 'g', 25, 100, 300, { tags: ['fish'], raw: true, cook: true, yield: 0.8 }),
  f('beef', 'Beef, boneless', ing('beef'), 'g', 25, 100, 250, { tags: ['beef', 'redmeat'], raw: true, cook: true, yield: 0.7 }),
  f('mutton', 'Mutton, boneless', ing('mutton'), 'g', 25, 100, 250, { tags: ['mutton', 'redmeat'], raw: true, cook: true, yield: 0.7 }),
  f('daal', 'Daal masoor (home-cooked)', dish('daal_masoor'), 'katori', 0.5, 0.5, 2, {}),
  f('cholay', 'Cholay (home-cooked)', dish('cholay'), 'katori', 0.5, 0.5, 1.5, {}),
  f('paneer', 'Paneer', ing('paneer'), 'g', 25, 50, 150, { tags: ['dairy'] }),
  f('tofu', 'Tofu', ing('tofu'), 'g', 50, 100, 300, {}),
  f('salmon', 'Salmon fillet', ing('salmon'), 'g', 25, 100, 250, { tags: ['fish'], raw: true, cook: true, yield: 0.8 }),
  f('avocado', 'Avocado', ing('avocado'), 'g', 25, 50, 150, {}),
  f('berries', 'Berries', ing('berries'), 'g', 50, 100, 250, {}),
  f('soya', 'Soya chunks (dry weight)', ing('soyaChunks'), 'g', 10, 20, 80, {}),
  f('rajma', 'Rajma (home-cooked)', dish('rajma'), 'katori', 0.5, 0.5, 2, {}),
  f('daalMoong', 'Daal moong (home-cooked)', dish('daal_moong'), 'katori', 0.5, 0.5, 2, {}),
  f('palakPaneer', 'Palak paneer (home-cooked)', dish('palak_paneer'), 'katori', 0.5, 0.5, 2, { tags: ['dairy'] }),
  // Plant protein for people who eat no dairy (vegan or a milk allergy), 14 Dec 2026 5/5 work (food). Home daal is
  // made with ghee (dairy), so it is kept out for them; the same masoor daal made with oil takes its place. `sub`: only
  // offered when that food is kept out. All from ingredients already in js/nutrition.js, so logging stays exact.
  f('daalOil', 'Masoor daal made with oil, no ghee', ing('masoor'), 'g', 10, 30, 100, { dry: true, cook: true, yield: 2.5, sub: 'daal' }),
  f('besanChilla', 'Besan chilla (gram-flour pancakes)', ing('besan'), 'g', 10, 30, 120, { dry: true, cook: true }),
  f('roastedChana', 'Roasted chana (bhunay chanay)', dish('roasted_chana'), 'handful', 0.5, 1, 3, {}),
  f('eggs', 'Eggs, boiled or omelette', ing('egg'), 'egg', 1, 1, 4, { per: 50, tags: ['egg'] }),
  f('eggWhites', 'Egg whites', ing('eggWhite'), 'egg white', 1, 0, 6, { per: 33, tags: ['egg'] }),
  f('greekYogurt', 'Greek yoghurt, low fat', ing('greekYogurt'), 'g', 50, 100, 300, { tags: ['dairy'] }),
  f('dahi', 'Dahi (yogurt)', ing('dahi'), 'g', 50, 100, 250, { tags: ['dairy'] }),
  f('whey', 'Whey protein', ing('whey'), 'scoop', 0.5, 0.5, 2, { per: 30, tags: ['dairy'] }),
  f('milk', 'Milk, low fat', ing('milkLow'), 'ml', 50, 150, 400, { tags: ['dairy'] }),
  // Carbs
  f('roti', 'Roti / chapati (medium, 80 g each, no ghee)', dish('roti'), 'roti', 0.5, 1, 4, { tags: ['gluten'] }),
  f('paratha', 'Paratha (small, home, light ghee)', dish('paratha'), 'paratha', 1, 1, 2, { tags: ['gluten'], size: 's' }),
  f('bread', 'Brown bread', ing('brownBread'), 'slice', 1, 1, 4, { per: 30, tags: ['gluten'] }),
  f('rice', 'Rice, cooked', ing('riceCooked'), 'g', 25, 100, 450, {}),
  f('oats', 'Oats', ing('oats'), 'g', 10, 30, 100, { raw: true }),
  f('cornflakes', 'Cornflakes', ing('cornflakes'), 'g', 10, 30, 80, {}),
  f('banana', 'Banana', ing('banana'), 'banana', 0.5, 0.5, 2, { per: 120 }),
  f('apple', 'Apple', ing('apple'), 'apple', 1, 1, 2, { per: 180 }),
  f('orange', 'Orange (kinnow / malta)', ing('orange'), 'orange', 1, 1, 2, { per: 130 }),
  f('guava', 'Guava (amrood)', ing('guava'), 'guava', 1, 1, 2, { per: 150 }),
  f('dates', 'Dates (khajoor)', ing('dates'), 'date', 1, 2, 6, { per: 8 }),
  // Fat
  f('nuts', 'Almonds or pistachios', ing('nuts'), 'g', 5, 10, 40, { tags: ['nuts'] }),
  f('peanutButter', 'Peanut butter', ing('peanutButter'), 'g', 5, 10, 30, { tags: ['nuts'] }),
  // Pakistani staples (dish models, home-cooked)
  f('andaFry', 'Fried egg (anda, 1 tsp oil)', dish('anda_fry'), 'egg', 1, 2, 4, { tags: ['egg'] }),
  f('boiledEgg', 'Boiled egg', dish('boiled_egg'), 'egg', 1, 1, 4, { tags: ['egg'] }),
  f('alooParatha', 'Aloo paratha (home)', dish('aloo_paratha'), 'paratha', 1, 1, 2, { tags: ['gluten'] }),
  f('chapati', 'Chapati / phulka (thin)', dish('chapati_thin'), 'phulka', 1, 1, 5, { tags: ['gluten'] }),
  f('chickenTikka', 'Chicken tikka (leg piece)', dish('chicken_tikka'), 'piece', 1, 1, 2, { tags: ['chicken'] }),
  f('chickenTikkaChest', 'Chicken tikka (chest piece)', dish('chicken_tikka_chest'), 'piece', 1, 1, 2, { tags: ['chicken'] }),
  f('reshmiKebab', 'Chicken seekh kebab (reshmi)', dish('reshmi_kebab'), 'kebab', 0.5, 0.5, 2, { tags: ['chicken'], count: 2 }),
  f('chickenBoti', 'Chicken boti (seekh of pieces)', dish('chicken_boti'), 'seekh', 1, 1, 3, { tags: ['chicken'] }),
  f('seekhKebab', 'Seekh kebab (beef)', dish('seekh_kebab'), 'kebab', 1, 1, 4, { tags: ['beef', 'redmeat'] }),
  f('shamiKebab', 'Shami kebab (beef, pan-fried)', dish('shami_kebab'), 'kebab', 1, 1, 3, { tags: ['beef', 'redmeat'] }),
  f('chickenKarahi', 'Chicken karahi (home, light oil)', dish('chicken_karahi'), 'katori', 0.5, 1, 2, { tags: ['chicken'] }),
  f('muttonKarahi', 'Mutton karahi (home)', dish('mutton_karahi'), 'katori', 0.5, 1, 2, { tags: ['mutton', 'redmeat'] }),
  f('qeema', 'Beef qeema (home)', dish('qeema'), 'katori', 0.5, 0.5, 1.5, { tags: ['beef', 'redmeat'] }),
  f('chickenQeema', 'Chicken qeema (home)', dish('chicken_qeema'), 'katori', 0.5, 0.5, 1.5, { tags: ['chicken'] }),
  f('biryani', 'Chicken biryani (home)', dish('chicken_biryani'), 'plate', 0.5, 0.5, 1.5, { tags: ['chicken'] }),
  f('chanaChaat', 'Chana chaat', dish('chana_chaat'), 'plate', 0.5, 0.5, 1, {}),
  f('raita', 'Raita', dish('raita'), 'katori', 1, 1, 1, { tags: ['dairy'] }),
  // Something sweet, measured (QK's ask, 2026-11-30: "I like sweets"): one small piece or a small katori, inside the day's calories.
  f('mithai', 'Mithai (1 small piece)', dish('mithai'), 'piece', 1, 1, 1, { tags: ['dairy'] }),
  f('kheer', 'Kheer (small katori)', dish('kheer'), 'katori', 0.5, 0.5, 0.5, { tags: ['dairy'] }),
  f('lassi', 'Lassi (salted)', dish('salted_lassi'), 'glass', 1, 1, 1, { tags: ['dairy'] }),
  f('sweetLassi', 'Lassi (sweet)', dish('sweet_lassi'), 'glass', 1, 1, 1, { tags: ['dairy'] }),
  // Fixed sides
  f('chai', 'Chai (doodh patti)', dish('chai'), 'cup', 1, 1, 1, { tags: ['dairy'] }),
  f('salad', 'Salad (kachumber)', dish('salad'), 'plate', 1, 1, 1, {}),
  f('sabzi', 'Mix sabzi (home-cooked)', dish('mix_sabzi'), 'katori', 1, 1, 1, {}),
  f('oil', 'Oil to cook it', ing('oil'), 'tsp', 1, 1, 3, { per: 5 }),
].map(x => [x.id, withIngredientTags(x)]));

/* Allergy and diet tags from what is really in each food (domaintrain, 2026-12-10). Hand tags missed the dahi in a tikka
 * or biryani marinade, the egg and cream in reshmi kebab and the egg in shami kebab, and soya/tofu had no soy tag, so an
 * allergy setting could still put them on the plan. Each food now also carries the tags of its own ingredients. */
function withIngredientTags(x) {
  const add = tagsOfRef(x.ref) || [];
  return { ...x, tags: [...new Set([...x.tags, ...add])] };
}

// What the client is asked. Keys match the chips in the app.
export const DIETS = [
  { id: 'all', label: 'I eat everything' },
  { id: 'nobeef', label: 'No beef' },
  { id: 'whitemeat', label: 'Chicken and fish only' },
  { id: 'eggetarian', label: 'Vegetarian + eggs' },
  { id: 'veg', label: 'Vegetarian' },
  { id: 'vegan', label: 'Vegan (no meat, fish, eggs, dairy or honey)' },
];
export const AVOID = [{ id: 'dairy', label: 'Dairy (lactose)' }, { id: 'gluten', label: 'Gluten (wheat)' }, { id: 'nuts', label: 'Nuts' }, { id: 'peanut', label: 'Peanuts' }, { id: 'egg', label: 'Eggs' }, { id: 'fish', label: 'Fish' }, { id: 'shellfish', label: 'Shellfish' }, { id: 'sesame', label: 'Sesame' }, { id: 'soy', label: 'Soy' }];
/** What each diet keeps out, by tag. A diet the app doesn't know is treated as vegan: it keeps more out, never less
 *  (13 Dec 2026 review, food.md F1/F2: an unknown "vegan" used to fall back to "everything"). */
export const DIET_RULES = Object.freeze({
  all: [], nobeef: ['beef'], whitemeat: ['redmeat'],
  eggetarian: ['meat', 'chicken', 'fish', 'redmeat', 'shellfish'],
  veg: ['meat', 'chicken', 'fish', 'redmeat', 'shellfish', 'egg'],
  vegan: ['meat', 'chicken', 'fish', 'redmeat', 'shellfish', 'egg', 'dairy', 'honey'],
});
const LABEL_TAGS = ['dairy', 'gluten', 'egg', 'nuts', 'peanut', 'fish', 'shellfish', 'sesame', 'soy'];
export const dietRule = d => DIET_RULES[d || 'all'] || DIET_RULES.vegan;
/**
 * Whether a food reference may be suggested to someone with these rules ({ diet, avoid, noTags }). Fails closed: when
 * any rule is set and the food's ingredients are unknown, it is not suggested. This never means a food is allergy-safe.
 */
/**
 * The person's confirmed food rules from the saved state: the plan's answers plus everything they told the app since
 * (Nutrition's "Kept out of your plan": S.food.restrict). The one place every non-Food screen reads them (Gut guide,
 * gut plan, organ viewer), so a screen can never miss an allergy Nutrition knows about (journey brief checks 12-13,
 * 19 Dec 2026). js/food.js myRules() builds the same thing from the live Food state.
 */
export function rulesOf(S = {}) {
  const a = S.food?.planAnswers || {}, r = S.food?.restrict || {};
  return { diet: r.diet || a.diet || 'all', avoid: [...new Set([...(a.avoid || []), ...(r.avoid || [])])], noTags: [...new Set([...(a.noTags || []), ...(r.noTags || [])])], showNonHalal: S.food?.showNonHalal === true };
}
export function refAllowed(ref, rules = {}) {
  // Halal by default (23 Dec 2026): a pork or alcohol item is never suggested unless the member switched
  // "Show non-halal foods" on (rules.showNonHalal). Checked first, so it holds for people with no other rule.
  if (rules.showNonHalal !== true && ref && nonHalal(N.lookup(ref)?.name, ref)) return false;
  const keep = [...dietRule(rules.diet), ...(rules.avoid || []), ...(rules.noTags || [])];
  if (!keep.length) return true;
  // A scanned product's label lists allergens only: it can't show that a food has no meat or honey in it.
  if (ref?.t === 'bc' && keep.some(t => !LABEL_TAGS.includes(t))) return false;
  const tags = tagsOfRef(ref);
  if (!tags) return false;
  return !keep.some(t => tags.includes(t));
}
export const LIKES = {
  breakfast: ['paratha', 'eggs', 'roti', 'bread', 'peanutButter', 'chai', 'oats', 'cornflakes', 'greekYogurt', 'lassi', 'avocado'],
  main: ['chicken', 'bbq', 'karahi', 'chickenSalan', 'kebabs', 'qeema', 'beef', 'mutton', 'fish', 'salmon', 'daal', 'cholay', 'rajma', 'sabzi', 'paneer', 'tofu', 'soya', 'roti', 'rice', 'biryani', 'salad', 'dahi'],
  snack: ['fruit', 'nuts', 'peanutButter', 'eggs', 'greekYogurt', 'chanaChaat', 'chai', 'lassi', 'whey', 'berries', 'sweet'],
};
// What each chip means in foods.
export const LIKE_FOODS = {
  eggs: ['andaFry', 'eggs', 'boiledEgg'], paratha: ['paratha', 'alooParatha'], roti: ['roti'], // the thin phulka is no longer planned: a home chapati is the 80 g roti (QK, 13 Dec 2026)
  chicken: ['chicken', 'chickenTikka'], bbq: ['chickenTikka', 'chickenTikkaChest', 'chickenBoti', 'seekhKebab', 'reshmiKebab'], karahi: ['chickenKarahi', 'muttonKarahi'],
  qeema: ['qeema', 'chickenQeema'], kebabs: ['seekhKebab', 'reshmiKebab', 'shamiKebab'], fruit: ['banana', 'apple', 'orange', 'guava', 'dates'], lassi: ['lassi', 'sweetLassi'],
  greekYogurt: ['greekYogurt', 'dahi'], dahi: ['dahi', 'raita'], daal: ['daal', 'daalMoong', 'daalOil'], paneer: ['paneer', 'palakPaneer'], sweet: ['mithai', 'kheer'],
};
/** The food the client ticked that an option is built on ("Chicken qeema" and "Qeema" are both the keema pick). */
export function familyOf(opt) {
  const id = opt?.items?.[0]?.id; if (!id) return opt?.title;
  return Object.keys(LIKE_FOODS).find(k => LIKE_FOODS[k].includes(id)) || id;
}
export const DEFAULT_ANSWERS = {
  diet: 'all', meals: 4, avoid: [],
  likes: { breakfast: ['paratha', 'eggs', 'roti', 'bread', 'peanutButter', 'chai'], main: ['chicken', 'bbq', 'karahi', 'daal', 'roti', 'rice', 'salad', 'dahi'], snack: ['fruit', 'nuts', 'chai'] },
};

const SPLITS = {
  3: [['Breakfast', 0.3], ['Lunch', 0.35], ['Dinner', 0.35]],
  4: [['Breakfast', 0.25], ['Lunch', 0.3], ['Snack', 0.15], ['Dinner', 0.3]],
  5: [['Breakfast', 0.2], ['Morning snack', 0.1], ['Lunch', 0.3], ['Evening snack', 0.1], ['Dinner', 0.3]],
};

// ---- Where they shop, and budget (2026-11-30) ----
// A plan must use food the client can find and afford. `where` is where they buy food; `budget: 'tight'` keeps to
// everyday staples. A food on these lists is used only when the client picked it themselves.
// The lists are the app's working judgement, not a price survey: the owner should confirm them for Pakistan.
export const WHERE = [{ id: 'pk', label: 'Pakistan' }, { id: 'ae', label: 'UAE' }, { id: 'gulf', label: 'Saudi Arabia, Qatar or the Gulf' }, { id: 'uk', label: 'UK or Europe' }, { id: 'na', label: 'USA or Canada' }, { id: 'other', label: 'Somewhere else' }];
/** Extra foods offered from the start where shops carry them (everywhere but Pakistan), when there is no budget limit. */
// Kept short on purpose: a meal shows at most 3 options, so every extra pre-ticked food pushes out one the client chose.
// Avocado, oats and Greek yoghurt stay as chips they can tick.
export const WIDER = Object.freeze({ breakfast: [], main: ['salmon'], snack: ['berries'] });
export const BUDGETS = [{ id: 'normal', label: 'No limit' }, { id: 'tight', label: 'Keep it affordable' }];
/** chip → foods it stands for. rare: hard to find in ordinary shops there. costly: a lot of money for what it gives. */
export const LOCAL = Object.freeze({
  rare: { pk: { greekYogurt: ['greekYogurt'], tofu: ['tofu'], salmon: ['salmon'], avocado: ['avocado'], berries: ['berries'], soya: ['soya'] } },
  costly: { whey: ['whey'], nuts: ['nuts'], peanutButter: ['peanutButter'], mutton: ['mutton', 'muttonKarahi'], greekYogurt: ['greekYogurt'], tofu: ['tofu'], salmon: ['salmon'], avocado: ['avocado'], berries: ['berries'] },
});
// Soya stays in for vegetarians everywhere: it is their everyday protein in Pakistan too.
const limitedChips = a => { const c = { ...(LOCAL.rare[a?.where] || {}), ...(a?.budget === 'tight' ? LOCAL.costly : {}) }; if (VEG_DIETS.includes(a?.diet)) delete c.soya; return c; };
/** Foods left out for this person: on a list for where they shop or their budget, and not picked by them. */
export function leftOut(a) {
  const out = new Set(), liked = new Set(Object.values(a?.likes || {}).flat());
  for (const [chip, foods] of Object.entries(limitedChips(a))) if (!liked.has(chip)) foods.forEach(f => out.add(f));
  return out;
}
/** Starting answers for someone: the usual defaults without the foods that are rare or costly for them. */
export function localise(a) {
  const chips = Object.keys(limitedChips(a)), b = structuredClone(a);
  for (const k of Object.keys(b.likes || {})) b.likes[k] = b.likes[k].filter(id => !chips.includes(id));
  // Abroad with no budget limit: start with more variety.
  if (b.where && b.where !== 'pk' && b.budget !== 'tight') for (const [k, ids] of Object.entries(WIDER)) for (const id of ids) if (b.likes[k] && !b.likes[k].includes(id)) b.likes[k].push(id);
  return b;
}
/** Where someone most likely shops, from the phone's time zone (they can change it). */
export const whereFromZone = tz => (/^Asia\/Karachi$/.test(tz || '') ? 'pk' : /^Asia\/Dubai$/.test(tz || '') ? 'ae' : /^Asia\/(Riyadh|Qatar|Kuwait|Bahrain|Muscat)$/.test(tz || '') ? 'gulf' : /^Europe\//.test(tz || '') ? 'uk' : /^America\//.test(tz || '') ? 'na' : 'other');

/** Plan foods the client said they don't eat, from their "don't eat" list (keys like "dish:anda_fry"). No whole eggs
 *  at all means no egg whites either (QK's phone, 2026-11-30: "I don't eat eggs", and the plan still had eggs). */
export function refuseFrom(keys = []) {
  const k = new Set(keys), out = Object.keys(FOODS).filter(id => k.has(`${FOODS[id].ref.t}:${FOODS[id].ref.id}`));
  if (['andaFry', 'eggs', 'boiledEgg'].every(id => out.includes(id))) out.push('eggWhites');
  return [...new Set(out)];
}
export function allowed(food, a) {
  const t = food.tags, d = a.diet || 'all';
  if (a.showNonHalal !== true && nonHalal(food.name, food.ref)) return false; // halal by default (js/halal.js)
  if (leftOut(a).has(food.id)) return false;
  if ((a.refuse || []).includes(food.id)) return false; // they said they don't eat it
  if ((a.noTags || []).some(x => food.tags.includes(x))) return false; // a whole kind they said no to (all chicken)
  if ((a.avoid || []).some(x => t.includes(x))) return false;
  if (dietRule(d).some(x => t.includes(x))) return false; // an unknown diet keeps out what vegan does
  if (food.sub && FOODS[food.sub] && allowed(FOODS[food.sub], a)) return false; // a stand-in only when the usual food is out
  return true;
}

// Templates. Each slot lists candidate foods in order of preference.
//   key: true  → the template is only offered when the client likes one of these (it defines the meal)
//   opt: true  → leave the slot out if nothing in it is allowed
//   fixed: true → a set amount (chai, salad), counted but not resized
//   boost: true → may be 0; added only when the meal is short of protein
const FRUIT = ['banana', 'apple', 'orange', 'guava', 'dates'];
const CHAI = { foods: ['chai'], fixed: true, liked: true, opt: true };
const SIDE = { foods: ['salad', 'sabzi'], fixed: true, opt: true, rot: true };
const TEMPLATES = {
  breakfast: [
    { name: 'Paratha and anda', slots: [{ foods: ['paratha', 'alooParatha'], key: true }, { foods: ['andaFry', 'eggs'] }, { foods: ['eggWhites'], boost: true, opt: true }, CHAI] },
    { name: 'Anda and roti', slots: [{ foods: ['andaFry', 'eggs', 'boiledEgg'], key: true }, { foods: ['roti', 'paratha'] }, { foods: ['eggWhites'], boost: true, opt: true }, CHAI] },
    { name: 'Bread, peanut butter and eggs', slots: [{ foods: ['bread'], key: true }, { foods: ['peanutButter'], liked: true, opt: true }, { foods: ['boiledEgg', 'andaFry', 'eggs'] }, { foods: ['eggWhites'], boost: true, opt: true }, CHAI] },
    { name: 'Avocado toast', slots: [{ foods: ['avocado'], key: true }, { foods: ['bread'] }, { foods: ['boiledEgg', 'eggWhites', 'greekYogurt', 'milk'], boost: true, opt: true }] },
    { name: 'Peanut butter toast', slots: [{ foods: ['peanutButter'], key: true }, { foods: ['bread'] }, { foods: ['boiledEgg', 'eggWhites', 'greekYogurt', 'milk'], boost: true, opt: true }, { foods: ['banana'], opt: true }, CHAI] },
    { name: 'Oats bowl', slots: [{ foods: ['oats'], key: true }, { foods: ['milk'], opt: true }, { foods: ['banana', 'dates', 'apple'] }, { foods: ['whey', 'greekYogurt', 'eggWhites'], boost: true, opt: true }, { foods: ['nuts', 'peanutButter'], opt: true }] },
    { name: 'Cereal and milk', slots: [{ foods: ['cornflakes'], key: true }, { foods: ['milk'] }, { foods: ['banana', 'apple'] }, { foods: ['boiledEgg', 'whey', 'greekYogurt'], boost: true, opt: true }] },
    { name: 'Dahi bowl', slots: [{ foods: ['greekYogurt', 'dahi'], key: true }, { foods: FRUIT }, { foods: ['oats', 'cornflakes'], opt: true }, { foods: ['nuts', 'peanutButter'], opt: true }] },
    { name: 'Lassi and paratha', slots: [{ foods: ['lassi', 'sweetLassi'], key: true, fixed: true }, { foods: ['paratha', 'roti'] }, { foods: ['andaFry', 'boiledEgg'], boost: true, opt: true }] },
    // Plant breakfasts (14 Dec 2026 5/5 work (food)): offered when the client (or the protein top-up) picks them.
    { name: 'Besan chilla', slots: [{ foods: ['besanChilla'], key: true }, { foods: ['tofu', 'boiledEgg', 'greekYogurt', 'soya'], boost: true, opt: true }, { foods: FRUIT, opt: true }, CHAI] },
    { name: 'Tofu bhurji and roti', slots: [{ foods: ['tofu'], key: true }, { foods: ['roti', 'bread', 'paratha'] }, CHAI] },
  ],
  main: [
    // One template per protein; the carb alternates between the client's choices.
    ...['chickenTikka', 'chickenTikkaChest', 'chicken', 'chickenKarahi', 'chickenBoti', 'seekhKebab', 'reshmiKebab', 'chickenSalan', 'muttonKarahi', 'qeema', 'chickenQeema', 'shamiKebab', 'fish', 'salmon', 'beef', 'mutton', 'paneer', 'tofu', 'soya', 'palakPaneer'].map(p => ({
      name: FOODS[p].name.replace(/ \(.*\)$/, ''), slots: [{ foods: [p], key: true }, { foods: ['roti', 'rice'], carb: true }, SIDE, { foods: ['raita', 'dahi'], liked: true, opt: true }, { foods: ['chicken', 'eggWhites', 'soya', 'tofu', 'greekYogurt'], boost: true, opt: true }],
    })),
    { name: 'Biryani day', slots: [{ foods: ['biryani'], key: true }, { foods: ['raita'], fixed: true, opt: true }, { foods: ['salad'], fixed: true, opt: true }, { foods: ['chickenTikka', 'chicken'], boost: true, opt: true }] },
    ...['daal', 'cholay', 'rajma', 'daalMoong', 'daalOil'].map(p => ({
      name: FOODS[p].name.replace(/ \(.*\)$/, ''), slots: [{ foods: [p], key: true }, { foods: ['roti', 'rice'], carb: true }, { foods: ['chicken', 'boiledEgg', 'soya', 'paneer', 'tofu', 'greekYogurt', 'dahi'], boost: true, opt: true }, SIDE],
    })),
    { name: 'Sabzi with protein', slots: [{ foods: ['sabzi'], key: true, fixed: true }, { foods: ['roti'], carb: true }, { foods: ['chicken', 'chickenTikka', 'boiledEgg', 'paneer', 'tofu', 'soya', 'greekYogurt'] }, { foods: ['raita', 'dahi'], liked: true, opt: true }] },
  ],
  snack: [
    { name: 'Fruit and nuts', slots: [{ foods: FRUIT, key: true }, { foods: ['nuts', 'peanutButter'], opt: true }, { foods: ['greekYogurt', 'whey', 'boiledEgg', 'eggWhites', 'roastedChana'], boost: true, opt: true }] },
    { name: 'Chai and nuts', slots: [{ foods: ['chai'], key: true, fixed: true }, { foods: ['nuts', 'dates'] }, { foods: ['boiledEgg', 'greekYogurt', 'whey', 'roastedChana'], boost: true, opt: true }] },
    { name: 'Roasted chana', slots: [{ foods: ['roastedChana'], key: true }, { foods: FRUIT, opt: true }] },
    { name: 'Boiled eggs and fruit', slots: [{ foods: ['boiledEgg'], key: true }, { foods: FRUIT }] },
    { name: 'Chana chaat', slots: [{ foods: ['chanaChaat'], key: true }, { foods: ['boiledEgg', 'greekYogurt'], boost: true, opt: true }] },
    { name: 'Peanut butter toast', slots: [{ foods: ['peanutButter'], key: true }, { foods: ['bread'], opt: true }, { foods: ['banana'], opt: true }] },
    { name: 'Yogurt and berries', slots: [{ foods: ['berries'], key: true }, { foods: ['greekYogurt', 'dahi'] }, { foods: ['nuts', 'oats'], opt: true }] },
    { name: 'Dahi and fruit', slots: [{ foods: ['greekYogurt', 'dahi'], key: true }, { foods: FRUIT }, { foods: ['nuts'], opt: true }] },
    { name: 'Lassi', slots: [{ foods: ['lassi', 'sweetLassi'], key: true, fixed: true }, { foods: FRUIT, opt: true }, { foods: ['nuts'], opt: true }] },
    { name: 'Something sweet', slots: [{ foods: ['mithai', 'kheer'], key: true, fixed: true }, { foods: ['nuts'], opt: true }, { foods: ['greekYogurt', 'whey', 'boiledEgg'], boost: true, opt: true }] },
    { name: 'Protein shake', slots: [{ foods: ['whey'], key: true }, { foods: ['milk'], opt: true }, { foods: ['banana', 'dates'], opt: true }, { foods: ['peanutButter', 'nuts', 'oats'], opt: true, boost: true }] },
  ],
};

// Nutrition of one unit of a food (1 g, 1 egg, 1 roti, 1 katori), cooked at home.
const unitCache = {};
export function perUnit(id) {
  if (unitCache[id]) return unitCache[id];
  const fd = FOODS[id];
  const e = fd.ref.t === 'dish' ? N.estimate(fd.ref, { servings: 1, style: 'home', styleKnown: true, size: fd.size || 'm' }) : N.estimate(fd.ref, { grams: fd.per });
  return (unitCache[id] = { kcal: e.kcal, protein: e.protein, carbs: e.carbs, fat: e.fat });
}
export const optsFor = (id, amount) => FOODS[id].ref.t === 'dish'
  ? { servings: amount, style: 'home', styleKnown: true, size: FOODS[id].size || 'm' }
  : { grams: Math.round(amount * FOODS[id].per) };

const KEYS = ['kcal', 'protein', 'carbs', 'fat'];
const W = { kcal: 3, protein: 3, carbs: 1, fat: 1.5 };
const sum = items => items.reduce((s, it) => { const u = perUnit(it.id); for (const k of KEYS) s[k] += u[k] * it.amount; return s; }, { kcal: 0, protein: 0, carbs: 0, fat: 0 });
// A little over on protein is fine (it's the hardest target to reach); under on calories or protein is not.
const err = (tot, T) => KEYS.reduce((e, k) => {
  const d = (tot[k] - T[k]) / Math.max(T[k], k === 'kcal' ? 100 : 10);
  return e + W[k] * (k === 'protein' && d > 0 ? 0.2 : 1) * d ** 2;
}, 0);

// Discrete hill-climb over real portion steps. Few variables (≤5), so this finds the best grid point quickly.
export function solve(items, T) {
  const vars = items.filter(it => !it.fixed);
  const lo = it => (it.boost ? 0 : FOODS[it.id].min), hi = it => FOODS[it.id].max;
  const run = start => {
    const xs = vars.map((it, i) => Math.min(hi(it), Math.max(lo(it), start[i])));
    const at = () => { vars.forEach((it, i) => { it.amount = xs[i]; }); return err(sum(items), T); };
    let best = at();
    for (let guard = 0; guard < 400; guard++) {
      let move = null;
      vars.forEach((it, i) => {
        const st = FOODS[it.id].step;
        for (const d of [st, -st, 2 * st, -2 * st]) {
          const v = +(xs[i] + d).toFixed(3);
          if (v < lo(it) - 1e-9 || v > hi(it) + 1e-9) continue;
          const old = xs[i]; xs[i] = v; const e = at(); xs[i] = old;
          if (e < best - 1e-9 && (!move || e < move.e)) move = { i, v, e };
        }
      });
      if (!move) break;
      xs[move.i] = move.v; best = move.e;
    }
    at();
    return { xs: [...xs], e: best };
  };
  const mid = it => { const st = FOODS[it.id].step; return lo(it) + Math.round((hi(it) - lo(it)) / 2 / st) * st; };
  const a = run(vars.map(lo)), b = run(vars.map(mid));
  const win = a.e <= b.e ? a : b;
  vars.forEach((it, i) => { it.amount = win.xs[i]; });
  return { total: sum(items), error: win.e };
}

const expand = ids => (ids || []).flatMap(id => LIKE_FOODS[id] || [id]);
const likedSet = a => new Set(expand([...(a.likes?.breakfast || []), ...(a.likes?.main || []), ...(a.likes?.snack || [])]));
const kindOf = name => /breakfast/i.test(name) ? 'breakfast' : /snack/i.test(name) ? 'snack' : 'main';

// Turn one template into concrete foods for this client, or null if it doesn't fit them.
const famOf = id => Object.keys(LIKE_FOODS).find(k => LIKE_FOODS[k].includes(id)) || id;
function fill(tpl, kind, a, turn, usedToday = null) {
  const likesHere = new Set(expand(a.likes?.[kind])), liked = likedSet(a);
  const items = [];
  for (const s of tpl.slots) {
    let pool = s.foods.filter(id => allowed(FOODS[id], a));
    if (s.key || s.liked) pool = pool.filter(id => (s.key ? likesHere : liked).has(id));
    if (s.carb) { const lc = pool.filter(id => liked.has(id)); if (lc.length) pool = lc; }
    else if (!s.key) { const lp = pool.filter(id => liked.has(id)); if (lp.length) pool = lp; }
    if (!pool.length) { if (s.opt) continue; return null; }
    // Not the same extra in every meal (QK, 13 Dec 2026: boiled eggs in both snacks): unused ones go first.
    if (usedToday && s.boost) pool = [...pool.filter(id => !usedToday.has(famOf(id))), ...pool.filter(id => usedToday.has(famOf(id)))];
    const id = pool[(s.key || s.carb || s.rot ? turn : 0) % pool.length];
    if (items.some(it => it.id === id)) continue;
    items.push({ id, amount: s.fixed ? 1 : FOODS[id].min, boost: !!s.boost, fixed: !!s.fixed });
    if (FOODS[id].cook && !items.some(it => it.id === 'oil')) items.push({ id: 'oil', amount: 1 });
  }
  return items.length ? items : null;
}

// Spoon, cup and piece sizes: 1 tbsp peanut butter 15 g, 1 tsp 5 g; 23 almonds weigh 28 g; 1 cup dry oats 80 g,
// 1 cup cooked rice 160 g, 1 cup 250 ml (USDA household measures, rounded).
const cups = x => { const c = Math.round(x * 4) / 4; return `about ${N.fmtN(c)} cup${c > 1 ? 's' : ''}`; };
const HOUSEHOLD = {
  peanutButter: g => (g % 15 === 0 ? `${g / 15} tbsp` : `${N.fmtN(g / 5)} tsp`),
  nuts: g => `about ${Math.round(g / 1.2)} almonds`,
  oats: g => cups(g / 80), rice: g => cups(g / 160), milk: ml => cups(ml / 250),
  dahi: g => cups(g / 245), greekYogurt: g => cups(g / 245),
};
/** "1 banana" + "Banana" is "1 banana": an amount that already names the food does not say it twice (31 Dec 2026). */
export function sayAmount(amount, name) {
  const a = String(amount || '').trim(), n = String(name || '').trim(), one = w => String(w || '').toLowerCase().replace(/[^a-z]/g, '').replace(/s$/, ''), [first, ...rest] = n.split(' ');
  if (!a || !one(first) || one(a.split(' ').pop()) !== one(first)) return `${a} ${n}`.trim();
  return [a, ...rest].join(' ');
}
function describe(it) {
  const fd = FOODS[it.id], a = it.amount;
  // Everyday measures first, grams beside them (QK, 13 Dec 2026: "most people don't know what 10 g is").
  const h = HOUSEHOLD[it.id]; if (h) return `${h(a)} (${Math.round(a)} ${fd.unit})`;
  if (fd.unit === 'g') return `${Math.round(a)} g${fd.dry ? ' dry' : fd.raw ? ' raw' : ''}${fd.yield ? ` (about ${Math.round(a * fd.yield / 5) * 5} g cooked)` : ''}`;
  if (fd.unit === 'ml') return `${Math.round(a)} ml`;
  const c = a * (fd.count || 1), n = N.fmtN(c), plural = c <= 1 || ['katori', 'tsp'].includes(fd.unit) ? fd.unit : fd.unit + 's'; // count: units in one serving (reshmi: 2 kebabs)
  // Grams next to every count (QK, 2026-12-04: "one plate can be 100 grams, so tell them grams"). Dishes: the weight as served.
  const per = gramsPerUnit(it.id), g = fd.unit === 'tsp' ? Math.round(a * per) : Math.round(a * per / 5) * 5;
  return `${n} ${plural}${g >= 5 ? ` (${fd.ref.t === 'dish' ? `about ${g} ${fd.unit === 'cup' ? 'ml' : 'g'}` : `${g} g`})` : ''}`;
}
/** Grams in one unit of a plan food: a dish's cooked serving, or the food's own grams per unit. */
function gramsPerUnit(id) {
  const fd = FOODS[id];
  if (fd.ref.t !== 'dish') return fd.per > 1 ? fd.per : 0;
  return N.estimate(fd.ref, { servings: 1, style: 'home', styleKnown: true, size: fd.size || 'm' })?.grams || 0;
}

/** Build the plan. a: questionnaire answers; T: N.targets(profile). seed rotates the options for "Make another". */
export const VEG_DIETS = ['veg', 'eggetarian', 'vegan'];
// Vegetarian protein sources per meal, strongest first (protein per 100 kcal).
export const MEAT_PROTEIN = Object.freeze({ breakfast: ['greekYogurt'], main: ['chicken', 'dahi', 'daal', 'cholay'], snack: ['greekYogurt', 'chanaChaat'] });
export const VEG_PROTEIN = Object.freeze({ breakfast: ['greekYogurt', 'oats', 'eggs'], main: ['soya', 'tofu', 'paneer', 'rajma', 'cholay', 'daal', 'dahi'], snack: ['greekYogurt', 'whey', 'chanaChaat'] });
// For people who eat no dairy (vegan, or a milk allergy): plant protein added on top when the day is short
// (14 Dec 2026 5/5 work (food)). Halal, desi and in ordinary shops; anything they are allergic to is still kept out.
export const PLANT_PROTEIN = Object.freeze({ breakfast: ['besanChilla', 'tofu'], main: ['soya', 'tofu', 'daal', 'cholay', 'rajma'], snack: ['roastedChana', 'chanaChaat'] });
/** For a meat-free week (answers.wide, js/weekplan.js): the plant mains they may eat join their own picks from the start,
 *  not only when protein is short, so there is something to turn through. Allergies, dislikes, shops and budget still decide. */
function wideMains(a) {
  const main = a.likes?.main || DEFAULT_ANSWERS.likes.main, extra = [...new Set([...VEG_PROTEIN.main, ...PLANT_PROTEIN.main, 'sabzi'])].filter(id => !main.includes(id) && !(id in limitedChips(a)));
  return { ...a, likes: { ...DEFAULT_ANSWERS.likes, ...(a.likes || {}), main: [...main, ...extra] } };
}
const noDairy = A => A.diet === 'vegan' || (A.avoid || []).includes('dairy') || !DIET_RULES[A.diet || 'all'];
/**
 * A diet plan. For vegetarians (and anyone whose picks leave the day under 90% of the protein target), the plan is
 * rebuilt with the higher-protein foods they are allowed to eat added to their picks (their own choices stay), and the
 * options in each meal are ordered by protein. `proteinBoost` lists what was added, so the app can say so.
 */
export function makePlan(a, T, seed = 0) {
  if (a?.wide) a = wideMains(a);
  const first = buildPlan(a, T, seed); if (!first) return first;
  const A = { ...DEFAULT_ANSWERS, ...a, likes: { ...DEFAULT_ANSWERS.likes, ...(a?.likes || {}) } }, veg = VEG_DIETS.includes(A.diet);
  if (!veg && first.day.protein >= 0.9 * T.protein) return vary(first);
  const added = [], likes = {};
  for (const k of Object.keys(LIKES)) {
    const extra = [...new Set([...((veg ? VEG_PROTEIN : MEAT_PROTEIN)[k] || []), ...(noDairy(A) ? PLANT_PROTEIN[k] : [])])].filter(id => !A.likes[k].includes(id) && !(id in limitedChips(A)) && (veg || id !== 'eggs') && (LIKE_FOODS[id] || [id]).some(fid => FOODS[fid] && allowed(FOODS[fid], A)));
    likes[k] = [...A.likes[k], ...extra]; added.push(...extra);
  }
  if (!added.length) return vary(veg ? byProtein(first) : first);
  const better = buildPlan({ ...A, likes, boosted: added }, T, seed);
  // Vegetarian plans are shown ordered by protein (byProtein), so compare them that way: before, the protein-ordered
  // better plan was judged by its unordered first options and often thrown away (14 Dec 2026 5/5 work (food)).
  if (veg && better) { byProtein(first); byProtein(better); first.day = dayTotal(first); better.day = dayTotal(better); }
  // More protein doesn't win at any cost: a plan more than 10% over the calories when the first wasn't would undo a cut
  // (domaintrain, 10 Dec 2026). The first plan then says plainly that protein is short.
  const over = p => p.day.kcal > T.kcal * 1.1;
  if (!better || better.day.protein <= first.day.protein || (over(better) && !over(first))) return vary(veg ? byProtein(first) : first);
  better.proteinBoost = [...new Set(added)];
  return vary(byProtein(better));
}
/** Each meal's options, the one closest to the meal's protein target first (stable for ties). */
const fits = (o, m) => Math.abs(o.total.kcal - m.target.kcal) <= 0.1 * Math.max(m.target.kcal, 1);
const SIDES = ['oil', 'chai', 'salad', 'sabzi', 'raita', 'roti', 'chapati', 'rice'];
/** Variety across the day (QK's phone, 2026-12-05: morning and evening snack were both chana chaat and eggs). Meal by
 *  meal, the option repeating least of what earlier meals lead with moves up: the same leading food counts most, the
 *  same meal again counts too. Ties keep the order they had. Runs last, after the protein ordering. */
export function vary(plan) {
  if (!plan) return plan;
  const used = new Set(), titles = new Set();
  const ids = o => o.items.filter(i => !SIDES.includes(i.id) && !/^Extra: /.test(i.name)).map(i => familyOf({ items: [i] }));
  const extras = o => o.items.filter(i => ['andaFry', 'eggs', 'boiledEgg'].includes(i.id)).map(i => famOf(i.id));
  const rep = o => (used.has(ids(o)[0]) ? 3 : 0) + (titles.has(o.title) ? 2 : 0) + (extras(o).some(f => used.has(f)) ? 1 : 0); // the leading food, the meal, then a repeated extra; a shared banana doesn't count
  for (const m of plan.meals) {
    const os = m.options; if (!os?.length) continue;
    let i = 0; os.forEach((o, k) => { if (rep(o) < rep(os[i]) && (fits(o, m) || !fits(os[0], m))) i = k; });
    if (i > 0) os.unshift(...os.splice(i, 1));
    ids(os[0]).forEach(f => used.add(f)); extras(os[0]).forEach(f => used.add(f)); titles.add(os[0].title);
  }
  plan.day = dayTotal(plan);
  // Reordering changes the day's totals, so the "can't reach the target" note is worked out again (domaintrain, 2026-12-10).
  if (plan.target) plan.short = shortOf(plan.day, plan.target);
  return plan;
}
/** The day's totals from each meal's first option (an eaten-out meal counts its budget). */
const dayTotal = plan => plan.meals.reduce((d, m) => { const o = m.options[0]; if (o) for (const k of KEYS) d[k] += o.total[k]; else if (m.out) for (const k of KEYS) d[k] += m.target[k]; return d; }, { kcal: 0, protein: 0, carbs: 0, fat: 0 });
const shortOf = (day, T) => (day.kcal < T.kcal * 0.9 ? 'kcal' : day.protein < T.protein * 0.85 ? 'protein' : null);
/** Each meal's options, the one closest to the meal's protein target first; foods the app added for protein don't
 *  lead over the client's own picks (stable for ties). */
function byProtein(plan) {
  // Vegetarians: options within 3 g of the meal's protein count as level, and the one with fewer calories leads, so a
  // bigger bowl of daal doesn't beat paneer or tofu at the same protein (domaintrain, 10 Dec 2026).
  const veg = VEG_DIETS.includes(plan.answers?.diet);
  // Level on protein: the more concentrated source (soya, tofu, paneer) leads over daal.
  const strong = o => { const i = VEG_PROTEIN.main.indexOf(o.items[0]?.id); return i < 0 ? 99 : i; };
  const gap = (o, m) => { const d = Math.abs(o.total.protein - m.target.protein); return veg ? Math.floor(d / 3) : d; };
  for (const m of plan.meals) { const own = o => veg || (fits(o, m) && !(plan.answers?.boosted || []).includes(familyOf(o))); m.options = m.options.map((o, i) => ({ o, i })).sort((x, y) => (own(y.o) - own(x.o)) || (gap(x.o, m) - gap(y.o, m)) || (veg ? strong(x.o) - strong(y.o) : 0) || (veg ? x.o.total.kcal - y.o.total.kcal : 0) || (x.i - y.i)).map(x => x.o); }
  return plan;
}
function buildPlan(a, T, seed = 0) {
  if (!T) return null;
  a = { ...DEFAULT_ANSWERS, ...a, likes: { ...DEFAULT_ANSWERS.likes, ...(a?.likes || {}) } };
  // Chana chaat ticked for breakfast (before it moved): it goes to snacks.
  if (a.likes.breakfast.includes('chanaChaat')) a.likes = { ...a.likes, breakfast: a.likes.breakfast.filter(x => x !== 'chanaChaat'), snack: [...new Set([...(a.likes.snack || []), 'chanaChaat'])] };
  const split = SPLITS[a.meals] || SPLITS[4];
  let mainTurn = seed, lastMain = null;
  const usedToday = new Set(); // families (eggs, chicken…) the earlier meals of the day already lead with or add
  const meals = split.map(([name, share], mi) => {
    // a.shape (optional): this day's own share of each macro per meal (eating out, or food timed around training).
    const sh = a.shape?.[mi], kind = kindOf(name), target = Object.fromEntries(KEYS.map(k => [k, T[k] * (sh ? sh[k] : share)]));
    if (sh?.out) return { name, share: sh.kcal, target, options: [], out: sh.out }; // eaten out: a budget, not a recipe
    // Foods they named ("I like lobia, chicken, sweets") lead: meal ideas built around them come first, taking turns so
    // lunch and dinner don't repeat; the rest follow as usual.
    const pref = new Set(expand(a.prefer || [])), named = t => t.slots.some(x => x.key && x.foods.some(f => pref.has(f)));
    const tpls = pref.size ? [...TEMPLATES[kind].filter(named), ...TEMPLATES[kind].filter(t => !named(t))] : TEMPLATES[kind], nPref = pref.size ? TEMPLATES[kind].filter(named).length : 0;
    const options = [], seen = new Set();
    // Lunch and dinner take turns through the proteins so they don't repeat. If nothing the client ticked fits this
    // meal (e.g. they avoid gluten and only ticked paratha and roti), try again with everything they're allowed to eat.
    const turns = kind === 'main' ? 3 : 2;
    for (const aa of [a, { ...a, likes: { ...a.likes, [kind]: LIKES[kind].filter(id => a.likes[kind].includes(id) || !(id in limitedChips(a))) } }]) {
    if (options.length) break;
    // Main meals look at up to six candidates so the three kept can lead with different foods (domaintrain, 10 Dec 2026:
    // dinner was sometimes three kinds of BBQ, so it couldn't avoid repeating lunch).
    // No-dairy plans topped up with plant protein look further too, so a besan chilla or roasted chana option is
    // reached before three dairy-free options of lower protein fill the meal (14 Dec 2026 5/5 work (food)).
    // a.wide (the week planner, meat-free diets): every main dish that fits, so the week has more than three to turn through.
    const want = a.wide && kind === 'main' ? 24 : kind === 'main' || (a.boosted?.length && noDairy(a)) ? 6 : 3;
    for (let t = 0; t < turns && options.length < want; t++) {
      for (let k = 0; k < tpls.length && options.length < want; k++) {
        const off = seed + (kind === 'main' ? mainTurn : mi), tpl = k < nPref ? tpls[(k + off) % nPref] : tpls[nPref + (k - nPref + off) % (tpls.length - nPref || 1)];
        const items = fill(tpl, kind, aa, t + seed + mi, usedToday);
        if (!items) continue;
        const sig = items.map(i => i.id).sort().join('+');
        if (seen.has(sig)) continue;
        seen.add(sig);
        const { total, error } = solve(items, target);
        const cooks = items.some(i => i.amount > 0 && FOODS[i.id].cook);
        const kept = items.filter(i => i.amount > 0 && (i.id !== 'oil' || cooks));
        options.push({
          // 14 Dec 2026 (3-year study pilot): a title naming nuts when the plan keeps nuts out (allergy or dislike) read as
          // if they were in the meal. The items were already nut-free; now the title is too.
          title: titleFor(tpl.name, kept), named: pref.size ? named(tpl) : false,
          items: kept.map(it => ({ id: it.id, amount: it.amount, name: (it.boost && !['eggWhites', 'whey'].includes(it.id) ? 'Extra: ' : '') + FOODS[it.id].name, amountLabel: describe(it), ref: FOODS[it.id].ref, opts: optsFor(it.id, it.amount), ...Object.fromEntries(KEYS.map(k => [k, perUnit(it.id)[k] * it.amount])) })),
          total, error,
        });
      }
    }
    }
    // The closest fit leads; the others stay as swaps of about the same size.
    // Foods they named stay first (then the closest fit).
    const own = o => !(a.boosted || []).includes(familyOf(o));
    options.sort((x, y) => (y.named - x.named) || (own(y) - own(x)) || x.error - y.error);
    // A swap that can't get within 15% of the meal (e.g. one whole tikka piece in a small cutting lunch) is dropped
    // when there are better ones: every option of a meal should be about the same size.
    const off = o => Math.abs(o.total.kcal - target.kcal) / Math.max(target.kcal, 1);
    // A named food gets more room (30%): a small sweet won't match a snack's size exactly.
    for (let i = options.length - 1; i > 0; i--) if (off(options[i]) > (options[i].named ? 0.3 : 0.15)) options.splice(i, 1);
    // Keep three: the best fit, then the best of each food not yet shown, then the rest.
    if (options.length > 3) {
      const keep = [options[0]], fams = new Set([familyOf(options[0])]);
      for (const o of options.slice(1)) if (keep.length < 3 && !fams.has(familyOf(o))) { keep.push(o); fams.add(familyOf(o)); }
      for (const o of options.slice(1)) if (keep.length < 3 && !keep.includes(o)) keep.push(o);
      if (a.wide && kind === 'main') for (const o of options) if (!keep.some(x => x.title === o.title)) keep.push(o);
      options.splice(0, options.length, ...keep);
    }
    // Day to day, the lead of a main meal takes turns among the options that fit about as well (within 10% of the meal),
    // so a week of plans isn't chicken breast every lunch (domaintrain, 10 Dec 2026).
    if (kind === 'main' && options.length > 1) {
      const same = o => o.named === options[0].named && own(o) === own(options[0]) && off(o) <= 0.1;
      const close = options.filter(same); if (close.length > 1) { const lead = close[(seed + mi) % close.length]; options.unshift(...options.splice(options.indexOf(lead), 1)); }
    }
    // Dinner doesn't open with the same meal as lunch.
    // Lunch and dinner lead with different dishes (QK ticked keema and chane and got chane twice).
    if (kind === 'main' && lastMain && familyOf(options[0]) === lastMain) { const i = options.findIndex(o => familyOf(o) !== lastMain); if (i > 0) options.unshift(...options.splice(i, 1)); }
    if (kind === 'main') { mainTurn += 2; lastMain = familyOf(options[0]); }
    for (const it of options[0]?.items || []) if (['andaFry', 'eggs', 'boiledEgg'].includes(it.id)) usedToday.add(famOf(it.id)); // eggs only: other extras may repeat so protein is not lost
    return { name, share, target, options };
  });
  const day = meals.reduce((s, m) => { const o = m.options[0]; if (o) for (const k of KEYS) s[k] += o.total[k]; else if (m.out) for (const k of KEYS) s[k] += m.target[k]; return s; }, { kcal: 0, protein: 0, carbs: 0, fat: 0 });
  // Honest about a plan that can't reach the target with what the client eats (shown in the app and to QK).
  const short = shortOf(day, T);
  return { at: Date.now(), seed, answers: a, target: { kcal: T.kcal, protein: T.protein, carbs: T.carbs, fat: T.fat }, meals, day, short };
}

/** How close the plan is to the targets, in percent: { kcal: -2, protein: +1, … }. */
/** The meal names and usual shares for a number of meals a day (for day shapes). */
export const splitFor = meals => (SPLITS[meals] || SPLITS[4]).map(([name, share]) => ({ name, share }));
export const planGap = plan => Object.fromEntries(KEYS.map(k => [k, Math.round((plan.day[k] - plan.target[k]) / plan.target[k] * 100)]));

// Short names for the questionnaire chips.
export const LIKE_LABELS = {
  paratha: 'Paratha', eggs: 'Anda (eggs)', roti: 'Roti', bread: 'Bread / toast', peanutButter: 'Peanut butter', chai: 'Chai',
  oats: 'Oats', cornflakes: 'Cereal', greekYogurt: 'Dahi / yogurt', chanaChaat: 'Chana chaat', lassi: 'Lassi',
  chicken: 'Chicken', bbq: 'BBQ (tikka, boti, seekh)', karahi: 'Karahi', chickenSalan: 'Chicken salan', kebabs: 'Kebabs',
  qeema: 'Qeema', beef: 'Beef', mutton: 'Mutton', fish: 'Fish', salmon: 'Salmon', avocado: 'Avocado', berries: 'Berries', daal: 'Daal', cholay: 'Cholay', rajma: 'Rajma / lobia', sabzi: 'Sabzi', paneer: 'Paneer', tofu: 'Tofu', soya: 'Soya chunks',
  rice: 'Chawal (rice)', biryani: 'Biryani', salad: 'Salad', dahi: 'Raita / dahi', fruit: 'Fruit', nuts: 'Dry fruit / nuts', whey: 'Whey shake',
  banana: 'Banana', apple: 'Apple', guava: 'Guava', dates: 'Dates', sweet: 'Something sweet (small)',
};

/* ---------- Measured recipes inside a plan (brief 02 section 5, 25 Dec 2026; js/recipe-ref.js) ----------
 * A plan item may be a recipe that came from a share: { id: 'rx:<rid>@<ver>', amount: servings, rx: <reference> }.
 * It is never trusted as written. The reference must check (known ingredients, finite weights, a serving count, an
 * intact fingerprint) and its numbers and allergy tags are worked out again here from the food table. If it does not
 * check, the WHOLE option is dropped: a recipe meal never survives as its side dishes alone, as an empty meal or as
 * a meal with no calories. */
export const isRecipeItem = it => typeof it?.id === 'string' && it.id.startsWith(RX);
/** A recipe plan item rebuilt from its reference, or null when it does not check. */
export function recipeItem(it) {
  const r = it?.rx, amount = it?.amount;
  if (!checkRecipeRef(r) || it.id !== refId(r) || typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0 || amount > MAX_SERVINGS_EATEN) return null;
  const per = recipeTotals(r)?.perServing; if (!per || !(per.kcal > 0)) return null;
  return { id: it.id, amount, rx: r, name: r.name, amountLabel: `${N.fmtN(amount)} serving${amount > 1 ? 's' : ''}`, ref: { t: 'bc', id: productCode(r) }, opts: { servings: amount },
    tags: tagsOfIngredients(r.ings) || [], ...Object.fromEntries(KEYS.map(k => [k, per[k] * amount])) };
}
/** May this recipe be suggested under these rules ({ diet, avoid, noTags, showNonHalal })? Every ingredient is checked;
 *  fails closed. This never means the recipe is allergy-safe or halal. */
export function recipeAllowed(r, rules = {}) {
  if (!checkRecipeRef(r)) return false;
  if (rules.showNonHalal !== true && (nonHalal(r.name) || r.ings.some(([id]) => nonHalal(N.ING[id]?.[0], { t: 'ing', id })))) return false;
  const keep = [...dietRule(rules.diet), ...(rules.avoid || []), ...(rules.noTags || [])];
  const tags = tagsOfIngredients(r.ings); if (!tags) return false;
  return !keep.some(t => tags.includes(t));
}
/** The solver's own error for a meal's totals against its target (the same weights solve() uses). */
export const planError = (total, T) => err(total, T);

/** After QK edits amounts or foods on the dashboard: recompute every food, option total and the day. */
export function retotal(plan) {
  const p = structuredClone(plan);
  for (const m of p.meals) {
    for (const o of m.options) {
      let broken = false;
      o.items = o.items.filter(it => isRecipeItem(it) || (FOODS[it.id] && it.amount > 0)).map(it => {
        if (isRecipeItem(it)) { const x = recipeItem(it); if (!x) broken = true; return x; }
        const amount = +it.amount, u = perUnit(it.id);
        return { ...it, amount, name: it.name || FOODS[it.id].name, amountLabel: describe({ id: it.id, amount }), ref: FOODS[it.id].ref, opts: optsFor(it.id, amount), ...Object.fromEntries(KEYS.map(k => [k, u[k] * amount])) };
      });
      if (broken) { o.items = []; o.dropped = true; continue; }
      o.total = Object.fromEntries(KEYS.map(k => [k, o.items.reduce((a, it) => a + it[k], 0)]));
    }
    if (m.options.some(o => o.dropped)) m.options = m.options.filter(o => !o.dropped);
  }
  p.day = p.meals.reduce((s, m) => { const o = m.options[0]; if (o) for (const k of KEYS) s[k] += o.total[k]; return s; }, { kcal: 0, protein: 0, carbs: 0, fat: 0 });
  return p;
}
/** Foods QK can add on the dashboard, alphabetical. */
export const FOOD_CHOICES = Object.values(FOODS).map(f => ({ id: f.id, name: f.name, unit: f.unit, step: f.step })).sort((a, b) => a.name.localeCompare(b.name));

/** A plan from somewhere we don't control (a client's profile, a coach's JSON): rebuilt from known foods only.
 *  Unknown food ids and non-numeric amounts are dropped, names come from FOODS, totals are recomputed. */
export function sanitizePlan(plan) {
  if (!plan || !Array.isArray(plan.meals)) return null;
  const num = v => Number.isFinite(v) ? v : 0;
  const meals = plan.meals.slice(0, 6).map(m => ({
    name: String(m?.name ?? '').slice(0, 40), share: num(m?.share),
    target: Object.fromEntries(KEYS.map(k => [k, num(m?.target?.[k])])),
    options: (Array.isArray(m?.options) ? m.options : []).slice(0, 3).map(o => ({ title: String(o?.title ?? '').slice(0, 60),
      items: (Array.isArray(o?.items) ? o.items : []).filter(it => isRecipeItem(it) || (FOODS[it?.id] && Number.isFinite(it.amount) && it.amount > 0 && it.amount <= 2000)).slice(0, 12)
        // A recipe item keeps only its id, amount and reference; retotal() checks the reference and drops the option if it fails.
        .map(it => (isRecipeItem(it) ? { id: it.id, amount: it.amount, rx: it.rx } : { id: it.id, amount: it.amount, name: (/^Extra: /.test(it.name || '') ? 'Extra: ' : '') + FOODS[it.id].name })) })),
  }));
  const t = plan.target || {};
  return { ...retotal({ meals }), target: Object.fromEntries(KEYS.map(k => [k, num(t[k])])), seed: num(plan.seed), at: num(plan.at), answers: plan.answers && typeof plan.answers === 'object' ? plan.answers : undefined };
}
