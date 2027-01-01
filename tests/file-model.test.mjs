// Uploaded sets: which tracker reads the clip (31 Dec 2026). A real side-on goblet squat clip (6 squats, dark figure against
// the sky) was read as 2 reps: the heavy tracker placed the joints well but scored them 0.2–0.5, so frames were dropped.
import test from 'node:test'; import a from 'node:assert/strict'; import fs from 'node:fs';
import { sampleTimes, sureness, surerModel } from '../js/filemodel.js';
const pose = v => Array.from({ length: 33 }, () => ({ x: 0, y: 0, v }));
test('sampled moments sit inside the clip, in order', () => { const t = sampleTimes(50); a.equal(t.length, 16); a.ok(t[0] > 0 && t.at(-1) < 50 && t.every((x, i) => !i || x > t[i - 1])); a.deepEqual(sampleTimes(0), []); a.deepEqual(sampleTimes(NaN), []); });
test('sureness is the low-quarter score: a sure start does not hide an unsure stretch; nobody seen counts as 0', () => {
  a.ok(Math.abs(sureness([.9, .88, .9, .8, .55, .52, .5, .5].map(pose)) - .5) < 1e-9); a.ok(sureness([.9, .88, .86, .9].map(pose)) > .8);
  a.equal(sureness([null, null, pose(.9)]), 0); a.equal(sureness([]), 0);
});
test('the heavy tracker keeps the clip when it is sure, or when the other is no better', () => { a.equal(surerModel(.8, .99), 'heavy'); a.equal(surerModel(.55, .6), 'heavy'); a.equal(surerModel(0, 0), 'heavy'); });
test('an unsure heavy tracker gives way only to a clearly surer one', () => { a.equal(surerModel(.55, .9), 'full'); a.equal(surerModel(.68, .85), 'full', 'the same clip scored 0.58 to 0.68 on different runs'); });
test('the app checks before reading a set, leaves the counting limits alone, and never swaps for a measured test', () => {
  const app = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  a.match(app, /if \(form\) await pickFileModel\(me, video\);/); a.match(app, /raw\.s\.conf < 0\.55/); a.match(app, /source === 'file' \? 'heavy'/);
  a.match(fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8'), /filemodel\.js/);
});
