// Mouth, eyes and ears (Longevity > Mouth, eyes and ears; screen title "Eye and ear symptoms" since 19 Dec 2026).
// A phone cannot test teeth, eyesight or hearing, so this is a short set of symptom questions → urgent action first
// if any → what stands out → a plan → when to book a check. Never a test result, never an all-clear.
// Pure (no DOM). Tested by tests/senses.test.mjs and tests/senses-safety.test.mjs.
//
// 19 Dec 2026 (QK final brief §3): the old combined question "Sudden loss of sight, new flashes or floaters, or a
// painful red eye" (key suddenEye) is split: sudden sight loss or severe eye pain is an emergency ("Seek emergency care
// now."), new flashes, floaters, a shadow or a painful red eye is urgent eye care today. Saved suddenEye answers are kept
// and read as an emergency (we cannot tell which symptom was meant) [J, conservative]. Sudden hearing loss: "Get medical
// help immediately." (NIDCD: sudden deafness is a medical emergency). Urgent advice never depends on any exercise score.
// The care routes and numbers below need review by a UAE and a Pakistan clinician before launch [J].
//
// 25 Dec 2026 (Digital Twin brief, section 07, requirement 20):
//   - An open urgent eye or ear answer is mirrored as an urgent finding for department 'senses' (syncSensesUrgent), so
//     exercise and step promotion close through the one activity gate. Only the level and time are kept there.
//   - A blank is never a No. urgency() now says which urgent questions are unanswered (`unanswered`, `known`), a Yes
//     that was taken back to blank stays open until it is answered Yes or No (pendingUrgent), and the listening
//     practice opens only after an explicit No to the sudden-hearing question (listeningGate).
//   - isMinor(): under 18 by age band or by age; sensesPlan() callers use it so a child with an age but no band is
//     not given the adult wording.
// Sources: NHS sudden vision loss (sources.csv 32); NICE QS185 sudden hearing loss (sources.csv 33).
import { setUrgent, clearUrgent } from './exercise-safety.js';

export const AREAS = Object.freeze([
  { id: 'mouth', title: 'Mouth and teeth', qs: [
    { id: 'bleed', q: 'Your gums bleed when you brush or floss' },
    { id: 'twice', q: 'You brush twice a day with fluoride toothpaste', good: true },
    { id: 'dentist', q: 'You have seen a dentist in the last 12 months', good: true },
    { id: 'tobacco', q: 'You smoke, vape, or chew paan, gutka, naswar or tobacco' },
    { id: 'ulcer', q: 'A mouth ulcer, or a red or white patch, that has lasted more than 3 weeks', red: true },
  ] },
  { id: 'eyes', title: 'Eyes', qs: [
    { id: 'test2y', q: 'You have had an eye test in the last 2 years', good: true },
    { id: 'near', q: 'Small print is harder to read up close than it used to be' },
    { id: 'screens', q: 'You spend more than 6 hours a day on screens' },
    { id: 'diabetes', q: 'You have diabetes' },
    { id: 'suddenSight', q: 'Sudden loss of sight in one or both eyes, or severe eye pain', red: true, urgent: true },
    { id: 'eyeUrgent', q: 'New flashes or floaters, a shadow or curtain across your sight, or a painful red eye', red: true, urgent: true },
  ] },
  { id: 'ears', title: 'Ears and hearing', qs: [
    { id: 'noise', q: 'Conversations are hard to follow in a noisy room' },
    { id: 'loud', q: 'You listen through headphones loudly or for hours most days' },
    { id: 'ringing', q: 'Ringing or buzzing in your ears that does not go away' },
    { id: 'suddenEar', q: 'Hearing suddenly dropped or went muffled in one or both ears', red: true, urgent: true },
  ] },
]);
// Answers saved before 19 Dec 2026. Shown (so it can be changed) only while a saved Yes is still there.
export const LEGACY = Object.freeze({ suddenEye: { id: 'suddenEye', area: 'eyes', q: 'Earlier question: sudden loss of sight, new flashes or floaters, or a painful red eye', red: true, urgent: true } });
export const qById = id => AREAS.flatMap(a => a.qs.map(q => ({ ...q, area: a.id }))).find(q => q.id === id) || LEGACY[id] || null;

// What to do now. Emergency first. Sources: SRC.nhsVisionLoss, SRC.nhsEyeUrgent, SRC.suddenEar. Ambulance numbers
// from js/safety.js NUMBERS (UAE 998, Pakistan 1122) [J: regional route wording needs clinician review].
const AMB = 'call an ambulance (998 in the UAE, 1122 in Pakistan)';
export const URGENT = Object.freeze({
  suddenSight: { id: 'suddenSight', level: 'emergency', area: 'eyes', head: 'Seek emergency care now.', body: `Sudden loss of sight or severe eye pain: go to the nearest emergency department now, or ${AMB}. Do not wait to see if it gets better.` },
  suddenEye: { id: 'suddenEye', level: 'emergency', area: 'eyes', head: 'Seek emergency care now.', body: `You said Yes to an earlier question about sudden loss of sight, new flashes or floaters, or a painful red eye. Go to the nearest emergency department now, or ${AMB}. If this no longer applies, change that answer below.` },
  eyeUrgent: { id: 'eyeUrgent', level: 'urgent', area: 'eyes', head: 'Get urgent eye care today.', body: 'New flashes or floaters, a shadow or curtain across your sight, or a painful red eye: see an eye doctor today, or go to an emergency department if you cannot. If your sight goes or the pain becomes severe, seek emergency care now.' },
  suddenEar: { id: 'suddenEar', level: 'urgent', area: 'ears', head: 'Get medical help immediately.', body: 'Hearing that suddenly dropped or went muffled: see a doctor or go to an emergency department today. Being seen quickly matters. Do not wait for it to settle, and do not use any listening exercise instead.' },
});
export const URGENT_IDS = Object.freeze(['suddenSight', 'suddenEye', 'eyeUrgent', 'suddenEar']);
/** Urgent answers → { level: 'emergency'|'urgent'|null, items: [{ id, level, head, body }] }, emergency first. Only a
 *  strict Yes (true) counts; unanswered never counts as No and never as an all-clear. */
export function urgency(a = {}) {
  const items = URGENT_IDS.filter(id => a?.[id] === true).map(id => URGENT[id])
    .sort((x, y) => (x.level === 'emergency' ? 0 : 1) - (y.level === 'emergency' ? 0 : 1));
  // `level: null` means only "no urgent Yes was given". It is not an all-clear: `known` is true only when every
  // current urgent question has an explicit Yes or No, and `unanswered` lists the ones that have neither.
  const unanswered = ASKED_NOW.filter(id => typeof a?.[id] !== 'boolean');
  return { level: items.length ? items[0].level : null, items, unanswered, known: unanswered.length === 0 };
}
/** The urgent questions the screen asks now (the legacy combined question is shown only while its saved Yes is there). */
const ASKED_NOW = Object.freeze(['suddenSight', 'eyeUrgent', 'suddenEar']);
/** Under 18, by age band or by a stated age. An unknown age is not treated as a child or as an adult here. */
export const isMinor = profile => profile?.ageBand === 'under18' || (+profile?.age > 0 && +profile.age < 18);

/* ---------- The exercise hold (js/exercise-safety.js urgent source 'senses') ---------- */
/** Urgent answers that were Yes when last mirrored and have since been taken back to blank (not answered No).
 *  A blank is not a No, so these stay open until the person answers. → [question ids] */
export function pendingUrgent(S) {
  const a = S?.senses?.answers || {};
  return (S?.senses?.gate?.ids || []).filter(id => URGENT[id] && typeof a[id] !== 'boolean');
}
/** What is open now for other screens (Longevity home): the urgent Yes answers and the Yes answers taken back to
 *  blank, emergency first (26 Dec 2026, audit T06: a Yes no longer hides a blank one). Same shape as urgency(): { level, items }. */
export function openUrgent(S) {
  const u = urgency(S?.senses?.answers || {}), pend = pendingUrgent(S); if (!pend.length) return u;
  const items = [...u.items, ...pend.map(id => URGENT[id])].sort((x, y) => (x.level === 'emergency' ? 0 : 1) - (y.level === 'emergency' ? 0 : 1));
  return { ...u, level: items.length ? items[0].level : null, items };
}
export const PENDING_TEXT = 'You took back a Yes to an urgent question. A blank is not a No. Answer it Yes or No below. Until then the urgent advice still stands.';
/**
 * Keeps the urgent finding for 'senses' in step with the saved answers. Pure (no DOM, storage or clock: pass `now`).
 *   - any urgent Yes, or a Yes taken back to blank → the finding is open (emergency if any of them is an emergency);
 *   - every one of them answered No → the finding is cleared (the person's own explicit answer);
 *   - it is raised again only for a new Yes or a step up to emergency, so the member's own record of a doctor's
 *     clearance (clearByDoctor) is not undone at the next start-up.
 * Only { at, level } is kept in the shared record. Returns 'set' | 'cleared' | null.
 */
export function syncSensesUrgent(S, now = Date.now()) {
  if (!S) return null;
  const a = S.senses?.answers || {}, yes = URGENT_IDS.filter(id => a[id] === true), open = [...new Set([...yes, ...pendingUrgent(S)])];
  if (!open.length) { if (S.senses?.gate) delete S.senses.gate; return clearUrgent(S, 'senses', now) ? 'cleared' : null; }
  const level = open.some(id => URGENT[id].level === 'emergency') ? 'emergency' : 'urgent';
  const g = S.senses?.gate, cur = S.profile?.exSafety?.urgent?.senses;
  const raise = !g || yes.some(id => !g.ids.includes(id)) || (g.level !== 'emergency' && level === 'emergency') || (cur && cur.level !== 'emergency' && level === 'emergency');
  (S.senses ||= {}).gate = { ids: open, level, at: raise ? now : g.at };
  if (!raise) return null;
  setUrgent(S, 'senses', { now, level });
  return 'set';
}

/* ---------- The listening practice gate ---------- */
export const LISTEN_ASK = 'Before the listening practice, answer the question about a sudden drop in hearing. A blank is not a No.';
/**
 * May the listening practice be offered or run? It is practice with headphones and noise, not a hearing test.
 * → { ok, why: null | 'off' | 'urgent' | 'pending' | 'ask' }. Open only when the switch is on, no urgent answer is
 * open, and the sudden-hearing question has an explicit No.
 */
export function listeningGate(S, flagOn) {
  if (!flagOn) return { ok: false, why: 'off' };
  const a = S?.senses?.answers || {};
  if (urgency(a).items.length) return { ok: false, why: 'urgent' };
  if (pendingUrgent(S).length) return { ok: false, why: 'pending' };
  if (a.suddenEar !== false) return { ok: false, why: 'ask' };
  return { ok: true, why: null };
}

export const SRC = Object.freeze({
  nhsTeeth: 'NHS: how to keep your teeth clean: brush twice a day for 2 minutes with fluoride toothpaste (1,350–1,500 ppm for adults), spit, do not rinse (nhs.uk)',
  nhsGums: 'NHS: gum disease: bleeding gums are the commonest early sign; see a dentist (nhs.uk)',
  nice19: 'NICE CG19, dental recall: check-ups every 3 to 24 months depending on the person\'s mouth (nice.org.uk)',
  cochrane: 'Worthington 2019, Cochrane review: flossing or interdental brushes with brushing reduced gum bleeding a little more than brushing alone (doi:10.1002/14651858.CD012018.pub2)',
  tobacco: 'WHO: tobacco, including smokeless tobacco such as gutka and naswar, causes mouth cancer (who.int, tobacco fact sheet)',
  nhsMouth: 'NHS: mouth cancer: see a GP or dentist about ulcers or red or white patches that have not healed in 3 weeks (nhs.uk)',
  nhsEyeTest: 'NHS: have an eye test every 2 years, or more often if advised (nhs.uk)',
  aaoScreens: 'American Academy of Ophthalmology: screen use: take regular breaks, the 20-20-20 rule, blink, keep the screen at arm\'s length (aao.org)',
  diabetesEye: 'American Diabetes Association Standards of Care: a dilated eye exam for people with diabetes, usually every 1 to 2 years (diabetesjournals.org)',
  outdoor: 'Wu 2018, school trial in Taiwan: more time outdoors in daylight lowered the number of children becoming short-sighted (Ophthalmology 125:1239, doi:10.1016/j.ophtha.2017.12.011)',
  nhsEyeUrgent: 'NHS: floaters and flashes in the eyes: get an urgent appointment or go to A&E for new flashes, floaters or a shadow; painful red eye needs urgent care (nhs.uk/conditions/floaters-and-flashes-in-the-eyes)',
  nhsVisionLoss: 'NHS: vision loss: go to A&E or call 999 if you suddenly lose sight in one or both eyes (nhs.uk/conditions/vision-loss)',
  whoListen: 'WHO: safe listening (Make Listening Safe): keep personal audio at 60% volume or below and take breaks; free hearWHO hearing check app (who.int)',
  lancet: 'Livingston 2024, Lancet Commission: hearing loss is one of the biggest changeable risks for dementia; hearing aids may lower it (doi:10.1016/S0140-6736(24)01296-0)',
  suddenEar: 'NIDCD: sudden deafness is a medical emergency; see a doctor immediately (nidcd.nih.gov/health/sudden-deafness). NICE CKS and ENT UK: same day or within 24 hours (cks.nice.org.uk)',
});
const sc = (id, title, body, level, src, why) => ({ id, title, body, level, sources: [].concat(src).map(text => ({ text })), why: [].concat(why || []) });

/** What stands out in the answers ({ id: true|false }). Returns [{ id, text, area }] in plain words. */
export function standOut(a = {}) {
  const out = [], add = (id, area, text) => out.push({ id, area, text });
  if (a.bleed) add('bleed', 'mouth', 'Gums that bleed when you brush');
  if (a.twice === false) add('twice', 'mouth', 'Brushing less than twice a day');
  if (a.dentist === false) add('dentist', 'mouth', 'No dentist check in the last year');
  if (a.tobacco) add('tobacco', 'mouth', 'Tobacco or paan');
  if (a.test2y === false) add('test2y', 'eyes', 'No eye test in the last 2 years');
  if (a.near) add('near', 'eyes', 'Close-up reading getting harder');
  if (a.screens) add('screens', 'eyes', 'Long screen hours');
  if (a.noise || a.ringing) add('hearing', 'ears', 'Hearing in noise or ringing ears');
  if (a.loud) add('loud', 'ears', 'Loud or long headphone use');
  return out;
}
/** Red-flag answers (including a saved legacy suddenEye): these need someone soon, before any habit change. */
export const redFlags = (a = {}) => [...AREAS.flatMap(x => x.qs), ...Object.values(LEGACY)].filter(q => q.red && a[q.id] === true).map(q => q.id);

/** One area's answers. Never an all-clear: unanswered → no label; part-answered → "n of m answered"; complete with
 *  nothing to act on → "All answered" (a count, not a verdict). Red flags count as something to act on. */
export function areaStatus(a = {}, areaId) {
  const ar = AREAS.find(x => x.id === areaId); if (!ar) return null;
  const total = ar.qs.length, answered = ar.qs.filter(q => typeof a[q.id] === 'boolean').length;
  const items = [...standOut(a).filter(x => x.area === areaId).map(x => x.text),
    ...redFlags(a).filter(id => qById(id)?.area === areaId).map(id => (URGENT[id] ? URGENT[id].head : 'See a dentist or doctor: a patch or ulcer for over 3 weeks'))];
  const state = !answered ? 'unanswered' : answered < total ? 'partial' : 'complete';
  const label = state === 'unanswered' ? null : state === 'partial' ? `${answered} of ${total} answered` : items.length ? `${items.length} to act on` : 'All answered';
  return { state, answered, total, label, items };
}

/** The plan for mouth, eyes and ears. opts: { minor, age }. Returns { care, food, habits, moves, doctor }. */
export function sensesPlan(a = {}, { minor = false, age = null } = {}) {
  const care = [], food = [], habits = [], moves = [], doctor = [];
  care.push(sc('brush', 'Brush twice a day, 2 minutes, fluoride toothpaste', 'Spit out the toothpaste afterwards but do not rinse, so the fluoride keeps working.', 'strong', SRC.nhsTeeth, a.twice === false ? 'You said you brush less than twice a day.' : 'The base for every mouth.'));
  if (a.bleed) care.push(sc('between', 'Clean between your teeth daily', 'Interdental brushes or floss once a day. Some bleeding at first is common and usually settles within 2 weeks of cleaning daily.', 'moderate', [SRC.cochrane, SRC.nhsGums], 'Your gums bleed when you brush.'));
  care.push(sc('dentistCheck', 'Dentist check-up', a.dentist === false ? 'Book a check-up: it has been more than a year.' : 'Keep your check-ups at the gap your dentist suggests.', 'guidance', SRC.nice19, a.dentist === false ? 'No check in the last year.' : 'Problems caught early are smaller.'));
  care.push(sc('eyeTest', a.diabetes ? 'Eye check every 1 to 2 years' : 'An eye test every 2 years', a.near && !minor && (age == null || age >= 38) ? 'Close-up reading getting harder is very common from your 40s; an optician can check if reading glasses help.' : 'An optician checks sight and eye health, not just glasses.', 'guidance', a.diabetes ? SRC.diabetesEye : SRC.nhsEyeTest, a.diabetes ? 'Diabetes can affect the back of the eye before you notice.' : a.test2y === false ? 'No eye test in the last 2 years.' : 'A regular check.'));
  if (a.noise || a.ringing) care.push(sc('hearingTest', 'Get your hearing checked', 'Ask an audiologist or your doctor for a hearing assessment.', 'moderate', [SRC.whoListen, SRC.lancet], 'You find conversations hard to follow in noise, or your ears ring.'));
  if (a.tobacco) habits.push(sc('quitTobacco', 'Stopping tobacco and paan', 'Smoking, vaping, paan, gutka and naswar all harm the mouth. Your doctor or a stop-smoking service can help you quit.', 'strong', SRC.tobacco, 'You use tobacco or paan.'));
  food.push(sc('sugarTimes', 'Sweet things with meals, not between', 'Keep sugary food and drinks to mealtimes, and drink water between meals.', 'guidance', SRC.nhsTeeth, 'How often teeth meet sugar matters as much as how much.'));
  if (a.screens) habits.push(sc('screenBreaks', 'Screen breaks: 20-20-20', 'Every 20 minutes, look at something about 6 metres away for 20 seconds, and remember to blink.', 'guidance', SRC.aaoScreens, 'You spend long hours on screens.'));
  if (minor) habits.push(sc('outdoors', 'Time outdoors in daylight', 'About 2 hours a day outside, most days, for children and teenagers.', 'strong', SRC.outdoor, 'More daylight time lowered short-sight in children in a school trial.'));
  habits.push(sc('safeListening', 'Safe listening: 60% volume', 'Keep headphones at 60% or lower, take breaks, and wear ear plugs at loud events.', 'guidance', SRC.whoListen, a.loud ? 'You listen loudly or for long hours.' : 'Hearing damage from noise does not come back.'));
  habits.push(sc('sunEyes', 'Sunglasses in strong sun', 'Sunglasses that block UV (UV400 or 100% UV) when you are outside in the day.', 'guidance', SRC.aaoScreens, 'Strong sun in the Gulf.'));
  for (const id of redFlags(a)) doctor.push(id === 'ulcer' ? 'A mouth ulcer or patch that has lasted more than 3 weeks: see a dentist or doctor.' : `${URGENT[id].head} ${URGENT[id].body}`);
  doctor.push('Gums that keep bleeding after 2 weeks of daily cleaning, a loose tooth or toothache: see a dentist.');
  return { care, food, habits, moves, doctor, why: { nhsMouth: SRC.nhsMouth, nhsEyeUrgent: SRC.nhsEyeUrgent, nhsVisionLoss: SRC.nhsVisionLoss, suddenEar: SRC.suddenEar } };
}
