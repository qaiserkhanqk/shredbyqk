// The foods the hair tips may name to this member (QK, 1 Jan 2027: food allergies, entered once, used everywhere).
// The rule itself is js/food-names.js; this adds the diet ticked in the hair questions. Pure.
import { ideaRules, nameFoods } from './food-names.js';
import { refAllowed } from './dietplan.js';
const NOT = { veg: ['meat', 'chicken', 'fish'], vegan: ['meat', 'chicken', 'fish', 'egg', 'dairy'] };
/** (foods, join) → the allowed ones in words, '' when none is. */
export const foodWords = (S, diet) => (foods, join = 'or') => nameFoods(S, foods.filter(([, k]) => !(NOT[diet] || []).includes(k)), join);
/** dish id → may it be suggested. */
export function dishFits(S) { const r = ideaRules(S); return id => refAllowed({ t: 'dish', id }, r); }
/** Both, for js/scalp.js scalpPlan(). */
export const foodRules = (S, diet) => ({ name: foodWords(S, diet), fits: dishFits(S) });
