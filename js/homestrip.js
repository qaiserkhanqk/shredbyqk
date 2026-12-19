// Home's compact measures strip (QK client-journey brief §2 step 4, 19 Dec 2026). Pure; js/scoreview.js draws it.
// Home shows at most three measures that have usable data, the ones closest to the client's goal first. A measure
// with no data is never shown as an empty ring or a 0: a new client gets one concrete invitation instead. The eight
// tiles and their explanations (js/homecard.js scoreTiles) stay one tap away under "All scores".
//
// Which measures matter for which goal is an owner judgement [J] (QK, 19 Dec 2026 brief: "prioritise what matters to
// the current goal"), not a clinical rule. Goal ids: js/journey.js PHYSICAL_GOALS (lose, muscle, recomp, strength) and
// AREA_GOAL (athlete); focus: S.profile.focus ('train' | 'recover' | 'calm').
export const STRIP_MAX = 3;
const BY_GOAL = Object.freeze({
  lose: ['nutrition', 'activity', 'workout'],
  muscle: ['workout', 'nutrition', 'recovery'],
  recomp: ['workout', 'nutrition', 'activity'],
  strength: ['workout', 'recovery', 'sleep'],
  athlete: ['workout', 'recovery', 'sleep'],
});
const BY_FOCUS = Object.freeze({ recover: ['recovery', 'workout', 'sleep'], calm: ['sleep', 'recovery', 'brain'] });
const DEFAULT = Object.freeze(['workout', 'nutrition', 'activity']);
// After the goal's own measures, any other measure with data, in the eight-tile order; the overall Health score last
// (it summarises the others, so it never pushes out one of them).
const REST = Object.freeze(['nutrition', 'activity', 'workout', 'sleep', 'recovery', 'brain', 'fitness', 'health']);

/** The order measures are considered in for this client. profile = S.profile. */
export function stripOrder(profile = {}) {
  const first = BY_GOAL[profile?.goal] || BY_FOCUS[profile?.focus] || DEFAULT;
  return [...new Set([...first, ...REST])];
}
/** Usable: a real value (an observed 0 counts; a missing value never does). */
export const usable = t => !!t && t.value != null && Number.isFinite(+t.value);
/**
 * tiles = homecard.scoreTiles(); returns { items: up to three tiles with usable data, invite: string|null }.
 * invite is set only when no measure has data yet: a concrete next step, never an empty ring.
 */
export function strip(tiles = [], profile = {}, { started = false } = {}) {
  const by = new Map(tiles.map(t => [t.key, t]));
  const items = stripOrder(profile).map(k => by.get(k)).filter(usable).slice(0, STRIP_MAX);
  return { items, invite: items.length ? null : started ? INVITE_MORE : INVITE };
}
export const INVITE = 'Your measures appear here after your first session, meal or check-in.';
// Something is logged but no measure has enough yet (one meal does not make a Nutrition score): say so, never claim
// nothing was done.
export const INVITE_MORE = 'Not enough records yet for a measure. All scores says what each one needs.';
