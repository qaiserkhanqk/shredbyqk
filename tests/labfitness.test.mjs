// Lab-measured fitness reports (QK one-phone brief §6, 22 Dec 2026). Run: TZ=Asia/Dubai node tests/labfitness.test.mjs
import * as LF from '../js/labfitness.js';
import { vo2Sources, shareView, shareHTML } from '../js/studio-health-data.js';
let pass = 0, fail = 0;
const ok = (n, c, d = '') => { c ? pass++ : fail++; if (!c) console.log(`FAIL ${n}${d !== '' ? '  — ' + JSON.stringify(d).slice(0, 400) : ''}`); };
const NOW = new Date('2026-12-22T12:00:00').getTime();
const good = { kind: 'vo2max', value: '45.2', date: '2026-11-30', method: 'treadmill', source: 'Synthetic Sports Lab' };
{ const c = LF.check(good, NOW);
  ok('a complete entry is accepted with date, method, source and unit', c.ok && c.entry.value === 45.2 && c.entry.unit === 'mL/kg/min' && c.entry.method === 'treadmill' && c.entry.source === 'Synthetic Sports Lab' && c.entry.measured === true && c.entry.via === 'typed');
  ok('a decimal comma is read as a decimal', LF.check({ ...good, value: '45,2' }, NOW).entry.value === 45.2); }
ok('missing date, method or lab name each stop the save with a plain reason', ['date', 'method', 'source'].every(k => { const c = LF.check({ ...good, [k]: '' }, NOW); return !c.ok && c.problems.length === 1 && c.entry === null; }));
ok('a future date is refused', !LF.check({ ...good, date: '2027-03-01' }, NOW).ok);
ok('an implausible number asks for a check against the report, with no good/bad judgement', (() => { const c = LF.check({ ...good, value: '452' }, NOW); return !c.ok && /Check this number against your report/.test(c.problems[0]) && !/high|low|good|bad|normal/i.test(c.problems.join()); })());
ok('another unit is not converted silently', !LF.check({ ...good, unit: 'L/min' }, NOW).ok);
ok('an unknown test is refused', !LF.check({ ...good, kind: 'lactate' }, NOW).ok);
ok('the entry limits are labelled as judgement', LF.PLAUSIBLE.label === '[J]');
{ const S = { longevity: { tests: [{ id: 'waist', value: 90, at: NOW }] } };
  ok('add saves it beside the other tests', LF.add(S, good, NOW).added && S.longevity.tests.length === 2);
  ok('the same report twice is saved once', LF.add(S, good, NOW + 5).same === true && LF.list(S).length === 1);
  LF.add(S, { kind: 'rmr', value: '1680', date: '2026-12-01', method: 'calorimetry', source: 'Synthetic Sports Lab' }, NOW);
  ok('a resting metabolic rate report is kept in kcal/day', LF.list(S).find(t => t.kind === 'rmr').unit === 'kcal/day' && LF.list(S)[0].kind === 'rmr');
  const v = LF.view(S, { estimate: { value: 41, unit: 'mL/kg/min' } });
  ok('measured and estimated are labelled apart and never combined', v.measured.every(t => t.label === 'Measured in a lab') && v.estimate.label === 'Estimated on this phone' && v.combined === null && /never combined/.test(v.note));
  ok('the lab VO₂ max shows as the clinic test in Studio, apart from a watch estimate', vo2Sources({ ...S, health: { vo2: [{ v: 49.9, at: NOW }] } }).clinic.v === 45.2 && vo2Sources({ ...S, health: { vo2: [{ v: 49.9, at: NOW }] } }).watch.v === 49.9);
  ok('share view still shows neither figure', !/45\.2|49\.9|1680/.test(JSON.stringify(shareView({ ...S, health: { vo2: [{ v: 49.9, at: NOW }] } }, { now: NOW })) + shareHTML({ ...S, health: { vo2: [{ v: 49.9, at: NOW }] } }, { now: NOW })));
  const t = LF.list(S).find(x => x.kind === 'vo2max');
  ok('remove hides it and keeps it for Undo', LF.remove(S, t, NOW) && LF.list(S).length === 1 && S.longevity.tests.some(x => x.deletedAt));
  ok('a removed lab test is no longer the clinic figure', vo2Sources(S).clinic === null, vo2Sources(S));
  ok('undo brings it back', LF.restore(S, t) && LF.list(S).length === 2 && vo2Sources(S).clinic.v === 45.2);
  ok('other saved tests are untouched', S.longevity.tests.find(x => x.id === 'waist').value === 90);
}
ok('with no report: nothing is required and nothing is implied', /No lab report added\. That is fine/.test(LF.view({}).note) && LF.view({}).measured.length === 0 && LF.view({}).estimate === null);
console.log(`labfitness: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
