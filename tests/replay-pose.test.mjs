// Deterministic replay (owner's brief §6, 17 Dec 2026): the same frame gives the same pose, held marks and geometry
// whichever way it is reached, holds are capped, gaps are boundaries, and nothing is filled in for scoring.
// Synthetic data only. Run: node tests/replay-pose.test.mjs
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { solvePose, solveFromAngles, angleFrames, jointPaths } from '../js/skeleton3d.js';
import { poseTimeline, rigTimeline, chronoTimeline, coverage, compareCheck, HOLD_MS, CHECKPOINT_EVERY } from '../js/replay-pose.js';
import { fitRig } from '../js/anatomy-rig.js';
import { sampleSquat3d } from '../js/move-preview.js';
import { squatPhases, bendSeries } from '../js/anatomy-4d.js';
import { newPoseBuffer, pushPose, POSE_KEEP } from '../js/move-contract.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const manifest = JSON.parse(readFileSync(join(ROOT, 'models/skeleton/manifest.json'), 'utf8'));
let n = 0, fails = 0;
const check = (name, ok, extra = '') => { n++; if (!ok) { fails++; console.log('FAIL', name, extra); } };
const dist = (a, b) => Math.hypot(...a.map((x, i) => x - b[i]));
const maxDiff = (a, b) => Math.max(...Object.keys(a.joints).map(k => dist(a.joints[k], b.joints[k])));
const kneeBend = (s, sd = 'L') => { const h = s.joints['hip' + sd], k = s.joints['knee' + sd], a = s.joints['ankle' + sd]; const u = h.map((x, i) => x - k[i]), v = a.map((x, i) => x - k[i]); return 180 - Math.acos(u.reduce((q, x, i) => q + x * v[i], 0) / Math.hypot(...u) / Math.hypot(...v)) * 180 / Math.PI; };

// The reported case: times 0, 0.12, 0.50 s; hip 0, 0, 0; knee 10, missing, 90.
const F = angleFrames({ t: [0, 0.12, 0.5], hipL: [0, 0, 0], kneeL: [10, null, 90] });
{ // Before: the viewer passed whatever it drew last. Seeking the middle from either end gave different knees.
  const fromStart = solveFromAngles(manifest, F[1], solveFromAngles(manifest, F[0])), fromEnd = solveFromAngles(manifest, F[1], solveFromAngles(manifest, F[2]));
  check('reproduced: the old path depends on the seek direction', Math.abs(kneeBend(fromStart) - kneeBend(fromEnd)) > 60, `${kneeBend(fromStart)} vs ${kneeBend(fromEnd)}`);
}
{ // After: chronological resolution. Seek to the middle from the start, from the end and cold.
  const a = poseTimeline(manifest, F, { solve: solveFromAngles }); a.at(0); const m1 = a.at(1);
  const b = poseTimeline(manifest, F, { solve: solveFromAngles }); b.at(2); const m2 = b.at(1);
  const c = poseTimeline(manifest, F, { solve: solveFromAngles }); c.at(2); c.at(0); const m3 = c.at(1);
  check('middle frame: same geometry from either end', maxDiff(m1, m2) < 1e-9 && maxDiff(m1, m3) < 1e-9, maxDiff(m1, m2));
  check('middle frame: knee held at the last measured 10°, not the next frame\'s 90°', Math.abs(kneeBend(m1) - kneeBend(a.at(0))) < 1e-6 && Math.abs(kneeBend(m2) - kneeBend(m1)) < 1e-9, kneeBend(m2));
  check('middle frame: same uncertainty (dimmed parts, held for 0.12 s)', [...m1.estimated].sort().join() === [...m2.estimated].sort().join() && m1.held.shankL === 120 && m2.held.shankL === 120 && m1.estimated.has('shankL'));
  check('middle frame: timestamp kept', m1.t === 120 && m2.t === 120);
  check('the frames themselves are not filled in (the missing knee stays missing)', F[1].a.kneeL === null && !Number.isFinite(F[1].a.kneeL));
  // The last frame is 380 ms later: longer than the hold limit, so it is an explicit gap boundary.
  const e = b.at(2);
  check(`a ${380} ms gap (> ${HOLD_MS} ms) is marked as a boundary`, e.gapBefore === 380 && !Object.keys(e.held).length, JSON.stringify(e.held));
}
{ // No pose is held indefinitely: knee missing for 1 s at 15 Hz.
  const t = Array.from({ length: 16 }, (_, i) => i / 15), knee = t.map((_, i) => (i === 0 ? 40 : null));
  const tl = poseTimeline(manifest, angleFrames({ t, hipL: t.map(() => 20), kneeL: knee }), { solve: solveFromAngles });
  const held = [...tl.values()].map(s => s.held.shankL ?? null), lapsed = [...tl.values()].map(s => s.lapsed.has('shankL'));
  check('a part is held no longer than the limit', held.every(h => h == null || h <= HOLD_MS) && held.filter(h => h != null).length === 3, JSON.stringify(held));
  check('after the limit it is marked "not measured" (lapsed) on every later frame, still dimmed', lapsed.slice(4).every(Boolean) && tl.at(15).estimated.has('shankL'));
  check('after the limit the shin follows the thigh (neutral), not the old 40° bend', kneeBend(tl.at(15)) < 1, kneeBend(tl.at(15)));
}
{ // Camera-point path (solvePose) over a long recording: any seek order gives identical poses, with bounded work.
  const base = sampleSquat3d({ thigh: 0.5, shin: 0.4 });
  const frames = Array.from({ length: 4 }, (_, k) => base.map(f => ({ ...f, t: f.t + k * (base.at(-1).t + 67) }))).flat();
  // hide the right shin's points on a stretch so holds and lapses happen
  const hid = frames.map((f, i) => (i % 40 > 30 ? { ...f, px: f.px.map((p, j) => (p && (j === 26 || j === 28) ? { ...p, visibility: 0.1 } : p)) } : f));
  const ref = poseTimeline(manifest, hid, { solve: solvePose }), refs = [...ref.values()];
  const rnd = poseTimeline(manifest, hid, { solve: solvePose }); let worst = 0, same = true;
  const order = [hid.length - 1, 0, 77, 76, 78, 31, 200, 5, ...Array.from({ length: 60 }, (_, i) => (i * 37) % hid.length)];
  for (const i of order) { const p = rnd.at(i); worst = Math.max(worst, maxDiff(p, refs[i])); same = same && [...p.estimated].sort().join() === [...refs[i].estimated].sort().join() && JSON.stringify(p.held) === JSON.stringify(refs[i].held); }
  check('camera points: random seeks match the chronological pass exactly', worst < 1e-9 && same, worst);
  check('camera points: holds happened in this recording', refs.some(s => Object.keys(s.held).length) && refs.some(s => s.lapsed.size));
  const st = rnd.stats();
  check(`bounded: one checkpoint per ${CHECKPOINT_EVERY} frames`, st.checkpoints <= Math.ceil(hid.length / CHECKPOINT_EVERY) + 1 && st.cached <= 8, JSON.stringify(st));
  // Paths use the same resolution (the viewer passes its timeline).
  const p1 = jointPaths(manifest, hid, ['ankleR'], { poses: i => ref.at(i) }), p2 = jointPaths(manifest, hid, ['ankleR'], { poses: i => rnd.at(i) });
  check('paths: same points and the same gaps from the shared timeline', JSON.stringify(p1) === JSON.stringify(p2));
}
{ // Prior-comparison path: a second timeline for the earlier recording, sought out of order.
  const cf = angleFrames({ t: [0, 0.1, 0.2, 0.3], kneeL: [20, null, null, 60], hipL: [10, 10, 10, 10] });
  const x = poseTimeline(manifest, cf, { solve: solveFromAngles }), y = poseTimeline(manifest, cf, { solve: solveFromAngles });
  x.at(3); const a = x.at(2); const b = y.at(2);
  check('comparison: the earlier recording\'s pose does not depend on the seek order', maxDiff(a, b) < 1e-9 && a.held.shankL === 200);
}
{ // Generic resolver: random order equals in-order, for any step.
  const step = (i, s) => ({ value: (s || 0) * 31 + i, state: ((s || 0) * 31 + i) % 1000003 });
  const a = chronoTimeline(500, step, { every: 16 }), b = chronoTimeline(500, step, { every: 16 }), all = [...a.values()];
  check('resolver: every seek order gives the in-order value', [499, 3, 250, 249, 251, 0, 17, 16, 15, 400].every(i => b.at(i) === all[i]));
  check('resolver: out of range is null, never an invented frame', b.at(-1) === null && b.at(500) === null);
}
{ // 2D fallback: rigs too.
  const base = sampleSquat3d({ thigh: 0.5, shin: 0.4 }).map((f, i) => (i % 9 === 4 ? { ...f, px: f.px.map((p, j) => (j === 25 || j === 27 ? { ...p, visibility: 0 } : p)) } : f));
  const lengths = { femurL: 60, tibiaL: 55, femurR: 60, tibiaR: 55 };
  const mk = () => rigTimeline(base, { fit: (px, prev) => fitRig(px, lengths, prev), project: i => base[i].px });
  const all = [...mk().values()], r = mk();
  check('2D rig: same held bones whichever way the frame is reached', [40, 4, 13, 12, 0].every(i => JSON.stringify(r.at(i)) === JSON.stringify(all[i])));
}
{ // Coverage words for a kept set with its middle dropped.
  const fr = [0, 67, 133, 5000, 5067].map((t, i) => ({ t, ...(i === 3 ? { gapBefore: true } : {}) }));
  const c = coverage(fr);
  check('coverage: a dropped middle is partial, with the gap given', c.partial && c.gaps.length === 1 && c.gaps[0].ms === 4867);
  check('coverage: a full recording is not partial', !coverage([0, 67, 133].map(t => ({ t }))).partial);
}
{ // Performance Lab: trials are compared only when protocol, athlete, timing, camera and phases agree.
  const curves = (n, dt = 0.04) => { const t = Array.from({ length: n }, (_, i) => +(i * dt).toFixed(3)); return { t, kneeL: t.map((_, i) => 10 + 100 * Math.sin(Math.PI * i / (n - 1))) }; };
  const test = (o = {}) => ({ id: 'x', athleteId: 'a1', preset: 'squat', ...o, report: { engine: 'E', deep: { method: 'two-camera' }, curves: curves(40), ...(o.report || {}) } });
  const phasesOf = t => squatPhases(bendSeries(angleFrames(t.report.curves), 'knee', 'L').map(p => ({ t: p.t, v: p.v == null ? null : p.v })));
  check('compare: same athlete, protocol, timing and camera: allowed', compareCheck(test(), test(), { phasesOf }).ok, JSON.stringify(compareCheck(test(), test(), { phasesOf })));
  const bad = [[{ athleteId: 'b2' }, /different athletes/], [{ preset: 'kick' }, /different movements/], [{ report: { engine: 'E', deep: { method: 'one-camera' }, curves: curves(40) } }, /camera set-up/],
    [{ report: { engine: 'E', deep: { method: 'two-camera' }, curves: curves(40, 0.12) } }, /different rates/], [{ report: { engine: 'E', deep: { method: 'two-camera' }, curves: curves(4) } }, /Too few frames/],
    [{ report: { engine: 'E', deep: { method: 'two-camera' }, curves: { t: [0, 0.1, 0.05, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7], kneeL: [10, 20, 30, 40, 50, 60, 70, 80, 90] } } }, /out of order/]];
  for (const [o, re] of bad) { const r = compareCheck(test(), test(o), { phasesOf }); check(`compare refused: ${re}`, !r.ok && r.reasons.some(x => re.test(x)), JSON.stringify(r)); }
  const flat = test({ report: { engine: 'E', deep: { method: 'two-camera' }, curves: { t: curves(40).t, kneeL: curves(40).t.map(() => 5) } } });
  check('compare refused for a squat without a complete rep in both (phases cannot be matched)', /phases cannot be matched/.test(compareCheck(test(), flat, { phasesOf }).reasons.join()));
}

{ // 18 Dec 2026 (V300 audit, phase 5): a deliberate change. A 90 s set is now thinned and kept whole (no hole).
  const sq = sampleSquat3d({ seconds: 4, hz: 15 }), buf = newPoseBuffer(), total = 90 * 15;
  for (let i = 0; i < total; i++) { const src = sq[i % sq.length], px = src.px.map(p => (p ? { ...p } : p)); px.world = src.w.map(q => (q ? { x: q[0], y: q[1], z: q[2] } : q)); pushPose(buf, px, i * 67 + 1); }
  const kept = buf.frames, cov = coverage(kept), ph = squatPhases(bendSeries(kept, 'knee', 'L'));
  check('90 s set: bounded, kept whole (no gap), thinned and marked so', kept.length <= POSE_KEEP.maxFrames && !buf.dropped && !cov.gaps.length && cov.thinned && kept[0].t === 1 && kept.at(-1).t === (total - 1) * 67 + 1, JSON.stringify(cov));
  check('90 s set: every rep is found, first and last included', ph.reps.length >= 20 && ph.reps[0].from < 2500 && ph.reps.at(-1).to > kept.at(-1).t - 2500, ph.reps.length);
}
{ // Everyday: a 4-minute set at the nominal 15 Hz is more than the buffer can hold even thinned. The first and the last
  // rep must both be reachable. (18 Dec 2026: was a 90 s set, which is now kept whole; see the case above.)
  const sq = sampleSquat3d({ seconds: 4, hz: 15 }), buf = newPoseBuffer(), total = 240 * 15;
  for (let i = 0; i < total; i++) { const src = sq[i % sq.length], px = src.px.map(p => (p ? { ...p } : p)); px.world = src.w.map(q => (q ? { x: q[0], y: q[1], z: q[2] } : q)); pushPose(buf, px, i * 67 + 1); } // 67 ms: the nominal 15 Hz limit
  const kept = buf.frames, cov = coverage(kept);
  check(`long set: bounded at ${POSE_KEEP.maxFrames} frames, the middle dropped`, kept.length === POSE_KEEP.maxFrames && buf.dropped + buf.thinned === total - POSE_KEEP.maxFrames && buf.dropped > 0 && kept[0].t === 1);
  check('long set: coverage is reported as partial, with the missing stretch', cov.partial && cov.gaps.length === 1 && cov.spanMs - cov.keptMs > 20000, JSON.stringify(cov));
  const series = bendSeries(kept, 'knee', 'L').map((p, i) => (kept[i].gapBefore ? { ...p, gap: true } : p)), ph = squatPhases(series);
  const gapT = kept[POSE_KEEP.head].t;
  check('long set: the first rep (in the first seconds) can be replayed', ph.reps.length > 5 && ph.reps[0].from < 2500, JSON.stringify(ph.reps[0]));
  check('long set: the last rep (in the final seconds) can be replayed', ph.reps.at(-1).to > kept.at(-1).t - 2500, `${ph.reps.at(-1)?.to} vs ${kept.at(-1).t}`);
  check('long set: no rep spans the dropped stretch', ph.reps.every(r => r.to < gapT || r.from >= gapT));
  const tl = poseTimeline(manifest, kept, { solve: solvePose }), last = tl.at(kept.length - 1), first = tl.at(0), atGap = tl.at(POSE_KEEP.head);
  check('long set: first and last frames draw; the frame after the gap carries nothing over', !!first?.joints?.kneeL && !!last?.joints?.kneeL && atGap.gapBefore > 20000 && !Object.keys(atGap.held).length);
  check('long set: no frame was invented (every pose time is a kept frame time)', [...tl.values()].every((p, i) => p.t === kept[i].t));
}

if (fails) { console.log(`replay-pose: ${fails} of ${n} FAILED`); process.exit(1); }
console.log(`replay-pose: ${n} checks passed`);
