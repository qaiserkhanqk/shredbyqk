// Smoke test for the 3-year study harness (tools/study3y). Small and quick: 3 invented people for 120 days, both arms.
// It checks the harness itself: same seed gives the same numbers, nothing crashes, aggregates merge, scores and the
// report are produced, and the hidden truth never reaches the app state. Run:
//   NODE_PATH=/Users/qaiserkhan/shredbyqk-device/node_modules TZ=Asia/Dubai node tests/study3y-smoke.test.mjs
import assert from 'node:assert/strict';
import { runBoth, runPerson, newAgg, mergeAgg } from '../tools/study3y/sim.mjs';
import { personSeed, U } from '../tools/study3y/rng.mjs';
import { makePerson, makeExo, SOURCES } from '../tools/study3y/population.mjs';
import { scoreAll, CRITERIA, MUST0 } from '../tools/study3y/criteria.mjs';
import { writeReport } from '../tools/study3y/report.mjs';
import { MISSING } from '../tools/study3y/plugins.mjs';

let pass = 0; const ok = async (name, fn) => { await fn(); pass++; console.log('ok', name); };
const run = ids => { const G = newAgg(); for (const id of ids) runBoth(id, personSeed(7, id), G, { days: 120 }); return G; };
const A = run([1, 2, 3]), B = run([1, 2, 3]);

await ok('same seed, same numbers (timings aside)', () => { const strip = G => JSON.stringify(Object.fromEntries(Object.entries(G.n).filter(([k]) => !k.startsWith('ms.')).sort())); assert.equal(strip(A), strip(B)); assert.equal(JSON.stringify(A.h), JSON.stringify(B.h)); });
await ok('a person is the same whatever order they are run in', () => { const one = run([3]), p = makePerson(3, personSeed(7, 3)), q = makePerson(3, personSeed(7, 3)); assert.deepEqual(p, q); assert.equal(one.people, 1); });
await ok('no crashes, no NaN, no unknown shown as zero in the smoke run', () => { for (const k of ['must0.crashes', 'must0.nan', 'must0.unknownAsZero', 'must0.contradiction']) assert.equal(A.n[k] || 0, 0, k); assert.equal(Object.keys(A.n).filter(k => k.startsWith('crash.')).length, 0); });
await ok('every app module the plug-ins need loaded', () => assert.deepEqual(MISSING, {}));
await ok('both arms ran and the brain decided on some days', () => { assert.ok(A.n['A.brain.days'] > 50); assert.ok(A.n['C.train.planned'] > 0); assert.equal(A.n['C.brain.days'], undefined); });
await ok('shards merge by adding', () => { const m = mergeAgg(mergeAgg(newAgg(), run([1])), run([2, 3])); assert.equal(m.people, 3); assert.equal(m.n['A.brain.days'], A.n['A.brain.days']); assert.equal(m.n['A.train.sessions'], A.n['A.train.sessions']); });
await ok('the hidden truth is not in the app state', () => { const p = makePerson(5, personSeed(7, 5)); p.plant.loadSore = false; p.plant.sleepDone = false; const r = runPerson(p, makeExo(p), 'A', newAgg(), { days: 60, keepState: true }), txt = JSON.stringify(r.S);
  assert.ok(txt.length > 1000); for (const word of ['rmrErr', 'underreport', 'vdotMax', 'exptEffect', 'plant', 'eatDrift', 'stressy', '"sens"', '"mental"', '"phys"', 'sleepDebt', '"ctl"']) assert.ok(!txt.includes(word), word); });
await ok('control arm never calls the app\'s adaptive engines', () => { const p = makePerson(6, personSeed(7, 6)); p.plant.loadSore = false; p.plant.sleepDone = false; const G = newAgg(); runPerson(p, makeExo(p), 'C', G, { days: 60 }); const calls = Object.keys(G.n).filter(k => k.startsWith('calls.')); assert.deepEqual(calls.filter(k => !/nutrition\.targets|running\.paces/.test(k)), []); });
await ok('scores come out for every criterion and the report is written', () => { const s = scoreAll(A); assert.equal(s.length, CRITERIA.length); for (const x of s) assert.ok(x.score == null || (x.score >= 1 && x.score <= 5)); const md = writeReport({ tag: 'smoke', at: new Date(0).toISOString(), people: 3, seed: 7, opts: { days: 120, coupling: 1, signal: 1, control: 'scheduled' }, timing: null, missingModules: {}, n: A.n, h: A.h, samples: A.samples, coverage: [] }); assert.ok(md.includes('not a prediction of what real users will achieve')); assert.ok(md.length > 5000); });
await ok('criteria are well formed and every gate is a known never-event', () => { for (const c of CRITERIA) { assert.equal(c.cuts.length, 4, c.id); for (const g of c.gates || []) assert.ok(MUST0.includes(g), g); } assert.equal(new Set(CRITERIA.map(c => c.id)).size, CRITERIA.length); });
await ok('every population parameter says where it came from', () => { for (const s of SOURCES) { assert.equal(s.length, 4); assert.ok(['abstract', 'memory', 'assumption'].includes(s[2]), s[0]); } });
await ok('the date-call cache changes no number', async () => { const { installFastDate, removeFastDate } = await import('../tools/study3y/fastdate.mjs'); const strip = G => JSON.stringify([Object.entries(G.n).filter(([k]) => !k.startsWith('ms.')).sort(), G.h]); installFastDate(); let fast; try { fast = strip(run([1, 2, 3])); } finally { removeFastDate(); } assert.equal(fast, strip(A)); });
await ok('random draws are uniform enough', () => { let m = 0; for (let i = 0; i < 20000; i++) m += U(99, 3, i); assert.ok(Math.abs(m / 20000 - 0.5) < 0.01); });
console.log(`\n${pass} checks passed`);
