# Strength training: five-star build-out

Branch `claude/5s-strength`, built on `c9d523fe` (the five-star base). 22 December 2026.
Benchmarks: Strong, Hevy and Fitbod, from their public feature sets as known to the builder (not re-checked online).
Rule from the roadmap: this department is called **"built out"**, not "5/5". No score is awarded from code alone.

## 1. What was already there (audit of the code, not a guess)

The workout list (`js/worklog.js`, drawn by `renderWorkLog` in `js/app.js`) was already close to Hevy:

| Task | Taps before this work | How |
|---|---|---|
| Repeat the last set | **1** | The next row is filled in with the weight just lifted and the planned reps. Tap ✓. |
| Log the set as planned | **1** | Weights and reps come from the plan. Tap ✓. |
| Change the weight | tap the field, clear the old number, type, ✓ | The old number was not selected, so it had to be deleted first. |
| Change the reps | the same | |
| Use last time's numbers | type both | "Previous" was shown but could not be tapped. |

Also already there: a rest timer that starts by itself after ✓ (voice cue, lock-screen timer on iPhone, a "Rest over"
notification), personal bests shown at the moment they happen (heaviest weight, estimated 1-rep max, most reps), an
exercise history sheet (last 8 sessions, best set), warm-up sets, set types (warm-up, drop, to failure), notes per
exercise, swap, supersets in the plan, a stall rule, progression from how sets felt, a month calendar, weekly sets per
muscle and muscle recovery, strength and volume charts in Progress, a programme builder.

## 2. Feature table against Strong, Hevy and Fitbod

| Feature | Before | Now |
|---|---|---|
| One-tap "same as last set" | Has | Has |
| Previous performance beside each set | Has (read only) | **Has: tap it to fill the set** |
| Type over a number without clearing it | Missing | **Has** |
| Automatic rest timer | Has | Has |
| Rest timer keeps true time when the phone locks or the tab sleeps | **Bug**: it counted ticks, so it fell behind | **Fixed: reads the clock** |
| −15 s as well as +15 s | Partly (+15 only) | **Has** |
| Own rest per exercise, remembered | Missing | **Has** |
| Clear end signal that does not depend on the voice | Partly (voice, notification) | **Has: two beeps, vibration where the phone allows** |
| Rest timer on lock screen / Dynamic Island | Has (iPhone) | Has |
| Personal record at the moment it happens | Has | Has |
| "This set would be a record" before the set | Missing | **Has (only for the set as planned)** |
| Estimated 1-rep max (Epley) | Has | Has, now stated as an estimate on the sheet |
| Per-exercise history list | Has | Has |
| Per-exercise trend | Partly (charts in Progress only) | **Has on the history sheet** |
| Records per exercise (heaviest, 1RM estimate, most reps, best session volume) | Partly (2 of 4) | **Has** |
| Best weight for 1, 3, 5, 8, 10 reps | Missing | **Has** |
| Plate calculator, 20 kg bar, on plan lines | Has | Has |
| Plate calculator in the workout list | Missing | **Has** |
| Choice of bar (20, 15, 10 kg or typed) and of the plates the gym has | Missing | **Has** |
| Nearest loadable weight when the number cannot be made | Missing | **Has** |
| Supersets: labels in the workout list, no rest inside a pair | Partly (plan and one-at-a-time flow only) | **Has** |
| Swap an exercise, notes, warm-up sets, set types | Has | Has |
| Progression suggestions | Has | Has |
| Workout calendar | Has | Has (not touched) |
| Add an exercise in the middle of a workout | Missing | Missing |
| Drag exercises into a new order during a workout | Missing | Missing |
| Export workouts as a spreadsheet (CSV) | Missing for strength | Missing |
| Apple Watch app | Missing | Missing (needs native work) |
| Share a workout or follow friends (Hevy) | Missing | Missing (needs the server) |
| Session records on the finish screen ("3 records today") | Missing | Missing: left alone on purpose, see section 5 |

## 3. What was built

New files:

- `js/resttimer.js`: the rest as one end time read from the clock; +15 / −15; the two cues (10 s to go, over) worked
  out so a sleeping timer cannot lose or repeat them; a rest that ended more than 5 s ago while the phone was locked
  shows "Ready" without a late beep; the lifter's own rest per exercise (15 s to 10 min); the end beeps and vibration.
- `js/platecalc.js`: plates per side for any bar and any set of plates (fewest plates, found by search, so a gym
  with only 20s and 15s still gets an answer); nearest weights below and above when the weight cannot be made.
- `js/lifthistory.js`: sessions of one exercise, trend over the last 6, records, rep bests, and the fewest reps that
  would be a new best at a given weight (checked against the badge rules in `js/bests.js` for every weight).
- `js/strength-ui.js`: draws all of the above on the workout list, the plates sheet and the history sheet.
- Tests: `tests/resttimer.test.mjs`, `tests/platecalc.test.mjs`, `tests/lifthistory.test.mjs`, `tests/strength-ui.cjs`.

Small hooks in shared files (kept thin for the merge):

- `js/app.js`: two imports; `wlRest` and `qlRest` rewritten to use the clock; in the ✓ handler the rest line and a
  superset check; one line at the end of `renderWorkLog`; one line in `showExHistory`; one `initStrength` call.
- `js/supersets.js`: one new function, `afterSet` (who is next in the pair, and is a rest due), with 6 checks.
- `index.html`: one button (`#wlRestLess`, "−15 s") in the rest bar.
- `css/styles.css`: one block appended at the end.
- `sw.js`: four files added to the precache list (CACHE version not changed). `package.json`: three unit tests added.

Saved data: only inside `S.prefs`, which is already classified in `js/owner.js`: `prefs.restBy` (own rest per
exercise) and `prefs.plateCalc` (bar and plates). No new storage name.

Taps now: repeat last set 1 · as planned 1 · change weight: tap, type, ✓ (no clearing) · last time's numbers: 1 tap
on "Previous", then ✓.

### Numbers and their sources

| Number | Source |
|---|---|
| Estimated 1-rep max = weight × (1 + reps / 30) | Epley B. Poundage chart. Boyd Epley Workout. Lincoln, NE: Body Enterprises; 1985. Already in `js/bests.js`. |
| Only sets of 12 reps or fewer feed the estimate | Existing rule of `js/bests.js`, [J]. Fewer reps estimate closer: Reynolds, Gordon, Robergs 2006, J Strength Cond Res 20(3):584-592, PMID 16937972 (found on PubMed; the abstract was not re-read in this run). |
| Bars 20 kg and 15 kg; plates 25, 20, 15, 10, 5, 2.5, 1.25, 0.5 kg | IWF and IPF equipment rules (written from memory of the rule books; not re-checked online). |
| 10 kg bar; pound bars and plates; collars not counted; unlimited plates | [J], labelled in the file. |
| Own rest 15 s to 10 min, 15 s steps | [J]. Context: de Salles 2009, Sports Med 39(9):765-777, PMID 19691365; Schoenfeld 2016, J Strength Cond Res 30(7):1805-1812, PMID 26605807 (both found on PubMed). |
| Trend over 6 sessions; "level" within 1%; rep bests at 1, 3, 5, 8, 10; no late beep after 5 s; beep pitch and length | [J]. |

## 4. Test results

All run on 22 December 2026, time zone Asia/Dubai, on branch `claude/5s-strength`.

Unit tests (`NODE_PATH=/Users/qaiserkhan/shredbyqk-device/node_modules TZ=Asia/Dubai node tests/<name>.test.mjs`):

| Test | Result |
|---|---|
| `resttimer.test.mjs` (new) | 35 passed, 0 failed |
| `platecalc.test.mjs` (new) | 35 passed, 0 failed. Includes every 2.5 kg step from 20 to 300 kg agreeing with the old plate line. |
| `lifthistory.test.mjs` (new) | 33 passed, 0 failed. Includes every 2.5 kg step from 40 to 120 kg: the reps named are the fewest that earn a badge under `js/bests.js`. |
| `supersets.test.mjs` (6 checks added) | 19 passed, 0 failed |
| `syntax.test.mjs` | all 574 files parse |
| `owner-inventory.test.mjs` | 9 passed, 0 failed (no new saved key or storage name) |
| `sw.test.mjs` | 5 passed, 0 failed (four new files in the precache list) |
| Whole unit chain, `npm run test:unit` | exit 0; 13,340 "ok" lines, 0 "FAIL" lines. Run before the last small superset change; the superset test was run again after it. |

Browser tests (each through `run-browser.sh "$PWD" tests/<name>.cjs Asia/Dubai`):

| Test | Result |
|---|---|
| `strength-ui.cjs` (new) | 45 passed, 0 failed |
| `worklog-ui.cjs` | 25 passed, 0 failed |
| `train-flow.cjs` | 131 passed, 0 failed |
| `qk-1214-sets.cjs` | 34 passed, 0 failed |
| `studio-gaps-ui.cjs` (uses the rest bar) | 71 of 71 passed |

No existing test was changed, except `supersets.test.mjs`, which only gained checks.

What the tests cannot show:

- The beep and vibration on a real iPhone (tested with stand-ins for the phone's sound and vibration).
- "Tap a number and it is selected" on iPhone's keyboard. It works in the test browser (Chromium). iPhone has a history
  of ignoring this for number fields; if it does, nothing breaks, the old behaviour stays.
- The lock-screen timer (iPhone) after +15 s / −15 s: the same calls as before are made; not run on a phone.
- The other three rest paths were not changed in behaviour, only in how time is counted; the one-exercise-at-a-time
  rest (`qlRest`) is covered by `train-flow.cjs` passing, not by a new check of its own.

## 5. Still missing

- Add an exercise in the middle of a workout, and drag exercises into a new order. Both change what "the planned
  workout" is, which is the rule another session (`claude/studio-47`) is changing now. Build after that merges.
- Records on the finish screen and "volume against last time". Same reason: the finish screen belongs to the
  completion work.
- Spreadsheet (CSV) export of strength workouts. Small; not done in this pass.
- Apple Watch app; sharing and following (need native work and the server).
- A sound setting. The beeps follow the rest-timer switch: rest timer off, no beep.
- The plan lines (Training tab, set-up sheet) still use the 20 kg bar; only the workout list uses the chosen bar.

## 6. Needs QK

1. **Try it on the phone in a gym.** The beep and the vibration are tested with stand-ins in a browser, not on an
   iPhone. Points to check: does the beep sound with the ring switch on silent, and over music in headphones; iPhone's
   web view does not vibrate, so on iPhone the signal is the beep, the voice and the notification.
2. **Decision: should a +15 s / −15 s tap be remembered for that exercise?** Built as yes, with a message each time
   ("Squat: 1 min 45 s rest from now on") and −15 s to go back. If you would rather it change today only, it is one
   line to switch off.
3. **Decision: the new-best note.** It appears only when the set *as planned* would already be a best, so it never asks
   for extra reps. Say if you want it bolder ("2 more reps for a best") — I advise against it for beginners and anyone
   on a keep-2-in-reserve rule.
4. **Decision: the default bar.** 20 kg for everyone until they change it. You may want 15 kg as the default for
   women, or a question at sign-up.
5. **Check the plate list against your gyms** in the UAE and Pakistan (are 1.25 kg plates common? 15 kg plates?).
6. **Confirm the two rule-book sources** (IWF and IPF bar and plate weights) if this goes into a regulator file: they
   were written from memory.
7. Real-user testing of logging speed against Hevy with 5 to 10 lifters (time to log a 5-exercise session).
