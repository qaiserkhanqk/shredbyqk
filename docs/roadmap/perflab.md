# Performance Lab: five-star build-out

Branch `claude/5s-perflab`, built on `6204b280` (the five-star base). 22 December 2026.
Benchmarks: VALD (ForceDecks, NordBord, ForceFrame, SmartSpeed, VALD Hub), Output Sports and My Jump Lab, **from their
public feature sets as known to the builder, from memory; not re-checked online for this document**. Treat the
competitor columns as a reasonable picture, not as evidence.
Rule from the roadmap: this department is called **"built out"**, not "5/5". No score is awarded from code alone.

Nothing in this work changes a scoring formula, a guide band, a norm table, a position weight, a movement-check
threshold or the under-18 consent gate. Phone-camera numbers stay estimates: the app still says they have not been
checked against lab equipment, and the new screens repeat it.

## 1. What was already there (audit of the code, not a guess)

Read: `js/combine/` (combine, tests, screens, dropjump, flow, plates, bodyreport, ui), `js/jump.js`, `js/jumps.js`,
`js/trials.js`, `js/measure-quality.js`, `js/perflab.js`, `js/perflab-rules.js`, `js/perflab-ui.js`, and the headers
and exports of `js/coach-perflab.js`, `js/coachperf.js`, `js/coach-perf.js`, `js/sprint.js`, `js/sportsbio.js`,
`js/prolab.js`, `js/lab-ui.js`, `js/lab3d.js`, `js/lab-twophone.js`, `js/capture-timing.js`, `js/deep.js`,
`js/perflab-cloud.js`, plus the tests under `tests/combine*`, `tests/perflab*`.

| Area | What the code does | Where |
|---|---|---|
| Athlete Combine tests | Countermovement jump, 10 reactive hops (RSI), flying 10 m sprint, 5-0-5 change of direction, Nordic lower angle and single-leg jump left against right by camera; Yo-Yo, push-ups, dead hang, side plank and Copenhagen plank typed in. Quick check (3 tests and 3 questions) or the full list per sport. | `js/combine/combine.js`, `tests.js` |
| How the camera measures | Timing, not pixel distance: jump height from flight time with a fitted flight path; each result carries the frame rate and a "about ± cm" timing limit; a slow-motion clock check for uploads; good / fair / poor view label. | `js/jump.js`, `js/measure-quality.js`, `js/capture-timing.js` |
| Scoring | 0 to 100 against provisional guide bands (adult male and female), position weights, the #1 limiter, strengths. Under-16s are not scored against adult bands. | `js/combine/combine.js` `scoreTest`, `profile` |
| After a test | Result, what it means, an offer to add matching work to the programme; nothing changes without a yes. | `js/combine/flow.js`, `ui.js` |
| Failed and odd captures | "No result yet" with the reason; an implausibly low jump is held and asks for a re-test; movement checks refuse video filmed too slowly; every attempt is logged as practice, failed, held or accepted. **The log was drawn only in the Studio look.** | `js/combine/ui.js`, `js/trials.js` |
| Camera set-up guidance | Steps on every test card, filming tips before a jump is recorded, one line on which camera and slow-motion mode to use, six capture steps in the Studio look. | `js/combine/flow.js` `filmTips`, `ui.js` |
| Left against right | Single-leg jump gap in percent, legs paired only when tested the same day; sided lab results (NordBord, ForceFrame); a gap over 15% leads the limiter. Shown as one line on the test card. **History kept the gap only, not the two legs.** | `js/combine/tests.js` `asymmetryPct`, `ui.js` `slHopPair` |
| History | Every saved result is kept with its time (`S.combine.history`). **Shown only as "+x vs last" on the card and "first → latest" in the printed report.** No list of test days, no trend, no personal best. | `js/combine/ui.js` |
| Sport movement checks | Side-on or front-on screens for bowling, sprint, landing, lunge, punch, kick, split step; each threshold marked "study line" or "coaching guide"; whole-body report cross-checks a flag against the athlete's own tests. Only the latest check is kept. | `js/combine/screens.js`, `bodyreport.js` |
| Single-leg landing screen | Optional, cutting sports only, compared only with the athlete's own earlier screens and other leg; under-18s need a parent's agreement. | `js/combine/dropjump.js` |
| Lab equipment results | Force plate, NordBord and ForceFrame results by CSV import or typed in; tagged "lab". Column matching has not been tried on real export files. | `js/combine/plates.js` |
| Reports | Printed Combine report (PDF through the print sheet); "Share my profile" as text; whole-body report sent to the coach's queue. **No file export of the athlete's results.** | `js/combine/ui.js` `reportHTML`, `share` |
| Club test (coach first) | One side-on video → server joint angles → automatic draft → coach approves → athlete sees findings, programme, retest date and own progress. Squad overview, history and baseline against latest for the coach; squad CSV on the coach side. | `js/perflab.js`, `perflab-ui.js`, `coach-perflab.js`, `squad.js` |
| Consent | Adults agree before a video is sent; under-18s need a parent or guardian recorded by name; age unknown blocks the upload. | `js/perflab.js` `uploadGate` |
| Other labs | Sprint form check, gait, two-camera 3D lab, two-phone recording, live "pro view" overlay, deep analysis (server). | `js/sprint.js`, `gait.js`, `lab3d.js`, `lab-twophone.js`, `prolab.js`, `deep.js` |

## 2. Feature table against VALD, Output Sports and My Jump Lab

Competitor columns are from memory (see the top of this file). "Before" is the base commit; "Now" is this branch.

| Feature | VALD | Output Sports | My Jump Lab | Shred before | Shred now |
|---|---|---|---|---|---|
| How it measures | Force plates, dynamometers, timing gates | A worn sensor | Phone slow-motion video | Phone camera (timing and joint angles) | Same |
| Checked against lab equipment | Is the lab equipment | Published studies | Published studies | No, and the app says so | No, and the app says so |
| Jump height, reactive strength | Yes | Yes | Yes | Has | Has |
| Sprint and change of direction | Yes (gates) | Partly | Yes | Has (flying 10 m, 5-0-5; needs cones and a tripod) | Has |
| Force, power and rate of force | Yes | Partly (estimates) | Partly (estimates) | No force; one formula estimate of jump power, labelled | Same |
| Force-velocity profile | Partly | Yes | Yes | Missing | Missing |
| Bar speed for lifting | No | Yes | Yes | In Strength (`js/vbt.js`), not here | Same |
| Left against right | Yes, many measures | Yes | Yes | Partly: one gap line, latest only | Has: both legs, which is lower, the gap by test day, a note when the lower side swaps |
| Each athlete's history and trend | Yes | Yes | Yes | Partly: stored, shown as "vs last" only | Has: every test day, a trend line with a text alternative, change since the last day |
| Personal bests | Yes | Yes | Yes | Missing | Has: per test; a first result is not called a best; the left/right gap has none by choice |
| Test-retest spread shown to the user | Not known | Not known | Not known | Partly: a timing limit on each single result | Has: the athlete's own same-day spread, and every change said against the test's noise |
| Re-test timing | Coach decides | Coach decides | Coach decides | One line: "Retest in 4–6 weeks" | Has: per test, early / good time / due, from the existing 28 and 42 day rule |
| Re-test conditions | Protocol documents | Protocol guidance | Guidance | Missing | Has: a five-line "same way each time" list and an optional note (surface, footwear, legs) that flags a difference |
| Failed or poor captures | Operator sees the trace | Not known | Manual frame picking | Has in logic; log drawn in the Studio look only | Has for everyone: count, last reason and one fix after two unread in a row |
| Camera set-up guidance | Not needed | Not needed | Yes | Has | Has (unchanged) |
| Reference values (norms) | Yes, large database | Yes | Partly | Provisional guide bands only | Same |
| Coach-readable report | Yes (PDF) | Yes | Partly | Has (print): latest, band, first → latest | Has: adds results over time, bests, change against noise, left against right |
| Data export | Yes (CSV, API) | Yes | Yes (CSV) | Missing for the athlete; squad CSV for the coach | Has: one row per saved reading, plus the latest movement checks |
| Squad view, leaderboards | Yes | Yes | Partly | Partly: coach squad overview; no leaderboard | Same |
| Under-18 handling | Organisation's job | Organisation's job | None known | Has: parent consent gate, no adult bands under 16 | Has (unchanged; the new view draws no band for anyone) |

## 3. What was built

All logic is in new pure modules with their own tests. Shared files got thin hooks only.

| File | What it does |
|---|---|
| `js/perflab-history.js` | Reads the results the Combine already stores. Per test: every reading, one row per test day (best of the day; for the left/right gap, the last of the day), personal best, the athlete's own same-day spread, the change since the last test day with a call of "beyond the noise", "within the noise" or "not known", re-test timing, left against right, and recordings that were not read. Scores nobody. |
| `js/perflab-conditions.js` | The "test the same way each time" list and an optional note per test day (surface, footwear, how the legs feel). Says what differed between two test days. Never changes a result. |
| `js/perflab-export.js` | CSV (one row per saved reading; cells a spreadsheet could run as a formula are made plain text; no name in the file), a plain-text summary, and a table for the printed report. |
| `js/perflab-history-ui.js` | The "My results" card on the Combine dashboard and the view it opens. Saves only today's conditions note. |

Thin hooks:

- `js/combine/ui.js` (9 small edits): two imports; `mountPerfHistory` in `initCombine`; the card in the dashboard;
  the table in the printed report; `store()` and the lab save now keep both legs, the frame rate and the timing limit
  with each new history row (five call sites pass them). Older rows simply lack them.
- `js/app.js` (1 edit): `saveFile` is passed to the Combine so the CSV uses the app's own save path. The last line is
  unchanged.
- `sw.js`: four precache entries. The cache version was **not** bumped.
- `css/styles.css`: one block at the end.
- `package.json`: one unit test and one browser test added.
- `index.html`: not touched.

### What changes on the screen

1. **A "My results" card on the Athlete Combine**, under the profile. Before the first test it says there is nothing
   saved yet and opens the "test the same way" list. After that it counts tests, test days and personal bests, and says
   when re-tests are due.
2. **The "My results" view** (same screen, "Back to the tests" returns). For each test: the latest result with its
   date, source (camera, typed in, lab equipment) and frame rate; a "Personal best" mark; the change since the last
   test day in a sentence; a trend line; the same-day spread; when to re-test; "All test days" as a table.
3. **Changes are said against the test's own noise.** "+2.2 cm since last time: an improvement bigger than this
   test's own noise (about 2 cm)", or "+1.8 cm … inside this test's own noise, so treat it as no change yet", or, when
   nothing is known about the noise, no verdict and a prompt to test twice on one day. A best that beats the old one
   by less than the noise is labelled "Best so far", with a line saying so.
   A lab-equipment result and a camera result are never compared: the card says they were measured differently.
4. **Left against right**: both legs, which is lower and by how much, the gap by test day, and a line when the lower
   side has swapped since last time. The "usual target" sentence is the Combine's own, repeated word for word.
5. **Test the same way each time**: five lines, and three optional chips for today (surface, footwear, legs). If the
   note differs from the last test day, the test card says so ("surface: grass then, gym floor now").
6. **Recordings not read**: for every look of the app, not only Studio: how many, the last reason, and one filming fix
   after two unread recordings in a row.
7. **Share or keep a copy**: save as a spreadsheet (CSV), copy a summary, print the report. The printed Combine report
   gains "Results over time" and "Left against right".

### Lines used and where they come from

| Line | Value | Basis |
|---|---|---|
| Re-test "early / good time / due" | 28 and 42 days | The Performance Lab's existing rule (`RETEST` in `js/perflab-rules.js`, marked [J] there) and the Combine's existing "4–6 weeks". Not a new number. |
| "A change inside the test's noise is not yet a change" | principle | Hopkins WG. Measures of reliability in sports medicine and science. Sports Med 2000;30(1):1-15. PMID 10907753 (found on PubMed on 22 Dec 2026; the paper itself was not re-read). |
| How the noise is estimated | the larger of the athlete's own same-day spread and the two recordings' timing limits added together | **[J]** our judgement; the cautious choice. It is not the "typical error" calculation from the paper. |
| Same-day spread needs | 1 day with two or more readings | **[J]**; the screen says "from 1 day". |
| Decimal places | 5-0-5 times are shown to 0.01 s in "My results" (the Combine card still shows 0.1 s) | display only; no stored value or score changes. |
| Day's value | best reading of the day; for the left/right gap the last reading | **[J]** (best-of-attempts is common practice; picking the smallest gap would flatter). |
| Filming fix after | 2 unread recordings in a row | **[J]** |
| No verdict across sources (lab equipment, camera, typed in) | rule | **[J]**: like with like only, the same rule the rehab range readings use. |
| "The gap may be within test-to-test noise" when the lower side swaps | wording | **[J]**, said as a possibility. |
| Test-the-same-way list | wording | **[J]**, general testing practice; no number in it. |

## 4. Tested

Commands (from the worktree):

```
NODE_PATH=/Users/qaiserkhan/shredbyqk-device/node_modules TZ=Asia/Dubai node tests/perflab-history.test.mjs
/private/tmp/claude-501/s/487708574527/scratchpad/run-browser.sh "$PWD" tests/perflab-history-ui.cjs Asia/Dubai
```

| Test | Result |
|---|---|
| `tests/perflab-history.test.mjs` (new, unit) | 90 checks, all pass |
| `tests/perflab-history-ui.cjs` (new, browser) | 39 checks, all pass (Chromium, Asia/Dubai), including an axe-core audit of the view (WCAG 2.1 A and AA): no findings |
| Existing unit tests around this code: `combine`, `combine-body`, `combine-dropjump`, `combine-flow`, `combine-quick`, `combine-report`, `combine-screens`, `perflab`, `perflab-pairing`, `perflab-weaklinks`, `perf-camera`, `optimise`, `coachperf`, `plates`, `sprint`, `labs`, `qk-labs`, `syntax` | all exit 0 |
| `tests/sw.test.mjs`, `tests/sw-update.test.mjs` | pass (13 and 33 checks) |
| Existing browser tests on the Combine | `tests/combine-dropjump.cjs` 26 checks, all pass; `tests/sport-levels.cjs` 24 checks, all pass. `perf-lab.cjs`, `athlete-lab.cjs`, `perflab-ui.cjs`, `coach-perf-ui.cjs` and `labs-ui.cjs` were not run |

No existing test was changed.

## 5. Still missing

- **A check against real equipment.** No camera number here has been compared with a force plate, timing gates or a
  jump mat on real people. Until then every result is an estimate and the guide bands stay provisional.
- **Reference values from real athletes.** The guide bands are rounded ranges, not a database. Competitors' norms come
  from very large data sets.
- **Force, rate of force and true power.** A camera cannot measure force. Only a formula estimate of jump power exists.
- **Force-velocity profile** (jump and sprint). Buildable in code, but it would add new formulas that need the
  equipment check first, so it was left.
- **Typical error worked out properly** (from repeat pairs across many athletes, per test and per frame rate). The
  app shows each athlete's own spread instead.
- **History for movement checks.** Only the latest check per movement is kept, so there is no trend for them. The
  CSV carries the latest one.
- **The single-leg landing screen is not in the CSV.** It has its own under-18 rule; it stays on the Combine screen
  and in the printed report, where that rule is applied.
- **A conditions note for a past day.** The note can be set for today only.
- **Squad leaderboards and a multi-athlete export for the Combine.** The coach has a squad overview for the club test
  only.
- **The older stand-alone tests** (sprint form check, gait, 3D lab) are not in "My results". Only Combine tests and
  jumps are.
- **Demonstration video** for each test.

## 6. Not verified

- Nothing was run on a phone. The CSV save uses the app's existing share-or-download path; on the iPhone app that
  path was not exercised here.
- A real camera recording was not used: the browser test seeds results and saves a typed-in and a lab result through
  the real buttons. The hook that keeps the frame rate and timing limit with a filmed jump is checked by reading the
  code in the unit test, not by filming.
- The competitor columns are from memory.
- The PubMed record for the Hopkins paper was found by search; the paper's text was not opened.
- Printing was checked by reading what is sent to the print sheet, not by producing a PDF.
- Screen-reader behaviour beyond what axe-core checks (the view passed axe-core in the test run).
- Whether the app's account sync carries the new conditions note to the server with the rest of the Combine state
  was not traced. The coach summary (`js/coachperf.js`) sends numbers only and does not include it.
- The full unit suite and the other ~150 browser tests were not run on this branch; only the files listed above.

## 7. Needs QK

1. **Accuracy session with real equipment.** Ten or more athletes, each test filmed on the phone while a force plate,
   jump mat or timing gates record the same attempt. This is the one thing that moves the lab from "estimate" to
   "checked", and it sets the true noise per test and per frame rate.
2. **Agree the "noise" rule** in section 3 (own same-day spread, or the two timing limits added, whichever is larger).
   It is cautious: at 30 frames a second almost no jump change will count. Say if you want it looser or tighter.
3. **Agree the day's value** (best of the day) and that the left/right gap gets no "personal best".
4. **Review the five "test the same way" lines** and the three note choices (surface, footwear, legs).
5. **Guide bands and position weights** are still provisional and marked for your review in the code (unchanged here).
6. **A real export file from VALD or Hawkin equipment**, to try the lab import against (unchanged here).
7. **Decide whether athletes' results over time should reach the coach dashboard.** Today the coach gets the latest
   scores only; history, bests and the CSV stay on the athlete's phone unless they send them.
8. **Merge and release**: nothing was pushed, deployed or installed. The cache version in `sw.js` needs its bump at
   merge time.
