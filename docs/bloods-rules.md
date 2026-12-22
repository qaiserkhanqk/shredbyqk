# Bloods rules: blood results → plan changes

Code: `js/bloods-rules.js` (the table), `js/bloodsplan.js` (the engine), `js/bloodsplan-ui.js` (the card on Home and in
the workout plan, the Bloods page list, the sign-up reminder), `js/coach-bloodplan.js` (coach dashboard).
Tests: `tests/bloodsplan.test.mjs`, `tests/hormones.test.mjs`, `tests/pdftext.test.mjs`, `tests/bloodsplan-ui.cjs`.

**Every rule below is [J] and needs a named clinical review.** The pack a clinician signs is
`docs/clinical-review/bloods.md` (generated from the code). Until a rule has a reviewer recorded in
`js/bloods-rules.js REVIEWED`, its suggestions are shown as ideas to discuss and change nothing in the plan.
Patterns to plan around, not a diagnosis. These rules carry no supplement dose; they say "talk to your doctor".
The separate supplement cards (see "Supplements from blood results" below) can show a dose, but only when the dose
gate passes: 18 or over, not pregnant, breastfeeding or trying, no declared condition or medicine, and "none apply"
pressed (`doseGate()` in `js/supplements.js`).

_Corrected 23 Dec 2026: this section described an older engine (a `borderline` band and a typical-range fallback)._

## How a result is read

1. **Range.** Only the lab's own printed range can start a suggestion. With no range on the report the result is
   "needs its lab range": the rule's `range` and the typical adult range are shown as information only.
2. **Bands.**
   - `optimal`: inside the rule's preferred band. Any changes made for this marker come out.
   - `preferred`: inside the lab's range but outside the preferred band. Described only; never a suggestion.
   - `out`: outside the lab's range. The rule's `out` actions are suggested.
   - `none`: no lab range, or (ferritin) private review only.
   - `urgent`: far outside the range (the `urgent` limits below, or bloods.js `urgent`/`review`).
3. **Urgent.** The only message is "please see your doctor soon". Nothing else in the plan changes, and there is no
   increase in intensity for 7 days: no added sets, and the load stays at the last session's.
4. **Doctor-only.** Thyroid, liver, kidney and testosterone outside their range get "please see your doctor" and no
   plan change. The same goes for high iron, haemoglobin, vitamin D and B12, and for low HbA1c, glucose and LDL.
5. **Retest.** A date 8–12 weeks after the sample (shown per marker). A newer result in the optimal band removes the changes.
6. **Hormones** (progesterone, cortisol, prolactin, oestradiol, LH, FSH, AMH, SHBG, DHEA-S, free and total testosterone,
   fasting insulin): track and trend only. They never change the plan and are never interpreted beyond in or out of range.
   Out of range reads "Talk to your doctor about this result." Female sex hormones store the cycle day and phase, and
   are read only against the lab's range for that phase; there is no single default range. Cortisol stores the time
   of day of the sample.

## The rules [J]

| Marker | Optimal (no lab range: range) | Urgent | Low / borderline | Retest |
|---|---|---|---|---|
| Ferritin µg/L | ≥ 50 | – | iron-rich dishes (kaleji, palak gosht, qeema, cholay, daal with lemon), chai away from meals; 1 lighter day a week; watch tiredness; see doctor | 10 wk |
| Haemoglobin g/L | lab low + 10 | < 100 | as ferritin | 8 wk |
| Vitamin D nmol/L | 75–150 (50–250) | – | oily fish, eggs; daylight walk; supplements: talk to your doctor | 12 wk |
| B12 pmol/L | ≥ 221 | – | eggs, dairy, meat, fish (veg: dairy and eggs) | 12 wk |
| HbA1c % | ≤ 5.6 (≤ 6.4) | > 9 | less sugar and fewer sweet drinks, more fibre; 2 easy cardio a week; 10-minute walk after meals | 12 wk |
| Fasting glucose mmol/L | 3.9–5.5 (3.9–6.9) | > 11 | as HbA1c | 10 wk |
| LDL mmol/L | ≤ 3.0 | – | less fried food, more fibre, oily fish; 2 easy cardio a week | 12 wk |
| HDL mmol/L | men ≥ 1.2, women ≥ 1.5 | – | 2 easy cardio a week, oily fish | 12 wk |
| Triglycerides mmol/L | ≤ 1.5 | > 5.6 | less sugar and fried food; walk after meals | 12 wk |
| hs-CRP / CRP mg/L | ≤ 1 / ≤ 5 (≤ 3 / ≤ 5) | > 10 | deload check; sleep target up; see doctor if it stays raised | 8 wk |
| Omega-3 index % | ≥ 8 (≥ 4) | – | oily fish twice a week | 12 wk |
| TSH, ALT, AST, creatinine, eGFR, testosterone (men) | lab range | TSH < 0.1 or > 10; ALT/AST > 3× lab high; eGFR < 30 | doctor note only, no plan change | 10 wk |

Training changes respect the existing caps, contraindications and rehab. A rehab programme gets no added cardio, and
a paused rehab gets nothing. Food changes only reorder the meal plan's options (amounts unchanged), only use dishes
from the DISHES list, and follow the diet: a vegetarian never gets meat dishes.

## Sign-up and reminders [J]

Blood tests are a core part of coaching for men and women (QK, 10 Dec 2026). This replaces the earlier "3 reminders
at most" rule and the monthly "New blood work yet?" check-in (removed from js/care.js).

- **Sign-up step:** "Upload now", "I'll do it later" or "I don't have any". This step is optional.
- **No results yet:** a reminder every week from day 7 after sign-up. Accounts older than the sign-up step count
  from the first time the app looked. Each reminder is a local notification at 10:00 plus a Home card.
- **The wording rotates each week** and says what bloods would add:
  - men: "We can read your energy, recovery and hormones better."
  - women: "We can link your cycle, cramps, mood and energy to your results."
- **Retest due:** when a marker's retest date arrives, a weekly reminder until a newer result is uploaded.
  [J] (2026-12-10, sim100 B5, B6) From that date (or once a result is more than 6 months old) the result is shown but
  drives no plan change in the daily brain, and the monthly report lists it under "Coming up" ("Vitamin D: due a
  retest", or "N blood markers due a retest"). The report's bloods card counts retests due and markers that improved.
- **Buttons:** Upload results; Remind me next month (4 weeks, then weekly again); Stop these reminders. Stopping can be
  undone with "Blood test reminders" in Settings.
- **Limits:** one blood reminder a week at most. None on a day a doctor-flag card is shown (a blood result for the
  doctor, or the irregular-periods card).
- **What to test:**
  - everyone: CBC, ferritin, vitamin D, B12, HbA1c, lipid profile, liver and kidney tests, TSH
  - men add total testosterone and SHBG
  - women add prolactin; mid-luteal progesterone is optional, timed about 7 days before the expected period
- **Prices:** no Pakistan or UAE prices are shown, because the app has no existing price note to link to.
- **Coach dashboard:** each client's bloods status is shown as never uploaded, up to date or retest due.
- **Read-only signals:** `getBloodsSignals(S)` (js/bloodsplan.js, and a no-argument version in js/bloodsplan-ui.js)
  gives each marker's band, trend and date for other modules. Bloods never predict mood.

## Which tests, how to prepare, and the lab card [J]

Code: `js/bloods-tests.js`. It is used by the weekly reminder, the sign-up bloods step and the Bloods page ("What
should I test?"). Tests: `tests/bloods-supps.test.mjs`.

- **Inputs:** sex, age, goal, cycle status, declared conditions and previous out-of-range results. Repeat-due and
  out-of-range tests come first.
- **Names:** each test uses the name printed on Pakistan and UAE lab forms, with a plain name in brackets:
  - CBC (complete blood count)
  - Serum Ferritin (iron stores)
  - 25-OH Vitamin D
  - Vitamin B12
  - HbA1c (3-month blood sugar)
  - Lipid Profile (cholesterol)
  - LFT (liver)
  - RFT / Creatinine (kidney)
  - TSH (thyroid)
- **Added by sex:**
  - Men: Total Testosterone, SHBG.
  - Women: Prolactin. Progesterone is optional, timed about 7 days before the expected period.
- **Progesterone date:** worked out from her logged periods, using the average of recent cycles from 21 to 45 days.
  It needs at least 2 periods, and the cycles must vary by no more than 9 days.
- **Added by cycle status and conditions:**
  - PMOS: testosterone, SHBG and fasting insulin.
  - Thyroid condition: Free T4.
  - Hormonal contraception: no progesterone timing.
  - Pregnancy, or after a birth: no progesterone and no testosterone.
- **Optional group (folded):** fasting insulin, hs-CRP, omega-3 index.
- **How to prepare:** shown only where it applies.
  - Fasting 10–12 hours (water is fine), only when a fasting test is on the list (lipid profile, glucose or insulin).
  - Go in the morning, before 10 am. When testosterone is on the list, add that testosterone and cortisol are
    highest in the morning.
  - No hard training for 24–48 hours before.
  - Stop biotin for 2–3 days before, only when TSH or Free T4 is on the list. Say to check with your doctor before
    stopping any prescribed medicine.
  - Drink water as normal.
  - Women: note the cycle day. It is noted automatically when cycle tracking is on.
  - With a fever or illness, test 1–2 weeks after recovering instead.
- **"Tests to request" card:** a plain list with the user's first name only, and "The lab or your doctor can advise on
  these."
  - It has no Rx symbol and does not look like a prescription.
  - It can be shared as text (WhatsApp or the share sheet; the WhatsApp link fallback carries no name) or saved as a PNG.
- **Cost hint:** not shown. No price note exists, and the brief allowed the hint only if one did.

Sources:
- Fasting for lipids and glucose: NICE CG181; ADA Standards of Care 2026.
- Morning testosterone: Endocrine Society guideline (Bhasin 2018).
- Exercise raising ALT/AST and CK: Pettersson 2008, Br J Clin Pharmacol.
- Biotin interference: FDA safety communication 2017/2019.
- Mid-luteal progesterone about 7 days before the period: NICE CG156.

## Supplements from blood results [J], with a REQUIRED compliance-checker review

**The whole table needs QK sign-off, and must pass compliance-checker review before release (UAE health-claim rules).**

Code:
- `fromBloods()`, `restrictedBy()`, `clashes()` and `BLOOD_SUPPS` in `js/supplements.js`. This extends the existing
  supplement guide; it is not a second list.
- Cards on the Bloods page (#bpSupps, `js/bloodsplan-ui.js`).
- Clash notes in Food > My supplements (`js/food.js`).

Tests: `tests/bloods-supps.test.mjs` and scenario 6 of `tests/bloodsplan-ui.cjs`.

**Food first, always.** Each card lists the food actions first. A supplement appears only as a second step: "If you'd
rather top up faster: …". Doses stay at or under the adult tolerable upper limit (UL). There are no megadoses (for
example, no 50,000 IU weekly).

| Nutrient | Normal result | Low result (retest in 8–12 weeks) | Upper limit | Source |
|---|---|---|---|---|
| Vitamin D3 | 1,000–2,000 IU/day with a meal | up to 4,000 IU/day | 4,000 IU/day | NIH ODS vitamin D fact sheet; EFSA 2012 (100 µg) |
| Vitamin B12 | food is enough | 500–1,000 µg/day by mouth | none set | NIH ODS; EFSA 2015; Butler 2006, Fam Pract (oral vs injection) |
| Omega-3 (EPA+DHA) | 250–500 mg/day, or oily fish twice a week | 1–2 g/day with food | EFSA: 5 g/day is safe; the app stays at 2 g | EFSA 2012; Gencer 2021, Circulation (AF above 1 g) |
| Magnesium | food is enough | 200–250 mg/day from supplements | 250 mg/day from supplements (EFSA; the stricter of EFSA 250 and US 350, since 23 Dec 2026) | EFSA; NIH ODS (US level 350 mg, not used) |
| Folic acid | food is enough | 400 µg/day | 1,000 µg/day from supplements and fortified foods [J] | NIH ODS folate fact sheet; EFSA 2006 |

**Counting the whole stack [J] (2026-12-10, sim100 B4, B8):**
- Folic acid now counts against its upper limit across every product the person takes (a folic acid tablet plus a
  multivitamin), and two products over the limit show a clash.
- A suggested dose is never more than the room left under the upper limit after what they already take: the dose
  line and the clash line use the same number ("up to 2,000 IU a day" and "at most 2,000 IU more"). No room left, no
  dose.

**After the retest:**
- Back in range: step down to the everyday dose or stop. This is shown with a Why line ("up from 30 on …").
- Each card has Hide and Undo.
- Every suggestion has a retest date: 10 weeks for a top-up, 6 months for maintenance.
- A result above the range means don't add the supplement, and stop it if taking it.

**Who gets a dose:** only adults with no declared condition and no declared medicine, who have pressed "none apply"
(unanswered is never "none"), and who are not pregnant, breastfeeding or trying for a baby.
- What counts as declared ([J] 2026-12-10, sim100 B3: all three places are read together, `declaredFlags()` in
  `js/supplements.js`):
  - Food > "Anything the app should know?": medication, pregnancy, kidney, liver, thyroid, heart or PMOS.
  - The cycle status: PMOS, thyroid, pregnant, breastfeeding or after a birth.
  - Today settings (the daily brain's medicines list): blood-pressure medicine, beta-blockers, thyroid medicine,
    diabetes medicine, pregnancy or any other medicine ticked there.
- Vegetarian and "mostly indoors" are not conditions.
- Everyone else gets the food actions plus one line: "You told the app about [X], so check supplements with your
  pharmacist or doctor." ([X] is, for example, "a regular medicine" or "a heart or blood-pressure condition"; the
  old "Because of your …" wording failed the app's own diagnosis guard.)

**No routine doctor line.** Instead, coached users get a "Message your coach" button on supplement and bloods cards. It
opens the existing chat to QK with a starter line.

**Red zone (unchanged): never dosed, and the doctor line stays.**
- Iron (ferritin, Hb): food first, plus "Talk to your doctor about iron". The reason is overload risk.
- Hormones: thyroid, testosterone and any other hormone marker.
- Potassium.
- Any liver result (ALT, AST, GGT) or kidney result (creatinine, eGFR).
- Any urgent result: no supplement at all, the doctor message only.
- Under-18s: food first only, plus "Ask a parent and your doctor".

**Clash checker** (My supplements):
- **Vitamin D:** more than one product taking the total over 4,000 IU.
- **Vitamin A:** the total across products over 3,000 µg RAE (10,000 IU). Source: NIH ODS, EFSA.
- **Iron with calcium:** space them 2 hours apart. Source: NIH ODS.
- **Iron with tea or coffee:** keep them an hour away. Source: Hurrell 1999.
- **Biotin:** stop 2–3 days before a thyroid test, when a blood test is due. Source: FDA.
- **St John's wort and grapefruit:** "check with your pharmacist". Source: NIH NCCIH, FDA.
- **Stimulants:** pre-workout plus caffeine counted together (400 mg/day, EFSA), and no stimulant in the evening.
  Source: Drake 2013.
- **The user's own stack plus the app's suggestion over a UL:** flagged on the blood card, with the room left.

**Wording:**
- Supplements "support" or "help top up", never "treat", "cure" or "fix".
- No brand names.
- `supplementsCommercialLink` is `null`: a partner shop can be added later with a clear "partner" label. It is off by
  default.

## Hormone tracking [J]

- Read from Apple Health: ovulation test, progesterone test (iOS 15.4+), pregnancy test (read only, used only to pause
  cycle-phase information), basal body temperature and sleeping wrist temperature.
- Home strips (LH, PdG) can be typed in by day. A typed result wins over Apple Health for the same day.
- The cycle page marks the days with a positive LH test and a confirmed progesterone rise. A rise counts as confirmed
  by a PdG strip, or by basal temperature up ≥ 0.2 °C for 3 days, 3–12 days after LH.
- **Design change for QK to sign off.** The "likely ovulation window" (the day of the positive LH test plus 2 days) is
  an estimate. The existing LH log was built as "not interpreted". The window always says it is not contraception,
  and it never uses the words "safe days", "fertile days" or anything about planning or preventing pregnancy.
  Fertility questions get "talk to your doctor".
- "Your patterns" compares the 5 days before a period with the rest of the cycle, over 3 or more cycles. It covers
  sleep, resting HR, HRV, wrist temperature, symptoms and training feel. It never estimates hormone levels: a guard
  (`levelClaim`) is tested over every pattern text.
- Breakouts: there is no symptom source for them yet, so that pattern never appears.

## Sources for the cut-offs

- Ferritin < 30 µg/L as iron deficiency in adults, with 50 used in active people: WHO guideline on ferritin (2020); Sim M et al., *Iron considerations for the athlete*, Eur J Appl Physiol 2019.
- Haemoglobin: WHO haemoglobin thresholds for anaemia (2024).
- Vitamin D 50 nmol/L sufficiency, 75 as the upper target: UK SACN Vitamin D and Health (2016); Endocrine Society guideline (Holick 2011).
- B12 < 148 pmol/L deficient, 148–221 borderline: BSH guideline on cobalamin and folate (Devalia 2014).
- HbA1c 5.7–6.4 % (39–47 mmol/mol) and fasting glucose 5.6–6.9 mmol/L as raised: ADA Standards of Care (2024); NICE PH38.
- Lipids: NICE NG238 (2023) and the ESC/EAS dyslipidaemia guideline (2019); triglycerides ≥ 5.6 mmol/L flagged for review.
- hs-CRP < 1 / 1–3 / > 3 mg/L: AHA/CDC statement (Pearson 2003); CRP > 10 mg/L is not a cardiovascular-risk reading and needs review.
- Omega-3 index 8 %: Harris & von Schacky, Prev Med 2004.
- Thyroid, liver and kidney: lab ranges; urgent limits follow common UK primary-care referral practice (NICE CKS).
- Food choices: NHS Eat Well pages (iron, vitamin D, B12, fats, fibre and sugar).
