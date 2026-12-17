// Anatomical 3D skeleton (js/skeleton3d.js + models/skeleton/): real asset, pure solver, licence contract.
import fs from 'node:fs';
import * as K from '../js/skeleton3d.js';
import { checkAsset } from '../js/anatomy-rig.js';
import { sampleSquat3d, sampleSquat } from '../js/move-preview.js';

let n = 0, fail = 0;
const ok = (c, name, extra = '') => { n++; if (!c) { fail++; console.log('FAIL', name, extra); } };
const buf = fs.readFileSync(new URL('../models/skeleton/skeleton.glb', import.meta.url));
const manifest = JSON.parse(fs.readFileSync(new URL('../models/skeleton/manifest.json', import.meta.url), 'utf8'));
const glb = K.parseGLB(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));

// Asset: licence, attribution, local, every bone group, size
ok(checkAsset(K.assetDescriptor(manifest)).ok, 'asset passes the replacement contract', JSON.stringify(checkAsset(K.assetDescriptor(manifest)).errs));
ok(glb.copyright === K.ATTRIBUTION && manifest.attribution === K.ATTRIBUTION, 'exact CC BY attribution in the GLB and manifest');
ok(/CC BY 4\.0/.test(manifest.license) && manifest.commercialUse && manifest.redistributable, 'licence recorded');
ok(!/^https?:/.test(manifest.file) && fs.existsSync(new URL('../' + manifest.file, import.meta.url)), 'bundled locally');
ok(buf.length < 6e6, `mobile size (${(buf.length / 1e6).toFixed(2)} MB)`);
ok(Object.keys(glb.segments).length === 17 && manifest.segments.length === 17, '17 segments');
const names = manifest.segments.flatMap(s => s.bones);
for (const b of ['mandible', 'atlas', 'fifth lumbar vertebra', 'left first rib', 'body of sternum', 'left clavicle', 'right scapula', 'left hip bone', 'sacrum',
  'left humerus', 'left radius', 'left ulna', 'left lunate', 'distal phalanx of right thumb', 'left femur', 'left patella', 'right tibia', 'right fibula', 'left calcaneus', 'distal phalanx of left big toe'])
  ok(names.includes(b), `has ${b}`);
ok(names.length === 237, '237 bones');
for (const [k, m] of Object.entries(glb.segments)) ok(m.pos.length === m.nrm.length && m.idx.length % 3 === 0 && m.idx.reduce((a, b) => Math.max(a, b), 0) < m.pos.length / 3, `${k}: valid mesh`);

// Rest pose: a standing skeleton about 1.7 m tall in metres
const ys = Object.values(glb.segments).flatMap(m => Array.from({ length: m.pos.length / 3 }, (_, i) => m.pos[3 * i + 1]));
const height = ys.reduce((a, b) => Math.max(a, b), -9) - ys.reduce((a, b) => Math.min(a, b), 9);
ok(height > 1.55 && height < 1.9, `rest height ${height.toFixed(2)} m`);
ok(manifest.joints.hipL[0] > 0 && manifest.joints.hipR[0] < 0, '+X is the body\'s left');

// Solve the 3D squat
const frames = sampleSquat3d();
ok(K.has3D(frames), 'fixture carries 3D world points');
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const J = manifest.joints, restThigh = dist(J.hipL, J.kneeL), restShin = dist(J.kneeL, J.ankleL), restArm = dist(J.shoulderL, J.elbowL);
const ang = (a, b, c) => { const u = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], v = [c[0] - b[0], c[1] - b[1], c[2] - b[2]]; return Math.acos((u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) / Math.hypot(...u) / Math.hypot(...v)) * 180 / Math.PI; };
let prev = null, maxLen = 0, maxKnee = 0, minFoot = Infinity, maxFoot = -Infinity;
for (const f of frames) {
  const s = K.solvePose(manifest, f, prev); prev = s;
  maxLen = Math.max(maxLen, Math.abs(dist(s.joints.hipL, s.joints.kneeL) - restThigh), Math.abs(dist(s.joints.kneeL, s.joints.ankleL) - restShin), Math.abs(dist(s.joints.shoulderL, s.joints.elbowL) - restArm));
  const w = i => [f.w[i][0], -f.w[i][1], -f.w[i][2]];
  maxKnee = Math.max(maxKnee, Math.abs(ang(s.joints.hipL, s.joints.kneeL, s.joints.ankleL) - ang(w(23), w(25), w(27))));
  for (const k of ['L', 'R']) { const a = s.joints['ankle' + k]; minFoot = Math.min(minFoot, a[1]); maxFoot = Math.max(maxFoot, a[1]); }
  for (const m of Object.values(s.mats)) if (!m.every(Number.isFinite)) { ok(false, 'finite matrices'); break; }
}
ok(maxLen < 1e-6, `bones keep their own length through the squat (worst ${maxLen.toExponential(1)} m)`);
ok(maxKnee < 1.0, `knee bend follows the pose points (worst ${maxKnee.toFixed(2)}°)`);
ok(minFoot > -0.01 && maxFoot - minFoot < 0.06, `feet stay on the ground (ankle height ${minFoot.toFixed(3)}–${maxFoot.toFixed(3)} m)`);
const bottom = K.solvePose(manifest, frames[30]);
ok(bottom.joints.hipL[1] < K.solvePose(manifest, frames[0]).joints.hipL[1] - 0.25, 'hips drop in the squat');
ok(Math.abs(Math.abs(K.facingDeg(bottom)) - 90) < 10, `body faces sideways to the camera (${K.facingDeg(bottom).toFixed(0)}°)`);

// Unseen limb holds, dimmed; never swings
const hidden = { ...frames[30], px: frames[30].px.map((p, i) => (p && [13, 15].includes(i) ? { ...p, visibility: 0.1 } : p)) };
const held = K.solvePose(manifest, hidden, K.solvePose(manifest, frames[29]));
ok(held.estimated.has('forearmL') && !held.estimated.has('forearmR'), 'hidden forearm marked estimated, the other not');
ok(JSON.stringify(held.R.forearmL) === JSON.stringify(K.solvePose(manifest, frames[29]).R.forearmL), 'hidden forearm holds its last pose');
const none = K.solvePose(manifest, { px: [], w: null });
ok(none.estimated.size === 17 && Object.values(none.mats).every(m => m.every(Number.isFinite)), 'no points at all → rest pose, all dimmed, no crash');

// 2D-only frames (no world points) still solve
const flat = K.solvePose(manifest, sampleSquat()[30]);
ok(Object.values(flat.mats).every(m => m.every(Number.isFinite)), '2D-only frame solves without crashing');

// Camera + highlight helpers
const c0 = K.cameraFor({ yaw: 0 }), c90 = K.cameraFor({ yaw: 90 });
ok(c0.eye[2] > 3 && Math.abs(c90.eye[0] - 3.9 * Math.cos(8 * Math.PI / 180)) < 1e-6, 'orbit camera');
ok(K.highlightSegments(['leg']).join() === 'femurL,femurR,shankL,shankR' && K.highlightSegments(['nope']).length === 0, 'highlight groups');

// Levels of detail (anatomy brief): lighter files, same segments, picked per device, dropped when frames run slow.
for (const lod of ['medium', 'low']) {
  const L = manifest.lods?.[lod];
  ok(L && fs.existsSync(new URL('../' + L.file, import.meta.url)), `${lod} level listed and present`);
  const b2 = fs.readFileSync(new URL('../' + L.file, import.meta.url)), g2 = K.parseGLB(b2.buffer.slice(b2.byteOffset, b2.byteOffset + b2.byteLength));
  ok(Object.keys(g2.segments).sort().join() === Object.keys(glb.segments).sort().join(), `${lod}: same 17 segments as the full model`);
  ok(g2.copyright === glb.copyright && /BodyParts3D/.test(g2.copyright), `${lod}: carries the CC BY attribution`);
}
ok(manifest.lods.medium.triangles < manifest.triangles.kept && manifest.lods.low.triangles < manifest.lods.medium.triangles, 'each level is lighter than the one above');
ok(manifest.lods.low.bytes < 2.5e6, 'low level under 2.5 MB', manifest.lods.low.bytes);
ok(K.pickLod({ cores: 6 }) === 'high' && K.pickLod({ cores: 4 }) === 'medium' && K.pickLod({ cores: 8, memoryGB: 2 }) === 'low', 'device tier from cores and memory');
ok(K.pickLod({ cores: 8, saved: 'low' }) === 'low' && K.pickLod({ cores: 8, reduceData: true }) === 'low', 'a saved level or data saver wins');
ok(K.lighterLod('high') === 'medium' && K.lighterLod('low') === null, 'lighter level steps down and stops');
ok(K.slowFrames(Array(30).fill(33)) && !K.slowFrames(Array(30).fill(16.7)) && !K.slowFrames(Array(5).fill(50)), 'slow frames: median over 25 ms across 20+ frames');
{ const asked = []; const fake = u => { asked.push(u); return Promise.resolve({ ok: true, json: async () => manifest, arrayBuffer: async () => fs.readFileSync(new URL('../' + u, import.meta.url)).buffer }); };
  const r = await K.loadSkeleton({ fetchFn: fake, lod: 'low' });
  ok(r.lod === 'low' && asked.includes(manifest.lods.low.file) && !asked.includes(K.SKELETON_URL), 'loader fetches only the chosen level', asked.join(', ')); }

// Pose from joint angles (Performance Lab server estimate): known angles put joints where anatomy says they go.
{ const A = a => K.solveFromAngles(manifest, { a }), Jn = x => x.joints;
  const z = Jn(A({ kneeL: 0, kneeR: 0, hipL: 0, hipR: 0, trunkLean: 0, elbowL: 0, elbowR: 0, ankleL: 0, ankleR: 0 }));
  ok(Math.abs(z.kneeL[2] - z.hipL[2]) < 0.05 && Math.abs(z.ankleL[2] - z.kneeL[2]) < 0.05 && z.ankleL[1] < z.kneeL[1] && z.kneeL[1] < z.hipL[1], 'all zero: standing, knee under hip, ankle under knee');
  const sq = Jn(A({ kneeL: 90, kneeR: 90, hipL: 90, hipR: 90, trunkLean: 0, ankleL: 0, ankleR: 0 }));
  ok(sq.kneeL[2] - sq.hipL[2] > 0.3 && Math.abs(sq.kneeL[1] - sq.hipL[1]) < 0.12, 'hip 90°: thigh points forward (knee ahead of the hip, about level)', JSON.stringify([sq.hipL, sq.kneeL]));
  ok(sq.kneeL[1] - sq.ankleL[1] > 0.3 && Math.abs(sq.ankleL[2] - sq.kneeL[2]) < 0.12, 'then knee 90°: shin hangs straight down', JSON.stringify([sq.kneeL, sq.ankleL]));
  const ad = Jn(A({ hipL: 0, kneeL: 0, hipAddL: 20 })), ab = Jn(A({ hipL: 0, kneeL: 0, hipAddL: -20 }));
  ok(ad.kneeL[0] < z.kneeL[0] && ab.kneeL[0] > z.kneeL[0], 'left hip in (+) moves the left knee towards the midline, out (−) away');
  const adR = Jn(A({ hipR: 0, kneeR: 0, hipAddR: 20 }));
  ok(adR.kneeR[0] > z.kneeR[0], 'right hip in (+) moves the right knee towards the midline too');
  const ln = Jn(A({ trunkLean: 45 })), mid = j => (j.shoulderL[2] + j.shoulderR[2]) / 2 - (j.hipL[2] + j.hipR[2]) / 2;
  ok(mid(ln) > 0.2 && Math.abs(mid(z)) < 0.08, 'trunk lean 45° forward: shoulders ahead of the hips');
  const sb = Jn(A({ sideBend: 20 }));
  ok((sb.shoulderL[0] + sb.shoulderR[0]) / 2 > (z.shoulderL[0] + z.shoulderR[0]) / 2 + 0.05, 'side-bend to the left (+): shoulders shift to the body’s left (+X)');
  const el = Jn(A({ elbowL: 90 }));
  ok(el.wristL[2] - el.elbowL[2] > 0.15, 'elbow 90°: forearm points forward');
  const prev = A({ kneeL: 60 }), hid = K.solveFromAngles(manifest, { a: { kneeL: 10 }, hidden: ['kneeL'] }, prev);
  ok(hid.estimated.has('shankL') && JSON.stringify(hid.R.shankL) === JSON.stringify(prev.R.shankL), 'a hidden angle holds the last pose and is dimmed, never drawn from the hidden number');
  const miss = A({ kneeR: 30 });
  ok(miss.estimated.has('shankL') && miss.estimated.has('humerusL') && miss.estimated.has('pelvis') && !miss.estimated.has('shankR'), 'unsent angles (shoulders, pelvis tilt, a missing knee) are dimmed; a sent one is not');
  const tw = K.solveFromAngles(manifest, { a: { hipL: 80, kneeL: 90, trunkLean: 40, hipRotL: 5 }, hidden: ['hipRotL', 'sideBend'] });
  ok(!tw.estimated.has('femurL') && !tw.estimated.has('torso'), 'a hidden twist or side-bend is drawn neutral and does not dim a thigh or trunk whose main angle was measured');
  const fr = K.angleFrames({ t: [0, 0.5], kneeL: [5, 80], trunkLean: [0, 30] }, ['hipRotL']);
  ok(fr.length === 2 && fr[1].t === 500 && fr[1].a.kneeL === 80 && fr[0].hidden[0] === 'hipRotL', 'stored curves become angle frames (seconds → ms)');
}

// Joint inspection arc: drawn in the joint's bending plane, from the numbers it is given.
{ const sq = K.solveFromAngles(manifest, { a: { hipL: 90, kneeL: 90, trunkLean: 0 } }), kn = sq.joints.kneeL;
  const arc = K.rangeArc(sq, 'knee', 'L', 90, 180, { radius: 0.1 }), d = p => p.map((x, i) => (x - kn[i]) / 0.1);
  const at90 = d(arc.ends[0]), at180 = d(arc.ends[1]);
  ok(at90[1] < -0.9, 'knee arc at 90°: along the shin (down) in a hip-90 knee-90 squat', JSON.stringify(at90));
  ok(at180[2] > 0.9, 'knee arc at 180°: straight on from the thigh (forward)', JSON.stringify(at180));
  const st = K.solveFromAngles(manifest, { a: { hipL: 0, kneeL: 0 } }), sarc = K.rangeArc(st, 'knee', 'L', 60, 175, { radius: 0.1 }), sk = st.joints.kneeL;
  const span = Math.hypot(...sarc.ends[0].map((x, i) => x - sarc.ends[1][i]));
  ok(span > 0.1 && Math.abs(sarc.ends[0][0] - sk[0]) < 0.02, 'straight leg: the arc still opens fully, front to back (no sideways sliver)', `${span}`);
  ok(K.rangeArc(sq, 'knee', 'L', NaN, 120) === null && K.rangeArc(sq, 'wrist', 'L', 10, 20) === null, 'no arc without numbers or for an unknown joint');
  const cam = K.cameraFor({ aspect: 0.75 }), px = K.toScreen(cam.vp, kn, 720, 960);
  ok(px && px[0] > 0 && px[0] < 720 && px[1] > 0 && px[1] < 960, 'the knee projects onto the canvas');
}

// 17 Dec 2026 (brief §9): close-up regions, movement paths, matched comparison, held-part words. Display only.
{
  const sol = K.solvePose(manifest, frames[Math.floor(frames.length / 2)]);
  for (const r of ['head', 'spine', 'handL', 'handR', 'feet']) { const f = K.regionFocus(sol, r); ok(f && f.target.every(Number.isFinite) && f.zoom > 1, `close-up ${r}: a finite target and a zoom-in`); }
  ok(K.regionFocus(sol, null) === null && K.regionFocus(sol, 'nope') === null, 'whole body: no region focus');
  ok(K.regionFocus(sol, 'head').target[1] > K.regionFocus(sol, 'spine').target[1] && K.regionFocus(sol, 'spine').target[1] > K.regionFocus(sol, 'feet').target[1], 'head above spine above feet');
  const P = K.jointPaths(manifest, frames, ['kneeL', 'ankleL']);
  ok(P.kneeL.length === frames.length && P.kneeL.every(q => q && q.p.every(Number.isFinite) && q.est === false), 'paths: one point per frame, measured points not marked held');
  const kneeY = P.kneeL.map(q => q.p[1]); ok(Math.max(...kneeY) - Math.min(...kneeY) > 0.05, 'paths: the knee moves during the squat');
  const af = K.angleFrames({ t: [0, 0.1, 0.2], kneeL: [10, 40, 80], kneeR: [10, 40, 80], hipL: [5, 30, 60], hipR: [5, 30, 60], ankleL: [0, 10, 20], ankleR: [0, 10, 20], trunkLean: [0, 10, 20] });
  const PA = K.jointPaths(manifest, af, ['kneeL', 'wristL'], { solve: K.solveFromAngles });
  ok(PA.kneeL.every(q => !q.est) && PA.wristL.every(q => q.est), 'paths: a server replay marks the arms (not sent) as held, the knee as measured');
  const half = [{ t: 0 }, { t: 500 }, { t: 1000 }], other = [{ t: 0 }, { t: 1000 }, { t: 2000 }, { t: 3000 }];
  ok(K.matchFrame(half, 1, other) === 1 || K.matchFrame(half, 1, other) === 2, 'matched comparison: half-way matches half-way, not the same clock time');
  ok(K.matchFrame(half, 2, other) === 3 && K.matchFrame(half, 0, other) === 0 && K.matchFrame(half, 1, []) === -1, 'matched comparison: ends match ends; no other recording gives -1');
  const held = K.heldWords(K.solveFromAngles(manifest, af[1]));
  ok(held.includes('head and neck') && held.includes('upper arms') && !held.includes('shins'), 'held words: server replay names head, neck and arms, not the measured shins', held.join(', '));
  ok(K.heldWords(sol).length === 0 || !K.heldWords(sol).includes('shins'), 'held words: a camera frame with the legs seen does not call the shins held');
}

if (fail) { console.log(`skeleton3d: ${fail} of ${n} failed`); process.exit(1); }
console.log(`skeleton3d: ${n} checks passed`);
