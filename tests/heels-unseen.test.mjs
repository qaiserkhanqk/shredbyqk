// A squat's heels are either checked or not checked, never both (30 Dec 2026). A real gym clip, uploaded in the app, said
// "Heels lifting, 2 reps" and "Heels: not checked, I couldn't see your feet" for the same two reps: one glimpse of a foot
// on the way down raised the fault, while the feet were out of sight at the bottom. Run: node tests/heels-unseen.test.mjs
import { EXERCISES, RepEngine } from '../js/exercises.js';
let fails = 0; const check = (n, ok, x = '') => { console.log(ok ? 'ok  ' : 'FAIL', n, x); if (!ok) fails++; };
const ex = { ...EXERCISES.squat, libId: 'gobletSquat', free: true }; // the heel rule is for free squats only
function rep({ bottomHeel, fault = true }) {
  const e = new RepEngine(ex, 'side', null), heel = e.rules(ex.bottom).find(r => r.id === 'sq_heels');
  if (!heel) throw new Error('no heel rule for this squat');
  Object.assign(e, { reps: 1, base: { heelLift: 0.02 }, repBottom: { heelLift: bottomHeel }, topSnap: { knee: 172 }, bottomSnap: { knee: 85 }, repFaults: fault ? [heel] : [], repUnsure: false });
  const [ev] = e.finishRep(); return { e, ev };
}
const hidden = rep({ bottomHeel: null }), seen = rep({ bottomHeel: 0.4 }), flat = rep({ bottomHeel: 0.03, fault: false });
check('feet out of sight at the bottom: said as not checked', hidden.ev.feetUnseen === true && hidden.e.feetUnseenReps === 1);
check('and never also as a fault', !hidden.ev.faults.some(f => f.id === 'sq_heels') && !hidden.e.faultTally.sq_heels, JSON.stringify(hidden.e.faultTally));
check('feet in sight and heels up: still a fault, not "not checked"', seen.ev.faults.some(f => f.id === 'sq_heels') && !seen.ev.feetUnseen && seen.e.faultTally.sq_heels === 1);
check('feet in sight and flat: clean', flat.ev.clean && !flat.ev.feetUnseen);
// Feet past the picture's edge: the tracker still guesses them, clearly (a real squat film, 31 Dec 2026).
{ const { toPx } = await import('../js/angles.js'), { EXERCISES } = await import('../js/exercises.js');
  const at = foot => { const p = Array.from({ length: 33 }, () => ({ x: .5, y: .5, z: 0, visibility: .95 })); for (const [i, x, y] of [[11, .5, .2], [12, .5, .2], [23, .45, .5], [24, .45, .5], [25, .55, .65], [26, .55, .65], [27, .5, foot - .04], [28, .5, foot - .04], [29, .48, foot - .03], [30, .48, foot - .03], [31, .56, foot], [32, .56, foot]]) p[i] = { x, y, z: 0, visibility: .95 }; return toPx(p, 1000, 1000); };
  const heel = foot => EXERCISES.squat.metrics(at(foot), 'side', 'L').heelLift;
  check('feet in the picture: the heel is read', heel(.9) != null); check('feet past the edge: the heel is not read', heel(1.03) == null && heel(.995) == null); }
console.log(fails ? `${fails} FAILED` : 'heels-unseen: all pass'); process.exit(fails ? 1 : 0);
