// Two years of synthetic members through the real phase decision, week by week (26 Dec 2026). Not evidence about people:
// it only shows what the app would offer and whether any rule is broken. Run: TZ=Asia/Dubai node tools/simulate-phases.mjs
import * as N from '../js/nutrition.js';
import * as D from '../js/diet-phase.js';
import * as PH from '../js/phase.js';
import * as AD from '../js/adapt.js';
import { trainFor } from '../js/phase-train.js';
const DAY = 864e5, WK = 7 * DAY, T0 = new Date(2026, 0, 5, 9).getTime(), N_PEOPLE = +process.argv[2] || 400;
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, pick = a => a[Math.floor(rnd() * a.length)], between = (a, b) => a + (b - a) * rnd();
const bad = [], tally = {}, add = k => (tally[k] = (tally[k] || 0) + 1); let maxCut = 0, asks = [], longestGapFree = 0;
for (let i = 0; i < N_PEOPLE; i++) {
  const sex = pick(['male', 'female']), h = sex === 'male' ? between(165, 188) : between(150, 172), start = between(21, 40), goal = pick(['lose', 'lose', 'gain', 'maintain']);
  const p = { age: Math.round(between(15, 74)), sex, heightCm: Math.round(h), weightKg: Math.round(start * h * h / 1e3) / 10, job: 'desk', goal: goal === 'gain' ? 'muscle' : goal, dietGoal: goal, pace: goal === 'lose' ? pick(N.PACES).id : undefined, ...(rnd() < .06 ? { healthFlags: ['kidney'] } : {}) };
  const A = {}, S = { w: p.weightKg, weights: [], hunger: [] }, obeys = rnd() < .75, logs = rnd() < .7 ? 13 : 5, trueAdj = between(-250, 250), goalKg0 = goal === 'lose' ? Math.round((p.weightKg * between(.82, .95)) * 10) / 10 : null, waist0 = between(.42, .6);
  let last = null, n = 0, goalKg = goalKg0;
  for (let w = 0; w < 104; w++) {
    const now = T0 + w * WK; D.note({ profile: p, adapt: A, weights: S.weights, now }); PH.tick({ profile: p, adapt: A, weights: S.weights, now });
    const t = N.targets(p, now), burn = N.maintenance(p).tdee + trueAdj, eat = t.kcal + (obeys ? between(-80, 80) : between(-100, 450));
    const prev = S.w; S.w += (eat - burn) * 7 / 7700; p.weightKg = Math.round(S.w * 10) / 10; S.weights.push({ at: now, kg: Math.round((S.w + between(-.3, .3)) * 10) / 10 });
    const g = N.effectiveGoal(p, now), poor = rnd() < (g === 'lose' ? .3 : .1), signals = { wellbeing: { poor, days: 5, sleepH: poor ? 5.4 : 7.2, rough: poor ? 3 : 0, stressed: 0 }, strength: { change: g === 'lose' && rnd() < .2 ? -7 : 0 }, engagement: { foodDays14: logs } };
    const pct = (S.w - prev) / prev * 100, whtr = p.age > 17 ? waist0 * (S.w / S.weights[0].kg) : null, ramadan = w >= 6 && w < 10;
    const breakAdv = PH.breakAdvice({ profile: p, adapt: A, weights: S.weights, signals, trendPct: pct, ramadan, hunger: S.hunger, now });
    const nx = D.phaseNext({ profile: p, adapt: A, weights: S.weights, signals, trendPct: pct, breakAdv, target: t, whtr, goalKg, trainDays28: 11, ramadan, now });
    const held = N.deficitHeld({ ...p, dietBreak: null }, now), who = `${i} wk${w} age ${p.age} ${p.dietGoal}`;
    if (g === 'lose') maxCut = Math.max(maxCut, D.dietWeeks(A, S.weights, now));
    if (t.kcal < (t.floor || 0) - 1) bad.push(['under floor', who, t.kcal, t.floor]);
    const tr = trainFor({ phase: { lose: 'cut', gain: 'build', maintain: 'hold' }[g], signals }); if (g === 'lose' && tr.autoAdd) bad.push(['set added in a cut', who]);
    // the member reaching the goal weight: the weekly check-in's own answer
    if (g === 'lose' && goalKg && S.w <= goalKg && !ramadan) { if (S.w < goalKg * .97) bad.push(['far past goal', who, S.w, goalKg]); add('goal→maintenance'); D.toMaintenance(p, logs > 9 ? burn : null, now); D.note({ profile: p, adapt: A, weights: S.weights, now }); continue; }
    if (!nx) continue;
    if (ramadan) bad.push(['offer in Ramadan', who]);
    if (nx.to === 'cut' && (p.age < 18 || p.age >= 65 || held || p.healthFlags)) bad.push(['cut offered to a held person', who]);
    if (nx.to === 'build' && (p.healthFlags || whtr >= .5)) bad.push(['build offered wrongly', who, whtr]);
    if (last && last.to === nx.to && now - last.at < 2 * WK && last.said === 'no') bad.push(['asked again too soon', who, nx.to]);
    if (last && last.said === 'yes' && now - last.at < 4 * WK && !(last.to === 'break')) bad.push(['phase flipped within 4 weeks', who, last.to, nx.to]);
    const said = rnd() < .7 ? 'yes' : 'no'; n++; add(`${g}→${nx.to} (${said})`); last = { to: nx.to, at: now, said };
    const did = D.applyPhase({ profile: p, adapt: A, next: nx, choice: said, weights: S.weights, goalKg, burn: logs > 9 ? burn : null, now });
    if (did === 'cut') goalKg = AD.goalWeightFor(p); // what the real app would aim for now
    if (did === 'break') PH.startBreak({ profile: p, adapt: A, weeks: nx.weeks, kcal: nx.kcal, before: { weeksCut: breakAdv.weeksCut }, now });
  }
  asks.push(n);
}
asks.sort((a, b) => a - b);
console.log(tally); console.log(`people ${N_PEOPLE}, offers in 2 years: middle ${asks[asks.length >> 1]}, most ${asks[asks.length - 1]}; longest cut ${maxCut.toFixed(1)} weeks`);
const kinds = {}; for (const b of bad) (kinds[b[0]] ||= []).push(b); console.log(`rule breaks: ${bad.length}`); for (const [k, v] of Object.entries(kinds)) console.log(' ', k, v.length, JSON.stringify(v.slice(0, 3)));
process.exit(bad.length ? 1 : 0);
