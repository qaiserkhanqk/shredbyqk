// The iPhone pulse camera must judge a new brightness only once the picture has settled (QK's log, 27 Dec 2026, 20:28): the
// reading began at red 48, red fell to 19 by itself, the app took that for a moved finger and set the brightness again, five
// times over, about 1.7 s each. The old rule waited 3 frames, which is 25 ms at 120 frames a second.
// Runs the plugin's own Swift (struct Steady) on made-up light. Needs a Mac with swiftc; skipped anywhere else.
// Run: node tests/pulse-settle.test.mjs
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
let fails = 0; const ok = (n, v, d = '') => { console.log(`${v ? 'ok  ' : 'FAIL'} ${n}${v || !d ? '' : '  ' + d}`); if (!v) fails++; };
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const src = read('ios/App/App/PulseCameraPlugin.swift');
ok('both copies of the plugin are the same', src === read('native/ios/PulseCameraPlugin.swift'));
const steady = src.match(/    struct Steady \{[\s\S]*?\n    \}\n/)?.[0];
ok('the plugin has the settling rule', !!steady);
ok('every new brightness starts the wait again', /setExposureModeCustom[\s\S]{0,200}self\.steady = Steady\(\)/.test(src) && !/\bskip = /.test(src));
let mac = false; try { execFileSync('swiftc', ['--version'], { stdio: 'ignore' }); mac = true; } catch { console.log('skip  no swiftc here: the made-up light was not run'); }
if (steady && mac) {
  const dir = mkdtempSync(join(tmpdir(), 'settle-'));
  try {
    writeFileSync(join(dir, 'main.swift'), `import Foundation
${steady}
// Red goes from one level to another with a lag, plus a 1% pulse; shake: a hand that never holds still.
func judge(_ from: Double, _ to: Double, fps: Double, lag: Double, delay: Double, shake: Double = 0) -> (Double, Double) {
  var s = Steady(), t = 5000.0
  while true {
    let e = t - 5000, base = e < delay ? from : to + (from - to) * exp(-(e - delay) / lag)
    let r = base * (1 + 0.005 * sin(e * 7.5) + shake * sin(e * 31))
    if s.feed(t, r) { return (r, e) }
    t += 1 / fps
  }
}
for fps in [30.0, 60, 120] { for lag in [0.02, 0.06, 0.12] { for (a, b) in [(48.0, 19.0), (19, 60), (60, 70), (135, 60), (117, 88)] {
  let (r, e) = judge(a, b, fps: fps, lag: lag, delay: 0.05); print("move", abs(r - b) / b, e) } } }
let (_, e) = judge(60, 60, fps: 120, lag: 0.05, delay: 0, shake: 0.2); print("shake", 0, e)
let (_, q) = judge(60, 60, fps: 120, lag: 0.05, delay: 0); print("still", 0, q)
`);
    execFileSync('swiftc', ['-o', join(dir, 'x'), join(dir, 'main.swift')], { stdio: ['ignore', 'inherit', 'inherit'] });
    const out = execFileSync(join(dir, 'x'), { encoding: 'utf8' }).trim().split('\n').map(l => l.split(' ')), of = k => out.filter(o => o[0] === k);
    const worst = Math.max(...of('move').map(o => +o[1])), slow = Math.max(...of('move').map(o => +o[2]));
    ok('red is within 8% of where it ends up when it is judged', of('move').length === 45 && worst < 0.08, String(worst));
    ok('a change is judged within a second', slow < 1, String(slow));
    ok('a hand that never holds still is not waited for longer than 0.8 s', +of('shake')[0][2] <= 0.8, of('shake')[0][2]);
    ok('a still finger waits less than a quarter of a second', +of('still')[0][2] < 0.25, of('still')[0][2]);
    console.log(`      worst error ${(worst * 100).toFixed(1)}%, longest wait ${slow.toFixed(2)} s, still ${(+of('still')[0][2]).toFixed(2)} s`);
  } finally { rmSync(dir, { recursive: true, force: true }); }
}
console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0);
