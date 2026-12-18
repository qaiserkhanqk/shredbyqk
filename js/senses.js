// Mouth, eyes and ears (Longevity > Mouth, eyes and ears). Areas longevity clinics check that Shred did not cover
// (research: side-session notes longevity-clinic-benchmark-2026-12-18.md §2c–2d; Abu Dhabi DoH Healthy Longevity
// Medicine Clinic Standard 2024 lists vision and hearing tools). A phone cannot test teeth, eyesight or hearing
// properly, so this is a short set of questions → what stands out → a plan → when to book a check. Never a test result.
// Pure (no DOM). Tested by tests/senses.test.mjs.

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
    { id: 'suddenEye', q: 'Sudden loss of sight, new flashes or floaters, or a painful red eye', red: true },
  ] },
  { id: 'ears', title: 'Ears and hearing', qs: [
    { id: 'noise', q: 'Conversations are hard to follow in a noisy room' },
    { id: 'loud', q: 'You listen through headphones loudly or for hours most days' },
    { id: 'ringing', q: 'Ringing or buzzing in your ears that does not go away' },
    { id: 'suddenEar', q: 'Hearing suddenly dropped in one or both ears', red: true },
  ] },
]);
export const qById = id => AREAS.flatMap(a => a.qs.map(q => ({ ...q, area: a.id }))).find(q => q.id === id) || null;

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
  nhsEyeUrgent: 'NHS: go to A&E or get an urgent eye appointment for sudden vision loss, flashes and new floaters, or a painful red eye (nhs.uk)',
  whoListen: 'WHO: safe listening (Make Listening Safe): keep personal audio at 60% volume or below and take breaks; free hearWHO hearing check app (who.int)',
  lancet: 'Livingston 2024, Lancet Commission: hearing loss is one of the biggest changeable risks for dementia; hearing aids may lower it (doi:10.1016/S0140-6736(24)01296-0)',
  suddenEar: 'NICE CKS and ENT UK: sudden hearing loss needs to be seen the same day or within 24 hours (cks.nice.org.uk)',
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
/** Red-flag answers: these need someone soon, before any habit change. */
export const redFlags = (a = {}) => AREAS.flatMap(x => x.qs).filter(q => q.red && a[q.id]).map(q => q.id);

/** The plan for mouth, eyes and ears. opts: { minor, age }. Returns { care, food, habits, moves, doctor }. */
export function sensesPlan(a = {}, { minor = false, age = null } = {}) {
  const care = [], food = [], habits = [], moves = [], doctor = [];
  care.push(sc('brush', 'Brush twice a day, 2 minutes, fluoride toothpaste', 'Spit out the toothpaste afterwards but do not rinse, so the fluoride keeps working.', 'strong', SRC.nhsTeeth, a.twice === false ? 'You said you brush less than twice a day.' : 'The base for every mouth.'));
  if (a.bleed) care.push(sc('between', 'Clean between your teeth daily', 'Interdental brushes or floss once a day. Some bleeding at first is common and usually settles within 2 weeks of cleaning daily.', 'moderate', [SRC.cochrane, SRC.nhsGums], 'Your gums bleed when you brush.'));
  care.push(sc('dentistCheck', 'Dentist check-up', a.dentist === false ? 'Book a check-up: it has been more than a year.' : 'Keep your check-ups at the gap your dentist suggests.', 'guidance', SRC.nice19, a.dentist === false ? 'No check in the last year.' : 'Problems caught early are smaller.'));
  care.push(sc('eyeTest', a.diabetes ? 'Eye check every 1 to 2 years' : 'An eye test every 2 years', a.near && !minor && (age == null || age >= 38) ? 'Close-up reading getting harder is very common from your 40s; an optician can check if reading glasses help.' : 'An optician checks sight and eye health, not just glasses.', 'guidance', a.diabetes ? SRC.diabetesEye : SRC.nhsEyeTest, a.diabetes ? 'Diabetes can affect the back of the eye before you notice.' : a.test2y === false ? 'No eye test in the last 2 years.' : 'A regular check.'));
  if (a.noise || a.ringing) care.push(sc('hearingTest', 'Get your hearing checked', 'Ask your doctor or a hearing clinic, or try the free hearWHO app from the World Health Organization as a first screen.', 'moderate', [SRC.whoListen, SRC.lancet], 'You find conversations hard to follow in noise, or your ears ring.'));
  if (a.tobacco) habits.push(sc('quitTobacco', 'Stopping tobacco and paan', 'Smoking, vaping, paan, gutka and naswar all harm the mouth. Your doctor or a stop-smoking service can help you quit.', 'strong', SRC.tobacco, 'You use tobacco or paan.'));
  food.push(sc('sugarTimes', 'Sweet things with meals, not between', 'Keep sugary food and drinks to mealtimes, and drink water between meals.', 'guidance', SRC.nhsTeeth, 'How often teeth meet sugar matters as much as how much.'));
  if (a.screens) habits.push(sc('screenBreaks', 'Screen breaks: 20-20-20', 'Every 20 minutes, look at something about 6 metres away for 20 seconds, and remember to blink.', 'guidance', SRC.aaoScreens, 'You spend long hours on screens.'));
  if (minor) habits.push(sc('outdoors', 'Time outdoors in daylight', 'About 2 hours a day outside, most days, for children and teenagers.', 'strong', SRC.outdoor, 'More daylight time lowered short-sight in children in a school trial.'));
  habits.push(sc('safeListening', 'Safe listening: 60% volume', 'Keep headphones at 60% or lower, take breaks, and wear ear plugs at loud events.', 'guidance', SRC.whoListen, a.loud ? 'You listen loudly or for long hours.' : 'Hearing damage from noise does not come back.'));
  habits.push(sc('sunEyes', 'Sunglasses in strong sun', 'Sunglasses that block UV (UV400 or 100% UV) when you are outside in the day.', 'guidance', SRC.aaoScreens, 'Strong sun in the Gulf.'));
  for (const id of redFlags(a)) doctor.push(id === 'ulcer' ? 'A mouth ulcer or patch that has lasted more than 3 weeks: see a dentist or doctor.' : id === 'suddenEye' ? 'Sudden loss of sight, new flashes or floaters, or a painful red eye: get urgent eye care today.' : 'Hearing suddenly dropped: see a doctor today or tomorrow; it matters to be seen quickly.');
  doctor.push('Gums that keep bleeding after 2 weeks of daily cleaning, a loose tooth or toothache: see a dentist.');
  return { care, food, habits, moves, doctor, why: { nhsMouth: SRC.nhsMouth, nhsEyeUrgent: SRC.nhsEyeUrgent, suddenEar: SRC.suddenEar } };
}
