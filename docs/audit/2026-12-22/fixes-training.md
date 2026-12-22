# Fixes: training, load, form checks, Performance Lab, running, rehab's effect on training

Branch `claude/5s-fix-training`, 23 Dec 2026. Audit report: `02-training-performance-rehab.md`. Research: `R1-sport-science-rehab.md`.
Rules awaiting a named clinician: `docs/clinical-review/training-rehab.md` (built from the code by `node tools/training-review.mjs`).

No clinician's name, registration or approval was recorded. `RULE_SIGNOFF` in `js/rehab-guard.js` was not touched.

## What was fixed

| # | Finding | Fix | Files |
|---|---|---|---|
| 1 | An active rehab programme did not change the gym session | The session now works around the programme's area (swaps or leaves out exercises that load it), adds no sets while the programme runs, goes lighter after a red pain light, and holds (rehab and mobility only) when the programme is paused or a warning sign is open | `js/train-guard.js`, `js/personal.js`, `js/app.js` hooks |
| 2 | The sign-up injury answer ("Knee", "Lower back") was dropped | Labels are mapped to the builder's keys wherever read, and stay applied after sign-up. Both the label form and a lower-case key are accepted | `js/train-guard.js areaKeys/painAreas`, `js/programs.js`, `js/goals.js` |
| 3 | Beginner protections read a field sign-up never wrote | One `isBeginner()` honours sign-up ("starting") and Profile ("new"). An explicit Profile answer wins | `js/train-guard.js`, `js/personal.js cautious`, 7 call sites in `js/app.js` |
| 4 | Sore-area map had six areas; a sore knee left squats, leg press and running in | Six more areas (ankle or foot, shin, calf, hamstring, groin, neck or upper back; wrist and elbow already existed). A sore knee now also changes squats, the leg press, knee extensions and running, and is given hip-led swaps | `js/personal.js PAIN` |
| 5 | Camera "knees moving in" never reached the correctives | The corrective engine reads the screening cues saved as `checks` as well as `faults`, with the same confirm rule and notice | `js/weaklinks.js` |
| 6 | Medical conditions did nothing in training | Safer-by-default guards act now; prescriptive rules are written and registered but do not act (see below). Performance Lab all-out tests respect the same guards. 16 and 17 year olds get no adult bands | `js/train-guard.js`, `js/health-profile.js`, `js/combine/*`, `js/app.js` |
| 7 | Three load-spike rules; Home and the session changer read different inputs | One function, one threshold (1.3), one load list (rated sessions, ticked runs, rehab sessions as flagged estimates). Home, the session changer and Today's step share one `readyArgs()` | `js/loadone.js`, `js/load.js`, `js/brain-rules.js`, `js/brain-signals.js`, `js/trainload.js`, `js/coachperf.js`, `js/app.js` |
| 8 | Performance Lab said "sent" when it saved locally; sample wording | "Saved on this phone. It has not been sent to a coach." whenever nothing left the phone. The sample button now reads "Try a sample (invented numbers)" | `js/perflab.js`, `js/perflab-ui.js`, `js/combine/ui.js` |
| 9 | The run plan ignored rehab, readiness, heat and Ramadan; Home showed hybrid week 1 for ever | Today's run reads the activity gate, sore areas, condition guards, check-in level, rehab light, Ramadan mode and the heat signal. Home and the Hybrid screen use one week number | `js/run-guard.js`, `js/run-ui.js`, `js/hybrid.js`, `js/hybrid-ui.js`, `js/app.js` |
| 10 | Pregnancy and postpartum guards | Complete as in 6. `CYCLE_AUTO_LIGHTER` is still `false` (not touched) | `js/train-guard.js` |
| 11 | Learning | Swaps she keeps are made for her after 3 days; her usual finishing length is offered after 4 short sessions. Both reversible, neither can pass a hold or a guard | `js/train-learn.js`, `js/app.js` hooks |
| 12 | Rehab sign-off record | Not filled. Every rule is listed for one signing | `docs/clinical-review/training-rehab.md` |
| 13 | Ease | Condition notes sit behind one fold; run notes are at most three lines; no new screen | – |

## Member-visible behaviour changes

1. With a rehab programme running, gym exercises that load that area are swapped or left out, and two gentle moves for the area are added. No sets are added that week.
2. Rehab programme paused for a warning sign, or a warning sign still open: Today's gym session shows only rehab and mobility items, with "Your rehab is paused for a safety check, so there are no weights today."
3. Rehab pain over its limit last time: today is 10% lighter with one set fewer on the extras.
4. The sign-up answer "anything we should work around" now changes the plan and the programme recommended at sign-up.
5. Someone who chose "starting" at sign-up now gets the beginner protections (cautious first month, 10% cap, last-set rule, start weights) without visiting Profile.
6. Profile shows 12 sore-area chips instead of 6.
7. Ticking "Knee" now also swaps squats, leg press, knee extensions and runs (members who already ticked it will see their plan change).
8. Knees moving in on camera in two sets adds knee correctives to the plan with the usual notice.
9. Declared blood pressure or heart condition (no clearance recorded): sets under 8 reps become 8 to 12, no added sets, no all-out Performance Lab tests, a breathing line.
10. Pregnant: no moves lying on the back, jumps, Olympic lifts or fall-prone moves; 8 reps or more; no all-out tests. After a birth: no jumps or heavy sets until she records clearance.
11. Osteoporosis (or the bone-health rehab programme): no sit-ups, crunches, loaded twists or toe-touch stretches; no all-out tests.
12. Replaced joint: no jumping or running items. Asthma and insulin or sulfonylurea: one line each. 65 and over: no all-out tests.
13. A fold under the readiness note, "For your health", lists what was changed and, for prescriptive rules, one general-information line ending "ask your doctor".
14. Load lines read "Your week is X% above your recent weeks", never "injury risk". Short-sleep lines offer a lighter session.
15. The brain's load rule and the coach's load alert now fire above 1.3 (was 1.5).
16. Performance Lab: 16 and 17 year olds are no longer scored on adult bands ("Under 18: your own progress counts"). A blocked all-out test says why.
17. Performance Lab, not in a club: "Saved on this phone. It has not been sent to a coach." The button is now "Save my whole-body report for my coach".
18. Run plan: one short card for today when something applies (no run, swap the run, or an offer).
19. Home's hybrid day follows the plan's real week, not week 1.
20. "You usually pick this" swaps, with "Stop swapping …". "You usually stop at about N minutes. Use N today?" with "Not now".

## Not fixed, and why

- **`js/rehab-guard.js` still has no runtime importer.** Its functions decide rehab progression from range measurements; wiring them into the rehab screens changes clinical flow and belongs with the physio's review. The gym session uses the records that guard already relies on (paused programme, open warning sign, pain light).
- **Session-length learning is offer-only and untested in the browser.** The offer line and its two buttons are covered by unit tests of the rule, not by a browser test.
- **The run-plan card (`#runGuard`) has unit tests for its rule and the existing running browser test passes, but no browser test asserts the card itself.**
- **Clearance has no screen.** The guards read `exerciseCleared` (a health flag or `profile.exerciseCleared`), but Settings and sign-up are the journey helper's. Until a tick exists, the blood-pressure, heart and postpartum guards cannot be lifted by the member.
- **New condition ids have no chips** (`osteoporosis`, `jointReplacement`, `arthritis`, `insulin`, `sulfonylurea`). They are registered in `CONDITIONS` with `ask: false`; the journey helper decides whether to offer them. Until then they act only via the matching rehab programme or the existing diabetes-medicine tick.
- **Pregnancy week is not known to training**, so "no lying on the back" applies for the whole pregnancy (the safer reading).
- **Run and hybrid calendars.** QK settled on 13 Dec 2026 that run plans use a rolling week from the start date. That stands. What was fixed is the defect inside it (Home always computed week 1). Hybrid still lays its days out Monday to Sunday.
- **The run plan's sessions are not rewritten** by readiness, heat or Ramadan; the member gets an offer in words. A poor check-in offers, it does not force (QK, 22 Dec).
- **Jump tracking uses best-of-day**, where research prefers the average of jumps (PMID 27663764). Changing it touches the jump history, readiness baseline and Combine; too large for this pass.
- **The 15% left-right gap** stays, labelled [J] in code and listed for review (PMID 28767317: no evidence base).
- **Stale citations** (ACSM 2009, Achilles 2018, rotator cuff) are not in any file this pass touched; not searched for elsewhere.
- **Demo club sample athletes** remain in the local Performance Lab database for the coach demo; they are labelled as samples and are not shown as the member's results.

## Rules and thresholds, and their basis

Every number added is [J] unless a PMID is given; all PMIDs were checked on PubMed on 22 Dec 2026. One PMID recalled from memory was wrong and was corrected before use (Swanson 2009 is 19698910). For ACOG 804 (supine, contact, fall-prone activities), ATS exercise-induced bronchoconstriction (warm-up) and Riddell 2017 (amounts), the PubMed abstract does not state the detail; those rules are marked `full-text` or [J] and wait for the reviewer.

## Tests

New: `tests/train-guard.test.mjs`, `tests/loadone.test.mjs`, `tests/run-guard.test.mjs`, `tests/train-learn.test.mjs` (all in `test:unit`). Extended: `tests/weaklinks.test.mjs`, `tests/combine.test.mjs`.
Changed on purpose, each with a comment dated 23 Dec 2026: `tests/coachperf.test.mjs` (threshold 1.5 → 1.3), `tests/combine-body.test.mjs` and `tests/perflab-history-ui.cjs` (under 16 → under 18), `tests/perflab-ui.cjs` ("sent" → "saved on this phone"), `tests/privacy-payloads.test.mjs` (a key added to the never-leaves list).

Also changed on purpose (23 Dec 2026 comment): `tests/journey-longevity.test.mjs` (the Performance Lab status line now has three cases).
Browser: new `tests/train-guards-ui.cjs` (in `test:e2e`): rehab active, rehab paused, sign-up limit, blood-pressure guard and fold, learned swap and its stop button, on the real Training screen.

Found by the tests while building, and fixed: the training sweep (`tests/domaintrain-training.test.mjs`) caught that the new knee swaps piled 31 glute sets a week onto one programme; a sore-area swap now never adds a third exercise for the same main muscle in a day. `tests/store-recover.test.mjs` caught the new `trainLearn` key missing from the store's first-use list.

## For the other helpers

- `js/health-profile.js` is a copy of the journey helper's file plus six ids at the end of `CONDITIONS`. On merge keep the journey version and re-add that block.
- `sw.js` precache lists `js/health-profile.js`; drop the duplicate if the journey branch lists it too.
- The Home card's inputs now come from `readyArgs()` in `js/app.js`; the reason line itself was not touched.
