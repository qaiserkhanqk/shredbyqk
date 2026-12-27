// Spoken food the meal reader couldn't read → the food names the app knows (QK's phone test, 2026-12-10, item 11:
// voice still misses foods that are in the database). Measured on tests/foodvoice.test.mjs: about 150 foods, each
// written the ways an iPhone recogniser writes them in en-US, en-IN, ur-PK and hi-IN.
//
// Only words the food list doesn't have are touched, so a food said right is never respelt:
//  1. Urdu script: words the meal reader's own Urdu list doesn't know are written in Roman letters by sound. Urdu
//     doesn't write short vowels, so these are matched on their consonants ("ہندی" → handi, "یخنی" → yakhni).
//  2. Words run together or split apart: "chickenhandi" → chicken handi, "gush taba" → gushtaba.
//  3. Sound-alikes, by a South Asian sound key (aspirates and long vowels folded, q = k, w = v, z = j, plurals off):
//     "rote" → roti, "boty" → boti, "nehari" → nihari, "bindis" → bhindi; and a menu's spelling of a dish word
//     ("alu") → the food list's ("aloo"), which the meal reader knows.
// Every candidate comes from the app's own food list and restaurant menus (js/everyday.js builds the table once).
// Where a word could be one of two foods, the words around it decide. The respelt text is used only when it reads at
// least as well (as many foods, no more unknown words) as the text as heard. Everyday talk is never respelt.
// Pure logic, unit tested in tests/foodvoice.test.mjs.
import { parseMeal, NOT_FOOD, URDU, SOUNDS } from './foodtext.js';
import { EVERYDAY, EVERYDAY_URDU, foodWords, chatter } from './everyday.js';
import { rawLev } from './fuzzy.js';

// ---------- sound keys ----------
/** Spelling folded to how it sounds in South Asian English and Roman Urdu: aspirates, long vowels, q/k, w/v, z/j. */
export function fold(w) {
  return String(w || '').toLowerCase()
    .replace(/^([^aeiouy]+)y$/, '$1ai') // "fry", "dry": one syllable, said "frai"
    .replace(/c(?=[eiy])/g, 's').replace(/(aw|au|ow)(?![aeiou])/g, 'o') // "rice" = rais, "chow" = chau
    .replace(/chh/g, 'ch').replace(/([kgtdbjp])h/g, '$1').replace(/ph/g, 'f')
    .replace(/ck/g, 'k').replace(/q/g, 'k').replace(/c(?!h)/g, 'k').replace(/x/g, 'ks').replace(/w/g, 'v').replace(/z/g, 'j')
    .replace(/ee|ea|ie/g, 'i').replace(/oo|ou/g, 'u').replace(/aa|ah$/g, 'a').replace(/(ay|ey|ai)$/g, 'e').replace(/ai(?=[^aeiou])/g, 'e') /* "plain" = plen */.replace(/y$/g, 'i').replace(/(?<=.)y(?=[^aeiou])/g, 'i')
    .replace(/(.)\1+/g, '$1');
}
/** Consonants of the folded word, with a leading vowel kept ("aloo" ≠ "lu"). */
export const key = w => { const f = fold(w); return (/^[aeiou]/.test(f) ? f[0] : '') + f.replace(/[aeiou]/g, ''); };
/** Consonants only, h kept (for Urdu script, where short vowels aren't written: "نہاری" and "nihari" are both n-h-r). */
const cons = w => fold(w).replace(/[aeiouy]/g, '').replace(/(.)\1+/g, '$1');
/** The word without a plural ending, each way it could have been added. */
const singulars = w => [...new Set([w, w.replace(/s$/, ''), w.replace(/es$/, ''), w.replace(/(iyan|iyaan|ian|yan)$/, 'i'), w.replace(/(on|ein|ain)$/, '')])].filter(x => x.length >= 3);
/** How a Roman spelling is written in Urdu letters: long vowels kept, short ones in the middle dropped. */
const urduShape = w => fold(w).replace(/(?<=.)[aiu](?=.)/g, '');
const syllables = w => (String(w).match(/[aeiouy]+/g) || []).length;

// ---------- the table ----------
let VOCAB = null, BYKEY = null, BYCONS = null, CANON = null;
function table() {
  if (VOCAB) return;
  VOCAB = new Map();
  for (const [w, n] of foodWords()) if (w.length >= 3 && !NOT_FOOD.has(w) && !EVERYDAY.has(w)) VOCAB.set(w, n);
  BYKEY = new Map(); BYCONS = new Map(); CANON = new Map();
  for (const [w, n] of VOCAB) {
    const k = key(w), c = cons(w), f = fold(w);
    if (k.length >= 2) (BYKEY.get(k) || BYKEY.set(k, []).get(k)).push(w);
    if (c.length >= 1) (BYCONS.get(c) || BYCONS.set(c, []).get(c)).push(w);
    if (!CANON.has(f) || VOCAB.get(CANON.get(f)) < n) CANON.set(f, w); // the commonest spelling of a sound ("aloo", not a menu's "alu")
  }
}
/** The closest candidates, best first: at most two, within half a step of the best (the words around them decide). */
const ranked = (cands, dist) => {
  const all = [];
  for (const c of new Set(cands)) { const d = dist(c); if (d != null) all.push({ c, d, n: VOCAB.get(c) }); }
  all.sort((a, b) => a.d - b.d || b.n - a.n);
  return all.filter(x => x.d <= all[0].d + 0.5).slice(0, 2).map(x => x.c);
};

// ---------- Urdu script → Roman letters by sound ----------
const UR = { 'ا': 'a', 'آ': 'aa', 'ب': 'b', 'پ': 'p', 'ت': 't', 'ٹ': 't', 'ث': 's', 'ج': 'j', 'چ': 'ch', 'ح': 'h', 'خ': 'kh', 'د': 'd', 'ڈ': 'd', 'ذ': 'z',
  'ر': 'r', 'ڑ': 'r', 'ز': 'z', 'ژ': 'zh', 'س': 's', 'ش': 'sh', 'ص': 's', 'ض': 'z', 'ط': 't', 'ظ': 'z', 'ع': 'a', 'غ': 'gh', 'ف': 'f', 'ق': 'q', 'ک': 'k', 'ك': 'k',
  'گ': 'g', 'ل': 'l', 'م': 'm', 'ن': 'n', 'ں': 'n', 'و': 'o', 'ہ': 'h', 'ھ': 'h', 'ة': 'a', 'ء': '', 'ئ': 'i', 'ی': 'i', 'ي': 'i', 'ے': 'e', 'ۓ': 'e', 'ه': 'h' };
/** One Urdu word → Roman letters by sound ("ہندی" → "hndi"). A final ہ after a letter is the vowel a ("قورمہ" → "qorma"). */
export function urduToRoman(w) {
  const ch = [...String(w || '')];
  // At the start of a word ی is a y and و a w ("یخنی" is yakhni, "ونگز" wings); a final ہ after a letter is the vowel a.
  return ch.map((c, i) => (i === 0 && c === 'ی' ? 'y' : i === 0 && c === 'و' ? 'w' : c === 'ہ' && i === ch.length - 1 && i > 0 ? 'a' : UR[c] ?? '')).join('').replace(/^ai/, 'e'); // "ایگ" is egg
}
const VOWEL_LETTER = /[اآویےۓئ]/;
const isUrdu = t => /[؀-ۿ]/.test(t);
// 27 Dec 2026: rare names from the new regional dishes. Their Urdu spelling is on the dish itself; they are never a guess for
// another Urdu word ("چھوڑنا", to drop off, is not chawran; "بھٹٹا" is bhutta, not bathua).
const NO_GUESS = new Set(['chawran', 'bathua', 'bathu']);
/** An Urdu word → the food words it may name, closest first ([] if none). و is a vowel or a w, ی a vowel or a y. */
function urduFoods(w) {
  const base = urduToRoman(w), forms = [...new Set([base, base.replace(/o(?=[aeiou])|^o/g, 'w'), base.replace(/o/g, 'w'), base.replace(/i(?=[aeiou])/g, 'y')])];
  const end = v => (/[aeiou]$/.test(fold(v)) ? fold(v).slice(-1).replace('u', 'o') : '');
  const ends = (r, x) => end(r) === end(x) || end(r) === end(fold(x).replace(/(?<=[^aeiou])e$/, '')); // "rice": the e isn't said
  const out = [];
  for (const r of forms) {
    const c = cons(r), lead = /^[aeiou]/.test(r), cands = (BYCONS.get(c) || []).filter(x => /^[aeiou]/.test(fold(x)) === lead && !NO_GUESS.has(x));
    if (c.length + lead < 2) continue; // one sound ("کو", to) says nothing; "الو" (aloo) is a vowel and an l
    const dist = x => Math.min(rawLev(fold(r), urduShape(x)), rawLev(fold(r), fold(x)));
    // Three consonants or more say enough; with fewer, a written vowel must agree too ("تھک", tired, is not tikka).
    if (c.length >= 3) out.push(...ranked(cands, x => { const d = dist(x); return d <= 2 ? d : null; }));
    else if (VOWEL_LETTER.test(w)) out.push(...ranked(cands, x => { if (!ends(r, x)) return null; const d = dist(x); return d <= 1 ? d : null; }));
  }
  return [...new Set(out)].slice(0, 2);
}

// ---------- Roman words ----------
/** The food words a heard Roman word may have been, closest first ([] if none). */
export function soundsLike(w) {
  table();
  w = String(w || '').toLowerCase();
  if (VOCAB.has(w)) return [w];
  if (EVERYDAY.has(w) || NOT_FOOD.has(w) || w.length < 3 || !/^[a-z]+$/.test(w)) return [];
  const forms = singulars(w), fw = fold(w);
  const plain = forms.slice(1).find(x => VOCAB.has(x)); if (plain) return [plain];
  return ranked(forms.flatMap(x => BYKEY.get(key(x)) || []), c => {
    const fc = fold(c);
    // A guess may respell a word, not add a vowel at its end ("sham", evening, is not "shami"). Hindi letters drop a
    // vowel in the middle ("partha" is paratha), so one syllable more is allowed when the word ends the same way.
    const endV = x => /[aeiou]$/.test(x);
    if (![fw, ...forms.slice(1).map(fold)].some(x => syllables(x) === syllables(fc) || (Math.abs(syllables(x) - syllables(fc)) === 1 && endV(x) === endV(fc)))) return null;
    const d0 = rawLev(fw, fc), ds = Math.min(9, ...forms.slice(1).map(x => rawLev(fold(x), fc))) + 0.5; // a plural taken off counts a little
    const d = Math.min(d0, ds), len = Math.min(fw.length, fc.length), room = len >= 7 ? 2 : len >= 4 ? 1 : 0;
    return d <= room + 0.5 ? d : null;
  });
}
/** The food word a heard word was meant to be, or null. */
export const foodWord = w => soundsLike(w)[0] || null;
/** Two food words run together ("chickenhandi", "pizzaslice") → the pair, or null. */
function unjoin(w) {
  if (w.length < 6) return null;
  for (let i = 3; i <= w.length - 3; i++) {
    const a = w.slice(0, i), b = w.slice(i);
    if (!VOCAB.has(a)) continue;
    const B = foodWords().has(b) ? b : foodWord(b); // "slice" is a unit word, still part of a food's name
    if (B) return `${a} ${B}`;
  }
  return null;
}
const plainWord = w => /^[a-z]+$/.test(w) && !NOT_FOOD.has(w) && !EVERYDAY.has(w);

/**
 * Every word of the text with the ways it may be meant, likeliest first: Urdu script read by sound, run-together and
 * split words fixed, sound-alikes respelt. `canon`: also offer the food list's spelling of a menu's word ("alu" → aloo).
 */
function options(text, canon) {
  table();
  const raw = String(text || '').trim().split(/\s+/).filter(Boolean), out = [];
  // Punctuation the recogniser adds ("nihari, coca,") stays where it was; the word itself is what's respelt.
  const toks = raw.map(x => x.replace(/[.,!?؟،۔।]+$/, '')), tail = raw.map((x, i) => x.slice(toks[i].length));
  const push = (o, i) => out.push(o.map(x => x + tail[i]));
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i], lw = t.toLowerCase(), nx = tail[i] ? undefined : toks[i + 1];
    if (isUrdu(t)) {
      if (URDU[t] || EVERYDAY_URDU.has(t)) { push([URDU[t] || t], i); continue; }
      // One word the recogniser wrote as two ("چو مین").
      const joined = nx && isUrdu(nx) && !URDU[nx] && !EVERYDAY_URDU.has(nx) ? urduFoods(t + nx).filter(x => x.length >= 6) : [];
      if (joined.length) { push(joined, i + 1); i++; continue; }
      const f = urduFoods(t); push(f.length ? f : [t], i); continue;
    }
    if (!plainWord(lw)) { push([t], i); continue; }
    if (VOCAB.has(lw)) { const c = CANON.get(fold(lw)); push(canon && c && c !== lw ? [c, t] : [t], i); continue; }
    // A word the recogniser split in two ("gush taba", "bakar khani", "biry ani").
    const n = nx?.toLowerCase();
    if (n && plainWord(n) && !VOCAB.has(n)) {
      const j = lw + n, f = j.length >= 6 ? foodWord(j) : null;
      if (f) { push([f], i + 1); i++; continue; }
    }
    const s = soundsLike(lw), u = unjoin(lw);
    push(s.length ? s : u ? [u] : [t], i);
  }
  return out;
}
/** The likeliest respelling of the whole text. */
export const respell = (text, canon = true) => options(text, canon).map(o => o[0]).join(' ');

// How well a text reads: nothing read is worst; then fewer words left unread; then fewer, more specific foods
// ("anda curry" is one dish, not an egg fry and a kari chawal).
const score = r => (r.items.length ? 0 : -100) - 10 * r.unknown.join(' ').split(/\s+/).filter(Boolean).length - r.items.length;
/** Words nothing in the app knows: the meal reader may have skipped them silently ("chicken ہندی" read as chicken karahi). */
const unread = t => String(t).toLowerCase().split(/\s+/).map(w => w.replace(/[.,!?؟،۔।]+$/, '')).filter(w => w && !/^\d/.test(w)
  && !(isUrdu(w) ? URDU[w] || EVERYDAY_URDU.has(w) : foodWords().has(w) || NOT_FOOD.has(w) || EVERYDAY.has(w) || SOUNDS[w])).length;
const SEEN = new Map(); // the last few answers: the food screen asks again on every key press
/**
 * Voice text → the text the meal reader reads best. Everyday talk is left as heard. Otherwise each respelling is read
 * (where a word could be one of two foods, the words around it decide: "سجی ہلوا" is suji halwa, not sajji) and the
 * best is used when it reads at least as well as the text as heard; first-choice spellings win a tie.
 */
export function rescueFoodText(text) { return rescueFoodInfo(text).text; }
// The same reading plus how sure the matcher is. `sure` is false when a second reading with different foods scored
// within NEAR of the chosen one: a caller with a smarter fallback (e.g. asking Claude) should check those.
export function rescueFoodInfo(text) {
  const t = String(text || '');
  if (!t.trim()) return { text: t, sure: true, alt: null };
  if (SEEN.has(t)) return SEEN.get(t);
  const out = rescue(t);
  if (SEEN.size > 200) SEEN.clear();
  SEEN.set(t, out);
  return out;
}
const NEAR = 0.6;
const foodsOf = r => r.items.map(i => i.ref?.id).sort().join(',');
function rescue(t) {
  const keep = { text: t, sure: true, alt: null };
  if (chatter(t)) return keep;
  const plain = options(t, false), first = plain.map(o => o[0]).join(' ');
  const canonOpts = options(t, true), firstCanon = canonOpts.map(o => o[0]).join(' ');
  const same = t.trim().split(/\s+/).join(' ');
  if (first === same && firstCanon === same) return keep; // nothing to respell: no reading at all
  // Text that already reads in full is only respelt where a word is not in the food list at all (Urdu script, a
  // sound-alike): never just to swap one food-list spelling for another ("boston kreme" stays Dunkin's).
  const asHeard = parseMeal(t), full = asHeard.items.length && !asHeard.unknown.length;
  // At most a few readings (the meal reader is slow on words it doesn't know, and the food screen asks on every key
  // press): the first-choice spelling, the food list's spelling of menu words, then each two-way word's other choice.
  const tries = [[first, 0]];
  if (!full && firstCanon !== first) tries.push([firstCanon, 0.05]);
  plain.forEach((o, i) => { if (o.length > 1 && tries.length < 5) tries.push([plain.map((x, j) => x[j === i ? 1 : 0]).join(' '), 0.1]); });
  let best = null;
  const seen = [];
  for (const [s, cost] of tries) {
    if (s === same) continue;
    const r = parseMeal(s), raw = score(r) - 0.5 * unread(s);
    if (r.items.length) seen.push({ s, sc: raw - cost, foods: foodsOf(r) });
    if (r.items.length && (!best || raw - cost > best.sc)) best = { s, sc: raw - cost, raw };
    if (best && cost === 0 && !r.unknown.length && r.items.length <= asHeard.items.length + 1 && !plain.some(o => o.length > 1)) break; // read in full, no two-way word
  }
  // A tie keeps the words as heard, unless the respelling leaves fewer words that nothing knows.
  const heard = score(asHeard) - 0.5 * unread(t);
  if (asHeard.items.length) seen.push({ s: t, sc: heard, foods: foodsOf(asHeard) });
  const pick = best && (best.raw > heard || (best.raw === heard && unread(best.s) < unread(t))) ? best.s : t;
  const chosen = seen.find(x => x.s === pick);
  if (!chosen) return { text: pick, sure: !asHeard.items.length || !unread(pick), alt: null };
  // Near-tie: another reading with different foods scored almost as well.
  const rival = seen.filter(x => x.s !== pick && x.foods !== chosen.foods && chosen.sc - x.sc <= NEAR).sort((a, b) => b.sc - a.sc)[0];
  // Partly read: foods came back but a word nothing knows is left over ("chicken paitiz" → chicken). Also unsure.
  return { text: pick, sure: !rival && !unread(pick), alt: rival ? rival.s : null };
}
