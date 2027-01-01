// The hip and knee arthritis safety check asked "Are you under 45?" of members whose age the app already has (31 Dec 2026).
import assert from 'node:assert'; import fs from 'node:fs';
import { COND, safetyQuestions, safetyResult } from '../js/rehab.js';
const qs = safetyQuestions(COND.hipOA), i = qs.findIndex(q => /under 45/.test(q.q)), q = qs[i];
assert(q?.known, 'the arthritis age question can be answered from the profile');
assert.equal(q.known({ age: 52 }), false); assert.equal(q.known({ age: '30' }), true); assert.equal(q.known({ age: 45 }), false);
for (const p of [undefined, {}, { age: null }, { age: '' }, { age: 'old' }, { age: 0 }, { age: 200 }, { ageBand: '18+' }]) assert.equal(q.known(p), undefined, 'not known: asked');
const ans = Object.fromEntries(qs.map((x, k) => [k, k === i ? q.known({ age: 30 }) : false]));
assert.equal(safetyResult(qs, ans, { diagnosed: false }).level, 'assess', 'a 30-year-old is still sent to be assessed');
const app = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
// 31 Dec 2026, second pass: the saved age goes out of date and could be wrong, so it is counted forward and shown.
const YEAR = 365.2425 * 864e5, now = Date.now();
assert.equal(q.known({ age: 44, ageSetAt: now - 1.1 * YEAR }), false, '44 a year ago is 45 now');
assert.equal(q.known({ age: 43, ageSetAt: now - 1.1 * YEAR }), true, '43 a year ago is still under 45');
const open = app.slice(app.indexOf('function openSafety('), app.indexOf('function showStop('));
assert.match(open, /Your age: <b>\$\{ageNow\(S\.profile\)\}<\/b>/, 'the age being used is on the screen');
assert.match(open, /id="flagAgeChange"/, 'and can be changed there');
assert.match(open, /delete ans\[ki\]/, 'pressing Change takes the old answer away, so Continue waits');
assert.match(open, /ageBandGate\('u13'/, 'an age under 13 stops');
assert.match(open, /q: `Your age: \$\{ageNow\(S\.profile\)\}\.`/, 'the stop screen lists the line they saw, not a question they did not');
assert.equal(qs.filter(x => x.known && !x.fact).length, 0, 'no warning sign is ever answered for the member');
console.log('rehab-known-age: all pass');
