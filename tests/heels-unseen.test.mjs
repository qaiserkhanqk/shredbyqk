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
console.log(fails ? `${fails} FAILED` : 'heels-unseen: all pass'); process.exit(fails ? 1 : 0);
