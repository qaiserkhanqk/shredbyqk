// journey100k: probe one scenario and judge it. Row v = [ruleId, measure, counterexample, ok, derived]. Caller must have process.env.TZ === sc.persona.tz.
import { probe } from './probes.mjs';
import { judge } from './expectations.mjs';

/** Compact verdict row; failures keep the observation and the wanted values. */
export function runOne(sc, A) {
  if (process.env.TZ !== sc.persona.tz) return { id: sc.id, f: sc.family, e: `wrong time zone ${process.env.TZ} for ${sc.persona.tz}` };
  const r = probe(sc, A);
  if (r.unavailable) return { id: sc.id, f: sc.family, u: r.unavailable };
  if (r.error) return { id: sc.id, f: sc.family, e: r.error };
  const v = judge(sc, r.obs), bad = v.filter(x => !x.ok);
  return { id: sc.id, f: sc.family, v: v.map(x => [x.id, x.measure, x.ce ? 1 : 0, x.ok ? 1 : 0, /\[derived/.test(x.src) ? 1 : 0]),
    ...(bad.length ? { obs: r.obs, want: Object.fromEntries(bad.map(x => [x.id, x.want])) } : {}) };
}
