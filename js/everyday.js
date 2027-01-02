// Everyday words that aren't food, and the words every food in the app is named by (QK's phone test, 2026-12-10,
// item 11). Shared by the meal reader (js/foodtext.js) and the voice clean-up (js/foodvoicematch.js):
//  - a sentence with no food word in it and two or more everyday words ("remind me to drink water", "the weather is
//    really hot", "میں تھک گیا ہوں") is not a meal, so it is never read as one;
//  - everyday words are never respelt into a food.
// Pure data and logic, unit tested in tests/foodvoice.test.mjs.
import { DISHES } from './nutrition.js';
import { PLACES } from './menus.js';
import { notFood } from './not-food.js';

// English and Roman Urdu. Some are also food words ("hot", "cold", "drink", "water", "protein"): those count as food
// when the food list uses them, so "ek cold drink" and "hot dog" are still meals.
export const EVERYDAY = new Set(('the a an and or but to of in on at for from with by is are was were be been am i me my mine you your he she it we they them our ' +
  'this that these those what which who how when where why there here have has had do does did done not no yes ok okay please thank thanks ' +
  'today tomorrow yesterday now later morning evening night day week time minutes minute hours hour after before last next again very really just ' +
  'went go going gone come came get got make made take took give gave want need like love feel felt think know see saw look show open start stop set log ' +
  'call remind tell ask help work office home gym walk run sleep slept water drink weather hot cold good bad many much more less some all any every ' +
  'mother father brother sister friend friends coach target weight steps workout camera progress protein little bit lot badly well meeting timer ' +
  'hai hain tha thi the ho hoon hun raha rahi rahe kar karo karna karunga kya kyun kab kahan yahan wahan mera meri mere tera teri aap tum main mein ' +
  'mujhe tujhe hum humne unhe usne woh yeh ye kal aaj parson abhi phir bhi sirf bohat bahut zyada kam thoda thodi neend dard sar pet ' +
  'bhai yaar jana jaana aana gaya gaye gayi gae aaya aayi ghar dost doston bahar andar upar neeche saath sath liye wala wali ' +
  'barish mausam garmi sardi thak thaka thaki thakan wazan kitna kitni jaldi der haal theek acha achha accha nahi nahin haan ji ' +
  // More everyday English: verbs, things and places that come up in talk to a coach, not in a meal.
  'new old buy sell pay send read write play music song phone book doctor appointment school shop shopping car bus traffic road ' +
  'lights light turn off far near long short fast slow hard easy late early busy free tired happy sad angry sick stiff pain sore ' +
  'back neck shoulder leg legs arm arms head knee knees foot feet hand hands chest body muscle muscles training exercise exercises ' +
  'run ran running walked walking swim cycling stretch rest break holiday weekend month year birthday party wedding meet ' +
  'need needs needed should could would can cant will wont must might maybe also only still even never always often sometimes ' +
  'kids children wife husband son daughter family boss team people someone everyone nothing something everything ' +
  // More everyday Roman Urdu.
  'pani chahie chahiye chahye uthna utha uthi soya soyi sona sone jaag kaam naukri school bachay bachon bachche ammi abbu ' +
  'mushkil asaan phone gaari gari rasta raste dukan bazaar paise paisa kapray kapde joote jootay').split(/\s+/));
// Urdu script.
export const EVERYDAY_URDU = new Set(('میں ہوں ہے ہیں تھا تھی تھے گیا گئی گئے رہا رہی رہے کر کرنا کیا کب کہاں یہاں وہاں میرا میری میرے مجھے ہم آپ تم وہ یہ ' +
  'کو سے پر نے نہیں بھی اور تو جو کہ لیے ساتھ بہت کچھ سب اب پھر ابھی صبح شام رات دن ہفتہ بچے بچوں اسکول اسکول کام نوکری فون گاڑی پانی چاہیے ' +
  'آج کل نیند درد موسم اچھا اچھی جانا جا آ جم دفتر تھک ٹانگ سر پیٹ گھر دوست باہر بارش وزن کتنا ٹائم بات').split(' '));

/** Every word of every food name, alias, menu item and chain, with how often it names a food (dish names count most). */
let WORDS = null;
// 27 Dec 2026: words that only join or count inside a new dish's name ("chawal ke aatay ki roti", "teen daal", "chawran ji
// mani"). They name no food, so they never turn everyday talk ("doston ke saath bahar gaye the") into a meal.
const JOINS = new Set(['ke', 'ji', 'di', 'wali', 'walay', 'teen', 'char', 'chaar', 'pura', 'dam', 'blood', 'wild', 'bottle']);
const split = s => String(s || '').toLowerCase().replace(/\(.*?\)/g, ' ').replace(/['’]/g, '').split(/[^a-z]+/).filter(w => w.length >= 2);
export function foodWords() {
  if (WORDS) return WORDS;
  WORDS = new Map();
  const add = (s, n) => { for (const w of split(s)) if (!JOINS.has(w)) WORDS.set(w, (WORDS.get(w) || 0) + n); };
  for (const d of DISHES) { add(d.name, 5); add(d.alias, 3); }
  for (const p of PLACES) { add(p.name, p.type === 'Chain' ? 2 : 1); for (const it of p.items || []) add(it.name, 1); }
  return WORDS;
}

/**
 * True when the text is everyday talk, not a meal: no word that names a food (other than words that are also
 * everyday, like "hot" or "drink"), and at least two everyday words that never name a food.
 */
// "parathe", "samosay", "kebabs": a spoken plural of a food is still a food.
function plural(w, F) {
  if (w.length < 4) return false;
  const stem = w.replace(/(es|s|e|ay|ain|en)$/, '');
  return stem !== w && (F.has(stem) || F.has(stem + 'a') || F.has(stem + 'e'));
}

export function chatter(text) {
  if (notFood(text)) return true;
  const t = String(text || '').toLowerCase(), F = foodWords();
  const urdu = t.match(/[؀-ۿ]+/g) || [], latin = t.match(/[a-z]+/g) || [];
  if (/\d/.test(t)) return false; // "2 ..." is an amount: let the meal reader decide
  let food = 0, talk = 0;
  for (const w of latin) {
    if ((F.has(w) || plural(w, F)) && !EVERYDAY.has(w)) food++;
    else if (EVERYDAY.has(w) && !F.has(w)) talk++;
  }
  for (const w of urdu) { if (EVERYDAY_URDU.has(w)) talk++; else food++; } // an Urdu word we don't know may be a food
  return food === 0 && talk >= 2;
}
