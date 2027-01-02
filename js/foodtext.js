// Say or type a meal, in English, Roman Urdu or Urdu: "do roti aur chicken karahi",
// "maine do paratha aur ek cup chai pi", "aadhi plate biryani", "sawa roti", "دو روٹی اور دال",
// "2 big mac from mcdonalds", "halwa puri". Turns it into dishes and portions, using the same dish
// models as everything else. Accuracy is measured on tests/fixtures/meal-phrases.json.
//
// How it copes with the way people really talk (and with speech-to-text spelling):
//  - Urdu script is mapped to Roman Urdu word by word; Urdu digits and ½ / 1/2 become numbers.
//  - Every word is compared by its "sound skeleton": consonants only, aspirates folded (th→t, kh→k),
//    q→k, common plural endings dropped. So parata = paratha = prathay, nahari = nihari,
//    karhai = karahi, samose = samosa, chapatiyan = chapati, khajoorain = khajoor.
//  - A phrase must match every word of a dish ("chicken tikka" ≠ "chicken boti"); if nothing does,
//    it's split in two ("halwa puri", "daal chawal", "keema naan"), then the least useful word is dropped.
//  - Numbers: ek, do, teen…, aadha, dedh, dhai, sawa (+¼), paune (−¼), "two and a half", "a couple".
//  - Containers convert by weight: a plate of karahi ≈ 1½ katori, a pao of dahi ≈ 250 g.
import { DISH, DISHES, dietWords } from './nutrition.js';
import { withSugar } from './foodsugar.js';
import { searchPlaces, PLACES } from './menus.js';

export const URDU = { // also read by js/foodvoicematch.js
  'ایک': 'ek', 'دو': 'do', 'تین': 'teen', 'چار': 'char', 'پانچ': 'panch', 'چھ': 'chhe', 'سات': 'saat', 'آٹھ': 'aath', 'آدھا': 'aadha', 'آدھی': 'aadhi', 'ڈیڑھ': 'dedh', 'ڈھائی': 'dhai', 'سوا': 'sawa', 'پونے': 'paune',
  'اور': 'aur', 'کے': 'ke', 'کا': 'ka', 'کی': 'ki', 'ساتھ': 'saath', 'میں': 'mein', 'نے': 'ne', 'کھایا': 'khaya', 'پی': 'pi',
  'روٹی': 'roti', 'روٹیاں': 'roti', 'چپاتی': 'chapati', 'پھلکا': 'phulka', 'نان': 'naan', 'روغنی': 'roghni', 'پراٹھا': 'paratha', 'پراٹھے': 'paratha', 'پوری': 'puri', 'پوریاں': 'puri',
  'چاول': 'chawal', 'بریانی': 'biryani', 'پلاؤ': 'pulao', 'دال': 'daal', 'چنے': 'chane', 'کڑاہی': 'karahi', 'قورمہ': 'qorma', 'سالن': 'salan', 'نہاری': 'nihari', 'حلیم': 'haleem',
  'قیمہ': 'qeema', 'کباب': 'kebab', 'تکہ': 'tikka', 'بوٹی': 'boti', 'مرغی': 'chicken', 'چکن': 'chicken', 'مٹن': 'mutton', 'گوشت': 'gosht', 'بیف': 'beef', 'مچھلی': 'machli',
  'سبزی': 'sabzi', 'آلو': 'aloo', 'پالک': 'palak', 'پنیر': 'paneer', 'بھنڈی': 'bhindi', 'ساگ': 'saag', 'مکئی': 'makki', 'انڈا': 'anda', 'انڈے': 'anday', 'آملیٹ': 'omelette',
  'چائے': 'chai', 'لسی': 'lassi', 'دہی': 'dahi', 'رائتہ': 'raita', 'دودھ': 'doodh', 'سموسہ': 'samosa', 'سموسے': 'samosa', 'پکوڑے': 'pakoray', 'کھیر': 'kheer', 'حلوہ': 'halwa', 'جلیبی': 'jalebi',
  'کیلا': 'kela', 'کیلے': 'kelay', 'سیب': 'seb', 'آم': 'aam', 'کھجور': 'khajoor', 'کھجوریں': 'khajoor', 'کیلے': 'kelay', 'سموسے': 'samosa', 'پراٹھے': 'paratha', 'انڈوں': 'anday', 'روٹیوں': 'roti', 'بسکٹ': 'biscuits', 'پائے': 'paye', 'کڑھی': 'kadhi', 'لیٹر': 'liter', 'گرام': 'gram', 'امرود': 'amrood', 'مالٹا': 'malta', 'برگر': 'burger', 'پیزا': 'pizza', 'شوارما': 'shawarma', 'رول': 'roll',
  'کٹوری': 'katori', 'پلیٹ': 'plate', 'کپ': 'cup', 'پیالی': 'pyali', 'گلاس': 'glass', 'پیالہ': 'bowl', 'پاؤ': 'pao', 'ٹکڑا': 'piece', 'ٹکڑے': 'piece',
  'بادام': 'badam', 'چپلی': 'chapli', 'چنا': 'chana', 'بینگن': 'baingan', // 26 Dec 2026
};
const NUM = {
  ek: 1, aik: 1, ik: 1, one: 1, wan: 1, a: 1, an: 1, do: 2, two: 2, teen: 3, tin: 3, three: 3, char: 4, chaar: 4, four: 4, panch: 5, paanch: 5, five: 5,
  chhe: 6, chay: 6, che: 6, six: 6, saat: 7, seven: 7, aath: 8, eight: 8, nau: 9, nine: 9, das: 10, ten: 10, couple: 2,
  aadha: 0.5, aadhi: 0.5, adha: 0.5, adhi: 0.5, half: 0.5, quarter: 0.25, chauthai: 0.25, dedh: 1.5, dairh: 1.5, derh: 1.5, dhai: 2.5, adhai: 2.5, arhai: 2.5, dhaai: 2.5,
};
// Container units in grams, so "a plate of karahi" becomes 1½ katori.
const UNIT = { liter: 1000, litre: 1000, l: 1000, ltr: 1000, ml: 1, g: 1, gm: 1, gms: 1, gram: 1, grams: 1, kg: 1000, kilo: 1000, kilos: 1000, mutthi: 30, muthi: 30, mutthee: 30, handful: 30, katori: 240, katoray: 240, bowl: 250, plate: 300, cup: 160, cups: 160, glass: 250, glasses: 250, piyala: 250, pyala: 250, pyali: 160, pao: 250 };
const COUNT = new Set(['piece', 'pieces', 'pc', 'pcs', 'adad', 'slice', 'slices', 'number']);
// Said on QK's phone, 2026-11-30: "Yaar Mohammad maine do parathe khaya", "ek chicken tikka kay aahe", "aadab bol maine daal khaiye".
const FILLER = new Set(['pasand', 'bhar', 'dam', 'chahe', 'chahiye', 'chaahiye', 'khayen', 'khaayen', 'khaen', 'khaein', 'khayein', 'khaate', 'uske', 'usky', 'uskay', 'baad', 'bad', 'wo', 'woh', 'wahan', 'gaya', 'gayi', 'gaye', 'thay', 'phir', 'fir', 'abhi', 'abi', 'mainne', 'mainey', 'yaar', 'yar', 'mohammad', 'muhammad', 'mohammed', 'bhai', 'jani', 'aadab', 'adab', 'salam', 'salaam', 'bol', 'suno', 'dekho', 'kay', 'aahe', 'ahe', 'khaiye', 'khaaiye', 'khaayi', 'khaaye', 'khaa', 'kha', 'liye', 'piya', 'khae', 'khaee', 'khaaye', 'khaaya', 'khaai', 'hain', 'he', 'hein', 'sath', 'saath', 'kiya', 'kiye', 'pia', 'piye', 'teaspoon', 'tsp', 'chamach', 'chammach', 'from', 'at', 'se', 'say', 'wala', 'wali', 'walay', 'the', 'ke', 'ka', 'ki', 'of', 'and', 'aur', 'te', 'or', 'i', 'had', 'have', 'ate', 'eaten', 'drank', 'khaya', 'khayi', 'khai', 'khaye', 'piya', 'pi', 'pee', 'li', 'liya', 'mein', 'main', 'maine', 'mainay', 'nay', 'ne', 'some', 'kuch', 'thora', 'thori', 'my', 'me', 'for', 'today', 'aaj', 'subah', 'shaam', 'raat', 'dopehar', 'lunch', 'dinner', 'breakfast', 'nashta', 'nashte', 'snack', 'with', 'saath', 'bhi', 'ko', 'ka', 'aj', 'nashtay', 'nashtey', 'subha', 'subhah', 'kal', 'raat ko', 'khana', 'khane', 'khaana', 'mujhe', 'humne', 'hamne', 'yesterday', 'tonight', 'morning', 'evening', 'night', 'then', 'phir', 'also', 'tha', 'thi', 'hai', 'just', 'only', 'sirf', 'about', 'around', 'like']);
// Extras on the side that aren't worth a separate entry (or are already in the dish, like sugar in chai).
const CONDIMENT = new Set(['sauce', 'chutney', 'achar', 'achaar', 'ketchup', 'mayo']);
const SIDE = new Set(['nosugar', 'sugar', 'cheeni', 'chini', 'chutney', 'achar', 'achaar', 'salt', 'namak', 'pepper', 'mirch', 'lemon', 'nimbu', 'ketchup', 'sauce', 'mayo', 'ice', 'baraf']);
// Words that describe rather than name; a dish matched only through one of these isn't a match.
// 26 Dec 2026: "meetha" is any sweet thing and "langra" is also a limp: neither names a food by itself (sweet lime is "mitha"
// in the search box, and "sweet lime" in a sentence). The same for hot, cold, fresh, dried, stuffed, sugar, a plain
// carrot (no dish for one) and "nuts" (which nuts?): said alone they come back as "didn't catch".
const NOT_ALONE = ['mitha', 'meetha', 'meethi', 'meethay', 'langra', 'garam', 'thanda', 'shakar', 'nuts', 'taza', 'khushk', 'sukha', 'dried', 'stuffed', 'gajar', 'carrot', 'carrots', 'khashkhash', 'khaskhas'];
const ADJ = new Set([...NOT_ALONE, 'ajwa', 'medjool', 'sukkari', 'khudri', 'green', 'sweet', 'hot', 'plain', 'white', 'black', 'special', 'fried', 'boiled', 'cold', 'fresh', 'spicy', 'masala', 'desi', 'homemade', 'ghar', 'gharelu', 'crispy']);
// "seekh kebab paratha roll": the words before a wrapper are its filling, not another dish.
const WRAPPER = ['roll', 'burger', 'sandwich', 'wrap', 'shawarma', 'pizza', 'paratha roll'];
// Dishes sold as a pack of pieces: "4 nuggets" is ⅔ of a 6-piece box.
const PACK = { nuggets: 6, wings: 6, gol_gappay: 6, biscuits: 3, pancakes: 2, tacos: 2, dumplings: 6, sushi_roll: 8, mozzarella_sticks: 6,
  batair: 2, reshmi_kebab: 2, gola_kebab: 2, aloo_tikki: 2, prawn_tempura: 6, bao: 2, scones: 2, macarons: 3 };
// 26 Dec 2026: fruit and nuts logged by the handful but counted by the piece: "10 badam" is ten almonds (12 g), not ten
// handfuls (300 g). Grams of one, edible part. USDA FoodData Central household weights (read 26 Dec 2026): almond 170567,
// walnut 170187 (7 nuts 28 g), pistachio 170184, strawberry 167762, cherry 171719, apricot 171697, fig 173021, prune 168162.
// The rest are [J] the app's judgement until weighed; a dried or fresh date is the app's own 8 g date.
const ONE_G = { badam: 1.2, akhrot: 4, pista: 0.7, strawberry: 12, cherry: 8.2, khubani_taza: 35, anjeer_taza: 50, aloo_bukhara_khushk: 9.5,
  shinay: 0.7, kaju: 1.6, chilgoza: 0.3, moongphali: 0.6, chuhara: 8, dokay: 8, khubani_khushk: 7, anjeer_khushk: 8, kishmish: 0.5, angoor: 5, lychee: 10,
  loquat: 16, jamun: 5, ber: 8, phalsa: 0.5, shahtoot: 1.5, jangli_toot: 2, aloo_bukhara_taza: 66 };
for (const [id, g] of Object.entries(ONE_G)) PACK[id] = DISH[id].cooked / g;
// Sizes said as words that aren't counts: "6 inch" is one sub, not six (read as a token before the numbers are).
const SIZE_TOKEN = { sixinch: /\b6.?inch/i, footlong: /footlong|12.?inch/i };
const SIZE_WORDS = new Set(['small', 'medium', 'regular', 'large', 'chota', 'chhota', 'choti', 'bara', 'bada', 'bari', 'full', 'single', 'double']);
// Everyday words dish names don't contain.
const SAY = { sweets: 'mithai', kele: 'banana', date: 'dates', laban: 'salted lassi', leban: 'salted lassi', ayran: 'salted lassi', alwa: 'halwa', karhaee: 'karahi', karhai: 'karahi', karhayi: 'karahi', chawal: 'plain rice', doodh: 'milk', milk: 'milk', bread: 'bread slice', toast: 'bread slice', egg: 'boiled egg', eggs: 'boiled egg', tea: 'chai', coke: 'cola', pepsi: 'cola', sprite: 'cola' };
// Sound-alikes the iPhone writes for desi dishes (QK's phone, 2026-12-06: "pai pai", "coca", "kadhai", "roshni"). Swapped
// as whole words before reading, so "mutton pai" is mutton paye and "pie" isn't taken for a cheesecake.
export const SOUNDS = { pai: 'paye', pae: 'paye', paay: 'paye', paaye: 'paye', payee: 'paye', payi: 'paye', pie: 'paye', pies: 'paye', paya: 'paye',
  coca: 'coke', cocacola: 'coke', kola: 'coke', kadhai: 'karahi', kadai: 'karahi', kadahi: 'karahi', karai: 'karahi', karahee: 'karahi', kadhaai: 'karahi',
  roshni: 'roghni', roshini: 'roghni', raghni: 'roghni', roghani: 'roghni', rogni: 'roghni', rogini: 'roghni' };
// What a bare word usually means at a Pakistani table (the most common version of the dish).
const DEFAULT = { juice: 'fresh_juice', lobia: 'lobia_masala', tarbooz: 'tarbooz', biryani: 'chicken_biryani', karahi: 'chicken_karahi', qorma: 'chicken_qorma', korma: 'chicken_qorma', pulao: 'chicken_pulao', samosa: 'samosa',
  pheekichai: 'chai_no_sugar', icecream: 'ice_cream', qeema: 'qeema', keema: 'qeema', chapati: 'roti', roti: 'roti', rotiyan: 'roti', rotian: 'roti', rotiya: 'roti', paratha: 'paratha', naan: 'naan', kebab: 'seekh_kebab', kabab: 'seekh_kebab', tikka: 'chicken_tikka',
  salan: 'chicken_salan', daal: 'daal_masoor', dal: 'daal_masoor', chawal: 'plain_rice', rice: 'plain_rice', anday: 'boiled_egg', anda: 'anda_fry', egg: 'boiled_egg',
  burger: 'zinger_burger', pizza: 'pizza_slice', lassi: 'sweet_lassi', halwa: 'suji_halwa', chane: 'cholay', chanay: 'cholay', sabzi: 'mix_sabzi', chai: 'chai',
  shawarma: 'shawarma', roll: 'paratha_roll', pakoray: 'pakora', fries: 'fries', omelette: 'omelette', saag: 'sarson_saag', machli: 'fish_curry', fish: 'fish_curry',
  puri: 'puri', rajma: 'rajma', raita: 'raita', milk: 'milk_glass', doodh: 'milk_glass', bread: 'bread_slice', kela: 'banana', seb: 'apple', aam: 'mango', khajoor: 'dates', haleem: 'haleem', nihari: 'nihari', dahi: 'dahi', kheer: 'kheer',
  salad: 'salad', chips: 'fries', soup: 'corn_soup', pasta: 'creamy_pasta',
  // 26 Dec 2026: names that new provincial dishes share a word with keep the dish they always meant.
  dampukht: 'dampukht', pinni: 'pinni', chapshuro: 'chapshuro', bhurji: 'scrambled_eggs', roghni: 'roghni_naan', vegetable: 'mix_sabzi',
  cheese: 'cheese_piece', cocktail: 'fresh_juice', malai: 'malai_balai',
  // 30 Dec 2026: a plain food said alone is that food, not the first dish with the word in its name.
  tomato: 'tomato_plain', tomatoes: 'tomato_plain', cucumber: 'cucumber_plain', carrot: 'carrot_plain', carrots: 'carrot_plain', spinach: 'spinach_plain', avocado: 'avocado_half', paneer: 'paneer_plain', tofu: 'tofu_plain',
  pakora: 'pakora', prawns: 'prawns_plain', shrimp: 'prawns_plain', butter: 'butter_tsp', walnut: 'akhrot', walnuts: 'akhrot', yoghurt: 'dahi', yogurt: 'dahi', popcorn: 'popcorn' };
// Plain water is not a food ("a glass of water" was heard as coconut water). "Nimbu pani" and "coconut water" are left alone.
const PLAIN_WATER = /(^|,|\band\b|\baur\b|\bwith\b)\s*(?:(?:an?|some|one|two|three|aik|ek|do|teen|\d+)\s+)?(?:(?:big|small|large)\s+)?(?:(?:glass(?:es)?|bottles?|cups?|sips?|ml|litres?|liters?)\s+(?:of\s+)?)?(?:(?:plain|cold|warm|hot|just|thanda|garam)\s+)*(?:water|pani|paani)\b/gi;

import { skeleton, exact, near, rawLev } from './fuzzy.js';
import { hindiToRoman } from './translit.js';
import { chatter } from './everyday.js';
import { notFood } from './not-food.js';
export { skeleton };
/** Words the meal reader already understands that aren't food names (fillers, numbers, containers, sizes): the voice
 *  clean-up (js/voicefood.js) never "corrects" these into a dish. */
export const NOT_FOOD = new Set([...FILLER, ...Object.keys(NUM), ...Object.keys(UNIT), ...COUNT, ...SIZE_WORDS, ...SIDE, 'nahi', 'nahin', 'na', 'hata', 'do', 'remove', 'take', 'out']);

/* ---------- dish index ---------- */
const words = s => s.toLowerCase().replace(/['’]/g, '').split(/[^\p{L}\p{N}]+/u).filter(w => w && !FILLER.has(w));
// Words only in a name's brackets ("Zinger shawarma (crispy chicken in pita)") describe the dish; they match more weakly
// than its real name, so "pita" alone is Arabic bread, not a zinger shawarma (domaintrain food-log set, 2026-12-10).
// packaged: brands differ a lot, so the words are searched (brand products show) and never read straight into the diary.
const INDEX = DISHES.filter(d => !d.packaged).map(d => { const name = words(d.name), bare = new Set(words(d.name.replace(/\s*\(.*?\)/g, ''))); return { d, name, bare: name.filter(n => bare.has(n)), alias: words(d.alias) }; });
const PRIORITY = new Set(Object.values(DEFAULT));

// A word that only ever comes before another food in a dish's name ("badam" in "badam doodh", "honey" in "honey paratha",
// "date" in "date halwa") names the ingredient, not that dish: said alone it isn't that dish ("10 badam" is not ten glasses
// of almond milk; domaintrain food-log set, 2026-12-10). Such a word comes back as "didn't catch" unless another dish fits.
const HEAD = new Set(['lime', 'gourd', 'doodh', 'milk', 'shake', 'milkshake', 'halwa', 'paratha', 'juice', 'lassi', 'cake', 'kheer', 'naan', 'roll', 'sandwich', 'burger', 'pizza', 'toast', 'bread', 'sauce', 'icecream', 'kulfi', 'barfi', 'ladoo', 'pie', 'tart', 'cookie', 'cookies', 'smoothie']);
const onlyBefore = (w, list) => { let seen = false; for (let i = 0; i < list.length; i++) if (exact(w, list[i])) { if (!HEAD.has(list[i + 1])) return false; seen = true; } return seen; };
const headless = (w, e) => !e.bare.slice(-1).some(n => exact(w, n)) && (onlyBefore(w, e.bare) || !e.bare.some(n => exact(w, n))) && (onlyBefore(w, e.alias) || !e.alias.some(n => exact(w, n))) && (onlyBefore(w, e.bare) || onlyBefore(w, e.alias));
/** Dishes containing every word of the query; best first. `fuzzy` allows sound-alike words. */
// Container words are never a sound-alike of a food ("dabba juice", a carton, is not "ganna juice", sugarcane).
const NO_FUZZY = new Set(['dabba', 'dabbay', 'dabbe', 'dibba', 'carton', 'pack', 'packet', 'tetra', 'bottle', 'botal', 'can']);
function strict(qw, fuzzy = false) {
  if (!qw.length) return [];
  const eq = fuzzy ? near : exact, out = [];
  for (const e of INDEX) {
    if (qw.length === 1 && headless(qw[0], e)) continue;
    let score = 0, ok = true;
    for (const w of qw) {
      if (e.bare.some(n => exact(w, n))) score += 3.5;
      else if (e.name.some(n => exact(w, n))) score += e.alias.some(n => exact(w, n)) ? 2.5 : 1.5;
      else if (e.alias.some(n => exact(w, n))) score += 2.5;
      else if (fuzzy && !NO_FUZZY.has(w) && e.name.some(n => eq(w, n))) score += 3;
      else if (fuzzy && !NO_FUZZY.has(w) && e.alias.some(n => eq(w, n))) score += 2;
      else { ok = false; break; }
    }
    if (!ok || qw.every(w => ADJ.has(w))) continue;
    const extra = e.name.filter(n => !qw.some(w => eq(w, n))).length;
    out.push({ d: e.d, score: score - extra * 0.4 + (PRIORITY.has(e.d.id) ? 0.5 : 0) });
  }
  return out.sort((a, b) => b.score - a.score);
}
// A dish whose whole name is this one word (akhrot: the walnuts) comes before one that only starts with it (akhrot gur patti).
const onlyName = w => INDEX.find(x => x.bare.length === 1 && exact(w, x.bare[0]));
/** A single word that clearly names a dish on its own ("halwa", "puri", "raita"), for splitting pairs. */
function standalone(w) {
  if (ADJ.has(w)) return null; // "sweet" alone isn't a dish
  const key = Object.keys(DEFAULT).find(k => exact(w, k)) || Object.keys(DEFAULT).find(k => near(w, k));
  if (key) return DEFAULT[key];
  const e = onlyName(w) || INDEX.find(x => exact(w, x.name[0]) && !headless(w, x)) || INDEX.find(x => near(w, x.name[0]) && !headless(w, x));
  return e ? e.d.id : null;
}

const GENERIC = new Set(['laban', 'leban', 'labneh', 'ayran', 'any', 'the', 'and', 'hungry', 'pizza', 'burger', 'burgers', 'roll', 'cart', 'stall', 'shop', 'foods', 'food', 'cafe', 'roadside', 'hotel', 'dhaba', 'halwa', 'samosa', 'chaat', 'bhutta', 'broast', 'fried', 'fish', 'nihari', 'karahi', 'biryani', 'king', 'house', 'point', 'corner', 'centre', 'center', 'restaurant', 'tikka', 'kebab', 'kabab', 'chicken', 'paratha', 'chai', 'sweets', 'bakers', 'special']);
// A place's own word (Nagina, Cheezious, Kala Khan), not a food or describing word ("Corner Sweet House" is
// named by "corner"/"house", not "sweet"; "Haleem Ghar" not by "haleem").
const FOOD_WORDS = new Set(INDEX.flatMap(e => [...e.name, ...e.alias]));
const placeNamed = (name, query) => {
  const w = name.toLowerCase().replace(/['’]/g, '').split(/[^a-z0-9]+/).find(x => x.length >= 3 && !GENERIC.has(x) && !FOOD_WORDS.has(x) && !ADJ.has(x) && !SIDE.has(x));
  // In a spoken meal a place must really be named: exact, or one typo in a longer word (no prefixes: "bun" ≠ "Bundu").
  // A word that already names a food is never a typo of a place ("pastry" ≠ The Pantry).
  return !!w && query.split(' ').some(q => q === w || (q.length >= 6 && w.length >= 6 && q[0] === w[0] && !FOOD_WORDS.has(q) && rawLev(q, w) <= 1));
};

// 27 Dec 2026: a fruit or nut said right before one of these is its flavour ("strawberry ice cream", "badam ka halwa"),
// not a whole serving on the side. It comes back as "didn't catch", as it did before these fruits had their own entry.
const FLAVOURED = new Set(['juice', 'icecream', 'cake', 'halwa', 'kulfi', 'jam', 'jelly', 'syrup']);
const NUT_DISH = new Set(['badam', 'kaju', 'pista', 'akhrot', 'shinay', 'chilgoza', 'moongphali']);
// "malai kofta", "malai karahi": malai describes the dish; it is not a bowl of clotted cream beside it.
const CREAMY = new Set(['kofta', 'kofte', 'koftay', 'karahi', 'handi', 'kebab', 'kabab', 'qeema', 'fish', 'paneer', 'broccoli', 'khaja', 'gosht', 'salan', 'korma', 'qorma', 'prawn', 'jhinga']);
const isFlavour = (id, rest) => (id === 'malai_balai' && CREAMY.has(rest[0])) || (DISH[id]?.kind === 'fruit' || NUT_DISH.has(id)) && FLAVOURED.has(rest.find(x => !['ka', 'ki', 'ke', 'wala', 'wali', 'flavour', 'flavor'].includes(x)));
/** One phrase's words → a dish (or a place's menu item), or null. Tries splitting and dropping words. */
function match(qw, depth = 0) {
  if (!qw.length || qw.every(w => /^(cans?|tins?)$/.test(w))) return null;
  const query = qw.join(' ');
  // "kfc zinger", "nagina burger": a named place wins.
  const menu = searchPlaces(query, [], 1)[0];
  if (menu && !['Street', 'Dhaba'].includes(menu.place.type) && placeNamed(menu.place.name, query))
    return [{ ref: { t: 'dish', id: menu.item.dish }, opts: { ...menu.item.opts, menuBase: menu.item.opts.servings || 1 }, name: `${menu.place.name} · ${menu.item.name}`, official: menu.item.official && { ...menu.item.official, base: menu.item.opts.servings || 1 } }];
  if (qw.length === 1) {
    const w = qw[0];
    const key = Object.keys(DEFAULT).find(k => exact(w, k));
    if (key) return [one(DEFAULT[key])];
    if (SAY[w]) return match(words(SAY[w]), depth + 1);
  }
  const hit = strict(qw)[0];
  if (hit) return [one(hit.d.id)];
  const swapped = qw.map(w => SAY[w] ? words(SAY[w]) : [w]).flat();
  if (swapped.join(' ') !== query) { const h = strict(swapped)[0]; if (h) return [one(h.d.id)]; }
  if (qw.length === 1) { const id = standalone(qw[0]); if (id) return [one(id)]; }
  // "chocolate shake", "banana shake", "oreo shake": a flavour we have no entry for (up to three words, so a whole meal said in one breath isn't read as one shake) is still a milkshake, not a brownie and
  // a Peshawari drink, or a protein shake (domaintrain food-log set, 2026-12-10).
  if (qw.length > 1 && qw.length <= 3 && /^(shake|shakes|milkshake)$/.test(qw[qw.length - 1]) && !qw.includes('protein') && DISH.milkshake) return [one('milkshake')];
  const fz = strict(qw, true)[0];
  if (fz) return [one(fz.d.id)];
  if (depth > 2) return null;
  // A wrapper with its filling ("seekh kebab paratha roll", "chicken cheese burger") is one item.
  for (const w of WRAPPER) {
    const ww = w.split(' ');
    if (qw.length > ww.length && ww.every((x, i) => exact(qw[qw.length - ww.length + i], x))) {
      const h = strict(qw.slice(-ww.length - 1))[0] || strict(ww)[0];
      if (h) return [one(h.d.id)];
    }
  }
  // Two dishes said together: "halwa puri", "daal chawal", "keema naan". Each half must name a dish by itself.
  for (let i = 1; i < qw.length; i++) {
    const L = qw.slice(0, i), R = qw.slice(i);
    const a = L.length === 1 ? (standalone(L[0]) && [one(standalone(L[0]))]) : match(L, 3);
    const b = R.length === 1 ? (standalone(R[0]) && [one(standalone(R[0]))]) : match(R, 3);
    if (a && b && !isFlavour(a[a.length - 1].ref.id, R)) return [...a, ...b];
  }
  // Drop a describing word ("sweet corn bhutta" → "corn bhutta"). Never drop the word that names the food:
  // "kadhi pakora" or "bhindi gosht" we don't know should come back as "didn't catch", not as a guess.
  for (let i = 0; i < qw.length; i++) {
    if (!ADJ.has(qw[i]) && !SIZE_WORDS.has(qw[i]) && !['sweet', 'corn', 'desi', 'fresh'].includes(qw[i])) continue;
    const r = match([...qw.slice(0, i), ...qw.slice(i + 1)], depth + 1);
    if (r) return r;
  }
  return null;
}
const one = id => ({ ref: { t: 'dish', id }, opts: {}, name: DISH[id].name });

/* ---------- normalising ---------- */
const norm = s => String(s).toLowerCase()
  .replace(/[a-z]+/g, w => SOUNDS[w] ?? w)
  .replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d))
  .replace(/[؀-ۿ]+/g, w => URDU[w] ?? w)
  .replace(/(\d),(\d)\b/g, '$1.$2') // "1,5 roti" (decimal comma)
  .replace(/(\d)(g|gm|gms|grams?|kg|ml|l|ltr)\b/g, '$1 $2') // "200g", "500ml": the number and its unit
  .replace(/(\d+)\s+(\d+)\s*\/\s*(\d+)/g, (_, w, a, b) => ` ${+w + +a / +b} `) // "1 1/2 roti"
  .replace(/(\d+)\s*([½¼])/g, (_, w, f) => ` ${+w + (f === '½' ? 0.5 : 0.25)} `) // "1½ naan"
  .replace(/(\d+)\s*\/\s*(\d+)/g, (_, a, b) => ` ${+a / +b} `).replace(/½/g, ' 0.5 ').replace(/¼/g, ' 0.25 ')
  .replace(/\b(\w+) and a half\b/g, (m, n) => (n in NUM || /^\d/.test(n)) ? ` ${(NUM[n] ?? +n) + 0.5} ` : m)
  .replace(/(\d+(?:\.\d+)?)\s*-\s*(\d+(?:\.\d+)?)/g, (_, a, b) => ` ${(+a + +b) / 2} `) // "2-3 samosay"
  // Dishes whose name has "and" / "with" in it, so the split doesn't make two dishes of them.
  .replace(/\bfish\s+(?:and|n|&|aur)\s+chips\b/g, 'fish chips').replace(/\bmac(?:aroni)?\s+(?:and|n|&)\s+cheese\b/g, 'mac cheese')
  .replace(/\bbagels?\s+(?:with|and|&)\s+cream\s+cheese\b/g, 'bagel cream cheese')
  .replace(/\bhot\s+(?:and|n|&)\s+sour\b/g, 'hot sour').replace(/\bscones?\s+(?:with|and|&)\s+(?:cream|jam)(?:\s+(?:and|&)\s+(?:cream|jam))?\b/g, 'scones')
  .replace(/\bcold\s*brew(?:ed)?\s+coffee\b/g, 'cold brew') // "cold coffee" is a blended shake, so coffee stays off the cold brew
  .replace(/\b(cereal|cornflakes|corn\s+flakes|oats|oatmeal|porridge|granola)\s+(?:with|and|&|aur)\s+(milk|doodh|yogh?urt|dahi)\b/g, (m, a, b) => a === 'granola' || !/milk|doodh/.test(b) ? ' granola yogurt ' : /cereal|flakes/.test(a) ? ' cereal milk ' : ' oatmeal ')
  .replace(/\b(?:char|chaar)\s+(?:magaz|maghaz|maghz)\b/g, 'charmagaz') // melon seeds, not four plates of brain
  .replace(/\b(?:nimbu|limbu|leemu|leemo|limo)\s+(?:ka\s+|ke\s+)?ach?aar\b|\b(?:nimbu|limbu|leemu|leemo|limo)\s+(?:ka\s+|ke\s+)?achar\b/g, 'lime pickle') // both words are side words on their own
  .replace(/\b(?:kaju|kajoo|badam|badaam|pista|akhrot)\s+(?:ki\s+)?(barfi|burfi|katli)\b/g, 'barfi') // a nut barfi is mithai, not a handful of nuts
  .replace(/\bplet\b/g, 'plate').replace(/\b(?:meaty|meethi|mithi|meeti)\s+lassi\b/g, 'sweet lassi')
  .replace(/\bek dedh\b/g, 'dedh').replace(/['’]/g, '').replace(/[^\p{L}\p{N}.,+&]+/gu, ' ')
  // "do se teen roti", "2-3 roti", "2 ya 3": a range is its middle, not a place called "Do".
  .replace(/\b([a-z]+|\d+(?:\.\d+)?)\s+(?:se|say|sy|to|ya|-)\s+([a-z]+|\d+(?:\.\d+)?)\b/g, (m, a, b) => (isNum(a) && isNum(b) ? ` ${(numOf(a) + numOf(b)) / 2} ` : m))
  // "do anday ka omelette": the number counts eggs, and one omelette is 2 eggs.
  .replace(/\b([a-z]+|\d+(?:\.\d+)?)\s+(?:anday|ande|anda|eggs?)\s+(?:ka|ki|ke|wala|wali|walay)?\s*(omelette|omlet|amlet|amlate|omelet)\b/g, (m, n, o) => (isNum(n) ? ` ${Math.max(0.5, numOf(n) / 2)} ${o} ` : m))
  // "chai bina cheeni", "without sugar": the side is dropped (the no-sugar chai is its own dish).
  .replace(/\bice[\s-]?cream\s+(?:shake|milk ?shake)\b/g, ' milkshake ') // "ice cream shake" is one drink
  .replace(/\bice[\s-]?creams?\b/g, ' icecream ') // "ice" alone is a side (ice in a drink), "ice cream" is a dessert
  .replace(/\b(chai|tea)\s+(?:bina|without|no)\s+(?:cheeni|chini|shakar|sugar)\b|\b(?:sugar\s*free|pheeki)\s+(chai|tea)\b/g, ' pheekichai ')
  .replace(/\b(?:bina|without|no)\s+(?:cheeni|chini|shakar|sugar)\b|\bsugar\s*free\b/g, ' nosugar ')
  .replace(/\s+/g, ' ').trim();
const isNum = w => w in NUM && w !== 'a' && w !== 'an' || /^\d+(\.\d+)?$/.test(w);
const numOf = w => (w in NUM ? NUM[w] : +w);

/** Split "do roti aur karahi, chai" into item phrases. */
// A food whose own name has a joining word in it ("coffee with cream and sugar", "steak with sauce and veg",
// "teriyaki chicken with rice") is one food: its joining words are taken out before the sentence is split.
const JOINER = /\s+(?:and|with|n)\s+|\s*,\s*/g;
const WHOLE = DISHES.map(d => norm(d.name.replace(/\s*\(.*?\)/g, '').split(' / ')[0])).filter(n => n.search(JOINER) > 0).sort((x, y) => y.length - x.length).flatMap(n => [[n, n.replace(JOINER, ' ')], ...(n.includes(',') ? [[n.replace(/\s*,\s*/g, ' '), n.replace(JOINER, ' ')]] : [])]);
export function splitMeal(text) {
  let t = norm(text);
  for (const [name, glued] of WHOLE) if (t.includes(name)) t = t.split(name).join(glued);
  return t.split(/\s*(?:,|\+|&|\band\b|\baur\b|\bte\b|\bwith\b|\bke saath\b|\bsaath\b|\bplus\b)\s*/).map(s => s.trim()).filter(Boolean);
}

/** One phrase → { amount, unit, words }. */
export function readPhrase(phrase) {
  let amount = null, unit = null, mod = 0; const rest = [], all = [];
  for (const w of phrase.split(/\s+/)) {
    if (/^\d+(\.\d+)?$/.test(w)) amount = +w;
    else if (w === 'sawa') mod = 0.25;
    else if (w === 'paune' || w === 'pone') mod = -0.25;
    else if (w in NUM && !(w === 'a' || w === 'an') ) amount = NUM[w];
    else if (w === 'a' || w === 'an') amount ??= 1;
    else if (w in UNIT) unit = w;
    else if (COUNT.has(w)) unit = 'piece';
    else if (SIZE_TOKEN[w]) all.push(w);
    else if (!FILLER.has(w)) { all.push(w); if (!SIDE.has(w)) rest.push(w); }
  }
  if (mod) amount = (amount ?? 1) + mod;
  return { amount: amount ?? 1, unit, words: rest, all };
}

/** "do roti aur aadhi plate biryani" → { items: [{ ref, opts: { servings }, name, said }], unknown: [...] }. */
// Where it was eaten, said once for the whole meal: "… from Burger Hub", "… at Johnny Rockets",
// "Ravi se karahi aur 2 naan", "ghar ka khana", "dhabay se". Every dish in the sentence takes it.
const HOME = /\b(ghar|gher|home|homemade|ammi)\b/, OILY = /\b(dhaba|dhabay|dhabe|shaadi|shadi|wedding|walima|mehndi|dawat|street|thela|thelay|cart|stall)\b/;
const CLAUSE_FILLER = new Set(['abhi', 'abi', 'ab', 'now', 'just', 'maine', 'mainne', 'mainey', 'humne', 'pehle', 'baad', 'the', 'a', 'some', 'one', 'ek', 'aik', 'my', 'our', 'restaurant', 'hotel', 'place', 'shop', 'wala', 'wali', 'walay', 'se', 'say', 'sy', 'today', 'aaj', 'khaya', 'khayi', 'khai', 'ate', 'had', 'eaten', 'pi', 'piya', 'liya', 'li', 'mangwaya', 'order', 'ordered', 'delivery']);
function placeContext(text) {
  const n = norm(text), style = HOME.test(n) ? 'home' : OILY.test(n) ? 'shaadi' : null;
  const tries = [];
  const en = n.match(/^(.*?)\b(?:from|at)\s+(.+)$/);
  if (en) tries.push({ place: en[2], rest: en[1] });
  const ur = n.match(/^(.+?)\s+(?:se|say|sy|ka|ki|ke)\s+(.+)$/);
  if (ur) tries.push({ place: ur[1], rest: ur[2], urdu: true, se: /\s(se|say|sy)\s/.test(` ${n.slice(ur[1].length, ur[1].length + 5)} `) });
  for (const t of tries) {
    const pw = words(t.place).filter(w => !CLAUSE_FILLER.has(w) && !HOME.test(w) && !OILY.test(w)), q = pw.join(' ');
    if (!q) { if (style) return { style, rest: t.rest }; continue; }
    // An exact name beats a longer one that contains it ("bait al mandi" is Bait Al Mandi, not Bait Al Arab Mandi).
    const hits = searchPlaces(q, [], 200), bare = x => words(x).filter(w => !CLAUSE_FILLER.has(w)).join(' ');
    const hit = hits.find(h => bare(h.place.name) === q) || hits[0];
    if (hit && placeNamed(hit.place.name, q)) return { place: hit.place, style: style || (['Street', 'Dhaba'].includes(hit.place.type) ? 'shaadi' : 'restaurant'), rest: t.rest };
    // Not in the database: keep its name; it's restaurant food unless they said dhaba or home. "aloo ka paratha" is not a place.
    // Never a place if any of its words is a food ("abhi chai se…" is not a restaurant called Abhi Chai, QK's phone 2026-11-30).
    if ((!t.urdu || t.se) && !match(pw) && !pw.some(w => match([w])) && pw.length <= 4 && words(t.rest).length) return { unknownPlace: pw.map(w => w[0].toUpperCase() + w.slice(1)).join(' '), style: style || 'restaurant', rest: t.rest };
  }
  const bare = chainAtEdge(n);
  if (bare) return { place: bare.place, style: style || 'restaurant', rest: bare.rest, amount: bare.amount };
  return style ? { style, rest: n } : null;
}
// Chains by their name's words, built once: a parse checks a few word windows against it instead of searching places.
let CHAINS = null;
function chainAtEdge(n) {
  CHAINS ||= new Map(PLACES.filter(p => p.type === 'Chain').map(p => [words(p.name).join(' '), p]));
  // An amount said first ("2 burger king whopper", "one kfc zinger") goes with the food, not the place's name.
  const all = words(n), lead = all.length > 2 && isNum(all[0]) ? [all[0]] : [], ws = all.slice(lead.length);
  for (let k = Math.min(3, ws.length - 1); k >= 1; k--) for (const [name, rest0] of [[ws.slice(0, k), ws.slice(k)], [ws.slice(-k), ws.slice(0, -k)]]) {
    const rest = rest0;
    const q = name.join(' ');
    const place = q.length >= 3 && CHAINS.get(q);
    if (place && !strict(name)[0]) return { place, rest: rest.join(' '), amount: lead.length ? numOf(lead[0]) : null };
  }
  return null;
}
/** A phrase only a menu names ("krunch", "2 hot shots") → that place's item, or null. All its food words must be in
 *  the item's name, so an unrelated word is never forced onto the nearest item. */
function menuItem(phrase, P) {
  const { amount, words: qw } = readPhrase(phrase), ws = qw.filter(w => !GENERIC.has(w) && !SIZE_TOKEN[w]);
  if (!ws.length) return null;
  const own = P.items.find(x => ws.every(w => words(x.name).some(v => exact(v, w) || near(v, w))));
  if (!own || !DISH[own.dish]) return null;
  return { ref: { t: 'dish', id: own.dish }, opts: { ...own.opts, menuBase: own.opts.servings || 1, servings: (own.opts.servings || 1) * amount }, name: `${P.name} · ${own.name}`, official: own.official && { ...own.official, base: own.opts.servings || 1 }, said: phrase };
}
// Use the place's own menu item for a dish when it has one (same dish, or same family: "burger" → their burger).
function atPlace(it, ctx) {
  const P = ctx.place, d = DISH[it.ref.id];
  if (P) {
    // Same family is enough when they said it generically ("burger"); a specific word ("zinger") must match the item.
    const plain = words(it.said || '').filter(w => !(w in NUM) && !/^\d+(\.\d+)?$/.test(w) && !FILLER.has(w) && !SIZE_WORDS.has(w) && !SIZE_TOKEN[w]), said = plain.filter(w => !GENERIC.has(w) && !(w in UNIT));
    const named = x => said.every(w => words(x.name).some(v => exact(v, w) || near(v, w)));
    const famOk = x => d?.fam && DISH[x.dish]?.fam === d.fam && (!said.length || named(x));
    // The size said ("medium", "large", "6 inch", "footlong") picks that size off the menu when it has one.
    const sizes = words(it.said || '').filter(w => SIZE_WORDS.has(w) || SIZE_TOKEN[w]), sized = x => sizes.every(w => (SIZE_TOKEN[w] || new RegExp(`\\b${w}\\b`, 'i')).test(x.name));
    const kind = x => x.dish === it.ref.id || famOk(x), pick = f => P.items.find(x => kind(x) && f(x));
    // Across dishes, every word said must be in the item's name (general words too: "chicken tikka" + footlong).
    const any = f => P.items.find(x => DISH[x.dish] && plain.every(w => words(x.name).some(v => exact(v, w) || near(v, w))) && f(x));
    const own = (said.length && sizes.length ? pick(x => named(x) && sized(x)) : null) || (said.length ? pick(named) : null) || (sizes.length ? pick(sized) : null)
      || (plain.length && (said.length || sizes.length) ? any(sized) : null) || P.items.find(x => x.dish === it.ref.id) || P.items.find(famOk);
    if (own) return { ...it, ref: { t: 'dish', id: own.dish }, opts: { ...own.opts, menuBase: own.opts.servings || 1, servings: (own.opts.servings || 1) * (it.opts.servings || 1) }, name: `${P.name} · ${own.name}`, official: own.official && { ...own.official, base: own.opts.servings || 1 } };
    return { ...it, opts: { ...it.opts, style: ctx.style, styleKnown: true }, name: `${P.name} · ${d.name}` };
  }
  if (ctx.unknownPlace) return { ...it, opts: { ...it.opts, style: ctx.style, styleKnown: true }, name: `${d.name} · ${ctx.unknownPlace}`, place: ctx.unknownPlace };
  return { ...it, opts: { ...it.opts, style: ctx.style, styleKnown: true } };
}

// "1 teaspoon of oil", "ek chamach ghee", "1 tbsp olive oil": grams of cooking fat. A spoon/chamach is taken as a
// dessert spoon (~7 g), between a teaspoon (4.5 g) and a tablespoon (13.5 g).
const FAT_SAID = /(\d+(?:\.\d+)?|half|aadha|aadhi|ek|aik|one|a|an|do|two|teen|three)?\s*(tea ?spoons?|tsp|table ?spoons?|tbsps?|chamm?ach|spoons?)\s+(?:of\s+)?(olive oil|desi ghee|cooking oil|oil|tel|ghee|butter|makk?han)\b(?:\s+(?:mein|me|main|men|ke saath|ke sath|with|in))?/gi;
const SPOON_G = u => (/^t(ea|sp)/i.test(u) ? 4.5 : /^(table|tbsp)/i.test(u) ? 13.5 : 7);
const FAT_TYPE = w => (/ghee/i.test(w) ? 'ghee' : /butter|makk?han/i.test(w) ? 'butter' : 'oil');
// Sugar said by the spoon with a drink ("2 cups chai, 1 chammach cheeni"): per cup or in total is asked, never
// guessed, and the sugar said replaces the recipe's own once it is settled (js/foodsugar.js, 23 Dec 2026).
export function parseMeal(text) { if (notFood(text)) return { items: [], unknown: [String(text).trim()], body: true }; const said = String(text || '').replace(PLAIN_WATER, '$1 '); return !said.replace(/[\s,.]+/g, '') && String(text || '').trim() ? { items: [], unknown: [String(text).trim()] } : withSugar(said === String(text || '') ? text : said, parseMealSaid); }
function parseMealSaid(text) {
  // Typed or pasted in Hindi script ("मैंने एक प्लेट निहारी खाई", QK's phone 2026-11-30): read as Roman Urdu, like the mic.
  if (/[\u0900-\u097F]/.test(text || '')) text = hindiToRoman(text);
  // Everyday talk with no food in it ("remind me to drink water", "the weather is really hot") is not a meal (js/everyday.js).
  // "Mujhe doodh se allergy hai", "I'm vegan", "I can't eat wheat": a rule about what they eat, not a meal. Nothing is
  // logged (13 Dec 2026 review, food.md F1/F3); the chat keeps the rule (js/dietvoice.js).
  if (RULE_SAID.test(String(text || ''))) return { items: [], unknown: [], rule: true };
  if (chatter(text)) return { items: [], unknown: [String(text).trim()] };
  // "I did not eat two rotis", "two rotis and no eggs", "ande nahi khaye": what was not eaten is not logged.
  { const kept = dropNotEaten(text); if (kept !== text) { if (!kept.trim()) return { items: [], unknown: [], negated: true }; text = kept; } }
  // Oil or ghee said with a dish ("omelette, 1 teaspoon oil mein") sets that dish's cooking fat instead of adding
  // more on top: the omelette already includes ~2 tsp. Said on its own, it's logged as oil/ghee/butter by the spoon.
  const said = String(text || ''), fats = [...said.matchAll(FAT_SAID)];
  if (fats.length) {
    const rest = said.replace(FAT_SAID, ', ');
    const r = parseMealOnce(rest);
    for (const f of fats) {
      const n = f[1] ? (/half|aadh/i.test(f[1]) ? 0.5 : Number(f[1]) || NUM[f[1].toLowerCase()] || 1) : 1, g = n * SPOON_G(f[2]), type = FAT_TYPE(f[3]);
      const before = parseMealOnce(said.slice(0, f.index).replace(FAT_SAID, ', ')).items.length;
      const dish = r.items[before - 1], d = dish && DISH[dish.ref?.id];
      if (d && d.fat && Math.max(d.fat.home, d.fat.restaurant) > 0 && dish.opts?.fatTotal == null) {
        dish.opts = { ...dish.opts, fatTotal: g, fatType: type };
        dish.name = `${dish.name} · ${n === 0.5 ? 'half' : n} ${SPOON_G(f[2]) === 4.5 ? 'tsp' : SPOON_G(f[2]) === 13.5 ? 'tbsp' : 'spoon'} ${type}`;
      } else {
        const id = type === 'ghee' ? 'ghee_tsp' : type === 'butter' ? 'butter_tsp' : 'oil_tsp', base = DISH[id];
        r.items.splice(before, 0, { ref: { t: 'dish', id }, opts: { servings: Math.round(g / 4.5 * 100) / 100 } /* in teaspoons: each entry is one teaspoon of that fat */, name: base.name.replace(/\(1 teaspoon\)/, `(${n} ${f[2].toLowerCase()})`), said: f[0].trim() });
      }
    }
    return once(r);
  }
  return once(parseMealOnce(said));
}
/* ---------- What was not eaten (13 Dec 2026 review, food.md F3) ---------- */
const RULE_SAID = /allerg|alerg|elarj|elerj|intoleran|celiac|coeliac|\bvegan\b|plant[- ]based|الرج|ایلرج|ہضم نہیں|ویگن|\b(?:can ?t|cant|cannot|can not)\s+(?:eat|have|drink|digest)\b|nahi (?:kha|pi|pee) (?:sakta|sakti|sakte)|نہیں (?:کھا|پی) سک/i;
// English: the clause is cut where "did not eat / didn't have / never ate / skipped" starts.
const NEG_EAT = /\b(?:did ?n[o']?t|didnt|did not|have ?n[o']?t|havent|hasnt|has not|had not|hadnt|never|not|dont|do not|doesnt|does not|no longer|wont|will not)\s+(?:\w+\s+){0,2}?(?:eat|ate|eaten|eating|have|had|drink|drank|drunk|take|took|taken|log)\b|\bskipped\b|\bskip\b/i;
// Urdu (the verb comes last): "roti aur daal nahi khayi" leaves the whole clause out.
const NEG_EAT_UR = /\b(?:nahi|nahin|nai|na)\s+(?:khaya|khayi|khaye|khai|khaa|kha|khaye|piya|pi|pee|piye|liya|lia|li)\b|نہیں\s*(?:کھا|پی|لی)/i;
const NEG_WORD_UR = /\b(?:nahi|nahin|nai)\b|نہیں/i;
const SUGAR = '(?:cheeni|chini|shakar|sugar)';
/** The text with every part that says what was NOT eaten taken out. Unchanged text comes back as the same string. */
export function dropNotEaten(text) {
  const raw = String(text || ''); if (!/\b(?:no|not|never|without|bina|minus|except|skip|skipped|nahi|nahin|nai|na|didnt|dont|havent|hasnt|hadnt|doesnt|wont|did|have|has)\b|n['’]t\b|نہیں/i.test(raw)) return raw;
  const t = raw.replace(/['’]/g, ''), parts = t.split(/(,|;|\.|،|۔|\bbut\b|\blekin\b|\bmagar\b|\bhowever\b|لیکن|مگر)/i);
  let changed = false;
  const out = parts.map((c, i) => {
    if (i % 2) return /[,;.،۔]/.test(c) ? c : ', '; // a separator ("but" becomes a comma)
    let x = c;
    if (NEG_EAT_UR.test(x)) { changed = true; return ''; }
    const m = x.match(NEG_EAT); if (m) { x = x.slice(0, m.index); changed = true; }
    // "X ke bina" (without X): the X goes.
    x = x.replace(new RegExp(`\\S+\\s+(?:ke|ki|k)\\s+bina\\b(?!\\s+${SUGAR})`, 'gi'), () => { changed = true; return ' '; });
    const subs = x.split(/(\s+(?:and|aur|&|plus|te|اور)\s+|\s*\+\s*)/i);
    return subs.map((sub, j) => {
      if (j % 2) return sub;
      if (new RegExp(`^\\s*(?:no|not|without|bina|zero|minus)\\s+(?!${SUGAR}\\b|bake\\b)`, 'i').test(sub)) { changed = true; return ''; }
      if (NEG_WORD_UR.test(sub)) { changed = true; return ''; }
      const cut = sub.match(new RegExp(`\\s(?:no|without|bina|minus|except)\\s+(?!${SUGAR}\\b|bake\\b)`, 'i'));
      if (cut) { changed = true; return sub.slice(0, cut.index); }
      return sub;
    }).join('');
  });
  if (!changed) return raw;
  // Tidy the joins left behind ("two roti and " → "two roti").
  return out.join('').replace(/(?:\s+(?:and|aur|&|plus|te|اور)\s*|\s*\+\s*)+(?=\s*(?:[,;.،۔]|$))/gi, ' ').replace(/^\s*(?:and|aur|&|plus|te)\s+/i, '').replace(/\s*[,;]\s*(?=[,;]|$)/g, '').replace(/\s{2,}/g, ' ').trim();
}
/** The same food named twice in one breath with no number ("french toast khaya… tea french toast", QK's phone): the
 *  recogniser repeated it, so it's counted once. "do roti … ek roti aur" (a number each time) stays as said. */
const counted = it => /^(\d|ek|aik|ik|one|do|two|teen|three|char|four|aadh|half|dedh|dhai|wan)\b/.test(String(it.said || '').trim());
function once(r) {
  const seen = new Map(), items = [];
  for (const it of r.items) {
    const k = `${it.ref?.t}:${it.ref?.id}|${it.name}|${String(it.said || '').toLowerCase().split(/\s+/).filter(w => w && !FILLER.has(w) && !(w in NUM)).join(' ')}`, prev = seen.get(k); // same food words said again
    if (prev && !(counted(prev) && counted(it))) continue;
    seen.set(k, it); items.push(it);
  }
  return { ...r, items };
}
// "coke 2 cans" is "2 can coke", and "can" alone names no food: "(can)" in a dish's name had logged a second, sugary cola.
const CANS_AFTER = /(^|[,;]\s*|\b(?:and|aur|with)\s+)((?:(?!\b(?:and|aur|with)\b)[a-z ])+?)\s+(\d+|a|an|one|two|three|ek|aik|do|teen)\s+(?:cans?|tins?)\b(?=\s*(?:$|[,;.]|and\b|aur\b|with\b))/gi;
function parseMealOnce(text) {
  text = dietWords(text).replace(CANS_AFTER, '$1$3 can $2');
  // The iPhone's recogniser adds full stops and question marks ("keema khaya."): they are not part of any dish.
  text = String(text || '').replace(/[.?!।؟]+(\s|$)/g, ', ').replace(/[,\s]+$/, '')
    .replace(/\b(?:6|six|chhe|che)\s*-?\s*(?:inch|inches|inchi)\b/gi, 'sixinch').replace(/\b(?:12|twelve|barah)\s*-?\s*(?:inch|inches|inchi)\b|\bfoot ?long\b/gi, 'footlong');
  const ctx = placeContext(text);
  if (ctx) {
    const r = parseMealPlain(ctx.rest);
    const items = r.items.map(it => it.name?.includes(' · ') && !ctx.unknownPlace && !ctx.place ? it : atPlace(it, ctx));
    // Words the dish list doesn't know but the place's menu does ("krunch", "mcspicy", "twister"): their menu item.
    const unknown = ctx.place ? r.unknown.filter(u => { const it = menuItem(u, ctx.place); if (it) items.push(it); return !it; }) : r.unknown;
    // "2 burger king whopper": the amount said before the place's name counts the one food after it.
    if (ctx.amount && items.length === 1) items[0] = { ...items[0], opts: { ...items[0].opts, servings: (items[0].opts.servings || 1) * ctx.amount } };
    return { items, unknown, place: ctx.place?.name || ctx.unknownPlace || null, style: ctx.style };
  }
  return parseMealPlain(text);
}
let VOCAB = null;
/** Every word any dish name or alias uses. */
const vocab = () => VOCAB ||= new Set(DISHES.flatMap(d => norm(`${d.name} ${d.alias}`).split(' ')).filter(w => w.length > 1));
/** "2 chai pm maine ek roti khai hai ek keema" → ["2 chai pm maine", "ek roti khai hai", "ek keema"]. */
function splitAtAmounts(ph) {
  const w = norm(ph).split(' ').filter(Boolean), out = [];
  for (const x of w) { if ((NUM[x] != null && !['a', 'an'].includes(x) || /^\d+$/.test(x)) && out.length && out[out.length - 1].length) out.push([x]); else (out[out.length - 1] ||= (out.push([]), out[out.length - 1])).push(x); }
  return out.filter(p => p.length).map(p => p.join(' '));
}
/** One word that names a food exactly: a default ("chawal" → rice), a known way of saying it, or a dish's first name. */
function exactOne(w) {
  if (['french', 'frenchh'].includes(w)) return null; // "french" alone could be toast or fries: ask
  const key = Object.keys(DEFAULT).find(k => exact(w, k)); if (key) return [one(DEFAULT[key])];
  if (SAY[w]) { const r = match(words(SAY[w]), 3); if (r) return r; }
  const e = NOT_ALONE.includes(w) ? null : onlyName(w) || INDEX.find(x => exact(w, x.name[0]) && !headless(w, x)); if (e) return [one(e.d.id)];
  // Plurals and endings ("parathe", "samosay"): the near dish counts only if it starts the same way.
  const id = w.length >= 5 && standalone(w); return id && (DISH[id].name + ' ' + DISH[id].alias).toLowerCase().includes(w.slice(0, 5)) ? [one(id)] : null;
}
function segment(ph) {
  const tok = ph.split(/\s+/).filter(Boolean), items = [], unknown = []; let amount = null, miss = [];
  const flush = () => { if (miss.length) unknown.push(miss.join(' ')); miss = []; };
  for (let i = 0; i < tok.length;) {
    const w = tok[i];
    if (/^\d+(\.\d+)?$/.test(w) || (w in NUM && w !== 'a' && w !== 'an')) { amount = /^\d/.test(w) ? +w : NUM[w]; i++; continue; }
    if (FILLER.has(w) || w in UNIT || COUNT.has(w)) { i++; continue; }
    let hit = null, j = Math.min(tok.length, i + 4);
    for (; j > i; j--) { const qw = tok.slice(i, j).filter(x => !FILLER.has(x)); if (!qw.length || qw.some(x => x in NUM) || new Set(qw).size < qw.length) continue;
      // One word on its own must name the food exactly (a misheard "bhari" is not behari boti); two or more may be near.
      const r = qw.length === 1 ? exactOne(qw[0]) : match(qw, 3); if (r && r.length === 1) { hit = r[0]; break; } }
    if (!hit || (hit.ref.t === 'dish' && isFlavour(hit.ref.id, tok.slice(j)))) { miss.push(w); if (!hit) amount = null; i++; continue; } // a number belongs to the very next food
    flush();
    items.push({ ...hit, opts: { ...hit.opts, servings: (hit.opts.servings || 1) * (amount ?? 1) }, said: tok.slice(i, j).join(' ') });
    amount = null; i = j;
  }
  flush();
  return { items, unknown };
}
function parseMealPlain(text) {
  const items = [], unknown = [];
  for (const ph of splitMeal(text)) {
    const { amount, unit, words: qw, all } = readPhrase(ph);
    if (!qw.length) continue;
    // Carton juice ("ek dabba juice") is a different drink from a fresh glass, and brands differ a lot: ask, don't guess.
    if (all.includes('juice') && all.some(w => ['dabba', 'dabbay', 'dabbe', 'dibba', 'carton', 'tetra'].includes(w))) { unknown.push(all.join(' ')); continue; }
    // "garlic sauce" is the sauce, not garlic naan: when a food is named exactly by all the words said, including a
    // side word (sauce, chutney, achar…), that food wins over the shorter guess.
    const whole = all.length > qw.length ? strict(all)[0] : null;
    // "chilli sauce", "mango achar": a sauce or pickle we have no entry for comes back as "didn't catch", never as the
    // nearest dish that shares a word (chilli chicken, a mango).
    if (!whole && all.length > qw.length && CONDIMENT.has(all[all.length - 1])) { unknown.push(all.join(' ')); continue; }
    // Two amounts, each with its own food, in one part ("1 samosa 2 pakoray", "2 roti 1 katori daal"): each number goes
    // with the food after it, never one number for both (domaintrain food-log set, 2026-12-10).
    const amountParts = splitAtAmounts(ph);
    if (amountParts.length > 1 && amountParts.every(x => x.split(' ').some(w => !isNum(w) && !(w in UNIT) && !COUNT.has(w) && !FILLER.has(w) && !SIZE_TOKEN[w] && !['a', 'an', 'sawa', 'paune', 'pone'].includes(w)))) {
      const r = parseMealPlain(amountParts.join(', ')); items.push(...r.items); unknown.push(...r.unknown); continue;
    }
    let m = whole ? [one(whole.d.id)] : match(qw);
    if (!m) { const bare = qw.filter(w => !SIZE_WORDS.has(w)); if (bare.length && bare.length < qw.length) m = match(bare); }
    // One long breath with no "aur" or comma ("2 chai pm maine ek roti khai hai ek keema khaya", QK's phone,
    // 2026-11-30): split it where a new amount starts and read each part; then ignore words no dish uses (a misheard
    // "pi hain" → "PM" shouldn't lose the roti and keema next to it).
    if (!m && !ph.includes(', ')) {
      const parts = splitAtAmounts(ph);
      if (parts.length > 1) { const r = parseMealPlain(parts.join(', ')); items.push(...r.items); unknown.push(...r.unknown); continue; }
    }
    // A menu read out in one go, with no "aur" or commas ("french toast parathe lassi namkeen lassi chai", QK's phone,
    // 2026-11-30): read it left to right, longest known food first; a number goes with the food after it.
    if (!m) { const r = segment(ph); if (r.items.length) { items.push(...r.items); unknown.push(...r.unknown); continue; } }
    if (!m) { const known = qw.filter(w => vocab().has(w) || NUM[w] != null); if (known.length && known.length < qw.length) m = match(known); }
    if (!m) { unknown.push(qw.join(' ')); continue; }
    const share = m.length > 1 && unit && UNIT[unit] ? 1 / m.length : 1; // "ek plate cholay chawal": the plate is shared
    m.forEach((it, i) => {
      const d = DISH[it.ref.id], amt = share < 1 ? amount * share : i === 0 ? amount : 1; // "2 halwa puri": the number goes with the first
      let servings = amt;
      if (unit && ['liter', 'litre', 'l', 'ml', 'g', 'gm', 'gram', 'grams', 'kg'].includes(unit)) servings = Math.round(amt * UNIT[unit] / d.cooked * 4) / 4;
      else if (PACK[d.id] && (!unit || unit === 'piece') && amt >= 2) servings = Math.round(amt / PACK[d.id] * 100) / 100; // "4 nuggets" = 4 of a 6-piece box
      // A container: convert by weight to this dish's serving ("ek katori dahi" = 200 g of a 150 g serving).
      else if (unit && UNIT[unit] && unit !== d.serve && ['katori', 'bowl', 'plate', 'cup', 'glass', 'portion'].includes(d.serve) && UNIT[unit] !== d.cooked) {
        servings = Math.max(0.5, Math.round(amt * UNIT[unit] / d.cooked * 2) / 2);
      }
      // "ek mutthi chane" is a handful of roasted chana, not a katori of cholay.
      if (it.ref.id === 'cholay' && ['mutthi', 'muthi', 'mutthee', 'handful'].includes(unit) && DISH.roasted_chana) { items.push({ ref: { t: 'dish', id: 'roasted_chana' }, opts: { servings: amt }, name: DISH.roasted_chana.name, said: ph }); return; }
      // 23 Dec 2026 (audit item 6, master12-f F02/F03): a weight the person said is kept as that weight. Before, it was
      // rounded to quarter servings, so "45 g biryani" was saved as 87.5 g and "300 g" as 262.5 g. The estimator already
      // takes grams (js/nutrition.js); a weight is never turned into servings here.
      const WEIGHT = ['g', 'gm', 'gms', 'gram', 'grams', 'kg', 'kilo', 'kilos'];
      if (unit && WEIGHT.includes(unit) && amt > 0 && d.cooked > 0) {
        const grams = Math.round(amt * UNIT[unit] * 10) / 10;
        if (grams / d.cooked > 20) { unknown.push(ph); return; }
        const { servings: _s, ...rest } = it.opts || {};
        items.push({ ...it, opts: { ...rest, grams }, said: ph }); return;
      }
      // Nothing, or an amount no one eats in one sitting ("100 roti" is a typo): leave it for the person to check.
      // 23 Dec 2026 (master brief 12F): a weight or volume the person said ("40g biryani") that rounds to no serving
      // was dropped without a word. It now comes back as "didn't catch", so the person sets the amount; nothing is guessed.
      if (!(servings > 0)) { if (amt > 0 && unit && ['liter', 'litre', 'l', 'ml', 'g', 'gm', 'gram', 'grams', 'kg'].includes(unit)) unknown.push(ph); return; }
      if (servings > 20) { unknown.push(ph); return; }
      items.push({ ...it, opts: { ...it.opts, servings: (it.opts.servings || 1) * servings }, said: ph });
    });
  }
  return { items, unknown };
}

/** True when the search box text looks like a whole meal rather than one food. */
// Also a meal: two or more foods said one after another with no number or "aur" ("nihari paratha pancakes chai",
// QK's phone 2026-11-30: the list was read right, but the screen searched it as one dish and said "no match").
// A number in words needs its own space before the unit: "hot dog" is not "hot, do (two) g" (30 Dec 2026).
const AMOUNT_AFTER = /[a-z]\s+(\d+(\.\d+)?\s*|(half|aadhi|aadha|ek|aik|do|one|two|three)\s+)(plates?|bowls?|cups?|glass(es)?|katori|pieces?|slices?|g|gm|grams?|kg|kilo|ml|cans?)\b/, GLUED = /^\s*\d+(\.\d+)?(g|gm|kg|ml)\b/;
// Only when the foods found carry every word typed: "protein bar 60 g" is a packaged food to search for, not a plate.
const saysIt = text => {
  const { items, unknown } = parseMeal(text), has = items.map(i => (i.name?.includes(' · ') ? '' : norm(`${DISH[i.ref.id]?.name || i.name} ${DISH[i.ref.id]?.alias || ''}`))).join(' ');
  return items.length > 0 && !unknown.length && norm(text).split(' ').every(w => !/[a-z]/.test(w) || w in NUM || w in UNIT || /^(half|aadhi|aadha|plates|bowls|pieces?|slices?|can|cans)$/.test(w) || FILLER.has(w) || has.includes(w));
};
/**
 * The one everyday food a whole search names ("daal", "coke", "white rice"), or null: what the voice reader takes it to mean leads
 * the typed list too. Every word typed must be in that food's own names; a restaurant's item is never chosen here.
 */
export function wholeFood(text) {
  if (!String(text || '').trim() || /\d/.test(text)) return null;
  const { items } = parseMeal(text), it = items.length === 1 ? items[0] : null;
  return it?.ref.t === 'dish' && (it.opts?.servings || 1) === 1 && !DISH[it.ref.id]?.chain && saysIt(text) ? it.ref.id : null;
}
export const looksLikeMeal = text => {
  if (/[\u0900-\u097F]/.test(text || '')) text = hindiToRoman(text);
  return splitMeal(text).length > 1 || /^\s*(\d|ek|aik|do|teen|char|aadh|half|dedh|dhai|sawa|paune|one|two|three|a couple)\b/i.test(norm(text))
    // An amount said after the food ("chicken biryani 1 plate", "daal half bowl"), 30 Dec 2026.
    || ((AMOUNT_AFTER.test(norm(text)) || GLUED.test(String(text || '').toLowerCase())) && saysIt(text))
    || (norm(text).split(' ').length >= 2 && parseMeal(text).items.length >= 2);
};

/** Speech recognisers return a few guesses ("do roti aur karahi" / "the roti or karahi"); keep the one we understand best. */
export function bestTranscript(alternatives) {
  let best = alternatives[0] || '', bestScore = -Infinity;
  for (const [i, t] of alternatives.entries()) {
    const r = parseMeal(t), score = r.items.length * 2 - r.unknown.length * 3 - i * 0.1;
    if (score > bestScore) { best = t; bestScore = score; }
  }
  return best;
}

/* ---------- "Take out the sweet lassi" ----------
   QK's phone, 2026-11-30: he said "take out sweet lassi" and the app logged another sweet lassi. A request to remove
   is read first; the foods named are taken off today's log instead of added. */
const REMOVE = /\b(take (it )?out|take off|remove|delete|cancel|undo|scratch( that)?|hata ?(o|do|dein|den|dena|dijiye)?|nikal ?(o|do|dein|den|dijiye)?|mita ?(o|do|dein)?|minus|i did ?n['’]?t (have|eat|drink)|nahi (khaya|khayi|khai|piya|pi|li|liya))\b/i;
const REMOVE_FILLER = /\b(the|wala|wali|walay|from|today|aaj|my|log|list|woh|wo|yeh|ye|please|plz|okay|ok|actually|na|ko|se|bhi)\b/gi;
/** null, or { items, add } : what to take out ("take out sweet lassi", "sweet lassi hata do"), and, for a correction
 *  ("I didn't eat beef keema, I ate chicken keema", "beef keema nahi, chicken keema khaya"), what to log instead. */
export function removeRequest(text) {
  if (notFood(text)) return null;
  const t = String(text || '');
  if (!REMOVE.test(t) && !/\bnot\b|\bnahi\b|\bnahin\b/i.test(t)) return null;
  // Split into clauses; the one with the "remove / didn't / nahi" words is taken out, the others are added.
  const clauses = t.split(/[,.;]|\s+(?:but|balke|bulki|balki|instead|actually|i ate|i had|maine|mainne)\s+/i).map(x => x.trim()).filter(Boolean);
  const neg = c => REMOVE.test(c) || /\b(not|nahi|nahin)\b/i.test(c);
  const out = clauses.filter(neg), keep = clauses.filter(c => !neg(c));
  if (!out.length) return null;
  const clean = c => c.replace(REMOVE, ' ').replace(/\b(not|nahi|nahin)\b/gi, ' ').replace(REMOVE_FILLER, ' ');
  const r = parseMeal(out.map(clean).join(', '));
  if (!r.items.length && !REMOVE.test(t)) return null; // "not hungry" etc.
  const add = keep.length ? parseMeal(keep.join(', ')).items : [];
  return { items: r.items, unknown: r.unknown, add, explicit: REMOVE.test(t) };
}

/**
 * Speech said once but written twice ("pai pai, pai", "coca, coca"): when the iPhone re-hears the same words after a
 * pause or a tap it can add them again (QK's phone, 2026-12-06). A word or phrase (up to 4 words) straight after the
 * same one is dropped; the commas between them don't count. Numbers are kept ("2 2 roti" is left to the reader).
 */
export function collapseRepeats(text) {
  const tok = String(text || '').split(/\s+/).filter(Boolean), key = t => { const w = t.toLowerCase().replace(/[^\p{L}\p{N}]/gu, ''); return SOUNDS[w] ?? w; };
  const out = [];
  for (const t of tok) {
    out.push(t);
    for (let n = Math.min(4, Math.floor(out.length / 2)); n >= 1; n--) {
      const a = out.slice(-2 * n, -n).map(key), b = out.slice(-n).map(key);
      if (a.every((x, i) => x && x === b[i]) && !b.every(x => /^\d+$/.test(x))) {
        const keep = out.splice(-n); // drop the repeat, but keep a comma it ended with
        if (/,$/.test(keep[keep.length - 1]) && !/,$/.test(out[out.length - 1])) out[out.length - 1] += ',';
        break;
      }
    }
  }
  return out.join(' ').replace(/,\s*$/, '');
}

// For the English voice tiers (js/voicetier.js): the exact dish lookup, the bare-word defaults and the everyday words.
export { strict as strictDishes, DEFAULT as DEFAULT_DISH, SAY as SAY_DISH, words as dishWords };
