// Simulates a hip-thrust set frame by frame and prints what the coach would say.
// Run: node tests/simulate.mjs
import { EXERCISES, RepEngine, estimateRIR } from '../js/exercises.js';
import { FeedbackCoach } from '../js/feedback.js';

const ex = EXERCISES.hipThrust, eng = new RepEngine(ex, 'side'), fb = new FeedbackCoach();
let t = 0; const fps = 30, said = [];
// [kneeAtTop, concentricSeconds] per rep: feet too far for 3 reps, fixed, then slowing down.
const plan = [[118, .8], [117, .8], [116, .8], [92, .8], [90, .85], [91, .9], [90, 1.0], [92, 1.15], [90, 1.4], [91, 1.6]];
for (const [kneeTop, con] of plan) {
  const ecc = 1.5, frames = Math.round((ecc + con + 0.6) * fps);
  for (let f = 0; f < frames; f++) {
    const s = f / fps; let hip;
    if (s < ecc) hip = 175 - 65 * (s / ecc);            // lowering
    else if (s < ecc + con) hip = 110 + 65 * ((s - ecc) / con); // lifting
    else hip = 175;                                      // hold at top
    const knee = hip > 160 ? kneeTop : 120;
    const evs = eng.update({ hip, knee, arch: 0 }, t); t += 1000 / fps;
    for (const ev of evs) { const l = ev.type === 'rep' ? fb.onRep(ev) : fb.onContinuousFault(ev.faults[0]); if (l) said.push(`rep ${eng.reps}: ${l.text}`); }
  }
}
said.forEach(x => console.log(x));
console.log({ reps: eng.reps, clean: eng.goodReps, velocityLoss: Math.round(eng.velocityLoss() * 100) + '%', RIR: estimateRIR(eng.velocityLoss()) });
const assert = (c, m) => { if (!c) { console.error('FAIL', m); process.exit(1); } };
assert(eng.reps === 10, 'counts 10 reps');
// 2026-11-30: a fault is spoken only once it shows on 2 reps in a row, and not again within 3 reps (a phone camera can
// misread one rep, and repeating a cue every rep is nagging).
assert(!said.some(x => x.startsWith('rep 1:') && x.includes('feet')), 'one faulty rep: not cued yet');
assert(said.some(x => x.startsWith('rep 2:') && x.includes('Walk your feet back')), 'second faulty rep in a row: cued');
assert(said.filter(x => /Walk your feet back|Feet back!/.test(x)).length === 1, 'not repeated on rep 3');
assert(said.some(x => x.includes('Shins vertical')), 'praises the correction');
{ // a one-off fault (e.g. the camera misread one rep) is never spoken
  const e2 = new RepEngine(ex, 'side'), f2 = new FeedbackCoach(), heard = []; let t2 = 0;
  for (const [kneeTop, con] of [[92, .8], [118, .8], [91, .8], [90, .8]]) for (let f = 0; f < Math.round((1.5 + con + 0.6) * fps); f++) {
    const s = f / fps, hip = s < 1.5 ? 175 - 65 * (s / 1.5) : s < 1.5 + con ? 110 + 65 * ((s - 1.5) / con) : 175;
    for (const ev of e2.update({ hip, knee: hip > 160 ? kneeTop : 120, arch: 0 }, t2)) { const l = ev.type === 'rep' ? f2.onRep(ev) : f2.onContinuousFault(ev.faults[0]); if (l) heard.push(l.text); }
    t2 += 1000 / fps;
  }
  assert(e2.reps === 4 && !heard.some(x => /feet/i.test(x)), 'a single faulty rep among clean ones is not cued');
}
{ // jitter: an angle flickering across both thresholds many times a second is not counted as reps
  const e3 = new RepEngine(ex, 'side'); let t3 = 0;
  for (let i = 0; i < 300; i++) { e3.update({ hip: i % 4 < 2 ? 100 : 180, knee: 92, arch: 0 }, t3); t3 += 1000 / fps; }
  assert(e3.reps === 0, `jittery angle for 10 s counts no reps (counted ${e3.reps})`);
}
assert(said.some(x => /slowed right down|getting hard/.test(x)), 'detects fatigue');
console.log('ALL PASS');
