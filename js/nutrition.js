// Desi nutrition engine. Calories are COMPUTED from ingredients, never guessed.
//
// The problem with desi food in other apps: one database row for "chicken karahi" can't be right,
// because the same plate can be 280 or 480 kcal depending on how much oil went in and how much of
// the katori was meat rather than masala. So each dish here is a small recipe model:
//   meat (raw edible grams) + base ingredients (raw grams) + cooking fat (grams, by who cooked it)
// for one standard serving, with its cooked weight. The user (or the photo step) only answers what
// a person can actually tell: how much, who cooked it, mostly meat or mostly gravy, oil on top.
// Every estimate comes with a likely range, and says where the calories come from.
//
// Ingredient values per 100 g are rounded from USDA FoodData Central SR Legacy (public domain, CC0)
// unless noted. Fat per serving is a modelling assumption, checked against INDB home recipes
// (tests/nutrition.test.mjs). See SCIENCE.md, "Food", and docs/NUTRITION.md.
import { dailyBurnFromSteps } from './journey.js';
import { bmrSexTerm } from './person.js';
import { INDB } from './foods-indb.js';
import { rankHits, rewrites, SEARCH_FILLER, plainFood } from './foodrank.js';
import { skeleton, rawLev } from './fuzzy.js';
import { CHAINS, CHAIN_ITEMS } from './food-chains.js';
import * as NT from './nutrition-targets.js'; // 23 Dec 2026: training, age and condition rules for targets()
import { healthFlagsOf } from './health-profile.js';
import { eatenEntries } from './fooddays.js'; // the one list of food eaten (no imports of its own)
import { applyToTargets as applyPatternTargets } from './nutrition-patterns.js'; // extra energy from a signed condition pattern (none signed today)
import { referenceWeightKg, underRange } from './whtr.js';

// [kcal, protein, carbs, fat, fibre] per 100 g, raw unless noted.
export const ING = {
  atta: ['Whole wheat flour (atta)', 343, 10.3, 75.1, 1.9, 7.9], // 26 Dec 2026: protein and carbs from the Food Composition Table for Pakistan, fat and fibre from CoFID 11-895 (was USDA 340 / 13.2 / 72 / 2.5 / 10.7)
  maida: ['White flour (maida)', 364, 10.3, 76.3, 1.0, 2.7],
  suji: ['Semolina (suji)', 358, 10.6, 77.9, 1.6, 2.9], // 26 Dec 2026: CoFID 11-903 semolina (was USDA 360 / 12.7 / 72.8 / 1.1 / 3.9)
  makki: ['Maize flour (makki atta)', 362, 8.1, 76.9, 3.6, 7.3],
  rice: ['Rice, white/basmati, raw', 365, 7.1, 80, 0.7, 1.3],
  besan: ['Gram flour (besan)', 387, 22.4, 57.8, 6.7, 10.8],
  dalia: ['Broken wheat (dalia)', 342, 12.3, 75.9, 1.3, 12.5],
  vermicelli: ['Vermicelli (seviyan)', 360, 11, 75, 1.5, 3],
  masoor: ['Red lentils (masoor), dry', 352, 24.6, 63.4, 1.1, 10.7],
  moong: ['Mung lentils (moong), dry', 347, 23.9, 62.6, 1.2, 16.3],
  chanaDal: ['Split chickpeas (chana dal), dry', 360, 21, 60, 5.3, 11],
  mash: ['Black gram (mash/urad), dry', 341, 25.2, 59, 1.6, 18.3],
  kabuli: ['Chickpeas (kabuli chana), dry', 378, 20.5, 63, 6, 12.2],
  rajma: ['Kidney beans (rajma), dry', 333, 23.6, 60, 0.8, 15.2],
  chicken: ['Chicken, meat only, raw', 119, 21.4, 0, 3.1, 0],
  chickenBreast: ['Chicken breast, raw', 120, 22.5, 0, 2.6, 0],
  mutton: ['Mutton (goat), raw', 109, 20.6, 0, 2.3, 0],
  beef: ['Beef shank/chuck, lean and fat, raw', 170, 20, 0, 9.5, 0],
  beefMince: ['Beef mince (qeema), 15% fat, raw', 215, 18.6, 0, 15, 0],
  chickenMince: ['Chicken mince, raw', 143, 17.4, 0, 8.1, 0],
  fish: ['Fish, white (rohu, sole), raw', 100, 18, 0, 2.5, 0],
  egg: ['Egg, whole', 143, 12.6, 0.7, 9.5, 0],
  paneer: ['Paneer', 337, 24.2, 2.5, 25.6, 0], // 26 Dec 2026: mean of CoFID 12-495 and the Food Composition Table for Pakistan
  dahi: ['Yogurt (dahi), whole milk', 61, 3.5, 4.7, 3.3, 0],
  milk: ['Milk, whole', 61, 3.2, 4.8, 3.3, 0],
  cream: ['Cream (malai)', 340, 2.8, 2.9, 36, 0],
  khoya: ['Khoya', 421, 14.6, 20.5, 31.2, 0], // IFCT value
  onion: ['Onion', 40, 1.1, 9.3, 0.1, 1.7],
  tomato: ['Tomato', 18, 0.9, 3.9, 0.2, 1.2],
  potato: ['Potato', 77, 2, 17.5, 0.1, 2.2],
  spinach: ['Spinach (palak)', 23, 2.9, 3.6, 0.4, 2.2],
  sarson: ['Mustard greens (sarson)', 27, 2.9, 4.7, 0.4, 3.2],
  peas: ['Peas (matar)', 81, 5.4, 14.5, 0.4, 5.1],
  okra: ['Okra (bhindi)', 33, 1.9, 7.5, 0.2, 3.2],
  cauliflower: ['Cauliflower (gobhi)', 25, 1.9, 5, 0.3, 2],
  carrot: ['Carrot (gajar)', 41, 0.9, 9.6, 0.2, 2.8],
  capsicum: ['Capsicum (shimla mirch)', 20, 0.9, 4.6, 0.2, 1.7],
  cucumber: ['Cucumber (kheera)', 15, 0.7, 3.6, 0.1, 0.5],
  mixedVeg: ['Mixed vegetables', 35, 1.5, 7, 0.2, 2.5],
  spices: ['Ginger, garlic, chilli and masala', 150, 5, 25, 4, 8],
  sugar: ['Sugar', 387, 0, 100, 0, 0],
  nuts: ['Almonds and pistachios', 579, 21, 21.6, 49.9, 12.5],
  oil: ['Cooking oil', 884, 0, 0, 100, 0],
  ghee: ['Ghee', 876, 0.3, 0, 99.5, 0],
  butter: ['Butter (makhan)', 717, 0.9, 0.1, 81, 0],
  banana: ['Banana', 89, 1.1, 22.8, 0.3, 2.6],
  apple: ['Apple', 52, 0.3, 13.8, 0.2, 2.4],
  mango: ['Mango', 60, 0.8, 15, 0.4, 1.6],
  dates: ['Dates (khajoor)', 282, 2.5, 75, 0.4, 8],
  bread: ['White bread', 266, 8.9, 49, 3.3, 2.7],
  oats: ['Oats, dry', 379, 13.2, 67.7, 6.5, 10.1],
  whey: ['Whey protein powder', 400, 80, 8, 6, 0],
  chickenSkin: ['Chicken with skin (thigh/leg), raw', 221, 17.3, 0, 16.6, 0],
  bun: ['Burger bun', 279, 9.5, 50, 4.3, 2.4],
  mayo: ['Mayonnaise / garlic sauce', 680, 1, 0.6, 75, 0],
  cheese: ['Cheese slice (cheddar/processed)', 380, 21, 4, 31, 0],
  mozzarella: ['Mozzarella', 300, 22, 2.2, 22, 0],
  ketchup: ['Ketchup and chutney', 101, 1, 27, 0.1, 0.3],
  cabbage: ['Cabbage and lettuce', 25, 1.3, 5.8, 0.1, 2.5],
  sesame: ['Sesame and nigella seeds', 573, 17.7, 23.4, 49.7, 11.8],
  pasta: ['Pasta / noodles, dry', 371, 13, 75, 1.5, 3.2],
  iceCream: ['Ice cream', 207, 3.5, 24, 11, 0.7],
  orange: ['Orange (malta / kinnow)', 47, 0.9, 11.8, 0.1, 2.4],
  guava: ['Guava (amrood)', 58, 1, 15.3, 0.4, 5.6], // 26 Dec 2026: Food Composition Table for Pakistan and CoFID 14-118 (was USDA 68 / 2.6 / 14.3 / 1 / 5.4)
  // Gulf and Levantine kitchens (USDA SR Legacy unless noted)
  tahini: ['Tahini (sesame paste)', 595, 17, 21.2, 53.8, 9.3],
  favaCooked: ['Fava beans (foul), cooked', 110, 7.6, 19.7, 0.4, 5.4],
  eggplant: ['Eggplant (baingan)', 25, 1, 5.9, 0.2, 3],
  parsley: ['Parsley, mint and herbs', 36, 3, 6.3, 0.8, 3.3],
  pita: ['Arabic bread (khubz / pita)', 275, 9.1, 55.7, 1.2, 2.2],
  lamb: ['Lamb, raw (lean and fat)', 230, 18, 0, 17, 0],
  evapMilk: ['Evaporated milk', 134, 6.8, 10, 7.6, 0],
  dateSyrup: ['Date syrup (dibs)', 290, 1.5, 72, 0.2, 1], // label values of common UAE brands
  crisps: ['Potato crisps (Chips Oman)', 536, 7, 53, 35, 4.4],
  condensedMilk: ['Sweetened condensed milk', 321, 7.9, 54.4, 8.7, 0],
  garlic: ['Garlic', 149, 6.4, 33, 0.5, 2.1],
  coconut: ['Coconut, fresh', 354, 3.3, 15.2, 33.5, 9],
  // For diet plans (USDA SR Legacy): foods weighed as eaten.
  eggWhite: ['Egg white', 52, 10.9, 0.7, 0.2, 0],
  riceCooked: ['Rice, white/basmati, cooked', 130, 2.7, 28.2, 0.3, 0.4],
  brownBread: ['Brown (whole-wheat) bread', 252, 12.4, 42.7, 3.5, 6],
  cornflakes: ['Cornflakes', 357, 7.5, 84.1, 0.4, 3.3],
  milkLow: ['Milk, low fat (1%)', 42, 3.4, 5, 1, 0],
  greekYogurt: ['Greek yogurt, low fat', 73, 10, 3.9, 1.9, 0],
  peanutButter: ['Peanut butter', 588, 25, 20, 50, 6],
  caneJuice: ['Sugarcane juice (ganne ka ras)', 70, 0.2, 17.5, 0, 0.1], // USDA branded cane drink 184 kcal / 248 g; stall juice ~64-75
  // Western café and restaurant food (USDA SR Legacy unless noted).
  beefSteak: ['Beef steak (sirloin / tenderloin), lean and fat, raw', 180, 21, 0, 10.5, 0], // SR top sirloin, 1/8" trim, raw ~180-200
  sausage: ['Sausage (chicken or beef)', 250, 13, 4, 20, 0], // SR smoked beef sausage ~300, chicken sausage ~170-220; local labels ~230
  bakedBeans: ['Baked beans, canned', 94, 4.8, 21, 0.4, 4.1],
  mushroom: ['Mushrooms', 22, 3.1, 3.3, 0.3, 1],
  avocado: ['Avocado', 160, 2, 8.5, 14.7, 6.7],
  creamCheese: ['Cream cheese', 342, 6, 4.1, 34, 0],
  mascarpone: ['Mascarpone', 435, 4.6, 3.5, 44.5, 0], // label values (Galbani, Président); not in SR
  feta: ['Feta cheese', 264, 14.2, 4.1, 21.3, 0],
  olives: ['Olives', 115, 0.8, 6.3, 10.7, 3.2],
  bagel: ['Bagel, plain', 257, 10, 50.5, 1.6, 2.1],
  tortilla: ['Flour tortilla (wrap)', 312, 8.3, 52, 8, 3.5],
  tortillaChips: ['Tortilla chips (nachos)', 497, 7, 66, 23, 5.3],
  granola: ['Granola', 471, 10, 64, 20, 7], // SR and branded granola 450-490
  honey: ['Honey', 304, 0.3, 82.4, 0, 0.2],
  syrup: ['Maple / pancake syrup', 260, 0, 67, 0.1, 0],
  chocolate: ['Chocolate (semi-sweet, chips)', 479, 4.2, 63.9, 30, 5.9],
  chocSauce: ['Chocolate syrup / sauce', 279, 2.1, 65, 1.1, 2.6],
  salmon: ['Salmon, raw', 208, 20.4, 0, 13.4, 0],
  soySauce: ['Soy / teriyaki / fish sauce', 53, 8.1, 4.9, 0.6, 0.8],
  coconutMilk: ['Coconut milk, canned', 197, 2, 2.8, 21.3, 0],
  riceNoodles: ['Rice noodles, dry', 364, 6, 80, 0.6, 1.6],
  peanuts: ['Peanuts (moongphali, mungphali)', 567, 25.8, 16.1, 49.2, 8.5],
  berries: ['Berries (strawberry, blueberry)', 40, 0.7, 10, 0.3, 2.2], // SR strawberries 32, blueberries 57
  espresso: ['Espresso / brewed coffee', 9, 0.1, 1.7, 0.2, 0],
  hazelnutSpread: ['Chocolate hazelnut spread (Nutella)', 539, 6.3, 57.5, 30.9, 3.4], // Nutella label
  tapioca: ['Tapioca pearls, dry', 358, 0.2, 88.7, 0, 0.9],
  miso: ['Miso paste', 198, 12.8, 26.5, 6, 5.4],
  tofu: ['Tofu', 76, 8.1, 1.9, 4.8, 0.3],
  soyaChunks: ['Soya chunks (textured soy protein), dry', 345, 52, 33, 0.5, 13], // typical label value (Nutrela and similar)
  squid: ['Squid (calamari), raw', 92, 15.6, 3.1, 1.4, 0],
  liver: ['Liver, raw (chicken / goat kaleji)', 125, 18.5, 1.3, 4.9, 0], // SR chicken liver 119 / 16.9 / 0.7 / 4.8, lamb liver 139 / 20.4 / 1.8 / 5.0: the mean
  quail: ['Quail, meat and skin, raw', 192, 19.6, 0, 12.1, 0],
  shrimp: ['Shrimp / prawns, raw', 85, 20.1, 0, 0.5, 0], // FoodData Central 'Crustaceans, shrimp, raw'
  jam: ['Jam (fruit preserves)', 278, 0.4, 68.9, 0.1, 1.1],
  // Added for menu dishes researchers had approximated (USDA FoodData Central SR Legacy unless noted).
  brain: ['Brain (goat / lamb / beef magaz), raw', 125, 10.5, 0.5, 8.9, 0], // SR lamb brain 122 / 10.4 P / 8.6 F, beef brain 143 / 10.9 / 10.3
  kidney: ['Kidney and kapura (goat / lamb), raw', 88, 14.5, 0.6, 2.8, 0], // SR lamb kidney 97 / 15.7 / 3.0; NZ lamb testes ~65-85
  duckRoast: ['Duck, meat and skin, roasted (as eaten)', 337, 19, 0, 28.4, 0], // SR roasted duck meat and skin
  lobster: ['Lobster, raw', 77, 16.5, 0, 0.8, 0], // SR northern lobster raw
  tuna: ['Tuna (yellowfin), raw', 109, 24.4, 0, 0.5, 0], // SR yellowfin raw
  halloumi: ['Halloumi', 321, 21.5, 1.8, 25.4, 0], // UK / Cypriot label values 315-330
  burrata: ['Burrata', 250, 13, 1.5, 21.6, 0], // Italian label values 230-300
  couscous: ['Couscous, dry', 376, 12.8, 77.4, 0.6, 5], // SR couscous dry
  phyllo: ['Phyllo (filo) dough', 299, 7.1, 52.6, 6, 1.9], // SR phyllo
  acai: ['Açaí pulp, frozen, unsweetened', 70, 1, 4, 5, 3], // Sambazon label (100 g pack)
  frozenYogurt: ['Frozen yogurt, soft-serve', 159, 4, 24.2, 5.6, 0], // SR frozen yogurt vanilla soft-serve
  boneMarrow: ['Bone marrow', 786, 6.7, 0, 84.4, 0], // FoodData Central bone marrow, raw
  // Pakistani regional foods (pk-foods research, 2026-12-10). USDA FoodData Central SR Legacy unless noted; IFCT 2017 =
  // Indian Food Composition Tables (NIN). Carbs include fibre, as in the rows above.
  gur: ['Jaggery (gur, shakkar)', 383, 0.4, 95, 0.1, 0], // IFCT 2017 / NIN jaggery (cane); USDA has no plain jaggery
  qurut: ['Qurut / kurut (dried yoghurt balls, kashk)', 350, 40, 25, 10, 0], // estimate: no FDC/IFCT/CoFID row; mid of published kurut/kashk analyses (protein 35-50%, fat 8-15%)
  buckwheat: ['Buckwheat flour (kisir, gyal)', 335, 12.6, 70.6, 3.1, 10], // SR 20011 buckwheat flour, whole-groat
  barley: ['Barley / sattu (jau)', 352, 9.9, 77.7, 1.2, 15.6], // SR 20005 barley, pearled, raw
  apricotDried: ['Apricots, dried (khubani, batering, Hunza apricot)', 241, 3.4, 62.6, 0.5, 7.3], // SR 9032 apricots, dried, sulfured
  tamarind: ['Tamarind (imli)', 239, 2.8, 62.5, 0.6, 5.1], // SR 9322 tamarinds, raw
  turnip: ['Turnip (shaljam, gongloo)', 28, 0.9, 6.4, 0.1, 1.8], // SR 11564 turnips, raw
  bajra: ['Pearl millet flour (bajra)', 348, 11, 73.3, 5.4, 11.5], // IFCT 2017 pearl millet: 348 kcal, 11.0 P, 61.8 available carb + 11.5 fibre, 5.4 F
  toor: ['Pigeon peas (toor / arhar dal), dry', 343, 21.7, 62.8, 1.5, 15], // SR 16101 pigeon peas, mature seeds, raw
  lauki: ['Bottle gourd (lauki, ghiya kaddu)', 14, 0.6, 3.4, 0, 0.5], // SR 11211 gourd, white-flowered (calabash), raw
  tinda: ['Round gourd (tinda, tinday)', 21, 1.4, 4.4, 0.2, 1], // IFCT 2017 round gourd (Praecitrullus fistulosus), rounded
  karela: ['Bitter gourd (karela)', 17, 1, 3.7, 0.2, 2.8], // SR 11024 balsam-pear (bitter gourd) pods, raw
  arvi: ['Taro (arvi, kachalo)', 112, 1.5, 26.5, 0.2, 4.1], // SR 11518 taro, raw
  lotusStem: ['Lotus stem (bhee, kamal kakri, beeh)', 74, 2.6, 17.2, 0.1, 4.9], // SR 11574 lotus root, raw
  crab: ['Crab, raw (kekra)', 87, 18.1, 0, 1.1, 0], // SR 15136 crustaceans, crab, blue, raw
  pumpkin: ['Pumpkin (kaddu, halwa kaddu)', 26, 1, 6.5, 0.1, 0.5], // SR 11422 pumpkin, raw
  sweetPotato: ['Sweet potato (shakarkandi)', 86, 1.6, 20.1, 0.1, 3], // SR 11507 sweet potato, raw
  radish: ['Radish (mooli)', 16, 0.7, 3.4, 0.1, 1.6], // SR 11429 radishes, raw
  pineNuts: ['Pine nuts, Mediterranean type', 673, 13.7, 13.1, 68.4, 3.7], // SR 12147 pine nuts, dried
  // 30 Dec 2026: everyday foods the search could not find ("coconut water" offered watermelon). Sources in ING_META.
  energyDrink: ['Energy drink', 43, 0.5, 10.2, 0, 0],
  coconutWater: ['Coconut water', 19, 0.7, 3.7, 0.2, 1.1],
  popcornAir: ['Popcorn, air-popped', 387, 12.9, 77.8, 4.5, 14.5],
  popcornOil: ['Popcorn, popped in oil', 500, 9, 58.1, 28.1, 10],
  almondMilk: ['Almond milk, unsweetened', 15, 0.4, 1.3, 1, 0.2],
  cottageCheese: ['Cottage cheese', 81, 10.4, 4.8, 2.3, 0],
  quinoa: ['Quinoa, cooked', 120, 4.4, 21.3, 1.9, 2.8],
  brownRice: ['Brown rice, cooked', 123, 2.7, 25.6, 1, 1.6],
  salmonCooked: ['Salmon, cooked', 206, 22.1, 0, 12.4, 0],
  broccoliCooked: ['Broccoli, cooked', 35, 2.4, 7.2, 0.4, 3.3],
  kiwi: ['Kiwi', 61, 1.1, 14.7, 0.5, 3],
};
// ---- Foods added 14 Dec 2026 (5/5 work, food) ----
// Every item added from now on carries its source (ING_META[id].src) and the mark "needs dietitian check" until a
// dietitian has looked at it. Figures per 100 g, rounded to 1 decimal from the table named.
// micro, per 100 g: ca, fe, mg, k, na, zn in mg; vitA µg RAE; vitC mg; vitD µg; b12 µg; fol µg.
// null = the table gives no figure. It is shown as "not known" and never counted as 0.
const usda = (fdc, name, micro, note = '') => ({ src: `USDA FoodData Central (SR Legacy), FDC ID ${fdc}: "${name}". Retrieved 14 Dec 2026.${note ? ' ' + note : ''}`, fdc, check: 'needs dietitian check', micro });
const M = (ca, fe, mg, k, na, zn, vitA, vitC, vitD, b12, fol) => ({ ca, fe, mg, k, na, zn, vitA, vitC, vitD, b12, fol });
const usda30 = (fdc, set, name, micro) => ({ ...usda(fdc, name, micro), src: `USDA FoodData Central (${set}), FDC ID ${fdc}: "${name}". Retrieved 30 Dec 2026.` });
export const ING_META = Object.freeze({
  energyDrink: usda30(2710756, 'Survey (FNDDS)', 'Energy Drink', M(6, 0.06, 19, 3, 39, 0.01, 0, 0, 0, 1.97, 0)),
  coconutWater: usda30(170174, 'SR Legacy', 'Nuts, coconut water (liquid from coconuts)', M(24, 0.29, 25, 250, 105, 0.1, 0, 2.4, 0, 0, 3)),
  popcornAir: usda30(167959, 'SR Legacy', 'Snacks, popcorn, air-popped', M(7, 3.19, 144, 329, 8, 3.08, 10, 0, 0, 0, 31)),
  popcornOil: usda30(169861, 'SR Legacy', 'Snacks, popcorn, home-prepared, oil-popped, unsalted', M(10, 2.78, 108, 225, 3, 2.64, 8, 0.3, 0, 0, 17)),
  almondMilk: usda30(174832, 'SR Legacy', 'Beverages, almond milk, unsweetened, shelf stable', M(184, 0.28, 6, 67, 72, 0.06, 0, 0, 1, 0, 1)),
  cottageCheese: usda30(172182, 'SR Legacy', 'Cheese, cottage, lowfat, 2% milkfat', M(111, 0.13, 9, 125, 308, 0.51, 68, 0, 0, 0.47, 8)),
  quinoa: usda30(168917, 'SR Legacy', 'Quinoa, cooked', M(17, 1.49, 64, 172, 7, 1.09, 0, 0, 0, 0, 42)),
  brownRice: usda30(169704, 'SR Legacy', 'Rice, brown, long-grain, cooked', M(3, 0.56, 39, 86, 4, 0.71, 0, 0, 0, 0, 9)),
  salmonCooked: usda30(175168, 'SR Legacy', 'Fish, salmon, Atlantic, farmed, cooked, dry heat', M(15, 0.34, 30, 384, 61, 0.43, 69, 3.7, 13.1, 2.8, 34)),
  broccoliCooked: usda30(169967, 'SR Legacy', 'Broccoli, cooked, boiled, drained, without salt', M(40, 0.67, 21, 293, 41, 0.45, 77, 64.9, 0, 0, 108)),
  kiwi: usda30(168153, 'SR Legacy', 'Kiwifruit, green, raw', M(34, 0.31, 17, 312, 3, 0.14, 4, 92.7, 0, 0, 25)),
  watermelon: usda(167765, 'Watermelon, raw', M(7, 0.24, 10, 112, 1, 0.1, 28, 8.1, 0, 0, 3), 'Vitamins and minerals from this row; since 26 Dec 2026 calories, protein, carbs, fat and fibre are the mean of the Food Composition Table for Pakistan and CoFID.'),
  darkChocolate: usda(170273, 'Chocolate, dark, 70-85% cacao solids', M(73, 11.9, 228, 715, 20, 3.31, 2, null, null, 0.28, null)),
  oliveOil: usda(171413, 'Oil, olive, salad or cooking', M(1, 0.56, 0, 1, 2, 0, 0, 0, 0, 0, 0)),
  kitkat: usda(167992, 'Candies, KIT KAT Wafer Bar', M(125, 1, 37, 231, 54, 0.09, 24, 0, 0, 0.56, 14), 'US product: the bar sold in the UAE or Pakistan may differ, check the label.'),
  snickers: usda(169589, 'Candies, MARS SNACKFOOD US, SNICKERS Bar', M(93, 0.72, 72, 323, 239, 2.5, 46, 0.5, 0, 0.16, 27), 'US product: check the label.'),
  twix: usda(168768, 'Candies, MARS SNACKFOOD US, TWIX Caramel Cookie Bars', M(106, 0.81, 27, 186, 198, 1.06, 20, 0.6, 0, 0.33, 26), 'US product: check the label.'),
  marsBar: usda(168756, 'Candies, MARS SNACKFOOD US, MILKY WAY Bar', M(115, 0.49, 20, 124, 167, 0.69, 31, 0.7, 0.4, 0.18, 4), 'These are the US Milky Way bar figures, used for a Mars-type bar: check the label.'),
  milkChocolate: usda(167587, 'Candies, milk chocolate', M(189, 2.35, 63, 372, 79, 2.3, 59, 0, 0, 0.75, 12)),
  coconutChocBar: usda(168759, 'Candies, MOUNDS Candy Bar', M(21, 2.09, 55, 321, 145, 1.1, 0, 0.4, 0, 0, 6), 'A dark-chocolate coconut bar; a milk-chocolate one (Bounty) may differ: check the label.'),
  chocSandwichBiscuit: usda(172718, 'Cookies, chocolate sandwich, with creme filling, regular', M(21, 12.1, 47, 234, 388, 0.74, 1, 0, 0, 0, 61), 'US figures (flour there has added vitamins and minerals): check the label.'),
});
Object.assign(ING, {
  watermelon: ['Watermelon (tarbooz)', 29, 0.5, 6.4, 0.2, 0.3], // 26 Dec 2026: mean of the Food Composition Table for Pakistan and CoFID (was USDA 30 / 0.6 / 7.6 / 0.2 / 0.4)
  darkChocolate: ['Dark chocolate (70–85% cocoa)', 598, 7.8, 45.9, 42.6, 10.9],
  oliveOil: ['Olive oil', 884, 0, 0, 100, 0],
  kitkat: ['Chocolate wafer bar (KitKat)', 518, 6.5, 64.6, 26, 1],
  snickers: ['Chocolate peanut caramel bar (Snickers)', 491, 7.5, 61.5, 23.8, 2.3],
  twix: ['Caramel biscuit bar (Twix)', 502, 4.9, 64.8, 24.8, 1.1],
  marsBar: ['Chocolate nougat caramel bar (Mars / Milky Way)', 456, 4, 71.2, 17.2, 1],
  milkChocolate: ['Milk chocolate (Dairy Milk, Galaxy type)', 535, 7.7, 59.4, 29.7, 3.4],
  coconutChocBar: ['Coconut chocolate bar (Bounty type)', 493, 4.6, 58.9, 26.6, 3.7],
  chocSandwichBiscuit: ['Chocolate sandwich biscuit (Oreo type)', 464, 5.2, 71, 19.1, 2.9],
});
// ---- Pakistani foods, 26 Dec 2026 (provincial food research) ----
// Figures per 100 g from the table named on each line; carbohydrate includes fibre, as above. A fibre of 0 where the note
// says the table has none is a gap, not a measurement. No vitamins and minerals were taken: they read "not known".
// Food Composition Table for Pakistan: https://www.slideshare.net/slideshow/food-compositiin-table-of-pakistan-pdf/267248098
// CoFID: https://www.gov.uk/government/publications/composition-of-foods-integrated-dataset-cofid
// Pakistan J. Sci. Ind. Res.: https://pjsir.org/multidisciplinary-archive/Volume%2035%201992/Issue%2012/Article%2010%20Vol%2035%20Issue%2012%201992.pdf
// Apricot kernels were researched and left out on purpose: bitter ones release cyanide.
const PK26 = {
  apricotFresh: [['Apricot, fresh (khubani)', 53, 0.8, 12.5, 0.3, 1.7], 'Food Composition Table for Pakistan; McCance and Widdowson CoFID (UK). Pakistan table for protein, fat and carbohydrate; fibre from CoFID.'],
  peach: [['Peach (aaru)', 47, 0.7, 11.4, 0.2, 1.5], 'Food Composition Table for Pakistan; McCance and Widdowson CoFID (UK). Pakistan table for protein, fat and carbohydrate; fibre from CoFID.'],
  plum: [['Plum (aloo bukhara, fresh)', 57, 0.7, 13.4, 0.3, 1.3], 'Food Composition Table for Pakistan; McCance and Widdowson CoFID (UK). Pakistan table for protein, fat and carbohydrate; fibre from CoFID.'],
  cherry: [['Cherries', 71, 1.2, 16.5, 0.4, 1.9], 'McCance and Widdowson CoFID (UK). UK table; no Pakistani figure found.'],
  grapes: [['Grapes (angoor)', 64, 0.5, 15.5, 0.3, 1.3], 'Food Composition Table for Pakistan; McCance and Widdowson CoFID (UK). Pakistan table for protein, fat and carbohydrate; fibre from CoFID. Mean of green and blue grapes.'],
  pomegranate: [['Pomegranate (anar)', 66, 1, 16.4, 0.4, 3.4], 'Food Composition Table for Pakistan; McCance and Widdowson CoFID (UK). Pakistan table for protein, fat and carbohydrate; fibre from CoFID.'],
  pear: [['Pear (nashpati)', 52, 0.6, 13.4, 0.2, 2.7], 'Food Composition Table for Pakistan; McCance and Widdowson CoFID (UK). Pakistan table for protein, fat and carbohydrate; fibre from CoFID.'],
  loquat: [['Loquat (lokat)', 46, 0.5, 10.8, 0.2, 0.5], 'Food Composition Table for Pakistan. Fibre is the Pakistan table crude fibre, which reads low.'],
  lychee: [['Lychee', 65, 0.9, 15.3, 0.2, 0.7], 'Food Composition Table for Pakistan; McCance and Widdowson CoFID (UK). Pakistan table for protein, fat and carbohydrate; fibre from CoFID.'],
  jamun: [['Jamun (java plum)', 59, 1, 13.3, 0.2, 0], 'Food Composition Table for Pakistan; McCance and Widdowson CoFID (UK). The Pakistan table prints 82 kcal, which its own protein, fat and carbohydrate do not support; CoFID gives 55. No fibre figure in the table; 0 is a gap, not a measurement.'],
  mulberry: [['Mulberry (shahtoot)', 74, 1.4, 15.4, 1, 0.9], 'Food Composition Table for Pakistan. Fibre is the Pakistan table crude fibre, which reads low.'],
  persimmon: [['Persimmon (japani phal, amlok)', 71, 0.8, 17, 0.3, 1.6], 'Food Composition Table for Pakistan; McCance and Widdowson CoFID (UK). Pakistan table for protein, fat and carbohydrate; fibre from CoFID.'],
  pineapple: [['Pineapple (ananas)', 46, 0.7, 11, 0.2, 1.2], 'Food Composition Table for Pakistan; McCance and Widdowson CoFID (UK). Pakistan table for protein, fat and carbohydrate; fibre from CoFID.'],
  papaya: [['Papaya (papeeta)', 46, 0.4, 11.2, 0.3, 1.8], 'Food Composition Table for Pakistan; McCance and Widdowson CoFID (UK). Pakistan table for protein, fat and carbohydrate; fibre from CoFID.'],
  phalsa: [['Phalsa / falsa berries', 80, 1.6, 17.9, 0.5, 1.2], 'Food Composition Table for Pakistan. Fibre is the Pakistan table crude fibre, which reads low.'],
  strawberry: [['Strawberries', 35, 0.7, 7.8, 0.4, 1.4], 'Food Composition Table for Pakistan. Kept separate from the mixed "berries" row.'],
  ber: [['Ber (jujube, desi)', 97, 1.6, 22.4, 0.4, 1.1], 'Food Composition Table for Pakistan. Fibre is the Pakistan table crude fibre, which reads low. The larger sova ber is lighter at 67 kcal.'],
  sweetLime: [['Sweet lime (mitha)', 39, 0.6, 8, 0.6, 0.5], 'Food Composition Table for Pakistan. Weak: check. The table prints 29 kcal but its own figures add up to 39. One of them is a misprint and we cannot tell which.'],
  grapefruit: [['Grapefruit (chakotra)', 38, 0.9, 8.2, 0.5, 1.3], 'McCance and Widdowson CoFID (UK).'],
  muskmelon: [['Muskmelon (kharbooza)', 24, 0.7, 5.4, 0.2, 1.3], 'Food Composition Table for Pakistan; McCance and Widdowson CoFID (UK). Pakistan table for protein, fat and carbohydrate; fibre from CoFID.'],
  yellowMelon: [['Yellow melon (sarda, garma)', 31, 0.5, 7.5, 0.1, 0.7], 'McCance and Widdowson CoFID (UK). UK yellow melon standing in for sarda and garma.'],
  figFresh: [['Fig, fresh (anjeer)', 74, 1.2, 17.3, 0.3, 1.5], 'Food Composition Table for Pakistan; McCance and Widdowson CoFID (UK). Pakistan table for protein, fat and carbohydrate; fibre from CoFID.'],
  datesFresh: [['Dates, fresh (doka, dang)', 130, 1.2, 31.6, 0.4, 2.3], 'Food Composition Table for Pakistan.'],
  chikoo: [['Chikoo (sapodilla)', 73, 0.6, 15.5, 0.9, 0], 'McCance and Widdowson CoFID (UK). No fibre figure in the table; 0 is a gap, not a measurement.'],
  custardApple: [['Custard apple (sharifa)', 74, 1.6, 16.1, 0.3, 0], 'McCance and Widdowson CoFID (UK). No fibre figure in the table; 0 is a gap, not a measurement.'],
  blackberry: [['Blackberry (toot, wild)', 56, 1.1, 13, 0.5, 2.5], 'Food Composition Table for Pakistan.'],
  figDried: [['Fig, dried (anjeer)', 255, 3.6, 60.4, 1.6, 7.5], 'McCance and Widdowson CoFID (UK).'],
  raisins: [['Raisins (kishmish)', 323, 3.1, 77.1, 0.8, 2.7], 'Food Composition Table for Pakistan; McCance and Widdowson CoFID (UK). Pakistan table for protein, fat and carbohydrate; fibre from CoFID.'],
  chuhara: [['Dried dates (chuhara)', 310, 2.9, 77.3, 0.5, 7.5], 'Food Composition Table for Pakistan; McCance and Widdowson CoFID (UK). Pakistan table for protein, fat and carbohydrate; fibre from CoFID.'],
  prunes: [['Prunes, dried (sukha aloo bukhara)', 182, 2.8, 44.9, 0.5, 6.5], 'McCance and Widdowson CoFID (UK).'],
  mulberryDried: [['Mulberries, dried (sukha toot)', 341, 6.4, 70.6, 4.6, 4.1], 'Food Composition Table for Pakistan. Weak: check. Worked out by taking water off the fresh fruit (17.8 g solids in 100 g brought up to about 82 g). No analysis of the dried fruit found.'],
  almond: [['Almonds (badam)', 580, 21.2, 17.8, 49.9, 12.5], 'McCance and Widdowson CoFID (UK); Food Composition Table for Pakistan.'],
  walnut: [['Walnuts (akhrot)', 686, 17.5, 13.2, 63.4, 3.5], 'Food Composition Table for Pakistan; McCance and Widdowson CoFID (UK). Pakistan table for protein, fat and carbohydrate; fibre from CoFID.'],
  pistachio: [['Pistachios (pista)', 618, 17.9, 15.6, 55.4, 7.4], 'McCance and Widdowson CoFID (UK); Food Composition Table for Pakistan.'],
  cashew: [['Cashews (kaju)', 583, 17.7, 21.3, 48.2, 3.2], 'McCance and Widdowson CoFID (UK); Food Composition Table for Pakistan.'],
  chilgoza: [['Chilgoza, roasted', 566, 17.3, 35.2, 40, 1.9], 'Food Composition Table for Pakistan; McCance and Widdowson CoFID (UK). Pakistan table for protein, fat and carbohydrate; fibre from CoFID. Leaner and starchier than the Mediterranean pine nut already in the app.'],
  pumpkinSeeds: [['Pumpkin seeds (kaddu ke beej)', 579, 24.4, 20.5, 45.6, 5.3], 'McCance and Widdowson CoFID (UK).'],
  sunflowerSeeds: [['Sunflower seeds, toasted', 614, 20.5, 25.5, 49.2, 6.2], 'McCance and Widdowson CoFID (UK).'],
  melonSeeds: [['Melon seeds (magaz, char maghz)', 583, 28.5, 9.9, 47.7, 0], 'McCance and Widdowson CoFID (UK). No fibre figure in the table; 0 is a gap, not a measurement.'],
  tori: [['Ridge gourd (tori)', 20, 1, 4, 0.2, 0.7], 'Food Composition Table for Pakistan. Fibre is the Pakistan table crude fibre, which reads low.'],
  methi: [['Fenugreek leaves (methi)', 39, 4.6, 4.8, 0.2, 0], 'McCance and Widdowson CoFID (UK). No fibre figure in the table; 0 is a gap, not a measurement.'],
  kulfa: [['Purslane (kulfa)', 22, 1.7, 3.4, 0.3, 0.7], 'Food Composition Table for Pakistan. Fibre is the Pakistan table crude fibre, which reads low.'],
  mongray: [['Radish pods (mongray)', 27, 2, 4.6, 0.2, 0.6], 'Food Composition Table for Pakistan. Fibre is the Pakistan table crude fibre, which reads low.'],
  haak: [['Collard greens (haak)', 40, 3, 6.5, 1, 3.4], 'McCance and Widdowson CoFID (UK). UK spring greens, the same leaf type.'],
  lobia: [['Black-eyed beans (lobia), dry', 322, 23.5, 57.4, 1.6, 8.2], 'McCance and Widdowson CoFID (UK). Starch put back to plain weight from CoFID glucose equivalents.'],
  lobiaBoiled: [['Black-eyed beans, boiled', 121, 8.8, 21.6, 0.7, 3.5], 'McCance and Widdowson CoFID (UK); Food Composition Table for Pakistan.'],
  chanaBoiled: [['Chickpeas, boiled', 148, 8.4, 27.2, 3, 10.6], 'McCance and Widdowson CoFID (UK).'],
  jowarRoti: [['Sorghum roti (jowar), cooked', 272, 5.3, 56.8, 3.4, 3.4], 'Food Composition Table for Pakistan.'],
  buffaloMilk: [['Buffalo milk', 106, 4.5, 4.4, 7.8, 0], 'Food Composition Table for Pakistan.'],
  goatMilk: [['Goat milk', 63, 3.1, 4.4, 3.7, 0], 'McCance and Widdowson CoFID (UK); Food Composition Table for Pakistan.'],
  balai: [['Malai / balai (clotted cream)', 368, 2.3, 2.2, 38.9, 0], 'Food Composition Table for Pakistan.'],
  duckEgg: [['Duck egg', 163, 14.3, 0, 11.8, 0], 'McCance and Widdowson CoFID (UK); Food Composition Table for Pakistan.'],
  seviyanMilk: [['Milk seviyan, ready to eat', 124, 3.8, 20.2, 3.1, 0], 'McCance and Widdowson CoFID (UK). Laboratory analysis of 6 samples (CoFID).'],
  rabbit: [['Rabbit, raw', 137, 21.9, 0, 5.5, 0], 'McCance and Widdowson CoFID (UK).'],
  mangoChutney: [['Mango chutney, sweet', 197, 0.7, 48.3, 0.1, 0], 'McCance and Widdowson CoFID (UK). No fibre figure in the table; 0 is a gap, not a measurement.'],
  mangoAchar: [['Mango pickle in oil (achar)', 180, 1.8, 9.4, 15, 0], 'McCance and Widdowson CoFID (UK). No fibre figure in the table; 0 is a gap, not a measurement.'],
  limeAchar: [['Lime pickle in oil', 180, 1.9, 8.3, 15.5, 0], 'McCance and Widdowson CoFID (UK). No fibre figure in the table; 0 is a gap, not a measurement.'],
  carrotJuice: [['Carrot juice', 27, 0.5, 6.3, 0.1, 0.6], 'McCance and Widdowson CoFID (UK).'],
  mungiDabra: [['Mungi dabra (moong and nut sweet)', 506, 7.49, 67.5, 23.33, 1.75], 'Pakistan J. Sci. Ind. Res. 35 (12), 1992. Laboratory figures on the dry basis. Moisture was not in the part we read, so real pieces sit a little lower.'],
  besanDabra: [['Besan dabra (gram-flour and nut sweet)', 516, 9.89, 68.02, 22.91, 0.84], 'Pakistan J. Sci. Ind. Res. 35 (12), 1992. Laboratory figures on the dry basis.'],
  alsiPinni: [['Alsi ki pinni (linseed)', 499, 4.74, 68.9, 23.48, 3.53], 'Pakistan J. Sci. Ind. Res. 35 (12), 1992. Weak: check. The paper prints 442 kcal, but its own protein, fat and carbohydrate add up to 498; protein also looks low for the almonds in the recipe.'],
  cornBoiled: [['Corn cob, boiled', 100, 3.4, 18.5, 1.9, 2.6], 'laboratory samples, doi 10.3389/ijph.2022.1604558; McCance and Widdowson CoFID (UK). Street corn sampled in Central Asia; fibre from CoFID (non-starch figure).'],
};
for (const [id, [row]] of Object.entries(PK26)) { if (ING[id]) throw new Error('ingredient twice: ' + id); ING[id] = row; }
/** Vitamins and minerals by food key ("ing:watermelon"). A food not in here: not known. */
export const MICRO = Object.freeze(Object.fromEntries(Object.entries(ING_META).map(([id, m]) => [`ing:${id}`, m.micro])));
const MICRO_LABEL = [['ca', 'calcium', 'mg'], ['k', 'potassium', 'mg'], ['mg', 'magnesium', 'mg'], ['na', 'sodium', 'mg'], ['zn', 'zinc', 'mg'], ['vitA', 'vitamin A', 'µg'], ['vitC', 'vitamin C', 'mg'], ['vitD', 'vitamin D', 'µg'], ['b12', 'vitamin B12', 'µg'], ['fol', 'folate', 'µg']];
/**
 * Vitamins and minerals for a logged amount, in words. A figure the table does not give is listed as "not known";
 * a food with no table at all says so. Nothing is ever shown as 0 because it is missing.
 * Returns { known: [[label, amount, unit]], unknown: [labels], text, source, check }.
 */
export function microsFor(ref, grams = 100) {
  const m = ref && MICRO[`${ref.t}:${ref.id}`];
  if (!m) return { known: [], unknown: MICRO_LABEL.map(l => l[1]), text: 'Vitamins and minerals: not known for this food yet. They are left out of your totals, not counted as zero.', source: null, check: null };
  const f = (+grams || 0) / 100, r = v => (v >= 10 ? Math.round(v) : Math.round(v * 10) / 10);
  const known = MICRO_LABEL.filter(([k]) => m[k] != null).map(([k, label, unit]) => [label, r(m[k] * f), unit]);
  const unknown = MICRO_LABEL.filter(([k]) => m[k] == null).map(l => l[1]);
  const meta = ING_META[ref.id];
  return { known, unknown, source: meta?.src || null, check: meta?.check || null,
    text: `In ${Math.round(grams)} g: ${known.map(([l, v, u]) => `${l} ${v} ${u}`).join(', ')}.${unknown.length ? ` Not known: ${unknown.join(', ')}.` : ''}` };
}
/** Where a food's figures come from, and whether a dietitian has checked it: for the sheet and for audits. */
export const sourceOf = ref => (ref?.t === 'ing' && ING_META[ref.id] ? { src: ING_META[ref.id].src, check: ING_META[ref.id].check }
  : ref?.t === 'ing' && Object.hasOwn(PK26, ref.id) ? { src: PK26[ref.id][1], check: 'needs dietitian check' } : null);
// Household measures for plain ingredients, so nobody needs a scale (14 Dec 2026). Convention, not measurement:
// a tablespoon is 15 ml and a teaspoon 5 ml; oil and ghee weigh about 0.9 g per ml (13.5 g and 4.5 g, the figures
// js/foodtext.js already uses); milk, lassi and juice about 1 g per ml; a handful (mutthi) of nuts about 30 g.
const LIQUID = new Set(['milk', 'milkLow', 'dahi', 'greekYogurt', 'coconutMilk', 'evapMilk', 'caneJuice', 'cream', 'buffaloMilk', 'goatMilk', 'carrotJuice']);
const FATTY = new Set(['oil', 'ghee', 'butter', 'oliveOil']);
const HANDFUL = new Set(['almond', 'walnut', 'pistachio', 'cashew', 'chilgoza', 'pumpkinSeeds', 'sunflowerSeeds', 'melonSeeds', 'raisins', 'mulberryDried', 'nuts', 'peanuts', 'pineNuts', 'dates', 'apricotDried', 'granola', 'cornflakes', 'crisps', 'tortillaChips']);
export function ingUnits(id) {
  if (FATTY.has(id)) return [{ id: 'tsp', label: 'chai ka chammach (teaspoon)', g: 4.5 }, { id: 'tbsp', label: 'chammach (tablespoon)', g: 13.5 }];
  if (LIQUID.has(id)) return [{ id: 'tbsp', label: 'chammach (tablespoon)', g: 15 }, { id: 'katori', label: 'katori', g: 150 }, { id: 'cup', label: 'cup', g: 240 }, { id: 'glass', label: 'glass', g: 250 }];
  if (HANDFUL.has(id)) return [{ id: 'mutthi', label: 'mutthi (handful)', g: 30 }];
  return [];
}
const FATS = { oil: 'Oil', ghee: 'Ghee', butter: 'Butter' };

// Who cooked it decides the fat. Labels change for fried foods, where it's oil soaked up, not added.
export const STYLES = [
  { id: 'home', label: 'Home', sub: 'cooked at home' },
  { id: 'restaurant', label: 'Restaurant', sub: 'or takeaway' },
  { id: 'shaadi', label: 'Shaadi / dhaba', sub: 'or street stall' },
];
export const MEAT_SHARE = [{ id: 'less', label: 'Mostly gravy', f: 0.6 }, { id: 'normal', label: 'Even', f: 1 }, { id: 'more', label: 'Mostly meat', f: 1.5 }];
export const OIL_LEVEL = [{ id: 'less', label: 'Less oil', f: 0.7 }, { id: 'normal', label: 'Normal', f: 1 }, { id: 'oily', label: 'Oil on top', f: 1.4 }];
const MEAT_YIELD = 0.7; // meat keeps ~70% of its raw weight when stewed or grilled (USDA yield tables)

// D(id, name, aliases, kind, serving label, cooked g of one serving, meat, base, fat {type, home, restaurant, shaadi}, extra)
// kind: curry | rice | bread | bbq | fried | snack | sweet | drink | egg | side
const D = (id, name, alias, kind, serve, cooked, meat, base, fat, x = {}) => ({ id, name, alias, kind, serve, cooked, meat, base, fat, ...x });
const F = (type, home, restaurant, shaadi) => ({ type, home, restaurant, shaadi });
const NOFAT = F('oil', 0, 0, 0);
// Families: dishes people name loosely ("roti" can be a naan). The sheet shows the family as one-tap chips.
const FAM = (fam, list) => list.forEach(d => { if (!d) throw new Error('family ' + fam + ': unknown dish'); if (d.fam) throw new Error(d.id + ' is already in ' + d.fam); d.fam = fam; });

export const DISHES = [
  // Curries and salans — one katori. Meat curries 240 g (LFAC 2024 cup of karahi = 240 g;
  // FNDDS curry cup 240 g), daals 200 g (LFAC 185 g); nihari and haleem a 250 g bowl. Home fat sits between the Pakistani lab values (KHAN 2019,
  // 12-20% fat) and the leaner UK/US recipes (CoFID, FNDDS).
  D('chicken_karahi', 'Chicken karahi', 'kadai chicken karahi gosht کڑاہی butt karahi lahori karahi lahori red chicken karahi desi murgh karahi', 'curry', 'katori', 240, ['chicken', 150], [['tomato', 80], ['spices', 10]], F('oil', 30, 45, 54)), // 26 Dec 2026: Khan 2019, doi 10.23751/pn.v21i2.6928 240, Bangladesh laboratory analysis (banglajol BRC 74573) 207 and CoFID (UK) 19-322 145 kcal per 100 g: mean 197 kcal, 16 g protein. More chicken (was 125 g)
  D('chicken_handi', 'Chicken handi', 'handi chicken makhni handi', 'curry', 'katori', 240, ['chicken', 120], [['dahi', 48], ['cream', 18], ['onion', 36], ['tomato', 48], ['spices', 7]], F('oil', 18, 30, 38)),
  D('chicken_qorma', 'Chicken qorma', 'korma chicken qorma قورمہ', 'curry', 'katori', 240, ['chicken', 140], [['dahi', 55], ['onion', 50], ['spices', 7]], F('oil', 24, 38, 46)), // 26 Dec 2026: Khan 2019, doi 10.23751/pn.v21i2.6928: 194 kcal per 100 g; CoFID (UK) 19-565: 14.6 g protein. More chicken and oil (was 120 g and 21 g); the Indian recipe table INDB gives 148 kcal, so the oil stays at the low end
  D('chicken_jalfrezi', 'Chicken jalfrezi', 'jalfrezi', 'curry', 'katori', 240, ['chicken', 110], [['capsicum', 44], ['onion', 44], ['tomato', 55], ['spices', 7]], F('oil', 20, 30, 36)),
  D('chicken_salan', 'Chicken salan (shorba)', 'chicken curry chicken breast curry shorba wala salan murgh', 'curry', 'katori', 240, ['chicken', 122], [['onion', 33], ['tomato', 44], ['spices', 7]], F('oil', 18, 28, 34)), // 26 Dec 2026: CoFID (UK) 19-322, chicken curry, 50 samples: 145 kcal, 11.7 g per 100 g. More chicken (was 100 g)
  D('butter_chicken', 'Butter chicken', 'murgh makhani chicken tikka masala makhni makhni chicken handi makhni desi chicken butter chicken handi', 'curry', 'katori', 240, ['chicken', 115], [['tomato', 90], ['cream', 23], ['spices', 7]], F('butter', 16, 26, 32)),
  D('mutton_karahi', 'Mutton karahi', 'gosht karahi goat karahi dumba karahi ilyas dumba karahi gosht karahi lahori charsi karahi shinwari karahi landi kotal karahi peshawari karahi karhi ghost balti ghost lamb karahi tikka karahi', 'curry', 'katori', 240, ['mutton', 130], [['tomato', 95], ['spices', 10]], F('oil', 41, 50, 58)), // 26 Dec 2026: Khan 2019, doi 10.23751/pn.v21i2.6928: 242 kcal per 100 g. More oil (home was 32 g, a midpoint to UK recipes that have no mutton karahi). Mutton fat itself is unchanged: owner's decision
  D('mutton_qorma', 'Mutton qorma', 'korma gosht qorma mutton korma', 'curry', 'katori', 240, ['mutton', 120], [['dahi', 55], ['onion', 50], ['spices', 7]], F('ghee', 24, 37, 46)), // KHAN 2019 korma 194 kcal/100 g
  D('aloo_gosht', 'Aloo gosht', 'aloo gosht potato meat curry gosht batalu batata gosht aloo shaspaq', 'curry', 'katori', 240, ['mutton', 95], [['potato', 70], ['onion', 30], ['tomato', 40], ['spices', 6]], F('oil', 25, 35, 42)), // KHAN 2019 potato-meat 199 kcal/100 g
  D('nihari', 'Beef nihari', 'nihari nalli nehari نہاری javed nihari delhi nihari maghaz nihari nalli nihari kala khan nihari kartarpura nihari', 'curry', 'bowl', 250, ['beef', 110], [['atta', 8], ['onion', 15], ['spices', 8]], F('ghee', 18, 35, 45)), // LFAC 2024: 1 cup = 240 g; KHAN 172 kcal/100 g
  D('haleem', 'Haleem', 'daleem haleem beef حلیم haleem karachi', 'curry', 'bowl', 250, ['beef', 60], [['dalia', 20], ['chanaDal', 8], ['masoor', 5], ['moong', 3], ['mash', 3], ['onion', 15], ['spices', 5]], F('ghee', 10, 29, 36)), // KHAN 2019: 128 kcal/100 g at home; restaurant tarka on top
  D('qeema', 'Qeema (beef mince)', 'keema kima mince beef qeema', 'curry', 'katori', 170, ['beefMince', 100], [['onion', 30], ['tomato', 40], ['spices', 6]], F('oil', 10, 20, 26)),
  D('chicken_qeema', 'Chicken qeema', 'chicken keema chicken kima chicken qeema chicken mince murgh qeema', 'curry', 'katori', 170, ['chickenMince', 100], [['onion', 30], ['tomato', 40], ['spices', 6]], F('oil', 10, 18, 24)),
  D('qeema_matar', 'Qeema matar', 'keema matar mince peas', 'curry', 'katori', 200, ['beefMince', 80], [['peas', 50], ['onion', 25], ['tomato', 40], ['spices', 6]], F('oil', 10, 20, 26)),
  D('palak_paneer', 'Palak paneer', 'saag paneer spinach paneer', 'curry', 'katori', 200, ['paneer', 50], [['spinach', 150], ['onion', 20], ['tomato', 20], ['cream', 5], ['spices', 5]], F('ghee', 10, 20, 26)),
  D('bhindi_gosht', 'Bhindi gosht', 'bhindi gosht okra meat', 'curry', 'katori', 220, ['mutton', 70], [['okra', 100], ['onion', 25], ['tomato', 30], ['spices', 5]], F('oil', 12, 22, 28)),
  D('paye', 'Paye (trotters)', 'paye paya siri paye trotters mutton paye beef paye goat paye mutton paya beef paya siri paya nika paye siri paye kartarpura akbar jee siri paye phajjay paye', 'curry', 'bowl', 250, ['beef', 80], [['atta', 5], ['onion', 20], ['spices', 6]], F('ghee', 15, 25, 32)),
  D('kadhi_pakora', 'Kadhi pakora', 'kadhi karhi pakora saraiki karhi punjabi karhi karhi pakoray', 'curry', 'katori', 200, null, [['dahi', 100], ['besan', 35], ['onion', 15], ['spices', 3]], F('oil', 12, 18, 22)),
  D('hareesa', 'Hareesa', 'hareesa harissa amritsari hareesa hareesa lahori kashmiri harissa harissa muzaffarabad amritsari hareesa gujranwala butt hareesa', 'curry', 'bowl', 250, ['mutton', 60], [['dalia', 40], ['milk', 30], ['spices', 3]], F('ghee', 18, 25, 32)),
  D('gushtaba', 'Gushtaba (Kashmiri meatballs in yogurt)', 'gushtaba aab gosht kashmiri gushtaba muzaffarabad', 'curry', 'katori', 220, ['mutton', 110], [['dahi', 80], ['spices', 5]], F('ghee', 12, 18, 22)),
  D('dampukht', 'Dampukht (mutton in its own fat)', 'dampukht dum pukht dampukht shinwari balochi dampukht', 'curry', 'portion', 200, ['mutton', 220], [['spices', 3]], F('ghee', 10, 14, 18)),
  D('yakhni', 'Chicken yakhni (broth)', 'yakhni soup broth desi chicken rabaqgee soup boiled goat soup', 'drink', 'cup', 200, ['chicken', 20], [['spices', 2]], NOFAT),
  D('corn_soup', 'Chicken corn soup', 'corn soup chicken corn soup soup cart thela corn soup chicken corn soup thela', 'side', 'bowl', 250, ['chicken', 30], [['makki', 10], ['egg', 15], ['sugar', 3]], NOFAT),
  D('palak_gosht', 'Palak gosht', 'spinach meat', 'curry', 'katori', 220, ['mutton', 80], [['spinach', 130], ['onion', 25], ['tomato', 25], ['spices', 6]], F('oil', 12, 22, 28)),
  D('sarson_saag', 'Sarson ka saag', 'saag sarson mustard greens saag makhan', 'curry', 'katori', 200, null, [['sarson', 170], ['spinach', 30], ['makki', 8], ['spices', 5]], F('butter', 12, 22, 30)),
  D('cholay', 'Cholay (chana masala)', 'chole chana masala chickpea curry channay pindi chanay pindi chana pindi chole pindi channay rawalpindi chanay naan chanay nan chanay naan cholay', 'curry', 'katori', 200, null, [['kabuli', 50], ['onion', 30], ['tomato', 40], ['spices', 6]], F('oil', 10, 18, 24)),
  D('daal_chana', 'Daal chana', 'chana dal chane ki daal', 'curry', 'katori', 200, null, [['chanaDal', 68], ['onion', 15], ['tomato', 15], ['spices', 3]], F('ghee', 19, 26, 32)), // 26 Dec 2026: Khan 2019, doi 10.23751/pn.v21i2.6928: 229 kcal per 100 g; CoFID (UK) 15-641: 7.9 g protein. More dry daal (was 45 g, a thin daal)
  D('daal_masoor', 'Daal masoor', 'masoor dal red lentil daal', 'curry', 'katori', 200, null, [['masoor', 53], ['onion', 15], ['tomato', 15], ['spices', 3]], F('ghee', 13, 22, 28)), // 26 Dec 2026: Khan 2019, doi 10.23751/pn.v21i2.6928 183 kcal and Bangladesh laboratory analysis (banglajol BRC 86760) 127 kcal, 6.8 g protein per 100 g. More dry daal (was 42 g)
  D('daal_moong', 'Daal moong', 'moong dal yellow daal', 'curry', 'katori', 200, null, [['moong', 42], ['onion', 15], ['tomato', 15], ['spices', 3]], F('ghee', 13, 22, 28)), // KHAN 183 vs CoFID 74-102 kcal/100 g: home ~135
  D('daal_mash', 'Daal mash', 'mash ki daal urad dal white', 'curry', 'katori', 180, null, [['mash', 45], ['onion', 15], ['spices', 4]], F('ghee', 22, 32, 38)), // KHAN 272 vs CoFID 154 kcal/100 g: home ~200
  D('daal_makhani', 'Daal makhani', 'dal makhani black dal', 'curry', 'katori', 200, null, [['mash', 30], ['rajma', 8], ['tomato', 30], ['cream', 15], ['spices', 4]], F('butter', 10, 20, 26)),
  D('rajma', 'Rajma', 'kidney bean curry lal lobia laal lobia lal lobiya saddar pindi lobia', 'curry', 'katori', 200, null, [['rajma', 45], ['onion', 25], ['tomato', 30], ['spices', 3]], F('oil', 9, 16, 22)),
  D('aloo_sabzi', 'Aloo ki sabzi (aloo bhujia)', 'aloo ki sabzi aloo bhujia aloo bhaji potato sabzi aloo fry', 'curry', 'katori', 150, null, [['potato', 130], ['onion', 15], ['tomato', 15], ['spices', 3]], F('oil', 10, 16, 20)),
  D('aloo_gobi', 'Aloo gobi', 'aloo gobhi potato cauliflower', 'curry', 'katori', 150, null, [['potato', 70], ['cauliflower', 70], ['onion', 15], ['tomato', 15], ['spices', 3]], F('oil', 10, 18, 24)),
  D('aloo_matar', 'Aloo matar', 'aloo mattar potato peas', 'curry', 'katori', 190, null, [['potato', 80], ['peas', 50], ['onion', 15], ['tomato', 30], ['spices', 3]], F('oil', 9, 16, 22)),
  D('bhindi', 'Bhindi', 'bhindi masala okra', 'curry', 'katori', 150, null, [['okra', 150], ['onion', 30], ['tomato', 20], ['spices', 3]], F('oil', 12, 20, 26)),
  D('mix_sabzi', 'Mix sabzi', 'mixed vegetable sabzi tarkari', 'curry', 'katori', 160, null, [['mixedVeg', 100], ['peas', 35], ['potato', 30], ['onion', 15], ['tomato', 20], ['spices', 3]], F('oil', 14, 18, 24)), // 26 Dec 2026: Khan 2019, doi 10.23751/pn.v21i2.6928: 142 kcal per 100 g; CoFID (UK) 15-048: 3.5 g protein. Peas in place of some of the mixed vegetables. Protein 20% under
  D('anda_curry', 'Anda curry (2 eggs)', 'egg curry anday ka salan', 'curry', 'katori', 175, ['egg', 100], [['onion', 30], ['tomato', 40], ['dahi', 20], ['spices', 5]], F('oil', 12, 18, 24)), // 26 Dec 2026: Bangladesh laboratory analysis (banglajol BRC 86760), egg korma: 169 kcal, 10 g per 100 g. A smaller katori for two eggs (was 200 g), some dahi. Protein still 19% under
  D('fish_curry', 'Fish curry', 'machli salan fish salan', 'curry', 'katori', 200, ['fish', 120], [['tomato', 50], ['onion', 25], ['spices', 6]], F('oil', 17, 26, 32)), // KHAN 173 vs CoFID 139 kcal/100 g

  // Rice — one plate. Biryani and pulao 350 g: home plates ~300 g, restaurant 350-500 g, and the plate is the same serving for both.
  D('chicken_biryani', 'Chicken biryani', 'biryani biriyani chicken بریانی', 'rice', 'plate', 350, ['chicken', 105], [['rice', 88], ['dahi', 35], ['onion', 35], ['tomato', 23], ['spices', 6]], F('oil', 12, 18, 25)), // KHAN 160, CoFID 163 kcal/100 g
  D('mutton_biryani', 'Mutton biryani', 'biryani gosht mutton', 'rice', 'plate', 350, ['mutton', 99], [['rice', 88], ['dahi', 35], ['onion', 35], ['tomato', 23], ['spices', 6]], F('ghee', 12, 20, 28)), // CoFID 195 kcal/100 g
  D('beef_pulao', 'Beef yakhni pulao', 'pulao yakhni beef pulao', 'rice', 'plate', 350, ['beef', 82], [['rice', 93], ['onion', 29], ['dahi', 18], ['spices', 5]], F('oil', 13, 21, 28)), // KHAN 181 kcal/100 g
  D('chicken_pulao', 'Chicken pulao', 'yakhni pulao chicken multani chicken pulao naveed pulao murgh pulao', 'rice', 'plate', 350, ['chicken', 93], [['rice', 93], ['onion', 29], ['dahi', 18], ['spices', 5]], F('oil', 13, 21, 28)),
  D('kabuli_pulao', 'Kabuli pulao', 'kabuli pulao afghani pulao', 'rice', 'plate', 350, ['mutton', 88], [['rice', 88], ['carrot', 33], ['dates', 11], ['onion', 16]], F('oil', 13, 20, 26)),
  D('matar_pulao', 'Matar pulao', 'peas pulao', 'rice', 'plate', 250, null, [['rice', 64], ['peas', 40], ['onion', 15], ['spices', 2]], F('oil', 6, 14, 18)), // 26 Dec 2026: Bangladesh laboratory analysis (banglajol BRC 86760) 136 kcal and CoFID (UK) 12-472 112 kcal per 100 g. A little less rice and oil (was 70 g and 8 g)
  D('zeera_rice', 'Zeera rice', 'jeera rice cumin rice', 'rice', 'cup', 180, null, [['rice', 60], ['spices', 1]], F('ghee', 5, 10, 12)),
  D('plain_rice', 'Plain boiled rice', 'chawal white rice basmati', 'rice', 'cup', 160, null, [['rice', 55]], NOFAT),
  D('khichdi', 'Khichdi', 'khichri', 'rice', 'katori', 250, null, [['rice', 40], ['moong', 25], ['spices', 2]], F('ghee', 6, 10, 14)),

  // Breads — one piece.
  // A Pakistani home roti is about 80 g cooked and ~200 kcal (QK's standard); a thin phulka is its own dish below.
  D('roti', 'Roti / chapati', 'chapati roti chapatti روٹی daggri shaapik', 'bread', 'roti', 80, null, [['atta', 57]], NOFAT, { topping: ['ghee', 5, 'Ghee or butter on top'], sizes: true }), // 27 Dec 2026: 2 g less flour, so slightly more water (was 59 g); Food Composition Table for Pakistan 259 kcal and CoFID (UK) 11-459 202 kcal: mean 231 kcal, 8.1 g per 100 g
  D('tandoori_roti', 'Tandoori roti', 'tandoor roti naan roti', 'bread', 'roti', 80, null, [['atta', 55]], NOFAT, { topping: ['butter', 6, 'Butter on top'] }),
  D('naan', 'Naan', 'plain naan butter naan khamiri', 'bread', 'naan', 140, null, [['maida', 96], ['dahi', 10], ['milk', 14], ['sugar', 3]], F('oil', 4, 5, 6), { topping: ['butter', 8, 'Butter naan'] }), // LFAC 133 g, CUH 150 g; CoFID 285, FNDDS 311 kcal/100 g
  D('paratha', 'Plain paratha', 'paratha parantha پراٹھا ofrato ophrato ophratto', 'bread', 'paratha', 100, null, [['atta', 66]], F('ghee', 16, 19, 24), { sizes: true }), // 26 Dec 2026: Food Composition Table for Pakistan: 364 kcal, 8.6 g protein, 21 g fat per 100 g. More ghee and flour (was 10 g and 60 g). Protein 21% under
  D('aloo_paratha', 'Aloo paratha', 'aloo parantha potato paratha', 'bread', 'paratha', 150, null, [['atta', 60], ['potato', 70], ['onion', 5], ['spices', 2]], F('ghee', 12, 18, 24), { sizes: true }), // LFAC medium 103 g: Small size
  D('anda_paratha', 'Anda paratha', 'egg paratha', 'bread', 'paratha', 140, ['egg', 50], [['atta', 60]], F('ghee', 12, 20, 24)),
  D('puri', 'Puri', 'poori', 'fried', 'puri', 65, null, [['atta', 45]], F('oil', 10, 12, 13)), // LFAC 2024: halwa-puri puri 68 g; CoFID 366, FNDDS 409 kcal/100 g; 26 Dec 2026: protein fixed by the atta row; CoFID (UK) 11-911 and Food Composition Table for Pakistan: mean 330 kcal, 7.9 g per 100 g
  D('makki_roti', 'Makki ki roti', 'makai roti corn roti makki tikki', 'bread', 'roti', 78, null, [['makki', 45]], NOFAT, { topping: ['butter', 8, 'Makhan on top'] }), // 26 Dec 2026: Food Composition Table for Pakistan, corn bread: 203 kcal per 100 g. The same flour holds more water: 78 g cooked (was 65 g)
  D('roghni_naan', 'Roghni naan', 'roghni naan roghani sesame naan', 'bread', 'naan', 125, null, [['maida', 90], ['milk', 15], ['dahi', 10], ['egg', 5], ['sugar', 3], ['sesame', 3]], F('ghee', 8, 10, 12)),
  D('garlic_naan', 'Garlic naan', 'garlic naan', 'bread', 'naan', 145, null, [['maida', 96], ['dahi', 10], ['milk', 14], ['spices', 3]], F('butter', 8, 10, 12)), // same dough as naan
  D('kulcha', 'Kulcha', 'kulcha amritsari naan kulcha', 'bread', 'kulcha', 95, null, [['maida', 75], ['dahi', 8], ['milk', 8]], F('butter', 5, 8, 10)),
  D('taftan', 'Taftan', 'taftaan', 'bread', 'taftan', 120, null, [['maida', 85], ['milk', 30], ['egg', 5], ['sugar', 6], ['nuts', 2]], F('ghee', 6, 8, 10)),
  D('sheermal', 'Sheermal', 'shirmal sheer mal', 'bread', 'sheermal', 115, null, [['maida', 80], ['milk', 30], ['sugar', 10]], F('ghee', 10, 12, 14)),
  D('bakarkhani', 'Bakarkhani', 'baqarkhani', 'bread', 'piece', 50, null, [['maida', 36], ['sugar', 2]], F('ghee', 11, 11.5, 13)), // LFAC 2024: 47 g
  D('chapati_thin', 'Phulka (thin chapati)', 'phulka chapati patli roti', 'bread', 'phulka', 30, null, [['atta', 20]], NOFAT, { topping: ['ghee', 3, 'Ghee on top'] }),
  D('lachha_paratha', 'Lachha paratha', 'laccha paratha layered', 'bread', 'paratha', 90, null, [['atta', 25], ['maida', 25]], F('ghee', 12, 18, 24)),
  D('bread_slice', 'Bread (slice)', 'double roti toast slice', 'bread', 'slice', 28, null, [['bread', 28]], NOFAT, { topping: ['butter', 5, 'Butter or margarine'] }),

  // BBQ and kebabs.
  // A BBQ tikka is a quarter chicken: leg piece (thigh + drumstick) or chest piece (breast, the bigger one).
  D('chicken_tikka', 'Chicken tikka (leg piece)', 'tikka tandoori chicken leg piece ran bbq', 'bbq', 'piece', 160, ['chicken', 225], [['dahi', 20], ['spices', 5]], F('oil', 7, 12, 16)), // 160 g edible: FNDDS leg quarter 140 g (US bird), Pakistani pieces bigger; CoFID tandoori 214 kcal/100 g
  D('chicken_tikka_chest', 'Chicken tikka (chest piece)', 'chest piece breast tikka seena tikka', 'bbq', 'piece', 190, ['chickenBreast', 270], [['dahi', 20], ['spices', 5]], F('oil', 7, 12, 16)), // chest piece ~1.2× the leg piece
  D('chicken_boti', 'Chicken boti / malai boti (one seekh)', 'boti malai boti', 'bbq', 'seekh', 100, ['chicken', 130], [['dahi', 10], ['spices', 3]], F('oil', 4, 7, 9)),
  D('sajji', 'Sajji (chicken, quarter)', 'sajji chicken sajji roast lahori sajji balochi sajji', 'bbq', 'quarter', 200, ['chickenSkin', 220], [['spices', 3]], F('oil', 3, 4, 5)),
  D('lamb_sajji', 'Lamb sajji / namkeen tikka', 'lamb sajji namkeen tikka charsi tikka dumba mutton sajji dumba sajji balochi lamb sajji lamb skewer sajji namkeen gosht balochi rosh sajji', 'bbq', 'portion', 175, ['mutton', 250], [['spices', 2]], F('ghee', 10, 15, 20)),
  D('mutton_chops', 'Mutton chops (chaanp)', 'chops chaanp champ multani champ chanpain champen choupan kabab ghanta ghar chops multani chops', 'bbq', 'piece', 60, ['mutton', 90], [['spices', 2]], F('oil', 4, 6, 8)),
  D('chargha', 'Chargha (half chicken)', 'chargha lahori chargha steam chargha', 'fried', 'half', 250, ['chickenSkin', 350], [['spices', 4]], F('oil', 15, 20, 25)),
  D('fry_kebab', 'Fry kebab', 'fry kabab fried kebab', 'fried', 'kebab', 60, ['beefMince', 70], [['onion', 10], ['spices', 3]], F('oil', 8, 10, 12)),
  D('manchurian', 'Chicken manchurian', 'manchurian', 'fastfood', 'plate', 250, ['chicken', 120], [['maida', 15], ['ketchup', 30], ['capsicum', 30]], F('oil', 10, 15, 18)),
  D('afghani_burger', 'Afghani burger', 'afghani burger naan roll fries syed agha burger', 'street', 'burger', 250, ['chicken', 40], [['maida', 70], ['potato', 80], ['mayo', 15], ['cabbage', 20]], F('oil', 8, 10, 12)),
  D('patties', 'Chicken patties', 'patties patty puff pastry bakery', 'snack', 'piece', 70, ['chicken', 20], [['maida', 30], ['cream', 5]], F('butter', 12, 12, 12)),
  D('seekh_kebab', 'Seekh kebab', 'seekh kabab beef kebab', 'bbq', 'kebab', 70, ['beefMince', 90], [['onion', 8], ['spices', 3]], F('oil', 1.5, 3.5, 4.5)), // supplier 65-70 g/piece; CoFID kofta 290 kcal/100 g
  D('chapli_kebab', 'Chapli kebab', 'chapli kabab peshawari mardani chapli taru jabba chapli toray kabab anda chapli alamdar chapli kabab kandahari chapli', 'fried', 'kebab', 120, ['beefMince', 110], [['tomato', 15], ['onion', 15], ['egg', 10], ['makki', 5], ['spices', 4]], F('ghee', 8, 15, 18)),
  D('shami_kebab', 'Shami kebab', 'shami kabab', 'fried', 'kebab', 75, ['beef', 42], [['chanaDal', 20], ['egg', 8], ['spices', 3]], F('oil', 7, 10, 12)), // LFAC 2024: 1 shami = 76 g
  D('fried_fish', 'Fried fish (Lahori)', 'lahori fish fry machli rahu fry rohu fry lahori machli peshawari fish babu fried fish masala fried fish mustard oil fish siddique fish rahu machli', 'fried', 'portion', 130, ['fish', 120], [['besan', 15], ['spices', 3]], F('oil', 10, 16, 18)),

  // Snacks.
  D('samosa', 'Samosa (aloo)', 'aloo samosa potato samosa سموسہ', 'fried', 'samosa', 100, null, [['maida', 33], ['potato', 55], ['peas', 7], ['spices', 3]], F('oil', 13, 15, 16)), // LFAC aloo samosa 100 g, FNDDS 100 g
  D('keema_samosa', 'Samosa (qeema)', 'keema samosa meat samosa', 'fried', 'samosa', 50, ['beefMince', 21], [['maida', 18], ['onion', 6], ['spices', 1.5]], F('oil', 6.5, 8.5, 9)), // LFAC qeema samosa 45 g
  D('pakora', 'Pakoray', 'pakora pakoda bhajia fritters bhajiya ilyasi masjid pakoray ilyasi pakora pakoray abbottabad', 'fried', 'plate', 100, null, [['besan', 30], ['onion', 30], ['potato', 20], ['spinach', 10], ['spices', 2]], F('oil', 14, 18, 20)),
  D('dahi_bhalla', 'Dahi bhalla', 'dahi baray dahi vada dahi bade amritsari dahi bhallay dilbahar dahi baray hafiz dahi bhalle', 'fried', 'plate', 220, null, [['mash', 30], ['dahi', 120], ['sugar', 6], ['spices', 2]], F('oil', 8, 10, 12)),
  D('chana_chaat', 'Chana chaat', 'chaat chickpea chaat chana chat chole chaat rajoo ki chaat shah alami chana chaat bohri bazaar chaat', 'snack', 'plate', 180, null, [['kabuli', 40], ['potato', 30], ['onion', 15], ['tomato', 20], ['sugar', 3], ['spices', 3]], NOFAT),
  D('aloo_chaat', 'Aloo chaat', 'aloo chaat alu chaat aaloo chaat aloo chat alu chat potato chaat chatpatay aloo آلو چاٹ', 'snack', 'plate', 200, null, [['potato', 150], ['kabuli', 15], ['onion', 15], ['tomato', 15], ['sugar', 8], ['spices', 3]], NOFAT), // boiled potato, imli chutney (sugar), chaat masala; QK's phone 2026-12-05: was heard as aloo gosht
  // 2 puris (LFAC 68 g each) + ~110 g halwa + ~160 g cholay; fat = puri oil 20 + halwa ghee 16 + cholay oil 10 at home.
  D('halwa_puri', 'Halwa puri plate (2 puri, halwa, cholay)', 'halwa puri plate nashta thaal puri halwa halwa poori peshawari halwa puri sadiq halwa puri taj mahal halwa puri chand sahab halwa puri peshori halwa puri', 'fried', 'plate', 400, null, [['atta', 90], ['suji', 35], ['sugar', 30], ['kabuli', 45], ['onion', 25], ['tomato', 35], ['spices', 5]], F('ghee', 46, 58, 66)),
  D('suji_halwa', 'Suji halwa', 'halwa sooji halwa', 'sweet', 'katori', 110, null, [['suji', 35], ['sugar', 30]], F('ghee', 16, 20, 24)), // CoFID 17-799: 342 kcal/100 g

  // Fast food (chains). Built as recipes; official chain values can override them in js/menus.js.
  D('zinger_burger', 'Zinger / crispy chicken burger', 'zinger krunch crispy chicken burger', 'fastfood', 'burger', 200, ['chickenBreast', 110], [['bun', 60], ['maida', 15], ['mayo', 12], ['cabbage', 10]], F('oil', 8, 10, 12)),
  D('mighty_zinger', 'Double fillet burger (Mighty Zinger)', 'mighty zinger double', 'fastfood', 'burger', 300, ['chickenBreast', 210], [['bun', 65], ['maida', 28], ['mayo', 16], ['cheese', 14], ['cabbage', 12]], F('oil', 15, 18, 20)),
  D('beef_burger', 'Beef burger (two patties, cheese)', 'big mac whopper beef burger', 'fastfood', 'burger', 220, ['beefMince', 90], [['bun', 75], ['cheese', 14], ['mayo', 15], ['cabbage', 20], ['ketchup', 5]], NOFAT),
  D('chicken_burger', 'Chicken patty burger', 'mcchicken chicken burger patty', 'fastfood', 'burger', 150, ['chickenMince', 65], [['bun', 55], ['maida', 12], ['mayo', 6], ['cabbage', 10]], F('oil', 6, 6, 8)),
  D('fried_chicken', 'Fried chicken piece', 'hot and crispy piece broast fried chicken', 'fastfood', 'piece', 110, ['chickenSkin', 100], [['maida', 12], ['spices', 2]], F('oil', 8, 10, 12)),
  D('broast', 'Broast (quarter)', 'broast chicken quarter', 'fastfood', 'quarter', 260, ['chickenSkin', 200], [['maida', 25], ['spices', 3]], F('oil', 18, 22, 25)),
  D('nuggets', 'Chicken nuggets (6 pieces)', 'nuggets mcnuggets', 'fastfood', 'box', 100, ['chickenMince', 72], [['maida', 20]], F('oil', 13, 14, 15)), // FNDDS 307 kcal/100 g
  D('fries', 'French fries (regular)', 'fries chips french fries', 'fastfood', 'regular', 110, null, [['potato', 230]], F('oil', 16, 16, 18)), // FNDDS 289 (restaurant) to 312 kcal/100 g
  D('pizza_slice', 'Pizza slice (medium, chicken)', 'pizza slice chicken tikka fajita', 'fastfood', 'slice', 110, ['chicken', 15], [['maida', 40], ['mozzarella', 25], ['tomato', 15]], F('oil', 4, 5, 6)),
  D('club_sandwich', 'Club sandwich', 'club sandwich', 'fastfood', 'sandwich', 230, ['chicken', 60], [['bread', 90], ['egg', 25], ['mayo', 15], ['cheese', 14], ['cabbage', 15], ['tomato', 15]], NOFAT),
  D('sub_6', 'Sub sandwich (6 inch, chicken)', 'sub chicken tikka teriyaki', 'fastfood', 'sub', 200, ['chickenBreast', 70], [['bread', 75], ['cabbage', 25], ['tomato', 20], ['mayo', 6]], NOFAT, { topping: ['cheese', 14, 'Cheese'] }),
  D('shawarma', 'Chicken shawarma', 'shawarma shwarma wrap chicken cheese shawarma arabic shawarma turkish shawarma shwarma roll', 'fastfood', 'shawarma', 200, ['chicken', 70], [['maida', 50], ['mayo', 20], ['cabbage', 30], ['spices', 3]], F('oil', 4, 6, 8)),
  D('wings', 'Chicken wings (6)', 'wings hot wings korean wings', 'fastfood', 'serving', 150, ['chickenSkin', 150], [['maida', 10], ['ketchup', 15]], F('oil', 10, 12, 14)),
  D('loaded_fries', 'Loaded fries', 'loaded fries nashville bomber elote', 'fastfood', 'regular', 220, ['chicken', 40], [['potato', 230], ['cheese', 25], ['mayo', 15]], F('oil', 14, 16, 18)),
  D('creamy_pasta', 'Creamy chicken pasta', 'pasta alfredo fettuccine creamy chicken pasta', 'fastfood', 'plate', 350, ['chicken', 80], [['pasta', 90], ['cream', 40], ['cheese', 20], ['spices', 3]], F('oil', 6, 10, 12)),
  D('lasagna', 'Lasagna', 'lasagne lasagna', 'fastfood', 'portion', 300, ['beefMince', 70], [['pasta', 60], ['mozzarella', 40], ['cream', 20], ['tomato', 60]], F('oil', 6, 10, 12)),
  D('grilled_chicken_meal', 'Grilled chicken with sauce, rice and veg', 'grilled chicken steak moroccan tarragon chicken fillet cafe', 'fastfood', 'plate', 400, ['chickenBreast', 200], [['rice', 50], ['mixedVeg', 80], ['cream', 20], ['spices', 3]], F('oil', 8, 12, 15)),
  D('egg_fried_rice', 'Egg fried rice', 'egg fried rice chinese rice', 'fastfood', 'plate', 300, ['egg', 50], [['rice', 80], ['mixedVeg', 60], ['ketchup', 5]], F('oil', 10, 16, 20)),
  D('chow_mein', 'Chicken chow mein', 'chow mein chowmein noodles chinese', 'fastfood', 'plate', 350, ['chicken', 70], [['pasta', 80], ['mixedVeg', 80], ['ketchup', 10]], F('oil', 10, 16, 20)),
  D('cheesy_pizza_slice', 'Pizza slice (Pakistani, extra cheese)', 'pakistani pizza crown crust stuffed crust kabab crust cheesy', 'fastfood', 'slice', 130, ['chicken', 25], [['maida', 42], ['mozzarella', 35], ['mayo', 6], ['capsicum', 8]], F('oil', 5, 6, 7)),
  // 30 Dec 2026: "500g chicken breast" was logged as chicken tikka, and "diet coke" as a full-sugar cola. 200 g raw gives
  // about 150 g cooked (USDA cooking yield for chicken breast, about 75%).
  D('chicken_breast_plain', 'Chicken breast, cooked plain', 'plain chicken breast grilled chicken breast boiled chicken breast baked chicken breast cooked chicken breast chicken fillet', 'bbq', 'piece', 150, ['chickenBreast', 200], [['spices', 1]], F('oil', 1, 5, 8)),
  D('diet_cola', 'Diet / zero-sugar soft drink (can)', 'diet coke coke zero diet cola zero cola pepsi max diet pepsi pepsi zero 7up zero sprite zero zero sugar coke sugar free coke sugar free cola diet drink zero drink', 'drink', 'can', 330, null, [], NOFAT),
  D('cola', 'Cola / soft drink (can)', 'pepsi coke 7up sprite soft drink', 'drink', 'can', 345, null, [['sugar', 36]], NOFAT),
  D('milkshake', 'Milkshake', 'shake mango shake', 'drink', 'glass', 300, null, [['milk', 250], ['sugar', 25], ['cream', 20]], NOFAT),

  // Street carts and stalls.
  D('bun_kebab', 'Bun kebab', 'bun kabab anda bun anda wala bun kabab bun kebab with egg nursery bun kabab tipu burger bun kabab', 'street', 'bun kebab', 160, ['beefMince', 25], [['bun', 60], ['chanaDal', 20], ['egg', 25], ['onion', 15], ['ketchup', 10]], F('oil', 8, 10, 12)), // bun + lentil-heavy shami patty dipped in egg
  D('anda_shami_burger', 'Anda shami burger', 'anda shami burger egg shami', 'street', 'burger', 205, ['beef', 42], [['bun', 60], ['chanaDal', 20], ['egg', 58], ['cabbage', 15], ['ketchup', 10]], F('oil', 11, 13, 15)), // bun + 75 g shami (LFAC) + fried egg
  D('paratha_roll', 'Chicken paratha roll', 'roll paratha roll chicken roll kathi roll paratha karachi', 'street', 'roll', 190, ['chicken', 65], [['atta', 85], ['mayo', 8], ['ketchup', 8], ['onion', 20], ['spices', 3]], F('ghee', 10, 14, 16)), // LFAC kabab roll 183 g with 71 g carbs
  D('gol_gappay', 'Gol gappay (plate of 6)', 'gol gappay pani puri gol gappe nisbat gol gappay golgappa gol gappe lahori panipuri khatay meethay gol gappay aminpur gol gappay pani puri prince road', 'street', 'plate', 150, null, [['suji', 24], ['kabuli', 10], ['potato', 30], ['sugar', 8], ['spices', 3]], F('oil', 6, 7, 8)),
  D('fruit_chaat', 'Fruit chaat', 'fruit chaat', 'street', 'plate', 200, null, [['banana', 60], ['apple', 60], ['mango', 40], ['sugar', 6], ['spices', 1]], NOFAT),
  D('samosa_chaat', 'Samosa chaat', 'samosa chaat chana samosa', 'street', 'plate', 250, null, [['maida', 25], ['potato', 40], ['kabuli', 30], ['dahi', 50], ['onion', 15], ['sugar', 6], ['spices', 3]], F('oil', 10, 12, 13)),
  D('pav_bhaji', 'Pav bhaji (2 pav)', 'pav bhaji pao bhaji paav bhaji', 'street', 'plate', 300, null, [['bun', 80], ['potato', 80], ['mixedVeg', 60], ['peas', 20], ['tomato', 60], ['onion', 30], ['capsicum', 20], ['spices', 5]], F('butter', 18, 25, 30)), // bhaji ~220 g + 2 pav (40 g each), butter in the bhaji and on the pav
  D('roasted_chana', 'Roasted chana (bhunay chanay)', 'bhunay chanay bhune chane bhuna chana roasted chickpeas', 'snack', 'handful', 30, null, [['kabuli', 31]], NOFAT),
  D('bhutta', 'Bhutta (roasted corn)', 'bhutta corn cob makai', 'street', 'cob', 100, null, [['cornBoiled', 100]], NOFAT), // 26 Dec 2026: two sets of street samples, 103 and 106 kcal per 100 g (doi 10.1002/fsn3.1753 and 10.3389/ijph.2022.1604558). Now fresh corn, not dried maize flour

  // Sweets.
  D('zarda', 'Zarda (sweet rice)', 'zarda meethay chawal', 'sweet', 'plate', 200, null, [['rice', 60], ['sugar', 30], ['nuts', 5]], F('ghee', 12, 15, 18)),
  D('kunafa', 'Kunafa', 'kunafa knafeh', 'sweet', 'piece', 150, null, [['vermicelli', 40], ['mozzarella', 30], ['sugar', 30]], F('ghee', 15, 18, 20)),
  D('biscuits', 'Biscuits (3)', 'biscuit biscuits cookies rusk papay', 'sweet', 'pack', 30, null, [['maida', 20], ['sugar', 6]], F('oil', 5, 5, 5)),
  D('donut', 'Glazed donut', 'donut doughnut', 'sweet', 'donut', 55, null, [['maida', 25], ['sugar', 12], ['milk', 5]], F('oil', 9, 10, 11)),
  D('ice_cream', 'Ice cream (2 scoops)', 'ice cream icecream scoop kulfi', 'sweet', 'cup', 140, null, [['iceCream', 140]], NOFAT),
  D('rabri', 'Rabri', 'rabri rabdi haji rabri dehli rabri delhi rabri burns road rabri rabri doodh karachi', 'sweet', 'katori', 120, null, [['milk', 300], ['sugar', 20], ['nuts', 3]], NOFAT),
  D('ras_malai', 'Ras malai', 'ras malai rasmalai inayat ras malai sialkoti ras malai', 'sweet', 'piece', 60, null, [['paneer', 20], ['milk', 60], ['sugar', 10], ['nuts', 2]], NOFAT),
  D('mithai', 'Mithai (barfi, chamcham)', 'mithai barfi chamcham milk cake sweets khoya barfi mishri wama chakwal barfi bengali mithai faisalabad', 'sweet', 'piece', 45, null, [['khoya', 29], ['sugar', 4], ['nuts', 1]], NOFAT), // 27 Dec 2026: a nut garnish, so the nut tag is there (kaju and badam barfi are logged as mithai): fail closed. [J]
  // 26 Dec 2026: CoFID (UK) 11-231, burfi, 5 samples: 292 kcal, 11.6 g per 100 g. More khoya, less sugar (was 20 g and 12 g). Protein 19% under
  D('laddu', 'Laddu (besan / motichoor)', 'laddu ladoo laddoo motichoor besan laddu', 'sweet', 'piece', 60, null, [['besan', 25], ['sugar', 20]], F('ghee', 8, 8, 8)), // FNDDS ladoo 60 g at 411 kcal/100 g
  D('sohan_halwa', 'Sohan halwa', 'sohan halwa multani hafiz sohan halwa nawabi sohan halwa derewal sohan halwa qadeemi sohan halwa', 'sweet', 'piece', 50, null, [['sugar', 18], ['milk', 30], ['maida', 8], ['nuts', 7]], F('ghee', 8, 8, 8)), // LFAC 2024: 1 piece 50 g
  D('kulfi', 'Kulfi', 'kulfi khoya kulfi malai kulfi matka kulfi pista kulfi delhi jama masjid kulfi punjabi khoya qulfi shikarpuri kulfi', 'sweet', 'kulfi', 70, null, [['milk', 150], ['sugar', 12], ['nuts', 3]], NOFAT),
  D('falooda', 'Falooda', 'falooda faluda kulfi falooda lahori falooda rabri falooda doodh falooda riaz falooda peshawari falooda yakatoot falooda khoya falooda gola falooda rooh afza falooda', 'sweet', 'glass', 300, null, [['milk', 200], ['sugar', 25], ['iceCream', 60], ['vermicelli', 10], ['nuts', 5]], NOFAT),
  D('nankhatai', 'Nankhatai', 'nankhatai nan khatai', 'sweet', 'piece', 25, null, [['maida', 12], ['sugar', 6]], F('ghee', 6, 6, 6)),
  D('cream_roll', 'Cream roll', 'cream roll bakery', 'sweet', 'piece', 50, null, [['maida', 18], ['cream', 10], ['sugar', 8]], F('butter', 8, 8, 8)),
  D('cake_slice', 'Cake slice', 'cake slice coffee cake sponge chocolate cake fudge cake', 'sweet', 'slice', 70, null, [['maida', 25], ['sugar', 20], ['egg', 10]], F('butter', 10, 10, 10)),
  D('cake_rusk', 'Cake rusk (2)', 'rusk cake rusk', 'sweet', 'pack', 30, null, [['maida', 15], ['sugar', 6], ['egg', 5]], F('oil', 4, 4, 4)),
  D('nimko', 'Nimko (handful)', 'nimko daal moth namkeen', 'snack', 'handful', 30, null, [['besan', 19], ['peanuts', 4], ['spices', 1]], F('oil', 6.5, 6.5, 6.5)), // 26 Dec 2026: CoFID (UK) 17-764, Bombay mix, 20 samples: 503 kcal, 18.8 g per 100 g. More besan, some peanuts (which also puts it under the nut and peanut allergy rules)
  D('paan', 'Paan (sweet)', 'paan pan meetha paan', 'snack', 'paan', 15, null, [['sugar', 10], ['nuts', 3]], NOFAT),
  D('kheer', 'Kheer', 'rice kheer chawal ki kheer peshawari kheer firni peshawari sheer berenj', 'sweet', 'katori', 150, null, [['milk', 150], ['rice', 14], ['sugar', 18], ['nuts', 3]], NOFAT), // LFAC/CUH carbs imply ~160 kcal/100 g
  D('gulab_jamun', 'Gulab jamun', 'gulab jaman', 'fried', 'piece', 40, null, [['khoya', 10], ['maida', 4], ['sugar', 12]], F('ghee', 2, 2.5, 3)), // CoFID 273-306 kcal/100 g; LFAC 36 g
  D('gajar_halwa', 'Gajar ka halwa', 'gajrela carrot halwa', 'sweet', 'katori', 150, null, [['carrot', 140], ['milk', 100], ['sugar', 28], ['khoya', 15], ['nuts', 4]], F('ghee', 14, 18, 22)), // CoFID 354 kcal/100 g (CUH lower): ~290
  D('jalebi', 'Jalebi', 'jalaibi afghani jalebi', 'fried', 'plate', 100, null, [['maida', 30], ['sugar', 45]], F('ghee', 12, 14, 15)),
  D('sheer_khurma', 'Sheer khurma', 'sheer korma seviyan suwaiah', 'sweet', 'katori', 200, null, [['milk', 200], ['vermicelli', 20], ['sugar', 30], ['nuts', 10], ['dates', 10]], F('ghee', 6, 8, 10)), // LFAC 2024: 37 g carbs/100 g

  // Drinks.
  D('chai', 'Chai (doodh patti)', 'tea doodh patti chai milk tea چائے chaah sheer chai shiday chai tandoori chai gurr chai dhaba chai', 'drink', 'cup', 150, null, [['milk', 100], ['sugar', 10]], NOFAT),
  D('chai_no_sugar', 'Chai (no sugar)', 'chai bina cheeni sugar free chai pheeki chai tea without sugar', 'drink', 'cup', 150, null, [['milk', 100]], NOFAT),
  D('sugarcane_juice', 'Sugarcane juice (ganne ka ras)', 'ganne ka ras ganay ka ras ganna juice sugarcane juice گنے کا رس', 'drink', 'glass', 300, null, [['caneJuice', 300]], NOFAT),
  D('kehwa', 'Kehwa (green tea)', 'kehwa qehwa green tea peshawari qehwa green chai kawha qawa northern qawa peshawari chai peshawari kehwa haji chai kehwa namak wala kehwa qissa khwani qehwa', 'drink', 'cup', 150, null, [['sugar', 5]], NOFAT),
  D('sweet_lassi', 'Lassi (sweet)', 'meethi lassi feeka lassi', 'drink', 'glass', 300, null, [['dahi', 200], ['milk', 50], ['sugar', 25]], NOFAT),
  D('salted_lassi', 'Lassi (salted)', 'namkeen lassi chaas lassi namkeen chhachh chaach shomleh shlombeh shlombe shalombay triwai shlombay shulambay diltar dilter', 'drink', 'glass', 300, null, [['dahi', 200]], NOFAT),

  // Fruit and milk (by the piece or glass).
  D('banana', 'Banana (kela)', 'kela kelay banana', 'fruit', 'banana', 100, null, [['banana', 100]], NOFAT),
  D('apple', 'Apple (seb)', 'seb apple', 'fruit', 'apple', 150, null, [['apple', 150]], NOFAT),
  D('mango', 'Mango (aam)', 'aam mango sindhri chaunsa langra dasehri anwar ratol سندھڑی چونسا', 'fruit', 'mango', 200, null, [['mango', 200]], NOFAT),
  D('orange', 'Orange (malta / kinnow)', 'malta kinnow kinu orange santra sargodha kinnow narangi نارنگی feuter musambi mosambi blood orange', 'fruit', 'orange', 130, null, [['orange', 130]], NOFAT),
  D('guava', 'Guava (amrood)', 'amrood guava kohati amrood kohat guava', 'fruit', 'guava', 150, null, [['guava', 150]], NOFAT), // 26 Dec 2026: Food Composition Table for Pakistan and CoFID (UK) 14-118: mean 50 kcal, 0.9 g protein per 100 g; fixed by the guava row
  D('dates', 'Dates (khajoor)', 'khajoor khajoorain dates begum jangi begum jangi khajoor muzawati mazafati panjguri khajoor turbati khajoor aseel dhakki khajoor کھجور', 'fruit', 'date', 8, null, [['dates', 8]], NOFAT),
  D('milk_glass', 'Milk (glass)', 'doodh milk glass of milk', 'drink', 'glass', 250, null, [['milk', 250]], NOFAT),

  // Eggs and sides.
  D('anda_fry', 'Fried egg (anda fry)', 'fried egg anda', 'egg', 'egg', 46, ['egg', 50], [], F('oil', 3, 5, 7)), // 26 Dec 2026: CoFID (UK) 12-944, egg fried in oil: 200 kcal, 14.7 g per 100 g. Less oil stays on the egg (was 4 g)
  D('omelette', 'Omelette (2 eggs)', 'omelet anday ka khagina', 'egg', 'omelette', 125, ['egg', 100], [['onion', 15], ['tomato', 15], ['spices', 2]], F('oil', 9, 12, 14)), // FNDDS/CoFID 191 kcal/100 g
  D('boiled_egg', 'Boiled egg', 'ublay anday egg', 'egg', 'egg', 50, ['egg', 50], [], NOFAT),
  D('raita', 'Raita', 'raita yogurt', 'side', 'katori', 100, null, [['dahi', 90], ['cucumber', 15]], NOFAT),
  // Spoken as an extra: "1 teaspoon ghee ke saath" (QK on his phone, 2026-11-30). 1 tsp ghee ≈ 5 g (USDA SR 171411).
  // Cooking oil said on its own ("1 teaspoon of oil", QK's phone, 2026-11-30). 1 tsp ≈ 4.5 g of oil (5 ml × 0.92 g/ml).
  D('oil_tsp', 'Cooking oil (1 teaspoon)', 'oil cooking oil olive oil tel teaspoon oil tsp oil', 'side', 'tsp', 4.5, null, [['oil', 4.5]], NOFAT),
  D('ghee_tsp', 'Ghee (1 teaspoon)', 'ghee desi ghee teaspoon ghee tsp ghee chamach ghee chammach ghee ghyo desi ghyo', 'side', 'tsp', 5, null, [['ghee', 5]], NOFAT),
  D('butter_tsp', 'Butter (1 teaspoon)', 'butter makhan makkhan teaspoon butter desi makhan white butter makhni', 'side', 'tsp', 5, null, [['butter', 5]], NOFAT),
  D('dahi', 'Dahi (plain yogurt)', 'yogurt curd dahin masteh mastay maste', 'side', 'katori', 150, null, [['dahi', 150]], NOFAT),
  D('salad', 'Salad (kachumber)', 'salad kachumber', 'side', 'plate', 100, null, [['tomato', 40], ['onion', 30], ['cucumber', 30]], NOFAT),
  // UAE and the Gulf: Emirati, Yemeni/Saudi rice, Levantine, Iranian, cafeteria. Serving sizes follow
  // typical UAE restaurant plates; build-ups checked against published values where they exist
  // (Saudi MOH, FatSecret, USDA hummus/tabbouleh) — see docs/NUTRITION.md.
  D('chicken_mandi', 'Chicken mandi (quarter chicken)', 'mandi mendi yemeni chicken mandi rice', 'rice', 'plate', 450, ['chicken', 150], [['rice', 100], ['onion', 15], ['nuts', 5], ['spices', 4]], F('ghee', 12, 18, 25)),
  D('lamb_mandi', 'Lamb mandi', 'mandi lamb laham mandi madfoon lamb', 'rice', 'plate', 450, ['lamb', 160], [['rice', 100], ['onion', 15], ['nuts', 5], ['spices', 4]], F('ghee', 15, 22, 30)),
  D('chicken_machboos', 'Chicken machboos', 'machboos majboos emirati chicken rice', 'rice', 'plate', 450, ['chicken', 150], [['rice', 100], ['onion', 30], ['tomato', 30], ['spices', 5]], F('ghee', 10, 15, 20)),
  D('lamb_machboos', 'Lamb machboos', 'machboos lamb majboos laham', 'rice', 'plate', 450, ['lamb', 150], [['rice', 100], ['onion', 30], ['tomato', 30], ['spices', 5]], F('ghee', 12, 18, 24)),
  D('fish_machboos', 'Fish machboos', 'machboos samak fish rice hamour kingfish', 'rice', 'plate', 450, ['fish', 140], [['rice', 100], ['onion', 30], ['tomato', 30], ['spices', 5]], F('oil', 10, 15, 20)),
  D('chicken_kabsa', 'Chicken kabsa', 'kabsa kabsah saudi chicken rice', 'rice', 'plate', 450, ['chicken', 150], [['rice', 100], ['tomato', 40], ['onion', 20], ['nuts', 5], ['spices', 4]], F('oil', 10, 15, 20)),
  D('chelo_rice', 'Chelo rice with butter', 'chelo kabab rice persian rice iranian', 'rice', 'plate', 300, null, [['rice', 100]], F('butter', 8, 12, 15)),
  D('harees', 'Harees (Emirati)', 'harees harris emirati wheat chicken', 'curry', 'bowl', 250, ['chicken', 60], [['dalia', 55]], F('ghee', 6, 10, 14)),
  D('hummus', 'Hummus', 'hummus houmous humus chickpea dip', 'side', 'plate', 150, null, [['kabuli', 35], ['tahini', 20], ['spices', 2]], F('oil', 8, 12, 15)),
  D('mutabbal', 'Mutabbal (moutabal)', 'mutabbal moutabal baba ghanoush eggplant dip', 'side', 'plate', 150, null, [['eggplant', 120], ['tahini', 15], ['dahi', 15]], F('oil', 5, 10, 12)),
  D('labneh', 'Labneh', 'labneh labne labna', 'side', 'plate', 100, null, [['greekYogurt', 80], ['cream', 15]], F('oil', 6, 10, 12)),
  D('foul_medames', 'Foul medames', 'foul ful medames fava beans', 'curry', 'bowl', 250, null, [['favaCooked', 180], ['tahini', 5], ['tomato', 20], ['spices', 2]], F('oil', 8, 12, 15)),
  D('fattoush', 'Fattoush', 'fattoush fatoush salad', 'side', 'bowl', 250, null, [['cucumber', 60], ['tomato', 60], ['cabbage', 50], ['parsley', 20], ['pita', 20]], F('oil', 10, 15, 18)),
  D('tabbouleh', 'Tabbouleh', 'tabbouleh tabouli taboule', 'side', 'bowl', 200, null, [['parsley', 100], ['tomato', 50], ['dalia', 15], ['onion', 10]], F('oil', 10, 15, 18)),
  D('falafel', 'Falafel (piece)', 'falafel falafil tamiya', 'fried', 'piece', 20, null, [['kabuli', 8], ['onion', 3], ['spices', 1]], F('oil', 3, 4, 5)),
  D('falafel_sandwich', 'Falafel sandwich', 'falafel wrap falafel sandwich', 'street', 'wrap', 200, null, [['pita', 70], ['kabuli', 30], ['tahini', 10], ['cabbage', 30], ['tomato', 20]], F('oil', 10, 14, 18)),
  D('kibbeh', 'Kibbeh (fried, piece)', 'kibbeh kubba kibbe', 'fried', 'piece', 60, ['lamb', 20], [['dalia', 20], ['onion', 5], ['nuts', 3]], F('oil', 5, 6, 8)),
  D('shish_tawook', 'Shish tawook (skewer)', 'shish tawook tawouk taouk chicken skewer', 'bbq', 'skewer', 120, ['chickenBreast', 170], [['dahi', 15], ['spices', 3]], F('oil', 5, 8, 10)),
  D('mixed_grill', 'Mixed grill (platter, meat only)', 'mixed grill arabic grill kofta tikka tawook platter', 'bbq', 'platter', 350, ['chickenBreast', 170], [['lamb', 100], ['beefMince', 100], ['onion', 20], ['spices', 4]], F('oil', 10, 15, 20)),
  D('koobideh_kebab', 'Koobideh kebab (skewer)', 'koobideh kubideh kabab persian kebab', 'bbq', 'skewer', 100, ['beefMince', 130], [['onion', 10], ['spices', 2]], NOFAT),
  D('joojeh_kebab', 'Joojeh kebab (skewer)', 'joojeh jujeh chicken kabab saffron', 'bbq', 'skewer', 200, ['chickenBreast', 250], [['spices', 3]], F('butter', 8, 10, 14)),
  D('manakish_zaatar', 'Manakish zaatar', 'manakish manakeesh manaeesh zaatar zatar', 'bread', 'piece', 120, null, [['maida', 60], ['sesame', 5]], F('oil', 8, 10, 12)),
  D('manakish_cheese', 'Manakish cheese', 'manakish cheese akkawi jibneh', 'bread', 'piece', 150, null, [['maida', 60], ['mozzarella', 50]], F('oil', 4, 5, 6)),
  D('manakish_meat', 'Lahm bi ajeen (meat manakish)', 'lahm bi ajeen lahmacun meat manakish', 'bread', 'piece', 150, ['beefMince', 50], [['maida', 60], ['onion', 10], ['tomato', 10]], F('oil', 6, 8, 10)),
  D('khameer', 'Khameer bread', 'khameer khamir emirati bread', 'bread', 'bread', 80, null, [['maida', 50], ['sugar', 5]], F('ghee', 4, 5, 6)),
  D('khubz', 'Khubz / Arabic bread', 'khubz khubus kuboos pita arabic bread lebanese bread', 'bread', 'piece', 70, null, [['pita', 70]], NOFAT),
  D('regag', 'Regag (plain)', 'regag rigag emirati thin bread', 'bread', 'sheet', 60, null, [['maida', 40]], F('ghee', 2, 3, 4)),
  // South Indian (Dubai researchers found none in the list, 2026-11-30). Fermented rice + urad batter; IFCT 2017 ranges.
  D('masala_dosa', 'Masala dosa', 'dosa masala dosa plain dosa rava dosa ghee roast podi dosa mysore dosa', 'bread', 'dosa', 200, null, [['rice', 55], ['mash', 15], ['potato', 80], ['onion', 15], ['spices', 3]], F('oil', 8, 12, 15)),
  D('idli', 'Idli (2)', 'idli idly idlis podi idli thatte idli', 'bread', 'idli', 120, null, [['rice', 28], ['mash', 10]], NOFAT),
  D('chebab', 'Chebab (Emirati)', 'chebab chabab emirati chebab', 'bread', 'pancake', 50, null, [['maida', 20], ['egg', 8], ['sugar', 3]], F('butter', 3, 4, 5)),
  D('kerala_parotta', 'Kerala parotta', 'parotta porotta malabar paratha', 'bread', 'parotta', 90, null, [['maida', 55]], F('oil', 10, 12, 14)),
  D('bun_maska', 'Bun maska', 'bun maska butter bun', 'bread', 'bun', 80, null, [['bun', 65]], F('butter', 10, 15, 18)),
  D('chips_oman_paratha', 'Chips Oman paratha', 'chips oman paratha roll cafeteria', 'street', 'roll', 140, null, [['maida', 50], ['cheese', 15], ['crisps', 25], ['ketchup', 5]], F('oil', 8, 10, 12)),
  // Café drinks (a regular/medium cup; milk is whole unless the café says otherwise)
  D('latte', 'Caffè latte', 'latte cafe latte caffe latte', 'drink', 'cup', 350, null, [['milk', 250]], NOFAT),
  D('cappuccino', 'Cappuccino', 'cappuccino capuccino', 'drink', 'cup', 240, null, [['milk', 150]], NOFAT),
  D('flat_white', 'Flat white', 'flat white', 'drink', 'cup', 180, null, [['milk', 120]], NOFAT),
  D('spanish_latte', 'Spanish latte', 'spanish latte condensed milk latte', 'drink', 'cup', 300, null, [['milk', 200], ['condensedMilk', 30]], NOFAT),
  D('iced_latte', 'Iced latte', 'iced latte cold latte', 'drink', 'cup', 350, null, [['milk', 200]], NOFAT),
  D('caramel_macchiato', 'Caramel macchiato', 'caramel macchiato', 'drink', 'cup', 350, null, [['milk', 250], ['sugar', 20]], NOFAT),
  D('frappuccino', 'Frappuccino (blended coffee)', 'frappuccino frappe blended coffee', 'drink', 'cup', 400, null, [['milk', 150], ['sugar', 40], ['cream', 20]], NOFAT),
  D('iced_capp', 'Iced Capp', 'iced capp iced cappuccino tim hortons', 'drink', 'cup', 400, null, [['cream', 50], ['milk', 100], ['sugar', 35]], NOFAT),
  D('coffee_cream_sugar', 'Coffee with cream and sugar', 'coffee double double regular coffee milk coffee', 'drink', 'cup', 300, null, [['cream', 15], ['sugar', 8]], NOFAT),
  D('fresh_juice', 'Fresh juice (orange or mixed fruit)', 'juice fresh juice cocktail juice orange juice mango juice', 'drink', 'glass', 300, null, [['orange', 250], ['sugar', 15]], NOFAT),
  D('protein_shake', 'Protein shake (whey + milk)', 'protein shake whey shake', 'drink', 'shake', 300, null, [['whey', 30], ['milkLow', 250]], NOFAT),
  // 31 Dec 2026 (typed-food test): these four found the wrong food or none. Composed from the ingredients above; amounts [J].
  D('protein_bar', 'Protein bar', 'protein bar whey bar', 'snack', 'bar', 60, null, [['whey', 20], ['oats', 15], ['peanuts', 10], ['sugar', 8]], NOFAT, { packaged: true }),
  D('baked_potato', 'Baked potato (plain)', 'baked potato jacket potato roast potato', 'snack', 'potato', 200, null, [['potato', 240]], NOFAT),
  D('tuna_plain', 'Tuna (plain)', 'tuna tinned tuna canned tuna tuna chunks tuna steak', 'snack', 'tin', 110, ['tuna', 115], [], NOFAT),
  D('chicken_thigh', 'Chicken thigh (cooked, with skin)', 'chicken thigh chicken leg thigh piece roast chicken thigh', 'bbq', 'thigh', 100, ['chickenSkin', 130], [], F('oil', 2, 5, 5)),
  D('croissant', 'Croissant (butter)', 'croissant croissan biscuit', 'snack', 'croissant', 60, null, [['maida', 30]], F('butter', 13, 13, 13)),
  D('onion_rings', 'Onion rings', 'onion rings', 'fried', 'portion', 120, null, [['onion', 60], ['maida', 25]], F('oil', 18, 22, 26)),
  D('garlic_bread', 'Garlic bread', 'garlic bread', 'bread', 'piece', 40, null, [['maida', 25], ['garlic', 2]], F('butter', 6, 8, 10)),
  D('toum', 'Garlic sauce (toum)', 'toum garlic sauce garlic dip', 'side', 'tub', 30, null, [['garlic', 5]], F('oil', 19, 19, 19)), // oil whipped with lemon juice and water: ~600 kcal per 100 g
  D('karak_chai', 'Karak chai', 'karak chai karak tea cafeteria tea', 'drink', 'cup', 150, null, [['evapMilk', 50], ['sugar', 12]], NOFAT),
  D('luqaimat', 'Luqaimat (piece)', 'luqaimat lugaimat awamat dumplings', 'sweet', 'piece', 15, null, [['maida', 8], ['dateSyrup', 4]], F('oil', 3, 3.5, 4)),
  D('balaleet', 'Balaleet', 'balaleet sweet vermicelli egg', 'sweet', 'plate', 200, null, [['vermicelli', 50], ['sugar', 20], ['egg', 50]], F('ghee', 8, 10, 12)),
  D('beef_fry', 'Kerala beef fry', 'beef fry beef ularthiyathu kerala', 'curry', 'plate', 150, ['beef', 150], [['coconut', 10], ['onion', 20], ['spices', 3]], F('oil', 10, 15, 20)),
  D('chicken_adobo', 'Chicken adobo', 'adobo filipino chicken', 'curry', 'portion', 200, ['chickenSkin', 180], [['onion', 10], ['spices', 3]], F('oil', 5, 8, 10)),
  D('sisig', 'Sisig (chicken)', 'sisig sizzling filipino', 'curry', 'plate', 200, ['chickenSkin', 150], [['mayo', 15], ['onion', 20]], F('oil', 5, 8, 10)),
  // Western café and restaurant food, as served in Pakistani cafés (Gloria Jean's, Butlers, Espresso, Cosa Nostra,
  // Tuscany Courtyard, Café Aylanto). Portions are a café plate; each line names the reference it was checked against.
  // Sides that are ordered separately (fries, mash, a soup's bread) are their own dishes.
  // Breakfast
  D('pancakes', 'Pancakes (2, with syrup and butter)', 'pancake pancakes hotcakes pan cake', 'sweet', 'plate', 190, null, [['maida', 60], ['milk', 90], ['egg', 25], ['sugar', 8], ['syrup', 30]], F('butter', 8, 12, 14)), // FNDDS pancakes w/ butter & syrup ~250 kcal/100 g; 2 pancakes + syrup ≈ 450-550
  D('waffles', 'Waffle (with syrup and butter)', 'waffle waffles belgian waffle', 'sweet', 'plate', 170, null, [['maida', 55], ['milk', 60], ['egg', 25], ['sugar', 10], ['syrup', 30]], F('butter', 12, 15, 18)), // FNDDS waffle 291 kcal/100 g (~120 g Belgian) + syrup & butter ≈ 480
  D('french_toast', 'French toast (2 slices, with syrup)', 'french toast eggy bread', 'sweet', 'plate', 175, null, [['bread', 70], ['egg', 50], ['milk', 40], ['sugar', 5], ['syrup', 20]], F('butter', 8, 10, 14)), // FNDDS french toast 229 kcal/100 g; 2 slices + syrup ≈ 400-450
  D('eggs_benedict', 'Eggs Benedict (2 eggs, hollandaise)', 'eggs benedict egg benedict eggs benny hollandaise', 'egg', 'plate', 260, ['chickenBreast', 40], [['bread', 60], ['egg', 110]], F('butter', 15, 20, 24)), // café/chain values 500-750 kcal
  D('scrambled_eggs', 'Scrambled eggs (2 eggs)', 'scrambled eggs scrambled egg anda bhurji bhurji', 'egg', 'plate', 120, ['egg', 100], [['milk', 20]], F('butter', 5, 8, 10)), // FNDDS scrambled egg 149-212 kcal/100 g
  D('english_breakfast', 'Full English breakfast', 'english breakfast full english fry up big breakfast', 'egg', 'plate', 500, ['sausage', 100], [['egg', 100], ['bakedBeans', 100], ['mushroom', 50], ['tomato', 50], ['bread', 56], ['potato', 60]], F('oil', 12, 18, 24)), // CoFID/UK chains: full English ≈ 800-1000 kcal
  D('avocado_toast', 'Avocado toast (sourdough, 1 egg)', 'avocado toast avo toast smashed avocado avocado', 'bread', 'plate', 205, null, [['bread', 70], ['avocado', 80], ['egg', 50], ['spices', 2]], F('oil', 3, 5, 7)), // café values 350-500 kcal
  D('bagel_cream_cheese', 'Bagel with cream cheese', 'bagel bagels cream cheese bagel', 'bread', 'bagel', 130, null, [['bagel', 100], ['creamCheese', 30]], NOFAT), // Starbucks plain bagel 280 + cream cheese 100
  D('oatmeal', 'Oatmeal / porridge (with milk)', 'oatmeal oats porridge overnight oats', 'sweet', 'bowl', 260, null, [['oats', 50], ['milk', 200], ['honey', 10]], NOFAT), // FNDDS oatmeal with milk ~120 kcal/100 g
  D('granola_yogurt', 'Granola with yogurt (parfait)', 'granola parfait yogurt bowl yoghurt granola muesli', 'sweet', 'bowl', 260, null, [['granola', 50], ['greekYogurt', 150], ['honey', 10], ['berries', 50]], NOFAT), // café parfaits 300-450 kcal
  D('cereal_milk', 'Cereal with milk (cornflakes)', 'cereal cornflakes corn flakes cereal milk', 'sweet', 'bowl', 245, null, [['cornflakes', 40], ['milk', 200], ['sugar', 5]], NOFAT), // 40 g flakes + 200 ml whole milk ≈ 280
  D('peanut_butter_toast', 'Peanut butter toast (2 slices)', 'peanut butter toast pb toast peanut butter sandwich', 'bread', 'serving', 88, null, [['bread', 56], ['peanutButter', 32]], NOFAT), // 2 slices (SR) + 2 tbsp peanut butter (SR) ≈ 340
  D('muffin', 'Muffin (blueberry / chocolate)', 'muffin muffins blueberry muffin chocolate muffin', 'sweet', 'muffin', 115, null, [['maida', 45], ['sugar', 25], ['egg', 15], ['milk', 20], ['berries', 15]], F('oil', 16, 16, 16)), // FNDDS blueberry muffin 377 kcal/100 g; Starbucks 360 (113 g)
  D('cinnamon_roll', 'Cinnamon roll', 'cinnamon roll cinnamon bun cinnabon', 'sweet', 'roll', 120, null, [['maida', 50], ['sugar', 25], ['milk', 20], ['egg', 8], ['creamCheese', 10]], F('butter', 15, 15, 15)), // FNDDS frosted cinnamon roll 372 kcal/100 g
  D('banana_bread', 'Banana bread (slice)', 'banana bread banana loaf banana cake', 'sweet', 'slice', 100, null, [['maida', 30], ['banana', 35], ['sugar', 20], ['egg', 10], ['nuts', 5]], F('butter', 10, 10, 10)), // FNDDS banana bread 326 kcal/100 g
  // Mains
  D('steak', 'Steak with sauce and veg', 'steak beef steak tenderloin sirloin ribeye rib eye pepper steak mushroom steak', 'fastfood', 'plate', 290, ['beefSteak', 230], [['cream', 25], ['mixedVeg', 80], ['spices', 3]], F('butter', 5, 8, 12)), // ~170 g cooked steak (SR sirloin) + sauce + veg ≈ 550-600; fries or mash logged on their own
  D('fish_and_chips', 'Fish and chips', 'fish and chips fish chips fish n chips battered fish', 'fastfood', 'plate', 400, ['fish', 180], [['maida', 30], ['potato', 250], ['mayo', 25]], F('oil', 22, 30, 36)), // CoFID fish & chips ~200-250 kcal/100 g; a plate ≈ 800-1000
  D('roast_chicken', 'Roast chicken (quarter, with potatoes)', 'roast chicken roasted chicken rotisserie chicken', 'fastfood', 'plate', 380, ['chickenSkin', 200], [['potato', 150], ['mixedVeg', 80], ['maida', 5]], F('oil', 8, 12, 16)), // FNDDS roast chicken w/ skin ~220 kcal/100 g + roast potatoes ≈ 700
  D('spaghetti_bolognese', 'Spaghetti bolognese', 'spaghetti bolognese bolognaise spag bol meat sauce pasta mince pasta', 'fastfood', 'plate', 400, ['beefMince', 100], [['pasta', 90], ['tomato', 120], ['onion', 30], ['cheese', 10]], F('oil', 6, 10, 12)), // CoFID 130-160 kcal/100 g; restaurant plates 650-850
  D('pasta_arrabbiata', 'Penne arrabbiata (red sauce pasta)', 'arrabbiata arrabiata arabiata penne red sauce pasta tomato pasta marinara', 'fastfood', 'plate', 380, null, [['pasta', 100], ['tomato', 150], ['garlic', 5], ['cheese', 8], ['spices', 3]], F('oil', 10, 15, 18)), // restaurant penne arrabbiata 500-650 kcal
  D('mac_and_cheese', 'Mac and cheese', 'mac and cheese mac n cheese macaroni cheese mac cheese macaroni', 'fastfood', 'plate', 330, null, [['pasta', 80], ['cheese', 50], ['milk', 100], ['maida', 8]], F('butter', 8, 10, 12)), // FNDDS homemade 200-220 kcal/100 g
  D('chicken_parmesan', 'Chicken parmesan (with spaghetti)', 'chicken parmesan chicken parmigiana chicken parm parmigiana', 'fastfood', 'plate', 430, ['chickenBreast', 180], [['maida', 25], ['egg', 10], ['mozzarella', 40], ['tomato', 80], ['pasta', 60]], F('oil', 12, 18, 22)), // restaurant plates 800-1100 kcal
  D('chicken_wrap', 'Chicken wrap (tortilla)', 'wrap tortilla wrap grilled chicken wrap crispy wrap', 'fastfood', 'wrap', 260, ['chickenBreast', 100], [['tortilla', 70], ['cabbage', 30], ['tomato', 20], ['mayo', 20], ['cheese', 15]], F('oil', 3, 5, 7)), // café grilled chicken wraps 450-600 kcal
  D('panini', 'Panini (chicken and cheese)', 'panini panino ciabatta pesto panini', 'fastfood', 'panini', 240, ['chickenBreast', 70], [['bread', 90], ['mozzarella', 40], ['mayo', 12], ['capsicum', 30]], F('butter', 4, 6, 8)), // Costa/Pret paninis 450-600 kcal
  D('grilled_sandwich', 'Grilled sandwich', 'grilled sandwich grill sandwich toastie toasted sandwich chicken cheese sandwich', 'fastfood', 'sandwich', 200, ['chicken', 60], [['bread', 70], ['cheese', 25], ['mayo', 15], ['cabbage', 15], ['tomato', 10]], F('butter', 6, 8, 10)), // café values 450-550 kcal
  D('hot_dog', 'Hot dog', 'hot dog hotdog', 'fastfood', 'hot dog', 160, ['sausage', 75], [['bun', 60], ['ketchup', 15], ['onion', 10]], F('oil', 2, 3, 4)), // FNDDS hot dog in bun ~290 (45 g sausage); jumbo café sausage ≈ 400
  D('caesar_salad', 'Chicken Caesar salad', 'caesar salad caesar cesar salad chicken caesar', 'side', 'plate', 300, ['chickenBreast', 100], [['cabbage', 150], ['bread', 25], ['cheese', 12], ['mayo', 30]], F('oil', 2, 4, 6)), // restaurant chicken Caesar 450-700 kcal
  D('greek_salad', 'Greek salad', 'greek salad horiatiki feta salad', 'side', 'plate', 330, null, [['cucumber', 100], ['tomato', 100], ['onion', 20], ['capsicum', 30], ['feta', 50], ['olives', 20]], F('oil', 10, 14, 18)), // restaurant Greek salad 300-450 kcal
  D('poke_bowl', 'Poke bowl (salmon, rice)', 'poke poké poke bowl salmon bowl tuna poke', 'fastfood', 'bowl', 420, ['salmon', 100], [['rice', 75], ['avocado', 40], ['cucumber', 40], ['soySauce', 15], ['mayo', 10], ['sesame', 3]], NOFAT), // poke chains 500-750 kcal
  D('quesadilla', 'Chicken quesadilla', 'quesadilla quesadillas', 'fastfood', 'plate', 280, ['chicken', 80], [['tortilla', 90], ['cheese', 60], ['capsicum', 20], ['onion', 10], ['cream', 15]], F('oil', 4, 6, 8)), // chain chicken quesadillas 600-900 kcal
  D('burrito', 'Chicken burrito', 'burrito burritos burrito bowl', 'fastfood', 'burrito', 420, ['chicken', 100], [['tortilla', 100], ['rice', 40], ['rajma', 25], ['cheese', 25], ['cream', 20], ['tomato', 40], ['cabbage', 20]], F('oil', 4, 5, 7)), // Chipotle chicken burrito ~1,000; café burritos 700-900
  D('tacos', 'Tacos (2, chicken or beef)', 'taco tacos', 'fastfood', 'plate', 230, ['chicken', 80], [['tortilla', 60], ['cheese', 20], ['cabbage', 20], ['tomato', 20], ['cream', 15]], F('oil', 3, 5, 7)), // 2 soft tacos 400-500 kcal
  D('nachos', 'Nachos (loaded, with cheese)', 'nachos nacho loaded nachos', 'fastfood', 'plate', 260, ['chicken', 50], [['tortillaChips', 80], ['cheese', 40], ['milk', 20], ['tomato', 40], ['cream', 20]], NOFAT), // FNDDS nachos with cheese ~300 kcal/100 g
  D('sushi_roll', 'Sushi roll (8 pieces)', 'sushi sushi roll maki california roll philadelphia roll uramaki', 'snack', 'roll', 230, ['salmon', 40], [['rice', 60], ['sugar', 4], ['avocado', 15], ['creamCheese', 15], ['cucumber', 15], ['soySauce', 10]], NOFAT), // California roll 8 pc ~260, Philadelphia roll ~400; sushi 150-200 kcal/100 g
  D('ramen', 'Ramen (chicken)', 'ramen raman ramen noodles japanese noodle soup', 'fastfood', 'bowl', 550, ['chicken', 80], [['pasta', 90], ['egg', 50], ['mixedVeg', 40], ['soySauce', 15]], F('oil', 6, 10, 14)), // ramen bowls 450-900 kcal (tonkotsu richest)
  D('pad_thai', 'Pad thai (chicken)', 'pad thai phad thai thai noodles', 'fastfood', 'plate', 380, ['chicken', 80], [['riceNoodles', 90], ['egg', 30], ['peanuts', 15], ['sugar', 15], ['soySauce', 15], ['mixedVeg', 50]], F('oil', 10, 15, 20)), // restaurant pad thai 700-1000 kcal
  D('teriyaki_chicken_rice', 'Teriyaki chicken with rice', 'teriyaki chicken teriyaki rice teriyaki bowl', 'fastfood', 'plate', 420, ['chicken', 150], [['rice', 80], ['soySauce', 20], ['sugar', 15], ['mixedVeg', 60], ['sesame', 3]], F('oil', 6, 10, 12)), // chain teriyaki bowls 600-750 kcal
  D('dumplings', 'Dumplings / momos (6)', 'dumplings dumpling momos momo dim sum dimsum wontons gyoza mamtu mamto mumto mamtu skardu mantoor', 'snack', 'plate', 210, ['chickenMince', 80], [['maida', 60], ['cabbage', 30], ['onion', 10], ['soySauce', 10]], F('oil', 3, 5, 10)), // steamed chicken dumplings ~55-65 kcal each
  D('thai_green_curry', 'Thai green curry with rice', 'thai green curry green curry thai curry red curry', 'fastfood', 'plate', 480, ['chicken', 120], [['coconutMilk', 120], ['mixedVeg', 60], ['sugar', 5], ['spices', 8], ['rice', 75]], F('oil', 5, 8, 12)), // restaurant green curry + jasmine rice 700-900 kcal
  D('mashed_potatoes', 'Mashed potatoes', 'mashed potatoes mashed potato mash potato potato mash', 'side', 'portion', 220, null, [['potato', 200], ['milk', 30]], F('butter', 8, 12, 15)), // SR mashed potato w/ milk & butter 113 kcal/100 g
  D('tomato_soup', 'Tomato soup (cream of tomato)', 'tomato soup cream of tomato', 'side', 'bowl', 300, null, [['tomato', 250], ['onion', 30], ['cream', 20], ['sugar', 5]], F('butter', 4, 6, 8)), // CoFID cream of tomato ~50-60 kcal/100 g
  D('cream_soup', 'Cream of mushroom / chicken soup', 'cream soup cream of mushroom mushroom soup cream of chicken', 'side', 'bowl', 300, ['chicken', 30], [['mushroom', 80], ['milk', 150], ['cream', 25], ['maida', 10]], F('butter', 6, 8, 10)), // restaurant cream soups 250-400 kcal a bowl
  D('grilled_fish', 'Grilled fish (fillet, with veg and mash)', 'grilled fish fish fillet grilled fillet lemon butter fish fish steak', 'fastfood', 'plate', 380, ['fish', 200], [['mixedVeg', 100], ['potato', 120], ['milk', 20], ['cream', 15]], F('butter', 8, 12, 16)), // restaurant grilled fish plates 450-600 kcal
  D('peri_peri_chicken', 'Peri peri chicken (quarter)', 'peri peri piri piri peri peri chicken nandos flame grilled chicken', 'bbq', 'quarter', 140, ['chickenSkin', 150], [['spices', 3]], F('oil', 3, 5, 7)), // Nando's UK 1/4 chicken leg 336 kcal (no sides)
  D('shakshuka', 'Shakshuka (2 eggs)', 'shakshuka shakshouka eggs in tomato', 'egg', 'plate', 330, ['egg', 100], [['tomato', 200], ['capsicum', 50], ['onion', 40], ['spices', 4]], F('oil', 10, 14, 18)), // café shakshuka 300-450 kcal without bread
  D('chilli_chicken', 'Chilli chicken (dry, with veg)', 'chilli chicken chili chicken chicken chilli dry kung pao chicken kung pao szechuan chicken dragon chicken', 'fastfood', 'plate', 300, ['chicken', 150], [['capsicum', 60], ['onion', 40], ['maida', 15], ['soySauce', 15], ['sugar', 8], ['ketchup', 10]], F('oil', 12, 18, 22)), // restaurant chilli / kung pao chicken 450-650 kcal a plate (no rice)
  D('miso_soup', 'Miso soup', 'miso soup miso', 'side', 'bowl', 250, null, [['miso', 15], ['tofu', 30], ['onion', 5]], NOFAT), // FNDDS miso soup ~40 kcal a cup
  D('lamb_shank', 'Lamb shank (braised, with mash)', 'lamb shank braised lamb shank lamb shanks', 'fastfood', 'plate', 480, ['lamb', 250], [['potato', 150], ['milk', 20], ['onion', 30], ['tomato', 40], ['carrot', 30], ['spices', 4]], F('oil', 8, 12, 16)), // restaurant lamb shank with mash 800-1100 kcal
  D('fried_calamari', 'Fried calamari (starter)', 'calamari fried calamari squid rings fried squid', 'fried', 'plate', 230, ['squid', 150], [['maida', 30], ['mayo', 25]], F('oil', 14, 18, 22)), // chain fried calamari starters 500-700 kcal with dip
  D('mozzarella_sticks', 'Mozzarella sticks (6)', 'mozzarella sticks cheese sticks mozzarella fingers', 'fried', 'plate', 190, null, [['mozzarella', 120], ['maida', 30], ['egg', 10], ['ketchup', 30]], F('oil', 12, 14, 16)), // FNDDS fried mozzarella sticks ~320 kcal/100 g
  D('creme_brulee', 'Crème brûlée', 'creme brulee crème brûlée burnt cream', 'sweet', 'ramekin', 120, null, [['cream', 70], ['egg', 20], ['sugar', 18], ['milk', 10]], NOFAT), // restaurant crème brûlée 330-400 kcal
  D('tom_yum', 'Tom yum soup', 'tom yum tom yam tomyum thai soup', 'side', 'bowl', 350, ['chicken', 60], [['mushroom', 50], ['tomato', 40], ['sugar', 5], ['soySauce', 15], ['spices', 5]], F('oil', 2, 3, 5)), // clear tom yum 100-200 kcal a bowl
  D('crepe', 'Crêpe (Nutella / chocolate)', 'crepe crepes crêpe nutella crepe chocolate crepe', 'sweet', 'plate', 175, null, [['maida', 40], ['milk', 70], ['egg', 25], ['sugar', 5], ['hazelnutSpread', 35]], F('butter', 5, 6, 8)), // café Nutella crêpes 450-600 kcal
  D('sundae', 'Ice cream sundae', 'sundae sundaes hot fudge sundae icecream sundae', 'sweet', 'cup', 200, null, [['iceCream', 150], ['chocSauce', 30], ['cream', 15], ['nuts', 5]], NOFAT), // McDonald's hot fudge sundae 330 (180 g); café sundaes 450-550
  D('mint_lemonade', 'Mint lemonade (mint margarita)', 'mint lemonade mint margarita lemonade pudina lemonade podina margarita', 'drink', 'glass', 350, null, [['sugar', 40], ['parsley', 5]], NOFAT), // café mint margarita, sweetened: ~40-50 kcal/100 ml
  D('bubble_tea', 'Bubble tea (milk tea, pearls)', 'bubble tea boba boba tea pearl milk tea tapioca tea', 'drink', 'cup', 450, null, [['milk', 150], ['tapioca', 25], ['sugar', 25], ['cream', 10]], NOFAT), // Chatime / Boba Guys milk tea with pearls 300-450 kcal
  D('malai_boti', 'Malai tikka boti platter (8 pieces)', 'malai boti platter malai tikka reshmi boti cream boti platter', 'bbq', 'plate', 170, ['chickenBreast', 200], [['cream', 30], ['cheese', 10], ['dahi', 20], ['spices', 3]], F('oil', 8, 12, 16)), // FatSecret / restaurant malai boti 250-300 kcal/100 g
  D('risotto', 'Risotto (mushroom / chicken)', 'risotto mushroom risotto chicken risotto', 'fastfood', 'plate', 380, ['chicken', 60], [['rice', 90], ['mushroom', 60], ['cheese', 20], ['cream', 20], ['onion', 20]], F('butter', 10, 14, 18)), // restaurant risotto 600-800 kcal
  D('doner_kebab', 'Doner kebab (wrap / roll)', 'doner döner doner kebab doner roll doner wrap durum turkish kebab', 'fastfood', 'wrap', 300, ['beefMince', 110], [['pita', 90], ['cabbage', 30], ['tomato', 20], ['onion', 10], ['mayo', 20]], F('oil', 4, 6, 8)), // CoFID doner in pitta ~230-250 kcal/100 g; wraps 600-900
  D('greek_yogurt', 'Greek yogurt (low fat)', 'greek yogurt greek yoghurt strained yogurt', 'side', 'katori', 170, null, [['greekYogurt', 170]], NOFAT),
  // Desserts
  D('cheesecake', 'Cheesecake (slice)', 'cheesecake cheese cake new york cheesecake baked cheesecake', 'sweet', 'slice', 115, null, [['creamCheese', 55], ['sugar', 15], ['egg', 12], ['cream', 10], ['maida', 12]], F('butter', 6, 6, 6)), // SR cheesecake 321 kcal/100 g; café slice 350-450
  D('brownie', 'Chocolate brownie', 'brownie brownies fudge brownie', 'sweet', 'piece', 80, null, [['maida', 15], ['sugar', 25], ['chocolate', 20], ['egg', 10]], F('butter', 12, 12, 12)), // SR brownie 466 kcal/100 g
  D('chocolate_chip_cookie', 'Chocolate chip cookie (large)', 'chocolate chip cookie cookie choc chip cookie', 'sweet', 'cookie', 60, null, [['maida', 22], ['sugar', 18], ['chocolate', 10], ['egg', 4]], F('butter', 11, 11, 11)), // SR chocolate chip cookie 488 kcal/100 g
  D('tiramisu', 'Tiramisu', 'tiramisu tiramisù', 'sweet', 'slice', 120, null, [['mascarpone', 35], ['cream', 15], ['sugar', 15], ['egg', 15], ['maida', 15]], NOFAT), // FNDDS tiramisu 283 kcal/100 g
  D('lava_cake', 'Molten lava cake', 'lava cake chocolate lava cake molten cake choco lava fondant', 'sweet', 'cake', 100, null, [['chocolate', 30], ['sugar', 15], ['egg', 25], ['maida', 8]], F('butter', 15, 15, 15)), // café/chain lava cakes 350-420 kcal (100 g, without ice cream)
  // Café drinks
  D('americano', 'Americano', 'americano black coffee long black filter coffee', 'drink', 'cup', 350, null, [['espresso', 60]], NOFAT, { topping: ['milk', 30, 'Splash of milk'] }), // 2 shots in hot water: ~5 kcal (SR espresso 9 kcal/100 g)
  D('espresso', 'Espresso (shot)', 'espresso expresso doppio ristretto', 'drink', 'shot', 30, null, [['espresso', 30]], NOFAT), // SR espresso 9 kcal/100 g
  D('mocha', 'Caffè mocha', 'mocha cafe mocha caffe mocha mochaccino', 'drink', 'cup', 350, null, [['milk', 250], ['chocSauce', 25], ['espresso', 60], ['cream', 15]], NOFAT), // Starbucks grande mocha 2% w/ whip 370; whole milk ≈ 280-300
  D('hot_chocolate', 'Hot chocolate', 'hot chocolate hot choc drinking chocolate cocoa', 'drink', 'cup', 350, null, [['milk', 260], ['chocSauce', 30], ['cream', 15]], NOFAT), // Starbucks grande 2% w/ whip 370; Costa medium ≈ 300
  D('matcha_latte', 'Matcha latte', 'matcha matcha latte green tea latte', 'drink', 'cup', 350, null, [['milk', 250], ['sugar', 15]], NOFAT), // Starbucks grande matcha latte 2% 240
  D('iced_tea', 'Iced tea (sweetened)', 'iced tea ice tea peach iced tea lemon iced tea', 'drink', 'glass', 400, null, [['sugar', 32]], NOFAT), // bottled/café iced tea ~30 kcal/100 ml
  D('smoothie', 'Smoothie (fruit and yogurt)', 'smoothie smoothies fruit smoothie berry smoothie mango smoothie banana smoothie', 'drink', 'glass', 420, null, [['banana', 80], ['mango', 80], ['berries', 60], ['dahi', 120], ['milk', 60], ['honey', 15]], NOFAT), // café smoothies (16 oz) 250-350 kcal
  // Restaurant and street menus: Lahore/Karachi BBQ and tawa, Peshawari namak mandi, street snacks, Asian and café
  // starters, bakery. Restaurant plates as served; each line names the reference it was checked against.
  D('kaleji', 'Kaleji (liver)', 'kaleji kalegi kaleja kalaiji kalji liver tawa kaleji karahi kaleji mutton kaleji chicken kaleji کلیجی', 'curry', 'plate', 250, ['liver', 220], [['onion', 40], ['tomato', 60], ['spices', 8]], F('oil', 18, 28, 35)), // ~150 g cooked liver in masala; SR braised liver 165-190 kcal/100 g + tawa oil ≈ 220 kcal/100 g
  D('batair', 'Batair (2 quail, fried)', 'batair bateer batera bater batteir quail quails fried quail batair fry بٹیر', 'fried', 'plate', 160, ['quail', 180], [['maida', 8], ['spices', 4]], F('oil', 8, 11, 14)), // 2 small dressed birds ~90 g edible each; SR quail cooked 227 kcal/100 g, fried in a coating ≈ 290
  D('tawa_chicken', 'Tawa chicken (plate)', 'tawa chicken tava chicken chicken tawa tawa murgh', 'curry', 'plate', 250, ['chicken', 200], [['tomato', 50], ['onion', 30], ['capsicum', 20], ['spices', 8]], F('oil', 18, 28, 35)), // boneless chicken in dry tawa masala; ≈ 200 kcal/100 g, under karahi (KHAN 2019 240) as less oil stays in a dry masala
  D('white_karahi', 'White karahi (chicken, creamy)', 'white karahi white chicken karahi safaid karahi safed karahi cream karahi creamy karahi', 'curry', 'portion', 300, ['chicken', 160], [['dahi', 40], ['cream', 35], ['milk', 20], ['spices', 8]], F('oil', 22, 34, 42)), // per person; karahi build with cream and yogurt for tomato ≈ 220 kcal/100 g (KHAN 2019 karahi 240)
  D('lamb_tikka', 'Lamb tikka (plate)', 'namak mandi tikka peshawari tikka mutton tikka gujranwala tikka mutton tikka gujranwala charsi tikka shinwari tikka dumba tikka seekh tikka namkeen tikka landi kotal tikka namkeen tikka boti afghani tikka', 'bbq', 'plate', 245, ['lamb', 340], [['spices', 2]], F('ghee', 4, 7, 10)), // salted lamb chunks with dumba fat, plate ~250 g; SR lamb broiled lean and fat 294 kcal/100 g + tail fat ≈ 340
  D('mutton_rosh', 'Rosh (mutton stew)', 'rosh roash mutton rosh lamb rosh namkeen rosh peshawari rosh rosh gosht dumba rosh rosh joint balochi rosh kuchlak rosh', 'curry', 'portion', 330, ['lamb', 180], [['onion', 40], ['tomato', 20], ['spices', 3]], F('ghee', 10, 15, 20)), // per person: meat on the bone in a salted broth with dumba fat ≈ 170 kcal/100 g (CoFID lamb stew 130-180)
  D('reshmi_kebab', 'Reshmi kebab (2)', 'reshmi kebab reshmi kabab', 'bbq', 'serving', 180, ['chickenMince', 200], [['cream', 20], ['egg', 10], ['onion', 10], ['spices', 4]], F('butter', 4, 8, 10)), // creamy chicken mince seekh, ~90 g each; ≈ 240 kcal/100 g (CoFID chicken kofta 200-250)
  D('gola_kebab', 'Gola kebab (2)', 'gola kebab gola kabab gola kabob gola kebabs gola kababs', 'bbq', 'serving', 150, ['beefMince', 190], [['onion', 10], ['spices', 4]], F('ghee', 3, 6, 8)), // Karachi soft beef mince kebab, ~75 g each; ≈ 310 kcal/100 g, like seekh_kebab (CoFID kofta 290)
  D('behari_boti', 'Bihari kebab (plate)', 'bihari boti behari boti behari kebab behari kabab bihari kabab bihari behari', 'bbq', 'plate', 190, ['beef', 240], [['dahi', 20], ['spices', 6]], F('oil', 8, 14, 18)), // thin beef strips in papaya-yogurt-mustard oil marinade; SR beef chuck cooked 250-280 kcal/100 g + basting ≈ 290
  D('cheese_naan', 'Cheese naan', 'cheese naan cheese wala naan cheese bread naan', 'bread', 'naan', 190, null, [['maida', 96], ['dahi', 10], ['milk', 14], ['sugar', 3], ['mozzarella', 40], ['cheese', 15]], F('butter', 8, 10, 12)), // naan dough + 55 g cheese ≈ 330 kcal/100 g (Turkish/desi cheese naan 550-700 kcal)
  D('kachori', 'Kachori (khasta)', 'kachori kachauri kachouri kachori khasta kachori dal kachori daal kachori', 'fried', 'kachori', 70, null, [['maida', 32], ['moong', 10], ['spices', 2]], F('oil', 11, 13, 15)), // INDB khasta kachori counts all frying oil (713 kcal/100 g); absorbed oil like our samosa ≈ 390 kcal/100 g
  D('aloo_tikki', 'Aloo tikki (2, with chutney)', 'aloo tikki alu tikki aloo ki tikki potato tikki tikki aloo cutlet potato cutlet', 'fried', 'plate', 160, null, [['potato', 130], ['maida', 10], ['peas', 10], ['spices', 3], ['ketchup', 30]], F('oil', 10, 14, 18)), // 2 shallow-fried patties ~60 g + chutney; ≈ 190 kcal/100 g (FNDDS potato patty 180-230)
  D('hot_sour_soup', 'Hot and sour soup', 'hot sour soup hot n sour soup hot and sour soup', 'side', 'bowl', 300, ['chicken', 25], [['egg', 15], ['makki', 8], ['mixedVeg', 30], ['soySauce', 15], ['ketchup', 10], ['sugar', 2], ['spices', 3]], F('oil', 0, 1, 2)), // INDB 32, FNDDS 39 kcal/100 g; Pakistani-Chinese bowl ≈ 130
  D('dynamite_shrimp', 'Dynamite shrimp (starter)', 'dynamite shrimp dynamite shrimps dynamite prawn dynamite prawns bang bang shrimp dynamite', 'fried', 'plate', 210, ['shrimp', 150], [['maida', 25], ['mayo', 40], ['ketchup', 10]], F('oil', 12, 16, 20)), // battered shrimp in spicy mayo; US chain dynamite / bang bang shrimp starters 600-850 kcal
  D('prawn_tempura', 'Prawn tempura (6)', 'tempura prawn tempura shrimp tempura ebi tempura tempura prawns', 'fried', 'plate', 150, ['shrimp', 120], [['maida', 30], ['egg', 5], ['soySauce', 15]], F('oil', 10, 14, 18)), // 6 large prawns; FNDDS battered fried shrimp ~240 kcal/100 g, ~55-60 kcal a piece
  D('bao', 'Bao buns (2)', 'bao bao bun bao buns gua bao chicken bao beef bao steamed bun', 'fastfood', 'plate', 200, ['chicken', 80], [['maida', 70], ['sugar', 5], ['milk', 15], ['mayo', 10], ['cabbage', 20], ['ketchup', 10]], F('oil', 5, 8, 10)), // 2 steamed buns with crispy chicken; chain bao (Wagamama, Bao London) 200-260 kcal a bun
  D('pide', 'Pide (cheese / qeema boat bread)', 'pide pida turkish pide pide bread kiymali pide kasarli pide', 'bread', 'piece', 290, ['beefMince', 50], [['maida', 110], ['egg', 10], ['mozzarella', 50], ['tomato', 20], ['onion', 15], ['capsicum', 15]], F('butter', 8, 12, 15)), // one Turkish pide ~290 g; FatSecret / Turkish TürKomp pide 240-280 kcal/100 g
  D('scones', 'Scones (2, cream and jam)', 'scone scones scones with cream and jam', 'sweet', 'plate', 175, null, [['maida', 70], ['sugar', 10], ['milk', 30], ['egg', 8], ['cream', 30], ['jam', 25]], F('butter', 18, 18, 18)), // 2 scones ~60 g (CoFID plain scone 362 kcal/100 g) + 30 g cream + 25 g jam ≈ 620
  D('cupcake', 'Cupcake (frosted)', 'cupcake cupcakes cup cake frosted cupcake', 'sweet', 'cupcake', 75, null, [['maida', 18], ['sugar', 25], ['egg', 8], ['milk', 8]], F('butter', 14, 14, 14)), // sponge + buttercream; FNDDS frosted cupcake 370-410 kcal/100 g
  D('macarons', 'Macarons (3)', 'macaron macarons french macarons macaroon macaroons french macaroons parisian macarons', 'sweet', 'serving', 45, null, [['nuts', 12], ['sugar', 20], ['eggWhite', 8]], F('butter', 5, 5, 5)), // ~15 g each, 400-450 kcal/100 g (Ladurée ~70 kcal a macaron)
  D('cold_brew', 'Cold brew', 'cold brew coldbrew', 'drink', 'cup', 350, null, [['espresso', 60]], NOFAT, { topping: ['milk', 30, 'Splash of milk'] }), // Starbucks grande cold brew 5 kcal black
  D('pastry', 'Pastry (slice)', 'pastry pastries chocolate pastry black forest pastry black forest pineapple pastry', 'sweet', 'slice', 95, null, [['maida', 20], ['sugar', 18], ['egg', 12], ['cream', 15], ['chocolate', 5], ['milk', 15]], F('oil', 3, 3, 3)), // bakery cream pastry; INDB black forest / chocolate pastry 233-243, USDA frosted chocolate cake ~370 kcal/100 g: ≈ 285
  // Menu gaps (café, bakery, international restaurant, desi specials): dishes place menus had to approximate.
  // Each line names the reference it was checked against; restaurant style lands in the published range.
  // Café drinks
  D('cortado', 'Cortado', 'cortado gibraltar piccolo', 'drink', 'cup', 120, null, [['espresso', 60], ['milk', 60]], NOFAT), // 2 shots + ~60 ml whole milk; chain cortados 40-60 kcal
  D('pour_over', 'Pour-over coffee', 'pour over pourover v60 chemex drip coffee hand brew', 'drink', 'cup', 250, null, [['espresso', 30]], NOFAT, { topping: ['milk', 30, 'Splash of milk'] }), // SR brewed coffee ~1 kcal/100 g: ~3 kcal a cup
  D('iced_matcha', 'Iced matcha latte', 'iced matcha iced matcha latte', 'drink', 'cup', 450, null, [['milk', 220], ['sugar', 18]], NOFAT), // Starbucks grande iced matcha latte (2%) 200 kcal
  D('matcha_frappe', 'Matcha frappé (blended, with cream)', 'matcha frappe matcha frappuccino matcha creme frappuccino matcha blended', 'drink', 'cup', 470, null, [['milk', 200], ['sugar', 40], ['cream', 20]], NOFAT), // Starbucks grande Matcha Crème Frappuccino: 2% no whip 320, whole milk + whip 420
  D('mango_lassi', 'Mango lassi', 'mango lassi aam lassi', 'drink', 'glass', 300, null, [['dahi', 170], ['mango', 80], ['milk', 30], ['sugar', 20]], NOFAT), // recipe: 300 ml café mango lassi 230-320 kcal
  D('kashmiri_chai', 'Kashmiri chai (pink, with malai and nuts)', 'kashmiri chai pink chai noon chai gulabi chai sheer chai pink tea kashmiri tea namkeen kashmiri chai', 'drink', 'cup', 220, null, [['milk', 180], ['cream', 8], ['sugar', 15], ['nuts', 5]], NOFAT), // recipe: milk-heavy pink tea with malai and pistachio ≈ 220 kcal a cup
  D('mocktail', 'Mocktail (fruit, sweetened)', 'mocktail mocktails virgin mojito blue lagoon mojito', 'drink', 'glass', 350, null, [['orange', 100], ['sugar', 32]], NOFAT), // juice + sugar syrup; café mocktails 120-250 kcal
  D('bubble_tea_large', 'Bubble tea (large cup, milk tea, pearls)', 'bubble tea large boba large milk tea large', 'drink', 'cup', 700, null, [['milk', 230], ['tapioca', 40], ['sugar', 38], ['cream', 15]], NOFAT), // ~1.5× the regular cup; chain large milk tea with pearls 450-600 kcal
  // Bakery and desserts
  D('danish_pastry', 'Danish pastry', 'danish danish pastry fruit danish cheese danish', 'sweet', 'piece', 95, null, [['maida', 38], ['sugar', 12], ['egg', 6], ['milk', 8], ['jam', 15]], F('butter', 17, 17, 17)), // SR danish pastry, fruit 371 kcal/100 g
  D('pastel_de_nata', 'Pastel de nata (custard tart)', 'pastel de nata pasteis portuguese custard tart egg tart nata', 'sweet', 'tart', 65, null, [['maida', 16], ['milk', 20], ['cream', 10], ['egg', 12], ['sugar', 12]], F('butter', 8, 8, 8)), // puff + custard, ~65 g; chain / bakery labels 190-250 kcal a tart
  D('chimney_cake', 'Chimney cake (kürtőskalács)', 'chimney cake kurtos kurtoskalacs trdelnik', 'sweet', 'piece', 170, null, [['maida', 90], ['sugar', 30], ['milk', 35], ['egg', 15]], F('butter', 15, 15, 15)), // plain cinnamon-sugar, ~170 g; vendor values 500-650 kcal (~340 kcal/100 g)
  D('tres_leches', 'Tres leches cake (slice)', 'tres leches tres leche pastel tres leches', 'sweet', 'slice', 150, null, [['maida', 25], ['egg', 20], ['sugar', 22], ['evapMilk', 25], ['condensedMilk', 25], ['cream', 20]], NOFAT), // sponge soaked in three milks; FNDDS-type tres leches ~260 kcal/100 g
  D('eclair', 'Éclair (chocolate, custard)', 'eclair eclairs éclair chocolate eclair', 'sweet', 'piece', 100, null, [['maida', 15], ['egg', 15], ['milk', 40], ['sugar', 10], ['cream', 10], ['chocolate', 8]], F('butter', 8, 8, 8)), // SR éclair, custard-filled, chocolate glaze 262 kcal/100 g
  D('lemon_tart', 'Lemon tart (slice)', 'lemon tart lemon tarte tarte au citron', 'sweet', 'slice', 110, null, [['maida', 30], ['egg', 25], ['sugar', 25], ['cream', 10]], F('butter', 15, 15, 15)), // shortcrust + lemon curd; café / supermarket lemon tart 330-400 kcal a 110 g slice
  D('chocolate_mousse', 'Chocolate mousse', 'chocolate mousse mousse choc mousse', 'sweet', 'cup', 120, null, [['chocolate', 25], ['cream', 40], ['egg', 25], ['sugar', 8]], NOFAT), // SR / FNDDS chocolate mousse 225-270 kcal/100 g
  D('churros', 'Churros (6, chocolate)', 'churros churro', 'sweet', 'plate', 170, null, [['maida', 50], ['sugar', 15], ['chocSauce', 40], ['spices', 1]], F('oil', 18, 22, 26)), // ~6 sticks (120 g) + 40 g dip; chain churros with dip 400-600 kcal
  D('gelato', 'Gelato (1 scoop)', 'gelato gelatos italian ice cream', 'sweet', 'scoop', 80, null, [['iceCream', 80]], NOFAT), // ~80 g scoop; gelato 160-220 kcal/100 g (SR ice cream 207)
  D('frozen_yogurt', 'Frozen yogurt (cup)', 'frozen yogurt frozen yoghurt froyo', 'sweet', 'cup', 210, null, [['frozenYogurt', 180], ['berries', 30]], NOFAT), // SR soft-serve frozen yogurt 159 kcal/100 g + fruit
  D('cookie_skillet', 'Skillet cookie (giant, with ice cream)', 'skillet cookie cookie skillet pizookie', 'sweet', 'skillet', 280, null, [['maida', 50], ['sugar', 40], ['chocolate', 30], ['egg', 10], ['iceCream', 80]], F('butter', 28, 28, 28)), // BJ's Pizookie ~800-1000; chain skillet cookies 700-1200 kcal
  D('baklava', 'Baklava (piece)', 'baklava baklawa baqlawa', 'sweet', 'piece', 40, null, [['phyllo', 11], ['nuts', 12], ['sugar', 10]], F('butter', 5, 5, 5)), // SR baklava 428 kcal/100 g, ~40 g piece
  D('umm_ali', 'Umm Ali', 'umm ali om ali oumali', 'sweet', 'bowl', 220, null, [['maida', 30], ['milk', 150], ['cream', 20], ['sugar', 20], ['nuts', 15], ['coconut', 5]], F('butter', 10, 10, 10)), // recipe: puff pastry baked in sweet milk with nuts; Arabic restaurants 450-600 kcal a bowl
  D('mango_sticky_rice', 'Mango sticky rice', 'mango sticky rice khao niao mamuang sticky rice', 'sweet', 'plate', 260, null, [['rice', 60], ['coconutMilk', 60], ['sugar', 20], ['mango', 120]], NOFAT), // glutinous rice (SR 370 kcal/100 g dry) + sweet coconut cream; Thai restaurants 450-550
  D('shahi_tukra', 'Shahi tukray', 'shahi tukra shahi tukray shahi tukda shahi tukde double ka meetha', 'sweet', 'piece', 130, null, [['bread', 40], ['milk', 150], ['sugar', 20], ['nuts', 5], ['khoya', 5]], F('ghee', 10, 12, 15)), // ghee-fried bread in syrup under rabri (milk reduced ~3×); restaurant 350-450 kcal a piece
  // Café breakfast and brunch
  D('croissant_sandwich', 'Croissant sandwich', 'croissant sandwich croissandwich', 'fastfood', 'sandwich', 190, ['chicken', 50], [['maida', 45], ['cheese', 20], ['egg', 20], ['mayo', 8], ['cabbage', 15], ['tomato', 15]], F('butter', 16, 16, 16)), // café croissant sandwiches (Costa, Pret) 400-520 kcal
  D('sourdough_toast', 'Sourdough (1 thick slice, buttered)', 'sourdough sourdough toast sourdough bread', 'bread', 'slice', 65, null, [['bread', 60]], F('butter', 6, 8, 10)), // ~60 g slice (SR sourdough / French bread ~270 kcal/100 g) + butter
  D('acai_bowl', 'Açaí / smoothie bowl', 'acai açaí acai bowl smoothie bowl pitaya bowl', 'sweet', 'bowl', 350, null, [['acai', 150], ['banana', 60], ['berries', 50], ['granola', 40], ['honey', 15], ['coconut', 5]], NOFAT), // Sambazon / chain açaí bowls 400-600 kcal
  D('chicken_waffles', 'Fried chicken and waffle plate', 'chicken and waffles chicken waffles chicken n waffles', 'fastfood', 'plate', 340, ['chickenBreast', 160], [['maida', 75], ['milk', 60], ['egg', 25], ['sugar', 8], ['syrup', 40]], F('oil', 25, 30, 35)), // waffle (FNDDS 291 kcal/100 g) + 3 fried tenders + syrup; US chains 800-1200 kcal
  D('savoury_crepe', 'Savoury crêpe (chicken, cheese, mushroom)', 'savoury crepe savory crepe chicken crepe galette', 'fastfood', 'plate', 260, ['chicken', 60], [['maida', 40], ['milk', 70], ['egg', 25], ['cheese', 30], ['mushroom', 30]], F('butter', 6, 8, 10)), // café savoury crêpes 400-600 kcal
  D('hi_tea', 'Hi-tea buffet (per person)', 'hi tea high tea hitea', 'fastfood', 'person', 450, ['chicken', 60], [['maida', 70], ['potato', 60], ['kabuli', 15], ['mayo', 15], ['sugar', 25], ['egg', 15], ['cream', 15], ['milk', 120]], F('oil', 22, 28, 34)), // sandwiches, patties, samosa, chaat, cake and chai, one plate each; 900-1200 kcal
  // Japanese, Chinese and Thai
  D('sashimi', 'Sashimi (5 pieces)', 'sashimi salmon sashimi', 'snack', 'serving', 90, ['salmon', 45], [['tuna', 40], ['soySauce', 10]], NOFAT), // 5 slices ~17 g; SR salmon 208, yellowfin 109 kcal/100 g
  D('nigiri', 'Nigiri (2 pieces)', 'nigiri salmon nigiri nigiri sushi', 'snack', 'serving', 70, ['salmon', 22], [['rice', 15], ['sugar', 1.5], ['soySauce', 5]], NOFAT), // ~20 g seasoned rice + 11 g fish each; salmon nigiri 50-70 kcal a piece
  D('sushi_platter', 'Sushi platter (~12 pieces)', 'sushi platter sushi set sushi combo sushi boat', 'snack', 'platter', 380, ['salmon', 50], [['rice', 100], ['sugar', 7], ['tuna', 25], ['shrimp', 20], ['avocado', 20], ['cucumber', 20], ['creamCheese', 10], ['mayo', 8], ['soySauce', 15]], NOFAT), // 8 maki + 4 nigiri; chain sushi sets 500-700 kcal
  D('udon', 'Udon (chicken broth)', 'udon udon noodles kitsune udon yaki udon', 'fastfood', 'bowl', 550, ['chicken', 70], [['pasta', 80], ['soySauce', 25], ['sugar', 6], ['mixedVeg', 40], ['onion', 10]], F('oil', 3, 5, 8)), // ~250 g cooked udon (≈80 g dry wheat) + broth; chain udon bowls 400-600 kcal
  D('yakitori', 'Yakitori (2 skewers)', 'yakitori negima', 'bbq', 'serving', 90, ['chicken', 110], [['soySauce', 10], ['sugar', 6]], F('oil', 2, 3, 4)), // 2 thigh skewers with tare; 70-120 kcal a skewer
  D('peking_duck', 'Peking duck (quarter, with pancakes)', 'peking duck roast duck beijing duck crispy duck duck', 'fastfood', 'portion', 230, ['duckRoast', 130], [['maida', 40], ['sugar', 8], ['soySauce', 12], ['cucumber', 30], ['onion', 10]], NOFAT), // ¼ duck ~130 g meat and skin (SR roasted 337 kcal/100 g) + 4 pancakes + hoisin; 500-700 kcal
  D('mapo_tofu', 'Mapo tofu', 'mapo tofu mapo doufu', 'fastfood', 'plate', 300, ['beefMince', 50], [['tofu', 200], ['spices', 10], ['soySauce', 15], ['onion', 10]], F('oil', 14, 20, 26)), // tofu + mince in chilli-bean oil; restaurant 350-500 kcal without rice
  D('hotpot', 'Hotpot (per person)', 'hotpot hot pot shabu shabu steamboat', 'fastfood', 'person', 600, ['beef', 120], [['tofu', 60], ['mixedVeg', 150], ['mushroom', 50], ['pasta', 40], ['tahini', 20], ['soySauce', 15]], F('oil', 8, 14, 20)), // sliced meat, tofu, veg, noodles, sesame dip, some broth oil; 600-900 kcal a person
  D('khao_suey', 'Khao suey (chicken)', 'khao suey khow suey khausa khao soi khowsuey khao suay memoni khausa khausa memon', 'fastfood', 'bowl', 500, ['chicken', 80], [['pasta', 70], ['coconutMilk', 100], ['besan', 8], ['egg', 25], ['crisps', 12], ['peanuts', 8], ['onion', 20], ['spices', 5]], F('oil', 8, 12, 16)), // Karachi khao suey: egg noodles, coconut-besan curry, fried garnish; 650-900 kcal a bowl
  D('tom_kha', 'Tom kha gai', 'tom kha tom kha kai coconut soup', 'side', 'bowl', 350, ['chicken', 70], [['coconutMilk', 150], ['mushroom', 50], ['sugar', 5], ['soySauce', 15], ['spices', 4]], NOFAT), // Thai restaurant tom kha gai 350-450 kcal a bowl
  // Restaurant mains and starters
  D('salmon_fillet', 'Grilled salmon (fillet with veg and potato)', 'salmon fillet grilled salmon salmon steak pan seared salmon baked salmon', 'fastfood', 'plate', 330, ['salmon', 200], [['mixedVeg', 120], ['potato', 80]], F('butter', 8, 12, 16)), // 200 g raw fillet (SR farmed salmon 208 kcal/100 g) + veg; restaurant plates 550-750
  D('lobster', 'Lobster (grilled, garlic butter)', 'lobster grilled lobster lobster tail thermidor', 'fastfood', 'plate', 220, ['lobster', 200], [['garlic', 5], ['parsley', 5]], F('butter', 15, 22, 28)), // ~200 g meat from a 600-700 g lobster (SR 77 kcal/100 g) + garlic butter
  D('grilled_prawns', 'Grilled prawns (6)', 'grilled prawns grilled shrimp garlic prawns jumbo prawns king prawns', 'fastfood', 'plate', 140, ['shrimp', 170], [['garlic', 5], ['spices', 3]], F('butter', 8, 12, 16)), // 6 king prawns ~28 g peeled (SR shrimp 85 kcal/100 g) + garlic butter
  D('tajine', 'Tajine with couscous (lamb / chicken)', 'tajine tagine lamb tagine chicken tagine couscous', 'fastfood', 'plate', 450, ['lamb', 150], [['couscous', 70], ['mixedVeg', 100], ['onion', 30], ['dates', 15], ['nuts', 8], ['spices', 5]], F('oil', 10, 14, 18)), // Moroccan restaurant tagine with couscous 700-900 kcal
  D('burrata', 'Burrata (caprese)', 'burrata burrata salad caprese', 'side', 'plate', 230, null, [['burrata', 125], ['tomato', 90], ['parsley', 5]], F('oil', 8, 10, 12)), // one 125 g ball (labels 230-300 kcal/100 g) + olive oil
  D('carpaccio', 'Beef carpaccio', 'carpaccio beef carpaccio', 'side', 'plate', 130, ['beefSteak', 80], [['cheese', 15], ['cabbage', 20]], F('oil', 8, 10, 12)), // 80 g raw tenderloin + parmesan + rocket + olive oil ≈ 300 kcal
  D('ceviche', 'Ceviche (fish)', 'ceviche cebiche seviche', 'side', 'plate', 220, ['fish', 130], [['onion', 30], ['potato', 50], ['makki', 10], ['spices', 3]], F('oil', 2, 3, 4)), // lime-cured white fish + sweet potato and corn; starters 200-280 kcal
  D('arancini', 'Arancini (3)', 'arancini arancino arancine risotto balls', 'fried', 'plate', 210, null, [['rice', 60], ['mozzarella', 30], ['cheese', 10], ['bread', 20], ['egg', 10], ['ketchup', 30]], F('oil', 14, 16, 18)), // 3 fried risotto balls ~60 g + marinara; 180-220 kcal each
  D('patatas_bravas', 'Patatas bravas', 'patatas bravas bravas', 'fried', 'plate', 230, null, [['potato', 230], ['tomato', 40], ['mayo', 15], ['spices', 3]], F('oil', 14, 17, 20)), // fried potato + bravas sauce + aioli; tapas portions 400-550 kcal
  D('grilled_halloumi', 'Grilled halloumi', 'halloumi grilled halloumi hellim', 'side', 'plate', 110, null, [['halloumi', 100], ['parsley', 5]], F('oil', 4, 5, 6)), // 100 g halloumi (labels 315-330 kcal/100 g)
  D('bone_marrow', 'Roasted bone marrow (with toast)', 'bone marrow roasted marrow marrow bones', 'side', 'plate', 150, null, [['boneMarrow', 45], ['bread', 40], ['parsley', 15]], NOFAT), // ~45 g marrow from 2 halves (FDC 786 kcal/100 g) + toast
  D('mezze_platter', 'Mezze platter (per person)', 'mezze platter meze platter mezze sampler arabic mezze', 'side', 'person', 300, null, [['kabuli', 20], ['tahini', 15], ['eggplant', 50], ['dahi', 30], ['parsley', 30], ['tomato', 30], ['cucumber', 20], ['pita', 60], ['besan', 15]], F('oil', 15, 20, 25)), // hummus, mutabbal, tabbouleh, 2 falafel, ½ khubz; Lebanese chains 450-650 a person
  D('adana_kebab', 'Adana kebab (skewer, with bread)', 'adana adana kebab adana kabab urfa kebab', 'bbq', 'portion', 260, ['lamb', 180], [['pita', 60], ['onion', 30], ['tomato', 40], ['capsicum', 20], ['spices', 3]], F('oil', 2, 4, 6)), // hand-minced lamb with tail fat ~150 g cooked + lavash + grilled veg; 600-800 kcal
  D('uzbek_plov', 'Uzbek plov (lamb)', 'plov uzbek plov osh palov oshi palov', 'rice', 'plate', 350, ['lamb', 90], [['rice', 90], ['carrot', 70], ['kabuli', 10], ['onion', 25], ['spices', 3]], F('oil', 16, 24, 32)), // cottonseed-oil pilaf with lamb, carrot, chickpeas; Uzbek restaurant plates 650-850 kcal
  // Desi specials
  D('mutton_nihari', 'Mutton nihari', 'mutton nihari goat nihari mutton nehari', 'curry', 'bowl', 250, ['mutton', 115], [['atta', 8], ['onion', 15], ['spices', 8]], F('ghee', 18, 35, 45)), // beef nihari build with leaner goat (SR goat 109 vs beef chuck 170 kcal/100 g raw)
  D('hyderabadi_biryani', 'Hyderabadi biryani (mutton, kacchi)', 'hyderabadi biryani kacchi biryani kachi biryani', 'rice', 'plate', 350, ['mutton', 100], [['rice', 88], ['dahi', 45], ['onion', 40], ['spices', 6]], F('ghee', 14, 22, 30)), // raw-marinated mutton dum-cooked with ghee and fried onion; CoFID mutton biryani 195 kcal/100 g
  D('sindhi_biryani', 'Biryani (Sindhi, chicken and aloo)', 'sindhi biryani sindhi biriyani sindhi biryani mutton sindhi biryani aloo سنڌي برياني', 'rice', 'plate', 380, ['chicken', 105], [['rice', 88], ['potato', 50], ['dahi', 35], ['onion', 35], ['tomato', 40], ['spices', 8]], F('oil', 15, 24, 32)), // aloo, tomato and chilli layers, oilier than plain chicken biryani (KHAN 160, CoFID 163 kcal/100 g)
  D('bombay_biryani', 'Bombay biryani (chicken, aloo)', 'bombay biryani bombay biriyani', 'rice', 'plate', 370, ['chicken', 100], [['rice', 88], ['potato', 45], ['dahi', 30], ['onion', 35], ['tomato', 30], ['dates', 5], ['spices', 6]], F('oil', 13, 20, 28)), // aloo and aloo bukhara (dates as the dried-fruit proxy); between chicken and Sindhi biryani
  D('memon_akhni', 'Memon akhni (chicken, aloo)', 'akhni memon akhni akni memoni akhni akhni pulao memoni akni', 'rice', 'plate', 350, ['chicken', 90], [['rice', 93], ['potato', 40], ['onion', 30], ['dahi', 20], ['tomato', 20], ['spices', 5]], F('oil', 14, 22, 28)), // one-pot pulao with potatoes; like chicken pulao (KHAN 181 kcal/100 g)
  D('kari_chawal', 'Kari chawal (Bohri)', 'kari chawal bohri kari bohra kari', 'rice', 'plate', 400, ['chicken', 60], [['rice', 70], ['coconut', 30], ['peanuts', 10], ['besan', 10], ['tomato', 25], ['onion', 20], ['spices', 6]], F('oil', 8, 12, 16)), // coconut-peanut-besan curry over rice; Bohri thaal plate 600-700 kcal
  D('khichda', 'Khichda (Bohri, mutton)', 'khichda kheechda bohri khichda', 'curry', 'bowl', 250, ['mutton', 80], [['dalia', 30], ['chanaDal', 10], ['masoor', 5], ['onion', 20], ['spices', 5]], F('ghee', 14, 26, 34)), // whole wheat, lentils and mutton chunks: haleem (KHAN 128 kcal/100 g home) with more meat and ghee
  D('namkeen_gosht', 'Namkeen gosht (dry, salted)', 'namkeen gosht namak gosht peshawari namkeen gosht namkeen roast baloch namkeen roast salty mutton joint namkeen tikka boti', 'bbq', 'portion', 200, ['lamb', 220], [['tomato', 30], ['spices', 3]], F('ghee', 6, 10, 14)), // lamb on the bone cooked dry in its own fat; SR roast lamb lean and fat 258-294 kcal/100 g
  D('lamb_sajji_kg', 'Lamb sajji (whole, per kg)', 'whole sajji whole lamb sajji sajji per kg', 'bbq', 'kg', 1000, ['lamb', 750], [['spices', 10]], F('ghee', 10, 15, 20)), // per kg served on the bone: ~650 g edible (SR roast lamb lean and fat 258-294 kcal/100 g)
  D('magaz_masala', 'Magaz masala (brain)', 'magaz masala maghaz masala bheja masala brain masala magaz', 'curry', 'plate', 220, ['brain', 180], [['onion', 30], ['tomato', 50], ['spices', 8]], F('oil', 16, 24, 30)), // goat brain in tawa masala (SR lamb brain 122, beef brain 143 kcal/100 g raw)
  D('brain_fry', 'Brain fry (magaz fry)', 'brain fry magaz fry maghaz fry bheja fry fried brain', 'fried', 'plate', 150, ['brain', 150], [['besan', 15], ['egg', 15], ['spices', 4]], F('oil', 14, 18, 22)), // brain slices in egg-besan batter, shallow-fried ≈ 290 kcal/100 g
  D('gurda_kapura', 'Gurda kapura (tawa)', 'gurda kapura gurde kapure kapooray gurda kapoora kapura', 'curry', 'plate', 200, ['kidney', 200], [['onion', 30], ['tomato', 50], ['spices', 8]], F('oil', 14, 22, 28)), // kidneys and kapura on the tawa (SR lamb kidney 97 kcal/100 g raw)
  D('takatak', 'Takatak (mixed offal, tawa)', 'takatak taka tak katakat kata kat kata kat karachi karrakat bolan katakat laziz katakat', 'curry', 'plate', 250, ['kidney', 130], [['brain', 60], ['liver', 40], ['onion', 30], ['tomato', 50], ['spices', 8]], F('butter', 16, 24, 30)), // kidney, kapura, brain and liver chopped on the tawa with butter
  D('testi_kebab', 'Testi kebab (kapura, tawa)', 'testi kebab testi kabab testi tikka', 'bbq', 'plate', 160, ['kidney', 200], [['onion', 20], ['tomato', 30], ['spices', 5]], F('butter', 10, 15, 20)), // ~140 g cooked kapura in tawa masala (SR lamb variety meats 85-97 kcal/100 g raw)
  D('dhaka_chicken', 'Dhaka chicken (plate)', 'dhaka chicken dhakka chicken dhaka murgh', 'fastfood', 'plate', 260, ['chickenSkin', 220], [['maida', 15], ['dahi', 20], ['ketchup', 20], ['spices', 8]], F('oil', 18, 24, 30)), // Lahori: marinated chicken fried, then tossed in chilli-garlic masala ≈ 300 kcal/100 g
  D('mirchi_salan', 'Mirchi ka salan', 'mirchi ka salan mirch ka salan mirchi salan hyderabadi mirchi', 'curry', 'katori', 150, null, [['capsicum', 70], ['peanuts', 15], ['sesame', 8], ['coconut', 10], ['onion', 15], ['spices', 5]], F('oil', 12, 18, 24)), // green chillies in peanut-sesame-coconut gravy ≈ 200-270 kcal/100 g
  D('medu_vada', 'Medu vada (2)', 'medu vada medu wada urad vada', 'fried', 'serving', 100, null, [['mash', 40], ['onion', 10], ['spices', 2]], F('oil', 10, 12, 15)), // 2 urad fritters ~50 g; absorbed oil (INDB counts all frying oil) ≈ 240-280 kcal/100 g
  D('chicken_cheese_paratha', 'Chicken cheese paratha', 'chicken cheese paratha cheese paratha chicken paratha special paratha cheese chicken paratha', 'bread', 'paratha', 190, ['chicken', 50], [['atta', 80], ['mozzarella', 30], ['onion', 15], ['spices', 3]], F('ghee', 12, 18, 22)), // atta paratha stuffed with chicken and cheese; café menus 500-650 kcal
  D('masala_fries', 'Masala fries (street portion)', 'masala fries fries masala chatpate fries spicy fries', 'fastfood', 'portion', 150, null, [['potato', 300], ['spices', 3], ['ketchup', 20]], F('oil', 22, 26, 30)), // street portion ~1.4× regular fries (FNDDS 289-312 kcal/100 g) with chaat masala
  // Pakistani regional foods (pk-foods research, 2026-12-10: Punjab, Sindh, KPK, Balochistan, GB, Islamabad/Pindi),
  // deduped across regions. Ingredient grams are the researchers' estimates scaled from the cited recipe, not
  // weighed: QK to review. Shaadi fat = restaurant + 20% (estimate). See docs/research/pk-regional-foods-2026-12-10.md.
  D('murgh_cholay', 'Murgh cholay (chicken with chickpeas)', 'murgh cholay murgh chanay murgh channay murgh chole chicken cholay chicken chanay lahori murgh cholay مرغ چھولے chicken channay anday murgh cholay chicken chaney tooba murgh chanay ghousia murgh channay bundu khan murgh cholay', 'curry', 'katori', 280, ['chicken', 90], [['kabuli', 50], ['onion', 30], ['tomato', 40], ['dahi', 10], ['spices', 4]], F('oil', 12, 22, 26)), // pk-foods Islamabad, Punjab: https://foodfusion.com/recipe/murgh-cholay-recipe/; grams estimate
  D('chikar_cholay', 'Chikar cholay', 'chikar cholay chikkar cholay chikkar chanay chikar chole chikar channay چکڑ چھولے', 'curry', 'plate', 250, null, [['kabuli', 140], ['masoor', 15], ['onion', 25], ['tomato', 25], ['spices', 5]], F('ghee', 12, 20, 24)), // pk-foods Punjab: https://patelbros.com/indian-recipes/chikar-cholay; grams estimate
  D('bong_paye', 'Bong paye (shank and trotters)', 'bong paye بونگ پائے', 'curry', 'bowl', 350, ['beef', 160], [['onion', 25], ['spices', 8], ['atta', 8]], F('oil', 25, 40, 48)), // pk-foods Punjab: https://masala.tv/lahori-special-bong-paye/; grams estimate
  D('kunna_gosht', 'Kunna gosht (Chinioti mutton kunna)', 'kunna gosht matka gosht کُنّا گوشت chinioti gosht کُنّا گوشت', 'curry', 'bowl', 300, ['mutton', 170], [['onion', 30], ['dahi', 20], ['garlic', 8], ['spices', 6]], F('ghee', 25, 40, 48)), // pk-foods Islamabad, Punjab: https://www.dawn.com/news/1168649/food-stories-kunna-gosht; grams estimate
  D('murgh_musallam', 'Murgh musallam', 'murgh musallam murgh mussalam murgh musalam chicken musallam مرغ مسلم', 'curry', 'plate', 350, ['chicken', 200], [['rice', 30], ['onion', 30], ['dahi', 30], ['nuts', 10], ['egg', 25], ['spices', 6]], F('ghee', 25, 40, 48)), // pk-foods Punjab: https://en.wikipedia.org/wiki/Lahori_cuisine; grams estimate
  D('daal_murgh', 'Daal murgh (Lahori)', 'daal murgh dal murgh daal chicken chicken daal lahori daal murgh دال مرغ', 'curry', 'bowl', 300, ['chicken', 100], [['chanaDal', 40], ['onion', 25], ['tomato', 25], ['spices', 5]], F('oil', 15, 22, 26)), // pk-foods Punjab: https://en.wikipedia.org/wiki/Lahori_cuisine; grams estimate
  D('chicken_lahori', 'Chicken Lahori', 'chicken lahori lahori chicken lahori murgh murgh lahori چکن لاہوری', 'curry', 'bowl', 280, ['chicken', 150], [['onion', 30], ['tomato', 40], ['dahi', 20], ['spices', 6]], F('oil', 18, 28, 34)), // pk-foods Punjab: https://en.wikipedia.org/wiki/Chicken_Lahori; grams estimate
  D('naan_haleem', 'Naan haleem (Lahori)', 'naan haleem nan haleem naan daleem نان حلیم', 'bread', 'piece', 220, ['beef', 50], [['maida', 110], ['chanaDal', 15], ['spices', 4]], F('ghee', 10, 15, 18)), // pk-foods Punjab: https://en.wikipedia.org/wiki/Lahori_cuisine; grams estimate
  D('bhuna_gosht', 'Bhuna gosht', 'bhuna gosht bhuna meat بھنا گوشت bhunya gosht', 'curry', 'bowl', 220, ['mutton', 205], [['onion', 35], ['dahi', 20], ['garlic', 6], ['spices', 6]], F('oil', 32, 42, 48)), // 26 Dec 2026: Bangladesh laboratory analysis (banglajol BRC 74573), beef bhuna: 260 kcal, 21.4 g per 100 g. A dry dish: more meat for the bowl and more oil (was 170 g and 22 g)
  D('rara_gosht', 'Rara gosht (meat with qeema gravy)', 'rara gosht raara gosht rara mutton rara meat رارا گوشت', 'curry', 'bowl', 280, ['mutton', 120], [['beefMince', 50], ['onion', 30], ['tomato', 30], ['spices', 6]], F('ghee', 20, 32, 38)), // pk-foods Punjab: https://en.wikipedia.org/wiki/Punjabi_cuisine; grams estimate
  D('raan_roast', 'Raan roast (whole leg)', 'raan roast ران روسٹ', 'bbq', 'plate', 250, ['mutton', 200], [['dahi', 25], ['spices', 6]], F('oil', 12, 20, 24)), // pk-foods Punjab: https://en.wikipedia.org/wiki/Punjabi_cuisine; grams estimate
  D('saag_gosht', 'Saag gosht (sarson with meat)', 'saag gosht saag mutton saag gosht lahori ساگ گوشت', 'curry', 'bowl', 300, ['mutton', 100], [['sarson', 120], ['spinach', 40], ['makki', 8], ['garlic', 6], ['spices', 4]], F('ghee', 18, 28, 34)), // pk-foods Punjab: https://cookwithfaiza.net/sarson-ka-saag-gosht-recipe; grams estimate
  D('daal_gosht', 'Daal gosht (chana daal with mutton)', 'daal gosht dal gosht daal gosht chana dal mutton dalcha دال گوشت', 'curry', 'bowl', 300, ['mutton', 100], [['chanaDal', 50], ['onion', 25], ['tomato', 25], ['spices', 5]], F('oil', 18, 28, 34)), // pk-foods Punjab: https://therecipespk.com/chanay-ki-dal-gosht; grams estimate
  D('achar_gosht', 'Achar gosht', 'achari gosht achari mutton achari chicken اچار گوشت', 'curry', 'bowl', 280, ['mutton', 150], [['onion', 25], ['tomato', 40], ['dahi', 25], ['spices', 8]], F('oil', 25, 40, 48)), // pk-foods Punjab: https://www.dawn.com/news/1174499; grams estimate
  D('karela_gosht', 'Karela gosht (bitter gourd with meat)', 'karela gosht کریلے گوشت', 'curry', 'bowl', 280, ['mutton', 100], [['karela', 100], ['onion', 40], ['tomato', 25], ['spices', 5]], F('oil', 22, 35, 42)), // pk-foods Islamabad, Punjab: https://masala.tv/karela-gosht-by-tahir-chaudhary/; grams estimate
  D('shaljam_gosht', 'Shaljam gosht (turnip with meat)', 'shaljam gosht shalgam gosht shaljum gosht gongloo gosht gonglu gosht شلجم گوشت', 'curry', 'katori', 250, ['mutton', 100], [['turnip', 130], ['onion', 30], ['tomato', 30], ['dahi', 15], ['spices', 4]], F('oil', 12, 20, 24)), // pk-foods Islamabad, Punjab: https://www.masala.tv/shaljam-gosht-quick-recipes/; grams estimate
  D('arvi_gosht', 'Arvi gosht (taro with meat)', 'arvi gosht arvi mutton arvi اروی گوشت arwi gosht arvi salan', 'curry', 'katori', 250, ['mutton', 100], [['arvi', 120], ['onion', 30], ['tomato', 40], ['dahi', 15], ['spices', 4]], F('oil', 14, 22, 26)), // pk-foods Islamabad, Punjab: https://foodfusion.com/recipe/arvi-gosht/; grams estimate
  D('tinday_gosht', 'Tinday gosht (round gourd with meat)', 'tinday gosht tinde gosht tinda gosht tinday ٹینڈے گوشت tinde', 'curry', 'bowl', 280, ['mutton', 100], [['tinda', 110], ['onion', 25], ['tomato', 25], ['spices', 4]], F('oil', 16, 25, 30)), // pk-foods Punjab: https://www.desicookbook.com/?p=6830; grams estimate
  D('lauki_gosht', 'Lauki / kaddu gosht (bottle gourd with meat)', 'lauki gosht lauki / kaddu gosht loki gosht ghiya gosht لوکی گوشت kaddu gosht pumpkin gosht کدو گوشت', 'curry', 'bowl', 280, ['mutton', 100], [['lauki', 120], ['onion', 25], ['tomato', 25], ['spices', 4]], F('oil', 16, 25, 30)), // pk-foods Islamabad, Punjab: https://soyummyrecipes.com/lauki-gosht-pakistani-style-meat-curry-with-bottle-gourd; grams estimate
  D('baingan_bharta', 'Baingan bharta (smoked mashed aubergine)', 'baingan bharta', 'curry', 'katori', 200, null, [['eggplant', 180], ['onion', 30], ['tomato', 50], ['garlic', 5], ['spices', 3]], F('oil', 10, 18, 22)), // pk-foods Islamabad, Punjab: https://www.masala.tv/baingan-ka-bharta-recipe-dawat/; grams estimate
  D('jhal_chakian_daal', 'Jhal Chakian daal (mixed chana-moong)', 'jhal chakian daal sargodha daal جھال چکیاں دال', 'curry', 'katori', 250, null, [['chanaDal', 40], ['moong', 30], ['onion', 10], ['spices', 4]], F('ghee', 10, 15, 18)), // pk-foods Punjab: https://tribune.com.pk/story/1912923/pit-stop-must-stop; grams estimate
  D('khairpuri_daal', 'Khairpuri daal (Bahawalpur mixed daal)', 'khairpuri daal khairpuri dal خیرپوری دال', 'curry', 'katori', 250, null, [['chanaDal', 25], ['masoor', 20], ['mash', 15], ['moong', 10], ['onion', 10], ['spices', 4]], F('ghee', 10, 15, 18)), // pk-foods Punjab: https://blogpakistan.pk/best-street-food-of-bahawalpur; grams estimate
  D('varriyan', 'Varriyan (dried lentil-meat balls in gravy)', 'varriyan wariyan vadiyan wadiyan warrian badiyan varian وڑیاں', 'curry', 'bowl', 220, ['beefMince', 30], [['mash', 40], ['onion', 25], ['tomato', 25], ['spices', 4]], F('oil', 15, 22, 26)), // pk-foods Punjab: https://www.scribd.com/document/452752543/Punjab-ki-soghaat-docx; grams estimate
  D('kasuri_murgh', 'Kasuri murgh (methi chicken)', 'kasuri murgh قصوری مرغ', 'curry', 'bowl', 280, ['chicken', 150], [['dahi', 40], ['onion', 30], ['tomato', 25], ['mixedVeg', 3], ['spices', 5]], F('oil', 18, 28, 34)), // pk-foods Punjab: https://pfa.gop.pk/kasur-district/; grams estimate; leaves/herbs/buds as mixed vegetables
  D('sohbat', 'Painda / sobat (bread soaked in curry, shared dish)', 'sohbat sohbaat painda sohbat chicken سوہبت painda / sobat penda pinda peinda sohbath sohbuth pund chicken painda پینڈا / سوبت', 'curry', 'plate', 450, ['chicken', 120], [['atta', 90], ['onion', 40], ['tomato', 40], ['dahi', 30], ['spices', 4]], F('ghee', 20, 30, 36)), // pk-foods Kpk, Punjab: https://www.dawn.com/news/1964931; grams estimate
  D('sohanjna_qeema', 'Sohanjna (moringa) qeema / bhaji', 'sohanjna qeema sohanjna  qeema / bhaji sohanjna sohanjnay suhanjna moringa qeema سوہانجنا قیمہ', 'curry', 'bowl', 220, ['beefMince', 60], [['mixedVeg', 90], ['onion', 25], ['dahi', 15], ['spices', 4]], F('oil', 15, 22, 26)), // pk-foods Punjab: https://en.wikipedia.org/wiki/Saraiki_cuisine; grams estimate; leaves/herbs/buds as mixed vegetables
  D('kachnar_gosht', 'Kachnar (jachnar) bhaji / gosht', 'kachnar gosht kachnar  bhaji / gosht kachnar kachnar qeema jachnar کچنار', 'curry', 'bowl', 220, ['mutton', 60], [['mixedVeg', 90], ['onion', 25], ['dahi', 15], ['spices', 4]], F('oil', 15, 22, 26)), // pk-foods Punjab: https://en.wikipedia.org/wiki/Saraiki_cuisine; grams estimate; leaves/herbs/buds as mixed vegetables
  D('dal_bhat', 'Dal bhat (Saraiki)', 'دال بھات', 'rice', 'plate', 350, null, [['rice', 70], ['masoor', 30], ['onion', 10], ['spices', 3]], F('ghee', 8, 12, 14)), // pk-foods Punjab: https://en.wikipedia.org/wiki/Saraiki_cuisine; grams estimate
  D('camel_pulao', 'Cholistani camel pulao', 'camel pulao cholistani camel pulao oont pulao unt pulao cholistani pulao unth pulao', 'rice', 'plate', 350, ['beef', 110], [['rice', 80], ['onion', 25], ['spices', 4]], F('ghee', 20, 30, 36)), // pk-foods Punjab: https://en.wikipedia.org/wiki/Saraiki_cuisine; grams estimate; camel/yak meat as lean beef (no FDC entry)
  D('multani_biryani', 'Multani biryani (mutton)', 'multani biryani multani biriyani ملتانی بریانی', 'rice', 'plate', 350, ['mutton', 110], [['rice', 80], ['dahi', 30], ['onion', 30], ['nuts', 5], ['spices', 6]], F('ghee', 20, 30, 36)), // pk-foods Punjab: https://pakistanirecipes.pages.dev/recipes/biryani/multani-biryani/; grams estimate
  D('katta_pulao', 'Katta pulao (Multan beef pulao)', 'katta pulao کٹا پلاؤ', 'rice', 'plate', 350, ['beef', 100], [['rice', 80], ['onion', 25], ['spices', 4]], F('oil', 18, 28, 34)), // pk-foods Punjab: https://www.scribd.com/document/452752543/Punjab-ki-soghaat-docx; grams estimate
  D('tinka_kebab', 'Tinka kebab (Mianwali)', 'tinka kebab tinka kabab tinkay kabab تنکا کباب', 'bbq', 'plate', 250, ['beefMince', 120], [['onion', 40], ['tomato', 30], ['spices', 5]], F('oil', 15, 22, 26)), // pk-foods Punjab: https://www.scribd.com/document/452752543/Punjab-ki-soghaat-docx; grams estimate
  D('bajra_roti', 'Bajra roti (millet roti)', 'bajra roti saraiki) bajra roti thari bajri roti', 'bread', 'piece', 90, null, [['bajra', 80]], F('ghee', 8, 10, 12)), // pk-foods Punjab, Sindh: https://en.wikipedia.org/wiki/Saraiki_cuisine; grams estimate
  D('malpura', 'Malpura / maal pooray', 'malpura malpura / maal pooray malpuray malpua malpoora مالپوڑے', 'sweet', 'piece', 60, null, [['maida', 25], ['milk', 20], ['sugar', 12]], F('ghee', 8, 12, 14)), // pk-foods Punjab: https://en.wikipedia.org/wiki/Saraiki_cuisine; grams estimate
  D('thandai', 'Thandai / sardai', 'thandai thandai / sardai thandayi sardayi ٹھنڈائی sardai sardai / thandai سردائی', 'drink', 'glass', 300, null, [['milk', 220], ['nuts', 12], ['sugar', 25], ['spices', 2]], NOFAT), // pk-foods Islamabad, Punjab: https://en.wikipedia.org/wiki/Saraiki_cuisine; grams estimate
  D('gola_ganda', 'Gola ganda (shaved ice)', 'gola ganda gola gola gunda گولا گنڈا gola ganda malai dhoraji gola saleem qadir gola ganda gola with condensed milk', 'sweet', 'piece', 200, null, [['syrup', 50], ['condensedMilk', 15]], NOFAT), // pk-foods Islamabad, Punjab, Sindh: https://en.wikipedia.org/wiki/Saraiki_cuisine; grams estimate
  D('gur_wale_chawal', 'Gur wale chawal (jaggery rice)', 'gur wale chawal گڑ والے چاول', 'sweet', 'katori', 180, null, [['rice', 50], ['gur', 40], ['nuts', 5]], F('ghee', 8, 12, 14)), // pk-foods Punjab: https://masala.tv/gurh-walay-chawal/; grams estimate
  D('chirray', 'Chirray (barbecued sparrows)', 'chirray chiryan chiriyan چڑے', 'bbq', 'plate', 120, ['quail', 100], [['besan', 5], ['spices', 3]], F('oil', 8, 12, 14)), // pk-foods Punjab: https://www.dawn.com/news/1727924; grams estimate; small birds as quail
  D('camel_kebab', 'Camel kebab (tawa)', 'camel kebab oont kabab unt kabab unth kabab', 'street', 'plate', 180, ['beef', 120], [['onion', 20], ['spices', 4]], F('oil', 12, 18, 22)), // pk-foods Punjab: https://migrationology.com/gujranwala-food-tour/; grams estimate; camel/yak meat as lean beef (no FDC entry)
  D('fish_tikka', 'Fish tikka (grilled)', 'fish tikka machli tikka fish bbq فش تکہ grilled fish tikka fish boti', 'bbq', 'plate', 200, ['fish', 180], [['dahi', 15], ['spices', 4]], F('oil', 6, 10, 12)), // pk-foods Punjab, Sindh: https://en.wikipedia.org/wiki/Punjabi_cuisine; grams estimate
  D('chicken_pakora', 'Chicken pakora', 'chicken pakora chicken pakoray chicken pakoda murgh pakora چکن پکوڑا', 'fried', 'plate', 150, ['chickenBreast', 90], [['besan', 30], ['spices', 3]], F('oil', 15, 22, 26)), // pk-foods Punjab: https://en.wikipedia.org/wiki/Lahori_cuisine; grams estimate
  D('qeema_paratha', 'Qeema paratha', 'qeema paratha keema paratha kima paratha qeema parantha qeema anda paratha قیمہ پراٹھا keema parantha', 'bread', 'piece', 180, ['beefMince', 60], [['atta', 80], ['onion', 15], ['spices', 3]], F('ghee', 12, 20, 24)), // pk-foods Islamabad, Punjab: https://food.tribune.com.pk/en/recipe/qeema-paratha; grams estimate
  D('gobhi_paratha', 'Gobhi paratha', 'gobhi paratha gobi paratha gobhi parantha گوبھی پراٹھا gobi parantha', 'bread', 'piece', 160, null, [['atta', 80], ['cauliflower', 60], ['spices', 2]], F('ghee', 10, 18, 22)), // pk-foods Islamabad, Punjab: https://en.wikipedia.org/wiki/Punjabi_cuisine; grams estimate
  D('bhatura', 'Pathooray / bhature (fried bread, with chanay)', 'bhatura bhatura / pathooray pathooray pathoora pathura nan pathooray بھٹورا pathooray / bhature pathore patoore patooray chanay pathooray پٹھورے pathooray channay lohari pathoora', 'bread', 'plate', 330, null, [['maida', 120], ['suji', 15], ['dahi', 20], ['kabuli', 50], ['onion', 20], ['tomato', 30], ['spices', 4]], F('oil', 28, 38, 46)), // pk-foods Islamabad, Punjab: https://tribune.com.pk/story/2354094/entertainment; grams estimate
  D('missi_roti', 'Besan roti (gram flour roti)', 'missi roti مسی روٹی besan roti vesan roti', 'bread', 'piece', 110, null, [['besan', 50], ['atta', 30], ['onion', 15], ['spices', 2]], F('ghee', 6, 10, 12)), // pk-foods Islamabad, Punjab: https://tribune.com.pk/article/77439/chilly-rainy-winter-this-besan-roti-and-muzaffar-will-surely-warm-you-up; grams estimate
  D('qatlama', 'Qatlama (fried spiced flatbread)', 'lahori katlama katlama qatlama katlamay katlamma qatlamah لاہوری قتلمہ qatlamay qatlame qatlamma قتلمہ', 'street', 'piece', 120, null, [['maida', 70], ['besan', 10], ['onion', 5], ['spices', 3]], F('oil', 15, 20, 24)), // pk-foods Islamabad, Punjab: https://tribune.com.pk/story/2354094/entertainment; grams estimate
  D('meethi_roti', 'Meethi roti / gur ki roti', 'meethi roti meethi tikki میٹھی روٹی', 'bread', 'piece', 110, null, [['atta', 70], ['gur', 25]], F('ghee', 8, 12, 14)), // pk-foods Punjab: https://www.vegrecipesofindia.com/gur-ki-roti-recipe-jaggery-roti/; grams estimate
  D('makhan_pera', 'Makhan pera (old Lahore breakfast)', 'makhan pera مکھن پیڑا', 'sweet', 'plate', 100, null, [['butter', 30], ['khoya', 40], ['sugar', 20]], NOFAT), // pk-foods Punjab: https://tribune.com.pk/story/2474018/entertainment; grams estimate
  D('laddu_peethi', 'Laddu peethi (Lahori lentil patty)', 'laddu peethi laddu patti laddu patty pehtis لڈو پیٹھی', 'street', 'plate', 150, null, [['moong', 50], ['mash', 20], ['carrot', 15], ['radish', 15], ['syrup', 10]], F('oil', 15, 20, 24)), // pk-foods Punjab: https://tribune.com.pk/story/1290673/entertainment; grams estimate
  D('shakarkandi', 'Shakarkandi (roasted sweet potato chaat)', 'shakarkandi shakar kandi shakarqandi shakarkandi chaat sweet potato chaat شکرقندی shakarkandi masala sakarkandi roasted sweet potato', 'snack', 'plate', 200, null, [['sweetPotato', 190], ['spices', 2]], NOFAT), // pk-foods Islamabad, Punjab, Sindh: https://dunyanews.tv/index.php/en/LifeStyle/414561-; grams estimate
  D('gur_papri', 'Gur papri', 'gur papri gur papdi گڑ پاپڑی', 'sweet', 'piece', 50, null, [['atta', 25], ['gur', 15]], F('ghee', 6, 8, 10)), // pk-foods Punjab: https://images.dawn.com/news/1189585; grams estimate
  D('gulgulay', 'Gulgulay (sweet fritters)', 'gulgulay gulgule gulgulle meethay pakoray gulgula گلگلے', 'sweet', 'plate', 120, null, [['atta', 50], ['sugar', 25], ['banana', 15]], F('oil', 15, 20, 24)), // pk-foods Punjab: https://masala.tv/gulgulay/; grams estimate
  D('pinni', 'Pinni (atta-ghee-gur winter sweet)', 'pinni pinniyan پنی پِنّی', 'sweet', 'piece', 53, null, [['atta', 18], ['gur', 12], ['nuts', 6]], F('ghee', 12, 14, 17)), // pk-foods Islamabad, Punjab: https://en.wikipedia.org/wiki/Pinni; grams estimate; dense (548 kcal/100 g at shaadi fat): ghee, nuts or frying fat with little water; serving weight set to its ingredient total (dense, little water)
  D('panjiri', 'Panjiri', 'panjiri panjeeri panjeri punjiri panjiri ladoo پنجیری', 'sweet', 'katori', 65, null, [['atta', 22], ['sugar', 12], ['nuts', 10], ['suji', 4]], F('ghee', 12, 14, 17)), // pk-foods Punjab: https://en.wikipedia.org/wiki/Panjiri; grams estimate; dense (526 kcal/100 g at shaadi fat): ghee, nuts or frying fat with little water; serving weight set to its ingredient total (dense, little water)
  D('choori', 'Choori (roti crumbled with ghee and sugar)', 'choori چوری', 'sweet', 'katori', 120, null, [['atta', 70], ['sugar', 20], ['nuts', 5]], F('ghee', 15, 15, 18)), // pk-foods Punjab: https://www.sbs.com.au/food/recipe/choori-sweet-crumbled-roti/w91x6bnb5; grams estimate
  D('atte_ka_halwa', 'Atte ka halwa (karah)', '', 'sweet', 'katori', 120, null, [['atta', 35], ['sugar', 30], ['nuts', 4]], F('ghee', 25, 30, 36)), // pk-foods Punjab: https://en.wikipedia.org/wiki/Punjabi_cuisine; grams estimate
  D('dodha', 'Dodha (Khushabi dhodha barfi)', 'dodha ڈھوڈا', 'sweet', 'piece', 50, null, [['milk', 60], ['sugar', 12], ['nuts', 6], ['atta', 4]], F('ghee', 6, 8, 10)), // pk-foods Punjab: https://tribune.com.pk/story/2234164/entertainment; grams estimate
  D('rewri', 'Rewri (Chakwal sesame-jaggery sweet)', 'rewri rewari rewdi rewaree chakwal rewri pehlwan rewri ریوڑی rewaris revri rewri chakwal', 'sweet', 'piece', 30, null, [['sesame', 8], ['gur', 20]], F('ghee', 1, 1, 1)), // pk-foods Islamabad, Punjab: https://www.dawn.com/news/1223272/pehlwan-rewri-a-cultural-hallmark; grams estimate
  D('patisa', 'Patisa (sohan papdi)', 'patisa sohan papdi پتیسہ', 'sweet', 'piece', 43, null, [['besan', 10], ['maida', 6], ['sugar', 15]], F('ghee', 8, 10, 12)), // pk-foods Islamabad, Punjab: https://www.dawn.com/news/1327477; grams estimate; dense (520 kcal/100 g at shaadi fat): ghee, nuts or frying fat with little water; serving weight set to its ingredient total (dense, little water)
  D('habshi_halwa', 'Habshi halwa', 'habshi halwa habshi habshee halwa حبشی حلوہ hubshi halwa', 'sweet', 'piece', 80, null, [['milk', 100], ['atta', 10], ['sugar', 25], ['chocolate', 3], ['nuts', 8]], F('ghee', 10, 12, 14)), // pk-foods Islamabad, Punjab: https://kfoods.com/recipes/habshi-halwa_rid2347; grams estimate
  D('balushahi', 'Balushahi', 'balushahi balushai badusha بالوشاہی', 'sweet', 'piece', 55, null, [['maida', 22], ['dahi', 4], ['sugar', 15]], F('ghee', 10, 12, 14)), // pk-foods Islamabad, Punjab: https://www.cubesnjuliennes.com/balushahi-recipe-badusha-recipe/; grams estimate; serving weight set to its ingredient total (dense, little water)
  D('kalakand', 'Kalakand', 'kalakand qalaqand milk cake kalakand قلاقند', 'sweet', 'piece', 50, null, [['khoya', 30], ['sugar', 15], ['nuts', 2]], F('ghee', 1, 2, 2)), // pk-foods Punjab: https://en.wikipedia.org/wiki/List_of_Pakistani_sweets_and_desserts; grams estimate
  D('doodh_jalebi', 'Doodh jalebi (hot milk with jalebi)', 'doodh jalebi doodh jalaibi jalebi doodh دودھ جلیبی garam doodh jalebi', 'sweet', 'glass', 330, null, [['milk', 250], ['maida', 25], ['sugar', 35]], F('ghee', 5, 8, 10)), // pk-foods Islamabad, Punjab: https://www.zameen.com/blog/restaurants-best-desi-food-lahore.html; grams estimate
  D('khajla', 'Khajla (Ramadan sehri pastry)', 'khajla khajlay khajle khajja کھجلہ khajala khaja khajlaa', 'sweet', 'piece', 52, null, [['maida', 30]], F('ghee', 15, 18, 22)), // pk-foods Punjab, Sindh: https://hamariweb.com/recipes/khajla_rid9655.aspx; grams estimate; dense (580 kcal/100 g at shaadi fat): ghee, nuts or frying fat with little water; serving weight set to its ingredient total (dense, little water)
  D('pheni', 'Pheni (with milk, sehri)', 'pheni feni pheniyan پھینی pheni milk', 'sweet', 'bowl', 300, null, [['maida', 30], ['milk', 220], ['sugar', 20]], F('ghee', 10, 12, 14)), // pk-foods Balochistan, Punjab, Sindh: https://www.dawn.com/news/1336069; grams estimate
  D('makhan_malai', 'Makhan malai', 'makhan malai makkhan malai malai makhan nimish مکھن ملائی', 'sweet', 'katori', 80, null, [['milk', 50], ['cream', 25], ['sugar', 8], ['nuts', 2]], NOFAT), // pk-foods Punjab: https://en.wikipedia.org/wiki/Makhan_malai; grams estimate
  D('firni', 'Firni (matka)', 'firni matka firni firnee فرنی phirni', 'sweet', 'katori', 150, null, [['milk', 120], ['rice', 10], ['sugar', 15], ['nuts', 3]], NOFAT), // pk-foods Islamabad, Punjab: https://tribune.com.pk/article/34326/firni-a-pakistani-rice-pudding-that-is-a-must-have-this-eid; grams estimate
  D('gur', 'Gur (jaggery piece)', 'gurr gurh shakkar desi shakkar گڑ', 'sweet', 'piece', 20, null, [['gur', 20]], NOFAT), // pk-foods Punjab: https://www.dawn.com/news/1674537; grams estimate
  D('doodh_soda', 'Doodh soda (milk soda)', 'doodh soda doodh sprite دودھ سوڈا doodh 7up', 'drink', 'glass', 270, null, [['milk', 150], ['sugar', 15], ['syrup', 15]], NOFAT), // pk-foods Islamabad, Punjab, Sindh: https://images.dawn.com/news/1178017; grams estimate
  D('kanji', 'Kanji (fermented black-carrot drink)', 'kanji kaanji کانجی', 'drink', 'glass', 250, null, [['carrot', 40], ['spices', 4]], NOFAT), // pk-foods Punjab: https://www.goya.in/blog/kaanji-black-carrots-a-traditional-probiotic-drink-from-punjab; grams estimate
  D('sattu', 'Sattu sharbat', 'sattu sattu sharbat ستو', 'drink', 'glass', 300, null, [['barley', 30], ['sugar', 20]], NOFAT), // pk-foods Islamabad, Punjab: https://en.wikipedia.org/wiki/Punjabi_cuisine; grams estimate
  D('shikanjvi', 'Sakanjbeen / shikanjvi (spiced lemonade)', 'shikanjvi sakanjbeen / shikanjvi sakanjbeen shikanjabeen skanjabeen shikanji سکنجبین sikanjbeen shakanjbeen lemonade desi شکنجبین', 'drink', 'glass', 300, null, [['sugar', 30], ['spices', 1]], NOFAT), // pk-foods Islamabad, Punjab: https://en.wikipedia.org/wiki/Punjabi_cuisine; grams estimate
  D('aloo_bukhara_sharbat', 'Aloo bukhara sharbat (plum)', 'aloo bukhara sharbat plum sharbat آلو بخارا شربت', 'drink', 'glass', 300, null, [['dates', 20], ['sugar', 30]], NOFAT), // pk-foods Punjab: https://tribune.com.pk/story/1290673/entertainment; grams estimate; raisins/plums/mulberries as dates
  D('imli_pani', 'Imli ka pani (tamarind drink)', 'imli sharbat', 'drink', 'glass', 300, null, [['tamarind', 20], ['sugar', 30]], NOFAT), // pk-foods Punjab: https://en.wikipedia.org/wiki/Punjabi_cuisine; grams estimate
  D('makhni_doodh', 'Makhni doodh (buttered hot milk)', 'makhni doodh makkhan doodh garam doodh makhan مکھنی دودھ', 'drink', 'glass', 300, null, [['milk', 270], ['sugar', 20], ['nuts', 3]], F('butter', 8, 12, 14)), // pk-foods Punjab: https://en.wikipedia.org/wiki/Punjabi_cuisine; grams estimate
  D('banta_soda', 'Banta (marble-bottle soda)', 'banta soda banta bantay bunta بنٹا', 'drink', 'glass', 250, null, [['sugar', 25]], NOFAT), // pk-foods Punjab: https://en.wikipedia.org/wiki/Punjabi_cuisine; grams estimate
  D('sai_bhaji', 'Sai bhaji (spinach and chana dal)', 'sai bhaji sayi bhaji سائی بھاجی', 'curry', 'bowl', 250, null, [['spinach', 120], ['chanaDal', 30], ['tomato', 40], ['onion', 20], ['potato', 20], ['garlic', 3], ['spices', 3], ['mixedVeg', 37]], F('oil', 8, 12, 14)), // pk-foods Sindh: https://en.wikipedia.org/wiki/Sindhi_cuisine; grams estimate; leaves/herbs/buds as mixed vegetables
  D('koki', 'Koki (Sindhi onion flatbread)', 'koki کوکی', 'bread', 'piece', 110, null, [['atta', 75], ['onion', 15], ['spices', 2]], F('ghee', 12, 15, 18)), // pk-foods Sindh: https://en.wikipedia.org/wiki/Sindhi_cuisine; grams estimate
  D('sindhi_kadhi', 'Sindhi kadhi (besan and vegetable curry)', 'sindhi kadhi sindhi karhi سندھی کڑھی', 'curry', 'bowl', 300, null, [['besan', 25], ['okra', 30], ['potato', 40], ['tomato', 30], ['mixedVeg', 40], ['spices', 4]], F('oil', 10, 15, 18)), // pk-foods Sindh: https://en.wikipedia.org/wiki/Sindhi_cuisine; grams estimate
  D('seyal_mani', 'Seyal mani (leftover roti in onion-tomato masala)', 'seyal mani seyal phulka seyal fulka seyal roti سیال مانی', 'bread', 'plate', 200, null, [['atta', 80], ['onion', 30], ['tomato', 50], ['garlic', 4], ['spices', 3]], F('oil', 10, 15, 18)), // pk-foods Sindh: https://en.wikipedia.org/wiki/Sindhi_cuisine; grams estimate
  D('bhugha_chawal', 'Bhugha chawal (Sindhi brown-onion rice)', 'bhugha chawal sindhi brown rice بھگا چاول', 'rice', 'plate', 250, null, [['rice', 80], ['onion', 40], ['spices', 3]], F('oil', 12, 18, 22)), // pk-foods Sindh: https://en.wikipedia.org/wiki/Sai_bhaji; grams estimate
  D('aloo_tuk', 'Aloo tuk / taryal patata (double-fried potato)', 'aloo tuk aloo tuk / taryal patata آلو ٹک', 'fried', 'katori', 120, null, [['potato', 130], ['spices', 3]], F('oil', 15, 20, 24)), // pk-foods Sindh: https://en.wikipedia.org/wiki/Sindhi_cuisine; grams estimate
  D('beeh_patata', 'Beeh patata (lotus stem and potato curry)', 'beeh patata beh aloo bheeh beeh بیہ پٹاٹا / کمل ککڑی آلو bheeh bhaji', 'curry', 'bowl', 220, null, [['potato', 60], ['onion', 30], ['tomato', 30], ['spices', 3], ['lotusStem', 100]], F('oil', 10, 15, 18)), // pk-foods Sindh: https://en.wikipedia.org/wiki/Sindhi_cuisine; grams estimate
  D('beeh_pakora', 'Beeh pakora (lotus stem fritters)', 'beeh pakora beeh pakoda lotus stem pakora بیہ پکوڑا', 'fried', 'plate', 100, null, [['besan', 30], ['spices', 2], ['lotusStem', 50]], F('oil', 15, 18, 22)), // pk-foods Sindh: https://en.wikipedia.org/wiki/Sindhi_cuisine; grams estimate
  D('dal_pakwan', 'Dal pakwan', 'dal pakwan daal pakwan dal pakwaan dal pakvan sindhi dal pakwan دال پکوان', 'snack', 'plate', 260, null, [['chanaDal', 50], ['maida', 50], ['onion', 15], ['spices', 3]], F('oil', 18, 25, 30)), // pk-foods Sindh: https://en.wikipedia.org/wiki/Sindhi_cuisine; grams estimate
  D('pallo_fry', 'Pallo machi fry (Indus hilsa, tawa/fried)', 'pallo fry pallo machi fry hilsa پلا مچھلی فرائی', 'fried', 'piece', 150, ['fish', 150], [['spices', 5], ['garlic', 3]], F('oil', 12, 18, 22)), // pk-foods Sindh: https://en.wikipedia.org/wiki/Sindhi_cuisine; grams estimate
  D('kok_pallo', 'Kok pallo (stuffed hilsa)', 'kok pallo کوک پلا', 'side', 'piece', 200, ['fish', 180], [['onion', 20], ['tomato', 20], ['spices', 5]], F('oil', 12, 18, 22)), // pk-foods Sindh: https://www.dawn.com/news/1860327; grams estimate
  D('pallo_pulao', 'Pallo pulao / pallo chawal', 'pallo pulao pallo pulao / pallo chawal پلا پلاؤ', 'rice', 'plate', 300, ['fish', 100], [['rice', 90], ['onion', 30], ['tomato', 20], ['spices', 4]], F('oil', 15, 20, 24)), // pk-foods Sindh: https://www.dawn.com/news/1860327; grams estimate
  D('seyal_machi', 'Seyal machi (fish in onion-tomato seyal)', 'seyal machi sayal machli seyal fish سیال مچھلی', 'curry', 'bowl', 250, ['fish', 130], [['onion', 50], ['tomato', 50], ['garlic', 5], ['spices', 4]], F('oil', 12, 18, 22)), // pk-foods Sindh: https://en.wikipedia.org/wiki/Sindhi_cuisine; grams estimate
  D('machi_palli', 'Machi palli (fish with chickpea leaves)', 'machi palli مچھلی پلی', 'curry', 'bowl', 250, ['fish', 120], [['onion', 20], ['tomato', 20], ['spices', 3], ['mixedVeg', 80]], F('oil', 10, 15, 18)), // pk-foods Sindh: https://en.wikipedia.org/wiki/Sindhi_cuisine; grams estimate; leaves/herbs/buds as mixed vegetables
  D('seyal_gosht', 'Seyal gosht / seyal teevarn (Sindhi mutton)', 'seyal gosht seyal gosht / seyal teevarn seyal teevarn seyal teevan sayal gosht seyal mutton sindhi mutton seyal teewarn سیال گوشت', 'curry', 'bowl', 250, ['mutton', 150], [['onion', 70], ['tomato', 60], ['dahi', 20], ['garlic', 5], ['spices', 4]], F('oil', 15, 22, 26)), // pk-foods Sindh: https://slurrp.com/article/seyal-teevan-this-sindhi-mutton-curry-is-made-without-water-1663051042877; grams estimate
  D('seyal_murgh', 'Seyal murgh (Sindhi chicken and onions)', 'seyal murgh seyal chicken sayal murgh سیال مرغ', 'curry', 'bowl', 250, ['chicken', 150], [['onion', 70], ['tomato', 50], ['garlic', 5], ['spices', 4]], F('oil', 12, 18, 22)), // pk-foods Sindh: https://www.saveur.com/gallery/Sindhi-Recipes; grams estimate
  D('sindhi_pulao', 'Sindhi pulao (pulhao bhat)', 'sindhi pulao pulhao سندھی پلاؤ', 'rice', 'plate', 300, ['mutton', 100], [['rice', 90], ['onion', 30], ['potato', 30], ['spices', 4]], F('oil', 15, 22, 26)), // pk-foods Sindh: https://en.wikipedia.org/wiki/Sindhi_cuisine; grams estimate
  D('mitho_lolo', 'Mitho lolo (sweet Sindhi flatbread)', 'mitho lolo lolo lola lolas میٹھا لولا', 'sweet', 'piece', 100, null, [['atta', 65], ['sugar', 15], ['spices', 1]], F('ghee', 10, 12, 14)), // pk-foods Sindh: https://en.wikipedia.org/wiki/Sindhi_cuisine; grams estimate
  D('busri', 'Busri (jaggery-stuffed sweet roti)', 'busri basri bussri busree بسری', 'sweet', 'piece', 120, null, [['atta', 75], ['spices', 1], ['gur', 20]], F('ghee', 12, 15, 18)), // pk-foods Sindh: https://en.wikipedia.org/wiki/Sindhi_cuisine; grams estimate
  D('kutti', 'Kutti (mashed sweet paratha with dry fruit)', 'kutti کٹی', 'sweet', 'plate', 150, null, [['atta', 70], ['sugar', 20], ['nuts', 15]], F('ghee', 15, 20, 24)), // pk-foods Sindh: https://en.wikipedia.org/wiki/Sindhi_cuisine; grams estimate
  D('tahiri_sindhi', 'Tahiri / tairi bhat (Sindhi jaggery rice)', 'tahiri sindhi tahiri / tairi bhat tahiri tahri tairi tairee tayri تہری', 'sweet', 'plate', 200, null, [['rice', 60], ['coconut', 8], ['nuts', 8], ['spices', 1], ['gur', 35]], F('ghee', 8, 12, 14)), // pk-foods Sindh: https://www.arabnews.pk/node/2291956; grams estimate
  D('kheer_kharkun', 'Kheer kharkun (dates simmered in milk)', 'kheer kharkun kheer kharkoon kharkun kheer کھیر کھارک', 'sweet', 'bowl', 200, null, [['milk', 170], ['dates', 30], ['sugar', 5], ['nuts', 5]], NOFAT), // pk-foods Sindh: https://en.wikipedia.org/wiki/Sindhi_cuisine; grams estimate
  D('mao_mehar', 'Mao (Mehar milk sweet)', 'mao mehar maavo mawa sindhi ماؤ', 'sweet', 'piece', 50, null, [['khoya', 30], ['sugar', 15], ['nuts', 5]], NOFAT), // pk-foods Sindh: https://dailytimes.com.pk/?p=21342; grams estimate
  D('karachi_halwa', 'Karachi halwa / Sindhi halwo (cornflour halwa)', 'karachi halwa karachi halwa / sindhi halwo sindhi halwa bombay halwa cornflour halwa کراچی حلوہ', 'sweet', 'piece', 52, null, [['sugar', 25], ['nuts', 5], ['makki', 12]], F('ghee', 6, 8, 10)), // pk-foods Sindh: https://www.sbs.com.au/food/recipe/karachi-halva-with-pumpkin-seeds-and-cashews/4dlzlo3eo; grams estimate; cornflour/starch as maize flour; serving weight set to its ingredient total (dense, little water)
  D('gheeyar', 'Gheeyar (large festival jalebi)', 'gheeyar ghiyar ghear gheear geeyar گھیئر', 'sweet', 'piece', 114, null, [['maida', 40], ['sugar', 45], ['dahi', 5]], F('ghee', 15, 20, 24)), // pk-foods Sindh: https://www.slurrp.com/amp/article/beyond-gujiyas-sindhi-holi-celebrations-are-incomplete-without-gheeyar-1647496728558; grams estimate; serving weight set to its ingredient total (dense, little water)
  D('ghotki_pera', 'Ghotki pera', 'ghotki pera گھوٹکی پیڑا', 'sweet', 'piece', 30, null, [['khoya', 18], ['sugar', 10]], F('ghee', 1, 1, 1)), // pk-foods Sindh: https://en.wikipedia.org/wiki/Sindhi_cuisine; grams estimate
  D('borindo', 'Borindo (sesame jaggery balls)', 'borindo borindo laddu burindo بورندو', 'sweet', 'piece', 30, null, [['sesame', 15], ['gur', 13]], F('ghee', 2, 2, 2)), // pk-foods Sindh: https://en.wikipedia.org/wiki/Sindhi_cuisine; grams estimate
  D('sayun_patata', 'Sayun patata (sweet vermicelli with spiced potato)', 'sayun patata saiyun sayun سیویاں پٹاٹا', 'sweet', 'plate', 200, null, [['vermicelli', 50], ['sugar', 25], ['potato', 80], ['spices', 2]], F('ghee', 15, 20, 24)), // pk-foods Sindh: https://thebetterindia.com/134874/sindhi-cuisine-traditional-recipes/amp; grams estimate
  D('thadal', 'Thadal (Sindhi cooling dry-fruit milk)', 'thadal thaadal thadhal thandal sindhi thandai ٹھنڈل / ٹھڈل', 'drink', 'glass', 250, null, [['milk', 150], ['nuts', 20], ['sugar', 20], ['spices', 2]], NOFAT), // pk-foods Sindh: https://en.wikipedia.org/wiki/Sindhi_cuisine; grams estimate
  D('khumbhi_thari', 'Khumbhi (Thar desert mushroom curry)', 'khumbhi thari khumbhi کھمبی sindhi', 'curry', 'bowl', 200, null, [['mushroom', 120], ['onion', 30], ['tomato', 30], ['spices', 3]], F('oil', 10, 12, 14)), // pk-foods Sindh: https://dailytimes.com.pk/453421/indigenous-vegetables-and-food-of-thar/; grams estimate
  D('shikarpuri_achar', 'Shikarpuri achar (mixed pickle)', 'شکارپوری اچار', 'side', 'katori', 20, null, [['mixedVeg', 12], ['spices', 2]], F('oil', 6, 6, 7)), // pk-foods Sindh: https://en.wikipedia.com/wiki/Shikarpuri_achar; grams estimate
  D('sindhi_papad', 'Sindhi papad', 'sindhi papad papad pappad papad roasted سندھی پاپڑ sea view papar papar wala fried papar', 'snack', 'piece', 18, null, [['mash', 12], ['spices', 1]], F('oil', 0, 4, 5)), // pk-foods Sindh: https://en.wikipedia.org/wiki/Sindhi_cuisine; grams estimate; serving weight set to its ingredient total (dense, little water)
  D('khichiya', 'Khichiya / kheecha (rice-flour papad)', 'khichiya khichiya / kheecha khichiya papad کھیچا', 'snack', 'piece', 18, null, [['rice', 13]], F('oil', 0, 4, 5)), // pk-foods Sindh: https://en.wikipedia.org/wiki/Sindhi_cuisine; grams estimate; serving weight set to its ingredient total (dense, little water)
  D('qeema_masoor_pulao', 'Qeema masoor pulao (Memon)', 'qeema masoor pulao keema masoor pulao قیمہ مسور پلاؤ', 'rice', 'plate', 300, ['beefMince', 80], [['rice', 80], ['masoor', 30], ['onion', 30], ['dahi', 15], ['spices', 4]], F('oil', 15, 22, 26)), // pk-foods Sindh: https://tribune.com.pk/story/1352820/5-mouth-watering-memoni-dishes-must-try; grams estimate
  D('memoni_dhokray', 'Dhokray (Memon gram-flour dumplings in tomato curry)', 'memoni dhokray dhokray dhokla curry ڈھوکرے', 'curry', 'bowl', 250, null, [['besan', 50], ['tomato', 100], ['onion', 20], ['spices', 4]], F('oil', 15, 20, 24)), // pk-foods Sindh: https://tribune.com.pk/story/1352820/5-mouth-watering-memoni-dishes-must-try; grams estimate
  D('bajra_pakora_memon', 'Bajra pakora (Memon millet-and-mince fritters)', 'bajra pakora memon bajra pakora bajra bhajia bajra pakoray memoni bajra pakora', 'snack', 'plate', 120, ['beefMince', 40], [['onion', 15], ['spices', 3], ['bajra', 50]], F('oil', 18, 22, 26)), // pk-foods Sindh: https://tribune.com.pk/story/1352820/5-mouth-watering-memoni-dishes-must-try; grams estimate
  D('memoni_lasan', 'Lasan (Memon millet roti crumbled with green garlic)', 'memoni lasan lasan lasan roti bajra lasan لہسن روٹی', 'bread', 'plate', 200, null, [['garlic', 20], ['dahi', 50], ['eggplant', 40], ['bajra', 80]], F('ghee', 15, 15, 18)), // pk-foods Sindh: https://tribune.com.pk/story/1352820/5-mouth-watering-memoni-dishes-must-try; grams estimate
  D('tala_hua_gosht', 'Tala hua gosht (Memon fried meat)', 'tala hua gosht fried gosht تلا ہوا گوشت talelo gosht', 'curry', 'plate', 200, ['beef', 160], [['garlic', 5], ['spices', 4]], F('oil', 15, 20, 24)), // pk-foods Sindh: https://www.arabnews.com/node/2118366; grams estimate
  D('bohri_palidu', 'Bohri palidu plate (toor dal, rice and besan curry)', 'palidu palida دال چاول پلیدو', 'rice', 'plate', 400, null, [['rice', 70], ['besan', 15], ['onion', 30], ['tomato', 20], ['spices', 4], ['toor', 40]], F('ghee', 15, 20, 24)), // pk-foods Sindh: https://www.goya.in/blog/dal-chawal-palidu-from-a-bohri-kitchen; grams estimate
  D('malida', 'Malida (Bohri wheat-jaggery sweet)', 'malida malido maleeda maleda ملیدہ bohri gujarati: malido malida changali changali chungali malidah', 'sweet', 'katori', 100, null, [['atta', 40], ['nuts', 10], ['sugar', 10], ['gur', 15]], F('ghee', 15, 18, 22)), // pk-foods Balochistan, Sindh: https://slurrp.com/web-stories/10-dishes-from-bohri-cuisine-you-must-try-at-least-once; grams estimate
  D('dabba_gosht', 'Dabba gosht (Bohri baked mutton with pasta)', 'dabba gosht ڈبہ گوشت', 'curry', 'plate', 250, ['mutton', 100], [['pasta', 40], ['egg', 30], ['milk', 60], ['cheese', 10], ['spices', 3]], F('butter', 12, 15, 18)), // pk-foods Sindh: https://slurrp.com/web-stories/10-dishes-from-bohri-cuisine-you-must-try-at-least-once; grams estimate
  D('lagan_ni_seekh', 'Lagan ni seekh (Bohri baked mince with egg)', 'لگن نی سیخ', 'bbq', 'piece', 150, ['beefMince', 100], [['egg', 30], ['onion', 15], ['spices', 3]], F('oil', 10, 14, 17)), // pk-foods Sindh: https://slurrp.com/web-stories/10-dishes-from-bohri-cuisine-you-must-try-at-least-once; grams estimate
  D('bagharay_baingan', 'Bagharay baingan (Hyderabadi)', 'bagharay baingan baghare baingan bagharey baingan baghara baigan baghare bengan bagharay baigan بگھارے بینگن', 'curry', 'bowl', 200, null, [['eggplant', 120], ['sesame', 8], ['peanuts', 10], ['coconut', 8], ['onion', 20], ['spices', 3]], F('oil', 18, 25, 30)), // pk-foods Sindh: https://tribune.com.pk/story/2597664/karachis-ramazan-flavours-delight-citizens; grams estimate
  D('khatti_dal', 'Khatti dal (Hyderabadi sour dal)', 'khatti dal کھٹی دال', 'curry', 'bowl', 250, null, [['masoor', 45], ['tomato', 30], ['garlic', 3], ['spices', 3]], F('oil', 8, 12, 14)), // pk-foods Sindh: https://www.dawn.com/news/1812916; grams estimate
  D('dum_ka_qeema', 'Dum ka qeema (smoked mince)', 'dum qeema dum keema dhuwan qeema', 'curry', 'bowl', 200, ['beefMince', 150], [['dahi', 30], ['onion', 30], ['spices', 4]], F('oil', 15, 22, 26)), // pk-foods Sindh: https://www.dawn.com/news/1812916; grams estimate
  D('tamatar_ka_kut', 'Tamatar ka kut (Hyderabadi tomato curry)', '', 'curry', 'bowl', 200, null, [['tomato', 150], ['besan', 8], ['egg', 25], ['spices', 3]], F('oil', 8, 12, 14)), // pk-foods Sindh: https://en.wikibooks.org/wiki/Cookbook:Tamate_Ka_Kut_(Hyderabadi_Tomato_Curry); grams estimate
  D('dalcha', 'Dalcha (mutton with chana dal and lauki)', 'dalchaa daalcha dal gosht dalcha dalcha gosht دالچہ', 'curry', 'bowl', 250, ['mutton', 80], [['chanaDal', 50], ['mixedVeg', 50], ['spices', 3]], F('oil', 12, 18, 22)), // pk-foods Sindh: https://www.dawn.com/news/1812916; grams estimate
  D('lukhmi', 'Lukhmi (Hyderabadi mince pastry)', 'lukhmi luqmi lukmi luqhmi qeema lukhmi lukhmi kebab لقمی', 'snack', 'piece', 70, ['beefMince', 25], [['maida', 35], ['onion', 5], ['spices', 1]], F('oil', 10, 12, 14)), // pk-foods Sindh: https://en.wikipedia.org/wiki/Lukhmi; grams estimate
  D('shikampuri_kebab', 'Shikampuri kebab', 'shikampuri kebab shikampuri kabab shikampur kebab shikampoori kebab shikampuri شکم پوری کباب', 'bbq', 'piece', 70, ['beefMince', 50], [['chanaDal', 8], ['dahi', 5], ['onion', 5], ['egg', 3]], F('oil', 6, 8, 10)), // pk-foods Sindh: https://en.wikipedia.org/wiki/Hyderabadi_cuisine; grams estimate
  D('qubani_ka_meetha', 'Qubani ka meetha (apricot dessert)', 'qubani meetha khubani', 'sweet', 'katori', 120, null, [['sugar', 25], ['cream', 15], ['apricotDried', 70]], NOFAT), // pk-foods Sindh: https://en.wikipedia.org/wiki/Hyderabadi_cuisine; grams estimate
  D('lab_e_shireen', 'Lab-e-shireen (fruit custard with vermicelli)', 'lab-e-shireen lab-e-shirin لبِ شیریں lab-e-shirin trifle لبِ شیریں', 'sweet', 'bowl', 200, null, [['milk', 120], ['sugar', 20], ['cream', 20], ['vermicelli', 10], ['apple', 15], ['banana', 10], ['makki', 8]], NOFAT), // pk-foods Islamabad, Sindh: https://en.wikipedia.org/wiki/Lab-e-Shireen; grams estimate; cornflour/starch as maize flour
  D('nalli_biryani', 'Nalli biryani (bone-marrow biryani)', 'nalli biryani nalli biriyani ghousia nalli biryani نلی بریانی', 'rice', 'plate', 400, ['beef', 120], [['rice', 100], ['boneMarrow', 25], ['dahi', 20], ['onion', 30], ['tomato', 20], ['spices', 5]], F('ghee', 18, 25, 30)), // pk-foods Sindh: https://food.tribune.com.pk/en/blog/ghousia-nalli-biryani-the-legendary-eats-of-karachi; grams estimate
  D('mohabbat_ka_sharbat', 'Mohabbat ka sharbat', 'mohabbat sharbat sharbat-e-mohabbat', 'drink', 'glass', 300, null, [['milk', 150], ['syrup', 30], ['orange', 50]], NOFAT), // pk-foods Sindh: https://dunyanews.tv/en/LifeStyle/440250-The-most-sought-after-sherbets-for-iftar-; grams estimate; watermelon as orange
  D('rooh_afza_sharbat', 'Rooh Afza / laal sharbat', 'rooh afza sharbat rooh afza / laal sharbat rooh afza roohafza rooh afzah laal sharbat lal sharbat روح افزا', 'drink', 'glass', 250, null, [['syrup', 30]], NOFAT), // pk-foods Sindh: https://www.dawn.com/news/1265248; grams estimate
  D('goli_paratha', 'Goli paratha / choori paratha (Lyari)', 'goli paratha goli paratha / choori paratha گولی پراٹھا', 'bread', 'piece', 150, null, [['maida', 90]], F('butter', 25, 30, 36)), // pk-foods Sindh: https://dawn.com/news/1284018; grams estimate
  D('baqla', 'Banklek (Balochi fava bean gravy)', 'lyari baqla baqla baqlah bakla foul lyari fava beans lyari باقلہ banklek banklik baklaike baklake bakli بانکلیک', 'curry', 'katori', 200, null, [['favaCooked', 150], ['onion', 15], ['spices', 2]], F('oil', 5, 8, 10)), // pk-foods Balochistan, Sindh: https://artsandculture.google.com/story/3wUB3WssgeH_JQ; grams estimate
  D('madar', 'Madar (Baloch date halwa)', 'madar maddar madar halwa balochi halwa khajoor halwa balochi مدر madar date halwa khajoor halwa date halwa', 'sweet', 'piece', 80, null, [['dates', 40], ['atta', 20], ['spices', 1]], F('ghee', 15, 18, 22)), // pk-foods Balochistan, Sindh: https://www.arabnews.pk/node/2291956; grams estimate
  D('seiyo', 'Seiyo (steamed croaker and potato, fisherfolk style)', 'seiyo seyo seeyo baphu سیئو sindhi coastal: seiyo siyo sayo سیؤ', 'curry', 'plate', 250, ['fish', 150], [['potato', 70], ['onion', 20], ['garlic', 5], ['spices', 4]], F('oil', 5, 5, 6)), // pk-foods Balochistan, Sindh: https://newlinesmag.com/reportage/why-karachis-indigenous-coastal-cuisine-finds-itself-on-the-margins/; grams estimate
  D('baphu', 'Baphu (tamarind fish broth)', 'baphoo باپھو sindhi coastal: baphu', 'side', 'bowl', 300, ['fish', 100], [['garlic', 5], ['mixedVeg', 40], ['spices', 2]], F('oil', 3, 3, 4)), // pk-foods Balochistan, Sindh: https://newlinesmag.com/reportage/why-karachis-indigenous-coastal-cuisine-finds-itself-on-the-margins/; grams estimate
  D('chilla_prawn', 'Chilla (prawn kebab)', 'chilla prawn kebab chilla jhinga kebab prawn kebab jheenga kabab چلا chilla prawn', 'bbq', 'plate', 100, ['shrimp', 80], [['onion', 15], ['spices', 2]], F('oil', 10, 12, 14)), // pk-foods Balochistan, Sindh: https://newlinesmag.com/reportage/why-karachis-indigenous-coastal-cuisine-finds-itself-on-the-margins/; grams estimate
  D('prawn_karahi', 'Prawn karahi (jhinga karahi)', 'prawn karahi jhinga karahi jheenga karahi shrimp karahi prawn masala جھینگا کڑاہی', 'curry', 'plate', 250, ['shrimp', 150], [['tomato', 60], ['onion', 20], ['garlic', 5], ['spices', 3]], F('oil', 15, 25, 30)), // pk-foods Balochistan, Sindh: https://newlinesmag.com/reportage/why-karachis-indigenous-coastal-cuisine-finds-itself-on-the-margins/; grams estimate
  D('prawn_biryani', 'Prawn biryani (Karachi)', 'prawn biryani jhinga biryani jheenga biryani prawns biryani shrimp biryani جھینگا بریانی', 'rice', 'plate', 350, ['shrimp', 120], [['rice', 90], ['onion', 30], ['tomato', 30], ['dahi', 20], ['potato', 20], ['spices', 5]], F('oil', 15, 22, 26)), // pk-foods Sindh: https://newlinesmag.com/reportage/why-karachis-indigenous-coastal-cuisine-finds-itself-on-the-margins/; grams estimate
  D('fish_biryani', 'Fish biryani', 'fish biryani machli biryani surmai biryani مچھلی بریانی balochi gwadari fish biryani mahi biryani gwadari biryani', 'rice', 'plate', 350, ['fish', 120], [['rice', 90], ['onion', 30], ['tomato', 30], ['dahi', 20], ['spices', 5]], F('oil', 15, 22, 26)), // pk-foods Balochistan, Sindh: https://newlinesmag.com/reportage/why-karachis-indigenous-coastal-cuisine-finds-itself-on-the-margins/; grams estimate
  D('crab_karahi', 'Crab karahi / kekra masala', 'crab karahi crab karahi / kekra masala kekra karahi kekda masala crab masala crab curry kekray کیکڑا کڑاہی', 'curry', 'plate', 300, ['crab', 150], [['tomato', 60], ['garlic', 6], ['spices', 4]], F('oil', 15, 20, 24)), // pk-foods Sindh: https://artsandculture.google.com/story/_AWR3LZlZKxPDQ; grams estimate
  D('crab_lollipop', 'Crab lollipops', 'crab lollipop crab lollipops کیکڑا لالی پاپ', 'snack', 'plate', 150, ['crab', 100], [['spices', 3]], F('oil', 10, 12, 14)), // pk-foods Sindh: https://artsandculture.google.com/story/_AWR3LZlZKxPDQ; grams estimate
  D('crab_soup', 'Crab soup (Karachi seafood)', 'crab soup kekra soup crab corn soup کیکڑا سوپ', 'side', 'bowl', 250, ['crab', 40], [['egg', 20], ['spices', 2], ['makki', 10]], F('oil', 3, 5, 6)), // pk-foods Sindh: https://www.arabnews.pk/node/2245026; grams estimate; cornflour/starch as maize flour
  D('pomfret_fry', 'Pomfret / surmai fry (Karachi coast)', 'pomfret fry paplet fry pomfret white pomfret surmai fry mushka fry پاپلیٹ فرائی surmai surmayi kingfish fry surmai tawa fry سرمئی فرائی', 'fried', 'piece', 200, ['fish', 200], [['besan', 10], ['spices', 5]], F('oil', 15, 20, 24)), // pk-foods Balochistan, Sindh: https://newlinesmag.com/reportage/why-karachis-indigenous-coastal-cuisine-finds-itself-on-the-margins/; grams estimate
  D('dhansak', 'Dhansak (Parsi lentil-meat with brown rice)', 'dhansak dhansakh dhansak rice dhansak gosht دھن ساک parsi gujarati: dhansak', 'curry', 'plate', 400, ['mutton', 100], [['masoor', 25], ['chanaDal', 20], ['eggplant', 30], ['mixedVeg', 30], ['tomato', 30], ['rice', 70], ['spices', 5]], F('oil', 15, 20, 24)), // pk-foods Sindh: https://en.wikipedia.org/wiki/Parsi_cuisine; grams estimate
  D('patra_ni_machhi', 'Patra ni machhi (fish in banana leaf)', 'patrani macchi پاترا نی مچھی', 'side', 'piece', 150, ['fish', 120], [['coconut', 20], ['spices', 3]], F('oil', 3, 3, 4)), // pk-foods Sindh: https://en.wikipedia.org/wiki/Parsi_cuisine; grams estimate
  D('sali_boti', 'Sali boti (Parsi mutton with potato straws)', 'sali boti salli boti saali boti sali gosht سالی بوٹی parsi gujarati: sali boti', 'curry', 'bowl', 250, ['mutton', 140], [['tomato', 50], ['onion', 40], ['potato', 30], ['spices', 3]], F('oil', 15, 20, 24)), // pk-foods Sindh: https://schnitzelandstories.blogspot.com/2023/12/a-culinary-journey-into-parsi-heritage.html; grams estimate
  D('lagan_nu_custard', 'Lagan nu custard (Parsi baked custard)', 'parsi custard لگن نو کسٹرڈ', 'sweet', 'piece', 120, null, [['milk', 80], ['egg', 30], ['sugar', 18], ['nuts', 3]], NOFAT), // pk-foods Sindh: https://schnitzelandstories.blogspot.com/2023/12/a-culinary-journey-into-parsi-heritage.html; grams estimate
  D('coffee_cake_hyderabad', 'Bombay Bakery coffee cake (Hyderabad)', 'coffee cake hyderabad bombay bakery coffee cake coffee cake bombay bakery cake کافی کیک', 'sweet', 'piece', 80, null, [['maida', 25], ['sugar', 22], ['egg', 15], ['espresso', 1]], F('butter', 15, 15, 18)), // pk-foods Sindh: https://www.dawn.com/news/1190385; grams estimate
  D('patta_tikka', 'Patta tikka (lamb liver wrapped in caul fat)', 'patta tikka پٹہ تکہ', 'bbq', 'plate', 200, ['liver', 160], [['lamb', 40], ['spices', 3]], NOFAT), // pk-foods Kpk: https://www.arabnews.pk/node/2430551; grams estimate; research fat type "other" (tail/caul fat) mapped to ghee
  D('chana_mewa_pulao', 'Chana mewa pulao (Peshawari)', 'chana mewa pulao chana mewah chana mewa chawal peshawari pulao چنا میوہ پلاؤ peshawari chawal', 'rice', 'plate', 350, ['beef', 60], [['rice', 110], ['kabuli', 40], ['onion', 20], ['nuts', 5], ['spices', 3], ['dates', 15]], F('oil', 12, 20, 24)), // pk-foods Kpk: https://artsandculture.google.com/story/WgXR7l3Qjqqpxg; grams estimate; raisins/plums/mulberries as dates
  D('bannu_pulao', 'Bannu beef pulao', 'bannu pulao bannu beef pulao bannuchi pulao بنوں پلاؤ', 'rice', 'plate', 400, ['beef', 120], [['rice', 110], ['onion', 30], ['tomato', 20], ['boneMarrow', 10], ['spices', 4]], F('ghee', 15, 25, 30)), // pk-foods Kpk: https://en.wikipedia.org/wiki/Bannu_pulao; grams estimate
  D('damani_pulao', 'Damani pulao (Dera Ismail Khan)', 'damani pulao damaani pulao daman pulao دامانی پلاؤ pashto)', 'rice', 'plate', 350, ['mutton', 90], [['rice', 110], ['onion', 25], ['spices', 3]], F('ghee', 15, 20, 24)), // pk-foods Kpk: https://dunyanews.tv/en/Pakistan/423980-The-name-is-Pulao-Damani-Pulao; grams estimate
  D('beef_rosh', 'Beef rosh (Mohmand)', 'beef rosh beef roash mohmand rosh بیف روش', 'curry', 'plate', 300, ['beef', 200], [['onion', 20], ['tomato', 20], ['spices', 2]], F('ghee', 12, 20, 24)), // pk-foods Kpk: https://tribune.com.pk/story/2287391/entertainment; grams estimate
  D('kachalo_paira', 'Kachalo (taro chaat, Peshawari)', 'kachalo paira kachalo kachaloo kachalu katchalo arvi chaat کچالو hindko)', 'street', 'plate', 200, null, [['dahi', 30], ['spices', 3], ['arvi', 170], ['tamarind', 10]], NOFAT), // pk-foods Kpk: https://www.app.com.pk/features/kps-traditional-cuisines-keep-people-warm-healthy-in-winter-season/; grams estimate
  D('kachala_chukni', 'Kachala with chukni (boiled turnip breakfast)', 'kachala chukni kachala kachaala shalgam کچالا چٹنی', 'side', 'bowl', 200, null, [['spices', 2], ['turnip', 180], ['mixedVeg', 20]], NOFAT), // pk-foods Kpk: https://en.wikipedia.org/wiki/Pashtun_cuisine; grams estimate; leaves/herbs/buds as mixed vegetables
  D('bolani', 'Bolani (potato-stuffed flatbread)', 'bolani bolanee boulani bulani bolani kachalu aloo bolani piraki بولانی bolani gandana gandana bolani leek bolani bolani gandanah بولانی گندنہ bolani kachaloo', 'bread', 'piece', 180, null, [['atta', 70], ['potato', 80], ['onion', 10], ['spices', 2]], F('oil', 10, 15, 18)), // pk-foods Balochistan, Islamabad, Kpk: https://en.wikipedia.org/wiki/Pashtun_cuisine; grams estimate
  D('mantu', 'Mantu (Afghan meat dumplings with yogurt)', 'mantu mantwo منتو', 'snack', 'plate', 300, ['beefMince', 90], [['maida', 80], ['onion', 40], ['dahi', 50], ['garlic', 3], ['tomato', 20], ['spices', 3]], F('oil', 8, 12, 14)), // pk-foods Balochistan, Kpk: https://en.wikipedia.org/wiki/Pashtun_cuisine; grams estimate
  D('aushak', 'Aushak / ashak (leek dumplings)', 'aushak aushak / ashak ashak ashaq aushaq aashak آشک ashak / aushak ashaak aushak dumplings آشک aushak (pashto ashak dumplings آشک', 'snack', 'plate', 280, ['beefMince', 50], [['maida', 80], ['dahi', 50], ['garlic', 3], ['tomato', 20], ['spices', 2], ['mixedVeg', 50]], F('oil', 8, 12, 14)), // pk-foods Balochistan, Islamabad, Kpk: https://en.wikipedia.org/wiki/Aushak; grams estimate; leaves/herbs/buds as mixed vegetables
  D('kaddu_borani', 'Kaddu borani (pumpkin with garlic yogurt)', 'kaddu borani کدو بورانی kaddo borani', 'curry', 'bowl', 250, null, [['tomato', 30], ['onion', 20], ['dahi', 60], ['garlic', 3], ['sugar', 5], ['spices', 2], ['pumpkin', 150]], F('oil', 12, 18, 22)), // pk-foods Balochistan, Kpk: https://www.foodnetwork.com/recipes/food-network-kitchen/borani-kadoo-17935913; grams estimate
  D('badenjan_borani', 'Badenjan (borani banjan, aubergine with yogurt)', 'badenjan borani badenjan badinjan بادنجان بورانی badenjan pashtun bademjan banjan بادنجان badenjan (pashto', 'curry', 'bowl', 250, null, [['eggplant', 150], ['potato', 40], ['tomato', 40], ['dahi', 40], ['spices', 2]], F('oil', 18, 25, 30)), // pk-foods Balochistan, Kpk: https://en.wikipedia.org/wiki/Pashtun_cuisine; grams estimate
  D('kichrei_qurut', 'Kichrei with qurut (sticky mung rice)', 'kichrei qurut کچڑی قروت', 'rice', 'plate', 300, null, [['rice', 70], ['moong', 25], ['onion', 20], ['spices', 2], ['qurut', 40]], F('ghee', 10, 15, 18)), // pk-foods Kpk: https://en.wikipedia.org/wiki/Pashtun_cuisine; grams estimate
  D('landi_pulao', 'Landi pulao (cured-meat pulao)', 'landi pulao lahndi pulao londei landi lundi pulao tarshay لاندی پلاؤ londei, tarshay landhi pulao landi chawal لاندی پلاؤ tarshay pulao', 'rice', 'plate', 350, ['lamb', 80], [['rice', 90], ['onion', 30], ['carrot', 15], ['spices', 3]], F('oil', 15, 25, 30)), // pk-foods Balochistan, Kpk: https://tribune.com.pk/story/2359378/entertainment; grams estimate
  D('landi_gosht', 'Landi (dried cured lamb stew)', 'landi gosht landi shorwa lahndi meat landhi landi salan لاندی گوشت lahndi laandi lundi landdi tabaheg tabahag tabahiq siyala لاندی', 'curry', 'katori', 250, ['lamb', 120], [['onion', 30], ['tomato', 30], ['garlic', 5], ['spices', 3]], F('oil', 8, 14, 17)), // pk-foods Balochistan, Kpk: https://jdss.org.pk/issues/v1/4/traditional-food-delicacies-across-the-balochistan.pdf; grams estimate
  D('ghatay_wrejay', 'Ghatay wrejay (fat rice, Charsadda/Mardan)', 'ghatay wrejay غٹے وریجے', 'rice', 'plate', 300, null, [['rice', 90], ['spices', 1]], F('ghee', 15, 20, 24)), // pk-foods Kpk: https://en.wikipedia.org/wiki/Pashtun_cuisine; grams estimate
  D('warjalay', 'Warjalay / saagenai (Swat green rice)', 'warjalay warjalay / saagenai warjale warjali wrejalay saagenai sagenai chukanr ورجلے', 'rice', 'plate', 350, null, [['rice', 100], ['spinach', 60], ['sarson', 20], ['garlic', 5], ['onion', 15], ['spices', 2]], F('ghee', 15, 25, 30)), // pk-foods Kpk: https://www.dawn.com/news/1452897; grams estimate
  D('talbaar', 'Talbaar / maidan (rice with ghee and yogurt)', 'talbaar talbaar / maidan talbar maidan maidaan chawal تلبار', 'rice', 'plate', 350, null, [['rice', 100], ['dahi', 80]], F('ghee', 20, 25, 30)), // pk-foods Kpk: https://en.wikipedia.org/wiki/Pashtun_cuisine; grams estimate
  D('pukhtay', 'Pukhtay (ribs, Pashtun style)', 'pukhtay pekhteh pashtay پختے', 'bbq', 'plate', 250, ['mutton', 220], [['spices', 2]], F('ghee', 0, 5, 6)), // pk-foods Kpk: https://en.wikipedia.org/wiki/Pashtun_cuisine; grams estimate; research fat type "other" (tail/caul fat) mapped to ghee
  D('chopan_kabab', 'Chopan kabab (lamb chop skewer)', 'chopan kabab chopan kebab chupan kabab shepherd kabab چوپان کباب', 'bbq', 'skewer', 200, ['lamb', 190], [['spices', 2]], NOFAT), // pk-foods Kpk: https://en.wikipedia.org/wiki/Pashtun_cuisine; grams estimate; research fat type "other" (tail/caul fat) mapped to ghee
  D('shorwa', 'Shorwa (Pashtun meat soup with bread)', 'shorwa shorba shorwa gosht shorwah shurwa شوربہ', 'side', 'bowl', 400, ['mutton', 100], [['potato', 60], ['onion', 20], ['tomato', 20], ['spices', 2]], F('ghee', 8, 12, 14)), // pk-foods Kpk: https://en.wikipedia.org/wiki/Pashtun_cuisine; grams estimate
  D('peshawari_naan', 'Peshawari naan (sweet, nuts and raisins)', 'peshawari naan peshawri nan پشاوری نان', 'bread', 'piece', 150, null, [['maida', 75], ['nuts', 10], ['sugar', 5], ['milk', 15], ['dates', 10]], F('butter', 6, 10, 12)), // 26 Dec 2026: CoFID (UK) 11-910, 10 samples: 251 kcal, 7.6 g per 100 g. Less flour, nuts and butter (was 90 / 15 / 8 g), which left no room for water; dates stand for raisins
  D('pai_halwa', 'Piye wresha / pai halwa (milk festive sweet)', 'پئی حلوہ', 'sweet', 'katori', 120, null, [['milk', 120], ['sugar', 25], ['nuts', 8]], F('ghee', 8, 10, 12)), // pk-foods Kpk: https://en.wikipedia.org/wiki/Pashtun_cuisine; grams estimate
  D('bannu_halwa', 'Bannu nishasta halwa (Speen Sar breakfast halwa)', 'bannu halwa bannu nishasta halwa nishasta halwa nashasta halwa بنوں حلوہ', 'sweet', 'katori', 120, null, [['atta', 30], ['sugar', 45]], F('ghee', 20, 25, 30)), // pk-foods Kpk: https://www.arabnews.pk/pakistan/in-pakistans-bannu-people-start-their-day-with-a-sugar-rush-2628310; grams estimate
  D('bannu_doodh_halwa', 'Bannu doodh halwa (milk halwa)', 'bannu doodh halwa doodh halwa milk halwa دودھ حلوہ', 'sweet', 'katori', 100, null, [['milk', 150], ['sugar', 30], ['nuts', 8], ['suji', 10]], F('ghee', 8, 10, 12)), // pk-foods Kpk: https://artsandculture.google.com/asset/bannu-doodh-milk-halwa-topped-with-chopped-almonds-and-pistachios/IAH4f8oiw9CyXQ; grams estimate
  D('rajjar_mithai', 'Rajjar (gur sweet, Charsadda)', 'rajjar mithai razzar sweet rajjar sweets rajar mithai رجڑ مٹھائی', 'sweet', 'piece', 50, null, [['maida', 15], ['milk', 5], ['butter', 3], ['gur', 20]], F('ghee', 8, 8, 10)), // pk-foods Kpk: https://tribune.com.pk/story/2462490/entertainment; grams estimate
  D('mardani_peera', 'Mardani peera (milk sweet, Mardan)', 'mardani peera مردانی پیڑا', 'sweet', 'piece', 40, null, [['khoya', 25], ['sugar', 10], ['nuts', 3]], F('butter', 2, 2, 2)), // pk-foods Kpk: https://www.app.com.pk/?p=778382; grams estimate
  D('durbish', 'Durbish (Swat milk-egg cake)', 'durbish durbesh darbish dorbish دربش', 'sweet', 'piece', 120, null, [['atta', 25], ['milk', 95], ['egg', 35], ['sugar', 1], ['nuts', 5]], F('ghee', 8, 8, 10)), // pk-foods Kpk: https://images.dawn.com/news/1181406; grams estimate
  D('sheer_yakh', 'Sheer yakh (Afghan hand-churned ice cream)', 'sheer yakh sheeryakh شیر یخ', 'sweet', 'cup', 120, null, [['milk', 80], ['cream', 20], ['sugar', 18], ['nuts', 6]], NOFAT), // pk-foods Kpk: https://www.aramcoworld.com/en/articles/2023/flavors-shir-yakheh-gulab-rose-and-pistachio-ice-cream; grams estimate; research fat type "other" (tail/caul fat) mapped to ghee
  D('chapli_burger', 'Chapli burger (Peshawari chapli kebab burger)', 'chapli burger chapli kebab burger chapli kabab burger peshawari chapli burger چپلی برگر', 'street', 'piece', 230, ['beefMince', 90], [['bun', 70], ['onion', 15], ['tomato', 15], ['egg', 10], ['makki', 5], ['mayo', 10], ['ketchup', 10]], F('oil', 12, 18, 22)), // pk-foods Islamabad, Kpk: https://www.masala.tv/chapli-burger/; grams estimate
  D('chicken_achar', 'Chicken achar / achari chicken (Qissa Khwani)', 'chicken aachar chicken achari چکن اچار', 'curry', 'plate', 250, ['chicken', 160], [['tomato', 40], ['onion', 20], ['dahi', 20], ['spices', 5]], F('oil', 15, 25, 30)), // pk-foods Kpk: https://www.app.com.pk/domestic/peshawar-a-home-to-mouthwatering-cuisines-attract-food-lovers-on-weekend-amid-pre-spring-cold-breeze/; grams estimate
  D('aush', 'Aush (Afghan noodle soup)', 'aush aash ash soup آش aash hazara hazara aash آش', 'side', 'bowl', 400, ['beefMince', 40], [['maida', 60], ['rajma', 20], ['kabuli', 20], ['tomato', 30], ['dahi', 40], ['spices', 2]], F('oil', 8, 10, 12)), // pk-foods Balochistan, Kpk: https://en.wikipedia.org/wiki/Pashtun_cuisine; grams estimate
  D('qurut', 'Qurut (dried yogurt balls / sauce)', 'qurut قروت کُروت kashk', 'side', 'piece', 20, null, [['qurut', 16]], NOFAT), // 26 Dec 2026: two sets of laboratory samples, 213 and 316 kcal, 37 and 26 g protein per 100 g (doi 10.1002/fsn3.1753 and 10.3389/ijph.2022.1604558). Now made from the qurut row, with a little water, not from fresh dahi
  D('mishi', 'Mishi (Chitrali bean-walnut dip)', 'mishi مشی', 'side', 'katori', 120, null, [['rajma', 50], ['nuts', 15], ['tomato', 20], ['onion', 15]], F('oil', 8, 8, 10)), // pk-foods Kpk: https://artsandculture.google.com/story/VAXBE177v2lvYQ; grams estimate
  D('ghalmandi', 'Brus shapik / ghilmindi (cheese-yogurt layered chapati)', 'ghalmandi galmandi ghalmundi brus shapik brus shapik / ghilmindi buros shapik burus shapik ghilmindi ghilmidi بروس شاپک ghalmandi (wakhi chitral)', 'bread', 'plate', 200, null, [['atta', 80], ['dahi', 50], ['paneer', 20], ['onion', 10], ['spices', 2]], F('oil', 10, 15, 18)), // pk-foods Gb, Kpk: https://thehighasia.com/?p=10090; grams estimate
  D('cheera_shapik', 'Cheera shapik (bread with milk-flour sauce)', 'cheera shapik shapik', 'bread', 'plate', 250, null, [['atta', 100], ['milk', 80], ['maida', 10]], F('ghee', 15, 15, 18)), // pk-foods Kpk: https://artsandculture.google.com/story/VAXBE177v2lvYQ; grams estimate
  D('shoshp', 'Shoshp / shroshrp (unsweetened sprouted-wheat halwa)', 'shoshp shoshp / shroshrp shroshrp shoshop shosp', 'bread', 'katori', 120, null, [['atta', 50]], F('ghee', 20, 20, 24)), // pk-foods Kpk: https://en.wikipedia.org/wiki/Chitrali_cuisine; grams estimate
  D('sanabachi', 'Sanabachi (flour-and-butter oil dish)', 'sanabachi sanaabachi', 'bread', 'katori', 100, null, [['atta', 50]], F('ghee', 20, 20, 24)), // pk-foods Kpk: https://en.wikipedia.org/wiki/Chitrali_cuisine; grams estimate
  D('qalaibat', 'Qalaibat (flour cooked in lamb fat)', 'qalaibat kalaibat qalaybat', 'side', 'katori', 100, ['lamb', 10], [['atta', 50]], F('ghee', 20, 20, 24)), // pk-foods Kpk: https://en.wikipedia.org/wiki/Chitrali_cuisine; grams estimate; research fat type "other" (tail/caul fat) mapped to ghee
  D('pushur_tikki', 'Pushur tikki (Chitrali meat-filled bread)', 'pushur tikki pushoor tikki chitrali tikki', 'bread', 'piece', 250, ['beefMince', 80], [['atta', 130], ['onion', 20], ['spices', 2]], F('ghee', 8, 8, 10)), // pk-foods Kpk: https://en.wikipedia.org/wiki/Chitrali_cuisine; grams estimate
  D('phenak_tikki', 'Phenak tikki (cottage-cheese filled bread)', 'phenak tikki phhenak tikki', 'bread', 'piece', 230, null, [['atta', 130], ['paneer', 70]], F('ghee', 8, 8, 10)), // pk-foods Kpk: https://en.wikipedia.org/wiki/Chitrali_cuisine; grams estimate
  D('pandir_tikki', 'Pandir tikki (aged-cheese filled bread)', 'pandir tikki pandeer tikki', 'bread', 'piece', 220, null, [['atta', 130], ['cheese', 50]], F('ghee', 8, 8, 10)), // pk-foods Kpk: https://en.wikipedia.org/wiki/Chitrali_cuisine; grams estimate
  D('shaakh_mujhzi', 'Shaakh mujhzi (spinach-filled tikki)', 'shaakh mujhzi', 'bread', 'piece', 230, null, [['atta', 130], ['spinach', 70], ['onion', 10]], F('ghee', 8, 8, 10)), // pk-foods Kpk: https://en.wikipedia.org/wiki/Chitrali_cuisine; grams estimate
  D('chitrali_tikki', 'Tikki (Chitrali thick coal-baked bread)', 'tikki chitrali tikki bread tikki roti', 'bread', 'piece', 200, null, [['atta', 150]], NOFAT), // pk-foods Kpk: https://en.wikipedia.org/wiki/Chitrali_cuisine; grams estimate; research fat type "other" (tail/caul fat) mapped to ghee
  D('khista', 'Khesta (sour griddle bread)', 'khesta qista qista / khista khasta قستہ', 'bread', 'piece', 120, null, [['atta', 70]], F('oil', 3, 3, 4)), // pk-foods Gb, Kpk: https://en.wikipedia.org/wiki/Chitrali_cuisine; grams estimate
  D('rishiki', 'Rishiki (Chitrali thin egg-flour griddle bread)', 'rishiki rishikee reshiki', 'bread', 'plate', 150, null, [['atta', 50], ['egg', 50]], F('ghee', 8, 8, 10)), // pk-foods Kpk: https://en.wikipedia.org/wiki/Chitrali_cuisine; grams estimate
  D('rondijhzu', 'Rondijhzu (salt-roasted goat/lamb)', 'rondijhzu rondijzu rondi jizu', 'bbq', 'plate', 250, ['mutton', 230], [['spices', 1]], NOFAT), // pk-foods Kpk: https://en.wikipedia.org/wiki/Chitrali_cuisine; grams estimate; research fat type "other" (tail/caul fat) mapped to ghee
  D('taaw_kahak', 'Taaw kahak (stone-weighted griddle chicken)', 'taaw kahak tawa kahak', 'bbq', 'plate', 250, ['chicken', 240], [['spices', 1]], F('ghee', 8, 8, 10)), // pk-foods Kpk: https://en.wikipedia.org/wiki/Chitrali_cuisine; grams estimate
  D('taaw_machhi', 'Taaw machhi (griddle trout)', 'taaw machhi chitrali fish', 'bbq', 'plate', 250, ['fish', 230], [['spices', 1]], F('ghee', 8, 8, 10)), // pk-foods Kpk: https://en.wikipedia.org/wiki/Chitrali_cuisine; grams estimate
  D('kalli_soup', 'Kalli (Chitrali noodle soup)', 'kalli soup kalli', 'side', 'bowl', 400, ['beef', 70], [['atta', 60], ['tomato', 30], ['garlic', 3], ['spices', 2]], F('ghee', 8, 10, 12)), // pk-foods Kpk: https://artsandculture.google.com/story/dwWxMgrfGfYm7Q; grams estimate
  D('leganu', 'Leganu / laganu (lentil-dumpling soup)', 'leganu leganu / laganu', 'side', 'bowl', 350, null, [['besan', 50], ['onion', 20], ['tomato', 20], ['spices', 4]], F('ghee', 8, 10, 12)), // pk-foods Kpk: https://en.wikipedia.org/wiki/Chitrali_cuisine; grams estimate
  D('lajhaik', 'Lajhaik (wheat-barley meat porridge)', 'lajhaik lazhek lajhek lazheik', 'side', 'bowl', 350, ['mutton', 80], [['dalia', 60], ['onion', 15], ['barley', 20]], F('ghee', 10, 12, 14)), // pk-foods Kpk: https://en.wikipedia.org/wiki/Chitrali_cuisine; grams estimate
  D('khhamalogh', 'Khhamalogh (skull broth)', 'khhamalogh khamalogh kamalog', 'side', 'bowl', 350, ['mutton', 30], [['boneMarrow', 15]], NOFAT), // pk-foods Kpk: https://en.wikipedia.org/wiki/Chitrali_cuisine; grams estimate; research fat type "other" (tail/caul fat) mapped to ghee
  D('kawirogh', 'Kawirogh (caper and meat summer soup)', 'kawirogh kaveerough kavirogh kavir soup', 'side', 'bowl', 350, ['beef', 70], [['onion', 20], ['tomato', 20], ['garlic', 3]], F('ghee', 8, 10, 12)), // pk-foods Kpk: https://artsandculture.google.com/story/dwWxMgrfGfYm7Q; grams estimate
  D('trout_fry', 'Swat trout fry', 'swat trout fry سوات ٹراؤٹ trout fry / grilled trout ٹراؤٹ مچھلی', 'bbq', 'plate', 300, ['fish', 250], [['atta', 10], ['spices', 4]], F('oil', 15, 25, 30)), // pk-foods Gb, Kpk: https://www.app.com.pk/?p=1282639; grams estimate
  D('khaddi_kebab', 'Khaddi kebab (pit-roast goat stuffed with rice)', 'khaddi kebab کھڈی کباب', 'bbq', 'plate', 400, ['mutton', 220], [['riceCooked', 150], ['nuts', 15], ['spices', 3], ['onion', 12]], F('ghee', 0, 10, 12)), // pk-foods Balochistan: https://www.dawn.com/news/1327326; grams estimate
  D('landi_palak', 'Landi palak (cured meat with spinach)', 'landi palak landhi palak landi saag lahndi palak لاندی پالک', 'curry', 'katori', 250, ['lamb', 70], [['spinach', 150], ['onion', 25], ['garlic', 5], ['spices', 2]], F('oil', 10, 15, 18)), // pk-foods Balochistan: https://tribune.com.pk/story/2359378/entertainment; grams estimate
  D('sarai_karray', 'Sarai karray (whole-animal meat in its own fat)', 'sarai karray سرائی کڑاہی', 'curry', 'plate', 250, ['mutton', 220], [['spices', 1]], F('ghee', 0, 15, 18)), // pk-foods Balochistan: https://tribune.com.pk/story/1658297/entertainment; grams estimate
  D('tukuni_mutton', 'Tukuni (mutton roasted in its own fat, Pishin)', 'tukuni mutton tukuni tukkuni tokuni takuni ٹکونی', 'bbq', 'plate', 250, ['mutton', 230], [['spices', 2]], F('ghee', 0, 10, 12)), // pk-foods Balochistan: https://tribune.com.pk/story/2359378/entertainment; grams estimate
  D('tukuni_bread', 'Tukuni bread (crusty nomad bread)', 'tukuni bread tukuni roti ٹکونی روٹی', 'bread', 'piece', 150, null, [['atta', 130]], NOFAT), // pk-foods Balochistan: https://tribune.com.pk/story/2359378/entertainment; grams estimate
  D('kaak', 'Kaak (Balochi stone bread)', 'kaak کاک', 'bread', 'piece', 250, null, [['atta', 215]], NOFAT), // pk-foods Balochistan: https://jdss.org.pk/issues/v1/4/traditional-food-delicacies-across-the-balochistan.pdf; grams estimate
  D('afghani_naan', 'Kandahari naan (large Afghan naan)', 'afghani naan quetta afghan naan afghani naan kandahari naan افغانی نان qandhari naan kandhari nan kandahari roti قندھاری نان', 'bread', 'piece', 280, null, [['maida', 190], ['milk', 20], ['sugar', 3], ['sesame', 2]], F('oil', 5, 8, 10)), // pk-foods Balochistan, Islamabad: https://dawn.com/news/1146518; grams estimate
  D('tinni', 'Tinni (Gwadari thin batter bread)', 'tinni ٹِنی', 'side', 'piece', 60, null, [['atta', 35]], F('oil', 2, 4, 5)), // pk-foods Balochistan: https://artsandculture.google.com/story/3wUB3WssgeH_JQ; grams estimate
  D('kopta', 'Kopta (date-dough fried bread)', 'kopta kopta roti khajoor roti date roti کوپتہ', 'bread', 'piece', 90, null, [['atta', 50], ['dates', 25]], F('oil', 8, 12, 14)), // pk-foods Balochistan: https://artsandculture.google.com/story/3wUB3WssgeH_JQ; grams estimate
  D('shordhu', 'Shordhu (Balochi sweet pepper flatbread)', 'shordhu shordu shordo shordhoo شوردو', 'sweet', 'piece', 120, null, [['atta', 60], ['sugar', 20], ['spices', 1]], F('ghee', 15, 20, 24)), // pk-foods Balochistan: https://jdss.org.pk/issues/v1/4/traditional-food-delicacies-across-the-balochistan.pdf; grams estimate
  D('tasapi', 'Tasapi (ghee, sugar and black pepper)', 'tasapi تسپی', 'sweet', 'katori', 40, null, [['sugar', 20], ['spices', 1]], F('ghee', 15, 15, 18)), // pk-foods Balochistan: https://jdss.org.pk/issues/v1/4/traditional-food-delicacies-across-the-balochistan.pdf; grams estimate; dense (591 kcal/100 g at shaadi fat): ghee, nuts or frying fat with little water
  D('bakery_kulcha', 'Kashmiri kulcha (Pindi bakery kulcha for chai)', 'afghani kulcha biscuit afghani kulcha kulcha biscuit kat kulcha افغانی کلچہ kashmiri kulcha kashmiri kulcha  [ajk] kulcha muzaffarabad کشمیری کلچہ kulcha bakery', 'sweet', 'piece', 60, null, [['maida', 40], ['sugar', 3], ['milk', 5], ['sesame', 1]], F('ghee', 10, 12, 14)), // pk-foods Balochistan, Gb, Islamabad: https://www.dawn.com/news/1139122; grams estimate
  D('mastung_cake', 'Mastung cake', 'mastung cake mastang cake mastunga cake haji nazir cake مستونگ کیک', 'sweet', 'piece', 86, null, [['maida', 25], ['sugar', 20], ['egg', 12], ['nuts', 12]], F('oil', 12, 14, 17)), // pk-foods Balochistan: https://thefridaytimes.com/01-Apr-2016/let-them-eat-cakes; grams estimate; serving weight set to its ingredient total (dense, little water)
  D('walnut_cake', 'Quetta walnut cake', 'quetta walnut cake walnut cake akhrot cake اخروٹ کیک hunza walnut cake', 'sweet', 'piece', 89, null, [['maida', 25], ['sugar', 20], ['egg', 12], ['nuts', 15]], F('oil', 12, 14, 17)), // pk-foods Balochistan, Gb: https://images.dawn.com/news/1190127; grams estimate; serving weight set to its ingredient total (dense, little water)
  D('sweet_paratha', 'Quetta café sweet paratha (honey / cream / chocolate)', 'sweet paratha quetta quetta café sweet paratha honey paratha cream paratha chocolate paratha nutella paratha shehad paratha meetha paratha میٹھا پراٹھا نیوٹیلا پراٹھا', 'bread', 'piece', 150, null, [['atta', 80], ['honey', 15], ['cream', 10]], F('ghee', 12, 20, 24)), // pk-foods Balochistan, Islamabad: https://www.arabnews.pk/pakistan/quetta-tea-cafes-bring-late-night-buzz-to-pakistans-sleepy-capital-3001375; grams estimate
  D('mayg_o_bhat', 'Mayg o bhat (fish and rice)', 'ماہیگ ءُ بھت', 'rice', 'plate', 400, ['fish', 120], [['riceCooked', 220], ['onion', 20], ['tomato', 20], ['spices', 3]], F('oil', 10, 15, 18)), // pk-foods Balochistan: https://en.wikipedia.org/wiki/Balochi_cuisine; grams estimate
  D('fish_cutlet_gwadar', 'Fish cutlets (Gwadari)', 'fish cutlet gwadar fish cutlets fish cutlet machli cutlet mahi cutlet مچھلی کٹلس', 'fried', 'piece', 60, ['fish', 35], [['potato', 15], ['egg', 5], ['spices', 1]], F('oil', 6, 9, 11)), // pk-foods Balochistan: https://artsandculture.google.com/story/6gXxJCsmaRcVwQ; grams estimate
  D('fried_sardines_gwadar', 'Fried sardines', 'fried sardines gwadar fried sardines sardine fry sardines فرائی ساردین', 'fried', 'plate', 150, ['fish', 120], [['cucumber', 20], ['onion', 10], ['spices', 2]], F('oil', 12, 18, 22)), // pk-foods Balochistan: https://artsandculture.google.com/story/6gXxJCsmaRcVwQ; grams estimate
  D('makran_fish_palm_leaf', 'Kori mahi (fish roasted in pish palm leaves)', 'makran fish palm leaf kori mahi pish fish pishor mahi کوری ماہی', 'bbq', 'piece', 200, ['fish', 180], [['spices', 2]], F('oil', 0, 5, 6)), // pk-foods Balochistan: https://jdss.org.pk/issues/v1/4/traditional-food-delicacies-across-the-balochistan.pdf; grams estimate
  D('makran_fish_sajji', 'Fish sajji (Makran)', 'makran fish sajji fish sajji machli sajji mahi sajji مچھلی سجی', 'bbq', 'plate', 250, ['fish', 230], [['spices', 2]], F('oil', 0, 5, 6)), // pk-foods Balochistan: https://pakistanirecipes.pages.dev/recipes/sajji/fish-sajji-makran; grams estimate
  D('fish_head_stew', 'Fish head stew (coastal)', '', 'curry', 'bowl', 300, ['fish', 150], [['onion', 30], ['tomato', 30], ['spices', 3]], F('oil', 8, 12, 14)), // pk-foods Balochistan: https://tribune.com.pk/story/2359378/entertainment; grams estimate
  D('sheelanch', 'Sheelanch (dried cheese cooked in ghee)', 'sheelanch shilanch sheelanj shelanch شیلانچ', 'curry', 'katori', 150, null, [['spices', 1], ['cheese', 50]], F('ghee', 15, 15, 18)), // pk-foods Balochistan: https://jdss.org.pk/issues/v1/4/traditional-food-delicacies-across-the-balochistan.pdf; grams estimate; dried cheese as cheese
  D('qurut_baingan', 'Qurut baingan (eggplant with dried yogurt sauce)', 'qurut baingan kashk baingan kashke bademjan قروت بینگن kashk-e bademjan', 'curry', 'katori', 200, null, [['eggplant', 150], ['onion', 25], ['garlic', 5], ['spices', 2], ['qurut', 25]], F('oil', 15, 20, 24)), // pk-foods Balochistan: https://artsandculture.google.com/story/vQUhQLdoiR5_Mw; grams estimate
  D('tereeth', 'Tereeth (torn roti in qurut gravy)', 'tereeth تریت', 'curry', 'bowl', 300, null, [['atta', 80], ['onion', 25], ['garlic', 5], ['spices', 2], ['qurut', 25]], F('oil', 10, 15, 18)), // pk-foods Balochistan: https://artsandculture.google.com/story/vQUhQLdoiR5_Mw; grams estimate
  D('dalda_hazara', 'Dalda (crushed wheat with ghee and onions)', 'dalda hazara dalda dalida daldah دلدہ', 'side', 'bowl', 250, null, [['dalia', 70], ['onion', 20]], F('ghee', 15, 15, 18)), // pk-foods Balochistan: https://en.wikipedia.org/wiki/Hazara_cuisine; grams estimate
  D('qabardagh', 'Qabardagh / surkh kada (garlic-fried steamed ribs)', 'qabardagh qabardagh / surkh kada kabardagh qaburgha قبرداغ', 'bbq', 'plate', 250, ['lamb', 200], [['garlic', 8]], F('oil', 10, 15, 18)), // pk-foods Balochistan: https://en.wikipedia.org/wiki/Hazara_cuisine; grams estimate
  D('hazara_paicha', 'Pai\'cha (Hazara head-and-trotter soup with wheat)', 'hazara paicha pai\'cha پائچہ', 'side', 'bowl', 400, ['mutton', 120], [['dalia', 40], ['onion', 20], ['garlic', 5], ['masoor', 15]], F('oil', 8, 10, 12)), // pk-foods Balochistan: https://en.wikipedia.org/wiki/Hazara_cuisine; grams estimate
  D('halwa_samanak', 'Halwa-e-samanak (sprouted wheat Nowruz pudding)', 'halwa samanak halwa-e-samanak samanak samanu sumalak حلوہ سمنک surkh', 'sweet', 'katori', 150, null, [['atta', 40], ['dalia', 20]], F('oil', 8, 8, 10)), // pk-foods Balochistan: https://en.wikipedia.org/wiki/Hazara_cuisine; grams estimate
  D('gwadari_halwa', 'Gwadari halwa (green)', 'gwadari halwa gawadri halwa gwadri halwa gwadar halwa گوادری حلوہ', 'sweet', 'piece', 80, null, [['maida', 15], ['sugar', 35], ['nuts', 6]], F('ghee', 10, 12, 14)), // pk-foods Balochistan: https://artsandculture.google.com/story/6gUxJcsO3FXgLQ; grams estimate
  D('mosh_rice_sweet', 'Mosh (Balochi ground-rice sweet)', 'mosh rice sweet mosh موش', 'sweet', 'katori', 120, null, [['rice', 35], ['sugar', 30]], F('oil', 12, 12, 14)), // pk-foods Balochistan: https://jdss.org.pk/issues/v1/4/traditional-food-delicacies-across-the-balochistan.pdf; grams estimate
  D('gazaki', 'Gazaki (carrots boiled with dates)', 'gazaki gazzaki gazki گزکی', 'sweet', 'katori', 150, null, [['carrot', 120], ['dates', 30]], NOFAT), // pk-foods Balochistan: https://jdss.org.pk/issues/v1/4/traditional-food-delicacies-across-the-balochistan.pdf; grams estimate
  D('sheerag', 'Sheerag (date syrup)', 'sheerag shirag sheerg شیرگ', 'side', 'cup', 20, null, [['dateSyrup', 20]], NOFAT), // pk-foods Balochistan: https://jdss.org.pk/issues/v1/4/traditional-food-delicacies-across-the-balochistan.pdf; grams estimate
  D('shir_rogho', 'Shir rogho (butter milk tea)', 'shir rogho sheer rogho sheer roghan chai شیر روغو', 'drink', 'cup', 200, null, [['milk', 150]], F('butter', 8, 8, 10)), // pk-foods Balochistan: https://en.wikipedia.org/wiki/Hazara_cuisine; grams estimate
  D('sulemani_chai', 'Sulemani chai (black tea, no milk)', 'sulemani chai سلیمانی چائے', 'drink', 'cup', 150, null, [['sugar', 8]], NOFAT), // pk-foods Balochistan: https://jdss.org.pk/issues/v1/4/traditional-food-delicacies-across-the-balochistan.pdf; grams estimate
  D('quetta_clay_pot_chai', 'Matka / clay-pot chai (Quetta café)', 'quetta clay pot chai matka / clay-pot chai matka chai kulhar chai kulhad chai مٹکا چائے hussainabad matka chai matka chai karachi', 'drink', 'cup', 150, null, [['milk', 90], ['sugar', 10]], NOFAT), // pk-foods Balochistan: https://www.arabnews.pk/pakistan/quetta-tea-cafes-bring-late-night-buzz-to-pakistans-sleepy-capital-3001375; grams estimate
  D('chapshuro', 'Chapshuro (meat-stuffed flatbread)', 'chapshuro chapshoro chapshooro chapsuro chapshuro hunza چپ شورو', 'bread', 'piece', 190, ['beefMince', 50], [['atta', 75], ['onion', 30], ['tomato', 15], ['spices', 3]], F('oil', 8, 15, 18)), // pk-foods Gb: https://archive.aramcoworld.com/issue/200603/hunza/recipes.htm; grams estimate
  D('phitti', 'Phitti (Hunza wholewheat bread)', 'phitti hunza bread ptok پھٹی', 'bread', 'piece', 150, null, [['atta', 110]], F('butter', 10, 10, 12)), // pk-foods Gb: https://en.wikipedia.org/wiki/Phitti; grams estimate
  D('diram_phitti', 'Diram phitti (sprouted-wheat sweet bread)', 'diram phitti دیرم پھٹی', 'bread', 'piece', 120, null, [['atta', 90]], F('butter', 10, 12, 14)), // pk-foods Gb: https://thehighasia.com/?p=10090; grams estimate
  D('giyaling', 'Giyaling / gral (Hunza-Gojal griddle bread)', 'giyaling giyaling / gral gyaling giyalin maltashtze giyaling گیالنگ', 'bread', 'piece', 110, null, [['atta', 50], ['egg', 12]], F('butter', 10, 15, 18)), // pk-foods Gb: https://archive.aramcoworld.com/issue/200603/hunza/recipes.htm; grams estimate
  D('burutz_berikutz', 'Burutz berikutz (herbed fresh cheese in chapati)', 'burutz berikutz burus berikus burutz berikuts برتز بریکتز', 'bread', 'plate', 200, null, [['atta', 60], ['paneer', 62], ['dahi', 25], ['onion', 8], ['mixedVeg', 37]], F('oil', 8, 10, 12)), // pk-foods Gb: https://archive.aramcoworld.com/issue/200603/hunza/recipes.htm; grams estimate; leaves/herbs/buds as mixed vegetables
  D('hoilo_garma', 'Hoilo garma (greens with dough and walnuts)', 'hoilo garma hoilo gharma garma ہوئی لو گرما', 'curry', 'bowl', 300, null, [['atta', 60], ['spinach', 150], ['potato', 40], ['onion', 20], ['garlic', 3], ['nuts', 10]], F('oil', 10, 15, 18)), // pk-foods Gb: https://artsandculture.google.com/story/kAVRIgnAI7drzw; grams estimate
  D('molida', 'Molida (shredded chapati in qurut / lassi with apricot oil)', 'molida mulida moleeda molidah mollida مولیدہ', 'bread', 'bowl', 300, null, [['atta', 80], ['dahi', 150]], F('oil', 15, 15, 18)), // pk-foods Gb: https://artsandculture.google.com/story/kAVRIgnAI7drzw; grams estimate
  D('batering_dawdo', 'Batering dawdo / qaq moch (apricot noodle soup)', 'batering dawdo batering dawdo / qaq moch kamoch apricot soup بٹرنگ داؤدو', 'side', 'bowl', 300, null, [['atta', 40], ['apricotDried', 60]], F('oil', 0, 3, 4)), // pk-foods Gb: https://artsandculture.google.com/story/kAVRIgnAI7drzw; grams estimate
  D('dawdo', 'Dawdo (meat noodle soup)', 'dawdo داؤدو', 'side', 'bowl', 350, ['mutton', 57], [['onion', 43], ['atta', 23], ['spices', 2]], F('oil', 8, 10, 12)), // pk-foods Gb: https://archive.aramcoworld.com/issue/200603/hunza/recipes.htm; grams estimate
  D('qurut_dawdo', 'Qurut dawdo / quruth moch (dried-cheese noodle soup)', 'qurut dawdo qurut dawdo / quruth moch kurutz soup قروت داؤدو', 'side', 'bowl', 300, ['mutton', 30], [['atta', 40], ['onion', 15], ['qurut', 25]], F('oil', 6, 8, 10)), // pk-foods Gb: https://thehighasia.com/?p=10191; grams estimate
  D('girgir_aloo', 'Girgir aloo (brown lentil and potato curry)', 'girgir aloo gir gir aloo girgir alu gergir aloo گرگر آلو', 'curry', 'plate', 350, null, [['masoor', 85], ['potato', 170], ['onion', 57], ['tomato', 57], ['spices', 4]], F('oil', 9, 15, 18)), // pk-foods Gb: https://archive.aramcoworld.com/issue/200603/hunza/recipes.htm; grams estimate
  D('hosarye_hoi', 'Hosarye hoi (pumpkin curry)', 'hosarye hoi ہوسریے ہوئی', 'curry', 'bowl', 300, null, [['onion', 45], ['tomato', 57], ['spices', 3], ['pumpkin', 285]], F('oil', 9, 12, 14)), // pk-foods Gb: https://archive.aramcoworld.com/issue/200603/hunza/recipes.htm; grams estimate
  D('baloganze_pitchu', 'Baloganze pitchu (Hunza tomato-onion relish)', 'baloganze pitchu بالوگانزے پچو', 'side', 'katori', 150, null, [['tomato', 90], ['onion', 50], ['garlic', 4], ['spices', 1]], F('oil', 6, 6, 7)), // pk-foods Gb: https://archive.aramcoworld.com/issue/200603/hunza/recipes.htm; grams estimate
  D('burum_hanik', 'Burum hanik (white chapati with butter)', 'burum hanik burum haniq buroom hanik برم ہانک', 'bread', 'piece', 95, null, [['atta', 62]], F('butter', 5, 6, 7)), // pk-foods Gb: https://archive.aramcoworld.com/issue/200603/hunza/recipes.htm; grams estimate
  D('hunza_shuro', 'Shuro (Hunza milk-egg bread)', 'hunza shuro shuro شورو', 'bread', 'piece', 120, null, [['atta', 62], ['egg', 25], ['milk', 25]], F('butter', 9, 9, 11)), // pk-foods Gb: https://archive.aramcoworld.com/issue/200603/hunza/recipes.htm; grams estimate
  D('sultan_qoq', 'Sultan qoq (apricot-kernel, walnut and mulberry sweet)', 'sultan qoq سلطان قوق', 'sweet', 'piece', 40, null, [['nuts', 27], ['dates', 13]], NOFAT), // pk-foods Gb: https://archive.aramcoworld.com/issue/200603/hunza/recipes.htm; grams estimate; raisins/plums/mulberries as dates
  D('chamus', 'Chamus (dried-apricot drink)', 'chamus chhamus chamoos apricot juice hunza چموس', 'drink', 'glass', 250, null, [['apricotDried', 50]], NOFAT), // pk-foods Gb: https://archive.aramcoworld.com/issue/200603/hunza/recipes.htm; grams estimate
  D('balingi_chai', 'Balingi chai (walnut tea)', 'balingi chai balingi tea walnut tea hunza بالنگی چائے', 'drink', 'cup', 250, null, [['nuts', 16], ['milk', 50]], NOFAT), // pk-foods Gb: https://archive.aramcoworld.com/issue/200603/hunza/recipes.htm; grams estimate
  D('gb_butter_tea', 'Namkeen chai / butter tea (GB salt tea)', 'namkeen chai / butter tea namkeen chai butter tea balti tea نمکین چائے', 'drink', 'cup', 250, null, [['milk', 80]], F('butter', 8, 10, 12)), // pk-foods Gb: https://migrationology.com/baltistan-food; grams estimate
  D('arzoq', 'Arzoq / chilpek (fried Hunza breakfast bread)', 'arzoq arzoq / chilpek arzooq arzok urzuk chilpek chilpik chelpik azoq hunza doughnut ارزوق', 'bread', 'piece', 100, null, [['atta', 70], ['sugar', 5]], F('oil', 15, 18, 22)), // pk-foods Gb: https://artsandculture.google.com/story/kAVRIgnAI7drzw; grams estimate
  D('chilpindook', 'Chilpindook (torn bread with butter, apricot oil and walnut)', 'chilpindook chilpindok chilpendook چلپنڈوک', 'bread', 'plate', 200, null, [['atta', 110], ['nuts', 20]], F('butter', 15, 20, 24)), // pk-foods Gb: https://www.bolnews.com/?p=1169930; grams estimate
  D('sherk', 'Sherk / shirik (Eid apricot-milk bread)', 'sherk sherk / shirik sherks shirik sherikh shireek shirk bread شیرک', 'bread', 'piece', 100, null, [['atta', 60], ['egg', 10], ['dahi', 10], ['milk', 15], ['apricotDried', 10]], F('butter', 8, 8, 10)), // pk-foods Gb: https://tribune.com.pk/story/771938/a-bite-of-sherk-completes-eid-in-gilgit-baltistan; grams estimate
  D('shopen', 'Shopen (stuffed sheep stomach / meat, winter)', 'shopen shopan shoopan shopen nasalo شوپن', 'side', 'plate', 200, ['mutton', 120], [['atta', 30], ['onion', 20], ['spices', 3]], F('oil', 10, 12, 14)), // pk-foods Gb: https://blogpakistan.pk/top-10-local-dishes-of-gilgit-baltistan-exquisite-meaty-pies-desserts-teas; grams estimate
  D('kisir', 'Kisir / gyal (Balti buckwheat griddle bread)', 'kisir kisir / gyal gyal giyal zabkhoor khnemyu کسیر', 'side', 'plate', 150, null, [['egg', 25], ['buckwheat', 60]], F('oil', 10, 12, 14)), // pk-foods Gb: https://migrationology.com/baltistan-food; grams estimate
  D('prapu', 'Prapu (Balti noodles in walnut paste)', 'prapu prapoo prapo prabu prabhu plapoo پراپو', 'bread', 'plate', 300, null, [['atta', 90], ['nuts', 30], ['potato', 40]], F('oil', 12, 15, 18)), // pk-foods Gb: https://migrationology.com/baltistan-food; grams estimate
  D('muskut', 'Muskut (walnut-mint paste served with prapu)', 'muskut maskut muskot مسکٹ', 'side', 'katori', 60, null, [['nuts', 40]], F('oil', 8, 8, 10)), // pk-foods Gb: https://skardu.pk/traditional-foods-of-baltistan-skardu-shigar-khaplu/; grams estimate; dense (533 kcal/100 g at shaadi fat): ghee, nuts or frying fat with little water
  D('marzan', 'Marzan / zan (Balti dough porridge with apricot oil or ghee)', 'marzan marzaan brozan مرزان', 'side', 'plate', 300, null, [['buckwheat', 100]], F('ghee', 20, 25, 30)), // pk-foods Gb: https://gilgitbaltistanexplorers.blogspot.com/2022/05/Traditional-Food-list-Of-Baltistan-Village-Food-of-Baltistan.html; grams estimate
  D('rdung_balay', 'Rdung balay / harissa balay (barley-meat soup, iftar)', 'rdung balay rdung balay / harissa balay رڈونگ بلے', 'side', 'bowl', 350, ['mutton', 50], [['dalia', 60], ['potato', 50], ['peas', 30], ['onion', 15]], F('oil', 8, 10, 12)), // pk-foods Gb: https://www.arabnews.pk/pakistan/in-pakistans-north-celebrating-eid-al-fitr-with-a-centuries-old-stew-2075911; grams estimate
  D('tras_balay', 'Tras balay / traspi balay (Balti noodle soup with goat)', 'tras balay tras balay / traspi balay balti noodles ترس بلے', 'side', 'bowl', 350, ['mutton', 50], [['atta', 70], ['onion', 15]], F('oil', 8, 10, 12)), // pk-foods Gb: https://skardu.pk/traditional-foods-of-baltistan-skardu-shigar-khaplu/; grams estimate
  D('tras_pa', 'Tras pa (Balti handmade noodles with curry)', 'traspa ترس پا', 'side', 'plate', 300, ['chicken', 70], [['atta', 90], ['onion', 20], ['tomato', 20]], F('oil', 10, 15, 18)), // pk-foods Gb: https://skardu.pk/traditional-foods-of-baltistan-skardu-shigar-khaplu/; grams estimate
  D('cha_balay', 'Cha balay (Balti millet soup)', 'cha balay chabalay bajra soup balti چا بلے', 'side', 'bowl', 300, null, [['bajra', 50]], F('oil', 5, 5, 6)), // pk-foods Gb: https://gilgitbaltistanexplorers.blogspot.com/2022/05/Traditional-Food-list-Of-Baltistan-Village-Food-of-Baltistan.html; grams estimate
  D('beingaz', 'Beingaz (Balti wedding flour dish with goat butter)', 'beingaz beinguz bengaz بینگز', 'bread', 'plate', 200, null, [['atta', 90], ['onion', 20], ['spices', 2]], F('butter', 15, 15, 18)), // pk-foods Gb: https://gilgitbaltistanexplorers.blogspot.com/2022/05/Traditional-Food-list-Of-Baltistan-Village-Food-of-Baltistan.html; grams estimate
  D('khurba', 'Khurba (thick Balti bread, sehri)', 'khurba khurbah kurba balti bread skardu bread خربہ', 'bread', 'piece', 200, null, [['atta', 150]], F('butter', 15, 15, 18)), // pk-foods Gb: https://www.arabnews.com/node/2287436; grams estimate
  D('apricot_cake', 'Apricot cake (Passu / Khaplu)', 'apricot cake khubani cake خوبانی کیک batering cake', 'sweet', 'piece', 100, null, [['maida', 30], ['sugar', 20], ['egg', 15], ['apricotDried', 15]], F('butter', 12, 15, 18)), // pk-foods Gb: https://skardu.pk/traditional-foods-of-baltistan-skardu-shigar-khaplu/; grams estimate
  D('walnut_chapati', 'Walnut chapati / walnut bread', 'walnut chapati walnut chapati / walnut bread akhrot roti walnut bread اخروٹ روٹی', 'bread', 'piece', 120, null, [['atta', 70], ['nuts', 25]], F('oil', 8, 10, 12)), // pk-foods Gb: https://blogpakistan.pk/7-most-popular-restaurants-in-hunza-local-cuisines-pizzas-desi-more; grams estimate
  D('yak_burger', 'Yak burger (Passu)', 'yak burger یاک برگر', 'street', 'piece', 250, ['beef', 120], [['bun', 70], ['cheese', 20], ['mayo', 15], ['onion', 15], ['tomato', 15]], F('oil', 8, 12, 14)), // pk-foods Gb: https://blogpakistan.pk/7-most-popular-restaurants-in-hunza-local-cuisines-pizzas-desi-more; grams estimate; camel/yak meat as lean beef (no FDC entry)
  D('yak_karahi', 'Yak karahi / yak meat curry', 'yak karahi yak karahi / yak meat curry یاک کڑاہی', 'curry', 'plate', 300, ['beef', 180], [['tomato', 80], ['onion', 20], ['spices', 4]], F('oil', 20, 30, 36)), // pk-foods Gb: https://blogpakistan.pk/7-most-popular-restaurants-in-hunza-local-cuisines-pizzas-desi-more; grams estimate; camel/yak meat as lean beef (no FDC entry)
  D('rista', 'Rista (Kashmiri red meatball curry)', 'rista rista  [ajk] rishta رستہ', 'curry', 'bowl', 250, ['mutton', 120], [['onion', 10], ['spices', 5]], F('ghee', 15, 25, 30)), // pk-foods Gb: https://en.wikipedia.org/wiki/Kashmiri_cuisine; grams estimate
  D('kashmiri_dum_aloo', 'Kashmiri dum aloo', 'kashmiri dum aloo kashmiri dum aloo [ajk] dum aloo dum alu دم آلو', 'curry', 'bowl', 250, null, [['potato', 180], ['dahi', 40], ['spices', 4]], F('oil', 15, 25, 30)), // pk-foods Gb: https://kashmirenglish.pk/?p=2618; grams estimate
  D('kofta_curry', 'Kofta curry (koftay ka salan)', 'kofta curry kofta salan beef kofta curry', 'curry', 'katori', 250, ['beefMince', 120], [['onion', 40], ['tomato', 50], ['dahi', 20], ['besan', 6], ['garlic', 5], ['spices', 4]], F('oil', 15, 25, 30)), // pk-foods Islamabad: https://cookpad.com/eng/recipes/13016202; grams estimate
  D('kofta_chanay', 'Kofta chanay (meatballs with chickpeas)', 'kofta chanay kofta chana kofta cholay کوفتہ چنے', 'curry', 'katori', 280, ['beefMince', 80], [['kabuli', 45], ['onion', 35], ['tomato', 45], ['besan', 4], ['spices', 4]], F('oil', 14, 24, 29)), // pk-foods Islamabad: https://tribune.com.pk/story/2354094/entertainment; grams estimate
  D('tinday', 'Tinday (apple gourd sabzi)', 'tinda malai tinday ٹنڈے', 'curry', 'katori', 200, null, [['tinda', 170], ['onion', 30], ['tomato', 40], ['garlic', 4], ['spices', 3]], F('oil', 10, 18, 22)), // pk-foods Islamabad: https://cookpad.com/eng/recipes/15160079; grams estimate
  D('lauki_chana_daal', 'Lauki chana daal (bottle gourd with split chickpeas)', 'lauki chana daal lauki chana dal ghiya chana daal lokhi daal ghiya daal', 'curry', 'katori', 250, null, [['lauki', 120], ['chanaDal', 40], ['onion', 25], ['tomato', 30], ['garlic', 4], ['spices', 3]], F('oil', 8, 15, 18)), // pk-foods Islamabad: https://kfoods.com/articles/lauki-chana-dal-recipe_a1077; grams estimate
  D('aloo_anday', 'Aloo anday (egg and potato curry)', 'aloo anday anday aloo aloo anda egg aloo curry آلو انڈے', 'curry', 'katori', 260, null, [['egg', 100], ['potato', 110], ['onion', 30], ['tomato', 50], ['spices', 4]], F('oil', 12, 20, 24)), // pk-foods Islamabad: https://cookpad.com/pk/recipes/15348828-anday-aloo-koftay; grams estimate
  D('makhan_chanay', 'Makhan chanay (buttery Pindi chickpeas)', 'makhan chanay makhan channay makhni chana makhni chanay makkhan chanay butter chanay makhni cholay مکھن چنے', 'curry', 'katori', 250, null, [['kabuli', 70], ['tomato', 40], ['onion', 20], ['cream', 15], ['spices', 4]], F('butter', 12, 22, 26)), // pk-foods Islamabad: https://www.dawn.com/news/1120586/rawalpindi-treats-a-street-of-many-flavours; grams estimate
  D('aloo_naan', 'Aloo naan (potato-stuffed naan)', 'aloo naan alu naan aloo nan potato naan آلو نان', 'bread', 'piece', 190, null, [['maida', 110], ['potato', 70], ['onion', 10], ['spices', 3]], F('butter', 6, 12, 14)), // pk-foods Islamabad: https://www.dawn.com/news/1374457; grams estimate
  D('chicken_naan', 'Chicken naan (chicken-stuffed roghni naan)', 'chicken naan chicken roghni naan chicken nan چکن نان banni chicken roghni naan', 'bread', 'piece', 200, ['chicken', 55], [['maida', 110], ['egg', 5], ['sesame', 2], ['spices', 3]], F('butter', 8, 14, 17)), // pk-foods Islamabad: https://www.dawn.com/news/1120586/rawalpindi-treats-a-street-of-many-flavours; grams estimate
  D('mooli_paratha', 'Mooli paratha (radish paratha)', 'mooli paratha', 'bread', 'piece', 150, null, [['atta', 68], ['radish', 80], ['spices', 2]], F('ghee', 6, 14, 18)), // 26 Dec 2026: CoFID (UK) 11-912, 5 samples: 171 kcal, 5.9 g protein per 100 g. More radish, less flour and ghee (was 80 / 60 / 10 g). Still 18% over: a home one is drier
  D('pizza_paratha', 'Pizza paratha', 'pizza paratha pizza parantha پیزا پراٹھا', 'street', 'piece', 200, ['chicken', 40], [['atta', 80], ['mozzarella', 30], ['capsicum', 15], ['onion', 10], ['ketchup', 10]], F('oil', 10, 15, 18)), // pk-foods Islamabad: https://masala.tv/pizza-paratha-by-shireen-anwar/; grams estimate
  D('zinger_paratha_roll', 'Zinger paratha roll', 'zinger paratha roll zinger paratha zinger roll zinger roll paratha zingeratha zinger paratha wrap زنگر پراٹھا رول chicken crispy roll crispy roll zinger roll karachi چکن کرسپی رول', 'street', 'piece', 280, ['chickenBreast', 100], [['maida', 95], ['mayo', 15], ['ketchup', 10], ['onion', 10], ['cabbage', 15], ['spices', 3]], F('oil', 22, 30, 36)), // pk-foods Islamabad: https://cookpad.com/eng/recipes/14768945; grams estimate
  D('behari_roll', 'Behari kebab roll', 'behari roll behari kebab roll bihari roll behari kabab roll bihari kebab roll behari boti roll behari paratha roll bihari roll paratha بہاری رول bihari boti roll bihari garlic mayo roll beef bihari paratha roll', 'street', 'piece', 260, ['beef', 90], [['maida', 80], ['dahi', 20], ['onion', 15], ['mayo', 10], ['spices', 4]], F('oil', 18, 25, 30)), // pk-foods Islamabad: https://masala.tv/behari-kabab-paratha-roll/; grams estimate
  D('zinger_shawarma', 'Zinger shawarma (crispy chicken in pita)', 'zinger shawarma zinger shawarma roll zinger shwarma crispy shawarma زنگر شوارما', 'street', 'piece', 250, ['chickenBreast', 90], [['pita', 70], ['maida', 15], ['mayo', 15], ['cabbage', 20], ['cucumber', 10], ['ketchup', 5]], F('oil', 15, 20, 24)), // pk-foods Islamabad: https://cookpad.com/uk/search/zinger%20strips; grams estimate
  D('shawarma_platter', 'Shawarma platter (rice, chicken, garlic sauce)', 'shawarma platter shawarma rice platter platter shawarma arabic platter شوارما پلیٹر', 'rice', 'plate', 450, ['chicken', 120], [['riceCooked', 200], ['pita', 40], ['mayo', 25], ['cucumber', 20], ['cabbage', 20], ['garlic', 3]], F('oil', 12, 18, 22)), // pk-foods Islamabad: https://foodfusion.com/recipe/shawarma-rice-platter/; grams estimate
  D('pizza_fries', 'Pizza fries', 'pizza fries pizza fry loaded pizza fries cheese pizza fries پیزا فرائز', 'street', 'plate', 290, ['chicken', 50], [['potato', 150], ['mozzarella', 30], ['cheese', 15], ['capsicum', 10], ['onion', 10], ['ketchup', 15]], F('oil', 15, 20, 24)), // pk-foods Islamabad: https://www.masala.tv/pizza-fries/; grams estimate
  D('garlic_mayo_fries', 'Garlic mayo fries', 'garlic fries گارلک مایو فرائز', 'street', 'plate', 190, null, [['potato', 150], ['mayo', 30], ['garlic', 3]], F('oil', 15, 20, 24)), // pk-foods Islamabad: https://masala.tv/garlic-mayo-fries-by-shireen-anwar-at-masala-mornings/; grams estimate
  D('bread_pakora', 'Bread pakora', 'bread pakora bread pakoray bread pakoda chicken bread pakora بریڈ پکوڑا', 'fried', 'plate', 160, null, [['bread', 60], ['potato', 50], ['besan', 30], ['spices', 2]], F('oil', 15, 20, 24)), // pk-foods Islamabad: https://www.foodfusion.com/recipe/viral-bread-pakora/; grams estimate
  D('chicken_spring_roll', 'Chicken spring roll (desi, with macaroni)', 'chicken spring roll spring roll spring rolls chicken roll vegetable roll macaroni roll چکن اسپرنگ رول', 'snack', 'piece', 100, ['chicken', 40], [['maida', 30], ['cabbage', 30], ['carrot', 10], ['pasta', 10], ['soySauce', 3]], F('oil', 12, 16, 19)), // pk-foods Islamabad: https://cookpad.com/pk/recipes/14861875-chicken-macaroni-spring-rolls; grams estimate
  D('russian_salad', 'Russian salad (Pakistani, with macaroni and fruit)', 'russian salad rashin salad russian salat macaroni russian salad رشین سلاد', 'side', 'katori', 180, null, [['pasta', 25], ['apple', 40], ['potato', 30], ['peas', 15], ['carrot', 15], ['mayo', 30], ['cream', 15], ['sugar', 5]], NOFAT), // pk-foods Islamabad: https://cookpad.com/eng/recipes/13455807; grams estimate
  D('desi_macaroni', 'Desi macaroni (spicy ketchup macaroni)', 'desi macaroni macaroni chicken macaroni masala macaroni spicy macaroni دیسی میکرونی', 'side', 'plate', 250, ['chicken', 40], [['pasta', 80], ['capsicum', 20], ['carrot', 15], ['cabbage', 20], ['ketchup', 20], ['soySauce', 5]], F('oil', 10, 15, 18)), // pk-foods Islamabad: https://www.masala.tv/desi-masala-pasta-recipe/; grams estimate
  D('instant_noodles_egg', 'Instant noodles with egg (Knorr / Maggi noodles)', 'instant noodles egg noodles knorr noodles knor noodles maggi maggi noodles instant noodles anda noodles egg noodles نوڈلز', 'side', 'bowl', 230, null, [['pasta', 56], ['oil', 11], ['egg', 50], ['mixedVeg', 20]], F('oil', 2, 4, 5)), // pk-foods Islamabad: https://cookpad.com/eng/recipes/14578685; grams estimate; 66 g block as 56 g dry pasta + 11 g of its own frying fat (Maggi/Knorr labels ~17% fat)
  D('bread_omelette', 'Bread omelette (anda bread, street breakfast)', 'bread omelette bread omelet anda toast انڈا ڈبل روٹی', 'egg', 'plate', 190, null, [['bread', 60], ['egg', 100], ['onion', 15], ['tomato', 10], ['spices', 1]], F('oil', 8, 12, 14)), // pk-foods Islamabad: https://cookpad.com/eng/recipes/15589814; grams estimate
  D('egg_soup', 'Anda soup (street egg soup)', 'egg soup anda soup street soup rehri soup انڈے والا سوپ', 'side', 'bowl', 300, ['chicken', 20], [['egg', 50], ['makki', 10], ['soySauce', 5], ['crisps', 5]], F('oil', 0, 2, 2)), // pk-foods Islamabad: https://www.app.com.pk/?p=1133551; grams estimate; cornflour/starch as maize flour
  D('steam_roast', 'Chicken steam roast (shaadi style)', 'steam roast chicken steam roast steam chicken shadi roast chicken roast murgh roast steamed roast اسٹیم روسٹ', 'bbq', 'piece', 250, ['chicken', 230], [['dahi', 30], ['ketchup', 10], ['spices', 5]], F('oil', 15, 25, 30)), // pk-foods Islamabad: https://cookpad.com/us/recipes/16778425-chicken-steam-roast; grams estimate
  D('rabri_doodh', 'Rabri doodh', 'rabri doodh rabdi doodh rabri milk ربڑی دودھ', 'drink', 'glass', 300, null, [['milk', 240], ['khoya', 20], ['sugar', 25], ['nuts', 8]], NOFAT), // pk-foods Islamabad: https://images.dawn.com/news/1178017; grams estimate
  D('doodh_rooh_afza', 'Doodh Rooh Afza (doodh ka sharbat)', 'doodh rooh afza rooh afza doodh rooh afza milk دودھ روح افزا doodh sharbat', 'drink', 'glass', 250, null, [['milk', 200], ['syrup', 25], ['sugar', 5]], NOFAT), // pk-foods Islamabad: https://kfoods.com/recipes/doodh-rooh-afza-sharbat_urid16116; grams estimate
  D('badam_doodh', 'Badam doodh (almond milk, desi)', 'badam doodh badam milk badaam doodh almond milk desi badam shake بادام والا دودھ', 'drink', 'glass', 280, null, [['milk', 250], ['nuts', 15], ['sugar', 20]], NOFAT), // pk-foods Islamabad: https://www.dawn.com/news/1140660; grams estimate
  D('imarti', 'Imarti', 'imarti amriti imrati imartee امرتی', 'sweet', 'piece', 52, null, [['mash', 15], ['sugar', 25]], F('ghee', 8, 10, 12)), // pk-foods Islamabad: https://cookpad.com/eng/recipes/16474552; grams estimate; serving weight set to its ingredient total (dense, little water)
  D('anday_ka_halwa', 'Anday ka halwa (egg halwa)', 'egg halwa anda halwa', 'sweet', 'katori', 120, null, [['egg', 50], ['khoya', 25], ['sugar', 25], ['nuts', 5]], F('ghee', 15, 20, 24)), // pk-foods Islamabad: https://foodfusion.com/recipe/anday-ka-halwa/; grams estimate
  D('muzaffar', 'Muzaffar (sweet vermicelli with ghee and khoya)', 'muzaffar muzafar seviyan muzaffar meethi seviyan مظفر', 'sweet', 'katori', 120, null, [['vermicelli', 40], ['sugar', 25], ['khoya', 15], ['nuts', 8]], F('ghee', 12, 15, 18)), // pk-foods Islamabad: https://tribune.com.pk/article/77439/chilly-rainy-winter-this-besan-roti-and-muzaffar-will-surely-warm-you-up; grams estimate
  D('gajak', 'Gajak / til chikki', 'gajak gajak / til chikki gachak moongphali patti gur patti گجک', 'sweet', 'piece', 40, null, [['sesame', 15], ['peanuts', 5], ['gur', 18]], F('ghee', 2, 2, 2)), // pk-foods Islamabad: https://cookpad.com/eng/recipes/24406121; grams estimate; 26 Dec 2026: some peanuts, because this line also answers to "moongphali patti" and carried no peanut or nut warning
  // City street food, second pass (pk-foods PK-STREET, 2026-12-10): grams are estimates scaled from the cited recipe; conf: 'low' = thin source.
  D('papri_chaat', 'Papri chaat', 'papri chaat papdi chaat papri chat papri chana chaat mix papri chaat پاپڑی چاٹ', 'street', 'plate', 220, null, [['maida', 30], ['kabuli', 60], ['potato', 50], ['dahi', 60], ['onion', 10], ['spices', 3], ['sugar', 5], ['tamarind', 8]], F('oil', 8, 12, 14)), // pk-foods street: https://masala.tv/papri-chaat/; grams estimate
  D('dahi_puri', 'Dahi puri', 'dahi puri dahi poori dahi batata puri دہی پوری', 'street', 'plate', 180, null, [['suji', 20], ['maida', 10], ['potato', 40], ['dahi', 70], ['spices', 3], ['sugar', 6], ['tamarind', 8], ['besan', 8]], F('oil', 6, 9, 11), { conf: 'low' }), // pk-foods street: https://www.wikipedia.org/wiki/Dahipuri; grams estimate; low confidence (PK-STREET.md)
  D('bhel_puri', 'Bhel puri', 'bhel puri bhel poori bhelpuri bhail puri بھیل پوری', 'street', 'plate', 150, null, [['rice', 35], ['potato', 30], ['onion', 20], ['tomato', 20], ['peanuts', 10], ['spices', 3], ['tamarind', 8], ['besan', 8]], F('oil', 4, 6, 7)), // pk-foods street: https://www.dawn.com/news/1238105; grams estimate
  D('dahi_phulki', 'Dahi phulki (Burns Road style)', 'dahi phulki dahi phulkiyan dahi phulkian phulki chaat دہی پھلکی', 'street', 'plate', 220, null, [['besan', 35], ['dahi', 150], ['spices', 3], ['sugar', 5], ['tamarind', 6]], F('oil', 10, 14, 17)), // pk-foods street: https://hamariweb.com/recipes/dahi_phulki_rid2041.aspx; grams estimate
  D('daal_kachori_aloo_tarkari', 'Daal kachori with aloo tarkari', 'daal kachori aloo tarkari kachori tarkari kachori aloo lal jalebi kachori دال کچوری آلو ترکاری', 'street', 'plate', 260, null, [['maida', 70], ['moong', 15], ['potato', 120], ['tomato', 20], ['spices', 4]], F('oil', 14, 20, 24)), // pk-foods street: https://propakistani.pk/lens/food-tales-from-revamped-burns-road-10-things-you-cannot-miss-photos-videos/; grams estimate
  D('fruit_cream_chaat', 'Fruit cream chaat', 'fruit cream chaat cream chaat cream fruit chaat fruit cream فروٹ کریم چاٹ', 'sweet', 'bowl', 250, null, [['apple', 50], ['banana', 50], ['mango', 40], ['guava', 30], ['cream', 50], ['sugar', 15], ['condensedMilk', 15]], NOFAT), // pk-foods street: https://theculturetrip.com/asia/pakistan/articles/karachis-best-street-foods-and-where-to-find-them; grams estimate
  D('makai_chanay', 'Makai chanay (corn and chickpea cart)', 'makai chanay makki chanay chanay makai corn chana masala corn chana مکئی چنے', 'snack', 'cup', 150, null, [['kabuli', 70], ['spices', 3], ['onion', 10], ['tomato', 10]], F('butter', 0, 3, 4)), // pk-foods street: https://migrationology.com/best-street-food-lahore/; grams estimate
  D('khattay_aloo', 'Khattay aloo (Bohri)', 'khattay aloo khatte aloo khattay alu khatay aloo bohri aloo chaat کھٹے آلو', 'street', 'plate', 180, null, [['potato', 150], ['spices', 4], ['onion', 10], ['tamarind', 6]], F('oil', 3, 5, 6)), // pk-foods street: https://thekarachiwalla.com/2019/05/29/city-food-ramazan-food-stalls-frere-road/; grams estimate
  D('fish_katakat', 'Fish katakat', 'fish katakat fish kata kat machli katakat fish takatak فش کٹاکٹ', 'bbq', 'plate', 300, ['fish', 220], [['onion', 30], ['tomato', 30], ['spices', 6]], F('oil', 15, 25, 30)), // pk-foods street: https://migrationology.com/karachi-fish-katakat/; grams estimate
  D('daal_bun_kebab', 'Daal bun kebab', 'daal bun kabab dal bun kebab daal wala bun kebab دال بن کباب', 'street', 'piece', 200, null, [['bun', 60], ['chanaDal', 50], ['egg', 25], ['onion', 10], ['spices', 3]], F('oil', 10, 15, 18)), // pk-foods street: https://propakistani.pk/lens/food-tales-from-revamped-burns-road-10-things-you-cannot-miss-photos-videos/; grams estimate
  D('chicken_bun_kebab', 'Chicken bun kebab', 'chicken bun kabab chicken bun kebab chicken wala bun kabab چکن بن کباب', 'street', 'piece', 200, ['chickenMince', 50], [['bun', 60], ['chanaDal', 20], ['egg', 25], ['onion', 10], ['spices', 3]], F('oil', 10, 15, 18)), // pk-foods street: https://en.wikipedia.org/wiki/Bun_kebab; grams estimate
  D('aloo_bun_kebab', 'Aloo bun kebab', 'aloo bun kabab aloo wala bun kebab potato bun kebab آلو بن کباب', 'street', 'piece', 190, null, [['bun', 60], ['potato', 70], ['egg', 25], ['spices', 3]], F('oil', 10, 14, 17)), // pk-foods street: https://en.wikipedia.org/wiki/Bun_kebab; grams estimate
  D('kaleji_bun_kebab', 'Kaleji bun kebab (Bohri)', 'kaleji bun kabab kaleji bun kebab bohri kaleji bun kalegi bun کلیجی بن کباب', 'street', 'plate', 220, ['liver', 100], [['bun', 60], ['onion', 15], ['spices', 4]], F('oil', 10, 14, 17)), // pk-foods street: https://thekarachiwalla.com/2019/05/29/city-food-ramazan-food-stalls-frere-road/; grams estimate
  D('hunter_beef_bun', 'Hunter beef bun / burger', 'hunter beef bun hunter beef burger hunter beef sandwich hanifia hunter beef ہنٹر بیف بن', 'street', 'piece', 220, ['beef', 80], [['bun', 70], ['mayo', 15], ['cabbage', 20], ['onion', 10]], F('butter', 5, 8, 10)), // pk-foods street: https://theculturetrip.com/asia/pakistan/articles/karachis-best-street-foods-and-where-to-find-them; grams estimate
  D('seekh_kebab_roll', 'Seekh kebab paratha roll', 'seekh kabab roll kabab roll beef kabab roll seekh roll kebab paratha roll سیخ کباب رول', 'street', 'piece', 230, ['beefMince', 90], [['maida', 80], ['onion', 15], ['spices', 3]], F('oil', 12, 18, 22)), // pk-foods street: https://tribune.com.pk/story/976166/karachis-top-5-paratha-roll-joints; grams estimate
  D('malai_boti_roll', 'Malai roll (boti in paratha)', 'malai chicken roll malai roll chicken malai roll ملائی بوٹی رول', 'street', 'piece', 240, ['chickenBreast', 90], [['maida', 80], ['cream', 15], ['mayo', 10], ['onion', 10], ['spices', 2]], F('oil', 12, 18, 22)), // pk-foods street: https://tribune.com.pk/story/976166/karachis-top-5-paratha-roll-joints; grams estimate
  D('malai_garlic_roll', 'Malai garlic roll', 'malai garlic roll garlic mayo roll chicken garlic roll ملائی گارلک رول', 'street', 'piece', 240, ['chickenBreast', 90], [['maida', 80], ['mayo', 20], ['garlic', 5], ['cream', 10]], F('oil', 12, 18, 22)), // pk-foods street: https://tribune.com.pk/story/976166/karachis-top-5-paratha-roll-joints; grams estimate
  D('kabab_paratha', 'Kabab paratha (Meerath style)', 'kabab paratha kebab paratha meerath kabab paratha karachi kabab paratha paratha kabab کباب پراٹھا', 'street', 'plate', 300, ['beefMince', 120], [['maida', 90], ['onion', 20], ['spices', 4]], F('oil', 20, 28, 34)), // pk-foods street: https://www.zameen.com/blog/best-street-foods-karachi.html; grams estimate
  D('arabian_paratha', 'Arabian paratha', 'arabian paratha arabic paratha fresco arabian paratha عربین پراٹھا', 'bread', 'piece', 220, ['chickenMince', 60], [['maida', 90], ['egg', 50], ['onion', 10], ['spices', 2]], F('oil', 15, 20, 24)), // pk-foods street: https://migrationology.com/pakistani-street-food-karachi; grams estimate
  D('dhaga_kebab', 'Dhaga kebab', 'dhaga kabab dhaga kebab daga kabab thread kebab دھاگہ کباب', 'bbq', 'plate', 200, ['beefMince', 180], [['onion', 10], ['spices', 5]], F('oil', 10, 15, 18)), // pk-foods street: https://masala.tv/?p=21950; grams estimate
  D('bhaiyya_kebab', 'Bhaiyya kebab (bite-size beef kebab)', 'bhaiya kabab bhaiyya kebab bhayya kabab model town bhaiya kebab بھیا کباب', 'bbq', 'plate', 200, ['beefMince', 170], [['onion', 15], ['spices', 5]], F('oil', 8, 14, 17)), // pk-foods street: https://propakistani.pk/lens/10-best-street-restaurants-in-lahore-you-must-try-out-pictures/; grams estimate
  D('kali_mirch_karahi', 'Kali mirch karahi', 'kali mirch karahi black pepper karahi kali mirch chicken afridi karahi کالی مرچ کڑاہی', 'curry', 'plate', 300, ['chicken', 220], [['tomato', 30], ['dahi', 20], ['spices', 6]], F('oil', 20, 35, 42)), // pk-foods street: https://www.dawn.com/news/1140694; grams estimate
  D('tawa_fish', 'Tawa fish (Mozang)', 'tawa fish tawa machli tava fish tawa machhi توا مچھلی', 'bbq', 'plate', 250, ['fish', 200], [['onion', 20], ['spices', 6]], F('oil', 12, 20, 24)), // pk-foods street: https://www.dawn.com/news/1308683; grams estimate
  D('baam_fish_fry', 'Baam fry (eel)', 'baam fish bam machli baam machhi baam fry بام مچھلی', 'snack', 'plate', 250, ['fish', 200], [['besan', 20], ['spices', 6]], F('oil', 15, 25, 30)), // pk-foods street: https://www.dawn.com/news/1308683; grams estimate
  D('anda_chanay', 'Anda chanay', 'anda chanay anda channa anda chana egg chana anda cholay انڈا چنے', 'street', 'plate', 300, null, [['egg', 100], ['kabuli', 120], ['onion', 20], ['tomato', 30], ['spices', 5]], F('oil', 15, 22, 26)), // pk-foods street: https://www.arabnews.com/node/2478261; grams estimate
  D('anda_paratha_chola', 'Anda paratha with chola', 'anda paratha chola anda paratha cholay egg paratha chana anday wala paratha انڈا پراٹھا چولے', 'street', 'plate', 350, null, [['atta', 90], ['egg', 50], ['kabuli', 100], ['onion', 15], ['spices', 4]], F('ghee', 18, 28, 34)), // pk-foods street: https://images.dawn.com/news/1186741; grams estimate
  D('khashkhash_naan', 'Khashkhash naan', 'khashkhash naan khash khash naan poppy seed naan khaskhas naan خشخاش نان', 'bread', 'piece', 150, null, [['maida', 120], ['milk', 10]], F('butter', 10, 10, 12)), // pk-foods street: https://www.dawn.com/news/1592993; grams estimate
  D('doli_roti', 'Doli roti (Multani)', 'doli roti dolly roti multani doli roti doli ki roti ڈولی روٹی', 'bread', 'plate', 250, null, [['maida', 100], ['chanaDal', 30], ['kabuli', 40], ['spices', 3]], F('oil', 15, 22, 26), { conf: 'low' }), // pk-foods street: https://tribune.com.pk/story/2501829/entertainment; grams estimate; low confidence (PK-STREET.md)
  D('pulao_kebab', 'Pulao kebab (Savour style)', 'pulao kabab pulao kebab savour pulao pulao kabab plate پلاؤ کباب', 'rice', 'plate', 450, ['chicken', 90], [['riceCooked', 300], ['beefMince', 40], ['chanaDal', 10], ['spices', 4]], F('oil', 15, 22, 26)), // pk-foods street: https://www.graana.com/blog/everything-you-need-to-know-about-rawalpindi-food-street/amp/; grams estimate
  D('jaljeera', 'Jaljeera', 'jaljeera jal jeera jaljira zeera pani جل جیرا', 'drink', 'glass', 250, null, [['sugar', 8], ['spices', 3]], NOFAT), // pk-foods street: https://www.marham.pk/healthhub/summer-foods-and-cooling-drinks/; grams estimate
  D('falsa_sharbat', 'Falsa sharbat', 'falsa sharbat falsa juice phalsa sharbat falsay ka sharbat فالسہ شربت', 'drink', 'glass', 250, null, [['sugar', 25]], NOFAT), // pk-foods street: https://www.zameen.com/blog/traditional-summer-drinks-pakistan.html; grams estimate
  D('tukh_malanga_sharbat', 'Tukh malanga sharbat', 'tukh malanga tukh malanga sharbat tukhm-e-balanga takh malanga تخم ملنگا شربت', 'drink', 'glass', 250, null, [['sugar', 25]], NOFAT, { conf: 'low' }), // pk-foods street: https://www.graana.com/blog/must-try-summer-drinks-to-beat-the-heat/; grams estimate; low confidence (PK-STREET.md)
  D('moong_daal_halwa', 'Moong daal halwa', 'moong daal halwa moong dal halwa moong ki daal ka halwa مونگ کی دال کا حلوہ', 'sweet', 'katori', 120, null, [['moong', 40], ['sugar', 30], ['milk', 30]], F('ghee', 25, 30, 36), { conf: 'low' }), // pk-foods street: https://www.urdupoint.com/en/pakistan/traditional-cuisines-attract-citizens-in-chi-1778039.html; grams estimate; low confidence (PK-STREET.md)
  D('bengali_rasgulla', 'Bengali rasgulla', 'bengali rasgullay rasgulla rasgullay ras gulla rosogolla بنگالی رس گلا', 'sweet', 'piece', 60, null, [['milk', 60], ['sugar', 20]], NOFAT, { conf: 'low' }), // pk-foods street: https://tribune.com.pk/story/2500278/entertainment; grams estimate; low confidence (PK-STREET.md)
  D('kaddu_halwa', 'Kaddu halwa', 'kaddu halwa kaddu ka halwa pumpkin halwa halwa kaddu کدو کا حلوہ', 'sweet', 'katori', 120, null, [['sugar', 25], ['milk', 30], ['nuts', 5], ['pumpkin', 60]], F('ghee', 15, 18, 22)), // pk-foods street: https://www.arabnews.pk/pakistan/a-family-a-recipe-a-city-ras-malai-dessert-defines-a-sialkot-institution-2631129; grams estimate
  D('akhrot_gur_patti', 'Akhrot gur patti (walnut-jaggery brittle)', 'akhrot gur patti akhrot patti walnut patti akhrot ki patti اخروٹ گڑ پٹی', 'sweet', 'piece', 40, null, [['nuts', 20], ['gur', 15], ['dates', 5]], F('ghee', 1, 2, 2)), // pk-foods street: https://migrationology.com/best-street-food-lahore/; grams estimate
  D('patti_samosa', 'Patti samosa', 'patti samosa patti wala samosa chicken patti samosa keema patti samosa sheet samosa پٹی سموسہ', 'snack', 'piece', 45, ['chickenMince', 15], [['maida', 18], ['onion', 8], ['spices', 1]], F('oil', 5, 7, 8)), // pk-foods street: https://www.dawn.com/news/1312764/samosa-patti-secret-behind-the-crunch; grams estimate
  D('mirchi_pakora', 'Mirchi pakora', 'mirchi pakora mirch pakora mirchi bhajia مرچ پکوڑا', 'snack', 'piece', 50, null, [['besan', 15], ['potato', 15], ['spices', 1]], F('oil', 5, 8, 10)), // pk-foods street: https://tribune.com.pk/story/906262/entertainment; grams estimate
  D('palak_pakora', 'Palak pakora', 'palak pakora palak pakoray spinach pakora پالک پکوڑا', 'snack', 'plate', 100, null, [['besan', 35], ['spinach', 40], ['onion', 10], ['spices', 2]], F('oil', 12, 18, 22)), // pk-foods street: https://www.bazaarapp.com/blogs/easy-iftar-dishes-for-ramadan; grams estimate
  D('chicken_over_rice', 'Chicken over rice (halal cart platter)', 'chicken over rice halal cart chicken platter chicken and rice platter halal guys platter chicken rice platter', 'rice', 'plate', 450, ['chicken', 170], [['riceCooked', 240], ['cabbage', 30], ['tomato', 15], ['pita', 15], ['mayo', 15], ['spices', 3]], F('oil', 8, 12, 15)), // The Halal Guys regular chicken platter 648 kcal without white sauce (official guide, Jan 2023); carts add sauce
  // ---- Provincial foods, 26 Dec 2026: 129 dishes from the province research. Each line names its first source and how
  // strong it is: measured, from a recipe, or weak (conf: low). No portion was weighed. Apricot kernels left out (cyanide).
  // ---- Punjab
  D('methi_paratha', 'Methi paratha', 'methi paratha methi ka paratha fenugreek paratha methi wala paratha میتھی پراٹھا', 'bread', 'paratha', 125, null, [['atta', 66], ['methi', 25], ['spices', 2]], F('ghee', 14, 18, 22)), // from a recipe: https://pakistanirecipes.pages.dev/recipes/methi-paratha/methi-paratha/
  D('dahi_paratha', 'Dahi paratha (yogurt in the dough)', 'dahi paratha dahi wala paratha curd paratha دہی پراٹھا', 'bread', 'paratha', 115, null, [['atta', 66], ['dahi', 30], ['spices', 1]], F('ghee', 14, 18, 22), { conf: 'low' }), // weak: https://en.wikipedia.org/wiki/Punjabi_cuisine
  D('khameeri_roti', 'Khameeri roti', 'khameeri roti khamiri roti leavened roti خمیری روٹی', 'bread', 'roti', 80, null, [['maida', 24], ['atta', 24], ['sugar', 1]], F('ghee', 5, 8, 10)), // from a recipe: https://pakistanirecipes.pages.dev/recipes/khameeri-roti/khameeri-roti/
  D('meetha_pooda', 'Meetha pooda (sweet pancake)', 'meetha pooda meethay pooray meethe pude pooda pura mitha pura میٹھا پوڑا', 'sweet', 'piece', 75, null, [['atta', 22], ['suji', 14], ['sugar', 15]], F('oil', 7, 11, 13)), // from a recipe: https://slurrp.com/web-stories/make-punjabi-meetha-pooda-to-enjoy-something-sweet-this-monsoon
  D('seviyan_doodh', 'Doodh seviyan (milk vermicelli)', 'doodh seviyan doodh wali seviyan sevian saviyan milk vermicelli دودھ سویاں', 'sweet', 'bowl', 200, null, [['seviyanMilk', 200]], NOFAT), // measured: https://www.gov.uk/government/publications/composition-of-foods-integrated-dataset-cofid
  D('meetha_dalia', 'Meetha dalia (wheat porridge in milk)', 'meetha dalia dalia doodh dalia doodh wala dalia dalya wheat porridge میٹھا دلیہ', 'sweet', 'bowl', 260, null, [['dalia', 30], ['milk', 200], ['sugar', 12]], NOFAT, { conf: 'low' }), // weak: https://en.wikipedia.org/wiki/Punjabi_cuisine
  D('qeema_bhurji', 'Qeema anda bhurji (mince and egg scramble)', 'qeema bhurji keema bhurji qeema anda anda qeema keema anda قیمہ بھرجی', 'egg', 'katori', 200, ['beefMince', 90], [['egg', 50], ['onion', 45], ['tomato', 30], ['spices', 4]], F('oil', 11, 18, 22)), // from a recipe: https://pakistanirecipes.pages.dev/recipes/qeema/keema-bhurji/
  D('malai_balai', 'Malai / balai (clotted cream)', 'malai balai doodh ki malai clotted cream nashtay wali malai بالائی', 'side', 'serving', 30, null, [['balai', 30]], NOFAT), // measured: https://www.slideshare.net/slideshow/food-compositiin-table-of-pakistan-pdf/267248098
  D('gahrar', 'Gahrar (yogurt with shakar)', 'gahrar dahi shakar shakar wala dahi dahi gur meetha dahi گڑہڑ', 'sweet', 'bowl', 275, null, [['dahi', 250], ['gur', 25]], NOFAT), // from a recipe: https://pjsir.org/multidisciplinary-archive/Volume%2035%201992/Issue%2012/Article%2010%20Vol%2035%20Issue%2012%201992.pdf
  D('buffalo_milk', 'Buffalo milk (bhains ka doodh)', 'bhains ka doodh bhens ka doodh buffalo milk khalis doodh بھینس کا دودھ', 'drink', 'glass', 250, null, [['buffaloMilk', 250]], NOFAT), // measured: https://www.slideshare.net/slideshow/food-compositiin-table-of-pakistan-pdf/267248098
  D('aloo_gajar', 'Aloo gajar (matar)', 'aloo gajar gajar matar aloo gajar matar gajar ki sabzi gajar aloo آلو گاجر', 'curry', 'katori', 200, null, [['carrot', 95], ['potato', 75], ['peas', 30], ['onion', 20], ['tomato', 25], ['spices', 4]], F('oil', 13, 21, 25)), // from a recipe: https://www.gov.uk/government/publications/composition-of-foods-integrated-dataset-cofid
  D('aloo_baingan', 'Aloo baingan', 'aloo baingan baingan aloo baigan ki sabzi baingan ki sabzi eggplant potato آلو بینگن', 'curry', 'katori', 200, null, [['potato', 105], ['eggplant', 110], ['onion', 25], ['tomato', 40], ['spices', 4]], F('oil', 15, 24, 29)), // from a recipe: https://www.gov.uk/government/publications/composition-of-foods-integrated-dataset-cofid
  D('aloo_methi', 'Aloo methi', 'aloo methi methi aloo methi ki sabzi آلو میتھی', 'curry', 'katori', 160, null, [['potato', 140], ['methi', 65], ['onion', 15], ['spices', 4]], F('oil', 17, 25, 30)), // from a recipe: https://www.gov.uk/government/publications/composition-of-foods-integrated-dataset-cofid
  D('aloo_palak', 'Aloo palak', 'aloo palak palak aloo palak ki sabzi spinach potato آلو پالک', 'curry', 'katori', 200, null, [['potato', 115], ['spinach', 150], ['onion', 30], ['spices', 4]], F('oil', 16, 24, 29)), // from a recipe: https://www.gov.uk/government/publications/composition-of-foods-integrated-dataset-cofid
  D('aloo_mongray', 'Aloo mongray (radish pods)', 'aloo mongray mongray mongre mungray sengri moongray آلو مونگرے', 'curry', 'katori', 200, null, [['potato', 85], ['mongray', 110], ['onion', 20], ['tomato', 30], ['spices', 4]], F('oil', 14, 22, 26), { conf: 'low' }), // weak: https://pu.edu.pk/images/journal/SAJPH/PDF/3_v3_1_24.pdf
  D('aloo_shimla_mirch', 'Aloo shimla mirch', 'aloo shimla mirch shimla mirch shimla mirch aloo capsicum potato آلو شملہ مرچ', 'curry', 'katori', 180, null, [['potato', 110], ['capsicum', 75], ['onion', 20], ['spices', 4]], F('oil', 14, 22, 26)), // from a recipe: https://www.gov.uk/government/publications/composition-of-foods-integrated-dataset-cofid
  D('band_gobhi_aloo', 'Band gobi aloo (cabbage)', 'band gobhi aloo band gobhi bandh gobi cabbage sabzi patta gobhi بند گوبھی آلو', 'curry', 'katori', 180, null, [['cabbage', 130], ['potato', 55], ['onion', 15], ['spices', 4]], F('oil', 11, 19, 23)), // from a recipe: https://www.gov.uk/government/publications/composition-of-foods-integrated-dataset-cofid
  D('gobhi_gosht', 'Gobhi gosht', 'gobhi gosht gobi gosht phool gobhi gosht cauliflower mutton گوبھی گوشت', 'curry', 'katori', 240, ['mutton', 95], [['cauliflower', 115], ['onion', 42], ['tomato', 35], ['spices', 6]], F('oil', 14, 24, 29)), // from a recipe: https://www.teaforturmeric.com/gobi-gosht/
  D('karelay_pyaz', 'Karelay pyaz (bitter gourd)', 'karelay karela karele karelay ki sabzi karele pyaz کریلے', 'curry', 'katori', 150, null, [['karela', 130], ['onion', 55], ['tomato', 20], ['spices', 4]], F('oil', 13, 23, 28)), // from a recipe: https://www.gov.uk/government/publications/composition-of-foods-integrated-dataset-cofid
  D('bharay_karelay', 'Qeema bharay karelay (stuffed)', 'bharay karelay qeema karelay karela qeema bharwan karele stuffed karela بھرے کریلے', 'curry', 'serving', 180, ['beefMince', 60], [['karela', 120], ['onion', 45], ['tomato', 20], ['spices', 5]], F('oil', 14, 24, 29), { conf: 'low' }), // weak: https://urbanduniya.com/?p=9988
  D('tori_sabzi', 'Tori ki sabzi (ridge gourd)', 'tori tori turai tori ki sabzi ghiya tori توری', 'curry', 'katori', 200, null, [['tori', 200], ['onion', 40], ['tomato', 40], ['spices', 4]], F('oil', 12, 20, 24), { conf: 'low' }), // weak: https://www.slideshare.net/slideshow/food-compositiin-table-of-pakistan-pdf/267248098
  D('lauki_sabzi', 'Ghiya / lauki ki sabzi', 'ghiya ghiya kaddu ki sabzi lauki lauki ki sabzi doodhi bottle gourd kaddu sharif گھیا', 'curry', 'katori', 200, null, [['lauki', 200], ['onion', 30], ['tomato', 40], ['spices', 4]], F('oil', 12, 20, 24), { conf: 'low' }), // weak: https://urbanduniya.com/?p=9988
  D('arvi_bhujia', 'Arvi bhujia (dry taro)', 'arvi bhujia arbi bhujia arvi ki sabzi arbi fry sookhi arvi اروی بھجیا', 'curry', 'katori', 150, null, [['arvi', 135], ['onion', 20], ['spices', 4]], F('oil', 14, 24, 29), { conf: 'low' }), // weak: https://cupofyum.com/recipes/arvi-ki-bhujia-recipe
  D('methi_gosht', 'Methi gosht', 'methi gosht gosht methi fenugreek mutton میتھی گوشت', 'curry', 'katori', 240, ['mutton', 110], [['methi', 70], ['onion', 60], ['tomato', 40], ['spices', 6]], F('oil', 14, 24, 29)), // from a recipe: https://pakistanirecipes.pages.dev/recipes/saag/methi-gosht/
  D('kulfa_gosht', 'Kulfa gosht (purslane)', 'kulfa gosht kulfay ka saag kulfa saag purslane mutton کلفہ گوشت', 'curry', 'katori', 240, ['mutton', 100], [['kulfa', 120], ['onion', 45], ['tomato', 35], ['spices', 6]], F('oil', 14, 24, 29), { conf: 'low' }), // weak: https://www.slideshare.net/slideshow/food-compositiin-table-of-pakistan-pdf/267248098
  D('chicken_saag', 'Chicken saag', 'chicken saag palak chicken murgh saag chicken palak saag chicken چکن ساگ', 'curry', 'katori', 240, ['chicken', 110], [['spinach', 95], ['onion', 50], ['tomato', 40], ['dahi', 12], ['cream', 7], ['spices', 6]], F('ghee', 10, 20, 24)), // from a recipe: https://pakistanirecipes.pages.dev/recipes/saag/chicken-saag/
  D('bathua_saag', 'Bathua saag', 'bathua saag bathu ka saag bathu bathua lambs quarters saag باتھو کا ساگ', 'curry', 'katori', 200, null, [['sarson', 150], ['onion', 55], ['tomato', 40], ['butter', 4], ['spices', 4]], F('ghee', 10, 18, 22)), // from a recipe: https://pakistanirecipes.pages.dev/recipes/saag/bathua-saag/
  D('lobia_masala', 'Lobia masala (black-eyed beans)', 'safed lobia lobiya lobia salan lobia ki daal rongi raungi white lobia black eyed beans سفید لوبیا', 'curry', 'katori', 200, null, [['lobia', 48], ['onion', 50], ['tomato', 15], ['spices', 4]], F('ghee', 7, 14, 17)), // from a recipe: https://fatimacooks.net/lobia-masala-recipe/
  D('mix_daal', 'Mix daal tarka (masoor, moong, chana)', 'mix daal mix dal mili juli daal panchratan daal punj ratani dal teen daal مکس دال', 'curry', 'katori', 200, null, [['masoor', 15], ['moong', 15], ['chanaDal', 15], ['onion', 35], ['tomato', 30], ['spices', 4]], F('ghee', 8, 16, 19)), // from a recipe: https://pakistanirecipes.pages.dev/recipes/daal/mixed-dal-tadka/
  D('daal_palak', 'Daal palak', 'daal palak dal palak palak daal dal saag spinach lentils دال پالک', 'curry', 'katori', 220, null, [['masoor', 38], ['spinach', 75], ['onion', 45], ['tomato', 40], ['spices', 4]], F('ghee', 7, 14, 17)), // from a recipe: https://pakistanirecipes.pages.dev/recipes/daal/dal-saag-combined/
  D('aloo_qeema', 'Aloo qeema', 'aloo qeema aloo keema keema aloo qeema aloo potato mince آلو قیمہ', 'curry', 'katori', 230, ['beefMince', 105], [['potato', 75], ['onion', 35], ['tomato', 40], ['spices', 6]], F('oil', 10, 18, 22)), // from a recipe: https://pakistanirecipes.pages.dev/recipes/qeema/aloo-qeema/
  D('qeema_shimla_mirch', 'Qeema shimla mirch', 'qeema shimla mirch keema shimla mirch capsicum mince قیمہ شملہ مرچ', 'curry', 'katori', 230, ['beefMince', 105], [['capsicum', 75], ['onion', 35], ['tomato', 35], ['spices', 6]], F('oil', 10, 18, 22), { conf: 'low' }), // weak: https://pakistanirecipes.pages.dev/recipes/qeema/aloo-qeema/
  D('shaljam_bhujia', 'Shaljam bhujia (turnip)', 'shaljam shaljam ki sabzi gongloo gonglu shalgam bhujia turnip شلجم', 'curry', 'katori', 180, null, [['turnip', 170], ['onion', 45], ['spices', 4]], F('oil', 14, 22, 26)), // from a recipe: https://www.gov.uk/government/publications/composition-of-foods-integrated-dataset-cofid
  D('tarka_chawal', 'Tarkay walay chawal', 'tarkay walay chawal tarka chawal tarkay wale chawal baghare chawal pyaz chawal تڑکے والے چاول', 'rice', 'plate', 280, null, [['rice', 85], ['onion', 30], ['spices', 2]], F('oil', 10, 18, 22), { conf: 'low' }), // weak: https://pu.edu.pk/images/journal/SAJPH/PDF/3_v3_1_24.pdf
  D('chana_pulao', 'Chana pulao', 'chana pulao chanay wala pulao cholay pulao chickpea pulao چنا پلاؤ', 'rice', 'plate', 320, null, [['rice', 85], ['kabuli', 24], ['onion', 55], ['dahi', 7], ['spices', 4]], F('ghee', 9, 18, 22)), // from a recipe: https://pakistanirecipes.pages.dev/recipes/pulao/chana-pulao/
  D('mutton_pulao', 'Mutton pulao', 'mutton pulao gosht pulao mutton yakhni pulao bakray ka pulao lahori pulao مٹن پلاؤ', 'rice', 'plate', 350, ['mutton', 90], [['rice', 95], ['onion', 55], ['dahi', 20], ['spices', 4]], F('ghee', 10, 20, 24)), // from a recipe: https://pakistanirecipes.pages.dev/recipes/pulao/mutton-pulao-lahori/
  D('moong_pulao', 'Moong daal pulao', 'moong pulao moong dal pulao daal pulao مونگ پلاؤ', 'rice', 'plate', 300, null, [['rice', 75], ['moong', 37], ['onion', 45], ['spices', 3]], F('ghee', 12, 18, 22)), // from a recipe: https://pakistanirecipes.pages.dev/recipes/pulao/moong-pulao/
  D('veg_biryani', 'Vegetable biryani', 'sabzi biryani veg biryani aloo biryani vegetable biryani sabziyon ki biryani سبزی بریانی', 'rice', 'plate', 350, null, [['rice', 85], ['potato', 55], ['cauliflower', 30], ['peas', 22], ['carrot', 28], ['capsicum', 15], ['onion', 50], ['tomato', 40], ['dahi', 25], ['spices', 5]], F('oil', 12, 22, 26)), // from a recipe: https://pakistanirecipes.pages.dev/recipes/biryani/vegetable-biryani-pakistani/
  D('rumali_roti', 'Rumali roti', 'rumali roti roomali roti handkerchief roti رومالی روٹی', 'bread', 'roti', 95, null, [['maida', 31], ['atta', 32], ['milk', 45]], F('oil', 7, 9, 11)), // from a recipe: https://pakistanirecipes.pages.dev/recipes/rumali-roti/rumali-roti/
  D('pyaz_pakora', 'Pyaz pakora', 'pyaz pakora pyaz ke pakoray onion pakora onion bhaji پیاز پکوڑا', 'fried', 'plate', 120, null, [['besan', 45], ['onion', 65], ['rice', 6], ['spices', 3]], F('oil', 14, 22, 26)), // from a recipe: https://www.gov.uk/government/publications/composition-of-foods-integrated-dataset-cofid
  D('gobhi_pakora', 'Gobhi pakora', 'gobhi pakora phool gobhi pakora cauliflower pakora گوبھی پکوڑا', 'fried', 'plate', 120, null, [['besan', 42], ['cauliflower', 70], ['spices', 3]], F('oil', 19, 26, 31)), // from a recipe: https://www.gov.uk/government/publications/composition-of-foods-integrated-dataset-cofid
  D('baingan_pakora', 'Baingan pakora', 'baingan pakora baigan pakora baingan ke pakoray eggplant pakora بینگن پکوڑا', 'fried', 'plate', 120, null, [['besan', 40], ['eggplant', 75], ['spices', 3]], F('oil', 18, 25, 30)), // from a recipe: https://www.gov.uk/government/publications/composition-of-foods-integrated-dataset-cofid
  D('ublay_chanay', 'Ublay chanay (boiled chickpeas)', 'ublay chanay ubla chana boiled chickpeas ublay cholay safed chanay ابلے چنے', 'snack', 'bowl', 150, null, [['chanaBoiled', 150]], NOFAT), // measured: https://www.gov.uk/government/publications/composition-of-foods-integrated-dataset-cofid
  D('aam_achar', 'Aam ka achar', 'aam ka achar mango pickle keri ka achar آم کا اچار', 'side', 'tsp', 15, null, [['mangoAchar', 15]], NOFAT), // measured: https://www.gov.uk/government/publications/composition-of-foods-integrated-dataset-cofid
  D('nimbu_achar', 'Nimbu ka achar', 'nimbu ka achar leemu ka achar lime pickle lemon pickle لیموں کا اچار', 'side', 'tsp', 15, null, [['limeAchar', 15]], NOFAT), // measured: https://www.gov.uk/government/publications/composition-of-foods-integrated-dataset-cofid
  D('aam_chutney', 'Aam ki meethi chutney', 'aam ki chutney mango chutney keri ki chutney meethi chutney آم کی چٹنی', 'side', 'tsp', 20, null, [['mangoChutney', 20]], NOFAT), // measured: https://www.gov.uk/government/publications/composition-of-foods-integrated-dataset-cofid
  D('besan_halwa', 'Besan ka halwa', 'besan ka halwa besan halwa gram flour halwa بیسن کا حلوہ', 'sweet', 'katori', 100, null, [['besan', 27], ['sugar', 34], ['almond', 4], ['pistachio', 4]], F('ghee', 22, 24, 26)), // home ghee from a recipe: https://pakistanirecipes.pages.dev/recipes/besan-ka-halwa/besan-ka-halwa/ ; restaurant and wedding ghee are estimates (27 Dec 2026: lowered from 26 and 31 g, which passed what a halwa can hold)
  D('badam_kheer', 'Badam kheer', 'badam kheer badam ki kheer almond kheer بادام کھیر', 'sweet', 'katori', 200, null, [['almond', 30], ['milk', 240], ['sugar', 14]], NOFAT), // from a recipe: https://pakistanirecipes.pages.dev/recipes/kheer/badam-kheer-almond/
  D('rao_ki_kheer', 'Rao ki kheer (rice in cane juice)', 'rao ki kheer ras ki kheer roh ki kheer rau di kheer sugarcane kheer رَو کی کھیر', 'sweet', 'bowl', 220, null, [['caneJuice', 240], ['rice', 30]], NOFAT), // from a recipe: https://pjsir.org/multidisciplinary-archive/Volume%2035%201992/Issue%2012/Article%2010%20Vol%2035%20Issue%2012%201992.pdf
  D('shooshia', 'Shooshia (mango with shakar)', 'shooshia shosha aam shakar شوشیا', 'sweet', 'bowl', 165, null, [['mango', 125], ['gur', 38], ['spices', 2]], NOFAT), // from a recipe: https://pjsir.org/multidisciplinary-archive/Volume%2035%201992/Issue%2012/Article%2010%20Vol%2035%20Issue%2012%201992.pdf
  D('mungi_dabra', 'Mungi dabra (moong and nut sweet)', 'mungi dabra moong dabra mungi ki mithai مونگی ڈبرا', 'sweet', 'piece', 40, null, [['mungiDabra', 40]], NOFAT), // measured: https://pjsir.org/multidisciplinary-archive/Volume%2035%201992/Issue%2012/Article%2010%20Vol%2035%20Issue%2012%201992.pdf
  D('besan_dabra', 'Besan dabra (gram-flour and nut sweet)', 'besan dabra besan ki mithai dabra بیسن ڈبرا', 'sweet', 'piece', 40, null, [['besanDabra', 40]], NOFAT), // measured: https://pjsir.org/multidisciplinary-archive/Volume%2035%201992/Issue%2012/Article%2010%20Vol%2035%20Issue%2012%201992.pdf
  D('alsi_pinni', 'Alsi ki pinni (linseed)', 'alsi ki pinni alsi pinni alsi ka laddu linseed pinni flaxseed laddu السی کی پنی', 'sweet', 'piece', 40, null, [['alsiPinni', 40]], NOFAT, { conf: 'low' }), // weak: https://pjsir.org/multidisciplinary-archive/Volume%2035%201992/Issue%2012/Article%2010%20Vol%2035%20Issue%2012%201992.pdf
  D('kachi_lassi', 'Kachi lassi (milk and water)', 'kachi lassi kachhi lassi کچی لسی', 'drink', 'glass', 250, null, [['milk', 100], ['sugar', 8]], NOFAT, { conf: 'low' }), // weak: https://en.wikipedia.org/wiki/Punjabi_cuisine
  D('gajar_juice', 'Gajar ka juice', 'gajar ka juice carrot juice گاجر کا جوس', 'drink', 'glass', 250, null, [['carrotJuice', 250]], NOFAT), // measured: https://www.gov.uk/government/publications/composition-of-foods-integrated-dataset-cofid
  D('tarbooz_juice', 'Tarbooz ka sharbat', 'tarbooz sharbat watermelon juice tarbooz juice watermelon shake تربوز کا شربت', 'drink', 'glass', 300, null, [['watermelon', 280], ['sugar', 8]], NOFAT, { conf: 'low' }), // weak: https://en.wikipedia.org/wiki/Punjabi_cuisine
  D('kharbooza', 'Kharbooza (muskmelon)', 'kharbooza kharbuza muskmelon melon خربوزہ', 'fruit', 'serving', 150, null, [['muskmelon', 150]], NOFAT), // measured: https://www.slideshare.net/slideshow/food-compositiin-table-of-pakistan-pdf/267248098
  D('tarbooz', 'Tarbooz (watermelon)', 'tarbooz watermelon tarbuz تربوز', 'fruit', 'serving', 200, null, [['watermelon', 200]], NOFAT), // measured: https://www.slideshare.net/slideshow/food-compositiin-table-of-pakistan-pdf/267248098
  D('jamun', 'Jamun', 'jamun jaman جامن', 'fruit', 'serving', 100, null, [['jamun', 100]], NOFAT), // measured: https://www.slideshare.net/slideshow/food-compositiin-table-of-pakistan-pdf/267248098
  D('phalsa', 'Phalsa / falsa', 'falsa phalsa falsay grewia فالسہ', 'fruit', 'serving', 80, null, [['phalsa', 80]], NOFAT), // measured: https://www.slideshare.net/slideshow/food-compositiin-table-of-pakistan-pdf/267248098
  D('loquat', 'Loquat', 'lokat lokaat loquat لوکاٹ', 'fruit', 'serving', 80, null, [['loquat', 80]], NOFAT), // measured: https://www.slideshare.net/slideshow/food-compositiin-table-of-pakistan-pdf/267248098
  D('shahtoot', 'Shahtoot (mulberry)', 'shahtoot toot mulberry شہتوت', 'fruit', 'serving', 80, null, [['mulberry', 80]], NOFAT), // measured: https://www.slideshare.net/slideshow/food-compositiin-table-of-pakistan-pdf/267248098
  D('lychee', 'Lychee', 'lychee litchi leechi لیچی', 'fruit', 'serving', 80, null, [['lychee', 80]], NOFAT), // measured: https://www.slideshare.net/slideshow/food-compositiin-table-of-pakistan-pdf/267248098
  D('strawberry', 'Strawberry', 'strawberry strawberries istrabery اسٹرابیری', 'fruit', 'serving', 80, null, [['strawberry', 80]], NOFAT), // measured: https://www.slideshare.net/slideshow/food-compositiin-table-of-pakistan-pdf/267248098
  D('ber', 'Ber (desi jujube)', 'ber bair jujube بیر', 'fruit', 'serving', 80, null, [['ber', 80]], NOFAT), // measured: https://www.slideshare.net/slideshow/food-compositiin-table-of-pakistan-pdf/267248098
  D('mitha', 'Sweet lime (mitha)', 'mitha sweet lime میٹھا', 'fruit', 'serving', 100, null, [['sweetLime', 100]], NOFAT, { conf: 'low' }), // weak: https://www.slideshare.net/slideshow/food-compositiin-table-of-pakistan-pdf/267248098
  D('chakotra', 'Chakotra (grapefruit)', 'chakotra grapefruit چکوترا', 'fruit', 'serving', 80, null, [['grapefruit', 80]], NOFAT), // measured: https://www.gov.uk/government/publications/composition-of-foods-integrated-dataset-cofid
  D('sharifa', 'Sharifa (custard apple)', 'sharifa custard apple sitaphal شریفہ', 'fruit', 'serving', 100, null, [['custardApple', 100]], NOFAT), // measured: https://www.gov.uk/government/publications/composition-of-foods-integrated-dataset-cofid
  D('moongphali', 'Moongphali (peanuts, shelled)', 'moongphali mungphali moong phali peanuts مونگ پھلی', 'snack', 'handful', 30, null, [['peanuts', 30]], NOFAT), // measured: https://www.slideshare.net/slideshow/food-compositiin-table-of-pakistan-pdf/267248098
  // ---- Sindh
  D('sindhi_kheerni', 'Sindhi kheerni (thin seviyan milk)', 'kheerni kheerni khirni saiyun ji kheerni sindhi seviyan کھیرنی', 'drink', 'bowl', 220, null, [['milk', 240], ['vermicelli', 5], ['sugar', 12], ['almond', 4], ['pistachio', 4]], F('ghee', 2, 3, 4)), // from a recipe: https://www.icampinmykitchen.com/saiyun-ji-kheerni-vermicelli-kheerni
  D('chawal_roti', 'Chawran ji mani (rice-flour roti)', 'chawal ki roti chawran ji mani rice roti chawal ke aatay ki roti چاول کی روٹی', 'bread', 'roti', 90, null, [['rice', 50]], F('oil', 3, 6, 7), { conf: 'low' }), // weak: https://en.wikipedia.org/wiki/Sindhi_cuisine
  D('jowar_roti', 'Jowar ki roti (sorghum)', 'jowar ki roti juar ki roti jowar roti sorghum roti juar ji mani جوار کی روٹی', 'bread', 'roti', 85, null, [['jowarRoti', 85]], NOFAT), // measured: https://www.slideshare.net/slideshow/food-compositiin-table-of-pakistan-pdf/267248098
  D('sindhi_matar_gajar_pulao', 'Sindhi matar gajar pulao', 'matar gajar pulao gajar matar pulao sabzi pulao vegetable pulao مٹر گاجر پلاؤ', 'rice', 'plate', 320, null, [['rice', 85], ['carrot', 45], ['peas', 30], ['onion', 45], ['tomato', 18], ['spices', 4]], F('oil', 9, 18, 22)), // from a recipe: https://pakistanirecipes.pages.dev/recipes/pulao/peas-carrot-pulao/
  D('sindhi_masoor_khichdi', 'Sindhi masoor khichdi (with onion and tomato)', 'sindhi khichri sindhi khichdi masoor khichri namkeen khichri سندھی کھچڑی', 'rice', 'plate', 320, null, [['rice', 70], ['masoor', 35], ['onion', 50], ['tomato', 40], ['spices', 4]], F('ghee', 14, 20, 24)), // from a recipe: https://pakistanirecipes.pages.dev/recipes/pulao/sindhi-rice-khichdi/
  D('qeema_pulao', 'Qeema pulao', 'qeema pulao keema pulao mince pulao قیمہ پلاؤ', 'rice', 'plate', 350, ['beefMince', 85], [['rice', 85], ['onion', 55], ['tomato', 45], ['spices', 5]], F('oil', 9, 17, 20)), // from a recipe: https://pakistanirecipes.pages.dev/recipes/pulao/qeema-pulao/
  D('ublay_lobia', 'Ublay lobia (boiled black-eyed beans)', 'ublay lobia boiled lobia lobia chaat ubla ابلا لوبیا', 'snack', 'bowl', 150, null, [['lobiaBoiled', 150]], NOFAT), // measured: https://www.gov.uk/government/publications/composition-of-foods-integrated-dataset-cofid
  D('batakh_anda', 'Batakh ka anda (duck egg)', 'batakh ka anda duck egg batak ka anda بطخ کا انڈا', 'egg', 'egg', 70, null, [['duckEgg', 70]], NOFAT), // measured: https://www.gov.uk/government/publications/composition-of-foods-integrated-dataset-cofid
  D('dokay', 'Dokay (fresh crunchy dates)', 'dokay doka fresh dates taza khajoor kharak ڈوکے', 'fruit', 'serving', 60, null, [['datesFresh', 60]], NOFAT), // measured: https://www.slideshare.net/slideshow/food-compositiin-table-of-pakistan-pdf/267248098
  D('chuhara', 'Chuhara (dried dates)', 'chuhara chuara chhuara chohara dry dates kharik چھوہارا', 'fruit', 'serving', 30, null, [['chuhara', 30]], NOFAT), // measured: https://www.slideshare.net/slideshow/food-compositiin-table-of-pakistan-pdf/267248098
  D('papeeta', 'Papeeta (papaya)', 'papeeta papita papaya پپیتا', 'fruit', 'serving', 140, null, [['papaya', 140]], NOFAT), // measured: https://www.slideshare.net/slideshow/food-compositiin-table-of-pakistan-pdf/267248098
  D('chikoo', 'Chikoo (sapodilla)', 'chikoo chiku cheeku sapodilla چیکو', 'fruit', 'serving', 80, null, [['chikoo', 80]], NOFAT), // measured: https://www.gov.uk/government/publications/composition-of-foods-integrated-dataset-cofid
  D('khopra', 'Taza nariyal (fresh coconut pieces)', 'nariyal nariyal khopra coconut giri ناریل', 'snack', 'serving', 30, null, [['coconut', 30]], NOFAT), // measured: https://www.slideshare.net/slideshow/food-compositiin-table-of-pakistan-pdf/267248098
  D('ananas', 'Ananas (pineapple)', 'ananas pineapple annanas انناس', 'fruit', 'serving', 80, null, [['pineapple', 80]], NOFAT), // measured: https://www.slideshare.net/slideshow/food-compositiin-table-of-pakistan-pdf/267248098
  D('kaju', 'Kaju (cashews)', 'kaju cashew cashews kajoo کاجو', 'snack', 'handful', 30, null, [['cashew', 30]], NOFAT), // measured: https://www.gov.uk/government/publications/composition-of-foods-integrated-dataset-cofid
  // ---- Khyber Pakhtunkhwa
  D('ruz_bukhari', 'Afghani biryani (ruz bukhari)', 'ruz bukhari afghani biryani bukhari rice ruz bokhari afghan biryani افغانی بریانی', 'rice', 'plate', 400, ['chicken', 110], [['rice', 92], ['dahi', 38], ['cream', 18], ['carrot', 22], ['raisins', 12], ['almond', 6], ['onion', 45], ['spices', 5]], F('ghee', 11, 20, 24)), // from a recipe: https://pakistanirecipes.pages.dev/recipes/biryani/afghani-biryani/
  D('palak_methi_gosht', 'KP sabzi gosht (spinach and methi)', 'sabzi gosht palak methi gosht sabzi gosht kpk سبزی گوشت', 'curry', 'katori', 240, ['mutton', 105], [['spinach', 70], ['methi', 22], ['onion', 50], ['tomato', 40], ['spices', 6]], F('oil', 13, 23, 28)), // from a recipe: https://pakistanirecipes.pages.dev/recipes/saag/kpk-sabzi-gosht/
  D('chicken_chapli', 'Chicken chapli kebab', 'chicken chapli kebab chicken chapli kabab murgh chapli چکن چپلی کباب', 'bbq', 'kebab', 95, ['chickenMince', 90], [['onion', 15], ['tomato', 12], ['makki', 6], ['eggWhite', 6], ['butter', 5], ['spices', 3]], F('oil', 7, 12, 14)), // from a recipe: https://pakistanirecipes.pages.dev/recipes/chapli-kebab/chicken-chapli-kebab/
  D('chicken_hareesa', 'Chicken hareesa', 'chicken hareesa chicken harissa murgh hareesa چکن ہریسہ', 'curry', 'bowl', 320, ['chicken', 110], [['dalia', 52], ['onion', 50], ['spices', 4]], F('ghee', 13, 20, 24)), // from a recipe: https://pakistanirecipes.pages.dev/recipes/hareesa/kpk-chicken-hareesa/
  D('peshawari_aloo_chapati', 'Peshawari stuffed chapati (potato)', 'bhari chapati peshawari stuffed chapati aloo wali chapati stuffed roti بھری چپاتی', 'bread', 'roti', 180, null, [['atta', 75], ['potato', 88], ['onion', 25], ['spices', 3]], F('ghee', 9, 14, 17)), // from a recipe: https://pakistanirecipes.pages.dev/recipes/paratha/peshawari-chapati-stuffed/
  D('khargosh_karahi', 'Khargosh karahi (rabbit)', 'khargosh karahi khargosh rabbit karahi khargosh ka gosht خرگوش کڑاہی', 'curry', 'katori', 240, ['rabbit', 125], [['tomato', 95], ['onion', 20], ['spices', 8]], F('oil', 18, 30, 36), { conf: 'low' }), // weak: https://www.gov.uk/government/publications/composition-of-foods-integrated-dataset-cofid
  D('aaru', 'Aaru (peach)', 'aaru aroo aarhu peach swat peach آڑو', 'fruit', 'serving', 150, null, [['peach', 150]], NOFAT), // measured: https://www.slideshare.net/slideshow/food-compositiin-table-of-pakistan-pdf/267248098
  D('aloo_bukhara_taza', 'Aloo bukhara (plum)', 'aloo bukhara plum plums aloocha alucha taza aloo bukhara آلو بخارا', 'fruit', 'serving', 80, null, [['plum', 80]], NOFAT), // measured: https://www.slideshare.net/slideshow/food-compositiin-table-of-pakistan-pdf/267248098
  D('japani_phal', 'Japani phal (persimmon)', 'japani phal amlok persimmon japani amlok جاپانی پھل', 'fruit', 'serving', 150, null, [['persimmon', 150]], NOFAT), // measured: https://www.slideshare.net/slideshow/food-compositiin-table-of-pakistan-pdf/267248098
  D('nashpati', 'Nashpati (pear)', 'nashpati nashpaati pear nakh ناشپاتی', 'fruit', 'serving', 150, null, [['pear', 150]], NOFAT), // measured: https://www.slideshare.net/slideshow/food-compositiin-table-of-pakistan-pdf/267248098
  D('anjeer_taza', 'Anjeer, fresh (fig)', 'taza anjeer fresh fig inzar تازہ انجیر', 'fruit', 'serving', 80, null, [['figFresh', 80]], NOFAT), // measured: https://www.slideshare.net/slideshow/food-compositiin-table-of-pakistan-pdf/267248098
  D('jangli_toot', 'Karwara / wild blackberries', 'jangli toot blackberry blackberries karwara جنگلی توت', 'fruit', 'serving', 80, null, [['blackberry', 80]], NOFAT), // measured: https://www.slideshare.net/slideshow/food-compositiin-table-of-pakistan-pdf/267248098
  D('akhrot', 'Akhrot (walnuts)', 'akhrot walnut walnuts akhroot ghuz اخروٹ', 'snack', 'handful', 30, null, [['walnut', 30]], NOFAT), // measured: https://www.slideshare.net/slideshow/food-compositiin-table-of-pakistan-pdf/267248098
  // ---- Balochistan
  D('balochi_biryani', 'Balochi biryani', 'balochi biryani baloch biryani quetta biryani بلوچی بریانی', 'rice', 'plate', 350, ['mutton', 92], [['rice', 88], ['onion', 55], ['tomato', 32], ['dahi', 24], ['spices', 4]], F('ghee', 10, 20, 24)), // from a recipe: https://pakistanirecipes.pages.dev/recipes/biryani/balochi-biryani/
  D('dampukht_chicken', 'Balochi dampukht chicken', 'chicken dampukht murgh dampukht dumpukht chicken dam pukht chicken چکن دم پخت', 'curry', 'portion', 300, ['chicken', 165], [['chickenSkin', 15], ['onion', 60], ['tomato', 40], ['spices', 2]], F('ghee', 9, 15, 18)), // from a recipe: https://pakistanirecipes.pages.dev/recipes/dampukht/balochi-dampukht-chicken/
  D('balochi_tikka', 'Balochi tikka (mutton boti)', 'balochi tikka mutton tikka balochi balochi boti بلوچی تکہ', 'bbq', 'skewer', 130, ['mutton', 175], [['dahi', 20], ['spices', 3]], F('oil', 7, 11, 13)), // from a recipe: https://pakistanirecipes.pages.dev/recipes/tikka-boti/balochi-tikka/
  D('bakri_doodh', 'Bakri ka doodh (goat milk)', 'bakri ka doodh goat milk bakray ka doodh بکری کا دودھ', 'drink', 'glass', 250, null, [['goatMilk', 250]], NOFAT), // measured: https://www.gov.uk/government/publications/composition-of-foods-integrated-dataset-cofid
  D('angoor', 'Angoor (grapes)', 'angoor grapes sundarkhani angur kishmishi angoor انگور', 'fruit', 'serving', 80, null, [['grapes', 80]], NOFAT), // measured: https://www.slideshare.net/slideshow/food-compositiin-table-of-pakistan-pdf/267248098
  D('anar', 'Anar (pomegranate)', 'anar pomegranate qandhari anar anaar انار', 'fruit', 'serving', 100, null, [['pomegranate', 100]], NOFAT), // measured: https://www.slideshare.net/slideshow/food-compositiin-table-of-pakistan-pdf/267248098
  D('cherry', 'Cherry', 'cherry cherries چیری', 'fruit', 'serving', 80, null, [['cherry', 80]], NOFAT), // measured: https://www.gov.uk/government/publications/composition-of-foods-integrated-dataset-cofid
  D('sarda', 'Sarda / garma melon', 'sarda garma chaman melon sarda melon گرما سردا', 'fruit', 'serving', 150, null, [['yellowMelon', 150]], NOFAT), // measured: https://www.gov.uk/government/publications/composition-of-foods-integrated-dataset-cofid
  D('badam', 'Badam (almonds)', 'badam badaam almond almonds بادام', 'snack', 'handful', 30, null, [['almond', 30]], NOFAT), // measured: https://www.gov.uk/government/publications/composition-of-foods-integrated-dataset-cofid
  D('pista', 'Pista (pistachios, shelled)', 'pista pistachio pistachios پستہ', 'snack', 'handful', 30, null, [['pistachio', 30]], NOFAT), // measured: https://www.gov.uk/government/publications/composition-of-foods-integrated-dataset-cofid
  D('shinay', 'Shinay (wild pistachio)', 'shinay shinay shne gwan jangli pista شنے', 'snack', 'handful', 30, null, [['pistachio', 30]], NOFAT, { conf: 'low' }), // weak: https://www.gov.uk/government/publications/composition-of-foods-integrated-dataset-cofid
  D('chilgoza', 'Chilgoza (pine nuts, shelled)', 'chilgoza chilghoza pine nuts zanghozay چلغوزہ', 'snack', 'handful', 30, null, [['chilgoza', 30]], NOFAT), // measured: https://www.slideshare.net/slideshow/food-compositiin-table-of-pakistan-pdf/267248098
  D('kishmish', 'Kishmish (raisins)', 'kishmish raisins munakka kismis کشمش', 'fruit', 'handful', 30, null, [['raisins', 30]], NOFAT), // measured: https://www.slideshare.net/slideshow/food-compositiin-table-of-pakistan-pdf/267248098
  D('anjeer_khushk', 'Anjeer, dried (figs)', 'khushk anjeer dried figs anjeer sukhi anjeer خشک انجیر', 'fruit', 'serving', 30, null, [['figDried', 30]], NOFAT), // measured: https://www.gov.uk/government/publications/composition-of-foods-integrated-dataset-cofid
  D('aloo_bukhara_khushk', 'Aloo bukhara, dried (prunes)', 'khushk aloo bukhara prunes sukha aloo bukhara خشک آلو بخارا', 'fruit', 'serving', 30, null, [['prunes', 30]], NOFAT), // measured: https://www.gov.uk/government/publications/composition-of-foods-integrated-dataset-cofid
  D('kaddu_beej', 'Kaddu ke beej (pumpkin seeds)', 'kaddu ke beej pumpkin seeds namkeen beej کدو کے بیج', 'snack', 'handful', 30, null, [['pumpkinSeeds', 30]], NOFAT), // measured: https://www.gov.uk/government/publications/composition-of-foods-integrated-dataset-cofid
  D('suraj_mukhi_beej', 'Suraj mukhi ke beej (sunflower seeds)', 'suraj mukhi ke beej sunflower seeds سورج مکھی کے بیج', 'snack', 'handful', 30, null, [['sunflowerSeeds', 30]], NOFAT), // measured: https://www.gov.uk/government/publications/composition-of-foods-integrated-dataset-cofid
  D('magaz', 'Char magaz (melon seeds)', 'char magaz chaar maghaz charmagaz melon seeds kharbooza ke beej چار مغز', 'snack', 'handful', 15, null, [['melonSeeds', 15]], NOFAT), // measured: https://www.gov.uk/government/publications/composition-of-foods-integrated-dataset-cofid
  // ---- Gilgit-Baltistan
  D('apricot_gosht', 'Khubani gosht (Gilgit apricot and lamb)', 'khubani gosht apricot gosht khubani wala gosht gilgit apricot gosht خوبانی گوشت', 'curry', 'katori', 240, ['mutton', 110], [['apricotDried', 42], ['onion', 45], ['spices', 5]], F('ghee', 9, 16, 19)), // from a recipe: https://pakistanirecipes.pages.dev/recipes/balochi-rosh/gilgit-apricot-gosht/
  D('chicken_chapshuro', 'Chicken chapshuro', 'chicken chapshuro chicken chapshoro chicken chap shuro چکن چھپشورو', 'bread', 'serving', 210, ['chickenMince', 75], [['atta', 65], ['onion', 30], ['spices', 3]], F('ghee', 7, 11, 13)), // from a recipe: https://pakistanirecipes.pages.dev/recipes/chapshuro/chicken-chapshuro/
  D('buckwheat_phitti', 'Buckwheat phitti (apricot and walnut)', 'baro phitti kutu phitti buckwheat breakfast hunza giyaling phitti بکویٹ پھٹی', 'bread', 'serving', 140, null, [['buckwheat', 55], ['apricotDried', 22], ['walnut', 13]], F('oil', 9, 13, 16)), // from a recipe: https://pakistanirecipes.pages.dev/recipes/phitti/phitti/
  D('khubani_taza', 'Khubani, fresh (apricot)', 'khubani apricot apricots fresh khubani zardalu خوبانی', 'fruit', 'serving', 80, null, [['apricotFresh', 80]], NOFAT), // measured: https://www.slideshare.net/slideshow/food-compositiin-table-of-pakistan-pdf/267248098
  D('khubani_khushk', 'Khubani, dried (apricot)', 'khushk khubani dried apricots phator batering sukhi khubani خشک خوبانی', 'fruit', 'serving', 30, null, [['apricotDried', 30]], NOFAT), // measured: https://www.slideshare.net/slideshow/food-compositiin-table-of-pakistan-pdf/267248098
  D('toot_khushk', 'Dried mulberries', 'khushk toot dried mulberry sukha shahtoot biranch خشک توت', 'fruit', 'handful', 30, null, [['mulberryDried', 30]], NOFAT, { conf: 'low' }), // weak: https://www.slideshare.net/slideshow/food-compositiin-table-of-pakistan-pdf/267248098
  // ---- Azad Kashmir
  D('rogan_josh', 'Rogan josh', 'rogan josh roghan josh kashmiri rogan josh روغن جوش', 'curry', 'katori', 240, ['lamb', 120], [['dahi', 55], ['onion', 15], ['spices', 8]], F('ghee', 10, 18, 22)), // from a recipe: https://pakistanirecipes.pages.dev/recipes/rogan-josh/kashmiri-rogan-josh/
  D('tabak_maaz', 'Tabak maaz (fried ribs)', 'tabak maaz tabakmaaz kabargah qabargah kashmiri ribs طبق ماز', 'fried', 'piece', 90, ['lamb', 110], [['milk', 25], ['spices', 3]], F('ghee', 7, 11, 13)), // from a recipe: https://pakistanirecipes.pages.dev/recipes/tabak-maaz/kashmiri-tabak-maaz/
  D('shab_deg', 'Shab deg (overnight turnip and meat)', 'shab deg shabdeg shab daig شب دیگ', 'curry', 'bowl', 350, ['mutton', 90], [['beefMince', 45], ['turnip', 85], ['dahi', 45], ['onion', 70], ['cream', 18], ['almond', 5], ['spices', 7]], F('ghee', 20, 32, 38)), // from a recipe: https://www.sanjeevkapoor.com/Recipe/Shab-Deg.html
  D('haak_saag', 'Haak (Kashmiri greens)', 'haak haak saag haakh kashmiri saag ہاک', 'curry', 'katori', 160, null, [['haak', 125], ['spices', 2]], F('oil', 11, 20, 24)), // from a recipe: https://oteats.outlooktraveller.com/recipe/traditional-kashmiri-haak-saag-recipe-by-chefs-ashiq-mir-and-shafiq
  D('nadru_yakhni', 'Nadru yakhni (lotus stem in yogurt)', 'nadru yakhni nadroo yakhni lotus stem yakhni kamal kakri yakhni ندرو یخنی', 'curry', 'katori', 220, null, [['lotusStem', 100], ['dahi', 100], ['spices', 3]], F('ghee', 6, 12, 14)), // from a recipe: https://www.tribuneindia.com/news/archive/life-style/a-treat-from-the-valley-15077
  D('kashmiri_pulao', 'Kashmiri sweet pulao', 'kashmiri pulao kashmiri meetha pulao sweet pulao mewa pulao کشمیری پلاؤ', 'rice', 'plate', 300, null, [['rice', 95], ['milk', 38], ['almond', 6], ['pistachio', 4], ['raisins', 6], ['coconut', 3], ['sugar', 6]], F('ghee', 10, 15, 18)), // from a recipe: https://pakistanirecipes.pages.dev/recipes/pulao/kashmiri-pulao-sweet/
  D('kashmiri_naan', 'Kashmiri naan (nuts and raisins)', 'kashmiri naan kashmiri nan sweet naan mewa naan کشمیری نان', 'bread', 'naan', 140, null, [['maida', 62], ['sugar', 10], ['dahi', 7], ['khoya', 14], ['coconut', 3], ['raisins', 5], ['almond', 5], ['butter', 4]], F('oil', 4, 8, 10)), // from a recipe: https://pakistanirecipes.pages.dev/recipes/kashmiri-naan/kashmiri-naan/
  D('shufta', 'Shufta (nuts and paneer in syrup)', 'shufta shufta kashmiri mewa شفتہ', 'sweet', 'serving', 110, null, [['pistachio', 8], ['almond', 9], ['cashew', 8], ['walnut', 6], ['raisins', 9], ['coconut', 4], ['chuhara', 15], ['paneer', 20], ['sugar', 25]], F('ghee', 4, 8, 10)), // from a recipe: https://blessmyfoodbypayal.com/authentic-kashmiri-shufta-recipe/
  // 30 Dec 2026: the same foods as one serving.
  D('energy_drink', 'Energy drink (can)', 'energy drink red bull redbull monster sting energy', 'drink', 'can', 250, null, [['energyDrink', 250]], NOFAT),
  D('coconut_water', 'Coconut water', 'coconut water nariyal pani nariyal ka pani', 'drink', 'glass', 250, null, [['coconutWater', 250]], NOFAT),
  D('popcorn', 'Popcorn', 'popcorn pop corn makai phulay', 'snack', 'bowl', 25, null, [['popcornOil', 25]], NOFAT),
  D('popcorn_air', 'Popcorn, air-popped', 'popcorn air popped plain popcorn no oil', 'snack', 'bowl', 25, null, [['popcornAir', 25]], NOFAT),
  D('almond_milk', 'Almond milk (unsweetened carton)', 'almond milk unsweetened almond milk', 'drink', 'glass', 250, null, [['almondMilk', 250]], NOFAT),
  D('cottage_cheese', 'Cottage cheese', 'cottage cheese', 'side', 'katori', 150, null, [['cottageCheese', 150]], NOFAT),
  D('quinoa_cooked', 'Quinoa, cooked', 'quinoa', 'rice', 'cup', 160, null, [['quinoa', 160]], NOFAT),
  D('brown_rice', 'Brown rice, cooked', 'brown rice', 'rice', 'cup', 160, null, [['brownRice', 160]], NOFAT),
  D('brown_bread', 'Brown bread (slice)', 'brown bread whole wheat bread wholemeal bread brown toast', 'bread', 'slice', 28, null, [['brownBread', 28]], NOFAT, { topping: ['butter', 5, 'Butter or margarine'] }),
  D('salmon_plain', 'Salmon, cooked plain', 'salmon plain salmon', 'bbq', 'piece', 150, null, [['salmonCooked', 150]], NOFAT),
  D('broccoli_cooked', 'Broccoli, cooked', 'broccoli steamed broccoli boiled broccoli', 'side', 'katori', 100, null, [['broccoliCooked', 100]], NOFAT),
  D('kiwi', 'Kiwi', 'kiwi kiwis kiwi fruit kiwifruit', 'fruit', 'kiwi', 75, null, [['kiwi', 75]], NOFAT),
  // Plain foods said on their own: "tomato" was heard as tomato soup, "butter" as butter chicken, "egg whites" as white karahi.
  D('tomato_plain', 'Tomato (raw)', 'tomatoes tamatar', 'side', 'tomato', 100, null, [['tomato', 100]], NOFAT),
  D('cucumber_plain', 'Cucumber (raw)', 'cucumbers kheera', 'side', 'serving', 100, null, [['cucumber', 100]], NOFAT),
  D('carrot_plain', 'Carrot (raw)', 'carrots gajar', 'side', 'carrot', 60, null, [['carrot', 60]], NOFAT),
  D('spinach_plain', 'Spinach (plain)', 'plain spinach baby spinach', 'side', 'serving', 80, null, [['spinach', 80]], NOFAT),
  D('avocado_half', 'Avocado (half)', 'half avocado', 'fruit', 'half', 70, null, [['avocado', 70]], NOFAT),
  D('cheese_piece', 'Cheddar cheese (slice)', 'cheddar cheddar cheese cheese slice', 'side', 'slice', 20, null, [['cheese', 20]], NOFAT),
  D('paneer_plain', 'Paneer (plain)', 'plain paneer paneer cubes', 'side', 'serving', 50, null, [['paneer', 50]], NOFAT),
  D('egg_white', 'Egg white', 'egg whites', 'egg', 'egg white', 33, null, [['eggWhite', 33]], NOFAT),
  D('tofu_plain', 'Tofu (plain)', 'plain tofu', 'side', 'serving', 100, null, [['tofu', 100]], NOFAT),
  D('prawns_plain', 'Prawns, plain', 'plain prawns shrimp shrimps', 'bbq', 'serving', 85, ['shrimp', 100], [], NOFAT),
  D('peanut_butter', 'Peanut butter (1 tablespoon)', 'peanut butter', 'side', 'tbsp', 16, null, [['peanutButter', 16]], NOFAT),
  D('dark_chocolate', 'Dark chocolate (2 squares)', 'dark chocolate', 'sweet', 'serving', 20, null, [['darkChocolate', 20]], NOFAT),
];
export const DISH = Object.fromEntries(DISHES.map(d => [d.id, d]));
const fam = (name, ids) => FAM(name, ids.map(id => DISH[id]));
fam('Bread', ['roti', 'khubz', 'kerala_parotta', 'khameer', 'regag', 'chapati_thin', 'tandoori_roti', 'naan', 'garlic_naan', 'roghni_naan', 'kulcha', 'taftan', 'sheermal', 'paratha', 'lachha_paratha', 'aloo_paratha', 'anda_paratha', 'puri', 'makki_roti', 'bakarkhani', 'bread_slice', 'cheese_naan', 'chicken_cheese_paratha']);
fam('Rice', ['plain_rice', 'zeera_rice', 'matar_pulao', 'chicken_pulao', 'beef_pulao', 'chicken_biryani', 'mutton_biryani', 'khichdi', 'hyderabadi_biryani', 'sindhi_biryani', 'bombay_biryani', 'memon_akhni', 'kari_chawal']);
fam('Daal', ['daal_masoor', 'daal_moong', 'daal_chana', 'daal_mash', 'daal_makhani', 'rajma', 'cholay']);
fam('Chicken salan', ['chicken_karahi', 'chicken_handi', 'chicken_qorma', 'chicken_salan', 'chicken_jalfrezi', 'butter_chicken', 'white_karahi', 'tawa_chicken']);
fam('Mutton and beef', ['mutton_karahi', 'mutton_qorma', 'aloo_gosht', 'palak_gosht', 'nihari', 'haleem', 'qeema', 'qeema_matar', 'kaleji', 'mutton_nihari', 'khichda']);
fam('Kebab', ['seekh_kebab', 'chapli_kebab', 'shami_kebab', 'reshmi_kebab', 'gola_kebab', 'behari_boti']);
fam('Namak mandi', ['lamb_tikka', 'lamb_sajji', 'mutton_chops', 'mutton_rosh', 'batair', 'namkeen_gosht', 'lamb_sajji_kg']);
fam('Fried snacks', ['samosa', 'keema_samosa', 'kachori', 'aloo_tikki', 'pakora']);
fam('Chicken tikka', ['chicken_breast_plain', 'chicken_tikka', 'chicken_tikka_chest', 'chicken_boti', 'malai_boti']);
fam('Pizza', ['pizza_slice', 'cheesy_pizza_slice']);
fam('Pasta', ['creamy_pasta', 'spaghetti_bolognese', 'pasta_arrabbiata', 'mac_and_cheese', 'lasagna', 'chicken_parmesan']);
fam('Asian (café)', ['chow_mein', 'chilli_chicken', 'ramen', 'pad_thai', 'teriyaki_chicken_rice', 'thai_green_curry', 'dumplings', 'sushi_roll', 'poke_bowl', 'bao', 'prawn_tempura']);
fam('Burger', ['zinger_burger', 'mighty_zinger', 'beef_burger', 'chicken_burger', 'anda_shami_burger', 'bun_kebab']);
fam('Fried chicken', ['fried_chicken', 'broast', 'nuggets', 'wings', 'dhaka_chicken']);
fam('Mithai', ['mithai', 'laddu', 'gulab_jamun', 'sohan_halwa', 'shahi_tukra']);
fam('Eggs', ['boiled_egg', 'anda_fry', 'omelette', 'scrambled_eggs', 'anda_curry']);
fam('Breakfast (café)', ['pancakes', 'waffles', 'french_toast', 'eggs_benedict', 'english_breakfast', 'avocado_toast', 'shakshuka', 'bagel_cream_cheese', 'peanut_butter_toast', 'oatmeal', 'granola_yogurt', 'cereal_milk', 'croissant_sandwich', 'sourdough_toast', 'acai_bowl', 'chicken_waffles', 'savoury_crepe']);
fam('Sandwiches and wraps', ['club_sandwich', 'grilled_sandwich', 'panini', 'sub_6', 'chicken_wrap', 'doner_kebab', 'hot_dog']);
fam('Mexican', ['burrito', 'tacos', 'quesadilla', 'nachos']);
fam('Café mains', ['steak', 'grilled_chicken_meal', 'roast_chicken', 'peri_peri_chicken', 'grilled_fish', 'fish_and_chips', 'lamb_shank', 'risotto', 'salmon_fillet', 'lobster', 'grilled_prawns', 'tajine']);
fam('Starters (café)', ['fried_calamari', 'mozzarella_sticks', 'onion_rings', 'garlic_bread', 'dynamite_shrimp', 'burrata', 'carpaccio', 'ceviche', 'arancini', 'patatas_bravas', 'grilled_halloumi', 'bone_marrow']);
fam('Salads', ['salad', 'caesar_salad', 'greek_salad']);
fam('Soups', ['corn_soup', 'tomato_soup', 'cream_soup', 'miso_soup', 'tom_yum', 'hot_sour_soup', 'tom_kha']);
fam('Desserts (café)', ['cheesecake', 'brownie', 'tiramisu', 'lava_cake', 'creme_brulee', 'crepe', 'sundae', 'cake_slice', 'chocolate_chip_cookie', 'muffin', 'cinnamon_roll', 'banana_bread', 'croissant', 'donut', 'pastry', 'cupcake', 'scones', 'macarons', 'danish_pastry', 'pastel_de_nata', 'chimney_cake', 'tres_leches', 'eclair', 'lemon_tart', 'chocolate_mousse', 'churros', 'gelato', 'frozen_yogurt', 'cookie_skillet', 'baklava', 'umm_ali', 'mango_sticky_rice']);
fam('Gulf rice', ['chicken_mandi', 'lamb_mandi', 'chicken_machboos', 'lamb_machboos', 'fish_machboos', 'chicken_kabsa', 'chelo_rice', 'uzbek_plov']);
fam('Arabic grill', ['shish_tawook', 'mixed_grill', 'koobideh_kebab', 'joojeh_kebab', 'adana_kebab']);
fam('Manakish', ['manakish_zaatar', 'manakish_cheese', 'manakish_meat', 'pide']);
fam('Mezze', ['hummus', 'mutabbal', 'labneh', 'foul_medames', 'fattoush', 'tabbouleh', 'falafel', 'mezze_platter']);
fam('Coffee', ['latte', 'cappuccino', 'flat_white', 'spanish_latte', 'iced_latte', 'caramel_macchiato', 'frappuccino', 'iced_capp', 'coffee_cream_sugar', 'americano', 'espresso', 'mocha', 'hot_chocolate', 'matcha_latte', 'cold_brew', 'cortado', 'pour_over', 'iced_matcha', 'matcha_frappe']);
fam('Lassi and drinks', ['chai', 'chai_no_sugar', 'karak_chai', 'sugarcane_juice', 'sweet_lassi', 'salted_lassi', 'milkshake', 'smoothie', 'mint_lemonade', 'bubble_tea', 'iced_tea', 'cola', 'diet_cola', 'mango_lassi', 'kashmiri_chai', 'mocktail', 'bubble_tea_large']);
fam('Japanese', ['sashimi', 'nigiri', 'sushi_platter', 'udon', 'yakitori']);
fam('Chinese and Thai', ['peking_duck', 'mapo_tofu', 'hotpot', 'khao_suey']);
fam('Tawa offal', ['magaz_masala', 'brain_fry', 'gurda_kapura', 'takatak', 'testi_kebab']);
fam('South Indian', ['masala_dosa', 'medu_vada']);
export const family = d => (d?.fam ? DISHES.filter(x => x.fam === d.fam) : []);

// "1½ katori (≈300 g)", "2 rotis". Containers show grams so people can check against a scale.
export function serveLabel(d, n = 1) {
  const u = d.serve, many = n > 1 && u !== 'katori';
  const word = many ? (u.endsWith('s') ? u : u + 's') : u;
  const grams = ['katori', 'bowl', 'plate', 'cup', 'glass', 'portion'].includes(u) ? ` (≈${Math.round(d.cooked * n)} g)` : '';
  return `${fmtN(n)} ${word}${grams}`;
}
// Portions to the nearest quarter: ¼ katori of a shared karahi must not read "0 katori".
export const fmtN = n => {
  const q = Math.round((+n || 0) * 4) / 4, w = Math.floor(q), f = q - w, frac = f === 0.25 ? '¼' : f === 0.5 ? '½' : f === 0.75 ? '¾' : '';
  return w === 0 && frac ? frac : `${w}${frac}`;
};

// Size multipliers for breads people make in many sizes.
export const SIZES = [{ id: 's', label: 'Small', f: 0.7 }, { id: 'm', label: 'Medium', f: 1 }, { id: 'l', label: 'Large', f: 1.5 }];

const sum = (a, b) => a.map((v, i) => v + b[i]);
const nut = (ing, g) => { const r = ING[ing]; if (!r) throw new Error('unknown ingredient ' + ing); return [r[1], r[2], r[3], r[4], r[5]].map(v => v * g / 100); };
const pack = v => ({ kcal: v[0], protein: v[1], carbs: v[2], fat: v[3], fibre: v[4] });

export const hasFatChoice = d => d.fat.home + d.fat.restaurant + d.fat.shaadi > 0;
export const hasMeatChoice = d => !!d.meat && ['curry', 'rice'].includes(d.kind) && d.meat[0] !== 'egg';
export const hasOilChoice = d => hasFatChoice(d) && ['curry', 'rice'].includes(d.kind);

// One dish → nutrition. opts: servings, grams (overrides servings), style, meat, oil, size, topping,
// styleKnown (the user picked who cooked it — narrows the range), portionSd (photo portions are vaguer).
// The raw ingredients behind one logged dish, in grams for the whole portion. Shared by the calorie
// estimate and the weekly report (which counts veg, dairy, lentils and fish from the same numbers).
export function dishParts(d, opts = {}) {
  // A chain item: its generic dish's ingredients, scaled to the item's calories (the weekly report counts from these).
  if (d.fixed) {
    const s = opts.grams ? opts.grams / d.cooked : opts.servings ?? 1, g = DISH[d.generic];
    if (!g || !d.gk) return { servings: s, meat: [], base: [], fat: [] };
    return { ...dishParts(g, { style: 'restaurant', servings: s * d.fixed.kcal / d.gk }), servings: s };
  }
  const style = opts.style || 'home';
  const size = SIZES.find(s => s.id === opts.size)?.f ?? 1;
  const servings = opts.grams ? opts.grams / d.cooked : (opts.servings ?? 1) * (d.sizes ? size : 1);
  const meatF = hasMeatChoice(d) ? MEAT_SHARE.find(m => m.id === opts.meat)?.f ?? 1 : 1;
  const oilF = hasOilChoice(d) ? OIL_LEVEL.find(m => m.id === opts.oil)?.f ?? 1 : 1;
  // Taking more meat pieces leaves less room for gravy in the same katori, and the oil sits in the gravy.
  let gravyF = 1;
  if (d.meat && meatF !== 1) {
    const meatCooked = d.meat[1] * MEAT_YIELD;
    gravyF = Math.max(0.2, (d.cooked - meatCooked * meatF) / (d.cooked - meatCooked));
  }
  // fatTotal: the person said how much oil/ghee went in ("omelette, 1 teaspoon oil"): that replaces the recipe's own.
  const fatG = Number.isFinite(opts.fatTotal) ? opts.fatTotal / Math.max(0.01, servings) : d.fat[style] * oilF * (d.kind === 'curry' ? 0.3 + 0.7 * gravyF : gravyF);
  const fat = [[Number.isFinite(opts.fatTotal) && opts.fatType ? opts.fatType : d.fat.type, fatG]];
  if (opts.topping && d.topping) fat.push([d.topping[0], d.topping[1]]);
  // sugarTotal: the person said how much sugar went into a drink ("chai, 2 teaspoons sugar"): grams in everything they
  // drank, replacing the recipe's own sugar (js/foodsugar.js, 23 Dec 2026). 0 is "no sugar".
  let base = d.base.map(([ing, g]) => [ing, g * gravyF * servings]);
  if (Number.isFinite(opts.sugarTotal) && d.kind === 'drink') base = [...base.filter(([ing]) => ing !== 'sugar'), ['sugar', Math.max(0, opts.sugarTotal)]];
  return {
    servings,
    meat: d.meat ? [[d.meat[0], d.meat[1] * meatF * servings]] : [],
    base,
    fat: fat.map(([ing, g]) => [ing, g * servings]),
  };
}
const total = list => list.reduce((a, [ing, g]) => sum(a, nut(ing, g)), [0, 0, 0, 0, 0]);

// One dish → nutrition. opts: servings, grams (overrides servings), style, meat, oil, size, topping,
// styleKnown (the user picked who cooked it — narrows the range), portionSd (photo portions are vaguer).
export function estimateDish(d, opts = {}) {
  if (d.fixed) return fixedEstimate(d, opts);
  const P = dishParts(d, opts), servings = P.servings;
  const meat = total(P.meat), fat = total(P.fat), all = sum(sum(meat, total(P.base)), fat);
  const kcal = all[0], fatKcal = fat[0], meatKcal = meat[0];

  // Likely range (about ±1 SD): portion error on everything, plus fat error, plus meat-share error.
  const portionSd = opts.portionSd ?? (['curry', 'rice', 'side', 'snack'].includes(d.kind) || ['plate', 'portion'].includes(d.serve) ? 0.2 : 0.1);
  const fatSd = hasFatChoice(d) ? (opts.styleKnown ? 0.25 : 0.4) : 0;
  const sd = Math.sqrt((portionSd * kcal) ** 2 + (fatSd * fatKcal) ** 2 + (0.15 * meatKcal) ** 2);
  return {
    ...pack(all), grams: d.cooked * servings,
    low: round10(Math.max(0, kcal - sd)), high: round10(kcal + sd),
    parts: { fat: fatKcal, meat: meatKcal, rest: kcal - fatKcal - meatKcal },
    fatLabel: (opts.topping && d.topping ? FATS[d.topping[0]] : FATS[d.fat.type]) || 'Fat',
    fatGrams: P.fat.reduce((a, [, g]) => a + g, 0),
  };
}
const round10 = v => Math.round(v / 10) * 10;

// Food groups for the weekly report. Potatoes count as starch, not veg (WHO 5-a-day rule).
// 26 Dec 2026: orange and guava were missing from fruit. Corn on the cob stays a grain, as makki was. Achar is in no group:
// a teaspoon of oily, salty pickle is not a helping of vegetables.
export const GROUP = {
  veg: ['onion', 'tomato', 'spinach', 'sarson', 'peas', 'okra', 'cauliflower', 'carrot', 'capsicum', 'cucumber', 'mixedVeg', 'mushroom', 'turnip', 'lauki', 'tinda', 'karela', 'lotusStem', 'pumpkin', 'radish',
    'tori', 'methi', 'kulfa', 'mongray', 'haak', 'carrotJuice'],
  fruit: ['banana', 'apple', 'mango', 'dates', 'berries', 'apricotDried', 'watermelon', 'orange', 'guava',
    'apricotFresh', 'peach', 'plum', 'cherry', 'grapes', 'pomegranate', 'pear', 'loquat', 'lychee', 'jamun', 'mulberry', 'persimmon', 'pineapple', 'papaya', 'phalsa', 'strawberry', 'ber', 'sweetLime', 'grapefruit', 'muskmelon', 'yellowMelon', 'figFresh', 'datesFresh', 'chikoo', 'custardApple', 'blackberry', 'figDried', 'raisins', 'chuhara', 'prunes', 'mulberryDried'],
  dairy: ['dahi', 'milk', 'paneer', 'khoya', 'buffaloMilk', 'goatMilk'],
  legumes: ['masoor', 'moong', 'chanaDal', 'mash', 'kabuli', 'rajma', 'besan', 'toor', 'lobia', 'lobiaBoiled', 'chanaBoiled'],
  fish: ['fish', 'salmon', 'squid', 'crab'], redMeat: ['mutton', 'beef', 'beefMince', 'beefSteak', 'lamb'], poultry: ['chicken', 'chickenBreast', 'chickenMince', 'rabbit'], egg: ['egg', 'duckEgg'],
  wholeGrain: ['atta', 'dalia', 'oats', 'makki', 'bajra', 'barley', 'buckwheat', 'jowarRoti', 'cornBoiled'], refined: ['maida', 'rice', 'suji', 'vermicelli', 'bread', 'seviyanMilk'],
  sugar: ['sugar', 'gur', 'mangoChutney', 'mungiDabra', 'besanDabra', 'alsiPinni'], nuts: ['nuts', 'almond', 'walnut', 'pistachio', 'cashew', 'chilgoza', 'pumpkinSeeds', 'sunflowerSeeds', 'melonSeeds'], fat: ['oil', 'ghee', 'butter', 'cream', 'oliveOil', 'balai'],
};
export const GROUP_OF = Object.fromEntries(Object.entries(GROUP).flatMap(([g, ids]) => ids.map(id => [id, g])));
// Dairy as milk-equivalent grams (by calcium): paneer and khoya are concentrated milk.
export const MILK_EQ = { dahi: 1, milk: 1, paneer: 3, khoya: 4, buffaloMilk: 1, goatMilk: 1 }; // buffalo and goat milk counted as cow's milk, gram for gram

/** Raw ingredients behind a logged food, [[ingredient, grams]], or null for INDB recipes (no breakdown). */
export function ingredientsOf(ref, opts = {}) {
  if (ref.t === 'dish') { const d = DISH[ref.id]; if (!d) return null; const P = dishParts(d, opts); return [...P.meat, ...P.base, ...P.fat]; }
  if (ref.t === 'ing') return ING[ref.id] ? [[ref.id, opts.grams ?? 100]] : null;
  return null;
}

/**
 * A recipe whose frying oil was counted as eaten (30 Dec 2026: "kela" offered a bowl of kofta curry at 4,560 kcal, "chops" one
 * chop at 2,323). A cooked dish that is 40 g fat in every 100 g, or a fatty one over 1,000 kcal a serving, is not what a person
 * eats [J]. It is no longer offered in search; one already in a log keeps its saved figures.
 */
export const oilCounted = r => r[5] >= 40 || (r[5] >= 20 && r[2] * (r[8] || 100) / 100 > 1000);
/** The databank gives some recipes as the whole cake, pie or baking dish. Those start at 100 g instead. [J] */
export const servingGrams = r => (r[8] && r[2] * r[8] / 100 <= 800 && r[8] <= 700 ? r[8] : 100);
export const servingUnit = r => (servingGrams(r) === r[8] ? r[7] || 'serving' : '100 g');
// INDB recipe → nutrition (values are per 100 g; serving grams from INDB's own serving size).
export function estimateIndb(row, opts = {}) {
  const [, , kcal, p, c, f, fib, , , fried] = row;
  const grams = opts.grams ?? (opts.servings ?? 1) * servingGrams(row);
  const m = grams / 100, k = kcal * m;
  return { kcal: k, protein: p * m, carbs: c * m, fat: f * m, fibre: fib * m, grams, low: round10(k * 0.8), high: round10(k * 1.2),
    parts: { fat: f * m * 9, meat: 0, rest: k - f * m * 9 }, fried: !!fried };
}
export function estimateIng(id, grams = 100) {
  const v = nut(id, grams);
  return { ...pack(v), grams, low: round10(v[0] * 0.95), high: round10(v[0] * 1.05), parts: { fat: v[3] * 9, meat: 0, rest: v[0] - v[3] * 9 } };
}

// A food reference stored in the log: { t: 'dish'|'indb'|'ing', id }.
const INDB_BY = Object.fromEntries(INDB.map(r => [r[0], r]));
export function lookup(ref) {
  if (ref.t === 'dish') return DISH[ref.id] && { ref, name: DISH[ref.id].name, food: DISH[ref.id] };
  if (ref.t === 'indb') return INDB_BY[ref.id] && { ref, name: INDB_BY[ref.id][1], food: INDB_BY[ref.id] };
  if (ref.t === 'ing') return ING[ref.id] && { ref, name: ING[ref.id][0], food: ING[ref.id] };
  if (ref.t === 'bc') return PRODUCTS[ref.id] && { ref, name: PRODUCTS[ref.id].name, food: PRODUCTS[ref.id] };
  return null;
}
export function estimate(ref, opts = {}) {
  if (ref.t === 'dish') return estimateDish(DISH[ref.id], opts);
  // A recipe that is not in this build (tools/indb.json can leave them all out, audit E05): not known, never 0 and never an
  // error. The meal keeps the figures saved with it.
  if (ref.t === 'indb') return INDB_BY[ref.id] ? estimateIndb(INDB_BY[ref.id], opts) : { kcal: null, protein: null, carbs: null, fat: null, fibre: null, grams: opts.grams ?? null, low: null, high: null, parts: { fat: 0, meat: 0, rest: 0 }, missing: true };
  if (ref.t === 'bc') return PRODUCTS[ref.id] ? estimateProduct(PRODUCTS[ref.id], opts) : { kcal: 0, protein: 0, carbs: 0, fat: 0, fibre: 0, grams: 0, low: 0, high: 0, parts: { fat: 0, meat: 0, rest: 0 } };
  return estimateIng(ref.id, opts.grams ?? 100);
}

// Packaged foods from a barcode (Open Food Facts). Label values are per 100 g, so they're precise.
const PRODUCTS = {};
export const registerProduct = p => { if (p?.code) PRODUCTS[p.code] = p; return p; };
// A nutrient the label doesn't give (null or missing in per100) stays null here, never 0: null × grams would quietly
// become 0 and then add to the day as "no protein" (13 Dec 2026 review, food.md F4). `unknown` names those nutrients
// so the log can show them as unknown.
const PRODUCT_MACROS = ['protein', 'carbs', 'fat', 'fibre'];
export const SALT_LABEL_FACTOR = 2.5; // g of salt declared per g of sodium: Regulation (EU) No 1169/2011, Annex I
const per100Of = (v, key, m) => { const x = v?.[key]; return x == null || x === '' || !Number.isFinite(+x) ? null : +x * m; };
export function estimateProduct(p, opts = {}) {
  const grams = opts.grams ?? (opts.servings ?? 1) * (p.servingG || 100), m = grams / 100, v = p.per100 || {};
  const k = per100Of(v, 'kcal', m) ?? 0;
  const [protein, carbs, fat, fibre] = PRODUCT_MACROS.map(key => per100Of(v, key, m));
  const unknown = PRODUCT_MACROS.filter(key => per100Of(v, key, m) === null);
  // 25 Dec 2026 (micronutrients): the label's salt, as sodium in mg, when the label gives it; else absent (never 0).
  // Salt on a label is sodium × 2.5 by definition (Regulation (EU) No 1169/2011, Annex I, which Open Food Facts follows),
  // so sodium mg = salt g × 1000 / 2.5. Kept on the log entry (js/food.js entryFrom) for the sodium line on the
  // vitamins and minerals card (js/micros-main.js sodiumFloor, switch microsPackagedSodium).
  const salt = per100Of(v, 'salt', m), sodiumMg = salt === null || salt < 0 ? null : salt * 1000 / SALT_LABEL_FACTOR;
  return { kcal: k, protein, carbs, fat, fibre, grams, ...(unknown.length ? { unknown } : {}), ...(sodiumMg === null ? {} : { sodiumMg }),
    low: round10(k * 0.95), high: round10(k * 1.05), parts: { fat: fat == null ? null : fat * 9, meat: 0, rest: fat == null ? null : k - fat * 9 } };
}

// ---------- Restaurant-chain items (js/food-chains.js, pk-foods CHAINS research 2026-12-10) ----------
// Branded menu items keyed chain + country ("KFC Zinger (UAE)"), each linked to the generic dish it is a version of.
// Their nutrition is fixed (the chain's table, a database, or a recipe estimate), not worked out from a recipe here.
// They live in DISH (so a logged one works everywhere) but not in DISHES, which the meal reader and the voice matcher
// walk: a chain item is only chosen when the chain or the item's own name is said (js/voicetier.js).
export const COUNTRY_NAME = { AE: 'UAE', PK: 'Pakistan', GB: 'UK', US: 'USA' };
export const CHAIN_INFO = Object.fromEntries(CHAINS.map(c => [c.chain, c]));
const chainLabel = c => c.replace(/\s*\(.*?\)/g, '').trim();
// Uncertainty around a fixed figure: a chain's own table is tight; another country's table, a database or a recipe less so.
const BASIS_SD = { official: 0.1, official_abroad: 0.15, third_party: 0.15, estimate: 0.25 };
export const CHAIN_DISHES = CHAIN_ITEMS.map(r => {
  const g = DISH[r.base], ge = g ? estimateDish(g, { style: 'restaurant' }) : null, m = r.mult || 1;
  let { kcal, p, c, f } = r, scaled = null;
  // Calories only (UK menus must show calories, not macros), or nothing usable: the generic dish fills the gaps,
  // scaled to the item's calories, and says so.
  if (kcal == null && ge) { kcal = ge.kcal * m; p = ge.protein * m; c = ge.carbs * m; f = ge.fat * m; scaled = 'all'; }
  else if (ge && [p, c, f].some(v => v == null)) {
    // The published macros stay; the missing ones share the calories left over, in the generic dish's proportions.
    const known = (p ?? 0) * 4 + (c ?? 0) * 4 + (f ?? 0) * 9, gm = { p: ge.protein * 4, c: ge.carbs * 4, f: ge.fat * 9 };
    const missE = (p == null ? gm.p : 0) + (c == null ? gm.c : 0) + (f == null ? gm.f : 0), k = Math.max(0, kcal - known) / (missE || 1);
    p ??= gm.p * k / 4; c ??= gm.c * k / 4; f ??= gm.f * k / 9; scaled = 'macros';
  }
  const fibre = ge ? ge.fibre * kcal / ge.kcal : 0;
  const label = chainLabel(r.chain), info = CHAIN_INFO[r.chain] || { words: [], say: [] };
  return {
    id: r.id, name: `${label} ${r.item} (${COUNTRY_NAME[r.cc] || r.cc})`, alias: [...r.keys, ...info.words, r.ur].filter(Boolean).join(' '),
    kind: g?.kind || 'fastfood', serve: r.serve, cooked: r.g || (g ? Math.round(g.cooked * kcal / ge.kcal) : 200), meat: null, base: [], fat: NOFAT,
    fixed: { kcal, protein: p, carbs: c, fat: f, fibre }, chain: r.chain, chainLabel: label, country: r.cc, item: r.item, keys: r.keys,
    basis: r.basis, table: r.table, scaled, generic: r.base, baseGuess: !!r.baseGuess, gk: ge?.kcal || 0, gramsGuess: !r.g, src: r.src, note: r.note || '',
  };
});
for (const d of CHAIN_DISHES) { if (DISH[d.id]) throw new Error('chain item id clashes with a dish: ' + d.id); DISH[d.id] = d; }
function fixedEstimate(d, opts = {}) {
  const s = opts.grams ? opts.grams / d.cooked : opts.servings ?? 1, f = d.fixed, k = f.kcal * s, sd = BASIS_SD[d.basis] ?? 0.25;
  return { kcal: k, protein: f.protein * s, carbs: f.carbs * s, fat: f.fat * s, fibre: f.fibre * s, grams: d.cooked * s,
    low: round10(k * (1 - sd)), high: round10(k * (1 + sd)), parts: { fat: f.fat * 9 * s, meat: 0, rest: k - f.fat * 9 * s },
    fatLabel: 'Fat', fatGrams: 0, basis: d.basis };
}
/** The small "where the numbers come from" hint for a chain item: "official values", "official UK values", "QK estimate". */
export function basisHint(d) {
  if (!d?.chain) return '';
  const h = { official: 'official values', official_abroad: `official ${COUNTRY_NAME[d.table] || d.table} values`, third_party: 'published values (not the chain’s own)', estimate: 'QK estimate' }[d.basis] || 'QK estimate';
  return h + (d.scaled === 'macros' ? ' · macros estimated' : d.scaled === 'all' ? ' · from the generic dish' : '');
}

// The person's country (profile.shopsIn: pk, ae, gulf, uk, na, other), so their country's chain items come first.
let HOME_CC = null;
const SHOPS_CC = { pk: 'PK', ae: 'AE', gulf: 'AE', uk: 'GB', na: 'US' };
export function setHomeCountry(where) { const w = String(where || ''); HOME_CC = SHOPS_CC[w.toLowerCase()] || (COUNTRY_NAME[w.toUpperCase()] ? w.toUpperCase() : null); return HOME_CC; }
export const homeCountry = () => HOME_CC;
const keyNorm = s => String(s).toLowerCase().replace(/[’']/g, '').replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim();
/**
 * Chain items whose own name is `words` ("zinger" → KFC Zinger in each country), the person's country first.
 * `cc` overrides the profile's country. Without a country every version is listed.
 */
export function chainVersions(words, { cc = HOME_CC, chain = null, onlyHome = false } = {}) {
  const q = keyNorm(words); if (!q) return [];
  const hits = CHAIN_DISHES.filter(d => (!chain || d.chain === chain) && d.keys.includes(q));
  const mine = cc ? hits.filter(d => d.country === cc) : [];
  return onlyHome && cc ? mine : [...mine, ...hits.filter(d => !mine.includes(d))];
}

// Search: desi dish models first (they handle oil and portions), then INDB recipes, then ingredients.
const norm = s => String(s).toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
// Built on the first search, not at start-up: normalising ~3,000 names took about 20 ms of start-up on a laptop
// (about 80 ms on a mid-range phone) for a screen most opens never reach (domain training, 10 Dec 2026).
let INDEX_ = null;
const buildIndex = () => [
  ...DISHES.map(d => ({ ref: { t: 'dish', id: d.id }, name: d.name, alias: d.alias, hay: norm(d.name + ' ' + d.alias), rank: 0 })),
  ...CHAIN_DISHES.map(d => ({ ref: { t: 'dish', id: d.id }, name: d.name, alias: d.alias, hay: norm(d.name + ' ' + d.alias), rank: 0, chain: d })),
  ...INDB.filter(r => !oilCounted(r)).map(r => ({ ref: { t: 'indb', id: r[0] }, name: r[1], hay: norm(r[1]), rank: 1, fried: !!r[9] })),
  ...Object.entries(ING).map(([id, r]) => ({ ref: { t: 'ing', id }, name: r[0], hay: norm(r[0] + ' ' + id), rank: 2 })),
];
const index = () => (INDEX_ ||= buildIndex());
// Every typed word must be in the name or its aliases; then ranked by how the NAME matches (js/foodrank.js): the
// food typed first ("apple" → Apple, not apple pie), desi models before recipes within a tier.
function strictSearch(q) {
  const words = norm(q).split(' ').filter(Boolean);
  if (!words.length) return [];
  const hits = index().filter(e => words.every(w => e.hay.includes(w))).map(e => ({ ...e, kind: e.ref.t, key: `${e.ref.t}:${e.ref.id}` }));
  // Chain items: the person's country's version of the item they named goes first ("zinger" → KFC Zinger (UAE) in the
  // UAE); other countries' versions sit below everything else in their tier. No country set: every version is listed.
  const qk = keyNorm(q), cc = HOME_CC;
  const itemPart = d => { let t = ` ${qk} `; for (const w of CHAIN_INFO[d.chain]?.words || []) t = t.replace(` ${w} `, ' '); return t.trim(); };
  for (const h of hits) if (h.chain) { h.first = !!cc && h.chain.country === cc && h.chain.keys.includes(itemPart(h.chain)); h.later = !!cc && h.chain.country !== cc; delete h.chain; }
  return rankHits(q, hits);
}
// Whole words of every name and alias, with how many foods use each (for spelling help).
let VOCAB_ = null;
const vocab = () => {
  if (VOCAB_) return VOCAB_;
  VOCAB_ = new Map();
  for (const e of index()) for (const w of new Set(e.hay.split(' '))) if (w) VOCAB_.set(w, (VOCAB_.get(w) || 0) + 1);
  return VOCAB_;
};
/** The list's word a misspelt word most likely means ("biryanni" → "biryani"), or null. Words of 4+ letters only. */
export function spellFix(w) {
  if (w.length < 4 || /\d/.test(w)) return null;
  const sk = skeleton(w), max = w.length >= 7 ? 2 : 1;
  let best = null;
  for (const [v, n] of vocab()) {
    if (v.length < 3 || Math.abs(v.length - w.length) > 2 || v === w) continue;
    const same = skeleton(v) === sk && sk.length >= 2;
    if (!same && v[0] !== w[0]) continue;
    const d = rawLev(w, v);
    if (d > (same ? 3 : max)) continue;
    if (d / Math.max(w.length, v.length) > 0.34) continue; // more than a third of the word changed: a different word ("milo" is not "malida")
    const score = d * 2 + (same ? 0 : 1.5) - Math.min(1.5, Math.log10(1 + n) / 2);
    if (!best || score < best.score) best = { v, score };
  }
  return best ? best.v : null;
}
const ALWAYS_SWAP = new Set(['nan']); // "nan" is a word in the list (nan khatai) but nearly always means naan
const KEEP_WORDS = new Set(['zero', 'diet', 'light', 'lite', 'sugarfree', 'skimmed', 'decaf', 'free']);
export const LOOSE_UNDER = 3; // fewer strict results than this, and the looser readings are tried too
/**
 * Food search. First the strict reading (every typed word in the name). When that finds little (under LOOSE_UNDER
 * foods), looser readings are added after it, each marked loose: Urdu script, other spellings and brand words
 * (js/foodrank.js rewrites), a spelling fix, then fewer words. A word the list does not know at all ("nan", an Urdu
 * word) is read the other way first, so "nan" shows naan above nankhatai. 14 Dec 2026 5/5 work (food).
 */
/** "coke light", "no sugar pepsi", "sprite sugar free": the words for a diet drink, so none is read as the sugary one. */
const FIZZY = '(?:coca ?cola|coke|cola|pepsi|sprite|7 ?up|fanta|mirinda|mountain dew|soft drink|cold drink|fizzy drink)', NO_SUGAR = '(?:no sugar|zero sugar|sugar[ -]?free|sugarless|without sugar|light|lite)';
const DIET_AFTER = new RegExp(`\\b${FIZZY}\\s+${NO_SUGAR}\\b`, 'gi'), DIET_BEFORE = new RegExp(`\\b${NO_SUGAR}\\s+${FIZZY}\\b`, 'gi');
export const dietWords = t => String(t || '').replace(DIET_AFTER, 'diet coke').replace(DIET_BEFORE, 'diet coke');
// A search for a diet drink never offers the sugary one beside it (30 Dec 2026).
export function search(q, limit = 30) { const r = searchAll(dietWords(q), limit); return r[0]?.ref?.id === 'diet_cola' ? r.filter(x => x.ref?.id !== 'cola') : r; }
function searchAll(q, limit = 30) {
  // 22 Dec 2026: a whole search that is a plain food's Roman Urdu name ("anda", "doodh", "nimbu pani") opens with that
  // food (js/foodrank.js PLAIN_AS): its exact matches, or its best three when nothing matches exactly. Everything the
  // typed words find follows, in the usual order, so nothing that showed before is lost.
  const lead = plainFood(q), rest = searchTyped(q, limit);
  if (!lead) return rest;
  const all = strictSearch(lead), exact = all.filter(h => h.tier === 1), head = exact.length ? exact : all.slice(0, 3), keys = new Set(head.map(h => h.key));
  return [...head.map(h => ({ ...h, first: true, plainFor: lead })), ...rest.filter(h => !keys.has(h.key))].slice(0, limit);
}
function searchTyped(q, limit = 30) {
  const strict = strictSearch(q), words = norm(q).split(' ').filter(Boolean);
  if (!words.length) return [];
  const V = vocab(), known = w => V.has(w) && !ALWAYS_SWAP.has(w), unknown = words.filter(w => !known(w));
  if (strict.length >= LOOSE_UNDER && !unknown.length) return strict.slice(0, limit);
  const seen = new Set(), out = [], first = [];
  const take = (list, into, why, alt) => { for (const h of list) if (!seen.has(h.key)) { seen.add(h.key); into.push(why ? { ...h, loose: why, readAs: alt } : h); } };
  const alts = rewrites(q, known);
  // A word the list has never seen: the sure rewrites (Urdu script, known other spellings) lead when they find a food by name.
  if (unknown.length || alts.some(a => a.why === 'urdu')) for (const a of alts.filter(a => a.why !== 'fewer words')) take(strictSearch(a.q).filter(h => h.tier <= 2).map(h => ({ ...h, first: true })), first, a.why, a.q);
  take(strict, out);
  if (first.length + out.length < LOOSE_UNDER) {
    for (const a of alts) take(strictSearch(a.q), out, a.why, a.q);
    const base = (alts.find(a => a.why === 'urdu')?.q || norm(q)).split(' ').filter(Boolean);
    if (first.length + out.length < LOOSE_UNDER) { // spelling
      const fixed = base.map(w => (known(w) ? w : spellFix(w) || w));
      if (fixed.join(' ') !== base.join(' ')) take(strictSearch(fixed.join(' ')), out, 'spelling', fixed.join(' '));
      // Nothing at all: one word may be a real word spelt like another ("makhni" for "makhani").
      if (!first.length && !out.length) for (let i = 0; i < base.length; i++) { const v = spellFix(base[i]); if (v) { const alt = base.map((w, j) => (j === i ? v : w)).join(' '); take(strictSearch(alt), out, 'spelling', alt); } }
      // A word that changes the food ("zero", "diet") is never dropped: better nothing than the sugary one.
      const guarded = fixed.some(w => KEEP_WORDS.has(w) && !index().some(e => e.hay.includes(w)));
      if (!guarded && first.length + out.length < LOOSE_UNDER) { // fewer words: drop what nothing matches, then one word at a time (the last word, the food itself, is kept longest)
        let rest = fixed.filter(w => !SEARCH_FILLER.has(w) && index().some(e => e.hay.includes(w)));
        if (rest.length && rest.length < fixed.length) take(strictSearch(rest.join(' ')), out, 'fewer words', rest.join(' '));
        for (let n = rest.length - 1; n >= 1 && first.length + out.length < LOOSE_UNDER && rest.length <= 5; n--) {
          for (let drop = 0; drop < rest.length && first.length + out.length < LOOSE_UNDER; drop++) {
            const sub = rest.filter((_, i) => i !== drop).slice(-n);
            take(strictSearch(sub.join(' ')), out, 'fewer words', sub.join(' '));
          }
          rest = rest.slice(1);
        }
      }
    }
  }
  return [...first, ...out].slice(0, limit);
}

/* ---------- Targets ---------- */
// Mifflin-St Jeor resting energy (best of the common equations for non-obese adults; Frankenfield 2005),
// times an activity factor, then a goal change. Protein 1.6–2.2 g/kg supports muscle while training
// (Morton 2018; ISSN 2017); the higher end when cutting.
// The food goal is its own setting. Until it's set, it follows the training goal chosen at sign-up.
const GAIN_GOALS = ['muscle', 'powerbuild', 'strength', 'glutes'];
export function dietGoal(p) {
  if (['lose', 'maintain', 'gain'].includes(p.dietGoal)) return p.dietGoal;
  return p.goal === 'lose' ? 'lose' : GAIN_GOALS.includes(p.goal) ? 'gain' : 'maintain';
}
// Daily movement from the job (Mifflin-St Jeor × these is the standard sedentary-to-active scale), and
// each training session's net cost: ~4 kcal per kg for an hour of weights and some cardio (MET ≈ 5, minus rest).
export const JOBS = [
  { id: 'desk', label: 'Desk job or student', f: 1.2 },
  { id: 'feet', label: 'On my feet a lot (teacher, shop, nurse)', f: 1.35 },
  { id: 'physical', label: 'Physical work (labour, delivery, farm)', f: 1.5 },
];
const SESSION_KCAL_PER_KG = 4;
/** Planned energy on a training day: one session at SESSION_KCAL_PER_KG (0 when no training days are set). */
export const sessionKcal = p => (+p.trainDays > 0 && +p.weightKg > 0 ? SESSION_KCAL_PER_KG * +p.weightKg : 0);
/** Lowest daily calories that keep energy availability (intake minus training, per kg of fat-free mass) at 30 or more
 * on a training day (IOC REDs consensus 2023, PMID 37752011; Loucks 2011). Fat-free mass from the body-fat figure the
 * person gave. 23 Dec 2026 (audit 03 finding 5): without one, fat-free mass is estimated from weight, height and sex
 * (Janmahasatian 2005, PMID 16176118) and the floor applies to leaner members only [J]: js/nutrition-targets.js. Before,
 * there was no floor at all without a body-fat figure, which is most members. */
export const EA_MIN = 30;
export function eaFloorKcal(p = {}) {
  const w = +p.weightKg, bf = +p.bodyFat, ex = sessionKcal(p);
  if (bf > 3 && bf < 60 && w > 30) return EA_MIN * w * (1 - bf / 100) + ex;
  return NT.eaFloorFallback(p, ex, EA_MIN);
}
export const kcalFloor = (sex, bmr) => Math.max(sex === 'female' ? 1200 : 1500, Math.round(bmr * 0.9));
export function maintenance(p) {
  const w = +p.weightKg, h = +p.heightCm, a = +p.age;
  if (!(w > 30 && h > 120 && a >= 14)) return null;
  const bmr = 10 * w + 6.25 * h - 5 * a + bmrSexTerm(p); // 23 Dec 2026: sex not given → the midpoint, never the male number by default (js/person.js)
  const job = JOBS.find(j => j.id === p.job);
  const training = Math.min(7, Math.max(0, +p.trainDays || 0)) * SESSION_KCAL_PER_KG * w / 7;
  // Sign-up's daily-steps answer (js/journey.js) comes first, then the job setting, then the older single setting.
  const fromSteps = dailyBurnFromSteps(bmr, w, p.stepsBand);
  // Recent dieting (MacroFactor asks this too; QK, 2026-12-02): after weeks of eating less, the body burns somewhat less
  // than the formula predicts (adaptive thermogenesis; Rosenbaum & Leibel 2010). A modest starting allowance only:
  // the check-ins correct it from their own weight trend.
  const adapt = NT.maternalStage(p) ? 1 : ({ recent: 0.95, long: 0.92 }[p.dieted] || 1); // 25 Dec 2026 (Twin brief 05): never in pregnancy, breastfeeding or recovery after a birth
  if (fromSteps) return { bmr, tdee: (fromSteps + training) * adapt, adapt };
  const tdee = (job ? bmr * job.f + training
    : bmr * ({ low: 1.375, mid: 1.55, high: 1.725 }[p.activity] || 1.55)) * adapt;
  return { bmr, tdee, adapt };
}
// Who never gets a calorie deficit, whatever they chose (accuracy audit, 2026-12-03): under 18s are still growing and
// adult equations and deficits don't apply (Lloyd 2014; eating-disorder risk); weight under the healthy range for
// height (index under 18.5, WHO; js/whtr.js underRange: a safety check a waist cannot replace) is already underweight; pregnancy and breastfeeding need a doctor or midwife, not a cut. They eat at maintenance, with a reason shown.
export const DEFICIT_HELD = Object.freeze({
  under18: 'Under 18 your body is still growing, so the app keeps you at maintenance and focuses on training and good food. If weight worries you, talk to a parent or your doctor.',
  underweight: 'Your weight is already below the healthy range for your height, so the app won\'t set a calorie cut. Please talk to your doctor before trying to lose weight.',
  pregnant: 'In pregnancy and while breastfeeding, the app doesn\'t set a calorie cut. Your doctor or midwife decides what you need.',
  recovery: 'While you recover after a birth, the app doesn\'t set a calorie cut. Your doctor or midwife can say when one is right for you.',
  stagePause: 'Your calorie cut was paused earlier. It stays paused until you choose to restart it.',
  break: 'Diet break: eating at maintenance until it ends.',
  // 23 Dec 2026: no period for 3 months while in a calorie cut (js/nutrition-targets.js fuelHeld; the Cycle helper's signal).
  fuel: NT.COND_HELD.fuel,
  hunger: NT.HUNGER_TEXT, // hungry days around a period, with her permission (29 Dec 2026)
});
export function deficitHeld(p = {}, now = Date.now()) {
  const a = +p.age;
  if (a && a < 18) return 'under18';
  if (underRange(p)) return 'underweight';
  // Breastfeeding shares the pregnancy reason and text: no cut (domaintrain, 10 Dec 2026; it was missed before).
  if ((p.healthFlags || []).some(f => f === 'pregnant' || f === 'breastfeeding') || p.pregnant === true || p.breastfeeding === true || !!p.health?.pregnant) return 'pregnant'; // health?.pregnant: the health question's own answer, which js/lifestage.js already read (25 Dec 2026, Twin brief 05)
  // The same answer from any screen holds the cut (13 Dec 2026 review, skin-genetics.md P0): pregnancy or breastfeeding
  // said in the Skin routine or Cycle set-up (js/lifestage.js setLifeStage). Trying for a baby or a recent birth alone don't.
  if (Object.values(p.lifeStageFrom || {}).some(v => v?.pregnant === true || v?.breastfeeding === true)) return 'pregnant';
  // 23 Dec 2026 (female brief; docs/clinical-review/life-stage.md LS-CUT-1, LS-CUT-2). Both only ever block [J]:
  //  • recovering after birth, said by her on any screen: no calorie cut set by the app (no weight-loss countdown);
  //  • a cut that a life stage paused does not restart by itself when the stage ends: she taps "Restart my cut".
  if (Object.values(p.lifeStageFrom || {}).some(v => v?.postpartum === true)) return 'recovery';
  if (p.stageCut?.paused === true) return 'stagePause';
  if (NT.fuelHeld() && p.sex === 'female') return 'fuel';
  if (+p.dietBreak?.until > now) return 'break';
  if (NT.hungerHeld(now) && p.sex === 'female' && !p.hungerOff && dietGoal(p) === 'lose') return 'hunger'; // a cut waits; someone maintaining or gaining is left alone
  return null;
}
/** Underweight, held at maintenance, and still losing (simulation finding, 12 Dec 2026): the app has nothing more to
 *  change, so it says so and points to a doctor. perWeek from js/weekly.js weightTrend over 28 days. Never a diagnosis. */
export const STILL_LOSING = 'Your weight is still going down, and it is already below the healthy range for your height. Please see your doctor soon. The app will not suggest anything that lowers it further.';
export function stillLosing(p = {}, trend = null, now = Date.now()) {
  return deficitHeld(p, now) === 'underweight' && !!trend && trend.spanDays >= 14 && trend.perWeek <= -0.2;
}
/** Under 18 and losing (12 Dec 2026): the adult height-and-weight cut-off does not apply to someone still growing, so no
 *  number is judged. A steady fall over three weeks or more is enough to say: tell a parent, see a doctor. */
export const STILL_LOSING_U18 = 'Your weight has been going down for a few weeks. Under 18 your body is still growing, so please tell a parent and check with your doctor. The app will not suggest anything that lowers your weight further.';
export const STILL_LOSING_TEXT = Object.freeze({ underweight: STILL_LOSING, under18: STILL_LOSING_U18 });
/** Which doctor prompt applies, or null: 'underweight' (adult, see stillLosing) or 'under18'. */
export function stillLosingWhy(p = {}, trend = null, now = Date.now()) {
  if (stillLosing(p, trend, now)) return 'underweight';
  return deficitHeld(p, now) === 'under18' && !!trend && trend.spanDays >= 21 && trend.perWeek <= -0.25 ? 'under18' : null;
}
/** The food goal the numbers actually use: "lose" turns into "maintain" when a deficit is held back (see above). */
export function effectiveGoal(p = {}, now = Date.now()) {
  const g = dietGoal(p);
  return g === 'lose' && deficitHeld(p, now) ? 'maintain' : g;
}
/** Daily calories before check-in adjustments and the safety floor. js/adapt.js uses the same base. */
export function baseKcal(p, tdee, now = Date.now()) {
  const own = ownKcal(p, tdee, now); if (own != null) return own; // the member's own number (26 Dec 2026)
  const dg = effectiveGoal(p, now), goal = { lose: -0.2, maintain: 0, gain: 0.1 }[dg];
  // A dated weight goal (js/goalweight.js) sets its own daily deficit in place of the usual 20%; the floor still holds.
  const gp = dg === 'lose' && p.goalPlan?.deficit > 0 ? p.goalPlan : null;
  if (gp) return tdee - gp.deficit;
  const pd = dg === 'lose' ? paceDeficit(p, tdee) : null;
  // 23 Dec 2026: with no pace chosen, the usual 20% cut is never more than about 500 kcal a day (js/nutrition-targets.js).
  const gs = dg === 'gain' ? gainSurplus(p, tdee, now) : null;
  return pd != null ? tdee - pd : gs != null ? tdee + gs : dg === 'lose' ? tdee - NT.defaultCut(tdee) : tdee * (1 + goal);
}
/* ---------- Pace of loss (QK, 2026-12-05) ---------- */
// The client picks how fast to lose, as a share of body weight a week. 7,700 kcal per kg of fat (the same rule the
// weekly report uses). Never more than 30% under the daily burn; the safety floor, rehab, pregnancy, under-18, Ramadan
// and the ±600 check-in cap all still apply on top. No pace chosen = the usual 20% under the burn.
export const PACES = Object.freeze([
  { id: 'relaxed', label: 'Relaxed', pct: 0.25, sub: 'Aims for about 0.25% of your weight a week. Easier to keep up.' },
  { id: 'steady', label: 'Steady', pct: 0.5, sub: 'Aims for about 0.5% a week. A good middle.' },
  // 23 Dec 2026: 0.75 → 0.7. Losing about 0.7% of body weight a week kept lean mass where 1.4% did not (Garthe 2011, PMID 21558571).
  { id: 'faster', label: 'Bigger push', pct: 0.7, sub: 'Aims for about 0.7% a week. More hunger; best kept short.' },
]);
export function paceDeficit(p = {}, tdee) {
  const pc = PACES.find(x => x.id === p.pace), w = +p.weightKg;
  if (!pc || !(w > 0) || !(tdee > 0)) return null;
  return Math.min(tdee * 0.3, w * pc.pct / 100 * 7700 / 7);
}
/* ---------- Rate of gain (26 Dec 2026) ---------- */
// Inside the range the check-in already used (0.25 to 0.5% of body weight a week). No choice = the usual 10% more food.
// The surplus uses the same 7,700 kcal per kg and never passes 15% over the burn, the check-in's own limit. Not read for
// anyone whose calories the app holds (under 18, pregnancy and the rest of deficitHeld): they keep the usual amount.
export const GAIN_PACES = Object.freeze([
  { id: 'slow', label: 'Slow', pct: 0.25 },
  { id: 'steady', label: 'Steady', pct: 0.5 },
]);
export const GAIN_MAX_SHARE = 0.15;
export function gainSurplus(p = {}, tdee, now = Date.now()) {
  const g = GAIN_PACES.find(x => x.id === p.gainPace), w = +p.weightKg;
  if (!g || !(w > 0) || !(tdee > 0) || deficitHeld(p, now)) return null;
  return Math.min(tdee * GAIN_MAX_SHARE, w * g.pct / 100 * 7700 / 7);
}
/* ---------- The member's own calories and protein (26 Dec 2026) ---------- */
// p.ownTargets = { kcal?, protein? }. Clamped, never trusted: calories stay within 30% of the burn either way (30% under
// is the app's own limit on a cut; 30% over is [J]) and never under the floor in targets(). Protein stays at 1.4 to 2.2 g
// per kg: the low end of ISSN's range (PMID 28642676) and the top of the 95% interval in Morton 2018 (PMID 28698222).
// Not used at all where the app withholds or holds a target. Changes agreed at a check-in are added on top.
export const OWN = Object.freeze({ kcalShare: 0.3, proteinMin: 1.4, proteinMax: 2.2 });
/** Why the member's own numbers are not used, or null: the same holds targets() already applies, whatever the goal is. */
export function ownHeld(p = {}, tdee = 1, now = Date.now()) {
  if (healthFlagsOf({ profile: p }).has('kidney') || NT.renalHold(p)) return 'kidney';
  const d = deficitHeld(p, now); if (d) return d;
  if (NT.maternalStage(p)) return 'pregnant';
  return NT.conditionFloor(p, tdee) ? 'condition' : null;
}
export function ownKcal(p = {}, tdee, now = Date.now()) {
  const k = +p.ownTargets?.kcal; if (!(k > 0) || !(tdee > 0) || ownHeld(p, tdee, now)) return null;
  return Math.min(tdee * (1 + OWN.kcalShare), Math.max(tdee * (1 - OWN.kcalShare), k));
}
export function ownProtein(p = {}, refW, now = Date.now()) {
  const g = +p.ownTargets?.protein; if (!(g > 0) || !(refW > 0) || ownHeld(p, 1, now)) return null;
  return Math.round(Math.min(refW * OWN.proteinMax, Math.max(refW * OWN.proteinMin, NT.proteinFloor(p, refW), g)));
}
/* ---------- Diet style (js/foodplus.js re-exports these) ---------- */
// Fat between 20% and 40% of calories keeps essential fats and fat-soluble vitamins covered (Dietary Guidelines /
// EFSA: 20–35%; low-carb diets run higher). Protein comes from targets() and only ever goes up (to 35% of calories, 40% for the protein-leaning styles).
export const DIET_STYLES = Object.freeze([
  { id: 'balanced', label: 'Balanced', sub: 'A normal mix of roti, rice, protein and fat', fat: 0.27, protein: 1 },
  { id: 'protein', label: 'More protein', sub: 'A bit more meat, eggs, dahi and daal', fat: 0.25, protein: 1.15 },
  { id: 'lowcarb', label: 'Lower carb', sub: 'Less roti and rice, more protein and fat', fat: 0.4, protein: 1.1 },
  { id: 'lowfat', label: 'Lower fat', sub: 'Less oil and ghee, more carbs', fat: 0.2, protein: 1 },
]);
export const dietStyle = id => DIET_STYLES.find(s => s.id === id) || DIET_STYLES[0];
/** Split a day's calories by style. protein: grams from targets(); noBoost: kidney flag (no extra protein). */
export function splitMacros(kcal, protein, styleId = 'balanced', { noBoost = false } = {}) {
  const s = dietStyle(styleId);
  const p = Math.round(Math.min(protein * (noBoost ? 1 : s.protein), Math.max(protein, kcal * (s.protein > 1 ? 0.4 : 0.35) / 4))); // up to 40% of kcal (about 2.3 g/kg on a cut: ISSN 2017)
  const fat = Math.round(kcal * s.fat / 9);
  const carbs = Math.max(0, Math.round((kcal - p * 4 - fat * 9) / 4));
  return { protein: p, fat, carbs };
}

export function targets(p, o = {}) {
  const m = maintenance(p); if (!m) return null;
  // Hungry days only ever add food: when her usual numbers are already as high, they stay (29 Dec 2026).
  const usual = deficitHeld(p) === 'hunger' ? targets({ ...p, hungerOff: true }, o) : null;
  if (usual && usual.kcal >= m.tdee - 5) return usual;
  const w = +p.weightKg, { bmr, tdee } = m;
  // A planned diet break (js/heavier.js) is eaten at maintenance until its end date; so are the groups in DEFICIT_HELD.
  const dg = effectiveGoal(p), dgChosen = dietGoal(p);
  const held = dgChosen === 'lose' ? deficitHeld(p) : null;
  // kcalAdjust comes from the weekly check-ins (js/adapt.js): bodies adapt, so targets move with the scale.
  // When a cut is held back, a negative adjustment can't sneak one back in.
  const adj = held && held !== 'break' ? Math.max(0, +p.kcalAdjust || 0) : (+p.kcalAdjust || 0);
  // Safety floor: 90% of resting burn, and never under 1,500 (men) / 1,200 (women) kcal. Under-18s, pregnancy and
  // underweight never go under maintenance, whatever goal they picked: check-ins on "gain" or "maintain" could otherwise
  // walk them into a deficit 100 kcal at a time (found by tools/simulate-6mo.mjs, 2026-12-03).
  const noCut = ['under18', 'underweight', 'pregnant', 'recovery', 'stagePause', 'fuel'].includes(deficitHeld(p));
  // Energy-availability floor [J] (sim100 B2, 2026-12-10): a cut never plans less than 30 kcal per kg of fat-free mass
  // left after a training day, so eating the app's own target can't trip the brain's low-energy safety rule. Never
  // above maintenance: it only shrinks a deficit, it never adds food.
  const eaFloor = Math.min(tdee, eaFloorKcal(p));
  // A declared condition can hold the cut small (a medicine that can cause low blood sugar: js/nutrition-targets.js).
  const cond = dgChosen === 'lose' ? NT.conditionFloor(p, tdee) : null;
  const floor = Math.max(kcalFloor(p.sex, bmr), noCut ? tdee : 0, eaFloor, cond ? cond.kcal : 0);
  // A diet break (js/phase.js) sets the day's calories to maintenance for 1–2 weeks; protein stays where it was.
  const brk = p.dietBreak && p.dietBreak.start <= Date.now() && Date.now() < p.dietBreak.end && +p.dietBreak.kcal > 0 ? +p.dietBreak.kcal : null;
  const kcal = brk ? Math.max(Math.round(floor / 10) * 10, Math.round(brk / 10) * 10) : Math.max( // a break never goes under the floor (it can start while weight still drops)
    Math.round(floor / 10) * 10, Math.round((baseKcal(p, tdee) + adj) / 10) * 10);
  // Protein per kg uses a reference weight at the 'high' size step: at 130 kg, 2 g/kg of total weight would be 260 g,
  // far more than the lean mass needs. 23 Dec 2026: the step is a waist of 0.6 of height or more when a waist is on
  // file [J]; with none, the old weight-for-height line (over 30) as a silent fallback (js/whtr.js referenceWeightKg).
  // Reference = the weight for this height at index 25 plus 40% of the rest. Also never over 35% of kcal.
  const refW = referenceWeightKg(p);
  // Kidney disease: no high-protein target. The general adult amount (0.8 g/kg) only; the kidney doctor sets the real number.
  // 23 Dec 2026: read through the shared health profile, so a kidney condition told on any screen counts (KDIGO 2024, PMID 38490803).
  const kidney = healthFlagsOf({ profile: p }).has('kidney');
  // 1.8–2.0 g/kg sits inside ISSN's 1.4–2.0 (PMID 28642676). Over 65 it is never under 1.2 g/kg (PROT-AGE, PMID 23867520).
  const protein = Math.round(Math.max(kidney ? 0 : NT.proteinFloor(p, refW), Math.min(refW * (kidney ? 0.8 : dg === 'lose' || held === 'hunger' || p.goal === 'recomp' ? 2.0 : 1.8), (brk && +p.dietBreak.cutKcal > 0 ? +p.dietBreak.cutKcal : kcal) * 0.35 / 4))); // recomposition: high protein at maintenance (Barakat 2020)
  // Diet style (balanced, more protein, lower carb, lower fat; chosen at sign-up or under Your targets). Kidney: no extra protein.
  const mine = ownProtein(usual ? { ...p, hungerOff: true } : p, refW), wantsOwn = +p.ownTargets?.kcal > 0 || +p.ownTargets?.protein > 0, heldOwn = wantsOwn ? ownHeld(p, tdee) : null;
  const sp = splitMacros(kcal, mine ?? protein, p.dietStyle, { noBoost: kidney || mine != null }), fat = sp.fat;
  // 25 Dec 2026 (Digital Twin brief 07.04): kidney disease declared, or a kidney result that needs a doctor's view
  // first: the protein target is WITHHELD (null), not replaced by a lower one, and so is the carbohydrate figure that
  // would be worked out from it. Calories and fat stay. js/nutrition-targets.js renalHold has the rule and the source.
  const renal = NT.renalHold(p), carbs = renal ? null : sp.carbs;
  const out = { kcal, protein: renal ? null : sp.protein, fat, carbs, ...(renal ? { proteinHeld: renal.why, proteinHeldWhy: renal.text } : {}), style: dietStyle(p.dietStyle).id, bmr: Math.round(bmr), tdee: Math.round(tdee), adjust: +p.kcalAdjust || 0, floor: Math.round(floor / 10) * 10, eaFloor: Math.round(eaFloor / 10) * 10, ...(held ? { held, heldWhy: DEFICIT_HELD[held] } : {}), ...(brk ? { onBreak: true } : {}),
    ...(heldOwn ? { ownHeld: heldOwn } : wantsOwn ? { own: { kcal: ownKcal(p, tdee) != null, protein: mine != null } } : {}),
    ...(cond && !held && kcal <= Math.round(cond.kcal / 10) * 10 ? { condHeld: cond.why, condWhy: cond.text } : {}) };
  // 23 Dec 2026 (build 2): a condition pattern a dietitian has signed can add energy (later pregnancy, breastfeeding:
  // js/nutrition-patterns.js). With the register empty, as it is today, this returns `out` itself. `o.approved` is for
  // the test's reviewer stub only; no screen passes it.
  return NT.stageTrack(applyPatternTargets(out, { profile: p }, {}, o.approved), p, o.approved); // 25 Dec 2026 (Twin brief 05): no prescriptive calorie figure while the stage's rule is unsigned
}

const dayKey = t => { const x = new Date(t); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
/** One day's food: { items, later, kcal, protein, carbs, fat, low, high, unknown, unknownProtein, kcalComplete }.
 *  items: what was eaten (js/fooddays.js eatenEntries, the one list every total, habit, score and coach row reads;
 *  26 Dec 2026, audit J11). later: entries put in for later the same day (Iftar logged before sunset): listed, not counted. */
export function dayTotals(log, t = Date.now(), now = Date.now()) {
  const k = dayKey(t), sameDay = (log || []).filter(e => e && dayKey(e.at) === k), items = eatenEntries(sameDay, now);
  const later = sameDay.some(e => +e.at > now) ? eatenEntries(sameDay, Infinity).filter(e => +e.at > now) : [];
  // 20 Dec 2026 (QK decision C): an entry with no calorie data adds nothing and is counted in `unknown`; a number is
  // never invented for it (before, one such entry turned the whole day's total into NaN). A day with unknown > 0 is a
  // known-part total, never a full day (js/fooddays.js classifyDay marks it uncertain). Explicit 0 is a real 0.
  const fin = v => (typeof v === 'number' && Number.isFinite(v) ? v : 0), missing = key => items.filter(e => !(typeof e[key] === 'number' && Number.isFinite(e[key]))).length;
  const unknown = missing('kcal');
  const tot = items.reduce((s, e) => ({ kcal: s.kcal + fin(e.kcal), protein: s.protein + fin(e.protein), carbs: s.carbs + fin(e.carbs), fat: s.fat + fin(e.fat),
    v: s.v + (Number.isFinite(e.high - e.low) ? ((e.high - e.low) / 2) ** 2 : 0) }),
    { kcal: 0, protein: 0, carbs: 0, fat: 0, v: 0 });
  // Errors on separate dishes are independent, so they partly cancel: combine as √(Σ sd²), not by adding ranges.
  const sd = Math.sqrt(tot.v);
  return { items, later, kcal: tot.kcal, protein: tot.protein, carbs: tot.carbs, fat: tot.fat, low: round10(Math.max(0, tot.kcal - sd)), high: round10(tot.kcal + sd), unknown, unknownProtein: missing('protein'), kcalComplete: unknown === 0 };
}
export function mealOf(t = Date.now()) {
  const h = new Date(t).getHours();
  return h < 11 ? 'Breakfast' : h < 16 ? 'Lunch' : h < 19 ? 'Snack' : 'Dinner';
}
