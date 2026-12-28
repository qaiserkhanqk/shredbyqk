// Comeback Club (Implementation Brief 03 §09, B7). Pure: no screen, no network, no clock of its own (`now` is passed).
//
// A quiet, private mark after someone picks their plan up again. Rules this file keeps:
//   • It never greets. The one coming-back greeting belongs to js/barrier.js (welcomeBack / welcomed) under the one
//     shared rule in js/return-rule.js. Nothing here says hello, counts days away or mentions a gap.
//   • It uses that same shared rule for what a break is (RETURN.gapDays), the existing pause (js/opportunity.js
//     pauseOn) and the existing record of planned days (js/opportunity.js range and summary). It keeps no second log.
//   • A mark needs a REAL action: a planned session finished and recorded by the app or a watch (status 'completed',
//     done 'app' or 'watch') on or after the first active day following the break. The member's word alone
//     ('you'), a part-done session, a logged meal or opening the app do not count.
//   • "A steady week": the seven days starting on that first active day, once they are over. It compares planned
//     opportunities that were due with what was recorded. Thresholds below are judgements, not training rules.
//   • A pause the member chose, a finished programme, and days with no record (a late sync looks the same as silence)
//     are never a failure. In each of those cases this file returns null and says nothing.
//   • Each mark is given once. It is checked against today's wins (js/wins.js already says one quiet line on the first
//     active day after a break, category 'return') and against its own record, S.club.comeback.
//   • Sharing is optional and separate. celebration() only builds the preview of exactly what would be shown and to
//     whom: a chosen display name and one neutral line. No reason, no length of time, no earlier level, no health
//     detail. Sending is not done here. Nothing asks anyone to announce anything or to make up earlier days.
//
// The private record is S.club.comeback = { v, awarded: { [id]: { at, day, kind } } }, on the phone only. It is
// created by award(), never by a read.
import * as OPP from '../opportunity.js';
import { RETURN, isReturn } from '../return-rule.js';
import { activeDays } from '../evidence.js';
import { dayWins } from '../wins.js';
import { accountOf } from '../barrier.js';

export const COMEBACK_VERSION = 1;
export const LOOK_BACK_DAYS = 365;  // [J] how far back the earlier active day is looked for
export const RECENT_DAYS = 28;      // [J] a mark is only offered for a pick-up in the last four weeks, never for old history
export const WEEK_DAYS = 7;         // the "steady week" is seven local days from the first active day
export const MIN_DUE = 2;           // [J] a week with fewer than two planned sessions due is too thin to call steady
export const MIN_SHARE = 2 / 3;     // [J] at least two thirds of the due sessions recorded as finished (2 of 2, 2 of 3, 3 of 4)
export const KEEP = 24;             // [J] marks remembered on the phone
export const NAME_MAX = 40;         // [J] longest display name in a celebration preview
const DAY = 864e5, EVIDENCE = ['app', 'watch'];
const dayNo = k => { const [y, m, d] = k.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / DAY); };

/** The first active day after the most recent break (the shared gap), if it is recent. Read only. null when there is none. */
export function returnDay(S, now) {
  const today = OPP.todayKey(now);
  const from = OPP.keyAdd(today, -LOOK_BACK_DAYS), set = new Set(activeDays(S || {}, { now, from }));
  // js/evidence.js activeDays leaves out a workout recorded only by a watch; js/opportunity.js lastActivityKey (which
  // the greeting in js/barrier.js uses) counts it. Both are read here, so a watch-only member is not left out.
  for (const w of S?.outside || []) { const t = +w?.start; if (Number.isFinite(t) && t > 0 && t <= now) set.add(OPP.todayKey(t)); }
  const days = [...set].filter(d => d >= from && d <= today).sort();
  for (let i = days.length - 1; i >= 1; i--) {
    if (!isReturn(dayNo(days[i]) - dayNo(days[i - 1]))) continue;
    return days[i] >= OPP.keyAdd(today, -RECENT_DAYS) ? days[i] : null;
  }
  return null;
}

function facts(S, now) {
  const today = OPP.todayKey(now), p = OPP.pauseOn(S, today);
  if (p) return { today, neutral: p.kind === 'finished' ? 'finished' : 'paused' };
  const R = returnDay(S, now); if (!R) return { today, R: null };
  const real = r => r.status === 'completed' && EVIDENCE.includes(r.done);
  const session = OPP.range(S, R, today, now).find(real)?.key || null;
  const end = OPP.keyAdd(R, WEEK_DAYS - 1), over = today > end;
  const rows = OPP.range(S, R, end, now), s = OPP.summary(S, R, end, now);
  const done = rows.filter(real).length, need = Math.max(MIN_DUE, Math.ceil(MIN_SHARE * s.due - 1e-9));
  return { today, R, session, week: { from: R, to: end, over, due: s.due, done, unknown: s.unknown, held: s.held, steady: over && s.due >= MIN_DUE && done >= need } };
}

/**
 * Where things stand, without any wording about absence. Read only.
 *   'neutral'  a pause or a finished programme: nothing is owed, nothing is shown
 *   'none'     no recent break to pick up from
 *   'waiting'  a pick-up, but no finished planned session yet, or the seven days are not over, or some days have no record
 *   'ready'    milestone() has something to offer
 */
export function status(S, now, opts = {}) {
  const f = facts(S, now);
  if (f.neutral) return { state: 'neutral', why: f.neutral };
  if (!f.R) return { state: 'none' };
  if (milestone(S, now, opts)) return { state: 'ready' };
  const why = !f.session ? 'no-session-yet' : !f.week.over ? 'week-not-over' : f.week.unknown ? 'no-record-for-some-days' : 'nothing-new';
  return { state: 'waiting', why };
}

/**
 * The one private mark to offer now, or null. Read only: call award() when it has actually been shown.
 * opts: { uid, wins (the wins already worked out for the session's day; default js/wins.js dayWins) }.
 * Returns { id, kind: 'session' | 'week', day, title, why, private: true }.
 */
export function milestone(S, now, opts = {}) {
  const f = facts(S, now); if (f.neutral || !f.R) return null;
  const uid = opts.uid || accountOf(S), had = S?.club?.comeback?.awarded || {};
  if (f.session) {
    const id = `${uid}:${f.R}:comeback-session`;
    if (!had[id]) {
      // The wins list already says one quiet line on the first active day after a break. Never a second one for that day.
      let wins; try { wins = opts.wins || dayWins(S, { now, key: f.session, uid }); } catch { wins = null; }
      const dup = !wins || wins.some(w => w && (w.id === id || (w.cat === 'return' && w.day === f.session)));
      if (!dup) return { id, kind: 'session', day: f.session, title: 'Planned session done', why: 'Your planned session is recorded. Nothing to make up.', private: true };
    }
  }
  if (f.week.steady) {
    const id = `${uid}:${f.R}:comeback-week`;
    if (!had[id] && !(opts.wins || []).some(w => w?.id === id)) return { id, kind: 'week', day: f.week.to, title: 'A steady week', why: `${f.week.done} of ${f.week.due} planned sessions recorded over seven days. Nothing to make up.`, private: true };
  }
  return null;
}

/** Remember that a mark was shown, so it is never shown twice. The only writer in this file. */
export function award(S, m, now) {
  if (!S || !m?.id || !['session', 'week'].includes(m.kind)) return { ok: false, reason: 'invalid' };
  const c = ((S.club ||= {}).comeback ||= { v: COMEBACK_VERSION, awarded: {} });
  if (c.awarded[m.id]) return { ok: true, first: false };
  c.awarded[m.id] = { at: now, day: m.day, kind: m.kind };
  const ids = Object.keys(c.awarded).sort((a, b) => c.awarded[a].at - c.awarded[b].at);
  for (const id of ids.slice(0, Math.max(0, ids.length - KEEP))) delete c.awarded[id];
  return { ok: true, first: true };
}

/**
 * The preview of an optional club celebration: who would see it, under which name, and the exact line. Read only.
 * club: { id, name, members? }. name: the display name the member chose for this. Sending is a separate step that
 * this file does not do, and the member can simply close the preview.
 */
export function celebration(S, club, name) {
  const shown = Object.keys(S?.club?.comeback?.awarded || {}).length > 0;
  if (!shown) return { ok: false, reason: 'nothing-to-share' };
  if (!club?.id || !String(club.name || '').trim()) return { ok: false, reason: 'no-club' };
  const displayName = String(name ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX);
  if (!displayName) return { ok: false, reason: 'no-name' };
  const clubName = String(club.name).trim();
  return { ok: true, optional: true, sent: false, displayName, text: `${displayName} showed up today.`,
    audience: { clubId: club.id, clubName, ...(Number.isInteger(club.members) ? { members: club.members } : {}), line: `Only members of ${clubName} would see this.` },
    shows: ['The name you chose', 'The line above'], hides: ['Your plan and what you did', 'Any reason', 'Anything about your health', 'Your private marks and wins'],
    choices: [{ id: 'share', label: 'Share this' }, { id: 'keep', label: 'Keep it private' }] };
}
export { RETURN };
