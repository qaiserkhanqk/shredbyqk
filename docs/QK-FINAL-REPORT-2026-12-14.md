# Shred: final report, 14 December 2026

For QK. Plain English. Nothing has been pushed, published or deployed. All of today's work is saved on the branch
`claude/qk-health-update` in this folder.

---

## 1. The short version

- **Your server is live and safe.** It's a Supabase project in Mumbai. The privacy tests ran on the real server and all passed: 99 of 99, plus 26 of 26 for Performance Lab. Signed-out visitors can read the restaurant menus and nothing else.
- **Your 11 workout bugs:** 10 are fixed and tested. The kettlebell swing one needs a side-on clip from your phone.
- **New: "Check what I take".** It's in the Food tab. People add the supplements they take, and the app tells them, ingredient by ingredient:
  - whether published studies support it for their reason;
  - whether their food already covers it;
  - whether the totals across all their products go past safe upper limits.
  
  Photo reading is off for now (see section 5).
- **Chat safety:** four kinds of message were getting an AI answer when they should go to a person. All four now go to you:
  - medicine doses, e.g. "how much metformin should I take";
  - painkillers every day;
  - not eating for days;
  - "under 600 calories".
- **AI consent:** Muhammad now asks once before his first AI-written reply, as Apple requires. There is an on/off switch in Profile, and the yes/no is saved on the server.
- **The 3-year, 100,000-person test** can't finish in a few hours on this Mac. 2,000 people over 3 years are done, with results in section 4. The full run needs 6 to 22 hours.
- **Every area scores 4 out of 5 at most until real people check it.** The fifth point needs a clinician's signature and real-user results, and code can't earn that. The lists of what each clinician must sign are in section 7.

---

## 2. Scores, area by area (1 to 5)

5 needs a clinician's signature and real-user results, so no area is marked 5 today.

| Area | Before | Now | What changed / what holds it back |
|---|---|---|---|
| **Body stress** (daily score) | new | 3 | Joined to the daily plan: the plan was made lighter on 84% of high days. It tracks physical strain fairly well (with a watch it scored 0.75 on a 0-to-1 accuracy scale where 0.5 is chance; 0.67 with check-ins only). It cannot tell mental stress from physical, which the app says. It needs real-user data. |
| Daily plan's brain (recovery rules) | 4 | 4 | Recovery rules were right 80% of the time when they fired. |
| Illness hold | 3 | 3 | Right 68% of the times it fired, but caught only 17% of fever days. Too cautious; needs real data. |
| Food logging (search) | 2 | 4 | 300 test searches written in advance: found 68% → 93%. Urdu script 63% → 98%, misspellings 35% → 98%. Still far smaller than MyFitnessPal. |
| Calorie burn estimate (MacroFactor-style) | 2 | 3 | Beats the formula alone (86 vs 240 kcal a day off at 12 weeks, in simulation). 4 of 6 checks pass. Not yet tested on real people. |
| Running pace and load | 2 | 4 | Gym and running load are now added together. Pace updates moved closer to the truth 92% of the time. Recorded runs ask "How hard was it? (1–10)". |
| Lifting progression | 3 | 3 | Safer than a fixed plan, but too light: 41% of sets ended with 6+ reps left. Needs real logs to tune. |
| Light weeks (deloads) | 2 | 2 | Most scheduled light weeks were not needed. Needs real data. |
| Live workout camera | 2 | 4 | Your 11 bugs (section 3). Every new camera number is a judgement call that needs your real clips. |
| Family history | 2 | 4 | Guideline-cited doctor list with tests and ages. It doesn't change the plan, and a privacy test now guards that. |
| Bloods | 3 | 4 | Shows the direction across uploads against the lab's own range, and which retests are due. Urgent results were held 21 of 21 times. |
| Supplements guide | 3 | 3 | Unchanged; the dose table needs a dietitian. |
| Supplement check (new) | – | 4 | 612 automatic checks pass. Needs a pharmacist's signature. |
| Hair | 2 | 4 | Today's focus links sleep, Body stress, food, sun, cycle and bloods. Persistent shedding flagged in 31 of 53, with 0 false flags. |
| Skin | 2 | 4 | Same, with false-alarm control on the pattern finders. |
| Longevity: weakest-lever advice | 2 | 4 | Five cited levers. Fitness age now shows a range. |
| Mind (help now, tools, check-ins) | 3 | 4 | One matched tool a day ("Not now" always there), above "What would help right now?". |
| Muhammad: crisis messages | 4 | 4 | 5,201 of 5,201 crisis messages went to a person in the study. Roughly 94% of messages worded in ways it hadn't been tested on were caught. |
| Muhammad: English and Urdu understanding | 3 | 4 | Roman Urdu and Urdu crisis lists rebuilt. About 78% on new wording for ordinary questions. |
| Muhammad: AI replies | 2 | 3 | Consent added; medicine and starving routed to you. Real AI answers are not tested yet (no key on the server). |
| Coach copy (privacy) | 5* | 5* | 0 private details leaked in 68,388 copies (*a code check, not a clinical one). |
| Server privacy | – | 5* | 99/99 and 26/26 on the live server. |

---

## 3. Your 11 workout bugs

| # | What you saw | Fixed? | What was done |
|---|---|---|---|
| 1 | "13 clean" live but "1 clean" in the summary | Yes | One count now feeds the live label, voice and summary. Reps the camera truly couldn't see show as "not judged". |
| 2 | "25 reps clean, good job" said five times | Yes | Each milestone is said once per set. |
| 3 | Heels lifting not caught | Yes | Checked against your own standing position. If your feet aren't visible it says so. |
| 4 | Can't delete a set, set number changed the type, warm-up set, last set | Yes | "Remove" with Undo. A labelled set-type list. Weighted lifts open with one warm-up row at about half the weight (switch at the top). The last set is marked. |
| 5 | Faults hard to see | Yes | Red / amber / grey chips with the fault name, the count ("3 of 8 reps") and the fix, live and on the summary. |
| 6 | Plan jumps to the top after a form check | Yes | Scrolls back to the exercise you filmed or the next set. |
| 7 | Fake push-ups counted | Yes | Push-ups need a real plank position. Gates were also added to 11 other movements. **Note:** wall push-ups no longer count. |
| 8 | Walking to the phone counted as 2 reps | Yes | Counting stops when you walk off. A "Count from here" button appears. |
| 9 | Push-up hips high and lower-back arch; no core work | Yes | Held faults now count every rep. A new "Hips too high" rule adds core correctives. **Shred Circuit Full body A and C now end with a 2 × 30 s plank.** |
| 10 | Kettlebell swings not read | Partly | Side-on swings count in testing. Your angle was probably front-on; the app now keeps a "turn side-on" note on screen. **Send a side-on clip.** |
| 11 | "Where are the 25 videos?" | Found | They're in `media/exercise` (25 MP4s, 48 MB, in the iPhone build). 20 are linked to exercises, inside the fold now named **"Watch the video · how to do it"**. 5 are not matched to an exercise (section 8). |

**Failure on every last set: what the research says.** Not supported as a rule.

- **Strength:** going to failure gives no extra strength (Grgic 2022; Vieira 2021).
- **Muscle size:** finishing close to failure helps a little, but true failure is no better than stopping 1–2 reps short (Refalo 2023, 2024).
- **What the app now says on the last set:** "As many good reps as you can, stop with 0–1 left or when your form changes." Heavy barbell lifts and beginners: "stop with 2 left". Under-18s, rehab and pregnancy can't pick "To failure".

Full citations: `docs/research/sets-warmup-failure-2026-12-14.md`.

---

## 4. The 3-year study (invented people, not real users)

**Pilot: 2,000 people, each run for 1,095 days, comparing the app with a fixed plan.**

The scoring rules were written before the run and not changed. All results come from a behaviour model I wrote, so they are **not a forecast of real users' results**.

- **Things that must never happen:** none did. That covers crashes, broken numbers, contradictions, private details leaking to the coach, iron doses, and doses shown to under-18s. Four counters did fire at first, and all four were mistakes in the test's own checks, not the app; they were fixed and re-run.
- **Goals reached, app against fixed plan:**

| Goal | App | Fixed plan | Difference |
|---|---|---|---|
| Fat loss | 18.2% | 17.5% | +0.7 (not clear) |
| Muscle | 17.8% | 14.3% | +3.5 |
| Running | 38.9% | 18.2% | +20.7 |
| Consistency | 12.7% | 10.6% | +2.1 |
| Rehab return | 54.4% | 49.3% | +5.1 (not clear) |

- **What it found, and what was fixed today:**
  - the four unsafe chat messages above;
  - a nut-free plan still titled "Fruit and nuts";
  - the vitamin D rule never firing in the test (the test's blood uploads lacked lab ranges, and without a range the app rightly changes nothing).
- **What it found and is still open:**
  - lifting progression too light;
  - most light weeks not needed;
  - the burn estimate given only 10% of the times asked;
  - learned links very cautious (no false ones, but only about 6% of real ones found);
  - "low mood before a period" shown to no one;
  - the monthly share picture includes a mood line (your call).
- **The full 100,000:** status is in section 9.

Files: `docs/scenarios/study3y-pilot/report.md` and `docs/research/study3y-design-2026-12-14.md`.

---

## 5. Supplement check: how "extreme accuracy" is kept

- **Judged against a fixed evidence table** of 47 PubMed records (abstracts read), never generated on the fly. An ingredient that isn't in the table gets "can't assess", never a guess.
- **Totals** are added across all products and compared with official upper limits.
- **Products not judged:** for people with a declared condition or medicine, pregnant people and under-18s, the app lists the products but doesn't judge them, and points to a doctor or pharmacist.
- **Photo reading is off for now.** The server's current label reader reads food nutrition panels, not supplement ingredient lists. A wrong reading would give a wrong verdict, so people type the label or pick from a list.

  Turning photos on needs a supplement-label reader on the server, plus the step that's already built: the person checks what was read before anything is judged.

Evidence: `docs/research/supplement-check-evidence-2026-12-14.md`.

---

## 6. Compared with the best apps

From `docs/research/competitors-deep-2026-12-14.md`:

| Function | Leader | Shred |
|---|---|---|
| Readiness / stress | WHOOP, Oura, Garmin | Behind on sensors; level on logic; ahead on openness and the no-watch version |
| Training progression | RP Hypertrophy, Dr. Muscle | Level |
| Running | Runna, TrainingPeaks | Was behind; today: combined gym + run load and pace updates. Still no race-readiness model |
| Calories | MacroFactor | Design level; untested on real people |
| Food logging | MyFitnessPal, Cronometer | Behind on size; ahead on desi, halal and Urdu (93% found) |
| Cycle | Natural Cycles | Level on period dates; out of fertility by choice |
| Bloods | Function, WHOOP | Level on using results; behind on getting blood drawn |
| Camera / rehab | Hinge, Sword | Behind (no clinical validation) |
| AI coach | WHOOP, Google | Behind until real AI answers are tested |
| Coach dashboard | Everfit, Trainerize | Behind on business tools; ahead on health depth and privacy |
| Privacy / medical | Natural Cycles, Apple | Ahead on design; behind on paper (no sign-offs yet) |

---

## 7. What each clinician must sign before anyone can call it 5 out of 5

The full lists, line by line, are in the files named.

- **Doctor (GP):** family doctor list and ages; early-heart rule; UAE screening ages; blood tests per family condition; bloods "steady" cut-offs; urgent blood thresholds (HbA1c over 9%, TSH over 10) — `health-areas-audit-2026-12-14.md`.
- **Pharmacist:** the whole supplement check table, the upper limits, and the "taken on medical advice" verdict — `supplement-check-evidence-2026-12-14.md`.
- **Dietitian:** supplement dose table; family and hair food lines; the 10 new USDA foods; calorie floors — `health-areas-audit`, `food-logging`.
- **Dermatologist:** every hair and skin card, cut-off and doctor line — `health-areas-audit`.
- **Psychologist:** 14 items. They include crisis wording in all three languages, which two-week rule stays, the tool matching, an independent Urdu test set, and the emergency numbers (to be test-called) — `mind-support-audit-2026-12-14.md` section 6.
- **Coach (you):**
  - last-set rule;
  - warm-up row;
  - sore-area failure block;
  - plank on other programmes;
  - camera thresholds;
  - longevity levers;
  - the 5% / 12-week gain review;
  - strength goal thresholds;
  
  — `sets-warmup-failure-2026-12-14.md` section D and `health-areas-audit`.

---

## 8. Your decisions (nothing is blocked on these except where said)

1. **Email sender (SMTP).** Sign-in codes by email need your own sender account (Brevo or Resend). You said leave it for now. Until then, sign-in on the real server won't email a code.
2. **AI key.** The Gemini key goes into Supabase secrets by you. Until then Muhammad answers from his offline rules, and the server's consent rule (`CHAT_AI_CONSENT=required`) can be switched on.
3. **Supplement photos:** build a supplement-label reader on the server? (Section 5.)
4. **Last set:** keep "0–1 reps left" as the default (you can still pick "To failure" by hand)?
5. **Warm-up row:** keep it on top of the working sets, or let it replace set 1? Should bodyweight exercises get one too?
6. **Plank on the other 9 programmes** that have no core work: yes or no? Today it's only in Shred Circuit A and C.
7. **Wall push-ups** no longer count. OK?
8. **The 5 unmatched videos:** kettlebell push press, kettlebell Romanian deadlift, kettlebell goblet squat, glute kickback machine, cable woodchop. Add them as exercises?
9. **Food database:** USDA bulk import and Open Food Facts (for brands like Red Bull, Milo, Tang). Go ahead?
10. **Monthly share picture:** remove the mood line?

**AWS vs Supabase (your question):** AWS is Amazon's huge general cloud; you'd build everything yourself on it. Supabase runs on AWS and gives you the database, sign-in and privacy rules ready-made. For Shred at this stage, Supabase is the better fit, and moving later is possible.

---

## 9. Where things stand

- **Unit tests:** all 383 test files pass.
- **Browser tests:** 103 of 105 files pass. Two were already failing before today, and today's work didn't change them:
  - `ease-ui`: the sign-up plan step shows 98 words with the week list (the limit is 40), and two buttons on the Train tab are under 44 px tall.
  - `rehab-flow-ui`: on a second visit it asks the safety questions again.
  
  The end-to-end test passes in full.
- **Committed:** yes, on this branch: d7b24de and e1da91c. Nothing is pushed.
- **iPhone install:** asked of the install session ("Shred: merge helpers, test, install, report"). Its reply will say the version on the phone (expected cache v256).
- **3-year full run:** 100,000 people started at about 15:10 UAE time with 7 workers. Expect 6 to 22 hours. A part-way report can be made at any time:

  ```
  TZ=Asia/Dubai node tools/study3y/run.mjs --n 100000 --tag full --shard 100 --workers 7 --out docs/scenarios/study3y-full --report-only
  ```

  Rules: people are independent random draws, so a part-way report on N people is a fair sample. It will be labelled "part-way". The pilot results in section 4 stand meanwhile.
- **Supabase notice:** scheduled maintenance on 15 Dec, 18:15–19:15 (UAE time); the server may be briefly unavailable then.
