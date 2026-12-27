// "What if?" schedule sums (six-month Twin brief, section 4, 27 Dec 2026). Pure, and only arithmetic on time.
// It takes plain rows in and gives new objects back: it never reads or writes the member's saved state, so nothing here
// can change a plan. It says what a week would add up to. It never says what a body would do.
const KEY = /^\d{4}-\d{2}-\d{2}$/, whole = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;
const DONE = ['completed', 'partial'], OFF = ['void', 'rest', 'deferred', 'held', 'missed', 'unknown'];

/**
 * One week with one session changed. rows: [{ day, minutes, status }] (js/opportunity.js range, with planned minutes).
 * change: { day, minutes } a shorter or longer session, or { day, defer: true } not done that day.
 * → { ok, planned, after, delta, changed, same: [days], done: [days], deferred } or { ok: false, reason }.
 * Finished sessions are counted apart and can never be changed. Minutes nobody knows are not guessed.
 */
export function weekIf(rows, change) {
  const list = (Array.isArray(rows) ? rows : []).filter(r => r && KEY.test(r.day) && !OFF.includes(r.status)).map(r => ({ day: r.day, minutes: r.minutes, done: DONE.includes(r.status) })).sort((a, b) => a.day.localeCompare(b.day));
  if (new Set(list.map(r => r.day)).size !== list.length) return { ok: false, reason: 'two-on-a-day' };
  const open = list.filter(r => !r.done);
  if (open.some(r => !whole(r.minutes, 1, 600))) return { ok: false, reason: 'unknown-minutes' };
  const hit = open.find(r => r.day === change?.day); if (!hit) return { ok: false, reason: 'no-session' };
  if (change.defer !== true && !whole(change.minutes, 1, 600)) return { ok: false, reason: 'bad-minutes' };
  const to = change.defer === true ? 0 : change.minutes, planned = open.reduce((n, r) => n + r.minutes, 0), after = planned - hit.minutes + to;
  return { ok: true, planned, after, delta: after - planned, changed: { day: hit.day, from: hit.minutes, to }, same: open.filter(r => r !== hit).map(r => r.day), done: list.filter(r => r.done).map(r => r.day), deferred: change.defer === true ? hit.day : null };
}

/** Time in bed between two clock times. It is time set aside for sleep, not sleep. null when a time is not readable. */
export function bedWindow(bed, up) {
  const m = t => { const x = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(t || ''); return x ? +x[1] * 60 + +x[2] : null; }, a = m(bed), b = m(up);
  if (a == null || b == null || a === b) return null;
  return (b - a + 1440) % 1440;
}
/** Walking on chosen days: minutes a week. */
export const walkWeek = (days, minutes) => (whole(days, 0, 7) && whole(minutes, 0, 240) ? days * minutes : null);
