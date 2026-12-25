// Injury & Recovery brief, section 05 (camera helper, 25 Dec 2026): where the plan starts.
//
// The movement check shows how the person moves today. Where the plan starts is a separate decision. Starting later
// than the first phase needs a reviewed entry table for that condition: which checks, which cuts, which margins, who
// approved it. NO SUCH TABLE EXISTS YET, so ENTRY_TABLES is empty and every programme starts in its first phase, as
// before. The switch irLaterEntryPreview (js/launch-flags.js, default off) only lets the app SHOW a proposal; even
// with it on, with no table the proposal is the first phase. Nothing here commits a phase: commit is always false and
// the person confirms on the plan screen as today.
// Pure. Tested by tests/ir-entry.test.mjs.
import { proposeStart } from './ir-camera-entry.js';

/** condition id → a reviewed entry protocol (the shape js/ir-camera-entry.js proposeStart reads). Empty on purpose:
 *  a clinician fills and signs one per condition (docs/injury-recovery/camera.md). Never fill it from a test fixture. */
export const ENTRY_TABLES = Object.freeze({});

/**
 * The start the app may show. Returns { phaseIndex: 0, source: 'first-phase', proposal } unless the switch is on, a
 * signed table exists for the condition and proposeStart returns a preview. proposal is kept for the "Why this plan?"
 * details and for tests; it never changes the phase by itself.
 */
export function startFor({ on = false, condition = '', input = null, tables = ENTRY_TABLES } = {}) {
  const first = why => ({ phaseIndex: 0, source: 'first-phase', why, proposal: null, commit: false });
  if (!on) return first('switch-off');
  const table = tables[condition];
  if (!table) return first('no-entry-table');
  const p = proposeStart({ ...(input || {}), protocol: table });
  if (p.state !== 'preview' || !Number.isInteger(p.phaseIndex)) return { ...first(p.state), proposal: p };
  return { phaseIndex: p.phaseIndex, source: p.phaseIndex > 0 ? 'entry-table' : 'first-phase', why: p.reason, proposal: p, commit: false };
}

/** Plain words for the two things the plan screen keeps apart. deg: a number or null. */
export const aboutToday = (name, deg) => (deg == null || !Number.isFinite(deg) ? `${name}: not measured` : `${name}: about ${Math.round(deg)}° today`);
