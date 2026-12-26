// Which weekly points to send to the server (brief §5.4, 15 Dec 2026). Pure; js/sync.js sends what this returns;
// tested in tests/scoresync.test.mjs.
//
// Before: only this week and last week were sent, and only when above zero, so a correction to zero (a deleted
// session, a demo set removed) left a stale positive score on the board for good.
// Now:
//   • every week of the OPEN periods is re-scored and sent when it changed, including a change down to 0 (a "zero
//     update" for a week that had points on the server; a week that never had points is not sent, so empty accounts
//     don't pad the board);
//   • each row carries rules and evidence versions and a revision number (newer revision wins on the server, so a
//     retry or a second device sending an older copy can't win);
//   • a week in a month that has closed (past the sync grace) is NOT changed: the difference is recorded as a
//     correction for review instead (js/awards.js), never silently applied to a confirmed month;
//   • bounded: at most MAX_WEEKS weeks are looked at.
import { weekScore, targetFor, SCORING } from './leaderboard.js';
import { COMP_EVIDENCE_VERSION } from './compevidence.js'; // 18 Dec 2026: 2 = one competition-evidence layer, community days
import { legacyMonthOf, compWeekKey, compWeekStart, compWeekKeyFor, compWeekStartFor, zoneAt } from './periods.js';

export const RULES_VERSION = 1;      // current season rules (js/leaderboard.js weekScore, with the 15 Dec 2026 fixes)
// 18 Dec 2026 (owner's brief §2A): the proposed training rule is rules version 2. It is only ever uploaded for weeks on
// or after SCORING.v2From (null = never); the phone-only test override (S.flags.scoringV2From) is never uploaded.
export const RULES_VERSION_OF = Object.freeze({ v1: RULES_VERSION, v2: 2 });
export const MAX_WEEKS = 9;          // [J] two board months of weeks plus one: enough for the grace period
export const GRACE_MS = 24 * 3600e3; // proposed sync grace after a month closes (brief §7); a community setting later
const DAY = 864e5;

/** Freeze this week's planned-days target the first time the week is scored (brief §5.3). Returns true if it changed S. */
export function freezeTarget(S, now = Date.now()) {
  const k = compWeekKeyFor(S, now); S.weekTargets ||= {}; // the member's community week (QK decision J, 20 Dec 2026)
  if (S.weekTargets[k]) return false;
  S.weekTargets[k] = targetFor(S, compWeekStartFor(S, now));
  const keep = Object.keys(S.weekTargets).sort().slice(-20); // bounded
  for (const x of Object.keys(S.weekTargets)) if (!keep.includes(x)) delete S.weekTargets[x];
  return true;
}

/**
 * sent: { [week]: { score, rev } } from the last successful uploads (S.cloud.sentScores).
 * Returns { rows: [...to upsert], corrections: [{ week, was, now }] (closed weeks that would change) }.
 */
export function planUploads(S, { now = Date.now(), uid, sent = {}, tz } = {}) {
  const rows = [], corrections = [];
  // 20 Dec 2026 (QK decision J): with no explicit tz, weeks follow the member's community zone, including a change of
  // zone (js/periods.js compWeekKeyFor). Board months are sets of Monday keys, the same in every zone.
  const wkAt = t => (tz ? compWeekKey(t, tz) : compWeekKeyFor(S, t)), wsAt = t => (tz ? compWeekStart(t, tz) : compWeekStartFor(S, t));
  const z = tz || zoneAt(S, now), monAt = t => legacyMonthOf(Date.parse(`${wkAt(t)}T12:00:00Z`), z); // closes in the zone in effect
  const open = monAt(now), prev = legacyMonthOf(new Date(`${open.start}T12:00:00Z`).getTime() - 3 * DAY, z);
  const done = new Set();
  const prevOpen = now < prev.closesAt + GRACE_MS; // last month still inside its grace window
  for (let i = 0; i < MAX_WEEKS; i++) {
    const ws = wsAt(now - i * 7 * DAY), wk = wkAt(ws); // community clock, not the phone's
    if (done.has(wk)) continue; done.add(wk);
    // 19 Dec 2026 (QK final brief §3): the `|| i < 2` shortcut ("this and last week always") is gone. Last week can
    // belong to a board month that has already closed (week 2026-11-23 is November's last week; on 1 and 2 December
    // it let a phone rewrite a closed 80 to 0). The current week is always in the open month, so nothing else changes.
    // Same boundary server-side: supabase/migrations/20261219_closed_period_scores.sql.
    const inOpen = open.weeks.includes(wk) || (prevOpen && prev.weeks.includes(wk));
    const r = weekScore(S, ws, now, { rule: SCORING.ruleFor(S, ws, { local: false }) }), was = sent[wk];
    // Audit J19 (26 Dec 2026): planned training days done and planned, the coach's second tie-break. Only under rule v1,
    // where the plan is simply the week's target: under v2 it would show how many days were excused (a hold or a pause).
    const share = r.rule === 'v1' ? { planDone: Math.min(r.trainDays, r.opportunities), planOf: r.opportunities } : null, plan = share && `${share.planDone}/${share.planOf}`;
    if (was && was.score === r.score && (!plan || was.plan == null || was.plan === plan)) continue;
    if (!was && r.score <= 0) continue; // never had points: nothing to correct
    if (!inOpen) { if (was && was.score !== r.score) corrections.push({ week: wk, was: was.score, now: r.score }); continue; }
    rows.push({ client_id: uid, week: wk, score: r.score, parts: { ...r.parts, ...share }, rules_version: RULES_VERSION_OF[r.rule] ?? RULES_VERSION, evidence_version: COMP_EVIDENCE_VERSION, rev: now, updated_at: new Date(now).toISOString() });
  }
  return { rows, corrections };
}
/** After the server accepted rows, remember what it holds (bounded). */
export function markSent(sent = {}, rows = []) {
  const out = { ...sent }; for (const r of rows) out[r.week] = { score: r.score, rev: r.rev, ...(r.parts?.planOf != null ? { plan: `${r.parts.planDone}/${r.parts.planOf}` } : {}) };
  const keep = Object.keys(out).sort().slice(-20); return Object.fromEntries(keep.map(k => [k, out[k]]));
}

/**
 * Brief §5.9: a failed rewards request used to look like "no rewards" (catch → []), and a confirmed empty answer
 * was ignored (if (won.length)), so a withdrawn award stayed on the phone. Now:
 *  - confirmed list (even empty) replaces S.won and is stamped; awards withdrawn since are removed, not celebrated;
 *  - a failure keeps what was last confirmed and marks it stale; nothing is invented or cleared.
 * Celebrations are keyed `won:<month>` in memory.js, so a re-fetched award that was already shown is not replayed.
 * Returns 'confirmed' | 'failed'.
 */
export function applyRewards(S, result, now = Date.now()) {
  if (!Array.isArray(result)) { S.wonSync = { ...(S.wonSync || {}), failedAt: now, stale: true }; return 'failed'; }
  const ok = result.filter(r => r && r.month && [1, 2, 3].includes(Number(r.place)) && (r.status == null || ['confirmed', 'fulfilled'].includes(r.status)));
  const seen = new Set(), clean = [];
  for (const r of ok) { const k = String(r.month).slice(0, 7) + ':' + r.place; if (!seen.has(k)) { seen.add(k); clean.push({ month: r.month, place: Number(r.place), prize: r.prize || null, given_at: r.given_at || null }); } }
  S.won = clean; S.wonSync = { confirmedAt: now, stale: false };
  return 'confirmed';
}
