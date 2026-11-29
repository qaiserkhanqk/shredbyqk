// The client journey (product owner's flow, 2026-11-28, ordered as the best apps do it: focus first, plan shown before
// the email; docs/onboarding-research-2026-11-28.md):
//   1. Name   2. Main focus: Physical health, Mental health, Injury rehab or Performance
//   3. Physical health only: the goal (fat loss, muscle, recomposition, strength)
//   4. About you (sex, age; periods for women 18+, js/onboarding.js)   5. Height and weight   6. Daily activity (steps)
//   7. Your plan: training, food (calories, protein) and mind, the days, and an email to save it. Start.
// Everyone gets training, food and mind; the focus only decides what comes first.
// The area decides which tools are shown up front; every other tool stays on the "All tools" page.
// Pure logic, no DOM: tested by tests/journey.test.mjs.

/* ---------- Daily activity: step bands ---------- */
// Bands follow the pedometer categories of Tudor-Locke & Bassett (Sports Med 2004;34:1-8) and Tudor-Locke et al.
// (Appl Physiol Nutr Metab 2008;33:1-6): under 5,000 sedentary, 5,000–7,499 low active, 7,500–9,999 somewhat
// active, 10,000+ active, 12,500+ highly active. "On the go" (15,000+) is the product owner's top band for people
// who walk all day for work. `mid` is the band's typical daily steps, used for energy.
export const STEP_BANDS = Object.freeze([
  { id: 'sitting', label: 'Mostly sitting', sub: 'Under 5,000 steps a day. Desk job, driving, studying', mid: 3500 },
  { id: 'light', label: 'Lightly active', sub: '5,000 to 7,500 steps. Some walking, errands, housework', mid: 6250 },
  { id: 'active', label: 'Active', sub: '7,500 to 10,000 steps. On your feet a fair bit: teacher, shop, nurse', mid: 8750 },
  { id: 'very', label: 'Very active', sub: '10,000 to 15,000 steps. Walking a lot most days, or a physical job', mid: 12500 },
  { id: 'onthego', label: 'On the go', sub: '15,000+ steps. On your feet all day: delivery, waiting tables, building sites', mid: 17500 },
]);
// "Not sure" counts as lightly active: a middle guess that the two-weekly check-ins correct (js/adapt.js).
export const NOT_SURE_BAND = 'light';
// Energy from steps: walking costs about 0.5 kcal per kg per km (Compendium of Physical Activities, ~3.5 METs at a
// normal pace), and 1,000 steps is about 0.75 km, so ≈ 0.4 kcal per kg per 1,000 steps on top of resting burn.
// Everything that isn't steps or training (digesting food, fidgeting, standing) is the 1.15 × resting burn base.
export const KCAL_PER_KG_PER_1000_STEPS = 0.4;
export const BASE_FACTOR = 1.15;
export const stepBand = id => STEP_BANDS.find(b => b.id === id) || null;
/** Daily burn before training, from resting burn (Mifflin-St Jeor), weight and step band. Null if the band is unknown. */
export function dailyBurnFromSteps(bmr, weightKg, bandId) {
  const b = stepBand(bandId); if (!b || !(bmr > 0) || !(weightKg > 0)) return null;
  return bmr * BASE_FACTOR + (b.mid / 1000) * KCAL_PER_KG_PER_1000_STEPS * weightKg;
}

/* ---------- Units ---------- */
export const cmFromFtIn = (ft, inch) => { const t = (+ft || 0) * 12 + (+inch || 0); return t > 0 ? Math.round(t * 2.54) : null; };
export const ftInFromCm = cm => { const t = Math.round((+cm || 0) / 2.54); return { ft: Math.floor(t / 12), inch: t % 12 }; };
export const kgFromLb = lb => (+lb > 0 ? Math.round(+lb * 0.45359237 * 10) / 10 : null);
export const lbFromKg = kg => (+kg > 0 ? Math.round(+kg / 0.45359237) : null);
/** Height and weight the app can use, or a plain-words reason. */
export function checkBody({ heightCm, weightKg }) {
  if (!(heightCm >= 120 && heightCm <= 230)) return 'Height should be between 120 and 230 cm (3 ft 11 in to 7 ft 6 in).';
  if (!(weightKg >= 30 && weightKg <= 300)) return 'Weight should be between 30 and 300 kg (66 to 660 lb).';
  return null;
}
export const emailOk = e => !e || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(e).trim());

/* ---------- Areas and goals ---------- */
// focus: the value the rest of the app already uses (S.profile.focus). Wording says what each area does; nothing
// here claims to treat or cure a condition (CLAUDE.md, health-claims rule).
export const AREAS = Object.freeze([
  { id: 'physical', focus: 'train', label: 'Physical health', sub: 'Lose fat, build muscle, get stronger. Workouts with live form coaching and food tracking' },
  { id: 'mental', focus: 'calm', label: 'Mental health', sub: 'Brain training, calm breathing, sleep, Quran and dua' },
  { id: 'rehab', focus: 'recover', label: 'Injury rehab', sub: 'A step-by-step plan for a pain or injury, with safety checks first' },
  { id: 'performance', focus: 'athlete', label: 'Performance', sub: 'For athletes: speed, power and agility tests, 3D movement lab, sport programme' },
]);
export const PHYSICAL_GOALS = Object.freeze([
  { goal: 'lose', label: 'Fat loss', sub: 'Lose fat, keep your muscle' },
  { goal: 'muscle', label: 'Muscle building', sub: 'Size, shape and definition' },
  { goal: 'recomp', label: 'Body recomposition', sub: 'Lose fat and build muscle at the same time' },
  { goal: 'strength', label: 'Get stronger', sub: 'Lift heavier on the big lifts' },
]);
export const area = id => AREAS.find(a => a.id === id) || null;
export const areaForFocus = focus => AREAS.find(a => a.focus === focus) || AREAS[0];
/** The training goal (S.profile.goal) an area sets when it has no goal question of its own. */
export const AREA_GOAL = Object.freeze({ performance: 'athlete' });

/* ---------- Which tools each area sees first ---------- */
// Tool ids are the app's screen ids ([data-go=…]). The rest are on "All tools".
export const TOOLS_FOR = Object.freeze({
  physical: ['longevity', 'scan', 'fitage'],
  mental: ['brain', 'calm', 'reader'],
  rehab: ['rehab', 'gait', 'scan'],
  performance: ['combine', 'lab', 'gait'],
});
export const toolsFor = areaId => TOOLS_FOR[areaId] || TOOLS_FOR.physical;

/* ---------- Muhammad: "take me to…" ---------- */
// A client asks where something is or how to do it; Muhammad answers with the steps and a button that opens it.
// Checked on the phone before anything is sent, so it works offline. Order matters: the first match wins.
const PLACES = [
  ['food', 'Food', /\b(food|meals?|ate|eat(ing)?|calories?|kcal|macros?|protein|log (a |my )?(meal|food)|barcode|khana|khaana)\b/i, 'Tap Food at the bottom. Snap your meal, say what you ate, or search a dish.'],
  ['reader', 'Quran reader', /\b(quran|qur'?an|surah|ayah|tilawat|recitation)\b|قرآن/i, 'Tap Today, then All tools, then Read the Quran. It continues where you left off.'],
  ['brain', 'Brain', /\b(brain|memory|focus games?|reaction|reflex|dimagh)\b/i, 'Tap Today, then Brain. Start with the speed drill.'],
  ['calm', 'Calm', /\b(calm|breath(e|ing)?|relax|sleep|stress(ed)?|sukoon|dua)\b/i, 'Tap Today, then Calm now. Breathe along for a few minutes.'],
  ['combine', 'Athlete Combine', /\b(combine|sprint|agility|5-0-5|jump test|vertical jump|speed test|athlete test)\b/i, 'Tap Today, then All tools, then Athlete Combine. Prop the phone up and follow the steps.'],
  ['lab', '3D Lab', /\b(3d|lab|biomechanic\w*|two cameras?|four cameras?|skeleton)\b/i, 'Tap Today, then All tools, then 3D Lab.'],
  ['rehab', 'Rehab', /\b(rehab\w*|physio\w*|recovery plan)\b/i, 'Tap Today, then All tools, then Rehab. It asks a few safety questions first.'],
  ['scan', 'Posture and body fat', /\b(posture|body ?fat|body scan)\b/i, 'Tap Today, then All tools, then Posture and body fat.'],
  ['vitals', 'Body check', /\b(heart rate|hrv|pulse|vitals|body check)\b/i, 'Tap Today, then All tools, then Body check. Cover the back camera with your fingertip.'],
  ['skin', 'Skin Log', /\b(skin|acne|breakouts?|sunscreen|spf|skincare|skin care)\b/i, 'Tap Today, then All tools, then Skin Log. Photos, your routine and a weekly check-in.'],
  ['longevity', 'Longevity', /\b(longevity|healthspan|blood tests?|blood results?|lab results?|cholesterol|hba1c|vitamin d|sit and rise|one[- ]leg)\b/i, 'Tap Today, then All tools, then Longevity. Your checks, score and blood test log are there.'],
  ['fitage', 'Fitness Age', /\b(fitness age|body age)\b/i, 'Tap Today, then All tools, then Fitness Age.'],
  ['gait', 'Test how you move', /\b(gait|walking test|running test|how i (walk|run|move))\b/i, 'Tap Today, then All tools, then Test how you move.'],
  ['cycle', 'Cycle', /\b(period|cycle tracking|menstrua\w*|ovulat\w*)\b/i, 'Tap Cycle at the bottom. If you don\'t see it, turn on period tracking in Me, then Profile.'],
  ['board', 'Leaderboard', /\b(leaderboard|rank(ing)?|points)\b/i, 'Tap Me, then Leaderboard.'],
  ['report', 'Weekly report', /\b(weekly report|week in review|report)\b/i, 'Tap Me, then Your week in review.'],
  ['progress', 'Me', /\b(progress|my weight|weigh[- ]?in|profile|settings?|my name|my details|units?)\b/i, 'Tap Me at the bottom.'],
  ['train', 'Train', /\b(workouts?|train(ing)?|program(me)?|exercises?|gym|session|sets?|reps?|form check|camera)\b/i, 'Tap Train at the bottom, then Start workout.'],
  ['body', 'All tools', /\b(all tools|tools|features|what can (you|this app|the app) do)\b/i, 'Tap Today, then All tools.'],
];
// Only when they're asking to go somewhere or how to do something; a normal chat message goes to Muhammad as usual.
// Urdu script and Hindi (Devanagari): place words and "where / how / open", checked without \b.
const PLACES_NL = [
  ['food', /(کھانا|کھانے|خوراک|کیلوری|खाना|भोजन|कैलोरी)/], ['reader', /(قرآن|سورہ|सूरह|क़ुरान|कुरान)/],
  ['train', /(ورک\s*آؤٹ|ورزش|वर्कआउट|कसरत|व्यायाम)/], ['calm', /(سکون|نیند|सुकून|नींद|सांस|साँस)/],
  ['rehab', /(ری\s*ہیب|فزیو|रिहैब|फिजियो)/], ['progress', /(پروفائل|سیٹنگ|प्रोफ़ाइल|प्रोफाइल|सेटिंग)/],
];
const ASKS_WAY_NL = /(کہاں|کیسے|کھولو|کھولیں|دکھاؤ|दिखाओ|कहाँ|कहां|कैसे|खोलो|खोलें)/;
const OPEN_IT = { ur: l => `نیچے والا بٹن دبائیں، ${l} کھل جائے گا۔`, roman: l => `Neeche wala button dabayein, ${l} khul jayega.`, hi: l => `नीचे वाला बटन दबाएँ, ${l} खुल जाएगा।` };
const ASKS_WAY = /\b(where|how (do|can) i|take me|go to|open|show me|find|i want to|i wanna|want to|can i|help me (find|use)|kahan|kahaan|kaise|kaisay|kholo|khol do|dikhao)\b|کہاں|کیسے/i;
/**
 * @param {string} text the client's message
 * @param {{cycleOn?: boolean, lang?: 'en'|'ur'|'roman'|'hi'}} [opt]
 * @returns {null | {go: string, label: string, reply: string}}
 */
export function navIntent(text, { cycleOn = false, lang = 'en' } = {}) {
  const t = String(text || '').trim(); if (!t || t.length > 160) return null;
  const say = r => (lang !== 'en' && OPEN_IT[lang] ? { ...r, reply: OPEN_IT[lang](r.label) } : r);
  if (ASKS_WAY_NL.test(t) || t.split(/\s+/).length <= 2) {
    for (const [go, re] of PLACES_NL) if (re.test(t)) { const p = PLACES.find(x => x[0] === go); return say({ go, label: p[1], reply: p[3] }); }
  }
  const short = t.split(/\s+/).length <= 3;
  if (!ASKS_WAY.test(t) && !short) return null;
  for (const [go, label, re, reply] of PLACES) {
    if (!re.test(t)) continue;
    if (go === 'cycle' && !cycleOn) return say({ go: 'progress', label: 'Me', reply: 'Period tracking is off. Tap Me, then Profile, and turn on period tracking. A Cycle tab then appears at the bottom.' });
    return say({ go, label, reply });
  }
  return null;
}

/* ---------- The plan: training, food and mind for everyone ---------- */
// The focus decides what leads; nobody is left without training, food targets or a mind session.
// Mental health: a gentle 3-day plan (movement helps mood). Injury rehab: the rehab plan is the training until rehab
// clears them for the gym. Performance: the athlete program. Physical health: the program for their goal. Sign-up no
// longer asks about lifting experience, so the beginner version of a program is used when there is one (it finds
// working weights with light first sets); the Train tab can switch programs any time.
export const AREA_PROGRAM = Object.freeze({ mental: 'coreControl', rehab: null });
export const MIND_LINE = Object.freeze({
  mental: 'Mind first: a daily calm or brain session leads your Today screen.',
  physical: 'Mind: a 3-minute calm or brain session on rest days.',
  rehab: 'Mind: a 3-minute calm session to help you relax and sleep.',
  performance: 'Mind: focus and reaction drills before you train, calm breathing after.',
});
/** The training goal (S.profile.goal) for an area and its goal answer. */
export const goalFor = (areaId, goal) => areaId === 'physical' ? (PHYSICAL_GOALS.some(g => g.goal === goal) ? goal : 'lose') : AREA_GOAL[areaId] || null;

/** The Mind line of the plan, using their sleep (1–10, higher is better) and stress (1–10, higher is worse). */
export function mindPlanLine(areaId, sleep, stress) {
  const base = (MIND_LINE[areaId] || MIND_LINE.physical).replace(/^Mind( first)?: /, (m, f) => (f ? 'Mind comes first: ' : ''));
  const poorSleep = sleep && sleep <= 5, highStress = stress && stress >= 7;
  if (!poorSleep && !highStress) return base;
  const what = [poorSleep && `sleep ${sleep}/10`, highStress && `stress ${stress}/10`].filter(Boolean).join(' and ');
  return `With ${what}, your plan starts with 3 minutes of slow breathing before bed, and Muhammad checks in on it each week. ${base}`;
}
