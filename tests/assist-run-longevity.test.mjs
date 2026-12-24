// 24 Dec 2026 (integration review): Muhammad answers about running and the Longevity results from the member's records.
import { assistIntent, answer } from '../js/assist.js';
import { LANGS } from '../js/assist-i18n.js';
import fs from 'node:fs';
let fail = 0; const check = (n, c, d = '') => { console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${c ? '' : '  — ' + JSON.stringify(d)}`); if (!c) fail++; };
for (const q of ['what is my run today', 'do i have a run today', 'how far did i run this week', "today's run", 'my running plan', 'my paces'])
  check(`"${q}" is a run question`, assistIntent(q) === 'run', assistIntent(q));
for (const q of ['what is my fitness age', 'my biological age', 'how is my metabolic health', 'recovery health'])
  check(`"${q}" is a Longevity question`, assistIntent(q) === 'longevity', assistIntent(q));
for (const q of ['add 2 roti', 'what is my workout today', 'i ran out of milk', 'prayer times'])
  check(`"${q}" is not taken by the new intents`, !['run', 'longevity'].includes(assistIntent(q)), assistIntent(q));

const run = { plan: true, today: [{ title: 'Easy 5 km', done: false }], week: { runs: 2, km: 8.2 } };
check('run today and the week so far', answer('run', { run }).reply === "Today's run: Easy 5 km. This week so far: 2 runs, 8.2 km.", answer('run', { run }).reply);
check('run already done', /Today's run is done: Easy 5 km\./.test(answer('run', { run: { ...run, today: [{ title: 'Easy 5 km', done: true }] } }).reply));
check('no run today', /^No run is planned today\./.test(answer('run', { run: { ...run, today: [] } }).reply));
check('no running plan', /no running plan yet/.test(answer('run', { run: { plan: false } }).reply) && /no running plan yet/.test(answer('run', {}).reply));
check('a hold is said first, no run is offered', !/Easy 5 km/.test(answer('run', { run, health: { today: { hold: true } } }).reply));

const lg = { ready: ['Fitness Age'], missing: ['Biological Age', 'Metabolic Health'], held: false };
const a = answer('longevity', { longevity: lg }).reply;
check('Longevity: what is ready and what needs entries', a === 'Ready to view in Longevity: Fitness Age. Still needs entries: Biological Age, Metabolic Health.', a);
check('Longevity: no number is ever said', !/\d/.test(a) && !/\d/.test(answer('longevity', { longevity: { ...lg, held: true } }).reply));
check('Longevity: held results say so and name nothing', /needs attention first/.test(answer('longevity', { longevity: { ...lg, held: true } }).reply) && !/Fitness Age/.test(answer('longevity', { longevity: { ...lg, held: true } }).reply));
check('Longevity: nothing yet', /need a few entries first/.test(answer('longevity', {}).reply));
for (const L of LANGS) check(`both answers exist in ${L}`, answer('run', { run }, L).reply.length > 8 && answer('longevity', { longevity: lg }, L).reply.length > 8);
const app = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
check('the phone builds both facts for Muhammad', /run: \(\(\) => \{ try \{ if \(!S\.run\?\.plan\)/.test(app) && /longevity: \(\(\) => \{ try \{ const m = lgModel\(/.test(app));
console.log(fail ? `${fail} FAILED` : 'assist-run-longevity: all pass'); process.exit(fail ? 1 : 0);
