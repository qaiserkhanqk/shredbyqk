// Spoken-food test set (QK's phone test, 2026-12-10, item 11: voice still misses foods that are in the database).
// About 150 foods from the app's own data (desi dishes first, then restaurant menu items), each said several ways, the
// way an iPhone recogniser writes them:
//  - en-IN: the name as the app spells it, with a quantity ("do roti", "ek plate biryani", "half", "2").
//  - en-US: English mis-hearings of desi words (aspirates dropped, vowels respelt, endings changed, plurals, words run
//    together or split: "nehari", "karai", "parata", "biriyanis", "golgappay").
//  - ur-PK: Urdu script, as a recogniser listening in Urdu spells it (short vowels not written).
//  - hi-IN: Devanagari, as the app's Hindi recogniser writes Urdu and English food words.
// Plus everyday sentences with no food in them, which must never be read as a meal.
// Deterministic: the same set every run. Used by tests/foodvoice.test.mjs.
import { DISHES } from '../js/nutrition.js';
import { PLACES } from '../js/menus.js';

// ---------- which foods ----------
const SKIP = new Set(['oil_tsp', 'ghee_tsp', 'butter_tsp', 'sub_6', 'cola', 'chai_no_sugar', 'bread_slice', 'milk_glass', 'chapati_thin', 'cheesy_pizza_slice', 'chicken_tikka_chest']);
const clean = name => name.toLowerCase().replace(/\(.*?\)/g, ' ').split(' / ')[0].replace(/[^a-z ]+/g, ' ').replace(/\s+/g, ' ').trim();
/** The foods: [{ name, want }] — name as the app spells it, want the dish id it must come back as. */
export function foods() {
  const out = [];
  // Desi dishes are listed first in the food list; take the first 120 (skipping fats and duplicates of a base dish).
  for (const d of DISHES) {
    if (out.length >= 120) break;
    if (SKIP.has(d.id)) continue;
    const name = clean(d.name);
    if (name.split(' ').length > 4 || name.length < 3 || out.some(f => f.name === name)) continue; // "samosa (keema)" is not a second "samosa"
    out.push({ name, want: d.id, kind: 'dish' });
  }
  // Restaurant menu items, said with the place: "kfc zinger burger", "mcdonalds big mac".
  const menu = [];
  for (const p of PLACES) {
    if (p.type !== 'Chain') continue;
    for (const it of (p.items || []).slice(0, 2)) {
      const place = clean(p.name).replace(/ /g, p.name.length <= 4 ? '' : ' '), item = clean(it.name);
      if (!item || item.split(' ').length > 3) continue;
      menu.push({ name: `${place} ${item}`, want: it.dish, kind: 'menu' });
    }
  }
  out.push(...menu.slice(0, 30));
  return out;
}

// ---------- a small fixed random ----------
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32); }
const hash = s => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

// ---------- quantities ----------
const QTY = ['do', 'ek', 'ek plate', 'half', '2', 'teen', 'aadhi plate', 'one', 'two', 'ek cup'], COUNTS = ['do', 'ek', '2', 'one', 'two', 'teen'];

// ---------- en-US mis-hearings ----------
// Each rule rewrites one food word the way an English recogniser hears it. Two are applied per variant.
const RULES = [
  w => w.replace(/kh/g, 'k').replace(/gh/g, 'g').replace(/bh/g, 'b').replace(/dh/g, 'd'), // aspirates dropped
  w => w.replace(/th/g, 't'),
  w => w.replace(/aa/g, 'a').replace(/ee/g, 'i').replace(/oo/g, 'u'), // long vowels written short
  w => w.replace(/^([^aeiou]*)a/, '$1aa'), // first a written long
  w => w.replace(/i(?=[^aeiou]|$)/, 'ee'),
  w => w.replace(/q/g, 'k'),
  w => w.replace(/a$/, 'ah'), // final -a heard as -ah
  w => w.replace(/(i|ee)$/, 'y'),
  w => w.replace(/(ay|e)$/, 'ey'),
  w => w.replace(/w/g, 'v'),
  w => (/s$/.test(w) ? w : w + 's'), // a plural
  w => w.replace(/([bcdfgjklmnprstvz])(?=[aeiou])/, '$1$1'), // a doubled consonant
  w => w.replace(/([bcdfgjklmnprstvz])\1/g, '$1'), // a doubled one written single
  w => w.replace(/i/, 'e'), // nihari → nehari
];
const QWORDS = new Set(['chicken', 'mutton', 'beef', 'fish', 'egg', 'cheese', 'burger', 'pizza', 'kfc', 'mcdonalds', 'king', 'chain']);
function misheard(name, r) {
  const ws = name.split(' ');
  // Change the desi words, not the plain English ones ("chicken" is always heard right).
  const can = ws.map((w, i) => (w.length >= 4 && !QWORDS.has(w) ? i : -1)).filter(i => i >= 0);
  if (!can.length) return null;
  const i = can[Math.floor(r() * can.length)];
  let w = ws[i];
  for (let k = 0; k < 2; k++) { const f = RULES[Math.floor(r() * RULES.length)]; const x = f(w); if (x.length >= 3) w = x; }
  if (w === ws[i]) w = RULES[10](w);
  ws[i] = w;
  return ws.join(' ');
}
// Two words run together or one split (recognisers do both).
function joinSplit(name) {
  const ws = name.split(' ');
  if (ws.length === 2 && ws.join('').length <= 12) return ws.join('');
  const long = ws.findIndex(w => w.length >= 7);
  if (long >= 0) { const w = ws[long], c = Math.ceil(w.length / 2); ws[long] = `${w.slice(0, c)} ${w.slice(c)}`; return ws.join(' '); }
  return null;
}

// ---------- ur-PK: Urdu script ----------
// How a recogniser listening in Urdu spells a word: consonants written, short vowels not, long vowels as alif/wao/ye.
const UR_C = [['chh', 'چھ'], ['kh', 'خ'], ['gh', 'غ'], ['sh', 'ش'], ['ch', 'چ'], ['bh', 'بھ'], ['ph', 'پھ'], ['th', 'تھ'], ['dh', 'دھ'], ['jh', 'جھ'],
  ['b', 'ب'], ['p', 'پ'], ['t', 'ٹ'], ['j', 'ج'], ['d', 'د'], ['r', 'ر'], ['z', 'ز'], ['s', 'س'], ['f', 'ف'], ['q', 'ق'], ['k', 'ک'], ['c', 'ک'], ['g', 'گ'],
  ['l', 'ل'], ['m', 'م'], ['n', 'ن'], ['w', 'و'], ['v', 'و'], ['h', 'ہ'], ['y', 'ی'], ['x', 'کس']];
const UR_KNOWN = { do: 'دو', ek: 'ایک', teen: 'تین', plate: 'پلیٹ', aadhi: 'آدھی', half: 'آدھی', cup: 'کپ', chicken: 'چکن', mutton: 'مٹن', aur: 'اور', one: 'ایک', two: 'دو' };
// English food words are written by sound, long vowels marked, in Urdu and Hindi letters ("ice cream" → آئس کریم / आइसक्रीम), not letter by letter.
const SAID = { ice: 'ais', cream: 'kreem', plain: 'plen', rice: 'rais', fried: 'fraid', cheese: 'cheez', juice: 'joos', shake: 'shek', cake: 'kek', curry: 'kari',
  garlic: 'garlik', mix: 'miks', egg: 'eg', fish: 'fish', chops: 'chops', burger: 'bargar', club: 'klab', sandwich: 'sainduich', beef: 'beef', lamb: 'laim',
  pizza: 'piza', slice: 'slais', creamy: 'krimi', pasta: 'pasta', meal: 'meel', grilled: 'grild', chow: 'chau', mein: 'meen', bun: 'ban', roll: 'rol', fruit: 'froot',
  wings: 'vings', nuggets: 'nagets', loaded: 'loded', fries: 'fraiz', patties: 'paitiz', tea: 'tee', soup: 'soop', corn: 'korn', sweet: 'sweet', salted: 'saltid', mighty: 'maiti', zinger: 'zingar', fry: 'frai', spinach: 'spinach' };
const said = t => t.split(' ').map(w => SAID[w] || w).join(' ');
export function toUrdu(text) {
  return said(text).split(' ').map(w => {
    if (UR_KNOWN[w]) return UR_KNOWN[w];
    if (/^\d+$/.test(w)) return w;
    let out = '', i = 0;
    while (i < w.length) {
      const rest = w.slice(i), first = i === 0, last = i === w.length - 1;
      let m;
      if ((m = rest.match(/^(aa|ee|oo|ai|au|ay|a|e|i|o|u)/))) {
        const v = m[1], end = i + v.length === w.length;
        if (first) out += v === 'aa' ? 'آ' : v[0] === 'a' ? 'ا' : v[0] === 'e' ? 'ای' : v[0] === 'i' ? 'ا' : 'او';
        else if (v === 'aa') out += 'ا';
        else if (v === 'ee' || v === 'ai') out += 'ی';
        else if (v === 'oo' || v === 'o' || v === 'au') out += 'و';
        else if (end && (v === 'a')) out += /[rmn]$/.test(w.slice(0, i)) ? 'ہ' : 'ا';
        else if (end && (v === 'i')) out += 'ی';
        else if (end && (v === 'e' || v === 'ay')) out += 'ے';
        else if (v === 'ay' || v === 'e') out += 'ے';
        // short a, i, u in the middle: not written
        i += v.length; continue;
      }
      const c = UR_C.find(([r]) => rest.startsWith(r));
      if (c) { out += c[1]; i += c[0].length; continue; }
      i++;
    }
    return out;
  }).join(' ');
}

// ---------- hi-IN: Devanagari ----------
const HI_C = [['chh', 'छ'], ['kh', 'ख'], ['gh', 'घ'], ['ch', 'च'], ['jh', 'झ'], ['th', 'थ'], ['dh', 'ध'], ['ph', 'फ'], ['bh', 'भ'], ['sh', 'श'],
  ['k', 'क'], ['g', 'ग'], ['c', 'क'], ['j', 'ज'], ['t', 'ट'], ['d', 'ड'], ['n', 'न'], ['p', 'प'], ['b', 'ब'], ['m', 'म'], ['y', 'य'], ['r', 'र'], ['l', 'ल'],
  ['w', 'व'], ['v', 'व'], ['s', 'स'], ['h', 'ह'], ['q', 'क़'], ['z', 'ज़'], ['f', 'फ़'], ['x', 'क्स']];
const HI_V = { aa: ['आ', 'ा'], ai: ['ऐ', 'ै'], au: ['औ', 'ौ'], ee: ['ई', 'ी'], oo: ['ऊ', 'ू'], a: ['अ', ''], i: ['इ', 'ि'], u: ['उ', 'ु'], e: ['ए', 'े'], o: ['ओ', 'ो'] };
const HI_KNOWN = { do: 'दो', ek: 'एक', teen: 'तीन', plate: 'प्लेट', aadhi: 'आधी', half: 'हाफ़', cup: 'कप', chicken: 'चिकन', one: 'वन', two: 'टू' };
export function toHindi(text) {
  return said(text).split(' ').map(w => {
    if (HI_KNOWN[w]) return HI_KNOWN[w];
    if (/^\d+$/.test(w)) return w;
    let out = '', i = 0, prevC = false;
    while (i < w.length) {
      const rest = w.slice(i);
      const v = ['aa', 'ai', 'au', 'ee', 'oo', 'a', 'i', 'u', 'e', 'o'].find(x => rest.startsWith(x));
      if (v) {
        const end = i + v.length === w.length;
        out += prevC ? (end && v === 'a' ? 'ा' : HI_V[v][1]) : HI_V[v][0];
        prevC = false; i += v.length; continue;
      }
      const c = HI_C.find(([r]) => rest.startsWith(r));
      if (c) { if (prevC) out += '्'; out += c[1]; prevC = true; i += c[0].length; continue; }
      i++;
    }
    return out;
  }).join(' ');
}

/** The whole set: [{ said, want, lang, kind, name }]. */
export function buildSet() {
  const out = [];
  for (const f of foods()) {
    const r = rng(hash(f.name)), Q = f.kind === 'menu' ? COUNTS : QTY, q = () => Q[Math.floor(r() * Q.length)]; // "ek plate whopper" is not said
    out.push({ said: `${q()} ${f.name}`, want: f.want, lang: 'en-IN', kind: f.kind, name: f.name });
    const m1 = misheard(f.name, r); if (m1) out.push({ said: m1, want: f.want, lang: 'en-US', kind: f.kind, name: f.name });
    const m2 = misheard(f.name, r); if (m2 && m2 !== m1) out.push({ said: `${q()} ${m2}`, want: f.want, lang: 'en-US', kind: f.kind, name: f.name });
    const js = joinSplit(f.name); if (js && f.kind === 'dish') out.push({ said: js, want: f.want, lang: 'en-US', kind: f.kind, name: f.name });
    if (f.kind === 'dish') {
      out.push({ said: toUrdu(`${q()} ${f.name}`), want: f.want, lang: 'ur-PK', kind: f.kind, name: f.name });
      out.push({ said: toHindi(`${q()} ${f.name}`), want: f.want, lang: 'hi-IN', kind: f.kind, name: f.name });
    }
  }
  return out;
}

/** Sentences with no food in them, in each language: none may come back as a meal. */
export const NOT_FOOD = [
  'I went to the gym today', 'call my mother after work', 'the weather is really hot', 'meeting at three tomorrow', 'remind me to drink water',
  'how many steps did I walk', 'start my workout', 'I slept badly last night', 'my knee hurts a little', 'set a timer for ten minutes',
  'kal main office gaya tha', 'bhai kya haal hai', 'mera sar dard ho raha hai', 'aaj bohat thakan hai', 'main ghar ja raha hoon', 'shaam ko walk karunga',
  'neend nahi aayi', 'kya time ho gaya', 'mujhe gym jana hai', 'aaj barish ho rahi hai', 'mera wazan kitna hai', 'doston ke saath bahar gaye the',
  'میں تھک گیا ہوں', 'مجھے نیند آ رہی ہے', 'آج موسم اچھا ہے', 'میں جم جا رہا ہوں', 'کل دفتر جانا ہے', 'میری ٹانگ میں درد ہے',
  'आज मौसम अच्छा है', 'मैं थक गया हूँ', 'मुझे जिम जाना है', 'कल ऑफिस जाना है', 'शाम को दोस्तों के साथ बाहर गए थे', 'मेरा सिर दर्द हो रहा है',
  'what is my protein target', 'log my weight', 'open the camera', 'show my progress', 'good morning coach', 'thank you',
  // Written after the everyday-word lists, to check they weren't fitted to the sentences above.
  'my back is stiff this morning', 'can you play some music', 'I need to buy new shoes', 'the traffic was terrible', 'book a doctor appointment',
  'ammi ko phone karna hai', 'kal subah jaldi uthna hai', 'yeh exercise mushkil hai', 'mera phone kahan hai', 'بچوں کو اسکول چھوڑنا ہے',
  'میرا سر گھوم رہا ہے', 'आज बहुत गर्मी है', 'मुझे पानी चाहिए', 'how far did I run', 'turn off the lights',
];
