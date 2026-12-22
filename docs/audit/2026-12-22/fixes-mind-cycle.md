# Fixes: mind, sleep and recovery, the menstrual cycle, behaviour, cross-department links

Branch `claude/5s-fix-mind-cycle`. Written 23 Dec 2026 by the mind and cycle build helper (Claude).
Audit reports answered: `05-mind-sleep-cycle-behaviour.md`, `06-cross-intelligence-map.md`. Research used: `R3-womens-health-mind-nutrition.md`.

No clinician has reviewed any of this. No reviewer is named in code or in these files. Rules waiting for a named review are in `docs/clinical-review/mind.md` and `docs/clinical-review/cycle.md`.

Status words used below: **fixed**, **already fine**, **cannot be done in code**, **needs a named review**, **not done**.

---

## 1. Low-mood safety net (report 05, finding 1). Fixed.

- The old trigger is unchanged: 3 days in a row on the lowest face.
- A second, broader trigger is added. The care card now also shows when more than half of at least 7 check-ins in the last 14 days were "Low" or the lowest face, or when the last 5 check-ins were all one of those two. All numbers are [J] and listed for a therapist (`mind.care.sustained-share`, `mind.care.sustained-run`).
- One definition (`sustainedLow` in `js/mood.js`) is used by Mind, by Home's support card and by the Mind tool matcher. Home's own 80% rule is gone. The new rule is broader, so support never shows later than before.
- The two-week "talk" card no longer blocks other cards in Mind. The care card is shown, not discarded. Home shows one card, not two, when both would say the same thing.
- Not touched: Help now's layout and risk wording, the PHQ-9 self-harm item, the crisis line.
- Tests: `tests/mood.test.mjs`, `tests/mind-adapt.test.mjs`, `tests/daybrain.test.mjs` (changed tests carry a comment dated 23 Dec 2026).

## 2. Helplines (report 05, finding 2). Partly fixed. QK must phone-check every number before launch.

Added, each from a page I opened myself on 22 Dec 2026. The page and date sit beside each number in `js/safety.js`.

| Country | Line | Number | Page opened | Check before launch |
|---|---|---|---|---|
| UAE | Mental health support line, Abu Dhabi Department of Health ("800-SAKINA") | 800 725462 | `https://www.doh.gov.ae/en/news/doh-activates-247-mental-health-support-hotline-800-sakina-(725462)` (news page dated 3 Mar 2026; says 24 hours, Arabic and English) | **QK must phone-check.** The page does not say whether callers outside Abu Dhabi are served. |
| Pakistan | Taskeen mental health helpline | +92 316 827 5336 | `https://taskeen.org/` (site header) | **QK must phone-check.** Hours are not on the page. Taskeen is a non-profit, not a government line. |
| Pakistan | Rozan counselling helpline | 0304 111 1741 | `https://rozan.org/` (site header) | **QK must phone-check.** Hours are not on the page. Rozan is a non-profit. |

Not added, because I could not open an authoritative page stating the number:

- UAE 800 4673 ("800-HOPE", the national line widely reported). `hope.hw.gov.ae` did not resolve; the u.ae mental-health page I could open does not list it; mohap.gov.ae pages were unreachable. If QK confirms it by phone and from an official page, it is one line to add.
- Pakistan 1166 (the government health helpline). No official page opened.
- Umang Pakistan. The site answered with a bot check.

Help now shows the emergency numbers first, as before, then these lines. No risk sorting was added (NICE NG225). Canada, Australia, Germany, India and Singapore are still marked "not yet checked": **not done** (outside the two countries asked for).

Test: `tests/helpnow.test.mjs`, `tests/safety.test.mjs`.

## 3. Cravings, irritability and hard cycle days (report 05, findings 5 and 6; map fix 11). Fixed, wording needs review.

New: `js/cycle-care.js` (rules) and `js/cycle-care-ui.js` (the card).

- From today's Cycle entry and today's check-in it recognises a heavy, painful, low-energy, low-mood or high-craving day and shows **one card on Training**: one kind line, what can help behind a fold, and an offer of a lighter session where that fits. Nothing changes unless she taps.
- What helps, with its source: heat (PMID 30389956), gentle movement (PMID 31538328), slow breathing (PMID 35623448, 36624160), appetite rising before a period (PMID 39008822). An early night, a proper meal, rest on a heavy day and pacing with endometriosis are [J].
- Pain relief by name (ibuprofen-type) **needs a named review**: register id `cycle.care.pain-relief`. Until then the card says "A pharmacist can tell you which pain relief is safe for you."
- "See a doctor": severe pain or very heavy flow that stops usual activities shows "check with a doctor before you train" with the existing urgent signs. Heavy days with tired days suggest a blood count and a ferritin test with a doctor, never an iron dose. No period for 90 days with a calorie deficit or hard training shows a doctor prompt. Mood symptoms that stop daily life in 2 or more cycles are a new line in the existing doctor-check card (`moodImpact`). No condition is named.
- **One offer a day.** The energy card and the brain's cramps card were two engines. Training's card now owns the offer; Home's cramps card stands down; an answer to either closes both.
- **Hook for Food:** `foodHook(S, now)` in `js/cycle-care.js` returns `{ cravings, hardDay, kinds, noRedFlag, line, holdDeficit, holdReason, askBloodCount }`. In memory only. The nutrition helper's screens must read it: `noRedFlag` means do not mark today's extra eating as a problem; `holdDeficit` means end the deficit. I did not edit the Food screens.
- **Endometriosis** is a declarable condition (`js/health-profile.js`, one line). The sign-up and Settings screens belong to the journey helper and will show it once that list is merged. Expect a small merge conflict in `js/health-profile.js` (I copied the journey helper's file and added one line).
- Outside Cycle tracking, a woman who taps cravings, irritability or cramps under "Anything else today?" now gets one line back.
- The card says it follows what she logged, not the calendar, and that phase-based training has weak evidence (PMID 32661839, 37033884). No phase sets training or food.

Tests: `tests/cycle-care.test.mjs` (46 checks), `tests/cycle-care-ui.cjs` (browser), `tests/energy-card.cjs`.

## 4. One period record (map: "Period record"; map fix 5). Fixed.

With Cycle tracking on and her agreement there, the weigh-in logic reads period starts from the Cycle log (`js/signals.js` `setCyclePeriods`). The dates are handed over in memory and never written to the app's main store, so they are never uploaded. The Cycle log stays encrypted. With tracking off, or in pregnancy or after a birth, the old weight-screen record is used as before. The weight screen then says "Period dates come from your Cycle log" and no longer asks for the start date a second time (a thin hook in `js/food.js`).

Privacy decision already implied by the brief: the weigh-in may read her logged starts on the phone. Nothing leaves the phone. Test: `tests/cycle-care.test.mjs` ("one period record").

## 5. Mind learns what helps (report 05, finding 8). Fixed.

After a tool, the existing one-tap answer is scored. A tool she said helped at least 3 times, and at least 6 times in 10, moves to the top of the list in Mind, with one line saying why and a one-tap "Use the usual order". A tool she said made things worse twice is not offered first. Help now, "talk to a person" and the care card never move. A steady low HRV now puts slow breathing first (the matcher is given context at last). Numbers are [J] (`mind.learn.order`). Test: `tests/mind-adapt.test.mjs`.

## 6. One decision, one explanation (map fixes 3, 4, 10). Fixed, with two limits.

- **One reason line.** Every source still counts (lightest weight, fewest sets), but the member reads one reason: the note of the source that set today's weight, plus "N other signs point the same way" (`js/one-reason.js`, used in `todayAdjust()`).
- **Load spike.** The morning recommendation used 1.3 and the brain 1.5. Both now use 1.3, the stricter (`js/load.js` `SPIKE_RATIO`; the brain rule matches and a test keeps them equal). Labelled [J]; source Gabbett 2016, PMID 26758673, contested. **Not changed:** the coach dashboard's own flag (1.5, `js/coachperf.js`) and the training-load prompt bands (1.3 and 1.5, `js/trainload.js`). They are coach-facing or prompt-only and belong to the training helper.
- **Last night's sleep.** The brain now takes today's figure from the shared reader (`js/daily-inputs.js`), so a night typed on the Sleep screen counts.
- **Water goal.** The second copy of the formula in `js/app.js` is gone; it calls `waterGoal` in `js/weekly.js`.
- **`safety.pregnancy` and `rehab.protect`.** Their empty `set: {}` is deliberate: they hold, they do not change. Inside the brain the hold already worked. Outside it, it did not: the learned layer could still add a set. Now any fired rule marked `blocksIncrease` makes `planAdjust()` return "no increase", and `combine()` honours it. No note is shown, so a private reason is never revealed.
- **Limit:** the two readiness deciders still both run. They now agree on the spike number and show one reason, but they are not one engine. Merging them is a larger change for QK to agree ("which voice is the voice").
- One short night can still be read in several places with different sentences (map, "counted more than once"). **Not done.**

Test: `tests/one-decision.test.mjs` (28 checks).

## 7. Brain "decisions" that were only sentences (map: "Links that exist only as text"; map fix 8). Fixed by rewording, with hooks.

Nothing read these settings, yet Home listed them under "Today's plan was adjusted".

**Reworded (all of them):** when nothing today moves weight or sets, the card is titled "Worth doing today" with "Your workout is as planned. These are suggestions, not changes."

**Hooked (all of them), for the owning screen to read** through `dayBrainUI.hooks()` (`js/brain-hooks.js`):

| Setting | Flag | Owner |
|---|---|---|
| `session.no-hiit` | `training.noHardIntervals` | Training |
| `session.indoor-or-early` | `training.indoorOrEarly` | Training |
| `session.earlier-shorter` | `training.earlierShorter` | Training |
| `session.after-iftar` | `training.afterIftar` | Training |
| `food.eat-enough` | `food.eatEnough` | Food |
| `food.iron` | `food.ironFoods` | Food |
| `food.protein` | `food.proteinSnack` | Food |
| `food.vitamin-d` | `food.vitaminDFoods` | Food |
| `food.b12` | `food.b12Foods` | Food |
| `food.suhoor-iftar` | `food.suhoorIftar` | Food |
| `food.portion` | `food.portion` | Food |
| `recovery.sleep-early` | `sleep.bedEarlier` | Sleep |
| `recovery.fluids` | `food.fluids` | Food (water) |

No screen acts on a flag yet. That is the owning helpers' work: I did not edit Training or Food screens. Until they do, these stay suggestions, and the app now says so. Test: `tests/one-decision.test.mjs`.

## 8. AI coach context (report 05, finding 4; map fix 7). Fixed on the phone. The server part cannot be done in code here.

`assistCtx()` no longer has `rehab: null`. It passes a minimised health picture (`js/coach-context.js`): declared conditions by label, whether she takes medicines and how many (never the names), the rehab plan's name and phase, today's hold or lighter day with its one reason, the brain's public change lines, and one cycle boolean ("a harder day") only when Cycle tracking is on and she agreed there. Never blood values, mood notes, mood faces, questionnaire answers or genetic data. Muhammad now says "rest day" on a hold day and lists no session.

This context is built and read on the phone (template replies; no model call). Nothing new leaves the phone; `tests/privacy-payloads.test.mjs` passes unchanged.

**Cannot be done in code here:** the model-backed chat. Its brief is built on the server from the uploaded profile, the chat endpoint is empty in this build (report 05, finding 3), and what may be sent to a model is a privacy decision for QK. Needs: a server, a key, and that decision.

## 9. Streaks (report 05, fix 11). Fixed. QK may still overrule the wording.

Counting stays, quietly. "Days on plan", no "streak", no "in a row", no fire, no "new streak". A day she was ill, a rest day the app set and a rest she chose on a hard cycle day never end the count. For anyone the existing `distressed()` rule covers, the done screen shows no count, no days badge and no "N more to…" lines. The 21-day mark is removed (PMID 39685110). One line of `js/done-ui.js` changed (the count block); the rest is in `js/reward-loop.js`. Test: `tests/reward-loop.test.mjs`.

## 10. Sleep and recovery (report 05, finding 9). Recovery left exactly as QK decided.

Uncited sleep and load numbers are now labelled [J] in code and listed in `docs/clinical-review/mind.md`. The weekly Recovery formula, the 3-day minimum, the 6.5 h habit card and the 10-night minimum were **not changed** and are listed there for a sleep clinician. "Explain why weekly Recovery and today's offer can differ" (report 05, fix 12): **not done**.

## 11. Ease (report 05, fix 10; map fix 12). Partly fixed.

- A question she answered in one place is not asked in another: energy said on the mood or morning check-in removes the Training energy question; pain, cravings or mood logged in the Cycle log hides the matching chip under "Anything else today?".
- On Training, the energy question, what can help and the doctor line are one card.
- **Not done:** a single merged morning screen. The morning check-in's own lighter-day offer is still separate from the cycle offer. Cutting the Cycle screen's text (report 05, fix 16) was not done.

---

## Coordinator's seven points from R3

1. Ovulation window: standing line added ("An estimate from your own tests, not contraception. Not for timing a pregnancy either."). No alert or colour added. **Decision for QK and a regulatory adviser:** whether to show the window at all (see `docs/clinical-review/cycle.md`).
2. No phase-based training or diet: confirmed in code and in a test.
3. 90 days without a period with a deficit or hard training: doctor prompt and `holdDeficit` hook. No condition named.
4. Heavy bleeding: blood count and ferritin with a doctor. No iron dose.
5. Helplines: section 2 above.
6. Slow breathing: both papers cited in `js/cycle-care.js` and `docs/clinical-review/mind.md`. No "no meta-analysis found" note existed in code or docs.
7. Streaks: section 9 above.

## Findings in the two reports that are not mine or not done

| Finding | Status |
|---|---|
| Report 05, 3: Muhammad's model needs a server and a key | Cannot be done in code. QK: server, key, cost and privacy decision. |
| Report 05, 7: all cycle wording "awaiting clinician review", everything switched on | Needs a named review (gynaecologist). Not relabelled. |
| Report 05, 10: PHQ-9, GAD-7, binaural tones, camera HRV | Regulatory decision for QK. Not changed. |
| Map fix 1: Longevity symptom flags → activity gate | Longevity helper. |
| Map fix 2: blood rules reviewed | Needs a named review. |
| Map fix 6: Cycle status → Food supplement check | Nutrition helper's screen. Not done. |
| Map fix 9: logged load → calorie target | Nutrition helper. |
| Map: one Fitness Age; pregnancy read by the Longevity model | Longevity helper. |

## What a member will notice

1. Two weeks of mostly "Low" days now brings the care card in Mind and on Home.
2. Help now lists a mental-health line for the UAE and two for Pakistan.
3. On a hard cycle day, Training shows one card with what can help and one offer. Home no longer makes a second offer for cramps.
4. Tapping cravings, irritability or cramps in the check-in gets one line back.
5. The weight screen stops asking for the period date when Cycle tracking is on.
6. Mind puts first the tool she said helped, says why, and lets her undo it.
7. One reason is shown for a lighter day, not a paragraph.
8. A 30% to 50% jump in weekly load now trims one set (it waited for 50%).
9. "Aim for bed earlier" style lines appear under "Worth doing today", not as plan changes.
10. Muhammad says "rest day" on a hold day.
11. After a workout: "days on plan", no fire or "streak"; nothing counted in a hard week; ill and rest days never end the count.
12. Beside the ovulation window: "Not for timing a pregnancy either."

## New files

`js/health-profile.js` (copied from the journey helper, one line added), `js/cycle-care.js`, `js/cycle-care-ui.js`, `js/one-reason.js`, `js/coach-context.js`, `js/brain-hooks.js`; tests `tests/health-profile.test.mjs`, `tests/cycle-care.test.mjs`, `tests/one-decision.test.mjs`, `tests/cycle-care-ui.cjs`. All new scripts are in the `sw.js` precache; `CACHE` was not bumped. New phone-only keys `shred_cycle_offer_done` and `shred_rest_ok` (a date each) are registered in `js/owner.js`.

## Checks run (22 Dec 2026, Asia/Dubai)

- Unit: every file in `test:unit`, 575 files, 0 failed (includes `tests/sw.test.mjs`, `tests/sw-update.test.mjs`, `tests/privacy-payloads.test.mjs`, `tests/syntax.test.mjs`).
- Browser, all pass: `cycle-care-ui`, `energy-card` (one test line updated, dated comment), `daybrain-ui`, `helpnow-ui`, `mood-ui`, `mind-checkin-1215`, `mind-choice-1215`, `mind-plus-ui`, `mind-recent-1217`, `worklog-ui`, `bloodsplan-ui`, `cycle-ui-summary-lh`, `cycle-ui-today`, `e2e`, `food.e2e`.
- Not run: the other browser tests (about 190 files), Firefox and WebKit, the iPhone run, the server and database tests.
- Not checked in a browser: the weight screen's "Period dates come from your Cycle log" row (unit-tested only); the "Worth doing today" title on a tips-only day (unit-tested only); Muhammad's hold reply in the chat window (unit-tested only); the done screen for a member in a hard week (unit-tested only).
- No helpline number has been phoned.
