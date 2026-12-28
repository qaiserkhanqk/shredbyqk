// "Tell QK what you like to eat": a voice note or a typed message becomes the diet plan's answers
// (js/dietplan.js DEFAULT_ANSWERS shape), so the plan is built from the client's own words.
//   "I like desi food, paratha and eggs in the morning, chicken karahi, daal, no beef, 3 meals"
//   "subah anda paratha, dopehar ko chawal aur daal, beef nahi khata, doodh se allergy"
// English, Roman Urdu and Urdu script. Pure; tested by tests/dietvoice.test.mjs.
import { DEFAULT_ANSWERS, LIKES } from './dietplan.js';

// Each chip in the plan form, and the words people use for it.
const WORDS = {
  paratha: /paratha|parata|parontha|پراٹھا/, eggs: /\beggs?\b|omelette?|anda|anday|ande|انڈ[ےا]/, roti: /\broti|chapati|chapatti|phulka|روٹی/,
  bread: /\bbread|toast|double ?roti|ڈبل روٹی/, peanutButter: /peanut ?butter/, chai: /\bchai\b|\btea\b|چائے/, oats: /\boats|oatmeal|daliya|دلیہ/,
  cornflakes: /cereal|corn ?flakes|cornflakes/, greekYogurt: /greek yog(h)?urt/, chanaChaat: /chana chaat|chaat/, lassi: /lassi|لسی/,
  chicken: /chicken|murgh|murgi|مرغ|چکن/, bbq: /\bbbq\b|tikka|boti|barbecue|tandoori|تکہ/, karahi: /karahi|karhai|kadai|کڑاہی/,
  chickenSalan: /salan|shorba|سالن/, kebabs: /kebab|kabab|seekh|shami|کباب/, qeema: /qeema|keema|kheema|قیمہ/,
  beef: /\bbeef|bara gosht|gaye ka gosht|بیف/, mutton: /mutton|bakra|goat|lamb|مٹن/, fish: /\bfish|machli|machhli|مچھلی/,
  daal: /\bdaal|\bdal\b|lentils?|دال/, cholay: /cholay|chole|chickpeas?|chanay|\bchan[ae]\b|چنے/, rajma: /rajma|lobia|lobhia|lobiya|black[- ]?eyed|kidney beans?|beans? curry|راجما|لوبیا/, sweet: /\bsweets?\b|mithai|meetha|meethi|\bmitha\b|\bmithi\b|dessert|kheer|gulab jamun|halwa|ras ?malai|barfi|میٹھا|مٹھائی/, sabzi: /sabzi|sabji|vegetables?|veggies|سبزی/,
  paneer: /paneer|cottage cheese/, rice: /\brice|chawal|chawal|چاول/, biryani: /biryani|pulao|biriyani|بریانی|پلاؤ/,
  salad: /salad|سلاد/, dahi: /\bdahi|raita|yog(h)?urt|دہی/, fruit: /fruit|phal|banana|kela|apple|seb|guava|amrood|dates|khajoor|پھل/,
  nuts: /\bnuts|almonds?|badam|dry ?fruit|walnuts?|akhrot|بادام/, whey: /whey|protein shake|shake/,
};
// "no beef", "beef nahi", "don't like fish", "not a fan of daal", "بیف نہیں"
// Before the food: English ("no beef", "don't like fish"). After it: Urdu ("beef nahi", "ande pasand nahi"). An Urdu "nahi"
// never reaches forward into the next clause ("ande pasand nahi hain, chicken pasand hai": chicken is liked).
const NOT = '(?:no|not|never|without|don\'?t (?:eat|like|want)|dont (?:eat|like|want|is|it|eet|eat)|do not (?:eat|like)|not a fan of|hate|avoid)';
const negated = (text, re) => {
  const src = re.source;
  return new RegExp(`${NOT}\\s+(?:\\w+\\s+){0,2}(?:${src})|(?:${src})\\s*(?:\\w+\\s+){0,2}(?:nahi|nahin|na|نہیں|se allergy|allergy)`, 'i').test(text);
};

/**
 * What the client said, as diet plan answers.
 * @returns {{answers: object, heard: string[]}} the answers (on top of the defaults) and what QK understood, in plain words
 */
/** "I am vegan" / "plant-based": 'vegan'. "Not vegan" or "I used to be vegan" is not a diet. Else null. */
export function dietIn(text) {
  const t = String(text || '').toLowerCase();
  return /\b(?:vegan|plant[- ]based)\b|ویگن|वीगन/.test(t) && !/\b(?:not|no longer|used to be|was|n'?t)\s+(?:a\s+)?vegan\b/.test(t) ? 'vegan' : null;
}
/* Allergies and intolerances (13 Dec 2026 review, food.md F1). A food word on its own is not an allergy ("میں دودھ پیتا
 * ہوں", "I drink milk"); it counts only with an allergy or intolerance word next to it, or a clear "can't have / no X"
 * for the plan. "I am not allergic to dairy" and "mujhe doodh se allergy nahi" add nothing. A statement about one meal
 * ("I ate two rotis and no eggs") is not a lasting exclusion. Tags are the plan's (js/dietplan.js AVOID). */
const ALLERGEN = {
  dairy: /\b(?:dairy|milk|lactose|doodh|dudh|cheese|paneer|dahi|yog(?:h)?urt|whey|casein)\b|دودھ|ڈیری|दूध/,
  gluten: /\b(?:gluten|wheat|wat|weet|atta|gandum|maida)\b|گندم|आटा|गेहूं/,
  peanut: /\b(?:peanuts?|groundnuts?|moong ?phali|mung ?phali|mungfali|moongfali)\b|مونگ ?پھلی/,
  nuts: /\b(?:nuts?|tree ?nuts?|almonds?|bada?am|cashews?|kaju|kajoo|walnuts?|akhroo?t|pistachios?|pista|hazelnuts?|pine ?nuts?|chilgh?oza|shinay)\b|بادام|کاجو|اخروٹ|پستہ|میوہ|چلغوزہ/,
  egg: /\b(?:eggs?|anda|anday|ande|anday|andey)\b|انڈ[ےا]/,
  fish: /\b(?:fish|machli|machhli|seafood)\b|مچھلی/,
  shellfish: /\b(?:shellfish|shell ?fish|prawns?|shrimps?|jhinga|crabs?|lobsters?|squid|seafood)\b|جھینگ/,
  sesame: /\b(?:sesame|til|tahini)\b|تل/,
  soy: /\b(?:soy|soya|soybeans?|tofu)\b|سویا/,
};
// Words that make a food word an allergy or intolerance, in English, Roman Urdu, Urdu and Hindi (via translit).
const ALLERGY_WORD = /allerg|alerg|elarj|elerj|intoleran|sensitiv|anaphyla|celiac|coeliac|\bepipen\b|reaction|الرج|ایلرج|حساسیت|ہضم نہیں|हज़म नहीं|एलर्जी/;
// Inherently a condition, no allergy word needed: "lactose intolerant", "gluten free", "celiac".
// "Gluten" said at all in a food message is a rule (people don't ask for gluten), as it was before the review.
const CONDITION = { dairy: /lactose|لیکٹوز/, gluten: /\bgluten\b|\bceliac|\bcoeliac|گلوٹین/ };
const FINE = /\b(?:is|are)?\s*(?:fine|ok|okay|no problem)\b|\bthik hai\b|\btheek hai\b/;
// "not allergic", "no allergies", "don't have a nut allergy", "allergy nahi hai", "الرجی نہیں".
const NOT_ALLERGIC = /\b(?:not|no|never|isn'?t|aren'?t|don'?t have (?:an?|any)?|do not have (?:an?|any)?|without)\s+(?:\w+\s+){0,2}(?:allerg|intoleran|sensitiv)|(?:allerg\w*|intoleran\w*)\s+(?:\w+\s+){0,1}(?:nahi|nahin|nai|na)\b|(?:الرج|ایلرج)\S*\s+(?:\S+\s+)?نہیں|एलर्जी नहीं/;
// "I can't have wheat", "doodh nahi pi sakta", "no peanuts in my plan": a plain "can't have" for the plan.
const CANT = /\b(?:can'?t|cannot|can not|must not|mustn'?t|not allowed to|shouldn'?t)\s+(?:eat|have|drink|take|digest)\b|nahi (?:kha|pi|pee) (?:sakta|sakti|sakte)|نہیں (?:کھا|پی) سک/;
// One meal, not a lasting rule: "I ate two rotis and no eggs", "aaj ande nahi khaye".
const ONE_MEAL = /\b(?:ate|had|eaten|have eaten|drank|khaya|khayi|khaye|khai|piya|pi li|today|aaj|this morning|for (?:breakfast|lunch|dinner))\b|کھایا|کھائی|کھائے|پیا|آج/;

/** Split into clauses so "nuts are fine but I'm allergic to peanuts" reads each part on its own. */
const clauses = t => t.split(/[.;!?،۔]|,|\bbut\b|\blekin\b|\bmagar\b|\bhowever\b|لیکن|مگر/).map(x => x.trim()).filter(Boolean);
/** Allergies and intolerances said in a sentence: plan tags ('dairy', 'gluten', 'nuts', 'peanut', 'egg', 'fish',
 *  'shellfish', 'sesame', 'soy'). Only what was clearly said; a negated statement adds nothing. */
export function allergiesIn(text) {
  const av = new Set();
  for (const c of clauses(String(text || '').toLowerCase().replace(/\s+/g, ' '))) {
    if (NOT_ALLERGIC.test(c)) continue; // "I'm not allergic to dairy"
    const allergy = ALLERGY_WORD.test(c), cant = CANT.test(c), meal = ONE_MEAL.test(c) && !allergy && !cant;
    for (const [tag, re] of Object.entries(ALLERGEN)) {
      if (!re.test(c)) continue;
      if (allergy || cant) { av.add(tag); continue; }
      // No allergy word: only a plain "no X" / "X nahi" for the plan, never a statement about one meal.
      if (!meal && new RegExp(`\\b(?:no|without|avoid)\\s+(?:\\w+\\s+){0,1}(?:${re.source})|(?:${re.source})\\s*(?:\\S+\\s+){0,1}(?:nahi|nahin|نہیں)`).test(c)) av.add(tag);
    }
    for (const [tag, re] of Object.entries(CONDITION)) if (re.test(c) && !FINE.test(c)) av.add(tag);
  }
  return [...av];
}
/** Whole kinds of food they said no to ("I don't like chicken" = no chicken dish at all): plan tags. */
export function kindsRefused(text) {
  const t = String(text || '').toLowerCase().replace(/\s+/g, ' ');
  return ['chicken', 'fish', 'beef', 'mutton', 'eggs'].filter(k => WORDS[k] && negated(t, WORDS[k])).map(k => (k === 'eggs' ? 'egg' : k));
}
export function prefsFromText(text) {
  const t = String(text || '').toLowerCase().replace(/\s+/g, ' ');
  const a = structuredClone(DEFAULT_ANSWERS), heard = [];
  // What they eat at all
  // Vegan first: no meat, fish, eggs, dairy or honey (13 Dec 2026 review, food.md F1: "I am vegan" was ignored). "Not vegan"
  // or "I used to be vegan" is not a diet.
  if (dietIn(t) === 'vegan') a.diet = 'vegan';
  else if (/vegetarian|veggie|veg only|sabzi khor|گوشت نہیں/.test(t) || /\bno meat\b|meat nahi|gosht nahi/.test(t)) a.diet = /eggs? (?:is |are )?(?:fine|ok|okay)|eat eggs|anday kha|but eggs|with eggs|plus eggs/.test(t) ? 'eggetarian' : 'veg';
  else if (/(only|just) chicken (and|&) fish|chicken (and|&) fish only|no red meat|red meat nahi/.test(t)) a.diet = 'whitemeat';
  else if (negated(t, WORDS.beef)) a.diet = 'nobeef';
  if (a.diet !== 'all') heard.push({ nobeef: 'no beef', whitemeat: 'chicken and fish only', eggetarian: 'vegetarian, eggs are fine', veg: 'vegetarian', vegan: 'vegan: no meat, fish, eggs, dairy or honey' }[a.diet]);
  // Allergies and foods they can't have
  const av = new Set(allergiesIn(t));
  a.avoid = [...av]; if (av.size) heard.push(`can't have: ${[...av].join(', ')}`);
  // Cuisine, not where they shop: "I want Pakistani food, not Indian" (the plan is desi already; this is said back so
  // they know it was heard).
  if (/\b(pakistani|desi)\s+(food|khana|foods|plan|dishes)\b|\bpakistani\b/.test(t)) heard.push('Pakistani (desi) food');
  // Where they shop and budget
  if (/\b(pakistan|karachi|lahore|islamabad|rawalpindi|peshawar|faisalabad|multan|quetta|sialkot|hyderabad)\b|پاکستان/.test(t)) { a.where = 'pk'; heard.push('shopping in Pakistan'); }
  else if (/\b(dubai|abu dhabi|sharjah|ajman|uae|emirates|al ain)\b/.test(t)) { a.where = 'ae'; heard.push('shopping in the UAE'); }
  if (/\b(budget|cheap|affordable|afford|sasta|sasti|saste|mehnga|mehenga|expensive|low cost|student|tight on money|paisay kam|paise kam)\b|سستا|مہنگا/.test(t)) { a.budget = 'tight'; heard.push('keep it affordable'); }
  // Meals a day
  const m = t.match(/\b([2-6]|two|three|four|five|do|teen|char|paanch)\s*(?:meals?|times? a day|baar|waqt)/);
  if (m) { const n = { two: 3, do: 3, three: 3, teen: 3, four: 4, char: 4, five: 5, paanch: 5 }[m[1]] ?? Math.min(5, Math.max(3, +m[1])); a.meals = n; heard.push(`${n} meals a day`); }
  // Foods they like, per meal; anything they said no to comes out
  const said = Object.keys(WORDS).filter(k => WORDS[k].test(t) && !negated(t, WORDS[k]));
  const refused = Object.keys(WORDS).filter(k => negated(t, WORDS[k]));
  // "I don't like chicken" means no chicken dish at all (karahi, tikka, boti), not just the plain chicken pick
  // (QK's phone, 2026-11-30: chicken tikka still came at lunch).
  a.noTags = kindsRefused(t);
  for (const kind of Object.keys(LIKES)) {
    const mine = LIKES[kind].filter(id => said.includes(id));
    // Two or more for this meal: use theirs. One: add it to the usual picks. None: the usual picks.
    let list = mine.length >= 2 ? mine : [...new Set([...mine, ...a.likes[kind]])];
    list = list.filter(id => !refused.includes(id) && !(a.diet === 'nobeef' && id === 'beef') && !(['veg', 'eggetarian', 'vegan'].includes(a.diet) && ['chicken', 'bbq', 'karahi', 'chickenSalan', 'kebabs', 'qeema', 'beef', 'mutton', 'fish', 'salmon'].includes(id)) && !(a.diet === 'whitemeat' && ['beef', 'mutton', 'qeema'].includes(id)) && !(av.has('egg') && id === 'eggs') && !(av.has('dairy') && ['greekYogurt', 'lassi', 'dahi', 'paneer'].includes(id)) && !(av.has('nuts') && ['nuts', 'peanutButter'].includes(id)));
    if (list.length < 2) list = [...new Set([...list, ...(kind === 'main' ? ['daal', 'sabzi', 'rice', 'roti'] : kind === 'breakfast' ? ['roti', 'oats', 'chai'] : ['fruit'])])];
    a.likes[kind] = list;
  }
  const likedNames = said.filter(k => !refused.includes(k));
  a.prefer = likedNames; // named foods lead the plan (dietplan.js)
  if (likedNames.length) heard.push(`likes: ${likedNames.join(', ')}`);
  const refusedNames = refused.filter(k => k !== 'beef' || a.diet !== 'nobeef');
  if (refusedNames.length) heard.push(`not: ${refusedNames.join(', ')}`);
  return { answers: a, heard };
}

/** Foods the client says they don't eat or like ("I don't like daal", "fish nahi", "no mutton"): plan food ids. */
import { FOODS, LIKE_FOODS } from './dietplan.js';
export function refusedFoods(text) {
  const t = String(text || '').toLowerCase().replace(/\s+/g, ' ');
  const ids = new Set();
  for (const k of Object.keys(WORDS)) if (negated(t, WORDS[k])) for (const id of (LIKE_FOODS[k] || [k])) if (FOODS[id]) ids.add(id);
  return [...ids].map(id => ({ id, key: `${FOODS[id].ref.t}:${FOODS[id].ref.id}`, name: FOODS[id].name }));
}
/** "I don't like…" / "…nahi pasand": a message that tells QK what not to suggest. */
export const saysDislike = text => /lactose|gluten|allerg|intoleran|celiac|coeliac|\bvegan\b|plant[- ]based|الرج|ایلرج|ہضم نہیں|ویگن|एलर्जी|\b(don'?t|dont|do not|never) (like|eat|want)|\bhate\b|\bnot a fan\b|nahi pasand|pasand nahi|nahi khata|nahi khati|نہیں کھاتا|پسند نہیں|पसंद नहीं|नहीं खाता/i.test(String(text || ''));
