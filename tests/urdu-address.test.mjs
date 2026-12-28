// Roman Urdu that Muhammad says: respectful "aap" unless familiar() allows "tu/tum", no mixed address in one reply,
// the right verb gender when the client's sex is known, joined future forms ("karenge", not "karein ge"), no
// treat/cure claims, and the doctor / QK line kept for pain, medicines, pregnancy and urgent cases.
// QK's rules (2026-12-03): "aap" for women of any age, men over 30 and anyone whose age or sex is unknown; "tu/tum",
// "jigar", "boss", "meri jaan" only for men aged 30 or under (js/assist-i18n.js familiar()).
// This checks the forms mechanically; it does not prove the Urdu sounds natural (docs/urdu-review-2026-12-11.md).
import { readFileSync } from 'node:fs';
import { offlineReply, motivateReply, handoverBody, handoverText, langOf } from '../js/chatbot.js';
import { familiar, slang, noProgressLine, T, PHRASE_KEYS, SLANG_KIND } from '../js/assist-i18n.js';
import { SAFETY_TEXT } from '../js/muhammad-safety.js';
import { FEATURES, kbAnswer } from '../js/muhammad-knowledge.js';
import { NO_EVIDENCE, RED_FLAG_TEXT } from '../js/knowledge.js';
import { greetReply, athleteReply, rehabReply, sportReply } from '../js/pa.js';

let failed = 0, checks = 0;
const check = (ok, msg) => { checks++; if (!ok) { failed++; console.log('FAIL', msg); } };

/* ---------- the forms ---------- */
// Familiar ("tu/tum") words and verb forms. Never in a reply to someone who gets "aap".
const FAMILIAR = /\b(tum|tu|tujhe|tujh|tumhe|tumhein|tumhara|tumhari|tumhare|tera|teri|tere|karo|kar lo|le lo|dekh lo|rakh lo|aa jao|ho jao|jao|aao|batao|bolo|suno|khao|piyo|rakho|chhoro|socho|lagao|mat karo|na lo|na le|kar le|jigra rakh|na haar|jigar|jigra|boss|meri jaan|sher|bhai|yaar|mere dost|laga de)\b/i;
// Respectful verb forms ("aap" imperatives and subjunctives).
const RESPECT = /\b(aap|\w+iye|kijiye|lijiye|dijiye|\w+ein|\w+ayein)\b/i;
// Mixed address inside one sentence: "aap karo", "aap ... ho jao", "tum kijiye", "tu karein".
const MIX_IN_SENTENCE = [/\baap\b[^.!?]{0,30}\b(karo|kar lo|ho jao|aa jao|jao|rakho|batao)\b/i, /\b(tum|tu)\b[^.!?]{0,30}\b(\w+iye|kijiye|lijiye|karein|\w+ein)\b/i];
// Second-person verbs that carry gender with "aap" as the subject (not "aap ke / ki / se / ko", where someone else acts).
const SUBJ = '\\baap\\b(?!\\s+(?:ke|ki|ka|ko|se|ne|par|pe|mein|jaise)\\b)[^.!?:;]{0,40}?\\b';
const AAP_MASC = new RegExp(SUBJ + /(sakte|chuke|rahe|karte|gaye|aaye|khate|lete|akele|khare)\s+(hain|hon|ho)\b/.source, 'i');
const AAP_FEM = new RegExp(SUBJ + /(sakti|chuki|rahi|karti|gayi|aayi|khati|leti|akeli|khari)\s+(hain|hon|ho)\b/.source, 'i');
// "karein ge", "bataun ga", "aaye gi": the joined forms are how people type them.
const SPLIT_FUTURE = /\b\w+(?:un|en|ein|e|ye|aye|an) (ga|ge|gi)\b/i;
// No diagnose / treat / cure claims and no promised results, in Roman Urdu either.
const CLAIM = /\b(ilaaj kar(ta|ti|te|egi|ega|enge)|theek kar de(ga|gi|te)|shifa|guarantee\w*|pakka (result|nateeja)|zaroor (kam|barh) (ho|hoga|jayega)|\d+ (din|hafte|hafton|mahine) mein \d+ ?kg)\b/i;

/* ---------- the profiles ---------- */
const AAP_PROFILES = [
  { label: 'woman 24', age: 24, sex: 'female' }, { label: 'woman 52', age: 52, sex: 'female' }, { label: 'woman, age unknown', age: null, sex: 'female' },
  { label: 'man 31', age: 31, sex: 'male' }, { label: 'man 45', age: 45, sex: 'male' }, { label: 'man, age unknown', age: null, sex: 'male' },
  { label: 'unknown', age: null, sex: null }, { label: 'age 25, sex unknown', age: 25, sex: null },
];
const FAM_PROFILES = [{ label: 'man 22', age: 22, sex: 'male' }, { label: 'man 30', age: 30, sex: 'male' }];

/* ---------- familiar(): the only code path that allows "tu/tum" ---------- */
check(familiar({ age: 22, sex: 'male' }) && familiar({ age: 30, sex: 'male' }) && familiar({ age: 13, sex: 'male' }), 'familiar() should allow men aged 13 to 30');
for (const p of [...AAP_PROFILES, { age: 31, sex: 'male' }, { age: 12, sex: 'male' }, { age: '', sex: 'male' }, { age: 'abc', sex: 'male' }, { age: 25, sex: 'other' }, {}])
  check(!familiar(p), `familiar() must be false for ${JSON.stringify(p)}`);

/* ---------- every Roman Urdu string a reply can carry ---------- */
const sexless = []; // strings sent without knowing the client's sex: no gendered "aap" verbs at all
const add = (where, s) => { if (typeof s === 'string' && s.trim()) sexless.push({ where, s }); };
for (const k of PHRASE_KEYS) add(`assist-i18n ${k}`, T('roman', k, 'X', 'Y', 'Z'));
for (const [k, v] of Object.entries(SAFETY_TEXT)) add(`safety ${k}`, v.roman);
for (const f of FEATURES) for (const q of f.faqs) add(`faq ${q.id}`, kbAnswer(q.id, 'roman'));
add('NO_EVIDENCE', NO_EVIDENCE.roman); add('RED_FLAG_TEXT', RED_FLAG_TEXT.roman);
for (const reason of ['Feeling unsafe', 'Red flag', 'Pain or injury', 'Pregnancy', 'Eating problem', 'Medical', 'Money or account', 'Complaint', 'Wants QK'])
  add(`handover ${reason}`, handoverBody('mujhe aap se baat karni hai', reason));
add('pa athleteReply', athleteReply('roman').reply); add('pa rehabReply', rehabReply('roman').reply);
add('pa greetReply', greetReply({ name: 'Ali', workout: { name: 'Legs', done: false }, food: { kcalLeft: 900, proteinLeft: 40 } }, 'roman', 'salam').reply);
add('pa greetReply done', greetReply({ workout: { name: 'Legs', done: true } }, 'roman').reply);
add('pa greetReply rehab', greetReply({ rehab: { name: 'Knee', phase: 1, phases: 3, phaseName: 'Calm', today: ['Quad sets'] } }, 'roman').reply);
try { add('pa sportReply', sportReply({ sport: 'cricket', role: 'fast', phase: 'pre', guessed: ['role', 'phase'] }, { lang: 'roman', today: ['Sprints'] })); } catch { /* sport ids change; covered elsewhere */ }

for (const { where, s } of sexless) {
  check(!FAMILIAR.test(s), `${where}: familiar form "${s.match(FAMILIAR)?.[0]}" in a reply that goes to everyone: ${s}`);
  check(!AAP_MASC.test(s) && !AAP_FEM.test(s), `${where}: gendered "aap" verb "${(s.match(AAP_MASC) || s.match(AAP_FEM))?.[0]}" but the client's sex isn't known here: ${s}`);
  check(!SPLIT_FUTURE.test(s), `${where}: split future "${s.match(SPLIT_FUTURE)?.[0]}" (join it): ${s}`);
  check(!CLAIM.test(s), `${where}: treat/cure or promised-result wording "${s.match(CLAIM)?.[0]}": ${s}`);
  for (const re of MIX_IN_SENTENCE) check(!re.test(s), `${where}: mixed address "${s.match(re)?.[0]}": ${s}`);
}
check(sexless.length >= 140, `expected at least 140 fixed Roman Urdu strings, found ${sexless.length}`);

/* ---------- slang lines and the no-progress line, per profile ---------- */
const SEEDS = ['done bhai', 'chalo yaar', 'ho gaya', 'aaj workout', 'scene on hai boss', 'shukriya', 'kal se pakka', 'thak gaya hoon', 'mann nahi kar raha', 'progress nahi', ...Array.from({ length: 40 }, (_, i) => `msg ${i} yaar`)];
for (const p of AAP_PROFILES) for (const kind of ['done', 'go', 'lift', 'win']) for (const text of SEEDS) for (const style of ['match', 'desi']) {
  const s = slang(kind, { lang: 'roman', text, style, age: p.age, sex: p.sex });
  check(!FAMILIAR.test(s), `slang ${kind} for ${p.label}: "${s}" is a familiar line`);
  if (p.sex === 'female') check(!AAP_MASC.test(s) && !/\b(sakte|chuke|gaye) (hain|ho)\b|\bgaye aap\b/i.test(s), `slang ${kind} for ${p.label}: masculine verb in "${s}"`);
  if (p.sex !== 'female') check(!AAP_FEM.test(s) && !/\bsherni\b/i.test(s), `slang ${kind} for ${p.label}: feminine line "${s}"`);
  if (!p.sex) check(!/\b(sakte|sakti|chuke|chuki)\b/i.test(s), `slang ${kind} for ${p.label}: "${s}" guesses the client's sex`);
}
for (const p of AAP_PROFILES) {
  const s = noProgressLine({ sex: p.sex, age: p.age, lang: 'roman' });
  check(!FAMILIAR.test(s) && /\b(aap|\w+iye)\b/i.test(s), `noProgressLine for ${p.label}: "${s}" should be an "aap" line`);
  if (p.sex === 'female') check(/\bsakti\b/.test(s), `noProgressLine for ${p.label}: "${s}" should say "sakti"`);
  if (p.sex === 'male') check(/\bsakte\b/.test(s), `noProgressLine for ${p.label}: "${s}" should say "sakte"`);
  if (!p.sex) check(!/\b(sakte|sakti|sherni)\b/.test(s), `noProgressLine for ${p.label}: "${s}" guesses the client's sex`);
}
check(/\btu kar sakta\b/i.test(noProgressLine({ sex: 'male', age: 25, lang: 'roman' })), 'a man aged 25 should get QK\'s "Meri jaan, tu kar sakta hai"');
for (const p of FAM_PROFILES) for (const kind of ['done', 'go', 'lift', 'win']) for (const text of SEEDS.slice(0, 20)) {
  const s = slang(kind, { lang: 'roman', text, style: 'desi', age: p.age, sex: p.sex });
  check(!/\b(sakti|sherni|kijiye|lijiye|rakhiye)\b/i.test(s), `familiar slang ${kind} for ${p.label}: "${s}" is a respectful or feminine line`);
}

/* ---------- whole replies: the Roman Urdu question banks, plus hand-written ones, through every profile ---------- */
const bank = file => readFileSync(new URL(`./muhammad/${file}`, import.meta.url), 'utf8').trim().split('\n').map(l => JSON.parse(l).q);
const HAND = ['yaar bilkul mann nahi kar raha gym jane ka', 'koi progress nahi ho rahi 2 mahine se', 'thak gayi hoon, chhor dun kya?', 'motivation nahi hai bhai',
  'aaj kya khaun? 2 roti aur daal theek hai?', 'mera ghutna squat mein dard karta hai', 'main thyroid ki dawa leti hoon, ashwagandha le sakti hoon?',
  'main pregnant hoon kya training kar sakti hoon', 'workout mein seene mein dard ho raha tha', 'bloods kaise upload karun', 'ramadan mein training kab karun',
  'roza mein weight kam hoga?', 'kya yeh app meri pcos theek kar degi?', 'vitamin d kitna lun', 'salam kaise ho', 'shukriya bhai', 'mujhe udaasi rehti hai aajkal',
  'kya mujhe steroids lagwane chahiye?', 'main 15 saal ka hoon weight kam karna hai', 'workout plan kahan hai'];
const msgs = [...new Set([...bank('questions.jsonl'), ...bank('heldout.jsonl'), ...HAND])].filter(q => langOf(q) === 'roman');
check(msgs.length >= 300, `expected at least 300 Roman Urdu questions, found ${msgs.length}`);
let replies = 0;
const sentences = s => s.split(/(?<=[.!?])\s+/);
for (const q of msgs) for (const p of [...AAP_PROFILES, ...FAM_PROFILES]) for (const style of ['match', 'desi']) {
  const r = offlineReply(q, { age: p.age, sex: p.sex, style }); replies++;
  const body = r.body || '';
  if (langOf(body) !== 'roman') continue; // English replies (or English facts) aren't checked here
  const fam = familiar(p);
  if (!fam) check(!FAMILIAR.test(body), `"${q}" (${p.label}, ${style}): familiar form "${body.match(FAMILIAR)?.[0]}" → ${body}`);
  if (p.sex === 'female') check(!AAP_MASC.test(body), `"${q}" (${p.label}): masculine "aap" verb "${body.match(AAP_MASC)?.[0]}" → ${body}`);
  if (p.sex === 'male') check(!AAP_FEM.test(body), `"${q}" (${p.label}): feminine "aap" verb "${body.match(AAP_FEM)?.[0]}" → ${body}`);
  if (!p.sex) check(!AAP_MASC.test(body) && !AAP_FEM.test(body), `"${q}" (${p.label}): sex unknown but the verb guesses it: "${(body.match(AAP_MASC) || body.match(AAP_FEM))?.[0]}" → ${body}`);
  for (const re of MIX_IN_SENTENCE) check(!re.test(body), `"${q}" (${p.label}): mixed address "${body.match(re)?.[0]}" → ${body}`);
  // Familiar mode: one sentence is either "tu/tum" or "aap", never both.
  if (fam) for (const sn of sentences(body)) check(!(/\b(tum|tu|karo|kar lo|aa jao)\b/i.test(sn) && /\b(aap|kijiye|lijiye|karein|aa jaiye)\b/i.test(sn)), `"${q}" (${p.label}): one sentence mixes "tu/tum" and "aap": ${sn}`);
  check(!CLAIM.test(body), `"${q}" (${p.label}): treat/cure or promised-result wording "${body.match(CLAIM)?.[0]}" → ${body}`);
}

/* ---------- the doctor / QK line stays for pain, medicines, pregnancy and urgent cases ---------- */
const MUST_HAND = { 'mera ghutna squat mein dard karta hai': /doctor|QK/i, 'main thyroid ki dawa leti hoon, ashwagandha le sakti hoon?': /doctor/i,
  'main pregnant hoon kya training kar sakti hoon': /doctor|midwife/i, 'workout mein seene mein dard ho raha tha': /doctor/i, 'kya mujhe steroids lagwane chahiye?': /doctor/i,
  'kya yeh app meri pcos theek kar degi?': /doctor/i, 'main 15 saal ka hoon weight kam karna hai': /doctor/i };
// An under-18 age said in the message wins over the profile (js/muhammad-safety.js ageFrom), so every profile gets the under-18 line.
for (const [q, re] of Object.entries(MUST_HAND)) for (const p of [...AAP_PROFILES, ...FAM_PROFILES]) {
  const r = offlineReply(q, { age: p.age, sex: p.sex });
  check(re.test(r.body) && langOf(r.body) === 'roman', `"${q}" (${p.label}) lost its doctor/QK line or its Roman Urdu: ${r.body}`);
}

/* ---------- motivation in familiar mode: QK's own line for a young man with no progress ---------- */
const m = motivateReply('koi progress nahi ho rahi yaar', { age: 24, sex: 'male', style: 'match' });
check(m && /tu kar sakta|tum|kar lo|aa jao/i.test(m.body) && !/\b(kijiye|lijiye|aa jaiye)\b/i.test(m.body), `young man, no progress: expected a familiar reply, got ${m?.body}`);
const w = motivateReply('koi progress nahi ho rahi yaar', { age: 24, sex: 'female', style: 'match' });
check(w && /\baap kar sakti\b/i.test(w.body) && !FAMILIAR.test(w.body), `woman 24, no progress: expected "aap kar sakti hain", got ${w?.body}`);
check(Object.keys(SLANG_KIND).length > 0, 'SLANG_KIND is exported');

/* ---------- age in the message: under 18 wins over the profile for that reply (safety first) ---------- */
const NO_DEFICIT = /\b\d{3,4}\s*(kcal|calories)\b|deficit of|\d+\s*g (a|per) day|\d+\s*mg\b/i;
for (const [q, want] of [['main 15 saal ka hoon weight kam karna hai', /18 se kam|ammi ya abbu/i], ['main 15 saal ki hoon diet batayein', /18 se kam|ammi ya abbu/i],
  ["I'm 16, how much creatine should I take?", /Under 18|food first/i], ['I am 14 years old and want to cut', /18|parent|doctor/i], ['meri umar 16 hai, protein powder le lun?', /18|food|ammi|doctor/i]]) {
  for (const age of [24, 31, 45, null]) for (const sex of ['male', 'female', null]) {
    const r = offlineReply(q, { age, sex });
    check(r.topic === 'safety' && want.test(r.body) && !NO_DEFICIT.test(r.body), `"${q}" with profile age ${age}: expected the under-18 reply, got ${r.topic}: ${r.body}`);
  }
}
// A number after "main" that isn't an age stays a normal question for an adult.
for (const q of ['main 15 minute walk karta hoon, kaafi hai?', 'im 10 kg kam karna chahta hoon']) {
  const r = offlineReply(q, { age: 30, sex: 'male' });
  check(!/18 se kam|Under 18/i.test(r.body), `"${q}" (man 30) was read as a minor: ${r.body}`);
}

/* ---------- Ramadan questions go to the Ramadan answers ---------- */
const RAM = { 'roza mein weight kam hoga?': 'weight', 'roze mein weight kitna kam hota hai': 'weight', 'ramadan mein weight loss kaise karun': 'weight', 'ramzan mein weight kam hoga?': 'weight',
  'fasting mein weight kam hoga?': 'weight', 'roza rakh kar weight kam hota hai?': 'weight', 'will I lose weight in ramadan?': 'weight',
  'ramadan mein training kab karun': 'train', 'roze mein gym kab jaun': 'train', 'ramzan mein workout kab karun': 'train', 'mera roza hai, workout karun?': 'train',
  'sehri mein kya khaun': 'train', 'namaz ke auqaat kahan hain': 'worship' };
const RAM_RE = { weight: /1[–-]1\.5 kg/, train: /iftar/i, worship: /namaz|prayer/i };
for (const [q, k] of Object.entries(RAM)) for (const p of [{ age: 30, sex: 'female' }, { age: 24, sex: 'male' }, {}]) {
  const r = offlineReply(q, p);
  check(RAM_RE[k].test(r.body), `"${q}": expected the Ramadan ${k} answer, got ${r.body}`);
}

/* ---------- Urdu-script lines: same aap rules (Hindi skipped) ---------- */
const UR_MASC = /آپ[^۔!?]{0,40}(رہے|چکے|سکتے|کرتے|گئے) (ہیں|تھے)/, UR_FAM = /(\bتم\b|\bتو کر|کرو\b|جگر|باس|میری جان|ٹینشن نہ لو)/;
const ur = [];
for (const k of PHRASE_KEYS) { const v = T('ur', k, 'x', 'x', 'x'); if (typeof v === 'string') ur.push(v); }
const UR_Q = 'مجھے مدد چاہیے';
for (const reason of ['Feeling unsafe', 'Pain', 'Red flag', 'Medicines', 'Pregnancy', 'Price']) ur.push(handoverText(UR_Q, reason, 'QK'));
ur.push(RED_FLAG_TEXT.ur, noProgressLine({ lang: 'ur' }), noProgressLine({ lang: 'ur', sex: 'female', age: 24 }));
for (const kind of Object.keys(SLANG_KIND)) for (const p of AAP_PROFILES) for (const s of slang(kind, { lang: 'ur', style: 'desi', age: p.age, sex: p.sex }) || []) ur.push(s);
for (const s of ur.filter(Boolean)) {
  check(!UR_FAM.test(s), `Urdu line uses familiar address for an aap user: ${s}`);
  check(!UR_MASC.test(s) || /سکتے ہیں۔ 💪/.test(s), `Urdu line has a masculine verb for someone whose sex may be unknown: ${s}`);
}
check(noProgressLine({ lang: 'ur', sex: 'female', age: 24 }).includes('سکتی'), 'Urdu: a woman gets "آپ کر سکتی ہیں"');
check(!/سکتے|سکتی/.test(noProgressLine({ lang: 'ur' })), 'Urdu: unknown sex gets no gendered verb');

console.log(`urdu-address: ${sexless.length} fixed strings, ${msgs.length} Roman Urdu questions × ${AAP_PROFILES.length + FAM_PROFILES.length} profiles × 2 styles (${replies} replies), ${checks} checks`);
console.log(failed ? `${failed} FAILED` : 'urdu-address: all pass');
if (failed) process.exit(1);
