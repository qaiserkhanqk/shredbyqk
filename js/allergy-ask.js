// "Any food allergies?", asked once in Nutrition (QK, 1 Jan 2027: "Yes, ask once"). Pure: js/food.js draws it and saves it.
// The answer goes in the one list every meal idea, swap and plan already reads (F().restrict.avoid). f = S.food.
import { ALLERGENS } from './signup-draft.js';
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const known = k => ALLERGENS.some(([x]) => x === k);

/** Still to ask: not answered here or at sign-up, no list kept already, and no meal plan (its own questions ask it). */
export const allergyDue = f => !f?.allergyAt && !(f?.restrict?.avoid || []).length && !f?.planAnswers;
/** A clear answer, so the meal plan does not ask it again. "Not sure" is asked there. */
export const allergyKnown = f => !!f?.allergyAt && ['none', 'known'].includes(f.allergyState);
/** No clear answer anywhere: never asked, "Not sure", or "Yes" with no food ticked, and no meal plan has asked since. Never read as "no allergies". */
export const allergyOpen = f => !(allergyKnown(f) && f.allergyState === 'none') && !(f?.restrict?.avoid || []).length && !f?.planAnswers;
/** Saves the answer. "Yes" needs at least one food; returns false when it is not an answer yet. */
export function saveAllergy(f, state, items = [], now = Date.now()) {
  const list = [...new Set(items.filter(known))];
  if (!['none', 'known', 'unknown'].includes(state) || (state === 'known' && !list.length)) return false;
  f.allergyState = state; f.allergyAt = now;
  if (state === 'known') { const r = (f.restrict ||= { avoid: [], noTags: [] }); r.avoid = [...new Set([...(r.avoid || []), ...list])]; }
  return true;
}
export function forgetAllergy(f) { delete f.allergyAt; delete f.allergyState; }
/** picked: null before "Yes", then the foods ticked so far. */
export function allergyHTML(picked = null) {
  const top = '<b id="algQ">Any food allergies?</b>';
  if (!picked) return `${top}<div class="alg-row" role="group" aria-labelledby="algQ"><button type="button" class="ghost" data-alg="none">None</button><button type="button" class="ghost" data-alg="known">Yes</button><button type="button" class="ghost" data-alg="unknown">Not sure</button></div>`;
  return `${top}<div class="chips-wrap" role="group" aria-labelledby="algQ">${ALLERGENS.map(([k, l]) => `<button type="button" class="mchip${picked.includes(k) ? ' on' : ''}" data-algf="${k}" aria-pressed="${picked.includes(k)}">${esc(l)}</button>`).join('')}</div>
    <div class="alg-row"><button type="button" class="ghost" data-alg="back">Back</button><button type="button" class="cta" data-algsave${picked.length ? '' : ' disabled'}>Save</button></div>`;
}
