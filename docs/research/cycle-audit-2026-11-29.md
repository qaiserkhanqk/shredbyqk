# Cycle feature audit: competitors, evidence, gaps, overclaims, clinical sign-off

**Date:** 2026-11-29. **Scope:** `js/cycle/*`, `js/onboarding.js`, `CYCLE.md`, `docs/cycle-*.md`. **Read-only audit.** No code was changed.

**How to read this:**
- Competitor facts come from public sources. Many were already gathered, with URLs, in `docs/competitor-research-2026-11-27.md` (16 products). Those are re-cited here, not re-researched. Facts that are new on 2026-11-29 have fresh URLs.
- Nobody installed or used the competitor apps for this audit. "Not found" means not found in public sources.
- Competitor accuracy figures measure **different things** (ovulation day against LH, contraceptive failure, user surveys) on **their** populations. They cannot be compared with our period-start figure, and must never be quoted as ours.
- "Our app" means the prototype as coded: off by default, synthetic data only, not deployed to real users.

---

## 1. What our app does today (from the code)

| Area | What the code does | Where |
|---|---|---|
| Next-period date | Last start + median of the last 6 or fewer usable cycles. No 28-day default. No date before 1 completed cycle. | `predict.js` (`dates-only-2.0.0`) |
| Range | Date ± 1.20 × her cycle-length SD, shrunk toward a population SD of 2.94 days (worth 3 cycles). Tuned on 44 Marquette women; the next start fell inside it **83.5%** of the time in 100 held-out women. States: none, early, estimate, variable (spread over 9 days), too_variable (over 20 days, no range), stale, paused, plus an overdue flag. | `predict.js`, `docs/design-comparison-marquette.md` |
| Band/temperature estimate | A second card, never instead of the dates-only one, behind the `temperatureEstimate` flag. Strict eligibility (recent data, same device and firmware, 2 or more past rises). **Synthetic evidence only.** | `adjust.js`, `tempshift.js` |
| Symptom logging | Opt-in categories: pain, energy, mood, cravings, sleep, appetite, bloating, breasts, headache, training feel, plus pregnancy, postpartum and midlife sets. Missing means unknown. **There is no flow or heaviness category for ordinary periods.** | `model.js` CATEGORIES |
| Patterns | Personal patterns (3 or more cycles, 75% or more). A premenstrual rule described as C-PASS, needing 3 cycles. | `patterns.js`, `premenstrual.js` |
| Phase education | Shows menstruation only when it is logged. Shows "possibly after ovulation" only from a retrospective temperature rise (research flag). Otherwise "Not enough data". No day-14 rule. No training or nutrition advice by phase. | `phase.js` |
| Life stages | Pregnancy (due date: from her clinician, or LMP + 280), postpartum, pregnancy ended, and perimenopause/menopause descriptions based on STRAW+10. | `pregnancy.js`, `midlife.js` |
| Companion (Zara) | At most one check-in a day on period days 1–3 and around the range. Saves only what she taps. Silent in pregnancy. Neutral notification text. | `companion.js` |
| Warning signs | **Static lists** in the comfort card (pain), midlife, pregnancy and postpartum. Data-driven alerts exist only for postpartum heavy bleeding, pregnancy symptoms and bleeding after 12 months without a period. | `comfort.js`, `midlife.js`, `pregnancy.js` |
| Privacy | AES-GCM-256 at rest with a non-extractable key. No upload, analytics or sharing. Per-scope consent. Export and delete. | `store.js`, `model.js` |
| Under 18 | Period tracking can never be turned on (product owner, 2026-11-27). | `onboarding.js` |
| Doctor summary | Plain text of her own entries, built only when she asks. | `summary.js` |

---

## 2. Comparison table, feature by feature

Key: ✓ = present · ~ = partial or limited · ✗ = not present or not found · (R) = regulated feature.

| Feature | **Shred (prototype)** | Flo | Clue | Natural Cycles | Stardust | Apple Cycle Tracking | Oura | WHOOP |
|---|---|---|---|---|---|---|---|---|
| Next-period method | Median of own last ≤6 cycles; calibrated range | ML model, "400+ inputs" (vendor) [1] | Own algorithm; Clue Plus "advanced predictions" [2] | Ovulation detected from temperature + her average luteal length; updates once ovulation is detected [3] | Forecasts; method not published [4] | Logged history + Watch heart rate; wrist temperature "improve[s] period predictions" [5] | Temperature + heart signals + logs [6] | Phase estimates; community report of an 8–13 day count-back [7] |
| Published period-prediction accuracy | Own test: Marquette, 83.5% range coverage held out; ~2.2-day average error. One dataset, regular-cycling NFP users | None peer-reviewed. "90% say accurate" (survey); vendor says irregular-cycle error fell 5.6→2.6 days [1] | None found for periods | None found for next period [3] | None found | None found for periods | Company claim "more than twice as accurate", no peer-reviewed numbers [6] | None found [7] |
| Ovulation / fertile window | ✗ by design (retrospective rise behind a research flag) | ✓ calendar-based | ✓ conception (R in US for Birth Control, 2021; availability unclear) [2] | ✓ (R) FDA De Novo 2018 [3] | ~ | ✓ retrospective; 80% within ±2 days of LH, MAE 1.59 days in ongoing cycles (Apple-funded) [8] | ✓ ovulation MAE 1.18 days vs 1.70 calendar (company-authored); worse in irregular cycles [9] | ~ estimate |
| Shows uncertainty range | ✓ with stated coverage | ✗ single date (reported) | ~ | ~ | ✗ | ~ | ~ | ✗ |
| "Not enough data" / refuses when too variable | ✓ | ✗ | ✗ found | ~ | ✗ | ~ | ~ | ✗ |
| Uses wearable temperature | ~ built, synthetic only, off | Planned 2027 via Google [1] | ~ Oura partner offer [2] | ✓ (R) thermometer, NC° Band, Oura, Apple, Samsung, Garmin, WHOOP [3] | ✗ | ✓ Series 8+ [5] | ✓ | ✓ |
| LH test input | ~ recorded only, not used | ✗ found | ✗ found | ✓ optional [3] | ✗ | ✗ found | ✗ found | ✗ found |
| Symptom logging | ✓ opt-in, many categories | ✓ extensive | ✓ extensive | ✓ | ✓ | ✓ | ✓ tags | ✓ journal |
| **Flow / heaviness logging** | **✗ (only postpartum)** | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| **Data-driven cycle alerts (irregular, infrequent, prolonged, spotting)** | **✗** | ✗ found | ✗ found | ~ perimenopause stage | ✗ | ✓ 6-month deviation checks; irregular = 17+ day spread; infrequent = 1–2 periods in 6 months; persistent spotting = 2+ cycles [5][10] | ~ | ✗ |
| Phase education | ✓ honest, abstains | ✓ | ✓ | ✓ | ✓ + astrology [4] | ~ | ✓ | ✓ |
| Training/recovery advice by phase | ✗ by design (training-feel logging only) | ✗ found | ✗ | ✗ | ✗ | ✗ | ✗ found | ✓ phase-based strain and sleep [7] |
| Premenstrual / PMDD pattern | ✓ C-PASS-style rule (flag) | ~ symptom checker (unverified) | ✓ patterns | ✗ | ✓ PMS forecast | ✗ | ✗ | ✓ symptom predictions |
| Pregnancy mode | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Postpartum | ✓ | ✗ found | ✗ found | ✓ | ✗ | ~ lactation factor | ✗ found | ✓ toggle |
| Perimenopause/menopause | ✓ STRAW+10 descriptions | ✓ score | ✓ | ✓ stage estimate | ✗ | ~ deviation alerts at 40+ [10] | ✓ MRS check-in | ✓ toggle |
| Companion / AI | Zara: scripted, one check-in a day, no AI | AI Health Assistant (premium) | ✗ | ✗ | ✗ | ✗ | AI Advisor | AI coaching |
| Doctor report | ✓ text, on request | ✓ premium | ✗ found | ✗ found | ✗ | ✓ 12-month PDF [10] | ✓ perimenopause report | ✗ found |
| Partner/friend sharing | ✗ by design | ✓ Flo for Partners | ✗ | ~ | ✓ | ~ | ✗ | ✗ |
| Teen use | ✗ under 18 blocked | ~ store says teens | ✗ found | ✗ (17+) | ✗ found | ✗ found | ✗ | ✗ (labs 18+) |
| Privacy model | On-device only, encrypted, no account | Cloud; FTC order 2021; $59.5M settlements; 2025 Meta verdict [1] | Cloud, GDPR [2] | Cloud, GDPR, "Go Anonymous" [3] | Disputed E2EE claims (2022) [4] | E2EE in iCloud [5] | Cloud; 2025 trust controversy [6] | Cloud |
| Contraception | ✗ by design | ✗ (trial running) | (R) 2021, uncertain | (R) | ✗ | ✗ | via NC | via NC |

Sources for the table: [1] Flo section of `docs/competitor-research-2026-11-27.md` (https://flo.health/flo-accuracy ; https://indatalabs.com/resources/neural-network-implementation-in-healthcare-app ; https://www.ftc.gov/news-events/news/press-releases/2021/06/ftc-finalizes-order-flo-health-fertility-tracking-app-shared-sensitive-health-data-facebook-google ; https://www.labaton.com/cases/frasco-v-flo-health-inc). [2] https://www.accessdata.fda.gov/scripts/cdrh/cfdocs/cfpmn/pmn.cfm?ID=K193330 ; https://support.helloclue.com/hc/en-us/articles/115005209543-What-is-Clue-Plus. [3] https://help.naturalcycles.com/hc/en-us/articles/11832827233565-How-Natural-Cycles-predicts-your-next-period ; https://www.fda.gov/NewsEvents/Newsroom/PressAnnouncements/ucm616511.htm. [4] https://www.bustle.com/wellness/stardust-app-review-period-tracking-astrology ; https://techcrunch.com/2022/06/27/stardust-period-tracker-phone-number. [5] https://support.apple.com/120356 ; https://support.apple.com/102651. [6] https://ouraring.com/blog/inside-the-ring-fertile-window/ ; https://fortune.com/2025/09/09/oura-ceo-tom-hale-data-privacy-oura-ring-defense-department-palantir/. [7] https://www.whoop.com/us/en/thelocker/whoop-feature-menstrual-cycle-coaching ; https://www.community.whoop.com/t/how-does-whoop-calculate-the-other-phases-of-my-menstrual-cycle/401. [8] Apple/Harvard, Human Reproduction 2025, doi 10.1093/humrep/deaf005. [9] https://jmir.org/2025/1/e60667/PDF (the paper says it performed significantly worse in irregular cycles; Oura's blog frames this differently: https://ouraring.com/blog/oura-ovulation-detection-algorithm-validation-study/). [10] Apple deviation definitions as reported from Apple's materials: https://www.apple.com/newsroom/2023/03/findings-from-apple-womens-health-study-advance-science-around-menstrual-cycles ; HealthKit types https://developer.apple.com/documentation/healthkit/hkcategorytypeidentifier/irregularmenstrualcycles.md. Apple's support page lists "irregular cycles, infrequent periods, prolonged periods, or persistent spotting" but not the definitions; Apple's "prolonged" threshold was not found.

### What users value (independent and company evidence)
- **Prediction comes first.** In a JMIR 2024 study of 692 millennial and Gen Z users, 62.3% used period trackers mainly to predict their next cycle: https://jmir.org/2024/1/e53146/PDF
- **Predictions and symptom tracking.** In a 2023 survey of 2,212 Flo subscribers, period, fertile-day and ovulation predictions plus symptom tracking were the top 3 components users credited for their cycle knowledge. This is a company-sample survey: https://mhealth.jmir.org/2023/1/e40427
- **Users want ranges and honesty.** Epstein et al., CHI 2017 (2,000 app reviews, 687 surveyed, 12 interviewed):
  - predictions were not accurate or flexible enough for irregular periods;
  - users preferred functional displays that give **prediction ranges**;
  - users disliked pink, flowery design;
  - apps ignored life stages.
  https://homes.cs.washington.edu/~jfogarty/publications/chi2017-menstrualtracking.pdf
- **Privacy worry rarely leads to action.** 60% saw greater privacy risk after Roe, but fewer than 10% acted (Duke, CHI 2024, n=183): https://today.duke.edu/2024/05/data-privacy-post-roe-era
- **Use is rising.** App use rose from 37% to 45% after Dobbs (about 23,000 women, 5 US states): https://news.osu.edu/fertility-tracking-has-increased-in-some-states-post-dobbs/
- **Our position:** this evidence supports our core (a range, honesty, life stages, privacy). Our two biggest table gaps, flow logging and alerts, are things every serious competitor or Apple has.

---

## 3. Evidence on cycle-phase training and nutrition

| Claim | Supportable? | Evidence |
|---|---|---|
| Performance is, on average, a little lower in the early follicular phase | **Only as "trivial, low-quality evidence".** | McNulty 2020, Sports Med 50:1813 (78 studies): ES −0.06 (95% CrI −0.16 to 0.04), evidence quality "low"; recommends a personalised approach, not general guidance. https://pmc.ncbi.nlm.nih.gov/articles/PMC7497427/ |
| Phase affects strength or hypertrophy adaptations | **Not established.** | Colenso-Semple 2023 umbrella review: reviews disagree, methods are poor; "premature to conclude" that hormone fluctuations affect performance or adaptation. https://pmc.ncbi.nlm.nih.gov/articles/PMC10076834 |
| Strength is higher in the late follicular phase | **Weak.** Few studies per comparison. | Niering 2024 (*Sports*, 22 studies): isometric SMD 0.60 from 7 studies, dynamic 0.14 from 3. https://pubmed.ncbi.nlm.nih.gov/38251305/ |
| Follicular-phase-based training beats luteal | **Hypothesis only.** | Kissow 2022, Sports Med critical (not systematic) review: https://pubmed.ncbi.nlm.nih.gov/37033884/ (record as returned by search; check the PMID). |
| Phase-based prescription for athletes | **No consensus.** UEFA 2025: the link between phase and performance or injury is inconclusive, though tracking can support wellbeing. World Rugby advises individualised over phase-based approaches. | https://doaj.org/article/c864dfcf85c440d7879ccff06db042c9 ; https://passport.world.rugby/conditioning-for-rugby/advanced-conditioning-for-female-rugby-players/the-menstrual-cycle-what-coaches-need-to-know/implications-for-coaches/ |
| Appetite and energy intake rise in the luteal phase | **Descriptive only.** Meta-analysis: SMD 0.69, about 168 kcal/day more in the luteal phase. Not a basis for advice. | Tucker 2024, Nutr Rev 83(3): https://pubmed.ncbi.nlm.nih.gov/39008822/ |
| "Cycle syncing" (four-phase diet and exercise) | **Not supported.** Popular content, no scientific consensus. | https://www.ncbi.nlm.nih.gov/pmc/articles/PMC12204122/ |

**Verdict:** our current design is right: no phase prescriptions, and training feel logged as her own pattern. The only supportable copy is roughly: "On average, studies find little or no difference across the cycle. How *you* feel matters more, so log it and we'll show your own pattern." WHOOP's phase-based strain coaching goes beyond this evidence. That is not a gap for us to copy.

---

## 4. Red flags worth surfacing ("talk to a doctor", never a diagnosis)

| Signal from her logs | Published threshold | Source | Our app today |
|---|---|---|---|
| Cycles often short or long | FIGO normal frequency 24–38 days. The PCOS guideline treats as irregular, from 3 years after menarche: cycles <21 or >35 days, or <8 cycles a year | FIGO 2018, Munro et al. doi 10.1002/ijgo.12666 (secondary summary https://amboss.com/us/knowledge/abnormal-uterine-bleeding); PCOS guideline 2023 https://bridges.monash.edu/articles/online_resource/International_Evidence-based_Guideline_for_the_Assessment_and_Management_of_Polycystic_Ovary_Syndrome_2023/24003834 | ✗ No alert. Cycles outside 15–90 days are only marked "check this". |
| Very variable cycles | FIGO: spread of 7–9 days or less is regular, more is irregular. Apple alerts at a 17-day spread | FIGO as above; Apple [10] | ~ Labelled "variable" (>9) or "too variable" (>20), with no talk-to-a-doctor line |
| No period for a long time | Secondary amenorrhoea: no period for 3 months (previously regular) or 6 months (irregular), when not pregnant. ACOG CO 651 (adolescents): 90 days, even once, is abnormal | https://www.ncbi.nlm.nih.gov/books/NBK431055/ ; https://pubmed.ncbi.nlm.nih.gov/26595586/ | ~ "stale" or overdue states only. No "if you could be pregnant, a test can tell you; if not, talk to a doctor" |
| Long periods | FIGO: more than 8 days is prolonged | FIGO as above | ✗ |
| Heavy bleeding | NICE NG88: blood loss that interferes with physical, social, emotional or material quality of life. Recognise its impact; it is her judgement | https://www.nice.org.uk/guidance/ng88/chapter/Recommendations | ✗ **No flow logging**; heavy bleeding appears only in static lists |
| Bleeding between periods or after sex; persistent spotting | Apple: spotting in 2+ cycles in 6 months. Intermenstrual and postcoital bleeding are standard reasons for review | Apple [10]; comfort.js already lists them | ~ Spotting is logged but never summarised |
| Period pain affecting daily life, chronic pelvic pain, deep pain with sex, cyclical bowel pain | NICE NG73: suspect endometriosis with one or more of these, **including in people aged 17 or under** | https://www.nice.org.uk/guidance/ng73/chapter/Recommendations | ~ Pain severity only. No "did it stop your usual activities?" question; no pattern alert |
| Signs of PCOS | Irregular cycles plus hyperandrogenism (acne, excess hair), assessed by a clinician | PCOS guideline 2023 as above | ✗ (correctly no diagnosis; no prompt either) |
| Bleeding 12+ months after the last period | Needs checking | `midlife.js` (STRAW+10) | ✓ |
| Postpartum heavy bleeding | Soaking a pad in an hour or less: urgent | `pregnancy.js` | ✓ but the emergency numbers are wrong for the UAE (see section 6) |

---

## 5. Accuracy improvements possible on a phone

1. **Update the range as the cycle goes on.** Today the range is fixed at the last start. Once the start of the range passes with no period, the real distribution shifts. Li et al. (JAMIA 2021, 186,000 users, 2M+ cycles) found that models updated as the cycle progresses beat mean, median and neural baselines, and the gain grows through the cycle: https://pubmed.ncbi.nlm.nih.gov/34534312/ ; https://pmc.ncbi.nlm.nih.gov/articles/PMC8714275. **Cheap:** recompute the range from her own distribution, truncated at today. Validate on Marquette.
2. **Model missed logs explicitly.** The same paper models the probability that a period was skipped in tracking, which matters most for accuracy. We already ask "did you miss logging one?". A probabilistic version would handle people who never answer.
3. **Report coverage by subgroup.** We publish 83.5% overall. Coverage for "variable" cycles and for 1–2 cycle histories is what users need, and the Marquette population (US natural-family-planning users, fairly regular 18–54-day cycles, per `docs/real-data-eval-marquette.md`) is not our population.
4. **A second dataset.** mcPHASES (PhysioNet 2025, restricted access): 42 people over two 3-month blocks, with hormones (including LH), skin temperature and HRV: https://physionet.org/content/mcphases/. It is small, but it is the only public dataset that can test the LH and temperature paths against hormone-defined phases. It needs a data use agreement.
5. **LH tests to time the next period.** Once ovulation is located, the period follows the luteal phase. Natural Cycles does exactly this [3]. Caveats:
   - The luteal phase is 12.4 days on average but ranges 7–17 (Bull 2019, https://pubmed.ncbi.nlm.nih.gov/31482137/), so we should use her own luteal length, not a population one.
   - A single positive LH test best predicts ovulation within 24 h. False positives rise later in the cycle (Leiva 2017, 283 ultrasound-checked cycles: https://pmc.ncbi.nlm.nih.gov/articles/PMC5712333).
   - Keep it research-flagged until it is tested on mcPHASES.
6. **Wearable temperature.** It is good for confirming ovulation *afterwards* (Apple MAE 1.22 days in completed cycles [8]; Oura [9]). But **no independent study was found** that measures how much it improves next-period error over a dates-only baseline. Wrist skin temperature has low specificity (0.26, Zhu 2021, `docs/cycle-evidence-register.md` E6). Keep our band card secondary and unvalidated until the validation plan's Q2 is met. Accuracy falls in irregular cycles (Oura JMIR 2025; Luo 2025, register E9).
7. **Irregular cycles.** Keep refusing (too_variable). Add the "talk to a doctor" path from section 4 so that refusing points somewhere useful. Apple's 17-day spread and FIGO's 8–10 days give the bounds.

---

## 6. Ranked gap list (what to add or change)

| # | Change | Why | Source |
|---|---|---|---|
| 1 | **Fix the UAE emergency numbers.** `pregnancy.js:29` says "999 in the UK, 911 in the US". In the UAE, ambulance is **998** and police 999; 112 does not work. Use the user's region or show UAE numbers. | Safety copy that gives the wrong number in our launch market. | https://u.ae/en/information-and-services/justice-safety-and-the-law/handling-emergencies |
| 2 | **Add flow/heaviness logging** for ordinary periods (light, medium, heavy, very heavy), plus NICE NG88's question: "Did your bleeding get in the way of your day?" | Every competitor has it. It is the input for every bleeding red flag. Heavy bleeding is currently invisible outside postpartum. | NICE NG88 |
| 3 | **Data-driven "worth talking to a doctor" checks**, Apple-style, after 6 months of logs: cycles often outside 24–38 days (or <21 / >35); spread over 9 days repeatedly; no period for 90 days when not pregnant; periods over 8 days; spotting in 2+ cycles; heavy flow that disrupts her day; pain that stops usual activities in 2+ cycles. Phrase as "worth mentioning to a doctor", never as a condition name. Off with hormonal contraception, pregnancy or postpartum, as Apple does. Add the findings to the doctor summary. | The biggest clinical value a tracker gives, and Apple's precedent. Our states (variable, stale, overdue) already detect most of these silently. | FIGO 2018; PCOS guideline 2023; ACOG CO 651; NICE NG73; Apple [5][10] |
| 4 | **Fix the "8 in 10" headline** (`ui.js:252`): say it held in a research group of fairly regular cycles; give (or withhold) coverage for "variable" and "early" states separately. | Overclaim (section 7). | `docs/real-data-eval-marquette.md` |
| 5 | **Pain impact question** ("Did pain stop you doing your usual things?") feeding check #3. | The NICE NG73 trigger is impact, not severity. | NICE NG73 |
| 6 | **Overdue path:** after the range plus N days, add "If there's a chance you're pregnant, a home test can tell you. If not, and it's been 3 months, talk to a doctor." | Standard advice; it closes the dead end in the overdue state without detecting pregnancy. | NBK431055 |
| 7 | **Range that updates through the cycle** (conditional on no period yet). | The proven accuracy gain, and cheap. | Li 2021 JAMIA |
| 8 | **Coverage by subgroup**, and mcPHASES access for a second validation. | Our population differs from Marquette. | physionet.org/content/mcphases |
| 9 | **LH-anchored estimate** (research flag), using her own luteal length. | The NC method; LH logging already exists. | NC help [3]; Bull 2019; Leiva 2017 |
| 10 | **Training-phase evidence card** (optional): "little or no average difference; your own pattern matters". | Users meet "cycle syncing" claims; our honest position is a differentiator. | McNulty 2020; Colenso-Semple 2023 |
| 11 | **Do not add:** phase-based training or nutrition rules, calorie changes by phase, AI chat, partner sharing (privacy), fertile window or contraception. | Evidence (section 3) and regulatory risk (D-013 analogue). | as cited |

---

## 7. Where our app overclaims, or could

1. **"About 8 in 10 periods start inside a range like this"** (bold, `ui.js:252`).
   - The detail text qualifies it, but the bold line does not.
   - The 83.5% comes from one regular-cycling, US natural-family-planning dataset, with 100 held-out women.
   - It is not known for variable cycles, teens (excluded anyway), people after a pregnancy, PCOS or perimenopause.
2. **"The published C-PASS rule"** (`CYCLE.md`, `premenstrual.js`).
   - C-PASS was calibrated for DSM-5 PMDD on Daily Record of Severity of Problems items, rated daily on a 1–6 scale (doi 10.1176/appi.ajp.2016.15121510).
   - The app applies its 30% threshold to 3–4-level app scales and binary "notable" scores, and to physical symptoms.
   - Say "adapted from C-PASS", not "the C-PASS rule".
3. **Ginger "warm drink" citation** (`comfort.js`). The cited 2024 review is of ginger for period pain. Ginger trials generally use measured doses of powder, not tea, so the citation may not support "ginger tea". **Unverified in this audit: the gynaecologists should check the full text.**
4. **"Treatments help"** in the PMDD note. This is broadly consistent with ACOG CPG No. 7 (2023), but it is a treatment-outcome statement in a wellness app. It needs sign-off.
5. **"Possibly after ovulation (estimate)"** from wrist skin temperature. It sits behind a research flag and is hedged, but the source evidence has low specificity (0.26). It should stay off for real users until validated.
6. **Internal competitor scorecard** (`docs/competitor-comparison-2026-11-27.md`).
   - It gives us 4/5 for "next-period estimate", equal to Flo, Oura and Apple, and 5/5 on honesty and privacy, on design alone with zero users.
   - Fine internally. **Must not reach marketing.** Quoting "2.2 days" next to Oura's 1.18 days would compare a period-start error with an ovulation-day error.
7. **"Your answers stay on this phone, encrypted. Nothing is uploaded or shared."**
   - True today.
   - The key lives in the same browser profile. Backups may hold both the key and the data. A planned push server or sync would break the sentence.
   - The privacy notice must keep pace, which is an open item in `CYCLE.md`.
8. **STRAW+10 descriptions** are not valid for some groups (for example after hysterectomy or endometrial ablation, PCOS, or some medicines). The app suppresses them only for the generic "another condition".

Nothing found that claims to treat, cure, diagnose or detect pregnancy. The disclaimers in `predict.js` and `ui.js` are strong.

---

## 8. Items the gynaecologists on the team must sign off

1. **Red-flag thresholds and wording** for check #3: which cycle-length cut-offs (FIGO 24/38 or PCOS 21/35), how many cycles and months before an alert, 90-day vs 3/6-month amenorrhoea, >8-day periods, spotting frequency. Also exclusions: contraception, postpartum, breastfeeding, perimenopause.
2. **Heavy-bleeding categories and the NG88 impact question**, including the "soaking a pad or tampon every hour" wording used in `comfort.js` and `midlife.js`, and any clot-size wording.
3. **Endometriosis-pain prompt** (NICE NG73) and its wording, so that it is not read as a diagnosis.
4. **Overdue / possible-pregnancy wording**, and when to say "talk to a doctor".
5. **Emergency instructions for the UAE** (998), for pregnancy and postpartum warning signs, maternity-unit phrasing, and the pregnancy-loss message.
6. **PMDD note and self-harm line**: the wording, plus a UAE crisis resource (none is given now).
7. **Premenstrual rule** (C-PASS adaptation: 3 cycles, 30% elevation applied to app scales) and whether to call it a "pattern".
8. **Comfort suggestions**: heat, movement, ginger; warning-sign list; "did it help?" ordering.
9. **Midlife mode**: STRAW+10 descriptions, the 60-day and 12-month messages, exclusions, symptom list (MRS-based).
10. **Postpartum timings** (check by 3 weeks and 12 weeks per ACOG CO 736; UAE practice may differ), lochia wording, baby-blues timing.
11. **Phase-education text**, and whether a retrospective temperature "possibly after ovulation" label should ever be shown.
12. **Under-18 exclusion (owner's decision, not re-argued here).** For the record: ACOG CO 651 treats adolescent menstruation as a vital sign, and NICE NG73 explicitly covers people aged 17 and under. The gynaecologists and legal should advise whether a future teen mode is clinically desirable. It would need verified parental consent.
13. **Regulatory boundary:** whether data-driven "talk to a doctor" alerts move the feature toward SaMD under UAE Federal Decree-Law 38/2024. See the D-013 analogue for rehab. Apple ships equivalent alerts as a wellness feature in the US; UAE status is unknown.

---

## 9. Open decisions this touches
- **D-013** (medical-device status) is for rehab, but the same question applies to gap #3. Raise it with the same lawyer.
- No decision in `~/business/decisions.md` covers the cycle feature. The product owner's choices recorded in `CYCLE.md` (calibrated range, age 18+) are treated as settled.
