// The mocap comparison tool (tools/mocap-bench/compare.mjs) on a synthetic side-on squat with KNOWN angles: it must
// line the clocks up, measure the error that was put in, and ignore frames the tracker is unsure of. Run: node tests/mocap-bench.test.mjs
import { compare, readMot } from '../tools/mocap-bench/compare.mjs';
let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + d : ''}`); };
const rad = d => d * Math.PI / 180;
const depth = t => 1 - 0.12 * Math.sin(1.3 * t); // each rep a little deeper or shallower, like a real person
const kneeAt = t => 5 + 85 * depth(t) * Math.sin(Math.PI * t / 2) ** 2, hipAt = t => 10 + 70 * depth(t) * Math.sin(Math.PI * t / 2) ** 2;
// Mocap: 100 Hz, 12 s. App video starts 0.7 s after the mocap (app time t = mocap time t + 0.7).
let mot = 'squat\nendheader\ntime\tknee_angle_r\thip_flexion_r\n';
for (let i = 0; i <= 1200; i++) { const t = i / 100; mot += `${t}\t${kneeAt(t)}\t${hipAt(t)}\n`; }
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5);
const frames = [];
for (let i = 0; i < 30 * 10; i++) {
  const t = i / 30, tm = t + 0.7, k = kneeAt(tm) + rnd() * 2 * Math.sqrt(3) * 2, h = hipAt(tm); // ±2° SD uniform knee noise
  const px = Array.from({ length: 33 }, () => ({ x: 0, y: 0, v: 0.1 }));
  const hip = { x: 300, y: 300 }, thigh = rad(90 - h + 0), shin = thigh - rad(k);
  // Right side faces the camera: shoulder above the hip, thigh forward by the hip angle, shin back by the knee angle.
  px[12] = { x: 300, y: 100, v: 0.95 }; px[24] = { ...hip, v: 0.95 };
  px[26] = { x: hip.x + 120 * Math.cos(rad(90) - rad(h)), y: hip.y + 120 * Math.sin(rad(90) - rad(h)), v: 0.95 };
  px[26] = { x: hip.x + 120 * Math.sin(rad(h)), y: hip.y + 120 * Math.cos(rad(h)), v: 0.95 };
  const thighDir = Math.atan2(px[26].y - hip.y, px[26].x - hip.x), shinDir = thighDir + rad(k);
  px[28] = { x: px[26].x + 110 * Math.cos(shinDir), y: px[26].y + 110 * Math.sin(shinDir), v: i % 10 === 0 ? 0.3 : 0.95 };
  if (i % 10 === 0) px[28] = { x: 999, y: 999, v: 0.3 }; // a guessed ankle every 10th frame: must be ignored
  frames.push({ t: Math.round(t * 1000), px });
}
const r = compare({ frames }, readMot(mot), 'r');
check('clocks lined up within 2 frames of the true 0.7 s', Math.abs(r.shift - 0.7) <= 2 / 60, String(r.shift));
check('knee curves match closely after lining up', r.corr > 0.98, String(r.corr));
check('knee error measured as put in (≈1.6° MAE for 2° noise), no bias', Math.abs(r.knee.mae - 1.6) < 0.5 && Math.abs(r.knee.bias) < 0.5, JSON.stringify(r.knee));
check('hip angle measured with no error (none was added)', r.hip.mae < 0.5, JSON.stringify(r.hip));
check('guessed ankle frames ignored', r.framesSeen === 270 && r.frames === 300, `${r.framesSeen}/${r.frames}`);
check('one deepest-point error per repetition (5 reps in 10 s)', r.kneePeaks.length >= 4 && r.kneePeaks.length <= 6, JSON.stringify(r.kneePeaks));
const biased = compare({ frames: frames.map(f => ({ ...f, px: f.px.map((q, j) => (j === 28 && q.v > 0.6 ? { ...q } : q)) })) }, readMot(mot.replace(/^(\d[\d.]*)\t([\d.]+)/gm, (m, t, k) => `${t}\t${+k - 5}`)), 'r');
check('a 5° offset in the mocap shows as a +5° bias', Math.abs(biased.knee.bias - 5) < 0.6, JSON.stringify(biased.knee));
const neg = compare({ frames }, readMot(mot.replace(/^(\d[\d.]*)\t([\d.]+)/gm, (m, t, k) => `${t}\t-${k}`)), 'r');
check('knee stored as negative degrees in the mocap: flipped, same error', neg.flipped && Math.abs(neg.knee.mae - r.knee.mae) < 0.05, JSON.stringify(neg.knee));
const radMot = mot.replace('squat\nendheader', 'squat\ninDegrees=no\nendheader').replace(/^(\d[\d.]*)\t([\d.]+)\t([\d.]+)/gm, (m, t, k, h) => `${t}\t${k * Math.PI / 180}\t${h * Math.PI / 180}`);
check('mocap in radians: converted, same error', Math.abs(compare({ frames }, readMot(radMot), 'r').knee.mae - r.knee.mae) < 0.05);
console.log(fails ? `mocap-bench: ${fails} FAILED` : 'mocap-bench: all pass');
process.exitCode = fails ? 1 : 0;
