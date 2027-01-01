// Muhammad's answers about the member's own training: last lift, today's weight, sleep, next workout, this week, "should I train today?"
// and "why is it lighter?" (31 Dec 2026). Nothing is worked out here: js/app.js ownCtx() passes the weight, the hold, the reason and the
// week the screens already show, so chat and screen cannot disagree. Read before the general answers in js/chatui.js, and only when the
// safety check there found nothing at all (routeClear) and every word belongs to the question (onlyThis). Pure; on the phone only; words in English and Roman Urdu.
// c: { now, lib, sessions, planned: [ids], fmt(kg), rx(id), sleep: { last, avg, n }, stop: {text}|null, hold, lighter: {reason}|null,
//      workout: {name, minutes, done, rest}|null, next: {day, name}|null, week: [{ day, name, done, today }] }
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
// What people call a lift, most usual first. The one they really do wins (liftIn).
const SHORT = [
  [/\b(?:rdl|romanian)\b/i, ['rdl']], [/\b(?:front squats?)\b/i, ['frontSquat']], [/\bsquat(?:s|ted|ting)?\b/i, ['squat', 'frontSquat', 'gobletSquat', 'hackSquat']],
  [/\bbench(?:ed|ing| ?press)?\b/i, ['benchPress', 'dbBench', 'machinePress']], [/\bdead ?lift(?:s|ed|ing)?\b/i, ['deadlift', 'trapBarDeadlift', 'rdl']],
  [/\b(?:ohp|overhead press|shoulder press|military press)\b/i, ['press', 'dbShoulderPress']], [/\bleg press\b/i, ['legPress']], [/\b(?:lat )?pull ?downs?\b/i, ['latPulldown']],
  [/\brow(?:s|ed)?\b/i, ['bentRow', 'dbRow', 'cableRow', 'chestRow']], [/\bpull ?-?ups?\b/i, ['pullUp']],
];
const own = c => (c.sessions || []).filter(s => !s.demo && s.kg > 0);
const did = (c, k) => own(c).some(s => s.ex === k);
/** The lift a message names, or null: a full exercise name first, then the everyday word, as the variant they do. */
export function liftIn(text, c) {
  const t = String(text || '').toLowerCase().replace(/[-–]/g, ' ');
  const full = Object.entries(c.lib || {}).map(([k, x]) => [k, String(x?.name || '').toLowerCase().replace(/[-–]/g, ' ')]).filter(([, n]) => n.includes(' ') && t.includes(n)).sort((a, b) => b[1].length - a[1].length)[0];
  if (full) return full[0];
  const hit = SHORT.find(([re]) => re.test(t)); if (!hit) return null;
  return hit[1].find(k => did(c, k)) || hit[1].find(k => (c.planned || []).includes(k)) || hit[1][0];
}
const ELSE = /\b(?:eat|food|meals?|diet|calor\w*|kcal|protein|carbs|creatine|supplement\w*|fast(?:ed|ing)|run|runs|running|ran|pace|video|form|technique|properly|safe|good for|beginner|twice|every day|abs|pain|sore|hurt\w*|injur\w*)\b/i;
const LAST = /\b(?:last time|last session|my last|did i|have i|previous(?:ly)?|pichli baar|kitna kiya)\b/i;
const BEST = /\b(?:best|record|pb|pr|strongest|going up|improv\w*|progress(?:ing|ed)?|getting stronger)\b/i;
const HEAVY = /\b(?:how (?:much|heavy)|what weight|which weight|what should i|how many kilos|kitna|kitni)\b/i;
const SLEEP = /\bhow (?:did|was|well|long|much|many hours?)\b.{0,16}\b(?:i |my |did i )?(?:sleep|slept)\b(?!.{0,8}\b(?:need|should)\b)|\bhow was my (?:sleep|night)\b|\bkitna (?:soya|soyi)\b|\bkitni neend\b/i;
const NEXT = /\b(?:next|tomorrow'?s) (?:workout|session|training|gym (?:day|session))\b|\b(?:what|which)\b.{0,30}\b(?:workout|session|train(?:ing)?)\b.{0,12}\btomorrow\b|\b(?:agla|agli|kal ka) (?:workout|session)\b/i;
const WEEK = /\bplan (?:for )?(?:this|the|my) week\b|\b(?:my|this) week'?s? (?:plan|training|workouts?|look)|\bmy training (?:this )?week\b|\bwhat (?:does|is) my week\b|\bwhat am i training this week\b|\bis haf?t[ey] ka (?:plan|workout)\b/i;
const SHOULD = /\b(?:should|can|do) i (?:still )?(?:train|work ?out|exercise|lift|go to (?:the )?gym|go gym|do my workout|rest)(?: today| now| tonight)?(?: or (?:rest|train))?(?: please)?\s*\W*$|\b(?:train or rest|rest or train)\b|\baaj (?:workout|gym|training|exercise)\b.{0,12}\b(?:karun|jaun|karoon|jaoon)\b/i;
const LIGHTER = /\b(?:why|kyun?)\b.{0,40}\b(?:lighter|light|lower|less weight|easier|shorter|reduced|dropped|gone down|went down|fewer|halka|halki|kam)\b/i;
// The rest of an ordinary day (31 Dec 2026): forty more questions were asked, and most got a page that shared one word. English words;
// anything not matched here goes on to the replies that were there before. First match wins.
const DAY = [
  ['logSet', /^\s*(?:log|add|record)\b.{0,30}\b(?:sets?|reps?)\b/i], ['overate', /\bi (?:ate|have eaten) (?:way |far )?too much\b|\bi (?:have )?had (?:way |far )?too much food\b/i],
  ['rpe', /\bwhat (?:does|is|do)\b.{0,12}\b(?:rpe|rir|reps in reserve|reps left)\b/i], ['superset', /\bwhat (?:is|are|does)\b.{0,8}\bsupersets?\b/i], ['dropset', /\bwhat (?:is|are|does)\b.{0,8}\bdrop ?sets?\b/i],
  ['restDays', /\bhow many rest days\b|\bwhen (?:is|are) my rest days?\b/i], 
  ['tooFast', /\b(?:am i )?(?:losing|dropping) (?:weight )?too (?:fast|quick(?:ly)?)\b/i],
  ['whyLoss', /\bwhy (?:am i|have i been) (?:losing|dropping) (?:so much )?weight\b/i], ['trend', /^(?!.*\b(?:why|should|how)\b).*\bam i (?:losing|gaining) (?:any )?weight\b(?! too)|^(?!.*\b(?:why|should|how)\b).*\bis my weight (?:going )?(?:down|up)\b/i],
  ['nextRest', /\bnext rest day\b|\bis (?:today|it) (?:a |my )?rest day\b/i], ['length', /\bhow long (?:is|will) (?:my |the |today'?s )?(?:workout|session|training)\b/i],
  ['trained', /\bdid i (?:train|work ?out|do my workout|go to the gym) (?:yesterday|today)\b/i], ['foodT', /\bwhat (?:did i eat|have i eaten|did i have) (?:so far )?today\b/i],
  ['eta', /\bhow long (?:until|till|before|to) (?:i )?(?:reach|hit|get to) my goal\b|\bwhen will i (?:reach|hit) my goal\b/i],
  ['lost', /\bhow much (?:weight )?have i (?:lost|gained)\b|\bhow many (?:kg|kilos) have i (?:lost|gained)\b/i],
  ['goalKg', /\bmy (?:goal|target) weight\b/i], ['kg', /\b(?:what is|what'?s|whats) my (?:current )?weight\b|\bhow much do i weigh\b/i],
  ['steps', /\bhow many steps\b(?!.*\b(?:should|need|must)\b)|\bmy steps today\b/i], ['water', /\bhow much water (?:have|did) i\b/i],
  ['proteinY', /\b(?:protein)\b.*\byesterday\b/i], ['foodY', /\bwhat did i (?:eat|have) yesterday\b/i],
  ['month', /\bhow many (?:workouts|sessions|times)\b.*\b(?:this month|month)\b/i], ['streak', /\bmy streak\b|\bhow many (?:workouts|sessions) (?:have i done |did i do )?this week\b/i],
  ['pbs', /\bmy (?:personal )?(?:bests|records|pbs|prs)\b/i], ['muscles', /\b(?:which|what) muscles? (?:did|have) i\b/i],
  ['deload', /\bwhen(?:'s| is)? (?:my |the )?(?:next )?(?:deload|light(?:er)? week|easy week)\b/i], ['programme', /\b(?:what is|what'?s|which is) my (?:current )?(?:programme?|training plan)\b/i],
  ['ready', /\bmy (?:readiness|recovery)(?: score| today)?\W*$/i], ['heavy', /\b(?:am i ready for|can i (?:do|go)|should i go) (?:a )?heavy\b/i],
  ['minutes', /\b(?:only have|only got|just have|make it|cut it to|change my (?:workout|session) to|shorten (?:it|my workout) to)\b.{0,12}\b\d{2,3} ?(?:min\w*)\b/i],
  ['noKit', /\b(?:no|without) (?:equipment|kit|weights)\b.{0,12}\b(?:today|now)\b|\bi(?:'m| am) at home today\b/i], ['swap', /\b(?:swap|replace|change)\b.{0,40}\b(?:something else|another|different|exercise)\b/i],
  ['warm', /\bhow (?:do|should) i warm ?up\b/i], ['bored', /\bbored (?:of|with) (?:this |my )(?:programme?|plan|workouts?)\b/i], ['remind', /\b(?:set|give|send) (?:me )?(?:a )?reminders? .{0,16}\b(?:gym|train(?:ing)?|workouts?)\b|\bremind me to (?:train|work ?out|go to the gym)\b/i],
];
const HOWTO = /\bhow (?:do i|to|should i) (?:do |perform )?(?:an? |the )?/i;
/**
 * Every word must belong to a plain question (31 Dec 2026, independent review). A phrase was once found INSIDE a message, so "can I go
 * heavy today, I feel dizy" got "Yes". One word that is not on these lists, a letter that is not Latin, or an emoji, and the message
 * goes to the older, careful route. So a new symptom, medicine or slip of spelling is safe without being listed. Do not add a word
 * for a feeling, the body, food in general, illness or "not" to WORDS: put it in ONLY, for the one question it belongs to.
 */
const list = s => new Set(s.split(/\s+/).filter(Boolean));
const WORDS = list(`a about am an and are at be can could coach current currently day days do does did for from go going gym had has have hey hello hi how i i'm im i've ive in is it it's its me my muhammad was next now of on or plan plans planned please programme program right should tell show the then this time to today tonight today's tomorrow tomorrow's training train what what's whats when when's where which why will with work workout workouts would yesterday yesterday's you your out exercise exercises lift lifts lifting session sessions much many kg kgs kilos kilo lb lbs number look like
 aaj kal ka ki ke ko hai hain mera meri mere main mujhe kya kyun kyu kitna kitni kitne karun karoon karna jaun jaoon chahiye agla agli pichli baar kiya bhai yaar`);
const ONLY = Object.fromEntries(Object.entries({
  whyLoss: 'why been so much losing dropping weight', trend: 'any losing gaining weight down up', nextRest: 'next rest when when\'s is it', length: 'long will take be', trained: 'trained yesterday', foodT: 'eat eaten so far',
  overate: 'much yesterday last night ate eaten had food too way far', foodY: 'week weeks weeks weekly hafte haftay hafta eat', proteinY: 'week weeks weeks weekly hafte haftay hafta protein hit get eat enough', tooFast: 'week weeks weeks weekly hafte haftay hafta losing dropping weight too fast quick quickly', eta: 'long hours hour week weeks weeks weekly hafte haftay hafta until till before reach hit get goal take', lost: 'last week weeks weeks weekly hafte haftay hafta weight lost gained', goalKg: 'goal target weight', kg: 'weight weigh',
  steps: 'last week weeks weeks weekly hafte haftay hafta steps walked', water: 'last week weeks weeks weekly hafte haftay hafta water drunk', month: 'last month times', streak: 'long hours hour week weeks weeks weekly hafte haftay hafta streak', pbs: 'last week weeks weeks weekly hafte haftay hafta personal best bests record records pb pbs pr prs', muscles: 'week weeks weeks weekly hafte haftay hafta muscle muscles', deload: 'long hours hour week weeks weeks weekly hafte haftay hafta deload light lighter easy', programme: 'week weeks weeks weekly hafte haftay hafta called', ready: 'readiness recovery score', restDays: 'days many week weeks rest need',
  heavy: 'heavy heavier ready', minutes: 'only got just minutes minute min mins make it cut change shorten', noKit: "no without equipment kit weights home", swap: 'swap replace change something else another different', warm: 'then warm up warmup', bored: 'bored', remind: 'set give send reminder reminders remind',
  logSet: 'log add record set sets rep reps x by', rpe: 'rpe rir reps in reserve left mean means', superset: 'superset supersets mean means', dropset: 'drop dropset dropsets set sets mean means', howto: 'show tell perform properly',
  should: 'rest still', lighter: 'light lighter lower less weight weights easier shorter reduced dropped gone went down fewer halka halki kam', sleep: 'long hours hour last sleep slept night raat soya soyi neend', next: 'week weeks weeks weekly hafte haftay hafta ', week: 'week weeks weeks weekly hafte haftay hafta ', best: 'personal last week weeks weeks weekly hafte haftay hafta best strongest stronger getting improving improve improved progress progressing progressed up record pb pr', last: 'last week weeks weeks weekly hafte haftay hafta previous previously', weight: 'much use number kg last weight heavy use',
}).map(([k, v]) => [k, list(v)]));
/** The questions whose answer can send her to train, or on with the day: a much smaller list, with no "last", "done", "this", "why" or weeks. */
const GO = new Set(['should', 'heavy', 'minutes', 'noKit', 'swap', 'warm', 'howto', 'overate', 'weight', 'restDays', 'nextRest', 'length']);
const GO_WORDS = list(`a about am an are at can could coach day do does for go going gym has have hello hey hi how i i'm im i've ive in is me my muhammad now or please should the to today today's tonight train training what what's whats when work workout workouts would will you your session exercise exercises lift lifting plan
 aaj ka ki ke ko hai kya kitna kitni mujhe main mera meri chahiye karun karoon karna jaun jaoon bhai yaar`);
const HELLO = /^\s*(?:(?:hi|hey|hello|salam|assalam ?o ?alaikum)\b[\s,!]*)?(?:(?:muhammad|coach|bhai|yaar)\b[\s,!]*)?/, ME = /\b(?:i|i'm|im|i've|ive|main|mera|meri|mere)\b/g;
/**
 * True when the message is only that question. lift: its name is taken out first. Also (second review, 31 Dec 2026):
 * - one question, not two sentences: "today is my last day, should I train" is not a plain question about training;
 * - no number, except the minutes she has and a set she is logging: "I'm 38 weeks", "I'm 39 today" and "it is 200/120" all got "Yes".
 */
export function onlyThis(text, kind, c, lift = null) {
  let t = String(text || '').toLowerCase().replace(/[’‘]/g, "'").replace(/[-–]/g, ' ').replace(/\bya nahi\b/g, ' ').replace(HELLO, '').replace(/[\s?!.,]+$/, '').replace(/\bwork out\b/g, 'workout'); // "work out" only as a pair: "out of it today should I train" got "Yes"
  if (kind === 'overate' && /\b(?:gym|train|training|workout|workouts|exercise|exercises|lift|lifting|session)\b/.test(t)) return false; // making up for food with exercise goes to the careful route
  if (kind === 'logSet') t = t.replace(/(\d)\s*[.,]\s*(?=\d)/g, '$1');
  if (/[^a-z0-9\s'"()&]/.test(t)) return false;
  if (kind === 'minutes') { const n = t.match(/\d+/g) || []; if (n.length !== 1 || !/\b\d{2,3} ?min(?:s|ute|utes)?\b/.test(t)) return false; t = t.replace(/\d+/, ' '); }
  else if (kind !== 'logSet' && /\d/.test(t)) return false;
  if ((t.match(ME) || []).length > 1 && (GO.has(kind) || /\bi(?:'m|m)\b/.test(t))) return false;
  if (lift) { const full = String(c.lib?.[lift]?.name || '').toLowerCase().replace(/[-–]/g, ' '); t = full && t.includes(full) ? t.replace(full, ' ') : SHORT.filter(([, ks]) => ks.includes(lift)).reduce((s, [re]) => s.replace(re, ' '), t); }
  const words = GO.has(kind) ? GO_WORDS : WORDS;
  return (t.match(/[a-z0-9']+/g) || []).map(w => w.replace(/^'+|'+$/g, '')).every(w => !w || (kind === 'logSet' && /^\d{1,3}(?:kg|lb)?$/.test(w)) || words.has(w) || ONLY[kind]?.has(w));
}
/** Nothing at all was found by the safety check (js/chatbot.js preRoute). No check, no answer. */
export const routeClear = route => !!route && !route.reason && !route.reply && !route.kind;
/** "I am ill", said when the day is already marked: what comes after the button, not the button again (31 Dec 2026). Every other word stays. */
export const illKnown = (body, c) => (c?.stop?.reason !== 'ill' ? body : String(body || '')
  .replace(/^On Home tap Something changed\?.*?Today becomes a rest day\. After that, the/, 'You marked today as an ill day. The')
  .replace(/^Home par Something changed\? dabayein.*?Aaj rest day ban jata hai\. Phir wapsi/, 'Aap ne aaj ko bimari ka din mark kiya hai. Wapsi'));
/** { kind, lift? } or null. */
export function ownIntent(text, c) {
  const i = readIntent(text, c); if (!i) return null;
  return onlyThis(text, i.kind, c, i.lift || (['swap', 'logSet', 'heavy'].includes(i.kind) ? liftIn(text, c) : null)) ? i : null;
}
function readIntent(text, c) {
  const t = String(text || '').trim(); if (!t || t.length > 160) return null;
  const day = DAY.find(([, re]) => re.test(t)); if (day) return { kind: day[0], ...(day[0] === 'minutes' ? { min: +t.match(/\d{2,3}/)[0] } : day[0] === 'trend' ? { up: /\b(?:gaining|up)\b/i.test(t) } : day[0] === 'nextRest' ? { today: !/\bnext\b/i.test(t) } : day[0] === 'trained' ? { today: /\btoday\b/i.test(t) } : {}) };
  if (HOWTO.test(t) && !/\b(?:pain|sore|hurt\w*|much|heavy|many|long|often)\b/i.test(t)) { const k = liftIn(t, c); return k && c.lib?.[k]?.guide ? { kind: 'howto', lift: k } : null; }
  if (ELSE.test(t)) return null;
  if (LIGHTER.test(t)) return /\b(?:my|mera) weight\b|\b(?:lost|dropped|gained) weight\b/i.test(t) ? null : { kind: 'lighter' }; // body weight, not the plan
  if (/\b(?:main|mujhe) kya (?:hai|hua)\b/i.test(t)) return null; // "what is wrong with me"
  if (c.mixed && (SHOULD.test(t) || NEXT.test(t) || WEEK.test(t))) return null; // a hybrid or running-only week is told by its own answer (js/assist.js)
  if (SHOULD.test(t)) return { kind: 'should', ...(/\brest\b/i.test(t) && !/\b(?:train|work ?out|exercise|lift|gym)\b/i.test(t) ? { rest: true } : {}) };
  if (SLEEP.test(t)) return { kind: 'sleep' };
  if (NEXT.test(t)) return { kind: 'next', tomorrow: /\btomorrow|\bkal\b/i.test(t) };
  if (WEEK.test(t)) return { kind: 'week' };
  if (/\bhow (?:do|to)\b|\bwhat is an?\b/i.test(t)) return null;
  const lift = liftIn(t, c); if (!lift) return null;
  if (BEST.test(t)) return { kind: 'best', lift };
  if (LAST.test(t)) return { kind: 'last', lift };
  if (HEAVY.test(t)) return { kind: 'weight', lift };
  return null;
}
const when = (at, now, en) => { const d = Math.round((new Date(now).setHours(12, 0, 0, 0) - new Date(at).setHours(12, 0, 0, 0)) / 864e5);
  return d <= 0 ? (en ? 'today' : 'aaj') : d === 1 ? (en ? 'yesterday' : 'kal') : d < 7 ? (en ? `on ${DAYS[new Date(at).getDay()]}` : `${DAYS[new Date(at).getDay()]} ko`) : (en ? `${d} days ago` : `${d} din pehle`); };
const AFTER_HOLD = new Set(['heavy', 'minutes', 'noKit', 'swap', 'warm', 'bored', 'remind', 'logSet', 'restDays', 'nextRest', 'length', 'howto']), FIRST_HOLD = new Set(['deload', 'programme']);
/** { reply, go, label } for an intent. A figure that is not there is said to be missing, never guessed. */
export function ownAnswer(i, c, L = 'en') {
  // A hold is said first, whatever about training was asked. Figures from the past (last lift, best, sleep, food) are still answered.
  const held = L === 'en' ? c.stop?.text : c.stop?.roman || c.stop?.text;
  const halt = held || (c.hold ? (L === 'en' ? 'The app has today as a rest day for safety.' : 'App ne aaj safety ke liye rest rakha hai.') : null);
  if (halt && AFTER_HOLD.has(i.kind)) return { reply: halt, go: 'today', label: 'Today' };
  const d = dayAnswer(i, c); if (d) return halt && FIRST_HOLD.has(i.kind) ? { ...d, reply: `${halt} ${d.reply}` } : d;
  const en = L === 'en', w = c.workout, name = c.lib?.[i.lift]?.name || '', T = (a, b) => (en ? a : b);
  const train = { go: 'train', label: 'Train' }, today = { go: 'today', label: 'Today' };
  const stop = held || (c.hold ? T('Not today. The app has today as a rest day for safety.', 'Aaj nahi. App ne aaj safety ke liye rest rakha hai.') : null);
  const nextLine = c.next ? T(`Next is ${c.next.name} on ${c.next.day}.`, `Agla ${c.next.name} hai, ${c.next.day} ko.`) : '';
  if (i.kind === 'should' || i.kind === 'heavy') {
    if (stop) return { reply: `${stop} ${T('Rest is the right call.', 'Aaram hi sahi hai.')}`, ...today };
    if (!w) return { reply: T('You have no programme yet. Pick one in Training and I will tell you each day.', 'Abhi koi programme nahi hai. Training mein ek chun lein.'), ...train };
    if (w.done) return { reply: `${T(`You already trained today: ${w.name}. That is enough.`, `Aap aaj train kar chuke hain: ${w.name}. Itna kaafi hai.`)} ${nextLine}`.trim(), ...today };
    if (w.rest) return { reply: `${T('Today is a rest day in your plan. If you feel good, you can still choose a workout.', 'Aaj plan mein rest day hai. Acha mehsoos ho to phir bhi workout chun sakte hain.')} ${nextLine}`.trim(), ...train };
    if (i.rest) return { reply: T(`Your plan has ${w.name} today, about ${w.minutes} min. If you want to rest, rest.`, `Aaj plan mein ${w.name} hai, taqreeban ${w.minutes} min. Aaram karna chahein to aaram karein.`), ...train };
    if (c.lighter) return { reply: T(`Yes, but lighter. ${c.lighter.reason || 'The app has eased today.'} Today is ${w.name}, about ${w.minutes} min.`, `Ji, lekin halka. Aaj ${w.name} hai, taqreeban ${w.minutes} min.`), ...train };
    if (c.rehab) return { reply: T(`Your ${c.rehab} rehab comes first today. Then ${w.name}, about ${w.minutes} min, as your plan has it.`, `Pehle ${c.rehab} ka rehab, phir ${w.name}, taqreeban ${w.minutes} min.`), ...train };
    if (i.kind === 'heavy' && c.mayHeavy !== true) return { reply: T(`Your plan sets the weight today, so stay with that. It is ${w.name}, about ${w.minutes} min.`, `Aaj weight plan set karta hai, wahi rakhein. ${w.name}, taqreeban ${w.minutes} min.`), ...train };
    return { reply: T(`Yes. Today is ${w.name}, about ${w.minutes} min.`, `Ji. Aaj ${w.name} hai, taqreeban ${w.minutes} min.`), ...train };
  }
  if (i.kind === 'lighter') {
    if (stop) return { reply: stop, ...today };
    return { reply: c.lighter ? (c.lighter.reason || T('The app has eased today for you.', 'App ne aaj aap ke liye halka rakha hai.')) : T('Nothing is lowering your plan today. If a weight looks low, change it when you log the set and the app builds from there.', 'Aaj plan ko kuch kam nahi kar raha. Weight kam lage to set log karte waqt badal dein.'), ...train };
  }
  if (i.kind === 'sleep') {
    const s = c.sleep || {}; if (s.last == null && s.avg == null) return { reply: T('No sleep is logged yet. Add last night in your check-in on Home.', 'Abhi neend log nahi hui. Home par check-in mein kal raat likh dein.'), ...today };
    const a = s.last != null ? T(`About ${s.last} h last night.`, `Kal raat taqreeban ${s.last} ghante.`) : T('Last night is not logged.', 'Kal raat ki neend log nahi hui.');
    return { reply: `${a}${s.n >= 2 && s.avg != null ? T(` Your average is ${s.avg} h over ${s.n} nights.`, ` ${s.n} raaton ka average ${s.avg} ghante hai.`) : ''}`, ...today };
  }
  if (i.kind === 'next') {
    const day = i.tomorrow ? DAYS[(new Date(c.now).getDay() + 1) % 7] : null;
    if (day) return { reply: `${stop ? `${stop} ` : ''}` + (c.next?.day === day ? T(`${stop ? 'If you are cleared, tomorrow' : 'Tomorrow'}, ${day}: ${c.next.name}.`, `Kal, ${day}: ${c.next.name}.`) : `${T('Tomorrow is a rest day in your plan.', 'Kal plan mein rest day hai.')} ${nextLine}`.trim()), ...train };
    if (w && !w.done && !w.rest && !stop) return { reply: `${T(`Today: ${w.name}, about ${w.minutes} min.`, `Aaj: ${w.name}, taqreeban ${w.minutes} min.`)} ${T(c.next ? `Then ${c.next.name} on ${c.next.day}.` : '', c.next ? `Phir ${c.next.day} ko ${c.next.name}.` : '')}`.trim(), ...train };
    return { reply: c.next ? `${stop ? `${stop} ` : ''}${nextLine}` : stop || T('No next workout is set. Pick your training days in Training.', 'Agla workout set nahi hai. Training mein apne din chun lein.'), ...train };
  }
  if (i.kind === 'week') {
    if (!c.week?.length) return { reply: T('No week is planned yet. Pick your training days in Training.', 'Abhi hafte ka plan nahi hai. Training mein apne din chun lein.'), ...train };
    const list = c.week.map(d => `${d.day}: ${d.name}${d.done ? T(' (done)', ' (ho gaya)') : d.today ? (stop ? T(' (resting today)', ' (aaj rest)') : T(' (today)', ' (aaj)')) : ''}`).join('\n');
    return { reply: `${stop ? `${stop}\n` : ''}${T('Your week:', 'Aap ka hafta:')}\n${list}`, ...train };
  }
  const log = own(c).filter(s => s.ex === i.lift).sort((a, b) => a.at - b.at), last = log[log.length - 1];
  if (i.kind === 'weight') {
    if (stop) return { reply: `${stop} ${T('Your weight will be ready when you are back.', 'Wapas aane par weight tayyar milega.')}`, ...today };
    const r = (() => { try { return c.rx(i.lift); } catch { return null; } })();
    if (!(r?.kg > 0)) return { reply: T(`No weight for ${name} yet. Start light, log the set, and the app sets the next one.`, `${name} ka weight abhi nahi hai. Halka shuru karein aur set log karein.`), ...train };
    return { reply: `${name}: ${r.sets} × ${r.reps} ${T('at', 'par')} ${c.fmt(r.kg)}.${r.held ? T(' Kept the same for now.', ' Abhi wahi rakha hai.') : ''}`, ...train };
  }
  if (!last) return { reply: T(`You have not logged ${name} yet, so I have no number for it.`, `${name} abhi log nahi hua, is liye number nahi hai.`), ...train };
  const dayOf = at => new Date(at).toDateString(), top = xs => xs.reduce((a, s) => (s.kg > a.kg || (s.kg === a.kg && (s.reps || 0) > (a.reps || 0)) ? s : a));
  if (i.kind === 'last') { const b = top(log.filter(s => dayOf(s.at) === dayOf(last.at))); return { reply: `${name}: ${c.fmt(b.kg)}${b.reps ? ` × ${b.reps}` : ''}, ${when(b.at, c.now, en)}.`, ...train }; }
  const b = top(log), first = top(log.filter(s => dayOf(s.at) === dayOf(log[0].at))), l = top(log.filter(s => dayOf(s.at) === dayOf(last.at)));
  return { reply: `${T('Best', 'Sab se zyada')}: ${c.fmt(b.kg)}${b.reps ? ` × ${b.reps}` : ''}.${dayOf(log[0].at) !== dayOf(last.at) ? T(` You started at ${c.fmt(first.kg)}; last time was ${c.fmt(l.kg)}.`, ` Shuru ${c.fmt(first.kg)} se kiya; pichli baar ${c.fmt(l.kg)}.`) : ''}`, ...train };
}

const n0 = x => Math.round(x).toLocaleString('en-GB'), r1 = x => Math.round(x * 10) / 10;
function dayAnswer(i, c) {
  const body = c.fmtBody || c.fmt, W = c.weight || {}, food = { go: 'food', label: 'Nutrition' }, train = { go: 'train', label: 'Train' }, home = { go: 'today', label: 'Today' }, k = i.kind;
  if (k === 'whyLoss') return { reply: `If you did not mean to lose it, see your doctor.${W.show ? ' If you are trying to, Nutrition shows your pace.' : ''}`, ...food }; // weight kept quiet (pregnancy, after a birth, eating trouble): nothing about trying to
  if (['kg', 'lost', 'tooFast', 'eta', 'goalKg', 'trend'].includes(k)) {
    if (!W.show) return { reply: 'The app keeps weight quiet for you, so I leave it out of our chat. Nutrition has your food.', ...food };
    if (k === 'goalKg') return { reply: W.goal ? `Your goal is ${body(W.goal)}.` : 'You have not set a goal weight. You can add one in Nutrition.', ...food };
    if (!(W.latest > 0)) return { reply: 'No weigh-in is logged yet. Add one in Nutrition.', ...food };
    if (k === 'kg') return { reply: `${body(W.latest)} at your last weigh-in.`, ...food };
    if (k === 'lost') { const d = r1(W.latest - W.first); return { reply: Math.abs(d) < 0.1 ? `No change yet: ${body(W.latest)}.` : `${d < 0 ? 'Down' : 'Up'} ${body(Math.abs(d))} since you started, from ${body(W.first)} to ${body(W.latest)}.`, ...food }; }
    if (W.perWeek == null) return { reply: 'I need weigh-ins at least a week apart to see your pace.', ...food };
    if (k === 'trend') { // the way it is going over the last weeks, never a verdict on it
      const v = W.perWeek, pace = `about ${body(r1(Math.abs(v)))} a week`, asked = i.up ? v > 0.05 : v < -0.05, fast = -v / W.latest * 100 > 1 ? ' That is faster than the app aims for. Your weekly check-in in Nutrition sets it for you.' : '';
      return { reply: Math.abs(v) <= 0.05 ? 'Your weight is steady at the moment.' : `${asked ? 'Yes' : `No, it is going ${v > 0 ? 'up' : 'down'}`}, ${pace}.${fast}`, ...food }; }
    if (k === 'tooFast') { const pct = -W.perWeek / W.latest * 100, pace = `about ${body(r1(Math.abs(W.perWeek)))} a week`;
      return { reply: W.perWeek > -0.05 ? 'Your weight is not going down at the moment.' : pct > 1 ? `Yes, a little: ${pace}, more than 1% of your weight. Eat a little more. Your weekly check-in in Nutrition sets it for you.` : `You are losing ${pace}. The app aims for less than 1% of your weight a week, so that is inside it. If you did not mean to lose it, see your doctor.`, ...food }; }
    if (!W.goal) return { reply: 'Set a goal weight in Nutrition and I can work it out.', ...food };
    const left = W.goal - W.latest; if (Math.abs(left) < 0.3) return { reply: 'You are there. Well done.', ...food };
    if (Math.sign(left) !== Math.sign(W.perWeek) || Math.abs(W.perWeek) < 0.05) return { reply: `You have ${body(r1(Math.abs(left)))} to go, and your weight is not moving towards it yet. Your weekly check-in in Nutrition has the next step.`, ...food };
    const wk = Math.max(1, Math.round(left / W.perWeek)); return { reply: `About ${wk} ${wk === 1 ? 'week' : 'weeks'} at your pace now. That is an estimate, not a promise.`, ...food };
  }
  if (k === 'steps') return { reply: c.steps?.today > 0 ? `${n0(c.steps.today)} so far today${c.steps.goal ? `. Your goal is ${n0(c.steps.goal)}` : ''}.` : 'No steps have come in today. Check that Apple Health is connected in Me.', ...home };
  if (k === 'water') return { reply: c.water ? `${c.water.litres} L so far. Your day's goal is ${c.water.goalL} L.` : 'No water is logged today.', ...food };
  // Today as the screens have it: the gym session unless it is a rest day, then any run (31 Dec 2026, second review: a run day read "Today is Push").
  const runs = c.runsToday || [], gymNow = c.workout && !c.workout.rest ? c.workout : null, planned = [gymNow?.name, ...runs.map(x => x.title)].filter(Boolean).join(' and ');
  if (k === 'nextRest') {
    // Someone new is offered the first workout on a rest day too: Training says "Optional today · rest day", and so does this.
    if (i.today && c.rests?.[0]) return { reply: gymNow && !gymNow.done ? `Yes, but ${gymNow.name} is there if you want it.` : 'Yes. If you feel good, you can still choose a workout.', ...train };
    if (i.today && (c.rests || c.mixed || runs.length)) return { reply: planned ? `No. Today is ${planned}.` : c.rests ? 'Nothing is planned today.' : 'Yes. If you feel good, you can still choose a workout.', ...train };
    if (!c.rests) return { reply: 'Your week in Training shows your rest days.', ...train };
    const at = c.rests.indexOf(true);
    return { reply: at < 0 ? 'None in the next week of your plan. You can always take one.' : at === 0 ? 'Today is a rest day.' : `${at === 1 ? 'Tomorrow, ' : ''}${DAYS[(new Date(c.now).getDay() + at) % 7]}. You can always rest sooner.`, ...train }; }
  if (k === 'length') {
    const w = gymNow, left = runs.filter(x => !x.done), run = left.length ? `Today's run is ${left.map(x => x.title).join(' and ')}. Training shows it.` : '';
    if (w && !w.done) return { reply: `About ${w.minutes} min: ${w.name}.${run ? ` ${run}` : ''}`, ...train };
    if (run) return { reply: run, ...train };
    if (w || runs.length) return { reply: `You already trained today: ${planned}.`, ...train };
    return { reply: c.workout ? 'Today is a rest day in your plan.' : c.mixed ? 'Nothing is planned today.' : 'You have no programme yet. Pick one in Training.', ...train }; }
  if (k === 'trained') {
    const day = at => new Date(at).toDateString(), real = (c.sessions || []).filter(s => !s.demo && !s.deleted && s.ex), want = day(c.now - (i.today ? 0 : 864e5)), names = [...new Set(real.filter(s => day(s.at) === want).map(s => c.lib?.[s.ex]?.name || s.name || 'a workout'))], last = real.reduce((a, s) => (!a || s.at > a.at ? s : a), null);
    return { reply: names.length ? `Yes: ${names.slice(0, 3).join(', ')}${names.length > 3 ? ` and ${names.length - 3} more` : ''}.` : last ? `No. Your last workout was ${when(last.at, c.now, true)}.` : 'Nothing is logged yet.', ...train }; }
  if (k === 'foodT') { const y = c.eatenToday; if (!y?.count) return { reply: 'Nothing is logged yet today.', ...food };
    return { reply: `${y.names.slice(0, 8).join(', ')}.${c.food?.hidden || !(y.kcal > 0) ? '' : ` About ${n0(y.kcal)} kcal, ${n0(y.protein)} g protein.`}`, ...food }; }
  if (k === 'proteinY' || k === 'foodY') {
    const y = c.yesterday; if (!y?.count) return { reply: 'Nothing was logged yesterday, so I cannot say.', ...food };
    const t = c.food?.target?.protein;
    if (k === 'proteinY') return { reply: `You logged ${n0(y.protein)} g${t ? ` of ${n0(t)} g. ${y.protein >= t * 0.95 ? 'Yes, you hit it.' : y.protein >= t * 0.85 ? 'Very close.' : 'Not quite.'}` : '.'}`, ...food };
    return { reply: `${y.names.slice(0, 8).join(', ')}.${c.food?.hidden || !(y.kcal > 0) ? '' : ` About ${n0(y.kcal)} kcal`}${c.food?.hidden || !(y.kcal > 0) ? '' : `, ${n0(y.protein)} g protein.`}`, ...food };
  }
  if (k === 'month') return { reply: c.month ? `${c.month} training ${c.month === 1 ? 'day' : 'days'} this month.` : 'None logged this month yet.', ...train };
  if (k === 'streak') return { reply: c.promise?.goal ? `${c.promise.done} of ${c.promise.goal} workouts done this week.` : `${c.promise?.done || 0} workouts done this week.`, ...train };
  if (k === 'pbs') { const by = new Map(); for (const s of own(c)) { const b = by.get(s.ex); if (!b || s.kg > b.kg || (s.kg === b.kg && (s.reps || 0) > (b.reps || 0))) by.set(s.ex, s); }
    const n = k2 => own(c).filter(s => s.ex === k2).length, top = [...by.values()].sort((a, b) => n(b.ex) - n(a.ex)).slice(0, 5);
    return { reply: top.length ? top.map(s => `${c.lib[s.ex]?.name || s.ex}: ${c.fmt(s.kg)}${s.reps ? ` × ${s.reps}` : ''}`).join('\n') : 'No weights are logged yet. Your first workout sets them.', ...train }; }
  if (k === 'muscles') return { reply: c.muscles?.length ? `This week: ${c.muscles.slice(0, 6).map(([m, s]) => `${m} ${s} sets`).join(', ')}.` : 'No sets are logged this week yet.', ...train };
  if (k === 'deload') return { reply: c.light?.now ? 'You are in it this week. Fewer sets, so you come back fresh.' : c.light?.inDays > 0 ? `In about ${c.light.inDays} ${c.light.inDays === 1 ? 'day' : 'days'}. It can come sooner if you get run down.` : 'None is booked. The app gives you one when your training shows you need it.', ...train };
  if (k === 'programme') return { reply: c.programme ? `${c.programme.name}${c.programme.days ? `, ${c.programme.days} days a week` : ''}.` : 'You have not picked one yet. Training has them.', ...train };
  if (k === 'ready') { const w = c.ready; return { reply: !w ? 'You have not done today\'s check-in yet. It is one tap on Home.' : `You said ${w.word} today. ${c.stop?.text || (c.hold ? 'The app has today as a rest day.' : c.lighter ? c.lighter.reason || 'Today is a little lighter.' : 'Your plan stays as it is.')}`, ...home }; }
  if (k === 'minutes' && c.workout?.rest) return { reply: 'Today is a rest day in your plan. You can still choose a workout in Training.', ...train };
  if (k === 'minutes' && c.workout?.done) return { reply: `You already trained today: ${c.workout.name}.`, ...train };
  if (k === 'minutes' && c.workout?.minutes <= i.min) return { reply: `Today is already about ${c.workout.minutes} min, so it fits.`, ...train };
  if (k === 'minutes') return { reply: `I can fit today into ${i.min} minutes. The main lifts stay and the extras go.`, acts: [{ label: `Show me ${i.min} minutes`, a: `min:${i.min}` }] };
  if (k === 'noKit') return { reply: 'No problem. Today can use moves for the kit you have.', acts: [{ label: 'Change today', a: 'changed' }] };
  if (k === 'swap') return { reply: 'Open the exercise in today\'s workout and tap Swap. You get moves for the same muscles.', ...train };
  if (k === 'warm') return { reply: 'Your workout starts with a warm-up picked for today, and the first lifts have lighter warm-up sets. Tap Start and follow it.', ...train };
  if (k === 'bored') return { reply: 'That happens. In Training you can swap single exercises, or choose another programme. Your history stays.', ...train };
  if (k === 'remind') return { reply: 'You can turn on gym reminders in Training, for the days you train.', ...train };
  if (k === 'logSet') return { reply: 'Sets are logged in your workout, so the next weight can follow from them. Open it and tap the set.', ...train };
  if (k === 'overate') return { reply: 'It happens. One day does not undo your week, and there is no need to eat less tomorrow to make up for it. Carry on as normal.', ...food };
  if (k === 'rpe') return { reply: 'It is how hard a set felt. If you could have done 2 more reps, that is 2 left, or RPE 8. The app asks it on your main lifts so the next weight fits you.', ...train };
  if (k === 'superset') return { reply: 'Two exercises back to back, then a rest. It saves time.', ...train };
  if (k === 'dropset') return { reply: 'You finish a set, take some weight off and carry on without a rest. Your plan adds them where they fit.', ...train };
  if (k === 'restDays') { const n = c.programme?.days; return { reply: n > 0 && n < 7 ? `Your plan has ${7 - n} a week. A rest day never stops you training if you want to.` : 'Your week in Training shows them.', ...train }; }
  if (k === 'howto') return { reply: `${c.lib[i.lift].name}: ${c.lib[i.lift].guide}`, ...train };
  return null;
}

/** Today and the next seven days: true on a rest day, as the calendar on Training marks it. */
export const restDays = ({ now, weekdays = [], rest = () => false, runs = () => [] }) => Array.from({ length: 8 }, (_, k) => {
  const d = new Date(now); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + k); return !(weekdays.includes(d.getDay()) && !rest(d)) && !runs(d).length; });
/**
 * Monday to Sunday as Muhammad reads it out: what was done, today, and the sessions still to come in their order.
 * plan: [{ name, optional }], log: [{ day (index), at }], weekdays: [0-6], from: { index, done } today's place in the rotation,
 * rest(key day Date) true on a day moved or rested, runs(Date) → [titles]. → { week: [{ day, name, done, today }], next: { day, name } | null }
 */
export function weekRows({ now, plan = [], log = [], weekdays = [], from = null, rest = () => false, runs = () => [] }) {
  const mon = new Date(now); mon.setHours(12, 0, 0, 0); mon.setDate(mon.getDate() - ((mon.getDay() + 6) % 7));
  const today = new Date(now).toDateString(), out = []; let next = null, i = from ? from.index + (from.done ? 1 : 0) : 0;
  const take = d => { if (!plan.length) return null; for (let n = 0; n < plan.length; n++) { const x = plan[i++ % plan.length]; if (!x.optional || d.getDay() === 6) return x; } return null; };
  for (let k = 0; k < 14; k++) { // the second week only looks for the next session
    const d = new Date(mon); d.setDate(d.getDate() + k); const key = d.toDateString(), isToday = key === today, past = !isToday && d.getTime() < now, day = DAYS[d.getDay()];
    const did = log.filter(x => new Date(x.at).toDateString() === key).map(x => plan[x.day % plan.length]?.name).filter(Boolean);
    if (did.length) { if (k < 7) out.push({ day, name: did.join(' + '), done: true, today: isToday }); continue; }
    if (past) continue;
    const gym = from && weekdays.includes(d.getDay()) && !rest(d) ? take(d) : null, names = [gym?.name, ...runs(d)].filter(Boolean);
    if (!names.length) continue;
    if (k < 7) out.push({ day, name: names.join(' + '), done: false, today: isToday });
    if (!next && !isToday) next = { day: k < 7 || DAYS[new Date(now).getDay()] !== day ? day : `next ${day}`, name: names.join(' + ') };
    if (k >= 6 && next) break;
  }
  return { week: out, next };
}
