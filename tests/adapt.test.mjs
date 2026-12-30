// Weekly check-ins (were two-weekly until 2026-12-05): the right, gentle next step for each kind of fortnight.
import * as N from '../js/nutrition.js';
import { checkinDue, daysToCheckin, evaluate, applyChoice, weightSeries, stepGoal, weighInIcs } from '../js/adapt.js';

let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : '  ' + detail}`); if (!ok) fails++; };
const DAY = 864e5, NOW = Date.UTC(2026, 10, 27, 8);
// Weigh-ins every 3–4 days over 18 days, moving `perWeek` kg a week, with ±0.3 kg day-to-day noise.
const series = (start, perWeek, days = 18) => Array.from({ length: Math.floor(days / 3.5) + 1 }, (_, i) => ({ at: NOW - days * DAY + i * 3.5 * DAY, kg: +(start + perWeek * i * 0.5 + (i % 2 ? 0.3 : -0.3)).toFixed(1) }));
const P = { weightKg: 80, heightCm: 178, age: 30, sex: 'male', dietGoal: 'lose', job: 'desk', trainDays: 4 };
const T = N.targets(P);

// Targets from job and training days
const desk0 = N.targets({ ...P, trainDays: 0 }), desk4 = N.targets(P), phys4 = N.targets({ ...P, job: 'physical' });
check('training days add calories (4 sessions > 0)', desk4.kcal > desk0.kcal, `${desk0.kcal} vs ${desk4.kcal}`);
check('a physical job needs more than a desk job', phys4.kcal > desk4.kcal);
check('desk job, 4 sessions, cutting: about 1,900 kcal for an 80 kg man', desk4.kcal >= 1800 && desk4.kcal <= 2000, desk4.kcal);
// 23 Dec 2026: the default cut is 20% of the daily burn and never more than about 500 kcal a day (audit fixes, nutrition;
// Murphy & Koehler 2022, PMID 34623696). This man burns over 2,500 kcal, so the expected figure is now burn − 500, not burn × 0.8.
{ const tdeeMid = N.maintenance({ ...P, job: undefined }).tdee;
  check('no job given → the older activity setting still works', N.targets({ ...P, job: undefined, activity: 'mid' }).kcal === Math.round((tdeeMid - Math.min(tdeeMid * 0.2, 500)) / 10) * 10); }
check('check-in adjustment moves the target', N.targets({ ...P, kcalAdjust: -150 }).kcal === desk4.kcal - 150);
check('never below the safety floor', N.targets({ ...P, kcalAdjust: -2000 }).kcal >= Math.max(desk4.bmr * 0.9, 1500) - 10);
check('at the floor, "eat less" is not offered (steps instead)', !evaluate({ weights: series(80, 0), goal: 'lose', target: N.targets({ ...P, kcalAdjust: -2000 }), adapt: {}, now: NOW }).choices.some(c => c.delta < 0));

// When check-ins are due
const ws = series(82, -0.5);
check('due 7 days after the last check-in', checkinDue(ws, { lastAt: NOW - 7 * DAY }, NOW) && !checkinDue(ws, { lastAt: NOW - 5 * DAY }, NOW));
check('never weighed in → due now', checkinDue([], {}, NOW));
check('days to next check-in counted', daysToCheckin(ws, { lastAt: NOW - 4 * DAY }, NOW) === 3);

// Decisions
const ev = (weights, goal = 'lose', extra = {}) => evaluate({ weights, goal, target: N.targets({ ...P, dietGoal: goal }), adapt: {}, avgSteps: 5200, now: NOW, ...extra });
const stalled = ev(series(80, 0));
check('cutting but stalled → "paused", movement offered first', stalled.kind === 'stalled' && stalled.choices[0].id === 'steps', JSON.stringify(stalled.choices));
check('stalled also offers eating a little less, and keeping it the same', stalled.choices.some(c => c.delta === -150) && stalled.choices.some(c => c.id === 'keep'));
check('steps goal goes up by 2,000 (from at least 8,000, the same goal the Activity score uses)', stalled.choices[0].steps === 10000, stalled.choices[0].steps);
const good = ev(series(82, -0.6));
check('losing at a healthy pace → progress, choice of less food OR more steps OR keep', good.kind === 'progress' && ['keep', 'steps', 'kcal'].every(id => good.choices.some(c => c.id === id)), JSON.stringify(good));
check('progress message says how much was lost', /down \d+(\.\d)? kg over the last two weeks/.test(good.message), good.message);
const fast = ev(series(84, -1.4));
check('losing over 1% a week → suggest eating more', fast.kind === 'fast' && fast.choices[0].delta === 150);
check('bulking but not gaining → eat 150 more', ev(series(70, -0.2), 'gain').choices[0].delta === 150);
check('bulking too fast → eat a little less', ev(series(70, 0.9), 'gain').kind === 'fast');
check('maintaining and steady → keep', ev(series(70, 0.05), 'maintain').kind === 'steady');
check('rehab: never suggests eating less', !ev(series(80, 0), 'lose', { rehab: true }).choices.some(c => c.delta < 0));
check('no recent weigh-in → asks to weigh in', ev([{ at: NOW - 10 * DAY, kg: 80 }]).kind === 'weigh');
check('one fresh weigh-in → needs more data, no changes', ev([{ at: NOW, kg: 80 }]).kind === 'more');
const words = [stalled, good, fast].map(d => d.message).join(' ');
check('messages are kind (no blaming words)', !/\b(fail|bad|lazy|cheat|should have|too much food)\b/i.test(words));

// Applying a choice
const prof = { ...P }, A = {};
applyChoice({ profile: prof, adapt: A, decision: good, choiceId: 'kcal', weight: 81, now: NOW });
check('choosing "eat less" lowers the target by 100', N.targets(prof).kcal === T.kcal - 100 && A.lastAt === NOW && A.history.length === 1);
applyChoice({ profile: prof, adapt: A, decision: stalled, choiceId: 'steps', now: NOW });
check('choosing steps sets the step goal', A.stepGoal === 10000 && stepGoal(A, 3000) === 10000);
check('total adjustment is capped at ±600', (() => { const q = { kcalAdjust: -580 }; applyChoice({ profile: q, adapt: {}, decision: stalled, choiceId: 'kcal' }); return q.kcalAdjust === -600; })());

check('the week after a change: just let it settle', ev(series(80, -0.05), 'lose', { adapt: { history: [{ at: NOW - 7 * DAY, delta: -100 }] } }).kind === 'settle');
check('two weeks after a change: a new choice again', ev(series(80, -0.05), 'lose', { adapt: { history: [{ at: NOW - 14 * DAY, delta: -100 }] } }).kind !== 'settle');

// A check-in weekday the client picks (MacroFactor lets you choose the day)
{ const sat = new Date('2026-12-05T09:00:00').getTime(); // a Saturday
  const A2 = { lastAt: sat - 2 * DAY, checkinDow: 6 }; // last one on Thursday
  check('chosen day: not due 2 days after the last check-in, even on that weekday', !checkinDue(ws, A2, sat));
  check('chosen day: next one is the following Saturday (7 days)', daysToCheckin(ws, A2, sat) === 7, daysToCheckin(ws, A2, sat));
  const A3 = { lastAt: sat - 6 * DAY, checkinDow: 6 };
  check('chosen day: due on that weekday once 4+ days have passed', checkinDue(ws, A3, sat) && daysToCheckin(ws, A3, sat) === 0);
  const A4 = { lastAt: sat - 5 * DAY, checkinDow: 1 }; // Monday chosen, last on Monday
  check('chosen day: counts to the next Monday', daysToCheckin(ws, A4, sat) === 2 && !checkinDue(ws, A4, sat));
  check('chosen day: overdue stays due', checkinDue(ws, { lastAt: sat - 20 * DAY, checkinDow: 1 }, sat));
  check('calendar repeats on the chosen weekday', /BYDAY=MO/.test(weighInIcs(sat, '', 1)) && /DTSTART:20261207T080000/.test(weighInIcs(sat, '', 1))); }

// Graph data
const years = Array.from({ length: 40 }, (_, i) => ({ at: NOW - (40 - i) * 20 * DAY, kg: 95 - i * 0.4 }));
const all = weightSeries(years, 'all', NOW), m3 = weightSeries(years, '3m', NOW);
check('graph: "All" shows every weigh-in across years', all.pts.length === 40 && all.days > 700);
check('graph: 3 months shows only recent ones', m3.pts.length < 10 && m3.pts.length > 2);
check('graph: change and since-start are reported', m3.change < 0 && all.sinceStart === -15.6, `${m3.change} ${all.sinceStart}`);
check('calendar reminder repeats every week', /RRULE:FREQ=WEEKLY;INTERVAL=1/.test(weighInIcs(NOW)));

{ // Ramadan: no cut, and the dip isn't progress.
  const now = Date.parse('2026-03-10T08:00:00Z'), D = 864e5;
  const weights = [16, 12, 8, 4, 0].map(d => ({ at: now - d * D, kg: 80 + d * 0.08 }));
  const r = evaluate({ weights, goal: 'lose', target: { kcal: 2000, floor: 1500 }, adapt: {}, avgSteps: 7000, now, ramadan: true });
  check('Ramadan check-in: no calorie change offered', r.kind === 'ramadan' && r.choices.every(c => !c.delta), JSON.stringify(r));
  check('Ramadan check-in says the drop mostly comes back', /comes back after Eid/.test(r.message));
}
// Slow creep in maintenance (2026-12-02): every fortnight looks steady, but 8 weeks adds up
{ const { evaluate } = await import('../js/adapt.js'); const DAY = 864e5, now = 1.8e12;
  const series = perWeek => Array.from({ length: 17 }, (_, i) => ({ at: now - (56 - i * 3.5) * DAY, kg: 80 + perWeek * (i * 3.5 / 7) }));
  const up = evaluate({ weights: series(0.11), goal: 'maintain', target: { kcal: 2400 }, adapt: {}, now }), flat = evaluate({ weights: series(0.02), goal: 'maintain', target: { kcal: 2400 }, adapt: {}, now });
  const ok = up.kind === 'drift-up' && /over the last 8 weeks you are up about 0\.9 kg/.test(up.message) && up.choices.some(c => c.delta === -100) && flat.kind === 'steady';
  console.log(`${ok ? 'ok  ' : 'FAIL'} maintenance: a slow creep of 0.9 kg over 8 weeks is caught; a flat weight stays "steady"`); if (!ok) { console.log(JSON.stringify([up.kind, up.message, flat.kind])); fails++; } }
// Six-month simulation (2026-12-03): once the check-in adjustment has reached its ±600 kcal cap, "eat 100 kcal less"
// does nothing, so it must not be offered.
{
  const D = 864e5, t0 = Date.parse('2026-06-01T08:00:00Z'), ws = [0, 4, 8, 11, 14].map(d => ({ at: t0 - (14 - d) * D, kg: 90 + d * 0.06 }));
  const capped = evaluate({ weights: ws, goal: 'maintain', target: { kcal: 2400, floor: 1500, adjust: -600 }, adapt: {}, avgSteps: 15000, now: t0 });
  const free = evaluate({ weights: ws, goal: 'maintain', target: { kcal: 2400, floor: 1500, adjust: -200 }, adapt: {}, avgSteps: 15000, now: t0 });
  const less = d => (d.choices || []).some(c => c.delta < 0);
  if (!(less(free) && !less(capped))) { console.log('FAIL adjustment at -600: no "eat less" offered', JSON.stringify([free.kind, free.choices, capped.choices])); fails++; } else console.log('ok   adjustment at -600: no "eat less" offered');
}
// 29 Dec 2026: pregnant, breastfeeding or after a birth, weight is never read as drift, a stall or a typo.
{ const { maternalStage } = await import('../js/nutrition-targets.js'), { phaseNext } = await import('../js/diet-phase.js'), { weekReport } = await import('../js/weekly.js'), { readFileSync } = await import('node:fs');
  const day = NOW, base = { sex: 'female', age: 30, heightCm: 165, weightKg: 68, job: 'desk', trainDays: 3 }, stages = { pregnant: { pregnant: true }, 'older tick': { healthFlags: ['pregnant'] }, breastfeeding: { healthFlags: ['breastfeeding'] }, 'after a birth': { lifeStageFrom: { cycle: { postpartum: true } } }, 'pregnant at 17': { age: 17, pregnant: true }, 'pregnant and underweight': { pregnant: true, weightKg: 45 } };
  for (const [name, x] of Object.entries(stages)) { const bad = [];
    for (const dietGoal of ['lose', 'maintain', 'gain']) for (const wk of [-3, -1.5, -0.4, 0, 0.4, 1.5, 3]) for (const hist of [[], [{ at: day - 5 * DAY, delta: -150, choice: 'kcal' }]]) {
      const p = { ...base, ...x, dietGoal }, d = evaluate({ stage: maternalStage(p), weights: series(p.weightKg, wk), goal: N.effectiveGoal(p), target: N.targets(p), adapt: { goalSeen: dietGoal, dietFrom: day - 60 * DAY, history: hist }, avgSteps: 4000, now: day, female: true });
      if (d.choices.length !== 1 || d.choices[0].id !== 'keep' || d.change || /\d|drift|calor|step|kcal|typo|cut|lose|less|walk|pregnan|birth|feeding/i.test(`${d.title} ${d.message}`)) bad.push([dietGoal, wk, d.kind, d.message]); }
    check(`${name}: any weight change, nothing read from it and nothing offered`, !bad.length, JSON.stringify(bad[0])); }
  check('everyone else: drift is still read as before', evaluate({ stage: maternalStage(base), weights: series(68, 0.4), goal: 'maintain', target: N.targets({ ...base, dietGoal: 'maintain' }), adapt: {}, avgSteps: 4000, now: day }).kind === 'drift-up');
  const AR = await import('../js/adapt-reason.js'); check('no made-up reason under the card', !AR.reasonLine({ kind: 'settle', coachSteady: true, choices: [] }, {}) && /two weeks/.test(AR.reasonLine({ kind: 'settle', choices: [] }, {})));
  const src = readFileSync(new URL('../js/food.js', import.meta.url), 'utf8'); check('the Food screen tells the check-in the stage, and skips phases and breaks', /import \{[^}]*maternalStage/.test(src) && /return evaluate\(\{ stage: maternalStage\(p\)/.test(src) && /if \(maternalStage\(p\)\) return evaluateNow\(\)/.test(src));
  const w = [0, 4, 8, 12, 16, 20].map(i => ({ at: day - (20 - i) * DAY, kg: 68 + i * 0.05 })), log = [1, 2, 3, 4].flatMap(i => [9, 14, 20].map(h => ({ id: `${i}${h}`, at: day - i * DAY + (h - 12) * 36e5, meal: h === 9 ? 'Breakfast' : h === 14 ? 'Lunch' : 'Dinner', name: 'x', kcal: 700, protein: 30, carbs: 80, fat: 20, ref: { t: 'ing', id: 'rice' } }))), rep = x => JSON.stringify(weekReport({ log, weights: w, profile: { ...base, dietGoal: 'gain', ...x }, now: day }).wins);
  check('weekly report: weight change is no win in those stages', rep({}) !== rep({ pregnant: true }) && !/kg/.test(rep({ pregnant: true })), rep({}) + rep({ pregnant: true })); }
// 29 Dec 2026, seen on the real screen: a 16-year-old who was growing was told "Drifting up" and to walk more.
{ const day = Date.now(), rise = (kg, perWeek) => Array.from({ length: 15 }, (_, i) => ({ at: day - (28 - i * 2) * DAY, kg: +(kg + perWeek * i * 2 / 7).toFixed(2) }));
  const ask = (p, perWeek, kg = p.weightKg, more = {}) => evaluate({ noLess: ['under18', 'underweight'].includes(N.deficitHeld(p)), weights: rise(kg, perWeek), goal: N.effectiveGoal(p), target: N.targets(p), adapt: {}, avgSteps: 6000, now: day, signals: { engagement: { foodDays14: 14 } }, ...more });
  const teen = { sex: 'male', age: 16, heightCm: 178, weightKg: 70, days: 4, dietGoal: 'lose' }, thin = { ...teen, age: 30, weightKg: 55 }, rich = { energy: { known: true, kcal: 2000, intake: 2300, band: [1800, 2200], days: 20, weighIns: 14 } };
  for (const [name, p] of [['under 18', teen], ['underweight', thin]]) for (const goal of ['lose', 'maintain', 'gain']) for (const wk of [0.1, 0.35, 0.6, 1]) for (const more of [{}, rich]) {
    const d = ask({ ...p, dietGoal: goal }, wk, p.weightKg, more); if (d.choices.some(c => c.delta < 0 || c.steps) || /drifting up/i.test(d.title)) check(`${name}, ${goal}, +${wk} kg a week: never eat less or walk more`, false, d.title + JSON.stringify(d.choices)); }
  check('under 18 and underweight: a rise is thanked, nothing to change', ask(teen, 0.35).title === 'Thanks for weighing in' && ask(teen, 0.35).choices.length === 1);
  check('under 18 losing weight: eating more is still offered', ask(teen, -0.35).choices.some(c => c.delta > 0));
  check('an adult holding weight is read as before', ask({ ...teen, age: 30, dietGoal: 'maintain' }, 0.35).kind === 'drift-up');
  const { readFileSync } = await import('node:fs'), src = readFileSync(new URL('../js/food.js', import.meta.url), 'utf8'); check('the Food screen passes it on', /noLess: noLess\(p\)/.test(src) && /\['under18', 'underweight'\]\.includes\(N\.deficitHeld\(p\)\)/.test(src)); }
console.log(fails ? `\n${fails} failed` : '\nall check-in checks pass');
process.exit(fails ? 1 : 0);
