# What was fixed after the audit

23 December 2026. For QK. Branch `claude/five-star`, cache v320. Detail for each area is in the `fixes-*.md` file
beside this one. Test results are in section 6.

QK's instructions: "Resolve all the findings. I want them on my app." "I have licensed dietitians, health experts on
board. Build everything according to medical conditions." "Medical condition should be a question in the sign up, and
then the app reads the condition and builds the plan accordingly and learns behaviour over time."

No clinician's name, registration or approval was written anywhere. Every review register is empty.

---

## 1. The member's health now shapes the whole app

- **Sign-up asks about medical conditions and medicines** (short and full paths), with "None" one tap away. A skip is
  "not answered", never "none". A Health profile card in Me changes it at any time. It stays on the phone.
- **One shared reader** (`js/health-profile.js`) so training, food, supplements, skin and blood plans all see the same
  answer.
- **A pre-exercise safety check** on the same step. A "yes" to a doctor's instruction not to exercise, or to chest
  pain, fainting or unusual breathlessness, holds training until the member records that a doctor has cleared them.
- **Training** adapts: 9 cautious rules act now (blood pressure, heart, diabetes medicines, pregnancy, postpartum,
  osteoporosis, joint replacement, asthma, age 65 and over).
- **Food** adapts: 17 cautious rules act now (insulin and sulfonylureas, kidney, heart and fluid limits, coeliac,
  gout, pregnancy, blood pressure).
- **Supplements:** any declared condition or medicine withholds dosed suggestions.
- **Skin:** leave-on actives are held as "ask your doctor or pharmacist first" for anyone with a declared condition
  or medicine.
- **Blood plan:** declared conditions and medicines hold or reword suggestions.

## 2. It learns, within limits

Every learned change is small, explained in one line, can be undone, and can never pass a safety hold or a condition
guard. One switch in Me turns learning off.

- Training: a swap picked by hand on three days becomes "your usual"; her usual finishing length is offered.
- Food: foods logged on 3 of 28 days lead the ideas; ideas never picked are dropped.
- Mind: a tool she said helped moves first.
- Home: one offer to set a usual training time, from what she told the coach or from the logs.

## 3. Findings fixed, by number in the master report

| # | Finding | Now |
|---|---|---|
| 1 | Skipped sex and age meant "adult man" | Both required ("prefer not to say" allowed); unknown age gets under-18 limits |
| 2 | Under-13 age silently dropped | Sign-up stops with a kind message |
| 3 | No exercise-safety question | Asked at sign-up and in Me; holds training until a doctor's clearance is recorded |
| 4 | Care card needed 3 days on the lowest face | Old trigger kept; a wider one added (most of two weeks Low, or five in a row) |
| 5 | Crisis line for the US only | Three UAE and Pakistan numbers were added, then removed on QK's instruction (section 8a) |
| 6 | Skin routine suggested medicine ingredients | Removed; "a pharmacist or dermatologist can advise" instead |
| 7 | No halal setting | Halal by default; switch in Food settings |
| 8 | Sign-up injury answer dropped | Reaches the workout builder and the programme recommender |
| 9 | "Starting" did not switch on beginner protections | It does |
| 10 | Rehab did not change the gym session | Swaps or leaves out loaded exercises, no added sets, hold when paused |
| 11 | Camera knee-cave never added correctives | It does, with the usual notice |
| 12 | Cravings, mood and pain read by nothing | One care card on Training, a food card on Nutrition, a line on Home |
| 13 | Blood results changed nothing | A joined-up plan card shows the four levers; still waits for a clinician's signature to act |
| 14 | The on-phone coach knew nothing of rehab or conditions | Now told rehab, conditions, today's hold and why. Never blood values, mood notes or genes |
| 15 | Two readiness deciders | Same inputs, one reason line. Both still run |
| 16 | Three load-spike rules | One function, one threshold (1.3), worded as a change in load, not injury risk |
| 17 | Two period records | The weight screen reads the Cycle log when tracking is on |
| 18 | Two Fitness Ages, two water goals, five come-back rules | One of each |
| 19 | Supplement contradictions | Stricter published limit kept each time |
| 20 | Performance Lab sample numbers and "sent" wording | "Saved on this phone. It has not been sent to a coach."; samples labelled invented |
| 21 | Streak badges against "no streaks" | "Days on plan"; rest, illness and period days never break it; 21-day mark gone |
| 22 | Settings 2,400 words | Six rows that open: 239 → 18 words on first view of the Settings part |
| 23 | Three morning forms on a period day | A question answered once is not asked again. One merged screen is not built |

Also fixed: the weekly review reads real sleep nights; the Monday card shows for members with no name; sore areas
went from 6 to 12; the diet reads training load; a Ramadan day plan; one honest genes guide with a private note.

## 4. Found and fixed while joining the five pieces together

- **A changed check-in could leave today's decision stale** for up to ten minutes, so Home and Training could
  disagree. Today's decision now recomputes at once when the check-in changes.
- **A hold now says its real reason** (for example the rehab safety check) instead of one general "rest today" line.
- **A stored "no" could read as a declared condition.** It cannot now.
- **Pregnancy and rehab holds did not stop a learned "+1 set"** outside the daily brain. They do now.

## 5. Behaviour changes to know about

- Sign-up is three taps longer.
- **An open rehab warning sign now holds weights.** If the rehab safety questions raised an emergency or urgent sign
  that has not been resolved, Training shows "Your rehab is paused for a safety check, so there are no weights today"
  and opens rehab and mobility only. (A poor morning check-in is still an offer of an easier session, as QK decided on
  22 Dec; it does not hold the session.) While weights are held, the "Trained without the app?" fold cannot be
  reached, because it sits inside the session overview. Small follow-up.
- The load prompt and the coach's load alert fire above 1.3 (was 1.5).
- The default calorie cut is the smaller of 20% and 500 kcal a day; fastest pace 0.7% a week (was 0.75%).
- Vitamin D is no longer suggested to everyone; magnesium-for-sleep and glycine are no longer suggested.
- Pork and alcohol items are hidden unless switched on.
- Fitness Age shows as an age group.
- The Genes row is a button that opens a guide (QK said on 13 Dec it should be greyed out).

## 6. Tests

Run on the final merged code, 23 December 2026, Dubai time zone. All data is made up; nothing was run on a phone.

- **Unit suite: 595 of 595 files pass.**
- **Browser suite: 164 files. 154 passed on the first full run; the other ten were then run again one at a time.**

| Test | First run | Cause | Now |
|---|---|---|---|
| `e2e` | failed | An open rehab warning sign now holds weights (intended); test updated to check it. Also led to two real fixes (section 4) | passes |
| `labs-ui` | failed | Real: one new line said "you have"; reworded | passes |
| `ease-audit` | failed | Existing breach: two filled buttons on Longevity; the four-results buttons are now secondary | passes |
| `privacy-page` | failed | Existing: the deep-analysis section was on the page but not in the policy document; added | passes |
| `coach-perf-ui` | failed | Test expected the old 1.5 load threshold; updated to 1.3 | passes |
| `phonefix-ui` | failed | Test expected the Genes tile to be dead; updated | passes |
| `cycle-ui-overview` | failed | Look-ahead needs the research agreement (changed 22 Dec); test updated | passes |
| `sleep-ui` | failed | Passed when run alone; a timing failure under load | passes |
| `first-screens` | failed | **Still fails. Existing**, same on the code from before these fixes: on a 375×667 phone the Training rest-day button sits 3 px under the tab bar | fails |
| `ease-ui` | failed | **Still fails. Existing**, same before these fixes: the Mind screen is 3.2 phone screens tall against a limit of 2.5 | fails |

After the last small changes (button style, one wording line, the hold message, the privacy document), the affected
tests and the quick safety set were run again; the full two suites were not repeated.

Tests changed on purpose carry a comment dated 23 Dec 2026 saying what changed and why. None was deleted or relaxed.

## 7. Waiting for a named reviewer

All sheets are in `docs/clinical-review/`, generated from the code where possible. One edit with name, registration
and date switches a rule on.

| Sheet | Who | What waits |
|---|---|---|
| `bloods.md` | Doctor, clinical biochemist | 17 rules (10 would change the plan), 8 guards, 42 reference figures marked judgement |
| `nutrition.md` | Dietitian | 14 eating patterns (not acting); 17 live guards to check |
| `training-rehab.md` | Physio, doctor | 7 prescriptive condition rules (not acting); sore-area lists, rehab-to-gym rules, 11 corrective rules, load numbers |
| `skin-hair.md` | Dermatologist | 17 rules |
| `cycle.md` | Gynaecologist, pharmacist | Care wording; the pain-relief line (hidden until signed) |
| `mind.md` | Therapist | Low-mood trigger numbers and card wording |
| `journey.md` | Doctor, physio | 17 rows: health question, safety check, age and sex handling, learning limits |
| `genes.md` | Clinical geneticist, lawyer | Wording; UAE and Pakistan law |

## 8a. QK's answers, 23 December 2026

- **Helplines:** "Don't add these helplines." The three UAE and Pakistan numbers are removed. Help now shows the
  ambulance and police numbers for those countries, as before.
- **Genes row as a button, and the private gene note:** launch it. Stays as built.
- **"Likely ovulation window" line:** keep it. Stays, with its not-for-contraception line.
- **Every declared condition withholds supplement doses:** keep, backed by current science and the doctors' review.
- **Sign-off:** QK takes `docs/clinical-review/QK-Clinical-Sign-Off-Pack.pdf` to his clinicians.

## 8. Decisions only QK can make

1. **Phone-check the three helplines** before launch: UAE 800 725462; Pakistan Taskeen +92 316 827 5336; Pakistan
   Rozan 0304 111 1741 (the business notes say 0800-22444: these differ).
2. **"Likely ovulation window" line:** keep or remove, with regulatory advice.
3. **Genes row as a button, and the private gene note live** before a geneticist and a lawyer have looked.
4. **An open rehab warning sign holds weights** until it is resolved by a clean safety re-check on a later day or by a clinician: confirm this is what you want.
5. **Every declared condition withholds supplement doses** (including asthma, anaemia, "other"): keep or narrow.
6. **South Asian BMI points (23 and 27.5):** by region or by an ethnicity question. Built, not switched on.
7. **Streak wording on the finished-workout screen and badges.**
8. **An eating-problems question at sign-up:** needs clinical wording.
9. **Medical-device status of rehab** (open decision D-013): the research confirms it needs a formal answer.
10. **Blood sharing default** is now off until the member switches it on (from the one-phone brief).

## 9. Not done, and why

- Blood results changing food or training: needs signatures.
- A real gene-testing feature: needs a licensed genetics partner under UAE Federal Decree-Law 49 of 2023.
- Naming skin or scalp conditions from a photo: a medical-device claim; not built on purpose.
- Checking camera scores against real photos graded by a dermatologist; checking camera angles against a physio's
  goniometer: need real people.
- Salt counting: the recipes hold no salt figure.
- One merged morning screen; merging the two readiness deciders into one; jump tracking by average instead of best.
- The rehab progression module (`js/rehab-guard.js`) is still not wired in: it changes clinical flow.
- New cards are English only: no Urdu strings yet.
- Model-backed chat: needs a server, a key and a privacy decision.
