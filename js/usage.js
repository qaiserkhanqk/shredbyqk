// Satisfaction and retention measurement (brief §8, 15 Dec 2026). Local first: counts stay on the phone unless the
// member turns on "Share anonymous usage counts" (S.prefs.shareUsage, off by default). What is counted is how often
// a screen was opened or a card answered, never what was logged, never health values, never free text.
// Pure; tests/usage.test.mjs. Definitions and the experiment plan: docs/home-wins/measurement.md.
import { keyOf, addDays } from './evidence.js';

export const MEASURE_VERSION = 1;
export const KEEP_DAYS = 60;                 // [J] local counts kept for two months
export const FEEDBACK_GAP_DAYS = 14;         // [J] at most one "Was this useful?" every 14 days (brief §8 budget)
export const FEEDBACK_SETTLE_DAYS = 3;       // [J] never in someone's first 3 days
export const KINDS = Object.freeze(['home_open', 'score_open', 'wins_open', 'win_celebrated', 'board_open', 'board_join', 'board_leave', 'feedback_yes', 'feedback_no', 'feedback_skip']);
export const SURFACES = Object.freeze(['home_wins', 'home_score', 'board']);
// The brief's list (§8). A private note may be added; it stays on the phone and is never counted or uploaded.
export const REASONS = Object.freeze(['Too hard', 'Too easy', 'Score looks wrong', 'Confusing', 'Too many reminders', 'Technical problem']);

export const consented = S => S?.prefs?.shareUsage === true;

/** Count one thing that happened (whitelisted kinds only). Returns the day's count for that kind. */
export function track(S, kind, { now = Date.now(), tz } = {}) {
  if (!KINDS.includes(kind)) return 0;
  const m = (S.measure ||= { v: MEASURE_VERSION, days: {}, sent: {} }), day = keyOf(now, tz);
  const d = (m.days[day] ||= {}); d[kind] = (d[kind] || 0) + 1;
  const cut = addDays(day, -KEEP_DAYS);
  for (const k of Object.keys(m.days)) if (k < cut) delete m.days[k];
  for (const k of Object.keys(m.sent || {})) if (k.slice(0, 10) < cut) delete m.sent[k];
  return d[kind];
}

/**
 * Rows to upload: closed days only (today is still counting), consented members only, each row once. The id is
 * stable per member, day and kind, so a retry or a second phone never double counts (the server upserts on id).
 * uid is the account id the server already knows; nothing else identifies the person.
 */
export function uploadRows(S, { uid, now = Date.now(), tz } = {}) {
  if (!consented(S) || !uid || !S.measure) return [];
  const today = keyOf(now, tz), out = [];
  for (const [day, kinds] of Object.entries(S.measure.days || {})) {
    if (day >= today) continue;
    for (const [kind, count] of Object.entries(kinds)) {
      const id = `${uid}:${day}:${kind}`;
      if (S.measure.sent?.[`${day}:${kind}`] === count) continue;
      out.push({ id, client_id: uid, day, kind, count, v: MEASURE_VERSION });
    }
  }
  return out;
}
export function markUploaded(S, rows) { const s = (S.measure.sent ||= {}); for (const r of rows) s[`${r.day}:${r.kind}`] = r.count; }

/** May we ask "Was this useful?" on this surface now? Returns { ok, why }. */
export function canAsk(S, surface, { now = Date.now(), tz } = {}) {
  if (!SURFACES.includes(surface)) return { ok: false, why: 'unknown surface' };
  const f = S.feedback || {}, day = keyOf(now, tz);
  if (f.never) return { ok: false, why: 'turned off' };
  const started = S.profile?.startedAt || S.profile?.createdAt;
  if (started && day < addDays(keyOf(started, tz), FEEDBACK_SETTLE_DAYS)) return { ok: false, why: 'settling in' };
  if (f.lastAskedAt && keyOf(f.lastAskedAt, tz) > addDays(day, -FEEDBACK_GAP_DAYS)) return { ok: false, why: 'asked recently' };
  return { ok: true, why: '' };
}

/** Record an answer. answer: 'yes' | 'no' | 'skip' | 'never'. reason: one of REASONS (or none). Bounded history. */
export function answer(S, surface, ans, { now = Date.now(), tz, reason, note } = {}) {
  const f = (S.feedback ||= { answers: [] });
  f.lastAskedAt = now;
  if (ans === 'never') { f.never = true; return f; }
  if (!['yes', 'no', 'skip'].includes(ans)) return f;
  f.answers = [...(f.answers || []), { at: now, surface, ans, reason: REASONS.includes(reason) ? reason : null, note: note ? String(note).slice(0, 300) : null, v: MEASURE_VERSION }].slice(-20);
  track(S, `feedback_${ans}`, { now, tz });
  return f;
}

/**
 * The member's own summary (also what the coach dashboard can show in aggregate once rows are shared):
 * active days in the last 7 and 28, whether they came back in week 2 after starting, and their answers.
 */
export function summary(S, { now = Date.now(), tz } = {}) {
  const today = keyOf(now, tz), days = Object.keys(S.measure?.days || {}).filter(d => d <= today && (S.measure.days[d].home_open || 0) > 0);
  const inLast = n => days.filter(d => d > addDays(today, -n)).length;
  const start = S.profile?.startedAt ? keyOf(S.profile.startedAt, tz) : days.sort()[0] || null;
  const week2 = start ? days.some(d => d >= addDays(start, 7) && d < addDays(start, 14)) : null;
  const a = (S.feedback?.answers || []).filter(x => x.ans !== 'skip');
  return { active7: inLast(7), active28: inLast(28), returnedWeek2: week2, useful: a.filter(x => x.ans === 'yes').length, notUseful: a.filter(x => x.ans === 'no').length };
}
