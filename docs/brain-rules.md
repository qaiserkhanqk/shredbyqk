# The daily brain: rules, thresholds and sources

Code: `js/brain-signals.js` (signals), `js/brain-rules.js` (rule table), `js/brain-today.js` (decideToday),
`js/brain-patterns.js` (Your patterns), `js/brain-report.js` (monthly report), `js/brain-today-ui.js` (screens),
`js/brain-checkin.js` (check-in extras), `js/coach-brain.js` (coach). Tests: `tests/daybrain.test.mjs`,
`tests/daybrain-report.test.mjs`, `tests/daybrain-ui.cjs`.

(`js/brain.js` and `S.brain` already belong to Brain games, so this feature uses the `brain-*` file names and `S.dayBrain`.)

**Every rule and threshold below is marked [J] needs QK sign-off.** Nothing here has been clinically reviewed.

## How a day is decided

1. Signals are gathered. Each has a value, the person's own 28-day normal (where one makes sense, and only once
   there are 14 days of wearable data or 7 check-ins), the deviation, a freshness date and a source. A missing
   signal is absent. Nothing is guessed.
2. Rules fire in a fixed priority order. A higher tier always wins the same setting.

   | Tier | Covers |
   |---|---|
   | 1 Safety | illness, doctor flags, urgent bloods, pregnancy, low energy availability, extreme heat |
   | 1.5 Rehab | an active rehab programme; overrides everything except safety |
   | 2 Recovery | HRV, sleep, soreness, load, mood and stress, return after illness, travel, Ramadan, heat |
   | 3 Bloods | bands from the bloods module, never redefined here |
   | 4 Cycle | natural cycles only, with enough evidence |
   | 5 Weekly trend | progress, deload, protein, portions |
   | 6 Low priority | skin, hair, habits, Mind suggestions, DNA: cards only, never a plan change |

3. Caps [J]:
   - at most 2 plan changes a day;
   - no flip-flopping a setting within 3 days (safety may);
   - never raise intensity or volume on a day any safety or recovery rule fired;
   - the coach's lock or override wins over everything;
   - at most 3 cards a day in all. Low-priority cards don't count toward the 2 changes.
4. Each change has a one-line reason with the real numbers, the rule id and an Undo.
5. The change goes through the existing plan path (`todayAdjust()` → `personal.combine`).
6. Everything runs on the phone. There are no AI or third-party calls, so under-18s get the same, on-device only.

## Signals [J]

| Signal | Source | Normal |
|---|---|---|
| Sleep | check-in hours, else Health main sleep | 28 nights |
| HRV | Health, ln scale; SDNN and RMSSD never mixed | 28 nights |
| Resting HR | Health | 28 days |
| Wrist temperature | Health `nightly.skin_temp`, or passed in by the cycle screen | 28 nights |
| Soreness, tiredness, stress, sleep quality | Hooper morning check-in, 1–7 | 28 days of check-ins |
| Acute:chronic load | `js/load.js` loadSpike | — |
| Calories, protein hit-rate | food log, ≥4 complete days in 7 | vs target |
| Energy availability | (intake − exercise) / fat-free mass, when body fat is known; else intake − exercise vs BMR | — |
| Adherence, stall, RPE, weak links | training log and camera | — |
| Mood, irritability, cravings, cramps, feeling ill, breakouts | mood check-in and extras | — |
| Wake-time spread, wake shift | Health nights | — |
| Skin routine, breakouts | skin routine and check-in | — |
| Comb counts | hair module | first 3 counts |
| Bloods | `getBloodsSignals()` | — |
| Cycle | `getCycleSignals()` | — |
| DNA | `getDnaSignals()` | — |

**Exercise energy.** Watch burns are used when they exist. Otherwise it is 6 kcal per training minute [J].

**Data freshness [J].**
- Wearable data with no sync for 2+ days is not used.
- Bloods over 183 days old are shown but never change the plan.
- Both are listed on the explain screen.

## Rules [J]

All thresholds in this section are [J] needs QK sign-off.

### 1 Safety

- **safety.illness.**
  - Fires when wrist temperature is ≥ +0.5 °C over normal AND resting HR is ≥ +5 bpm AND ≥ 2 SD over normal.
  - Sets a recovery day.
  - Temperature alone or HR alone never fires it.
  - Source: Mishra et al. 2020, *Nat Biomed Eng* (wearables before symptoms); `js/health.js` uses the same 5 bpm / 2 SD.
- **safety.ill-checkin.** "Feeling ill" in the check-in. Sets a recovery day.
- **safety.urgent-bloods.** Any marker the bloods module bands `urgent`. Sets a recovery day and shows "see a doctor soon".
- **safety.doctor-flag.** A bloods doctor flag. No hard intervals.
- **safety.pregnancy.** Pregnancy, from the cycle status or the profile. Blocks any increase.
- **safety.low-energy.**
  - Fires when energy availability is < 30 kcal/kg FFM, or intake left after training is below resting burn.
  - Needs ≥4 logged days.
  - [J] (2026-12-10, sim100 B2) Never fires when the person ate at least 95% of the app's own calorie target. The
    target itself, when a body-fat figure is known, never plans less than 30 kcal/kg FFM left after a training day
    (`js/nutrition.js` eaFloorKcal: 30 × weight × (1 − body fat) + one session at 4 kcal/kg), and never above
    maintenance. Without a body-fat figure there is no floor in the target: the 95% check covers it. Test: the
    85 kg woman with 22% body fat in `tests/simfix.test.mjs`.
  - Sets "eat enough" and one set fewer.
  - Source: IOC consensus on REDs 2023 (Mountjoy et al., *BJSM*); Loucks & Thuma 2003.
- **safety.extreme-heat.**
  - Fires when the person marks an outdoor session "very hot", or a weather source says ≥ 40 °C.
  - Sets a lighter session, indoors or early, plus fluids.
  - Never pushes intensity.
  - Source: IOC heat consensus (Racinais et al. 2015), already used in `js/hydration.js`.

### 1.5 Rehab

- **rehab.protect.** An active rehab programme blocks any increase. Its own restrictions (exercise exclusions in
  `js/rehab.js` and the weak-links area check) keep working, and the brain never adds load.

### 2 Recovery, mood and stress

- **recovery.hrv-and-sleep.** HRV z < −1 and sleep < 6 h. Lighter, one set fewer. Source: Plews et al. 2013; Kiviniemi 2007.
- **recovery.hrv-low.** HRV z < −1. Lighter.
- **recovery.rhr-high.** Resting HR ≥ +5 bpm and ≥ 2 SD. Lighter.
- **recovery.early-signal.** (2027-01-01, on by QK) Two of three night signs off the member's own normal two nights running. An offer only: no setting changes, nothing is held, private from the coach. Limits [J], unsigned: `docs/clinical-review/early-signal.md`.
- **recovery.very-short-sleep.** Sleep < 5 h. Lighter, earlier bed.
- **recovery.short-sleep.** Sleep < 6 h. Earlier bed. Source: Fullagar et al. 2015.
- **recovery.soreness.** Soreness ≥ 6 of 7. One set fewer. Source: Hooper 1995.
- **recovery.load-spike.** Acute:chronic > 1.5. One set fewer. Source: Gabbett 2016. The ratio is debated, so it is used only as a nudge.
- (2026-12-31) A lighter day from any rule here also reaches the run plan: a hard run is OFFERED as easy (js/run-guard.js `dayLighter`). Before, only the gym session was lighter.
- **recovery.ill-return-1 / -2.**
  - Day 1 after illness flags clear: lighter and one set fewer.
  - Day 2: lighter.
  - Day 3: normal.
- **recovery.stress-very-high.** Stress ≥ 6 of 7. Lighter, plus a Sukoon card.
- **recovery.travel.**
  - Fires when the wake time is > 3 h off the 14-night median, or when travel mode is on.
  - Gives a gentler day, plus light-exposure and nap tips.
  - Source: Waterhouse et al. 2007 (jet lag).
- **recovery.ramadan.**
  - Fires in Ramadan mode on a fasting day.
  - Moves training after iftar or just before it, and splits water and protein between suhoor and iftar.
  - `js/personal.js` RAMADAN already caps the session at 45 minutes with one set fewer.
  - Women can log "not fasting today" privately; the fasting rule then stays off.
  - Suggested by date 7 days before the approximate start (Umm al-Qura; may differ by a day).
  - Source: Aloui et al. 2013; Chaouachi 2009.
- **recovery.heat.** A "hot" outdoor session. Earlier and shorter intervals, plus fluids.
- **recovery.outdoor.** Any outdoor session. A fluids reminder.
- **mind.low-mood.** Mood ≤ 2 of 5 today. A Mind card only. No plan change.

### 3 Bloods (bands come from the bloods module)

- **bloods.ferritin-low.** Ferritin borderline or out of range, low. No hard intervals, plus iron-rich food. Source: Sim et al. 2019 (iron and exercise).
- **bloods.vitd-low.** Vitamin D low. A vitamin D foods and daylight card.
- **bloods.b12-low.** B12 low. A B12 foods card.
- [J] (2026-12-10, sim100 B5) A result past its retest date, or more than 6 months old, is shown but changes nothing
  in the plan until a new result is in. "Why today" lists it as due a retest, and the monthly report shows the retest
  under "Coming up".

### 4 Cycle (natural cycles only)

- **cycle.period-cramps.**
  - Fires during the period when cramps are ≥ 2 of 3, and only when evidence is observed, logged or confirmed.
  - Lighter, plus iron-rich food.
- **cycle.pattern-planned.** A day the person's own patterns say is usually harder. Lighter.
- [J] (2026-12-10, sim100 B13) The old `pattern.planned` rule (the same lightening for non-cycle patterns) could
  never fire, because the heads-up card only plans cycle days. It was **removed**; `cycle.pattern-planned` is the
  only planned-lightening rule.
- No phase-based training rules beyond this. Source: McNulty et al. 2020 meta-analysis (effects are trivial and individual).

### 5 Weekly trend

- **trend.deload.** 2+ main lifts flat for 3 weeks and RPE ≥ +1 over normal. One set fewer.
- **trend.progress.** On target, no stall, HRV at or above normal and sleep ≥ 7 h. One extra set (blocked on any flag day).
- **trend.protein.** Protein hit on < 60% of days. A protein snack card.
- **trend.portion.** Calories > 15% over target, weight goal only. **Never for under-18s.**

### 6 Low priority (cards only)

- Habits:
  - morning light, sleep < 6.5 h;
  - caffeine cut-off before 1 p.m., sleep < 6.5 h; [J] one wording per situation (first match): fasting in Ramadan (soon after
    iftar, not late at night or at suhoor), shift work (about 9 hours before planned sleep), pregnancy (adds "under 200 mg a
    day"), under 18 (small, before lunch, no energy drinks), everyone else (before 1 p.m.);
  - wind-down, sleep quality ≥ 5;
  - consistent wake time, wake spread 60 min to under 3 h; [J] at 3 h or more (or `profile.shiftWork`) it is a rota, so a
    shift-sleep card replaces it (dark, quiet room for daytime sleep; the same short routine before every sleep);
  - habit stacking, below the weekly goal.
- [J] Shift work: a moved wake time alone no longer fires `recovery.travel` (it lightened training on every rota change).
  The DNA caffeine card is also off for fasting days, shift workers and under-18s.
- These are behavioural levers only, with no brain-training claims. Sources: Blume et al. 2019 (light); Drake et al. 2013 (caffeine 6 h before bed); Phillips et al. 2017 (sleep regularity).
- **trend.recheck.** A corrective re-check is due.
- **skin.routine.** The routine is still open today.
- **skin.persistent.** Breakouts on ≥ 10 of 14 days, or a severe rating. Shows "Worth seeing a dermatologist". Never a diagnosis.
- **skin.less-sweet.** (2026-12-31, trend group: the low group never sets the plan) Breakouts is a concern she ticked in the Skin routine, and the last 3 logged days had refined grains and sugar 30% above her own middle day (the Skin page's own figure, js/beauty/focus.js `glycaemicHigh`, [J] cut-off).
  - Food shows one line: "Swap one sweet drink or white-flour item today". No target moves and no training changes.
  - Source: Smith RN et al. Am J Clin Nutr 2007;86:107-15, one 12-week randomised trial in young men (PMID 17616769). Not proof it will change anyone's skin.
  - Silent for under-18s, calorie-free mode, pregnancy and after a birth, and diabetes. "Eat enough" and every other food line come first. The coach never sees it.
- **hair.persistent.** 8+ comb counts, with 6 of the last 12 at 1.5× the first weeks. Shows "Worth seeing a dermatologist early". No medicine advice.
- **hair.link.**
  - Fires when comb counts are up ≥ 50% in the same weeks as low ferritin, vitamin D or thyroid (TSH), low protein or high stress.
  - [J] (2026-12-10, sim100 B15) It reads the TSH marker (`blood.tsh`, not stale); the old `blood.thyroid` signal never existed.
  - Shows a "pattern noticed" card. Patterns only, never causes.

## Your patterns [J]

Patterns start once there are **6 weeks of logs (28+ logged days)** or **2 complete cycles**.

| Link | Needs |
|---|---|
| A factor and an outcome | 3+ hits, 60%+ of the time, and 25 points above other days |
| A cycle window (4 days before, first 2 days of the period) | the outcome in 75%+ of cycles and 3+ cycles, **and** [J] (2026-12-10, sim100 B12) at least 30 points above what chance gives from how often the outcome is logged on other days, with a one-sided binomial p < 0.02 |
| Session effort | 4+ sessions each side, 0.8+ points apart |

**Outcomes:** low mood, irritability, low energy, sore muscles, cramps, cravings, breakouts and session effort.

**Factors:**
- short sleep (< 6 h);
- cycle windows;
- higher-sugar or higher-dairy days, for breakouts.

**Wording.** Plain counts, such as "seen in 4 of your last 5 cycles". Use "usually" or "often for you", never "will".
Never name a hormone or give a diagnosis. A guard rejects the words *will*, hormone names, *depression*, *anxiety*,
*diagnose* and *cause*.

**Heads-up card.** "Heads up: the next 3 days usually feel harder for you. We've lightened Thursday." That
lightening is stored and applied on the day through `cycle.pattern-planned`, and it can be undone.

**Low mood for 2 weeks.** [J] At least 7 of 14 days logged (was 10 until 10 Dec 2026), with 80% of them at 1–2. This shows the app's existing
support wording from `js/moodui.js` plus the crisis line from `js/safety.js`. No clinical label. It is never switched off by
"What the brain uses": turning check-ins off stops them changing the plan, not this card.

## DNA (feature flag `dna`, off by default; the feature stays "Coming soon") [J]

- **Source.** `getDnaSignals()` returns trait tendencies only:
  - power/endurance lean;
  - caffeine clearance;
  - lactose;
  - vitamin D;
  - omega-3;
  - appetite;
  - sun/pigmentation;
  - hair-thinning tendency.
- **No disease genes.** Disease-risk genes are never read. Any key not on that list is dropped.
- **Weight.** DNA is always the lowest-weight source. It starts at about 30% and falls linearly to about 10% by week 12, then stays at 10%.
- **What it can do.** It only sets starting defaults and what to test first, through low-priority cards:
  - **dna.test-first.** A vitamin D-low tendency with no vitamin D result suggests that test first.
  - **dna.caffeine.** A slow-caffeine tendency suggests a noon cut-off.
- **What it can't do.** DNA alone never changes the plan.
- **Measured data wins.** When late-coffee days (4+) and cut-off days (4+) show less than 15 minutes' sleep
  difference, the caffeine card is dropped and the explain screen says "Your results beat your DNA". A real vitamin D
  result also replaces the DNA test suggestion.
- **Flag off.** With the flag off the adapter is never called, and DNA has zero effect.

## User control and medicines [J]

- **What the brain uses** (from the explain screen):
  - any source can be switched off: Health, check-ins, food, training, skin, hair, bloods, cycle;
  - switched-off sources are dropped before any rule runs and are listed on the explain screen.
- **Anything we should know?** An optional list: beta-blockers, blood-pressure medicine, thyroid medication,
  diabetes medication, pregnancy.
  - Beta-blockers and blood-pressure medicine turn off every HR and HRV rule. Source: these medicines lower heart rate and HRV directly.
  - With any item ticked, plan changes show "check training changes with your doctor".

## Under-18s [J]

- No calorie-deficit nudges (`trend.portion` is off).
- No body weight in the monthly report.
- On-device only: the brain never calls AI or third-party services for anyone.

## Coach

- **What the coach sees** (`profiles.brain`): the decision for today with its reasons. Cycle-based reasons are replaced
  by "A private signal on their phone". The coach also sees the latest monthly report.
- **What the coach can set** (`coach_brain`, demo on this device under `qk_coach_brain`):
  - "Lock as planned", "Lighter" or "Recovery day" for today. The brain follows it over its own rules.
  - [J] (2026-12-10, sim100 B1) Except one thing: a coach "harder" on a day with a safety or recovery flag is kept as
    planned, not harder. The person's plan card says so, and the coach dashboard shows "Not raised: <reason>"
    (for example "Not raised: illness signs today").
  - One line on the monthly report.
- **Team view.** Clients sorted by any feature's headline metric.

## Monthly report [J]

- **When.**
  - The report is shown on the last day of the month, or on day 30 for new users.
  - A local notification goes out at 6 p.m. (channel `report`).
- **Summary** (never more than 12 lines; [J] 2026-12-10, sim100 B9: the longest sections are trimmed first and a
  section header is never left without an item):
  - the month in one line;
  - what improved: up to 3, with real numbers vs last month;
  - small wins: up to 3;
  - work on next month: up to 2 levers, each with one action;
  - coming up: retests, a bloods reminder if none were uploaded, the next lab test;
  - the coach's line, when there is one.
- **Feature cards.**
  - One card per feature used this month, with 3–5 metrics, each with an arrow and the change vs last month.
  - Collapsed to the headline metric; tap to expand.
  - The features are training, form and weak spots, cardio, nutrition, recovery and sleep, Mind, habits, cycle (natural
    cycles), bloods, skin, hair, and rehab / Performance Lab.
  - Each card uses only what the app really stores. A feature with no data this month is left out.
- **Weight.** Weight change appears only when the goal involves weight, and never for under-18s.
- **Tone.** An encouraging coach voice, with no promised outcomes and no body-shaming.
- **Share.** An image with the summary plus one headline line per feature, or Save as PDF (print). Full detail stays in the app.

## Integration needs (for the bloods/cycle branch)

- **`getBloodsSignals()`.** May also return these fields, which the brain reads:
  - `dir: 'low'|'high'` (or `low`/`high` booleans), needed for "low ferritin";
  - `label`;
  - `retestDue`.
- **`getCycleSignals()`.** May also return these fields:
  - `starts: ['YYYY-MM-DD']` and `nextStart`, needed for cycle patterns and the heads-up card;
  - `ovulation` and `evidenceText`, used in the report.
- **Wire-up.** Expose both on `globalThis`, or call `setProviders()` from `js/brain-signals.js`.
- **Wrist temperature.** It lives in the encrypted cycle store, not in `S.health`. Illness by temperature fires only once
  `nightly.skin_temp` (or `wristTemp`) is passed in. Until then the "feeling ill" check-in covers illness.
- **Weather.** No weather source exists. Heat uses the person's own "outdoor / hot / very hot" tap. `tempC` is ready
  for a weather feed.

## Habit evidence, 10 Dec 2026

Checked for the domaintrain pass (tools/domaintrain/mind.mjs, tests/domaintrain-mind.test.mjs). Strength: strong = several
RCTs or a meta-analysis of RCTs; moderate = RCTs with limits, or consistent large cohorts; weak = small trials, mechanism or
expert advice only. The cards say "can help" or "may help" at most; none promises a result or a timeframe.

| Rule | Evidence | Strength | Source |
|---|---|---|---|
| habits.morning-light | Morning light shifts the body clock earlier and supports night-time sleep; evening light delays it. | Moderate (lab studies; few field RCTs) | Blume, Garbazza & Spitschan 2019, Somnologie, doi:10.1007/s11818-019-00215-x |
| habits.caffeine (before 1 p.m.) | 400 mg taken 6 h before bed still cut sleep by over 1 h. A meta-analysis of 24 studies: caffeine cut sleep by about 45 min and efficiency by 7%; the authors suggest about 9 h between a normal cup and bed, longer for big doses. 1 p.m. assumes a bedtime near 11 p.m. | Strong | Drake et al. 2013, J Clin Sleep Med, doi:10.5664/jcsm.3170; Gardiner et al. 2023, Sleep Med Rev 69:101764, doi:10.1016/j.smrv.2023.101764 |
| habits.caffeine-shift | Same evidence, expressed as hours before planned sleep, because clock times don't apply to rotas. | Strong (timing), weak (shift-specific trials) | As above |
| habits.caffeine-ramadan | Fasting rules out daytime caffeine; the same hours-before-sleep evidence applies from iftar. | Weak (applied, not trialled in Ramadan) | As above |
| habits.caffeine-pregnant | Usual advice: under 200 mg a day in pregnancy. | Guideline | NHS "Foods to avoid in pregnancy"; ACOG Committee Opinion 462 (2010, reaffirmed) |
| habits.caffeine-young | No safe level set for children; EFSA suggests up to 3 mg/kg a day for adolescents; energy drinks not advised for young people. | Guideline | EFSA 2015, doi:10.2903/j.efsa.2015.4102; AAP 2011, Pediatrics, doi:10.1542/peds.2011-0965 |
| habits.wind-down | Light-emitting screens before bed delay melatonin and sleepiness; sleep-hygiene advice on its own has modest effects. | Moderate (mechanism) / weak (outcome) | Chang et al. 2015, PNAS, doi:10.1073/pnas.1418490112; Irish et al. 2015, Sleep Med Rev, doi:10.1016/j.smrv.2014.10.001 |
| habits.wake-time | Irregular sleep timing is linked with higher mortality, more strongly than sleep length (observational, 60,977 people). | Moderate (cohort; a pattern, not proof of cause) | Windred et al. 2024, Sleep 47(1), doi:10.1093/sleep/zsad253; Phillips et al. 2017, Sci Rep, doi:10.1038/s41598-017-03171-4 |
| habits.shift-sleep | Dark, quiet rooms and a fixed pre-sleep routine are the standard shift-work sleep advice; trial evidence is thin. | Weak | Wickwire et al. 2017, Chest, doi:10.1016/j.chest.2016.12.007 |
| recovery.travel card | Light at the new morning and short naps help re-set after flights. | Moderate | Roach & Sargent 2019, Front Physiol, doi:10.3389/fphys.2019.00927 |
| habits.stacking | Tying a new action to an existing cue ("if X, then I do Y") increases follow-through. | Strong (meta-analysis, 94 studies) | Gollwitzer & Sheeran 2006, Adv Exp Soc Psychol, doi:10.1016/S0065-2601(06)38002-1 |
| recovery.stress-very-high (slow breathing card) | Breathwork lowered self-reported stress a little to moderately (12 RCTs, g -0.35); most trials used slow breathing; moderate risk of bias. | Moderate | Fincham et al. 2023, Sci Rep 13:432, doi:10.1038/s41598-022-27247-y; Zaccaro et al. 2018, Front Hum Neurosci, doi:10.3389/fnhum.2018.00353 |
| mind.low-mood (three good things, breathing) | Gratitude exercises: small effects on mood in trials. | Weak to moderate | Seligman et al. 2005, Am Psychol, doi:10.1037/0003-066X.60.5.410 |
| Low mood for 2 weeks → support | PHQ-2 asks about low mood on "more than half the days" over two weeks; the card points to people and crisis lines, never a label. | Strong (screening tool) | Kroenke et al. 2003, Med Care, doi:10.1097/01.MLR.0000093487.78664.3C |
| Training on low-mood weeks (Brain lesson, Move pillar) | Walking or jogging, yoga and strength training reduced depression symptoms in RCTs, more so when intense. | Strong | Noetel et al. 2024, BMJ 384:e075847, doi:10.1136/bmj-2023-075847 |

Not used, on purpose: cold exposure (small trials, and risks in pregnancy and with heart conditions), NSDR / yoga nidra as
a separate card (small trials; Sukoon covers slow breathing), and walking after meals (good evidence for lower blood sugar
after meals, Buffey et al. 2022, Sports Med, doi:10.1007/s40279-022-01649-4, but it belongs to nutrition, not Mind).
