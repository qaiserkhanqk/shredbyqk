// 24 Dec 2026 (integration review): the one daily decision knew the gym programme only. On a run day, a combined day or
// a rehab day it said "No session planned today". It now carries what else is planned (js/decision.js `also`).
import * as D from '../js/decision.js';
import fs from 'node:fs';
let fail = 0; const check = (n, c, d = '') => { console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${c ? '' : '  — ' + JSON.stringify(d)}`); if (!c) fail++; };
const now = Date.parse('2026-12-24T09:00:00+04:00'), base = { now, day: '2026-12-24', member: 'm1', planRev: '1', gate: { exercise: true, reasons: [] } };
const gym = { id: 's1', planned: true, minutes: 45, fullMinutes: 45, exercises: 6, started: false, done: false };
const run = { kind: 'run', title: 'Easy 5 km', done: false }, rehab = { kind: 'rehab', title: 'Knee: patellofemoral pain', done: false };

{ const d = D.decide({}, { ...base, session: null, also: [run] });
  check('run day: the twin line names the run', D.forTwin(d).line === 'Planned today: a run (Easy 5 km).', D.forTwin(d).line);
  check('run day: Talk says what today is', D.forTalk(d).what === 'Today\'s plan is a run (Easy 5 km).', D.forTalk(d).what);
  const p = D.timeProposal({}, 20, { ...base, session: null, also: [run] });
  check('run day: "20 minutes" does not say nothing is planned', p.ok === false && p.reason === 'no-session' && /a run \(Easy 5 km\)/.test(p.text) && !/no session planned/i.test(p.text), p); }
{ const d = D.decide({}, { ...base, session: gym, also: [run, rehab] });
  check('gym + run + rehab: all three are said', /about 45 min, and a run \(Easy 5 km\) and rehab \(Knee: patellofemoral pain\)\./.test(D.forTwin(d).line), D.forTwin(d).line);
  check('gym day keeps the shorter-today offer', d.permitted.includes('shorter-today') && D.timeProposal({}, 20, { ...base, session: gym, also: [run] }).ok === true); }
{ const a = D.decide({}, { ...base, session: null, also: [run] }), b = D.decide({}, { ...base, session: null, also: [{ ...run, done: true }] }), c = D.decide({}, { ...base, session: null });
  check('a finished run changes the record and is no longer "planned"', a.hash !== b.hash && D.forTwin(b).line === 'No session planned today.', D.forTwin(b).line);
  check('no extra session: the record is what it was before (same hash as without the field)', c.hash === D.decide({}, { ...base, session: null, also: [] }).hash && !('also' in c.inputs)); }
{ const d = D.decide({}, { ...base, session: null, also: [{ kind: 'spy', title: 'x' }, { kind: 'run', title: '' }, null] });
  check('only a titled run or rehab session is accepted', d.also.length === 0); }
{ const d = D.decide({}, { ...base, gate: { exercise: false, reasons: ['fever'], text: 'Training is off today.' }, session: null, also: [run] });
  check('a hold still wins: the run is not offered', D.forTwin(d).line === 'Training is off today.' && D.forTalk(d).what === 'Training is off today.'); }
{ const c = D.forCoach ? D.forCoach(D.decide({}, { ...base, session: gym, also: [rehab] })) : null;
  check('the coach copy does not gain the rehab condition', !JSON.stringify(c || {}).includes('Knee'), c); }
const app = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
check('Home passes today\'s run and rehab to the decision', /also: alsoToday\(now\)/.test(app) && /function alsoToday\(now\)/.test(app));
console.log(fail ? `${fail} FAILED` : 'decision-also: all pass'); process.exit(fail ? 1 : 0);
