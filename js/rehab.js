// Shred Rehab: evidence-informed rehabilitation exercise SUPPORT. Not diagnosis, not treatment, no clinician involved
// unless one uses clinician mode. Don't call it a clinic, care plan or treatment: see the 2026-11-27 compliance review.
//
// How it works (follows how published rehab guidelines stage exercise):
//   1. Safety first. Red-flag questions for every condition. Any "yes" stops the programme and
//      tells the person where to go (emergency services, same-day GP, or physio first).
//   2. Programmes are phased. A phase is passed on CRITERIA (pain, measured movement, strength,
//      symmetry, function), with a minimum time. Calendar time alone is not enough.
//   3. Load is guided by pain (pain-monitoring model, Silbernagel et al. 2007): some pain during
//      exercise is acceptable if it stays under the limit and settles by the next morning.
//   4. Progress is measured. Camera tests (rom.js) and the Patient-Specific Functional Scale (PSFS;
//      Stratford et al. 1995) track change against the person's own baseline and other side.
//   5. After surgery, or for any injury not yet assessed, the surgeon's or physio's plan overrides this one.
//      Programmes marked surgeonLed only move phase when a clinician acts in clinician mode, after the
//      surgeon's restrictions have been entered.
// Content summarises mainstream clinical guidelines (NICE, JOSPT clinical practice guidelines, BJSM
// consensus statements). The 2026-11-29 upgrade follows docs/research/rehab-evidence-2026-11-29.md.
// EVERY programme, threshold and safety question must be reviewed and signed off by a registered
// physiotherapist before release, and user-facing wording goes through compliance review (decision D-013).

import { recordOutcome, outcomeSummary, trendWords } from './outcomes.js';
import { RHEUM_CONDITIONS, CLASS_LEVEL_DOSE } from './rheum.js';
import { answerOf, countsAsYes, missingKeys, completionGate, unresolvedRed, applyOrders, currentPlan, finishApproved, voidRow, EVIDENCE_FRESH_DAYS } from './ir-safety.js';
import { strengthSummary, saneTrend, agreement, realChange, errorBand, gapVerdict, STRENGTH_TESTS, DYNAMOMETER_GROUPS, GROC, AGREEMENT_MIN_PAIRS } from './assess.js';
import { settled, isOpen } from './two-check.js';
import { captureQuality } from './ir-rom-adapter.js';
import { GROUPS } from './rehab-scan-rules.js';
import { ageNow } from './aigate.js';
import { localDay } from './local-day.js'; // the phone's own calendar day, not the UTC day (25 Dec 2026)

// ---------------- Safety screening ----------------
// level: 'emergency' (ambulance / emergency department now), 'urgent' (see a doctor today), 'soon' (see a doctor within
// 2 weeks), 'assess' (get checked by a physio or doctor before starting).
// Sources for the 2026-11-29 additions are in docs/research/rehab-evidence-2026-11-29.md (Part 1 §2 and E2.2). Wording
// and levels need physiotherapist sign-off. Single questions are weak on their own: they are asked together.
export const GENERAL_FLAGS = [
  { q: 'Do you feel generally unwell, have a fever, or have you lost weight without trying?', level: 'urgent' },
  { q: 'Have you ever had cancer, or do you have pain at night that doesn\'t ease in any position?', level: 'urgent' },
  { q: 'Is the area hot, red and swollen?', level: 'urgent' },
  { unchecked: true, q: 'Did this start with a big fall, crash or impact?', level: 'assess' },
  { q: 'Is numbness, pins and needles or weakness getting worse?', level: 'urgent' },
];

const DVT = { q: 'Is your calf swollen, hot or tender, especially after surgery, a cast or a long journey?', level: 'emergency', why: 'This can be a blood clot (DVT).' };
const PE = { q: 'Sudden breathlessness, chest pain or coughing up blood, especially since surgery or a spell of not moving much?', level: 'emergency', why: 'This can be a blood clot in the lung.' };
// Osteoarthritis is only called that at 45 or over (NICE NG226). Younger: find the cause first. A diagnosis skips it.
/** The answer when the member's age is already known (counted forward from the day it was given), so it is not asked twice
 *  (31 Dec 2026). The safety check shows that age with a Change button. Not known: undefined, and it is asked. */
const OA_AGE = { fact: true, known: (p, now) => { const a = ageNow(p, now); return a >= 13 && a <= 110 ? a < 45 : undefined; }, q: 'Are you under 45?', level: 'assess', why: 'Under 45, knee or hip pain is less likely to be osteoarthritis, so a physio or doctor should find the cause first.' };
// 2026-12-06 additions (comparison doc Part 1 gap #4). Every new item carries `src`, the published source it follows,
// listed again in docs/rehab-red-flags.md for the design-history file. Wording and levels need physiotherapist sign-off.
const AAA = { q: 'Sudden, severe back or belly pain that feels tearing or throbbing, especially if you are over 50, smoke, or have been told you have an aortic aneurysm?', level: 'emergency', why: 'This can be a problem with the main artery in the belly (aortic aneurysm).', src: 'NICE NG156 Abdominal aortic aneurysm (2020), 1.1; Finucane et al., JOSPT 2020 (IFOMPT red flags)' };
const PMR = { q: 'Are you 50 or over, with pain and stiffness in both shoulders or both hips that came on over days to weeks and is worst in the morning?', level: 'soon', why: 'This pattern can be polymyalgia rheumatica, which a doctor should check within 2 weeks. If you also have a new headache, jaw pain on chewing or vision changes, see a doctor today.', src: 'BSR guideline for polymyalgia rheumatica (Dasgupta et al., Rheumatology 2010; update 2024); NICE CKS Polymyalgia rheumatica' };
const GOUT = { q: 'Did a joint become extremely painful, hot, red and swollen within a day, without an injury?', level: 'urgent', why: 'This can be gout or a joint infection, which a doctor should check today.', src: 'NICE NG219 Gout (2022), 1.1.1; NICE CKS Septic arthritis' };
const AVN = { q: 'Deep groin or hip pain if you take long-term steroids, drink heavily, have sickle cell disease, or have had a hip fracture or dislocation?', level: 'soon', why: 'These raise the risk of loss of blood supply to the hip bone (avascular necrosis), which needs a scan.', src: 'Mont et al., J Bone Joint Surg Am 2020;102(12):1084-99 (osteonecrosis of the femoral head)' };
// Anticoagulants: bleeding into a joint or muscle, and head injury (CT within 8 hours, NICE NG232). Asked for every area.
export const ANTICOAG = { q: 'Do you take a blood thinner (warfarin, apixaban, rivaroxaban, edoxaban, dabigatran) and has the area swollen up fast or bruised badly, or did you hit your head?', level: 'urgent', alwaysAsk: true, why: 'On a blood thinner, bleeding into a joint or muscle, or after a knock to the head, needs a doctor today.', src: 'NICE NG232 Head injury (2023), 1.4.11; Rodriguez-Merchan, Blood Coagul Fibrinolysis 2016 (haemarthrosis on anticoagulants)' };
// Cervical arterial dysfunction: the IFOMPT framework's "5 Ds and 3 Ns", dissection pain and Horner's signs.
const CAD = [
  { q: 'Numbness of the face or lips, feeling sick, flickering or jumping eyes, or unsteady walking that started with the neck pain?', level: 'emergency', why: 'These can mean a problem with the blood supply to the brain.', src: 'Rushton et al., IFOMPT International Framework for Examination of the Cervical Region, JOSPT 2023;53(1):7-22' },
  { q: 'A sudden neck or head pain unlike any you have had before, especially after neck manipulation, a sudden twist or a minor knock?', level: 'emergency', why: 'This can be a tear in an artery in the neck (dissection).', src: 'Rushton et al., JOSPT 2023;53(1):7-22; Thomas, Man Ther 2016 (cervical arterial dissection)' },
  { q: 'A drooping eyelid, or one pupil smaller than the other, since the neck pain started?', level: 'emergency', why: 'With neck pain, this can be a sign of an artery problem in the neck.', src: 'Rushton et al., JOSPT 2023;53(1):7-22 (Horner\'s syndrome)' },
];
const WOUND = { q: 'After surgery: fever, or a wound that is red, hot, swelling, leaking or opening?', level: 'urgent', why: 'This can be a wound or joint infection.' };

const R = {
  // Cauda equina wording follows the GIRFT national pathway (2023). The first question must stay an emergency item.
  spine: [
    { q: 'New trouble passing urine, not feeling when your bladder is full, or new loss of bowel control?', level: 'emergency', why: 'This can be cauda equina syndrome, which needs emergency care.' },
    { q: 'New numbness or tingling around your bottom, genitals or back passage, or a new change in sexual function?', level: 'emergency', why: 'This can be cauda equina syndrome, which needs emergency care.' },
    { q: 'Leg weakness that is severe or getting worse, or a foot that slaps or drags?', level: 'emergency', why: 'Fast-changing weakness can mean pressure on the nerves.' },
    // 25 Dec 2026 (Injury & Recovery brief 05 B3, QA-002): was 'soon' (a doctor within 2 weeks, with a choice to carry on).
    // Leg symptoms on both sides are a cauda equina warning sign in the NHS and NICE lists (NICE CKS Sciatica, red flags:
    // bilateral sciatica; NHS back pain page: get emergency help), so it now gets the emergency advice and nothing is built.
    { q: 'Pain down both legs at the same time?', level: 'emergency', why: 'Pain, numbness or weakness in both legs at once can mean the nerves at the base of the spine are being squeezed. This needs to be checked today.' },
    { q: 'Do you have osteoporosis or take long-term steroids, and did the pain start suddenly?', level: 'urgent', why: 'This can be a spinal fracture.' },
    { q: 'A weakened immune system, injected drugs, or a recent spinal injection or operation, together with new back pain?', level: 'urgent', why: 'This raises the chance of a spinal infection.' },
    AAA,
    { q: 'Back pain for over 3 months that started before age 45, is worst in the morning with stiffness for over 30 minutes, and eases with exercise?', level: 'assess', why: 'This pattern is worth a check for inflammatory back pain.' },
  ],
  neck: [
    { q: 'Dizziness, double vision, trouble speaking or swallowing, or sudden falls?', level: 'emergency', why: 'These can mean a problem with the blood supply to the brain.' },
    { unchecked: true, q: 'Neck pain after a fall, crash or blow to the head, especially if you are 65 or older or have tingling in your arms?', level: 'emergency', why: 'The neck may need imaging before it is moved.' },

    ...CAD,
  ],
  // Signs of pressure on the spinal cord (cervical myelopathy): asked for every neck and upper-back programme.
  cord: [
    { q: 'Clumsy hands (buttons, writing), pins and needles in both arms or legs, or unsteady walking?', level: 'urgent', why: 'This can mean pressure on the spinal cord, which needs prompt specialist review.' },
    { q: 'Arm weakness that is getting worse week by week?', level: 'urgent' },
  ],
  headache: [
    { q: 'A sudden, severe headache that reached its worst within a minute ("worst ever")?', level: 'emergency', why: 'This can be bleeding in the brain.' },
    { q: 'Headache with weakness, numbness, speech or vision changes, confusion, fever or a stiff neck?', level: 'emergency' },
    { q: 'A new kind of headache that started after age 50, or tenderness at the temples or jaw pain when chewing?', level: 'urgent', why: 'This can be inflammation of the arteries (giant cell arteritis).' },
    { q: 'Headache that is worse lying down or on coughing or straining, or that wakes you from sleep?', level: 'urgent' },
    { q: 'A headache pattern that has clearly changed or is steadily getting worse?', level: 'assess' },
  ],
  shoulder: [
    { q: 'Shoulder or arm pain together with chest pain, breathlessness or sweating?', level: 'emergency', why: 'This can be a heart problem.' },
    { unchecked: true, q: 'After a fall or injury, can you not lift your arm at all, or does the shoulder look out of place?', level: 'urgent', why: 'This can be a dislocation, fracture or large tendon tear.' },
    { unchecked: true, q: 'Since a fall or dislocation, numbness on the outside of the upper arm, or weak arm lifting if you are over 40?', level: 'urgent', why: 'This can be a nerve injury or a tendon tear that needs early review.' },

    PMR,
  ],
  elbow: [
    { unchecked: true, q: 'After a fall, can you not fully straighten or bend your elbow, or is it very swollen?', level: 'urgent', why: 'This can be a fracture.' },
    { q: 'Numbness in your ring and little finger, or a weak grip that\'s getting worse?', level: 'assess' },
  ],
  wrist: [
    { unchecked: true, q: 'After a fall onto your hand, is it tender in the hollow at the base of the thumb (the dip you see when you stick your thumb out)?', level: 'urgent', why: 'This can be a scaphoid fracture, which can be missed on the first X-ray and must be protected.' },
    { unchecked: true, q: 'Is the wrist visibly out of shape, or can you not move it at all after an injury?', level: 'emergency' },
    { q: 'A hot, red, swollen finger or wrist, especially after a cut or bite?', level: 'emergency', why: 'This can be an infection of a tendon or joint.' },
    { q: 'Constant numbness in the thumb, index and middle fingers, or wasting of the muscle at the base of the thumb?', level: 'assess', why: 'Constant symptoms or muscle wasting mean the nerve needs a specialist assessment soon.' },
  ],
  hip: [
    { unchecked: true, q: 'After a fall, can you not put weight on the leg?', level: 'emergency', why: 'This can be a hip fracture.' },
    { q: 'Groin pain with a limp in a child or teenager?', level: 'urgent' },
    { q: 'Groin or hip pain that is worse with running or hopping and now hurts when you walk?', level: 'urgent', why: 'This can be a stress fracture at the hip, which needs imaging before more loading.' },
    PMR,
    AVN,
    DVT,
  ],
  knee: [
    { q: 'Is your knee locked right now (you can\'t straighten it fully)?', level: 'urgent', why: 'A locked knee can mean a torn meniscus is caught in the joint and needs to be seen soon.' },
    { unchecked: true, coveredByDiagnosis: true, q: 'Did your knee swell up within a few hours of an injury?', level: 'urgent', why: 'Fast swelling can mean a ligament, meniscus or bone injury that needs a scan.' },
    { unchecked: true, q: 'After an injury, any of these: you are 55 or older, you can\'t take 4 steps, it is tender on the kneecap only or on the bony bump on the outside just below the knee, or you can\'t bend the knee to a right angle?', level: 'urgent', why: 'This can be a fracture and needs an X-ray (Ottawa knee rules).' },
    GOUT,
    DVT,
  ],
  thigh: [
    { unchecked: true, q: 'Did you feel a pop at your sitting bone, with a large bruise and a gap you can feel?', level: 'urgent', why: 'This can be a tendon pulled off the bone, which may need surgery.' },
    DVT,
  ],
  ankle: [
    { unchecked: true, q: 'Could you not take 4 steps straight after the injury, or is it tender on the back edge or tip of either ankle bone (the lower 6 cm)?', level: 'urgent', why: 'This can be a fracture and needs an X-ray (Ottawa ankle rules).' },
    { unchecked: true, q: 'After an injury, is it tender on the bony bump on the outside middle of the foot, or on the bone at the inside top of the foot?', level: 'urgent', why: 'This can be a fracture in the middle of the foot and needs an X-ray (Ottawa foot rules).' },
    { unchecked: true, q: 'Did you feel or hear a snap at the back of the ankle, like being kicked?', level: 'emergency', why: 'This can be an Achilles tendon rupture, which needs medical care within days.' },
    // High ankle (syndesmosis) sprain: slower return, sometimes surgery (Salameh 2022: about 39 days back without surgery, 71 with).
    { q: 'Is the pain mainly above the ankle, worse when the foot turns outwards or when you squeeze the two shin bones together halfway up?', level: 'assess', alwaysAsk: true, why: 'This can be a high ankle sprain, which takes longer and sometimes needs a specialist. Get it checked before this programme.' },
    GOUT,
    DVT,
  ],
  shin: [
    { q: 'Is there sharp pain on one spot of the bone, pain at rest or at night, or pain that makes you limp?', level: 'urgent', why: 'This can be a stress fracture.' },
    { unchecked: true, q: 'After an injury, severe pain in the shin or calf that seems out of proportion, with a tight, swollen leg or a numb foot?', level: 'emergency', why: 'This can be compartment syndrome, which needs emergency care.' },
    { q: 'Shin tightness or burning that comes on at the same point in every run and goes within minutes of stopping?', level: 'assess', why: 'This pattern is worth an assessment before more running.' },
  ],
  // High-risk bone stress sites: front of the shin, navicular, base of the 5th metatarsal, neck of the femur.
  stressFracture: [
    { q: 'Pain on one spot of bone at the front of the shin, the top of the inner midfoot, the outer edge of the foot, or deep in the groin, that is worse with running or hopping?', level: 'urgent', why: 'These are high-risk stress fracture sites that need imaging before more running.' },
    { q: 'Missed or stopped periods, a big drop in how much you eat, or a previous stress fracture?', level: 'assess', why: 'Low energy availability raises the risk of bone stress injuries. A sports doctor or dietitian can check this.' },
  ],
  // After any operation or fracture. Asked at the start and at every weekly check-in.
  postOp: [
    { q: 'Fever, or a wound that is red, hot, swelling, leaking or opening?', level: 'urgent', why: 'This can be a wound or joint infection.' },
    { q: 'A swollen, hot or tender calf, or sudden breathlessness or chest pain?', level: 'emergency', why: 'This can be a blood clot.' },
    { q: 'Has your surgeon given you restrictions (weight-bearing, brace, sling, range limits) that have not been entered here yet?', level: 'assess', why: 'The surgeon\'s restrictions come first. Ask your surgeon or physio to enter them in clinician mode.' },
  ],
};
R.thoracic = [
  { q: 'Upper back or chest-wall pain with breathlessness, chest tightness, sweating, or pain spreading to the jaw or left arm?', level: 'emergency', why: 'This can be a heart or lung problem.' },
  { q: 'Upper back pain that is constant, worse at night, and not changed by moving?', level: 'urgent' },
  { unchecked: true, q: 'Did this start after a fall or blow, and do you have osteoporosis or take long-term steroids?', level: 'urgent', why: 'This can be a spinal fracture.' },
  ...R.cord,
];
R.pelvis = [
  { q: 'Are you pregnant: any vaginal bleeding, fluid loss, regular tightenings, reduced baby movements, or severe one-sided pain?', level: 'emergency', why: 'Contact your maternity unit now.' },
  { fact: true, unchecked: true, q: 'Are you pregnant, or have you given birth in the last 12 months?', level: 'assess', why: 'Pelvic pain in and after pregnancy should be assessed by a pelvic health physiotherapist first. Your midwife or doctor can refer you.' },
  ...R.spine,
];

// Emergency and same-day advice depends on where the person is. The owner is in the UAE, where 999 is
// police and 998 is the ambulance, and the NHS doesn't exist. Region comes from the device time zone
// and language; when unknown, the common numbers are listed rather than guessing one.
const US_ZONES = /^America\/(New_York|Chicago|Denver|Phoenix|Los_Angeles|Anchorage|Detroit|Indiana|Kentucky|Boise|Toronto|Vancouver|Edmonton|Winnipeg|Halifax)|^Pacific\/Honolulu/;
export function emergencyInfo({ timeZone, lang } = {}) {
  // Read the device only when the caller gives neither, so a caller (or test) can state a region exactly.
  if (timeZone === undefined && lang === undefined) {
    try { timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { /* no Intl */ }
    try { lang = globalThis.navigator?.language; } catch { /* no navigator */ }
  }
  const tz = timeZone || '', lg = lang || '';
  const doctorToday = 'Don\'t start this programme until you\'ve been checked.';
  if (tz === 'Asia/Dubai' || /-AE$/i.test(lg)) return { region: 'UAE', number: '998',
    text: 'Call 998 for an ambulance (999 is police), or go to the nearest emergency department. Don\'t exercise.',
    urgent: `See a doctor today: a same-day GP appointment or an urgent care clinic. ${doctorToday}`, numberNote: 'UAE ambulance. 999 is police.' };
  if (tz === 'Asia/Karachi' || /-PK$/i.test(lg)) return { region: 'Pakistan', number: '1122',
    text: 'Call 1122 for an ambulance (Rescue 1122; 15 is police), or go to the nearest emergency department. Don\'t exercise.',
    urgent: doctorToday, numberNote: 'Pakistan ambulance (Rescue 1122). 15 is police.' };
  if (tz === 'Europe/London' || /-GB$/i.test(lg)) return { region: 'UK', number: '999',
    text: 'Call 999 or go to A&E. Don\'t exercise.',
    urgent: `Contact your GP for a same-day appointment, or NHS 111. ${doctorToday}`, numberNote: 'UK emergency number.' };
  if (US_ZONES.test(tz) || /-(US|CA)$/i.test(lg)) return { region: 'US', number: '911',
    text: 'Call 911 or go to the emergency room. Don\'t exercise.',
    urgent: `See a doctor today: your doctor or an urgent care clinic. ${doctorToday}`, numberNote: 'US and Canada emergency number.' };
  return { region: null, number: null,
    text: 'Call your local emergency number (998 ambulance in the UAE, 1122 in Pakistan, 999 in the UK, 911 in the US, 112 in the EU) or go to an emergency department. Don\'t exercise.',
    urgent: `See a doctor today: a same-day appointment or an urgent care clinic. ${doctorToday}`, numberNote: '' };
}

export function flagAdvice(level, info = emergencyInfo()) {
  if (level === 'emergency') return { title: 'Get emergency help now', text: info.text, number: info.number, numberNote: info.numberNote };
  if (level === 'urgent') return { title: 'See a doctor today', text: info.urgent.replace(/^See a doctor today: (.)/, (_, c) => c.toUpperCase()) }; // the title says it once
  if (level === 'soon') return { title: 'See a doctor within 2 weeks', text: 'Book a doctor\'s appointment within the next 2 weeks and don\'t start this programme until you\'ve been checked. If anything changes with your bladder, bowels, or feeling around your bottom or genitals, or a leg gets weaker, get emergency help straight away.' };
  return { title: 'Get assessed first', text: 'See a physiotherapist or doctor to confirm what\'s wrong before starting. Then ask them whether this programme suits you.' };
}
export const FLAG_ADVICE = Object.fromEntries(['emergency', 'urgent', 'soon', 'assess'].map(l => [l, flagAdvice(l)]));

/**
 * Worst level among the answered "yes" flags, or null if all clear.
 * Flags marked `unchecked` describe how an injury happened (a fall, a snap, swelling after injury). They exist to
 * send an UNASSESSED injury to a clinician, so they don't block someone whose injury has already been
 * diagnosed. Symptom flags (bladder changes, DVT, chest pain, fever) always apply.
 */
export function triage(answers, { diagnosed = false, confirmed = false } = {}) {
  const order = { emergency: 4, urgent: 3, soon: 2, assess: 1 };
  const groupYes = {};
  for (const a of answers) if (a.yes && a.group) groupYes[a.group] = (groupYes[a.group] || 0) + 1;
  let worst = null;
  for (const a of answers) {
    if (!a.yes || skipWhenDiagnosed(a, { diagnosed, confirmed })) continue;
    const level = levelOf(a, groupYes, { diagnosed });
    if (level && (!worst || order[level] > order[worst])) worst = level;
  }
  return worst;
}

/**
 * Which "yes" answers a diagnosis lets through (accuracy audit, 2026-12-03).
 * A diagnosis the person only reports (one tap, nobody checks it) skips the "get it checked first" items and the
 * injury-history items that the diagnosis itself covers (a fast-swelling knee for a diagnosed ACL). It does NOT skip
 * the fracture and trauma items at emergency or urgent level (deformed wrist, can't weight-bear, Ottawa rules,
 * Achilles snap, neck pain after a fall): a sprain diagnosis can miss a scaphoid or ankle fracture, and these are the
 * items where a miss does harm. A diagnosis marked confirmed by a clinician (clinician mode) keeps the old rule.
 * Needs physiotherapist sign-off.
 */
export function skipWhenDiagnosed(f, { diagnosed = false, confirmed = false } = {}) {
  if (!diagnosed || f.alwaysAsk) return false;
  if (f.level === 'assess' || f.coveredByDiagnosis) return true;
  if (!f.unchecked) return false;
  return confirmed || !['emergency', 'urgent'].includes(f.level);
}

// How many "yes" answers a group of questions needs before it counts. Single questions are weak on their own.
const GROUP_NEEDS = { inflam: 2 };
/**
 * The level one "yes" carries. 27 Dec 2026 (safety brief, QA-040): below its group's count a question used to say nothing,
 * so "three or more joints swollen" on its own let a programme start. A question marked `alone` now asks for a check first,
 * at the lowest existing level, which a diagnosis covers like every other 'assess' item. The 2-of-4 rule is unchanged.
 * Which signs should count alone, and how fast, is on the unsigned list (docs/safety-activation/clinician-review.md). [J]
 */
const levelOf = (f, groupYes, { diagnosed = false } = {}) => (!f.group || groupYes[f.group] >= (GROUP_NEEDS[f.group] || 1) ? f.level : f.alone && !diagnosed ? f.alone : null);

/**
 * Inflammatory-arthritis screen, asked for every area and never skipped by a diagnosis. Two or more "yes" answers →
 * see a doctor within 2 weeks. Built from the EULAR early-arthritis referral signs (Emery 2002, PMID 11874828:
 * 3+ swollen joints, a positive squeeze test, morning stiffness of 30 minutes or more), NICE NG100 and the ASAS and
 * Berlin features of inflammatory back pain (PMID 19147614, 16447233). Knee and hip osteoarthritis are only called
 * that at 45 or over with stiffness of 30 minutes or less (NICE NG226), so stiffness is asked here and age is asked
 * in the osteoarthritis programmes. Wording and the 2-of-4 rule need rheumatologist sign-off.
 */
export const INFLAM_SCREEN = [
  { group: 'inflam', alwaysAsk: true, q: 'Are your joints or back stiff for more than 30 minutes after you wake up?', level: 'soon', why: 'Long morning stiffness is a sign of joint inflammation rather than wear.' },
  { group: 'inflam', alone: 'assess', alwaysAsk: true, q: 'Are three or more joints swollen, or do the same joints hurt on both sides (for example both wrists, or the knuckles of both hands)?', level: 'soon', why: 'Swelling in several joints, or in the hands on both sides, is an early arthritis sign that needs a doctor within weeks.' },
  { group: 'inflam', alwaysAsk: true, q: 'Do you or a parent, brother or sister have psoriasis, Crohn\'s disease or colitis, an inflamed eye (uveitis), or an inflammatory arthritis?', level: 'soon', why: 'These conditions often run alongside inflammatory arthritis.' },
  { group: 'inflam', alwaysAsk: true, q: 'Does back or joint pain wake you in the second half of the night and ease once you get up and move?', level: 'soon', why: 'Pain that is worst at rest and better with movement points to inflammation.' },
];

/** Every question the start-of-programme safety check asks for a programme. */
export const safetyQuestions = c => [...c.flags, ...GENERAL_FLAGS, ANTICOAG, ...INFLAM_SCREEN];

/** Result of the safety check: the worst level, and the questions that caused it (to show on the stop screen). */
export function safetyResult(qs, ans, opts = {}) {
  // 25 Dec 2026 (brief 04 B): Yes / No / Not sure. "Not sure" counts as present; a blank is reported in `missing`, never
  // read as "No" by the caller (js/ir-safety.js).
  const answers = qs.map((f, i) => ({ ...f, yes: countsAsYes(ans[i]) }));
  const level = triage(answers, opts);
  const groupYes = {};
  answers.forEach(a => { if (a.yes && a.group) groupYes[a.group] = (groupYes[a.group] || 0) + 1; });
  const hits = level ? qs.filter((f, i) => countsAsYes(ans[i]) && !skipWhenDiagnosed(f, opts) && levelOf(f, groupYes, opts) === level) : [];
  return { level, hits, missing: missingKeys(qs.map((_, i) => i), ans) };
}

// ---------------- Age gate, session stop, discharge (2026-12-06, comparison doc gap #4) ----------------
/**
 * Under-18 gate. Children and teenagers get injuries adults don't (growth-plate and apophysis injuries, slipped upper
 * femoral epiphysis, Perthes), so an adult programme must not start on self-report alone.
 *   under 13           → stop: the app is for 13 and over; see a physio or doctor.
 *   13–17              → only with a clinician's check AND a parent's or guardian's agreement, both answered yes.
 *   18+, or age unknown → no gate (the safety check asks "Are you under 18?" when the age is unknown).
 * Sources: NICE CKS "Limp in children" (SUFE, Perthes); Frush & Lindenfeld, Sports Health 2009 (growth-plate injury).
 */
export const UNDER18_Q = { q: 'Are you under 18?', id: 'u18' };
export const UNDER18_CLEAR_Q = { q: 'Has a physio or doctor checked this injury, and does a parent or guardian agree to you doing this programme?', id: 'u18ok' };
export function ageGate(age, { cleared = false } = {}) {
  const a = Number(age);
  if (!Number.isFinite(a) || a <= 0 || a >= 18) return { ok: true };
  if (a < 13) return { ok: false, level: 'assess', why: 'Shred rehab is for ages 13 and over. A physio or doctor should look after injuries in younger children.' };
  if (cleared) return { ok: true, minor: true, note: 'Under 18: a clinician\'s check and a parent\'s or guardian\'s agreement were confirmed by the user (not verified by the app).' };
  return { ok: false, level: 'assess', why: 'Under 18, growing bones can be injured in ways adults\' can\'t, so a physio or doctor should check it first, and a parent or guardian should agree to the programme.' };
}

/**
 * "Stop: something's wrong" during or right after a session. Exercise-specific stop signs (ACSM Guidelines for Exercise
 * Testing and Prescription, 11th ed., 2021: signs to stop exercise) plus the programme's own symptom flags. Injury-history
 * items (`unchecked`) are left out: they describe how it started, not something new in a session.
 */
export const SESSION_STOP = [
  { q: 'Chest pain or pressure, fainting or nearly fainting, or sudden severe breathlessness?', level: 'emergency', why: 'Stop now. This can be a heart or lung problem.', src: 'ACSM GETP 11th ed. (2021), indications to stop exercise' },
  { q: 'A sudden sharp pain with a pop or snap, or the joint gave way or now looks out of place?', level: 'urgent', why: 'This can be a new tear, fracture or dislocation.', src: 'Ardern et al., BJSM 2016 return-to-sport consensus (re-injury signs)' },
  { q: 'Pain far above your limit that hasn\'t eased within a few minutes of stopping?', level: 'assess', why: 'Pain that stays high after stopping means the load was too much or something has changed. Get it checked before the next session.', src: 'Silbernagel et al., Am J Sports Med 2007 (pain-monitoring model)' },
];
export const sessionStopQuestions = c => {
  const seen = new Set();
  return [...SESSION_STOP, ...c.flags, ...GENERAL_FLAGS, ANTICOAG].filter(f => !f.unchecked && f.level !== 'assess' || SESSION_STOP.includes(f)).filter(f => !seen.has(f.q) && seen.add(f.q));
};

/**
 * Pause a programme after a warning sign. The pause is cleared only by a clinician (applyClinician 'resume'), and both
 * the pause and the restart go into the programme log, so the audit trail shows who restarted it and why.
 */
export function pauseForFlag(plan, level, hits, where, now = Date.now()) {
  const qs = hits.map(h => h.q).join(' | ');
  plan.paused = { at: now, level, where, reason: `${where}: warning sign reported (${level}). ${qs}`.trim() };
  (plan.notes ||= []).push({ at: now, text: `Programme paused. ${plan.paused.reason}`, kind: 'safety' });
  return plan.paused;
}

/**
 * Discharge screen: asked when the last phase's checks are all met, before the programme is marked complete.
 * Red flags stop it as usual. Any "yes" to a readiness item keeps the programme open with advice; all "no" discharges.
 * Items follow the return-to-sport continuum (Ardern et al., BJSM 2016) and the psychological-readiness evidence
 * (Ardern et al., BJSM 2014: fear of re-injury predicts not returning). Needs physiotherapist sign-off.
 */
export const DISCHARGE_ITEMS = [
  { id: 'pain', q: 'Does it still hurt more than 2 out of 10 in everyday activities?', advice: 'Keep the last phase going until everyday pain stays at 2/10 or below.' },
  { id: 'instab', q: 'In the last 2 weeks, has it given way, locked, or swelled up after activity?', advice: 'Giving way, locking or swelling should be checked by a physio before you finish.' },
  { id: 'fear', q: 'Are you still avoiding an activity you want to do because you fear hurting it again?', advice: 'Confidence is part of recovery. Build up that activity in small steps, and a physio can help plan them.' },
  { id: 'plan', q: 'Are you unsure what to do if it flares up again?', advice: 'Read the flare-up advice below and keep it: ease the load for 2–3 days, then build back up. Get checked if a warning sign appears.' },
];
export const dischargeQuestions = c => [...c.flags.filter(f => !f.unchecked), ...GENERAL_FLAGS.filter(f => !f.unchecked), ANTICOAG];
/**
 * 25 Dec 2026 (Injury & Recovery brief 04 B; kit probe G4, G5). Everything is checked again here, at the moment of
 * finishing, and on a direct call: the last phase, a pause, open holds, every answer given, the last phase's own checks
 * (pain days, measurements, clinician ticks), an activity rating on record, no review outstanding, and a clinician's
 * approval where the programme is surgeon-led or approval was switched on. A blank is never read as "No".
 * ctx.holds: holds the caller knows about that are not on the plan (an open warning sign, a scan stop): [{ id, title }].
 * Statuses: 'stop' (a warning sign) | 'blocked' | 'incomplete' | 'notYet' | 'discharged'.
 */
export function dischargeResult(c, plan, flagAns = {}, itemAns = {}, now = Date.now(), ctx = {}) {
  const qs = dischargeQuestions(c);
  const { level, hits } = safetyResult(qs, flagAns, { diagnosed: true });
  let ev = null, cur = null, review = false, known = !!(c && plan && Array.isArray(c.phases) && Number.isInteger(plan.phase));
  if (known) {
    try { const full = { checkins: [], tests: [], psfs: [], kneeTests: [], strength: [], selfChecks: [], ...plan };
      ev = evaluatePhase(c, plan.phase, full, now); cur = currentPlan(full, now, EVIDENCE_FRESH_DAYS); review = needsReview(c, cur); } catch { ev = null; }
  }
  const last = a => (a || []).slice(-1)[0]; // cur: this episode's own, recent readings in date order (js/ir-safety.js)
  const lastPhase = known && plan.phase === c.phases.length - 1;
  const g = completionGate({
    known, lastPhase, paused: !!plan?.paused, holds: ctx.holds || [],
    redFlag: level ? { level, hits } : null,
    missingFlags: missingKeys(qs.map((_, i) => i), flagAns), missingItems: missingKeys(DISCHARGE_ITEMS.map(i => i.id), itemAns),
    openItems: DISCHARGE_ITEMS.filter(i => answerOf(itemAns[i.id]) === 'yes'), unsureItems: DISCHARGE_ITEMS.filter(i => answerOf(itemAns[i.id]) === 'unsure'),
    evidenceMet: !!ev?.allMet, goalRated: Number.isFinite(last(cur?.psfs)?.score), needsReview: review,
    authorityNeeded: known && (isSurgeonLed(c, plan) || !!plan.requireApproval || (!!c.clinicianFirst && !plan.confirmedBy)),
    authorityGiven: finishApproved(plan),
  });
  if (g.status === 'stop') return { status: 'stop', level: g.level, hits: g.hits };
  if (g.status === 'notYet') return { status: 'notYet', items: g.items, reasons: g.reasons };
  if (g.status !== 'ok') return { status: g.status, reasons: g.reasons, missingFlags: g.missingFlags || [], missingItems: g.missingItems || [], unmet: ev ? ev.items.filter(i => !i.advisory && !i.met).map(i => i.label) : [] };
  const summary = { at: now, phase: plan.phase + 1, psfs: last(cur.psfs)?.score ?? null, sane: last(cur.sane)?.value ?? null, groc: last(cur.groc)?.value ?? null };
  return { status: 'discharged', summary };
}
export const FLARE_ADVICE = 'If it flares up: ease the load for 2–3 days (fewer sets, smaller range, keep moving), then build back up over a week. If a warning sign appears, stop and get checked.';

// ---------------- Pain monitoring ----------------
/**
 * Traffic light from a check-in (0–10 scales). limit = the condition's acceptable pain during exercise.
 * green: carry on or progress · amber: keep the same load · red: reduce load for the next session.
 * Pass { quota: isQuota(cond, plan) } as the third argument for programmes that progress by planned activity.
 */
export function painLight({ during, after, nextMorning, usualMorning = null }, limit = 3, { quota = false } = {}) {
  const worseNextDay = nextMorning != null && usualMorning != null ? nextMorning > usualMorning + 1 : nextMorning != null && nextMorning > limit;
  // Quota (planned-activity) progression for persistent pain: pain on the day doesn't change the plan.
  // Only a flare-up that is still there the next morning does.
  if (quota) return worseNextDay
    ? { light: 'red', advice: 'It was still stirred up the next morning. Next session: drop back to an amount you can manage, then build up again.' }
    : { light: 'green', advice: 'No flare-up the next morning. Keep to your planned amount, whatever the pain is on the day.' };
  if (during > limit + 2 || worseNextDay || (after != null && after > limit + 2)) return { light: 'red', advice: 'Pain went too high or hadn\'t settled by the next morning. Next session: reduce the load (fewer sets, lighter, smaller range) and check in again.' };
  if (during > limit || (after != null && after > limit)) return { light: 'amber', advice: 'A little above your pain limit. Keep the same load next time, don\'t progress yet.' };
  return { light: 'green', advice: 'Pain stayed within your limit. Carry on, and progress when the phase checks are met.' };
}

// ---------------- Conditions ----------------
// Phase exercises: [libraryId, dose]. Criteria: {type, ...} evaluated by evaluatePhase().
// Criterion types:
//   pain      during-exercise pain on the last 3 session days, with the next-morning answer
//   psfs      daily activities rating (PSFS mean)
//   since     months since surgery or injury
//   test      a measured value (camera or phone on limb); sensorOnly = camera readings don't count
//   lsi       measured value, injured side as a % of the other side
//   kneeTest  single-leg squat knee drift from the Tests tab
//   strength  injured side as a % of the other side, from plan.strength (dyn_* = clinician dynamometer only)
//   count     reps, seconds, distance or a 0–100 rating from plan.strength, against a minimum
//   trend     change from the first reading to the latest one in plan.strength
//   selfCheck a yes/no the person answers (plan.selfChecks)
//   clinician met only when a clinician signs it off in clinician mode (plan.signOffs)
// advisory: true = shown and measured, but it never holds the person back (used where the pass mark sits inside
// the app's measuring error).
const P = (name, minWeeks, goal, exercises, criteria) => ({ name, minWeeks, goal, exercises, criteria });
const pain = (max = 3) => ({ type: 'pain', max });
const test = (id, op, v, label, extra) => ({ type: 'test', test: id, op, v, label, ...extra });
const sym = (id, min, label, extra) => ({ type: 'lsi', test: id, min, label, ...extra });
const psfs = min => ({ type: 'psfs', min });
const str = (ids, min, label, extra) => ({ type: 'strength', test: ids, min, label, ...extra });
const count = (id, min, label, extra) => ({ type: 'count', test: id, min, label, ...extra });
const trend = (id, label, extra) => ({ type: 'trend', test: id, label, ...extra });
const ask = (id, label, extra) => ({ type: 'selfCheck', id, label, ...extra });
const clin = (id, label) => ({ type: 'clinician', id, label });
const advisory = c => ({ ...c, advisory: true, label: `${c.label} (for information: it doesn't hold you back)` });
const SENSOR = { sensorOnly: true };

// Checks reused by several programmes.
const quad = min => str('dyn_kneeExt', min, `Thigh strength (quadriceps) ${min}%+ of your other leg, measured by a clinician with a dynamometer`);
const grip = min => str(['dyn_grip', 'gripScale'], min, `Pain-free grip ${min}%+ of your other hand`);
const hops = min => [
  str('hopSingle', min, `Single hop ${min}%+ of your other leg (tape-measured)`),
  str('hopTriple', min, `Triple hop ${min}%+ of your other leg (tape-measured)`),
  str('hopCrossover', min, `Crossover hop ${min}%+ of your other leg (tape-measured)`),
  str('hopTimed6m', min, `6-metre timed hop ${min}%+ of your other leg`),
];
const READY = count('sportReadiness', 60, 'You rate your readiness for sport at 60 out of 100 or more');
const KNEE_DRIFT = advisory({ type: 'kneeTest', max: 10, label: 'Single-leg squat knee drift under 10° (Tests tab)' });

// Short cards shown with a programme. Plain information, never a promise of a result.
const SAFETY_NET_BACK = 'Get emergency help if you notice new trouble passing urine, numbness around your bottom or genitals, loss of bowel control, or fast-growing leg weakness.';
export const PERSISTENT_PAIN_CARDS = [
  { id: 'hurtHarm', title: 'Hurt does not always mean harm', text: 'With pain that has lasted over 3 months, how much it hurts is a poor guide to what is happening in the body. Moving within your plan is safe for most people.' },
  { id: 'flare', title: 'Flare-ups are normal and pass', text: 'A flare-up is common and usually settles in a few days. Drop back to an amount you can manage, keep moving gently, then build up again.' },
  { id: 'pacing', title: 'Pace by plan, not by pain', text: 'Do your planned amount on good days and bad days. Add about 10% every 1 to 2 weeks if there has been no flare-up that lasted into the next day.' },
  { id: 'sleepStress', title: 'Sleep, stress and pain', text: 'Poor sleep and stress can turn pain up. A regular bedtime and a few minutes of slow breathing (Sukoon) are worth trying.' },
  { id: 'help', title: 'When to get help', text: 'See a doctor or physiotherapist if pain keeps getting worse, if new symptoms appear, or if it is getting you down. Repeat the safety check if anything worrying starts.' },
];

// Rehab shoulder raises (js/exercises.js rehabRaise; library shoulderFlexRaise / shoulderAbdRaise). [J] every rule
// and placement here, pending physio sign-off: docs/rehab-shoulder-programmes-for-physio.md.
// Pain monitoring adapted from the pain-monitoring model (Silbernagel et al., Am J Sports Med 2007).
const SHOULDER_RAISE_PAIN = 'Pain during the arm raises is acceptable up to your pain limit if it has settled by the next morning and is no worse than before. If it goes over your limit, or lasts into the next day, drop back: fewer repetitions, a lower height, or the easier version the plan offers.';
// Urgent signs from the NHS shoulder pain page (reviewed 22 May 2023): stop and get the shoulder checked.
const SHOULDER_RAISE_STOP = ['The arm suddenly becomes weak, or you can no longer lift it.', 'Pins and needles or numbness in the arm that does not go away.', 'The shoulder changes shape or becomes badly swollen.'];
const RAISE_FWD = 'shoulderFlexRaise', RAISE_SIDE = 'shoulderAbdRaise';

/**
 * Where the rehab raises sit and why. Each entry names the programme, the phase (0-based), the raise and its dose,
 * and the source. [J] all of it, pending physio sign-off. tests/rehab-shoulder-placement.test.mjs keeps this table and
 * the programmes in step. The easier versions (table slide, side-raise isometric) come in through js/rehab-range.js
 * when the measured range is limited, and are already in each programme's first phase.
 */
export const RAISE_PLACEMENT = [
  { cond: 'frozenShoulder', phase: 1, ex: RAISE_FWD, dose: '2×10, as high as is comfortable', why: 'Stiff stage: active range within tolerance once pain settles.', src: 'BESS/BOA patient care pathway: frozen shoulder (Rangan et al., Shoulder Elbow 2015;7:299–307); NHS frozen shoulder page (reviewed 24 Jun 2024)' },
  { cond: 'frozenShoulder', phase: 2, ex: RAISE_SIDE, dose: '3×10, as high as is comfortable', why: 'Thawing: strength through the range that has returned.', src: 'BESS/BOA frozen shoulder pathway (2015); UK FROST (Rangan et al., Lancet 2020)' },
  { cond: 'cuff', phase: 1, ex: RAISE_FWD, dose: '3×10 slow, as high as is comfortable', why: 'Progressive loading dosed to pain; the forward raise usually avoids the painful arc of the side raise.', src: 'BESS/BOA patient care pathway: subacromial shoulder pain (Kulkarni et al., Shoulder Elbow 2015;7:135–143); JOSPT rotator cuff guideline 2025 (from summaries); GRASP (Hopewell et al., Lancet 2021)' },
  { cond: 'cuff', phase: 2, ex: RAISE_SIDE, dose: '3×10 slow, full range', why: 'Side raise through the full range last, once the forward raise and strength checks are passed.', src: 'BESS/BOA subacromial pathway (2015); JOSPT 2025 (from summaries)' },
  { cond: 'acJoint', phase: 1, ex: RAISE_FWD, dose: '2×10, stop below the top if the top of the shoulder hurts', why: 'Regain forward range; the top of the range loads the AC joint, so it is approached gradually.', src: 'Cote et al., Clin Sports Med 2010;29:213–228 (rehabilitation of AC joint separations)' },
  { cond: 'acJoint', phase: 2, ex: RAISE_SIDE, dose: '3×10', why: 'Full side range with pressing, the positions that load the joint most.', src: 'Cote et al. 2010' },
  { cond: 'shoulderInstability', phase: 1, ex: RAISE_FWD, dose: '3×10, arm in front, thumb up', why: 'Strength with the arm in front, a safe position; arm out to the side and turned back is avoided.', src: 'BESS/BOA patient care pathway: traumatic anterior shoulder instability (Brownson et al., Shoulder Elbow 2015;7:214–226); BESS/BOA atraumatic instability (Noorani et al., Shoulder Elbow 2019;11:60–70)' },
  { cond: 'shoulderInstability', phase: 2, ex: RAISE_SIDE, dose: '3×10 slow; stop if the shoulder feels it could slip', why: 'Side raise only in the end-range phase, after strength and apprehension checks.', src: 'Brownson et al. 2015; Noorani et al. 2019' },
  { cond: 'postCuffRepair', phase: 1, ex: RAISE_FWD, dose: '2×10, no weight, only as high as your surgeon allows', why: 'Active movement after the protected phase; the clinician starts this phase.', src: 'ASSET consensus on rehabilitation after rotator cuff repair (Thigpen et al., J Shoulder Elbow Surg 2016;25:521–535): active range after protected passive range, strengthening from about week 12' },
  { cond: 'postCuffRepair', phase: 2, ex: RAISE_SIDE, dose: '2×10, no weight, then light', why: 'Side raise once resistance work has been started by the clinician.', src: 'Thigpen et al. 2016' },
  { cond: 'shoulderCheck', phase: 1, ex: RAISE_FWD, dose: '3×10, as high as is comfortable', why: 'General shoulder pain: active range and strength, dosed to pain.', src: 'BESS/BOA subacromial pathway (2015); NHS shoulder pain page (reviewed 22 May 2023): keep the shoulder moving, exercises for 6 to 8 weeks' },
  { cond: 'shoulderCheck', phase: 2, ex: RAISE_SIDE, dose: '3×10', why: 'Full side range with overhead use.', src: 'BESS/BOA subacromial pathway (2015)' },
  { cond: 'raExercise', phase: 1, ex: RAISE_FWD, dose: '2×10, no weight, as high as is comfortable', why: 'Keeps shoulder range as part of flexibility work; swapped out on a flare day.', src: 'EULAR 2018 recommendations for physical activity in inflammatory arthritis and osteoarthritis (Rausch Osthoff et al., Ann Rheum Dis 2018;77:1251–1260)' },
  { cond: 'raExercise', phase: 2, ex: RAISE_FWD, dose: '2×10, no weight, as high as is comfortable', why: 'Long-term routine keeps the shoulder range.', src: 'EULAR 2018' },
];

export const CONDITIONS = [
  // ---------- Lower back ----------
  { id: 'lbp', name: 'Lower back pain', area: 'Lower back', flags: R.spine, painLimit: 3, tests: ['trunkFlexion', 'trunkExtension'], selfStart: true, quotaOk: true,
    about: 'Most back pain is "non-specific": no single damaged structure, and it usually improves within weeks. Guidelines recommend staying active and graded exercise rather than rest.',
    evidence: 'NICE NG59 (2016, updated 2020): exercise, self-management and staying active first; no routine scans; rest and passive treatment alone not recommended. For pain lasting over 3 months, progress follows planned activity rather than pain on the day (graded activity). How far you can bend is recorded but is not a goal. Exercise choice follows the JOSPT low back pain guideline (George 2021: trunk strength and endurance, motor control and general exercise), the Cochrane review of exercise for chronic back pain (Hayden 2021) and an NHS Level 2 back leaflet (WWL, 10 exercises, 3×10, 3 to 4 times a week). No one type of exercise is clearly best, so the sessions mix them.',
    safetyNet: SAFETY_NET_BACK,
    phases: [
      P('Calm it down and keep moving', 1, 'Ease back into moving; daily walking.', [['walk', '10–30 min daily'], ['catCamel', '2×10'], ['kneeRolls', '2×5 each side, slow'], ['gluteBridge', '2×10'], ['birdDog', '2×6 each side, 5 s hold'], ['mcgillCurlUp', '3×5 holds of 8–10 s'], ['sidePlankKnee', '3×10 s each side'], ['sitToStand', '2×10']], [pain(3), psfs(4)]),
      P('Build strength and control', 2, 'Strengthen the hips and trunk; get used to bending and lifting again.', [['walk', '20–30 min, at least 5 days a week'], ['gluteBridge', '3×12'], ['birdDog', '3×8 each side, 5 s hold'], ['deadBug', '3×8 each side'], ['sidePlank', '3×20 s each side'], ['pallofBand', '3×10 each side, 2 s hold'], ['hipHingeDowel', '3×10'], ['gobletSquat', '3×10'], ['dbRow', '3×10 each arm']], [pain(3), psfs(7)]),
      P('Return to full load', 3, 'Lift, carry and train normally.', [['rdl', '3×8'], ['squat', '3×8'], ['reverseLunge', '3×8 each side'], ['backExt', '3×12'], ['singleLegBridge', '3×10 each side'], ['sidePlank', '3×30 s each side'], ['woodChop', '3×10 each side'], ['farmerCarry', '3×40 s'], ['suitcaseCarry', '3×30 s each side'], ['walk', '30 min, at least 5 days a week']], [pain(2), psfs(9)]),
    ] },
  { id: 'sciatica', name: 'Back pain with leg pain (sciatica)', area: 'Lower back', flags: R.spine, painLimit: 4, tests: ['trunkFlexion'],
    about: 'Pain travelling down the leg below the knee, sometimes with pins and needles, from an irritated nerve in the lower back. Most cases settle over weeks to a few months; staying active is recommended.',
    evidence: 'NICE NG59 covers sciatica: staying active and exercise first. Emergency signs follow the GIRFT cauda equina pathway (2023). Nerve sliders and press-ups are used only while they ease the leg pain. The rest follows the JOSPT low back pain guideline (George 2021): trunk and hip strength, general exercise and nerve mobility for back pain with leg pain.',
    safetyNet: SAFETY_NET_BACK,
    stopIf: ['New numbness or weakness in a leg or foot.', 'Leg pain spreading further down the leg for 3 days in a row.', 'Any bladder, bowel or saddle-area change.'],
    referral: 'No clear improvement after 6 weeks, or a new or worsening weak foot or leg: see a doctor or physio for assessment.',
    phases: [
      P('Calm and keep moving', 2, 'Short, frequent walks; positions that ease the leg pain.', [['walk', '5–10 min, several times daily'], ['sciaticSlider', '2×10 seated, gentle, no tingling'], ['pronePressUp', '3×10 only if it eases leg pain'], ['catCamel', '2×10'], ['gluteBridge', '2×10'], ['birdDog', '2×6 each side'], ['sidePlankKnee', '2×10 s each side']],
        [pain(4), ask('legStable', 'Leg pain staying the same or moving up towards the back for 1 week')]),
      P('Strength', 4, 'Hip and trunk strength.', [['walk', '20–30 min, at least 5 days a week'], ['sciaticSlider', '2×10, only while it still eases the leg'], ['gluteBridge', '3×12'], ['birdDog', '3×8 each side'], ['deadBug', '3×8 each side'], ['sidePlank', '3×20 s each side'], ['pallofBand', '3×10 each side'], ['hipHingeDowel', '3×10'], ['sitToStand', '3×10']],
        [pain(3), ask('legPain2', 'Leg pain 2/10 or less on most days'), psfs(6)]),
      P('Full load', 4, 'Lift, carry and train normally.', [['rdl', '3×8 light'], ['gobletSquat', '3×10'], ['reverseLunge', '3×8 each side'], ['backExt', '3×12'], ['sidePlank', '3×30 s each side'], ['farmerCarry', '3×40 s'], ['suitcaseCarry', '3×30 s each side'], ['standingKneeRaise', '3×10 each side'], ['walk', '30 min, at least 5 days a week']], [pain(2), psfs(8)]),
    ] },
  { id: 'stenosis', name: 'Leg pain or heaviness when walking that eases when you sit or bend forward (spinal stenosis)', area: 'Lower back', needsDiagnosis: true, painLimit: 4, tests: ['chairStand30'],
    flags: [...R.spine, { q: 'Calf pain on walking that eases when you stand still (without sitting or bending), or cold, pale feet?', level: 'assess', why: 'This can be a circulation problem rather than the back.' }],
    about: 'Narrowing around the nerves in the lower back, most often after 50. Legs ache or feel heavy with walking and ease with sitting or bending forward. Exercise and paced walking are the usual first steps.',
    evidence: 'Delitto 2015 (169 adults aged 50+ who were candidates for surgery): physiotherapy with bending-forward exercise and conditioning gave similar results to surgery at 2 years, though 57% later chose surgery. Sessions follow that trial and Minetama 2019: forward-bending exercise, hip and leg strength and cycling, kept light.',
    safetyNet: SAFETY_NET_BACK,
    phases: [
      P('Flexion and walking', 2, 'Forward-leaning positions ease symptoms; walk in short bouts and sit to recover.', [['kneeToChest', '3×30 s'], ['seatedFlexion', '2×10'], ['posteriorPelvicTilt', '2×10'], ['gluteBridge', '2×10, small range'], ['sitToStand', '2×8 from a high, firm chair'], ['bikeEasy', '10–20 min, leaning slightly forward'], ['walk', 'in bouts: walk to the first symptoms, sit, repeat']], [pain(4)]),
      P('Strength and conditioning', 4, 'Hip and leg strength; build walking time.', [['sitToStand', '3×10'], ['gluteBridge', '3×12'], ['stepUp', '3×10, low step'], ['posteriorPelvicTilt', '3×10'], ['sideLyingAbd', '3×10 each side'], ['deadBug', '2×8 each side'], ['bikeEasy', '20–30 min'], ['walk', 'add 10% time each week']],
        [pain(3), trend('walkTime', 'Walking time before symptoms start up by 20% or more', { pct: 20 })]),
      P('Keep it going', 4, 'Long-term activity habit.', [['legPress', '3×10'], ['stepUp', '3×12'], ['gluteBridge', '3×15'], ['sidePlankKnee', '3×20 s each side'], ['dbRow', '3×10 each arm'], ['farmerCarry', '3×30 s'], ['bikeEasy', '30 min'], ['walk', 'daily, building total time']], [pain(3), psfs(7)]),
    ] },

  // ---------- Upper back ----------
  { id: 'thoracic', name: 'Upper back stiffness or pain', area: 'Upper back', flags: R.thoracic, painLimit: 3, tests: [], selfStart: true, quotaOk: true,
    about: 'Stiffness or aching between the shoulder blades, often worse after long sitting. Movement variety and strength are reasonable, low-risk first steps. There is no single "correct" posture.',
    evidence: 'Evidence is limited; movement variety and strength are reasonable, low-risk first steps. One small trial (26 office workers) found upper-back mobility exercise improved movement and pain. Strengthening has low-certainty support. Shoulder-blade and upper-back strength follows the JOSPT neck pain guideline (2017) and the Cochrane review of neck exercise (Gross 2015).',
    phases: [
      P('Move it more', 1, 'Movement breaks every 30–45 minutes; gentle rotation and extension.', [['thoracicExt', '2×10 over a chair back or roller'], ['openBook', '2×10 each side'], ['seatedThoracicRot', '2×10 each side'], ['catCamel', '2×10'], ['scapSetting', '2×10, 5 s hold'], ['wallSlide', '2×10'], ['chinTuck', '2×10'], ['walk', '20 min daily']], [pain(3), psfs(5)]),
      P('Strength', 3, 'Upper-back and shoulder-blade strength.', [['openBook', '2×10 each side'], ['proneThoracicExt', '3×10'], ['pronYTW', '3×10'], ['bandPullApart', '3×15'], ['bandRow', '3×12'], ['facePull', '3×15'], ['serratusPunch', '3×12'], ['walk', '20–30 min daily']], [pain(2), psfs(7)]),
      P('Full load', 2, 'Return to all lifting.', [['openBook', '1×10 each side, as a warm-up'], ['dbRow', '3×10'], ['latPulldown', '3×10'], ['pushUp', '3×10'], ['press', '3×8'], ['facePull', '3×15'], ['pallofBand', '3×10 each side'], ['farmerCarry', '3×40 s']], [pain(1), psfs(9)]),
    ] },

  // ---------- Neck ----------
  { id: 'neck', name: 'Neck pain', area: 'Neck', flags: [...R.neck, ...R.cord], painLimit: 3, tests: [], selfStart: true, quotaOk: true,
    about: 'Usually mechanical. Guidelines recommend movement, strength for the neck and upper back, and posture variety (not one "perfect" posture). Break up sitting every 30–45 minutes.',
    evidence: 'JOSPT neck pain clinical practice guideline (2017): exercise (deep neck flexor, scapular and upper-back strength) plus manual therapy for most groups. In office workers, neck and shoulder strengthening reduced pain (low certainty). The 30-second hold is a working target. Deep neck muscle training follows Jull and colleagues; shoulder and neck strength follows Andersen 2008 and the Cochrane review of neck exercise (Gross 2015).',
    // Questions that point to a closer-fitting programme. The app suggests; it does not decide what the problem is.
    route: [{ q: 'Does the pain travel into your arm, with pins and needles or numbness?', cond: 'cervicalRadic' }, { q: 'Did it start after a car accident?', cond: 'whiplash' }, { q: 'Do you get headaches that start in the neck?', cond: 'neckHeadache' }],
    phases: [
      P('Ease and move', 1, 'Gentle movement and deep neck muscle activation.', [['chinTuck', '3×10, 5 s hold'], ['craniocervicalFlexion', '10×10 s, gentle nod'], ['neckIso', '5×10 s each direction'], ['neckRotAROM', '2×10 each way, comfortable range'], ['scapSetting', '3×10, 5 s hold'], ['thoracicExt', '2×10'], ['openBook', '2×10 each side'], ['walk', '20 min daily']], [pain(3), psfs(5)]),
      P('Endurance and upper-back strength', 3, 'Build endurance of the neck and shoulder-blade muscles.', [['deepNeckFlexHold', '5×10 s, build to 10×10 s'], ['quadNeckExt', '3×10'], ['bandPullApart', '3×15'], ['facePull', '3×15'], ['cableRow', '3×12'], ['pronYTW', '3×10'], ['wallSlide', '3×10'], ['shrug', '3×12'], ['walk', '20–30 min daily']],
        [pain(2), count('deepNeckFlexHold', 30, 'Chin-tuck head-lift hold for 30 seconds'), psfs(7)]),
      P('Full strength', 3, 'Strength for lifting, sport and long desk days.', [['dbRow', '3×10'], ['press', '3×8'], ['shrug', '3×12'], ['lateralRaise', '3×10'], ['pronYTW', '3×10'], ['neckIsoBand', '3×12 each direction'], ['deepNeckFlexHold', '3×30 s'], ['farmerCarry', '3×40 s']], [pain(1), psfs(9)]),
    ] },
  { id: 'neckHeadache', name: 'Headaches linked to the neck', area: 'Neck', flags: [...R.headache, ...R.neck, ...R.cord], painLimit: 3, tests: [],
    about: 'Some headaches start in the neck or come with tight neck and shoulder muscles. Some studies found fewer headache days with neck and shoulder exercise; the evidence is low certainty. Keep a headache diary. If you get an aura, vomiting or strong light sensitivity, see a doctor: once a doctor has checked you, you can still use these neck exercises.',
    evidence: 'Neck exercise may help neck-related headache in the long term and manual therapy in the short term (meta-analysis). Neck and shoulder strength exercise reduced how often long-lasting tension-type headaches happened. Overall certainty is low. The 30% target is a working figure. The exercises follow the Jull 2002 trial: low-load deep neck flexor and extensor training, then neck and shoulder-blade strength (JOSPT neck pain guideline, 2017).',
    track: 'headacheDays',
    referral: 'Headaches on 15 or more days a month, or painkillers on 10 or more days a month: see a doctor.',
    phases: [
      P('Deep neck control', 2, 'Low-load control of the deep neck muscles.', [['craniocervicalFlexion', '10×10 s, gentle nod'], ['chinTuck', '3×10'], ['scapSetting', '3×10'], ['neckRotAROM', '2×10 each way, comfortable range'], ['quadNeckExt', '2×10'], ['wallSlide', '2×10'], ['walk', 'daily']], [pain(3), psfs(5)]),
      P('Neck and shoulder strength', 4, 'Progressive strength.', [['deepNeckFlexHold', '5×10 s, build to 10×10 s'], ['quadNeckExt', '3×10'], ['neckIsoBand', '3×12'], ['shrug', '3×12'], ['pronYTW', '3×10'], ['cableRow', '3×12'], ['bandPullApart', '3×15'], ['walk', 'daily']],
        [pain(2), trend('headacheDays', 'Headache days per week down by 30% or more from your first count', { pct: -30 })]),
      P('Keep it going', 4, 'Maintenance 2–3 times a week.', [['dbRow', '3×10'], ['facePull', '3×15'], ['press', '3×8'], ['shrug', '3×12'], ['lateralRaise', '3×10'], ['neckIsoBand', '3×12 each direction'], ['walk', 'daily']], [pain(2), psfs(8)]),
    ] },
  { id: 'cervicalRadic', name: 'Arm pain from the neck (nerve root)', area: 'Neck', flags: [...R.neck, ...R.cord], painLimit: 3, tests: [], referralFirst: true,
    about: 'Pain, pins and needles or numbness travelling into the arm from an irritated nerve in the neck. Most cases settle over time; gentle movement is recommended. See a doctor or physiotherapist first to confirm it.',
    evidence: 'Conservative care first; time is the main factor. Referral lines follow UK primary-care guidance (weakness or severe pain beyond 6 weeks, or any sign of pressure on the spinal cord). The JOSPT 2017 guideline recommends exercise for neck pain with radiating pain. Early sessions stay gentle and low-load; heavier strength work waits for the later phases.',
    stopIf: ['New or worsening arm weakness.', 'Clumsy hands or unsteady walking.', 'Pain spreading further down the arm for 3 days in a row.'],
    referral: 'Weakness that is not better by 6 weeks, or arm pain still severe after 6 weeks: see a spinal specialist.',
    phases: [
      P('Calm the nerve', 2, 'Positions that ease the arm pain; gentle movement.', [['chinTuck', '3×10, gentle'], ['craniocervicalFlexion', '10×10 s, gentle nod'], ['scapSetting', '3×10'], ['neckRotAROM', '2×10 each way, only in the range that does not increase arm symptoms'], ['thoracicExt', '2×10 over a chair back'], ['medianNerveGlide', '5 gentle reps, 2× daily, no tingling'], ['walk', 'daily']],
        [pain(3), ask('armStable', 'Arm pain staying the same or moving back towards the neck for 1 week')]),
      P('Neck and shoulder strength', 4, 'Endurance of the neck and shoulder-blade muscles.', [['deepNeckFlexHold', '5×10 s'], ['quadNeckExt', '2×10'], ['bandPullApart', '3×15'], ['cableRow', '3×12'], ['pronYTW', '3×10'], ['serratusPunch', '3×12'], ['walk', 'daily']], [pain(2), grip(90), psfs(7)]),
      P('Full strength', 3, 'Strength for lifting and long desk days.', [['dbRow', '3×10'], ['press', '3×8 light'], ['facePull', '3×15'], ['shrug', '3×12'], ['neckIsoBand', '3×10 each direction, light band'], ['farmerCarry', '3×40 s']], [pain(1), psfs(9)]),
    ] },
  { id: 'whiplash', name: 'Neck pain after a car accident (whiplash)', area: 'Neck', painLimit: 3, tests: [],
    flags: [...R.neck, ...R.cord, { unchecked: true, q: 'Since the accident: are you 65 or older, do you have numbness or tingling in your arms or legs, or can you not turn your head 45° each way?', level: 'urgent', why: 'Neck imaging may be needed first (Canadian C-spine rule).' }],
    about: 'Most people recover in the first weeks to months. Guidelines recommend staying active and gentle neck exercise rather than a soft collar. Feeling stressed or very sore early on is common and worth telling a clinician.',
    evidence: 'Australian (SIRA) whiplash guidelines: advice, staying active and neck-specific exercise, with a review at about day 7 and extra support for people at higher risk of slow recovery. The day-7 rule here is a simplified version. A larger exercise programme was no better than advice for long-lasting whiplash (PROMISE trial, Michaleff 2014), so the sessions stay short and gentle.',
    riskScreen: 'At day 7, if pain is 6/10 or more, or you feel very distressed: see a physio or doctor. This can mean a slower recovery that goes better with extra support.',
    referral: 'Not clearly improving by 12 weeks: see a clinician.',
    phases: [
      P('Keep moving', 1, 'Normal activity; gentle movement within comfort.', [['neckRotAROM', '2×10 each way'], ['neckSideBendAROM', '2×10 each side, comfortable range'], ['chinTuck', '3×10'], ['scapSetting', '2×10'], ['walk', 'daily']], [pain(4)]),
      P('Neck control and strength', 4, 'Endurance of the neck and shoulder-blade muscles.', [['deepNeckFlexHold', '5×10 s'], ['neckIso', '5×10 s each direction'], ['quadNeckExt', '2×10'], ['thoracicExt', '2×10'], ['bandPullApart', '3×15'], ['cableRow', '3×12'], ['walk', 'daily']], [pain(3), psfs(6)]),
      P('Full activity', 4, 'Strength for lifting, driving and sport.', [['dbRow', '3×10'], ['shrug', '3×12'], ['pronYTW', '3×10'], ['facePull', '3×15'], ['neckIsoBand', '3×10 each direction'], ['farmerCarry', '3×40 s']], [pain(2), psfs(8)]),
    ] },

  // ---------- Shoulder ----------
  { id: 'frozenShoulder', name: 'Frozen shoulder', area: 'Shoulder', flags: R.shoulder, painLimit: 3, tests: ['shoulderFlexion', 'shoulderAbduction', 'shoulderER', 'shoulderIR'],
    about: 'The shoulder capsule becomes inflamed then stiff. It goes through painful, stiff and thawing stages and often improves over 1–3 years, though some people keep some stiffness. More common with diabetes and thyroid problems.',
    evidence: 'Gentle stretching within tolerance in the painful stage, more stretching as it stiffens. Ask your doctor whether an injection suits you; manipulation or surgery is only considered if it isn\'t improving. UK FROST (Lancet 2020): early structured physiotherapy, manipulation under anaesthetic and keyhole release gave similar results at 12 months; release carried more risk and cost.',
    education: [SHOULDER_RAISE_PAIN, 'If you have diabetes or a thyroid problem, tell your doctor about the shoulder. If you have not had your blood sugar checked recently, it is worth asking.'],
    stopIf: SHOULDER_RAISE_STOP,
    phases: [
      P('Painful stage: protect and keep moving', 2, 'Keep the movement you have without flaring it.', [['pendulum', '2 min, 3× daily'], ['tableSlide', '2×10'], ['isoER', '5×20 s'], ['walk', 'daily']], [pain(3), psfs(4)]),
      P('Stiff stage: regain movement', 4, 'Stretch firmly but not into sharp pain.', [['wallSlide', '3×10'], ['crossBody', '3×30 s'], ['towelBehindBack', '3×30 s'], ['bandER', '3×12'], [RAISE_FWD, '2×10, as high as is comfortable']], [pain(3), test('shoulderFlexion', '>=', 140, 'Forward raise 140°+'), psfs(6)]),
      P('Thawing: strength and full use', 4, 'Rebuild strength through the new range.', [['lateralRaise', '3×12 light'], ['dbShoulderPress', '3×10 light'], ['cableRow', '3×12'], ['bandER', '3×15'], [RAISE_SIDE, '3×10, as high as is comfortable']], [pain(2), sym('shoulderAbduction', 90, 'Side raise within 10% of your other arm'), psfs(8)]),
    ] },
  { id: 'cuff', name: 'Shoulder pain lifting the arm (rotator cuff)', area: 'Shoulder', flags: R.shoulder, painLimit: 4, tests: ['shoulderFlexion', 'shoulderAbduction', 'shoulderER', 'shoulderIR'],
    about: 'Pain at the top or side of the shoulder when lifting the arm, often from overload of the rotator cuff tendons. Progressive strengthening is the usual first approach. Most improvement takes about 12 weeks, and surgery is not usually considered before a full exercise trial.',
    evidence: 'Exercise is first-line (JOSPT 2025 rotator cuff guideline, PMID 40165544, from summaries: progressive resistance dosed to pain tolerance; no routine early scans). In the CSAW trial (Lancet 2018), decompression surgery was no better than placebo surgery for this type of shoulder pain. Progress is judged on strength compared with the other arm, not on range alone.',
    education: [SHOULDER_RAISE_PAIN], stopIf: SHOULDER_RAISE_STOP,
    phases: [
      P('Settle and activate', 2, 'Load the tendons gently with holds.', [['isoER', '5×30 s'], ['isoAbd', '5×30 s'], ['pendulum', '1–2 min'], ['walk', 'daily']], [pain(4), psfs(5)]),
      P('Strengthen', 5, 'Progressive rotator cuff and shoulder blade strength.', [['bandER', '3×15'], ['lateralRaise', '3×12 light'], ['cableRow', '3×12'], ['wallSlide', '3×10'], ['inclinePushUp', '3×10'], [RAISE_FWD, '3×10 slow, as high as is comfortable']],
        [pain(3), str(['dyn_shoulderER', 'armHold'], 80, 'Shoulder strength 80%+ of your other arm (straight-arm hold, or a clinician\'s dynamometer)'), test('shoulderFlexion', '>=', 160, 'Forward raise 160°+ (phone on arm)', SENSOR), psfs(7)]),
      P('Overhead and full load', 5, 'Return to pressing, throwing and sport.', [['dbShoulderPress', '3×10'], ['facePull', '3×15'], ['pushUp', '3×12'], ['latPulldown', '3×10'], [RAISE_SIDE, '3×10 slow, full range']],
        [pain(2), str(['dyn_shoulderER', 'armHold'], 90, 'Shoulder strength 90%+ of your other arm (straight-arm hold, or a clinician\'s dynamometer)'), sym('shoulderAbduction', 90, 'Side raise within 10% of your other arm (phone on arm)', SENSOR), psfs(9)]),
    ] },
  { id: 'acJoint', name: 'AC joint sprain (top of the shoulder)', area: 'Shoulder', flags: R.shoulder, painLimit: 3, needsDiagnosis: true, tests: ['shoulderFlexion', 'shoulderAbduction'],
    about: 'A sprain of the small joint where the collarbone meets the shoulder, usually from a fall onto the shoulder. Start only after an X-ray or a clinician has graded it. A visible step on top of the shoulder needs assessing first.',
    evidence: 'Lower-grade sprains (Rockwood I–II) are managed without surgery, with a short spell in a sling; grade III is debated and usually starts without surgery (ISAKOS). Return to contact sport or heavy lifting is commonly at about 8–12 weeks (narrative review).',
    education: [SHOULDER_RAISE_PAIN], stopIf: SHOULDER_RAISE_STOP,
    phases: [
      P('Protect', 1, 'Sling for comfort only; keep the elbow, wrist and hand moving.', [['pendulum', '1–2 min, 3× daily'], ['tableSlide', '2×10'], ['isoER', '5×20 s'], ['scapSetting', '3×10']], [pain(3)]),
      P('Range and strength', 3, 'Full range, then cuff and shoulder-blade strength.', [['wallSlide', '3×10'], ['bandER', '3×15'], ['serratusPunch', '3×12'], ['cableRow', '3×12'], ['lateralRaise', '3×12 light'], [RAISE_FWD, '2×10, stop below the top if the top of the shoulder hurts']],
        [pain(2), sym('shoulderFlexion', 90, 'Forward raise within 10% of your other arm (phone on arm)', SENSOR)]),
      P('Pressing and contact', 4, 'Horizontal and overhead pressing last: they load this joint most.', [['inclinePushUp', '3×10'], ['dbShoulderPress', '3×10'], ['pushUp', '3×12'], ['benchPress', '3×8, build up'], ['crossBody', '3×20 s as a check: it should be pain-free'], [RAISE_SIDE, '3×10']],
        [pain(1), str('dyn_shoulderAbd', 90, 'Side-lift strength 90%+ of your other arm, measured by a clinician with a dynamometer'), psfs(9)]),
    ] },
  { id: 'shoulderInstability', name: 'Shoulder instability or after a dislocation', area: 'Shoulder', painLimit: 3, needsDiagnosis: true, tests: ['shoulderFlexion', 'shoulderAbduction'],
    flags: [...R.shoulder, { q: 'Has the shoulder slipped out or dislocated again since your last check?', level: 'assess', why: 'A repeat dislocation should be reviewed before more loading.' }],
    about: 'A shoulder that has dislocated, or that feels as if it could slip. Rehab builds control and strength in safe positions first, and end-range positions last.',
    evidence: 'After a first traumatic dislocation in under-25s, pooled studies report re-dislocation in about 25% without surgery and 16% with surgery, so a surgical opinion is worth having early. Looseness without an injury is usually managed with rehab first.',
    preStart: 'If you are under 25, or play contact or overhead sport, and this was your first dislocation, ask a shoulder surgeon whether stabilisation surgery suits you before starting.',
    education: [SHOULDER_RAISE_PAIN], stopIf: SHOULDER_RAISE_STOP,
    phases: [
      P('Protect and control', 2, 'Avoid the arm out to the side and turned back (the "throwing" position).', [['isoER', '5×20 s'], ['isoAbd', '5×20 s'], ['isoIR', '5×20 s'], ['scapSetting', '3×10'], ['pendulum', '1–2 min']], [pain(3)]),
      P('Strength in safe positions', 4, 'Cuff and shoulder-blade strength with the arm by your side, then in front.', [['bandER', '3×15'], ['bandIR', '3×15'], ['serratusPunch', '3×12'], ['cableRow', '3×12'], ['pronYTW', '3×10'], [RAISE_FWD, '3×10, arm in front, thumb up']],
        [pain(2), str('dyn_shoulderER', 80, 'Outward-rotation strength 80%+ of your other arm, measured by a clinician with a dynamometer'), ask('noApprehension', 'No feeling of the shoulder slipping in daily life for 2 weeks')]),
      P('End-range and sport', 6, 'Strength in overhead and throwing positions; fast catching and throwing last.', [['bandER90', '3×12 at 90° out to the side'], ['dbShoulderPress', '3×10'], ['pushUp', '3×12'], ['plyoBallWall', '3×20 s'], [RAISE_SIDE, '3×10 slow; stop if the shoulder feels it could slip']],
        [pain(1), str('dyn_shoulderER', 90, 'Outward-rotation strength 90%+ of your other arm, measured by a clinician with a dynamometer'), clin('endRange', 'Clinician cleared end-range positions and contact')]),
    ] },
  { id: 'bicepsTendon', name: 'Front-of-shoulder pain (biceps tendon)', area: 'Shoulder', flags: R.shoulder, painLimit: 4, needsDiagnosis: true, tests: ['shoulderFlexion'],
    about: 'Pain at the front of the shoulder with lifting, curls or reaching, from an overloaded biceps tendon. Easing the heaviest loads for a while and building strength gradually is the usual approach.',
    evidence: 'The evidence is thin. A panel of 29 experts agreed on combined care (exercise, hands-on therapy, education). Doses are rarely reported, so those here are expert-derived.',
    phases: [
      P('Isometric', 2, 'Ease off heavy curls, dips and wide-grip bench for now.', [['isoElbowFlex', '5×45 s at 90°'], ['isoER', '5×30 s'], ['scapSetting', '3×10']], [pain(4), psfs(5)]),
      P('Strength', 4, 'Slow elbow-bending and shoulder strength.', [['hammerCurl', '3×12 slow'], ['curl', '3×12 slow, light'], ['bandER', '3×15'], ['cableRow', '3×12'], ['serratusPunch', '3×12']], [pain(3), psfs(7)]),
      P('Full load', 4, 'Pressing and pulling; dips last.', [['chinUp', 'as able'], ['benchPress', '3×8, build up'], ['dbShoulderPress', '3×10']], [pain(2), psfs(9)]),
    ] },

  // ---------- Elbow ----------
  { id: 'tennisElbow', name: 'Tennis elbow', area: 'Elbow', flags: R.elbow, painLimit: 5, tests: [],
    about: 'Overload of the tendon on the outside of the elbow from gripping and lifting with the wrist. It usually settles over months; gradual loading is the usual approach.',
    evidence: 'Education and progressive loading (JOSPT 2022 lateral elbow guideline: resisted wrist-extensor exercise, plus shoulder-blade work when needed). Steroid injections helped short-term but did worse at 1 year than wait-and-see or physio (Bisset, BMJ 2006; review by Coombes, Lancet 2010). The grip targets are working figures.',
    phases: [
      P('Calm the tendon', 2, 'Isometric holds; reduce aggravating gripping.', [['isoWristExt', '5×45 s'], ['gripSqueeze', '3×10'], ['walk', 'daily']], [pain(5), psfs(5)]),
      P('Load the tendon', 4, 'Slow lowering strength for the wrist extensors, plus shoulder-blade strength.', [['eccWristExt', '3×15'], ['wristCurl', '3×15'], ['hammerCurl', '3×12 light'], ['facePull', '3×15'], ['bandPullApart', '3×15'], ['gripSqueeze', '3×10']], [pain(4), grip(70), psfs(7)]),
      P('Full grip strength', 3, 'Return to lifting and racket sport.', [['farmerCarry', '3×40 s'], ['dbRow', '3×10'], ['eccWristExt', '3×15 heavier'], ['pullUp', 'as able']], [pain(2), grip(90), psfs(9)]),
    ] },
  { id: 'golfersElbow', name: 'Golfer\'s elbow', area: 'Elbow', flags: R.elbow, painLimit: 5, tests: [],
    about: 'Overload of the tendon on the inside of the elbow from gripping and wrist bending. Managed like tennis elbow, loading the wrist flexors and the forearm-turning muscles instead.',
    evidence: 'Progressive tendon loading and education, borrowed from the tennis elbow guideline (JOSPT 2022): no guideline specific to the inner elbow was found. The grip targets are working figures.',
    phases: [
      P('Calm the tendon', 2, 'Isometric holds.', [['isoWristFlex', '5×45 s'], ['gripSqueeze', '3×10']], [pain(5), psfs(5)]),
      P('Load the tendon', 6, 'Slow lowering strength.', [['eccWristFlex', '3×15'], ['wristCurl', '3×15'], ['pronationBand', '3×15'], ['curl', '3×12 light']], [pain(4), grip(70), psfs(7)]),
      P('Full strength', 3, 'Return to sport and lifting.', [['farmerCarry', '3×40 s'], ['chinUp', 'as able'], ['eccWristFlex', '3×15 heavier']], [pain(2), grip(90), psfs(9)]),
    ] },

  // ---------- Wrist & hand ----------
  { id: 'wristSprain', name: 'Wrist sprain or wrist pain with pressing', area: 'Wrist & hand', flags: R.wrist, painLimit: 3, tests: ['wristFlexion', 'wristExtension'],
    about: 'A stretched ligament or overloaded wrist, often from push-ups, pressing or a fall. Gradually reloading the wrist works better than resting it completely.',
    evidence: 'Wrist and hand injuries are among the most common in resistance training. No rehab trials specific to wrist sprain were found, so the doses and targets here are expert-derived. Tenderness at the base of the thumb after a fall needs an X-ray first.',
    phases: [
      P('Protect and move', 1, 'Move within comfort; avoid full weight on the hand.', [['wristAROM', '3×10 each direction'], ['gripSqueeze', '3×10 light'], ['tendonGlides', '2×5']], [pain(3)]),
      P('Strength', 3, 'Wrist and forearm strength.', [['wristCurl', '3×15'], ['reverseWristCurl', '3×15'], ['wristRadialDev', '3×15 with a hammer'], ['wallPushWristExt', '3×10, build the lean'], ['gripSqueeze', '3×10']], [pain(2), grip(80)]),
      P('Weight-bearing and pressing', 3, 'Build back to push-ups and pressing.', [['inclinePushUp', '3×10'], ['pushUp', '3×10, on fists or push-up bars first'], ['quadrupedRock', '3×10'], ['farmerCarry', '3×30 s']],
        [pain(1), ask('pressUpOk', 'Press-up position on flat hands with no wrist pain'), grip(90)]),
    ] },
  { id: 'carpalTunnel', name: 'Tingling in the thumb and fingers (carpal tunnel symptoms)', area: 'Wrist & hand', flags: R.wrist, painLimit: 2, tests: [], referralFirst: true,
    about: 'Pins and needles in the thumb, index and middle fingers, often at night, from pressure on a nerve at the wrist. A night splint and changing how you use the hand are the usual first steps. See a doctor or hand therapist first to confirm it.',
    evidence: 'UK guidance: about 6 weeks of conservative care for mild or moderate symptoms, with a wrist splint in a neutral position at night first; refer earlier for constant numbness or muscle wasting. Evidence for nerve and tendon glides was not confirmed, so they are optional and for comfort.',
    stopIf: ['Constant numbness.', 'Wasting of the muscle at the base of the thumb.', 'Dropping things.'],
    referral: 'Constant numbness, thumb-base muscle wasting, dropping things, or no improvement after 6 weeks: see a doctor (nerve tests or surgery may be needed).',
    phases: [
      P('Night splint and load changes', 6, 'Neutral wrist splint at night; breaks from gripping and bent-wrist positions.', [['tendonGlides', '5 positions × 5, 3× daily'], ['medianNerveGlide', '5 gentle reps, 2× daily, stop if tingling increases'], ['gripSqueeze', '2×10 light']],
        [pain(2), ask('nightWaking', 'Woken by tingling on 2 nights a week or fewer')]),
      P('Strength', 4, 'Hand and forearm strength.', [['wristCurl', '3×15 light'], ['reverseWristCurl', '3×15 light'], ['gripSqueeze', '3×10']], [pain(2), grip(90), psfs(8)]),
      P('Keep it going', 4, 'Keep the hand strong and keep the load changes that helped.', [['wristCurl', '3×15'], ['reverseWristCurl', '3×15'], ['farmerCarry', '3×30 s light']], [pain(2), psfs(8)]),
    ] },
  { id: 'deQuervain', name: 'Thumb-side wrist pain (De Quervain\'s)', area: 'Wrist & hand', flags: R.wrist, painLimit: 2, tests: ['wristFlexion', 'wristExtension'], referralFirst: true,
    about: 'Pain on the thumb side of the wrist with lifting, gripping or texting. Common in new parents. Resting the tendon in a thumb splint and changing how you lift come first; strength work starts only once it has settled. See a doctor or hand therapist first to confirm it.',
    evidence: 'A pooled analysis of 30 studies found a steroid injection with a thumb splint for 3–4 weeks to be the best-supported first step. Exercise is not established as a first step, so this programme is load advice first and gentle reloading later.',
    referral: 'Not settling within 3–4 weeks of splinting and load changes: see a doctor. An injection with a splint is the usual next step.',
    phases: [
      P('Rest the tendon', 3, 'Thumb splint; lift with palms up and thumbs relaxed; less thumb texting.', [['wristAROM', '2×10 comfortable range'], ['tendonGlides', '2×5']],
        [pain(2), ask('dailyOk', 'Daily tasks with no more than mild pain for 1 week')]),
      P('Gradual reload', 4, 'Light thumb and wrist strength.', [['thumbExtBand', '3×15 light'], ['wristRadialDev', '3×15 light'], ['gripSqueeze', '3×10']], [pain(2), grip(90), psfs(8)]),
      P('Keep it going', 4, 'Back to lifting and carrying, with the thumb relaxed.', [['wristCurl', '3×15 light'], ['reverseWristCurl', '3×15 light'], ['farmerCarry', '3×30 s light']], [pain(2), psfs(8)]),
    ] },
  { id: 'thumbOA', name: 'Thumb base arthritis', area: 'Wrist & hand', flags: R.wrist, painLimit: 4, needsDiagnosis: true, tests: [],
    about: 'Wear-related changes at the base of the thumb, with pain on pinching, gripping and opening jars. A thumb splint for painful tasks, joint-friendly gripping and hand exercise are the usual first steps.',
    evidence: 'EULAR 2018 hand osteoarthritis recommendations: education and exercise, and a thumb-base splint for symptom relief. ACR 2019 strongly recommends a hand splint for thumb-base osteoarthritis. The benefit of exercise fades when it stops.',
    maintenance: 'Keep exercising 2–3 times a week: the benefit fades when exercise stops.',
    phases: [
      P('Protect and learn', 2, 'Thumb splint for painful tasks; joint-friendly gripping (larger handles, jar openers).', [['thumbCircles', '2×10'], ['thumbOpposition', '2×10']], [pain(4)]),
      P('Strength', 6, 'Thumb and hand strength.', [['thumbAbductionBand', '3×12'], ['firstDorsalInterosseousIso', '5×10 s'], ['gripSqueeze', '3×10']], [pain(3), psfs(7)]),
      P('Keep it strong', 4, 'A long-term habit, 2–3 times a week.', [['thumbAbductionBand', '3×12'], ['thumbOpposition', '2×10'], ['gripSqueeze', '3×10']], [pain(3), psfs(7)]),
    ] },
  // ---------- Hip ----------
  { id: 'glutealTendon', name: 'Pain on the side of the hip (gluteal tendinopathy)', area: 'Hip', flags: R.hip, painLimit: 4, tests: [],
    about: 'Overload of the gluteal tendons on the side of the hip. Pressure positions make it worse: lying on that side, crossing your legs, standing hanging on one hip.',
    evidence: 'LEAP trial (BMJ 2018): education plus progressive exercise beat steroid injection and wait-and-see on overall improvement at 8 weeks and 1 year; pain at 1 year was similar to injection.',
    education: ['Avoid lying on the sore side: lie on the other side with a pillow between your knees.', 'Avoid crossing your legs and standing with your weight hanging on one hip.', 'Avoid stretching the outside of the hip. It presses on the tendon.'],
    phases: [
      P('Offload and hold', 2, 'Avoid compression positions; isometric loading.', [['isoHipAbd', '5×45 s'], ['gluteBridge', '3×12'], ['walk', 'daily, flat']], [pain(4), psfs(5)]),
      P('Strengthen', 4, 'Progressive hip strength in standing.', [['sitToStand', '3×10'], ['stepUp', '3×10 each'], ['singleLegBridge', '3×10 each'], ['bandedWalk', '3×10 steps each way']],
        [pain(3), count('slBalance', 30, 'Stand on the sore leg for 30 seconds'), ask('stanceOk', 'Standing on the sore leg for 30 seconds brings on pain of 2/10 or less'), psfs(7)]),
      P('Full function', 4, 'Single-leg strength and return to running.', [['bulgarian', '3×8'], ['singleLegRdl', '3×8'], ['hipThrust', '3×10']], [pain(2), psfs(9)]),
    ] },
  { id: 'hipOA', name: 'Hip osteoarthritis', area: 'Hip', flags: [...R.hip, OA_AGE], painLimit: 4, tests: ['chairStand30'],
    about: 'Joint changes that are very common with age. Pain doesn\'t always mean more damage. Guidelines recommend strengthening and staying active first. Tai chi is one option that guidelines support.',
    evidence: 'NICE NG226 (2022): therapeutic exercise for everyone with osteoarthritis (local strengthening plus general aerobic activity) and weight management where relevant; any weight loss helps and more is likely to help more. The 2019 American College of Rheumatology/Arthritis Foundation guideline (Kolasinski et al., Arthritis Care Res 2020) strongly recommends exercise, self-management, tai chi and a walking stick where needed for hip and knee osteoarthritis.',
    education: ['Pain during exercise that settles by the next morning is expected and is not a sign of harm.', 'If you carry extra weight, losing some can ease the load on the joint. Any amount helps. Ask your doctor or a dietitian for support.'],
    maintenance: 'Keep strength work going 2–3 times a week for the long term.',
    phases: [
      P('Get moving', 2, 'Build confidence and daily activity.', [['sitToStand', '3×10'], ['gluteBridge', '3×12'], ['isoHipAbd', '5×30 s'], ['walk', '20–30 min daily']], [pain(4), psfs(5)]),
      P('Build strength', 4, 'Progressive hip and leg strength.', [['sitToStand', '3×12 slower'], ['stepUp', '3×10'], ['bandedWalk', '3×10 steps each way'], ['legPress', '3×10'], ['singleLegBalance', '3×30 s']],
        [pain(4), test('chairStand30', '>=', 12, '30-second sit-to-stand: 12+ or better than your baseline'), psfs(7)]),
      P('Keep it strong', 4, 'Long-term strength habit (2–3 times a week, for life).', [['gobletSquat', '3×10 to a comfortable depth'], ['hipThrust', '3×10'], ['rdl', '3×10'], ['calfRaise', '3×15']], [pain(3), psfs(8)]),
    ] },
  { id: 'fai', name: 'Groin or front-of-hip pain in active adults (FAI / hip-related pain)', area: 'Hip', flags: [...R.hip, ...R.stressFracture], painLimit: 3, needsDiagnosis: true, tests: ['hipFlexion'],
    about: 'Groin or front-of-hip pain with deep bending, twisting or long sitting, in younger active adults. Exercise for at least 3 months is a reasonable first option, and a surgical opinion is reasonable if it has not helped.',
    evidence: 'Zurich 2018 consensus (Kemp 2020): exercise-based care for at least 3 months, with education and shared decisions. UK FASHIoN trial: keyhole surgery gave a meaningfully better hip score than personalised hip therapy at 12 months; both groups improved.',
    referral: 'No meaningful improvement after 3 months of consistent exercise: ask a hip specialist about other options.',
    phases: [
      P('Settle and learn', 3, 'Avoid deep hip bending with the knee across the body (deep squats, low car seats) for now.', [['isoHipAbd', '5×30 s'], ['gluteBridge', '3×12'], ['hipFlexorIso', '5×20 s'], ['bikeEasy', '20 min, high seat']], [pain(3), psfs(5)]),
      P('Strength and control', 5, 'Hip and trunk strength; squat only to a pain-free depth.', [['sitToStand', '3×10'], ['stepUp', '3×10'], ['singleLegBridge', '3×10'], ['sidePlankAbd', '3×8 each side'], ['copenhagenShort', '3×6 each side']],
        [pain(3), str('slBridge', 90, 'Single-leg bridge reps 90%+ of your other leg')]),
      P('Function and sport', 5, 'Single-leg strength, change of direction, running.', [['bulgarian', '3×8'], ['singleLegRdl', '3×8'], ['lateralLunge', '3×8'], ['runEasy', 'graded: walk-run first']], [pain(2), psfs(8)]),
    ] },
  { id: 'groin', name: 'Groin pain on the inner thigh (adductor-related)', area: 'Hip', painLimit: 3, tests: [],
    flags: [...R.hip, ...R.stressFracture, { q: 'A lump or bulge in the groin, especially when you cough or strain?', level: 'assess', why: 'This can be a hernia, which a doctor should check.' }],
    about: 'Pain where the inner-thigh muscles join the pelvis, common in kicking and change-of-direction sports. Strength for the inner thigh, built up gradually, is the usual approach.',
    evidence: 'Doha agreement (2015) on groin pain in athletes. The Copenhagen adduction exercise lowered the odds of groin problems by 41% in a football trial (Harøy, BJSM 2019). Hip-related pain consensus: exercise for at least 3 months.',
    maintenance: 'Keep the Copenhagen exercise going once a week in season.',
    phases: [
      P('Isometric', 2, 'Squeeze holds within your pain limit.', [['adductorSqueeze', '5×30 s'], ['gluteBridge', '3×12'], ['walk', 'daily']], [pain(3), ask('squeezeOk', 'Ball squeeze between the knees with pain 2/10 or less')]),
      P('Strength', 4, 'Inner-thigh and hip strength.', [['copenhagenShort', '3×6 each side, then with the ankle on the bench'], ['sideLyingAbd', '3×12'], ['bulgarian', '3×8']],
        [pain(2), ask('squeezeStrong', 'Squeeze feels at least 90% as strong as the other side')]),
      P('Sport', 4, 'Change of direction and kicking, built up gradually.', [['cuttingDrill', '3×6 each way'], ['kickProgression', '30% to 100% effort over 2–3 weeks'], ['copenhagen', '2×6 each side'], ['runSprints', 'build from 70% effort']],
        [pain(1), ask('sprintKickOk', 'Sprinting and kicking with pain 1/10 or less'), psfs(9)]),
    ] },
  { id: 'hipFlexor', name: 'Hip flexor strain (front of hip)', area: 'Hip', flags: [...R.hip, ...R.stressFracture], painLimit: 3, tests: ['hipExtension', 'hipFlexion'],
    about: 'A strain of the muscles that lift the knee, usually from sprinting or kicking. Rehab builds the muscle back up before speed and end-range work.',
    evidence: 'The Doha agreement (2015) recognises hip-flexor-related groin pain. No rehab trials were found, so the doses here are expert-derived.',
    phases: [
      P('Isometric', 1, 'Holds within your pain limit.', [['hipFlexorIso', '5×20 s, seated knee lift against your hand'], ['gluteBridge', '3×12'], ['walk', 'as able']], [pain(3)]),
      P('Strength', 2, 'Progressive hip flexor strength.', [['standingKneeDriveBand', '3×12'], ['hangingKneeRaise', '3×10'], ['stepUp', '3×10'], ['copenhagenShort', '3×6 each side']], [pain(2), psfs(7)]),
      P('Kicking and sprinting', 2, 'Speed and end range.', [['aSkip', '3×20 m'], ['runSprints', 'build from 70% to 100% effort'], ['kickProgression', '30% to 100% effort']], [pain(1), psfs(9)]),
    ] },

  // ---------- Pelvis ----------
  { id: 'pelvicGirdle', name: 'Pelvic girdle or SI joint pain (including in pregnancy)', area: 'Pelvis', flags: R.pelvis, painLimit: 3, needsDiagnosis: true, referralFirst: true, clinicianFirst: true, tests: ['hipFlexion', 'hipExtension'],
    about: 'Pain at the back of the pelvis or over the pubic bone, common in and after pregnancy. See a pelvic health physiotherapist first: your midwife or doctor can refer you. This programme only moves on once a clinician has confirmed it in clinician mode.',
    evidence: 'European pelvic girdle pain guideline (Vleeming 2008): individualised exercise, information and reassurance. Local NHS protocols refer to pelvic health physiotherapy as soon as the pain is mentioned. Position limits in later pregnancy are set by your clinician.',
    education: ['Keep your knees together when you turn in bed and get out of the car.', 'Take smaller steps, sit down to dress, and avoid standing on one leg.', 'In later pregnancy, use side-lying or sitting positions if lying flat on your back is uncomfortable or you have been told to avoid it.'],
    phases: [
      P('Ease daily tasks', 2, 'Knees together turning in bed and getting out of the car; smaller steps; sit to dress.', [['pelvicFloorActivation', '3×10 holds of 5 s'], ['clamshell', '3×10 small range, no band'], ['adductorSqueeze', '5×10 s gentle'], ['walk', 'short and frequent']],
        [pain(3), trend('aslr', 'Leg-lift difficulty 1 point easier than your first rating', { by: -1 })]),
      P('Strength', 4, 'Hip and trunk strength in comfortable positions.', [['gluteBridge', '3×10 (use side-lying exercises instead in later pregnancy)'], ['sitToStand', '3×10'], ['sideLyingAbd', '3×12'], ['birdDog', '3×6 each side']], [pain(3), psfs(6)]),
      P('Return to full activity (after birth)', 6, 'A graded return, with a pelvic-floor check first.', [['splitSquatSupported', '3×8'], ['singleLegBridge', '3×10'], ['walk', 'build time'], ['runEasy', 'only after a pelvic health check']],
        [pain(2), psfs(8), clin('runClear', 'Pelvic health physio cleared running')]),
    ] },

  // ---------- Knee ----------
  { id: 'kneeOA', name: 'Knee osteoarthritis', area: 'Knee', flags: [...R.knee, OA_AGE], painLimit: 4, tests: ['chairStand30', 'kneeFlexion'],
    about: 'Joint changes that are very common with age. Pain doesn\'t always mean more damage. Guidelines recommend strengthening and staying active first. Tai chi is one option that guidelines support.',
    evidence: 'NICE NG226 (2022): therapeutic exercise for everyone with osteoarthritis (local strengthening plus general aerobic activity) and weight management where relevant; any weight loss helps and more is likely to help more. Arthroscopic washout is not recommended. The 2019 American College of Rheumatology/Arthritis Foundation guideline (Kolasinski et al., Arthritis Care Res 2020) strongly recommends exercise, self-management, tai chi and a walking stick where needed for hip and knee osteoarthritis.',
    education: ['Pain during exercise that settles by the next morning is expected and is not a sign of harm.', 'If you carry extra weight, losing some can ease the load on the joint. Any amount helps. Ask your doctor or a dietitian for support.'],
    maintenance: 'Keep strength work going 2–3 times a week for the long term.',
    phases: [
      P('Get moving', 2, 'Build confidence and daily activity.', [['sitToStand', '3×10'], ['gluteBridge', '3×12'], ['quadSet', '3×10'], ['walk', '20–30 min daily']], [pain(4), psfs(5)]),
      P('Build strength', 4, 'Progressive leg strength.', [['sitToStand', '3×12 slower'], ['stepUp', '3×10'], ['legExtension', '3×12'], ['legPress', '3×10'], ['singleLegBalance', '3×30 s']],
        [pain(4), test('chairStand30', '>=', 12, '30-second sit-to-stand: 12+ or better than your baseline'), psfs(7)]),
      P('Keep it strong', 4, 'Long-term strength habit (2–3 times a week, for life).', [['gobletSquat', '3×10'], ['reverseLunge', '3×8'], ['rdl', '3×10'], ['calfRaise', '3×15']], [pain(3), psfs(8)]),
    ] },
  { id: 'pfp', name: 'Pain at the front of the knee (patellofemoral)', area: 'Knee', flags: R.knee, painLimit: 3, tests: ['kneeFlexion'],
    about: 'Pain around or behind the kneecap with stairs, squats, running or long sitting. Very common in runners and teenagers. Hip and knee strengthening is the first-line approach.',
    evidence: 'Consensus (Crossley et al., BJSM 2016): combined hip and knee exercise therapy is first-line; short-term taping or foot orthoses can be added. Best-practice guide (Neal, BJSM 2024): exercise therapy plus education. Kneecap joint load is lower in squats from 0–45° and in leg extensions from 90–45° (Steinkamp 1993).',
    education: ['This is about load, not damage. Cut back stairs, deep squats and long sitting with bent knees for a few weeks, then build back.', 'Runners: taking 5–10% more steps per minute at the same speed lowers the load on the knee.'],
    phases: [
      P('Calm and strengthen around it', 2, 'Strength without flaring the knee.', [['wallSit', '5×30 s at a pain-free depth'], ['clamshell', '3×15'], ['sideLyingAbd', '3×12'], ['quadSet', '3×10'], ['legExtension', '3×12, from knee bent at 90° to about 45° only']], [pain(3), psfs(5)]),
      P('Build loaded strength', 3, 'Squat and step strength with good knee control.', [['gobletSquat', '3×10 pain-free depth'], ['stepUp', '3×10'], ['stepDown', '3×8'], ['singleLegBridge', '3×10'], ['bandedWalk', '3×10 each way']],
        [pain(3), ask('stepDownOk', 'Step-down 3×8 on each leg with pain 3/10 or less'), str('stepDown30', 90, 'Step-downs in 30 seconds: 90%+ of your other leg'), KNEE_DRIFT, psfs(7)]),
      P('Return to running and sport', 3, 'Single-leg power and landing control.', [['bulgarian', '3×8'], ['lunge', '3×10'], ['singleLegRdl', '3×8'], ['hopDrill', '3×20 s']], [pain(2), psfs(9)]),
    ] },
  { id: 'patellarTendon', name: 'Jumper\'s knee (patellar tendinopathy)', area: 'Knee', flags: R.knee, painLimit: 5, tests: [],
    about: 'Pain just below the kneecap with jumping and squatting, from overload of the patellar tendon. Tendons respond to gradual, heavy loading.',
    evidence: 'Progressive tendon loading: isometric, then heavy slow, then energy storage, then return to sport (Malliaras et al., JOSPT 2015). Some pain is OK if it settles within 24 hours. Pooled trials find heavy slow, eccentric and isometric loading all improve knee scores, with no clear winner. The pain limit of 5 is expert-derived.',
    phases: [
      P('Isometric loading', 2, 'Long holds to load the tendon gently.', [['spanishSquat', '5×45 s'], ['wallSit', '5×45 s'], ['calfRaise', '3×15']], [pain(5), psfs(5)]),
      P('Heavy slow strength', 6, 'Build tendon capacity (3 s down, 3 s up).', [['legPress', '4×8 heavy, slow'], ['declineSquat', '3×10'], ['legExtension', '3×10 slow'], ['bulgarian', '3×8']],
        [pain(4), ask('declineOk', 'Single-leg decline squat test: pain no higher the next day, checked this week'), psfs(7)]),
      P('Energy storage: jumping', 3, 'Two-leg jumps first, then one leg, adding a little each week.', [['jumpSquat', '3×6, two legs'], ['hopDrill', '3×20 s, two legs then one'], ['legPress', '3×8 heavy, slow'], ['lunge', '3×10']],
        [pain(3), ask('declineOk', 'Single-leg decline squat test: pain no higher the next day, checked this week'), psfs(8)]),
      P('Return to sport', 3, 'Sport-specific jumping, landing and sprinting.', [['jumpSquat', '3×6'], ['hopDrill', '3×20 s, one leg'], ['squat', '3×6 heavy'], ['runSprints', 'build from 70% effort']],
        [pain(3), ask('declineOk', 'Single-leg decline squat test: pain no higher the next day, checked this week'), psfs(9)]),
    ] },
  // ACL after reconstruction surgery. If the person has not had surgery, pathwayFor() points to 'aclNonOp'.
  { id: 'acl', name: 'ACL injury or reconstruction', area: 'Knee', flags: [...R.knee, WOUND, PE], painLimit: 3, postOp: true, surgeonLed: 'ifSurgery', needsDate: true, noSurgeryCond: 'aclNonOp',
    tests: ['kneeExtension', 'kneeFlexion', 'hop', 'landingFPPA'],
    about: 'The ACL controls twisting of the knee. Rehab is long (9–12 months after surgery for sport). Strength, control and passing return-to-sport tests matter more than time alone. After surgery, your surgeon or physio approves each phase. If you have not had surgery, use the "ACL injury without surgery" programme.',
    evidence: 'Each month that return to sport was delayed, up to 9 months, cut knee re-injury by about half, and more even thigh strength before return lowered it further (Grindem, BJSM 2016). Athletes who did not meet all discharge criteria had about 4 times the graft-rupture risk (Kyritsis, BJSM 2016). Aspetar guideline (BJSM 2023): progress on criteria, within graft-healing minimums. Feeling ready matters too: a low readiness rating at 6 months went with not returning to sport. Neuromuscular warm-ups like FIFA 11+ have lowered injury rates in team-sport studies. Thigh strength must be measured by a clinician: home tests cannot pass it. The 70% mark for starting to run is a common protocol figure.',
    graftNote: 'If your graft came from the hamstring, leave Nordic curls until your surgeon or physio says they are fine.',
    clinicianNotes: ['Muscle stimulation (NMES) for the thigh in the first weeks is recommended in the Aspetar guideline: a clinician decision.', 'Blood-flow restriction training is not part of this programme: it needs a cuff, a set pressure and supervision.'],
    maintenance: 'After you return, keep a warm-up with balance, landing and strength work (such as FIFA 11+) 2–3 times a week.',
    phases: [
      P('Swelling down, knee straight', 2, 'Full straightening, quad activation, walking without a limp.', [['quadSet', '5×10, several times daily'], ['heelSlide', '3×15'], ['straightLegRaise', '3×10'], ['terminalKneeExt', '3×15']],
        [pain(3), test('kneeExtension', '<=', 3, 'Knee straightens to within 3°'), test('kneeFlexion', '>=', 110, 'Knee bends 110°+'), ask('noLag', 'Straight-leg raise with the knee staying fully straight')]),
      P('Strength and control', 6, 'Rebuild quad and hip strength; single-leg control.', [['legPress', '3×10'], ['gobletSquat', '3×10'], ['stepUp', '3×10'], ['singleLegBridge', '3×10'], ['singleLegBalance', '3×30 s'], ['calfRaise', '3×15']],
        [pain(2), test('kneeFlexion', '>=', 130, 'Knee bends 130°+'), quad(70), ask('noSwell', 'No swelling after training, and the knee straightens fully'), KNEE_DRIFT]),
      P('Running and power', 8, 'Start running, then jumping and landing.', [['bulgarian', '3×8'], ['singleLegRdl', '3×8'], ['nordic', '3×5 (hamstring graft: only when your surgeon or physio allows)'], ['jumpSquat', '3×6'], ['hopDrill', '3×20 s'], ['runEasy', 'walk-run, build 10% a week']],
        [pain(2), str('hopSingle', 80, 'Single hop 80%+ of your other leg (tape-measured)')]),
      P('Return to sport', 8, 'Pass return-to-sport tests; sport-specific training.', [['squat', '3×6 heavy'], ['lunge', '3×10'], ['burpee', '3×8'], ['hopDrill', '4×20 s'], ['cuttingDrill', '3×6 each way']],
        [pain(1), { type: 'since', months: 9, label: 'At least 9 months since surgery (or injury, if no surgery)' }, quad(90), ...hops(90), READY,
          advisory(test('landingFPPA', '<=', 10, 'Landing knee drift under 10°')), psfs(9)]),
    ] },
  { id: 'aclNonOp', name: 'ACL injury without surgery', area: 'Knee', painLimit: 3, needsDiagnosis: true, tests: ['kneeExtension', 'kneeFlexion'],
    flags: [...R.knee, { q: 'Has your knee given way or buckled since your last check?', level: 'assess', why: 'A knee that gives way needs a review with your surgeon or physio before you carry on.' }],
    about: 'Rehab without an operation is a recognised first path after an ACL tear. A physio and surgeon should assess the knee first and talk through twisting sports with you. If the knee gives way at any stage, the programme pauses and you see your surgeon about reconstruction.',
    evidence: 'KANON trial: early reconstruction and rehab with the option of later surgery gave similar results at 2 and 5 years; about half of the rehab group later chose surgery. Balance training with nudges and thigh-strength targets come from the Delaware-Oslo programme. Thigh strength must be measured by a clinician.',
    stopRule: { check: 'noGiveWay', text: 'Your knee gave way. See your surgeon about reconstruction before going further. The programme is paused until a clinician restarts it in clinician mode.' },
    stopIf: ['The knee gives way or buckles, at any phase.'],
    phases: [
      P('Settle and restore', 2, 'Swelling down, full straightening, walking without a limp.', [['quadSet', '5×10'], ['heelSlide', '3×15'], ['straightLegRaise', '3×10'], ['terminalKneeExt', '3×15'], ['walk', 'as able']],
        [pain(3), test('kneeExtension', '<=', 3, 'Knee straightens to within 3°'), test('kneeFlexion', '>=', 120, 'Knee bends 120°+'), ask('noGiveWay', 'No giving way in daily life this week', { stopOnNo: true })]),
      P('Strength', 6, 'Quad, hip and calf strength; single-leg control.', [['legPress', '3×10'], ['gobletSquat', '3×10'], ['stepUp', '3×10'], ['singleLegBridge', '3×10'], ['singleLegBalance', '3×30 s'], ['calfRaise', '3×15']],
        [pain(2), quad(80), ask('noGiveWay', 'No giving way in daily life this week', { stopOnNo: true }), KNEE_DRIFT]),
      P('Balance with nudges, and running', 6, 'Balance work on an unsteady surface; graded running.', [['perturbationBalance', '3×30 s each leg'], ['hopDrill', '3×20 s'], ['bulgarian', '3×8'], ['singleLegRdl', '3×8'], ['runEasy', 'walk-run, build 10% a week']],
        [pain(2), quad(90), ...hops(90), ask('noGiveWay', 'No giving-way episodes in the last 4 weeks', { stopOnNo: true })]),
      P('Return to activity', 6, 'Sport drills and changes of direction.', [['cuttingDrill', '3×6 each way'], ['lunge', '3×10'], ['jumpSquat', '3×6'], ['hopDrill', '4×20 s']],
        [pain(1), quad(90), ...hops(90), ask('noGiveWay', 'No giving-way episodes in the last 4 weeks', { stopOnNo: true }), READY, clin('rtsClear', 'Clinician cleared return to activity'), psfs(9)]),
    ] },
  { id: 'pcl', name: 'PCL injury', area: 'Knee', flags: [...R.knee, WOUND, PE], painLimit: 3, postOp: true, surgeonLed: 'ifSurgery', tests: ['kneeExtension', 'kneeFlexion', 'hop'],
    about: 'The PCL stops the shin sliding backwards. Most isolated PCL injuries are managed without surgery. Early rehab focuses on the quads and avoids heavy hamstring curls and deep loaded knee bending. After surgery, your surgeon or physio approves each phase.',
    evidence: 'Quad-focused rehabilitation; avoid isolated hamstring loading early (it pulls the shin backwards). Programmes are physio-led and often use a brace in the early weeks.',
    phases: [
      P('Protect and activate', 3, 'Straighten the knee; quads working; no hamstring curls.', [['quadSet', '5×10'], ['straightLegRaise', '3×10'], ['legExtension', '3×12 light'], ['wallSit', '5×30 s shallow']], [pain(3), test('kneeExtension', '<=', 3, 'Knee straightens to within 3°')]),
      P('Strength', 6, 'Quad strength; squats to about 70° knee bend.', [['legPress', '3×10 to 70°'], ['stepUp', '3×10'], ['gluteBridge', '3×12'], ['singleLegBalance', '3×30 s']], [pain(2), test('kneeFlexion', '>=', 125, 'Knee bends 125°+')]),
      P('Power and return to sport', 6, 'Full-range strength, then running and jumping.', [['gobletSquat', '3×10'], ['lunge', '3×10'], ['singleLegRdl', '3×8'], ['hopDrill', '3×20 s']], [pain(1), str('hopSingle', 90, 'Single hop 90%+ of your other leg (tape-measured)'), psfs(9)]),
    ] },
  { id: 'meniscus', name: 'Meniscus tear (degenerative)', area: 'Knee', flags: [{ q: 'Did the tear start with a clear injury, such as a twist in sport or a fall, rather than coming on gradually?', level: 'assess', alwaysAsk: true, why: 'A tear from an injury is sometimes best repaired early (ESSKA meniscus consensus 2019). See a knee specialist before this programme, which is for wear-related tears.' }, ...R.knee], painLimit: 3, tests: ['kneeFlexion', 'kneeExtension'], minSessions: 2,
    about: 'Wear-related meniscus tears are very common in adults over 40, often painless. Exercise is usually the first approach.',
    evidence: 'Exercise therapy matched arthroscopic partial meniscectomy for degenerative tears in middle-aged adults at 2 years (Kise et al., BMJ 2016). ESCAPE trial (321 adults): 16 exercise sessions over 8 weeks did no worse than keyhole surgery at 2 and 5 years; 29% later had surgery. A knee that LOCKS needs assessment.',
    phases: [
      P('Settle and move', 2, 'Reduce swelling, restore movement.', [['quadSet', '3×10'], ['heelSlide', '3×15'], ['gluteBridge', '3×12'], ['walk', 'daily']], [pain(3), test('kneeExtension', '<=', 5, 'Knee straightens to within 5°'), ask('noLocking', 'No locking episodes in the last 4 weeks')]),
      P('Strength', 4, 'Progressive leg strength.', [['sitToStand', '3×12'], ['stepUp', '3×10'], ['legPress', '3×10'], ['singleLegBalance', '3×30 s']], [pain(3), test('kneeFlexion', '>=', 125, 'Knee bends 125°+'), ask('noLocking', 'No locking episodes in the last 4 weeks'), psfs(7)]),
      P('Full function', 4, 'Return to sport and full squatting.', [['gobletSquat', '3×10'], ['reverseLunge', '3×8'], ['hopDrill', '3×20 s']], [pain(2), ask('noLocking', 'No locking episodes in the last 4 weeks'), psfs(9)]),
    ] },
  { id: 'itbs', name: 'Outer knee pain when running (ITB syndrome)', area: 'Knee', flags: R.knee, painLimit: 3, tests: [],
    about: 'Pain on the outside of the knee that comes on during a run, often downhill. Cutting running back to what stays pain-free, building hip strength, then returning gradually is the usual approach.',
    evidence: 'A review of 13 studies (201 runners) found hip-strengthening the most used approach, with less pain and better function over 2–8 weeks. The studies varied a lot; changing running style looks promising but is unproven.',
    phases: [
      P('Reduce aggravating running', 2, 'Cut running (especially downhill and on a camber) to what stays pain-free; cross-train.', [['sideLyingAbd', '3×15'], ['clamshell', '3×15'], ['isoHipAbd', '5×30 s'], ['bikeEasy', '20–30 min pain-free']], [pain(2), psfs(5)]),
      P('Hip strength', 3, 'Progressive hip and single-leg strength.', [['bandedWalk', '3×10 steps each way'], ['singleLegBridge', '3×10'], ['stepDown', '3×8'], ['sidePlankAbd', '3×8 each side'], ['bulgarian', '3×8']],
        [pain(2), str('slBridge', 90, 'Single-leg bridge reps 90%+ of your other leg')]),
      P('Graded return to running', 4, 'Flat walk-run, adding 10% a week; consider 5–10% more steps per minute.', [['runEasy', 'walk-run, flat'], ['singleLegRdl', '3×8'], ['hopDrill', '3×20 s']],
        [pain(1), ask('run30', 'A 30-minute easy run with no outer-knee pain, done twice'), psfs(9)]),
    ] },
  { id: 'mcl', name: 'Inner knee ligament sprain (MCL)', area: 'Knee', flags: [{ q: 'Were you told it is a complete (grade 3) tear or that another knee ligament is torn too, or does the inner side of the knee feel loose or open up?', level: 'assess', alwaysAsk: true, why: 'A complete or combined tear needs a specialist plan: side-to-side movement comes back much later (no agility before about 6 weeks). This programme is for grade 1 and 2 sprains.' }, ...R.knee], painLimit: 3, needsDiagnosis: true, tests: ['kneeFlexion', 'kneeExtension'],
    about: 'A sprain of the ligament on the inner side of the knee, usually from a blow to the outside of the knee or a twist. Milder sprains are managed with early protected movement and progressive strength. A complete tear or a combined injury needs specialist review.',
    evidence: 'Grade I–II sprains: early protected movement and progressive strength without surgery; return to sport is roughly 1–4 weeks for grade I and 3–8 weeks for grade II. Criteria matter more than time.',
    phases: [
      P('Protect and move', 1, 'Avoid twisting and side-to-side loading; wear a brace if you were given one.', [['quadSet', '5×10'], ['heelSlide', '3×15'], ['straightLegRaise', '3×10'], ['bikeEasy', '10–20 min']],
        [pain(3), test('kneeExtension', '<=', 3, 'Knee straightens to within 3°'), test('kneeFlexion', '>=', 120, 'Knee bends 120°+')]),
      P('Strength', 2, 'Quad, hamstring and hip strength in straight lines.', [['legPress', '3×10'], ['gobletSquat', '3×10'], ['stepUp', '3×10'], ['seatedLegCurl', '3×12'], ['singleLegBalance', '3×30 s']],
        [pain(2), quad(80), test('kneeFlexion', '>=', 130, 'Knee bends 130°+')]),
      P('Agility and return to sport', 2, 'Side steps, cutting, then sport.', [['lateralLunge', '3×8'], ['bandedWalk', '3×10 each way'], ['hopDrill', '3×20 s'], ['cuttingDrill', '3×6 each way']],
        [pain(1), str('hopSingle', 90, 'Single hop 90%+ of your other leg (tape-measured)'), quad(90), psfs(9)]),
    ] },

  // ---------- Thigh ----------
  { id: 'hamstring', name: 'Hamstring strain', area: 'Thigh', flags: R.thigh, painLimit: 3, painLimitLow: 4, tests: [],
    about: 'A tear in the hamstring muscle, usually while sprinting or overstretching. Return is guided by strength compared with the other leg and by building back to full-speed sprinting, not by time alone.',
    evidence: 'Rehab that allowed pain up to 4/10 did not slow return to play and gave 15% more hamstring strength than pain-free rehab, with the same re-injury rate (Hickey, JOSPT 2020). Lengthening-focused rehab (Askling L-protocol) returned elite footballers to play faster than conventional rehab (Askling, BJSM 2013). Nordic curls roughly halve hamstring injuries (van Dyk, BJSM 2019). London consensus (2023): progress on criteria for exercise, running and sprinting.',
    maintenance: 'After you return, keep sprinting at full speed once or twice a week and keep Nordic curls in your training.',
    phases: [
      P('Protect and activate', 1, 'Holds and walking within your pain limit. No stretching into pain.', [['hamIso', '5×20 s, pain 3/10 or less'], ['gluteBridge', '3×12'], ['walk', 'daily']], [pain(3), psfs(5)]),
      P('Lengthening strength', 2, 'The L-protocol, plus early Nordic curls.', [['extender', '3×12, twice daily'], ['diver', '3×6'], ['glider', '3×4'], ['singleLegBridge', '3×10'], ['nordic', '2×5']],
        [pain(3), str(['dyn_kneeFlex', 'slBridge'], 80, 'Hamstring strength 80%+ of your other leg (single-leg bridge reps, or a clinician\'s dynamometer)'), psfs(7)]),
      P('Heavy strength and sprinting', 3, 'Build to full-speed sprinting on the sprint ladder.', [['nordic', '3×5'], ['rdl', '3×8'], ['singleLegRdl', '3×8'], ['hopDrill', '3×20 s'], ['runSprints', 'sprint ladder: 70%, 80%, 90%, then 100% effort, 3 sessions at each']],
        [pain(3), str(['dyn_kneeFlex', 'slBridge'], 90, 'Hamstring strength 90%+ of your other leg (single-leg bridge reps, or a clinician\'s dynamometer)'),
          count('sprintStep', 100, 'Sprint ladder finished: 3 sessions at 100% effort with pain 2/10 or less'), ask('noSharpSprint', 'No sharp or pulling pain when sprinting'), ask('hTest', 'No pain or worry when kicking the straight leg up fast'), psfs(9)]),
    ] },
  { id: 'proxHamstring', name: 'Pain at the sitting bone (high hamstring tendinopathy)', area: 'Thigh', flags: [...R.thigh, ...R.spine], painLimit: 4, tests: [],
    about: 'Deep buttock pain at the sitting bone, worse with sitting, hills and sprinting. Tendons need gradual load; deep stretching and long sitting on hard chairs irritate it early on.',
    evidence: 'There are no trials. The plan borrows from Achilles and patellar tendon rehab: avoid early compression (deep hip bending, long sitting on hard seats) and progress from holds to heavy slow strength to speed (narrative review).',
    phases: [
      P('Isometric, low compression', 2, 'Hip fairly straight; use a cushion for sitting.', [['hamIso', '5×45 s, knee bent 30°, hip straight'], ['gluteBridge', '3×12'], ['walk', 'flat']], [pain(4), psfs(5)]),
      P('Heavy slow strength', 6, 'Add hip bend gradually.', [['bridgeLongLever', '3×10 slow'], ['seatedLegCurl', '3×10 slow, heavy'], ['hipHingeDowel', '3×10'], ['rdl', '3×8, part range then full']],
        [pain(4), str('slBridge', 90, 'Single-leg bridge reps 90%+ of your other leg')]),
      P('Speed and sport', 4, 'Running, hills, sprinting.', [['singleLegRdl', '3×8'], ['nordic', '3×5'], ['runEasy', 'graded, then hills'], ['runSprints', 'build from 70% to 100% effort']], [pain(3), psfs(9)]),
    ] },
  // ---------- Ankle & foot ----------
  { id: 'achilles', name: 'Achilles tendinopathy', area: 'Ankle & foot', flags: R.ankle, painLimit: 5, tests: ['calfRaiseEndurance', 'ankleDorsiflexion'], weeklyMorning: true,
    about: 'Overload of the Achilles tendon: morning stiffness and pain when starting to run. Tendons need progressive load. Complete rest makes them weaker. This programme is for pain in the middle of the tendon, a few centimetres above the heel. If the pain is where the tendon meets the heel bone, use the heel-bone version.',
    evidence: 'JOSPT midportion Achilles guideline (2024 revision, PMID 39611662): progressive loading at least 3 times a week, as heavy as you can tolerate, including eccentric and heavy slow resistance. Pain-monitoring model (Silbernagel 2007): up to 5/10 is OK if it settles by the next morning, and morning stiffness should not rise week to week.',
    phases: [
      P('Isometric loading', 2, 'Keep active with load you can tolerate.', [['isoCalf', '5×45 s'], ['calfRaise', '3×15 two legs'], ['walk', 'daily']], [pain(5), psfs(5)]),
      P('Heavy slow strength', 6, 'Build tendon capacity.', [['heelDrop', '3×15 straight and bent knee'], ['singleCalf', '3×12 slow'], ['seatedCalf', '3×15 heavy'], ['legPress', '3×10']], [pain(4), sym('calfRaiseEndurance', 80, 'Calf raise reps 80%+ of the other leg')]),
      P('Spring and running', 6, 'Two-leg hops, then one leg, then a graded return to running before sprinting.', [['hopDrill', '3×20 s, two legs then one'], ['singleCalf', '3×15 weighted'], ['jumpSquat', '3×6'], ['runEasy', 'walk-run, build 10% a week']],
        [pain(3), test('calfRaiseEndurance', '>=', 25, '25+ single-leg calf raises'), sym('calfRaiseEndurance', 90, 'Within 10% of the other leg')]),
    ] },
  { id: 'achillesInsertional', name: 'Achilles pain at the heel bone (insertional)', area: 'Ankle & foot', flags: R.ankle, painLimit: 5, tests: ['calfRaiseEndurance'], weeklyMorning: true, variantOf: 'achilles',
    about: 'Pain where the Achilles tendon meets the heel bone. It is loaded like other Achilles pain, with one change: the heel does not drop below the level of the toes, because that position presses the tendon against the bone. If you are not sure where your pain is, get it assessed first.',
    evidence: 'The JOSPT Achilles guideline covers pain in the middle of the tendon. For pain at the heel bone, programmes use the same progressive loading on flat ground, without lowering the heel below step level; this is expert-derived. Pain-monitoring model (Silbernagel 2007): up to 5/10 is OK if it settles by the next morning.',
    education: ['Do heel raises on flat ground. Do not lower your heel off the edge of a step.', 'Avoid deep calf stretches for now. A small heel lift in the shoe can ease it.'],
    phases: [
      P('Isometric loading', 2, 'Holds on flat ground, at a load you can tolerate.', [['isoCalf', '5×45 s, on flat ground'], ['calfRaise', '3×15 two legs, on flat ground'], ['walk', 'daily']], [pain(5), psfs(5)]),
      P('Heavy slow strength', 6, 'Build tendon capacity without the heel dropping below the toes.', [['singleCalf', '3×12 slow, on flat ground'], ['seatedCalf', '3×15 heavy'], ['calfRaise', '3×15 weighted, on flat ground'], ['legPress', '3×10']], [pain(4), sym('calfRaiseEndurance', 80, 'Calf raise reps 80%+ of the other leg')]),
      P('Spring and running', 6, 'Two-leg hops, then one leg, then a graded return to running.', [['hopDrill', '3×20 s, two legs then one'], ['singleCalf', '3×15 weighted, on flat ground'], ['runEasy', 'walk-run, build 10% a week']],
        [pain(3), test('calfRaiseEndurance', '>=', 25, '25+ single-leg calf raises'), sym('calfRaiseEndurance', 90, 'Within 10% of the other leg')]),
    ] },
  { id: 'ankleSprain', name: 'Ankle sprain', area: 'Ankle & foot', flags: R.ankle, painLimit: 3, tests: ['ankleDorsiflexion'],
    about: 'Overstretching of the outer ankle ligaments. Early movement and balance training are the usual first steps. Repeat sprains are common, so balance work carries on after you are back.',
    evidence: 'JOSPT ankle sprain guideline (2021): early weight-bearing and exercise, then balance and hop testing before return. Balance training reduced repeat sprains (Hupperets, BMJ 2009). Ottawa ankle rules decide whether an X-ray is needed. Ankle bend only counts when measured with the phone on the shin or a tape: camera readings are not reliable enough for the ankle.',
    maintenance: 'After you return, keep up home balance training for 8 weeks (3 times a week).',
    phases: [
      P('Protect and move', 1, 'Walk as able, reduce swelling, regain movement.', [['ankleAlphabet', '2× daily'], ['calfStretch', '3×30 s'], ['calfRaise', '3×15 two legs'], ['walk', 'as able']],
        [pain(3), sym('ankleDorsiflexion', 85, 'Ankle bend 85%+ of the other side (phone on shin, or knee-to-wall with a tape)', { sensorOnly: true, alt: 'kneeToWall' })]),
      P('Balance and strength', 2, 'Single-leg balance and calf strength.', [['singleLegBalance', '3×30 s, then eyes closed'], ['singleCalf', '3×12'], ['bandedWalk', '3×10 each way'], ['stepUp', '3×10'], ['starReachDrill', '3 rounds each leg']],
        [pain(2), count('slBalanceEC', 30, 'Single-leg balance with eyes closed for 30 seconds, on each leg', { both: true })]),
      P('Hops and return to sport', 2, 'Hopping, cutting and sport drills.', [['sideHopDrill', '3×15 s, two feet first'], ['hopDrill', '3×20 s'], ['figure8HopDrill', '3 rounds each leg'], ['lunge', '3×10'], ['jumpSquat', '3×6']],
        [pain(1), str('hopSingle', 90, 'Single hop 90%+ of your other leg (tape-measured)'), str('sideHop', 90, 'Side hops in 30 seconds: 90%+ of your other leg'), str('figure8Hop', 90, 'Figure-of-8 hop time 90%+ of your other leg')]),
    ] },
  { id: 'cai', name: 'Ankle that keeps giving way (chronic ankle instability)', area: 'Ankle & foot', painLimit: 3, tests: ['ankleDorsiflexion'],
    flags: R.ankle,
    about: 'Repeated sprains, or an ankle that still gives way more than 12 months after the first sprain. Ankle movement, calf strength, balance and hop training are the usual approach. A brace or tape for sport is worth discussing with a physio.',
    evidence: 'JOSPT ankle guideline (2021) covers long-term instability as well as first sprains. International Ankle Consortium: repeat sprains are common and a structured assessment is advised. Balance training reduced repeat sprains (Hupperets, BMJ 2009).',
    maintenance: 'Keep balance training going 3 times a week.',
    phases: [
      P('Mobility and calf', 2, 'Regain ankle bend and calf strength.', [['calfStretch', '3×30 s'], ['ankleAlphabet', '2× daily'], ['singleCalf', '3×12'], ['kneeToWallMob', '3×10']],
        [pain(2), sym('ankleDorsiflexion', 90, 'Ankle bend 90%+ of the other side (phone on shin, or knee-to-wall with a tape)', { sensorOnly: true, alt: 'kneeToWall' })]),
      P('Balance and strength', 4, 'Balance with eyes open, then closed, then on a cushion.', [['singleLegBalance', '3×30 s: eyes open, then closed, then on a cushion'], ['starReachDrill', '3×5 each direction'], ['bandedWalk', '3×10 each way'], ['bandedEversion', '3×15']],
        [pain(2), count('slBalanceEC', 30, 'Single-leg balance with eyes closed for 30 seconds, on each leg', { both: true }), str('starReach', 90, 'Balance reach 90%+ of your other leg')]),
      P('Hop and agility', 4, 'Hopping and changes of direction.', [['hopDrill', '3×20 s'], ['sideHopDrill', '3×20 s'], ['figure8HopDrill', '3 rounds each leg']],
        [pain(1), str('sideHop', 90, 'Side hops in 30 seconds: 90%+ of your other leg'), str('figure8Hop', 90, 'Figure-of-8 hop time 90%+ of your other leg'), ask('noAnkleGiveWay', 'No giving way in the last 4 weeks')]),
    ] },
  { id: 'plantarHeel', name: 'Heel pain (plantar fasciitis)', area: 'Ankle & foot', flags: [...R.ankle, ...R.stressFracture], painLimit: 4, tests: ['ankleDorsiflexion'],
    about: 'Pain under the heel, worst with the first steps in the morning. Usually settles with stretching, strength work, good footwear and load management.',
    evidence: 'Stretching, plus high-load strength (heel raises with a towel under the toes did better than stretching at 3 months; Rathleff et al. 2015), supportive shoes or insoles, and weight management. JOSPT heel pain guideline (2023).',
    education: ['Wear a cushioned, supportive shoe, indoors too. Avoid walking barefoot on hard floors for now.', 'A shop-bought insole or heel cup is worth trying for a few weeks.'],
    phases: [
      P('Settle', 2, 'Stretch and reduce aggravating load.', [['plantarStretch', '3×30 s, before first steps'], ['calfStretch', '3×30 s'], ['isoCalf', '5×30 s']], [pain(4), psfs(5)]),
      P('High-load strength', 4, 'Build foot and calf strength.', [['towelHeelRaise', '3×12 every other day (3 s up, 2 s hold, 3 s down); then 4×10, then 5×8, adding a backpack for load'], ['singleCalf', '3×12'], ['plantarStretch', 'daily']], [pain(3), psfs(7)]),
      P('Return to running', 4, 'Graded return to impact.', [['hopDrill', '3×20 s'], ['towelHeelRaise', '3×10 weighted'], ['walk', 'build time on feet']], [pain(2), psfs(9)]),
    ] },
  { id: 'pttd', name: 'Pain on the inner ankle with a flattening foot (tibialis posterior)', area: 'Ankle & foot', painLimit: 4, needsDiagnosis: true, tests: ['calfRaiseEndurance'],
    flags: [...R.ankle, { q: 'Can you no longer rise onto tiptoe on that foot at all, or has the foot flattened quickly?', level: 'assess', why: 'A more advanced stage needs a specialist assessment.' }],
    about: 'Pain and swelling behind the inner ankle bone, with an arch that is dropping. A supportive shoe or arch insole plus progressive strength for the tendon is the usual approach.',
    evidence: 'Kulig 2009 (36 adults, early stage): insoles plus stretching helped, and adding progressive resistance exercise reduced pain and improved function further over 12 weeks.',
    phases: [
      P('Support and settle', 2, 'Supportive shoe or arch insole; cut down long standing and walking.', [['calfStretch', '3×30 s'], ['isoInversion', '5×30 s'], ['shortFoot', '3×10']], [pain(4)]),
      P('Progressive strength', 8, 'Resistance work for the tendon (12 weeks in total in the trial).', [['bandInversion', '3×15, move to a stronger band over time'], ['eccInversion', '3×15 slow lowering'], ['calfRaise', '3×15 with a ball between the heels'], ['singleCalf', '3×10']],
        [pain(3), sym('calfRaiseEndurance', 80, 'Calf raise reps 80%+ of the other leg')]),
      P('Function', 4, 'Walking distance and single-leg work.', [['singleLegBalance', '3×30 s'], ['stepUp', '3×10'], ['walk', 'build distance']], [pain(2), psfs(8)]),
    ] },
  { id: 'hallux', name: 'Big toe joint pain (bunion or stiff big toe)', area: 'Ankle & foot', painLimit: 3, tests: [],
    flags: [...R.ankle, { q: 'A sudden hot, red, very painful big toe joint?', level: 'urgent', why: 'This can be gout or infection.' }],
    about: 'Pain at the base of the big toe from a bunion or a stiff joint. This programme is about comfort and function: wider shoes and foot strength. It does not aim to change the shape of the toe.',
    evidence: 'Bunion: low-quality trials suggest exercise, alone or with taping or toe spacers, can help. Stiff big toe: very little evidence; care without surgery comes first. The doses here are expert-derived.',
    education: ['Choose shoes with a wide toe box. For a stiff big toe, a stiff-soled or rocker-soled shoe is easier to walk in.'],
    phases: [
      P('Footwear and settle', 2, 'Wide toe box; a stiff-soled shoe for a stiff toe.', [['toeSpread', '3×10'], ['halluxAbductionIso', '5×10 s'], ['plantarStretch', '3×30 s']], [pain(3)]),
      P('Foot strength', 6, 'Small foot muscles and calf strength.', [['shortFoot', '3×10'], ['towelHeelRaise', '3×10'], ['toeYoga', '3×10'], ['singleCalf', '3×12']], [pain(2), psfs(7)]),
      P('Keep it going', 4, 'A long-term habit, with shoes that fit.', [['shortFoot', '3×10'], ['singleCalf', '3×12'], ['singleLegBalance', '3×30 s']], [pain(2), psfs(8)]),
    ] },

  // ---------- Shin and calf ----------
  { id: 'shinSplints', name: 'Shin splints (medial tibial stress)', area: 'Shin', flags: [...R.shin, ...R.stressFracture], painLimit: 3, tests: ['calfRaiseEndurance'],
    about: 'Pain along the inner shin bone from running load the bone can\'t yet tolerate. Reduce running, build calf and hip strength, then return gradually.',
    evidence: 'Load management and graded return to running; calf and hip strengthening; increasing cadence 5–10% can reduce loading. Shin splints can be hard to tell from a stress fracture: pain on one spot of bone, or at the high-risk sites, needs imaging first. Under-eating raises the risk of bone stress injuries.',
    phases: [
      P('Offload', 2, 'Cross-train without pain; strength.', [['calfRaise', '3×20'], ['seatedCalf', '3×15'], ['sideLyingAbd', '3×15'], ['walk', 'pain-free']],
        [pain(2), ask('hopClear', 'Hop 10 times on the sore leg with no sharp pain on one spot of the bone'), psfs(5)]),
      P('Strength', 3, 'Build calf and hip capacity.', [['singleCalf', '3×15'], ['stepUp', '3×10'], ['singleLegBalance', '3×30 s'], ['hopDrill', '2×15 s']], [pain(2), test('calfRaiseEndurance', '>=', 25, '25+ single-leg calf raises')]),
      P('Return to running', 4, 'Walk-run programme, 10% weekly increase, 5–10% more steps per minute.', [['runEasy', 'walk-run, add 10% a week'], ['hopDrill', '3×20 s'], ['singleCalf', '3×15 weighted'], ['bulgarian', '3×8']], [pain(1), psfs(9)]),
    ] },
  { id: 'calfStrain', name: 'Calf strain', area: 'Shin', flags: R.ankle, painLimit: 3, tests: ['calfRaiseEndurance'],
    about: 'A tear in a calf muscle. A sudden sharp pain high in the calf when sprinting or pushing off is usually the upper calf muscle; a gradual tightness lower down while running is usually the deeper one, which can take longer. Early gentle loading, then strength, then hopping and running.',
    evidence: 'Expert-derived staged management, with return to play on criteria rather than time; return takes about 2–12 weeks depending on severity, and injuries to the deeper calf muscle take longer.',
    question: 'Was it a sudden sharp pain in the upper calf while sprinting or pushing off, or a gradual tightness lower down while running?',
    phases: [
      P('Protect and load early', 1, 'Walk as able; gentle holds.', [['isoCalf', '5×30 s two legs, then seated'], ['seatedCalf', '3×15 light'], ['ankleAlphabet', '2× daily'], ['walk', 'as able']], [pain(3)]),
      P('Strength', 2, 'Bent-knee and straight-knee calf strength, building to one leg.', [['calfRaise', '3×15'], ['singleCalf', '3×12'], ['seatedCalf', '3×12 heavy'], ['legPress', '3×10 calf press']], [pain(2), sym('calfRaiseEndurance', 80, 'Calf raise reps 80%+ of the other leg')]),
      P('Spring and running', 3, 'Hopping, then graded running, then sprinting.', [['hopDrill', '3×20 s, two legs then one'], ['singleCalf', '3×12 weighted'], ['runEasy', 'walk-run, build 10% a week'], ['runSprints', 'build from 70% to 100% effort over 3 sessions']],
        [pain(1), sym('calfRaiseEndurance', 90, 'Calf raise reps 90%+ of the other leg'), test('calfRaiseEndurance', '>=', 25, '25+ single-leg calf raises')]),
    ] },

  // ---------- General ----------
  { id: 'boneHealth', name: 'Exercise for bone health (osteoporosis or low bone density)', area: 'General', flags: R.spine, painLimit: 3, tests: ['chairStand30'],
    about: 'Strength, balance and, where suitable, impact exercise for people with osteoporosis or low bone density. If you have had a spine fracture, or 2 or more fractures from minor falls, skip the impact exercise and keep to brisk walking.',
    evidence: '"Strong, Steady and Straight" UK consensus (BJSM 2022, endorsed by the Royal Osteoporosis Society): muscle strengthening 2–3 days a week, moderate impact on most days (brisk-walking level after a spine fracture or several low-trauma fractures), balance training, back-straightening exercise, and avoiding repeated or loaded forward bending of the spine.',
    question: 'Have you had a spine (vertebral) fracture, or 2 or more fractures from minor falls?',
    noExercises: ['Sit-ups and crunches', 'Toe touches', 'Any lift with a rounded back'],
    education: ['Avoid sit-ups, crunches, toe touches and lifting with a rounded back. Bend at the hips and knees with a straight back.'],
    phases: [
      P('Strength and balance base', 4, 'Strength 2–3 days a week; balance on most days.', [['sitToStand', '3×10'], ['wallPushUp', '3×10'], ['proneThoracicExt', '3×10'], ['singleLegBalance', '3×30 s near support'], ['walk', '30 min, brisk']],
        [pain(3), count('slBalance', 10, 'Single-leg balance for 10 seconds, eyes open')]),
      P('Progressive strength and impact', 8, 'Heavier strength; impact only if you have not had a spine fracture.', [['gobletSquat', '3×8 heavy'], ['dbRow', '3×10'], ['heelDropImpact', '5×10 (skip if you have had a spine fracture)'], ['stepUp', '3×10'], ['farmerCarry', '3×30 s']], [pain(3), psfs(7)]),
      P('For life', 4, 'Keep 2–3 strength days, daily activity and balance.', [['legPress', '3×8'], ['rdl', '3×8 with a straight back'], ['backExtSupported', '3×10']], [pain(3), psfs(8)]),
    ] },
  { id: 'hypermobility', name: 'Bendy joints with pain (hypermobility)', area: 'General', painLimit: 3, tests: ['chairStand30'], stepWeeks: 2,
    flags: [{ q: 'Fainting or a racing heart on standing, frequent dislocations, or very stretchy or fragile skin?', level: 'assess', why: 'Worth a doctor\'s assessment for a connective-tissue condition.' }],
    about: 'Very flexible joints with aches, clicks or a feeling of joints slipping. Slow, steady strength and control in the middle of the range is the usual approach. Progress every 2 weeks, not every week, and count next-day tiredness as a signal to hold the load.',
    evidence: 'Small trials suggest exercise helps pain and joint control in hypermobility. Exercise is the mainstay, but strong trials are missing.',
    education: ['Avoid stretching to the end of your range. Work on control in the middle of the movement.', 'If you are more tired the next day, keep the same load until that settles.'],
    phases: [
      P('Control in mid-range', 3, 'Small, controlled movements; no end-range stretching.', [['scapSetting', '3×10'], ['deadBug', '3×6'], ['gluteBridge', '3×10'], ['singleLegBalance', '3×20 s'], ['walk', 'daily']],
        [pain(3), ask('fatigueOk', 'Tiredness no worse the next day, for 1 week')]),
      P('Strength', 6, 'Slow, steady strength; progress every 2 weeks.', [['sitToStand', '3×10'], ['cableRow', '3×10'], ['wallPushUp', '3×10'], ['sidePlank', '3×15 s'], ['stepUp', '3×8']], [pain(3), psfs(6)]),
      P('Build capacity', 8, 'Heavier strength and balance; control for your sport.', [['gobletSquat', '3×8'], ['dbRow', '3×10'], ['singleLegRdl', '3×6'], ['pilSwimming', '3×10']], [pain(3), psfs(8)]),
    ] },
  { id: 'widespreadPain', name: 'Widespread pain and fatigue (fibromyalgia)', area: 'General', painLimit: 5, needsDiagnosis: true, tests: ['chairStand30'], progression: 'quota',
    flags: [{ q: 'Swollen joints, morning stiffness lasting over 30 minutes, or new muscle weakness?', level: 'assess', why: 'Worth a doctor\'s check for an inflammatory condition before starting.' }],
    about: 'Pain in many parts of the body with tiredness and poor sleep. Exercise is the best-supported approach. Progress follows a planned amount that grows slowly, not the pain on the day. Ask your doctor about group exercise, talking therapies (ACT or CBT) and other options.',
    evidence: 'EULAR 2016: exercise is the only strongly recommended therapy for fibromyalgia; the effects are modest. NICE NG193 (chronic primary pain): supervised group exercise; consider ACT or CBT; consider one course of acupuncture. Graded activity is planned by time, not by pain.',
    phases: [
      P('Find your baseline', 2, 'Find an amount you can do on a bad day, then do that every day.', [['walk', 'your baseline minutes, daily'], ['gentleMobilityFlow', '5–10 min'], ['calmBreathing', '5 min']],
        [pain(5), ask('baseline', 'Baseline amount done on 10 of the last 14 days')]),
      P('Build gradually', 8, 'Add 10% time every 1–2 weeks; add light strength twice a week.', [['walk', 'baseline plus 10% each step'], ['sitToStand', '2×8'], ['wallPushUp', '2×8'], ['bikeEasy', 'or walking in a pool, as an option']],
        [pain(5), ask('quota', 'Planned amount done on most days for 2 weeks'), psfs(5)]),
      P('Keep it going', 8, 'Aerobic activity towards 150 minutes a week as able; strength twice a week.', [['walk', '30 min'], ['gobletSquat', '2×10'], ['dbRow', '2×10']], [pain(5), psfs(7)]),
    ] },

  // ---------- After surgery or a fracture ----------
  // surgeonLed: 'always'. Phases only move when a clinician acts in clinician mode, after the surgeon's restrictions
  // have been entered. Phases with minWeeks 0 are timed by the surgeon, not by the app.
  { id: 'postAnkleFracture', name: 'After a broken ankle', area: 'Ankle & foot', flags: [...R.postOp, ...R.ankle.filter(f => f !== DVT)], painLimit: 3, postOp: true, surgeonLed: 'always', needsDate: true, tests: ['ankleDorsiflexion', 'calfRaiseEndurance'],
    clinicianFields: ['weightBearing', 'boot', 'notes'],
    about: 'For after a broken ankle, with or without an operation. Your surgeon\'s weight-bearing and boot instructions come first, and a clinician approves each phase in clinician mode.',
    evidence: 'Cochrane review (53 studies): starting weight-bearing early probably gives slightly better function, though the difference is small; wearing a removable support as instructed matters. There is not enough evidence to rank other rehab approaches.',
    phases: [
      P('Within your surgeon\'s weight-bearing limit', 0, 'Movement out of the boot only if allowed; keep the leg raised; toes and knee moving.', [['ankleAlphabet', '2× daily, only if you are allowed out of the boot'], ['quadSet', '3×10'], ['straightLegRaise', '3×10']],
        [clin('fullWB', 'Clinician confirmed full weight-bearing is allowed')]),
      P('Walking and range', 3, 'Walk without the boot; regain ankle bend.', [['calfStretch', '3×30 s'], ['kneeToWallMob', '3×10'], ['calfRaise', '3×15 two legs'], ['walk', 'build time']],
        [pain(3), sym('ankleDorsiflexion', 80, 'Ankle bend 80%+ of the other side (phone on shin, or knee-to-wall with a tape)', { sensorOnly: true, alt: 'kneeToWall' })]),
      P('Strength and balance', 4, 'Calf strength and single-leg balance.', [['singleCalf', '3×12'], ['singleLegBalance', '3×30 s'], ['stepUp', '3×10'], ['stepDown', '3×8']],
        [pain(2), sym('calfRaiseEndurance', 80, 'Calf raise reps 80%+ of the other leg'), count('slBalanceEC', 30, 'Single-leg balance with eyes closed for 30 seconds')]),
      P('Return to running and sport', 4, 'Hopping, then graded running.', [['hopDrill', '3×20 s'], ['runEasy', 'walk-run'], ['lunge', '3×10']],
        [pain(1), sym('calfRaiseEndurance', 90, 'Calf raise reps 90%+ of the other leg'), str('hopSingle', 90, 'Single hop 90%+ of your other leg (tape-measured)'), clin('boneJoined', 'Clinician confirmed the bone has joined')]),
    ] },
  { id: 'postTKR', name: 'After a knee replacement', area: 'Knee', flags: R.postOp, painLimit: 4, postOp: true, surgeonLed: 'always', needsDate: true, tests: ['kneeFlexion', 'kneeExtension', 'chairStand30'],
    clinicianFields: ['weightBearing', 'walkingAid', 'notes'],
    about: 'For after a knee replacement. Your hospital\'s exercise sheet and your surgeon\'s instructions come first, and a clinician approves each phase in clinician mode.',
    evidence: 'NICE NG157 and QS206: advice on rehab before leaving hospital; doing the exercises yourself works about as well as supervised sessions for most people, with supervised rehab for those who are struggling with daily activities. The knee-bend milestones are common protocol values.',
    phases: [
      P('First weeks: bend and straighten', 0, 'Your hospital\'s exercise sheet comes first.', [['quadSet', '10 reps hourly while awake'], ['heelSlide', '3×15'], ['straightLegRaise', '3×10'], ['kneeHangExtension', '5 min, 3× daily'], ['walk', 'with your aid, build distance']],
        [test('kneeFlexion', '>=', 90, 'Knee bends 90°+'), test('kneeExtension', '<=', 5, 'Knee straightens to within 5°'), clin('progress', 'Clinician cleared the next phase')]),
      P('Strength and walking', 6, 'Leg strength and walking further.', [['sitToStand', '3×10'], ['stepUp', '3×10 low step'], ['legExtension', '3×12'], ['bikeEasy', '15–20 min'], ['singleLegBalance', '3×20 s near support']],
        [pain(3), test('kneeFlexion', '>=', 110, 'Knee bends 110°+'), test('chairStand30', '>=', 10, '30-second sit-to-stand: 10+')]),
      P('Long-term strength', 6, 'Strength for stairs, walking and daily life.', [['legPress', '3×10'], ['gobletSquat', '3×10 to a chair'], ['stepDown', '3×8'], ['walk', '30 min']], [pain(2), psfs(8)]),
    ] },
  { id: 'postTHR', name: 'After a hip replacement', area: 'Hip', flags: R.postOp, painLimit: 4, postOp: true, surgeonLed: 'always', needsDate: true, tests: ['chairStand30'],
    clinicianFields: ['precautions', 'weightBearing', 'walkingAid', 'notes'],
    about: 'For after a hip replacement. Your surgical team sets your hip precautions (for example, how far you may bend the hip or whether you may cross your legs). Those come first, and a clinician approves each phase in clinician mode.',
    evidence: 'NICE NG157 and QS206: advice on rehab before leaving hospital; doing the exercises yourself works about as well as supervised sessions for most people; hip precautions are set by the surgical team. No hip-angle targets are used here.',
    phases: [
      P('First weeks: walking and gentle strength', 0, 'Your hospital\'s exercise sheet and hip precautions come first.', [['quadSet', '10 reps hourly while awake'], ['gluteBridge', '3×10, only if allowed'], ['isoHipAbd', '5×20 s gentle'], ['walk', 'with your aid, build distance']],
        [clin('progress', 'Clinician cleared the next phase')]),
      P('Strength and walking', 6, 'Hip and leg strength, within your precautions.', [['sitToStand', '3×10 from a high chair'], ['stepUp', '3×10 low step'], ['bandedWalk', '3×10 steps each way'], ['singleLegBalance', '3×20 s near support'], ['bikeEasy', '15–20 min, high seat, only if allowed']],
        [pain(3), test('chairStand30', '>=', 10, '30-second sit-to-stand: 10+'), count('slBalance', 10, 'Single-leg balance for 10 seconds on the operated leg')]),
      P('Long-term strength', 6, 'Strength for stairs, walking and daily life.', [['legPress', '3×10, within your precautions'], ['stepDown', '3×8'], ['hipThrust', '3×10'], ['walk', '30 min']], [pain(2), psfs(8)]),
    ] },
  { id: 'postCuffRepair', name: 'After rotator cuff repair', area: 'Shoulder', flags: [...R.postOp, ...R.shoulder], painLimit: 4, postOp: true, surgeonLed: 'always', needsDate: true, tests: ['shoulderFlexion', 'shoulderAbduction'],
    clinicianFields: ['tearSize', 'slingWeeks', 'passiveStartWeek', 'activeStartWeek', 'resistedStartWeek', 'notes'],
    about: 'For after a rotator cuff repair. Your surgeon decides when the sling comes off and when passive, active and resisted movement start, based on the size of the tear. The app never sets those dates: a clinician moves each phase in clinician mode.',
    evidence: 'Starting passive movement early (within 3 weeks) improved movement with no overall difference in re-tears (2023 pooled analysis), but may raise the re-tear risk in large tears. So the surgeon sets the start of each stage.',
    education: [SHOULDER_RAISE_PAIN], stopIf: SHOULDER_RAISE_STOP,
    phases: [
      P('Protected (passive only)', 0, 'Sling as told; passive movement only if your surgeon allows it.', [['pendulum', 'only as prescribed'], ['elbowWristHandAROM', '3×10']], [clin('activeStart', 'Clinician started active movement')]),
      P('Active movement', 0, 'Moving the arm under its own power, with no added resistance.', [['tableSlide', '2×10'], ['wallSlide', '2×10'], ['scapSetting', '3×10'], ['isoER', '5×10 s gentle'], [RAISE_FWD, '2×10, no weight, only as high as your surgeon allows']], [pain(3), clin('resistStart', 'Clinician started resistance work')]),
      P('Strength', 8, 'Light, progressive cuff and shoulder-blade strength.', [['bandER', '3×15'], ['bandIR', '3×15'], ['lateralRaise', '3×12 light'], ['cableRow', '3×12'], [RAISE_SIDE, '2×10, no weight, then light']],
        [pain(3), sym('shoulderFlexion', 85, 'Forward raise 85%+ of your other arm (phone on arm)', SENSOR)]),
      P('Full function', 8, 'Strength for overhead and daily use.', [['dbShoulderPress', '3×10'], ['facePull', '3×15'], ['inclinePushUp', '3×10']],
        [pain(2), str('dyn_shoulderER', 85, 'Outward-rotation strength 85%+ of your other arm, measured by a clinician with a dynamometer'), psfs(8)]),
    ] },
  { id: 'postMeniscusRepair', name: 'After meniscus repair', area: 'Knee', flags: [...R.postOp, ...R.knee.filter(f => f !== DVT)], painLimit: 3, postOp: true, surgeonLed: 'always', needsDate: true, tests: ['kneeFlexion', 'kneeExtension'],
    clinicianFields: ['weightBearing', 'flexionLimitDeg', 'deepSquatFromWeek', 'pivotFromWeek', 'notes'],
    about: 'For after a meniscus repair (stitches, not a trim). Your surgeon sets how much weight you can put through the leg, how far the knee may bend, and when deep squats and twisting sport can start. A clinician moves each phase in clinician mode.',
    evidence: 'There is no agreed best protocol. Faster protocols did not show more failures for stable repairs, but unstable or complex tears need more caution, so limits come from the surgeon.',
    phases: [
      P('Protect the repair', 0, 'Brace and weight-bearing as told; bend no further than your surgeon\'s limit.', [['quadSet', '5×10'], ['straightLegRaise', '3×10'], ['heelSlide', '3×15, only to your limit']], [clin('limitsLifted', 'Clinician lifted the range and weight limits')]),
      P('Strength', 6, 'No loaded squats past 90° until your surgeon allows it.', [['legPress', '3×10 to 70–90°'], ['stepUp', '3×10'], ['singleLegBridge', '3×10'], ['bikeEasy', '20 min']], [pain(2), quad(80)]),
      P('Running and pivoting', 6, 'Running first; twisting and cutting only from your surgeon\'s date.', [['gobletSquat', '3×10, full depth only if allowed'], ['hopDrill', '3×20 s'], ['runEasy', 'graded'], ['cuttingDrill', 'only from the week your surgeon allows']],
        [pain(1), quad(90), str('hopSingle', 90, 'Single hop 90%+ of your other leg (tape-measured)'), clin('pivotClear', 'Clinician cleared pivoting sport')]),
    ] },
];

// What a person must know before starting is also added to the "about" text, so it shows wherever the programme is described.
for (const c of CONDITIONS) c.about = [c.about, c.preStart, c.safetyNet, c.referral].filter(Boolean).join(' ');

// Kept so programmes started before the 2026-11-29 split still open. Not offered for new programmes:
// hip and knee osteoarthritis are now 'hipOA' and 'kneeOA'.
// Joint-condition programmes (js/rheum.js, 2026-12-10): the OA class, rheumatoid arthritis and axial
// spondyloarthritis. They are ordinary conditions here; rheum.js names the red-flag sets they need.
const FLAG_SETS = { knee: R.knee, hipNoDvt: R.hip.filter(f => f !== DVT), oaAge: [OA_AGE], wrist: R.wrist,
  // Axial spondyloarthritis is already diagnosed, so the "worth a check for inflammatory back pain" question is left out.
  spineEmergency: R.spine.filter(f => f.level !== 'assess') };
CONDITIONS.push(...RHEUM_CONDITIONS.map(c => ({ ...c, flags: [...(c.flags || []), ...(c.flagSets || []).flatMap(k => FLAG_SETS[k])] })));

const LEGACY = [
  { id: 'oa', name: 'Hip or knee osteoarthritis', area: 'Knee', flags: [...R.knee, ...R.hip.filter(f => f !== DVT)], painLimit: 4, tests: ['chairStand30', 'kneeFlexion'], legacy: true, replacedBy: ['kneeOA', 'hipOA'],
    about: 'Joint changes that are very common with age. Pain doesn\'t always mean more damage. Guidelines recommend strengthening and staying active first.',
    evidence: 'NICE NG226 (2022): therapeutic exercise and weight management first-line. Arthroscopic washout is not recommended for osteoarthritis. The 2019 American College of Rheumatology/Arthritis Foundation guideline (Kolasinski et al., Arthritis Care Res 2020) strongly recommends exercise, and weight loss where relevant, for hip and knee osteoarthritis.',
    phases: [
      P('Get moving', 2, 'Build confidence and daily activity.', [['sitToStand', '3×10'], ['gluteBridge', '3×12'], ['quadSet', '3×10'], ['walk', '20–30 min daily']], [pain(4), psfs(5)]),
      P('Build strength', 4, 'Progressive leg strength.', [['sitToStand', '3×12 slower'], ['stepUp', '3×10'], ['legExtension', '3×12'], ['legPress', '3×10'], ['singleLegBalance', '3×30 s']], [pain(4), test('chairStand30', '>=', 12, '30-second sit-to-stand: 12+ or better than your baseline'), psfs(7)]),
      P('Keep it strong', 4, 'Long-term strength habit (2–3×/week, for life).', [['gobletSquat', '3×10'], ['reverseLunge', '3×8'], ['rdl', '3×10'], ['calfRaise', '3×15']], [pain(3), psfs(8)]),
    ] },
];

// ---------------- Programmes from the camera movement check ----------------
// For people who don't know what's wrong. They target what was MEASURED (range, side-to-side difference,
// strength), never a diagnosis, and a physio can switch the person to a named programme once confirmed.
const CHECK_ABOUT = part => `Built from your movement check. It works on what was measured in your ${part}, not on a diagnosis. If a physio or doctor confirms what it is, they can switch you to that programme.`;
CONDITIONS.push(
  { id: 'kneeCheck', general: true, name: 'Knee pain (movement check)', area: 'Knee', flags: R.knee, painLimit: 3, tests: ['kneeFlexion', 'kneeExtension', 'chairStand30'],
    about: CHECK_ABOUT('knee'),
    evidence: 'Exercise is the first approach in guidelines for common causes of knee pain (NICE NG226 for osteoarthritis; Crossley et al., BJSM 2016 for pain at the front of the knee). Your goals come from your own measurements.',
    phases: [
      P('Settle and get it moving', 2, 'Calm it down and move it more.', [['quadSet', '3×10'], ['heelSlide', '3×15'], ['gluteBridge', '3×12'], ['walk', '10–30 min daily']], [pain(3), psfs(5)]),
      P('Strength and control', 3, 'Leg strength and knee control.', [['sitToStand', '3×10'], ['stepUp', '3×10'], ['wallSit', '4×30 s'], ['singleLegBalance', '3×30 s'], ['clamshell', '3×15']], [pain(3), psfs(7)]),
      P('Back to full activity', 3, 'Single-leg strength for daily life and sport.', [['gobletSquat', '3×10'], ['reverseLunge', '3×8'], ['stepDown', '3×8'], ['singleLegRdl', '3×8']], [pain(2), psfs(9)]),
    ] },
  { id: 'shoulderCheck', general: true, name: 'Shoulder pain (movement check)', area: 'Shoulder', flags: R.shoulder, painLimit: 3, tests: ['shoulderFlexion', 'shoulderAbduction', 'shoulderER', 'shoulderIR'],
    about: CHECK_ABOUT('shoulder'),
    evidence: 'Exercise is a common first approach for shoulder pain without a recent injury. A physio can confirm the cause. Your goals come from your own measurements.',
    education: [SHOULDER_RAISE_PAIN], stopIf: SHOULDER_RAISE_STOP,
    phases: [
      P('Settle and keep moving', 2, 'Keep the movement you have without flaring it.', [['pendulum', '1–2 min'], ['isoER', '5×30 s'], ['tableSlide', '2×10'], ['walk', 'daily']], [pain(3), psfs(5)]),
      P('Strength', 3, 'Rotator cuff and shoulder blade strength.', [['bandER', '3×15'], ['wallSlide', '3×10'], ['cableRow', '3×12'], ['lateralRaise', '3×12 light'], [RAISE_FWD, '3×10, as high as is comfortable']], [pain(3), psfs(7)]),
      P('Overhead and full use', 3, 'Pressing and full use of the arm.', [['dbShoulderPress', '3×10'], ['facePull', '3×15'], ['pushUp', '3×10'], [RAISE_SIDE, '3×10']], [pain(2), psfs(9)]),
    ] },
  { id: 'ankleCheck', general: true, name: 'Ankle or foot pain (movement check)', area: 'Ankle & foot', flags: R.ankle, painLimit: 3, tests: ['ankleDorsiflexion'],
    about: CHECK_ABOUT('ankle'),
    evidence: 'Early movement, calf strength and balance training are the usual first steps for ankle problems (Hupperets, BMJ 2009, for balance training after a sprain). Your goals come from your own measurements.',
    phases: [
      P('Settle and move', 1, 'Regain movement and walk as able.', [['ankleAlphabet', '2× daily'], ['calfStretch', '3×30 s'], ['calfRaise', '3×15 two legs'], ['walk', 'as able']], [pain(3), psfs(5)]),
      P('Balance and strength', 2, 'Single-leg balance and calf strength.', [['singleLegBalance', '3×30 s'], ['singleCalf', '3×12'], ['stepUp', '3×10'], ['bandedWalk', '3×10 each way']], [pain(2), psfs(7)]),
      P('Hops and full activity', 2, 'Hopping and sport movements.', [['hopDrill', '3×20 s'], ['lunge', '3×10'], ['singleCalf', '3×15 weighted']], [pain(1), psfs(9)]),
    ] },
  { id: 'hipCheck', general: true, name: 'Hip pain (movement check)', area: 'Hip', flags: R.hip, painLimit: 3, tests: ['chairStand30'],
    about: CHECK_ABOUT('hip'),
    evidence: 'Exercise is the first approach in guidelines for common causes of hip pain (NICE NG226 for osteoarthritis; LEAP trial, BMJ 2018, for pain on the side of the hip). Your goals come from your own measurements.',
    phases: [
      P('Settle and activate', 2, 'Gentle hip strength and daily walking.', [['gluteBridge', '3×12'], ['isoHipAbd', '5×30 s'], ['walk', 'daily']], [pain(3), psfs(5)]),
      P('Strength', 3, 'Progressive hip strength in standing.', [['sitToStand', '3×10'], ['stepUp', '3×10'], ['bandedWalk', '3×10 steps each way'], ['clamshell', '3×15']], [pain(3), psfs(7)]),
      P('Full function', 3, 'Single-leg strength.', [['bulgarian', '3×8'], ['singleLegRdl', '3×8'], ['gobletSquat', '3×10']], [pain(2), psfs(9)]),
    ] },
);

/** Camera movement check per body area: about 1–2 minutes of recording. Empty = no reliable camera test. */
const SCREENS = {
  Knee: [['kneeFlexion', 'L'], ['kneeFlexion', 'R'], ['kneeExtension', 'L'], ['kneeExtension', 'R'], ['chairStand30']],
  Shoulder: [['shoulderAbduction'], ['shoulderFlexion', 'L'], ['shoulderFlexion', 'R']],
  'Lower back': [['trunkFlexion'], ['trunkExtension']],
  'Ankle & foot': [['ankleDorsiflexion', 'L'], ['ankleDorsiflexion', 'R']],
  Hip: [['chairStand30']],
  // No reliable camera check yet for these areas: the person picks a programme or sees a physio first.
  'Upper back': [], 'Wrist & hand': [], Pelvis: [], General: [],
};
/**
 * ONE answer to "is this camera recording a result?" (Injury & Recovery brief, section 05, 25 Dec 2026).
 * Reproduced: finishRom in js/app.js took a number when the recording check had failed (q.ok false at 50/100) because
 * it only refused scores under 40. Now: the recording check must pass, both grades must be good, the side seen must
 * be the side stated (one-sided tests), and a two-sided test needs both sides from the same take. False means "record
 * it again": never pain, never "unable", never a low reading. A true zero (a fully straight knee) is a result.
 * run: { romId, side }. def: the ROM_TESTS entry. q: assessQuality output. r: runRomTest output.
 */
export const cameraCaptureOK = (run, def, q, r) => captureQuality({ definition: def, limb: run?.side || null, result: r, recording: q }).state === 'estimate';
export const cameraCaptureWhy = (run, def, q, r) => captureQuality({ definition: def, limb: run?.side || null, result: r, recording: q }).reason;
export const screenQueue = area => (SCREENS[area] || []).map(([test, side]) => ({ test, side: side || null }));
export const screenConditionFor = area => ({ Knee: 'kneeCheck', Shoulder: 'shoulderCheck', 'Lower back': 'lbp', 'Upper back': 'thoracic', Neck: 'neck', 'Ankle & foot': 'ankleCheck', Hip: 'hipCheck' })[area] || null;

// How each measurement is described and judged. target = typical full range; baseline = recorded, not judged.
const META = {
  kneeFlexion: { part: 'knee', verb: 'bend', higher: true, target: 130, norm: 'about 130–140° is typical' },
  kneeExtension: { part: 'knee', verb: 'straightening', higher: false, target: 3, norm: 'fully straight is 0°' },
  shoulderFlexion: { part: 'shoulder', verb: 'forward raise', higher: true, target: 160, norm: '160–180° is typical' },
  shoulderAbduction: { part: 'shoulder', verb: 'side raise', higher: true, target: 160, norm: '160–180° is typical' },
  ankleDorsiflexion: { part: 'ankle', verb: 'bend', higher: true, target: null, norm: 'compare sides' },
  trunkExtension: { part: 'back', verb: 'backward bend', higher: true, target: 20, norm: 'about 20–30° is typical' },
  trunkFlexion: { baseline: 'forward bend', unit: '°' },
  hipFlexion: { part: 'hip', verb: 'forward lift', higher: true, target: null, norm: 'compare sides' },
  hipExtension: { part: 'hip', verb: 'backward reach', higher: true, target: null, norm: 'compare sides' },
  chairStand30: { baseline: 'sit-to-stands in 30 seconds', unit: '' },
};
const SIDE = { L: 'left', R: 'right' };
const cap = s => s[0].toUpperCase() + s.slice(1);

/**
 * Turn movement-check results into plain findings. Each deficit carries a goal (criterion) for the
 * affected side. Findings describe what was measured; they never name a condition.
 */
export function screenFindings(results) {
  const by = {};
  for (const r of results) {
    const m = (by[r.test] ||= {});
    for (const s of ['L', 'R']) { const v = sideValue(r, s); if (v != null) m[s] = v; }
    if (!r.side && r.value != null && r.L == null && r.R == null) m.value = r.value;
  }
  const out = [];
  // A movement the person couldn't do is information too, not a failed recording.
  for (const r of results.filter(x => x.skipped)) {
    const name = (TEST_NAMES[r.test] || [r.test])[0], where = r.side ? ` (${SIDE[r.side]})` : '';
    out.push({ test: r.test, side: r.side || null, skipped: true, reason: r.reason || 'cant', criterion: null,
      // 25 Dec 2026 (Injury & Recovery brief): a camera or space problem is its own event. It is not pain and not "unable".
      text: r.reason === 'pain' ? `${name}${where}: too painful to do. Worth showing a physio.` : r.reason === 'tech' ? `${name}${where}: not measured (camera or space). It stays unknown, so that part of your plan stays cautious.` : `${name}${where}: couldn't get into position or do the movement. You'll retry it as you improve.` });
  }
  for (const [test, v] of Object.entries(by)) {
    const k = META[test]; if (!k) continue;
    if (k.baseline) { const val = v.value ?? v.L ?? v.R; if (val != null) out.push({ test, text: `Baseline ${k.baseline}: ${val}${k.unit}. You'll retest this.`, criterion: null }); continue; }
    const deg = x => `${Math.round(x)}°`;
    if (v.L != null && v.R != null) {
      const [worse, better] = k.higher ? (v.L <= v.R ? ['L', 'R'] : ['R', 'L']) : (v.L >= v.R ? ['L', 'R'] : ['R', 'L']);
      const W = cap(SIDE[worse]);
      if (k.higher && v[worse] / v[better] < 0.9) {
        out.push({ test, side: worse, text: `${W} ${k.part} ${k.verb}: about ${deg(v[worse])}, less than your ${SIDE[better]} (about ${deg(v[better])}).`,
          criterion: { type: 'lsi', test, min: 90, side: worse, label: `${W} ${k.part} ${k.verb} within 10% of your ${SIDE[better]}` } });
      } else if (!k.higher && v[worse] - v[better] >= 5) {
        out.push({ test, side: worse, text: `${W} ${k.part} stops about ${deg(v[worse])} short of straight; your ${SIDE[better]} gets to within about ${deg(v[better])}.`,
          criterion: { type: 'test', test, op: '<=', v: Math.max(3, Math.round(v[better]) + 2), side: worse, label: `${W} ${k.part} straightens to within ${Math.max(3, Math.round(v[better]) + 2)}°` } });
      } else if (k.target != null && (k.higher ? Math.max(v.L, v.R) < k.target : Math.min(v.L, v.R) > k.target)) {
        out.push({ test, side: 'both', text: `Both ${k.part}s are short of the typical range (about ${deg(v.L)} left, ${deg(v.R)} right; ${k.norm}).`,
          criterion: { type: 'test', test, op: k.higher ? '>=' : '<=', v: k.target, side: 'both', label: `Both ${k.part}s ${k.verb} ${k.higher ? `${k.target}°+` : `within ${k.target}°`}` } });
      } else out.push({ test, text: `${cap(k.part)} ${k.verb}: ${deg(v.L)} left, ${deg(v.R)} right. Even, and within range.`, criterion: null });
    } else {
      const s = v.L != null ? 'L' : v.R != null ? 'R' : null, val = s ? v[s] : v.value;
      if (val == null) continue;
      const short = k.target != null && (k.higher ? val < k.target : val > k.target);
      const who = s ? `${cap(SIDE[s])} ${k.part}` : `Your ${k.part}`;
      out.push({ test, side: s || 'both', text: `${who} ${k.verb}: about ${deg(val)}${short ? ` (${k.norm})` : ', within the typical range'}.`,
        criterion: short ? { type: 'test', test, op: k.higher ? '>=' : '<=', v: k.target, side: s || 'both', label: `${who} ${k.verb} ${k.higher ? `${k.target}°+` : `within ${k.target}°`}` } : null });
    }
  }
  return out;
}

/**
 * How the movement check changes the start. Anything not done → gentle start. A test too painful to do, or 2+
 * tests not done → advise a physio assessment (the programme can still start gently in phase 1).
 */
export function screenAdjust(results) {
  // 25 Dec 2026 (Injury & Recovery brief): a technical skip (reason 'tech': camera or space) keeps the start gentle
  // because that movement is unknown, but it is never counted as a movement the person could not do.
  const all = results.filter(r => r.skipped), tech = all.filter(r => r.reason === 'tech'), skipped = all.filter(r => r.reason !== 'tech'), pain = skipped.filter(r => r.reason === 'pain');
  const reasons = [];
  if (pain.length) reasons.push(`${pain.length} movement${pain.length > 1 ? 's were' : ' was'} too painful to do.`);
  if (skipped.length - pain.length) reasons.push(`${skipped.length - pain.length} movement${skipped.length - pain.length > 1 ? 's' : ''} couldn't be done.`);
  if (tech.length) reasons.push(`${tech.length} movement${tech.length > 1 ? 's were' : ' was'} not measured, so ${tech.length > 1 ? 'they stay' : 'it stays'} unknown.`);
  return { gentle: all.length > 0, physioAdvised: pain.length >= 1 || skipped.length >= 2, reasons };
}

/** The side the deficits are on, when they all point to one side. */
export function affectedSide(findings) {
  const sides = new Set(findings.filter(f => f.criterion && (f.side === 'L' || f.side === 'R')).map(f => f.side));
  return sides.size === 1 ? [...sides][0] : null;
}

/** Measured goals become extra checks at the end of the strength phase (phase 2), before full activity. */
export const screenCriteria = findings => ({ 1: findings.filter(f => f.criterion).map(f => f.criterion) });

export const AREAS = ['Lower back', 'Upper back', 'Neck', 'Shoulder', 'Elbow', 'Wrist & hand', 'Hip', 'Pelvis', 'Knee', 'Thigh', 'Ankle & foot', 'Shin', 'General'];
// COND also holds retired programmes (LEGACY) so plans started before a split still open.
export const COND = Object.fromEntries([...CONDITIONS, ...LEGACY].map(c => [c.id, c]));
/** Which body region a plan covers (21 Dec 2026, QK 4.7 brief B1-5): leg (a lower-limb area: the single-leg squat
 *  knee test and the leg illustration belong to it) and knee (knee bend readings and the knee motion illustration).
 *  A shoulder, neck or back plan has neither, so no knee control, reading or recording is shown or saved on it. */
export const regionOf = cond => { const a = String(cond?.area || ''); return Object.freeze({ area: a, leg: /Thigh|Knee|Hip|Shin|Ankle/.test(a), knee: /Knee|Thigh/.test(a) }); };

// ---------------- Progress logic ----------------
/**
 * Evaluate a phase's criteria against the plan's data. Returns [{label, met, detail}] and allMet.
 * plan: { startedAt, phaseStartedAt, checkins:[{at,during,after,nextMorning}], tests:[{at,test,side,value,L,R}],
 *         psfs:[{at, score}], kneeTests:[{at, L, R}], injured: 'L'|'R'|null }
 */
const DAY = 864e5;
const dayKey = at => { const d = new Date(at); return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`; };

/**
 * One record per calendar day: the WORST pain of that day, and its next-morning answer if any was given.
 * Several check-ins on one day count once, so tapping "check in" three times can't pass a 3-session rule.
 */
export function checkinDays(checkins = [], since = 0) {
  const by = new Map();
  for (const k of checkins || []) {
    // 27 Dec 2026 (safety brief, phase 1C): a deleted record, a symptom note, or a check-in with no "during" answer is not
    // a session day. A missing answer used to be read as pain 0.
    if (voidRow(k) || k.symptomOnly === true || !Number.isFinite(k.during) || k.at < since) continue;
    const key = dayKey(k.at), d = by.get(key);
    if (!d) { by.set(key, { ...k }); continue; }
    d.at = Math.max(d.at, k.at);
    d.during = Math.max(d.during, k.during);
    if (k.after != null) d.after = Math.max(d.after ?? 0, k.after);
    if (k.nextMorning != null) d.nextMorning = Math.max(d.nextMorning ?? 0, k.nextMorning);
  }
  return [...by.values()].sort((a, b) => a.at - b.at);
}

/** A side's value from a test record: an L/R pair, or a single-side result. */
const sideValue = (t, s) => (t[s] != null ? t[s] : t.side === s ? t.value : null);

/**
 * The value that decides a "test" criterion.
 * Injured side known: only that side's results count (the healthy side can't pass it for you).
 * Both sides or not a limb: the worse of the latest left, right and no-side results.
 */
function criterionValue(tests, testId, injured, op) {
  // 31 Dec 2026: while the camera and the phone on the limb disagree, the most cautious reading counts (js/two-check.js).
  const mine = [...settled(tests, testId, op)].reverse().filter(t => t.test === testId), none = { value: null, method: 'camera' };
  if (injured) { const t = mine.find(x => sideValue(x, injured) != null); return t ? { value: sideValue(t, injured), method: t.method || 'camera' } : none; }
  const vals = [
    mine.find(x => sideValue(x, 'L') != null), mine.find(x => sideValue(x, 'R') != null), mine.find(x => !x.side && x.value != null),
  ].map((t, i) => (t ? { value: i === 0 ? sideValue(t, 'L') : i === 1 ? sideValue(t, 'R') : t.value, method: t.method || 'camera' } : null)).filter(v => v && v.value != null);
  if (!vals.length) return none;
  return vals.reduce((a, b) => ((op === '>=' ? b.value < a.value : b.value > a.value) ? b : a));
}

/** Two flare-up (red) sessions in a row in this phase: stop progressing and get a physio to review the plan. */
export function needsReview(cond, plan) {
  const days = checkinDays(plan.checkins, plan.phaseStartedAt || 0).slice(-2);
  const limit = plan.painLimit ?? cond.painLimit;
  return days.length === 2 && days.every(k => painLight({ ...k, usualMorning: plan.usualMorning ?? null }, limit, { quota: isQuota(cond, plan) }).light === 'red');
}

/** Quota (planned-activity) progression: always for some programmes, and for back, neck and upper-back pain lasting over 3 months. */
export const isQuota = (cond, plan = {}) => cond?.progression === 'quota' || (!!cond?.quotaOk && (plan.progression === 'quota' || plan.consult?.duration === 'persistent'));
/** After surgery or a fracture, the surgeon's plan sets the phases. 'always' = the programme is only for after surgery. */
// ---------------- Test gates ----------------
// Some movement and strength checks load a healing joint hard (a maximum hop, a maximum knee bend, a straight-arm
// raise). They stay hidden until the phase and the time since surgery or injury allow them. Source: the rehab
// evidence review of 2026-12-04 (docs/rehab-evidence/), checked against published post-operative protocols
// (HSS, MOON, Mass General Brigham, Aspetar). Working values for clinician review, not a substitute for the
// surgeon's own limits. minPhase is 0-based (0 = the first phase).
const HOPS = ['hop', 'hopSingle', 'hopTriple', 'hopCrossover', 'hopTimed6m', 'sideHop', 'figure8Hop'];
const gate = (ids, g) => Object.fromEntries(ids.map(id => [id, g]));
export const TEST_GATES = {
  acl: { ...gate(HOPS, { minPhase: 2, minWeeks: 12 }), landingFPPA: { minPhase: 2, minWeeks: 12 } },
  pcl: { ...gate(HOPS, { minPhase: 2, minWeeks: 16 }), kneeFlexion: { minPhase: 1, minWeeks: 6 } },
  postMeniscusRepair: { ...gate(HOPS, { minWeeks: 20 }), kneeFlexion: { minWeeks: 6 } }, // HSS meniscus repair protocol: hop tests in phase 4, week 21+ (2026-12-17)
  postTKR: gate(['chairStand30', 'slSitToStand', 'stepDown30', ...HOPS], { minWeeks: 6 }),
  postTHR: gate(['chairStand30', 'slSitToStand', 'stepDown30', ...HOPS], { minWeeks: 6 }),
  postCuffRepair: { shoulderFlexion: { minWeeks: 6 }, shoulderAbduction: { minWeeks: 6 }, armHold: { minWeeks: 12 } },
  postAnkleFracture: { ...gate(['ankleDorsiflexion', 'kneeToWall', 'calfRaiseEndurance', 'calfRaiseCount', 'slBalance', 'slBalanceEC', 'starReach'], { minPhase: 1, minWeeks: 8 }), ...gate(HOPS, { minPhase: 2, minWeeks: 16 }) },
  shoulderInstability: { shoulderAbduction: { minPhase: 1 }, armHold: { minPhase: 1 } },
  acJoint: { shoulderFlexion: { minPhase: 1 }, shoulderAbduction: { minPhase: 1 }, armHold: { minPhase: 1 } },
  calfStrain: { calfRaiseEndurance: { minPhase: 1 }, calfRaiseCount: { minPhase: 1 } },
  achilles: gate(HOPS, { minPhase: 2 }),
  achillesInsertional: gate(HOPS, { minPhase: 2 }),
  ankleSprain: gate(HOPS, { minPhase: 2 }), // JOSPT 2021 / PAASS: hop tests in the last phase only (2026-12-17)
  mcl: gate(HOPS, { minPhase: 2, minWeeks: 3 }), // grade I-II return roughly 1-4 / 3-8 weeks; no hop test before 3 weeks [J]
};
/**
 * Can this check be offered now? { ok, why?, cap? }. cap = the surgeon's knee-bend limit in degrees, shown as "stop at".
 * Any hop after surgery waits at least 12 weeks even where no gate is listed.
 */
export function testGate(cond, testId, plan = {}, now = Date.now()) {
  if (!cond) return { ok: true };
  // 26 Dec 2026 (audit M04): a hop or landing check is impact too, in every phase.
  if (plan.noImpact && (HOPS.includes(testId) || testId === 'landingFPPA')) return { ok: false, why: 'Not for now: this check has a hop or a landing in it, and impact is left out of your plan.' };
  let g = TEST_GATES[cond.id]?.[testId];
  if (!g && cond.postOp && HOPS.includes(testId) && (plan.surgeryAt != null || cond.surgeonLed === 'always')) g = { minWeeks: 12 };
  const cap = testId === 'kneeFlexion' ? plan.restrictions?.fields?.flexionLimitDeg : undefined;
  if (!g) return { ok: true, ...(cap ? { cap } : {}) };
  const from = plan.surgeryAt ?? plan.injuryAt ?? plan.startedAt ?? now, weeks = (now - from) / (7 * DAY), phase = plan.phase || 0;
  const needPhase = g.minPhase != null && phase < g.minPhase, needWeeks = g.minWeeks != null && weeks < g.minWeeks;
  if (!needPhase && !needWeeks) return { ok: true, ...(cap ? { cap } : {}) };
  const when = [needPhase ? `phase ${g.minPhase + 1}` : '', needWeeks ? `${g.minWeeks} weeks after ${plan.surgeryAt != null ? 'surgery' : plan.injuryAt != null ? 'the injury' : 'you started'}` : ''].filter(Boolean).join(' and ');
  return { ok: false, why: `Not yet: this check loads the joint hard. It opens at ${when}, or earlier only if your surgeon or physio clears it.` };
}

export const isSurgeonLed = (cond, plan = {}) => cond?.surgeonLed === 'always' || (!!cond?.surgeonLed && (!!plan.postOp || plan.surgeryAt != null));

/** Latest reading per side of a strength-channel check. dyn_* checks only count readings a clinician entered. */
function strengthSides(rows = [], id) {
  const r = rows.filter(x => x.test === id && (!id.startsWith('dyn_') || x.method === 'dynamometer'));
  const rev = [...r].reverse(), pick = s => rev.find(x => x[s] != null)?.[s] ?? null;
  const one = x => x.L ?? x.R ?? x.value ?? null;
  return { L: pick('L'), R: pick('R'), any: rev.map(one).find(v => v != null) ?? null, series: r.map(one).filter(v => v != null) };
}
const checkName = id => STRENGTH_TESTS[id]?.name || (id.startsWith('dyn_') ? `Dynamometer: ${DYNAMOMETER_GROUPS[id.slice(4)] || id.slice(4)}` : id);
const unitOf = id => { const u = STRENGTH_TESTS[id]?.unit ?? (id.startsWith('dyn_') ? 'kg' : ''); return u ? (u.startsWith('/') || u === '%' ? u : ' ' + u) : ''; };
const METHODS_MEASURED = ['sensor', 'tape', 'clinician']; // readings that count where camera readings don't
const SELF_CHECK_FRESH_DAYS = 14;

/** This week's and last week's average next-morning score. rising = more than 1 point higher this week (Silbernagel). */
export function morningTrend(plan, now = Date.now()) {
  const days = checkinDays(plan.checkins || []).filter(d => d.nextMorning != null);
  const avg = a => (a.length ? a.reduce((s, d) => s + d.nextMorning, 0) / a.length : null);
  const thisWeek = days.filter(d => now - d.at <= 7 * DAY), lastWeek = days.filter(d => now - d.at > 7 * DAY && now - d.at <= 14 * DAY);
  const a = avg(thisWeek), b = avg(lastWeek), r1 = v => (v == null ? null : Math.round(v * 10) / 10);
  return { thisWeek: r1(a), lastWeek: r1(b), rising: thisWeek.length >= 2 && lastWeek.length >= 2 && a > b + 1 };
}

/**
 * A joint-angle reading typed in, not measured by the app (comparison doc 2026-12-06, gap #10): the patient's own
 * entry ('entered', counts where camera readings count) or the clinician's goniometer ('clinician', counts everywhere,
 * including the gates where camera readings don't). Stored with who entered it and logged.
 */
export function recordReading(plan, { test, value, side = null, method = 'entered', by = null, name = null }, now = Date.now()) {
  if (!test) throw new Error('Pick a measurement.');
  const v = typeof value === 'string' && !value.trim() ? NaN : +value;
  if (!Number.isFinite(v) || v < -30 || v > 200) throw new Error('Enter the angle in degrees (−30 to 200).');
  if (side && !['L', 'R'].includes(side)) throw new Error('Pick left or right.');
  const m = method === 'clinician' ? 'clinician' : 'entered';
  const who = by && typeof by === 'object' ? by : { name: by || 'Clinician', role: 'clinician' };
  const rec = { at: now, test, side: side || null, value: Math.round(v), method: m, ...(m === 'clinician' ? { by: who.name } : {}) };
  (plan.tests ||= []).push(rec);
  const where = `${name || test}${side ? ` (${side === 'L' ? 'left' : 'right'})` : ''}: ${rec.value}°`;
  if (m === 'clinician') logBy(plan, who, `goniometer reading, ${where}.`, now);
  else (plan.notes ||= []).push({ at: now, text: `Reading entered by the patient, ${where}. Not measured by the app.` });
  return rec;
}

/** Relative checks (one side against the other) say nothing about how strong either side is. True when a last phase has
 *  one and nothing beside it that measures function itself or asks a clinician. A yes/no answer is not a measurement. */
const RELATIVE = ['strength', 'lsi'], ABSOLUTE = ['psfs', 'count', 'test', 'kneeTest', 'clinician'];
const symmetryOnly = (cond, i) => i === cond.phases.length - 1 && cond.phases[i].criteria.some(k => RELATIVE.includes(k.type) && !k.advisory) && !cond.phases[i].criteria.some(k => ABSOLUTE.includes(k.type) && !k.advisory);

export function evaluatePhase(cond, phaseIdx, stored, now = Date.now()) {
  // 27 Dec 2026 (safety brief, phase 1A): every check reads this episode's own readings, by date (js/ir-safety.js). In the
  // last phase, which decides finishing, a measurement must also be from the last 6 weeks [J, for the physiotherapist].
  const whole = currentPlan(stored, now), plan = phaseIdx === cond.phases.length - 1 ? currentPlan(stored, now, EVIDENCE_FRESH_DAYS) : whole;
  const phase = cond.phases[phaseIdx], out = [];
  const since = plan.phaseStartedAt || plan.startedAt;
  const weeks = (now - since) / (7 * DAY);
  // minWeeks 0 = the surgeon's dates drive this phase, so the app shows no time check.
  if (phase.minWeeks > 0) out.push({ label: `At least ${phase.minWeeks} week${phase.minWeeks > 1 ? 's' : ''} in this phase`, met: weeks >= phase.minWeeks, detail: `${Math.floor(weeks * 7)} days so far` });
  const recent = checkinDays(plan.checkins, plan.phaseStartedAt || 0).slice(-3);
  const allTests = plan.tests || [], quota = isQuota(cond, plan);
  // One flare-up response still open (js/ir-safety.js unresolvedRed). It holds the phase on its own line below, and the
  // pain check says so too: it used to be ticked beside pain of 9/10 after the session (QA-025).
  const redLimit = plan.painLimit ?? cond.painLimit;
  const red = unresolvedRed(plan.checkins.filter(k => k.at >= (plan.phaseStartedAt || 0)), k => painLight({ ...k, usualMorning: plan.usualMorning ?? null }, redLimit, { quota }).light);
  const redWhy = !red ? '' : red.after != null && red.after > redLimit + 2 && !quota ? `pain after the session was ${red.after}/10` : red.nextMorning != null && !(red.during > redLimit + 2) ? `pain the next morning was ${red.nextMorning}/10` : `pain during the session was ${red.during}/10`;
  const sideWord = s => (s === 'L' ? 'left' : 'right');
  // Goals from the movement check (plan.extraCriteria) are added to the phase they belong to.
  for (const c of [...phase.criteria, ...((plan.extraCriteria || {})[phaseIdx] || [])]) {
    const add = item => out.push(c.advisory ? { ...item, advisory: true } : item);
    // A goal can name its own side ('L', 'R', or 'both' = the worse of the two); otherwise the injured side.
    const side = c.side === 'both' ? null : (c.side ?? plan.injured);
    const other = side === 'L' ? 'R' : side === 'R' ? 'L' : null;
    // Where camera readings are too noisy to decide (the ankle, shoulder gates), only measured readings count.
    // Ankle bend never counts from the camera, whatever the goal says (single-camera ankle angles are too unreliable).
    const measuredOnly = !!c.sensorOnly || c.test === 'ankleDorsiflexion';
    const tests = measuredOnly ? allTests.filter(t => METHODS_MEASURED.includes(t.method)) : allTests;
    const cameraOnly = measuredOnly && !tests.some(t => t.test === c.test) && allTests.some(t => t.test === c.test);
    if (c.type === 'pain' && quota) {
      // Persistent pain: progress follows the plan, not pain on the day. Only a flare-up that lasts into the next morning counts.
      const usual = plan.usualMorning ?? null, limit = Math.min(c.max, plan.painLimit ?? Infinity);
      const noMorning = recent.filter(r => r.nextMorning == null).length;
      const flared = recent.filter(r => r.nextMorning != null && (usual != null ? r.nextMorning > usual + 1 : r.nextMorning > Math.max(limit, 1))).length;
      add({ label: 'No flare-up lasting into the next morning (last 3 session days)', met: recent.length >= 3 && !noMorning && !flared && !red,
        detail: recent.length < 3 ? `${recent.length}/3 days checked in` : noMorning ? `${noMorning} morning check${noMorning > 1 ? 's' : ''} missing. Open the app the morning after a session and answer one question` : flared ? `${flared} flare-up${flared > 1 ? 's' : ''}` : red ? redWhy : 'no flare-ups' });
    } else if (c.type === 'pain') {
      // The care plan can lower the limit (high irritability); it never raises it.
      const max = Math.min(c.max, plan.painLimit ?? Infinity);
      const noMorning = recent.filter(r => r.nextMorning == null).length;
      const ok = recent.length >= 3 && !noMorning && !red && recent.every(r => r.during <= max && r.nextMorning <= Math.max(max, 1));
      add({ label: max === 0 ? 'Pain-free during exercise (last 3 session days)' : `Pain ${max}/10 or less during exercise (last 3 session days)`, met: ok,
        detail: recent.length < 3 ? `${recent.length}/3 days checked in` : noMorning ? `${noMorning} morning check${noMorning > 1 ? 's' : ''} missing. Open the app the morning after a session and answer one question` : red ? redWhy : recent.every(r => r.during <= max) && !ok ? `next morning: ${recent.map(r => r.nextMorning).join(', ')}` : recent.map(r => r.during).join(', ') });
    } else if (c.type === 'sessions') {
      const st = classState(cond, plan);
      add({ label: c.label, met: !!st && st.done >= c.min, detail: `${st ? st.done : 0} of ${c.min} so far` });
    } else if (c.type === 'since') {
      const from = plan.surgeryAt ?? plan.injuryAt ?? null, months = from != null ? (now - from) / (30.44 * DAY) : null;
      add({ label: c.label, met: months != null && months >= c.months, detail: months == null ? 'add your surgery or injury date' : `${Math.floor(months)} months so far` });
    } else if (c.type === 'psfs') {
      const p = (plan.psfs || []).slice(-1)[0];
      add({ label: `Daily activities rated ${c.min}/10 or better`, met: !!p && p.score >= c.min, detail: p ? `latest ${p.score}/10` : whole.psfs.length ? 'your last rating is over 6 weeks old: rate it again' : 'not rated yet' });
    } else if (c.type === 'test') {
      const { value: v, method } = criterionValue(tests, c.test, side, c.op);
      const met = v != null && (c.op === '>=' ? v >= c.v : v <= c.v);
      // Short of the goal by less than the app can measure: say "retest", never "failed".
      const band = errorBand(c.test, method), retest = v != null && !met && gapVerdict(Math.abs(v - c.v), band) === 'retest';
      add({ label: c.label, met, test: c.test, ...(retest ? { retest: true } : {}),
        detail: cameraOnly ? 'measure this with the phone on the limb, or ask your clinician to: camera readings don\'t count for this check, nor do readings you type in'
          : v == null ? (side ? `test your ${sideWord(side)} side` : 'not tested yet')
          : !met && (side ? [side] : ['L', 'R']).some(s => isOpen(tests, c.test, s)) ? 'the camera and the phone on the limb disagree: do both again'
          : retest ? `latest ${v}: within the app's measuring margin (about ±${band}°) of the goal. Retest.` : `latest ${v}` });
    } else if (c.type === 'lsi') {
      const rows = (side ? settled(tests, c.test, '>=', [side]) : tests).filter(t => t.test === c.test); // 31 Dec 2026: the injured side only: a lower healthy side would make the percentage easier
      let a = null, b = null, method = 'camera';
      const two = [...rows].reverse().find(t => t.L != null && t.R != null);
      if (side && two) { a = two[side]; b = two[other]; method = two.method || 'camera'; }
      else if (side) {
        const ra = [...rows].reverse().find(t => t.side === side), rb = [...rows].reverse().find(t => t.side && t.side !== side);
        if (ra && rb && rb.value) { a = ra.value; b = rb.value; method = [ra, rb].some(t => (t.method || 'camera') === 'camera') ? 'camera' : ra.method; }
      }
      let ratio = a != null && b ? Math.round(a / b * 100) : null, viaAlt = false;
      // A tape-measured alternative (knee-to-wall distance) can stand in for the angle.
      if (c.alt && side && !(ratio != null && ratio >= c.min)) {
        const s = strengthSides(plan.strength, c.alt);
        if (s[side] != null && s[other]) { ratio = Math.round(s[side] / s[other] * 100); viaAlt = true; }
      }
      const met = ratio != null && ratio >= c.min;
      const band = viaAlt ? 0 : errorBand(c.test, method);
      const retest = !met && !viaAlt && a != null && b && gapVerdict(c.min / 100 * b - a, band) === 'retest';
      add({ label: c.label, met, test: c.test, ...(retest ? { retest: true } : {}),
        detail: !side ? 'set your injured side' : ratio == null ? (cameraOnly ? 'measure both sides with the phone on the limb, or ask your clinician to: camera readings don\'t count for this check, nor do readings you type in' : 'test both sides')
          : retest ? `${ratio}%: within the app's measuring margin (about ±${band}°) of the goal. Retest.` : `${ratio}%` });
    } else if (c.type === 'kneeTest') {
      const k = (plan.kneeTests || []).slice(-1)[0], v = k ? (plan.injured ? k[plan.injured] : Math.max(k.L ?? 0, k.R ?? 0)) : null;
      add({ label: c.label, met: v != null && v <= c.max, detail: v == null ? 'do the knee test' : `latest ${v}°` });
    } else if (c.type === 'strength') {
      // Injured side as a % of the other side. The first listed check that has both sides decides.
      const ids = [].concat(c.test);
      let pct = null, used = null;
      if (side) for (const id of ids) {
        const s = strengthSides(plan.strength, id), lower = !!STRENGTH_TESTS[id]?.lower;
        if (s[side] != null && s[other] != null && s[side] > 0 && s[other] > 0) { pct = Math.round((lower ? s[other] / s[side] : s[side] / s[other]) * 100); used = id; break; }
      }
      const clinicianOnly = ids.every(id => id.startsWith('dyn_'));
      add({ label: c.label, met: pct != null && pct >= c.min, check: used || ids[ids.length - 1], checks: ids, clinicianOnly,
        detail: !side ? 'set your injured side' : pct == null ? (clinicianOnly ? 'needs a clinician strength test (dynamometer), entered in clinician mode' : 'test both sides') : `${pct}% (${checkName(used).toLowerCase()})` });
    } else if (c.type === 'count') {
      const def = STRENGTH_TESTS[c.test], s = strengthSides(plan.strength, c.test);
      let v;
      if (def?.sides === false) v = s.any;
      else if (c.both) v = s.L != null && s.R != null ? Math.min(s.L, s.R) : null;
      else if (side) v = s[side];
      else { const vals = [s.L, s.R].filter(x => x != null); v = vals.length ? Math.min(...vals) : null; }
      add({ label: c.label, met: v != null && v >= c.min, check: c.test,
        detail: v == null ? (c.both ? 'test both sides' : side && def?.sides !== false ? `test your ${sideWord(side)} side` : 'not done yet') : `latest ${v}${unitOf(c.test)}` });
    } else if (c.type === 'trend') {
      // Change from the first reading to the latest. pct: +20 = up by 20% or more, −30 = down by 30% or more. by: the same in points.
      const s = strengthSides(whole.strength, c.test).series, first = s[0], latest = s[s.length - 1]; // the first reading may be old
      let met = false;
      if (s.length >= 2 && strengthSides(plan.strength, c.test).series.length) {
        if (c.pct != null) met = first > 0 && (c.pct >= 0 ? latest >= first * (1 + c.pct / 100) : latest <= first * (1 + c.pct / 100));
        else if (c.by != null) met = c.by >= 0 ? latest - first >= c.by : latest - first <= c.by;
      }
      add({ label: c.label, met, check: c.test, detail: !s.length ? 'not recorded yet' : s.length < 2 ? `first reading ${first}${unitOf(c.test)}: record it again` : `first ${first}, latest ${latest}${unitOf(c.test)}` });
    } else if (c.type === 'selfCheck') {
      // A yes/no the person answers. It must be a "yes" given in this phase and in the last 2 weeks.
      const a = [...(plan.selfChecks || [])].reverse().find(x => x.id === c.id);
      const fresh = !!a && a.at >= (plan.phaseStartedAt || 0) && now - a.at <= SELF_CHECK_FRESH_DAYS * DAY;
      add({ label: c.label, met: !!a && a.yes === true && fresh, selfCheck: c.id,
        detail: !a ? 'not answered yet' : !a.yes ? `you answered "no" on ${d8(a.at)}` : !fresh ? 'answer again: your last answer is from an earlier phase or over 2 weeks old' : `you answered "yes" on ${d8(a.at)}` });
    } else if (c.type === 'clinician') {
      const s = (plan.signOffs || {})[c.id];
      add({ label: c.label, met: !!s, clinician: c.id, detail: s ? `ticked in clinician mode by "${s.by}" on ${d8(s.at)}` : 'needs a clinician to confirm this in clinician mode' });
    }
  }
  // 27 Dec 2026 (safety brief, QA-029): two equally weak sides read as 100%. No strength figure is made up here: a
  // physiotherapist confirms it in Clinician mode ("Approve finishing") until absolute values are reviewed.
  if (symmetryOnly(cond, phaseIdx)) { const done = finishApproved(stored); out.push({ label: 'Strength confirmed by a physio', met: done, reviewNeeded: true, detail: done ? `confirmed by ${stored.finishApproval.by}` : 'both sides can match and still be weak' }); }
  if (quota) {
    // Planned sessions done: check-in days in the window, allowing one missed session.
    const window = Math.max(7, Math.min(14, (phase.minWeeks || 1) * 7)), perWeek = plan.sessionsPerWeek || 3;
    const need = Math.max(2, Math.round(perWeek * window / 7) - 1);
    const done = checkinDays(plan.checkins).filter(d => now - d.at <= window * DAY).length;
    out.push({ label: `Planned sessions done on ${need} of the last ${window} days`, met: done >= need, detail: `${done} day${done === 1 ? '' : 's'} so far`, quota: true });
  }
  if (cond.weeklyMorning) {
    const m = morningTrend(plan, now);
    if (m.rising) out.push({ label: 'Morning pain or stiffness not rising week to week', met: false, detail: `this week ${m.thisWeek}/10, last week ${m.lastWeek}/10: hold the load until it settles` });
  }
  if (plan.paused) out.push({ label: 'Programme paused', met: false, detail: plan.paused.reason, paused: true });
  // 25 Dec 2026 (brief 05 B8, QA-025): one flare-up response still open holds the phase, even when pain during the
  // session and the next morning was low (pain AFTER the session was not looked at here before). It clears with one
  // later session day that is not a flare-up and has its morning answer [J: js/ir-safety.js unresolvedRed].
  if (red) out.push({ label: 'No flare-up response still open', met: false, red: true, detail: red.waiting === 'morning' ? 'answer the next-morning question for your last session' : 'repeat the safety check, then log one session that stays within your limit' });
  if (needsReview(cond, plan)) out.push({ label: 'Physio review after 2 flare-ups in a row', met: false, detail: 'ease off and get your plan reviewed', review: true });
  return { items: out, allMet: out.filter(i => !i.advisory).every(i => i.met) };
}

// ---------------- Starting questions ----------------
/**
 * Irritability is how clinicians decide how hard to start: how severe the pain is, whether it is there at
 * rest or at night, and how long it takes to settle after activity. It sets the starting dose and pain
 * limit. It never skips a phase: everyone starts at phase 1 and moves on by passing its checks.
 * answers: { restPain 0–10, worstPain 0–10, settle: 'minutes'|'hours'|'nextDay', nightPain, duration:
 *            'acute'|'subacute'|'persistent', goal: 'daily'|'gym'|'sport', daysAvailable 0–7 }
 */
export function consult(a) {
  const reasons = [], warnings = [];
  let irritability = 'moderate';
  if (a.restPain >= 6 || a.settle === 'nextDay' || (a.nightPain && a.worstPain >= 6)) {
    irritability = 'high';
    if (a.restPain >= 6) reasons.push(`Pain at rest is ${a.restPain}/10.`);
    if (a.settle === 'nextDay') reasons.push('Pain from activity lasts until the next day.');
    if (a.nightPain && a.worstPain >= 6) reasons.push('Strong pain that also disturbs your sleep.');
  } else if (a.worstPain <= 3 && a.settle === 'minutes' && !a.nightPain && a.restPain <= 2) {
    irritability = 'low';
    reasons.push('Mild pain that settles within minutes and doesn\'t wake you.');
  } else {
    reasons.push(a.settle === 'hours' ? 'Pain settles within hours after activity.' : `Worst pain is ${a.worstPain}/10.`);
  }
  const days = Math.max(0, Math.min(7, a.daysAvailable ?? 3));
  const sessionsPerWeek = Math.min(5, Math.max(2, days));
  if (days < 2) warnings.push('Most strength guidelines suggest at least 2 sessions a week. Try to find a second day.');
  if (a.duration === 'persistent') warnings.push('Pain lasting over 3 months is common and can still improve with graded exercise. Progress is usually steady rather than fast.');
  // Pain over 3 months: progress by planned activity (quota), for the programmes that allow it (see isQuota).
  return { irritability, reasons, warnings, sessionsPerWeek, duration: a.duration, goal: a.goal, answers: a, progression: a.duration === 'persistent' ? 'quota' : 'criteria' };
}

/** Starting dose: a gentle start takes one set off each exercise; everything else is as prescribed. */
export function dose(text, level) {
  if (level !== 'gentle') return text;
  return text.replace(/^(\d+)×/, (m, n) => (+n >= 2 ? `${+n - 1}×` : m));
}

const IRRIT_TEXT = {
  high: 'Your pain is easily stirred up, so you start gently: one set fewer on each exercise and a lower pain limit.',
  moderate: 'Your pain is moderate, so you start at the standard dose for phase 1.',
  low: 'Your pain settles quickly, so you start at the standard dose and can keep other training going if it stays within your limit.',
};
const GOAL_TEXT = { daily: 'everyday activities', gym: 'training in the gym', sport: 'your sport' };

/** The plan shown before a programme starts. Times are minimums, never promises. */
export function carePlan(cond, c) {
  const minWeeks = cond.phases.reduce((s, p) => s + p.minWeeks, 0);
  const sinceMonths = Math.max(0, ...cond.phases.flatMap(p => p.criteria.filter(k => k.type === 'since').map(k => k.months)));
  const quota = isQuota(cond, { consult: c }), surgeon = !!cond.surgeonLed;
  // A few programmes allow a slightly higher limit when pain settles quickly (hamstring: 4 instead of 3).
  const base = c.irritability === 'low' && cond.painLimitLow != null ? cond.painLimitLow : cond.painLimit;
  return {
    irritability: c.irritability, doseLevel: c.irritability === 'high' ? 'gentle' : 'standard',
    painLimit: Math.max(0, base - (c.irritability === 'high' ? 1 : 0)),
    sessionsPerWeek: Math.max(c.sessionsPerWeek, cond.minSessions || 0), reassessEveryDays: 7,
    summary: IRRIT_TEXT[c.irritability],
    goal: `Goal: back to ${GOAL_TEXT[c.goal] || GOAL_TEXT.daily}.`,
    expect: `${cond.phases.length} phases, at least ${minWeeks} weeks in total. You move to the next phase when you pass its checks, so it can take longer, and stepping back a phase is normal.${sinceMonths ? ` Return to sport also needs at least ${sinceMonths} months since surgery or injury.` : ''}${surgeon ? ' After surgery, your surgeon or physio sets when you move phase.' : ''}${quota ? ' Because your pain has lasted a while, progress follows your planned amount, not the pain on the day.' : ''}`,
    reasons: c.reasons, warnings: c.warnings,
    progression: quota ? 'quota' : 'criteria',
    // Short information cards: the programme's own, plus the persistent-pain set when pain has lasted over 3 months.
    education: [...(cond.education || []), ...(c.duration === 'persistent' ? PERSISTENT_PAIN_CARDS.map(k => `${k.title}. ${k.text}`) : [])],
    notices: programmeNotices(cond),
  };
}

/** The lines a person should see before and during a programme: see-someone-first, stop rules, referral and upkeep. */
export function programmeNotices(cond) {
  const out = [];
  if (cond.referralFirst) out.push({ kind: 'referralFirst', text: 'See a doctor or physiotherapist first to confirm what this is. This programme is not a diagnosis.' });
  if (cond.preStart) out.push({ kind: 'preStart', text: cond.preStart });
  if (cond.surgeonLed) out.push({ kind: 'surgeonLed', text: 'After surgery or a fracture, your surgeon\'s restrictions come first. A clinician enters them and approves each phase in clinician mode.' });
  if (cond.safetyNet) out.push({ kind: 'safetyNet', text: cond.safetyNet });
  for (const t of cond.stopIf || []) out.push({ kind: 'stopIf', text: `Stop and get assessed: ${t}` });
  if (cond.riskScreen) out.push({ kind: 'riskScreen', text: cond.riskScreen });
  if (cond.referral) out.push({ kind: 'referral', text: cond.referral });
  if (cond.graftNote) out.push({ kind: 'note', text: cond.graftNote });
  if (cond.maintenance) out.push({ kind: 'maintenance', text: cond.maintenance });
  return out;
}

/** PSFS score: mean of the 1–3 activities the person chose (0 = unable, 10 = as before injury). */
export const psfsScore = ratings => (ratings.length ? Math.round(ratings.reduce((s, v) => s + v, 0) / ratings.length * 10) / 10 : null);

// ---------------- Clinician mode (on the patient's phone, unlocked by the physio's PIN) ----------------
// No server: the physio uses the patient's phone at the visit. Every action is written to the programme
// log with the clinician's name, so the shared report shows who changed what. This deters, but can't
// prove, tampering: anyone holding the phone can reset clinician access, and the reset is logged too.
const LOCK_AFTER = 5, LOCK_MS = 10 * 60e3;
const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
const sha256 = async text => hex(await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));

export async function clinicianSetup({ name, role, pin }) {
  if (!name || !String(name).trim()) throw new Error('Enter the clinician\'s name.');
  // No licence number is taken: the app can't verify one, and a number on the report would make it look verified
  // (comparison doc gap #3). Checking a licence against the DHA/DOH/MOHAP register needs a person and a clinician account.
  if (!/^\d{4,8}$/.test(String(pin))) throw new Error('The PIN must be 4 to 8 digits.');
  const salt = hex(globalThis.crypto.getRandomValues(new Uint8Array(16)));
  return { name: String(name).trim(), role: role || 'Physiotherapist', salt, pinHash: await sha256(`${salt}:${pin}`), fails: 0, lockedUntil: 0 };
}

/** Check a PIN. 5 wrong tries lock clinician access for 10 minutes. Mutates the record's counters. */
export async function verifyPin(rec, pin, now = Date.now()) {
  if (rec.lockedUntil > now) return { ok: false, lockedFor: rec.lockedUntil - now };
  if (await sha256(`${rec.salt}:${pin}`) === rec.pinHash) { rec.fails = 0; return { ok: true }; }
  rec.fails = (rec.fails || 0) + 1;
  if (rec.fails >= LOCK_AFTER) { rec.fails = 0; rec.lockedUntil = now + LOCK_MS; return { ok: false, lockedFor: LOCK_MS }; }
  return { ok: false, triesLeft: LOCK_AFTER - rec.fails };
}

// Every clinician action is logged under their name. The first time a clinician acts on a programme, the name and
// profession they entered are kept on it, marked unverified, so the report and the shared record list who acted.
const logBy = (p, who, text, now) => {
  if (!(p.clinicians ||= {})[who.name]) p.clinicians[who.name] = { role: who.role || null, verified: false, firstAt: now };
  return (p.notes ||= []).push({ at: now, by: who.name, text: `${who.name} (${who.role}): ${text}` });
};

const RESTRICTIONS_FIRST = 'Enter the surgeon\'s restrictions first (weight-bearing, brace or sling, range limits). Add a note that starts with "Restrictions:" and lists them, or "Restrictions: none".';
const RESTRICTION_NOTE = /^\s*restrictions?\s*[:\-–]\s*(.+)$/is;
const clinicianCriteria = cond => cond.phases.flatMap((ph, i) => ph.criteria.filter(k => k.type === 'clinician').map(k => ({ ...k, phase: i })));
const setRestrictions = (p, who, text, fields, now) => { p.restrictions = { at: now, by: who.name, text, ...(fields ? { fields } : {}) }; };

/**
 * Apply one clinician action to a plan, and log it under the clinician's name.
 * Actions: diagnose, setPhase, dose, requireApproval, dates, review, dynamometer, goniometer, note, and (2026-11-29)
 *   restrictions { text } | { none: true } | { fields: {…}, text? }   the surgeon's limits; needed before a surgeon-led plan can move
 *   approvePhase                                                       lets the patient move on from the current phase once its checks are met
 *   signOff { id }                                                     ticks a 'clinician' check of this programme
 *   resume { reason }                                                  restarts a programme paused by a stop rule
 * A note that starts with "Restrictions:" is also stored as the restrictions, so the existing note box can be used.
 */
export function applyClinician(p, a, who, now = Date.now()) {
  const c = () => COND[p.cond];
  if (a.type === 'diagnose') {
    const nc = COND[a.cond], from = COND[p.cond]; if (!nc) throw new Error('Unknown condition');
    p.cond = a.cond; p.phase = Math.max(0, Math.min(nc.phases.length - 1, a.phase ?? 0)); p.phaseStartedAt = now;
    p.diagnosed = true; p.confirmedBy = who.name;
    p.painLimit = Math.max(0, nc.painLimit - (p.doseLevel === 'gentle' ? 1 : 0));
    p.approval = null; p.finishApproval = null; p.signOffs = {}; // approvals belong to the programme they were given for
    if (from?.area !== nc.area && !from?.general) p.evidenceFrom = now; // another body area: earlier readings stay as history only
    logBy(p, who, `confirmed ${nc.name}. Switched to that programme at phase ${p.phase + 1}; measurements and check-ins kept.`, now);
  } else if (a.type === 'setPhase') {
    if (!a.reason || !String(a.reason).trim()) throw new Error('Give a reason for changing the phase.');
    if (isSurgeonLed(c(), p) && !p.restrictions) throw new Error(RESTRICTIONS_FIRST);
    const from = p.phase;
    p.phase = Math.max(0, Math.min(c().phases.length - 1, a.phase)); p.phaseStartedAt = now; p.approval = null;
    // Moving a patient on is the clinician's sign-off for the clinician checks of the phases they have left.
    for (const k of clinicianCriteria(c())) if (k.phase >= from && k.phase < p.phase) (p.signOffs ||= {})[k.id] = { at: now, by: who.name };
    logBy(p, who, `set phase ${p.phase + 1} (${c().phases[p.phase].name}). Reason: ${String(a.reason).trim()}`, now);
  } else if (a.type === 'restrictions') {
    const fields = a.fields && Object.fromEntries(Object.entries(a.fields).filter(([, v]) => v !== '' && v != null));
    const text = a.none ? 'none' : String(a.text || '').trim() || (fields && Object.keys(fields).length ? Object.entries(fields).map(([k, v]) => `${k}: ${v}`).join('; ') : '');
    if (!text) throw new Error('Enter the surgeon\'s restrictions, or record that there are none.');
    setRestrictions(p, who, text, fields && Object.keys(fields).length ? fields : null, now);
    logBy(p, who, `surgeon's restrictions recorded: ${text}.`, now);
  } else if (a.type === 'approvePhase') {
    if (isSurgeonLed(c(), p) && !p.restrictions) throw new Error(RESTRICTIONS_FIRST);
    if (p.phase >= c().phases.length - 1) throw new Error('This is the last phase.');
    p.approval = { phase: p.phase, at: now, by: who.name };
    logBy(p, who, `approved moving on from phase ${p.phase + 1} (${c().phases[p.phase].name}) once its checks are met.`, now);
  } else if (a.type === 'approveFinish') {
    // 25 Dec 2026 (brief 04 B): a surgeon-led or approval-only programme is finished by the clinician, in person.
    if (p.phase !== c().phases.length - 1) throw new Error('The programme is not in its last phase.');
    if (p.paused) throw new Error('Restart the paused programme first.');
    p.finishApproval = { phase: p.phase, at: now, by: who.name };
    logBy(p, who, 'approved finishing the programme once its last checks are met.', now);
  } else if (a.type === 'signOff') {
    const k = clinicianCriteria(c()).find(x => x.id === a.id);
    if (!k) throw new Error('Pick a check to sign off.');
    if (isSurgeonLed(c(), p) && !p.restrictions) throw new Error(RESTRICTIONS_FIRST);
    (p.signOffs ||= {})[k.id] = { at: now, by: who.name };
    logBy(p, who, `ticked "${k.label}".`, now);
  } else if (a.type === 'resume') {
    if (!p.paused) throw new Error('The programme is not paused.');
    if (!a.reason || !String(a.reason).trim()) throw new Error('Give a reason for restarting the programme.');
    p.paused = null;
    logBy(p, who, `restarted the paused programme. Reason: ${String(a.reason).trim()}`, now);
  } else if (a.type === 'dose') {
    if (a.doseLevel) p.doseLevel = a.doseLevel === 'gentle' ? 'gentle' : 'standard';
    if (a.painLimit != null) p.painLimit = Math.max(0, Math.min(10, Math.round(a.painLimit)));
    logBy(p, who, `set ${p.doseLevel === 'gentle' ? 'gentle' : 'standard'} dose, pain limit ${p.painLimit}/10.`, now);
  } else if (a.type === 'requireApproval') {
    p.requireApproval = !!a.on;
    logBy(p, who, a.on ? 'phase changes now need clinician approval.' : 'the patient can move phases when the checks are met.', now);
  } else if (a.type === 'dates') {
    if (a.surgeryAt == null && a.injuryAt == null) throw new Error('Enter a surgery or injury date.');
    if (a.surgeryAt != null) p.surgeryAt = a.surgeryAt;
    if (a.injuryAt != null) p.injuryAt = a.injuryAt;
    logBy(p, who, `recorded ${a.surgeryAt != null ? `surgery ${new Date(a.surgeryAt).toDateString()}` : `injury ${new Date(a.injuryAt).toDateString()}`}.`, now);
  } else if (a.type === 'review') {
    p.nextReviewAt = a.at; logBy(p, who, `next review ${new Date(a.at).toDateString()}.`, now);
  } else if (a.type === 'dynamometer') {
    // Handheld dynamometer readings, entered by the clinician from their own device (kg, each side).
    if (!DYNAMOMETER_GROUPS[a.group]) throw new Error('Pick a muscle group.');
    const num = v => (v === '' || v == null || !Number.isFinite(+v) ? null : Math.round(+v * 10) / 10);
    const L = num(a.L), R = num(a.R);
    if (L == null && R == null) throw new Error('Enter a reading for at least one side.');
    (p.strength ||= []).push({ at: now, test: 'dyn_' + a.group, L, R, method: 'dynamometer', by: who.name });
    logBy(p, who, `dynamometer, ${DYNAMOMETER_GROUPS[a.group].toLowerCase()}: left ${L ?? '–'} kg, right ${R ?? '–'} kg.`, now);
  } else if (a.type === 'goniometer') {
    // Accuracy check: the clinician's goniometer reading of the same movement the app just measured.
    const t = (p.tests || [])[a.index];
    if (!t) throw new Error('Pick a measurement.');
    const ref = +a.ref;
    if (!Number.isFinite(ref) || ref < -30 || ref > 200) throw new Error('Enter the goniometer reading in degrees.');
    const side = a.side || t.side || null, app = side && t[side] != null ? t[side] : t.value;
    if (!Number.isFinite(app)) throw new Error('That measurement has no value for this side.');
    (p.validation ||= []).push({ at: now, test: t.test, side, method: t.method || 'camera', app, ref, role: who.role });
    logBy(p, who, `goniometer check: ${t.test}${side ? ` (${side === 'L' ? 'left' : 'right'})` : ''} app ${app}°, goniometer ${ref}°.`, now);
  } else if (a.type === 'rom') {
    // The clinician's own goniometer reading of a joint angle. Counts for every phase check, logged under their name.
    recordReading(p, { test: a.test, value: a.value, side: a.side || null, method: 'clinician', by: who, name: a.name }, now);
  } else if (a.type === 'outcome') {
    // A validated questionnaire total from the clinician's own licensed form (js/outcomes.js). Logged under their name.
    recordOutcome(p, a.id, a.value, who, now);
  } else if (a.type === 'note') {
    if (!a.text || !String(a.text).trim()) throw new Error('Write a note first.');
    const m = RESTRICTION_NOTE.exec(String(a.text));
    if (m) setRestrictions(p, who, m[1].trim(), null, now);
    logBy(p, who, m ? `surgeon's restrictions recorded: ${m[1].trim()}.` : String(a.text).trim(), now);
  } else throw new Error('Unknown action ' + a.type);
  return p;
}

/**
 * Why the patient can't move on yet, beyond the phase checks, or null.
 * A named programme the person picked themselves (no diagnosis) stays in phase 1: picking from a list is
 * self-diagnosis. Movement-check programmes and non-specific back and neck pain are not capped.
 */
export function advanceBlock(p) {
  const c = COND[p.cond];
  // A stop rule fired (for example the knee gave way): nothing moves until a clinician restarts the programme.
  if (p.paused) return p.paused.reason;
  if (p.requireApproval) return 'Your clinician approves phase changes. Show them your results at your next visit.';
  // After surgery or a fracture the surgeon's plan sets the phases: restrictions first, then a clinician's approval for
  // each phase change (or the clinician sets the phase directly).
  if (isSurgeonLed(c, p)) {
    if (!p.restrictions) return 'Your surgeon\'s restrictions come first. Ask your surgeon or physio to enter them in clinician mode before this programme moves on.';
    if (!(p.approval && p.approval.phase === p.phase)) return 'Your surgeon\'s or physio\'s plan sets your phases. Ask them to update the programme in clinician mode.';
  }
  // Referral-first programmes (pelvic pain in or after pregnancy) wait for a clinician to confirm them in clinician mode.
  if (c?.clinicianFirst && !p.confirmedBy) return 'This programme stays in phase 1 until a pelvic health physiotherapist or doctor has confirmed it in clinician mode.';
  if (p.physioAdvised && !p.diagnosed && p.phase === 0) return 'Some movements in your check were too painful or couldn\'t be done, so the programme stays in phase 1 until a physio has assessed you.';
  if (!p.diagnosed && c && !c.general && !c.selfStart && p.phase === 0) return 'You picked this condition yourself, so the programme stays in phase 1 until a physio or doctor confirms it.';
  return null;
}
export const canAdvance = (p, ev) => !!ev.allMet && !advanceBlock(p);

// ---------------- Self-checks, stop rules and per-programme helpers (for the screens) ----------------
const selfCriteria = cond => cond.phases.flatMap((ph, i) => ph.criteria.filter(k => k.type === 'selfCheck').map(k => ({ ...k, phase: i })));

/** The yes/no checks of a phase, with the person's latest answer. For the check-in screen. */
export function selfChecksFor(cond, phaseIdx, plan = {}) {
  return cond.phases[phaseIdx].criteria.filter(k => k.type === 'selfCheck').map(k => {
    const last = [...(plan.selfChecks || [])].reverse().find(x => x.id === k.id) || null;
    return { id: k.id, label: k.label, stopOnNo: !!k.stopOnNo, last };
  });
}

/**
 * Record a yes/no self-check answer. yes = the statement in the label is true ("No giving way this week": yes).
 * A "no" on a stop-rule check (the knee gave way) pauses the programme until a clinician restarts it.
 */
export function recordSelfCheck(plan, id, yes, now = Date.now()) {
  const c = COND[plan.cond], k = selfCriteria(c).find(x => x.id === id);
  if (!k) throw new Error('Unknown check ' + id);
  (plan.selfChecks ||= []).push({ at: now, id, yes: !!yes });
  if (!yes && k.stopOnNo && c.stopRule?.check === id) {
    plan.paused = { at: now, id, reason: c.stopRule.text };
    (plan.notes ||= []).push({ at: now, text: `Programme paused: ${c.stopRule.text}` });
  }
  return plan;
}

/** The clinician checks of a phase, with who ticked them. For the clinician screen (applyClinician { type: 'signOff', id }). */
export function clinicianChecksFor(cond, phaseIdx, plan = {}) {
  return cond.phases[phaseIdx].criteria.filter(k => k.type === 'clinician').map(k => ({ id: k.id, label: k.label, signed: (plan.signOffs || {})[k.id] || null }));
}

/** The self-entered checks (STRENGTH_TESTS ids) a programme's goals use, so a screen can show only those. */
export function checksFor(cond) {
  const ids = new Set();
  for (const ph of cond.phases) for (const k of ph.criteria) {
    if (['strength', 'count', 'trend'].includes(k.type)) [].concat(k.test).forEach(id => { if (STRENGTH_TESTS[id]) ids.add(id); });
    if (k.alt && STRENGTH_TESTS[k.alt]) ids.add(k.alt);
  }
  return [...ids];
}

/** Which programme fits the answers given at the start: ACL without surgery goes to its own pathway. */
export const pathwayFor = (condId, { postOp } = {}) => (COND[condId]?.noSurgeryCond && postOp === false ? COND[condId].noSurgeryCond : condId);

/**
 * A phase's exercises for this person. Applies what the plan knows: a knee-bend limit from the surgeon is added to the
 * dose, impact is left out after a spine fracture, and Nordic curls wait for a clinician after a hamstring graft, or while
 * the graft is not recorded.
 * plan.vertebralFracture and plan.graft ('hamstring' | 'patellar' | 'quadriceps') are set by the start questions;
 * plan.nordicAllowed is set once the surgeon or physio allows Nordic curls.
 */
export const RUN_IDS = Object.freeze(['runEasy', 'runSprints', 'hopDrill', 'heelDropImpact']);
/**
 * 26 Dec 2026 (audit M04): ONE impact list for a rehab plan, the app's own running and jumping groups
 * (js/rehab-scan-rules.js, [J], waiting for a physiotherapist). The four ids above missed jumpSquat, sideHopDrill,
 * figure8HopDrill, cuttingDrill, aSkip, burpee, plyoBallWall and kickProgression. It only ever removes.
 */
export const IMPACT_IDS = Object.freeze([...new Set([...RUN_IDS, ...GROUPS.running, ...GROUPS.jumping])]);
export const isImpact = id => IMPACT_IDS.includes(id);
/** The last step of every rehab list: under a "no impact" limit nothing with impact is left, whatever put it there. */
export const withoutImpact = (list, noImpact) => (noImpact ? list.filter(([id]) => !isImpact(id)) : list);
/** Is a running or impact step being held back for this plan? (for the one line the rehab screen shows) */
export const runHeld = (cond, phaseIdx, plan = {}) => !!cond?.phases?.[phaseIdx]?.exercises?.some(([id]) => (RUN_IDS.includes(id) && cond.id === 'pelvicGirdle' && !plan.runAllowed) || (plan.noImpact && isImpact(id)));
export function phaseExercises(cond, phaseIdx, plan = {}, { flare = false } = {}) {
  // Flare day (rheum.js flareOn): the phase's lighter version, when it has one.
  // 25 Dec 2026 (Injury & Recovery brief 05 B5): the surgeon's orders apply to every list this function returns, the
  // flare-day and class lists included (they used to return before the orders were read).
  const ord = l => withoutImpact(applyOrders(l, plan).list, plan.noImpact);
  if (flare && cond.phases[phaseIdx].flare) return ord(cond.phases[phaseIdx].flare.map(([id, d]) => [id, d]));
  // Class programmes: this session's circuit at the level the pain rule has reached.
  const cls = classState(cond, plan);
  if (cls) return ord(cls.current.circuit.map(id => [id, CLASS_LEVEL_DOSE[cls.level]]));
  const limit = plan.restrictions?.fields?.flexionLimitDeg;
  const bends = ['heelSlide', 'legPress', 'gobletSquat', 'stepUp', 'sitToStand', 'bikeEasy', 'squat', 'lunge'];
  const base = cond.phases[phaseIdx].exercises
    .filter(([id]) => !(plan.vertebralFracture && id === 'heelDropImpact'))
    // 27 Dec 2026 (safety brief, QA-016): a graft that was never recorded used to be read as "not a hamstring graft".
    .filter(([id]) => !(id === 'nordic' && cond.id === 'acl' && !plan.nordicAllowed && !['patellar', 'quadriceps'].includes(plan.graft)))
    // 23 Dec 2026 (female brief, reproduced defect): the pelvic girdle programme (also used in pregnancy and after a
    // birth) offered easy running in its last phase with only a caution. Running there now needs a specific approval:
    // plan.runAllowed (her statement that her physio, doctor or midwife approved running, set on the rehab screen) and
    // no life-stage hold on impact (plan.noImpact, passed in from js/train-guard.js). It only ever removes. [J]
    .filter(([id]) => !(RUN_IDS.includes(id) && cond.id === 'pelvicGirdle' && !plan.runAllowed))
    .map(([id, d]) => [id, d]);
  // 25 Dec 2026 (brief 05 B5, QA-014, QA-015): the surgeon's orders only ever take exercises out. A dose whose own
  // target goes past the knee-bend limit is removed, never kept with the limit glued on; "no weight through the leg"
  // removes every leg-loading exercise from the list a plan already had as well as a new one (js/ir-safety.js).
  return withoutImpact(applyOrders(base, plan, { kneeBend: bends }).list, plan.noImpact);
}

/**
 * Where a class programme (cond.classSessions, e.g. the OA class) has got to. One session = one calendar day with a
 * check-in since the programme started (checkinDays, so tapping check-in twice in a day counts once).
 * Level 1–3 sets the circuit dose. It follows the pain rule after each session [J, physio sign-off]:
 *   green WITH a next-morning answer → up one level; red → down one level; amber, or no morning answer yet → same.
 * Returns null for programmes that are not classes.
 */
export function classState(cond, plan = {}) {
  const list = cond?.classSessions; if (!list?.length) return null;
  const total = list.length, limit = Math.min(cond.painLimit, plan.painLimit ?? Infinity);
  const days = checkinDays(plan.checkins || [], plan.startedAt || 0).slice(0, total);
  let level = 1, light = null;
  for (const d of days) {
    light = painLight({ ...d, usualMorning: plan.usualMorning ?? null }, limit).light;
    if (light === 'red') level = Math.max(1, level - 1);
    else if (light === 'green' && d.nextMorning != null) level = Math.min(3, level + 1);
  }
  const done = days.length, session = Math.min(done + 1, total);
  return { done, total, session, finished: done >= total, level, light, current: list[session - 1] };
}

// ---------------- Shareable report ----------------
const TEST_NAMES = { shoulderER: ['Shoulder turn out', '°', true], shoulderIR: ['Shoulder turn in', '°', true], wristFlexion: ['Wrist bend down', '°', true], wristExtension: ['Wrist bend up', '°', true], kneeFlexion: ['Knee bend', '°', true], kneeExtension: ['Knee short of straight', '°', false], shoulderFlexion: ['Shoulder forward raise', '°', true],
  shoulderAbduction: ['Shoulder side raise', '°', true], trunkFlexion: ['Forward bend', '°', true], trunkExtension: ['Backward bend', '°', true],
  ankleDorsiflexion: ['Ankle bend (knee to wall)', '°', true], chairStand30: ['30-s sit-to-stand', ' reps', true], calfRaiseEndurance: ['Single-leg calf raises', ' reps', true],
  hop: ['Single-leg hop', ' cm', true], landingFPPA: ['Landing knee drift', '°', false],
  hipFlexion: ['Hip forward lift', '°', true], hipExtension: ['Hip backward reach', '°', true] };

/** Everything a physio needs on one page, from the patient's own records. */
/** "Dr A, Physiotherapist (entered in clinician mode, not verified by the app)" */
export const clinicianWords = x => `${x.name}${x.role ? `, ${x.role}` : ''} (entered in clinician mode${x.verified ? '' : ', not verified by the app'})`;

export function reportData(p, profile = {}, now = Date.now()) {
  const c = COND[p.cond], inj = p.injured, other = inj === 'L' ? 'R' : inj === 'R' ? 'L' : null;
  const measurements = [];
  for (const test of [...new Set((p.tests || []).map(t => t.test))]) {
    const [name, unit, higher] = TEST_NAMES[test] || [test, '', true];
    const rows = (p.tests || []).filter(t => t.test === test);
    const methods = [...new Set(rows.map(t => t.method || 'camera'))];
    const sides = inj ? [inj] : ['L', 'R', null];
    for (const s of sides) {
      const recs = rows.map(t => ({ value: s ? sideValue(t, s) : (!t.side && t.L == null && t.R == null ? t.value : null), method: t.method || 'camera' })).filter(r => r.value != null);
      const vals = recs.map(r => r.value);
      if (!vals.length) continue;
      const ch = recs.length >= 2 ? realChange(test, recs[0], recs[recs.length - 1]) : null;
      const opp = s === inj ? other : s === 'L' ? 'R' : s === 'R' ? 'L' : null;
      const ov = opp ? rows.map(t => sideValue(t, opp)).filter(v => v != null).slice(-1)[0] ?? null : null;
      const latest = vals[vals.length - 1];
      const lsi = ov && latest ? Math.round((higher ? latest / ov : ov / latest) * 100) : null;
      measurements.push({ test, name, unit, side: s, first: vals[0], latest, other: ov, lsi, methods, change: ch });
    }
  }
  const days = checkinDays(p.checkins || []);
  const limit = p.painLimit ?? c.painLimit;
  const ps = p.psfs || [];
  return {
    name: profile.name || '', condition: c.name, general: !!c.general, screened: !!p.screened, diagnosed: !!p.diagnosed, confirmedBy: p.confirmedBy || null,
    phase: p.phase + 1, phases: c.phases.length, phaseName: c.phases[p.phase].name, startedAt: p.startedAt, surgeryAt: p.surgeryAt ?? null, injuryAt: p.injuryAt ?? null,
    injured: inj, painLimit: limit, doseLevel: p.doseLevel || 'standard', requireApproval: !!p.requireApproval,
    surgeonLed: isSurgeonLed(c, p), restrictions: p.restrictions || null, paused: p.paused || null,
    signOffs: Object.entries(p.signOffs || {}).map(([id, v]) => ({ id, label: c.phases.flatMap(ph => ph.criteria).find(k => k.type === 'clinician' && k.id === id)?.label || id, ...v })),
    selfChecks: [...new Set((p.selfChecks || []).map(x => x.id))].map(id => { const last = [...p.selfChecks].reverse().find(x => x.id === id); return { id, label: c.phases.flatMap(ph => ph.criteria).find(k => k.type === 'selfCheck' && k.id === id)?.label || id, yes: last.yes, at: last.at }; }),
    measurements, painDays: days.slice(-7).map(d => ({ at: d.at, during: d.during, nextMorning: d.nextMorning ?? null })),
    flareUps: days.filter(d => painLight({ ...d, usualMorning: p.usualMorning ?? null }, limit).light === 'red').length,
    psfs: ps.length ? { first: ps[0].score, latest: ps[ps.length - 1].score, activities: p.acts || [] } : null,
    findings: p.findings || [], notes: (p.notes || []).slice(-15), generatedAt: now,
    strength: strengthSummary(p.strength || [], inj), sane: saneTrend(p.sane || []),
    groc: (p.groc || []).length ? p.groc[p.groc.length - 1].value : null,
    accuracy: (p.validation || []).length >= AGREEMENT_MIN_PAIRS ? agreement(p.validation) : null,
    outcomes: outcomeSummary(p.outcomes || []),
    clinicians: Object.entries(p.clinicians || {}).map(([name, x]) => ({ name, ...x })),
  };
}

const d8 = at => localDay(at); // report dates are the member's own day (25 Dec 2026)
export const REPORT_DISCLAIMER = 'Made by the Shred app from the patient\'s own entries, phone-camera and phone-sensor estimates, and any readings typed in clinician mode. It is not a diagnosis. App angles are estimates, not clinical measurements, and the app\'s accuracy has not yet been tested in a study. Names and readings entered in clinician mode are not verified by the app.';
const METHOD_WORD = { camera: 'camera', sensor: 'phone on limb', clinician: 'clinician goniometer', entered: 'entered by the patient' };
export const grocLabel = v => (GROC.find(([k]) => k === v) || [, ''])[1];

/** Plain-text version of the report, for sharing in a message. */
export function reportText(d) {
  const L = [];
  L.push(`Rehab progress report${d.name ? ` · ${d.name}` : ''} · ${d8(d.generatedAt)}`);
  L.push(`Programme: ${d.condition}${d.diagnosed ? (d.confirmedBy ? ` (marked confirmed in clinician mode as "${d.confirmedBy}"; the app can't verify who entered this)` : ' (patient reports a diagnosis)') : d.general || d.screened ? ' (from the movement check, no diagnosis)' : ' (picked by the patient, not confirmed)'}`);
  L.push(`Phase ${d.phase} of ${d.phases}: ${d.phaseName} · started ${d8(d.startedAt)}${d.surgeryAt ? ` · surgery ${d8(d.surgeryAt)}` : d.injuryAt ? ` · injury ${d8(d.injuryAt)}` : ''}`);
  L.push(`Side: ${d.injured === 'L' ? 'left' : d.injured === 'R' ? 'right' : 'both / not a limb'} · pain limit ${d.painLimit}/10 · ${d.doseLevel} dose${d.requireApproval ? ' · phase changes need clinician approval' : ''}`);
  if (d.surgeonLed) L.push(`After surgery or a fracture: phases are set in clinician mode. Restrictions entered: ${d.restrictions ? `${d.restrictions.text} (entered in clinician mode as "${d.restrictions.by}", ${d8(d.restrictions.at)}; not verified by the app)` : 'none entered yet'}`);
  if (d.paused) L.push(`PAUSED ${d8(d.paused.at)}: ${d.paused.reason}`);
  if (d.findings.length) { L.push('', 'Movement check (start):'); d.findings.forEach(f => L.push(`- ${f.text}`)); }
  if (d.measurements.length) {
    L.push('', 'Measurements (first → latest):');
    d.measurements.forEach(m => L.push(`- ${m.name}${m.side ? ` (${m.side === 'L' ? 'left' : 'right'})` : ''}: ${m.first}${m.unit} → ${m.latest}${m.unit}${m.change ? (m.change.real ? ' (change bigger than the app\'s working margin)' : ` (within the app\'s working margin of about ±${m.change.band}°)`) : ''}${m.other != null ? ` · other side ${m.other}${m.unit}` : ''}${m.lsi != null ? ` · ${m.lsi}% of other side` : ''} · ${(m.methods || ['camera']).map(x => METHOD_WORD[x] || x).join(' + ')}`));
  }
  if (d.strength?.length) {
    L.push('', 'Strength (latest, left / right):');
    d.strength.forEach(x => L.push(`- ${x.name}: ${x.latest.L ?? '–'} / ${x.latest.R ?? '–'} ${x.unit}${x.lsi != null ? ` · ${x.weaker === 'L' ? 'left' : 'right'} side ${x.lsi}% of the other` : ''}${x.method === 'dynamometer' ? ' · entered in clinician mode' : ' · counted or timed by the patient'}`));
  }
  if (d.selfChecks?.length) { L.push('', 'Patient\'s own yes/no checks (latest answer):'); d.selfChecks.forEach(x => L.push(`- ${x.label}: ${x.yes ? 'yes' : 'no'} (${d8(x.at)})`)); }
  if (d.signOffs?.length) { L.push('', 'Ticked in clinician mode (not verified by the app):'); d.signOffs.forEach(x => L.push(`- ${x.label}: "${x.by}", ${d8(x.at)}`)); }
  if (d.painDays.length) L.push('', `Pain during exercise, last ${d.painDays.length} session days: ${d.painDays.map(x => x.during).join(', ')} · flare-ups so far: ${d.flareUps}`);
  if (d.psfs) L.push(`Daily activities (0–10): ${d.psfs.first} → ${d.psfs.latest}${d.psfs.activities.length ? ` (${d.psfs.activities.join(', ')})` : ''}`);
  if (d.clinicians?.length) { L.push('', 'Clinicians who used clinician mode:'); d.clinicians.forEach(x => L.push(`- ${clinicianWords(x)}`)); }
  if (d.outcomes?.length) { L.push('', 'Outcome questionnaires (total scores, first → latest):'); d.outcomes.forEach(t => L.push(`- ${t.name}: ${trendWords(t)}${t.latestBy === 'clinician' ? ' · latest entered in clinician mode' : ' · entered by the patient'}`)); }
  if (d.sane) L.push(`Patient rating, % of normal (SANE): ${d.sane.first} → ${d.sane.latest}`);
  if (d.groc != null) L.push(`Compared with the start (patient's rating): ${grocLabel(d.groc).toLowerCase()}`);
  if (d.accuracy?.n) L.push(`App vs goniometer on this patient: ${d.accuracy.n} readings, average difference ${d.accuracy.bias}°, 95% of differences between ${d.accuracy.loaLow}° and ${d.accuracy.loaHigh}° (one person only; not a test of the app's accuracy)`);
  if (d.notes.length) { L.push('', 'Programme log:'); d.notes.forEach(n => L.push(`- ${d8(n.at)} ${n.text}`)); }
  L.push('', d.REPORT_DISCLAIMER || REPORT_DISCLAIMER);
  return L.join('\n');
}

export { nameInLine } from './name-line.js';
