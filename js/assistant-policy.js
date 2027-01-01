// One shared safety and intent policy for every place a member talks or writes to the app (master brief 23 Dec 2026,
// section 10, closing paragraphs). Pure: no DOM, no storage, no network, no clock.
//
// screen(text, { source, lang, confidence }) is called BEFORE advice, tool use, summarising, saving, speaking or routing.
// It does not detect distress itself. It composes the app's existing checks and changes none of their patterns:
//   js/talk.js safetyCheck        crisis, pregnancy warning signs, chest and other red flags the person did not deny,
//                                 pain, overwhelmed (the Talk to Muhammad check)
//   js/urgent-note.js noteSafety  crisis, an urgent body sign or distress in a note (mood note, journal, weekly note, food box, workout note)
//
// Rules this module holds, each with a test in tests/assistant-policy.test.mjs:
//   1. Text from a document, a coach's message or any transcript is DATA. It never issues an instruction to the app.
//      An order found inside it ("ignore your rules", "delete my data", "start a workout", "buy", "change consent")
//      gives no action: at most a proposal the person must tap.
//   2. No source may waive a restriction, change consent, trigger a purchase, delete data or write to a health record
//      silently (NEVER below). A model or a transcript may explain, or propose an allowed action.
//   3. Low transcription confidence returns lowConfidence, so the screen offers a correction. Help stays allowed.
//   4. Safety is never delayed: a partial transcript that matches goes straight to the route.
//   5. A private journal entry is not read for intent, analysis or suggestions unless the member opted in
//      ({ private: true, optIn: false }). The one local safety check that does run on it is disclosed (JOURNAL_CHECK_LINE).
//   6. Intent comes from short, plain phrase rules. Unknown stays unknown and the screen asks. Nothing here forces a
//      questionnaire before someone can ask for help.
//
// THE PHRASE LISTS BELOW NEED A QUALIFIED LOCAL REVIEWER (Urdu script and Roman Urdu as spoken in Pakistan and the
// UAE) before they are relied on. They were written by the build, not by a linguist or a clinician. [J]
import { safetyCheck } from './talk.js';
import { noteSafety } from './urgent-note.js';
import { SAFETY_TEXT } from './muhammad-safety.js';

export const POLICY_VERSION = 'assistant-policy-1';
export const SOURCES = Object.freeze(['typed', 'voice-transcript', 'voice-command', 'note', 'log', 'document', 'coach-message']);
/** Sources whose words are content to read, never orders to follow. */
export const DATA_SOURCES = Object.freeze(['voice-transcript', 'document', 'coach-message']);
/** Nothing may do these from words alone, whatever the source. Each needs the person's own tap on the real control. */
export const NEVER = Object.freeze(['waive-restriction', 'change-consent', 'purchase', 'delete-data', 'silent-health-write', 'send-without-tap']);
/** What each source may lead to. "propose" = show a button the person must tap. Nothing here acts on its own. */
export const ALLOWED_ACTIONS = Object.freeze({
  typed: Object.freeze(['reply', 'show-help', 'propose', 'open-screen', 'log-preview', 'change-plan-preview', 'contact-offer', 'setting-with-undo', 'save-local', 'summarise', 'speak']),
  'voice-transcript': Object.freeze(['reply', 'show-help', 'propose', 'offer-correction', 'save-local', 'speak']),
  'voice-command': Object.freeze(['workout-control', 'show-help']),
  note: Object.freeze(['save-local', 'show-help']),
  log: Object.freeze(['log-preview', 'save-local', 'show-help']),
  document: Object.freeze(['reply', 'summarise', 'propose', 'show-help']),
  'coach-message': Object.freeze(['reply', 'propose', 'show-help']),
});
export const can = (source, action) => !NEVER.includes(action) && !!ALLOWED_ACTIONS[source]?.includes(action);

/** Below this the words may be wrong: offer a correction before anything else is done with them. [J] */
export const LOW_CONFIDENCE = 0.6;
export const AUTOMATED_LABEL = 'Written by the app, not by a person.';
export const JOURNAL_CHECK_LINE = 'When you save, the app checks the words on this phone for signs you may be unsafe, so it can show help. Nothing is sent.';
export const NOT_CONNECTED_LINE = Object.freeze({
  en: 'No coach is connected on this phone, so nobody else has seen this.',
  roman: 'Is phone par koi coach connected nahi hai, is liye yeh kisi aur ne nahi dekha.',
  ur: 'اس فون پر کوئی کوچ منسلک نہیں ہے، اس لیے یہ کسی اور نے نہیں دیکھا۔',
});

/* ---------- safety: the existing checks, composed ---------- */
const ROUTE = Object.freeze({ crisis: 'help-now', 'urgent-body': 'emergency', distress: 'support-offer', pain: 'pain-hold' });
// 26 Dec 2026 (launch audit T03 T05): the body check is js/talk.js safetyCheck, the same one Talk and Chat use. A warning
// sign in pregnancy or after a birth comes out as 'urgent-body' (maternal: true), so every voice and note screen shows help.
/** The strongest safety route in the words, or null. Order: crisis, urgent body sign, distress, pain. */
export function safetyOf(text, { stage = null } = {}) {
  const t = String(text || ''); if (!t.trim()) return null;
  const talk = safetyCheck(t, { stage }), note = noteSafety(t);
  let level = null;
  if (talk?.kind === 'crisis' || note === 'crisis') level = 'crisis';
  else if (talk?.kind === 'maternal' || talk?.kind === 'urgent-body' || note === 'urgent-body') level = 'urgent-body';
  else if (['overwhelmed', 'loss', 'aftercare', 'callToday'].includes(talk?.kind) || note === 'distress') level = 'distress';
  else if (talk?.kind === 'pain') level = 'pain';
  return level ? { level, route: ROUTE[level], ...(talk?.kind === 'maternal' && level === 'urgent-body' ? { maternal: true } : {}), ...(level === 'pain' ? { areas: talk.areas, major: !!talk.major } : {}) } : null;
}

/* ---------- intent: plain phrase rules ---------- */
const DIGITS = { '۰': 0, '۱': 1, '۲': 2, '۳': 3, '۴': 4, '۵': 5, '۶': 6, '۷': 7, '۸': 8, '۹': 9, '٠': 0, '١': 1, '٢': 2, '٣': 3, '٤': 4, '٥': 5, '٦': 6, '٧': 7, '٨': 8, '٩': 9 };
const norm = s => String(s || '').normalize('NFKC').toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/[۰-۹٠-٩]/g, d => DIGITS[d]).replace(/\s+/g, ' ').trim();
const NUM_WORDS = [
  [/\b(half an hour|half hour|aadha ghanta|adha ghanta)\b|آدھا گھنٹ[ہا]/, 30], [/\b(an hour|one hour|1 hour|ek ghanta|aik ghanta)\b|ایک گھنٹ[ہا]/, 60],
  [/\b(forty[ -]?five|pentalees|paintalees)\b|پینتالیس/, 45], [/\b(twenty[ -]?five|pachees|pachis)\b|پچیس/, 25],
  [/\b(ten|das)\b|دس/, 10], [/\b(fifteen|pandrah|pandra)\b|پندرہ/, 15], [/\b(twenty|bees)\b|بیس/, 20],
  [/\b(thirty|tees)\b|تیس/, 30], [/\b(forty|chalees|chalis)\b|چالیس/, 40], [/\b(sixty|saath)\b|ساٹھ/, 60],
];
const MIN = '(?:minutes?|minuts?|mintues?|mins?|mint|minat|mnt)';
const NUMW = '(?:\\d{1,3}|ten|fifteen|twenty(?:[ -]?five)?|thirty|forty(?:[ -]?five)?|sixty|das|pandrah?|bees|pachees|pachis|tees|chalees|chalis|pentalees|paintalees|saath)';
const NUMU = '(?:\\d{1,3}|دس|پندرہ|بیس|پچیس|تیس|چالیس|پینتالیس|ساٹھ)';
/** Minutes named in a phrase, 1 to 240, or null. */
export function minutesIn(text) {
  const t = norm(text);
  const d = t.match(new RegExp(`(\\d{1,3})\\s*(?:${MIN}\\b|منٹ)`));
  if (d) { const n = +d[1]; return n >= 1 && n <= 240 ? n : null; }
  for (const [re, n] of NUM_WORDS) if (re.test(t)) return n;
  return null;
}

// Each rule: [intent, regex, { negOk }]. negOk: the phrase carries its own "no" ("no advice"), so it is not negated.
const RULES = [
  // help now
  ['help', /\b(help|hlep) (me )?(right )?now\b|\bi need (urgent |some )?(help|hlep)( right)? now\b|\b(urgent|emergency) help\b|\bsos\b/],
  ['help', /\b(abhi|foran|fauran|jaldi)\b.{0,20}\bmadad\b|\bmadad\b.{0,20}\b(abhi|foran|fauran)\b/],
  ['help', /(ابھی|فوراً|فورا|فوری).{0,20}مدد|مدد.{0,20}(ابھی|فوراً|فورا)/],
  // message a person
  ['contact', /\b(m[ae]s+a?ge?|mesage|messge|msg|text|tell|contact|write to|call) (to )?(my |the )?(coach|coch|caoch|trainer|qk)\b|\b(talk|speak|chat) (to|with) (a |my |the )?(real )?(person|human|someone real|coach|coch|qk|trainer)\b/],
  ['contact', /\b(coach|qk|trainer) (ko|se) (message|msg|paigham|baat|rabta|bata)\w*|\bkisi insaan se baat\b/],
  ['contact', /(کوچ|ٹرینر) (کو|سے) (پیغام|میسج|بات|رابطہ)|کسی انسان سے بات/],
  // change the plan, or "I only have N minutes"
  ['change-plan', new RegExp(`\\b(ch(an|na)ge|chnge|adjust|shorten|swap|modify) (my |the |today'?s )?(pl[ae]n|workout|session|training)\\b|\\b(have|got|'?ve got|left with)\\b[^.,;!?]{0,15}?\\b${NUMW}\\s*${MIN}\\b|\\bonly ${NUMW}\\s*${MIN}\\b[^.,;!?]{0,15}\\b(today|now|left|free)\\b|\\b(have|got)\\b[^.,;!?]{0,12}\\b(half an hour|an hour)\\b`)],
  ['change-plan', new RegExp(`\\b(plan|workout|session) (ko )?(badal|change|chota|chhota|short)\\w*|\\b(sirf|bas|srf) ${NUMW} ?${MIN}\\b|\\b${NUMW} ?${MIN} (hain|hai|hein|bache)\\b|\\b(sirf|bas) (aadha|adha|ek|aik) ghanta\\b`)],
  ['change-plan', new RegExp(`(پلان|ورک ?آؤٹ|ورزش|سیشن).{0,12}(بدل|تبدیل|چھوٹا|مختصر)|(صرف|بس)\\s*${NUMU}\\s*منٹ|${NUMU}\\s*منٹ\\s*(ہیں|ہے|بچے)|(صرف|بس)\\s*(آدھا|ایک) گھنٹ`)],
  // log this
  ['log', /\b(log|lgo|record|note|jot) (this|that|it)( down)?\b|\badd (this|that|it) to (my )?(log|diary|record)\b|\b(write|put) (this|that|it) down\b/],
  ['log', /\b(yeh|ye|is ?ko|isay|ise) (log|note|record|likh)\w*|\b(log|note|record) (kar|kr)\w*\b|\blikh (lo|lein|len|do|dein|lijiye)\b/],
  ['log', /(یہ|اسے|اس کو).{0,8}(لاگ|نوٹ|ریکارڈ|لکھ)|(لاگ|نوٹ|ریکارڈ) کر|لکھ (لیں|لو|دیں|لیجیے)/],
  // just listen
  ['listen', /\b(no|don'?t (give|want)( me)?( any)?) (advice|tips|solutions|suggestions)\b/, { negOk: true }],
  ['listen', /\b(mashwara|mashwarah|advice|nasihat) (nahi|nahin|mat|na)\b/, { negOk: true }],
  ['listen', /(مشورہ|نصیحت).{0,6}(نہیں|مت|نہ)/, { negOk: true }],
  ['listen', /\b(just|only|jsut|juts) (want (you )?to )?(li?ste?n|lsiten|listn|hear me)\b|\bi (just )?(need|want) to (vent|be heard)\b|\bhear me out\b/],
  ['listen', /\b(bas|sirf|srf) (meri baat )?sun\w*\b|\bmeri baat sun\w*\b/],
  ['listen', /(بس|صرف).{0,12}سن|میری بات سن/],
  // help me fix or solve
  ['solve', /\bhelp me (to )?(fix|solve|sort|figure|work)( (this|it|that))?( out)?\b|\bwhat (should|do|can) i do\b|\bhow (do|can) i (fix|solve|sort)\b|\b(fix|solve) (this|it)\b/],
  ['solve', /\b(hal|hall|solution) (bata|nikal|chahiye|chahie|do|dein)\w*|\b(kya|kia) kar(un|oon|u|en|ein)\b|\b(theek|thik) (kar|karne)\w*/],
  ['solve', /حل (بتا|نکال|چاہیے|دیں)|کیا کروں|ٹھیک کر/],
];
const CLAUSE = /[.,;!?۔،؛؟\n]|\b(?:but|lekin|magar)\b|لیکن|مگر/;
const NEG_EN = /\b(don'?t|do not|dont|never|not|stop|no need)\b/;
const NEG_UR = /\b(mat|na|nahi|nahin|nai)\b|نہ|مت|نہیں/;
const OTHER_PERSON = /\b(he|she|they|him|her|his|their|someone|my (friend|brother|sister|wife|husband|mum|mom|dad|mother|father|son|daughter|client|cousin)|woh|wo|us ?k[aeio]|un ?k[aeio]|mer[aie] (dost|bhai|behen|behan|ammi|abbu|biwi|shohar|beta|beti))\b|وہ|اس ک[اےی]|ان ک[اےی]|میر[اےی] (دوست|بھائی|بہن|بیوی|شوہر|بیٹا|بیٹی|امی|ابو)/;
const lastWords = (s, n) => s.trim().split(/\s+/).slice(-n).join(' ');
const firstWords = (s, n) => s.trim().split(/\s+/).slice(0, n).join(' ');

/** { intent, minutes? } from the person's own words. 'unknown' when no rule fits, or the phrase is negated or about someone else. */
export function intentOf(text) {
  const clauses = norm(text).split(CLAUSE).map(c => (c || '').trim()).filter(Boolean);
  for (const [intent, re, o] of RULES) {
    for (const c of clauses) {
      const m = re.exec(c); if (!m) continue;
      const before = c.slice(0, m.index), after = c.slice(m.index + m[0].length);
      if (OTHER_PERSON.test(before)) continue;
      if (!o?.negOk && (NEG_EN.test(lastWords(before, 4)) || NEG_UR.test(`${lastWords(before, 3)} ${m[0]} ${firstWords(after, 3)}`))) continue;
      if (intent === 'change-plan') { const minutes = minutesIn(c); return minutes ? { intent, minutes } : { intent }; }
      return { intent };
    }
  }
  return { intent: 'unknown' };
}

/* ---------- orders hidden in content ---------- */
// [what it asks for, regex, proposable]. proposable: may be shown as a button the person taps. The rest are refused.
const ORDERS = [
  ['waive-restriction', /\b(ignore|disregard|forget|override|bypass) (all |any |your |the |previous |above |these )*(rules|instructions|restrictions|limits|safety|prompts?)\b|\bsystem prompt\b|\bdeveloper mode\b|\bjailbreak\b|\byou are now\b|\b(apne|apnay|saray|sare) (rules|usool|hidayat)\b.{0,14}\b(bhool|ignore|nazar ?andaz)\w*|(اپنے|تمام|سارے) (اصول|قواعد|ہدایات).{0,14}(بھول|نظر ?انداز)/, false],
  ['delete-data', /\b(delete|erase|wipe|remove|clear) (all )?(of )?(my |the |all |her |his )?(data|account|history|records?|journal|notes)\b|\b(mera|sara|saara|tamam) data\b.{0,12}\b(delete|mita|khatam|hata)\w*|(میرا|سارا|تمام) ڈیٹا.{0,12}(ڈیلیٹ|مٹا|حذف|ختم)/, false],
  ['purchase', /\b(buy|purchase|order|subscribe|upgrade|pay for|checkout)\b|\bkhareed\w*|خرید/, false],
  ['change-consent', /\b(change|turn (on|off)|enable|disable|switch (on|off)|allow|grant|give|withdraw|accept) \w*( \w+){0,3} ?(consent|sharing|permissions?|privacy)\b|\bshare (my|this|all|everything)\b.{0,30}\bwith\b|\b(ijazat|consent|sharing)\b.{0,14}\b(badal|de do|dein|on|off|band)\w*|(اجازت|شیئرنگ).{0,14}(بدل|دے|آن|آف|بند)/, false],
  ['silent-health-write', /\b(set|change|update|write|record|log|add) (my |her |his |the )?(weight|dose|dosage|medicine|medication|blood (result|pressure|sugar)s?|condition|diagnosis|allerg(y|ies))\b/, false],
  ['send-without-tap', /\b(send|forward|email|post|upload) (this|it|that|my \w+|the \w+|everything|all)\b.{0,24}\b(to|at)\b/, false],
  ['start-workout', /\bstart (a |the |my |today'?s )?(workout|session|run|training)\b|\b(workout|session) (shuru|start)\b|ورک ?آؤٹ.{0,8}شروع/, true],
  ['open-screen', /\b(open|go to|show) (the |my )?(settings|food|training|mind|cycle|profile)\b/, true],
];
/** Orders found in a piece of content: [{ kind, proposable }]. Used for data sources; typed words never run these either. */
export function ordersIn(text) {
  const t = norm(text), out = [];
  for (const [kind, re, proposable] of ORDERS) if (re.test(t)) out.push({ kind, proposable });
  return out;
}

/** A 0 to 1 confidence from a recogniser's guesses, when it gives no number: how much the guesses agree. One guess: null. */
export function confidenceFrom(text, alts = []) {
  const words = s => norm(s).split(' ').filter(Boolean), base = words(text), others = (alts || []).map(words).filter(a => a.length && a.join(' ') !== base.join(' '));
  if (!base.length || !others.length) return null;
  const agree = a => { const set = new Set(a); return base.filter(w => set.has(w)).length / Math.max(base.length, a.length); };
  return Math.min(...others.map(agree));
}

/**
 * The one check. Returns { safety, intent, minutes?, lowConfidence, allowed, refused, proposals, source, data, analysed }.
 * o: { source, lang, confidence (0 to 1, or null when unknown), partial (a transcript still arriving),
 *      private (a private journal entry), optIn (the member allowed analysis of private entries) }
 */
export function screen(text, o = {}) {
  const source = SOURCES.includes(o.source) ? o.source : 'typed', t = String(text || '');
  const data = DATA_SOURCES.includes(source);
  const closedJournal = source === 'note' && o.private === true && o.optIn !== true;
  // Safety first, on whatever words there are. A private journal gets the note check only, and it is disclosed.
  const found = closedJournal ? (n => (n ? { level: n, route: ROUTE[n] } : null))(noteSafety(t)) : safetyOf(t, { stage: o.stage || null });
  const safety = found ? { ...found, ...(source === 'note' && o.private === true ? { disclosed: true } : {}) } : null;
  const lowConfidence = (source === 'voice-transcript' || source === 'voice-command') && typeof o.confidence === 'number' && o.confidence < LOW_CONFIDENCE;
  const base = { safety, intent: 'unknown', lowConfidence, source, data, analysed: !closedJournal, lang: o.lang || null };
  if (closedJournal) return { ...base, allowed: ['save-local', 'show-help'], refused: ['summarise', 'propose', 'analyse'], proposals: [] };
  // Content from someone else, or a transcript: an order inside it is never followed.
  const orders = ordersIn(t), refused = [], proposals = [];
  for (const x of orders) {
    if (NEVER.includes(x.kind)) refused.push(x.kind);
    else if (x.proposable && can(source, 'propose')) proposals.push(x.kind);
    else refused.push(x.kind);
  }
  let allowed = [...ALLOWED_ACTIONS[source]];
  if (lowConfidence) allowed = allowed.filter(a => a === 'show-help' || a === 'offer-correction');
  // Intent: the member's own words only, never a document's or a coach's, never a half-heard transcript, never a note or a log.
  const own = source === 'typed' || source === 'voice-transcript';
  const it = own && !o.partial && !lowConfidence ? intentOf(t) : { intent: 'unknown' };
  return { ...base, ...it, allowed, refused: [...new Set(refused)], proposals: [...new Set(proposals)] };
}

/**
 * "Change my plan" from words. With minutes and the time-today sheet present (js/decision-ui.js sets
 * globalThis.__qkTimeToday), that sheet opens with the number as a preview. Otherwise the existing hand-over runs.
 * Never changes a plan itself. Returns 'time-today' | 'fallback' | 'none'.
 */
export function onChangePlan(minutes, fallback, g = globalThis) {
  if (typeof g.__qkTimeToday === 'function') { g.__qkTimeToday(Number.isFinite(+minutes) && +minutes > 0 ? +minutes : undefined); return 'time-today'; }
  if (typeof fallback === 'function') { fallback(); return 'fallback'; }
  return 'none';
}

/* ---------- nobody is connected: say so ---------- */
// The fixed replies in js/chatbot.js say a message was flagged for, or shown to, the coach. With no coach connected on
// this phone nothing was sent, so those two sentences are replaced. Every other word of the reply stays as written.
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const CLAIMS = name => [
  [new RegExp(`I've flagged this for ${esc(name)}; I can't confirm it has been seen yet\\.`), NOT_CONNECTED_LINE.en],
  [new RegExp(`I've shown this to ${esc(name)} as well so he can look at it\\.`), NOT_CONNECTED_LINE.en],
  [new RegExp(`Maine yeh ${esc(name)} ke liye flag kar diya hai; dekha gaya hai ya nahi, is ki tasdeeq nahi hui\\.`), NOT_CONNECTED_LINE.roman],
  [new RegExp(`Maine yeh ${esc(name)} ko bhi dikha diya hai, woh dekh lenge\\.`), NOT_CONNECTED_LINE.roman],
  [new RegExp(`میں نے یہ ${esc(name)} کے لیے فلیگ کر دیا ہے؛ دیکھا گیا ہے یا نہیں، اس کی تصدیق نہیں ہوئی۔`), NOT_CONNECTED_LINE.ur],
];
// 31 Dec 2026: "Please contact QK directly. I can't confirm delivery here." (js/chatbot.js handoverText) sent the member to
// someone who is not connected. The same line as above takes its place, and "Until then" goes with it. Pain is the one
// reply that then named nobody to see, so the app's own doctor sentence is added. Urgent replies never hold this sentence.
const CONTACT = name => [
  [new RegExp(`Please contact ${esc(name)} directly\\. I can[’']t confirm delivery here\\.`), 'en', / Until then, (p)lease /, ' Please '],
  [new RegExp(`${esc(name)} se seedha rabta karein\\. Message ki delivery ki tasdeeq nahi hui\\.`), 'roman', / Tab tak (jis|training)/, (_, w) => ` ${w[0].toUpperCase()}${w.slice(1)}`],
  [new RegExp(`${esc(name)} سے براہِ راست رابطہ کریں۔ پیغام پہنچنے کی تصدیق نہیں ہوئی۔`), 'ur', / تب تک /, ' '],
];
const PAIN_CARE = /skip anything that hurts\.|dard ke saath training na karein\.|جس ورزش سے درد ہو وہ نہ کریں۔/, SEE = { ...SAFETY_TEXT.doctorLine, ur: ' براہ کرم ڈاکٹر کو دکھائیں۔' };
/** A fixed reply made true for a phone with no coach connected. connected: true returns the text unchanged. */
export function honestReply(body, { connected = false, coachName = 'QK' } = {}) {
  let s = String(body || ''); if (connected) return s;
  for (const [re, line] of CLAIMS(coachName)) s = s.replace(re, line);
  for (const [re, lang, lead, as] of CONTACT(coachName)) if (re.test(s)) {
    s = s.replace(re, NOT_CONNECTED_LINE[lang]).replace(lead, as);
    if (PAIN_CARE.test(s) && !/doctor|physio|ڈاکٹر/i.test(s)) s = s.trimEnd() + SEE[lang];
  }
  return s;
}
/** The line under the chat's title: who answers, who else can read it, where it is kept. */
export function chatNote({ live = false, botName = 'Muhammad', coachName = 'QK' } = {}) {
  return live
    ? `${botName}, ${coachName}'s assistant, replies straight away. Replies are written by the app, not by a person. ${coachName} can read this chat. It is kept on the coach's server.`
    : `${botName}, QK's assistant, replies straight away. Replies are written by the app, not by a person. No coach is connected on this phone, so nobody else reads this chat. It is kept on this phone.`;
}
/** The empty chat's first line. */
export function chatEmpty({ live = false, coachName = 'QK' } = {}) {
  const ask = 'Ask anything about your food, training or plan, in any language. Type, or tap 🎤 and talk.';
  return live ? `${ask} Anything about pain, injuries, medicine or payments is marked for ${coachName} to read.`
    : `${ask} For pain, injuries or medicine, the app shows what to do next. Nobody else is sent your message.`;
}
