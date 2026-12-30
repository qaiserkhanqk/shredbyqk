# Weights and the strength forecast: how the numbers are worked out

29 December 2026. Asked for by QK ("It should be data driven and calculated properly"), who said "Yes, build it" to the numbers below. That is the owner's and coach's approval, not a clinician's review. [E] shown by a study, [C] what coaches do, [J] judgement. Code: `js/loadplan.js`, `js/strengthforecast.js`.

## Weights

1. Estimated max = weight × 36 / (37 − reps − reps left) [E: Mayhew 1995, PMID 7500624; best near 5 reps, Reynolds 2006, doi 10.1519/R-15304.1; abstracts].
2. The plan uses 95 % of it, or 90 % from more than 6 reps [C/J].
3. Weeks 1 to 3 leave 3, 2, then 1 rep. Week 4 is easy. This is about 90, 94 and 97 % of the day's rep max [J]. No trial of this wave was found.
4. After training: 4 or more left, up 2.5 % (upper body) or 5 % (lower), once a week. A better set than expected, half the difference. The hard week done as planned, 1 %. Two or more reps missed, down 5 %; missed twice running, down 10 % more. Much harder than planned, down 3 %. Lifting far more than the typed number moves it up at once, by at most a quarter a session. "Easy" in an easy week changes nothing. Three weeks off (counted on the first day back; 90 days, 20 %), 10 % lower [J].
5. A new lifter on the plan who typed nothing goes up 10 % after a session with 4 or more left, until a set is hard [J].
6. Anyone kept off it (pain, a limitation, rehab, pregnancy, a health condition, a comeback) never gets more than its lightest week, whatever the older rule says. A typed set far above the body weight (3 × upper, 4 × lower) or 1.6 × the logged max is sent back to check [J].
7. Not used for beginners, under-18s, 10 × 10 plans or a meet countdown, which has its own table.
8. An old workout added after a newer one for the same lift never moves today's weight. It still counts in history and graphs. The newest day always counts, whenever it is logged. The planned % weeks and the meet countdown follow the same rule. Old workouts saved before the app marked them count only while they are the newest day. Workouts from the last 7 days entered together in one sitting count as if each was logged on its day, in either order [J].

**Example.** 100 kg × 5: estimated max 112.5, plan max 106.9, sets of 5 at 85, 87.5, 90, then 70 kg.

## Forecast

`middle = today × exp(b × (x(w + h) − x(w)))`, with `x(w) = ln((w + 5) / 5)`, w weeks logged and h weeks ahead.

- **Starting b:** building from OpenPowerlifting (below). Intermediate from 12,240 app users ([Berglind 2026](https://doi.org/10.21203/rs.3.rs-11862287/v1), a preprint, not peer reviewed). Advanced from drug-tested competitors ([Stronger by Science](https://www.strongerbyscience.com/predict-strength-gains/), a blog analysis). The table is in the code.
- **Their own results:** each week's best set with a known effort (3 or fewer left) moves b by Bayesian shrinkage. Sets with no answer are left out, because the plan's own build-up would look like a gain.
- **Range:** the middle 80 %, from the spread between people [J], the error of an estimated max (7 % a week for hard sets of up to 6 reps, 14 % for others [J]) and a 3 % test-day error.
- **Age:** 50 to 59, three quarters of the rate; 60 and over, half [direction E, size J]. **Attendance:** 60 to 79 % of sessions halves the gain; under 60 %, no forecast [J, pattern from one trial: Gentil 2013].
- **Caps:** middle +15 / +8 / +5 %, top +50 / +14 / +10 % for building / intermediate / advanced [J].
- **None shown:** under 18 or no age, pregnancy or after birth, pain, rehab, heart or blood-pressure limits, beginners, sex not given, too few hard sets, the first three weeks after a break, or a trend that is falling.

**Worked example.** Man, 34, 82 kg, three weeks at 120 kg: b = 0.0231, x(12) = 1.224, middle 123.4 kg, range 111.6 to 136.5.

## What it cannot do

- For an intermediate lifter the first forecast is only about 6 % closer than "no change". It improves as they log.
- Trials in supervised men show faster gains than app users do, so the starting rates could be wrong either way.
- Pass marks, fixed before the first test: the range must hold 75 to 85 % of results, the median error must be within 1.5 %, and the average miss must beat "no change" by 3 % (building, intermediate) or not lose to it (advanced). A level that fails shows its trend so far and no future line.
- Never tested on ordinary gym members, and the personal updating has never been tested on real people. Only the app's own logs can do that.
- Left out, because no reliable personal number exists: protein, sleep, surplus or deficit, sets, frequency, closeness to failure.

## Test on real results, 29 December 2026

OpenPowerlifting, file of 26 December 2026 (public domain): 59,442 adults, raw, drug-tested, one pair of meets each, 8 to 20 weeks apart, 178,326 lifts. First and only run, nothing adjusted afterwards. Rerun: `tools/strength/backtest-opl.mjs`. The file was deleted after the test.

| Level | Lifts | Inside the range | Below | Above | Median error | Average miss | "No change" miss | Closer by |
|---|---|---|---|---|---|---|---|---|
| Advanced | 111,389 | 86.3 % | 7.2 % | 6.5 % | -0.14 % | 4.29 % | 4.58 % | 6.2 % |
| Intermediate | 63,582 | 84.6 % | 6.2 % | 9.2 % | -0.26 % | 5.54 % | 6.40 % | 13.4 % |
| Building | 3,355 | **69.8 %** | 6.8 % | 23.5 % | +1.15 % | 16.44 % | 18.83 % | 12.7 % |
| All | 178,326 | **85.4 %** | 6.9 % | 7.7 % | -0.16 % | 4.97 % | 5.49 % | 9.6 % |

- **Passed:** median error, results below the range, and closer than "no change", at every level. Range 70 to 90 % for each lift, sex, age group and for advanced and intermediate.
- **Failed:** building (69.8 % against 70). Many of these are competitors with very light or token lifts, so it may not describe gym members, but a fail is a fail: no future line for that level.
- **Missed by 0.4 points:** all lifters together, 85.4 % against a top mark of 85. The range is a little too wide, which is the careful side.
- **Limits:** competitors only. People who quit, or did not compete again in 8 to 20 weeks, are not in it. Meets, not training logs.

**Decision, 29 December 2026 (QK, owner and strength coach):** show the future line to intermediate and advanced lifters only, always as a range, knowing the overall range missed its top mark by 0.4 points. Building level: no future line. This is not a clinician's review.

## Second try for the building level, 29 December 2026 (rules written before the file was downloaded again)

- Lifters are split in two by a fixed code from their name. Half A is for building the range. Half B is used once, at the end.
- Anything may be tried on half A. Whatever is chosen there is frozen before half B is opened, and is not changed afterwards.
- Pass marks on half B, for each lift on its own: 75 to 85 % inside the range, median error within 1.5 %, no more than 12 % below the range, and at least 3 % closer than "no change". A lift that fails stays hidden for this level.
- Not a fully fresh test: the totals for this level, both halves together, were already seen in the first run.
- Even if it passes, a range too wide to help is reported to QK before it is shown.

**Frozen after half A, before half B was opened** (1,643 lifts in half A; the numbers are in `RATE.building`):

- Under a floor there is no line. Many first-meet lifts there were token lifts that doubled at the next meet. Floors, × body weight, men / women: squat 1 / 0.6, bench 0.4 / 0.3, deadlift 1.25 / 1.
- The middle is the median gain for each sex and lift. The range has separate sizes below and above, because gains lean upwards.
- Checked inside half A by leaving out a fifth at a time: 79.8 % (squat), 80.3 % (bench) and 80.4 % (deadlift) inside.
- Not adjusted for age at this level, because it was not fitted for age.

**Result on half B, opened once, nothing changed afterwards** (`tools/strength/test-building.mjs`; the file and both halves were deleted):

| Lift | Lifts | Inside | Below | Above | Median error | Closer than "no change" | Result |
|---|---|---|---|---|---|---|---|
| Bench press | 960 | 79.6 % | 9.9 % | 10.5 % | +0.3 % | 16.9 % | **Pass** |
| Squat | 277 | 78.3 % | **12.6 %** | 9.0 % | -1.4 % | 12.2 % | Fail (mark: 12 % below) |
| Deadlift | 183 | 75.4 % | **15.3 %** | 9.3 % | -0.4 % | 18.7 % | Fail (mark: 12 % below) |

- Building level therefore shows a future line for bench press only. Men's deadlift passed when looked at alone, but the rule was one mark per lift, so it stays out.
- Squat and deadlift failed on the side that matters: too many people ended up below the range.
- Limits as before: competitors, one pair of meets each, not ordinary gym members. A single competition lift, not a set typed from the gym.
