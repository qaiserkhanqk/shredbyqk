// The dish list as words for the phone's speech recogniser to expect (layer 3 of English voice logging).
//  - iOS 17+: a custom language model (native/ios/SpeechPlugin.swift prepareVocab): dish names and aliases, everyday
//    sentences built from them ("I had two plates of nihari"), and X-SAMPA pronunciations for the hardest desi words.
//    Built from DISHES here, so it follows the food list; the phone rebuilds it only when the list's hash changes.
//  - Every iOS: the hardest words also go in as plain hints (contextualStrings), which older phones understand.
//  - Android 13+ (later): the same list feeds speech biasing; see docs/voice-android-biasing.md.
// Pure except prepareVocab(), which is a no-op off the iPhone app or on iOS below 17.
import { DISHES, CHAIN_DISHES, CHAIN_INFO } from './nutrition.js';

const clean = s => String(s || '').replace(/\(.*?\)/g, ' ').replace(/[^\p{L}\p{N}' -]+/gu, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
const latin = s => /^[a-z0-9' -]+$/.test(s);

// The hardest desi words for an English recogniser (heard as "nearly", "hallium", "pillow", "Sergey"…). Each gets a
// pronunciation; words not in the food list are dropped when the vocabulary is built.
export const HARD_WORDS = ['nihari', 'nehari', 'haleem', 'sajji', 'pulao', 'biryani', 'paratha', 'parathay', 'kachori', 'phulka',
  'karahi', 'qorma', 'korma', 'qeema', 'keema', 'cholay', 'chana', 'channay', 'daal', 'mash', 'masoor', 'moong', 'roti', 'naan', 'chapati',
  'khameeri', 'taftan', 'sheermal', 'kulcha', 'puri', 'halwa', 'kheer', 'jalebi', 'gulab', 'jamun', 'ras', 'malai', 'kulfi', 'falooda',
  'lassi', 'raita', 'chaat', 'dahi', 'bhalla', 'pakora', 'pakoray', 'samosa', 'gol', 'gappay', 'tikka', 'boti', 'seekh', 'kebab', 'kabab',
  'chapli', 'shami', 'reshmi', 'gola', 'bihari', 'handi', 'jalfrezi', 'achari', 'nalli', 'paye', 'siri', 'kaleji', 'gurda', 'kapura',
  'bhindi', 'karela', 'saag', 'sarson', 'makki', 'aloo', 'gobi', 'matar', 'palak', 'paneer', 'baingan', 'bharta', 'tinda', 'lauki',
  'kadhi', 'khichdi', 'yakhni', 'machli', 'anda', 'chai', 'karak', 'doodh', 'patti', 'sheer', 'khurma', 'zarda', 'shahi', 'tukray',
  'harees', 'machboos', 'mandi', 'kabsa', 'luqaimat', 'kunafa', 'manakish', 'shawarma', 'tawook', 'khubz', 'hummus', 'mutabbal'];

// Roman Urdu spelling → X-SAMPA (US English phone set). Rough on purpose: it is a hint, and the phone drops any
// pronunciation with a phone it doesn't know (SFCustomLanguageModelData.supportedPhonemes).
const CONS = [['chh', 'tS'], ['kh', 'k'], ['gh', 'g'], ['sh', 'S'], ['ch', 'tS'], ['th', 't'], ['dh', 'd'], ['bh', 'b'], ['ph', 'p'], ['jh', 'dZ'],
  ['ng', 'N'], ['b', 'b'], ['c', 'k'], ['d', 'd'], ['f', 'f'], ['g', 'g'], ['h', 'h'], ['j', 'dZ'], ['k', 'k'], ['l', 'l'], ['m', 'm'], ['n', 'n'],
  ['p', 'p'], ['q', 'k'], ['r', 'r\\'], ['s', 's'], ['t', 't'], ['v', 'v'], ['w', 'w'], ['x', 'k s'], ['y', 'j'], ['z', 'z']];
const VOW = [['aa', 'A'], ['ao', 'aU'], ['ee', 'i'], ['oo', 'u'], ['ai', 'E'], ['au', 'O'], ['ay', 'eI'], ['ey', 'eI'], ['ei', 'eI'], ['ou', 'u'], ['ia', 'i @']];
/** One word → an X-SAMPA pronunciation ("nihari" → "n I h A r\\ i"). */
export function xsampa(word) {
  const w = String(word || '').toLowerCase().replace(/[^a-z]/g, ''), out = [];
  for (let i = 0; i < w.length;) {
    const rest = w.slice(i), last = i === w.length - 1;
    const v = VOW.find(([g]) => rest.startsWith(g));
    if (v) { out.push(v[1]); i += v[0].length; continue; }
    if ('aeiou'.includes(w[i])) {
      // Final a/i/u/e/o are long in Roman Urdu ("biryani", "aloo", "paye"); a short a inside a word is the "u" of "but".
      out.push(last ? { a: 'A', e: 'eI', i: 'i', o: 'oU', u: 'u' }[w[i]] : { a: 'V', e: 'eI', i: 'I', o: 'oU', u: 'U' }[w[i]]);
      i++; continue;
    }
    const c = CONS.find(([g]) => rest.startsWith(g));
    if (c) { if (out[out.length - 1] !== c[1]) out.push(c[1]); i += c[0].length; continue; }
    i++;
  }
  return out.join(' ');
}

const NUMS = ['one', 'two', 'three', 'half a'];
// Everyday ways a meal is said. <d> is a dish; counts are rough weights for the model.
const TEMPLATES = [['i had <d>', 3], ['i ate <d>', 3], ['i had two <d>', 1], ['i had a plate of <d>', 1], ['two plates of <d>', 1],
  ['a bowl of <d>', 1], ['<d> for lunch', 1], ['<d> for dinner', 1], ['<d> and roti', 1], ['<n> <d>', 1]];

// Restaurant chains (js/food-chains.js): "kfc zinger", "zinger from kfc", the item alone, the chain alone.
const CHAIN_TEMPLATES = [['<c> <i>', 4], ['<i> from <c>', 2], ['i had a <c> <i>', 1], ['two <i>', 1]];
// Brand words a recogniser mangles most; they get pronunciations (terms) after the desi words.
// 27 Dec 2026: "khameeri" (khameeri roti is now a dish) joined the list, so "broasted" left it: "broast" already gives its sound.
export const CHAIN_HARD = ['zinger', 'zingeratha', 'krunch', 'mcarabia', 'broast', 'albaik', 'nandos', 'shawarma', 'tawook', 'manakish', 'markouk', 'saj', 'mandi', 'laffah', 'zaatar', 'kababjees', 'cheezious', 'optp', 'bundu', 'popeyes', 'hardees', 'jollibee', 'chickenjoy', 'twister', 'tower', 'peri', 'piri'];
// Cut, documented: Apple gives no hard cap on custom-model phrases, but the model builds on the phone, and past a few
// tens of thousands of phrases it takes long and adds little. Phrases are ranked by count (dish names and chain items
// first, then alias words, then sentence templates) and the lowest-ranked are cut at MAX_PHRASES. contextualStrings
// (plain hints, every iOS) stay at Apple's 100: the hard desi words first, then the brand words, in list order.
export const MAX_PHRASES = 20000, MAX_HINTS = 100;

let cached = null;
/**
 * { hash, locale, phrases: [{ text, count }], terms: [{ text, phonemes }], hints: [...] } built from the dish list.
 * `dishes` can be passed in tests.
 */
export function buildVocab(dishes = DISHES, locale = 'en-IN', chains = dishes === DISHES ? CHAIN_DISHES : []) {
  if (dishes === DISHES && cached) return cached;
  const names = new Map(), words = new Map();
  for (const d of dishes) {
    const n = clean(d.name);
    if (n && latin(n)) names.set(n, (names.get(n) || 0) + 10);
    for (const w of clean(d.alias).split(' ')) if (w.length >= 3 && latin(w)) words.set(w, (words.get(w) || 0) + 1);
  }
  const phrases = new Map();
  const add = (t, c) => { if (t) phrases.set(t, (phrases.get(t) || 0) + c); };
  for (const [n, c] of names) add(n, c);
  for (const [w, c] of words) add(w, 2 + c);
  for (const n of names.keys()) for (const [t, c] of TEMPLATES) add(t.replace('<d>', n).replace('<n>', NUMS[n.length % NUMS.length]), c);
  // Chains: each chain's spoken names with each of its items' keys, plus the item alone.
  const chainWords = new Set();
  for (const d of chains) {
    const own = clean(d.chainLabel || d.chain).replace(/'/g, ''); // the chain's own name first ("mcdonalds", not "macdonalds")
    const says = (CHAIN_INFO[d.chain]?.say || []).filter(latin).sort((a, b) => (b === own) - (a === own)).slice(0, 2);
    says.forEach(c => { add(c, 6); c.split(' ').forEach(w => chainWords.add(w)); });
    for (const k of (d.keys || []).filter(k => latin(k)).slice(0, 3)) {
      add(k, 8); k.split(' ').forEach(w => chainWords.add(w));
      for (const c of says.slice(0, 1)) for (const [t, n] of CHAIN_TEMPLATES) add(t.replace('<c>', c).replace('<i>', k), n);
    }
  }
  const vocabWords = new Set([...names.keys()].flatMap(n => n.split(' ')).concat([...words.keys()], [...chainWords]));
  const hard = [...HARD_WORDS, ...CHAIN_HARD.filter(w => !HARD_WORDS.includes(w))].filter(w => vocabWords.has(w));
  // Two spellings of the English r ("r\\" in X-SAMPA, "r" in some phone sets): the phone keeps the one it knows.
  const terms = hard.map(w => { const p = xsampa(w); return { text: w, phonemes: [...new Set([p, p.replace(/r\\/g, 'r')])] }; });
  const list = [...phrases].map(([text, count]) => ({ text, count })).sort((a, b) => b.count - a.count).slice(0, MAX_PHRASES);
  const hash = hashOf(JSON.stringify([locale, list.length, [...names.keys()], hard, chains.length]));
  const out = { hash, locale, phrases: list, terms, hints: hard.slice(0, MAX_HINTS), cut: Math.max(0, phrases.size - MAX_PHRASES) };
  if (dishes === DISHES) cached = out;
  return out;
}
/** A short stable hash (FNV-1a), so the phone rebuilds only when the dish list changes. */
export function hashOf(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, '0');
}
/** The words to pass as plain hints to the recogniser (all iOS versions). */
export const hardHints = () => buildVocab().hints;

let asked = null;
/** iPhone app, iOS 17+: build the custom model once (the phone keeps it until the list changes). Never throws. */
export function prepareVocab(P = globalThis.Capacitor?.isNativePlatform?.() && globalThis.Capacitor?.Plugins?.Speech) {
  if (!P?.prepareVocab) return Promise.resolve({ ready: false });
  return asked ||= Promise.resolve().then(() => {
    const v = buildVocab();
    return P.prepareVocab({ data: JSON.stringify({ hash: v.hash, locale: v.locale, phrases: v.phrases, terms: v.terms }) });
  }).then(r => { console.log(`[voice] custom vocabulary: ${r?.ready ? 'ready' : `not used (${r?.reason || 'unknown'})`}`); return r || { ready: false }; })
    .catch(e => { asked = null; console.warn('[voice] custom vocabulary failed', e?.message || e); return { ready: false }; });
}
