// Four reasons the app missed reps in real gym films (31 Dec 2026, openly licensed films of 5 adults, 27 films counted
// by eye first: 357 reps, the app counted 74). Each is rebuilt here from made-up joints; the films stay out of git.
//   1 bending down made the body look "further away", so every squat paused the set
//   2 a film that starts mid-set never holds still, so the counter never started
//   3 curls one arm at a time, facing the camera: the app watched the resting arm
//   4 presses that stop just short of straight arms: nothing counted, and the app never said why (1 Jan 2027)
// Run: node tests/real-gym-films.test.mjs
import { RepEngine } from '../js/exercises.js';
import { exFor } from '../js/library.js';
import { OneEuro, jointVisibility, VIS_MIN } from '../js/angles.js';
let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail !== '' ? '  (' + detail + ')' : ''}`); if (!ok) fails++; };
const rad = d => d * Math.PI / 180;
function body(j, v = {}) { const p = Array.from({ length: 33 }, () => ({ x: 0, y: 0, v: 0.95 })); for (const [i, q] of Object.entries(j)) Object.assign(p[i], q); for (const [i, x] of Object.entries(v)) p[i].v = x; return p; }
// Side-on squat, near side left. k: how big the body looks at this moment.
function squat(d, k = 1, dx = 0) {
  const an = { x: 500, y: 900 }, kn = { x: 500 + 200 * Math.sin(0.5 * d), y: 900 - 200 * Math.cos(0.5 * d) };
  const th = Math.atan2(kn.x - an.x, an.y - kn.y) - (Math.PI - rad(175 - 100 * d));
  const hip = { x: kn.x + 200 * Math.sin(th), y: kn.y - 200 * Math.cos(th) }, lean = rad(35 * d), sh = { x: hip.x + 200 * Math.sin(lean), y: hip.y - 200 * Math.cos(lean) };
  const one = { sh, el: { x: sh.x + 40, y: sh.y + 90 }, wr: { x: sh.x + 70, y: sh.y + 20 }, hip, kn, an, he: { x: an.x - 20, y: 910 }, ft: { x: an.x + 50, y: 912 }, ear: { x: sh.x + 10, y: sh.y - 70 } };
  const at = { sh: 11, el: 13, wr: 15, hip: 23, kn: 25, an: 27, he: 29, ft: 31, ear: 7 }, j = { 0: { x: sh.x + 25, y: sh.y - 80 } }, v = {};
  for (const [n, i] of Object.entries(at)) { const q = one[n]; for (const o of [0, 1]) { j[i + o] = { x: 500 + (q.x + (o ? 3 : -3) - 500) * k + dx, y: 900 + (q.y - 900) * k }; if (o) v[i + o] = 0.35; } }
  return body(j, v);
}
// Facing the camera, arms bent by their own amounts (elbow angles). The lifted arm is always the less clear one.
function arms(L, R) {
  const j = { 0: { x: 500, y: 210 }, 7: { x: 530, y: 220 }, 8: { x: 470, y: 220 } }, v = {};
  for (const [s, e, o] of [[1, L, 0], [-1, R, 1]]) {
    const sh = { x: 500 + 75 * s, y: 300 }, el = { x: sh.x + 10 * s, y: 410 }, a = rad(180 - e);
    Object.assign(j, { [11 + o]: sh, [13 + o]: el, [15 + o]: { x: el.x + 100 * Math.sin(a) * 0.2 * s, y: el.y + 100 * Math.cos(a) }, [23 + o]: { x: 500 + 45 * s, y: 500 }, [25 + o]: { x: 500 + 45 * s, y: 700 }, [27 + o]: { x: 500 + 45 * s, y: 900 }, [29 + o]: { x: 500 + 45 * s, y: 915 }, [31 + o]: { x: 500 + 50 * s, y: 925 } });
    const w = e < 130 ? 0.7 : 0.95; v[13 + o] = w; v[15 + o] = w;
  }
  return body(j, v);
}
function drive(ex, frames, { view = 'side', film = false } = {}) {
  const eng = new RepEngine(ex, view, null, { autoView: true, film }), sm = new OneEuro(), evs = []; let t = 0;
  for (const px of frames) {
    const raw = ex.metrics(px, eng.view, eng.lockedSide()), m = { ...raw };
    for (const k of ['knee', 'hip', 'elbow', 'torsoLean', 'heelLift']) if (raw[k] != null) m[k] = sm.push(k, raw[k], t);
    m.unsure = jointVisibility(px, ex.primary, eng.view) < VIS_MIN;
    evs.push(...eng.update(m, t)); t += 33.3;
  }
  return { n: eng.reps, away: evs.filter(e => e.type === 'away').map(e => e.why), short: evs.filter(e => e.shallow).length, eng };
}
const ease = i => (1 - Math.cos(i * 2 * Math.PI)) / 2, rep = (pose, n = 54) => Array.from({ length: n }, (_, i) => pose(ease(i / n)));
const reps = (pose, n, len) => Array.from({ length: n }, () => rep(pose, len)).flat(), still = (q, n = 40) => Array.from({ length: n }, () => q);
const SQ = exFor('squat') || exFor('gobletSquat'), CURL = exFor('curl') || exFor('dbCurl');

// 1. A three-quarter or front film: the body looks 45% smaller at the bottom of each squat.
const small = d => squat(d, 1 - 0.45 * d);
{ const r = drive(SQ, [...still(small(0)), ...reps(small, 6)]);
  check('1 squats that look smaller at the bottom all count', r.n === 6, r.n); check('1 and the set is never paused', !r.away.length, r.away.join(',')); }
// Really leaving still pauses, near or far.
for (const [why, k] of [['further', 0.4], ['closer', 2]]) {
  const walk = Array.from({ length: 60 }, (_, i) => squat(0.15 * Math.abs(Math.sin(i / 4)), 1 + (k - 1) * i / 59));
  const r = drive(SQ, [...still(squat(0)), ...reps(squat, 4), ...walk, ...reps(d => squat(d, k), 3)]);
  check(`1 walking ${why} still pauses the set, and nothing counts there`, r.n === 4 && r.away.includes(why), `${r.n} ${r.away}`);
}
// 2. A film cut to the middle of a set: no still moment anywhere.
const mid = [...rep(squat).slice(20), ...reps(squat, 7)];
{ const r = drive(SQ, mid, { film: true }); check('2 a film that starts mid-set counts the 7 whole reps', r.n >= 7 && r.n <= 8, r.n); }
check('2 the live camera still waits for the start position', drive(SQ, mid).n === 0, drive(SQ, mid).n);
// Walking into the picture to start: the walk is not a rep, and where they walked from is not "home".
{ const walkIn = Array.from({ length: 90 }, (_, i) => squat(0.35 * Math.abs(Math.sin(i / 5)), 1.9 - 0.9 * i / 89, 400 - 400 * i / 89));
  const r = drive(SQ, [...walkIn, ...still(squat(0)), ...reps(squat, 5)], { film: true }); check('2 a film that starts with a walk in counts only the 5 squats', r.n === 5, `${r.n} ${r.away}`); }
// 3. Curls facing the camera.
const up = d => 172 - 150 * d;
{ const r = drive(CURL, [...still(arms(172, 172)), ...Array.from({ length: 4 }, () => [...rep(d => arms(up(d), 172)), ...rep(d => arms(172, up(d)))]).flat()], { view: 'front' });
  check('3 one arm at a time: 8 lifts are 8 reps', r.n === 8, r.n); }
{ const r = drive(CURL, [...still(arms(172, 172)), ...reps(d => arms(up(d), up(d)), 6)], { view: 'front' }); check('3 both arms together: 6 lifts are 6 reps', r.n === 6, r.n); }
{ const r = drive(CURL, [...still(arms(172, 80)), ...reps(d => arms(up(d), 80), 5)], { view: 'front' }); check('3 one arm, the other hand on the hip: 5 reps', r.n === 5, r.n); }
// 4. Presses facing the camera. d = 0 arms up (elbow angle `top`), d = 1 hands at the shoulders.
function press(e) {
  const j = { 0: { x: 500, y: 210 }, 7: { x: 530, y: 220 }, 8: { x: 470, y: 220 } };
  for (const [s, o] of [[1, 0], [-1, 1]]) {
    const sh = { x: 500 + 75 * s, y: 300 }, out = rad(30 + (175 - e) * 0.5), el = { x: sh.x + 100 * Math.sin(out) * s, y: sh.y - 100 * Math.cos(out) }, a = out - rad(180 - e);
    Object.assign(j, { [11 + o]: sh, [13 + o]: el, [15 + o]: { x: el.x + 100 * Math.sin(a) * s, y: el.y - 100 * Math.cos(a) }, [23 + o]: { x: 500 + 45 * s, y: 500 }, [25 + o]: { x: 500 + 45 * s, y: 700 }, [27 + o]: { x: 500 + 45 * s, y: 900 }, [29 + o]: { x: 500 + 45 * s, y: 915 }, [31 + o]: { x: 500 + 50 * s, y: 920 } });
  }
  return body(j);
}
const PRESS = exFor('xStandingDumbbellShoulderPress'), to = top => d => press(top - (top - 65) * d), start = still(press(172));
{ const r = drive(PRESS, [...start, ...reps(to(172), 6)], { view: 'front' }); check('4 full presses count and nothing is said', r.n === 6 && r.short === 0, `${r.n} ${r.short}`); }
{ const r = drive(PRESS, [...start, ...rep(to(172)).slice(0, 27), ...reps(d => press(65 + 77 * d), 6)], { view: 'front' }); check('4 presses that stop short still do not count, and it is said once', r.n === 0 && r.short === 1, `${r.n} ${r.short}`); }
{ const stall = [...rep(to(172)).slice(0, 27), ...rep(d => press(65 + 70 * d)), ...rep(to(172)).slice(27)];
  const r = drive(PRESS, [...start, ...stall, ...reps(to(172), 3)], { view: 'front' }); check('4 one press that stalls, sinks and then finishes is not called short', r.n === 4 && r.short === 0, `${r.n} ${r.short}`); }
console.log(fails ? `${fails} failed` : 'All real-gym-film checks passed.'); process.exit(fails ? 1 : 0);
