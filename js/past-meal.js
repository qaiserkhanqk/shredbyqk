// "Kal dinner mein 2 roti aur chicken karahi thi, oil ka pata nahi." A meal on an earlier day, told in the chat (27 Dec 2026).
// The phone reads it by itself: which day (on this phone's own clock), which meal, which foods, and what was NOT said.
// Nothing is logged and no calories are given, because an amount or the oil may be missing. It asks one short question,
// then points to that day in Food. Pure: no network, no storage, the clock is handed in. tests/ai-journeys.test.mjs.
import { localDay, addDay } from './local-day.js';
import { notFood } from './not-food.js';

const DAY = [[/\b(?:day before yesterday|parson)\b|پرسوں/i, 2], [/\b(?:yesterday|last night|kal(?: raat)?)\b|کل/i, 1]];
const MEAL = [['Breakfast', /\b(?:breakfast|nashta|naashta)\b|ناشت/i], ['Lunch', /\b(?:lunch|dopahar)\b|دوپہر/i], ['Dinner', /\b(?:dinner|supper|last night|raat|iftar)\b|رات|ڈنر/i], ['Snack', /\b(?:snack|chai time)\b/i]];
const PAST = /\b(?:had|ate|was|were|eaten|tha|thi|the|thay|khaya|khayi|khaye|kha(?:li|liya)?)\b|کھای|کھائ|تھا|تھی|تھے/i; // "kal" is also tomorrow: only a sentence in the past counts
const FUTURE = /\b(?:will|tomorrow|going to|karunga|karungi|khaunga|khaungi|khayenge|hoga|hogi|plan)\b/i;
const NOT_KNOWN = /\b(?:don'?t know|not sure|no idea|unsure|pata nahi|pata nahin|maloom nahi|yaad nahi|nahi pata)\b|پتا نہیں|پتہ نہیں|معلوم نہیں|یاد نہیں/i;
const OIL = /\b(?:oil|ghee|butter|tel|makhan)\b|تیل|گھی/i;
const SIZE = /\b(?:\d+(?:\.\d+)?|half|aadha|aadhi|quarter|one|two|three|ek|aik|do|teen|small|medium|large|big|chhot[aie]|bar[aie]|plate|katori|bowl|cup|glass|piece|serving)\b/i;

/**
 * → null, or { key, daysAgo, meal, foods: [{ name, amount|null }], oil: 'unknown'|null, missing: [names with no amount], ask }.
 * parse: the app's own food reader (js/foodtext.js parseMeal).
 */
export function pastMealOf(text, { now = Date.now(), parse }) {
  const t = String(text || '').trim(); if (!t || t.length > 300 || typeof parse !== 'function' || notFood(t)) return null;
  const day = DAY.find(([re]) => re.test(t)), meal = MEAL.find(([, re]) => re.test(t));
  if (!day || !PAST.test(t) || FUTURE.test(t) || /\?|؟/.test(t)) return null;
  const parts = t.split(/[,،.;۔]+/).map(s => s.trim()).filter(Boolean), oil = parts.some(p => OIL.test(p) && NOT_KNOWN.test(p)) ? 'unknown' : null;
  // Only the parts that name food are read: "oil ka pata nahi" says something is missing, it is not a food.
  const said = parts.filter(p => !NOT_KNOWN.test(p)).join(', '); if (!said) return null;
  let r; try { r = parse(said); } catch { return null; }
  if (!r?.items?.length || r.rule || r.negated) return null;
  const foods = r.items.map(it => { const near = String(it.said || ''), n = /(\d+(?:\.\d+)?)/.exec(near)?.[1]; const known = SIZE.test(near.replace(/\b(?:kal|dinner|lunch|breakfast|mein|main|raat|ko)\b/gi, ' ')); return { name: String(it.name).split(/\s*[/·(]\s*/)[0].trim(), amount: known ? String(n || it.opts?.servings || '') || null : null }; });
  const missing = foods.filter(f => !f.amount).map(f => f.name);
  return { key: addDay(localDay(now), -day[1]), daysAgo: day[1], meal: meal?.[0] || null, foods, unknown: (r.unknown || []).slice(0, 3), oil, missing, ask: missing.length ? 'amount' : oil ? 'oil' : null };
}

const L = {
  en: { day: d => (d === 1 ? 'Yesterday' : 'The day before yesterday'), meal: { Breakfast: "'s breakfast", Lunch: "'s lunch", Dinner: "'s dinner", Snack: "'s snack" }, none: 'amount not said', oil: 'Oil: not known.', nothing: 'Nothing is logged yet.',
    amount: n => `About how much ${n} was it: half a plate, one plate or more?`, oilQ: 'Did it look dry, normal or oily?', done: 'Open Food and pick that day to add it.', missed: m => `I didn't catch "${m}".` },
  roman: { day: d => (d === 1 ? 'Kal' : 'Parson'), meal: { Breakfast: ' ka nashta', Lunch: ' ka lunch', Dinner: ' ka dinner', Snack: ' ka snack' }, none: 'kitna tha, pata nahi', oil: 'Oil: pata nahi.', nothing: 'Abhi kuch log nahi kiya.',
    amount: n => `${n} taqreeban kitna tha: aadhi plate, ek plate ya zyada?`, oilQ: 'Khana khushk tha, normal ya zyada oily?', done: 'Food kholein aur woh din chun kar add kar dein.', missed: m => `"${m}" samajh nahi aaya.` },
  ur: { day: d => (d === 1 ? 'کل' : 'پرسوں'), meal: { Breakfast: ' کا ناشتہ', Lunch: ' کا لنچ', Dinner: ' کا ڈنر', Snack: ' کا سنیک' }, none: 'مقدار معلوم نہیں', oil: 'تیل: معلوم نہیں۔', nothing: 'ابھی کچھ لاگ نہیں کیا۔',
    amount: n => `${n} تقریباً کتنا تھا: آدھی پلیٹ، ایک پلیٹ یا زیادہ؟`, oilQ: 'کھانا خشک تھا، نارمل یا زیادہ تیل والا؟', done: 'فوڈ کھولیں اور وہ دن چن کر شامل کر دیں۔', missed: m => `"${m}" سمجھ نہیں آیا۔` },
};
/** What Muhammad says: what was heard, what is not known, that nothing is logged, and at most one question. No calories. */
export function pastMealReply(m, lang = 'en') {
  const T = L[lang] || L.en, list = m.foods.map(f => `${f.amount ? `${f.amount} ` : ''}${f.name.toLowerCase()}${f.amount ? '' : ` (${T.none})`}`).join(', ');
  return [`${T.day(m.daysAgo)}${m.meal ? T.meal[m.meal] : ''} (${new Date(m.key + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}): ${list}.`, m.oil ? T.oil : '', m.unknown?.length ? T.missed(m.unknown.join(', ')) : '', T.nothing, m.ask === 'amount' ? T.amount(m.missing[0].toLowerCase()) : m.ask === 'oil' ? T.oilQ : '', T.done].filter(Boolean).join(' ');
}
