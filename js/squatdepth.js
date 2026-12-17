// Squat depth: a squat rep counts only when the knee bends to about 90° or deeper (QK's phone test, 2026-12-10: goblet
// squats that stopped well above 90° were counted, and a rep he took deeper on purpose was "not counted").
// Pure logic plus one small DOM helper for the live depth meter. Unit tested in tests/squatdepth.test.mjs.
//
// Angle definitions (the same everywhere in the camera code):
//  - m.knee is the INCLUDED angle at the knee, hip–knee–ankle: 180° = straight leg, smaller = more bent.
//    Knee flexion (what a physio's goniometer reads) = 180° − m.knee. "Knee at about 90°" = flexion 90° = m.knee 90°.
//  - thighDeg (side view): the thigh's angle above horizontal, from the hip and knee joint centres. 0° = thigh parallel to
//    the floor, positive = hip above the knee, negative = hip below the knee (deeper than parallel).
//  - thighRatio (facing the camera): how high the hip still is above the knee, as a share of the same height when
//    standing. The thigh points at the lens as it bends, so its on-screen height shrinks: 1 = standing, 0 = hip level
//    with the knee (thigh parallel), below 0 = hip below the knee.
//
// The line per view (DEPTH):
//  - side-on: m.knee ≤ 90° (+2° slack), or the thigh within 10° of parallel (whichever is reached first; deeper always counts).
//    The thigh test matters when the ankle is hard to see at the bottom or the shins stay upright.
//  - facing the camera: thighRatio ≤ 0.38. With the usual ~30° forward shin, a 90° knee leaves the thigh about 22°
//    above parallel, and sin(22°) ≈ 0.38. Without the landmarks for the ratio, the front "knee" estimate (frontKnee in
//    exercises.js) is held to the same 90°.
// Not applied where a rehab plan or the lifter's own range sets a smaller one (P.depthLine, P.noDepthRule), nor to
// rehab exercises (sit to stand, decline squat) or jump squats (the dip is set by the jump).
// slack: "about" 90°: camera angles wobble by a degree or two, so a rep measured at 92° still counts (95° does not).
export const DEPTH = { sideKnee: 90, slack: 2, sideThigh: 10, frontRatio: 0.38, standKnee: 170 };

/** Does the "about 90°" depth rule count reps for this exercise (with these personal limits)? */
export function depthApplies(ex, P) {
  if (!ex?.depthRule) return false; // the squat pattern (exercises.js) and every library squat built on it
  if (ex.rehab || ex.hold || /jump|sit to stand|decline/i.test(ex.name || '')) return false;
  if (P?.noDepthRule) return false;
  return true;
}

/** The knee angle a rep has to reach (included angle, degrees): 90, or the lifter's own prescribed range. */
export const depthLine = P => (Number.isFinite(P?.depthLine) ? Math.max(DEPTH.sideKnee, P.depthLine) : DEPTH.sideKnee);

/** Thigh angle above horizontal, degrees (side view). null when the hip or knee isn't seen. */
export function thighDeg(hip, kn) {
  if (!hip || !kn || (hip.v ?? 1) < 0.3 || (kn.v ?? 1) < 0.3) return null;
  const dx = Math.abs(kn.x - hip.x), dy = kn.y - hip.y; // screen y grows downwards: hip above knee → dy > 0
  if (!(dx + Math.abs(dy) > 0)) return null;
  return Math.atan2(dy, dx) * 180 / Math.PI;
}

/** Vertical hip-above-knee distance (both legs), in shin lengths, facing the camera. null when the legs aren't seen. */
export function thighRise(p) {
  const ok = i => p?.[i] && (p[i].v ?? 1) >= 0.3;
  if (![23, 24, 25, 26, 27, 28].every(ok)) return null;
  const shin = (Math.hypot(p[25].x - p[27].x, p[25].y - p[27].y) + Math.hypot(p[26].x - p[28].x, p[26].y - p[28].y)) / 2;
  if (!(shin > 0)) return null;
  return ((p[25].y + p[26].y) - (p[23].y + p[24].y)) / 2 / shin;
}

/**
 * How deep this frame is, against the line.
 * @param m metrics for one frame (m.knee, and m.thighDeg / m.thighRise when the landmarks were seen)
 * @param view 'side' | 'front'
 * @param ref standing reference: { thighRise } from the start of the set (front view)
 * @param line the knee line (depthLine)
 * @returns { reached, known, pct (0–100, how far from standing to the line), knee, thighDeg, ratio }
 */
export function depthOf(m, view, ref, line = DEPTH.sideKnee) {
  const knee = Number.isFinite(m?.knee) ? m.knee : null;
  const toPct = (v, top, goal) => Math.round(Math.max(0, Math.min(100, (top - v) / (top - goal) * 100)));
  const custom = line > DEPTH.sideKnee; // the lifter's own, smaller range: judged by the knee alone
  if (view === 'front' && !custom) {
    const r0 = ref?.thighRise > 0.3 ? ref.thighRise : null, ratio = r0 && Number.isFinite(m?.thighRise) ? m.thighRise / r0 : null;
    if (ratio != null) return { reached: ratio <= DEPTH.frontRatio, known: true, pct: toPct(ratio, 1, DEPTH.frontRatio), knee, thighDeg: null, ratio };
    if (knee == null) return { reached: false, known: false, pct: 0, knee, thighDeg: null, ratio: null };
    return { reached: knee <= line + DEPTH.slack, known: true, pct: toPct(knee, DEPTH.standKnee, line), knee, thighDeg: null, ratio: null };
  }
  const th = custom ? null : Number.isFinite(m?.thighDeg) ? m.thighDeg : null;
  if (knee == null && th == null) return { reached: false, known: false, pct: 0, knee, thighDeg: th, ratio: null };
  const reached = (knee != null && knee <= line + DEPTH.slack) || (th != null && th <= DEPTH.sideThigh);
  const pk = knee != null ? toPct(knee, DEPTH.standKnee, line) : 0, pt = th != null ? toPct(th, 90, DEPTH.sideThigh) : 0;
  return { reached, known: true, pct: reached ? 100 : Math.max(pk, pt), knee, thighDeg: th, ratio: null };
}

/** The words for a rep that didn't reach the line (on screen and spoken). */
export const NOT_DEEP = {
  line: 'Not counted: go down to about thigh-parallel',
  say: 'Not counted. Go down to about thigh-parallel.',
  short: 'Lower.',
  own: 'Not counted: go down to your set range',
  turn: 'Turn side-on so I can check your depth.',
};

/** One line for the depth meter: "Depth about 105° · aim 90° or lower" / "Depth reached". */
export function meterText(d, view, line = DEPTH.sideKnee) {
  if (!d || !d.known) return 'Depth: can\'t see your hips and knees';
  if (d.reached) return 'Depth reached';
  if (view === 'front' && d.ratio != null) return `Depth ${d.pct}% of the way to thigh-parallel`;
  return d.knee != null ? `Knee about ${Math.round(d.knee)}° · aim ${line}° or lower` : `Depth ${d.pct}% of the way`;
}

/** Draw the live depth meter under the rep line (created on first use). doc: the document (tests pass a fake). */
export function showDepthMeter(doc, d, view, line) {
  const host = doc?.getElementById?.('repLine'); if (!host) return;
  let el = doc.getElementById('depthMeter');
  if (!el) {
    el = doc.createElement('div'); el.id = 'depthMeter'; el.className = 'depth-meter';
    el.innerHTML = '<span class="depth-bar"><i></i></span><span class="depth-txt muted small"></span>';
    host.insertAdjacentElement?.('afterend', el);
  }
  if (!d) { el.hidden = true; return; }
  el.hidden = false; el.classList.toggle('ok', !!d.reached);
  const bar = el.querySelector('i'); if (bar) bar.style.width = `${d.known ? d.pct : 0}%`;
  const txt = el.querySelector('.depth-txt'); if (txt) txt.textContent = meterText(d, view, line);
}
