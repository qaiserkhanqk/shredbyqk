// Injury & Recovery brief §05 C and QA-014..018, 022, 034, 036 (25 Dec 2026, care helper).
// "Permitted tasks intersect, prohibitions combine": one filter that only ever REMOVES exercises or tests that a
// recorded restriction forbids. It never adds, swaps or changes a dose, and it never lifts a restriction.
//
// Status: mechanism only. The switch `irPermit` (js/launch-flags.js) ships OFF, because every list of exercise ids
// below is a judgement [J] that a physiotherapist has not reviewed. With the switch off the live exercise list is
// exactly what it was. Nothing in the app sets plan.care.avoid yet; it is the state a clinician's orders would fill.
import { GROUPS } from './rehab-scan-rules.js';
import { HAND_SUPPORT, loadsHands } from './ir-episodes.js';

/** Restriction tags a plan can carry in plan.care.avoid. Each removes the listed exercises from EVERY open plan. */
export const AVOID = Object.freeze({
  'weight-bearing': [...new Set([...GROUPS.standing, ...GROUPS.deepKneeLoad, ...GROUPS.running, ...GROUPS.jumping, 'stepUpBalance', 'heelToeWalk'])], // [J] nothing through the leg: standing work, leg press, step-ups
  'resisted-hamstring': ['nordic', 'lyingLegCurl', 'seatedLegCurl', 'slidingLegCurl', 'hamIso', 'rdl', 'singleLegRdl', 'gluteBridge', 'hamBridge'], // [J] loaded knee flexion and hamstring-dominant bridges
  'graft-sensitive': ['nordic', 'lyingLegCurl', 'seatedLegCurl', 'slidingLegCurl', 'hamIso'], // [J] donor-site loading after a hamstring graft
  'achilles-compression': [...GROUPS.tendonStretch, 'heelDrop', 'heelDropImpact'], // [J] stretches and heel drops below the step compress the insertion
  walking: ['walk', 'bandedWalk', 'heelToeWalk', 'runEasy', 'runSprints', 'aSkip', 'farmerCarry', 'suitcaseCarry'], // [J]
  impact: [...new Set([...GROUPS.running, ...GROUPS.jumping])],
  'hand-support': [...new Set([...HAND_SUPPORT, ...GROUPS.armWeightBearing])],
});
/** After a repair where only passive movement is allowed: the only exercises left in. [J] */
export const PASSIVE_OK = Object.freeze(['pendulum', 'elbowWristHandAROM']);
/** Movement checks that need the muscle to work, so they wait while only passive movement is allowed. [J] */
export const ACTIVE_TESTS = Object.freeze(['shoulderFlexion', 'shoulderAbduction', 'shoulderER', 'armHold', 'handBehindBack']);
export const GRAFTS = Object.freeze(['hamstring', 'patellar', 'quadriceps']);
const KNEE_BENDS = ['heelSlide', 'legPress', 'gobletSquat', 'stepUp', 'sitToStand', 'bikeEasy', 'squat', 'lunge', 'legExtension', 'wallSit'];

const NWB = /^\s*(none|no\b|nil|non[- ]?weight|nwb|no weight)/i;
/** The tags in force for one plan: what it was given, plus what its own recorded fields imply. */
export function avoidOf(plan = {}, cond = null) {
  const out = new Set((plan.care?.avoid || []).filter(t => t === 'passive-only' || AVOID[t]));
  const wb = plan.restrictions?.fields?.weightBearing;
  if (wb != null && NWB.test(String(wb))) out.add('weight-bearing');
  if (plan.noImpact) out.add('impact');
  // ACL reconstruction: until the graft is recorded, or while a hamstring graft has no recorded permission, nothing
  // that loads the donor site. A recorded patellar or quadriceps graft does not carry this tag.
  if (cond?.id === 'acl' && (!GRAFTS.includes(plan.graft) || (plan.graft === 'hamstring' && !plan.nordicAllowed))) out.add('graft-sensitive');
  return out;
}
const maxDegrees = dose => (String(dose || '').match(/\d{1,3}(?=\s*°)|\d{1,3}(?=\s*[–-]\s*\d{1,3}\s*°)/g) || []).map(Number).reduce((a, b) => Math.max(a, b), 0) || null;

/**
 * list: [[id, dose]] for one plan. also: the OTHER open plans (their tags apply here too; this plan's tags apply
 * to its own list as well). → { list, removed: [{ id, why }], review, ask }
 *   review  true when a non-empty list came in and nothing is left: the answer is a review, not a substitute.
 *   ask     what is missing ('graft-record'), so the screen can ask for the source record.
 */
export function permit(list = [], { plan = {}, cond = null, also = [] } = {}) {
  const own = avoidOf(plan, cond), tags = new Set(own);
  // Tags that travel to other open plans: the ones about a body part the other plan may load. The graft tag is about
  // this plan's own knee and stays with it.
  for (const o of also) for (const t of avoidOf(o.plan || o, o.cond || null)) if (t !== 'graft-sensitive' && t !== 'passive-only') tags.add(t);
  const cap = Number(plan.restrictions?.fields?.flexionLimitDeg) || null;
  const removed = [], out = [];
  for (const row of list) {
    const [id, dose] = row;
    let why = null;
    if (own.has('passive-only') && !PASSIVE_OK.includes(id)) why = 'passive-only';
    for (const t of tags) { if (why) break; if (AVOID[t]?.includes(id) || (t === 'hand-support' && loadsHands(id))) why = t; }
    // A dose that names a bend beyond the recorded limit is taken out whole. The two numbers are never joined up.
    if (!why && cap && KNEE_BENDS.includes(id)) { const d = maxDegrees(dose); if (d != null && d > cap) why = 'above-bend-limit'; }
    if (why) removed.push({ id, why }); else out.push(row);
  }
  return { list: out, removed, review: list.length > 0 && out.length === 0, ask: own.has('graft-sensitive') && !GRAFTS.includes(plan.graft) ? 'graft-record' : null };
}
/** May this exercise be done anywhere in the app (gym swap, search, an old link) with these plans open? */
export const exerciseAllowed = (id, plans = []) => plans.every(p => permit([[id, '']], { plan: p.plan || p, cond: p.cond || null }).removed.length === 0)
  && permit([[id, '']], { plan: {}, also: plans }).removed.length === 0;
/** May this movement check be offered? Active tests wait while only passive movement is allowed. */
export const testAllowed = (testId, plan = {}) => !((plan.care?.avoid || []).includes('passive-only') && ACTIVE_TESTS.includes(testId));
