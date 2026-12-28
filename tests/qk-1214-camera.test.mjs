// QK's phone session, 14 Dec 2026: the camera bugs he reported, each rebuilt from synthetic BlazePose frames.
//   1 live "clean" and the summary must be one number   2 praise once per milestone per set
//   3 heels lifting in a goblet squat                    7 a push-up needs the push-up position (+ every pattern family)
//   8 walking to the phone after a set counts nothing    9 hips high for a whole set reaches the weak-link rules
//  10 kettlebell swing, side-on, fast
// Run: node tests/qk-1214-camera.test.mjs
import { EXERCISES, RepEngine, HEEL_LIFT, AWAY } from '../js/exercises.js';
import { exFor } from '../js/library.js';
import { OneEuro, jointVisibility, VIS_MIN } from '../js/angles.js';
import { setTally, cleanLabel, SetPraise, formScore, repsLine } from '../js/formscore.js';
import { crossed } from '../js/rewards.js';
import * as WL from '../js/weaklinks.js';
import { LIB } from '../js/library.js';

let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail !== '' ? '  — ' + detail : ''}`); if (!ok) fails++; };
const rad = d => d * Math.PI / 180;

// ---------- Synthetic side-on figure (facing +x, near side = left, far side hidden) ----------
function fig(j, { nearV = 0.95, farV = 0.35, vis = {} } = {}) {
  const p = Array.from({ length: 33 }, () => ({ x: 0, y: 0, v: 0.95 }));
  const set = (l, q) => { if (!q) return; p[l].x = q.x - 3; p[l].y = q.y; p[l + 1].x = q.x + 3; p[l + 1].y = q.y; };
  set(11, j.sh); set(13, j.el); set(15, j.wr); set(23, j.hip); set(25, j.kn); set(27, j.an); set(29, j.he); set(31, j.ft);
  set(7, j.ear || { x: j.sh.x + 10, y: j.sh.y - 70 }); p[0].x = (j.ear?.x ?? j.sh.x + 10) + 15; p[0].y = (j.ear?.y ?? j.sh.y - 70) - 10;
  for (let i = 1; i < 33; i++) p[i].v = i % 2 ? nearV : farV;
  for (const [i, v] of Object.entries(vis)) p[i].v = v;
  return p;
}
const scaled = (p, k, dx = 0) => p.map(q => ({ ...q, x: 500 + (q.x - 500) * k + dx, y: 900 + (q.y - 900) * k }));
const foot = (an, lift = 0) => ({ he: { x: an.x - 20, y: 910 - lift * 70 }, ft: { x: an.x + 50, y: 912 } });
// Squat: d = 0 standing .. 1 bottom (knee 175 -> 75 degrees). Arms held in front (goblet).
function squat(d, o = {}) {
  const an = { x: 500, y: 900 }, kn = { x: 500 + 200 * Math.sin(0.5 * d), y: 900 - 200 * Math.cos(0.5 * d) };
  const th = Math.atan2(kn.x - an.x, an.y - kn.y) - (Math.PI - rad(175 - 100 * d));
  const hip = { x: kn.x + 200 * Math.sin(th), y: kn.y - 200 * Math.cos(th) }, lean = rad(35 * d);
  const sh = { x: hip.x + 200 * Math.sin(lean), y: hip.y - 200 * Math.cos(lean) };
  return fig({ sh, hip, kn, an, el: { x: sh.x + 40, y: sh.y + 90 }, wr: { x: sh.x + 70, y: sh.y + 20 }, ...foot(an, o.lift || 0) }, o);
}
// Standing; trunk tips forward by `lean` degrees, elbow angle `elbow`, upper arm `armFwd` degrees forward of hanging.
function standing({ lean = 0, elbow = 170, armFwd = 0, kneeLift = 0 } = {}, o = {}) {
  const an = { x: 500, y: 900 }, kn0 = { x: 500, y: 700 }, hip = { x: 500, y: 500 };
  const kn = kneeLift ? { x: hip.x + 200 * Math.sin(rad(kneeLift)), y: hip.y + 200 * Math.cos(rad(kneeLift)) } : kn0;
  const sh = { x: hip.x + 200 * Math.sin(rad(lean)), y: hip.y - 200 * Math.cos(rad(lean)) };
  const ua = rad(armFwd), el = { x: sh.x + 110 * Math.sin(ua), y: sh.y + 110 * Math.cos(ua) };
  const fa = ua + rad(180 - elbow), wr = { x: el.x + 100 * Math.sin(fa), y: el.y + 100 * Math.cos(fa) };
  return fig({ sh, hip, kn, an: kneeLift ? { x: kn.x, y: kn.y + 200 } : an, el, wr, ...foot(an) }, o);
}
// Push-up: d = 0 arms straight .. 1 chest near the floor. hipOff: hips above (+) or below (-) the body line, pixels.
function pushUp(d, { hipOff = 0, ...o } = {}) {
  const an = { x: 300, y: 880 }, h = 205 - 150 * d, L = 600, a = Math.asin(h / L);
  const sh = { x: an.x + L * Math.cos(a), y: 880 - h }, mid = t => ({ x: an.x + (sh.x - an.x) * t, y: an.y + (sh.y - an.y) * t });
  const hip = mid(2 / 3), kn = mid(1 / 3); hip.y -= hipOff;
  const wr = { x: sh.x, y: 880 }, e = Math.acos(Math.max(-1, Math.min(1, (110 * 110 + h * h - 100 * 100) / (2 * 110 * h))));
  const el = { x: sh.x - 110 * Math.sin(e), y: sh.y + 110 * Math.cos(e) };
  return fig({ sh, hip, kn, an, el, wr, he: { x: an.x - 5, y: 850 }, ft: { x: an.x + 5, y: 885 }, ear: { x: sh.x + 70, y: sh.y - 5 } }, o);
}
// Kettlebell swing: d = 0 tall .. 1 hinged (hip about 95 degrees, knees soft).
function swing(d, o = {}) {
  const an = { x: 500, y: 900 }, kn = { x: 500 + 200 * Math.sin(rad(8 * d)), y: 900 - 200 * Math.cos(rad(8 * d)) };
  const hip = { x: kn.x - 200 * Math.sin(rad(22 * d)), y: kn.y - 200 * Math.cos(rad(22 * d)) }, lean = rad(4 + 62 * d);
  const sh = { x: hip.x + 200 * Math.sin(lean), y: hip.y - 200 * Math.cos(lean) };
  return fig({ sh, hip, kn, an, el: { x: sh.x + 10, y: sh.y + 110 }, wr: { x: sh.x + 15, y: sh.y + 210 }, ...foot(an) }, o);
}

// The same per-frame pipeline as js/app.js formFrame: metrics -> One Euro smoothing -> visibility gate -> engine.
function drive(ex, frames, { dt = 33.3, view = 'side' } = {}) {
  const eng = new RepEngine(ex, view), sm = new OneEuro(); let t = 0; const evs = [];
  for (const px of frames) {
    const raw = ex.metrics(px, eng.view), m = { ...raw };
    for (const k of ['knee', 'hip', 'elbow', 'torsoLean', 'heelLift']) if (raw[k] != null) m[k] = sm.push(k, raw[k], t);
    m.unsure = jointVisibility(px, ex.primary, eng.view) < VIS_MIN;
    for (const e of eng.update(m, t)) evs.push(e); t += dt;
  }
  return { eng, evs, reps: evs.filter(e => e.type === 'rep'), ids: evs.flatMap(e => (e.faults || []).map(f => f.id)) };
}
const hold = (pose, n) => Array.from({ length: n }, () => pose(0));
const cycle = (pose, n = 30) => [...Array.from({ length: n }, (_, i) => pose(i / (n - 1))), ...Array.from({ length: n }, (_, i) => pose(1 - i / (n - 1))), ...hold(pose, 15)];
const set = (pose, reps, n = 30) => [...hold(pose, 30), ...Array.from({ length: reps }, () => cycle(pose, n)).flat()];
// What the app shows and says from a run: live label after every rep, the summary, the praise.
function appView(run, cleanBase = 0) {
  const praise = new SetPraise(crossed), said = []; let liveClean = 0;
  for (const ev of run.reps) { if (ev.clean) liveClean++; const p = praise.after(ev, cleanBase); if (p) said.push(p.tier ? 'tier_' + p.tier.n : p.streak ? 'streak_' + p.streak : 'first3'); }
  return { liveClean, said, tally: setTally(run.eng) };
}

// ---------- 1. Live clean == summary clean ----------
{
  const goblet = exFor('gobletSquat');
  // The weight and forearms hide the knee for the last few degrees at the bottom of every rep.
  const hidden = d => squat(d, d > 0.93 ? { vis: { 25: 0.3 } } : {});
  const a = drive(goblet, set(hidden, 13)), va = appView(a);
  check('1a goblet squat, knee hidden at the very bottom: 13 reps counted', a.reps.length === 13, `${a.reps.length}`);
  check('1a …and judged from the nearest clear frame: 13 clean, none "not judged"', va.tally.clean === 13 && va.tally.notJudged === 0, JSON.stringify(va.tally));
  check('1a the live tally and the summary tally are the same number', va.liveClean === va.tally.clean && a.reps.at(-1).goodReps === a.eng.goodReps, `${va.liveClean} vs ${va.tally.clean}`);
  // Hidden for the whole bottom third: those reps cannot be judged. They are never called clean, live or after.
  const blind = d => squat(d, d > 0.6 ? { vis: { 25: 0.3 } } : {});
  const b = drive(goblet, set(blind, 13)), vb = appView(b);
  check('1b knee hidden for the whole bottom: reps counted, not judged', b.reps.length === 13 && vb.tally.notJudged === 13, JSON.stringify(vb.tally));
  check('1b a rep that was not judged is not called clean live (flag, streak, praise)', b.reps.every(e => !e.clean && e.streak === 0) && !vb.said.length, vb.said.join(','));
  check('1b label says so: "0 clean · 13 not judged", and the form score is unknown, not 0', cleanLabel(vb.tally) === '0 clean · 13 not judged' && vb.tally.score === null, cleanLabel(vb.tally));
  // Mixed: some clean, some not judged, in one set.
  const mixed = [...set(hidden, 6), ...Array.from({ length: 4 }, () => cycle(blind)).flat(), ...Array.from({ length: 2 }, () => cycle(hidden)).flat()];
  const c = drive(goblet, mixed), vc = appView(c);
  check('1c mixed set: clean + faulty + not judged = reps, live == summary', vc.tally.clean + vc.tally.faulty + vc.tally.notJudged === vc.tally.reps && vc.liveClean === vc.tally.clean && vc.tally.notJudged > 0 && vc.tally.clean > 0, JSON.stringify(vc.tally));
  check('1c a not-judged rep leaves the clean streak as it was', c.reps.filter(e => !e.judged).every(e => e.streak === c.reps.filter(x => x.judged && x.reps < e.reps).at(-1)?.streak), c.reps.map(e => e.streak).join(' '));
  check('1d saved set: score over judged reps; activity line names the not-judged reps', formScore([{ reps: 13, good: 10, unsure: 3 }]) === 100 && formScore([{ reps: 10, good: 5 }]) === 50 && repsLine({ reps: 13, good: 10, unsure: 3 }) === '13 reps, 10 clean, 3 not judged');
}

// ---------- 2. Praise once per milestone per set ----------
{
  const goblet = exFor('gobletSquat');
  // 22 clean reps on record; this set: 3 clean (reaching 25), then five reps the camera cannot judge, then clean again.
  const blind = d => squat(d, d > 0.6 ? { vis: { 25: 0.3 } } : {}), reps = (pose, n) => Array.from({ length: n }, () => cycle(pose)).flat();
  const r = drive(goblet, [...set(d => squat(d), 3), ...reps(blind, 5), ...reps(d => squat(d), 4)]), v = appView(r, 22);
  check('2 "25 clean reps" is said once, though later reps were not judged', v.said.filter(x => x === 'tier_25').length === 1 && r.reps.some(e => !e.judged), v.said.join(','));
  const long = drive(goblet, set(d => squat(d), 22)), vl = appView(long);
  check('2 streak calls (5, 10, 15, 20 in a row) once each', ['streak_5', 'streak_10', 'streak_15', 'streak_20'].every(id => vl.said.filter(x => x === id).length === 1), vl.said.join(','));
  const p = new SetPraise(crossed), ev = { clean: true, goodReps: 25, streak: 25 };
  check('2 the same milestone asked five times is given once', [1, 2, 3, 4, 5].map(() => p.after(ev, 0)).filter(Boolean).length === 1);
}

// ---------- 3. Heels lifting ----------
{
  const goblet = exFor('gobletSquat');
  const lifted = drive(goblet, set(d => squat(d, { lift: 0.24 * d }), 5));
  check(`3 heels rising ${0.24} of foot length (about 14 degrees) at the bottom are caught (limit ${HEEL_LIFT})`, lifted.reps.length === 5 && lifted.eng.faultTally.sq_heels >= 4, JSON.stringify(lifted.eng.faultTally));
  check('3 …and those reps are not clean', lifted.eng.goodReps <= 1, `${lifted.eng.goodReps}`);
  const flat = drive(goblet, set(d => squat(d, { lift: 0.05 * d }), 5));
  check('3 a flat foot (small wobble) is not flagged', !flat.eng.faultTally.sq_heels && flat.eng.goodReps === 5, JSON.stringify(flat.eng.faultTally));
  const unseen = drive(goblet, set(d => squat(d, { lift: 0.24 * d, vis: { 29: 0.2, 31: 0.2 } }), 5));
  check('3 feet not clearly seen: no heel fault, and every rep is marked "feet not seen"', !unseen.eng.faultTally.sq_heels && unseen.eng.feetUnseenReps === 5 && unseen.reps.every(e => e.feetUnseen), `${unseen.eng.feetUnseenReps}`);
  check('3 feet seen: no "feet not seen" mark', flat.eng.feetUnseenReps === 0);
}

// ---------- 7. Posture gates ----------
{
  const pu = exFor('pushUp');
  const real = drive(pu, set(d => pushUp(d), 6));
  check('7 real push-ups, side-on: 6 counted, 6 clean', real.reps.length === 6 && real.eng.goodReps === 6, `${real.reps.length} reps, ${real.eng.goodReps} clean, ${JSON.stringify(real.eng.faultTally)}`);
  const hinge = drive(pu, set(d => standing({ lean: 70 * d, elbow: 170 - 90 * d }), 6));
  check('7 standing and hip-hinging with the arms bending: 0 push-ups', hinge.reps.length === 0, `${hinge.reps.length}`);
  const push = drive(pu, set(d => standing({ armFwd: 60, elbow: 170 - 90 * d }), 7));
  check('7 standing and pushing the arms forward: 0 push-ups', push.reps.length === 0, `${push.reps.length}`);
  const incline = drive(exFor('inclinePushUp'), set(d => { const p = pushUp(d); const c = Math.cos(rad(-30)), s = Math.sin(rad(-30)); return p.map(q => ({ ...q, x: 300 + (q.x - 300) * c - (q.y - 880) * s, y: 880 + (q.x - 300) * s + (q.y - 880) * c })); }, 5));
  check('7 incline push-ups (body 30 degrees steeper) still count', incline.reps.length === 5, `${incline.reps.length}`);
  // Other pattern families: the wrong posture must not count.
  const rdl = drive(exFor('rdl'), set(d => standing({ kneeLift: 80 * d }), 5));
  check('7 hinge (RDL): marching on the spot (knee lifts, trunk upright) counts 0', rdl.reps.length === 0, `${rdl.reps.length}`);
  const rdlReal = drive(exFor('rdl'), set(d => swing(d), 5));
  check('7 hinge (RDL): a real hinge counts', rdlReal.reps.length === 5, `${rdlReal.reps.length}`);
  const ht = drive(exFor('hipThrust'), set(d => swing(1 - d), 5));
  check('7 hip thrust: a standing hinge (trunk upright at the top) counts 0', ht.reps.length === 0, `${ht.reps.length}`);
  const dip = drive(exFor('chestDip'), set(d => standing({ armFwd: 85, elbow: 170 - 90 * d }), 5));
  check('7 dip: pushing the hands out in front counts 0', dip.reps.length === 0, `${dip.reps.length}`);
  const pull = drive(exFor('pullUp'), set(d => standing({ armFwd: 0, elbow: 170 - 110 * d }), 5), { view: 'front' });
  check('7 pull-up: curling with the arms by the sides counts 0', pull.reps.length === 0, `${pull.reps.length}`);
  const pl = new RepEngine(exFor('plank'), 'side'); let held = 0;
  for (let i = 0; i < 90; i++) { const px = standing(); for (const e of pl.update(exFor('plank').metrics(px, 'side'), i * 33.3)) if (e.type === 'hold') held = e.seconds ?? held; }
  check('7 plank: standing in front of the camera holds 0 seconds', !(pl.holdMs > 0) && !held, `${pl.holdMs}`);
  const sq = drive(exFor('gobletSquat'), set(d => standing({ armFwd: 60, elbow: 170 - 90 * d }), 5));
  check('7 squat: moving only the arms counts 0', sq.reps.length === 0, `${sq.reps.length}`);
  // Floor and seat exercises: leg extension, leg curl, leg raise, crunch.
  const J = (sh, hip, kn, an) => fig({ sh, hip, kn, an, el: { x: sh.x + 10, y: sh.y + 100 }, wr: { x: sh.x + 20, y: sh.y + 190 }, he: { x: an.x - 20, y: an.y + 10 }, ft: { x: an.x + 50, y: an.y + 12 } });
  const seatedExt = d => { const a = rad(90 * d); return J({ x: 500, y: 400 }, { x: 500, y: 600 }, { x: 700, y: 600 }, { x: 700 + 200 * Math.sin(a), y: 600 + 200 * Math.cos(a) }); }; // d 0 = shin hanging, 1 = leg straight
  const ke = drive(exFor('legExtension'), set(d => seatedExt(1 - d), 5));
  check('7 leg extension: seated reps count', ke.reps.length === 5, `${ke.reps.length}`);
  const keSquat = drive(exFor('legExtension'), set(d => squat(d), 5));
  check('7 leg extension: standing squats count 0', keSquat.reps.length === 0, `${keSquat.reps.length}`);
  const proneCurl = d => { const a = rad(110 * d); return J({ x: 300, y: 850 }, { x: 500, y: 850 }, { x: 700, y: 850 }, { x: 700 + 200 * Math.cos(a), y: 850 - 200 * Math.sin(a) }); };
  const kf = drive(exFor('lyingLegCurl'), set(d => proneCurl(d), 5));
  check('7 leg curl: lying reps count', kf.reps.length === 5, `${kf.reps.length}`);
  const kfSquat = drive(exFor('lyingLegCurl'), set(d => squat(d), 5));
  check('7 leg curl: standing squats count 0', kfSquat.reps.length === 0, `${kfSquat.reps.length}`);
  const lyingRaise = d => { const a = rad(90 * d); return J({ x: 300, y: 850 }, { x: 500, y: 850 }, { x: 500 + 200 * Math.cos(a), y: 850 - 200 * Math.sin(a) }, { x: 500 + 400 * Math.cos(a), y: 850 - 400 * Math.sin(a) }); };
  const lr = drive(exFor('legRaise'), set(d => lyingRaise(d), 5));
  check('7 leg raise: lying reps count', lr.reps.length === 5, `${lr.reps.length}`);
  const lrHinge = drive(exFor('legRaise'), set(d => standing({ lean: 80 * d }), 5));
  check('7 leg raise: a standing hip hinge counts 0', lrHinge.reps.length === 0, `${lrHinge.reps.length}`);
  const crunch = d => { const A = rad(90 - 32 * d); return J({ x: 500 - 300 * Math.sin(A), y: 850 - 300 * Math.cos(A) }, { x: 500, y: 850 }, { x: 650, y: 700 }, { x: 800, y: 850 }); };
  const cr = drive(exFor('crunch'), set(d => crunch(d), 5));
  check('7 crunch: lying reps count', cr.reps.length === 5, `${cr.reps.length}`);
  const crBow = drive(exFor('crunch'), set(d => standing({ lean: 88 - 45 * d }), 5));
  check('7 crunch: standing and bowing counts 0', crBow.reps.length === 0, `${crBow.reps.length}`);
  const posture = hinge.evs.filter(e => e.type === 'posture');
  check('7 the wrong position is reported once a set, not on every try', posture.length <= 1, `${posture.length}`);
}

// ---------- 8. Set ended: walking to the phone ----------
{
  const goblet = exFor('gobletSquat');
  // After 5 reps: walks to the camera (twice as big in the picture), then crouches twice to pick the phone up.
  const walk = Array.from({ length: 45 }, (_, i) => scaled(squat(0.15 * Math.abs(Math.sin(i / 4))), 1 + 1.2 * i / 44, 150 * i / 44));
  const crouch = cycle(d => scaled(squat(d), 2.2, 150), 20);
  const r = drive(goblet, [...set(d => squat(d), 5), ...walk, ...crouch, ...crouch]);
  check('8 walking to the phone and crouching twice adds no reps', r.reps.length === 5, `${r.reps.length}`);
  check('8 the app is told the set is paused, with the reason', r.evs.some(e => e.type === 'away' && e.why === 'closer'), r.evs.filter(e => e.type === 'away').map(e => e.why).join(','));
  // Coming back to the same spot: counting starts again.
  const back = drive(goblet, [...set(d => squat(d), 3), ...walk, ...crouch, ...hold(d => squat(d), 40), ...Array.from({ length: 3 }, () => cycle(d => squat(d))).flat()]);
  check('8 back on the spot, standing still: counting resumes (3 + 3)', back.reps.length === 6 && back.evs.some(e => e.type === 'back'), `${back.reps.length}`);
  // Sidestep of a few centimetres, or a small change in size, is not "away".
  const drift = drive(goblet, [...hold(d => squat(d), 30), ...Array.from({ length: 6 }, (_, k) => cycle(d => scaled(squat(d), 1 + 0.03 * k, 12 * k))).flat()]);
  check('8 drifting a little during the set does not pause it', drift.reps.length === 6 && !drift.evs.some(e => e.type === 'away'), `${drift.reps.length}`);
  // Push-ups: standing up afterwards and moving the arms.
  const pu = drive(exFor('pushUp'), [...set(d => pushUp(d), 4), ...set(d => standing({ armFwd: 60, elbow: 170 - 90 * d }), 3)]);
  check('8 standing up after push-ups and moving the arms adds no reps', pu.reps.length === 4, `${pu.reps.length}`);
  check('8 limits exported for the evidence file', AWAY.grow > 1 && AWAY.shrink < 1);
}

// ---------- 9. Hips high for a whole set of push-ups ----------
{
  const pike = drive(exFor('pushUp'), set(d => pushUp(d, { hipOff: 75 }), 8));
  check('9 hips held high all set: counted on every rep in the tally (was once per set)', pike.reps.length === 8 && pike.eng.faultTally.pu_pike >= 7, JSON.stringify(pike.eng.faultTally));
  check('9 …and those reps are not clean', pike.eng.goodReps === 0 && pike.reps.every(e => e.always?.includes('pu_pike') || !e.clean), `${pike.eng.goodReps}`);
  const sag = drive(exFor('pushUp'), set(d => pushUp(d, { hipOff: -75 }), 8));
  check('9 hips sagging all set: counted on every rep', sag.eng.faultTally.pu_sag >= 7, JSON.stringify(sag.eng.faultTally));
  // Two filmed sets, saved the way js/app.js endSet saves them, then the weak-link rules run.
  const DAY = 864e5, NOW = Date.UTC(2026, 11, 14, 9);
  const saved = (run, ago) => ({ at: NOW - ago * DAY, ex: 'pushUp', name: 'Push-up', reps: run.eng.reps, good: run.eng.goodReps, faults: { ...run.eng.faultTally }, view: 'side', vis: 0.95 });
  const S = { profile: {}, sessions: [saved(pike, 2), saved(pike, 0)] }, r = WL.update(S, LIB, { nextIndex: 0, planLen: 3 }, NOW);
  const a = S.weakLinks.active.bodyLine, text = a ? WL.noticeText(WL.openNotices(S.weakLinks)[0], S.weakLinks, LIB) : '';
  check('9 hips high in two filmed push-up sets becomes a weak link with trunk work added', r.added.includes('bodyLine') && a.items.some(i => ['deadBug', 'birdDog', 'plank'].includes(i.id)), JSON.stringify(r.added));
  check('9 the notice says "often goes with" the trunk, and never diagnoses', /often goes with the trunk/.test(text) && !/diagnos(e|is) (shows|confirms)|caus|cure|treat|prevent|accurate|validated/i.test(text), text);
  const S2 = { profile: {}, sessions: [saved(sag, 2), saved(sag, 0)] }, r2 = WL.update(S2, LIB, { nextIndex: 0, planLen: 3 }, NOW);
  const t2 = r2.added.includes('pelvicTilt') ? WL.noticeText(WL.openNotices(S2.weakLinks)[0], S2.weakLinks, LIB) : '';
  check('9 hips sagging in two filmed push-up sets: trunk work added, "often go with" line', r2.added.includes('pelvicTilt') && /often go with the trunk/.test(t2), t2);
  const once = { profile: {}, sessions: [saved(pike, 0)] };
  check('9 one set alone adds nothing', !WL.update(once, LIB, { nextIndex: 0, planLen: 3 }, NOW).added.length);
}

// ---------- 10. Kettlebell swing ----------
{
  const kb = exFor('kbSwing');
  const s30 = drive(kb, set(swing, 10, 10));
  check('10 swings side-on at 30 frames a second (0.67 s each): 10 counted', s30.reps.length === 10, `${s30.reps.length}`);
  const s15 = drive(kb, [...hold(swing, 30), ...Array.from({ length: 10 }, () => [...Array.from({ length: 5 }, (_, i) => swing(i / 4)), ...Array.from({ length: 5 }, (_, i) => swing(1 - i / 4)), ...hold(swing, 4)]).flat(), ...hold(swing, 15)], { dt: 66.7 });
  check('10 swings side-on at 15 frames a second: 10 counted', s15.reps.length === 10, `${s15.reps.length}`);
}

console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0);
