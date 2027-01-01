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
const PREG = /\b(pregn[ae]n\w*|pregnat|preggo|preg|positive (?:pregnancy )?test|(?:chauth\w*|pa+nch?w\w*|cha?t+[aey]|sa+tw\w*|a+thw\w*|nauw\w*) mahin\w+|\d+ (?:weeks?|wks?|w) preg\w*|hamal (?:hai|mein|main|ke|ka)(?! (?:baad|zaya|gir))|expecting (a baby|twins|my|our)|weeks? along|trimester|hamla|haamla|hamila|umeed se|my placenta)\b|حاملہ|(?:چوتھا|پانچواں|چھٹا|ساتواں|آٹھواں|نواں) مہینہ|حمل (?:سے|میں|ہے|کا|کے)(?! (?:ضائع|بعد))/i;
// "28 weeks and the baby has not moved", "bleeding at 9 weeks": a week count with a warning sign. Not "in 6 weeks", "3 weeks ago", "6 weeks postpartum".
const WEEKS = /(?<!\b(?:in|for|past|last|every|after|next|within|of|about) )\b(?:[4-9]|[123]\d|4[0-2]) ?(?:weeks?|wks?|w|hafte|hafton)\b(?! (?:ago|old|post|pp\b|after|later|into|of|since|programme|program|plan|challenge|out))/i;
const POST = /\b(the birth|had (?:my|our) (?:lil|little) one|had our baby|baby is \d+ (?:days?|weeks?|wks?|months?|mnths?)|paida hu[ea]|since (?:he|she) was born|new mum|new mom|(?:having|had) the baby|motherhood|baby is here|delivery (?:ko|hui|hue)|(?:baby|bacha) hua hai|since having (?:my |the |a )?(?:baby|him|her|them)|had (?:the |my )?baby|had (?:him|her) \d+|post miscarriage|pp|gave birth|given birth|giving birth|(?:baby|bacha) (?:came|arrived|was born)|(?:after|since) (?:having )?(?:the |my |our )?baby|baby blues|post[- ]?natal\w*|bach+a+ hone ke baad|after (the |my )?(birth|delivery|c[- ]?section)|since (?:the |my )?(?:epidural|birth|delivery)|post[- ]?partum|postnatal|had (my|the|a) baby|delivered (my|the|a) baby|c[- ]?section|delivery ke (?:\d+ \w+ )?baad|bacha \d+ (?:din|hafte|mahine) ka|baby (?:came|arrived)|daughter arrived|son arrived|chilla|since baby|stitches from (?:the |my )?birth|(?:had|have) a newborn|with a newborn|bach+[aey]+ ki paidaish|zachgi)\b|زچگی|ڈیلیوری کے بعد|پیدائش کے بعد/i;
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
const HEAVY = [
  String.raw`\bsoak\w*[^.?!]{0,20}\bpads?\b|\bpads?\b[^.?!]{0,20}\b(?:fills?|filling|soaked|every (?:hour|half|\d+)|badal\w* p\w+)\b|\bhar ghante pad\b`,
  String.raw`\b(?:large|big|huge|massive|passing|passed|blood) (?:massive |big |huge |large |blood )*clots?\b|\bclots?\b[^.?!]{0,15}\b(?:size|golf|big)\b`,
  String.raw`\bheavy bleed\w*|\bbleed\w*(?: (?!no\b|not\b|and\b|or\b)\w+){0,5}? (?:heav(?:y|ily)|a lot|loads|lots|so much|like crazy|through|thru|more than a period)\b`,
  String.raw`\bbleeding (?:is )?(?:won'?t|will not|isn'?t|is not|not) stop\w*|\b(?:lots of|so much|too much|loads of) blood\b|\bblood everywhere\b|\bbright red and heavy\b|\bpads? bhar\w*\b|\bbleeding through my clothes\b`,
  String.raw`\b(?:bohat|bahut|buhat|boht) (?:zyada )?(?:khoon|bleeding)\b|\b(?:khoon|bleeding)(?: \w+){0,2}? (?:bohat|bahut) zyada\b|\b(?:khoon|bleeding) (?:ruk|band|rukk|rok) nahi\w*|\b(?:khoon|bleeding) nahi\w* (?:ruk|band)\w*`,
  'بہت (?:زیادہ )?خون|(?:خون|بلیڈنگ) (?:نہیں رک|بند نہیں|رک نہیں)',
].join('|');
const HOT = String.raw`\b(?:temp\w*|fever|bukhar)\b[^.?!]{0,15}\b(?:3[89]|4[01]|10[0-4])(?:\.\d)?\b|\b(?:3[89]|4[01]|10[0-4]) (?:fever|bukhar|temp\w*)\b|\bburning up\b|تیز بخار`;
const SIGNS = Object.freeze([
  { id: 'fluids', stages: ['pregnant', 'postpartum'], test: t => FLUIDS.test(t) || FLUIDS_UR.test(t) },
  { id: 'heavyBleeding', stages: ['pregnant', 'postpartum'], re: new RegExp(HEAVY, 'i') },
  // CDC Hear Her, after pregnancy: a fever, or a discharge that smells bad. Only when the message itself speaks of the birth
  // or loss, so a cold months later does not close exercise. [J] In pregnancy a high fever only.
  { id: 'infection', saidNow: true, stages: ['postpartum'], re: new RegExp(String.raw`${HOT}|\b(?:fever|bukhar|chills|shivering)\b|\bhad? a temp\b|بخار|\b(?:discharge|smell)\b[^.?!]{0,20}\b(?:smell\w*|foul|not normal)\b|\b(?:smelly|foul\w*|bad[- ]smelling|badbu\w*(?: wala)?) discharge\b|\b(?:wound|scar|stitches|taank\w+)\b[^.?!]{0,20}\b(?:pus|ooz\w+|hot|leaking|smell\w*|peep)\b|بدبودار`, 'i') },
  { id: 'fever', saidNow: true, stages: ['pregnant'], re: new RegExp(HOT, 'i') },
  { id: 'bleeding', stages: ['pregnant'], re: /\bbleed(?:ing|s)?\b|\bbled\b|\bspotting\b(?! (?:partner|me|you|him|her|for|at the bench))|\bfresh blood\b|\bpink when i wipe\b|\bblood (?:from|in) (?:my )?(?:vagina|underwear|pants)\b|\b(?:there's|there is|red|some|seeing|see) (?:\w+ )?blood\b(?! (?:pressure|test|sugar|work|group|type))|\bblood when i wipe\b|\bbrown discharge\b|\bkhoon (?:aa\w*|aya\w*|hai)|خون (?:آ|ہے)|بلیڈنگ/i },
  { id: 'leaking', alone: true, stages: ['pregnant'], re: /\b(?:my |the )?waters? (?:have |has |just )*(?:broke|broken|went|gone)\b(?! (?:down|bottle|cold|off|warm))|\bgush of (?:water|fluid)\b|\bpa+ni toot\w*|پانی ٹوٹ|\bcord is (?:hanging|out|coming)\b|\bleaking (?:fluid|water)\b|\bfluid (?:is )?leaking\b|\bpani ki (?:theli|thaili)\b|پانی کی تھیلی/i },
  { id: 'movement', alone: true, stages: ['pregnant'], re: /\b(?:can'?t|cannot|can not|don'?t|do not|haven'?t|have not|not|no longer|stopped)(?: been)? (?:feel|felt|feeling) (?:the |my |any |him |her )*(?:baby|movements?|kick\w*|mov\w*)\b|\bbaby(?:'s| is| has)? ?(?:not|n'?t|stopped|hardly|barely|isn'?t|hasn'?t)\b[^.?!]{0,12}\b(?:mov|kick)\w*|\bbaby(?:'s)? (?:is |has )?(?:been )?(?:moving|kicking) (?:a lot |much |a bit |way |far )?(?:less|slower)\b|\b(?:baby|bacha|bachay?) (?:bohat |bahut )?kam (?:hil|move)\w*|\b(?:less|reduced|fewer) (?:fetal |foetal |baby )?(?:movements?|kicks?)\b|\b(?:bach+a|bachay?|baby) (?:(?:hil|harkat)(?: kar)? (?:nahi|nahin|kam)|nahi\w* (?:hil|harkat))|بچ[ہے] (?:کی )?حرکت (?:محسوس )?نہیں|\bharkat (?:mehsoos )?(?:nahi|kam)\b|\bno (?:baby )?movements? (?:today|since|all day)\b|\bgone (?:very )?quiet in there\b|حرکت کم/i },
  { id: 'contractions', stages: ['pregnant'], re: /\b(?:contractions?|tightenings?)\b[^.?!]{0,15}\b(?:every|regular|\d+ min\w*|getting closer)\b/i },
  { id: 'fall', saidNow: true, stages: ['pregnant'], re: /\b(?:fell|fallen|landed|hit|kicked)\b[^.?!]{0,30}\b(?:on|in) my (?:belly|bump|stomach|tummy)\b|\bfell down (?:the )?stairs\b/i },
  // CDC Hear Her: fainting, trouble breathing, chest pain, a swollen painful leg. Named with the pregnancy, birth or loss; otherwise the general route answers.
  { id: 'collapse', saidNow: true, stages: ['pregnant', 'postpartum'], re: /\bseizures?\b|\bconvulsions?\b|\bhad a fit\b|\b(?:going|about) to (?:pass out|faint)\b|\b(?:i|just|nearly|almost) (?:\w+ )?(?:passed out|fainted|blacked out)\b|\bfeel(?:ing)? faint\b|\bchest (?:pains?|hurts?|is (?:so |very |really )?tight|tightness)\b|\b(?:can'?t|cannot|trouble|hard to) breath\w*(?: properly)?\b/i },
  { id: 'leg', saidNow: true, stages: ['pregnant', 'postpartum'], re: /\b(?:one|left|right) (?:leg|calf)\b[^.?!]{0,20}\b(?:swollen|swelling|red|hot)\b/i },
  // NICE NG133: 160/110 or more in pregnancy is severe and needs same-day hospital care. Lower readings go to the net below.
  { id: 'pressure', saidNow: true, stages: ['pregnant', 'postpartum'], re: /\b(?:1[6-9]\d|2\d\d) ?(?:\/|over) ?\d{2,3}\b|\b1[2-5]\d ?(?:\/|over) ?1[1-9]\d\b/i },
  { id: 'headVision', stages: ['pregnant', 'postpartum'], re: /\b(?:headache[^.?!]{0,40}\b(?:won'?t go|will not go|getting worse|worst|not going)\b|(?:severe|terrible|pounding|worst|really bad|bad) headache|head is killing me|blurr(?:ed|y) vision|flashing lights|see(?:ing)? (?:spots|stars|flashes)|vision (?:is )?(?:blurr\w*|chang\w*)|sar (?:mein )?(?:shadeed|bohat) dard|sar phat rah\w+|dhundla nazar)\b|شدید سر درد|سر میں شدید درد|نظر دھندل/i },
  { id: 'swelling', stages: ['pregnant', 'postpartum'], re: /\bsudden swelling\b|\bswell\w* (?:of |in |on )?(?:my )?(?:face|hands?)\b|\b(?:face|hands?) (?:is |are |has |have )?(?:very |suddenly |really )?(?:swollen|puffy|swelled)\b|(?:chehr\w+|haath\w*) (?:par |mein )?(?:sooj|suj)\w*|چہرے پر سوجن/i },
  { id: 'belly', stages: ['pregnant', 'postpartum'], re: /\b(?:severe|terrible|sharp|unbearable) (?:belly|tummy|stomach|abdominal|abdomen) pain\b|\b(?:belly|tummy|stomach|abdominal) pain[^.?!]{0,30}\b(?:won'?t go|not going|severe|so bad|unbearable)\b|\bsharp pain\b[^.?!]{0,20}\b(?:side|tummy|belly)\b|\bshoulder tip pain\b|pet mein shadeed dard|پیٹ میں شدید درد/i },
]);
// Not hers, not now, or only asked about: "my husband has a fever", "call if I have heavy bleeding", "signs like bleeding".
const NOT_HERS = /\b(?:husband|hubby|shohar|baby|bach+[aey]|toddler|son|daughter|kid|child|newborn|he|dog|cat)(?:'s)?(?: (?:has|had|is|got|with|hai|also|a|an|the|high|bad|running|been|cut|himself|and|now|having|getting|very|usko|uska|ko|saal|2|on|of))* ?$/i;
const ONLY_IF = /\b(?:(?:call|ring|come in|go in|worry|told|said)\b[^.?!]{0,25}\b(?:if|when) (?:i|you) (?:have|get|see|start|had|notice)(?: any)?|(?:signs?|symptoms?|things) (?:like|such as|of)|(?:is|are) (?:a |an )?(?:miscarriages?|periods?|birth) always)(?: (?:any|heavy|a lot of|some))* $/i;
const OVER = /\b(?:all |is |it's |she's |i'm )?(?:fine|good|ok|okay|stopped|gone) now\b/i;
const NAUSEA = /\b(nause\w*|morning sickness|feel(ing)? (a bit |a little |very |so )?(sick|queasy)|queasy|(being|was|been|got|am) sick|throw(ing)? up|vomit\w*|ulti\w*|matli|qay)\b|متلی|الٹی/i;
// "no bleeding", "no headache or swelling", "bleeding nahi hai": a sign she says did NOT happen is left out. Only words that
// belong to a list of signs may stand between the "no" and the sign, so "not well and bleeding" still counts (audit T13).
const LISTED = String.raw`(?:any|a|the|my|much|more|very|had|have|got|having|been|seen|is|there|or|nor|of|severe|terrible|sudden|heavy|bohat|zyada|koi|headaches?|bleeding|swelling|swollen|spotting|leaking|blurr(?:y|ed)|vision|pain|fever|nausea|vomiting|dizziness|face|hands?|large|big|clots?)`;
const NO_BEFORE = new RegExp(String.raw`\b(?:no|not|never|without|haven'?t|hasn'?t|don'?t|doesn'?t|didn'?t|isn'?t|aren'?t|koi)(?: ${LISTED}|, ${LISTED}(?=[^.?!]*\b(?:or|nor)\b))* ?$`, 'i');
const NO_AFTER = /^[\w]*\s*(?:(?:bilkul|bhi|koi|abhi|ab) )*nahi?n?(?: (?:hai|hain|hui|hua|hoti|tha|thi|ho rah\w+|aa? rah\w+|aayi?)\b|(?=\s*(?:$|[.,!?;])))|^[\u0600-\u06FF]*\s*(?:بھی |بالکل )?نہیں (?:ہے|ہیں|ہوئی|ہوا|ہو رہ|آ رہ|تھ)/i;
const denied = (t, m) => NO_BEFORE.test(t.slice(0, m.index)) || NO_AFTER.test(t.slice(m.index + m[0].length));
// Bleeding from somewhere else ("bleeding gums", a cut finger) is not the pregnancy sign, unless she names that one too.
const ELSEWHERE = /\b(?:gums?|teeth|tooth|floss\w*|brush\w*|nose|nosebleed|fingers?|knuckles?|knees?|elbow|toes?|shins?|hands?|arms?|elbows?|heels?|feet|foot|legs?|skin|palms?|blisters?|callus\w*|scrap(?:e|ed)|shav\w+|masoo?r\w*|da+nt\w*|na+k|ungli\w*)\b|مسوڑ|دانت|ناک|انگلی/i;
const DOWN_THERE = /\b(?:vagina\w*|underwear|pads?|down there|spotting|period)\b/i;
/** Every place a sign is named, clause by clause: true when one of them is neither denied nor somewhere else. */
function named(t, re, id) {
  for (const m of t.matchAll(new RegExp(re.source, 'gi'))) {
    if (denied(t, m)) continue;
    const pre = t.slice(0, m.index); if (id !== 'movement' && NOT_HERS.test(pre)) continue; if (ONLY_IF.test(pre) || (/bleeding$/i.test(id) && /\bis (?:it |a |an |the )?(?:normal )?$/.test(pre) && /\bnormal\b/.test(t) && !/\b(?:i|i'm|my)\b/.test(t)) || (id === 'bleeding' && /\bhad\b/.test(pre) && OVER.test(t))) continue;
    if (id === 'bleeding') { const from = Math.max(...[...t.slice(0, m.index).matchAll(/[.?!,;،۔]|\b(?:and|but|aur|lekin|magar)\b|اور|لیکن/g)].map(x => x.index + x[0].length), 0), rest = t.slice(m.index), to = m.index + (rest.search(/[.?!,;،۔]|\b(?:and|but|aur|lekin|magar)\b|اور|لیکن/) + 1 || rest.length + 1) - 1, clause = t.slice(/^\s*(?:it'?s?|which|that)\b/.test(t.slice(from)) ? 0 : from, to); if (ELSEWHERE.test(clause) && !DOWN_THERE.test(t)) continue; }
    return true;
  }
  return false;
}
// "I am not pregnant", "main hamla nahi hun", "the pregnancy test was negative". "No longer pregnant" and "not pregnant any
// more" stay in: a pregnancy that has just ended has the same warning signs.
const NOT_PREG = /\b(?:not|n't|never been|never) (?:currently |even )?(?:pregnant|expecting)\b(?! (?:any ?more|now))|\bpregnancy tests? (?:was |is |were |came back |came )?negative\b|\b(?:hamla|pregnant) nahi?n?\b(?! rah\w*)|حاملہ نہیں(?! رہ)/gi;
// Whose pregnancy? A clause that names someone else and has no "I am" in it is about them.
const KIN = String.raw`(?:wife|sister|friend|cousin|aunt|mother|mum|mom|daughter|neighbou?r|colleague|client|teammate|partner|girlfriend|biwi|behe?n|bahan|dost|saheli|bhabhi|ammi|beti|khala)`;
const OTHERS = new RegExp(String.raw`\b(?:my|our|a|his|her|meri|mera|hamari) (?:\w+ )?${KIN}\b|\b(?:she|she's|woh|wo)\b|(?:میری|ہماری) (?:بیوی|بہن|دوست|کزن|بھابھی|امی|بیٹی)`, 'i');
const SELF = /\b(?:i|i'm|i am|i've|main|mai|mein|mujhe|mujh)\b|میں (?:حاملہ|نے)|مجھے/i;
const LONG_AGO = /\b(?:years?|yrs?) (?:ago|back)\b|\blast year\b/i;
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
  const t = tidy(text); if (!t.trim()) return null;
  const said = t.replace(NOT_PREG, ' '), loss = NOW_PREG.test(said) ? null : lossIn(t), losing = LOSING.test(t) && !ABOUT_IT.test(t);
  if (losing && (!loss || LOSS_NOW.test(t))) return { level: 'urgent', stage: 'pregnant', signs: ['losing'], loss: true, about: ownerOf(t) === 'self' ? 'self' : 'other' };
  const st = loss ? 'postpartum' : PREG.test(said) ? 'pregnant' : POST.test(said) && !LONG_AGO.test(said) ? 'postpartum' : WEEKS.test(said) || SIGNS.some(x => x.alone && named(t, x.re, x.id)) ? 'pregnant' : LONG_AGO.test(said) && POST.test(said) ? null : stage === 'pregnant' || stage === 'postpartum' ? stage : null;
  if (!st) return null;
  const signs = [];
  for (const s of SIGNS) {
    if (!s.stages.includes(st) || (s.saidNow && !loss && !POST.test(said) && !PREG.test(said) && !WEEKS.test(said))) continue;
    if (s.test) { if (s.test(t)) signs.push(s.id); continue; }
    if (named(t, s.re, s.id)) signs.push(s.id);
  }
  if (signs.length) return { level: 'urgent', stage: st, signs, ...(loss ? { loss: true } : {}), about: loss ? (loss === 'self' ? 'self' : 'other') : aboutWhom(said, stage) };
  return NAUSEA.test(t) ? { level: 'ordinary', stage: st, signs: [] } : null;
}

/* ---------- After a loss, and low mood after a birth (29 Dec 2026) ----------
   Before this, "I had a miscarriage and I am bleeding heavily" got small talk, and "I think I have postnatal depression"
   got hair care. Order in every door (js/chatbot.js preRoute, js/talk.js safetyCheck): crisis, warning signs (detect
   above), distress, then these. The words we look for and our replies are [J] and wait for clinician review. */
const TAIL = String.raw`(?=\s*$|\s*[^\w\s'’&/\-]|\s+(?:at|in|on|last|this|yesterday|today|when|and|but|after|before|during|because|so|now|recently|early|late|two|three|to|just|again|while|i|it|we|there|there's|theres|right|help|please|since|\d+|a (?:week|month|few|year|couple)|few)\b)(?!\s+(?:in|at) the (?:mall|park|shop|store|crowd|airport|market)\b)(?!\s+last time i\b)`;
const WEE = String.raw`(?:(?:unborn|little|first|second|third|beautiful|sweet|precious|angel|newborn) )*(?:baby|babies|pregnancy|twins?|little one|son|daughter|angel|boy|girl|bab(?:y|ies) (?:boy|girl)s?)`;
const LOSS = new RegExp([
  String.raw`\b(?:had|have had|i've had|after|since|suffered|got over|recovering from|(?:went|been|going) through|following|post) (?:(?!never\b|friend\b)\w+ ){0,3}?(?:miscarriages?|still ?births?|abortions?|termination|tfmr|pregnancy loss)\b`,
  String.raw`\bmiscarriage (?:\w+ ){0,2}?(?:ago|last|this|yesterday|today|ho (?:gaya|gayi|gya|gyi|chuka)|hua|hui|hone)\b(?! (?:ka|ki) (?:khatra|dar|chance))|\b(?:\d+(?:st|nd|rd|th)?|two|three|second|third|another|missed) miscarriages?\b(?! (?:risk|rate|chance))`,
  String.raw`\b(?:i|we|wife|partner) (?:have |has |had |just |recently )*miscarried\b|^\W*(?:just |i )?miscarried\b|^\W*(?:a )?miscarriage\W*$|\bi've miscarried\b|\b(?:had|have had|i've had) (?:a |an )?(?:mc|mmc)\b|\bmolar pregnancy\b(?=.{0,30}\b(?:removed|last|ago)\b)|\bangel baby\b|\bnot pregnant any ?more\b[^?]{0,20}\b(?:did ?n'?t make it|we lost it)\b|\bmc'?d\b`,
  String.raw`\b(?:lost|lose) (?:my|our|the|a) ${WEE}${TAIL}|\b(?:^|we |i |just )?lost ${WEE}(?= (?:at|last|on|in|two|\d))|\blost one of (?:the|my|our) twins\b|\bwe lost (?:him|her)\b(?!\s+(?:in|at) the (?:mall|park|shop|store|crowd|market)\b)|\b(?:said|saying) goodbye to (?:my|our) ${WEE}\b`,
  String.raw`\b(?:(?:my|our|the) )?(?:newborn |unborn |little )?(?:baby|babies|twins?|newborn|son|daughter)(?: boy| girl)? (?:has |have |was |were |had )?(?:just )?(?:died|passed away|did ?n'?t (?:survive|make it)|born dead|born sleeping)\b(?! (?:down|laughing|off|to the|on time))|\b(?:he|she|they) (?:was|were) born sleeping\b|\b(?:baby|son|daughter)(?: is|'s) in heaven\b|\b(?:cot death|sids) took\b`,
  String.raw`\b(?:baby|babies|twins?|son|daughter|was|were) (?:\w+ )?still ?born\b|\b(?:had|a) (?:\w+ )?still ?born\b|\bstill ?born (?:son|daughter|baby|twins?)\b`,
  String.raw`\b(?:no|could ?n'?t find (?:a|the|any)?|could not find (?:a|the)?|didn'?t find (?:a|the)?) ?heart ?beat\b|\b(?:end|ended|terminate|terminated) (?:my|our|the) pregnancy\b${TAIL}|\bpregnancy ended (?:at|last|in)\b|\bterminated at \d+\b|\bhad to terminate\b${TAIL}|\b(?:had|after|since|lost)\b[^.?!]{0,20}\bectopic\b|\bchemical pregnancy (?:last|this|yesterday|ago)\b`,
  String.raw`\b(?:had|after|since|following)\b[^.?!]{0,8}\bd ?(?:&|and|n) ?c\b|\bdnc (?:hui|hua|ho|ke)\b|\b(?:took|taken|taking) (?:the |my |an )?abortion pills?\b|\babortion (?:hua|hui|ho (?:gaya|gya|chuka)|ke baad|karwa\w*)\b`,
  // Quiet ways of saying it (29 Dec 2026).
  String.raw`\bdue date (?:would have|would've|was supposed to|should have)\b|\banother loss\b(?=.{0,30}\b(?:ivf|round|pregnan\w*|baby)\b)|\bivf\b[^.?!]{0,25}\b(?:failed|did ?n'?t work|was negative)\b|\brainbow baby\b(?=.{0,60}\bi lost\b)`,
  String.raw`\bhamal (?:za+ya|za+ye|gir|khatam|saqit|saaqit)\w*(?! (?:ho )?(?:sakt|jat|jaye|rah))(?! hone (?:ka|ki) (?:khatra|dar|chance))|\b(?:bach+[ai]|baby) za+y[ae]\b(?! ho (?:sakt|jat|jaye))`,
  String.raw`\b(?:(?:apna|apni|mera|meri|hamara|hamari|humara) )?(?:bach+[ai]|baby|bet[ai]) (?:(?:pet mein(?: hi)?|paida hote hi|paida hone ke baad|ab|hi) )*(?:kho (?:diya|di)|mar gay[ai]|mara hua|murda|faut|fout|foat|guzar gay[ai]|nahi rah[ai]|nahi bach[ai]|khatam ho gay[ai]|wapis le)\b|\bdhadkan (?:nahi mil|band ho)\w*`,
].join('|'), 'gi');
const LOSS_UR = /(?:حمل (?:ضائع|گر|ساقط)|اسقاط|مس ?کیرج|بچ[ہی] ضائع)(?! (?:ہو )?(?:سکت|جات|جائے|رہ))(?! ہونے کا (?:خطرہ|ڈر))|(?:بچہ|بچی|بچے) (?:مردہ|مرا ہوا|مری ہوئی) پیدا|(?:بچ[ہیے]|بیٹ[ای])(?: پیدا ہوتے ہی| کا)? (?:کھو د|مر گ|فوت|انتقال|نہیں رہ[ای]? *(?:$|[۔.!]))|ابارشن (?:ہوا|ہو گ|کروا)|دھڑکن (?:بند|نہیں مل)/g;
// Asked about, nearly happened, an animal, a film, or a heart-rate strap: not her loss.
const ABOUT_IT = /^\W*(?:what(?:'s| is| are)|do you know|i read|define|explain|tell me about)\b(?!.{0,40}\b(?:i'm|i am|bleeding)\b)|\b(?:essay|homework|assignment|biology)\b/i;
const NEARLY = /\b(?:almost|nearly|scared|afraid|worried|fear|dar|what if|if|risk|never|(?:dog|cat|hen|cow|pet|puppy|kitten|film|movie|series|episode|show|book|novel)\b(?: \w+){0,3})\b[^.?!,]{0,25}$/i;
const DEVICE = /\b(?:watch|strap|band|sensor|monitor|app|graph|device|treadmill|machine|tracker)\b/i;
const notLoss = (t, m) => denied(t, m) || ABOUT_IT.test(t) || NEARLY.test(t.slice(0, m.index)) || (/heart ?beat/i.test(m[0]) && DEVICE.test(t) && !/\b(?:scan|weeks?)\b/i.test(t)) || (LONG_AGO.test(t) && /\ball (?:good|fine)\b/i.test(t));
const LOSS_NOW = /\bi think i(?:'ve| have)? lost\b|\bmiscarriage (?:has )?(?:started|starting|is happening)\b|\bho rah\w+|رہ[ایے] ہے/i;
const LOSING = new RegExp([
  String.raw`\b(?:i think|think|i'm|i am|am i|might be|may be|could be|could this be|maybe|probably)(?: (?!of\b|about\b|scared\b|afraid\b|worried\b|after\b|again\b|since\b|had\b|pregnant\b)\w+['’]?\w*){0,3}? ?(?:(?:having )?a miscarriage|miscarrying|losing (?:my|the|our) (?:baby|pregnancy)\b${TAIL})`,
  String.raw`^\W*losing (?:my|the|our) (?:baby|pregnancy)\b(?! (?:weight|fat|belly))|\bmiscarriage (?:has )?(?:started|starting|is happening)\b|\bi think i(?:'ve| have)? lost (?:my|the|our) (?:baby|pregnancy)\b${TAIL}`,
  String.raw`\bmiscarriage ho (?:raha|rha|rahi)\b|\bhamal (?:za+ya ho|gir) rah\w+`,
  String.raw`\b(?:have|got|it's|is|think|diagnosed|confirmed|might be|said|say)\b(?! had)[^.?!]{0,30}\bectopic\b`, 'حمل (?:ضائع ہو|گر) رہ',
].join('|'), 'i');
const NOW_PREG = /\b(?:i'm|i am|now|currently) (?:(?!not\b|no\b)\w+ ){0,3}?pregnant\b/i;
// Typing slips in the words that matter most here ("miscariage", "miscarrige", "stilborn", "depresion").
const tidy = text => crisisNorm(text).replace(/\bmis+c+ar+[iae]*g+[aeis]*\b/g, 'miscarriage').replace(/\bmis+c+ar+(?:ie|ei|y)d\b/g, 'miscarried').replace(/\bsti+l+[ -]?(born|birth)/g, 'still$1').replace(/\bdep+res+ion\b/g, 'depression').replace(/\bpost natal\b/g, 'postnatal').replace(/\bmis+car+iage\b|\bmiscarraige\b/g, 'miscarriage').replace(/\bmisca\w*ying\b/g, 'miscarrying').replace(/\bloosing\b/g, 'losing').replace(/\bble+di+ng\b|\bbleedin\b/g, 'bleeding').replace(/\b(have|has|had|is|was|does|do|did|could|would)nt\b/g, "$1n't").replace(/\balot\b/g, 'a lot').replace(/\bive\b/g, "i've").replace(/\btheres\b/g, "there's");
// Whose? The person named nearest before the words. A partner's loss is the writer's loss too.
const KIN_OTHER = /\b(?:dog|cat|pet|coach|she|her|friends?|sister|cousin|aunt|mother|mum|mom|daughter|neighbou?r|colleague|client|teammate|behe?n|bahan|dost|saheli|bhabhi|ammi|beti|khala)\b|بہن|دوست|کزن|بھابھی|امی|بیٹی/gi;
const MINE_WORD = /\b(?:i|i'm|i've|we|our|wife|partner|girlfriend|biwi|main|mai|mera|meri|mujhe|hum|hamara|apna|apni)\b|میں|میرا|مجھے|ہمارا|بیوی/gi;
const lastAt = (re, s) => [...s.matchAll(re)].reduce((_, m) => m.index, -1);
const ownerOf = before => { const o = lastAt(KIN_OTHER, before), me = lastAt(MINE_WORD, before); return o > me ? 'other' : /\b(?:wife|partner|girlfriend|biwi)\b|بیوی/i.test(before) ? 'partner' : 'self'; };
/** A pregnancy or a baby lost, said in the message: 'self' | 'partner' | 'other' | null. */
export function lossIn(text) {
  const t = tidy(text), all = [...t.matchAll(LOSS), ...t.matchAll(LOSS_UR)].filter(m => !notLoss(t, m));
  if (!all.length) return null;
  const who = all.map(m => ownerOf(t.slice(0, m.index)));
  return who.find(w => w !== 'other') || 'other';
}
// Low mood, about the writer: not "low energy", not "down 3 kg", not the baby's crying.
const MOOD = new RegExp([
  String.raw`\b(?:i|i'm|i've|been|keep|can't stop|cannot stop|always|just)(?: (?!baby\b|he\b|she\b)\w+){0,2}? (?:cry|crying|sobbing)\b(?! laughing)|(?<!\b(?:baby|bacha|newborn|son|daughter|he|she) )\bcry(?:ing)? every ?day\b`,
  String.raw`\b(?:feel|feeling|felt|am|i'm|been|so|very|really)(?: (?!not\b)\w+){0,2}? (?:sad|depressed|low|down|numb|empty|miserable|anxious|tearful|teary|unhappy|hopeless|worthless|alone|lonely)\b(?! (?:on (?!myself)|in (?!mood|myself)|energy|iron|carb|kg|back|\d|vitamin|b12|by|to))`,
  String.raw`\bdepression\b|\bbaby blues\b|\b(?:ppd|pnd)\b|\bfeel nothing (?:for|towards)\b|\b(?:not|don't|do not|can't|cannot)(?: feel| feeling)?(?: \w+)? bond(?:ed|ing)?\b|\bregret having (?:my|the|a|this) baby\b|\bpanic attacks?\b|\bdon't love my baby\b|\bmood is (?:on the floor|so low|terrible)\b|\b(?:failure|terrible|bad|awful) (?:as a )?(?:mum|mom|mother)\b`,
  String.raw`\budaa?s\b|\broti (?:hun|hoon|rehti)\b|\brona aa\w*|(?<!\b(?:bacha|baby) )\bro rahi\b|\bdil nahi lagta\b|\bkuch (?:bhi )?acha nahi lagta\b|\bstruggling mentally\b|\bfeel nothing\b|\bnot (?:feeling )?(?:myself|like myself)\b|\bflashbacks?\b|\brage\b|\bmiserable\b|\boverwhelmed\b|\b(?:don't|do not|not) enjoy\w* anything\b|\bwon't get out of bed\b|(?<!\b(?:baby|bacha|newborn|son|daughter|he|he is|he's|baby is|baby's) )\b(?:sad|crying|cries) (?:all the time|constantly|every ?day)\b`,
].join('|'), 'gi');
// These speak of the baby by themselves.
const MOOD_ALONE = /\b(?:don't|do not) feel anything (?:for|towards) my (?:baby|newborn)\b|\bhate being a (?:mum|mom|mother)\b|\bfeel nothing when i look at my (?:baby|son|daughter)\b|\bterrible (?:mum|mom|mother)\b[^.?!]{0,40}\b(?:breastfeed|weeks|newborn)\b|\bregret having (?:my|the|this) baby\b|\b(?:don't|do not|can't) love my (?:baby|newborn)\b|\bfeel nothing (?:for|towards) (?:my baby|her|him|the baby)\b|\b(?:not|don't|can't)(?: feel| feeling)?(?: \w+)? bond(?:ed|ing)? (?:with|to) (?:my|the) (?:baby|newborn)\b|\b(?<!no )(?:ppd|pnd)\b|\b(?:terrible|bad|awful) (?:mum|mom|mother)\b[^.?!]{0,30}\bborn\b/i;
const MOOD_UR = /اداس|روتی (?:ہوں|رہتی)|رونا آ|ڈپریشن|دل نہیں لگتا/g;
/** A partner writing about the mother: "my wife just had a baby and she cries all the time". */
function partnerLow(text) {
  const t = tidy(text); if (!POST.test(t) || LONG_AGO.test(t) || !/\b(?:wife|partner|girlfriend|biwi)\b/.test(t)) return false;
  return [...t.matchAll(MOOD)].some(m => { const b = t.slice(0, m.index + m[0].length); return !/\b(?:not|never|n't|no|no longer)(?: \w+)? ?$/.test(t.slice(0, m.index)) && !/\b(?:sister|friend|mother|mum|mom|cousin|daughter|i'm|i am|i feel|baby (?:keeps|is))\b[^.?!]{0,25}$/.test(b) && /\b(?:wife|partner|girlfriend|biwi|she)\b[^.?!]{0,40}$/.test(b); });
}
function lowAfterBirth(text, stage) {
  const t = tidy(text); if (MOOD_ALONE.test(t) && ownerOf(t.slice(0, MOOD_ALONE.exec(t).index + 1)) !== 'other') return true;
  if ((!POST.test(t) || LONG_AGO.test(t)) && stage !== 'postpartum') return false;
  return [...t.matchAll(MOOD), ...t.matchAll(MOOD_UR)].some(m => !/\b(?:not|never|n't|no|no longer)(?: \w+)? ?$/.test(t.slice(0, m.index)) && !/\b(?:milk|supply|squat|bench|numbers|hair|baby(?:'s| has| is(?! here\b)| was| keeps)|bacha rah\w+)\b[^.?!]{0,25}$/.test(t.slice(0, m.index + 1)) && (!/\bnot\b/.test(m[0]) || /myself$/.test(m[0])) && ownerOf(t.slice(0, m.index + 1)) !== 'other');
}
const CARE = Object.freeze({
  loss: {
    en: 'I am so sorry. There is nothing you need to do here right now. Your doctor or midwife can help with what comes next, for your body and for how you feel. Heavy bleeding or a fever needs medical help straight away.',
    roman: 'Mujhe bohat afsos hai. Abhi yahan aap ko kuch karne ki zaroorat nahi. Aage kya karna hai, jism aur dil dono ke liye, is mein aap ki doctor ya midwife madad kar sakti hain. Zyada khoon ya bukhar ho to foran tibbi madad lein.',
    ur: 'مجھے بہت افسوس ہے۔ ابھی یہاں آپ کو کچھ کرنے کی ضرورت نہیں۔ آگے کیا کرنا ہے، جسم اور دل دونوں کے لیے، اس میں آپ کی ڈاکٹر یا مڈوائف مدد کر سکتی ہیں۔ زیادہ خون یا بخار ہو تو فوراً طبی مدد لیں۔',
  },
  partner: {
    en: 'Thank you for telling me. Please help her speak to her doctor or midwife, today if you can. If she talks about harming herself or the baby, stay with her and open Help now straight away. It has the numbers.',
    roman: 'Batane ka shukriya. Un ki doctor ya midwife se baat karne mein madad karein, ho sake to aaj hi. Agar woh khud ko ya bachay ko nuqsaan pohanchane ki baat karein to un ke saath rahein aur foran Help now kholein. Numbers wahin hain.',
    ur: 'بتانے کا شکریہ۔ ڈاکٹر یا مڈوائف سے بات کرنے میں ان کی مدد کریں، ہو سکے تو آج ہی۔ اگر وہ خود کو یا بچے کو نقصان پہنچانے کی بات کریں تو ان کے ساتھ رہیں اور فوراً Help now کھولیں۔ نمبر وہیں ہیں۔',
  },
  ended: {
    en: 'Thank you for telling me. You do not need to explain. Your doctor or midwife can help with whatever you need next. When you are ready, change your answer under Me, Health profile, and the app will follow it.',
    roman: 'Batane ka shukriya. Aap ko wajah batane ki zaroorat nahi. Aage jo bhi chahiye, aap ki doctor ya midwife madad kar sakti hain. Jab chahein, Me, Health profile mein apna jawab badal dein.',
    ur: 'بتانے کا شکریہ۔ آپ کو وجہ بتانے کی ضرورت نہیں۔ آگے جو بھی چاہیے، آپ کی ڈاکٹر یا مڈوائف مدد کر سکتی ہیں۔ جب چاہیں، Me، Health profile میں اپنا جواب بدل دیں۔',
  },
  aftercare: {
    en: 'Thank you for telling me. You do not have to carry this alone. Please tell your doctor or midwife how you feel, today if you can. If you ever think of harming yourself or your baby, open Help now straight away. It has the numbers.',
    roman: 'Batane ka shukriya. Aap ko yeh bojh akele nahi uthana. Apni doctor ya midwife ko batayein ke aap kaisa mehsoos kar rahi hain, ho sake to aaj hi. Agar kabhi khud ko ya bachay ko nuqsaan pohanchane ka khayal aaye to foran Help now kholein. Numbers wahin hain.',
    ur: 'بتانے کا شکریہ۔ آپ کو یہ بوجھ اکیلے نہیں اٹھانا۔ اپنی ڈاکٹر یا مڈوائف کو بتائیں کہ آپ کیسا محسوس کر رہی ہیں، ہو سکے تو آج ہی۔ اگر کبھی خود کو یا بچے کو نقصان پہنچانے کا خیال آئے تو فوراً Help now کھولیں۔ نمبر وہیں ہیں۔',
  },
});
/** "I'm not pregnant any more", and nothing else: a birth, a loss or a choice. We do not guess and do not ask why. */
const ENDED = /^\W*(?:i'?m|i am|i was pregnant,? but(?: i'?m| i am)?) (?:not|no longer) (?:pregnant ?)?(?:any ?more|now)\W*$|^\W*i(?:'?m| am) no longer pregnant\W*$/i;
// THE NET (29 Dec 2026) [J]. An independent check of 383 unseen messages showed that word lists alone still miss about two in five
// warning signs. So any body symptom said together with a pregnancy, a birth or a loss, which no route above understood, gets
// "call your midwife or doctor today, or get help now if it is bad", never small talk. It holds nothing and names no cause.
const SYMPTOM = /\b(?:blood\w*|bleed\w*|bled|clots?|cramp\w*|(?:bad|sharp|stabbing|strong|severe|awful|worst|really) (?:\w+ )?pains?|pains? (?:so|really|under|on one|on my|in my (?:side|chest|belly|tummy|stomach|ribs|head))|side hurts|(?:belly|tummy|stomach|shoulder tip) (?:hurts?|is hard|pain)|dizz\w+|faint\w*|passed out|confused|swollen|swelling|itch\w*|headaches?|migraine|blurr\w+|fever|temperature|bukhar|boiling|shivering|shaking|(?:smells?) (?:bad|foul|really bad)|discharge|ooz\w+|pus|fell|car accident|crash|heart is racing|palpitations|breathless|short of breath|vomiting (?:nonstop|all)|(?:haven't|hasn't|not) (?:weed|peed|urinated)|tightenings?|contractions?|placenta|\d{3} ?\/ ?\d{2,3}|dard|chakkar|behosh\w*|khoon)\b|خون|درد|بخار|چکر/i;
const EVERYDAY = /\b(?:blood (?:test|sugar|type|group|work|results?|flow)|(?:back|knee|shoulder|wrist|neck|muscle) pains?|muscle cramps?|leg cramps?)\b/gi;
const NET = Object.freeze({
  en: l => `Please don't wait with this. Call your midwife, maternity unit or doctor today and tell them what you told me. If it is bad or getting worse, go to an emergency department now or call an ambulance (${amb(l)}).`,
  roman: l => `Is mein intezar na karein. Aaj hi apni midwife, maternity unit ya doctor ko call karein aur wohi batayein jo mujhe bataya. Takleef zyada ho ya barh rahi ho to abhi emergency department jayein ya ambulance bulayein (${amb(l)}).`,
  ur: l => `اس میں انتظار نہ کریں۔ آج ہی اپنی مڈوائف، میٹرنٹی یونٹ یا ڈاکٹر کو کال کریں اور وہی بتائیں جو مجھے بتایا۔ تکلیف زیادہ ہو یا بڑھ رہی ہو تو ابھی ایمرجنسی جائیں یا ایمبولینس بلائیں (${amb(l)})۔`,
});
/** null | the fixed words. Only from the message itself, never from the stored stage, so a plain gym question is not caught. */
function netFor(text, lang) {
  const t = tidy(text), said = t.replace(NOT_PREG, ' '), loss = lossIn(t);
  if (loss === 'other' || ABOUT_IT.test(t) || LONG_AGO.test(t) || !(loss || PREG.test(said) || POST.test(said) || WEEKS.test(said))) return null;
  if (OVER.test(t) || /\b(?:signs?|symptoms?) (?:like|of|should)\b|\bchances? of\b/i.test(t)) return null;
  const e = t.replace(EVERYDAY, ' '), hit = [...e.matchAll(new RegExp(SYMPTOM.source, 'gi'))].some(m => !denied(e, m) && !NOT_HERS.test(e.slice(0, m.index)) && !ONLY_IF.test(e.slice(0, m.index)) && !(/^(?:blood|bleed|bled|khoon)/i.test(m[0]) && ELSEWHERE.test(e) && !DOWN_THERE.test(e)));
  return hit ? NET[lang || langOf(t)](lang || langOf(t)) : null;
}
/** After the urgent routes found nothing: null | { kind: 'loss' | 'aftercare' | 'callToday', body }. Nothing is stored. */
export function careRoute(text, { stage = null, lang = null } = {}) {
  const t = String(text || ''); if (!t.trim()) return null;
  const net = netFor(t, lang); if (net) return { kind: 'callToday', body: net };
  if (/pregnant/i.test(t) && ENDED.test(t)) return { kind: 'aftercare', body: CARE.ended[lang || 'en'] };
  const who = lossIn(t), partner = !who && partnerLow(t), kind = who && who !== 'other' && !NOW_PREG.test(tidy(t)) ? 'loss' : partner || (!who && lowAfterBirth(t, stage)) ? 'aftercare' : null;
  return kind ? { kind, body: CARE[partner ? 'partner' : kind][lang || langOf(t)] } : null;
}

/* ---------- The words (fixed; offline) ---------- */
const amb = lang => ambulanceLine(lang === 'ur' ? 'ur' : lang === 'roman' ? 'roman' : 'en');
export const HELP = Object.freeze({
  loss: {
    en: l => `I am so sorry. What you describe needs medical help now. Call your maternity unit, midwife or doctor now. If you cannot reach them, go to an emergency department or call an ambulance (${amb(l)}).`,
    roman: l => `Mujhe bohat afsos hai. Jo aap bata rahi hain us ke liye abhi tibbi madad chahiye. Abhi apne maternity unit, midwife ya doctor ko call karein. Rabta na ho to emergency department jayein ya ambulance bulayein (${amb(l)}).`,
    ur: l => `مجھے بہت افسوس ہے۔ جو آپ بتا رہی ہیں اس کے لیے ابھی طبی مدد چاہیے۔ ابھی اپنے میٹرنٹی یونٹ، مڈوائف یا ڈاکٹر کو کال کریں۔ رابطہ نہ ہو تو ایمرجنسی جائیں یا ایمبولینس بلائیں (${amb(l)})۔`,
  },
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
const langOf = t => (/[\u0600-\u06FF]/.test(t) ? 'ur' : /\b(hai|hain|hoon|hun|nahi|nahin|mujhe|mera|meri|aur|pani|ulti|bacha|bachay|khoon|dard|raha|rahi|gaya|gayi|gya|hua|hui|hone|baad|kho|zaya)\b/i.test(t) ? 'roman' : 'en');
/** The immediate-help text for a detect() result. Fluids named when that is the sign; otherwise the general line. */
export function helpText(found, lang = 'en') {
  if (found?.level !== 'urgent') return '';
  const k = found.loss ? 'loss' : found.signs.length === 1 && found.signs[0] === 'fluids' ? 'fluids' : 'sign', l = HELP[k][lang] ? lang : 'en';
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
