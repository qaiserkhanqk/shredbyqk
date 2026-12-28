// The first eligible action, one rule for everyone (V300 audit, Phase 3, 18 Dec 2026). Pure: the caller passes S and
// the clock. tests/firstaction.test.mjs.
//
// Before this file, acquisition success (js/acquisition.js firstSuccessIn) and the lifecycle (js/usage.js) each had
// their own idea of "the person did something": acquisition counted any set or calm entry that was not a demo, so an
// aborted set, an unfinished breathing timer or a deleted meal could count as an acquisition success, while the cohort
// report did not. Now acquisition success, the lifecycle's first_action, meaningful days and the cohort report all read
// eligibleActions() below, so they cannot disagree.
//
// An eligible action is completed work with a real, already-happened timestamp (js/evidence.js validRecord/validSet):
//   workout  a valid logged set (js/evidence.js validSet: real reps, seconds or distance; not demo, preview, aborted or
//            a warm-up) that is not deleted and belongs to a session js/evidence.js sessionIndex still describes
//            (deleted sessions gone). Its time is the set's own; its day is the session's intended day.
//            A session that ended in a safety stop is not an action [J] (owner judgement, 18 Dec 2026: stopping because
//            something felt wrong is the right call, but it is not "first success"). An ordinary stop with real sets
//            still counts: the work happened, and Home's wins already say "your work is saved".
//   class    a follow-along class or routine (saved only when finished)
//   move     an easy-movement timer run to its end (js/quickstart.js moveRecord writes nothing when stopped early)
//   calm     a calm break that finished (js/evidence.js calmFinished: not aborted, not ended early, not zero minutes)
//   meal     a genuine food log entry (it names a food, ref) that is not demo, preview, aborted, invalid or deleted
//   rehab    a completed prescribed rehab session, at its own time (js/evidence.js rehabEvents: a session check-in, or a
//            workout's rehab sets; the two together are one session). Its sets are then not a 'workout' as well.
// Never an action: opening a screen, choosing a route, a notification, a wearable import alone, a self-report
// ("did you train?" yes), a pain or morning note, demo or preview data.
import { keyOf, validSet, validRecord, foodWhy, calmFinished, rehabEvents, sessionIndex, kindOf } from './evidence.js';

export const ACTION_KINDS = Object.freeze(['workout', 'class', 'move', 'calm', 'meal', 'rehab']);
const NOT_ACTION = new Set(['safety-stop']); // [J] see above

/** A genuine meal: a real, undeleted food entry that names a food. 19 Dec 2026 (journey brief check 22): the same food
 *  rule as js/evidence.js foodWhy, so a zero or negative portion is not an activation, as it is not evidence anywhere
 *  else. Calories are not required: a deliberate calorie-free log still counts, with no invented numbers. */
export const genuineMeal = (e, now = Date.now()) => foodWhy(e, now) === null && !!e.ref;
/** An easy-movement timer that ran to its end. */
export const finishedMove = (m, now = Date.now()) => validRecord(m, now) && Number(m.minutes) > 0;

/** Every eligible action, oldest first: [{ kind, at, day }]. day is the calendar day it counts on (a workout keeps its
 *  intended day, so one that crossed midnight stays on the day it started). Nothing about what was done. */
export function eligibleActions(S = {}, { now = Date.now(), tz } = {}) {
  const out = [], add = (kind, at, day) => { if (Number.isFinite(at)) out.push({ kind, at, day: day || keyOf(at, tz) }); };
  const idx = sessionIndex(S, '0000-00-00', '9999-99-99', { now, tz }), groups = new Map();
  for (const xs of Object.values(idx)) for (const x of xs) {
    if (NOT_ACTION.has(x.outcome)) continue;
    if (x.sources.includes('sets')) groups.set(x.id, x);
    else if (x.kind === 'class' && x.sources.includes('class')) add('class', x.start, x.day);
  }
  const rehab = rehabEvents(S, { now, tz, index: idx }), asRehab = new Set(rehab.filter(e => e.source === 'sets').map(e => e.id));
  // Each set finds its session the way sessionIndex groups them (workout id, or the legacy day-and-kind group).
  const id = v => (typeof v === 'string' && /^[\w.:~-]{1,128}$/.test(v) ? v : null);
  for (const s of S.sessions || []) {
    if (!validSet(s, now) || s.deleted || s.deletedAt) continue;
    const g = groups.get(id(s.sameWorkoutAs) || id(s.workoutId) || `legacy:${keyOf(s.at, tz)}:${kindOf(s)}`);
    if (g && !(s.rehab === true && asRehab.has(g.id))) add('workout', +s.at, g.day);
  }
  for (const m of S.easyMoves || []) if (finishedMove(m, now)) add('move', +m.at);
  for (const c of S.calm || []) if (calmFinished(c, now)) add('calm', +c.at);
  for (const e of S.food?.log || []) if (genuineMeal(e, now)) add('meal', +e.at);
  for (const e of rehab) add('rehab', e.at, e.day);
  return out.sort((a, b) => a.at - b.at || ACTION_KINDS.indexOf(a.kind) - ACTION_KINDS.indexOf(b.kind));
}

/** The first eligible action at or after `since` (ms), or null. This is the one selector for acquisition success,
 *  onboarding activation and the lifecycle's first_action. Records dated before `since` (a restored backup, another
 *  person's earlier use of a shared phone, an import of old history) are never a first action. */
export function firstEligibleAction(S = {}, { since = -Infinity, now = Date.now(), tz } = {}) {
  return eligibleActions(S, { now, tz }).find(a => a.at >= since) || null;
}

/** A stable key for one action, so it is credited once however many times it is looked at. */
export const actionKey = a => (a ? `${a.kind}:${a.at}` : null);

/** Days with an eligible action (sorted day keys). */
export const actionDays = (S = {}, opts = {}) => [...new Set(eligibleActions(S, opts).map(a => a.day))].sort();

/** Acquisition routes that are quick starts, mapped to js/usage.js QUICK_KINDS. 'try' only opens the choices and
 *  'plan' is the sign-up (its own milestone), so neither is a quick start by itself. */
export const ROUTE_QUICK = Object.freeze({ strength: 'strength', move: 'move', calm: 'quiet', meal: 'meal' });
