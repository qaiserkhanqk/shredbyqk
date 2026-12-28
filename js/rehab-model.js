// On-device rehab form models: one small logistic regression per rehab exercise, run on the pose keypoints the camera
// already gives. No video and no keypoints leave the phone. Trained by tools/rehab-eval/train.mjs on expert-labelled lab
// reps (UI-PRMD, public domain; IntelliRehabDS, CC BY 4.0); weights in js/rehab-model-weights.js; model card in
// docs/rehab-model-card.md. The rule checks in js/exercises.js always run too: the model never hides a rule's cue.
import { angle, dist, mid } from './angles.js';
import { REHAB_MODELS } from './rehab-model-weights.js';

export const SIGNALS = ['knee', 'hip', 'elbow', 'armOut', 'torsoLean', 'neck', 'sideTilt', 'shoulderAbd', 'kneeRatio', 'pelvisTilt', 'hipX', 'ankleX', 'wristH'];
// Frames kept from before the rep starts, so the start position is in the window.
export const PRE_FRAMES = 15;

/** One frame's signals, from the metrics the rep engine already has (m) and its landmarks (m.px). */
export function frameSignals(m, view, side) {
  const px = m.px; if (!px) return null;
  const T = dist(mid(px[11], px[12]), mid(px[23], px[24])) || 1;
  const arm = s => (s === 'right' ? { hip: px[24], sh: px[12], el: px[14], wr: px[16] } : { hip: px[23], sh: px[11], el: px[13], wr: px[15] });
  // Facing the camera: the arm that is higher; side-on: the engine's locked side.
  let a = arm(side || 'left');
  if (view === 'front' || !side) { const L = arm('left'), R = arm('right'); a = angle(R.hip, R.sh, R.el) > angle(L.hip, L.sh, L.el) ? R : L; }
  return {
    knee: m.knee, hip: m.hip, elbow: m.elbow, armOut: m.armOut, torsoLean: m.torsoLean, neck: m.neck, sideTilt: m.sideTilt,
    shoulderAbd: angle(a.hip, a.sh, a.el),
    kneeRatio: dist(px[25], px[26]) / (dist(px[27], px[28]) || 1),
    pelvisTilt: Math.atan2(px[24].y - px[23].y, Math.abs(px[24].x - px[23].x) || 1e-6) * 180 / Math.PI,
    hipX: mid(px[23], px[24]).x / T, ankleX: mid(px[27], px[28]).x / T,
    wristH: (a.sh.y - a.wr.y) / T,
  };
}

/** The rep's feature vector: min, max, range and mean of each signal over the rep window. No timing (window-dependent). */
export function repFeatures(rows) {
  const v = [];
  for (const s of SIGNALS) {
    let mn = Infinity, mx = -Infinity, sum = 0, n = 0;
    for (const r of rows) { const x = r?.[s]; if (Number.isFinite(x)) { if (x < mn) mn = x; if (x > mx) mx = x; sum += x; n++; } }
    if (n) v.push(mn, mx, mx - mn, sum / n); else v.push(NaN, NaN, NaN, NaN);
  }
  return v;
}
export const featureNames = () => SIGNALS.flatMap(s => [`${s}_min`, `${s}_max`, `${s}_range`, `${s}_mean`]);

/** Probability that a rep is incorrect, for a stored model { mu, sd, b, rule? }. ruleFlag: 1 if the rules flagged it. */
export function predict(model, feats, ruleFlag = 0) {
  const x = model.rule ? [...feats, ruleFlag] : feats;
  let z = model.b[0];
  x.forEach((xi, j) => { if (Number.isFinite(xi)) z += ((xi - model.mu[j]) / model.sd[j]) * model.b[j + 1]; });
  return 1 / (1 + Math.exp(-z));
}

/** The model for an exercise and camera view ('libId:view' first, then 'libId'), or null. */
export const modelFor = (libId, view) => REHAB_MODELS.models?.[`${libId}:${view}`] || REHAB_MODELS.models?.[libId] || null;

/**
 * Model and rules together, for one counted rep. ruleFlag: the rules found a fault in this rep.
 * Mode (chosen per exercise on the lab data, docs/rehab-model-card.md):
 *  'rules'  the rules decide; the model runs in the background and is only logged (it did not beat them).
 *  'model'  the model decides.   'stack' the model decides, with the rules' verdict as one of its inputs.
 *  'or'     a fault when either finds one.
 * unsure: the two strongly disagree (rules found a fault and p <= lo, or rules found none and p >= hi). The rep is
 * shown as "not sure, check the replay": never counted clean, never counted as a fault.
 * demote: the rules' faults are not counted for this rep (the model cleared it, or it is unsure); they are kept as
 * replay notes, not dropped.
 */
export function judgeRep(libId, view, rows, ruleFlag) {
  const M = modelFor(libId, view); if (!M || rows.length < 5) return null;
  const p = predict(M, repFeatures(rows), ruleFlag ? 1 : 0), modelFlag = p >= M.thr;
  const base = { p: Math.round(p * 1000) / 1000, modelFlag, ruleFlag: !!ruleFlag, mode: M.mode, version: REHAB_MODELS.version };
  if (M.mode === 'rules') return { ...base, flagged: !!ruleFlag, unsure: false, demote: false };
  const unsure = ruleFlag ? p <= M.lo : p >= M.hi;
  const flagged = !unsure && (M.mode === 'or' ? !!ruleFlag || modelFlag : modelFlag);
  return { ...base, flagged, unsure, demote: !!ruleFlag && !flagged };
}

/** The general flag when the model sees a problem the rules didn't name. */
export const MODEL_FLAG = { id: 'model_check', priority: 3, cue: 'That one didn\'t look quite right. Slow down and move through your full, comfortable range.', yes: 'That looked smooth.',
  tag: 'Check this rep', wrong: 'Didn\'t look quite right', why: 'The form model trained on physio-labelled reps saw a pattern the specific checks didn\'t name.' };
