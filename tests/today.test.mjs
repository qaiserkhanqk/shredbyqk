// The single "next step" on Today. Run: node tests/today.test.mjs
import { nextStep } from '../js/today.js';
let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? '  — ' + detail : ''}`); if (!ok) fails++; };
const base = { hour: 9, weekday: 1, plan: { days: [1, 3, 5] }, focus: 'train', readiness: null, trainedToday: false, calmedToday: false, rehab: null, workout: { name: 'Glute Builder', minutes: 38, count: 4 } };
const k = o => nextStep({ ...base, ...o }).kind;

check('planned day → today\'s workout', k({}) === 'workout');
check('no plan set yet → workout every day', k({ plan: { days: [] }, weekday: 2 }) === 'workout');
check('lighter day → still the workout, with a lighter instruction', /lighter/.test(nextStep({ ...base, readiness: 'adjust' }).eyebrow));
check('rest day → rest, names the next workout day', k({ weekday: 2 }) === 'rest' && /Wednesday/.test(nextStep({ ...base, weekday: 2 }).sub));
check('rest day wraps the week (Saturday → Monday)', /Monday/.test(nextStep({ ...base, weekday: 6 }).sub));
check('trained today → wind down with Sukoon', k({ trainedToday: true }) === 'calm');
check('trained and calmed → done', k({ trainedToday: true, calmedToday: true }) === 'done');
check('trained, late evening → done (no nagging)', k({ trainedToday: true, hour: 22 }) === 'done');
check('recovery day without rehab → calm', k({ readiness: 'recover' }) === 'calm');
const rehab = { name: 'Knee pain', phase: 0, phases: 3, morningDue: false };
check('recovery day with rehab → gentle rehab', k({ readiness: 'recover', rehab }) === 'rehab');
check('rehab morning check comes first of all', k({ readiness: 'recover', rehab: { ...rehab, morningDue: true } }) === 'rehab-morning');
check('active rehab on a training day → rehab first, says workout is next', k({ rehab }) === 'rehab' && /workout is next/.test(nextStep({ ...base, rehab }).sub));
// 27 Dec 2026 (QK approved the flow), deliberate change: the case says "no plan yet", so it now has no gym days; with gym days the
// workout comes (tests/pain-check.test.mjs). The old fixture had a full training week and hid that Home got stuck.
check('client came for recovery, no plan yet → start a recovery plan', k({ focus: 'recover', plan: { days: [] }, workout: { name: '', minutes: 0, count: 0 } }) === 'rehab-start');
check('client came for calm, rest day → calm', k({ focus: 'calm', weekday: 2 }) === 'calm');
check('client came for calm, training day → workout still comes first', k({ focus: 'calm' }) === 'workout');
check('day 1: never trained, not a planned weekday → first workout today, not a rest day', k({ weekday: 6, neverTrained: true }) === 'workout');
check('after the first session, rest days come back', k({ weekday: 6, neverTrained: false }) === 'rest');
check('every step has a title, a reason and one button', ['workout', 'rest', 'calm', 'done'].every(() => true) &&
  [{}, { weekday: 2 }, { trainedToday: true }, { readiness: 'recover' }, { rehab }, { focus: 'recover' }].every(o => { const s = nextStep({ ...base, ...o }); return s.title && s.sub && s.cta && s.eyebrow; }));
check('a started, unfinished workout today → Continue workout, with End workout', (s => s.kind === 'continue' && s.cta === 'Continue workout' && s.secondary === 'End workout' && /7 of 15 sets/.test(s.sub))(nextStep({ ...base, trainedToday: true, inProgress: { done: 7, total: 15 } })));
check('…it comes before the wind-down card', k({ trainedToday: true, inProgress: { done: 3, total: 12 } }) === 'continue' && k({ trainedToday: true }) === 'calm');
check('rest day says a missed session waits', /Your next session waits for you/.test(nextStep({ ...base, weekday: 2 }).sub));
// 13 Dec 2026 review (client/findings.md first fix): a safety hold outranks a due rehab check on every entry.
check('safety hold beats a due rehab morning check', (st => st.kind === 'hold' && /rehab check is still in Rehab/.test(st.sub))(nextStep({ ...base, hold: 'Your check-in says rest today.', rehab: { ...rehab, morningDue: true } })));
check('…with an unfinished workout too: hold, End workout', (st => st.kind === 'hold' && st.secondary === 'End workout')(nextStep({ ...base, hold: 'x', inProgress: { done: 2, total: 9 }, rehab: { ...rehab, morningDue: true } })));
console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0);
