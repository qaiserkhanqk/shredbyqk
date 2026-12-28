// Joint-condition programmes inspired by NHS and rheumatology apps (research 2026-12-10,
// .claude/worktrees/RESEARCH-NHS-RHEUM-APPS-2026-12-10.md, features 5 and 7):
//   1. oaClass   a 6-week, 12-session knee and hip osteoarthritis class: one short education topic and one exercise
//                circuit each session, twice a week, with pain-guided progression (rehab.js classState / painLight).
//                The FORMAT is inspired by the NHS-backed ESCAPE-pain class. Its name, logo and text are NOT used
//                (Orthopaedic Research UK owns them); every word below is our own, written from NICE NG226 and OARSI.
//   2. raExercise rheumatoid arthritis: hands, wrists, general strength and aerobic activity (EULAR 2018 physical
//                activity recommendations; SARAH hand-exercise trial).
//   3. axspa     axial spondyloarthritis: spinal mobility, posture and breathing (ASAS-EULAR 2022 management
//                recommendations).
// RA and axSpA have a lighter flare-day version of every phase. The flare flag comes from flareOn() below.
//
// Pure data and small helpers, no imports, so rehab.js can import this file without an import cycle. rehab.js adds
// the red-flag sets (flagSets) and turns these into normal CONDITIONS, so check-ins, the pain rule, phase checks,
// reminders and sharing all work as for every other programme.
// Wording: never "treat", "cure" or "prevent"; nothing promises a result. EVERY session, dose and safety line needs a
// registered physiotherapist's sign-off before release (docs/rheum-programmes.md, [J] items; decision D-013).

// ---------- Flare flag ----------
// Another helper is building a flare diary at the same time. Until it lands, read a `flare` boolean from the state in
// whatever simple shape it takes, and default to "no flare". A flare-day toggle on the programme (plan.flareDay, a
// local date key) also counts, so the feature works on its own.
const localKey = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const todayKey = localKey;
/** true only when something clearly says "flare today"; anything missing or odd → false. */
export function flareOn(S, plan = null, now = Date.now()) {
  try {
    if (plan?.flareDay && plan.flareDay === localKey(now)) return true;
    // An open flare in the flare diary (js/joints.js, S.joints.flares: one with no end date) counts as a flare day.
    if ((S?.joints?.flares || []).some(x => x && x.start && !x.end && x.start <= localKey(now))) return true;
    const f = S?.flare;
    if (f === true) return true;
    if (f && typeof f === 'object') return f.on === true || f.active === true || f.today === true || f[localKey(now)] === true;
  } catch { /* fall through */ }
  return false;
}

// ---------- Shared safety card ----------
// "Talk to your doctor or physio before starting if…", shown before a programme starts (rehab.js programmeNotices
// via cond.preStart) and on the programme screen.
export const BEFORE_YOU_START = {
  oaClass: ['you have had a joint replaced, or are waiting for an operation on this joint', 'you have heart or lung problems, or get chest pain or breathlessness when you exert yourself', 'you have had a fall in the last year, or feel unsteady on your feet', 'one joint has recently become hot, red and swollen'],
  raExercise: ['you are in a flare that is not settling, or a joint is hot and swollen for the first time', 'you have neck pain with tingling or weakness in your hands or arms', 'you have heart or lung problems, or get chest pain or breathlessness when you exert yourself', 'you have had a joint replaced or hand surgery', 'you take steroid tablets long term or have been told you have thin bones'],
  axspa: ['you have been told your spine is fused or stiff in places, or have thin bones', 'you have a new pain after a fall or knock, even a small one', 'you have heart or lung problems, or get chest pain or breathlessness when you exert yourself', 'you have a red, painful eye or blurred vision (see a doctor the same day)'],
  walking: ['you get chest pain, tightness or breathlessness when you walk', 'you have been told to limit your activity by a doctor', 'you have had a fall in the last year, or feel unsteady on your feet', 'you have pain in the calf when walking that goes when you stop'],
};
export const safetyCardText = id => `Talk to your doctor or physio before starting if ${BEFORE_YOU_START[id].join('; or ')}.`;

// ---------- 1. Knee and hip osteoarthritis class ----------
// 12 sessions, 2 a week for 6 weeks. Each session: one education topic (plain English, our own words), then a circuit.
// Circuit doses depend on the level (1–3), which rises or falls with the pain rule after each session (classState in
// rehab.js). Time per station grows with the level; rounds stay at 2. [J] station times and the level rule.
export const CLASS_LEVEL_DOSE = { 1: '2 rounds × 30 s, your own pace', 2: '2 rounds × 45 s', 3: '2 rounds × 60 s' };
export const CLASS_LEVEL_NAME = { 1: 'Level 1 (start)', 2: 'Level 2', 3: 'Level 3' };
const CIRCUIT_A = ['sitToStand', 'quadSet', 'gluteBridge', 'isoHipAbd', 'heelSlide', 'calfRaise', 'singleLegBalance', 'standingKneeRaise'];
const CIRCUIT_B = ['sitToStand', 'stepUp', 'gluteBridge', 'sideLyingAbd', 'straightLegRaise', 'calfRaise', 'singleLegBalance', 'wallPushUp'];
const CIRCUIT_C = ['sitToStand', 'stepUp', 'bandedWalk', 'gluteBridge', 'legExtension', 'calfRaise', 'singleLegBalance', 'wallPushUp'];
// Sources for the topics: NICE NG226 (2022) sections on information and support, non-pharmacological management
// (exercise, weight, walking aids); OARSI 2019 non-surgical guideline (Bannuru et al., Osteoarthritis Cartilage 2019); NICE NG226 rationale on
// pain and activity. The words are ours and need physio sign-off [J].
export const CLASS_SESSIONS = [
  { n: 1, topic: 'What osteoarthritis is', text: 'Osteoarthritis means the joint has changed over time: the smooth lining, the bone underneath and the soft tissues around it. It is very common, and an X-ray does not tell you how much it will hurt. Joints are living tissue and respond to how they are used.', src: 'NICE NG226 (information and support)', circuit: CIRCUIT_A },
  { n: 2, topic: 'Why exercise is the core of the plan', text: 'Guidelines put exercise, information and (if needed) weight support first for everyone with knee or hip osteoarthritis. Strong muscles around the joint share the load. The benefit lasts while you keep going.', src: 'NICE NG226 (non-pharmacological management); OARSI 2019 core recommendations', circuit: CIRCUIT_A },
  { n: 3, topic: 'Hurt and harm', text: 'Some pain while you exercise is expected and is not a sign you are damaging the joint. The rule here: up to 4 out of 10 during exercise is fine if it settles by the next morning. If it is worse the next morning, the next session eases off.', src: 'NICE NG226 (information: exercise is safe); pain-monitoring model (Silbernagel et al. 2007)', circuit: CIRCUIT_A },
  { n: 4, topic: 'Pacing your day', text: 'Spread activity through the day instead of doing it all at once. Break long jobs into parts, change position often, and plan short rests before you need them.', src: 'NICE NG226 (information and support for self-management)', circuit: CIRCUIT_A },
  { n: 5, topic: 'Flare-ups', text: 'A flare-up is a spell of more pain and stiffness. It usually settles in a few days. Ease the amount, keep moving gently, then build back up. If one joint becomes hot, red and very swollen, see a doctor that day.', src: 'NICE NG226 (information and support); NICE CKS Septic arthritis', circuit: CIRCUIT_B },
  { n: 6, topic: 'Walking and staying active', text: 'General activity, like walking, sits alongside the strength work. Aim to build up brisk walking in 10-minute spells. The walking plan in the app counts them for you.', src: 'NICE NG226 (therapeutic exercise: general aerobic activity); OARSI 2019', circuit: CIRCUIT_B },
  { n: 7, topic: 'Weight and your joints', text: 'If you carry extra weight, losing some eases the load on knees and hips. Any amount helps, and more is likely to help more. Your doctor or a dietitian can support you.', src: 'NICE NG226 (weight management)', circuit: CIRCUIT_B },
  { n: 8, topic: 'Sleep, mood and pain', text: 'Poor sleep, worry and low mood can all turn pain up. A regular bedtime, a few minutes of slow breathing and staying in touch with people are worth trying. Tell your doctor if your mood stays low.', src: 'NICE NG226 (assessment of effect on sleep, mood and daily life)', circuit: CIRCUIT_B },
  { n: 9, topic: 'Pain relief: what to ask', text: 'Questions worth asking your doctor or pharmacist: which options suit my joints and my other health conditions, how and when to use them, and what side effects to look out for. The app does not suggest medicines.', src: 'NICE NG226 (pharmacological management is the prescriber\'s decision)', circuit: CIRCUIT_C },
  { n: 10, topic: 'Shoes, aids and daily tasks', text: 'Cushioned, supportive shoes help many people. A walking stick in the hand opposite the sore side, a higher chair, or a rail on the stairs can make daily tasks easier. A physio or occupational therapist can advise you.', src: 'NICE NG226 (walking aids and assistive devices)', circuit: CIRCUIT_C },
  { n: 11, topic: 'Setting your own goals', text: 'Pick one or two things you want to do more easily, like stairs, a longer walk or playing with grandchildren. Write down a small step for each week and tick it off.', src: 'NICE NG226 (shared decision-making and goals)', circuit: CIRCUIT_C },
  { n: 12, topic: 'Keeping it going', text: 'The gains fade if exercise stops. Keep strength work 2 to 3 times a week and walking on most days. See a doctor if pain keeps getting worse, the joint locks or gives way, or it stops you sleeping.', src: 'NICE NG226 (long-term exercise; follow-up and referral)', circuit: CIRCUIT_C },
];
export const CLASS_TOTAL = CLASS_SESSIONS.length;
const circuitRows = ids => ids.map(id => [id, CLASS_LEVEL_DOSE[1]]);

// ---------- Phase helpers (same shapes as rehab.js P(), pain(), psfs(), ask()) ----------
const P = (name, minWeeks, goal, exercises, criteria, flare) => ({ name, minWeeks, goal, exercises, criteria, ...(flare ? { flare } : {}) });
const pain = (max = 3) => ({ type: 'pain', max });
const psfs = min => ({ type: 'psfs', min });
const sessions = min => ({ type: 'sessions', min, label: `${min} class sessions done` });

const RA_FLARE = [['wristAROM', '1×5 each way, gentle, within comfort'], ['tendonGlides', '1×5'], ['gentleMobilityFlow', '5 min'], ['walk', 'short and easy, as able'], ['calmBreathing', '5 min']];
const AXSPA_FLARE = [['catCamel', '1×8, small range'], ['kneeRolls', '1×5 each side, slow'], ['chinTuck', '1×8'], ['calmBreathing', '5 min, deep breaths into the ribs'], ['walk', 'short and easy, as able']];

// Red flags specific to these programmes. rehab.js adds the general and body-area sets named in flagSets.
const RA_FLAGS = [
  { q: 'One joint suddenly hot, red and very swollen, especially with a fever or feeling unwell?', level: 'urgent', why: 'This can be a joint infection, which is more likely with rheumatoid arthritis and some of its medicines. See a doctor today.', src: 'NICE CKS Septic arthritis; BSR RA guideline (2017)' },
  { q: 'New neck pain with tingling, numbness or weakness in your hands, arms or legs, or loss of balance?', level: 'urgent', why: 'Rheumatoid arthritis can affect the top of the neck and press on the spinal cord.', src: 'NICE CKS Rheumatoid arthritis (cervical spine involvement); NICE NG100 (2018, updated 2020)' },
  { q: 'Fever, night sweats or a new cough while on medicines that lower your immunity?', level: 'urgent', why: 'Infections need prompt checks when your immune system is lowered.', src: 'BSR guideline on DMARD safety monitoring (Ledingham et al., Rheumatology 2017)' },
];
const AXSPA_FLAGS = [
  { q: 'A red, painful eye with blurred vision or sensitivity to light?', level: 'urgent', why: 'This can be eye inflammation (uveitis), which is linked to axial spondyloarthritis and needs an eye check today.', src: 'ASAS-EULAR 2022 management recommendations; NICE NG65 (2017)' },
  { q: 'New neck or back pain after a fall or a knock, even a small one?', level: 'urgent', why: 'A stiff or fused spine can break with less force than usual. It needs imaging before more exercise.', src: 'NICE NG65 (2017); Westerveld et al., Eur Spine J 2009 (spinal fracture in ankylosing spondylitis)' },
];

export const RHEUM_CONDITIONS = [
  { id: 'oaClass', name: 'Knee or hip osteoarthritis: 6-week class (12 sessions)', area: 'Knee', alsoAreas: ['Hip'], flagSets: ['knee', 'hipNoDvt', 'oaAge'], painLimit: 4, tests: ['chairStand30'], minSessions: 2,
    classSessions: CLASS_SESSIONS, walkingPlan: true,
    about: 'A 6-week class you do at home: 2 sessions a week, 12 in all. Each session starts with a short topic about living with osteoarthritis, then an exercise circuit. The circuit gets harder or easier depending on how your joint felt after the last session.',
    evidence: 'The format (education plus an exercise circuit, twice a week for 6 weeks) follows the class model studied in the UK (Hurley et al., Arthritis Rheum 2007; 30-month follow-up, Hurley et al., Arthritis Care Res 2012) and recommended as core care by NICE NG226 (2022) and the OARSI 2019 guideline: therapeutic exercise, information and self-management for everyone with knee or hip osteoarthritis. The topics and circuits here are our own.',
    preStart: safetyCardText('oaClass'),
    education: ['Pain during exercise that settles by the next morning is expected and is not a sign of harm.'],
    maintenance: 'Keep strength work going 2–3 times a week and walking on most days. The benefit fades when exercise stops.',
    phases: [
      P('Sessions 1–4: getting started', 2, 'Learn the circuit and the pain rule. 2 sessions a week.', circuitRows(CIRCUIT_A), [pain(4), sessions(4)]),
      P('Sessions 5–8: building up', 2, 'More stations and longer times as your joints allow.', circuitRows(CIRCUIT_B), [pain(4), sessions(8)]),
      P('Sessions 9–12: making it a habit', 2, 'Your own long-term routine.', circuitRows(CIRCUIT_C), [pain(4), sessions(12), psfs(6)]),
    ] },
  { id: 'raExercise', name: 'Rheumatoid arthritis: hands and whole-body exercise', area: 'General', alsoAreas: ['Wrist & hand'], flags: RA_FLAGS, flagSets: ['wrist'], painLimit: 4, needsDiagnosis: true, tests: ['chairStand30'],
    walkingPlan: true, flareVersion: true,
    about: 'For people whose rheumatoid arthritis has been diagnosed by a rheumatologist. Hand and wrist exercises to keep grip and movement, plus strength and walking for the whole body. On a flare day the app swaps to a short, gentle version.',
    evidence: 'EULAR 2018 recommendations for physical activity in inflammatory arthritis and osteoarthritis (Rausch Osthoff et al., Ann Rheum Dis 2018): aerobic activity, muscle strength, flexibility and neuromotor exercise, built into daily life and adapted to disease activity. Hand and wrist exercise follows the SARAH trial (Lamb et al., Lancet 2015): a tailored hand-exercise programme improved hand function at 12 months compared with usual care. NICE NG100 (2018): access to a physiotherapist and occupational therapist.',
    preStart: safetyCardText('raExercise'),
    education: ['On a flare day, rest hot or swollen joints and keep the others moving gently. Go back to your usual programme once the flare settles.', 'Morning stiffness often eases with warm water and gentle movement before you exercise.'],
    maintenance: 'Keep strength work 2 times a week and aerobic activity on most days for the long term.',
    phases: [
      P('Gentle start', 2, 'Keep the hands and wrists moving; light whole-body strength; short walks.', [['tendonGlides', '2×5'], ['wristAROM', '2×10 each way'], ['gripSqueeze', '2×10, soft ball'], ['thumbOpposition', '2×10'], ['sitToStand', '2×8'], ['wallPushUp', '2×8'], ['walk', '10–20 min, most days']], [pain(4), psfs(5)], RA_FLARE),
      P('Build strength', 4, 'Hand strength with a band or putty; whole-body strength twice a week; brisk walking.', [['gripSqueeze', '3×10'], ['reverseWristCurl', '2×10, very light'], ['thumbAbductionBand', '2×10'], ['sitToStand', '3×10'], ['bandRow', '3×10'], ['stepUp', '2×10'], ['walk', '20–30 min brisk, most days'], ['shoulderFlexRaise', '2×10, no weight, as high as is comfortable']], [pain(4), psfs(7)], RA_FLARE),
      P('Keep it going', 4, 'Long-term routine: strength twice a week, activity on most days.', [['gripSqueeze', '3×12'], ['thumbAbductionBand', '3×10'], ['gobletSquat', '3×10, light'], ['dbRow', '3×10, light'], ['calfRaise', '3×12'], ['walk', 'build towards 150 min a week'], ['shoulderFlexRaise', '2×10, no weight, as high as is comfortable']], [pain(4), psfs(8)], RA_FLARE),
    ] },
  { id: 'axspa', name: 'Axial spondyloarthritis: spine mobility, posture and breathing', area: 'Lower back', alsoAreas: ['Upper back'], flags: AXSPA_FLAGS, flagSets: ['spineEmergency'], painLimit: 4, needsDiagnosis: true, tests: ['trunkFlexion'],
    walkingPlan: true, flareVersion: true,
    about: 'For people whose axial spondyloarthritis (including ankylosing spondylitis) has been diagnosed by a rheumatologist. Daily movement for the whole spine, posture and back strength, and deep breathing to keep the ribs moving. On a flare day the app swaps to a short, gentle version.',
    evidence: 'ASAS-EULAR 2022 recommendations for the management of axial spondyloarthritis (Ramiro et al., Ann Rheum Dis 2023): patient education and regular exercise are the base of management; supervised exercise is preferred to home exercise alone. EULAR 2018 physical activity recommendations (Rausch Osthoff et al.). NICE NG65 (2017): a structured exercise programme including spinal mobility, posture and breathing. Cochrane review (Regnaux et al., 2019): exercise probably improves function and pain a little compared with no exercise.',
    preStart: safetyCardText('axspa'),
    education: ['Stiffness is often worst in the morning and after sitting. Moving usually eases it, so short movement breaks through the day are worth it.', 'Check your height and posture against a wall once a month (back of head, shoulders and bottom against the wall) to spot changes early. Tell your rheumatology team about any change.'],
    maintenance: 'Mobility every day, strength twice a week, and activity on most days, for the long term.',
    phases: [
      P('Daily mobility', 2, 'Move the whole spine every day; deep breathing; short walks.', [['catCamel', '2×10'], ['kneeRolls', '2×8 each side'], ['openBook', '2×8 each side'], ['chinTuck', '2×10'], ['seatedThoracicRot', '2×8 each side'], ['calmBreathing', '5 min, deep breaths into the ribs'], ['walk', '15–20 min, most days']], [pain(4), psfs(5)], AXSPA_FLARE),
      P('Posture and strength', 4, 'Back-straightening strength and posture; keep daily mobility.', [['proneThoracicExt', '3×10'], ['thoracicExt', '2×8'], ['wallSlide', '2×10'], ['bandPullApart', '3×12'], ['birdDog', '3×8 each side'], ['gluteBridge', '3×12'], ['calmBreathing', '5 min'], ['walk', '20–30 min brisk, most days']], [pain(4), psfs(7)], AXSPA_FLARE),
      P('Keep it going', 4, 'Long-term routine: mobility daily, strength twice a week, activity on most days.', [['catCamel', '2×10'], ['openBook', '2×8 each side'], ['proneThoracicExt', '3×12'], ['deadBug', '3×8 each side'], ['sidePlank', '3×20 s each side'], ['hipHingeDowel', '3×10'], ['walk', 'build towards 150 min a week']], [pain(4), psfs(8)], AXSPA_FLARE),
    ] },
];
