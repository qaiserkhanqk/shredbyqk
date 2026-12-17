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

## Sources for the cut-offs

- "3 over 6" temperature rule and the coverline: the standard symptothermal method rule (e.g. Frank-Herrmann et al.,
  Hum Reprod 2007). It is used here only to confirm a rise after it has happened, never to predict.
- LH tests in PMOS/PCOS (high baseline LH, several surges): the International evidence-based PCOS guideline (Teede 2023).
- Mid-luteal progesterone around 7 days before the period: NICE CG156 (fertility), progesterone timing.
- Energy availability under 30 kcal/kg FFM: Loucks & Thuma 2003; IOC consensus on REDs (Mountjoy 2023). This is used
  only to suggest an eating check, never named to her.
- Irregular cycles (a 7–9 day difference, or 60+ days without a period): FIGO 2018; STRAW+10. Our 20-day, 45-day and
  3-month thresholds are coaching judgements [J].
