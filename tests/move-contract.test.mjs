// Shared movement contract (js/move-contract.js): QK movement brief, 15 Dec 2026, section 1 and scenarios Q01, Q02.
// Synthetic frames only. Run: node tests/move-contract.test.mjs
import assert from 'node:assert/strict';
import * as M from '../js/move-contract.js';
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };

// A side-on squatter: the person's LEFT leg faces the camera (left ids well seen, right ids hidden behind).
function body(kneeDeg, { noise = 0, seed = 1 } = {}) {
  let s = seed; const rnd = () => { s = (s * 16807) % 2147483647; return (s / 2147483647 - 0.5) * 2 * noise; };
  const px = Array.from({ length: 33 }, () => ({ x: 0, y: 0, v: 0.1 }));
  const hip = { x: 300, y: 300 }, th = 160, sh = 160, k = kneeDeg * Math.PI / 180;
  const knee = { x: hip.x + th, y: hip.y + 40 }; // thigh forward
  const dir = Math.atan2(hip.y - knee.y, hip.x - knee.x) + k; // rotate from the thigh by the knee angle
  const ankle = { x: knee.x + sh * Math.cos(dir), y: knee.y + sh * Math.sin(dir) };
  const put = (i, p, v = 0.95) => { px[i] = { x: p.x + rnd(), y: p.y + rnd(), v }; };
  put(11, { x: 300, y: 100 }); put(13, { x: 330, y: 180 }); put(15, { x: 360, y: 250 });
  put(23, hip); put(25, knee); put(27, ankle);
  put(12, { x: 305, y: 100 }, 0.2); put(24, { x: 305, y: 300 }, 0.2); put(26, { x: 460, y: 340 }, 0.2); put(28, { x: 460, y: 500 }, 0.2);
  return px;
}
const kneeAt = t => 130 + 40 * Math.cos(2 * Math.PI * t / 2000); // 170° → 90° → 170°, 2 s per rep
const set = (hz, ms = 10_000, o = {}) => Array.from({ length: Math.floor(ms * hz / 1000) }, (_, i) => ({ t: i * 1000 / hz, px: body(kneeAt(i * 1000 / hz), { ...o, seed: i + 1 }) }));
const swapLR = px => { const q = px.map(p => ({ ...p })); for (let a = 1; a < 33; a += 2) if (a + 1 < 33 && a >= 11) [q[a], q[a + 1]] = [q[a + 1], q[a]]; return q; };

// ---- Q01: same rep at three quality tiers, mirrored and rotated → same side, angles, valid count; no interpolation counted
const base = M.measureReps(set(30), { joint: 'knee', side: 'L' });
ok(base.completed === 5 && base.reps.every(r => r.side === 'L'), `Q01 baseline: 5 reps on the left (${base.completed})`);
ok(base.reps.every(r => Math.abs(r.minAngle - 90) <= 2), 'Q01 baseline: lowest knee bend about 90°');
const tiers = { '15 fps': set(15), '30 fps noisy': set(30, 10_000, { noise: 1.5 }) };
for (const [k, fr] of Object.entries(tiers)) {
  const r = M.measureReps(fr, { joint: 'knee', side: 'L' });
  ok(r.completed === 5 && r.reps.every(x => Math.abs(x.minAngle - 90) <= 4), `Q01 tier ${k}: same count and angles (${r.completed})`);
}
// 60 fps display: every other frame is an interpolated copy that went wrong (exaggerated). It must not be measured or counted.
const disp = set(30).flatMap(f => [f, { t: f.t + 16, interpolated: true, px: body(40) }]);
const rd = M.measureReps(disp, { joint: 'knee', side: 'L' });
ok(rd.completed === 5 && rd.reps.every(x => x.minAngle >= 88), 'Q01: interpolated display frames are neither counted nor measured');
// Mirrored selfie: the model ran on a flipped image, so it labels the left leg "right". After canonical(), still left.
const mir = set(30).map(f => ({ ...f, mirrored: true, px: swapLR(f.px.map(p => ({ ...p, x: 720 - p.x }))) }));
const rm = M.measureReps(mir, { joint: 'knee', side: 'L' });
ok(rm.completed === 5 && rm.reps.every(r => r.side === 'L' && Math.abs(r.minAngle - 90) <= 2), 'Q01: mirrored selfie keeps the left leg on the left');
ok(M.measureReps(mir, { joint: 'knee', side: 'R' }).completed === 0, 'Q01: mirrored → the hidden right leg is not suddenly "seen"');
// Phone rotated 90° clockwise: coordinates turn, angles and side do not.
const rot = set(30).map(f => ({ ...f, rotation: 90, px: f.px.map(p => ({ ...p, x: -p.y, y: p.x })) }));
const rr = M.measureReps(rot, { joint: 'knee', side: 'L' });
ok(rr.completed === 5 && rr.reps.every((r, i) => r.minAngle === base.reps[i].minAngle), 'Q01: rotated phone → identical angles and count');
const rows = [base, rm, rr].map(r => JSON.stringify(r.reps.map(x => [x.side, x.minAngle])));
ok(new Set(rows).size === 1, 'Q01: the saved history is identical for normal, mirrored and rotated');

// ---- Q02: moving during setup, the wrist lost, another person enters, camera resumes
const curlAt = t => 105 + 60 * Math.cos(2 * Math.PI * t / 2000); // elbow 165° → 45°
function curlFrame(t, { hideWrist = false } = {}) {
  const px = Array.from({ length: 33 }, () => ({ x: 0, y: 0, v: 0.1 }));
  const sh = { x: 300, y: 100 }, el = { x: 300, y: 260 }, a = Math.PI / 2 - (180 - curlAt(t)) * Math.PI / 180;
  px[11] = { ...sh, v: 0.95 }; px[13] = { ...el, v: 0.95 }; px[15] = { x: el.x + 140 * Math.cos(a), y: el.y + 140 * Math.sin(a), v: hideWrist ? 0.1 : 0.95 };
  return px;
}
const people = (t, extra) => [{ cx: 300, cy: 300, size: 200 }, ...(extra ? [extra] : [])];
const Q2 = Array.from({ length: 30 * 24 }, (_, i) => {
  const t = i * 1000 / 30;
  const stranger = t >= 9000 && t < 11000 ? { cx: 320, cy: 300, size: 210 } : null; // someone walks right past
  const lost = t >= 12_500 && t < 13_000;
  return { t, px: curlFrame(t, { hideWrist: t >= 5000 && t < 7000 }), people: lost ? [] : people(t, stranger) };
});
const ident = M.trackIdentity(Q2, { w: 720 });
ok(ident.slice(30 * 9, 30 * 11).every(s => s === 'uncertain'), 'Q02: a second person near the tracked one → uncertain, never adopted');
ok(ident.slice(30 * 13 + 10).every(s => s === 'tracked'), 'Q02: same person re-acquired after the camera resumes');
const q2 = M.measureReps(Q2, { joint: 'elbow', side: 'L', readyAt: 3000, identity: ident, down: 80, up: 140 });
const starts = q2.reps.map(r => r.start);
ok(starts.every(s => s >= 3000), 'Q02: movement during setup is never counted');
ok(!starts.some(s => (s >= 4000 && s < 7000) || (s >= 8000 && s < 11_000) || (s >= 12_000 && s < 13_500)), 'Q02: no rep counted while the wrist was lost, a stranger was near, or tracking dropped');
ok(q2.completed >= 3 && q2.attempted > q2.completed, `Q02: valid reps kept (${q2.completed}), unfollowed ones only "attempted" (${q2.attempted})`);
const g = M.gateMetric('elbowBend', { view: 'side', hz: 30, frames: Q2.filter(f => f.t >= 5000 && f.t < 7000) });
ok(g.status === 'withheld' && g.reason, 'Q02: elbow feedback is withheld while the wrist is hidden');
ok(M.gateMetric('elbowBend', { view: 'side', hz: 30, frames: Q2.filter(f => f.t < 4000) }).status === 'ok', '…and available again when it is seen');

// ---- Contract rules
ok(M.observe(null) === 'missing' && M.observe({ x: 1, y: 1, v: 0.99, inferred: true }) === 'inferred', 'missing and inferred are distinct from seen');
ok(M.gateMetric('kneeBend', { view: 'front', hz: 30, frames: set(30) }).status === 'withheld', 'a visible skeleton from the wrong view never authorises knee bend');
ok(M.gateMetric('kneeBend', { view: 'side', hz: 5, frames: set(5) }).status === 'withheld', 'too slow a rate withholds');
ok(M.gateMetric('repTempo', { view: 'front', hz: 30, frames: set(30) }).status === 'ok', 'one metric withheld, another (timing) still available');
ok(M.gateMetric('kneeBend', { view: 'side', hz: 30, frames: set(30).map(f => ({ ...f, interpolated: true })) }).status === 'withheld', 'interpolated-only frames never pass the gate');
const A = M.makeAssessment({ scope: 'user:u1', mode: 'everyday', exercise: 'squat', view: 'side', provider: 'mediapipe-pose', modelRevision: 'lite-0.10', capturedAt: 1_800_000_000_000, rates: { acquisitionHz: 30, inferenceHz: 24, renderHz: 60 } });
ok(A.ok && Object.isFrozen(A.assessment) && A.assessment.rates.measurementHz === null && A.assessment.rates.renderHz === 60, 'assessment identity is versioned and frozen; unknown rates stay null, not copied from the display rate');
ok(!M.makeAssessment({ scope: 'x' }).ok, 'an assessment without provider, model revision or view is refused');
const c = M.setCounts({ attempted: 11, completed: 10, assessed: 8 });
ok(c.unassessed === 2 && c.final === 10, '10 completed, 8 assessed → 2 unassessed (not "bad")');
ok(M.setCounts({ completed: 10, assessed: 8, manual: 12 }).final === 12, 'a manual correction is the final count and is kept apart');
// 15 Dec 2026, deliberate change: QK turned the rehab switches on for his Dubai physio demos (rules signed off, DPT
// physiotherapist review done). Every other movement-brief switch still ships off.
// 17 Dec 2026: QK asked for the 3D anatomy viewer on ("turn on 3D anatomy"); it is replay only and never feeds a number.
// 18 Dec 2026, deliberate change: QK switched every feature on ("switch on each and every feature of the app"; licences for Atlas, Oxford Scores and FRAX confirmed). Was: off by default.
ok(Object.values(M.MOVEMENT_FLAGS).every(v => v === true), 'every movement-brief switch ships on');

// Per-device owner override (15 Dec 2026): defaults stay off, an override is read, unknown names are always off.
const mem = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; };
const st = mem();
ok(Object.keys(M.MOVEMENT_FLAGS).every(k => M.moveFlag(k, st) === M.MOVEMENT_FLAGS[k]), 'moveFlag: with no override every switch reads its shipped default'); // 15 Dec 2026: rehab ones now ship on
ok(M.setMoveFlag('rehabResults', false, mem()) && M.moveFlag('rehabResults', (() => { const x = mem(); M.setMoveFlag('rehabResults', false, x); return x; })()) === false, 'moveFlag: a device can still turn a shipped-on switch off');
// 18 Dec 2026, deliberate change: QK switched every feature on. Was: overrides turn one switch on; defaults off.
M.setMoveFlag('setReview', false, st);
ok(M.moveFlag('setReview', st) === false && M.moveFlag('videoRir', st) === true, 'moveFlag: an override turns off only that switch');
ok(M.MOVEMENT_FLAGS.setReview === true, 'moveFlag: the shipped default is unchanged by an override');
ok(M.moveFlag('nope', st) === false && M.moveFlag('setReview', { getItem: () => '{bad' }) === true, 'moveFlag: an unknown name reads off; broken storage reads the shipped default');
assert.throws(() => M.setMoveFlag('nope', true, st)); n++;
const { queueRows } = await import('../js/coach-move.js');
const db = { athletes: [{ id: 'a', name: 'Sample A', team: 'U18' }], tests: [
  { id: 't1', athleteId: 'a', preset: 'squat', at: 1, status: 'review', keyNumbers: [1, 2], draft: { retestAt: 5 } },
  { id: 't2', athleteId: 'a', preset: 'kick', at: 2, status: 'released', keyNumbers: [], draft: {} },
  { id: 't3', athleteId: 'a', preset: 'sprint', at: 3, status: 'review', keyNumbers: [1], draft: { retake: true } }] };
const q = queueRows(db, 10);
ok(q.map(r => r.id).join() === 't3,t2,t1', 'coach queue: newest first');
ok(q[0].status === 'needs-retake' && q[1].status === 'delivered' && q[2].status === 'ready-for-review', 'coach queue: status from the test');
ok(q[0].quality === 'partial' && q[1].quality === 'missing' && q[2].quality === 'complete', 'coach queue: data quality in three levels');
ok(/due/.test(q[2].retestDue), 'coach queue: a retest date in the past says due');
console.log(`move-contract: ${n} checks passed`);
