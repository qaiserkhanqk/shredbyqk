# Longevity: evidence behind every test, lever and number

14 December 2026. For `js/longevity.js` and `js/longevity-ui.js`, with findings on `js/fitnessage.js`, `js/biology.js`
and `js/lgnext.js`. Tests: `tests/longevity.test.mjs`, `tests/longevity2.test.mjs`, `tests/longevity-5of5.test.mjs`.

## How this file was made

Each paper was found in PubMed on 14 December 2026 with the PubMed tools; title, journal and DOI were copied from
PubMed's own record. **Every figure in the "Figure checked" column was read from the paper's abstract on the same
day.** Where the abstract does not give the figure, the column says "not in the abstract". Nothing is cited from memory.

Marks: **[R]** the cited source says it · **[C]** convention · **[J]** our judgement.

All of these are studies of large groups followed over time. They show what goes together. They do not show that
changing the number changes the outcome for one person, and the app does not say so.

## 1. Tests and the figures behind them

| Item | Source | Figure checked in the abstract | Mark |
|---|---|---|---|
| Heart and lung fitness | Kodama S et al. Cardiorespiratory fitness as a quantitative predictor of all-cause mortality and cardiovascular events: a meta-analysis. JAMA 2009;301(19):2024-35. PMID 19454641. [doi:10.1001/jama.2009.681](https://doi.org/10.1001/jama.2009.681) | Per 1 MET higher: RR 0.87 (0.84–0.90) for all-cause mortality. Matches the code's "13% lower" | [R] |
| | Mandsager K et al. Association of Cardiorespiratory Fitness With Long-term Mortality Among Adults Undergoing Exercise Treadmill Testing. JAMA Netw Open 2018;1(6):e183605. PMID 30646252. [doi:10.1001/jamanetworkopen.2018.3605](https://doi.org/10.1001/jamanetworkopen.2018.3605) | not re-read | [R] supporting |
| Push-ups | Yang J et al. Association Between Push-up Exercise Capacity and Future Cardiovascular Events Among Active Adult Men. JAMA Netw Open 2019;2(2):e188341. PMID 30768197. [doi:10.1001/jamanetworkopen.2018.8341](https://doi.org/10.1001/jamanetworkopen.2018.8341) | Active adult men, 5 push-up groups, 10 years. The "40+ versus under 10" contrast is not in the part of the abstract read; the code comment was reworded to "more push-ups, fewer events" | [R], men only. Age and sex targets in `pushupTarget()` are [J] |
| Sit and rise | Brito LB et al. Ability to sit and rise from the floor as a predictor of all-cause mortality. Eur J Prev Cardiol 2014;21(7):892-8. PMID 23242910. [doi:10.1177/2047487312471759](https://doi.org/10.1177/2047487312471759) | 2,002 adults aged 51–80; "each unit increase in SRT score conferred a 21% improvement in survival". Matches | [R], ages 51–80 only |
| One-leg stand | Araujo CG et al. Successful 10-second one-legged stance performance predicts survival in middle-aged and older individuals. Br J Sports Med 2022;56(17):975-980. PMID 35728834. [doi:10.1136/bjsports-2021-105360](https://doi.org/10.1136/bjsports-2021-105360) | HR 1.84 (1.23–2.78) for those unable. Matches the code's "~1.8×" | [R], ages 51–75 only |
| Daily steps | Paluch AE et al. Daily steps and all-cause mortality: a meta-analysis of 15 international cohorts. Lancet Public Health 2022;7(3):e219-e228. PMID 35247352. [doi:10.1016/S2468-2667(21)00302-9](https://doi.org/10.1016/S2468-2667(21)00302-9) · Ding D et al. Daily steps and health outcomes in adults. Lancet Public Health 2025;10(8):e668-e681. PMID 40713949. [doi:10.1016/S2468-2667(25)00164-1](https://doi.org/10.1016/S2468-2667(25)00164-1) | The abstract says 10,000 has little evidence behind it and that the study analysed dose-response. The "7,000 versus 2,000, about half" figure is **not in the part of the abstract read**; the code comment was reworded | [R] direction. The 2,000 → 8,000 scoring line and "7,000 before 10,000" advice are [J] pending a full-text check |
| Strength work | Momma H et al. Muscle-strengthening activities are associated with lower risk and mortality in major non-communicable diseases. Br J Sports Med 2022;56(13):755-763. PMID 35228201. [doi:10.1136/bjsports-2021-105061](https://doi.org/10.1136/bjsports-2021-105061) | 10–17% lower all-cause mortality; largest reduction at about 30–60 minutes a week. Matches | [R] |
| Grip strength | Leong DP et al. Prognostic value of grip strength: findings from the PURE study. Lancet 2015;386(9990):266-73. PMID 25982160. [doi:10.1016/S0140-6736(14)62000-6](https://doi.org/10.1016/S0140-6736(14)62000-6) · Celis-Morales CA et al. Associations of grip strength with cardiovascular, respiratory, and cancer outcomes and all cause mortality. BMJ 2018;361:k1651. PMID 29739772. [doi:10.1136/bmj.k1651](https://doi.org/10.1136/bmj.k1651) | Per 5 kg lower: HR 1.16 (1.13–1.20) | [R]. **Recorded, not scored:** the app has no age-and-sex grip table |
| Waist ÷ height | Ashwell M et al. Waist-to-height ratio is a better screening tool than waist circumference and BMI for adult cardiometabolic risk factors. Obes Rev 2012;13(3):275-86. PMID 22106927. [doi:10.1111/j.1467-789X.2011.00952.x](https://doi.org/10.1111/j.1467-789X.2011.00952.x) · Jayedi A et al. Central fatness and risk of all cause mortality. BMJ 2020;370:m3324. PMID 32967840. [doi:10.1136/bmj.m3324](https://doi.org/10.1136/bmj.m3324) | not re-read | [R] for 0.5 as the boundary; [C] "waist under half your height" is also the NICE public message (NICE is not in PubMed). The "under 0.4 scores 80" line is [J] |
| Resting pulse | Zhang D et al. Resting heart rate and all-cause and cardiovascular mortality in the general population: a meta-analysis. CMAJ 2016;188(3):E53-E63. PMID 26598376. [doi:10.1503/cmaj.150535](https://doi.org/10.1503/cmaj.150535) | Per 10 beats a minute: RR 1.09 (1.07–1.12). Matches | [R] |
| Sleep regularity | Windred DP et al. Sleep regularity is a stronger predictor of mortality risk than sleep duration. Sleep 2024;47(1):zsad253. PMID 37738616. [doi:10.1093/sleep/zsad253](https://doi.org/10.1093/sleep/zsad253) | 60,977 UK Biobank adults, wrist accelerometer; 20–48% lower all-cause mortality in the top four fifths versus the least regular fifth. Matches | [R]. **The app's measure is a stand-in [J]:** night-to-night variation in logged sleep hours, not the study's Sleep Regularity Index |

## 2. Fitness Age (`js/fitnessage.js`, not changed by this work)

| Item | Source | Finding |
|---|---|---|
| The equations | Nes BM et al. A simple nonexercise model of cardiorespiratory fitness predicts long-term mortality. Med Sci Sports Exerc 2014;46(6):1159-65. PMID 24576863. [doi:10.1249/MSS.0000000000000219](https://doi.org/10.1249/MSS.0000000000000219) · Nauman J et al. Prediction of Cardiovascular Mortality by Estimated Cardiorespiratory Fitness Independent of Traditional Risk Factors: The HUNT Study. Mayo Clin Proc 2017;92(2):218-227. PMID 27866655. [doi:10.1016/j.mayocp.2016.10.007](https://doi.org/10.1016/j.mayocp.2016.10.007) | Papers verified. **The coefficients in the code are not in the abstracts** and must be checked against the full text by the lead or a clinician |
| The reference table | Loe H et al. Aerobic capacity reference data in 3816 healthy men and women 20-90 years. PLoS One 2013;8(5):e64319. PMID 23691196. [doi:10.1371/journal.pone.0064319](https://doi.org/10.1371/journal.pone.0064319) | Abstract confirms 54.4 (men) and 43.0 (women) at ages 20–29, matching the code's table. **The code names the wrong paper** ("Aspenes et al. 2011 … 4,631 healthy adults") against this DOI. Aspenes ST et al. Med Sci Sports Exerc 2011, PMID 21228724, [doi:10.1249/MSS.0b013e31820ca81c](https://doi.org/10.1249/MSS.0b013e31820ca81c) is a different paper. The later decades of the table are not in the abstract |
| The uncertainty | Nes BM et al. Estimating V·O2peak from a nonexercise prediction model: the HUNT Study, Norway. Med Sci Sports Exerc 2011;43(11):2024-30. PMID 21502897. [doi:10.1249/MSS.0b013e31821d3f6f](https://doi.org/10.1249/MSS.0b013e31821d3f6f) | Abstract: "SEE was 5.70 and 5.14 for the models including men and women". `fitnessAgeRange()` in `js/longevity.js` turns one standard error either side into an age range. [J] These are the 2011 model's errors standing in for the later waist-based equation, so the screen says "about" |
| What it means | | A man of 45 at the average gets a range of well over 10 years. That is the honest size of the uncertainty, and the screen should show it |

## 3. The weakest lever (`weakestLever()`)

- Five levers, each with the sources above: fitness, strength, sleep regularity, steps, waist. [R] that each is linked
  with living longer in large studies.
- **Which one is "weakest" is our scoring [J]**: each lever is put on a 0–100 line (see section 4) and the lowest one
  with data is picked. "Fine" is 85 or more [J].
- A lever with no recent data is unknown: never picked, never counted as fine, and listed with what would fill it in.
- A safety hold (an urgent blood result's 7-day hold today; the lead can pass injury or illness holds) removes the
  two training levers.
- The note on the screen: "These come from studies of large groups. They show what goes together, not what will
  happen to you, and the app picks the order by our own scoring."

## 4. Scoring lines: all our judgement [J]

| Line | Value |
|---|---|
| Fitness | 60 when fitness age equals age; 4 points per year younger or older |
| Strength | push-ups against an age-and-sex target; sessions a week against 2 |
| Balance | sit-and-rise × 10; one-leg seconds × 10 |
| Steps | 2,000 = 0, 8,000 = 100 |
| Waist ÷ height | 0.4–0.5 = 100; falls to 0 at 0.6; under 0.4 = 80 |
| Recovery | pulse 60 = 100, 90 = 0; sleep rating |
| Sleep regularity | 30 minutes of variation = 100, 120 = 0; needs 7 nights in 14 |
| Weights | fitness 25, strength 20, movement 20, balance 15, waist 10, recovery 10 |
| Test results count for | 90 days |

**Consequence to know about:** with "fine" at 85, the fitness lever needs a fitness age about 6 years younger than
real age. Most people with a Fitness Age result will therefore be pointed at fitness. The coach should confirm or
change this.

## 5. The Healthspan fitness score

- Not shown on any screen today. Read only by tests, `js/knowledge.js`, `js/lgnext.js` and a simulator.
- Now labelled in code as "a summary of your own checks, put together by us … not an age, a life-expectancy figure or
  a medical test", and it returns a range: where the score could sit once the missing checks are done.
- The range says nothing about measurement error, which is not known.
- Decision for the owner: show it with this label and range, or retire it.

## 6. Other files (not changed; for the lead)

- `js/lgnext.js` recheck intervals (Fitness Age 30 days, heart 14, skin 21, hair 28, bloods 90, body 28): no source.
  Mark as [J] in the file.
- `js/biology.js`: tiles show the person's own latest reading and an arrow. No estimate beyond Fitness Age. Nothing to
  remove.
- No "body age" or "biological age" is computed anywhere. Keep it that way: no published method was found that the
  app's inputs could support.

## Looked for and not found

- Age-and-sex percentile tables (FRIEND, ACSM) in a form retrievable here. Needed to replace the [J] bands.
- A study using night-to-night variation in self-reported sleep hours as the regularity measure.
- A trial showing that picking a "weakest lever" for someone improves outcomes.
- The standard error of the exact waist-based equation the app uses.
- An age-and-sex grip strength table.
