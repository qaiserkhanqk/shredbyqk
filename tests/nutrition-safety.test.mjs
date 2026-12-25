// Calorie safety fixes from the accuracy audit (docs/ACCURACY-AUDIT.md, 2026-12-03). Run: node tests/nutrition-safety.test.mjs
import * as N from '../js/nutrition.js';
import { applyChoice } from '../js/adapt.js';
let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + d : ''}`); };
const man = () => ({ sex: 'male', age: 32, weightKg: 90, heightCm: 180, job: 'desk', trainDays: 3, dietGoal: 'lose' });
const choose = (p, delta) => applyChoice({ profile: p, adapt: {}, decision: { kind: 'test', choices: [{ id: 'x', delta }] }, choiceId: 'x', weight: p.weightKg });

// 1. Diet break: +100 means +100, and the cut is still a cut afterwards.
{
  const p = man(); p.dietBreak = { until: Date.now() + 7 * 864e5 };
  const before = N.targets(p).kcal; choose(p, 100); const after = N.targets(p).kcal;
  check('diet break: +100 kcal moves the target by about 100', Math.abs(after - before - 100) <= 10, `${before} → ${after}`);
  delete p.dietBreak; const cut = N.targets(p), m = N.maintenance(p);
  check('after the break the cut is below maintenance again', cut.kcal < m.tdee - 300, `cut ${cut.kcal}, maintenance ${Math.round(m.tdee)}`);
}
// 2. Dated goal plan: −100 means −100.
{
  const p = man(); p.goalPlan = { deficit: 500 };
  const before = N.targets(p).kcal; choose(p, -100); const after = N.targets(p).kcal;
  check('goal plan: −100 kcal moves the target by about 100', Math.abs(before - after - 100) <= 10, `${before} → ${after}`);
}
// 3. Plain cut, no break: unchanged behaviour.
{
  const p = man(); const before = N.targets(p).kcal; choose(p, -150); const after = N.targets(p).kcal;
  check('plain cut: −150 kcal moves the target by about 150', Math.abs(before - after - 150) <= 10, `${before} → ${after}`);
}
// 4. No deficit for under 18s, underweight people, or in pregnancy and breastfeeding.
{
  const teen = { sex: 'female', age: 15, weightKg: 52, heightCm: 160, job: 'desk', trainDays: 2, dietGoal: 'lose' };
  const t = N.targets(teen), m = N.maintenance(teen);
  check('15-year-old choosing "lose" eats at maintenance', Math.abs(t.kcal - m.tdee) <= 10 && t.held === 'under18', JSON.stringify(t));
  check('…and the reason is shown in plain words', /still growing/.test(t.heldWhy || ''));
  const thin = { sex: 'female', age: 25, weightKg: 45, heightCm: 165, job: 'desk', trainDays: 2, dietGoal: 'lose' };
  const u = N.targets(thin);
  check('BMI 16.5 choosing "lose" gets no cut', u.held === 'underweight' && Math.abs(u.kcal - N.maintenance(thin).tdee) <= 10, JSON.stringify(u));
  const preg = { sex: 'female', age: 30, weightKg: 70, heightCm: 165, job: 'desk', trainDays: 2, dietGoal: 'lose', healthFlags: ['pregnant'] };
  const pr = N.targets(preg);
  check('pregnant or breastfeeding: no cut', pr.held === 'pregnant' && Math.abs(pr.kcal - N.maintenance(preg).tdee) <= 10, JSON.stringify(pr));
  preg.kcalAdjust = -400;
  check('a negative check-in adjustment cannot bring a cut back', N.targets(preg).kcal >= Math.round(N.maintenance(preg).tdee / 10) * 10 - 10);
  check('effectiveGoal reports maintain for these', N.effectiveGoal(teen) === 'maintain' && N.effectiveGoal(thin) === 'maintain' && N.effectiveGoal(preg) === 'maintain');
}
// 5. Adults who are fine still get their cut; gain and maintain are untouched.
{
  const p = man(); const t = N.targets(p);
  check('healthy adult still gets a cut', !t.held && t.kcal < N.maintenance(p).tdee - 300, JSON.stringify(t));
  const teenGain = { sex: 'male', age: 16, weightKg: 60, heightCm: 175, job: 'desk', trainDays: 4, dietGoal: 'gain' };
  check('a teenager gaining is not affected', !N.targets(teenGain).held && N.targets(teenGain).kcal > N.maintenance(teenGain).tdee);
}
// 6. Kidney disease: no high-protein target.
{
  const p = man(); p.healthFlags = ['kidney'];
  const t = N.targets(p);
  // 25 Dec 2026 (Digital Twin brief 07.04): this used to expect an automatic 0.8 g/kg. The target is withheld instead:
  // not the training figure of 2.0 g/kg and not a lower one put in its place.
  check('kidney disease: no protein target at all, not 2.0 g/kg and not an automatic 0.8', t.protein === null && t.proteinHeld === 'declared' && t.kcal > 0, `protein ${t.protein}`);
}
// 6. Six-month simulation (tools/simulate-6mo.mjs, 2026-12-03): the "no deficit" groups must never be taken under
// maintenance by check-ins, whatever goal they picked. A 15-year-old bulking whose weight "drifts up", or a pregnant woman
// on "maintain" whose weight rises, was offered "eat 100 kcal less" every fortnight until they sat below maintenance.
{
  const teen = { sex: 'male', age: 15, weightKg: 62, heightCm: 172, job: 'desk', trainDays: 4, dietGoal: 'gain' };
  for (let k = 0; k < 4; k++) choose(teen, -100);
  const t = N.targets(teen), m = N.maintenance(teen);
  check('under-18 on "gain": check-ins never take calories under maintenance', t.kcal >= Math.round(m.tdee / 10) * 10, `${t.kcal} vs maintenance ${Math.round(m.tdee)}`);
  check('under-18: the check-in floor is maintenance, so "eat less" is not offered below it', t.floor >= Math.round(m.tdee / 10) * 10 - 10, `floor ${t.floor}`);
  const preg = { sex: 'female', age: 30, weightKg: 70, heightCm: 162, job: 'desk', trainDays: 2, dietGoal: 'maintain', healthFlags: ['pregnant'] };
  choose(preg, -100); choose(preg, -100);
  check('pregnant on "maintain": no cut below maintenance', N.targets(preg).kcal >= Math.round(N.maintenance(preg).tdee / 10) * 10, `${N.targets(preg).kcal}`);
  const adult = { ...man(), dietGoal: 'maintain' }; choose(adult, -100);
  check('an adult on "maintain" can still eat 100 less', N.targets(adult).kcal < Math.round(N.maintenance(adult).tdee / 10) * 10 - 50, `${N.targets(adult).kcal}`);
}
// 7. 800,000-person run (2026-12-03): a diet break keeps the kcal set when it started. One woman became underweight
// during her break, so her floor rose to maintenance (1,590) while the break still served 1,550. A break never goes
// under the floor.
{
  const now = Date.now(), w = { sex: 'female', age: 24, weightKg: 47, heightCm: 165, job: 'desk', trainDays: 3, dietGoal: 'lose', kcalAdjust: -43,
    dietBreak: { start: now - 3 * 864e5, end: now + 4 * 864e5, kcal: 1300, cutKcal: 1200 } };
  const t = N.targets(w);
  check('a diet break never serves fewer calories than the floor', t.kcal >= t.floor, `${t.kcal} vs floor ${t.floor}`);
  check('the break is still a break (onBreak), just lifted to the floor', t.onBreak === true, JSON.stringify(t));
  const ok = { ...man(), dietBreak: { start: now - 864e5, end: now + 6 * 864e5, kcal: 2600 } };
  check('an ordinary break keeps its own number', N.targets(ok).kcal === 2600, `${N.targets(ok).kcal}`);
}
console.log(fails ? `${fails} FAILED` : 'nutrition-safety: all pass'); if (fails) process.exit(1);
