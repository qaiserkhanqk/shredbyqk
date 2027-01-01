// Steps from the front: the same walk gives the same count whatever the tracker's last pixel says (31 Dec 2026). Run: node tests/gait-front-steps.test.mjs
import test from 'node:test'; import a from 'node:assert/strict';
import { frontSteps } from '../js/gait.js';
const walk = (steps, per = 14.5, wobble = 0) => Array.from({ length: Math.round(steps * per) }, (_, i) => 18 * Math.sin(Math.PI * i / per + .3) + (wobble ? wobble * Math.exp(-(((i - 3.45 * per) / 2) ** 2)) : 0));
test('a steady walk is counted, one step a swing', () => { for (const n of [6, 9, 15, 24]) a.ok(Math.abs(frontSteps(walk(n), 9) - n) <= 1, `${n}: ${frontSteps(walk(n), 9)}`); });
test('a small wobble in one swing never changes the count', () => { const base = frontSteps(walk(15), 6); for (let w = -8; w <= 8; w += .5) a.equal(frontSteps(walk(15, 14.5, w), 6), base, `wobble ${w}`); });
test('a pixel of tracker noise never changes the count', () => { let s = 7; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647 - .5; const base = frontSteps(walk(15), 9); for (let k = 0; k < 200; k++) a.equal(frontSteps(walk(15).map(v => v + 1.5 * rnd()), 9), base); });
test('a limp with one smaller swing in two is still counted', () => { const L = walk(12).map(v => (v > 0 ? v * .5 : v)); a.equal(frontSteps(L, 9), frontSteps(walk(12), 9)); });
test('nothing moving is no steps', () => { a.ok(frontSteps(Array(200).fill(4), 9) <= 1); a.equal(frontSteps([], 9), 0); });
import { analyseGait, stepsSoFar, MIN_SEEN_FPS } from '../js/gait.js'; import { practiceNote } from '../js/measure-quality.js';
const film = (fps, secs, side) => Array.from({ length: fps * secs }, (_, i) => { const t = i / fps, s = Math.sin(2 * Math.PI * t * .9), px = Array.from({ length: 33 }, () => ({ x: 200, y: 100, v: .9 }));
  for (const [k, x] of [[11, 0], [23, 0], [25, .5], [27, 1]]) for (const m of [0, 1]) { const w = m ? -s : s; px[k + m] = { x: 200 + (side ? 60 * x * w : (m ? 50 : -50)), y: { 11: 60, 23: 200, 25: 300, 27: 400 }[k] - (side ? 0 : 12 * x * w), v: .9 }; } return { t: t * 1000, px }; });
test('the number on the screen counts like the result, from the side and from the front', () => { for (const side of [true, false]) { const n = stepsSoFar(film(30, 10, side)); a.ok(Math.abs(n - 18) <= 1, `${side} ${n}`); } a.equal(stepsSoFar([]), 0); });
test('a person seen in too few pictures gets no numbers', () => { const r = analyseGait(film(5, 12, false)); a.equal(r.ok, false); a.match(r.reason, /part of this recording/); a.ok(MIN_SEEN_FPS >= 10); a.doesNotMatch(analyseGait(film(30, 10, false)).reason || '', /part of this recording/); });
test('the note never promises the plan stays the same when the angles may add exercises', () => { const q = { level: 'fair', reasons: [] }; a.match(practiceNote(q), /won't change your plan/); a.doesNotMatch(practiceNote(q, { angles: true }), /change your plan/); });
