// Fitness Age: one word for the direction of her or his own saved checks (27 Dec 2026). Pure. It reads the history that
// js/lg-history.js already keeps and changes no result, group or record.
//
// Like for like only, the rule js/lg-lead.js and js/lg-month.js already use: a changed activity answer is not a change in
// the body, and older Yes/No records are never compared. The newest check is set against the middle (median) of the earlier ones.
//
// [J] STEADY. The code holds no figure for how much this estimate moves when the same person repeats it. VO2_SEE
// (js/longevity.js) is how far a lab test may sit from the estimate across people; as a band here it would call almost
// every real change steady, so it is not used. Instead: a slip of 2 cm with the tape and 5 beats with the pulse, both at
// once, through the study's own equation. About 1.5 mL/kg/min for men and 1.1 for women.
// [J] RESULTS, DAYS, YEAR: at least 3 checks on different days, 28 days or more from first to last, within a year.
import { EQ } from './fitnessage.js';

export const SLIP = Object.freeze({ waistCm: 2, rhr: 5 });
export const RESULTS = 3, DAYS = 28, YEAR = 365;
export const steadyBand = sex => (EQ[sex] ? EQ[sex].waist * SLIP.waistCm + EQ[sex].rhr * SLIP.rhr : null);
export const WORDS = Object.freeze({ younger: 'Getting younger', steady: 'Steady', older: 'Getting older' });

const dayNo = d => Date.parse(`${d}T12:00:00Z`) / 864e5;
const median = xs => { const s = [...xs].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
/** c: currentFit() of js/lg-history.js. Returns 'younger' | 'steady' | 'older', or null when there is too little to say. */
export function fitDirection(c) {
  const now = c?.record, d = now?.result?.detail;
  if (c?.result?.status !== 'ready' || !d?.band || !now.day || !Number.isFinite(d.ecrf)) return null;
  const band = steadyBand(d.sexReference); if (band === null) return null;
  const byDay = new Map(); // the last check of each day
  for (const r of c.history || []) { const x = r.result?.detail;
    if (r.result?.status === 'ready' && r.day && r.day < now.day && dayNo(now.day) - dayNo(r.day) <= YEAR && x.pa === d.pa && x.sexReference === d.sexReference && Number.isFinite(x.ecrf)) byDay.set(r.day, x.ecrf); }
  if (byDay.size < RESULTS - 1 || dayNo(now.day) - Math.min(...[...byDay.keys()].map(dayNo)) < DAYS) return null;
  const change = d.ecrf - median(byDay.values()); // higher estimated fitness is a younger group
  return Math.abs(change) <= band + 1e-9 ? 'steady' : change > 0 ? 'younger' : 'older';
}
