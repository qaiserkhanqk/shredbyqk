// Injury & Recovery brief, section 05 (camera helper, 25 Dec 2026): a retest does not ease the plan on a number alone.
//
// Reproduced before this file (the brief's replay): a knee bend of 89° (good recording) followed by 90° (fair
// recording) moved the range label from "limited" to "partial", and a loaded squat came back into the plan. One degree
// is far inside the camera's own error, and the second recording was not a good one.
//
// Two rules, both only ever more cautious than before:
//   1. A camera reading whose own grade is fair or poor is not a result. The range rules do not see it.
//   2. A later reading may EASE a range level (limited → partial → full) only when it clears that level's threshold by
//      more than the app's working error margin for that test and method (js/assess.js MEASURE_ERROR). A reading that
//      would make the plan more cautious counts at once. Until a reading clears the margin, the earlier level stays.
// The margin is the app's existing working band [J] (camera 8°, more for some joints; phone on limb 5°). It is NOT a
// separately approved repeatability margin per test: none exists yet (docs/injury-recovery/camera.md, "waits for a
// clinician"). Readings by another method, device or view are a new baseline: they are compared with the threshold and
// their own margin, never with the earlier number.
// The first reading of a test is the baseline and is taken as it is (unchanged behaviour).
// Pure. Used by js/rehab-range.js rangeLevel. Tested by tests/ir-range-hold.test.mjs.
import { errorFor } from './assess.js';

const NOT_RESULT = ['fair', 'poor'];
/** Is this stored record a camera reading that should never have counted? (older records may carry one) */
export const notAResult = t => !!t && !t.skipped && (t.method || 'camera') === 'camera' && NOT_RESULT.includes(t.level);

const rank = (rule, v) => (rule.limitedBelow != null && v < rule.limitedBelow ? 0 : rule.partialBelow != null && v < rule.partialBelow ? 1 : 2);
const floorOf = (rule, r) => (r === 2 ? (rule.partialBelow ?? rule.limitedBelow) : r === 1 ? rule.limitedBelow : null);

/**
 * The readings of one test as the range rules may see them. tests: the plan's records in time order. rule: its
 * RANGE_RULES entry. Returns { tests, cap, held }:
 *   tests  the records with "not a result" camera readings taken out (values are never changed);
 *   cap    { L, R, mid }: the highest level each side may show now (0 limited, 1 partial, 2 full), or null;
 *   held   readings kept back: { at, side, value, needs, why: 'recording' | 'within-margin' }.
 */
export function steadyReadings(tests = [], id, rule) {
  const cap = { L: null, R: null, mid: null }, held = [];
  if (!rule) return { tests, cap, held };
  const out = [];
  const see = (t, key, v) => {
    if (v == null || !Number.isFinite(v)) return;
    const now = rank(rule, v), prev = cap[key];
    if (prev == null || now <= prev) { cap[key] = now; return; } // the first reading, the same level, or more cautious
    const band = errorFor(id, t.method || 'camera');
    let r = now; while (r > prev && !(v - band >= floorOf(rule, r))) r--; // the highest level it clears by more than the margin
    cap[key] = r;
    if (r < now) held.push({ at: t.at, side: key === 'mid' ? null : key, value: v, needs: Math.ceil(floorOf(rule, r + 1) + band), why: 'within-margin' });
  };
  for (const t of tests) {
    if (t.test !== id || t.skipped) { out.push(t); continue; }
    if (notAResult(t)) { held.push({ at: t.at, side: t.side || null, value: t.value ?? null, needs: null, why: 'recording' }); continue; }
    out.push(t);
    if (t.L != null || t.R != null) { see(t, 'L', t.L); see(t, 'R', t.R); }
    else if (t.side === 'L' || t.side === 'R') see(t, t.side, t.value);
    else see(t, 'mid', t.value);
  }
  return { tests: out, cap, held };
}
export const LEVELS = Object.freeze(['limited', 'partial', 'full']);

/** One line for the person when a reading was kept back. Empty when nothing is held. */
export function heldLine(held = [], name = 'this movement') {
  const h = held[held.length - 1]; if (!h || h.why !== 'within-margin') return '';
  return `Your latest ${name} reading (about ${Math.round(h.value)}°) is close to the line, inside what the camera can tell apart. Your plan stays as it was until a clear reading of about ${h.needs}° or more.`;
}
