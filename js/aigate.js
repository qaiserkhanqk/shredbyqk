// Adults only for anything the app sends to an AI server (owner decision, 9 Dec 2026).
// The AI servers (tools/food-vision-server.mjs, tools/chat-assistant.mjs) run Google Gemini by default, and Google's
// Gemini API terms bar users under 18. So food-photo recognition, menu and label reading, "Ask Muhammad's AI", Muhammad's
// AI replies and his server voice are allowed only when the person is known to be 18 or over. Age unknown = not allowed.
// Search, barcode, voice typing (the phone's own) and manual logging never go to Gemini and stay on for everyone.
//
// Age: sign-up and Profile store whole years (S.profile.age) and, from this change, when they were entered
// (S.profile.ageSetAt). The age is counted forward from that date, so a 17-year-old unlocks on their own by the first
// anniversary of entering it (never early), or at once if they correct their age in Profile.
export const ADULT_AGE = 18;
export const MINOR_PHOTO_NOTE = 'Photo food recognition is for adults. Log by search, barcode or voice.';
const YEAR_MS = 365.2425 * 864e5;

/** Age in whole years today, or null when unknown. profile: { age, ageSetAt } */
export function ageNow(profile, now = Date.now()) {
  const a = Math.floor(+profile?.age);
  if (!(a > 0)) return null;
  const at = +profile?.ageSetAt;
  return a + (at > 0 && now > at ? Math.floor((now - at) / YEAR_MS) : 0);
}

/** True only when the person is known to be 18 or over. The "18 or over" sign-up band counts when no number is stored. */
export function isAdult(profile, now = Date.now()) {
  const a = ageNow(profile, now);
  if (a != null) return a >= ADULT_AGE;
  return profile?.ageBand === '18+';
}

// Where the current person's profile comes from (the app sets this at boot). Until set: unknown, so not allowed.
let source = () => null;
export function setAgeSource(fn) { source = typeof fn === 'function' ? fn : () => null; }

/** May the app send this person's data to an AI server right now? */
export function aiAllowed(now = Date.now()) {
  try { return isAdult(source(), now); } catch { return false; }
}

/** Throws before any network call when not allowed. */
export function requireAdult(now = Date.now()) {
  if (aiAllowed(now)) return;
  const e = new Error('under-18'); e.code = 'under-18'; throw e;
}
