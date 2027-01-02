// The foods the app may name to this member (QK, 1 Jan 2027: food allergies, enter once, used everywhere). Meal ideas built
// from the food list already check the rules; fixed sentences ("a handful of nuts") did not. Pure, no storage.
// "Not answered" and "Not sure" are never "no allergies": the nine common allergens stay out until there is an answer.
import { dietRule, rulesOf } from './dietplan.js';
import { applyToRules } from './nutrition-conditions.js';
import { ALLERGENS } from './signup-draft.js';
import { allergyOpen } from './allergy-ask.js';

export const ALLERGEN_TAGS = Object.freeze(ALLERGENS.map(([k]) => k));
/** rules with the common allergens added while the allergy question is open. */
export const closedRules = (rules, food) => (allergyOpen(food) ? { ...rules, avoid: [...new Set([...(rules.avoid || []), ...ALLERGEN_TAGS])] } : rules);
/** The member's rules for anything the app suggests: diet, allergies, foods refused, health guards. */
export function ideaRules(S = {}) { let r = rulesOf(S); try { r = applyToRules(r, S); } catch (e) { console.warn('food guards', e); } return closedRules(r, S.food); }
const MEAT = ['meat', 'redmeat'], HAS = Object.freeze({ egg: ['egg'], dairy: ['dairy'], fish: ['fish'], gluten: ['gluten'], nuts: ['nuts', 'peanut'], walnut: ['nuts'], peanut: ['peanut'], chicken: ['meat', 'chicken'], meat: [...MEAT, 'beef', 'mutton'], any: [] });
/** may(S)('dairy') → true when foods of that kind may be named. */
export function may(S) { const r = ideaRules(S), out = new Set([...dietRule(r.diet), ...r.avoid, ...r.noTags]); return kind => (HAS[kind] || [kind]).every(t => !out.has(t)); }
/** foods = [[words, kind]…] → the allowed ones as "a, b or c"; '' when none is. */
export function nameFoods(S, foods, join = 'or') {
  const ok = may(S), l = foods.filter(([, k]) => ok(k || 'any')).map(([w]) => w);
  return l.length < 2 ? l[0] || '' : `${l.slice(0, -1).join(', ')} ${join} ${l.at(-1)}`;
}
