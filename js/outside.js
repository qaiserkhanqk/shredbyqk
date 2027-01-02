// Outside workouts from Apple Health (QK, 2026-12-05): cricket, football, runs, walks, rides and other training that
// another app or a watch saved to Apple Health. Pure; tested by tests/outside.test.mjs.
//
// What they change:
//  • the recovery dots and the "most rested session" pick (js/history.js recovery, as extra load per muscle)
//  • the day's calories, next to the session's own number
//  • the training calendar's day view, which lists them
// Workouts this app saved itself are left out (Apple Health marks their source with this app's bundle id), so a
// session is never counted twice.
//
// Muscle load is a simple time rule, not a measurement: minutes × how hard the sport usually is × how much it uses
// each muscle, turned into "about this many hard sets". Light activity (an easy walk) comes out under one set and
// changes nothing.
import { maxHr } from './running.js';
import { hrZones } from './runtrack.js';
const DAY = 864e5;
const M = (o) => Object.freeze(o);
/** Each kind: label, intensity (0–1, how hard it usually is), muscles it loads (0–1), MET for a calorie estimate. */
export const ACTIVITIES = Object.freeze({
  cricket: { label: 'Cricket', intensity: 0.45, met: 4.8, muscles: M({ Quads: 0.7, Glutes: 0.6, Hamstrings: 0.5, Calves: 0.6, Shoulders: 0.5, Core: 0.5, Forearms: 0.3 }) },
  football: { label: 'Football', intensity: 1, met: 7, muscles: M({ Quads: 1, Hamstrings: 1, Glutes: 0.8, Calves: 1, Core: 0.4 }) },
  rugby: { label: 'Rugby', intensity: 1, met: 8.3, muscles: M({ Quads: 1, Hamstrings: 0.9, Glutes: 0.9, Calves: 0.8, Shoulders: 0.6, Back: 0.5, Chest: 0.4, Core: 0.6 }) },
  basketball: { label: 'Basketball', intensity: 0.9, met: 6.5, muscles: M({ Quads: 0.9, Calves: 1, Glutes: 0.7, Hamstrings: 0.6, Shoulders: 0.4, Core: 0.4 }) },
  racket: { label: 'Racket sport', intensity: 0.8, met: 6.5, muscles: M({ Quads: 0.7, Calves: 0.9, Glutes: 0.5, Shoulders: 0.7, Forearms: 0.7, Core: 0.5 }) },
  hockey: { label: 'Hockey', intensity: 0.9, met: 7.8, muscles: M({ Quads: 0.9, Hamstrings: 0.7, Glutes: 0.8, Calves: 0.6, Core: 0.6, Forearms: 0.5, Back: 0.4 }) },
  walking: { label: 'Walk', intensity: 0.25, met: 3.5, muscles: M({ Calves: 0.6, Quads: 0.4, Glutes: 0.4, Hamstrings: 0.3 }) },
  hiking: { label: 'Hike', intensity: 0.55, met: 6, muscles: M({ Quads: 0.9, Glutes: 0.9, Calves: 0.8, Hamstrings: 0.6 }) },
  running: { label: 'Run', intensity: 1, met: 9, muscles: M({ Quads: 0.8, Calves: 1, Hamstrings: 0.6, Glutes: 0.6 }) },
  cycling: { label: 'Ride', intensity: 0.7, met: 7, muscles: M({ Quads: 1, Glutes: 0.6, Calves: 0.4, Hamstrings: 0.3 }) },
  swimming: { label: 'Swim', intensity: 0.8, met: 7, muscles: M({ Back: 0.9, Shoulders: 0.9, Chest: 0.5, Triceps: 0.5, Core: 0.4 }) },
  rowing: { label: 'Rowing', intensity: 0.8, met: 7, muscles: M({ Back: 1, Quads: 0.6, Biceps: 0.5, Glutes: 0.5, Hamstrings: 0.4, Forearms: 0.4 }) },
  elliptical: { label: 'Elliptical', intensity: 0.6, met: 5, muscles: M({ Quads: 0.6, Glutes: 0.5, Calves: 0.4 }) },
  stairs: { label: 'Stairs', intensity: 0.8, met: 8, muscles: M({ Quads: 0.9, Glutes: 0.9, Calves: 0.8 }) },
  strength: { label: 'Strength training (another app)', intensity: 1, met: 5, muscles: M({ Chest: 0.5, Back: 0.5, Shoulders: 0.5, Quads: 0.5, Hamstrings: 0.4, Glutes: 0.5, Core: 0.3 }) },
  hiit: { label: 'HIIT / circuit', intensity: 0.9, met: 8, muscles: M({ Quads: 0.7, Glutes: 0.6, Calves: 0.6, Shoulders: 0.4, Chest: 0.3, Core: 0.6 }) },
  yoga: { label: 'Yoga / Pilates', intensity: 0.3, met: 3, muscles: M({ Core: 0.6, Shoulders: 0.3, Hamstrings: 0.3 }) },
  dance: { label: 'Dance', intensity: 0.6, met: 5.5, muscles: M({ Calves: 0.7, Quads: 0.6, Glutes: 0.5, Core: 0.4 }) },
  combat: { label: 'Boxing / martial arts', intensity: 1, met: 8, muscles: M({ Shoulders: 0.8, Core: 0.7, Quads: 0.5, Calves: 0.6, Back: 0.4, Triceps: 0.4 }) },
  climbing: { label: 'Climbing', intensity: 0.9, met: 7.5, muscles: M({ Back: 1, Biceps: 0.9, Forearms: 1, Shoulders: 0.6, Core: 0.5 }) },
  golf: { label: 'Golf', intensity: 0.3, met: 4.3, muscles: M({ Core: 0.5, Shoulders: 0.3, Forearms: 0.3, Calves: 0.3 }) },
  // 1 Jan 2027: more kinds. MET: 2011 Compendium of Physical Activities (Ainsworth, doi 10.1249/MSS.0b013e31821ece12), code in brackets;
  // intensity and muscle shares are judgement [J], as above. rest: a recovery kind: no muscle load and no calorie number.
  volleyball: { label: 'Volleyball', intensity: 0.6, met: 4, muscles: M({ Calves: 0.8, Quads: 0.7, Shoulders: 0.6, Glutes: 0.5 }) }, // 15710
  padel: { label: 'Padel', intensity: 0.8, met: 6.5, muscles: M({ Quads: 0.7, Calves: 0.9, Glutes: 0.5, Shoulders: 0.7, Forearms: 0.7, Core: 0.5 }) }, // not in the Compendium: as racket sport [J]
  baseball: { label: 'Baseball / softball', intensity: 0.5, met: 5, muscles: M({ Quads: 0.5, Calves: 0.5, Shoulders: 0.6, Core: 0.4 }) }, // 15620
  gymnastics: { label: 'Gymnastics', intensity: 0.7, met: 3.8, muscles: M({ Shoulders: 0.8, Core: 0.9, Back: 0.5, Triceps: 0.5, Quads: 0.4 }) }, // 15300
  skipping: { label: 'Skipping', intensity: 0.9, met: 8.8, muscles: M({ Calves: 1, Quads: 0.5, Shoulders: 0.3, Forearms: 0.3 }) }, // 15552, slow pace
  skating: { label: 'Skating', intensity: 0.7, met: 7, muscles: M({ Quads: 0.9, Glutes: 0.9, Calves: 0.5, Core: 0.4 }) }, // 15590, 19030
  skiing: { label: 'Skiing', intensity: 0.8, met: 7, muscles: M({ Quads: 1, Glutes: 0.8, Hamstrings: 0.5, Calves: 0.5, Core: 0.5 }) }, // 19075
  riding: { label: 'Horse riding', intensity: 0.4, met: 5.5, muscles: M({ Core: 0.6, Glutes: 0.4, Quads: 0.5 }) }, // 15370
  watersport: { label: 'Water sport', intensity: 0.5, met: 3, muscles: M({ Shoulders: 0.7, Back: 0.7, Core: 0.6 }) }, // 18120, 18220
  waterfit: { label: 'Water aerobics', intensity: 0.5, met: 5.3, muscles: M({ Quads: 0.5, Shoulders: 0.4, Glutes: 0.4, Core: 0.4 }) }, // 02120
  bowling: { label: 'Bowling', intensity: 0.2, met: 3, muscles: M({ Forearms: 0.4, Shoulders: 0.3 }) }, // 15090
  taichi: { label: 'Tai chi', intensity: 0.2, met: 3, muscles: M({ Core: 0.3, Quads: 0.4 }) }, // 15670
  stretching: { label: 'Stretching', intensity: 0, met: 2.3, muscles: M({}) }, // 02101
  physio: { label: 'Physical therapy', rest: true, intensity: 0, met: null, muscles: M({}) },
  recovery: { label: 'Recovery session', rest: true, intensity: 0, met: null, muscles: M({}) },
  massage: { label: 'Massage', rest: true, intensity: 0, met: null, muscles: M({}) },
  breathing: { label: 'Breathing', rest: true, intensity: 0, met: null, muscles: M({}) },
  other: { label: 'Workout', intensity: 0.5, met: 5, muscles: M({}) },
});
/** Apple's own activity numbers (HealthKit, HKWorkout.h) for kinds the phone code hands over under a broader name. */
const RAW = M({ 5: 'baseball', 7: 'bowling', 17: 'riding', 22: 'gymnastics', 33: 'recovery', 38: 'watersport', 39: 'skating', 40: 'skiing', 42: 'baseball', 45: 'watersport',
  51: 'volleyball', 53: 'waterfit', 54: 'watersport', 55: 'watersport', 60: 'skiing', 61: 'skiing', 62: 'stretching', 64: 'skipping', 67: 'skiing', 72: 'taichi', 80: 'stretching' });
export const label = a => (ACTIVITIES[a] || ACTIVITIES.other).label;
const dayKey = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

/**
 * Check raw plugin rows: keep other apps' workouts from the last `days` days with sane times. Rows the app saved
 * itself (mine, or the same bundle id, or ending within 2 minutes of a workout the app saved) are dropped.
 * Returns [{ id, activity, label, start, end, mins, kcal, source }], newest first.
 */
export function normalise(raw, { now = Date.now(), days = 14, ownBundle = null, saved = [] } = {}) {
  const out = [], seen = new Set();
  for (const w of raw || []) {
    if (!w || w.mine || (ownBundle && w.bundleId === ownBundle)) continue;
    const start = +w.start, end = +w.end;
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start || end > now + 5 * 60e3 || now - end > days * DAY) continue;
    const mins = Math.round(Number.isFinite(+w.mins) && +w.mins > 0 ? +w.mins : (end - start) / 60e3);
    if (mins < 5 || mins > 12 * 60) continue;
    if ((saved || []).some(t => Math.abs(t - end) < 2 * 60e3)) continue;
    const activity = RAW[w.activityRaw] || (ACTIVITIES[w.activity] ? w.activity : 'other');
    const id = `${activity}|${start}|${end}`; if (seen.has(id)) continue; seen.add(id);
    const kcal = Number.isFinite(+w.kcal) && +w.kcal > 0 && +w.kcal < 5000 ? Math.round(+w.kcal) : null;
    out.push({ id, activity, label: label(activity), start, end, mins, kcal, source: w.sourceName || null });
  }
  return out.sort((a, b) => b.start - a.start);
}

/** About how many hard sets each muscle got: { Quads: 4, Calves: 4, ... }. Under 1 set is left out. */
export function muscleLoad(w) {
  const A = ACTIVITIES[w?.activity] || ACTIVITIES.other, units = Math.min(8, (A.intensity * (w?.mins || 0)) / 15), out = {};
  for (const [m, k] of Object.entries(A.muscles)) { const v = Math.round(units * k * 10) / 10; if (v >= 1) out[m] = v; }
  return out;
}
/** Load items for history.recovery: [{ at, per }]. */
export const recoveryLoad = list => (list || []).map(w => ({ at: w.end, per: muscleLoad(w) })).filter(x => Object.keys(x.per).length);

/** Calories for one workout: what the watch or app saved, else an estimate from MET × weight × hours. */
export function burnOf(w, kg) {
  if (w?.kcal) return { kcal: w.kcal, how: 'watch' };
  const A = ACTIVITIES[w?.activity] || ACTIVITIES.other;
  return kg > 0 && w?.mins && A.met ? { kcal: Math.round(A.met * kg * w.mins / 60), how: 'estimate' } : null;
}
/** Outside workouts on one day (yyyy-mm-dd), oldest first. */
export const onDay = (list, key) => (list || []).filter(w => dayKey(w.start) === key).sort((a, b) => a.start - b.start);
/** The day's outside calories: { kcal, n, estimate } or null when nothing that day has a number. */
export function dayBurn(list, key, kg) {
  let kcal = 0, n = 0, estimate = false;
  for (const w of onDay(list, key)) { const b = burnOf(w, kg); if (!b) continue; kcal += b.kcal; n++; if (b.how === 'estimate') estimate = true; }
  return n ? { kcal, n, estimate } : null;
}
/** One line for a day view: "Football · 60 min · about 520 kcal · from Apple Watch". */
export function line(w, kg) {
  const b = burnOf(w, kg);
  return [w.label, `${w.mins} min`, b ? `about ${b.kcal} kcal${b.how === 'estimate' ? ' (estimate)' : ''}` : '', w.source ? `from ${w.source}` : ''].filter(Boolean).join(' · ');
}

/* ---------- One activity: its steps and heart rate (1 Jan 2027) ---------- */
/** Steps inside one activity, from Health step samples. Phone and watch count the same steps, so the fuller source wins, never the sum. Null when none. */
export function stepsIn(samples, w) {
  const by = new Map();
  for (const s of samples || []) {
    const len = s.end - s.start, a = Math.max(s.start, w.start), b = Math.min(s.end, w.end); if (!(s.value > 0) || b < a || (len > 0 && b === a)) continue;
    const src = s.source?.bundleId || s.source?.name || s.source?.model || ''; by.set(src, (by.get(src) || 0) + s.value * (len > 0 ? (b - a) / len : 1));
  }
  const n = Math.round(Math.max(0, ...by.values())); return n > 0 ? n : null;
}
const HR_MIN = 10, HOLD_MIN = 5; // the same 10 readings js/burn.js needs; a reading stands for at most 5 minutes, so a gap is never filled in [J]
/** { avg, max, zones: [minutes in zones 1 to 5] | null } for one activity, or null with too few readings. No zones without an age, or with a medicine that slows the heart. */
export function heartIn(samples, w, { age = null, hrMeds = false } = {}) {
  const r = (samples || []).filter(s => s.type === 'heart_rate' && s.start >= w.start && s.start <= w.end && s.value >= 40 && s.value <= 220).sort((a, b) => a.start - b.start);
  if (r.length < HR_MIN) return null;
  const top = maxHr(+age), z = !hrMeds && top ? hrZones(top) : null, mins = z && z.map(() => 0);
  if (z) r.forEach((s, i) => { const m = Math.min(HOLD_MIN, ((r[i + 1]?.start ?? w.end) - s.start) / 60e3), j = s.value >= z[4].hi ? 4 : z.findIndex(x => s.value >= x.lo && s.value < x.hi); if (j >= 0) mins[j] += m; });
  return { avg: Math.round(r.reduce((a, s) => a + s.value, 0) / r.length), max: Math.round(Math.max(...r.map(s => s.value))), zones: mins && mins.map(Math.round) };
}
