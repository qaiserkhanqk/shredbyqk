// "Something hurts" meets the safety questions before the first workout (js/pain-check.js), 27 Dec 2026. Made-up data only.
// Run: TZ=Asia/Dubai node tests/pain-check.test.mjs
import * as P from '../js/pain-check.js';
import { AREAS, CONDITIONS, safetyQuestions, screenConditionFor } from '../js/rehab.js';
import { PAIN } from '../js/personal.js';
import { painAreas } from '../js/train-guard.js';
import { runStop } from '../js/run-guard.js';
import { nextStep } from '../js/today.js';
import { pick } from '../js/todaycard.js';
let pass = 0, fail = 0; const ok = (n, c, got) => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${c || got === undefined ? '' : `  — ${JSON.stringify(got)}`}`); };

ok('every sore-area key in the builder has a body area', Object.keys(PAIN).every(k => AREAS.includes(P.AREA_OF_KEY[k])), Object.keys(PAIN).filter(k => !AREAS.includes(P.AREA_OF_KEY[k])));
ok('every body area has the general questions and blood thinners', AREAS.every(a => { const q = P.painQuestions(a).map(f => f.q); return q.some(x => /blood thinner/.test(x)) && q.some(x => /generally unwell/.test(x)); }));
ok('no reviewed question for an area is left out', AREAS.every(a => { const id = screenConditionFor(a); if (!id) return true; const have = new Set(P.painQuestions(a).map(f => f.q)); return safetyQuestions(CONDITIONS.find(c => c.id === id)).every(f => have.has(f.q)); }));
ok('areas with no screening set still ask their conditions\' own flags', ['Elbow', 'Wrist & hand', 'Thigh', 'Shin', 'Pelvis'].every(a => P.painQuestions(a).length > P.painQuestions('General').length));
ok('no answer is never read as "no"', P.painResult('Knee', []).unanswered && !P.painResult('Knee', []).ok);
ok('"None of these" is clear', P.painResult('Knee', [], true).ok);
const idx = (a, re) => P.painQuestions(a).findIndex(f => re.test(f.q));
ok('a cauda equina sign is an emergency', (r => r.level === 'emergency' && r.stop && !r.ok)(P.painResult('Lower back', [idx('Lower back', /passing urine/)])));
ok('hot, red and swollen: see a doctor today', (r => r.level === 'urgent' && r.stop)(P.painResult('Knee', [idx('Knee', /hot, red and swollen\?$/)])));
ok('recent surgery or a break: get it checked first', (r => r.level === 'assess' && !r.ok && !r.stop)(P.painResult('Knee', [0])));

const S = () => ({ profile: {}, rehab: {}, sessions: [] });
{ const s = S(); P.reportPain(s, 'back', 5); ok('saying it hurts makes the questions due', P.painDue(s)?.area === 'Lower back');
  P.recordPainCheck(s, 'Lower back', P.painResult('Lower back', []), 6); ok('…still due after no answer', !!P.painDue(s));
  P.recordPainCheck(s, 'Lower back', P.painResult('Lower back', [], true), 7); ok('…done after "None of these"', P.painDue(s) === null);
  P.reportPain(s, 'back', 9); ok('…due again when it hurts again', !!P.painDue(s));
  P.recordPainCheck(s, 'back', P.painResult('back', [0]), 10); ok('a sign that needs a check keeps training off', P.painDue(s)?.held?.level === 'assess');
  ok('…until the person records they were checked', P.clearedByPro(s, 'back', 11) && P.painDue(s) === null && s.profile.painCheck['Lower back'].cleared.was === 'assess'); }
{ const s = S(); P.reportPain(s, 'knee', 1); P.recordPainCheck(s, 'knee', { ok: false, level: 'urgent', hits: [] }, 2); ok('an urgent sign cannot be cleared here', !P.clearedByPro(s, 'knee', 3) && !!P.painDue(s)); }
{ const s = S(); s.profile.limitation = { area: 'Knee' }; ok('signed up before this, never trained: asked', P.painDue(s)?.area === 'Knee'); ok('…already training: not interrupted', P.painDue(s, { trained: true }) === null);
  s.profile.limitationNone = true; ok('…"no limits": not asked', P.painDue(s) === null); }
{ const s = S(); P.reportPain(s, 'knee', 1); s.rehab.active = { cond: 'x' }; ok('a running rehab plan for that area already asked', P.painDue(s, { rehabArea: 'Knee' }) === null); ok('…not for another area', !!P.painDue(s, { rehabArea: 'Shoulder' })); }
ok('the place given on the injury route is worked around', painAreas({ profile: { injuryArea: 'Knee' }, rehab: {} }).includes('knee'));
ok('…and not after that programme ended', !painAreas({ profile: { injuryArea: 'Knee' }, rehab: { history: [{}] } }).includes('knee'));
ok('no run starts before the questions', /safety questions about your knee/.test(runStop({ gate: { exercise: true }, guards: {}, painDue: { area: 'Knee' } })));

// Home: one thing to do, the safety gate first.
const base = { hour: 9, weekday: 1, plan: { days: [1, 3, 5] }, focus: 'train', readiness: null, trainedToday: false, calmedToday: false, rehab: null, workout: { name: 'Upper body', minutes: 45, count: 5 } };
const k = o => nextStep({ ...base, ...o }).kind, rehab = { name: 'Back pain', phase: 0, phases: 3, morningDue: false };
ok('questions due → before the workout', k({ painDue: { area: 'Knee', held: null } }) === 'pain-check');
ok('…never before a safety hold', k({ painDue: { area: 'Knee' }, hold: 'x' }) === 'hold');
ok('rehab, then the workout', k({ rehab }) === 'rehab' && k({ rehab: { ...rehab, doneToday: true } }) === 'workout');
ok('rehab done on a rest day → rest, not rehab again', k({ rehab: { ...rehab, doneToday: true }, weekday: 2 }) === 'done');
ok('came for recovery, no gym days → start rehab', k({ focus: 'recover', plan: { days: [] }, workout: { count: 0 } }) === 'rehab-start');
ok('came for recovery, added gym days → the workout, not "Start your recovery plan"', k({ focus: 'recover' }) === 'workout');
ok('rehab only and finished → offered the gym once', k({ focus: 'recover', plan: { days: [] }, workout: { count: 0 }, rehabEnded: true }) === 'add-gym' && k({ focus: 'recover', plan: { days: [] }, workout: { count: 0 }, rehabEnded: true, gymLater: true }) === 'calm');
{ const st = nextStep({ ...base, painDue: { area: 'Knee', held: null } }), c = pick({ step: st, hour: 9 }); ok('the Home card has the same action and a reason', c.act === 'paincheck' && c.cta === 'Answer' && !!c.why, c); }
console.log(fail ? `pain-check: ${fail} of ${pass + fail} FAILED` : `pain-check: all ${pass} pass`); process.exit(fail ? 1 : 0);
