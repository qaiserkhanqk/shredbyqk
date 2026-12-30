// Set techniques (js/techniques.js): who gets them, when, and the limits. 29 Dec 2026.
import assert from 'node:assert/strict';
import { LIB } from '../js/library.js';
import { PROGRAMS } from '../js/programs.js';
import { heavyCompound } from '../js/worklog.js';
import { weekTechniques, withTechniques, usesTechniques, TECH, LIMITS } from '../js/techniques.js';
let n = 0; const ok = (name, f) => { f(); n++; console.log('ok', name); };
const defs = PROGRAMS.filter(usesTechniques), all = [];
for (const d of defs) for (const block of [1, 2, 3, 4, 5, 6]) for (const week of [1, 2, 3, 4]) all.push([d, block, week]);
const run = (d, block, week, o = {}) => weekTechniques(d, d.plan, { lib: LIB, block, week, ...o });
const hard = maps => maps.flatMap(m => Object.entries(m)).filter(([, t]) => TECH[t].hard);

ok('muscle plans use them; strength, sport and fat-loss plans do not', () => {
  assert.ok(defs.some(d => d.id === 'hypertrophyLab') && defs.some(d => d.id === 'elitePhysique'));
  for (const d of PROGRAMS.filter(p => /^(Powerlifting|Olympic|Fat loss)/.test(p.goal))) assert.ok(!usesTechniques(d), d.id);
});
ok('limits hold on every plan, month and week', () => {
  for (const [d, b, w] of all) {
    const maps = run(d, b, w), h = hard(maps), muscles = {};
    assert.ok(h.length <= LIMITS.week, `${d.id} week total`);
    maps.forEach(m => assert.ok(hard([m]).length <= LIMITS.day, `${d.id} day`));
    h.forEach(([id]) => { const m = LIB[id].muscles[0]; muscles[m] = (muscles[m] || 0) + 1; });
    assert.ok(Object.values(muscles).every(x => x <= LIMITS.muscle), `${d.id} muscle`);
  }
});
ok('no hard set on a heavy free-bar lift', () => { for (const [d, b, w] of all) for (const [id] of hard(run(d, b, w))) assert.ok(!heavyCompound(LIB[id]), id); });
ok('no hard set in week 1, and nothing at all in the lighter week', () => {
  for (const [d, b, w] of all) { if (w === 1) assert.equal(hard(run(d, b, w)).length, 0); if (w === 4) assert.ok(run(d, b, w).every(m => !Object.keys(m).length)); }
});
ok('drop sets do appear in month 3 and rest-pause in month 2', () => {
  const d = defs.find(x => x.id === 'hypertrophyLab');
  assert.ok(hard(run(d, 3, 3)).some(([, t]) => t === 'drop')); assert.ok(hard(run(d, 2, 3)).some(([, t]) => t === 'restPause'));
  assert.ok(hard(run(d, 3, 3)).length > hard(run(d, 3, 2)).length);
});
for (const k of ['beginner', 'minor', 'pregnant', 'bp', 'limited', 'ageUnknown']) ok(`${k}: control work only`, () => {
  for (const [d, b, w] of all) for (const t of run(d, b, w, { who: { [k]: true } }).flatMap(m => Object.values(m))) assert.ok(['tempo', 'pause'].includes(t), t);
});
for (const k of ['pain', 'rehab', 'hold']) ok(`${k}: nothing`, () => { for (const [d, b, w] of all) assert.ok(run(d, b, w, { who: { [k]: true } }).every(m => !Object.keys(m).length)); });
ok('losing fat: one a session at most', () => { for (const [d, b, w] of all) run(d, b, w, { cutting: true }).forEach(m => assert.ok(hard([m]).length <= 1)); });
ok('at home the weight never has to change', () => { for (const [d, b, w] of all) assert.ok(!hard(run(d, b, w, { home: true })).some(([, t]) => t === 'drop')); });
ok('a drop set replaces a set, never below two', () => {
  assert.deepEqual(withTechniques([['cableCurl', 3, '12-15', 45]], { cableCurl: 'drop' }), [['cableCurl', 2, '12-15', 45]]);
  assert.deepEqual(withTechniques([['cableCurl', 2, '12-15', 45]], { cableCurl: 'drop' }), [['cableCurl', 2, '12-15', 45]]);
});
ok('a pair made by a time limit keeps its sets', () => { const it = ['cableCurl', 3, '12-15', 45, '', 'A']; assert.deepEqual(withTechniques([it], { cableCurl: 'drop' }), [it]); });
ok('strength plans get the fast-lift cue only, and not for anyone held back', () => {
  for (const d of PROGRAMS.filter(p => /^(Powerlifting|Strength)/.test(p.goal))) { assert.ok(run(d, 3, 3).flatMap(m => Object.values(m)).every(t => t === 'fast')); assert.ok(run(d, 3, 3, { who: { beginner: true } }).every(m => !Object.keys(m).length)); }
  assert.ok(Object.values(run(PROGRAMS.find(p => p.id === 'platformPrep'), 1, 1)[0]).includes('fast'));
});
ok('wording never promises more growth', () => { for (const t of Object.values(TECH)) assert.ok(!/grow|muscle|faster|better|burn/i.test(t.text), t.text); });
console.log(`${n} checks passed`);
