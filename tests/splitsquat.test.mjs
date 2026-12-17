// QK's phone, 2026-12-02: 5 Bulgarian split squats, only 1 counted. The back foot is on a bench, so the back knee never
// straightens; the rep is judged on the front knee, and "standing" is measured from the foot on the floor.
// Real 33-point side-view poses through the same metrics and counter. Run: node tests/splitsquat.test.mjs
import { RepEngine } from '../js/exercises.js';
import { exFor } from '../js/library.js';
let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + d : ''}`); };
// Facing right. Left side (23,25,27) = front leg, right side (24,26,28) = back leg with the foot on a bench.
function pose(k) {
  const px = Array.from({ length: 33 }, () => ({ x: 0, y: 0, v: 0.2 }));
  const put = (i, [x, y]) => { px[i] = { x, y, v: 0.9 }; };
  put(0, [k.sh[0] + 25, k.sh[1] - 70]); put(7, [k.sh[0] + 8, k.sh[1] - 60]); put(8, [k.sh[0] + 8, k.sh[1] - 60]);
  for (const i of [11, 12]) put(i, k.sh); for (const i of [13, 14]) put(i, [k.sh[0] + 5, k.sh[1] + 110]); for (const i of [15, 16]) put(i, [k.sh[0] + 8, k.sh[1] + 210]);
  for (const i of [23, 24]) put(i, k.hip);
  put(25, k.fk); put(27, k.fa); put(29, [k.fa[0] - 15, k.fa[1] + 15]); put(31, [k.fa[0] + 45, k.fa[1] + 15]);
  put(26, k.bk); put(28, k.ba); put(30, [k.ba[0] - 10, k.ba[1] + 10]); put(32, [k.ba[0] - 50, k.ba[1] + 5]);
  return px;
}
const mix = (a, b, f) => Object.fromEntries(Object.keys(a).map(n => [n, [a[n][0] + (b[n][0] - a[n][0]) * f, a[n][1] + (b[n][1] - a[n][1]) * f]]));
// Top: front leg nearly straight; back knee bent ~110° (foot on a bench behind). Bottom: front knee ~90°.
const TOP = { sh: [300, 330], hip: [300, 540], fk: [380, 720], fa: [395, 900], bk: [230, 690], ba: [110, 640] };
const BOT = { sh: [305, 450], hip: [300, 660], fk: [440, 680], fa: [395, 900], bk: [270, 850], ba: [110, 640] };
const ex = exFor('bulgarian');
const eng = new RepEngine(ex, 'side'); let t = 0;
const run = (a, b, n) => { for (let i = 0; i < n; i++) eng.update(ex.metrics(pose(mix(a, b, i / (n - 1 || 1))), 'side'), t += 33); };
run(TOP, TOP, 25);
for (let r = 0; r < 5; r++) { run(TOP, BOT, 30); run(BOT, BOT, 6); run(BOT, TOP, 30); run(TOP, TOP, 12); }
check('Bulgarian split squat, 5 good reps (back foot on a bench): 5 counted', eng.reps === 5, `got ${eng.reps}, rejected ${eng.rejected || 0}`);
const top = ex.metrics(pose(TOP), 'side');
check('front knee is the one judged at the top (~170°, not the bent back knee)', top.knee > 160, top.knee);
check('standing height uses the foot on the floor', top.standH > 1.4, top.standH);
check('good reps: the front-shin check does not fire', !eng.faultTally.lu_front_shin, JSON.stringify(eng.faultTally));
// QK, 2026-12-09: front foot too close to the bench. The front ankle is 65 px nearer the bench, so at the bottom the
// shin leans about 38° forward and the knee is well past the toes. The rep still counts, and the knee is flagged.
{
  const TOP2 = { ...TOP, fk: [350, 720], fa: [330, 900] }, BOT2 = { ...BOT, fk: [485, 705], fa: [330, 900] };
  const e2 = new RepEngine(ex, 'side'); let t2 = 0;
  const run2 = (a, b, n) => { for (let i = 0; i < n; i++) e2.update(ex.metrics(pose(mix(a, b, i / (n - 1 || 1))), 'side'), t2 += 33); };
  run2(TOP2, TOP2, 25);
  for (let r = 0; r < 4; r++) { run2(TOP2, BOT2, 30); run2(BOT2, BOT2, 6); run2(BOT2, TOP2, 30); run2(TOP2, TOP2, 12); }
  run2(TOP2, TOP2, 20); // time at the top for the last rep to be judged
  const b2 = ex.metrics(pose(BOT2), 'side');
  check('front foot too close: front shin measured leaning forward past 35°, knee past the toes', b2.shinFwd > 35 && b2.kneePastToe > 0.25, `${b2.shinFwd?.toFixed(1)}° ${b2.kneePastToe?.toFixed(2)}`);
  check('front foot too close: reps still counted and the knee flagged on every rep', e2.reps === 4 && e2.faultTally.lu_front_shin === 4, `reps ${e2.reps} tally ${JSON.stringify(e2.faultTally)}`);
  const good = ex.metrics(pose(BOT), 'side');
  check('good bottom: front shin near vertical (under 20°)', good.shinFwd != null && good.shinFwd < 20, good.shinFwd);
  const lunge = exFor('lunge') || exFor('walking_lunge');
  check('the front-shin check is only for split squats, not ordinary lunges', !lunge || !new RepEngine(lunge, 'side').rules(lunge.bottom || []).some(r => r.id === 'lu_front_shin'));
}
console.log(fails ? `${fails} FAILED` : 'splitsquat: all pass'); if (fails) process.exit(1);
