// Voice: restaurant-chain items (js/food-chains.js) for the SURE / UNSURE / NOT CAUGHT tiers in js/voicetier.js.
//
// A chain item is only ever chosen when the person names the chain ("KFC zinger", "zinger from KFC") or says an item
// name only one chain uses ("mcarabia", "zingeratha"). Then the person's own country's version is SURE; when the item
// exists in more than one country and their country is not known, the versions are listed (UNSURE). Plain dish names
// ("zinger", "fries") stay with the generic dish; the person's country's chain versions are offered beside it.
import { CHAIN_DISHES, CHAIN_INFO, DISHES, homeCountry } from './nutrition.js';
import { CHAIN_HEARD, ITEM_HEARD } from './food-chains.js';

const norm = s => ` ${String(s || '').toLowerCase().replace(/[’']/g, '').replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim()} `;
// Words that say nothing about which item: amounts, fillers, "from", "at", plurals are handled below.
const SKIP = new Set('aaj kal i me my we had have ate eat eaten a an the one two three four five six seven eight nine ten half ek aik do teen char chaar aadha aadhi dedh dhai from at se say sy and aur with plus of some for lunch dinner breakfast snack meal maine khaya khaye khayi khai today yesterday also just then piece pieces pcs pc'.split(' '));
const isNum = w => /^\d+(\.\d+)?$/.test(w);
// The generic dishes' words: an item key with none of its own ("fries", "zinger") is not enough to name a chain.
const GENERIC = new Set(DISHES.flatMap(d => norm(`${d.name} ${d.alias}`).trim().split(' ')));
const distinctive = k => k.split(' ').some(w => !GENERIC.has(w) && !GENERIC.has(singular(w)));

// Chain words as said, longest first, with the phone's usual mishearings of them ("hollow guys" → The Halal Guys).
const SAY = [];
for (const d of Object.values(CHAIN_INFO)) for (const w of d.say || []) SAY.push([w, d.chain]);
// One-word mishearings that are everyday English ("randoms", "favourite", "roasters") are left out: checked by hand.
const NOT_ALONE = new Set(['randoms', 'favourite', 'roasters', 'rosters', 'dixie', 'mollys']);
for (const { heard, chain } of CHAIN_HEARD) if (!GENERIC.has(heard) && !NOT_ALONE.has(heard) && !heard.split(' ').every(w => GENERIC.has(w))) SAY.push([heard, chain]);
SAY.sort((a, b) => b[0].length - a[0].length);
// Item mishearings from the research, kept only where they are not plain food words ("ginger" stays ginger).
const ITEM_BY_HEARD = new Map();
for (const [h, id] of ITEM_HEARD) if (h.split(' ').some(w => !GENERIC.has(w)) && h.length > 3) ITEM_BY_HEARD.set(h, [...(ITEM_BY_HEARD.get(h) || []), id]);

const byId = new Map(CHAIN_DISHES.map(d => [d.id, d]));
const singular = w => (w.length > 4 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w);
function itemsFor(rest, chain) {
  if (!rest) return [];
  const forms = [rest, rest.split(' ').map(singular).join(' ')];
  return CHAIN_DISHES.filter(d => (!chain || d.chain === chain) && forms.some(f => d.keys.includes(f) || d.keys.includes(f + 's')));
}
const firstHome = (list, cc) => (cc ? [...list.filter(d => d.country === cc), ...list.filter(d => d.country !== cc)] : list);

/**
 * One phrase → { chain, ids, sure, rest } when it names a chain or a chain-only item, else null.
 * sure: one item to log (the person's country's version, or the only version there is). ids: best first.
 */
export function chainRead(phrase, { cc = homeCountry() } = {}) {
  let t = norm(phrase), chain = null, plain = false;
  for (const [w, c] of SAY) if (t.includes(` ${w} `)) { chain = c; t = t.replace(` ${w} `, ' '); break; }
  const words = t.trim().split(' ').filter(w => w && !isNum(w));
  const rest = words.filter(w => !SKIP.has(w)).join(' ');
  // "meal" can be part of the item ("fillet burger meal"): with it first, then without.
  const withMeal = words.filter(w => w === 'meal' || !SKIP.has(w)).join(' ');
  let hits = withMeal !== rest ? itemsFor(withMeal, chain) : [];
  if (!hits.length) hits = itemsFor(rest, chain);
  let misheard = false; // an item's mishearing ("nearly" for a nihari) decides nothing unless the chain was named
  if (!hits.length && ITEM_BY_HEARD.has(rest)) { hits = ITEM_BY_HEARD.get(rest).map(id => byId.get(id)).filter(d => d && (!chain || d.chain === chain)); misheard = !chain; }
  if (!hits.length) return chain ? { chain, ids: [], sure: null, rest } : null;
  if (!chain) {
    // No chain said: only an item name a single chain uses, and not an everyday food word.
    const chains = new Set(hits.map(d => d.chain));
    if (chains.size !== 1) return null;
    chain = hits[0].chain;
    plain = misheard || !distinctive(rest); // also a generic dish's name ("mcchicken", "big mac"): the generic dish wins when it is sure
  }
  const ordered = firstHome(hits, cc);
  const mine = cc ? hits.filter(d => d.country === cc) : [];
  const countries = new Set(hits.map(d => d.country));
  let sure = null;
  if (plain) return { chain, ids: ordered.map(d => d.id), sure, rest, plain }; // no chain said and a generic name: ask
  if (mine.length === 1) sure = mine[0].id;
  else if (!mine.length && hits.length === 1) sure = hits[0].id;
  else if (!cc && countries.size === 1 && hits.length === 1) sure = hits[0].id;
  return { chain, ids: ordered.map(d => d.id), sure, rest, plain };
}

/** The person's country's chain versions of a dish named plainly ("zinger" → KFC Zinger (UAE)), for "did you mean". */
export function homeVersions(phrase, { cc = homeCountry() } = {}) {
  if (!cc) return [];
  const rest = norm(phrase).trim().split(' ').filter(w => w && !SKIP.has(w) && !isNum(w)).join(' ');
  return itemsFor(rest, null).filter(d => d.country === cc).map(d => d.id);
}
