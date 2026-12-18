// "Review my body": the kit's bridge (js/twin/bridge.mjs, 18 Dec 2026), ported. Dependency injection keeps private host
// objects out of this file. Shred change: the kit passed openFor's result straight through; it now also carries the
// replay's withheld reason so the screen can say why no replay is shown (Performance Lab releases carry no curves).
import { snapshot, fields } from './core.js';
export function connect({ enabled, subject, consent, day, observations, sessions, report, summaryLines, openFor, bendSeries, frames, side }) {
  if (enabled !== true || consent !== true) return null;
  const state = snapshot({ subject, consent, day, rows: observations, sessions });
  const lines = report?.month === day.slice(0, 7) && report?.summary && typeof summaryLines === 'function'
    ? summaryLines(report.summary).filter(x => typeof x === 'string').slice(0, 12) : [];
  const validSide = ['L', 'R'].includes(side);
  const reference = validSide && openFor ? openFor({ feature: 'rehab', joint: 'knee', side }) : null;
  // Only host-approved numeric series. Never infer missing angles from landmarks here.
  let replay = [];
  if (validSide && bendSeries && Array.isArray(frames) && frames.length <= 36000) {
    const safe = frames.map(f => ({ t: f?.t, a: f?.approved === true ? f.a || {} : {}, hidden: Array.isArray(f?.hidden) ? f.hidden : [] }));
    if (safe.every((f, i) => Number.isFinite(f.t) && f.t >= 0 && (!i || f.t > safe[i - 1].t)))
      replay = bendSeries(safe, 'knee', side).map(({ t, v }) => ({ t, v: Number.isFinite(v) && v >= 0 && v <= 180 ? v : null }));
  }
  return { state, lines, reference, replay, side: validSide ? side : null };
}
export function dailyRow(subject, day, key, value, source, protocol) {
  if (!Object.hasOwn(fields, key)) throw Error('Unknown field');
  return { subject, day, key, value, source, protocol, unit: fields[key][1], ok: true };
}
