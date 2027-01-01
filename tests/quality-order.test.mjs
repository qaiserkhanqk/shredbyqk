// A clip filmed from the wrong side says so first (real jump clip, user test 30 Dec 2026). Run: node tests/quality-order.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { assessQuality } from '../js/measure.js';
const px = v => Array.from({ length: 33 }, (_, i) => ({ x: 50 + i, y: 50 + i, v }));
const clip = v => Array.from({ length: 60 }, (_, i) => ({ t: i * 20, px: px(v) }));
const run = (v, seen, want = 'side') => assessQuality(clip(v), { w: 200, h: 200, minFps: 25, view: want, viewOf: () => seen }).issues;
assert.equal(run(0.3, 'front')[0], 'Turn side-on to the camera.', 'wrong side and hidden joints: the side comes first');
assert.match(run(0.3, 'front')[1], /hard to see/, 'the hidden joints are still named');
assert.equal(run(0.3, 'side', 'front')[0], 'Face the camera straight on.');
assert.match(run(0.3, 'side')[0], /hard to see/, 'right side, hidden joints: the clothing and light line');
assert.deepEqual(run(0.9, 'side'), [], 'a good clip has nothing to fix');

// 31 Dec 2026: a real runner in daylight whose feet left the picture was told to wear fitted clothing and fix the light.
{
  const { assessQuality } = await import('../js/measure.js'), a = (await import('node:assert')).default;
  const make = (y, v) => Array.from({ length: 60 }, (_, k) => ({ t: k * 33, px: Array.from({ length: 33 }, (_, i) => ({ x: 300, y: i >= 27 ? y : 200, v: i >= 27 ? v : 0.95 })) }));
  const out = assessQuality(make(740, 0.3), { w: 600, h: 720 }), dark = assessQuality(make(500, 0.3), { w: 600, h: 720 });
  a.match(out.issues[0], /left the frame/, 'the feet left the picture: said first'); a.equal(out.ok, false);
  a(out.issues.some(x => /hard to see/.test(x)), 'the other reason is still listed');
  a.match(dark.issues[0], /hard to see/, 'hidden but in the picture: clothing and light'); a.equal(dark.ok, false);
  console.log('ok feet out of the picture is named before clothing and light');
}

// 31 Dec 2026: a filmed video (a real man walking away on a beach) was told to "step back": nobody can, it is already filmed.
{ const cut = Array.from({ length: 60 }, (_, k) => ({ t: k * 33, px: Array.from({ length: 33 }, (_, i) => ({ x: 300, y: i >= 27 ? 740 : 200, v: 0.3 })) })), o = { w: 600, h: 720 };
  assert.match(assessQuality(cut, { ...o, file: true }).issues.join(' '), /left the picture\. Film from further back/); assert.doesNotMatch(assessQuality(cut, { ...o, file: true }).issues.join(' '), /step back/i); assert.match(assessQuality(cut, o).issues.join(' '), /Step back/);
  assert.equal(assessQuality(cut, { ...o, file: true }).score, assessQuality(cut, o).score, 'wording only: the same clip is judged the same');
  console.log('ok a filmed video is told how to film it, not to step back'); }
// A video that opens without a picture, or with nobody in it, is never called too short (31 Dec 2026).
assert.match(assessQuality([], { file: true }).issues[0], /Nobody could be seen/);
assert.match(assessQuality([], {}).issues[0], /too short/);
assert.match(readFileSync(new URL('../js/app.js', import.meta.url), 'utf8'), /source === 'file' && !video\.videoWidth\) throw/);
console.log('quality-order: 8 checks passed');
// Far away: come closer, never "further back" (a real older man down a street, 31 Dec 2026).
{ const body = (size, x) => Array.from({ length: 60 }, (_, i) => ({ t: i * 20, px: Array.from({ length: 33 }, (_, k) => ({ x: i % 4 ? 100 : x, y: 60 + size * (k - 11) / 17, v: i % 4 ? .9 : .4 })) }));
  const far = f => assessQuality(body(30, 0), { w: 200, h: 200, file: f }), near = assessQuality(body(120, 0), { w: 200, h: 200, file: true });
  assert.deepEqual(far(true).issues, ['Too small in the picture. Film from closer, with the whole body in view.']); assert.match(far(false).issues[0], /Come closer/);
  assert.match(near.issues[0], /further back/); assert.equal(far(true).score, near.score, 'words only: the score is the same'); }
// Seen only for a moment in a long film (a marathon far away, 31 Dec 2026): not "too short".
{ const few = clip(0.9).slice(0, 12), says = o => assessQuality(few, { w: 200, h: 200, ...o }).issues[0];
  assert.match(says({ file: true, read: 270 }), /only be seen for a moment/); assert.match(says({ read: 270 }), /could only see you/); assert.match(says({ file: true, read: 12 }), /too short/); assert.match(says({}), /too short/); }
