// Competition periods (Home, daily wins and leaderboard brief §5.8, §6). One id per period, used by the board, the
// coach, award slots, prize text and notifications, so a week can never belong to December on the board and January
// on the prize. Dates are calendar dates in ONE competition time zone per community; arithmetic is on dates, never on
// fixed milliseconds, so daylight-saving changes (e.g. Europe/London in March) cannot shift a boundary.
// Pure; tested in tests/periods.test.mjs.
//
//   W2026-12-14   the week Monday 14 – Sunday 20 December 2026
//   M2026-12      the calendar month December 2026 (proposed for the next season)
//   LM2026-12     the legacy board month: the Monday–Sunday weeks whose Thursday falls in December (current season)
import { keyOf, addDays, mondayOf, weekday } from './evidence.js';

// Proposed defaults, a community setting (brief §6): UAE communities Asia/Dubai, Pakistan Asia/Karachi. [J]
export const DEFAULT_TZ = 'Asia/Dubai';
export const ZONES = Object.freeze({ AE: 'Asia/Dubai', PK: 'Asia/Karachi' });

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const nice = k => { const [, m, d] = k.split('-').map(Number); return `${d} ${MON[m - 1]}`; };

/** Minutes east of UTC for time zone tz at instant t (e.g. 240 for Dubai). */
export function tzOffsetMin(t, tz) {
  const s = new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'longOffset' }).formatToParts(new Date(t)).find(p => p.type === 'timeZoneName')?.value || 'GMT';
  const m = s.match(/GMT([+-])(\d{2}):?(\d{2})?/); return m ? (m[1] === '-' ? -1 : 1) * (+m[2] * 60 + +(m[3] || 0)) : 0;
}
/** The instant of 00:00 on date key in time zone tz. */
export function startOf(key, tz = DEFAULT_TZ) {
  const [y, m, d] = key.split('-').map(Number), guess = Date.UTC(y, m - 1, d);
  let t = guess - tzOffsetMin(guess, tz) * 6e4; t = guess - tzOffsetMin(t, tz) * 6e4; // second pass settles a DST edge
  return t;
}
const iso = (t, tz) => { const o = tzOffsetMin(t, tz), a = Math.abs(o); return new Date(t + o * 6e4).toISOString().slice(0, 16) + `${o < 0 ? '-' : '+'}${String(a / 60 | 0).padStart(2, '0')}:${String(a % 60).padStart(2, '0')}`; };

function make(kind, id, start, end, tz, extra = {}) {
  const closes = startOf(end, tz);
  return { kind, id, start, end, tz, closesAt: closes, closesIso: iso(closes, tz), label: extra.label, ...extra };
}
/** The week containing instant t (Monday–Sunday in tz). */
export function weekOf(t = Date.now(), tz = DEFAULT_TZ) {
  const s = mondayOf(keyOf(t, tz)), e = addDays(s, 7);
  return make('week', `W${s}`, s, e, tz, { label: `${nice(s)} – ${nice(addDays(e, -1))}` });
}
/** Competition week (UX & retention brief, competition integrity 5): one community clock for week keys, scoring
 *  boundaries, frozen targets and uploads. Personal day activities stay on the phone's own day. */
export const compWeekKey = (t = Date.now(), tz = DEFAULT_TZ) => weekOf(t, tz).start;
export const compWeekStart = (t = Date.now(), tz = DEFAULT_TZ) => startOf(weekOf(t, tz).start, tz);
/** The calendar month containing t (next season). */
export function monthOf(t = Date.now(), tz = DEFAULT_TZ) {
  const k = keyOf(t, tz), s = k.slice(0, 8) + '01', [y, m] = s.split('-').map(Number);
  const e = `${m === 12 ? y + 1 : y}-${String(m === 12 ? 1 : m + 1).padStart(2, '0')}-01`;
  return make('month', `M${s.slice(0, 7)}`, s, e, tz, { label: `${MON[m - 1]} ${y}`, weeks: weeksTouching(s, e) });
}
/** The legacy board month containing t: the weeks whose Thursday is in that month (current season, js/leaderboard.js). */
export function legacyMonthOf(t = Date.now(), tz = DEFAULT_TZ) {
  const thu = addDays(mondayOf(keyOf(t, tz)), 3), ym = thu.slice(0, 7), [y, m] = ym.split('-').map(Number);
  let first = mondayOf(`${ym}-01`); if (addDays(first, 3).slice(0, 7) !== ym) first = addDays(first, 7);
  let end = first; while (addDays(end, 3).slice(0, 7) === ym) end = addDays(end, 7);
  const weeks = []; for (let w = first; w < end; w = addDays(w, 7)) weeks.push(w);
  return make('legacy-month', `LM${ym}`, first, end, tz, { label: `${MON[m - 1]} ${y}`, weeks });
}
/** Mondays of the weeks that overlap [start, end). */
export function weeksTouching(start, end) { const out = []; for (let w = mondayOf(start); w < end; w = addDays(w, 7)) out.push(w); return out; }
/** Parse an id back to its period (W…, M…, LM…). */
export function parse(id, tz = DEFAULT_TZ) {
  const m = String(id).match(/^(W|M|LM)(\d{4}-\d{2}(?:-\d{2})?)$/); if (!m) return null;
  const at = startOf(m[1] === 'W' ? m[2] : `${m[2]}-15`, tz) + 12 * 3600e3;
  return m[1] === 'W' ? weekOf(at, tz) : m[1] === 'M' ? monthOf(at, tz) : legacyMonthOf(startOf(`${m[2]}-01`, tz) + 12 * 3600e3 + 3 * 864e5, tz);
}
/** Days of [start, end) up to and including today's key (elapsed), and the days left. */
export function elapsed(p, now = Date.now()) {
  const today = keyOf(now, p.tz); let n = 0, total = 0;
  for (let d = p.start; d < p.end; d = addDays(d, 1)) { total++; if (d <= today) n++; }
  return { elapsed: n, total, closed: now >= p.closesAt };
}
/** "Closes Sunday 20 Dec at midnight (Dubai time, GMT+4)". */
export function closingLine(p) {
  const last = addDays(p.end, -1), wd = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][weekday(last)];
  const o = tzOffsetMin(p.closesAt, p.tz), city = p.tz.split('/').pop().replace(/_/g, ' ');
  return `Closes at the end of ${wd} ${nice(last)} (${city} time, GMT${o >= 0 ? '+' : '-'}${Math.abs(o) / 60}${o % 60 ? ':' + String(Math.abs(o % 60)).padStart(2, '0') : ''})`;
}

/* ---------- Community time zone (QK decision J, 20 Dec 2026) ----------
 * QK's decision: Pakistan communities use Asia/Karachi, UAE communities Asia/Dubai. A community is a coach's group;
 * its zone is the coach's setting (profiles.community_tz, supabase/migrations/20261220_community_tz.sql), read by the
 * member's app at sync (my_community_tz). The member's own phone clock and travel never move a competition day.
 * A change of zone never re-scores a week: it takes effect when the week running at the time of the change ends in the
 * OLD zone (switch instant T). Every instant before T is dated in the old zone and every instant from T in the new one,
 * so no moment counts twice or is dropped. When the new zone is WEST of the old (Karachi → Dubai), the hour between T and
 * midnight in the new zone would fall on the old week's Sunday; it is dated the new week's Monday instead (floor), so
 * nothing lands in a week that has already closed. Weeks and board months keep their Monday keys, so rewards stay
 * unique per (member, month) on the server: no duplicate prize and no lost week from a change. */
export const ZONE_LIST = Object.freeze([...new Set(Object.values(ZONES))]);
export const validZone = tz => ZONE_LIST.includes(tz);
const zlog = S => (Array.isArray(S?.compTz) ? S.compTz.filter(e => e && validZone(e.tz) && Number.isFinite(e.from)) : []);
/** The zone in effect at instant t for this member (DEFAULT_TZ when nothing was ever set). */
export function zoneAt(S, t = Date.now()) {
  let z = DEFAULT_TZ; for (const e of zlog(S)) if (e.from <= t) z = e.tz; return z;
}
/** The member's community zone now. */
export const communityZone = (S, now = Date.now()) => zoneAt(S, now);
/** Record the community's zone (from the server). A change takes effect at the end of the current week in the old
 *  zone. Returns true when something changed. Repeating the same zone changes nothing. */
export function setCommunityZone(S, tz, now = Date.now(), { fresh = false } = {}) {
  if (!S || !validZone(tz)) return false;
  const log = zlog(S), last = log.at(-1), cur = last ? last.tz : DEFAULT_TZ;
  // fresh: no week was ever sent from this account, so nothing can be re-scored: the zone applies from the start.
  if (fresh && !log.length) { if (tz === DEFAULT_TZ) return false; S.compTz = [{ tz, from: 0 }]; return true; }
  if (last && last.from > now) { // a change still waiting for its week to close: replace it, or cancel it
    log.pop(); const before = log.at(-1)?.tz || DEFAULT_TZ;
    S.compTz = tz === before ? log : [...log, { tz, from: last.from }]; return true;
  }
  if (tz === cur) return false;
  const T = weekOf(now, cur).closesAt;
  S.compTz = [...log, { tz, from: T }];
  return true;
}
/** The competition day (YYYY-MM-DD) of instant t for this member. */
export function compDayKey(S, t) {
  const log = zlog(S); let e = null; for (const x of log) if (x.from <= t) e = x;
  if (!e) return keyOf(t, DEFAULT_TZ);
  const prev = log[log.indexOf(e) - 1]?.tz || DEFAULT_TZ, floor = keyOf(e.from, prev), k = keyOf(t, e.tz);
  return k < floor ? floor : k;
}
/** The competition week key (Monday) of instant t for this member. */
export const compWeekKeyFor = (S, t = Date.now()) => mondayOf(compDayKey(S, t));
/** The instant this member's competition week containing t starts (for weekScore's ws). */
export function compWeekStartFor(S, t = Date.now()) {
  const wk = compWeekKeyFor(S, t), z = zoneAt(S, t), s = startOf(wk, z);
  const log = zlog(S), e = [...log].reverse().find(x => x.from <= t);
  return e && keyOf(e.from, log[log.indexOf(e) - 1]?.tz || DEFAULT_TZ) === wk ? e.from : s; // the first week after a change starts at T
}
