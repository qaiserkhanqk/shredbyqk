// Safety brief, phase 10 (27 Dec 2026): the progress-line experiment, prepared and switched off. Run: node tests/sa-progress-trial.test.mjs
import { readFileSync } from 'node:fs';
import * as T from '../js/progress-trial.js';
import { LAUNCH_FLAGS } from '../js/launch-flags.js';
let bad = 0, n = 0;
const ok = (name, c, x) => { n++; if (!c) bad++; console.log(`${c ? 'ok' : 'FAIL'} ${name}${c ? '' : ' ' + JSON.stringify(x ?? '')}`); };
const at = (d, h) => new Date(2026, 11, d, h).getTime(), NOW = at(24, 18); // Thursday
const set = (d, id, over = {}) => ({ at: at(d, 9), ex: 'squat', weight: 40, reps: 6, workoutId: id, workoutDay: `2026-12-${d}`, ...over });
const S = { profile: { age: 30 }, plan: { days: [1, 3, 5] }, sessions: [set(21, 'a'), set(23, 'b')], opportunities: [] };
const day = { today: 'Rest day today', next: 'on Friday' };

// Off
ok('the switch ships off', LAUNCH_FLAGS.progressTrial === false);
ok('off: nobody is assigned', T.armFor('person-1', { on: false }) === null);
ok('off: no line is made', T.homeLine(S, { id: 'person-1', now: NOW, day, on: false }) === null);
ok('no screen reads it: turning it on is a separate decision', !/progress-trial/.test(readFileSync(new URL('../js/app.js', import.meta.url), 'utf8')));

// Assignment
const arms = Array.from({ length: 10000 }, (_, i) => T.armFor(`p${i}`, { on: true })), c = arms.filter(a => a === 'candidate').length;
ok('about half in each group', Math.abs(c - 5000) < 200, c);
ok('the same person always gets the same group', arms.every((a, i) => a === T.armFor(`p${i}`, { on: true })));
ok('no id, no group', T.armFor('', { on: true }) === null && T.armFor(null, { on: true }) === null);

// Who can take part
const who = { adult: true, measuring: true, restricted: false, held: false, paused: false, optedOut: false };
ok('an adult who agreed to be counted, with nothing on hold', T.eligible(who).ok);
for (const [k, v] of [['adult', false], ['adult', null], ['measuring', false], ['measuring', undefined], ['restricted', true], ['restricted', undefined], ['held', true], ['paused', true], ['optedOut', true]]) ok(`left out: ${k} ${v}`, !T.eligible({ ...who, [k]: v }).ok);

// The line itself
const line = T.statement(S, { now: NOW, ...day });
ok('what was done, today, what is next', line === 'You trained on 2 days this week. Rest day today. Next session: on Friday.', line);
ok('one day reads properly', /^You trained on 1 day this week\./.test(T.statement({ ...S, sessions: [set(21, 'a')] }, { now: NOW, ...day })));
ok('nothing done: no line, and nothing said about it', T.statement({ ...S, sessions: [] }, { now: NOW, ...day }) === null);
for (const status of ['deleted', 'safety-stop']) ok(`a ${status} workout is not claimed`, /on 1 day /.test(T.statement({ ...S, opportunities: [{ id: 'o', workoutId: 'b', day: '2026-12-23', slot: 'am', status, at: at(23, 10), rev: 1 }] }, { now: NOW, ...day })), T.statement(S, { now: NOW, ...day }));
ok('a pain note is not claimed', T.statement({ profile: {}, sessions: [], rehab: { active: { cond: 'kneeOA', startedAt: at(20, 9), checkins: [{ at: at(22, 9), symptomOnly: true, after: 3 }] } } }, { now: NOW, ...day }) === null);
ok('a workout past midnight is one day', /on 1 day /.test(T.statement({ ...S, sessions: [set(22, 'z', { at: at(22, 23) }), set(22, 'z', { at: at(23, 0) })] }, { now: NOW, ...day })));
ok('on hold: no line', T.homeLine(S, { id: T.exampleIn('candidate'), now: NOW, day, on: true, who: { ...who, restricted: true } }) === null);
ok('the usual group sees Home as it is', T.homeLine(S, { id: T.exampleIn('control'), now: NOW, day, on: true, who }) === null);
ok('the other group sees the line', T.homeLine(S, { id: T.exampleIn('candidate'), now: NOW, day, on: true, who }) === line);
ok('no pressure in the words', !/streak|miss|behind|only|don.t|lose|last chance|hurry|catch up/i.test(line));

// Numbers fixed before it starts
ok('sample size: 40% against 50%, 80% power, 5% two-sided is 388 a group', T.sampleSize(0.4, 0.1) === 388, T.sampleSize(0.4, 0.1));
ok('the harder the baseline, the larger the need', T.sampleSize(0.5, 0.05) > T.sampleSize(0.5, 0.1));
ok('a difference that cannot exist has no size', T.sampleSize(0.95, 0.1) === null && T.sampleSize(0.5, 0) === null);
ok('one main measure, named beforehand', T.PLAN.primary === 'day7' && T.PLAN.measures.filter(m => m.primary).length === 1);
const g = (x, m) => ({ n: m, day7: x });
ok('before the planned number: no figures compared', T.report({ control: g(100, 200), candidate: g(120, 200) }, { need: 388 }).state === 'collecting' && T.report({ control: g(100, 200), candidate: g(120, 200) }, { need: 388 }).diff === undefined);
const r = T.report({ control: g(160, 400), candidate: g(200, 400) }, { need: 388 });
ok('after it: the difference with its 95% range', r.state === 'ready' && Math.abs(r.diff - 0.1) < 1e-9 && r.low < 0.1 && r.high > 0.1 && Math.abs(r.low - 0.031) < 0.002 && Math.abs(r.high - 0.167) < 0.002, r);
ok('a range across zero is called no clear difference', T.report({ control: g(200, 400), candidate: g(204, 400) }, { need: 388 }).verdict === 'no clear difference');
ok('a clear fall is said too', T.report({ control: g(200, 400), candidate: g(150, 400) }, { need: 388 }).verdict === 'lower');
console.log(bad ? `${bad} FAILED (${n})` : `ALL PASS (${n})`); process.exit(bad ? 1 : 0);
