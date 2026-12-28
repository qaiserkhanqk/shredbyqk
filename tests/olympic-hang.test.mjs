// Hang cleans and snatches from synthetic landmark frames (side-on). From the hang the hip only has to open from the hang
// start line (148°) to the top line (165°), a 17° band, so the engine's general 25° minimum range would throw away a
// normal high-hang rep. A hang rep must count; a tiny twitch must not. Run: node tests/olympic-hang.test.mjs
import { RepEngine, MIN_ROM_DEG } from '../js/exercises.js';
import { exFor } from '../js/library.js';
import { side } from './synth.mjs';
let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + d : ''}`); };
const lerp = (a, b, f) => a + (b - a) * Math.max(0, Math.min(1, f));

// Side-on pose. hip: wanted hip angle (shoulder-hip-knee). bend: knee bend (1 = the hang: thigh 15° forward of straight
// down, shin 12° back, knee about 153°); the torso leans forward to make up the rest (about 20° at a 145° hip, shoulders
// over the bar). heel: 0..1 up on the toes at full extension. Arms hang straight, so the bar is below the hips.
function pose(hip, bend, heel = 0) {
  const k = 180 - 15 * bend, s = 180 + 12 * bend, t = k - hip; // torso direction: hip angle = k - t
  return side({ k, s, t, u: 180, f: 180, heel });
}
function run(ex, script, P = null) {
  const eng = new RepEngine(ex, 'side', P); let t = 0;
  for (const [hip, bend, heel] of script) eng.update(ex.metrics(pose(hip, bend, heel)), t += 33);
  return eng;
}
const hold = (hip, bend, n, heel = 0) => Array.from({ length: n }, () => [hip, bend, heel]);
const move = (h0, b0, h1, b1, n, e0 = 0, e1 = 0) => Array.from({ length: n }, (_, i) => { const f = (i + 1) / n; return [lerp(h0, h1, f), lerp(b0, b1, f), lerp(e0, e1, f)]; });
// One hang rep: stand → lower to the hang → hold → fast pull to full extension, up on the toes → stand through the catch.
const rep = (startHip, frames = 8) => [...move(178, 0, startHip, 1, 20), ...hold(startHip, 1, 6), ...move(startHip, 1, 179, 0, frames, 0, 1), ...move(179, 0, 178, 0, 6, 1, 0), ...hold(178, 0, 100)];
const STAND = hold(178, 0, 30);

const hang = exFor('yHangPowerClean');
check('the synthetic hang pose measures what it is told (hip 145° → about 145°)', Math.abs(hang.metrics(pose(145, 1)).hip - 145) < 1.5, hang.metrics(pose(145, 1)).hip);
// A high-hang start just past the start line (hip about 145°): the hip opens 34° in the lift, but at the frame it
// crosses the top line only ~20-24° are measured.
let eng = run(hang, [...STAND, ...rep(145), ...rep(145), ...rep(145)]);
check('hang power clean from a high hang (hip 145°): 3 lifts = 3 reps', eng.reps === 3, `reps ${eng.reps}, rejected ${eng.rejected || 0}, last ${JSON.stringify(eng.lastCount)}`);
eng = run(hang, [...STAND, ...rep(135), ...rep(135)]);
check('hang power clean from mid-thigh (hip 135°): 2 lifts = 2 reps', eng.reps === 2, `reps ${eng.reps}`);
eng = run(exFor('yHangSnatch'), [...STAND, ...rep(145), ...rep(145)]);
check('hang snatch from a high hang: 2 lifts = 2 reps', eng.reps === 2, `reps ${eng.reps}`);
eng = run(exFor('yPowerCleanFromBlocks'), [...STAND, ...rep(144)]);
check('power clean from blocks (bar at the thigh): counted', eng.reps === 1, `reps ${eng.reps}`);

// Tiny twitches: never a rep.
// 1. Rocking in the hang by a few degrees (never reaches the top line).
eng = run(hang, [...STAND, ...move(178, 0, 145, 1, 20), ...[0, 1, 2, 3, 4].flatMap(() => [...move(145, 1, 152, 0.8, 4), ...move(152, 0.8, 145, 1, 4)]), ...hold(145, 1, 30)]);
check('twitch: rocking 145°↔152° in the hang is not a rep', eng.reps === 0, `reps ${eng.reps}`);
// 2. One noisy frame jumping to full extension (median smoothing ignores it).
eng = run(hang, [...STAND, ...move(178, 0, 145, 1, 20), ...hold(145, 1, 20), [178, 0], ...hold(145, 1, 20), [178, 0], [178, 0], ...hold(145, 1, 30)]);
check('twitch: one or two noisy frames at full extension are not a rep', eng.reps === 0, `reps ${eng.reps}`);
// 3. With a personal top line from the body map (P.upT) the band can be narrower than 17°: a 10° wobble that crosses
//    both lines is still too small to be a lift (top line 158°: a lifter whose hips straighten to about 168°).
const P = { upT: 158 };
eng = run(hang, [...STAND, ...move(178, 0, 147, 1, 20), ...hold(147, 1, 10), ...move(147, 1, 159, 0.7, 6), ...hold(159, 0.7, 100)], P);
check('twitch: a 12° wobble across a narrow personal band (148→158) is not a rep', eng.reps === 0, `reps ${eng.reps}`);
eng = run(hang, [...STAND, ...rep(145)], P);
check('...but a real hang lift with that personal band still counts', eng.reps === 1, `reps ${eng.reps}`);

// The floor lifts keep the general minimum (their band is 45°).
eng = run(exFor('yPowerClean'), [...STAND, ...move(178, 0, 100, 2.5, 25), ...hold(100, 2.5, 6), ...move(100, 2.5, 179, 0, 12), ...hold(179, 0, 100)]);
check('power clean from the floor: still counted', eng.reps === 1, `reps ${eng.reps}`);
check('floor lifts keep the general 25° minimum range', new RepEngine(exFor('yPowerClean'), 'side').minRange === MIN_ROM_DEG);
check('hang lifts use a smaller minimum, below their 17° band', (() => { const e = new RepEngine(hang, 'side'); return e.minRange < e.upT - e.downT && e.minRange >= 10; })());
console.log(fails ? `${fails} FAILED` : 'olympic-hang: all pass'); if (fails) process.exit(1);
