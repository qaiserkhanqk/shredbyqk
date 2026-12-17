# Scoring: sources, thresholds and versions

15 December 2026. Every number below is either cited or labelled **[J] judgement** (a product rule QK can change, not
a health claim). Points are competition rules, never health measures.

## Where each signal comes from

| Area | Data | Valid when | Code |
|---|---|---|---|
| Training | `S.sessions`, rehab check-ins, "Did you train?" | Real work (reps, seconds, km, guided session), not demo/preview/aborted, time not in the future (10 min skew [J]) | `js/evidence.js validSet` |
| Food | `S.food.log` | Meal time not in the future; 2+ meals a day [J]; targets mode ±10% kcal [J], protein ≥80% [J] | `dayEvidence().nutrition` |
| Activity | `S.food.steps['YYYY-MM-DD']` | Numeric, ≤100,000 [J], date ≤ today | `stepGoal()` |
| Step goal | `food.adapt.stepGoal` → `profile.stepGoal` → 8,000 | 0 = not a goal (left out) | 8,000: Paluch et al., Lancet Public Health 2022 (mortality benefit levels off ~6–8k a day for over-60s, 8–10k under 60) |
| Sleep | Morning check-in `sleepH` | 0–16 h; "regular" = within 1 h of own 14-night median, needs 3 nights [J] | `dayEvidence().sleep` |
| Recovery | Check-in answers other than sleep, `S.recovery` | Any one answer 1–7; the value never scores | `dayEvidence().recovery` |
| Mind | `S.calm` | One per day counts | `dayEvidence().mind` |
| Fitness | Fitness Age tests | Within 45 days [J, matches the current season] | `season.js fresh()` |

## Versions

- `EVIDENCE_VERSION 1` (js/evidence.js), `WINS_VERSION 1` (js/wins.js), `RULES_VERSION 1` (current season,
  js/leaderboard.js with tonight's fixes), `SEASON_VERSION 2` (proposed, js/season.js, off).
- Each uploaded score row carries `rules_version` and `evidence_version` (js/scoresync.js), so a later rule change
  never silently re-scores an old week.

## Fixes made to the current season tonight (brief §5)

Recorded with failing-first tests in `tests/scoring-regressions.test.mjs` (11 of 14 failed before):
future-dated entries counted; recovery could go negative (−31); steps keyed by the wrong date format were never
found; a 7,500 fallback overrode the person's own goal; a 0 step goal was treated as missing; guided sessions with
no reps were dropped; one check-in a day could count several times; calm sessions counted per session not per day;
the weekly target changed retroactively when the plan changed (now frozen per week, `S.weekTargets`).

## Known issue left for QK (not changed mid-season)

In the current season, recovery and sleep points depend on the *answers* (feeling better scores more). The fairness
run (`docs/home-wins/fairness.md`) shows a member reporting "perfect" wellbeing gets 76 against 70 for the same
actions. The proposed version fixes this (answering counts, the value does not). Changing it mid-season would move
existing scores, so it waits for QK's decision.

## What the person did: descriptions and scores (17 Dec 2026)

Home's daily wins, the monthly story, "meaningful days" and "back after a break" now read one set of session facts
(`js/evidence.js` `sessionIndex`, `rehabOn`, `scheduleOn`, `calmFinished`; fixtures in `tests/activity-facts.test.mjs`).
A session with sets and no finish record is "started", never "completed"; a run is a run, not one of the planned
strength sessions, unless an approved replacement names what it replaces; a past day is judged against the plan in
force that day (`S.opps.revs`); a symptom note alone is not a rehab session; a calm break counts once finished.

Scoring was not changed. Where the description and the score now differ, the difference is deliberate and waits for a
versioned rule change:

| Situation | Description (private progress) | Current season v1 | Proposed v2 (off) / v3 shadow |
|---|---|---|---|
| One set, session not finished | "You logged a set today" | training day, 10 pts | planned day met |
| A run on a strength day | "You went for a run" | training day | planned day met |
| Symptom or morning note alone | nothing | 0 | planned rehab day met (30 pts in the fixture) |
| Session later marked deleted (sets kept) | nothing | still a training day | still met |
| Session that crossed midnight / travel | on the day it started | by set time in today's zone | by set time |
| Plan changed mid-month | judged by the plan in force | frozen weekly targets | today's plan |
| Calm break ended early | no mind win | counted | counted |

Locked snapshots, historic awards and the v1 rules are untouched.
