// "Any limits on exercise?" reaches the workout builder (js/limits.js), 23 Dec 2026. Synthetic data only.
// Before: sign-up stored { area: 'Knee' } and neither the builder (profile.pain) nor the recommender read it.
// Run: TZ=Asia/Dubai node tests/limits.test.mjs
import * as L from '../js/limits.js';
import * as P from '../js/personal.js';
import { LIB } from '../js/library.js';
import { byId, recommend } from '../js/programs.js';
import { AREAS } from '../js/rehab.js';
import fs from 'node:fs';

let pass = 0, fail = 0;
const ok = (n, c, got) => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${c || got === undefined ? '' : `  — ${JSON.stringify(got)}`}`); };

ok('every mapped area is a sign-up area and every key is a builder key', Object.entries(L.LIMIT_TO_PAIN).every(([a, k]) => AREAS.includes(a) && P.PAIN[k]));
ok('areas without an avoid list map to nothing', ['Neck', 'Thigh', 'Shin', 'Ankle & foot', 'General'].every(a => L.painKeysFor(a).length === 0));

/* The answer is carried into profile.pain, which the builder reads. */
{ const p = { limitation: { area: 'Knee', at: 1 } };
  L.carryLimitation(p, 100);
  ok('Knee → profile.pain has knee, dated', p.pain.join() === 'knee' && p.painSince.knee === 100 && p.painFromLimit.join() === 'knee');
  const items = byId('massMonster').plan[3].items, before = items.filter(it => P.hurts(LIB, it[0], ['knee'])).map(it => it[0]);
  const day = P.personalDay(items, LIB, { pain: p.pain });
  ok('the fixture day does load the knee (so the check means something)', before.length > 0, before);
  ok('the built day has no move that loads the knee', !day.items.some(it => P.hurts(LIB, it[0], p.pain)), day.items.map(it => it[0]));
  ok('the same day without the answer still has them (what happened before the fix)', P.personalDay(items, LIB, { pain: [] }).items.some(it => before.includes(it[0])));
  p.limitation = { area: 'Shoulder', at: 2 }; L.carryLimitation(p, 200);
  ok('changing the answer swaps the key it added', p.pain.join() === 'shoulder' && !('knee' in p.painSince));
  delete p.limitation; p.limitationNone = true; L.carryLimitation(p, 300);
  ok('"No limits" takes back only what the answer added', p.pain.length === 0 && !p.painFromLimit); }
{ const p = { pain: ['knee'], painSince: { knee: 5 }, limitation: { area: 'Knee' } };
  L.carryLimitation(p, 100); delete p.limitation; L.carryLimitation(p, 200);
  ok('a tick the person made under "Anything hurting?" is never removed', p.pain.join() === 'knee' && p.painSince.knee === 5); }
{ const p = { limitation: { area: 'Neck' } }; L.carryLimitation(p, 1);
  ok('an area with no avoid list changes no exercise, and the plan says so', p.pain.length === 0 && L.limitLine(p) === 'Workouts skip moves that load your neck.' && /No set list of moves to skip for general/.test(L.limitLine({ limitation: { area: 'General' } }))); // 23 Dec 2026 (merge): the session now works around neck through js/train-guard.js, so the line says so; an unmapped area keeps the old line
  ok('a mapped area: the plan says what the workouts do', L.limitLine({ limitation: { area: 'Lower back' } }) === 'Workouts skip moves that load your lower back.' && L.limitLine({}) === null); }

/* The programme recommender gets builder keys, not the Rehab label it used to throw away. */
{ const q = { goal: 'muscle', equipment: 'gym', days: 4 };
  const label = recommend({ ...q, injuries: ['Knee'] }, { lib: LIB }), keyed = recommend({ ...q, injuries: L.injuriesOf({ limitation: { area: 'Knee' } }) }, { lib: LIB }), none = recommend(q, { lib: LIB });
  ok('injuriesOf gives the builder key', L.injuriesOf({ limitation: { area: 'Knee' }, pain: ['back'] }).sort().join() === 'back,knee');
  // 23 Dec 2026 (merge with the training fixes): recommend() now maps a label itself (js/train-guard.js areaKeys), so the label
  // gives the same answer as the builder key, and both differ from no injury. This line used to assert the old defect.
  ok('the label now gives the same answer as the builder key', JSON.stringify(label.options.map(o => [o.id, o.swaps?.length || 0])) === JSON.stringify(keyed.options.map(o => [o.id, o.swaps?.length || 0])));
  const touched = keyed.limitedBy.some(x => x.filter === 'injuries') || keyed.options.some(o => (o.swaps || []).length > 0) || (keyed.best?.swaps || []).length > 0;
  ok('with the key, the recommendation accounts for the knee (swaps or a filtered plan)', touched, { limitedBy: keyed.limitedBy, best: keyed.best?.id }); }

/* The app wires it: sign-up taps call carryLimitation, the plan preview passes injuriesOf. */
{ const app = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  // 27 Dec 2026 (QK approved the new flow): the full sign-up's two taps, plus the short sign-up's "Something hurts" and its "No, that's all".
  ok('every limit answer is carried into profile.pain', (app.match(/carryLimitation\(S\.profile, Date\.now\(\)\)/g) || []).length === 4);
  ok('the plan preview passes builder keys to the recommender', /injuries: injuriesOf\(S\.profile\)/.test(app) && !/injuries: S\.profile\.limitation\?\.area \? \[S\.profile\.limitation\.area\]/.test(app)); }

console.log(fail ? `limits: ${fail} of ${pass + fail} FAILED` : `limits: all ${pass} pass`);
process.exit(fail ? 1 : 0);
