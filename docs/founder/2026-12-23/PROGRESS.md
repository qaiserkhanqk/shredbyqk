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

| Item | State | Evidence |
|---|---|---|
| Build and branch check | done | this file |
| One dated decision for today (`js/decision.js`) | built, unit tested | `tests/decision.test.mjs`, 13 checks, Dubai and Karachi |
| "I only have 20 minutes" sheet (`js/decision-ui.js`), wired to Home, Training and "Something changed?" | built; browser test written, run pending | `tests/decision-time.cjs` |
| Coach sees the shorter day | built, unit tested | `brainForSync` in `js/brain-today.js` |
| Import loop found by `tests/barrier.test.mjs` | fixed | floor held as a number; a test keeps both equal |
| Feature inventory, 84 groups plus extras | done by a helper, not yet reviewed line by line | `feature-inventory.csv`, `feature-inventory-notes.md` |
| Research: nutrition | done | `research/nutrition.md`, `.csv` (19 rows) |
| Research: skin, hair, women's health | done | `research/skin-hair-women.md`, `.csv` (27 rows) |
| Research: blood reports, devices, platforms, faith | done | `research/labs-devices-platform.md`, `.csv` (31 rows) |
| Research: mind, sleep, voice and costs | running | |
| Research: movement, rehab, sport, training | running | |
| Section 12 regression cases A to F | helpers running; each file reports PASS and GAP counts | `tests/master12-*.test.mjs` |
| Private skin and hair entry | helper running | `js/skin-entry*.js` and others |
| Assistant rules and voice notes | helper running | `js/assistant-policy.js` and others |
| Merged competitor matrix | first merge made (77 rows so far) | `competitor-matrix.csv` |
| Cost sheet, claim register, 18 journeys, 100,000-scenario study, screenshots, founder brief | not started | |

## Changes to files I did not create

- `js/app.js`: imports the new sheet; gathers today's facts; Home paints one line; Training "Other" button; Undo for a time change goes through the new record.
- `index.html`: one line under Home's next action; "Other" beside 30/45/60; (helper) a Skin and hair screen and link.
- `js/changed-ui.js`: "Choose my minutes" under "Time is short".
- `js/brain-today.js`: coach copy gains one row when the client shortened today.
- `js/owner.js`, `js/store.js`, `sw.js`: new keys and files registered.
- Helpers also touched `js/feedback.js`, `js/train-guard.js`, `js/health-profile.js`, `js/cycle-care-ui.js`, `js/foodtext.js`, `js/twin/records.js`, `js/twin/lab-core.js`, `js/scalp-ui.js`, `js/skincheck-ui.js`, `js/healthhub.js`, `js/scanprivacy.js`, `package.json`, `tests/privacy-payloads.test.mjs`. Each is reviewed before it is committed.
