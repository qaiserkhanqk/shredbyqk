// What a shared post becomes (QK brief 02 section 4, 25 Dec 2026). Pure: no DOM, storage or clock.
//
// Every share ends as exactly one of four things. The decision is made ON THE PHONE, because it needs the member's
// allergies, diet and health guards, and those never leave the phone.
//
//   A  Recipe from your share      enough was written to map every ingredient, its amount and the number of servings.
//                                  The numbers are worked out by the app's own food table (js/recipe-ref.js).
//   B  QK version, inspired by     the dish is recognisable but the post gives no reliable amounts. A measured QK
//      your save                   plan food of the same dish is offered instead. Its amounts are QK's, never the
//                                  creator's, and it passes the member's rules on its own.
//   C  Idea only                   unavailable, not food, or too unclear. Skipped when planning.
//   D  Not for your plan           something in it conflicts with the member's rules, or an ingredient that matters
//                                  could not be resolved. Kept out. A separately checked QK version may be offered.
//
// Nothing here says a recipe is allergy-safe or halal. It only decides what may be suggested.
import { FOODS, allowed, recipeAllowed, dietRule, tagsOfIngredients } from './dietplan.js';
import { nonHalal } from './halal.js';
import { gaps } from './recipe-reader.js';
import { makeRef, recipeTotals } from './recipe-ref.js';

export const OUTCOME_VERSION = 1;
/** Dish (as the reader names it) → the measured QK plan food for it. Each one is a home dish model in
 *  js/nutrition.js that the plan already uses; tests check every entry exists and is that dish. */
export const QK_VERSION = Object.freeze({
  chicken_karahi: 'chickenKarahi', mutton_karahi: 'muttonKarahi', chicken_biryani: 'biryani', chicken_tikka: 'chickenTikka', seekh_kebab: 'seekhKebab',
  shami_kebab: 'shamiKebab', reshmi_kebab: 'reshmiKebab', chicken_qeema: 'chickenQeema', qeema: 'qeema', palak_paneer: 'palakPaneer', chana_chaat: 'chanaChaat',
  cholay: 'cholay', rajma: 'rajma', daal_moong: 'daalMoong', daal_masoor: 'daal', aloo_paratha: 'alooParatha', paratha: 'paratha', chicken_salan: 'chickenSalan',
});
export const LABEL = Object.freeze({ A: 'Recipe from your share', B: 'QK version, inspired by your save', C: 'Needs more detail', D: 'Not for your plan' });
const MEAL_OF = [['breakfast', /paratha|omelette|oats|pancake|smoothie|toast|anda|egg/], ['snack', /chaat|lassi|kheer|shake|bar|bites|snack/]];
/** Which meal a dish suits: 'breakfast' | 'snack' | 'main'. [J] by the dish's name; the member can place it anywhere. */
export const mealKind = (dish, name = '') => { const s = `${dish || ''} ${name}`.toLowerCase(); return MEAL_OF.find(([, re]) => re.test(s))?.[0] || 'main'; };

const keepOf = rules => [...dietRule(rules.diet), ...(rules.avoid || []), ...(rules.noTags || [])];
const TITLE = { chicken_karahi: 'Chicken karahi', mutton_karahi: 'Mutton karahi', chicken_biryani: 'Chicken biryani', daal_masoor: 'Daal', chana_chaat: 'Chana chaat', palak_paneer: 'Palak paneer' };
const nameOf = (x, fallback) => (TITLE[x.dish] || x.title || (x.dishEvidence ? x.dishEvidence.replace(/^\p{L}/u, c => c.toUpperCase()) : null) || fallback || 'Recipe').slice(0, 60);

/**
 * share: { sid, x: extraction (js/recipe-reader.js), state?: 'unavailable' | 'removed' | ..., title? }
 * rules: { diet, avoid, noTags, showNonHalal } (js/dietplan.js rulesOf + the condition guards).
 * answers: the plan answers a QK food is checked against (allowed()), already carrying the same rules.
 * dislikes: keys like 'ing:fish' the member said they do not eat.
 * Returns { v, k: 'A'|'B'|'C'|'D', reason, ref?, foodId?, alt?, kind, gaps, claimDiffers? }.
 */
export function resolve(share, { rules = {}, answers = {}, dislikes = [] } = {}) {
  const out = (k, reason, more = {}) => ({ v: OUTCOME_VERSION, k, reason, ...more });
  const x = share?.x;
  if (!share || share.state === 'unavailable' || share.state === 'removed' || share.state === 'revoked') return out('C', 'unavailable');
  if (!x || !x.ok) return out('C', x?.reason || 'unreadable');
  if (x.flags?.includes('not-food')) return out('C', 'not-food');
  const g = gaps(x), keep = keepOf(rules), kind = mealKind(x.dish, share.title);
  const qk = () => { const id = QK_VERSION[x.dish], f = id && FOODS[id]; return f && allowed(f, answers) && !dislikes.includes(`${f.ref.t}:${f.ref.id}`) ? id : null; };

  // Anything that conflicts keeps the share's own recipe out, whatever else is known about it.
  const words = [x.dishEvidence, share.title, ...x.ingredients.map(i => i.name), ...x.unmeasured.map(u => u.name)].filter(Boolean);
  if (rules.showNonHalal !== true && words.some(w => nonHalal(w))) return out('D', 'not-halal-as-written', { kind, gaps: g, alt: qk() });
  const tags = new Set([...(tagsOfIngredients(x.ingredients.map(i => i.ing)) || []), ...x.unmeasured.flatMap(u => u.tags)]);
  const hit = keep.filter(t => tags.has(t));
  if (hit.length) return out('D', 'conflicts-with-your-rules', { kind, gaps: g, alt: qk() });
  if (x.ingredients.some(i => dislikes.includes(`ing:${i.ing}`))) return out('D', 'has-a-food-you-do-not-eat', { kind, gaps: g, alt: qk() });
  // An ingredient the app cannot resolve, for someone who has any food rule: it cannot be checked, so it stays out.
  if (x.unmeasured.length && keep.length) return out('D', 'unresolved-ingredient', { kind, gaps: g, alt: qk() });

  if (!g.length) {
    const made = makeRef({ rid: share.rid || `s-${String(share.sid).toLowerCase()}`, ver: share.ver || 1, name: nameOf(x, share.title), servings: x.servings, ings: x.ingredients.filter(i => i.grams != null).map(i => [i.ing, i.grams]) });
    if (made.ref) {
      if (!recipeAllowed(made.ref, rules)) return out('D', 'conflicts-with-your-rules', { kind, gaps: g, alt: qk() });
      const per = recipeTotals(made.ref).perServing, c = x.claims || {};
      // The creator's own numbers are never used. A large difference is noted, quietly. [J] 20%.
      const claimDiffers = (Number.isFinite(c.kcal) && Math.abs(c.kcal - per.kcal) > 0.2 * per.kcal) || (Number.isFinite(c.protein) && Math.abs(c.protein - per.protein) > Math.max(5, 0.2 * per.protein));
      return out('A', 'measured-from-the-post', { ref: made.ref, kind, gaps: [], claimDiffers: !!claimDiffers, prepMinutes: x.prepMinutes ?? null });
    }
    g.push(`ref:${made.error}`);
  }
  const id = qk();
  if (id) return out('B', 'amounts-not-in-the-post', { foodId: id, kind, gaps: g });
  return out('C', x.dish || x.ingredients.length ? 'too-little-detail' : 'no-recipe-found', { kind, gaps: g });
}
/** Plain words for why a share is not a measured recipe yet (shown inside QK only). */
export function gapWords(g = []) {
  const s = new Set();
  for (const x of g) {
    if (x === 'recipe-elsewhere') s.add('The post says the recipe is somewhere else.');
    else if (x === 'cut-off') s.add('The text was cut off.');
    else if (x.startsWith('servings')) s.add('It does not say how many servings it makes.');
    else if (/as-needed|no-amount/.test(x)) s.add('Some amounts are not given.');
    else if (/which-spoon|no-weight-for-measure|wide-range/.test(x)) s.add('Some amounts are in a measure the app cannot weigh.');
    else if (/bone-in|cut-not-stated/.test(x)) s.add('It does not say whether the meat is boneless.');
    else if (/raw-or-cooked|canned/.test(x)) s.add('It does not say whether an ingredient is weighed raw or cooked.');
    else if (x.startsWith('unmeasured')) s.add('It uses an ingredient the app cannot measure.');
    else if (x === 'no-ingredients') s.add('No ingredient list was found.');
  }
  return [...s];
}
