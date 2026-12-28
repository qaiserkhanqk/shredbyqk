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

## Round 2, later on 23 Dec: the 18 acceptance journeys

QK asked for the 17 partly covered journeys to be finished. The full record, journey by journey, is in [acceptance-journeys.md](acceptance-journeys.md). Short form:

| Journey | What changed in the product | Evidence (same in Dubai and Karachi time) |
|---|---|---|
| 02 | A "usual day" estimate no longer counts as her answer | `journey-02` 52 of 52 |
| 03 | Training Start asks today's decision again at the tap; offline accept and reconnect tested | `journey-03` 19 of 19; `master12-b` 45 of 45 |
| 04 | One choice a day across Home and Training; no session offered while exercise is off; an unlogged session is added to today only if she asks | `journey-04` 90 of 91 |
| 05 | "Not fasting today" for anyone in Ramadan mode; hide button keeps the faith card off | `journey-05` 51 of 51 |
| 06 | Sugar "per cup or in total" is asked once; "less oil" corrects the entry already logged | `journey-06` 50 of 50 |
| 07 | Each rep carries its own "judged" flag to the Finish screen | `master12-e` 29 of 29 |
| 08 | Club test, Training Start and a rehab phase move each ask a guard; all three only block | `master12-b` 45 of 45 |
| 10 | Scalp photos keep what was said about them; thyroid is never reassured away | `journey-10` 109 of 109 |
| 11 | The Urdu view never shows English body text | `journey-11` 80 of 80 |
| 12 | A recorded "no" to AI is honoured by the server; a "no" given offline is re-sent | `journey-12` 85 of 85 |
| 13 | One sentence for "just listen"; a true line about who has been told | `journey-13` 193 of 193 |
| 14 | Lab results printed as limits are read cautiously and never stored as plain numbers | `journey-14` 56 of 57 |
| 15 | A lone nap is not "sleep last night"; a re-read sleep is stored once | `journey-15` 60 of 60 |
| 16 | "Take a break" (14 days) at a reached goal | `journey-16` 74 of 74 |
| 17 | A minor stays a minor through a restored backup; the AI card is hidden under 18 | `journey-17` 63 of 63 |
| 01, 18 | No product change; a journey test was written | `journey-01` 36 of 37; `journey-18` 56 of 56 |

### Judgements made in round 2 (no citation; each is marked in the code)

- One teaspoon of sugar is taken as 4.2 g (`js/foodsugar.js`).
- A break at a reached goal lasts 14 days (`js/membership.js`).
- "Not fasting today" is offered to men as well as women in Ramadan mode (`js/brain-checkin.js`).
- A lone sleep block under 90 minutes is a nap, not a night. This reuses the app's existing split-sleep rule; no new threshold (`js/health.js`).
- A lab result printed as a limit counts as past an urgent or review line only when every value it could be is past that line (`js/bloods.js`). Cautious direction; QK's clinicians should confirm.
- A restored backup never raises the age on a phone whose profile says under 18 (`js/store.js`).
- An unlogged session is never added to today unless she taps "Add them today" (`js/app.js`).
- A scalp photo keeps a mark for the phone that took it, so photos from two phones are not compared (`js/scalp-ui.js`).

### Decisions and reviews round 2 is waiting on

| Who | What | Journey |
|---|---|---|
| QK | May the account id stay in the first-action record on the phone; who owns a guest's entries when a different account signs in | 01 |
| QK | Accept a 1.5 second wrong calorie number after a restart, or allow one plain "held today" flag to be saved | 04 |
| QK with the physio | Match workload for bowlers: what is recorded, what it may change, who confirms | 08 |
| QK's clinician | "When to see someone" rules for skin and hair | 10 |
| QK's clinician, and a native Urdu reader | Guide wording in English and Urdu; the Urdu interface strings | 11 |
| A qualified local reviewer | Distress phrase lists in Urdu, Roman Urdu and Gulf English | 13 |
| QK's clinicians | Which urgent lab results hold training; confirm the two cautious readings | 14 |
| QK | Billing on the server, before a cancel can exist | 16 |
| QK | A short check on a real phone: slow phone, Low Power Mode | 18 |
| QK | Food-table licence (F30) | 06 |

Left to the integration session on purpose, not built here: spoken food weights (F02, F03); lab report identity, Urdu-script names and record numbers (A09 to A13), which includes the one open check in journey 14; the privacy page's check-in sentence.

## Implemented, awaiting evidence (built; not yet seen in a browser or on a phone)

| Item | What is missing |
|---|---|
| "I only have N minutes" sheet on Home, Training and "Something changed?" | Passes in a browser (23 of 23). Still missing: a phone check; offline reconnect and a real coach edit by sync have no test |
| Skin and hair private entry, fair-comparison guard, visit summary, care guides | Passes in a browser (43 of 43). Still missing: a phone check. Care-guide wording is empty until a clinician writes it |
| Voice notes on Talk to QK; journal footer (export, delete, analysis off by default) | Browser 43 of 43. Still needs a phone check of the microphone path |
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

## The eight questions: answered by QK on 23 Dec 2026

| # | Question | QK's answer | What was done |
|---|---|---|---|
| 1 | Faith card on Home: shown to a new client before they choose? | "Show, with a hide button." | No change. The card shows; the client can hide it. |
| 2 | Two assistant names, "QK" and "Muhammad"? | One name: Muhammad. "QK" only where a real person is meant. | "Talk to QK" is now "Talk to Muhammad" and "Ask QK" is "Ask Muhammad" on every screen. "Ask QK before changing your dose" and the membership line stay, because they mean you. |
| 3 | "Use this plan" on the body review page? | Rename it. | The button now says "Save as my choice". It still records the choice only, and the line under it still says the plan is unchanged. |
| 4 | "Talk out loud"? | Rename to "Speak and listen". | Done in both places. |
| 5 | Which product is "Weltrai"? | WellTra.AI. | The research and the comparison now say so. Twellr stays in the list as a separate product. |
| 6 | "Irregular periods" logged from the skin screen is kept with skin notes, not the cycle diary. Right? | "The intelligence should understand this… if her menstrual cycle is not taking care of that, that would be a problem." | The saved screen now offers "Tell my cycle diary". Her tap passes on one answer (cycles are irregular). The diary asks its own permission first if she has not used it, then marks its period estimates as low confidence, using its existing rule. Nothing is copied without her tap. No new medical rule was added. |
| 7 | Rehab emergency line says "Call 999 or go to A&E". Use the person's country? | Use the country's number. | **My question was wrong.** On checking the code, the rehab line already uses the person's country: 998 in the UAE, 1122 in Pakistan. "999 or A&E" is only shown to someone in the UK. No change was needed. |
| 8 | Vision-loss line quotes the NHS "call 999". Same? | Use the country's number. | **Same correction.** The instruction the person sees already says "998 in the UAE, 1122 in Pakistan". The "999" text is the NHS source note behind it, not the instruction. No change was needed. |

Still open after these answers (not asked yet):

- The skin and hair screen shows the "Periods" choice to every member, including men. Should it show only where the Cycle switch is on?
- The assistant can be renamed by the member in Settings. The top button always says "Talk to Muhammad". Should it follow the chosen name?

Fixed without asking, because it was a plain error against the app's own table: the UAE heat warning said "call 999" (police); it now says 998 (ambulance).
