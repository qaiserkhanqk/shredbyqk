// Daily posture routine (QK, 2026-12-03): the posture check at sign-up turns what the camera saw into a few minutes of
// daily work: 1–2 sets of the exercises that match each finding (upper back for rounded shoulders, glutes and hip
// flexors for a sway-back). Shoulders and hips both uneven gets no exercises, only a physio referral (compliance review). A screen, not a diagnosis. Pure; tested by
// tests/posturefix.test.mjs.

// Findings that need the most attention come first; the rest keep the order the scan gave them.
import { localDay } from './local-day.js'; // the phone's own calendar day, not the UTC day (25 Dec 2026)
const PRIORITY = ['Forward head posture', 'Rounded shoulders', 'Upper back looks', 'Hips pushed forward', 'Lower back looks', 'Back looks flatter', 'Hip tilt', 'Uneven shoulders'];
const rank = f => { const i = PRIORITY.findIndex(p => f.title.startsWith(p)); return i < 0 ? PRIORITY.length : i; };

/** Up to `max` exercises ([libraryId, dose]), no repeats, from the findings that carry ids. */
export function postureRoutine(findings = [], max = 4) {
  const out = [], seen = new Set();
  const sorted = findings.filter(f => !f.good && f.ids?.length).map((f, i) => ({ f, i })).sort((a, b) => rank(a.f) - rank(b.f) || a.i - b.i);
  // One from each finding first, so every problem gets something; then fill up.
  for (const pass of [0, 1, 2]) for (const { f } of sorted) {
    const it = f.ids[pass]; if (!it || seen.has(it[0]) || out.length >= max) continue;
    seen.add(it[0]); out.push(it);
  }
  return out;
}

/** True when any finding says a physio should look (the camera can't tell posture habits from a spine curve). */
export const needsPhysio = findings => findings.some(f => f.physio);

/** Days in a row the fix was done, ending today or yesterday. `done` is a set of 'YYYY-MM-DD'. */
export function streak(done = [], now = new Date()) {
  const has = new Set(done); let n = 0; const d = new Date(now);
  if (!has.has(localDay(d))) d.setDate(d.getDate() - 1);
  while (has.has(localDay(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
