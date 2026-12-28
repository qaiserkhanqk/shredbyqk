# Training load across gym and running: evidence file (14 December 2026)

Code: `js/trainload.js`. Test: `tests/trainload.test.mjs`. Wired into `js/running.js` (`runningWeek` → `load`),
shown in `js/run-ui.js` and `js/hybrid-ui.js`.

The competitor review scored Shred "behind" Runna and TrainingPeaks on running load. Shred already had a
session-load screen for the gym (`js/load.js`) and running limits (`js/running.js`), but they did not know about
each other: a hard week in the gym did not show up when the running week was laid out. This module adds them
together and passes a signal on.

Citations were retrieved from PubMed on 14 December 2026. Each line says whether a number is **[research]**,
**[convention]** or **[our judgement]**.

## 1. What the module works out

| Measure | How | Source | Status |
|---|---|---|---|
| Session load | minutes × how hard the session felt (0–10), in points | Foster C et al. A new approach to monitoring exercise training. J Strength Cond Res 2001;15(1):109–15. PMID 11708692. | **[research]** A simple, widely used method; the paper compared it with heart-rate methods |
| Same scale for weights sessions | as above | Day ML et al. Monitoring exercise intensity during resistance training using the session RPE scale. J Strength Cond Res 2004;18:353–8. PMID 15142026. [DOI](https://doi.org/10.1519/R-13113.1) | **[research]** Reliable in resistance training (intraclass correlation 0.88) |
| Use across sports | review | Haddad M et al. Session-RPE method for training load monitoring: validity, ecological usefulness, and influencing factors. Front Neurosci 2017;11:612. PMID 29163016. [DOI](https://doi.org/10.3389/fnins.2017.00612) | **[research]** Also lists what bends the rating (mood, when it is asked, experience) |
| Gym + running added into one total | sum of points | – | **[our judgement]** A point of lifting and a point of running stress the body differently; the total is a rough guide and the split (gym % / running %) is shown beside it |
| Weekly load, monotony (mean daily load ÷ its day-to-day spread), strain (load × monotony) | last 7 days | Foster C. Monitoring training in athletes with reference to overtraining syndrome. Med Sci Sports Exerc 1998;30:1164–8. PMID 9662690. [DOI](https://doi.org/10.1097/00005768-199807000-00023) | **[research]** for the measures. In that study most illnesses followed weeks above the athlete's **own** thresholds |
| "Days very alike" flag at monotony 2.0 | – | Coaching practice built on Foster 1998 | **[convention]** The paper's abstract gives no fixed cut-off |
| This week ÷ usual week (acute:chronic) | last 7 days ÷ weekly average of the 21 days **before** them | Gabbett TJ. The training-injury prevention paradox. Br J Sports Med 2016;50:273–80. PMID 26758673. [DOI](https://doi.org/10.1136/bjsports-2015-095788). Uncoupled form: Lolli L et al. Br J Sports Med 2019;53:921–2. PMID 29101104. [DOI](https://doi.org/10.1136/bjsports-2017-098110) | **[research, contested]** See section 2 |
| Weighted version (recent days count more) | 7-day and 28-day weighted averages | Williams S et al. Better way to determine the acute:chronic workload ratio? Br J Sports Med 2017;51:209–10. PMID 27650255. [DOI](https://doi.org/10.1136/bjsports-2016-096589) | **[research, contested]** Shown beside the plain ratio, not used for the level |
| Levels: "up" above 1.3, "well up" at 1.5, "lighter" under 0.8 | – | The band usually quoted from Gabbett 2016 (team-sport data) | **[convention, contested]** Used only to decide when to say something |
| Week 30% or more above the last → "watch" | last 7 days against the 7 before | Nielsen RØ et al. Excessive progression in weekly running distance and risk of running-related injuries. J Orthop Sports Phys Ther 2014;44:739–47. PMID 25155475. [DOI](https://doi.org/10.2519/jospt.2014.5164) | **[research]** for novice runners' distance over two weeks (over 30% against under 10%). Applying it to load points across gym and running is **[our judgement]** |
| Fitness and fatigue trend | two running averages of daily load: 42-day and 7-day | Morton RH et al. Modeling human performance in running. J Appl Physiol 1990;69:1171–7. PMID 2246166. [DOI](https://doi.org/10.1152/jappl.1990.69.3.1171). Limits: Busso T. Variable dose-response relationship between exercise training and performance. Med Sci Sports Exerc 2003;35:1188–95. PMID 12840641. [DOI](https://doi.org/10.1249/01.MSS.0000074465.13621.37) | Model **[research]**; the 42 and 7 days are **[convention]** (not fitted to the person); see section 3 |

## 2. The acute:chronic ratio: why it is a prompt and nothing more

Impellizzeri FM et al. Acute:chronic workload ratio: conceptual issues and fundamental pitfalls. Int J Sports
Physiol Perform 2020;15:907–13. PMID 32502973. [DOI](https://doi.org/10.1123/ijspp.2019-0864). The paper argues
that the ratio has no sound basis as a predictor of injury, that its apparent link to injury can come from how it
is calculated, and that it should not be used to set training.

What the app does about that:

- The ratio is **never** shown as a risk, a safe zone or a prediction. The words are "this week's training load is
  1.6 times your usual week". The caveat goes with it on screen: "It is a prompt to look at your plan, not a
  prediction: research does not agree that any ratio predicts injury."
- It compares the person with **themselves** only.
- The uncoupled form is used, so this week is not also inside the average it is compared with (Lolli 2019).
- It can only lead to an **offer** to hold back. It never forbids, never changes a plan, and never tells anyone they
  can do more.
- With under 4 weeks of sessions, with too little training in them (under about 50 points a week), or when more than
  1 in 5 sessions has no effort rating, the ratio is **not known** and nothing is said. **[our judgement]**

## 3. Fitness and fatigue: a trend, not a truth

Banister's model treats each session as adding to a slow-fading "fitness" and a fast-fading "fatigue". The
popular charts (fitness, fatigue, form) use fixed time constants of about 42 and 7 days. Busso 2003 showed that the
response to training changes with the training itself, so fixed constants do not describe one person well.

So the app:

- shows only a direction: **building**, **holding** (within ±5% over 14 days) or **easing**; **[our judgement]**
- says "A trend, not a measurement: it only knows minutes and how hard you said each session felt";
- starts both averages from the person's first four weeks, so a new user is not shown as "building" for months
  just because the log is new; **[our judgement]**
- does not show a fitness number, a "form" score or a race-readiness claim, and does not feed this trend into any
  decision.

## 4. How it reaches the running plan

All existing running limits stay exactly as they were (checked in the test):

- no run more than 10% past the longest run of the last 30 days (`SESSION_CAP`);
- weekly step 10%, hard stop at 20%; an easy week every fourth week.

For the "10% a week" rule itself: Buist I et al. No effect of a graded training program on the number of
running-related injuries in novice runners. Am J Sports Med 2008;36:33–9. PMID 17940147.
[DOI](https://doi.org/10.1177/0363546507307505) (injury in 20.8% against 20.3%: no difference). It stays as a
default step, as before, not as a claim.

New, for the week being run only:

- When the combined load is "up" or "well up", the running week carries an offer: keep the longest run still to do
  at last week's longest run (never above what was planned, never above the plan's own one-run limit), and with two
  or more hard runs left, swap one for an easy run.
- The offer is a sentence with the reason and the caveat. **Nothing in the plan changes by itself**, and there is no
  button that changes it yet (see "not built").
- When load is steady, lighter or not known: nothing is shown.

## 5. Signal for the daily brain

`brainSignal(S)` returns `{ id: 'trainload', known, level: 'unknown'|'ok'|'low'|'watch'|'high', ratio, weekChange,
monotony, trend, line, why, offerOnly: true, evidence }`. The brain files were not edited (not ours); the lines
needed are in the hand-over report. It must rank below every safety hold and may only add a suggestion.

## 6. Not built, and limits

- No one-tap "use the lighter week": the offer is words only.
- Runs with no effort rating have no load. The run screen should ask "how hard was it?" after every run, or the
  comparison stays "not known" for people who only run. (Imported runs often have heart rate but no rating; a
  heart-rate-based load, as TrainingPeaks uses, is not built.)
- Classes and rated gym sessions come from the "rate a session" entry (`S.loads`); a gym workout that was logged
  set by set but never rated has no load.
- Not tested on real athletes. The thresholds marked convention or judgement above are starting points for a coach
  to review, not findings.

## 7. Items for coach or clinician review

1. Is one total for gym and running useful to clients, or should running be judged alone?
2. The three "say something" levels (1.3, 1.5, +30% week on week) and the monotony flag at 2.0.
3. The wording of the offer and of the caveat.
4. Whether the trend (building / holding / easing) should be shown to clients at all, or to coaches only.
