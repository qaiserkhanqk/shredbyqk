// Training learns two more habits (audit fixes, 23 Dec 2026; QK: "learns behaviour over time"). Beside js/learn.js,
// which adjusts sets and load from how sessions felt. Pure: no DOM, storage or clock. tests/train-learn.test.mjs.
//
// The limits (docs/audit/2026-12-22/BUILD-BRIEF.md): a learned change is small, explained in one line, reversible by
// the member, and never overrides a safety hold, a sore-area rule or a condition guard. So:
//   swaps   a swap she picks by hand on 3 separate days [J] is made for her next time, with a line saying so and a way
//           to stop it. It is applied only if the caller's own `ok` test passes today (equipment, sore areas, avoid
//           list, condition guards). Swapping back by hand, or "Stop this swap", forgets it.
//   length  when her last 4 finished sessions [J] all ended with a quarter or more of the planned sets left, the app
//           OFFERS her usual length for today. It never shortens by itself and never lengthens anything.
// State: S.trainLearn = { swaps: { 'from>to': { days: [dayKey], off?: true } }, lens: [{ at, planned, done, minutes }] }
// It stays on the phone (js/owner.js; tests/privacy-payloads.test.mjs).
export const SWAP_DAYS = 3, LEN_SESSIONS = 4, LEN_SHARE = 0.75, LEN_MIN = 20, LEN_STEP = 5; // all [J]
const st = S => { const t = (S.trainLearn ||= { swaps: {}, lens: [] }); t.swaps ||= {}; t.lens ||= []; return t; };
const key = (from, to) => `${from}>${to}`;

/** She swapped `from` for `to` by hand today. Swapping a learned pair back (to → from) forgets that pair. */
export function noteSwap(S, from, to, day) {
  if (!from || !to || from === to) return;
  const t = st(S), back = t.swaps[key(to, from)];
  if (back) { delete t.swaps[key(to, from)]; return; } // she undid it: reversible, and no opposite habit is started
  const r = (t.swaps[key(from, to)] ||= { days: [] });
  if (r.off) { delete r.off; r.days = []; }
  if (!r.days.includes(day)) r.days = [...r.days, day].slice(-6);
  for (const k of Object.keys(t.swaps)) if (k.startsWith(from + '>') && k !== key(from, to)) delete t.swaps[k]; // one habit per exercise: the latest
}
/** The swaps learned so far: { from: to }. */
export function learnedSwaps(S) {
  return Object.fromEntries(Object.entries(S?.trainLearn?.swaps || {}).filter(([, r]) => !r.off && (r.days || []).length >= SWAP_DAYS).map(([k]) => k.split('>')));
}
/** "Stop this swap": forget it until she builds the habit again. */
export function forgetSwap(S, from) { const t = st(S); for (const k of Object.keys(t.swaps)) if (k.startsWith(from + '>')) delete t.swaps[k]; }
/**
 * Apply learned swaps to today's items. ok(id): the caller's own test (equipment, sore areas, avoid, guards); a swap
 * that fails it today is simply not made. skip: exercises already swapped today by hand.
 * @returns { items, used: [{ from, to, why: 'learned' }] }
 */
export function applyLearned(items, S, { ok = () => true, skip = [] } = {}) {
  const map = learnedSwaps(S), ids = new Set(items.map(it => it[0])), used = [];
  const out = items.map(it => { const to = map[it[0]]; if (!to || skip.includes(it[0]) || ids.has(to) || !ok(to)) return it; used.push({ from: it[0], to, why: 'learned' }); ids.add(to); return [to, ...it.slice(1)]; });
  return { items: out, used };
}

/** A finished session: sets planned and done, and the minutes it took. */
export function noteLength(S, { at, planned, done, minutes }) {
  if (!(planned > 0) || !(done > 0)) return;
  const t = st(S); t.lens = [...t.lens, { at, planned, done, minutes: Math.round(+minutes) || 0 }].slice(-12);
}
/**
 * The offer, or null. Never while a hold is on (pass hold: true), never above today's planned minutes, never under 20.
 * @returns { minutes, text } e.g. "You usually stop at about 35 minutes. Use 35 today?"
 */
export function lengthOffer(S, { plannedMinutes = 0, hold = false, capOn = false, now = Date.now() } = {}) {
  if (hold || capOn) return null;
  const t = S?.trainLearn; if (!t || t.lenOff > now) return null;
  const last = (t.lens || []).slice(-LEN_SESSIONS);
  if (last.length < LEN_SESSIONS || !last.every(x => x.done / x.planned <= LEN_SHARE && x.minutes >= LEN_MIN)) return null;
  const usual = [...last.map(x => x.minutes)].sort((a, b) => a - b)[Math.floor(last.length / 2)], minutes = Math.max(LEN_MIN, Math.round(usual / LEN_STEP) * LEN_STEP);
  if (!(plannedMinutes > 0) || minutes >= plannedMinutes) return null;
  return { minutes, text: `You usually stop at about ${minutes} minutes. Use ${minutes} today? Main lifts stay.` };
}
/** "Not now": no length offer for 4 weeks [J]. */
export const snoozeLength = (S, now = Date.now()) => { st(S).lenOff = now + 28 * 864e5; };
