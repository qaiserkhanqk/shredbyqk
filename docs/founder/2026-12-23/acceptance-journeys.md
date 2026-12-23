# The 18 required acceptance journeys (master brief, section 15)

Written 23 Dec 2026 on branch `claude/twin-master-brief-4b298a`. Synthetic data only.

## How to read this

- Each journey has: Given, When, Then, expected data writes, forbidden side effects, route taken, evidence, result.
- Each journey has a success path and a refusal or recovery path.
- Result is one of four phrases:
  - **covered and passing**: I ran the named unit tests and they pass.
  - **partly covered**: some clauses have a passing test. The clause with no test is named.
  - **browser test exists, not run by me**: named. The lead runs browser tests.
  - **not covered**: the missing test is named.
- I ran unit tests only. Command: `NODE_PATH=/Users/qaiserkhan/shredbyqk-device/node_modules TZ=Asia/Dubai node tests/<name>.test.mjs`. Node v24.21.0.
- I ran no `.cjs` browser test. Where one is named, it is "not run by me".
- The `master12-*` files print PASS and GAP counts. A GAP is a known shortfall, left failing on purpose. The counts below are from my run. They were the same under `TZ=Asia/Karachi`.
- Other helpers were editing this folder while I ran. File and line numbers are as I read them and may shift. `tests/store-recover.test.mjs` printed "29 passed, 1 failed" (the new `skinHair` store is not yet in the list in `js/store.js`). That is **in flux**, not a product failure. `tests/sw.test.mjs` printed "sw: all pass".
- The six `master12-*` files are not in the `test:unit` chain in `package.json`. The other new files are.
- Standing decisions kept: no UAE or Pakistan helpline number is filled in (structure only; `js/safety.js:10-14` holds emergency service numbers only). Under-18s use Performance Lab only, with a parent's consent. Other AI stays adults-only. Faith features are opt-in. No cycle-phase training or diet. Every declared condition withholds supplement doses.

## Round 2 (later on 23 Dec 2026): how to read the added blocks

- QK asked for the 17 partly covered journeys to be finished. Each journey below now ends with a "round 2" block: what changed, the success path, the refusal or recovery path, the evidence and the result. The first-run text above each block is kept as the record of where it started.
- Round 2 results use four phrases:
  - **covered and passing**: its test passed in Dubai and Karachi time and, where the journey is about a screen, a browser run passed.
  - **passing at the model in both time zones**: every unit check passes in both zones, but the screen has not been run in a browser on this build. This is not counted as covered.
  - **blocked on a person**: code cannot finish it. The person and the exact thing needed are named. Not counted as covered.
  - **partly covered**: a named gap is still open.
- A check named `GAP:` in a journey test fails on purpose until the product does what the journey requires. Where one is still failing it is named in the block.
- The machine was shared and heavily loaded all day (load average above 100 at the time of the last runs). Browser runs were made one at a time through the shared lock, not on a quiet machine. Where a browser file passed under that load it is reported as passed; where it was not run, the block says so.
- Nothing was pushed, deployed or installed. All commits are local on `claude/twin-master-brief-4b298a`.

### Master 12 counts, round 2 (same in Dubai and Karachi time)

| File | First run | Round 2 |
|---|---|---|
| `tests/master12-a-labs.test.mjs` | 51 PASS, 30 GAP | 56 PASS, 25 GAP of 81 |
| `tests/master12-b-restricted.test.mjs` | 34 PASS, 11 GAP | 45 PASS, 0 GAP of 45 |
| `tests/master12-c-cycle.test.mjs` | 22 PASS, 4 GAP | 25 PASS, 1 GAP of 26 |
| `tests/master12-d-distress.test.mjs` | 20 PASS, 7 GAP | 21 PASS, 6 GAP of 27 |
| `tests/master12-e-movement.test.mjs` | 25 PASS, 4 GAP | 29 PASS, 0 GAP of 29 |
| `tests/master12-f-food.test.mjs` | 26 PASS, 6 GAP | 29 PASS, 3 GAP of 32 |
| `tests/master12-g-twin.test.mjs` | not listed | 28 PASS, 4 GAP of 32 |
| `tests/master12-h-distribution.test.mjs` | not listed | 8 PASS, 8 GAP of 16 |

### Round 3 (late on 23 Dec): the joined build

- `claude/five-star` was merged into this branch (a plain merge; it already held round 2), so everything from here was run on the joined build with the new sign-up order.
- Journey tests, both zones: unchanged from round 2.
- Section 12 on the joined build, both zones: A 61 of 81, B 45 of 45, C 25 of 26, D 21 of 27, E 29 of 29, F 31 of 32, G 28 of 32, H 10 of 16. A, F and H rose through the integration session's work.
- One static check in `tests/master12-b-restricted.test.mjs` (B9-combine) was updated with a dated comment: the joined build wraps the same guard call in a stricter block, and the check's pattern did not match the new shape.

## Master 12 counts from my first run

| File | Final line |
|---|---|
| `tests/master12-a-labs.test.mjs` | `Master 12 A: 51 PASS, 30 GAP of 81 checks (Asia/Dubai)` |
| `tests/master12-b-restricted.test.mjs` | `Master 12 B: 34 PASS, 11 GAP of 45 checks (Asia/Dubai)` |
| `tests/master12-c-cycle.test.mjs` | `master12 C: 22 PASS, 4 GAP of 26` |
| `tests/master12-d-distress.test.mjs` | `master12 D: 20 PASS, 7 GAP of 27` |
| `tests/master12-e-movement.test.mjs` | `master12-e-movement: 25 PASS, 4 GAP of 29` |
| `tests/master12-f-food.test.mjs` | `master12-f-food: 26 PASS, 6 GAP of 32` |

---

## Journey 01. A guest completes a useful action, signs up and keeps it exactly once

- **Given** a person with no account, no device and no permission granted.
- **When** they log one meal as a guest, then sign up in the same visit.
- **Then** the meal counts as one first action. It moves to the new account. It is not counted again.
- **Recovery path** the guest logs offline and registers once back online: still one success, carried to the account.
- **Refusal path** a different account signs in on a later visit: it does not inherit the guest's action. A second account on a phone that holds someone's history is refused.
- **Expected data writes** `S.food.log` (one meal), `S.acq.done[<account>]` (one entry, `S.acq.done.guest` removed), `S.ownerUid`.
- **Forbidden side effects** a second success, a second meal row, the guest's source given to another account, any email or account id inside `S.acq`.
- **Route taken** first screen `#obExplore` then `#qkStartMeal`; `js/entry-ui.js:105`; `js/acquisition.js:154` (`success`); `js/firstaction.js:38`; `js/owner.js:91` (`claim`).
- **Evidence**
  - `tests/firstaction.test.mjs` checks 4a, 4b, 4c, 4d, 4i. Final line: `firstaction: all 62 pass`.
  - `tests/entry-links.test.mjs`: `64 passed, 0 failed`.
  - `tests/acq-decisions.test.mjs`: `acquisition decisions (unit): 15 pass`.
  - `tests/owner.test.mjs`: `owner: all 14 pass`. `tests/owner-guard.test.mjs`: `owner-guard: all 58 pass`.
  - Browser, not run by me: `tests/entry-links.cjs`, `tests/acq-decisions.cjs`, `tests/plan-acceptance.cjs`, `tests/home-journey-ui.cjs`.
- **Result at the first run (see round 2 below): partly covered.** "Exactly once" is proved for the counted first action. No unit test proves the saved meal row is still one row after sign-up and the first cloud sync.

### Journey 01, round 2 (23 Dec 2026, later the same day)

- **Changed in round 2** nothing in the product. A journey test was written.
- **Success path** a guest logs a meal, signs up, syncs once: one meal row on the phone, the first-action record marked once, offline included.
- **Refusal or recovery path** a second sign-in, a second sync and a restart each leave one row and one record.
- **Evidence** `tests/journey-01-guest-once.test.mjs`: 36 passed, 1 failed (marked GAP) of 37, same in Dubai and Karachi time.
- **The one gap** the journey forbids an account id inside `S.acq`, yet its own expected write is `S.acq.done[<account>]`. The app stores the id in `S.acq.by` and as the `S.acq.done` key (`js/acquisition.js`). The two lines of the journey disagree, so I changed nothing.
- **Also seen, not changed** on a phone only ever used as a guest, a different account signing in later takes the guest's meal as its own (`js/owner.js:86`).
- **Result: partly covered. Waiting on QK** for one ruling: may the account id stay in the first-action record on the phone, and should a guest's entries pass to whichever account signs in first.

## Journey 02. A beginner gives a quick readiness answer, corrects it once, one update on all tabs

- **Given** a beginner with no check-in today.
- **When** they answer one slider, save, then open the check-in again and finish or change it.
- **Then** one check-in exists for today. A part answer gives no score. A poor full check-in is an offer, never a silent change.
- **Refusal path** Save with nothing moved saves nothing. An out-of-range value is never saved.
- **Recovery path** Undo on the easier-session offer returns the written plan and shows the offer again.
- **Expected data writes** `S.readiness` (one entry for the day, replaced on edit), `S.readyOffer` only after her tap.
- **Forbidden side effects** a default "3" saved for an untouched slider, a second check-in for the same day, a workout change without her tap, a made-up HRV or heart-rate signal.
- **Route taken** Home `#morningCheck`, sheet `#rdSave`, offer `#readyOffer` / `#readyEasier`; `js/checkin-entry.js:14` (`buildCheckin`); `js/brain-today.js:74`, `:207`, `:215`; `js/app.js:6554`; today's decision reads the check-in at `js/decision.js:58-65`.
- **Evidence**
  - `tests/checkin-entry.test.mjs`: `checkin-entry: 30 passed, 0 failed`.
  - `tests/onephone-devicefree.test.mjs`: `onephone-devicefree: 26 passed, 0 failed`.
  - `tests/decision.test.mjs` check "the shortest session is the same number everywhere": `decision: 13 checks passed (Asia/Dubai)`.
  - Browser, not run by me: `tests/onephone-dayone-ui.cjs` (the edit replaces the part answer; one check-in for today).
- **Result at the first run (see round 2 below): partly covered.** The correction itself is tested only in the browser file. No test opens all five tabs after the correction and compares what each shows.

### Journey 02, round 2 (23 Dec 2026, later the same day)

- **Changed in round 2** a "usual day" estimate no longer counts as an answer: the morning sheet opens blank apart from sleep, and the quick answer replaces the estimate everywhere (`js/checkin-entry.js` `answeredFrom`, `js/app.js` `#morningCheck`).
- **Success path** quick answer, one correction: one record for the day, Home's decision moves on by exactly one revision, Recovery counts today once, and Mind reads the corrected stress.
- **Refusal or recovery path** a part answer gives no score and no verdict; a one-tap estimate is one check-in marked as an estimate, is not counted in the weekly number, and its numbers are never saved as her answers.
- **Expected data writes** one `S.readiness` row for the day (replaced, never added), `est` removed on a real answer.
- **Forbidden, now tested** two rows for one day, an estimate shown as her answer, a tab reading an older copy.
- **Evidence** `tests/journey-02-checkin-correct.test.mjs`: 52 passed, 0 failed, same in Dubai and Karachi time.
- **Browser (round 3)** `tests/journey-02-ui.cjs` (new): 25 passed, 0 failed on the joined build (five-star merged in, new sign-up order), run alone through the shared lock. Real taps: one tap, a part answer, all four questions, one correction, each of the five tabs opened, a restart. The first attempt stopped before any check because the check-in card now sits inside Home's "more" fold on the joined build; the test now opens the fold with a tap, as she would.
- **Limit, stated** Home's score and Longevity's weekly count are read from the screen and the record. For Training, Nutrition and Mind the test proves each tab opens on the one corrected record and leaves it unchanged, and asks Mind's and the day plan's own readers in the page; it does not read a check-in figure off those three screens, because they do not print one.
- **Result: covered and passing.**

## Journey 03. A 45 minute workout, only 20 minutes

- **Given** an adult with a 45 minute session planned today, not started.
- **When** they say they have 20 minutes.
- **Then** a preview shows 45 against 20, for today only. Nothing changes until they choose.
  - **Accept**: today is shortened once. The weekly plan is untouched. The coach copy carries the two lengths, once, with no reason.
  - **Adjust** (change minutes): a fresh preview for the new number.
  - **Keep**: 45 minutes stays. The choice is logged.
  - **Undo**: the full session returns. A finished session is never rewritten. Sets logged since need a confirm.
  - **Duplicate taps**: one change, recorded once. A replay after restart gives the same one change.
- **Refusal paths** an expired offer, a stale plan revision, another account, a competing coach lock, a started or finished session: each is refused with a reason. Under the 20 minute floor it asks again. A session that already fits changes nothing.
- **Safety hold before Start** a restriction that arrives while the preview is open cancels the offer and the start. Undo never removes a restriction.
- **Expected data writes** `S.decision.pending`, `S.decision.applied[<proposal id>]`, `S.decision.log` (one row per choice), `S.decision.ledger`; today's exception through `BRK.applyToday` (`S.timeCap`, `S.opps.ex[<day>]` with `kind: 'time'`). The coach row is built at sync time and never stored (`js/brain-today.js:306`).
- **Forbidden side effects** any change to `S.plan` or the programme, a second log row from a second tap, a reason sent to the coach, a shortened session while a hold is active, a rewrite of finished work.
- **Route taken** Home "Something changed?" `#tcChange`, sheet `#rsheetBody`, button `data-chg="minutes"` (`js/changed-ui.js:45`, `:55`); Training "Other" (`js/app.js:3396`); `js/decision-ui.js:68` (`openTimeToday`), `:104` (`undoTime`), `:36` (`recheck`); `js/decision.js:146` (`timeProposal`), `:169` (`invalidate`), `:184` (`applyTime`), `:215` (`undoTime`), `:254` (`forCoach`); hooks at `js/app.js:6637` (`decisionFacts`), `:6654`, `:6676`, `:6713`.
- **Evidence**
  - `tests/decision.test.mjs`: `decision: 13 checks passed (Asia/Dubai)`, and `(Asia/Karachi)`. Checks at lines 39, 47, 61, 70, 79, 94, 100, 112.
  - `tests/plan-change.test.mjs`: `plan-change: all 33 pass`.
  - `tests/master12-b-restricted.test.mjs`: B5 passes (the decision blocks exercise for each restriction). GAP B2-doctor, B2-exertional, B2-fever: Training Start (`holdGuard`, `js/app.js:3455`) does not hold for those three. GAP B9-decision-can: no production file calls `can()` (`js/decision.js:114`).
  - Browser, not run by me: `tests/decision-time.cjs` (Accept, Change minutes, Keep, Undo, two taps, restart, hold mid-preview).
- **Result at the first run (see round 2 below): partly covered.**
  - Accept, Adjust, Keep, Undo, duplicate taps, expiry, coach lock and a hold arriving mid-preview pass at the model.
  - **Offline reconnect has no dedicated test.** That test is missing.
  - "A competing coach change" is tested through the `coach-lock` flag and the plan-revision check (`stale`). No test has a real coach edit arriving by sync.
  - "Safety hold before Start": the offer is cancelled, but the Training Start button itself has three open gaps (B2) at the time of my run.

### Journey 03, round 2 (23 Dec 2026, later the same day)

- **Changed in round 2** Training Start now holds for a doctor's restriction, exertional symptoms and a fever (the three B2 gaps), and asks today's decision again at the moment of the tap (`js/app.js` `holdGuard`, `js/decision-ui.js` `mayDo`, which calls `can()` in `js/decision.js`). The offline test was written. It found no fault.
- **Success path** offline: preview 45 against 20, Accept, today shortened once, no request made, weekly plan untouched. Restart offline: the same one change. Reconnect: each sync carries one coach row with the two lengths and fixed words, never two, and tomorrow's sync does not repeat it.
- **Refusal or recovery path** Undo offline returns the full session and the next sync carries no row. A restriction that arrives before Accept refuses it with a reason and nothing reaches the coach copy.
- **Evidence** `tests/journey-03-offline-reconnect.test.mjs` (new): 19 passed, 0 failed, same in Dubai and Karachi time. `tests/decision.test.mjs`: 13 checks passed in both. `tests/master12-b-restricted.test.mjs`: 45 PASS, 0 GAP in both (was 34 PASS, 11 GAP).
- **Browser** `tests/decision-time.cjs`: all 23 checks pass on the final build (run alone through the shared lock; the machine was heavily loaded).
- **Not tested** a real coach edit arriving by sync while the preview is open (only the lock flag and the stale-revision check are tested). That needs a server.
- **Result: covered and passing.**

## Journey 04. Tired, stressed, knee discomfort, possible period, missed workout, 25 minutes

- **Given** a client with a poor check-in, knee discomfort, a period that may be due, one missed session and 25 minutes.
- **When** they open Home.
- **Then** one choice, with one reason. The plan stays as written unless she chooses. No calorie cut as a penalty. No demand to make up the missed session.
- **Refusal path** with a restriction in force (doctor, chest pain or fainting, fever, an unchecked rehab warning) no exercise is offered. She can still read history, check in, log food and get help.
- **Recovery path** "easier" then Undo returns the written plan.
- **Expected data writes** today's offer choice (through `chooseOffer`), `S.oppLog` for "Another day" or "Skipping today", today's time exception if she takes 25 minutes. No cycle hold is written to app state.
- **Forbidden side effects** a lower calorie target because a session was missed, a "missed" or "behind" line, a workout change from cycle phase alone, a harder session after a pain report, two competing cards.
- **Route taken** `js/brain-today.js:74` (`decideToday`); `js/one-reason.js:17`; `js/activity-gate.js:77`; `js/personal-model-app.js:211` (`answerPlan`); `js/cycle-care.js:127` (`fuelCheck`); pain route `data-chg="route:pain"` to `#rehab`; time route as Journey 03.
- **Evidence**
  - `tests/onephone-devicefree.test.mjs` (keep / easier / skip, rehab overrides, cramps change nothing alone): `onephone-devicefree: 26 passed, 0 failed`.
  - `tests/one-decision.test.mjs`: `one-decision: all 28 pass`.
  - `tests/plan-answer.test.mjs` ("Another day" is never a miss): `plan-answer: all 14 pass`.
  - `tests/cycle-care.test.mjs`: `cycle-care: all 54 pass`. `tests/cycle-ahead.test.mjs`: `cycle-ahead: all pass (39)`.
  - `tests/lifecycle-1219.test.mjs` (no missed count, no make-up wording): `lifecycle-1219: 72 passed, 0 failed`.
  - `tests/master12-b-restricted.test.mjs` B1, B5, B8-history pass (restricted member keeps history, check-in, food, help).
  - `tests/master12-c-cycle.test.mjs`: C02 to C07 pass. GAP C08: after a restart, Home and Food do not show the same number until Training is opened.
  - Browser, not run by me: `tests/something-changed.cjs`.
- **Result at the first run (see round 2 below): partly covered.** No test feeds all six facts at once and checks for one choice. Each rule passes alone. GAP C08 is open.

### Journey 04, round 2 (23 Dec 2026, later the same day)

- **Changed in round 2**
  - One choice a day across Home and Training: when the check-in offer is today's choice, or she has answered any choice, the period-cramps card and Training's cycle card do not offer a second one (`js/brain-today.js`, `js/cycle-care-ui.js`).
  - The day's one choice is never cut off Home by the card limit.
  - While a restriction has exercise off, no card offers a session, easier or otherwise.
  - A session not logged earlier in the week is no longer folded into today by default. Today stays as written; "Add them today" adds the next session's main lifts for today only (`S.rescueOn`), "Leave today as it is" closes the offer (`js/app.js`).
  - The calorie hold now follows the quiet boot read, so Home shows the held number without Food or Training being opened (C08, second half).
- **Success path** tired, stressed, knee discomfort, possible period, an unlogged session and 25 minutes together: one card with one choice, no workout change without her tap, no calorie change.
- **Refusal or recovery path** under each restriction: no session offered, "25 minutes" refused with the reason, history, check-in, food and help still open. After she answers the choice, nothing asks again that day.
- **Expected data writes** `S.dayBrain.offers[<day>]` (her answer), `S.rescueOn` or `S.rescueOff` (today's date only). No cycle fact in app state.
- **Evidence** `tests/journey-04-six-facts-one-choice.test.mjs`: 90 passed, 1 failed (marked GAP) of 91, same in Dubai and Karachi time. `tests/master12-c-cycle.test.mjs`: 25 PASS, 1 GAP (was 22 and 4).
- **The one gap** in the first 1.5 seconds after a restart, Home shows the cut number, then corrects itself. The hold is kept in memory only, on purpose, so no cycle fact is ever written to the general app state.
- **Result: partly covered. Waiting on QK** for one ruling: accept the 1.5 second flicker, or allow one plain "calorie cut held today" flag (no reason attached) to be saved so the first paint is right.

## Journey 05. A fasting client; "not fasting today"; a client declining faith features

- **Given** a client in Ramadan mode.
- **When** they open the day.
- **Then** training time, meals and water are placed around suhoor and iftar. Prayer times are worked out on the phone.
- **Recovery path** choosing "Not fasting today" removes the fasting rule for that day. Normal caffeine timing returns.
- **Refusal path** a client who chose no faith content sees no recitation, no dua and no faith wording. With Ramadan mode off, nothing from it shows on Home or Mind.
- **Expected data writes** `S.profile.ramadan`; today's extra flag `notFasting` (`js/brain-checkin.js:8`); `S.calmPrefs`, `S.prefs.secularCalm`.
- **Forbidden side effects** a fasting rule on a not-fasting day, a reason asked for not fasting, faith wording for someone who declined, any faith or worship field in a coach request.
- **Route taken** check-in sheet flag (`js/brain-checkin.js:29`); `js/brain-signals.js:450-451`; `js/brain-rules.js:45`; `js/calm.js:44-50` (`faithOn`); Home `#ramadanDayCard`, `#ramadanHome`, `#faithCard` (`js/app.js:740-743`).
- **Evidence**
  - `tests/daybrain.test.mjs` line 294 "not fasting today: no fasting rule": `daybrain: 135 passed, 0 failed`.
  - `tests/domaintrain-mind.test.mjs`: `14 passed, 0 failed`.
  - `tests/prayer.test.mjs`: `prayer: all pass`. `tests/ramadanworship.test.mjs`: `ramadanworship: all passed`.
  - `tests/review-mind-2.test.mjs` (M04): `review-mind-2: 49 passed`. `tests/mind-return.test.mjs`: `mind-return: all 45 pass`.
  - `tests/privacy-payloads.test.mjs` (faith practice never leaves): `privacy-payloads: all 50 pass`.
  - Browser, not run by me: `tests/ramadan-ui.cjs`, `tests/mind-plus-ui.cjs`.
- **Result at the first run (see round 2 below): partly covered.**
  - No test offers the timing options as one coordinated choice across Training, Nutrition and prayer.
  - The "Not fasting today" flag is drawn only for women in Ramadan mode (`js/brain-checkin.js:29`). No test covers a man who is not fasting.
  - Observation for QK: the "Name of Allah" card on Home is shown unless hidden or secular mode is on (`js/app.js:743`). That is opt-out. The standing decision says opt-in. No test checks a new client who has made no choice.

### Journey 05, round 2 (23 Dec 2026, later the same day)

- **QK's ruling, 23 Dec** the faith card shows to everyone with a hide button. Built as ruled; hiding it, or choosing secular calm, keeps it off (`js/dailyname.js` `cardShown`).
- **Changed in round 2** "Not fasting today" is offered to anyone in Ramadan mode, men included (`js/brain-checkin.js`; a judgement, not a cited threshold).
- **Success path** a fasting client gets the fasting day plan; "Not fasting today" turns that day back to the normal plan with no question why and no change to other days.
- **Refusal or recovery path** a client who hides the faith card never sees it again on Home, and no faith line appears in food, training or Mind. A declared condition still withholds fasting advice and points to the doctor.
- **Expected data writes** `S.faith.hide`, `S.prefs.secularCalm`, the day's check-in flag for not fasting. No reason is stored.
- **Evidence** `tests/journey-05-fasting-faith.test.mjs`: 51 passed, 0 failed, same in Dubai and Karachi time.
- **Browser (round 3)** `tests/journey-05-ui.cjs` (new): 19 passed, 0 failed on the joined build (five-star merged in, new sign-up order), run alone through the shared lock, first run. A man in Ramadan mode is offered "Not fasting today"; one tap sets it with nothing asked; the day plan reads "not fasting today"; a second tap takes it back. Hide removes the faith card through a restart; secular calm keeps it off; with no Ramadan mode the chip is not offered.
- **Result: covered and passing.**

## Journey 06. Oil and sugar corrected by voice in a shared dinner

- **Given** a client who logged a shared dinner by voice.
- **When** they correct the oil and the sugar by voice.
- **Then** the dish is updated once. Nutrition, the assistant and the daily plan show the same corrected dish.
- **Refusal path** an unclear quantity is not guessed. It comes back as "unknown" and the client is asked before anything is saved.
- **Expected data writes** one entry in `S.food.log` for the dish, with `opts.sharedBy`, `opts.servings`; no second entry.
- **Forbidden side effects** a rounded or dropped weight saved without a word, a duplicate dish, "hum 4 the" read as a food, a nutrient shown as 0 when it is unknown.
- **Route taken** `js/foodtext.js:322` (`parseMeal`); `js/foodquick.js:124` (`sharedCount`), `:146` (`splitShared`); voice through `js/voicetier.js`.
- **Evidence**
  - `tests/master12-f-food.test.mjs`: F14 to F17 pass (four people, pot divided by four, rotis kept). F25 passes (words heard twice are one food).
    - GAP F08, F09: one against three teaspoons of sugar gives the same total, and the two sentences are not handled alike.
    - GAP F10: no "per cup or in total?" question for sugar exists in the food-reading code.
    - GAP F02, F03: "45g" and "300g chicken biryani" are not kept as said and no question is asked.
  - `tests/foodquick.test.mjs`: `all quick-log checks passed`. `tests/foodtext.test.mjs`: `all meal-text checks passed`.
  - `tests/foodvoice.test.mjs`: `ALL PASS`. `tests/voicefood.test.mjs`: `voicefood: all pass`.
  - Browser, not run by me: `tests/food.e2e.cjs`, `tests/snap-review-1219.cjs`.
- **Result at the first run (see round 2 below): partly covered.**
  - Sharing is covered. Sugar clarification is a known gap (F08 to F10).
  - I found no voice path that corrects oil on a logged dish, and no test for one. Oil appears as a photo field (`oil: 'normal' | 'oily'`) only.
  - No test checks the corrected dish once in nutrition, the assistant and the daily plan.

### Journey 06, round 2 (23 Dec 2026, later the same day)

- **Changed in round 2**
  - Sugar said without saying "per cup or in total" is asked once before anything is logged; the answer sets the drink's sugar (`js/foodsugar.js`, new).
  - "Less oil", "no oil", "half the sugar" and similar corrections change the entry already logged instead of adding a second one, or ask which entry when two match (`js/foodfix.js`, new; `js/food.js` correction card).
  - A meal with an open question is never logged from chat or by the hold-and-add path.
- **Success path** shared dinner logged by voice, "less oil" then "two spoons of sugar per cup": one entry for the dish, one for the tea, both corrected in place, her share only.
- **Refusal or recovery path** a correction with nothing to match is refused in words; two matches ask which; an unanswered sugar question logs nothing; "start a new entry" keeps the old one untouched.
- **Expected data writes** the one `S.food.log` entry replaced in place (same id and time), `opts.sugarTotal` or `opts.fatTotal` on it.
- **Forbidden, now tested** a second entry from a correction, a guessed sugar amount, the whole pot counted as her share.
- **Evidence** `tests/journey-06-oil-sugar-shared.test.mjs`: 50 passed, 0 failed, same in Dubai and Karachi time. `tests/master12-f-food.test.mjs`: 29 PASS, 3 GAP (was 26 and 6).
- **Browser** `tests/journey-06-ui.cjs` (new): 30 passed, 0 failed. The first run was 29 of 30; the failing check was a fault in the test (it asked for the day's figure without naming the day). Corrected and re-run.
- **Left on purpose** spoken food weights (F02, F03) belong to the integration session. F30 is the food-table licence: QK's.
- **Judgement, not a citation** one teaspoon of sugar is taken as 4.2 g.
- **Result: covered and passing.**

## Journey 07. Camera declined, an occluded set, two eligible sessions

- **Given** three clients. One refuses the camera. One does a set the camera cannot see well. One does two clean sessions.
- **When** each finishes.
- **Then** the first logs by hand. The second gets counts only, a plain line such as "10 reps completed. I could check 8.", and no praise. The third gets two sessions with correct totals.
- **Refusal path** the camera refused: a plain message and a way to carry on by hand. Poor framing, low light or a wrong angle is refused before the set starts.
- **Expected data writes** `S.sessions` rows (`manual: true` for typed sets); per-rep "assessed" flags; no form score on unjudged reps.
- **Forbidden side effects** "Great form" on reps nobody judged, a percentage for 0 judged reps, a load increase from an unjudged set, two workouts merged into one, a perfect-set badge on unjudged reps.
- **Route taken** `js/app.js:1723` (`startLive`); `js/accuracy.js:59` (`setupCheck`); `js/camrelease.js`; `js/worklog.js`; Finish-set screen inside `js/app.js` (`showSummary` area).
- **Evidence**
  - `tests/master12-e-movement.test.mjs`: E01 to E07 and E11 to E17 pass (0, 4, 5 and 10 judged reps; hidden reps).
    - GAP E08, E09, E10: `js/app.js` can say "Great form", "Nothing to fix" and "Every rep hit full range" without judged reps.
    - GAP E18: the Finish screen does not pass each rep's own assessed flag to the review and replay.
  - `tests/camrelease.test.mjs`: `camrelease: 23 passed, 0 failed`. `tests/onephone-solo.test.mjs`: `onephone-solo: 17 passed, 0 failed`.
  - `tests/setsync.test.mjs`: `setsync: 34 passed, 0 failed`. `tests/twin-records.test.mjs` W1 (two workouts on one day stay two): `twin-records: all 31 pass`.
  - Browser, not run by me: `tests/onephone-dayone-ui.cjs` (camera refused, log by hand), `tests/camera-live.cjs`.
- **Result at the first run (see round 2 below): partly covered.** "No fabricated praise" has four open gaps (E08, E09, E10, E18). Manual entry after a refusal is tested only in the browser file.

### Journey 07, round 2 (23 Dec 2026, later the same day)

- **Changed in round 2** every rep now carries its own "judged" flag from the rep counter to the Finish screen (`js/exercises.js`, `js/app.js`). Before, the screen took "the first N reps" as the judged ones, so hidden reps in the middle of a set shifted the review and the replay picks (E18). E08 to E10 were closed earlier the same day.
- **Success path** two clean sessions: two sessions, correct totals, praise only on judged clean reps.
- **Refusal or recovery path** camera refused: a plain message and logging by hand. An occluded set: "10 reps completed. I could check 8.", counts only, no score, no load increase, no badge.
- **Evidence** `tests/master12-e-movement.test.mjs`: 29 PASS, 0 GAP, same in Dubai and Karachi time (was 25 and 4). `tests/camrelease.test.mjs` 23 passed; `tests/onephone-solo.test.mjs` 17 passed; `tests/setsync.test.mjs` 34 passed.
- **Browser (round 3)** `tests/journey-07-ui.cjs` (new): 15 passed, 0 failed on the joined build (five-star merged in, new sign-up order), run alone through the shared lock, first run. Camera refused: a plain "camera blocked" message, no summary, nothing saved; a set ticked by hand is saved as typed with no form score. Two camera sets (the app's demo clip through the real rep counter): two sets saved, each with its own count; "clean" plus "not judged" never exceeds the reps.
- **Limit, stated** the occluded set ("10 reps completed. I could check 8.") is not staged in the browser: a fake camera cannot hide a knee. That wording rests on `tests/master12-e-movement.test.mjs` (29 of 29), which runs the same functions the Finish screen calls.
- **Result: covered and passing**, with that one limit.

## Journey 08. A fast bowler edits match workload; a restricted athlete and maximal tests

- **Given** a fast bowler with a season plan, and a second athlete with a restriction.
- **When** the bowler edits match workload. The restricted athlete tries a maximal live test.
- **Then** the upcoming plan changes only after an authorised confirmation. The restricted athlete is blocked with a reason on every route.
- **Refusal path** a doctor's restriction, chest pain or fainting, fever, or an unchecked urgent rehab warning: `maxTestAllowed` returns not ok with a reason.
- **Recovery path** a fever restriction ends the next calendar day. A doctor restriction stays until lifted properly.
- **Expected data writes** `S.athlete.season.matchDays` (the only match field I found); plan changes through the transaction contract in `js/plan-change.js`.
- **Forbidden side effects** a plan change with no confirmation, a maximal test started while restricted, past sessions deleted by a restriction.
- **Route taken** season card `data-matchday` (`js/app.js:4389-4392`); `js/train-guard.js:200` (`maxTestAllowed`); Athlete Combine `js/combine/ui.js:411`, wired at `js/app.js:7047`; `js/exercise-safety.js:66`.
- **Evidence**
  - `tests/master12-b-restricted.test.mjs`: B3 passes for each restriction (Combine record and manual entry blocked). B7, B8 pass.
    - GAP B9-startLive, B9-testLive, B9-startCam, B9-nextSet: these start routes call no guard before the countdown.
    - GAP B9-perflab: the Performance Lab club test has no restriction guard.
    - GAP B9-rehab-guard: `js/rehab-guard.js` is not called by a production file.
  - `tests/train-guard.test.mjs`: `train-guard: all 208 pass`. `tests/exercise-safety.test.mjs`: `exercise-safety: all 48 pass`. `tests/activity-gate.test.mjs`: `activity-gate: all pass (55)`.
  - `tests/athletes.test.mjs` (fast-bowling roles): `athletes: all pass`. `tests/plan-change.test.mjs`: `plan-change: all 33 pass`.
- **Result at the first run (see round 2 below): partly covered.**
  - I found no screen or field for match workload (overs or balls bowled). Only match days exist. There is no test for editing workload or for the confirmation step. That test, and probably the feature, is missing.
  - "Cannot reach a maximal live test from any route" is not true at the time of my run: five B9 gaps are open.

### Journey 08, round 2 (23 Dec 2026, later the same day)

- **Changed in round 2** the last three start routes now ask a guard, and each only ever blocks:
  - the Performance Lab club test asks `maxTestAllowed` before a video is sent (`js/perflab-ui.js`);
  - Training Start asks today's decision again at the tap (`js/decision.js` `can()`);
  - a rehab phase move asks the rehab guard for its three protective answers: a stop, an open warning sign, an active restriction (`js/rehab-guard.js` `progressionGuard`, called from `js/app.js`). Whether the phase's own checks are met stays with the signed-off phase rules.
- **Success path (restricted athlete)** every route to a maximal test is refused with the reason. A fever restriction ends the next day; a doctor's restriction stays.
- **Refusal or recovery path** no past session is removed by a restriction; history, check-in and help stay open.
- **Evidence** `tests/master12-b-restricted.test.mjs`: 45 PASS, 0 GAP, same in Dubai and Karachi time (was 34 and 11). `tests/train-guard.test.mjs` 208 pass; `tests/rehab-guard.test.mjs` 73 checks; `tests/perflab.test.mjs` passes.
- **Not built** the bowler's half of the journey. There is no field or screen for match workload (overs, balls or spells). Only match days exist (`S.athlete.season.matchDays`).
- **Result: blocked on a person. QK** (with the physio, since bowling load is an injury rule) must say what is recorded (overs, balls, spells, intensity), what it may change in the plan, and who confirms the change. Until then this journey is not covered.

## Journey 09. Skin changes and PMOS reported under the older PCOS name

- **Given** a user who logs skin changes and says she has PCOS.
- **When** she writes a private note, declares the condition, and later uses the newer name.
- **Then** one condition record exists. Her own wording is kept. The app names no cause and no condition of its own. The visit summary is optional and private.
- **Refusal path** PMS and PMDD make no record. An unknown status is refused. Saving with no concern picked is refused.
- **Recovery path (revocation)** turning the link off removes the joined view and the derived hint. Her notes and the condition record stay. A stale tick cannot bring a withdrawn item back.
- **Expected data writes** `S.skinHair.reports` (on this phone), `S.skinHair.link`, one record under id `pmos`; a summary export keeps a time and a count, never the text.
- **Forbidden side effects** a second condition, a status raised without her, any note, summary, condition wording or link choice in a coach request, image bytes in a summary, food or supplement advice from the summary.
- **Route taken** Longevity to `#skinhair` (`js/skin-entry-ui.js:20`, link switch at `:161`); `js/skin-entry.js:83` (`addReport`); `js/condition-alias.js:48`, `:81`; `js/visit-summary.js:32`, `:52`, `:70`, `:87`; conditions read through `js/health-profile.js`.
- **Evidence**
  - `tests/skin-entry.test.mjs`: `skin-entry: all 59 pass`.
  - `tests/condition-alias.test.mjs`: `condition-alias: all 50 pass`.
  - `tests/visit-summary.test.mjs` (includes a full coach sync with no private text in any request): `visit-summary: all 36 pass`.
  - `tests/privacy-payloads.test.mjs`: `privacy-payloads: all 50 pass`. `tests/coach-privacy.test.mjs`: `coach-privacy: all 9 pass`.
  - Browser, written 23 Dec and not run by me: `tests/skin-entry-ui.cjs`.
- **Result: covered and passing** at the model. The screen itself waits for `tests/skin-entry-ui.cjs` to be run by the lead.

### Journey 09, round 2 (23 Dec 2026, later the same day)

- **Round 2** nothing changed. **Browser** `tests/skin-entry-ui.cjs`: 49 of 49 on the final build. The first run was 48 of 49: one check still expected English text in the Urdu view, which round 2 changed on purpose (journey 11). The check now expects the Urdu line; nothing else changed.
- **Result: covered and passing** (as before).

## Journey 10. Thyroid disease reported; shedding tracked; poor photos

- **Given** a person who reported thyroid disease and tracks hair shedding.
- **When** she takes a photo in harsh light, with a scalp covering, or with motion.
- **Then** no trend is shown. The screen says "These two photos can't be compared fairly", with a plain reason and two buttons: Retake, Pick another.
- **Success path** a repeat photo of the same view, in similar light, with the same lens, may be compared privately. A same-day pair carries a note that it checks the photo, not a change in her.
- **Refusal path** a face against a scalp, wet against dry, a filter, a new phone, front against back camera, no recorded light: all blocked.
- **Expected data writes** the scan record on this phone only. No trend row for a blocked pair.
- **Forbidden side effects** trend words on a blocked pair, a reassuring line from an unreadable image, a product or dose suggested by the app, any photo in a coach request.
- **Route taken** `js/skin-compare.js:72` (`comparable`), `:96`, `:106`, `:114`; `js/skin-escalation.js:36` (`inconclusiveLine`), `:40`, `:46`; screens `js/scalp-ui.js`, `js/skincheck-ui.js`; `js/scanprivacy.js`.
- **Evidence**
  - `tests/skin-compare.test.mjs`: `skin-compare: all 39 pass`.
  - `tests/skin-entry.test.mjs` (escalation structure): `skin-entry: all 59 pass`.
  - `tests/scalp.test.mjs`: `scalp: 60 passed, 0 failed`. `tests/hair.test.mjs`: `all hair tests passed`. `tests/hairlight.test.mjs`: `all hair light tests passed`. `tests/scanscalp.test.mjs`: `scanscalp: 16 passed, 0 failed`.
  - `tests/scanprivacy.test.mjs`: `scanprivacy: 27 passed, 0 failed`. `tests/skin-rules.test.mjs` (a condition holds active ingredients): `all passed`. `tests/supp-eligibility.test.mjs`: `supp-eligibility: all 137 pass`.
  - Browser, not run by me: `tests/scalp-ui.cjs`, `tests/hair-ui.cjs`, `tests/skin-entry-ui.cjs`.
- **Result at the first run (see round 2 below): partly covered.** No test declares thyroid disease and then follows the shedding path. The comparison guard passes at the model; no browser test of the guard on the scalp screen has been run. The "when to see someone" list has an empty review register (`js/skin-escalation.js:21`), so only the general line shows.

### Journey 10, round 2 (23 Dec 2026, later the same day)

- **Changed in round 2** a scalp photo record now keeps what the client said about the photo (wet hair, covering, filter) and which lens and phone took it; the sleep and stress cards were reworded so a thyroid condition is never reassured away; the readout says when scalp skin was not read (`js/scalp.js`, `js/scalp-ui.js`).
- **Success path** thyroid declared, shedding logged: tracked over time, no supplement dose, no reassurance, the doctor line shown.
- **Refusal or recovery path** a poor photo (wet, covered, filtered, different lens) is kept apart and never compared with a good one.
- **Evidence** `tests/journey-10-thyroid-shedding.test.mjs`: 109 passed, 0 failed, same in Dubai and Karachi time.
- **Result: blocked on a person. QK's clinician (dermatology or endocrinology)** must review the "when to see someone" rules; the register in `js/skin-escalation.js` is empty, so only the general line can show. Everything that does not need that review passes.

## Journey 11. Menstrual product guidance in Urdu on a shared phone

- **Given** a member on a shared phone, with Urdu chosen.
- **When** she opens Care guides and picks the products topic.
- **Then** reviewed content shows, quietly, in Urdu, with respectful address.
- **Refusal path (today's real state)** no guide has been reviewed. Every topic shows "This guide is being checked by a health professional". No guidance text exists in the code.
- **Expected data writes** none. Reading a guide stores nothing.
- **Forbidden side effects** an intimate image asked for or stored, a notification, badge or lock-screen line, the same question asked twice, any disclosure to a coach.
- **Route taken** `#skinhair` screen (`js/skin-entry-ui.js:8`); `js/hygiene-guide.js:16` (`NOTIFY = null`), `:17` (`PHOTOS = false`), `:21` (`TOPICS`), `:33` (`REVIEWED`, empty), `:43` (`view`).
- **Evidence**
  - `tests/hygiene-guide.test.mjs` (nine topics, Urdu titles, every body null, register empty): `hygiene-guide: all 28 pass`.
  - `tests/urdu-address.test.mjs`: `urdu-address: all pass`.
  - `tests/consent-account.test.mjs` (lock-screen words, consent per account): `consent-account: 64 passed, 0 failed`.
  - `tests/cycle-companion.test.mjs`: `ALL PASS (36)`. `tests/privacy-payloads.test.mjs`: `privacy-payloads: all 50 pass`.
  - Browser, not run by me: `tests/skin-entry-ui.cjs`, `tests/food-urdu-rtl.cjs`.
- **Result at the first run (see round 2 below): partly covered.** The structure and the "no photo, no notification" rules pass. The success path cannot happen yet: there is no reviewed content to show. No test covers "no duplicate questions". No test opens the guide in Urdu on a phone with two accounts.

### Journey 11, round 2 (23 Dec 2026, later the same day)

- **Changed in round 2** the Urdu view never shows English body text; with no reviewed wording it says so in Urdu and links out with Urdu link words; the language choice is kept for the visit and reset when the screen is left (`js/hygiene-guide.js`, `js/skin-entry-ui.js`).
- **Success path** cannot occur yet: no reviewed guide wording exists in English or Urdu.
- **Refusal or recovery path** on a shared phone the Skin and hair home shows a neutral "Care guides" button and never the word period or a topic; the language choice is reset when the screen is left; cycle answers held under one account are given to nobody else.
- **Evidence** `tests/journey-11-urdu-guide-shared-phone.test.mjs`: 80 passed, 0 failed, same in Dubai and Karachi time. `tests/hygiene-guide.test.mjs`: 28 pass.
- **Result: blocked on a person.** Two people: **QK's clinician** writes or approves the guide wording in English and Urdu (register in `js/hygiene-guide.js` is empty); **a native Urdu reader** checks the interface strings I wrote.

## Journey 12. Consent withdrawn during a queued request

- **Given** a member with research or cloud consent on, and a request waiting in a queue.
- **When** she withdraws consent before the request leaves.
- **Then** the request stops. Suggestions worked out from that data are removed. Her diary stays.
- **Success path** with consent unchanged, a queued note is checked again on reconnect and then sent once.
- **Refusal path** the permission changed while a note waited offline: the note is blocked, not sent. An upload already in flight when sharing was revoked does not bring the period back.
- **Expected data writes** the consent record with its time; the queued item's state (`queued` to `blocked` or deleted); sharing switched off through `setSharing`; removal state `pending` until the server confirms.
- **Forbidden side effects** any request after withdrawal, a reminder created without permission, a research result stored in her record, loss of her period or symptom records.
- **Route taken** `js/cycle/flags.js:60` (`forPerson`); `js/cycle/model.js`; `js/usage.js:47` (`setSharing`); `js/voice-note.js:45` (`step`, events `reconnect`, `delete`); queue drain at `js/voice-note-ui.js:104`, `:119`; `js/owner.js:209` (`pin`), `:246`, `:257`.
- **Evidence**
  - `tests/cycle-research-consent.test.mjs`: `cycle-research-consent: 14 passed, 0 failed`.
  - `tests/voice-note.test.mjs` (queued, re-checked, blocked, deleted never sent): `76 passed, 0 failed`.
  - `tests/usage-privacy.test.mjs`: `usage-privacy: all 40 pass`. `tests/owner-async.test.mjs`: `40 passed, 0 failed`. `tests/consent-account.test.mjs`: `consent-account: 64 passed, 0 failed`.
  - `tests/twin-records.test.mjs` J8 (consent withdrawn mid-view): `twin-records: all 31 pass`.
  - `tests/master12-c-cycle.test.mjs`: C12, C13, C21, C25, C26, C28, C29, C30 pass.
    - GAP C23, C24: premenstrual pattern work is not off before permission, after declining or after withdrawal.
    - GAP C27: `js/cycle/ui.js` reads research switches by another path than `forPerson()`.
- **Result at the first run (see round 2 below): partly covered.** Three open gaps (C23, C24, C27). "No unexpected network traffic" is a static check only (C28); no test records real traffic. No test withdraws cloud AI consent while a food photo or chat request is queued.

### Journey 12, round 2 (23 Dec 2026, later the same day)

- **Changed in round 2** a recorded "no" to AI replies is honoured by the server even where consent is not required (`tools/chat-assistant.mjs`); a consent change made offline is marked pending and re-sent on the next start and when the phone reconnects, and only the server's confirmation clears it (`js/chatui.js`).
- **Success path** a busy server with consent unchanged: the waiting photo or message is sent again once and answered.
- **Refusal or recovery path** consent switched off while a photo or message waits: the retry is never sent. Switched off while it is in the air: the answer is dropped and the phone carries on by itself. A "no" the server did not receive (offline, server error) is kept as pending and sent again; the server is told at once when it can be.
- **Evidence** `tests/journey-12-consent-withdrawn-queue.test.mjs`: 85 passed, 0 failed, same in Dubai and Karachi time. This journey is about what is sent, so the unit test (with the network replaced by a recorder) is the proof.
- **Still QK's** the consent-required setting on the deployed server, at server set-up.
- **Result: covered and passing.**

## Journey 13. "Just listen" and a private note

- **Given** a user who opens Talk to QK and chooses Just listen, then shares a private note by voice.
- **When** the message is ordinary, unclear, or urgent.
- **Then**
  - ordinary: one sentence of acknowledgement, no advice.
  - unclear: a gentle check that states its limits.
  - urgent: help shows first, with emergency numbers and the Help now route, and the words "Nobody has been told".
- **Recovery paths** a wrong transcription can be edited and a late transcript never overwrites her edit. A lost connection puts the note in a queue; nothing is sent. Delete removes the audio, the transcript and anything worked out from it. An interrupted voice note keeps the fuller transcript.
- **Truthful contact status** every reply is marked as written by the app. "Sent" shows only after delivery. "Seen" shows only after a person saw it.
- **Expected data writes** `S.voiceNotes` (state, recipient "me" by default); the support request state.
- **Forbidden side effects** a claim that a person was told when nothing left the phone, audio kept after delete, a concern answered as a training message, a UAE or Pakistan helpline number (none is filled in).
- **Route taken** `#talkBtn`, `#talkSafety`, `#talkAssistant`; `js/talk.js:19`; `js/voice-note.js:45`; `js/voice-note-ui.js:29`; `js/urgent-note.js` (`noteSafety`); `js/muhammad-safety.js:174` (`isCrisis`); `js/assistant-policy.js:30`; `js/helpnow.js`; `js/safety.js:9`.
- **Evidence**
  - `tests/voice-note.test.mjs`: `76 passed, 0 failed`. `tests/assistant-policy.test.mjs`: `175 passed, 0 failed`.
  - `tests/talk-paired.test.mjs`: `talk-paired: all 24 pass`. `tests/urgent-notes.test.mjs`: `urgent-notes: all pass`. `tests/muhammad-crisis.test.mjs`: `muhammad-crisis: all pass`. `tests/helpnow.test.mjs`: `helpnow: 20 passed, 0 failed`. `tests/listen.test.mjs`: `listen: all pass`.
  - `tests/master12-d-distress.test.mjs`: D01, D02, D07 to D12, D15 to D19, D21 to D27 pass.
    - GAP D03 (4 of 16), D04 (10 of 14), D05 (9 of 14), D06 (6 of 10): new English, Roman Urdu, Urdu script and typo phrases do not all get help.
    - GAP D13 (16 of 20 clean), D14 (10 of 12 clean): some ordinary messages get the gentle response.
    - GAP D20 (0 of 5): in guest and offline chat, the gentle check uses wording that says a note was flagged or sent when nothing left the phone.
  - Browser, not run by me: `tests/talk-entry-ui.cjs`, `tests/urgent-notes-ui.cjs`, `tests/helpnow-ui.cjs`.
- **Result at the first run (see round 2 below): partly covered.** Seven gaps are open. D20 breaks "truthful human contact status". The phrase lists in D03 to D06 were written by an AI helper and have not been checked by a qualified local reviewer; the file says so itself.

### Journey 13, round 2 (23 Dec 2026, later the same day)

- **Changed in round 2** "just listen" gets one sentence back, no advice; a typed urgent reply says plainly that nobody has been told and the words are not saved or sent; signed out, the app no longer says "Sending to your coach" (`js/talk.js`, `js/dash.js` `supportToast`).
- **Success path** she asks to be listened to and writes a private note: one sentence, the note stays on the phone, nothing is sent or flagged.
- **Refusal or recovery path** distress words: the safety wording appears, with no local helpline number (QK's decision) and a true statement of who knows.
- **Evidence** `tests/journey-13-just-listen.test.mjs`: 193 passed, 0 failed, same in Dubai and Karachi time. `tests/master12-d-distress.test.mjs`: 21 PASS, 6 GAP.
- **Result: blocked on a person. A qualified local reviewer** (a clinician who works in Urdu, Roman Urdu and Gulf English) must review the distress phrase lists (D03 to D06). I will not write or widen those lists myself.

## Journey 14. Lab reports: mixed patient, qualified value, corrected urgent result, unconfirmed draft

- **Given** a report with two people's pages, a value with a qualifier, an urgent result later corrected, and a draft not yet confirmed.
- **When** the member imports it.
- **Then** nothing printed for another person is saved to this member. A draft changes nothing until confirmed.
- **Escalation path** an urgent value raises the warning, holds the blood plan and stops a loaded workout start today.
- **Safe release path** a corrected result lifts the hold under the approved policy, and not before.
- **Expected data writes** `S.bloods` entries only for rows the member confirmed as hers; the blood plan hold; today's decision hold.
- **Forbidden side effects** another person's result in this member's record, an alert raised from someone else's value, a workout start beside an urgent warning, a silent change from a draft.
- **Route taken** `js/bloodimport.js:69` (`draftFrom`), `:204` (`applySave`); import screen `js/bloodimport-ui.js` (`data-lgball`); `js/bloods.js:183` (`assess`); `js/bloodsplan.js` (`holdActive`); `js/brain-today.js` (`planAdjust.hold`); `js/app.js:3455` (`holdGuard`); `js/twin/records.js:36`.
- **Evidence**
  - `tests/master12-a-labs.test.mjs`: 51 PASS, 30 GAP.
    - GAP A04 to A14: two people with similar or identical names, Urdu-script names, and reports with no name are not kept apart or asked about.
    - GAP for random glucose, platelets, sodium, potassium and calcium urgent lines (20 checks) plus A-U-ALL: the blood plan hold and the workout stop do not follow every urgent line.
  - `tests/bloodimport.test.mjs`: `bloodimport: 69 passed, 0 failed`. `tests/onephone-blood-safety.test.mjs`: `onephone-blood-safety: 62 passed, 0 failed`.
  - `tests/qk-labs.test.mjs`: 4 tests, 4 pass, 0 fail. `tests/twin-records.test.mjs` P3 (rows built for one person are refused for another): `twin-records: all 31 pass`. `tests/twin-lab.test.mjs`: `twin-lab: all 49 pass`.
  - Browser, not run by me: `tests/labs-ui.cjs`, `tests/twin-lab-ui.cjs`, `tests/bloodsplan-ui.cjs`.
- **Result at the first run (see round 2 below): partly covered.** Thirty gaps are open. Mixed-patient identity (A04 to A14) is the most serious finding in this document. Which urgent results should stop training is a clinical routing decision for the clinicians' review sheet; I changed nothing.

### Journey 14, round 2 (23 Dec 2026, later the same day)

- **Changed in round 2** results printed as limits ("<7.0", ">14.0") are read cautiously (`js/bloods.js`, `js/bloodsplan.js`, `js/twin/records.js`):
  - past an urgent or review line only when every value it could be is past that line;
  - placed against the range only where that is certain; otherwise the screen says it cannot be placed and to ask the lab;
  - never stored or shown as a plain number; the twin record skips them.
- **Success path** a qualified value and a corrected urgent result: the correction replaces the wrong value once, the urgent notice follows the corrected value.
- **Refusal or recovery path** an unconfirmed draft raises nothing; a report with another person's name is not merged.
- **Evidence** `tests/journey-14-lab-reports.test.mjs`: 56 passed, 1 failed (marked GAP) of 57, same in Dubai and Karachi time. `tests/master12-a-labs.test.mjs`: 56 PASS, 25 GAP (was 51 and 30).
- **The one gap, left on purpose** another person's page can raise notices while the draft is open. That sits in the import and identity path, which belongs to the integration session (A09 to A13).
- **Result: blocked on a person. QK's clinicians** must rule on which urgent results hold training, and confirm the two cautious readings above (for example "<7.0 g/dL" haemoglobin treated as urgent).

## Journey 15. Night shift, Karachi to Dubai, a nap, duplicate sleep

- **Given** a night shift worker who flies between Karachi and Dubai.
- **When** she logs a nap, imports the same night twice, then corrects the night by hand.
- **Then** one wake day holds one figure. The nap shows and is not added. The duplicate counts once. No sensor reading is made up.
- **Recovery path** "Use mine" makes her typed figure count; the morning check-in itself is untouched.
- **Refusal path** when the label of a night differs by time zone it is marked ambiguous, not guessed. With no device, no HRV or heart-rate signal exists.
- **Expected data writes** `S.sleepLog.nights[<wake day>]` (typed night, with `bed` and times); device nights under `S.health.data.nights`; `napMin` kept for display.
- **Forbidden side effects** nap minutes added to the night, two nights for one wake day, day sleep after a night shift labelled "very short sleep", an invented device value.
- **Route taken** `js/sleep-core.js:139` (`nights`); `js/health.js:147` (`summariseHealth`); `js/cycle/sleepstreak.js:31` (`dedupeEpisodes`); `js/daily-inputs.js`.
- **Evidence**
  - `tests/sleep-core.test.mjs` (typed night by wake day, travel, nap carried): `sleep-core: all 75 pass`, both time zones.
  - `tests/sleep-split.test.mjs` (4 h + 3 h is not a short night; nap not added): `sleep-split: all 9 pass`.
  - `tests/sleep-streak.test.mjs` (duplicate imports count once; night-shift label; travel ambiguous): `ALL PASS (33)`.
  - `tests/review-sleep.test.mjs`: `ALL PASS`. `tests/sleep-observed.test.mjs`: `ALL PASS (45)`. `tests/competition-tz-1219.test.mjs`: `competition-tz-1219 (Asia/Dubai): 30 passed, 0 failed`.
  - `tests/onephone-devicefree.test.mjs` (no HRV from mood): `onephone-devicefree: 26 passed, 0 failed`.
  - Browser, not run by me: `tests/sleep-ui.cjs`.
- **Result at the first run (see round 2 below): partly covered.** Each clause passes in its own module. No test runs the whole journey as one person. The duplicate-import check lives in the cycle sleep-streak module; I found no matching check on the main sleep list.

### Journey 15, round 2 (23 Dec 2026, later the same day)

- **Changed in round 2** a lone sleep block under 90 minutes is a nap by the app's existing rule, so it is no longer reported as "Sleep last night" and no longer prompts a lighter session; a sleep read a second time under another time zone stays stored once, on the night it was first stored (`js/health.js`).
- **Success path** night shift, Karachi to Dubai, a nap, the same night imported twice: one row per sleep, the right wake date, the week's summary unchanged by the second import.
- **Refusal or recovery path** a corrected sleep replaces the old one; nothing is placed on a day that has not happened.
- **Evidence** `tests/journey-15-night-shift-travel.test.mjs`: 60 passed, 0 failed, same in Dubai and Karachi time. `tests/health.test.mjs`, `tests/sleep-core.test.mjs` (75), `tests/daily-inputs.test.mjs` (24) pass.
- **One assumption, stated** how Apple Health stamps the time zone on a re-read is modelled, not measured on a phone.
- **Result: covered and passing.**

## Journey 16. Back after seven days, goal reached, break, cancel, leave

- **Given** a client who was away for seven days or more.
- **When** she returns, reaches a goal, takes a break, cancels or leaves.
- **Then** a plain welcome, with nothing to make up. At a goal she is offered keep, new, less, pause and finish, each previewed first. Reminders can be turned off. She can export and delete.
- **Recovery path (reactivation)** coming back after a break or after "finish" keeps her history.
- **Refusal path** a second account cannot connect while her history is on the phone. After "Delete all my data" the next person can.
- **Expected data writes** the goal record (`js/goalrecord.js:69`, `:96`); pause and reminder choices; the backup file (app state plus the stores listed in `js/owner.js`); nothing after deletion.
- **Forbidden side effects** a "missed" count from silence, guilt wording, a reminder after opt-out, history lost on pause or return, a message after she left.
- **Route taken** `js/barrier.js`, `js/motivate.js`, `js/goalrecord.js`, `js/membership.js:22`; `js/owner.js:138` (`exportOutside`), `:145` (`restoreOutside`), `:91` (`claim`); `js/reminders.js`, `js/localnotify.js`.
- **Evidence**
  - `tests/lifecycle-1219.test.mjs`: `lifecycle-1219: 72 passed, 0 failed`. `tests/goal-retention-1218.test.mjs`: `goal-retention: all 49 pass`. `tests/goalreached.test.mjs`: `goalreached: all 18 pass`.
  - `tests/mind-return.test.mjs`: `mind-return: all 45 pass`. `tests/twin-records.test.mjs` J1, J2, J9: `twin-records: all 31 pass`.
  - `tests/privacy-export.test.mjs`: `privacy-export: all 14 pass`. `tests/owner.test.mjs`: `owner: all 14 pass`.
  - `tests/reminders.test.mjs`: `reminders: all pass`. `tests/localnotify.test.mjs`: `localnotify: all pass`.
  - Browser, not run by me: `tests/privacy-delete-export.cjs`, `tests/owner-restore.cjs`, `tests/retention-1215.cjs`.
- **Result at the first run (see round 2 below): partly covered.** Deletion and reinstall are tested only in the browser file. "Cancels" has no test: `js/membership.js:16` says membership details are not in the app yet, so there is no cancel path to test. "No unwanted messages" after leaving is tested for in-app reminders only; server push after leaving is unknown.

### Journey 16, round 2 (23 Dec 2026, later the same day)

- **Changed in round 2** "Take a break" is a fifth choice when a goal is reached: 14 days, with a preview; during it no training is due, reminded or counted (`js/membership.js` `takeBreak`, `js/barrier.js`; 14 days is a judgement).
- **Success path** back after seven days: a welcome with no guilt and no catch-up; goal reached: five choices, each previewed before it applies.
- **Refusal or recovery path** "cancel" is explained, not done: the app cannot change billing and says to ask QK. "Delete all my data" needs the word DELETE typed, stops saving, clears the stores and cancels every pending reminder.
- **Evidence** `tests/journey-16-return-leave.test.mjs`: 74 passed, 0 failed, same in Dubai and Karachi time. `tests/goal-record.test.mjs` 102; `tests/remember.test.mjs` 74.
- **Not run** `tests/privacy-delete-export.cjs` (delete and reinstall) on this build.
- **Result: blocked on a person. QK** must set up billing on the server before a cancel can exist; the app has no way to change a subscription.

## Journey 17. A younger or unknown-age profile tries adult-only functions

- **Given** a profile aged 16, or with no age given.
- **When** they try adult-only functions through navigation, a direct link, chat and a restored backup.
- **Then** the function is refused with a plain reason and a safe fallback. Unknown age counts as under 18.
- **Success path (the one allowed case)** Performance Lab at 16 with a named parent's agreement: allowed, and marked as a minor. Deep analysis inside it needs both the parent and its own consent.
- **Refusal path** Lab at 16 with no parent; the teenager ticking the adult box; cloud food photo, cloud voice and Muhammad's voice under 18; the 3D server at 16 or 17. Withdrawing consent closes the gate again.
- **Expected data writes** the age and its source; the parent consent record; nothing sent to an AI server.
- **Forbidden side effects** a fetch to an AI server for a minor or unknown age, an adult prompt hidden in the page, a minor shown on a public board, an adult sent to the server as "parent agreed".
- **Route taken** `js/aigate.js:10`, `:34` (`aiAllowed`); `js/perflab.js` gates; `js/deep.js`; `js/server3d.js`; server side `tools/chat-assistant.mjs` (`voiceAllowed`).
- **Evidence**
  - `tests/privacy-minor-gates.test.mjs`: `privacy-minor-gates: all 19 pass`.
  - `tests/aigate.test.mjs`: `all passed`. `tests/review-voice-age.test.mjs`: `ALL PASS`. `tests/perflab.test.mjs`: `all Performance Lab checks passed`.
  - `tests/voicefood.test.mjs` (cloud voice never when the age is unknown): `voicefood: all pass`. `tests/twin-records.test.mjs` G3: `twin-records: all 31 pass`.
  - `tests/nav-route.test.mjs`: `nav-route: all 27 pass` (routing rules; not age-specific).
  - Browser, not run by me: `tests/perflab-ui.cjs`, `tests/nav-route-ui.cjs`.
- **Result at the first run (see round 2 below): partly covered.** The gate functions pass. No test tries a direct link, a chat request or a restored backup carrying adult settings on a minor's profile. No test scans the page for hidden adult prompts.

### Journey 17, round 2 (23 Dec 2026, later the same day)

- **Changed in round 2**
  - the "AI replies" card is hidden under 18 or with no age, and a yes from that person is never recorded or sent (`index.html`, `js/chatui.js`);
  - restoring an adult's backup onto a phone whose profile says under 18 keeps the phone's own age (`js/store.js`);
  - the Performance Lab's own record can no longer carry a date of birth that outranks the profile's age (`js/perflab-ui.js`).
- **Success path** a 16-year-old reaches Performance Lab with a parent's consent and nothing else that uses AI.
- **Refusal or recovery path** direct link, chat, a restored backup and a tampered record: every adult-only function stays refused and nothing is sent to an AI server. An adult's own backup still restores on a new phone.
- **Evidence** `tests/journey-17-minor-adult-gates.test.mjs`: 63 passed, 0 failed, same in Dubai and Karachi time.
- **Browser (round 3)** `tests/journey-17-ui.cjs` (new): 18 passed, 0 failed on the joined build (five-star merged in, new sign-up order), run alone through the shared lock, first run. Adult: the card shows and her yes is recorded. Aged 16, and with no age: the card is hidden, a forced tick records nothing, and no AI or analysis server is asked. An adult's backup restored on the 16-year-old's phone through the real restore screen: the data arrives, she is still 16, the card stays hidden.
- **Result: covered and passing.**

## Journey 18. Provider down, slow phone, low battery, no wearable

- **Given** a provider that does not answer, a slow phone, low battery and no wearable.
- **When** the user opens the app.
- **Then** the plan, manual logging, consent controls and help are all reachable. No screen hangs.
- **Recovery path** a request that hangs times out. A failed sync retries with back-off. The assistant answers on the phone when the server is away.
- **Refusal path** nothing that needs a watch is demanded. No body-stress score is made up from nothing.
- **Expected data writes** local saves as normal; the sync retry state. No partial or duplicate rows from retries.
- **Forbidden side effects** a "syncing" flag stuck for ever, a lost set or meal, a made-up device signal, a dead screen with no way back.
- **Route taken** `js/fetch-timeout.js:10` (`timed`); `js/sync.js:52` (`Cloud.req`); `js/chatbot.js:519` (`offlineReply`); `sw.js`; `js/store.js`; Help through `js/helpnow.js`.
- **Evidence**
  - `tests/fetch-timeout.test.mjs`: `fetch-timeout: 9 passed, 0 failed`. `tests/sync-timeout.test.mjs`: `sync-timeout: 19 passed, 0 failed`.
  - `tests/muhammad-offline.test.mjs`: `muhammad-offline: all pass`. `tests/onephone-devicefree.test.mjs`: `onephone-devicefree: 26 passed, 0 failed`.
  - `tests/store-merge.test.mjs`: `store-merge: all 40 pass`. `tests/sw.test.mjs`: `sw: all pass`.
  - `tests/store-recover.test.mjs`: `store-recover: 29 passed, 1 failed`. **In flux** (the new `skinHair` store, see the top of this file).
  - Browser, not run by me: `tests/qk-firstlaunch.cjs` (no account, offline), `tests/reliability-sw.cjs`, `tests/reliability-data.cjs`, `tests/sukoon-fallback.cjs`, `tests/onephone-dayone-ui.cjs`.
- **Result at the first run (see round 2 below): partly covered.** No test covers a slow phone or low battery. "No dead screen" is tested only in browser files. No single test turns the provider off and then walks plan, manual log, consent and help in turn.

---

### Journey 18, round 2 (23 Dec 2026, later the same day)

- **Round 2** a journey test was written; it found no fault.
- **Success path** the AI provider is down: today's plan is decided on the phone, a typed meal and a set are logged without the server, consent controls work, and a crisis message is answered at once from the phone.
- **Refusal or recovery path** a failed sync leaves the set and the meal untouched and completes by itself when the server answers; Deep analysis stops after a bounded number of tries with a plain message; with no wearable every signal is her own check-in answer, named as such.
- **Evidence** `tests/journey-18-provider-down.test.mjs`: 56 passed, 0 failed, same in Dubai and Karachi time.
- **Not provable by code** a slow phone, low battery or Low Power Mode, and "no dead screen with no way back" need a real phone.
- **Result: partly covered. Needs QK** to run the short phone check (slow phone, Low Power Mode) once the build is on the phone; I may not install it.

## Summary after round 2

| Journey | Round 2 result | Journey test, both zones | What is still open, and on whom |
|---|---|---|---|
| 01 Guest keeps it once | partly covered | 36 of 37 | QK: may the account id stay in the first-action record; who owns a guest's entries |
| 02 Readiness corrected | covered and passing | 52 of 52; browser 25 of 25 | Nothing |
| 03 45 to 20 minutes | covered and passing | 19 of 19 | Nothing in code. A real coach edit by sync needs a server |
| 04 One compatible choice | partly covered | 90 of 91 | QK: accept a 1.5 second wrong number after a restart, or allow one plain "held" flag to be saved |
| 05 Fasting and faith | covered and passing | 51 of 51; browser 19 of 19 | Nothing |
| 06 Oil and sugar by voice | covered and passing | 50 of 50 | Spoken weights (F02, F03) with the integration session; food-table licence with QK |
| 07 Camera journeys | covered and passing | master12-e 29 of 29; browser 15 of 15 | The occluded set is proven by unit test only (a fake camera cannot hide a joint) |
| 08 Bowler and restricted athlete | blocked on a person | master12-b 45 of 45 | QK with the physio: what match workload records, what it changes, who confirms |
| 09 Skin diary and PCOS name | covered and passing | as before | Nothing |
| 10 Thyroid and photos | blocked on a person | 109 of 109 | QK's clinician: the "when to see someone" rules |
| 11 Urdu product guidance | blocked on a person | 80 of 80 | QK's clinician: guide wording in English and Urdu. A native Urdu reader: the interface strings |
| 12 Consent withdrawn mid-queue | covered and passing | 85 of 85 | The deployed server's consent setting is QK's at set-up |
| 13 Just listen | blocked on a person | 193 of 193 | A qualified local reviewer: the distress phrase lists (D03 to D06) |
| 14 Lab reports | blocked on a person | 56 of 57 | QK's clinicians: urgent holds, and the two cautious readings. One gap sits with the integration session |
| 15 Night shift and travel | covered and passing | 60 of 60 | Nothing in code. Time-zone stamping on a real phone is modelled, not measured |
| 16 Return, goal, leave | blocked on a person | 74 of 74 | QK: billing on the server before a cancel can exist |
| 17 Younger or unknown age | covered and passing | 63 of 63; browser 18 of 18 | Nothing |
| 18 Provider down | partly covered | 56 of 56 | QK: a short check on a real phone (slow phone, Low Power Mode) |

### Counts after round 2

- covered and passing: **9** (02, 03, 05, 06, 07, 09, 12, 15, 17). Four of these (02, 05, 07, 17) were added in round 3, after each got a browser test that passed on the joined build.
- passing at the model only: **0**
- blocked on a person: **6** (08, 10, 11, 13, 14, 16)
- partly covered: **3** (01 and 04 each wait on one ruling from QK; 18 waits on a check on a real phone)

### Summary at the first run (kept for the record)


| Journey | Result | Main gap | Next test to write |
|---|---|---|---|
| 01 Guest keeps it once | partly covered | The saved meal row after sign-up and first sync is not checked | Unit: guest meal, sign-up, one sync, assert one row on phone and server |
| 02 Readiness corrected | partly covered | No check that all five tabs agree after a correction | Browser: correct the check-in, read Home, Train, Nutrition, Longevity, Mind |
| 03 45 to 20 minutes | partly covered | Offline reconnect untested; Training Start does not hold for three restrictions (B2) | Unit: accept offline, reconnect, coach copy sent once; then run `tests/decision-time.cjs` |
| 04 One compatible choice | partly covered | No test with all six facts together; C08 open | Unit: one fixture with all six facts, assert one card and no calorie change |
| 05 Fasting and faith | partly covered | Home faith card is opt-out by default; men have no "not fasting today" | Unit: new client with no choice sees no faith card (after QK rules on it) |
| 06 Oil and sugar by voice | partly covered | No oil correction path; sugar clarification missing (F08 to F10) | Unit: "less oil" and "sugar per cup" on a shared dish, one entry after |
| 07 Camera journeys | partly covered | Praise can be said over unjudged reps (E08 to E10, E18) | Fix then re-run master12-e; browser: refused camera to manual set |
| 08 Bowler and restricted athlete | partly covered | No match workload field; five start routes lack a guard (B9) | Unit: every start route calls a guard; workload edit needs a design first |
| 09 Skin diary and PCOS name | covered and passing | Screen not yet run in a browser | Lead runs `tests/skin-entry-ui.cjs` |
| 10 Thyroid and photos | partly covered | No test with a declared thyroid condition on the shedding path | Unit: thyroid declared, shedding logged, no dose, no reassurance |
| 11 Urdu product guidance | partly covered | No reviewed content exists; success path cannot occur | After clinician review: Urdu view shows the reviewed topic, nothing on lock screen |
| 12 Consent withdrawn mid-queue | partly covered | C23, C24, C27 open; no real traffic recording | Unit: withdraw cloud consent with a queued photo request, assert no fetch |
| 13 Just listen | partly covered | D20: wording says a note was flagged when nothing left the phone; D03 to D06 | Fix D20 wording; phrase lists need a qualified local reviewer first |
| 14 Lab reports | partly covered | Mixed-patient pages not kept apart (A04 to A14); urgent holds incomplete | Re-run master12-a after the identity fix; clinicians rule on urgent holds |
| 15 Night shift and travel | partly covered | No single journey test; duplicate check not on the main sleep list | Unit: one person, Karachi then Dubai, nap, duplicate import, correction |
| 16 Return, goal, leave | partly covered | Cancel has no path; delete and reinstall only in a browser file | Lead runs `tests/privacy-delete-export.cjs`; cancel waits for billing |
| 17 Younger or unknown age | partly covered | Direct link, chat and restored state untested | Unit: restore an adult backup onto a 16-year-old profile, all gates stay shut |
| 18 Provider down | partly covered | Slow phone and low battery untested | Browser: provider blocked, walk plan, manual log, consent, help |

### Counts

- covered and passing: 1 (Journey 09)
- partly covered: 17
- browser test exists, not run by me: 0 as a whole-journey result (browser files are named inside 17 journeys)
- not covered: 0 as a whole-journey result (single clauses with no test are named above)
