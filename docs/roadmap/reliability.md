# Reliability and polish: five-star build-out

Branch `claude/5s-reliability`, built on `ffd2ba7c` (the five-star base). 22 December 2026.
Benchmark: "any top app": it opens fast, never loses what you typed, never shows a blank screen, and recovers by
itself. Rule from the roadmap: this department is called **"built out"**, not "5/5". No score is awarded from code alone.

Everything below was measured or run on the Mac in a desktop browser (Chromium) set to a phone's screen size. Nothing
here was run on an iPhone. Section 8 lists what that leaves unproven.

Labels: **[J]** = a judgement, not a sourced figure.

## 1. Start-up: measured before and after

How it was measured (`tools/startup-measure.cjs`): the real app, served over HTTPS with text compressed as a real host
does, screen 390 x 844, processor slowed 4x, and a slow-3G-like link (400 ms round trip, 400 kbit/s shared by all
requests). The member has already signed up. "Usable" = Home shows today's date and the sign-up is gone; the tool then
taps the Food tab to prove a tap works. The same phone profile is opened three times.

| | Before | After |
|---|---|---|
| **First open, nothing on the phone**: first paint | 2.9 s | 3.0 s |
| Home usable | **55.0 s** | 55.1 s (unchanged) |
| Requests before usable (JavaScript files) | 388 (385) | 389 (386) |
| Sent over the link before usable | 2,613 kB (JavaScript 2,514 kB; 7.2 MB once unpacked) | 2,617 kB |
| **Second open, app already installed, online**: first paint | 2.9 s | **0.2 s** |
| Home usable | **55.1 s** | **1.9 s** |
| Requests before usable | 386 (384 JavaScript) | 2 (headers only, 0 kB) |
| Sent over the link | 2,611 kB | 0 kB |
| **Open with no signal**: first paint / usable | 0.2 s / 1.9 s | 0.2 s / 1.8 s |
| First tap after usable (opens Food) | 0.5 to 0.65 s | 0.6 to 0.8 s |

The "after" figures were taken one commit before the install was changed to re-check files instead of downloading
them again; that change affects only the background download after the first open, which was not re-measured.

With no throttling at all (to check the tool): first open usable in 1.0 s, second in 0.65 s.

**What was wrong.** The app keeps a full copy of itself on the phone, but while online it never used it: every open
asked the network for all 385 files again and only fell back to the copy when the network failed. So with a weak
signal the app took about a minute to open, every time, and with no signal at all it took two seconds. Now the copy
on the phone is used first, always. A weak signal no longer slows an open.

**What did not change.** The very first open (or the first after "clear website data") still downloads 2.6 MB in 385
separate files: about a minute on slow 3G. After Home is usable the rest of the offline copy (about 620 files, 19 MB,
mostly the camera models) downloads in the background, as it did before.

**Largest files requested before Home is usable** (unpacked size, size sent): `js/app.js` 878 kB (281 kB),
`js/food.js` 275 kB (89), `js/nutrition.js` 265 kB (77), `js/rehab.js` 207 kB (61), `js/food-chains.js` 162 kB (27),
`js/muhammad-knowledge.js` 117 kB (40), `js/exercises.js` 112 kB (35), `js/foods-indb.js` 77 kB (26),
`js/library-more.js` 76 kB (7), `js/library.js` 72 kB (20), `js/athletes.js` 69 kB (21), `js/supplements.js` 67 kB (23).

**Loading on first use.** The brief asked for heavy 3D, pose, PDF or model code to load on first use if it loaded at
start. It already does: no file from `vendor/` (three.js, MediaPipe) and no model is requested before Home is usable,
and `js/app.js` has 37 on-demand imports. What does load at start is the app's own data and rules: food tables,
restaurant menus, rehab rules, the exercise library, the Performance Lab screens. Those are named imports used across
dozens of modules, so loading them later means restructuring, which the brief ruled out. **Not done; listed in
section 9** with the figure it would attack (55 s first open).

## 2. Data loss: each failure mode

Every row has a test. "Base" means the same test run against the five-star base commit `ffd2ba7c`.

| # | Failure mode | Outcome | What a member sees now | Proof |
|---|---|---|---|---|
| a | The phone refuses to save (storage full, private browsing) | **Reproduced in part, fixed.** Saving already failed safely (nothing already saved was touched, the change stayed in memory and was saved later). But the only warning was a line that vanished after 2.6 s. | A notice that stays until closed: "This phone would not save your last change: its storage may be full, or private browsing is on. What you saved before is still here…". Once a session. The app carries on. | `tests/reliability-data.cjs` part 3 (base: 1 check fails); `tests/store-recover.test.mjs` part 7 |
| b | Saved data that cannot be read at start (half-written, or the wrong shape) | **Reproduced, fixed.** Base: the app started empty, said nothing, and the next save wrote over the old data for good. A wrong-shaped store (food saved as a number) stopped the app at start. | The app starts. The old data is copied aside on the phone, exactly as it was, before anything is written. A notice says so and offers "Save the copy as a file". If the phone has no room for the copy, nothing is saved until the member frees space, so the old data is never written over. | `tests/reliability-data.cjs` part 5 (base: 7 checks fail); `tests/store-recover.test.mjs` (30 checks) |
| c | Two tabs open at once | **Not reproducible on this code.** The three-way merge of 20 Dec already keeps both tabs' changes and never mixes accounts. No change made. | (unchanged) | `tests/store-twotab.cjs` (existing), `tests/store-merge.test.mjs` (36) |
| c | The home-screen app and Safari open at once | **Listed.** On iPhone these two have separate storage, so they cannot overwrite each other, but they also do not share data. Not checked on a device. | | section 8 |
| d | Text typed, then the app is reloaded, closed by iOS in the background, or the sheet is closed | **Reproduced, fixed for free-text boxes.** Base: the text was gone. | The text is kept on the phone as it is typed, and at once when the app goes to the background. When the same box is next opened empty: "You had typed something here that was not saved." with **Put it back**. Never filled in by itself, never shown to another account, dropped once saved or after 7 days [J]. | `tests/reliability-data.cjs` part 2 (base: 4 checks fail); `tests/drafts.test.mjs` (19) |
| d | Number fields and choices in a sheet (blood manual entry, weight, portion steppers) | **Listed, not fixed.** No draft pattern exists beside them; a half-filled blood result is lost if the sheet closes. | | section 9 |
| d | Check-in answers, sign-up answers | **Already kept** (today's check-in in the saved state; sign-up has its own draft). Not changed. | | code reading only |
| e | Double tap on the set tick | **Not reproducible** (guard of 18 Dec). | One set. | `tests/reliability-data.cjs` part 1 |
| e | Double tap on "Add" for a meal | **Not reproducible** (guard of 18 Dec). | One meal, and the member stays on Food. | same |
| e | Double tap on "Trained without the app? Log it" | **Reproduced, fixed.** Base: two check-ins. | One check-in; a deliberate second tap a second later still counts. 700 ms window [J]. | same (base: 2 checks fail) |
| e | A slow or repeated sync creating duplicates | **Not reproducible.** Uploads are written so that a repeat replaces, never adds; existing tests cover retries, undo and stale copies. | | `tests/setsync.test.mjs` (34), `tests/sync.test.mjs` |

Free-text boxes now kept as drafts: message to the coach, the workout note, Talk to QK, joint note, joint review
request, class note, the "type the whole meal" box, the summary for a clinician.

## 3. Offline and sync

| Check | Outcome | Proof |
|---|---|---|
| With no signal after the first load, every tab opens | **Passes** (Home, Train, Nutrition, Brain, Longevity) | `tests/reliability-sw.cjs` part 3 |
| Logging works with no signal and survives a reload with no signal | **Passes** (a check-in) | same |
| A connection that is "up" but never answers | **Reproduced, fixed.** Base: the app did not open (waited 40 s and gave up). Now it opens from the copy on the phone and can be used. | `tests/reliability-sw.cjs` part 4 |
| A request to the coach server that hangs | **Reproduced, fixed.** There was no time limit at all. Now 25 s [J], then a clear "no answer" error; after one time-out, requests fail fast for 5 s instead of queueing behind a dead line. | `tests/sync-timeout.test.mjs` (19) |
| A failed sync | **Fixed.** Before: tried again only at the next trigger (app comes to the front, the phone reports signal, or the 5-minute timer). Now also retried by itself after 20 s, 40 s, 80 s, 160 s, then every 5 min [J], with up to 20% spread so phones do not all retry together; stops on a signed-out session; one retry pending at most. | `tests/sync-timeout.test.mjs` |
| Look-ups a member waits on (barcode, food search, weather, the chat voice) | **Fixed.** They had no time limit. Now 15 s, 15 s, 12 s, 20 s [J], then the same handling as "no signal". | `tests/fetch-timeout.test.mjs` (9) |
| Queued changes sync once when signal returns; no duplicates; deletions respected | **Not re-proven in a browser.** The existing unit tests cover it and still pass; I added time-outs and back-off underneath, not a new end-to-end test with a pretend server going away and coming back. | `tests/setsync.test.mjs`, `tests/sync.test.mjs`, `tests/cloud-e2e.cjs` (existing) |
| Still without a time limit | Listed: the two-phone and server 3D uploads (`js/deep.js`, `js/server3d.js`: long jobs with their own polling), Quran text files and hearing-test sounds (served from the copy on the phone). | section 9 |

## 4. App updates (service worker)

**What was wrong** (all three reproduced by `tests/sw-update.test.mjs`: 15 of its 33 checks fail on the old `sw.js`):

1. Every open downloaded the whole app again (section 1).
2. Files fetched from the network were written into the copy on the phone one at a time. After a deploy, a phone
   could hold a mix: some files new, some old. Opened later with no signal, a new `app.js` could meet an old module
   and fail to start. A blank screen with no way back.
3. A new version took over a page that was still running the old one.
4. The install could pick up stale files from the browser's own short-term cache.

**Now**

- The copy on the phone is one complete build. Install checks every file with the server and writes the copy only
  when **all** of them arrived. One failed file: nothing is written, the build in use carries on.
- The app is always served from that build. Nothing fetched later is written into it. Files outside the build
  (Studio styles, fonts, pictures loaded on first use) are kept in a separate store.
- A new build downloads in the background and waits. If the app is still starting and nothing has been tapped
  (first 15 s [J]), it is applied at once. Otherwise the member sees "A new version of the app is ready. It is used the
  next time you open the app, or now if you prefer." with **Update now**. Until then the open page gets only the old
  build: never a mix.
- When the app comes back to the front it asks the server for a newer build, at most every 30 minutes [J].
- Safety net for a deploy that forgot to change the `CACHE` name: on each open the worker compares the headers of
  `index.html` and `js/app.js` on the server with its copy (two tiny requests, at most every 10 minutes). If they
  differ it fetches the whole build again, holds it aside, tells the page, and swaps it in when a page next starts to
  load. At most one full re-download a day [J]. It only notices changes to those two files.
- If the app still cannot start twice in a row, the "Reload" button on the start-up notice first deletes the copy of
  the app (never saved data) and fetches a fresh one.

**Every file the pages need is in the build.** `tests/sw.test.mjs` used to check only `js/*.js`. It now starts at
`index.html` and `coach.html` and follows script and link tags, imports (including on-demand ones), workers and
`new URL(…, import.meta.url)`: 584 files. It found one missing file (`icons/favicon-32.png`, added) and one large
file left out by choice (`models/face_landmarker.task`, 3.7 MB: the skin face check works with no signal only after
it has been used once with signal; listed in section 9).

**`CACHE` was not bumped** (still `shred-qk-v312`), as instructed. Notes for the merge are in section 10.

## 5. Errors

- **One handler** (`js/crash-guard.js`, a small plain script loaded before the app, so it works even when the app's
  own files do not). It catches uncaught errors and unhandled promise rejections.
- **What a member sees:** at most once a session, "Something went wrong on this screen. What you saved before is
  still on this phone." with **Reload** and **Close**. The app stays usable. Everyday failures (no signal, a cancelled
  request, a refused permission) are recorded but never shown.
- **If the app does not start** (its script or one of its modules fails to load, or it throws while starting):
  "The app could not start. What you saved is still on this phone." with **Reload**, instead of a blank screen. After
  4 s of loading a small "Loading… a slow connection can take a little longer." line appears.
- **What is recorded:** on this phone only (the same list Settings > Diagnostics exports, last 50): the kind of
  failure, a scrubbed message, file and line, whether the app had started, the build. Quoted text, e-mail addresses
  and any run of three or more digits are removed; 200 characters at most. Nothing is uploaded.
  The base commit recorded the raw message: the test's "Ayesha Khan 82.5 kg … ayesha@example.com" went into the log
  as written. Fixed.
- **Scan for "undefined", "NaN", "null", "Invalid Date"** (`tests/text-scan.cjs`): every tab, every fold on it and the
  main sheets (6 to 7 screens per account), on two fresh accounts, one deliberately sparse account and four seeded
  accounts with months of records.

  | Found | Where | Outcome |
  |---|---|---|
  | "undefined: 8 reps, logged" | Progress > recent, for a set saved without its name | **Fixed at source** (falls back to the exercise's own name) |
  | "NaN kcal" | Food log, for a meal saved with no calorie value at all | **Listed, not fixed.** The app never writes such a meal, and the fix belongs in the food totals, which the nutrition work owns. |
  | A start-up crash | a meal saved without its food reference | Not a real case (the app never writes one); the fixture was corrected, with a comment. |

  Fresh and seeded accounts: nothing found. The scan reads what is on the screens it opens; sheets it does not open
  (most of Settings, Cycle sub-screens, rehab flows, the coach desk) are not covered.

## 6. Time zones and today's date

The unit chain was run under Asia/Karachi, Asia/Dubai, America/Los_Angeles and Pacific/Kiritimati.

| Zone | Before the fixes | Of those, failing because of the zone |
|---|---|---|
| Asia/Karachi | 3 files failed of 535 | 0 |
| America/Los_Angeles | 21 files failed | 18 |
| Pacific/Kiritimati | 28 files failed | 25 |
| Asia/Dubai | the zone the tests were written in | 0 |

31 different files in all. The rest were two study tools that exit on purpose outside Dubai, and two tests tripped by
my own unfinished edits at the time (since fixed).

**Two real bugs in the app, fixed:**

1. `js/scenarios.js` (`shiftDay`): read the date at local noon but wrote it back in UTC. On a phone 13 to 14 hours
   ahead of UTC every shifted date in the scenario viewer came out a day early.
2. `js/coach-notes.js` (`backupName`): the coach-desk backup file was named with the UTC date. A coach saving a backup
   in Dubai before 04:00 (Karachi before 05:00) got yesterday's date in the file name.

**29 tests assumed the machine was on Dubai time.** Each was changed in the test, with a dated comment, and still
checks the same behaviour. Five of them now set the zone themselves, because the scenario is "a member whose phone is
in Dubai" and the app, by design, dates typed entries on the phone's own clock: `activity-gate`, `scoring-v2`,
`daily-inputs`, `decisions-a-e-1220`, `study100k-followup`. Those five are worth a second look by whoever owns them.

**Seven tests depended on today's real date** and would have started failing by themselves (found by running 522
unit files with the clock moved forward 30, 60, 200 and 400 days): `hair` and `anatomy-viewer` (January 2027),
`coachperf` (within about 6 weeks), `fooddays` (February 2027), `bloods-supps` (June 2027), `volume` and
`journey-training` (January 2028). Fixed in the tests, with dated comments.

**Not zone problems, left alone:** `study100k-evaluator` and `study100k-ledger` exit on purpose unless run in Dubai.
`domaintrain-perf` has "under 100 ms" checks that fail when eight tests run at once and pass alone.

After the fixes every touched file was re-run in all four zones and passes. The whole chain was re-run in full only
under Dubai (section 7).

## 7. Tests

Unit tests run as `NODE_PATH=/Users/qaiserkhan/shredbyqk-device/node_modules TZ=Asia/Dubai node tests/X.test.mjs`.
Browser tests run one at a time through the shared lock.

New unit tests (all in `test:unit`):

| File | Checks | What it proves |
|---|---|---|
| `tests/store-recover.test.mjs` | 30 | unreadable and wrong-shaped saved data; refused saves |
| `tests/sync-timeout.test.mjs` | 19 | request time limit; retry with back-off |
| `tests/drafts.test.mjs` | 19 | draft rules; double-tap rule |
| `tests/sw-update.test.mjs` | 33 | the real `sw.js` run against a pretend browser: install, serve, update, broken deploy, forgotten `CACHE` bump |
| `tests/fetch-timeout.test.mjs` | 9 | look-ups give up |

Existing unit tests changed because behaviour changed on purpose (each with a comment dated 22 Dec 2026):
`tests/sw.test.mjs` (two "network-first" checks replaced by six on the new rules, plus the reach check) and
`tests/dept-reliability.test.mjs` (three source patterns follow the code).

New browser tests (all in `test:e2e`):

| File | What it drives |
|---|---|
| `tests/reliability-data.cjs` | double taps, drafts, refused saves, the crash notice, unreadable data, a script that will not load |
| `tests/reliability-sw.cjs` | the real service worker: install, second open, no signal, a dead connection, a deploy, a broken deploy, an update at start |
| `tests/text-scan.cjs` | the scan in section 5 |

**Results (Asia/Dubai, 22 December 2026, on this Mac):**

| Run | Command | Result |
|---|---|---|
| Whole unit chain | `ROOT=$PWD RUN_TZ=Asia/Dubai node …/runall-tz.mjs test:unit` | **537 passed, 0 failed of 537** |
| Every file parses | `node tests/syntax.test.mjs` | all 593 files parse |
| Storage inventory | `node tests/owner-inventory.test.mjs` | all 9 pass |
| Existing sync, offline and update tests | `sync`, `setsync`, `owner-async`, `scoresync`, `store-merge`, `sw`, `dept-reliability` (inside the chain) | all pass |
| `tests/reliability-data.cjs` | through `run-browser.sh` | **41 checks, all pass** (base `ffd2ba7c`: 20 pass, 21 fail) |
| `tests/reliability-sw.cjs` | through `run-browser.sh` | **22 checks, all pass** (old `sw.js`: 2 fail on the second open, 1 on the dead connection; the run was then stopped by hand because the first version of the test waited on a stuck update check) |
| `tests/text-scan.cjs` | through `run-browser.sh` | **14 checks, all pass** (first run: 2 fail on the sparse account) |
| `tests/store-twotab.cjs` (existing) | through `run-browser.sh` | 7 checks, all pass; it was in no test script, now in `test:e2e` |
| `tests/cloud-e2e.cjs` (existing) | through `run-browser.sh` | 31 checks, all pass, after one repair (below) |
| `tests/sw-update.test.mjs` against the old `sw.js` | `SW_FILE=<old sw.js>` | 18 pass, 15 fail (the failing-first evidence) |

`tests/cloud-e2e.cjs` was already broken on the base commit: since the short sign-up went live on 21 Dec it stopped
at the sign-up, before any sync step. It now launches the browser the way every other browser test does, which keeps
the full sign-up for tests that walk it. Dated comment in the file; no check in it was changed.

**Not run:** the rest of `test:e2e` (about 90 older browser tests). They take hours through the shared lock and three
other helpers are changing the same screens; run it once after the merge. The unit chain was not re-run under the
other three zones after the fixes (section 6).

**26 Dec 2026: `tests/signup-branches.cjs` fixed at its cause.** It failed on old code too. The workout list now waits
for the day's decision before it opens (`openOverview` in `js/app.js` returns a promise until then). The test read the
sheet and tapped Back in the same tick, so it read an empty sheet and the sheet then opened over the tab bar. The test
now waits for the list. No app code changed. Result: all 28 checks pass. The three other tests that call
`openOverview` already wait for it (`e2e.cjs`, `optimise-ui.cjs`).

## 8. What could not be verified here

- **A real iPhone.** Everything ran in Chromium on a Mac. Safari's engine was not used for any of this work.
- **iPhone storage being cleared.** iOS can delete a website's saved data when the phone is short of space, and
  Safari clears data for sites not opened for some time. Whether that reaches the home-screen app, and how the new
  "could not be read" path behaves when data simply vanishes (it will look like a new member), was not tested. Only a
  server copy protects against it (section 9).
- **iOS closing the app in the background.** Drafts are written when the page is hidden; that iOS always delivers
  that signal before closing the app is assumed, not proven.
- **Real weak networks.** The slow link was simulated (steady 400 kbit/s, 400 ms). Real links in a gym basement drop,
  stall and come back; only "drops" and "never answers" were simulated.
- **The native iPhone app's update path.** The native shell has no service worker; it updates through the App Store.
  Nothing in section 4 runs there. The crash notice, drafts, save notices and time limits do, but were not run in it.
- **The home-screen app and Safari side by side** (section 2c).
- **The forgotten-`CACHE` safety net on the real host.** It relies on the host sending `ETag` or `Last-Modified`
  headers that stay the same while a file is unchanged. GitHub Pages does; it was only run against the test server.
- **How much the install saves by re-checking instead of re-downloading** on the first open: not measured.
- **Other time zones, whole chain.** After the zone fixes the full chain was re-run only under Dubai.

## 9. Listed, not done

1. **First open on a weak signal: 55 s.** 385 files, 2.6 MB. Fixing it needs either a build step that joins and
   shrinks the files, or moving the data tables (food, menus, rehab rules, exercise library) to load on first use.
   Both are structural. Needs QK (section 11).
2. **Number fields and choices in sheets** are not kept as drafts (blood manual entry, weight, portions).
3. **"NaN kcal"** for a meal with no calorie value (not something the app writes).
4. **`models/face_landmarker.task`** (3.7 MB) is not in the offline build.
5. **Uploads to the two-phone and 3D servers** have no time limit of their own.
6. **A browser test of "go offline, log, come back, sync once"** against a pretend server.
7. **The text scan** covers the tabs and five main sheets, not every sheet.
8. **Five tests now pin Dubai time** (section 6): a second look by their owners.

## 10. For the merge

- `js/app.js`: thin hooks only (two imports, the save notice, the load notice, draft start, sync retry, the update
  watcher in place of the old `register('sw.js')` line, the check-in double-tap line, the "recent" name fallback, the
  weather time limit, and `__shredGuard.booted()` as the **last line of the file**: it must stay last).
- `index.html`: one line, `<script src="js/crash-guard.js">`, between `compat-check.js` and `app.js`.
- `sw.js`: new files added to `SHELL`; `CACHE` unchanged. **Bump it at merge as usual.**
- **What members on the old version will see at the first deploy of this:** the old worker fetches the new files from
  the network as before; the new page then finds the new worker waiting and, if nothing has been tapped in the first
  15 s, reloads once by itself. Otherwise they see "Update now" once. One extra reload, one time.
- **From then on, a deploy reaches an open app only through "Update now" or the next cold start.** That is the price
  of never mixing files. If a fix must reach everyone at once, that needs a deliberate "must update" switch, which
  does not exist yet.
- New storage names, all classified in `js/owner.js`: `shred_qk_v1_unreadable` and `shred_drafts_v1` (personal; both
  go with "Delete all my data"), `shred_guard_shown` and `shred_guard_boot_fails` (session only, harmless).

## 11. Needs QK

1. **Soak test on a real iPhone** (about 20 minutes, then leave it a week). On the installed home-screen app:
   - Open it on Wi-Fi, then turn on Aeroplane mode. Open every tab. Log a set, a meal and a check-in. Close the app
     fully and open it again: are all three there?
   - Turn Aeroplane mode off: do they reach the coach dashboard once, not twice?
   - Type a long workout note, do not save, switch to another app for a minute, come back. Then swipe the app away
     and open it: is the note offered back?
   - In a weak-signal place, open the app five times: does each open take about two seconds?
   - Leave the phone unused for 8 days, then open the app: is everything still there? (This is the storage-clearing
     question in section 8.)
   - After the next deploy: does "Update now" appear, and does the app come back on the same account with nothing lost?
2. **Crash reporting: choose.** Today errors are recorded only on the member's phone; you see them only if a member
   exports Diagnostics and sends it. Options: (a) keep it so (no privacy cost, you learn of faults late);
   (b) send the scrubbed record (no names, numbers or typed text) to your own server, with a line in the privacy
   policy; (c) a third-party service such as Sentry, which is quicker to set up but sends device details to another
   company and needs consent wording and a place in the privacy policy. This is a privacy decision, so it is yours and
   the privacy work's, not mine.
3. **Server-side backups.** A phone can lose its data (cleared storage, a lost phone). Today only members linked to a
   coach have a partial copy on the server, and there is no restore from it. Decide whether every member gets an
   automatic private backup and a "restore on a new phone" path. It changes what is uploaded, so it belongs with the
   privacy work.
4. **First-open speed** (section 9, item 1): choose between a build step and loading data tables on first use.
5. **A "must update" switch** (section 10), if you want a way to force a fix onto every phone.
