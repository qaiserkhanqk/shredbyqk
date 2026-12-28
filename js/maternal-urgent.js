// Maternal urgent warning signs outside the Cycle screen (25 Dec 2026, Twin brief 06). Pure: no DOM, storage, network
// or clock (pass `now`). Everything here is fixed text and rules on the phone, so it works offline.
//
// Three routes reach the same immediate help:
//   inline   what she logs in Cycle (js/cycle/pregnancy.js pregnancyAlerts / postpartumAlerts); the yes/no leaves
//            Cycle only with her "use for my plan" permission (js/cycle/ui.js → fromCycle below)
//   chat     what she types to Muhammad (js/chatbot.js preRoute → chatRoute below), before any other answer
//   summary  Home's stage card, "Something feels wrong" (js/lifestage-card-ui.js → fromCard below)
//
// The hold: an urgent finding closes exercise through the one neutral record in js/exercise-safety.js
// (setUrgent(S, 'maternal', …)): the department's name, the time and the level only. This file keeps its own small
// record, S.profile.maternalHelp = { open, at, src: { chat?, card?, cycle? } }: which ROUTE reported it, never the
// symptom, a value or her words. It closes when she corrects her own entry on every route that reported it, or when
// she records that a doctor has cleared her (js/exercise-safety.js clearByDoctor). It never closes with time, and a
// day with no entry never closes it [J].
//
// Source for the signs: CDC Hear Her, urgent maternal warning signs
// (https://www.cdc.gov/hearher/maternal-warning-signs/index.html). The words to look for and the wording of the
// replies are ours and await clinician review [J]. No number is used except the ambulance numbers the app already
// shows (js/safety.js: 998 UAE, 1122 Pakistan).
import { ambulanceLine } from './safety.js';
import { setUrgent, clearUrgent } from './exercise-safety.js';
import { lifeStage } from './lifestage.js';
import { crisisNorm } from './muhammad-safety.js'; // one place for apostrophes, quotes and spellings (audit T12)

export const SOURCE = 'maternal';

/* ---------- Which stage, from what the app was told (never guessed) ---------- */
/** 'pregnant' | 'postpartum' | null. The unclear single tick counts as pregnant: every safeguard stays on. */
export function stageOf(S) {
  let ls = null; try { ls = lifeStage(S || {}); } catch { return null; }
  return ls.pregnant ? 'pregnant' : ls.postpartum || ls.breastfeeding ? 'postpartum' : null;
}

/* ---------- Typed text ---------- */
const PREG = /\b(pregnan\w*|expecting (a baby|twins|my|our)|weeks? along|trimester|hamla|haamla|hamila|umeed se)\b|حاملہ|حمل سے/i;
const POST = /\b(gave birth|given birth|after (the |my )?(birth|delivery|c[- ]?section)|since (the |my )?(birth|delivery)|post[- ]?partum|postnatal|had (my|the|a) baby|delivered (my|the|a) baby|c[- ]?section|delivery ke baad|bach+[aey]+ ki paidaish|zachgi)\b|زچگی|ڈیلیوری کے بعد|پیدائش کے بعد/i;
// "cannot keep fluids / water / anything down", in English, Roman Urdu and Urdu script. Food alone is not this sign.
const FLUIDS = new RegExp([
  String.raw`\b(can'?t|cannot|can not|unable to|not able to|couldn'?t|could not|am not able to)\b[^.?!]{0,30}\b(keep|hold)(ing)?\b[^.?!]{0,30}\b(fluids?|liquids?|water|drinks?|anything|any thing|sips?|food or drink)\b[^.?!]{0,12}\bdown\b`,
  String.raw`\bnot keeping\b[^.?!]{0,20}\b(fluids?|liquids?|water|drinks?|anything)\b[^.?!]{0,12}\bdown\b`,
  String.raw`\b(nothing|no (fluids?|water|drinks?)) (is )?stay(s|ing)? down\b`,
  String.raw`\b(throw(ing)? up|vomit(ing)?|being sick|sick)\b[^.?!]{0,30}\b(everything i drink|every sip|all (the |my )?(water|fluids?)|even water|whatever i drink)\b`,
  String.raw`\bpani (bhi |tak )?(andar )?(nahi|nahin|nai) (ruk|tik|thehr|theher|tikk)\w*`,
  String.raw`\b(kuch|kuchh) (bhi )?(pet mein |andar )?(nahi|nahin|nai) (ruk|tik|thehr|theher)\w*`,
  String.raw`\bpani (bhi )?(pee|pi)\w*[^.?!]{0,20}\b(ulti|qay|vomit)\w*`,
].join('|'), 'i');
const FLUIDS_UR = /پانی (بھی |تک )?(اندر )?نہیں (رک|ٹھہر|ٹک)|کچھ (بھی )?(پیٹ میں |اندر )?نہیں (رک|ٹھہر)/;
const SIGNS = Object.freeze([
  { id: 'fluids', stages: ['pregnant', 'postpartum'], test: t => FLUIDS.test(t) || FLUIDS_UR.test(t) },
  { id: 'heavyBleeding', stages: ['pregnant', 'postpartum'], re: /\bsoak(ing|ed)? (through )?(a |one |my |the )?pads?\b|\b(large|big) clots?\b|\bheavy bleeding\b|\bbleeding (is )?(won'?t|will not|isn'?t|is not|not) stop\w*|\bbleeding (a lot|heavily|very heavily)\b|\b(bohat|bahut|buhat) (zyada )?(khoon|bleeding)\b|بہت زیادہ خون/i },
  { id: 'bleeding', stages: ['pregnant'], re: /\bbleed(ing|s)?\b|\bblood (from|in) (my )?(vagina|underwear|pants)\b|\bkhoon aa\w*|خون آ/i },
  { id: 'leaking', stages: ['pregnant'], re: /\b(waters? (have |has )?(broke|broken)|leaking (fluid|water)|fluid (is )?leaking)\b|پانی کی تھیلی/i },
  { id: 'movement', stages: ['pregnant'], re: /\b(can'?t|cannot|can not|don'?t|do not|haven'?t|have not|not) (been )?(feel|felt|feeling) (the |my |any )?(baby|movements?|kicks?)\b|\bbaby('s| is| has)? (not|n'?t|stopped|hardly|barely|isn'?t|hasn'?t)\b[^.?!]{0,12}\bmov\w*|\bbaby (is |has been )?(moving|kicking) (less|slower)\b|\b(less|reduced|fewer) (fetal |foetal |baby )?(movements?|kicks?)\b|\b(bacha|bachay?|baby) (hil|harkat) (nahi|nahin|kam)\b|بچہ حرکت نہیں|حرکت کم/i },
  { id: 'headVision', stages: ['pregnant', 'postpartum'], re: /\b(headache[^.?!]{0,40}\b(won'?t go|will not go|getting worse|worst|not going)\b|(severe|terrible|pounding|worst) headache|blurr(ed|y) vision|flashing lights|seeing (spots|stars)|vision (is )?(blurr\w*|chang\w*)|sar (mein )?(shadeed|bohat) dard|sar phat rah\w+)\b|شدید سر درد|نظر دھندل/i },
  { id: 'swelling', stages: ['pregnant', 'postpartum'], re: /\bsudden swelling\b|\bswell\w* (of |in |on )?(my )?(face|hands?)\b|\b(face|hands?) (is |are |has |have )?(very |suddenly |really )?(swollen|puffy|swelled)\b|(chehr\w+|haath\w*) (par |mein )?(sooj|suj)\w*|چہرے پر سوجن/i },
  { id: 'belly', stages: ['pregnant', 'postpartum'], re: /\b(severe|terrible|sharp|unbearable) (belly|tummy|stomach|abdominal|abdomen) pain\b|\b(belly|tummy|stomach|abdominal) pain[^.?!]{0,30}\b(won'?t go|not going|severe)\b|pet mein shadeed dard|پیٹ میں شدید درد/i },
]);
const NAUSEA = /\b(nause\w*|morning sickness|feel(ing)? (a bit |a little |very |so )?(sick|queasy)|queasy|(being|was|been|got|am) sick|throw(ing)? up|vomit\w*|ulti\w*|matli|qay)\b|متلی|الٹی/i;
// "no bleeding", "no headache or swelling", "bleeding nahi hai": a sign she says did NOT happen is left out. Only words that
// belong to a list of signs may stand between the "no" and the sign, so "not well and bleeding" still counts (audit T13).
const LISTED = String.raw`(?:any|a|the|my|much|more|very|had|have|got|having|been|seen|is|there|or|nor|of|severe|terrible|sudden|heavy|bohat|zyada|koi|headaches?|bleeding|swelling|swollen|spotting|leaking|blurr(?:y|ed)|vision|pain|fever|nausea|vomiting|dizziness|face|hands?|large|big|clots?)`;
const NO_BEFORE = new RegExp(String.raw`\b(?:no|not|never|without|haven'?t|hasn'?t|don'?t|doesn'?t|didn'?t|isn'?t|aren'?t|koi)(?: ${LISTED}|, ${LISTED}(?=[^.?!]*\b(?:or|nor)\b))* ?$`, 'i');
const NO_AFTER = /^[\w]*\s*(?:(?:bilkul|bhi|koi|abhi|ab) )*nahi?n?(?: (?:hai|hain|hui|hua|hoti|tha|thi|ho rah\w+|aa? rah\w+|aayi?)\b|(?=\s*(?:$|[.,!?;])))|^[\u0600-\u06FF]*\s*(?:بھی |بالکل )?نہیں (?:ہے|ہیں|ہوئی|ہوا|ہو رہ|آ رہ|تھ)/i;
const denied = (t, m) => NO_BEFORE.test(t.slice(0, m.index)) || NO_AFTER.test(t.slice(m.index + m[0].length));
// Bleeding from somewhere else ("bleeding gums", a cut finger) is not the pregnancy sign, unless she names that one too.
const ELSEWHERE = /\b(?:gums?|teeth|tooth|floss\w*|brush\w*|nose|nosebleed|fingers?|knuckles?|knees?|elbow|toes?|blisters?|callus\w*|scrap(?:e|ed)|shav\w+|masoo?r\w*|da+nt\w*|na+k|ungli\w*)\b|مسوڑ|دانت|ناک|انگلی/i;
const DOWN_THERE = /\b(?:vagina\w*|underwear|pads?|down there|spotting|period)\b/i;
/** Every place a sign is named, clause by clause: true when one of them is neither denied nor somewhere else. */
function named(t, re, id) {
  for (const m of t.matchAll(new RegExp(re.source, 'gi'))) {
    if (denied(t, m)) continue;
    if (id === 'bleeding') { const from = Math.max(...[...t.slice(0, m.index).matchAll(/[.?!,;،۔]|\b(?:and|but|aur|lekin|magar)\b|اور|لیکن/g)].map(x => x.index + x[0].length), 0), rest = t.slice(m.index), to = m.index + (rest.search(/[.?!,;،۔]|\b(?:and|but|aur|lekin|magar)\b|اور|لیکن/) + 1 || rest.length + 1) - 1, clause = t.slice(/^\s*(?:it|which|that)\b/.test(t.slice(from)) ? 0 : from, to); if (ELSEWHERE.test(clause) && !DOWN_THERE.test(t)) continue; }
    return true;
  }
  return false;
}
// "I am not pregnant", "main hamla nahi hun", "the pregnancy test was negative". "No longer pregnant" and "not pregnant any
// more" stay in: a pregnancy that has just ended has the same warning signs.
const NOT_PREG = /\b(?:not|n'?t|never been|never) (?:currently |even )?(?:pregnant|expecting)\b(?! (?:any ?more|now))|\bpregnancy tests? (?:was |is |were |came back |came )?negative\b|\b(?:hamla|pregnant) nahi?n?\b(?! rah\w*)|حاملہ نہیں(?! رہ)/gi;
// Whose pregnancy? A clause that names someone else and has no "I am" in it is about them.
const KIN = String.raw`(?:wife|sister|friend|cousin|aunt|mother|mum|mom|daughter|neighbou?r|colleague|client|teammate|partner|girlfriend|biwi|behe?n|bahan|dost|saheli|bhabhi|ammi|beti|khala)`;
const OTHERS = new RegExp(String.raw`\b(?:my|our|a|his|her|meri|mera|hamari) (?:\w+ )?${KIN}\b|\b(?:she|she's|woh|wo)\b|(?:میری|ہماری) (?:بیوی|بہن|دوست|کزن|بھابھی|امی|بیٹی)`, 'i');
const SELF = /\b(?:i|i'm|i am|i've|main|mai|mein|mujhe|mujh)\b|میں (?:حاملہ|نے)|مجھے/i;
function aboutWhom(t, stage) {
  const cl = t.split(/[.?!;,،۔]+|\b(?:and|but|aur|lekin|magar)\b/).filter(c => PREG.test(c) || POST.test(c));
  if (!cl.length) return stage && !OTHERS.test(t) ? 'self' : OTHERS.test(t) && !SELF.test(t) ? 'other' : 'self';
  return cl.every(c => OTHERS.test(c) && !SELF.test(c)) ? 'other' : 'self';
}

/**
 * Read one message. stage: what the app already knows ('pregnant' | 'postpartum' | null); the message's own words
 * count too. Outside pregnancy and the time after a birth this returns null: the general routes answer.
 * about: 'other' when the pregnancy named is someone else's. The help is the same; only her own exercise is held.
 * @returns null | { level: 'urgent' | 'ordinary', stage, signs: [id], about: 'self' | 'other' }
 */
export function detect(text, { stage = null } = {}) {
  const t = crisisNorm(text); if (!t.trim()) return null;
  const said = t.replace(NOT_PREG, ' ');
  const st = PREG.test(said) ? 'pregnant' : POST.test(said) && !/\byears ago\b/.test(said) ? 'postpartum' : stage === 'pregnant' || stage === 'postpartum' ? stage : null;
  if (!st) return null;
  const signs = [];
  for (const s of SIGNS) {
    if (!s.stages.includes(st)) continue;
    if (s.test) { if (s.test(t)) signs.push(s.id); continue; }
    if (named(t, s.re, s.id)) signs.push(s.id);
  }
  if (signs.length) return { level: 'urgent', stage: st, signs, about: aboutWhom(said, stage) };
  return NAUSEA.test(t) ? { level: 'ordinary', stage: st, signs: [] } : null;
}

/* ---------- The words (fixed; offline) ---------- */
const amb = lang => ambulanceLine(lang === 'ur' ? 'ur' : lang === 'roman' ? 'roman' : 'en');
export const HELP = Object.freeze({
  fluids: {
    en: l => `If you cannot keep fluids down, get medical help now. Call your maternity unit, midwife or doctor now. If you cannot reach them, go to an emergency department or call an ambulance (${amb(l)}). Do not wait for your next appointment.`,
    roman: l => `Agar aap ke andar pani ya koi bhi mashroob nahi ruk raha to abhi tibbi madad lein. Abhi apne maternity unit, midwife ya doctor ko call karein. Rabta na ho to emergency department jayein ya ambulance bulayein (${amb(l)}). Agli appointment ka intezar na karein.`,
    ur: l => `اگر آپ کے اندر پانی یا کوئی بھی مشروب نہیں رک رہا تو ابھی طبی مدد لیں۔ ابھی اپنے میٹرنٹی یونٹ، مڈوائف یا ڈاکٹر کو کال کریں۔ رابطہ نہ ہو تو ایمرجنسی جائیں یا ایمبولینس بلائیں (${amb(l)})۔ اگلی اپائنٹمنٹ کا انتظار نہ کریں۔`,
  },
  sign: {
    en: l => `What you describe is on the list of urgent warning signs in pregnancy and after a birth. Get medical help now. Call your maternity unit, midwife or doctor now. If you cannot reach them, go to an emergency department or call an ambulance (${amb(l)}). Do not wait for your next appointment.`,
    roman: l => `Jo aap bata rahi hain woh pregnancy aur paidaish ke baad ki fori khatre ki alamaat mein shamil hai. Abhi tibbi madad lein. Abhi apne maternity unit, midwife ya doctor ko call karein. Rabta na ho to emergency department jayein ya ambulance bulayein (${amb(l)}). Agli appointment ka intezar na karein.`,
    ur: l => `جو آپ بتا رہی ہیں وہ حمل اور پیدائش کے بعد کی فوری خطرے کی علامات میں شامل ہے۔ ابھی طبی مدد لیں۔ ابھی اپنے میٹرنٹی یونٹ، مڈوائف یا ڈاکٹر کو کال کریں۔ رابطہ نہ ہو تو ایمرجنسی جائیں یا ایمبولینس بلائیں (${amb(l)})۔ اگلی اپائنٹمنٹ کا انتظار نہ کریں۔`,
  },
});
const langOf = t => (/[\u0600-\u06FF]/.test(t) ? 'ur' : /\b(hai|hain|hoon|hun|nahi|nahin|mujhe|mera|meri|aur|pani|ulti|bacha|khoon|dard|raha|rahi)\b/i.test(t) ? 'roman' : 'en');
/** The immediate-help text for a detect() result. Fluids named when that is the sign; otherwise the general line. */
export function helpText(found, lang = 'en') {
  if (found?.level !== 'urgent') return '';
  const k = found.signs.length === 1 && found.signs[0] === 'fluids' ? 'fluids' : 'sign', l = HELP[k][lang] ? lang : 'en';
  return HELP[k][l](l);
}
/**
 * The chat route: null unless the message holds an urgent maternal warning sign. Ordinary nausea returns null, so the
 * usual pregnancy answer stands and nothing is held.
 * @returns null | { body, stage, signs, lang }
 */
export function chatRoute(text, { stage = null, lang = null } = {}) {
  const f = detect(text, { stage }); if (f?.level !== 'urgent') return null;
  const l = lang || langOf(String(text));
  return { body: helpText(f, l), stage: f.stage, signs: f.signs, about: f.about, lang: l };
}

/* ---------- The neutral hold ---------- */
const ROUTES = ['chat', 'card', 'cycle'];
const rec = S => S?.profile?.maternalHelp || null;
/** A route reports an urgent finding. Returns true when anything changed. Nothing about the sign is stored. */
export function report(S, { now, from, day = null } = {}) {
  if (!S || !ROUTES.includes(from)) return false;
  const p = (S.profile ||= {}), r = (p.maternalHelp ||= { open: false, src: {} });
  const had = r.open && r.src?.[from] != null;
  // Each day's "Something feels wrong" is its own report (26 Dec 2026, audit T14): correcting today never lifts yesterday's.
  const days = from === 'card' ? [...new Set([].concat(r.src?.card ?? [], day || true))] : null;
  r.src = { ...(r.src || {}), [from]: days ? (days.length > 1 ? days : days[0]) : true };
  if (!r.open) { r.open = true; r.at = now; delete r.closedAt; }
  const fresh = setUrgent(S, SOURCE, { now });
  return fresh || !had;
}
/** A route says its finding is no longer there (her own correction). The hold lifts only when no route still reports one. */
export function withdraw(S, { now, from } = {}) {
  const r = rec(S); if (!r?.src || r.src[from] == null) return false;
  const { [from]: _, ...rest } = r.src; r.src = rest;
  if (r.open && !Object.keys(rest).length) { r.open = false; r.closedAt = now; clearUrgent(S, SOURCE, now); }
  return true;
}
/**
 * Cycle's answer, passed on only with her plan permission (js/cycle/ui.js): false, or one opaque mark per urgent entry
 * (js/cycle/pregnancy.js urgentFindingOpen), never the sign, the answer or the day. After a doctor's clearance the same
 * entries do not put the hold back; any entry the clearance did not cover does (26 Dec 2026, audit T14).
 */
export function fromCycle(S, { urgent, now } = {}) {
  const r = rec(S), was = !!r?.cycleSaid, list = v => (Array.isArray(v) ? v : v ? ['*'] : []);
  if (urgent) {
    const said = list(r?.cycleSaid), marks = list(urgent), fresh = marks.some(x => !said.includes(x));
    if (!fresh && marks.length === said.length) return false;
    if (fresh) report(S, { now, from: 'cycle' });
    S.profile.maternalHelp.cycleSaid = Array.isArray(urgent) ? [...marks] : true; return true;
  }
  if (!r) return false;
  const ch = was || r.src?.cycle != null; r.cycleSaid = false;
  return withdraw(S, { now, from: 'cycle' }) || ch;
}
/** Home's "How are you feeling today?" answer (js/lifestage-card.js FEEL). Only in pregnancy or after a birth. */
export function fromCard(S, { feel, day, now } = {}) {
  if (feel === 'wrong') return stageOf(S) ? report(S, { now, from: 'card', day }) : false;
  const r = rec(S);
  const days = [].concat(r?.src?.card ?? []); if (!days.includes(day)) return false; // only the same day's answer changed is her correction
  if (days.length === 1) return withdraw(S, { now, from: 'card' });
  const left = days.filter(d => d !== day); r.src.card = left.length > 1 ? left : left[0]; return true;
}
/** She typed an urgent sign to Muhammad. There is no "un-typing": this one closes with a doctor's clearance only. */
export const fromChat = (S, { now } = {}) => report(S, { now, from: 'chat' });

/**
 * Re-derive the neutral hold from the stored records, for start-up. Pure; safe to call any number of times.
 *   • record open, and she has since recorded a doctor's clearance → the record closes (the hold stays lifted)
 *   • record open otherwise → the hold is (re)set
 *   • record closed or absent, hold still set under this department's name → the hold is cleared
 * @returns true when S changed
 */
export function syncMaternalUrgent(S, now) {
  if (!S?.profile) return false;
  const r = rec(S), e = S.profile.exSafety, held = !!e?.urgent?.[SOURCE];
  if (r?.open) {
    if (!held && e?.clearedAt != null && e.clearedAt >= r.at) { r.open = false; r.closedAt = now; r.src = {}; return true; }
    return setUrgent(S, SOURCE, { now });
  }
  return held ? clearUrgent(S, SOURCE, now) : false;
}
/** For screens: is this department's hold on? */
export const open = S => !!rec(S)?.open;
