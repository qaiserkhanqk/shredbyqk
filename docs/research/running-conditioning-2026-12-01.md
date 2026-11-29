# Running plans, running technique and sport conditioning: evidence for Shred by QK

Researched 2026-11-29 (file dated 2026-12-01 as briefed). Read-only on code. Track B (B2C coaching app).
Sources were checked on PubMed (abstracts, and full text where open) and by web fetch. Every PMID below was retrieved in this session. The reference list in section F gives a DOI link for each.

**How to read the labels**

| Label | Meaning |
|---|---|
| **[M]** | Meta-analysis or systematic review |
| **[T]** | Controlled trial (randomised unless stated) |
| **[O]** | Observational study (cohort, survey, cross-sectional, lab comparison) |
| **[R]** | Narrative review or consensus statement |
| **[C]** | Coach convention or a published coach system. Not trial evidence |
| **[2nd]** | Number taken from a secondary source. The primary text was not read |
| **[P]** | Our own practice default. Conservative, editable by QK. No source claims this exact number |

**Compliance note.** Public copy built from this goes through `compliance-checker` first. Say "in a trial, runners who did X had fewer injuries". Never say a plan or the camera "prevents injury", "fixes" a fault or "treats" pain. Pain flags send the user to a physio or doctor. The app does not diagnose.

**Open decisions this touches (from `~/business/decisions.md`).** D-013 (is the camera check a medical device?) and D-010 (Track B regulatory position) are both open. The camera-accuracy validation study has not been run. So any accuracy claim about the running camera check stays blocked. Section D(iii) is written to fit inside that limit. This report settles no open decision.

---

## A. Endurance training structure

### A1. How much running should be easy?

**What elite runners do.**
- Elite endurance athletes do about 80% of sessions at low intensity (below about 2 mmol/L lactate) and about 20% with hard work near 90% VO2max. This is a description of what they do, drawn from many training-log studies. **[R]** Seiler 2010, PMID 20861519.
- Highly trained and elite distance runners mostly follow a **pyramidal** split: most volume easy, less at threshold, least above threshold. Marathoners lean pyramidal. 1500 m runners lean polarised. They use threshold work and faster interval work at least once a week each. Systematic review of 10 studies. **[M]** Casado 2022, PMID 35418513.

**What trials show.**
- 48 well-trained athletes, 9 weeks, four groups. The polarised group gained most: VO2peak +11.7%, time to exhaustion +17.4%. Threshold-only and high-volume-only groups did not improve further. **[T]** Stöggl & Sperlich 2014, PMID 24550842.
- Polarised vs threshold, trained athletes: pooled time-trial effect favoured polarised (ES −0.66, 95% CI −1.17 to −0.15). Only 3 trials in the pooled result, all low PEDro scores (4–5 of 10). **[M]** Rosenblat 2019, PMID 29863593.
- 17 studies, 437 people. Polarised was slightly better for VO2peak (SMD 0.24), but only in programmes under 12 weeks and in highly trained athletes. For time trial there was **no difference** (SMD −0.01). **[M]** Silva Oliveira 2024, PMID 38717713.
- Individual-participant network meta-analysis, 13 studies, 348 athletes (150 recreational). **No difference** between polarised and pyramidal for VO2max or time trial. Competitive athletes may gain more VO2max from polarised. **Recreational athletes may gain more from pyramidal.** **[M]** Rosenblat 2025, PMID 39888556.
- A 2026 Bayesian network meta-analysis found no model with a clear advantage over polarised. All credible intervals crossed zero. **[M]** Li 2026, PMID 42171506.

**Recreational runners specifically.**
- 30 recreational runners, 10 weeks. Split 77/3/20 (easy/moderate/hard) vs 46/35/19. 10 km time improved 5.0% vs 3.6%. The difference was **not significant**. A subset who followed the plans most closely favoured the easy-heavy plan. **[T]** Muñoz 2014, PMID 23752040.
- 38 recreational runners, 8 weeks. 77/3/20 vs 40/50/10, matched for training load. Both improved the same (2 km speed +3.5% vs +3.0%). The threshold-heavy plan took 17% less time. **[T]** Festa 2020, PMID 33344993.
- Recreational marathon and half-marathon runners, observed: 69% easy, 17% moderate, 14% hard. Pyramidal. More moderate-zone volume went with better performance (r about −0.5 to −0.6). **[O]** Bonato 2026, PMID 41765005.

**Rules to code.**
1. Keep **75–85% of weekly running time easy** (below the first threshold: can talk in full sentences). Evidence: Seiler, Casado, Muñoz. **[R][M][T]**
2. Default shape for recreational users is **pyramidal**: more threshold work than VO2max work. Evidence: Rosenblat 2025, Bonato 2026. **[M][O]**
3. Do not tell users that one split is proven better. The pooled trials show no clear difference for race performance.
4. Time-poor users (3 days a week) can carry a higher share of moderate work. Festa 2020 supports that it works as well over 8 weeks. **[T]**

### A2. Setting zones without a lab

**Race-time prediction (Riegel).**
- Formula: `T2 = T1 × (D2 / D1)^k`. Riegel 1981, *American Scientist* 69:285–90, PMID 7235349 (no abstract; not read). The valid range is quoted as efforts of 3.5 to 230 minutes. **[2nd]**
- The exponent: Riegel cited `k = 1.08` for elite runners and `1.05–1.06` for male recreational runners aged 40–70. Runner's World uses 1.06. This is as reported in the full text of Vickers & Vertosick 2016 (PMID 27570626), which itself used 1.07.
- Accuracy: in 2,303 recreational runners, Riegel was well calibrated up to the half marathon. For the marathon it was **10 minutes or more too fast for about half of runners**, and more than 20 minutes too fast for nearly a quarter. Using k = 1.08 helped only slightly. **[O]** Vickers & Vertosick 2016, PMID 27570626.
- Their better marathon model adds typical weekly mileage. The coefficients are in a supplementary file that could not be opened (see section E).

**VDOT (Jack Daniels).** This is a coach system. **[C]**
- The equations come from Daniels & Gilbert, *Oxygen Power* (1979), a book that is not online. Several independent calculators reproduce the same coefficients. **[2nd]**
- Oxygen cost of running at speed `v` (metres per minute): `VO2 = −4.60 + 0.182258·v + 0.000104·v²`
- Fraction of VO2max held for a race of `t` minutes: `F = 0.8 + 0.1894393·e^(−0.012778·t) + 0.2989558·e^(−0.1932605·t)`
- `VDOT = VO2 / F`
- Published evidence for VDOT: in 27 competitive runners and triathletes, VDOT estimated lactate-threshold speed with no significant bias (standard error 0.41 m/s). The 30-minute time trial was more precise (0.21 m/s). **[O]** McGehee 2005, PMID 16095403.
- The training paces (E, M, T, I, R as a percentage of VDOT) are Daniels' convention. No trial tests those bands. **[C]**

**Critical speed (CS).**
- From two or more all-out efforts: `CS = (D2 − D1) / (T2 − T1)` and `D′ = D1 − CS × T1`.
- A single-visit track test of 3,600 m, 2,400 m and 1,200 m with 30 minutes rest between runs gave CS in agreement with a treadmill test (r = 0.89; typical error 0.14 m/s; repeat-test variation 0.4%). 10 male runners. D′ from this test was not reliable. **[O]** Galbraith 2014, PMID 24622815.
- In more than 25,000 recreational marathoners, runners finished the marathon at **84.8% of CS** on average (93% for 2 h 30 finishers, 79% for 6 h finishers). Running the first half above 94% of CS went with slowing by more than 25% in the second half. **[O]** Smyth & Muniz-Pumares 2020, PMID 32472926.

**30-minute time trial for threshold.**
- Average speed in a solo 30-minute time trial matched lactate-threshold speed (4 mmol/L) with standard error 0.21 m/s. Average heart rate matched threshold heart rate (standard error 8 bpm). **[O]** McGehee 2005, PMID 16095403.
- "Use the average heart rate of the last 20 minutes" is a coach convention (Friel). **[C]**

**Talk test and RPE.**
- If speech is comfortable, intensity is below the ventilatory threshold. Where speech first becomes difficult is almost exactly the ventilatory threshold. When speech is not comfortable, intensity is above it. **[O]** Persinger 2004, PMID 15354048. **[R]** Reed & Pipe 2014, PMID 25010379.
- Borg RPE (6–20): the first lactate threshold sits at RPE **10.8 ± 1.8**. The individual anaerobic threshold sits at **13.6 ± 1.8**. A fixed 4 mmol/L sits at 14.1 ± 2.0. **[O]** Scherr 2013, PMID 22615009.
- Rule: easy = full sentences, RPE 11–12 or lower. Threshold = short phrases only, RPE 13–15.

**Heart rate.**
- Max heart rate: `HRmax = 208 − 0.7 × age`. Meta-analysis of 351 studies (18,712 people), confirmed in 514 lab-tested adults (209 − 0.7 × age). Not affected by sex or activity level. `220 − age` underestimates HRmax in older adults. **[M]** Tanaka 2001, PMID 11153730.
- Similar: `207 − 0.7 × age` (Gellish 2007, PMID 17468581) and `211 − 0.64 × age` (Nes 2013, PMID 22376273).
- **Error is large.** The standard error is **10.8 bpm** (Nes 2013). About one person in three is more than 11 bpm away from the formula. That can shift a zone by a whole band.
- Heart-rate reserve (Karvonen): `target HR = HRrest + p × (HRmax − HRrest)`. Karvonen 1957, PMID 13470504 (no abstract; not read).
- Fixed percentages of HRmax map poorly onto real thresholds. In lab-tested adults the lactate threshold fell anywhere from **60% to 90% of HRmax**, and the maximal lactate steady state from 75% to 97%. **[O]** Iannetta 2020, PMID 31479001.
- Rule: use pace from a test plus the talk test as the main guide. Use heart rate as a ceiling on easy days. Let the user enter a measured max heart rate. Show the formula value as "an estimate, often 10 or more beats off".

### A3. Interval sessions with evidence

| Session | What was tested | Result | Evidence |
|---|---|---|---|
| **4 × 4 min** at 90–95% HRmax, 3 min easy jog at 70% HRmax | 40 moderately trained men, 3 days/week, 8 weeks, work-matched | VO2max +7.2%. Long slow running and threshold running at the same total work gave no VO2max gain | **[T]** Helgerud 2007, PMID 17414804 |
| **15 s / 15 s** at 90–95% HRmax, 70% HRmax in the rest | Same trial | VO2max +5.5% | **[T]** same |
| **30 s / 30 s** at 100% / 50% of vVO2max | 8 runners, single session | 7 min 51 s spent at VO2max, vs 2 min 42 s in a continuous hard run. Acute response only. No training outcome | **[O]** Billat 2000, PMID 10638376 |
| **4 × 8 min** at about 90% HRpeak | 35 recreational cyclists, 2 sessions/week, 7 weeks | Better gains than 4 × 4 min (94% HRpeak) or 4 × 16 min (88%). Cycling, not running | **[T]** Seiler 2013, PMID 21812820 |
| **Uphill intervals** (five formats, short-steep to long-gentle) | 20 well-trained runners, 6 weeks | 5 km time trial improved 2.0% on average across all formats. No clear best format | **[T]** Barnes & Hopkins 2013, PMID 23538293 |
| **Tempo / threshold run** | 2,303 recreational runners, survey | Runners who did tempo runs most weeks were 3.5–6.4% faster after adjustment. Association only | **[O]** Vickers 2016, PMID 27570626 |
| **Interval training most weeks** | Same survey | About 3% faster. Association only | **[O]** same |
| **Long run** | See A6 | Longer longest run goes with faster finish | **[O]** |
| **Strides** (4–8 × 15–20 s fast, full recovery) | No trial found for strides as such | Coach convention | **[C]** |

**"Norwegian double threshold".** The only peer-reviewed source found is a narrative review. It describes 3–4 lactate-guided threshold sessions a week (lactate 2–4.5 mmol/L, measured every 1–3 reps), one VO2max session, and 150–180 km a week of total volume. It proposes mechanisms. **No controlled trial was found.** **[R]** Casado 2023, PMID 36900796. Verdict for the app: anecdote plus theory, built for elites with a lactate meter. Do not offer it as a plan.

### A4. Progression and injury

**The 10% rule.**
- 532 novice runners. A 13-week plan built on the 10% rule vs a standard 8-week plan. Injury rate **20.8% vs 20.3%**. No difference. **[T]** Buist 2008, PMID 17940147.
- So: the 10% rule is safe to use but there is no trial evidence that it lowers injury risk.

**Bigger jumps.**
- 874 novice runners with GPS watches, 1 year. No significant difference in overall injury rate across weekly progression of under 10%, 10–30% or over 30%. For "distance-related" injuries (knee, ITB, shin, gluteal) the over-30% group had a hazard ratio of 1.59 (95% CI 0.96–2.66, p = 0.07). **[O]** Nielsen 2014, PMID 25155475.
- 261 runners preparing for a half marathon. Raising weekly distance by 20–60% (vs under 20%) went with 22.6% more injured runners at day 21. No difference at days 56 and 98. **[O]** Damsted 2019, PMID 30526231.
- 735 New York City Marathon runners. 40% were injured in training. Each extra day with acute:chronic ratio of 1.5 or more raised injury odds (OR 1.06). **[O]** Toresdahl 2023, PMID 36113976.
- 447 recreational runners randomised to progress intensity or progress volume. No difference in injury risk. **[T]** Ramskov 2018, PMID 29895234.

**Single-session spikes (the strongest recent finding).**
- 5,205 runners, 588,071 sessions, 18 months. 35% had an overuse injury. Compared with a session no more than 10% longer than the **longest run in the past 30 days**:
  - 10–30% longer: hazard rate ratio **1.64** (1.31–2.05)
  - 30–100% longer: **1.52** (1.16–2.00)
  - more than 100% longer: **2.28** (1.50–3.48)
- Week-to-week change showed **no** relationship. The acute:chronic ratio showed an inverse one.
- **[O]** Schuster Brandt Frandsen 2025, PMID 40623829. Cohort, self-reported injury, 78% men, mean age 46.

**How common is injury.**
- Novice runners: **17.8 injuries per 1,000 hours** of running. Recreational runners: 7.7. **[M]** Videbæk 2015, PMID 25951917.
- 1,696 novices in a 6-week start-to-run course: 10.9% injured. **[O]** Kluitenberg 2015, PMID 25438823.
- In novices who get injured, the median injury lasts **8 weeks**. **[O]** Fokkema 2019, PMID 30268637.

**Main risk factors.**
- **Previous injury in the last 12 months** is the most consistent risk factor (5 of 8 studies). **[M]** Saragiotto 2014, PMID 24809248.
- Novice men: BMI hazard ratio 1.15 per unit; previous injury 2.7. **[O]** Buist 2010, PMID 19966104.
- Novices: higher age, higher BMI, earlier musculoskeletal complaints and no running experience. **[O]** Kluitenberg 2015.
- 930 novices: BMI was borderline (p = 0.06). Previous running injury was not a predictor in this cohort. **[O]** Nielsen 2013, PMID 26535228.

**Return from a layoff.** No trial of return-to-running rules was found. Fitness does fall quickly: under 4 weeks of low training lowers VO2max and blood volume, more so in highly trained people. **[R]** Mujika & Padilla 2000, PMID 10966148. Our rule is therefore **[P]**: after a break, reset the "longest run in 30 days" reference to what the user actually ran, and apply the session-spike rule from there.

**Rules to code.**
1. **Session cap:** no run longer than **110% of the longest run in the last 30 days**. Evidence: Frandsen 2025. **[O]**
2. **Weekly cap:** do not raise weekly distance by more than about **20–30%** in a week. Evidence: Nielsen 2014, Damsted 2019. **[O]** Default 10–15% is fine. **[C]**
3. **Previous injury in the last 12 months** puts the user on the slower track. **[P]**, based on Saragiotto 2014.

### A5. Beginner run-walk programmes

- **NHS Couch to 5K:** 9 weeks, 3 runs a week. Week 1 is 1 minute running then 1.5 minutes walking, 8 times. The end point is 30 minutes of continuous running. Source: NHS page (https://www.nhs.uk/live-well/exercise/get-running-with-couch-to-5k/) and Relph 2023. **[C]**
- **Evidence behind it:** the only study found states there is "no empirical evidence" for the design. In 110 UK beginners on a nine-week course, **27.3% completed** it and **19% were injured**. Previous injury was linked to dropping out (OR 7.56). **[O]** Relph 2023, PMID 37681822.
- A slower build did not lower injuries: 13 weeks vs 8 weeks, same injury rate. **[T]** Buist 2008.
- **Run-walk in a race:** 42 non-elite marathoners. Run-walk and continuous runners finished in similar times (4:14 vs 4:07). The run-walk group reported less muscle pain and fatigue. **[T]** Hottenrott 2016, PMID 25467199.
- **Time to a first continuous 30 minutes:** no trial defines this. Nine weeks is a convention. **[C]**

**People with obesity starting to run.**
- 749 novices. Those with BMI over 30 who ran more than 3 km in week one had more injuries than the low-BMI, low-distance group (risk difference +14.3% for 3–6 km; +16.2% for over 6 km). **[O]** Nielsen 2014, PMID 24944852.
- 56 novices with BMI 30–35, randomised to start at 3 km or 6 km a week. Intention-to-treat: −16.3% injuries, not significant. Per-protocol: −31.2% (p = 0.02). Small trial, poor compliance. **[T]** Bertelsen 2018, PMID 30534460.
- Rule: BMI 30 or over starts at **3 km of running or less in week one**, on the longer version of the plan. **[O][T]** Walking volume is not capped by this evidence.

### A6. Taper, long run and weekly volume

- **Taper:** 27 studies in competitive athletes. Best result: **2 weeks**, training volume cut by **41–60%** in a progressive (exponential) way, **intensity and frequency kept**. **[M]** Bosquet 2007, PMID 17762369.
- **Marathon taper in recreational runners:** more than 158,000 runners. A strict (steadily decreasing) **3-week** taper went with a median finish **5 min 32 s (2.6%) faster** than a minimal taper. Strict beat relaxed. Association only. **[O]** Smyth & Lawlor 2021, PMID 34651125.
- **Weekly volume and long run:**
  - Half marathon: more than 32 km/week and a longest run over 21 km went with faster finish.
  - Marathon: under 40 km/week went with a slower finish (+6.3 min). Over 65 km/week went with a faster finish (−14.1 min). A longest run under 25 km went with a slower finish (+13.4 min).
  - None of these training features was linked to injury. **[O]** Fokkema 2020, PMID 32421886.
  - Meta-regression of 85 studies: weekly distance, runs per week, longest run and number of runs of 32 km or more all went with faster marathon times. **[M]** Doherty 2020, PMID 31704026.
  - 917 Boston Marathon runners averaged about 64–68 km/week. More volume and more sessions over the prior year went with faster times. **[O]** DeJong Lempke 2026, PMID 40913707.
- **Long-run length:** "peak at 30–35 km" and "no more than 3 hours" are conventions. **[C]** The evidence only says under 25 km goes with slower marathon times.

### A7. Strength training for runners

- Highly trained runners, 5 trials, 93 runners: strength work gave a **large improvement in running economy** (SMD −1.42). Programmes were 2–3 sessions a week for 8–12 weeks, with 2–4 lower-body lifts plus jumps and short sprints. **[M]** Balsalobre-Fernández 2016, PMID 26694507.
- 24 studies: running economy improved **2–8%**. Time trials (1.5–10 km) and sprint speed tended to improve. VO2max, lactate and body composition did not change. Recommends **2–3 sessions a week**. **[M]** Blagrove 2018, PMID 29249083.
- By method: **heavy loads (80% 1RM or more)** gave a small economy gain. **Combined heavy plus plyometric** gave a moderate gain. **Plyometrics** helped at speeds of 12 km/h or slower. **Submaximal loads (40–79%) and isometrics did not help.** **[M]** Llanos-Lagos 2024a, PMID 38165636.
- For performance: heavy loads gave a moderate effect and combined methods a large effect on time trial or time to exhaustion. Plyometrics alone was not significant. Certainty very low to moderate. **[M]** Llanos-Lagos 2024b, PMID 38627351.

**Concurrent training (does running blunt strength?).**
- 21 studies: running, but not cycling, with lifting gave smaller strength and size gains. Interference rose with endurance frequency and duration. **[M]** Wilson 2012, PMID 22002517.
- Updated, 43 studies: **no** interference for maximal strength (SMD −0.06) or muscle size (−0.01). **Explosive strength was blunted** (SMD −0.28), mainly when both were done in the same session. Not when sessions were **3 hours or more apart**. **[M]** Schumann 2022, PMID 34757594.
- Same-session order: lifting before endurance gave better lower-body strength (+6.9%). No effect on aerobic capacity. **[M]** Eddens 2018, PMID 28917030.

**Rules to code.** Two strength sessions a week. Heavy lower-body lifts plus a small plyometric dose. Put them on easy-run days or at least 3 hours from a run. If the user's main goal is running, never place strength right before a key run. **[M]** for type and frequency, **[P]** for placement relative to key runs.

### A8. Heat (UAE and Pakistan)

- Seven marathons, up to 36 years of results. As wet-bulb globe temperature (WBGT) rose through 5–10, 10–15, 15–20 and 20–25 °C, top men ran 1.7%, 2.5%, 3.3% and 4.5% slower than the course record. **Slower runners lost more.** **[O]** Ely 2007, PMID 17473775.
- 1,258 races. Best conditions: **WBGT 7.5–15 °C** (air 10–17.5 °C). **Each degree of WBGT outside that range cost 0.3–0.4%.** **[O]** Mantzios 2022, PMID 34652333.
- Air temperature had the largest effect of all weather factors on marathon speed. **[O]** El Helou 2012, PMID 22649525.
- **Practical rule [P], built on Mantzios:** `slowdown % ≈ 0.35 × (WBGT − 15)` for WBGT above 15 °C. Example: WBGT 28 °C gives about 4.5%, or +13 to 14 s/km at 5:00/km. This is elite and sub-elite race data, mostly below WBGT 25 °C. Gulf summer conditions sit beyond it. Slower runners lose more. So in heat, **run by effort and heart rate, not pace**, and treat the formula as a floor.
- Heat acclimatisation and when-to-stop thresholds are already in `sport-directory-2026-11-30.md` (Racinais 2015 consensus, PMID 26069301). Not repeated here.

### A9. Running during Ramadan

- 10 moderately trained Muslim men, crossover. In a 30-minute time trial after 30 minutes of steady running they covered **5,448 m fasted vs 5,649 m fed** (about −3.6%, p = 0.023). Heart rate, lactate and RPE were the same. The effect varied between people. **[T]** Aziz 2010, PMID 20519256.
- 9 fasting vs 9 control well-trained runners. At the end of Ramadan: middle-distance performance **−5%**, slower oxygen kinetics, small strength loss. Running efficiency and aerobic power unchanged. **[T, not randomised]** Brisswalter 2011, PMID 21857506.
- 11 studies: aerobic performance, strength and jump height were **not** affected. Sprint and Wingate power were lower, mostly in the morning. **[M]** Abaïdia 2020, PMID 31960369.
- **No trial of a running training plan through Ramadan was found.** Plan rules for Ramadan (hold volume, drop the hardest session, train near iftar) are **[P]**.

---

## B. Running technique and what a phone camera can coach

### B1. Cadence (step rate)

- 45 healthy runners, same speed, step rate set at preferred, ±5% and ±10%. At **+5% and +10%** the knee absorbed less energy. At +10% the hip did too, and peak hip adduction fell. Step length, vertical bounce and braking impulse all fell as step rate rose. At −10% every joint absorbed more. **[O, lab]** Heiderscheit 2011, PMID 20581720. These are **loads**, not injuries.
- 30 runners with high impact forces. Cued to raise step rate 7.5% over 8 outdoor sessions. They reached +8.6%. Loading rates fell about 18%, hip adduction fell 2.9°, knee work fell about 27% per stance. Held at 30 days. No injury outcome. **[T]** Willy 2016, PMID 25652871.
- 12 runners with kneecap pain and marked hip or pelvis motion. One session of +10% step rate. Pelvic drop, hip adduction and pain improved at 4 weeks and 3 months. **Case series, no control group.** **[O]** Bramah 2019, PMID 31657964.
- **Is 180 a rule?** No. Elite 100 km runners averaged 182 steps/min but ranged from **155 to 203**. Step rate rose with speed (+5.6 steps/min per 1 m/s) and was lower in taller runners. It did not change with fatigue. **[O]** Burns 2019, PMID 30543498. So coach a change **relative to the user's own step rate at that speed**, not a fixed 180.

**Gait retraining and injury.**
- 320 novice runners. Two weeks of treadmill running with live visual feedback on impact force, vs treadmill running without feedback. At 12 months: **16% vs 38% injured** (hazard ratio 0.38, 95% CI 0.25–0.59). **[T]** Chan 2018, PMID 29065279. This used an **instrumented force treadmill**, not a camera. It is one trial.
- 27 studies: gait retraining does change mechanics in the short term. Live feedback on force or motion works best for lowering impact. Runners change at the foot and ankle first unless cued otherwise. **[M]** Napier 2015, PMID 26105016.

### B2. Footstrike

- 53 studies. **No prospective study** compares injury risk between strike patterns. Economy does not differ between habitual rearfoot and forefoot strikers. Forcing a forefoot strike on rearfoot strikers made economy **worse** at slow and moderate speeds. Forefoot striking lowers loading rate and kneecap joint stress but raises ankle and calf load. Conclusion: changing strike pattern **cannot be recommended for an uninjured rearfoot striker**. **[M]** Anderson 2020, PMID 31823338.
- Review conclusion: changing to a mid- or forefoot strike does not improve economy, does not remove impact, and does not reduce injury risk. **[R]** Hamill & Gruber 2017, PMID 30356626.
- Forefoot strike was not more economical in a direct test. **[O]** Gruber 2013, PMID 23681915.
- The often-quoted "rearfoot strikers get twice the injuries" comes from one retrospective study of 52 college runners. It cannot show cause. **[O]** Daoud 2012, PMID 22217561.

**What can be claimed:** "Most runners land on the heel. Research has not shown that one landing style is safer or more efficient." **What cannot:** any claim that switching strike pattern lowers injury or improves economy.

### B3. Which technique features are linked to injury prospectively

- 16 prospective studies. Evidence is **"sparse and inconsistent"**. There is limited evidence that greater peak **hip adduction** comes before kneecap pain and ITB syndrome **in female runners**. This did not hold in a mixed-sex group. Loading rate findings were inconsistent. Other features were barely studied. **[M]** Ceyssens 2019, PMID 31028658. The brief's reading is correct.
- The two source studies: 18 women who developed ITB syndrome had more hip adduction and knee internal rotation at baseline (Noehren 2007, PMID 17728030). 15 of 400 women who developed kneecap pain had more hip adduction (Noehren 2013, PMID 23274607). **[O]**
- 66 studies, by specific injury: evidence ranged from conflicting to moderate, and was limited for most risk factors. Most were in the frontal and transverse planes. **[M]** Willwacher 2022, PMID 35247202.
- Cross-sectional only: 72 injured vs 36 healthy runners. Injured runners had more pelvic drop, more forward trunk lean, a straighter knee and a more flexed ankle at contact. Each extra 1° of pelvic drop went with 80% higher odds of being in the injured group. This **cannot show which came first**. **[O]** Bramah 2018, PMID 30193080.

**Summary by feature.**

| Feature | Prospective link to injury? |
|---|---|
| Hip adduction / hip drop | Limited evidence, women only, kneecap pain and ITB syndrome |
| Pelvic drop | Cross-sectional only |
| Overstriding (foot far ahead of the body, straight knee at contact) | Cross-sectional only. No prospective evidence found |
| Vertical oscillation | No prospective evidence found |
| Ground contact time | No prospective evidence found |
| Trunk lean | Cross-sectional only |
| Vertical loading rate | Inconsistent |

### B4. Technique and running economy

- 97 runners (47 women), 3D motion capture. Three measures explained **39%** of the difference in energy cost: vertical bounce of the pelvis during ground contact, the minimum knee angle during ground contact, and how much the pelvis slows down each step (braking). Four measures explained **31%** of the difference in performance: braking, shank angle at touchdown, duty factor and forward trunk lean. **[O]** Folland 2017, PMID 28263283. One cross-sectional study. The abstract does not give the direction for each measure.
- Review: features that go with better economy include a self-chosen stride length (up to 3% shorter is fine), **lower vertical oscillation**, greater leg stiffness, less leg extension at toe-off and keeping the arm swing. The author warns against recommending one "economical technique". **[R]** Moore 2016, PMID 26816209.
- Thinking about surroundings, rather than about one's own movement or breathing, gave better running economy in trained runners. **[T]** Schücker 2009, PMID 19787539.

### B5. How good is 2D phone video and markerless pose for running?

**Reliable enough to show the user.**
- **Step rate and footstrike pattern from 2D video:** strong evidence of reliability (step rate ICC 0.75–1.00). Validity evidence is limited to a few studies, but in those it was excellent (step rate ICC 0.84–0.95; footstrike agreement above 0.90 vs 3D). **[M]** de Oliveira 2019, PMID 31145650. **[O]** Esculier 2018, PMID 28666810.
- **Contact time, flight time, step frequency from an iPhone app using high-speed video:** r = 0.94–0.99 vs an optical timing system. **[O]** Balsalobre-Fernández 2017, PMID 27918692.
- **Single smartphone with BlazePose (the MediaPipe pose model) vs Vicon:** good to excellent agreement (ICC above 0.75 to above 0.90) for contact time, swing time, step time, knee flexion and foot strike location. Timing error 0.010–0.014 s on the near leg. **The far leg was worse because it is hidden.** **[O]** Young 2023, PMID 36679494. One study in *Sensors*. Frame rate not given in the abstract.

**Usable with a stated error.**
- **Sagittal (side-view) joint angles from markerless capture:** pooled error across 8 studies was **hip 3.8°, knee 4.3°, ankle 3.9°** (RMSE). **[M]** Gao 2026, PMID 42936283.
- OpenPose on 2D video: errors of about 5–8° at the hip, knee and ankle after alignment. Accuracy differed between people. The authors say it suits **group-level** work more than individual-level analysis. **[O]** Van Hooren 2023, PMID 36680411.
- 2D video at 120 Hz with automated tracking: excellent agreement for foot angle at contact, good for knee and ankle angle at contact, moderate for peak knee flexion. Errors varied by person. **[O]** Peebles 2021, PMID 32705424.
- Smartphone 3D (OpenCap): sagittal agreement was strong but flexion was **overestimated by 5–15°**. **[O]** Liang 2026, PMID 42318929. Agreement is weakest at joint-angle peaks and in swing. **[O]** Verheul 2026, PMID 41418503.

**Not reliable enough to state as a measurement.**
- **Frontal-plane angles (hip adduction, pelvic drop, knee valgus) from 2D video.** 17 studies: 2D is repeatable, but its validity against 3D is low to moderate for most measures. "Caution should be taken… particularly for frontal and transverse plane angles". **[M]** Leporace 2023, PMID 37541054.
- Smartphone 2D video in runners with kneecap pain: peak hip adduction ICC **0.06** vs 3D. The authors call it invalid. **[O]** Neal 2020, PMID 32066107.
- Mixed results elsewhere: 2D vs 3D hip adduction r = 0.54–0.62, and pelvic drop showed no correlation (Maykut 2015, PMID 25883862). Another study did find 2D pelvic drop related to 3D (Dingenen 2018, PMID 28642097). **[O]**
- Smartphone 3D: out-of-plane errors of 29–136% of the range of motion. **[O]** Liang 2026.
- A review of 11 studies suggests **putting movement into categories** may work better than quoting an angle. **[M]** Hensley 2022, PMID 36087406.

**Footstrike at 30 fps.** No study testing footstrike classification at 30 fps was found. The arithmetic: one frame at 30 fps is 33 ms. Running ground contact is roughly 200–300 ms. So a one-frame error is 11–17% of contact time. At 60 fps it is 17 ms (6–8%). At 240 fps it is 4 ms. **[P]** Treat contact time and footstrike from 30 fps video as unvalidated. `js/gait.js` already derives fps from frame timestamps, so the app can gate these outputs on the measured fps.

**What this means for the existing gait check.**

| Output | Evidence status | How to present |
|---|---|---|
| Cadence | Supported | A number |
| Overstriding, knee flexion at contact, trunk lean (side view) | Supported with error of about 4–8° | A band ("low / typical / high"), not a precise angle. Say "estimate" |
| Hip extension (side view) | Sagittal, but peak and swing-phase values are the weakest | A band, flagged lower confidence |
| Contact time, footstrike | Supported at high frame rates; untested at 30 fps | Show only at 60 fps or more. Category only for footstrike |
| Pelvic drop, hip adduction (front or back view) | Weak validity in 2D | A rough category at most. Never a degree value. Never a risk statement |
| Left/right symmetry | The far leg is tracked worse in side view | Only from a front or rear view, or from two side-view clips |

### B6. Cues with evidence

| Cue | Study | Result | Caveat |
|---|---|---|---|
| "Run quietly" / "land softer" | 26 men, instructed to run quietly | Lower peak vertical force and loading rate. Non-rearfoot strikers went from 15% to 77% | Shifts load to the ankle and calf. Single session. **[O]** Phan 2017, PMID 27594087 |
| Live sound-level feedback (phone decibel meter) | 14 runners, 15 minutes | Loading rate 95 → 63 BW/s. Impact peak 1.56 → 1.13 BW. Carried over to overground running | Single session. **[T, non-randomised]** Tate & Milner 2017, PMID 28683231 |
| Clinician verbal cues vs accelerometer feedback | 22 male runners, 10 minutes | Peak tibial acceleration fell 19–29% in both groups. Held at 1 week | No injury outcome. **[T]** Creaby & Franettovich Smith 2016, PMID 26026858 |
| "Take quicker, shorter steps" (+5–10% step rate) | See B1 | Lower knee and hip loads | Loads, not injuries |
| External focus (attend to surroundings) | Trained runners | Better running economy | **[T]** Schücker 2009 |

No trial was found that tests a **phone camera** cueing running form against an injury or performance outcome.

### B7. Coaching frameworks (convention, not trials)

These one-line summaries are written from general knowledge of each coach's published books. They were **not checked against the books in this session**. All **[C]**.

- **Arthur Lydiard.** Build a large aerobic base first, then hills, then faster track work, then sharpen and taper. Sequence matters.
- **Jack Daniels.** One fitness number (VDOT) from a race sets five paces: Easy, Marathon, Threshold, Interval, Repetition. Each pace has a stated purpose.
- **Pete Pfitzinger.** Marathon plans built on lactate-threshold runs, medium-long midweek runs and long runs with marathon-pace segments, in blocks.
- **Renato Canova.** Work from general to race-specific. Extend how long the athlete can hold goal pace, with long fast runs and "special" hard blocks.
- **Steve Magness.** Individualise by the runner's type (speed-based or endurance-based). Blend paces all year and narrow toward race pace.

---

## C. Conditioning for field, court and combat athletes

### C1. Testing maximal aerobic speed (MAS) in the field

| Test | What it gives | Validity | Evidence |
|---|---|---|---|
| **2,000 m time trial** | Average speed ≈ MAS | 28 Australian football players. Time trials of 1,600–2,200 m did not differ from lab-style MAS. 2,000 m agreed best. 1,200 m and 1,400 m gave speeds **faster** than MAS | **[O]** Bellenger 2015, PMID 26242778 |
| **1,200 m shuttle ("Bronco")** | A shuttle speed below MAS | Pro rugby league. Correlation with treadmill MAS r = 0.73. **Under-reads MAS by 0.77 m/s** | **[O]** Bennett 2024, PMID 39018277 |
| **5-minute run** | Distance ÷ 300 s | Same study. r = 0.64. **Under-reads MAS by 0.45 m/s**. Closer than the Bronco | **[O]** same |
| **6-minute run** | Distance; fitness category | 250 adults aged 18–65. r = 0.91 with 20 m shuttle count. Reference equations exist | **[O]** Leuschner 2024, PMID 38113901 |
| **1,500 m time trial; Montréal track test** | An over-estimate of MAS | Soccer players. Over-read plateau-defined MAS by about 1.6–1.7 km/h | **[O]** Thron 2022, PMID 36304572 |
| **30-15 IFT** (Buchheit) | Final speed, V_IFT. Not MAS. Includes change of direction and recovery ability | 59 young players. Prescribing intervals from V_IFT gave more even heart-rate responses across players than using a continuous-test speed | **[O]** Buchheit 2008, PMID 18550949 |
| **Yo-Yo IR1** | Distance covered. Ability to repeat hard efforts | Repeat-test variation 4.9%. Related to high-intensity running in matches (r = 0.71). More sensitive to training change than VO2max | **[O]** Krustrup 2003, PMID 12673156. **[R]** Bangsbo 2008, PMID 18081366 |

- A 2024 systematic review of 28 MAS studies found that different test methods give different MAS values and that field-test validity is mixed (r from 0.40 to 0.96). **[M]** Thron 2024, PMID 38252665.
- **Rule:** use the **2,000 m time trial** as the default MAS test. Always store which test produced the number. Never mix a Bronco-derived speed with a time-trial-derived speed.
- Yo-Yo IR1 to VO2max: `VO2max = distance (m) × 0.0084 + 36.4`. **[2nd]** Attributed to Bangsbo 2008; not confirmed in the abstract.

### C2. MAS-based intervals, repeated sprints and small-sided games

| Method | Prescription tested | Result | Evidence |
|---|---|---|---|
| **Short intervals at 120% MAS** | 12–15 × 15 s at 120% MAS, 15 s passive rest. Plus a second weekly session of 12–15 × 40 m sprints, 30 s rest. In season, 10 weeks | MAS **+8.1%**. 40 m time **−3.5%**. No change in the control period | **[T, not randomised]** 22 soccer players. Dupont 2004, PMID 15320689 |
| **Long intervals** | 4 × 4 min at 90–95% HRmax, 3 min active rest, twice a week | Aerobic fitness and match running improved | **[T]** 40 junior soccer players. Impellizzeri 2006, PMID 16767613 |
| **Small-sided games** | Same 4 × 4 min format, as games | **Equal** to running intervals on every measure | **[T]** same |
| Small-sided games vs running, youth soccer | 7 studies | Trivial difference (ES 0.04). Programmes over 8 weeks slightly favoured games | **[M]** Moran 2019, PMID 30868441 |
| Small-sided games in football | Systematic review | Fewer players raise intensity. Can match interval running. Intensity is more variable than in running drills | **[M]** Hill-Haas 2011, PMID 21395363 |
| **Repeated-sprint training** | Meta-analysis of controlled and uncontrolled trials | Repeated-sprint ability ES −0.62. High-intensity intermittent running ES −0.61. 10–30 m sprint times and jump improved | **[M]** Taylor 2015, PMID 25790793 |
| Repeated-sprint session load | 176 studies. Reference set: **6 × 30 m, 20 s passive rest** | Peak heart rate 182 bpm. Lactate 10.7 mmol/L. Sprint decrement 5%. Longer sprints or shorter rest raise the load. 15–25 m with 30 s or more rest keeps sprint quality | **[M]** Thurlow 2023, PMID 37222864 |

- **HIIT design (Buchheit & Laursen 2013).** Aim for several minutes per session at 90% VO2max or higher. Short intervals are under 45 s. Long intervals are 2–4 min. Nine variables can be changed (work and rest intensity and duration, mode, reps, sets, and between-set rest duration and intensity). Hard sessions also load muscles and tendons, so they must be weighed against the rest of the week. **[R]** PMIDs 23539308 and 23832851. The "Type 1 to Type 5" target labels come from their later book and were not verified here.
- **Baker's MAS methods** (grids at 100%/70% MAS in 15 s blocks; "Eurofit" 15–20 s at 120% MAS or more with 1:1 rest). Published in practitioner journals (UKSCA 2011; *J Aust Strength Cond* 2015). **[C]** The full texts were not read.

### C3. Sprint interval training (SIT) and the minimum dose

- SIT (all-out 30 s efforts) improved aerobic capacity by about **3.6 mL/kg/min (about 8%)**. It matched moderate continuous training (d = 0.04). **[M]** Gist 2014, PMID 24129784.
- A typical SIT block raised VO2max **7.8%**. Each two extra sprints per session went with a **1.2% smaller** gain. Fewer sprints were not worse. **[M]** Vollaard 2017, PMID 28079707.
- Very low dose: 10-minute cycling sessions with one or two all-out sprints of 10–20 s, three times a week for 6 weeks. VO2max +12–15% in sedentary adults (15 in the training group). **[T]** Metcalfe 2012, PMID 22124524.
- Caveat: most SIT trials use bikes and untrained people. All-out running sprints load the hamstrings. **[P]** For running-based SIT, use hills or a bike, and keep to 2–4 sprints.

### C4. Combat sports

- **MMA.** Regional-level matches. Effort-to-pause ratio (high-intensity effort to low-intensity effort plus pauses) was **1:2 to 1:4**. This sits between judo/wrestling and karate/taekwondo. **[O]** Del Vecchio 2011, PMID 21667772.
- **Boxing (amateur, elite).** 3 × 3 min rounds, each lasting about 200 s in practice. About 1.4 actions per second, about 20 punches a minute. **[O]** Davis 2015, PMID 24912199. Heart rate and oxygen use rise from round 1 to round 3. **[R]** Slimani 2017, PMID 28081033.
- **HIIT in combat athletes.** 9 studies, 228 athletes (mostly judo). VO2max rose 4.4–23%. The most consistent gain was anaerobic power and capacity. **[M]** Franchini 2019, PMID 30431531. A meta-analysis also found gains in VO2max and anaerobic power, with little change in body composition. **[M]** Vasconcelos 2020, PMID 31904713.
- No trial compares one work:rest scheme against another for MMA or boxing. Session designs that copy the round structure are **[P]** built on the time-motion data.

### C5. Cricket and racket sports

- **Cricket.** 42 Australian academy cricketers with GPS. Fast bowlers had the highest load: about **22.6 km a day** in multi-day matches, 1.4 km of it sprinting. They sprinted twice as often as other positions, with the shortest recoveries. T20 and one-day cricket had 50–100% more sprinting **per hour**. Multi-day cricket had more in total. Wicketkeepers covered 16.6 km a day and rarely sprinted. **[O]** Petersen 2010, PMID 20013461.
- **Squash.** 7 elite players. Mean rally **18.6 s**. A third of rallies were over 21 s. Effective playing time **69.7%**. 69% of match time was above 90% HRmax. **[O]** Girard 2007, PMID 17685699.
- **Tennis.** A point lasts under 10 seconds on average. VO2max in competitive players is above 50 mL/kg/min. **[R]** Kovacs 2007, PMID 17326695. Training should use intervals with match-like work-to-rest ratios. **[R]** Fernandez 2006, PMID 16632566. The specific ratio "1:2 to 1:5" is widely quoted but was **not confirmed** in the abstracts read.
- **Padel.** No peer-reviewed time-motion figures were found on PubMed in this session.

### C6. Combining with strength in season

- **Minimum dose to keep endurance:** up to **15 weeks** on as little as **2 sessions a week**, or with volume cut by **33–66%** (as low as 13–26 minutes a session), **as long as intensity is kept**. **[R]** Spiering 2021, PMID 33629972.
- **Minimum dose to keep strength:** up to 32 weeks on **1 session a week, 1 set per exercise**, if the load is kept. Older adults may need 2 sessions and 2–3 sets. **[R]** same. The authors say data in athletes are insufficient.
- Dropping intensity by one third or two thirds lost VO2max and long endurance even when volume was held. **[T]** Hickson 1985, PMID 3156841.
- Gains can still be made in season: +8.1% MAS with two short sessions a week (Dupont 2004).
- Explosive strength is blunted when aerobic and strength work share a session. Separate them by 3 hours or more. **[M]** Schumann 2022.

**Weekly placement [P].** In season: one or two conditioning sessions of 15–25 minutes at high intensity. Place the hardest one 3 or 4 days before the match. Nothing hard in the last 48 hours. Strength and conditioning on the same day only if 3 hours apart, strength first when power is the goal. Small-sided games can replace the running session where the sport allows it.

---

## D. What to build

### D(i). Plan templates

**Global rules (apply to every template).**

| # | Rule | Value | Basis |
|---|---|---|---|
| G1 | Share of weekly running time that is easy | 75–85% (100% in the first-5K plan) | **[R][M][T]** Seiler 2010; Casado 2022; Muñoz 2014 |
| G2 | Shape of the hard work | Pyramidal: more threshold than VO2max work | **[M][O]** Rosenblat 2025; Bonato 2026 |
| G3 | Hard sessions per week | 1 on a 3-day plan, 2 on 4–5 days. Never on back-to-back days | **[C]** (hard/easy pattern described in Casado 2022) |
| G4 | **Session cap** | No run longer than 110% of the longest run in the last 30 days | **[O]** Frandsen 2025 |
| G5 | Weekly increase | Default +10%. Hard stop at +20% | **[C]** for 10% (no protective effect in Buist 2008). **[O]** for the stop (Damsted 2019; Nielsen 2014) |
| G6 | Deload | Every 4th week, volume −20 to −30%, keep one short hard session | **[C]** |
| G7 | Taper | Volume −41 to −60%, stepped down, keep intensity and number of runs | **[M]** Bosquet 2007 |
| G8 | Slower track | Previous injury in the last 12 months, or BMI 30+, or age 45+ and new to running: longer plan version, +5% weekly steps | **[P]**, from Saragiotto 2014; Buist 2010; Kluitenberg 2015 |
| G9 | BMI 30+ start | 3 km of running or less in week one | **[O][T]** Nielsen 2014 (PMID 24944852); Bertelsen 2018 |
| G10 | Strength | 2 sessions a week, heavy lower-body lifts plus a small plyometric dose, 3 hours or more from a run | **[M]** Blagrove 2018; Llanos-Lagos 2024; Schumann 2022 |
| G11 | Heat | Above WBGT 15 °C, run by effort. Show the pace allowance from A8 | **[O]** Mantzios 2022; **[P]** for the formula |
| G12 | Pain | Pain that changes the stride, or lasts into the next day: stop the plan step and show "see a physio or doctor" | **[P]** |

**Templates.** Weeks, days and session contents are **[P]** unless a source is named. No coach's plan is copied.

| Template | Weeks | Days/week | Weekly structure | Easy share | Key sessions | Progression | Deload | Taper |
|---|---|---|---|---|---|---|---|---|
| **First 5K (run-walk)** | 9 standard, 12 on the slower track. 9 weeks and 3 days follow the NHS format **[C]** | 3 only, non-consecutive | Three run-walk sessions. Brisk 5-min walk first | 100% (talk test) | None. Run-walk repeats, e.g. week 1: 8 × (1 min run, 1.5 min walk) **[C]** | Raise total running minutes per session each week. Repeat a week if the last session felt harder than "can talk". End point: 30 min continuous **[C]** | Repeat-week rule replaces a fixed deload | None |
| **Base building** | 6–8 | 3 / 4 / 5 | All easy runs. One longer run. Strides twice a week | 90–100% | Long run. Strides 4–6 × 15–20 s **[C]** | G4 and G5 | Week 4 | None |
| **5K improve** | 8 | 3: 1 interval, 1 easy, 1 long. 4: add threshold. 5: add easy | Hard days separated by easy days | 75–80% | **Intervals:** 4 × 4 min at 90–95% HRmax, 3 min jog **[T]** Helgerud 2007. Or 30 s / 30 s at vVO2max **[O]** Billat 2000. **Threshold:** 3 × 8 min, building to 20 min, at 30-min-trial pace **[O]** McGehee 2005. Long run 60–75 min | Add one rep or 2–5 min of work per week | Week 4 | Last 7–10 days, volume −40 to −50% (shorter than Bosquet's 2 weeks: **[P]**) |
| **10K** | 10 | 3 / 4 / 5 | As 5K. More threshold, slightly less interval work | 78–82% | Threshold to 2 × 15 min. Intervals 5 × 4 min. Long run to 90 min. Optional hill reps **[T]** Barnes 2013 | G4, G5 | Weeks 4 and 8 | Last 10–14 days, −41 to −60% |
| **Half marathon** | 12 | 3 / 4 / 5 | Long run, threshold run, one faster session (4–5 days), rest easy | 80% | Long run building to 18–21 km. Peak week above 32 km where the user tolerates it **[O]** Fokkema 2020. Threshold to 30–40 min total | G4, G5. Long run +1–2 km a week | Weeks 4 and 8 | 2 weeks, −41 to −60% **[M]** |
| **Marathon** | 16–18 | 4 / 5. Offer 3 with a warning: under 40 km/week goes with slower finishes **[O]** Fokkema 2020 | Long run, medium-long run, threshold or marathon-pace session, easy runs | 80–85% | Longest run at least 25 km **[O]** Fokkema 2020. Peak 30–32 km **[C]**. Marathon-pace blocks inside long runs **[C]**. Marathon pace target about 85% of critical speed, 79–93% by ability **[O]** Smyth 2020 | G4 is the binding rule: each long run at most 110% of the longest in the last 30 days | Every 4th week | **3 weeks, strict step-down** **[O]** Smyth & Lawlor 2021, with Bosquet volume cut |

Notes for the build:
- The 3/4/5 day options change the number of easy runs first. The key sessions stay.
- G4 works on distance. For run-walk plans apply it to total running minutes. **[P]**
- Race-day pace for the marathon must not come from plain Riegel. See D(ii).

**Conditioning sessions for sport athletes** (plug into the existing sport programmes).

| Session | Dose | Use | Basis |
|---|---|---|---|
| Long intervals | 4 × 4 min at 90–95% HRmax, 3 min active rest | Off-season and pre-season base | **[T]** Helgerud 2007; Impellizzeri 2006 |
| Small-sided games | Same 4 × 4 min format | Football, hockey. Swap for the above | **[T][M]** Impellizzeri 2006; Moran 2019 |
| Short intervals | 12–15 × 15 s at 120% MAS, 15 s rest | In season, 1–2 a week | **[T, not randomised]** Dupont 2004 |
| 30/30 | 30 s at 100% MAS, 30 s at 50% | Pre-season | **[O]** Billat 2000 (acute data only) |
| Repeated sprints | 6 × 30 m, 20 s rest; 2–3 sets. Use 15–25 m with 30 s rest to protect speed | Field and court sports | **[M]** Taylor 2015; Thurlow 2023 |
| Sprint intervals | 2–4 × 20–30 s all-out, 3–4 min rest. Bike or hill | Time-poor weeks | **[M]** Vollaard 2017; Gist 2014 |
| MMA rounds | 5-min rounds. Inside each, hard bursts and easy work at 1:2 to 1:4 | Fight camp | **[O]** Del Vecchio 2011 for the ratio; session is **[P]** |
| Boxing rounds | 3 × 3 min, 1 min rest, about 20 punches a minute | Fight camp | **[O]** Davis 2015 for the profile; session is **[P]** |
| Squash / racket | Bursts of 10–20 s with rest about half as long (squash play time is 70%) | Court sports | **[O]** Girard 2007 for squash; tennis and padel ratios unverified |
| In-season keep | 2 sessions a week, 13–26 min each, intensity held | All sports | **[R]** Spiering 2021 |

### D(ii). Formulas: one test to training paces

**Step 1. Accept any one test.** 5 km race, 2.4 km or 2 km time trial, 1.2 km time trial, or Cooper 12-minute distance. Each is a distance `d` (metres) and a time `t` (minutes).

**Step 2. Convert to VDOT** (works for any distance and time; meant for efforts of roughly 3.5 minutes and longer). **[C][2nd]**
```
v     = d / t                                   (metres per minute)
VO2   = -4.60 + 0.182258*v + 0.000104*v^2
F     = 0.8 + 0.1894393*exp(-0.012778*t) + 0.2989558*exp(-0.1932605*t)
VDOT  = VO2 / F
```

**Step 3. Turn a target fraction `p` of VDOT back into a speed.**
```
target = p * VDOT
v      = ( -0.182258 + sqrt( 0.182258^2 + 4*0.000104*(4.60 + target) ) ) / (2*0.000104)   (m/min)
pace   = 1000 / v                                (min per km)
```

**Step 4. Pace bands.** These fractions are Daniels' convention as commonly reproduced. They were **not checked against the book** in this session. **[C]**, see section E.

| Pace | Fraction of VDOT | Cross-check that has evidence |
|---|---|---|
| Easy | 0.59–0.74 | Full sentences; RPE 11–12 or lower (Persinger 2004; Scherr 2013) |
| Marathon | 0.75–0.84 | About 85% of critical speed (Smyth 2020) |
| Threshold | 0.83–0.88 | 30-minute time-trial pace (McGehee 2005); short phrases only; RPE 13–15 |
| Interval | 0.95–1.00 | 90–95% HRmax in 4-minute reps (Helgerud 2007) |
| Repetition / strides | 1.05–1.10 | None |

**Worked example (arithmetic from the formulas above).** 5 km in 25:00. v = 200 m/min. VO2 = 36.0. F = 0.940. **VDOT = 38.3.** Easy 6:03–7:13 /km. Threshold 5:16–5:31 /km. Interval 4:45–4:57 /km.

**Cooper 12-minute test.** Use `d` and `t = 12` in Step 2. Separately, `VO2max ≈ (d − 504.9) / 44.73` (d in metres). **[2nd]** From Cooper 1968, PMID 5694044 (no abstract; not read).

**MAS for sport athletes.**
```
MAS (m/s) = 2000 / time for a 2,000 m time trial (s)          [O] Bellenger 2015
15 s rep distance at 120% MAS = MAS * 1.2 * 15  (metres)      [T] Dupont 2004
```
Example: 2,000 m in 8:00 gives MAS 4.17 m/s (15.0 km/h). A 15-second rep at 120% is 75 m.
- A 1,200 m time trial runs **faster** than MAS (Bellenger 2015). A 1,200 m **shuttle** reads about 0.77 m/s **below** treadmill MAS (Bennett 2024). Do not use either as MAS without saying so.
- **[P]** fallback for a 1.2 km straight time trial: convert to a 2 km time with Riegel (`T2000 = T1200 × (2000/1200)^1.06`), then use the 2 km formula. Unvalidated.
- A 2.4 km time trial was not tested by Bellenger (longest was 2,200 m). Use Step 2 instead.

**Race prediction.**
```
T2 = T1 * (D2 / D1)^1.06          [2nd] Riegel; fine up to the half marathon ([O] Vickers 2016)
```
Example from 5 km in 25:00: 10 km 52:07, half marathon 1:55:00, marathon 3:59:46.
- For the **marathon**, show the Riegel time as "best case". Half of recreational runners finish 10 minutes or more slower (Vickers 2016). **[P]** Show a range from the k = 1.06 result to the k = 1.10 result, and widen it when weekly volume is under 40 km.

**Critical speed (optional second test).**
```
CS = (D2 - D1) / (T2 - T1)        two all-out runs, e.g. 1,200 m and 3,600 m, 30 min apart   [O] Galbraith 2014
```
Use CS as the upper edge of threshold pace. Marathon pace is about 0.85 × CS.

**Heart rate.**
```
HRmax estimate = 208 - 0.7*age                    [M] Tanaka 2001      (standard error about 11 bpm, Nes 2013)
target HR      = HRrest + p*(HRmax - HRrest)      Karvonen 1957
```
Do not publish fixed "zone = % of HRmax" bands as if they mark thresholds. They do not (Iannetta 2020).

**Heat allowance. [P]**
```
slowdown % = 0.35 * (WBGT - 15)   for WBGT above 15 C      built on [O] Mantzios 2022 (0.3-0.4% per degree)
```

### D(iii). Claim sentences

**The app may say (camera running analysis).**
- "This is a coaching estimate from your phone video. It is not a medical or clinical assessment."
- "Step rate from video has been shown to be reliable in research."
- "Side-view angles are estimates. Research on similar camera methods finds errors of about 4 to 8 degrees, so we show a range, not an exact number."
- "Hip and pelvis movement seen from the front or back is hard to measure from one camera. Treat this as a rough guide only."
- "In lab studies, taking 5 to 10% more steps per minute at the same speed lowered the load on the knee and hip."
- "There is no single correct step rate. Elite runners range from about 155 to over 200 steps a minute. We compare you with your own running at this speed."
- "Most runners land on the heel. Research has not shown that one landing style is safer or more efficient."
- "In short lab studies, runners who were asked to run more quietly landed with less impact."
- "A lower bounce and less braking each step went with better running economy in one study of 97 runners."

**The app may say (training and injury).**
- "Most of your running is easy on purpose. Elite runners do about 80% of their training at low intensity."
- "Your long run is capped at 10% more than your longest run in the last 30 days. In a study of 5,200 runners, bigger single-run jumps went with more overuse injuries."
- "New runners get injured more often per hour than experienced runners. Building slowly and repeating a week is normal."
- "A previous injury in the last year is the most consistent risk factor in research, so your plan builds more slowly."
- "Strength training twice a week improved running economy in several studies."
- "Heat slows everyone. On hot days run by effort, not pace."
- "Race predictions are estimates. Marathon predictions from a shorter race are often too fast."
- "If pain changes how you run, or is still there the next day, stop and see a physio or doctor."

**The app must not say.**
- That the plan, the camera check or any cue **prevents**, reduces your risk of, treats, cures or fixes injury or pain.
- That the camera **measures** joint angles accurately, or matches a lab or 3D gait analysis. (No validation study of this app exists. D-013 is open.)
- That a camera finding (hip drop, overstriding, low cadence, heel strike) means the user **will get** or **has** an injury or a named condition. The prospective evidence is sparse and inconsistent (Ceyssens 2019).
- "Your ideal cadence is 180."
- That forefoot or midfoot striking is safer or more efficient, or that the user should switch.
- A 62% lower injury figure for the app's own coaching. That result (Chan 2018) came from a force treadmill with live feedback, in one trial.
- That the 10% rule keeps runners injury-free. A trial found no difference.
- A promised finish time, or a promised result in a set number of weeks.
- That Couch to 5K style plans are "proven". The format has no trial behind it.
- That a heart-rate zone from an age formula is the user's true threshold.
- That fasted or Ramadan training plans are evidence-based. No trial of a plan exists.

---

## E. What could not be verified

1. **Riegel 1981 primary text.** PubMed lists it (PMID 7235349) without an abstract. The exponent values and the 3.5–230 minute range come from Vickers 2016 and Wikipedia.
2. **Vickers 2016 marathon model coefficients.** They are in a supplementary file that could not be opened.
3. **VDOT equations.** Not read in Daniels & Gilbert 1979 (book, not online). Coefficients agree across several calculators and reproduce Daniels' tables (5 km in 25:00 gives VDOT 38).
4. **Daniels' pace bands as % of VDOT** (E 59–74, M 75–84, T 83–88, I 95–100, R 105–110). Written from memory of *Daniels' Running Formula*. Check against the book before shipping.
5. **Cooper formula.** `(d − 504.9) / 44.73` is from Wikipedia, derived from Cooper 1968. The original paper and its correlation were not read.
6. **Karvonen 1957.** No abstract. Formula is as universally reproduced.
7. **Yo-Yo IR1 to VO2max formula.** From a secondary source that attributes it to Bangsbo 2008.
8. **Baker's MAS grids and "Eurofit" prescriptions.** Practitioner journals; full texts not read.
9. **30-15 IFT percentage tables** (for example 15 s/15 s at 95% V_IFT). Not found in a primary source. One soccer study used 95% V_IFT for 15/15.
10. **Buchheit & Laursen "Type 1–5" HIIT targets.** Not in the 2013 abstracts. They come from the later book.
11. **Tennis work-to-rest ratio of 1:2 to 1:5.** Widely quoted. Not confirmed in the Kovacs 2007 or Fernandez 2006 abstracts.
12. **Padel time-motion data.** Nothing found on PubMed.
13. **Boxing work-to-rest inside a round.** Davis 2015 gives activity rates, not a ratio.
14. **Cricket batters.** Petersen 2010 covers batting as a position, but the abstract gives numbers only for fast bowlers and wicketkeepers.
15. **Footstrike or contact-time accuracy at 30 fps.** No study found. The Runmatic and Young 2023 abstracts do not state frame rate.
16. **A MediaPipe/BlazePose running validation beyond one study.** Only Young 2023 was found. No validation of this app's own gait check exists.
17. **Folland 2017 directions.** The abstract names the measures but not the direction of each.
18. **Time to a first continuous 30 minutes.** No trial. Nine weeks is convention.
19. **Marathon long-run cap (30–35 km, or 3 hours).** Convention. No trial found.
20. **Return-to-running after a layoff.** No trial of a rule found.
21. **Double-threshold training.** No controlled trial found. One narrative review.
22. **Strides.** No trial of strides as such was found.
23. **A running plan through Ramadan.** No trial found. Two small performance studies and one meta-analysis only.
24. **Heat rule above WBGT 25 °C.** The linear 0.3–0.4% per degree comes from race data that rarely reach Gulf summer conditions, and from faster runners.
25. **The five coaching frameworks in B7.** Summarised from general knowledge. Not checked against the books.
26. **Sample size in Schücker 2009 and Scherr 2013.** Not shown in the abstract text retrieved.
27. **Racinais 2015 heat consensus.** PMID confirmed (26069301). Content taken from the earlier sport-directory report, not re-read.
28. Most claims rest on **abstracts**. Full text was read only for Vickers 2016 and Relph 2023.

---

## F. References

According to PubMed. Format: PMID · first author, year · DOI link. "no DOI" means PubMed returned none.

**A. Endurance structure**
- 20861519 · Seiler 2010 · https://doi.org/10.1123/ijspp.5.3.276
- 35418513 · Casado 2022 · https://doi.org/10.1123/ijspp.2021-0435
- 24550842 · Stöggl 2014 · https://doi.org/10.3389/fphys.2014.00033
- 29863593 · Rosenblat 2019 · https://doi.org/10.1519/JSC.0000000000002618
- 38717713 · Silva Oliveira 2024 · https://doi.org/10.1007/s40279-024-02034-z
- 39888556 · Rosenblat 2025 · https://doi.org/10.1007/s40279-024-02149-3
- 42171506 · Li 2026 · https://doi.org/10.1519/JSC.0000000000005415
- 23752040 · Muñoz 2014 · https://doi.org/10.1123/ijspp.2012-0350
- 33344993 · Festa 2020 · https://doi.org/10.3389/fspor.2019.00070
- 41765005 · Bonato 2026 · https://doi.org/10.1123/ijspp.2025-0348
- 7235349 · Riegel 1981 · no DOI
- 27570626 · Vickers 2016 · https://doi.org/10.1186/s13102-016-0052-y
- 16095403 · McGehee 2005 · https://doi.org/10.1519/15444.1
- 24622815 · Galbraith 2014 · https://doi.org/10.1123/ijspp.2013-0507
- 32472926 · Smyth 2020 · https://doi.org/10.1249/MSS.0000000000002412
- 15354048 · Persinger 2004 · no DOI
- 25010379 · Reed 2014 · https://doi.org/10.1097/HCO.0000000000000097
- 22615009 · Scherr 2013 · https://doi.org/10.1007/s00421-012-2421-x
- 11153730 · Tanaka 2001 · https://doi.org/10.1016/s0735-1097(00)01054-8
- 17468581 · Gellish 2007 · https://doi.org/10.1097/mss.0b013e31803349c6
- 22376273 · Nes 2013 · https://doi.org/10.1111/j.1600-0838.2012.01445.x
- 13470504 · Karvonen 1957 · no DOI
- 31479001 · Iannetta 2020 · https://doi.org/10.1249/MSS.0000000000002147
- 17414804 · Helgerud 2007 · https://doi.org/10.1249/mss.0b013e3180304570
- 10638376 · Billat 2000 · https://doi.org/10.1007/s004210050029
- 21812820 · Seiler 2013 · https://doi.org/10.1111/j.1600-0838.2011.01351.x
- 23538293 · Barnes 2013 · https://doi.org/10.1123/ijspp.8.6.639
- 36900796 · Casado 2023 · https://doi.org/10.3390/ijerph20053782
- 17940147 · Buist 2008 · https://doi.org/10.1177/0363546507307505
- 25155475 · Nielsen 2014 (JOSPT) · https://doi.org/10.2519/jospt.2014.5164
- 30526231 · Damsted 2019 · https://doi.org/10.2519/jospt.2019.8541
- 36113976 · Toresdahl 2023 · https://doi.org/10.1136/bjsports-2022-105670
- 29895234 · Ramskov 2018 · https://doi.org/10.2519/jospt.2018.8062
- 40623829 · Schuster Brandt Frandsen 2025 · https://doi.org/10.1136/bjsports-2024-109380
- 25951917 · Videbæk 2015 · https://doi.org/10.1007/s40279-015-0333-8
- 25438823 · Kluitenberg 2015 · https://doi.org/10.1111/sms.12346
- 30268637 · Fokkema 2019 · https://doi.org/10.1016/j.jsams.2018.09.001
- 24809248 · Saragiotto 2014 · https://doi.org/10.1007/s40279-014-0194-6
- 19966104 · Buist 2010 · https://doi.org/10.1177/0363546509347985
- 26535228 · Nielsen 2013 · https://doi.org/10.1177/2325967113487316
- 10966148 · Mujika 2000 · https://doi.org/10.2165/00007256-200030020-00002
- 37681822 · Relph 2023 · https://doi.org/10.3390/ijerph20176682
- 25467199 · Hottenrott 2016 · https://doi.org/10.1016/j.jsams.2014.11.010
- 24944852 · Nielsen 2014 (IJSPT) · no DOI · https://pubmed.ncbi.nlm.nih.gov/24944852/
- 30534460 · Bertelsen 2018 · no DOI · https://pubmed.ncbi.nlm.nih.gov/30534460/
- 17762369 · Bosquet 2007 · https://doi.org/10.1249/mss.0b013e31806010e0
- 34651125 · Smyth & Lawlor 2021 · https://doi.org/10.3389/fspor.2021.735220
- 32421886 · Fokkema 2020 · https://doi.org/10.1111/sms.13725
- 31704026 · Doherty 2020 · https://doi.org/10.1016/j.jsams.2019.09.013
- 40913707 · DeJong Lempke 2026 · https://doi.org/10.1007/s40279-025-02304-4
- 26694507 · Balsalobre-Fernández 2016 · https://doi.org/10.1519/JSC.0000000000001316
- 29249083 · Blagrove 2018 · https://doi.org/10.1007/s40279-017-0835-7
- 38165636 · Llanos-Lagos 2024a · https://doi.org/10.1007/s40279-023-01978-y
- 38627351 · Llanos-Lagos 2024b · https://doi.org/10.1007/s40279-024-02018-z
- 22002517 · Wilson 2012 · https://doi.org/10.1519/JSC.0b013e31823a3e2d
- 34757594 · Schumann 2022 · https://doi.org/10.1007/s40279-021-01587-7
- 28917030 · Eddens 2018 · https://doi.org/10.1007/s40279-017-0784-1
- 17473775 · Ely 2007 · https://doi.org/10.1249/mss.0b013e31802d3aba
- 34652333 · Mantzios 2022 · https://doi.org/10.1249/MSS.0000000000002769
- 22649525 · El Helou 2012 · https://doi.org/10.1371/journal.pone.0037407
- 26069301 · Racinais 2015 · https://pubmed.ncbi.nlm.nih.gov/26069301/
- 20519256 · Aziz 2010 · https://doi.org/10.1136/bjsm.2009.070425
- 21857506 · Brisswalter 2011 · https://doi.org/10.1097/JSM.0b013e3182293891
- 31960369 · Abaïdia 2020 · https://doi.org/10.1007/s40279-020-01257-0

**B. Technique and camera**
- 20581720 · Heiderscheit 2011 · https://doi.org/10.1249/MSS.0b013e3181ebedf4
- 25652871 · Willy 2016 · https://doi.org/10.1111/sms.12413
- 31657964 · Bramah 2019 · https://doi.org/10.1177/0363546519879693
- 30543498 · Burns 2019 · https://doi.org/10.1152/japplphysiol.00374.2018
- 29065279 · Chan 2018 · https://doi.org/10.1177/0363546517736277
- 26105016 · Napier 2015 · https://doi.org/10.1136/bjsports-2014-094393
- 31823338 · Anderson 2020 · https://doi.org/10.1007/s40279-019-01238-y
- 30356626 · Hamill & Gruber 2017 · https://doi.org/10.1016/j.jshs.2017.02.004
- 23681915 · Gruber 2013 · https://doi.org/10.1152/japplphysiol.01437.2012
- 22217561 · Daoud 2012 · https://doi.org/10.1249/MSS.0b013e3182465115
- 31028658 · Ceyssens 2019 · https://doi.org/10.1007/s40279-019-01110-z
- 17728030 · Noehren 2007 · https://doi.org/10.1016/j.clinbiomech.2007.07.001
- 23274607 · Noehren 2013 · https://doi.org/10.1249/MSS.0b013e31828249d2
- 35247202 · Willwacher 2022 · https://doi.org/10.1007/s40279-022-01666-3
- 30193080 · Bramah 2018 · https://doi.org/10.1177/0363546518793657
- 28263283 · Folland 2017 · https://doi.org/10.1249/MSS.0000000000001245
- 26816209 · Moore 2016 · https://doi.org/10.1007/s40279-016-0474-4
- 19787539 · Schücker 2009 · https://doi.org/10.1080/02640410903150467
- 31145650 · de Oliveira 2019 · https://doi.org/10.1177/1941738119844795
- 28666810 · Esculier 2018 · https://doi.org/10.1016/j.ptsp.2016.11.003
- 27918692 · Balsalobre-Fernández 2017 · https://doi.org/10.1123/jab.2016-0104
- 36679494 · Young 2023 · https://doi.org/10.3390/s23020696
- 42936283 · Gao 2026 · https://doi.org/10.3389/fbioe.2026.1915559
- 36680411 · Van Hooren 2023 · https://doi.org/10.1111/sms.14319
- 32705424 · Peebles 2021 · https://doi.org/10.1007/s10439-020-02569-y
- 42318929 · Liang 2026 · https://doi.org/10.1080/14763141.2026.2689518
- 41418503 · Verheul 2026 · https://doi.org/10.1016/j.jbiomech.2025.113133
- 37541054 · Leporace 2023 · https://doi.org/10.1016/j.jbiomech.2023.111747
- 32066107 · Neal 2020 · https://doi.org/10.1016/j.ptsp.2020.02.004
- 25883862 · Maykut 2015 · no DOI · https://pubmed.ncbi.nlm.nih.gov/25883862/
- 28642097 · Dingenen 2018 · https://doi.org/10.1016/j.ptsp.2017.02.001
- 36087406 · Hensley 2022 · https://doi.org/10.1016/j.ptsp.2022.08.001
- 27594087 · Phan 2017 · https://doi.org/10.1080/02640414.2016.1227466
- 28683231 · Tate & Milner 2017 · https://doi.org/10.2519/jospt.2017.7275
- 26026858 · Creaby 2016 · https://doi.org/10.1016/j.jsams.2015.05.003

**C. Conditioning**
- 26242778 · Bellenger 2015 · https://doi.org/10.1007/s00421-015-3233-6
- 39018277 · Bennett 2024 · https://doi.org/10.1371/journal.pone.0306062
- 38113901 · Leuschner 2024 · https://doi.org/10.1055/a-2206-5291
- 36304572 · Thron 2022 · https://doi.org/10.3389/fphys.2022.1023257
- 38252665 · Thron 2024 · https://doi.org/10.1371/journal.pone.0296866
- 18550949 · Buchheit 2008 · https://doi.org/10.1519/JSC.0b013e3181635b2e
- 12673156 · Krustrup 2003 · https://doi.org/10.1249/01.MSS.0000058441.94520.32
- 18081366 · Bangsbo 2008 · https://doi.org/10.2165/00007256-200838010-00004
- 15320689 · Dupont 2004 · https://pubmed.ncbi.nlm.nih.gov/15320689/
- 16767613 · Impellizzeri 2006 · https://doi.org/10.1055/s-2005-865839
- 30868441 · Moran 2019 · https://doi.org/10.1007/s40279-019-01086-w
- 21395363 · Hill-Haas 2011 · https://doi.org/10.2165/11539740-000000000-00000
- 25790793 · Taylor 2015 · https://doi.org/10.1007/s40279-015-0324-9
- 37222864 · Thurlow 2023 · https://doi.org/10.1007/s40279-023-01853-w
- 23539308 · Buchheit & Laursen 2013 part I · https://doi.org/10.1007/s40279-013-0029-x
- 23832851 · Buchheit & Laursen 2013 part II · https://doi.org/10.1007/s40279-013-0066-5
- 24129784 · Gist 2014 · https://doi.org/10.1007/s40279-013-0115-0
- 28079707 · Vollaard 2017 · https://doi.org/10.1249/MSS.0000000000001204
- 22124524 · Metcalfe 2012 · https://doi.org/10.1007/s00421-011-2254-z
- 21667772 · Del Vecchio 2011 · https://doi.org/10.2466/05.25.PMS.112.2.639-648
- 24912199 · Davis 2015 · https://doi.org/10.1123/ijspp.2013-0474
- 28081033 · Slimani 2017 · https://doi.org/10.1519/JSC.0000000000001643
- 30431531 · Franchini 2019 · https://doi.org/10.1519/JSC.0000000000002957
- 31904713 · Vasconcelos 2020 · https://doi.org/10.1519/JSC.0000000000003255
- 20013461 · Petersen 2010 · https://doi.org/10.1080/02640410903348665
- 17685699 · Girard 2007 · https://doi.org/10.1519/R-20306.1
- 17326695 · Kovacs 2007 · https://doi.org/10.2165/00007256-200737030-00001
- 16632566 · Fernandez 2006 · https://doi.org/10.1136/bjsm.2005.023168
- 33629972 · Spiering 2021 · https://doi.org/10.1519/JSC.0000000000003964
- 3156841 · Hickson 1985 · https://doi.org/10.1152/jappl.1985.58.2.492

**Web sources**
- NHS Couch to 5K: https://www.nhs.uk/live-well/exercise/get-running-with-couch-to-5k/
- Relph 2023 full text: https://pmc.ncbi.nlm.nih.gov/articles/PMC10487403/
- Riegel formula (secondary): https://en.wikipedia.org/wiki/Peter_Riegel
- Cooper test formula (secondary): https://en.wikipedia.org/wiki/Cooper_test
- Yo-Yo formula (secondary): https://en.wikipedia.org/wiki/Yo-Yo_intermittent_test
- VDOT equations (secondary): https://www.omnicalculator.com/sports/vo2-max-runners
- Baker MAS methods (abstract only): https://ro.ecu.edu.au/ecuworkspost2013/6855
