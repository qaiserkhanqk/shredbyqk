// Muhammad on the phone: everyday requests answered straight away from what the app already knows, with no server.
//   "add 2 roti and chicken karahi"   → logs it (js/food.js chatLogMeal) and says what's left today
//   "show me my workout"              → today's session, exercise by exercise, with a Start button
//   "what do I need to eat"           → calories and protein left, and the diet plan's next meal
//   "what's for today"                → workout, food and mind for today in one message
//   "how am I doing" / "what am I doing wrong" → up to three plain corrections from their own data
// Anything else (and anything about pain, medicine or payments, js/chatbot.js needsQK) goes to Muhammad/QK as before.
// Pure: the app passes in a context object; tested by tests/assist.test.mjs.

import { T } from './assist-i18n.js';
import { quietNow, lifeStage } from './lifestage.js';
import { holdLine, isUnusual } from './weeknote.js';
import { noteSafety } from './urgent-note.js';
import { crisisLine } from './safety.js';
import { nameInLine } from './name-line.js';
import { saysUnwell } from './unwell-words.js';
const has = (re, t) => re.test(t);
const LOG = /^\s*((hey|hi|ok|okay|please|yaar|bhai|muhammad|plz|pls)[\s,]+){0,2}(add|log|track|i\s+(just\s+)?(ate|had)|i'?ve\s+(eaten|had)|ate|had|maine|mainay|main\s+ne)\b/i;
const FOOD = /\b(what (do|should|can) i (need to )?eat|what('?s| is) for (breakfast|lunch|dinner|iftar|sehri|suhoor)|how (many|much) (calories|kcal|protein)|calories (left|remaining)|protein (left|remaining)|diet plan|my diet|what to eat|kya khaun|kya khana|kya khaana|(protein|calories|kcal) (kitn[aie]|kitni) (reh|rah|baqi|baaqi|bach)\w*|kitn[aie] (protein|calories|kcal) (reh|rah|baqi|baaqi|bach)\w*)\b/i;
const WORKOUT = /\b((show|give|tell)( me)? (my |today'?s |the )?(workout|training|exercises|session)|what('?s| is) (my |today'?s )?(workout|session|training)|what (am i|do i) (training|train|lifting)( today| now)?|what am i doing (today|now|in the gym)|what should i train|aaj ka (workout|session)|today'?s (workout|session|training)|aaj ki? (workout|exercise))\b/i;
// 31 Dec 2026 (Twin and Muhammad): "can I train today?" got "Tap Training, then Start workout", even on a day the Twin had
// closed training, because no pattern read it. The WHOLE message must be the question: "I'm sick, can I train today" has
// more in it, so it never lands here and goes on to the usual safety replies.
const MAY_TRAIN = /^\s*(?:(?:hey|hi|ok|okay|so|and|bhai|yaar|muhammad|please|pls|plz)[\s,]+){0,3}(?:(?:can|should|shall|do|may|could) i (?:still )?(?:train|work ?out|exercise|lift|go to (?:the )?gym|hit the gym|rest)(?: or (?:rest|train|not))?(?: today| now| tonight)?|(?:is|am) (?:my |i |the )?(?:workout|training|session|gym|training day)(?: allowed| off| on| closed| cancelled| still on)?(?: for)?(?: today)?|why (?:is|did) (?:my )?(?:training|workout|session) (?:off|closed)(?: today)?|(?:aaj|aj) (?:main |mein )?(?:workout|exercise|training|gym)(?: main| mein)? (?:karun|karoon|karu|jaun|jaoon|jau|kar sakt[aie] (?:hoon|hun|hu)|hai|ha|off hai|band hai)(?: (?:ya|k|ke) (?:nahi|rest|aaram))?|(?:kya )?(?:main |mein )?(?:aaj|aj) (?:workout|exercise|training|gym) (?:kar|ja) sakt[aie] (?:hoon|hun|hu))\s*[?.!]*\s*$/i;
const TODAY = /\b(what('?s| is) for today|what do i (need to )?do today|what do i need for today|my plan for today|plan for today|what'?s (my|the) plan|aaj kya (karna|hai)|aaj ka plan)\b/i;
// "make me a diet plan, I like …", "diet plan banao", "mera khane ka plan", "ڈائٹ پلان بنائیں", "डाइट प्लान बनाओ"
const DIETPLAN = /\b((make|create|build|give|design|change|new)( me)?( a| my)? (diet|meal|food) plan|(diet|meal|khane ka|khanay ka) plan (banao|bana do|bana dein|chahiye)|plan (banao|bana do) .*(khana|diet))\b|ڈائٹ پلان|کھانے کا پلان|डाइट प्लान|खाने का प्लान/i;
// "prayer times", "when is maghrib", "iftar time", "namaz ka waqt", "azan kab hai"
const PRAYER = /\b(prayer times?|namaz|salah|salat|azan|adhan)\b|\b(when|what time|kab|waqt|time)\b.*\b(fajr|zuhr|dhuhr|asr|maghrib|isha|iftar|sehri|suhoor|suhur)\b|\b(fajr|zuhr|dhuhr|asr|maghrib|isha|iftar|sehri|suhoor|suhur)\b.*\b(time|kab|waqt|when)\b|نماز|اذان|افطار|سحری|नमाज़|नमाज|इफ़्तार|इफ्तार/i;
const SUPPS = /\b(supplements?|creatine|fish oil|omega[- ]?3|vitamin d|magnesium|whey|inositol|berberine|multivitamin|ashwagandha|theanine|glycine|b12|my supplements)\b/i;
// Patterns in their day tags, or this week's check-in note (js/daytags.js, js/weeknote.js).
const PATTERNS = /\b(patterns?|my tags|day tags|tag(ged)? days|check-?in note|unusual week)\b/i;
const CHECK = /\b(how am i doing|am i on track|what am i doing wrong|where am i going wrong|kaisa chal raha|theek ja raha)\b/i;

const LOG_NL = /^\s*(میں\s*نے|مینے|मैंने|मैने)\s*/;
const ATE_END = /\s*(khaya|khayi|khaye|khaaye|kha liya|kha liye|کھایا|کھائی|کھائے|کھا لیا|खाया|खाई|खाए|खा लिया)\s*[.!۔।]?\s*$/i;
const WORKOUT_NL = /(ورک\s*آؤٹ|ورزش|وَرزش|वर्कआउट|कसरत|व्यायाम)/;
const FOOD_NL = /(کیا\s*کھاؤں|کیا\s*کھانا|کتنی\s*کیلوریز|کتنا\s*پروٹین|क्या\s*खाऊँ|क्या\s*खाऊं|क्या\s*खाना|कितनी\s*कैलोरी|कितना\s*प्रोटीन)/;
const TODAY_NL = /(آج\s*کیا|آج\s*کا\s*پلان|आज\s*क्या|आज\s*का\s*प्लान)/;
const CHECK_NL = /(کیسا\s*چل\s*رہا|کیا\s*غلط|कैसा\s*चल\s*रहा|क्या\s*गलत)/;
// 24 Dec 2026 (integration review): Muhammad had no member data for running or the Longevity results.
const RUN = /\b(my|today'?s|this week'?s|next) (run|runs|running|pace|paces)\b|\bhow (far|much|many km) (did|have) i run\b|\b(run|running) (today|plan|this week)\b|\bdo i (have a |)run today\b|\baaj (ki |ka |)(run|daur)\b/i;
const LONGEVITY = /\b(fitness age|biological age|bio age|metabolic health|recovery health|longevity (results?|scores?))\b/i;
// QK brief 02 (25 Dec 2026): two questions about the week of meals. Answered only when the week switch is on
// (the app passes no context otherwise, and the message goes on to the usual replies).
const SAVES = /\b(which|what|any) of my (saves?|saved|shares?|shared|recipes?)\b|\bmy (saved|shared) recipes?\b.*\b(breakfast|lunch|dinner|tonight|snack)\b/i;
const WEEKSWAP = /\b(swap|change|replace)\b.*\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday|today|tonight|tomorrow)(?:'?s)?\b.*\b(breakfast|lunch|dinner|snack)\b|\b(swap|change|replace)\b.*\b(breakfast|lunch|dinner|snack)\b.*\b(on |for )?(monday|tuesday|wednesday|thursday|friday|saturday|sunday|today|tonight|tomorrow)\b/i;
// "I had a lovely day" is not a meal (1 Jan 2027): "had" logs food only when `find` reads a food in it. "Ate", "add" and "log" still say what was not found.
const HAD = /^\s*(?:(?:hey|hi|ok|okay|so|well|today)[\s,]+){0,2}(?:i(?:'?ve| have)?\s+(?:just\s+)?had|had)\b/i;
export const notAMeal = (text, find) => { if (!HAD.test(String(text || ''))) return false; try { return !find(text); } catch { return false; } };
/** The request a message makes, or null. */
/**
 * The member's own day comes before a written article (1 Jan 2027). With 484 articles in the app, "what should I eat today" got
 * the one on weddings, "what's today's workout" the one on overtraining and "how far did I run" the one on long runs: each
 * shares a word. true: this question is about their own training, runs, food, supplements, patterns, prayer times or checks,
 * so answer() is asked first. A question about why, or what something means, still gets its article.
 */
const ABOUT = /\b(?:why|kyu?n|kyon|evidence|research|science|source|stud(?:y|ies)|caus\w*|means?|meaning|matlab|kya hota|what (?:is|are) (?:a |an |the )?\w+|difference|calculat\w*|work(?:s|ed)? out|measur\w*|accura\w*|safe\w*|risk\w*|side effects?)\b/i;
const OWN_ALWAYS = new Set(['workout', 'run', 'patterns', 'prayer', 'today', 'check']), OWN_FOOD = new Set(['food', 'diet-plan']);
// Food questions are also asked about a wedding, a fast or an illness: only words of the day itself are left out here, and any other word keeps the article.
const DAY_WORDS = new Set(("what what's whats which how much many do does did should shall can could i i'm im am is are my me mine the a an for to of in on at it some have has had need want eat eating ate eaten food foods meal meals diet plan today tonight now right next still left "
  + "breakfast lunch dinner snack calories calorie kcal protein please muhammad hey hi and or show give make tell day "
  + "aaj abhi kya kitna kitni kitne khaun khaoon khaon khana khao khaya khayi mujhe mera meri mere main mein hai hain chahiye bhai yaar ka ki ke raat subah dopahar").split(' '));
const MY_TRAINING = /\b(?:my|today'?s?|mera|meri|aaj)\b/i;
export function ownFirst(text) {
  const t = String(text || '').toLowerCase().replace(/[’‘]/g, "'"), i = assistIntent(text);
  if (i === 'supplements') return !ABOUT.test(t) && /\bi (?:\w+ )?take\b|\bmy supplements?\b/.test(t); // "benefits of magnesium" keeps its article
  if (i === 'longevity') return !ABOUT.test(t) && /\b(?:my|mera|meri)\b/.test(t);
  if (OWN_FOOD.has(i)) return !ABOUT.test(t) && !/\bhow (?:much|many)\b.*\b(?:should|need)\b/.test(t) && /* an amount to aim for is the study's answer, as before */ (t.match(/[a-z']+/g) || []).every(w => DAY_WORDS.has(w));
  return OWN_ALWAYS.has(i) && (!ABOUT.test(t) || (i === 'workout' && MY_TRAINING.test(t)));
}
export function assistIntent(text) {
  const t = String(text || '').trim(); if (!t || t.length > 200) return null;
  if (PRAYER.test(t)) return 'prayer';
  if (saysUnwell(t)) return null; // "flu, my run today?" listed the run: the usual ill and safety replies answer it
  if (DIETPLAN.test(t)) return 'diet-plan';
  if (SAVES.test(t)) return 'saves-meal';
  if (WEEKSWAP.test(t)) return 'week-swap';
  if (SUPPS.test(t) && !/^\s*(add|log|i (had|ate|took))\b/i.test(t)) return 'supplements';
  if (has(LOG, t) && t.replace(LOG, '').trim().length > 1) return 'log-food';
  if (LOG_NL.test(t) && ATE_END.test(t) && t.replace(LOG_NL, '').replace(ATE_END, '').trim().length > 1) return 'log-food';
  if (RUN.test(t)) return 'run';
  if (LONGEVITY.test(t)) return 'longevity';
  if (MAY_TRAIN.test(t)) return 'workout';
  if (WORKOUT_NL.test(t)) return 'workout';
  if (FOOD_NL.test(t)) return 'food';
  if (TODAY_NL.test(t)) return 'today';
  if (CHECK_NL.test(t)) return 'check';
  if (PATTERNS.test(t)) return 'patterns';
  if (has(WORKOUT, t)) return 'workout';
  if (has(FOOD, t)) return 'food';
  if (has(TODAY, t)) return 'today';
  if (has(CHECK, t)) return 'check';
  return null;
}
// Does this message need the restaurant lists (js/menus.js loadPlaces, about 1.1 MB in some 30 files) before it can
// be read? (25 Dec 2026, Brief 01 section 3: before this every message waited for them, so "how many sets today?" on
// a cold start sat behind the menu files.) Pure; the chat decides what to do with the answer:
//   'wait'  a meal, a food plan or eating out: read with the full lists
//   'no'    training, sleep, pain, mood, prayer, anything recognised as not food: never waits
//   'short' a bare phrase of a few words that nothing recognised: it may be a dish or a restaurant name, so the chat
//           waits a moment (PLACES_SHORT_WAIT_MS at most), then goes on with or without the lists
const FOOD_WORDS = /\b(eat|eats|ate|eating|eaten|had|food|meal|meals|snack|breakfast|lunch|dinner|brunch|supper|nashta|naashta|khana|khaana|khaya|khayi|khai|khaye|khaunga|khaungi|khaun|kha (liya|li|lia|raha|rahi)|piya|pi (liya|li)|drink|drank|restaurant|resturant|cafe|hotel|dhaba|menu|order|ordered|takeaway|delivery|buffet|dawat|shaadi|iftar|iftari|sehri|suhoor|kcal|calorie|calories|protein|carbs|recipe|dish|plate|katori|roti|naan|chawal|rice|biryani|karahi|daal|dal|salan|burger|pizza|shawarma|chai|eating out|khane|khanay)\b|کھانا|کھایا|ناشتہ|ریستوران|ہوٹل|खाना|खाया|नाश्ता/i;
const NOT_FOOD = /\b(workout|work out|gym|train|training|exercise|sets?|reps?|squat|bench|deadlift|press|pull ?ups?|push ?ups?|plank|run|running|walk|steps|cardio|stretch|warm ?up|rest day|sleep|slept|neend|tired|thaka|pain|dard|hurt|injur|sore|knee|back|shoulder|ghutna|kamar|mood|stress|anxious|sad|udaas|period|cycle|weight|wazan|progress|streak|namaz|prayer|roza|fast|schedule|time|remind|why|kyun|how many|kitne|weather|mausam)\b|ورزش|نیند|درد|नींद|दर्द|कसरत/i;
export const PLACES_SHORT_WAIT_MS = 1500; // [J] long enough for the lists on an ordinary connection, short enough that a stray short message never feels stuck
export function placesNeed(text, intent = assistIntent(text)) {
  const t = String(text || '').trim(); if (!t) return 'no';
  if (intent === 'log-food' || intent === 'diet-plan') return 'wait';
  if (intent && intent !== 'food') return 'no';
  if (FOOD_WORDS.test(t)) return 'wait';
  if (intent === 'food' || NOT_FOOD.test(t)) return 'no'; // "how much have I eaten?" reads today's log, not a menu
  return t.split(/\s+/).length <= 6 ? 'short' : 'no';
}
/** The meal words after "add / I ate / maine". */
export const mealText = text => String(text || '').trim().replace(LOG, '').replace(LOG_NL, '').replace(ATE_END, '').replace(/^\s*(a|an|some|the)\s+/i, '').replace(/\s+(today|for (breakfast|lunch|dinner))\s*$/i, '').trim();

const n = x => Math.round(x).toLocaleString('en-GB');
function foodLine(f, L = 'en') {
  if (f?.hidden) return T(L, 'kcalHidden', f.eaten?.count || 0); // calorie-free: no number, before any text is built
  if (!f?.target) return T(L, 'noTargets');
  const kl = f.target.kcal - f.eaten.kcal, pl = f.target.protein - f.eaten.protein;
  const left = kl >= 0 ? T(L, 'kcalLeft', n(kl)) : T(L, 'kcalOver', n(-kl));
  if (f.target.protein == null) return `${left}${L === 'ur' ? '۔' : L === 'hi' ? '।' : '.'}`; // 25 Dec 2026: the protein target is withheld (kidney), so no protein figure is said
  return `${left}${T(L, 'and')}${pl > 0 ? T(L, 'proteinToGo', n(pl)) : T(L, 'proteinDone')}${L === 'ur' || L === 'hi' ? (L === 'ur' ? '۔' : '।') : '.'}`;
}
export const URGENT_LINE = `Before anything about food or training: your note for this week sounded like things are hard. If you're thinking about hurting yourself, please call now: ${crisisLine('en')}. Help now has the numbers where you are.`;
const urgentNote = w => !!(w?.text && noteSafety(w.text));
/** This week's check-in note in one line (reasons and text; "period week" never reaches here). */
function weekNoteLine(w) {
  if (!w || (!w.labels?.length && !w.text)) return '';
  // A note that sounds unsafe is never quoted back or followed by coaching: help first (M1, 18 Dec 2026).
  if (noteSafety(w.text)) return URGENT_LINE;
  const text = w.text ? ` Your note: "${String(w.text).slice(0, 120)}".` : '';
  return isUnusual(w) ? `${holdLine(w)}${text}` : text.trim();
}
function planLine(f, L = 'en') {
  if (!f?.planMeal) return '';
  return T(L, 'planSays', L === 'en' ? f.planMeal.name.toLowerCase() : f.planMeal.name, f.planMeal.items.slice(0, 5).join(', '));
}

/**
 * Things going wrong, in plain words, most important first (at most three).
 * @param {object} c context: { now: Date, week: {done, goal}, food: chatFoodToday(), daysSinceWeighIn, rehab: {due, name}|null }
 * @param {string} [L] reply language (js/assist-i18n.js)
 */
export function corrections(c, L = 'en') {
  const out = [], hour = (c.now || new Date()).getHours(), f = c.food;
  if (c.rehab?.due) out.push(T(L, 'cRehab', nameInLine(c.rehab.name)));
  if (c.week && !c.week.held && c.week.goal && c.week.done < c.week.goal) { // held: nothing may invite them to train now (js/motivate.js returnHold), so nobody is "behind"
    const day = ((c.now || new Date()).getDay() + 6) % 7, expected = Math.floor(c.week.goal * (day + 1) / 7);
    if (c.week.done < expected) out.push(T(L, 'cBehind', c.week.done, c.week.goal));
  }
  if (f?.target) {
    if (f.eaten.kcal > f.target.kcal * 1.1) out.push(T(L, 'cOver', n(f.eaten.kcal - f.target.kcal)));
    if (hour >= 17 && f.eaten.count && f.target.protein != null && f.eaten.protein < f.target.protein * 0.6) out.push(T(L, 'cProtein', n(f.eaten.protein), n(f.target.protein), f.mayEat));
    if (hour >= 20 && !f.eaten.count) out.push(T(L, 'cNothing'));
  }
  if (c.daysSinceWeighIn != null && c.daysSinceWeighIn > 14) out.push(T(L, 'cWeigh', c.daysSinceWeighIn));
  return out.slice(0, 3);
}

/**
 * The reply for an intent, in the client's language.
 * @param {string} intent from assistIntent
 * @param {object} c context: { workout: {name, items, minutes, planned, done, rest}|null, food, logged, week, now, rehab, mind }
 * @param {string} [L] 'en' | 'ur' | 'roman' | 'hi' (js/assist-i18n.js replyLang)
 * @returns {{reply: string, go?: string, label?: string}}
 */
export function answer(intent, c, L = 'en') {
  const w = c.workout, f = c.food, q = x => `"${x}"`;
  const hold0 = c.stop?.strict || !c.health?.today?.hold ? c.stop || null : null, stop = hold0 && L === 'roman' && hold0.roman ? { ...hold0, text: hold0.roman } : hold0; // 28 Dec 2026: today's safety hold in the gate's own words (js/activity-gate.js safetyHold); a plain check-in hold keeps its translated line
  // The week of meals (QK brief 02). Reads go through the one resolver; the swap changes nothing until the tap.
  // Calories are left out when they are hidden. English for now (other languages fall to the usual replies).
  if (intent === 'saves-meal') {
    const s = c.saves; if (!s) return { reply: '' };
    const when = `${s.meal.toLowerCase()}${s.dayWord ? ` ${s.dayWord}` : ''}`;
    if (!s.total) return { reply: 'No recipe you sent is ready to plan yet. Open Food to see what each one needs.', go: 'food', label: 'Food' };
    if (!s.list.length) return { reply: `None of the recipes you sent fits ${when} within your targets and food rules.`, go: 'food', label: 'Food' };
    const line = o => `${o.title}${o.qkVersion ? ' (QK version)' : ''}: ${f?.hidden ? '' : `${n(o.kcal)} kcal, `}${n(o.protein)} g protein`;
    return { reply: `For ${when} you could have:\n${s.list.map((o, i) => `${i + 1}. ${line(o)}`).join('\n')}\nTo put one in, say "swap ${s.dayWord === 'tomorrow' ? 'tomorrow' : 'today'}'s ${s.meal.toLowerCase()}" or open Food.`, go: 'food', label: 'Food' };
  }
  if (intent === 'week-swap') {
    const s = c.weekSwap; if (!s) return { reply: '' };
    if (!s.ok) return { reply: { coach: 'Your coach set your plan, so I can\'t change it. Message QK if you want something different.', 'no-week': 'You don\'t have a week of meals in use on that day. Open Food and tap Plan my week.', 'no-meal': 'I can\'t see that meal in your week.', locked: 'You asked to keep that meal as it is. Open your week to change that.', 'no-swap': 'I have no other meal that fits there within your targets and food rules.' }[s.why] || 'I couldn\'t work out a swap.', go: 'food', label: 'Food' };
    return { reply: `${s.dayWord} ${s.meal.toLowerCase()} is ${s.from}. I can swap it for ${s.to.title}${s.to.close === false ? ' (a different size)' : ' (about the same size)'}. Only that meal changes. Nothing changes until you tap Swap it.`, act: { type: 'week-swap', key: s.key, meal: s.meal, from: s.from, title: s.to.title } };
  }
  if (intent === 'log-food') {
    const Lg = c.logged;
    if (!Lg || !Lg.logged.length) return { reply: T(L, 'notFound', Lg?.unknown?.length ? Lg.unknown.map(q).join(', ') : T(L, 'that')), go: 'food', label: 'Food' };
    const miss = Lg.unknown?.length ? T(L, 'partMissing', Lg.unknown.map(q).join(', ')) : '';
    return { reply: `${f?.hidden ? T(L, 'loggedNoCal', Lg.logged.join(', '), n(Lg.protein)) : T(L, 'logged', Lg.logged.join(', '), n(Lg.kcal), n(Lg.protein))}${miss} ${foodLine(f, L)}`, go: 'food', label: 'Food' }; // hidden calories: no kcal said (21 Dec 2026)
  }
  if (intent === 'workout') {
    if (!w) return { reply: T(L, 'noProgram'), go: 'train', label: 'Train' };
    if (w.done) return { reply: T(L, 'trainedAlready', w.name, w.nextDay || T(L, 'nextDayFallback')), go: 'progress', label: 'Me' };
    // 23 Dec 2026 (audit §8): a hold is said first and no session is listed; a rehab plan or a lighter day gets one line.
    const h = c.health;
    if (stop) return { reply: stop.text, go: 'today', label: 'Today' };
    if (h?.today?.hold) return { reply: T(L, 'holdToday'), go: 'today', label: 'Today' };
    const list = w.items.slice(0, 8).map((x, i) => `${i + 1}. ${x}`).join('\n');
    const extra = h?.rehab ? `\n${T(L, 'rehabToday', nameInLine(h.rehab.name))}` : h?.today?.lighter ? `\n${h.today.reason && L === 'en' ? h.today.reason : T(L, 'lighterToday')}` : '';
    return { reply: `${T(L, 'workoutHead', w.rest, w.name, w.minutes)}${extra}\n${list}\n${T(L, 'formCheck')}`, go: 'train', label: 'Train' };
  }
  if (intent === 'run') {
    const r = c.run;
    if (!r?.plan) return { reply: T(L, 'runNoPlan'), go: 'train', label: 'Train' };
    if (stop) return { reply: stop.text, go: 'today', label: 'Today' };
    if (c.health?.today?.hold) return { reply: T(L, 'holdToday'), go: 'today', label: 'Today' }; // a hold is said first, as for a workout
    const due = (r.today || []).filter(x => !x.done), did = (r.today || []).filter(x => x.done);
    const line = due.length ? T(L, 'runToday', due.map(x => x.title).join(', ')) : did.length ? T(L, 'runDone', did.map(x => x.title).join(', ')) : T(L, 'runNone');
    return { reply: `${line}${r.week?.runs ? ` ${T(L, 'runWeek', r.week.runs, r.week.km)}` : ''}`, go: 'train', label: 'Train' };
  }
  // The Longevity results are private to their own screen (tests/lg-privacy.test.mjs): Muhammad never reads them, he points there.
  if (intent === 'longevity') return { reply: T(L, 'lgPrivate'), go: 'longevity', label: 'Longevity' };
  if (intent === 'prayer') {
    const P = c.prayer;
    if (!P) return { reply: 'Prayer times are off. Turn them on in Me, then Profile: pick your city and I\'ll show the next prayer on Today. You can also add alerts to your calendar there.', go: 'progress', label: 'Me' };
    const list = P.list.map(x => `${x.name} ${x.time}`).join('\n');
    const fast = P.ramadan ? `\nSuhoor ends ${P.suhoor} · Iftar ${P.iftar}` : '';
    return { reply: `${P.city} today:\n${list}${fast}\nNext: ${P.next.name} ${P.next.time}, ${P.next.in}.`, go: 'today', label: 'Today' };
  }
  if (intent === 'supplements') {
    const G = c.supplements;
    if (!G) return { reply: 'Your supplement guide is on the Nutrition tab, under your diet plan.', go: 'food', label: 'Nutrition' };
    // Their own list (Food → My supplements), with the app's check of each dose.
    const own = G.mine?.length ? `\nWhat you take:\n${G.mine.map(m => `• ${m.name}${m.dose ? ` ${m.dose}` : ''}${m.takenToday ? ' (taken today)' : ''}: ${m.check}`).join('\n')}` : '';
    if (G.blocked) return { reply: G.blocked + own, go: 'food', label: 'Food' };
    // 20 Dec 2026 (QK's final decision, pre-launch brief §4): eligibility incomplete → names only, no number, the one
    // missing answer and where to give it. What they already take is still listed (it is a record, not advice).
    if (G.gateLine) return { reply: `From your training and food log, your guide lists: ${G.items.map(x => x.name).join(', ')}.${own}\n${G.gateLine.text}`, go: G.gateLine.action?.go || 'food', label: G.gateLine.action?.label || 'Food' };
    return { reply: `From your training and food log, your guide is:\n${G.items.map((x, i) => `${i + 1}. ${x.name}: ${x.dose}`).join('\n')}${own}\nFood first. The reasons, the evidence for each and the cautions are in Food. If you have a health condition or take medicine, check with your doctor before starting any of these.`, go: 'food', label: 'Food' };
  }
  if (intent === 'diet-plan') {
    const D = c.dietPlan;
    if (D?.held) return { reply: D.held, go: 'food', label: 'Food' }; // 25 Dec 2026: protein target withheld, no plan built (js/food.js PLAN_HELD)
    if (!D || D.noTargets) return { reply: T(L, 'noTargets'), go: 'food', label: 'Food' };
    const meals = D.meals.map(m => `${m.name}: ${m.first}`).join('\n');
    return { reply: `${T(L, 'planReady', n(D.kcal), n(D.protein))}${D.heard?.length ? `\n${T(L, 'planHeard')}: ${D.heard.join(' · ')}` : ''}\n${meals}\n${T(L, 'planMore')}`, go: 'food', label: 'Food' };
  }
  if (intent === 'patterns') {
    const N = f?.notes || {}, lines = N.patterns || [];
    if (urgentNote(N.weekNote)) return { reply: URGENT_LINE, go: 'help', label: 'Help now' }; // help first (M1)
    const head = lines.length ? `Patterns in your own tags (patterns, not causes):\n${lines.map(x => `• ${x}`).join('\n')}`
      : 'No patterns in your tags yet. Tag your days on Nutrition; a pattern shows once a tag has at least 5 tagged and 5 untagged days.';
    return { reply: `${head}${weekNoteLine(N.weekNote) ? `\n${weekNoteLine(N.weekNote)}` : ''}`, go: 'food', label: 'Nutrition' };
  }
  if (intent === 'food') return { reply: `${foodLine(f, L)}${f?.target && !f.hidden ? (!f.eaten?.count ? ` ${T(L, 'nothingLogged')}` : f.partial ? ` ${T(L, 'partlyLogged')}` : '') : ''}${planLine(f, L)}`, go: 'food', label: 'Food' };
  if (intent === 'today') {
    const t = [
      `${T(L, 'tTraining')}: ${stop && !w?.done ? stop.text : w ? (w.done ? T(L, 'trainDone', w.name) : w.rest ? T(L, 'trainRest') : T(L, 'trainToday', w.name, w.minutes)) : T(L, 'trainNone')}`,
      `${T(L, 'tFood')}: ${foodLine(f, L)}`,
      `${T(L, 'tMind')}: ${L === 'en' && c.mind ? c.mind : T(L, 'mindDefault')}`,
    ];
    const fix = corrections(c, L);
    return { reply: t.join('\n') + (fix.length ? `\n${T(L, 'oneFix')}: ${fix[0]}` : ''), go: 'today', label: 'Today' };
  }
  if (intent === 'check') {
    if (urgentNote(f?.notes?.weekNote)) return { reply: URGENT_LINE, go: 'help', label: 'Help now' }; // in every language, before any fix
    const fix = corrections(c, L), wn = L === 'en' ? weekNoteLine(f?.notes?.weekNote) : '';
    if (wn) return { reply: fix.length ? `${wn}\n${T(L, 'fixHead')}\n${fix.map((x, i) => `${i + 1}. ${x}`).join('\n')}` : wn, go: 'today', label: 'Today' };
    return fix.length ? { reply: `${T(L, 'fixHead')}\n${fix.map((x, i) => `${i + 1}. ${x}`).join('\n')}`, go: 'today', label: 'Today' }
      : { reply: T(L, 'onTrack'), go: 'progress', label: 'Me' };
  }
  return { reply: '' };
}

/* ---------- Coach and mentor: small wins, and how they're sleeping and feeling ---------- */
// Muhammad notices on his own and says each thing once (the key is remembered in S.assistSaid).
// c: { goal, weights: [{at, kg}], week: {done, goal, key, held (js/motivate.js returnHold: no word that sends them to train)}, sessionsTotal, proteinStreak, checkins: [{at, sleep, energy, level}], feel: [{at, feel}], now }
const LOSE = ['lose', 'recomp'], GAIN = ['muscle', 'powerbuild', 'strength', 'mass', 'physique', 'glutes', 'homeDb'];
const kg1 = x => (Math.round(Math.abs(x) * 10) / 10).toString();
export const SESSION_MILESTONES = [1, 5, 10, 25, 50, 100, 200];
/** True while her weight should pass without praise: pregnant, after a birth, breastfeeding, or within 12 weeks of a pregnancy
 *  answer ending, whatever the reason (never asked, never said). [J] */
export function bodyStage(S, now = Date.now()) {
  const ls = lifeStage(S || {});
  return !!(ls.pregnant || ls.postpartum || ls.breastfeeding || quietNow(S, now));
}
/** New things to say, each with a key so it's only said once. */
export function coachNotes(c, said = new Set()) {
  // A note today that sounded unsafe (c.urgent, js/urgent-note.js urgentToday): no celebrations today; they wait.
  const out = [], push = (key, text, kind) => { if (!said.has(key) && !(c.urgent && kind === 'win')) out.push({ key, text, kind }); };
  const w = (c.weights || []).filter(x => x.kg > 0).sort((a, b) => a.at - b.at);
  if (w.length >= 2) {
    const first = w[0].kg, last = w[w.length - 1].kg, d = last - first;
    const dir = LOSE.includes(c.goal) ? -1 : GAIN.includes(c.goal) ? 1 : 0;
    if (dir && !c.bodyStage && d * dir >= 1) { const step = Math.floor(Math.abs(d)); push(`w-${dir < 0 ? 'down' : 'up'}-${step}`, `${dir < 0 ? 'Down' : 'Up'} ${kg1(d)} kg since you started. That's real progress. Well done!`, 'win'); }
  }
  if (c.sessionsTotal && SESSION_MILESTONES.includes(c.sessionsTotal)) push(`s-${c.sessionsTotal}`, c.sessionsTotal === 1 ? 'First session done! The hardest one is behind you.' : `${c.sessionsTotal} sessions done. Consistency like this is what changes bodies.`, 'win');
  if (c.week?.goal && c.week.done >= c.week.goal) push(`week-${c.week.key}`, `All ${c.week.goal} sessions done this week. Perfect week!`, 'win');
  if (c.proteinStreak >= 3) push(`protein-${c.proteinStreak >= 7 ? 7 : 3}-${c.week?.key || ''}`, `Protein target hit ${c.proteinStreak} days in a row. Your muscles are thanking you.`, 'win');
  // Food memory: their usual food at this meal, offered once a day per meal (js/foodmemory.js usualAt).
  if (c.usual?.names?.length) { const names = c.usual.names.map(x => x.toLowerCase()).join(' and '); push(`usual-${new Date(c.now || Date.now()).toDateString()}-${c.usual.meal}`, `You usually have ${names} at ${c.usual.meal.toLowerCase()}. Say "add ${names}" and I'll log it for you.`, 'habit'); }
  // Water: one gentle nudge a day, in the afternoon, only when they're far behind (no notification, just in the chat).
  if (c.water && c.water.goalL > 0 && (c.now || new Date()).getHours() >= 15 && c.water.litres < 0.4 * c.water.goalL) push(`water-${new Date(c.now || Date.now()).toDateString()}`, `You've had ${c.water.litres} L of water so far; your day's ${c.water.goalL} L. A big glass now and one with dinner gets you most of the way.`, 'care');
  // Their own sleep and stress scores (sign-up, 1–10): said once, kindly, with one thing to try.
  if (c.mind?.sleep && c.mind.sleep <= 4) push(`mind-sleep-${c.mind.at}`, `You rated your sleep ${c.mind.sleep}/10. Let's fix that first: same bedtime every night, phone away 30 minutes before, and 3 minutes of slow breathing in bed.${c.week?.held ? '' : ' Better sleep makes every workout and every meal work harder.'}`, 'care');
  if (c.mind?.stress && c.mind.stress >= 8) push(`mind-stress-${c.mind.at}`, `You rated your stress ${c.mind.stress}/10. That's a lot to carry. ${c.week?.held ? 'Short breaks help: try' : 'Training helps, and so do short breaks: try'} 3 minutes of slow breathing in Calm today. If it ever feels too much, tell me and QK will reply himself.`, 'care');
  // How they're doing: the last 3 morning check-ins.
  const now = (c.now || new Date()).getTime(), recent = (c.checkins || []).filter(x => now - x.at < 3.5 * 864e5);
  const badSleep = recent.filter(x => x.sleep === 'bad').length, lowEnergy = recent.filter(x => x.energy === 'low' || x.level === 'rest').length;
  const rough = (c.feel || []).filter(x => now - x.at < 3.5 * 864e5 && /rough/i.test(x.feel || '')).length;
  const day = new Date(now).toDateString();
  if (badSleep >= 2) push(`sleep-${day}`, `You've slept badly ${badSleep} of the last ${recent.length} nights. Tonight: screens off 30 minutes before bed, same bedtime, and 3 minutes of slow breathing in bed.${c.week?.held ? '' : ' Today\'s session is lighter, and that\'s the right call.'}`, 'care');
  else if (lowEnergy + rough >= 2) push(`energy-${day}`, `You've been feeling run down for a few days. ${c.week?.held ? 'Take it easy' : 'Go lighter'} today, eat a proper meal with protein, and get to bed early. Rest is part of the plan, not a step back.`, 'care');
  return out;
}
