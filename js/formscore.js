// Form score and the "N clean" line for the Progress screen (js/app.js). Pure; tested by tests/formscore.test.mjs.
// A set only counts when the camera judged it: it has a number of reps and a number of clean reps, and it wasn't
// hand-logged, hand-corrected or guided. Sets saved by the app always have both numbers, but an imported backup, old
// data or demo data can hold a set without a clean count; before this guard that showed "NaN%" and "undefined clean"
// (uxclean round 2, 2026-12-11).

const num = v => typeof v === 'number' && Number.isFinite(v);

/** Sets the camera judged, so they can go into a form score. */
export const judged = s => !!s && !s.guided && !s.edited && !s.manual && num(s.reps) && s.reps > 0 && num(s.good);

/** Clean reps as a percentage of reps over the judged sets, or null when there are none (the screen shows "–"). */
export function formScore(list) {
  const xs = (list || []).filter(judged);
  const r = xs.reduce((a, s) => a + s.reps, 0), g = xs.reduce((a, s) => a + Math.max(0, Math.min(s.good, s.reps)), 0);
  return r ? Math.round(g / r * 100) : null;
}

/** The activity line's end for a camera set: "8 reps, 7 clean", or just "8 reps" when it has no clean count. */
export function repsLine(s) {
  const reps = num(s?.reps) ? s.reps : null;
  if (reps == null) return num(s?.good) ? `${s.good} clean` : '';
  return num(s.good) ? `${reps} reps, ${s.good} clean` : `${reps} reps`;
}
