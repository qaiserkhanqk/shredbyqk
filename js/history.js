// Workout history, weekly sets per muscle and muscle recovery (QK, 2026-12-04: "like Hevy, Fitbod and Everfit").
// Pure; tested by tests/history.test.mjs.
//
// Sets per muscle: each working set counts 1 for the exercise's first (main) muscle and 0.5 for the others, the usual
// way of counting "fractional" sets. Warm-up sets (type 'W') and demo sets don't count. The weekly range shown,
// about 10–20 hard sets per muscle, is the range most hypertrophy research works in (e.g. Schoenfeld et al. 2017,
// J Sports Sci 35:1073–1082, more weekly sets → more growth, up to roughly 20).
// Recovery: a muscle trained hard needs roughly 48–72 hours before it is trained hard again; more sets that day,
// longer. This is a simple time rule for picking the most rested session, not a measurement.
const DAY = 864e5;
export const MUSCLES = Object.freeze(['Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps', 'Forearms', 'Core', 'Quads', 'Hamstrings', 'Glutes', 'Calves']);
export const RANGE = Object.freeze({ lo: 10, hi: 20 });
export const dayKey = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const counts = s => s && !s.demo && s.type !== 'W' && (s.reps || s.kg || s.mins);
/** Monday 00:00 of the week t falls in. */
export const weekStart = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.getTime(); };

/** Sets per muscle from `from` to `to`: { Chest: 12, Back: 9.5, ... } (only muscles in MUSCLES). */
export function muscleSets(sessions, lib, { from, to = Infinity } = {}) {
  const out = Object.fromEntries(MUSCLES.map(m => [m, 0]));
  for (const s of sessions || []) {
    if (!counts(s) || s.at < from || s.at >= to || s.mins) continue;
    const ms = (lib[s.ex]?.muscles || []).filter(m => MUSCLES.includes(m));
    ms.forEach((m, i) => { out[m] += i === 0 ? 1 : 0.5; });
  }
  return out;
}
/** This week's sets per muscle, with where each stands against 10–20. */
export function weekMuscles(sessions, lib, now = Date.now()) {
  const sets = muscleSets(sessions, lib, { from: weekStart(now), to: now + 1 });
  return MUSCLES.map(m => ({ muscle: m, sets: sets[m], status: sets[m] >= RANGE.hi ? 'high' : sets[m] >= RANGE.lo ? 'in' : sets[m] > 0 ? 'low' : 'none' }));
}

/** How recovered each muscle is, 0–1: hours since it was last trained hard over the hours it needs (48–72). */
export function recovery(sessions, lib, now = Date.now()) {
  const out = Object.fromEntries(MUSCLES.map(m => [m, 1]));
  const byDay = new Map();
  for (const s of sessions || []) {
    if (!counts(s) || s.mins || s.at > now || now - s.at > 4 * DAY) continue;
    const k = dayKey(s.at); if (!byDay.has(k)) byDay.set(k, []); byDay.get(k).push(s);
  }
  for (const sets of byDay.values()) {
    const per = muscleSets(sets, lib, { from: 0 }), last = Math.max(...sets.map(s => s.at));
    for (const m of MUSCLES) {
      if (!per[m]) continue;
      const need = Math.min(72, 48 + per[m] * 2), got = (now - last) / 3600e3;
      out[m] = Math.min(out[m], Math.max(0, Math.min(1, got / need)));
    }
  }
  return out;
}
/** The programme session whose muscles are most recovered right now (index), or -1 if they are all fresh. */
export function freshest(plan, rec, lib, { skip = [] } = {}) {
  let best = -1, bestScore = -1, allFresh = true;
  (plan || []).forEach((day, i) => {
    if (skip.includes(i)) return;
    const ms = [...new Set(day.items.flatMap(it => (lib[it[0]]?.muscles || []).slice(0, 1)).filter(m => MUSCLES.includes(m)))];
    if (!ms.length) return;
    const score = ms.reduce((a, m) => a + rec[m], 0) / ms.length;
    if (score < 0.999) allFresh = false;
    if (score > bestScore) { bestScore = score; best = i; }
  });
  return allFresh ? -1 : best;
}

/** One month for the calendar: [{ key, day, trained }] with nulls before the 1st (weeks start Monday). */
export function monthGrid(year, month, sessions) {
  const trained = new Set((sessions || []).filter(counts).map(s => dayKey(s.at)));
  const first = new Date(year, month, 1), pad = (first.getDay() + 6) % 7, n = new Date(year, month + 1, 0).getDate();
  return [...Array(pad).fill(null), ...Array.from({ length: n }, (_, i) => { const key = dayKey(new Date(year, month, i + 1).getTime()); return { key, day: i + 1, trained: trained.has(key) }; })];
}
/** What was done on one day: [{ ex, name, sets: [{ kg, reps, type, mins, machine }] }] in the order trained. */
export function dayDetail(sessions, key, lib) {
  const sets = (sessions || []).filter(s => !s.demo && dayKey(s.at) === key).sort((a, b) => a.at - b.at), order = [];
  const by = new Map();
  for (const s of sets) { if (!by.has(s.ex)) { by.set(s.ex, []); order.push(s.ex); } by.get(s.ex).push(s); }
  return order.map(ex => ({ ex, name: lib[ex]?.name || ex, sets: by.get(ex) }));
}
