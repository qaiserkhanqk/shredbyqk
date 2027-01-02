# Cycle logic: set-up, status, ovulation evidence

Code:
- `js/cycle/status-rules.js` (the rules table) and `js/cycle/status.js` (the engine)
- `js/cycle/evidence.js` (ovulation evidence, the LH check, morning temperature)
- `js/cycle/setup-ui.js` (the "Your cycle" questions)
- wired into `js/cycle/ui.js` (the cycle page), `js/hormones-ui.js` (Bloods > Hormones and the cycle status card) and
  `js/app.js` (sign-up)

Tests: `tests/cycle-status.test.mjs`, `tests/cycle-evidence.test.mjs`, and scenario 5 of `tests/bloodsplan-ui.cjs`.

**Every rule here is [J] needs QK sign-off.** Everything is declared by her; the app never works out a condition or
names a cause. Nothing here is a diagnosis, contraception or fertility advice. Anything medical says "talk to your doctor".

## 1. "Your cycle" questions

These are asked at sign-up, only to someone who chose to track her periods (women and "other", 18 and over). They
can also be changed later on the cycle page under "Your cycle: contraception and situation". Every question is optional.

- **Hormonal contraception?** No / Pill / Implant or injection / Hormonal coil (IUD) / Copper coil (no hormones, so it
  counts as a natural cycle) / Other.
- **Anything that affects your cycle right now?** Pick any of: Pregnant, Breastfeeding, Recently had a baby,
  Perimenopause or menopause, PMOS (previously called PCOS, diagnosed), Thyroid condition (diagnosed), or None.
- **Your cycle is usually:** regular / irregular / no periods.

Storage:
- Sign-up answers wait on the phone (`shred_cycle_setup_pending`) until she agrees on the cycle page.
- They then move into the encrypted cycle store (`s.setup`).
- They also switch the existing situations on or off (hormonal contraception, pregnant, after a birth, perimenopause),
  so reminders, doctor checks and the premenstrual and midlife modes all follow the same answers.
- Situations she ticked herself are left alone.
- "Not right now: pregnant / after a birth" at sign-up still opens pregnancy mode, which asks for the due or birth date.

### Name change: PCOS → PMOS

In 2026 PCOS was renamed **PMOS (polyendocrine metabolic ovarian syndrome)** by an international consensus. We have
not checked the publication ourselves; the details came with QK's request.
- The app shows "PMOS (previously called PCOS)".
- The stored id is `pmos`. An older stored `pcos` answer is read as `pmos`.
- `conditionFor()` accepts either name, and also "polycystic ovary syndrome".
- **The behaviour rules are unchanged by the rename.**

## 2. Status and what is shown

The first status that applies wins, in this order: pregnant → after a baby → hormonal contraception → perimenopause →
PMOS → thyroid → irregular → natural.

| Status | Period estimate | Fertile / LH window | Ovulation evidence | Phase cards | Notes |
|---|---|---|---|---|---|
| Natural (and copper coil) | yes | yes | yes | yes | – |
| Hormonal (pill, implant/injection, hormonal IUD) | bleed pattern only | **no** | no | no | "No ovulation estimate or window: hormonal contraception usually stops ovulation." Symptoms and bleeds are tracked; patterns are by bleed week. |
| Pregnant | **paused** | no | no | **paused** | "Talk to your doctor or midwife about training in pregnancy." The app does not prescribe pregnancy training. |
| Breastfeeding / recently had a baby | **paused** until periods return and 2 cycles are logged, then low confidence | no | no | no | "Build up gently, and check with your doctor first." |
| Perimenopause | low confidence | no | no | no | Symptom tracking continues. |
| PMOS (previously called PCOS) | low confidence | **never** | yes: temperature or PdG only | yes | LH strips can give misleading or several positives, so LH is not used. Shown per cycle. For certainty: ask the doctor about a mid-luteal progesterone blood test or ultrasound tracking. |
| Thyroid | yes | yes | yes | yes | Shows TSH results from Bloods. If cycles look irregular: "Talk to your doctor; thyroid levels can affect cycles." |
| Irregular / no periods (nothing else declared) | low confidence | no | yes | no | See the irregular-periods card below. |

**Irregular-periods card.** It is shown only for natural, copper-coil or irregular status. It needs both of these:
- 3 months with no period, or very irregular cycles (a spread of 20+ days, or a cycle over 45 days, with 3+ months of
  tracking);
- **and** a high training load (5+ training days a week over 4 weeks) or low energy availability. Energy availability
  is under 30 kcal per kg of fat-free mass a day: food logged minus about 6 kcal/kg per training day, with fat-free
  mass at about 75% of body weight. At least 7 logged food days are needed.

The card reads: "Your periods have been irregular for 3 months. Talk to a doctor, and let's check you're eating enough
for your training." It flags the coach (`profiles.cycle_flag`, a flag and a date only, no cycle data) and never names
a cause.

## 3. Ovulation evidence, per cycle

| Level | Evidence |
|---|---|
| Strong | A sustained temperature rise **plus** a positive PdG strip in the same cycle, **or** a lab progesterone blood test 5–9 days before the next period, at or above the lab's own range (from Bloods). |
| Medium | A sustained temperature rise alone, **or** a positive PdG strip alone. |
| Weak | A positive LH strip only. Only for natural, thyroid or irregular status, and only while LH looks reliable for her. Never for PMOS. |
| None | Bleeds and symptoms only. Shows "We can't confirm ovulation without a temperature or progesterone test." and offers the cheapest options: a basal thermometer and 30 seconds each morning, or PdG strips. |

**Temperature ("3 over 6").** A rise counts when three readings in a row are each higher than all six readings before
them; the coverline is the highest of those six.
- Basal temperature is used first. It can be typed in each morning (one tap, with yesterday's value pre-filled), or
  come from a Bluetooth thermometer that writes to Apple Health.
- Watch wrist temperature is used when there is no basal reading.
- Readings she marks "maybe off" (taken late, unwell, alcohol, poor sleep) are kept but not used.
- The chart shows the cycle's readings, the coverline, and the "maybe off" readings drawn hollow.
- The morning reminder is opt-in, at 06:30.

**LH unreliable.** This is flagged if, in any one cycle, she has LH positives on 3 or more days that are not all in a
row, or positives spread over more than 5 days. After that:
- LH is no longer used for her: no window, no confirmation and no weak level.
- She sees: "Your strips showed several positives this cycle. Strips can be less reliable for some women, so we're
  using temperature and progesterone instead."
- If her cycles are also irregular, "Talk to your doctor." is added.
- PMOS is never mentioned unless she declared it.

## 4. For other modules

- `getCycleSignals()` (js/hormones-ui.js) returns status, label, paused, the current phase (from the existing cautious
  phase rules), the latest evidence level, the LH-unreliable flag and the last period date.
- `getBloodsSignals()` (js/bloodsplan.js and js/bloodsplan-ui.js) returns each marker's band, trend and date.

Both are read-only. The module that combines them with sleep, HRV, mood and training is built separately.

## 5. Front of the page, ticking, quick answers, grid, life stage (29 December 2026)

QK chose these five on 29 December 2026. Every number below is **[J] judgement**: a design choice, not a study finding.
None of them estimates, predicts or diagnoses anything.

| Rule | Value | Why |
| --- | --- | --- |
| Two runs of ticked days are asked about ("one period?") when only a few blank days lie between (`js/cycle/ticks.js` `ASK_GAP_DAYS`) | 3 blank days or fewer | [J] A short gap is more often one period than two. The app asks; "No" saves nothing |
| A day ticked soon after a start that is still open is asked about too, however many days between are blank (`SAME_PERIOD_DAYS`) | 7 days | [J] The model's own window for an open period |
| A run of ticked days that reaches yesterday or today stays open (`OPEN_DAYS`) | 1 day | [J] The app never closes a period for her. One day ticked on its own is a start with no end |
| Quick answers come from the same cycle day, give or take (`js/cycle/likely.js` `NEAR_DAYS`) | 2 days | [J] Cycles differ by a few days |
| ...of her last finished cycles (`CYCLES`), and only answers given in at least (`MIN_CYCLES`) | 6 cycles; 2 of them | [J] One cycle alone is not put first. The rest of the four places follow one fixed order, shown the same way, so nothing is said about her |
| The grid is drawn once a symptom is logged in at least (`js/cycle/glance.js` `GRID_MIN_CYCLES`) | 2 cycles | [J] One row has nothing to sit beside. It draws her entries only; `patterns.js` alone decides what is called a pattern |
| "Log period" is not offered on the front after a birth (`js/cycle/ui.js` `LOCHIA_DAYS`) | first 42 days | The app's own line that bleeding after birth is not a period and settles over about 6 weeks (`js/cycle/pregnancy.js`); using it to hide the button is [J] |

An unticked day is unknown, never "no bleeding". Unticking a whole period deletes that period only; symptoms and flow
stay. "Trying for a baby" has no state in Cycle: its tile leads to the existing answer in Health profile. Estimated
fertile days (section 7) do not depend on it.

## 6. Rows of dots, day numbers, the one-page report, hiding topics (29 December 2026)

QK said yes to these four on 29 December 2026. Nothing here estimates, predicts or judges.

- **Rows of dots** (`js/cycle/glance.js` `cycleRows`): period, today, other days, and estimated fertile days
  where section 7 allows them. A gap that holds a
  pregnancy gets no row. The current row stops counting after 90 days (`PLAUSIBLE.max`).
- **Day numbers** (`js/cycle/calendar.js` `cycleDays`): from her logged starts, up to today only. None across a gap marked
  as a missed log or a pregnancy, and none past day 90.
- **Report for a doctor** (`js/cycle/summary.js` `reportPage`): one A4 page. The preview, the print, the PDF and the text
  file are the same lines. When a record is long, the oldest periods, cycle lengths, checks and test results are left
  out and counted on the page. **[J] judgement**: the newest entries matter most; print between 9.5 and 7.5 points.
- **Hide sex and pregnancy topics** (`js/cycle/model.js` `topicsHidden`): wording on this screen only. No stored answer
  changes, so food, medicine, skin and training protections read what they read before. Kept on purpose: the
  contraception warning and question, every red-flag list and doctor line, and "a home pregnancy test can tell you"
  when a period is late. It waits while she is pregnant or after a birth, because those cards carry her warnings. If she
  is trying for a baby, the tile is hidden and her answer in Health profile stays as it is.

## 7. Estimated fertile days and "About the menstrual cycle" (29 December 2026)

QK asked for both on 29 December 2026: "I want you to show the fertile days" and as much information as possible about
the menstrual cycle. This replaces the earlier rule that Cycle never shows fertile days. It is an estimate, never a
confirmed ovulation and never contraception. Showing fertile days can change how regulators class the app: this needs
to be in QK's regulatory file.

| Rule (`js/cycle/fertile.js`) | Value | Why |
| --- | --- | --- |
| Six most likely days, ending on the estimated ovulation day | 5 + 1 | Wilcox 1995 (NEJM, doi 10.1056/NEJM199512073332301): conception only in the six days ending on ovulation day |
| Days from ovulation to the next period | 13 | Means of 12.4 (Bull 2019, doi 10.1038/s41746-019-0152-7) and 13.7 (Faust 2019, doi 10.1016/j.fertnstert.2019.05.008). [J] rounded between them |
| Wider "possible" days | 1.28 x 2.55 days, joined with the 80% half-width of the next-period estimate | 2.55 comes from the 7 to 17 day 95% interval in Bull 2019. [J] The joining assumes the two vary independently and are roughly bell-shaped. Not checked on real cycles |
| Finished cycles needed | 2 | [J] One cycle alone is a guess |
| Not drawn when the next-period estimate is wider than | 6 days either side | [J] |
| Finished cycles that get fertile days | 21 to 45 days | [J] |
| After hormones, a pregnancy, a birth or perimenopause was switched off | only cycles since then, and 2 finished ones first | [J] The app's own rule after a birth. A tick undone the same day is ignored. "Other" contraception changed to none counts too, and the day survives an export and restore |

Shown only when all of these hold: the app knows she is 18 or over; status natural or thyroid; contraception answered "No"
or copper coil; periods not said to be irregular or absent; no other condition or medicine ticked; estimates and these
topics not hidden; not paused, not late; no positive pregnancy test in Bloods; and no pregnancy, birth, breastfeeding,
menopause or PMOS told to another screen. A positive ovulation test outside the likely days makes them step back.
Wherever the days are drawn, the page says "Not contraception", and the calendar and dots also say any day can be
fertile. The reason: only about 30% of women had all their fertile days between days 10 and 17 (Wilcox 2000, doi
10.1136/bmj.321.7271.1259), and apps that use dates alone found the ovulation day at best 21% of the time (Johnson
2018, doi 10.1080/03007995.2018.1475348). The word "safe" is never used. The days never go into the doctor report,
the plan, food or reminders.

**About the menstrual cycle** (`js/cycle/learn.js`): six short topics. Each topic's sources are listed in the code, not on
the page. The figures for adults are the doctor checks' own (FIGO 2018); under 18, or when age is unknown, 21 to 45 days
(ACOG 651), with no fertile-days topic. "When to see a doctor" is never folded inside the section. On hidden topics the
pregnancy and sex wording goes and the warning signs stay.

## 8. Cycle, food and the Twin together (29 December 2026)

QK, 29 December 2026: the departments should act on what Cycle knows, and hungry days around a period should move food to
maintenance, with the usual plan coming back afterwards.

- **Her permission** (`js/cycle/model.js` `linkUse`): named, asked once, on the first day she logs something it would act
  on. Off or withdrawn: the hold and the Twin's facts go at once.
- **Hungry days** (`js/cycle/foodhold.js`): only a day SHE logged with strong cravings or more appetite starts it (Cycle or
  the mood check-in), never a date alone. It counts from 7 days before the earliest expected day of her next period to the
  end of the period: 7 days at most before it starts and 7 in it, so 14 in one cycle. All of these numbers are [J]. A calorie cut waits at her everyday level. After it the
  same plan comes back; no bigger cut makes up for it. It only ever adds food: someone maintaining, gaining or already
  eating as much is left alone, and protein is not lowered. "Keep my usual target" sets it aside for two weeks.
- **Evidence**: women ate about 168 kcal a day more before a period (Tucker 2025, doi 10.1093/nutrit/nuae093; no women with
  disordered eating were included). A 6-month trial of a cycle-fitted plan found no clear extra weight loss over all women
  (Geiker 2016, doi 10.3945/ajcn.115.126565). So the hold is a coaching decision [J], not a proven way to lose more.
- **The weekly check-in** offers no change either way while food is held. The diet weeks keep counting.
- **The Twin** hears two plain facts about today: food is held, a harder day was logged. No date, symptom or value. The
  saved decision keeps only an unreadable check code of what it was built from. Her calorie target does sync as it always
  has, so a coach can see the number change; the reason is never sent, and her permission card says so. The hold's last day is kept on this phone only (`shred_cycle_food_hold`), never in the profile.
- **Training** is unchanged: an easier session is offered on a day she logs as hard, never set from the calendar.

## 9. What other pages may read (29 December 2026)

QK, asked what the app may still read when she says no to "Use Cycle for my plan": **"Only pregnancy"**, widened the same day to
pregnancy, breastfeeding and a recent birth.

- `js/cycle/outside.js` holds the one rule and the list of every reader. `tests/cycle-outside.test.mjs` fails when a new
  reader is not listed or does not go through it.
- **No**: whether she is pregnant, breastfeeding or recovering after a birth, for the safety checks. Hungry days, the long-gap calorie pause, the urgent-sign mark,
  and the week of pregnancy stop as well.
- **Yes, or never asked**: as before. The page now says what is true: her plan and other pages use her cycle on this phone.
- **Not agreed to Cycle, or withdrawn**: nothing.

## 10. One answer about her condition, in every part of the app (29 December 2026)

- `js/lifestage.js` `lifeStage()` stays the one reader for pregnant, trying, breastfeeding and after a birth.
- **Two answers disagree.** Any yes holds, because it is the safer one. When she ends a stage in one place and another still
  says yes, Home asks once: "Your pregnancy answer has changed. Use it in the whole app?" [J] It never asks whether she is
  pregnant and never asks why. Cycle's own record is only changed in Cycle.
- **PMOS and thyroid** ticked in Cycle are kept in memory for checks on this phone (`js/health-profile.js` `conditionsOf`).
  They are never saved outside Cycle and never in `healthFlagsOf`, which feeds the coach chat and the doctor page.
- **"I'm not having periods"** on the life-stage card shows the doctor advice of the 90-day rule in
  `js/cycle/doctorchecks.js` (ACOG CO 651). No plan changes.
- **A limit from her doctor or midwife** never lifts by itself; after the pregnancy or recovery she is asked if it still holds.

## 11. The top of the page: three numbers, four phases, her numbers by phase (1 January 2027)

QK approved this order. Nothing here changes training or food by itself.

- **Three numbers** (`js/cycle/numbers.js`): period, cycle with its range, variation, over the last 6 months. Limits are the
  doctor checks' own (FIGO 2018, doi:10.1002/ijgo.12666): up to 8 days, 24 to 38 days, up to 9 days apart. A mark never
  says "usual" when the doctor card names the same thing. 2 finished cycles before a cycle length shows [J]; 3 for
  variation. Not shown with hormonal contraception, in pregnancy or after a birth. In perimenopause: the numbers, no mark.
- **Four phases** (`phasesHTML`): the same estimate as the fertile days (section 7), so hidden wherever that is hidden. It
  is always called an estimate. On a day that is only possibly fertile it says so, never "before" or "after". No hormone
  curve is drawn.
- **Her numbers by phase** (`js/cycle/byphase.js`): sleep, resting heart rate, heart-rate variation, and logged energy.
  Finished cycles only, counted back from the real next period. The nights are read from Apple Health data already on the
  phone while the page is drawn; none are copied into Cycle and nothing about her cycle goes back.
  - 3 cycles with 2 or more nights in every phase [J]. Nights marked unwell, travel, alcohol, late or hot/cold are left out.
  - Two large studies of groups of women found such a pattern: resting heart rate lowest about day 5 and highest about
    day 26 (11,590 women, doi:10.1038/s41746-024-01394-0); about 3 bpm and 6 ms between phases, sleep only 7 minutes
    (7,279 naturally cycling women, doi:10.1177/17455057261503611). Both were run by companies that sell the watches.
  - "This is usual for you at this time" needs all of: after ovulation by the estimate; 2 bpm higher or 5% lower variation
    [J] in 3 or more cycles and 3 in 4 of them [J]; the same again in the last 3 days; neither number beyond what those days
    have shown before; no unwell day or severe pain in the last 3 days; no doctor check open; and the app's own illness,
    injury, pain and doctor holds all read and clear. Not knowing counts as not clear.
- **Training guide on the strip** (`js/cycle/phase-training.js`): Low or High for each part, QK's decision of 1 January 2027
  and not supported by the studies. Values, limits and reasons: `docs/cycle-evidence-register.md`, "Training label by phase".
- **Left out on purpose:** any change to the training plan by phase, and sleep or stress labels by phase. 24 women, no difference in muscle or strength
  (doi:10.1249/MSS.0000000000004031); 78 studies, a trivial effect and no general rule (doi:10.1007/s40279-020-01319-3).
- **Pregnancy resting heart rate by week** (`js/cycle/pregnancy-heart.js`): built and OFF until a clinician signs
  `CY-PREG-HR@1`. Trend: 67, 72 and 75.5 in the three trimesters (612 pregnancies with heart data,
  doi:10.1016/j.xagr.2024.100388, full paper read). Half of those pregnancies had a complication, so it is not "healthy".
  3 readings a week and 3 weeks before anything is drawn [J]. Apple Health data is kept for 120 days, so at most about
  17 weeks can show.

## Sources for the cut-offs

- "3 over 6" temperature rule and the coverline: the standard symptothermal method rule (e.g. Frank-Herrmann et al.,
  Hum Reprod 2007). It is used here only to confirm a rise after it has happened, never to predict.
- LH tests in PMOS/PCOS (high baseline LH, several surges): the International evidence-based PCOS guideline (Teede 2023).
- Mid-luteal progesterone around 7 days before the period: NICE CG156 (fertility), progesterone timing.
- Energy availability under 30 kcal/kg FFM: Loucks & Thuma 2003; IOC consensus on REDs (Mountjoy 2023). This is used
  only to suggest an eating check, never named to her.
- Irregular cycles (a 7–9 day difference, or 60+ days without a period): FIGO 2018; STRAW+10. Our 20-day, 45-day and
  3-month thresholds are coaching judgements [J].
