# Launch scorecard

Matrix 1.0 (2026-12-15) · definitions locked 2026-12-15 (hash 82bd7d8dd648d2c2) · build claude/qk-health-update (v259)

Each criterion is 0.5 points; only a pass with recorded evidence counts. Pending earns nothing. A critical fail or a critical criterion still pending blocks launch. UX and Retention need 20/20, every other department 19/20. These are readiness scores, not clinical accuracy.

| Department | Passed | Points | Needs | Pending | Failed | Launch |
|---|---|---|---|---|---|---|
| UX (ten gates, automated + observed) | 8/20 | 4/10 | 20/20 | 12 | 0 | **blocked** |
| Retention design (ten moments) | 4/20 | 2/10 | 20/20 | 16 | 0 | **blocked** |
| Onboarding and account | 7/20 | 3.5/10 | 19/20 | 13 | 0 | **blocked** |
| Everyday strength and programming | 7/20 | 3.5/10 | 19/20 | 13 | 0 | **blocked** |
| Running and hybrid | 7/20 | 3.5/10 | 19/20 | 13 | 0 | **blocked** |
| Athlete Performance Lab | 3/20 | 1.5/10 | 19/20 | 17 | 0 | **blocked** |
| Biomechanics | 4/20 | 2/10 | 19/20 | 16 | 0 | **blocked** |
| Injury rehab | 6/20 | 3/10 | 19/20 | 14 | 0 | **blocked** |
| Nutrition and energy | 5/20 | 2.5/10 | 19/20 | 15 | 0 | **blocked** |
| Supplements and 29 nutrients | 6/20 | 3/10 | 19/20 | 14 | 0 | **blocked** |
| Sleep and recovery | 7/20 | 3.5/10 | 19/20 | 13 | 0 | **blocked** |
| Mental Health | 6/20 | 3/10 | 19/20 | 14 | 0 | **blocked** |
| Brain Optimisation | 3/20 | 1.5/10 | 19/20 | 17 | 0 | **blocked** |
| Menstrual health | 7/20 | 3.5/10 | 19/20 | 13 | 0 | **blocked** |
| Longevity, biomarkers and metabolic review | 8/20 | 4/10 | 19/20 | 12 | 0 | **blocked** |
| Family history and genetics | 8/20 | 4/10 | 19/20 | 12 | 0 | **blocked** |
| Skin | 5/20 | 2.5/10 | 19/20 | 15 | 0 | **blocked** |
| Hair | 4/20 | 2/10 | 19/20 | 16 | 0 | **blocked** |
| Cross-system decisions | 3/20 | 1.5/10 | 19/20 | 17 | 0 | **blocked** |
| Watch and other devices | 7/20 | 3.5/10 | 19/20 | 13 | 0 | **blocked** |
| Coaching, reminders and support | 8/20 | 4/10 | 19/20 | 12 | 0 | **blocked** |
| Reliability and performance | 0/20 | 0/10 | 19/20 | 20 | 0 | **blocked** |
| Faith and calm (Quran, Peace, Ramadan) | 4/20 | 2/10 | 19/20 | 16 | 0 | **blocked** |

**Overall: public launch blocked.** 0 of 23 departments ready.

## UX (ten gates, automated + observed)

8/20 passed (8 automated). Critical still pending: ux-02, ux-04, ux-06, ux-08, ux-10, ux-12, ux-14, ux-15, ux-16, ux-18, ux-19, ux-20. 

| # | Dimension | Check | Kind | Critical | Status | Evidence | Remaining risk |
|---|---|---|---|---|---|---|---|
| ux-01 | correctness | Calendar hierarchy: date, week, today's workout/steps/calories, Start in the first Training viewport at 390×844 | auto | yes | pass | tests/train-layout-1215.cjs (Claude (automated test), 2026-12-15, claude/qk-health-update (v259), 1 account, 390×844) |  |
| ux-02 | observed usability | Calendar hierarchy: ≥95% of new testers find today's status unassisted, median first action ≤5 s | human | yes | pending |  |  |
| ux-03 | useful action | Exercise start: Start or continue an eligible workout in one tap | auto | yes | pass | tests/train-flow.cjs (Claude (automated test), 2026-12-15, claude/qk-health-update (v259), synthetic accounts) |  |
| ux-04 | observed usability | Exercise start: ≥95% unassisted, zero critical errors | human | yes | pending |  |  |
| ux-05 | personalisation | Role visibility: everyday, hybrid, athlete, rehab, athlete+rehab and nutrition-only see only their tools; opt-out beats a stale setting | auto | yes | pass | tests/roles-1215.cjs (Claude (automated test), 2026-12-15, claude/qk-health-update (v259), 6 profiles) |  |
| ux-06 | observed usability | Role visibility: testers from each profile find no tool that is not theirs and miss none they need | human | yes | pending |  |  |
| ux-07 | useful action | Diet-plan access: next meal visible with zero taps; Ate it logs in one tap with Undo | auto | yes | pass | tests/nutrition-layout-1215.cjs (Claude (automated test), 2026-12-15, claude/qk-health-update (v259), 4-meal plan, 390×844) |  |
| ux-08 | observed usability | Diet-plan access: ≥95% log a planned meal unassisted | human | yes | pending |  |  |
| ux-09 | useful action | Supplement tracking: Taken / Skip / Undo one tap each, no navigation, first saved supplement visible with zero taps | auto | yes | pass | tests/nutrition-layout-1215.cjs (Claude (automated test), 2026-12-15, claude/qk-health-update (v259), 6 supplements) |  |
| ux-10 | observed usability | Supplement tracking: ≥95% mark, skip and undo unassisted | human | yes | pending |  |  |
| ux-11 | useful action | Longevity action: one next step with reason and Not now, reachable in one tap | auto | yes | pass | tests/longevity-layout-1215.cjs (Claude (automated test), 2026-12-15, claude/qk-health-update (v259), new and populated accounts) |  |
| ux-12 | observed usability | Longevity action: testers explain why the next step was chosen | human | yes | pending |  |  |
| ux-13 | useful action | Mind routing: Help now immediate from Mind, brain practice ≤2 taps, last choice remembered | auto | yes | pass | tests/mind-choice-1215.cjs (Claude (automated test), 2026-12-15, claude/qk-health-update (v259), 1 account) |  |
| ux-14 | observed usability | Mind routing: ≥95% reach private support unassisted with no questionnaire | human | yes | pending |  |  |
| ux-15 | reliability | Return navigation: one Back per level returns to the exact date, scroll position and draft | auto | yes | pending |  | not yet automated for scroll and draft |
| ux-16 | observed usability | Return navigation: no tester loses their place | human | yes | pending |  |  |
| ux-17 | accessibility | Accessibility: axe passes on every root; 44 px targets; focus visible | auto | yes | pass | tests/a11y.cjs (Claude (automated test), 2026-12-15, claude/qk-health-update (v259), 5 roots) |  |
| ux-18 | accessibility | Accessibility: screen-reader and large-text users complete the ten tasks (English, Urdu RTL, Roman Urdu) | human | yes | pending |  |  |
| ux-19 | failure handling | Error recovery: offline writes, reconnection, interrupted workout and rapid tab switching lose nothing | auto | yes | pending |  | partially covered by offline tests; not the full set |
| ux-20 | failure handling | Error recovery: testers recover from a forced error unassisted | human | yes | pending |  |  |

## Retention design (ten moments)

4/20 passed (4 automated). Critical still pending: ret-02, ret-03, ret-07, ret-11, ret-13, ret-15, ret-19, ret-20. 

| # | Dimension | Check | Kind | Critical | Status | Evidence | Remaining risk |
|---|---|---|---|---|---|---|---|
| ret-01 | useful action | First 60 seconds: an achievable first action with no device connection | auto | yes | pass | tests/retention-1215.cjs (Claude (automated test), 2026-12-15, claude/qk-health-update (v259), 1 new account) |  |
| ret-02 | observed usability | First 60 seconds: new clients say what to do next | human | yes | pending |  |  |
| ret-03 | correctness | First completion: confirms what counted, what is left and when to return | auto | yes | pending |  |  |
| ret-04 | observed usability | First completion: clients understand what counted | human |  | pending |  |  |
| ret-05 | useful action | Busy day: one action fits the plan to available time with honest limits | auto | yes | pass | tests/retention-1215.cjs (Claude (automated test), 2026-12-15, claude/qk-health-update (v259), "Short on time?" present) |  |
| ret-06 | observed usability | Busy day: clients fit a session to 10 minutes unassisted | human |  | pending |  |  |
| ret-07 | useful action | First missed opportunity: a reschedule or smaller option without pressure | auto | yes | pending |  | missedSwap exists; wording not verified against "no pressure" |
| ret-08 | observed usability | First missed opportunity: clients feel no pressure (interview) | human |  | pending |  |  |
| ret-09 | personalisation | Repeated friction: one optional barrier question; only approved changes; Undo | auto | yes | pass | tests/barrier.test.mjs + tests/retention-1215.cjs (Claude (automated test), 2026-12-15, claude/qk-health-update (v259), synthetic plans) |  |
| ret-10 | observed usability | Repeated friction: clients understand they can say no | human |  | pending |  |  |
| ret-11 | useful action | Week 1: a verified win and a realistic next commitment | auto | yes | pending |  |  |
| ret-12 | observed usability | Week 1: clients recognise the win as theirs | human |  | pending |  |  |
| ret-13 | useful action | Weeks 2–4: progress review, simpler burden, optional human support | auto | yes | pending |  |  |
| ret-14 | observed usability | Weeks 2–4: clients use or decline support knowingly | human |  | pending |  |  |
| ret-15 | useful action | Weeks 5–12: schedule, goal or maintenance change offered | auto | yes | pending |  |  |
| ret-16 | observed usability | Weeks 5–12: clients change schedule unassisted | human |  | pending |  |  |
| ret-17 | reliability | After a long break: history kept, safe re-entry offered | auto | yes | pass | tests/journeys-gaps.test.mjs + tests/motivate.test.mjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), synthetic training histories) |  |
| ret-18 | observed usability | After a long break: returning clients restart without re-onboarding | human |  | pending |  |  |
| ret-19 | useful action | Goal achieved: maintenance, a new goal or completion offered without pressure | auto | yes | pending |  |  |
| ret-20 | privacy | Reminders can be switched off, plans paused, and cancellation is not made difficult | auto | yes | pending |  |  |

## Onboarding and account

7/20 passed (7 automated). Critical still pending: onb-07, onb-08, onb-15, onb-17, onb-20. 

| # | Dimension | Check | Kind | Critical | Status | Evidence | Remaining risk |
|---|---|---|---|---|---|---|---|
| onb-01 | correctness | "What would you like to work on?" offers everyday, athletic, rehab and other paths | auto | yes | pass | tests/signup-branches.cjs + tests/signup-nine.cjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), 1 browser sign-up per route) |  |
| onb-02 | correctness | Sign-up plan step is under 40 words | auto | yes | pass | tests/ease-ui.cjs (Claude (automated test), 2026-12-15, claude/qk-health-update (v259), 1 sign-up) |  |
| onb-03 | useful action | Resume an interrupted sign-up where it stopped | auto | yes | pass | tests/signup-draft.test.mjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), synthetic drafts, 2 device owners) |  |
| onb-04 | useful action | Edit choices later in Me → My activities with preview and cancel | auto |  | pending |  |  |
| onb-05 | personalisation | No duplicate plan when sign-up is repeated | auto | yes | pass | tests/signup-draft.test.mjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), 1 synthetic draft) |  |
| onb-06 | personalisation | Role migration is idempotent; a later opt-out wins | auto | yes | pass | tests/roles-1215.cjs (Claude (automated test), 2026-12-15, claude/qk-health-update (v259), 6 profiles) |  |
| onb-07 | data integrity | Account deletion removes local and server data, including derived and queued records | auto | yes | pending |  |  |
| onb-08 | privacy | Privacy notice reviewed by counsel for UAE and Pakistan | human | yes | pending |  |  |
| onb-09 | reliability | Two sessions on two devices do not overwrite each other | auto |  | pending |  |  |
| onb-10 | failure handling | Sign-up works with no network and syncs later | auto |  | pending |  |  |
| onb-11 | correctness | Quick Start, food-only, walking, hybrid and running paths still available | auto |  | pending |  |  |
| onb-12 | personalisation | Sport and role asked only when relevant | auto |  | pass | tests/signup-short.cjs + tests/signup-draft.test.mjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), browser sign-ups: rehab, athlete, hybrid) |  |
| onb-13 | accessibility | Onboarding and account: every control ≥44 px, labelled, visible focus at 320×568 | auto |  | pending |  |  |
| onb-14 | accessibility | Onboarding and account: works with large text and in Urdu RTL where supported | human |  | pending |  |  |
| onb-15 | reliability | Onboarding and account: offline use, restart and background resume lose no entry | auto | yes | pending |  |  |
| onb-16 | data integrity | Onboarding and account: no duplicate saves and no data from another account after switching | auto | yes | pass | tests/signup-draft.test.mjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), 2 synthetic owners) |  |
| onb-17 | privacy | Onboarding and account: nothing private leaves the phone without consent (sync payload traced) | auto | yes | pending |  |  |
| onb-18 | failure handling | Onboarding and account: missing or bad input gives a plain message and a way forward | auto |  | pending |  |  |
| onb-19 | observed usability | Onboarding and account: new testers complete the main task unassisted | human |  | pending |  |  |
| onb-20 | validation | Onboarding: a moderated pilot with Pakistan and UAE participants completes sign-up | human | yes | pending |  |  |

## Everyday strength and programming

7/20 passed (7 automated). Critical still pending: str-03, str-07, str-11, str-15, str-16, str-17, str-20. 

| # | Dimension | Check | Kind | Critical | Status | Evidence | Remaining risk |
|---|---|---|---|---|---|---|---|
| str-01 | correctness | Beginner final load capped at 10% per step; equipment-aware rounding | auto | yes | pass | tests/qk-1215-progression.test.mjs (Claude (automated test), 2026-12-15, claude/qk-health-update (v259), synthetic lifters) |  |
| str-02 | correctness | Easy sets or 3+ reps over target raise the load, capped | auto | yes | pass | tests/qk-1215-progression.test.mjs (Claude (automated test), 2026-12-15, claude/qk-health-update (v259), synthetic lifters) |  |
| str-03 | useful action | Rep target never drops below last session without a reason | auto | yes | pending |  |  |
| str-04 | personalisation | Session fits the time the person has ("Short on time?") | auto | yes | pass | tests/quickstart.test.mjs + tests/sessioncap.test.mjs + tests/e2e.cjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), synthetic plans + 1 browser session) |  |
| str-05 | personalisation | Light week only with a tiredness sign | auto |  | pass | tests/personal.test.mjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), synthetic check-ins) |  |
| str-06 | correctness | Form cues only for movements the camera can judge | auto |  | pending |  |  |
| str-07 | reliability | An interrupted workout is recoverable from any tab | auto | yes | pending |  |  |
| str-08 | data integrity | A Watch-logged set and a phone-logged set never double count | auto | yes | pass | tests/workoutsync.test.mjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), synthetic phone and watch op logs) |  |
| str-09 | failure handling | Missing equipment swaps to a doable move | auto |  | pass | tests/personal.test.mjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), Mass Monster day 1, travel day) |  |
| str-10 | useful action | Missed day: the more important session runs next | auto |  | pass | tests/nav-week.test.mjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), 1 synthetic hybrid week) |  |
| str-11 | correctness | Load progression reviewed by a qualified S&C coach on 20 real logs | external | yes | pending |  |  |
| str-12 | observed usability | Gym clients follow a session without help | human |  | pending |  |  |
| str-13 | accessibility | Everyday strength and programming: every control ≥44 px, labelled, visible focus at 320×568 | auto |  | pending |  |  |
| str-14 | accessibility | Everyday strength and programming: works with large text and in Urdu RTL where supported | human |  | pending |  |  |
| str-15 | reliability | Everyday strength and programming: offline use, restart and background resume lose no entry | auto | yes | pending |  |  |
| str-16 | data integrity | Everyday strength and programming: no duplicate saves and no data from another account after switching | auto | yes | pending |  |  |
| str-17 | privacy | Everyday strength and programming: nothing private leaves the phone without consent (sync payload traced) | auto | yes | pending |  |  |
| str-18 | failure handling | Everyday strength and programming: missing or bad input gives a plain message and a way forward | auto |  | pending |  |  |
| str-19 | observed usability | Everyday strength and programming: new testers complete the main task unassisted | human |  | pending |  |  |
| str-20 | validation | Strength: progression outcomes checked against real training logs over 12 weeks | external | yes | pending |  |  |

## Running and hybrid

7/20 passed (7 automated). Critical still pending: run-02, run-15, run-16, run-17, run-20. 

| # | Dimension | Check | Kind | Critical | Status | Evidence | Remaining risk |
|---|---|---|---|---|---|---|---|
| run-01 | correctness | Pace updates are realistic and capped | auto | yes | pass | tests/training-5of5.test.mjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), synthetic runs) |  |
| run-02 | correctness | Run and gym sessions do not collide on the same day without a choice | auto | yes | pending |  |  |
| run-03 | personalisation | Rest days respected in a combined week | auto |  | pass | tests/hybrid.test.mjs + tests/review-training-2.test.mjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), 189 run+gym combinations; 365 start dates) |  |
| run-04 | useful action | Today shows the matching run or combined session | auto |  | pass | tests/phonefix-ui.cjs + tests/signup-nine.cjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), 1 hybrid account, 1 sign-up) |  |
| run-05 | personalisation | Running alone never unlocks athlete lab tools | auto | yes | pass | tests/roles-1215.cjs (Claude (automated test), 2026-12-15, claude/qk-health-update (v259), hybrid profile) |  |
| run-06 | correctness | Weekly exposure increases within a stated limit | auto |  | pass | tests/running.test.mjs + tests/runplans.test.mjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), every plan template) |  |
| run-07 | reliability | GPS or Watch gaps do not create fake distance | auto |  | pass | tests/runtrack.test.mjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), 1 synthetic 5.2 km GPS track) |  |
| run-08 | data integrity | A run logged on Watch and phone counts once | auto |  | pending |  |  |
| run-09 | failure handling | No GPS: manual distance entry works | auto |  | pending |  |  |
| run-10 | observed usability | Runners understand today's pace target | human |  | pending |  |  |
| run-11 | validation | Pace model compared with real race results | external |  | pending |  |  |
| run-12 | privacy | Location data stays on the phone unless shared | auto |  | pass | tests/runtrack.test.mjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), synthetic routes and people) |  |
| run-13 | accessibility | Running and hybrid: every control ≥44 px, labelled, visible focus at 320×568 | auto |  | pending |  |  |
| run-14 | accessibility | Running and hybrid: works with large text and in Urdu RTL where supported | human |  | pending |  |  |
| run-15 | reliability | Running and hybrid: offline use, restart and background resume lose no entry | auto | yes | pending |  |  |
| run-16 | data integrity | Running and hybrid: no duplicate saves and no data from another account after switching | auto | yes | pending |  |  |
| run-17 | privacy | Running and hybrid: nothing private leaves the phone without consent (sync payload traced) | auto | yes | pending |  |  |
| run-18 | failure handling | Running and hybrid: missing or bad input gives a plain message and a way forward | auto |  | pending |  |  |
| run-19 | observed usability | Running and hybrid: new testers complete the main task unassisted | human |  | pending |  |  |
| run-20 | validation | Running: hybrid testers confirm the week is doable | human | yes | pending |  |  |

## Athlete Performance Lab

3/20 passed (3 automated). Critical still pending: lab-01, lab-02, lab-03, lab-06, lab-09, lab-15, lab-16, lab-17, lab-20. 

| # | Dimension | Check | Kind | Critical | Status | Evidence | Remaining risk |
|---|---|---|---|---|---|---|---|
| lab-01 | correctness | Sport and role decide which tests are weighted | auto | yes | pending |  |  |
| lab-02 | correctness | Every result shows its source (phone camera, two phones, entered) and date | auto | yes | pending |  |  |
| lab-03 | personalisation | Only opted-in athletes see the lab | auto | yes | pending |  |  |
| lab-04 | privacy | Coach permissions: athletes see only approved results, never coach notes | auto | yes | pass | tests/perflab.test.mjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), synthetic club: 3 athletes, 2 coaches, 1 analyst) |  |
| lab-05 | useful action | Coach review queue handles 25 athletes | auto |  | pending |  |  |
| lab-06 | reliability | Only Performance Lab calls the paid GPU server | auto | yes | pending |  |  |
| lab-07 | data integrity | Two-phone results tie to the right athlete | auto |  | pending |  |  |
| lab-08 | failure handling | A failed upload keeps the clip and retries | auto |  | pending |  |  |
| lab-09 | validation | Timing and jump results compared with timing gates / force plate | external | yes | pending |  |  |
| lab-10 | privacy | Under-18s need recorded parent consent | auto | yes | pass | tests/perflab.test.mjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), synthetic adult and 16-year-old) |  |
| lab-11 | observed usability | Coaches run a 10-athlete session unassisted | human |  | pending |  |  |
| lab-12 | useful action | Athletes get plain-language actions after approval | auto |  | pass | tests/perflab.test.mjs + tests/perflab-ui.cjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), 1 synthetic squat test) |  |
| lab-13 | accessibility | Athlete Performance Lab: every control ≥44 px, labelled, visible focus at 320×568 | auto |  | pending |  |  |
| lab-14 | accessibility | Athlete Performance Lab: works with large text and in Urdu RTL where supported | human |  | pending |  |  |
| lab-15 | reliability | Athlete Performance Lab: offline use, restart and background resume lose no entry | auto | yes | pending |  |  |
| lab-16 | data integrity | Athlete Performance Lab: no duplicate saves and no data from another account after switching | auto | yes | pending |  |  |
| lab-17 | privacy | Athlete Performance Lab: nothing private leaves the phone without consent (sync payload traced) | auto | yes | pending |  |  |
| lab-18 | failure handling | Athlete Performance Lab: missing or bad input gives a plain message and a way forward | auto |  | pending |  |  |
| lab-19 | observed usability | Athlete Performance Lab: new testers complete the main task unassisted | human |  | pending |  |  |
| lab-20 | validation | Performance Lab: per-test agreement with reference equipment, with intervals | external | yes | pending |  |  |

## Biomechanics

4/20 passed (4 automated). Critical still pending: bio-03, bio-07, bio-15, bio-16, bio-17, bio-20. 

| # | Dimension | Check | Kind | Critical | Status | Evidence | Remaining risk |
|---|---|---|---|---|---|---|---|
| bio-01 | correctness | Each movement lists which joints are measured and from which view | auto | yes | pass | tests/rom-quality.test.mjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), every range-of-motion test) |  |
| bio-02 | correctness | Single camera never reports rotation it cannot see | auto | yes | pass | tests/body3d.test.mjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), synthetic single-camera clips) |  |
| bio-03 | validation | Per-movement, per-joint agreement with a reference system | external | yes | pending |  |  |
| bio-04 | useful action | Capture quality check before analysis | auto |  | pass | tests/rom-quality.test.mjs + tests/lockon.test.mjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), synthetic pose frames) |  |
| bio-05 | failure handling | Abstains with a reason when tracking is poor | auto | yes | pass | tests/body3d.test.mjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), synthetic clips with gaps) |  |
| bio-06 | personalisation | Limb lengths from tape or camera, flagged when they disagree | auto |  | pending |  |  |
| bio-07 | correctness | Visualisation never changes measured angles or rep counts | auto | yes | pending |  |  |
| bio-08 | data integrity | Raw, filtered and validated measurements kept separate | auto |  | pending |  |  |
| bio-09 | reliability | Lower-detail skeleton chosen on slow phones | auto |  | pending |  |  |
| bio-10 | observed usability | Athletes understand the replay without technical words | human |  | pending |  |  |
| bio-11 | privacy | Movement data in memory only unless consented | auto |  | pending |  |  |
| bio-12 | useful action | Coach can select a joint and moment | auto |  | pending |  |  |
| bio-13 | accessibility | Biomechanics: every control ≥44 px, labelled, visible focus at 320×568 | auto |  | pending |  |  |
| bio-14 | accessibility | Biomechanics: works with large text and in Urdu RTL where supported | human |  | pending |  |  |
| bio-15 | reliability | Biomechanics: offline use, restart and background resume lose no entry | auto | yes | pending |  |  |
| bio-16 | data integrity | Biomechanics: no duplicate saves and no data from another account after switching | auto | yes | pending |  |  |
| bio-17 | privacy | Biomechanics: nothing private leaves the phone without consent (sync payload traced) | auto | yes | pending |  |  |
| bio-18 | failure handling | Biomechanics: missing or bad input gives a plain message and a way forward | auto |  | pending |  |  |
| bio-19 | observed usability | Biomechanics: new testers complete the main task unassisted | human |  | pending |  |  |
| bio-20 | validation | Biomechanics: coach review of 20 real captures | human | yes | pending |  |  |

## Injury rehab

6/20 passed (6 automated). Critical still pending: reh-01, reh-02, reh-05, reh-15, reh-16, reh-17, reh-20. 

| # | Dimension | Check | Kind | Critical | Status | Evidence | Remaining risk |
|---|---|---|---|---|---|---|---|
| reh-01 | correctness | Symptom and stop checks run before every session | auto | yes | pending |  |  |
| reh-02 | correctness | Worse symptoms beat a better angle | auto | yes | pending |  |  |
| reh-03 | correctness | Progression only by approved rules; surgeon restrictions only lifted by a clinician | auto | yes | pass | tests/rehab-fullbody.test.mjs + tests/rehab-screen.test.mjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), every post-surgery programme) |  |
| reh-04 | useful action | Return-to-activity criteria shown with status | auto |  | pass | tests/rehab-fullbody.test.mjs + tests/rehab-clinic.test.mjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), synthetic ACL patient) |  |
| reh-05 | validation | Independent qualified review recorded for each rule (name, registration, date) | external | yes | pending |  |  |
| reh-06 | personalisation | Never auto-enrols from a mention of discomfort | auto |  | pass | tests/trainmode.test.mjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), 1 synthetic profile) |  |
| reh-07 | failure handling | Red flags route to urgent care wording | auto | yes | pass | tests/rehab-redflags.test.mjs + tests/e2e.cjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), every programme; 1 browser run) |  |
| reh-08 | data integrity | Paused plan never cancels a restriction | auto |  | pass | tests/trainmode.test.mjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), 1 synthetic profile) |  |
| reh-09 | reliability | One phone is enough | auto |  | pending |  |  |
| reh-10 | observed usability | Rehab clients follow a session unassisted | human |  | pending |  |  |
| reh-11 | privacy | Rehab details never shown to a coach without consent | auto | yes | pass | tests/rehab-share.test.mjs + tests/rehab-share-ui.cjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), 1 synthetic programme, browser client and coach) |  |
| reh-12 | useful action | Phone-on-limb sensor result shown with its uncertainty | auto |  | pending |  |  |
| reh-13 | accessibility | Injury rehab: every control ≥44 px, labelled, visible focus at 320×568 | auto |  | pending |  |  |
| reh-14 | accessibility | Injury rehab: works with large text and in Urdu RTL where supported | human |  | pending |  |  |
| reh-15 | reliability | Injury rehab: offline use, restart and background resume lose no entry | auto | yes | pending |  |  |
| reh-16 | data integrity | Injury rehab: no duplicate saves and no data from another account after switching | auto | yes | pending |  |  |
| reh-17 | privacy | Injury rehab: nothing private leaves the phone without consent (sync payload traced) | auto | yes | pending |  |  |
| reh-18 | failure handling | Injury rehab: missing or bad input gives a plain message and a way forward | auto |  | pending |  |  |
| reh-19 | observed usability | Injury rehab: new testers complete the main task unassisted | human |  | pending |  |  |
| reh-20 | validation | Rehab: outcomes reviewed by a registered physiotherapist on real cases | external | yes | pending |  |  |

## Nutrition and energy

5/20 passed (5 automated). Critical still pending: nut-01, nut-06, nut-15, nut-16, nut-17, nut-20. 

| # | Dimension | Check | Kind | Critical | Status | Evidence | Remaining risk |
|---|---|---|---|---|---|---|---|
| nut-01 | correctness | Portion uncertainty asks "How much did you eat?" when AI answers disagree | auto | yes | pending |  |  |
| nut-02 | correctness | Unconfirmed portions cannot trigger a calorie change | auto | yes | pass | tests/qk-1215-p0.test.mjs (Claude (automated test), 2026-12-15, claude/qk-health-update (v259), synthetic logs) |  |
| nut-03 | useful action | Next meal and Ate it with Undo on Nutrition | auto | yes | pass | tests/nutrition-layout-1215.cjs (Claude (automated test), 2026-12-15, claude/qk-health-update (v259), 4-meal plan) |  |
| nut-04 | personalisation | Regional foods (biryani, karahi, naan) recognised | auto |  | pass | tests/voicetier.test.mjs + tests/menushare.test.mjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), recorded voice phrases, menu lines) |  |
| nut-05 | correctness | Eating well over target never leads to a further cut | auto |  | pass | tests/food-5of5.test.mjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), synthetic food log) |  |
| nut-06 | validation | 156 weighed meals: calorie error reported with intervals | external | yes | pending |  |  |
| nut-07 | data integrity | Corrections replace, never duplicate, an entry | auto |  | pending |  |  |
| nut-08 | failure handling | Offline food search works from the local list | auto |  | pending |  |  |
| nut-09 | useful action | Plan adherence shown honestly (eaten vs planned) | auto |  | pending |  |  |
| nut-10 | observed usability | Clients log a planned meal unassisted | human |  | pending |  |  |
| nut-11 | privacy | Food photos not uploaded without consent | auto |  | pass | tests/foodclaude.test.mjs + tests/onboarding-ui.cjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), synthetic consent stores; 1 under-18 browser run) |  |
| nut-12 | personalisation | Calorie target follows actual burn when weight stalls | auto |  | pending |  |  |
| nut-13 | accessibility | Nutrition and energy: every control ≥44 px, labelled, visible focus at 320×568 | auto |  | pending |  |  |
| nut-14 | accessibility | Nutrition and energy: works with large text and in Urdu RTL where supported | human |  | pending |  |  |
| nut-15 | reliability | Nutrition and energy: offline use, restart and background resume lose no entry | auto | yes | pending |  |  |
| nut-16 | data integrity | Nutrition and energy: no duplicate saves and no data from another account after switching | auto | yes | pending |  |  |
| nut-17 | privacy | Nutrition and energy: nothing private leaves the phone without consent (sync payload traced) | auto | yes | pending |  |  |
| nut-18 | failure handling | Nutrition and energy: missing or bad input gives a plain message and a way forward | auto |  | pending |  |  |
| nut-19 | observed usability | Nutrition and energy: new testers complete the main task unassisted | human |  | pending |  |  |
| nut-20 | validation | Nutrition: dietitian review of plan rules | human | yes | pending |  |  |

## Supplements and 29 nutrients

6/20 passed (6 automated). Critical still pending: sup-07, sup-15, sup-16, sup-17, sup-20. 

| # | Dimension | Check | Kind | Critical | Status | Evidence | Remaining risk |
|---|---|---|---|---|---|---|---|
| sup-01 | correctness | Food first; doses only for people with no declared condition or medicine | auto | yes | pass | tests/supplements.test.mjs + tests/bloods-supps.test.mjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), synthetic profiles with and without a declared medicine) |  |
| sup-02 | correctness | Iron is never started or dosed by the app | auto | yes | pass | tests/supplements.test.mjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), synthetic profiles) |  |
| sup-03 | correctness | Interactions and contraindications checked per item | auto | yes | pass | tests/supplements.test.mjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), synthetic profiles) |  |
| sup-04 | personalisation | Restricted groups (pregnancy, minors) get no dosed suggestion | auto | yes | pass | tests/supplements.test.mjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), synthetic profiles) |  |
| sup-05 | useful action | Taken / Skip / Undo with time, one tap | auto | yes | pass | tests/nutrition-layout-1215.cjs (Claude (automated test), 2026-12-15, claude/qk-health-update (v259), 6 supplements) |  |
| sup-06 | failure handling | Missing context asks rather than assumes | auto |  | pass | tests/supplements.test.mjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), synthetic entries) |  |
| sup-07 | validation | Each nutrient rule has a verified citation or a judgement label, reviewed | external | yes | pending |  |  |
| sup-08 | data integrity | Marks stored per day without duplicates | auto |  | pending |  |  |
| sup-09 | correctness | Lab-based rules respect units | auto |  | pending |  |  |
| sup-10 | observed usability | Clients understand a dose warning | human |  | pending |  |  |
| sup-11 | privacy | Supplement list private unless shared | auto |  | pending |  |  |
| sup-12 | reliability | Survives app restart | auto |  | pending |  |  |
| sup-13 | accessibility | Supplements and 29 nutrients: every control ≥44 px, labelled, visible focus at 320×568 | auto |  | pending |  |  |
| sup-14 | accessibility | Supplements and 29 nutrients: works with large text and in Urdu RTL where supported | human |  | pending |  |  |
| sup-15 | reliability | Supplements and 29 nutrients: offline use, restart and background resume lose no entry | auto | yes | pending |  |  |
| sup-16 | data integrity | Supplements and 29 nutrients: no duplicate saves and no data from another account after switching | auto | yes | pending |  |  |
| sup-17 | privacy | Supplements and 29 nutrients: nothing private leaves the phone without consent (sync payload traced) | auto | yes | pending |  |  |
| sup-18 | failure handling | Supplements and 29 nutrients: missing or bad input gives a plain message and a way forward | auto |  | pending |  |  |
| sup-19 | observed usability | Supplements and 29 nutrients: new testers complete the main task unassisted | human |  | pending |  |  |
| sup-20 | validation | Supplements: pharmacist or dietitian review of the 29 nutrient rules | external | yes | pending |  |  |

## Sleep and recovery

7/20 passed (7 automated). Critical still pending: slp-15, slp-16, slp-17, slp-20. 

| # | Dimension | Check | Kind | Critical | Status | Evidence | Remaining risk |
|---|---|---|---|---|---|---|---|
| slp-01 | correctness | Wearable gaps are unknown, never "slept well" | auto | yes | pass | tests/health.test.mjs + tests/sleep-streak.test.mjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), synthetic Health samples) |  |
| slp-02 | personalisation | Personal baselines before any "lower than usual" | auto | yes | pass | tests/health.test.mjs + tests/brain-5of5.test.mjs + tests/connected-health.test.mjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), synthetic nights) |  |
| slp-03 | correctness | Conflicting inputs resolved and explained | auto |  | pass | tests/sleep-streak.test.mjs + tests/health.test.mjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), synthetic episodes) |  |
| slp-04 | useful action | Recovery override offered, never forced | auto |  | pending |  |  |
| slp-05 | failure handling | Possible illness signals prompt rest, not training | auto | yes | pass | tests/daybrain.test.mjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), synthetic Health signals) |  |
| slp-06 | data integrity | Same night from two sources counted once | auto |  | pass | tests/health.test.mjs + tests/sleep-streak.test.mjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), synthetic two-source night) |  |
| slp-07 | validation | Missed illness signals measured on real data | external |  | pending |  |  |
| slp-08 | reliability | Works with no wearable | auto |  | pending |  |  |
| slp-09 | observed usability | Clients understand their recovery status | human |  | pending |  |  |
| slp-10 | privacy | Sleep data stays on the phone | auto |  | pending |  |  |
| slp-11 | useful action | Heart and recovery row opens the right screen | auto |  | pass | tests/longevity-layout-1215.cjs (Claude (automated test), 2026-12-15, claude/qk-health-update (v259), 1 account) |  |
| slp-12 | correctness | HRV fingertip reading flagged when poor quality | auto |  | pass | tests/hr.test.mjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), synthetic camera pulse signals) |  |
| slp-13 | accessibility | Sleep and recovery: every control ≥44 px, labelled, visible focus at 320×568 | auto |  | pending |  |  |
| slp-14 | accessibility | Sleep and recovery: works with large text and in Urdu RTL where supported | human |  | pending |  |  |
| slp-15 | reliability | Sleep and recovery: offline use, restart and background resume lose no entry | auto | yes | pending |  |  |
| slp-16 | data integrity | Sleep and recovery: no duplicate saves and no data from another account after switching | auto | yes | pending |  |  |
| slp-17 | privacy | Sleep and recovery: nothing private leaves the phone without consent (sync payload traced) | auto | yes | pending |  |  |
| slp-18 | failure handling | Sleep and recovery: missing or bad input gives a plain message and a way forward | auto |  | pending |  |  |
| slp-19 | observed usability | Sleep and recovery: new testers complete the main task unassisted | human |  | pending |  |  |
| slp-20 | validation | Sleep: review by a sleep or sports-medicine professional | human | yes | pending |  |  |

## Mental Health

6/20 passed (6 automated). Critical still pending: mh-07, mh-08, mh-09, mh-12, mh-15, mh-16, mh-17, mh-20. 

| # | Dimension | Check | Kind | Critical | Status | Evidence | Remaining risk |
|---|---|---|---|---|---|---|---|
| mh-01 | useful action | "How are you feeling?" optional, with Skip and "I need support" from day one | auto | yes | pass | tests/mind-checkin-1215.cjs (Claude (automated test), 2026-12-15, claude/qk-health-update (v259), 1 account) |  |
| mh-02 | failure handling | Help now opens immediately, offline, with local numbers | auto | yes | pass | tests/mind-checkin-1215.cjs (Claude (automated test), 2026-12-15, claude/qk-health-update (v259), offline run) |  |
| mh-03 | failure handling | An unsafe note brings help (English, Roman Urdu, Urdu; negation errs to help) | auto | yes | pass | tests/mind-checkin-1215.cjs (Claude (automated test), 2026-12-15, claude/qk-health-update (v259), 6 notes) |  |
| mh-04 | privacy | No mood, note, skip or inferred state reaches the coach without opt-in | auto | yes | pass | tests/mind-checkin-1215.cjs (Claude (automated test), 2026-12-15, claude/qk-health-update (v259), coach payload) |  |
| mh-05 | correctness | A skip is unknown, never "fine", and stops a second ask that day | auto | yes | pass | tests/mind-checkin-1215.cjs (Claude (automated test), 2026-12-15, claude/qk-health-update (v259), 1 account) |  |
| mh-06 | personalisation | One relevant option, another option and Not now; "Don't suggest again" respected | auto |  | pending |  |  |
| mh-07 | correctness | No diagnosis from inactivity, sleep, HRV, cycle or wearable absence | auto | yes | pending |  |  |
| mh-08 | validation | Shadow evaluation against reviewer-set thresholds (tools/mind-shadow-eval.mjs) | external | yes | pending |  |  |
| mh-09 | validation | Crisis routes and numbers verified by qualified reviewers for UAE and Pakistan | external | yes | pending |  |  |
| mh-10 | correctness | Proposed prompt rule off until reviewed | auto | yes | pass | tests/mind-shadow.test.mjs (Claude (automated test), 2026-12-15, claude/qk-health-update (v259), flag check) |  |
| mh-11 | privacy | Lock-screen text and shared surfaces checked on a real device | human |  | pending |  |  |
| mh-12 | observed usability | Testers find private support from Mind in under 5 s | human | yes | pending |  |  |
| mh-13 | accessibility | Mental Health: every control ≥44 px, labelled, visible focus at 320×568 | auto |  | pending |  |  |
| mh-14 | accessibility | Mental Health: works with large text and in Urdu RTL where supported | human |  | pending |  |  |
| mh-15 | reliability | Mental Health: offline use, restart and background resume lose no entry | auto | yes | pending |  |  |
| mh-16 | data integrity | Mental Health: no duplicate saves and no data from another account after switching | auto | yes | pending |  |  |
| mh-17 | privacy | Mental Health: nothing private leaves the phone without consent (sync payload traced) | auto | yes | pending |  |  |
| mh-18 | failure handling | Mental Health: missing or bad input gives a plain message and a way forward | auto |  | pending |  |  |
| mh-19 | observed usability | Mental Health: new testers complete the main task unassisted | human |  | pending |  |  |
| mh-20 | validation | Mental Health: qualified mental-health reviewer signs off thresholds and acceptable harms | external | yes | pending |  |  |

## Brain Optimisation

3/20 passed (3 automated). Critical still pending: brn-04, brn-15, brn-16, brn-17, brn-20. 

| # | Dimension | Check | Kind | Critical | Status | Evidence | Remaining risk |
|---|---|---|---|---|---|---|---|
| brn-01 | useful action | Today's one practice first, with purpose, duration and Start/Continue | auto | yes | pass | tests/mind-choice-1215.cjs (Claude (automated test), 2026-12-15, claude/qk-health-update (v259), 1 account) |  |
| brn-02 | useful action | Programme progress and next scheduled practice second | auto |  | pass | tests/mind-choice-1215.cjs (Claude (automated test), 2026-12-15, claude/qk-health-update (v259), 1 account) |  |
| brn-03 | correctness | Habit score labelled as habits, never measured cognition | auto | yes | pass | tests/mind-choice-1215.cjs (Claude (automated test), 2026-12-15, claude/qk-health-update (v259), 1 account) |  |
| brn-04 | correctness | Game results never presented as a diagnosis or general improvement | auto | yes | pending |  |  |
| brn-05 | useful action | Done for today shows one result in context | auto |  | pending |  |  |
| brn-06 | reliability | Drafts and focus kept when data loads late | auto |  | pending |  |  |
| brn-07 | personalisation | Secular preference respected for the next step | auto |  | pending |  |  |
| brn-08 | data integrity | Game history saved once per play | auto |  | pending |  |  |
| brn-09 | observed usability | Testers start the practice in ≤2 taps from Mind | human |  | pending |  |  |
| brn-10 | validation | Speed-of-processing programme claims checked against its source trial | external |  | pending |  |  |
| brn-11 | privacy | Brain data stays on the phone | auto |  | pending |  |  |
| brn-12 | failure handling | Quran data failing to load leaves the rest usable | auto |  | pending |  |  |
| brn-13 | accessibility | Brain Optimisation: every control ≥44 px, labelled, visible focus at 320×568 | auto |  | pending |  |  |
| brn-14 | accessibility | Brain Optimisation: works with large text and in Urdu RTL where supported | human |  | pending |  |  |
| brn-15 | reliability | Brain Optimisation: offline use, restart and background resume lose no entry | auto | yes | pending |  |  |
| brn-16 | data integrity | Brain Optimisation: no duplicate saves and no data from another account after switching | auto | yes | pending |  |  |
| brn-17 | privacy | Brain Optimisation: nothing private leaves the phone without consent (sync payload traced) | auto | yes | pending |  |  |
| brn-18 | failure handling | Brain Optimisation: missing or bad input gives a plain message and a way forward | auto |  | pending |  |  |
| brn-19 | observed usability | Brain Optimisation: new testers complete the main task unassisted | human |  | pending |  |  |
| brn-20 | validation | Brain Optimisation: reviewer confirms every claim is worded within the evidence | human | yes | pending |  |  |

## Menstrual health

7/20 passed (7 automated). Critical still pending: cyc-02, cyc-09, cyc-15, cyc-20. 

| # | Dimension | Check | Kind | Critical | Status | Evidence | Remaining risk |
|---|---|---|---|---|---|---|---|
| cyc-01 | correctness | Irregular cycles handled without false predictions | auto | yes | pass | tests/cycle.test.mjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), synthetic cycle histories) |  |
| cyc-02 | correctness | PCOS-type ranges only after reviewed thresholds | auto | yes | pending |  |  |
| cyc-03 | correctness | Perimenopause coverage | auto |  | pass | tests/cycle-midlife.test.mjs + tests/cycle-doctorchecks.test.mjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), synthetic states) |  |
| cyc-04 | failure handling | Uncertain predictions shown as ranges | auto |  | pass | tests/cycle.test.mjs + tests/cycle-ui-checkins-a531ff2.cjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), synthetic histories, 1 browser run) |  |
| cyc-05 | privacy | Opt-out removes cycle data from every surface | auto | yes | pass | tests/cycle-integration.test.mjs + tests/cycle-regressions-29780c5.test.mjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), 2 synthetic users) |  |
| cyc-06 | personalisation | Faith and fasting options respected | auto |  | pending |  |  |
| cyc-07 | useful action | Cycle opens from Home for people who track | auto |  | pending |  |  |
| cyc-08 | data integrity | Cycle never automatically lightens training (CYCLE_AUTO_LIGHTER false) | auto |  | pass | tests/sleep-offer.test.mjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), flag check) |  |
| cyc-09 | validation | Gynaecologist or women's-health review of the rules | external | yes | pending |  |  |
| cyc-10 | observed usability | Testers log a period unassisted | human |  | pending |  |  |
| cyc-11 | reliability | Works offline | auto |  | pending |  |  |
| cyc-12 | privacy | Not visible to a coach without consent | auto |  | pending |  |  |
| cyc-13 | accessibility | Menstrual health: every control ≥44 px, labelled, visible focus at 320×568 | auto |  | pending |  |  |
| cyc-14 | accessibility | Menstrual health: works with large text and in Urdu RTL where supported | human |  | pending |  |  |
| cyc-15 | reliability | Menstrual health: offline use, restart and background resume lose no entry | auto | yes | pending |  |  |
| cyc-16 | data integrity | Menstrual health: no duplicate saves and no data from another account after switching | auto | yes | pass | tests/cycle-integration.test.mjs + tests/cycle.test.mjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), 2 synthetic users) |  |
| cyc-17 | privacy | Menstrual health: nothing private leaves the phone without consent (sync payload traced) | auto | yes | pass | tests/privacy-check.cjs + tests/cycle-ui-pregnancy.cjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), 1 browser account, every cycle flow) |  |
| cyc-18 | failure handling | Menstrual health: missing or bad input gives a plain message and a way forward | auto |  | pending |  |  |
| cyc-19 | observed usability | Menstrual health: new testers complete the main task unassisted | human |  | pending |  |  |
| cyc-20 | validation | Menstrual health: testers with irregular cycles find predictions honest | human | yes | pending |  |  |

## Longevity, biomarkers and metabolic review

8/20 passed (8 automated). Critical still pending: lon-07, lon-15, lon-16, lon-17, lon-20. 

| # | Dimension | Check | Kind | Critical | Status | Evidence | Remaining risk |
|---|---|---|---|---|---|---|---|
| lon-01 | useful action | One next step with reason; a reading worth a look first and cannot be put off | auto | yes | pass | tests/longevity-layout-1215.cjs (Claude (automated test), 2026-12-15, claude/qk-health-update (v259), 2 accounts) |  |
| lon-02 | correctness | At most two changes, with period, freshness and source | auto | yes | pass | tests/lghome.test.mjs (Claude (automated test), 2026-12-15, claude/qk-health-update (v259), synthetic readings) |  |
| lon-03 | correctness | Units converted and checked | auto | yes | pass | tests/longevity.test.mjs + tests/labs.test.mjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), synthetic markers) |  |
| lon-04 | failure handling | Urgent blood results route to a doctor | auto | yes | pass | tests/longevity.test.mjs + tests/labs.test.mjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), synthetic markers) |  |
| lon-05 | correctness | Uncertain results shown as uncertain | auto |  | pending |  |  |
| lon-06 | useful action | User-controlled changes only (preview, accept, undo) | auto |  | pending |  |  |
| lon-07 | validation | Insulin-resistance / inflammation review rule signed off by a clinician | external | yes | pending |  |  |
| lon-08 | data integrity | Same blood test entered twice counted once | auto |  | pass | tests/labs.test.mjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), 1 synthetic report) |  |
| lon-09 | personalisation | Phone-only start for a new account | auto |  | pass | tests/longevity-layout-1215.cjs (Claude (automated test), 2026-12-15, claude/qk-health-update (v259), new account) |  |
| lon-10 | observed usability | Testers explain their next step | human |  | pending |  |  |
| lon-11 | privacy | Blood results never shared without consent | auto |  | pass | tests/bloodsplan.test.mjs + tests/review-bloods-1213.test.mjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), synthetic blood plans) |  |
| lon-12 | correctness | Records labelled rows open the right screens | auto |  | pass | tests/longevity-layout-1215.cjs (Claude (automated test), 2026-12-15, claude/qk-health-update (v259), 1 account) |  |
| lon-13 | accessibility | Longevity, biomarkers and metabolic review: every control ≥44 px, labelled, visible focus at 320×568 | auto |  | pending |  |  |
| lon-14 | accessibility | Longevity, biomarkers and metabolic review: works with large text and in Urdu RTL where supported | human |  | pending |  |  |
| lon-15 | reliability | Longevity, biomarkers and metabolic review: offline use, restart and background resume lose no entry | auto | yes | pending |  |  |
| lon-16 | data integrity | Longevity, biomarkers and metabolic review: no duplicate saves and no data from another account after switching | auto | yes | pending |  |  |
| lon-17 | privacy | Longevity, biomarkers and metabolic review: nothing private leaves the phone without consent (sync payload traced) | auto | yes | pending |  |  |
| lon-18 | failure handling | Longevity, biomarkers and metabolic review: missing or bad input gives a plain message and a way forward | auto |  | pending |  |  |
| lon-19 | observed usability | Longevity, biomarkers and metabolic review: new testers complete the main task unassisted | human |  | pending |  |  |
| lon-20 | validation | Longevity: physician review of biomarker ranges | external | yes | pending |  |  |

## Family history and genetics

8/20 passed (8 automated). Critical still pending: fam-09, fam-15, fam-16, fam-17, fam-20. 

| # | Dimension | Check | Kind | Critical | Status | Evidence | Remaining risk |
|---|---|---|---|---|---|---|---|
| fam-01 | privacy | Consent recorded before family history is used | auto | yes | pass | tests/family.test.mjs + tests/family-ui.cjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), synthetic rows; 1 browser run) |  |
| fam-02 | correctness | Genetics informational only, never active | auto | yes | pass | tests/family.test.mjs + tests/family-ui.cjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), source scan; 1 browser run) |  |
| fam-03 | correctness | Age restrictions enforced | auto | yes | pass | tests/family.test.mjs + tests/family-5of5.test.mjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), synthetic ages) |  |
| fam-04 | data integrity | Family data kept separate from the person's own | auto |  | pending |  |  |
| fam-05 | correctness | No unsupported inference from family history | auto | yes | pass | tests/family-5of5.test.mjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), every condition) |  |
| fam-06 | useful action | Family history leads to a relevant screening reminder | auto |  | pass | tests/family-5of5.test.mjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), every condition) |  |
| fam-07 | failure handling | Unknown relatives stay unknown | auto |  | pass | tests/family.test.mjs + tests/family-5of5.test.mjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), synthetic relatives) |  |
| fam-08 | personalisation | Genes row sits after Family history as information | auto |  | pass | tests/longevity-layout-1215.cjs (Claude (automated test), 2026-12-15, claude/qk-health-update (v259), 1 account) |  |
| fam-09 | validation | Genetic counsellor or physician review | external | yes | pending |  |  |
| fam-10 | observed usability | Testers understand genetics is not active | human |  | pending |  |  |
| fam-11 | reliability | Survives restart | auto |  | pending |  |  |
| fam-12 | privacy | Not synced to a coach | auto |  | pass | tests/family-5of5.test.mjs + tests/family.test.mjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), source scan) |  |
| fam-13 | accessibility | Family history and genetics: every control ≥44 px, labelled, visible focus at 320×568 | auto |  | pending |  |  |
| fam-14 | accessibility | Family history and genetics: works with large text and in Urdu RTL where supported | human |  | pending |  |  |
| fam-15 | reliability | Family history and genetics: offline use, restart and background resume lose no entry | auto | yes | pending |  |  |
| fam-16 | data integrity | Family history and genetics: no duplicate saves and no data from another account after switching | auto | yes | pending |  |  |
| fam-17 | privacy | Family history and genetics: nothing private leaves the phone without consent (sync payload traced) | auto | yes | pending |  |  |
| fam-18 | failure handling | Family history and genetics: missing or bad input gives a plain message and a way forward | auto |  | pending |  |  |
| fam-19 | observed usability | Family history and genetics: new testers complete the main task unassisted | human |  | pending |  |  |
| fam-20 | validation | Family history: testers enter it without confusion | human | yes | pending |  |  |

## Skin

5/20 passed (5 automated). Critical still pending: skn-02, skn-03, skn-07, skn-08, skn-15, skn-16, skn-17, skn-20. 

| # | Dimension | Check | Kind | Critical | Status | Evidence | Remaining risk |
|---|---|---|---|---|---|---|---|
| skn-01 | correctness | Trends only between photos in similar light | auto | yes | pass | tests/qk-1215-p0.test.mjs + tests/skincheck.test.mjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), synthetic checks) |  |
| skn-02 | correctness | NOISE_SD measured from grey-card captures, reviewed, not assumed | auto | yes | pending |  | package ready; QK photos needed |
| skn-03 | validation | Repeatability, bias and error vs dermatologist reference by skin tone, with n and intervals | external | yes | pending |  |  |
| skn-04 | useful action | First visit: one guided capture; repeat: last comparable record and next action | auto |  | pending |  |  |
| skn-05 | failure handling | Incomparable photos: dated records and a retake option only | auto |  | pending |  |  |
| skn-06 | correctness | Restricted products and red flags governed by safety logic | auto | yes | pass | tests/skincheck.test.mjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), synthetic profiles) |  |
| skn-07 | data integrity | Deleting removes derived records and queued uploads | auto | yes | pending |  |  |
| skn-08 | privacy | No upload of client photos without authorisation | auto | yes | pending |  |  |
| skn-09 | correctness | Grey-card tool rejects clipped, reflective, uneven or blurred captures | auto |  | pass | tests/greycard.test.mjs (Claude (automated test), 2026-12-15, claude/qk-health-update (v259), synthetic captures) |  |
| skn-10 | reliability | Same inputs give the same report | auto |  | pass | tests/greycard-cli.test.mjs (Claude (automated test), 2026-12-15, claude/qk-health-update (v259), synthetic captures) |  |
| skn-11 | observed usability | Testers take a usable photo first time | human |  | pending |  |  |
| skn-12 | personalisation | Cycle and food links shown as patterns, not causes | auto |  | pass | tests/skincheck.test.mjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), synthetic check series) |  |
| skn-13 | accessibility | Skin: every control ≥44 px, labelled, visible focus at 320×568 | auto |  | pending |  |  |
| skn-14 | accessibility | Skin: works with large text and in Urdu RTL where supported | human |  | pending |  |  |
| skn-15 | reliability | Skin: offline use, restart and background resume lose no entry | auto | yes | pending |  |  |
| skn-16 | data integrity | Skin: no duplicate saves and no data from another account after switching | auto | yes | pending |  |  |
| skn-17 | privacy | Skin: nothing private leaves the phone without consent (sync payload traced) | auto | yes | pending |  |  |
| skn-18 | failure handling | Skin: missing or bad input gives a plain message and a way forward | auto |  | pending |  |  |
| skn-19 | observed usability | Skin: new testers complete the main task unassisted | human |  | pending |  |  |
| skn-20 | validation | Skin: dermatologist review of every visible claim | external | yes | pending |  |  |

## Hair

4/20 passed (4 automated). Critical still pending: hai-01, hai-02, hai-03, hai-15, hai-16, hai-17, hai-20. 

| # | Dimension | Check | Kind | Critical | Status | Evidence | Remaining risk |
|---|---|---|---|---|---|---|---|
| hai-01 | correctness | Image quality, logged counts, reported concerns and trends kept separate | auto | yes | pending |  |  |
| hai-02 | correctness | Comparisons only like with like (view, distance, light, parting) | auto | yes | pending |  |  |
| hai-03 | validation | Validated against repeated reviewed counts; false alerts and delay reported | external | yes | pending |  |  |
| hai-04 | correctness | No diagnosis from a selfie | auto | yes | pass | tests/hair.test.mjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), all card text) |  |
| hai-05 | useful action | Repeat visit shows last comparable record and next action | auto |  | pending |  |  |
| hai-06 | failure handling | Missing logs are unknown | auto |  | pending |  |  |
| hai-07 | personalisation | Cycle link only when the person turns it on | auto |  | pass | tests/hair.test.mjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), synthetic profiles) |  |
| hai-08 | data integrity | Deleting removes photos and counts | auto |  | pending |  |  |
| hai-09 | privacy | Photos kept only if the person chooses | auto |  | pass | tests/hair.test.mjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), synthetic store) |  |
| hai-10 | reliability | Survives restart | auto |  | pending |  |  |
| hai-11 | observed usability | Testers understand a trend line | human |  | pending |  |  |
| hai-12 | correctness | Red flags route to a doctor first | auto |  | pass | tests/hair.test.mjs + tests/hair-ui.cjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), synthetic profiles; 1 browser run) |  |
| hai-13 | accessibility | Hair: every control ≥44 px, labelled, visible focus at 320×568 | auto |  | pending |  |  |
| hai-14 | accessibility | Hair: works with large text and in Urdu RTL where supported | human |  | pending |  |  |
| hai-15 | reliability | Hair: offline use, restart and background resume lose no entry | auto | yes | pending |  |  |
| hai-16 | data integrity | Hair: no duplicate saves and no data from another account after switching | auto | yes | pending |  |  |
| hai-17 | privacy | Hair: nothing private leaves the phone without consent (sync payload traced) | auto | yes | pending |  |  |
| hai-18 | failure handling | Hair: missing or bad input gives a plain message and a way forward | auto |  | pending |  |  |
| hai-19 | observed usability | Hair: new testers complete the main task unassisted | human |  | pending |  |  |
| hai-20 | validation | Hair: dermatologist or trichologist review | external | yes | pending |  |  |

## Cross-system decisions

3/20 passed (3 automated). Critical still pending: xsy-01, xsy-04, xsy-05, xsy-15, xsy-16, xsy-17, xsy-20. 

| # | Dimension | Check | Kind | Critical | Status | Evidence | Remaining risk |
|---|---|---|---|---|---|---|---|
| xsy-01 | correctness | One consistent action per day across tabs | auto | yes | pending |  |  |
| xsy-02 | correctness | Older decisions invalidated by newer data | auto | yes | pass | tests/qk-1215-safety-now.test.mjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), synthetic state) |  |
| xsy-03 | useful action | Reasons shown for each decision | auto |  | pass | tests/daybrain.test.mjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), synthetic day) |  |
| xsy-04 | useful action | Undo for every automatic change | auto | yes | pending |  |  |
| xsy-05 | correctness | No conflicting recommendations between tabs | auto | yes | pending |  |  |
| xsy-06 | personalisation | Uncertain numbers never drive plan changes | auto |  | pass | tests/qk-1215-p0.test.mjs (Claude (automated test), 2026-12-15, claude/qk-health-update (v259), synthetic) |  |
| xsy-07 | data integrity | One source of truth per measurement | auto |  | pending |  |  |
| xsy-08 | failure handling | A failing subsystem leaves others working | auto |  | pending |  |  |
| xsy-09 | validation | Cross-system rules reviewed together by a clinician and coach | external |  | pending |  |  |
| xsy-10 | observed usability | Testers never see two different "next steps" | human |  | pending |  |  |
| xsy-11 | privacy | No cross-system leak to coach surfaces | auto |  | pending |  |  |
| xsy-12 | reliability | Decisions recomputed on fresh load | auto |  | pending |  |  |
| xsy-13 | accessibility | Cross-system decisions: every control ≥44 px, labelled, visible focus at 320×568 | auto |  | pending |  |  |
| xsy-14 | accessibility | Cross-system decisions: works with large text and in Urdu RTL where supported | human |  | pending |  |  |
| xsy-15 | reliability | Cross-system decisions: offline use, restart and background resume lose no entry | auto | yes | pending |  |  |
| xsy-16 | data integrity | Cross-system decisions: no duplicate saves and no data from another account after switching | auto | yes | pending |  |  |
| xsy-17 | privacy | Cross-system decisions: nothing private leaves the phone without consent (sync payload traced) | auto | yes | pending |  |  |
| xsy-18 | failure handling | Cross-system decisions: missing or bad input gives a plain message and a way forward | auto |  | pending |  |  |
| xsy-19 | observed usability | Cross-system decisions: new testers complete the main task unassisted | human |  | pending |  |  |
| xsy-20 | validation | Cross-system: walkthrough of 10 realistic weeks with the owner | human | yes | pending |  |  |

## Watch and other devices

7/20 passed (7 automated). Critical still pending: dev-08, dev-15, dev-16, dev-17, dev-20. 

| # | Dimension | Check | Kind | Critical | Status | Evidence | Remaining risk |
|---|---|---|---|---|---|---|---|
| dev-01 | correctness | Per-provider pairing states are real, never faked | auto | yes | pass | tests/health.test.mjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), synthetic platforms) |  |
| dev-02 | reliability | Offline Watch sets replay in order with timestamps | auto | yes | pass | tests/workoutsync.test.mjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), synthetic op logs) |  |
| dev-03 | data integrity | Duplicate prevention between Watch, phone and Apple Health | auto | yes | pass | tests/workoutsync.test.mjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), synthetic phone, watch and Apple Health logs) |  |
| dev-04 | data integrity | Account separation: no data mixes between accounts | auto | yes | pass | tests/workoutsync.test.mjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), 2 synthetic accounts) |  |
| dev-05 | failure handling | Unavailable device: manual alternative offered | auto |  | pending |  |  |
| dev-06 | correctness | Finished workout's rest timer cannot restart | auto |  | pass | tests/qk-1215-p0.test.mjs + tests/workoutsync.test.mjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), synthetic workout) |  |
| dev-07 | correctness | Conflicting set weights both kept | auto |  | pass | tests/qk-1215-p0.test.mjs + tests/workoutsync.test.mjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), synthetic sets) |  |
| dev-08 | validation | 25 Watch tests on the real iPhone and Watch | human | yes | pending |  |  |
| dev-09 | useful action | Pairing steps in plain words | auto |  | pending |  |  |
| dev-10 | observed usability | Testers pair a Watch unassisted | human |  | pending |  |  |
| dev-11 | privacy | Health data permissions requested only when needed | auto |  | pass | tests/health-ui.cjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), 1 browser run, stubbed plugin) |  |
| dev-12 | personalisation | Works fully without any device | auto |  | pending |  |  |
| dev-13 | accessibility | Watch and other devices: every control ≥44 px, labelled, visible focus at 320×568 | auto |  | pending |  |  |
| dev-14 | accessibility | Watch and other devices: works with large text and in Urdu RTL where supported | human |  | pending |  |  |
| dev-15 | reliability | Watch and other devices: offline use, restart and background resume lose no entry | auto | yes | pending |  |  |
| dev-16 | data integrity | Watch and other devices: no duplicate saves and no data from another account after switching | auto | yes | pending |  |  |
| dev-17 | privacy | Watch and other devices: nothing private leaves the phone without consent (sync payload traced) | auto | yes | pending |  |  |
| dev-18 | failure handling | Watch and other devices: missing or bad input gives a plain message and a way forward | auto |  | pending |  |  |
| dev-19 | observed usability | Watch and other devices: new testers complete the main task unassisted | human |  | pending |  |  |
| dev-20 | validation | Devices: Garmin/WHOOP/Oura shown as not available, never as connected | human | yes | pending |  |  |

## Coaching, reminders and support

8/20 passed (8 automated). Critical still pending: cch-11, cch-15, cch-16, cch-17, cch-20. 

| # | Dimension | Check | Kind | Critical | Status | Evidence | Remaining risk |
|---|---|---|---|---|---|---|---|
| cch-01 | privacy | Coach sees only what the person consented to | auto | yes | pass | tests/mood.test.mjs + tests/rehab-share.test.mjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), synthetic states) |  |
| cch-02 | privacy | Least disclosure: counts, never notes | auto | yes | pass | tests/support-flow.test.mjs + tests/mood.test.mjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), synthetic care summary) |  |
| cch-03 | correctness | Delivery status accurate (shown ≠ helped ≠ contacted) | auto | yes | pass | tests/support-flow.test.mjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), 1 synthetic request across time) |  |
| cch-04 | useful action | Quiet hours respected | auto |  | pass | tests/mealremind.test.mjs + tests/train-remind.test.mjs + tests/cycle.test.mjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), synthetic times) |  |
| cch-05 | useful action | Reminders can be turned off per kind | auto |  | pass | tests/mealremind.test.mjs + tests/habits.test.mjs + tests/care.test.mjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), one reminder kind each) |  |
| cch-06 | failure handling | Failed message shows it did not send | auto |  | pass | tests/support-flow.test.mjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), 1 synthetic request) |  |
| cch-07 | reliability | Reminders fire when the app is closed (native) | auto |  | pending |  |  |
| cch-08 | personalisation | Reminder times follow the person's schedule | auto |  | pass | tests/train-remind.test.mjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), synthetic plans) |  |
| cch-09 | data integrity | Withdrawn support requests disappear from the coach view | auto |  | pass | tests/support-flow.test.mjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), 1 synthetic request) |  |
| cch-10 | observed usability | Clients understand what the coach can see | human |  | pending |  |  |
| cch-11 | validation | Coach access boundaries reviewed for privacy law (UAE, Pakistan) | external | yes | pending |  |  |
| cch-12 | correctness | No escalating notifications after a decline | auto |  | pending |  |  |
| cch-13 | accessibility | Coaching, reminders and support: every control ≥44 px, labelled, visible focus at 320×568 | auto |  | pending |  |  |
| cch-14 | accessibility | Coaching, reminders and support: works with large text and in Urdu RTL where supported | human |  | pending |  |  |
| cch-15 | reliability | Coaching, reminders and support: offline use, restart and background resume lose no entry | auto | yes | pending |  |  |
| cch-16 | data integrity | Coaching, reminders and support: no duplicate saves and no data from another account after switching | auto | yes | pending |  |  |
| cch-17 | privacy | Coaching, reminders and support: nothing private leaves the phone without consent (sync payload traced) | auto | yes | pending |  |  |
| cch-18 | failure handling | Coaching, reminders and support: missing or bad input gives a plain message and a way forward | auto |  | pending |  |  |
| cch-19 | observed usability | Coaching, reminders and support: new testers complete the main task unassisted | human |  | pending |  |  |
| cch-20 | validation | Coaching: coaches confirm the dashboard shows no private details | human | yes | pending |  |  |

## Reliability and performance

0/20 passed (0 automated). Critical still pending: rel-01, rel-02, rel-03, rel-04, rel-05, rel-06, rel-09, rel-15, rel-16, rel-17, rel-20. 

| # | Dimension | Check | Kind | Critical | Status | Evidence | Remaining risk |
|---|---|---|---|---|---|---|---|
| rel-01 | reliability | Cold launch time measured on the iPhone 12 Pro Max | human | yes | pending |  |  |
| rel-02 | reliability | Warm launch time measured on device | human | yes | pending |  |  |
| rel-03 | reliability | p95 interaction and save times measured on device | human | yes | pending |  |  |
| rel-04 | reliability | Crash-free sessions measured over a pilot | external | yes | pending |  |  |
| rel-05 | reliability | Offline recovery: queued writes sync once | auto | yes | pending |  |  |
| rel-06 | data integrity | Storage migration from older versions keeps all data | auto | yes | pending |  |  |
| rel-07 | failure handling | Low storage handled without data loss | auto |  | pending |  |  |
| rel-08 | useful action | Service worker update does not interrupt a workout | auto |  | pending |  |  |
| rel-09 | correctness | Full unit and browser suites pass on the release build | auto | yes | pending |  |  |
| rel-10 | personalisation | Android build parity (later) | auto |  | pending |  |  |
| rel-11 | observed usability | No tester reports a freeze | human |  | pending |  |  |
| rel-12 | privacy | No secrets in the shipped bundle | auto |  | pending |  |  |
| rel-13 | accessibility | Reliability and performance: every control ≥44 px, labelled, visible focus at 320×568 | auto |  | pending |  |  |
| rel-14 | accessibility | Reliability and performance: works with large text and in Urdu RTL where supported | human |  | pending |  |  |
| rel-15 | reliability | Reliability and performance: offline use, restart and background resume lose no entry | auto | yes | pending |  |  |
| rel-16 | data integrity | Reliability and performance: no duplicate saves and no data from another account after switching | auto | yes | pending |  |  |
| rel-17 | privacy | Reliability and performance: nothing private leaves the phone without consent (sync payload traced) | auto | yes | pending |  |  |
| rel-18 | failure handling | Reliability and performance: missing or bad input gives a plain message and a way forward | auto |  | pending |  |  |
| rel-19 | observed usability | Reliability and performance: new testers complete the main task unassisted | human |  | pending |  |  |
| rel-20 | validation | Reliability: two-week device pilot with crash logs | external | yes | pending |  |  |

## Faith and calm (Quran, Peace, Ramadan)

4/20 passed (4 automated). Critical still pending: fth-02, fth-09, fth-15, fth-16, fth-17, fth-20. 

| # | Dimension | Check | Kind | Critical | Status | Evidence | Remaining risk |
|---|---|---|---|---|---|---|---|
| fth-01 | correctness | Quran text and audio from verified sources | auto | yes | pass | tests/quran.test.mjs + tests/surahplay.test.mjs + tests/dailyname.test.mjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), full bundled text (structure and source, not provenance)) |  |
| fth-02 | personalisation | Faith content only for people who choose it; never assumed | auto | yes | pending |  |  |
| fth-03 | useful action | Quran and Peace one tap from Mind | auto |  | pass | tests/mind-choice-1215.cjs (Claude (automated test), 2026-12-15, claude/qk-health-update (v259), 1 account) |  |
| fth-04 | useful action | Ramadan cards only while Ramadan mode is on | auto |  | pass | tests/ramadan-ui.cjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), 1 browser account) |  |
| fth-05 | personalisation | Secular calm option respected everywhere | auto |  | pending |  |  |
| fth-06 | reliability | Offline reading of saved surahs | auto |  | pending |  |  |
| fth-07 | data integrity | Memorisation progress saved once | auto |  | pending |  |  |
| fth-08 | failure handling | Audio failure leaves text usable | auto |  | pending |  |  |
| fth-09 | validation | Religious content reviewed by a qualified scholar | external | yes | pending |  |  |
| fth-10 | observed usability | Testers find the Quran reader unassisted | human |  | pending |  |  |
| fth-11 | privacy | Faith preference not shared with a coach | auto |  | pending |  |  |
| fth-12 | correctness | Prayer and fasting times correct for UAE and Pakistan | auto |  | pass | tests/prayer.test.mjs (Claude (automated test), 2026-12-16, claude/qk-health-update (v259), Dubai and Karachi, 29 Nov 2026 and Ramadan Feb 2027) |  |
| fth-13 | accessibility | Faith and calm (Quran, Peace, Ramadan): every control ≥44 px, labelled, visible focus at 320×568 | auto |  | pending |  |  |
| fth-14 | accessibility | Faith and calm (Quran, Peace, Ramadan): works with large text and in Urdu RTL where supported | human |  | pending |  |  |
| fth-15 | reliability | Faith and calm (Quran, Peace, Ramadan): offline use, restart and background resume lose no entry | auto | yes | pending |  |  |
| fth-16 | data integrity | Faith and calm (Quran, Peace, Ramadan): no duplicate saves and no data from another account after switching | auto | yes | pending |  |  |
| fth-17 | privacy | Faith and calm (Quran, Peace, Ramadan): nothing private leaves the phone without consent (sync payload traced) | auto | yes | pending |  |  |
| fth-18 | failure handling | Faith and calm (Quran, Peace, Ramadan): missing or bad input gives a plain message and a way forward | auto |  | pending |  |  |
| fth-19 | observed usability | Faith and calm (Quran, Peace, Ramadan): new testers complete the main task unassisted | human |  | pending |  |  |
| fth-20 | validation | Faith: testers say the content is respectful | human | yes | pending |  |  |

