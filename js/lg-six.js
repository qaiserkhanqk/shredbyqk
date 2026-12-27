// The six-month plan (six-month Twin brief, section 5, 27 Dec 2026). Pure: rules, dates and records only. The screen is
// js/lg-six-ui.js, inside Longevity. Private: kept in S.lg.six on the phone and read by no report, coach copy or share
// (tests/lg-privacy.test.mjs). It never writes a training, food or rehab plan, a score or a measurement.
//
// How time works: six calendar months from the member's own local start date. A start on the 31st uses the last day of a
// shorter month and goes back to the 31st after it. A break moves the remaining dates on by the days it lasted. Months
// nobody reviewed stay "not reviewed": only the newest due review is ever offered, so there is never a pile of them.
import { addDay } from './local-day.js';
import * as L from './lg-core.js';
import { recoveryMonth } from './lg-month.js';
import { sleepDays } from './daily-inputs.js';

export const SIX_V = 'six-1', MONTHS = 6;
const DAY = 864e5, KEY = /^\d{4}-\d{2}-\d{2}$/, isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
export const THEMES = Object.freeze(['Start a routine', 'Keep it going', 'Look back and adjust', 'Fit it to your life', 'Make it last', 'Choose what is next']);
/** What a member can work on. Each has one small behaviour and one thing to look at. [J] our own choices. */
export const GOALS = Object.freeze([
  { id: 'move', label: 'Move more often', behaviour: 'Walk for 10 minutes on five days a week', measure: 'steps' },
  { id: 'strong', label: 'Get stronger', behaviour: 'Do two training days a week', measure: 'days' },
  { id: 'sleep', label: 'Sleep better', behaviour: 'Keep the same bedtime on five nights a week', measure: 'sleep' },
  { id: 'energy', label: 'Have more energy', behaviour: 'Do a morning check-in on four days a week', measure: 'self' },
  { id: 'own', label: 'My own goal', behaviour: '', measure: 'self' },
]);
/** min: days with a record needed in a 28-day window before a figure is shown [J], in line with js/twin/core.js. */
export const MEASURES = Object.freeze({
  steps: { name: 'Steps a day', unit: 'steps', min: 16, round: 1 },
  days: { name: 'Training days in four weeks', unit: 'days', min: 0, round: 1 },
  sleep: { name: 'Sleep a night', unit: 'hours', min: 16, round: 10 },
  self: { name: 'Your own rating', unit: 'of 5', min: 1, round: 1 },
});
export const HELPED = Object.freeze([['time', 'A set time'], ['people', 'Someone with me'], ['small', 'Keeping it small'], ['remind', 'A reminder'], ['none', 'Nothing yet']]);
export const NEXT = Object.freeze([['keep', 'Keep it the same'], ['smaller', 'Make it smaller'], ['more', 'Do a little more'], ['change', 'Change my goal'], ['pause', 'Take a break']]);
export const LAST = Object.freeze([['maintain', 'Keep this going'], ['new', 'Start a new goal'], ['pause', 'Take a break']]);

/* ---------- Dates ---------- */
const days = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / DAY);
export const addDays = addDay; // js/local-day.js: arithmetic on a day key
/** n calendar months after a day; a day the month does not have becomes its last day. */
export function addMonths(k, n) {
  const [y, m, d] = k.split('-').map(Number), t = m - 1 + n, yy = y + Math.floor(t / 12), mm = ((t % 12) + 12) % 12, last = new Date(Date.UTC(yy, mm + 1, 0)).getUTCDate();
  return `${yy}-${String(mm + 1).padStart(2, '0')}-${String(Math.min(d, last)).padStart(2, '0')}`;
}
export const plan = S => (isObj(S?.lg?.six) && S.lg.six.v === SIX_V && KEY.test(S.lg.six.start || '') ? S.lg.six : null);
/** Finished breaks, plus the one that is open now. */
const pausedDays = (p, today) => (p.breaks || []).reduce((n, b) => n + Math.max(0, days(b.from, b.to || (today > b.from ? today : b.from))), 0);
/** The day review n (1 to 6) is due. */
export const dueOf = (p, n, today = p.start) => addDays(addMonths(p.start, n), pausedDays(p, today));

/* ---------- What was observed ---------- */
/** One measure over the 28 days that end on a day. Only the member's own records; too few gives value null. */
export function observe(S, measure, end, { now, tz } = {}) {
  const M = MEASURES[measure], from = addDays(end, -27); if (!M || measure === 'self') return null;
  let v = [], value = null;
  if (measure === 'steps') v = Object.entries(S?.food?.steps || {}).filter(([k, n]) => KEY.test(k) && k >= from && k <= end && +n > 0).map(([, n]) => +n);
  if (measure === 'sleep') v = sleepDays(S, { now, from, to: end }).map(x => x.h);
  if (measure === 'days') { const set = new Set((S?.sessions || []).filter(x => x && !x.demo && Number.isFinite(x.at) && x.at <= now).map(x => L.localDate(x.at, tz)).filter(k => k >= from && k <= end)); return { value: set.size, count: set.size, from, to: end }; }
  if (v.length >= M.min) value = Math.round(v.reduce((a, b) => a + b, 0) / v.length * M.round) / M.round;
  return { value, count: v.length, from, to: end };
}

/* ---------- Writing the member's own plan ---------- */
const text = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const rate = v => (Number.isInteger(v) && v >= 1 && v <= 5 ? v : null);
/** Start. pick: { goal, behaviour?, own?, rating? }. A second start while one is running changes nothing. */
export function start(S, pick, { now, tz } = {}) {
  const old = plan(S); if (old && old.state !== 'done') return { ok: false, reason: 'running' };
  const g = GOALS.find(x => x.id === pick?.goal), today = L.localDate(now, tz); if (!g || !today) return { ok: false, reason: 'goal' };
  const own = text(pick.own, 60), behaviour = text(pick.behaviour, 120) || g.behaviour;
  if (g.id === 'own' && !own) return { ok: false, reason: 'own' }; if (!behaviour) return { ok: false, reason: 'behaviour' };
  const lg = (S.lg ||= {}), past = [...(old?.past || []), ...(old ? [{ start: old.start, ended: old.ended, goal: old.goals.at(-1), baseline: old.baseline, reviews: old.reviews }] : [])].slice(-4);
  const base = g.measure === 'self' ? { value: rate(pick.rating), count: 1, from: today, to: today } : observe(S, g.measure, today, { now, tz });
  lg.six = { v: SIX_V, id: `six-${now}`, start: today, startedAt: now, state: 'on', goals: [{ at: today, goal: g.id, own: g.id === 'own' ? own : '', behaviour, measure: g.measure }], baseline: { ...base, measure: g.measure, day: today }, reviews: {}, breaks: [], ...(past.length ? { past } : {}) };
  return { ok: true, plan: lg.six };
}
/** A new goal keeps the start, the first baseline and every review. The new goal gets its own starting figure. */
export function changeGoal(S, pick, { now, tz } = {}) {
  const p = plan(S), g = GOALS.find(x => x.id === pick?.goal); if (!p || p.state === 'done') return { ok: false, reason: 'none' }; if (!g) return { ok: false, reason: 'goal' };
  const own = text(pick.own, 60), behaviour = text(pick.behaviour, 120) || g.behaviour, today = L.localDate(now, tz); if ((g.id === 'own' && !own) || !behaviour) return { ok: false, reason: 'own' };
  const from = g.measure === 'self' ? { value: rate(pick.rating), count: 1, from: today, to: today } : observe(S, g.measure, today, { now, tz });
  p.goals.push({ at: today, goal: g.id, own: g.id === 'own' ? own : '', behaviour, measure: g.measure, from: { ...from, measure: g.measure, day: today } }); if (p.goals.length > 12) p.goals.splice(1, p.goals.length - 12);
  return { ok: true };
}
export function pause(S, { now, tz } = {}) { const p = plan(S); if (!p || p.state !== 'on') return { ok: false, reason: p ? 'already' : 'none' }; p.state = 'paused'; p.breaks.push({ from: L.localDate(now, tz), to: null }); return { ok: true }; }
export function resume(S, { now, tz } = {}) {
  const p = plan(S), b = p?.breaks.at(-1); if (!p || p.state !== 'paused' || !b) return { ok: false, reason: p ? 'already' : 'none' };
  const t = L.localDate(now, tz); b.to = t < b.from ? b.from : t; p.state = 'on'; return { ok: true }; // flying west can make "today" earlier
}
/** Delete the whole plan: goals, figures, reviews and earlier plans. The member's other records are not touched. */
export function remove(S) { if (!S?.lg?.six) return false; delete S.lg.six; return true; }
/**
 * Save the review that is due. Twice for the same month is one review. answers: { helped, next, rating }.
 * The next step chosen is recorded; only a break, the end of the plan, or "smaller" and "more" (their own words) act on it.
 */
export function review(S, n, answers = {}, { now, tz } = {}) {
  const st = status(S, { now, tz }), p = plan(S); if (!p) return { ok: false, reason: 'none' };
  if (p.reviews[n]) return { ok: true, already: true }; if (st.due !== n) return { ok: false, reason: 'not-due' };
  const opts = (n === MONTHS ? LAST : NEXT).map(x => x[0]); if (!opts.includes(answers.next)) return { ok: false, reason: 'next' };
  const helped = HELPED.some(h => h[0] === answers.helped) ? answers.helped : null, g = p.goals.at(-1), today = L.localDate(now, tz);
  p.reviews[n] = { day: today, helped, next: answers.next, measure: g.measure, seen: g.measure === 'self' ? { value: rate(answers.rating), count: 1, from: today, to: today } : observe(S, g.measure, today, { now, tz }) };
  if (n === MONTHS) { p.state = 'done'; p.ended = today; p.then = answers.next; }
  else if (answers.next === 'pause') pause(S, { now, tz });
  return { ok: true };
}

/* ---------- Reading it ---------- */
/**
 * Where the plan is today. → null, or { state, month (1 to 6), theme, due (the one review to offer) | null, nextDue,
 * marks: ['done' | 'missed' | 'now' | 'ahead'] }. Nothing is written.
 */
export function status(S, { now, tz } = {}) {
  const p = plan(S), today = L.localDate(now, tz); if (!p || !today) return null;
  const passed = Array.from({ length: MONTHS }, (_, i) => i + 1).filter(n => today >= dueOf(p, n, today)), newest = passed.at(-1) || 0;
  const running = p.state === 'on', due = running && newest && !p.reviews[newest] ? newest : null, month = Math.min(MONTHS, newest + 1);
  const marks = Array.from({ length: MONTHS }, (_, i) => { const n = i + 1; return p.reviews[n] ? 'done' : n < newest || (n === newest && !running) ? 'missed' : n === (due || month) ? 'now' : 'ahead'; });
  const next = passed.length < MONTHS ? newest + 1 : null;
  return { state: p.state, month: due || month, theme: THEMES[(due || month) - 1], due, nextDue: running && next ? dueOf(p, next, today) : null, marks, goal: p.goals.at(-1), start: p.start };
}
/** What the review shows: the first figure of this goal against now. Never why it moved, and never from too few days. */
export function compare(S, { now, tz } = {}) {
  const p = plan(S); if (!p) return null;
  const g = p.goals.at(-1), M = MEASURES[g.measure], a = g.from || (p.baseline.measure === g.measure ? p.baseline : null), today = L.localDate(now, tz);
  const b = g.measure === 'self' ? null : observe(S, g.measure, today, { now, tz }), out = { name: M.name, unit: M.unit, self: g.measure === 'self', before: a, now: b, change: null, why: null };
  if (out.self) return out;
  if (!a || a.value == null) out.why = 'start'; else if (b.value == null) out.why = 'now'; else if (b.from <= a.to) out.why = 'overlap';
  else out.change = Math.round((b.value - a.value) * M.round) / M.round;
  return out;
}
/** What this goal cannot show yet, in plain words, so nothing is guessed. */
export function missing(S, { now, tz } = {}) {
  const c = compare(S, { now, tz }); if (!c || c.self) return [];
  const M = MEASURES[plan(S).goals.at(-1).measure], out = [];
  if (c.now.value == null) out.push({ name: M.name, have: c.now.count, need: M.min });
  return out;
}
export const checkinsThisMonth = (S, { now, tz }) => recoveryMonth(S?.readiness || [], L.localDate(now, tz).slice(0, 7), tz).days;
