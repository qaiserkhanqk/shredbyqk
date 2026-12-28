// The 1- and 2-minute HRV against a known answer (QK, 28 Dec 2026: "check hrv as well 1 minute and 2 minute both").
// Found by a sweep of made-up pulses: one bump turned a true 10 ms into 52, and above about 93 bpm a perfectly still hand
// was told it was shaking and got no HRV. Made-up signals, not people; the limits below are [J].
// Run: node tests/pulse-hrv.test.mjs
import { ppgBest, ppgHrv } from '../js/hr.js';
let fails = 0; const check = (n, ok, d = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${d ? '  — ' + d : ''}`); if (!ok) fails++; };
const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
// ac = size of the pulse (share of the light), hrv = the true RMSSD in ms (breathing plus chance), trem = size of a 5.5-a-second shake.
export function make({ seed, bpm, hrv, secs, fps = 120, ac = 0.01, bump, slip, trem = 0 }) {
  const R = rng(seed), G = () => Math.sqrt(-2 * Math.log(1 - R())) * Math.cos(2 * Math.PI * R()), base = 60 / bpm, n = Math.ceil(secs / base) + 8, ph = R() * 6;
  const raw = Array.from({ length: n }, (_, i) => Math.sin(2 * Math.PI * 0.23 * i * base + ph) + 0.35 * G());
  let d = 0; for (let i = 1; i < n; i++) d += (raw[i] - raw[i - 1]) ** 2; const k = hrv / 1000 / Math.sqrt(d / (n - 1)), beats = [0.1]; for (const v of raw) beats.push(beats.at(-1) + base + k * v);
  const beat = u => (u < 0.12 ? (1 - Math.cos(Math.PI * u / 0.12)) / 2 : Math.exp(-(u - 0.12) / 0.22) + 0.18 * Math.exp(-(((u - 0.36) / 0.06) ** 2))), out = []; let b = 0;
  for (let f = 0; f < secs * fps; f++) {
    const t = f / fps; while (beats[b + 1] <= t) b++; if (slip && t > slip[0] && t < slip[1]) continue;
    const p = ac * (beat(Math.max(0, t - beats[b])) + (b ? beat(t - beats[b - 1]) : 0));
    const m = (1 + 0.004 * Math.sin(2 * Math.PI * 0.23 * t) + trem * Math.sin(2 * Math.PI * 5.5 * t + Math.sin(t))) * (bump && Math.abs(t - bump) < 0.4 ? 1 + 0.08 * Math.cos((t - bump) * 4) : 1);
    out.push({ t, r: 160 * (1 - p) * m + 0.06 * G(), g: 9 * (1 - 2.2 * p) * m + 0.05 * G() });
  }
  const g = beats.filter(x => x < secs), rr = g.slice(1).map((x, i) => (x - g[i]) * 1000); let q = 0; for (let i = 1; i < rr.length; i++) q += (rr[i] - rr[i - 1]) ** 2;
  return { s: out, truth: Math.sqrt(q / (rr.length - 1)) };
}
// "Near" = within 5 ms or a fifth of the true value, whichever is more [J].
const near = (r, t) => Math.abs(r.rmssd - t) <= Math.max(5, 0.2 * t);
function sweep(secs, bpms, hrvs, o = {}) {
  const c = { n: 0, right: 0, none: 0, wrong: [], shaking: 0, hr: 0 };
  for (const bpm of bpms) for (const hrv of hrvs) for (const k of [1, 2]) {
    const { s, truth } = make({ seed: k * 1000 + bpm * 7 + hrv, bpm, hrv, secs, ...o }), r = ppgBest(s, ppgHrv); c.n++;
    if (Math.abs(r.bpm - bpm) <= 4) c.hr++;
    if (!r.ok) { c.none++; if (/shaking/.test(r.reason)) c.shaking++; } else if (near(r, truth)) c.right++; else c.wrong.push(`${bpm} bpm, true ${Math.round(truth)} read ${r.rmssd}`);
  }
  return c;
}
for (const [name, secs] of [['1 minute', 61], ['2 minutes', 121]]) {
  { const c = sweep(secs, [50, 65, 80], [10, 25, 50]); check(`${name}, still hand: right every time`, c.right === c.n, `${c.right} of ${c.n} ${c.wrong.join('; ')}`); }
  { const c = sweep(secs, [95, 105, 120], [10, 25]); check(`${name}, still hand and a fast heart: right, and never told it is shaking`, c.right === c.n && !c.shaking, `${c.right} of ${c.n}, told shaking ${c.shaking} ${c.wrong.join('; ')}`); }
  { const c = sweep(secs, [50, 65, 80, 100], [10, 25, 50], { bump: 25 }); check(`${name}, one bump: never a wrong HRV, and most still get one`, !c.wrong.length && c.right >= c.n / 2, `${c.right} right, ${c.none} none, ${c.wrong.length} wrong ${c.wrong.slice(0, 4).join('; ')}`); }
  { const c = sweep(secs + 6, [50, 65, 80], [10, 25, 50], { slip: [30, 33] }); check(`${name}, finger off for 3 s: never a wrong HRV`, !c.wrong.length && c.right >= c.n / 2, `${c.right} right, ${c.none} none ${c.wrong.join('; ')}`); }
  for (const trem of [0.003, 0.01, 0.03]) { const c = sweep(secs, [50, 65, 80, 100], [10, 25], { trem }); check(`${name}, hand shaking by ${trem * 100}%: the heart rate, and never a wrong HRV`, !c.wrong.length && c.hr === c.n, `${c.right} right, ${c.none} none, heart rate ${c.hr} of ${c.n} ${c.wrong.slice(0, 4).join('; ')}`); }
}
console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
