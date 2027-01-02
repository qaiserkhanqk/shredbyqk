// "Any limits on exercise?" → what daily workouts work around (audit fixes, 23 Dec 2026). Pure; tested in
// tests/limits.test.mjs.
//
// Audit finding 2: sign-up saved the answer as S.profile.limitation = { area: 'Knee' } (a Rehab area label), but the
// workout builder reads S.profile.pain (js/personal.js PAIN keys: shoulder, knee, back, elbow, wrist, hip) and the
// programme recommender filtered the label away (js/programs.js recommend keeps only PAIN keys). So a declared bad knee
// changed nothing in the workouts. Now the answer is carried into S.profile.pain, the same list "Anything hurting?"
// in Me edits, so it can be seen and un-ticked there.
// The map is the app's own judgement [J]: each Rehab area goes to the PAIN key whose avoid list covers that joint.
// Areas with no avoid list (neck, thigh, shin, ankle and foot, general) change no exercise; the plan says so.
import { areaKeys } from './train-guard.js';
export const LIMIT_TO_PAIN = Object.freeze({
  'Lower back': 'back', 'Upper back': 'back', Shoulder: 'shoulder', Elbow: 'elbow', 'Wrist & hand': 'wrist', Hip: 'hip', Pelvis: 'hip', Knee: 'knee',
});
/** PAIN keys for a limitation area label ([] when the builder has no avoid list for it). */
export const painKeysFor = area => (LIMIT_TO_PAIN[area] ? [LIMIT_TO_PAIN[area]] : []);
/** The recommender's `injuries` argument for this profile. */
export const injuriesOf = profile => [...new Set([...(profile?.pain || []), ...painKeysFor(profile?.limitation?.area)])];

/**
 * Carry the sign-up answer into profile.pain. Call after the limitation answer changes.
 * Keys this answer added are remembered in profile.painFromLimit, so changing the answer (another area, or "No")
 * takes back only what it added; a tick the person made under "Anything hurting?" is never removed here.
 */
export function carryLimitation(profile, now) {
  if (!profile) return [];
  const want = painKeysFor(profile.limitation?.area), mine = profile.painFromLimit || [], pain = new Set(profile.pain || []), had = new Set(profile.pain || []);
  for (const k of mine) if (!want.includes(k)) { pain.delete(k); if (profile.painSince) delete profile.painSince[k]; }
  for (const k of want) if (!pain.has(k)) { pain.add(k); profile.painSince = { ...(profile.painSince || {}), [k]: now }; }
  profile.pain = [...pain];
  // Only keys that were not already ticked by hand count as "added by this answer".
  const added = want.filter(k => mine.includes(k) || !had.has(k));
  if (added.length) profile.painFromLimit = added; else delete profile.painFromLimit;
  return want;
}
/** One plan line: what the workouts do about the limit. */
export function limitLine(profile) {
  const a = profile?.limitation?.area; if (!a) return null;
  // 23 Dec 2026 (merge): the session also works around the areas js/train-guard.js maps (neck, thigh, shin, ankle and foot).
  return (painKeysFor(a).length || areaKeys(a).length) ? `Workouts skip moves that load your ${a.toLowerCase()}.` : `No set list of moves to skip for ${a.toLowerCase()} yet: tap "This hurts" on any exercise.`;
}

/**
 * "It no longer hurts" (the chip in Me, or "Better" on the weekly question). 1 Jan 2027: only profile.pain was cleared, so the
 * same area said at sign-up (limitation, injuryArea) kept its moves out for good. Takes back every answer about this area.
 * A running rehab plan still protects it (js/train-guard.js painAreas). Nothing is written as "no limits".
 */
export function clearPain(profile, key, now = Date.now()) {
  if (!profile || !key) return;
  const about = a => areaKeys(a).includes(key) || painKeysFor(a).includes(key);
  profile.pain = (profile.pain || []).filter(k => k !== key); profile.painCleared = { ...(profile.painCleared || {}), [key]: now };
  delete profile.painSince?.[key]; delete profile.painSame?.[key];
  const lim = profile.limitation; if (lim && about(typeof lim === 'object' && !Array.isArray(lim) ? lim.area : lim)) delete profile.limitation;
  if (profile.injuryArea && about(profile.injuryArea)) delete profile.injuryArea;
  const left = (profile.painFromLimit || []).filter(k => k !== key); if (left.length) profile.painFromLimit = left; else delete profile.painFromLimit;
}
