# Clinician review queue

Every item below is waiting for a licensed clinician. Nothing here has been reviewed. Reviewer, registration, date and decision are blank on purpose and must be filled by the reviewer, never by the app team.

`[J]` = engineering judgement, no outside source. Items for bloods, blood pressure, supplements, kidney and vitamin D are added when that branch is merged.

| # | Area | What needs a decision | Where | Reviewer | Date | Decision |
|---|---|---|---|---|---|---|
| 05-1 | Pregnancy, breastfeeding | Sign or reject the extra-energy pattern by trimester and feeding months (NICE NG247). No rule exists for recovery after a birth without breastfeeding. | `js/nutrition-targets.js` | | | |
| 05-2 | Pregnancy, breastfeeding | The four fallback lines shown while no target is set, for example: "While you are pregnant, the app tracks your meals without a calorie target. What you need changes through pregnancy. Your doctor or midwife sets it." | `STAGE_TRACK` | | | |
| 05-3 | Pregnancy, breastfeeding | [J] The dieting allowance is never applied in a maternal stage. [J] The stage hides the figure even if she switched calories on. | `js/nutrition.js` | | | |
| 06-1 | Maternal warnings | Wording of the get-help text and the "Can you keep drinks down?" question, in English, Roman Urdu and Urdu. | `js/maternal-urgent.js` | | | |
| 06-2 | Maternal warnings | The sign word lists: fluids, heavy bleeding, bleeding, leaking, movement, head or vision, swelling, belly. | `js/maternal-urgent.js` | | | |
| 06-3 | Maternal warnings | [J] 42-day look-back for an open finding. [J] Hold until her own correction or a doctor's clearance. | `js/maternal-urgent.js` | | | |
| 07-1 | Ovulation | Wording: "The app does not confirm ovulation", and the window-permission wording. [J] Logged observations never raise evidence above "logged". | `js/cycle/evidence.js`, `js/hormones.js` | | | |
| 08-1 | Missed periods and a calorie cut | The private gap question, the permission wording, and the line shown when the cut is paused. The 90-day threshold (ACOG CO 651). [J] Her answer stands until a period is logged. | `js/cycle-care.js`, `js/nutrition-targets.js` | | | |
| 09-1 | Crisis wording | The whole phrase list and the context rules. Is a gentle check, not the full alarm, acceptable for a plain denial, a report about someone else, and a quotation? | `js/muhammad-safety.js` | | | |
| 09-2 | Crisis wording | The reply when someone writes about another person, in three languages. | `js/chatbot.js` | | | |
| 09-3 | Mood forms | [J] 14-day window; newest entry per form; a positive PHQ-9 item 9 stays on until a later PHQ-9. | `js/mood.js` | | | |
| 10-1 | Under 18 | Teen activity card (WHO 2020, ages 5 to 17; not in the brief's source list, so [J]). Teen sleep card (8 to 10 hours; 9 to 12 under 13; unknown-age minor gets 8 to 10 [J]). | `js/braincheck.js` | | | |
| 10-2 | Under 18 | [J] Sleep points under 18: full credit to half an hour above the band, 40 points lost per hour short. | `js/brain.js` | | | |
| 10-3 | Holds | The "Activity is on hold" card and its source line. | `js/braincheck.js` | | | |
| 11-1 | Rehab | Rule: an urgent-level answer at the start of rehab stops the flow before any test or exercise. Wording of the two stop lines. | `js/rehab-stop.js`, `js/rehab-flow.js` | | | |
| 12-1 | Camera movement check | [J] Thresholds for counting a single-leg squat (knee bend, phases, confidence, tilt). Finding wording "knee moved about N° toward the midline". | `js/kneetest.js` `SLS` | | | |
| 13-1 | Loading | [J] 25% step cap for experienced adults; 10% for beginners and under-18s. [J] Time windows for matching duplicate sessions. | `js/progression.js`, `js/trainload.js` | | | |
| 14-1 | Low energy | Wording of the "cannot tell" card. [J] Quality rules: 5 of 7 days logged; a day under 60% of her own median counts as part-logged. | `js/brain-signals.js`, `js/brain-rules.js` | | | |
| 14-2 | Low energy | Under 18: the adult 30 kcal/kg line is used only as a floor that prompts "eat enough", number hidden. A paediatric rule is needed. | `js/brain-signals.js` | | | |
| 14-3 | Low energy | Should the low-energy signal still reduce training volume when the member eats the app's own target? | `js/brain-rules.js` | | | |
| 15-1 | Sleep | [J] Wake-time spread uses the bed-time cut-points. New line about a steady wake time. | `js/sleep-core.js` | | | |
| 16-1 | Skin | [J] Grain thresholds; the camera noise figure they rest on is unmeasured. Wording of the "not read" line. Skin-tone concern (PubMed 40238107). | `js/skincheck.js` `GRAIN` | | | |
| 20-1 | Eyes and ears | Rule: the hold opens on a Yes to sudden sight loss, new flashes, floaters or a painful red eye, or a sudden hearing drop, and closes only on an explicit No or a doctor's clearance. Wording of the two "a blank is not a No" lines. | `js/senses.js` | | | |
| 20-2 | Family | [J] An under-18 age band refuses a family health summary even when the age field says adult. | `js/family.js` | | | |
| TC | Coordinator | The general hold line ("Please see a doctor before training…") is shown for every urgent source without naming it. Is one line right for all five? | `js/activity-gate.js` | | | |
