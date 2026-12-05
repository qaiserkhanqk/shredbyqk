// Habits QK assigns from the coach dashboard (daily steps, bed by a time, water, protein, a custom yes/no).
// Pure functions, unit tested (tests/habits.test.mjs). The client ticks them on Home (js/habits-ui.js); the
// coach sees the last 7 days on the dashboard (js/coach-habits.js) and in the weekly summary (js/weekly-summary.js).
//
// Shapes
//   assignment (coach → client): { habits: [{ id, kind, target, label }], note, at: ISO }
//   client store (S.habits):      { list: [...habits with since], at, note, log: { 'YYYY-MM-DD': { [id]: true | 'steps' } }, remind: { on, time } }
//   synced to the coach:          { list, log (last 14 days) }  (numbers and labels only)

const D = 864e5;
export const MAX_HABITS = 8;
export const dayKey = t => { const x = new Date(t); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };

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

/** Is this habit done on this day? A tick in the log, or (steps) the day's step count reaching the target. */
export function isDone(h, day, log = {}, { steps = {} } = {}) {
  if (log[day]?.[h.id]) return true;
  return h.kind === 'steps' && Number(steps[day]) >= Number(h.target);
}

/** Tick or untick a habit for a day (returns a new log). Steps that reached the target can't be unticked. */
export function toggle(log = {}, day, id) {
  const d = { ...(log[day] || {}) };
  if (d[id]) delete d[id]; else d[id] = true;
  const out = { ...log, [day]: d }; if (!Object.keys(d).length) delete out[day];
  return out;
}

/** Steps habits that reached their target today get written into the log, so the coach sees the tick. */
export function autoTick(store, steps = {}, now = Date.now()) {
  if (!store?.list?.length) return { store, ticked: [] };
  const day = dayKey(now), ticked = [];
  let log = store.log || {};
  for (const h of store.list) if (h.kind === 'steps' && !log[day]?.[h.id] && Number(steps[day]) >= Number(h.target)) { log = { ...log, [day]: { ...(log[day] || {}), [h.id]: 'steps' } }; ticked.push(h.id); }
  return { store: ticked.length ? { ...store, log } : store, ticked };
}

/**
 * The last `days` days (today included): for each habit, done / possible days (only days since it was assigned),
 * the overall rate, and the streak of days with every habit done (today counts once done; an unfinished today
 * doesn't break the streak).
 */
export function habitStats(list = [], log = {}, { now = Date.now(), days = 7, steps = {} } = {}) {
  const keys = Array.from({ length: days }, (_, i) => dayKey(now - (days - 1 - i) * D));
  const per = list.map(h => {
    const ks = keys.filter(k => !h.since || k >= h.since);
    const doneDays = ks.filter(k => isDone(h, k, log, { steps }));
    return { id: h.id, kind: h.kind, label: habitLabel(h), done: doneDays.length, possible: ks.length, doneDays, missedDays: ks.filter(k => !doneDays.includes(k)) };
  });
  const done = per.reduce((a, x) => a + x.done, 0), possible = per.reduce((a, x) => a + x.possible, 0);
  const byDay = keys.map(k => { const hs = list.filter(h => !h.since || k >= h.since); return { day: k, of: hs.length, done: hs.filter(h => isDone(h, k, log, { steps })).length }; });
  let streak = 0;
  for (let i = byDay.length - 1; i >= 0; i--) {
    const d = byDay[i]; if (!d.of) break;
    if (d.done === d.of) streak++;
    else if (i === byDay.length - 1) continue; // today isn't over yet
    else break;
  }
  return { per, done, possible, rate: possible ? Math.round(done / possible * 100) : null, streak, byDay };
}

/** Today's list for Home: each habit with done / auto. */
export function today(store, { now = Date.now(), steps = {} } = {}) {
  const day = dayKey(now);
  return (store?.list || []).map(h => ({ ...h, text: habitLabel(h), done: isDone(h, day, store.log, { steps }), auto: h.kind === 'steps' && Number(steps[day]) >= Number(h.target), stepsToday: h.kind === 'steps' ? Number(steps[day]) || 0 : null }));
}

/** What goes to the coach: the habits and the last 14 days of ticks (labels and yes/no only). */
export function forSync(store, now = Date.now()) {
  if (!store?.list?.length) return null;
  const from = dayKey(now - 13 * D), log = {};
  for (const [k, v] of Object.entries(store.log || {})) if (k >= from) log[k] = v;
  return { list: store.list, log, at: store.at || null };
}

/** Reminder time 'HH:MM' → { hour, minute } (null when invalid). */
export function reminderAt(time) { const t = cleanTime(time); if (!t) return null; const [hour, minute] = t.split(':').map(Number); return { hour, minute }; }

/** In-app reminder (web, or app open): after the chosen time, habits left today, not yet reminded today. */
export function reminderDue(store, { now = Date.now(), steps = {} } = {}) {
  if (!store?.remind?.on || !store.list?.length) return false;
  const at = reminderAt(store.remind.time); if (!at) return false;
  const d = new Date(now); if (d.getHours() * 60 + d.getMinutes() < at.hour * 60 + at.minute) return false;
  if (store.remind.shown === dayKey(now)) return false;
  return today(store, { now, steps }).some(h => !h.done);
}
