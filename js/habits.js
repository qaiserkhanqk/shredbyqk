// Habits QK assigns from the coach dashboard (daily steps, bed by a time, water, protein, a custom yes/no).
// Pure functions, unit tested (tests/habits.test.mjs). The client ticks them on Home (js/habits-ui.js); the
// coach sees the last 7 days on the dashboard (js/coach-habits.js) and in the weekly summary (js/weekly-summary.js).
//
// Shapes
//   assignment (coach → client): { habits: [{ id, kind, target, label }], note, at: ISO }
//   client store (S.habits):      { list: [...habits with since], at, note, log: { 'YYYY-MM-DD': { [id]: true | 'steps' | 'food' } }, remind: { on, time } }
//     true = the client tapped it; 'steps' / 'food' = ticked by the app (Apple Health steps, food-log protein)
//   synced to the coach:          { list, log (last 14 days) }  (numbers and labels only)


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
  if (h.kind === 'water') target = Math.round(target * 10) / 10;
  if (h.kind === 'protein') target = h.target == null || h.target === '' ? null : Math.round(clampN(h.target, k));
  if (h.kind === 'bed') target = cleanTime(h.target) || k.def;
  const label = cleanText(h.label);
  if (h.kind === 'custom' && !label) return null;
  return { id, kind: h.kind, target, label: label || null, ...(h.since ? { since: String(h.since).slice(0, 10) } : {}) };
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
  const list = a.habits.map(h => ({ ...h, since: old[h.id]?.since || dayKey(now) }));
  return { ...cur, list, at: a.at, note: a.note, log: cur.log || {}, remind: cur.remind || { on: false, time: '20:00' } };
}

/** Protein grams logged per day from the food log (S.food.log): { 'YYYY-MM-DD': grams }. */
export function proteinByDay(log) {
  const out = {};
  for (const e of Array.isArray(log) ? log : []) { const g = +e?.protein; if (e?.at && g > 0) { const k = dayKey(e.at); out[k] = (out[k] || 0) + g; } }
  return out;
}

/** The protein goal for a habit: the number QK set, else the client's own protein target from the app. */
export const proteinGoal = (h, proteinTarget) => Number(h.target) || Number(proteinTarget) || null;

/** Reached without a tap: steps from Apple Health at the target, or protein from the food log at the target.
 *  opts = { steps: { day: count }, protein: { day: grams }, proteinTarget: grams | null } (any part may be missing). */
export function autoHit(h, day, { steps = {}, protein = {}, proteinTarget = null } = {}) {
  if (h.kind === 'steps') return Number(steps?.[day]) >= Number(h.target);
  if (h.kind === 'protein') { const g = proteinGoal(h, proteinTarget); return !!g && Number(protein?.[day]) >= g; }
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
 */
export function autoTick(store, opts = {}, now = Date.now()) {
  if (!store?.list?.length) return { store, ticked: [], unticked: [] };
  const o = opts && (opts.steps || opts.protein || opts.proteinTarget != null) ? opts : { steps: opts || {} };
  const day = dayKey(now), ticked = [], unticked = [];
  let log = store.log || {};
  const set = (id, v) => { const d = { ...(log[day] || {}) }; if (v) d[id] = v; else delete d[id]; log = { ...log, [day]: d }; if (!Object.keys(d).length) { log = { ...log }; delete log[day]; } };
  for (const h of store.list) {
    const cur = log[day]?.[h.id], hit = autoHit(h, day, o);
    if (!cur && hit) { set(h.id, h.kind === 'protein' ? 'food' : 'steps'); ticked.push(h.id); }
    else if (cur === 'food' && !hit) { set(h.id, null); unticked.push(h.id); }
    // A same-day correction to the step count (a duplicate import removed, a watch re-sync) takes the app's tick back
    // too, like a deleted meal does for protein (13 Dec 2026 review, mind.md M06). Only on a real lower reading: a
    // missing feed is unknown and leaves the tick alone. A tap (true) is never touched.
    else if (cur === 'steps' && !hit && reading(o.steps, day) != null) { set(h.id, null); unticked.push(h.id); }
  }
  return { store: ticked.length || unticked.length ? { ...store, log } : store, ticked, unticked };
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
export function dayState(h, day, log = {}, { steps = {}, protein = {}, proteinTarget = null, pauses = [], now = Date.now(), lastImport = {} } = {}) {
  if (h.since && day < h.since) return null;
  if (paused(pauses, day)) return 'paused';
  const o = { steps, protein, proteinTarget };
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
export function habitStats(list = [], log = {}, { now = Date.now(), days = 7, steps = {}, protein = {}, proteinTarget = null, pauses = [], lastImport = {} } = {}) {
  const o = { steps, protein, proteinTarget };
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
