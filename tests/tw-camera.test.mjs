// Digital Twin brief, requirement 12 (25 Dec 2026): camera biomechanics, single-leg squat knee test (js/kneetest.js).
// Auditor's replay (validation-kit/move-probe.mjs): a one-pixel hip excursion over 180 front-view frames at 30 fps
// (640 x 800) was scored as 3 squats with "Good knee control" from one leg, and the spoken line praised both legs; a
// 14.7° projected knee drift was explained by weak hip muscles.
// Required: zero squats and no quality conclusion without real movement; a suitable view, full phases, confidence and
// both sides before a both-sides claim; describe the movement only.
// Synthetic poses with a known answer. Run: TZ=Asia/Dubai node tests/tw-camera.test.mjs  (and TZ=Asia/Karachi)
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { analyseSingleLegSquat, kneeSay, SLS } from '../js/kneetest.js';
import { viewOf } from '../js/angles.js';
import { assessQuality } from '../js/measure.js';

let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const BANNED = /\b(accurate|validated|diagnos\w*|treat(s|ed|ing|ment)?|cure[sd]?|unlock\w*|elevate\w*|revolutionise\w*|game-changer)\b/i;
const CAUSE = /weak|weakness|imbalance|injury risk|risk of injury|abductor|external rotator|glute|old injury|less control|poor foot/i;
const text = r => JSON.stringify([r.findings, r.issues, kneeSay(r)]);
let seed = 7; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const gauss = () => Math.sqrt(-2 * Math.log(rnd() || 1e-9)) * Math.cos(2 * Math.PI * rnd());

// ---------- the auditor's fixture, exactly (left landmarks on the left of the picture) ----------
function auditSquat(amp, offset) {
  return Array.from({ length: 180 }, (_, i) => {
    const px = Array.from({ length: 33 }, () => ({ x: 320, y: 230, v: 1 })), drop = amp * (1 - Math.cos(i * 2 * Math.PI / 60)) / 2;
    const joint = (id, x, y) => { px[id] = { x, y, v: 1 }; };
    joint(11, 230, 130 + drop); joint(12, 410, 130 + drop); joint(23, 260, 360 + drop); joint(24, 380, 360 + drop);
    joint(25, 260 + offset * (drop / amp), 550 + drop / 2); joint(26, 380, 500 + drop / 2); joint(27, 260, 740); joint(28, 380, 650);
    return { px, t: i * 1000 / 30 };
  });
}
{ const f = auditSquat(1, 0), q = assessQuality(f, { w: 640, h: 800, minFps: 25, view: 'front', viewOf }), r = analyseSingleLegSquat(f);
  ok(q.score === 100, 'audit case: the recording itself is clear (the picture-quality score is not the fault)');
  ok(r.ok === false && Object.keys(r.legs).length === 0, 'one-pixel hip excursion: zero squats, no result (was 3 reps)');
  ok(r.findings.length === 0 && !/Good knee control/.test(text(r)), 'one-pixel excursion: no "Good knee control" and no finding at all');
  ok(r.counted.L.reps === 0 && r.counted.L.shallow === 0, 'not even a shallow squat is counted from one pixel');
  ok(/did not bend enough|No squats were found/.test(r.issues[0]) && !/both legs/.test(kneeSay(r)), 'it says what to do, and the spoken line praises nothing');
  for (const amp of [0, 2, 5, 10]) ok(!analyseSingleLegSquat(auditSquat(amp || 1e-9, 0)).ok, `hip excursion of ${amp} px on a 380 px leg: no squat`); }
{ const r = analyseSingleLegSquat(auditSquat(75, 20));
  ok(r.ok && r.legs.L?.reps === 3 && r.legs.L.maxFppa === 14.7 && !r.legs.R, 'audit drift case: 3 real squats on one leg, 14.7° measured');
  const f = r.findings.find(x => !x.ok);
  ok(f && /^Left knee moves inward \(14\.7°\)$/.test(f.title), 'the finding states the movement and the number');
  ok(!CAUSE.test(text(r)), 'no weak hips, muscle imbalance, old injury or injury risk anywhere in the result');
  ok(/does not show the reason/.test(f.why), 'it says one camera does not show the reason');
  ok(!r.praise && !r.bothSides && !/both legs|Right/.test(kneeSay(r)) && r.issues.some(x => /Only one leg|Only the left leg/.test(x)), 'one leg recorded: nothing is said about the other leg');
  ok(r.facing === 'back' && r.issues.some(x => /match your own left and right/.test(x)), 'left landmarks on the left of the picture: the person is asked to check the sides'); }

// ---------- a camera-facing fixture with adjustable faults ----------
// Person faces the camera: their left is on the right of the picture. The standing foot stays planted.
function sls({ legs = ['L', 'R'], reps = 4, fps = 30, depth = 0.2, fppaDeg = { L: 3, R: 3 }, noise = 0, v = 0.95, tilt = 0, hold = 0, stopAtBottom = false, hide = null, freeze = 0, repSec = 2, mirror = false, side90 = false } = {}) {
  const frames = []; let t = 0; const W = 720, LEG = 340, per = Math.round(fps * repSec);
  for (const side of legs) {
    const total = reps * per - (stopAtBottom ? Math.round(per / 2) : 0);
    for (let i = 0; i < total + hold; i++, t += 1000 / fps) {
      const ph = i < total ? 0.5 - 0.5 * Math.cos(2 * Math.PI * i / per) : 0, px = Array.from({ length: 33 }, () => ({ x: W / 2, y: 300, v }));
      const sh = side90 ? 20 : 90, hw = side90 ? 12 : 60;
      const set = (id, x, y, vis = v) => { px[id] = { x, y, v: vis }; };
      const hipY = 300 + LEG * depth * ph, footY = 300 + LEG;
      set(11, W / 2 + sh, 100 + LEG * depth * ph); set(12, W / 2 - sh, 100 + LEG * depth * ph);
      set(23, W / 2 + hw, hipY); set(24, W / 2 - hw, hipY);
      for (const s of ['L', 'R']) {
        const [k, a] = s === 'L' ? [25, 27] : [26, 28], hx = W / 2 + (s === 'L' ? hw : -hw), toMid = s === 'L' ? -1 : 1;
        if (s === side) { const half = (fppaDeg[s] * ph / 2) * Math.PI / 180, mid = (hipY + footY) / 2; set(k, hx + toMid * (mid - hipY) * Math.tan(half), mid); set(a, hx, footY); }
        else { set(k, hx, hipY + 120); set(a, hx, hipY + 190); } // free foot lifted
      }
      if (hide && i % per >= hide.from * per && i % per < hide.to * per) for (const id of hide.joints) px[id].v = 0.2;
      for (const id of [11, 12, 23, 24, 25, 26, 27, 28]) { px[id].x += noise * gauss(); px[id].y += noise * gauss(); }
      if (tilt) { const c = Math.cos(tilt * Math.PI / 180), s2 = Math.sin(tilt * Math.PI / 180); for (const p of px) { const dx = p.x - W / 2, dy = p.y - 400; p.x = W / 2 + dx * c - dy * s2; p.y = 400 + dx * s2 + dy * c; } }
      if (mirror) { for (const p of px) p.x = W - p.x; }
      frames.push({ t, px });
    }
  }
  if (freeze) for (let k = 1; k < frames.length; k++) if (k % Math.round(1 / freeze) !== 0) { /* keep */ } else frames[k] = { t: frames[k].t, px: frames[k - 1].px.map(p => ({ ...p })) };
  return frames;
}

// ---------- genuine positive reps (controls) ----------
{ const r = analyseSingleLegSquat(sls());
  ok(r.ok && r.legs.L.reps === 4 && r.legs.R.reps === 4 && r.bothSides, 'control: 4 real squats on each leg are all counted');
  ok(r.praise && r.findings.length === 1 && r.findings[0].title === 'Good knee control' && kneeSay(r) === 'Knee test done. Good knee control on both legs.', 'control: both legs, 3+ squats each, clear view → the both-legs praise is allowed');
  ok(r.facing === 'front' && !r.issues.length && r.quality.level === 'good', 'control: no issue raised on a clean recording');
  ok(Math.abs(r.legs.L.meanFppa - 3) < 1 && Math.abs(r.legs.R.meanFppa - 3) < 1, 'control: the measured angle is the true one (±1°)'); }
{ const r = analyseSingleLegSquat(sls({ fppaDeg: { L: 15, R: 4 } }));
  ok(Math.abs(r.legs.L.meanFppa - 15) <= 1.5 && Math.abs(r.legs.R.meanFppa - 4) <= 1.5, 'true 15° left / 4° right are measured within 1.5°');
  ok(r.findings.some(f => /^Left knee moves inward/.test(f.title)) && !r.findings.some(f => /^Right knee/.test(f.title)) && r.findings.some(f => /differ by/.test(f.title)) && !r.praise, 'the left is flagged, the right is not, the difference is stated, no praise');
  ok(!CAUSE.test(text(r)) && !BANNED.test(text(r).replace(/not a diagnosis/g, '')), 'every finding describes the movement only');
  ok(/Left knee moves inward/.test(kneeSay(r)) && !/fixes/.test(kneeSay(r)), 'the spoken line states the movement');
  // left/right reversal: the same movement on the other leg gives the mirror result, never a mixed one
  const m = analyseSingleLegSquat(sls({ fppaDeg: { L: 4, R: 15 } }));
  ok(m.findings.some(f => /^Right knee moves inward/.test(f.title)) && !m.findings.some(f => /^Left knee/.test(f.title)) && m.legs.R.meanFppa === r.legs.L.meanFppa && m.legs.L.meanFppa === r.legs.R.meanFppa, 'left/right reversal of the movement reverses the result exactly');
  // a flipped picture (or a film from behind): the numbers stay with the landmarks, and the person is told to check the sides
  const f = analyseSingleLegSquat(sls({ fppaDeg: { L: 15, R: 4 }, mirror: true }));
  ok(f.ok && f.facing === 'back' && f.legs.L.meanFppa === r.legs.L.meanFppa && f.issues.some(x => /match your own left and right/.test(x)), 'flipped picture: same numbers, plus the line asking to check left and right'); }
{ const r = analyseSingleLegSquat(sls({ noise: 2, fppaDeg: { L: 15, R: 4 } }));
  ok(r.ok && r.legs.L.reps === 4 && r.legs.R.reps === 4 && Math.abs(r.legs.L.meanFppa - 15) <= 2.5, 'ordinary landmark noise (2 px) does not lose or invent squats'); }

// ---------- one side only: never a both-sides claim ----------
{ const r = analyseSingleLegSquat(sls({ legs: ['L'] }));
  ok(r.ok && r.legs.L.reps === 4 && !r.legs.R && !r.bothSides && !r.praise && r.asymmetry === null, 'left leg only: a result for the left leg alone');
  ok(r.findings[0].neutral && /^Left knee stayed in line/.test(r.findings[0].title) && /says nothing about your right leg/.test(r.findings[0].why), 'it says the left knee stayed in line and that this says nothing about the right');
  ok(kneeSay(r) === 'Knee test done. Your left knee stayed in line. Record your right leg to compare.' && !/both/i.test(JSON.stringify(r.findings)), 'the spoken line names one leg and asks for the other');
  const R = analyseSingleLegSquat(sls({ legs: ['R'] }));
  ok(/^Right knee stayed in line/.test(R.findings[0].title) && /Record your left leg/.test(kneeSay(R)), 'and the same the other way round'); }
{ const r = analyseSingleLegSquat(sls({ reps: 2 }));
  ok(r.ok && r.bothSides && !r.praise && r.findings[0].neutral && !/Good knee control/.test(text(r)), `two squats a leg (fewer than ${SLS.praiseReps}): stated plainly, no praise`);
  const one = analyseSingleLegSquat(sls({ reps: 1, hold: 30, noise: 0.3 }));
  ok(!one.ok && /Only one full squat/.test(one.issues[0]), 'one squat on a leg is not reported as a result'); }

// ---------- partial reps ----------
{ const sh = analyseSingleLegSquat(sls({ depth: 0.05 }));
  ok(!sh.ok && sh.counted.L.reps === 0 && sh.counted.L.shallow === 4 && /too shallow/.test(sh.issues[0]), 'shallow dips (5% of the leg) are not squats; the person is told they were too shallow');
  ok(analyseSingleLegSquat(sls({ depth: SLS.minDepth + 0.01 })).ok && !analyseSingleLegSquat(sls({ depth: SLS.minDepth - 0.01 })).ok, 'boundary: just past the depth line counts, just short does not');
  const half = analyseSingleLegSquat(sls({ legs: ['L'], reps: 1, stopAtBottom: true }));
  ok(!half.ok && half.counted.L.incomplete === 1 && half.counted.L.reps === 0, 'down but never back up: not a squat');
  const cut = analyseSingleLegSquat(sls({ legs: ['L'], reps: 3, stopAtBottom: true }));
  ok(cut.ok && cut.legs.L.reps === 2 && cut.counted.L.incomplete === 1 && cut.issues.some(x => /left out/.test(x)), 'two full squats and one cut off at the bottom: two counted, and it says one was left out');
  const fast = analyseSingleLegSquat(sls({ legs: ['L'], reps: 6, repSec: 0.3, hold: 40, noise: 0.3 }));
  ok(!fast.ok && fast.counted.L.tooFast >= 5, 'bounces faster than half a second are not controlled squats');
  const mixed = analyseSingleLegSquat([...sls({ legs: ['L'], reps: 3 }), ...sls({ legs: ['R'], depth: 0.05 }).map(f => ({ ...f, t: f.t + 6000 }))]);
  ok(mixed.ok && mixed.legs.L && !mixed.legs.R && !mixed.praise && mixed.issues.some(x => /Only the left leg gave squats/.test(x)), 'full squats on the left, shallow on the right: a left result only, and the right is named as not counted'); }

// ---------- repeated static frames ----------
{ const still = sls({ legs: ['L'], reps: 1 })[0], frozen = Array.from({ length: 180 }, (_, i) => ({ t: i * 1000 / 30, px: still.px.map(p => ({ ...p })) }));
  const r = analyseSingleLegSquat(frozen);
  ok(!r.ok && !Object.keys(r.legs).length && !r.findings.length, 'the same frame 180 times: zero squats, nothing concluded');
  const deep = sls({ legs: ['L'], reps: 1 })[30], held = Array.from({ length: 180 }, (_, i) => ({ t: i * 1000 / 30, px: deep.px.map(p => ({ ...p })) }));
  ok(!analyseSingleLegSquat(held).ok, 'a frozen frame at the bottom of a squat is not a squat');
  const stall = analyseSingleLegSquat(sls({ freeze: 0.5 }));
  ok(!stall.ok && stall.withheld === 'stalled' && /stalled/.test(stall.issues[0]), 'half the frames repeated: the video stalled, result withheld'); }

// ---------- tilt ----------
{ ok(analyseSingleLegSquat(sls({ tilt: 4 })).ok, 'a phone 4° off level still gives a result');
  const t = analyseSingleLegSquat(sls({ tilt: 20 }));
  ok(!t.ok && t.withheld === 'tilt' && /tilted/.test(t.issues[0]) && !t.findings.length, 'a phone 20° off level: withheld, with what to change');
  const a = analyseSingleLegSquat(sls({ tilt: 4, fppaDeg: { L: 15, R: 4 } }));
  ok(Math.abs(a.legs.L.meanFppa - 15) <= 1.5, 'a small tilt does not change the knee angle (it is an angle between two segments)'); }

// ---------- view ----------
{ const s = analyseSingleLegSquat(sls({ side90: true }));
  ok(!s.ok && s.withheld === 'view' && /Face the camera/.test(s.issues[0]), 'side-on to the camera: withheld (this test reads the knee from the front)'); }

// ---------- occlusion and low light ----------
{ const occ = analyseSingleLegSquat(sls({ hide: { joints: [25, 26], from: 0.3, to: 0.7 } }));
  ok(!occ.ok && !occ.findings.length && (occ.counted.L.unclear === 4 || occ.withheld === 'quality'), 'knees hidden through the bottom of every squat: nothing concluded');
  ok(/hard to see|too limited/.test(occ.issues[0]), 'and it says the leg was hard to see');
  const part = analyseSingleLegSquat([...sls({ legs: ['L'], reps: 4 }), ...sls({ legs: ['R'], reps: 4, hide: { joints: [26, 28], from: 0.2, to: 0.8 } }).map(f => ({ ...f, t: f.t + 8000 }))]);
  ok(!part.legs.R && !part.praise && !/both legs/.test(kneeSay(part)), 'right leg hidden: no right result and no both-legs line');
  const dark = analyseSingleLegSquat(sls({ v: 0.4, noise: 6 }));
  ok(!dark.ok && !dark.findings.length && !/Good knee control/.test(text(dark)), 'low light (joints at 0.4 confidence, heavy jitter): nothing concluded');
  const dim = analyseSingleLegSquat(sls({ v: 0.7 }));
  ok(dim.ok && !dim.praise && dim.quality.level === 'fair' && dim.findings[0].neutral && /not ideal/.test(dim.findings[0].why), 'a fair view gives a plain statement, not praise');
  const missing = sls().map(f => ({ t: f.t, px: f.px.map(p => ({ x: p.x, y: p.y })) })); // no confidence value at all
  ok(!analyseSingleLegSquat(missing).ok, 'a missing confidence value is not read as "clearly seen"'); }
{ ok(!analyseSingleLegSquat([]).ok && !analyseSingleLegSquat(sls().slice(0, 20)).ok && !analyseSingleLegSquat(null).ok, 'empty, very short or missing recordings: no result, no crash'); }

// ---------- callers: the spoken and saved result come from the same rule ----------
{ const app = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8'), src = fs.readFileSync(new URL('../js/kneetest.js', import.meta.url), 'utf8');
  ok(/say\(kneeSay\(r\), \{ id: 'sls_done_'/.test(app) && !/'Knee test done\. Good knee control on both legs\.'/.test(app), 'js/app.js speaks kneeSay(r); the fixed both-legs line is gone from it');
  ok(/if \(!r\.ok\) return fail\(r\.issues\[0\] \|\| 'No single-leg squats found\.'\);\s*\n\s*S\.knees \|\|= \[\];/.test(app), 'a withheld result is shown as "No result yet" and is never saved to the knee history or a rehab plan');
  const strings = src.split('\n').filter(l => /title:|why:|issues\.push|return `Knee|return 'Knee/.test(l)).join('\n');
  ok(!CAUSE.test(strings) && !BANNED.test(strings), 'no cause, weakness or banned word in any user-facing line of js/kneetest.js'); }

console.log(`tw-camera: all ${n} pass`);
