# Codex regression brief: follow-up

23 December 2026. For QK. Three items the integration session asked for after the first report ([README.md](README.md)).

Nothing here was pushed, deployed or put on a phone. The cache number was not changed.

This branch now includes `claude/five-star` at cache v330 (a plain merge, no rebase).

## 1. The release gate

The file that publishes the web app (`.github/workflows/pages.yml`) had three faults. They are fixed in the file only.

| Fault | Now |
|---|---|
| The tests ran without installing what they need, so `npm test` could not pass | Both jobs install from the lockfile (`npm ci`) and install the browser |
| The browser job installed Playwright 1.49.1; the app's own file says 1.65.1 | It installs the version the lockfile names |
| The app was published without waiting for the browser tests | The publish job waits for the browser job to pass |

What was not changed: what starts a publish (a push to `main`, or by hand), and no secret was added.

One addition you should know about. After the tests, the publish job puts the files back exactly as committed. Without that, the test tools and rewritten screenshots would have been published with the app.

The checks for this (H06, H07, H09, H10) now pass. H04 and H04b, the privacy policy placeholders, are still open on purpose. They were not filled.

**Limits.**

- This was checked by reading the file and by the repository's own static check. It has not run on GitHub.
- The gate is now real. The next push to `main` will publish only if every unit test and every browser test passes on GitHub's Linux machines. The browser tests have never run there. Expect the first run to need attention.
- The publish job runs the browser tests a second time (its `npm test` includes them). That is slower, not wrong.

## 2. Start-up time on a slow connection

The timing tool had never produced a number. The cause was not the order of sign-up steps. Since 21 December the short sign-up is on by default. The tool starts its own browser, met the short sign-up, and waited for a body-measurements step that is no longer shown. It now walks the sign-up as shipped.

Two smaller repairs to the tool: its "classic" rows were silently measuring Studio, because Studio is now the default look; and it now writes the computer's load into the result.

**Conditions.** A browser on this Mac pretending to be a phone: 390 by 844 screen, processor slowed four times, "slow 4G" (150 ms delay, 1.6 Mb/s down). Five runs each. The Mac's load was between 2.9 and 6.5 for the whole run (8 cores), sampled every 15 seconds. This is not a phone result.

"First useful action" means the time from opening the app to the first control on Home that can be tapped.

| | Raw runs (seconds) | Median | Worst |
|---|---|---|---|
| First-ever open, Studio | 49.9, 50.2, 50.0, 49.7, 49.9 | 49.9 | 50.2 |
| First-ever open, classic | 49.9, 50.2, 49.9, 49.7, 49.6 | 49.9 | 50.2 |
| Return visit, Studio | 2.21, 2.20, 2.21, 2.33, 2.29 | 2.21 | 2.33 |
| Return visit, classic | 2.34, 2.25, 2.29, 2.21, 2.36 | 2.29 | 2.36 |

Raw file: `startup-slow4g.json`.

**What this means.**

- A return visit meets the five-second target, with room to spare. The app's files are already on the phone.
- A first-ever open on the web, on a slow connection, takes about 50 seconds. It does not meet the target. The five runs agree to within half a second, so this is the download, not the processor: the app fetches most of its code before Home can be used.
- On 20 December the same measurement gave about 42 seconds. So the first open has become about 8 seconds slower in three days, as features were added.
- My reading, not a measurement: in the iPhone app the files ship inside the app, so the first open there should be nearer the return-visit figure. That needs a phone to confirm.

Nothing was changed to make the first open faster. That is separate work (load only what Home needs first) and should be planned, not slipped in here.

An earlier run in this session read 51.9 seconds, but the Mac's load rose to 127 during it. It is not a result and is not used.

## 3. Who reads the cohort report

Since Phase 6, a withheld figure in the cohort report has no number: its count and rate are empty. A screen that printed the fields directly would show "null" or "NaN".

- Every file in the app, the coach desk, the tools and the server code was searched. **No coach screen and no export reads this report yet.** One tool does: the 100,000-person study report.
- That tool printed the raw object, so a withheld figure would have appeared as `"num":null`. It now prints words.
- There is now one shared wording for any future reader (`measureText` in `js/cohort.js`): "12 of 20 (60%)", "withheld to protect a small group (of 20)", "not finished yet" or "not available".
- A new test (`tests/codex-cohort-readers.test.mjs`, 17 checks) covers every state a figure can be in. It also keeps a list of the files that read the report, so the day someone adds a coach screen for it, the test fails until that screen is checked.

## Tests

| | Dubai | Karachi |
|---|---|---|
| Unit files run, one at a time | 676 | 676 |
| Passed | 676 | 674 |

- The two Karachi failures are the two study files that refuse to run outside Dubai time by design.
- All 728 files parse.
- The food-weight failures from the first report are gone: they were fixed on five-star.
- Two files failed during the run and pass now:
  - `journey-16-return-leave` (new on five-star) matched the old wording of `js/app.js`, which Phase 6 had moved. So it was failing on five-star too. The check now calls the real function instead and is stricter. Dated note in the file.
  - `greycard-cli` failed once because my Dubai and Karachi runs shared a temporary folder. It passes alone in both zones.
- The ten new Codex test files (280 checks) pass in both zones.
- No browser test was rerun in this follow-up. The three items did not change any screen.

## Commits

| Commit | What |
|---|---|
| `f0014d6f` | Release gate |
| `18285cb3` | Cohort report readers |
| `8c94c4a7` | Start-up timing tool |
| `f67c2fdf` | The journey-16 check |
| (last) | This note and the raw timing file |

## Still open

- The privacy policy placeholders (17). A release dependency.
- The release gate has not run on GitHub.
- First-ever open on a slow connection: about 50 seconds, and growing.
- No phone measurement of anything.
