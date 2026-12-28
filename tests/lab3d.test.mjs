// 3D Lab: a synthetic athlete with known 3D angles, "filmed" by two virtual cameras (side + front, different
// resolutions, zoom and placement, the front camera started 0.5 s late, with pixel jitter). The lab must find the
// sync and recover the true angles.
import { reconstruct, reconstructMulti, syncAll, motionLag, resample, clapTime, measure, report, toCSV, summary, facingSign, LANDMARK as L } from '../js/lab3d.js';
import { pose, film, demoVideos4, filmCam } from '../js/lab-demo.js';
import { reconstructCalibrated, findStill, tiltToCam, calibLine } from '../js/lab3d-calib.js';

let fail = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : ' ' + extra}`); if (!ok) fail++; };
const side = film('side', { W: 1920, H: 1080, ppm: 420 });
const front = film('front', { W: 1080, H: 1920, ppm: 600, t0: 0.5 }); // started recording 0.5 s later → its clock reads 0.5 s less
check('side view: facing direction found', facingSign(side) === 1);
const lag = motionLag(resample(side, 60), resample(front, 60), { hz: 60 });
check(`sync: motion match finds the 0.5 s offset (found ${lag.lag.toFixed(3)} s, match ${lag.r.toFixed(2)})`, Math.abs(lag.lag - 0.5) <= 1 / 60 + 1e-9 && lag.r > 0.95);

const rec = reconstruct(side, front, { heightM: 1.75, sideW: 1920, sideH: 1080, frontW: 1080, frontH: 1920, lag: lag.lag });
check('reconstruct: overlapping frames at 60 Hz', rec.frames.length > 300 && rec.info.hz === 60);
const errs = rec.frames.map(f => { const truth = pose(f.t + 0).k; const m = measure(f.P); return Math.max(Math.abs(m.kneeL - truth), Math.abs(m.kneeR - truth)); });
const mae = errs.reduce((a, b) => a + b, 0) / errs.length;
check(`3D knee bend matches the truth (mean error ${mae.toFixed(1)}°, worst ${Math.max(...errs).toFixed(1)}°)`, mae < 3 && Math.max(...errs) < 8);

// A pose with both knees moving in: the front view sees it; the 3D angle reports it as valgus. Knee-in is judged at about
// 60° of knee bend on the way down (QK sign-off 11 Dec 2026), where this pose's cave is smaller than at depth, so 1.5.
const vS = film('side', { W: 1920, H: 1080, ppm: 420, opts: { valgus: 1.5 } }), vF = film('front', { W: 1080, H: 1920, ppm: 600, opts: { valgus: 1.5 } });
const vRec = reconstruct(vS, vF, { heightM: 1.75, sideW: 1920, sideH: 1080, frontW: 1080, frontH: 1920 });
const vRep = report(vRec, { preset: 'squat' });
check('squat report: deepest point found', vRep.key?.label === 'Deepest point' && Math.abs(vRep.rows.find(r => r.key === 'kneeL').at - 100) < 6, JSON.stringify(vRep.rows.find(r => r.key === 'kneeL')));
const valgAt = Math.max(vRep.rows.find(r => r.key === 'valgusL').at, vRep.rows.find(r => r.key === 'valgusR').at);
check(`knee alignment: valgus seen at the bottom (${valgAt.toFixed(0)}°) and flagged`, valgAt > 5 && vRep.flags.some(f => /Knees moving in/.test(f) && /about 60° of knee bend/.test(f)), JSON.stringify(vRep.flags));
const plain = report(rec, { preset: 'squat' });
check('knee alignment: straight knees are not flagged', !plain.flags.some(f => /Knees moving in/.test(f)), JSON.stringify(plain.flags));

// Rotation only shows in 3D: shoulders twisting ±30° over still hips.
const tS = film('side', { W: 1920, H: 1080, ppm: 420, opts: { twist: 30 } }), tF = film('front', { W: 1080, H: 1920, ppm: 600, opts: { twist: 30 } });
const tRec = reconstruct(tS, tF, { heightM: 1.75, sideW: 1920, sideH: 1080, frontW: 1080, frontH: 1920 });
const seps = tRec.frames.map(f => measure(f.P).separation), sepRange = Math.max(...seps) - Math.min(...seps);
check(`rotation: hip–shoulder separation range ≈ 60° (found ${sepRange.toFixed(0)}°)`, Math.abs(sepRange - 60) < 8);

// Bowling report: release found, elbow and counter-rotation lines present, framed as screening.
const bRep = report(tRec, { preset: 'bowling', bowlArm: 'R' });
check('bowling report: release, elbow vs the ICC 15° line (screening only), counter-rotation', bRep.key?.label.startsWith('Ball release') && bRep.flags.some(f => /15°/.test(f) && /Screening only/.test(f)) && bRep.flags.some(f => /counter-rotation/.test(f)));

// Left–right asymmetry.
const aS = film('side', { W: 1920, H: 1080, ppm: 420 }), aF = film('front', { W: 1080, H: 1920, ppm: 600 });
const aRec = reconstruct(aS, aF, { heightM: 1.75, sideW: 1920, sideH: 1080, frontW: 1080, frontH: 1920 });
aRec.frames.forEach(f => { f.P[L.lKn] = { ...f.P[L.lKn], z: f.P[L.lKn].z * 0.6 }; }); // left knee bends less
check('asymmetry: a 10°+ left–right difference is flagged', report(aRec, { preset: 'squat' }).flags.some(f => /difference between left and right/.test(f)));

// Clap sync from audio, and errors.
const rate = 8000, audio = new Float32Array(rate * 5).map(() => (Math.random() - 0.5) * 0.01); for (let i = 0; i < 400; i++) audio[Math.floor(rate * 1.3) + i] = (i % 2 ? 1 : -1) * 0.9;
check('clap: found at 1.3 s', Math.abs(clapTime(audio, rate) - 1.3) < 0.02);
check('clap: silence → no clap', clapTime(new Float32Array(rate * 3).map(() => (Math.random() - 0.5) * 0.01), rate) === null);
let threw = false; try { reconstruct(side, film('front', { W: 1080, H: 1920, ppm: 600, t0: 20 }), { lag: 0 }); } catch (e) { threw = /overlap/.test(e.message); }
check('no overlap → a clear message', threw);

check('CSV export: header + one row per frame', toCSV(rec, plain).split('\n').length === rec.frames.length + 1);
check('history summary: no video or frames kept', !('frames' in summary(plain, { athlete: 'Test' })) && summary(plain, { athlete: 'Test' }).rows.length > 3);

// ---- Four cameras: side-right, front, side-left, back; each started at a different moment; a side camera can't
// see the far-side limbs well (extra noise, low visibility). Four cameras should measure the hidden leg far better.
{
  const V = demoVideos4({});
  const sync = syncAll(V);
  check(`4 cameras: each synced to the first (found ${sync.lags.map(l => l.toFixed(2)).join(', ')} s)`, [0, 0.5, 1.2, 0.8].every((x, i) => Math.abs(sync.lags[i] - x) <= 1 / 60 + 1e-9), JSON.stringify(sync));
  const views = V.map((v, i) => ({ ...v, lag: sync.lags[i] }));
  const err = rec => { const e = rec.frames.map(f => Math.abs(measure(f.P).kneeL - pose(f.t).k)); return e.reduce((a, b) => a + b, 0) / e.length; };
  const two = err(reconstructMulti([views[0], views[1]], { heightM: 1.75 })), four = err(reconstructMulti(views, { heightM: 1.75 }));
  check(`4 cameras: the leg hidden from one side camera is measured better (left knee error ${two.toFixed(1)}° with 2 → ${four.toFixed(1)}° with 4)`, four < two * 0.6 && four < 3, `${two} → ${four}`);
  check('4 cameras: works with 3 as well', err(reconstructMulti(views.slice(0, 3), { heightM: 1.75 })) < two);
  let threw = ''; try { reconstructMulti([views[0], views[2]]); } catch (e) { threw = e.message; }
  check('4 cameras: two side cameras alone → asks for a front or back camera', /front or back/.test(threw));
  check('4 cameras: clap sync when every video has a clap', JSON.stringify(syncAll(V, { claps: [2.0, 1.5, 0.8, 1.2] }).lags) === JSON.stringify([0, 0.5, 1.2, 0.8]));
}

// ---- Calibration (js/lab3d-calib.js): the cameras are NOT exactly 90° apart and level. A synthetic athlete stands still
// for 2 s (arms slightly out, feet turned out 8°), then squats; real pinhole cameras 4 m away film it with perspective
// and pixel jitter. The old method assumes 90° and level; the calibrated one solves the camera angle from the still
// pose. All numbers below are SYNTHETIC: they show the maths works, not how it does on real phones.
{
  const opts = { still: 2, toeOut: 8 };
  const K = ['kneeL', 'kneeR', 'hipL', 'hipR', 'valgusL', 'valgusR', 'trunkLean', 'sideBend', 'pelvisRot'];
  const mae = rec => { const e = []; for (const f of rec.frames) { const m = measure(f.P), tr = measure(pose(f.t, opts).P); for (const k of K) if (Number.isFinite(m[k]) && Number.isFinite(tr[k])) e.push(Math.abs(m[k] - tr[k])); } return e.reduce((a, b) => a + b, 0) / e.length; };
  const rig = ({ sideAz = -96, beta, second = 'back', pitch = 0, roll = 0, jitter = 2 }) => {
    const s = filmCam({ az: sideAz, W: 1920, H: 1080, pitch, roll, opts, seed: 3, jitter });
    const b = filmCam({ az: second === 'back' ? sideAz - beta : sideAz + beta, W: 1080, H: 1920, pitch, roll: -roll, opts, seed: 5, jitter, kind: second });
    return { views: [{ pos: 'sideR', ...s }, { pos: second, ...b }], tilts: [s.tilt, b.tilt] };
  };
  const ref = resample(filmCam({ az: -96, W: 1920, H: 1080, opts, jitter: 6 }).frames, 60);
  const st = findStill(ref, { hz: 60, w: 1920, h: 1080 });
  check(`calibration: the still pose at the start is found (${st ? st.t0.toFixed(2) + '–' + st.t1.toFixed(2) + ' s' : 'none'})`, st && st.t0 < 0.3 && st.t1 > 1.3 && st.t1 < 2.05);
  check('calibration: a clip that starts moving has no still pose', findStill(resample(filmCam({ az: -96, W: 1920, H: 1080, opts: { still: 0 } }).frames, 60), { hz: 60, w: 1920, h: 1080 }) === null);
  const t = tiltToCam({ tiltDeg: -5, rollDeg: 92 });
  check('calibration: phone gravity → camera pitch 5° down, landscape roll taken out', t.pitch === 5 && Math.abs(t.roll - 2) < 1e-9);
  const table = [];
  for (const c of [
    { name: 'side + back, 60° apart, side phone 6° off', beta: 60 },
    { name: 'side + back, 75° apart', beta: 75 },
    { name: 'side + back, 90° apart (the classic set-up)', beta: 90 },
    { name: 'side + back, 75°, both tilted 5° down and rolled 2° (tilt sensor)', beta: 75, pitch: 5, roll: 2, sensor: true },
    { name: 'side + back, 75°, tilted 5° and rolled 2° (no sensor)', beta: 75, pitch: 5, roll: 2 },
    { name: 'side + front, 70° apart', beta: 70, second: 'front' },
    { name: 'side + back, 30° apart', beta: 30 },
    { name: 'side + back, 60°, heavy tracker jitter (10 px)', beta: 60, jitter: 10 },
  ]) {
    const { views, tilts } = rig(c);
    const old = reconstructMulti(views, { heightM: 1.75 }), cal = reconstructCalibrated(views, { heightM: 1.75, tilts: c.sensor ? tilts : [] });
    const eo = mae(old), en = mae(cal), got = cal.info.calib.between;
    table.push(`   ${c.name}: solved ${got}° (true ${c.beta}°), joint-angle error ${eo.toFixed(1)}° assumed → ${en.toFixed(1)}° calibrated`);
    check(`calibration: ${c.name}: angle within 3° and joint angles no worse`, cal.info.calib.method === 'body' && Math.abs(got - c.beta) <= 3 && en <= eo + 0.2 && en < 2.5, `${got} ${eo} ${en}`);
    if (c.beta !== 90 || c.pitch) check(`calibration: ${c.name}: clearly better than assuming 90° and level`, en < eo * 0.6, `${eo} → ${en}`);
  }
  console.log('   SYNTHETIC results (mean error over knee, hip, knee-alignment, trunk and pelvis angles, every frame):\n' + table.join('\n'));
  // Tilt from the sensor is used as measured.
  const tl = rig({ beta: 75, pitch: 5, roll: 2 }), withSensor = reconstructCalibrated(tl.views, { heightM: 1.75, tilts: tl.tilts });
  check('calibration: the tilt sensor reading is used (5° down) and named', withSensor.info.calib.cams.every(c => c.pitchDeg === 5 && c.tilt === 'sensor'));
  const noSensor = reconstructCalibrated(tl.views, { heightM: 1.75 });
  check('calibration: without a sensor, roll comes from the standing body (about 2°)', noSensor.info.calib.cams.every(c => Math.abs(Math.abs(c.rollDeg) - 2) < 1 && c.tilt === 'body'));
  check('calibration: camera places round the athlete (side ≈ 96°, back ≈ 156°)', (() => { const r = reconstructCalibrated(rig({ beta: 60 }).views, { heightM: 1.75 }).info.calib.cams; return Math.abs(r[0].place - 96) <= 3 && Math.abs(Math.abs(r[1].place) - 156) <= 3 && r.every(c => c.distM > 3 && c.distM < 5); })());
  // No still pose: falls back to the old method, unchanged, and says so.
  const mv = { still: 0 };
  const nv = [{ pos: 'sideR', ...filmCam({ az: -96, W: 1920, H: 1080, opts: mv, seed: 3 }) }, { pos: 'back', ...filmCam({ az: -156, W: 1080, H: 1920, opts: mv, seed: 5, kind: 'back' }) }];
  const fb = reconstructCalibrated(nv, { heightM: 1.75 }), plainOld = reconstructMulti(nv, { heightM: 1.75 });
  check('calibration: no still pose → falls back to "assumed 90° and level", same result as before', fb.info.calib.method === 'assumed' && JSON.stringify(fb.frames[10].P[25]) === JSON.stringify(plainOld.frames[10].P[25]));
  check('calibration: the report line says what was used, with no overclaiming', /assumed 90° apart/.test(calibLine(fb.info.calib)) && /about 6\d° apart/.test(calibLine(reconstructCalibrated(rig({ beta: 60 }).views, { heightM: 1.75 }).info.calib)) && !/accura|validat/i.test(calibLine(fb.info.calib) + calibLine(withSensor.info.calib)));
  // Old demo still works through the calibrated path (no still pose there): unchanged numbers.
  check('calibration: the existing 4-camera demo still reconstructs (falls back cleanly)', reconstructCalibrated(demoVideos4({}).map(v => v), { heightM: 1.75 }).frames.length > 100);
}

if (fail) { console.log(`\n${fail} failed`); process.exit(1); }
console.log('\n3D lab: all passed');
