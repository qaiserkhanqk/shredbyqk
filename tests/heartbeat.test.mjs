// Beating-heart illustration (prototype, flag OFF): the live beat finder that drives it, on fingertip-like signals with
// a known answer. Run: node tests/heartbeat.test.mjs
import { createBeatFinder, squeeze, HEART_LABEL } from '../js/heartbeat.js';
import { PROTO_FLAGS as FLAG_DEFS, readProtoFlags as readFlags } from '../js/proto-flags.js';
import { readFileSync } from 'node:fs';
let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? '  — ' + detail : ''}`); if (!ok) fails++; };
let seed = 11; const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const gauss = () => Math.sqrt(-2 * Math.log(rand() + 1e-12)) * Math.cos(2 * Math.PI * rand());

// Fingertip signal: each beat darkens the red channel (a dip), with drift, sensor noise and jittery frame times.
function ppg(beatTimes, secs, { fps = 30, noise = 0.25, drift = 4 } = {}) {
  const out = []; let t = 0;
  while (t < secs) {
    let v = 200 + drift * t / secs + noise * gauss();
    for (const b of beatTimes) { const x = t - b; if (x > -0.05 && x < 0.6) v -= 2.2 * Math.exp(-((x - 0.12) ** 2) / 0.006) + 0.7 * Math.exp(-((x - 0.35) ** 2) / 0.01); }
    out.push({ t, v }); t += (1 / fps) * (0.85 + 0.3 * rand());
  }
  return out;
}
const run = s => { const f = createBeatFinder(), beats = []; for (const p of s) { const b = f.push(p.t, p.v); if (b != null) beats.push({ b, at: p.t }); } return beats; };

for (const [bpm, fps] of [[50, 30], [72, 30], [72, 60], [110, 60], [160, 120]]) {
  const secs = 30, truth = []; for (let t = 0.4; t < secs; t += 60 / bpm) truth.push(t);
  const got = run(ppg(truth, secs, { fps }));
  // After the rhythm is confirmed (first few beats), almost every true beat should produce one contraction.
  const after = truth.filter(t => t > 6), matched = after.filter(t => got.some(g => Math.abs(g.b - t - 0.12) < 0.12));
  const extra = got.filter(g => g.b > 6 && !truth.some(t => Math.abs(g.b - t - 0.12) < 0.12));
  check(`${bpm} bpm at ${fps} fps: one contraction per beat`, matched.length >= after.length * 0.95 && extra.length <= 1, `${matched.length}/${after.length} matched, ${extra.length} extra`);
  const lag = got.map(g => g.at - g.b); const maxLag = Math.max(...lag);
  check(`${bpm} bpm at ${fps} fps: drawing follows the beat within 0.15 s`, maxLag < 0.15, `max ${maxLag.toFixed(3)} s`);
}

// Variable rhythm (breathing-linked, as in real HRV): still one contraction per beat.
{ const truth = []; let t = 0.4, i = 0; while (t < 40) { truth.push(t); t += (850 + 70 * Math.sin(i++ / 2.5)) / 1000; }
  const got = run(ppg(truth, 40, { fps: 60 })), after = truth.filter(x => x > 6);
  const matched = after.filter(x => got.some(g => Math.abs(g.b - x - 0.12) < 0.12));
  check('breathing-linked rhythm: one contraction per beat', matched.length >= after.length * 0.95, `${matched.length}/${after.length}`); }

// No pulse in the signal: the heart must stay (almost entirely) still, never beat on a timer.
for (const fps of [30, 60, 120, 240]) for (const sd of [0.4, 3]) {
  const s = Array.from({ length: 30 * fps }, (_, i) => ({ t: i / fps, v: 200 + sd * gauss() + 2 * Math.sin(i / fps / 4) }));
  const got = run(s);
  check(`pure noise at ${fps} fps (sd ${sd}): heart stays still`, got.length <= 3, `${got.length} contractions in 30 s`); }

// Finger slips off for 4 s (flat signal): contractions stop, then resume once the rhythm is found again.
{ const truth = []; for (let t = 0.4; t < 30; t += 0.8) if (t < 10 || t > 14) truth.push(t);
  const got = run(ppg(truth, 30, { fps: 30 }));
  check('gap with no pulse: no contractions during it', !got.some(g => g.b > 10.7 && g.b < 14), got.filter(g => g.b > 10.7 && g.b < 14).map(g => g.b.toFixed(2)).join(','));
  check('gap with no pulse: contractions resume afterwards', got.some(g => g.b > 18)); }

// Contraction shape: quick squeeze, slower relax, finished before the next beat even at 180 bpm.
check('squeeze: relaxed before the beat and after it ends', squeeze(-1) === 0 && squeeze(2000, 1000) === 0);
check('squeeze: fully squeezed early in the beat', squeeze(200, 1000) === 1);
check('squeeze: finished before the next beat at 180 bpm', squeeze(333, 333) === 0);
check('squeeze: stays within 0..1', Array.from({ length: 200 }, (_, i) => squeeze(i * 5, 800)).every(x => x >= 0 && x <= 1));

// Honesty and safety: label, flag default and banned words.
check('label says it is an illustration, not your heart', /Illustration/.test(HEART_LABEL) && /not an image of your heart/.test(HEART_LABEL));
// 17 Dec 2026, QK: "turn on the heart illustration": ON by default; a phone that switched it off keeps it off.
check('flag exists and is ON by default', FLAG_DEFS.heartIllustration && FLAG_DEFS.heartIllustration.default === true && readFlags({ getItem: () => null }).heartIllustration === true);
check('a phone can still switch it off', readFlags({ getItem: () => JSON.stringify({ heartIllustration: false }) }).heartIllustration === false);
const src = readFileSync(new URL('../js/heartbeat.js', import.meta.url), 'utf8');
const userText = [HEART_LABEL, FLAG_DEFS.heartIllustration?.label, FLAG_DEFS.heartIllustration?.desc].join(' ');
check('no banned claim words in user-facing text', !/\b(diagnos\w*|treat\w*|cure\w*|accurate|validated)\b/i.test(userText), userText);
check('no third-party artwork loaded (drawn in-house)', !/https?:\/\/[^\s'"]+\.(glb|gltf|obj|png|svg)/i.test(src));
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
check('index.html: heart container starts hidden', /<div[^>]*id="mHeart"[^>]*hidden/.test(html));

console.log(fails ? `\n${fails} FAILED` : '\nall heartbeat tests passed'); process.exit(fails ? 1 : 0);
