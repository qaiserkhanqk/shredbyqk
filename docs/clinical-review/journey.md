# Clinical review register: sign-up, profile, Home and memory

Written 23 Dec 2026 for the audit of 22 Dec 2026 (`docs/audit/2026-12-22/fixes-journey.md`).

**Nobody has reviewed these rules yet.** The "Reviewed by" column is empty on purpose. Only QK may fill it, with the
reviewer's real name, registration and date. No rule here is prescriptive: none gives a dose, a diagnosis or a
treatment. Each one only makes the app more careful, so each is live now ("safer by default") and is labelled [J]
(the app's own judgement) or carries a source in the code.

A reviewer may tighten, loosen or remove any of them. Until then they stay as written.

| Id | Rule (plain words) | Where | Basis | Live now? | Reviewer wanted | Reviewed by |
|---|---|---|---|---|---|---|
| J-HEALTH-1 | The health question offers these chips: diabetes, high blood pressure, heart condition, kidney disease, thyroid, PCOS, asthma, anaemia, joint or back problem, liver, pregnant or breastfeeding, other. PCOS and pregnancy are not shown to men; pregnancy is not shown to under-18s or when age is unknown. | `js/health-profile.js` CONDITIONS, `js/health-intake.js` | [J] list of common conditions | Yes | Physician | |
| J-HEALTH-2 | A skip is "not answered", never "none". Home asks once more, later. Supplement doses stay hidden until the person answers. | `js/health-intake.js` answerState, `js/laterq.js` | [J] stricter of the two readings | Yes | Physician, dietitian | |
| J-HEALTH-3 | With any of these declared, the app adds no extra training set by itself: diabetes, blood pressure, heart, kidney, asthma, anaemia, pregnancy, liver, thyroid, other, regular medicine, or any tick under "Anything we should know?". Easing still happens. | `js/health-intake.js` CAUTIOUS, `js/learn-guard.js` | [J] | Yes | Physician, strength coach | |
| J-SAFE-1 | Three pre-exercise questions in the app's own words: a doctor has said not to exercise; chest pain, fainting or unusual breathlessness when active; ill with a fever now. | `js/exercise-safety.js` SAFETY_ITEMS | Topic list from ACSM pre-participation screening update (Riebe 2015, PubMed 26473759, doi:10.1249/MSS.0000000000000664). The wording is the app's own, not that paper's questionnaire. | Yes | Physician | |
| J-SAFE-2 | "Yes" to either of the first two holds training and step challenges with "Please see a doctor before training". Only the member's record "A doctor has cleared me to exercise" lifts it. Un-ticking the answer does not. | `js/exercise-safety.js`, `js/activity-gate.js` reason `doctor` (first in the order) | [J] | Yes | Physician | |
| J-HEALTH-4 | Follow-up chips: under Diabetes, "Insulin" and "Sulfonylurea tablets"; under Joint or back problem, "Osteoporosis or low bone density", "Joint replacement" and "Arthritis". They are stored as flags that the training guards read. Osteoporosis, joint replacement, insulin and sulfonylurea also join the list in J-HEALTH-3. | `js/health-profile.js` (`under`), `js/health-intake.js` followUpsFor; read by `js/train-guard.js` (training's register) | [J] which follow-ups to ask | Yes | Physician, physiotherapist | |
| J-SAFE-4 | "A doctor has cleared me to exercise" also stores the flag `exerciseCleared`, which training uses to lift its blood-pressure, heart and postpartum guards. It can be recorded with or without a hold, always behind the same confirm ("Only confirm this if a doctor has told you…"). The member can remove it. A new "yes" on the safety check removes it. "None" and un-ticking never set it. | `js/exercise-safety.js` recordClearance, withdrawClearance | [J] | Yes | Physician | |
| J-SAFE-3 | "Ill with a fever now" makes today an ill day (the existing ill-day hold) and sets Longevity's illness flag for today. | `js/exercise-safety.js` | [J] standard sports-medicine advice; no single source cited | Yes | Physician | |
| J-AGE-1 | Under 13: sign-up stops with a kind message and keeps nothing. | `js/person.js` MIN_AGE, UNDER13_TEXT | Product rule (the app is for ages 13 and over) | Yes | QK | |
| J-AGE-2 | Age unknown: the under-18 training limits apply until an age is given. | `js/youth.js` isYouth | [J] stricter of the two | Yes | Strength coach, physician | |
| J-SEX-1 | Sex never answered, or "prefer not to say": resting energy uses the midpoint of the two Mifflin-St Jeor constants (−78 kcal). The app says calories use a middle estimate. | `js/person.js`, `js/nutrition.js` | Equation: Mifflin 1990, PubMed 2305711. The midpoint is [J]. | Yes | Dietitian | |
| J-LIMIT-1 | "Any limits on exercise?" maps a body area to the list workouts work around: lower or upper back → back; shoulder; elbow; wrist and hand → wrist; hip and pelvis → hip; knee. Neck, thigh, shin, ankle and foot, and "general" change no exercise; the plan says so and points to the Rehab safety check. | `js/limits.js` LIMIT_TO_PAIN | [J] | Yes | Physiotherapist | |
| J-LEARN-1 | What the app changes from the logs: load down 5% or 10%, one set fewer or one set more on the extras, from the cut-offs listed at the top of `js/learn.js`. | `js/learn.js` | [J] every number | Yes (unchanged; was live before) | Strength coach | |
| J-LEARN-2 | A learned "push" (one more set) is dropped while a hold is on, while a condition in J-HEALTH-3 is declared, or when the member has switched learned changes off. A learned "ease" is kept in the first two cases. | `js/learn-guard.js` guard | [J] | Yes | Strength coach, physician | |
| J-LEARN-3 | The app may offer one training time (07:00 or 18:00) from what the member told the coach or from the logs. It changes nothing until the member accepts. It can be undone. Never offered during a hold. | `js/learn-guard.js` offer, `js/learn-offer-ui.js` | [J] | Yes | QK | |
| J-TIME-1 | The Sukoon reminder's first time comes from the sign-up answer: morning 07:30, evening 20:30. The member can change it. | `js/signup-uses.js` WELL_TIMES | [J] | Yes | None needed | |
| J-RETURN-1 | A week or more with nothing recorded is a "return". One gap (7 days) for Home, Mind and the "What fits this week?" card. No day counts in the wording. | `js/return-rule.js` | [J] | Yes | QK | |

## Not changed here, and why

- The come-back **load** ramp after 14, 28 and 56 days (`js/personal.js` welcomeBack) is a training rule with its own
  review. It was left alone.
- The under-18 rules, consent gates, crisis wording and the Help now screen were not touched.
