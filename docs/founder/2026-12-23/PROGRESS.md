# Progress ledger: master brief, 23 December 2026

Branch `claude/twin-master-brief-4b298a`, started from `6fe9ce11` (same as local `claude/five-star`).
Nothing is pushed, deployed or installed. This file is updated as work lands.

## Where the build stood (section 01)

- `claude/five-star` is the newest line. It contains all of `origin/claude/integrate`, `origin/claude/studio` and `origin/main`.
- The phone build is cache v322 (`origin/claude/five-star` at `bde0e703`); the two commits after it are documents only.
- Web version 1.0.0; iOS version 1.0, build 1. Open pull requests: 121, 120, 119, 118, 117, 110, 102, 78.
- Companion files named in the brief (feature baseline CSV, research sources CSV, launch and twin check scripts) were not supplied. Equivalents are rebuilt here.
- Stated baseline from the coordinator: unit 595 of 595, browser 162 of 164 (`first-screens` and `ease-ui` already failing).
- My own baseline unit run showed 593 of 595. The two failures were caused by my own half-written file at that moment, not by the base. So I did not get a clean local baseline; the stated one stands.

## Ledger

Last updated at the end of the round, 23 December 2026.

| Item | State | Evidence |
|---|---|---|
| Build and branch check | done | this file |
| One dated decision for today | built, unit tested | `tests/decision.test.mjs`, 13 checks, both zones |
| "I only have 20 minutes" journey | built; passes in a browser, 23 of 23 (first run found one wording fault, fixed) | `test-results.md` |
| Coach sees the shorter day | built, unit tested | `brainForSync` |
| Private skin and hair entry, comparison guard, visit summary | built, unit tested; passes in a browser, 43 of 43 (first run found one fault, fixed) | `evidence/skin-hair-trace.md` |
| Voice notes, one assistant policy, journal bounds | built, unit tested; browser 43 of 43 (the last failing step was the test leaving the chat open on top of Talk; the test now closes it); no phone check | `evidence/assistant-trace.md` |
| Section 12 regression files A to H | 234 PASS, 54 GAP (was 213 and 75 when first counted) | `evidence/section12-regressions.md`, `test-results.md` |
| Feature inventory | done | `feature-inventory.csv` (103 rows) |
| Research, five areas | done | `research/` (115 products in `competitor-matrix.csv`) |
| Twin architecture and input/output matrix | done | `twin-architecture.md` |
| Cost sheet | done | `cost-sheet.md` |
| Claim register | done, 117 claims | `claim-register.csv` |
| 18 acceptance journeys | mapped: 1 fully covered, 17 partly | `acceptance-journeys.md` |
| 100,000-scenario study | run; nothing regressed; does not exercise the new paths | `simulation-report.md` |
| Pilot proposal | written; nobody invited. QK decided on 23 Dec: keep the build as it is for internal testing; no cut-down pilot build yet | `pilot-proposal.md` |
| Unit tests | Final build, Dubai: 599 of 600 (one speed test fails under machine load only). Earlier build: Dubai 600 of 600; Karachi 595 of 600 (five Dubai-only tests) | `test-results.md` |
| Implementation record | done | `implementation-record.md` |
| Founder brief | done | `README.md` |
| Screenshots | done: 14 screens on the final build | `screenshots/` |
| Full browser chain | 166 files run; 160 passed first time; 2 test faults fixed, 3 load timeouts passed on re-run, 1 old layout fault open; `e2e` not confirmed on the final build (machine load); `studio-coach-ui` fails as it did on the starting build | `test-results.md` |
| QK's eight questions | answered 23 Dec and acted on | `implementation-record.md` |
| Start-up and small-phone measurement | **not done**: protocol only | `evidence/startup-protocol.md` |
| Native package build, phone check | **not done** | |
| Section 09 personalisation notes | **not done** as a separate document; covered in part by the twin matrix | |

## Round 2 (later on 23 Dec): the 18 acceptance journeys

- QK's request: finish the 17 partly covered journeys. Done as new local commits on the same branch; no rebase, no amend, cache number untouched.
- State now: 9 covered and passing (02, 03, 05, 06, 07, 09, 12, 15, 17); 6 blocked on a named person (08, 10, 11, 13, 14, 16); 3 partly covered, each waiting on one ruling or one phone check from QK (01, 04, 18). The table, with who each open item waits on, is in [acceptance-journeys.md](acceptance-journeys.md).
- Not done: no browser run on a quiet machine was possible (the shared machine was heavily loaded all day); nothing pushed, deployed or installed.

## Repair round (night of 23 Dec): five long-standing failures

- Asked by the integration session after build v330. Joined `claude/five-star` first (normal merge; cache number untouched).
- One real product fault found and fixed: on the Studio Coach page no "About your day" question could be tapped (`js/talk-ui.js`).
- One product fault was already fixed that day by the ease build (rest-day button under the tab bar); a guard check was added.
- The rest were faults in the tests. The table is in `test-results.md`, "Repair round".
- Journeys 01 and 04 left for QK's rulings, as asked.

## Changes to files I did not create
- `js/talk-ui.js` (repair round): the "About your day" section has its own style name.

- `js/app.js`: imports the new sheet; gathers today's facts; Home paints one line; Training "Other" button; Undo for a time change goes through the new record.
- `index.html`: one line under Home's next action; "Other" beside 30/45/60; (helper) a Skin and hair screen and link.
- `js/changed-ui.js`: "Choose my minutes" under "Time is short".
- `js/brain-today.js`: coach copy gains one row when the client shortened today.
- `js/owner.js`, `js/store.js`, `sw.js`: new keys and files registered.
- Helpers also touched `js/feedback.js`, `js/train-guard.js`, `js/health-profile.js`, `js/cycle-care-ui.js`, `js/foodtext.js`, `js/twin/records.js`, `js/twin/lab-core.js`, `js/scalp-ui.js`, `js/skincheck-ui.js`, `js/healthhub.js`, `js/scanprivacy.js`, `package.json`, `tests/privacy-payloads.test.mjs`. Each is reviewed before it is committed.
