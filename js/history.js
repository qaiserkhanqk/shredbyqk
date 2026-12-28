// Workout history, weekly sets per muscle and muscle recovery (QK, 2026-12-04: "like Hevy, Fitbod and Everfit").
// Pure; tested by tests/history.test.mjs.
//
// Sets per muscle: each working set counts 1 for the exercise's first (main) muscle and 0.5 for the others, the usual
// way of counting "fractional" sets. Warm-up sets (type 'W') and demo sets don't count. The weekly range shown,
// about 10–20 hard sets per muscle: 10 or more a week per muscle group is the line for size in the 2026 ACSM position
// stand (PMID 41843416, checked 23 Dec 2026); the upper mark of 20 is from Schoenfeld et al. 2017 (J Sports Sci
// 35:1073–1082: more weekly sets, more growth, up to roughly 20) and is [J] as a ceiling.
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
// `extra` (2026-12-05): outside workouts from Apple Health as [{ at, per: { Quads: 4, ... } }] (js/outside.js). They
// are not trained to failure, so they need less time: 24 hours plus 6 per set-equivalent, up to 72.
export function recovery(sessions, lib, now = Date.now(), extra = []) {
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
  for (const x of extra || []) {
    if (!x || x.at > now || now - x.at > 4 * DAY) continue;
    for (const [m, n] of Object.entries(x.per || {})) {
      if (!MUSCLES.includes(m) || !(n >= 1)) continue;
      const need = Math.min(72, 24 + n * 6), got = (now - x.at) / 3600e3;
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

/* ---------- Training day strip (QK, 2026-12-05: "like the nutrition calendar, do that for workout as well. On training
   days the split shows… the dates should be visible"). Two weeks back, one week ahead, on top of Training. ---------- */
const SPLIT_WORDS = ['Full body', 'Push', 'Pull', 'Legs', 'Upper', 'Lower', 'Chest', 'Back', 'Shoulders', 'Arms', 'Glutes', 'Squat', 'Bench', 'Deadlift', 'Press', 'Core', 'Power', 'Conditioning', 'Run', 'Mobility'];
/** A short split label for a narrow cell: "Heavy squat" → "Squat", "Upper mass" → "Upper", "Lower B" → "Lower B". */
export function splitShort(name) {
  const s = String(name || '').trim(); if (!s) return '';
  const letter = (s.match(/\s([A-D])$/) || [])[1], low = s.toLowerCase();
  const w = SPLIT_WORDS.find(x => new RegExp(`\\b${x.toLowerCase()}`).test(low));
  const base = w ? (w === 'Full body' ? 'Full' : w === 'Conditioning' ? 'Cond.' : w === 'Shoulders' ? 'Delts' : w) : s.split(/\s+/)[0];
  return letter && base !== s ? `${base} ${letter}` : base;
}
/**
 * One cell per day from `back` days ago (13) to `ahead` days on (7), like the Food calendar: [{ key, at, n, date, weekday, state, split, index }].
 * n: days from today (0 today, negative past, positive coming). state:
 *   'done'   trained that day (sets logged or a programme session logged); split = the session done, if known
 *   'missed' a planned training weekday on or after the programme start with nothing logged; split = the session that was due
 *   'rest'   not a training day
 *   'plan'   today or a coming training day; split = the session planned, continuing the rotation
 * The programme runs in order (js/programs.js currentDay): the session due on any day is the one after the last one
 * logged before it, so a missed day moves nothing on. Coming days take the next sessions in turn on the client's
 * training weekdays (0 = Sunday, as Date#getDay).
 */
// `after`: the session that follows today's when it isn't simply the next one (a rescued or dropped session).
export function dayStrip({ plan = [], log = [], sessions = [], weekdays = [], start = 0, nextIndex = 0, doneToday = false, after = null, now = Date.now(), back = 13, ahead = 7 } = {}) {
  const len = plan.length, name = i => (len ? plan[((i % len) + len) % len]?.name || '' : '');
  const trainedDays = new Set((sessions || []).filter(counts).map(s => dayKey(s.at)));
  const logs = [...(log || [])].sort((a, b) => a.at - b.at), today0 = new Date(now); today0.setHours(0, 0, 0, 0);
  const startDay = start ? new Date(start).setHours(0, 0, 0, 0) : Infinity, wd = new Set(weekdays || []);
  const dueOn = dayStartT => { let last = null; for (const l of logs) { if (l.at < dayStartT) last = l; else break; } return last ? (last.dropped ?? last.merged ?? last.day) + 1 : 0; };
  const out = [];
  let next = doneToday ? after ?? nextIndex + 1 : nextIndex, first = !doneToday;
  for (let n = -back; n <= ahead; n++) {
    const d = new Date(today0); d.setDate(d.getDate() + n); const t = d.getTime(), key = dayKey(t), end = new Date(d).setDate(d.getDate() + 1);
    const dayLogs = logs.filter(l => l.at >= t && l.at < end), isTrain = wd.has(d.getDay());
    const cell = { key, at: t, n, date: d.getDate(), weekday: d.getDay(), state: 'rest', split: '', index: -1 };
    if (n < 0 || (n === 0 && (doneToday || trainedDays.has(key)))) {
      if (dayLogs.length || trainedDays.has(key)) {
        cell.state = 'done';
        if (dayLogs.length) { cell.index = dayLogs[dayLogs.length - 1].day % (len || 1); cell.split = name(cell.index); }
      } else if (isTrain && len && t >= startDay) { cell.state = 'missed'; cell.index = dueOn(t) % len; cell.split = name(cell.index); }
    } else if (len && (isTrain || (n === 0 && !wd.size))) {
      cell.state = 'plan'; cell.index = ((next % len) + len) % len; cell.split = name(cell.index); next = first && after != null ? after : next + 1; first = false;
    }
    out.push(cell);
  }
  return out;
}
