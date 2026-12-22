// Mind: coming back after a gap. 22 Dec 2026 (five-star, Mind).
// After a week or more with nothing done in Mind, the first thing a person used to see was the same screen as always,
// with a chart saying "Nothing logged in the last 7 days yet". This adds one short card: welcome back, nothing to catch
// up on, here is the smallest thing to do. It never counts the days away, never mentions a run that ended, and never
// asks why. One tap puts it away until the next gap. Pure; tests/mind-return.test.mjs.
// It is not shown while the low-mood care card is up (js/mood.js careDue): that card speaks first and alone.
import { careDue, dayKey } from './mood.js';
import { RETURN as SHARED, daysAway } from './return-rule.js'; // one gap and one day-count for Home, Mind and the barrier card (23 Dec 2026)

const DAY = 864e5;
/** gapDays: a week or more with no Mind activity. [J], the same number Home uses for its own "Welcome back"
 *  (js/homecontext.js RETURN_DAYS = 7). Not a clinical threshold: it only decides when a greeting shows. */
export const RETURN = Object.freeze({ gapDays: SHARED.gapDays });

const times = (xs, f = x => x?.at) => (Array.isArray(xs) ? xs : []).map(f).filter(t => Number.isFinite(t)); // a damaged list reads as empty
/** The last time anything was done in Mind (a mood check-in, a breathing session, a note, three good things, a
 *  visualisation, a parked worry, a wind-down tick), or null when there is nothing at all. Times in the future are
 *  ignored (a phone clock set wrong). */
export function lastActivity(S, now = Date.now()) {
  const noon = day => new Date(`${day}T12:00:00`).getTime();
  const all = [
    ...times(S?.moodLog, e => Math.max(e?.at || 0, e?.edited || 0) || undefined),
    ...times(S?.calm), ...times(S?.reflect?.notes), ...times(S?.reflect?.gratitude), ...times(S?.reflect?.imagery),
    ...times(S?.worry?.items), ...times(S?.mind),
    ...Object.keys(S?.mindPlus?.wind?.nights || {}).map(noon).filter(Number.isFinite),
  ].filter(t => t > 0 && t <= now);
  return all.length ? Math.max(...all) : null;
}

/**
 * The welcome-back card, or null. Null when: there is no earlier activity (a new person gets the empty states, not a
 * welcome back); the last activity is under a week ago; this gap's card was already put away; or the care card is due.
 */
export function returning(S, now = Date.now()) {
  const last = lastActivity(S, now); if (last == null) return null;
  const days = daysAway(last, now);
  if (days < RETURN.gapDays) return null;
  if (S?.mindPlus?.backSeen === last) return null;
  let care = null; try { care = careDue(S, now); } catch { care = null; }
  if (care) return null;
  return { last, title: 'Welcome back', body: 'Nothing to catch up on. What you saved before is still here, on this phone. Start wherever suits you today.',
    action: { id: 'breathe', label: 'Two minutes of slow breathing', minutes: 2 }, close: 'Not now' };
}

/** Put the card away for this gap. A later gap shows it again. Returns a new S.mindPlus. */
export function dismiss(mp, S, now = Date.now()) {
  const last = lastActivity(S, now); return { ...(mp || {}), backSeen: last ?? dayKey(now) };
}
