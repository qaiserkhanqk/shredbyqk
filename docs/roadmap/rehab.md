# Injury rehab: five-star build-out

Branch `claude/5s-rehab`, built on `ffd2ba7c` (the five-star base). 22 December 2026.
Benchmarks: Hinge Health, Sword Health and Kaia, **from their public feature sets as known to the builder, from memory;
not re-checked online for this document**. Treat the competitor columns as a reasonable picture, not as evidence.
Rule from the roadmap: this department is called **"built out"**, not "5/5". No score is awarded from code alone.

Nothing in this work adds, removes or changes an exercise, a dose, a progression threshold, a red-flag question or a
contraindication. No sign-off, review or approval status was changed in either direction.

## 1. What was already there (audit of the code, not a guess)

Read: `js/rehab.js` (1,879 lines), `rehab-flow.js`, `rehab-guard.js`, `rehab-range.js`, `rehab-scan-rules.js`,
`rehab-scan-ui.js`, `rehab-imaging*.js`, `rehab-model*.js`, `rehab-remind.js`, `rehab-share.js`, `coach-rehab.js`,
`activity-gate.js`, `today.js`, the rehab parts of `js/app.js`, and the tests under `tests/rehab*`.

| Area | What the code does | Where |
|---|---|---|
| Programmes | 60 programmes (`CONDITIONS`), each with phases (name, minimum weeks, goal, exercises with doses, criteria), `about`, `evidence`, `stopIf`, `referral`, a pain limit and red-flag questions. | `js/rehab.js` |
| Intake and red flags | Area and condition choice or a camera movement check; general and area red-flag questions (`GENERAL_FLAGS`, per-condition `flags`, blood-thinner and inflammatory screens); `triage` returns emergency / urgent / soon; under-18 gate; consult questions set the level, pain limit and sessions per week. | `js/rehab.js` `safetyQuestions`, `safetyResult`, `ageGate`; `js/app.js` |
| How a plan is chosen | The person picks a diagnosed condition, or the movement check maps to one (`screenConditionFor`). The app says it does not diagnose. | `js/app.js` `startCond` |
| Pain logging | Check-in after a session: pain during, after, next morning (0–10). One record per calendar day, worst pain of the day (`checkinDays`). | `js/app.js` `openCheckin`, `openMorning` |
| What a pain rise does | `painLight`: green / amber / red against the programme's pain limit and the person's usual morning. Red = "Ease off". Two red days in a row = `needsReview` (alert; progression blocked). | `js/rehab.js` |
| Progression and regression | `evaluatePhase` checks each phase's criteria (time, pain, range, strength symmetry, self-checks, clinician sign-offs); `canAdvance` / `advanceBlock`; step back a phase by hand; quota mode for persistent pain; class programmes move level by the pain rule. Surgeon-led programmes only move when a clinician acts. | `js/rehab.js` |
| Range of motion | Camera tests (`ROM_TESTS`), phone-on-limb sensor tests (`SENSOR_TESTS`), typed-in readings; exercises adapt to the measured range (`adaptExercises`); readings compared only like with like (`rehab-guard.js compareReadings`). | `js/rom.js`, `js/limb.js`, `js/rehab-range.js`, `js/rehab-guard.js` |
| Stop rules | "Stop: something feels wrong" (`sessionStopQuestions`) and weekly check-in warning signs pause the programme (`pauseForFlag`); a "no" on a stop-rule self-check pauses it; only a clinician can restart (`applyClinician` `resume`). Open warning signs are kept even after a programme ends (`rehab-flow.js`). The activity gate holds Home, the board and training reminders. | `js/rehab.js`, `js/rehab-flow.js`, `js/activity-gate.js` |
| Adherence and reminders | "This week: 2 of 3 sessions done" line; local reminders on chosen days, off while paused. | `js/app.js` `rehabWeek`, `js/rehab-remind.js` |
| Clinician / shared report | Clinician mode behind a PIN (restrictions, sign-offs, resume, dose); a progress report as text or print-to-PDF; CSV and JSON export; sharing with a coach or physio with logged consent. | `js/app.js` `openReport`, `js/rehab-share.js`, `js/coach-rehab.js` |
| Outcome scores | Daily activities (PSFS), overall % of normal (SANE), compared with the start (GROC), questionnaire totals with licence notes. | `js/assess.js`, `js/outcomes.js` |
| Behind switches | Scan report reading (`imagingReport`, default on) and scan tick-list rules (`scanRules`, default on "for review"); 3D anatomy viewer (`anatomyViewer`); physio share card hidden with no server. | `js/rehab-imaging.js`, `js/app.js` |

### Sign-off state exactly as the code records it (not changed)

| Record | What it says | File |
|---|---|---|
| `RULE_SIGNOFF` | `active: true`, by "Qaiser Khan", date 2026-12-15, method "one decision covering every rule; rules were not reviewed one by one"; `physioReview: 'done'`, physio described as a DPT registered in Pakistan with **`name: null`, `registration: null`**. | `js/rehab-guard.js` |
| `SELF_CLEAR` | `approved: true`, `review: true`, **`signed: false`, `by: null`**, date 2026-12-21, protocol `docs/rehab/self-clear-protocol.md`. On for review; nobody has signed. | `js/rehab-flow.js` |
| Scan rules `SIGNOFF` | **`{ qk: null, physio: null, at: null }`**; `SCAN_REVIEW { on: true, since: '2026-12-21' }`; rules version `scan-rules-draft-1`. The app shows "Draft rules for testing: not yet signed off by QK and the physio." | `js/rehab-scan-rules.js` |
| `IMAGING_FLAGS` | `imagingReport` default on (QK approved 18 Dec); `scanRules` default on for review (21 Dec), form unsigned. | `js/rehab-imaging.js` |
| `js/rehab.js` header | Every programme, threshold and safety question "must be reviewed and signed off by a registered physiotherapist before release"; many rules carry "Needs physiotherapist sign-off"; the inflammatory screen says it needs rheumatologist sign-off. | `js/rehab.js` |

## 2. Feature table against Hinge Health, Sword Health and Kaia

Competitor columns are from memory (see the top of this file). "Before" is the base commit; "Now" is this branch.

| Feature | Hinge | Sword | Kaia | Shred before | Shred now |
|---|---|---|---|---|---|
| Red-flag screening at intake | Yes | Yes | Yes | Has | Has (unchanged) |
| Re-screen during the programme | Yes (care team) | Yes (PT) | Partly | Has (weekly check-in, session stop) | Has (unchanged) |
| A named, licensed clinician on every case | Yes | Yes | Partly (coach / PT by market) | Missing (clinician mode exists; identity is not verified) | Missing |
| Exercise demonstration video | Yes | Yes | Yes | Missing (text guides, form check on some) | Missing |
| Motion tracking with feedback | Yes (camera / sensors) | Yes (sensors / camera) | Yes (camera) | Partly (camera form check on some exercises; range tests) | Partly (unchanged) |
| Pain logged every session | Yes | Yes | Yes | Has | Has |
| A pain rise changes the plan | Yes (clinician) | Yes (clinician) | Yes (algorithm) | Has (pain light, review after two flare-ups) | Has; **the advice now leads the screen and Start is not the filled action after a flare-up** |
| A stop rule holds everything | Yes | Yes | Partly | Partly: pause held Home and reminders, but **the rehab screen still opened every exercise and showed the pause notice under the list** | Has: the pause leads the screen and no exercise opens until a clinician restarts it |
| "Today's session" with one main action | Yes | Yes | Yes | Has | Has; Start steps back whenever a hold is open |
| Adherence over weeks | Yes | Yes | Yes | Partly (this week only) | Has: planned against done by week, paused weeks not counted, no blame wording |
| Streaks / rewards | Yes | Partly | Yes | Missing | Partly: "weeks in a row" with every planned session; no rewards, by choice |
| Pain and function trend the member can read | Yes | Yes | Yes | Partly (chart numbered 1–12, no dates; first → latest only) | Has: dated rows with units and the programme pain limit, no verdict |
| Why this exercise | Yes | Yes | Yes | Missing | Has: one line from the phase goal, library muscles and range reason |
| Report / export for the member's own clinician | Partly | Partly | Partly | Has (text, print, CSV, JSON), active programme only; CSV lacked pain after the session | Has: dated rows and weeks added to text and print; by-date CSV; **ended programmes can be opened and exported** |
| Education content | Yes | Yes | Yes (core of the product) | Partly (about / evidence per programme) | Partly (unchanged) |
| Chat with a clinician | Yes | Yes | Yes | Missing (needs a server and a clinician) | Missing |
| Outcome questionnaires | Yes | Yes | Yes | Has | Has |
| Regulatory status | Parts are FDA-cleared / CE-marked devices | Parts are FDA-listed / CE-marked | CE-marked medical device (EU) | Not registered anywhere | Not registered anywhere |

## 3. What was built

All logic is in new pure modules with their own tests. `js/app.js` got thin hooks only.

| File | What it does |
|---|---|
| `js/rehab-stop.js` | One ordered answer to "is anything holding this programme?": paused → scan stop → open warning sign → surgeon's restrictions missing → physio review (two flare-ups) → ease off (last session a flare-up). Reads the records the existing rules keep; adds no rule. `sessionOffered` is false under a pause, a scan stop or an unknown programme. |
| `js/rehab-adherence.js` | Sessions planned against done, Monday to Sunday, since the programme started. A session is a day with a session check-in (same rule as `checkinDays` and `js/evidence.js`). Paused weeks are "paused", the first part-week is capped at the days it had, the week in progress cannot end a run. Wording is tested to contain no blame. |
| `js/rehab-trend.js` | Pain during / after / next morning (0–10), daily activities, overall %, comparison with the start and questionnaire totals as dated rows, with scales; text block and CSV. No verdict words; missing answers are a dash, never 0. |
| `js/rehab-why.js` | "Why this exercise": phase name and goal (the programme's own words), library muscles, the range rule's own reason for a swap, the surgeon's bend limit, flare-day list, class level. `sources` records where each part came from. Nothing new is said about any exercise. |
| `js/rehab-now-ui.js` | Draws the above on the rehab screen and in the report; lists ended programmes on the start screen. Saves nothing. |

Thin hooks in `js/app.js` (7 small edits): one import; `renderRehab` guard for a programme id this version does not know
(it used to throw and leave a blank screen); one `mountRehabNow` call at the end of `renderRehabDashboard`; one
`mountPast` call on the start screen; `openReport(rp = plan())` so an ended programme can be opened, with the dated
rows and weeks appended to the text and print copies and one more export button. `css/styles.css`: one block at the
end. `sw.js`: five precache entries (cache version not bumped). `package.json`: four unit tests and one browser test added.

### What changes on the screen

1. **Paused programme** (a stop rule fired): "Programme paused … see your physio or doctor before doing more" is now
   the first thing on the screen. The exercise rows stay readable but do not open; Start is removed; a line says why.
   Before, the notice sat under the exercise list and every row still opened the exercise.
2. **Scan-rule stop**: its notice moves to the top (the list was already emptied by the existing rule).
3. **Open warning sign, surgeon's restrictions missing, two flare-ups, one flare-up**: the advice leads; Start stays
   available (as the reviewed flow has it) but is no longer the filled button.
4. **Sessions: planned and done** card under the programme card.
5. **Pain and function by date** fold above "Tests and scores", with a CSV export.
6. **Why these exercises** fold under the exercise list.
7. **Your past programmes** on the start screen, each with a Report button.

### Saved data

None. No new key on `S`, no new storage name (`tests/owner-inventory.test.mjs` passes unchanged).

### Numbers and their sources

No clinical number was added. The only new numbers are display rules:

| Number | Where | Basis |
|---|---|---|
| Planned sessions default 3 a week when the plan has none | `rehab-adherence.js` | Same default as the programme screen (`p.sessionsPerWeek \|\| 3`); not new |
| Weeks run Monday to Sunday | `rehab-adherence.js` | Same as the existing "this week" line |
| First part-week capped at the days it had; open week cannot end a run; paused weeks not counted | `rehab-adherence.js` | [J] display judgement, labelled in the file |
| Last 8 weeks shown as marks; 14 dated rows on screen; 28 in the text report; 26 weeks in the print | `rehab-now-ui.js`, `rehab-trend.js` | [J] layout only; the exports hold everything |
| Pain scale 0–10, activities 0–10, overall 0–100% | `rehab-trend.js` `SCALES` | The scales already used on the entry screens |

## 4. Test results

Commands (from the repo root, with `NODE_PATH=/Users/qaiserkhan/shredbyqk-device/node_modules TZ=Asia/Dubai`):

**New unit tests** (`node tests/<file>`):

| Test | Result |
|---|---|
| `tests/rehab-stop.test.mjs` | 33 passed, 0 failed |
| `tests/rehab-adherence.test.mjs` | 25 passed, 0 failed |
| `tests/rehab-trend.test.mjs` | 26 passed, 0 failed |
| `tests/rehab-why.test.mjs` | 14 passed, 0 failed (one check walks all 856 exercise rows of the 60 programmes) |

**New browser test** (`run-browser.sh "$PWD" tests/rehab-now-ui.cjs Asia/Dubai`): 34 checks, all pass. The first run
had 4 failures, all one mistake in the test itself (it expected the Start button to be counted among the exercise
rows); the app was not changed to make it pass.

Stop rules covered: a pause leads the screen, opens no exercise, holds Home / the board / reminders (unit and browser);
a "no" on a stop-rule self-check pauses and holds; a scan stop holds (unit); an open warning sign, missing surgeon's
restrictions, two flare-ups and one flare-up each lead and take Start off the filled button; a pause stops the
session in all 60 programmes; a clinician restart clears the hold.

**Existing rehab unit tests**, all exit 0: `rehab.test.mjs`, `rehab-clinic`, `rehab-delivery`, `rehab-fixes-1217`,
`rehab-fullbody`, `rehab-gates`, `rehab-guard` (73 checks), `rehab-imaging`, `rehab-limb`, `rehab-measure`,
`rehab-model`, `rehab-outcomes`, `rehab-range` (42/42), `rehab-redflags`, `rehab-reminders`, `rehab-safety`,
`rehab-scan-rules`, `rehab-screen`, `rehab-share`, `rehab-shoulder-placement`, `rehab-traceability`, `rehabraise`;
plus `activity-gate` (55), `evidence-integrity` (64), `today`, `todaycard` (83).

**Existing rehab browser tests**, run with this branch's code, all pass:

| Test | Checks |
|---|---|
| `rehab-redflags-ui.cjs` | 19 |
| `rehab-reminders-ui.cjs` | 15 |
| `rehab-journey.cjs` | 7 |
| `rehab-flow-ui.cjs` | 28 |
| `rehab-outcomes-ui.cjs` | 10 |
| `rehab-share-ui.cjs` | 14 |
| `rehab-scan-ui.cjs` | 12 |
| `rehab-imaging-ui.cjs` | 13 |
| `rehab-limb-ui.cjs` | 7 |
| `rehab-3d-ui.cjs` | 14 |

**Repo gates**: `syntax.test.mjs` all 593 files parse; `owner-inventory.test.mjs` all 9 pass (no new saved key or
storage name); `lg-privacy.test.mjs` 55 passed, 0 failed; `sw.test.mjs` all pass; `wording-sweep.test.mjs` 7 passed.

**Main browser run** `tests/e2e.cjs` (its rehab section exercises the dashboard this branch hooks into): ALL PASS, 374 checks, 0 failed.

Not run: the rest of the `test:unit` and `test:e2e` chains outside rehab (hundreds of files; the coordinator's merge run covers them).

No existing test was changed, weakened or removed.

### What the tests cannot show

- Whether a real patient reads the hold correctly, or still tries to exercise. No person has used this build.
- Whether the "why" lines read well for all 856 exercise rows; they were checked for banned words and promises, and a
  sample was read, not all of them.
- Printing on a real printer or an iPhone share sheet (the browser test checks the print copy's content only).
- The scan-rule stop on the real screen (covered in the unit test; the browser test does not build a scan report).
- Nothing here was run on a phone.

## 5. Still missing

- Exercise videos or animations for the rehab exercises (text guides only).
- A verified clinician identity; clinician mode records a typed name and a PIN.
- Clinician chat, and a clinician dashboard beyond the shared record (needs the server).
- Education lessons in the Kaia sense.
- A guided "next exercise" queue inside a session: Start opens the first exercise only; the person returns to the list.
- Home and Training still call `painLight` with the condition's pain limit and no quota flag (see Needs QK 3), and
  would throw on a programme id this version does not know when it has a check-in (`js/app.js` lines near 5222, 6398,
  6641). Only the rehab screen is guarded here; those lines are shared with other helpers' work, so they were left.
- Camera checks for the upper back and pelvis; a real-person accuracy study (both from the 6 Dec comparison).

## 6. Needs QK

**Decisions on behaviour (software, but touching safety):**

1. **Held exercise rows under a pause.** New in this branch: a paused programme's exercise rows no longer open. This
   enforces the existing wording ("see your physio or doctor before doing more"); confirm it is what you want. The
   check-in button stays, so a person can still record symptoms.
2. **Open warning sign and Start.** With an acknowledged emergency or urgent warning sign, Home and Training are held
   ("get this checked before you exercise") but the rehab screen still offers the exercises and `rehabReminders` still
   sends "Rehab session today" (only a pause switches reminders off). This branch only demotes Start. Should the
   exercises and reminders be held too? (`js/rehab-remind.js`, `js/rehab-flow.js` acknowledged-continue design.)
3. **Quota programmes: two screens can disagree.** `openCheckin` and `openMorning` (`js/app.js`, about lines 5957 and
   5970) call `painLight(..., limitOf(p))` without `{ quota: isQuota(c, p) }`, while the dashboard (5626) passes it; and
   Home / Ready (about 5222, 6398, 6641) use the condition's pain limit, not the plan's own. For persistent-pain
   programmes the spoken advice can differ from the dashboard light. Not changed: it is the pain rule.
4. **Two flare-ups.** The alert says ease off and progression is blocked, but exercises stay open. Intended?
5. **Record gaps.** The original CSV (`rehab-share.js recordCsv`) still omits pain after the session (the new by-date
   CSV has it). Say if the original should carry it too.

**Clinician sign-offs still open (exact list as recorded in code):**

6. `RULE_SIGNOFF` (`js/rehab-guard.js`): one blanket decision by QK on 15 Dec 2026; "rules were not reviewed one by
   one"; the reviewing physio's **name and registration number are null**. A regulator will ask for both, and for a
   rule-by-rule review record.
7. `SELF_CLEAR` (`js/rehab-flow.js`): on for review, `signed: false`, `by: null`.
8. Scan tick-list rules (`js/rehab-scan-rules.js`): `SIGNOFF { qk: null, physio: null, at: null }`, version
   `scan-rules-draft-1`, switched on for review.
9. `js/rehab.js`: all 60 programmes (exercises, doses, phase criteria, pain limits), `GENERAL_FLAGS`, the
   blood-thinner screen, `INFLAM_SCREEN` (rheumatologist), `SESSION_STOP`, `TEST_GATES`, `DISCHARGE_ITEMS`,
   `FLARE_ADVICE`, the class-level rule and the `painLight` thresholds are each marked as needing a registered
   physiotherapist's sign-off in the file's own comments.

**Evidence and regulatory:**

10. A real-patient pilot with a physio watching: does the hold stop people, are the trend and "why" lines understood.
11. Medical-device questions a regulator could raise about what exists (not new in this branch): red-flag triage,
    pain-driven progression and regression, range-of-motion measurement by camera or phone, range-adapted exercise
    choice, and scan-report rules that change the plan are all functions that can be read as a medical device
    (decision support / measurement). The new views are record display and export, and a stricter stop; the "why"
    line repeats programme text. Classification is for QK and a regulatory adviser.
12. The app is not registered with MOHAP / DHA, the FDA or under the EU MDR; no QMS (ISO 13485), risk file (ISO 14971)
    or software lifecycle file (IEC 62304) exists in the repo beyond `tests/rehab-traceability.test.mjs`.
13. Competitor columns in section 2 are from memory; have someone check them before they are quoted anywhere.
