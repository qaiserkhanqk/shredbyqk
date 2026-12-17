// NSCA technique checkpoints added 2026-11-30 (S1): head in line for RDL, push-up and plank; upper arms still on
// triceps extensions. Each is tested with a small mistake just past its limit (cued) and just inside it (quiet).
// Run: node tests/nsca.test.mjs
import { RepEngine } from '../js/exercises.js';
import { FeedbackCoach } from '../js/feedback.js';
import { exFor } from '../js/library.js';
let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + d : ''}`); };
// reps of the primary angle from `top` to `bottom`; `edit(frac)` sets the rest of the body during each rep.
function set(libId, top, bottom, edit, { reps = 5, hold = false } = {}) {
  const ex = exFor(libId), eng = new RepEngine(ex, ex.view === 'either' ? 'side' : ex.view), fb = new FeedbackCoach(), said = []; let t = 0;
  // r = -1: the lifter holds the start for a moment before the first rep (counting starts after that).
  for (let r = -1; r < reps; r++) for (let i = 0; i <= (r < 0 ? 20 : 60); i++) {
    const f = r < 0 ? 0 : Math.sin(Math.PI * i / 60), v = hold ? top : top + (bottom - top) * f;
    const m = { knee: 165, hip: 170, elbow: 170, torsoLean: 5, line: 175, sag: 0, armOut: 90, upperArmSwing: 5, barOff: 0, neck: 172, torso: 100, ...edit(f, r), [ex.primary]: v };
    for (const ev of eng.update(m, t += 33)) {
      const line = ev.type === 'fault' ? fb.onContinuousFault(ev.faults[0], !!ex.hold) : ev.type === 'live' ? fb.onLive(ev.faults[0]) : ev.type === 'rep' ? fb.onRep(ev) : null;
      if (line?.text) said.push(line.text);
    }
  }
  return said.join(' | ');
}
// Push-up: elbow 170 → 85, body straight (line 175).
const pu = n => set('pushUp', 170, 85, f => ({ line: 176, torsoLean: 80, neck: 172 - (172 - n) * f }));
check('push-up: head drops a little past the limit (138°) → "head in line"', /head in line with your body/.test(pu(138)), pu(138));
check('push-up: head a little low but inside the limit (148°) → quiet', !/head in line/.test(pu(148)), pu(148));
// RDL: hip 175 → 100 with soft knees.
const rdl = n => set('rdl', 175, 100, f => ({ knee: 160, torsoLean: 10 + 65 * f, barOff: 0.1, neck: 170 - (170 - n) * f }));
check('RDL: hard look-up (120°) → "head in line with your back"', /head in line with your back/.test(rdl(120)), rdl(120));
check('RDL: eyes a little ahead (135°) → quiet', !/head in line/.test(rdl(135)), rdl(135));
// Plank: held, neck drifts.
const pl = n => set('plank', 175, 175, () => ({ line: 176, sag: 0, torsoLean: 80, neck: n }), { hold: true, reps: 6 });
check('plank: head dropped (138°) → "head in line"', /head in line with your body/.test(pl(138)), pl(138));
check('plank: head held well (160°) → quiet', !/head in line/.test(pl(160)), pl(160));
// Triceps pushdown: elbow 70 → 165, upper arm should stay still.
const tri = d => set('pushdown', 165, 70, f => ({ upperArmSwing: 5 + d * f })); // arms straight → bent → straight
check('triceps: elbows drift 25° → "keep your elbows still"', /elbows still/i.test(tri(25)), tri(25));
check('triceps: elbows move 12° → quiet', !/elbows still/i.test(tri(12)), tri(12));
// Quiet coach (QK: "a coach only points out when you do something wrong"): clean reps say nothing.
{ const fb = new FeedbackCoach({ countAloud: false }), f = { id: 'x', priority: 2, cue: 'Fix it.', yes: 'That\'s it.' };
  const out = [1, 2, 3].map(r => fb.onRep({ reps: r, faults: [], live: [] }));
  check('quiet coach: clean reps are silent', out.every(x => x === null), JSON.stringify(out));
  fb.onRep({ reps: 4, faults: [f], live: [] }); const cue = fb.onRep({ reps: 5, faults: [f], live: [] });
  check('quiet coach: a fault on two reps in a row is still said', cue?.text === 'Fix it.', JSON.stringify(cue));
  const fixed = fb.onRep({ reps: 6, faults: [], live: [] });
  check('quiet coach: when it\'s fixed, a short "that\'s it" with no count', fixed?.text === "That's it.", JSON.stringify(fixed));
  check('counting aloud is still there for people who want it', new FeedbackCoach({ countAloud: true }).onRep({ reps: 1, faults: [], live: [] })?.text?.length > 0); }
console.log(fails ? `${fails} FAILED` : 'nsca: all pass'); if (fails) process.exit(1);
