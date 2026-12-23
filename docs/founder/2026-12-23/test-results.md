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
| `tests/voice-note-ui.cjs` (new) | **33 of 34.** The first run was 29 of 34. One real fault fixed (with the microphone refused, the typing box lost focus). Three were a fault in the test (it looked at a hidden Help button on another screen); corrected. **One step still fails:** after the test opens the chat and returns to Talk, the click on "Type it instead" times out. The button is on the page. The likely cause is the chat still sitting on top, but that was not confirmed. The checks after that step (the coach-absent card and the journal) did not run |
| The other 159 existing browser tests | Not run in this round |

What the 45 → 20 run confirmed, on screen: one dated decision for today; "Choose my minutes" under "Time is short"; the preview with Use, Keep, Change minutes and Why; nothing changes before Use; two taps make one change; Home shows the shorter day with Undo; it survives a restart, once; Undo restores the full session; the weekly plan and programme are untouched throughout; "sirf 25 minute hain" opens a 25-minute preview; 5 minutes is refused with the 20-minute floor; 90 minutes says the session already fits; no page errors.

**The finding.** The trainer logic never goes below two main lifts at two sets with their warm-up sets. On a heavy barbell day that is about 21 minutes. The sheet now says: "Shortest version of today: about 21 min. That is 1 min over your 20." The button reads "Use the shortest version". Whether to allow a single lift is a coaching decision; the fitter was not changed.

## Not run

- **Screenshots.** The matched set the brief asks for (Home, twin, voice, meal correction, skin, scalp, cycle privacy, training, restricted training, Mind, help, coach) was not captured. The browser was never free long enough.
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
