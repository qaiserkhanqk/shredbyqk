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

if (fail) { console.log(`skeleton3d: ${fail} of ${n} failed`); process.exit(1); }
console.log(`skeleton3d: ${n} checks passed`);
