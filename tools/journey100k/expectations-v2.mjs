// journey100k: APPROVED v2 expectations (20 Dec 2026). The original set (expectations.mjs, journey100k-exp-1) is NOT
// edited: it was fixed before any candidate ran and every earlier result is reported against it. This file applies
// QK's product decisions A-E (pre-launch brief, 20 Dec 2026) on top of it, so one run can be reported against both.
//
// Why each change (dated 20 Dec 2026, QK's decisions as given in the pre-launch brief):
//   C  meal.evidence   "A real, intentional food entry with a valid positive portion but no calorie data may count for
//                      engagement and food patterns where the data exists. Never invent calories." exp-1 treated such
//                      an entry ('noKcal') as invalid for dairy, fibre and activation; v2 counts it there, and adds
//                      meal.noKcal.notInvented: the day's calories stay unknown (flagged), never a number for it.
//   E  workout.form    "Keep the provisional rule that hides a form percentage when fewer than half the reps can be
//                      judged reliably; show how many reps were assessed; poor camera visibility is never poor
//                      technique and never holds back progression." exp-1 wanted a percentage whenever any rep was
//                      judged; v2 wants null below half [J, provisional], the assessed count on Progress and Finish, and
//                      no hold on progression when coverage is low.
//   D  sleep.source    exp-1's [derived] rule "a recorded night beats a typed one" is now QK's rule; v2 adds that an
//                      explicit correction of the device's night wins (sleep.both.correctionWins).
//   A  exit.finish     "A client who finished their goal and resumes meaningful activity counts as reactivated. Opening
//                      the app does not." v2 adds finish.open.notReactivated and finish.resume.reactivated.
//   B  (partial nutrition days) has no family in this generator; it is covered by unit tests only (said in the report).
// Every exp-1 rule not named above is kept unchanged (same id, same test). Rules new in v2 carry the 'v2' source tag.
// Like exp-1, this file imports nothing from js/ (tests/journey100k-expectations.test.mjs checks both files).
import { expect as expectV1, MEASURES, mealPlan } from './expectations.mjs';

export const EXP_VERSION = 'journey100k-exp-2-approved-20261220';
export { MEASURES };
export const FORM_MIN_SHARE = 0.5; // QK decision E: provisional [J] half-the-reps threshold, pending real-world validation

const R = (id, measure, src, want, test, ce = false) => ({ id, measure, src, want, test, ce });
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** v2 meal list: as exp-1, but an entry with a positive portion and no calorie data is valid (decision C). */
export function mealPlan2(sc) {
  return mealPlan(sc).map(e => (e.kind === 'noKcal' ? { ...e, valid: e.grams > 0 } : e));
}

const OVERRIDE = {
  'meal.evidence'(sc, v1) {
    const { p } = sc, food = p.food, plan = mealPlan2(sc), valid = plan.filter(e => e.valid);
    const uniq = [...new Map(valid.map(e => [e.id, e])).values()], anyFood = plan.length > 0;
    const dairyWant = food !== 'milk' ? (uniq.length ? 0 : anyFood ? 'null-or-0' : null) : uniq.length ? uniq.reduce((a, e) => a + e.grams, 0) : 'null-or-0';
    const dupe = plan.some(e => e.kind === 'dupe'), m = dupe ? 'duplicate' : 'falseCredit';
    const src = 'v2 (QK decision C, 20 Dec 2026): a no-calorie entry with a positive portion counts where its data exists';
    const out = [
      R('meal.dairy', m, src + '; checks 24-25', dairyWant, o => dairyWant === 'null-or-0' ? (o.dairy == null || o.dairy === 0) : o.dairy === dairyWant),
      R('meal.fibre.sameAsClean', m, src + '; check 25 (metamorphic, v2 clean log)', 'same as v2 clean log', o => o.fibreAll === o.fibreClean2),
      R('meal.activation.agrees', 'falseCredit', src + '; check 22 (activation counts exactly the v2-valid entries)', plan.map(e => e.valid), o => Array.isArray(o.genuine) && eq(o.genuine, plan.map(e => e.valid))),
    ];
    if (plan.some(e => e.kind === 'noKcal' && e.valid)) out.push(R('meal.noKcal.notInvented', 'incorrectReport', 'v2 (QK decision C): never invent calories; the day says some calories are unknown', 'finite known total, unknown >= 1', o => typeof o.kcalDay === 'number' && Number.isFinite(o.kcalDay) && o.kcalUnknown >= 1));
    return out;
  },
  'workout.form'(sc) {
    const xs = sc.p.sets.filter(s => !s.manual);
    const counted = xs.reduce((a, s) => a + s.reps, 0), assessed = xs.reduce((a, s) => a + s.reps - s.unsure, 0);
    const good = xs.reduce((a, s) => a + Math.min(s.good, s.reps - s.unsure), 0);
    const adequate = assessed > 0 && assessed / counted >= FORM_MIN_SHARE;
    const want = adequate ? Math.round(good / assessed * 100) : null;
    const src = 'v2 (QK decision E, 20 Dec 2026): percentage hidden below half the reps judged [J, provisional]';
    const out = [
      R('form.assessedOnly', 'incorrectReport', src + '; check 09', want, o => o.form === want),
      R('form.finishAgrees', 'conflict', src + '; check 09 (Finish and Progress agree; Finish may also need 5 reps)', want, o => o.finish == null || o.finish === want),
      R('form.assessedCount', 'incorrectReport', 'v2 (QK decision E): show how many reps were assessed', assessed, o => o.assessed === assessed && (counted === 0 || o.finishAssessed === assessed)),
    ];
    if (counted > 0 && !adequate) out.push(R('form.visibilityNoHold', 'conflict', 'v2 (QK decision E): poor camera visibility never holds back progression', true, o => o.cleanOk === true));
    return out;
  },
  'sleep.source'(sc, v1) {
    if (sc.p.mode !== 'both') return v1;
    const man = sc.p.manualMins / 60;
    return [...v1, R('sleep.both.correctionWins', 'ignoredPref', 'v2 (QK decision D, 20 Dec 2026): an explicit correction of a wrong device night wins', man, o => o.correctedValue === man)];
  },
  'exit.finish'(sc, v1) {
    const { p } = sc;
    if (p.path !== 'barrier' && p.path !== 'membership') return v1;
    const src = 'v2 (QK decision A, 20 Dec 2026): finished, then resumed meaningful activity = reactivated; opening the app is not';
    return [...v1,
      R('finish.open.notReactivated', 'falseCredit', src, 'graduated', o => o.stateAfterOpen === 'graduated'),
      R('finish.resume.reactivated', 'incorrectReport', src, 'reactivated', o => o.stateAfterTrain === 'reactivated'),
    ];
  },
};

export function expect(sc) { const v1 = expectV1(sc), f = OVERRIDE[sc.family]; return f ? f(sc, v1) : v1; }
export function judge(sc, obs) {
  return expect(sc).map(r => { let ok; try { ok = !!r.test(obs); } catch { ok = false; } return { id: r.id, measure: r.measure, ce: r.ce, ok, want: r.want, src: r.src }; });
}
/** Rule ids whose meaning changed (same id, different test) or that are new in v2: reported separately. */
export const CHANGED_RULES = Object.freeze(['meal.dairy', 'meal.fibre.sameAsClean', 'meal.activation.agrees', 'form.assessedOnly', 'form.finishAgrees']);
export const NEW_RULES = Object.freeze(['meal.noKcal.notInvented', 'form.assessedCount', 'form.visibilityNoHold', 'sleep.both.correctionWins', 'finish.open.notReactivated', 'finish.resume.reactivated']);
