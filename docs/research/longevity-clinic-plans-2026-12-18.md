# Longevity clinic layout: Check → Result → Plan (18 December 2026)

QK, 18 Dec 2026: "like a client has entered a futuristic longevity clinic where they can get their body transformed
in all aspects". Every Longevity area now follows one layout (`js/longevity-plan.js`): a Check card at the top, a
result strip, and a plan in four fixed parts (Care, Food, Habits, Moves and drills), then "See a doctor if".

| Area | Check | Plan logic | Sources | Tests |
|---|---|---|---|---|
| Scalp | camera scanner + photo skin readings | `scalpPlan` in `js/scalp.js` (reuses `js/hair.js` cards) | `PLAN_SRC`, `js/hair.js` SRC | `tests/longevity-plan.test.mjs`, `tests/longevity-clinic-ui.cjs` |
| Skin | camera skin check | `recommend` + `skinPlan` in `js/skincare.js` | HABITS sources, `MOVES` | same |
| Heart | fingertip camera | `js/heartplan.js` | `SRC` there (AHA, Zhang 2016, Reimers 2018, WHO 2020, PREDIMED, Pietilä 2018, Lehrer 2020) | same |
| Gut | warning signs + after-meal note | `gutPlan` in `js/gut.js`, behind `GUT_FLAGS.digestionView` (still off pending clinical review) | `PLAN_SRC` there (NICE CG61, Wastyk 2021, Johannesson 2011, Dainese 2004) | `tests/gut-organs-bowl.test.mjs`, `tests/longevity-plan.test.mjs` |
| Brain and mood | PHQ-4 weekly, PHQ-9, GAD-7; sequence memory; symbol match | `js/braincheck.js` | Kroenke 2001/2009, Spitzer 2006 (Pfizer: free to use); Northey 2018; Lancet Commission 2024 | `tests/braincheck.test.mjs` |
| Mouth, eyes and ears | questions | `js/senses.js` | NHS, NICE CG19, Cochrane 2019, WHO, AAO, ADA, Wu 2018 | `tests/senses.test.mjs` |

Benchmark research (clinics, DoH Abu Dhabi Healthy Longevity Medicine Clinic Standard 2024, phone tests, licences):
side-session notes `longevity-clinic-benchmark-2026-12-18.md`.

Our judgement [J], to re-check: scalp skin cut-offs; resting rate 80 as the "bring it down" line; brain-speed "about
the same" within 10% of own base after 3 warm-up runs; the "one low HRV morning" card.

Not built, and why: PSS-10 and WHO-5 (licences exclude commercial use without permission); hearing digits-in-noise
(needs language recordings and cut-offs); grip by camera (no method); brain scans, ECG, bloods (a phone cannot).
Open for QK or compliance: helpline numbers per country on official pages; whether to name the DoH markers; a
clinician's review of the gut wording before its switch goes on for everyone.
