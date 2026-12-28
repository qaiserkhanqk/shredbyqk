// 26 Dec 2026: the check-in follows the chosen pace; a chosen rate of gain; own calories and protein; the goal weight
// and the step-up on a second cut. Made-up people only.
import * as N from '../js/nutrition.js';
import { evaluate, applyChoice, aimPct, goalWeightFor } from '../js/adapt.js';
import { breakAdvice, phaseOf } from '../js/phase.js';

let bad = 0; const check = (n, ok, x) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${ok ? '' : ` ${JSON.stringify(x)}`}`); if (!ok) bad++; };
const D = 864e5, now = new Date(2026, 11, 26, 9).getTime();
const P = { sex: 'male', age: 30, heightCm: 178, weightKg: 80, job: 'desk', trainDays: 4, goal: 'muscle' };
/** 21 days of weigh-ins moving pct of body weight a week. */
const series = pct => Array.from({ length: 22 }, (_, i) => ({ at: now - (21 - i) * D, kg: Math.round((80 + 80 * pct / 100 * (i - 21) / 7) * 100) / 100 }));
const ask = (profile, pct, extra = {}) => { const goal = N.effectiveGoal(profile); return evaluate({ weights: series(pct), goal, target: N.targets(profile), adapt: {}, avgSteps: 7000, now, aimPct: aimPct(profile, goal), ...extra }); };
const less = d => d.choices.some(c => c.delta < 0), more = d => d.choices.some(c => c.delta > 0);

/* ---------- pace of loss ---------- */
const lose = o => ({ ...P, dietGoal: 'lose', ...o });
check('aim: chosen pace, none when none', aimPct(lose({ pace: 'relaxed' }), 'lose') === 0.25 && aimPct(lose(), 'lose') === null);
check('aim: a dated goal comes before the pace', Math.abs(aimPct(lose({ pace: 'relaxed', goalPlan: { deficit: 500, perWeekKg: 0.48, targetKg: 75 } }), 'lose') - 0.6) < 1e-9);
{ const d = ask(lose({ pace: 'relaxed' }), -0.8);
  check('Relaxed losing 0.8%: told it is faster than chosen', d.kind === 'ahead' && /faster than/.test(d.message), d);
  check('Relaxed losing 0.8%: never offered less food, may eat more', !less(d) && more(d), d.choices);
  check('Relaxed losing 0.8%: no push to walk more', !d.choices.some(c => c.steps), d.choices); }
{ const d = ask(lose({ pace: 'relaxed' }), -0.3); check('Relaxed on pace: progress, no less food', d.kind === 'progress' && !less(d), d); }
{ const d = ask(lose({ pace: 'faster' }), -0.7); check('Bigger push at 0.7%: progress, not "ahead"', d.kind === 'progress' && !less(d), d); }
{ const d = ask(lose({ pace: 'faster' }), -0.3); check('Bigger push at 0.3%: behind, a small step is offered', d.kind === 'progress' && less(d) && /slower than/.test(d.message), d); }
{ const d = ask(lose({ pace: 'relaxed' }), -1.3); check('over 1% a week still wins', d.kind === 'fast', d.kind); }
{ const a = ask(lose(), -0.8), b = evaluate({ weights: series(-0.8), goal: 'lose', target: N.targets(lose()), adapt: {}, avgSteps: 7000, now });
  check('no pace chosen: exactly as before', a.kind === 'progress' && less(a) && JSON.stringify(a) === JSON.stringify(b), a); }
{ const d = ask(lose({ pace: 'relaxed' }), -0.8, { ramadan: true }); check('Ramadan hold still wins', d.kind === 'ramadan', d.kind); }

/* ---------- rate of gain ---------- */
const gain = o => ({ ...P, dietGoal: 'gain', ...o }), m = N.maintenance(P).tdee, k = p => N.targets(p).kcal;
check('gain: no choice = 10% more, as before', Math.abs(k(gain()) - m * 1.1) <= 10, [k(gain()), m]);
check('gain: slow is less than steady', k(gain({ gainPace: 'slow' })) < k(gain({ gainPace: 'steady' })), [k(gain({ gainPace: 'slow' })), k(gain({ gainPace: 'steady' }))]);
check('gain: 0.25% of 80 kg = 220 kcal over the burn', Math.abs(k(gain({ gainPace: 'slow' })) - m - 220) <= 10);
check('gain: never more than 15% over the burn', k(gain({ gainPace: 'steady', weightKg: 140 })) <= N.maintenance({ ...P, weightKg: 140 }).tdee * 1.15 + 10);
check('gain: under 18 and pregnancy keep the usual amount', k(gain({ gainPace: 'steady', age: 16 })) === k(gain({ age: 16 })) && k(gain({ gainPace: 'steady', sex: 'female', healthFlags: ['pregnant'] })) === k(gain({ sex: 'female', healthFlags: ['pregnant'] })));
check('gain: the choice does nothing on a cut', k(lose({ gainPace: 'steady' })) === k(lose()));
check('gain check-in: slow chosen, 0.5% a week is fast', ask(gain({ gainPace: 'slow' }), 0.5).kind === 'fast' && ask(gain(), 0.5).kind === 'progress');
check('gain check-in: steady chosen, 0.2% a week is slow', ask(gain({ gainPace: 'steady' }), 0.2).kind === 'slow' && ask(gain(), 0.2).kind === 'progress');
check('gain check-in: on the chosen rate', ask(gain({ gainPace: 'slow' }), 0.25).kind === 'progress' && ask(gain({ gainPace: 'steady' }), 0.5).kind === 'progress');

/* ---------- own calories and protein ---------- */
const own = (o, p = {}) => ({ ...P, dietGoal: 'maintain', ...p, ownTargets: o });
{ const t = N.targets(own({ kcal: 2300, protein: 150 })); check('own numbers are used', t.kcal === 2300 && t.protein === 150 && t.own?.kcal && t.own?.protein, t);
  check('carbs and fat follow', Math.abs(t.protein * 4 + t.fat * 9 + t.carbs * 4 - t.kcal) <= 12, t); }
{ const t = N.targets(own({ kcal: 900 })), f = N.targets(own({})).floor; check('own calories never under the floor', t.kcal >= f && t.kcal >= m * 0.7 - 10, [t.kcal, f]); }
check('own calories never over 30% above the burn', k(own({ kcal: 9000 })) <= m * 1.3 + 10);
{ const lo = N.targets(own({ protein: 20 })).protein, hi = N.targets(own({ protein: 400 })).protein; check('own protein stays at 1.4 to 2.2 g per kg', lo === 112 && hi === 176, [lo, hi]); }
{ const t = N.targets(own({ protein: 120 }, { dietStyle: 'protein' })); check('a diet style does not change own protein', t.protein === 120, t.protein); }
check('blank own numbers change nothing', JSON.stringify(N.targets(own({}))) === JSON.stringify(N.targets({ ...P, dietGoal: 'maintain' })));
for (const [n, p] of [['under 18', { age: 16 }], ['pregnancy', { sex: 'female', healthFlags: ['pregnant'] }], ['breastfeeding', { sex: 'female', healthFlags: ['breastfeeding'] }],
  ['recovering after a birth', { sex: 'female', lifeStageFrom: { cycle: { postpartum: true } } }], ['paused cut', { stageCut: { paused: true } }], ['underweight', { weightKg: 55 }], ['kidney disease', { healthFlags: ['kidney'] }],
  ['insulin', { healthFlags: ['hypoMeds'] }]]) {
  for (const g of ['lose', 'maintain', 'gain']) {
    const base = { ...P, dietGoal: g, ...p }, a = N.targets({ ...base, ownTargets: { kcal: 1700, protein: 170 } }), b = N.targets(base);
    check(`${n}, ${g}: own numbers are not used`, a.kcal === b.kcal && a.protein === b.protein && !!a.ownHeld && !a.own, [a.kcal, b.kcal, a.protein, b.protein, a.ownHeld]); } }
{ const p = own({ kcal: 2300 }), adapt = {}, d = ask(p, 0.45); check('own calories: a check-in still offers', d.choices.length > 1, d);
  applyChoice({ profile: p, adapt, decision: d, choiceId: 'keep', now }); check('own calories: "keep" changes nothing', k(p) === 2300 && p.ownTargets.kcal === 2300);
  const c = d.choices.find(x => x.delta); applyChoice({ profile: p, adapt, decision: d, choiceId: c.id, now }); check('own calories: only a tapped change moves them', k(p) === 2300 + c.delta, [k(p), c]); }
{ const p = own({ kcal: 2600 }, { dietGoal: 'gain' }); applyChoice({ profile: p, adapt: {}, decision: { kind: 'gain-review', choices: [{ id: 'hold', toMaintenance: true }] }, choiceId: 'hold', now });
  check('hold this weight: back to the everyday amount', !p.ownTargets?.kcal && Math.abs(k(p) - m) <= 10, [k(p), m]); }

/* ---------- goal weight, second cut, step-up ---------- */
check('goal weight: dated plan, then the profile goal', goalWeightFor({ goalPlan: { targetKg: 74 }, goalKg: 70, goal: 'lose' }, 'lose') === 74 && goalWeightFor({ goalKg: 70, goal: 'lose' }, 'lose') === 70 && goalWeightFor({}, 'lose') === null);
check('goal weight: a loss target is never read as a gain target', goalWeightFor({ goalPlan: { targetKg: 74 }, goalKg: 74, goal: 'lose' }, 'gain') === null && goalWeightFor({ goalKg: 90, goal: 'gain' }, 'gain') === 90);
{ const p = lose(), o = { weights: series(-0.5), goal: 'lose', target: N.targets(p), now, goalKg: 82 }, adapt = { stepUp: { since: now - 200 * D, done: now - 150 * D } }, d = evaluate({ ...o, adapt });
  check('a second cut reaches its goal: the step-up is offered again', d.kind === 'goal-reached', d.kind);
  if (d.choices.some(c => c.stepUp)) applyChoice({ profile: p, adapt, decision: d, choiceId: 'stepup', now }); check('and starts fresh', adapt.stepUp.since === now && !adapt.stepUp.done, adapt.stepUp); }
check('no diet break is offered while calories are stepping up', breakAdvice({ profile: lose(), adapt: { cutStart: now - 40 * 7 * D, stepUp: { since: now - 7 * D } }, weights: series(-0.1), signals: {}, trendPct: -0.1, now }).due === false
  && breakAdvice({ profile: lose(), adapt: { cutStart: now - 40 * 7 * D }, weights: series(-0.1), signals: {}, trendPct: -0.1, now }).due === true);
check('the phase says stepping up', phaseOf(lose(), { stepUp: { since: now } }, [], now).id === 'reverse' && phaseOf(lose(), { stepUp: { since: now, done: now } }, [], now).id === 'cut');
console.log(bad ? `${bad} FAILED` : 'all passed'); process.exit(bad ? 1 : 0);
