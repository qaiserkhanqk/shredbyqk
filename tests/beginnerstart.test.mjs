// 28 Dec 2026 (QK: "start beginners lighter than 20 kg"): js/beginnerstart.js, on every programme and the kit people really have.
import { LIB } from '../js/library.js';
import { PROGRAMS } from '../js/programs.js';
import * as personal from '../js/personal.js';
import { nextFor, EASE_IN, EASE } from '../js/progression.js';
import { beginnerHinge } from '../js/startweight.js';
import { lighterStart, slotOf, readySlots, startKey, LADDER, LIGHT_BAR, BAR, twistLift, TWIST } from '../js/beginnerstart.js';
let n = 0, bad = 0; const ok = (c, m) => { if (c) n++; else { bad++; console.log('FAIL', m); } };
const newb = { trainingAge: 'starting' }, yes = () => true, D = 864e5, now = Date.parse('2026-12-28T10:00:00Z');
const run = (items, o = {}) => lighterStart(items, { profile: newb, lib: LIB, ok: yes, ...o });
const set = (ex, kg, reps, day) => ({ ex, kg, reps, at: now - day * D });
for (const ids of Object.values(LADDER)) for (const id of ids) ok(LIB[id] && LIB[id].equipment !== 'Barbell', `${id} is in the library and is not a bar lift`);

const day = [['squat', 3, '5', 180], ['benchPress', 3, '5', 180], ['bentRow', 3, '8', 120], ['plank', 3, '30s', 60]];
const r = run(day);
ok(r[0].join() === 'gobletSquat,3,8-10,120', 'squat: goblet, same sets, 8-10 reps'); ok(r[1][0] === 'dbBench' && r[2][0] === 'dbRow' && r[2][2] === '8', 'bench and row: dumbbells; 8 reps stay 8');
ok(r[3] === day[3], 'other exercises untouched'); ok(run([['press', 3, '5', 180]])[0][0] === 'dbShoulderPress', 'overhead press: dumbbells');
ok(run([['hipThrust', 3, '10-12', 90]])[0].join() === 'gluteBridge,3,10-15,90', 'hip thrust: bodyweight bridge');
ok(lighterStart(day, { profile: { trainingAge: 'regular' }, lib: LIB, ok: yes }) === day, 'not a beginner: unchanged'); ok(lighterStart(day, { profile: { trainingAge: 'returning' }, lib: LIB, ok: yes }) === day, 'back after a break: unchanged');
ok(run([['deadlift', 3, '5', 180]])[0][0] === 'deadlift', 'the deadlift keeps its own rule');
ok(run([['squat', 3, '5', 180, 'Rehab: knee']])[0][0] === 'squat', 'a rehab exercise is never changed');
ok(run([['squat', 3, '5', 180, 'Sport · legs', 'A']])[0].slice(4).join() === 'Sport · legs,A', 'sport tag and superset stay');
ok(run([['squat', 3, '5', 180], ['gobletSquat', 2, '12', 60]])[0][0] === 'xBodyweightSquat', 'never the same exercise twice');

// Their own number or a bar they have already used wins.
ok(run(day, { override: { squat: { kg: 60 } } })[0][0] === 'squat', 'a weight they set wins'); ok(run(day, { sessions: [set('squat', 20, 5, 3)] })[0][0] === 'squat', 'a bar lift they logged stays');
// The bar comes back.
const g = (kg, reps, ...days) => readySlots(days.map(d => set('gobletSquat', kg, reps, d)), LIB)?.squat === 'yes';
ok(g(20, 8, 5, 2) && !g(20, 8, 2) && !g(18, 8, 5, 2) && !g(20, 7, 5, 2), 'goblet: 20 kg for 8 on two days, not one day, less weight or fewer reps');
ok(readySlots([set('dbBench', 10, 8, 5), set('dbBench', 10, 9, 2)], LIB).bench === 'yes', 'dumbbells are per hand: 10 kg each is 20 kg');
ok(readySlots([set('xBodyweightSquat', null, 15, 5), set('xBodyweightSquat', null, 15, 2)], LIB).squat === 'yes', 'bodyweight: 15 reps on two days'); const two = (ex, reps) => [set(ex, null, reps, 5), set(ex, null, reps, 2)];
ok(readySlots(two('bandSeatedRow', 15), LIB).row === 'line' && readySlots(two('xCloseGripInclinePushUp', 15), LIB).press === 'line', 'bands and stand-ins bring the bar back only with the lighter-bar line');
{ const b = run([['press', 3, '5', 180]], { sessions: two('xCloseGripInclinePushUp', 15) })[0]; ok(b[0] === 'press' && b[4] === LIGHT_BAR, 'overhead press after push-ups: the bar, with the line'); }
ok(!readySlots([{ ...set('gobletSquat', 20, 8, 5), demo: true }, set('gobletSquat', 20, 8, 2), { ...set('gobletSquat', 20, 8, 1), type: 'W' }], LIB).squat, 'demo and warm-up sets do not count');
const back = [set('gobletSquat', 20, 8, 5), set('gobletSquat', 20, 8, 2)]; ok(run(day, { sessions: back })[0][0] === 'squat' && run(day, { sessions: back })[1][0] === 'dbBench', 'only that movement goes back to the bar');
ok(JSON.stringify(startKey(back, {}, newb, LIB)) !== JSON.stringify(startKey([], {}, newb, LIB)) && startKey(back, {}, {}, LIB) === 0, 'the day is worked out again when the answer changes');

// Moving up: one dumbbell at a time, and only when it was earned (js/progression.js easeIn).
ok(EASE_IN.join() === [...new Set(Object.values(LADDER).flat())].filter(id => /Dumbbell/.test(LIB[id].equipment)).sort((a, b) => EASE_IN.indexOf(a) - EASE_IN.indexOf(b)).join(), 'the move-up list is exactly the dumbbell versions');
const sess = (kg, reps, rir, ...days) => days.flatMap(d => [0, 1, 2].map(i => ({ ex: 'dbBench', kg, reps, rir, target: 10, at: now - d * D + i * 2e5 })));
const next = (sets, o = {}) => nextFor(LIB.dbBench, sets, { now, unit: 'kg', scheme: { sets: 3, lo: 8, hi: 10 }, beginner: true, ease: true, ...o }).kg;
ok(EASE.on === true, 'on: QK, 28 Dec 2026, "yes, let beginners go up one dumbbell at a time"');
EASE.on = false; ok(next(sess(4, 10, 4, 6, 3)) === 4, 'the switch works: off means the 10% line'); EASE.on = true;
ok(next(sess(4, 10, 4, 6, 3), { light: true }) <= 4, 'a light week: never up');
ok(next(sess(4, 10, 2, 6)) === 4 && next(sess(4, 10, 2, 6, 3)) === 5, 'top reps on two sessions: 4 to 5 kg, not after one'); ok(next(sess(4, 10, 4, 3)) === 5, '4 or more reps left: up after one');
ok(next(sess(4, 9, 2, 6, 3)) === 4 && next(sess(4, 10, 0, 6, 3)) === 4, 'reps missed, or nothing left: stay'); ok(next(sess(10, 10, 2, 6, 3)) === 12, 'from 10 kg: 2 kg at a time');
ok(next(sess(4, 10, 4, 6, 3), { youth: true }) === 4, 'under 18: the 10% line stays');
{ let kg = 4, t = now, all = [], big = 0; for (let i = 0; i < 40 && !readySlots(all, LIB).bench; i++) { all.push(...[0, 1, 2].map(x => ({ ex: 'dbBench', kg, reps: 10, rir: 2.5, target: 10, at: t + x * 2e5 }))); t += 3.5 * D; const to = nextFor(LIB.dbBench, all, { now: t, unit: 'kg', scheme: { sets: 3, lo: 8, hi: 10 }, beginner: true, ease: true }).kg; big = Math.max(big, to / kg); kg = to; }
  ok(readySlots(all, LIB).bench === 'yes' && big <= 1.25 + 1e-9, 'a beginner who does the work reaches the bar, never more than 25% a step'); }

// Never in the middle of a workout (found by the pricing session, 28 Dec 2026): today's sets count from tomorrow.
{ const key = s => JSON.stringify(startKey(s, {}, newb, LIB, now)), at = (s, t = now) => run(day, { sessions: s, now: t })[0][0];
  const before = [0, 1, 2].map(i => ({ ...set('gobletSquat', 20, 8, 3), at: now - 3 * D + i * 2e5 })), one = [...before, { ex: 'gobletSquat', kg: 20, reps: 8, at: now - 6e4 }];
  ok(at(before) === 'gobletSquat' && at(one) === 'gobletSquat' && key(before) === key(one), 'after set 1 of the second good day: same exercise, and the cached day is not rebuilt');
  ok(at(one, now + D) === 'squat', 'the next day: the bar is back');
  const bar = [...before, { ex: 'squat', kg: 20, reps: 5, at: now - 6e4 }]; ok(at(bar) === 'gobletSquat' && key(bar) === key(before) && at(bar, now + D) === 'squat', 'a bar lift logged by hand today counts from tomorrow too'); }

// What still blocks the bigger step (28 Dec 2026, with QK's yes): effort, form, bar lifts, people who are not adult beginners.
{ const was = EASE.on, a = next(sess(4, 10, 2, 6, 3), { beginner: false }); EASE.on = false; const b = next(sess(4, 10, 2, 6, 3), { beginner: false }); EASE.on = was; ok(a === b, 'not a beginner: the switch changes nothing'); }
ok(next(sess(4, 10, 0, 6, 3)) === 4 && next(sess(4, 7, 4, 6, 3)) <= 4 && next(sess(4, 9, 4, 3)) === 4, 'max effort or missed reps: never up');
ok(next(sess(4, 10, 4, 6, 3).map(s => ({ ...s, good: 2 }))) === 4, 'form slipped on camera: stay');
{ const cable = nextFor(LIB.latPulldown, sess(5, 10, 4, 6, 3).map(s => ({ ...s, ex: 'latPulldown' })), { now, unit: 'kg', scheme: { sets: 3, lo: 8, hi: 10 }, beginner: true, ease: true }); ok(cable.kg <= 5.5, 'a lift outside the list: the 10% line'); }
ok(next(sess(4, 10, 4, 6, 3), { ease: false }) === 4 && next(sess(4, 10, 4, 6, 3), { ease: undefined }) === 4, 'no all-clear (pain, a hold, or not checked): the 10% line holds');
// Russian twist: no weight first, 4 kg after two earlier days of 20 on every set.
{ const tw = (ago, reps) => [0, 1].map(i => ({ ex: 'russianTwist', reps, at: now - ago * D + i * 1e5 })), as = (sessions, o = {}) => twistLift(LIB.russianTwist, { sessions, safe: true, now, ...o }).equipment;
  ok(as([]) === 'Bodyweight' && as(tw(3, 20)) === 'Bodyweight', 'twist: bodyweight at first and after one full day'); ok(as([...tw(6, 20), ...tw(3, 20)]) === 'Plate' && TWIST.kg === 4, 'two full days: a weight, 4 kg');
  ok(as([...tw(6, 20), ...tw(3, 19)]) === 'Bodyweight' && as([...tw(6, 20), ...tw(0, 20)]) === 'Bodyweight', 'a missed set, or today: not yet');
  ok(as([...tw(6, 20), ...tw(3, 20)], { safe: false }) === 'Bodyweight', 'pain, a hold, under 18, pregnancy: stays bodyweight'); ok(as([], { used: true }) === 'Plate', 'a weight they already use is kept');
  ok(twistLift(LIB.squat, {}) === LIB.squat, 'every other lift is untouched'); }

// Nothing lighter allowed: the bar stays and says so.
const none = run(day, { ok: () => false }); ok(none[0][0] === 'squat' && none[0][4] === LIGHT_BAR, 'nothing allowed: a plain line, never a blank');

// Every programme x real kit x sore areas: no 20 kg start unless nothing lighter is allowed, no lost or doubled exercise.
const KITS = [[], ['barbell'], ['barbell', 'bench'], ['barbell', 'dumbbells', 'bench'], ['barbell', 'machines'], ['barbell', 'bands'], ['dumbbells'], ['none']], pains = [[], ['knee'], ['shoulder'], ['back']];
let days = 0, bars = 0; const left = {};
for (const p of PROGRAMS) for (const d of p.plan || []) for (const have of KITS) for (const pain of pains) {
  const base = personal.personalDay(d.items, LIB, { have, pain, avoid: [], impact: [], must: [] }).items;
  const allow = id => !!LIB[id] && personal.canDo(LIB, id, have) && !personal.hurts(LIB, id, pain), o = { profile: newb, lib: LIB, ok: allow };
  const out = lighterStart(beginnerHinge(base, o), o); days++;
  if (out.length !== base.length) ok(false, `${p.id}: an exercise was lost`);
  const ids = out.map(x => x[0]), was = base.map(x => x[0]);
  if (ids.length - new Set(ids).size > was.length - new Set(was).size) ok(false, `${p.id} ${d.name}: doubled`);
  out.forEach((x, i) => {
    if (x[0] !== was[i] && !allow(x[0])) ok(false, `${p.id}: ${x[0]} is not allowed today`);
    if (x[1] !== base[i][1]) ok(false, `${p.id}: sets changed`);
    if (slotOf(x[0], LIB)) { bars++; left[slotOf(x[0], LIB)] = (left[slotOf(x[0], LIB)] || 0) + 1; if (LADDER[slotOf(x[0], LIB)].some(y => allow(y) && !ids.includes(y))) ok(false, `${p.id}: ${x[0]} kept with a lighter version free`); if (!x[4]) ok(false, `${p.id}: ${x[0]} kept with no line`); }
  });
}
ok(days > 2000, 'days checked'); console.log(`${days} days; bar kept with its line: ${bars}`, left);
console.log(`${n} passed, ${bad} failed`); if (bad) process.exit(1);
