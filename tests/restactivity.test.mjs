// Lock-screen / Dynamic Island rest timer (js/restactivity.js) with a stand-in for the iPhone plugin.
// Run: node tests/restactivity.test.mjs
import * as RA from '../js/restactivity.js';

let fails = 0;
const check = (name, ok, extra = '') => { if (!ok) { fails++; console.log('FAIL', name, extra); } };
const now = Date.UTC(2026, 11, 9, 10, 0, 0);

// No plugin (browser, Android, Node): nothing happens and nothing throws.
RA._setPlugin(null);
check('not supported without the native app', RA.supported() === false);
check('start is a no-op on the web', (await RA.startRest(90, { exercise: 'Bench press', now })) === false);
check('update is a no-op on the web', (await RA.updateRest(60)) === false);
check('end is a no-op on the web', (await RA.endRest()) === false);

// A fake plugin that records calls and answers slowly, so ordering is really tested.
function fakePlugin({ started = true, delay = 5, failStart = false } = {}) {
  const calls = [];
  const wait = () => new Promise(r => setTimeout(r, delay));
  return { calls,
    async start(o) { calls.push(['start', o]); await wait(); if (failStart) throw new Error('not allowed'); return { started }; },
    async update(o) { calls.push(['update', o]); await wait(); return { updated: true }; },
    async end() { calls.push(['end']); await wait(); } };
}

// Start → +15 s → end, fired without awaiting: they reach the plugin in that order.
let P = fakePlugin(); RA._setPlugin(P);
check('supported with a plugin', RA.supported());
RA.startRest(90, { exercise: 'Bench press', next: 'Next: set 2 · 60 kg × 8', now });
RA.updateRest(105, { now });
await RA.endRest();
check('start, update, end in order', P.calls.map(c => c[0]).join() === 'start,update,end', JSON.stringify(P.calls));
check('start sends the end time in ms', P.calls[0][1].endsAt === now + 90e3);
check('start sends the exercise and next set', P.calls[0][1].exerciseName === 'Bench press' && P.calls[0][1].nextSetText === 'Next: set 2 · 60 kg × 8');
check('+15 s moves the end time', P.calls[1][1].endsAt === now + 105e3);
check('update keeps the next-set text unless given', !('nextSetText' in P.calls[1][1]));

// end with nothing showing does not reach the plugin; neither does update.
P = fakePlugin(); RA._setPlugin(P);
await RA.endRest(); await RA.updateRest(30);
check('end/update with no rest showing stay quiet', P.calls.length === 0);

// A new rest while one is showing: the plugin replaces it (start again), and the final end still goes out once.
P = fakePlugin(); RA._setPlugin(P);
RA.startRest(90, { exercise: 'Squat', now }); RA.startRest(60, { exercise: 'Squat', now }); RA.endRest(); await RA.endRest();
check('two starts then one end', P.calls.map(c => c[0]).join() === 'start,start,end', JSON.stringify(P.calls.map(c => c[0])));

// Zero or negative seconds means "no rest": it ends rather than starts.
P = fakePlugin(); RA._setPlugin(P);
RA.startRest(60, { now }); await RA.startRest(0);
check('startRest(0) ends the rest', P.calls.map(c => c[0]).join() === 'start,end');

// Live Activities off in Settings (started: false): later updates and ends don't reach the plugin.
P = fakePlugin({ started: false }); RA._setPlugin(P);
check('start reports false when the phone says no', (await RA.startRest(90, { now })) === false);
await RA.updateRest(100); await RA.endRest();
check('no update/end after a refused start', P.calls.map(c => c[0]).join() === 'start');

// A plugin error is swallowed (logged) and the queue keeps working.
const warn = console.warn; console.warn = () => {};
P = fakePlugin({ failStart: true }); RA._setPlugin(P);
check('a failing start resolves false', (await RA.startRest(90, { now })) === false);
console.warn = warn;
P.calls.length = 0; const P2 = fakePlugin(); RA._setPlugin(P2);
await RA.startRest(30, { now }); await RA.endRest();
check('the queue recovers after an error', P2.calls.map(c => c[0]).join() === 'start,end');

// The next-set line.
check('same exercise', RA.nextSetText({ sameExercise: true, n: 3, kg: 60, reps: 8 }) === 'Next: set 3 · 60 kg × 8');
check('next exercise in lb', RA.nextSetText({ sameExercise: false, name: 'Squat', kg: 225, reps: 5 }, 'lb') === 'Next: Squat · 225 lb × 5');
check('bodyweight', RA.nextSetText({ sameExercise: true, n: 2, kg: 0, reps: 12 }) === 'Next: set 2 · 12 reps');
check('decimal weight', RA.nextSetText({ sameExercise: true, n: 2, kg: 22.5, reps: 10 }) === 'Next: set 2 · 22.5 kg × 10');
check('nothing left', RA.nextSetText(null) === '');

RA._setPlugin(null);
console.log(fails ? `${fails} FAILED` : 'restactivity: all pass'); process.exit(fails ? 1 : 0);
