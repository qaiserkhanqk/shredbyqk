// Food search order. Pure logic (no DOM), unit tested in tests/foodrank.test.mjs.
//
// QK, 2026-12-03: searching "apple" or "banana" put shakes, iced teas and sodas from café menus above the fruit.
// Every result (foods, café menus, barcode products, saved meals) is now ranked together by how well its NAME
// matches what was typed, in tiers that never mix:
//   1. the name is the query ("Apple", "Apple (seb)", "Plain boiled rice" for "rice", "Egg, whole" for "egg");
//   2. the name starts with it, or it is the whole first word; a side name (the Urdu in brackets, a dish's other
//      spellings) counts here too, so "kela" finds "Banana (kela)" and "keema" finds "Qeema";
//   3. it is a whole word later in the name ("Green apple iced tea");
//   4. it is only inside a word ("Pineapple") or only in the place's name ("Red Apple" café).
// Within a tier: plain whole foods first (fewer words; drinks, café and packaged items, side-name matches after),
// then the person's own recent and frequent foods move up, but only inside their tier.
// Works on any script: the normaliser keeps letters and digits of every language (Urdu, Hindi, Arabic).

export const norm = s => String(s).toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
// Memo for the ranking (domain training, 10 Dec 2026): a one-letter search ranks ~3,000 names, and normalising and
// splitting each name every time took about 30 ms on a laptop (over 100 ms on a mid-range phone). Food names repeat
// from search to search, so their parts are kept; the memo is cleared if it grows past MEMO_MAX (menus, barcodes).
const MEMO_MAX = 20000, memo = new Map();
const cached = (k, f) => { let v = memo.get(k); if (v === undefined) { if (memo.size > MEMO_MAX) memo.clear(); v = f(); memo.set(k, v); } return v; };
const normC = s => cached('n\u0000' + s, () => norm(s));

// Words that describe how a plain food comes, not what it is: "Plain boiled rice" is rice, "Boiled egg" is egg.
const PLAIN = new Set(['plain', 'boiled', 'steamed', 'cooked', 'raw', 'fresh', 'whole', 'ripe']);
const DRINK = /\b(juice|shake|milkshake|smoothie|tea|latte|coffee|cappuccino|frappe|frappuccino|soda|cola|drink|lassi|mocktail|iced|punch|nog|slush|mojito)\b/;
const strip = words => { const w = words.filter(x => !PLAIN.has(x)); return w.length ? w : words; };

/** The name's main part and its side names: "Apple (seb)" → main "apple", side ["seb"]; "Roti / chapati" → two mains. */
function namesOf(name) { return cached('m\u0000' + name, () => namesOfRaw(name)); }
function namesOfRaw(name) {
  const side = [...String(name).matchAll(/\(([^)]*)\)/g)].flatMap(m => m[1].split(/[\/,]/));
  let main = String(name).replace(/\([^)]*\)/g, ' ').split(',')[0].split('/');
  // "Banana / mango shake" is a banana shake or a mango shake: the last part's extra words go with each.
  const tail = norm(main[main.length - 1]).split(' ');
  if (main.length > 1 && tail.length > 1 && main.slice(0, -1).every(m => norm(m).split(' ').length === 1)) main = main.map((m, i) => i < main.length - 1 ? m + ' ' + tail.slice(1).join(' ') : m);
  const clean = list => list.map(s => strip(norm(s).split(' ').filter(Boolean)).join(' ')).filter(Boolean);
  return { main: clean(main), side: clean(side) };
}

// How one name reads against the query: tier 1–4 (0 = not in the name), and a within-tier nudge.
function tierIn(v, q) {
  if (v === q) return { tier: 1, sub: 0 };
  if (v.startsWith(q + ' ')) return { tier: 2, sub: 0 };
  if (v.startsWith(q)) return { tier: 2, sub: 0.5 }; // "milk" in "milkshake": a prefix, not the word
  if ((' ' + v + ' ').includes(' ' + q + ' ')) return { tier: 3, sub: 0 };
  if (v.includes(q)) return { tier: 4, sub: 0 };
  return null;
}
const better = (a, b) => !b || (a && (a.tier < b.tier || (a.tier === b.tier && a.sub < b.sub))) ? a : b;

/**
 * How well a name matches what was typed: { tier, sub, words }. tier 0 = the name doesn't contain it.
 * alias: other names for it (a dish's spellings and Urdu), matched like the bracketed side names.
 */
export function matchTier(query, name, alias = '') {
  const qw = norm(query).split(' ').filter(Boolean);
  const forms = [...new Set([strip(qw).join(' '), qw.join(' ')])];
  // "eggs", "dates": the singular too.
  for (const f of [...forms]) if (f.length > 3 && f.endsWith('s') && !f.includes(' ')) forms.push(f.slice(0, -1));
  const { main, side } = namesOf(name);
  const words = Math.min((main[0] || '').split(' ').length, 9);
  let best = null;
  for (const q of forms) {
    for (const v of main) best = better(tierIn(v, q), best);
    // A side name is never the name itself: at best "the whole first word", and after the foods named that way.
    for (const v of [...side, normC(alias)].filter(Boolean)) {
      const t = tierIn(v, q);
      if (t && t.tier <= 3) best = better({ tier: Math.max(2, t.tier), sub: t.sub + 1.5 }, best);
    }
  }
  // Several words typed, not side by side in the name ("chicken boneless" for "Boneless chicken"): every word is
  // still a whole word of the name.
  if (!best && qw.length > 1) {
    const all = ' ' + [normC(name), normC(alias)].join(' ') + ' ';
    if (qw.every(w => all.includes(' ' + w + ' '))) best = { tier: 3, sub: 0.5 };
    else if (qw.every(w => all.includes(w))) best = { tier: 4, sub: 0 };
  }
  return best ? { ...best, words } : { tier: 0, sub: 0, words };
}

// Kinds: dish = QK's desi models (portions and oil), indb = Indian recipes, ing = plain ingredients (USDA),
// menu = a café or restaurant item, bc = a packaged product, fs = FatSecret, saved = the person's own saved meal.
// An ingredient is the plainest form of a food, so outside an exact match it goes first ("Chicken breast" for
// "chicken"); for an exact match the dish model wins because it counts a medium apple, not 100 g.
const KIND = { dish: 0, ing: 0.3, indb: 1, saved: 0, menu: 1.5, bc: 1.5, fs: 1.5 };
const kindCost = (kind, tier) => kind === 'ing' && tier > 1 ? -0.5 : KIND[kind] ?? 1;

/**
 * Times each food was logged lately, by key ("dish:apple", "bc:<code>", "menu:<place> · <item>"): each entry in the
 * last 60 days counts once, and again if it was in the last week.
 */
export function usesFrom(log = [], now = Date.now()) {
  const out = {};
  for (const e of log) {
    const age = now - (e?.at || 0);
    if (!e?.ref || age > 60 * 864e5 || age < -864e5) continue;
    const n = age <= 7 * 864e5 ? 2 : 1;
    const keys = [`${e.ref.t}:${e.ref.id ?? e.ref.code ?? ''}`];
    if (e.name && e.name.includes(' · ')) keys.push('menu:' + e.name);
    for (const k of keys) out[k] = (out[k] || 0) + n;
  }
  return out;
}

/**
 * Ranks search hits: [{ name, kind, key?, alias?, also? }] → the same hits, best first, each with its tier.
 * also: other text the hit was found by (a café's name and city); a hit found only that way sits in tier 4.
 * uses: from usesFrom(log). Equal scores keep their order.
 */
export function rankHits(query, hits = [], uses = {}) {
  const q = norm(query);
  const scored = hits.map((h, i) => {
    let m = matchTier(query, h.name, h.alias);
    if (!m.tier) m = { tier: 4, sub: 2, words: m.words }; // found by the place's name or the recipe's ingredients
    // Chain items (js/nutrition.js search): the person's country's version of the item named goes first; other
    // countries' versions go last in their tier.
    if (h.first) m = { tier: 1, sub: -1, words: 0 };
    if (h.later) m = { ...m, sub: m.sub + 3 };
    const drink = cached('d\u0000' + h.name, () => DRINK.test(norm(h.name))) && !DRINK.test(q) ? 2 : 0;
    const mine = h.kind === 'saved' ? 2 : uses[h.key] ? Math.min(3, 1.2 * Math.log2(1 + uses[h.key])) : 0;
    return { ...h, tier: m.tier, rank: m.sub + m.words + drink + kindCost(h.kind, m.tier) - mine, i };
  });
  return scored.sort((a, b) => a.tier - b.tier || a.rank - b.rank || a.i - b.i).map(({ rank, i, ...h }) => h);
}
