# 100,000-scenario regression comparison (QK 4.7 brief, Batch 4)

21 December 2026. **Simulated people, not real users.** Old build `claude/studio` 2b12b641 (v309) against this branch
frozen at f9492186 (all Batch 1 logic fixes and the merge with ca99f180). Tool: `tools/study100k/run.mjs pair`, 3
workers, 365 days, seed 20261217, two scenario sets: `neutral` (no follow-up probes) and `central` (with follow-up
probes). Reports: `~/shredbyqk-study100k/v2/reports/qk47-pair/` (dashboards and CSVs, not in the repository).

## Result

| Set | Old build | This branch | Checksum (old = branch) |
|---|---|---|---|
| neutral, 100,000 people | complete, 0 harness errors, 0 app exceptions | complete, 0, 0 | `b3f67a4ec6f49d17` = `b3f67a4ec6f49d17` |
| central, 100,000 people | complete, 0, 0 | complete, 0, 0 | `271b5b6364d1fbb9` = `271b5b6364d1fbb9` |

**Every simulated outcome is identical**: the same people active at 365 days, reached their goal, dropped out in the
first 30 days and kept going after their goal; 0 gained, 0 lost. In the central set, 15 follow-up problem types with
about 20,000 matched scenarios each show **0 regressed and 0 fixed**. The department checks make the same number of
decisions on both builds with **0 disagreements** with the reference.

## What this does and does not show

- **Shows:** none of this branch's changes alter anything the simulation exercises: sign-up, training recognition,
  session write/read, competition scoring and privacy, supplement safety, the rehab safety rules it models, goal
  recognition and transitions, the age gate, wearable duplicates, sleep/mind recent changes. No crash, in 400,000
  simulated person-years.
- **Does not show:** that the Batch 1 fixes work. The simulation does not reach them: mood check, cycle, food photos,
  memory, skin and hair, longevity, blood work and 3D replay record **0 decisions** on both builds, and the meal
  display, the rehab page and the sleep tile are screens it doesn't draw. Even the B1-3 change (when a planned workout
  counts as done), which changes 13 older unit checks, moved no simulated outcome, so the simulation's people do not go
  through the calendar, Home day status or the learning model's "done" rule. Those fixes rest on their own reproducing
  tests (`CHANGELOG.md`).
- Commits after f9492186 (cache v311, CSS, Urdu chat and Nutrition display, the `trainAsk` and test-fixture changes)
  were not put through the simulation. The display changes cannot reach it; the `trainAsk` change is in the same
  learning-model area the simulation did not exercise. Re-running would add no information until the simulation covers
  these areas.
- Behaviour in the simulation is modelled, not observed. It cannot stand in for the 20-person round or any real use.

**Follow-up (proposed):** give the simulation scenarios for the areas it records no decisions in, starting with the mood
check (item 9 answered above 0), a warm-up-only day and a hidden-calories day, so a future comparison can catch a
regression in them.

## Tables (generated from the report CSVs)

### central-365-s20261217

| Run | People | Complete | Harness errors | App exceptions |
|---|---|---|---|---|
| base-2b12b641-v2-central-365-s20261217 | 100000 | True | 0 | 0 |
| qk47-f9492186-v2-central-365-s20261217 | 100000 | True | 0 | 0 |

| Outcome (everyone, paired) | Old build | Branch | Gained | Lost | Difference (pct points, 95% CI) |
|---|---|---|---|---|---|
| active at horizon | 16,195 | 16,195 | 0 | 0 | +0.00 (+0.00 to +0.00) |
| goal achieved by deadline | 6,578 | 6,578 | 0 | 0 | +0.00 (+0.00 to +0.00) |
| early abandonment (not active at day 30) | 20,213 | 20,213 | 0 | 0 | +0.00 (+0.00 to +0.00) |
| maintenance after goal (active at horizon among achievers) | 7,367 | 7,367 | 0 | 0 | +0.00 (+0.00 to +0.00) |

| Follow-up family | Matched | Defect, old | Defect, branch | Fixed | Regressed | In both |
|---|---|---|---|---|---|---|
| HIST | 20,001 | 0 | 0 | 0 | 0 | 0 |
| DEL | 20,060 | 0 | 0 | 0 | 0 | 0 |
| WEAR | 20,006 | 0 | 0 | 0 | 0 | 0 |
| NUTR | 19,920 | 0 | 0 | 0 | 0 | 0 |
| PHYS | 20,119 | 0 | 0 | 0 | 0 | 0 |
| SHARE | 19,946 | 0 | 0 | 0 | 0 | 0 |
| ACCT | 20,033 | 0 | 0 | 0 | 0 | 0 |
| MSG | 20,165 | 0 | 0 | 0 | 0 | 0 |
| ACK | 20,057 | 0 | 0 | 0 | 0 | 0 |
| ONB | 20,041 | 0 | 0 | 0 | 0 | 0 |
| CAL | 19,913 | 0 | 0 | 0 | 0 | 0 |
| INT | 19,846 | 0 | 0 | 0 | 0 | 0 |
| GRAD | 20,119 | 0 | 0 | 0 | 0 | 0 |
| FB | 20,175 | 0 | 0 | 0 | 0 | 0 |
| EXIT | 20,110 | 0 | 0 | 0 | 0 | 0 |

| Department check | Decisions (old / branch) | Disagreements with reference (old / branch) |
|---|---|---|
| training recognition | 1744972 / 1744972 | 0 / 0 |
| competition scoring | 2309164 / 2309164 | 0 / 0 |
| awards | 21755 / 21755 | unknown / unknown |
| session write/read | 1327122 / 1327122 | 0 / 0 |
| sign-up | 53532 / 53532 | 0 / 0 |
| supplement safety | 3425 / 3425 | 0 / 0 |
| competition privacy | 723 / 723 | 0 / 0 |
| rehab safety | 140 / 140 | 0 / 0 |
| sleep/mind recent changes | 44749 / 44749 | 0 / 0 |
| goal recognition | 5545 / 5545 | 0 / 0 |
| age gate | 2000 / 2000 | 0 / 0 |
| goal transitions | 12833 / 12833 | 0 / 0 |
| wearables (duplicates) | 2566 / 2566 | 0 / 0 |
| memory | 0 / 0 | 0 / 0 |
| cycle | 0 / 0 | 0 / 0 |
| skin and hair | 0 / 0 | 0 / 0 |
| longevity | 0 / 0 | 0 / 0 |
| blood work | 0 / 0 | 0 / 0 |
| food photos | 0 / 0 | 0 / 0 |
| 3D replay | 0 / 0 | 0 / 0 |

### neutral-365-s20261217

| Run | People | Complete | Harness errors | App exceptions |
|---|---|---|---|---|
| base-2b12b641-v2-neutral-365-s20261217-nofu | 100000 | True | 0 | 0 |
| qk47-f9492186-v2-neutral-365-s20261217-nofu | 100000 | True | 0 | 0 |

| Outcome (everyone, paired) | Old build | Branch | Gained | Lost | Difference (pct points, 95% CI) |
|---|---|---|---|---|---|
| active at horizon | 15,178 | 15,178 | 0 | 0 | +0.00 (+0.00 to +0.00) |
| goal achieved by deadline | 5,852 | 5,852 | 0 | 0 | +0.00 (+0.00 to +0.00) |
| early abandonment (not active at day 30) | 20,387 | 20,387 | 0 | 0 | +0.00 (+0.00 to +0.00) |
| maintenance after goal (active at horizon among achievers) | 6,247 | 6,247 | 0 | 0 | +0.00 (+0.00 to +0.00) |

| Department check | Decisions (old / branch) | Disagreements with reference (old / branch) |
|---|---|---|
| training recognition | 1539242 / 1539242 | 0 / 0 |
| competition scoring | 2309164 / 2309164 | 0 / 0 |
| awards | 21754 / 21754 | unknown / unknown |
| session write/read | 1166033 / 1166033 | 0 / 0 |
| sign-up | 53532 / 53532 | 0 / 0 |
| supplement safety | 3427 / 3427 | 0 / 0 |
| competition privacy | 731 / 731 | 0 / 0 |
| rehab safety | 140 / 140 | 0 / 0 |
| sleep/mind recent changes | 43805 / 43805 | 0 / 0 |
| goal recognition | 4910 / 4910 | 0 / 0 |
| age gate | 2000 / 2000 | 0 / 0 |
| goal transitions | 11777 / 11777 | 0 / 0 |
| wearables (duplicates) | 2219 / 2219 | 0 / 0 |
| memory | 0 / 0 | 0 / 0 |
| cycle | 0 / 0 | 0 / 0 |
| skin and hair | 0 / 0 | 0 / 0 |
| longevity | 0 / 0 | 0 / 0 |
| blood work | 0 / 0 | 0 / 0 |
| food photos | 0 / 0 | 0 / 0 |
| 3D replay | 0 / 0 | 0 / 0 |
