# Rehab design-history file

The start of the design-history file that a quality system (ISO 13485, IEC 62304, ISO 14971) expects for the rehab
area. Each requirement has an ID, the source it follows, the code that does it, the test that proves it, and the
hazard it controls. Device status is an open decision: this file is written so it can be used whichever way it goes.

It follows `docs/rehab-and-performance-comparison-2026-12-06.md`, Part 1. Every threshold and question still needs
a registered physiotherapist's sign-off before release (decision D-013).

**Wording rule while unregistered:** the app measures and suggests exercises. It never says it diagnoses, treats or
cures.

## How this file is checked

`tests/rehab-traceability.test.mjs` (in `npm test`) fails if any requirement row loses its link:
- every ID is unique;
- every test file named exists, runs in `npm test`, `npm run test:e2e` or `npm run test:db`, and contains the ID;
- every code name in backticks exists in the code;
- every row names the hazard it controls;
- every hazard in the risk table names at least one control, and every control is a requirement ID in this file.

## Risk table (ISO 14971 style)

Severity is the worst credible harm. **Probability and residual risk are not estimated yet**: they need the
physiotherapist's review (decision D-013) and real use data, so they are left open rather than guessed.

| Hazard | Hazardous situation | Possible harm | Severity | Controls (requirement IDs) | Probability, residual risk |
|---|---|---|---|---|---|
| HZ-1 | Serious disease presenting as joint or back pain (aneurysm, arterial dissection, cauda equina, infection, PMR/GCA, AVN) | Death, stroke, permanent disability | Catastrophic | RF-1, RF-2, RF-3, RF-4, RF-5, RF-6, RF-9 | Open |
| HZ-2 | Carrying on exercising through a cardiac event, a new injury or a pain spike | Collapse, new tissue damage | Critical | RF-8, RF-9, RM-3 | Open |
| HZ-3 | A child or adolescent following an adult programme | Growth-plate injury; missed SUFE or Perthes | Critical | RF-7 | Open |
| HZ-4 | Progressing on a noisy, typed-in or unverified measurement | Re-injury from loading too early | Serious | OM-4, PS-2, PS-3, PS-4, LB-1, LB-2, LB-4 | Open |
| HZ-5 | Stopping rehab too early | Recurrence, re-injury | Serious | RF-10 | Open |
| HZ-6 | Progression decisions made on missing check-ins | Overload, flare-ups | Moderate | RM-1, RM-2, RM-4 | Open |
| HZ-7 | Impossible or mistyped values in the record | Wrong decisions by the app or the clinician | Moderate | OM-2, PS-1 | Open |
| HZ-8 | No record of who changed a programme, or a remote change outside the log | Untraceable decisions; liability | Moderate | OM-3, RF-9, PH-2, PH-6 | Open |
| HZ-9 | A report taken as clinician-verified when it isn't | Patient or third party relies on an unchecked clinician | Serious | PH-7, OM-5 | Open |
| HZ-10 | Health data shown or shared without consent, or with the wrong person | Privacy harm, discrimination | Serious | PH-1, PH-3, PH-4, PH-5, RM-3 | Open |
| HZ-11 | Using a licensed questionnaire without a licence, or the wrong threshold | Legal exposure; overstated progress | Minor | OM-1, OM-4 | Open |
| HZ-13 | Measuring a movement in a position that provokes the injury | Dislocation; damage to a repair | Critical | LB-3 | Open |
| HZ-12 | Accuracy of the app's angles never measured against a goniometer | Every angle-based decision rests on assumed error | Serious | PH-8, PS-2 | Open: the study itself is not run |

## Red flags, age gate, session stop, discharge (gap #4)

| ID | Requirement | Source | Code | Test | Hazard controlled |
|---|---|---|---|---|---|
| RF-1 | Ask about a possible aortic aneurysm (sudden tearing or throbbing back or belly pain; over 50, smoker, known aneurysm) on every lower-back programme. Emergency. | NICE NG156 (2020); Finucane et al., JOSPT 2020 | `js/rehab.js` `AAA` in `R.spine` | `tests/rehab-redflags.test.mjs` | Missed vascular emergency treated as back pain |
| RF-2 | Ask about polymyalgia rheumatica (50+, both shoulders or both hips, morning stiffness, onset over days to weeks) on shoulder and hip programmes. Doctor within 2 weeks; same day if headache, jaw or vision signs. | BSR PMR guideline (Dasgupta 2010, update 2024); NICE CKS | `PMR` in `R.shoulder`, `R.hip` | `tests/rehab-redflags.test.mjs` | Missed PMR or giant cell arteritis |
| RF-3 | Ask about a joint that became hot, red, swollen and very painful within a day without injury, on knee and ankle programmes. Doctor today. | NICE NG219 (2022); NICE CKS septic arthritis | `GOUT` in `R.knee`, `R.ankle` | `tests/rehab-redflags.test.mjs` | Septic arthritis or gout loaded with exercise |
| RF-4 | Ask about avascular necrosis risk (long-term steroids, heavy drinking, sickle cell, previous hip fracture or dislocation) on hip programmes. Doctor within 2 weeks. | Mont et al., JBJS Am 2020 | `AVN` in `R.hip` | `tests/rehab-redflags.test.mjs` | Collapse of the femoral head under load |
| RF-5 | Ask every programme about blood thinners with fast swelling, bad bruising or a head knock. Doctor today. Never skipped by a diagnosis. | NICE NG232 (2023) 1.4.11; Rodriguez-Merchan 2016 | `ANTICOAG` in `safetyQuestions` | `tests/rehab-redflags.test.mjs` | Missed bleed into a joint, muscle or the head |
| RF-6 | Neck programmes ask the full cervical arterial list: the 5 Ds and 3 Ns, a sudden new pain unlike any before (dissection), and Horner's signs. Emergency. | Rushton et al., IFOMPT framework, JOSPT 2023 | `CAD` in `R.neck` | `tests/rehab-redflags.test.mjs` | Stroke from an unrecognised arterial problem |
| RF-7 | Under 13: no programme. 13–17: only after a clinician's check and a parent's or guardian's agreement, recorded as not verified. Age is asked when the profile has none. | NICE CKS limp in children; Frush & Lindenfeld 2009 | `ageGate`, `openSafety` | `tests/rehab-redflags.test.mjs`, `tests/rehab-redflags-ui.cjs` | Growth-plate, SUFE or Perthes injury loaded with an adult programme |
| RF-8 | During or after any session, "Stop: something feels wrong" asks the exercise stop signs (chest pain, fainting, breathlessness; pop or giving way; pain far over the limit that doesn't settle) and the programme's own symptom flags. | ACSM GETP 11th ed. (2021); Ardern et al., BJSM 2016; Silbernagel 2007 | `SESSION_STOP`, `sessionStopQuestions`, `openSessionStop` | `tests/rehab-redflags.test.mjs`, `tests/rehab-redflags-ui.cjs` | Exercising through an emergency or a new injury |
| RF-9 | Any warning sign (session stop, weekly check-in, discharge check) pauses the programme. Only a clinician can restart it, with a reason; the pause and the restart are both in the log with the time and the clinician's name. | ISO 14971 risk control by design; audit trail | `pauseForFlag`, `applyClinician` `resume` | `tests/rehab-redflags.test.mjs`, `tests/rehab-redflags-ui.cjs` | Carrying on after a warning sign; no record of who restarted it |
| RF-10 | When the last phase's checks are met, a discharge check asks the warning signs and 4 readiness items (pain over 2/10 in daily life; giving way, locking or swelling; fear of re-injury; no flare-up plan). Any readiness "yes" keeps the programme open with advice. All clear records the final scores and moves it to history. | Ardern et al., BJSM 2016 (return-to-sport continuum); Ardern et al., BJSM 2014 (psychological readiness) | `DISCHARGE_ITEMS`, `dischargeResult`, `openDischarge` | `tests/rehab-redflags.test.mjs`, `tests/rehab-redflags-ui.cjs` | Stopping rehab too early; no flare-up plan |

Existing items from before this file (GIRFT cauda equina wording, DVT/PE, inflammatory screen, Ottawa rules, weekly
re-screen, local emergency numbers) are documented in `js/rehab.js` and `docs/research/rehab-evidence-2026-11-29.md`.

## Validated outcome measures (gap #5)

The app never reproduces a questionnaire's items. The clinician completes the licensed form, or gives it to the
patient to fill in, and the app records the total score. Licence status per measure is in `js/outcomes.js`.

| ID | Requirement | Source | Code | Test | Hazard controlled |
|---|---|---|---|---|---|
| OM-1 | A registry of 9 measures (LEFS, KOOS, HOOS, ODI, NDI, QuickDASH, VISA-A, VISA-P, ACL-RSI), each with its range, direction, licence status, MCID and cited source, mapped to the body areas it fits. | MCID sources per measure in `OUTCOME_MEASURES[*].src` | `js/outcomes.js` | `tests/rehab-outcomes.test.mjs` | Wrong measure or wrong threshold applied; using a licensed form without a licence |
| OM-2 | A score outside the measure's range, blank, non-numeric, or off its step is refused with a reason. | Instrument scoring rules | `validateScore` | `tests/rehab-outcomes.test.mjs`, `tests/rehab-outcomes-ui.cjs` | Impossible values entering the record |
| OM-3 | Every score is stored with its time and who entered it (patient, or the clinician's name in clinician mode), and written to the programme log. | Audit trail | `recordOutcome`, `applyClinician` `outcome` | `tests/rehab-outcomes.test.mjs`, `tests/rehab-outcomes-ui.cjs` | Untraceable entries |
| OM-4 | The first and latest scores are compared against the measure's direction and MCID. A change is called meaningful only when it reaches the MCID in the better direction; with no published MCID the app says so. | Per-measure MCID sources | `outcomeTrend`, `trendWords` | `tests/rehab-outcomes.test.mjs` | Overstating progress from noise |
| OM-5 | The shared report and its text version list each measure, its change, the MCID and who entered the latest score. | — | `reportData`, `reportText`, `reportHtml` | `tests/rehab-outcomes.test.mjs`, `tests/rehab-outcomes-ui.cjs` | Clinician misreading the source of a score |

## Reminders (gap #7) and the phase-1 stall (gap #10)

| ID | Requirement | Source | Code | Test | Hazard controlled |
|---|---|---|---|---|---|
| RM-1 | The patient picks reminder days and a time; the default spreads their sessions a week over the week. No days or a bad time is refused with a reason. Changes go in the programme log. | — | `js/rehab-remind.js` `defaultDays`, `validRemind`; `openRemind` | `tests/rehab-reminders.test.mjs`, `tests/rehab-reminders-ui.cjs` | Reminders at the wrong time, or set with no record |
| RM-2 | Reminders on the chosen days (skipped if that day already has a check-in), at 08:00 the next morning, and when the weekly check-in falls due (folded into a session reminder at the same minute). Soonest first, at most 40, in the reserved id block 8100–8139. | Sword back-pain trial, dropout 16% vs 34% (adherence) | `rehabReminders`, `syncRehabReminders` | `tests/rehab-reminders.test.mjs`, `tests/rehab-reminders-ui.cjs` | Missed sessions and missed morning checks, so progression decisions rest on missing data |
| RM-3 | A paused programme, a programme with reminders off, and no programme get no reminders; ending or pausing cancels scheduled ones. The lock screen never names a condition, body part or symptom. | ISO 14971 (pause is a risk control); privacy by design | `rehabReminders`, `renderRehab` | `tests/rehab-reminders.test.mjs`, `tests/rehab-reminders-ui.cjs` | Prompting exercise after a warning sign; health data on a lock screen |
| RM-4 | On the web, while the app is open, the reminder due in the last 3 hours is shown once. | — | `reminderDue`, `checkRehabReminder` | `tests/rehab-reminders.test.mjs` | Repeated or stale notifications |
| PS-1 | An unmet angle check offers "Measure" (when the test is allowed) and "Enter a reading". A typed-in angle is refused outside −30 to 200°, stored as entered by the patient with its time and side, and logged as not measured by the app. | — | `recordReading`, `openReading` | `tests/rehab-reminders.test.mjs`, `tests/rehab-reminders-ui.cjs` | Impossible values; a typed number mistaken for an app measurement |
| PS-2 | A typed-in reading counts where camera readings count, with the camera's working margin because the instrument is unknown. | — | `evaluatePhase`, `MEASURE_ERROR.entered` | `tests/rehab-reminders.test.mjs` | Patients stuck in phase 1 when the camera can't measure them |
| PS-3 | Where only measured readings count (phone on the limb, tape, clinician), a typed-in reading does not, and the check says so. The clinician's goniometer reading, entered in Clinician mode, counts everywhere, with a 5° margin (8° at the shoulder), and is logged under their name. | Gajdosik & Bohannon, Phys Ther 1987 (goniometer reliability) | `applyClinician` `rom`, `MEASURE_ERROR.clinician` | `tests/rehab-reminders.test.mjs`, `tests/rehab-reminders-ui.cjs` | Progressing a shoulder or ankle on an unverified number |
| PS-4 | The report says how each reading was taken: camera, phone on limb, clinician goniometer, or entered by the patient. | — | `METHOD_WORD`, `reportText` | `tests/rehab-reminders.test.mjs` | Clinician misreading the source of a measurement |

## Physio view, exports and clinician identity (gaps #6, #3, #1)

Licence numbers: an earlier decision, kept here (`tests/rehab-screen.test.mjs`), is that the app stores none, because
it can't check one and a number on the report would look like verification. Verified clinician identity needs a
clinician account whose licence a person checks against the DHA/DOH/MOHAP register; that is not built.

| ID | Requirement | Source | Code | Test | Hazard controlled |
|---|---|---|---|---|---|
| PH-1 | Nothing about a rehab programme leaves the phone until the patient agrees, in a sheet that says who sees what, where it is stored and that it can be stopped. Agreeing and stopping are logged with the time; the consent date stays the first one. Joining a different coach stops sharing. | UAE PDPL (Federal Decree-Law 45/2021), consent for health data; GDPR art. 9 | `js/rehab-share.js` `setShare`, `shareRow`; `openShare` | `tests/rehab-share.test.mjs`, `tests/rehab-share-ui.cjs` | Health data shared without consent |
| PH-2 | The shared record is the whole programme: every measurement with its method and who took it, check-ins, questionnaire totals, strength, accuracy pairs, the clinicians who acted, and the full log, plus the report summary. | Audit trail | `rehabRecord` | `tests/rehab-share.test.mjs`, `tests/rehab-share-ui.cjs` | The physio acting on a partial or untraceable picture |
| PH-3 | The patient and the coach can export it as CSV (one row per event, ISO times, method and author per row) or JSON (complete). Cells a spreadsheet would run as formulas are defused. The file name holds no patient name. | OWASP CSV injection | `recordRows`, `recordCsv`, `exportName`, `saveFile`, `js/coach-rehab.js` | `tests/rehab-share.test.mjs`, `tests/rehab-share-ui.cjs` | Data locked in the app; formula injection; a name leaking through a file name |
| PH-4 | Sync sends only a shared programme, one row per programme, and deletes the shared copy once the patient stops sharing. | — | `js/sync.js` `pushAll`, `deleteRehab` | `tests/rehab-share.test.mjs` | A stopped share staying readable |
| PH-5 | Only the coach the client had joined when they shared can read the record. The database sets who that is; the app can't point it at another coach; joining a new coach deletes it; no coach can change it. | Privacy by design; least privilege | `supabase/schema.sql` `rehab_records`, `rehab_shared_with`, `join_coach` | `tests/rls.sql` | Another coach or client reading a patient's rehab record |
| PH-6 | The coach dashboard shows the record read-only: phase, pause, measurements with method, pain, questionnaire trends, warning signs, clinicians and log. Changes stay in clinician mode on the patient's phone. | — | `js/coach-rehab.js` | `tests/rehab-share-ui.cjs` | Unlogged remote changes to a programme |
| PH-7 | Clinician mode takes no licence number (the app can't verify one). The name and profession of each clinician who acts are kept on the programme, and every report, shared record and export lists them as "entered in clinician mode, not verified by the app". | Comparison doc gap #3 | `clinicianSetup`, `logBy`, `clinicianWords` | `tests/rehab-share.test.mjs`, `tests/rehab-share-ui.cjs` | A report that looks clinician-verified when it isn't |
| PH-8 | Clinician mode exports the app-vs-goniometer pairs as CSV for the accuracy study. | TESTING.md accuracy study | `agreementCsv`, `#clValCsv` | `tests/rehab-share.test.mjs`, `tests/rehab-share-ui.cjs` | Accuracy data that can't leave the phone |

## Phone-on-limb shoulder rotation and wrist (gap #9)

| ID | Requirement | Source | Code | Test | Hazard controlled |
|---|---|---|---|---|---|
| LB-1 | Shoulder turn out, shoulder turn in, wrist bend down and wrist bend up are measured with the phone on the limb only (no camera or video). Shoulder rotation is measured lying down with the arm out at 90° and the elbow at 90°, where the forearm turns in a vertical plane that gravity can show. They use the phone's working margin. | Werner et al., J Shoulder Elbow Surg 2014; Pourahmadi et al. 2017 (phone inclinometer, wrist) [VERIFY] | `js/limb.js` `SENSOR_TESTS`, `js/rom.js` `ROM_TESTS` (`sensorOnly`), `ANGLE_TESTS`, `startRomTest` | `tests/rehab-limb.test.mjs`, `tests/rehab-limb-ui.cjs` | Programmes running on self-report only; a camera number for a movement the camera can't see |
| LB-2 | The value is the angle between the start and end positions, the median of 3 tries; tries more than 6° apart are kept but flagged as less certain. | Same method as the existing knee and shoulder phone tests | `sensorResult` | `tests/rehab-limb.test.mjs`, `tests/rehab-limb-ui.cjs` | Over-trusting an unrepeatable reading |
| LB-3 | Frozen shoulder, rotator cuff and the shoulder movement check measure rotation; wrist sprain and De Quervain's measure wrist bend. Shoulder instability does not (arm out and turned back is the position that dislocates), and after cuff repair it waits for the surgeon's plan. | Clinical safety; surgeon-led protocols | `COND` `tests` | `tests/rehab-limb.test.mjs` | Provoking a dislocation; loading a repair early |
| LB-4 | The report lists the new measurements with the phone as the method. | — | `TEST_NAMES`, `reportText` | `tests/rehab-limb.test.mjs` | Clinician misreading the source of a measurement |
