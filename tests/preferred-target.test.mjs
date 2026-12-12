// A preferred target is not a lab flag (review 12 Dec 2026, section 3A, applied to every rule with a preferred band).
// The same printed lab range, three values each: below the range (flag + actions), inside but under the app's
// preferred target (described only, nothing changes anywhere), and well inside (nothing). Run: node tests/preferred-target.test.mjs
import * as B from '../js/bloods.js';
import * as P from '../js/bloodsplan.js';
import * as S from '../js/brain-signals.js';
import * as T from '../js/brain-today.js';
import { statusOf } from '../js/bloods-ui.js';
let pass = 0, fail = 0;
const ok = (n, c, d = '') => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${!c ? '  — ' + JSON.stringify(d) : ''}`); };
const now = Date.parse('2026-12-12T09:00:00'), D = 864e5;
const cases = [['vitd', [40, 60, 90], 50, 250], ['b12', [120, 200, 400], 150, 900], ['hb', [110, 125, 140], 120, 155]];
for (const [id, [below, pref, fine], lo, hi] of cases) {
  for (const si of [below, pref, fine]) {
    const x = { profile: { age: 34, sex: 'female' }, longevity: { bloods: [{ id, si, unit: B.marker(id).units[0], lo, hi, at: now - 3 * D }] } };
    P.update(x, now);
    S.setProviders({ getBloodsSignals: () => S.bloodsForBrain(P.getBloodsSignals(x, now), 'female') });
    const d = T.decideToday(x, { now, bloods: await S.readBloods(x) });
    const changes = Object.keys(x.bloodPlan?.changes || {}), planner = d.changes.filter(z => z.rule.startsWith('bloods.')).map(z => z.rule);
    const sync = JSON.stringify(T.forSync(x, d) || {});
    const st = statusOf({ entry: x.longevity.bloods[0], marker: B.marker(id), level: B.assess(x.longevity.bloods[0], 'female').level }, 'female');
    if (si === below) ok(`${id} ${si} (below lab ${lo}): flagged, plan actions as before`, changes.length > 0 && st.need, { changes, st });
    else ok(`${id} ${si} (inside lab ${lo}–${hi}): no plan change, no Today rule, nothing to the coach, not "needs attention"`, !changes.length && !planner.length && !new RegExp(id, 'i').test(sync) && !st.need, { changes, planner, st });
    if (si === pref) ok(`${id} ${si}: shown privately as "In range" with the preferred-target note`, st.word === 'In range' && /nothing in your plan changes/.test(st.note), st);
  }
}
// Supplements: no supplement suggestion from a preference alone.
const sig = S.bloodsForBrain(P.getBloodsSignals({ profile: { sex: 'female' }, longevity: { bloods: [{ id: 'vitd', si: 60, unit: B.marker('vitd').units[0], lo: 50, hi: 250, at: now - 3 * D }] } }, now), 'female');
ok('vitamin D 60 inside the lab range reaches the brain as in range (optimal)', sig[0]?.band === 'optimal', sig);
console.log(fail ? `preferred-target: ${fail} of ${pass + fail} FAILED` : `preferred-target: all ${pass} pass`);
process.exit(fail ? 1 : 0);
