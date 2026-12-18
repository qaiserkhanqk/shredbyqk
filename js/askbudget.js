// One shared allowance for optional questions, across every place that asks (master brief, 13 Dec 2026, section 5).
// Optional = the app wants to know something the person did not ask about: the Home "question a day" (js/laterq.js),
// "Did you train?" (js/personal-model-app.js trainAsk), and any later optional prompt that calls allowed() first.
// NOT optional, never counted and never blocked here: reminders the person set, replies to what they typed, consent
// that is needed to continue, and safety messages. Those must not be relabelled as optional or vice versa.
//
// Rules, in order:
//   • zero option: S.prefs.askNone → nothing optional, ever, until they turn it back on;
//   • a muted topic (S.prefs.mutedTopics) is never asked;
//   • day one (the calendar day they started) → nothing optional;
//   • at most one optional question a day across all channels; a shown-then-dismissed question uses that day's turn;
//   • ASK_FLAGS.weekly (experiment, off until QK decides): at most one in any rolling 7 days.
// Pure, apart from the small ledger it keeps in S.askLog (topic, day, time; never the question text or the answer).

// QK, 18 Dec 2026: "switch on each and every feature of the app" (licences for Atlas, Oxford Scores and FRAX confirmed; held-back research and sponsored switches included).
export const ASK_FLAGS = Object.freeze({ weekly: true });
const DAY = 864e5;
export const dayKey = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

const startDay = S => {
  const p = S?.profile || {}, t = [p.quickStart, p.startedAt, p.signedUpAt].map(Number).filter(x => Number.isFinite(x) && x > 0);
  return t.length ? dayKey(Math.min(...t)) : null;
};

/** May an optional question on `topic` be shown now? Returns { ok, why }. A question already shown today on the same
 *  topic may be shown again (the same card redrawn), so a redraw never looks like a second question. */
export function allowed(S, topic, now = Date.now(), { flags = ASK_FLAGS } = {}) {
  const prefs = S?.prefs || {}, today = dayKey(now), log = S?.askLog || [];
  if (prefs.askNone) return { ok: false, why: 'off' };
  if ((prefs.mutedTopics || []).includes(topic)) return { ok: false, why: 'muted' };
  if ((prefs.listenUntil || 0) >= now) return { ok: false, why: 'listening' }; // "just listen" today (js/hear.js)
  if (startDay(S) === today) return { ok: false, why: 'day-one' };
  const todays = log.filter(e => e.day === today);
  if (todays.some(e => e.topic === topic)) return { ok: true, why: 'same' };
  if (todays.length) return { ok: false, why: 'one-a-day' };
  if (flags.weekly && log.some(e => now - e.at < 7 * DAY)) return { ok: false, why: 'one-a-week' };
  return { ok: true, why: 'free' };
}

/** Record that an optional question was shown (once per topic per day). Old entries go after 30 days. */
export function shown(S, topic, now = Date.now()) {
  const today = dayKey(now), log = (S.askLog ||= []);
  if (!log.some(e => e.day === today && e.topic === topic)) log.push({ topic, day: today, at: now });
  S.askLog = log.filter(e => now - e.at < 30 * DAY);
  return S.askLog;
}

/** Mute or unmute one topic ("stop asking me about X"). Returns true when the setting changed. */
export function mute(S, topic, on = true) {
  const p = (S.prefs ||= {}), m = new Set(p.mutedTopics || []), had = m.has(topic);
  if (on) m.add(topic); else m.delete(topic);
  p.mutedTopics = [...m];
  return had !== on;
}
