// The progress-line experiment's counts (audit brief of 28 Dec 2026, part 6). It stays switched OFF. Synthetic people only.
// Reproduced before the fix: a missing count, a negative one and one above the group size all came back "ready".
import { readFileSync, readdirSync } from 'node:fs';
import * as T from '../js/progress-trial.js';
import { LAUNCH_FLAGS } from '../js/launch-flags.js';
import { cohortReport } from '../js/cohort.js';
import { addDays } from '../js/evidence.js';
let n = 0, fails = 0;
const ok = (name, c, x) => { n++; if (!c) { fails++; console.log('FAIL', name, x === undefined ? '' : JSON.stringify(x)); } };
const g = (x, m = 400) => ({ n: m, day7: x }), R = (a, b, o = {}) => T.report({ control: a, candidate: b }, { need: 388, ...o });

for (const [name, bad] of Object.entries({ missing: undefined, 'null': null, 'not a number': NaN, infinite: Infinity, negative: -1, 'above the group': 401, 'part of a person': 10.5, text: '200' })) for (const side of [0, 1]) {
  const r = side ? R(g(200), g(bad)) : R(g(bad), g(200));
  ok(`${name} count in ${side ? 'the other' : 'the usual'} group: no verdict`, r.state === 'invalid' && r.verdict === undefined && r.diff === undefined && !!r.why, r);
}
for (const m of [NaN, Infinity, -5, 400.5, '400']) ok(`group size ${m}: no verdict`, R(g(100, m), g(200)).verdict === undefined && R(g(100, m), g(200)).state === 'invalid', R(g(100, m), g(200)));
ok('an impossible count is refused before the groups are full too', R(g(-1, 20), g(5, 20)).state === 'invalid');
ok('groups not full yet: collecting', R(g(10, 20), g(5, 20)).state === 'collecting' && R(undefined, g(200)).state === 'collecting');
ok('no planned size: no verdict', [undefined, 0, NaN, -1].every(need => R(g(100), g(200), { need }).verdict === undefined));
ok('a measure not in the plan: refused', T.report({ control: { n: 400, x: 1 }, candidate: { n: 400, x: 2 } }, { need: 388, measure: 'x' }).state === 'invalid');
ok('0 and everyone are real counts', R(g(0), g(400)).verdict === 'higher');

/* from member rows to counts */
const NOW = Date.parse('2026-12-28T09:00:00Z'), TZ = process.env.TZ || 'Asia/Dubai', today = new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(NOW);
ok('the window is written in the plan', T.PLAN.measures.find(m => m.primary).fromDay === 7 && T.PLAN.measures.find(m => m.primary).toDay === 13);
const id = (arm, i) => { let k = 0; for (let j = 0; ; j++) if (T.armFor(`m${j}`, { on: true }) === arm && k++ === i) return `m${j}`; };
const one = (days, x = {}) => { const start = addDays(today, -(x.age ?? 30)); return T.tally([{ id: id('control', 0), eligible: true, start, days: days?.map ? days.map(d => addDays(start, d)) : days, state: 'active-coaching', ...x }], { now: NOW, tz: TZ, on: true }).control; };
for (const [d, want] of [[6, 0], [7, 1], [13, 1], [14, 0]]) ok(`an action on day ${d}: ${want ? 'counts' : 'does not count'}`, one([d]).day7 === want && one([d]).n === 1, one([d]));
ok('several actions are one person', one([7, 8, 9]).day7 === 1);
ok('nothing in week two is a real 0', one([]).n === 1 && one([]).day7 === 0);
ok('day 13 not over: pending, not a 0', one([], { age: 13 }).pending === 1 && one([], { age: 13 }).n === 0);
ok('acted already but not finished: still pending', one([7], { age: 13 }).pending === 1 && one([7], { age: 13 }).day7 === 0);
ok('day 14: finished', one([], { age: 14 }).n === 1);
ok('outcome not known: missing, never a 0', one(undefined).missing === 1 && one(undefined).n === 0);
ok('data not arriving: missing, whatever has arrived', one([7], { state: 'sync-missing' }).missing === 1 && one([7], { state: 'sync-missing' }).n === 0);
ok('no start day: missing', one([7], { start: null }).missing === 1 && one([7], { start: 'x' }).missing === 1);
const none = x => { const t = T.tally(x, { now: NOW, tz: TZ, on: true }); return t.control.n + t.candidate.n + t.control.pending + t.candidate.pending + t.control.missing + t.candidate.missing === 0; };
ok('no id, or not known to qualify: not in either group', none([{ eligible: true, start: addDays(today, -30), days: [] }, { id: 'm1', start: addDays(today, -30), days: [] }, null]));
ok('switched off: nobody is counted', (t => t.control.n === 0 && t.candidate.n === 0)(T.tally([{ id: 'm1', eligible: true, start: addDays(today, -30), days: [] }], { now: NOW, tz: TZ })));
{
  const start = addDays(today, -30), rows = [], put = (arm, size, hit) => { for (let i = 0, j = 0; i < size; j++) if (T.armFor(`p${j}`, { on: true }) === arm) rows.push({ id: `p${j}`, eligible: true, start, days: i++ < hit ? [addDays(start, 9)] : [addDays(start, 2)], state: 'active-coaching' }); };
  put('control', 400, 160); put('candidate', 400, 200);
  const t = T.tally([...rows, rows[0]], { now: NOW, tz: TZ, on: true });
  ok('a made-up comparison from member rows, a repeated row once', t.control.n === 400 && t.control.day7 === 160 && t.candidate.n === 400 && t.candidate.day7 === 200, t);
  const r = T.report(t, { need: 388 }); ok('…gives the verdict', r.state === 'ready' && r.verdict === 'higher' && Math.abs(r.diff - 0.1) < 1e-9, r);
  const c = cohortReport(rows.filter(m => T.armFor(m.id, { on: true }) === 'control').map(m => ({ ...m, startAt: Date.parse(`${m.start}T08:00:00Z`), route: 'physical', onboarded: true })), { now: NOW, tz: TZ, minCohort: 10 });
  ok('the same week two as the cohort report', c.week2.num === t.control.day7 && c.week2.den === t.control.n, c.week2);
  const young = rows.map(m => ({ ...m, start: addDays(today, -10), days: [] }));
  const y = T.report(T.tally(young, { now: NOW, tz: TZ, on: true }), { need: 388 }); ok('800 people, none finished: collecting', y.state === 'collecting' && y.pending === 800, y);
  const part = T.report(T.tally(rows.map((m, i) => i % 2 ? m : { ...m, days: undefined }), { now: NOW, tz: TZ, on: true }), { need: 388 });
  ok('half the outcomes missing: collecting, and it says how many', part.state === 'collecting' && part.missing === 400, part);
}
ok('the switch is still off', LAUNCH_FLAGS.progressTrial === false && T.armFor('m1') === null && T.homeLine({}, { id: 'm1' }) === null);
ok('no screen or other app file loads it', readdirSync(new URL('../js/', import.meta.url)).filter(f => f.endsWith('.js') && f !== 'progress-trial.js').every(f => !/from '\.\/progress-trial\.js'|import\('\.\/progress-trial\.js/.test(readFileSync(new URL(`../js/${f}`, import.meta.url), 'utf8'))));
console.log(fails ? `audit28-progress-trial: ${fails} of ${n} failed` : `audit28-progress-trial: ${n} checks passed`); process.exit(fails ? 1 : 0);
