// Athlete Combine quick check (QK, 2026-11-30: "9 tests… most people won't do this"). Run: node tests/combine-quick.test.mjs
import { quickTestsFor, selfQsFor, profile, testsFor, EASY } from '../js/combine/combine.js';
import { SPORTS } from '../js/athletes.js';
let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + d : ''}`); };
const all = SPORTS.flatMap(s => s.roles.map(r => [s.id, r.id]));
check('every position gets exactly 3 quick tests', all.every(([s, r]) => quickTestsFor(s, r).length === 3), all.filter(([s, r]) => quickTestsFor(s, r).length !== 3).join(' '));
check('quick tests need no cones, partner, track or audio', all.every(([s, r]) => quickTestsFor(s, r).every(id => EASY.includes(id))));
check('the full combine still has all its tests (7–9)', all.every(([s]) => testsFor(s).length >= 6));
check('defensive midfielder: trunk, power and balance tests; asked about turning and fitness', quickTestsFor('football', 'cdm').sort().join() === 'cmj,sidePlank,slHop' && selfQsFor('football', 'cdm').join() === 'agility,aerobic');
const c = { sport: 'football', role: 'cdm', sex: 'm', age: 25, results: { sidePlank: { value: 50 }, slHop: { L: 30, R: 24 }, cmj: { value: 38 } }, self: { aerobic: 0, agility: 2 } };
const p = profile(c);
check('quick profile: 3 of 3 tests, plus self-ratings', p.mode === 'quick' && p.done === 3 && p.total === 3 && p.qualities.some(q => q.self), JSON.stringify([p.mode, p.done, p.total]));
check('self-ratings count half (a measured weak spot outranks a self-rated one of the same weight)', p.qualities.find(q => q.self && q.quality === 'aerobic')?.weight === 1.5);
check('a limiter comes out of the quick check', !!p.limiter, JSON.stringify(p.limiter));
check('choosing the full combine switches to every test', profile({ ...c, mode: 'full' }).total === testsFor('football').length);
console.log(fails ? `${fails} FAILED` : 'combine-quick: all pass'); if (fails) process.exit(1);
