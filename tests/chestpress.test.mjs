// Chest press, found on QK's phone (2026-11-30): he lifted his head and hips on purpose and heard nothing; a seated
// machine press was treated as a lying bench press. Run: node tests/chestpress.test.mjs
import { RepEngine } from '../js/exercises.js';
import { FeedbackCoach } from '../js/feedback.js';
import { exFor } from '../js/library.js';
let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + d : ''}`); };
// Reps 175° → 80° → 175°, 2 s each. `edit(rep, frac)` changes the body during one rep (frac 0..1 through the rep).
function set(libId, { lying = true, reps = 5, edit = () => ({}) } = {}) {
  const ex = exFor(libId), eng = new RepEngine(ex, 'side'), fb = new FeedbackCoach(), said = []; let t = 0;
  for (let r = 0; r < reps; r++) for (let i = 0; i <= 60; i++) {
    const f = i / 60, elbow = 175 - 95 * Math.sin(Math.PI * f);
    const m = { elbow, knee: 90, torsoLean: lying ? 85 : 5, torso: 100, upperArm: 60, shY: 300, hipY: 300, headY: 300, headX: 100, feetUp: false, ...edit(r, f) };
    for (const ev of eng.update(m, t += 33)) {
      const line = ev.type === 'live' ? fb.onLive(ev.faults[0]) : ev.type === 'rep' ? fb.onRep(ev) : ev.type === 'posture' ? { text: 'POSTURE' } : null;
      if (line?.text) said.push(`r${r + 1}: ${line.text}`);
    }
  }
  return { reps: eng.reps, said };
}
const clean = set('benchPress');
check('bench press, good form: every rep counted, no corrections', clean.reps === 5 && !clean.said.some(s => /Keep|glutes|head/i.test(s)), clean.said.join(' | '));
const head = set('benchPress', { edit: (r, f) => r === 2 && f > 0.2 && f < 0.6 ? { headY: 270 } : {} });
check('head lifted once, on rep 3 → "Keep your head down on the bench" on that rep', head.said.some(s => /^r3: Keep your head down/.test(s)), head.said.join(' | '));
const hips = set('dbBench', { edit: (r, f) => r === 1 && f > 0.55 && f < 0.9 ? { hipY: 280 } : {} });
check('hips lifted once on the way up → "Keep your glutes on the bench"', hips.said.some(s => /^r2: Keep your glutes on the bench/.test(s)), hips.said.join(' | '));
const seated = set('machinePress', { lying: false });
check('seated machine chest press: reps counted (not told to lie down)', seated.reps === 5 && !seated.said.includes('r1: POSTURE') && !seated.said.some(s => /POSTURE/.test(s)), JSON.stringify(seated));
const seatHips = set('machinePress', { lying: false, edit: (r, f) => r === 1 && f > 0.55 && f < 0.9 ? { hipY: 285 } : {} });
check('seated: hips off the seat → "Keep your hips on the seat"', seatHips.said.some(s => /hips on the seat/.test(s)), seatHips.said.join(' | '));
const seatHead = set('machinePress', { lying: false, edit: (r, f) => r === 1 && f > 0.55 && f < 0.9 ? { headX: 130 } : {} });
check('seated: head forward off the pad → "Keep your head back against the pad"', seatHead.said.some(s => /head back against the pad/.test(s)), seatHead.said.join(' | '));
check('a standing "bench press" is still not counted', set('benchPress', { lying: false }).reps === 0);
console.log(fails ? `${fails} FAILED` : 'chestpress: all pass'); if (fails) process.exit(1);
