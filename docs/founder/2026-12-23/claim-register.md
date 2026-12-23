# Claim register: summary (23 Dec 2026)

The full register is `claim-register.csv` in this folder. It has one row for each consequential thing the app tells a client today. Every row quotes a real line from the code and gives the file and line.

**117 claims.** Each was found by reading the code and the evidence files. None was guessed.

## What this shows

- No real-world study of this app exists. One row rests on real data: the period estimate, checked after the fact on a US research dataset.
- Every clinician `REVIEWED` register in the code is empty. No rule has a recorded sign-off in code.
- Synthetic simulations and scripted tests are not evidence of real-world performance. They are listed as "local test".
- Citations in the register are only those already in the repository. None was added from memory.
- Where the repository holds no number, the register says "not defined".

## Counts by status

| Status | Claims |
|---|---|
| available for internal testing | 16 |
| candidate for a limited pilot | 10 |
| professional review required | 65 |
| verification required | 22 |
| withheld | 4 |
| **Total** | **117** |

## Counts by evidence type

| Evidence type | Claims |
|---|---|
| guideline | 25 |
| independent research | 24 |
| validation on this implementation | 1 |
| published vendor evidence | 0 |
| local test | 17 |
| design hypothesis | 15 |
| judgement [J] | 35 |
| **Total** | **117** |

"Guideline" and "independent research" mean the idea behind the line has a published source. They do not mean this app's version of it has been tested.

## The ten claims with the highest risk if wrong

The order is a judgement made while building the register. It is not a score.

### 1. CR-107: Distress routing

- **App says:** "That sounds really heavy, and I'm glad you said it." (`js/chatbot.js:114`)
- **Risk if wrong:** Very high. A missed phrase means no safety reply at all.
- **What the repository holds:** Today's regression file: 30 of 30 older crisis phrases caught on all five paths. 25 of 54 new paraphrases missed (English 12 of 16, Roman Urdu 4 of 14, Urdu script 5 of 14, typos 4 of 10).
- **Still unsure:** Detection is by word lists (js/muhammad-safety.js). Case D4 (open gap): in the guest preview or with the server down this reply can say the coach was flagged when nothing left the phone.
- **Exact evidence missing:** A test set of real-style distress messages in all three languages, written by a mental health professional, with the miss rate.
- **Reviewer:** mental health. **Status:** professional review required.

### 2. CR-108: Distress routing

- **App says:** "Sent to your coach. Not yet seen by a person." (`js/helpnow.js:140`)
- **Risk if wrong:** Very high. If "sent" shows without delivery, the client waits for help that is not coming.
- **Still unsure:** No live-server check exists. The coach is one person and not a crisis service.
- **Exact evidence missing:** An end-to-end delivery test on the live server, and a stated response time the coach can keep.
- **Reviewer:** mental health; privacy. **Status:** professional review required.

### 3. CR-019: Rehab warning signs

- **App says:** "New trouble passing urine, not feeling when your bladder is full, or new loss of bowel control?" (`js/rehab.js:61`)
- **Risk if wrong:** Very high. Missing this sign can mean permanent nerve damage.
- **Still unsure:** Wording is taken from a guideline, but nobody has tested whether clients here understand it.
- **Exact evidence missing:** A written sign-off sheet in docs/clinical-review. A comprehension check of the English and Urdu lines with real clients.
- **Reviewer:** physiotherapy. **Status:** professional review required.

### 4. CR-020: Rehab warning signs

- **App says:** "Pain down both legs at the same time?" (`js/rehab.js:64`)
- **Risk if wrong:** Very high. If this sign needs same-day care, "soon" is too slow.
- **Still unsure:** This pass found no written reason for choosing "soon" over emergency for this sign.
- **Exact evidence missing:** A named decision from a physiotherapist on the urgency level, recorded in the sign-off sheet.
- **Reviewer:** physiotherapy. **Status:** professional review required.

### 5. CR-045: Calorie and protein targets

- **App says:** "You take a medicine that can cause low blood sugar, so the app keeps any calorie cut small" (`js/nutrition-conditions.js:101`)
- **Risk if wrong:** Very high. A large cut or a fast on insulin or a sulfonylurea can cause a dangerous low.
- **What the repository holds:** "Small" is not given a number in this line.
- **Still unsure:** Depends wholly on the client declaring the medicine. Ramadan fasting is a live case.
- **Exact evidence missing:** A stated maximum cut, signed off. A test that a client who types the medicine in free text still gets the guard.
- **Reviewer:** metabolism; nutrition. **Status:** professional review required.

### 6. CR-027: Training guards for health conditions

- **App says:** "Please see a doctor before training." (`js/exercise-safety.js:29`)
- **Risk if wrong:** Very high. A miss lets someone with heart symptoms train hard.
- **Still unsure:** Clearance is self-declared. Today's regression file (case B2, open gap) reports that Training start, camera sets, the jump test and Performance Lab do not read this hold.
- **Exact evidence missing:** A passing run of checks B2 and B9 in docs/founder/2026-12-23/evidence/section12-regressions.md, then a review of which answers trigger the hold.
- **Reviewer:** sports science; physiotherapy. **Status:** professional review required.

### 7. CR-060: Blood report flags

- **App says:** "Please see your doctor soon about this result." (`js/bloods-ui.js:284`)
- **Risk if wrong:** Very high. A misread unit can raise a false alarm or hide a real one.
- **What the repository holds:** Today's regression file: urgent warning shown at 15 of 15 boundaries; units, qualifiers and lab ranges kept (A2 pass). Lab identity checks A04 to A14 fail: a report for a different person can be saved to the member with an urgent alert.
- **Still unsure:** Whose report it is (case A1, open gap), Urdu-script names, and how often the reader gets value and unit right on local lab formats.
- **Exact evidence missing:** A fix and passing run for case A1 in docs/founder/2026-12-23/evidence/section12-regressions.md. Then a set of real local lab reports read by the app and checked by hand, value by value.
- **Reviewer:** metabolism; privacy. **Status:** professional review required.

### 8. CR-086: Cycle prediction

- **App says:** "Likely ovulation window: ${fmt(from)} to ${fmt(to)}" (`js/hormones.js:116`)
- **Risk if wrong:** Very high. An unplanned pregnancy is the harm if someone relies on it.
- **Still unsure:** QK decided on 23 Dec that the line stays. js/cycle/flags.js:17 says the app does not interpret ovulation tests, which sits oddly beside this line.
- **Exact evidence missing:** A women's health sign-off that names this exact line, and a check that the two statements do not conflict.
- **Reviewer:** women's health. **Status:** professional review required.

### 9. CR-094: Skin check

- **App says:** "Nothing stood out in this scan." (`js/skinscan.js:225`)
- **Risk if wrong:** Very high. It can be read as an all-clear for a changing mole or a rash.
- **What the repository holds:** FACE_SCAN.showMin threshold; value not read in this pass.
- **Still unsure:** The scan looks at cosmetic signs only, but the line does not say so.
- **Exact evidence missing:** Wording agreed by a dermatologist that cannot be read as reassurance, and a test on darker skin tones.
- **Reviewer:** dermatology. **Status:** professional review required.

### 10. CR-055: Supplements

- **App says:** "No dose shown: you take a regular medicine, so your pharmacist or doctor sets it." (`js/supplements.js:131`)
- **Risk if wrong:** High if the gate fails: a dosed suggestion could interact with a medicine.
- **Still unsure:** A client who does not declare a medicine passes the gate.
- **Exact evidence missing:** Pharmacist or dietitian sign-off of the gate, and a test with free-text medicine entries.
- **Reviewer:** nutrition; metabolism. **Status:** professional review required.

Close behind these ten: the emergency numbers on the care card (CR-106) and in the heat warning (CR-032), the end of a calorie cut when periods stop (CR-044), the training hold after an urgent blood result (CR-061), and knee angles shown in degrees (CR-008).

## Review roles and the claims waiting on each

Only claims not yet cleared for a pilot are listed (professional review required, verification required, or withheld).

| Role | Waiting | Claim ids |
|---|---|---|
| mental health | 13 | CR-049, CR-069, CR-076, CR-104, CR-105, CR-106, CR-107, CR-108, CR-109, CR-110, CR-111, CR-112, CR-113 |
| dermatology | 10 | CR-094, CR-095, CR-096, CR-097, CR-098, CR-099, CR-100, CR-101, CR-102, CR-103 |
| women's health | 13 | CR-030, CR-044, CR-084, CR-085, CR-086, CR-087, CR-088, CR-089, CR-090, CR-091, CR-092, CR-093, CR-098 |
| sports science | 24 | CR-001, CR-003, CR-005, CR-006, CR-007, CR-008, CR-009, CR-011, CR-012, CR-013, CR-015, CR-016, CR-017, CR-018, CR-027, CR-028, CR-032, CR-042, CR-061, CR-066, CR-068, CR-069, CR-070, CR-071 |
| physiotherapy | 18 | CR-005, CR-006, CR-007, CR-008, CR-009, CR-010, CR-011, CR-019, CR-020, CR-021, CR-022, CR-023, CR-024, CR-025, CR-026, CR-027, CR-028, CR-031 |
| metabolism | 14 | CR-029, CR-045, CR-046, CR-055, CR-060, CR-061, CR-062, CR-063, CR-064, CR-065, CR-066, CR-067, CR-092, CR-102 |
| nutrition | 13 | CR-044, CR-045, CR-046, CR-047, CR-049, CR-052, CR-054, CR-055, CR-056, CR-057, CR-058, CR-059, CR-062 |
| paediatrics | 3 | CR-008, CR-009, CR-059 |
| privacy | 8 | CR-017, CR-060, CR-064, CR-105, CR-108, CR-110, CR-111, CR-116 |
| not on the role list | 6 | CR-072, CR-073, CR-074, CR-075, CR-115, CR-116 |

The last row needs roles the brief does not list: audiology or ophthalmology for eye and ear lines, clinical genetics for the genes note, and a check against local mosque timetables for prayer times.

## App strings that use words on the avoid list

These lines are quoted as they stand in the code. They are flagged for the wording review, not changed.

- CR-084 (`js/cycle/predict.js`) and CR-085 (`js/cycle/ui.js`): the cycle limit lines use words from the avoid list.
- CR-010, CR-067 and CR-103: the lines end "not a diagnosis".
- `js/cycle/flags.js` line 11 (a settings description, not in the register) begins with a word from the avoid list.

## Conflicts found inside the repository

- **Listening practice.** `js/proto-flags.js:13` has the switch on by default since 20 Dec. A comment in `js/app.js` says it is off for clients. Both cannot be true (CR-072, CR-073).
- **Ovulation tests.** `js/cycle/flags.js:17` says the app does not interpret ovulation tests. `js/hormones.js:116` shows a "Likely ovulation window" from them (CR-086).
- **Genes note.** The feature inventory marks it withheld. A 23 Dec decision says it launches (CR-115, CR-116).
- **Emergency number in the heat warning.** The line says call 999. The app's own table lists 998 for an ambulance and 999 for police in the UAE (CR-032).
- **Size of a lighter day.** One rule says 5% less weight, another says 10% (CR-036, CR-038).
- **Flagging the coach.** In the guest preview, or with the server down, the distress reply can say the coach was flagged when nothing left the phone (CR-107; case D4 in today's regression file).

## Could not find

- **Typed food numbers.** No client-facing line was found in `js/foodtext.js` that states how sure a typed or spoken amount is. So there is no row. Today's regression file reports open gaps here: 45 g saved as 87.5 g, 300 g saved as 262.5 g, and sugar in chai dropped (cases F2 and F3).
- **Vision check.** No sight test exists in the app. `docs/validation/vision-plan.md` is a plan only. The rows cover symptom questions.
- **Rehab sign-off in code.** Notes say the rehab rules were reviewed by a physiotherapist. `js/rehab.js` has no `REVIEWED` register, so the register says "no register in module".
- **Source for the tape-measure error (±3–4%).** The figure is in the app. No citation was found.
- **Source for the diet-break line.** No citation was found beside it.
- **Source for "Knees caving in (valgus) shifts load onto the inner knee ligaments".** None beside the line.
- **Reason for "soon" on pain in both legs.** No written reason was found.
- **Where the "Knee bends 90°+" gate gets its angle.** Not traced in this pass.
- **Body-fat range cut-offs, the waist cut-offs for metabolic health, and the BMI cut-off for "below the healthy range".** Not read in this pass.
- **Strings not located, so no row:** the clot question in rehab, the bowling trunk-lean line, the theanine dose line, and the period-and-bloods line in `js/cycle-food.js`.
- **Not read in full:** `docs/clinical-review/training-rehab.md`, the R2 and R3 research files, the 01 to 06 audit files, `FIXES.md`, and `docs/validation/2026-12-15-movement/`. More claims may sit there.

## Other points for the founder

- The privacy promises in the register (CR-105, CR-110) sit beside a privacy page that still holds 17 placeholders, per today's regression file (case H3).
- The bundled Indian recipe data has no licence file, per the same file (case F5). That is a rights question, not a client claim, so it has no row.
- Line numbers were checked by script against the working copy on 23 Dec. Other sessions are editing some files, so lines may move.

## How the register was checked

- A script confirmed every quoted line appears at the file and line given.
- A script confirmed every row has exactly 20 fields.
- A script confirmed every PMID, DOI and web address in the register already appears in the repository.
- No tests, simulations or browser runs were started for this work.
