// Paced breathing patterns added to the Peace timer (js/mind-breath.js, 22 Dec 2026, five-star Mind).
// Run: TZ=Asia/Dubai node tests/mind-breath.test.mjs
import fs from 'fs';
import * as MB from '../js/mind-breath.js';
import { PATTERNS, breathAt, breathsPerMin } from '../js/sukoon.js';
let pass = 0, fail = 0;
const ok = (n, c, d) => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${!c && d !== undefined ? '  — ' + JSON.stringify(d) : ''}`); };
const near = (a, b, e = 1e-6) => Math.abs(a - b) < e;

// The two older patterns are untouched and still first.
ok('slow and sigh are still there, unchanged, and listed first', Object.keys(PATTERNS).slice(0, 2).join() === 'slow,sigh' && JSON.stringify(PATTERNS.slow.steps) === '[["in",5],["out",5]]' && JSON.stringify(PATTERNS.sigh.steps) === '[["in",2],["top",1],["out",6]]');
ok('the three new patterns are offered by the Peace timer', ['calm46', 'box', 'b478'].every(k => PATTERNS[k] === MB.EXTRA_PATTERNS[k]));
ok('old pacer unchanged: 5 s in, 5 s out', breathAt(0).phase === 'in' && breathAt(5).phase === 'out' && near(breathAt(2.5).scale, 0.5));

// 4 in, 6 out.
const c = PATTERNS.calm46;
ok('4 in 6 out: six breaths a minute', breathsPerMin(c) === 6);
ok('4 in 6 out: in for 4 s, out for 6 s, then round again', breathAt(3.9, c).phase === 'in' && breathAt(4, c).phase === 'out' && breathAt(9.9, c).phase === 'out' && breathAt(10, c).phase === 'in');
ok('4 in 6 out: full at the end of the breath in, empty at the end of the breath out', breathAt(3.999, c).scale > 0.99 && breathAt(9.999, c).scale < 0.01);
ok('4 in 6 out has no hold, so no caution', !MB.hasHold(c));

// Box.
const b = PATTERNS.box;
const seq = [0, 4, 8, 12, 16].map(t => breathAt(t + 0.01, b).phase).join();
ok('box: in, hold, out, hold, 4 s each', seq === 'in,hold,out,hold,in', seq);
ok('box: the circle stays full through the hold after a breath in', [4.1, 6, 7.9].every(t => near(breathAt(t, b).scale, 1)));
ok('box: the circle stays empty through the hold after a breath out', [12.1, 14, 15.9].every(t => near(breathAt(t, b).scale, 0)));
ok('box: the hold counts down 4, 3, 2, 1', [4.1, 5.1, 6.1, 7.1].map(t => breathAt(t, b).left).join() === '4,3,2,1');
ok('box: 3.8 breaths a minute', breathsPerMin(b) === 3.8, breathsPerMin(b));

// 4-7-8.
const f = PATTERNS.b478;
ok('4-7-8: in 4, hold 7, out 8', breathAt(3.9, f).phase === 'in' && breathAt(4, f).phase === 'hold' && breathAt(10.9, f).phase === 'hold' && breathAt(11, f).phase === 'out' && breathAt(18.9, f).phase === 'out' && breathAt(19, f).phase === 'in');
ok('4-7-8: hold counts down from 7', breathAt(4.01, f).left === 7 && breathAt(10.99, f).left === 1);
ok('4-7-8: about 3.2 breaths a minute', breathsPerMin(f) === 3.2, breathsPerMin(f));

// Pacer properties for every pattern with a hold.
for (const [k, p] of Object.entries(MB.EXTRA_PATTERNS)) {
  const cyc = p.steps.reduce((a, [, d]) => a + d, 0);
  let fine = true, prev = MB.phaseAt(0, p.steps).scale;
  for (let t = 0; t < cyc * 2; t += 0.05) { const x = MB.phaseAt(t, p.steps); if (!(x.scale >= -1e-9 && x.scale <= 1 + 1e-9) || Math.abs(x.scale - prev) > 0.08 || !(x.left >= 1)) fine = false; prev = x.scale; }
  ok(`${k}: the circle never jumps, stays between empty and full, and the countdown never shows 0`, fine);
  ok(`${k}: repeats exactly each cycle`, near(MB.phaseAt(1.3, p.steps).scale, MB.phaseAt(1.3 + cyc * 3, p.steps).scale));
  ok(`${k}: has a named, looked-up source and a plain line`, !!MB.SOURCES[p.source]?.doi && !!MB.SOURCES[p.source]?.pmid && MB.patternNote(k).includes(MB.SOURCES[p.source].cite));
  ok(`${k}: at least one full round fits in the shortest session (2 minutes)`, MB.roundsIn(p, 2) >= 6, MB.roundsIn(p, 2));
}
ok('patterns that hold the breath are box and 4-7-8 only', Object.entries(PATTERNS).filter(([, p]) => MB.hasHold(p)).map(([k]) => k).join() === 'box,b478');
ok('the older patterns get no extra note', MB.patternNote('slow') === '' && MB.patternNote('sigh') === '' && MB.patternNote('nope') === '');

// Wording: no treatment claims, none of the words the app never uses.
const words = [MB.HOLD_CAUTION, ...Object.values(MB.EXTRA_PATTERNS).flatMap(p => [p.name, p.short, p.why])].join(' ');
ok('no banned or clinical-claim words', !/\b(accurate|validated|diagnos\w*|treat\w*|cure\w*|unlock|elevate|revolutionis\w*|game-changer|heal\w*|therapy|anxiety|depress\w*|insomnia)\b/i.test(words), words.match(/\b(accurate|validated|diagnos\w*|treat\w*|cure\w*|heal\w*|therapy|anxiety|depress\w*|insomnia)\b/i));
ok('the caution says to stop and breathe normally, and points to a pattern without holds', /stop and breathe normally/.test(MB.HOLD_CAUTION) && /without holds/.test(MB.HOLD_CAUTION));
ok('evidence is not overstated: each line names how much there is', /one small study/.test(MB.EXTRA_PATTERNS.calm46.why) && /one month-long trial/i.test(MB.EXTRA_PATTERNS.box.why) && /little other evidence/.test(MB.EXTRA_PATTERNS.b478.why));

// The Peace screen wiring (read from the source: the screen itself is covered by tests/mind-plus-ui.cjs).
const calm = fs.readFileSync(new URL('../js/calm.js', import.meta.url), 'utf8');
ok('the caution is shown whenever the chosen pattern holds the breath', /hasHold\(PATTERNS\[p\.breath\]\) \? `<p class="small" id="cBreathCaution"/.test(calm));
ok('a hold plays no "breathe out" chime', /if \(cue && phase === 'hold'\) \{ try \{ navigator\.vibrate/.test(calm));
ok('reduced motion still fades the circle instead of scaling it', /if \(still\) \$\('#calmCircle'\)\.style\.opacity/.test(calm));
ok('the support step before a session is untouched: 9 or 10 out of 10 still shows support first', /if \(needsSupport\(before\)\) return showSupport\(\(\) => start\(before\)\);/.test(calm));

console.log(fail ? `mind-breath: ${fail} of ${pass + fail} FAILED` : `mind-breath: all ${pass} pass`);
process.exit(fail ? 1 : 0);
