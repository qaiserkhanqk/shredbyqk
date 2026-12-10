// Spoken food in Hindi letters → the food names the app knows (QK's phone test, 2026-12-09: food voice "registers items
// in a different language"). No iPhone listens in Urdu, so the app listens in Hindi, and the iPhone writes Urdu and
// English dish names in Hindi letters ("मटन कड़ाही", "फ्राइज़", "केएफसी ज़िंगर"). js/translit.js turns the letters into
// Roman Urdu; this file then fixes the spelling of each food word:
//  1. A table of common foods as the letters come out ("matan" → mutton, "phraiz" → fries, "nan" → naan).
//  2. Otherwise, the closest word by sound from the app's own food list and the restaurant menus in js/places-*.js
//     ("kulphi" → kulfi, "saindwich" → sandwich, "brost" → broast). A word is only changed when one is close enough.
// Words the meal reader already understands (numbers, "aur", "khaya", plates and cups) are never changed.
// Pure logic, unit tested in tests/voicefood.test.mjs.
import { hindiToRoman } from './translit.js';
import { DISHES } from './nutrition.js';
import { allPlaces } from './menus.js';
import { NOT_FOOD } from './foodtext.js';
import { rawLev } from './fuzzy.js';
import { rescueFoodInfo } from './foodvoicematch.js';

// How the Hindi letters come out (js/translit.js) → the spelling the food list uses.
export const FOOD_SPELL = {
  nan: 'naan', nana: 'naan', matan: 'mutton', maton: 'mutton', khir: 'kheer', sikh: 'seekh', sikha: 'seekh', phraiz: 'fries', phrai: 'fries', phraij: 'fries',
  rol: 'roll', rols: 'rolls', poori: 'puri', pooriyan: 'puri', saji: 'sajji', sajji: 'sajji', kulphi: 'kulfi', phalooda: 'falooda', phaluda: 'falooda', maigi: 'maggi',
  phraid: 'fried', keephsi: 'kfc', kephsi: 'kfc', kaiephsi: 'kfc', maikdonalds: 'mcdonalds', maikdonald: 'mcdonalds', maik: 'mac', mak: 'mac',
  sag: 'saag', klab: 'club', saindwich: 'sandwich', sainduich: 'sandwich', pulaw: 'pulao', pulav: 'pulao', chaumin: 'chowmein', chaumein: 'chowmein', chaomin: 'chowmein',
  brost: 'broast', brosta: 'broast', karele: 'karela', noodals: 'noodles', nudals: 'noodles', plet: 'plate', pletein: 'plates', panir: 'paneer', rayta: 'raita',
  petha: 'petha', kap: 'cup', kapp: 'cup', dabal: 'double', malaee: 'malai', malai: 'malai', namkin: 'namkeen', manchooriyan: 'manchurian', manchuriyan: 'manchurian', milkshek: 'milkshake', kima: 'qeema',
  halim: 'haleem', zingar: 'zinger', jingar: 'zinger', jingr: 'zinger', piza: 'pizza', pijja: 'pizza', shavarma: 'shawarma', shawarma: 'shawarma', sharma: 'shawarma',
  biriyani: 'biryani', biryani: 'biryani', briyani: 'biryani', karahi: 'karahi', kadahi: 'karahi', handi: 'handi', tikka: 'tikka', tika: 'tikka', boti: 'boti',
  kofta: 'kofta', kophta: 'kofta', chhole: 'cholay', chhola: 'cholay', chane: 'chane', chana: 'chana', samose: 'samosa', pakore: 'pakoray', pakode: 'pakoray',
  jalebi: 'jalebi', jalebiyan: 'jalebi', kabab: 'kebab', kebab: 'kebab', gosht: 'gosht', machhli: 'machli', machhi: 'machli', anday: 'anday', ande: 'anday',
  dal: 'daal', chawal: 'chawal', chaval: 'chawal', bhuna: 'bhuna', kaphi: 'coffee', kauphi: 'coffee', kophi: 'coffee', phish: 'fish', chikan: 'chicken',
  sup: 'soup', suup: 'soup', salad: 'salad', salaad: 'salad', phrut: 'fruit', phrooti: 'frooti', stek: 'steak', bargar: 'burger', barger: 'burger',
  shek: 'shake', kek: 'cake', pestri: 'pastry', paistri: 'pastry', kukiz: 'cookies', kuki: 'cookie', donat: 'donut', aiskrim: 'ice cream', aaiskrim: 'ice cream',
};

// Sound key: consonants only, with the letters the Hindi spelling and the English spelling disagree on folded together
// (ph = f, z = s, c = k, w = v, aspirates dropped), and a leading vowel kept so "aam" ≠ "m".
export function soundKey(w) {
  let x = String(w || '').toLowerCase();
  const lead = /^[aeiou]/.test(x) ? x[0] : '';
  x = x.replace(/ph/g, 'f').replace(/sh/g, 'x').replace(/ch/g, 'C').replace(/kh/g, 'k').replace(/gh/g, 'g').replace(/([tdbjr])h/g, '$1')
    .replace(/c/g, 'k').replace(/q/g, 'k').replace(/z/g, 's').replace(/w/g, 'v').replace(/h/g, '')
    .replace(/(.)\1+/g, '$1').replace(/[aeiouy]/g, ''); // doubles folded before vowels go: "bahar" ≠ "babar"
  return lead + x;
}
// Syllables (vowel groups): a guess may change vowels but not add or drop one ("sham", evening, is not "shami").
const syllables = w => (String(w).match(/[aeiouy]+/g) || []).length;
// The spelling differences Hindi letters bring and nothing else: ph = f, ee = i, oo = u, aa = a, w = v, z = j, q/c = k.
// A guess must spell the same after this ("kulphi" = kulfi, "phalooda" = falooda), or, on longer words, be one letter
// off ("saindwich" ≈ sandwich). So "sham" (evening) never becomes "cham", nor "thak" (tired) "tak".
export const loose = w => String(w || '').toLowerCase().replace(/ph/g, 'f').replace(/ee/g, 'i').replace(/oo/g, 'u').replace(/w/g, 'v')
  .replace(/z/g, 'j').replace(/q/g, 'k').replace(/ck/g, 'k').replace(/c(?!h)/g, 'k').replace(/(.)\1+/g, '$1');

// The food vocabulary: every word of every dish name, alias and menu item, by sound key. Built once, on first use.
let VOCAB = null, BYKEY = null;
const split = s => String(s || '').toLowerCase().replace(/\(.*?\)/g, ' ').split(/[^a-z]+/).filter(w => w.length >= 3);
function vocab() {
  if (VOCAB) return VOCAB;
  const count = new Map();
  const add = (s, weight) => { for (const w of split(s)) count.set(w, (count.get(w) || 0) + weight); };
  for (const d of DISHES) { add(d.name, 5); add(d.alias, 3); }
  for (const p of allPlaces([])) for (const it of p.items || []) add(it.name, 1);
  VOCAB = count; BYKEY = new Map();
  for (const [w, n] of count) { if (NOT_FOOD.has(w)) continue; const k = soundKey(w); if (k.length < 2) continue; let a = BYKEY.get(k); if (!a) BYKEY.set(k, a = []); a.push([w, n]); }
  return VOCAB;
}

/** The food word a mis-spelt word was meant to be, or null. Only words of 4+ letters are guessed (see `loose`). */
export function closestFood(w) {
  w = String(w || '').toLowerCase();
  if (FOOD_SPELL[w]) return FOOD_SPELL[w];
  const V = vocab();
  if (V.has(w) || NOT_FOOD.has(w) || w.length < 4 || !/^[a-z]+$/.test(w)) return null;
  const cands = BYKEY.get(soundKey(w)) || [];
  let best = null;
  for (const [c, n] of cands) {
    if (syllables(c) !== syllables(w)) continue;
    const lw = loose(w), lc = loose(c), d = lw === lc ? 0 : Math.min(w.length, c.length) >= 6 && rawLev(lw, lc) === 1 ? 1 : 9;
    if (d > 1) continue;
    if (!best || d < best.d || (d === best.d && n > best.n)) best = { c, d, n };
  }
  return best ? best.c : null;
}

/** Fix the food words in Roman-letter text that came from Hindi letters (other words are left as they are). */
export function fixFoodWords(roman) {
  return String(roman || '').replace(/[A-Za-z]+/g, w => closestFood(w) || w);
}

/**
 * Speech text → text the meal reader understands. Text with Hindi letters is turned into Roman Urdu and its food words
 * respelt. Then only what the meal reader still can't read is respelt (js/foodvoicematch.js); text it already reads in
 * full is kept exactly as heard or typed.
 */
export function voiceFoodText(text) { return voiceFoodInfo(text).text; }

/** As voiceFoodText, plus `sure: false` (and the runner-up reading in `alt`) when two readings with different foods
 *  scored nearly the same: the place for a smarter fallback to take a second look. */
export function voiceFoodInfo(text) {
  let t = String(text || '');
  // Only the parts that were in Hindi letters are respelt: "2 kebab खाए" keeps "2 kebab" as heard.
  if (/[ऀ-ॿ]/.test(t)) t = t.replace(/[ऀ-ॿ]+(?:[\s।]+[ऀ-ॿ]+)*/g, run => fixFoodWords(hindiToRoman(run)));
  // Then whatever the meal reader still can't read (Urdu script, run-together words, sound-alikes): js/foodvoicematch.js.
  // Text it already reads in full comes back exactly as heard.
  return rescueFoodInfo(t);
}

/**
 * The words to listen for, for a transcription model's prompt (tools/food-vision-server.mjs, POST /voice-text): dish
 * names from the app's food list first, then the commonest menu words. Built from the app's own data on the server,
 * never from what a phone sends. Kept short: transcription prompts are read up to a few hundred words.
 */
export function foodPrompt(maxChars = 900) {
  vocab();
  const head = 'A meal log spoken in Pakistani Urdu, Hindi or English, often mixed. Write every word in English letters (Roman Urdu), never in Urdu or Hindi script. Keep numbers as digits. Food names: ';
  const names = [...new Set(DISHES.map(d => d.name.replace(/\s*\(.*?\)/g, '').trim()))];
  const menu = [...VOCAB.entries()].filter(([w]) => !NOT_FOOD.has(w) && w.length > 3).sort((a, b) => b[1] - a[1]).map(([w]) => w);
  let out = head;
  for (const n of [...names, ...menu]) { if (out.length + n.length + 2 > maxChars) break; if (!out.toLowerCase().includes(n.toLowerCase())) out += (out === head ? '' : ', ') + n; }
  return out + '.';
}
