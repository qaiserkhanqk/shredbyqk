// Builds js/food-chains.js (branded chain menu items, keyed chain + country) from the chains research file.
// Run: node tools/build-food-chains.mjs <path to CHAINS.json>   (pk-foods research, 10 Dec 2026)
// The output is data only. js/nutrition.js turns each row into a dish (its nutrition fixed, not worked out from a recipe)
// and fills calories-only rows from the linked generic dish, scaled to those calories.
import fs from 'node:fs';
import { DISH } from '../js/nutrition.js';

const file = process.argv[2];
if (!file) { console.error('usage: node tools/build-food-chains.mjs <CHAINS.json>'); process.exit(1); }
const data = JSON.parse(fs.readFileSync(file, 'utf8'));
const norm = s => String(s || '').toLowerCase().replace(/[’']/g, '').replace(/&/g, ' and ').replace(/[^a-z0-9؀-ۿ]+/g, ' ').trim();
const NUMW = /^(?:\d+|one|two|three|four|five|six|nine|ten|a|the)$/;

// Generic dish for items the research left unlinked (existing_id null): first keyword that matches the item name.
const FALLBACK = [
  [/coleslaw|slaw/, 'salad'], [/over rice|chicken platter|gyro platter|combo platter/, 'chicken_over_rice'], [/hummus/, 'hummus'],
  [/baklava/, 'baklava'], [/white sauce/, 'toum'], [/tender|strip|buckshot|bites/, 'nuggets'], [/mcflurry|sundae/, 'sundae'],
  [/apple pie|mango pie|pie\b/, 'pastry'], [/garlic bread|cheezy sticks/, 'garlic_bread'], [/mash/, 'mashed_potatoes'],
  [/corn on the cob/, 'bhutta'], [/halloumi/, 'grilled_halloumi'], [/pastel de nata/, 'pastel_de_nata'], [/spicy rice bowl/, 'chicken_biryani'],
  [/spicy rice/, 'zeera_rice'], [/macho peas/, 'matar_pulao'], [/filet o fish|fish/, 'fish_and_chips'], [/mcarabia|pitta|pita|wrap|sandwich \(pita\)|combo sandwich/, 'chicken_wrap'],
  [/tawook platter/, 'shish_tawook'], [/grilled chicken platter|stuffed chicken|butterfly|thigh/, 'peri_peri_chicken'], [/falafel/, 'falafel'],
  [/stew/, 'chicken_salan'], [/appam/, 'masala_dosa'], [/black pepper/, 'chilli_chicken'], [/chiller|iced capp/, 'iced_capp'],
  [/double double|coffee/, 'coffee_cream_sugar'], [/biscuit|fruit bun/, 'scones'], [/spaghetti/, 'spaghetti_bolognese'], [/mac and cheese/, 'mac_and_cheese'],
  [/doner box/, 'doner_kebab'], [/rice and spice|rice bowl/, 'chicken_biryani'], [/shrimp|big baik/, 'zinger_burger'], [/quarter pounder/, 'beef_burger'],
  [/grilled chicken burger|slider/, 'chicken_burger'], [/burger/, 'zinger_burger'], [/combo|platter|box|meal/, 'fried_chicken'],
];
const COUNTRY = { AE: 'UAE', PK: 'Pakistan', GB: 'UK', US: 'USA' };

// Chain words: the chain's name, and spellings most of its items share ("kfc", "kentucky", "hardys", "halal guys").
const byChain = new Map();
for (const it of data.items) { if (!byChain.has(it.chain)) byChain.set(it.chain, []); byChain.get(it.chain).push(it); }
const chainWords = new Map(), chainHeard = new Map();
for (const [chain, items] of byChain) {
  const set = new Set();
  for (const part of [chain.replace(/\(.*?\)/g, ' '), ...[...chain.matchAll(/\(([^)]*)\)/g)].map(m => m[1]).filter(x => !/^(UAE|PK|UK|US)$/.test(x))].map(norm).filter(Boolean)) {
    set.add(part); set.add(part.replace(/ /g, ''));
    if (part.startsWith('the ')) set.add(part.slice(4));
    if (/ coffees$/.test(part)) set.add(part.replace(/ coffees$/, ''));
  }
  const heard = new Map();
  for (const it of items) for (const s of new Set(it.mishearings.map(norm))) heard.set(s, (heard.get(s) || 0) + 1);
  // Per country menu: a spelling most of its items carry, and not part of the item's own name ("iced capp" is an item).
  for (const cc of new Set(items.map(i => i.country))) {
    const menu = items.filter(i => i.country === cc), count = new Map();
    for (const it of menu) for (const s of new Set(it.spellings.map(norm))) if (s && !` ${norm(it.name)} `.includes(` ${s} `)) count.set(s, (count.get(s) || 0) + 1);
    for (const [s, c] of count) if (c >= Math.max(2, menu.length / 2)) set.add(s);
  }
  chainWords.set(chain, [...set].filter(Boolean).sort((a, b) => b.length - a.length));
  // Mishearings most items share are the chain's name misheard ("hollow guys", "pop eyes").
  chainHeard.set(chain, [...heard].filter(([s, c]) => s && c >= Math.max(2, items.length / 2)).map(([s]) => s));
}
const stripChain = (s, chain) => {
  let t = ` ${norm(s)} `;
  for (const w of chainWords.get(chain)) t = t.replace(new RegExp(` ${w} `, 'g'), ' ');
  return t.replace(/\s+/g, ' ').trim();
};

const rows = [], unresolved = [], itemHeard = [];
for (const it of data.items) {
  const chain = it.chain;
  // The item's own name, without the chain in front ("Al Baik chicken fillet sandwich" → "Chicken fillet sandwich").
  let item = it.name;
  // Only a whole chain name at the start goes ("Crown Fried Chicken over rice" keeps "chicken" if the chain is "crown").
  const lead = norm(item), hit = chainWords.get(chain).find(w => lead.startsWith(w + ' '));
  if (hit) { const n = hit.split(' ').length; const parts = item.split(/\s+/); if (norm(parts.slice(0, n).join(' ')) === hit) item = parts.slice(n).join(' '); }
  else { // one distinctive word of the chain's name ("Calicut Paragon" → "Paragon chicken stew" → "Chicken stew")
    const first = item.split(/\s+/)[0], ft = norm(first), soft = new Set(['chicken', 'fried', 'pizza', 'burger', 'kebab', 'doner', 'coffees', 'bakers', 'foods', 'restaurant', 'hot', 'the']);
    if (ft.length >= 4 && !soft.has(ft) && norm(chain).split(' ').includes(ft) && item.split(/\s+/).length > 1) item = item.split(/\s+/).slice(1).join(' ');
  }
  item = item.replace(/^['’]s\s+/, '');
  item = item[0].toUpperCase() + item.slice(1);
  // Keys: the ways the item alone is said, without the chain or a count ("kfc zinger" → "zinger", "3 strips" → "strips").
  const keys = new Set();
  const addKey = s => { const w = stripChain(s, chain).split(' ').filter(Boolean); while (w.length && NUMW.test(w[0])) w.shift(); const k = w.join(' '); if (k.length >= 3) keys.add(k); };
  const plainName = item.replace(/\(.*?\)/g, ' ');
  plainName.split(/\s+[—–-]\s+|\s*\/\s*/).forEach(addKey);
  addKey(plainName);
  it.voice_names.forEach(addKey);
  it.spellings.filter(s => !chainWords.get(chain).includes(norm(s))).forEach(addKey);
  for (const h of it.mishearings.map(norm)) if (h && !chainHeard.get(chain).includes(h)) itemHeard.push({ heard: h, id: it.id, chain, key: [...keys][0] });

  // Nutrition, best first: official (own country), official (another country's table), third-party, estimated.
  const o = it.official_nutrition || {}, e = it.estimate || {};
  let basis, kcal, p, c, f;
  if (it.nutrition_basis === 'estimated') { basis = 'estimate'; ({ kcal, protein_g: p, carbs_g: c, fat_g: f } = e); }
  else { basis = it.nutrition_basis === 'official' ? (it.table_region === it.country ? 'official' : 'official_abroad') : 'third_party'; ({ kcal, protein_g: p, carbs_g: c, fat_g: f } = o); }
  let base = it.existing_id && DISH[it.existing_id] ? it.existing_id : null, baseGuess = false;
  if (!base) { const hit = FALLBACK.find(([re]) => re.test(norm(it.name))); base = hit && DISH[hit[1]] ? hit[1] : null; baseGuess = true; if (!base) unresolved.push(it.id); }
  let note = '', mult;
  // Popeyes US 2026 guide breast: 620 kcal against 380 kcal in older tables, unverified (research note). Not used: the
  // generic fried chicken piece, scaled to a breast piece (about 1.5 pieces), stands in.
  if (it.id === 'popeyes_ae_signature_breast') { basis = 'estimate'; kcal = p = c = f = null; mult = 1.5; note = 'Popeyes US figure (620 kcal) unverified, not used: generic fried chicken scaled to a breast piece'; }
  else if (basis === 'official_abroad') note = `official ${it.table_region} table, not the ${COUNTRY[it.country] || it.country} one`;
  else if (basis === 'third_party') note = `third-party figures (${it.table_region === it.country ? 'local menu' : it.table_region + ' menu'})`;
  if (/upper.range/i.test(it.notes || '')) note = (note ? note + '; ' : '') + 'upper-range estimate';
  const grams = it.serving?.grams || o.serving_g || null;
  const r1 = v => (v == null ? null : Math.round(v * 10) / 10);
  rows.push({ id: it.id, chain: chain.replace(/\s*\(UAE\)$/, ''), cc: it.country, item, keys: [...keys], ur: [it.urdu, it.arabic].filter(Boolean).join(' '), serve: it.serving?.unit || 'serving', g: grams,
    kcal: r1(kcal), p: r1(p), c: r1(c), f: r1(f), basis, table: it.table_region, base, ...(baseGuess ? { baseGuess: true } : {}), ...(mult ? { mult } : {}),
    src: String(it.source || it.recipe_source || '').split(/\s*;\s*/)[0], ...(note ? { note } : {}) });
}
if (unresolved.length) { console.error('no generic dish for:', unresolved.join(', ')); process.exit(1); }

// Words safe for voice: not only everyday food words ("peri peri" is a dish, "butt karahi" a karahi) and not one plain
// English word ("salt", "shack", "howdy"), so a spoken meal is never read as a chain by accident.
// Checked by hand against the dish list and an English word list (/usr/share/dict/words).
const NOT_SAYABLE = new Set(['peri peri', 'pery pery', 'butt karahi', 'buttkarahi', 'salt', 'shack', 'rooster', 'howdy', 'monal', 'halal cart', 'hot n spicy', 'hotnspicy', 'texas', 'tims', 'perfect chicken', 'crown chicken', 'favourite chicken', '53rd and 6th']);
const sayable = w => !NOT_SAYABLE.has(w);
const chains = [...byChain.keys()].map(chain => {
  const recs = data.chains.filter(c => c.chain === chain), words = chainWords.get(chain);
  return { chain: chain.replace(/\s*\(UAE\)$/, ''), words, say: words.filter(sayable), halal: [...new Set(recs.map(r => r.halal).filter(Boolean))].join('/') || '' };
});
const heardOut = [...chainHeard].flatMap(([chain, hs]) => hs.map(h => ({ heard: h, chain })));

const out = `// Restaurant-chain menu items, keyed chain + country (pk-foods CHAINS research, 10 Dec 2026). Generated by
// tools/build-food-chains.mjs from CHAINS.json; edit the research file and rebuild rather than editing here.
// Each row: id, chain, cc (country: AE, PK, GB, US), item (the item's own name), keys (ways the item alone is said),
// serve, g (grams, null = not published), kcal/p/c/f, basis, table (whose table the figure came from), base (the
// generic dish in js/nutrition.js it is linked to), src.
// basis, best first: official (the chain's own table, same country) > official_abroad (the chain's table for another
// country) > third_party (nutrition database or aggregator) > estimate (worked out from ingredient grams).
// Null macros were not published: js/nutrition.js fills them from the generic dish, scaled to the item's calories, and
// marks them scaled. baseGuess: the research gave no generic dish, so the closest one was picked by name.
// Not included: McDonald's UAE fries (the Saudi table's figures looked wrong; the generic fries stand in). Popeyes
// breast: the US 620 kcal figure is unverified, so the generic fried chicken scaled to a breast piece is used.
export const CHAINS = ${JSON.stringify(chains)};
// Chain names as a phone mishears them (shared by most of a chain's items in the research).
export const CHAIN_HEARD = ${JSON.stringify(heardOut)};
// Item-level mishearings from the research (heard → item id); js/food-mishear.js sorts them into sure and ambiguous.
export const ITEM_HEARD = ${JSON.stringify(itemHeard.map(({ heard, id }) => [heard, id]))};
export const CHAIN_ITEMS = [
${rows.map(r => '  ' + JSON.stringify(r)).join(',\n')},
];
`;
fs.writeFileSync(new URL('../js/food-chains.js', import.meta.url), out);
const by = rows.reduce((a, r) => ((a[r.basis] = (a[r.basis] || 0) + 1), a), {});
console.log(`wrote js/food-chains.js: ${rows.length} items, ${chains.length} chains`, by, `${rows.filter(r => r.baseGuess).length} linked by name`, `${(out.length / 1024).toFixed(0)} KB`);
