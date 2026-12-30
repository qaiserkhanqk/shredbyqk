// Sports biomechanics screens from a phone camera (2D kinematics). Pure functions, unit tested.
//
// 1. Bowling action (cricket). Side-on clip: finds front-foot contact (FFC) and ball release, measures
//    the front-knee angle at both and classifies the front leg (braced / straightening / collapsing /
//    flex-then-extend). Clip from behind or in front: trunk side-bend at release. In injured adolescent
//    fast bowlers, thorax lateral flexion at release averaged ~50° vs ~40° in uninjured bowlers
//    (Bayne et al. 2016, doi:10.1016/j.jsams.2015.02.011), so above ~45° is flagged for trunk work and a
//    coach review. Fast movements need slow-motion video (120–240 fps) for accurate events.
// 2. Landing test. Front-on drop landing: peak frontal-plane knee angle (knee caving in) in the first
//    ~0.3 s after landing on each leg, and the left–right difference. The same 2D measure as the
//    single-leg squat test (kneetest.js); a movement screen, not an injury prediction or a diagnosis.
// Limits: 2D only, so angles are accurate in the plane the camera faces; no forces.
import { poseQuality } from './measure-quality.js';
import { angle } from './angles.js';
import { fppa } from './kneetest.js';

const vis = (p, ...i) => i.every(k => p[k] && p[k].v >= 0.5);
const deg = r => r * 180 / Math.PI;

/**
 * @param frames [{ t (ms), px }] @param o { arm: 'R'|'L' } bowling arm
 * @returns { ok, view, ffc?, release?, kneeFfc?, kneeRelease?, kneeChange?, frontLeg?, sideBend?, findings, issues }
 */
export function analyseBowling(frames, { arm = 'R', view = 'side' } = {}) {
  const W = arm === 'R' ? 16 : 15, SH = arm === 'R' ? 12 : 11;
  const F = arm === 'R' ? { hip: 23, knee: 25, ankle: 27 } : { hip: 24, knee: 26, ankle: 28 }; // front leg is opposite the bowling arm
  // Side-on, the far hip and leg are hidden behind the body, so only what the side view uses must be seen: the bowling
  // wrist and shoulder and the front leg. From behind, side-bend uses both hips.
  const need = view === 'side' ? [W, SH, F.hip, F.knee, F.ankle] : [W, SH, 23, 24];
  const fr = frames.filter(f => vis(f.px, ...need));
  if (fr.length < 10) return { ok: false, issues: [view === 'side' ? 'Couldn\'t see the bowling arm and front leg clearly. Film from your front-leg side, whole body in view, in good light.' : 'Couldn\'t see the bowling arm and hips clearly. Film the whole body in good light.'], findings: [] };
  // Release: the highest point of the bowling hand above its shoulder.
  let rel = 0; fr.forEach((f, i) => { if (f.px[W].y - f.px[SH].y < fr[rel].px[W].y - fr[rel].px[SH].y) rel = i; });
  const fps = (fr.length - 1) / ((fr[fr.length - 1].t - fr[0].t) / 1000 || 1);
  const out = { ok: true, view, release: fr[rel].t, fps: Math.round(fps), findings: [], issues: [] };
  if (fps < 100) out.issues.push(`Recorded at about ${Math.round(fps)} frames a second. For a bowling action, film in slow motion (120–240 fps) so QK catches front-foot contact and release exactly.`);

  if (view === 'side') {
    // Front-foot contact: within 0.35 s before release, the first frame where the front ankle reaches the ground (its lowest point).
    const win = fr.filter((f, i) => i <= rel && fr[rel].t - f.t <= 350 && vis(f.px, F.hip, F.knee, F.ankle));
    if (win.length < 3) return { ...out, ok: false, issues: [...out.issues, 'Couldn\'t see the front leg through the delivery stride.'] };
    const ground = Math.max(...win.map(f => f.px[F.ankle].y)), tol = Math.max(2, (ground - Math.min(...win.map(f => f.px[F.ankle].y))) * 0.08);
    const ffc = win.find(f => f.px[F.ankle].y >= ground - tol);
    const k = f => angle(f.px[F.hip], f.px[F.knee], f.px[F.ankle]);
    const kF = k(ffc), relF = vis(fr[rel].px, F.hip, F.knee, F.ankle) ? fr[rel] : win[win.length - 1], kR = k(relF);
    // Lowest knee angle between FFC and release (how far it collapses on the way).
    const between = win.filter(f => f.t >= ffc.t && f.t <= relF.t), kMin = Math.min(...between.map(k));
    Object.assign(out, { ffc: ffc.t, kneeFfc: Math.round(kF), kneeRelease: Math.round(kR), kneeMin: Math.round(kMin), kneeChange: Math.round(kR - kF) });
    const change = kR - kF, dip = kF - kMin;
    out.frontLeg = change >= 10 ? 'straightening' : change <= -10 ? 'collapsing' : dip >= 10 ? 'flex-then-extend' : 'braced';
    const text = {
      straightening: ['Front leg straightens into release', 'Good: the front knee gets straighter from landing to release, so the leg acts as a firm lever.', true],
      braced: ['Front leg stays braced', 'Good: the front knee holds its angle from landing to release.', true],
      'flex-then-extend': ['Front knee bends, then straightens', `The knee gives about ${Math.round(dip)}° after landing before straightening. Work on a firmer front-leg block: single-leg drop-and-stick and split squats.`, false],
      collapsing: ['Front knee collapses', `The front knee bends about ${Math.round(-change)}° from landing to release, which leaks energy and loads the knee. Train the front-leg block (drop-and-stick, Bulgarian split squats) and work on it with your coach.`, false],
    }[out.frontLeg];
    out.findings.push({ title: text[0], detail: text[1], ok: text[2] });
  } else {
    // From behind / in front: trunk side-bend at release = shoulder-midpoint vs hip-midpoint line from vertical.
    const p = fr[rel].px, sh = { x: (p[11].x + p[12].x) / 2, y: (p[11].y + p[12].y) / 2 }, hp = { x: (p[23].x + p[24].x) / 2, y: (p[23].y + p[24].y) / 2 };
    const bend = Math.abs(deg(Math.atan2(sh.x - hp.x, hp.y - sh.y)));
    out.sideBend = Math.round(bend);
    out.findings.push(bend > 45
      ? { title: `High trunk side-bend at release (${Math.round(bend)}°)`, detail: 'Side-bend helps pace; large amounts are something bowling coaches watch closely in young fast bowlers (Bayne 2016). Add the trunk work in your programme (Pallof press, suitcase carries, back-extension holds) and have a coach look at the action.', ok: false }
      : { title: `Trunk side-bend at release ${Math.round(bend)}°`, detail: 'Within the range seen in uninjured bowlers. Keep the trunk work in your programme.', ok: true });
  }
  out.breakdown = bowlingBreakdown(fr, out, { arm, view, rel });
  return out;
}

// Body breakdown of a delivery (QK, 2026-12-09: "the bowling result has nothing about the body or muscles").
// Phases: run-up, back-foot contact (BFC), front-foot contact (FFC), release (BR), follow-through.
// Muscle groups per phase are the ones doing the main joint actions the kinematic studies describe in that phase, and
// the capacities they name as linked with ball speed; patterns from research, not an assessment of this bowler.
//   Run-up speed, the strongest single link with ball speed; sprint and deceleration capacity: Ferdinands 2010
//     (PMID 21162360), Worthington 2013 (PMID 22813926, J Appl Biomech 29:78).
//   BFC landing about 2 × body weight; trunk wind-up (shoulder counter-rotation) from BFC to FFC: Hurrion 2000
//     (PMID 11138989), Elliott 2000 review (PMID 11138988), Portus 2004 (PMID 15552585).
//   FFC vertical force about 5–7 × body weight; front-leg block and eccentric leg strength: Worthington 2013
//     (PMID 23098100), Hurrion 2000, Portus 2004, King 2016 (PMID 26186222).
//   FFC → BR trunk flexion and bowling-shoulder (arm circumduction) timing linked with speed; shoulder extension
//     strength: Worthington 2013 (PMID 22813926), Wormgoor 2010 (PMID 20552518), Lyons 2023 (PMID 38249765).
//   Follow-through re-contact forces (Fleming 2024, PMID 39728856); deceleration of the throwing arm by the posterior
//     rotator cuff and scapular muscles, from throwing EMG (Escamilla & Andrews 2009, Sports Med 39:569, PMID 19530752).
// Angles are 2D from one camera: "about", and only those the camera saw. See docs/biomech-research/cricket.md.
export const BOWL_PHASES = [
  { id: 'runup', name: 'Run-up', muscles: 'Glutes, hamstrings, quads and calves drive the run, as in sprinting. Run-up speed is one of the strongest patterns linked with ball speed.' },
  { id: 'bfc', name: 'Back-foot contact', muscles: 'Back-leg quads and glutes take a landing of about twice body weight. The obliques and back muscles start winding the trunk up for the delivery.' },
  { id: 'ffc', name: 'Front-foot contact', muscles: 'Front-leg quads, glutes and hamstrings brace against a landing of about 5–7 times body weight, with the calf and the muscles around the hip holding the knee and pelvis steady.' },
  { id: 'release', name: 'Release', muscles: 'Abdominals and obliques pull the chest forward and down. The lats, chest and shoulder muscles swing the bowling arm over, with the triceps holding the elbow straight.' },
  { id: 'follow', name: 'Follow-through', muscles: 'Slowing down: the rotator cuff at the back of the shoulder and the shoulder-blade muscles slow the arm, and the hamstrings, glutes and lower-back muscles slow the trunk and front leg.' },
];
/** Angle (degrees) of a line from upright, ignoring which way it leans. */
const lean = (lo, hi) => Math.abs(deg(Math.atan2(hi.x - lo.x, lo.y - hi.y)));
/**
 * @param fr frames with the bowling arm and front leg seen; @param r the analyseBowling result; @param o { arm, view, rel }
 * @returns [{ id, name, muscles, seen, at (ms from release), angles: [{ label, deg }] }]
 */
export function bowlingBreakdown(fr, r, { arm = 'R', view = 'side', rel = 0 } = {}) {
  const W = arm === 'R' ? 16 : 15, SH = arm === 'R' ? 12 : 11, EL = arm === 'R' ? 14 : 13;
  const near = arm === 'R' ? { sh: 11, hip: 23 } : { sh: 12, hip: 24 }; // side-on, the camera is on the front-leg side
  const back = arm === 'R' ? 28 : 27, front = arm === 'R' ? 27 : 28, tRel = fr[rel]?.t ?? r.release;
  const at = t => fr.reduce((b, f) => (Math.abs(f.t - t) < Math.abs(b.t - t) ? f : b), fr[0]);
  const trunk = f => (vis(f.px, near.sh, near.hip) ? Math.round(lean(f.px[near.hip], f.px[near.sh])) : null);
  const ph = Object.fromEntries(BOWL_PHASES.map(p => [p.id, { ...p, seen: false, at: null, angles: [] }]));
  const add = (id, label, v) => { if (v != null && Number.isFinite(v)) ph[id].angles.push({ label, deg: Math.round(v) }); };
  // Release: the bowling arm's angle from the trunk line (about 180° = straight up past the head).
  const fR = fr[rel];
  ph.release.seen = true; ph.release.at = 0;
  if (fR && vis(fR.px, SH, EL, near.sh, near.hip)) {
    const tx = fR.px[near.sh].x - fR.px[near.hip].x, ty = fR.px[near.sh].y - fR.px[near.hip].y, ax = fR.px[EL].x - fR.px[SH].x, ay = fR.px[EL].y - fR.px[SH].y;
    add('release', 'Bowling arm from the trunk', deg(Math.acos(Math.max(-1, Math.min(1, -(tx * ax + ty * ay) / ((Math.hypot(tx, ty) * Math.hypot(ax, ay)) || 1))))));
  }
  if (view === 'side') {
    add('release', 'Front knee', r.kneeRelease); if (fR) add('release', 'Trunk lean from upright', trunk(fR));
    if (r.ffc != null) {
      const fF = at(r.ffc); ph.ffc.seen = true; ph.ffc.at = Math.round(r.ffc - tRel);
      add('ffc', 'Front knee', r.kneeFfc); add('ffc', 'Trunk lean from upright', trunk(fF));
      if (r.kneeMin != null && r.kneeMin < r.kneeFfc - 2) add('ffc', 'Front knee at its most bent before release', r.kneeMin);
      // BFC: the back foot's last landing in the 0.5 s before FFC, if the camera saw the back ankle (often hidden side-on).
      const pre = fr.filter(f => f.t < r.ffc && r.ffc - f.t <= 500 && f.px[back]?.v >= 0.5);
      if (pre.length >= 3) {
        const g = Math.max(...pre.map(f => f.px[back].y)), span = g - Math.min(...pre.map(f => f.px[back].y));
        const bfc = span > 3 ? pre.find(f => f.px[back].y >= g - span * 0.08) : null;
        if (bfc) { ph.bfc.seen = true; ph.bfc.at = Math.round(bfc.t - tRel); add('bfc', 'Trunk lean from upright', trunk(bfc)); add('bfc', 'Back knee', vis(bfc.px, back - 4, back - 2, back) ? angle(bfc.px[back - 4], bfc.px[back - 2], bfc.px[back]) : null); }
      }
      const run = fr.filter(f => f.t < (ph.bfc.seen ? tRel + ph.bfc.at : r.ffc - 150));
      if (run.length >= 3) { ph.runup.seen = true; ph.runup.at = Math.round(run[0].t - tRel); add('runup', 'Trunk lean from upright', trunk(run[run.length - 1])); }
    }
    const ft = fr.filter(f => f.t > tRel && f.t - tRel <= 600);
    if (ft.length >= 3) {
      ph.follow.seen = true; ph.follow.at = Math.round(ft[0].t - tRel);
      const ls = ft.map(trunk).filter(v => v != null); if (ls.length) add('follow', 'Most trunk lean from upright', Math.max(...ls));
      const kn = ft.filter(f => vis(f.px, front - 4, front - 2, front)).map(f => angle(f.px[front - 4], f.px[front - 2], f.px[front]));
      if (kn.length) add('follow', 'Front knee at its most bent', Math.min(...kn));
    }
  } else {
    add('release', 'Trunk side-bend', r.sideBend);
    const ft = fr.filter(f => f.t > tRel && f.t - tRel <= 600);
    if (ft.length >= 3) ph.follow.seen = true;
  }
  return BOWL_PHASES.map(p => ph[p.id]);
}

/**
 * Drop landing, front view. Finds each landing (feet back on the ground after being in the air) and the
 * peak knee-caving angle (FPPA) in the next ~0.3 s for each knee.
 * @returns { ok, landings, L, R, asym, findings, issues }
 */
export function analyseLanding(frames, { flagDeg = 10, asymDeg = 5 } = {}) {
  const fr = frames.filter(f => vis(f.px, 23, 24, 25, 26, 27, 28));
  if (fr.length < 10) return { ok: false, issues: ['Couldn\'t see both legs. Face the camera, whole legs in view.'], findings: [] };
  const footY = f => (f.px[27].y + f.px[28].y) / 2;
  const floor = Math.max(...fr.map(footY)), top = Math.min(...fr.map(footY)), range = floor - top;
  if (range < 15) return { ok: false, issues: ['No landing found. Step off a low box (about 30 cm) and land on both feet.'], findings: [] };
  const air = f => footY(f) < floor - range * 0.4, onGround = f => footY(f) >= floor - range * 0.1;
  const landings = [];
  for (let i = 1; i < fr.length; i++) {
    if (onGround(fr[i]) && fr.slice(Math.max(0, i - 8), i).some(air)) {
      if (landings.length && fr[i].t - landings[landings.length - 1] < 600) continue;
      landings.push(fr[i].t);
    }
  }
  if (!landings.length) return { ok: false, issues: ['No landing found. Step off the box and land on both feet, facing the camera.'], findings: [] };
  const peak = side => Math.max(...landings.flatMap(t0 => fr.filter(f => f.t >= t0 && f.t <= t0 + 300).map(f => fppa(f.px, side))));
  const L = Math.round(peak('L')), R = Math.round(peak('R')), asym = Math.abs(L - R);
  const findings = [];
  for (const [side, v] of [['Left', L], ['Right', R]]) findings.push(v > flagDeg
    ? { title: `${side} knee caves in on landing (${v}°)`, detail: 'In lab studies, more knee-inward angle on landing went with higher knee load (Sigward 2015). Phone angles are rough, so compare with your own earlier videos. Practise single-leg drop-and-stick landings: knee over the second toe, hips back, soft and quiet.', ok: false }
    : { title: `${side} knee stays in line (${v}°)`, detail: 'Good landing control.', ok: true });
  if (asym > asymDeg) findings.push({ title: `Left and right differ by ${asym}°`, detail: 'One side controls the landing less well. Add extra single-leg landing work on the weaker side.', ok: false });
  // How well the legs were seen: only a clear film may change a plan (js/weaklinks.js), as for the knee check.
  const quality = poseQuality(frames, { joints: [23, 24, 25, 26, 27, 28], kind: 'angle' });
  return { ok: true, landings: landings.length, L, R, asym, findings, issues: [], quality };
}
