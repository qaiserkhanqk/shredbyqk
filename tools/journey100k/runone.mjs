// journey100k: probe one scenario and judge it. Row v = [ruleId, measure, counterexample, ok, derived]. Caller must have process.env.TZ === sc.persona.tz.
import { probe } from './probes.mjs';
import { judge as judge1 } from './expectations.mjs';
import { judge as judge2 } from './expectations-v2.mjs';
// 20 Dec 2026: which expectation set judges (J100K_EXP=v2 → the approved v2 set; default exp-1, unchanged).
const judge = (sc, obs) => (process.env.J100K_EXP === 'v2' ? judge2 : judge1)(sc, obs);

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
