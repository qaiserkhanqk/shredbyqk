# Back-test of the burn estimate (energy balance), 14 December 2026

**What this is.** `js/energy.js` works out how much a person burns a day from their food log and weight trend. It was
built on 14 December and had only unit tests. This file reports a back-test on **simulated** people whose true burn
is known, the weaknesses found, the fixes made, and what still fails.

**What this is not.** It is not a test on real people. A simulation tests the arithmetic and how the method copes
with noise, gaps and food left out of the log. Real-user testing (predicted against actual weight change in the
private-test clients) is still to do. Until then the app must not say its estimate is "like MacroFactor".

Tool: `tools/energy-backtest.mjs` (repeatable; seeded). Test: `tests/energy-backtest.test.mjs`.
Run: `TZ=Asia/Dubai node tools/energy-backtest.mjs`.

---

## 1. Summary in plain words

| Question | Answer |
|---|---|
| Does it beat the formula alone? | Yes. With honest logging the average error is 140 kcal a day at 4 weeks and 86 at 12 weeks; the formula's is about 240 throughout. |
| Does it keep improving with more data? | It did not (stuck at about 137 kcal from week 4). After the fix it does: 140 → 94 → 86 at 4, 8, 12 weeks. |
| Is the "likely between" range honest? | Yes for the burn **as logged**: it holds 90–99% of the time (stated: 90%). At 8–12 weeks it is wider than it needs to be. |
| What if food is left out of the log? | The figure is then lower than the true burn by about what is left out (20% left out: about 500 kcal lower). It is still the right number for setting a target in the same logged calories. The app now says so wherever the figure is shown. |
| What if days are skipped? | Skipped weekends are now corrected for. Skipped big-eating days cannot be: the figure reads about 100 kcal low. A week or more unlogged now means "no fresh estimate" instead of a wrong one. |
| Against a MacroFactor-style method? | Within 10% of our own comparator built from MacroFactor's public description, or better, at 4, 8 and 12 weeks. This is **not** a comparison with MacroFactor's real algorithm, which is not published. |
| Pass or fail overall? | 4 of 6 declared criteria pass. 2 fail and are listed in section 6 as known limits. |

---

## 2. The simulated people (the "truth")

Each simulated person has a true resting rate, activity level, body fat and eating pattern. Body weight is stepped
forward one day at a time with the dynamic model of Hall and colleagues, the model behind the NIDDK Body Weight
Planner.

| Part of the simulation | Value | Source | Status |
|---|---|---|---|
| Body-weight model: fat and lean tissue change with energy imbalance; expenditure falls with weight; adaptive thermogenesis | structure | Hall KD et al. Lancet 2011;378:826–37. PMID 21872751. [DOI](https://doi.org/10.1016/S0140-6736(11)60812-X) | Published model |
| Energy in body fat 39.5 MJ/kg, lean tissue 7.6 MJ/kg, glycogen 17.6 MJ/kg; Forbes split constant 10.4 kg | as stated | Hall KD. Int J Obes 2008;32:573–6. PMID 17848938. [DOI](https://doi.org/10.1038/sj.ijo.0803720) | Checked against the paper text on 14 Dec 2026 |
| Tissue running cost (13 and 92 kJ/kg/day), cost of laying tissue down (750, 960 kJ/kg), thermic effect of food 10%, adaptive thermogenesis 14% of the intake change with a 14-day lag, glycogen 0.5 kg with 2.7 g water per g, sodium and water terms | as in `HALL` in the tool | Web appendix of Hall 2011 | **Not re-checked**: the appendix could not be opened on 14 Dec 2026. Values are from our notes. Check before showing a regulator. |
| Resting rate formula | Mifflin-St Jeor | Mifflin MD et al. Am J Clin Nutr 1990;51:241–7. PMID 2305711. [DOI](https://doi.org/10.1093/ajcn/51.2.241) | Published |
| How wrong the formula is for one person | 8% (1 sd) on resting rate, plus a mis-judged activity level (0.12 on the activity factor) | Frankenfield D et al. J Am Diet Assoc 2005;105:775–89. PMID 15883556. [DOI](https://doi.org/10.1016/j.jada.2005.02.005) for the resting-rate part | Activity part is **our assumption** |
| Food left out of the log | 0, 10, 15, 20, 30% | Subar AF et al. Am J Epidemiol 2003;158:1–13 (OPEN study: 12–14% in men and 16–20% in women on 24-hour recalls against doubly labelled water). PMID 12835280. [DOI](https://doi.org/10.1093/aje/kwg092). Burrows TL et al. Front Endocrinol 2019;10:850 (59 studies: under-reporting is the rule, size varies widely). PMID 31920966. [DOI](https://doi.org/10.3389/fendo.2019.00850). Lichtman SW et al. N Engl J Med 1992;327:1893–8 (47% in one clinic group: an extreme). PMID 1454084. [DOI](https://doi.org/10.1056/NEJM199212313272701) | Published range |
| Day-to-day logging scatter 10%; 1 day in 20 logged with a meal missing and not ticked | – | – | **Our assumption** |
| Unlogged days | none; 2 in 7; 3–4 in 7; weekends 2× as likely, big-eating days 1.8× as likely | – | **Our assumption** |
| Scale noise 0.25–0.6 kg a day; weekend bump up to 0.4 kg | – | Weekly rhythm exists: Orsama AL et al. Obes Facts 2014;7:36–47. PMID 24504358. [DOI](https://doi.org/10.1159/000356147). Sizes | Sizes are **our assumption** |
| Cycle-related water, half of women under 50: 0.3–1.2 kg, peaking on day 1 of the period | – | Timing: White CP et al. Obstet Gynecol Int 2011;2011:138451. PMID 21845193. [DOI](https://doi.org/10.1155/2011/138451). Size in kg | Size is **our assumption** |
| Early water shift on starting a diet or a bulk | from the glycogen and sodium terms | Kreitzman SN et al. Am J Clin Nutr 1992;56(1 Suppl):292S–293S. PMID 1615908. [DOI](https://doi.org/10.1093/ajcn/56.1.292S) | Published effect |
| Burn that drifts: with weight, adaptive thermogenesis, less daily movement during a cut (3 in 10 people, 5–12%), a new training block (1 in 5 people, +100–200 kcal) | – | Leibel RL et al. N Engl J Med 1995;332:621–8. PMID 7632212. [DOI](https://doi.org/10.1056/NEJM199503093321001). Rosenbaum M, Leibel RL. Int J Obes 2010;34 Suppl 1:S47–55. PMID 20935667. [DOI](https://doi.org/10.1038/ijo.2010.184) | Movement and training-block sizes are **our assumption** |

The Thomas model (Thomas DM et al. J Biol Dyn 2011;5:579–99. PMID 24707319. [DOI](https://doi.org/10.1080/17513758.2010.508541))
was read as a cross-check of the approach but not coded; only the Hall model was simulated. Thomas and colleagues
also show why the fixed "3,500 kcal per pound" rule over-predicts weight change (Int J Obes 2013;37:1611–3.
PMID 23628852. [DOI](https://doi.org/10.1038/ijo.2013.51)), which is why the 7,700 kcal/kg shortcut was tested here.

Citations above were retrieved from PubMed on 14 December 2026.

**Two different "true" answers.** With food left out of the log there are two honest targets:

- **True burn**: what the body really uses.
- **Burn as logged**: true burn minus the calories the person systematically leaves out. This is the number that
  makes *their own logged calories* predict *their own weight*, so it is the right one for setting a calorie target
  in logged calories.

---

## 3. Pass criteria, declared before the first run

They are frozen in `PASS` in the tool. Checked at 2, 4, 8 and 12 weeks, 300 simulated people for each of three plans
(cut, maintain, gain) per scenario.

| | Criterion |
|---|---|
| C1 | Honest logging: average error against true burn is lower than the formula's at 4, 8 and 12 weeks; at 2 weeks not more than 10% worse. |
| C2 | No systematic lean: average signed error against the as-logged burn within ±75 kcal at 4, 8, 12 weeks (±150 at 2 weeks), for cut, maintain and gain separately, in the honest, typical and 20%-left-out scenarios. |
| C3 | The stated 90% range holds the as-logged burn 85–95% of the time (up to 99% tolerated as over-cautious). |
| C4 | The next 14 days of weight change, predicted from the food then logged, has a lower error than with the formula. |
| C5 | With 3–4 of 7 days unlogged, not at random, the lean stays within ±100 kcal. |
| C6 | Average error within 10% of a MacroFactor-style comparator at 4, 8 and 12 weeks. |

**The comparator (ours).** MacroFactor publishes the principle and some behaviour of its v3 algorithm, not the maths
([MacroFactor, read 14 Dec 2026](https://macrofactor.com/expenditure-v3/)): energy balance from logged intake and
trend weight; intake on unlogged days is estimated (its guesses are off by about 13% on average, over 90% under 30%);
updates pause above three missing days in seven; gains and losses are treated alike; daily updates are small. Our
comparator follows that description with our own choices where nothing is published (20-day smoothed trend weight,
unlogged days filled with the person's average for that kind of day, 21-day balance, 10% daily step). It is not
MacroFactor's code and results against it say nothing certain about MacroFactor.

---

## 4. First run (the code as built that morning)

Average error in kcal a day against the as-logged burn; "lean" is the average signed error; "range holds" is how often
the stated 90% range contained the as-logged burn.

| Scenario | 2 wk | 4 wk | 8 wk | 12 wk |
|---|---|---|---|---|
| Honest, daily weigh-ins: error | 198 | 139 | 137 | 137 |
| …formula alone | 238 | 238 | 243 | 247 |
| …comparator | 215 | 144 | 88 | 82 |
| Typical (15% left out, 3 weigh-ins a week, 2 of 7 days unlogged): error | 308 | 160 | 170 | 167 |
| …lean | +275 | +120 | +125 | +117 |
| …range holds | 79% | 91% | 91% | 91% |
| …comparator | 377 | 145 | 97 | 93 |
| 20% left out: error / range holds | 300 / 76% | 166 / 88% | 160 / 89% | 161 / 90% |
| 30% left out: error / range holds | 445 / 44% | 219 / 72% | 216 / 74% | 216 / 76% |
| 3–4 of 7 days unlogged: lean | −45 | −107 | −103 | −105 |
| Logging stops for 12 days while eating rises 15% | not in the first run: this scenario was added afterwards (see weakness 4) | | | |

Verdict: C1 pass, C4 pass; **C2, C3, C5, C6 fail.**

### Weaknesses found

1. **No memory beyond 28 days.** The error stopped improving after week 4, while the comparator kept improving.
2. **The estimate quietly changed meaning.** In the first weeks it sat near the formula (true burn); later it moved
   toward the as-logged burn. With 15–30% left out it landed in between and leaned 120–210 kcal high against the
   as-logged burn; the range missed the true burn most of the time (it held it only 31–65% of the time at 4+ weeks
   with 15–20% left out) while the wording implied it was the person's real burn.
3. **Skipped days.** The plain average of logged days leaned about 100 kcal low when weekends and big days were
   skipped more.
4. **Stopped logging.** Found while tuning, so there is no first-run row for it: with twelve unlogged days and no gap
   rule, the code still gave a confident figure, about 270 kcal low on the tuning set and 350 low on the unit-test
   set, with the range holding the as-logged burn about 74% of the time.
5. **Few weigh-ins.** With one weigh-in a week the range was a little too narrow once the longer memory was in
   (86–90% on the tuning set; 90–91% in the first run), because three to five points say little about scatter.
6. **Small leans that are part of the method** (measured in a clean run with no logging errors): a bulk reads 50–140
   kcal low in the first weeks (water and glycogen go on with the food); a cut reads about 35 kcal high by week 8–12
   (7,700 kcal/kg is a little low for people with more body fat, Hall 2008); a check-in the morning after a weekend
   reads low at 2 weeks. Each un-ticked partial day costs about 2% of intake (about 50 kcal).

---

## 5. Fixes, and the run after them

Settings were chosen on a separate tuning set (seed 777) and the numbers below are from a different set (seed
20261214). The unit test uses a third (seed 4242).

| Fix | What changed in `js/energy.js` | Basis |
|---|---|---|
| 1. Longer memory | The window grows from 4 weeks to 6, 8 or 12 when the log fills it, choosing the length with the smallest expected error. A longer window reads the trend much more precisely but the burn may have drifted inside it: 4 kcal a day per day allowed (`DRIFT_SD_PER_DAY`) | Statistics (bias against variance). The drift figure is **our judgement**, set on the tuning set |
| 2. Every weekday counts once | Intake is the average of the seven weekday averages, not the plain average of whichever days were logged | **Our judgement**; consistent with the weekend weight rhythm in Orsama 2014 |
| 3. Gaps | A week or more with nothing logged cuts the window to the days after it; under two weeks left, or under 5 of the last 14 days logged → "no fresh estimate". Unlogged days also widen the range (13% of intake × share of days unlogged, MacroFactor's published error for its own guesses) | **Our judgement**. MacroFactor's own rule (pause above 3 unlogged in 7) was tested: no better accuracy in the simulation, and patchy loggers got a figure half as often, so the lighter rule was kept |
| 4. Honest name and range | The figure is described as "your burn as your log shows it: if some food goes unlogged, the real figure is higher", on the food screen and in the weekly check-in. The formula's uncertainty as a guide to the as-logged burn is widened by 10% for food left out (`UNLOGGED_SD_PCT`); the logging-error allowance drops from 8% to 5% | Under-reporting evidence (Subar 2003, Burrows 2019). The 10% and 5% are **our judgement**, set so the range held 85–95% on the tuning set |
| 5. Few weigh-ins | The trend's uncertainty uses Student's t in place of the normal figure | Standard statistics |
| 6. Very low days | A logged day under half the person's middle day is pointed out ("if a meal is missing there, tick 'I didn't log everything'"). It is never removed by the app | **Our judgement** (unknown stays unknown; the person decides) |

### After the fixes

| Scenario | 2 wk | 4 wk | 8 wk | 12 wk |
|---|---|---|---|---|
| Honest, daily weigh-ins: error | 217 | 140 | 94 | 86 |
| …formula alone | 238 | 238 | 243 | 247 |
| …comparator | 215 | 144 | 88 | 82 |
| …range holds | 91% | 93% | 98% | 99% |
| Typical: error (how often a figure is given) | 298 (58%) | 146 (100%) | 84 (99%) | 76 (100%) |
| …lean | +254 | +68 | +8 | +6 |
| …range holds as-logged burn | 92% | 96% | 99% | 99% |
| …range holds TRUE burn | 92% | 62% | 21% | 20% |
| …comparator | 376 | 145 | 97 | 93 |
| 10% left out: error / range holds | 200 / 94% | 125 / 95% | 71 / 99% | 65 / 100% |
| 20% left out: error / range holds | 256 / 90% | 129 / 94% | 62 / 99% | 60 / 99% |
| 30% left out: error / range holds | 357 / 73% | 144 / 89% | 64 / 99% | 65 / 98% |
| 3–4 of 7 days unlogged: error / lean (figure given) | 211 / −62 (7%) | 171 / −116 (86%) | 134 / −96 (87%) | 131 / −95 (85%) |
| One weigh-in a week: error / range holds | no figure | 195 / 98% | 123 / 96% | 103 / 98% |
| Logging stops for 12 days | – | no figure | 130, lean −42 | no figure |

Next-14-day weight change, average error in kg (app / formula / comparator):

| Scenario | from week 2 | from week 4 | from week 8 |
|---|---|---|---|
| Honest, daily weigh-ins | 0.63 / 0.60 / 0.57 | 0.52 / 0.60 / 0.50 | 0.48 / 0.63 / 0.47 |
| Typical | 0.89 / 1.03 / 0.97 | 0.64 / 0.98 / 0.61 | 0.56 / 0.97 / 0.54 |
| 20% left out | 0.70 / 1.10 / 1.01 | 0.53 / 1.09 / 0.53 | 0.47 / 1.05 / 0.46 |

About half a kilo of this error is scale noise that no method can remove.

### Verdict after the fixes (300 people × 3 plans per scenario, seed 20261214)

| | Result | Detail |
|---|---|---|
| C1 | **Pass** | 217 vs 238 (2 wk), 140 vs 238, 94 vs 243, 86 vs 247 |
| C2 | **Fail** | See section 6 |
| C3 | **Pass** | 90–99%. Over-cautious at 8–12 weeks; one scenario reached 100% |
| C4 | **Pass** | 0.52 vs 0.60 kg and 0.48 vs 0.63 kg (honest); 0.64 vs 0.98 and 0.56 vs 0.97 (typical) |
| C5 | **Fail** | Lean −116, −96, −95 kcal against a limit of 100 |
| C6 | **Pass** | Within 10% everywhere on this set and on two others (seeds 777, 31337). The closest call is honest daily logging at 8–12 weeks, where the app is 5–7% behind the comparator |

---

## 6. What still fails, stated plainly

1. **The first two to four weeks with food left out (C2).** At 2 weeks the estimate leans 190–270 kcal above the
   as-logged burn, because it still rests mostly on the formula, which knows nothing about what the person leaves
   out. By 4 weeks the lean is 40–80; by 8 weeks under 50. The direction is the cautious one: a higher burn figure
   means a smaller cut is offered, never a bigger one. The check-in already waits a settle week after any change.
2. **A bulk reads low (C2).** In a gain plan the figure is about 100 kcal low (50 from the water that goes on with
   extra food and salt, 50 from un-ticked partial days in the simulation). A bulker is offered slightly less food
   than the method would otherwise give. Also cautious, but it should be said to coaches.
3. **Skipped big-eating days (C5).** If the days a person skips are their biggest days, the figure reads about 100
   kcal low and no method can know. The range still holds the as-logged burn 93–99% of the time, and the food screen
   now adds a line when 3 or more in 10 days are unlogged.
4. **It is not the true burn.** With 20% left out, the range misses the true burn almost always by week 8. This is
   now stated wherever the figure is shown. The figure must not be described as metabolism or as a measurement.
5. **Over-wide range at 8–12 weeks** (98–100% where 90% is stated). Cautious, not wrong; a tighter range needs real
   data to justify it.
6. **Simulation only.** The assumptions marked "our assumption" in section 2 decide part of the result. The same
   tool should be re-run on real client data once the private test has 8 weeks of logs.

## 7. Items for review

- **Dietitian or coach:** is "your burn as your log shows it" clear to a client? Is it acceptable that early
  estimates favour a smaller cut?
- **Clinician/regulator reader:** the Hall web-appendix constants marked "not re-checked" in section 2.
- **Owner:** the "do not say like MacroFactor" rule stands. What may be said: "back-tested on simulated people; real
  users next".
