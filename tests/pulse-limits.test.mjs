// The fingertip pulse at its limits (QK, 27 Dec 2026: "it shouldn't miss that"). Found by a sweep of made-up signals: a true
// 140 with a shaking, sliding hand read 47, a third of it. A right number or none. Made-up signals, not people.
// The faint case is the size of the pulse in QK's own recording that day: 0.1% of the light.
// Run: node tests/pulse-limits.test.mjs
import { readFileSync } from 'node:fs';
import { ppgBest, ppgHrv, createPulseTracker, fingerSeen } from '../js/hr.js';
let fails = 0; const check = (n, ok, d = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${d ? '  — ' + d : ''}`); if (!ok) fails++; };
const rng = s => { let a = s * 7919 + 1; const r = () => ((a = (a * 16807) % 2147483647) / 2147483647); return { r, g: () => Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(6.283185 * r()) }; };
// trem = size of the shake (share of the light), hz = shakes a second, slide = how far the finger wanders, lift = off every so many s
function rec({ seed, bpm, ac = 0.01, secs = 35, fps = 60, trem = 0, hz = 5, slide = 0, lift = 0, irr = 0.02, level = 160, breath = 0, breaths = 6 }) {
  const { r, g } = rng(seed), out = []; let next = 0.3, prev = 0, ibi = 60 / bpm, ph = r() * 6, f = hz, sl = 0;
  for (let i = 0; i < secs * fps; i++) {
    const t = i / fps; while (t >= next) { prev = next; ibi = 60 / bpm * (1 + irr * g() + breath * Math.sin(t * 6.283185 * breaths / 60)); next += ibi; }
    const p = (t - prev) / ibi, w = Math.exp(-((p - 0.18) ** 2) / 0.01) + 0.35 * Math.exp(-((p - 0.48) ** 2) / 0.02);
    if (i % fps === 0) f = hz * (1 + 0.08 * g());
    ph += 6.283185 * f / fps; sl += slide * g() / Math.sqrt(fps) - sl / fps * 0.5;
    const amp = trem * (0.7 + 0.5 * Math.sin(t * 0.9)), m = 1 + amp * Math.sin(ph) + 0.4 * amp * Math.sin(2 * ph + 1) + sl;
    if (lift && t % lift < 0.8 && t > lift) continue;
    out.push({ t, r: level * (1 - ac * w) * m + 0.06 * g(), g: level / 18 * (1 - 2.2 * ac * w) * m + 0.05 * g() });
  }
  return out;
}
const run = (bpms, seeds, o) => { const w = [], n = { right: 0, none: 0 }; for (const bpm of bpms) for (const k of seeds) { const x = ppgBest(rec({ seed: k * 53 + bpm, bpm, ...o })); if (!x.ok) n.none++; else if (Math.abs(x.bpm - bpm) <= Math.max(5, 0.05 * bpm)) n.right++; else w.push(`${bpm} read ${x.bpm}`); } return { ...n, w }; };
{ const r = run([120, 140, 150, 160], [1, 2, 3, 4, 5, 6], { trem: 0.03, slide: 0.02 }); check('fast pulse, hand shaking and sliding: never a third of the rate', !r.w.length, `${r.right} right, ${r.none} none ${r.w.join(', ')}`); }
{ const r = run([42, 47, 54, 62, 85, 120, 150], [1, 2, 3], { ac: 0.001 }); check('still hand, pulse as faint as QK\'s (0.1%): right every time, slow pulses too', r.right === 21, `${r.right} of 21 ${r.w.join(', ')}`); }
{ const r = run([42, 47, 54], [1, 2, 3], { trem: 0.03 }); check('slow pulse, shaking hand: right every time', r.right === 9, `${r.right} of 9 ${r.w.join(', ')}`); }
// No pulse in the light at all: a made-up number is worse than none. These seeds gave one until 27 Dec 2026, at the end or live.
{ const got = []; for (const [seed, slide] of [[7353, 0], [31698, 0], [34054, 0], [36999, 0], [30117, 0], [246, 0.01], [7232, 0.01], [31047, 0.01], [43137, 0.01], [29125, 0.01], [25684, 0.003], [29032, 0.003], [27513, 0.003]]) { const x = ppgBest(rec({ seed, bpm: 70, ac: 0, slide })); if (x.ok) got.push(`${seed}: ${x.bpm}`); }
  check('no pulse in the picture: no number at the end', !got.length, got.join(', ')); }
const live = o => { const tr = createPulseTracker(), acc = []; let first = null; for (const x of rec({ fps: 30, ...o })) { acc.push(x); const q = tr.update(acc); if (q.bpm && !first) first = [Math.round(x.t), q.bpm]; } return first; };
{ const got = []; for (let k = 1; k <= 24; k++) { const f = live({ seed: k * 313 + 9, bpm: [52, 66, 80, 105, 135][k % 5], ac: 0, slide: 0.01 }); if (f) got.push(f.join(' s: ')); }
  check('no pulse, finger sliding: a live number in at most 1 of 24 tries', got.length <= 1, got.join(', ')); }
{ const f = [52, 66, 80, 105, 135].map((bpm, k) => [bpm, live({ seed: k * 313 + 322, bpm, ac: 0.001 })]); check('a pulse as faint as QK\'s still shows live within 20 s, right', f.every(([b, x]) => x && x[0] <= 20 && Math.abs(x[1] - b) <= 7), JSON.stringify(f)); }
// Beats too uneven for one number to be true: none, in plain words (the clinicians decide what else to do). [J]
// Before the rule, 28 of the uneven readings in a sweep were over 5 beats off; with it 13 are. Fewer wrong numbers, not none.
{ let off = 0; const says = new Set(); for (const bpm of [60, 75, 95, 120, 150]) for (const k of [1, 2, 3, 4]) { const x = ppgBest(rec({ seed: k * 91 + bpm, bpm, ac: 0.003, irr: 0.22 })); if (x.uneven) says.add(x.reason); else if (x.ok && Math.abs(x.bpm - bpm) > 10) off++; }
  check('very uneven beats, still hand: over 10 beats off in at most 2 of 20 tries (3 before the rule)', off <= 2, `${off} off`);
  check('the words are plain and hint at no illness', says.size > 0 && ![...says].some(w => /heart|rhythm|irregular|doctor|condition/i.test(w)), [...says].join(' | ')); }
{ let n = 0, all = 0; for (const [breath, breaths] of [[0.15, 6], [0.12, 12], [0.08, 15]]) for (const bpm of [50, 62, 78]) for (const k of [1, 2]) { all++; const x = ppgBest(rec({ seed: k * 77 + bpm, bpm, ac: 0.003, breath, breaths })); if (x.ok && Math.abs(x.bpm - bpm) <= 5) n++; else console.log('      missed', breath, breaths, bpm, x.bpm, x.reason); }
  // 17 of 18 before the uneven rule as well: a swing of 15% at 78 a minute is "too noisy" for the beat timing, an older limit.
  check('a pulse that rises and falls with the breath keeps its number', n >= 17, `${n} of ${all}`); }
{ let n = 0; for (const k of [1, 2]) for (const bpm of [55, 70]) { const x = ppgBest(rec({ seed: k * 77 + bpm, bpm, ac: 0.003, secs: 63, fps: 120, breath: 0.12 }), ppgHrv); if (!x.uneven && x.bpm) n++; } check('and a minute of it is never called uneven', n === 4, `${n} of 4`); }
// One answer to "is a finger there?". QK's log, 20:28: at red 85, green 66 on the main camera the page said measuring while the
// iPhone part saw no finger and was about to look at the other cameras.
const pale = { r: 85, g: 66, b: 62 }, lit = { r: 103, g: 4, b: 1 };
check('the iPhone part\'s own answer is used when it gives one', fingerSeen(pale, false, { torch: true, wasOn: true }) === false && fingerSeen(lit, true, {}) === true);
check('without one (a browser, an older app) the page decides as before', fingerSeen(pale, undefined, { torch: true, wasOn: true }) === true && fingerSeen(lit, undefined, {}) === true);
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
check('both copies of the iPhone part send it', ['ios/App/App/PulseCameraPlugin.swift', 'native/ios/PulseCameraPlugin.swift'].every(p => /"covered": current\?\.covered/.test(read(p))));
check('the page passes it on', /fingerSeen\(rgb, covered,/.test(read('js/vitals.js')));
console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0);
