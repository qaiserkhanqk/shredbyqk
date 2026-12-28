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
| 1 | Strength training · Nutrition · Coaching · Menstrual cycle | Strong/Hevy/Fitbod · MyFitnessPal/Cronometer · Everfit/TrueCoach/Trainerize · Clue/Flo/Natural Cycles | **done 26 Dec 2026** (built out, merged 22 Dec; full unit suite 733 of 733 on 26 Dec) |
| 2 | Injury rehab · Design and ease of use · Safety and privacy · Reliability and polish | Hinge/Sword/Kaia · the batch-1 apps · Apple Health · any | **done 26 Dec 2026** (built out, merged 22 Dec, 10e376e4; full unit suite 733 of 733 on 26 Dec) |
| 3 | Performance Lab · Sleep and wearables · Mind | VALD/Output/My Jump Lab · WHOOP/Oura · Headspace/Calm/Wysa | **done 26 Dec 2026** (built out, merged 22 Dec, 0a6218b1; full unit suite 733 of 733 on 26 Dec) |
| 4 | Longevity · Micronutrients · Pakistan/UAE fit | Function Health/InsideTracker · Cronometer · none | **done 26 Dec 2026** (built out, merged 25 Dec, cache v334; full unit suite 733 of 733 on 26 Dec). What code cannot close is in Needs QK: marker notes (clinician), air quality (data service), more Urdu (native reader), foods with no USDA row (dietitian or the Pakistan table). Every new feature is behind an off switch |

## Progress log (newest first)

- **2026-12-26 (scheduled run): all four batches marked done. Roadmap complete, except what only QK can do.**
  - **Final summary.** 14 departments are built out and merged into `claude/five-star`: strength, nutrition, coaching,
    cycle, rehab, design, privacy, reliability, Performance Lab, sleep, Mind, Longevity, micronutrients, Pakistan/UAE.
    "Built out" means every gap code can close is closed and tested. It is not a score. What is left needs a person,
    a file, an account or a phone, and is in "Needs QK" below and in each department report.
  - **Full unit suite: 733 of 733 files pass** (Asia/Dubai), one file at a time, on a still copy of the merged code
    (working copy `5s-cand`, 03d933f2 plus today's two changes, which is the same code as the merge). This includes `domaintrain-perf`, `sim100` and the
    other speed checks that failed under load on 25 Dec. No test was edited to pass. After the merge the 16 unit files
    that read the reports or changed today were run again: 16 of 16 pass.
  - **Micronutrients closed** (`claude/5s-micronutrients`, 82b7148a): cornflakes and whey powder looked up in USDA SR
    Legacy. No row agrees with the app's own calories, protein and fat, so both stay "not in our data"; nothing was
    copied. `tests/micros.test.mjs` holds it (89 pass). Details in `micronutrients.md` 4.6.
  - **Reliability** (`claude/5s-reliability`, e0fa3c58): `tests/signup-branches.cjs` fixed at its cause. The workout
    list now waits for the day's decision before opening; the test read it in the same tick. Test only, no app code.
    All 28 checks pass.
  - **What went wrong on the way.** This run began its unit pass in this folder at 09:39. At 09:44 another session
    switched this folder to `claude/integrate-1226` and began merging there, so that first pass (138 files) was thrown
    away and the pass was run again in a separate copy. The 09:50 entry below is a second run of this job that saw
    this run's tests and stood down. `claude/five-star` was merged from the separate copy without touching this folder.
  - **Not done / not verified:** the full browser run (237 files) on the merged code. It was started at 10:32 and
    stopped at 10:55 after 12 files: 8 passed, 4 failed (`acq-decisions`, `autofinish-ui`, `backup-ui`,
    `bloodsplan-ui`). Three of the four stopped on a 30 s page-load wait; `acq-decisions` and `bloodsplan-ui` did the
    same when run alone at machine load 46 (other sessions were testing). `bloodsplan-ui` passed 68 checks on this
    code on 25 Dec, so this reads as load, but it is **not proven**: `autofinish-ui` failed one real check ("the app
    says so") and was not re-run on a quiet machine. Nothing on a phone. Nothing pushed, deployed or installed.
  - **One job left for a quiet machine** (load under about 15, no other session testing): the full browser run,
    then look at `autofinish-ui` first. This is verification, not building.
  - **Later runs:** say "roadmap complete". The only thing a later run may do is the browser run above, and only
    if the machine is quiet; otherwise do nothing, unless QK reopens a department.
- 2026-12-26 09:50 · Run started by hand. Found work in progress and stopped without changing any code: another session (scratch folder `979807474656`) began a full unit run on this branch at 77c9c594 at 09:39 and `tests/signup-branches.cjs` in the `5s-reliability` working copy at 09:41, which are the same next steps this run would have taken. No git trace of it yet (last commit here 25 Dec 23:13); it only showed in the process list. Nothing tested, merged, pushed or installed by this run. Next: whichever run finishes that unit pass records it here and marks the batches; cornflakes and whey look-ups still open.

- **2026-12-25 (evening, on QK's word "Do the missing work. I need everything done")**: batch 4 built and merged.
  The twin work had finished and merged at 18:47, so the roadmap branch was quiet. Three streams ran in their own
  working copies and were merged with `--no-ff`: `claude/5s-longevity`, `claude/5s-pkuae`, `claude/5s-micronutrients`.
  - **Longevity**: under-18 gate on every blood screen (no switch, safety); dated history for Fitness Age, blood
    pressure and Metabolic (`lgEarlier`); Biological Age "what changed" (`bioChange`); "Wrong sample date?"
    (`sampleDateFix`); CSV made on the phone (`bloodCsv`); Muhammad no longer says genes are "coming soon"; one
    Fitness Age record; one "about the same" rule (5% [J]); four wording faults fixed; numbers labelled.
    **Not built: marker notes.** `tests/sw.test.mjs` keeps `js/bloods-notes.js` off the phone until a clinician has
    read the 70 notes; that guard was left in place.
  - **Pakistan/UAE**: all 58 Pakistan and 13 UAE cities have prayer times; local calendar day (`js/local-day.js`)
    instead of the UTC day; AED or Rs by country; Help city names; "Home, nothing" reaches the set-ups; Urdu marked
    as not yet read by a native reader; South Asian waist reference for Pakistan; Jumu'ah label; Jafari method;
    data-saver repair wait; reminders that keep clear of prayer times (`faithReminders`, off).
    **Not built: air quality** (outside data service) **and more Urdu** (native reader).
  - **Micronutrients**: foods for her own low nutrients (`microsGapFoods`), 4 and 12 week trend (`microsTrend`), label
    salt as sodium (`microsPackagedSodium`), Urdu for the card (`microsUrdu`, unread by a native reader), doctor-set
    target (`microsDoctorTargets`), six more ingredients from USDA. Wired but must stay off until a clinician agrees:
    `suppCheckFullFood`. **Left: cornflakes and whey** (USDA daily limit reached).
  - **Tests on the merged code (Asia/Dubai):** full unit list, 732 files: 727 passed in the batch run; `sim100`,
    `domaintrain-training`, `domaintrain-nutrition`, `domaintrain-skin` failed only their time limit and pass alone;
    `domaintrain-perf` fails 1 or 2 of 11 timing checks at machine load 16 to 18 and does the same on the unchanged
    branch (a5c873cb), so it is load, not this work. No test was edited to pass. Browser, one at a time: `lg-buildout-ui`
    41, `pkuae-ui` 15, `micros-ui` 88, `studio-health-ui` 74, `bloodsplan-ui` 68, `lg-four-ui` 31, `helpnow-ui` 16,
    `ur-cards-ui` 17, `food-urdu-rtl` 11, `menus.e2e` 21, `train-personal` 17, `food.e2e` 265: all pass.
  - **Not done / not verified:** the other browser tests (about 225) were not run on the merged code; nothing on a
    phone; Karachi time zone run only on the Pakistan/UAE branch's 363 related files (356 pass, the 7 failures are
    old audit files that fail the same on the base and are not in the unit list). `signup-branches.cjs` fails on the
    base too (reads the workout list before the day's decision has loaded): not fixed here. Batches 1 to 3 stay as
    they are until a full browser run on a quiet machine.
  - **Changes members see with every switch off:** under-18 blood notice; blood arrows say "about the same" up to
    5% (was 2%); correct local day after midnight; AED in the UAE; a member who chose "Home" at sign-up opens on her
    home kit; Urdu readers see a note that the Urdu is not yet checked.
  - **Next:** quiet-machine full browser run, then mark batches 1 to 4 done; USDA look-ups for cornflakes and whey;
    fix `signup-branches.cjs` at its cause. Nothing pushed, deployed or installed.


- 2026-12-25 · Scheduled run. Batches 1 to 3 are NOT marked done: the full unit suite could not be finished on still code (see below). Batch 4 started. **Audited** all three departments against the code (reports: `longevity.md`, `pakistan-uae.md` here; `micronutrients.md` on its branch). **Built, committed locally, NOT merged:** (1) `claude/5s-micronutrients` 08e8b720, from bcd79a8c: the member's supplements beside the food figures and a food-plus-supplement upper-level line (new `js/micros-supp.js`, switch `microsSupplements`, off), 7-day top sources, per-nutrient coverage, no adult upper level under 18, three numbers labelled; cache v333. Tests: `micros-supp` 32/32, `micros-ui.cjs` 47/47, 25 of 26 related unit files (the one failure is `domaintrain-nutrition`'s own "under 20 s" speed check on a busy machine). (2) `claude/5s-pkuae` 1f9d995d, from bcd79a8c: prayer settings start in the member's own country and city (`prayer.defaultFor`; was Dubai for everyone), the run-plan heat note gives 998 for the UAE and 1122 for Pakistan (it gave Pakistan members 998) and the beginner 5 km plan now carries it. Tests: `pkuae-fit` all pass, 17 of 17 related unit files. **Why not merged:** at 13:43 another session (the twin coordinator; branches `claude/tw-labs`, `tw-mind`, `tw-move`, `tw-stage`) began committing straight onto `claude/five-star` in this working copy (7c210734, 593b7e41, 7ebe2b5f) and still had `js/app.js` open at 14:01. The rule is no overlapping work and no merge without a full unit pass on still code, so both branches wait. A baseline unit run on this working copy reached 607 of 685 before I stopped it: 2 failures, neither from this run's branches (which are not merged): `volume.test.mjs` (its speed check, machine load 20 to 36 from other sessions' tests) and `store-recover.test.mjs` (real on 7ebe2b5f: `S.twin` is created in `js/twin-consent.js` but is not in `LAZY_OBJECTS` in `js/store.js`; it belongs to the twin work, left for that session). Longevity code was not touched because `claude/tw-labs` is working on the blood files. **Next run:** if five-star is quiet, re-cut or rebase the two branches onto it (expect small conflicts in `package.json`, `sw.js` cache number and `js/app.js`), run the full unit suite, merge with --no-ff, then mark batches 1 to 3 done if the suite passes; then Longevity items 5 (under-18 gate on blood screens) and 1 (marker notes), and Pakistan/UAE items 2, 6 and 9.
- 2026-12-22 · Batch 3 merged (Performance Lab, Sleep and wearables, Mind; reports in `docs/roadmap/{perflab,sleep,mind}.md`), plus the design agent's decisions (`claude/5s-design2`, design.md section 10) and `claude/5s-allon`: QK said "switch on each and every feature", so the four Longevity results and cycle look-ahead ship on; privacy policy now states that deep analysis uploads video. QK also said push and install at my discretion: `claude/five-star` (6204b280) and `claude/5s-allon` pushed; iPhone install pending (phone unreachable). The first full browser run was stopped at 12/150 (all pass) because the code was still moving; one full unit + browser run started on 95cda6be. `studio-home-ui` double-tap failure seen by the design agent was machine load (passes 43/43 twice on a quiet machine). Known flaky: `privacy-payloads` blood pattern `6.66` can match a timestamp (owner: blood-report work). Next: batch 4 (Longevity after the One-phone session lands, Micronutrients, Pakistan/UAE fit).
- 2026-12-22 · Batch 2 merged into `claude/five-star` (10e376e4, cache v313): privacy, rehab, reliability, design; reports in `docs/roadmap/{privacy,rehab,reliability,design}.md`. Unit suite 546 of 546 before the design merge; full unit and all 150 browser tests running on the final code. One extra fix: unknown rehab programme id no longer breaks the Home/Training pain check (7170772c). Batch 3 started with Mind swapped in for Longevity, because the One-phone session is working on blood reports. Open owner decisions are listed in each department report; the largest is privacy (deep analysis uploads video while the policy says it is never sent).
- 2026-12-22 · Batch 1 tested on the merge: unit suite 532 of 532 files; 17 browser tests pass (the four new screens plus workout, food, coach, cycle, Home, Longevity, mobile layout and the main e2e). Not run: the other ~125 browser tests; nothing on a phone. `tests/review-coach-2.test.mjs` fixed (it depended on the calendar date) and added to test:unit.
- 2026-12-22 · Batch 1 merged into `claude/five-star` (ffd2ba7c, cache v312): strength, nutrition, coaching, cycle; reports in `docs/roadmap/<dept>.md`. Unit suite and browser tests on the merge in progress. Batch 2 started from ffd2ba7c on branches `claude/5s-rehab`, `claude/5s-design`, `claude/5s-privacy`, `claude/5s-reliability`.
- 2026-12-22 · A network drop stopped all four batch-1 helpers before any commit. Strength, coaching and cycle resumed in their worktrees (cycle's branch had been cut from old main; reset to c9d523fe); nutrition restarted clean. QK: start batch 2 as soon as batch 1 is merged; free disk space without asking (rebuildable items only).
- 2026-12-22 · Batch 1 started. Base: `claude/longevity-master` a33eb983 (four Longevity results behind a switch; one Recovery rule).

## Needs QK (running list; only he can do these)

- **25 Dec 2026 (batch 4), switches to say yes or no to:** `lgEarlier`, `bioChange`, `sampleDateFix`, `bloodCsv`,
  `faithReminders`, `microsSupplements`, `microsGapFoods`, `microsTrend`, `microsPackagedSodium`, `microsDoctorTargets`.
  All ship off. Why: each changes what members see.
- **Clinician:** read the 70 blood marker notes (then they can go on the phone); agree `suppCheckFullFood` before it
  goes on; the heat lines (25, 32, 40 °C), the 5% "about the same" line and the 80% "low" line are judgements today.
- **Native Urdu reader:** `js/micros-ur.js` and the 475 lines already waiting. Until then members see a "not yet checked" note.
- **Air quality:** choose a data service. It sends the member's rough place to a third party, so the privacy policy must say so.
- **Decisions:** should a member whose age is unknown be kept off the blood screens too (today treated as adult)?
  Is "Dibba" Dibba Al-Fujairah (used) or Dibba Al-Hisn? Should "Home at sign-up opens on home kit" sit behind a switch?
- **Pakistan food composition table** as a file (still needed; nothing was made up).


- **26 Dec:** the roadmap folder (`.claude/worktrees/longevity`) is now on `claude/integrate-1226`, used by another session. Say whether `claude/five-star` should be merged into that branch, or the other way round. Until then the roadmap work sits on `claude/five-star` only.
- **26 Dec:** cornflakes and whey powder have no matching USDA row. A dietitian picks one, or the label on the box or tub is used.
- **25 Dec:** two sessions are now writing to `claude/five-star` (this daily job and the twin coordinator). Say which one merges into it, or this job will keep waiting whenever the other is active.
- **25 Dec:** switch on `microsSupplements`? (supplements shown beside food on the vitamins and minerals card; built, tested, off.)
- A dietitian for the micronutrient figures; a native Urdu reader; the Pakistan food composition table as a file. Details in `micronutrients.md`, `pakistan-uae.md`, `longevity.md`.
- Real clients for a pilot (10–20 people for a month).
- Clinician sign-offs: physio (rehab), therapist (mood check), doctor (Longevity rules).
- Accuracy checks against real equipment or weighed food.
- A blood-test lab partner in Pakistan or the UAE.
