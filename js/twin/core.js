// "Review my body" (QK My Body kit, js/twin/core.mjs, 18 Dec 2026), ported into Shred. Pure: no DOM, storage or clock.
// Calendar days come from the person's own local calendar (the caller passes them). No cross-account aggregation.
//
// Shred changes to the supplied file (each one is listed in docs/twin/INTEGRATION.md):
//  1. .mjs → .js (the iOS wrapper may not serve .mjs as JavaScript; the wording checks read js/**/*.js).
//  2. 'skin' (surface photo quality) removed: a photo-quality number must never read as skin health, and Shred has no
//     reviewed skin measure to put there. 'energy' kept for the kit's tests but never filled by Shred; 'mood' (the
//     existing 1–5 self-rating, js/daily-inputs.js moodByDay) added in its place.
//  3. VO₂ max split in two: 'vo2est' (estimates only, e.g. js/fitnessage.js) and 'vo2lab' (a lab test only). The two are
//     never compared or merged.
//  4. Sessions: the base workout no longer depends on optional context. A completed workout with unknown effort,
//     minutes, surface or shoes still counts; unknown context never implies a change (environment) or a dose (muscle).
//  5. trend() and muscle() no longer throw when nothing is logged (the kit crashed on last.source / latest.day).
//  6. History kept for 730 days [J], so a 365-day comparison has an earlier year to compare with.
//  7. New: compare() (7/28/90/365-day windows with coverage and a plain reason when withheld), baseline() (earliest
//     comparable dated result and the latest one) and results() (lab result to result, no trend line).
export const fields = Object.freeze({
  steps: ['Steps', 'steps', 0, 250000, 5], sleep: ['Sleep', 'min', 0, 1440, 5],
  energy: ['Energy', '/ 5', 1, 5, 5], mood: ['Mood (your rating)', '/ 5', 1, 5, 5], choiceAccuracy: ['Choice accuracy', '%', 0, 100, 3], // named apart from the 0–10 focus a person rates (S.brainCheck.focus); never converted (26 Dec 2026)
 
  knee: ['Knee bend', '°', 0, 180, 1], waist: ['Waist', 'cm', 20, 300, 1], protein: ['Protein', 'g', 0, 1000, 5],
  pulse: ['Resting pulse', 'bpm', 1, 300, 5], a1c: ['HbA1c', '%', 0.1, 30, 1],
  vo2est: ['VO₂ max (estimate)', 'mL/kg/min', 1, 120, 1], vo2lab: ['VO₂ max (lab test)', 'mL/kg/min', 1, 120, 1],
  load: ['Training time', 'min', 0, 1440, 3],
});
// Which source a field accepts. A lab number never arrives as an estimate and an estimate never as a lab result.
const ONLY = Object.freeze({ a1c: ['lab'], vo2lab: ['lab'], vo2est: ['estimate'] });
// Fields measured now and then (a tape, a lab, an estimate), not every day: one reading per window is enough.
export const SPARSE = Object.freeze(['knee', 'waist', 'a1c', 'vo2est', 'vo2lab']);
export const groups = Object.freeze(['Quads', 'Hamstrings', 'Calves', 'Glutes', 'Back', 'Chest', 'Shoulders', 'Arms', 'Core']);
export const HISTORY_DAYS = 730; // [J] two years, so the 365-day view has a year before it
export const WINDOWS = Object.freeze([7, 28, 90, 365]);
// Laboratory brief §8 (18 Dec 2026): the lab timeline also compares 30 and 180 days. 28 stays for the existing view.
export const LAB_WINDOWS = Object.freeze([7, 30, 90, 180, 365]);
const ALLOWED = new Set([...WINDOWS, ...LAB_WINDOWS]);
export const STALE_DAYS = 14; // [J] a daily reading older than this is shown as out of date, never as today's value
export const validDay = d => typeof d === 'string' && /^20\d\d-\d\d-\d\d$/.test(d) &&
  Number.isFinite(Date.parse(d)) && new Date(d).toISOString().slice(0, 10) === d;
export function shift(d, n) {
  if (!validDay(d) || !Number.isInteger(n)) throw Error('Invalid calendar offset');
  return new Date(Date.parse(d) + 86400000 * n).toISOString().slice(0, 10);
}
const daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
const token = x => typeof x === 'string' && /^[a-zA-Z0-9._-]{1,64}$/.test(x);
const range = (v, a, b) => Number.isFinite(v) && v >= a && v <= b;
const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
const round = x => Math.round(x * 10) / 10;
const origins = ['device', 'estimate', 'manual', 'lab', 'task'];
const known = v => v !== 'unknown';

export function snapshot({ subject, day, rows = [], sessions = [], consent = false }) {
  if (consent !== true || !token(subject) || !validDay(day) || !Array.isArray(rows) || !Array.isArray(sessions)) throw Error('Private review unavailable');
  const from = shift(day, 1 - HISTORY_DAYS);
  const allowed = x => x?.subject === subject && validDay(x.day) && x.day <= day && x.day >= from && x.ok === true;
  const daily = new Map(), logs = new Map();
  for (const x of rows) {
    if (!allowed(x) || typeof x.key !== 'string' || !Object.hasOwn(fields, x.key)) continue;
    const [, unit, min, max] = fields[x.key];
    if (x.unit !== unit || !range(x.value, min, max) || !token(x.protocol) || !origins.includes(x.source)) continue;
    if (ONLY[x.key] && !ONLY[x.key].includes(x.source)) continue;
    const id = x.day + '|' + x.key;
    const entry = { day: x.day, key: x.key, value: x.value, source: x.source, protocol: x.protocol };
    if (!daily.has(id)) daily.set(id, entry);
    else if (JSON.stringify(entry) !== JSON.stringify(daily.get(id))) daily.set(id, null); // conflicting day: withheld
  }
  for (const x of sessions) {
    if (!allowed(x) || !token(x.id)) continue;
    const g = Array.isArray(x.groups) ? [...new Set(x.groups.filter(v => groups.includes(v)))] : [];
    const log = {
      id: x.id, day: x.day, sport: token(x.sport) ? x.sport : 'unknown', surface: token(x.surface) ? x.surface : 'unknown', shoe: token(x.shoe) ? x.shoe : 'unknown',
      groups: g, minutes: range(x.minutes, 1, 1440) ? x.minutes : null, effort: range(x.effort, 1, 10) ? x.effort : null,
      feel: ['pain', 'sore', 'clear', 'unknown'].includes(x.feel) ? x.feel : 'unknown',
    };
    if (!logs.has(x.id)) logs.set(x.id, log);
    else if (JSON.stringify(log) !== JSON.stringify(logs.get(x.id))) logs.set(x.id, null);
  }
  const sorted = m => [...m.values()].filter(Boolean).sort((a, b) => a.day.localeCompare(b.day));
  return { day, rows: sorted(daily), sessions: sorted(logs), conflicts: [...daily.values(), ...logs.values()].filter(x => !x).length };
}

/** The rows of one field comparable with its latest reading (same source and method), up to `end`. */
function comparable(s, key, end = s.day) {
  const all = s.rows.filter(r => r.key === key && r.day <= end), last = all.at(-1) || null;
  return { last, values: last ? all.filter(r => r.source === last.source && r.protocol === last.protocol) : [], other: last ? all.length - all.filter(r => r.source === last.source && r.protocol === last.protocol).length : 0 };
}
export function trend(s, key, end = s.day) {
  if (!validDay(end) || end > s.day || !Object.hasOwn(fields, key)) throw Error('Invalid comparison');
  const [name, unit, , , min] = fields[key], { last, values } = comparable(s, key, end);
  const window = n => values.filter(r => r.day >= shift(end, n - 6) && r.day <= shift(end, n));
  const a = window(-7), b = window(0);
  const avg = v => (v.length < min ? null : round(mean(v.map(r => r.value))));
  const before = avg(a), current = avg(b);
  return { name, unit, last, before, current, counts: [a.length, b.length], series: values.slice(-28),
    delta: before === null || current === null ? null : round(current - before) };
}
/** Days needed in one window before an average is shown [J]: the kit's 7-day minimum scaled to the window for daily
 *  fields; one reading for fields measured now and then. */
export const needed = (key, n) => (SPARSE.includes(key) ? 1 : Math.ceil(n * fields[key][4] / 7));
/**
 * The latest n days against the n days before them, same source and method only. Returns
 * { n, now: {from,to,count,avg}, before: {…}, delta|null, needed, withheld: reason|null, stale: bool, other }.
 */
export function compare(s, key, n, end = s.day) {
  if (!ALLOWED.has(n) || !Object.hasOwn(fields, key) || !validDay(end) || end > s.day) throw Error('Invalid comparison');
  const [, unit] = fields[key], { last, values, other } = comparable(s, key, end), need = needed(key, n);
  const win = (to) => { const from = shift(to, 1 - n), v = values.filter(r => r.day >= from && r.day <= to); return { from, to, count: v.length, avg: v.length >= need ? round(mean(v.map(r => r.value))) : null }; };
  const now = win(end), before = win(shift(end, -n));
  const stale = !!last && !SPARSE.includes(key) && daysBetween(last.day, end) > STALE_DAYS;
  let withheld = null;
  if (!last) withheld = 'Nothing recorded yet.';
  else if (now.avg === null) withheld = `Latest ${n} days: ${now.count} of ${need} ${need === 1 ? 'reading' : 'days'} needed.`;
  else if (before.avg === null) withheld = `The ${n} days before: ${before.count} of ${need} ${need === 1 ? 'reading' : 'days'} needed${other ? `. ${other} reading${other === 1 ? '' : 's'} from another method left out` : ''}.`;
  return { n, unit, now, before, needed: need, stale, other, withheld, delta: withheld ? null : round(now.avg - before.avg) };
}
/** Earliest and latest comparable readings (same source and method as the latest), dated. No change claim from one. */
export function baseline(s, key) {
  if (!Object.hasOwn(fields, key)) throw Error('Invalid comparison');
  const { last, values, other } = comparable(s, key);
  if (!last) return { first: null, last: null, count: 0, change: null, other: 0 };
  const first = values[0];
  return { first, last, count: values.length, other, change: values.length > 1 ? round(last.value - first.value) : null, days: daysBetween(first.day, last.day) };
}
/** Lab results one by one (HbA1c etc.): each with its change from the previous result of the same method. */
export function results(s, key) {
  const rows = s.rows.filter(r => r.key === key && r.source === 'lab');
  return rows.map((r, i) => { const p = rows.slice(0, i).reverse().find(x => x.protocol === r.protocol); return { ...r, change: p ? round(r.value - p.value) : null, since: p?.day || null }; });
}
// Same-day descriptive contrast. Median split has no clinical meaning.
export function pattern(s, x = 'sleep', y = 'energy') {
  if (x === y) return null;
  const a = trend(s, x).series, b = trend(s, y).series;
  const pairs = a.filter(r => r.day >= shift(s.day, -27)).map(r => [r.value, b.find(t => t.day === r.day)?.value])
    .filter(p => Number.isFinite(p[1])).sort((l, r) => l[0] - r[0]);
  if (pairs.length < 10) return null;
  const cut = pairs[Math.floor(pairs.length / 2)][0];
  const bins = [pairs.filter(p => p[0] < cut), pairs.filter(p => p[0] >= cut)];
  if (bins.some(v => v.length < 5)) return null;
  return { cut, counts: bins.map(v => v.length), means: bins.map(v => round(mean(v.map(p => p[1])))) };
}
/** One muscle group over the last 7 days. Session minutes are the whole workout, so they are never summed across
 *  groups. Effort × minutes only for sessions where both are known; the rest are counted, never guessed. */
export function muscle(s, g) {
  const week = s.sessions.filter(r => r.day >= shift(s.day, -6) && r.groups.includes(g));
  const latest = week.at(-1), same = latest ? week.filter(r => r.day === latest.day) : [];
  const note = !latest ? 'No recent log' : week.some(r => r.feel === 'pain') ? 'Pain logged · review with coach' :
    same.some(r => r.feel === 'sore') ? 'Soreness logged' : same.length && same.every(r => r.feel === 'clear') ? 'No discomfort reported at last log' : 'Check-in missing';
  const dosed = week.filter(r => r.minutes != null && r.effort != null);
  return { group: g, note, days: new Set(week.map(r => r.day)).size, sessions: week.length,
    minutes: week.reduce((n, r) => n + (r.minutes || 0), 0), timed: week.filter(r => r.minutes != null).length,
    exposure: dosed.reduce((n, r) => n + r.minutes * r.effort, 0), dosed: dosed.length, last: latest?.day || null };
}
/** The latest session's conditions against the previous session of the same sport. Unknown is never a change. */
export function environment(s) {
  const last = s.sessions.at(-1);
  if (!last || last.day < shift(s.day, -6)) return null;
  const prior = known(last.sport) ? s.sessions.filter(r => r.sport === last.sport && r.day < last.day).at(-1) : undefined;
  return { last, prior, changes: prior ? ['surface', 'shoe'].filter(k => known(prior[k]) && known(last[k]) && prior[k] !== last[k]) : [] };
}
export function review(s) {
  const pain = s.sessions.some(r => r.day >= shift(s.day, -6) && r.feel === 'pain');
  const env = environment(s);
  if (pain) return 'Pain was logged. Review the affected activity with your coach before repeating it.';
  if (env?.changes.length) return 'Your training conditions changed. Compare how the two sessions felt.';
  if (!trend(s, 'sleep').counts[1]) return 'Add a sleep entry when convenient.';
  return 'Review one change with your coach. Keep your current plan unless you agree on an adjustment.';
}
export function month(s) {
  const start = s.day.slice(0, 7) + '-01';
  const recent = s.sessions.filter(r => r.day >= start);
  const days = new Set(recent.map(x => x.day));
  return { days: days.size, sessions: recent.length, minutes: recent.reduce((n, x) => n + (x.minutes || 0), 0), timed: recent.filter(x => x.minutes != null).length,
    observations: s.rows.filter(x => x.day >= start).length, action: review(s) };
}
export function scenario(days, minutes) {
  if (!Number.isInteger(days) || !range(days, 0, 7) || !Number.isInteger(minutes) || !range(minutes, 0, 240)) throw Error('Invalid plan');
  return { weekly: days * minutes, fourWeeks: 4 * days * minutes };
}
