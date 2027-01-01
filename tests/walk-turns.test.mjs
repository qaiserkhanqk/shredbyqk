// Walking back and forth (1 Jan 2027): the side view used one walking direction for the whole film, so after a turn "ahead" and "behind"
// were the wrong way round. Real good walks read a knee bend of 39 degrees whole and 58 crossing by crossing, and were told "stiff-knee swing".
// ALL WALKS HERE ARE MADE UP (drawn by code), never a real person's. Run: node tests/walk-turns.test.mjs
import test from 'node:test'; import a from 'node:assert/strict';
import { analyseGait, simulateWalker } from '../js/gait.js';
// The same body facing the other way: mirrored in the picture, left still left. The leg away from the camera is now the other one.
const flip = px => px.map(p => ({ ...p, x: 648 - p.x }));
const film = (way, secs, { far = null, ...o } = {}) => Array.from({ length: Math.round(secs * 30) }, (_, i) => { const t = i / 30, w = way(t); let px = simulateWalker(t, o);
  if (far != null) for (const k of w > 0 ? [24, 26, 28, 30, 32] : [23, 25, 27, 29, 31]) px[k] = { ...px[k], v: far };
  return { t: t * 1000, px: w > 0 ? px : flip(px) }; });
const one = () => 1, back = () => -1, turns = t => (Math.floor(t / 5) % 2 ? -1 : 1);
const num = (r, l) => r.metrics.find(x => x.label === l).value.match(/-?\d+/g).map(Number), titles = r => r.findings.map(f => f.title);
const LABELS = ['Cadence', 'Stance time', 'Step length', 'Knee bend in swing', 'Hip extension', 'Trunk lean'];

test('a walk with turns reads like the same walk one way', () => { const w = analyseGait(film(one, 10, { asym: false })), b = analyseGait(film(turns, 20, { asym: false })); a.equal(b.ok, true, b.reason);
  for (const l of LABELS) num(w, l).forEach((v, i) => a.ok(Math.abs(v - num(b, l)[i]) <= 3, `${l}: one way ${num(w, l)}, with turns ${num(b, l)}`)); });
test('and no finding appears because of the turn', () => a.deepEqual(titles(analyseGait(film(turns, 20, { asym: false }))), titles(analyseGait(film(one, 10, { asym: false })))));
test('ten seconds with one turn in it, as the app asks for', () => { const b = analyseGait(film(turns, 10, { asym: false })); a.equal(b.ok, true, b.reason); a.ok(!titles(b).some(t => /Stiff-knee|Limited hip/.test(t)), titles(b).join()); });
test('left stays left and right stays right: the stiffer right hip is still the right one', () => { for (const way of [one, back, turns]) { const r = analyseGait(film(way, 20, { asym: true })), [L, R] = num(r, 'Hip extension'); a.ok(L - R >= 5, `L ${L} R ${R}`); } });
test('the far leg hidden on each crossing: each leg is read only from the crossings where it was near the camera', () => { const r = analyseGait(film(turns, 20, { asym: true, far: .3 })), w = analyseGait(film(one, 20, { asym: true }));
  a.equal(r.ok, true, r.reason); for (const l of ['Hip extension', 'Knee bend in swing']) num(r, l).forEach((v, i) => a.ok(Math.abs(v - num(w, l)[i]) <= 3, `${l}: ${num(r, l)} against ${num(w, l)}`)); });
test('a walk one way is not touched, whichever way it goes', () => { for (const way of [one, back]) { const r = analyseGait(film(way, 10, { asym: true }));
  a.deepEqual(r.metrics.map(x => x.value), ONE_WAY, 'the numbers from before this change'); } });
test('a leg that was near the camera only for a moment after the turn is "not seen clearly", never "no steps found"', () => {
  for (const left of [1, 1.3]) { const r = analyseGait(film(t => (t < 8 ? 1 : -1), 8 + left, { asym: false, far: .3 })); a.equal(r.ok, true, r.reason); a.ok(!titles(r).some(t => /No steps found/.test(t)), `${left}: ${titles(r)}`); a.ok(titles(r).some(t => /Only your left leg/.test(t)), `${left}: ${titles(r)}`); } });
test('a leg in view all the way that never steps is still named', () => { const f = film(one, 10, { asym: false }), still = f[0].px; for (const x of f) for (const k of [24, 26, 28, 30, 32]) x.px[k] = { ...still[k] }; a.ok(titles(analyseGait(f)).some(t => /No steps found for your right leg/.test(t))); });
const ONE_WAY = ["106","67 / 70","51 / 67","59° / 57°","11° / 3°","4"];
