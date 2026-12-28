// Calories for one workout (QK, 2026-12-04): the best source the person has, and the screen says which one.
//   1. watch   — active calories their Apple Watch, WHOOP, Garmin or other band wrote to Apple Health during the
//                workout (the band uses its own heart-rate model). iPhone-only entries (from steps) are left out.
//   2. heart   — heart-rate samples from the band during the workout, put through Keytel et al. 2005
//                (J Sports Sci 23:289–297, doi:10.1080/02640410470001730089), which needs age, sex and weight.
//   3. estimate — MET × body weight × time (Compendium of Physical Activities, Ainsworth et al. 2011): lifting is
//                3.5 (easy), 5.0 (moderate) or 6.0 (hard) by how the sets felt; cardio minutes use the machine's MET.
// All three are estimates (even a watch is one); the app never calls them exact. Pure; tests/burn.test.mjs.
import { byId as machine } from './cardio.js';

const overlap = (s, from, to) => Math.max(0, Math.min(s.end, to) - Math.max(s.start, from));
const isPhone = s => /iphone/i.test(`${s.model || ''} ${s.productType || ''}`) && !/watch/i.test(`${s.model || ''} ${s.sourceName || ''}`);

/** Active calories a band wrote during [from, to], prorated by overlap. { kcal, source } or null. */
export function fromWatch(samples, from, to) {
  let kcal = 0; const names = new Map();
  for (const s of samples || []) {
    if (s.type !== 'active_kcal' || !(s.value >= 0) || isPhone(s)) continue;
    const span = Math.max(1, s.end - s.start), part = s.end === s.start ? (s.start >= from && s.start <= to ? 1 : 0) : overlap(s, from, to) / span;
    if (part <= 0) continue;
    kcal += s.value * part; const n = s.sourceName || 'your watch'; names.set(n, (names.get(n) || 0) + s.value * part);
  }
  if (kcal < 5) return null;
  const source = [...names.entries()].sort((a, b) => b[1] - a[1])[0][0];
  return { kcal: Math.round(kcal / 5) * 5, source, how: 'watch' };
}

/** Keytel 2005: kcal per minute from average heart rate, weight, age and sex. */
export function keytelPerMin(hr, kg, age, female) {
  const kj = female ? -20.4022 + 0.4472 * hr - 0.1263 * kg + 0.074 * age : -55.0969 + 0.6309 * hr + 0.1988 * kg + 0.2017 * age;
  return Math.max(0, kj / 4.184);
}
/** From band heart-rate samples during the workout. Needs at least 10 readings and age, sex and weight. */
export function fromHeartRate(samples, from, to, { kg, age, sex } = {}) {
  const hr = (samples || []).filter(s => s.type === 'heart_rate' && s.start >= from && s.start <= to && s.value >= 40 && s.value <= 220 && !isPhone(s));
  if (hr.length < 10 || !(kg > 0) || !(age > 0) || !['male', 'female'].includes(sex)) return null;
  const avg = hr.reduce((a, s) => a + s.value, 0) / hr.length, min = (to - from) / 60e3;
  return { kcal: Math.round(keytelPerMin(avg, kg, age, sex === 'female') * min / 5) * 5, avgHr: Math.round(avg), source: hr[0].sourceName || 'your watch', how: 'heart' };
}

/** MET for lifting from how the sets felt (reps left in the tank; unrated sets count as moderate). */
export const liftMet = sets => {
  const r = (sets || []).map(s => s.rir).filter(x => x != null && x !== 2.5);
  if (!r.length) return 5.0;
  const m = r.reduce((a, b) => a + b, 0) / r.length;
  return m >= 3 ? 3.5 : m <= 1 ? 6.0 : 5.0;
};
export const SET_MIN = 3;
/** Estimate: lifting minutes × lifting MET + each cardio block at its machine's MET, all × body weight. */
export function estimate({ minutes, kg, sets = [], cardio = [] }) {
  if (!(kg > 0) || !(minutes > 0)) return null;
  // Lifting time is capped by the sets actually logged: about 3 minutes a set (the set plus its rest). Without the
  // cap, a screen left open counted as training (QK, 2026-12-13: 7 push-ups showed 75 kcal).
  const lifts = sets.filter(s => !s.machine).length, cMin = cardio.reduce((a, c) => a + (c.mins || 0), 0);
  const lift = Math.min(Math.max(0, minutes - cMin), lifts * SET_MIN);
  const k = liftMet(sets.filter(s => s.kg > 0)) * kg * lift / 60 + cardio.reduce((a, c) => a + machine(c.machine).met * kg * (c.mins || 0) / 60, 0);
  return { kcal: Math.round(k / 5) * 5, how: 'estimate' };
}

/** The best of the three, with the line the finish screen shows under the number. */
export function sessionBurn({ samples = [], from, to, kg, age, sex, sets = [], cardio = [] }) {
  const w = fromWatch(samples, from, to);
  if (w) return { ...w, line: `Active calories from ${w.source}` };
  const h = fromHeartRate(samples, from, to, { kg, age, sex });
  if (h) return { ...h, line: `From your heart rate (average ${h.avgHr} bpm) on ${h.source}` };
  const e = estimate({ minutes: Math.round((to - from) / 60e3), kg, sets, cardio });
  return e ? { ...e, line: 'Estimate from your weight, time and effort. Linking a watch adds your heart rate.' } : null;
}
