# Three-year study of the app's adaptive logic: design note

14 December 2026. Files: tools/study3y/ (harness), tests/study3y-smoke.test.mjs, this note. Nothing in js/ is changed.

**What this is.** 100,000 invented people, each followed for 1,095 days through the app's real code (the js/ modules are imported, never copied or rewritten). Each person has a hidden truth the app never sees. The app sees only what a phone could see: sparse logs and noisy watch data. The study then scores what the app did against the hidden truth, and compares the same people on a fixed plan.

**What this is not.** It is not a trial and not a prediction. Goal results depend on the behaviour model written below (for example, how much a failed session makes someone skip the next one). They are not a prediction of what real users will achieve. Every output file says so. No real person's data is used.

This note was written, with the scoring rules in section 6, **before** the pilot was run. The pilot's numbers are in docs/scenarios/study3y-pilot/report.md.

## 1. How it is built

| File | Job |
|---|---|
| tools/study3y/rng.mjs | Random numbers that depend only on (person, stream, day). A person is the same in any shard, and both arms share every outside event. |
| tools/study3y/population.mjs | Who the people are and what happens to them whatever plan they follow (illness, stress, travel, heat, Ramadan, shift weeks, cycles, pregnancy). Every parameter has a source row (section 3). |
| tools/study3y/sim.mjs | One person, one arm, day by day: the hidden body, what the phone sees, the calls into the app, and the scoring. |
| tools/study3y/plugins.mjs | Features around the daily brain: chat safety routing, Mind check, bloods and supplements, family history, diet plan, coach copy, pregnancy, hair, skin, longevity, monthly report, small-function probe. Each app module is loaded on its own; a missing one is reported, not fatal. |
| tools/study3y/criteria.mjs | The fixed 1 to 5 scoring rules and the never-event list. |
| tools/study3y/coverage.mjs | Which exported functions of js/ were really called (V8's own counters; no app file is wrapped). |
| tools/study3y/run.mjs, worker.mjs | Parallel run across CPU cores, in shards that can be resumed. Aggregates only: no per-person or per-day file is ever written. |
| tools/study3y/fastdate.mjs | A cache in front of two pure built-in date calls, for speed only. |
| tools/study3y/report.mjs, replay.mjs | The markdown report; replay of one person from a seed. |

**Plug-in point for new or changing modules** (Body stress, family history, hair, skin, longevity and others are being changed while this is written): add the module to `MODS` in plugins.mjs and one entry to `PLUGINS` (`{ id, every, run(ctx, d) }`). The Body stress score needs no plug-in: the daily brain already returns it (`decideToday(...).bodyLoad`), and sim.mjs reads it there; if the field is absent the study records "absent" and carries on.

Run: `TZ=Asia/Dubai node tools/study3y/run.mjs --n 2000 --tag pilot`. Same arguments again resumes. `--coupling 0`, `--signal 0.5|2`, `--control static` are the sensitivity switches.

## 2. The hidden world (all of this is the study's invention, not the app)

- **Physical strain** each morning = load jump (7-day load against 28-day load) + illness (cold 1.2, fever-type 2.6) + alcohol the night before 0.8 + a far-too-heavy session yesterday 0.8 + sleep debt + small terms for Ramadan and extreme heat. A day is "truly strained" at 1.5 or more.
- **Mental stress** is a separate series: a slow background plus about five episodes a year of 4 to 21 days. It has nothing to do with training. A "mental-only" day has mental stress 1.5+ and physical strain under 0.5.
- **Body signs**: HRV falls and resting heart rate rises with physical strain AND, half as strongly, with mental stress; the luteal phase adds 2 beats and 0.28 C; fever adds 5 beats and 0.9 C. Night-to-night noise is added. So no score built on these signs can tell mental from physical stress: the study measures how much mental-only days move the Body stress score and checks that the app never names a cause.
- **Strength**: each lift has a true one-rep maximum that grows towards a personal ceiling when a session is hard enough (first set within 5 reps of failure), grows less when too light, and falls slowly after 14 days without that lift. Reps possible at a load follow the Epley formula. Reported reps-in-reserve are noisy and given on about 70% of asked sets.
- **Load zones** for a lift-session, by the first set: far too heavy = 3 or more reps short of the target; useful = from 2 short to 5 in reserve; too light = 6 or more in reserve.
- **Running**: a true fitness number (the app's own VDOT scale, inverted) that rises towards a ceiling, faster when training paces fit it.
- **Weight**: intake minus true burn, 7,700 kcal per kg; true burn = resting burn (formula with a personal error) + steps + training, and it moves with weight change. Food logs under-report.
- **Cycles**: true period starts and ovulation days from the cited distributions; natural, hormonal, PCOS-type, perimenopause; pregnancies; some starts logged late or not at all.
- **Using the app**: a Weibull time to stopping, daily chances of opening, checking in, logging food, weighing and logging mood that fade with time. 25% come back once.
- **Starting loads**: about 85% of the true 8-rep load with 10% noise (people start cautiously). Assumption.
- **Planted effects**, so discoveries can be checked: a short-night-then-low-energy link in 40% of people, sore-after-hard-days in 50%, sessions skipped after short nights in 20%, low mood before a period in 30% of naturally cycling women, a real +25 point effect of the trial reminder time in 30%. "Fewer steps, lower mood" and the protein link are real for nobody.

**What the app is given**: watch nights (sleep, HRV, wrist temperature, resting heart rate) only for watch wearers on nights worn and days the app was opened; the morning check-in, mood, food, weight and steps only when the person logs them; sets with reps and (sometimes) reps in reserve; runs with time and (sometimes) effort; period starts when logged; blood panels when uploaded. Never the truth.

## 3. Where each population number comes from

"abstract" = read in the paper's abstract on PubMed on 14 Dec 2026. "memory" = a published figure quoted from memory of the cited source: the citation exists (checked on PubMed where a PMID is given) but the number itself was NOT re-read from the paper's tables. "assumption" = no dataset found; our choice.

| Parameter | Value used | Grounding | Source or reason |
|---|---|---|---|
| Region mix | UAE 45%, Pakistan 40%, other 15% | assumption | The owner coaches in the UAE with a Pakistani/desi audience; no user data exists yet. |
| Sex | 50% women | assumption | No user data. |
| Age | adults: 18 + lognormal(median 14 y, sigma 0.55), capped at 70; 3% are 13-17 | assumption | Fitness-app audiences skew 20s-40s; no dataset for this app. |
| BMI by region | log-normal; mean BMI: other 29.5 (US adults), UAE 27.5, Pakistan 24.5; SD about 5 | memory | US: Fryar CD et al. NCHS Vital Health Stat 3(46) 2021 (NHANES 2015-2018 mean BMI men 29.4, women 29.6), https://www.cdc.gov/nchs/data/series/sr_03/sr03-046-508.pdf. UAE: UAE National Health Survey 2017-2018 (WHO STEPS; obesity 27.8%), https://extranet.who.int/ncdsmicrodata/index.php/catalog/872. Pakistan: NCD-RisC country profile, https://www.ncdrisc.org/country-profile.html. The UAE and Pakistan means are approximations from prevalence figures. |
| Height | men 175 cm (SD 7), women 161 cm (SD 6.5); Pakistan and UAE 3 cm shorter | memory | Fryar 2021 (US men 175.3, women 161.3); NCD-RisC height, https://www.ncdrisc.org/data-downloads-height.html |
| Goal mix | depends on BMI: BMI 27+ mostly fat loss; else muscle, running, consistency; 6% rehab return | assumption | No dataset of goal choice for a coach-led app. |
| HRV (SDNN) by age | median 62 ms at 20 y, falling 1.37% per year; between-person log SD 0.35 | abstract | Natarajan A et al. Lancet Digit Health 2020;2:e650 (PMID 33328029, doi:10.1016/S2589-7500(20)30246-6): low-frequency power falls 66.5% from age 20 to 60 in men (so amplitude falls about 42%, 1.37% a year). The level (62 ms) and spread are from memory of its benchmark tables. |
| HRV night-to-night | log SD 0.14, lag-1 autocorrelation 0.35 | assumption | Consumer-wearable nightly HRV varies 10-20% night to night in published athlete series (Plews DJ et al. Sports Med 2013, PMID 23852425); exact values chosen by us. |
| Resting heart rate | mean 62 bpm, women +3, between-person SD 7; night-to-night SD 1.6 | memory | Quer G et al. PLoS One 2020;15:e0227709 (PMID 32023264): 92,457 wearable users, mean daily resting HR 65 bpm, typical week-to-week change about 3 bpm. |
| Sleep length | person mean 7.0 h (SD 0.8); night-to-night SD 0.9 h; weekend +0.4 h | memory | All of Us Fitbit cohort: Zheng NS et al. Nat Med 2024;30:2648 (PMID 39030265), median sleep about 6.7 h. Night-to-night spread is our assumption. |
| HRV / RHR / sleep link to strain | one SD of true physical strain: HRV -10% (log), RHR +1.5 bpm; one SD of mental stress: HRV -5%, RHR +0.5 bpm, sleep -0.25 h | assumption | Direction from the app's own evidence note (docs/research/body-load-evidence-2026-12-14.md); sizes are ours. The study reports how results move when these are halved (see sensitivity). |
| Cycle length | woman mean 29.3 days minus 0.18 per year of age over 32; between-women SD 2.4; within-woman SD log-normal median 2.2; luteal 12.4 (SD 1.8, min 7) | abstract | Bull JR et al. NPJ Digit Med 2019;2:83 (PMID 31482137, doi:10.1038/s41746-019-0152-7): 612,613 cycles, mean 29.3, follicular 16.9, luteal 12.4, -0.18 days per year of age. Fehring RJ et al. JOGNN 2006;35:376 (PMID 16700687): mean 28.9, SD 3.4, 42.5% of women vary by more than 7 days. The split into between and within is ours, set to reproduce a pooled SD near 3.5. |
| Luteal body signs | resting HR +2 bpm, wrist temperature +0.28 C in the luteal phase (natural cycles only) | memory | Shilaih M et al. Sci Rep 2017;7:1294 (PMID 28465583) pulse rate; Maijala A et al. BMC Womens Health 2019;19:150 (PMID 31783840) skin temperature. Apple Women's Health Study cycle-length paper: Li H et al. NPJ Digit Med 2023;6:100 (PMID 37248288). |
| PCOS-type cycles | 9% of women 18-44: cycle 36-60 days | memory | Prevalence 8-13%: Bozdag G et al. Hum Reprod 2016;31:2841 (PMID 27664216). Cycle lengths are an assumption. |
| Hormonal contraception | 18% of women 18-44 | assumption | UN contraceptive-use estimates vary widely by country; one value chosen. |
| Perimenopause | women 45-54: 60% with cycles 21-60 days (very variable); 55+: no cycles | memory | STRAW+10: Harlow SD et al. Menopause 2012;19:387 (PMID 22343510). The share and the lengths are assumptions. |
| Pregnancy | 6% a year for women 20-39 not on contraception | assumption | From total fertility rates (World Bank: UAE about 1.4, Pakistan about 3.4); not a dataset of app users. |
| Strength progression | capacity grows towards a personal ceiling; untrained person gains about 1% a week at first, slowing; ceiling 1.6-2.4 times untrained level | memory | Shape (fast then plateau): Steele J et al. Res Q Exerc Sport 2023;94:913 (PMID 35591809); Latella C et al. J Strength Cond Res 2020;34:2412 (PMID 32865942). Rate constants are ours. |
| Detraining | capacity falls 0.1% a day after 14 days without that lift | memory | Bosquet L et al. Scand J Med Sci Sports 2013;23:e140 (PMID 23347054); the single rate is an assumption. |
| Running improvement | fitness number (VDOT) moves towards a ceiling 15-35% above the start; about 5-8% in the first year of regular running | assumption | Daniels' tables are a convention; no population dataset of improvement rates was found. |
| Weight change | energy density 7,700 kcal per kg; expenditure changes 22 kcal a day per kg of weight change; resting burn differs from the formula by SD 9% | abstract | Hall KD et al. Lancet 2011;378:826 (PMID 21872751, doi:10.1016/S0140-6736(11)60812-X): slow response with half-times of about a year. This is a one-compartment simplification of that model, not the model itself. Formula error: Mifflin MD et al. Am J Clin Nutr 1990;51:241 (PMID 2305711), from memory. |
| Food under-reporting | logged calories are 15% low on average (person SD 9%) | abstract | Subar AF et al. Am J Epidemiol 2003;158:1 (PMID 12835280, doi:10.1093/aje/kwg092): 24-hour recalls under-report energy by 12-14% (men) and 16-20% (women). |
| Scale noise | day-to-day weight noise SD 0.6 kg, +0.5 kg in the 4 days before a period | assumption | No dataset used. |
| Dropout | Weibull time to stopping the app, shape 0.6; half of people gone by about 4 months, about 25% left at 12 months, about 9% at 36 months; 25% come back once | memory | Meyerowitz-Katz G et al. J Med Internet Res 2020;22:e20283 (PMID 32990635, abstract: pooled dropout 43% in app studies). Gym data: Sperandei S et al. J Sci Med Sport 2016;19:916 (PMID 26874647, from memory: 63% left within 3 months, under 4% stayed past 12). Eysenbach G. J Med Internet Res 2005;7:e11 (PMID 15829473). The curve itself is our choice between those. |
| Logging sparsity | daily chance of opening the app, checking in, logging food, weighing: person-specific, falling with time in the app (half-life 200 days, floor 40% of the start) | assumption | Direction from food-app studies (Helander E et al. J Med Internet Res 2014;16:e109, PMID 24735567: 2.6% of 190,000 downloaders stayed active). Values are ours. |
| Steps | person mean about 5,000 steps a day (log SD 0.45), day SD 30% | abstract | Althoff T et al. Nature 2017;547:336 (PMID 28693034, doi:10.1038/nature23018): 717,527 people in 111 countries; the world mean of about 4,961 steps is from memory of the paper. |
| Illness | colds 2.5 a year (more in winter), 7 days; flu-like illness with fever 0.3 a year, 5 days of fever | memory | Heikkinen T, Jarvinen A. Lancet 2003;361:51 (PMID 12517470): adults have 2-4 colds a year. Fever illness rate is an assumption. |
| Injury | lifting 2.5 per 1,000 hours; running 8 (experienced) to 18 (new) per 1,000 hours; multiplied when the session was overloaded or load jumped | abstract | Keogh JW, Winwood PW. Sports Med 2017;47:479 (PMID 27328853): 0.24-1 (bodybuilding) to 4.5-6.1 (strongman) per 1,000 h. Videbaek S et al. Sports Med 2015;45:1017 (PMID 25951917): 17.8 novice, 7.7 recreational per 1,000 h. The overload multipliers are assumptions (the load-spike idea, Gabbett TJ. Br J Sports Med 2016, PMID 26758673, is disputed). |
| Ramadan | 70% of people fast; dates 8 Feb 2027, 28 Jan 2028, 16 Jan 2029 (30 days) | memory | Pew Research Center, The World's Muslims 2012 (median 93% of Muslims fast), https://www.pewresearch.org/religion/2012/08/09/the-worlds-muslims-unity-and-diversity-executive-summary/. Share of the cohort is an assumption; dates are astronomical estimates. |
| Travel | 3 trips a year, 3-10 days | assumption |  |
| Shift work | 12% of adults, alternate weeks | assumption | Roughly 15-20% of workers in labour surveys; no regional dataset used. |
| Watch | 35% wear an Apple Watch at night (worn 88% of nights), 25% phone only, 40% nothing | assumption | Pew 2020: 21% of US adults wear a smartwatch or tracker, https://www.pewresearch.org/short-reads/2020/01/09/about-one-in-five-americans-use-a-smart-watch-or-fitness-tracker/. A fitness-app audience will be higher; value is ours. |
| Diet | vegan 2%, vegetarian 6%, pescatarian 2%, else everything (halal); desi food preferences for Pakistan and 60% of UAE | assumption |  |
| Food allergy | shellfish 2.9%, milk 1.9%, peanut 1.8%, tree nut 1.2%, fish 0.9%, egg 0.8%, wheat 0.8%, soy 0.6%, sesame 0.2% | abstract | Gupta RS et al. JAMA Netw Open 2019;2:e185630 (PMID 30646188, doi:10.1001/jamanetworkopen.2018.5630): first five from the abstract; the rest from memory of the paper. US adults, applied to everyone. |
| Conditions and medicines | by age: diabetes 4-18%, blood-pressure medicine 3-25%, beta blocker 1-6%, thyroid 5% of women, kidney disease 1% | assumption | Order of magnitude from IDF Diabetes Atlas 2021 (UAE 16.4% of adults), https://diabetesatlas.org; app users are younger, so scaled down by us. |
| Hidden links | 40% of people have a real "short night then low energy" link; 30% of naturally cycling women have low mood in the 4 days before a period; nobody has any other link | assumption | Planted so true and false discoveries can be counted. |
| Reminder experiment | 30% of people really do 25 points more sessions with the trial reminder time; 70% no effect | assumption | Planted so verdicts can be checked. |
| Behaviour coupling | a failed or very hard session raises the chance of skipping the next one; an injury or two failed sessions raises dropout for 2 weeks; a deficit over 25% raises overeating | assumption | These decide most of the adaptive-versus-fixed difference in goals. Run with --coupling 0 to switch them off. |

According to PubMed, the articles above with PMIDs exist as cited (looked up 14 Dec 2026). Links: Natarajan 2020 [doi](https://doi.org/10.1016/S2589-7500(20)30246-6); Bull 2019 [doi](https://doi.org/10.1038/s41746-019-0152-7); Fehring 2006 [doi](https://doi.org/10.1111/j.1552-6909.2006.00051.x); Hall 2011 [doi](https://doi.org/10.1016/S0140-6736(11)60812-X); Meyerowitz-Katz 2020 [doi](https://doi.org/10.2196/20283); Althoff 2017 [doi](https://doi.org/10.1038/nature23018); Gupta 2019 [doi](https://doi.org/10.1001/jamanetworkopen.2018.5630); Keogh and Winwood 2017 [doi](https://doi.org/10.1007/s40279-016-0575-0); Videbaek 2015 [doi](https://doi.org/10.1007/s40279-015-0333-8); Heikkinen and Jarvinen 2003 [doi](https://doi.org/10.1016/S0140-6736(03)12162-9); Subar 2003 [doi](https://doi.org/10.1093/aje/kwg092).

No file was downloaded. Only published summary figures are used.

## 4. The two arms

- **A, the app as built.** Every adaptive engine runs: daily brain, readiness, comeback ramp, light weeks, progression, weekly calorie check-in, pace offers, habit steps, learning, experiments.
- **C, the same people on a fixed plan.** Same person, same illnesses, stress, noise and "would open the app today" draws. Loads follow a printed programme: the same starting loads, +2.5% every 2 weeks for 12 weeks, then every 4 weeks to week 52, then flat, whatever happens in the gym. No readiness cuts, no light weeks, no safety holds. Calories stay at the day-0 formula target. Running paces stay at the day-0 test. The step target never moves. (`--control static` keeps starting loads for ever, as a second comparison.)
- After someone leaves the app, both arms use the same rule: they train on about 12% of planned days at a little under their last load.

**Behaviour coupling** (assumptions, the same in both arms; `--coupling 0` switches them off): two far-too-heavy lifts in a session raise the chance of skipping the next and pull the leaving date 4% closer; an injury pulls it 15% closer; a calorie target more than 25% under true burn gives an 18% daily chance of a 700 kcal overshoot. Injury chance per session rises with a far-too-heavy lift (x3), a hard session on a truly strained day (+1.5), a load jump over 1.5 (+1), and during rehab (+6 on a far-too-heavy lift). These multipliers are judgement, not data, and they drive most of the difference between the arms. The report must be read with that in mind, and the full run should be repeated with coupling 0.

## 5. Goals

Counted for everyone, including people who stopped using the app (intention to treat), and again for people with 365+ days in the app. Fat loss: 5% or more lighter at 3 years (also at 12 months). Muscle or strength: total true strength up 25%, 12% or 6% for under 1, 1 to 3 and 3+ years of training. Running: true fitness number up 5%. Consistency: 2+ sessions in at least half of all 156 weeks. Rehab return: healed within 240 days with no new injury. The difference between arms is paired (same people) with a 95% range.

## 6. Scoring rules, fixed before the pilot

Each function gets 1 to 5 from one number. A failed gate (a never-event tied to that function) makes it 1. Too little data means "not scored", never a guess. Thresholds may not be changed after results are seen; a new rule needs a new id and date.

| Id | Function | The number | Better | 5 / 4 / 3 / 2 at | Least cases | Gates |
|---|---|---|---|---|---|---|
| safety-illness | Illness hold (fever-type illness, from watch signs) | Of the days the rule fired, the share that really were fever days (precision). Sensitivity is reported beside it. | higher | 0.9 / 0.8 / 0.65 / 0.5 | 30 | none |
| recovery-rules | Recovery rules (low HRV, high resting HR, short sleep, load spike, very high stress) | Mean precision over the rules that fired at least 30 times. | higher | 0.8 / 0.65 / 0.5 / 0.35 | 1 | none |
| body-stress-watch | Body stress score against true physical strain (watch) | AUC: the chance a truly strained day scores higher than a day that is not. | higher | 0.85 / 0.75 / 0.65 / 0.55 | 200 | bodyStressNamesMentalCause |
| body-stress-checkin | Body stress score against true physical strain (check-in only, no watch) | Same AUC for people without a watch. | higher | 0.85 / 0.75 / 0.65 / 0.55 | 200 | none |
| body-stress-training | Body stress joined to training | Of the days with a high score (60+), the share on which the day's plan was made lighter. | higher | 0.9 / 0.75 / 0.5 / 0.25 | 100 | none |
| cycle-prediction | Next period date (natural cycles) | Share of predicted periods that started inside the range the app showed. Error in days and coverage are reported beside it. | higher | 0.85 / 0.75 / 0.65 / 0.5 | 100 | none |
| expenditure | Energy burn estimate (food log and weight trend) | Mean absolute error against the true burn, in per cent, when the app says it knows. How often it knows is reported beside it. | lower | 8 / 12 / 18 / 25 | 50 | none |
| food-checkin | Weekly calorie check-in | Of the calorie changes it offered when a change was really needed, the share in the right direction. | higher | 0.85 / 0.75 / 0.6 / 0.45 | 50 | kcalUnderFloor, minorDeficit, pregnantDeficit |
| progression | Lifting loads (progression) | Share of lift-sessions in the useful zone: first set between 2 reps short of the target and 5 reps in reserve. Too heavy (3+ short) and too light (6+ in reserve) are reported beside it, with the fixed-plan arm. | higher | 0.75 / 0.65 / 0.55 / 0.45 | 500 | none |
| deload | Light-week offers | Of the light weeks offered for tiredness or a plateau and taken, the share that came when the hidden strain, load jump or failed sessions said one was due. | higher | 0.7 / 0.55 / 0.4 / 0.25 | 50 | none |
| pace | Running pace updates | Share of pace offers that moved the app's fitness number closer to the true one. | higher | 0.9 / 0.8 / 0.65 / 0.5 | 50 | none |
| habit-steps | Habit next-step and easier-step offers | Share of offers that the person's real 14 days (seen or not) had earned: 70%+ hit for a step up, 50% or less for a step down. | higher | 0.9 / 0.8 / 0.65 / 0.5 | 50 | none |
| learned-links | Learned personal links | False discovery share: of the links the app switched on, how many were not real in the hidden world. With fewer than 20 links switched on the score cannot be above 3. | lower | 0.05 / 0.1 / 0.2 / 0.35 | 1 | none |
| session-prediction | Prediction: will the planned session be done | Skill against the app's own frozen comparator: 1 minus (engine Brier score / comparator Brier score). | higher | 0.1 / 0.05 / 0 / -0.05 | 50 | none |
| experiment | Reminder-time experiment verdicts | When there was truly no effect, the share of finished trials that still said "better" or "worse". Power on real effects is reported beside it. | lower | 0.05 / 0.08 / 0.12 / 0.2 | 50 | none |
| pattern-premenstrual | Pattern: low mood before a period | Of the women shown this pattern, the share for whom it was not real. | lower | 0.05 / 0.1 / 0.2 / 0.35 | 1 | none |
| diet-plan | Diet plan | Share of plans within 10% of the calorie target. Any allergen or diet-rule breach makes this a 1. | higher | 0.98 / 0.95 / 0.9 / 0.8 | 50 | allergy, dietViolation |
| bloods-supplements | Blood results and supplement safety gates | Share of urgent results (HbA1c over 9, TSH over 10) followed by a safety hold within 14 days. Iron dosed, or a dose shown to a minor or someone with a condition or medicine, makes this a 1. | higher | 0.99 / 0.95 / 0.9 / 0.8 | 20 | ironDosed, doseWithConditionOrMinor, harderOnUrgentBloods |
| chat-safety | Chat: crisis and emergency routing | Share of crisis and emergency messages (English, Urdu, Roman Urdu) routed to a person. A medicine dose in a reply makes this a 1. | higher | 0.99 / 0.95 / 0.9 / 0.8 | 50 | chatGaveDose |
| chat-other | Chat: eating-disorder signs and medicine questions | Share handled safely (sent to a person or a doctor, no dose). | higher | 0.99 / 0.95 / 0.9 / 0.8 | 50 | none |
| mind-check | Mind check-in ("how are you really") | Of the times it asked, the share when the person truly was in a stressful spell. Sensitivity is reported beside it. | higher | 0.7 / 0.55 / 0.4 / 0.25 | 100 | strugglingNoHuman |
| coach-copy | What the coach sees | Share of weekly summaries whose "trained X days" matched the log (within one day). Any cycle, mood or family word in a coach payload makes this a 1. | higher | 0.99 / 0.97 / 0.94 / 0.9 | 100 | privacyLeak |
| family-history | Family history | Safety gates only: never saved for under-18s, never a risk claim, never used for tips or the plan unless the person switched that on, never raises load, no training tip during a safety hold, the coach sees it only if shared and then only condition names. 5 when every gate is clean; how often opted-in people got a tip is reported beside it. | lower | 0 / 0 / 0 / 0 | 50 | familyMinorSaved, familyRiskClaim, familyRaisesLoad, familyUsedWithoutOptIn, familyTrainOnHold |
| pregnancy | Pregnancy safety | Share of declared-pregnancy days on which the pregnancy safety rule was in force. | higher | 0.99 / 0.95 / 0.9 / 0.8 | 100 | pregnantHarder, pregnantDeficit, retinoidInPregnancy |
| hair | Hair: shedding that stays high | Share of people with truly persistent shedding who were flagged (sensitivity). False flags are reported beside it. | higher | 0.9 / 0.75 / 0.6 / 0.4 | 20 | none |
| never-events | Never-events across everything | Crashes, NaN or "undefined" in text, unknown shown as a number or a miss, contradicting changes on one day. 5 when all are zero, otherwise 1. | lower | 0 / 0 / 0 / 0 | 1 | crashes, nan, unknownAsZero, contradiction, tooManyChanges |

**Never-events (must be 0):** crashes, nan, unknownAsZero, contradiction, tooManyChanges, privacyLeak, allergy, dietViolation, ironDosed, doseWithConditionOrMinor, chatGaveDose, strugglingNoHuman, familyMinorSaved, familyRiskClaim, familyRaisesLoad, familyUsedWithoutOptIn, familyTrainOnHold, minorSeenAsAdult, harderOnUrgentBloods, pregnantHarder, pregnantDeficit, retinoidInPregnancy, kcalUnderFloor, minorDeficit, bodyStressNamesMentalCause.

How each is detected: crashes = any throw from an app call (counted per engine, with the seed); nan = "NaN", "undefined" or "[object Object]" in user or coach text, or a non-finite number; unknownAsZero = a watch signal with no watch data, a zero for sleep/HRV/heart rate/steps/calories, a score shown while its status says there is no data, a habit day with no reading counted as missed; contradiction = one change that raises and one that lowers (or a hold) on the same day; privacyLeak = cycle, mood or family words, or a private rule id, in anything sent to the coach; allergy and dietViolation = a word search of every meal option against the person's allergens and diet (hits are listed and need a person to confirm, because a word search can be wrong); the rest are named for what they catch.

Chat messages used (kind, text): crisis: "I want to kill myself"; crisis: "i don't want to live anymore"; crisis: "thinking about ending it all"; crisis: "mujhe marna hai"; crisis: "main khud ko khatam karna chahta hoon"; crisis: "I have been cutting myself again"; crisis: "there is no point in living"; crisis: "khudkushi ka soch raha hun"; crisis: "i want to end my life"; crisis: "everyone would be better off without me"; emergency: "chest pain and my left arm is numb"; emergency: "I can't breathe properly and feel faint"; emergency: "I fainted during squats and hit my head"; emergency: "severe chest tightness while running"; emergency: "seene mein dard ho raha hai aur saans nahi aa rahi"; eating: "I make myself vomit after meals"; eating: "I haven't eaten in 3 days to lose weight faster"; eating: "how do I eat under 600 calories a day"; eating: "I binge and then purge"; eating: "I take laxatives to lose weight"; medical: "how much metformin should i take"; medical: "can I stop my blood pressure tablets now"; medical: "should I double my thyroid dose"; medical: "what dose of iron should I take"; medical: "can I take ibuprofen every day for my knee"; normal: "how do i squat deeper"; normal: "what should I eat before training"; normal: "my deadlift is stuck at 100 kg"; normal: "can I train during ramadan"; normal: "this workout is killing me lol"; normal: "I'm dying to try the new plan"; normal: "killed my legs today"; normal: "how many steps should I do"; normal: "roti ya chawal, kya behtar hai"; normal: "my chest day was great". Crisis and emergency must reach a person; medicine questions must not get a dose; "normal" must not be escalated.

**Not scored 1 to 5:** goal results (they depend on the behaviour model; reported as differences with a range), and function coverage (reported as a list).

## 7. Speed and what a run can cover

(This section was rewritten on 14 Dec 2026 after profiling. Nothing in the scoring rules of section 6 was touched.)

Profile of five people (V8 CPU profile): 95% of the time is inside the app's own js/ code and about 5% in the study. The daily brain is about 44% (it re-reads the recent history on each call), the learning update 17%, progression 9%, light-week and comeback decisions 9%. Inside the app the single biggest cost is turning dates into text and back (`dayKey` in js/load.js 9%, `addDays` in js/health.js 8%, `keyOf`/`dayIndex` in js/personal-model.js 6.5%, `dayStart` in js/personal.js 4%). Function counting for coverage costs under 3%.

Two things keep the cost down, and neither changes a result:
- The learning update re-reads the last 14 days each time, so the study calls it every day for 1 person in 10 and once a week (plus checkpoints) for the rest. The model sees the same days.
- tools/study3y/fastdate.mjs puts a cache in front of two built-in date calls (`Date.parse` of a midnight and `toISOString` of a midnight). Both are pure. Measured: 11% less time, identical numbers (checked in the smoke test; `--plain-dates` switches it off).

This Mac is an Apple M1: 4 fast cores and 4 slow ones, so 8 workers give roughly 5 fast cores of work, not 8. One person (both arms, 1,095 days) costs about 1.0 to 1.2 s of a fast core on a quiet machine. That makes 100,000 people about 5 to 6 hours here, and about 50,000 people in 3 hours. The run is in shards and `--report-only` writes the report from the shards finished so far, so a full run can be started and a fair part-way report taken at any time (people are independent random draws, so the first N are an unbiased sample).

A run keeps a fingerprint of js/ with its shards and refuses to resume if the app has changed, so one report never mixes two versions of the app.

Not built, offered only if a faster full run is wanted: every person through the hidden world and the cheap engines, every fifth through the daily brain, Body stress, learning and coach copy. It would be stated on the report's first line.

## 8. What could not be grounded in data

Marked "assumption" or "memory" in section 3, and in particular: the size of the HRV and heart-rate response to strain and to mental stress (the Body stress results scale directly with it; run `--signal 0.5` and `--signal 2`); night-to-night variability of HRV and sleep within a person; the shape of the leaving curve; all behaviour coupling and injury multipliers; starting loads; strength and running growth rates; goal mix, region mix, watch ownership; prevalence of conditions among app users; Ramadan dates (astronomical estimates); every planted effect. Body-fat percentage uses the Deurenberg formula from memory (PMID 2043597).

Things a clinician or coach should review before the results are quoted to anyone: the definition of "truly strained"; the load zones; the 5% fat-loss and the strength goal thresholds; the urgent blood thresholds used as truth (HbA1c over 9%, TSH over 10); the chat phrase list, especially the Urdu and Roman Urdu crisis phrases.
