// Scenario Q03 (QK movement brief, 15 Dec 2026): gait from a simulated 30 fps walker. Checks the 0.59 / 0.61 boundary
// (already fixed 15 Dec, tests/qk-1215-p0.test.mjs), then hides the far leg's contacts while its median confidence stays
// high, and covers normal, left and right differences, occlusion and a timing gap. The threshold is not lowered.
// Run: node tests/q03-gait.test.mjs
import assert from 'node:assert/strict';
import { analyseGait, simulateWalker, LEG_SEEN } from '../js/gait.js';
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const swap = px => { const q = px.map(p => ({ ...p })); for (const [a, b] of [[25, 26], [27, 28], [29, 30], [31, 32], [23, 24], [11, 12], [13, 14], [15, 16]]) [q[a], q[b]] = [q[b], q[a]]; return q; };
const walk = (o = {}, f = x => x, len = 240) => analyseGait(Array.from({ length: len }, (_, i) => ({ t: i / 30 * 1000, px: f(simulateWalker(i / 30, o), i) })), { mode: 'walk' });
const titles = r => r.findings.map(f => f.title).join(' | ');
const row = (r, l) => r.metrics.find(m => m.label === l);

ok(LEG_SEEN === 0.6, 'the seen-leg threshold is unchanged at 0.6 (not lowered to force a detection)');
const a = walk({ farVis: 0.59 }), b = walk({ farVis: 0.61 });
ok(a.legs !== 'both' && row(a, 'Step length').ok === null && b.legs === 'both', 'boundary: 0.59 → one leg, step length not assessed; 0.61 → both');
const norm = walk({ asym: false });
ok(norm.legs === 'both' && !/Uneven|Limited hip/.test(titles(norm)), `normal walker: no left/right difference reported (${titles(norm)})`);
const right = walk({ asym: true });
ok(/Limited hip extension \(right side\)/.test(titles(right)) && /Uneven steps/.test(titles(right)), 'right-side difference found on the right');
const left = walk({ asym: true }, swap);
ok(/Limited hip extension \(left side\)/.test(titles(left)) && !/right side/.test(titles(left)), 'the same difference mirrored is found on the left, never the right');
// Hide the far (right) leg only around its own heel strikes: median confidence stays high, the contacts are guesses.
const hidden = walk({ asym: false }, (px, i) => { const pR = ((i / 30) / 1.1 + 0.5) % 1; if (pR < 0.1 || pR > 0.9) for (const k of [24, 26, 28, 30, 32]) px[k] = { ...px[k], v: 0.1 }; return px; });
ok(hidden.ok && hidden.legs === 'L', `contacts hidden despite a high median → only the left leg is used (${hidden.legs})`);
ok(!/Balanced/.test(titles(hidden)) && hidden.metrics.every(m => m.si == null) && /right/.test(titles(hidden)), 'never reassures both sides; says the right leg was not measured');
// A still foot with high confidence (no contacts at all).
const still = walk({ asym: false }, px => { for (const k of [26, 28, 30, 32]) px[k] = { x: 400, y: 500 + (k - 26) * 3, v: 0.95 }; return px; });
ok(still.legs === 'L' && /No steps found for your right leg/.test(titles(still)), 'a clearly seen leg with no steps gets no numbers');
// Occluded on 40% of frames, guessed positions on those frames: comparisons use only steps seen on both legs.
const occl = walk({ asym: false }, (px, i) => { if (i % 10 < 4) for (const k of [26, 28, 30, 32]) px[k] = { ...px[k], x: px[24].x, y: px[24].y + 200, v: 0.1 }; return px; });
ok(occl.ok && Math.abs(row(occl, 'Step length').si ?? 0) < 10, 'partial occlusion: guessed frames add no false asymmetry');
// A 1.5 s gap in the recording: no step is invented across it.
const gapFrames = Array.from({ length: 240 }, (_, i) => ({ t: i / 30 * 1000, px: simulateWalker(i / 30, { asym: false }) })).filter(f => !(f.t > 3000 && f.t < 4500));
const gap = analyseGait(gapFrames, { mode: 'walk' });
ok(gap.ok && Math.abs(gap.cadence - norm.cadence) < 5, `timing gap: cadence unchanged (${Math.round(gap.cadence)} vs ${Math.round(norm.cadence)}), no step bridged`);
// A runner is told to run, not to walk (user test with real runners, 30 Dec 2026).
const again = (mode, frames) => analyseGait(frames, { mode }).reason || '';
const stand = Array.from({ length: 240 }, (_, i) => ({ t: i / 30 * 1000, px: simulateWalker(0) })), short = stand.slice(0, 10);
for (const [name, fr] of [['standing still', stand], ['too short', short]]) {
  ok(/\brun(ning)?\b/i.test(again('run', fr)) && !/walk/i.test(again('run', fr)), `running, ${name}: asks for running (${again('run', fr)})`);
  ok(/walk/i.test(again('walk', fr)) && !/\brun/i.test(again('walk', fr)), `walking, ${name}: asks for walking`);
}
console.log(`q03-gait: ${n} checks passed`);
