// Hybrid 3D fusion (js/fuse3d.js) on synthetic joint-angle series: clips offset in time, different frame rates,
// one engine noisy, one engine missing joints, a disagreement, the hip definition offset, and the LiDAR scaling input.
import { readFileSync } from 'node:fs';
import { align, fuse, fusedReport, instantInput, serverInput, sigmaFor, despike, scalingInput, fusedEngineName, interpAt } from '../js/fuse3d.js';

let fail = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : ' ' + extra}`); if (!ok) fail++; };

// Truth: two squats of different depth with rests (no repeating pattern, so the time offset is unique).
const bump = (t, c, w) => Math.exp(-((t - c) ** 2) / (2 * w * w));
const T = { knee: t => 5 + 85 * bump(t, 3, 0.7) + 50 * bump(t, 6.2, 0.5), hip: t => 10 + 70 * bump(t, 3, 0.7) + 40 * bump(t, 6.2, 0.5),
  trunk: t => 8 + 30 * bump(t, 3, 0.7) + 15 * bump(t, 6.2, 0.5), hipAdd: t => 3 + 6 * bump(t, 3, 0.7), valgus: t => 4 * bump(t, 3, 0.7) };
let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd());
const times = (hz, from, to) => { const t = []; for (let x = from; x <= to + 1e-9; x += 1 / hz) t.push(+x.toFixed(6)); return t; };

/** Apple: 30 a second, its own clock = truth clock. */
function apple({ noise = 1, conf = 0.85, gapKneeL = null, hz = 30, kneeRBias = null } = {}) {
  const t = times(hz, 0, 8);
  const series = t.map((x, i) => ({
    kneeL: gapKneeL && i >= gapKneeL[0] && i < gapKneeL[1] ? NaN : T.knee(x) + noise * gauss(), kneeR: T.knee(x) + noise * gauss() + (kneeRBias && x >= kneeRBias[0] && x < kneeRBias[1] ? kneeRBias[2] : 0),
    hipL: T.hip(x) + noise * gauss(), hipR: T.hip(x) + noise * gauss(), trunkLean: T.trunk(x) + noise * gauss(),
    valgusL: T.valgus(x) + 3 * gauss(), valgusR: T.valgus(x) + 3 * gauss(),
  }));
  const angles = Object.fromEntries(['kneeL', 'kneeR', 'hipL', 'hipR', 'trunkLean', 'valgusL', 'valgusR'].map(k => [k, { confidence: /valgus/.test(k) ? 0.4 : conf }]));
  return instantInput({ engine: 'apple', t, series, angles });
}
/** Server: 25 a second, its clip starts `lag` s later (server time 0 = truth time lag). Hip in its own definition. */
function server({ lag = 0.4, noise = 1, hz = 25, hipOffset = 0, kneeRBias = null, tracked = 0.95 } = {}) {
  const t = times(hz, 0, 7.4);
  const col = f => t.map(x => +(f(x + lag) + noise * gauss()).toFixed(1));
  const kneeR = t.map((x, i) => { let v = T.knee(x + lag) + noise * gauss(); if (kneeRBias && x + lag >= kneeRBias[0] && x + lag < kneeRBias[1]) v += kneeRBias[2]; return v; });
  return serverInput({ series: { t, kneeL: col(T.knee), kneeR, hipL: col(x => T.hip(x) + hipOffset), hipR: col(x => T.hip(x) + hipOffset),
    trunkLean: col(T.trunk), hipAddL: col(T.hipAdd), hipAddR: col(T.hipAdd), sideBend: t.map(() => null) }, info: { trackedFraction: tracked } });
}
const err = (a, k, f, from = 0.6, to = 7.6, A) => { let s = 0, n = 0; A.t.forEach((x, i) => { const v = a.angles[k].series[i]; if (x >= from && x <= to && Number.isFinite(v)) { s += Math.abs(v - f(x)); n++; } }); return n ? s / n : Infinity; };
const NAMES = { kneeL: 'Knee bend, left', kneeR: 'Knee bend, right', hipL: 'Hip bend, left', hipR: 'Hip bend, right', trunkLean: 'Trunk lean (forward +)', hipAddL: 'Hip in/out, left (in +)', hipAddR: 'Hip in/out, right (in +)', valgusL: 'Knee alignment, left (in +)', valgusR: 'Knee alignment, right (in +)' };

// 1. Offset in time and different frame rates
{
  const A = apple(), B = server({ lag: 0.4 });
  const s = align(A, B);
  check('time offset found across 30 vs 25 frames a second (0.4 s)', Math.abs(s.lag - 0.4) < 0.04, `lag ${s.lag}`);
  check('lined up on knee bend with a strong match', s.signal === 'knee' && s.r > 0.95, `${s.signal} r ${s.r}`);
  const B2 = server({ lag: -0.7, hz: 60 }), s2 = align(A, B2);
  check('negative offset and 60 frames a second', Math.abs(s2.lag + 0.7) < 0.04, `lag ${s2.lag}`);
  check('interpolation leaves gaps empty', Number.isNaN(interpAt([0, 1, 2], [0, NaN, 2], 0.5)) && interpAt([0, 1, 2], [0, 1, 2], 1.5) === 1.5);
}

// 2. Both clean: fused follows the truth, uses both engines, one value per angle
{
  const A = apple(), B = server(), f = fuse(A, B, { names: NAMES, keyIndex: 90 });
  check('engine label "Apple 3D + server 3D"', f.engine === 'Apple 3D + server 3D' && fusedEngineName('camera2d') === '2D camera + server 3D');
  check('knee from both engines', f.angles.kneeL.sources.join() === 'apple,server');
  check('fused knee within 2° of the truth on average', err(f, 'kneeL', T.knee, 0.6, 7.6, A) < 2, err(f, 'kneeL', T.knee, 0.6, 7.6, A).toFixed(2));
  check('no disagreement flagged when they agree', Object.values(f.angles).every(a => !a.flag));
  check('value at the key frame (deepest point) given', Math.abs(f.angles.kneeR.at - T.knee(3)) < 3, f.angles.kneeR.at);
  check('frontal angle the phone can\'t see well comes from the server only', f.angles.hipAddL.sources.join() === 'server' && /Side-to-side angle: an estimate/.test(f.angles.hipAddL.note));
  check('Apple front-view knee angle kept, as lower confidence', f.angles.valgusL.sources.join() === 'apple' && /Apple 3D only, lower confidence/.test(f.angles.valgusL.note));
  check('empty server column ignored', !f.angles.sideBend);
  check('outside the server clip the Apple value is used', Number.isFinite(f.angles.kneeL.series[A.t.length - 1]));
}

// 3. One engine noisy: weights move to the other
{
  const A = apple({ noise: 9, conf: 0.25 }), B = server(), f = fuse(A, B, { names: NAMES });
  const appleOnly = err({ angles: { kneeL: { series: A.s.kneeL } } }, 'kneeL', T.knee, 0.6, 7.6, A);
  check('noisy low-confidence Apple: server weighted over 80%', f.angles.kneeL.serverShare > 0.8, f.angles.kneeL.serverShare);
  check('fused knee closer to the truth than noisy Apple alone', err(f, 'kneeL', T.knee, 0.6, 7.6, A) < appleOnly * 0.6, `${err(f, 'kneeL', T.knee, 0.6, 7.6, A).toFixed(2)} vs ${appleOnly.toFixed(2)}`);
  const A2 = apple(), B2 = server({ noise: 9, tracked: 0.4 }), f2 = fuse(A2, B2, { names: NAMES });
  check('poorly tracked server: Apple weighted more', f2.angles.kneeL.serverShare < 0.3, f2.angles.kneeL.serverShare);
}

// 4. One engine missing joints
{
  const A = apple({ gapKneeL: [60, 120] }), B = server(), f = fuse(A, B, { names: NAMES });
  const gap = f.angles.kneeL.series.slice(60, 120);
  check('Apple lost the left knee for 2 s: server fills it', gap.every(Number.isFinite) && gap.every((v, i) => Math.abs(v - T.knee(A.t[60 + i])) < 5));
  check('still listed as from both engines', f.angles.kneeL.sources.length === 2);
  const B2 = serverInput({ series: { t: [], kneeL: [] } }), f2 = fuse(A, B2, { names: NAMES });
  check('server sent nothing usable: Apple values kept, no crash', f2.angles.kneeR.sources.join() === 'apple' && Number.isFinite(f2.angles.kneeR.max));
}

// 5. Disagreement
{
  const A = apple(), B = server({ kneeRBias: [2, 5, 35] }), f = fuse(A, B, { names: NAMES, keyIndex: 90 });
  const a = f.angles.kneeR;
  check('disagreement beyond the threshold flagged', a.flag && a.disagreeFrac > 0.2, JSON.stringify({ flag: a.flag, d: a.disagreeFrac }));
  const sv = interpAt(B.t, B.s.kneeR, A.t[90] - f.sync.lag);
  check('outlier frame: one engine\'s value kept, not a blend of the two', Math.abs(a.series[90] - sv) < 0.01 || Math.abs(a.series[90] - A.s.kneeR[90]) < 0.01, a.series[90]);
  const A3 = apple({ kneeRBias: [2, 5, 35] }), f3 = fuse(A3, server(), { names: NAMES });
  check('Apple off by 35° for 3 s: flagged, the more reliable server value kept there', f3.angles.kneeR.flag && Math.abs(f3.angles.kneeR.series[90] - T.knee(3)) < 5, f3.angles.kneeR.series[90]);
  check('the note says so, with care wording', /disagreed in \d+% of the clip/.test(a.note) && /with care/.test(a.note));
  const rep = fusedReport(f, { order: ['kneeL', 'kneeR', 'hipL', 'hipR', 'trunkLean', 'valgusL', 'valgusR'] });
  check('report: one row per angle, instant order first, server-only after', rep.rows[0].key === 'kneeL' && rep.rows.at(-1).key.startsWith('hipAdd') && new Set(rep.rows.map(r => r.key)).size === rep.rows.length);
  check('report flag names the angle', rep.flags.some(x => /disagreed on knee bend, right/.test(x)));
  check('left knee unaffected', !f.angles.kneeL.flag);
}

// 6. Hip definition offset (server: thigh to pelvis) removed before combining
{
  const A = apple(), B = server({ hipOffset: 15 }), f = fuse(A, B, { names: NAMES });
  check('hip offset found and removed', Math.abs(f.angles.hipL.offset - 15) < 2 && err(f, 'hipL', T.hip, 0.6, 7.6, A) < 2.5 && !f.angles.hipL.flag);
  check('the note mentions the definition', /app's definition/.test(f.angles.hipL.note));
}

// 7. Spikes, spreads by plane, weak sync
{
  const v = [10, 11, 12, 80, 13, 14, 15];
  check('single-frame spike removed', Number.isNaN(despike(v)[3]) && despike(v)[2] === 12);
  check('side-on bending: both engines similar spread', sigmaFor('apple', 'kneeL', { conf: 0.85 }) < 8 && sigmaFor('server', 'kneeL') <= 5.5);
  check('frontal: Apple spread far above the server\'s', sigmaFor('apple', 'valgusL', { conf: 0.4 }) > 2 * sigmaFor('server', 'hipAddL'));
  check('transverse: Apple gives no weight', !Number.isFinite(sigmaFor('apple', 'separation', { conf: 1 })));
  const A = apple(), flat = serverInput({ series: { t: times(25, 0, 7), kneeL: times(25, 0, 7).map(() => 20 + 5 * gauss()) } });
  const f = fuse(A, flat, { names: NAMES });
  const rep = fusedReport(f, { order: ['kneeL'] });
  check('no shared movement: sync marked weak and said plainly', f.sync.weak && rep.flags.some(x => /couldn't be lined up/.test(x)));
}

// 8. 2D camera as the instant engine
{
  const t = times(30, 0, 8), series = t.map(x => ({ kneeL: T.knee(x) + gauss(), kneeR: T.knee(x) + gauss(), sideBend: 2 + gauss(), separation: 10 + 4 * gauss() }));
  const A = instantInput({ engine: 'camera2d', t, series }), f = fuse(A, server(), { names: NAMES });
  check('2D camera + server 3D fuses knee', f.engine === '2D camera + server 3D' && f.angles.kneeL.sources.join() === 'camera2d,server');
  check('2D camera rotation kept, marked rough', /Turning angle: a rough estimate/.test(f.angles.separation.note));
}

// 9. LiDAR scaling input for the server
{
  const bones = { 'leftHip>leftKnee': 0.44, 'rightHip>rightKnee': 0.46, 'leftKnee>leftAnkle': 0.42, 'rightKnee>rightAnkle': 0.42, 'leftShoulder>leftElbow': 0.3, 'rightShoulder>rightElbow': 0.31, 'leftElbow>leftWrist': 0.9, 'rightElbow>rightWrist': 0.26 };
  const s = scalingInput({ ok: true, info: { depth: true, lidar: true, heightMeasured: true, bodyHeight: 1.82, bones } }, 175);
  check('LiDAR: measured height and segment lengths sent', s.source === 'lidar' && s.heightCm === 182 && s.segments.thighM === 0.45 && s.segments.shankM === 0.42);
  check('implausible bone length left out (forearm 0.9 m)', s.segments.forearmM === 0.26);
  const n = scalingInput({ ok: true, info: { depth: false, lidar: false, bones } }, 175);
  check('no depth: profile height only', n.source === 'profile' && n.heightCm === 175 && n.segments === null);
  check('no Apple result: profile height', scalingInput(null, 168).heightCm === 168 && scalingInput(null, null).heightCm === null);
}

// Wording
const src = readFileSync(new URL('../js/fuse3d.js', import.meta.url), 'utf8').replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
check('wording: no accuracy, validation, diagnosis or treatment claims', !/\b(accurate|accuracy|validated|diagnos|treat|cure|prevent)/i.test(src));

console.log(fail ? `\n${fail} failed` : '\nall hybrid 3D fusion checks passed');
process.exit(fail ? 1 : 0);
