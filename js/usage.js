// Satisfaction and retention measurement (brief §8, 15 Dec 2026). Local first: counts stay on the phone unless the
// member turns on "Share usage counts with Shred" (linked to the account, so not anonymous; renamed 17 Dec 2026) (S.prefs.shareUsage, off by default). What is counted is how often
// a screen was opened or a card answered, never what was logged, never health values, never free text.
// Pure; tests/usage.test.mjs. Definitions and the experiment plan: docs/home-wins/measurement.md.
import { keyOf, addDays, validSet, validRecord } from './evidence.js';

// v2 (17 Dec 2026, UX & retention brief): visible Home visits apart from renders, lifecycle milestones, meaningful
// action days derived from real records, and uploads only from the day sharing was turned on.
export const MEASURE_VERSION = 3; // 3 (17 Dec 2026): presentation-gated visits and wins, separate lifecycle events
export const KEEP_DAYS = 60;                 // [J] local counts kept for two months
export const FEEDBACK_GAP_DAYS = 14;         // [J] at most one "Was this useful?" every 14 days (brief §8 budget)
export const FEEDBACK_SETTLE_DAYS = 3;       // [J] never in someone's first 3 days
export const KINDS = Object.freeze(['home_visit', 'home_open', 'score_open', 'wins_open', 'win_celebrated', 'board_open', 'board_join', 'board_leave', 'feedback_yes', 'feedback_no', 'feedback_skip']);
export const SURFACES = Object.freeze(['home_wins', 'home_score', 'board']);
// The brief's list (§8). A private note may be added; it stays on the phone and is never counted or uploaded.
export const REASONS = Object.freeze(['Too hard', 'Too easy', 'Score looks wrong', 'Confusing', 'Too many reminders', 'Technical problem']);

export const consented = S => S?.prefs?.shareUsage === true;
/** Turn sharing on or off. Uploads start from the day it was turned on (earlier local history never leaves the
 *  phone); turning it off stops anything not yet sent. */
export function setSharing(S, on, now = Date.now()) {
  const p = (S.prefs ||= {}); p.shareUsage = !!on;
  if (on) p.shareUsageAt = now; else { delete p.shareUsageAt; if (S.measure) S.measure.sent = {}; }
  return p.shareUsage;
}

/* Lifecycle events (17 Dec 2026, owner's brief §5B): each recorded once, first time wins, so a retry, a double tap or a
 * second phone never moves or doubles it. Existing names are kept; what each one means is in
 * docs/launch/analytics-dictionary.md. Before 17 Dec 2026 'signup' and 'onboarding_done' were written together when the
 * plan was committed, so abandonment could only be seen as "neither"; now 'signup' is the start of sign-up and the
 * steps in between are their own events.
 *   first_start         first eligible start: sign-up begun or a quick start, whichever came first (cohort day 0)
 *   signup              sign-up begun ("Make my plan")            quick_start      temporary start (a quick-start session)
 *   route_selected      a route chosen                            draft_saved      the sign-up draft first saved
 *   preview_shown       the plan preview shown                    deferred         "Decide later" chosen deliberately
 *   onboarding_done     sign-up finished                          plan_accepted    a plan accepted (sign-up or quick start)
 *   second_opportunity  the first visible Home visit on a later calendar day than first_start
 *   goal_complete       outcome: a programme run to its end       exit             voluntary exit: the member stopped their programme
 * first_action (first completed action) and maintenance are not written here: they are derived from the records
 * (lifecycle()), so they are the same on every phone and after offline retries. 'first_action' stays a valid name
 * for older rows. */
export const MILESTONES = Object.freeze(['first_visit', 'first_start', 'signup', 'quick_start', 'route_selected', 'draft_saved', 'preview_shown', 'deferred', 'onboarding_done', 'plan_accepted', 'first_action', 'second_opportunity', 'goal_complete', 'exit']);
const STARTS = ['signup', 'quick_start'];
export function milestone(S, name, now = Date.now()) {
  if (!MILESTONES.includes(name) || !Number.isFinite(now)) return false;
  const m = (S.measure ||= { v: MEASURE_VERSION, days: {}, sent: {} }); m.milestones ||= {};
  if (STARTS.includes(name) && m.milestones.first_start == null) m.milestones.first_start = now;
  if (m.milestones[name] != null) return false;
  m.milestones[name] = now; return true;
}

/** A visible Home visit: Home on screen and the app in front. Call it once Home has been presented (presenceGate
 *  below), never from a render: background renders, opening Progress and timer refreshes are not visits. A second
 *  presentation within 5 minutes is the same visit. Returns today's visit count. */
export const VISIT_GAP_MS = 5 * 60e3; // [J]
export function homeVisit(S, { now = Date.now(), visible = true, tz } = {}) {
  const m = (S.measure ||= { v: MEASURE_VERSION, days: {}, sent: {} }), day = keyOf(now, tz);
  if (!visible || (m.lastVisit && now - m.lastVisit < VISIT_GAP_MS && now >= m.lastVisit)) return m.days[day]?.home_visit || 0;
  m.lastVisit = now;
  const fs = m.milestones?.first_start;
  if (fs != null && day > keyOf(fs, tz)) milestone(S, 'second_opportunity', now);
  return track(S, 'home_visit', { now, tz });
}

/**
 * Presentation gate (17 Dec 2026): something counts as seen (a Home visit, a win celebrated) only once it has been in
 * front of the person: the app visible AND the screen showing, for at least dwellMs, or announced to a screen reader
 * from a visible live region. Renders alone never mark anything. env = { visible(), shown(), later(fn, ms) -> handle,
 * cancel(handle) }. offer(key, onSeen) waits for presentation (offering the same key again, as a re-render does, keeps
 * the one wait); nudge() re-checks after a screen switch or a visibility change; drop() forgets the offer (celebrations
 * turned off, a new day, nothing to celebrate any more). onSeen runs at most once per offer.
 */
export const PRESENT_DWELL_MS = 600; // [J] long enough to have been on screen, shorter than a glance at Home
export function presenceGate(env, { dwellMs = PRESENT_DWELL_MS } = {}) {
  let pending = null, timer = null;
  const stop = () => { if (timer != null) { env.cancel?.(timer); timer = null; } };
  const fire = () => { const p = pending; pending = null; stop(); try { p?.onSeen(); } catch { /* counting never breaks the screen */ } };
  const arm = () => {
    stop(); if (!pending || !(env.visible() && env.shown())) return;
    const key = pending.key;
    timer = env.later(() => { timer = null; if (pending?.key === key && env.visible() && env.shown()) fire(); }, dwellMs);
  };
  return {
    offer(key, onSeen) { if (pending?.key === key) { pending.onSeen = onSeen; if (timer == null) arm(); return; } pending = { key, onSeen }; arm(); },
    nudge: arm,
    announced(key) { if (pending?.key === key && env.visible() && env.shown()) fire(); },
    drop(key) { if (key == null || pending?.key === key) { pending = null; stop(); } },
    get pending() { return pending?.key ?? null; },
  };
}

/** Days with a meaningful action: a valid completed session, a genuine meal log or a finished calm break. Page views,
 *  leaderboard views, notifications and wearable imports alone never count. Derived from the records, so it is the
 *  same on every phone and after offline retries. Returns sorted day keys; nothing about what was done. */
function meaningfulTimes(S, now) {
  const out = [];
  for (const s of S.sessions || []) if (validSet(s, now)) out.push(+s.at);
  for (const e of S.food?.log || []) if (validRecord(e, now) && e.ref) out.push(+e.at);
  for (const c of S.calm || []) if (validRecord(c, now)) out.push(+c.at);
  return out.filter(Number.isFinite).sort((a, b) => a - b);
}
export function meaningfulDays(S, { now = Date.now(), tz } = {}) {
  return [...new Set(meaningfulTimes(S, now).map(t => keyOf(t, tz)))].sort();
}

/**
 * The member's lifecycle as timestamps (ms) or null, for the cohort report. first_action is the earliest meaningful
 * record at or after first_start (records made before the start, such as a restored backup, are not a first action).
 * maintenance [J]: meaningful actions in at least 3 of the 4 weeks from day 28 to day 55 after first_start; null until
 * that window has ended, false when it ended without.
 */
export const MAINTAIN = Object.freeze({ fromDay: 28, weeks: 4, need: 3 }); // [J]
const daysBetween = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 864e5);
export function lifecycle(S, { now = Date.now(), tz } = {}) {
  const ms = S.measure?.milestones || {};
  const start = Number.isFinite(ms.first_start) ? ms.first_start : (STARTS.map(k => ms[k]).filter(Number.isFinite).sort((a, b) => a - b)[0] ?? null);
  const times = meaningfulTimes(S, now), first = start == null ? null : times.find(t => t >= start) ?? null;
  let maintenance = null;
  if (start != null) {
    const d0 = keyOf(start, tz), from = addDays(d0, MAINTAIN.fromDay), end = addDays(d0, MAINTAIN.fromDay + MAINTAIN.weeks * 7 - 1);
    if (keyOf(now, tz) > end) maintenance = new Set(times.map(t => keyOf(t, tz)).filter(k => k >= from && k <= end).map(k => Math.floor(daysBetween(from, k) / 7))).size >= MAINTAIN.need;
  }
  const pick = k => (Number.isFinite(ms[k]) ? ms[k] : null);
  return {
    first_start: start, signup: pick('signup'), quick_start: pick('quick_start'), route_selected: pick('route_selected'), draft_saved: pick('draft_saved'),
    preview_shown: pick('preview_shown'), deferred: pick('deferred'), onboarding_done: pick('onboarding_done'), plan_accepted: pick('plan_accepted'),
    first_action: first, second_opportunity: pick('second_opportunity'), goal_complete: pick('goal_complete'), maintenance, exit: pick('exit'),
  };
}
/** Sign-up steps in order; the last one reached by someone who did not finish is their drop-off point. */
export const FUNNEL = Object.freeze(['signup', 'route_selected', 'draft_saved', 'preview_shown', 'deferred']);
/** One member as the cohort report reads them (js/cohort.js cohortReport). Elapsed times are kept so a true 24-hour
 *  activation can be measured; day keys are in tz. Only counts and times, never what was done. */
export function cohortMember(S, { now = Date.now(), tz } = {}) {
  const L = lifecycle(S, { now, tz }); if (L.first_start == null) return null;
  const done = L.onboarding_done != null || L.plan_accepted != null, reached = FUNNEL.filter(k => L[k] != null), d0 = keyOf(L.first_start, tz);
  return {
    start: d0, startAt: L.first_start, firstActionAt: L.first_action,
    days: meaningfulDays(S, { now, tz }).filter(k => k >= d0),
    route: S.profile?.area || null, onboarded: done, droppedAt: done ? null : reached[reached.length - 1] || null,
  };
}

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
    if (S.prefs?.shareUsageAt && day < keyOf(S.prefs.shareUsageAt, tz)) continue; // never earlier local history
    for (const [kind, count] of Object.entries(kinds)) {
      const id = `${uid}:${day}:${kind}`;
      if (S.measure.sent?.[`${day}:${kind}`] === count) continue;
      out.push({ id, client_id: uid, day, kind, count, v: MEASURE_VERSION });
    }
  }
  return out;
}
/** Lifecycle rows to upload (consented members only, events from the day sharing was turned on): one row per event,
 *  id member:m:event, so retries and a second phone upsert the same row; the first time is kept. */
export function milestoneRows(S, { uid } = {}) {
  if (!consented(S) || !uid) return [];
  const since = S.prefs?.shareUsageAt ?? Infinity;
  return Object.entries(S.measure?.milestones || {}).filter(([k, t]) => MILESTONES.includes(k) && Number.isFinite(t) && t >= since && S.measure.sent?.[`m:${k}`] !== t)
    .map(([k, t]) => ({ id: `${uid}:m:${k}`, client_id: uid, kind: k, at: t, v: MEASURE_VERSION }));
}
export function markMilestonesUploaded(S, rows) { const s = (S.measure.sent ||= {}); for (const r of rows) s[`m:${r.kind}`] = r.at; }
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
  // A day counts when Home was visibly visited (home_visit, 17 Dec 2026) or, for days counted before then, opened.
  const today = keyOf(now, tz), days = Object.keys(S.measure?.days || {}).filter(d => d <= today && ((S.measure.days[d].home_visit || 0) + (S.measure.days[d].home_open || 0)) > 0);
  const inLast = n => days.filter(d => d > addDays(today, -n)).length;
  const start = S.profile?.startedAt ? keyOf(S.profile.startedAt, tz) : days.sort()[0] || null;
  const week2 = start ? days.some(d => d >= addDays(start, 7) && d < addDays(start, 14)) : null;
  const a = (S.feedback?.answers || []).filter(x => x.ans !== 'skip');
  return { active7: inLast(7), active28: inLast(28), returnedWeek2: week2, useful: a.filter(x => x.ans === 'yes').length, notUseful: a.filter(x => x.ans === 'no').length };
}
