// Eating out and travelling: picks that fit what is left today (23 Dec 2026, build 2: nutrition). Pure: no DOM, no storage.
//
// 1. picks()  When the person searches a restaurant, the app shows up to three items from THAT place's menu which fit
//    the calories still left today, the ones with the most protein for their energy first. Every figure is the
//    restaurant's own published number where the menu holds one, else the app's recipe figure (js/menus.js
//    itemNutrition), and each pick says which. Nothing is invented and no restaurant is ranked above another.
//    Fit rule [J]: an item fits when it is at least 150 kcal (a dish, not a sauce or a drink) and no more than what is
//    left today; with a meal out planned today, no more than that meal's budget (js/eatout.js budget). With nothing
//    left, the three lightest dishes are shown and the line says so, kindly. In calorie-free mode no calorie figure
//    is returned at all: the picks are ordered the same way and show protein only.
// 2. travelDay()  A day tagged "Travel" (js/daytags.js): one calm line, the targets stay, and a few foods that travel
//    well and are sold almost anywhere, filtered by the person's own rules by the caller. [J] food list.
//    Why no cut and no catch-up: a travel day is already read as "not a normal week" by the weekly check-in
//    (js/weeknote.js), so the app never asks for it to be made up.
export const MIN_DISH_KCAL = 150, MAX_PICKS = 3;
const per100 = n => (n.kcal > 0 ? n.protein / n.kcal * 100 : 0);

/**
 * @param items [{ place, item, n: { kcal, protein, official } }]  the menu items of the place(s) searched, with nutrition
 * @param o { left (kcal left today, may be ≤ 0 or null), budget (kcal of a planned meal out, or null), noCal, max }
 * @returns { mode: 'fits' | 'lightest' | 'protein', line, picks: [{ place, item, kcal|null, protein, official }] }
 */
export function picks(items = [], o = {}) {
  const max = o.max || MAX_PICKS, dishes = (items || []).filter(x => x?.n && x.n.kcal >= MIN_DISH_KCAL && x.n.protein > 0);
  if (!dishes.length) return { mode: 'none', line: '', picks: [] };
  const shape = x => ({ place: x.place, item: x.item, kcal: o.noCal ? null : Math.round(x.n.kcal), protein: Math.round(x.n.protein), official: !!x.n.official });
  const byProtein = (a, b) => per100(b.n) - per100(a.n) || b.n.protein - a.n.protein || a.n.kcal - b.n.kcal;
  if (o.noCal || o.left == null) return { mode: 'protein', line: 'The most protein for their size, from this menu.', picks: [...dishes].sort(byProtein).slice(0, max).map(shape) };
  const cap = o.budget > 0 ? Math.min(o.budget, Math.max(o.left, o.budget)) : o.left;
  const fit = dishes.filter(x => x.n.kcal <= cap);
  if (fit.length) return { mode: 'fits', line: o.budget > 0 ? 'These fit the meal out you planned, most protein first.' : 'These fit what you have left today, most protein first.', picks: fit.sort(byProtein).slice(0, max).map(shape) };
  return { mode: 'lightest', line: o.left <= 0 ? 'You have reached today\'s target. That is fine. These are the lighter dishes here.' : 'Nothing here fits what is left. These are the lighter dishes.',
    picks: [...dishes].sort((a, b) => a.n.kcal - b.n.kcal || byProtein(a, b)).slice(0, max).map(shape) };
}

/* ---------- a travel day ---------- */
// Dish ids from js/nutrition.js that keep without a fridge for a few hours or are sold at most stations and airports.
export const TRAVEL_FOODS = Object.freeze(['roasted_chana', 'boiled_egg', 'banana', 'dates', 'greek_yogurt', 'dahi', 'apple', 'chicken_wrap', 'club_sandwich']);
export const TRAVEL_LINES = Object.freeze([
  'Travel day. Your targets stay the same and nothing needs making up tomorrow.',
  'Aim for some protein at each stop, and keep water with you.',
]);
/**
 * The travel card for a day tagged "travel": { id, title, lines, foods: [{ id, name }], why } in the shape the Food
 * screen's care card already draws, or null. has(id) → the dish exists; allow(id) → the person eats it.
 * fluidLimit: a doctor's fluid limit or a kidney or heart condition → no "keep water with you" line.
 */
export function travelDay(tags = [], { has = () => true, allow = () => true, nameOf = id => id, fluidLimit = false, max = 4 } = {}) {
  if (!(tags || []).includes('travel')) return null;
  const foods = TRAVEL_FOODS.filter(id => has(id) && allow(id)).slice(0, max).map(id => ({ id, name: nameOf(id) }));
  return { id: 'travel.day', title: 'Travel day', lines: fluidLimit ? [TRAVEL_LINES[0], 'Aim for some protein at each stop. Drink as your doctor has set.'] : [...TRAVEL_LINES], foods, blood: null,
    why: 'You marked today as travel. Tap a food to log it.' };
}
