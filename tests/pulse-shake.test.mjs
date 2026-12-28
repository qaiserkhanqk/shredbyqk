// Shaky hands (QK, 27 Dec 2026: "someone who is old and their hand moves a lot. Then what?"). A right number or none, never a
// wrong one. Made-up signals, not people: this shows the maths copes, not how the app does on a real shaking hand.
// Limit used: within 5 beats a minute [J]; the bench test of 20 phones in arXiv 2506.23414 used an average error under 10%.
// Run: node tests/pulse-shake.test.mjs
import { ppgBest, ppgHrv, createPulseTracker } from '../js/hr.js';
let fails = 0; const check = (n, ok, d = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${d ? '  — ' + d : ''}`); if (!ok) fails++; };
const rng = s => { let a = s * 7919 + 1; const r = () => ((a = (a * 16807) % 2147483647) / 2147483647); return { r, g: () => Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(6.283185 * r()) }; };
// trem = size of the shake (share of the light), hz = shakes a second, slide = how far the finger wanders, lift = off every so many s
function rec({ seed, bpm, ac = 0.01, secs = 35, fps = 60, trem = 0, hz = 5, slide = 0, lift = 0, irr = 0.02, level = 160 }) {
  const { r, g } = rng(seed), out = []; let next = 0.3, prev = 0, ibi = 60 / bpm, ph = r() * 6, f = hz, sl = 0;
  for (let i = 0; i < secs * fps; i++) {
    const t = i / fps; while (t >= next) { prev = next; ibi = 60 / bpm * (1 + irr * g()); next += ibi; }
    const p = (t - prev) / ibi, w = Math.exp(-((p - 0.18) ** 2) / 0.01) + 0.35 * Math.exp(-((p - 0.48) ** 2) / 0.02);
    if (i % fps === 0) f = hz * (1 + 0.08 * g());
    ph += 6.283185 * f / fps; sl += slide * g() / Math.sqrt(fps) - sl / fps * 0.5;
    const amp = trem * (0.7 + 0.5 * Math.sin(t * 0.9)), m = 1 + amp * Math.sin(ph) + 0.4 * amp * Math.sin(2 * ph + 1) + sl;
    if (lift && t % lift < 0.8 && t > lift) continue;
    out.push({ t, r: level * (1 - ac * w) * m + 0.06 * g(), g: level / 18 * (1 - 2.2 * ac * w) * m + 0.05 * g() });
  }
  return out;
}
const BPM = [48, 60, 75, 92, 118, 140];
// Least share that must get a number: high for shaking, lower for a finger that never stops sliding.
for (const [name, o, least] of [['still hand', {}, 1], ['small shake', { trem: 0.01 }, 1], ['shake 3 times the pulse', { trem: 0.03 }, 0.9], ['shake 6 times the pulse', { trem: 0.06 }, 0.9],
  ['slow shake, 4 a second', { trem: 0.03, hz: 4 }, 0.9], ['quick shake, 8 a second', { trem: 0.03, hz: 8 }, 0.9], ['shaking and faint pulse', { ac: 0.004, trem: 0.02 }, 0.9], ['shaking, finger lifts every 9 s', { trem: 0.03, lift: 9 }, 0.9],
  ['sliding finger', { slide: 0.02 }, 0.6], ['shaking and sliding', { trem: 0.03, slide: 0.02 }, 0.5]]) {
  let right = 0, none = 0; const wrong = [];
  for (const bpm of BPM) for (let k = 1; k <= 4; k++) { const x = ppgBest(rec({ seed: k * 37 + bpm, bpm, ...o })); if (!x.ok) none++; else if (Math.abs(x.bpm - bpm) <= 5) right++; else wrong.push(`${bpm} read ${x.bpm}`); }
  check(`${name}: never wrong`, !wrong.length, wrong.join(', '));
  check(`${name}: a number at least ${least * 100}% of the time`, right / 24 >= least, `${right} right, ${none} none of 24`);
}
{ const got = []; for (let k = 1; k <= 30; k++) { const x = ppgBest(rec({ seed: k, bpm: 70, ac: 0, trem: 0.03, hz: 4 + k % 5, slide: k % 2 ? 0.01 : 0 })); if (x.ok) got.push(x.bpm); }
  check('a shaking hand with no pulse in the picture gives no number (30 tries)', !got.length, got.join(' ')); }
{ const x = ppgBest(rec({ seed: 5, bpm: 70, secs: 63, fps: 120, trem: 0.03 }), ppgHrv); check('shaking hand: heart rate yes, HRV no', !x.ok && x.hrOnly && Math.abs(x.bpm - 70) <= 5, JSON.stringify({ hrOnly: x.hrOnly, bpm: x.bpm, rmssd: x.rmssd })); }
for (const bpm of [62, 118]) { const s = rec({ seed: 9 + bpm, bpm, trem: 0.03, secs: 30 }), tr = createPulseTracker(), seen = []; let o; const acc = []; for (const x of s) { acc.push(x); o = tr.update(acc); if (o.bpm) seen.push([x.t, o.bpm]); }
  check(`live number with a shaking hand, ${bpm}: right all along, within 15 s`, seen.length && seen[0][0] < 15 && seen.every(x => Math.abs(x[1] - bpm) <= 7), JSON.stringify({ first: seen[0], all: [...new Set(seen.map(x => x[1]))] })); }
console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0);
