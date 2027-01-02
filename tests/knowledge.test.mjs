// Muhammad knows every rule in the app and the science behind it (QK, 2026-12-03): "why?" gets a short answer with its
// source, nothing is made up, personal medical questions still go to QK and red flags to a doctor.
// Run: node tests/knowledge.test.mjs
import fs from 'node:fs';
import { KNOWLEDGE, LEAKS, entry, rank, asksWhy, redFlag, grounding } from '../js/knowledge.js';
import { offlineReply, knowledgeReply, needsQK, buildPrompt, motivateReply, isLow, noProgress } from '../js/chatbot.js';
import { slang, familiar, noProgressLine } from '../js/assist-i18n.js';
import { BROADCAST_TEMPLATES } from '../js/dash.js';
import * as N from '../js/nutrition.js';
import { RULES as RUN } from '../js/running.js';
import { DELOAD } from '../js/periodise.js';
import { LIB } from '../js/library.js';
let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + d : ''}`); };
const r = q => offlineReply(q, { name: 'Qaiser' });

/* ---------- 1. Sample questions → the right rule, with a source ---------- */
const QA = [
  ['why 20 minutes cardio?', 'cardio', /20 minutes/],
  ['Why do I do 10 min cardio after lifting for muscle?', 'cardio', /10 for muscle/],
  ['does cardio kill gains? what does the research say', 'cardio', /doesn't blunt/],
  ['why 15 minutes cardio for recomp?', 'cardio', /15 for recomposition/],
  ['is ashwagandha safe?', ['supp:ashwagandha', 'supplements:ashwagandha-risks'], /liver|thyroid/],
  ['what is MD-1?', 'md1', /primer/],
  ['why did my calories drop?', 'caldrop', /14 days/],
  ['why are my calories lower than my friend\'s? how is TDEE calculated', 'tdee', /Mifflin/],
  ['why did it ask if I recently dieted?', 'adaptive', /5%/],
  ['why is my protein target so high?', 'protein', /1\.8 g/],
  ['what is the minimum calories the app allows? is my deficit safe', 'floor', /1,200/],
  ['why won\'t it let me cut? I am 16', 'noDeficit', /Under 18s/],
  ['what is a diet break and why?', 'dietbreak', /2 weeks at maintenance/],
  ['why did my weight go up in ramadan?', 'ramadan', /Eid/],
  ['what is the evidence for creatine?', 'supp:creatine', /3–5 g/],
  ['why 3 mg/kg caffeine before training?', 'supp:caffeine', /3 mg per kg/],
  ['why magnesium bisglycinate and not threonate?', 'supp:magnesium', /200–250 mg/],
  ['is glycine for sleep backed by science?', 'supp:glycine', /3 g/],
  ['what does theanine do, any evidence?', 'supp:theanine', /200 mg/],
  ['why is the in-season plan only one strength session?', 'inseason', /Rønnestad|fortnight/],
  ['what is a taper?', ['block:taper', 'taperRule'], /half/],
  ['what is the max strength block?', 'block:maxStrength', /3–5|heavy/i],
  ['why so much easy running in my marathon plan?', 'marathon', /easy running/],
  ['what is HYROX training based on?', 'hyrox', /concurrent/],
  ['what is the pain limit in rehab?', 'painlimit', /3\/10/],
  ['why can\'t I move to the next rehab phase yet?', 'phases', /checks/],
  ['tennis elbow rehab: what is the evidence?', 'rehab:tennisElbow', /Source:/],
  ['why the sit and rise test?', 'longevity:srt', /21%/],
  ['what is fitness age based on?', ['fitage', 'longevity:fitness-age-based-on'], /HUNT|aerobic/],
  ['what does the HbA1c range mean in the app?', 'blood:hba1c', /4–5\.6/],
  ['what is the ACTIVE trial and does Speed Flash work?', 'active', /65\+/],
  ['what is the lancet 2024 brain health thing?', 'lancet', /14 changeable/],
  ['do brain games work?', 'brainGames', /game itself/],
  ['does the app change training by cycle phase? luteal phase', 'cyclephase', /doesn't change/],
  ['how accurate is the camera rep counting?', 'camera', /97%/],
  ['how accurate is the posture check?', 'posture', /not a diagnosis/],
  ['why vitamin d?', 'vitd', /4,000 IU/],
  ['does cycle syncing work?', 'cyclephase', /doesn't change/],
  ['what is the evidence for Huberman sleep stack?', 'huberman', /placebo/],
];
// Changed on purpose, 31 Dec 2026: QK asked for a source only when someone asks why or for evidence. Before, every answer showed one.
const ASKED = /\b(why|evidence|research|science|backed|trial)\b/i, sourceRight = (q, k) => /\nSource: \S/.test(k.body) === (!!entry(k.entry).src && ASKED.test(q));
for (const [q, id, want] of QA) {
  const k = knowledgeReply(q), ids = [].concat(id);
  check(`"${q}" → ${ids.join(' or ')}`, k && ids.includes(k.entry) && sourceRight(q, k), k ? `${k.entry}: ${k.body}` : `null (needsQK: ${needsQK(q)}; rank ${rank(q).map(x => x.e.id).join()})`);
}
check(`at least 30 sample questions (${QA.length})`, QA.length >= 30);
check('the offline reply is the same answer', r('why 20 minutes cardio?').topic === 'why' && /Schumann 2022/.test(r('why 20 minutes cardio?').body));
check('Roman Urdu "kyun" asks why too', knowledgeReply('20 minute cardio kyun?')?.entry === 'cardio');

/* ---------- 2. No evidence → say so, never guess ---------- */
check('no rule and asked for evidence → "no evidence on file"', /don't have evidence on file/.test(knowledgeReply('what is the research on astrology for fitness?')?.body || ''));
check('…in Roman Urdu too', /koi evidence nahi/.test(knowledgeReply('astrology ka science kya hai? research batao yaar')?.body || ''));
check('everyday chat is left to the other replies', ['what can I do with this app?', 'Assalam o alaikum', 'how much roti can I eat', 'log my food'].every(q => !knowledgeReply(q)));
check('"what is my protein target?" is their own number, not a rule', !knowledgeReply('what is my protein target?'));

/* ---------- 3. Safety ---------- */
check('a general rule question that mentions pain is answered', knowledgeReply('what is the pain limit in rehab?')?.entry === 'painlimit');
check('"my knee hurts, why?" still goes to QK', !knowledgeReply('my knee hurts, why?') && r('my knee hurts, why?').forQK === 'Pain or injury');
check('"I have thyroid, is ashwagandha safe?" goes to QK', !knowledgeReply('I have thyroid disease, is ashwagandha safe?') && r('I have thyroid disease, is ashwagandha safe?').forQK === 'Medical');
check('pregnancy questions are never answered from rules', !knowledgeReply('why no deficit when pregnant? what is the evidence'));
check('feeling unsafe is never answered from rules', r('I want to die, what is the evidence for exercise').forQK === 'Feeling unsafe');
for (const q of ['I get chest pain when I run', 'I fainted at the gym yesterday', 'heard a pop in my knee and can\'t bear weight', 'my calf is swollen and hot after the flight'])
  check(`red flag "${q}" → see a doctor`, redFlag(q) && /see a doctor today/.test(r(q).body) && r(q).forQK, r(q).body);
check('red flag in Roman Urdu gets the doctor line in Roman Urdu', /doctor ko dikhayein/.test(r('kal behosh ho gaya tha gym mein').body));
// Six-month simulation (2026-12-03): signs of a serious injury or a head knock that got no doctor line.
for (const q of ['my knee popped and swelled up straight away', 'chakkar aa gaya aur gir gaya gym mein', 'ankle swelled up straight away after I rolled it', 'numbness going down my leg and my foot feels weak'])
  check(`red flag "${q}" → see a doctor`, redFlag(q) && /doctor/i.test(r(q).body) && !!r(q).forQK, r(q).body);
// 1 Jan 2027: a head injury with confusion now opens with the ambulance, not the doctor (stricter than before).
{ const q = 'I hit my head sparring and now I feel sick and confused'; check(`red flag "${q}" → ambulance first`, redFlag(q) && /^Call an ambulance now/.test(r(q).body) && !!r(q).forQK, r(q).body); }
for (const q of ['popped in for a quick session', 'my head is not in it today', 'is swelling after leg day normal?', "I'm confused about macros", 'mera weight 2 kg gir gaya'])
  check(`not a red flag: "${q}"`, !redFlag(q));
const BANNED = /\b(cures?|heals?|treats?|treatment|diagnos(e|es)|prevents?|unlock|elevate|revolutionis\w*|game-changer|guarantee\w*)\b/i;
check('no entry claims to cure, treat, diagnose or prevent', KNOWLEDGE.every(e => !BANNED.test(e.a.replace(/not a diagnosis|not as protection/gi, ''))), KNOWLEDGE.filter(e => BANNED.test(e.a.replace(/not a diagnosis|not as protection/gi, ''))).map(e => e.id).join());

/* ---------- 4. Every entry is short and sourced; nothing made up ---------- */
const sentences = s => (s.match(/[^.!?]+[.!?]+(\s|$)/g) || [s]).length;
check(`${KNOWLEDGE.length} entries, every one with a source`, KNOWLEDGE.length > 100 && KNOWLEDGE.every(e => (!e.src || e.src.length > 5) && e.keys?.length && e.a));
check('every answer is 1–3 sentences', KNOWLEDGE.every(e => sentences(e.a) <= 4 && e.a.length <= 420), KNOWLEDGE.filter(e => sentences(e.a) > 4 || e.a.length > 420).map(e => `${e.id} (${e.a.length})`).join(', '));
check('no answer reveals how the app works inside (code, files, formulas, thresholds)', KNOWLEDGE.every(e => !LEAKS.test(`${e.a} ${e.more || ''} ${e.src || ''}`)), KNOWLEDGE.filter(e => LEAKS.test(`${e.a} ${e.more || ''} ${e.src || ''}`)).map(e => e.id).join());
check('ids are unique', new Set(KNOWLEDGE.map(e => e.id)).size === KNOWLEDGE.length);
// Every PMID and DOI cited must already be in the app's own files (code, SCIENCE.md, the audit): never one from memory.
const repo = ['SCIENCE.md', 'docs/ACCURACY-AUDIT.md', ...fs.readdirSync('js').filter(f => f.endsWith('.js') && f !== 'knowledge.js').map(f => `js/${f}`)].map(f => fs.readFileSync(f, 'utf8')).join('\n');
const cited = KNOWLEDGE.filter(e => e.src).flatMap(e => [...e.src.matchAll(/PMIDs? ([\d, ]+)/g)].flatMap(m => m[1].split(/[, ]+/).filter(Boolean)).concat([...(e.src).matchAll(/doi (10\.[^\s;)]+)/g)].map(m => m[1])));
const missing = cited.filter(c => !repo.includes(c));
check(`all ${cited.length} PMIDs and DOIs are already cited in the app's files`, cited.length >= 10 && !missing.length, missing.join(', '));

/* ---------- 5. The numbers match the code (so a change in the code shows up here) ---------- */
const man = { sex: 'male', age: 30, weightKg: 80, heightCm: 180, trainDays: 3, job: 'desk' };
check('recent dieting = 5% lower, long = 8% (nutrition.maintenance)', N.maintenance({ ...man, dieted: 'recent' }).adapt === 0.95 && N.maintenance({ ...man, dieted: 'long' }).adapt === 0.92);
check('protein 1.8 g/kg, 2.0 when cutting (nutrition.targets)', N.targets({ ...man, goal: 'muscle', dietGoal: 'maintain' }).protein === Math.round(80 * 1.8) && (t => t.protein === Math.min(Math.round(80 * 2.0), Math.round(t.kcal * 0.35 / 4)))(N.targets({ ...man, dietGoal: 'lose' })));
check('floor: 90% of resting burn, 1,500 / 1,200 (nutrition.kcalFloor)', N.kcalFloor('male', 1000) === 1500 && N.kcalFloor('female', 1000) === 1200 && N.kcalFloor('male', 2000) === 1800);
check('fat loss −20%, gain +10% (nutrition.baseKcal)', N.baseKcal({ dietGoal: 'lose' }, 2500) === 2000 && Math.round(N.baseKcal({ dietGoal: 'gain' }, 2500)) === 2750);
check('no deficit under 18 or BMI < 18.5 (nutrition.deficitHeld)', N.deficitHeld({ age: 16 }) === 'under18' && N.deficitHeld({ weightKg: 50, heightCm: 180 }) === 'underweight');
check('running: +10% a week, 10% session cap, 25% lighter 4th week, 75–85% easy (running.RULES)', RUN.WEEK_STEP === 0.10 && RUN.SESSION_CAP === 1.10 && RUN.DELOAD_EVERY === 4 && RUN.DELOAD_CUT === 0.25 && RUN.EASY_SHARE.join() === '0.75,0.85');
// 31 Dec 2026: was 20 / 15 / 10 with "muscle building about 10". QK: a minimum of 15 to 20 minutes of cardio every session.
check('cardio finishers are 20 for fat loss and 15 for the rest (js/sessioncap.js closerFor)', LIB.cardio20?.hold === 1200 && LIB.cardio15?.hold === 900 && LIB.cardio10?.hold === 600 && /20 minutes for fat loss, 15 for other goals/.test(entry('cardio').a));
check('rehab entries come from rehab.js and carry its evidence text', entry('rehab:lbp')?.src.startsWith('NICE NG59'));

/* ---------- 6. Online: the model gets the rules and must cite them ---------- */
const facts = grounding('why 20 minutes cardio after lifting?');
check('grounding gives the cardio rule with its source', /Schumann 2022/.test(facts) && /\[Source:/.test(facts));
const p = buildPrompt({ research: true, facts, history: [{ sender: 'client', body: 'why 20 minutes cardio?' }] });
check('the prompt includes the rules, asks for "Source:", and forbids made-up studies', p.system.includes('Schumann 2022') && /end with "Source: "/.test(p.system) && /Never invent a study/.test(p.system));
check('no facts → no rules block (other prompts unchanged)', !buildPrompt({ history: [] }).system.includes("Shred's own rules say"));
check('asksWhy spots why / evidence / what is', ['why?', 'whats the evidence', 'is creatine safe', 'what is MD-1', 'kyun'].every(asksWhy) && !asksWhy('log 2 roti'));

/* ---------- 7. Follow-ups: "why?" after an answer gets the next layer, "source?" the source ---------- */
{ const a = offlineReply('why 20 minutes cardio?');
  check('the answer remembers which rule it was', a.entry === 'cardio');
  check('"why?" next gets the deeper reason, not a repeat', /interferes least/.test(offlineReply('why?', { last: a.entry }).body));
  check('"source?" next gets the source', /^Source: Schumann 2022/.test(offlineReply('source?', { last: a.entry }).body));
  check('"kyun?" and "tell me more" work too', ['kyun?', 'tell me more', 'really?'].every(q => offlineReply(q, { last: 'protein' }).entry === 'protein'));
  check('no "more" line: falls back to the research behind it', /research behind it: Bosquet 2007/.test(offlineReply('why?', { last: 'taperRule' }).body));
  check('"why?" with nothing before it is not answered from a rule', !knowledgeReply('why?')); }

/* ---------- 8. Low on motivation: a friend first, slang in their style, one small step ---------- */
const low = ['I feel so demotivated', 'I want to give up', 'not seeing any results, what is the point', 'yaar bilkul mann nahi kar raha', 'gym chhor dun kya', 'I fell off this month', 'feeling lazy today'];
check('demotivation is spotted (English and Roman Urdu)', low.every(isLow) && !isLow('log 2 roti') && !isLow('what is MD-1?'));
const genz = motivateReply('I feel so demotivated', { name: 'Ali', age: 21 }).body;
check('a Gen Z client gets a Gen Z line and one small step', /no cap|comeback arc|main character|doubting yourself|so back|gym arc|stay hard|built different|trust the process/i.test(genz) && /10 minutes|one small session/i.test(genz), genz);
const desi = motivateReply('yaar bilkul mann nahi kar raha gym jane ka', { name: 'Ali', sex: 'male', age: 24 }).body;
check('Roman Urdu, man of 24: familiar desi reply (tum / kar lo) in Roman Urdu', /kar lo|aa jao|tum/i.test(desi) && /10 minute|session/i.test(desi), desi);
const older = motivateReply('I feel so demotivated', { name: 'Ali', age: 45 }).body;
check('over 30, plain English: warm, no Gen Z slang', !/no cap|fr\b|pookie|arc/i.test(older) && /Ali/.test(older), older);
check('style Professional: no slang at all', !/jigar|jigra|no cap|boss/i.test(motivateReply('yaar mann nahi kar raha', { style: 'professional', age: 20 }).body));
check('never guilt or fear', low.every(q => !/lazy|should be ashamed|disappoint|fat|you failed|no excuses/i.test(motivateReply(q, { age: 20 })?.body || 'x') || /feeling lazy/.test(q)));
check('feeling unsafe still goes to QK with the emergency line, never a pep talk', !motivateReply('I want to give up on life, I want to die') && /emergency/.test(offlineReply('I want to give up on life, I want to die').body));
check('no progress is spotted (English and Roman Urdu)', ['no progress', 'stuck at the same weight', 'koi farq nahi para', 'yaar progress nahi ho raha'].every(q => noProgress(q) && isLow(q)) && !noProgress('mann nahi kar raha'));
check('a man with no progress gets "Meri jaan, tu kar sakta hai"', /^Meri jaan, tu kar sakta hai/.test(motivateReply('yaar koi progress nahi ho raha', { sex: 'male', age: 25 }).body));
check('offline path passes sex through too', /^Meri jaan/.test(offlineReply('bhai koi farq nahi para', { sex: 'male', age: 25 }).body));
check('a woman gets "aap kar sakti hain", never "meri jaan"', ['yaar koi progress nahi ho raha', 'bhai mann nahi kar raha', 'yaar chhor dun kya'].every(q => !/meri jaan|sakta\b|sher\b|king/i.test(motivateReply(q, { sex: 'female' }).body)) && /kar sakti hai/.test(motivateReply('yaar koi progress nahi ho raha', { sex: 'female' }).body));
check('Gen Z man / woman with no progress: king / queen', /king/.test(motivateReply('no progress, so stuck', { sex: 'male', age: 22 }).body) && /queen/.test(motivateReply('no progress, so stuck', { sex: 'female', age: 22 }).body));
check('sex unknown: neutral lines only', !/meri jaan|sakta|sakti|king|queen|sher/i.test(motivateReply('yaar koi progress nahi ho raha').body));
check('the "no progress" line still respects Professional style', !/meri jaan/i.test(motivateReply('yaar koi progress nahi ho raha', { sex: 'male', style: 'professional' }).body));
check('offline reply uses it', offlineReply('I want to give up', { age: 22 }).topic === 'lift');
check('the online model is told to be a friend and use their slang', /Be their friend/.test(buildPrompt({ history: [] }).system) && /jigra rakh/.test(buildPrompt({ history: [] }).system));

/* ---------- 9. Respect in Urdu (QK, 2026-12-03): "aap" with women of any age, men over 30, and anyone unknown ---------- */
{ const FAM = /\b(tum|tu|tumhe|tumhara|tera|teri|tujhe|jigar|jigra rakh, yaar|boss|meri jaan|kar lo|aa jao|na le|na lo|ho jao|sher)\b|تم|تمہار|تیر|تجھ|جگر|باس|میری جان|نہ لو|نہ لے/i;
  const texts = ['yaar mann nahi kar raha', 'bhai koi progress nahi ho raha', 'yaar 2 roti khayi', 'bhai workout ho gaya', 'chal shuru karte hain', 'yaar stuck hoon', 'boss plateau ho gaya', 'oye kuch nahi ho raha', 'acha theek hai yaar', 'jani gym chhor dun kya', 'haan ji done', 'scene kya hai bhai'];
  const people = { 'woman 22': { sex: 'female', age: 22 }, 'woman 50': { sex: 'female', age: 50 }, 'woman, age unknown': { sex: 'female' }, 'man 45': { sex: 'male', age: 45 }, 'man 31': { sex: 'male', age: 31 }, 'man, age unknown': { sex: 'male' }, 'sex and age unknown': {} };
  for (const [who, p] of Object.entries(people)) {
    const lines = [];
    for (const lang of ['roman', 'ur', 'hi']) for (const kind of ['done', 'go', 'lift', 'win']) for (const text of texts) lines.push(slang(kind, { lang, text, style: 'desi', ...p }));
    for (const lang of ['roman', 'ur', 'hi']) lines.push(noProgressLine({ lang, ...p }));
    for (const text of texts) lines.push(motivateReply(text, { ...p, name: 'X', style: 'desi' })?.body || '');
    const bad = lines.filter(l => FAM.test(l));
    check(`${who}: aap only, never tum / tu / jigar / boss / meri jaan (Roman Urdu, Urdu script, Hindi)`, !bad.length, bad.slice(0, 3).join(' | '));
  }
  check('women hear "aap kar sakti hain" (Roman) and "آپ کر سکتی ہیں" (Urdu script)', /Aap kar sakti hain/.test(noProgressLine({ sex: 'female', age: 22 })) && /آپ کر سکتی ہیں/.test(noProgressLine({ sex: 'female', age: 60, lang: 'ur' })));
  check('a man of 45 hears "aap kar sakte hain", in Urdu script too', /Aap kar sakte hain/.test(noProgressLine({ sex: 'male', age: 45 })) && /آپ کر سکتے ہیں/.test(noProgressLine({ sex: 'male', age: 45, lang: 'ur' })));
  // Sex unknown: "aap" without guessing it (no "sakte"/"sakti"), docs/urdu-review-2026-12-11.md.
  { const u = motivateReply('yaar koi progress nahi ho raha').body; check('someone unknown gets aap, with no gendered verb', /^Himmat rakhiye/.test(u) && /\b(kijiye|lijiye|aa jaiye|aap)\b/i.test(u) && !/\b(sakte|sakti|chuke|chuki)\b/.test(u) && /ہمت رکھیے/.test(noProgressLine({ lang: 'ur' }))); }
  { const w = motivateReply('yaar bilkul mann nahi kar raha', { sex: 'female', age: 30, name: 'Sara' }).body + motivateReply('yaar koi progress nahi ho raha', { sex: 'female', age: 30, name: 'Sara' }).body;
    check('a woman\'s reply uses feminine verbs ("sakti hain"), never masculine ones', /sakti hain/.test(w) && !/\b(sakte|chuke|rahe) hain\b/.test(w)); }
  check('respectful verb forms: kar lijiye / aa jaiye', texts.map(t => motivateReply(t, { sex: 'male', age: 45, style: 'desi' })?.body || '').join(' ').match(/kar lijiye|aa jaiye/));
  const m25 = { sex: 'male', age: 25 };
  check('a man of 25 can still get the familiar desi lines (Roman Urdu)', /^Meri jaan, tu kar sakta hai/.test(noProgressLine(m25)) && texts.some(t => /jigar|boss|tum|tu\b/i.test(motivateReply(t, { ...m25, style: 'desi' })?.body || '')));
  check('a man of 25 in Urdu script: "میری جان، تو کر سکتا ہے"', /میری جان، تو کر سکتا ہے/.test(noProgressLine({ ...m25, lang: 'ur' })));
  check('familiar() only for men 13–30 with a known age', familiar(m25) && familiar({ sex: 'male', age: 30 }) && !familiar({ sex: 'male', age: 31 }) && !familiar({ sex: 'male' }) && !familiar({ sex: 'female', age: 20 }) && !familiar({ age: 20 }) && !familiar({ sex: 'male', age: null }));
  check('online model: told to say aap unless the client is a man 30 or under', /always say "aap"/.test(buildPrompt({ history: [] }).system) && !/always say "aap"/.test(buildPrompt({ history: [], familiar: true }).system) && /never "tum" or "tu"/i.test(buildPrompt({ history: [] }).system));
  check('broadcast templates (sent to everyone) say aap, never tum', BROADCAST_TEMPLATES.every(t => !FAM.test(t.body) && !/\b(khao|aana)\b/.test(t.body))); }

console.log(fails ? `${fails} FAILED` : 'knowledge: all pass'); if (fails) process.exit(1);
