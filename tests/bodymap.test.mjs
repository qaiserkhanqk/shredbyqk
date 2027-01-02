// "Map my body": checks the calibration measures a simulated person correctly, and that the
// personal thresholds change the verdict for bodies the textbook numbers would misjudge.
// Run: node tests/bodymap.test.mjs
import { BodyMapDemo, BODYMAP_SECS, squatPose, AVG_BODY } from '../js/demo.js';
import { analyseBodyMap, personalFor, explainBodyMap, fitLines, mergeBodyMap } from '../js/bodymap.js';
import { EXERCISES, RepEngine } from '../js/exercises.js';
import { Smoother, bestSide } from '../js/angles.js';

let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? '  — ' + detail : ''}`); if (!ok) fails++; };

// 1. Calibration on a long-thigh, tight-ankle lifter whose knees drift in.
const demo = new BodyMapDemo(), frames = [];
for (let t = 0; t <= BODYMAP_SECS * 1000; t += 1000 / 30) frames.push({ t, px: demo.frame(t) });
const b = analyseBodyMap(frames);
console.log(b);
check('body map succeeds', b.ok, b.issues.join(' '));
check('measures long thighs (femur/torso > 1)', b.femurTorso > 1.0, b.femurTorso);
check('finds 3 squats side-on', b.reps === 3, b.reps);
check('measures limited depth (knee ~ 116° at bottom)', Math.abs(b.kneeMin - 116) <= 4, b.kneeMin);
check('measures tight ankles (shin ~ 22°) and heel rise', Math.abs(b.shinAtDepth - 22) <= 3 && b.heelRise > 0.2, `${b.shinAtDepth}°, heel ${b.heelRise}`);
check('measures elbows that don\'t fully straighten (~168°)', Math.abs(b.elbowStraight - 168) <= 3, b.elbowStraight);
check('measures overhead reach (~150°)', Math.abs(b.shoulderFlex - 150) <= 5, b.shoulderFlex);
check('measures tight hamstrings in the hinge (~98°)', Math.abs(b.hingeMin - 98) <= 4, b.hingeMin);
check('measures toe rise for calf raises', b.calfLift > 0.3, b.calfLift);
check('measures shoulder abduction facing the camera', b.shoulderAbd > 140, b.shoulderAbd);
check('front view: knee width standing and at the bottom', b.kneeRatioStand > 0.9 && b.kneeRatioBottom < b.kneeRatioStand, `${b.kneeRatioStand} → ${b.kneeRatioBottom}`);
const P = personalFor('squat', b);
console.log(P);
check('lean allowance raised for their proportions', P.sqLean > 50, P.sqLean);
check('depth judged against their range', P.sqDepth === b.kneeMin + 10 || P.sqDepth === 105, P.sqDepth);
check('flags tight ankles', P.tightAnkles);
const ex = explainBodyMap(b);
ex.forEach(x => console.log(`  • ${x.title}: ${x.detail}`));
check('explains in plain words, with fixes', ex.some(x => /Long thighs/.test(x.title)) && ex.some(x => x.fix));
check('a 98° hinge is reported as tight hamstrings', ex.some(x => x.title === 'Tight hamstrings'));

// 2. Same squat, two verdicts: a set by a long-thigh lifter who leans 54° at the bottom.
function runSet(Pers, body, leanDeg) {
  const exd = EXERCISES.squat, eng = new RepEngine(exd, 'side', Pers), sm = new Smoother(0.55); const faults = new Set();
  for (let rep = 0; rep < 4; rep++) for (let f = 0; f < 120; f++) {
    const d = Math.sin(Math.PI * f / 110) ** 2 * (f < 110 ? 1 : 0);
    const px = toPx(squatPose(d, false, 0, { ...body, leanDeg }));
    const raw = exd.metrics(px, 'side'), m = { ...raw };
    for (const k of ['knee', 'hip', 'torsoLean', 'heelLift']) if (raw[k] != null) m[k] = sm.push(k, raw[k]);
    for (const ev of eng.update(m, (rep * 120 + f) * 33)) ev.faults.forEach(x => faults.add(x.id));
  }
  last = eng.reps; return [...faults];
}
let last = 0;
function toPx(Q) {
  const c = p => ({ x: p.x, y: p.y, v: 1 }), px = Array.from({ length: 33 }, () => ({ ...c(Q.H), v: 0.1 }));
  px[0] = c(Q.head); px[7] = c(Q.head); px[11] = c(Q.S); px[13] = c(Q.elbow); px[15] = c(Q.hand);
  px[23] = c(Q.H); px[25] = c(Q.K); px[27] = c(Q.A); px[29] = c(Q.heel); px[31] = c(Q.toe);
  for (const [n, f] of [[11, 12], [13, 14], [15, 16], [23, 24], [25, 26], [27, 28], [29, 30], [31, 32], [7, 8]]) px[f] = { ...px[n], v: 0.3 };
  return px;
}
const LONG = { foot: 62, shin: 124, thigh: 150, torso: 138, shinDeg: 22, thighDeg: 42 };
const generic = runSet(null, LONG, 54), genericReps = last, personal = runSet(P, LONG, 54), personalReps = last;
console.log({ generic, personal });
check('textbook thresholds: this lifter\'s best squat never even counts as a rep', genericReps === 0, `${genericReps} reps`);
check('their body map counts every rep', personalReps === 4, `${personalReps} reps`);
check('their body map accepts the same squat', !personal.includes('sq_chest') && !personal.includes('sq_depth'), personal.join(','));
const worse = runSet(P, { ...LONG, thighDeg: 26 }, 54);
// Since 2026-12-10 a squat short of their own range isn't counted at all (js/squatdepth.js), and says so.
check('…but still cues them when they cut depth short of THEIR range', worse.includes('sq_depth') || worse.includes('not_deep'), worse.join(','));
const leaning = runSet(P, LONG, 66);
check('…and still cues them when they lean past THEIR limit', leaning.includes('sq_chest'), leaning.join(','));
const avg = runSet(null, AVG_BODY, 38);
check('an average lifter squatting well gets no cues with defaults', avg.length === 0, avg.join(','));

// 3. Every movement, not just squats: same reps, textbook vs their body map (metric streams).
function stream(pattern, libEx, Pers, seq, extra = {}) {
  const eng = new RepEngine(libEx, libEx.view === 'either' ? 'side' : libEx.view, Pers); const faults = new Set(); let t = 0;
  for (const [from, to] of seq) for (let i = 0; i <= 60; i++) {
    const v = from + (to - from) * (0.5 - 0.5 * Math.cos(Math.PI * i / 60));
    for (const ev of eng.update({ [libEx.primary]: v, knee: 170, hip: 170, elbow: 170, torsoLean: 5, ...extra, [libEx.primary]: v }, t += 33)) ev.faults.forEach(f => faults.add(f.id));
  }
  return { reps: eng.reps, faults: [...faults] };
}
// A lifter holds the start position for a moment before the first rep (counting starts after that).
const reps = (top, bottom, n = 3) => [[top, top], ...Array.from({ length: n }, () => [[top, bottom], [bottom, top]]).flat(), [top, top]];
// RDL, tight hamstrings: hinges to 112°. Textbook never asks for depth; deeper hinge cue only exists with a body map.
const rdlP = personalFor('rdl', b), rdlShallow = stream('rdl', EXERCISES.rdl, rdlP, reps(175, 124));
check('RDL: a hinge short of THEIR range (124° vs their 98°) is counted and cued "hips back"', rdlShallow.reps === 3 && rdlShallow.faults.includes('rdl_short'), JSON.stringify(rdlShallow));
const rdlGood = stream('rdl', EXERCISES.rdl, rdlP, reps(175, 112));
check('RDL: hinging to their range is clean', rdlGood.reps === 3 && !rdlGood.faults.length, JSON.stringify(rdlGood));
check('RDL: textbook limits would not count the 124° hinge at all', stream('rdl', EXERCISES.rdl, null, reps(175, 124)).reps === 0);
// Bench, short arms: bar reaches the chest at 110° of elbow bend.
const bpP = personalFor('bench', b);
// torsoLean 85: lying on the bench (a bench press done standing is never counted, see below).
check('bench: short arms → textbook limits never count their full reps', stream('bench', EXERCISES.bench, null, reps(175, 110), { feetUp: false, knee: 90, torsoLean: 85 }).reps === 0);
const bpMe = stream('bench', EXERCISES.bench, bpP, reps(175, 110), { feetUp: false, knee: 90, torsoLean: 85 });
check('bench: their body map counts them, clean', bpMe.reps === 3 && !bpMe.faults.length, JSON.stringify(bpMe));
check('bench: the same arm movement done standing up counts no reps (found on a real phone: 45 reps for 10)', stream('bench', EXERCISES.bench, bpP, reps(175, 110), { feetUp: false, knee: 90, torsoLean: 5 }).reps === 0);
// Overhead press, elbows that only straighten to 158°.
const stiff = { ...b, elbowStraight: 158 }, prP = personalFor('press', stiff);
const prText = stream('press', EXERCISES.press, null, reps(156, 80), { wristDiff: 0 }), prMe = stream('press', EXERCISES.press, prP, reps(156, 80), { wristDiff: 0 });
check('press: textbook says "lock out" to someone whose elbows can\'t straighten further', prText.faults.includes('pr_lockout'), JSON.stringify(prText));
check('press: their body map accepts their full lockout', prMe.reps === 3 && !prMe.faults.includes('pr_lockout'), JSON.stringify(prMe));
check('press: still cued if they stop well short of THEIR lockout', stream('press', EXERCISES.press, prP, reps(144, 80), { wristDiff: 0 }).faults.includes('pr_lockout'));
// Every camera pattern has a personal profile (except fly and crunch, where nothing measured changes what's correct).
const pats = [...new Set(Object.values(EXERCISES).map((_, i) => Object.keys(EXERCISES)[i]))];
const none = pats.filter(k => !personalFor(k, b));
check('every pattern gets personal limits except fly and crunch', none.sort().join() === 'fly,torsoCurl', none.join());
check('setup sheet explains what changed, in words', fitLines('rdl', b).some(l => /hamstrings/.test(l)) && fitLines('press', b).some(l => /overhead reach/.test(l)));

// 1 Jan 2027: a tracker that is losing the person can draw them upside down (shoulders below hips, legs still standing). Saved joint points of 53 side-on gym
// films, one person each, have 58 such groups of pictures. The hinge was then saved as 3 degrees, and every deadlift was told "go lower".
const upside = px => px.map((p, i) => (i < 23 ? { ...p, y: 2 * (px[23].y + px[24].y) / 2 - p.y } : p));
const scan = (B, flip) => { const d = new BodyMapDemo(B), f = []; for (let t = 0; t <= BODYMAP_SECS * 1000; t += 1000 / 30) { const px = d.frame(t).map(p => ({ ...p })); f.push({ t, px: flip(t / 1000) ? upside(px) : px }); } return analyseBodyMap(f); };
const body = (await import('../js/demo.js')).DEMO_BODY, during = (...w) => t => w.some(([x, y]) => t >= x && t < y), never = () => false;
const plain = scan(body, never), still = scan(body, during([1, 1.4])), one = scan(body, during([23.5, 23.9])), both = scan(body, during([23.5, 23.9], [27.5, 27.9]));
check('upside down while standing: the hinge is the real one', still.ok && still.hingeMin === plain.hingeMin, `${plain.hingeMin} → ${still.hingeMin}`);
check('upside down in one hinge: the other one is used', one.ok && Math.abs(one.hingeMin - plain.hingeMin) <= 1, `${plain.hingeMin} → ${one.hingeMin}`);
check('upside down in both hinges: not measured, never a made-up number', both.ok && both.hingeMin == null, both.hingeMin);
const dl = personalFor('rdl', both); check('not measured: deadlift and leg raise keep the normal limits', dl.hingeDepth === undefined && dl.downT === undefined && personalFor('legRaise', both).legRaise === undefined && !explainBodyMap(both).some(x => /amstring/.test(x.title)), JSON.stringify(dl));
const bendy = scan({ ...body, hingeDeg: 118 }, never); check('a very supple person is still measured', bendy.hingeMin >= 30 && bendy.hingeMin < 50, bendy.hingeMin);
const saved = { ...plain, hingeMin: 3 }; check('an impossible hinge saved earlier sets nothing either', personalFor('rdl', saved).hingeDepth === undefined && personalFor('legRaise', saved).legRaise === undefined && !explainBodyMap(saved).some(x => /amstring/.test(x.title)) && !fitLines('rdl', saved).some(l => /hamstring/.test(l)));
check('and a new scan does not carry it over', mergeBodyMap({ ...plain, hingeMin: undefined }, saved).hingeMin == null && mergeBodyMap({ ...plain, hingeMin: undefined }, plain).hingeMin === plain.hingeMin);
const sq = scan(body, during([7.5, 7.9], [11.5, 11.9])); check('upside down at the bottom of two squats: lean and ankles stay the real ones', sq.ok && Math.abs(sq.leanAtDepth - plain.leanAtDepth) <= 5 && Math.abs(sq.shinAtDepth - plain.shinAtDepth) <= 3 && Math.abs(sq.kneeMin - plain.kneeMin) <= 5, JSON.stringify([plain, sq].map(x => [x.reps, x.kneeMin, x.leanAtDepth, x.shinAtDepth])));
const leaned = (bad => { const d = new BodyMapDemo(body), f = []; for (let t = 0; t <= BODYMAP_SECS * 1000; t += 1000 / 30) { let px = d.frame(t).map(p => ({ ...p })); const s = t / 1000, h = px[24];
  if (s > 1 && s < 2.4) { const a = 42 * Math.PI / 180 * Math.sin(Math.PI * (s - 1) / 1.4), c = Math.cos(a), q = Math.sin(a), hy = h.y, hx = h.x; px = px.map((p, i) => (i < 23 ? { ...p, x: hx + (p.x - hx) * c - (p.y - hy) * q, y: hy + (p.x - hx) * q + (p.y - hy) * c } : p)); }
  f.push({ t, px: bad(s) ? upside(px) : px }); } return analyseBodyMap(f).hingeMin ?? null; });
check('both hinges spoiled and only a small lean left: not measured, not "tight hamstrings"', leaned(during([23.5, 23.9], [27.5, 27.9])) === null && Math.abs(leaned(never) - plain.hingeMin) <= 2, `${leaned(during([23.5, 23.9], [27.5, 27.9]))}, ${leaned(never)}`);
const kicked = scan(body, never), legs = (() => { const d = new BodyMapDemo(body), f = []; for (let t = 0; t <= BODYMAP_SECS * 1000; t += 1000 / 30) { const px = d.frame(t).map(p => ({ ...p })), s = t / 1000; if ((s >= 7.5 && s < 7.8) || (s >= 11.5 && s < 11.8)) for (const i of [27, 28, 29, 30, 31, 32]) px[i].y = px[i % 2 ? 25 : 26].y - 120; f.push({ t, px }); } return analyseBodyMap(f); })();
check('feet drawn above the knees: not a squat depth', legs.ok && Math.abs(legs.kneeMin - kicked.kneeMin) <= 5 && Math.abs(legs.shinAtDepth - kicked.shinAtDepth) <= 3, JSON.stringify([legs.kneeMin, legs.shinAtDepth]));

console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0);
