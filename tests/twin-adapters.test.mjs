// 25 Dec 2026 (Digital Twin brief, section 03, contract A): what the departments hand to the decision.
import assert from 'node:assert/strict';
import { contributions } from '../js/twin-adapters.js';
import { collect } from '../js/twin-coord.js';
let n = 0; const t = (name, f) => { f(); n++; };
const now = Date.UTC(2026, 11, 25, 8), member = 'u1';
const session = { id: 's1', planned: true, minutes: 45, fullMinutes: 45, started: false, done: false };
const all = { version: 1, on: true, cats: { sleep: true, food: true, mind: true, hydration: true } };
const run = (f, permission = { version: 0, on: false, cats: {} }) => collect(contributions({ now, member, ...f }), { subject: member, now, permission });
t('every contribution passes the contract', () => {
  const r = run({ session, also: [{ kind: 'run', title: 'Easy 5 km', done: false }, { kind: 'rehab', title: 'Knee', done: true }], checkin: null, brain: { changes: [{ setting: 'intensity', value: 'light' }], locked: true }, timeChosen: 20, sleep: { hours: 6.4, source: 'recorded' }, meals: 2, water: { ml: 750 }, mood: { score: 3, at: now } }, all);
  assert.deepEqual(r.refused, []); assert.ok(r.accepted.length >= 9);
});
t('a phone-only member with nothing logged still gets a plan and honest gaps', () => {
  const r = run({ session, checkin: null, sleep: null, meals: 0, mood: null }, all);
  assert.equal(r.byDept.training.offered.length, 1); assert.equal(r.byDept.sleep.line, 'No recent information.'); assert.equal(r.byDept.food.line, 'No recent information.');
  assert.ok(!r.accepted.some(c => c.value === 0)); // missing is never zero
  assert.match(r.byDept.food.missing[0], /not a missed meal/);
});
t('no session planned is said as that, never as a workout', () => {
  const r = run({ session: null, checkin: null }); assert.deepEqual(r.byDept.training.states, ['not-applicable']); assert.equal(r.byDept.training.offered.length, 0);
  assert.ok(!r.accepted.some(c => c.task && c.dept === 'training')); assert.ok(!r.accepted.some(c => c.kind === 'check')); // no question when no session depends on it
});
t('the check-in question is asked only while it can still shape the session, and never while training is off', () => {
  assert.ok(run({ session, checkin: null }).accepted.some(c => c.kind === 'check'));
  assert.ok(!run({ session: { ...session, started: true }, checkin: null }).accepted.some(c => c.kind === 'check'));
  assert.ok(!run({ session, checkin: { at: now - 5, level: 'go' } }).accepted.some(c => c.kind === 'check'));
  assert.ok(!run({ session, checkin: null, exerciseOff: true }).accepted.some(c => c.kind === 'check'));
});
t('a finished session is completed only by Training\'s own record', () => {
  const c = contributions({ now, member, session: { ...session, done: true } }).find(x => x.dept === 'training'); assert.equal(c.task.done, 'session:s1');
  assert.equal(contributions({ now, member, session }).find(x => x.dept === 'training').task.done, null);
});
t('without the member\'s choice, sleep, food and mood are refused; with it they are used', () => {
  const f = { session, checkin: null, sleep: { hours: 7, source: 'reported' }, meals: 1, mood: { score: 4, at: now } };
  const off = run(f); assert.ok(off.byDept.sleep.withheld && off.byDept.food.withheld && off.byDept.mind.withheld);
  const on = run(f, all); assert.equal(on.byDept.sleep.facts.length, 1); assert.match(on.byDept.sleep.facts[0], /as you entered it/);
});
t('private departments never appear, and private day-plan changes are left out', () => {
  const r = run({ session, checkin: null, brain: { changes: [{ setting: 'cycle', value: 'x', private: true }] } }, all);
  for (const d of ['cycle', 'bloods', 'longevity', 'genes', 'skin', 'supplements']) assert.equal(r.byDept[d], undefined);
  assert.ok(!JSON.stringify(r.accepted).includes('cycle'));
});
t('a department the caller did not look at sends nothing', () => { const r = run({ session }); assert.equal(r.byDept.sleep, undefined); assert.equal(r.byDept.food, undefined); assert.equal(r.byDept.checkin, undefined); });
console.log(`twin-adapters: all ${n} pass`);
