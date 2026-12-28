// The phone/watch workout contract (js/workoutsync.js), against the master brief's required device checks.
// Mock devices only: this proves the receiving and merging logic, not that a real watch did anything.
// Run: TZ=Asia/Dubai node tests/workoutsync.test.mjs
import * as WS from '../js/workoutsync.js';

let pass = 0, fail = 0;
const ok = (n, c, d = '') => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${!c ? '  — ' + JSON.stringify(d) : ''}`); };
const shuffle = a => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = (i * 7 + 3) % (i + 1); [b[i], b[j]] = [b[j], b[i]]; } return b; };

const A = 'acct-a', B = 'acct-b';
const dev = (device, account = A) => ({ clock: { seq: 0 }, base: { device, account } });
const phone = dev('phone'), watch = dev('watch');
const W1 = 'w-1', W2 = 'w-2';
const mk = (d, workoutId, type, f = {}) => WS.op(d.clock, { ...d.base, workoutId }, { type, ...f });

// The acceptance workout: started on the phone, two exercises, continued on the watch with the phone away.
const log0 = [
  mk(phone, W1, 'start', { name: 'Upper A', unit: 'kg' }),
  mk(phone, W1, 'addExercise', { exId: 'e1', key: 'bench', name: 'Bench press' }),
  mk(phone, W1, 'addExercise', { exId: 'e2', key: 'row', name: 'Cable row' }),
];
WS.observeClock(watch.clock, log0);
const offline = [
  mk(watch, W1, 'logSet', { exId: 'e1', setId: 's1', kg: 60, reps: 8 }),
  mk(watch, W1, 'rest', { deadline: Date.parse('2026-12-13T18:03:00') }),
  mk(watch, W1, 'logSet', { exId: 'e1', setId: 's2', kg: 62.5, reps: 8 }),
  mk(watch, W1, 'logSet', { exId: 'e1', setId: 's3', kg: 62.5, reps: 7 }),
  mk(watch, W1, 'deleteSet', { setId: 's3' }), // undo an accidental tap
  mk(watch, W1, 'swapExercise', { exId: 'e2', key: 'dbrow', name: 'Dumbbell row' }),
  mk(watch, W1, 'pause'), mk(watch, W1, 'resume'),
  mk(watch, W1, 'logSet', { exId: 'e2', setId: 's4', kg: 24, reps: 10 }),
  mk(watch, W1, 'finish'),
];
let phoneLog = log0, r = WS.merge(phoneLog, offline, A); phoneLog = r.log; WS.observeClock(phone.clock, offline); // the protocol: observe on receive
let w = WS.replay(phoneLog)[W1];
ok('reconnect: one finished workout with the right sets (accidental tap undone)', w.status === 'finished' && WS.setsOf(w).map(s => s.setId).join() === 's1,s2,s4', WS.setsOf(w));
ok('…the swapped exercise is kept, with what it replaced', w.exercises.e2.key === 'dbrow' && w.exercises.e2.swappedFrom === 'row');
ok('…both devices are recorded as sources', w.devices.join() === 'phone,watch');

r = WS.merge(phoneLog, offline, A);
ok('repeated delivery adds nothing', r.added === 0);
ok('out-of-order delivery gives the same workout', JSON.stringify(WS.setsOf(WS.replay(shuffle([...log0, ...offline]))[W1])) === JSON.stringify(WS.setsOf(w)));

// Simultaneous edits of the same set, from phone and watch while disconnected.
const e1 = mk(phone, W1, 'editSet', { setId: 's2', field: 'kg', value: 65 });
const e2 = mk(watch, W1, 'editSet', { setId: 's2', field: 'kg', value: 60 });
const both = WS.replay([...phoneLog, e1, e2])[W1], bothRev = WS.replay([e2, ...phoneLog, e1])[W1];
ok('simultaneous edits: one deterministic winner in any order', both.sets.s2.kg === bothRev.sets.s2.kg, [both.sets.s2.kg, bothRev.sets.s2.kg]);
ok('…and the losing value is kept as a conflict, never silently dropped', both.conflicts.length === 1 && [65, 60].includes(both.conflicts[0].lost), both.conflicts);
const ed = mk(watch, W1, 'editSet', { setId: 's3', field: 'kg', value: 70 });
ok('an edit to a deleted set does not bring it back', !WS.replay([...phoneLog, ed])[W1].sets.s3);

// A second workout with the same lift starts clean; two genuine same-day sessions stay two.
const second = [mk(phone, W2, 'start', { name: 'Upper A', unit: 'kg' }), mk(phone, W2, 'addExercise', { exId: 'e1', key: 'bench', name: 'Bench press' })];
const all = WS.replay([...phoneLog, ...second]);
ok('a second workout using the same lift starts with no sets', WS.setsOf(all[W2]).length === 0 && WS.setsOf(all[W1]).length === 3);
const h = WS.history(all, [{ start: all[W1].start, end: all[W1].end, meta: { workoutId: W1 }, sourceName: 'Apple Health' }, { start: all[W1].start + 60e3, end: all[W1].end, meta: {}, sourceName: 'Apple Watch' }]);
ok('the exported copy coming back from Apple Health is not counted twice', h.filter(x => x.workoutId === W1).length === 1);
ok('a genuinely separate imported workout at an overlapping time is kept', h.some(x => x.source === 'import' && x.workoutId === null));

// Accounts, units, timers, revoke.
const intruder = WS.op({ seq: 99 }, { device: 'watch', account: B, workoutId: W1 }, { type: 'logSet', exId: 'e1', setId: 'sx', kg: 100, reps: 1 });
r = WS.merge(phoneLog, [intruder], A);
ok('another account\'s operation is refused, not merged', r.added === 0 && r.dropped.length === 1);
ok('kg ↔ lb: 62.5 kg shows as 137.8 lb and back within rounding', WS.fromKg(62.5, 'lb') === 137.8 && Math.abs(WS.toKg(137.8, 'lb') - 62.5) < 0.05);
const lbW = WS.replay([WS.op({ seq: 0 }, { device: 'watch', account: A, workoutId: 'w-lb' }, { type: 'start', unit: 'lb' }), WS.op({ seq: 1 }, { device: 'watch', account: A, workoutId: 'w-lb' }, { type: 'logSet', exId: 'e', setId: 'a', kg: WS.toKg(135, 'lb'), reps: 5 })])['w-lb'];
ok('sets are stored in kg and shown in the workout\'s unit', Math.abs(lbW.sets.a.kg - 61.23) < 0.01 && WS.setsOf(lbW)[0].shown === 135);
const restW = WS.replay([...log0, offline[0], offline[1]])[W1];
ok('rest timer survives a restart: worked out from the stored deadline', WS.restLeft(restW, Date.parse('2026-12-13T18:02:00')) === 60 && WS.restLeft(restW, Date.parse('2026-12-13T18:05:00')) === 0);
ok('finishing clears the rest timer', w.rest === null);
const acked = new Set(log0.map(o => o.opId));
ok('revoke during sync: unsent private changes are dropped, confirmed history kept', WS.revoke([...log0, ...offline], acked).length === log0.length);

// Midnight and time zones: identity, not the clock, holds a workout together.
const late = dev('watch'); const lateOps = [WS.op(late.clock, { ...late.base, workoutId: 'w-late' }, { type: 'start' })];
lateOps[0].at = Date.parse('2026-12-13T23:54:00'); const s = WS.op(late.clock, { ...late.base, workoutId: 'w-late' }, { type: 'logSet', exId: 'e', setId: 'z', kg: 40, reps: 8 }); s.at = Date.parse('2026-12-14T00:03:00');
ok('a set logged after midnight stays in the workout that started before it', WS.setsOf(WS.replay([...lateOps, s])['w-late']).length === 1);

ok('device status says what the watch really does, last sync and how to disconnect', (d => d.connected && /logs sets/.test(d.text) && d.disconnect)(WS.deviceStatus({ name: 'Apple Watch', capabilities: ['live'], lastSync: 1 })));
ok('no watch: the phone is enough, no setup wall', /Everything works on the phone/.test(WS.deviceStatus(null).text));

console.log(fail ? `workoutsync: ${fail} of ${pass + fail} FAILED` : `workoutsync: all ${pass} pass`);
process.exit(fail ? 1 : 0);
