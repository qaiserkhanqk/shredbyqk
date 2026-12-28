// What Muhammad knows about today's health picture when he answers on the phone (23 Dec 2026 audit,
// fixes-mind-cycle.md §8). js/app.js assistCtx() had `rehab: null` hard-coded and passed no conditions, medicines,
// cycle status, daily decision or hold, so he could describe a full session on a day the app had made a rest day.
//
// Privacy. This object is built and read ON THE PHONE (js/assist.js replies are templates; no model call). It is
// minimised anyway, so it stays safe if a later change sends it somewhere:
//   - conditions: ids and labels from js/health-profile.js only (what she declared). Never a blood value.
//   - medicines: whether she takes any and how many. Never the names.
//   - rehab: the programme's name and phase number. Never pain scores or notes.
//   - cycle: one boolean ("a harder day today"), and only when Cycle tracking is on and she agreed there
//     (js/cycle-care.js snapshot, memory only). Never dates, flow, phase or pregnancy.
//   - today: the day's decision as the lines already shown on Home, and whether today is a hold.
//   - never: mood notes, mood faces, PHQ answers, blood values, genetic data, skin or hair photos.
import { healthFlagsOf, CONDITIONS } from './health-profile.js';

const LABEL = Object.fromEntries(CONDITIONS.map(c => [c.id, c.label]));
export const NEVER_KEYS = Object.freeze(['note', 'notes', 'moodLog', 'mood', 'phq', 'bloods', 'markers', 'value', 'values', 'dna', 'genes', 'genetic', 'periods', 'flow', 'cyclePhase', 'cycleDay']);

/**
 * @param S app state
 * @param o { adjust: todayAdjust() result | null, brain: decideToday() result | null, rehab: {name, phase, phases} | null,
 *            cycleHardDay: boolean | null (null = not allowed or not tracking) }
 */
export function coachFacts(S, o = {}) {
  const flags = [...healthFlagsOf(S)].filter(id => LABEL[id] && id !== 'meds'); // medicines are counted below, never named
  const meds = S?.profile?.meds, medCount = Array.isArray(meds) ? meds.filter(Boolean).length : (typeof meds === 'string' && meds.trim() ? meds.split(/[,;\n]+/).filter(x => x.trim()).length : 0);
  const a = o.adjust || null, d = o.brain || null;
  const changes = (d?.changes || []).filter(c => !c.undone && !c.private).map(c => String(c.text || '').slice(0, 80)).slice(0, 3);
  return {
    conditions: flags.map(id => ({ id, label: LABEL[id] })),
    answered: S?.profile?.healthAnswered !== false && (flags.length > 0 || S?.profile?.healthAnswered === true),
    medicines: { any: medCount > 0, count: medCount },
    rehab: o.rehab ? { name: String(o.rehab.name || ''), phase: +o.rehab.phase || 1, phases: +o.rehab.phases || null } : null,
    cycle: o.cycleHardDay == null ? null : { hardDay: !!o.cycleHardDay },
    today: { hold: !!(a?.hold || d?.hold), lighter: !!(a && (a.load ?? 1) < 1), reason: a?.note ? String(a.note).slice(0, 200) : null, changes },
  };
}

/** One short line Muhammad adds to a workout answer, or null. Holds first; then rehab; then "lighter today". */
export function healthLine(f) {
  if (!f) return null;
  if (f.today?.hold) return 'hold';
  if (f.rehab) return 'rehab';
  if (f.today?.lighter) return 'lighter';
  return null;
}
