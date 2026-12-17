# Weight goal and fight-week weight cut: evidence for the rate checker

Research run: 29 November 2026. Researcher: Claude (research subagent).
Sources: PubMed records (abstract or open full text read in this run) and official pages fetched in this run.
Every figure has a PMID with DOI link, or a URL. Where a figure could not be checked against the source, it is listed in section D and marked **NOT VERIFIED** where it appears.

Labels used:
- **TRIAL** = from a trial or meta-analysis.
- **GUIDELINE** = from an official guideline or public health page.
- **EXPERT** = expert opinion, position stand or narrative review, not trial data.
- **SYNTHESIS** = my own band, built from the cited sources. No guideline publishes it in this form.

This document is evidence for product logic. It is not medical advice and makes no claim about treating any condition. All user-facing wording still needs to go through `compliance-checker`.

---

## A. Decision table (code this)

### A1. Important limits of this table

1. **No guideline publishes weekly-loss bands by BMI class.** The bands below are a SYNTHESIS. Each cell cites the evidence it rests on.
2. Guidelines for the general public give the rate in kg, not percent: 0.5 to 1 kg a week (NHS), 1 to 2 lb a week (CDC).
3. Percent-of-body-weight rates come from athlete research (Garthe 2011, Helms 2014, ISSN).
4. The first 1 to 2 weeks of any diet lose extra water and glycogen. Judge the rate on the average over the whole plan, and expect week 1 to read high. (Heymsfield 2011, PMID 20524998; Kreitzman 1992, PMID 1615908.)

### A2. Bands: average weekly loss as % of starting body weight

| Starting BMI | Sustainable | Aggressive | Not advisable without medical supervision |
|---|---|---|---|
| Under 25 | up to 0.7 %/wk | above 0.7 to 1.0 %/wk | above 1.0 %/wk |
| 25 to under 30 | up to 1.0 %/wk **and** up to 1.0 kg/wk | above 1.0 to 1.5 %/wk, or above 1.0 kg/wk | above 1.5 %/wk, or above 1.5 kg/wk |
| 30 to under 35 | up to 1.0 %/wk | above 1.0 to 1.5 %/wk | above 1.5 %/wk, or above 1.5 kg/wk |
| 35 and over | up to 1.0 %/wk | above 1.0 to 1.5 %/wk | above 1.5 %/wk, or above 1.5 kg/wk |

All band edges are SYNTHESIS. Evidence per cell:

**BMI under 25**
- Sustainable up to 0.7 %/wk. TRIAL: athletes losing 0.7 %/wk with strength training gained lean mass (+2.1 %). The faster group (target 1.4 %/wk, achieved 1.0 %/wk) did not. Garthe 2011, PMID 21558571, [DOI](https://doi.org/10.1123/ijsnem.21.2.97).
- Aggressive 0.7 to 1.0 %/wk. EXPERT: 0.5 to 1 %/wk "to maximize muscle retention" in lean physique athletes. Helms 2014, PMID 24864135, [DOI](https://doi.org/10.1186/1550-2783-11-20). EXPERT: "Slower rates of weight loss can better preserve lean mass in leaner subjects." ISSN diets and body composition, Aragon 2017, PMID 28630601, [DOI](https://doi.org/10.1186/s12970-017-0174-y).
- Not advisable above 1.0 %/wk. Above the top of every lean-population range found (Garthe, Helms, ISSN). No source found supports faster loss in lean people.
- Extra rule to consider: do not accept a target weight that puts BMI under 18.5. **NOT VERIFIED in this run** (standard WHO/NHS underweight cut-off, but I did not load the page).

**BMI 25 to under 30**
- Sustainable up to 1.0 %/wk and 1.0 kg/wk. GUIDELINE: "aim to lose 1 to 2lbs, or 0.5 to 1kg, a week" (NHS, reviewed 17 March 2023, https://www.nhs.uk/live-well/healthy-weight/managing-your-weight/tips-to-help-you-lose-weight/). GUIDELINE: "about 1 to 2 pounds a week" (CDC, page dated 17 January 2025, https://www.cdc.gov/healthy-weight-growth/losing-weight/index.html).
- Aggressive above that, up to 1.5 %/wk. Above public guidance. No trial found that tested this band in unsupervised people at BMI 25 to 30.
- Not advisable above 1.5 %/wk or 1.5 kg/wk. TRIAL (meta-analysis, people with obesity): gallstone risk rises steeply above 1.5 kg/wk. Weinsier 1995, PMID 7847427, [DOI](https://doi.org/10.1016/S0002-9343(99)80394-5).

**BMI 30 to under 35, and 35 and over**
- Sustainable up to 1.0 %/wk. TRIAL: DROPLET, mean BMI 37.2, mean weight 107.9 kg, 810 kcal/day formula diet with weekly support, lost 13.3 kg at 3 months. That is about 1.0 kg/wk or about 0.95 %/wk (my arithmetic). Astbury 2018, PMID 30257983, [DOI](https://doi.org/10.1136/bmj.k3760). EXPERT: "The higher the baseline body fat level, the more aggressively the caloric deficit may be imposed." Aragon 2017, PMID 28630601.
- Aggressive 1.0 to 1.5 %/wk. TRIAL: 810 kcal/day formula diet, mean weight 103.2 kg, BMI 37.3, lost 10.7 kg in 8 weeks. That is about 1.3 kg/wk or about 1.3 %/wk (my arithmetic). Christensen 2011, PMID 25586973, [DOI](https://doi.org/10.1111/j.1758-8111.2011.00006.x). TRIAL: rapid arm aimed at 15 % loss in 12 weeks (1.25 %/wk), BMI 30 to 45, in a hospital programme. Purcell 2014, PMID 25459211, [DOI](https://doi.org/10.1016/S2213-8587(14)70200-1). These rates were reached on formula diets inside supervised programmes, not on self-directed diets.
- Not advisable without medical supervision above 1.5 %/wk or 1.5 kg/wk. GUIDELINE/REVIEW: very-low-calorie diets (800 kcal/day or less) average 1.5 to 2.5 kg/wk and are "generally safe when used under proper medical supervision" in people with BMI over 30. National Task Force 1993, PMID 8345648 (no DOI on record). TRIAL (meta-analysis): gallstone risk above 1.5 kg/wk, Weinsier 1995, PMID 7847427.

### A3. Override rules (apply after the % band)

| Rule | Effect | Source |
|---|---|---|
| Loss above 1.5 kg/wk, any BMI | Force "not advisable without medical supervision" | Weinsier 1995, PMID 7847427 (TRIAL, people with obesity) |
| Loss above 1.0 kg/wk and BMI under 30 | Force at least "aggressive" | NHS, CDC pages above (GUIDELINE) |
| Plan implies intake under 800 kcal/day | Force "not advisable without medical supervision" | AHA/ACC/TOS 2013: "medically supervised very-low-calorie diet (often defined as <800 kcal/d)", PMID 24222017, [DOI](https://doi.org/10.1161/01.cir.0000437739.71477.ee) |
| Athlete in training: plan implies intake below resting metabolic rate | Flag | ISSN 2025: "do not drop below the athlete's RMR" (EXPERT), Ricci 2025, PMID 40059405, [DOI](https://doi.org/10.1080/15502783.2025.2467909) |

Worked effect of the 1.5 kg cap: at 150 kg, 1.0 %/wk is already 1.5 kg/wk. So at 150 kg the "aggressive" band disappears and anything above 1.0 %/wk goes straight to "not advisable without medical supervision". At 110 kg the aggressive band is 1.1 to 1.5 kg/wk.

### A4. Calorie levels and floors (question 5)

- GUIDELINE: prescribed intakes are "usually 1200 to 1500 kcal/d for women and 1500 to 1800 kcal/d for men", or a deficit of 500 or 750 kcal/day, or 30 %. Evidence grade High. AHA/ACC/TOS 2013, PMID 24222017. These are prescription ranges. The guideline text I read does not call 1200 or 1500 a "floor".
- The common "never below 1200 women / 1500 men" rule: I could not find a primary source that states it as a hard minimum. See section D. Safe wording: "guidelines usually prescribe 1,200 to 1,500 kcal for women and 1,500 to 1,800 kcal for men".
- GUIDELINE: under 800 kcal/day is a very-low-calorie diet and belongs under medical supervision (AHA/ACC/TOS 2013; Task Force 1993).
- NICE NG246 (2025): direct page returned HTTP 403 in this run. From search-engine extracts of the NICE page only (**PARTLY VERIFIED**): low-energy diets (800 to 1,200 kcal/day) and very-low-energy diets (under 800 kcal/day) only as part of a multicomponent strategy within a specialist service; nutritionally complete; no more than 12 weeks; ongoing support from a registered dietitian or nutritionist; not a long-term strategy. https://www.nice.org.uk/guidance/NG246/chapter/physical-activity-and-diet
- NHS: average needs 2,500 kcal/day for a man, 2,000 for a woman (reviewed 17 April 2023). https://www.nhs.uk/live-well/healthy-weight/managing-your-weight/understanding-calories/

### A5. Protein during energy restriction (question 3)

| Group | Figure | Label | Source |
|---|---|---|---|
| Lean, resistance-trained, in a deficit | 2.3 to 3.1 g/kg **fat-free mass**/day | EXPERT | Aragon 2017, PMID 28630601; Helms 2014, PMID 24864135 (states per kg lean body mass) |
| Resistance-trained, hypocaloric periods | 2.3 to 3.1 g/kg/day | EXPERT | ISSN protein stand, Jäger 2017, PMID 28642676, [DOI](https://doi.org/10.1186/s12970-017-0177-8) |
| Most exercising people (not dieting) | 1.4 to 2.0 g/kg/day | EXPERT | Jäger 2017, PMID 28642676 |
| Combat athletes in fight camp | floor 1.2 to 2.0 g/kg/day (abstract); body text also gives 1.6 to 2.2 g/kg/day | EXPERT | Ricci 2025, PMID 40059405. The paper's ranges are not consistent with each other. |
| Very-low-calorie diets | at least 1 g/kg of ideal body weight/day | REVIEW | Task Force 1993, PMID 8345648 |

Note the unit trap: Aragon and Helms give g per kg of fat-free mass. Jäger gives g per kg body weight.

### A6. "10 kg in 2 to 3 weeks": 80 kg versus 150 kg (question 7)

| | 80 kg person | 150 kg person |
|---|---|---|
| 10 kg in 3 weeks | 3.3 kg/wk = 4.2 %/wk | 3.3 kg/wk = 2.2 %/wk |
| 10 kg in 2 weeks | 5.0 kg/wk = 6.3 %/wk | 5.0 kg/wk = 3.3 %/wk |
| Band | Not advisable (4 to 6 times the lean-population ceiling) | Not advisable without medical supervision (above 1.5 %/wk and above 1.5 kg/wk) |

What the evidence says about composition:
- Energy arithmetic: the usual rule is 3,500 kcal per lb, about 7,700 kcal per kg. Hall 2008, PMID 17848938, [DOI](https://doi.org/10.1038/sj.ijo.0803720). 10 kg of fat is about 77,000 kcal. Over 21 days that is about 3,700 kcal/day of deficit (my arithmetic). That is more than most people burn in a day, so 10 kg of **fat** in 3 weeks is not achievable by diet for an 80 kg person. I did not verify a daily energy expenditure figure for either body size in this run.
- Hall 2008 also shows the rule fits people with more than 30 kg of body fat and overstates the deficit needed per kg in leaner people, because leaner people lose more lean tissue per kg.
- Early loss is partly water. Glycogen is stored with 3 to 4 parts water. Kreitzman 1992, PMID 1615908, [DOI](https://doi.org/10.1093/ajcn/56.1.292S). The first phase of weight loss lasts 4 to 6 weeks with a half-life under 1 week. Heymsfield 2011, PMID 20524998, [DOI](https://doi.org/10.1111/j.1467-789X.2010.00767.x).
- Fastest supervised diet data found: very-low-calorie diets average 1.5 to 2.5 kg/wk (Task Force 1993). That is 4.5 to 7.5 kg in 3 weeks, under medical supervision, in people with BMI over 30.
- In trials at about 103 to 108 kg on about 810 kcal/day, 10 kg took about 8 weeks (Christensen 2011) and 13.3 kg took 3 months (Astbury 2018).
- For an 80 kg fighter, a 10 kg drop (12.5 %) in 3 weeks is only reachable as mostly water and gut content. It is above the ISSN "suitable" total of 6.7 % at 72 h (section C). A published case: 80.2 kg to 65.7 kg over 8 weeks, with 7.3 kg (9.3 %) lost by dehydration in the last 20 hours. The athlete developed hypernatraemia and acute kidney injury. Kasper 2019, PMID 29989458, [DOI](https://doi.org/10.1123/ijsnem.2018-0029).
- No study was found that tested "10 kg in 2 to 3 weeks" directly in either body size.

---

## B. Side effects of rapid loss, with strength of evidence

Strength: **Strong** = meta-analysis, RCT or guideline. **Moderate** = one RCT or consistent observational data. **Weak** = narrative review, case reports, or evidence from a different population.

| Effect | What was found | Strength | Source |
|---|---|---|---|
| Gallstones | Risk rises steeply above 1.5 kg/wk in people with obesity. New stones can form within 4 weeks, at 15 to 25 times the usual rate, on very-low-calorie diets. | Strong (obesity) | Weinsier 1995, PMID 7847427; Weinsier 1993, PMID 16350561, [DOI](https://doi.org/10.1002/j.1550-8528.1993.tb00008.x); NIDDK https://www.niddk.nih.gov/health-information/digestive-diseases/gallstones/dieting |
| Lean-mass loss, lean and athletic people | 0.7 %/wk gained lean mass; faster group did not. | Moderate (one RCT, n=24) | Garthe 2011, PMID 21558571 |
| Lean-mass loss, overweight and obesity | Meta-analysis: fat-free mass did **not** differ significantly between rapid and gradual loss. Gradual loss removed about 1 kg more fat and kept resting metabolic rate higher (about 407 kJ/day; the abstract's confidence interval looks misprinted). One RCT: lean tissue was 17 % of loss on under 554 kcal/day versus 11 % on 810 kcal/day. | Mixed | Ashtary-Larky 2020, PMID 32576318, [DOI](https://doi.org/10.1017/S000711452000224X); Christensen 2011, PMID 25586973 |
| Constipation | 15 % versus 0 % on an 810 kcal/day formula diet. | Strong (RCT) | Astbury 2018, PMID 30257983 |
| Fatigue | 9 % versus 1 %. | Strong (RCT) | Astbury 2018 |
| Headache | 8 % versus 2 %. | Strong (RCT) | Astbury 2018 |
| Dizziness | 4 % versus 1 %. | Strong (RCT) | Astbury 2018 |
| Feeling cold | 41 % on a very-low-energy diet versus 18 % on 810 kcal/day at 8 weeks. | Moderate (one RCT) | Christensen 2011, PMID 25586973 |
| Bad breath, flatulence | 35 % vs 22 %, and 45 % vs 29 %. | Moderate (one RCT) | Christensen 2011 |
| Reduced training performance | Athletes: slower loss was better for strength gains. Combat athletes: small drops in strength and repeated-effort performance straight after a cut; no overall change after refuelling. 3.2 % dehydration then 3 h recovery: 28 % fewer repetitions. | Moderate | Garthe 2011; Brechney 2022, PMID 35523423, [DOI](https://doi.org/10.1123/ijspp.2021-0104); Barley 2018, PMID 30450056, [DOI](https://doi.org/10.3389/fphys.2018.01562) |
| Mood, irritability | Reported in athletes during rapid cuts (reviews). Not verified for general dieters in this run. | Weak to moderate (athletes only) | Franchini 2012, PMID 23237303, [DOI](https://doi.org/10.1186/1550-2783-9-52); Barley 2019, PMID 31117325, [DOI](https://doi.org/10.3390/sports7050123) |
| Menstrual disturbance, low energy availability | IOC 2023: prolonged or severe low energy availability harms health and performance in women and men. The 2023 statement treats it as a spectrum and I found no single cut-off in it. The often-quoted 30 kcal/kg fat-free mass/day comes from the 2018 update. No source links a specific weekly rate of loss to cycle changes. | Strong for the link; weak for any threshold | Mountjoy 2023, PMID 37752011, [DOI](https://doi.org/10.1136/bjsports-2023-106994); Mountjoy 2018, PMID 29773536, [DOI](https://doi.org/10.1136/bjsports-2018-099193) |
| Rebound regain | **Not supported that fast loss is regained faster.** RCT: about 71 % of lost weight was regained in both the rapid and the gradual arm. Regain is common at any rate. | Strong (RCT) against the claim | Purcell 2014, PMID 25459211 |
| Micronutrient shortfall | Small pilot: more people had low vitamin C and zinc after 3 months on a low-calorie formula diet that met reference intakes. | Weak to moderate | Damms-Machado 2012, PMID 22657586, [DOI](https://doi.org/10.1186/1475-2891-11-34) |
| Hair shedding | Evidence found is from bariatric surgery (linked to weight loss, low calorie and low protein intake). No diet-only trial data found. | Weak | Smolarczyk 2024, PMID 38399612, [DOI](https://doi.org/10.3390/medicina60020325) |
| Dehydration harms (fight cuts only) | Heat illness; acute kidney injury (case); deaths (case reports). See C5. | Case-level, but severe | Kasper 2019, PMID 29989458; CDC 1998, PMID 9480411 |

Wording note for the app: say "reported", "more common" or "linked with". Do not promise a result or a timeframe.

---

## C. Fight-camp protocol numbers

Main source: ISSN position stand 2025 (Ricci et al.), PMID 40059405, [DOI](https://doi.org/10.1080/15502783.2025.2467909). This is a position stand: **EXPERT** unless marked TRIAL. It describes supervised professional practice.

### C1. Chronic phase (slow fat loss)

| Item | Figure | Label | Source |
|---|---|---|---|
| Weekly loss in camp | 0.5 to 1 % of body mass per week over an 8-week camp | EXPERT | Ricci 2025, section 5.1.1. Section 5.2.1 of the same paper says "0.5–1 kg" per week. The units conflict inside the paper. |
| Cross-check | 0.7 %/wk preserved lean mass and strength | TRIAL | Garthe 2011, PMID 21558571 |
| Walk-around weight out of camp | 12 to 15 % above the weight class | EXPERT | Ricci 2025 |
| Energy floor | do not drop below resting metabolic rate | EXPERT | Ricci 2025 |
| Macronutrient floors | carbohydrate 3.0 to 4.0 g/kg, protein 1.2 to 2.0 g/kg, fat 0.5 to 1.0 g/kg per day | EXPERT | Ricci 2025 |

### C2. Acute phase (fight week): maximum by timing

| Time point | Total loss described as "suitable" | Label | Source |
|---|---|---|---|
| 72 h before weigh-in | 6.7 % | EXPERT | Ricci 2025 |
| 48 h before weigh-in | 5.7 % | EXPERT | Ricci 2025 |
| 24 h before weigh-in | 4.4 % | EXPERT | Ricci 2025 |

Sweat-based (water) loss allowed, by recovery time between weigh-in and competition (Ricci 2025, Table 1, EXPERT):

| Recovery window | Net water loss from sweating | Plus glycogen-bound water |
|---|---|---|
| Under 4 h (same-day weigh-in) | 0 to 3 % | 1 to 2 % |
| 4 to 12 h | 2 to 4 % | 1 to 2 % |
| 12 to 24 h | 3 to 5 % | not listed in the extract read |
| 24 to 36 h (professional MMA) | 4 to 6 % | not listed in the extract read |

- ISSN summary: acute water loss "optimally ~2–4% of body mass within 24 h of weigh-in", with supervision. Relying only on sweat to reach 10 % in 24 h is "ill-advised and potentially dangerous to health".
- Performance evidence: cuts of about 5 % in under 24 h impair repeated-effort performance; more than 3 % in under 5 h impairs high-intensity performance. Barley 2019 (review), PMID 31117325.
- Reale, Slater, Burke 2017 (PMID 27347784, [DOI](https://doi.org/10.1123/ijspp.2016-0211); PMID 28316263, [DOI](https://doi.org/10.1080/17461391.2017.1297489)): the abstracts confirm the principle that the recovery time after weigh-in decides how much acute loss can be used and reversed. The decision-tree numbers are behind a paywall. **NOT VERIFIED.**

### C3. Methods and what each typically yields

| Method | Protocol | Typical yield | Label | Source |
|---|---|---|---|---|
| Low-fibre (low-residue) diet | under 10 g fibre/day for 4 days (minimum 3 days) | 1 to 2 % of body mass | EXPERT | Ricci 2025 |
| Carbohydrate restriction / glycogen depletion | under 50 g/day in the rapid phase; from up to 7 days out, minimum 72 h | 1 to 2 % | EXPERT | Ricci 2025 |
| Water loading | 100 ml/kg/day for 3 days, then 15 ml/kg on day 4 (control 40 ml/kg/day) | 3.2 % versus 2.4 % body mass loss, 0.6 % extra. Blood electrolytes stayed in range. n=21 men. | TRIAL | Reale 2018, PMID 29182412, [DOI](https://doi.org/10.1123/ijsnem.2017-0183) |
| Sodium restriction | "under 2.3 g daily during fight week, if needed" | no % yield given | EXPERT | Ricci 2025. The same paper is quoted as saying not to go below 2,300 mg/day. Unclear. |
| Hot bath | 39 to 40 °C, 15 to 20 minutes | 2.0 % alone; 4.5 % with a 40-minute wrap | EXPERT (cites small studies) | Ricci 2025 |
| Dry sauna | 60 to 90 °C, 5 to 20 minutes per bout | 0.5 to 0.9 % | EXPERT (cites small studies) | Ricci 2025 |

### C4. Methods to avoid

| Method | Wording in source | Source |
|---|---|---|
| Diuretics, laxatives | "potentially harmful methods"; diuretics are on the WADA prohibited list | Ricci 2025 |
| Diet pills, enemas, laxatives, self-induced vomiting | "not endorsed by the ISSN" | Ricci 2025 |
| Clinical bowel preparation | "is not recommended" | Ricci 2025 |
| Steam rooms | "should be avoided, if possible" | Ricci 2025 |
| Plastic or rubber suits, sauna, laxatives, diuretics | listed as methods "harmful to performance and health" | Franchini 2012, PMID 23237303 |
| Vapour-impermeable suits plus hard exercise in heat, with food and fluid restriction | the pattern in the three 1997 wrestler deaths | CDC 1998, PMID 9480411 |
| Excess water intake | can lead to hyponatraemia | Ricci 2025 |

Sources disagree on sauna and hot baths. ISSN 2025 accepts them "with appropriate supervision". Franchini 2012 and Matthews 2017 (PMID 27710145, [DOI](https://doi.org/10.1123/ijsnem.2016-0174)) class sauna and plastic suits as harmful dehydration methods. For the app, treat any heat-based dehydration as supervised-only.

### C5. After weigh-in: rehydrate and refuel

| Item | Figure | Label | Source |
|---|---|---|---|
| Fluid volume | 125 to 150 % of fluid lost; or about 1.5 L per kg lost | EXPERT | Ricci 2025 |
| Drinking rate | oral rehydration solution 1 to 1.5 L/h | EXPERT | Ricci 2025 |
| Sodium in the drink | paper prints "50–90 mmol/dL". This is almost certainly a misprint for mmol/L. Do not publish the dL figure. | EXPERT | Ricci 2025 |
| Carbohydrate, after heavy glycogen depletion | 8 to 12 g/kg | EXPERT | Ricci 2025 |
| Carbohydrate, after modest restriction | 4 to 7 g/kg | EXPERT | Ricci 2025 |
| Fast carbohydrate rate | up to 60 g/h, after fluids; keep fibre low | EXPERT | Ricci 2025 |
| Regain target | "aim to regain ≥10% of body mass" | EXPERT | Ricci 2025. This sits oddly with the 4.4 to 6.7 % loss limits in the same paper and with California's concern about regain above 10 %. Do not code it as a target. |

### C6. Regulator rules

| Regulator | Rule | How well verified |
|---|---|---|
| California State Athletic Commission | 10-point plan passed May 2017. Fighters who regain more than 10 % between weigh-in and fight are recommended to move up a class. A later rule (reported October 2019) cancels a bout if a fighter is 15 % or more above contracted weight on fight day. | News reports only (ESPN https://www.espn.com/mma/story/_/id/27853748/california-state-athletic-commission-passes-rule-combat-extreme-weight-cutting ; Sherdog). Official CSAC text not loaded. Commission data: 512 fighters regained 5.5 kg (8.1 %) on average; over a quarter of men and a third of women regained more than 10 %. Murugappan 2021, PMID 33626503, [DOI](https://doi.org/10.1123/ijsnem.2020-0369) (TRIAL-grade observational data). |
| ONE Championship | Policy announced December 2015: compete at "walking weight", daily weight checks in fight week, urine specific gravity tests, no dropping a class within 8 weeks of an event, IV rehydration banned. Pass mark reported as urine specific gravity 1.025 or lower. | Policy outline: Sherdog, 23 December 2015, https://www.sherdog.com/news/news/One-Championship-Adopts-New-WeighIn-Policy-Following-Recent-Fighter-Death-97649 . The 1.025 figure is from secondary media only. |
| UFC anti-doping policy | Earlier rule: IV infusions over 50 mL per 6 hours prohibited. Later amended to over 100 mL per 12 hours, with an exception for medically justified care by a licensed physician. | USADA sanction page (Costa case), via search extract: https://www.usada.org/sanction/paulo-costa-and-carlos-costa-accept-doping-sanctions/ . The current wording under the post-2024 programme was **NOT VERIFIED**. |
| ACSM (wrestling) | Position stand recommends education, curbing weight cutting, and rules that limit weight loss. No numbers in the abstract. | Oppliger 1996, PMID 8926865 (abstract only; no DOI on record). |

### C7. Documented deaths and serious harm

| Event | Detail | Source |
|---|---|---|
| Three US collegiate wrestlers, 7 November to 9 December 1997 | Died during rapid weight loss. Food and fluid restriction, vapour-impermeable suits, hard exercise in heat. Hyperthermia and dehydration. | CDC MMWR 1998, PMID 9480411 (no DOI on record) |
| MMA athlete with sickle cell trait | Fatal exertional rhabdomyolysis "possibly related" to a drastic cut. | Murugappan 2019, PMID 29893586, [DOI](https://doi.org/10.1123/ijsnem.2018-0087) |
| Elite male MMA athlete | 9.3 % dehydration in 24 h: hypernatraemia (sodium 148 mmol/L), acute kidney injury (creatinine 177 μmol/L), testosterone under 3 nmol/L. Survived. | Kasper 2019, PMID 29989458 |
| Yang Jian Bing, flyweight, ONE Championship | Hospitalised with dehydration and heat stroke from a failed cut. Died 11 December 2015 in Pasay, Philippines. | News: Sherdog, link above |
| Leandro Souza, flyweight, Shooto Brazil 43 | Died 26 September 2013 before weigh-in. Stroke. Forensic report called it "premature" to tie the stroke to the cut. Diuretic use was a second-hand family report. | News reports only (Sherdog, Yahoo Sports). Treat the cause as unconfirmed. |
| UK MMA athletes (n=7) | Lost 8 % in fight week; all dehydrated at weigh-in, 43 % severely. Authors: comparable to practices that "have previously resulted in fatalities". | Matthews 2017, PMID 27710145 |
| Scale of the practice | 60 to 80 % of combat athletes report cutting; losses over 5 % within 24 h are reported. | Barley 2019, PMID 31117325 |

---

## D. What I could NOT verify

1. **NICE NG246 exact wording.** The NICE site returned HTTP 403 to every fetch. The low-energy and very-low-energy diet points in A4 come from search-engine extracts of the NICE page. I could not confirm recommendation numbers, the list of who a very-low-energy diet is for, or whether NG246 states any weekly rate of loss.
2. **NICE CG189 / CG43 "maximum 0.5 to 1 kg a week" and "600 kcal deficit".** Not loaded. Do not cite NICE for a weekly rate until checked by hand.
3. **A primary source for "never below 1,200 kcal (women) / 1,500 kcal (men)".** Not found. AHA/ACC/TOS gives these as usual prescription ranges, not floors.
4. **NHS 1,400 / 1,900 kcal weight-loss plan figures.** Not on the pages I loaded. The NHS very-low-calorie diet page now redirects to the general tips page.
5. **AHA/ACC/TOS formal recommendation numbers and the "5 to 10 % in 6 months" goal wording.** I read the evidence statements only. NIDDK does state "5 to 10 percent of your starting weight over a period of 6 months".
6. **Any 2023 to 2026 guideline update that changes the weekly rate.** None found. I did not run a full search of every national guideline.
7. **Reale, Slater, Burke 2017 decision-tree numbers.** Paywalled. Abstracts only.
8. **IOC 2023 REDs thresholds.** Abstract only. The "no single cut-off" reading and the 30 kcal/kg fat-free mass/day figure (2018 update) come from secondary extracts.
9. **% of body mass from sodium restriction.** No figure in the ISSN text read.
10. **ISSN 2025 internal inconsistencies.** Weekly rate given as both 0.5 to 1 % and 0.5 to 1 kg. Protein ranges differ between sections. Sodium unit misprint. Sodium intake advice unclear. I read the paper through an automated extract, not line by line.
11. **ONE Championship 1.025 hydration threshold and current rules.** Secondary media only. The official rule page was not loaded.
12. **UFC IV rule as it stands in 2026.** Not verified. Dates of the 50 mL to 100 mL change differ between sources.
13. **California's official 10-point plan text.** Not loaded. News reports only.
14. **Other reported weight-cut deaths** (for example in Muay Thai, 2017). Not searched to a citable source. Not included.
15. **Mood and irritability in general (non-athlete) dieters.** No source checked.
16. **Hair shedding from dieting alone.** Only bariatric-surgery evidence found.
17. **Daily energy expenditure for an 80 kg or 150 kg person.** Not sourced. The statement in A6 that a 3,700 kcal/day deficit is more than most people burn is my reasoning, not a cited figure.
18. **BMI 18.5 lower limit.** Standard figure, not loaded in this run.
19. **Ashtary-Larky 2020 resting metabolic rate confidence interval.** The abstract prints 407.48 kJ with a CI of 76.76 to 118.01, which cannot both be in kJ. Use "about 400 kJ/day (about 100 kcal/day)" at most, or leave the number out.
20. **Task Force 1993, CDC 1998, Oppliger 1996.** PubMed lists no DOI for these. Cited by PMID.

---

## Source list (PubMed)

Based on articles retrieved from PubMed:
Garthe 2011 PMID 21558571 · Helms 2014 PMID 24864135 · Aragon 2017 PMID 28630601 · Jäger 2017 PMID 28642676 · Ashtary-Larky 2020 PMID 32576318 · Weinsier 1995 PMID 7847427 · Weinsier 1993 PMID 16350561 · Purcell 2014 PMID 25459211 · Lean 2018 (DiRECT) PMID 29221645, [DOI](https://doi.org/10.1016/S0140-6736(17)33102-1) · Astbury 2018 (DROPLET) PMID 30257983 · Christensen 2011 PMID 25586973 · Task Force 1993 PMID 8345648 · Jensen 2014 (AHA/ACC/TOS 2013) PMID 24222017 · Hall 2008 PMID 17848938 · Kreitzman 1992 PMID 1615908 · Heymsfield 2011 PMID 20524998 · Damms-Machado 2012 PMID 22657586 · Smolarczyk 2024 PMID 38399612 · Mountjoy 2023 PMID 37752011 · Mountjoy 2018 PMID 29773536 · Ricci 2025 PMID 40059405 · Reale 2017 PMID 27347784 and PMID 28316263 · Reale 2018 PMID 29182412 · Barley 2018 PMID 30450056 · Barley 2019 PMID 31117325 · Barley 2020 PMID 31094260, [DOI](https://doi.org/10.1123/ijspp.2019-0092) · Brechney 2022 PMID 35523423 · Franchini 2012 PMID 23237303 · Matthews 2017 PMID 27710145 · Matthews 2019 PMID 30299200, [DOI](https://doi.org/10.1123/ijsnem.2018-0165) · Crighton 2016 PMID 26459278, [DOI](https://doi.org/10.1136/bjsports-2015-094732) · Kasper 2019 PMID 29989458 · Murugappan 2019 PMID 29893586 · Murugappan 2021 PMID 33626503 · CDC 1998 PMID 9480411 · Oppliger 1996 PMID 8926865.

DiRECT note (question 2): BMI 27 to 45, type 2 diabetes, 825 to 853 kcal/day formula diet for 3 to 5 months, run through primary care with diabetes and blood-pressure medicines withdrawn at the start. Mean loss 10.0 kg at 12 months; 24 % lost 15 kg or more. One participant had biliary colic judged possibly related. The abstract gives no weekly rate.
