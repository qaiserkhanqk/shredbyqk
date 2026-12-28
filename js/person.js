// Who the plan is for: age and sex, and what the app does when either is not known (audit fixes, 23 Dec 2026).
// Pure: no DOM, storage or clock. Tested in tests/person.test.mjs.
//
// Audit finding 1 (docs/audit/2026-12-22/01-journey-tracking-memory.md): sign-up could be passed without gender or age,
// the blank profile starts with sex 'male' (js/store.js) and under-18 limits needed a stored age, so a 15-year-old girl
// who skipped the screen got adult male rules; an age under 13 was dropped without a word.
// Now:
//   • sign-up needs both answers ("Other or prefer not to say" is an answer for the first);
//   • under 13, sign-up stops with a kind message (the app is for ages 13 and over; MIN_AGE was already the input's
//     minimum and the lowest age the app kept). Under-18 rules are unchanged;
//   • a stored sex counts only when the person gave it. S.profile.sexGiven === false marks "never answered" or
//     "prefer not to say" (set by sign-up, the Sex setting and, for older members, markSexGiven at start-up). The
//     stored value stays 'male' there so the many older readers keep working; readers that must not guess use
//     sexOf() and get null. A profile without the mark (test data, older code) reads as before;
//   • age unknown means the stricter under-18 training limits apply (js/youth.js isYouth) [J: stricter of the two].
export const MIN_AGE = 13, MAX_AGE = 99;
export const UNDER13_TEXT = 'Shred is for ages 13 and over, so it can\'t build a plan for you yet. A parent, guardian or PE teacher can help you stay active. Nothing you entered has been kept.';
export const ABOUT_NEED = { both: 'Two answers first: which describes you, and your age.', gender: 'One answer first: which best describes you?', age: 'One answer first: your age. It sets safe training limits.', decimal: 'Use whole years: the age you have already turned.' };

export const WHOLE_AGE_TEXT = 'Use whole years: the age you have already turned.';
/** Reads a typed age. → { ok, years } | { under13: true } | { empty: true } | { bad: true } | { bad: true, decimal: true }
 *  26 Dec 2026 (launch audit A01): completed years only. It used to round, so 12.7 passed as 13 and 17.7 as an adult. */
export function readAge(v) {
  if (v === '' || v == null) return { empty: true };
  const n = Math.floor(+v);
  if (+v > 0 && (typeof v === 'number' ? !Number.isInteger(v) : !/^\s*\d+\s*$/.test(String(v)))) return n < MIN_AGE ? { under13: true } : { bad: true, decimal: true };
  if (!Number.isFinite(n) || n <= 0) return { bad: true };
  if (n < MIN_AGE) return { under13: true };
  if (n > MAX_AGE) return { bad: true };
  return { ok: true, years: n };
}
/** An age already stored with a decimal: rounded down to completed years, and the sign-up band with it. From a restored
 *  file it is refused instead: the age is left out and the app asks (an unknown age gets the stricter under-18 limits).
 *  Returns true when it changed the profile. */
export function settleAge(p, { restored = false } = {}) {
  if (!p || p.age == null || p.age === '' || Number.isInteger(+p.age)) return false;
  const n = Math.floor(+p.age);
  if (restored || !(n > 0)) { delete p.age; delete p.ageSetAt; delete p.ageBand; return true; }
  p.age = n; if (p.ageBand) p.ageBand = n >= 18 ? '18+' : 'under18';
  return true;
}
/** What the About step still needs before Next: null, or 'both' | 'gender' | 'age' | 'under13' | 'decimal'. */
export function aboutMissing({ gender, age } = {}) {
  const a = readAge(age);
  if (a.under13) return 'under13';
  if (a.decimal) return 'decimal';
  const g = !gender, y = !a.ok;
  return g && y ? 'both' : g ? 'gender' : y ? 'age' : null;
}

/** Did the person give their sex (sign-up answer Woman or Man, or the Sex setting chosen by hand)? */
export const sexKnown = p => !!p && p.sexGiven !== false && (p.sex === 'female' || p.sex === 'male');
/** For a member who joined before the mark existed: given when sign-up heard Woman or Man, or the stored value is
 *  'female' (the blank profile starts as 'male', so 'female' was chosen). Returns true when it changed the profile. */
export function markSexGiven(p) {
  if (!p || p.sexGiven !== undefined || !(p.aboutDone || p.planAcceptedAt || p.startedAt || p.signedUp)) return false;
  p.sexGiven = p.gender === 'woman' || p.gender === 'man' || p.sex === 'female';
  return true;
}
/** 'female' | 'male' | null. null = not given, or "Other or prefer not to say": readers use neutral handling. */
export const sexOf = p => (sexKnown(p) ? p.sex : null);
/** They chose "Other or prefer not to say": an answer, so the app does not ask again. */
export const sexDeclined = p => p?.gender === 'other';
/** A usable age is on file (or the sign-up band says adult). */
export const ageKnown = p => (+p?.age >= MIN_AGE && +p.age <= 120) || p?.ageBand === '18+' || p?.ageBand === 'under18';
/** Should Home ask (once, kindly)? Only people who were never asked or never answered. */
export const askSex = p => !!p && p.sexGiven === false && !sexDeclined(p);
export const askAge = p => !!p && !ageKnown(p);

/** Mifflin-St Jeor's sex term: +5 male, −161 female (Mifflin 1990, as js/nutrition.js already uses). Not given:
 *  the midpoint, −78 [J], so nobody is given the male number by default; the estimate says so (neutralNote). */
export const bmrSexTerm = p => (p?.sexGiven === false ? -78 : p?.sex === 'female' ? -161 : 5);
export const NEUTRAL_NOTE = 'Calories use a middle estimate until you add your sex in Me.';
