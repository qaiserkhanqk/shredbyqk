// Olympic lifts on camera (NSCA S1/S2 checkpoints). Each lift is one rep (the catch and stand aren't a second one),
// a clean lift gets no corrections, and each small mistake is cued. Run: node tests/olympic.test.mjs
import { RepEngine } from '../js/exercises.js';
import { FeedbackCoach } from '../js/feedback.js';
import { exFor } from '../js/library.js';
let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + d : ''}`); };
const lerp = (a, b, f) => a + (b - a) * Math.max(0, Math.min(1, f));
// One lift, 4 s: stand → set up (hips bent) → pull to full extension → catch (dip) → stand.
function lift(o = {}) {
  const fr = [], N = 120, startHip = o.startHip ?? 75;
  for (let i = 0; i <= N; i++) {
    const f = i / N; let hip, knee, lean, elbow = 175, barOff = 0.15, hipsLow = -0.2, shAhead = 0.05, barAboveKnee = false;
    if (f < 0.3) { const g = f / 0.3; hip = lerp(175, startHip, g); knee = lerp(175, o.startKnee ?? 95, g); lean = lerp(5, 50, g); hipsLow = lerp(-0.6, o.hipsLow ?? -0.2, g); shAhead = o.shAhead ?? 0.05; elbow = o.startElbow ?? 175; }
    else if (f < 0.55) { const g = (f - 0.3) / 0.25; hip = lerp(startHip, 175, g); knee = o.kneeAtTop != null ? lerp(95, o.kneeAtTop, g) : lerp(95, 172, g); lean = lerp(50, o.hipsFirst && g < 0.4 ? 48 : 0, o.hipsFirst && g < 0.4 ? g / 0.4 : g); if (o.hipsFirst && g < 0.4) knee = lerp(95, 140, g / 0.4); barAboveKnee = g > 0.35; barOff = o.barOff ?? 0.15; if (o.earlyArms && g > 0.3) elbow = 140; hipsLow = g < 0.15 ? (o.hipsLow ?? -0.2) : -0.4; if (g < 0.15) { shAhead = o.shAhead ?? 0.05; elbow = o.startElbow ?? elbow; } }
    else if (f < 0.7) { const g = (f - 0.55) / 0.15; hip = lerp(175, 140, g); knee = lerp(172, 135, g); lean = 10; elbow = 60; barAboveKnee = true; }
    else { const g = (f - 0.7) / 0.3; hip = lerp(140, 176, g); knee = lerp(135, 176, g); lean = lerp(10, 3, g); elbow = 60; barAboveKnee = true; }
    fr.push({ hip, knee, torsoLean: lean, elbow, barOff, hipsLow, shAhead, barAboveKnee, armOut: 20, neck: 165 });
  }
  return fr;
}
function session(libId, o = {}, lifts = 3) {
  const ex = exFor(libId), eng = new RepEngine(ex, 'side'), fb = new FeedbackCoach({ countAloud: false }), said = []; let t = 0;
  // The lifter stands still for a moment before the first lift (counting starts after that).
  const stand = { hip: 175, knee: 175, torsoLean: 3, elbow: 175, barOff: 0.15, hipsLow: -0.6, shAhead: 0.05, barAboveKnee: true, armOut: 20, neck: 165 };
  for (let i = 0; i < 20; i++) eng.update(stand, t += 33);
  for (let l = 0; l < lifts; l++) for (const m of lift(o)) for (const ev of eng.update(m, t += 33)) {
    const line = ev.type === 'live' ? fb.onLive(ev.faults[0]) : ev.type === 'fault' ? fb.onContinuousFault(ev.faults[0]) : ev.type === 'rep' ? fb.onRep(ev) : null;
    if (line?.text) said.push(line.text);
  }
  return { reps: eng.reps, said: said.join(' | ') };
}
const good = session('yPowerClean');
check('power clean, good lifts: 3 lifts = 3 reps (catch not counted twice)', good.reps === 3, JSON.stringify(good));
check('power clean, good lifts: no corrections', !good.said, good.said);
const squatClean = session('yClean', {}, 3);
check('full clean: 3 reps', squatClean.reps === 3, JSON.stringify(squatClean));
const cases = [
  ['hips below the knees at the start', { hipsLow: 0.15 }, /hips a little higher/],
  ['shoulders behind the bar at the start', { shAhead: -0.15 }, /Shoulders over the bar/],
  ['bent arms at the start', { startElbow: 150 }, /Arms long and straight/],
  ['hips shoot up first off the floor', { hipsFirst: true }, /hips and chest rise together/],
  ['bar swings away from the body', { barOff: 0.55 }, /Keep the bar close/],
  ['arms bend before the hips finish', { earlyArms: true }, /Arms stay straight until your hips/],
  ['drops under with the knees still bent (no full extension)', { kneeAtTop: 135 }, /Finish the pull/],
];
for (const [what, o, re] of cases) { const r = session('yPowerClean', o); check(`small mistake: ${what} → cued`, re.test(r.said), r.said || '(nothing said)'); }
const hang = session('yHangPowerClean', { startHip: 135, startKnee: 150, hipsLow: -0.5 });
check('hang power clean (hips start at 135°): counted, no "hips higher" (that\'s for the floor)', hang.reps === 3 && !/hips a little higher/.test(hang.said), JSON.stringify(hang));
check('snatch uses the same checks', session('ySnatch').reps === 3);
console.log(fails ? `${fails} FAILED` : 'olympic: all pass'); if (fails) process.exit(1);
