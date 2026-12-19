// Pure helpers behind the 4D anatomy viewer (QK master brief rev 3, 17 Dec 2026): one bend-from-straight wording,
// the angle trace, squat phases from the frames, "tracking unsure" spans, the data-type label, the elapsed clock,
// the fixed framing and the muscle coverage audit of the real GLB files. No drawing, no browser.
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { DATA_TYPES, dataTypeOf, bendFromJoint, bendLabel, bendSeries, tracedSide, squatPhases, repAt, unsureFrames, elapsedWords } from '../js/anatomy-4d.js';
import { muscleInventory, ALL_MUSCLE_MESHES, REQUIRED_REGIONS } from '../js/muscles3d.js';
import { parseGLB, solvePose, solveFromAngles, fitView, cameraFor, toScreen } from '../js/skeleton3d.js';

let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };

// One wording everywhere: bend from straight.
ok(bendFromJoint(180) === 0 && bendFromJoint(68) === 112 && bendFromJoint(NaN) === null, 'bend = 180 − joint angle');
ok(bendLabel('knee', { at: 112, about: true }) === 'Knee bend: about 112° (0° = straight)', 'single value wording');
ok(bendLabel('knee', { lo: 4, hi: 146, when: 'this set' }) === 'Knee bend this set: 4° to 146° (0° = straight)', 'range wording');
ok(!/180° is straight|from straight\b(?! =)/.test(bendLabel('hip', { at: 95 })), 'no old wording');

// A made-up 2-rep squat: angle frames at 30 Hz, knee joint angle 175 → 70 → 175 twice.
const T = 4000, fr = [];
for (let t = 0; t <= T; t += 1000 / 30) { const ph = (t / 2000) % 1, bend = 5 + 105 * (1 - Math.cos(ph * 2 * Math.PI)) / 2; fr.push({ t: Math.round(t), a: { kneeL: bend, kneeR: bend, hipL: bend * 0.8, hipR: bend * 0.8 } }); }
const ser = bendSeries(fr, 'knee', 'L');
ok(ser.length === fr.length && Math.abs(Math.max(...ser.map(p => p.v)) - 110) < 1, 'angle frames: series in degrees of bend');
const ph = squatPhases(ser);
ok(ph.reps.length === 2, `two reps found (${ph.reps.length})`);
for (const r of ph.reps) {
  const { descent, bottom, ascent } = r.phases;
  ok(descent[0] < descent[1] && descent[1] <= bottom[0] && bottom[0] < bottom[1] && bottom[1] <= ascent[0] && ascent[0] < ascent[1], `rep ${r.rep}: descent, bottom, ascent in order`);
}
ok(repAt(ph.reps, ph.reps[1].from + 10) === 1 && repAt(ph.reps, -5) === -1, 'repAt finds the rep at a time');
ok(squatPhases(ser.map(p => ({ ...p, v: 10 }))).reps.length === 0 && squatPhases(ser.map(p => ({ ...p, v: 10 }))).reason, 'no movement: no phases, and a reason');

// Data type: never presented as recorded when estimated.
ok(dataTypeOf(fr) === 'angles' && dataTypeOf(fr, { dataType: 'demo' }) === 'demo', 'angle frames are an illustration; demo is labelled');
ok(dataTypeOf([{ t: 0, px: [[0, 0, 1]], w: [[0, 0, 0]] }]) === 'estimated' && dataTypeOf([{ t: 0, px: [[0, 0, 1]] }]) === 'flat', 'one camera: estimated depth or flat');
ok(Object.values(DATA_TYPES).every(s => !/recorded/i.test(s)), 'no data-type label claims "recorded"');

// Tracking unsure: an impossible knee and a bone-length jump are flagged, the clean frames are not.
const bad = fr.map((f, i) => (i === 40 ? { ...f, a: { ...f.a, kneeL: 178 } } : f));
const u = unsureFrames(bad);
ok(u.flags[40] && !u.flags[10] && u.spans.some(([a, b]) => a <= 40 && b >= 40), 'impossible knee flagged as a span');
ok(unsureFrames(fr).spans.length === 0, 'clean recording: nothing flagged');

// Elapsed clock words.
ok(elapsedWords(1230, 0, 4000) === '1.23 s of 4.00 s', 'true elapsed time');

// Real files: bones and muscles parse; the inventory is honest about what's missing.
const man = JSON.parse(readFileSync(new URL('../models/skeleton/manifest.json', import.meta.url)));
const mglb = parseGLB(readFileSync(new URL('../models/skeleton/muscles-high.glb', import.meta.url)).buffer.slice(0));
const names = Object.keys(mglb.segments);
// 17 Dec 2026: 55 muscles added (head and neck, hip, hand, foot, deep forearm and leg), 84 → 198 meshes.
ok(names.length === 198 && ALL_MUSCLE_MESHES.every(m => names.includes(m)), `real muscle GLB: 198 meshes, every listed muscle on both sides (${names.length})`);
const inv = muscleInventory(names);
// 17 Dec 2026: every region now has muscles on both sides; the gate still fails because the trunk lacks latissimus
// dorsi and the abdominal wall (not in BodyParts3D 4.0), and face, deep hip rotators and small foot muscles are listed missing.
ok(inv.fullAnatomy === false && !inv.empty.length && inv.partial.includes('trunk') && inv.partial.includes('foot'), 'full-anatomy gate stays failed: trunk and foot still partial, no region empty');
ok(inv.bothSides && REQUIRED_REGIONS.every(r => r in inv.regions), 'every region reported, every muscle both sides');

// Framing: one fixed view fits every frame, feet and head inside the picture.
const sols = []; let prev = null;
for (const f of fr) sols.push(prev = solveFromAngles(man, f, prev));
const fit = fitView(sols, { aspect: 0.75 });
const cam = cameraFor({ yaw: 90, pitch: 8, aspect: 0.75, target: fit.target, dist: fit.dist });
const inside = sols.every(s => ['ankleL', 'ankleR', 'wristL', 'wristR'].every(k => { const p = toScreen(cam.vp, s.joints[k], 720, 960); return p && p[0] > 0 && p[0] < 720 && p[1] > 0 && p[1] < 960; }));
ok(inside, 'fixed framing keeps feet and hands in view for every frame');
ok(JSON.stringify(fitView(sols)) === JSON.stringify(fitView(sols)), 'framing is deterministic');

// Performance Lab arms: no shoulder angle sent → hang straight down, marked illustrative; sent → used.
const s0 = solveFromAngles(man, { t: 0, a: { kneeL: 90, kneeR: 90, hipL: 80, hipR: 80, trunk: 30 } });
const dirL = [0, 1, 2].map(i => s0.joints.elbowL[i] - s0.joints.shoulderL[i]);
ok(s0.illustrative.has('humerusL') && dirL[1] < -0.9 * Math.hypot(...dirL), 'no shoulder angle: upper arm hangs straight down, illustrative');
const s1 = solveFromAngles(man, { t: 0, a: { kneeL: 90, kneeR: 90, shoulderL: 90, shoulderR: 90 } });
ok(!s1.illustrative.has('humerusL'), 'shoulder angle sent: used, not illustrative');


console.log(`anatomy-4d: ${n} checks passed`);
