// 20 Dec 2026 (kit patch 03, QK Studio brief §06): first-set Keep / Accept / Edit. The increase ceiling it checks is a
// 28 Dec 2026: QK approved the new ceiling ("yes, build it with all four rules"): about 10%, or one plate or dumbbell when that is
// bigger, instead of 5%. Only the ceiling numbers below changed (105 → 110, 20 → 22.5, 1 → 2.5); every block is as it was.
// Synthetic first-set data only. Run from the project root with node tests/first-load-choice.test.mjs.
import assert from 'node:assert/strict';
import { calibration, choiceKey, resolveCalibration, readCalibration } from '../js/set-coach.js';
import * as prog from '../js/progression.js';
const sample = { kg: 100, reps: 8, target: 8, rir: 4, ex: 'squat', at: Date.now(), workoutId: 'a', manual: true };
const opts = { target: 8, cls: 'big-lower', capKg: 130, mayRaise: true };
const p = calibration(sample, opts);
assert.equal(p.offer, 110);
assert.equal(resolveCalibration(p, 'accept'), 110);
assert.equal(resolveCalibration(p, 'keep'), 100);
assert.equal(resolveCalibration(p, 'edit', 102.5), 102.5);
for (const n of [0,-1,NaN,Infinity,102.7,112.5,125]) assert.equal(resolveCalibration(p, 'edit', n), null);
for (const state of [{ pain:true },{ discomfort:true },{ good:6,manual:false },{ unsure:2,manual:false,good:8 },
  { manual:false,good:8,edited:true },{ vl:.37 },{ vl:NaN },{ reps:7 },{ rir:2.5 },{ rir:1 }]) {
  const q = calibration({ ...sample,...state }, opts);
  assert.ok(q.offer <= sample.kg && q.limit <= sample.kg);
}
for (const state of [{ type:'W' },{ type:'F' },{ type:'D' },{ demo:true },{ guided:true },{ past:true },
  { kg:0 },{ kg:NaN },{ reps:-1 },{ reps:NaN },{ rir:null },{ rir:Infinity }]) {
  assert.equal(calibration({ ...sample,...state }, opts), null);
}
assert.equal(calibration(sample,{ ...opts,mayRaise:undefined }).offer,100);
assert.equal(calibration(sample,{ ...opts,capKg:82.5 }).offer,82.5);
assert.equal(calibration({ ...sample,kg:20 },opts).offer,22.5);
assert.equal(calibration({ ...sample,kg:1 },opts).offer,2.5);
assert.ok(calibration({ ...sample,rir:0 },opts).offer < sample.kg);
const commit = (action,kg) => ({ ...sample,nextLoad:{ key:choiceKey(sample),action,kg } });
const saved = JSON.parse(JSON.stringify(commit('accept',110)));
assert.equal(readCalibration(saved,p),110);
assert.equal(readCalibration(commit('keep',100),p),100);
assert.equal(readCalibration(commit('edit',97.5),p),97.5);
assert.equal(readCalibration(commit('accept',125),p),100);
assert.equal(readCalibration(saved,calibration(saved,{ ...opts,mayRaise:false })),100);
assert.equal(readCalibration(saved,calibration(saved,{ ...opts,capKg:90 })),90);
for (const state of [{ workoutId:'b' },{ kg:120 },{ ex:'press' },{ reps:3 },{ at:0 },{ editedAt:5 },{ type:'W' }])
  assert.equal(readCalibration({ ...saved,...state },p),null);
// Sweep pounds and kilograms across plate sizes, including minimum-plate rounding.
let checked = 0;
for (const unit of ['kg','lb']) for (const cls of ['big-lower','big-upper','mid','small']) for (const micro of [true,false])
for (const rir of [0,1,1.5,2.5,3.5,4,6]) for (const value of [0.25,1,4,7.5,12,20,45,70,100,150,230])
for (const reps of [3,8,12,25]) for (const mayRaise of [false,true]) {
  const kg = prog.fromUnit(value,unit);
  const q = calibration({ ...sample,kg,rir,reps },{ ...opts,unit,cls,micro,mayRaise,capKg:kg*2 });
  assert.ok(q.offer <= Math.max(kg*1.1,prog.nextUp(kg,{ cls,unit,micro }))+1e-8);
  if (!mayRaise || rir < 3.5 || reps < 8) assert.ok(q.offer <= kg+1e-8);
  checked++;
}
console.log(checked + ' load combinations plus decline, stale, edit, reload and recovery cases passed.');
