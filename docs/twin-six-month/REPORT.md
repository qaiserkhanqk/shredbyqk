# Six-month Twin: report

Written 27 December 2026. Branch `claude/twin-six-month-5bffb5`.
Base commit `519dcd37`. Last code commit `8c733ca3`; this report is the commit after it.
Nothing was pushed, merged, deployed or installed. All data in tests and pictures is made up.
What version 340 already did is in [STATUS.md](STATUS.md).

## What a member sees now

| New | Where |
|---|---|
| "What's up to date?" | Home, Why today?, once joined-up planning is agreed |
| Week total beside "I have less time today" | Home, Why today?, I have less time today |
| Walking and bedtime sums | Review my body, Explore a training schedule |
| Six months | Longevity, Six months |
| Organs, with saved blood results as text | Longevity, Organs. Also a link at the foot of Review my body |
| How to take a body photo, a hint if it is dark, delete all | Progress, photos card |

Pictures: [Organs](screens/organs.png), [Six months](screens/six-months.png), [What's up to date?](screens/up-to-date.png).

## Faults fixed on the way

- A "What if?" preview was saved into live data before it was accepted. It no longer is.
- A changed offer with the same ID could be accepted. It is now refused.
- A suggestion that mixed a model's words with one measured fact ranked too high.
- A missing telomere unit was filled in as "kb". It now says the unit is not stated.

## Sections

| Section | Outcome |
|---|---|
| 1. One decision everywhere | Built and tested |
| 2. Organs and saved results | Built and tested. "Open blood results" opens the results screen, not the single row |
| 3. Body view over time | Was mostly there. Photo guidance and comparison notes added. No automatic body outline or framing check from the picture |
| 4. Safe "What if?" | Built and tested |
| 5. Six-month plan | Built and tested |
| 6. Specialist reports | Full workflow with made-up reports in a test harness. Real intake is off. See [SPECIALIST.md](SPECIALIST.md) for the activation table |

## The 14 cases

"Unit" is a test of the rules. "Browser" is headless Chromium at phone size. Nothing was run on a real phone.

| Case | Outcome | Evidence |
|---|---|---|
| 01 New member | Pass | Unit: tw6-six. Browser: tw6-ui |
| 02 Poor night and rehab limit | Pass | Unit: decision-v2, activity-gate, rehab-stop, tw6-decision |
| 03 45 to 20 minutes | Pass | Unit: tw6-decision, codex-p3-stale-offer. Browser: decision-time |
| 04 Two draws in one day | Pass | Unit: tw6-organs. 2,000 journeys |
| 05 Nine blood markers | Pass, unchanged | Unit: lg-core |
| 06 Result needing attention | Pass, unchanged | Unit: lg-core, twin-coord, lg-privacy |
| 07 Viewer and text | Pass | Unit: tw6-organs. Browser: tw6-ui, organ-records-ui |
| 08 Fallbacks | Partly checked | Browser: blocked 3D file, dark photo, delete all. Camera refusal and an older phone were not run |
| 09 Dates, breaks, missed months | Pass | Unit: tw6-six. 2,000 journeys |
| 10 Specialist gate | Pass | Unit: tw6-specialist, each safeguard removed alone |
| 11 Raw DNA | Pass | Unit: tw6-specialist, tw-genetics-upload, bloods2-guard |
| 12 Specialist comparison | Pass, harness only | Unit: tw6-specialist |
| 13 Withdrawal and deletion | Pass, harness only | Unit: tw6-specialist. The app has no real store to test |
| 14 New screens switched off | Pass for Organs and Six months | Browser: tw6-ui. The other additions sit inside existing screens and have no switch of their own |

## Counts

| Check | Passed | Failed | Not run |
|---|---|---|---|
| Unit suites, Asia/Karachi | 35 of 36 | 1, old | |
| Unit suites, Asia/Dubai | 35 of 36 | 1, old | |
| New unit tests, both zones | 49 | 0 | |
| File syntax, Asia/Dubai | 821 files | 0 | |
| Browser suites | 11 of 12 | 1, old | |
| Seeded journeys, seed 20261218 | 2,000 clients, 121,328 checks on the new paths | 0 | 100,000 run |
| Full unit chain and full browser suite | | | Not run, waiting for 340 to finish |

The 21 baseline suites passed before and after, in both zones.

Journeys: 46 of the 2,000 are under 18 and are left out of the body review checks. No failing seeds.

## Known issues

- `ur-coverage` fails on one line that is not mine: `js/nutrition-targets.js` line 208, "Carbs: the same every day." It failed on the base too.
- `studio-health-ui` could not load its first page in 30 seconds. The untouched base failed the same way, side by side. So its check of the Longevity tiles has not run with the two new tiles.
- The Mac was very busy. `organ-layer-ui` and `train-flow` timed out once each and then passed. `train-flow` gave 131 checks on both the base and this branch.
- All new Urdu is a draft. An Urdu speaker needs to read it.
- The reasons a blood test sits under an organ cite MedlinePlus. No clinician has reviewed them.
- Limits marked [J], such as photo brightness, are judgement.

## For whoever joins this into 340

- Tests changed on purpose, each with a dated comment: `gut-organs-bowl`, `lg-privacy`, `organ-records-ui`. No safety check was removed.
- Small edits to shared files: `js/app.js`, `package.json`, `sw.js`. The cache version in `sw.js` was not changed, so it needs its usual bump.
- Added to shared files: `js/ur-cards-dict.js`, `js/longevity-ui.js`, `js/photos.js`, `js/photos-ui.js`, `tests/lib/js-strings.mjs`.

## Going back

- Switch off one screen: set `organList` or `sixMonths` to `false` in `js/lg-flags.js`. A saved six-month plan can still be deleted.
- Undo everything: `git revert 519dcd37..claude/twin-six-month-5bffb5`. A saved plan would stay in `lg.six`. How an older version treats it was not tested.
