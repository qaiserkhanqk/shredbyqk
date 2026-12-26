// Live skeleton placement (js/live-skeleton.js): made-up bodies with known joints filmed by a made-up phone camera, so
// the drawn joints can be compared with where the joints really are in the picture. This checks the maths, not real
// people, clothing, light or the pose model. Run: node tests/live-skeleton.test.mjs
import { readFileSync } from 'node:fs';
import * as LSM from '../js/live-skeleton.js';
import { body, film, MOVES, SIZE, setSeed } from './fixtures/live-body.mjs';
const { createTracker, LS, LIVE_SEGS, pixelProjection, containRect, toBox, isStale, createPace, modelLengths } = LSM;
const manifest = JSON.parse(readFileSync(new URL('../models/skeleton/manifest.json', import.meta.url), 'utf8')), MJ = manifest.joints;
let n = 0, fails = 0;
const check = (name, ok, extra = '') => { n++; if (!ok) fails++; if (!ok || process.env.V) console.log(ok ? 'ok  ' : 'FAIL', name, extra); };
const med = a => [...a].sort((x, y) => x - y)[a.length >> 1], p95 = a => [...a].sort((x, y) => x - y)[Math.floor(a.length * 0.95)];
const apply = (m, p) => [0, 1, 2].map(r => m[r] * p[0] + m[4 + r] * p[1] + m[8 + r] * p[2] + m[12 + r]);
const CAM = { w: 720, h: 1280 };
// Where each drawn bone's far end lands, against the true joint in the picture.
const ENDS = [['femurL', 'kneeL'], ['femurR', 'kneeR'], ['shankL', 'ankleL'], ['shankR', 'ankleR'], ['humerusL', 'elbowL'], ['humerusR', 'elbowR'], ['forearmL', 'wristL'], ['forearmR', 'wristR'], ['pelvis', 'hipL'], ['pelvis', 'hipR'], ['torso', 'shoulderL'], ['torso', 'shoulderR']];
const IDX = { kneeL: 25, kneeR: 26, ankleL: 27, ankleR: 28, elbowL: 13, elbowR: 14, wristL: 15, wristR: 16, hipL: 23, hipR: 24, shoulderL: 11, shoulderR: 12 };
function play(move, { secs = 3, hz = 30, path = 'workout', cam = {}, tr = createTracker(manifest, { path }), t0 = 0, each = null } = {}) {
  const errs = [], frames = [], shown = {}; setSeed(11);
  for (let i = 0; i < secs * hz; i++) {
    const k = i / hz, J = move(k), c = { ...CAM, ...cam }, truth = film(J, { ...c, noise: 0, worldNoise: 0 }), px = film(J, c);
    each?.(px, k, J);
    const f = tr.push(px, t0 + k * 1000, c); frames.push(f);
    if (!f?.ok) continue;
    for (const s in f.segs) shown[s] = (shown[s] || 0) + 1;
    for (const [s, j] of ENDS) if (f.segs[s]) { const p = apply(f.segs[s].mat, MJ[j]), q = truth[IDX[j]]; errs.push(Math.hypot(p[0] - q.x, -p[1] - q.y) / f.trunkPx); }
  }
  return { errs, frames, shown, tr, last: frames.filter(Boolean).at(-1) };
}
const all12 = ['pelvis', 'lumbar', 'torso', 'humerusL', 'humerusR', 'forearmL', 'forearmR', 'femurL', 'femurR', 'shankL', 'shankR'];

/* ---- it follows the body, in the picture ---- */
const farSide = { 11: 0.6, 13: 0.55, 15: 0.55, 23: 0.7, 25: 0.7, 27: 0.7 }; // facing the picture's right, the left side is the far one
for (const [name, move, o] of [
  ['side squat', k => MOVES.squat(k, { yaw: 90 }), {}], ['side squat, other direction', k => MOVES.squat(k, { yaw: -90 }), {}],
  ['split squat, three-quarter view', k => MOVES.splitSquat(k, { yaw: 50 }), {}], ['front landing', k => MOVES.landing(k), { path: 'sport', cam: { dist: 4 } }],
  ['right shoulder raise', k => MOVES.raiseR(k), { path: 'rehab' }], ['curl', k => MOVES.curl(k, { yaw: 30 }), {}],
  ['running on the spot, side view', k => MOVES.run(k), { path: 'running', cam: { dist: 4 } }],
  ['knee straightening in a chair', k => MOVES.sit(k), { path: 'rehab' }], ['lying on the side', k => MOVES.curl(k, { roll: 88, at: [0.3, 0.3, 0] }), {}],
]) {
  const r = play(move, { ...o, cam: { noise: 3, worldNoise: 0.012, ...o.cam } });
  check(`${name}: the drawn joints follow the body`, r.errs.length > 300 && med(r.errs) < 0.05 && p95(r.errs) < 0.13, `median ${med(r.errs)?.toFixed(3)} p95 ${p95(r.errs)?.toFixed(3)} of trunk, n ${r.errs.length}`);
}
{ // different builds and a turn on the spot
  for (const size of [{ thigh: 0.49, shin: 0.45, trunk: 0.48 }, { thigh: 0.36, shin: 0.34, trunk: 0.42, shoulders: 0.28, upperArm: 0.24, forearm: 0.2 }, { shoulders: 0.42, hips: 0.26 }]) {
    const r = play(k => MOVES.squat(k, { yaw: 40, size }), { cam: { noise: 2, worldNoise: 0.01 } });
    check('a different build is still followed', med(r.errs) < 0.05 && p95(r.errs) < 0.13, `${JSON.stringify(size)} ${med(r.errs).toFixed(3)} ${p95(r.errs).toFixed(3)}`);
  }
  const r = play(k => body({ yaw: 120 * k, shL: 20, shR: 20, elL: 30, elR: 30 }), { secs: 3, cam: { noise: 2, worldNoise: 0.01 } });
  check('a full turn on the spot is followed without calling it a swap', med(r.errs) < 0.05 && p95(r.errs) < 0.13 && !r.frames.some(f => f?.reason === 'sides-swapped'), `${med(r.errs).toFixed(3)} ${p95(r.errs).toFixed(3)}`);
}
{ // off the floor and across the picture: no grounding, no recentring
  const r = play(k => MOVES.landing(k), { path: 'sport', cam: { dist: 4 }, secs: 1.6 }), y = f => f?.segs.pelvis && f.segs.pelvis.mat[13] ;
  const ankle = f => { const p = f?.segs.shankL && apply(f.segs.shankL.mat, MJ.ankleL); return p ? -p[1] : null; };
  const air = ankle(r.frames[8] ?? null) ?? ankle(r.frames[10]), land = ankle(r.frames[30]);
  check('in the air the drawn ankles leave the floor', land - air > 40, `${air} → ${land}`);
  const w = play(k => MOVES.run(k, { at: [-0.9 + 0.6 * k, null, 0] }), { path: 'running', cam: { dist: 4.5 }, secs: 3 });
  const xs = w.frames.filter(f => f?.segs.pelvis).map(f => apply(f.segs.pelvis.mat, MJ.hipL)[0]);
  check('walking across moves the drawing across', xs.at(-1) - xs[0] > 350 && med(w.errs) < 0.06, `${xs[0]} → ${xs.at(-1)}, ${med(w.errs).toFixed(3)}`);
  const fast = dir => play(k => MOVES.run(k * 1.4, { yaw: 90 * dir, at: [dir * (-2 + 7 * k), null, 0] }), { path: 'running', cam: { w: 1280, h: 720, f: 1.2, dist: 5 }, secs: 0.6, hz: 60 });
  for (const dir of [1, -1]) { const f = fast(dir); check(`a 7 m/s sprint ${dir > 0 ? 'to the right' : 'to the left'} is followed, not called another person`, f.errs.length > 100 && med(f.errs) < 0.09 && !f.frames.some(x => x?.reason === 'other-body'), `${f.errs.length} ${med(f.errs)?.toFixed(3)}`); }
}
{ // bones keep their length, hip sockets stay apart, knees fold back
  const r = play(k => MOVES.squat(k, { yaw: 60 }), { secs: 6, cam: { noise: 3, worldNoise: 0.012 } }), ks = r.frames.slice(100).filter(f => f?.segs.femurL).map(f => Math.hypot(f.segs.femurL.mat[4], f.segs.femurL.mat[5], f.segs.femurL.mat[6]) / f.scale);
  check('the thigh keeps its length through every rep', Math.max(...ks) / Math.min(...ks) < 1.02, `${Math.min(...ks)} ${Math.max(...ks)}`);
  const f = r.frames[30], a = apply(f.segs.femurL.mat, MJ.hipL), b = apply(f.segs.femurR.mat, MJ.hipR);
  check('left and right hip sockets are separate', Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) > 0.12 * f.scale);
  // the kneecap side of the thigh faces the way the knee points (picture right here), in the bottom position
  const m = f.segs.femurL.mat; check('the front of the bent knee faces forwards', m[8] > 0 || m[9] > 0, [m[8], m[9], m[10]].join());
  const c = play(k => MOVES.curl(k), { secs: 1.05 }).last.segs.forearmL; check('a bent elbow brings the forearm towards the camera, not behind', c && c.mat[6] < 0, c && c.mat[6]);
}
/* ---- when to draw nothing ---- */
{
  const tr = createTracker(manifest), J = k => MOVES.squat(k, { yaw: 45 });
  const first = Array.from({ length: 5 }, (_, i) => tr.push(film(J(i / 30), CAM), i * 33.3, CAM));
  check('nothing is drawn while tracking settles', first.every(f => f && !f.ok));
  const r = play(J, { secs: 1 }); check('then the whole supported skeleton shows', all12.every(s => r.last.segs[s]), Object.keys(r.last.segs).join());
  check('the skull, neck, hands and feet are there too', LIVE_SEGS.length === 17 && LIVE_SEGS.every(s => r.last.segs[s]), JSON.stringify(r.last.hidden));
  const lk = play(k => body({ yaw: 40 * Math.sin(k * 2), hipL: 30, kneeL: 40, elL: 60, shL: 40 }), { secs: 3, cam: { noise: 2, worldNoise: 0.008, dist: 3 } }), miss = { head: [], hand: [], foot: [] };
  lk.frames.forEach((f, i) => { const k = i / 30, t = film(body({ yaw: 40 * Math.sin(k * 2), hipL: 30, kneeL: 40, elL: 60, shL: 40 }), { ...CAM, dist: 3 }), d = (s, j, id) => f?.segs?.[s] && Math.hypot(apply(f.segs[s].mat, MJ[j])[0] - t[id].x, -apply(f.segs[s].mat, MJ[j])[1] - t[id].y) / f.trunkPx; for (const [g, s, j, id] of [['head', 'head', 'nose', 0], ['hand', 'handL', 'indexL', 19], ['foot', 'footL', 'toeL', 31], ['foot', 'footR', 'heelR', 30]]) { const e = d(s, j, id); if (Number.isFinite(e)) miss[g].push(e); } });
  check('the skull turns with the face, the hand with the knuckles and the foot with the toes', Object.values(miss).every(a => a.length > 60 && med(a) < 0.08 && p95(a) < 0.16), JSON.stringify(Object.entries(miss).map(([k, a]) => [k, a.length, med(a)?.toFixed(3), p95(a)?.toFixed(3)])));
  const back = r.tr.push(film(J(1.001), { ...CAM, vis: { 0: 0.1, 7: 0.1, 8: 0.1 } }), 1001, CAM); check('a face that is not seen (turned away) has no skull drawn', !back.segs.head && !back.segs.neck && back.segs.torso, JSON.stringify(back.hidden));
  const low = film(J(1.0334), { ...CAM, vis: { 27: 0.2 } }), f = r.tr.push(low, 1033.4, CAM);
  check('an ankle that is no longer seen hides that shin on the same frame, and only that', !f.segs.shankL && f.hidden.shankL === 'not-seen' && !f.segs.footL && f.segs.footR && f.segs.shankR && f.segs.femurL, JSON.stringify(f.hidden));
  const out = r.tr.push(film(J(1.0667), { ...CAM, h: 1280, high: 1.75 }), 1066.7, CAM);
  check('joints outside the picture are not drawn, however sure the tracker is', !out.segs.shankL && !out.segs.shankR, JSON.stringify(out.hidden));
}
{
  const r = play(k => MOVES.squat(k, { yaw: 45 }), { secs: 1 }), px = film(MOVES.squat(1, { yaw: 45 }), CAM);
  px[25] = { ...px[25], x: px[25].x + 0.6 * r.last.trunkPx }; const f = r.tr.push(px, 1000, CAM);
  check('a joint the bones cannot reach hides that leg instead of stretching it', !f.segs.femurL && f.hidden.femurL === 'fit' && !f.segs.shankL && f.segs.femurR, JSON.stringify(f.hidden));
}
{ // stale, repeated and out-of-order frames
  const tr = createTracker(manifest), px = film(MOVES.squat(0.3), CAM); tr.push(px, 100, CAM);
  check('a frozen picture brings nothing new', [140, 180, 220, 400, 900].every(t => tr.push(film(MOVES.squat(0.3), CAM), t, CAM) === null) && !tr.settled);
  const r = play(k => MOVES.squat(k), { secs: 1 }); check('a late answer about an older picture is refused', r.tr.push(film(MOVES.squat(0.5), CAM), 500, CAM) === null);
  const g = r.tr.push(film(MOVES.squat(2), CAM), 2000, CAM); check('after a gap it settles again before drawing', g && !g.ok && g.reason === 'settling');
  check('the picture is cleared when no pose has arrived for a quarter of a second', !isStale(1000, 800) && isStale(1000, 740) && isStale(5, null));
  const no3d = film(MOVES.squat(0.2), CAM); delete no3d.world; check('no 3D points: nothing is drawn, nothing is guessed', createTracker(manifest).push(no3d, 1, CAM).reason === 'no-3d');
}
{ // somebody else, and swaps
  const r = play(k => MOVES.squat(k, { at: [-0.5, null, 0] }), { secs: 1 }), other = r.tr.push(film(MOVES.squat(0.2, { at: [0.7, null, 0] }), CAM), 1000, CAM);
  check('the tracker jumping to another person clears the drawing at once', other.reason === 'other-body' && !Object.keys(other.segs).length);
  const again = Array.from({ length: 12 }, (_, i) => r.tr.push(film(MOVES.squat(0.2 + i / 30, { at: [0.7, null, 0] }), CAM), 1033 + i * 33.3, CAM));
  check('and it must settle and learn that body again', !again[2].ok && again.at(-1).ok);
  const b = play(k => MOVES.squat(k), { secs: 1 }), bigger = b.tr.push(film(MOVES.squat(0), { ...CAM, dist: 1.9 }), 1000, CAM);
  check('a body suddenly twice the size clears the drawing', bigger.reason === 'other-body');
  const s = play(k => MOVES.squat(k), { secs: 1 }), px = film(MOVES.squat(1), CAM), w = px.world;
  for (const [a, c] of [[11, 12], [13, 14], [15, 16], [23, 24], [25, 26], [27, 28]]) { [px[a], px[c]] = [px[c], px[a]]; [w[a], w[c]] = [w[c], w[a]]; }
  check('left and right flipping between two frames clears the drawing', s.tr.push(px, 1000, CAM).reason === 'sides-swapped');
  const leg = play(k => MOVES.run(k), { secs: 0.9, path: 'running', cam: { dist: 4 } }), q = film(MOVES.run(0.9), { ...CAM, dist: 4 });
  for (const [a, c] of [[25, 26], [27, 28]]) { [q[a], q[c]] = [q[c], q[a]]; [q.world[a], q.world[c]] = [q.world[c], q.world[a]]; }
  const lf = leg.tr.push(q, 900, CAM); check('the two legs swapping in a side view hides both legs', lf.hidden.femurL === 'legs-swapped' && lf.hidden.shankR === 'legs-swapped' && lf.segs.torso, JSON.stringify(lf.hidden));
  const normal = play(k => MOVES.run(k), { secs: 4, path: 'running', cam: { dist: 4, noise: 2 } });
  check('ordinary running strides are not called swapped legs', normal.frames.filter(f => f?.hidden?.femurL === 'legs-swapped').length === 0);
}
/* ---- sides, close views and what covers what ---- */
{
  const r = play(k => MOVES.squat(k, { yaw: 90 }), { cam: { vis: farSide } });
  check('side view: the far limbs, half hidden by the body, are left out', r.last.sideOn && r.last.near === 'R' && !r.shown.humerusL && !r.shown.shankL && r.shown.femurR > 0, JSON.stringify([r.last.near, r.shown]));
  const m = play(k => MOVES.squat(k, { yaw: -90 })); check('side view: the near side is the one towards the camera', m.last.near === 'L', m.last.near);
  const close = play(k => MOVES.raiseR(k), { path: 'rehab', cam: { dist: 1.7, high: 1.4, h: 900, vis: { 23: 0.2, 24: 0.2, 25: 0.1, 26: 0.1, 27: 0.1, 28: 0.1 } } });
  check('a close shoulder view shows the shoulder and arms, and no hips or legs', close.shown.torso && close.shown.humerusR && !close.shown.pelvis && !close.shown.femurL, JSON.stringify([close.shown, close.last]).slice(0, 300));
  // raising the right arm: the drawn right arm moves, the left stays, and right is on the picture's left when facing the camera
  const a = close.frames.filter(f => f?.segs.humerusR && f.segs.humerusL), hy = (f, s) => -apply(f.segs['humerus' + s].mat, MJ['elbow' + s])[1];
  check('raising the right arm moves the right arm only', Math.abs(hy(a[0], 'L') - hy(a.at(-1), 'L')) < 25 && Math.max(...a.map(f => hy(f, 'R'))) - Math.min(...a.map(f => hy(f, 'R'))) > 120);
  check('the right arm is on the picture\'s left when the person faces the camera', apply(a[0].segs.humerusR.mat, MJ.shoulderR)[0] < apply(a[0].segs.humerusL.mat, MJ.shoulderL)[0]);
  const legs = play(k => MOVES.sit(k), { path: 'rehab', cam: { vis: { 11: 0.2, 12: 0.2, 13: 0.1, 14: 0.1, 15: 0.1, 16: 0.1 } } });
  check('a knee view without the shoulders shows the leg and no trunk', legs.shown.femurL && legs.shown.shankL && !legs.shown.torso, JSON.stringify(legs.shown));
}
/* ---- picture box, mirror, pace ---- */
{
  const r = containRect(1280, 720, 390, 700); check('object-fit: contain leaves equal bars', Math.abs(r.w - 390) < 1e-6 && Math.abs(r.y - (700 - 390 * 720 / 1280) / 2) < 1e-6);
  const p = toBox({ x: 320, y: 360 }, 1280, 720, 390, 700), q = toBox({ x: 320, y: 360 }, 1280, 720, 390, 700, true);
  check('the selfie view mirrors once', Math.abs(p.x + q.x - 390) < 1e-6 && p.y === q.y && p.x < 195 && q.x > 195);
  const m = pixelProjection(1280, 720, 200), clip = v => [0, 1, 2].map(i => m[i] * v[0] + m[4 + i] * v[1] + m[8 + i] * v[2] + m[12 + i]);
  const a = clip([0, 0, 0]), b = clip([1280, -720, 0]); check('picture corners land on the canvas corners', a[0] === -1 && a[1] === 1 && Math.abs(b[0] - 1) < 1e-6 && Math.abs(b[1] + 1) < 1e-6);
  check('nearer parts are drawn in front', clip([0, 0, 100])[2] < clip([0, 0, -100])[2]);
  const pace = createPace(); for (let i = 0; i < 40; i++) pace.push(33, 4); check('a phone that keeps up stays on full detail', pace.level === 'full');
  for (let i = 0; i < 60; i++) pace.push(33, 30); check('slow drawing drops detail first', pace.level === 'light');
  for (let i = 0; i < 120; i++) pace.push(260, 8); check('a phone that cannot follow in time gets no live layer', pace.level === 'off');
}
{ // read only, finite, sensible lengths
  const px = film(MOVES.squat(0.4), CAM), snap = JSON.stringify([px, px.world]), tr = createTracker(manifest); Object.freeze(px); px.forEach(Object.freeze); px.world.forEach(Object.freeze);
  for (let i = 0; i < 12; i++) { const q = film(MOVES.squat(0.4 + i / 30), CAM); q.forEach(Object.freeze); q.world.forEach(Object.freeze); Object.freeze(q); tr.push(q, i * 33, CAM); } tr.push(px, 9999, CAM);
  check('the landmarks it is given are never changed', JSON.stringify([px, px.world]) === snap);
  const L = play(k => MOVES.squat(k, { yaw: 45 }), { secs: 4, cam: { noise: 3, worldNoise: 0.012 } }).tr.lengths();
  check('lengths learned from the camera match the made-up body', Math.abs(L.thigh - SIZE.thigh) < 0.03 && Math.abs(L.trunk - SIZE.trunk) < 0.03 && Math.abs(L.forearm - SIZE.forearm) < 0.03, JSON.stringify(L));
  const bad = film(MOVES.squat(0.4), CAM); bad[25] = { x: NaN, y: NaN, v: 1 }; bad.world[26] = { x: NaN, y: 0, z: 0 };
  const tr2 = createTracker(manifest); let fin = true; for (let i = 0; i < 20; i++) { const q = film(MOVES.squat(i / 30), CAM); if (i > 10) { q[25] = bad[25]; q.world[26] = bad.world[26]; } const f = tr2.push(q, i * 33, CAM); for (const s of Object.values(f?.segs || {})) fin &&= s.mat.every(Number.isFinite); }
  check('broken points never reach the drawing', fin);
  check('the reference skeleton lengths are read from the manifest', modelLengths(MJ).thigh > 0.4 && modelLengths(MJ).thigh < 0.5);
}
/* ---- brief v2: movement nobody planned. Side step, a stop halfway down, a short reversal, a turn, then out of the picture ---- */
{
  const ease = (a, b, k) => { const x = Math.min(1, Math.max(0, (k - a) / (b - a))); return x * x * (3 - 2 * x); };
  const depth = k => 0.55 * Math.min(1, Math.max(0, (k - 2) / 0.45)) - 0.25 * ease(3.2, 3.5, k) + 0.3 * ease(3.6, 4, k) - 0.6 * ease(4.2, 4.8, k); // the stop at 2.45 s is sudden: full speed to nothing
  const pose = k => { const d = depth(k); return body({ at: [0.45 * ease(1, 1.5, k) + 3.2 * Math.max(0, k - 6.5), null, 0], yaw: 30 + 80 * ease(5, 6, k), lean: 40 * d, hipL: 95 * d, hipR: 95 * d, kneeL: 115 * d, kneeR: 115 * d, shL: 75 * d, shR: 75 * d }); };
  const r = play(pose, { secs: 8, cam: { noise: 2, worldNoise: 0.008 } }), err = (a, b) => { const e = []; r.frames.forEach((f, i) => { const k = i / 30; if (k < a || k >= b || !f?.segs) return; const q = film(pose(k), { ...CAM, noise: 0 }); for (const [s, j, id] of [['femurL', 'kneeL', 25], ['shankL', 'ankleL', 27], ['femurL', 'hipL', 23]]) if (f.segs[s]) { const p = apply(f.segs[s].mat, MJ[j]); e.push(Math.hypot(p[0] - q[id].x, -p[1] - q[id].y) / f.trunkPx); } }); return e; };
  for (const [name, a, b, lim] of [['a side step', 1, 1.6, 0.12], ['a sudden stop halfway down', 2.45, 2.75, 0.1], ['a short reversal', 3.2, 4, 0.12], ['a turn', 5, 6, 0.12]]) { const e = err(a, b); check(`${name}: the bones stay on the leg`, e.length > 12 && p95(e) < lim, `${e.length} p95 ${p95(e)?.toFixed(3)}`); }
  const still = err(2.65, 3.1); check('after the stop they rest where the body rests', med(still) < 0.03, med(still)?.toFixed(3));
  const gone = r.frames.slice(-15); check('walking out of the picture leaves nothing behind', gone.every(f => !f || !Object.keys(f.segs || {}).length), JSON.stringify(gone.at(-1)?.hidden));
}

if (fails) { console.log(`live-skeleton: ${fails} of ${n} FAILED`); process.exit(1); }
console.log(`live-skeleton: ${n} checks passed`);
