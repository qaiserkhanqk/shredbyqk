// Form score and the "N clean" line for the Progress screen (js/app.js). Pure; tested by tests/formscore.test.mjs.
// A set only counts when the camera judged it: it has a number of reps and a number of clean reps, and it wasn't
// hand-logged, hand-corrected or guided. Sets saved by the app always have both numbers, but an imported backup, old
// data or demo data can hold a set without a clean count; before this guard that showed "NaN%" and "undefined clean"
// (uxclean round 2, 2026-12-11).

const num = v => typeof v === 'number' && Number.isFinite(v);

/** Sets the camera judged, so they can go into a form score. Demo sets never do (19 Dec 2026). */
export const judged = s => !!s && !s.demo && !s.guided && !s.edited && !s.manual && num(s.reps) && s.reps > 0 && num(s.good);

/** How much of the camera-counted work was actually judged before a percentage may be shown [J] (journey brief check
 *  09, 19 Dec 2026): at least half the reps. The Finish screen also needs at least 5 judged reps, as before.
 *  PROVISIONAL [J] (QK decision E, 20 Dec 2026): the half-the-reps threshold is a judgement with no published source,
 *  kept pending real-world validation (compare camera judgements with a coach's on recorded sets before changing it).
 *  Reps the camera could not judge are poor visibility, never poor technique: they lower coverage, never the score,
 *  and never hold back progression (js/progression.js judge treats an unshown score as no evidence, not a fault). */
export const FORM_COVERAGE = Object.freeze({ minShare: 0.5, finishMinReps: 5, provisional: true, basis: '[J] provisional, pending real-world validation' });

/**
 * The ONE form tally over a list of sets, read by the Progress screen (formScore) and the Finish screen
 * (js/volume.js workoutSummary): { counted, assessed, clean, coverage, score, adequate }.
 *   counted   reps on camera-judged sets; assessed: those reps minus the ones the camera could not judge (s.unsure)
 *   score     clean / assessed as a percentage (unknown is not "bad"), or null when nothing was assessed
 *   adequate  assessed reps cover at least FORM_COVERAGE.minShare of counted reps (and minReps, when given)
 * Before 19 Dec 2026 the Finish screen divided clean reps by ALL reps, so 8 clean + 2 not judged read 80% on Finish
 * and 100% on Progress.
 */
export function formCoverage(list, { minReps = 1 } = {}) {
  const xs = (list || []).filter(judged);
  const counted = xs.reduce((a, s) => a + s.reps, 0), assessed = xs.reduce((a, s) => a + judgedReps(s), 0);
  const clean = xs.reduce((a, s) => a + Math.max(0, Math.min(s.good, judgedReps(s))), 0);
  const coverage = counted ? assessed / counted : null;
  return { counted, assessed, clean, coverage, score: assessed ? Math.round(clean / assessed * 100) : null,
    adequate: assessed >= Math.max(1, minReps) && coverage >= FORM_COVERAGE.minShare };
}

/** Clean reps as a percentage of judged reps, or null when there are none or too few were judged (the screen shows "–"). */
export function formScore(list) {
  // 14 Dec 2026: reps the camera counted but could not judge (s.unsure) are left out of the score: unknown is not "bad".
  const c = formCoverage(list);
  return c.adequate ? c.score : null;
}

/** Reps of a saved set the camera judged: all reps minus the ones it counted but could not see well enough to judge. */
export function judgedReps(s) {
  const u = num(s?.unsure) && s.unsure > 0 ? s.unsure : 0;
  return Math.max(0, (num(s?.reps) ? s.reps : 0) - u);
}

/**
 * The ONE tally for a set, read from the rep engine (14 Dec 2026, QK: "it said 13 clean in a row, the summary said 1").
 * The live label, the summary and the saved set all use these numbers: clean + faulty + notJudged = reps.
 */
export function setTally(engine) {
  const reps = engine?.reps || 0, clean = Math.min(engine?.goodReps || 0, reps);
  const notJudged = Math.min(reps - clean, (engine?.unsureReps || 0) + (engine?.modelUnsureReps || 0));
  const judged = reps - notJudged;
  return { reps, clean, notJudged, judged, faulty: judged - clean, score: judged ? Math.round(clean / judged * 100) : null };
}

/** The percentage one set may show (QK decision E, 20 Dec 2026): the set's score only when at least half its reps
 *  were judged (FORM_COVERAGE.minShare, provisional [J]); otherwise null, and the screen shows how many were assessed. */
export function shownSetScore(t) {
  if (!t || !t.reps || !t.judged || t.score == null) return null;
  return t.judged / t.reps >= FORM_COVERAGE.minShare ? t.score : null;
}

/** "8 of 10 reps assessed": how many reps the form figure rests on, shown with the score or in its place. */
export function assessedLine(assessed, counted) {
  if (!(counted > 0)) return '';
  return `${assessed} of ${counted} rep${counted === 1 ? '' : 's'} assessed`;
}

/** Why a form percentage is hidden, in plain words; never a verdict on technique. */
export const HIDDEN_FORM_LINE = 'Form % hidden: the camera could not see enough of the reps. That is about the view, not your technique, and it does not hold back your next weights.';

/**
 * How much of a set was in sight (30 Dec 2026): a clip whose legs were lost against a dark floor counted 3 of 5 squats and
 * still showed 100% with no warning. Frames lost before the first clear one or after the last (walking to and from the
 * phone) are not part of the set. s: { seen, lost, run }.
 */
export function formSight(s, ok) {
  const o = s || { seen: 0, lost: 0, run: 0 };
  return ok ? { seen: o.seen + 1, lost: o.lost + (o.seen ? o.run : 0), run: 0 } : { ...o, run: o.run + 1 };
}
export const SIGHT_WARN = 0.2; // [J] a fifth of the set out of sight: a rep may have gone by unseen
export const SIGHT_LINE = 'I lost sight of you for part of this set, so some reps may be missing.';
export const sightLine = s => (s?.seen && s.lost / (s.seen + s.lost) >= SIGHT_WARN ? SIGHT_LINE : '');

/** Why nothing was counted: the wrong side to the camera for at least half the frames [J], or the general tip. */
export const noRepsLine = ({ view, n = 0, wrong = 0 } = {}) => (n && wrong / n >= 0.5 && ['side', 'front'].includes(view)
  ? `No reps counted. This one needs filming from the ${view}.` : 'No reps counted. Check the camera angle in the setup tips.');

/** "12 clean" or "12 clean · 3 not judged": the words under the rep counter and in the summary. */
export function cleanLabel(t) {
  if (t.notJudged && t.faulty) return `${t.clean} clean · ${t.faulty} to work on · ${t.notJudged} not judged`; // the three add up to the reps
  return t.notJudged ? `${t.clean} clean · ${t.notJudged} not judged` : `${t.clean} clean`;
}

/**
 * Praise said once per set (14 Dec 2026, QK: "25 reps, clean, good job" on five reps in a row). A milestone is only
 * reached on a rep the engine judged clean, and each one (a lifetime tier such as 25 clean reps, or a streak of 5, 10,
 * 15, 20 in a row) is handed out once; asking again for the same one in the same set gives nothing.
 */
export class SetPraise {
  constructor(crossed) { this.crossed = crossed; this.said = new Set(); }
  /** @returns {{tier?:object, streak?:number, first3?:boolean}|null} what to celebrate after this rep event */
  after(ev, cleanBase = 0) {
    if (!ev?.clean) return null;
    const good = ev.goodReps ?? 0, tier = this.crossed ? this.crossed(cleanBase + good - 1, cleanBase + good) : null;
    if (tier && this.once('tier_' + tier.n)) return { tier };
    if (STREAK_CALLS.includes(ev.streak) && this.once('streak_' + ev.streak)) return { streak: ev.streak };
    if (ev.streak === 3 && this.once('first3')) return { first3: true };
    return null;
  }
  once(id) { if (this.said.has(id)) return false; this.said.add(id); return true; }
}
export const STREAK_CALLS = [5, 10, 15, 20];

/** The activity line's end for a camera set: "8 reps, 7 clean", or just "8 reps" when it has no clean count. */
export function repsLine(s) {
  const reps = num(s?.reps) ? s.reps : null;
  if (reps == null) return num(s?.good) ? `${s.good} clean` : '';
  if (!num(s.good)) return `${reps} reps`;
  const u = num(s.unsure) && s.unsure > 0 ? Math.min(s.unsure, reps - Math.min(s.good, reps)) : 0;
  return u ? `${reps} reps, ${s.good} clean, ${u} not judged` : `${reps} reps, ${s.good} clean`;
}
