# QK Studio: Coach, Help, Reader, Quran, Performance Lab and performance (20 Dec 2026)

Area `coach-rest-perf`, branch `claude/st-coach`. Brief: `QK-Claude-Master.md` §06 (Performance Lab), §10, §11 (one coach,
one next action), §12 (production engineering), §13 (Coach and Regression journeys) and the appendix rows for `talk`,
`help`, `reader`, `quran`, `perflab`, `lab`, `combine`, `gait`, `scan`, plus the coach desk (`coach.html`, desktop).

Everything is behind the existing Studio gate (`?qkTheme=studio` or the `studioShell` launch switch, off). With the gate
closed nothing below runs: the classic look is unchanged, `css/studio-coach.css` is never requested (browser-tested).
All numbers and screenshots are **browser emulation** (headless Chromium on this computer), never device results.

## Route table

| Route | Status | Primary action | Data source | Flag | Test | Outstanding dependency |
|---|---|---|---|---|---|---|
| `talk` (Coach) | working | Ask QK about one of your own records ("About your day"), or type to Muhammad | the person's own stored records, read at answer time (`js/askqk.js`); research from `js/knowledge.js` | Studio gate | `tests/askqk.test.mjs`, `tests/studio-coach.test.mjs`, `tests/studio-coach-ui.cjs`, `tests/talk-entry-ui.cjs` | Ask QK buttons on Nutrition / Train / Bloods / Brain belong to their helpers: they add `data-askqk="meal:<id>"` etc. (the shared handler is in place) |
| `help` | working | Call (998 in the UAE, 1122 in Pakistan; the person's own country first when set) | `js/helpnow.js` reviewed list (checked 6 Dec 2026), in the app's own files | Studio gate | `tests/studio-coach.test.mjs`, `tests/studio-coach-ui.cjs` (offline) | none |
| `reader` | working | Play / read the surah where you left off | `js/reader.js` (reading position, size, translation unchanged) | Studio gate | `tests/studio-coach-ui.cjs` (opens), screenshots | none |
| `quran` | working | One learning or revision step | `js/brainui.js` `renderQuran` (unchanged) | Studio gate | `tests/studio-coach-ui.cjs` (opens), screenshots | none |
| `perflab` | working (coach review is a person) | Film one side-on video for your coach | club db (local demo on this phone, or the club server) | Studio gate | `tests/perf-lab.cjs`, `tests/studio-coach-ui.cjs` | the analysis server is not switched on: Studio says "Not available yet" instead of the classic sample result with invented numbers |
| `lab` | working (prototype grade) | Film with two phones | two-camera reconstruction (`js/lab3d-calib.js`) | Studio gate | `tests/studio-coach.test.mjs` (wiring); no camera in headless browser | needs a real two-phone recording to see the withheld/accepted screens |
| `combine` | working | Film one test | `S.combine`, `S.jumps`, trial log `S.trials` (`js/trials.js`) | Studio gate (practice switch Studio-only) | `tests/studio-coach.test.mjs`, `tests/studio-coach-ui.cjs` | none |
| `gait` | working | Film a walk or run | `S.gaits` (now also the treadmill pace when given) | Studio gate | screenshots; unit wiring | none |
| `scan` | working | Take a front and a side photo | `js/bodyscan.js` | Studio gate | `tests/studio-coach.test.mjs` | none |
| `coach.html` (desktop) | working | the coach's own queue (unchanged) | unchanged | same gate (`?qkTheme=studio` / switch) | screenshots at 1024 and 1280 | none |

## What was built

### Coach (`talk`) and "Ask QK"
- **One assistant, reused.** The Studio page is a branch of the existing `renderTalk` (`js/talk-ui.js`): the same ids,
  handlers, Help-now-first card, promises, coach messages, four ways (now under "Other ways QK can help"), memory line and
  Muhammad (`js/chatbot.js`, `js/chatui.js` with its consent and supplement dose gate). No second engine, no new tab.
- **Ask QK from an item** (`js/askqk.js`, pure). A button anywhere carries only a reference:
  `data-askqk="meal:<entry id>"`, `exercise:<at>|<exercise>`, `result:<test>@<sample time>`, `checkin:<YYYY-MM-DD>`.
  Nothing else is passed: no value, name or note. The click handler is document-wide (`initTalk`), so other helpers'
  pages only add the attribute.
- **Checks before reading.** (1) The reference holds the account it was made for (`owner.accountKey`); a different or
  signed-out account opens nothing ("This item belongs to another account on this phone"). (2) Results (bloods) and
  check-ins (mood) are private: QK reads them only after "Use this record", for that one question; nothing is stored, so
  the next question asks again. Then the current record is read, so a correction or deletion changes the answer at once.
- **Three separate sections**: "Your record" (each line with its date and where it came from: food log, confirmed photo,
  confirmed by you, reviewed by a clinician), "How QK calculated this" (the arithmetic, e.g. `2,000 − 830 = 1,170 kcal
  left`), "Research" (knowledge entries with their source and evidence strength, or `NO_EVIDENCE` "I don't have
  evidence on file for that, so I won't guess"). A "Not on file" box lists what is missing (no target, an entry without
  calories counted as unknown not zero, no lab range, nothing earlier to compare).
- **Never a diagnosis or a dose.** Results are compared only with the range printed on the person's report (or said to
  be the typical range, with a prompt to add the lab's); an urgent result shows the existing `bloods.assess` urgent text
  first. Check-ins say "your own ratings, not a measurement of your brain".
- **Human vs automated**: every Ask QK answer carries "Automated · Written by the app, not by a person." (`talk.js`
  `AUTOMATED`); a coach's message carries "A person · written by your coach, not the app".
- **No sample text.** "About your day" lists up to three questions, each about a real record of the person's own (the
  latest meal today, the latest loaded set, the latest check-in). With none: "Log a meal, a set or a check-in…".
- **Back to the same item.** "Back to Nutrition" uses the app's own back stack (scroll and focus come back), then puts
  back any unsaved typing on that screen (text, ticks). Rest timers run on their own clock in `js/app.js` and are never
  touched by this path.

### Help now (`help`)
- Studio layout (`studioHelpHTML` in `js/helpnow-ui.js`): one call block first, then "Tell someone you trust", "Stay here
  for a minute", "Let QK know". Four blocks; other countries one quiet step down ("Somewhere else?"). Same reviewed list
  and logic: the person's country first, else UAE 998/999 and Pakistan 1122/15 together; Urdu line kept.
- Works with no network, no account, no assistant and no payment (browser-tested offline; unit-tested that the Studio
  block never calls the assistant, the network or membership).

### Reader and Quran memory
- Calm Studio styling only (`css/studio-coach.css`): wider line height for Arabic, ivory text, 44 px verse buttons, a
  readable English column. The reader's own size setting (`--rd-size`), translation toggle and "continue reading"
  position are untouched (no font size is set on verses; a unit test checks it).

### Performance Lab, 3D Lab, Combine, Movement tests, Body scan
- **Combine capture card (Studio)**: the camera steps in order — set up, countdown, record, playback, confidence, retake
  — a "Practise first (nothing saved)" switch, and the attempt log in three groups that never mix: accepted results, not
  read (with the reason; a held "please re-test" jump is listed here too), practice (not saved).
- **Trial log** (`js/trials.js`, `S.trials`, last 60): every combine attempt, in both looks, is logged as practice /
  failed / held / accepted with its reason and the recording-quality score ("good / fair / poor view" — the view, not an
  accuracy). A practice attempt is worked out exactly as usual and then everything it stored is put back.
- **3D Lab**: in Studio a two-camera test whose camera set-up could not be measured shows **no 3D result** (no table, no
  viewer, nothing saved to history or the squad), only the reason and how to retake. Fixed in both looks: an assumed
  set-up used to earn the "Two-camera 3D" viewer label because its description line is non-empty; now only a measured
  set-up does (`calibPassed`).
- **Performance Lab (club test)**: four plain steps (agree, film, read, coach review by a person). Queued ("Waiting for
  the server"), uploaded ("with your coach"), and returned (the coach's notes) stay separate as before. With the server off,
  Studio shows "Not available yet" instead of a sample result with invented numbers.
- **Unsupported measures stay off**: only what one phone camera reads is shown, with "not yet checked against lab
  equipment". **Body scan** in Studio leaves out clinical pattern names a single photo cannot support ("kyphosis /
  lordosis / flat-back pattern", "sway-back"), on screen and spoken; stored findings unchanged.
- **Movement tests (gait)**: in Studio each history row says walk or run, the camera view and the treadmill pace (now
  stored when given; "pace not recorded" otherwise), so comparisons show their conditions.

### Coach desk (`coach.html`)
- Same gate (`studioChoice` → `applyStudio` in `js/coach-page.js`); styles only, desktop layout from 1000 px (section
  list on the left, cards on the right). Every coach function is unchanged.

## Performance (§12) — browser emulation

Measured with `tools/studio-perf.cjs` on this branch (head of `claude/st-coach`, before other helpers' pages are merged),
20 Dec 2026, headless Chromium 159, 390×844 phone viewport, **CPU slowed 4×, slow 4G (150 ms round trip, 1.6 Mb/s down)**,
made-up signed-up person, median of 3 runs. Results: `perf-coach-rest.json`, rotation detail `perf-coach-rest-rotation.json`.
These are **browser emulation numbers on a laptop, not phone measurements**. Re-run the same command after the other
helpers' branches are merged: `NODE_PATH=<playwright> BASE_ROOT=<copy of the previous build> node tools/studio-perf.cjs out.json`
(`ONLY=rotation` measures only the viewer).

| Measure (proposed budget) | Studio | Classic | Previous build (classic) | Verdict |
|---|---|---|---|---|
| First useful action, first-ever visit, nothing cached (2.5 s) | 42.7 s | 41.3 s | 40.8 s | **over budget in both looks; not a Studio regression** |
| First useful action, return visit (service worker has the files) (2.5 s) | 2.22 s | 2.25 s | — | within budget |
| Classic start-up, no throttling (earlier ~0.5 s) | — | 1.32 s | 1.27 s | no regression against the previous build on the same machine; the ~0.5 s figure was a different machine/method |
| Tap feedback, five Studio tab buttons × 3 (100 ms) | median 129 ms, worst 218 ms (Event Timing worst 400 ms) | — | — | **over budget** |
| Rotation, anatomy viewer dragged 3 s (30 fps) | 4 fps at CPU 4×, 4 fps at CPU 1× | — | — | **over budget in emulation; see note** |
| Heavy assets on a Studio cold start | none (377 requests, no model/video/3D/image file) | — | — | deferred |
| Studio stylesheets on start | `css/studio.css`, `css/studio-coach.css` only with the gate open; none in classic | | | as designed |
| Service-worker update | works: new cache takes over, old cache removed, the app reopens on Home in Studio with the coach stylesheet | works, reopens in classic | | **pass, both looks** |

Per route (Studio, app already open, throttled): 35 of 37 appendix routes show a usable control within 2.5 s; most within
0.1–0.9 s. Over: **reader** (no control within 8 s on a cold network: it loads the Quran index and the Mind module first;
on a return visit 325 ms) and **perflab** (2.53 s cold, 222 ms on a return visit, waiting for the club list). Slowest
others: skinroutine 1.89 s, hybrid 0.89 s, bodycomp 0.87 s.

Notes on what the numbers mean:
- The first-ever visit is dominated by **377 separate file requests** (the app is not bundled) at 150 ms each over slow
  4G. The classic look and the previous build are the same, so Studio adds nothing measurable; fixing it is a build
  decision (bundling or preloading the first screen's modules), outside this area. A return visit is within budget.
- **Rotation**: the viewer draws at 60 fps when idle, but only 4 frames a second while dragged, at CPU 1× as well as 4×.
  Headless Chromium draws WebGL with SwiftShader (software, on the CPU), so this cannot stand for a phone GPU, but the
  idle/drag gap says each drag redraw is expensive. It needs a measurement on a real phone before anyone claims 30 fps;
  the viewer (`js/move-ui.js` and the anatomy pages) belongs to the Rehab/anatomy helpers.
- **Tap feedback** is measured to two painted frames after the tap, including drawing the next page, at CPU 4×.
- An earlier run of the same tool was taken while 510 unit tests ran alongside; its numbers were slower and are not used.

## Screenshots and walkthrough

**Screenshots** — `tools/studio-shots.cjs` (`NODE_PATH=<playwright> node tools/studio-shots.cjs`): all 37 appendix routes in
Studio at 320, 375, 390, 402 and 430 px wide (185 images) plus the coach desk at 1024 and 1280 px, as WebP (quality 70),
with one contact sheet per width (`shots/all/contact-<width>.webp`), `shots/all/coach-desktop.webp` (both desk widths
side by side) and `shots/all/index.json` (route, width, screen actually opened, sideways scroll). About 5 MB in all.
Browser emulation, made-up person with a few seeded records; no device photos.
- No route scrolls sideways at any width; no page errors.
- `health` opens `longevity` and `hearing` opens `senses`: these are aliases in the router on this branch, not failures.
- Pages owned by other helpers (Home, Food, Train, Health, Brain, Rehab, Bloods…) are shown as they are on this branch;
  re-run the script after their branches are merged.
- The coach desk shows its existing **"Sample mode" / "Demo"** clients (an existing, labelled demo that runs until the
  club server is connected); Studio only restyles it.

**Walkthrough video** — `tools/studio-walkthrough.cjs`: Playwright video at 390×844, browser emulation.
`walkthrough/studio-walkthrough.webm` (under 5 MB, so kept in git) and `walkthrough/steps.json`, which records which
steps ran and why the others were skipped. On this branch:

| Step | On this branch | Why |
|---|---|---|
| 1. Home → food → updated Home | ran | a meal logged through the food search, then Home |
| 2. A set adjustment | skipped | Train's set-adjustment control is not on this branch yet (Home/Food/Train helper) |
| 3. Brain → week → check-in | skipped | the week opens; no check-in control yet (Health/Brain helper) |
| 4. Rehab → pause and rotate → symptoms | skipped | no pause control or 3D canvas on Rehab yet (Rehab helper) |
| 5. Report → organ → source | skipped | no organ or source control yet (Health/Bloods helper) |
| 6. Ask QK → original task | ran | from "About your day" on Coach (Nutrition has no Ask QK button yet); "Back to Coach" closes the answer and stays on Coach |

Steps 2–5 run once the Home/Food/Train, Health/Brain and Rehab/Bloods pages are merged (the script looks for their
controls by role and data attribute and never fakes a step). Over 5 MB, set `BIG_DIR` and the video goes there instead
of git.

## Tests

All browser tests ran through the shared lock, one at a time, in **both zones (Asia/Dubai and Asia/Karachi)**.

| Test | Dubai | Karachi | What it covers |
|---|---|---|---|
| `tests/studio-coach-ui.cjs` (new) | 54/54 | 54/54 | §13 Coach journey and Regression journey, Performance Lab, reader/quran (below) |
| `tests/talk-entry-ui.cjs` | 38/38 | 38/38 | existing: one support entry, Help now first, Muhammad from Talk |
| `tests/coach-msgs.cjs` | 36/36 | 36/36 | existing: coach messages, two accounts, no cross-account reads |
| `tests/perf-lab.cjs` | all pass (12) | all pass (12) | existing: Performance Lab club flow |
| `tests/studio-shell-ui.cjs` | 33/33 | 33/33 | existing: the gate, classic unchanged |
| `tests/askqk.test.mjs` (new, unit) | 29/29 | 29/29 | Ask QK: references, account check, permission each time, three sections, dated records, missing evidence, corrections, banned words |
| `tests/studio-coach.test.mjs` (new, unit) | 42/42 | 42/42 | trial log, combine practice by behaviour, 3D withholding, Performance Lab without sample numbers, body scan wording, CSS scope, coach desk gate, Help numbers without the assistant |

**Coach journey (§13)** in `studio-coach-ui.cjs`: the Coach page loads the coach stylesheet only in Studio; Help now is
first; with no records there are no questions and no sample text; the assistant is labelled automated; "About your day"
asks only about real records by reference; Ask QK from a meal shows the three named sections, a dated record line with its
source, arithmetic that counts known calories and says one entry has none; missing evidence is listed ("Not on file");
research names its source; **a correction changes the answer** (the meal edited from 650 to 450 kcal changes record and
arithmetic); "Back to Nutrition" returns with the unsaved search text still there; a check-in is not read until the
person agrees, the answer is a dated rating "not a measurement of your brain", asking again asks again, nothing about the
permission is saved; asked on Coach itself, "Back to Coach" closes the answer and stays on Coach; **no cross-profile access** (signed in as one account with an email code, then signed out: the open
answer no longer shows that account's record); **safety without the assistant**: Help opens from Coach offline, with
UAE 998 and Pakistan 1122 call links from the app's own files, in the four-block Studio layout; no page errors.

**Regression journey**: classic loads no Studio stylesheet; classic Coach and Help keep their layout and numbers; deep links
`?tab=food`, `?tab=combine`, `?tab=brain`, and the same with `&qkTheme=studio`, open their screens; **account recovery**
(email code sign-in) and **logout** (above); **data export** downloads the backup file in both looks; **urgent help** is
reachable from Mind in both looks; the **PWA update** is checked by `tools/studio-perf.cjs` in both looks (above); no
page errors.

**Unit suite** (`npm run test:unit`, 510 commands, each also run separately so one failure does not hide the rest), both
zones: everything passes except two tests that fail **identically on the previous build** (`5f5659d5`, a copy outside
git), so they are not from this work:
- `tests/journey-trust.test.mjs` — 2 of 39 fail in both zones (a Home row dated "Yesterday" where the test expects today:
  a date-boundary problem in the test or in the Home/Health strip, owned elsewhere).
- `tests/domaintrain-perf.test.mjs` — a timing budget ("monthly report under 100 ms at ×4"), fails or passes depending on
  machine load; it passed when run alone on this branch.
- In Karachi only, `tests/study100k-evaluator.test.mjs` and `tests/study100k-ledger.test.mjs` stop with "Run with
  TZ=Asia/Dubai": they are written for the Dubai zone only and pass in Dubai.

## Shared files touched (append-only or one-line)

- `js/studio-shell.js`: new `PAGE_CSS` list (one line per helper) loaded by `applyStudio`.
- `js/app.js`: `initTalk` gets `uid`; combine recordings go through `finishCombineTrial`/`logCombineRefusal`; body-scan
  titles and gait history rows use the Studio wording when `isStudio()`; gait stores `kmh` when a treadmill pace was given.
- `js/owner.js`: `trials` classified as personal (training).
- `js/knowledge.js`: one sentence no longer says "most accurate" (banned word; now "came closest to measured values").
- `sw.js`: `js/askqk.js`, `js/trials.js` in the offline shell (cache name not bumped; the release bumps it once).
- `package.json`: `askqk` and `studio-coach` unit tests in `test:unit`.

## Open items

1. **Ask QK buttons on other pages.** Nutrition, Train, Bloods and Brain need a button with
   `data-askqk="meal:<entry id>"` / `exercise:<time>|<exercise>` / `result:<test>@<sample time>` /
   `checkin:<YYYY-MM-DD>` next to the item. The handler, account check, permission step and return are in place here;
   the browser test adds one such button to Nutrition to prove the path (dated comment in the test). Until then, Coach's
   "About your day" is the entry point.
2. **Rest timer across Ask QK** is kept by design (the rest clock in `js/app.js` does not depend on the screen and Ask QK
   never touches it) but is **not browser-tested**, because the Train page and its rest timer belong to another helper.
   Add the check when a Train "Ask QK" button exists.
3. **3D Lab label change in the classic look too**: an *assumed* camera set-up used to be labelled "Two-camera 3D";
   now only a measured set-up is. This is a classic-visible wording change; QK to confirm.
4. **First-ever visit on slow 4G is ~41 s in both looks** (377 unbundled file requests). Not caused by Studio, but far
   outside the 2.5 s budget. A build step (bundle or preload the first screen) is a separate decision.
5. **Tap feedback 129 ms median** (budget 100 ms) and **rotation 4 fps while dragging** in headless Chromium with software
   GL. Both need a real-phone measurement; the rotation gap (60 fps idle, 4 fps dragged) points at the viewer's per-drag
   redraw, owned by the Rehab/anatomy helpers.
6. **Reader and Performance Lab on a cold network**: reader shows nothing usable for over 8 s on a first visit (it fetches
   the Quran index and the Mind module), Performance Lab 2.5 s; both are fast on a return visit (0.3 s / 0.2 s). A
   The surah list shows nothing while it loads (`js/reader.js renderList` waits for the index); a short "Loading the
   surahs…" line and an earlier fetch of the index would help. Not changed here: the reader's loading path is shared
   with the classic look.
7. **Performance Lab analysis server is off**, so Studio shows "Not available yet" where classic shows a sample result.
   Classic still shows that sample (unchanged here); QK may want it hidden in classic too.
8. **Gait and body scan** keep their existing capture flow (countdown, quality gate, retake reasons in `js/app.js`);
   Studio adds the comparison conditions (gait) and drops clinical pattern names (scan). A real camera recording was not
   possible in headless Chromium.
9. **Measure again after the merge**: `tools/studio-perf.cjs`, `tools/studio-shots.cjs` and `tools/studio-walkthrough.cjs`
   should be re-run on the merged Studio branch; the numbers above are for this branch only.
10. Two unit tests fail on the previous build as well (`journey-trust`, timing-dependent `domaintrain-perf`): not from
    this work, listed above for their owners.
