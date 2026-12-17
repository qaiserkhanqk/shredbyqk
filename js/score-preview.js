// Optional, reversible score preview (QK complete brief, 13 Dec 2026, section 10 "Score changes stay separate").
// Published scores, their history, public ranks and Fitness Age are not touched: this is a preview the person can open
// and close. Weights: Nutrition 25 %, Training 20 %, Recovery 25 %, Activity 20 %, Brain Health 10 %.
// Missing domains are left out and the present weights renormalised, provided enough is present (coverage rule below).
// Brain credit: eligible, non-duplicated practice only. Never cycle fields, symptoms, disclosures, reaction speed,
// or sleep and movement already counted elsewhere.

export const WEIGHTS = Object.freeze({ nutrition: 0.25, training: 0.20, recovery: 0.25, activity: 0.20, brain: 0.10 });
export const MIN_COVERAGE = 0.6; // at least 60 % of the weight must be present, or no preview is shown
const FORBIDDEN_BRAIN = ['cycle', 'symptom', 'disclosure', 'reaction', 'sleep', 'steps', 'movement'];

/** Brain Health credit (0–100) from practice sessions only; anything not eligible is ignored, duplicates counted once. */
export function brainCredit(sessions = [], { target = 5 } = {}) {
  const seen = new Set(); let n = 0;
  for (const s of sessions) {
    if (!s || !s.eligible || FORBIDDEN_BRAIN.includes(s.kind) || seen.has(s.id)) continue;
    seen.add(s.id); n++;
  }
  return n ? Math.min(100, Math.round(n / target * 100)) : null;
}

/** { score, coverage, used, missing } or { score:null, reason } when coverage is too low. */
export function preview(domains = {}) {
  const used = Object.keys(WEIGHTS).filter(k => Number.isFinite(domains[k]) && domains[k] >= 0 && domains[k] <= 100);
  const coverage = used.reduce((t, k) => t + WEIGHTS[k], 0);
  const missing = Object.keys(WEIGHTS).filter(k => !used.includes(k));
  if (coverage < MIN_COVERAGE - 1e-9) return { score: null, reason: 'coverage', coverage: round2(coverage), used, missing };
  const raw = used.reduce((t, k) => t + WEIGHTS[k] * domains[k], 0) / coverage;
  return { score: Math.round(raw), coverage: round2(coverage), used, missing };
}
const round2 = x => Math.round(x * 100) / 100;

/** Plain words for the coverage line, e.g. "Based on 4 of 5 areas (Brain Health not logged yet)." */
export function coverageText(r) {
  const NAME = { nutrition: 'Nutrition', training: 'Training', recovery: 'Recovery', activity: 'Activity', brain: 'Brain Health' };
  if (r.score == null) return `Not enough logged yet for a preview (${r.used.length} of 5 areas).`;
  return r.missing.length ? `Based on ${r.used.length} of 5 areas (${r.missing.map(k => NAME[k]).join(', ')} not logged yet).` : 'Based on all 5 areas.';
}
