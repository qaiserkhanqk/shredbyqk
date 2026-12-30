// Live camera coaching and body checks: side-on views and side switching.
// An audit (2026-12-06) found checks that demanded joints on BOTH sides in a side-on view (the far side is hidden behind
// the body, so BlazePose gives it low confidence), and a rep engine that switched body side frame to frame. Each block
// below rebuilds one of those cases from synthetic BlazePose frames and checks the fixed behaviour.
// Run: node tests/live-camera.test.mjs
import { EXERCISES, RepEngine, needsLegs } from '../js/exercises.js';
import { OneEuro, jointVisibility, VIS_MIN, viewOf } from '../js/angles.js';
import { analyseGait, simulateWalker } from '../js/gait.js';
import { stanceProblem, analyse } from '../js/bodyscan.js';
import { standingInView } from '../js/lockon.js';
import { setupCheck } from '../js/accuracy.js';
import { analyseBodyMap } from '../js/bodymap.js';
import { BodyMapDemo, BODYMAP_SECS } from '../js/demo.js';

let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail !== '' ? '  — ' + detail : ''}`); if (!ok) fails++; };

// ---------- Synthetic poses ----------
const blank = () => Array.from({ length: 33 }, () => ({ x: 0, y: 0, v: 0.95 }));
let seed = 1; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; const setSeed = s => { seed = s; };
// Facing the camera; d = 0 standing .. 1 bottom of a squat. noiseV = per-joint visibility noise (makes sides swap).
function frontSquat(d, cx = 500, noiseV = 0.03) {
  const p = blank(), T = 200;
  const hipY = 500 + 220 * d, shY = hipY - T * (1 - 0.35 * d), knY = 700 + 10 * d, anY = 900;
  const set = (i, x, y) => { p[i].x = x; p[i].y = y; };
  set(0, cx, shY - 80); set(7, cx - 30, shY - 70); set(8, cx + 30, shY - 70);
  set(11, cx - 75, shY); set(12, cx + 75, shY);
  set(13, cx - 60, shY + 100); set(14, cx + 60, shY + 100); set(15, cx - 60, shY + 180); set(16, cx + 60, shY + 180);
  set(23, cx - 50, hipY); set(24, cx + 50, hipY); set(25, cx - 40, knY); set(26, cx + 40, knY);
  set(27, cx - 40, anY); set(28, cx + 40, anY); set(29, cx - 42, anY + 10); set(30, cx + 42, anY + 10); set(31, cx - 50, anY + 15); set(32, cx + 50, anY + 15);
  for (const q of p) q.v = Math.min(1, 0.95 + (rnd() - 0.5) * 2 * noiseV);
  return p;
}
// Side-on, facing +x, near side = left (odd indices). The far side is hidden: low visibility.
function sideSquat(d, cx = 500, farV = 0.35, nearV = 0.95) {
  const p = blank(), T = 200, thigh = 200, shin = 200;
  const kneeA = (175 - 100 * d) * Math.PI / 180;
  const an = { x: cx, y: 900 }, kn = { x: cx + shin * Math.sin(0.5 * d), y: 900 - shin * Math.cos(0.5 * d) };
  const shinAng = Math.atan2(kn.x - an.x, an.y - kn.y), thAng = shinAng - (Math.PI - kneeA);
  const hip = { x: kn.x + thigh * Math.sin(thAng), y: kn.y - thigh * Math.cos(thAng) };
  const lean = 40 * d * Math.PI / 180, sh = { x: hip.x + T * Math.sin(lean), y: hip.y - T * Math.cos(lean) };
  const set = (i, q, dx = 0) => { p[i].x = q.x + dx; p[i].y = q.y; };
  for (const [l, r, q] of [[11, 12, sh], [23, 24, hip], [25, 26, kn], [27, 28, an]]) { set(l, q, -3); set(r, q, 3); }
  set(13, { x: sh.x + 60, y: sh.y + 60 }); set(14, { x: sh.x + 63, y: sh.y + 60 }); set(15, { x: sh.x + 120, y: sh.y + 40 }); set(16, { x: sh.x + 123, y: sh.y + 40 });
  set(7, { x: sh.x + 10, y: sh.y - 70 }); set(8, { x: sh.x + 13, y: sh.y - 70 }); set(0, { x: sh.x + 25, y: sh.y - 80 });
  set(29, { x: an.x - 20, y: 910 }); set(30, { x: an.x - 17, y: 910 }); set(31, { x: an.x + 50, y: 912 }); set(32, { x: an.x + 53, y: 912 });
  for (let i = 0; i < 33; i++) p[i].v = i === 0 ? 0.95 : (i % 2 ? nearV : farV);
  return p;
}
function curlPose(d, noise) {
  const p = frontSquat(0, 500, noise), a = (170 - 130 * d) * Math.PI / 180;
  for (const [s, e, w, sg] of [[11, 13, 15, -1], [12, 14, 16, 1]]) { p[e].x = p[s].x; p[e].y = p[s].y + 110; p[w].x = p[e].x + sg * 5; p[w].y = p[e].y + 100 * Math.cos(Math.PI - a); }
  return p;
}
function raisePose(d, noise) {
  const p = frontSquat(0, 500, noise), ab = (10 + 80 * d) * Math.PI / 180;
  for (const [s, e, w, sg] of [[11, 13, 15, -1], [12, 14, 16, 1]]) { p[e].x = p[s].x + sg * 110 * Math.sin(ab); p[e].y = p[s].y + 110 * Math.cos(ab); p[w].x = p[s].x + sg * 200 * Math.sin(ab); p[w].y = p[s].y + 200 * Math.cos(ab); }
  return p;
}

// The same per-frame pipeline as js/app.js formFrame: metrics -> One Euro smoothing -> visibility gate -> engine.
function runSet(key, gen, view, { reps = 5, opts, settle = 30, hold = 15, down = 30, pose = d => gen(d) } = {}) {
  const ex = EXERCISES[key], eng = new RepEngine(ex, view, null, opts), sm = new OneEuro(); let t = 0; const evs = [];
  const frame = d => {
    const px = pose(d), raw = ex.metrics(px, eng.view), m = { ...raw };
    for (const k of ['knee', 'hip', 'elbow', 'torsoLean', 'heelLift']) if (raw[k] != null) m[k] = sm.push(k, raw[k], t);
    m.unsure = jointVisibility(px, ex.primary, eng.view) < VIS_MIN;
    for (const e of eng.update(m, t)) evs.push(e); t += 33.3;
  };
  for (let i = 0; i < settle; i++) frame(0);
  for (let r = 0; r < reps; r++) { for (let i = 0; i < down; i++) frame(i / (down - 1)); for (let i = 0; i < down; i++) frame(1 - i / (down - 1)); for (let i = 0; i < hold; i++) frame(0); }
  const ids = evs.flatMap(e => (e.faults || []).map(f => f.id));
  return { eng, evs, ids, reps: eng.reps };
}

// ---------- A1. Side switching facing the camera ----------
{
  setSeed(7); const sq = runSet('squat', d => frontSquat(d, 500, 0.03), 'front');
  check('A1 front squat, sides swapping on visibility noise: 5 reps, no "feet planted" cue on a still stance', sq.reps === 5 && !sq.ids.includes('sq_feet'), `reps ${sq.reps}, cues ${[...new Set(sq.ids)]}`);
  setSeed(11); const cu = runSet('curl', d => curlPose(d, 0.03), 'front');
  check('A1 front curl, body still: no "body still" cue', cu.reps === 5 && !cu.ids.includes('cu_body'), `reps ${cu.reps}, tally ${JSON.stringify(cu.eng.faultTally)}`);
  setSeed(11); const ra = runSet('raise', d => raisePose(d, 0.03), 'front');
  check('A1 front lateral raise, body still: no "body still" cue', ra.reps === 5 && !ra.ids.includes('raise_body'), `reps ${ra.reps}, tally ${JSON.stringify(ra.eng.faultTally)}`);
  // Real sway is still caught facing the camera: the whole body (both hips) drifts sideways during the curl.
  setSeed(11); const sway = runSet('curl', null, 'front', { pose: d => { const p = curlPose(d, 0.03); for (const q of p) q.x += 70 * d; return p; } });
  check('A1 front curl with the whole body swaying sideways: "body still" is still cued', sway.ids.includes('cu_body'), JSON.stringify(sway.eng.faultTally));
  // Side lock with hysteresis: a few frames where the far side looks better don't switch sides; a lasting change does.
  const ex = EXERCISES.squat, eng = new RepEngine(ex, 'side'); let t = 0;
  const feed = (farV, nearV) => { const px = sideSquat(0, 500, farV, nearV); eng.update({ ...ex.metrics(px, 'side'), unsure: false }, t += 33); };
  for (let i = 0; i < 20; i++) feed(0.35, 0.95);
  const s0 = eng.side;
  for (let i = 0; i < 5; i++) feed(0.97, 0.6);
  const s1 = eng.side;
  for (let i = 0; i < 15; i++) feed(0.97, 0.6);
  check('A1 side picked once at the start, kept through a 5-frame visibility blip, switched after a lasting change', s0 === 'left' && s1 === 'left' && eng.side === 'right', `${s0} -> ${s1} -> ${eng.side}`);
}

// ---------- A2. Each exercise's own minimum range ----------
{
  const run = (key, prim, lo, hi, extra = () => ({})) => {
    const ex = EXERCISES[key], e = new RepEngine(ex, 'side'); let t = 0;
    const f = v => { e.update({ [prim]: v, unsure: false, ...extra(v) }, t); t += 33.3; };
    for (let i = 0; i < 30; i++) f(hi);
    for (let r = 0; r < 5; r++) { for (let i = 0; i < 30; i++) f(hi + (lo - hi) * i / 29); for (let i = 0; i < 20; i++) f(lo); for (let i = 0; i < 30; i++) f(lo + (hi - lo) * i / 29); for (let i = 0; i < 20; i++) f(hi); }
    return e.reps;
  };
  const calf = lift => run('calf', 'heelDrop', 100 - lift * 60, 100, v => ({ lift: (100 - v) / 60 }));
  check('A2 calf raise to the height its own cue calls full (lift 0.35): 5 reps', calf(0.35) === 5, calf(0.35));
  check('A2 calf raise, higher (lift 0.45): 5 reps', calf(0.45) === 5, calf(0.45));
  check('A2 calf raise, a small wobble (lift 0.15, never past the bottom line): 0 reps', calf(0.15) === 0, calf(0.15));
  const cr = top => run('torsoCurl', 'torsoAngle', top, 88);
  check('A2 crunch to the angle its own cue calls enough (68°): 5 reps', cr(68) === 5, cr(68));
  check('A2 crunch, deeper (62°): 5 reps', cr(62) === 5, cr(62));
  check('A2 squat still needs a real range (jitter 150↔165 not counted)', run('squat', 'knee', 112, 120) === 0);
  // Calf raise visibility is judged on the feet, not on hidden elbows and wrists.
  const px = sideSquat(0); for (const i of [13, 14, 15, 16]) px[i].v = 0.1;
  check('A2 calf raise visibility gate uses heel, toes and ankle (arms out of view: still clear)', jointVisibility(px, 'heelDrop', 'side') >= VIS_MIN, jointVisibility(px, 'heelDrop', 'side'));
  const px2 = sideSquat(0); px2[29].v = 0.2;
  check('A2 calf raise: heel hidden makes the rep unsure', jointVisibility(px2, 'heelDrop', 'side') < VIS_MIN);
}

// ---------- A3. Split squat / lunge knee choice ----------
{
  // Bulgarian split squat side-on facing +x. Near (left) leg = rear foot on the bench; far (right) leg = front leg.
  function bss(d, farAnkleV) {
    const p = blank(); const hip = { x: 500, y: 450 + 150 * d };
    const set = (i, x, y, v = 0.95) => { p[i].x = x; p[i].y = y; p[i].v = v; };
    set(0, 545, hip.y - 280); set(11, 520, hip.y - 200); set(12, 523, hip.y - 200); set(13, 540, hip.y - 120); set(14, 543, hip.y - 120); set(15, 545, hip.y - 40); set(16, 548, hip.y - 40);
    set(7, 530, hip.y - 270); set(8, 533, hip.y - 270);
    set(23, hip.x, hip.y); set(24, hip.x + 3, hip.y, 0.5);
    set(25, hip.x - 40 - 40 * d, hip.y + 190 - 20 * d); set(27, 250, 650); set(29, 240, 640); set(31, 220, 660);
    const kn = { x: 560 + 110 * d, y: 675 + 40 * d }; set(26, kn.x, kn.y, 0.5); set(28, 620, 900, farAnkleV); set(30, 600, 910, farAnkleV); set(32, 680, 912, farAnkleV);
    return p;
  }
  for (const fav of [0.6, 0.3]) {
    const ex = { ...EXERCISES.lunge, name: 'Bulgarian Split Squat' }, e = new RepEngine(ex, 'side'); let t = 0;
    const f = d => { e.update({ ...ex.metrics(bss(d, fav), 'side'), unsure: false }, t); t += 33.3; };
    for (let i = 0; i < 30; i++) f(0);
    for (let r = 0; r < 5; r++) { for (let i = 0; i < 30; i++) f(i / 29); for (let i = 0; i < 30; i++) f(1 - i / 29); for (let i = 0; i < 15; i++) f(0); }
    check(`A3 Bulgarian split squat, front (far) ankle visibility ${fav}: 5 reps, judged on the front knee`, e.reps === 5, `${e.reps} reps`);
  }
  // Plain lunge side-on: the far knee is hidden and its guessed position is bent; the near knee is the real one.
  const lp = sideSquat(0, 500, 0.2); lp[26].x = lp[24].x + 150; lp[26].y = lp[24].y + 40; // hidden knee, guessed bent
  const m = EXERCISES.lunge.metrics(lp, 'side');
  check('A3 plain lunge: a hidden knee (v 0.2) is ignored, the visible knee is measured', m.knee > 160, Math.round(m.knee));
}

// ---------- A4. Arming with borderline visibility ----------
{
  // Side-on squat with the near side at visibility 0.45: every frame is "unsure". Reps still count (not judged).
  const r = runSet('squat', d => sideSquat(d, 500, 0.3, 0.45), 'side');
  check('A4 borderline visibility: the counter still starts and counts reps (not judged)', r.reps === 5 && r.eng.unsureReps === 5, `reps ${r.reps}, unsure ${r.eng.unsureReps}`);
}

// ---------- A5. View re-decided when the set starts ----------
{
  // The first frame faced the camera (engine built with 'front'), then the lifter turned side-on and stood still.
  const without = runSet('squat', d => sideSquat(d), 'front');
  const withAuto = runSet('squat', d => sideSquat(d), 'front', { opts: { autoView: true } });
  check('A5 without autoView a side-on squat stays judged as front view (old behaviour kept)', without.eng.view === 'front');
  check('A5 autoView: view re-decided from the ready frames (side), 5 reps, no front-view cues', withAuto.eng.view === 'side' && withAuto.reps === 5 && !withAuto.ids.includes('sq_shift'), `view ${withAuto.eng.view}, reps ${withAuto.reps}, cues ${[...new Set(withAuto.ids)]}`);
  const fixed = new RepEngine(EXERCISES.press, 'front', null, { autoView: true });
  check('A5 autoView leaves fixed-view exercises alone', fixed.autoView === false);
  setSeed(3); const frontAuto = runSet('squat', d => frontSquat(d, 500, 0.03), 'front', { opts: { autoView: true } });
  check('A5 autoView facing the camera keeps the front view', frontAuto.eng.view === 'front' && frontAuto.reps === 5, `${frontAuto.eng.view} ${frontAuto.reps}`);
}

// ---------- B. Gait ----------
{
  for (const fv of [0.35, 0.25, 0.1]) {
    const frames = Array.from({ length: 240 }, (_, i) => ({ t: i / 30 * 1000, px: simulateWalker(i / 30, { farVis: fv }) }));
    const r = analyseGait(frames, { mode: 'walk' });
    check(`B gait side-on, far leg visibility ${fv}: analysed on the near leg`, r.ok && r.legs === 'L' && Math.abs(r.cadence - 109) < 6, r.ok ? `${r.legs} ${Math.round(r.cadence)}` : r.reason);
  }
  // Front view: a level pelvis with a 3-frame tracking glitch. Then a real, repeated 7° drop on one side.
  const frontWalk = (glitch, drop) => Array.from({ length: 240 }, (_, i) => {
    const p = frontSquat(0, 500, 0), t = i / 30, ph = (t / 1.1) % 1;
    const tiltDeg = (drop && ph > 0.1 && ph < 0.4 ? drop : 0) + (glitch && i >= 100 && i < 103 ? 25 : 0);
    p[24].y = p[23].y + 100 * Math.tan(tiltDeg * Math.PI / 180);
    const step = Math.sin(2 * Math.PI * t / 1.1) * 25; p[27].y += step; p[28].y -= step; p[29].y += step; p[30].y -= step; p[31].y += step; p[32].y -= step;
    return { t: t * 1000, px: p };
  });
  const g = analyseGait(frontWalk(true, 0), { mode: 'walk' });
  check('B front-view gait: a brief tracking glitch is not reported as hip drop', g.ok && g.view === 'front' && !g.findings.some(f => /Hip drop/.test(f.title)), g.ok ? g.metrics[0].value : g.reason);
  const d = analyseGait(frontWalk(false, 7), { mode: 'walk' });
  check('B front-view gait: a repeated 7° drop on every step is still found', d.ok && d.findings.some(f => /Hip drop/.test(f.title)), d.ok ? d.metrics[0].value : d.reason);
  // 30 Dec 2026 (fault R3): a very large drop also says to film again and see a physio; a 7° drop does not.
  const why = r => r.findings.find(f => /Hip drop/.test(f.title))?.why || '', big = analyseGait(frontWalk(false, 20), { mode: 'walk' });
  check('B front-view gait: a very large drop asks for a second film and a physio, a small one does not', big.ok && /see a physio/.test(why(big)) && !/physio/.test(why(d)), big.ok ? big.metrics[0].value : big.reason);
}

// ---------- C. Posture scan ----------
{
  for (const fv of [0.3, 0.45]) check(`C side photo, far side visibility ${fv}: accepted`, stanceProblem(sideSquat(0, 500, fv), 'side') === null, stanceProblem(sideSquat(0, 500, fv), 'side'));
  const bentFar = sideSquat(0, 500, 0.3); bentFar[26].x += 120; bentFar[16].y = bentFar[12].y - 50; // far knee/arm guessed badly
  check('C side photo: the hidden knee and arm are not read', stanceProblem(bentFar, 'side') === null, stanceProblem(bentFar, 'side'));
  const bentNear = sideSquat(0.35, 500, 0.3);
  check('C side photo: a bent near knee is still refused', /knees/.test(stanceProblem(bentNear, 'side') || ''), stanceProblem(bentNear, 'side'));
  const hidden = sideSquat(0, 500, 0.3); hidden[25].v = 0.3; hidden[27].v = 0.3;
  check('C side photo with the near leg hidden: asks to step back', /whole body/.test(stanceProblem(hidden, 'side') || ''));
  check('C front photo still checks both sides', /whole body/.test(stanceProblem(sideSquat(0, 500, 0.3), 'front') || ''));
  const head = deg => { const px = sideSquat(0, 500, 0.9), sh = px[11]; px[7].x = sh.x + 70 * Math.tan(deg * Math.PI / 180); px[7].y = sh.y - 70; px[8].x = px[7].x; px[8].y = px[7].y; px[0].x = px[7].x + 15; px[0].y = px[7].y - 10; return analyse(px, 'side'); };
  const back = head(-25), fwd = head(30), upright = head(5);
  check('C head 25° BEHIND the shoulder: not reported as forward head', !back.findings.some(f => /Forward head/.test(f.title)), back.findings.map(f => f.title).join(', '));
  check('C head 30° ahead of the shoulder: forward head reported', fwd.findings.some(f => /Forward head/.test(f.title)), fwd.findings.map(f => f.title).join(', '));
  check('C upright head: nothing about the head', !upright.findings.some(f => /Forward head/.test(f.title)));
  // Facing the other way (-x): mirror the forward-head photo.
  const mir = (() => { const px = sideSquat(0, 500, 0.9).map(q => ({ ...q, x: 1000 - q.x })), sh = px[11]; px[7].x = sh.x - 70 * Math.tan(30 * Math.PI / 180); px[7].y = sh.y - 70; px[0].x = px[7].x - 15; px[0].y = px[7].y - 10; return analyse(px, 'side'); })();
  check('C facing the other way: forward head still found', mir.findings.some(f => /Forward head/.test(f.title)));
}

// ---------- D. Lock-on ----------
{
  for (const fv of [0.59, 0.4, 0.2]) check(`D side-on standing, far side visibility ${fv}: locks on`, standingInView(sideSquat(0, 500, fv), 1000, 1000).ok, JSON.stringify(standingInView(sideSquat(0, 500, fv), 1000, 1000)));
  const halfFront = frontSquat(0, 500, 0); halfFront[26].v = 0.3; halfFront[28].v = 0.3;
  check('D facing the camera with one leg hidden: still asks for the whole body', !standingInView(halfFront, 1000, 1000).ok);
  const nearHidden = sideSquat(0, 500, 0.95); nearHidden[27].v = 0.3; nearHidden[28].v = 0.3;
  check('D side-on with both ankles hidden: not locked', !standingInView(nearHidden, 1000, 1000).ok);
  check('D side-on crouching: not locked (must stand)', standingInView(sideSquat(0.8, 500, 0.3), 1000, 1000).why === 'stand');
}

// ---------- E. Setup check ----------
{
  // Upper body filling the picture, feet below the bottom edge.
  const px = frontSquat(0, 500, 0).map(q => ({ ...q, y: q.y * 1.15 - 120 }));
  for (const i of [27, 28, 29, 30, 31, 32]) px[i].y = 1050;
  const curl = setupCheck({ px, w: 1000, h: 1000, view: 'front', wantView: 'either', fps: 30, ex: EXERCISES.curl });
  check('E curl with the feet out of the picture: no "move the phone back"', curl.ok, curl.issues.map(i => i.id).join());
  const sq = setupCheck({ px, w: 1000, h: 1000, view: 'front', wantView: 'either', fps: 30, ex: EXERCISES.squat });
  check('E squat with the feet out of the picture: asks for head and feet', sq.issues.some(i => i.id === 'frame'));
  check('E no exercise given: old behaviour (feet needed)', setupCheck({ px, w: 1000, h: 1000, view: 'front', fps: 30 }).issues.some(i => i.id === 'frame'));
  check('E needsLegs: curl, press, raise no; squat, lunge, calf yes', !needsLegs(EXERCISES.curl) && !needsLegs(EXERCISES.press) && !needsLegs(EXERCISES.raise) && needsLegs(EXERCISES.squat) && needsLegs(EXERCISES.lunge) && needsLegs(EXERCISES.calf));
  const head = frontSquat(0, 500, 0).map(q => ({ ...q, y: q.y - 480 }));
  check('E curl with the head cut off: still asks to move the phone back', setupCheck({ px: head, w: 1000, h: 1000, view: 'front', fps: 30, ex: EXERCISES.curl }).issues.some(i => i.id === 'frame'));
}

// ---------- F. Body map hinge ----------
{
  const demo = new BodyMapDemo(), all = [];
  for (let t = 0; t <= BODYMAP_SECS * 1000; t += 1000 / 30) all.push({ t, px: demo.frame(t) });
  const noHinge = all.filter(f => f.t < 22000 || f.t >= 30000).map(f => ({ ...f, px: f.px.map(q => ({ ...q })) }));
  const b = analyseBodyMap(noHinge);
  check('F body map with the hinge step skipped: no hinge result from squat frames (no false "tight hamstrings")', b.ok && b.hingeMin == null, `hingeMin ${b.hingeMin}`);
  const full = analyseBodyMap(all);
  check('F full body map: hinge still measured (~98°)', Math.abs(full.hingeMin - 98) <= 4, full.hingeMin);
}

// ---------- G. Shallow reps ----------
{
  const shallow = runSet('squat', d => sideSquat(d * 0.45), 'side', { reps: 3 });
  // Squats have a depth line (js/squatdepth.js, 2026-12-10): every shallow rep is "not counted", said each time.
  const said = shallow.evs.filter(e => e.shallow);
  check('G half squats that never reach the bottom line: not counted, "not counted" said on each of the 3', shallow.reps === 0 && said.length === 3 && said.every(e => e.faults[0].id === 'not_deep'), `reps ${shallow.reps}, said ${said.length}`);
  const full = runSet('squat', d => sideSquat(d), 'side');
  check('G full squats: no shallow cue', full.reps === 5 && !full.ids.includes('shallow'));
  setSeed(5); const still = runSet('squat', d => frontSquat(0, 500 + 2 * Math.sin(d * 9), 0.03), 'front');
  check('G standing still with small wobbles: no shallow cue', !still.ids.includes('shallow'));
}

console.log(fails ? `\n${fails} FAILED` : '\nALL PASS');
process.exit(fails ? 1 : 0);
