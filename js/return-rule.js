// Coming back after a gap: one rule (audit 2026-12-22, journey finding 9).
//
// Before: Home used 7 days, Mind 7, the "What fits this week?" card 14, the follow-up card one empty calendar week,
// and the coach line counted the days out loud ("It's been 9 days"). Now every greeting uses the one gap and the one
// way of counting below, at most one coming-back message shows in a visit, and none of them says how long it has been.
//
//   gapDays 7   [J] a week or more with nothing recorded is a "return". A judgement about when a greeting helps; not a
//               clinical or training threshold. The come-back LOAD ramp (js/personal.js welcomeBack: 14, 28, 56 days)
//               is a training rule with its own source and is not changed here.
//   Counting    whole calendar days between the last day with something recorded and today, on the phone's clock.
//   Voice       no day counts, no run of days, no "never miss twice". A missed day is normal.
export const RETURN = Object.freeze({ gapDays: 7 });

const startOf = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
/** Whole calendar days from `last` (ms) to `now`; null when there is no earlier day or it lies in the future. */
export function daysAway(last, now = Date.now()) {
  if (!Number.isFinite(last) || !(last > 0) || last > now) return null;
  return Math.round((startOf(now) - startOf(last)) / 864e5);
}
/** The same, from a 'YYYY-MM-DD' key. */
export const daysAwayKey = (key, now = Date.now()) => { if (typeof key !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(key)) return null; const [y, m, d] = key.split('-').map(Number); return daysAway(new Date(y, m - 1, d).getTime(), now); };
export const isReturn = days => Number.isFinite(days) && days >= RETURN.gapDays;

/** At most one coming-back message a visit. The card that asks what fits this week goes first; then Home's way-back card;
 *  then the follow-up card; Home's own line shows only after something is done today, so it never meets the others at the
 *  door. 27 Dec 2026: the way-back card joined this order (js/barrier.js returnNow decides). */
export const returnOwner = ({ barrier = false, comeback = false, followUp = false } = {}) => (barrier ? 'barrier' : comeback ? 'comeback' : followUp ? 'followUp' : null);

/** The coach line when nothing may invite them back (js/motivate.js returnHold): a welcome, and no training in it. */
export const STILL_HERE = 'Welcome back. Your previous progress is still here.';

/**
 * Home's one line under the greeting when the member has not trained today (was nudgeLine's tail in js/app.js).
 * since: whole days since the last session (null: never). Says nothing about how many days. held: see STILL_HERE.
 */
export function lapseLine(since, { held = false } = {}) {
  if (!Number.isFinite(since) || since < 2) return null;
  if (held) return STILL_HERE;
  if (since === 2) return 'A missed day is normal. Even ten minutes counts today.';
  return isReturn(since) ? 'Welcome back. One short session today is a good start.' : 'No guilt. One short session today and you are back in it.';
}
/** After a session today: the same warm line for everyone, with no run of days in it. */
export const DONE_LINE = 'Session done today. That\'s a vote for the person you\'re becoming.';
