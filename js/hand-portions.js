// Portions by hand as well as grams (23 Dec 2026, build 2: nutrition). Pure: no DOM, no storage.
//
// Most people have no kitchen scale at the table. The portion sheet already offers a chammach of oil, a glass of milk
// and a mutthi of nuts (js/nutrition.js ingUnits). This adds the hand and everyday measures from one published sheet:
//
//   British Dietetic Association, Food Fact Sheet "Portion sizes" (April 2021), bda.uk.com, opened 23 Dec 2026:
//     cooked white or oily fish        140 g   "palm of hand"
//     cooked meat or chicken            90 g   "a deck of cards"
//     unsalted nuts or nut butter       30 g   "one handful or tablespoon"
//     apple, pear, orange, banana       80 g   "one medium (size of clenched fist)"
//     berries                           80 g   "cupped hands";   grapes 80 g "handful"
//     dried fruit                       30 g   "a small handful"
//     rice, boiled                     150 g   "two to three tablespoons" (50 g uncooked)
//     hard cheese                       30 g   "a small matchbox-sized piece"
//
// The app's plain meats and fish are RAW weights (js/nutrition.js), and the sheet's are cooked. A cooked portion is
// turned into raw grams with the cooking yields the meal plan already uses (js/dietplan.js: chicken 0.75, fish 0.8,
// red meat 0.7), rounded to 5 g. That step is an ESTIMATE and each chip says "about" and "cooked".
// Hands differ in size: these are starting points, and the grams box beside them is always there to correct.
const cooked = (g, y) => Math.round(g / y / 5) * 5;
const MEAT = { chicken: 0.75, chickenBreast: 0.75, chickenMince: 0.75, beef: 0.7, beefMince: 0.7, beefSteak: 0.7, mutton: 0.7, lamb: 0.7 };
const FISH = { fish: 0.8, salmon: 0.8, tuna: 0.8 };
const FIST_FRUIT = ['apple', 'banana', 'orange', 'guava', 'pear'];
const DRIED = ['dates', 'raisins'];
export const SOURCE = 'British Dietetic Association, Portion sizes (2021)';
export const NOTE = 'Hand sizes are a starting point. Raw weights are worked out from the cooked portion. Change the grams if yours differs.';

/** Hand and everyday measures for a plain ingredient: [{ id, label, g, estimated }] (g = grams of the app's row). */
export function handUnits(ingId) {
  if (ingId in FISH) return [{ id: 'palm', label: 'palm-sized piece, cooked', g: cooked(140, FISH[ingId]), estimated: true }];
  if (ingId in MEAT) return [{ id: 'cards', label: 'deck-of-cards piece, cooked', g: cooked(90, MEAT[ingId]), estimated: true }];
  if (FIST_FRUIT.includes(ingId)) return [{ id: 'fist', label: 'fist-sized fruit', g: 80, estimated: false }];
  if (ingId === 'berries') return [{ id: 'cupped', label: 'two cupped hands', g: 80, estimated: false }];
  if (ingId === 'grapes') return [{ id: 'handful', label: 'handful', g: 80, estimated: false }];
  if (DRIED.includes(ingId)) return [{ id: 'smallHandful', label: 'small handful', g: 30, estimated: false }];
  if (ingId === 'riceCooked') return [{ id: 'spoons', label: '2 to 3 heaped spoons', g: 150, estimated: false }];
  if (ingId === 'rice') return [{ id: 'spoons', label: '2 to 3 heaped spoons, cooked', g: 50, estimated: false }];
  if (ingId === 'cheese') return [{ id: 'matchbox', label: 'matchbox-sized piece', g: 30, estimated: false }];
  return [];
}
/** Chips for the portion sheet: `data-ingunit` is the grams the sheet's own handler already reads. '' when none. */
export function handChipsHTML(ingId, esc = s => s) {
  const u = handUnits(ingId); if (!u.length) return '';
  return `<div class="fq" id="fsHand"><span class="eyebrow">Or by hand</span><div class="chips-scroll" role="group" aria-label="Hand measure">${u.map(x => `<button type="button" class="mchip" data-ingunit="${x.g}" data-hand="${x.id}">1 ${esc(x.label)} · about ${x.g} g${x.estimated ? ' raw' : ''}</button>`).join('')}</div>
    <p class="muted small fq-why">${esc(NOTE)}</p></div>`;
}
