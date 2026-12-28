# Mind tab and Digital Twin: items 1 to 6 (26 December 2026)

Branch `claude/mind-twin-checks-7aa874`, on top of `a7d85d83` (`claude/v340-fixes`). Synthetic people only. Nothing was
pushed, installed or deployed, and the cache version was not changed.

"Failed before" means the check was run on the old code and failed there.

| Problem in the brief | Result | Failed before |
|---|---|---|
| The Twin said "No action needed." beside five low-mood days | Confirmed, fixed. It now says "Mood check-in recorded." The care card and Help now are unchanged | Yes, unit and browser |
| A missed cue was scored as a 5-second tap (Mind) or 30-second tap (Vitals) | Confirmed, fixed. No tap means no result, baseline, streak or "done today" | Yes, browser |
| A 400 ms tap was a lapse in one check and not the other | Confirmed. They stay two separate checks, each with its own version and its own limit | Seen in the brief's replay |
| A 2-minute check was compared with 3-minute ones | Confirmed, fixed. Only the same length and version are compared | Seen in the brief's replay |
| The Vitals touch test was saved as "camera" | Confirmed, fixed | Yes, browser |
| Symbol Match counted timer ticks, so a tap at 92 s could count | Confirmed, fixed. The clock is read on every tap | Yes, unit and browser |
| Empty and interrupted runs were saved as 0 | Confirmed, fixed. Nothing is saved | Yes, unit and browser |
| A starting score of 0 hid any change | Confirmed, fixed | Yes, unit |
| Several tries on one day looked like a trend | Confirmed, fixed. One result a day is compared | Yes, unit |
| "Short sleep is the commonest reason" | Confirmed, removed | Yes, unit |
| A changed mood kept its old time | Confirmed, fixed. Changing only a note moves nothing | Yes, unit |
| A mood with no saved time was shown as "now" | Confirmed, fixed. It stays unknown | Yes, unit |
| Focus tapped after midnight went to yesterday | Confirmed, fixed. An open page also moves to the new day by itself | Yes, browser |
| A past day showed the latest night's sleep | Confirmed, fixed | Yes, unit and browser |
| Two different things were called "focus" | Confirmed. The task result is now `choiceAccuracy` (%). The 0 to 10 rating keeps its name. Never converted | Yes, unit |
| "Attention practice" opened a hidden panel | Confirmed, fixed. The card is in view with the focus on Start | Yes, browser |
| Coach reports were filtered by a list of private words | Confirmed, fixed. The copy is rebuilt from approved figures (`js/report-share.js`) | Yes, unit |
| Results must stay out of the daily decision | Already true. A test now proves it (`tests/mind-no-decision.test.mjs`) | Not a fault |

Nothing in items 1 to 6 failed to reproduce.

## Found on the way
Resting heart rate, read from Apple Health, was one of the figures in the coach's monthly report. `privacy.html` says heart
rate is never sent to a coach. It is now left out of the coach copy and the social card. A coach who already has an older
report keeps it until the phone next syncs.

## Tests changed on purpose (dated in the file)
- `tests/brain-lab.test.mjs`: a miss is a miss, and no valid tap gives no score.
- `tests/coach-privacy.test.mjs`: it expected two harmless sentences to be copied. No sentence is copied now.
- `tests/twin-ui.cjs`: it switched panels by hand first, which hid the shortcut fault.

## Checks run
- 53 related unit test files: all pass in Asia/Dubai and in Asia/Karachi.
- `tests/mind-twin-ui.cjs` (new): support, alertness, tasks, focus and shortcut parts.
- The named browser files: `braincheck-ui` 21 of 21, `twin-ui` 33 of 33, `twin-home-ui` and `atlas-retired-ui` all pass.
- `studio-health-ui` did **not** finish as written. It stopped at the 30-second page limit, twice. The first page took 71 s on the old code and 56 s on this branch with that test's software-drawn 3D, and about 3 s on both without it, so the cause is the busy Mac. The test was not changed. From throwaway copies: 32 checks passed, then the knee 3D view stalled (0.4 frames a second); and every part without 3D passed, 56 of 56, Brain included. Not checked: the nerve cell, heart and reduced-motion 3D views, and the rest of the knee view.
- `tests/e2e.cjs` and `tests/longevity-clinic-ui.cjs` touch these screens too. They were read, not run.

The full suites were not run, as asked.

## Still open or not checked
- No real phone was used. Touch and screen delay were not measured, so every new alertness result is saved as "timing not checked". Speed Flash timing was not measured.
- Baselines start again after this update. Old results are kept, but not mixed with new ones.
- One valid tap is enough for a result (`MIN_TAPS = 1`). That is a judgement, not a cited figure.
- Hiding the app stops a check. A pop-up over the app does not.
- The wording "Mood check-in recorded." needs a qualified local reviewer. No review register was filled in.
- The new short messages in the brain tasks have no Urdu yet.
- "New phone, start again" for the alertness checks was not built. It belongs with the Mind page redesign.
- Held and not built: items 7, 8 and 9.

## Roll back
Revert this branch's commits with `git revert a7d85d83..claude/mind-twin-checks-7aa874`. Saved results stay readable: the new fields are extra ones that the older code ignores.
