// 26 Dec 2026: the demo lifters move by the clock, so a slow screen used to skip parts of a rep and the same demo set
// counted anywhere from 0 to 10 reps. tests/e2e.cjs then failed on a busy computer ("demo set: 10 reps, 7 clean").
// This runs the real rep engine at slow and stalling frame rates: the count must not depend on the computer.
import { EXERCISES, RepEngine } from '../js/exercises.js';
import { HipThrustDemo, SquatDemo, BenchDemo, demoTimes, STALL_MS } from '../js/demo.js';
import { OneEuro, viewOf, jointVisibility, VIS_MIN } from '../js/angles.js';

let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : '  ' + detail}`); if (!ok) fails++; };
const KEYS = ['knee', 'hip', 'elbow', 'torsoLean', 'heelLift', 'shY', 'hipY', 'spineBend', 'leanBack', 'shoulder'];

function count(Demo, id, gap, times = demoTimes) {
  const ex = EXERCISES[id], demo = new Demo(), smooth = new OneEuro(); let eng = null, now = 0, last = null;
  for (let i = 0; !demo.done && now < 200e3; i++) {
    for (const t of times(last, now)) {
      const px = demo.frame(t); last = t;
      eng ||= new RepEngine(ex, ex.view === 'either' ? viewOf(px) : ex.view, null, { autoView: true });
      const raw = ex.metrics(px, eng.view, eng.lockedSide?.()), m = { ...raw };
      for (const k of KEYS) if (raw[k] != null) m[k] = smooth.push(k, raw[k], t);
      m.unsure = jointVisibility(px, ex.primary, eng.view) < VIS_MIN;
      eng.update(m, t);
      if (demo.done) break;
    }
    now += gap(i);
  }
  return { reps: eng.reps, clean: eng.goodReps, secs: Math.round(now / 1000) };
}

const slow = { '15 a second': () => 67, '5 a second': () => 200, '2 a second': () => 500, '30 a second with 2.5 s stalls': i => (i % 60 === 59 ? 2500 : 33), 'uneven, 30 to 900 ms': i => 30 + (i * 397) % 870 };
for (const [Demo, id] of [[HipThrustDemo, 'hipThrust'], [SquatDemo, 'squat'], [BenchDemo, 'bench']]) {
  const want = count(Demo, id, () => 1000 / 60);
  check(`${id}: the demo counts reps on a quiet computer (${want.reps} reps, ${want.clean} clean)`, want.reps > 0);
  if (id === 'hipThrust') check('hipThrust: 10 reps, 7 clean', want.reps === 10 && want.clean === 7, JSON.stringify(want));
  for (const [name, gap] of Object.entries(slow)) {
    const got = count(Demo, id, gap);
    check(`${id}: same count at ${name}`, got.reps === want.reps && got.clean === want.clean, JSON.stringify({ want, got }));
    check(`${id}: and no slower at ${name}`, got.secs <= want.secs + 3, JSON.stringify({ want, got }));
  }
}
check('without the catch-up a slow screen loses reps (the fault this guards)', count(HipThrustDemo, 'hipThrust', () => 200, (l, n) => [n]).reps < 10);
check('a normal frame is passed through untouched', demoTimes(1000, 1017).join() === '1017' && demoTimes(null, 5).join() === '5');
check('one catch-up never covers more than the cap', demoTimes(0, 60000).at(-1) === STALL_MS);
console.log(fails ? `\n${fails} failed` : '\nall demo checks pass');
process.exit(fails ? 1 : 0);
