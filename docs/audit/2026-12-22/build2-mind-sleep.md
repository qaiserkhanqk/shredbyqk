# Build round 2: Mind, Sleep and Recovery, cycle content

Branch `claude/5s2-mind-sleep`. Written 23 Dec 2026 by the Mind and Sleep build helper (Claude).

## Ranked gap list (written before building)

Each gap was checked in the code first. "Already there" means the audit's gap was closed in an earlier round.

| # | Gap against the leaders | Checked | What was done |
|---|---|---|---|
| 1 | Mind has few tools next to Headspace and Calm. The gap is content. | True. Mind had worry time, grounding, three good things, a journal, breathing and a wind-down. No thought record, problem solving, muscle relaxation, activation or values. | A library of 12 tools on its own screen, each with what, how long, steps, when to stop and a "Why?" with a source that was opened. Six run in a timed guide. |
| 2 | No multi-day programmes (Sleepio, Headspace courses). | True. | Two programmes: a 7-step stress reset and a 2-week sleep reset. No days counted. Limiting time in bed is built and switched off for review. |
| 3 | "What helped" only reordered Help now. It did not know the time of day or the library. | True. | One tool is shown first: today's programme step, else what she said helped (by part of day), else a usual pick. One line says why. Two undo paths. Silent while the care card is up. |
| 4 | Sleep has numbers but no single takeaway; "sleep debt" missing. | Partly. Regularity and "against your usual" were already there. No takeaway, no owed figure, no short-night offer on the Sleep screen. | One takeaway sentence, sleep owed against her own usual, and a short-night offer that links to the check-in. |
| 5 | WHOOP, Oura and Garmin not connected. | True. Apple Health and Health Connect only. | Client connection, mapping, consent and disconnect built to each provider's published contract. Switched off: no keys and no server exist. |
| 6 | Recovery and today's offer can disagree with no explanation. | True. | One line, on the Sleep screen and the Recovery detail. QK's Recovery rule is untouched. |
| 7 | Cycle shows today well but not her own history (Clue, Flo). | Partly. Cycle length range and premenstrual patterns existed. "What helped" for cycle days did not. | Her own history block, "I tried this" and "did it help", kinder no-period states, perimenopause and postpartum checked end to end. |
| 8 | Audio content (Calm's main asset). | True, and not closed. | Steps can be read aloud by the phone's own voice through the app's existing speech. No recorded audio was added. See "What code cannot do". |
| 9 | Mind is 3.2 phone screens long. | True, owned by the ease helper. | No height added to Mind. The entry is one tile inside the existing "Mind tools" fold. A separate row was tried first and took Mind to 2.55 screens, over the 2.5 limit, so it was moved. Everything else is on the new screen. |

## What was built

Files: `js/mind-lib.js`, `js/mind-lib-ui.js`, `js/mind-learn.js`, `js/mind-paths.js`, `js/sleep-insight.js`, `js/wear-cloud.js`, `js/wear-cloud-ui.js`, `js/cycle/insight.js`; edits in `js/sleep-ui.js`, the cycle screens, and one line in `js/lg-ui.js`.

Thin edits to shared files: `index.html` (the `#mindlib` screen, `#wearCloud`), `js/brainui.js` (one tile in the Mind tools fold), `js/health-ui.js` (forgetting health data also drops wearable sign-ins), `js/store.js` (two new stores listed), `js/app.js` (two imports, two inits, two render calls), `css/styles.css` (one block at the end), `sw.js` (precache list only; CACHE not changed), `package.json` (tests), `js/owner.js` (`mindLib`, `wear`), `js/cloud-config.js` (empty `WEAR`), `js/me-sections.js` (`#wearCloud`).

New stored keys: `S.mindLib` and `S.wear`. Both are in `js/owner.js` and in the "never leaves the phone" list of `tests/privacy-payloads.test.mjs`.

## Sources opened (PubMed, 23 Dec 2026)

35623448, 36624160, 38281450, 40519356, 39119056, 36913269, 24936656, 29331596, 37585888, 29058942, 26054060, 39504928, 37573859, 33144349, 37738616. Each is quoted in our own words in `js/mind-lib.js` `SOURCES`, with its limits.

Marked as judgement, not cited: grounding, the values prompt, the three reframing questions, tense and release seconds, morning light, caffeine timing, naps, the parts of the day, the 1-hour marks for sleep owed and a short night.

## Waiting for a clinician

`mind.sleep.restriction` (see `docs/clinical-review/mind.md`). Six cycle-insight rules (see `docs/clinical-review/cycle.md`). No reviewer is named anywhere.

## Tests run (23 Dec 2026, Asia/Dubai)

- Full unit run (`test:unit`): 600 files passed, 0 failed of 600.
- New unit files: `mind-lib` 82, `sleep-insight` 29, `wear-cloud` 103, `cycle-insight` 84, `cycle-modes-e2e` 605. All pass.
- Browser, through the shared lock: `mind-lib-ui` (53 checks), `sleep-ui`, `mind-plus-ui`, `mind-choice-1215`, `mind-checkin-1215`, `mind-recent-1217`, `helpnow-ui`, `me-sections-ui` (20), `cycle-insight-ui`, `nav-route-ui` (73), `ux-fold-ui` (21), `screens-flow`, `text-scan`, `ease-audit` (644), `ease-ui` (22, Mind under 2.5 screens), `e2e` (378). All pass.
- `first-screens`: one failure, "375×667 Training rest day: its button is above the tab bar" (button bottom 570, bar 567). This branch does not touch Training. The ease helper's notes list it as closed on their branch.
- Not tested in a browser: the wearable connect and return flow (no keys or server exist). Not tested on a phone: anything.
