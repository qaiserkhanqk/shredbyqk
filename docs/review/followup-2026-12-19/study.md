# Follow-up 19 Dec 2026 · Phase 10: the 100,000-person paired study harness (evaluator 2.2.0)

Branch `claude/fu-study`, from 74e95c67. Synthetic people only. Nothing deployed, sent or applied.
This phase gets the harness ready. The full 100,000-person paired run is still to do. The integrator runs it after
merging (commands below). No retention or effectiveness figure appears in this report. The smoke-run numbers come
from a 1,000-person, 30-day check of the harness. They are not study results.

## What changed

| Area | Change |
|---|---|
| Scenarios | `tools/study100k/followup.mjs` holds the fifteen PHASE 10 failure families: HIST, DEL, WEAR, NUTR, PHYS, SHARE, ACCT, MSG, ACK, ONB, CAL, INT, GRAD, FB and EXIT. Each person draws each family with probability 0.2 [J] from a separate stream, `h32(20261219, personSeed, 0xF0)`. Scenario ids are stable, for example `HIST-QK000123-3f2k`. The family codes and stream numbers are fixed; renumbering them would change the ids. |
| No change to the people | The life and behaviour draws, the journey code and its order are untouched. The probes run after the journey and after the community pass, on their own synthetic phone. The probes do not read the journey, so they are the same in both arms. |
| How the probes measure | They call the build's own modules. Sync uses the build's `pushAll` and `Cloud` class against an in-memory coach server (`fakeServer`). That server accepts any column, parses PostgREST `eq/is/in/gt/gte/lt/neq` and `or=(and(...))` filters, and treats `deleted`, `deleted_at`, `tombstone` and `removed` as deletions. An unknown server function returns 404 and is listed. An unknown filter matches nothing and is also listed. Three behaviours live in screen code that cannot run in Node: the work-log delete, the rehab share toggle and the coach-message fetch, plus the entry-preview Continue, programme stop and leaving. For these the harness repeats the handler line by line and keeps a fingerprint of it. There are mirrors for 74e95c67 and for the new handlers on the fu-msgs, fu-rehab and fu-acq branches. If no fingerprint matches, the family reports `not measurable: glue-changed`. |
| Counts | Lost workouts and sets; resurrected deletions; wrong inactivity and lifecycle classes; undelivered revisions; false and lost read receipts; wrong acquisition counts; privacy or consent discrepancies (false refusals are counted as a control); misleading nutrition averages; wrong competition periods; wrong history days; duplicate and missed achievements; lost or repeated feedback questions. |
| Outcome classes | `outcomeClasses()` reads them from the journey record. Each is a separate yes/no per person: activation; meaningful retention; appropriate rest; maintenance; explicit cancellation; silent inactivity; graduation; return; return after graduation; goal achievement; goal recognition; false recognition; missed recognition. Every exit is attributed to a simulation assumption, to app behaviour (technical failure, or wins the person did not earn) or to unknown (`unexplained`). |
| Evaluator | Version 2.2.0. The digest now includes `followup.mjs`. The namespace key carries `followup: 1.0.0/20261219`. `--fu off` skips the probes; those folder names end in `-nofu`. `--pair` runs the probes once per arm, on the central reference run. Every other run is the journey alone. |
| Tables | `followup.csv`; `followup-paired.csv`, matched by scenario id, with fixed, regressed, defect in both, and not measurable on one side; `followup-not-measurable.csv`; `outcome-classes.csv`. `summary.json` adds totals. |
| Tests | New `tests/study100k-followup.test.mjs` (24 checks), added to `test:unit`. |

## Findings table

| Finding | Reproduced? | Before (74e95c67) | Fix (this branch) | After | Test file |
|---|---|---|---|---|---|
| The study could not measure any of the 15 new failure families | yes | no probes | seeded probes on a separate stream, measured through observable state | 15 families measured on 74e95c67; each helper's fix is credited (see below) | tests/study100k-followup.test.mjs |
| A new harness could shift the existing people | checked | — | probes run after the journey on a separate stream | 1,000/1,000 records identical to 2.1.2 except `ver` and `fu` | smoke run below; test "journey identical" |
| Outcome classes were mixed together | yes | status ledger only | `outcomeClasses` plus exit attribution | `outcome-classes.csv` | tests/study100k-followup.test.mjs |
| The stand-in server's first version treated an unknown filter as match-all, which deleted every row | yes, while checking fu-wsync | DEL looked unfixed on fu-wsync | `or/and` parsed; unknown operator matches nothing and is listed | fu-wsync DEL 0/25 | branch preview below |

### What the probes find on 74e95c67 (smoke run, 1,000 people, all measured)

These are harness checks. They are not rates for the real population.

| Family | Scenarios | With a defect | Notes |
|---|---|---|---|
| HIST back-dated workout after a sync | 199 | 199 | 398 sets never reach the coach (`s.at > mark.sessions`) |
| DEL deletion | 193 | 128 | every deletion after upload stays live on the server. A deletion before upload is fine. |
| WEAR late watch session | 200 | 200 | the late session is never uploaded. No duplicate achievement was found. |
| NUTR day marked incomplete | 202 | 160 | the coach card averages incomplete days (1,100 kcal shown, 2,000 kcal true) |
| PHYS edit during upload | 198 | 198 | the newer text is marked sent and never delivered |
| SHARE off and on again | 220 | 136 | after the sync, the server holds the opposite of the person's latest choice |
| ACCT one department, no name | 193 | 152 | another account connects. Owner, empty phone and the vault control: 0 false refusals. |
| MSG fetched, app closed | 213 | 131 | 187 messages marked read that were never shown |
| ACK offline, read later | 204 | 204 | 408 read receipts sent before the person read the messages |
| ONB one Continue, or a reopened link | 198 | 108 | "make my plan" counts the route twice; a reopened link counts the landing and route again |
| CAL Karachi/Dubai midnight | 208 | 0 | weeks, months and personal days all filed correctly |
| INT interrupted sync | 201 | 77 | sets are lost when the session upload is the request that fails |
| GRAD return after graduating | 209 | 209 | read as `programme-stopped` after "try something new", or as still `graduated` |
| FB declined feedback | 172 | 0 | — |
| EXIT pause, stop, leave | 178 | 0 | — |

### Preview against each helper branch (probe only, 25 scenarios a family, 19 Dec heads)

Each fix shows up in its own family, and no other family moved:

- **fu-owner:** ACCT 17 → 0.
- **fu-wsync:** HIST 25 → 0, DEL 18 → 0, WEAR 25 → 0 and INT 13 → 0.
- **fu-food:** NUTR 22 → 0.
- **fu-rehab:** PHYS 25 → 0 and SHARE 14 → 0.
- **fu-msgs:** MSG 21 → 0 and ACK 25 → 0.
- **fu-acq:** ONB 15 → 0.
- **fu-life:** GRAD 25 → 11. The 11 left are the "no choice" variant: a graduate who trains again without choosing anything is still shown as `graduated`. Whether that should read "returning" is a product question for QK, not a harness decision.

## Proof: paired smoke run (1,000 people × 30 days, stratified, 4 workers, Asia/Dubai)

Baseline root: `.claude/worktrees/final-brief` (74e95c67). Candidate root: this branch. It has the same `js/` because
the app fixes are on other branches. Outputs are in the scratchpad, not the repository.

| Check | Result |
|---|---|
| Completes | every run complete, 1,000/1,000, 0 missing shards, 0 harness errors |
| Deterministic | baseline twice, in separate output folders: checksum `7a8cae416f4f5446` both times. The candidate run also gives `7a8cae416f4f5446`: identical builds give identical records. |
| Original measures unchanged | 2.1.2 records (74e95c67 tools, same shard size) against 2.2.0: 1,000/1,000 identical when `ver` and `fu` are ignored. 2.2.0 `--fu off` against `--fu on`: 1,000/1,000 identical when `fu` is ignored. |
| Shard size matters (not new) | with different shard sizes, 168 records differ, all in `comp`. The community pass groups 20 opted-in people per shard, and that was already true in 2.1.2. Compare runs only at the same `--shard`. |
| Paired table | identical builds: 0 fixed and 0 regressed in every family |
| Cost | probes add about 110 CPU-ms a person. The 100,000-person reference run takes roughly 75 min a arm with 4 workers on this Mac (estimate). |

## Commands for the full paired study (integrator, after merging; free disk ≥ 3 GB; other jobs share the Mac)

```sh
cd <merged repo root>
NODE_PATH=/Users/qaiserkhan/shredbyqk-device/node_modules TZ=Asia/Dubai node tests/study100k-followup.test.mjs
TZ=Asia/Dubai node tools/study100k/run.mjs verify-manifest      # must report digest 6d1a6fe32e6dc921
# baseline = a clean checkout of 74e95c67 (e.g. .claude/worktrees/final-brief); candidate = the merged tree
TZ=Asia/Dubai node tools/study100k/run.mjs --pair <baselineRoot> <candidateRoot> \
  --sets neutral,conservative,central,favourable --days 365 \
  --seeds 20261217,20261218,20261219 --extend-central 1095 --features all --workers 4
# then check reports/main-pair/central-365-s20261217/followup-not-measurable.csv: any "glue-changed" line means a
# screen handler changed again; point GLUE.<name>.alt in tools/study100k/followup.mjs at it and rerun that one run.
```

`--pair` uses the harness in the tree it runs from on both roots, so both arms get the same evaluator. If it stops, the
same command resumes it. The probes run only in the two `central-365-s20261217` runs.

## Migrations and rollback

None. No app code, no `sw.js`, no Supabase change. To roll back, revert the four commits on `claude/fu-study`. The 2.1.2
tools at 74e95c67 still reproduce the earlier outputs.

## Not done or not verified

- The full 100,000 × 365-day paired run is not done, by instruction.
- No 365-day smoke run was done; 30 days only.
- The screen-code mirrors repeat handler lines that do not run in Node. A real browser run of those handlers is outside
  this harness. The fingerprints only show the mirrored line is still present.
- The mirrors for the helpers' handlers come from the branch heads at about 15:00 on 19 Dec. A later change to those
  lines makes the family report not measurable; it never counts it as passed.
- The probe server returns 404 for every server function, including `board_consent` and `sync_sets`. Builds are
  measured on their older-server path. Behaviour with the migrations applied is covered by the helpers' PGlite tests,
  not by this study.
- "Graduate trains again without choosing" counts as `returning` in the GRAD truth. QK should confirm that definition.
- The outcome classes and exit attribution come from the synthetic model. They are not real-world retention, and they
  do not show commercial or clinical effectiveness.

## Tests (this branch)

| Test | Asia/Dubai | Asia/Karachi |
|---|---|---|
| tests/study100k-followup.test.mjs | 24 passed, 0 failed | 24 passed, 0 failed |
| tests/study100k-evaluator.test.mjs | 14 passed | needs Dubai (by design) |
| tests/study100k-ledger.test.mjs | 11 passed | needs Dubai (by design) |
| tests/study100k-habit-truth.test.mjs | 7 passed | 7 passed |

### 19 Dec 2026, after the merge: one test for every build

`tests/study100k-followup.test.mjs` reads which fixes a build carries from concrete markers in its `js/` (`FIX` in the
test). These markers are:

| Fix | Families | Marker |
|---|---|---|
| fu-wsync | HIST, DEL, WEAR, INT | `js/setsync.js` |
| fu-food | NUTR | `js/fooddays.js` |
| fu-rehab | PHYS | `joints.ackReview` |
| fu-rehab | SHARE | `rehab-share.decideShare` |
| fu-owner | ACCT | `owner.deviceHeld` |
| fu-acq | ONB | `acquisition.decide` and the fu-acq mirror |
| fu-msgs | MSG, ACK | `js/coachinbox.js` and the fu-msgs mirror |
| fu-life | GRAD | `opportunity.latestGoalAt` |

When a family's marker is absent, the test requires the defect to be found. When it is present, the test requires zero
defects. The reference-implementation checks run on every build, and each forces the 74e95c67 mirror it was written
for.

Results, 24 checks:

| Build | Fixes found | Asia/Dubai | Asia/Karachi |
|---|---|---|---|
| 74e95c67 | none | 24 passed | 24 passed |
| merged `claude/followup-1219` (465b5f9b) | sets, food, review, share, owner, acq | 24 passed | 24 passed |
| fu-msgs `js/` | msgs | 24 passed | 24 passed |
| fu-life `js/` | life | 24 passed | 24 passed |
