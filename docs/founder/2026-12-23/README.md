# Founder brief: master brief of 23 December 2026

Branch `claude/twin-master-brief-4b298a`. Local only. Nothing was pushed, deployed, installed on a phone, sent, bought or signed up for. No vendor was contacted.

## The release decision

**Not ready for the public. Ready for you and the team to test. Not yet ready for a pilot with clients.**

| Stage | Decision | Why |
|---|---|---|
| Internal testing | Yes, now | The unit tests pass. Today's safety fixes are in. |
| Controlled pilot (clients) | Not yet | Seven stop conditions are still open. Five of them wait on people, not code: your clinicians, a privacy reviewer, a food-data licence, a server, and you. |
| Public release | No | No clinician has signed any rule. No real-world test of any measurement exists. The privacy page has blanks. |

The seven open stop conditions are the first table in [implementation-record.md](implementation-record.md).

## Strongest real advantage

One app that joins training, food, recovery, cycle, rehab and faith for a Pakistani or Gulf user, in English, Roman Urdu and Urdu, and **stops** when it should. No competitor we checked does all of that. Headspace's assistant is English only and four countries. Wysa's assistant lists no Urdu. Hinge Health cannot be bought by a person in Pakistan or the UAE. Calorify and Zauq do food only.

Today that joining became real in one place: there is now one dated decision for the day, and every screen reads it.

## The five gaps that matter most

1. **No clinician sign-off.** 65 of 117 things the app tells a client need a professional's review. Every sign-off register in the code is empty.
2. **No evidence for any measurement on this app.** Rep counting, form scores, skin and scalp findings, phone pulse, age scores: none has been checked against a reference. Independent studies put one-phone joint angles 10 to 30 degrees out. The app should count and time, not report degrees.
3. **Distress detection has holes in Urdu.** New test phrases are missed in Roman Urdu (4 of 14) and Urdu script (5 of 14). A qualified local reviewer must check the phrases before the patterns change.
4. **Lab reports.** Urdu-script names and same-name relatives can still be mixed. Nine urgent results warn but do not stop training; which should is a clinician's call.
5. **No server.** So no deletion or export end to end, no human on the other side of "Talk to a person", no invitations.

## What changed today

Built:
- **One decision for the day**, and the first full journey through it: "I only have 20 minutes" on a 45-minute day. Preview first; Use, Keep, Change minutes, Why, Undo. It works from Home, Training and "Something changed?". The coach sees one line. See [twin-architecture.md](twin-architecture.md).
- **Private skin and hair entry**: log without a photo, a guard that refuses unfair photo comparisons, a visit summary to carry to a doctor. PCOS and PMOS are one record.
- **Voice notes** on Talk to QK, and one safety policy shared by chat, Talk and voice commands. The journal is private by default, with export and delete.

Safety fixes (each has a test):
- A workout, camera set or all-out test could start under a doctor's hold, a rehab warning or a fever. It cannot now.
- "Ali Khan" and "Ali Ahmed Khan" were read as one person on a lab report. Not now.
- A card headed "research" ran without her permission. It needs it now.
- The chat could say "I've flagged this for QK" when nothing was sent. It tells the truth now.
- "Great form" was said over reps the camera never judged. Not now.
- The calorie number flipped between two values for a woman with a long-overdue period. It is stable now.
- The UAE heat warning gave the police number. It gives the ambulance number now.

### Later the same day: the 18 acceptance journeys

You asked for the 17 partly covered journeys to be finished. Where the gap was in the code, it is closed and tested in Dubai and Karachi time. Where only a person can finish it, the work that does not need that person is done and the journey is marked as waiting on them, by name.

- **Where the 18 stand:** 5 covered and passing (03, 06, 09, 12, 15); 4 passing every unit check in both time zones but with no browser run of the screen yet (02, 05, 07, 17); 6 blocked on a named person (08, 10, 11, 13, 14, 16); 3 partly covered, each waiting on one ruling or one phone check from QK (01, 04, 18).
- **What you will notice in the app:** sugar is asked "per cup or in total" once; "less oil" corrects the meal already logged instead of adding another; one choice a day, never two competing cards; an unlogged session is no longer added to today unless the client asks; "Take a break" at a reached goal; a nap is no longer called last night's sleep; a child's phone stays a child's phone after a backup is restored; lab results printed as "<7.0" are never treated as the plain number 7.0.
- **What waits on you or your clinicians:** nine items, listed with the journey each belongs to in [implementation-record.md](implementation-record.md), "Decisions and reviews round 2 is waiting on".
- Full record: [acceptance-journeys.md](acceptance-journeys.md).

## What stays withheld

Genes scoring, Biological Age without all nine blood markers, phone pulse as a health reading, sleep stages, automatic skin or scalp findings, any supplement dose for a person with a declared condition, cycle-phase training or diet, the children's experience, membership billing, UAE and Pakistan helpline numbers (yours to add).

## Integrations: what is worth paying for

**Nothing yet.** The recorded decision is "no vendor justified until a server exists". When it does:

1. **First:** Claude Haiku 5.5 through your own server, for assistant replies and meal photos. About 11 US cents a client a month at typical use, by arithmetic from published prices and my own usage guesses.
2. **Then, after a listening test:** Urdu speech to text (Google lists Pakistani Urdu; Deepgram lists Urdu).
3. **Not worth it now:** spoken Urdu replies (the biggest cost line), sleep staging, face-video pulse, skin analysis APIs, wearable clouds, data aggregators.

One licence needs action whatever you choose: the 1,014 INDB recipes have no licence for a paid app. Write to the authors or replace them.

Full table and sums: [cost-sheet.md](cost-sheet.md).

## Your first three actions

1. **Give the sign-off pack to your clinicians**, with two extra questions: which urgent blood results should stop training, and who reviews the Urdu distress phrases.
2. ~~Answer the eight questions.~~ Done on 23 Dec; the answers and what was changed are at the end of [implementation-record.md](implementation-record.md).
3. **Decide on the server.** Almost everything else blocked is blocked on it.

## Direct answers

**Where does QK genuinely do better than the strongest alternative?**
- *Joining things up for this market.* Nobody else covers training, halal food, Ramadan, cycle, rehab and faith in Urdu in one place.
- *Stopping.* The app now refuses a workout under a hold from every start route. Hinge Health's camera feedback is "for guidance only" by its own manual; CureSkin calls a photo result a diagnosis. QK says "I can't assess that" and offers a manual path.
- *Honest wording.* It says when nothing was sent, when a rep was not judged, and when a number is an estimate.
- *Privacy by default.* Photos, journal, period records and voice notes stay on the phone. Asleep and Perfect Corp send data to their servers.

**Where does it fall short?**
- *Evidence.* Hinge has two company-run trials; Asleep and Natural Cycles have published figures. QK has none on its own build.
- *Food numbers.* Calorify shows a source badge on every number. QK's local food data has a licence gap, and no weighed-meal test has been run.
- *A human on the other side.* Wysa and Headspace have real coaches and a staffed safety path. QK has none until there is a server and a named person.
- *Polish under load.* Mind is too long on a small phone; one button sits under the tab bar; cold start is slow on a weak connection.

**What should stay external?**
Diagnosis and treatment of skin and hair (a licensed dermatologist, by handoff). Sleep staging. Blood-test interpretation beyond flags. Crisis response. Wearable data (through Apple Health, not vendor clouds). Quran text and audio (licensed source with a server).

**The smallest product you can trust in a client's hands:**
An adult, in Pakistan, with a plan, a daily check-in, manual and voice logging of sets and meals, the "short on time" change, rest and move, the weekly review, the private diary areas, and Help. Camera counting on, with "not judged" shown plainly and no degrees. Everything that measures the body, reads a lab report or speaks about a condition stays labelled or off until signed. That is the pilot build described in [pilot-proposal.md](pilot-proposal.md).

**Decided, 23 Dec 2026:** QK chose "Keep as is". The build stays whole for internal testing while the clinicians review. Nothing is cut down to the pilot list yet, and no client is invited. The pilot list above stays as the proposal for later.

**The eight questions** were answered on 23 Dec 2026. The answers, and what changed, are at the end of [implementation-record.md](implementation-record.md).

## Index

| # | What | Where |
|---|---|---|
| 1 | This brief | `README.md` |
| 2 | Feature and competitor matrix | [competitor-matrix.csv](competitor-matrix.csv) (115 products and references), [feature-inventory.csv](feature-inventory.csv) (84 groups, 8 new, 11 retired), [feature-inventory-notes.md](feature-inventory-notes.md), research write-ups in [research/](research/) |
| 3 | Twin architecture, before and after, conflict rules, input and output matrix | [twin-architecture.md](twin-architecture.md) |
| 4 | Technology and cost sheet | [cost-sheet.md](cost-sheet.md), [cost-sheet.csv](cost-sheet.csv) |
| 5 | Evidence and claim register | [claim-register.md](claim-register.md), [claim-register.csv](claim-register.csv); review sheets in `docs/clinical-review/` |
| 6 | Code and tests | [test-results.md](test-results.md), [evidence/section12-regressions.md](evidence/section12-regressions.md) |
| 7 | Evidence from the running app | [test-results.md](test-results.md) says what was and was not seen in a browser |
| 8 | Simulation and pilot | [simulation-report.md](simulation-report.md), [pilot-proposal.md](pilot-proposal.md) |
| 9 | Implementation record | [implementation-record.md](implementation-record.md) |
| | 18 acceptance journeys | [acceptance-journeys.md](acceptance-journeys.md) |
| | Traces | [evidence/assistant-trace.md](evidence/assistant-trace.md), [evidence/skin-hair-trace.md](evidence/skin-hair-trace.md), [evidence/startup-protocol.md](evidence/startup-protocol.md) |
| | Running ledger | [PROGRESS.md](PROGRESS.md) |

## Limits of this work, plainly

- The companion files named in your brief were not supplied. Equivalent test files were written here.
- Research is from public pages read on 23 December 2026. No product was used hands-on. Each write-up ends with a "could not verify" list.
- Helpers wrote much of the research and several code modules. I reviewed their changes to existing files and ran their tests; I did not re-read every line of every new file.
- Prices are published unit prices. Monthly totals are arithmetic on my own usage guesses.
