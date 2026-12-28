// Equipment setups: Gym, Home, Travel (QK, 2026-12-05: "like MacroFactor Workouts / Fitbod"). Pure; tested by
// tests/setups.test.mjs.
//
// The lifter picks where they train today. Each setup has its own equipment list (and heaviest dumbbells), and today's
// session swaps anything that needs missing equipment for the closest exercise for the same muscles (personal.js
// personalDay does the swap, so the rules are the same as for the "Where you train" chips and travel mode).
// Gym is the default and IS the existing "Where you train" list (profile.equip, profile.maxKg), so nothing changes for
// anyone who never picks another setup. Home and Travel keep their own lists in profile.setups. The last setup used
// is remembered (profile.setup).

export const SETUPS = Object.freeze([{ key: 'gym', label: 'Gym' }, { key: 'home', label: 'Home' }, { key: 'travel', label: 'Travel' }]);
/** Equipment that can be ticked for a setup (keys of personal.js EQUIP). */
export const ITEMS = Object.freeze([
  { key: 'barbell', label: 'Barbell' }, { key: 'dumbbells', label: 'Dumbbells' }, { key: 'bands', label: 'Bands' },
  { key: 'bench', label: 'Bench' }, { key: 'pullup', label: 'Pull-up bar' }, { key: 'cable', label: 'Cable' },
  { key: 'machines', label: 'Machines' }, { key: 'kettlebell', label: 'Kettlebells' },
]);
/** Starting lists for a setup the lifter hasn't edited yet. Empty = bodyweight only. */
export const DEFAULTS = Object.freeze({ home: Object.freeze({ equip: ['dumbbells', 'bands'], dbMax: null }), travel: Object.freeze({ equip: [], dbMax: null }) });

// "Just today" kit from "Something changed?" (QK master prompt rev 3, 17 Dec 2026): profile.setupToday = { key, day }
// (day = Date#toDateString). It applies on that date only and never changes the setup chosen for every day.
const todayOnly = (profile, now) => (profile.setupToday && profile.setupToday.day === new Date(now).toDateString() && SETUPS.some(s => s.key === profile.setupToday.key) ? profile.setupToday.key : null);
// 25 Dec 2026 (Pakistan and UAE fit): what the member said at sign-up reaches the set-ups. Sign-up asks "Gym or Home",
// then at home "Nothing · Dumbbells · Bands" (profile.trainPlace: gym | none | dumbbells | bands). That answer chose
// the programme but never reached this file: a member who said "Home, nothing" still started on the Gym set-up, and
// her Home set-up assumed dumbbells and bands. Now, until she picks a set-up or edits the Home list herself:
//   - the set-up in use is Home when she said she trains at home;
//   - the Home list is exactly what she said: nothing (bodyweight only), dumbbells, or bands.
// Anything she has chosen since (profile.setup, profile.setups.home) always wins; nothing saved is changed.
const HOME_KIT = Object.freeze({ none: [], dumbbells: ['dumbbells'], bands: ['bands'] });
/** The Home kit said at sign-up, or null when she said Gym or nothing yet. */
export const signupHomeKit = (profile = {}) => (Object.hasOwn(HOME_KIT, profile.trainPlace) ? HOME_KIT[profile.trainPlace] : null);
export const setupKey = (profile = {}, now = Date.now()) => todayOnly(profile, now) || (SETUPS.some(s => s.key === profile.setup) ? profile.setup : signupHomeKit(profile) ? 'home' : 'gym');
export const setupLabel = key => SETUPS.find(s => s.key === key)?.label || 'Gym';

/** One setup's settings: { equip: [keys], dbMax } (Gym reads the existing profile fields). */
export function setupOf(profile = {}, key = setupKey(profile)) {
  if (key === 'gym') return { equip: profile.equip || [], dbMax: profile.maxKg?.dumbbells || null, full: !(profile.equip || []).length };
  const said = key === 'home' && !profile.setups?.home ? signupHomeKit(profile) : null; // sign-up's answer, until she edits the Home list
  const c = profile.setups?.[key] || (said ? { equip: said, dbMax: null } : DEFAULTS[key]) || { equip: [] };
  return { equip: [...(c.equip || [])], dbMax: c.dbMax || null, full: false };
}

/**
 * The equipment list in use for the current setup, as personal.js canDo reads it, or undefined for Gym (the caller
 * keeps its existing rule). Home or Travel with nothing ticked = bodyweight only (['none']).
 */
export function setupEquip(profile = {}) {
  const key = setupKey(profile); if (key === 'gym') return undefined;
  const eq = setupOf(profile, key).equip.filter(k => ITEMS.some(i => i.key === k));
  return eq.length ? eq : ['none'];
}

/** Heaviest weights for the current setup ({ dumbbells: 20 }) for personal.js capLoad. */
export function maxKgFor(profile = {}) {
  const key = setupKey(profile); if (key === 'gym') return profile.maxKg || {};
  const c = setupOf(profile, key);
  return c.dbMax > 0 && c.equip.includes('dumbbells') ? { dumbbells: c.dbMax } : {};
}

/** Save one setup (Home or Travel) into the profile; returns the new profile.setups. Gym is edited in the profile. */
export function saveSetup(profile = {}, key, { equip, dbMax } = {}) {
  if (key === 'gym' || !DEFAULTS[key]) return profile.setups || {};
  const cur = setupOf(profile, key);
  const next = { equip: (equip ?? cur.equip).filter(k => ITEMS.some(i => i.key === k)), dbMax: dbMax === undefined ? cur.dbMax : dbMax > 0 ? +dbMax : null };
  return { ...(profile.setups || {}), [key]: next };
}

/** A short summary of a setup's equipment: "Dumbbells up to 20 kg, Bands" / "Bodyweight only" / "Full gym". */
export function summary(profile = {}, key = setupKey(profile)) {
  const c = setupOf(profile, key);
  if (key === 'gym' && c.full) return 'Full gym';
  if (!c.equip.length) return 'Bodyweight only';
  return ITEMS.filter(i => c.equip.includes(i.key)).map(i => (i.key === 'dumbbells' && c.dbMax ? `Dumbbells up to ${c.dbMax} kg` : i.label)).join(', ');
}
