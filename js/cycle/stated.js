// "You told us" (QK brief, section 5 first visit, and section 6 table row 1): what she says about her own timing,
// e.g. "I usually sleep badly 3–4 nights before my period". Available on day one, with no history and no watch.
// Stored privately in the encrypted cycle state. Always labelled as stated; it is never shown, counted or reused as a
// detected pattern, and nothing here schedules anything by itself. She can add a reminder on a date and time she sets.
import { CycleError, hasConsent } from './model.js';
import { isDate, hm } from './dates.js';

export const STATED_TOPICS = Object.freeze({
  sleepBefore: { label: 'Sleep before my period', text: 'You told us the days before your period can be difficult for sleep. Would you like a wind-down?' },
});
export const STATED_LABEL = 'You told us';

/** Save or replace what she told us. nights: { min, max } nights before her period (1–10), optional. */
export function setStatedTiming(s, topic, { nights = null, note = null } = {}, { at = new Date().toISOString(), tz = null } = {}) {
  if (!hasConsent(s)) throw new CycleError('NO_CONSENT');
  if (!(topic in STATED_TOPICS)) throw new CycleError('INVALID_INPUT');
  if (nights != null && !(Number.isInteger(nights.min) && Number.isInteger(nights.max) && nights.min >= 1 && nights.max <= 10 && nights.min <= nights.max)) throw new CycleError('INVALID_INPUT');
  if (note != null && (typeof note !== 'string' || note.length > 280)) throw new CycleError('INVALID_INPUT');
  const prev = s.stated?.[topic];
  (s.stated ||= {})[topic] = { topic, nights: nights ? { min: nights.min, max: nights.max } : null, note: note || null, source: 'stated', at, tz, reminder: prev?.reminder || null };
  return s.stated[topic];
}
/** A reminder on a date and time SHE chose. Never derived from an estimate. */
export function setStatedReminder(s, topic, reminder) {
  const st = s.stated?.[topic]; if (!st) throw new CycleError('NOT_FOUND');
  if (reminder == null) { st.reminder = null; return st; }
  if (!isDate(reminder.date) || hm(reminder.time) == null) throw new CycleError('INVALID_INPUT');
  st.reminder = { date: reminder.date, time: reminder.time, chosenBy: 'user' };
  return st;
}
export function clearStatedTiming(s, topic) { if (s.stated) delete s.stated[topic]; return s; }

/** What to show for a stated topic: always labelled "You told us", never as detected. Null when nothing was said. */
export function statedTiming(s, topic = 'sleepBefore') {
  const st = s?.stated?.[topic]; if (!st) return null;
  const span = st.nights ? (st.nights.min === st.nights.max ? `${st.nights.min} nights` : `${st.nights.min}–${st.nights.max} nights`) : null;
  return { topic, label: STATED_LABEL, kind: 'stated', detected: false, nights: st.nights, reminder: st.reminder,
    summary: span ? `${STATED_LABEL}: sleep can be harder about ${span} before your period.` : `${STATED_LABEL}: sleep can be harder before your period.`,
    text: STATED_TOPICS[topic].text, availableNow: true };
}
