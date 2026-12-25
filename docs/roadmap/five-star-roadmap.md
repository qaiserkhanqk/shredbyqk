# Five-star roadmap

Owner request, 22 December 2026 (QK): "i want all departmentrs 5/5" · "Start with strength, nutrition, coaching,
menstrual cycle … Once we are done with this, you start up on the next three, four things yourself until the whole app
is done."

This file is the memory for that work. Every run reads it first and updates it last.

## Ground rules (they do not change between batches)

- Work on branch `claude/five-star` in `/Users/qaiserkhan/shredbyqk/.claude/worktrees/longevity`. Department work happens
  on its own branch (`claude/5s-<department>`) and is merged here when its tests pass.
- **Never push, deploy, install on the phone, contact anyone or change production data without QK's word in that
  session.** Commit locally only. The repo is public: check every commit for secrets; never commit `.DS_Store`.
- Never weaken a safety check, delete a failing test, or relax an assertion to get a pass. Test changes carry a dated comment.
- Every threshold needs a published source or a [J]/[Q] label. No invented data, testimonials, signatures or approvals.
- App text never says: accurate, validated, diagnose, treat, cure, unlock, elevate, revolutionise, game-changer.
- QK is not a developer: reports in plain British English.
- A department is **"built out"** (not "5/5") when every gap code can close is closed and tested. The rest goes in
  "Needs QK". Do not award a score from code alone.
- Disk is tight (about 3–4 GB free). Delete only rebuildable items; never QK's footage or data.
- Tests: `NODE_PATH=/Users/qaiserkhan/shredbyqk-device/node_modules TZ=Asia/Dubai node tests/X.test.mjs`. A new worktree
  needs `ln -s /Users/qaiserkhan/shredbyqk-device/node_modules node_modules`. Browser tests one at a time through
  `/private/tmp/claude-501/s/487708574527/scratchpad/run-browser.sh <worktree> tests/<f>.cjs Asia/Dubai` if that script
  exists (it is a shared lock), else run them one after another.

## Per department: what "built out" means

For each department: (1) audit what exists; (2) compare with the named best apps, feature by feature, from public
information; (3) list the gaps; (4) build the ones that need no outside account, partner or clinician; (5) tests for
each; (6) write `docs/roadmap/<department>.md` with: built, tested, still missing, **Needs QK**.

## Batches

| Batch | Departments | Benchmarks | Status |
|---|---|---|---|
| 1 | Strength training · Nutrition · Coaching · Menstrual cycle | Strong/Hevy/Fitbod · MyFitnessPal/Cronometer · Everfit/TrueCoach/Trainerize · Clue/Flo/Natural Cycles | built out, merged 22 Dec 2026 (unit 532/532, 17 browser tests pass) |
| 2 | Injury rehab · Design and ease of use · Safety and privacy · Reliability and polish | Hinge/Sword/Kaia · the batch-1 apps · Apple Health · any | built out, merged 22 Dec 2026 (10e376e4, cache v313); full unit and browser run in progress |
| 3 | Performance Lab · Sleep and wearables · Mind | VALD/Output/My Jump Lab · WHOOP/Oura · Headspace/Calm/Wysa | built out, merged 22 Dec 2026 (0a6218b1, cache v314); full unit and browser run in progress |
| 4 | Longevity · Micronutrients · Pakistan/UAE fit | Function Health/InsideTracker · Cronometer · none | **in progress** since 25 Dec 2026. Micronutrients: first round built on `claude/5s-micronutrients` (08e8b720), **not merged**. Pakistan/UAE: first two fixes on `claude/5s-pkuae` (1f9d995d), **not merged**. Longevity: audited only (`longevity.md`); no code yet |

## Progress log (newest first)

- 2026-12-25 · Scheduled run. Batches 1 to 3 are NOT marked done: the full unit suite could not be finished on still code (see below). Batch 4 started. **Audited** all three departments against the code (reports: `longevity.md`, `pakistan-uae.md` here; `micronutrients.md` on its branch). **Built, committed locally, NOT merged:** (1) `claude/5s-micronutrients` 08e8b720, from bcd79a8c: the member's supplements beside the food figures and a food-plus-supplement upper-level line (new `js/micros-supp.js`, switch `microsSupplements`, off), 7-day top sources, per-nutrient coverage, no adult upper level under 18, three numbers labelled; cache v333. Tests: `micros-supp` 32/32, `micros-ui.cjs` 47/47, 25 of 26 related unit files (the one failure is `domaintrain-nutrition`'s own "under 20 s" speed check on a busy machine). (2) `claude/5s-pkuae` 1f9d995d, from bcd79a8c: prayer settings start in the member's own country and city (`prayer.defaultFor`; was Dubai for everyone), the run-plan heat note gives 998 for the UAE and 1122 for Pakistan (it gave Pakistan members 998) and the beginner 5 km plan now carries it. Tests: `pkuae-fit` all pass, 17 of 17 related unit files. **Why not merged:** at 13:43 another session (the twin coordinator; branches `claude/tw-labs`, `tw-mind`, `tw-move`, `tw-stage`) began committing straight onto `claude/five-star` in this working copy (7c210734, 593b7e41, 7ebe2b5f) and still had `js/app.js` open at 14:01. The rule is no overlapping work and no merge without a full unit pass on still code, so both branches wait. A baseline unit run on this working copy reached 607 of 685 before I stopped it: 2 failures, neither from this run's branches (which are not merged): `volume.test.mjs` (its speed check, machine load 20 to 36 from other sessions' tests) and `store-recover.test.mjs` (real on 7ebe2b5f: `S.twin` is created in `js/twin-consent.js` but is not in `LAZY_OBJECTS` in `js/store.js`; it belongs to the twin work, left for that session). Longevity code was not touched because `claude/tw-labs` is working on the blood files. **Next run:** if five-star is quiet, re-cut or rebase the two branches onto it (expect small conflicts in `package.json`, `sw.js` cache number and `js/app.js`), run the full unit suite, merge with --no-ff, then mark batches 1 to 3 done if the suite passes; then Longevity items 5 (under-18 gate on blood screens) and 1 (marker notes), and Pakistan/UAE items 2, 6 and 9.
- 2026-12-22 · Batch 3 merged (Performance Lab, Sleep and wearables, Mind; reports in `docs/roadmap/{perflab,sleep,mind}.md`), plus the design agent's decisions (`claude/5s-design2`, design.md section 10) and `claude/5s-allon`: QK said "switch on each and every feature", so the four Longevity results and cycle look-ahead ship on; privacy policy now states that deep analysis uploads video. QK also said push and install at my discretion: `claude/five-star` (6204b280) and `claude/5s-allon` pushed; iPhone install pending (phone unreachable). The first full browser run was stopped at 12/150 (all pass) because the code was still moving; one full unit + browser run started on 95cda6be. `studio-home-ui` double-tap failure seen by the design agent was machine load (passes 43/43 twice on a quiet machine). Known flaky: `privacy-payloads` blood pattern `6.66` can match a timestamp (owner: blood-report work). Next: batch 4 (Longevity after the One-phone session lands, Micronutrients, Pakistan/UAE fit).
- 2026-12-22 · Batch 2 merged into `claude/five-star` (10e376e4, cache v313): privacy, rehab, reliability, design; reports in `docs/roadmap/{privacy,rehab,reliability,design}.md`. Unit suite 546 of 546 before the design merge; full unit and all 150 browser tests running on the final code. One extra fix: unknown rehab programme id no longer breaks the Home/Training pain check (7170772c). Batch 3 started with Mind swapped in for Longevity, because the One-phone session is working on blood reports. Open owner decisions are listed in each department report; the largest is privacy (deep analysis uploads video while the policy says it is never sent).
- 2026-12-22 · Batch 1 tested on the merge: unit suite 532 of 532 files; 17 browser tests pass (the four new screens plus workout, food, coach, cycle, Home, Longevity, mobile layout and the main e2e). Not run: the other ~125 browser tests; nothing on a phone. `tests/review-coach-2.test.mjs` fixed (it depended on the calendar date) and added to test:unit.
- 2026-12-22 · Batch 1 merged into `claude/five-star` (ffd2ba7c, cache v312): strength, nutrition, coaching, cycle; reports in `docs/roadmap/<dept>.md`. Unit suite and browser tests on the merge in progress. Batch 2 started from ffd2ba7c on branches `claude/5s-rehab`, `claude/5s-design`, `claude/5s-privacy`, `claude/5s-reliability`.
- 2026-12-22 · A network drop stopped all four batch-1 helpers before any commit. Strength, coaching and cycle resumed in their worktrees (cycle's branch had been cut from old main; reset to c9d523fe); nutrition restarted clean. QK: start batch 2 as soon as batch 1 is merged; free disk space without asking (rebuildable items only).
- 2026-12-22 · Batch 1 started. Base: `claude/longevity-master` a33eb983 (four Longevity results behind a switch; one Recovery rule).

## Needs QK (running list; only he can do these)

- **25 Dec:** two sessions are now writing to `claude/five-star` (this daily job and the twin coordinator). Say which one merges into it, or this job will keep waiting whenever the other is active.
- **25 Dec:** switch on `microsSupplements`? (supplements shown beside food on the vitamins and minerals card; built, tested, off.)
- A dietitian for the micronutrient figures; a native Urdu reader; the Pakistan food composition table as a file. Details in `micronutrients.md`, `pakistan-uae.md`, `longevity.md`.
- Real clients for a pilot (10–20 people for a month).
- Clinician sign-offs: physio (rehab), therapist (mood check), doctor (Longevity rules).
- Accuracy checks against real equipment or weighed food.
- A blood-test lab partner in Pakistan or the UAE.
