# Build 2: training, running, Performance Lab, form, rehab, coach training views

Branch `claude/5s2-training`, from `claude/five-star` at `da8da9b6`. 23 Dec 2026.

## Gap list (ranked by value to a member)

Checked against the code on 23 Dec, against the leaders named in the brief. "Has" means the app already does it.

| # | Gap | What a leader does | What the app did | Decision |
|---|---|---|---|---|
| 1 | Jump tracked by the best of the day | My Jump shows the mean of trials; research says the mean is the more sensitive number (PMID 27663764) | Saved and compared the best jump only | Build: save the day's average, compare average with average, keep the best as a record, keep old best-only records apart |
| 2 | Run changes were words only | Runna and TrainingPeaks hand over a changed session to accept | A poor check-in, heat or Ramadan printed a line; the session stayed the same | Build: a concrete changed session with Accept and Keep my plan |
| 3 | Two run calendars | One calendar everywhere | Run plan rolled from the start date; Hybrid drew Monday to Sunday | Build: Hybrid follows the rolling week (QK's model) |
| 4 | Rehab progression from range not wired | Sword and Hinge move a plan on from measured range with a clinician behind it | `js/rehab-guard.js` complete but never imported | Build: wired into the rehab check-in, acting only through its sign-off record; never signs anyone off for sport |
| 5 | Rehab adherence and function in one view | Kaia and Hinge show sessions done, pain trend and function | Has sessions by week and a dated trend. Function score lacked a "what changed" line and a see-your-physio line | Build: one summary line each, and a clear "see your physio when" list |
| 6 | Prescriptive condition rules only changed a sentence when signed | n/a (clinical) | Seven rules registered; a signature changed words only | Build: each rule changes the plan when signed; proved with a test-only reviewer |
| 7 | Pregnancy week unknown to training | n/a | Applied every limit all through | Build: read the week from Cycle when she has given it; limits stay the stricter ones; a by-week rule waits for a signature |
| 8 | Coach saw no training adherence; load label said "acute : chronic ratio" | TrainingPeaks shows planned against done | No adherence view; a one-set day would count as a session anywhere sessions are counted | Build: full and short sessions per week, shown apart; a short day is never called missed; load shown as change in load |
| 9 | Weekly sets per muscle not in one view; citations stale | Hevy and Fitbod show sets per muscle per week | Volume by muscle existed in parts; ACSM 2009 and older guideline years cited | Build: one weekly-sets view against the 2026 ACSM figures; citations replaced after opening each |
| 10 | Logging taps | Hevy and Strong: one tap logs a set; a changed weight carries down | Has: one tap logs a planned set; a changed weight carries to the next sets once ticked; Previous is one tap; numbers select on tap | Verified, not rebuilt. Tap counts are now fixed by a browser test so a later change cannot add taps unseen |
| 11 | Camera faults reaching correctives | n/a | To verify: every detectable fault, not only knee-cave | Verify with a test over every fault id; back rounding says 3D only |
| 12 | Performance Lab honesty | My Jump and OpenCap state method and limits | Has sample labels, method lines, own-progress-only for under-18s, retest date, report | Verify with tests; add the joint-angle line wherever an angle shows |

Already at the level of the leaders, verified, not rebuilt: one tap logs a set; rest timer starts by itself; plate calculator; last session's numbers on each row; warm-up sets; supersets; reps in reserve.

## What was built

Head of branch is in the hand-back. Each line names the file to read first.

### A member sees

1. **Jumps by the average.** A jump test now shows the average of the jumps, with the best beside it. Day-to-day readiness compares average with average. Older best-only records are kept apart and never compared with averages. A "Why the average?" fold gives the source (PMID 27663764). `js/jump-avg.js`.
2. **A changed run to accept or decline.** A poor check-in, heat, Ramadan fasting or a red rehab light now offers a concrete changed run, with the session before and after. Two buttons: accept, or keep my plan. The choice lasts for today only. A hold, a sore-area swap and a declared-condition limit still act at once. `js/run-offer.js`, `js/run-ui.js`, `js/hybrid-ui.js`.
3. **One run calendar.** The Hybrid week now rolls from the plan's start date, as the run plan does. Days are listed from the start day, with dates.
4. **Runs and heavy legs kept apart.** A key run on a lifting day carries a line: leave 3 hours or more between the two (PMID 34757594). Hybrid keeps its stricter 6-hour planning gap.
5. **Plan check on History.** One fold shows sets a week per muscle, planned beside done. Three one-line explanations: how weight goes up, when a lighter week comes, why exercises change. The plan is checked against the 2026 ACSM position stand (PMID 41843416). It reports; it changes nothing. `js/program-check.js`.
6. **Rehab.** A "When to see a physio" fold, and a line that the app never clears anyone for sport. Sessions done against planned and the dated pain and function trend were already there. `js/rehab-now-ui.js`.
7. **Form faults.** Hips rising first in a deadlift or an Olympic pull now add the same correctives as in a squat. A notice for lower-back rounding says it is read with the iPhone's 3D tracking only. `js/correctives-rules.js`.
8. **Angle limits.** Every place that prints a joint angle now says: one phone camera, rough estimate, not checked against lab equipment. `ANGLE_LINE` in `js/perflab-history.js`.
9. **Pregnancy week.** Training reads the week from Cycle when she has given it. No limit is loosened by it.

### A coach sees

10. **Full and short sessions apart.** The client card counts full sessions against the weekly goal. A short day is listed, never counted as a session and never called missed. Six weeks of history in one row. "What counts as full?" is one tap. `js/train-adherence.js` ([J]: 6 working sets or 20 minutes).
11. **Load wording.** "Change in load", never injury risk.

### Built, waits for a signature

- **Rehab progression from range** (`js/rehab-guard.js` through `js/rehab-progress.js`). Wired into the "next phase" step. It acts only when the physio's name and registration are in `RULE_SIGNOFF`. Until then it records what it would have said and changes nothing. The record was not touched.
- **Eight prescriptive training rules** (`js/train-rx.js`): the seven in `REVIEWED`, plus `pregnancy.by-week`. Each changes the plan when its entry carries a reviewer. A test-only reviewer proves each one switches on alone. The real register is empty and was not touched.
- Both are listed in `docs/clinical-review/training-rehab.md` with the reviewer blank.

### Verified, not rebuilt

- Logging: one tap logs a set; rest timer starts by itself; plates; Previous column; warm-up, drop and to-failure set types; effort in one tap; supersets; swap in two taps; note in one tap. Counts are fixed in `tests/build2-training-ui.cjs`.
- Performance Lab: a sample is labelled, stays on the phone, earns no progress and never stands correctives down; under-18s get no score against adult bands; retest is due after 6 weeks; the saved report says how each number was read. Fixed in `tests/perflab-honesty.test.mjs`.
- Correctives: all 87 camera cues have a route. 20 add correctives across seven patterns. 67 are technique cues fixed by the cue itself, listed with the reason. Fixed in `tests/fault-routes.test.mjs`. The split is [J] and is in the review sheet, section 5b.

### Found, left for QK

- Five size programmes plan under 10 sets a week for a main muscle: Band Build (triceps 9.5), Body Build (biceps 9), Dumbbell Den (chest 7.5, hamstrings 8.5), Glute Lab (back 6), Inferno (glutes 6.7). Listed, not edited: programme content is QK's.
- The rehab "Daily activities" score follows the Patient-Specific Functional Scale. Sources disagree on whether it is free to use in an app. No new questionnaire was added. QK should get written permission from the author or reword the score.
- The plan-check caption counts "done" from Monday, as the History bars always have. Only run and hybrid weeks roll from the start date.

### What code cannot do

- Sign the rehab record or any rule.
- Check phone-camera angles or jump heights against lab equipment. That needs a study.
- Give diabetes amounts. The app stores what her care team told her and shows it back.
