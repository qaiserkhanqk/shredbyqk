// Pace, bigger-meal days, patterns, "what your week was made of", the step-up after the goal and pre-period
// weigh-ins (QK, 2026-12-05). Run: node tests/foodweek.test.mjs
import * as W from '../js/foodweek.js';
import * as P from '../js/foodplus.js';
import * as N from '../js/nutrition.js';
import { evaluate, applyChoice, goalReached, STEP_UP_KCAL } from '../js/adapt.js';
import { cycleTag } from '../js/signals.js';
let fails = 0;
const check = (name, ok, got) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${got !== undefined ? `  — ${JSON.stringify(got)}` : ''}`); if (!ok) fails++; };
const D = 864e5, now = new Date('2026-12-05T10:00:00').getTime(), k = t => P.dayKey(t);

// ---- Pace of loss
const prof = { weightKg: 80, heightCm: 178, age: 30, sex: 'male', job: 'desk', trainDays: 3, dietGoal: 'lose' };
const usual = N.targets(prof), m = N.maintenance(prof);
const relaxed = N.targets({ ...prof, pace: 'relaxed' }), steady = N.targets({ ...prof, pace: 'steady' }), faster = N.targets({ ...prof, pace: 'faster' });
check('relaxed < steady < faster deficit', relaxed.kcal > steady.kcal && steady.kcal > faster.kcal, [relaxed.kcal, steady.kcal, faster.kcal]);
check('steady ≈ 0.5% of 80 kg a week (≈440 kcal under burn)', Math.abs(m.tdee - steady.kcal - 440) <= 10, Math.round(m.tdee - steady.kcal));
check('no pace = the usual 20%', usual.kcal === Math.round(m.tdee * 0.8 / 10) * 10, usual.kcal);
check('pace never goes under the floor', N.targets({ ...prof, weightKg: 45, heightCm: 150, sex: 'female', pace: 'faster' }).kcal >= 1200);
check('faster is capped at 30% under the burn', N.paceDeficit({ weightKg: 200, pace: 'faster' }, 3000) === 900);
check('pace ignored when not losing', N.targets({ ...prof, dietGoal: 'maintain', pace: 'faster' }).kcal === N.targets({ ...prof, dietGoal: 'maintain' }).kcal);
check('pace ignored for under-18s (held at maintenance)', N.targets({ ...prof, age: 16, pace: 'faster' }).kcal >= N.targets({ ...prof, age: 16 }).kcal);

// ---- Bigger-meal days: same weekly total, floor respected
const fri = 5, week = [0, 1, 2, 3, 4, 5, 6].map(d => P.bigDayKcal(2000, { dow: d, days: [fri], extra: 300, floor: 1500 }));
check('Friday gets about +300', week[fri] >= 2290 && week[fri] <= 2310, week);
check('weekly total stays the same (±40)', Math.abs(week.reduce((a, b) => a + b, 0) - 14000) <= 40, week.reduce((a, b) => a + b, 0));
const two = [0, 1, 2, 3, 4, 5, 6].map(d => P.bigDayKcal(2000, { dow: d, days: [5, 0], extra: 500, floor: 1500 }));
check('two days at +500: other days give at most 12%', two.filter((_, d) => d !== 5 && d !== 0).every(x => x >= 1760), two);
check('two days: weekly total the same (±40)', Math.abs(two.reduce((a, b) => a + b, 0) - 14000) <= 40);
check('no other day under the floor', [0, 1, 2, 3, 4, 6].every(d => P.bigDayKcal(1550, { dow: d, days: [5], extra: 500, floor: 1500 }) >= 1500));
check('at most 2 days', P.bigDayKcal(2000, { dow: 3, days: [1, 2, 3], extra: 300 }) < 2000);
const fk = k(now + ((5 - new Date(now).getDay() + 7) % 7) * D), dt = P.dayTargets(usual, { k: fk, bigDays: [5], bigExtra: 300 });
check('dayTargets: Friday shows big > 0, protein unchanged', dt.day.big > 0 && dt.protein === usual.protein, dt.day);
check('dayTargets: diet break ignores big days', P.dayTargets({ ...usual, onBreak: true }, { k: fk, bigDays: [5] }).kcal === usual.kcal);

// ---- Your patterns
const e = (t, meal, kcal, id = 'chicken_karahi', servings = 1) => ({ at: t, meal, kcal, protein: kcal / 20, ref: { t: 'dish', id }, opts: { servings }, name: N.DISH[id]?.name || id });
const log = [];
for (let i = 1; i <= 28; i++) {
  const t = now - i * D, dow = new Date(t).getDay();
  log.push(e(t - 6 * 36e5, 'Breakfast', 400), e(t - 2 * 36e5, 'Lunch', 700));
  log.push(e(t, 'Dinner', dow === 5 ? 1500 : 800));
}
const pat = W.weekPatterns({ log, targetFor: () => 2000, now });
check('finds Fridays running over', pat?.dow === 5 && pat.over >= 600 && pat.n === 4, pat);
check('names dinner as the meal behind it', pat?.meal === 'Dinner', pat?.meal);
check('pattern line reads plainly', /^Your Friday logs have come to about [\d,]+ kcal more than your target, mostly at dinner/.test(W.patternLine(pat)), W.patternLine(pat));
check('no pattern when every day is on target', W.weekPatterns({ log: log.map(x => ({ ...x, kcal: x.meal === 'Dinner' ? 900 : x.kcal })), targetFor: () => 2000, now }) === null);
check('one big Friday is not a pattern', W.weekPatterns({ log: log.filter(x => !(new Date(x.at).getDay() === 5 && x.at < now - 8 * D)), targetFor: () => 2000, now }) === null);
check('unfinished days are skipped', W.weekPatterns({ log, targetFor: () => 2000, now, incomplete: Object.fromEntries(log.filter(x => new Date(x.at).getDay() === 5).map(x => [k(x.at), 1])) }) === null);

// ---- What your week was made of
const wk = [];
for (let i = 0; i < 7; i++) { const t = now - i * D - 36e5; wk.push(e(t, 'Breakfast', 0, 'paratha', 2), e(t, 'Dinner', 0, 'chicken_karahi', 1), e(t, 'Snack', 0, 'chai', 2)); }
for (const x of wk) { const est = N.estimate(x.ref, x.opts); x.kcal = est.kcal; x.protein = est.protein; }
const made = W.weekMadeOf({ log: wk, now });
check('top 3 calorie sources with shares that add to ≤ 100', made.kcal.length === 3 && made.kcal.reduce((a, x) => a + x.pct, 0) <= 101, made.kcal);
check('top protein source is the karahi', made.protein[0].name === N.DISH.chicken_karahi.name, made.protein);
check('one swap, from real dish values', made.swap && made.swap.fromId === 'paratha' && made.swap.toId === 'roti', made.swap);
const per = 2 * (N.estimate({ t: 'dish', id: 'paratha' }, { servings: 1 }).kcal - N.estimate({ t: 'dish', id: 'roti' }, { servings: 1 }).kcal);
check('swap saving matches the dish models (2 a day)', Math.abs(made.swap.perDay - per) <= 10, { got: made.swap.perDay, per });
check('swap line is a number, never a rule', /^Parathas were \d+% of your calories\. The same number of rotis in their place would be about [\d,]+ kcal less a day\.$/.test(W.swapLine(made.swap)) && !/should|must|bad|unhealthy/i.test(W.swapLine(made.swap)), W.swapLine(made.swap));
check('no swap without a dish model', W.weekMadeOf({ log: wk.map(x => x.ref.id === 'paratha' ? { ...x, ref: { t: 'ing', id: 'atta' } } : x), now }).swap?.fromId !== 'paratha');
check('needs 3 logged days', W.weekMadeOf({ log: wk.filter(x => x.at > now - 2 * D), now }) === null);
check('every swap food has words', W.SWAPS.every(([a, b]) => W.swapLine({ fromId: a, toId: b, from: a, to: b, pct: 1, perDay: 100 }).length > 40));
check('every swap pair is a dish model', W.SWAPS.every(([a, b]) => N.DISH[a] && N.DISH[b]), W.SWAPS.filter(([a, b]) => !N.DISH[a] || !N.DISH[b]));

// ---- Pre-period weigh-ins
const flatW = Array.from({ length: 22 }, (_, i) => ({ at: now - (21 - i) * D, kg: 70 }));
const risingTagged = flatW.map(w => w.at > now - 4 * D ? { ...w, kg: 71.5, cyc: true } : w);
const tgt = N.targets({ ...prof, weightKg: 70, sex: 'female' });
const dc = evaluate({ weights: risingTagged, goal: 'lose', target: tgt, adapt: {}, now });
check('a rise on tagged days never lowers targets', !dc.choices.some(c => c.delta < 0), dc);
check('cycle wording: "can read higher on these days"', /scale can read higher on these days/.test(dc.message) && !/water|hormone|fat loss/i.test(dc.message), dc.message);
const untag = evaluate({ weights: risingTagged.map(w => ({ ...w, cyc: false })), goal: 'lose', target: tgt, adapt: {}, now });
check('the same rise untagged is read as a gain', untag.kind !== 'cycle', untag.kind);
const S = { profile: { sex: 'female' }, food: { cycleOn: true, preDays: [k(now)], periods: [now + 3 * D] } };
check('a marked day is tagged', cycleTag(S, now));
check('a day before a logged period is tagged', cycleTag({ ...S, food: { ...S.food, preDays: [] } }, now));
check('off by default: nothing tagged', !cycleTag({ ...S, food: { ...S.food, cycleOn: false } }, now));
check('men: never tagged', !cycleTag({ ...S, profile: { sex: 'male' } }, now));

// ---- After the goal: a gradual step up
const down = Array.from({ length: 22 }, (_, i) => ({ at: now - (21 - i) * D, kg: 72 - i * 0.06 }));
const t1 = N.targets(prof);
const reached = evaluate({ weights: down, goal: 'lose', target: t1, adapt: {}, now, goalKg: 71.5, burn: t1.kcal + 500 });
// 26 Dec 2026, deliberate change: maintenance is offered first and the slow step-up second (PMC12381988 found no benefit from going slowly).
check('goal reached → maintenance first, with a slow step up of 150 as the other choice', reached.kind === 'goal-reached' && reached.choices[0].maintenance && reached.choices[1].delta === STEP_UP_KCAL && reached.choices[1].stepUp, reached);
{ const p2 = { ...prof, dietGoal: 'lose' }, a2 = {}; applyChoice({ profile: p2, adapt: a2, decision: reached, choiceId: 'maint', burn: 2300, now }); check('maintenance: the goal becomes "stay the same" at the calories they burn', p2.dietGoal === 'maintain' && !a2.stepUp && Math.abs(N.targets(p2).kcal - 2300) <= 30, [p2.dietGoal, N.targets(p2)?.kcal]); }
check('not reached → normal check-in', evaluate({ weights: down, goal: 'lose', target: t1, adapt: {}, now, goalKg: 60 }).kind !== 'goal-reached');
check('goalReached uses the 7-day average', goalReached(down, 71.0, now) && !goalReached(down, 70.8, now));
const pr = { ...prof }, A = {};
applyChoice({ profile: pr, adapt: A, decision: reached, choiceId: 'stepup', now });
check('step applied: +150 and step-up mode on', N.targets(pr).kcal === t1.kcal + 150 && A.stepUp?.since, { kcal: N.targets(pr).kcal, A });
const steadyW = Array.from({ length: 22 }, (_, i) => ({ at: now + 7 * D - (21 - i) * D, kg: 71 }));
const next = evaluate({ weights: steadyW, goal: 'lose', target: N.targets(pr), adapt: A, now: now + 7 * D, goalKg: 71.5, burn: t1.kcal + 500 });
check('trend holding: the next week offers another step (no settle week)', next.kind === 'stepup' && next.choices[0].delta === STEP_UP_KCAL, next.kind);
const climbing = steadyW.map((w, i) => ({ ...w, kg: 71 + i * 0.05 }));
const hold = evaluate({ weights: climbing, goal: 'lose', target: N.targets(pr), adapt: A, now: now + 7 * D, goalKg: 71.5, burn: t1.kcal + 500 });
check('trend climbing: stops stepping', hold.kind === 'stepup-hold' && !hold.choices.some(c => c.delta > 0), hold.kind);
const before = N.targets(pr).kcal;
applyChoice({ profile: pr, adapt: A, decision: hold, choiceId: 'stepdone', now: now + 7 * D });
check('finishing keeps the same calories and switches to maintain', N.targets(pr).kcal === before && N.dietGoal(pr) === 'maintain' && A.stepUp.done, { before, after: N.targets(pr).kcal, goal: pr.dietGoal });
const atBurn = evaluate({ weights: steadyW, goal: 'lose', target: N.targets(prof), adapt: { stepUp: { since: now } }, now: now + 7 * D, goalKg: 71.5, burn: N.targets(prof).kcal + 20 });
check('at the burn: step-up finishes', atBurn.kind === 'stepup-done', atBurn.kind);
check('rehab: no step-up decisions', evaluate({ weights: down, goal: 'lose', target: t1, adapt: {}, now, goalKg: 71.5, rehab: true }).kind !== 'goal-reached');

console.log(fails ? `\n${fails} failed` : '\nall passed');
process.exit(fails ? 1 : 0);
