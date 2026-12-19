# Health areas audit: hair, skin, longevity, bloods, supplements, family history

14 December 2026. This covers the areas the adaptive audit of 13 December
(`docs/research/adaptive-audit-2026-12-13.md`) left out: hair, skin and longevity were not in it at all, and family
history was listed as "not built". Part 1 is what was found. Part 2 is what was built the same day, and the score after.

## How this was done

Every module was read in full or by its exported rules. Every citation named in the code was looked up in PubMed on
14 December 2026 (PubMed tools, then PubMed's own summary record for the title, journal and DOI). Figures quoted in
code comments were checked against the paper's abstract where the abstract gives them; where it does not, this file
says so. Nothing was cited from memory. The evidence files are:

- `docs/research/family-history-evidence-2026-12-14.md`
- `docs/research/hair-skin-evidence-2026-12-14.md`
- `docs/research/longevity-evidence-2026-12-14.md`
- `docs/research/bloods-trend-evidence-2026-12-14.md`

Marks used everywhere: **[R]** a published study or guideline says it, **[C]** convention, **[J]** our judgement.

## Scoring (the same five questions as the 13 December audit, made explicit)

The earlier audit gave one mark out of 5 without listing its criteria. This one uses the questions that audit was
answering, one point each:

1. **Adapts**: does the feature change with the person's own data, not only with answers given once?
2. **Evidence**: is each rule tied to a verified citation, or plainly marked as convention or judgement?
3. **Safeguards**: unknown stays unknown; no diagnosis, dose or promise; a safety hold wins; private data stays private.
4. **Tests**: a test for each rule, and a check that removing the rule makes a test fail.
5. **Checked in the real world**: has a clinician signed the wording, and is there outcome data from real users?

Point 5 cannot be earned by code. So **4 of 5 is the most code can reach**, and every area below still needs the
sign-offs listed at the end before it can be called 5.

## Summary

| Area | Before | After | What moved it | What still holds it back |
|---|---|---|---|---|
| Family history | 2 | 4 | Guideline-cited doctor list with the test and age; opt-in plan emphasis; blood tests to ask about; opt-in coach sharing; early-heart rule by relative's sex | Doctor to sign every line; UAE (DHA / MOHAP) screening ages not yet used; emphasis and coach sharing not wired into the daily brain and sync (lead) |
| Bloods plan | 3 | 4 | Direction across uploads against the lab's own range, with dates; dated record of what each upload changed; due retests shown; link to family history | "Steady" cut-off is one 5% line for all markers [J]; per-marker values need a clinician; no outcome data |
| Supplements | 3 | 3 | Not changed (audited only) | Dose table needs a dietitian's signature; see findings |
| Supplements: "Check what I take" (new, later the same day) | none | 4 | New review of what the person already takes, from a fixed evidence table (47 PubMed records, abstracts read); stacked totals against upper levels; unknown stays "can't assess" | Pharmacist and dietitian signature; zinc and magnesium upper levels come from secondary sources; not yet mounted on a screen |
| Hair | 2 | 4 | Today's focus from sleep, Body stress, food, sun, heat, cycle and blood results; false-discovery control on patterns; zinc; cited red flags | Dermatologist to sign; comb count is self-measured |
| Skin | 2 | 4 | The same, plus false-discovery control on the three pattern engines | Dermatologist to sign; UV is a clear-sky estimate |
| Longevity: weakest-lever advice | 2 | 4 | Five levers with citations, unknown never picked, safety hold, sleep regularity added | Scoring lines are [J]; fitness lever is strict (see findings) |
| Longevity: Fitness Age | 3 | 3 | Range function written and tested, but the screen is not in this helper's files | Wrong citation in `js/fitnessage.js`; range not shown yet (exact lines in the report) |
| Longevity: Healthspan score | 2 | 3 | Relabelled as our own summary; range added; every figure checked | Not shown on any screen; weights and bands are [J] |
| Longevity: Body age / "Know your biology" tiles | 3 | 3 | Audited only (`js/biology.js` is not in this helper's files) | See findings |

## Part 1: what was found

### Family history (`js/family.js`, `js/family-ui.js`)

It existed (built 12 December) but was narrow.

- **Adapts from:** the person's own list of relatives. It only produced a short "mention it to your doctor" list.
- **Evidence:** none cited. No guideline, test or age was named.
- **Gaps:** no stroke, cholesterol, osteoporosis or depression. Heart and stroke were one entry. Ages were "before 50"
  or "50 or older", which cannot express the guideline line (a father or brother before 55, a mother or sister
  before 65). No plan emphasis. No list of blood tests. No way to share with a coach even by choice.
- **Safeguards (good, kept):** adults only; "none", "don't know" and "prefer not to say" stored as three different
  states; nothing synced; a wording test that bans "you have", "risk of", "likely to".
- **Tests:** 28 checks, all on the narrow version.

### Bloods plan (`js/bloodsplan.js`, `js/bloods-ui.js`, `js/bloodsplan-ui.js`)

- **Adapts from:** each upload, against the lab's own range. Adds and removes food, training and recovery changes;
  holds harder training for 7 days after an urgent result; retest dates.
- **Evidence:** rule sources are in `js/bloods-rules.js` (not re-audited line by line here; the 13 December review did).
- **Gaps:** the only trend was an arrow against the last result (up / down / same at 2%), which does not say whether
  up is good. No view across three or more uploads. The record of plan changes was the last 10 cards only, so "what
  changed because of my March result" was lost. A retest whose date had passed was not shown on the Bloods screen.
  No link to family history.
- **Safeguards (good, kept):** no lab range → no plan change; ferritin is private and never changes the plan; no iron
  is suggested or dosed anywhere.

### Supplements (`js/supplements.js`), audited, not changed

- **Adapts from:** blood results (through `getBloodsSignals`, ferritin excluded), declared conditions and medicines.
- **Safeguards:** food first; a dose only for an adult with no declared condition, medicine or pregnancy; iron,
  hormones and potassium always go to the doctor line. This matches the owner's policy.
- **Finding:** the dose table's upper limits are attributed to NIH and EFSA documents, which are not in PubMed, so they
  could not be verified with the method used here. They are marked for a dietitian's signature below. No change made.

**Added later on 14 December 2026: "Check what I take"** (`js/suppcheck.js`, `js/suppcheck-ui.js`, `tests/suppcheck.test.mjs`,
evidence in `docs/research/supplement-check-evidence-2026-12-14.md`). The older guide and its dose table above are
unchanged and keep their score of 3. The new check suggests nothing: it reviews what the person already takes and gives
each ingredient one verdict from a fixed table. What adapts from what: the reason the person gives, training logged,
vegetarian and low-sun answers, a low vitamin D blood result, the food log (protein per kg, fish days, vitamin and
mineral figures where the app has them), declared conditions and medicines, age and pregnancy. Safeguards: iron is
always "doctor"; under 18, pregnancy and age-unknown are "doctor" for everything; a label photo is not judged until
confirmed; an ingredient or reason without a checked study is "can't assess". Where it differs from the older guide
(omega-3, vitamin B6, vitamin D) is listed in section 8 of the evidence file for the owner to decide.

### Hair (`js/hair.js`, `js/hair-ui.js`)

- **Adapts from:** answers given once (scalp, type, styling, concerns), region, and whether food has been far under
  target. Patterns from the weekly comb count against cycle week, food and sleep or stress.
- **Gaps:** nothing changed day to day. Zinc results were ignored. No link to sun, heat or Body stress. The doctor
  lines had no sources. **The patterns had a minimum amount of data but no test for chance:** with three comparisons
  per person, many people would be shown a "pattern" that is noise.
- **Evidence:** the care cards cite dermatology bodies by name (kept). No PMIDs anywhere.

### Skin (`js/skin.js`, `js/skinroutine.js`, `js/skincheck.js`, `js/beauty/patterns.js`)

- **Adapts from:** skin type and concerns, the photo check's zones, a clear-sky UV estimate from the sun's height.
- **Gaps:** the same chance problem, three times over: `patternLinks` compares up to 5 factors against every sign
  (often 15 or more comparisons), `cyclePattern` one per sign, `feelPatterns` five. None allowed for that. The
  doctor lines had no sources. Sleep, stress, heat and cycle did not change what the screen said today.
- **Good, kept:** "Cosmetic guidance, not a diagnosis"; no hydration number; water evidence described as limited.

### Longevity

| Sub-feature | File | Finding |
|---|---|---|
| Fitness Age | `js/fitnessage.js` (not this helper's) | **Wrong citation.** The comment gives the reference table to "Aspenes et al. 2011" with DOI `10.1371/journal.pone.0064319`. That DOI is Loe 2013 (PMID 23691196, 3,816 adults). Its abstract confirms 54.4 (men) and 43.0 (women) for ages 20–29, which match the table. Aspenes 2011 (PMID 21228724) is a different paper. The numbers are right; the name is wrong. Also: **no range is shown**, though the model's published standard error is about 5 to 6 mL/kg/min, which moves fitness age by many years. |
| Healthspan fitness score | `js/longevity.js` | Every effect size in the header matches its paper's abstract (checked today). The six weights, all bands and the "85 is fine" line are our judgement; the code said "provisional" but not plainly. **The score is not shown on any screen** (only tests, `js/knowledge.js`, `js/lgnext.js` and a simulator read it). |
| Next action | `js/longevity.js` `nextAction` | Picked the lowest of six domains, with no citations, no handling of missing data beyond skipping, and no safety hold. Sleep regularity was not a lever. Not shown on any screen either. |
| "Know your biology" tiles and "Your next step" | `js/biology.js`, `js/lgnext.js` (not this helper's) | Tiles show the person's own latest reading and an arrow. No age estimate is made here apart from Fitness Age. The recheck intervals in `lgnext.js` (30, 14, 21, 28, 90 days) carry no source: they should be marked [J]. |
| Body age | none found | No "body age" or "biological age" figure is computed anywhere in the app. Good: nothing to remove. |
| Grip | `js/longevity.js` | Collected, never used. |

## Part 2: what was built

### a) Family history

- Conditions now: heart, stroke, type 2 and other diabetes, high blood pressure, high cholesterol (with "inherited
  kind"), breast, ovarian, bowel and prostate cancer, osteoporosis, thyroid, PCOS, depression, thalassaemia.
- Age bands now allow the guideline line: before 50, 50–54, 55–59, 60–64, 65 or over, not sure. The relative's sex is
  asked only when the role does not give it. Unknown age or sex is **never** counted as "early".
- **Doctor list:** each line has the plain text, the usual check, when it usually starts, and the guideline behind it.
  Where no guideline gives a test for relatives (PCOS, thyroid, thalassaemia, type 1 diabetes) it says so.
- **Plan emphasis:** off until the person switches it on. General advice only (150 minutes of movement, fibre, salt
  and vegetables, a yearly blood pressure check, weight-bearing work, calcium and protein foods, a daily walk). It
  never changes a target, and a safety hold removes every training line.
- **Blood tests to ask about:** HbA1c, glucose, lipids, TSH. Never ferritin.
- **Coach:** `forCoach()` returns nothing unless the person switches sharing on, and then condition names only.
  Using it for tips does not share it.
- **Under 18:** nothing at all, even if data is forced in.

### b) Bloods

- `trajectory()`: improving, steady, worsening or "changed side", judged only against the range the lab printed, with
  both dates in the sentence. No lab range → "needs the lab's range" and no direction. Hormones taken in different
  cycle phases are not compared. **No forecast of a future value.**
- `planHistory()`: a dated record of what each upload added, removed, or sent to the doctor (60 kept).
- `retestList()`: due retests first; a newer result clears them.
- `familyLink()`: joins the family note's tests with saved results, on the phone only.

### c) Hair and skin

- `js/beauty/focus.js`: today's focus from the app's own logs. Missing input → no card, listed as "not known today".
- Blood results (ferritin, vitamin D, TSH, zinc): "ask your doctor" only, never iron, never a dose; not for under-18s.
- **False-discovery control** (Benjamini–Hochberg, q = 0.05, the same as the daily brain) on all four pattern
  engines. A test on random data for 300 people now shows almost no "clear" patterns.
- Red flags: every line has a source or is marked convention, and says "see a dermatologist".
- What studies did not find is shown: water and hair, cycle phase and hair, exercise "cleansing" pores.

### d) Longevity

- Five levers with sources; the weakest one **with data** is picked; unknown levers are listed, never picked and
  never counted as fine; a safety hold removes training levers. Shown on the Longevity screen.
- Sleep regularity added, using night-to-night variation in logged sleep hours as a stand-in [J].
- Score: relabelled as our own summary, with a range for missing checks.
- `fitnessAgeRange()`: the published standard error turned into an age range. Written and tested; needs two lines in
  `js/fitage-ui.js` (not this helper's file) to appear.

## Findings worth the owner's attention

1. **The fitness lever is strict.** In the existing scoring, a fitness age equal to real age scores 60 of 100, and
   "fine" is 85, which needs a fitness age about 6 years younger. So for most people with a Fitness Age result,
   fitness will be picked as the lever. That is defensible (fitness has the strongest evidence), but it is a
   judgement the coach should confirm.
2. **Sleep regularity is a stand-in.** The study measured it with a wrist sensor. The app uses how much logged sleep
   hours vary. If wearable bed and wake times are available, use those.
3. **Guideline ages are American and European.** The doctor list says so on the screen. UAE screening ages (DHA,
   MOHAP) should replace them once a clinician supplies them.
4. **Family history changes nothing unless switched on,** and nothing reaches the daily brain until the lead wires
   `getFamilySignals()`. The screen shows the emphasis lines today.

## To sign

**Doctor (GP or physician)**
- Every line of the family doctor list: text, check, age and source (`js/family.js` `doctorList`).
- The early-heart rule (first-degree man before 55, woman before 65) and the decision not to count unknown age.
- UAE screening ages to replace the American and European ones.
- The blood tests suggested per family condition (`ASK` in `js/family.js`).
- Bloods direction wording, and per-marker "steady" cut-offs to replace the single 5% line (`TRAJ` in `js/bloodsplan.js`).
- The depression line and its "two weeks" wording.

**Dermatologist**
- Every hair and skin doctor line and its source (`RED_FLAG_SOURCES` in `js/beauty/focus.js`).
- Every "today's focus" card, its evidence level and its cut-offs (`CUT` in `js/beauty/focus.js`).
- The "what studies did not find" lines.
- The sentence used when a blood result is outside range.

**Dietitian**
- Family emphasis food lines (fibre, salt and vegetables, calcium and protein foods).
- Hair food cards (protein at each meal, iron-rich food, never tablets).
- The supplements dose table and its upper limits (`js/supplements.js`), not verifiable in PubMed.

**Coach (QK)**
- The five longevity levers, their advice lines, and the strict fitness line (finding 1).
- The weights and bands of the Healthspan score, or a decision to retire it since no screen shows it.
- Push-up targets by age and sex (`pushupTarget`).
