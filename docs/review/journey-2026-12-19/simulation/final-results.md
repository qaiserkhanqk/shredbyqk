# Journey 100,000-scenario suite: results (20 Dec 2026)

Seed 20261219, 100,000 distinct scenarios, 3 workers. Expectations (journey100k-exp-1) were fixed before any candidate ran and were not changed after seeing results.

| Build | js/ frozen from | Checksum | Scenarios failing any rule | Errors |
|---|---|---|---:|---:|
| Baseline (v307) | 22d27c26 | 83bd7d7ed4e04ea0 | 50,812 | 0 |
| All seven helpers merged | 9fb06d8a | 39dfc57440144c84 | 6,473 | 0 |
| After integrator fixes | 8fa7c5b7 | 17cdd48bc385297a | 2,883 | 0 |

The baseline checksum is identical across three separate runs (deterministic). Final pair: 66,303 rule failures fixed, 107 new, 51,929 scenarios with identical verdicts.

## Defects the suite found in the merged build, now fixed (commit 52ef6650)

| Rule | Failures at 9fb06d8a | After | Cause | Regression test |
|---|---:|---:|---|---|
| finish.membership.noAsk / finish.barrier.noAsk | 1,177 / 1,167 | 0 | "Did you train?" still asked after Finish: js/personal-model-app.js trainAsk did not read the pause/finish record | journey-integration 5–6 |
| pause.noAsk | 937 | 0 | Same, during a pause the person chose | journey-integration 7–8 |
| home.meals.notEmpty | 309 | 0 | js/homeplan.js reasonFor said "Nothing is logged yet today" when the meal count was unknown | journey-integration 1–3 |

## What still fails, by cause (all need a decision, none is an unexplained defect)

| Rule | Scenarios | Cause | Decision |
|---|---:|---|---|
| meal.activation.agrees, meal.dairy, meal.fibre.sameAsClean | 794 / 462 / 400 | Every sampled case (167 of 167) holds a portion logged with grams but no calories. The app counts it (brief: a deliberate non-calorie log may qualify); the suite treats it as invalid. 20 of the dairy cases are new for this reason. | QK: does a no-calorie portion count toward food patterns and activation? |
| sleep.both.recorded | 1,073 | A recorded night (5 h) and a typed answer (7 h) on the same night: the app shows the typed hours | QK: which wins? |
| supp.unconfirmed.noDose, supp.noAge.noDose | 452 / 345 | Supplement doses shown when age is unknown or the health question is unanswered | QK: withhold doses until answered (recommended) |
| form.assessedOnly | 87 (new) | Fewer than half the reps judged, so no form percentage is shown (brief: suppress when coverage is inadequate); the suite expects a number | QK: confirm the [J] half-the-reps threshold |
| ask.muted.recurringFollowUp | 132 | Suite mutes a topic key ("recurring") the app never uses; no screen in the app mutes this question | None: instrument mismatch, reported, app unchanged |
