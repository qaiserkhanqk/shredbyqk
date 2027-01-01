// A walk that stops part of the way (31 Dec 2026): no numbers, it is said in plain words, and never a disease.
// ALL WALKS HERE ARE MADE UP (drawn by code), never a real person's. Run: node tests/walk-stops.test.mjs
import test from 'node:test'; import a from 'node:assert/strict';
import { analyseGait, simulateWalker, walkStops, WALK_STOPPED, NOT_WALKING, STOP_CHECK } from '../js/gait.js';
// speed(t): 1 = usual stepping, 0 = feet still. size(t): 1 = usual steps, .1 = shuffling.
let seed = 5; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647 - .5;
const side = ph => simulateWalker(ph, { asym: false });
const front = ph => { const s = Math.sin(2 * Math.PI * ph * .9), px = Array.from({ length: 33 }, () => ({ x: 200, y: 100, v: .9 }));
  for (const m of [0, 1]) { const w = m ? -s : s, sx = m ? 50 : -50; for (const [k, y, l] of [[11, 60, 0], [23, 200, 0], [25, 300, .5], [27, 400, 1], [29, 405, 1], [31, 410, 1]]) px[k + m] = { x: 200 + sx, y: y - 14 * l * w, v: .9 }; } return px; };
const film = (body, speed, secs = 10, size = () => 1, fps = 30) => { let ph = 0; return Array.from({ length: secs * fps }, (_, i) => { const t = i / fps; ph += speed(t) / fps; const q = body(ph), r = body(body === side ? 0 : 1 / 1.8), k = size(t);
  return { t: t * 1000, px: q.map((p, j) => ({ x: r[j].x + (p.x - r[j].x) * k + rnd(), y: r[j].y + (p.y - r[j].y) * k + rnd(), v: p.v })) }; }); };
const told = r => { a.equal(r.ok, false); a.equal(r.stopped, true); a.equal(r.reason, WALK_STOPPED); for (const k of ['metrics', 'findings', 'cadence', 'steps']) a.equal(r[k], undefined, k); };

for (const [name, body] of [['side', side], ['front', front]]) {
  test(`${name}: a steady made-up walk still gets its result, slow ones too`, () => { for (const v of [1, .75, .55]) { const f = film(body, () => v); a.equal(walkStops(f), false, `${v}`); a.equal(analyseGait(f).ok, true, `${v} ${analyseGait(f).reason}`); } });
  test(`${name}: stops part of the way, then goes on`, () => { for (const stop of [2, 3]) told(analyseGait(film(body, t => (t > 4 && t < 4 + stop ? 0 : 1)))); });
  test(`${name}: stops, then short slow steps`, () => told(analyseGait(film(body, t => (t < 4 ? 1 : t < 6 ? 0 : .6), 12, t => (t < 6 ? 1 : .08)))));
  test(`${name}: still for a good part of the film before a few steps`, () => told(analyseGait(film(body, t => (t < 5 ? 0 : 1)))));
  test(`${name}: a moment's stand at the start or end is not a stop`, () => { a.equal(walkStops(film(body, t => (t < 1.5 ? 0 : 1))), false); a.equal(walkStops(film(body, t => (t > 8.5 ? 0 : 1))), false); });
  test(`${name}: standing all the way is "not walking", as before`, () => { const r = analyseGait(film(body, () => 0)); a.equal(r.reason, NOT_WALKING); });
}
// Side-on, then round the corner towards the phone: the same steps look much smaller in the picture.
const corner = (stop = () => 1) => { const A = film(side, stop, 5), B = film(front, t => stop(t + 5), 5); return [...A, ...B.map(f => ({ t: f.t + 5000, px: f.px }))]; };
test('a walk that turns towards the phone has not stopped (review, 31 Dec 2026)', () => { const f = corner(); a.equal(analyseGait(f).stopped, undefined, analyseGait(f).reason); a.equal(walkStops(f), false); });
test('but a real stop after the turn is still found', () => a.equal(walkStops(corner(t => (t > 6 && t < 8.5 ? 0 : 1))), true));
test('lost from the picture for a while is not a stop', () => a.equal(walkStops(film(side, () => 1).filter(f => !(f.t > 3000 && f.t < 5000))), false));
test('a limp is not a stop', () => a.equal(walkStops(Array.from({ length: 300 }, (_, i) => ({ t: i / 30 * 1000, px: simulateWalker(i / 30, { asym: true, cycle: 1.6 }) }))), false));
test('somebody standing who only shifts about is not walking (a helper beside a treadmill was given 44 steps a minute)', () => {
  const f = film(front, () => 0, 10); for (const x of f) { const k = Math.min(1, x.t / 9000) * 14; x.px[27].y += k; x.px[31].y += k; } const r = analyseGait(f); a.equal(r.ok, false); a.equal(r.reason, NOT_WALKING); });
test('the words: says it stopped, asks for another film, no health advice until a clinician writes it, no disease and no verdict', () => {
  a.match(WALK_STOPPED, /stopped/); a.match(WALK_STOPPED, /film again/i); a.doesNotMatch(WALK_STOPPED, /physio|doctor|pain|weak|numb/i);
  a.doesNotMatch(WALK_STOPPED, /parkinson|freez|neuro|disease|condition|disorder|diagnos|accurate|validated|shuffl/i); });
test('one line switches the stop check off, back to version 351: it is on, and off means no walk is called stopped', () => {
  const f = film(side, t => (t > 4 && t < 7 ? 0 : 1)); a.equal(STOP_CHECK, true); told(analyseGait(f));
  const off = analyseGait(f, { stopCheck: false }); a.equal(off.stopped, undefined); a.equal(off.ok, true, off.reason);
  a.equal(analyseGait(film(side, () => 0), { stopCheck: false }).reason, NOT_WALKING, 'standing all the way is still refused'); });
test('a long stand at a turn is never let through silently', () => { const f = film(side, t => (t > 4 && t < 8 ? 0 : 1), 14); for (const x of f) if (x.t > 6000) x.px = x.px.map(p => ({ ...p, x: 648 - p.x })); told(analyseGait(f)); });
