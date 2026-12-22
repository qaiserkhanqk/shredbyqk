// Rest timer (js/resttimer.js): real-time countdown, +15 / −15, events, the lifter's own rest per exercise, end beeps.
// Run: node tests/resttimer.test.mjs
import * as R from '../js/resttimer.js';
let pass = 0, fail = 0; const ok = (n, c, got) => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${c || got === undefined ? '' : `  — ${JSON.stringify(got)}`}`); };
const T = 1.7e12;
const t = R.startRest(90, T);
ok('a 90 s rest ends 90 s after it starts', t.endsAt === T + 90000 && t.total === 90);
ok('no rest for 0 or a bad number', R.startRest(0, T) === null && R.startRest(NaN, T) === null && R.startRest(-5, T) === null);
ok('time left comes from the clock', R.leftOf(t, T) === 90 && R.leftOf(t, T + 1000) === 89 && R.leftOf(t, T + 89001) === 1 && R.leftOf(t, T + 90000) === 0);
ok('a phone locked for 40 s shows 40 s less, not the old number', R.leftOf(t, T + 40000) === 50);
ok('never below zero, long after the end', R.leftOf(t, T + 9e6) === 0 && R.isOver(t, T + 9e6) && !R.isOver(t, T + 89999));
ok('no timer reads as over, with nothing left', R.leftOf(null, T) === 0 && R.isOver(null, T));
const plus = R.addRest(t, 15, T + 10000);
ok('+15 s moves the end and the total', R.leftOf(plus, T + 10000) === 95 && plus.total === 105);
const minus = R.addRest(t, -15, T + 10000);
ok('−15 s takes 15 s off', R.leftOf(minus, T + 10000) === 65 && minus.total === 75);
const cut = R.addRest(t, -15, T + 80000);
ok('−15 s with 10 s left ends the rest now, never in the past', cut.endsAt === T + 80000 && R.leftOf(cut, T + 80000) === 0 && cut.total === 80, cut);
ok('adding to no timer is nothing', R.addRest(null, 15, T) === null);
ok('the original timer is not changed by + or −', t.endsAt === T + 90000 && t.total === 90);
ok('fraction runs 0 to 1', R.fraction(t, T) === 0 && Math.abs(R.fraction(t, T + 45000) - 0.5) < 1e-9 && R.fraction(t, T + 2e5) === 1 && R.fraction(null, T) === 1);
ok('clock text', R.fmtRest(90) === '1:30' && R.fmtRest(5) === '0:05' && R.fmtRest(600) === '10:00' && R.fmtRest(0) === 'Ready' && R.fmtRest(0, { ready: 'Go' }) === 'Go');
ok('plain words', R.words(90) === '90 s' && R.words(120) === '2 min' && R.words(150) === '2 min 30 s' && R.words(45) === '45 s' && R.words(60) === '1 min');
// Events from two readings.
ok('ten-second cue fires once when 10 is reached', R.crossed(11, 10).join() === 'ten' && R.crossed(10, 9).length === 0);
ok('a slowed timer that jumps 14 → 8 still gives the cue', R.crossed(14, 8).join() === 'ten');
ok('the end fires once', R.crossed(1, 0).join() === 'over' && R.crossed(0, 0).length === 0);
ok('a jump from 30 s straight to the end gives only "over" (no late ten-second cue)', R.crossed(30, 0).join() === 'over');
ok('a rest of 10 s or less never says "ten seconds"', R.crossed(10, 9).length === 0 && R.crossed(8, 7).length === 0);
// Counting down a whole rest second by second: exactly one of each.
{ let prev = R.leftOf(t, T), ev = []; for (let ms = 1000; ms <= 95000; ms += 1000) { const l = R.leftOf(t, T + ms); ev.push(...R.crossed(prev, l)); prev = l; } ok('a full 90 s rest: one "ten", one "over"', ev.join() === 'ten,over', ev); }
// The lifter's own rest.
ok('bounds: 15 s to 10 min', R.clampRest(5) === 15 && R.clampRest(9999) === 600 && R.clampRest(105) === 105 && R.LIMITS.step === 15);
ok('rest for an exercise: the programme\'s, else 90 s', R.restFor('squat', 180, {}) === 180 && R.restFor('squat', undefined, null) === 90 && R.restFor('squat', 0, {}) === 90);
ok('the lifter\'s own rest wins', R.restFor('squat', 180, { restBy: { squat: 240 } }) === 240 && R.restFor('bench', 120, { restBy: { squat: 240 } }) === 120);
ok('a broken saved value is ignored or made safe', R.restFor('squat', 180, { restBy: { squat: 'x' } }) === 180 && R.restFor('squat', 180, { restBy: { squat: 5000 } }) === 600 && R.restFor('squat', 180, { restBy: { squat: -3 } }) === 180);
{ const P = {}; const r = R.rememberRest(P, 'squat', 105, 90); ok('remembering a rest stores it', r.kept === 105 && P.restBy.squat === 105);
  const r2 = R.rememberRest(P, 'squat', 90, 90); ok('back to the programme\'s rest: nothing is kept', r2.kept === null && !P.restBy, P);
  const r3 = R.rememberRest(P, 'curl', 3, 60); ok('a remembered rest is kept in bounds', r3.kept === 15 && P.restBy.curl === 15);
  ok('no exercise: nothing stored', R.rememberRest({}, '', 100, 90).kept === null);
  ok('no prefs yet: a new object comes back', R.rememberRest(null, 'squat', 120, 90).prefs.restBy.squat === 120); }
ok('ended over 5 s ago (phone locked through the end) is "late": no sound then', !R.isLate(t, T + 90000) && !R.isLate(t, T + 94000) && R.isLate(t, T + 96000) && !R.isLate(null, T));
// End beeps, with a stand-in AudioContext.
{ const made = []; let resumed = 0;
  ok('no audio on this phone: quietly nothing', R.readyBeep() === false && R.beep() === 0);
  globalThis.AudioContext = class { constructor() { this.currentTime = 100; this.destination = {}; } resume() { resumed++; }
    createOscillator() { const o = { frequency: {}, connect() {}, start(t) { o.at = t; }, stop(t) { o.end = t; } }; made.push(o); return o; }
    createGain() { return { gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} }; } };
  ok('the tap that logs a set makes sound possible', R.readyBeep() === true && resumed === 1);
  ok('two short beeps at 880 Hz when the rest ends', R.beep() === 2 && made.length === 2 && made[0].frequency.value === 880 && Math.abs(made[1].at - made[0].at - 0.3) < 1e-9 && made[0].end > made[0].at, made.map(o => o.at));
  R._resetAudio(); globalThis.AudioContext = class { constructor() { throw new Error('blocked'); } };
  const w = console.warn; console.warn = () => {}; ok('sound blocked by the browser: no error reaches the workout', R.readyBeep() === false && R.beep() === 0); console.warn = w;
  delete globalThis.AudioContext;
  let pat = null; Object.defineProperty(globalThis, 'navigator', { value: { vibrate: p => { pat = p; return true; } }, configurable: true });
  ok('vibration uses the end pattern', R.buzz() === true && pat.join() === '220,120,220'); }
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
