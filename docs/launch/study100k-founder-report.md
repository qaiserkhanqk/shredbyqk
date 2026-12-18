# 100,000-person study: founder report

**Synthetic simulation.** Every person here is invented. The app's real code ran for each of them, and a behaviour model made their choices. The model's numbers are assumptions, not measured facts. Nothing here is a sales forecast, real retention or a clinical result.

Run on 17–18 December 2026, from QK's brief `QK-Claude-Code-Master-100000-Scenarios.md`.

## One-page dashboard

**The same 100,000 people, first year, "central" assumptions:**

| | Last night's app (`0d95acb`) | Tonight's app (`911d01fe`) | Difference |
|---|---:|---:|---:|
| Started setup | 52,028 | 52,028 | 0 |
| Accepted a plan | 39,654 | 39,943 | +289 |
| First real action within 24 hours of arriving | 20,992 | 21,137 | +145 |
| Active at day 30 | 24,048 | 24,451 | +403 |
| Active at day 365 (on plan or maintaining) | 10,942 | 15,743 | +4,801 |
| Had explicitly left by day 365 | 14,008 | 11,252 | −2,756 |
| Inactive with no explained exit at day 365 | 11,995 | 9,655 | −2,340 |
| Reached their goal by its deadline | 16,501 | 17,365 | +864 |

> Of 100,000 synthetic entrants, 52,028 started, 21,137 completed a first action within 24 hours, 24,451 were meaningfully active at day 30, 11,252 explicitly left, 9,655 became inactive without an explained exit and 17,365 achieved their primary goal by its deadline. These are modelled scenarios under the central assumptions, on tonight's app.

**How much of the gain comes from the assumptions.** The paired comparison counts people active at day 365 on one app version and not the other, per 1,000 people:

| Assumption set | Active only on tonight's app | Active only on last night's | Net per 1,000 |
|---|---:|---:|---:|
| Neutral (app quality has no effect on behaviour) | 114 | 0 | **+1.1** |
| Conservative | 1,203 | 22 | +11.8 |
| Central | 4,963 | 162 | +48.0 |
| Favourable | 8,561 | 258 | +83.0 |

Read this carefully:

- **Most of the day-365 gain is an assumption.** The model assumes that when the app congratulates someone for something they didn't do, they trust it less and drift away. Tonight's app stopped doing that.
- **With that effect switched off, the gain is about 1 person in 1,000.** That smaller part comes from mechanical fixes, such as wellbeing sign-ups that used to fall through.
- **So the software fixes are certain; the size of the retention effect is not.** Only real users can settle it.

**What the app's real code did (no assumptions involved), distinct people affected in the first year:**

| Problem | Last night | Tonight |
|---|---:|---:|
| Told an unfinished session was "completed" | 31,653 | 0 |
| A run counted as a strength session | 251 | 0 |
| Supplement label "5,000 IU" misread (nutrition journeys) | 1,683 | 0 |
| Vitamin D above the upper limit with no warning | 829 | 0 |
| Wellbeing sign-up refused because one optional answer was skipped | 1,555 | 0 (now allowed) |
| A stopped or partial session still earns leaderboard points | 32,081 | 32,276 (not changed: owner decision) |
| App's own "first action within 24 h" figure vs the truth | 22,041 vs 20,992 (5% over) | 21,137 vs 21,137 (exact) |

## Direct answers

### 1. How many distinct people did we simulate successfully, and for how long?

- **All 100,000 people, on both app versions.** IDs run from QK000001 to QK100000, all from one locked list (seed 20261217).
- **Horizons:** 3 years (1,095 days) under the central assumptions. One year for the neutral, conservative and favourable sets, and for four one-feature-off runs on tonight's app.
- **Checks:** every run finished with 0 crashes, 0 harness errors and 0 app exceptions. The list matches the brief's exact quotas:
  - 80,000 ordinary and 20,000 stress cases;
  - 70,000 women;
  - 60,000 in Pakistan, 25,000 in the UAE and 15,000 elsewhere.
- **Simulated time:** 14 full runs, 1.4 million person-journeys in total. The longest run took 43 minutes.

### 2. How many began, activated, stayed active, paused, left, returned or graduated at each point?

Tonight's app, central assumptions. Each person has exactly one status at each point, and every column adds up to 100,000:

| Status | Day 1 | Day 7 | Day 30 | Day 90 | Day 180 | Day 365 | Day 730 | Day 1,095 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Never started | 47,972 | 47,972 | 47,972 | 47,972 | 47,972 | 47,972 | 47,972 | 47,972 |
| Started, never activated | 30,579 | 15,681 | 9,919 | 9,742 | 9,721 | 9,713 | 9,707 | 9,706 |
| Active on plan | 20,779 | 30,569 | 23,113 | 12,233 | 10,176 | 11,642 | 12,844 | 13,552 |
| Active, maintaining | 0 | 0 | 1,338 | 4,389 | 4,720 | 4,101 | 4,012 | 3,923 |
| Paused | 0 | 1,203 | 1,838 | 1,159 | 949 | 1,031 | 1,078 | 1,156 |
| Graduated (finished on purpose) | 0 | 0 | 1,133 | 4,612 | 5,755 | 4,634 | 2,756 | 1,689 |
| Left | 369 | 2,476 | 7,922 | 10,521 | 10,993 | 11,252 | 11,564 | 11,758 |
| Inactive, no exit given | 301 | 2,099 | 6,765 | 9,372 | 9,714 | 9,655 | 10,067 | 10,244 |

- **Returns:** 31,545 people came back at least once after leaving in the first year (49,363 returns).
- **Graduates:** 6,898 people graduated at some point in the first year. Some came back later, so the graduated count falls after day 180.
- **Billing:** 14,383 subscribed, but only under a made-up billing adapter. The app has no real billing, so every payment figure is unknown.
- **Last night's app, same people, day 365:**
  - 8,618 active on plan and 2,324 maintaining;
  - 14,008 left and 11,995 inactive with no exit given.

### 3. How many reached their goal, stayed there, or lacked enough data?

Tonight's app, first year, central assumptions:

| Outcome | People |
|---|---:|
| No goal set | 55,929 |
| Reached by the deadline | 17,365 |
| Reached late | 5,519 |
| Missed the deadline | 13,386 |
| Withdrew the goal | 5,034 |
| Not enough evidence to say | 2,767 |

On last night's app, 16,501 reached their goal by the deadline.

**The app rarely tells anyone they've reached a goal.** The simulator knew when each person really reached their goal. The app only checks weight-loss goals automatically. Strength, 5 km time and habit goals have no automatic "you got there" check; people can only mark them in What QK remembers.

My simulator also counted 1,688 weight goals as "not recognised", but that came from a flaw in my own test weights. I checked the app's weight check directly and it works, and I've fixed the simulator for future runs.

**Not measured:** "stayed at their goal" for 30, 90 and 180 days among the people who reached it. The simulator records whether they chose maintenance, but not whether the result held.

### 4. Why did people leave or struggle, and how much of that answer is assumption?

- **The reasons for leaving are almost all assumption.** Each invented person was given a hidden reason; the table shows those reasons.
- **The app hears very little.** Only 12,840 leavers answered the optional exit question, and 23,620 left without saying why.

Hidden reasons on tonight's app, first year:

| Reason | People | Share |
|---|---:|---:|
| Lack of time | 24,016 | 66% |
| Plan didn't fit | 6,373 | 18% |
| Reminder fatigue | 2,886 | 8% |
| Didn't want competition | 1,535 | 4% |
| Travel or life change | 806 | 2% |
| Cost | 453 | 1% |
| Pain or illness | 391 | 1% |

On last night's app, the biggest single reason was "repeated irrelevant advice" (45% of leavers): being congratulated for things they hadn't done. That reason disappears on tonight's app. This is the same assumption as in the dashboard, so it is not evidence.

### 5. Which functions helped, hurt, or made no visible difference?

Each row switches one feature off on tonight's app, everything else the same. Figures are per 1,000 people:

| Feature switched off | Active day 30 | Active day 90 | Active day 365 | Reached goal | What drives it |
|---|---:|---:|---:|---:|---|
| Reminders | −1.9 | −2.7 | **+11.5** | −1.6 | Model assumption: reminders bring people back early, then tire people who ignore them |
| Competition (everyone private) | +2.6 | +3.6 | +5.0 | +2.5 | Model assumption: people in the bottom half of a ranking drift away |
| Quick start | 0.0 | −0.1 | −0.1 | −0.2 | Inconclusive: the model only gives quick start one first-day action |
| Recognising real wins | −2.8 | −7.6 | **−27.1** | −6.2 | Model assumption: correct recognition helps people keep going |

- **Verified working on the software side** (no assumption needed): correct completion wording, supplement amounts, the 24-hour activation figure, sign-up for wellbeing journeys, leaderboard privacy after opting out, and rehab red flags stopping progression (132 of 132).
- **Model-dependent:** every retention number in the table above.
- **No difference** between the two versions for the running and hybrid family, because my simulator does not judge how runs are recognised for runners. The same goes for Sleep, mind and brain goals: very few were reached (95 of 6,000) in both versions, which looks like a simulator limit. Not a finding about the app.
- **Not exercised** by the simulation (checked by the department audit and tests instead): 3D replay, food photos, wearables, memory, cycle, skin, longevity and blood results.

### 6. What did tonight's app change for the same people?

**The software fixes:**

- No false "completed" messages.
- Supplement amounts read correctly, with the upper-limit warning shown.
- Sign-up no longer drops wellbeing plans.
- Home works from today's context.
- A true 24-hour activation measure.
- Replay and rehab angles that never fill in missing data.
- Privacy for people who opt out of the leaderboard.

**The retention effect of those fixes:**

- Central assumptions: +403 active at day 30 and +4,801 at day 365, out of 100,000.
- Neutral control: +153 at day 30 and +114 at day 365.

The honest reading: tonight's app is measurably more correct, and whether that keeps more people depends on how much real clients care about being told the truth. I expect it matters, but this run can't prove it.

### 7. The first five things to fix or test next

1. **Points for stopped sessions.** Today, 32,276 people would get leaderboard points for a session they stopped or only partly did. The words now say "not counted", but the points still count it, because the scoring rules were deliberately left alone for the prize system.
   - **Decision for QK:** should a stopped session earn points?
   - **Evidence it worked:** no stopped session in the points, and no rise in disputes.
2. **Goal recognition beyond weight.** Strength, 5 km and habit goals are never automatically noticed when reached. 22,884 people reached a goal in the first year.
   - **Fix:** add a check for each goal type using the records the app already has.
   - **Evidence:** in a pilot, compare what the app says against what clients confirm.
3. **Crisis check on free-text notes (department audit M1).** The weekly check-in note, which goes to QK, and food notes skip the crisis check that every chat mode has. Not simulated; found in code.
   - **Fix:** run the same check on those notes.
   - **Evidence:** a test that a crisis phrase in either note shows urgent help first.
4. **Server privacy.**
   - `20261215_board_privacy.sql` adds everyone with a score to the leaderboard, which assumes consent.
   - `my_prizes()` doesn't check whether the person is on the board.

   The app side is fixed; the server isn't. Affects every opted-out member: there were 719 opt-outs over the three simulated years.
   - **Evidence:** a staging database test where an opted-out member never appears.
5. **Reminders, competition and recognition in a small real pilot.** The simulation can't tell whether reminders and rankings help or hurt over a year: the answer depends entirely on assumptions. Test one change at a time in a consented pilot (below).
   - **Evidence:** the real 4-week return rate and satisfaction, by rank band.

## Small pilot proposal (not started; nobody was contacted)

1. **Pakistan first.** Up to 50 consenting clients, 4 weeks, with no app changes at first. Compare what the app records (sessions, completions, returns) with what clients confirm in a short weekly yes/no. That shows how far the app's records can be trusted.
2. **Then one change at a time,** each reversible, starting with the stopped-session points decision. Add an optional exit question with a "skip" option, and a separate "what got in the way of your goal" question.
3. **UAE after that,** as a separate check, because time zones, language and habits differ.
4. **Before using any of these numbers commercially,** compare the simulation's assumptions with the pilot's real figures.

## What was asked but not done

- **No uncertainty ranges.** Each assumption set ran once, with one seed, so there is no range from repeated runs or bootstrapping.
- **No interactive dashboard.** There is a Markdown report, CSV tables and a JSON summary.
- **No department-by-department table from the simulation,** with precision and recall. The department audit (`docs/launch/department-checks.md`) covers those functions with tests instead.
- **Not reported:** satisfaction and non-response, median and p90 time through setup, and maintenance 30, 90 and 180 days after reaching a goal.
- **Not modelled:** separate synthetic communities per version for leaderboard interactions.

## Files and how to reproduce

Everything is in `~/shredbyqk-study100k/`:

- `report/report.md`: every run in full, all paired tables and the assumptions table;
- `report/status-ledger.csv` and `report/summary.json`;
- `runs/<tag>/shard-*.ndjson.gz`: one row for each of the 100,000 people per run, about 81 MB compressed in total;
- `manifest.ndjson.gz` and `manifest-checks.json`: the locked list of people, digest `6d1a6fe32e6dc921`.

**Versions:**

| | Commit |
|---|---|
| Last night's app | `0d95acb0` (service worker v283) |
| Tonight's app, as simulated | `911d01fe` (v284) |
| Tonight's app, final | `a71a5f0b` (v285): the simulated version plus one fix to the "seen" timer (not used by the simulation) and test-only changes |

The simulator code is in `tools/study100k/` on `claude/integrate`. Commands, run from the app folder with `TZ=Asia/Dubai`:

```bash
# Build the locked list of 100,000 people (about 30 s)
node tools/study100k/run.mjs manifest

# Run one version (resumable: run the same command again after a stop; finished shards are kept)
node tools/study100k/run.mjs run --arm candidate --root ../candidate-911d01fe --set central --days 1095 --workers 4 --tag candidate-central-1095

# One feature off
node tools/study100k/run.mjs run --arm candidate --root ../candidate-911d01fe --set central --days 365 --feature reminders=off --tag candidate-reminders-off-365

# Replay one person
node tools/study100k/run.mjs replay --root ../candidate-911d01fe --id QK000001   # prints that person's full record; matches the stored run

# Rebuild the report
node tools/study100k/report.mjs --runs <tags> --pair <a:b> --root-baseline ../baseline-0d95acb --root-candidate ../candidate-911d01fe
```

**Tested resume:** 4 of 10 shards were deleted from a finished 1,000-person rehearsal and the same command was run again. The resumed result's checksum (`13a9fe196cfd0532`) matched the uninterrupted run.

**Simulator corrections made during the night.** None changes the app or the people's behaviour; each is in git:

- read the fixed supplement reader's "unresolved" list correctly;
- record a skipped wellbeing priority as information, because it is now optional by design;
- pass exact times to the activation measure;
- use fair weight-goal test weights.

Runs before a correction keep the older labels, and the report says where.
