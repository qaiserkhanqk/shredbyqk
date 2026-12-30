// Day-one weights from a known squat or bench (js/startweight.js, 28 Dec 2026). Run: node tests/startweight.test.mjs
import assert from 'node:assert/strict';
import { estimateStart, sourceMax, sixRM, FROM, knownStart, beginnerHinge, weightCounts, HINGE, KNOWN, SPLIT, withLoad, BEST, BODY, bodyKg, bodyStart, barTooHeavy, pairKg, buildUp, GROUP, knownScale } from '../js/startweight.js';
import { LIB } from '../js/library.js';
import { PROGRAMS } from '../js/programs.js';
import { lighterStart } from '../js/beginnerstart.js';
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
// 29 Dec 2026: the chair version of the same split squat takes dumbbells too (Dumbbell Hard says "Hold the dumbbells"). Every other lift is still untouched.
ok(SPLIT.ids.join() === 'bulgarian,chairBulgarian', 'only the two split squats');
ok(Object.values(LIB).filter(x => !SPLIT.ids.includes(x.id)).every(x => withLoad(x, { ...free, used: true }) === x), 'no other lift changes');
ok(nextFor(withLoad(bss, free), [1, 2, 3].map(i => ({ ex: 'bulgarian', kg: 4, reps: 8, at: now - 3 * day + i, target: 8, planSets: 3, manual: true, rir: 2.5 })), { scheme: { sets: 3, lo: 8, hi: 8 } })?.kg >= 4, 'and it moves on like any dumbbell lift');
{ // a weight set by hand in the middle of a workout counts from tomorrow, as a set does
  const t = new Date(2026, 11, 28, 18).getTime(), set = { ex: 'squat', kg: 20, reps: 5, at: t - 6e5 }, late = { kg: 30, at: t }, early = { kg: 30, at: t - 36e5 };
  ok(!weightCounts(late, [set], t) && weightCounts(late, [set], t + day), 'set after the first set: from tomorrow');
  ok(weightCounts(early, [set], t) && weightCounts(late, [], t), 'set before training: at once');
  ok(weightCounts({ kg: 35, at: t, since: t - 9 * day }, [set], t), 'changing an older weight mid-workout changes nothing else');
  ok(h({ override: { deadlift: late }, sessions: [set], now: t }).some(i => i[0] === HINGE.id), 'so the deadlift does not come back mid-workout');
}
/* 28 Dec 2026 (QK: "Yes, they're right"): not a beginner and no known lift: a share of body weight. The numbers sent to QK, written out by hand. */
const B3 = ['squat', 'benchPress', 'deadlift'], body = (id, sex, level, group, weightKg, o = {}) => bodyStart(id, { item: LIB[id], allowed: true, sex, level, group, weightKg, age: 30, target: group === 'member' ? 8 : 5, ...o })?.kg ?? null;
for (const [sex, level, kg, member, builder, lifter] of [
  ['male', 'regular', 80, [60, 42.5, 67.5], [80, 60, 90], [95, 70, 110]], ['male', 'advanced', 80, [82.5, 62.5, 82.5], [102.5, 75, 115], [120, 82.5, 142.5]],
  ['female', 'regular', 60, [30, 20, 37.5], [40, 25, 50], [52.5, 30, 60]], ['female', 'advanced', 60, [47.5, 25, 52.5], [60, 32.5, 67.5], [67.5, 35, 80]]])
  for (const [g, want] of Object.entries({ member, builder, lifter })) assert.deepEqual(B3.map(id => body(id, sex, level, g, kg)), want, `${sex} ${level} ${g}`);
ok(true, 'every weight in the PDFs QK approved');
for (const g of ['builder', 'lifter']) for (const sx of ['male', 'female']) for (const lv of ['regular', 'advanced']) for (const id of B3) assert.ok(BEST[g][sx][lv][id] >= BEST.member[sx][lv][id], `${g} ${sx} ${lv} ${id} is not below other members`);
ok(true, 'the stronger groups are never lighter');
ok(body('squat', 'male', 'advanced', 'member', 160) === body('squat', 'male', 'advanced', 'member', 100) && body('squat', 'female', 'advanced', 'member', 120) === body('squat', 'female', 'advanced', 'member', 85), 'body weight stops counting at 100 and 85 kg');
ok(body('squat', 'male', 'regular', 'member', 80, { age: 55 }) === 52.5 && body('squat', 'male', 'regular', 'member', 80, { age: 70 }) === 47.5 && body('squat', 'male', 'regular', 'member', 80, { age: undefined }) === 47.5, 'lighter from 50 and 65, and when the age is not known');
ok(body('squat', null, 'advanced', 'member', 80) === body('squat', 'female', 'advanced', 'member', 80), 'sex not given: the lighter column');
for (const lv of ['starting', 'returning', null, undefined, 'elite']) ok(body('squat', 'male', lv, 'lifter', 80) === null, `${lv}: no estimate`);
for (const allowed of [false, null, undefined, 'yes', 1]) ok(body('squat', 'male', 'advanced', 'lifter', 80, { allowed }) === null, 'nothing unless clearly allowed');
for (const w of [0, null, NaN, 20, 900]) ok(body('squat', 'male', 'advanced', 'member', w) === null, `body weight ${w}: no estimate`);
ok(body('squat', 'male', 'advanced', 'member', 80, { age: 16 }) === null, 'under 18: none');
for (const it of Object.values(LIB).filter(x => x.kind === 'olympic')) assert.equal(body(it.id, 'male', 'advanced', 'lifter', 80), null, it.id);
ok(true, 'never for the Olympic lifts');
ok(body('squat', 'male', 'regular', 'member', 80, { target: 12 }) < 60 && body('squat', 'male', 'regular', 'member', 80, { target: 3 }) === 60, 'longer sets lighter, shorter ones not heavier');
ok(bodyKg('squat', { sex: 'male', level: 'advanced', group: 'lifter', weightKg: 80, age: 30, target: 10 }) < 120, 'a longer set on a powerlifting plan is lighter');
// Safety review, 28 Dec 2026: a known weak lift makes its neighbours lighter; a strong one never makes them heavier.
const big = { sex: 'male', level: 'advanced', weightKg: 80, age: 30 }, weak = { squat: { kg: 30, reps: 6 } }, start7 = (id, told, x = {}) => bodyStart(id, { item: LIB[id], allowed: true, ...big, scale: knownScale(id, big, { told, now, ...x }) })?.kg ?? null;
ok(start7('deadlift', weak) === 25 && start7('deadlift', {}) === 82.5 && start7('deadlift', { squat: { kg: 200, reps: 5 } }) === 82.5, 'squat 30 kg: the deadlift is 25, not 82.5; a strong squat adds nothing');
ok(start7('press', { benchPress: { kg: 30, reps: 6 } }) === null && start7('deadlift', {}, { sessions: [{ ex: 'squat', kg: 35, reps: 8, rir: 0, at: now - day }] }) < 40, 'a weak bench: the press starts light; a logged weak squat counts too');
ok(start7('squat', {}, { sessions: [{ ex: 'deadlift', kg: 67.5, reps: 8, rir: 2.5, at: now - day }] }) === start7('squat', {}), 'doing the app\'s own light start comfortably is not proof of a weak lift');
ok(start7('deadlift', {}, { sessions: [1, 8, 15].map(d => ({ ex: 'squat', kg: 20, reps: 8, rir: 2.5, at: now - d * day })) }) < 30, 'a light squat trained on several days counts, also when every set was "Good"');
const goals = new Set(PROGRAMS.map(p => p.goal)); ok(Object.keys(GROUP).every(g => goals.has(g)), 'both plan goals still exist under these names');
const her = { sex: 'female', level: 'regular', weightKg: 60, age: 30 };
ok(barTooHeavy('press', her) && !barTooHeavy('squat', her) && body('press', 'female', 'regular', 'member', 60) === null && pairKg('dbShoulderPress', her) === 6 && pairKg('dbShoulderPress', { ...her, sex: 'male', weightKg: 80 }) === null, 'under 20 kg: dumbbells, half in each hand');
const dayP = [['press', 3, '6-8', 120], ['squat', 4, '5', 180]], light = o => lighterStart(dayP, { profile: { trainingAge: 'regular' }, lib: LIB, ok: () => true, tooHeavy: id => barTooHeavy(id, her), ...o });
ok(light()[0][0] === 'dbShoulderPress' && light()[1][0] === 'squat' && light({ tooHeavy: undefined }) === dayP && light({ sessions: [{ ex: 'press', kg: 20, reps: 8, at: Date.now() - 2 * day }] })[0][0] === 'press', 'only the lift whose bar is too heavy changes, and never one they have logged');
assert.deepEqual(buildUp(60, { cls: 'big-lower' }), [{ kg: 30, reps: 8 }, { kg: 45, reps: 5 }]); assert.deepEqual(buildUp(120, { cls: 'big-lower', strong: true, reps: 3 }), [{ kg: 60, reps: 3 }, { kg: 90, reps: 3 }, { kg: 107.5, reps: 1 }]);
for (let kg = 20; kg <= 240; kg += 2.5) for (const strong of [true, false]) { const b = buildUp(kg, { cls: 'big-lower', strong }); assert.ok(b.every((x, i) => x.kg >= 20 && x.kg < kg && (!i || x.kg > b[i - 1].kg)), `build-up to ${kg}`); }
ok(true, 'build-up sets always climb, stay under the weight and never go below the bar');
console.log(`${n} day-one weight checks passed.`);
