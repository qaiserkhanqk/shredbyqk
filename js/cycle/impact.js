// Cycle Impact (QK brief, section 5): one optional question inside the private log.
//   "How much did cycle symptoms affect your usual activities today?"
//   0 = no disruption, 5 = some activities were harder, 10 = unable to do usual activities.
// No default. Integers 0–10 only. One value per owner (the state is one owner's) and local date, with the time it was
// observed, the time zone, where it came from and a revision count; earlier values stay in its history until deleted.
// It is only ever what she entered: never derived from a period, mood, wearable or skipped training. It is kept apart
// from the pain and bleeding impact answers (model.js IMPACT_QUESTIONS) and is not a symptom category, so pattern,
// forecast and score code never read it. A 7–10 answer may move support higher on the private Cycle screen only (an
// interface choice); it has no score, streak or ranking effect. Safety checks run whatever the answer, including 0.
import { CycleError, hasConsent } from './model.js';
import { isDate, addDays, diffDays } from './dates.js';

export const IMPACT_QUESTION = 'How much did cycle symptoms affect your usual activities today?';
export const IMPACT_ANCHORS = Object.freeze({ 0: 'No disruption', 5: 'Some activities were harder', 10: 'Unable to do usual activities' });
export const IMPACT_SOURCES = Object.freeze(['typed', 'checkin']);
export const IMPACT_RAISE_FROM = 7;

/** Save her answer for a local date. Re-saving the same date makes a new revision of that one value. */
export function logImpact(s, date, value, { today, at = new Date().toISOString(), tz = null, source = 'typed' } = {}) {
  if (!hasConsent(s)) throw new CycleError('NO_CONSENT');
  if (!isDate(date)) throw new CycleError('INVALID_DATE');
  if (today && date > today) throw new CycleError('FUTURE_DATE');
  if (!Number.isInteger(value) || value < 0 || value > 10) throw new CycleError('INVALID_INPUT');
  const store = (s.impact ||= {}), prev = store[date];
  const hist = [...(prev?.hist || [])];
  if (prev) hist.push({ value: prev.value, observedAt: prev.observedAt, tz: prev.tz, source: prev.source, rev: prev.rev });
  store[date] = { value, observedAt: at, tz, source: IMPACT_SOURCES.includes(source) ? source : 'typed', rev: (prev?.rev || 0) + 1, hist };
  return store[date];
}
/** Delete her answer for a date, history included. */
export function deleteImpact(s, date) {
  if (!hasConsent(s)) throw new CycleError('NO_CONSENT');
  if (s.impact) delete s.impact[date];
  return s;
}
export const impactOn = (s, date) => (s?.impact?.[date] ? s.impact[date].value : null);

/** Support prominence on the private screen only: 'raised' for 7–10 today, otherwise 'normal'. Never a score. */
export const impactProminence = (s, today) => { const v = impactOn(s, today); return v != null && v >= IMPACT_RAISE_FROM ? 'raised' : 'normal'; };

/** Her own history over the last `days` days: real counts and gaps, never filled in. */
export function impactHistory(s, today, days = 30) {
  const from = addDays(today, -(days - 1)), entries = [];
  for (const [d, e] of Object.entries(s?.impact || {})) if (d >= from && d <= today) entries.push({ date: d, value: e.value });
  entries.sort((a, b) => a.date.localeCompare(b.date));
  return { from, to: today, days: diffDays(from, today) + 1, logged: entries.length, notLogged: diffDays(from, today) + 1 - entries.length,
    high: entries.filter(e => e.value >= IMPACT_RAISE_FROM).length, entries };
}
