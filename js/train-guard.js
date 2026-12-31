// Training guards (audit fixes, 23 Dec 2026). ONE place that answers, for the workout builder, the run plan and the
// Performance Lab: who is a beginner, which body areas today's session works around, what an active rehab programme
// does to the gym session, and what a declared medical condition changes. Pure: no DOM, storage or clock.
// Tested in tests/train-guard.test.mjs. Rules and their review status: docs/clinical-review/training-rehab.md.
//
// Two tiers (docs/audit/2026-12-22/BUILD-BRIEF.md):
//   SAFER-BY-DEFAULT rules act at once. They only remove or soften (never add load) and each carries its source or [J].
//   PRESCRIPTIVE rules (what to do FOR a condition) are written here in full but act only when a named clinician is
//   recorded in REVIEWED below. Until then the member sees them as general information with "ask your doctor".
// Nothing here is a diagnosis, and nothing here clears anyone for anything: clearance is the member's own statement
// that a doctor has cleared them.
import { healthFlagsOf } from './health-profile.js';
import { lifeStage } from './lifestage.js';
import { impactReady, cardOf, earlyBirth } from './lifestage-card.js'; // 23 Dec 2026 (female brief): the scoped return to running and impact after a birth, and her care team's limits
import { doctorHold, feverOn, HOLD_TEXT } from './exercise-safety.js'; // 23 Dec 2026: maxTestAllowed (below)
import { openWarning } from './rehab-flow.js';
import { isImpact } from './heavier.js'; // 30 Dec 2026: one list of high-impact moves, the one larger bodies already use

/* ---------- 1. Beginner: one answer ---------- */
// Sign-up stores profile.trainingAge ('starting' | 'returning' | 'regular' | 'advanced', js/programs.js EXPERIENCE);
// Profile stores profile.experience ('new' | ...). The 10% cap, the cautious first month, the last-set rule and start
// weights all read this. An explicit Profile answer wins: someone who later says they are experienced is not held back.
// 'returning' is NOT a beginner here [J]: the comeback ramp (js/personal.js welcomeBack) already covers a lay-off.
export function isBeginner(x) {
  const p = x?.profile || x || {};
  if (p.experience) return p.experience === 'new';
  return String(p.trainingAge || '').toLowerCase() === 'starting';
}

/* ---------- 2. Body areas the session works around ---------- */
// Sign-up and rehab use labels (js/rehab.js AREAS); the builder uses js/personal.js PAIN keys. [J] mapping, for physio
// review. 'General' maps to nothing (bone health, hypermobility and widespread pain are handled as conditions).
export const AREA_KEYS = Object.freeze({
  'lower back': ['back'], 'upper back': ['neck'], neck: ['neck'], shoulder: ['shoulder'], elbow: ['elbow'],
  'wrist & hand': ['wrist'], wrist: ['wrist'], hand: ['wrist'], hip: ['hip', 'groin'], pelvis: ['hip', 'groin'], knee: ['knee'],
  thigh: ['hamstring'], 'ankle & foot': ['ankle', 'calf'], ankle: ['ankle', 'calf'], foot: ['ankle'], shin: ['shin', 'calf'], general: [],
  // already a builder key (either form is accepted, so the journey helper's copy into the profile works unchanged)
  back: ['back'], groin: ['groin'], hamstring: ['hamstring'], calf: ['calf'],
});
// A rehab condition can be narrower than its area label [J].
const COND_KEYS = Object.freeze({ calfStrain: ['calf'], shinSplints: ['shin'], groin: ['groin'], hipFlexor: ['hip'], glutealTendon: ['hip'],
  hamstring: ['hamstring'], proxHamstring: ['hamstring'], achilles: ['ankle', 'calf'], achillesInsertional: ['ankle', 'calf'], plantarHeel: ['ankle'], hallux: ['ankle'],
  thoracic: ['neck'], postTHR: ['hip'], postTKR: ['knee'], oaClass: ['knee', 'hip'] });
/** Builder keys for a stored area: a label ("Lower back"), a key ("back"), or a list of either. */
export function areaKeys(a) {
  if (Array.isArray(a)) return [...new Set(a.flatMap(areaKeys))];
  return AREA_KEYS[String(a ?? '').trim().toLowerCase()] || [];
}
/**
 * Every area today's session works around: the sore areas ticked in Profile, the sign-up limit (kept applied after
 * sign-up), and the area of an active rehab programme. rehab = { area, cond } from js/rehab.js COND (the caller looks it
 * up so this file needs no rehab import). @returns string[] of js/personal.js PAIN keys
 */
export function painAreas(S, { rehabArea = null, rehabCond = null } = {}) {
  const p = S?.profile || {}, out = new Set(p.pain || []); // unknown keys are harmless: hurts() ignores them
  const lim = p.limitation; // { area, at } from sign-up; tolerate a bare string or a list too
  if (lim && !p.limitationNone) for (const k of areaKeys(typeof lim === 'object' && !Array.isArray(lim) ? lim.area : lim)) out.add(k);
  // 27 Dec 2026: the place given on the injury route counts too, until that rehab programme has ended.
  if (p.injuryArea && !S?.rehab?.history?.length) for (const k of areaKeys(p.injuryArea)) out.add(k);
  if (S?.rehab?.active) for (const k of COND_KEYS[rehabCond || S.rehab.active.cond] || areaKeys(rehabArea)) out.add(k);
  return [...out];
}

/* ---------- 3. An active rehab programme and the gym session ---------- */
// [J] owner judgement, listed for the physio. The affected area is worked around (painAreas above); no sets are added
// anywhere while the programme runs; a red pain light makes the whole session lighter; a paused programme or an open
// warning sign means no loaded session, exactly as js/activity-gate.js already tells every other screen.
export const REHAB_RED = Object.freeze({ load: 0.9, setDelta: -1 });
/** opts: { light: 'green'|'amber'|'red'|null, warning: boolean (js/rehab-flow.js openWarning) }. Shape of js/personal.js combine(). */
export function rehabAdjust(S, { light = null, warning = false } = {}) {
  const r = S?.rehab?.active;
  if (r?.paused || warning) return { level: 'rest', load: 1, setDelta: 0, hold: true, noAdd: true, note: 'Your rehab is paused for a safety check, so there are no weights today. See your physio or doctor before doing more.' };
  if (!r) return null;
  const physio = r.physioAdvised && !r.diagnosed ? 'Your movement check said to see a physio first, so weights for the legs and back may be left out until then.' : '';
  if (light === 'red') return { level: 'easy', ...REHAB_RED, noAdd: true, note: 'Your rehab pain went over its limit last time, so today is lighter.' };
  return { load: 1, setDelta: 0, noAdd: true, note: physio };
}

// 30 Dec 2026 (user test): someone in phase 1 of lower-back rehab was still given barbell back squats by their gym or
// hybrid plan, while the rehab plan itself (js/rehab.js) brings in the goblet squat in phase 2 and the barbell squat,
// Romanian deadlift and lunge in phase 3. The gym session now follows the same order. [J]: no trial compares these lifts
// for safety in back pain; supervised loading helped people with lasting pain (PMID 32411374). Listed for the physio in
// docs/clinical-review/training-rehab.md. Only ever takes lifts out, for as long as the phase lasts; the plan is not edited.
const LOADED = e => !/^(body ?weight|none|no equipment|band|mat|wall|chair|step|table|towel|foam roller|dowel|cushion|slant board|court|other)$/i.test(String(e || '').trim());
const LEG_MAIN = /^(quads|glutes|hamstrings|adductors|calves|lower back)$/i;
// Loaded moves the library files without a movement pattern, by name.
const NAMED = /\b(lunges?|rack pull|sled|swings?|thrusters?|deadlifts?|good mornings?|sandbag)\b/i;
const LOWER_AREAS = ['lower back', 'pelvis', 'hip', 'thigh', 'knee', 'shin', 'ankle & foot'];
/** Library ids today's gym session leaves out because of the active rehab programme. cond: js/rehab.js COND entry. */
export function rehabLiftsOut(S, cond, lib = {}) {
  const r = S?.rehab?.active, area = String(cond?.area || '').toLowerCase(); if (!r || !cond) return [];
  const all = Object.values(lib).filter(x => !x.rehab && LOADED(x.equipment)), out = new Set();
  // A movement check that ended "see a physio before going further": no weights through the legs or back until then.
  if (r.physioAdvised && !r.diagnosed && LOWER_AREAS.includes(area)) for (const x of all) if (LEG_MAIN.test(x.muscles?.[0] || '') || ['squat', 'lunge', 'rdl', 'hipThrust'].includes(x.pattern) || NAMED.test(x.name || '')) out.add(x.id);
  const last = (cond.phases?.length || 1) - 1, ph = Number.isInteger(r.phase) ? r.phase : 0;
  if (area === 'lower back' && ph < last) for (const x of all) {
    const bar = /barbell|ez bar/i.test(x.equipment) || /smith|barbell/i.test(x.name || '');
    if (['rdl', 'lunge'].includes(x.pattern) || (x.pattern === 'squat' && (ph === 0 || bar)) || NAMED.test(x.name || '')) out.add(x.id);
  }
  // No jumps either: without this a barbell squat was swapped for a jump squat.
  if ((area === 'lower back' && ph < last) || out.size) for (const x of Object.values(lib)) if (!x.rehab && (x.kind === 'plyo' || /\b(jump|bound|hop)/i.test(x.name || ''))) out.add(x.id);
  return [...out];
}

/* ---------- 4. Medical conditions ---------- */
// Sources, each checked on PubMed on 22 Dec 2026 (PMID). Where only the abstract was read, the rule says so and the
// number or detail is [J] until the reviewer reads the full text.
export const SOURCES = Object.freeze({
  acsmScreen: 'Riebe 2015, ACSM preparticipation screening, PMID 26473759',
  acsmBp: 'Pescatello 2004, ACSM position stand: exercise and hypertension, PMID 15076798',
  valsalva: 'MacDougall 1985, arterial pressure in heavy lifting, PMID 3980383; Hackett 2013, PMID 23222073',
  ahaRt: 'Williams 2007, AHA resistance exercise statement, PMID 17638929; Paluch 2024 update, PMID 38059362',
  esc: 'Pelliccia 2021, ESC sports cardiology guideline, PMID 32860412',
  ada: 'Colberg 2016, ADA position statement, PMID 27926890; ADA Standards of Care 2025 section 6, PMID 39651981',
  t1d: 'Riddell 2017, exercise in type 1 diabetes consensus, PMID 28126459',
  acog: 'ACOG Committee Opinion 804 (2020), PMID 32217980; Mottola 2018 Canadian guideline, PMID 30337460',
  ros: 'Brooke-Wavell 2022, UK consensus "Strong, Steady and Straight", PMID 35577538; Sinaki 1984, PMID 6487063',
  eib: 'Parsons 2013, ATS guideline: exercise-induced bronchoconstriction, PMID 23634861',
  tja: 'Swanson 2009, activity after hip and knee replacement (surgeon survey), PMID 19698910',
  oa: 'Rausch Osthoff 2018, EULAR, PMID 29997112; Bannuru 2019, OARSI, PMID 31278997',
  older: 'Chodzko-Zajko 2009, ACSM older adults, PMID 19516148; Fragala 2019, NSCA, PMID 31343601',
  youth: 'Lloyd 2014, youth resistance training consensus, PMID 24055781',
});

// tier 'safer' acts now. tier 'prescriptive' needs REVIEWED[id]. say: the member's one line. evidence: 'abstract' (the
// PubMed abstract states it), 'full-text' (stated in the guideline body, not re-read in this pass: [J] until checked),
// or 'J' (judgement).
export const GUARDS = Object.freeze([
  { id: 'bp-heart.no-max', tier: 'safer', evidence: 'J', source: `${SOURCES.valsalva}; ${SOURCES.ahaRt}; ${SOURCES.acsmScreen}`,
    rule: 'High blood pressure or a heart condition, and no doctor\'s clearance recorded: no sets under 8 reps on loaded lifts, no maximal tests, no added sets, no jumps, burpees, sprawls, sprints, cuts or skips. The rep floor of 8 and the impact line are [J].',
    say: 'With blood pressure or a heart condition, the app keeps lifts moderate: 8 reps or more, and breathe out as you lift. Do not hold your breath.' },
  { id: 'diabetes.hypo-aware', tier: 'safer', evidence: 'abstract', source: `${SOURCES.ada}; ${SOURCES.t1d}`,
    rule: 'Diabetes with insulin or a sulfonylurea (or diabetes medicine not specified): show a low-sugar awareness line. No change to the session.',
    say: 'On insulin or a sulfonylurea, exercise can lower your blood sugar. Keep fast sugar with you and follow your care team\'s plan for checking.' },
  { id: 'pregnancy.safer', tier: 'safer', evidence: 'full-text', source: SOURCES.acog,
    rule: 'Pregnant: no exercises lying flat on the back (week unknown, so applied throughout), no jumping, contact or fall-risk items, no Olympic lifts, no kettlebell swings or sprawls [J], no maximal tests, no sets under 8 reps, no added sets.',
    say: 'While you are pregnant the app leaves out moves lying on your back, jumping and moves where you could fall, and keeps lifts moderate.' },
  { id: 'postpartum.safer', tier: 'safer', evidence: 'J', source: SOURCES.acog,
    // 23 Dec 2026 (female brief; docs/clinical-review/life-stage.md LS-PP-1 v2, LS-PP-2): tightened, never relaxed.
    // Running is left out as well as jumping, and the general "a doctor has cleared me to exercise" record no longer
    // lifts this. Running and impact come back only through the scoped approval and readiness check for THIS recovery
    // (js/lifestage-card.js impactReady). Heavy sets, maximal tests and added sets stay out while she is recovering.
    rule: 'Recovering after a birth: no jumping, running, sprinting or maximal tests, no sprawls, mountain climbers, kettlebell swings, sit-ups or other hard tummy work, no sets under 8 reps, no added sets. A general exercise clearance does not lift it. Running and impact return only with her care team\'s approval for this recovery and a clear readiness check. [J].',
    say: 'After a birth the app leaves out running, jumping and heavy sets. Running and impact come back when your doctor, midwife or physio has approved them and your readiness check is clear.' },
  { id: 'stage.care-limit', tier: 'safer', evidence: 'J', source: SOURCES.acog,
    rule: 'She says her doctor or midwife has limited her activity in pregnancy or after a birth (or she is not sure): no jumping, running, Olympic lifts or maximal tests, no sets under 8 reps, no added sets, and a line pointing back to her care team. [J].',
    say: 'Your care team has limited your activity. Follow what they told you; the app suggests nothing hard.' },
  { id: 'osteoporosis.no-flexion', tier: 'safer', evidence: 'abstract', source: SOURCES.ros,
    rule: 'Osteoporosis or low bone density: no sit-ups, crunches, loaded twists or toe-touch stretches (high spinal flexion).',
    say: 'With low bone density the app leaves out sit-ups, crunches and deep forward bends.' },
  { id: 'asthma.aware', tier: 'safer', evidence: 'J', source: SOURCES.eib,
    rule: 'Asthma: show a line to warm up and keep the reliever inhaler to hand. No change to the session. The app never tells anyone to take a medicine.',
    say: 'With asthma, warm up for about 10 minutes and keep your reliever inhaler with you.' },
  { id: 'joint-replacement.low-impact', tier: 'safer', evidence: 'abstract', source: SOURCES.tja,
    rule: 'A replaced joint: no jumping or running items (surgeon survey; which activities a surgeon allows varies, so this is [J] until the member\'s surgeon says otherwise).',
    say: 'With a replaced joint the app leaves out jumping and running. Your surgeon decides what you can go back to.' },
  { id: 'older.no-max', tier: 'safer', evidence: 'J', source: SOURCES.older,
    rule: 'Age 65 or over: no maximal tests in the Performance Lab, and no jumps, burpees, sprawls, sprints, cuts or skips in any plan, rehab included, and easy running only, unless a doctor has cleared them for exercise. [J] age line.',
    say: 'From 65 the app does not ask for all-out tests.' },
  { id: 'youth.no-adult-bands', tier: 'safer', evidence: 'J', source: SOURCES.youth,
    rule: 'Under 18: Performance Lab results are shown without adult comparison bands.',
    say: 'Under 18, results are shown without adult comparison bands.' },
  // ---- prescriptive: written, registered, NOT acting until a named clinician is recorded ----
  { id: 'bp.aerobic-dose', tier: 'prescriptive', evidence: 'abstract', source: SOURCES.acsmBp,
    rule: 'High blood pressure: moderate aerobic activity (40 to under 60% of reserve), 30 minutes or more on most days, with resistance work as a supplement.',
    say: 'General information: guidance for high blood pressure favours regular moderate activity, such as brisk walking most days. Ask your doctor what suits you.' },
  { id: 'cardiac.resistance-dose', tier: 'prescriptive', evidence: 'full-text', source: SOURCES.ahaRt + '; ' + SOURCES.esc,
    rule: 'Heart condition with clearance: resistance work at low to moderate effort, higher reps, 2 days a week, progressed slowly.',
    say: 'General information: with a heart condition, strength work is usually kept light to moderate. Ask your cardiologist before changing your training.' },
  { id: 'diabetes.carb-plan', tier: 'prescriptive', evidence: 'full-text', source: SOURCES.t1d,
    rule: 'Insulin-treated diabetes: carbohydrate before and during exercise by starting glucose, and insulin changes, per the consensus tables.',
    say: 'General information: people on insulin often need extra carbohydrate around exercise. Your diabetes team sets your amounts.' },
  { id: 'pregnancy.weekly-dose', tier: 'prescriptive', evidence: 'full-text', source: SOURCES.acog,
    rule: 'Uncomplicated pregnancy: about 150 minutes a week of moderate activity, spread over the week, with strength work.',
    say: 'General information: in a healthy pregnancy, regular moderate activity is usually encouraged. Ask your doctor or midwife what suits you.' },
  { id: 'osteoporosis.loading', tier: 'prescriptive', evidence: 'abstract', source: SOURCES.ros,
    rule: 'Osteoporosis: progressive muscle strengthening on 2 to 3 days a week, impact up to brisk-walking level after a spine fracture, balance work.',
    say: 'General information: strength and balance work are usually advised for bone health. Ask your doctor or physio which exercises suit you.' },
  { id: 'arthritis.dose', tier: 'prescriptive', evidence: 'abstract', source: SOURCES.oa,
    rule: 'Osteoarthritis or inflammatory arthritis: regular aerobic and strengthening exercise as part of standard care.',
    say: 'General information: staying active is part of standard arthritis care. Ask your doctor or physio how to pace it.' },
  { id: 'older.power-balance', tier: 'prescriptive', evidence: 'full-text', source: SOURCES.older,
    rule: 'Age 65 or over: add balance work and faster, lighter strength sets.',
    say: 'General information: balance and strength work both matter more with age. Ask your doctor before starting something new.' },
  // Build 2 (23 Dec 2026). The pregnancy week is now read from Cycle when she has given a due date there (js/train-rx.js).
  // The safer rule above stays on for the whole pregnancy. This rule would RELAX one part of it, so it waits for a
  // signature and the week line is the clinician's to set. Never shown as a line to the member while unsigned.
  { id: 'pregnancy.by-week', tier: 'prescriptive', evidence: 'J', source: SOURCES.acog + '; the week line is [J]',
    rule: 'Pregnant, week known from Cycle and under 14 weeks: exercises lying on the back stay in the plan. From 14 weeks, or with the week unknown, they are swapped as now. Nothing else in the safer pregnancy rule changes.',
    say: 'General information: early in pregnancy some people keep lying-down exercises. Ask your doctor or midwife what suits you.' },
]);
// Named review. Empty by default; the app never fills it. An entry needs a real person: { by, reg, on }.
const REVIEWED = Object.freeze({ /* 'bp.aerobic-dose': { by: 'Name, profession', reg: 'registration no.', on: '2027-01-15' } */ });
export const RULE_REVIEW = Object.freeze(Object.fromEntries(GUARDS.map(g => [g.id, Object.freeze(REVIEWED[g.id]?.by && REVIEWED[g.id]?.on ? { status: 'approved', ...REVIEWED[g.id] } : { status: 'not-reviewed', by: null, reg: null, on: null })])));
export const ruleApproved = id => RULE_REVIEW[id]?.status === 'approved';
const G = Object.fromEntries(GUARDS.map(g => [g.id, g]));

export const UNCLEAR_SAY = 'Because "pregnant or breastfeeding" is ticked, the app leaves out moves lying on your back, jumping and moves where you could fall, and keeps lifts moderate.';
export const READY_SAY = 'Running and impact are back, as you told the app your care team approved them. Heavy sets stay out while you recover. Stop and tell the app if anything hurts, leaks or feels heavy.';
export const EARLY_UNSAID = 'Short and gentle for now, with no weights, because the app does not know how long ago the birth was. You can add it in Me, under Health profile.';
export const EARLY_SAY = 'In the first 6 weeks after a birth the app leaves out weights and keeps sessions short and gentle. Follow what your doctor or midwife told you.';
export const JOINT_SAY = 'You told the app about bone or joint limits, so it leaves out sit-ups, crunches and deep forward bends.';
export const MIN_REPS = 8, MOD_REPS = '8-12'; // [J] rep floor for the moderate-load guards
const SUPINE = /\b(bench press|floor press|chest press|chest fly|dumbbell fly|skull|pullover|glute bridge|hip thrust|dead bug|leg raise|flutter|lying)\b/i, NOT_SUPINE = /side-lying|incline|standing|seated|hanging|prone|machine/i;
// 29 Dec 2026: the same position under other names (long-lever and hamstring bridges, curl-ups), and face-down moves, which
// the guard kept while leaving the glute bridge out. [J] for the names; the position is the ACOG line above.
const SUPINE_MORE = /\bbridges?\b|curl-up|knees? to chest|knee rolls|^prone\b|\bsuperman\b|press-up \(prone\)/i, NOT_BACK = /side-?lying|side bridge|standing|seated/i;
/** Springy or sudden work: jumps, sprawls, sprint starts, cuts, shuffles, skips, strides. Left out at 65 or over and with blood
 *  pressure or heart until cleared, after a birth until ready, and in pregnancy. One list for all (30 Dec 2026) [J]. */
export const isSpringy = x => isImpact(x) || /sprawl|acceleration start|\bcuts\b|cutting drill|5-0-5|court bursts|shuffle|ghosting|\b[ab]-skip|skipping|high knees|\bstrides?\b|heel flicks|butt kick|carioca/i.test(x?.name || '');
/** Hard intervals and tempo work, thrusters and wall balls: out in pregnancy, and after a birth until ready. Easy running (where
 *  allowed), walking, the bike and the rower stay. 30 Dec 2026 [J], not yet checked by a clinician. */
export const isHardWork = x => x?.coach === 'intervals' || /\binterval|tempo|threshold|thruster|wall ?balls?\b/i.test(x?.name || '');
/** Left out of any plan in pregnancy, gym and rehab alike: on the back or front, jumping, contact, fall risk, Olympic lifts. */
export const pregnancyOut = x => {
  const n = x?.name || '', k = x?.kind || 'gym';
  return (SUPINE.test(n) && !NOT_SUPINE.test(n)) || (SUPINE_MORE.test(n) && !NOT_BACK.test(n)) || x?.pattern === 'bench' || x?.pattern === 'torsoCurl' || k === 'plyo' || k === 'olympic' || FALL.test(n) || /jump|burpee|sprint|fight|bag rounds/i.test(n) || FLEXION.test(n) || PREG_MORE.test(n) || SWING.test(n) || k === 'pilates' || isSpringy(x) || isHardWork(x);
};
// 29 Dec 2026, independent check: these slipped past the name lists above, so a swap could bring them into any plan. Quick
// changes of direction and hops (falls), hard straight-body and hanging tummy work, and moves that drop the body forward. [J]
const PREG_MORE = /acceleration|\bcuts?\b|cutting|\bhops?\b|shuffle|\bbounds\b|a-skip|skipping for|ghosting|court bursts|5-0-5|heel drops \(impact\)|ab wheel|hollow|mountain climber|bear crawl|nordic|copenhagen|hanging (leg|knee) raise|scissor kick|flat bench|lying prone|\(prone\)|on-your-back|get-up|sprawl|sliding leg curl|sphinx|locust|chest.?supported|\bback extension\b/i; // the last two lie on the tummy (30 Dec 2026)
// Kettlebell and other loaded swings, not leg swings or the shoulder pendulum. 30 Dec 2026 [J].
const SWING = /\b(kettlebell|dumbbell|vertical|american|russian|one-arm|single-arm)\b.*\bswings?\b/i;
// After a birth, until she is cleared: the same hard tummy and drop-to-the-floor moves [J]. A burpee used to be swapped for one.
const BIRTH_MORE = /sprawl|mountain climber|bear crawl|ab wheel|hollow|(hanging|lying) (leg|knee) raise|scissor|flutter|get-up|renegade|shoulder taps|plank jack|hundred|teaser|criss.?cross|double leg stretch|neck pull|chest lift|leg pull front|rolling like|\bseal\b/i;
// Warm-up and stretch moves that are flat on the back or front, a plank, or springy (29 Dec 2026) [J].
const MAT_OUT = new Set(['bridgesD', 'walkouts', 'skips', 'cobra', 'butterfly', 'kneesToChest', 'spinalTwist', 'figure4', 'pushUpPlus', 'rollUpperBack']);
/** May this move of a guided routine stay in for her today? Pregnant: nothing on the back or front. After a birth: no springing, planks or sit-ups. */
export const routineMoveOk = (key, move, lib, g) => {
  const x = lib?.[move?.lib] || null, mat = x?.kind === 'pilates' || /^p[A-Z]/.test(key);
  if (g?.pregnant) return !MAT_OUT.has(key) && !mat && !(x && pregnancyOut(x));
  if (g?.maxSets && EARLY_MORE.test(`${move?.name || ''} ${x?.name || ''}`)) return false; // the first 6 weeks after a birth
  if (g?.noImpact) return !['skips', 'walkouts', 'cobra'].includes(key) && !['pHundred', 'pRollUp', 'pTeaser', 'pCrissCross', 'pDoubleLeg', 'pNeckPull', 'pChestLift', 'pLegPullFront', 'pPushUp', 'pRolling', 'pSeal'].includes(key);
  if (g?.lowImpact) return key !== 'skips';
  return true;
};
/** Is this class move out for her or him? The gym rules, read by library id or, for moves the library does not have, by name.
 *  30 Dec 2026: classes only knew about rehab, so a pregnant member could be called through jump squats and burpees. */
export const classMoveOut = (key, move, lib, g) => !!g && !move?.seated && ((!!move?.jump && !!(g.noImpact || g.lowImpact)) || (/burpee/i.test(move?.name || '') && !!(g.noImpact || g.lowImpact))
  || g.avoid([lib?.[move?.lib], { id: key, name: move?.name || '', equipment: /dumbbell|kettlebell|barbell/i.test(move?.name || '') || /^db[A-Z]/.test(key) ? 'Dumbbells' : 'No equipment' /* unsaid, it read as a loaded gym lift and every class became breathing */ }].filter(Boolean)).length > 0);
const FLEXION = /sit-?up|crunch|russian twist|v-?up|toe touch|jackknife|roll-?up|jefferson|rollover/i;
const FALL = /box jump|depth jump|bench jump|pistol|skating|trail|bosu|handstand|muscle-?up/i;
/** Does this library entry ask for running? 26 Dec 2026 (audit M01): the HYROX run and the sprint start slipped past the name test. */
export const isRunItem = x => !!x && (x.kind === 'run' || ['hyroxRun', 'accelSprint'].includes(x.id) || /\bsprints?\b|jogging|\brun(ning)?\b/i.test(x.name || ''));
const isLoaded = x => !!x && !x.rehab && ['gym', 'olympic'].includes(x.kind || 'gym') && !['Bodyweight', 'No equipment', 'Band'].includes(x.equipment);

// The first 6 weeks after a birth, when she said so (30 Dec 2026) [J], not yet checked by a clinician: no weights, no floor or bar
// strength work, no lunges or steps, two sets at most. It only takes work out; after that the after-birth rule above goes on as before.
const EARLY_MORE = /push-?up|press-?up|pull-?up|chin-?up|\bdips?\b|plank|side bridge|lunge|split squat|step-?up|step-?down|bulgarian|carry|inverted row|muscle-?up|nordic|copenhagen|stair|step ?mill|single.?leg|superman|prone|back extension|good morning|jackknife|v-?sit|\bskat|shrimp|cossack|suspension|inchworm|walk-?out|spanish squat|heel drop|long-lever|plyo|greatest stretch|cobra|upward stretch/i;
const EARLY_MAX_MIN = 15; // [J] a 35-minute ride sat beside a line that said "short"
const earlyBirthOut = x => isLoaded(x) || ['hyrox', 'olympic', 'pilates'].includes(x?.kind) || (EARLY_MORE.test(x?.name || '') && !/^wall /i.test(x?.name || ''));

/**
 * What the declared conditions change. Pure. opts.age overrides profile.age.
 * @returns { active: [guard ids acting now], info: [prescriptive ids shown as general information], avoid(lib) → ids,
 *            minReps, noMax, noAdd, notes: [member lines], infoNotes: [general-information lines] }
 */
export function conditionGuards(S, opts = {}) {
  const f = healthFlagsOf(S), p = S?.profile || {}, age = +(opts.age ?? p.age) || 0;
  let ls = {}; try { ls = lifeStage(S, opts.lifeStage || {}); } catch { /* no life stage */ }
  const cleared = f.has('exerciseCleared') || p.exerciseCleared === true;
  const bpHeart = ['bp', 'cardiac', 'heart', 'bpMeds', 'betaBlockers'].some(k => f.has(k));
  const diabetesMed = f.has('insulin') || f.has('sulfonylurea') || f.has('diabetesMeds') || (f.has('diabetes') && f.has('meds'));
  const boneSaid = f.has('osteoporosis') || S?.rehab?.active?.cond === 'boneHealth';
  const tja = f.has('jointReplacement') || ['postTKR', 'postTHR'].includes(S?.rehab?.active?.cond);
  // 23 Dec 2026 (female brief): `cleared` (the general record) no longer lifts the after-birth rule. ready: the scoped
  // approval plus a clear readiness check for this recovery. careLimit: her care team's own limit, from the card.
  const postpartum = !!ls.postpartum, pregnant = !!ls.pregnant;
  let ready = false, careLimit = false, jointLimit = null, early = false, birthSaid = true;
  if (postpartum) try { // with pregnant ticked too, the stricter of the two still holds
    const e = earlyBirth(S, opts.now ?? 0); early = e.early; birthSaid = e.known; } catch { early = true; birthSaid = false; } // not known is the most careful case
  try { ready = postpartum && !pregnant && !early && impactReady(S, opts.now ?? 0).ok; const cr = cardOf(S)?.consent?.plan ? cardOf(S).detail?.care?.restrictions : null; careLimit = cr === 'yes' || cr === 'unsure';
    // Menopause card, "Has a doctor given you bone or joint limits for exercise?" (29 Dec 2026): it was asked and never read.
    // Yes = the care-team limit above. Not sure = the low-bone-density limits only (no deep forward bends, no all-out tests).
    const dc = cardOf(S), bl = dc?.consent?.plan && (dc.stages?.perimenopause || dc.stages?.menopause) ? dc.detail?.midlife?.boneLimits : null;
    if (bl === 'yes' || bl === 'unsure') jointLimit = bl; if (bl === 'yes') careLimit = true; } catch { /* no card */ }
  const bone = boneSaid || !!jointLimit, ppHold = postpartum; // a birth she told one place counts even while another still says pregnant (29 Dec 2026)
  const on = { 'bp-heart.no-max': bpHeart && !cleared, 'diabetes.hypo-aware': diabetesMed, 'pregnancy.safer': pregnant, 'postpartum.safer': postpartum && !pregnant, 'stage.care-limit': careLimit,
    'osteoporosis.no-flexion': bone, 'asthma.aware': f.has('asthma'), 'joint-replacement.low-impact': tja, 'older.no-max': age >= 65, 'youth.no-adult-bands': age > 0 && age < 18 };
  const rel = { 'bp.aerobic-dose': f.has('bp') || f.has('bpMeds'), 'cardiac.resistance-dose': f.has('cardiac') || f.has('heart'), 'diabetes.carb-plan': diabetesMed, 'pregnancy.weekly-dose': pregnant,
    'osteoporosis.loading': bone, 'arthritis.dose': f.has('arthritis'), 'older.power-balance': age >= 65 };
  const active = GUARDS.filter(g => g.tier === 'safer' && on[g.id]).map(g => g.id), info = GUARDS.filter(g => g.tier === 'prescriptive' && rel[g.id]).map(g => g.id);
  const moderate = on['bp-heart.no-max'] || pregnant || on['postpartum.safer'] || careLimit;
  const lowImpact = (bpHeart || age >= 65) && !cleared; // 30 Dec 2026: a 70-year-old with high blood pressure was given jump squats
  const avoid = lib => Object.values(lib || {}).filter(x => {
    const n = x.name || '', k = x.kind || 'gym';
    if (pregnant && pregnancyOut(x)) return true;
    if (((on['postpartum.safer'] && !ready) || (pregnant && ppHold) || careLimit || tja) && isRunItem(x)) return true;
    if (ppHold && !ready && (k === 'plyo' || k === 'run' || /jump|burpee|sprint|jogging|running|skipping/i.test(n))) return true;
    if (ppHold && !ready && (isSpringy(x) || isHardWork(x))) return true;
    if (early && earlyBirthOut(x)) return true;
    if (ppHold && !ready && (BIRTH_MORE.test(n) || SWING.test(n) || FLEXION.test(n))) return true;
    if (lowImpact && isSpringy(x)) return true;
    if (careLimit && (k === 'plyo' || k === 'run' || k === 'olympic' || /jump|burpee|sprint|jogging|running|skipping/i.test(n))) return true;
    if (bone && (x.pattern === 'torsoCurl' || FLEXION.test(n))) return true;
    if (tja && (k === 'plyo' || k === 'run' || /jump|burpee|sprint|jogging|running/i.test(n))) return true;
    return false;
  }).map(x => x.id);
  // The older single tick "Pregnant or breastfeeding" keeps every safeguard but is never worded as a pregnancy.
  const sayOf = id => (id === 'pregnancy.safer' && ls.unclear ? UNCLEAR_SAY : id === 'postpartum.safer' && early ? (birthSaid ? EARLY_SAY : EARLY_UNSAID) : id === 'postpartum.safer' && ready ? READY_SAY : id === 'osteoporosis.no-flexion' && !boneSaid ? JOINT_SAY : G[id].say);
  return { active, info, avoid, minReps: moderate ? MIN_REPS : 0, noMax: moderate || on['older.no-max'] || bone || tja, noAdd: moderate, noAdultBands: on['youth.no-adult-bands'],
    noImpact: pregnant || (ppHold && !ready) || careLimit || tja,
    lowImpact, // 65 or over, or blood pressure or heart, not cleared: no jumps in the plan or a class
    pregnant, noRun: (ppHold && !ready) || careLimit || tja, // 26 Dec 2026 (audit M01): the same answer as js/stage-resolver.js noRun, plus a replaced joint. Pregnancy alone is not a running ban.
    maxSets: early ? 2 : 0, impactReady: ready, unclear: !!ls.unclear,
    notes: active.filter(id => id !== 'youth.no-adult-bands' && id !== 'older.no-max').map(sayOf),
    infoNotes: info.map(id => (ruleApproved(id) ? G[id].rule : G[id].say)) };
}
/** Sets under the rep floor on loaded lifts become 8-12 (the builder then picks a weight for that range). */
export function moderateItems(items, lib, g) {
  if (g?.maxSets) items = items.map(it => { const m = /^(\d+)(?:[–-]\d+)? min/.exec(String(it[2] ?? '')); return m && +m[1] > EARLY_MAX_MIN ? [it[0], it[1], `${EARLY_MAX_MIN} min easy`, ...it.slice(3)] : it; }).map(it => (+it[1] > g.maxSets ? [it[0], g.maxSets, ...it.slice(2)] : it));
  // So much is out in those weeks that a day can shrink to one move: an easy walk and gentle core make it a session again.
  if (g?.maxSets) for (const f of [['walk', 1, '10 min', 0], ['deadBug', 2, '8/side', 45], ['xBodyweightSquat', 2, '8-10', 60]]) if (items.length < 3 && lib?.[f[0]] && !items.some(it => it[0] === f[0])) items = [...items, f];
  if (!g?.minReps) return items;
  return items.map(it => { const lo = +(/^(\d+)/.exec(String(it[2] ?? '').trim()) || [])[1]; return lo && lo < g.minReps && isLoaded(lib?.[it[0]]) ? [it[0], it[1], MOD_REPS, ...it.slice(3)] : it; });
}
/** The combine() entry for a condition: nothing lighter, but no added sets. */
export const conditionAdjust = g => (g?.noAdd ? { load: 1, setDelta: 0, noAdd: true, note: '' } : null);
/** May this person take a maximal test (Performance Lab)? { ok, why } */
export function maxTestAllowed(S, opts = {}) {
  const g = conditionGuards(S, opts), r = S?.rehab?.active;
  if (r?.paused) return { ok: false, why: 'Your rehab is paused for a safety check. See your physio or doctor first.' };
  // 23 Dec 2026 (master brief section 12 B, tests/master12-b-restricted.test.mjs): the three holds the activity gate
  // already applies everywhere else (js/activity-gate.js reasons 'doctor', 'warning', 'ill') also stop an all-out test.
  // Before this, a member told not to exercise by a doctor, with chest pain when active, with a fever today, or with an
  // unresolved rehab warning sign could still record an Athlete Combine test. This only ever blocks. The words are the
  // opening sentences of the gate's own lines (GATE_TEXT doctor, warning, ill). opts.now: the moment to judge the fever day by (the phone's own calendar day, as the check saves it).
  if (doctorHold(S)) return { ok: false, why: HOLD_TEXT };
  if (openWarning(S)) return { ok: false, why: 'You reported a warning sign. Our advice: get this checked before you exercise.' };
  { const d = new Date(opts.now ?? Date.now()), day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    if (feverOn(S, day)) return { ok: false, why: 'You marked today as an ill day. All-out tests are off today.' }; }
  if (g.noMax) return { ok: false, why: 'All-out tests are off for you for now. A doctor who knows you can say when they are fine.' };
  return { ok: true, why: '' };
}
/** The register, for docs/clinical-review/training-rehab.md and the tests. */
export const guardRegister = () => GUARDS.map(g => ({ id: g.id, tier: g.tier, rule: g.rule, source: g.source, evidence: g.evidence, status: g.tier === 'safer' ? 'acting (safer by default)' : RULE_REVIEW[g.id].status, by: RULE_REVIEW[g.id].by }));
