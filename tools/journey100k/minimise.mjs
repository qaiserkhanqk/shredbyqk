// journey100k: greedy minimisation of a failing scenario. One pass over the persona fields (each reset to a plain
// default) and over the family's list fields (each element removed in turn): a simplification is kept when the SAME
// rule still fails under the independent expectations. What remains ("kept") is what the failure needs.
// Sets process.env.TZ per attempt (a time-zone simplification moves the scenario to Asia/Dubai).
import { runOne } from './runone.mjs';
import { eventOf, qualityOf } from './generator.mjs';

const PLAIN = {
  segment: 'new', lang: 'en', device: 'iphone-15', wearable: 'none', conn: 'online', private: false, restriction: 'none',
  diet: 'all', avoid: [], busy: false, planTime: '', tzMode: 'dubai', city: 'Dubai',
};
const clone = x => JSON.parse(JSON.stringify(x));
function fails(sc, rule, A) {
  process.env.TZ = sc.persona.tz;
  const r = runOne(sc, A);
  const v = (r.v || []).find(x => x[0] === rule);
  return v && !v[3] ? r : null;
}
export function minimise(sc0, rule, A) {
  let sc = clone(sc0), last = fails(sc, rule, A);
  if (!last) return { id: sc0.id, rule, reproduced: false };
  const kept = [];
  const attempt = mutate => { const t = clone(sc); mutate(t); t.event = eventOf(t); t.quality = qualityOf(t); const r = fails(t, rule, A); if (r) { sc = t; last = r; return true; } return false; };
  // Time zone first (travel → home zone → Dubai).
  if (sc.persona.tz !== 'Asia/Dubai' && !attempt(t => { t.persona.tz = 'Asia/Dubai'; t.persona.home = 'Asia/Dubai'; t.persona.tzMode = 'dubai'; t.persona.city = 'Dubai'; })) kept.push('time zone ' + sc.persona.tz);
  for (const [k, v] of Object.entries(PLAIN)) {
    if (k === 'tzMode' || k === 'city') continue;
    if (JSON.stringify(sc.persona[k]) === JSON.stringify(v)) continue;
    if (!attempt(t => { t.persona[k] = clone(v); })) kept.push(`${k}=${JSON.stringify(sc.persona[k])}`);
  }
  if (sc.persona.sex !== 'female' && !attempt(t => { t.persona.sex = 'female'; })) kept.push('sex=' + sc.persona.sex);
  if (sc.stage !== 'day1' && !attempt(t => { t.stage = 'day1'; t.stageDays = 0; })) kept.push('stage=' + sc.stage);
  for (const [k, v] of Object.entries(sc.p)) {
    if (!Array.isArray(v)) continue;
    for (let j = sc.p[k].length - 1; j >= 0; j--) attempt(t => { t.p[k].splice(j, 1); });
    if (sc.p[k].length) kept.push(`${k}=${JSON.stringify(sc.p[k])}`);
  }
  const scalars = Object.entries(sc.p).filter(([, v]) => !Array.isArray(v)).map(([k, v]) => `${k}=${JSON.stringify(v)}`);
  return { id: sc0.id, rule, reproduced: true, family: sc.family, kept: [...kept, ...scalars], clock: sc.clock, persona: sc.persona, p: sc.p, want: last.want?.[rule], obs: last.obs };
}
