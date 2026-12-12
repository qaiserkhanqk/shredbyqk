// Connects the personal model (js/personal-model.js) to the app's own logs. Reads what is already stored (check-ins,
// mood log, Apple Health / Health Connect nights and HRV, training log); stores nothing twice except a small daily
// digest in S.pmodel on this phone. Never sent to the coach (the coach copy is an allowlist in js/brain-today.js
// forSync), never to analytics, never to an AI service. Shadow mode: it does not change the plan.
import * as PM from './personal-model.js';
import { dayKey } from './load.js';
import { measured } from './readyone.js';

const DAY = 864e5;
/** Which digest fields come from which data source (Settings → "What the brain uses" switches). */
export const FIELDS_OF = Object.freeze({ health: ['sleep', 'hrv'], checkin: ['energy', 'mood', 'stress', 'sore'], training: ['rpe', 'slot', 'done', 'minutes'] });

export const model = S => (S.pmodel ||= PM.newModel(null));
const offList = S => Object.entries(S?.dayBrainPrefs?.off || {}).filter(([, v]) => v).map(([k]) => k);

/** One row per day from the stored logs, between `from` and `to` (day keys), respecting switched-off sources. */
export function rowsFrom(S, from, to) {
  const off = new Set(offList(S)), T = {}, row = k => (k >= from && k <= to ? (T[k] ||= {}) : null);
  if (!off.has('checkin')) {
    for (const e of S.moodLog || []) { const r = row(e.day); if (!r) continue; if (e.energy) r.energy = e.energy; if (e.mood) r.mood = e.mood; }
    for (const c of measured(S.readiness)) { const r = row(dayKey(c.at)); if (!r) continue; if (Number.isFinite(c.stress)) r.stress = c.stress; if (Number.isFinite(c.soreness)) r.sore = c.soreness; if (+c.sleepH > 0 && r.sleep == null) r.sleep = +c.sleepH; }
  }
  if (!off.has('health')) {
    const shift = k => dayKey(Date.parse(`${k}T12:00:00`) + DAY); // a night belongs to the morning after
    for (const [k, n] of Object.entries(S.health?.data?.nights || {})) { const r = row(shift(k)); if (r && n?.asleepMin > 0) r.sleep = n.asleepMin / 60; }
    for (const [k, v] of Object.entries(S.health?.data?.nightly?.hrv_sdnn || {})) { const r = row(shift(k)); if (r && Number.isFinite(v?.value)) r.hrv = v.value; }
  }
  if (!off.has('training')) {
    for (const x of S.sessions || []) {
      if (x.demo || !x.at) continue; const r = row(dayKey(x.at)); if (!r) continue;
      if (r.first == null || x.at < r.first) { r.first = x.at; r.slot = new Date(x.at).getHours() < 12 ? 'am' : 'pm'; }
      r.done = 1; // a logged session; a day with nothing logged stays unknown, never a miss
    }
    for (const l of S.loads || []) { const r = row(dayKey(l.at)); if (!r) continue; if (l.rpe > 0) r.rpe = +l.rpe; if (l.minutes > 0) r.minutes = +l.minutes; }
  }
  return T;
}

/**
 * Bring the model up to today (only days it has not seen, plus today again for late logs), then note today's final
 * plan decision. Called after the daily brain decides. Returns the model.
 */
export function update(S, d = null, now = Date.now()) {
  if (!PM.LEARN_FLAGS.enabled) return null;
  const M = model(S), today = dayKey(now);
  // A source switched off since last time: remove its fields and re-learn without them (never resurrected).
  const off = offList(S).flatMap(k => FIELDS_OF[k] || []), was = M.off || [];
  if (off.some(f => !was.includes(f))) PM.purge(M, off);
  M.off = off;
  const from = M.last || dayKey(now - 120 * DAY), T = rowsFrom(S, from, today);
  for (const k of Object.keys(T).sort()) PM.observe(M, k, T[k]);
  if (d?.day === today) PM.noteDecision(M, d);
  return M;
}
