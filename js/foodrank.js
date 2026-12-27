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
// 26 Dec 2026: one record per name, filled in as each part is needed, looked up by the name itself. Before, each part had
// its own key made by joining strings, and making and hashing those keys cost more than the ranking.
const MEMO_MAX = 20000, memo = new Map();
const partsOf = s => { let v = memo.get(s); if (v === undefined) { if (memo.size > MEMO_MAX) memo.clear(); v = {}; memo.set(s, v); } return v; };
const normC = s => { const p = partsOf(s); return p.norm ??= norm(s); };

// Words that describe how a plain food comes, not what it is: "Plain boiled rice" is rice, "Boiled egg" is egg.
const PLAIN = new Set(['plain', 'boiled', 'steamed', 'cooked', 'raw', 'fresh', 'whole', 'ripe']);
const DRINK = /\b(juice|shake|milkshake|smoothie|tea|latte|coffee|cappuccino|frappe|frappuccino|soda|cola|drink|lassi|mocktail|iced|punch|nog|slush|mojito)\b/;
const strip = words => { const w = words.filter(x => !PLAIN.has(x)); return w.length ? w : words; };

/** The name's main part and its side names: "Apple (seb)" → main "apple", side ["seb"]; "Roti / chapati" → two mains. */
function namesOf(name) { const p = partsOf(name); return p.names ??= namesOfRaw(name); }
const isDrink = name => { const p = partsOf(name); return p.drink ??= DRINK.test(normC(name)); };
// "a b/c" where only the first part has several words: "a b" or "a c" (22 Dec 2026). "Paneer shaslik/tikka" is paneer
// shaslik or paneer tikka, "Kachnar bhaji / gosht" is kachnar bhaji or kachnar gosht. Before, the lone last word
// counted as the food's whole name, so "tikka" and "gosht" opened with these as exact matches. All 51 such databank
// names and the 4 dish models read this way; the same goes for the names in brackets ("Aloo ka parantha/paratha").
function spread(parts) {
  const head = norm(parts[0]).split(' ').filter(Boolean);
  if (parts.length > 1 && head.length > 1 && parts.slice(1).every(m => norm(m).split(' ').filter(Boolean).length === 1)) return parts.map((m, i) => (i ? head.slice(0, -1).join(' ') + ' ' + m : m));
  return parts;
}
function namesOfRaw(name) {
  const side = [...String(name).matchAll(/\(([^)]*)\)/g)].flatMap(m => m[1].split(',').flatMap(c => spread(c.split('/'))));
  let main = String(name).replace(/\([^)]*\)/g, ' ').split(',')[0].split('/');
  // "Banana / mango shake" is a banana shake or a mango shake: the last part's extra words go with each.
  const tail = norm(main[main.length - 1]).split(' ');
  if (main.length > 1 && tail.length > 1 && main.slice(0, -1).every(m => norm(m).split(' ').length === 1)) main = main.map((m, i) => i < main.length - 1 ? m + ' ' + tail.slice(1).join(' ') : m);
  else main = spread(main);
  const clean = list => list.map(s => strip(norm(s).split(' ').filter(Boolean)).join(' ')).filter(Boolean);
  return { main: clean(main), side: clean(side) };
}

// How one name reads against the query: tier 1–4 (0 = not in the name), and a within-tier nudge.
function tierIn(v, q) {
  if (!v.includes(q)) return null;
  if (v === q) return { tier: 1, sub: 0 };
  if (v.startsWith(q + ' ')) return { tier: 2, sub: 0 };
  if (v.startsWith(q)) return { tier: 2, sub: 0.5 }; // "milk" in "milkshake": a prefix, not the word
  if ((' ' + v + ' ').includes(' ' + q + ' ')) return { tier: 3, sub: 0 };
  return { tier: 4, sub: 0 };
}
const better = (a, b) => !b || (a && (a.tier < b.tier || (a.tier === b.tier && a.sub < b.sub))) ? a : b;

// What was typed, read once for a whole search instead of once per food (26 Dec 2026): its words, and the forms to look for.
let READ = null;
function readQuery(query) {
  if (READ && READ.query === query) return READ;
  const qw = norm(query).split(' ').filter(Boolean);
  const forms = [...new Set([strip(qw).join(' '), qw.join(' ')])];
  // "eggs", "dates": the singular too.
  for (const f of [...forms]) if (f.length > 3 && f.endsWith('s') && !f.includes(' ')) forms.push(f.slice(0, -1));
  return READ = { query, qw, forms };
}

/**
 * How well a name matches what was typed: { tier, sub, words }. tier 0 = the name doesn't contain it.
 * alias: other names for it (a dish's spellings and Urdu), matched like the bracketed side names.
 */
export function matchTier(query, name, alias = '') {
  const { qw, forms } = readQuery(query);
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
  const drinkAsked = DRINK.test(norm(query));
  const scored = hits.map((h, i) => {
    let m = matchTier(query, h.name, h.alias);
    if (!m.tier) m = { tier: 4, sub: 2, words: m.words }; // found by the place's name or the recipe's ingredients
    // Chain items (js/nutrition.js search): the person's country's version of the item named goes first; other
    // countries' versions go last in their tier.
    if (h.first) m = { tier: 1, sub: -1, words: 0 };
    if (h.later) m = { ...m, sub: m.sub + 3 };
    const drink = !drinkAsked && isDrink(h.name) ? 2 : 0;
    const mine = h.kind === 'saved' ? 2 : uses[h.key] ? Math.min(3, 1.2 * Math.log2(1 + uses[h.key])) : 0;
    return { h, tier: m.tier, rank: m.sub + m.words + drink + kindCost(h.kind, m.tier) - mine, i };
  });
  return scored.sort((a, b) => a.tier - b.tier || a.rank - b.rank || a.i - b.i).map(({ h: { rank, i, ...h }, tier }) => ({ ...h, tier })); // a list's own rank or i never leaves here
}

/* ---------- Loose search: Urdu script, other spellings, brand words (14 Dec 2026 5/5 work, food) ----------
 * The strict search needs every typed word inside a name. Measured on 300 held-out searches it found the food
 * for 68% (Urdu script 63%, misspellings 35%, brand names 15%). These tables turn what people type into the words
 * the food list uses; js/nutrition.js search() tries them when the typed words find little.
 * Language data only (no health figures). The Urdu words need a native-speaker check (reported 14 Dec 2026). */
// Urdu script → the Roman Urdu or English word the food list uses.
export const URDU_FOOD = Object.freeze({
  'آلو': 'aloo', 'پراٹھا': 'paratha', 'پراٹھے': 'paratha', 'ابلا': 'boiled', 'ابلے': 'boiled', 'انڈا': 'egg', 'انڈے': 'egg', 'گوشت': 'gosht', 'پکوڑے': 'pakora', 'پکوڑا': 'pakora',
  'چپلی': 'chapli', 'کباب': 'kebab', 'شامی': 'shami', 'سیخ': 'seekh', 'لسی': 'lassi', 'کیلا': 'kela', 'کیلے': 'kela', 'سیب': 'seb', 'آم': 'aam', 'کھجور': 'khajoor', 'کھجوریں': 'khajoor',
  'بھنڈی': 'bhindi', 'دال': 'daal', 'چاول': 'rice', 'گاجر': 'gajar', 'حلوہ': 'halwa', 'حلوا': 'halwa', 'مرغی': 'chicken', 'چکن': 'chicken', 'روٹی': 'roti', 'نان': 'naan', 'چائے': 'chai',
  'دودھ': 'milk', 'دہی': 'dahi', 'قیمہ': 'qeema', 'پالک': 'palak', 'ساگ': 'saag', 'چنے': 'chana', 'چنا': 'chana', 'سموسہ': 'samosa', 'سموسے': 'samosa', 'کھیر': 'kheer', 'پوری': 'puri',
  'پلاؤ': 'pulao', 'بریانی': 'biryani', 'نہاری': 'nihari', 'حلیم': 'haleem', 'کڑاہی': 'karahi', 'مچھلی': 'fish', 'رائتہ': 'raita', 'مٹن': 'mutton', 'بیف': 'beef', 'گائے': 'beef', 'بکرا': 'mutton',
  'سبزی': 'sabzi', 'گوبھی': 'gobi', 'مٹر': 'matar', 'پنیر': 'paneer', 'مکھن': 'butter', 'گھی': 'ghee', 'تیل': 'oil', 'چینی': 'sugar', 'شہد': 'honey', 'پانی': 'water', 'جوس': 'juice', 'کافی': 'coffee',
  'بادام': 'almonds', 'اخروٹ': 'walnuts', 'مونگ': 'moong', 'مسور': 'masoor', 'ماش': 'mash', 'لوبیا': 'lobia', 'راجما': 'rajma', 'کریلا': 'karela', 'ٹنڈے': 'tinday', 'بینگن': 'baingan', 'ٹماٹر': 'tomato',
  'پیاز': 'onion', 'کھیرا': 'cucumber', 'مالٹا': 'orange', 'کینو': 'orange', 'انگور': 'grapes', 'تربوز': 'watermelon', 'امرود': 'guava', 'انار': 'pomegranate', 'دلیہ': 'dalia', 'کھچڑی': 'khichdi',
  'برگر': 'burger', 'پیزا': 'pizza', 'شوارما': 'shawarma', 'سینڈوچ': 'sandwich', 'بسکٹ': 'biscuit', 'کیک': 'cake', 'مٹھائی': 'mithai', 'جلیبی': 'jalebi', 'سالن': 'salan', 'تکہ': 'tikka', 'بوٹی': 'boti',
  'قورمہ': 'qorma', 'کوفتے': 'kofta', 'پائے': 'paye', 'کلیجی': 'kaleji', 'اچار': 'achar', 'چٹنی': 'chutney', 'سلاد': 'salad', 'مکئی': 'makki', 'باجرہ': 'bajra', 'ہانڈی': 'handi', 'ڈبل': 'double',
  'کا': '', 'کی': '', 'کے': '', 'اور': '', 'والا': '', 'والی': '',
});
// A typed word → the spelling the food list uses. Only for words that are not themselves in the list.
export const SAME_AS = Object.freeze({
  nan: 'naan', kadhai: 'karahi', kadai: 'karahi', karhai: 'karahi', kebab: 'kabab', coke: 'cola', pepsi: 'cola', sprite: 'cola', fanta: 'cola', mirinda: 'cola', lays: 'crisps', pringles: 'crisps',
  chips: 'crisps', nescafe: 'coffee', lipton: 'tea', tapal: 'tea', maggi: 'noodles', indomie: 'noodles', digestive: 'biscuit', sooper: 'biscuit', tuc: 'biscuit', quaker: 'oats', lamb: 'mutton',
  daal: 'dal', dal: 'daal', dhal: 'daal', yoghurt: 'yogurt', curd: 'dahi', tarbooz: 'watermelon', kitkat: 'kitkat', mcdonalds: "mcdonald's", dominos: 'pizza', kelloggs: 'cornflakes',
});
// The whole search is a plain food's Roman Urdu name (or a common spelling of it) → the word the food list files it
// under (22 Dec 2026, five-star roadmap: nutrition). Measured before: "anda" opened with anda curry and never showed a
// plain egg, "doodh" opened with doodh jalebi, "dudh", "dahee" and "piyaz" found nothing, "curd" opened with curd rice,
// "nimbu pani" with a panini. js/nutrition.js search() puts the plain food first and keeps everything the typed word
// finds after it. Only whole searches, so "anda paratha" is untouched. "aloo" is left out on purpose: people typing
// it are nearly always on their way to an aloo dish. Language data only; needs the same native-speaker check as above.
export const PLAIN_AS = Object.freeze({
  anda: 'egg', anday: 'egg', ande: 'egg', unda: 'egg', unday: 'egg', doodh: 'milk', dudh: 'milk', dhoodh: 'milk', dahee: 'dahi', dahi: 'dahi', curd: 'dahi', yoghurt: 'dahi',
  pyaz: 'onion', pyaaz: 'onion', piyaz: 'onion', piyaaz: 'onion', lehsun: 'garlic', lehsan: 'garlic', lahsun: 'garlic', lasan: 'garlic', cheeni: 'sugar', chini: 'sugar', tamatar: 'tomato', timatar: 'tomato',
  murghi: 'chicken', murgi: 'chicken', machli: 'fish', machhli: 'fish', machi: 'fish', makhan: 'butter', shehad: 'honey', shahad: 'honey', shehed: 'honey', santra: 'orange', dal: 'daal', dhal: 'daal',
  chanay: 'cholay', chaaye: 'chai', chaye: 'chai', chae: 'chai', chapatti: 'chapati', chappati: 'chapati', keema: 'qeema', mince: 'qeema',
  'nimbu pani': 'lemonade', 'nimbu paani': 'lemonade', 'limo pani': 'lemonade', 'limu pani': 'lemonade', 'leemo pani': 'lemonade', 'half fry': 'fried egg', 'ubla anda': 'boiled egg', 'ubla hua anda': 'boiled egg', 'double roti': 'bread',
  sarda: 'sarda garma', // 27 Dec 2026: the melon, not sardai (thandai)
  sabzi: 'mix sabzi', sabzee: 'mix sabzi', vegetable: 'mix sabzi', // 26 Dec 2026: "Vegetable biryani" now starts with the word
});
/** The food-list word for a whole search that names a plain food ("anda" → "egg"), or null. Never the typed text itself. */
export function plainFood(query) {
  // One Urdu-script word ("دہی", "پالک"): the food it names leads, not the first dish whose Urdu name holds the word (26 Dec 2026).
  const raw = String(query ?? '').normalize('NFC').trim(); if (Object.hasOwn(URDU_FOOD, raw) && URDU_FOOD[raw]) return PLAIN_AS[URDU_FOOD[raw]] || URDU_FOOD[raw];
  const q = norm(query), v = Object.hasOwn(PLAIN_AS, q) ? PLAIN_AS[q] : null; return v && v !== q ? v : null;
}
// Typed phrases (two or more words) → the food list's words.
export const PHRASE = Object.freeze([
  ['coca cola', 'cola'], ['7 up', 'cola'], ['7up', 'cola'], ['mountain dew', 'cola'], ['kit kat', 'kitkat'], ['corn flakes', 'cornflakes'], ['dairy milk', 'milk chocolate'],
  ['french fries', 'fries'], ['soft drink', 'cola'], ['cold drink', 'cola'], ['black coffee', 'americano'], ['ice cream', 'ice cream'], ['milky way', 'mars'], ['laughing cow', 'cheese'],
]);
// Words that say nothing about the food. Dropped only when the full phrase finds too little.
export const SEARCH_FILLER = new Set(['ki', 'ka', 'ke', 'and', 'aur', 'with', 'wala', 'wali', 'walay', 'the', 'of', 'a', 'some', 'from', 'se', 'bar', 'brand']);
const ARABIC_SCRIPT = /[؀-ۿ]/;
/**
 * Other ways to read a search: [{ q, why }] in the order to try, never including the typed text itself.
 * known(word) says whether the word is a whole word somewhere in the food list.
 */
export function rewrites(query, known = () => false) {
  const base = norm(query), out = [], add = (q, why) => { q = q.replace(/\s+/g, ' ').trim(); if (q && q !== base && !out.some(o => o.q === q)) out.push({ q, why }); };
  let text = base;
  // Urdu is read from the text as typed: the normaliser splits letters such as آ into two marks.
  if (ARABIC_SCRIPT.test(query)) { text = norm(String(query).normalize('NFC').trim().split(/\s+/).map(w => (w in URDU_FOOD ? URDU_FOOD[w] : w)).join(' ')); add(text, 'urdu'); }
  let phr = ` ${text} `; for (const [a, b] of PHRASE) phr = phr.replace(` ${a} `, ` ${b} `);
  add(phr, 'spelling');
  const words = phr.trim().split(' ').filter(Boolean);
  const same = words.map(w => (!known(w) && SAME_AS[w]) || w);
  add(same.join(' '), 'spelling');
  // "daal" and "dal", "kabab" and "kebab": both are in the list, on different foods.
  const swap = words.map(w => SAME_AS[w] || w); add(swap.join(' '), 'spelling');
  if (words.length > 1) add(same.filter(w => !SEARCH_FILLER.has(w)).join(' '), 'fewer words');
  return out;
}
