// Habits QK assigns from the coach dashboard (daily steps, bed by a time, water, protein, a custom yes/no).
// Pure functions, unit tested (tests/habits.test.mjs). The client ticks them on Home (js/habits-ui.js); the
// coach sees the last 7 days on the dashboard (js/coach-habits.js) and in the weekly summary (js/weekly-summary.js).
//
// Shapes
//   assignment (coach → client): { habits: [{ id, kind, target, label }], note, at: ISO }
//   client store (S.habits):      { list: [...habits with since], at, note, log: { 'YYYY-MM-DD': { [id]: true | 'steps' | 'food' } }, remind: { on, time } }
//     true = the client tapped it; 'steps' / 'food' = ticked by the app (Apple Health steps, food-log protein)
//   synced to the coach:          { list, log (last 14 days) }  (numbers and labels only)

import { eatenEntries } from './fooddays.js';

export const MAX_HABITS = 8;
export const dayKey = t => { const x = new Date(t); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
/** The local calendar day `n` days before `now` (calendar arithmetic, not 24-hour steps, so a 23-hour or 25-hour day
 *  around a clock change never repeats or skips a date; 13 Dec 2026 review, mind.md M06). */
export const daysBack = (now, n) => { const x = new Date(now); return dayKey(new Date(x.getFullYear(), x.getMonth(), x.getDate() - n, 12)); };

export const KINDS = {
  steps: { name: 'Daily steps', unit: 'steps', def: 8000, min: 1000, max: 30000, auto: true },
  bed: { name: 'In bed by', unit: 'time', def: '23:00' },
  water: { name: 'Water', unit: 'litres', def: 2.5, min: 0.5, max: 6 },
  protein: { name: 'Protein target', unit: 'g', def: null, min: 30, max: 400 },
  custom: { name: 'Custom (yes/no)', unit: null, def: null },
};

const clampN = (v, k) => { const n = +v; return Number.isFinite(n) ? Math.min(k.max, Math.max(k.min, n)) : k.def; };
const cleanText = s => String(s ?? '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 60);
const cleanTime = t => (/^([01]\d|2[0-3]):[0-5]\d$/.test(String(t || '')) ? t : null);

/** One habit, cleaned: unknown kinds dropped, numbers clamped, labels short. Returns null when unusable. */
export function cleanHabit(h) {
  if (!h || !KINDS[h.kind]) return null;
  const k = KINDS[h.kind], id = cleanText(h.id).replace(/[^\w-]/g, '').slice(0, 40) || `${h.kind}-${Math.random().toString(36).slice(2, 8)}`;
  let target = null;
  if (h.kind === 'steps' || h.kind === 'water') target = clampN(h.target ?? k.def, k);
  if (h.kind === 'steps') target = Math.round(target / 100) * 100;
  // Water to 0.05 L (was 0.1), so a 0.25 L suggested step such as 2.75 L survives the coach saving it (14 Dec 2026 5/5 work (training)).
  if (h.kind === 'water') target = Math.round(target * 20) / 20;
  if (h.kind === 'protein') target = h.target == null || h.target === '' ? null : Math.round(clampN(h.target, k));
  if (h.kind === 'bed') target = cleanTime(h.target) || k.def;
  const label = cleanText(h.label);
  if (h.kind === 'custom' && !label) return null;
  // The coach's own step size for suggestions (14 Dec 2026 5/5 work (training)): steps, grams, litres or minutes
  // (bed), and adapt: false to switch suggestions off for this habit. Kept only when they make sense.
  const st = +h.step, stepOk = STEP_DEF[h.kind] != null && Number.isFinite(st) && st > 0 && st <= STEP_DEF[h.kind].max;
  return { id, kind: h.kind, target, label: label || null, ...(h.since ? { since: String(h.since).slice(0, 10) } : {}), ...(stepOk ? { step: st } : {}), ...(h.adapt === false ? { adapt: false } : {}) };
}

/** What the client reads on Home. */
export function habitLabel(h) {
  if (h.label && h.kind === 'custom') return h.label;
  if (h.kind === 'steps') return `Walk ${Number(h.target).toLocaleString('en-US')} steps`;
  if (h.kind === 'bed') return `In bed by ${h.target}`;
  if (h.kind === 'water') return `Drink ${h.target} litres of water`;
  if (h.kind === 'protein') return h.target ? `Hit ${h.target} g of protein` : 'Hit your protein target';
  return h.label || 'Habit';
}

/** A coach's assignment, cleaned (at most 8 habits, no duplicates). */
export function cleanAssignment(a) {
  if (!a || !Array.isArray(a.habits)) return null;
  const seen = new Set(), habits = [];
  for (const h of a.habits) { const c = cleanHabit(h); if (c && !seen.has(c.id)) { seen.add(c.id); habits.push(c); } if (habits.length >= MAX_HABITS) break; }
  return { habits, note: String(a.note || '').replace(/[<>]/g, '').slice(0, 200), at: a.at || new Date().toISOString() };
}

/**
 * Apply a newer assignment to the client's store. Keeps the log and the reminder; a habit that was already there keeps
 * its start day, a new one starts today. Returns the new store, or null when nothing changed (older or same assignment).
 */
export function applyAssignment(store, assignment, now = Date.now()) {
  const a = cleanAssignment(assignment); if (!a) return null;
  const cur = store || {};
  if (cur.at && a.at && Date.parse(cur.at) >= Date.parse(a.at)) return null;
  const old = Object.fromEntries((cur.list || []).map(h => [h.id, h]));
  // A target the client picked from a suggestion (changed.by 'client'): kept on the habit while the coach keeps that
  // target; when the coach sets another, the coach's wins and suggestions for it wait 2 weeks (14 Dec 2026 5/5 work (training)).
  const stepOff = { ...(cur.stepOff || {}) };
  const list = a.habits.map(h => {
    const ch = old[h.id]?.changed, keep = ch && String(ch.to) === String(h.target);
    if (ch && !keep) stepOff[h.id] = dayKey(now);
    const prev = old[h.id], was = prev && String(prev.target) !== String(h.target) ? withWas(prev, now) : prev?.was; // what earlier days are read against (targetOn)
    return { ...h, since: prev?.since || dayKey(now), ...(keep ? { changed: ch } : {}), ...(was?.length ? { was } : {}) };
  });
  return { ...cur, list, at: a.at, note: a.note, log: cur.log || {}, remind: cur.remind || { on: false, time: '20:00' }, ...(Object.keys(stepOff).length ? { stepOff } : {}) };
}

/** Protein grams logged per day from the food log (S.food.log): { 'YYYY-MM-DD': grams }. */
export function proteinByDay(log, now = Date.now()) {
  const out = {};
  // Only food that was really eaten (js/fooddays.js eatenEntries): a deleted, draft, future or repeated entry never ticks a habit (audit J11).
  for (const e of eatenEntries(log, now)) if (e.protein > 0) { const k = dayKey(e.at); out[k] = (out[k] || 0) + e.protein; }
  return out;
}

/** The protein goal for a habit: the number QK set, else the client's own protein target from the app. */
export const proteinGoal = (h, proteinTarget) => Number(h.target) || Number(proteinTarget) || null;
/** The target a habit had on a day (26 Dec 2026, audit J14): a day before the target changed is read against the one it
 *  had then. h.was: [{ until: first day of the next target, target }] (oldest first), kept on every change. */
export function targetOn(h, day) {
  const w = (h.was || []).find(x => x?.until && day < x.until); if (w) return w.target;
  return h.changed?.at && day < h.changed.at && h.changed.from != null && !(h.was || []).length ? h.changed.from : h.target;
}
const withWas = (h, now) => [...(h.was || []), { until: dayKey(now), target: h.target ?? null }].slice(-6);

/** Reached without a tap: steps from Apple Health at the target, or protein from the food log at the target.
 *  opts = { steps: { day: count }, protein: { day: grams }, proteinTarget: grams | null, goals: { day: grams } } (any part
 *  may be missing). goals: her own protein target as it was on earlier days (store.goals, written by autoTick). */
export function autoHit(h, day, { steps = {}, protein = {}, proteinTarget = null, goals = null } = {}) {
  if (h.kind === 'steps') return Number(steps?.[day]) >= Number(targetOn(h, day));
  if (h.kind === 'protein') { const g = proteinGoal({ target: targetOn(h, day) }, goals?.[day] ?? proteinTarget); return !!g && Number(protein?.[day]) >= g; }
  return false;
}

/** The day's number from a feed, or null when there is none: no data, no permission or a feed that stopped is unknown,
 *  never 0 (and never "missed"). A zero is read as "nothing recorded", since a phone that was not carried or a feed
 *  without permission also reports nothing. */
const reading = (map, day) => { const v = Number(map?.[day]); return Number.isFinite(v) && v > 0 ? v : null; };

/** Is this habit done on this day? A tick in the log, or reached on its own (steps, protein; see autoHit). */
export function isDone(h, day, log = {}, opts = {}) {
  if (log[day]?.[h.id]) return true;
  return autoHit(h, day, opts);
}

/** Tick or untick a habit for a day (returns a new log). Steps that reached the target can't be unticked. */
export function toggle(log = {}, day, id) {
  const d = { ...(log[day] || {}) };
  if (d[id]) delete d[id]; else d[id] = true;
  const out = { ...log, [day]: d }; if (!Object.keys(d).length) delete out[day];
  return out;
}

/**
 * Habits reached on their own today (steps from Apple Health, protein from the food log) get written into the log as
 * 'steps' / 'food', so the coach sees the tick. A 'food' tick is taken back if a deleted meal drops protein under the
 * target again; a tap (true) is never touched. Old callers pass a steps map as the second argument.
 * 26 Dec 2026 (audit J14): the last RECONCILE_DAYS days are checked too, not only today, so a meal edited, added or
 * deleted on an earlier day corrects the tick the app itself wrote (and the coach's copy), against the target that day
 * had. No protein feed or no target at all is unknown and changes nothing.
 */
export const RECONCILE_DAYS = 14; // the same 14 days forSync sends
export function autoTick(store, opts = {}, now = Date.now()) {
  if (!store?.list?.length) return { store, ticked: [], unticked: [] };
  const o = opts && (opts.steps || opts.protein || opts.proteinTarget != null) ? { ...opts } : { steps: opts || {} };
  const today = dayKey(now), ticked = [], unticked = [], past = [];
  let log = store.log || {}, goals = store.goals || {};
  if (o.proteinTarget > 0 && goals[today] !== o.proteinTarget && store.list.some(h => h.kind === 'protein')) {
    const from = daysBack(now, RECONCILE_DAYS); goals = { ...Object.fromEntries(Object.entries(goals).filter(([k]) => k >= from)), [today]: o.proteinTarget };
  }
  o.goals = goals;
  const set = (day, id, v) => { const d = { ...(log[day] || {}) }; if (v) d[id] = v; else delete d[id]; log = { ...log, [day]: d }; if (!Object.keys(d).length) { log = { ...log }; delete log[day]; } };
  for (let i = RECONCILE_DAYS - 1; i >= 0; i--) {
    const day = daysBack(now, i), isToday = day === today;
    for (const h of store.list) {
      if (h.since && day < h.since) continue;
      const cur = log[day]?.[h.id], hit = autoHit(h, day, o);
      const tick = () => { set(day, h.id, h.kind === 'protein' ? 'food' : 'steps'); isToday ? ticked.push(h.id) : past.push({ day, id: h.id, done: true }); };
      const untick = () => { set(day, h.id, null); isToday ? unticked.push(h.id) : past.push({ day, id: h.id, done: false }); };
      // Her own "not done" (false) is an answer, like a tap: only an empty day is filled in.
      if (cur === undefined && hit) tick();
      else if (cur === 'food' && !hit && opts?.protein && proteinGoal({ target: targetOn(h, day) }, goals[day] ?? o.proteinTarget)) untick();
      // A same-day correction to the step count (a duplicate import removed, a watch re-sync) takes the app's tick back
      // too, like a deleted meal does for protein (13 Dec 2026 review, mind.md M06). Only on a real lower reading: a
      // missing feed is unknown and leaves the tick alone. A tap (true) is never touched.
      else if (cur === 'steps' && !hit && reading(o.steps, day) != null) untick();
    }
  }
  const newGoals = goals !== store.goals && Object.keys(goals).length > 0, changed = newGoals || ticked.length + unticked.length + past.length > 0;
  return { store: changed ? { ...store, log, ...(newGoals ? { goals } : {}) } : store, ticked, unticked, past, changed };
}

/**
 * One habit on one day: 'complete' | 'missed' | 'partial' | 'unknown' | 'paused' | null (before it was assigned).
 *   complete  ticked, or reached on its own (steps, protein)
 *   missed    a measured habit (steps, protein) with a real reading under the target on a finished day, before the feed's
 *             last import; or the person's own "not done" (log value false)
 *   partial   a real reading under the target on a day that may not be fully counted yet: today, or the day of the last
 *             import (opts.lastImport: { steps: ms, protein: ms }) when the feed stopped during it
 *   unknown   no reading (no data, no permission, the feed stopped) or a manual habit with no tick: silence is never a miss
 *   paused    a travel or illness pause
 */
export function dayState(h, day, log = {}, { steps = {}, protein = {}, proteinTarget = null, goals = null, pauses = [], now = Date.now(), lastImport = {} } = {}) {
  if (h.since && day < h.since) return null;
  if (paused(pauses, day)) return 'paused';
  const o = { steps, protein, proteinTarget, goals };
  if (isDone(h, day, log, o)) return 'complete';
  if (log[day]?.[h.id] === false) return 'missed';
  const measured = h.kind === 'steps' || h.kind === 'protein';
  if (!measured) return 'unknown';
  const v = reading(h.kind === 'steps' ? steps : protein, day);
  if (v == null) return 'unknown';
  const last = lastImport?.[h.kind], lastDay = Number.isFinite(last) ? dayKey(last) : null;
  if (day >= dayKey(now) || (lastDay && day >= lastDay)) return 'partial';
  return 'missed';
}

/**
 * The last `days` days (today included): for each habit, done / possible days (only days since it was assigned),
 * the overall rate, and the streak of days with every habit done (today counts once done; an unfinished today
 * doesn't break the streak). Each habit also carries its day states (see dayState), how many days are actually known
 * (observed) and the coverage, so a rate is never shown without how much of the week it rests on.
 * opts.lastImport = { steps: ms, protein: ms }: when each feed last brought in valid data (optional).
 */
export function habitStats(list = [], log = {}, { now = Date.now(), days = 7, steps = {}, protein = {}, proteinTarget = null, goals = null, pauses = [], lastImport = {} } = {}) {
  const o = { steps, protein, proteinTarget, goals };
  // Local calendar days, oldest first: seven distinct dates whatever the clock does (DST, 23:10 schedules).
  const keys = Array.from({ length: days }, (_, i) => daysBack(now, days - 1 - i));
  const off = k => paused(pauses, k);
  const per = list.map(h => {
    const ks = keys.filter(k => (!h.since || k >= h.since) && !off(k));
    const states = Object.fromEntries(ks.map(k => [k, dayState(h, k, log, { ...o, pauses, now, lastImport })]));
    const of = st => ks.filter(k => states[k] === st);
    const doneDays = of('complete'), missedDays = of('missed'), partialDays = of('partial'), unknownDays = of('unknown');
    // Silence is not failure (reviews 12 and 13 Dec 2026): no tick, no reading or a stopped feed is unknown; only a real
    // reading under the target on a finished day (or the person's own "no") is a miss.
    const observed = doneDays.length + missedDays.length + partialDays.length;
    return { id: h.id, kind: h.kind, label: habitLabel(h), done: doneDays.length, possible: ks.length, doneDays, missedDays, partialDays, unknownDays,
      pausedDays: keys.filter(k => (!h.since || k >= h.since) && off(k)), states, observed, coverage: ks.length ? Math.round(observed / ks.length * 100) / 100 : null };
  });
  const done = per.reduce((a, x) => a + x.done, 0), possible = per.reduce((a, x) => a + x.possible, 0);
  const byDay = keys.map(k => { const hs = off(k) ? [] : list.filter(h => !h.since || k >= h.since); return { day: k, of: hs.length, done: hs.filter(h => isDone(h, k, log, o)).length, ...(off(k) ? { paused: true } : {}) }; });
  let streak = 0;
  for (let i = byDay.length - 1; i >= 0; i--) {
    const d = byDay[i]; if (d.paused) continue; // a paused day (travel, illness) neither counts nor breaks the streak
    if (!d.of) break;
    if (d.done === d.of) streak++;
    else if (i === byDay.length - 1) continue; // today isn't over yet
    else break;
  }
  const observed = per.reduce((a, x) => a + x.observed, 0);
  return { per, done, possible, rate: possible ? Math.round(done / possible * 100) : null, observed, coverage: possible ? Math.round(observed / possible * 100) / 100 : null, streak, byDay };
}

/** Pauses (travel, illness): [{ from: 'YYYY-MM-DD', to: 'YYYY-MM-DD' }]. Earlier progress is kept; paused days are left
 *  out of done / possible and skipped by the streak. */
export const paused = (pauses = [], day) => (pauses || []).some(p => p?.from && day >= p.from && (!p.to || day <= p.to));
export function pause(store, from, to = null) { return { ...store, pauses: [...(store?.pauses || []).filter(p => p.from !== from), { from, ...(to ? { to } : {}) }] }; }
export function resume(store, day) { return { ...store, pauses: (store?.pauses || []).map(p => (!p.to || p.to >= day) && p.from <= day ? { ...p, to: daysBack(Date.parse(day + 'T12:00:00'), 1) } : p).filter(p => !p.to || p.to >= p.from) }; }

/** Today's list for Home: each habit with done / auto (reached without a tap), and today's steps or protein. */
export function today(store, { now = Date.now(), steps = {}, protein = {}, proteinTarget = null } = {}) {
  const day = dayKey(now), o = { steps, protein, proteinTarget };
  return (store?.list || []).map(h => ({ ...h, text: habitLabel(h), done: isDone(h, day, store.log, o), auto: autoHit(h, day, o),
    stepsToday: h.kind === 'steps' ? Number(steps?.[day]) || 0 : null,
    proteinToday: h.kind === 'protein' ? Math.round(Number(protein?.[day]) || 0) : null, proteinGoal: h.kind === 'protein' ? proteinGoal(h, proteinTarget) : null }));
}

/** What goes to the coach: the habits and the last 14 days of ticks (labels and yes/no only). */
export function forSync(store, now = Date.now()) {
  if (!store?.list?.length) return null;
  const from = daysBack(now, 13), log = {};
  for (const [k, v] of Object.entries(store.log || {})) if (k >= from) log[k] = v;
  return { list: store.list, log, at: store.at || null, ...(store.pauses?.length ? { pauses: store.pauses.slice(-6) } : {}) };
}

/** Reminder time 'HH:MM' → { hour, minute } (null when invalid). */
export function reminderAt(time) { const t = cleanTime(time); if (!t) return null; const [hour, minute] = t.split(':').map(Number); return { hour, minute }; }

/** In-app reminder (web, or app open): after the chosen time, habits left today, not yet reminded today. */
export function reminderDue(store, { now = Date.now(), steps = {}, protein = {}, proteinTarget = null } = {}) {
  if (!store?.remind?.on || !store.list?.length) return false;
  const at = reminderAt(store.remind.time); if (!at) return false;
  const d = new Date(now); if (d.getHours() * 60 + d.getMinutes() < at.hour * 60 + at.minute) return false;
  if (store.remind.shown === dayKey(now) || paused(store.pauses, dayKey(now))) return false; // no reminder while paused
  return today(store, { now, steps, protein, proteinTarget }).some(h => !h.done);
}


/* ---------- Habits that adapt: the next step, or an easier one (14 Dec 2026 5/5 work (training)) ---------- */
// After 2 weeks with a habit, the app suggests a change, never makes one: hit on 85%+ of the days it could tell, the
// next step; hit on under 40%, an easier step. Only days with a real answer count (a tick, a reading, a "not done");
// unknown days and paused days are left out, as in habitStats, and at least 7 of the 14 days must be known. The step is
// the coach's (habit.step) or QK's default below; the coach can switch suggestions off (adapt: false) and can change
// any target the client picks. Steps and thresholds are coaching defaults (habit-shaping practice: small steps once a
// habit is steady), not trial results.
export const STEP_DEF = Object.freeze({
  steps: { step: 1000, max: 5000, up: 20000, down: 3000 },
  water: { step: 0.25, max: 1, up: 4, down: 1 },
  protein: { step: 10, max: 40, up: 400, down: 30 },
  bed: { step: 15, max: 60, up: '21:00', down: '23:45' }, // minutes earlier (harder) or later (easier)
});
export const ADAPT = Object.freeze({ days: 14, minKnown: 7, high: 0.85, low: 0.4, quiet: 14 });
const toMin = t => { const [h, m] = String(t).split(':').map(Number); return h * 60 + m; };
const fromMin = n => `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;
const daysSince = (now, day) => (day ? Math.round((Date.parse(dayKey(now) + 'T12:00:00') - Date.parse(day + 'T12:00:00')) / 864e5) : Infinity);
/** The new target one step harder ('up') or easier ('down'), or null when there is no room (a limit, no number). */
export function stepTarget(h, dir, { proteinTarget = null, weightKg = null } = {}) {
  const D = STEP_DEF[h.kind]; if (!D) return null;
  const st = +h.step > 0 ? +h.step : D.step;
  if (h.kind === 'bed') { const cur = toMin(h.target || '23:00'), to = dir === 'up' ? cur - st : cur + st; return dir === 'up' ? (to >= toMin(D.up) ? fromMin(to) : null) : (to <= toMin(D.down) ? fromMin(to) : null); }
  const cur = h.kind === 'protein' ? proteinGoal(h, proteinTarget) : Number(h.target); if (!(cur > 0)) return null;
  // Protein never suggested past 2.2 g per kg of body weight (the top of the usual sports range); the coach can go further.
  const up = h.kind === 'protein' && weightKg > 0 ? Math.min(D.up, Math.round(2.2 * weightKg)) : D.up;
  const round = h.kind === 'water' ? v => Math.round(v * 100) / 100 : h.kind === 'steps' ? v => Math.round(v / 100) * 100 : Math.round;
  const to = round(dir === 'up' ? cur + st : cur - st);
  return dir === 'up' ? (to <= up ? to : null) : (to >= D.down ? to : null);
}
/**
 * Suggestions for the client, at most one per habit: [{ id, dir: 'up'|'down', from, to, hit, known, label, text }].
 * opts as habitStats (steps, protein, proteinTarget, lastImport) plus weightKg; store.stepOff = { [id]: day } (a "not
 * now" keeps that habit quiet for 2 weeks); holds: { [kind]: true } while a hold covers that kind (js/habits-ui.js holdsFor):
 * no harder step is offered then, an easier one still is (26 Dec 2026, audit J07); a habit changed (habit.changed.at) or assigned in the last 2 weeks waits.
 */
export function stepOffers(store, { now = Date.now(), steps = {}, protein = {}, proteinTarget = null, lastImport = {}, weightKg = null, holds = {}, goals = store?.goals || null } = {}) {
  const out = [], pauses = store?.pauses || [], log = store?.log || {};
  for (const h of store?.list || []) {
    if (h.adapt === false || !STEP_DEF[h.kind]) continue;
    if (daysSince(now, h.since) < ADAPT.days || daysSince(now, h.changed?.at) < ADAPT.days || daysSince(now, store?.stepOff?.[h.id]) < ADAPT.quiet) continue;
    // The 14 finished days before today (today isn't over, so it can't count as a miss).
    const keys = Array.from({ length: ADAPT.days }, (_, i) => daysBack(now, ADAPT.days - i)).filter(k => (!h.since || k >= h.since) && !paused(pauses, k));
    const states = keys.map(k => dayState(h, k, log, { steps, protein, proteinTarget, goals, pauses, now, lastImport }));
    const hit = states.filter(x => x === 'complete').length, known = states.filter(x => x === 'complete' || x === 'missed' || x === 'partial').length;
    if (known < ADAPT.minKnown) continue;
    const share = hit / known, dir = share >= ADAPT.high ? 'up' : share < ADAPT.low ? 'down' : null; if (!dir || (dir === 'up' && holds[h.kind])) continue;
    const to = stepTarget(h, dir, { proteinTarget, weightKg }); if (to == null) continue;
    const from = h.kind === 'protein' ? proteinGoal(h, proteinTarget) : h.target, label = habitLabel({ ...h, target: to }), was = habitLabel(h);
    const text = dir === 'up'
      ? `You did “${was}” on ${hit} of the ${known} days the app could tell in the last 2 weeks. Ready for the next step: ${label.charAt(0).toLowerCase() + label.slice(1)}?`
      : `“${was}” was done on ${hit} of the ${known} days the app could tell in the last 2 weeks. A smaller step can make it stick: ${label.charAt(0).toLowerCase() + label.slice(1)} for now?`;
    out.push({ id: h.id, kind: h.kind, dir, from, to, hit, known, label, text: `${text} This is a suggestion: nothing changes unless you tap, and QK (your coach) can change it.` });
  }
  return out;
}
/** The client tapped the suggestion: the habit's target changes, marked as their choice so the coach sees it. */
export function acceptStep(store, offer, now = Date.now(), { holds = {} } = {}) {
  if (offer.dir === 'up' && holds[offer.kind]) return store; // a hold that started after the offer was drawn
  const list = (store?.list || []).map(h => (h.id === offer.id ? { ...h, was: withWas(h.target == null ? { ...h, target: offer.from ?? null } : h, now), target: offer.to, changed: { at: dayKey(now), from: offer.from ?? null, to: offer.to, dir: offer.dir, by: 'client' } } : h));
  return { ...store, list };
}
/** "Not now": no suggestion for this habit for 2 weeks. */
export function declineStep(store, id, now = Date.now()) { return { ...store, stepOff: { ...(store?.stepOff || {}), [id]: dayKey(now) } }; }
