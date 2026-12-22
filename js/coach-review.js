// Coach dashboard: the weekly review round (five-star roadmap, Coaching, 22 Dec 2026). The "This week" card already
// writes one summary per client from what they logged (js/weekly-summary.js). What was missing next to Everfit,
// TrueCoach and Trainerize was the round itself: which clients the coach has been through this week, who is left,
// and a line the coach keeps for themself about each review. This module holds those marks.
// A mark belongs to the week it was made in (Monday to Sunday, the dashboard's week: js/dash.js weekStart), so the
// round starts again every Monday. Marks are the coach's own and stay with the desk (js/coach-notes.js, this browser
// only); the client is told nothing unless the coach sends a message in the usual way.
// Pure functions, unit tested (tests/coach-review.test.mjs).
const D = 864e5, DATE = /^\d{4}-\d{2}-\d{2}$/, ID = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;
export const REVIEW_NOTE_MAX = 300;
export const KEEP_WEEKS = 12; // older rounds are dropped
const key = t => { const x = new Date(t); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
/** The Monday of the week `now` falls in, as YYYY-MM-DD (local time). */
export const weekKey = (now = Date.now()) => { const d = new Date(now); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return key(d.getTime()); };
const str = (v, max) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

export function cleanReviews(r) {
  const out = {};
  for (const wk of Object.keys(r && typeof r === 'object' ? r : {}).filter(k => DATE.test(k)).sort().slice(-KEEP_WEEKS)) {
    const by = {};
    for (const [id, m] of Object.entries(r[wk] || {})) { if (!ID.test(id) || typeof m?.at !== 'string' || Number.isNaN(Date.parse(m.at))) continue; const note = str(m.note, REVIEW_NOTE_MAX); by[id] = { at: new Date(Date.parse(m.at)).toISOString(), ...(note ? { note } : {}) }; }
    if (Object.keys(by).length) out[wk] = by;
  }
  return out;
}
/** Marks a client as reviewed this week, with an optional private line. Marking again updates the line and the time. */
export function markReviewed(reviews, id, { now = Date.now(), note = '' } = {}) {
  if (!ID.test(String(id))) return null;
  const n = str(note, REVIEW_NOTE_MAX), m = { at: new Date(now).toISOString(), ...(n ? { note: n } : {}) };
  (reviews[weekKey(now)] ||= {})[id] = m; return m;
}
export function unmarkReviewed(reviews, id, now = Date.now()) { const wk = weekKey(now); if (!reviews[wk]?.[id]) return false; delete reviews[wk][id]; if (!Object.keys(reviews[wk]).length) delete reviews[wk]; return true; }
export const reviewOf = (reviews, id, now = Date.now()) => reviews?.[weekKey(now)]?.[id] || null;

/**
 * This week's round. `summaries` are the weekly summaries in the order the dashboard ranks them (most in need first).
 * @returns { week, todo: [summary], done: [{ ...summary, review }], total, left, line }
 */
export function reviewRound(summaries = [], reviews = {}, now = Date.now()) {
  const wk = weekKey(now), by = reviews?.[wk] || {}, todo = [], done = [];
  for (const s of summaries || []) (by[s.id] ? done : todo).push(by[s.id] ? { ...s, review: by[s.id] } : s);
  done.sort((a, b) => (a.review.at < b.review.at ? 1 : -1));
  const total = todo.length + done.length;
  return { week: wk, todo, done, total, left: todo.length, line: !total ? '' : !todo.length ? `All ${total} reviewed this week` : `${done.length} of ${total} reviewed this week · ${todo.length} to go` };
}
/** "Reviewed Tue 22 Dec" */
export const reviewedLabel = m => (m?.at ? `Reviewed ${new Date(Date.parse(m.at)).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}` : '');
/** The last `weeks` rounds, oldest first: [{ week, done }] counting only clients still on the list (ids). */
export function roundHistory(reviews = {}, ids = [], { now = Date.now(), weeks = 4 } = {}) {
  const keep = new Set(ids), out = [];
  for (let i = weeks - 1; i >= 0; i--) { const wk = weekKey(now - i * 7 * D); out.push({ week: wk, done: Object.keys(reviews?.[wk] || {}).filter(id => keep.has(id)).length }); }
  return out;
}
