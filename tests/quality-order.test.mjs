// A clip filmed from the wrong side says so first (real jump clip, user test 30 Dec 2026). Run: node tests/quality-order.test.mjs
import assert from 'node:assert/strict';
import { assessQuality } from '../js/measure.js';
const px = v => Array.from({ length: 33 }, (_, i) => ({ x: 50 + i, y: 50 + i, v }));
const clip = v => Array.from({ length: 60 }, (_, i) => ({ t: i * 20, px: px(v) }));
const run = (v, seen, want = 'side') => assessQuality(clip(v), { w: 200, h: 200, minFps: 25, view: want, viewOf: () => seen }).issues;
assert.equal(run(0.3, 'front')[0], 'Turn side-on to the camera.', 'wrong side and hidden joints: the side comes first');
assert.match(run(0.3, 'front')[1], /hard to see/, 'the hidden joints are still named');
assert.equal(run(0.3, 'side', 'front')[0], 'Face the camera straight on.');
assert.match(run(0.3, 'side')[0], /hard to see/, 'right side, hidden joints: the clothing and light line');
assert.deepEqual(run(0.9, 'side'), [], 'a good clip has nothing to fix');
console.log('quality-order: 5 checks passed');
