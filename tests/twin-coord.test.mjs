// 25 Dec 2026 (Digital Twin brief, section 03): the contracts and the bounded dispatcher in js/twin-coord.js.
import assert from 'node:assert/strict';
import { contribution, collect, planTasks, transition, reconcile, rank, makeDispatcher, isOpen, MOVES, TASK_STATES, publicDepartments } from '../js/twin-coord.js';
let n = 0; const t = async (name, f) => { try { await f(); n++; } catch (e) { console.error('FAIL', name); throw e; } };
const now = Date.UTC(2026, 11, 25, 8), day = '2026-12-25', sub = 'u1';
const base = (o = {}) => ({ dept: 'sleep', subject: sub, id: 'last-night', kind: 'observation', rev: '1', at: now - 3600e3, value: 6.5, unit: 'h', purposes: ['today-plan'], label: 'Slept 6.5 hours', ...o });
const perm = { version: 3, on: true, cats: { sleep: true, training: true, food: true } };

await t('a valid contribution is frozen and normalised', () => {
  const r = contribution(base(), { subject: sub, now }); assert.equal(r.ok, true); assert.ok(Object.isFrozen(r.c)); assert.equal(r.c.status, 'ok'); assert.equal(r.c.quality, 'unknown');
});
await t('refusals: other member, future, expired, unknown department, no purpose, no label, missing value', () => {
  const why = o => contribution(base(o), { subject: sub, now }).why;
  assert.equal(why({ subject: 'u2' }), 'other-subject'); assert.equal(why({ at: now + 3600e3 }), 'future'); assert.equal(why({ expiresAt: now - 1 }), 'expired');
  assert.equal(why({ dept: 'astrology' }), 'unknown-department'); assert.equal(why({ purposes: ['marketing'] }), 'no-purpose'); assert.equal(why({ label: '' }), 'no-label');
  assert.equal(why({ value: undefined }), 'no-value'); assert.equal(why({ value: NaN }), 'bad-value'); assert.equal(why({ kind: 'verdict' }), 'unknown-kind'); assert.equal(why({ status: 'fine' }), 'unknown-status');
});
await t('missing is a status, never a value: unavailable needs no value and is not "ok"', () => {
  const r = contribution(base({ status: 'unavailable', value: undefined }), { subject: sub, now }); assert.equal(r.ok, true); assert.equal(r.c.value, null); assert.equal(r.c.status, 'unavailable');
});
await t('a safety purpose is only ever a restriction', () => {
  assert.equal(contribution(base({ purposes: ['safety'] }), { subject: sub, now }).why, 'safety-is-restriction-only');
  assert.equal(contribution(base({ kind: 'restriction', purposes: ['safety'], action: 'start-workout', value: undefined }), { subject: sub, now }).ok, true);
});
await t('without permission only restrictions and a department\'s own basic fact pass', () => {
  const list = [base(), base({ dept: 'cycle', id: 'c1' }), base({ dept: 'bloods', id: 'b1', kind: 'restriction', action: 'start-workout', purposes: ['safety'], value: undefined, label: 'An urgent finding is open' }), { ...base({ dept: 'training', id: 's1', label: 'Session planned' }), own: true }];
  const off = collect(list, { subject: sub, now, permission: { version: 1, on: false, cats: {} } });
  assert.deepEqual(off.accepted.map(c => c.dept).sort(), ['bloods', 'training']);
  assert.equal(off.refused.filter(x => x.why === 'no-permission').length, 2);
  assert.equal(off.byDept.sleep.withheld, true); assert.match(off.byDept.sleep.line, /not allowed/);
  const on = collect(list, { subject: sub, now, permission: perm }); assert.deepEqual(on.accepted.map(c => c.dept).sort(), ['bloods', 'sleep', 'training']); // cycle still not allowed
});
await t('order of arrival never changes the result; a duplicate id is refused', () => {
  const a = [base(), base({ dept: 'training', id: 's1' }), base({ dept: 'food', id: 'f1' })];
  const x = collect(a, { subject: sub, now, permission: perm }), y = collect([...a].reverse(), { subject: sub, now, permission: perm });
  assert.deepEqual(x.vector, y.vector); assert.deepEqual(x.accepted, y.accepted);
  assert.equal(collect([base(), base()], { subject: sub, now, permission: perm }).refused[0].why, 'duplicate');
});
await t('"no action needed" and "no recent information" are different', () => {
  const r = collect([base(), base({ dept: 'food', id: 'f1', status: 'unavailable', value: undefined, label: 'No meals logged today' })], { subject: sub, now, permission: perm });
  assert.equal(r.byDept.sleep.line, 'No action needed.'); assert.equal(r.byDept.food.line, 'No recent information.');
});
const prop = (o = {}) => base({ dept: 'training', id: 'short-20', kind: 'proposal', action: 'shorter-today', value: undefined, label: 'A 20-minute version of today', task: { op: 'preview-shorter', args: { minutes: 20 }, expect: 'a shorter session you accept', minutes: 20, need: 'timed' }, ...o });
const ask = base({ dept: 'food', id: 'logged-elsewhere', kind: 'check', value: undefined, label: 'Did you log today\'s meals somewhere else?', task: { op: 'ask-logged-elsewhere', args: {}, need: 'follow-up' } });
await t('tasks: deterministic ids, a check waits for input, a proposal is proposed', () => {
  const acc = collect([prop(), ask], { subject: sub, now, permission: perm }).accepted;
  const a = planTasks(acc, { subject: sub, day, decisionRev: 2 }), b = planTasks([...acc].reverse(), { subject: sub, day, decisionRev: 2 });
  assert.deepEqual(a.map(x => x.id).sort(), b.map(x => x.id).sort()); assert.equal(a.find(x => x.dept === 'food').state, 'awaiting-input'); assert.equal(a.find(x => x.dept === 'training').state, 'proposed');
  assert.equal(rank(a)[0].dept, 'food'); // a follow-up comes before a timed offer
});
await t('transitions: every state has a row, end states go nowhere, a tap is not completion', () => {
  for (const s of TASK_STATES) assert.ok(Array.isArray(MOVES[s]));
  const [task] = planTasks(collect([prop()], { subject: sub, now, permission: perm }).accepted, { subject: sub, day, endOfDay: now + 10 * 3600e3 });
  assert.equal(transition(task, 'completed', { now, by: 'member' }).reason, 'not-allowed');
  const acc = transition(task, 'accepted', { now, by: 'member' }); assert.equal(acc.ok, true);
  assert.equal(transition(acc.task, 'completed', { now, by: 'member' }).reason, 'no-evidence');
  assert.equal(transition(acc.task, 'completed', { now, by: 'member', evidence: 'tap' }).reason, 'no-evidence');
  const fin = transition(acc.task, 'completed', { now, by: 'department', evidence: 'workout:w1' }); assert.equal(fin.ok, true); assert.equal(isOpen(fin.task), false);
  assert.equal(transition(fin.task, 'proposed', { now }).reason, 'not-allowed');
  assert.equal(transition(task, 'accepted', { now: now + 11 * 3600e3 }).reason, 'expired');
  assert.equal(transition(acc.task, 'accepted', { now }).reason, 'already');
});
await t('reconcile: declined stays declined; changed facts supersede; day rollover expires without a penalty', () => {
  const fresh = planTasks(collect([prop(), ask], { subject: sub, now, permission: perm }).accepted, { subject: sub, day, endOfDay: now + 10 * 3600e3 });
  let r = reconcile({}, fresh, { now, day }); assert.equal(r.tasks.length, 2);
  const tid = fresh.find(x => x.dept === 'training').id; r.store[tid].state = 'declined';
  r = reconcile(r.store, fresh, { now, day }); assert.equal(r.tasks.find(x => x.id === tid).state, 'declined'); assert.equal(isOpen(r.tasks.find(x => x.id === tid)), false);
  const only = fresh.filter(x => x.dept !== 'food'); r = reconcile(r.store, only, { now, day });
  assert.equal(r.store[fresh.find(x => x.dept === 'food').id].state, 'superseded');
  const next = reconcile(r.store, [], { now: now + 86400e3, day: '2026-12-26' });
  assert.ok(Object.values(next.store).every(s => ['declined', 'superseded', 'expired'].includes(s.state)));
  assert.ok(!JSON.stringify(next).match(/missed|failed|penalt/i));
});
await t('reconcile: a blocked action blocks its task and unblocking restores it; completion stands only with its proof', () => {
  const fresh = planTasks(collect([prop()], { subject: sub, now, permission: perm }).accepted, { subject: sub, day, endOfDay: now + 10 * 3600e3 });
  let r = reconcile({}, fresh, { now, day, blockedActions: ['shorter-today'] }); assert.equal(r.tasks[0].state, 'blocked');
  r = reconcile(r.store, fresh, { now, day }); assert.equal(r.tasks[0].state, 'proposed');
  r.store[fresh[0].id] = { ...r.store[fresh[0].id], state: 'completed', evidence: 'workout:w1' };
  const again = planTasks(collect([prop({ rev: '2' })], { subject: sub, now, permission: perm }).accepted, { subject: sub, day, endOfDay: now + 10 * 3600e3 });
  // 26 Dec 2026 (launch audit T17), changed on purpose: this used to expect 'completed' with the proof gone. A corrected
  // or removed workout must not stay "Done"; the earlier completion is kept as history instead.
  const back = reconcile(r.store, again, { now, day }); assert.equal(back.tasks[0].state, 'proposed'); assert.equal(back.tasks[0].evidence, null); assert.equal(back.store[fresh[0].id].past[0].evidence, 'workout:w1');
});
// Dispatcher
const mk = (o = {}) => ({ id: 'task:u1:d:training:x', dept: 'training', op: 'preview-shorter', args: { minutes: 20 }, subject: sub, decisionRev: 2, permissionVersion: 3, state: 'proposed', idem: 'k1', action: 'shorter-today', ...o });
const cur = (o = {}) => ({ current: () => ({ subject: sub, decisionRev: 2, permissionVersion: 3, permitted: () => true, ...o }) });
await t('dispatcher: registered operations only; text can never be an operation', async () => {
  let ran = 0; const D = makeDispatcher({ training: { 'preview-shorter': { validate: a => (a.minutes >= 20 ? true : 'too-short'), run: () => { ran++; return 'ok'; } } } });
  assert.equal((await D.dispatch(mk({ op: 'eval' }), cur())).reason, 'unregistered');
  assert.equal((await D.dispatch(mk({ dept: 'constructor', op: 'constructor' }), cur())).reason, 'unregistered');
  assert.equal((await D.dispatch(mk({ op: '__proto__' }), cur())).reason, 'unregistered');
  assert.equal((await D.dispatch(mk({ args: { minutes: 5 }, idem: 'k0' }), cur())).reason, 'invalid');
  assert.equal(ran, 0);
  const r = await D.dispatch(mk(), cur()); assert.equal(r.ok, true); assert.equal(ran, 1);
});
await t('dispatcher: one effect for duplicate taps, in flight and afterwards', async () => {
  let ran = 0; const D = makeDispatcher({ training: { 'preview-shorter': { run: async () => { ran++; await new Promise(r => setTimeout(r, 5)); return ran; } } } });
  const [a, b] = await Promise.all([D.dispatch(mk(), cur()), D.dispatch(mk(), cur())]); const c = await D.dispatch(mk(), cur());
  assert.equal(ran, 1); assert.equal(a.value, 1); assert.equal(b.duplicate, true); assert.equal(c.duplicate, true);
});
await t('dispatcher: another member, an old revision, a withdrawn permission or a blocked action never runs', async () => {
  let ran = 0; const D = makeDispatcher({ training: { 'preview-shorter': { run: () => { ran++; } } } });
  assert.equal((await D.dispatch(mk(), cur({ subject: 'u2' }))).reason, 'stale'); assert.equal((await D.dispatch(mk(), cur({ decisionRev: 3 }))).reason, 'stale');
  assert.equal((await D.dispatch(mk(), cur({ permissionVersion: 4 }))).reason, 'stale'); assert.equal((await D.dispatch(mk(), cur({ permitted: () => false }))).reason, 'blocked');
  assert.equal((await D.dispatch(mk({ state: 'declined' }), cur())).reason, 'closed'); assert.equal(ran, 0);
});
await t('dispatcher: a late answer after a switch or a new restriction is dropped', async () => {
  let who = sub, ok = true; const ctx = { current: () => ({ subject: who, decisionRev: 2, permissionVersion: 3, permitted: () => ok }) };
  const D = makeDispatcher({ training: { 'preview-shorter': { run: async () => { await new Promise(r => setTimeout(r, 5)); return 'late'; } } } });
  const p = D.dispatch(mk(), ctx); who = 'u2'; assert.equal((await p).reason, 'stale');
  who = sub; const q = D.dispatch(mk({ idem: 'k2' }), ctx); ok = false; assert.equal((await q).reason, 'blocked');
});
await t('dispatcher: timeout, bounded retries, loops and depth', async () => {
  let tries = 0; const slow = makeDispatcher({ training: { 'preview-shorter': { run: () => { tries++; return new Promise(() => {}); } } } }, { timeoutMs: 10, maxRetries: 1 });
  assert.equal((await slow.dispatch(mk(), cur())).reason, 'timeout'); assert.equal(tries, 2);
  let fails = 0; const bad = makeDispatcher({ training: { 'preview-shorter': { run: () => { fails++; throw new Error('x'); } } } }, { maxRetries: 2 });
  assert.equal((await bad.dispatch(mk(), cur())).reason, 'failed'); assert.equal(fails, 3);
  const loop = makeDispatcher({ training: { 'preview-shorter': { run: (a, x) => x.dispatch(mk({ idem: 'inner' })) } } });
  assert.equal((await loop.dispatch(mk(), cur())).value.reason, 'loop');
  let depth = 0; const deep = makeDispatcher({ training: { 'preview-shorter': { run: (a, x) => { depth++; return x.dispatch(mk({ id: 'task:' + depth, idem: 'd' + depth })); } } } }, { maxDepth: 3 });
  await deep.dispatch(mk(), cur()); assert.equal(depth, 3);
});
await t('a shared screen gets names and "restricted" only', () => {
  const r = collect([base({ dept: 'bloods', id: 'b1', kind: 'restriction', action: 'start-workout', purposes: ['safety'], value: undefined, label: 'An urgent finding is open', privateLabel: 'Potassium result' })], { subject: sub, now });
  const pub = publicDepartments(r.byDept); assert.deepEqual(Object.keys(pub[0]).sort(), ['dept', 'name', 'restricted']); assert.ok(!JSON.stringify(pub).includes('Potassium'));
});
console.log(`twin-coord: all ${n} pass`);
