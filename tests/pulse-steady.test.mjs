// Heart rate survives small movements, slips and a fast or faint pulse (QK, 27 Dec 2026: ill with a high heart rate, three
// HRV checks and a heart rate check all ended with no number; "even if there's a slight movement in the hand, the bar
// drops, and then you have to start over"). Synthetic fingertip signals with a known rate; nothing here is a phone test.
// Run: node tests/pulse-steady.test.mjs
import { ppgBest, ppgHeartRate, ppgHrv, createPulseTracker, rmssd } from '../js/hr.js';
let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? '  — ' + detail : ''}`); if (!ok) fails++; };
let seed = 5; const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const gauss = () => Math.sqrt(-2 * Math.log(rand() + 1e-12)) * Math.cos(2 * Math.PI * rand());

// moves: bumps {at, size} (a jolt of ~0.3 s). wander: slow hand sway. gaps: [from, to] seconds with the finger off.
function rec({ bpm = 72, secs = 30, fps = 60, amp = 3, noise = 0.3, moves = [], wander = 0, gaps = [], hrv = 0.015 }) {
  const beats = []; let tb = 0.2; while (tb < secs + 1) { beats.push(tb); tb += 60 / bpm * (1 + hrv * gauss()); }
  const out = []; let j = 0;
  for (let t = 0; t < secs; t += 1 / fps) {
    while (j < beats.length - 2 && beats[j + 1] <= t) j++;
    if (gaps.some(([a, b]) => t >= a && t < b)) continue;
    let p = 0; for (const b of [beats[j - 1], beats[j], beats[j + 1]]) { if (b == null) continue; const q = (t - b) / (60 / bpm); p += Math.exp(-((q - 0.2) ** 2) / 0.012) + 0.35 * Math.exp(-((q - 0.5) ** 2) / 0.02); }
    let m = wander * Math.sin(t * 1.9) + 0.6 * wander * Math.sin(t * 3.1); for (const v of moves) m += v.size * Math.exp(-((t - v.at) ** 2) / 0.08);
    out.push({ t: 1000 + t, r: 200 - amp * p + m + noise * gauss(), g: 60 - 0.4 * amp * p + 0.4 * m + noise * gauss() });
  }
  out.beats = beats; return out;
}
const got = r => !!(r.ok || r.hrOnly);
const near = (r, bpm) => got(r) && Math.abs(r.bpm - bpm) <= 4;

// 1) A heart rate comes out, and it is the right one: resting to fast (fever), with the movements that broke it.
const cases = {
  'faint pulse and one bump': { amp: 0.8, moves: [{ at: 12, size: 20 }] },
  'two bumps': { moves: [{ at: 9, size: -20 }, { at: 22, size: 25 }] },
  'slight hand sway': { wander: 2 },
  'finger off for 3 seconds': { gaps: [[14, 17]] },
};
for (const [name, o] of Object.entries(cases)) for (const bpm of [45, 70, 95, 115, 130, 150]) {
  const rs = [0, 1, 2].map(() => ppgBest(rec({ bpm, secs: 33, ...o }), ppgHeartRate));
  // The faintest one may miss in a bare 33 s (in the app the bar then waits for more pulse), but never give a wrong number.
  check(`heart rate, ${name}, ${bpm} bpm`, rs.every(r => !got(r) || near(r, bpm)) && rs.filter(got).length >= (o.amp < 1 ? 2 : 3), rs.map(r => r.bpm ?? '-').join(' '));
}
for (const bpm of [95, 130]) for (const [mode, secs] of [['1 minute', 60], ['2 minutes', 120]]) {
  const r = ppgBest(rec({ bpm, secs, fps: 120, amp: 0.8, moves: [{ at: 12, size: 20 }] }), ppgHrv);
  check(`HRV ${mode}, faint pulse and one bump, ${bpm} bpm: at least the heart rate`, near(r, bpm), JSON.stringify({ bpm: r.bpm, why: r.reason }));
}

// 2) Never a number where there is no pulse.
const noPulse = (look, n = 40) => Array.from({ length: n }, () => ppgBest(Array.from({ length: 60 * 30 }, (_, i) => ({ t: i / 60, ...look(i / 60) })), ppgHeartRate)).filter(got).length;
check('no pulse: camera noise gives no heart rate (40 tries)', noPulse(() => ({ r: 200 + 0.3 * gauss(), g: 60 + 0.3 * gauss() })) === 0);
check('no pulse: noise and slow sway gives none (40 tries)', noPulse(t => ({ r: 200 + 2 * Math.sin(t * 1.9) + 0.3 * gauss(), g: 60 + Math.sin(t * 1.9) + 0.3 * gauss() })) === 0);
{ let w = 0; check('no pulse: a drifting, unsteady picture gives none (40 tries)', noPulse(() => { w = 0.97 * w + 0.3 * gauss(); return { r: 200 + w + 0.2 * gauss(), g: 60 + 0.4 * w + 0.2 * gauss() }; }) === 0); }
check('no pulse: red burnt out at 255 gives none', !got(ppgBest(Array.from({ length: 1800 }, (_, i) => ({ t: i / 60, r: 255, g: 255 })), ppgHeartRate)));

// 3) HRV after a slip: a full minute of steady signal in all, beat gaps never joined across the slip.
{
  const s = rec({ bpm: 65, secs: 70, fps: 120, gaps: [[35, 38]], hrv: 0.03 }), r = ppgBest(s, ppgHrv);
  const rr = s.beats.slice(1).map((b, i) => (b - s.beats[i]) * 1000), real = rmssd(rr);
  check('HRV with a 3-second slip: given, near the true value', r.ok && Math.abs(r.rmssd - real) / real < 0.25, `${r.rmssd} vs ${real.toFixed(1)} ${r.reason || ''}`);
  const short = ppgBest(rec({ bpm: 65, secs: 50, fps: 120, gaps: [[20, 23]] }), ppgHrv);
  check('HRV with under a minute in all: heart rate only', !short.ok && short.hrOnly && Math.abs(short.bpm - 65) <= 3, JSON.stringify({ bpm: short.bpm, why: short.reason }));
}

// 4) The bar: it moves only while a pulse is seen, never goes back, and carries on after a slip.
const run = s => { const tr = createPulseTracker(), prog = []; let last = null; const buf = [];
  for (const x of s) { buf.push(x); const u = tr.update(buf); if (u !== last) { prog.push({ t: x.t - 1000, ...u }); last = u; } } return prog; };
{
  const p = run(rec({ bpm: 118, secs: 45, moves: [{ at: 15, size: 25 }], gaps: [[25, 28]] }));
  check('bar: never goes back through a bump and a slip', p.every((x, i) => !i || x.secs >= p[i - 1].secs));
  check('bar: a bump and a slip cost little; 30 s of pulse inside 45 s', p.at(-1).secs >= 30, `${p.at(-1).secs}`);
  const first = p.find(x => x.bpm); check('live heart rate shows within 12 seconds and is right', first && first.t < 12 && p.filter(x => x.bpm).every(x => Math.abs(x.bpm - 118) <= 6), JSON.stringify(p.filter(x => x.bpm).map(x => x.bpm)));
}
{
  const p = run(Array.from({ length: 60 * 40 }, (_, i) => ({ t: 1000 + i / 60, r: 41 + 0.3 * gauss(), g: 26 + 0.3 * gauss() })));
  check('bar: no pulse (finger on another lens) → it does not fill, and says no pulse is seen', p.at(-1).secs <= 6 && p.at(-1).bpm == null && p.at(-1).quietFor >= 25, JSON.stringify(p.at(-1)));
}
console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0);
