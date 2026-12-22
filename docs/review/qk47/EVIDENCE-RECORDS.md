# Evidence record per department (QK 4.7 brief, deliverable 3)

Build: branch `claude/studio-47` (cut from `claude/studio` 2b12b641, merged with ca99f180, cache v310 plus this branch's
changes). Written 21 Dec 2026. Denominator: 25 departments.

**How to read this.** Three kinds of evidence are kept apart in every row:

- **Real**: a person on a real device, a qualified reviewer, or real participants. *None exists yet for any department.*
- **Simulated**: automated tests on synthetic people (unit tests, headless-browser emulation, the 100,000-person
  synthetic regression). Useful for finding defects; it can never assign a score.
- **Pending**: a protocol written and waiting for a device, a reviewer or participants.

**Status words** (from the brief): Blocked, Unverified, Candidate 4.7/4.8, Confirmed (a reviewer signs the exact claim,
version, population and scope). No department is Confirmed: no reviewer has signed anything, and no protocol below is
approved. "Owner" is the proposed review owner named in the brief, not a person who has agreed.

Common to every row unless it says otherwise: **approved protocol** none (proposals only); **comparator** the v309
review (2b12b641) and, for the synthetic regression, the same synthetic people on 2b12b641; **real numerator /
denominator** 0 / 0 (no participants); **time** not measured on people; **uncertainty** not estimable without
participants; **subgroup failures** unknown for real use; **review date** none set. Reopen any row whose code changes
after 21 Dec 2026.

| # | Department (owner) | Baseline | Status now | Simulated evidence (this branch) | Pending (needs) | Remaining gaps |
|---|---|---|---|---|---|---|
| 01 | Everyday strength training (engineer, strength coach) | 3.8 | Unverified | B1-3: a warm-up alone is never a completed session; started, partial, safety-stop and adjusted kept apart across plan, Home, calendar, rewards, personal model (`tests/workout-done-b13.test.mjs` 28/28; baseline 11/28) | Independent workout diary scored against every screen; 20-person protocol | One-tap "Start 15 min / keep / reschedule" return not built; personal bests not re-audited |
| 02 | Nutrition and meal logging (dietitian, engineer) | 3.6 | Unverified | B1-4: one date-aware target for Food, Ask QK, voice and chat (2,280 − 650 = 1,630 everywhere); hidden calories leave no calorie figure in text, labels or speech (`tests/meal-figures-b14.test.mjs` 22/22) | Weighed recipes for roti, daal, biryani, chai; 60 s per meal; portion error by input method | Past-day targets worked out, not stored; Nutrition layout not changed |
| 03 | Micronutrient tracking (dietitian, data lead) | 2.0 | Unverified | none new | 29 nutrients mapped by source, edible weight, raw/cooked, yield; reuse rights for the Pakistan 2001 table and FoodData Central | No work this round |
| 04 | Supplement checks (pharmacist, clinician) | 3.3 | Unverified | none new | Dosing cases, duplicate ingredients, unit conversion, one rule everywhere | No work this round |
| 05 | Coaching across features (lead coach, designer) | 3.8 | Unverified | B1-3 and B1-4 make the coach's inputs agree (completed vs started sessions; one meal target) | One recommendation from dated, consented signals; safety over preference | Single-recommendation engine not built |
| 06 | Athlete Performance Lab (performance coach, sports scientist) | 3.6 | Unverified | none new | Cricket fast bowlers: planned vs actual deliveries, standardised retests | No work this round |
| 07 | Camera biomechanics (biomechanics lab, engineer) | 2.5 | Unverified | none new | Squat reps, side-view knee angle, one- vs two-phone, against a lab reference | No reference comparison exists |
| 08 | Injury rehabilitation (physiotherapist, engineer) | 3.0 | Unverified | B1-5: page shows only the plan's region; squats saved only onto a leg plan; warnings persist across knee → shoulder → knee; clinician clearance recorded as unverified (`tests/rehab-region-b15.cjs` 20/20, baseline 13/20; `tests/rehab-sleep-b15.test.mjs` 25/25) | Physio review of stop conditions across sessions and sync; signature on the self-clearance protocol (switched on for review, unsigned) | Clinician identity is a PIN on the patient's phone, not verified (decision for QK) |
| 09 | Sleep and recovery (recovery lead, engineer) | 3.5 | Unverified | B1-5: night named by wake date ("Last night" only for today); device / typed / corrected kept apart; delayed sync, shift work, missing and future nights tested | Real iPhone + watch data: naps vs main sleep | `js/brain-patterns.js` still bypasses the sleep resolver; naps not on the Brain tile |
| 10 | Wearables and sync (mobile engineer, device tester) | 3.0 | Unverified | Existing `setsync.pglite` 27/27 | Watch edits, offline queue, permission change, account switch on real devices | No work this round |
| 11 | Menstrual health (women's health clinician, data lead) | 3.5 | Unverified | B1-2a: research permission separate from tracking; experiments off until a separate dated yes; withdrawal keeps tracking (14/14; four cycle browser files and `tests/e2e.cjs` pass) | Clinician review of wording, uncertainty, asking before training changes | Date-range display not re-audited |
| 12 | Mental well-being (mental-health clinician, designer) | 2.5 | **Unverified. On by QK's decision (22 Dec 2026)**; clinical review not signed | B1-1: PHQ-9 item 9 above 0 shows support at answer time, before save, after a failed save, offline, and on later visits; no reassurance beside it; other accounts never see open answers (`tests/braincheck-ui.cjs` 21/21 Karachi and Dubai; baseline 10 fail + timeout) | The mental-health therapist QK has onboarded completes and signs `mood-check-clinician-review.md` | Code defect fixed; clinical sign-off missing |
| 13 | Brain and cognitive practice (cognitive scientist, designer) | 3.1 | Unverified | Sleep tile date and source (B1-5); anatomy labelled "Illustration, not a scan" | Practice runs, interruptions, uncertainty review | Trends not re-audited |
| 14 | Blood results and organ views (lab clinician, engineer) | 3.4 | Unverified | Existing `studio-health-ui.cjs` 74/74 | Extraction checked against original reports | No new work |
| 15 | Fitness age and body composition (exercise scientist, clinician) | 3.3 | Unverified | none new | Method disclosure, resting heart rate source and date | No work this round |
| 16 | Skin and face tracking (dermatology, imaging) | 2.8 | Unverified | none new | Pose, distance, light matching | No work this round |
| 17 | Hair and scalp (dermatology, imaging) | 2.5 | Unverified | none new | Repeatable parting and framing | No work this round |
| 18 | Hearing and vision (audiologist, eye-care) | 2.0 | Unverified | none new | Screening vs practice; validated protocols | No work this round |
| 19 | Digestive health (GI dietitian, designer) | 3.0 | Unverified | none new | Timed symptoms vs portions, counterexamples | No work this round |
| 20 | Family history (clinical reviewer, privacy lead) | 3.0 | Unverified | none new | Sharing preview | No work this round |
| 21 | Onboarding, navigation and design (designer, researcher) | 3.7 | Unverified | Journey matrix (`BATCH2.md`): seven journey files pass on classic + full sign-up; on the shipped default (Studio + short sign-up) they cannot walk the short path, so the default journey is not covered by them | 20-person round in Pakistan, after owner authorisation; journey tests rewritten for the short path | Default-build journey coverage is the gap |
| 22 | Acquisition, retention and rewards (founder, analyst) | 3.4 | Unverified | Synthetic regression, baseline vs this branch (`REGRESSION-100K.md`) | Consented real tracking of arrival and first win (not collected) | Synthetic behaviour is modelled, not observed |
| 23 | Coach access and Ask QK (coaching lead, engineer) | 3.2 | Unverified | B1-4: meal answers use the day's own target, say when an old target was worked out, honour hidden calories (`tests/askqk.test.mjs` 29/29) | Response window and human/automated label review | Label not re-audited |
| 24 | Privacy and data control (privacy lead, backend) | 3.0 | Unverified | Two-account emulation 64 + 21 + 149 + 62 + 27 checks pass (`privacy-two-accounts.md`) | Two real devices with offline revocation (protocol written); live schema check | Five early migrations have no undo script; controls not yet in one place |
| 25 | Speed and accessibility (performance, accessibility) | 2.0 | Unverified | Simulated (browser on a Mac, slow 4G, CPU ×4, 3 runs): first usable action 14.7 s production-like serving, 41.2 s plain serving, 386 requests, 2.86 MB compressed (`BATCH2.md` 2). Tap audit, 15 screens on the shipped default: 139 → 20 controls under 44 px (B2-1). Urdu chat lines now right to left per line (B2-2, `tests/assist-lang.test.mjs`) | Named low-cost Android and iPhone on fixed slow-4G, 20 cold starts each; VoiceOver, TalkBack, large text, Urdu right to left with a native reader | First visit is about three times the proposed 5 s goal; the start-up code is the cause (not yet split) |

**Count.** Confirmed at 4.7 or higher: **0 of 25**. At 4.8 or higher: **0 of 25**. Candidate for 4.7: **0 of 25**
(every candidate rule needs real users finishing tasks). Blocked for client use: **0 of 25** (12 was switched on by QK on 22 Dec 2026; its clinical review is still unsigned). Weakest by the v309
baseline: 03, 18 and 25 at 2.0 each.
