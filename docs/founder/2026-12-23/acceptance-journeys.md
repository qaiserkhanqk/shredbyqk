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

## Master 12 counts from my run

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
- **Result: partly covered.** "Exactly once" is proved for the counted first action. No unit test proves the saved meal row is still one row after sign-up and the first cloud sync.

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
- **Result: partly covered.** The correction itself is tested only in the browser file. No test opens all five tabs after the correction and compares what each shows.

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
- **Result: partly covered.**
  - Accept, Adjust, Keep, Undo, duplicate taps, expiry, coach lock and a hold arriving mid-preview pass at the model.
  - **Offline reconnect has no dedicated test.** That test is missing.
  - "A competing coach change" is tested through the `coach-lock` flag and the plan-revision check (`stale`). No test has a real coach edit arriving by sync.
  - "Safety hold before Start": the offer is cancelled, but the Training Start button itself has three open gaps (B2) at the time of my run.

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
- **Result: partly covered.** No test feeds all six facts at once and checks for one choice. Each rule passes alone. GAP C08 is open.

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
- **Result: partly covered.**
  - No test offers the timing options as one coordinated choice across Training, Nutrition and prayer.
  - The "Not fasting today" flag is drawn only for women in Ramadan mode (`js/brain-checkin.js:29`). No test covers a man who is not fasting.
  - Observation for QK: the "Name of Allah" card on Home is shown unless hidden or secular mode is on (`js/app.js:743`). That is opt-out. The standing decision says opt-in. No test checks a new client who has made no choice.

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
- **Result: partly covered.**
  - Sharing is covered. Sugar clarification is a known gap (F08 to F10).
  - I found no voice path that corrects oil on a logged dish, and no test for one. Oil appears as a photo field (`oil: 'normal' | 'oily'`) only.
  - No test checks the corrected dish once in nutrition, the assistant and the daily plan.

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
- **Result: partly covered.** "No fabricated praise" has four open gaps (E08, E09, E10, E18). Manual entry after a refusal is tested only in the browser file.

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
- **Result: partly covered.**
  - I found no screen or field for match workload (overs or balls bowled). Only match days exist. There is no test for editing workload or for the confirmation step. That test, and probably the feature, is missing.
  - "Cannot reach a maximal live test from any route" is not true at the time of my run: five B9 gaps are open.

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
- **Result: partly covered.** No test declares thyroid disease and then follows the shedding path. The comparison guard passes at the model; no browser test of the guard on the scalp screen has been run. The "when to see someone" list has an empty review register (`js/skin-escalation.js:21`), so only the general line shows.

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
- **Result: partly covered.** The structure and the "no photo, no notification" rules pass. The success path cannot happen yet: there is no reviewed content to show. No test covers "no duplicate questions". No test opens the guide in Urdu on a phone with two accounts.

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
- **Result: partly covered.** Three open gaps (C23, C24, C27). "No unexpected network traffic" is a static check only (C28); no test records real traffic. No test withdraws cloud AI consent while a food photo or chat request is queued.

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
- **Result: partly covered.** Seven gaps are open. D20 breaks "truthful human contact status". The phrase lists in D03 to D06 were written by an AI helper and have not been checked by a qualified local reviewer; the file says so itself.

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
- **Result: partly covered.** Thirty gaps are open. Mixed-patient identity (A04 to A14) is the most serious finding in this document. Which urgent results should stop training is a clinical routing decision for the clinicians' review sheet; I changed nothing.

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
- **Result: partly covered.** Each clause passes in its own module. No test runs the whole journey as one person. The duplicate-import check lives in the cycle sleep-streak module; I found no matching check on the main sleep list.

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
- **Result: partly covered.** Deletion and reinstall are tested only in the browser file. "Cancels" has no test: `js/membership.js:16` says membership details are not in the app yet, so there is no cancel path to test. "No unwanted messages" after leaving is tested for in-app reminders only; server push after leaving is unknown.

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
- **Result: partly covered.** The gate functions pass. No test tries a direct link, a chat request or a restored backup carrying adult settings on a minor's profile. No test scans the page for hidden adult prompts.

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
- **Result: partly covered.** No test covers a slow phone or low battery. "No dead screen" is tested only in browser files. No single test turns the provider off and then walks plan, manual log, consent and help in turn.

---

## Summary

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
