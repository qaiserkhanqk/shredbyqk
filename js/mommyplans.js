// Workout plans for before, during and after pregnancy (QK, 29 Dec 2026): "pregnant mommy workout", gym and home, two or
// three days a week each. Evidence, doses and open questions: docs/pregnancy-training-evidence.md. Pure: no DOM or clock.
//
//   ready      trying for a baby. Ordinary whole-body training. Acts now.
//   pregnant   during pregnancy           } prescriptive: offered only when the clinician has signed the matching rule in
//   first      the first weeks after      } js/stage-rules.js (LS-PRE-WEEK, LS-POST-GRADE). This file never signs anything.
//   postnatal  from 6 weeks after         }
//
// They are kept out of PROGRAMS on purpose: nobody else sees them in the picker, a coach cannot assign one, and the name
// never leaves the phone (isPrivatePlan, read by js/sync.js), because the name of the plan would tell her coach she is pregnant.
// Every move in `pregnant` stays inside js/train-guard.js pregnancyOut, so nothing has to be swapped (tests/mommyplans.test.mjs).
import { cardOf } from './lifestage-card.js';
import { resolve } from './stage-resolver.js';
import { ruleLive } from './stage-rules.js';
import { quietNow } from './lifestage.js';

const d = (name, focus, items) => ({ name, focus, items });
const SIDE = 'Each side', LEG = 'Each leg';
// NHS and POGP: ten slow squeezes of up to 10 seconds, then ten quick ones, three times a day.
const FLOOR = ['pelvicFloorActivation', 1, '10', 60, 'Ten slow squeezes, up to 10 seconds each. Then ten quick ones. Keep breathing. Three times a day.'];
const EASE = 'You should be able to talk. Stop each set with 3 or 4 good reps left, and breathe out as you lift.';
const FLAG = 'Stop and get medical help for bleeding, leaking fluid, chest pain, feeling faint, a bad headache, calf pain or swelling, or regular painful tightening.';
const base = { level: 'All levels', core: 'own', steady: true, private: true };
const P = (family, id, name, home, days, tagline, plan, x = {}) => ({ ...base, family, id: `mom-${id}`, name, ...(home ? { home } : {}), days, tagline, plan, ...x });

const READY = { goal: 'Before pregnancy', weeks: 12, core: undefined, method: 'Whole-body strength, with extra glutes, core and pelvic floor. Stop each set with 2 or 3 good reps left. Walk on the other days.' };
const PREG = { goal: 'Pregnancy', weeks: 12, flag: FLAG, method: `Whole-body strength, with extra glutes, core and pelvic floor. Nothing flat on your back. ${EASE} Walk on the other days, and train somewhere cool.` };
const FIRST = { goal: 'After birth', weeks: 6, flag: FLAG, method: 'Short and gentle. Fewer reps is fine. Stop if anything hurts, pulls or feels heavy, or if bleeding gets heavier. After a caesarean, lift nothing heavier than your baby.' };
const POST = { goal: 'After birth', weeks: 12, flag: FLAG, method: `Build back slowly, with glutes, core and pelvic floor in every session. No running, jumping, sit-ups or planks here. ${EASE} Stop if you feel leaking, heaviness or your tummy doming.` };

export const MOMMY_PLANS = Object.freeze([
  /* ---- Prenatal: Getting Ready ---- */
  P('ready', 'ready-gym2', 'Prenatal: Getting Ready', null, 2, 'Two full-body gym days.', [
    d('Legs & back', 'Full body', [['gobletSquat', 3, '8-12', 90], ['latPulldown', 3, '8-12', 75], ['hipThrust', 3, '8-12', 90], ['dbShoulderPress', 2, '8-12', 75], ['pallof', 2, '10', 45, SIDE], FLOOR]),
    d('Glutes & chest', 'Full body', [['rdl', 3, '8-12', 90], ['dbBench', 3, '8-12', 75], ['cableRow', 3, '8-12', 75], ['stepUp', 2, '10', 60, LEG], ['suitcaseCarry', 2, '30s', 45, SIDE], FLOOR]),
  ], READY),
  P('ready', 'ready-gym3', 'Prenatal: Getting Ready, 3 days', null, 3, 'Legs and glutes, upper body, full body.', [
    d('Legs & glutes', 'Lower body', [['gobletSquat', 3, '8-12', 90], ['hipThrust', 3, '8-12', 90], ['seatedLegCurl', 3, '10-12', 60], ['hipAbduction', 2, '12-15', 45], FLOOR]),
    d('Upper body', 'Back, chest and shoulders', [['latPulldown', 3, '8-12', 75], ['dbBench', 3, '8-12', 75], ['cableRow', 3, '8-12', 75], ['dbShoulderPress', 2, '8-12', 75], ['facePull', 2, '12-15', 45], FLOOR]),
    d('Full body', 'Hips, legs and core', [['rdl', 3, '8-12', 90], ['legPress', 3, '10-12', 90], ['dbRow', 2, '10-12', 60, SIDE], ['pallof', 2, '10', 45, SIDE], ['suitcaseCarry', 2, '30s', 45, SIDE], FLOOR]),
  ], READY),
  P('ready', 'ready-home2', 'Prenatal: Getting Ready at Home', 'bands', 2, 'Two full-body days with a band.', [
    d('Legs & back', 'Full body', [['xBandedSquat', 3, '10-15', 75], ['bandSeatedRow', 3, '10-15', 60], ['gluteBridge', 3, '12-15', 60], ['inclinePushUp', 3, '8-12', 60], ['pallofBand', 2, '10', 45, SIDE], FLOOR]),
    d('Glutes & shoulders', 'Full body', [['splitSquatSupported', 3, '8-12', 60, LEG], ['bandPulldown', 3, '10-15', 60], ['singleLegBridge', 2, '8-12', 60, LEG], ['xBandedShoulderPress', 2, '10-12', 60], ['bandedWalk', 2, '12', 45, SIDE], FLOOR]),
  ], READY),
  P('ready', 'ready-home3', 'Prenatal: Getting Ready at Home, 3 days', 'bands', 3, 'Legs and glutes, upper body, full body.', [
    d('Legs & glutes', 'Lower body', [['xBandedSquat', 3, '10-15', 75], ['gluteBridge', 3, '12-15', 60], ['splitSquatSupported', 2, '8-12', 60, LEG], ['clamshell', 2, '12-15', 45, SIDE], FLOOR]),
    d('Upper body', 'Back, chest and shoulders', [['bandSeatedRow', 3, '10-15', 60], ['inclinePushUp', 3, '8-12', 60], ['bandPulldown', 3, '10-15', 60], ['xBandedShoulderPress', 2, '10-12', 60], ['bandPullApart', 2, '12-15', 45], FLOOR]),
    d('Full body', 'Hips, legs and core', [['xBodyweightSquat', 3, '12-15', 60], ['singleLegBridge', 3, '8-12', 60, LEG], ['bandRow', 3, '10-15', 60], ['bandedWalk', 2, '12', 45, SIDE], ['pallofBand', 2, '10', 45, SIDE], FLOOR]),
  ], READY),

  /* ---- Pregnant Mommy ---- */
  P('pregnant', 'preg-gym2', 'Pregnant Mommy', null, 2, 'Two full-body gym days.', [
    d('Legs & back', 'Full body', [['legPress', 3, '10-12', 90], ['cableRow', 3, '10-12', 75], ['hipAbduction', 2, '12-15', 60], ['inclinePushUp', 2, '8-12', 60], ['pallof', 2, '10', 45, SIDE], FLOOR]),
    d('Glutes & shoulders', 'Full body', [['xCablePullThrough', 3, '10-12', 75], ['latPulldown', 3, '10-12', 75], ['sitToStand', 2, '10-12', 60], ['dbShoulderPress', 2, '10-12', 75], ['birdDog', 2, '8', 45, SIDE], FLOOR]),
  ], PREG),
  P('pregnant', 'preg-gym3', 'Pregnant Mommy, 3 days', null, 3, 'Legs and glutes, back and arms, core and glutes.', [
    d('Legs & glutes', 'Lower body', [['legPress', 3, '10-12', 90], ['xCablePullThrough', 3, '10-12', 75], ['seatedLegCurl', 2, '10-12', 60], ['hipAbduction', 2, '12-15', 60], FLOOR]),
    d('Back & arms', 'Upper body', [['cableRow', 3, '10-12', 75], ['latPulldown', 2, '10-12', 75], ['inclinePushUp', 2, '8-12', 60], ['dbShoulderPress', 2, '10-12', 75], ['curl', 2, '10-12', 45], FLOOR]),
    d('Core & glutes', 'Hips and core', [['gobletSquat', 3, '10-12', 75], ['cableKickback', 2, '10-12', 60, LEG], ['pallof', 2, '10', 45, SIDE], ['birdDog', 2, '8', 45, SIDE], ['catCamel', 2, '8', 30], FLOOR]),
  ], PREG),
  P('pregnant', 'preg-home2', 'Pregnant Mommy at Home', 'bands', 2, 'Two full-body days with a chair and a band.', [
    d('Legs & back', 'Full body', [['sitToStand', 3, '10-12', 60], ['bandSeatedRow', 3, '10-12', 60], ['sideLyingAbd', 2, '10-12', 45, SIDE], ['wallPushUp', 2, '10-12', 60], ['pallofBand', 2, '10', 45, SIDE], FLOOR]),
    d('Glutes & shoulders', 'Full body', [['splitSquatSupported', 2, '8-10', 60, LEG], ['bandPulldown', 3, '10-12', 60], ['gluteKickback', 2, '10-12', 45, SIDE], ['xBandedShoulderPress', 2, '10-12', 60], ['birdDog', 2, '8', 45, SIDE], FLOOR]),
  ], PREG),
  P('pregnant', 'preg-home3', 'Pregnant Mommy at Home, 3 days', 'bands', 3, 'Legs and glutes, back and arms, core and glutes.', [
    d('Legs & glutes', 'Lower body', [['sitToStand', 3, '10-12', 60], ['splitSquatSupported', 2, '8-10', 60, LEG], ['clamshell', 3, '12-15', 45, SIDE], ['xBandedCalfRaise', 2, '12-15', 45], FLOOR]),
    d('Back & arms', 'Upper body', [['bandSeatedRow', 3, '10-12', 60], ['wallPushUp', 3, '10-12', 60], ['bandPulldown', 2, '10-12', 60], ['xBandedShoulderPress', 2, '10-12', 60], ['bandCurl', 2, '10-12', 45], FLOOR]),
    d('Core & glutes', 'Hips and core', [['xBandedSquat', 2, '10-12', 60], ['sideLyingAbd', 2, '10-12', 45, SIDE], ['gluteKickback', 2, '10-12', 45, SIDE], ['pallofBand', 2, '10', 45, SIDE], ['birdDog', 2, '8', 45, SIDE], ['catCamel', 1, '8', 30], FLOOR]),
  ], PREG),

  /* ---- Postnatal Mommy ---- */
  P('first', 'first', 'Postnatal Mommy: First Weeks', 'none', 3, 'Pelvic floor, gentle core and short walks.', [
    d('Core & walk', 'Gentle', [FLOOR, ['posteriorPelvicTilt', 2, '8', 45], ['walk', 1, '10 min', 0, 'Easy. Shorter is fine.']]),
    d('Gentle core', 'Gentle', [FLOOR, ['posteriorPelvicTilt', 2, '8', 45], ['heelSlide', 2, '8', 45, LEG], ['walk', 1, '10 min', 0, 'Easy. Shorter is fine.']]),
    d('Hips & walk', 'Gentle', [FLOOR, ['sideLyingAbd', 1, '8', 45, SIDE], ['heelSlide', 1, '8', 45, LEG], ['walk', 1, '10 min', 0, 'Easy. Shorter is fine.']]),
  ], FIRST),
  P('postnatal', 'post-gym2', 'Postnatal Mommy', null, 2, 'Two full-body gym days, light to start.', [
    d('Legs & back', 'Full body', [['legPress', 2, '10-12', 90], ['cableRow', 2, '10-12', 75], ['gluteBridge', 2, '10-12', 60], ['hipAbduction', 2, '12-15', 60], ['pallof', 2, '10', 45, SIDE], FLOOR]),
    d('Glutes & shoulders', 'Full body', [['xCablePullThrough', 2, '10-12', 75], ['latPulldown', 2, '10-12', 75], ['sitToStand', 2, '10-12', 60], ['inclinePushUp', 2, '8-12', 60], ['birdDog', 2, '8', 45, SIDE], FLOOR]),
  ], POST),
  P('postnatal', 'post-gym3', 'Postnatal Mommy, 3 days', null, 3, 'Legs and glutes, back and arms, core and glutes.', [
    d('Legs & glutes', 'Lower body', [['legPress', 2, '10-12', 90], ['gluteBridge', 3, '10-12', 60], ['seatedLegCurl', 2, '10-12', 60], ['hipAbduction', 2, '12-15', 60], FLOOR]),
    d('Back & arms', 'Upper body', [['cableRow', 3, '10-12', 75], ['latPulldown', 2, '10-12', 75], ['inclinePushUp', 2, '8-12', 60], ['dbShoulderPress', 2, '10-12', 75], ['curl', 2, '10-12', 45], FLOOR]),
    d('Core & glutes', 'Hips and core', [['posteriorPelvicTilt', 2, '10', 45], ['gobletSquat', 2, '10-12', 75], ['cableKickback', 2, '10-12', 60, LEG], ['pallof', 2, '10', 45, SIDE], ['birdDog', 2, '8', 45, SIDE], FLOOR]),
  ], POST),
  P('postnatal', 'post-home2', 'Postnatal Mommy at Home', 'bands', 2, 'Two full-body days with a chair and a band.', [
    d('Legs & back', 'Full body', [['sitToStand', 2, '10-12', 60], ['bandSeatedRow', 2, '10-12', 60], ['gluteBridge', 2, '10-12', 60], ['wallPushUp', 2, '10-12', 60], ['pallofBand', 2, '10', 45, SIDE], FLOOR]),
    d('Glutes & shoulders', 'Full body', [['splitSquatSupported', 2, '8-10', 60, LEG], ['bandPulldown', 2, '10-12', 60], ['sideLyingAbd', 2, '10-12', 45, SIDE], ['xBandedShoulderPress', 2, '10-12', 60], ['birdDog', 2, '8', 45, SIDE], FLOOR]),
  ], POST),
  P('postnatal', 'post-home3', 'Postnatal Mommy at Home, 3 days', 'bands', 3, 'Legs and glutes, back and arms, core and glutes.', [
    d('Legs & glutes', 'Lower body', [['sitToStand', 2, '10-12', 60], ['gluteBridge', 3, '10-12', 60], ['splitSquatSupported', 2, '8-10', 60, LEG], ['clamshell', 2, '12-15', 45, SIDE], FLOOR]),
    d('Back & arms', 'Upper body', [['bandSeatedRow', 3, '10-12', 60], ['wallPushUp', 2, '10-12', 60], ['bandPulldown', 2, '10-12', 60], ['xBandedShoulderPress', 2, '10-12', 60], ['bandCurl', 2, '10-12', 45], FLOOR]),
    d('Core & glutes', 'Hips and core', [['posteriorPelvicTilt', 2, '10', 45], ['heelSlide', 2, '10', 45, LEG], ['bandedWalk', 2, '10', 45, SIDE], ['pallofBand', 2, '10', 45, SIDE], ['birdDog', 2, '8', 45, SIDE], FLOOR]),
  ], POST),
]);
const BY = Object.fromEntries(MOMMY_PLANS.map(p => [p.id, p]));
export const mommyById = id => BY[id] || null;
/** A plan whose name says something about her health: never sent to a coach, the chat server or a shared screen. */
export const isPrivatePlan = id => String(id || '').startsWith('mom-');
/** A set that stays on this phone: one of those moves, logged since she first started such a plan. */
export const staysHere = (S, s) => !!(S?.momSince && s && s.at >= S.momSince && PRIVATE_EX.includes(s.ex));
/** Exercises left out of what a coach receives while such a plan is on: on their own they would point to it. */
export const PRIVATE_EX = Object.freeze(['pelvicFloorActivation', 'posteriorPelvicTilt', 'heelSlide']);

/* ---------- What may ever stand in for a move in these plans ----------
   The app swaps moves for missing kit, a sore area or her own choice. The usual search is by muscle and brought in sprint
   starts, ab wheels and planks (independent check, 29 Dec 2026). So here it is the other way round: only this list may come
   in, and when nothing on it fits the row is left out. [J], for the clinician to confirm. */
const idsOf = f => MOMMY_PLANS.filter(p => p.family === f).flatMap(p => p.plan.flatMap(d => d.items.map(i => i[0])));
const STAND_INS = ['wallSit', 'xBodyweightSquat', 'sitToStand', 'splitSquatSupported', 'calfRaise', 'seatedCalf', 'xBandedCalfRaise', 'legExtension', 'fireHydrant', 'gluteKickback', 'sideLyingAbd', 'clamshell', 'bandedWalk', 'standingKneeRaise',
  'bandRow', 'bandSeatedRow', 'bandPulldown', 'bandPullApart', 'xMachineHighRow', 'xMachineIsoRow', 'xCloseGripLatPulldown', 'dbRow', 'facePull', 'wallPushUp', 'inclinePushUp', 'wallSlide', 'xStandingDumbbellShoulderPress', 'dbShoulderPress',
  'lateralRaise', 'xSeatedLateralRaise', 'curl', 'hammerCurl', 'bandCurl', 'cableCurl', 'pushdown', 'bandPushdown', 'birdDog', 'catCamel', 'quadrupedRock', 'walk', 'bikeEasy'];
const ALLOWED = { pregnant: new Set([...idsOf('pregnant'), ...STAND_INS]), postnatal: new Set([...idsOf('postnatal'), ...STAND_INS]), first: new Set(idsOf('first')) };
/** Every library move that may not come into the plan she is on. Empty for Getting Ready and for every other programme. */
export function outOfPlan(id, lib) { const ok = ALLOWED[mommyById(id)?.family]; return ok ? Object.keys(lib || {}).filter(k => !ok.has(k)) : []; }

const WEEK = 7 * 864e5;
/** Weeks since the birth, at least: the lowest week of the answer she picked, plus the time since she picked it. null = not said. */
export function weeksSince(S, now) {
  const pp = cardOf(S)?.detail?.postpartum, lo = { 'w0-6': 0, 'w6-12': 6, 'm3-6': 13, 'm6-12': 26, 'm12+': 52 }[pp?.since];
  return lo == null ? null : lo + Math.max(0, Math.floor((now - (pp.at ?? now)) / WEEK));
}
export const POSTNATAL_FROM = 6; // weeks. NHS and POGP: nothing heavier than the baby until then after a caesarean; used for every birth [J]
const NEEDS = { ready: null, pregnant: 'LS-PRE-WEEK', first: 'LS-POST-GRADE', postnatal: 'LS-POST-GRADE' };
export const familyLive = (f, live = ruleLive) => !!f && (NEEDS[f] === null || live(NEEDS[f]));

/** Which family fits what she told the app, or null. Nothing is guessed: two answers that disagree, an unclear tick, a
 *  care-team limit, a warning sign or an age under 18 (or not given) all give null. */
export function familyFor(S, now) {
  const r = resolve(S, { now }), st = r.stages, age = +S?.profile?.age || 0;
  if (age < 18 || st.unclear || r.restrictions.careLimit || S?.profile?.maternalHelp?.open) return null;
  if (st.pregnant) return st.postpartum ? null : 'pregnant';
  if (st.postpartum) return (weeksSince(S, now) ?? 0) >= POSTNATAL_FROM ? 'postnatal' : 'first';
  if (st.breastfeeding) return null; // when the birth was is not known: the general guards stay on
  return st.trying && !quietNow(S, now) ? 'ready' : null;
}
// A pregnancy that ended in the last 12 weeks: nothing about preparing for the next one is brought up by the app [J].

/** What Home and Training may offer: null | { family, plans }. Never the family she is on already. */
export function offerFor(S, now, live = ruleLive) {
  const f = familyFor(S, now); if (!familyLive(f, live) || mommyById(S?.program?.id)?.family === f) return null;
  const home = ['none', 'dumbbells', 'bands', 'home'].includes(S?.profile?.trainPlace);
  return { family: f, plans: MOMMY_PLANS.filter(p => p.family === f).sort((a, b) => (home ? (b.home ? 1 : 0) - (a.home ? 1 : 0) : (a.home ? 1 : 0) - (b.home ? 1 : 0))) };
}
/** Home asks once for each family; "No thanks" is kept. Training keeps the plans in its list. */
export const homeOffer = (S, now, live) => { const o = offerFor(S, now, live); return o && !S.mommyNo?.[o.family] ? o : null; };
export const sayNo = (S, family, now) => { S.mommyNo = { ...(S.mommyNo || {}), [family]: now }; };
/** Does the plan she is on still fit? Checked whenever her answers change, so a pregnancy plan never outlives the pregnancy. */
export function stillFits(S, now, live = ruleLive) {
  const p = mommyById(S?.program?.id); if (!p) return !isPrivatePlan(S?.program?.id);
  const r = resolve(S, { now }), st = r.stages, held = r.restrictions.careLimit;
  if (!familyLive(p.family, live) || (+S?.profile?.age || 0) < 18) return false;
  if (p.family === 'ready') return st.trying && !st.pregnant && !st.unclear && !st.postpartum && !held;
  if (p.family === 'pregnant') return st.pregnant && !st.postpartum && !held;
  return !st.pregnant && !st.unclear && !held && st.postpartum && (p.family === 'first' || (weeksSince(S, now) ?? 0) >= POSTNATAL_FROM);
}

/* ---------- The safety question before a pregnancy or after-birth plan starts ----------
   Canadian guideline 2019 (pregnancy) and 2025 (after birth): reasons to speak to the maternity team first. Self-reported,
   not a clearance. Which one applies is never asked or kept. */
export const CHECK = Object.freeze({
  pregnant: Object.freeze(['Bleeding or leaking fluid', 'Early labour, or a weak or stitched cervix', 'High blood pressure or pre-eclampsia', 'A low-lying placenta', 'Twins or more', 'A baby growing slowly', 'More than one miscarriage, or an early birth before', 'A heart, lung, thyroid or kidney condition, diabetes, or an eating disorder', 'Bad anaemia, or feeling faint or breathless at rest']),
  after: Object.freeze(['Heavy or new bleeding', 'Fever, or a sore, hot or leaking wound', 'Strong tummy pain', 'Calf pain or swelling', 'Chest pain, or breathless at rest', 'High blood pressure', 'Dizziness or blackouts', 'Pelvic pain, or a heavy or bulging feeling below', 'A heart or kidney condition, or an eating disorder']),
});
export const checkFor = id => { const f = mommyById(id)?.family; return f === 'pregnant' ? CHECK.pregnant : f === 'first' || f === 'postnatal' ? CHECK.after : null; };
export const CHECK_NO = 'Speak to your midwife or doctor first. You can start when they say it is fine.';
