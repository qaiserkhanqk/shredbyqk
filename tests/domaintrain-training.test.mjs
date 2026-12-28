// Domain training, workouts: 1,000 synthetic profiles through the real programme pipeline (tools/domaintrain/training.mjs),
// plus one test per rule fixed on 10 and 11 Dec 2026. Fails on any violation: there are no known limits left (the two
// from 10 Dec, runs/HYROX over a short cap and home muscle goals with too few sets, were fixed on 11 Dec).
import { runTraining, summarise, planFor } from '../tools/domaintrain/training.mjs';
import { LIB } from '../js/library.js';
import * as P from '../js/personal.js';
import { fitTo, dayMinutes } from '../js/warmup.js';
import { nextFor, liftClass } from '../js/progression.js';
import { sessionsOf } from '../js/sessioncap.js';
const warmSets = items => items.reduce((a, it) => a + ((liftClass(LIB[it[0]]) || '').startsWith('big') ? 3 : liftClass(LIB[it[0]]) === 'mid' ? 1 : 0), 0);
import { youthItems, youthReps, isYouth } from '../js/youth.js';

let pass = 0, fail = 0;
const ok = (name, cond, got) => { if (cond) pass++; else { fail++; console.log('FAIL', name, got === undefined ? '' : JSON.stringify(got)); } };

const t0 = Date.now(), out = runTraining({ n: 1000 }), secs = (Date.now() - t0) / 1000;
const types = summarise(out);
console.log(`training: ${out.cases} profiles, ${out.stats.days} days, ${out.stats.items} items, ${out.violations.length} findings, ${secs.toFixed(1)} s`);
for (const t of types) ok(`no ${t.type}`, false, { count: t.count, examples: t.examples });
ok('0 findings', out.violations.length === 0, out.violations.length);
ok('1,000 profiles', out.cases === 1000);
ok('youth covered', out.stats.minors >= 100, out.stats.minors);
ok('athlete and hybrid combos ran', out.stats.athlete >= 150 && out.stats.hybrid >= 1000, out.stats);
ok('under 20 s', secs < 20, secs);

/* ---- The fixes, one by one ---- */
{ // Sore-area moves respect the set-up: no band → no band move; the no-equipment ones instead.
  const { items } = P.personalDay([['squat', 3, '5', 120]], LIB, { have: ['none'], pain: ['shoulder', 'knee', 'hip'] });
  const rehab = items.filter(it => /^Rehab/.test(it[4] || ''));
  ok('rehab: none needs a band', rehab.every(it => P.canDo(LIB, it[0], ['none'])), rehab.map(it => it[0]));
  ok('rehab: still two per area where possible', rehab.length >= 5, rehab.map(it => it[0]));
  const full = P.personalDay([['squat', 3, '5', 120]], LIB, { pain: ['shoulder'] }).items.filter(it => /^Rehab/.test(it[4] || ''));
  ok('rehab: full gym keeps the band moves', full.map(it => it[0]).join() === 'bandER,bandPullApart', full);
}
{ // Every programme exercise has a home swap (library gaps filled; nearest kind when the kind can't be done at all).
  for (const [id, have] of [['press', ['none']], ['barbellCurl', ['bands']], ['yPowerClean', ['dumbbells']], ['hyroxSki', ['none']], ['curl', ['none']]]) {
    const { items } = P.personalDay([[id, 3, '8', 90]], LIB, { have });
    ok(`swap: ${id} with ${have}`, items.length === 1 && items[0][0] !== id && P.canDo(LIB, items[0][0], have), items);
  }
}
{ // A heavy barbell slot swapped for dumbbells gets 6–10 reps.
  const { items } = P.personalDay([['squat', 5, '3', 180], ['benchPress', 4, '8', 120]], LIB, { have: ['dumbbells', 'bench'] });
  ok('swap: 3-rep squat → 6-10 with dumbbells', items[0][2] === '6-10' && items[1][2] === '8', items);
}
{ // Time cap: sore-area moves don't count as the main lifts, and nothing real is left out of a short day.
  const day = [['bandER', 2, '12', 45, 'Rehab: easy, pain-free range'], ['birdDog', 2, '12', 45, 'Rehab: easy, pain-free range'], ['squat', 4, '5', 180], ['benchPress', 4, '5', 180], ['dbRow', 3, '10', 90], ['curl', 3, '12', 60]];
  const f = fitTo(day, 30, 6);
  ok('fitTo: both main lifts kept', ['squat', 'benchPress'].every(id => f.items.some(it => it[0] === id)), f.items);
  ok('fitTo: rehab kept', f.items.filter(it => /^Rehab/.test(it[4] || '')).length === 2, f.items);
  ok('fitTo: fits 30 min', f.minutes <= 30, f.minutes);
  const run = fitTo([['bandER', 2, '12', 45, 'Rehab: easy'], ['isoER', 2, '30s', 45, 'Rehab: easy'], ['runEasy', 1, '30min', 0]], 30, 0);
  ok('fitTo: the run stays on a cardio day', run.items.some(it => it[0] === 'runEasy'), run.items);
}
{ // Under 18: loaded sets start at 6 reps; weight jumps at most 10%.
  // 23 Dec 2026, deliberate change (audit finding 1, docs/audit/2026-12-22/fixes-journey.md): a profile with no age on
  // file now gets the under-18 limits, the stricter of the two, until an age is added. Was: !isYouth({}).
  ok('youth: age', isYouth({ age: 16 }) && !isYouth({ age: 18 }) && isYouth({}) && !isYouth({ ageBand: '18+' }) && !isYouth(null));
  ok('youth: squat 5 → 6-8', youthReps(LIB.squat, '5') === '6-8' && youthReps(LIB.squat, '3-5') === '6-8' && youthReps(LIB.squat, '8-12') === '8-12');
  ok('youth: bodyweight and plyo unchanged', youthReps(LIB.pullUp, '5') === '5' && youthReps(LIB.jumpSquat, '3') === '3');
  const items = [['squat', 4, '4-6', 180], ['lateralRaise', 3, '12-15', 60]];
  ok('youth: adults unchanged', youthItems(items, LIB, { age: 30 }) === items);
  ok('youth: teen day', youthItems(items, LIB, { age: 15 })[0][2] === '6-8', youthItems(items, LIB, { age: 15 }));
  const at = Date.parse('2026-12-01T08:00:00'), sets = [0, 1, 2].map(i => ({ ex: 'squat', at: at + i * 6e4, kg: 20, reps: 8, target: 8, good: 8 }));
  const adult = nextFor(LIB.squat, sets, {}), teen = nextFor(LIB.squat, sets, { youth: true });
  ok('youth: adult adds 5 kg to a 20 kg squat', adult.kg === 25, adult);
  ok('youth: teen adds at most 10%', teen.kg <= 22 && teen.kg >= 20, teen);
  const heavy = [0, 1, 2].map(i => ({ ex: 'squat', at: at + i * 6e4, kg: 80, reps: 8, target: 8, good: 8 }));
  ok('youth: 80 kg → +5 kg is fine (6%)', nextFor(LIB.squat, heavy, { youth: true }).kg === 85);
}
{ // The plan a 15-year-old gets on day one has no 1–5 rep loaded sets.
  const pl = planFor({ id: 't', age: 15, progGoal: 'powerlifting', experience: 'some', trainDays: 4, equip: [], pain: [], heightCm: 170, weightKg: 60 });
  const heavy = pl.days.flatMap(d => d.items).filter(it => LIB[it[0]] && !LIB[it[0]].kind && /^[1-5](-|$)/.test(String(it[2])) && P.canDo(LIB, it[0], ['barbell']) && LIB[it[0]].equipment === 'Barbell');
  ok('youth: powerlifting plan at 15', heavy.length === 0, heavy);
}

{ // 11 Dec: a short cap shortens runs and HYROX blocks instead of breaking the cap (js/sessioncap.js via planFor).
  const base = { age: 30, experience: 'some', trainDays: 4, equip: [], pain: [], heightCm: 178, weightKg: 78 };
  for (const minutes of [30, 45, 60]) {
    const pl = planFor({ ...base, id: 'h' + minutes, progGoal: 'hyrox', minutes });
    for (const d of pl.days) { const m = Math.max(...sessionsOf(d.items).map(x => dayMinutes(x, warmSets(x), LIB))); ok(`hyrox ${minutes}: ${d.name} within the cap`, m <= minutes, [d.name, m]); }
    const comp = pl.days.find(d => d.name === 'Compromised run');
    ok(`hyrox ${minutes}: run then at least one station`, comp.items[0][0] === 'hyroxRun' && comp.items.some(it => LIB[it[0]]?.kind === 'hyrox' && it[0] !== 'hyroxRun'), comp.items);
    const long = pl.days.find(d => d.name === 'Long run').items.find(it => it[0] === 'runLong');
    ok(`hyrox ${minutes}: long run kept, at least 10 min`, long && parseInt(long[2]) >= 10, long);
  }
  const hy = planFor({ ...base, id: 'hy', progGoal: 'hybrid', minutes: 30, trainDays: 5 });
  ok('hybrid 30: the long run is no longer dropped after the lifts', hy.days.some(d => d.items.some(it => it[0] === 'runLong')), hy.days.map(d => d.items.map(it => it[0])));
}
{ // 11 Dec: muscle goals at home get the bodyweight or band muscle programmes, with enough weekly sets.
  const base = { age: 28, experience: 'some', trainDays: 4, pain: [], heightCm: 175, weightKg: 75 };
  const none = planFor({ ...base, id: 'b1', progGoal: 'muscle', equip: ['none'] }), bands = planFor({ ...base, id: 'b2', progGoal: 'muscle', equip: ['bands'] });
  ok('home muscle: no equipment → Bodyweight Builder', none.p.id === 'bodyBuild', none.p.id);
  ok('home muscle: bands → Band Builder', bands.p.id === 'bandBuild', bands.p.id);
  ok('home fat loss still Anywhere Burn', planFor({ ...base, id: 'b3', progGoal: 'lose', equip: ['none'] }).p.id === 'anywhereBurn');
  ok('bands plan uses band moves', bands.days.flatMap(d => d.items).filter(it => LIB[it[0]]?.equipment === 'Band').length >= 8);
  const teen = planFor({ ...base, id: 'b4', age: 15, progGoal: 'muscle', equip: ['none'] });
  const notes = teen.days.flatMap(d => d.items.map(it => it[4] || '')).join(' ');
  ok('home muscle at 15: sets end 2–3 reps short of failure', /2–3 reps short/.test(notes) && !/1–2 reps short/.test(notes));
  const newbie = planFor({ ...base, id: 'b5', experience: 'new', progGoal: 'muscle', equip: ['none'] });
  ok('home muscle, new: easier versions in month one', !newbie.days.flatMap(d => d.items).some(it => ['archerPushUp', 'pseudoPlanchePushUp', 'shrimpSquat', 'assistedPistol'].includes(it[0])), newbie.days.map(d => d.items.map(it => it[0])));
}

console.log(`\n${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
