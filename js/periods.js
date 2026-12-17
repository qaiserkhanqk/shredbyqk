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
