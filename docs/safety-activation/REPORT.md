# Safety and activation brief: report, 27 December 2026

Synthetic people only. Nothing was pushed, published, installed on a phone, merged or sent.

**In short**

- Rehab programmes now finish only on current evidence from the same injury.
- Pain notes, deleted records and safety-stopped workouts no longer count as a finished session anywhere we found.
- **The sign-up success figure can fall.** It was counting some pain notes as a first session. Competition points and rehab wins can fall for the same reason. The old figure was too high; the app has not got worse.
- Three rehab programmes (ankle sprain, ankle instability, wrist sprain) now need a physiotherapist's approval to finish.
- The privacy notice cannot be published until 21 blanks are filled.
- The 100,000-person runs are **not done**: they wait for version 340's testing to end.

## 1. Start and finish

Start `519dcd37`. Finish: the head of branch `claude/safety-activation-c4a42d` (given in the closing message).

## 2. Build version and base

Cut from `claude/v340-fixes`. The app still says `shred-qk-v339` in `sw.js`; the person joining the branches raises it. That branch may have moved since. This work has not been tested on top of the newer version.

## 3. What was wrong, and the proof

| Phase | Fault seen before the fix | Now | Test |
|---|---|---|---|
| 1 | An activity score from before the injury could finish a programme | Only this episode's current results count | `sa-rehab-evidence` |
| 1 | Six open rehab cases | See part 6 | `sa-rehab-evidence`, `ir-qa-pending` |
| 2 | A pain note at hour 22 took the credit for a session at hour 26 | Each session counts at its own time | `sa-activity-credit` |
| 2 | Same mistake in the stored success count | A dated correction takes it off once; the original record is kept | `sa-activity-credit`, `safety-sim` |
| 3 | A deleted or safety-stopped rehab workout kept its credit in wins, points and reports | No credit; stopping is called the right call | `sa-activity-credit` |
| 4 | A workout across midnight counted as two days, and screens disagreed | One day, one shared count | `sa-activity-credit` |
| 6 | Someone who typed a name, then closed the app during sign-up, came back to an empty Home with no plan | Welcome opens with "Continue where you left off" | `sa-first-open-edges`, `first-open` |
| Sweep | A pain note counted as 20 minutes of training load and ticked off today's rehab; Home ticked rehab after any morning check-in | Only a finished session counts | `sa-activity-credit` |
| 11 | A check-in after midnight turned a safety-stopped workout into a finished session | A check-in within 6 hours [J] belongs to that workout | `sa-activity-credit` |
| 9 | Automatic exercise recognition never fed the movement replay | It does when the match is at least 0.8 sure [J] | `sa-auto-replay` |

## 4. Changed files and why

| Files | Why |
|---|---|
| `js/rehab.js`, `ir-safety.js`, `rehab-scan-rules.js`, `rehab-limits.js` | Phase 1 |
| `js/evidence.js`, `record-void.js` (new) | One list of finished rehab sessions; one rule for "is this record real" |
| `js/firstaction.js`, `acquisition.js`, `entry-ui.js` | First action and its correction |
| `js/wins.js`, `leaderboard.js`, `rehab-period.js`, `loadone.js`, `ir-load.js`, `studio-home.js` | Read that one list |
| `js/membership.js`, `store.js`, `weekly.js`, `food.js`, `foodsync.js`, `scores.js` | One count of training days |
| `js/signup-about.js`, `first-open.js` | Sign-up closed half-way |
| `js/move-contract.js` | Replay after automatic recognition |
| `js/progress-trial.js` (new), `launch-flags.js` | The experiment, off |
| `js/app.js`, `sw.js`, `package.json`, `ur-cards-dict.js` | Small connections, file list, test list, 8 draft Urdu lines |
| `tools/safety-sim.mjs`, `milestones-profile.cjs` (new), `coldstart-profile.cjs` | Simulator and timing |

Older tests changed on purpose, each with a dated note: `activity-facts`, `season`, `rehab-period`, `weekly`, `loadone`, `first-open`, `ir-qa-plan`, `ir-safety`, `rehab-fullbody`, `rehab-redflags`, `ir-care`, `ir-safety-ui`, `rehab-redflags-ui`.

## 5. Tests before and after

| Test | Before | After |
|---|---|---|
| `sa-activity-credit`, first version, on the old code | 34 of 64 failed | 87 of 87 pass |
| `ir-qa-pending` | 6 pending | 0 pending, 13 fixed |
| `sa-rehab-evidence` | new | 83 pass, also in New York and UTC time |
| `sa-auto-replay`, `sa-progress-trial`, `sa-safety-sim` | new | 18, 36 and 20 pass |
| `sa-first-open-edges` (browser) | found the sign-up fault | 14 pass |
| Every unit test, Dubai time | | 856 of 859 pass. The other 3 also fail on the start code |
| Related browser tests | | 25 of 29 pass. The other 4 are explained below |

- **Unit tests.** The full run gave 850 passes and 9 failures. Three were speed limits missed on a busy Mac and one needed a git folder; all four pass when run again. Two were old test data, corrected (`ir-care`, `ir-qa-plan`). Three were already failing: `ur-coverage`, `owner-inventory`, `alertness`.
- **Browser tests.** `ir-safety-ui` and `rehab-redflags-ui` had back-dated test data, now corrected; `perflab-replay-ui` timed out while the Mac was busy. All three pass now and are in the 25. `signup-branches` also failed in version 340's run of the start code. `entry-links`, `replay-gap` and `move-ui` each fail only their accessibility check, because that tool is not installed here. **That check was not run.**
- **Time zones.** The new and changed rule tests also pass in Karachi, UTC and New York time. The full set was run in Dubai time only.
- **Not run:** the other browser tests, about 210, because version 340's own run was using the Mac.

## 6. The six rehab cases

| Case | Result |
|---|---|
| QA-016 Nordic curls after ACL surgery | Hidden unless the graft is known to be another tendon, or a clinician allowed it. No screen records the graft yet, so they are hidden for all of these members |
| QA-021 Old scan reports | An old restriction still holds until a clinician lifts it or its own time limit ends |
| QA-024 Old activity scores | Only scores from this episode count |
| QA-025 Pain after a session | During, after and next morning are checked separately; a blank is never zero |
| QA-029 Equal but weak | Needs a physiotherapist's approval. Values still to be decided |
| QA-040 Several swollen joints | One "yes" asks for an assessment before starting |

![The physio step](screens/rehab-physio-step.png)

## 7. Professional review still needed

Seven questions for a physiotherapist: [clinician-review.md](clinician-review.md). Unsigned. A person who speaks Urdu needs to check 8 draft lines.

## 8. Sign-up success, corrected

- Counted now: a workout, class, movement recording, calm session, meal or rehab session that was really finished, at its real time.
- Not counted: notes, blanks, deleted, draft or demo records, and stopped workouts.
- A wrong success is taken off once, with a date. The person can still earn the real one.
- **Expect the figure to fall** for people who began with rehab. The size of the fall is unknown, because there is no real member data here.
- "Sessions logged" still includes safety-stopped workouts, because it is a plain record of what was logged.

## 9. Sign-up speed

Three waits, timed apart by `tools/milestones-profile.cjs`. This is a browser on a Mac pretending to be a slow phone on slow 4G, with no reading time between taps.

| | First button answers | Whole app ready | Plan on screen | First meal counted |
|---|---|---|---|---|
| Start code | 1.4 s | 21.0 s | 24.1 s | 26.3 s |
| This branch | 1.4 s | 21.4 s | 24.5 s | 26.8 s |

- **This branch is about as fast as the start code.** One run each, so small differences mean nothing.
- **Do not quote these as real waits.** The Mac was still busy (load 11 to 13 on 8 cores). A quiet run on 26 December had the first button at 1.0 to 1.1 s and the whole app at about 12.8 s.
- **A second visit with files already stored was not measured.** The test browser does not store files from the local test server. The older timing tool now has the same problem.
- Measure again on a quiet Mac, then on a phone.

Rapid taps, Back, lost connection, a failed optional download, a reload half-way, refusing to be counted, and a returning member were all checked: no answer was lost and no step was done twice.

![Sign-up reopened half-way](screens/signup-reopened-half-way.png)

## 10. Privacy

Publishing stays blocked. Every blank, where it is and who must supply it: [privacy-checklist.md](privacy-checklist.md).

## 11. Screens

The two pictures above. Neither shows a person.

## 12. What was not measured

- No phone was used: no iPhone 12 Pro and no low-end Android.
- Camera and replay checks use made-up body positions, not filmed people.
- 0.8 for automatic recognition is a judgement, not a measured accuracy.
- Replay shows an estimate of movement on a reference skeleton. It does not measure anyone's bones or tissue.

## 13. The 100,000-scenario runs: not done

They wait until version 340 is finished. Smaller runs so far: `safety-sim` 9,000 on the first seed and 18,000 on the second, with 0 failures; `twin-sim` 5,000 on the first seed, with 0 failures. A New York run of 3,600 found one real fault, now fixed: a check-in after midnight turned a safety-stopped workout into a finished session.

```bash
TZ=Asia/Dubai node tools/twin-sim.mjs 100000 20261225
```

```bash
TZ=Asia/Dubai node tools/twin-sim.mjs 100000 20261226
```

```bash
TZ=Asia/Dubai node tools/safety-sim.mjs 100000 20261225
```

```bash
TZ=Asia/Dubai node tools/safety-sim.mjs 100000 20261226
```

## 14. The year-long 100,000-client study: not done

It needs the same quiet Mac and at least 3 GB free. It compares `519dcd37` with this branch on the same made-up people, using `tools/study100k/run.mjs --pair`. It will give no evidence that real people stay longer.

## 15. The other phases, remaining risks, and advice

| Phase | Found |
|---|---|
| 7 Home and progress | Already in place: one main decision, scores and wins on Home, gentle return after a gap, choices after a goal, breaks and leaving without pressure. Covered by `journey-16-return-leave`, `return-rule`, `goal-retention-1218`, `v340-one-break`, `winstory`. Gaps fixed: rehab ticks and wins. Club challenge, club goals, club responses, comeback club and local updates stay off |
| 8 Prizes | Three places, exact scores, ties left to the coach, unknown plan share kept unknown, joining dates: `awards`, `codex-p8-awards`, `comprules`, `competition-tz-1219`. Deleted and stopped rehab give no advantage: `sa-activity-credit`. Weights unchanged |
| 9 Replay | Gaps, missing joints, no 3D, number table: `replay-gap`, `replay-pose`, `codex-p10-replay-fallback`, `perflab-replay-ui`, `ir-camera-rules`. One gap fixed: automatic recognition |
| 10 Experiment | Ready and off: [experiment-progress-line.md](experiment-progress-line.md) |

**Risks**

1. Without a clinician using Clinician mode, ankle and wrist members cannot formally finish. They can end the programme.
2. More people will be asked to see someone before starting rehab, because one "yes" to swollen joints is now enough.
3. The large runs may still find something.
4. The branch must be tested again after joining version 340.

**Advice: do not launch from this branch yet.** The code is ready to join version 340. Launch needs the privacy blanks filled, the large runs done, a phone check, and a decision on who gives the physiotherapist's approval.

**Follow-ups, not part of this work:** `ur-coverage` fails because "Carbs: the same every day." has no Urdu; `owner-inventory` fails because the live-skeleton storage names are not in its list; `alertness` expects older wording on the check-up page. All three were there before.
