// Day-one weights from a known squat or bench (js/startweight.js, 28 Dec 2026). Run: node tests/startweight.test.mjs
import assert from 'node:assert/strict';
import { estimateStart, sourceMax, sixRM, FROM, knownStart, beginnerHinge, weightCounts, HINGE, KNOWN, SPLIT, withLoad } from '../js/startweight.js';
import { LIB } from '../js/library.js';
import { liftClass, nextFor } from '../js/progression.js';
const now = Date.UTC(2026, 11, 28), day = 864e5;
const go = (id, o = {}) => estimateStart(id, { item: LIB[id], allowed: true, sex: 'male', target: 8, now, ...o });
const squat = { squat: { kg: 100, reps: 6, rir: 0 } }, bench = { benchPress: { kg: 50, reps: 6, rir: 0 } };
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
ok(Math.abs(sixRM({ kg: 100, reps: 6 }) - 100) < 1e-9, 'a 6-rep set is its own 6-rep max');
// Hand-worked: 0.83 × 100 + 14.92 = 97.92; × 1.2 ÷ (1 + 10/30) × 0.85 = 74.9, rounded down to 72.5 on the bar.
ok(Math.abs(go('deadlift', { told: squat }).kg - 72.5) < 1e-9 && go('deadlift', { told: squat }).from === 'squat', 'deadlift from a 100 kg squat');
ok(go('barbellCurl', { told: bench }).from === 'benchPress', 'curl from the bench');
for (const id of Object.keys(FROM)) {
  const told = { ...squat, ...bench }, six = FROM[id].a * (FROM[id].from === 'squat' ? 100 : 50) + FROM[id].b;
  ok(go(id, { told }).kg < six, `${id}: always lighter than the study's own prediction`);
  ok(go(id, { told, target: 3 }).kg <= go(id, { told, target: 6 }).kg + 1e-9, `${id}: a heavy-triple day never starts heavier`);
  for (const allowed of [false, undefined, null, 'yes']) ok(go(id, { told, allowed }) === null, `${id}: nothing unless clearly allowed`);
  ok(go(id) === null, `${id}: no known lift, no estimate`);
}
for (const sex of ['female', null, undefined]) ok(go('seatedLegCurl', { told: squat, sex: sex ?? null }) === null, 'leg curl: men only');
ok(go('deadlift', { told: { squat: { kg: 30, reps: 6 } } }) === null, 'a light squat proves nothing');
ok(go('deadlift', { told: { squat: { kg: 300, reps: 6 } } }).kg === go('deadlift', { told: { squat: { kg: 140, reps: 6 } } }).kg, 'capped above the range');
for (const id of ['rdl', 'legPress', 'dbShoulderPress', 'hammerCurl', 'squat']) ok(go(id, { told: { ...squat, ...bench } }) === null, `${id}: no evidence, no estimate`);
const set = o => [{ ex: 'squat', kg: 100, reps: 6, at: now - day, ...o }];
ok(sourceMax('squat', { sessions: set(), now }) > 99, 'a logged set counts');
for (const o of [{ type: 'W' }, { demo: true }, { guided: true }, { at: now - 29 * day }, { at: now + day }, { kg: 0 }, { kg: NaN }, { reps: 20 }, { reps: 0 }]) ok(sourceMax('squat', { sessions: set(o), now }) === null, 'ignored: ' + JSON.stringify(o));
/* 28 Dec 2026 (QK): a typed lift starts a little below itself; a beginner's first deadlift is not an empty bar on the floor. */
const ks = (kg, reps, sets, target, id = 'squat', o = {}) => knownStart({ kg, reps, sets, target, item: LIB[id], ...o });
// Hand-worked: 100 × 1.2 = 120; 4 sets leave 3.5; 120 ÷ (1 + 8.5/30) = 93.5, rounded down to 92.5.
ok(ks(100, 6, 4, 5) === 92.5, '100 × 6 → 92.5 for 4 × 5');
for (const kg of [30, 60, 100, 180]) for (const reps of [1, 3, 6, 10, 15, 20]) for (const sets of [1, 3, 5]) for (const target of [3, 5, 8, 12]) assert.ok(ks(kg, reps, sets, target) <= kg * KNOWN.top + 1e-9, `never above 95 %: ${kg}x${reps} for ${sets}x${target}`);
ok(true, 'always below the typed weight'); ok(ks(100, 6, 5, 5) <= ks(100, 6, 2, 5), 'more sets never start heavier');
ok(ks(20, 8, 3, 5) === 20 && ks(15, 8, 3, 5) === 15, 'the empty bar is the least, and never more than they typed');
ok([ks(0, 6, 3, 5), ks(NaN, 6, 3, 5), ks(100, 0, 3, 5)].every(x => x === null), 'nothing usable, nothing worked out');
const day1 = [['squat', 4, '5', 180], ['deadlift', 3, '3', 210], ['plank', 3, '30s', 30]], newb = { trainingAge: 'starting' }, yes = () => true;
const h = (o = {}, items = day1) => beginnerHinge(items, { profile: newb, ok: yes, ...o });
ok(h()[1][0] === HINGE.id && h()[1][1] === 3 && h()[1][2] === '8-10' && LIB[HINGE.id].equipment === 'Dumbbells', 'a beginner gets dumbbells, same sets');
ok(h({ ok: () => false })[1][0] === 'deadlift' && h({ ok: () => false })[1][4] === HINGE.raise, 'no dumbbells allowed: the bar is raised');
ok(h({ profile: { trainingAge: 'regular' } }) === day1 && h({ sessions: [{ ex: 'deadlift', kg: 40, reps: 5, at: now - day }], now }) === day1 && h({ override: { deadlift: { kg: 60 } } }) === day1, 'not a beginner, done before, or a weight set: unchanged');
const set1 = [{ ex: 'deadlift', kg: 20, reps: 5, at: now }];
ok(h({ sessions: set1, now, ok: () => false })[1][4] === HINGE.raise && h({ sessions: set1, now })[1][0] === HINGE.id, 'after set 1 today the plan is unchanged');
ok(h({ sessions: set1, now: now + day }) === day1, 'and the next day the barbell is back');
const noDl = day1.filter(x => x[0] !== 'deadlift'); ok(h({}, noDl) === noDl, 'a deadlift the safety rules took out never comes back');
const bss = LIB.bulgarian, free = { dumbbells: true, beginner: false, safe: true };
ok(liftClass(bss) === null && liftClass(withLoad(bss, free)) === 'mid' && SPLIT.kg === 4, 'split squat: dumbbells, 4 kg in each hand');
for (const o of [{ ...free, beginner: true }, { ...free, dumbbells: false }, { ...free, safe: false }, { ...free, dumbbells: false, used: true }, {}]) ok(withLoad(bss, o) === bss, `split squat stays bodyweight: ${JSON.stringify(o)}`);
ok(liftClass(withLoad(bss, { dumbbells: true, beginner: true, safe: false, used: true })) === 'mid', 'once a weight is logged the ordinary limits take over');
ok(Object.values(LIB).filter(x => x.id !== SPLIT.id).every(x => withLoad(x, { ...free, used: true }) === x), 'no other lift changes');
ok(nextFor(withLoad(bss, free), [1, 2, 3].map(i => ({ ex: 'bulgarian', kg: 4, reps: 8, at: now - 3 * day + i, target: 8, planSets: 3, manual: true, rir: 2.5 })), { scheme: { sets: 3, lo: 8, hi: 8 } })?.kg >= 4, 'and it moves on like any dumbbell lift');
{ // a weight set by hand in the middle of a workout counts from tomorrow, as a set does
  const t = new Date(2026, 11, 28, 18).getTime(), set = { ex: 'squat', kg: 20, reps: 5, at: t - 6e5 }, late = { kg: 30, at: t }, early = { kg: 30, at: t - 36e5 };
  ok(!weightCounts(late, [set], t) && weightCounts(late, [set], t + day), 'set after the first set: from tomorrow');
  ok(weightCounts(early, [set], t) && weightCounts(late, [], t), 'set before training: at once');
  ok(weightCounts({ kg: 35, at: t, since: t - 9 * day }, [set], t), 'changing an older weight mid-workout changes nothing else');
  ok(h({ override: { deadlift: late }, sessions: [set], now: t }).some(i => i[0] === HINGE.id), 'so the deadlift does not come back mid-workout');
}
console.log(`${n} day-one weight checks passed.`);
