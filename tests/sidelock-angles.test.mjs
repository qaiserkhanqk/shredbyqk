// Side-on, the rep engine locks one body side for the set (pickSide). The joint angles must follow that locked side
// too, not whichever side is clearer in each frame (bestSide): when the far leg flickers clearer for a few frames the
// knee angle must not jump to the far leg's. A real turn (the other side clearer for SIDE_SWITCH_FRAMES) still switches.
// Run: node tests/sidelock-angles.test.mjs
import { RepEngine, SIDE_SWITCH_FRAMES } from '../js/exercises.js';
import { exFor } from '../js/library.js';
import { side } from './synth.mjs';
let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + d : ''}`); };

// Near (left) leg as given; far (right) leg in its own pose. vis: [left, right] visibility.
const NEAR = [11, 13, 15, 23, 25, 27, 7, 29, 31], FAR = [12, 14, 16, 24, 26, 28, 8, 30, 32];
function frame(near, far, [vl, vr]) {
  const a = side(near), b = side(far), p = a.map(x => ({ ...x }));
  NEAR.forEach((i, k) => { p[i] = { ...a[i], v: vl }; p[FAR[k]] = { ...b[i], v: vr }; });
  return p;
}
const squat = k => ({ k: 180 - (180 - k) / 2, s: 180 + (180 - k) / 2, t: (180 - k) / 3, u: 180, f: 180 }); // knee angle k
const ex = exFor('squat') || exFor('bbSquat');
const eng = new RepEngine(ex, 'side', { noDepthRule: true }); let t = 0; // about the side lock, not squat depth (tests/squatdepth.test.mjs)
const feed = (nearK, farK, vis) => { eng.update(ex.metrics(frame(squat(nearK), squat(farK), vis), 'side', eng.lockedSide?.()), t += 33); return eng.recent.at(-1); };

for (let i = 0; i < 30; i++) feed(175, 175, [1, 0.3]);           // stand still: the counter arms on the left side
check('the counter armed on the clearer, near (left) side', eng.armed && eng.side === 'left', `${eng.armed} ${eng.side}`);
for (let i = 1; i <= 10; i++) feed(175 - 7.5 * i, 175 - 4 * i, [1, 0.3]); // squat down; the far leg is drawn bent less
for (let i = 0; i < 4; i++) feed(100, 135, [1, 0.3]); // hold the bottom (the engine takes a 5-frame median)
const before = feed(100, 135, [1, 0.3]);
check('at the bottom the knee reads the near leg (about 100°)', Math.abs(before.knee - 100) < 3, before.knee);
// The far leg looks clearer for a few frames (fewer than it takes to switch sides).
const flick = [];
for (let i = 0; i < SIDE_SWITCH_FRAMES - 4; i++) flick.push(feed(100, 135, [0.6, 1]));
check('far leg clearer for a few frames: the locked side stays left', eng.side === 'left', eng.side);
const jump = Math.max(...flick.map(m => Math.abs(m.knee - before.knee)));
check('far leg clearer for a few frames: the knee angle does not jump (stays about 100°, not the far leg\'s 135°)', jump < 3, `jump ${jump.toFixed(1)}°, knees ${flick.map(m => Math.round(m.knee)).join(',')}`);
check('the bottom snapshot is the near leg\'s', Math.abs(eng.bottomSnap.knee - 100) < 3, eng.bottomSnap.knee);
// Back up: one rep, counted from the near leg's range.
for (let i = 1; i <= 10; i++) feed(100 + 7.5 * i, 135 + 4 * i, [1, 0.3]);
for (let i = 0; i < 15; i++) feed(175, 175, [1, 0.3]);
check('the rep counts once', eng.reps === 1, `reps ${eng.reps}`);
// A real turn: the other side clearer for longer than SIDE_SWITCH_FRAMES. Then the angles follow the new side.
let last; for (let i = 0; i < SIDE_SWITCH_FRAMES + 3; i++) last = feed(170, 150, [0.3, 1]);
check('a real turn (other side clearer for long enough) switches side', eng.side === 'right', eng.side);
check('...and then the angle is measured on the new side', Math.abs(last.knee - 150) < 3, last.knee);
check('lockedSide() gives the locked side side-on, nothing facing the camera', eng.lockedSide() === 'right' && new RepEngine(ex, 'front').lockedSide() === null);
console.log(fails ? `${fails} FAILED` : 'sidelock-angles: all pass'); if (fails) process.exit(1);
