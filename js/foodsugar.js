// Sugar said by the spoon with a drink (23 Dec 2026, acceptance journey 06 and section 12 F08 to F10).
//
// "2 cups chai with 1 teaspoon sugar" can mean one spoon in each cup or one spoon in all. That is not guessed:
// the meal comes back with a question ("in each cup, or in total?") and the recipe's own sugar stays until she
// answers. With one cup, or when the sentence itself says "each" or "in total", there is nothing to ask and the
// sugar said replaces the recipe's sugar (opts.sugarTotal, grams in everything she drank; js/nutrition.js dishParts).
//
// Pure: no page, no network, no storage.
import { DISH } from './nutrition.js';

/** Grams in a level teaspoon of white sugar. [J] judgement: 4.2 g is the household measure USDA FoodData Central
 *  lists for granulated sugar; the page was not re-opened for this change. A tablespoon is three teaspoons. A bare
 *  "spoon" or "chammach" of sugar in tea is taken as a teaspoon. [J] */
export const TSP_SUGAR_G = 4.2;
const SPOON_G = u => (/^(?:table|tbsp)/i.test(u) ? TSP_SUGAR_G * 3 : TSP_SUGAR_G);
const SPOON_WORD = u => (/^(?:table|tbsp)/i.test(u) ? 'tablespoon' : /^t(?:ea|sp)/i.test(u) ? 'teaspoon' : 'spoon');
const NUMW = { half: 0.5, aadha: 0.5, aadhi: 0.5, adha: 0.5, adhi: 0.5, ek: 1, aik: 1, one: 1, a: 1, an: 1, do: 2, two: 2, teen: 3, tin: 3, three: 3, char: 4, chaar: 4, four: 4, panch: 5, paanch: 5, five: 5, chhe: 6, six: 6 };
const SUGAR_W = '(?:sugar|cheeni|chini|chinni|shakar|shakkar|چینی|شکر)';
const SPOON_W = '(tea ?spoons?|tsps?|table ?spoons?|tbsps?|chamm?a?ch(?:ay|e)?|spoons?|چمچ)';
const EACH = '(?:(?:in |per |for )?(?:each|every|per|har)(?: (?:cup|cups|glass|mug|one|ek|aik))?(?: (?:mein|me|main))?)';
const TOTAL = '(?:(?:in )?(?:total|all)|altogether|all together|kul(?: mila ?kar)?)';
const NUM = `(\\d+(?:\\.\\d+)?|${Object.keys(NUMW).join('|')})`;
const SAID = () => new RegExp(`(?:(?:\\b(?:with|and|aur|plus|mein|me|main)|,)\\s*)?(?:\\b(${EACH})\\s+)?\\b${NUM}\\s*${SPOON_W}\\s+(?:of\\s+)?${SUGAR_W}(?:\\s+(${EACH}|${TOTAL})\\b)?(?:\\s+(?:mein|me|main)\\b)?`, 'gi');
const scopeOf = w => (!w ? null : new RegExp(`^${TOTAL}$`, 'i').test(w.trim()) ? 'total' : 'each');

/** Every "N spoons of sugar" in the words. { rest, said: [{ index, n, spoon, grams, scope }] }: `rest` is the text
 *  with those words taken out (so the spoon is not read as a food), `grams` is for the spoons said, once. */
export function sugarSaid(text) {
  const raw = String(text || ''), said = [];
  const rest = raw.replace(SAID(), (m, pre, num, unit, post, index) => {
    const n = Number(num) || NUMW[String(num).toLowerCase()] || 1;
    said.push({ index, n, spoon: SPOON_WORD(unit), grams: n * SPOON_G(unit), scope: scopeOf(pre || post) });
    return ', ';
  });
  return { rest: said.length ? rest : raw, said };
}

const isDrink = it => it?.ref?.t === 'dish' && DISH[it.ref.id]?.kind === 'drink' && !DISH[it.ref.id].fixed;
const plural = (n, w) => `${n === 0.5 ? 'half a' : n} ${w}${n > 1 ? 's' : ''}`;
/** "1 teaspoon of sugar". */
export const sugarAmount = (n, spoon) => `${plural(n, spoon)} of sugar`;
/** The question, in plain words. */
export const sugarQuestion = (n, spoon, cups) => `${cups} cups: ${sugarAmount(n, spoon)} in each cup, or ${plural(n, spoon)} in total?`;
/** What the entry is called once the sugar is settled. */
export const sugarLabel = (n, spoon, scope, cups) => `${plural(n, /spoon$/.test(spoon) && spoon !== 'spoon' ? (spoon === 'teaspoon' ? 'tsp' : 'tbsp') : 'spoon')} sugar${scope === 'each' && cups > 1 ? ' a cup' : ''}`;

/** The options for a drink once she has answered: 'each' (the spoons went into every cup) or 'total'. */
export function answerSugar(opts, ask, choice) {
  return { ...opts, sugarTotal: choice === 'each' ? ask.grams * ask.cups : ask.grams };
}

/** Reads the meal with `core` (js/foodtext.js) and puts the sugar said onto the drink it was said with.
 *  Settled sugar goes to that item's opts.sugarTotal. Unsettled sugar comes back in `ask` (and as "sugar" in
 *  `unknown`, so a caller that only knows `unknown` still sees that something was not understood). */
export function withSugar(text, core) {
  const raw = String(text || ''), s = sugarSaid(raw);
  if (!s.said.length) return core(text);
  const r = core(s.rest);
  if (!r || !Array.isArray(r.items) || r.rule || r.negated) return r;
  const items = r.items.map(it => ({ ...it, opts: { ...it.opts } })), ask = [], unknown = [...(r.unknown || [])];
  for (const x of s.said) {
    // The drink the sugar belongs to: the one said just before it, else the next one after it.
    const before = core(sugarSaid(raw.slice(0, x.index)).rest).items?.length || 0;
    let i = isDrink(items[before - 1]) ? before - 1 : items.findIndex((it, k) => k >= before && isDrink(it));
    if (i < 0 && items.filter(isDrink).length === 1) i = items.findIndex(isDrink);
    const it = items[i];
    if (!it || it.opts.sugarTotal !== undefined || ask.some(a => a.item === i)) { if (!unknown.includes('sugar')) unknown.push('sugar'); continue; }
    const cups = it.opts.servings ?? 1;
    if (cups > 1 && !x.scope) {
      ask.push({ kind: 'sugar', item: i, n: x.n, spoon: x.spoon, grams: x.grams, cups, question: sugarQuestion(x.n, x.spoon, cups) });
      if (!unknown.includes('sugar')) unknown.push('sugar');
      continue;
    }
    const scope = cups > 1 ? x.scope : 'total';
    it.opts.sugarTotal = scope === 'each' ? x.grams * cups : x.grams;
    it.name = `${it.name} · ${sugarLabel(x.n, x.spoon, scope, cups)}`;
  }
  return ask.length ? { ...r, items, unknown, ask } : { ...r, items, unknown };
}
