// Who sees Cycle as a feature: one rule for Me, the sign-up offer, the Home card and Longevity's records
// (journey brief check 19, 19 Dec 2026). Pure; tests/journey-longevity.test.mjs.
//
// Two different things, never mixed up:
//   hiding the feature   S.prefs.cycleHidden: Cycle is not offered or shown anywhere (Me, sign-up, Home card,
//                        Longevity). Her saved data is untouched; clearing the preference brings it back.
//   hiding the details   "Hide details on Home" (localStorage qk_cycle_home_discreet, js/app.js drawHomeCycle): only the
//                        Home card goes plain ("Open Cycle"). The feature, the Longevity row and Cycle itself stay.
// The age and sex rules are the ones Cycle already uses (js/app.js applyCycleFlag and cycleEligible): it is never
// OFFERED to a man (his own sign-up answer) and never shown to anyone known to be under 18 (an exact age or the
// under-18 band). Someone who already tracks or has saved periods keeps their own records (20 Dec 2026).

/** Known to be under 18: an exact age below 18, or the under-18 age band. Unknown age is not "under 18". */
export const isMinor = (p = {}) => p.ageBand === 'under18' || (p.age != null && p.age !== '' && Number.isFinite(+p.age) && +p.age < 18);

/** The person chose to hide the Cycle feature. */
export const cycleHidden = S => !!S?.prefs?.cycleHidden;

/** Can Cycle appear at all for this person (before asking whether she uses it)? */
export const cycleAllowed = S => { const p = S?.profile || {}; return !cycleHidden(S) && p.gender !== 'man' && !isMinor(p); };

/** Offer Cycle (Me's entry, the sign-up offer): a woman aged 18+ (age known), and the feature not hidden. */
export const cycleOffered = S => { const p = S?.profile || {}; return cycleAllowed(S) && p.gender === 'woman' && +p.age >= 18; };

/**
 * The Cycle row in Longevity's records: allowed, and it applies to her (a female profile, saved periods, tracking on).
 * tracking: the cycleTracking flag when the caller knows it.
 */
export const cycleRowShown = (S, { tracking = false } = {}) => {
  const p = S?.profile || {};
  if (cycleHidden(S) || isMinor(p)) return false;
  // 20 Dec 2026 (integrator): someone who already tracks, or has saved periods, keeps their own records whatever the
  // gender answer says (the old Longevity row showed them; trans men and others track cycles). Only the OFFER is
  // limited to adult women (cycleOffered).
  if (ownCycleData(S, tracking)) return true;
  return cycleAllowed(S) && p.sex === 'female';
};
/** The person already uses Cycle: tracking on, or saved periods. */
export const ownCycleData = (S, tracking = false) => !!tracking || !!S?.cycle?.on || !!S?.cycle?.periods?.length;

/** The Home card: tracking switched on and the feature not hidden. Hiding the details on Home is a separate choice. */
export const cycleHomeCard = (S, { tracking = false } = {}) => !!tracking && !cycleHidden(S) && !isMinor(S?.profile || {});

/**
 * Me's way into Cycle (QK decision L, 20 Dec 2026). The privacy control "Show Cycle on Home and in Longevity", in the
 * Cycle screen itself, sets S.prefs.cycleHidden. Hiding it takes Cycle off Home, Longevity and the sign-up offer; it
 * never deletes anything and never locks anyone out of their own records: whoever already tracks or has saved periods
 * still reaches Cycle from Me ("Private tools: Cycle"), where the same switch brings it back. The age rule is unchanged.
 */
export const cycleEntry = (S, { tracking = false } = {}) => !isMinor(S?.profile || {}) && (cycleOffered(S) || ownCycleData(S, tracking));
/** Show the privacy switch in the Cycle screen: whenever Cycle is in use or holds records. */
export const cycleSwitchShown = (S, { tracking = false } = {}) => !isMinor(S?.profile || {}) && ownCycleData(S, tracking);
