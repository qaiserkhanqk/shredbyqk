# Code, tests and what was seen running

23 December 2026. Branch `claude/twin-master-brief-4b298a`, built on `6fe9ce11`.

## Unit tests

| | Before today (stated by the coordinator) | After today, Dubai time | After today, Karachi time |
|---|---|---|---|
| Passed | 595 of 595 | **600 of 600** | 595 of 600 |

The count rose by five because five new test files joined the chain.

**The five Karachi failures are not from today's work.** `rehab-adherence`, `rehab-trend` and `perflab-history` fail the same way on a build without today's changes whenever the clock is not on Dubai time. `study100k-evaluator` and `study100k-ledger` refuse to run outside Dubai time by design ("Run with TZ=Asia/Dubai"). Every test written or touched today passes in both zones.

One earlier Dubai run showed 599 of 600: a speed test (`domaintrain-perf`) missed its limit while the machine was heavily loaded. It passed on the next run. No timeout was raised.

I did not get a clean local "before" run of my own: my first attempt already had a new file in the tree. The 595 of 595 figure is the coordinator's.

Command:

```
ROOT=$PWD RUN_TZ=Asia/Dubai node <shared>/runall-tz.mjs test:unit
```

## Section 12 regression files (new; not part of the unit chain)

These print PASS for behaviour that is right and GAP for behaviour that is still wrong. They exit with an error while any GAP remains, on purpose, so they are kept out of the release chain until the gaps close. Same counts in both zones.

| File | PASS | GAP | What the gaps are |
|---|---|---|---|
| A. Lab reports | 56 | 25 | Urdu-script names; same name with two record numbers; no name and no tick; nine urgent results that warn but do not hold |
| B. Restricted training | 42 | 3 | Performance Lab "film and send"; two helper modules nothing calls yet |
| C. Cycle | 25 | 1 | One start-up timing case |
| D. Distress | 21 | 6 | Paraphrase misses in three language forms; an over-broad gentle reply |
| E. Movement | 28 | 1 | One summary line |
| F. Food | 26 | 6 | Spoken weights rounding; chai sugar; INDB licence |
| G. Twin | 27 | 5 | "Use this plan" only records; sleep comparison lacks days |
| H. Distribution | 8 | 8 | Privacy page; CI set-up |
| **Total** | **233** | **55** | |

When first counted today, before my fixes, the same files stood at 213 PASS, 75 GAP.

## Browser tests

Baseline stated by the coordinator: 162 of 164, with `first-screens` and `ease-ui` already failing.

All helpers share one browser, one test at a time. The queue was long all day.

| Test | Result |
|---|---|
| `tests/decision-time.cjs` (the 45 → 20 minute journey) | **Passes: 23 of 23.** The first run was 21 of 22 and found a real fault (below); fixed and re-run |
| `tests/something-changed.cjs` (existing; touched by today's hook) | **Passes: 20 of 20** |
| `tests/twin-ui.cjs` (existing; touched by today's hook) | **Passes: 32 of 32** |
| `tests/skin-entry-ui.cjs` (new) | **Passes: 43 of 43.** The first run was 42 of 43 and found a real fault: when the phone refuses "copy", the screen raised an error. Fixed and re-run |
| `tests/voice-note-ui.cjs` (new) | **43 of 43.** The first run was 29 of 34. One real fault fixed (with the microphone refused, the typing box lost focus). Three were a fault in the test (it looked at a hidden Help button on another screen); corrected. The last failing step was also a fault in the test: it opened the chat, never closed it, and then tried to tap a button underneath. The test now taps Close first and checks that the chat shut; the journal checks after it now run and pass |
| The rest of the browser chain (166 files), evening of 23 Dec | **160 of 166 passed on the first run.** The six that did not are sorted in the next table |

### The full browser chain, evening of 23 Dec

Run one file at a time through the shared browser. The 166 files ran on the build before QK's eight answers. After the answers were merged, the 30 files they touch were run again on the final build.

| File | What happened | Verdict |
|---|---|---|
| `cycle-ui-premenstrual` | 5 of 7 failed: the card did not show | **Fault in the test.** The card is a research feature and now needs her research permission. The test now checks it is hidden first, then allows research. Passes |
| `home-context` | "recovery day: no walk goal push" failed | **Old fault in the test.** Since 22 Dec a rough check-in is an offer, not a silent change, so it no longer makes a recovery day by itself. The test now includes her tap on the offer. Passes |
| `athlete-lab`, `train-personal`, `train-guards-ui` | The page did not load in 30 seconds | **Machine load.** All three passed when run again |
| `first-screens` | 375×667, Training rest day: the button's bottom edge is 3 px under the tab bar (570 against 567) | **Old, known; now closed.** Fixed in the product on 23 Dec by the one-sentence rest card. See "Repair round" below |
| `studio-coach-ui` (not in the chain; run because the rename touched it) | 15 of 16; the tap on "ask about today's check-in" never lands | **Old fault, now explained and fixed.** A real product fault: the questions could not be tapped. See "Repair round" below |
| `e2e` (the long one, 379 checks) | Passed on the first run. On the final build it was run four times and stopped at a different place each time (page load, a tap, a timing check) | **Not confirmed on the final build.** The machine was under very heavy load from other sessions (load figure up to 95). No failure repeated. It needs one run on a quiet machine |

A side effect found by this run: "Talk to Muhammad" is longer than "Talk to QK". On small phones it cut the wordmark and pushed the first screen down 9 px (`ux-journeys-1218`, `first-screens`). Fixed: on phone widths the button reads "Talk"; its spoken name is "Talk to Muhammad". `mobile-layout` 125 of 125, `talk-entry-ui` 38 of 38, `ux-journeys-1218` and `a11y` pass after the fix.

Final-build counts: `skin-entry-ui` (with the new cycle-diary offer), `voice-note-ui`, `twin-ui`, `twin-lab-ui`, `decision-time`, `something-changed`, `onboarding-ui`, `food.e2e` and the 18 renamed files all pass.

Unit chain on the final build: **599 of 600** (Dubai). The one failure is `domaintrain-perf`, a speed test (food search and the monthly report must finish inside a time limit). It fails only while the machine is loaded; it passed earlier today and none of that code changed. Section 12 files: **234 PASS, 54 GAP** (G moved from 27 to 28 with the button rename).

What the 45 → 20 run confirmed, on screen: one dated decision for today; "Choose my minutes" under "Time is short"; the preview with Use, Keep, Change minutes and Why; nothing changes before Use; two taps make one change; Home shows the shorter day with Undo; it survives a restart, once; Undo restores the full session; the weekly plan and programme are untouched throughout; "sirf 25 minute hain" opens a 25-minute preview; 5 minutes is refused with the 20-minute floor; 90 minutes says the session already fits; no page errors.

**The finding.** The trainer logic never goes below two main lifts at two sets with their warm-up sets. On a heavy barbell day that is about 21 minutes. The sheet now says: "Shortest version of today: about 21 min. That is 1 min over your 20." The button reads "Use the shortest version". Whether to allow a single lift is a coaching decision; the fitter was not changed.

## Round 2, later on 23 Dec: journey tests

- Every journey test and every section-12 file was run in Dubai and Karachi time on the final build. The counts were the same in both. They are listed in [acceptance-journeys.md](acceptance-journeys.md), "Summary after round 2" and "Master 12 counts, round 2".
- Full unit chain on the final build: Dubai time 592 of 600 on the first pass. Two of the eight were caused by round 2 (two new food files missing from the offline list; two new storage names not classified) and were fixed; `tests/sw.test.mjs` and `tests/owner-inventory.test.mjs` then passed in both zones. The other six are speed checks that fail only on a loaded machine (`sim100`, four `domaintrain-*`, `domaintrain-perf`). Karachi time 594 of 600: the five failures that predate today (above) and one speed check. The chain was not run a second time from the top after the two fixes.
- Browser, one at a time through the shared lock, on a heavily loaded machine: `tests/decision-time.cjs` all 23 pass; `tests/journey-06-ui.cjs` (new) 30 of 30 after one fault in the test itself was corrected (first run 29 of 30); `tests/skin-entry-ui.cjs` 49 of 49 after one check was updated to the Urdu line (first run 48 of 49). 
- Round 3, on the joined build (five-star merged in), each run alone through the shared lock: `tests/journey-17-ui.cjs` 18 of 18, `tests/journey-05-ui.cjs` 19 of 19, `tests/journey-07-ui.cjs` 15 of 15, all on the first run; `tests/journey-02-ui.cjs` 25 of 25 after the test was taught to open Home's "more" fold (the first attempt stopped at its first tap, before any check, because the card was folded away). None failed by a time-out. The full unit chain was not re-run by me on the joined build; the integration session is running it.
- Tests changed on purpose in round 2 (each carries a comment dated 23 Dec 2026): `tests/hygiene-guide.test.mjs` and `tests/journey-11-…` (the Urdu view no longer shows English text); `tests/coach-intel-stories.test.mjs`, `tests/goal-record.test.mjs`, `tests/remember.test.mjs` (five choices at a goal, not four); `tests/journey-15-…` check 5.5 (the store keeps the sleep once, so no copy reaches the resolver); `tests/journey-17-…` (a minor's phone keeps its own age through a restore; the Lab record mirror follows the source line). No check was removed, relaxed or given a longer timeout.
- Seen failing and not caused by round 2: `tests/review-mind-a.test.mjs` one check about the number of `fetch(` lines in `js/chatui.js` (the same on the starting build); two speed checks in `tests/domaintrain-perf.test.mjs` and one in `tests/domaintrain-mind.test.mjs` that fail only when the machine is loaded.

## Repair round, night of 23 Dec: five long-standing failures

Asked for by the integration session after it joined round 3 and the Codex fixes (build v330). Each was reproduced first, then traced to its cause. Browser files ran one at a time through the shared browser, in Dubai and Karachi time.

| File | Before | Cause | What was wrong | Now |
|---|---|---|---|---|
| `tests/studio-coach-ui.cjs` | 15 of 16, then stopped | On the Studio Coach page, the "About your day" section used the same style name as the week-strip day button (`st-day`). That button carries an invisible layer that widens its tap area. On the section, the layer covered everything, so **no question in "About your day" could be tapped** | **Product.** Fixed in `js/talk-ui.js` (the section has its own name). New check: each question is the thing under its own centre point | 55 of 55, both zones. The run used to stop at check 16; all 55 now run |
| `tests/studio-home-ui.cjs` | 40 of 43 | (1) "Double tap on Log set counts twice": the test sent two separate taps 120 ms apart. On a loaded machine the second arrived after the app's 800 ms double-tap guard, which makes it a second, deliberate tap. The guard itself works: one gesture logs one set. (2) "Follow-up after the first set" failed only because of that second set. (3) "Supplements line": the sample member now passes the dose rule (adult, no condition, health question answered), and the rule then has no sentence to show; the test wanted any text longer than 12 characters | **Test, all three.** The double tap is now sent as one gesture and still must log exactly one set. The supplements check now compares the line with the dose rule itself | 43 of 43, both zones |
| `tests/cycle-ui-premenstrual.cjs` | 5 of 7 failed on the commit the female branch started from | Same cause as before. That commit has the product rule of 21 Dec (research features need her research permission) but not the test correction of 23 Dec | **Test, already corrected.** Nothing to change on the joined build | 11 of 11, both zones |
| `tests/first-screens.cjs` | 375×667, rest day: button 570 against the bar at 567 | The rest card's sentence ran to a third line; one line is 22 px. The "ease" build of 23 Dec (`4d399a0d`) cut it to one short sentence | **Product, already fixed** by that build. Measured now: button 548, bar 567. New check: still above the bar with the longest workout name in the catalogue | 36 of 36, both zones |
| `tests/review-mind-a.test.mjs` | 94 of 95 | The check counted lines containing `fetch(` in the chat file. Since 22 Dec the voice request is sent through a time-limited wrapper, so its line no longer contains that word. Both requests are still behind the adults-only rule | **Test.** Counts both forms of request line; still requires two gated requests | 95 of 95, both zones |
| `tests/qk-continuation.test.mjs`, `tests/qk-session-replay.test.mjs` | 9 of 12, 6 of 9 | The samples were bare sets with no Finish record. By QK's decision of 22 Dec a workout counts only when it is finished | **Test.** Samples now carry a weight, a workout id and the Finish record, as the app saves them. No assertion changed | 12 of 12 and 9 of 9, both zones |

The three unit files are real guards (adults-only AI, and how the learning model counts workouts), so they now run with the unit chain.

Full unit chain on this build, Dubai: **678 of 679**. The one failure was a journey 16 check of mine that read the reminder rule in `js/app.js`; the Codex fix had moved that rule to `js/reminders.js`. **Test.** The check now reads the rule where it lives and also runs it (off means no reminders; a held day gets none). Journey 16: 74 of 74 in both zones. The chain was not run again from the top after this, and not in Karachi time.

## Not run

- **Screenshots: done, 14 screens**, in [screenshots/](screenshots/), taken on the final build at 390×844 by `tools/founder-shots-1223.cjs`. Home, the 20-minute sheet, Training, Nutrition, Longevity, skin and hair, scalp, Mind, Help, voice note, "talk to a person" with no coach, the body review consent, cycle privacy, restricted training. Not captured: a meal correction in progress (Nutrition is shown instead).
- **Start-up and small-phone measurements.** Protocol written in [evidence/startup-protocol.md](evidence/startup-protocol.md); not measured.
- **Native package build.** Not built. Nothing was installed on a phone.
- **Anything on a real iPhone.** Voice recording with recognition, the camera, haptics: none checked on a device today.

## 100,000-scenario study

Run and clean, but it does not exercise today's new paths. See [simulation-report.md](simulation-report.md).

## Existing files changed, with the reason

Safety and truthfulness:

| File | Change | Why |
|---|---|---|
| `js/app.js` | Every workout start asks the activity gate; praise only over judged reps; the calorie hold is worked out at start-up; new sheet, skin and voice screens wired in | Section 12 B, C, E; sections 06, 08, 10 |
| `js/train-guard.js` | All-out tests refuse under a doctor's hold, an open rehab warning or a fever | 12 B |
| `js/bloodread.js`, `js/bloodimport.js` | A name with a word added or changed is a different person | 12 A |
| `js/cycle/flags.js`, `js/cycle/ui.js`, `js/cycle-care-ui.js` | Research card needs research permission; LH line follows the person's flag; calorie hold stays held | 12 C |
| `js/chatui.js`, `js/talk-ui.js`, `js/brainui.js` | Replies go through one policy; no "flagged for QK" when nothing was sent | Section 10, 12 D |
| `js/feedback.js` | No "two more" while a fault is open; unjudged reps cannot earn "fixed" | 12 E |
| `js/foodtext.js` | A tiny spoken weight is asked about, not dropped | 12 F |
| `js/twin/records.js`, `js/twin/lab-core.js` | A safety stop is not a completed workout; two workouts in a day keep their minutes | 12 G |
| `js/running.js` | UAE heat warning gives 998 (ambulance), not 999 (police) | Plain error against the app's own table |
| `js/mind-adapt.js` | Journal text is read only if she switched analysis on | Section 10 |
| `js/health-profile.js` | PCOS, PCOD and PMOS resolve to one record | Section 08 |

Wiring for new features:

| File | Change |
|---|---|
| `index.html` | One line under Home's next action; "Other" beside 30/45/60; Skin and hair screen and link |
| `js/changed-ui.js` | "Choose my minutes" under "Time is short" |
| `js/brain-today.js` | Coach copy gains one row when the client shortened today |
| `js/twin/twin-ui.js` | Today's planned line on the twin page |
| `js/owner.js`, `js/store.js`, `sw.js`, `package.json` | New keys, stores, files and tests registered, so export and delete cover them |
| `js/healthhub.js`, `js/scanprivacy.js`, `js/scalp-ui.js`, `js/skincheck-ui.js` | Links into the private entry; comparison guard |

Tests changed on purpose (each carries a comment dated 23 Dec 2026): `tests/privacy-payloads.test.mjs` (new keys added to the never-send list), `tests/mind-adapt.test.mjs` (journal analysis now off by default), `tests/master12-b-restricted.test.mjs` and `tests/master12-d-distress.test.mjs` (fixtures follow the fix), `tests/decision-time.cjs` (the 20-minute check described above). No test was deleted. No safety assertion was weakened. No timeout was raised.

Review sheets appended (no register filled, no clinician named): `docs/clinical-review/cycle.md`, `docs/clinical-review/skin-hair.md`.

Not changed: `sw.js` cache version (still `shred-qk-v322`). It must be raised before any release so phones pick up the new files.

## New files

Code: `js/decision.js`, `js/decision-ui.js`, `js/skin-entry.js`, `js/skin-entry-ui.js`, `js/skin-compare.js`, `js/skin-escalation.js`, `js/condition-alias.js`, `js/visit-summary.js`, `js/hygiene-guide.js`, `js/assistant-policy.js`, `js/voice-note.js`, `js/voice-note-ui.js`, `js/journal-bounds.js`.

Tests: `decision` (13), `assistant-policy` (175), `voice-note` (76), `journal-bounds` (38), `condition-alias` (50), `skin-compare` (39), `skin-entry` (59), `visit-summary` (36), `hygiene-guide` (28), the eight `master12-*` files, and three browser tests.
