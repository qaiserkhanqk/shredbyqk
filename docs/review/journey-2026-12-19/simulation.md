# Client-journey simulation (journey100k) · 20 Dec 2026

Branch `claude/j-sim`, based on `22d27c26` (the journey baseline). Tool: `tools/journey100k/` (README there). It does not
touch `tools/study100k/`. No app file under `js/` was changed; `sw.js` untouched.

## What was built

- **Generator** (`generator.mjs`): 100,000 distinct scenarios from seed `20261219`, deterministic and independent of the
  host time zone (no `Date`, no `Math.random`). Exact quotas: 70 female / 28 male / 2 not stated in every block of 100
  (the brief's "approximately 70% female, for stress testing"); 21 decision families in equal shares. Strata: the nine
  segments the brief names (new, returning, older, busy, low connectivity, injury, athlete, private mode, wearable-free),
  three languages, Karachi / Dubai / travel (to Dubai, Karachi, London, Riyadh), six cities, six devices, four wearable
  states, three connectivity states, nine restriction states, six diets and nine exclusions, eight plan-day patterns and
  five plan times, stages day one / week one / months 1, 3, 6, 12 / three years, clocks over 9 Nov 2026 – 2 Feb 2027 at
  every hour (month and year edges). Events derived per scenario: double training day, travel, short sleep, declined tool,
  opt-out, goal reached, voluntary pause, account switch, urgent restriction, correction, rest day.
- **Probes** (`probes.mjs`): build in-memory phone state for each scenario and call the build's real modules (the entry
  points the brief's 28 checks use) loaded from `--root`. Offline and flaky scenarios pass state through a save-and-reload
  round trip. A missing module reports "not measurable" for that build, never a pass.
- **Expectations** (`expectations.mjs`): written from the brief and its 28 checks; imports nothing from `js/` (a test
  enforces it). 108 rules occur in the baseline run, each naming one of the ten measures and its source. 22 are counterexamples (what must stay
  available, so over-blocking fails). 4 are marked `[derived]` (one step beyond the brief's checks; reported separately).
- **Runner** (`run.mjs`): ≤ 3 workers (hard cap), one time zone per batch (Node re-reads `TZ` on assignment; tested),
  checksum over verdicts only, per-measure and per-rule denominators, subgroup tables on 21 axes, every failing seed,
  one greedily minimised reproduction per failing rule, `pair`, `compare` and `replay`.

## Proof runs

| Run | Result |
|---|---|
| Unit tests, generator (15) | pass in Asia/Dubai and Asia/Karachi |
| Unit tests, expectations (20, incl. a 1,200-scenario run on this checkout: no probe error, controls hold) | pass in Asia/Dubai and Asia/Karachi |
| Paired smoke, 5,000 scenarios, baseline `22d27c26` vs `claude/j-sim` (same js digest `530300fbf8ce137a`), run twice | all four checksums `4366b39dfe5d244860c2177b8a0be735c69bd0f2a2953bbcc918c99c293637b7`; 5,000 / 5,000 scenarios unchanged, 0 flips |
| Full baseline, 100,000 scenarios, 3 workers, 83 s | checksum `83bd7d7ed4e04ea008e96e46f72f7e1ce26dcd176b605991f8e85f4bfe539a8a`; 100,000 distinct; 0 errors; 0 not measurable; 50,812 scenarios (50.8%) fail at least one rule |
| QK-Client-Journey-Checks.mjs (unchanged) | 28 checks · 3 pass · 25 gaps in Karachi and in Dubai |

The baseline is a `git archive 22d27c26 js` snapshot at `~/shredbyqk-journey100k/builds/baseline-22d27c26` (identical to
this branch's `js/`). The journey worktree itself has moved on (`d1808db5`), so it is no longer the baseline.

### Exact commands for the paired run

```sh
cd /Users/qaiserkhan/shredbyqk/.claude/worktrees/j-sim
# baseline snapshot (once)
mkdir -p ~/shredbyqk-journey100k/builds/baseline-22d27c26
git archive 22d27c26 js | tar -x -C ~/shredbyqk-journey100k/builds/baseline-22d27c26
# smoke (done twice here: tags smoke1, smoke2)
node tools/journey100k/run.mjs pair --base ~/shredbyqk-journey100k/builds/baseline-22d27c26 \
  --cand /Users/qaiserkhan/shredbyqk/.claude/worktrees/j-sim --n 5000 --workers 3 --tag smoke1
# full baseline (done once)
node tools/journey100k/run.mjs run --root ~/shredbyqk-journey100k/builds/baseline-22d27c26 --n 100000 --workers 3 --name baseline-22d27c26-n100000
# integrator, later: freeze the merged build and pair it with the baseline
mkdir -p ~/shredbyqk-journey100k/builds/merged && git archive <merged-sha> js | tar -x -C ~/shredbyqk-journey100k/builds/merged
node tools/journey100k/run.mjs pair --base ~/shredbyqk-journey100k/builds/baseline-22d27c26 \
  --cand ~/shredbyqk-journey100k/builds/merged --n 100000 --workers 3 --tag final
```

`pair` writes both runs and `~/shredbyqk-journey100k/<tag>-compare-n<N>-s20261219.json` (per-rule fixes and new
failures, scenario-level flips). Freeze a build with `git archive` rather than pointing at a live worktree.

## Baseline findings (100,000 scenarios, build 22d27c26)

Denominators are rule checks in the scenarios that test that decision. "Reproduced" = the simulation reproduces the
brief's check across the generated variety. Full tables: `simulation/report.md`; numbers: `simulation/summary.json`.

| Finding | Brief check | Rule(s) | Before (failed / checked) | Reproduced? |
|---|---|---|---|---|
| Move from a legacy display date finds no date | 01 | plan.move.legacyDate | 1,677 / 1,781 | yes (ISO dates pass: 0 / 1,757) |
| Accepted rest still allows exercise; evening question still asked | 02 | rest.noExercise · rest.noTrainQuestion | 2,157 / 2,157 · 1,067 / 2,157 | yes |
| Accepted shorter plan does not cap a scalar plan (preview ≠ execution) | 03 | shorter.cap · shorter.notLonger | 1,669 / 2,325 each | yes (day-budget maps pass) |
| Optional time follow-up ignores every opt-out (global, muted, listening, day one, already asked today) | 04 | ask.*.recurringFollowUp | 2,925 / 2,925 | yes; the shared allowance itself passes (0 / 3,352) |
| Calm-only afternoon becomes "log food"; "nothing logged" with meals logged | 05 | home.calm.focus · home.meals.notEmpty | 302 / 302 · 723 / 3,072 | yes |
| Unlogged lighter days scored as failures; summary counts them | 06 | outcome.unknownNotFailure · outcome.line | 3,171 / 4,762 each | yes |
| Finish via goal choice keeps no summary; via membership does not void days; both still ask about today; a pause still asks | 07 | finish.* · pause.noAsk | 1,167 / 1,167 (summary); 1,177 / 1,177 (void); 2,344 / 2,344 (ask after finish); 937 / 937 (ask after pause) | yes; the asks are a wider reading of 07 |
| Two workout IDs counted as one; offline copies counted twice; finish minutes span the day | 08 | sessions.count · sessions.dedupe · sessions.finishMinutes | 3,487 / 4,762 · 1,901 / 1,901 · 2,922 / 3,030 | yes |
| Finish form score disagrees with Progress | 09 | form.finishAgrees | 3,640 / 4,762 | yes; Progress itself is right (0 / 4,762) |
| Urgent rehab warning does not block exercise, acknowledged or not | 10 | gate.urgent.exercise | 2,140 / 2,140 | yes; ill day and paused rehab block (0 / 1,195) |
| Demo lab result looks real / suppresses coaching | 11 | lab.sample.kept · lab.sample.noCoverage | 4,762 / 4,762 · 1,461 / 4,762 | yes |
| Gut idea or swap ignores exclusions or diet | 12–13 | gut.idea.exclusions · gut.swaps.exclusions | 147 / 3,786 · 941 / 3,786 | yes |
| Doses shown with an under-18 band, breastfeeding, trying for a baby | 14–15 | supp.{ageBandMinor,breastfeeding,trying}.noDose | 1,237 / 1,237 | yes; exact minor age, pregnancy and medicines withheld (0 / 1,304) |
| Doses shown with unknown age or unanswered health question | derived | supp.{noAge,unconfirmed}.noDose | 797 / 797 | derived rule: QK to confirm |
| Urgent Senses answer not first; saved answers show "Not checked yet" | 16–17 | senses.urgentFirst · senses.record.when | 2,356 / 2,356 · 4,398 / 4,398 | yes |
| Recorded sleep nights not used on Home | 18 | sleep.device.used | 1,633 / 1,633 | yes; never added to typed hours (0 / 1,216) |
| Typed hours shown over a recorded night | derived | sleep.both.recorded | 1,073 / 1,216 | derived rule |
| Hidden Cycle still listed | 19 | cycle.hidden | 2,013 / 2,347 | yes |
| Crown photo not counted as hair activity | 20 | hair.activity | 2,525 / 3,947 | yes |
| One wearable + one camera reading shown as a trend | 21 | pulse.noMixedTrend | 481 / 1,534 | yes |
| Activation and evidence disagree on a meal | 22 | meal.activation.agrees | 2,408 / 4,762 | yes |
| Demo or deleted work counted in the weekly total | 23 | week.demoExcluded · week.deletedExcluded | 918 / 918 · 127 / 127 | yes (deleted is new) |
| Pending, deleted, zero or duplicate meals in dairy and fibre | 24–25 | meal.dairy · meal.fibre.sameAsClean | 2,195 / 4,762 · 1,987 / 4,762 | yes |
| Declined Mind tools | §1 helpnow/moodui | mind.declined.* | 0 / 8,784 | no gap at module level (helpnow and mind-adapt already share `S.mindTools`); screens not tested |

Passing decisions (controls): urgent rest-only, coach lock, account switch, expired and stale proposals, started
sessions, undo of rest and of a shorter plan, ISO-date moves, Help now visible, pause not marked missed, exact-age minor,
pregnancy and medicines withheld, ill day and paused rehab blocking exercise, the shared question allowance.

**Counterexamples.** 22 rules, 28,127 checks, 236 failures, all `shorter.decline.unchanged`: a declined change on a
scalar plan still yields no cap for today, because the scalar is never read (the same cause as check 03).

**The ten measures** (non-counterexample rule checks): conflicting decisions 7,466 / 16,456; repeated questions
7,273 / 13,125; ignored preferences 5,072 / 21,330; false credit 12,871 / 22,815; missed restrictions 6,530 / 20,673;
duplicate records 2,888 / 5,157; stale recommendations 0 / 1,140; incorrect reports 22,055 / 42,823; failures to recover
2,844 / 6,085; unnecessary user work 2,706 / 2,849.

**Subgroups.** Failure rates are set by the decision family, not by the persona: female 51.1% of 70,000, male 49.4% of
28,000, not stated 49.1% of 2,000; every segment 50.2–51.0%; Karachi 50.5%, Dubai 50.6%, travel 50.4–50.8%; every stage
50.1–51.5%. By event: double training day 97.6%, invalid or mixed data 95.7%, opt-out 87.3%, rest day 76.0%, goal
reached 70.9%, voluntary pause 64.4%, short sleep 64.2%, urgent restriction 63.4%, declined tool 0%. These are rates
over a designed sample (every family equal), not estimates of how often real clients meet them.

## Interim check against the integrator's current journey head (informative only)

5,000 scenarios, baseline vs a `git archive d1808db5` snapshot: 659 rule failures fixed (cycle hidden 106, hair 137,
demo lab 238 + 63, pulse 28, sleep 87), **18 new failures, all `cycle.visible`**: male profiles with Cycle tracking on or
saved periods no longer see the Cycle row. The new rule (`js/cycle/visibility.js`) hides Cycle for anyone whose own
sign-up answer is "man". My expectation (from the brief's "preserve direct access to Cycle") shows it whenever Cycle
data exists and it is not hidden. This is a product decision for QK, not a test to weaken: if QK confirms the new rule,
change the `cycle.visible` condition in `expectations.mjs` (one line) and say so in the final report.
File: `simulation/interim-d1808db5-compare-n5000.json`.

## Files

- `tools/journey100k/` — rng, generator, expectations, probes, runone, worker, run, minimise, app, README
- `tests/journey100k-generator.test.mjs`, `tests/journey100k-expectations.test.mjs` (added to `test:unit`)
- `docs/review/journey-2026-12-19/simulation/` — baseline `summary.json`, `report.md`, `repro.json` (one minimised
  reproduction per failing rule), the interim comparison
- Outside the repo (`~/shredbyqk-journey100k/`, 24 MB): every run's `failures.ndjson.gz` (failing seeds with wanted and
  observed values) and `verdicts.ndjson.gz`; the two frozen builds

Migrations: none. Rollback: revert the two commits on `claude/j-sim`; delete `~/shredbyqk-journey100k/`.

## Not done or not verified

- Decisions are probed at module level, as the 28 checks are. No rendered screen, reminder delivery, server sync,
  multi-device race or phone is exercised; a fix made only in a screen caller can pass here and fail on the phone (and
  the reverse). The brief's device and screen checks still need doing.
- Language and device are strata only: no probed function takes them. Stage mostly sets plan age; the three-year
  histories do not replay three years of records.
- Longevity rows, weekly totals and meal patterns read the real clock; those families build records relative to it.
- Minimisation is a greedy single pass over persona fields and list knobs, not full delta debugging.
- Derived rules (unknown age, unanswered health question, recorded vs typed sleep, scalar plan minutes on decline) and the
  Cycle-for-men question need QK's decision.
- No retention, adherence or goal outcome is simulated. Any figure of that kind would be hypothetical.

## Needs QK / physio / clinician / real phone

- QK: the Cycle-for-men rule above; whether unknown age or an unanswered health question withholds doses.
- Real phone: rendered Home, Training and reminders for the decisions above, after the fixes.
