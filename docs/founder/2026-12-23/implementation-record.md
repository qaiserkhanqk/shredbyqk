# Implementation record

23 December 2026. Every item carries one tag: **already working**, **fixed and verified**, **implemented, awaiting evidence**, **contained**, **externally blocked**, **deferred** or **rejected**. "Verified" means a named unit test passes in Dubai and Karachi time. It does not mean seen on a phone.

Effort: S is under a day, M is one to three days, L is more.

## Stop conditions still open (a public release must not happen while these stand)

| # | Item | Tag | Consequence | Owner | Next test | Effort |
|---|---|---|---|---|---|---|
| 1 | Lab report with an Urdu-script name, or two people with the same name and different record numbers, can still be saved to the member (A09 to A13) | contained: Latin-script cases fixed today; these remain | One person's result in another's record | Engineering, then clinician | `tests/master12-a-labs.test.mjs` A09–A13 | M |
| 2 | Nine urgent blood lines (random glucose, platelets, sodium, potassium, calcium, low and high) show the urgent warning but do not hold the plan or stop a workout | externally blocked: which urgent results stop training is a clinician's decision | Training offered beside an urgent warning | QK's clinicians | A-U rows of the same test | S once decided |
| 3 | New distress phrases missed: English 12 of 16, Roman Urdu 4 of 14, Urdu script 5 of 14, typos 4 of 10. The phrases were written by a helper | externally blocked: needs a qualified local reviewer before any pattern changes | A person in distress gets an ordinary reply | Mental health reviewer | `tests/master12-d-distress.test.mjs` D03–D06 | M |
| 4 | Privacy page has 17 unfilled placeholders and is missing from the native package list | externally blocked: QK and a privacy reviewer fill it | A store build with a broken or blank policy | QK, privacy reviewer | `tests/master12-h-distribution.test.mjs` H01, H04 | S |
| 5 | INDB food recipes have no licence for a paid app | externally blocked | Shipping data without permission | QK (write to the authors) or replace | F30 | M to replace |
| 6 | No server: no deletion or export end to end, no human contact, no invitations | externally blocked | Promises the app cannot keep | QK (server set-up checklist) | first live deletion on a test account | L |
| 7 | No clinician has signed any rule; every `REVIEWED` register is empty | externally blocked | Prescriptive rules stay off (they are off) | QK's clinicians | sign-off pack | n/a |

## Fixed and verified today

| Item | What changed | Evidence |
|---|---|---|
| A workout could start under a doctor's hold, an exertional warning, a fever or a rehab warning | Every start now asks the activity gate: Training, Record, camera set, jump test, next set | `master12-b-restricted` 42 of 45 (was 34) |
| All-out tests ignored those same holds | Athlete Combine refuses under each | same file, B3 |
| "Ali Khan" and "Ali Ahmed Khan" were read as one person on a lab report | A name with a word added or changed is another person until she says which is hers. A name the page cut short is still the same person | `master12-a-labs` A04–A08; `bloodimport` 69 of 69 |
| Calorie number swapped between two values on each tab visit when a period was long overdue | The hold no longer switches itself off; it is also worked out once at start-up | `master12-c-cycle` 24 of 26 (was 22) |
| A card headed "research" ran before she was asked, after she declined and after she withdrew | Now needs her research permission like the others | C23, C24, C27 |
| Chat could say "I've flagged this for QK" when nothing was sent | Wording is true when nobody is connected, in three language forms | D20; `assistant-policy` 175 of 175 |
| "Great form", "Nothing to fix" and "Every rep hit full range" over reps the camera never judged | Praise only over judged reps; otherwise it says how many were judged | `master12-e-movement` 28 of 29 (was 25) |
| "Two more" offered while a fault was open | Not offered; an unjudged rep cannot earn "fixed" | E19–E29 |
| "40g biryani" was dropped without a word | Asked about instead | F01, F04 |
| A safety stop counted as a completed workout in the twin; two workouts in a day lost minutes | Fixed | `master12-g-twin` 27 of 32 |
| One daily decision, the 45 → 20 minute journey, coach copy | Built | `decision` 13 of 13 |
| PCOS, PCOD and PMOS are one record | One alias table | `condition-alias` 50 of 50 |
| Import loop that broke `tests/barrier.test.mjs` (caused by today's new file) | Fixed the same hour | `barrier`, `decision` |

## Implemented, awaiting evidence (built; not yet seen in a browser or on a phone)

| Item | What is missing |
|---|---|
| "I only have N minutes" sheet on Home, Training and "Something changed?" | Passes in a browser (23 of 23). Still missing: a phone check; offline reconnect and a real coach edit by sync have no test |
| Skin and hair private entry, fair-comparison guard, visit summary, care guides | Passes in a browser (43 of 43). Still missing: a phone check. Care-guide wording is empty until a clinician writes it |
| Voice notes on Talk to QK; journal footer (export, delete, analysis off by default) | Browser 33 of 34. One step still times out after returning from chat to Talk; cause not confirmed, and the journal checks after it did not run. Recording and recognition together on an iPhone not checked |
| Today's planned line on the twin page | Existing twin browser test passes (32 of 32); the new line itself has no check of its own |
| One safety and intent policy across chat, Talk and voice commands | Device check of the spoken path |

## Contained

| Item | How |
|---|---|
| "Use this plan" on the twin page changes nothing, and each tap adds a record | A truthful line says so. Rename it or wire it in: QK's choice |
| Twin sleep comparison passes 55 nights, not 365 | The screen says it lacks the days |
| Voice note to a coach | Sends the words only; the recording never leaves the phone. Could arrive twice if a reply is lost: needs a unique reference on the server |
| Weights said by voice: 45 g saved as 87.5 g, 300 g as 262.5 g | Shown for confirmation before saving; the rounding itself is not fixed (F02, F03) |
| Sugar in chai: one and three teaspoons give the same total | Not fixed (F08–F10). Needs a "per cup or in total?" question |
| Old photos have no lens, phone or make-up field | The comparison guard lists these as unknown |
| Ask for 20 minutes on a heavy barbell day and the shortest version is about 21 | The fitter keeps two main lifts at two sets with warm-ups and will not go lower. The sheet used to print "With 20 minutes: about 21 min". It now says "Shortest version of today: about 21 min. That is 1 min over your 20." Found by the browser test. Whether to allow one lift only is a coaching decision |

## Deferred

| Item | Why |
|---|---|
| Live voice and model-backed chat | No server, no key. Not faked |
| Sleep staging, face-video pulse, skin analysis API, wearable clouds, aggregator | See `cost-sheet.md` |
| Children's experience | Disabled by the brief; under-18s only in Performance Lab with parent consent |
| Match workload for a fast bowler (overs, balls) | No field exists; only match days |
| Membership cancel path | Membership details are not in the app |
| Performance Lab "film and send" has no hold check | The server it sends to is off; another branch is editing that file |
| CI: no `npm ci`, browser driver version differs from the lockfile, deploy does not wait for browser tests | Workflow file not changed in this round; listed in `evidence/section12-regressions.md` |

## Rejected

| Item | Why |
|---|---|
| Adding a new decision engine | The existing gate, day brain and plan store already decide; one joining record was enough |
| Filling helpline numbers | QK's decision: he supplies them |
| Changing distress patterns from helper-written phrases | Needs a qualified reviewer first |
| Switching on urgent-lab workout holds by threshold | A clinical rule; cautious warning already shows |

## Questions only QK can answer

1. **Faith card on Home.** It shows unless hidden. Your rule says faith features are opt-in. Should a new client see it before choosing?
2. **Two assistant names.** "QK" and "Muhammad" do overlapping jobs. Keep both?
3. **"Use this plan"** on the twin page: rename, or make it change the plan?
4. **"Talk out loud"** is dictation plus read-aloud, not live voice. Rename?
5. **Which name did you mean by "Weltrai"?** WellTra.AI (face-video pulse) or Twellr (Dubai skin matching, waitlist only)?
6. **"Irregular periods" logged from the skin screen** is stored with skin notes, not the cycle diary. Is that right?
7. **Rehab emergency line says "Call 999 or go to A&E"** (`js/rehab.js:181`). That is UK wording. In Pakistan the ambulance is 1122 and in the UAE 998. It is signed-off rehab wording, so I did not change it. Should it use the person's country from the app's own emergency table?
8. **Vision-loss line quotes the NHS "call 999"** (`js/senses.js:70`). Same question.

Fixed without asking, because it was a plain error against the app's own table: the UAE heat warning said "call 999" (police); it now says 998 (ambulance).
