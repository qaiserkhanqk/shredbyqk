// Sign-up answers that were stored and never used (audit 2026-12-22, journey finding 6). Each now has one plain use,
// or is no longer asked. Pure helpers; the hooks are one line each in the screens named below.
//
//   profile.wellbeing.time   "Best time for you" (wellbeing route) → the time the Sukoon reminder offers first
//                            (js/calm.js). The member still sees and can change the time before anything is set.
//   profile.email            optional email on the plan step → fills the coach sign-in box, so it is typed once
//                            (js/app.js, coach panel). Nothing is sent until the member presses "Email me a code".
//   S.pelvicTilt             last pelvic-tilt reading → shown beside the next reading, so a change can be seen.
//   profile.shifts           no longer asked (the question is hidden in sign-up); saved answers are kept, unused.
//   profile.minutesWanted    never asked by any screen; the two dead reads were removed. Session length is set per day
//                            under Me → Training ("Time I have").
//
// [J] The two clock times are a judgement, not a finding: a plain "morning" and "evening" default, shown to the member.
export const WELL_TIMES = { morning: '07:30', evening: '20:30' };
/** 'HH:MM' to offer first for the daily calm reminder, or null when the member gave no preference ("any"). */
export const wellTime = profile => WELL_TIMES[profile?.wellbeing?.time] || null;

/** The email given at sign-up, for the sign-in box. '' when none or not an email. */
export const signInEmail = profile => (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(profile?.email || '').trim()) ? String(profile.email).trim().toLowerCase() : '');

/** One short line comparing with the last saved reading; '' when there is none. Says what was measured, no verdict. */
export function lastTiltLine(prev, locale) {
  if (!prev || !Number.isFinite(+prev.deg) || !(+prev.at > 0)) return '';
  const d = new Date(+prev.at).toLocaleDateString(locale, { day: 'numeric', month: 'short' });
  return ` Last time (${d}): about ${Math.abs(+prev.deg)}°.`;
}
