// Skeletal avatar contract (js/anatomy-rig.js): QK movement brief, 15 Dec 2026, section 1. Synthetic frames only.
// Run: node tests/anatomy-rig.test.mjs
import assert from 'node:assert/strict';
import * as R from '../js/anatomy-rig.js';
import { LIB } from '../js/library.js';
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };

const groups = new Set(R.BONES.map(b => b.group));
ok(R.REQUIRED_GROUPS.every(g => groups.has(g)), 'skull, spine, ribs, clavicles, scapulae, pelvis, limbs, hands and feet are all in the rig');
for (const nm of ['skull', 'ribcage', 'clavicleL', 'scapulaR', 'pelvis', 'femurL', 'tibiaR', 'handL', 'footR']) ok(R.BONES.some(b => b.name === nm), `bone ${nm}`);

const frame = (dx = 0, { hide = [] } = {}) => ({ px: Array.from({ length: 33 }, (_, i) => ({ x: 100 + (i % 7) * 30 + dx * (i > 22 ? 1 : 0), y: 50 + i * 15, v: hide.includes(i) ? 0.1 : 0.95 })) });
const frames = [frame(0), frame(3), frame(-3), frame(1)];
const L = R.segmentLengths(frames);
ok(Number.isFinite(L.femurL) && L.femurL > 0, 'stable femur length from seen frames');
const rig = R.fitRig(frame(10).px, L);
const len = b => Math.hypot(b.to.x - b.from.x, b.to.y - b.from.y);
ok(Math.abs(len(rig.bones.femurL) - L.femurL) < 1e-9, 'every fitted bone keeps its stable length (no stretching)');
ok(Object.isFrozen(rig) && rig.display === true && R.measurable(rig) === false, 'the avatar is display-only and never measurable');
const hidden = R.fitRig(frame(0, { hide: [25, 27] }).px, L, rig);
ok(hidden.bones.tibiaL.estimated === true && hidden.bones.tibiaL.to.x === rig.bones.tibiaL.to.x, 'an unseen shin holds its last pose, dimmed, instead of swinging');
ok(R.fitRig(frame(0, { hide: [25, 27] }).px, L, null).bones.tibiaL === null, 'with no earlier pose the unseen shin is not drawn (never invented)');
ok(R.viewLabel('side', 'side') === 'Recorded view' && R.viewLabel('side', 'front') === 'Estimated view (one camera)', 'perspectives the camera did not record are labelled estimated');
ok(R.checkAsset(R.FALLBACK_ASSET).ok, 'the generated fallback meets the asset contract');
const bad = R.checkAsset({ name: 'x', source: 'web', license: 'unknown', attribution: '', file: 'https://cdn.example/skel.glb', bones: ['femurL'] });
ok(!bad.ok && bad.errs.some(e => /commercial/.test(e)) && bad.errs.some(e => /local file/.test(e)) && bad.errs.some(e => /no head/.test(e)), 'an unlicensed, CDN-hosted or incomplete model is refused');
const sq = Object.values(LIB).find(x => x.pattern === 'squat');
const mus = R.musclesFor(sq);
ok(mus && mus.primary.length && !mus.secondary.length && /Not measured from your video/.test(mus.note), 'muscles targeted come from the exercise guide only, secondary groups left empty until reviewed');
console.log(`anatomy-rig: ${n} checks passed`);
