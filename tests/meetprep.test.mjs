// The weeks before a powerlifting meet (js/meetprep.js). 29 Dec 2026.
import assert from 'node:assert/strict';
import { LIB } from '../js/library.js';
import { PROGRAMS } from '../js/programs.js';
import { nextFor } from '../js/progression.js';
import { scheme } from '../js/programs.js';
import * as M from '../js/meetprep.js';
const programById = id => PROGRAMS.find(p => p.id === id);
let n = 0; const ok = (name, f) => { f(); n++; console.log('ok', name); };
const now = new Date(2026, 11, 29, 10).getTime(), at = d => new Date(2026, 11, 29 + d, 12).getTime();
const pl = programById('platformPrep'), mid = programById('bigThreeBuilder');
const sets = (plan, id) => plan.flatMap(d => d.items).filter(x => x[0] === id).reduce((a, x) => a + x[1], 0);
ok('no date, too far away or long past: the plan is untouched', () => { for (const m of [null, undefined, at(16 * 7), at(-8)]) assert.equal(M.meetWeek(m, now), null); assert.equal(M.meetPlan(pl.plan, null), pl.plan); });
ok('blocks come in order: build, strength, peak, taper, meet', () => {
  const seq = []; for (let w = 15; w >= 0; w--) { const b = M.WEEKS[w].block; if (b !== 'easy' && seq.at(-1) !== b) seq.push(b); }
  assert.deepEqual(seq, ['build', 'strength', 'peak', 'taper', 'meet']);
});
ok('most sets fall 5 to 9 weeks out; the taper at least halves them', () => {
  const t = M.WEEKS.map(w => w.sets.reduce((a, b) => a + b)); const top = Math.max(...t);
  t.forEach((x, w) => { if (x === top) assert.ok(w >= 5 && w <= 9, `week ${w}`); }); assert.ok(t[1] <= top * 0.59);
});
ok('no more than 6 weeks without an easy one', () => { let run = 0; for (let w = 15; w >= 1; w--) { run = M.WEEKS[w].block === 'easy' ? 0 : run + 1; assert.ok(run <= 6, `week ${w}`); } });
ok('heavy singles stop 7 days out and never pass 92.5%', () => { M.WEEKS.forEach((w, i) => { if (w.single) assert.ok(i >= 1 && w.single <= 0.925); assert.ok(w.pct <= 0.9); }); });
ok('every week: same number of sessions, real exercises, weekly sets as the table says', () => {
  for (const def of [pl, mid]) for (let d = -7; d < 112; d++) {
    const row = M.meetWeek(at(d), now), plan = M.meetPlan(def.plan, row, { level: def.level });
    assert.equal(plan.length, def.plan.length); plan.forEach(x => { assert.ok(x.items.length, `${def.id} ${d}`); x.items.forEach(i => { assert.ok(LIB[i[0]], i[0]); assert.ok(i[1] >= 1); }); });
    if (def === pl && !['meet'].includes(row.block)) M.LIFTS.forEach((l, i) => assert.equal(sets(plan, l), Math.max(row.sets[i], def.plan.flatMap(x => x.items).filter(x => x[0] === l).length), `${l} ${d}`));
  }
});
ok('meet week: deadlift, then squat and bench, then no lifting for the last 2 days', () => {
  const ids = d => M.meetPlan(pl.plan, M.meetWeek(at(d), now))[0].items.map(x => x[0]);
  assert.deepEqual(ids(6), ['deadlift']); assert.deepEqual(ids(4), ['squat', 'benchPress']); for (const d of [2, 1, 0]) assert.deepEqual(ids(d), ['walk']);
});
ok('the app really uses the % in every week (a rep range would skip it)', () => {
  const past = [1, 4, 8].map(d => ({ ex: 'squat', at: now - d * 864e5, kg: 140, reps: 5, rir: 2, target: 5, planSets: 1 }));
  for (const row of M.WEEKS) { const r = nextFor(LIB.squat, past, { scheme: scheme(row.sets[0], row.reps), pct: row.pct, now }); assert.equal(r.action, 'pct', row.name + row.reps); assert.ok(r.kg <= 175 * row.pct + 0.01, `${row.pct} ${r.kg}`); }
});
ok('who may not peak', () => {
  assert.ok(M.canPeak(pl, {})); for (const k of ['beginner', 'minor', 'ageUnknown', 'pregnant', 'bp', 'pain', 'rehab', 'limited']) assert.ok(!M.canPeak(pl, { [k]: true }), k);
  assert.ok(!M.canPeak(programById('firstThreeLifts'), {})); for (const p of PROGRAMS.filter(p => !/^Powerlifting/.test(p.goal))) assert.ok(!M.canPeak(p, {}), p.id);
});
ok('meet week never repeats a last session', () => {
  const ids = (d, done) => M.meetPlan(pl.plan, M.meetWeek(at(d), now), { done })[0].items.map(x => x[0]);
  assert.deepEqual(ids(5, ['deadlift']), ['walk']); assert.deepEqual(ids(3, ['deadlift', 'squat', 'benchPress']), ['walk']); assert.deepEqual(ids(4, ['deadlift']), ['squat', 'benchPress']);
});
ok('no recent heavy work: 75% at most and no single', () => {
  const D = 864e5, s = (d, kg) => [{ at: now - d * D, kg, reps: 3 }];
  assert.ok(M.heavyLately([s(3, 160), s(10, 155)], 200, now)); assert.ok(!M.heavyLately([s(3, 160)], 200, now)); assert.ok(!M.heavyLately([s(60, 160), s(70, 160)], 200, now));
  for (let w = 1; w <= 5; w++) { const r = M.easeIn(M.meetWeek(at(w * 7), now)); assert.ok(r.pct <= 0.75 && !r.single); }
});
ok('16 weeks logged exactly as shown, no effort answers: the weights hold up', () => {
  const D = 864e5, start = now - 115 * D, meet = start + 114 * D, log = [0, 3].flatMap(d => [0, 1, 2].map(i => ({ ex: 'squat', at: start - (4 - d) * D + i, kg: 170, reps: 5, target: 5, planSets: 3 })));
  const seen = {};
  for (let d = 0; d < 112; d += 3) { const t = start + d * D, row = M.meetWeek(meet, t); if (!row || row.block === 'meet') continue;
    const r = nextFor(LIB.squat, log, { scheme: scheme(4, row.reps), pct: row.pct, now: t }); seen[row.weeks] = r.kg;
    for (let i = 0; i < 4; i++) log.push({ ex: 'squat', at: t + i, kg: r.kg, reps: +row.reps, target: +row.reps, planSets: 4, rir: 2.5 }); }
  assert.ok(seen[8] >= 150, `week 8: ${seen[8]}`); assert.ok(seen[3] >= 160 && seen[3] <= 185, `week 3: ${seen[3]}`);
});
ok('attempts rise and the opener is 90 to 92%', () => { for (const m of [100, 140, 182.5, 250]) { const a = M.attempts(m); assert.ok(a.first < a.second && a.second < a.third && a.third <= m); assert.ok(a.first / m > 0.885 && a.first / m <= 0.92); } assert.equal(M.attempts(0), null); });
ok('a clock change does not move the meet', () => { const meet = new Date(2027, 2, 30, 12).getTime(); for (let d = 0; d < 60; d++) assert.equal(M.daysTo(meet, new Date(2027, 2, 30 - d, 23, 30).getTime()), d); });
console.log(`${n} checks passed`);
