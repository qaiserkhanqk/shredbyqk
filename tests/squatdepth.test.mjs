// Squat depth (QK's phone test, 2026-12-10): a squat rep counts only at about 90° knee / thigh-parallel or deeper.
// Synthetic landmark sequences, fed through the real metrics and rep engine.
// Run: node tests/squatdepth.test.mjs
import { RepEngine, EXERCISES, NOT_DEEP } from '../js/exercises.js';
import { exFor } from '../js/library.js';
import { DEPTH, depthApplies, depthLine, depthOf, thighDeg, meterText, showDepthMeter } from '../js/squatdepth.js';
import { frontSquatLandmarks } from '../js/demo.js';
import { angle } from '../js/angles.js';
import { personalFor } from '../js/bodymap.js';

let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? '  — ' + detail : ''}`); if (!ok) fails++; };
const rad = d => d * Math.PI / 180;

/** Side-on landmarks (left side to the camera) for a knee bent to `knee` degrees (included angle, 180 = straight). */
function sidePose(knee) {
  const bend = (180 - knee) / 90, s = rad(Math.min(30, 25 * bend)); // the shin leans forward as the knee bends
  const A = { x: 400, y: 900 }, shin = 260, thigh = 270, torso = 300;
  const K = { x: A.x + shin * Math.sin(s), y: A.y - shin * Math.cos(s) };
  const ta = Math.atan2(Math.cos(s), -Math.sin(s)) + rad(knee); // knee→hip direction: knee→ankle turned by the knee angle
  const H = { x: K.x + thigh * Math.cos(ta), y: K.y + thigh * Math.sin(ta) };
  const lean = rad(Math.min(45, 40 * bend));
  const S = { x: H.x + torso * Math.sin(lean), y: H.y - torso * Math.cos(lean) };
  const c = (p, v = 0.95) => ({ x: p.x, y: p.y, v });
  const px = Array.from({ length: 33 }, () => c(H, 0.1));
  px[0] = c({ x: S.x + 40, y: S.y - 70 }); px[7] = c({ x: S.x + 10, y: S.y - 60 });
  px[11] = c(S); px[13] = c({ x: S.x + 40, y: S.y + 80 }); px[15] = c({ x: S.x + 60, y: S.y + 20 });
  px[23] = c(H); px[25] = c(K); px[27] = c(A); px[29] = c({ x: A.x - 20, y: A.y + 30 }); px[31] = c({ x: A.x + 90, y: A.y + 40 });
  for (const [n, f] of [[11, 12], [13, 14], [15, 16], [23, 24], [25, 26], [27, 28], [29, 30], [31, 32], [7, 8]]) px[f] = { ...px[n], v: 0.3 };
  return px;
}

/** Run a set: each rep goes from standing down to `bottom` and back. view 'side' bottoms are knee angles, 'front' are
 *  depths (0 standing, 1 = the demo's full squat). lose(value) → true drops that frame (joints lost). */
function runSet(bottoms, { view = 'side', ex = exFor('gobletSquat'), P = null, lose = null } = {}) {
  const eng = new RepEngine(ex, view, P), fps = 30, events = [];
  let t = 0;
  const pose = x => view === 'side' ? sidePose(x) : frontSquatLandmarks(x);
  const feed = x => {
    if (lose?.(x)) { eng.gap(t); t += 1000 / fps; return; }
    const m = { ...ex.metrics(pose(x), eng.view, eng.lockedSide()), unsure: false };
    events.push(...eng.update(m, t)); t += 1000 / fps;
  };
  const top = view === 'side' ? 178 : 0;
  for (let i = 0; i < 30; i++) feed(top); // set up, standing still
  for (const b of bottoms) {
    for (let f = 0; f <= 45; f++) feed(top + (b - top) * (f / 45));      // 1.5 s down
    for (let f = 0; f < 6; f++) feed(b);                                 // pause at the bottom
    for (let f = 0; f <= 30; f++) feed(b + (top - b) * (f / 30));        // 1 s up
    for (let f = 0; f < 15; f++) feed(top);                              // stand
  }
  return { eng, events, notDeep: events.filter(e => e.notDeep), reps: events.filter(e => e.type === 'rep') };
}

// The pose builder makes the knee angle it was asked for.
{ const px = sidePose(90); check('synthetic side pose: knee 90° included', Math.abs(angle(px[23], px[25], px[27]) - 90) < 0.5, Math.round(angle(px[23], px[25], px[27])) + '°'); }
check('thigh angle: hip level with knee = 0°, above > 0, below < 0',
  thighDeg({ x: 0, y: 100 }, { x: 100, y: 100 }) === 0 && thighDeg({ x: 0, y: 0 }, { x: 100, y: 100 }) > 40 && thighDeg({ x: 0, y: 150 }, { x: 100, y: 100 }) < 0);

// Which exercises the rule applies to.
check('rule applies: goblet squat, back squat, bodyweight squat, the bare squat pattern',
  ['gobletSquat', 'squat', 'xBodyweightSquat', 'frontSquat'].every(id => depthApplies(exFor(id))) && depthApplies(EXERCISES.squat));
check('rule does not apply: sit to stand, decline squat (rehab), jump squat, lunge, RDL',
  !depthApplies(exFor('sitToStand')) && !depthApplies(exFor('declineSquat')) && !depthApplies(exFor('jumpSquat')) && !depthApplies(EXERCISES.lunge) && !depthApplies(EXERCISES.rdl));
check('a rehab plan turns the rule off; a set range keeps the lifter\'s own line', !depthApplies(exFor('gobletSquat'), { noDepthRule: true }) && depthLine({ depthLine: 110 }) === 110 && depthLine(null) === 90);

// Side-on: the phone data (rom 71–80 from a ~175° top = knees at about 95–104°) is no longer counted.
{
  const r = runSet([110, 100, 95]);
  check('side: shallow reps (knee 110°, 100°, 95°) are not counted', r.eng.reps === 0, `reps ${r.eng.reps}`);
  check('side: each shallow rep says "Not counted" (3 times)', r.notDeep.length === 3 && r.notDeep.every(e => e.faults[0] === NOT_DEEP), `${r.notDeep.length}`);
  check('side: the not-counted event carries the depth reached', r.notDeep.every(e => e.depth && e.depth.knee > 90 && e.depth.pct < 100));
}
{
  const r = runSet([90, 88]);
  check('side: about parallel (knee 90°, 88°) counts', r.eng.reps === 2 && !r.notDeep.length, `reps ${r.eng.reps}`);
  check('side: a counted rep at depth is judged (not "unsure")', r.reps.every(e => !e.unsure && e.depth?.reached));
}
{
  const r = runSet([60, 45]);
  const px = sidePose(45);
  check('side: deep (knee 60°, 45°: hip below the knee) counts', r.eng.reps === 2 && !r.notDeep.length, `reps ${r.eng.reps}, hip ${Math.round(px[23].y)} vs knee ${Math.round(px[25].y)}`);
  check('side: the deep pose really has the hip below the knee', px[23].y > px[25].y);
}
{
  const r = runSet([110, 60, 100, 85, 120, 50]);
  check('side: mixed set counts only the deep ones (3 of 6)', r.eng.reps === 3 && r.notDeep.length === 3, `reps ${r.eng.reps}, not counted ${r.notDeep.length}`);
}
// The rep QK took deeper on purpose: the joints vanish at the bottom (hips behind the thighs and the dumbbell).
{
  const r = runSet([55, 50], { lose: k => k < 105 });
  check('side: deep rep with the joints lost at the bottom is still counted (not "too short")', r.eng.reps === 2 && !r.notDeep.length && !r.events.some(e => e.faults?.[0]?.id === 'shallow'), `reps ${r.eng.reps}`);
  check('side: …counted but marked "couldn\'t see clearly, not judged"', r.reps.every(e => e.unsure && e.depth?.unseen));
}
{ // lost for long enough that the old code disarmed the counter (10 frames) still counts once the lifter stands up
  const r = runSet([40], { lose: k => k < 120 });
  check('side: a long loss at the bottom of one deep rep still counts it', r.eng.reps === 1, `reps ${r.eng.reps}`);
  check('side: engine reports a rep in progress while the body is lost (caller doesn\'t restart the set)', (() => { const e = new RepEngine(exFor('gobletSquat'), 'side'); let t = 0; for (let i = 0; i < 30; i++) e.update({ ...exFor('gobletSquat').metrics(sidePose(178), 'side'), unsure: false }, t += 33); for (let k = 178; k > 100; k -= 3) e.update({ ...exFor('gobletSquat').metrics(sidePose(k), 'side', e.lockedSide()), unsure: false }, t += 33); e.gap(t); return e.midRep(); })());
}

// Facing the camera: depth from how far the hips drop towards the knees.
{
  const shallow = runSet([0.4, 0.55], { view: 'front' }), deep = runSet([0.9, 1.05], { view: 'front' });
  check('front: shallow reps (hips well above the knees) are not counted', shallow.eng.reps === 0 && shallow.notDeep.length === 2, `reps ${shallow.eng.reps}, not counted ${shallow.notDeep.length}`);
  check('front: thigh about parallel and deeper counts', deep.eng.reps === 2 && !deep.notDeep.length, `reps ${deep.eng.reps}`);
  const d = depthOf({ thighRise: 0.2 }, 'front', { thighRise: 1.05 });
  check('front: depth read from the hip drop (ratio) against the standing thigh', d.known && d.reached && d.ratio < DEPTH.frontRatio);
  check('front: no hips or knees seen → depth unknown (counted, not judged)', !depthOf({}, 'front', null).known);
}

// Limited range: a rehab plan or the lifter's own range keeps their line.
{
  const r = runSet([110, 105], { P: { depthLine: 112 } });
  check('own range (line 112°): reps to 110° and 105° count', r.eng.reps === 2, `reps ${r.eng.reps}`);
  const r2 = runSet([110], { P: { noDepthRule: true } });
  check('rehab plan (rule off): a rep to 110° counts as before', r2.eng.reps === 1, `reps ${r2.eng.reps}`);
  const r3 = runSet([110], { ex: exFor('sitToStand') });
  check('sit to stand (rehab exercise) is not held to 90°', r3.eng.reps === 1 && !r3.notDeep.length, `reps ${r3.eng.reps}`);
}
{ // body map: someone whose deepest comfortable squat is 104° is held to their own range, not 90°
  const P = personalFor('squat', { ok: true, kneeMin: 104, kneeStraight: 178, femurTorso: 0.9, leanAtDepth: 40, hipStraight: 178, elbowStraight: 178 });
  check('body map: deepest squat 104° → own line about 109°', P?.depthLine === 109, JSON.stringify(P?.depthLine));
  const P2 = personalFor('squat', { ok: true, kneeMin: 70, kneeStraight: 178, femurTorso: 0.9, leanAtDepth: 40, hipStraight: 178, elbowStraight: 178 });
  check('body map: someone who squats deep keeps the 90° line', P2?.depthLine == null && depthLine(P2) === 90);
}

// Screen words.
check('meter text: angle "about", aim 90°', /about 104° · aim 90°/.test(meterText({ known: true, knee: 104, pct: 60 }, 'side')) && meterText({ known: true, reached: true }, 'side') === 'Depth reached');
check('"Not counted: go down to about thigh-parallel" is the wording', /Not counted/.test(NOT_DEEP.cue) && /thigh-parallel/.test(NOT_DEEP.cue));
{ // the meter is created under the rep line and fills to the depth reached
  const made = []; const el = () => ({ id: '', className: '', hidden: false, style: {}, innerHTML: '', classList: { toggle() {} }, querySelector(q) { return (this.kids ||= { i: { style: {} }, '.depth-txt': { textContent: '' } })[q]; }, insertAdjacentElement(_w, x) { made.push(x); } });
  const host = el(), doc = { els: { repLine: host }, getElementById(id) { return this.els[id] || null; }, createElement() { const x = el(); return x; } };
  showDepthMeter(doc, { known: true, knee: 104, pct: 60 }, 'side', 90);
  check('depth meter: created after the rep line', made.length === 1 && made[0].id === 'depthMeter');
  doc.els.depthMeter = made[0];
  showDepthMeter(doc, { known: true, knee: 104, pct: 60 }, 'side', 90);
  check('depth meter: bar at 60%, text says the angle', made[0].querySelector('i').style.width === '60%' && /104°/.test(made[0].querySelector('.depth-txt').textContent));
}

if (fails) { console.log(`\n${fails} FAILED`); process.exit(1); }
console.log('\nALL PASS');
