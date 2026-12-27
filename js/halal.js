// Halal by default (audit fixes, 23 Dec 2026; audit 03 finding 3). Members are in Pakistan and the UAE, so pork, alcohol
// and other non-halal items are never offered (meal plan, one-tap ideas, suggestions, eating-out lists) and do not show
// in the logging search, unless the member switches "Show non-halal foods" on in Food settings (S.food.showNonHalal,
// default off). Pure: no DOM, storage or clock. Tested by tests/halal.test.mjs, which reads the whole food data.
//
// How an item is judged, in order:
//   1. TAGGED: the item is on the reviewed list below (by reference id or by exact name). Always non-halal.
//   2. CLEARED: the exact name was reviewed and is halal as sold (a beef "pepperoni" in Lahore, a "mint margarita"
//      mocktail). Always allowed.
//   3. HARD words (pork, bacon, ham, wine, beer…): non-halal unless the name itself says what it is made of
//      ("turkey bacon", "beef pepperoni", "ginger beer", "virgin mojito"). This is the fail-closed step: a food nobody
//      has reviewed yet, a scanned product or a food the member typed is hidden until the switch is on.
// SUSPECT words (sausage, hot dog, tiramisu, carbonara…) do not hide anything by themselves: in Pakistan and the UAE
// they are normally halal. The test makes every such item in the food data a reviewed decision (TAGGED or CLEARED), so a
// new one cannot be added without someone looking at it.
// [J] The word lists are the app's working judgement, not a certifier's list. This is not a halal certificate: meat
// that is not zabiha, cross-contact and restaurant practice cannot be seen from a name. Chains abroad keep their own
// "halal: all / some / check" label (js/food-chains.js, js/places-halal.js).

const norm = s => String(s ?? '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

export const HARD = Object.freeze({
  pork: ['pork', 'bacon', 'ham', 'prosciutto', 'pancetta', 'lard', 'mortadella', 'salami', 'chorizo', 'pepperoni', 'bratwurst', 'frankfurter', 'gammon', 'pig'],
  alcohol: ['alcohol', 'alcoholic', 'wine', 'beer', 'lager', 'stout', 'cider', 'rum', 'whisky', 'whiskey', 'vodka', 'brandy', 'bourbon', 'liqueur', 'champagne', 'sake', 'tequila', 'gin', 'sangria', 'kahlua', 'baileys', 'mirin'],
});
export const SUSPECT = Object.freeze(['sausage', 'hot dog', 'hotdog', 'ribs', 'rib', 'schnitzel', 'carbonara', 'tiramisu', 'gelatin', 'gelatine', 'cocktail', 'margarita', 'mojito', 'ale']);
// A word in the same name that says the item is not pork / not alcohol.
const MEAT_OK = ['beef', 'turkey', 'chicken', 'mutton', 'lamb', 'veal', 'veg', 'vegan', 'vegetarian', 'vegetable', 'halal', 'fish', 'duck', 'soya', 'soy', 'plant'];
const DRINK_OK = ['ginger', 'root', 'virgin', 'mocktail', 'mocktails', 'vinegar'];
const PHRASE_OK = ['hamburger', 'ham burger', 'glute ham', 'no alcohol', 'without alcohol', 'alcohol free', 'non alcoholic beer', 'non alcoholic wine', 'non alcoholic', 'ginger beer', 'root beer', 'ginger ale'];

/** Reviewed non-halal items. key: "t:id" for a food reference, or "name:<normalised name>". value: 'pork' | 'alcohol'. */
export const TAGGED = Object.freeze({
  'indb:ASC035': 'pork',   // Salami sandwich (Indian recipe databank: pork salami unless stated)
  'indb:BFP124': 'pork',   // Bacon and mushroom pancake
  'indb:OSR128': 'pork',   // Ham and Bean soup
  'name:salami sandwich': 'pork', 'name:bacon and mushroom pancake': 'pork', 'name:ham and bean soup': 'pork',
});
/** Reviewed names that are halal as sold (23 Dec 2026 review of every HARD or SUSPECT hit in the food data).
 *  Pakistan restaurants: meat is halal by law and "pepperoni", "sausage", "bacon-style" are beef, chicken or turkey;
 *  "margarita" and "mojito" on these menus are mint or fruit mocktails. UAE chains listed here are halal chains. */
export const CLEARED = Object.freeze(new Set([
  // js/nutrition.js generic dishes (their own ingredient lists have no pork or alcohol)
  'sausage (chicken or beef)', 'hot dog', 'mint lemonade (mint margarita)', 'tiramisu', 'pukhtay (ribs, pashtun style)', 'qabardagh / surkh kada (garlic-fried steamed ribs)',
  'tabak maaz (fried ribs)', // 27 Dec 2026: Kashmiri mutton ribs in milk and ghee; its ingredient list has no pork or alcohol
  // js/foods-indb.js
  'lem-o-gin', // lemon and ginger drink
  // js/food-chains.js (Pickl UAE: beef bacon, halal chain)
  'bbq bacon cheeseburger',
  // js/places-chains2.js (Papa Johns UAE: beef pepperoni; halal chain abroad, beef "bacon-style")
  'pepperoni pizza, 10" (whole)', 'pepperoni & jalapeño pizza, 10" (whole)', 'smoke house (beef, bacon-style, onion rings, bbq)',
  // js/places-*.js, Pakistan and UAE restaurants
  'mint margarita', 'fresh juice cocktail', 'fruit cocktail juice', 'fruit cocktail', 'tangy tomato pasta with turkey bacon', 'rib eye steak', 'chicken pepperoni pizza (4 slices)',
  'mint margarita (welcome drink)', 'mojito', 'rib eye / t-bone steak', 'schnitzel', 'fruit cocktail cake (slice)', 'tiramisu french toast', 'double pepperoni and hot honey pizza (2 slices)', 'beef short ribs',
  'mint margarita / juice', 'smoked sausage shakshuka', 'blueberry margarita', 'floral tiramisu cup', 'lamb ribs (per plate)', 'pepperoni pizza (medium)', 'bbq ribs (plate)',
  'prime rib with blue cheese', 'cheese pepperoni pizza (per slice)', 'tiramisu latte', 'jalapeño bacon fried chicken burger', 'chilli cheese hot dog', 'grilled mutton ribs', 'mixed berry mojito', 'mutton ribs',
  'signature hot dog', 'peach mojito', 'buffet: grilled mutton ribs', 'pepperoni pizza (per slice)', 'bbq mutton ribs (half)', 'buffet: tiramisu', 'bbq mutton ribs (plate)', 'beef ribs (plate)', 'mutton ribs (plate)', 'mint mojito',
  'pepperoni with hot honey (per slice)', 'tiramisu cake', 'mutton ribs (preorder, plate)', 'chicken schnitzel', 'spaghetti carbonara', 'iced tiramisu latte', 'rib-eye steak',
  'eggs with sourdough & merguez sausage', 'pepperoni pizza (whole, ~4 slices)', 'rib eye with mushroom sauce', 'strawberry mojito', 'pepperoni pizza (2 slices)', 'rib croquettes',
  'sausage tikka (seekh)', 'pepperoni pizza, deep pan (slice)', 'pepperoni pizza, thin crust (slice)', 'pepperoni pizza, deep pan (medium, 6 slices)', 'mint margarita (glass)', 'chicken chorizo (plate)',
  // UAE branches of Pizza Hut and Papa John's serve beef pepperoni (halal menus in the UAE)
  'pepperoni pan pizza (medium)', 'pepperoni pizza, original crust 10" (whole)', 'fresh fruit cocktail juice',
  'bacon bleu cheese burger (thick beef patty, turkey bacon, bleu cheese sauce)', 'afghani burger (beef sausage)', 'double sausage afghani burger', 'afghani beef sausage burger', 'mexican chicken schnitzel burger', 'peach margarita',
].map(s => s.toLowerCase())));

const hasWord = (n, w) => (' ' + n + ' ').includes(' ' + w + ' ');
const anyWord = (n, list) => list.find(w => hasWord(n, w)) || null;

/** The HARD or SUSPECT word a name contains: { kind: 'pork'|'alcohol'|'suspect', word } or null. For the data test. */
export function wordIn(name) {
  const n = norm(name);
  for (const [kind, list] of Object.entries(HARD)) { const w = anyWord(n, list); if (w) return { kind, word: w }; }
  const s = anyWord(n, SUSPECT); return s ? { kind: 'suspect', word: s } : null;
}
/** Does the name itself say what the item is made of ("mutton ribs", "beef sausage", "turkey bacon")? */
export const selfExplained = name => !!anyWord(norm(name), MEAT_OK);
/** Was this exact name (or reference) reviewed, either way? */
export const reviewed = (name, ref = null) => CLEARED.has(String(name ?? '').toLowerCase().trim()) || !!TAGGED['name:' + norm(name)] || !!(ref && TAGGED[`${ref.t}:${ref.id}`]);

/**
 * Is this food non-halal? @returns 'pork' | 'alcohol' | null.
 * name: the food's name as shown. ref: its reference ({ t, id }) when it has one.
 */
export function nonHalal(name, ref = null) {
  if (ref && TAGGED[`${ref.t}:${ref.id}`]) return TAGGED[`${ref.t}:${ref.id}`];
  const n = norm(name); if (!n) return null;
  if (TAGGED['name:' + n]) return TAGGED['name:' + n];
  if (CLEARED.has(String(name).toLowerCase().trim())) return null;
  if (PHRASE_OK.some(p => n.includes(p))) { // the phrase explains the hit; look for another one outside it
    const rest = PHRASE_OK.reduce((s, p) => s.split(p).join(' '), n).replace(/\s+/g, ' ').trim();
    return rest === n ? null : nonHalalWords(rest);
  }
  return nonHalalWords(n);
}
function nonHalalWords(n) {
  if (anyWord(n, HARD.pork) && !anyWord(n, MEAT_OK)) return 'pork';
  if (anyWord(n, HARD.alcohol) && !DRINK_OK.some(w => hasWord(n, w))) return 'alcohol';
  return null;
}
/** The member's switch. Default off: non-halal foods are not shown. */
export const showNonHalal = S => S?.food?.showNonHalal === true;
/** May this food be shown or offered to this member? */
export const halalOk = (S, name, ref = null) => showNonHalal(S) || !nonHalal(name, ref);
/** Keep only the foods that may be shown. nameOf / refOf read a list row. */
export function keepHalal(S, list, nameOf = x => x?.name, refOf = x => x?.ref || null) {
  if (showNonHalal(S)) return list || [];
  return (list || []).filter(x => !nonHalal(nameOf(x), refOf(x)));
}
export const SETTING = Object.freeze({
  label: 'Show non-halal foods',
  sub: 'Off: pork and alcohol items stay out of your plan, ideas and search. This reads food names; it is not a halal certificate.',
  hidden: 'Not shown: a non-halal food. You can switch these on in Food settings.',
});
