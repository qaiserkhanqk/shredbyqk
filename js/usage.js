// Satisfaction and retention measurement (brief §8, 15 Dec 2026). Local first: counts stay on the phone unless the
// member turns on "Share usage counts with Shred" (linked to the account, so not anonymous; renamed 17 Dec 2026) (S.prefs.shareUsage, off by default). What is counted is how often
// a screen was opened or a card answered, never what was logged, never health values, never free text.
// Pure; tests/usage.test.mjs. Definitions and the experiment plan: docs/home-wins/measurement.md.
import { keyOf, addDays, validRecord, calmFinished, rehabOn, rehabSessionTimes, sessionDays } from './evidence.js';

// v2 (17 Dec 2026, UX & retention brief): visible Home visits apart from renders, lifecycle milestones, meaningful
// action days derived from real records, and uploads only from the day sharing was turned on.
// v3 (17 Dec 2026, brief §1B privacy): shareable counts are kept apart from the private ones, per consent period. A
// period ("epoch") starts at the exact moment sharing is turned on, for the account that turned it on; only things
// counted after that moment, under that account, go into it. Turning sharing off throws away what was not sent;
// turning it on again starts a new period. So a board_open one minute before opting in on the same day never enters
// an upload, a clock moved back before the opt-in is not counted, another account never inherits the counts, and two
// phones never overwrite each other (each consent period has its own random id).
export const MEASURE_VERSION = 3;
export const KEEP_DAYS = 60;                 // [J] local counts kept for two months
export const FEEDBACK_GAP_DAYS = 14;         // [J] at most one "Was this useful?" every 14 days (brief §8 budget)
export const FEEDBACK_SETTLE_DAYS = 3;       // [J] never in someone's first 3 days
export const KINDS = Object.freeze(['home_visit', 'home_open', 'score_open', 'wins_open', 'win_celebrated', 'board_open', 'board_join', 'board_leave', 'feedback_yes', 'feedback_no', 'feedback_skip']);
export const SURFACES = Object.freeze(['home_wins', 'home_score', 'board']);
// The brief's list (§8). A private note may be added; it stays on the phone and is never counted or uploaded.
export const REASONS = Object.freeze(['Too hard', 'Too easy', 'Score looks wrong', 'Confusing', 'Too many reminders', 'Technical problem']);

export const consented = S => S?.prefs?.shareUsage === true;
const measureOf = S => { const m = (S.measure ||= { v: MEASURE_VERSION, days: {}, sent: {} }); m.days ||= {}; return m; };
const randomId = () => { try { const a = new Uint32Array(2); globalThis.crypto.getRandomValues(a); return a[0].toString(36) + a[1].toString(36); } catch { return Math.random().toString(36).slice(2, 10) + Date.now().toString(36); } };
/** The current consent period for shareable counts, or null. An older phone that had sharing on with no period gets
 *  one starting now for its own account (S.ownerUid): nothing counted before this version is ever uploaded. */
function shareOf(S, now) {
  const m = measureOf(S);
  if (!consented(S)) return null;
  if (!m.share && now != null) m.share = { epoch: randomId(), uid: S.ownerUid || null, from: now, days: {}, sent: {} };
  return m.share || null;
}
/** Turn sharing on or off. uid: the account that agreed. Uploads start from this moment (earlier local history never
 *  leaves the phone); turning it off discards anything not yet sent; turning it on again is a new consent period. */
export function setSharing(S, on, now = Date.now(), { uid = S.ownerUid || null } = {}) {
  const p = (S.prefs ||= {}), m = measureOf(S);
  if (on) {
    if (p.shareUsage === true && m.share && m.share.uid === (uid || null)) return true; // already on for this account
    p.shareUsage = true; p.shareUsageAt = now;
    m.share = { epoch: randomId(), uid: uid || null, from: now, days: {}, sent: {} };
  } else { p.shareUsage = false; delete p.shareUsageAt; m.share = null; m.sent = {}; }
  return p.shareUsage;
}
/** The signed-in account changed (sign-out passes null). Sharing belongs to the account that agreed: anything else
 *  ends it, and the new account has to choose for itself. */
export function accountChanged(S, uid) {
  const m = S.measure?.share;
  if (!consented(S) || !m) return consented(S);
  if (m.uid == null) { if (uid && (!S.ownerUid || S.ownerUid === uid)) m.uid = uid; return true; } // agreed signed out: the owner's
  if (m.uid !== (uid || null)) setSharing(S, false);
  return consented(S);
}

/* Lifecycle milestones: each recorded once, first time wins (retries and a second phone don't move it). */
export const MILESTONES = Object.freeze(['first_visit', 'signup', 'quick_start', 'onboarding_done', 'plan_accepted', 'first_action', 'goal_complete']);
export function milestone(S, name, now = Date.now()) {
  if (!MILESTONES.includes(name)) return false;
  const m = (S.measure ||= { v: MEASURE_VERSION, days: {}, sent: {} }); m.milestones ||= {};
  if (m.milestones[name] != null) return false;
  m.milestones[name] = now; return true;
}

/** A visible Home visit: Home on screen and the app in front. Background renders and refreshes within 5 minutes
 *  are not new visits (home_open counted renders and stays only for older rows). Returns today's visit count. */
export const VISIT_GAP_MS = 5 * 60e3; // [J]
export function homeVisit(S, { now = Date.now(), visible = true, tz } = {}) {
  const m = (S.measure ||= { v: MEASURE_VERSION, days: {}, sent: {} }), day = keyOf(now, tz);
  if (!visible || (m.lastVisit && now - m.lastVisit < VISIT_GAP_MS && now >= m.lastVisit)) return m.days[day]?.home_visit || 0;
  m.lastVisit = now;
  return track(S, 'home_visit', { now, tz });
}

/** Days with a meaningful action: a valid completed session, a genuine meal log or a finished calm break. Page views,
 *  leaderboard views, notifications and wearable imports alone never count. Derived from the records, so it is the
 *  same on every phone and after offline retries. Returns sorted day keys; nothing about what was done. */
export function meaningfulDays(S, { now = Date.now(), tz } = {}) {
  const days = new Set(), add = t => days.add(keyOf(t, tz));
  for (const k of sessionDays(S, { now, tz })) days.add(k); // by the session's intended day, deletions applied
  for (const e of S.food?.log || []) if (validRecord(e, now) && e.ref) add(e.at);
  // 17 Dec 2026 (owner's brief §2): a calm break needs evidence it finished (not ended early), and a completed
  // prescribed rehab session is a meaningful day; a pain or morning note alone is not. Same helpers as Home's wins.
  for (const c of S.calm || []) if (calmFinished(c, now)) add(c.at);
  for (const t of rehabSessionTimes(S, now)) if (rehabOn(S, keyOf(t, tz), { now, tz }) === 'completed') add(t);
  return [...days].sort();
}

/** Count one thing that happened (whitelisted kinds only). Returns the day's count for that kind (the phone's own,
 *  private count). It also enters the shareable count only when sharing is on, the moment is at or after the consent
 *  started (a clock moved back before it is not counted) and, when uid is given, under the account that agreed. */
export function track(S, kind, { now = Date.now(), tz, uid } = {}) {
  if (!KINDS.includes(kind)) return 0;
  const m = measureOf(S), day = keyOf(now, tz);
  const d = (m.days[day] ||= {}); d[kind] = (d[kind] || 0) + 1;
  const sh = shareOf(S, now);
  if (sh && Number.isFinite(now) && now >= sh.from && (uid === undefined || sh.uid == null || (uid || null) === sh.uid)) {
    const sd = (sh.days[day] ||= {}); sd[kind] = (sd[kind] || 0) + 1;
  }
  const cut = addDays(day, -KEEP_DAYS);
  for (const k of Object.keys(m.days)) if (k < cut) delete m.days[k];
  for (const k of Object.keys(m.sent || {})) if (k.slice(0, 10) < cut) delete m.sent[k];
  if (m.share) { for (const k of Object.keys(m.share.days)) if (k < cut) delete m.share.days[k]; for (const k of Object.keys(m.share.sent)) if (k.slice(0, 10) < cut) delete m.share.sent[k]; }
  return d[kind];
}

/**
 * Rows to upload: closed days only (today is still counting), from the current consent period only, for the account
 * that agreed only, each row once. The id is stable per account, consent period, day and kind, so a retry upserts the
 * same row (never a double count) and a second phone, with its own consent period, never overwrites this one (the
 * server adds them up). Only these fixed fields leave the phone: no free text, notes, photos, symptoms, health values
 * or coach notes. uid is the account id the server already knows; nothing else identifies the person.
 */
export function uploadRows(S, { uid, now = Date.now(), tz } = {}) {
  const sh = S?.measure?.share;
  if (!consented(S) || !uid || !sh) return [];
  // Agreed while signed out on this phone: the period belongs to the phone's owner, so it binds to the first sign-in
  // only when that is the owner (js/owner.js refuses anyone else's account on this phone). Never re-bound afterwards.
  if (sh.uid == null && (!S.ownerUid || S.ownerUid === uid)) sh.uid = uid;
  if (sh.uid !== uid) return [];
  const today = keyOf(now, tz), first = keyOf(sh.from, tz), out = [];
  for (const [day, kinds] of Object.entries(sh.days || {})) {
    if (day >= today || day < first) continue;
    for (const [kind, count] of Object.entries(kinds)) {
      if (!KINDS.includes(kind) || !(count > 0) || sh.sent?.[`${day}:${kind}`] === count) continue;
      out.push({ id: `${uid}:${sh.epoch}:${day}:${kind}`, client_id: uid, epoch: sh.epoch, day, kind, count, v: MEASURE_VERSION });
    }
  }
  return out;
}
/** After the server accepted rows: remember them. Rows from a consent period that has since ended (revoked or replaced
 *  while the upload was in flight) are ignored, so nothing revives a revoked period. */
export function markUploaded(S, rows) {
  const sh = S?.measure?.share; if (!sh) return;
  for (const r of rows) if (r.epoch === sh.epoch) sh.sent[`${r.day}:${r.kind}`] = r.count;
}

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
