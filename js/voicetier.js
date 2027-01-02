// English voice food logging that never logs a wrong food (QK, 2026-12-10: "nihari", "haleem", "chana pulao", "sajji"
// get misheard; the matcher logged chai from the restaurant "Chai Khana" and turned "palak matar" into palak paneer).
//
// Each food heard gets one of three tiers:
//  - SURE: every food word said names one dish exactly (a dish name or alias, the app's default for a bare word such as
//    "biryani", or a known mishearing from the list below). Shown with a tick, still waits for "Log it".
//  - UNSURE: something food-like was heard but not exactly one dish. Never added: the card offers up to three
//    "Did you mean" choices (sound-alikes, the recogniser's other guesses, the meal reader's own guess).
//  - NOT CAUGHT: nothing close. The heard words are shown with "type or search".
// A phrase is judged as a whole, so an unknown pair such as "palak matar" or "chana pulao" is never split into a near
// neighbour ("palak paneer" + "matar pulao"). Words after "from" / "at" that aren't a known place are the place's name
// ("French toast from Chai Khana" → French toast; no chai).
// Pure logic (unit tested in tests/voicetier.test.mjs); the card is drawn by js/voicetier-ui.js.
import { notFood } from './not-food.js';
import { DISH, DISHES, search, homeCountry, CHAIN_DISHES, CHAIN_INFO } from './nutrition.js';
import { parseMeal, readPhrase, NOT_FOOD, strictDishes, DEFAULT_DISH, SAY_DISH, dishWords } from './foodtext.js';
import { exact, rawLev } from './fuzzy.js';
import { key as soundKey, soundsLike, rescueFoodText } from './foodvoicematch.js';
import { searchPlaces } from './menus.js';
import { chainRead, homeVersions } from './voicechain.js';

// ---------- known mishearings ----------
// A small built-in list; js/food-mishear.js (a larger list, written separately) is added when it is present.
// heard → dish id. Words in AMBIGUOUS are everyday English too ("nearly"), so they only ever suggest, never decide.
export const SEED_MISHEAR = {
  hallium: 'haleem', haliem: 'haleem', hailem: 'haleem', helium: 'haleem', halim: 'haleem',
  nearly: 'nihari', nehri: 'nihari', nahari: 'nihari', nehari: 'nihari', niharee: 'nihari', 'new hurry': 'nihari', 'nay hurry': 'nihari',
  sergey: 'sajji', saji: 'sajji', 'such he': 'sajji', sajjie: 'sajji',
  pillow: 'chicken_pulao', 'pull out': 'chicken_pulao', pulav: 'chicken_pulao', pilau: 'chicken_pulao',
  'bury honey': 'chicken_biryani', 'beer honey': 'chicken_biryani', biriyani: 'chicken_biryani',
  paranthas: 'paratha', 'pro thas': 'paratha', 'par otha': 'paratha',
  'kitchen tikka': 'chicken_tikka', 'chicken taka': 'chicken_tikka',
  'cut sorry': 'kachori', 'catch ori': 'kachori', kachauri: 'kachori',
};
export const SEED_AMBIGUOUS = ['nearly', 'helium', 'pillow', 'pull out', 'sergey', 'such he', 'cut sorry', 'catch ori', 'kitchen tikka', 'bury honey', 'beer honey', 'new hurry', 'nay hurry'];

const MISHEAR = new Map(), AMBIG = new Map(); // heard (lower case) → dish id; heard → [dish ids] (suggest only)
const JOINED_HEARD = []; // mishearings with "and"/"with" in them ("and a halwa"): kept whole when a sentence is split
function addMishears(map = {}, ambiguous = []) {
  for (const [h, id] of Object.entries(map || {})) if (typeof id === 'string' && DISH[id]) {
    const k = h.toLowerCase().trim(); MISHEAR.set(k, id);
    if (/(^| )(and|with|aur)( |$)/.test(k) && k.includes(' ')) JOINED_HEARD.push(k);
  }
  for (const a of ambiguous || []) {
    if (typeof a === 'string') { const h = a.toLowerCase().trim(); AMBIG.set(h, [...new Set([...(AMBIG.get(h) || []), ...(MISHEAR.has(h) ? [MISHEAR.get(h)] : [])])]); }
    else if (a && typeof a === 'object') {
      const h = String(a.heard || a.text || a.word || '').toLowerCase().trim(), ids = (a.ids || a.dishes || a.candidates || (a.id ? [a.id] : [])).filter(i => DISH[i]);
      if (h) AMBIG.set(h, [...new Set([...(AMBIG.get(h) || []), ...ids])]);
    }
  }
}
// Said words that a regional dish's alias swallows whole (QK 2: "chana pulao" is not always chana MEWA pulao): ask.
addMishears(SEED_MISHEAR, [...SEED_AMBIGUOUS, { heard: 'chana pulao', ids: ['chana_mewa_pulao', 'beef_pulao', 'cholay', 'daal_chana'] }]);
let extraLoaded = null;
/** Adds js/food-mishear.js when it exists (written by another change; ignored if missing or shaped differently). */
export function loadMishears(importer = () => import('./food-mishear.js')) {
  return extraLoaded ||= Promise.resolve().then(importer).then(m => {
    const mod = m?.default && typeof m.default === 'object' ? { ...m.default, ...m } : m || {};
    const isMap = v => v && typeof v === 'object' && !Array.isArray(v) && Object.values(v).some(x => typeof x === 'string' && DISH[x]);
    const map = mod.MISHEAR || mod.mishear || mod.MISHEARINGS || mod.mishearings || mod.map || Object.values(mod).find(isMap);
    const amb = mod.AMBIGUOUS || mod.ambiguous || Object.values(mod).find(v => Array.isArray(v));
    addMishears(isMap(map) ? map : {}, Array.isArray(amb) ? amb : []);
    return true;
  }).catch(() => false);
}
/** For tests: add entries directly. */
export const addMishearsForTest = addMishears;

// ---------- one phrase ----------
const NUMWORD = /^(?:\d+(?:\.\d+)?|one|two|three|four|five|six|seven|eight|nine|ten|half|ek|aik|do|teen|char|chaar|paanch|aadha|aadhi|dedh|dhai)$/;
const isNumber = w => NUMWORD.test(w);
const tokens = s => String(s || '').toLowerCase().replace(/['’]/g, '').split(/[^a-z0-9.؀-ۿ]+/).filter(Boolean);
/** The words that name the food: fillers, numbers, containers and sizes off. */
// Everyday English words that never name a food (on top of the meal reader's own list).
const PLAIN = new Set('i me my we our you it its this that these those some any for of a an the to in on at have has had ate eat eaten eating was were is also just then today yesterday tonight morning lunch dinner breakfast snack meal maine khaya khaye khayi khai'.split(' '));
const contentWords = s => tokens(s).filter(w => !NOT_FOOD.has(w) && !PLAIN.has(w) && !isNumber(w) && !/^\d/.test(w));
const name = id => DISH[id]?.name || id;
const item = (id, servings = 1, extra = {}) => ({ ref: { t: 'dish', id }, opts: { servings }, name: name(id), ...extra });

/** The dish a set of words names exactly, or null. `how`: 'default' | 'say' | 'exact' | 'mishear'. */
function exactDish(cw) {
  if (!cw.length) return null;
  const joined = cw.join(' ');
  if (MISHEAR.has(joined) && !AMBIG.has(joined)) return { id: MISHEAR.get(joined), how: 'mishear' };
  if (cw.length === 1) {
    const w = cw[0];
    const k = Object.keys(DEFAULT_DISH).find(x => exact(w, x));
    if (k && DISH[DEFAULT_DISH[k]]) return { id: DEFAULT_DISH[k], how: 'default' };
    if (SAY_DISH[w]) { const r = exactDish(dishWords(SAY_DISH[w])); return r && { ...r, how: 'say' }; }
    // Urdu plurals ("parathe", "samose", "kababon"): only when the singular is the app's default for that word.
    const sing = w.replace(/(?:ay|ey|e|on|ain)$/, 'a'), k2 = sing !== w && Object.keys(DEFAULT_DISH).find(x => exact(sing, x));
    if (k2 && DISH[DEFAULT_DISH[k2]]) return { id: DEFAULT_DISH[k2], how: 'default' };
  }
  const hits = strictDishes(cw);
  if (!hits.length) return null;
  // One word on its own must be the dish's whole name ("kachori"), not one word of it ("kari" is not kari chawal).
  if (cw.length === 1 && !exact(cw[0], dishWords(DISH[hits[0].d.id].name.replace(/\(.*?\)/g, ' ')).join(' '))) return null;
  // The words are one dish's whole name ("cholay", "beef pulao", "paratha roll"): that dish, even when regional
  // cousins share the words (chikar cholay, Bannu pulao, zinger paratha roll; 308 dishes added 10 Dec 2026).
  const whole = hits.find(h => exact(joined, dishWords(DISH[h.d.id].name.replace(/\(.*?\)/g, ' ')).join(' ')));
  if (whole) return { id: whole.d.id, how: 'exact' };
  // One dish clearly ahead: the words name it, not a family of dishes ("beef" alone is haleem, nihari, beef pulao…).
  if (hits.length > 1 && hits[0].score - hits[1].score < 0.9) return null;
  return { id: hits[0].d.id, how: 'exact' };
}

/** Substitute known mishearings word by word (longest first). Returns the new words and what was swapped. */
function unmishear(cw) {
  const out = [], swapped = [];
  for (let i = 0; i < cw.length;) {
    let done = false;
    for (let n = Math.min(3, cw.length - i); n >= 1 && !done; n--) {
      const h = cw.slice(i, i + n).join(' ');
      if (MISHEAR.has(h) || AMBIG.has(h)) {
        const ids = [...new Set([MISHEAR.get(h), ...(AMBIG.get(h) || [])].filter(Boolean))];
        swapped.push({ heard: h, ids, ambiguous: AMBIG.has(h) });
        // A sure mishearing reads as the dish's own words; an ambiguous one stays a word nothing knows.
        if (!AMBIG.has(h) && ids[0]) out.push(...dishWords(DISH[ids[0]].name.replace(/\(.*?\)/g, ' ')).slice(0, 3));
        else out.push(`?${h}`);
        i += n; done = true;
      }
    }
    if (!done) { out.push(cw[i]); i++; }
  }
  return { words: out, swapped };
}

/** Can these words be read as one or two dishes, each exactly? → [{ id }] or null. */
function sureRead(cw) {
  if (!cw.length || cw.some(w => w.startsWith('?'))) return null;
  const one = exactDish(cw);
  if (one) return [one];
  // Two dishes said together ("halwa puri", "daal chawal"): both halves must each be exact.
  // A half of one word counts only as the app's default for that word ("daal", "chawal"), never by an alias.
  const half = ws => { const r = exactDish(ws); return r && (ws.length > 1 || r.how !== 'exact') ? r : null; };
  for (let i = 1; i < cw.length && cw.length <= 4; i++) {
    const a = half(cw.slice(0, i)), b = half(cw.slice(i));
    if (a && b && a.id !== b.id) return [a, b];
  }
  return null;
}

const placeKnown = words => {
  const q = words.join(' ');
  if (q.length < 3) return null;
  const hits = searchPlaces(q, [], 5);
  return hits.find(h => tokens(h.place.name).join(' ') === q)?.place || null;
};

// Each dish's name, and its alias words in windows of n, as sound keys: built once per window size.
const KEYS = new Map();
function dishKeys(n) {
  if (KEYS.has(n)) return KEYS.get(n);
  const out = DISHES.map(d => {
    const names = [d.name.replace(/\(.*?\)/g, ' ')], al = dishWords(d.alias);
    for (let i = 0; i < al.length; i++) names.push(al.slice(i, i + n).join(' '));
    return { id: d.id, keys: [...new Set(names.map(x => dishWords(x).map(soundKey).join('')).filter(Boolean))] };
  });
  KEYS.set(n, out);
  return out;
}
/** Sound-alike dishes for heard words: consonant skeletons compared with every dish name and alias. */
function soundDishes(cw, limit = 4) {
  const plain = cw.filter(w => !w.startsWith('?')).concat(cw.filter(w => w.startsWith('?')).map(w => w.slice(1).split(' ')).flat());
  if (!plain.length) return [];
  const k = plain.map(soundKey).join('');
  if (k.length < 2) return [];
  const scored = [];
  for (const { id, keys } of dishKeys(plain.length)) {
    let best = 9;
    for (const nk of keys) {
      if (Math.abs(nk.length - k.length) > k.length / 2) continue;
      const d0 = rawLev(k, nk) / Math.max(k.length, nk.length);
      if (d0 < best) best = d0;
    }
    if (best <= 0.34) scored.push({ id, s: best });
  }
  // Word by word: the app's own sound-alike table ("rote" → roti, "nehari" → nihari), then the dishes that word names.
  for (const w of plain) for (const f of soundsLike(w)) for (const h of strictDishes([f]).slice(0, 2)) scored.push({ id: h.d.id, s: 0.3 });
  scored.sort((a, b) => a.s - b.s);
  return [...new Set(scored.map(x => x.id))].slice(0, limit);
}

/**
 * One phrase ("two dahi phulki", "French toast from Chai Khana") → a group:
 * { heard, tier: 'sure'|'unsure'|'none', items: [meal items], choices: [{ ref, name }], place }
 */
const SEEN = new Map(); // the card is redrawn as words arrive: the same phrases come back again and again
export function tierPhrase(phrase, { alts = [] } = {}) {
  const k = `${homeCountry() || ''}\u0000${phrase}\u0000${alts.join('\u0001')}`; // the person's country changes the chain versions
  if (SEEN.has(k)) return SEEN.get(k);
  const g = tierPhraseNow(phrase, alts);
  if (SEEN.size > 300) SEEN.clear();
  SEEN.set(k, g);
  return g;
}
// Edge words around a mishearing ("half sindy biryani", "maine the money pulao khaya").
const EDGE = new Set([...PLAIN, 'aaj', 'kal', 'for', 'khaya', 'khaye', 'khayi', 'had', 'ate']);
/** The whole phrase is a known mishearing ("key char", "sindy biryani"): its dish, before the words are read one by one. */
function wholeMishear(phrase) {
  const tk = tokens(phrase), tries = [tk];
  let a = 0, b = tk.length;
  while (a < b && (EDGE.has(tk[a]) || isNumber(tk[a]))) a++;
  while (b > a && EDGE.has(tk[b - 1])) b--;
  tries.push(tk.slice(a, b));
  for (const t of tries) {
    const h = t.join(' ');
    if (t.length < 2 && !MISHEAR.has(h)) continue;
    if (AMBIG.has(h)) return { ambiguous: true, ids: AMBIG.get(h), heard: h };
    if (MISHEAR.has(h)) return { ambiguous: false, ids: [MISHEAR.get(h)], heard: h };
  }
  return null;
}
function tierPhraseNow(phrase, alts) {
  const wm = wholeMishear(phrase);
  if (wm && !wm.ambiguous) {
    const heardM = String(phrase || '').trim(), amount = readPhrase(` ${tokens(heardM).join(' ')} `.replace(` ${wm.heard} `, ' ').trim()).amount || 1; // "key char": char is the dish, not four
    return { heard: heardM, tier: 'sure', items: [item(wm.ids[0], amount, { sure: true, said: heardM })], choices: [], place: null, words: contentWords(heardM) };
  }
  // A restaurant chain or a chain-only item ("KFC zinger", "mcarabia"): js/voicechain.js picks the version.
  const ch = chainRead(phrase);
  const generic = ch?.plain ? tierPhraseGeneric(phrase, alts) : null;
  if (generic?.tier === 'sure') return withHome(generic, phrase);
  if (ch?.ids.length) {
    const heardC = String(phrase || '').trim(), amount = readPhrase(heardC.toLowerCase()).amount || 1;
    const g = { heard: heardC, tier: 'sure', items: [], choices: [], place: null, words: contentWords(heardC), chain: ch.chain };
    if (ch.sure) { g.items = [item(ch.sure, amount, { sure: true, said: heardC })]; return g; }
    // The person's country's versions, then the generic dish, then other countries' versions.
    const cc = homeCountry(), base = DISH[ch.ids[0]]?.generic, mine = ch.ids.filter(id => DISH[id].country === cc);
    const ids = mine.length ? [...mine.slice(0, 2), base, ...ch.ids] : ch.plain ? [base, ...ch.ids] : [...ch.ids.slice(0, base ? 2 : 3), base];
    g.tier = 'unsure'; g.amount = amount;
    g.choices = [...new Set(ids.filter(Boolean))].slice(0, 3).map(id => ({ ref: { t: 'dish', id }, name: name(id) }));
    return g;
  }
  const g = withHome(generic || tierPhraseGeneric(phrase, alts), phrase);
  // A chain we know was named but not an item of its menu we know ("al baik broast"): ask, offering its items too.
  if (ch?.chain && g?.tier === 'sure') {
    const own = CHAIN_DISHES.filter(d => d.chain === ch.chain && g.items.some(it => d.generic === it.ref.id)).map(d => d.id);
    g.choices = [...new Set([...own, ...g.items.map(it => it.ref.id)])].slice(0, 3).map(id => ({ ref: { t: 'dish', id }, name: name(id) }));
    g.tier = 'unsure'; g.amount = g.items[0]?.opts?.servings || 1; g.items = [];
  }
  return g;
}
// A plain dish name: the person's country's chain versions ride along ("zinger" → KFC Zinger (UAE) as a choice).
function withHome(g, phrase) {
  if (!g) return g;
  const home = homeVersions(phrase);
  if (!home.length) return g;
  if (g.tier === 'sure') g.branded = home.map(id => ({ ref: { t: 'dish', id }, name: name(id) }));
  else {
    const ids = [...new Set([...home.slice(0, 1), ...g.choices.map(c => c.ref.id)])].slice(0, 3);
    g.choices = ids.map(id => ({ ref: { t: 'dish', id }, name: name(id) }));
    g.tier = 'unsure';
  }
  return g;
}
function tierPhraseGeneric(phrase, alts) {
  let text = String(phrase || '').trim(), place = null, knownPlace = null;
  // "… from Chai Khana", "… at Kababjees": a known place keeps its menu; any other name is only the place.
  // Said the Urdu way ("Chai Khana se French toast"), the place comes first.
  let at = text.match(/^(.*?)\b(?:from|at)\s+(.+)$/i);
  const se = !at && text.match(/^(.+?)\s+(?:se|say|sy)\s+(.+)$/i);
  if (se && contentWords(se[1]).length && sureRead(unmishear(contentWords(se[2])).words)) at = [se[0], se[2], se[1]];
  if (at) {
    const pw = tokens(at[2]).filter(w => !['the', 'a', 'restaurant', 'cafe', 'hotel', 'place', 'shop', 'maine', 'mainey', 'i', 'we'].includes(w));
    knownPlace = placeKnown(pw);
    if (!knownPlace) { place = pw.map(w => w[0].toUpperCase() + w.slice(1)).join(' '); text = at[1]; }
  }
  const heard = text.trim();
  const raw = contentWords(text);
  const { amount } = readPhrase(text.toLowerCase());
  const g = { heard: String(phrase || '').trim(), tier: 'none', items: [], choices: [], place, words: raw };
  if (!raw.length) return null; // nothing food-like ("i had", "for lunch")
  const { words: cw, swapped } = unmishear(raw);
  const parsed = parseMeal(knownPlace ? String(phrase) : heard);

  // A known place's menu item: every food word said must be in the item's name.
  if (knownPlace && parsed.items.length === 1 && !parsed.unknown.length) {
    const it = parsed.items[0], nameWords = tokens(it.name);
    const placeWords = new Set(tokens(knownPlace.name));
    if (raw.filter(w => !placeWords.has(w)).every(w => nameWords.some(n => exact(w, n)))) {
      g.tier = 'sure'; g.items = [{ ...it, sure: true }]; return g;
    }
  }
  const sure = sureRead(cw);
  if (sure) {
    const ids = sure.map(s => s.id), fromParse = new Map(parsed.items.map(it => [it.ref.id, it]));
    // The meal reader must agree on what the words are, or it is a "did you mean" ("pie" is paye to it, not pie).
    const agree = ids.every(id => fromParse.has(id)) || swapped.length;
    if (agree) {
      g.tier = 'sure';
      g.items = ids.map((id, i) => {
        const p = fromParse.get(id);
        return p && !swapped.length ? { ...p, sure: true } : item(id, i === 0 ? amount : 1, { sure: true, said: heard });
      });
      return g;
    }
  }
  // Not sure: collect choices, best first, at most three.
  const ids = [];
  const add = id => { if (id && DISH[id] && !ids.includes(id)) ids.push(id); };
  swapped.forEach(s => s.ids.forEach(add));
  // The recogniser's other guesses for the same words.
  for (const a of alts) {
    const ag = tierText(a, { noAlts: true }).groups;
    const near = ag.filter(x => x.tier === 'sure').sort((x, y) => overlap(y.words, raw) - overlap(x.words, raw))[0];
    if (near && overlap(near.words, raw) > 0) near.items.forEach(it => add(it.ref.id));
  }
  // A word no dish uses ("mabuse"): what the whole phrase sounds like comes before the meal reader's partial guess.
  const unknownWord = cw.some(w => w.startsWith('?') || !ALL_FOOD.has(w));
  if (unknownWord) soundDishes(cw).forEach(add);
  if (sure) sure.forEach(s => add(s.id));
  parsed.items.forEach(it => add(it.ref.id));
  const rescued = rescueFoodText(heard);
  if (rescued !== heard) parseMeal(rescued).items.forEach(it => add(it.ref.id));
  const plainCw = cw.filter(w => !w.startsWith('?'));
  strictDishes(plainCw).slice(0, 3).forEach(h => add(h.d.id));
  strictDishes(plainCw, true).slice(0, 3).forEach(h => add(h.d.id));
  soundDishes(cw).forEach(add);
  for (const h of search(raw.join(' '), 6) || []) if (h.ref?.t === 'dish') add(h.ref.id);
  g.choices = ids.slice(0, 3).map(id => ({ ref: { t: 'dish', id }, name: name(id) }));
  g.tier = g.choices.length ? 'unsure' : 'none';
  g.amount = amount;
  return g;
}
const overlap = (a, b) => { const kb = new Set(b.map(soundKey)); return a.filter(w => kb.has(soundKey(w))).length; };

/** Split where a new amount starts ("two parathas one kachori"), as the meal reader does. */
function splitAtNumbers(ph) {
  const t = tokens(ph), out = [];
  for (const w of t) { if (isNumber(w) && out.length && out[out.length - 1].some(x => !NOT_FOOD.has(x) && !isNumber(x))) out.push([w]); else (out[out.length - 1] ||= (out.push([]), out[out.length - 1])).push(w); }
  return out.map(p => p.join(' '));
}
// Split the sentence into phrases without the meal reader's sound swaps ("pie" stays pie here).
// Names with "and"/"with" in them ("fish and chips", "Johnny & Jugnu", "zaatar and cheese manakeesh") stay whole.
const JOINED = (() => {
  const c = s => String(s || '').toLowerCase().replace(/\(.*?\)/g, ' ').replace(/[’']/g, '').replace(/&/g, ' and ').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
  const all = [...DISHES.map(d => c(d.name)), ...CHAIN_DISHES.flatMap(d => d.keys), ...Object.values(CHAIN_INFO).flatMap(i => i.say || [])];
  return [...new Set(all.filter(n => / (?:and|with|aur) /.test(` ${n} `) && n.split(' ').length <= 6))].sort((a, b) => b.length - a.length);
})();
function protect(t) {
  let s = ` ${t.toLowerCase().replace(/&/g, ' and ').replace(/\s+/g, ' ')} `;
  for (const n of [...JOINED_HEARD, ...JOINED]) if (s.includes(` ${n} `)) s = s.split(` ${n} `).join(` ${n.replace(/ /g, '_')} `);
  return s.trim();
}
function phrases(text) {
  const t = protect(String(text || '').replace(/[.?!]+(\s|$)/g, ', '));
  // The meal reader's splitMeal also swaps sound-alikes; here the words are split as heard.
  // A new "I had…" / "maine… khaya" starts a new food too (the recogniser often writes no commas at all).
  const parts = t.split(/\s*(?:,|\+|&|\band\b|\baur\b|\bwith\b|\bplus\b|\bthen\b|\bi (?:had|ate)\b|\bmaine\b|\bkha(?:ya|yi|i|ye|ee)\b)\s*/i).map(s => s.trim()).filter(Boolean);
  return parts.flatMap(p => (/\b(from|at)\b/i.test(p) || wholeMishear(p.replace(/_/g, ' ')) ? [p] : splitAtNumbers(p))).map(p => p.replace(/_/g, ' '));
}

/**
 * Words heard → { groups, sure: [meal items], unsure: [groups], none: [groups], places }.
 * `alts`: the recogniser's other guesses (n-best), used only for "did you mean" choices, never to decide.
 */
export function tierText(text, { alts = [], noAlts = false } = {}) {
  const groups = [];
  for (const ph of notFood(text) ? [] : phrases(text)) { // one part may name only the food: the whole message is asked
    const g = tierPhrase(ph, { alts: noAlts ? [] : alts.filter(a => a && a !== text) });
    if (g) groups.push(g);
  }
  // "aur" glued a place to the next phrase: a place said on its own ("from Chai Khana") applies to the one before.
  return {
    groups,
    sure: groups.filter(g => g.tier === 'sure').flatMap(g => g.items),
    unsure: groups.filter(g => g.tier === 'unsure'),
    none: groups.filter(g => g.tier === 'none'),
    places: groups.map(g => g.place).filter(Boolean),
  };
}

/** The food words a dish is known by (name and alias). */
const dishVocab = id => new Set(dishWords(`${DISH[id]?.name || ''} ${DISH[id]?.alias || ''}`.replace(/\(.*?\)/g, ' ')));
const ALL_FOOD = new Set(DISHES.flatMap(d => [...dishVocab(d.id)]));
/**
 * The cloud's answer for one unsure or not-caught group (Claude, via js/foodcloud.js). It may make the group SURE only
 * when it names exactly one dish in the app's database, and only when no food word heard contradicts it ("palak matar"
 * is never palak paneer: "matar" is a food word palak paneer doesn't have). Otherwise its dish is offered first.
 * → { sure: item | null, choice: { ref, name } | null }
 */
export function cloudVerdict(group, cloudItems) {
  const dishes = (cloudItems || []).filter(i => i?.ref?.t === 'dish' && DISH[i.ref.id]);
  if (dishes.length !== 1) return { sure: null, choice: dishes[0] ? { ref: dishes[0].ref, name: name(dishes[0].ref.id) } : null };
  const id = dishes[0].ref.id, vocab = dishVocab(id);
  const contradicted = (group.words || []).some(w => ALL_FOOD.has(w) && ![...vocab].some(v => exact(w, v)));
  const choice = { ref: { t: 'dish', id }, name: name(id) };
  if (contradicted) return { sure: null, choice };
  return { sure: item(id, dishes[0].opts?.servings || group.amount || 1, { sure: true, cloud: true, said: group.heard }), choice };
}
