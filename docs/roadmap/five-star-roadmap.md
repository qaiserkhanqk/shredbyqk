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
| 4 | Longevity · Micronutrients · Pakistan/UAE fit | Function Health/InsideTracker · Cronometer · none | not started (Longevity waits for the One-phone session on `claude/one-phone-69b95a`, which is editing blood reports) |

## Progress log (newest first)

- 2026-12-22 · Batch 3 merged (Performance Lab, Sleep and wearables, Mind; reports in `docs/roadmap/{perflab,sleep,mind}.md`), plus the design agent's decisions (`claude/5s-design2`, design.md section 10) and `claude/5s-allon`: QK said "switch on each and every feature", so the four Longevity results and cycle look-ahead ship on; privacy policy now states that deep analysis uploads video. QK also said push and install at my discretion: `claude/five-star` (6204b280) and `claude/5s-allon` pushed; iPhone install pending (phone unreachable). The first full browser run was stopped at 12/150 (all pass) because the code was still moving; one full unit + browser run started on 95cda6be. `studio-home-ui` double-tap failure seen by the design agent was machine load (passes 43/43 twice on a quiet machine). Known flaky: `privacy-payloads` blood pattern `6.66` can match a timestamp (owner: blood-report work). Next: batch 4 (Longevity after the One-phone session lands, Micronutrients, Pakistan/UAE fit).
- 2026-12-22 · Batch 2 merged into `claude/five-star` (10e376e4, cache v313): privacy, rehab, reliability, design; reports in `docs/roadmap/{privacy,rehab,reliability,design}.md`. Unit suite 546 of 546 before the design merge; full unit and all 150 browser tests running on the final code. One extra fix: unknown rehab programme id no longer breaks the Home/Training pain check (7170772c). Batch 3 started with Mind swapped in for Longevity, because the One-phone session is working on blood reports. Open owner decisions are listed in each department report; the largest is privacy (deep analysis uploads video while the policy says it is never sent).
- 2026-12-22 · Batch 1 tested on the merge: unit suite 532 of 532 files; 17 browser tests pass (the four new screens plus workout, food, coach, cycle, Home, Longevity, mobile layout and the main e2e). Not run: the other ~125 browser tests; nothing on a phone. `tests/review-coach-2.test.mjs` fixed (it depended on the calendar date) and added to test:unit.
- 2026-12-22 · Batch 1 merged into `claude/five-star` (ffd2ba7c, cache v312): strength, nutrition, coaching, cycle; reports in `docs/roadmap/<dept>.md`. Unit suite and browser tests on the merge in progress. Batch 2 started from ffd2ba7c on branches `claude/5s-rehab`, `claude/5s-design`, `claude/5s-privacy`, `claude/5s-reliability`.
- 2026-12-22 · A network drop stopped all four batch-1 helpers before any commit. Strength, coaching and cycle resumed in their worktrees (cycle's branch had been cut from old main; reset to c9d523fe); nutrition restarted clean. QK: start batch 2 as soon as batch 1 is merged; free disk space without asking (rebuildable items only).
- 2026-12-22 · Batch 1 started. Base: `claude/longevity-master` a33eb983 (four Longevity results behind a switch; one Recovery rule).

## Needs QK (running list; only he can do these)

- Real clients for a pilot (10–20 people for a month).
- Clinician sign-offs: physio (rehab), therapist (mood check), doctor (Longevity rules).
- Accuracy checks against real equipment or weighed food.
- A blood-test lab partner in Pakistan or the UAE.
