# "Check what I take": the evidence table behind every verdict

14 December 2026. For `js/suppcheck.js` (the table and the rules) and `js/suppcheck-ui.js` (the screen).
Tests: `tests/suppcheck.test.mjs`.

## How this file was made

Every paper was found in PubMed on 14 December 2026 (PubMed tools and PubMed's own E-utilities). The author, title,
journal, PMID and DOI below are copied from PubMed's record, not from memory. **Every figure and finding in the
"What the abstract says" column was read from that paper's abstract on the same day.** Where a number the app uses is
not in an abstract, this file says so and marks it [C] or [J].

Two sources the brief named could not be read directly: the NIH Office of Dietary Supplements fact sheets refused the
request (HTTP 403), and several older EFSA/SCF opinions are not in PubMed. Where that matters (zinc, magnesium) the
upper level is taken from a PubMed-indexed paper whose abstract quotes it, and the row says so. A pharmacist or
dietitian should check those against the primary documents.

Marks: **[R]** the cited abstract says it · **[C]** convention or guideline not read line by line · **[J]** our judgement.

## What the screen does and does not do

- It reviews supplements the person **already takes**. It suggests nothing and gives no dose to take.
- Each ingredient gets one verdict: fits your reason and profile · little evidence it helps for your reason · you
  likely get enough from food · above the safe upper level · check with your doctor or pharmacist first · taken on
  medical advice · the app can't assess this one.
- A verdict comes only from the fixed table below. An ingredient outside the table is "can't assess". So is a known
  ingredient taken for a reason the table has no checked study for (for example calcium for bones: no trial was
  verified, so the app does not say either way).
- Iron is never suggested and never dosed: always "check with your doctor".
- Under 18, age not on file, pregnant, breastfeeding or trying for a baby: every ingredient is "check with your
  doctor", with no dose talk (under 18: no totals at all).
- A declared condition or regular medicine: any ingredient with a caution for it is "check with your doctor or
  pharmacist". The app does not know which medicine, so "a regular medicine" triggers every medicine caution.
- Amounts are added across all confirmed products before they are compared with the upper level.
- A product read from a label photo is not judged, and not added to totals, until the person confirms each line.
- Nothing is sent to a coach. The list is kept in `S.suppCheck` on the phone.

## 1. Upper levels used

| Nutrient | "Above" line | Lower line noted | What the abstract says | Source | Mark |
|---|---|---|---|---|---|
| Vitamin D | 100 µg a day (4,000 IU) | | "A UL of 100 μg vitamin D equivalents (VDE)/day is established for adults (including pregnant and lactating women)" | EFSA Panel on Nutrition, Novel Foods and FoodAllergens (NDA) et al. Scientific opinion on the tolerable upper intake level for vitamin D, including the derivation of a conversion factor for calcidiol monohydrate. EFSA J. 2023;21(8):e08145. PMID 37560437. [doi:10.2903/j.efsa.2023.8145](https://doi.org/10.2903/j.efsa.2023.8145) | [R]. 1 µg = 40 IU is [C] |
| Vitamin A (retinol) | 3,000 µg RE a day | | "retain the UL for preformed vitamin A of 3000 μg RE/day for adults" | EFSA Panel on Nutrition, Novel Foods and Food Allergens (NDA) et al. Scientific opinion on the tolerable upper intake level for preformed vitamin A and β-carotene. EFSA J. 2024;22(6):e8814. PMID 38846679. [doi:10.2903/j.efsa.2024.8814](https://doi.org/10.2903/j.efsa.2024.8814) | [R]. 1 IU retinol = 0.3 µg is [C]. A label that mixes retinol and beta-carotene overstates retinol; the screen says so |
| Vitamin E | 300 mg a day | | "300 mg/day for adults, including pregnant and lactating women"; "ULs do not apply to individuals receiving anticoagulant or antiplatelet medications" | EFSA Panel on Nutrition, Novel Foods and Food Allergens (NDA) et al. Scientific opinion on the tolerable upper intake level for vitamin E. EFSA J. 2024;22(8):e8953. PMID 39099617. [doi:10.2903/j.efsa.2024.8953](https://doi.org/10.2903/j.efsa.2024.8953) | [R]. Amounts in IU are **not converted** (the factor depends on the form) and are left out of the total; the screen says so |
| Vitamin B6 | 12 mg a day | | "a UL of 12 mg/day is established by the Panel for vitamin B6 for adults" | EFSA Panel on Nutrition, Novel Foods and Food Allergens (NDA) et al. Scientific opinion on the tolerable upper intake level for vitamin B6. EFSA J. 2023;21(5):e08006. PMID 37207271. [doi:10.2903/j.efsa.2023.8006](https://doi.org/10.2903/j.efsa.2023.8006) | [R]. The US level is higher (100 mg, not verified here); many B-complex products will be flagged |
| Folic acid | 1,000 µg a day | | "1000 μg/day for adults, including pregnant and lactating women"; applies to folic acid and methylfolate salts from supplements | EFSA Panel on Nutrition, Novel Foods and Food Allergens (NDA Panel) et al. Scientific opinion on the tolerable upper intake level for folate. EFSA J. 2023;21(11):e08353. PMID 37965303. [doi:10.2903/j.efsa.2023.8353](https://doi.org/10.2903/j.efsa.2023.8353) | [R] |
| Selenium | 255 µg a day | | "A UL of 255 μg/day is established for adult men and women" | EFSA Panel on Nutrition, Novel Foods and Food Allergens (NDA) et al. Scientific opinion on the tolerable upper intake level for selenium. EFSA J. 2023;21(1):e07704. PMID 36698500. [doi:10.2903/j.efsa.2023.7704](https://doi.org/10.2903/j.efsa.2023.7704) | [R] |
| Calcium | 2,500 mg a day, food and supplements together | | "the UL for calcium for adults, including pregnant and lactating women, of 2,500 mg" | EFSA Panel on Dietetic Products, Nutrition and Allergies (NDA) Scientific Opinion on the Tolerable Upper Intake Level of calcium. EFSA J. 2012;10(7):2814. PMID 42016128. [doi:10.2903/j.efsa.2012.2814](https://doi.org/10.2903/j.efsa.2012.2814) | [R]. The app compares supplements alone, so it under-counts |
| Magnesium | 350 mg a day from supplements (US) | 250 mg (EU) | US: "established a magnesium (Mg) tolerable upper intake level (UL) for adults of 350 mg/d from supplemental intake alone". EU: "the existing tolerable upper intake level for magnesium in nutritional supplements, water, or added to food and beverages (250 mg/day)" | Costello R et al. Perspective: Call for Re-evaluation of the Tolerable Upper Intake Level for Magnesium Supplementation in Adults. Adv Nutr. 2023;14(5):973-982. PMID 37487817. [doi:10.1016/j.advnut.2023.06.008](https://doi.org/10.1016/j.advnut.2023.06.008) · EFSA Panel on Nutrition, Novel Foods and Food Allergens (NDA) et al. Magnesium citrate malate as a source of magnesium added for nutritional purposes to food supplements. EFSA J. 2018;16(12):e05484. PMID 32625777. [doi:10.2903/j.efsa.2018.5484](https://doi.org/10.2903/j.efsa.2018.5484) | [R], both quoted in later papers, not the original opinions |
| Zinc | 40 mg a day (US) | 25 mg (EU) | "The European Food Safety Authority (EFSA) defines the tolerable upper intake level (UL) as 25 mg per day, whereas the Food and Drug Administration (FDA) allows 40 mg per day" | Schoofs H et al. Zinc Toxicity: Understanding the Limits. Molecules. 2024;29(13):. PMID 38999082. [doi:10.3390/molecules29133130](https://doi.org/10.3390/molecules29133130) | [R] secondary source. The original EU and US documents are not in PubMed. **For a pharmacist to confirm** |
| Caffeine | 400 mg a day, all sources | | "consumption of up to 400 mg caffeine/day in healthy adults is not associated with overt, adverse cardiovascular effects…" | Wikoff D et al. Systematic review of the potential adverse effects of caffeine consumption in healthy adults, pregnant women, adolescents, and children. Food Chem Toxicol. 2017;109(Pt 1):585-648. PMID 28438661. [doi:10.1016/j.fct.2017.04.002](https://doi.org/10.1016/j.fct.2017.04.002) | [R]. Caffeine from drinks in today's food log is added (the app's own rough figures per drink, [J]) |
| Iron | never dosed | | "a safe level of intake for iron of 40 mg/day for adults (including pregnant and lactating women) was established" | EFSA Panel on Nutrition, Novel Foods and Food Allergens (NDA) et al. Scientific opinion on the tolerable upper intake level for iron. EFSA J. 2024;22(6):e8819. PMID 38868106. [doi:10.2903/j.efsa.2024.8819](https://doi.org/10.2903/j.efsa.2024.8819) | [R]. Used only to add, in words and with no number, that the label amount is above the level considered safe without medical advice |

No upper level is on file for creatine, protein, omega-3, vitamin B12, vitamin C, vitamin K, biotin, collagen,
probiotics, melatonin or ashwagandha. For these the app does no dose check and does not say the dose is fine.

## 2. "Fits your reason and profile"

| Ingredient | Reason | Also needs | What the abstract says | Source | Mark |
|---|---|---|---|---|---|
| Creatine | Muscle, performance | Sessions logged on 4+ days in the last 4 weeks [J] | Position stand on efficacy and safety; "up to 30 g/day for 5 years is safe and well-tolerated in healthy individuals" | Kreider RB et al. International Society of Sports Nutrition position stand: safety and efficacy of creatine supplementation in exercise, sport, and medicine. J Int Soc Sports Nutr. 2017;14():18. PMID 28615996. [doi:10.1186/s12970-017-0173-z](https://doi.org/10.1186/s12970-017-0173-z) | [R] that it is the subject of a positive position stand. The app states no dose |
| Protein powder | Muscle | Training, and food protein under 1.6 g per kg or unknown | "protein intakes at amounts greater than ~1.6 g/kg/day do not further contribute RET-induced gains in FFM" | Morton RW et al. A systematic review, meta-analysis and meta-regression of the effect of protein supplementation on resistance training-induced gains in muscle mass and strength in healthy adults. Br J Sports Med. 2018;52(6):376-384. PMID 28698222. [doi:10.1136/bjsports-2017-097608](https://doi.org/10.1136/bjsports-2017-097608) | [R] |
| Caffeine | Performance | Training | "consistently been shown to improve exercise performance when consumed in doses of 3-6 mg/kg body mass" | Guest NS et al. International society of sports nutrition position stand: caffeine and exercise performance. J Int Soc Sports Nutr. 2021;18(1):1. PMID 33388079. [doi:10.1186/s12970-020-00383-4](https://doi.org/10.1186/s12970-020-00383-4) | [R] |
| Vitamin D | Any | "Mostly indoors or covered up" ticked, or a vitamin D blood result below range in the last year | Guideline for people at risk of deficiency | Holick MF et al. Evaluation, treatment, and prevention of vitamin D deficiency: an Endocrine Society clinical practice guideline. J Clin Endocrinol Metab. 2011;96(7):1911-30. PMID 21646368. [doi:10.1210/jc.2011-0385](https://doi.org/10.1210/jc.2011-0385) | [C] guideline title and record checked; the abstract was not read for this claim |
| Vitamin B12 | Any | Vegetarian or vegan ticked | "relatively high deficiency prevalence among vegetarians. Vegetarians, especially vegans, should give strong consideration to the use of vitamin B12 supplements" | Pawlak R et al. The prevalence of cobalamin deficiency among vegetarians assessed by serum vitamin B12: a review of literature. Eur J Clin Nutr. 2014;68(5):541-8. PMID 24667752. [doi:10.1038/ejcn.2014.46](https://doi.org/10.1038/ejcn.2014.46) | [R] |
| Ashwagandha | Sleep, stress | No thyroid, liver or kidney condition, no regular medicine | "small but significant effect on overall sleep (Standardized Mean Difference -0.59)"; "also found to improve … anxiety level" | Cheah KL et al. Effect of Ashwagandha (Withania somnifera) extract on sleep: A systematic review and meta-analysis. PLoS One. 2021;16(9):e0257843. PMID 34559859. [doi:10.1371/journal.pone.0257843](https://doi.org/10.1371/journal.pone.0257843) | [R]. Short trials |
| Melatonin | Sleep | No regular medicine | "reducing sleep latency (weighted mean difference = 7.06 minutes) and increasing total sleep time (8.25 minutes)" | Ferracioli-Oda E et al. Meta-analysis: melatonin for the treatment of primary sleep disorders. PLoS One. 2013;8(5):e63773. PMID 23691095. [doi:10.1371/journal.pone.0063773](https://doi.org/10.1371/journal.pone.0063773) | [R]. The screen states the size of the effect |
| Probiotics | Digestion | | "Evidence also supports the role of probiotics in improving … stool consistency, bowel movement" in healthy adults | Khalesi S et al. A review of probiotic supplementation in healthy adults: helpful or hype? Eur J Clin Nutr. 2019;73(1):24-37. PMID 29581563. [doi:10.1038/s41430-018-0135-9](https://doi.org/10.1038/s41430-018-0135-9) | [R]. Strain-dependent; the screen says the app cannot check the strain |

## 3. "Little evidence it helps for your reason"

| Ingredient | Reason | What the abstract says | Source | Mark |
|---|---|---|---|---|
| Any single vitamin or mineral, multivitamin | General health, heart | "evidence is insufficient to determine the balance of benefits and harms of supplementation with multivitamins" and "with single or paired nutrients" for heart disease or cancer | US Preventive Services Task Force et al. Vitamin, Mineral, and Multivitamin Supplementation to Prevent Cardiovascular Disease and Cancer: US Preventive Services Task Force Recommendation Statement. JAMA. 2022;327(23):2326-2333. PMID 35727271. [doi:10.1001/jama.2022.8970](https://doi.org/10.1001/jama.2022.8970) | [R] |
| Beta-carotene | General health, heart | "the harms of beta carotene supplementation outweigh the benefits" | same | [R] |
| Vitamin D | General health, heart | "did not result in a lower incidence of invasive cancer or cardiovascular events than placebo" | Manson JE et al. Vitamin D Supplements and Prevention of Cancer and Cardiovascular Disease. N Engl J Med. 2019;380(1):33-44. PMID 30415629. [doi:10.1056/NEJMoa1809944](https://doi.org/10.1056/NEJMoa1809944) | [R] |
| Vitamin D | Bones | "did not result in a significantly lower risk of fractures than placebo among generally healthy midlife and older adults who were not selected for vitamin D deficiency, low bone mass, or osteoporosis" | LeBoff MS et al. Supplemental Vitamin D and Incident Fractures in Midlife and Older Adults. N Engl J Med. 2022;387(4):299-309. PMID 35939577. [doi:10.1056/NEJMoa2202106](https://doi.org/10.1056/NEJMoa2202106) | [R] |
| Omega-3 | General health, heart | "did not result in a lower incidence of major cardiovascular events or cancer than placebo" | Manson JE et al. Marine n-3 Fatty Acids and Prevention of Cardiovascular Disease and Cancer. N Engl J Med. 2019;380(1):23-32. PMID 30415637. [doi:10.1056/NEJMoa1811403](https://doi.org/10.1056/NEJMoa1811403) | [R] |
| Magnesium | Sleep | "All trials were at moderate-to-high risk of bias and outcomes were supported by low to very low quality of evidence" | Mah J et al. Oral magnesium supplementation for insomnia in older adults: a Systematic Review & Meta-Analysis. BMC Complement Med Ther. 2021;21(1):125. PMID 33865376. [doi:10.1186/s12906-021-03297-z](https://doi.org/10.1186/s12906-021-03297-z) | [R]. Older adults |
| Zinc | Colds and immunity | "There may be little or no reduction in the risk of developing a cold with zinc compared to placebo" | Nault D et al. Zinc for prevention and treatment of the common cold. Cochrane Database Syst Rev. 2024;5(5):CD014914. PMID 38719213. [doi:10.1002/14651858.CD014914.pub2](https://doi.org/10.1002/14651858.CD014914.pub2) | [R] |
| Vitamin C | Colds and immunity | "failure of vitamin C supplementation to reduce the incidence of colds in the general population"; "In adults the duration of colds was reduced by 8%" | Hemilä H et al. Vitamin C for preventing and treating the common cold. Cochrane Database Syst Rev. 2013;2013(1):CD000980. PMID 23440782. [doi:10.1002/14651858.CD000980.pub4](https://doi.org/10.1002/14651858.CD000980.pub4) | [R] |
| Vitamin E | General health, heart | "High-dosage (≥400 IU/d) vitamin E supplements may increase all-cause mortality and should be avoided" | Miller ER 3rd et al. Meta-analysis: high-dosage vitamin E supplementation may increase all-cause mortality. Ann Intern Med. 2005;142(1):37-46. PMID 15537682. [doi:10.7326/0003-4819-142-1-200501040-00110](https://doi.org/10.7326/0003-4819-142-1-200501040-00110) | [R] |
| Biotin | Hair, skin or nails | "limited research to support the utility of biotin in healthy individuals" | Patel DP et al. A Review of the Use of Biotin for Hair Loss. Skin Appendage Disord. 2017;3(3):166-169. PMID 28879195. [doi:10.1159/000462981](https://doi.org/10.1159/000462981) | [R] |
| Collagen | Hair, skin or nails | 2021: "favorable results … in terms of skin hydration, elasticity, and wrinkles". 2025: "studies not receiving funding from pharmaceutical companies revealed no effect"; "high-quality studies revealed no significant effect in all categories" | Myung SK et al. Effects of Collagen Supplements on Skin Aging: A Systematic Review and Meta-Analysis of Randomized Controlled Trials. Am J Med. 2025;138(9):1264-1277. PMID 40324552. [doi:10.1016/j.amjmed.2025.04.034](https://doi.org/10.1016/j.amjmed.2025.04.034) · de Miranda RB et al. Effects of hydrolyzed collagen supplementation on skin aging: a systematic review and meta-analysis. Int J Dermatol. 2021;60(12):1449-1461. PMID 33742704. [doi:10.1111/ijd.15518](https://doi.org/10.1111/ijd.15518) | [R]. Both are shown |
| Probiotics | General health | "failed to support the ability of probiotics to cause persistent changes in gut microbiota" | Khalesi S et al. A review of probiotic supplementation in healthy adults: helpful or hype? Eur J Clin Nutr. 2019;73(1):24-37. PMID 29581563. [doi:10.1038/s41430-018-0135-9](https://doi.org/10.1038/s41430-018-0135-9) | [R] |
| Creatine, protein, caffeine | Muscle or performance, with no training logged | The evidence is in people who train | as above | [J] |

## 4. "You likely get enough from food"

Only where the food log can show it. The log must have 5 or more days in the last 14 with at least two entries each
[J]. The figure used is the middle (median) day. Foods with no vitamin or mineral figures in the app's table add
nothing, so the app's total can only be too low: it may fail to say "enough", it cannot say it wrongly for that reason.

| Ingredient | Line | What the abstract says | Source | Mark |
|---|---|---|---|---|
| Vitamin B12 | Food gives 4 µg a day or more; never said to a vegetarian or vegan | "sets an Adequate Intake (AI) for cobalamin at 4 μg/day for adults" | EFSA Panel on Dietetic Products, Nutrition, and Allergies (NDA) Scientific Opinion on Dietary Reference Values for cobalamin (vitamin B12). EFSA J. 2015;13(7):4150. PMID 42109795. [doi:10.2903/j.efsa.2015.4150](https://doi.org/10.2903/j.efsa.2015.4150) | [R] |
| Magnesium | 350 mg (men), 300 mg (women); the higher one when sex is not on file | "an AI for magnesium is set at 350 mg/day for men and 300 mg/day for women" | EFSA Panel on Dietetic Products, Nutrition and Allergies (NDA) Scientific Opinion on Dietary Reference Values for magnesium. EFSA J. 2015;13(7):4186. PMID 42109801. [doi:10.2903/j.efsa.2015.4186](https://doi.org/10.2903/j.efsa.2015.4186) | [R] |
| Zinc | 16.3 mg (men), 12.7 mg (women): the top of EFSA's range, to be on the safe side | "PRIs … range from 7.5 to 12.7 mg/day for women and from 9.4 to 16.3 mg/day for men" | EFSA Panel on Dietetic Products, Nutrition and Allergies (NDA) Scientific Opinion on Dietary Reference Values for zinc. EFSA J. 2014;12(10):3844. PMID 42087959. [doi:10.2903/j.efsa.2014.3844](https://doi.org/10.2903/j.efsa.2014.3844) | [R] for the range; [J] for using its top |
| Protein powder | Food protein at or above 1.6 g per kg of body weight | as in section 2 | Morton RW et al. A systematic review, meta-analysis and meta-regression of the effect of protein supplementation on resistance training-induced gains in muscle mass and strength in healthy adults. Br J Sports Med. 2018;52(6):376-384. PMID 28698222. [doi:10.1136/bjsports-2017-097608](https://doi.org/10.1136/bjsports-2017-097608) | [R] |
| Omega-3 | Fish logged on 4 or more of the last 14 days | no study; "about twice a week" is the usual food advice | | [J] |

In practice the vitamin and mineral lines will rarely fire today: the app has those figures for plain ingredients
only, not for cooked dishes. That is the safe direction.

## 5. Cautions: "check with your doctor or pharmacist first"

| Ingredient | For | What the abstract says | Source | Mark |
|---|---|---|---|---|
| Iron | Everyone | Policy: the app never suggests or doses iron. Side effects: "significantly increased risk of GI side-effects versus placebo (OR 2.32)" | Tolkien Z et al. Ferrous sulfate supplementation causes significant gastrointestinal side-effects in adults: a systematic review and meta-analysis. PLoS One. 2015;10(2):e0117383. PMID 25700159. [doi:10.1371/journal.pone.0117383](https://doi.org/10.1371/journal.pone.0117383) | Policy + [R] |
| St John's wort | Everyone | "(1) reduced blood cyclosporin concentration … (2) serotonin syndrome … with serotonin reuptake inhibitors, (3) unwanted pregnancies in women while using oral contraceptives and SJW, (4) reduced plasma drug concentration of antiretroviral … and anticancer … drugs" | Borrelli F et al. Herb-drug interactions with St John's wort (Hypericum perforatum): an update on clinical observations. AAPS J. 2009;11(4):710-27. PMID 19859815. [doi:10.1208/s12248-009-9146-8](https://doi.org/10.1208/s12248-009-9146-8) | [R] |
| Ashwagandha | Thyroid condition, or any regular medicine | "Eight weeks of treatment with ashwagandha improved serum TSH, T3 and T4 levels significantly compared to placebo" (so it moves thyroid hormones) | Sharma AK et al. Efficacy and Safety of Ashwagandha Root Extract in Subclinical Hypothyroid Patients: A Double-Blind, Randomized Placebo-Controlled Trial. J Altern Complement Med. 2018;24(3):243-248. PMID 28829155. [doi:10.1089/acm.2017.0183](https://doi.org/10.1089/acm.2017.0183) | [R] |
| Ashwagandha | Liver condition; note to everyone | Case series of suspected ashwagandha liver injury | Björnsson HK et al. Ashwagandha-induced liver injury: A case series from Iceland and the US Drug-Induced Liver Injury Network. Liver Int. 2020;40(4):825-829. PMID 31991029. [doi:10.1111/liv.14393](https://doi.org/10.1111/liv.14393) | [R] |
| Ashwagandha | Kidney condition; pregnancy note to everyone | "poses significant risks to specific populations, such as pregnant women, patients with thyroid disorders, and individuals with liver or kidney dysfunction" | Li L et al. Evaluating the Safety of Ashwagandha as a Food Additive: A Focus on Reproductive, Thyroid, and Immune System Effects. Phytother Res. 2026;40(8):4862-4879. PMID 41454545. [doi:10.1002/ptr.70157](https://doi.org/10.1002/ptr.70157) | [R] |
| Vitamin K | Any regular medicine (warfarin-type blood thinners) | "We found conflicting evidence on the effect of dietary intake of vitamin K on coagulation response" | Violi F et al. Interaction Between Dietary Vitamin K Intake and Anticoagulation by Vitamin K Antagonists: Is It Really True?: A Systematic Review. Medicine (Baltimore). 2016;95(10):e2895. PMID 26962786. [doi:10.1097/MD.0000000000002895](https://doi.org/10.1097/MD.0000000000002895) | [C]. The evidence from food is mixed, and the review left out vitamin K supplements; the standard pharmacy caution is kept and the screen says the studies disagree |
| Vitamin E | Any regular medicine | "ULs do not apply to individuals receiving anticoagulant or antiplatelet medications" | PMID 39099617 (above) | [R] |
| Calcium, iron | Thyroid condition | "ferrous sulphate … calcium carbonate … have also been shown to interfere with the absorption of levothyroxine" | Liwanpo L et al. Conditions and drugs interfering with thyroxine absorption. Best Pract Res Clin Endocrinol Metab. 2009;23(6):781-92. PMID 19942153. [doi:10.1016/j.beem.2009.06.006](https://doi.org/10.1016/j.beem.2009.06.006) | [R] |
| Calcium | Note to everyone | "143 people allocated to calcium had a myocardial infarction compared with 111 allocated to placebo (hazard ratio 1.31, 1.02 to 1.67)" | Bolland MJ et al. Effect of calcium supplements on risk of myocardial infarction and cardiovascular events: meta-analysis. BMJ. 2010;341():c3691. PMID 20671013. [doi:10.1136/bmj.c3691](https://doi.org/10.1136/bmj.c3691) | [R] |
| Omega-3 | Heart condition; note above 1 g a day | "associated with an increased risk of AF"; "the HR was greater in the trials testing >1 g/d (HR 1.49)" | Gencer B et al. Effect of Long-Term Marine ɷ-3 Fatty Acids Supplementation on the Risk of Atrial Fibrillation in Randomized Controlled Trials of Cardiovascular Outcomes: A Systematic Review and Meta-Analysis. Circulation. 2021;144(25):1981-1990. PMID 34612056. [doi:10.1161/CIRCULATIONAHA.121.055654](https://doi.org/10.1161/CIRCULATIONAHA.121.055654) | [R] |
| Omega-3 | Any regular medicine (blood thinners) | standard pharmacy advice | | [C] |
| Biotin | Thyroid condition; note to everyone | 10 mg a day for 7 days interfered with biotin-based hormone tests | Li D et al. Association of Biotin Ingestion With Performance of Hormone and Nonhormone Assays in Healthy Adults. JAMA. 2017;318(12):1150-1160. PMID 28973622. [doi:10.1001/jama.2017.13705](https://doi.org/10.1001/jama.2017.13705) | [R] |
| Zinc | Note to everyone | Zinc-induced copper deficiency in safety-reporting databases | Hiyama Y et al. Characterizing clinical patterns and associated factors of zinc-induced copper deficiency: Insights from large-scale pharmacovigilance databases. Clin Nutr ESPEN. 2026;74():103368. PMID 42217623. [doi:10.1016/j.clnesp.2026.103368](https://doi.org/10.1016/j.clnesp.2026.103368) | [R] title and record; the abstract's figures were not used |
| Melatonin | Any regular medicine; long-term note to everyone | "the potential risks associated with extended use continue to be unclear" | Besag FMC et al. Adverse events in long-term studies of exogenous melatonin. Expert Opin Drug Saf. 2022;21(12):1469-1481. PMID 36562403. [doi:10.1080/14740338.2022.2160444](https://doi.org/10.1080/14740338.2022.2160444) | [R] for long-term safety; [C] for medicine interactions |
| Creatine, protein, magnesium, calcium | Kidney condition | In healthy people: "creatine supplementation does not induce renal damage in the studied amounts and durations" | de Souza E Silva A et al. Effects of Creatine Supplementation on Renal Function: A Systematic Review and Meta-Analysis. J Ren Nutr. 2019;29(6):480-489. PMID 31375416. [doi:10.1053/j.jrn.2019.05.004](https://doi.org/10.1053/j.jrn.2019.05.004) | [C] the kidney caution is standard advice; the study covers healthy people only and the screen says so |
| Caffeine | Heart or blood-pressure condition | standard advice | | [C] |

## 6. Our judgement, listed in one place

| Rule | Value |
|---|---|
| "Trains" | Sessions logged on 4 or more days in the last 28 |
| A logged day | 2 or more food entries; 5 or more such days in the last 14 |
| Fish | 4 or more days in 14 counts as "about twice a week" |
| Zinc reference | Top of EFSA's range |
| Between the EU and US upper levels (magnesium, zinc) | A note, not "above" |
| Age not on file | Treated like under 18 until the person adds it (an adult age band is enough) |
| Reason not in the table for that ingredient | "Can't assess", never "little evidence" |
| "My doctor told me to" | Verdict "taken on medical advice"; an over-limit total is still shown. Iron and St John's wort keep their own wording |
| Caffeine per drink in the food log | The app's existing rough figures (`js/supplements.js`) |

## 7. Looked for and not found, or not used

- NIH ODS fact sheets (blocked) and the original SCF/IOM upper-level reports for zinc and magnesium (not in PubMed).
- A US or EU upper level for vitamin C, biotin, B12 or vitamin K in a PubMed abstract. None is used.
- EFSA reference values for vitamin C, vitamin D, calcium, folate and vitamin A (search returned nothing usable), so
  there is no "enough from food" verdict for those.
- EFSA's 250 mg adequate intake for EPA + DHA. Not found in PubMed, so omega-3 never gets "fits".
- A verified trial of calcium for bones, or of vitamin K, in healthy adults. Those reasons return "can't assess".
- An upper level for vitamin E in IU that does not depend on the form.
- UAE (MOHAP/DHA) supplement limits.
- Berberine, inositol, theanine and glycine are in the older supplement guide but not in this table yet: here they
  return "can't assess".

## 8. Differences from the older supplement guide (`js/supplements.js`), for QK to decide

- The older guide suggests omega-3 when little fish is logged. This check says "little evidence" for heart and
  general health (VITAL), because the 250 mg adequate intake could not be verified today.
- The older check flags vitamin B6 nowhere and magnesium at 350 mg; this one adds B6 at 12 mg (EFSA 2023), vitamin E,
  selenium, calcium, zinc and vitamin A.
- The older guide's vitamin D line ("low vitamin D is very common in the UAE") is not used here: vitamin D "fits" only
  with low sun exposure ticked or a low blood result.

## 9. To sign

- **Pharmacist:** every row of section 5; the zinc and magnesium upper levels against the primary documents; whether
  "a regular medicine" should trigger every medicine caution (it does now).
- **Dietitian:** section 4 lines and the 5-of-14-days rule; the B6 line at 12 mg; whether omega-3 should "fit" for
  people who eat no fish.
- **Doctor:** the under-18, pregnancy and "advised" wording; the iron wording.
- **Coach (QK):** the "trains" rule; section 8.

## References (PubMed records, 14 December 2026)

- Besag FMC et al. Adverse events in long-term studies of exogenous melatonin. Expert Opin Drug Saf. 2022;21(12):1469-1481. PMID 36562403. [doi:10.1080/14740338.2022.2160444](https://doi.org/10.1080/14740338.2022.2160444)
- Björnsson HK et al. Ashwagandha-induced liver injury: A case series from Iceland and the US Drug-Induced Liver Injury Network. Liver Int. 2020;40(4):825-829. PMID 31991029. [doi:10.1111/liv.14393](https://doi.org/10.1111/liv.14393)
- Bolland MJ et al. Effect of calcium supplements on risk of myocardial infarction and cardiovascular events: meta-analysis. BMJ. 2010;341():c3691. PMID 20671013. [doi:10.1136/bmj.c3691](https://doi.org/10.1136/bmj.c3691)
- Borrelli F et al. Herb-drug interactions with St John's wort (Hypericum perforatum): an update on clinical observations. AAPS J. 2009;11(4):710-27. PMID 19859815. [doi:10.1208/s12248-009-9146-8](https://doi.org/10.1208/s12248-009-9146-8)
- Cheah KL et al. Effect of Ashwagandha (Withania somnifera) extract on sleep: A systematic review and meta-analysis. PLoS One. 2021;16(9):e0257843. PMID 34559859. [doi:10.1371/journal.pone.0257843](https://doi.org/10.1371/journal.pone.0257843)
- Costello R et al. Perspective: Call for Re-evaluation of the Tolerable Upper Intake Level for Magnesium Supplementation in Adults. Adv Nutr. 2023;14(5):973-982. PMID 37487817. [doi:10.1016/j.advnut.2023.06.008](https://doi.org/10.1016/j.advnut.2023.06.008)
- de Miranda RB et al. Effects of hydrolyzed collagen supplementation on skin aging: a systematic review and meta-analysis. Int J Dermatol. 2021;60(12):1449-1461. PMID 33742704. [doi:10.1111/ijd.15518](https://doi.org/10.1111/ijd.15518)
- de Souza E Silva A et al. Effects of Creatine Supplementation on Renal Function: A Systematic Review and Meta-Analysis. J Ren Nutr. 2019;29(6):480-489. PMID 31375416. [doi:10.1053/j.jrn.2019.05.004](https://doi.org/10.1053/j.jrn.2019.05.004)
- EFSA Panel on Dietetic Products, Nutrition and Allergies (NDA) Scientific Opinion on Dietary Reference Values for magnesium. EFSA J. 2015;13(7):4186. PMID 42109801. [doi:10.2903/j.efsa.2015.4186](https://doi.org/10.2903/j.efsa.2015.4186)
- EFSA Panel on Dietetic Products, Nutrition and Allergies (NDA) Scientific Opinion on Dietary Reference Values for zinc. EFSA J. 2014;12(10):3844. PMID 42087959. [doi:10.2903/j.efsa.2014.3844](https://doi.org/10.2903/j.efsa.2014.3844)
- EFSA Panel on Dietetic Products, Nutrition and Allergies (NDA) Scientific Opinion on the Tolerable Upper Intake Level of calcium. EFSA J. 2012;10(7):2814. PMID 42016128. [doi:10.2903/j.efsa.2012.2814](https://doi.org/10.2903/j.efsa.2012.2814)
- EFSA Panel on Dietetic Products, Nutrition, and Allergies (NDA) Scientific Opinion on Dietary Reference Values for cobalamin (vitamin B12). EFSA J. 2015;13(7):4150. PMID 42109795. [doi:10.2903/j.efsa.2015.4150](https://doi.org/10.2903/j.efsa.2015.4150)
- EFSA Panel on Nutrition, Novel Foods and Food Allergens (NDA Panel) et al. Scientific opinion on the tolerable upper intake level for folate. EFSA J. 2023;21(11):e08353. PMID 37965303. [doi:10.2903/j.efsa.2023.8353](https://doi.org/10.2903/j.efsa.2023.8353)
- EFSA Panel on Nutrition, Novel Foods and Food Allergens (NDA) et al. Scientific opinion on the tolerable upper intake level for iron. EFSA J. 2024;22(6):e8819. PMID 38868106. [doi:10.2903/j.efsa.2024.8819](https://doi.org/10.2903/j.efsa.2024.8819)
- EFSA Panel on Nutrition, Novel Foods and Food Allergens (NDA) et al. Scientific opinion on the tolerable upper intake level for preformed vitamin A and β-carotene. EFSA J. 2024;22(6):e8814. PMID 38846679. [doi:10.2903/j.efsa.2024.8814](https://doi.org/10.2903/j.efsa.2024.8814)
- EFSA Panel on Nutrition, Novel Foods and Food Allergens (NDA) et al. Scientific opinion on the tolerable upper intake level for vitamin E. EFSA J. 2024;22(8):e8953. PMID 39099617. [doi:10.2903/j.efsa.2024.8953](https://doi.org/10.2903/j.efsa.2024.8953)
- EFSA Panel on Nutrition, Novel Foods and Food Allergens (NDA) et al. Scientific opinion on the tolerable upper intake level for vitamin B6. EFSA J. 2023;21(5):e08006. PMID 37207271. [doi:10.2903/j.efsa.2023.8006](https://doi.org/10.2903/j.efsa.2023.8006)
- EFSA Panel on Nutrition, Novel Foods and FoodAllergens (NDA) et al. Scientific opinion on the tolerable upper intake level for vitamin D, including the derivation of a conversion factor for calcidiol monohydrate. EFSA J. 2023;21(8):e08145. PMID 37560437. [doi:10.2903/j.efsa.2023.8145](https://doi.org/10.2903/j.efsa.2023.8145)
- EFSA Panel on Nutrition, Novel Foods and Food Allergens (NDA) et al. Magnesium citrate malate as a source of magnesium added for nutritional purposes to food supplements. EFSA J. 2018;16(12):e05484. PMID 32625777. [doi:10.2903/j.efsa.2018.5484](https://doi.org/10.2903/j.efsa.2018.5484)
- EFSA Panel on Nutrition, Novel Foods and Food Allergens (NDA) et al. Scientific opinion on the tolerable upper intake level for selenium. EFSA J. 2023;21(1):e07704. PMID 36698500. [doi:10.2903/j.efsa.2023.7704](https://doi.org/10.2903/j.efsa.2023.7704)
- Ferracioli-Oda E et al. Meta-analysis: melatonin for the treatment of primary sleep disorders. PLoS One. 2013;8(5):e63773. PMID 23691095. [doi:10.1371/journal.pone.0063773](https://doi.org/10.1371/journal.pone.0063773)
- Gencer B et al. Effect of Long-Term Marine ɷ-3 Fatty Acids Supplementation on the Risk of Atrial Fibrillation in Randomized Controlled Trials of Cardiovascular Outcomes: A Systematic Review and Meta-Analysis. Circulation. 2021;144(25):1981-1990. PMID 34612056. [doi:10.1161/CIRCULATIONAHA.121.055654](https://doi.org/10.1161/CIRCULATIONAHA.121.055654)
- Guest NS et al. International society of sports nutrition position stand: caffeine and exercise performance. J Int Soc Sports Nutr. 2021;18(1):1. PMID 33388079. [doi:10.1186/s12970-020-00383-4](https://doi.org/10.1186/s12970-020-00383-4)
- Hemilä H et al. Vitamin C for preventing and treating the common cold. Cochrane Database Syst Rev. 2013;2013(1):CD000980. PMID 23440782. [doi:10.1002/14651858.CD000980.pub4](https://doi.org/10.1002/14651858.CD000980.pub4)
- Hiyama Y et al. Characterizing clinical patterns and associated factors of zinc-induced copper deficiency: Insights from large-scale pharmacovigilance databases. Clin Nutr ESPEN. 2026;74():103368. PMID 42217623. [doi:10.1016/j.clnesp.2026.103368](https://doi.org/10.1016/j.clnesp.2026.103368)
- Holick MF et al. Evaluation, treatment, and prevention of vitamin D deficiency: an Endocrine Society clinical practice guideline. J Clin Endocrinol Metab. 2011;96(7):1911-30. PMID 21646368. [doi:10.1210/jc.2011-0385](https://doi.org/10.1210/jc.2011-0385)
- Khalesi S et al. A review of probiotic supplementation in healthy adults: helpful or hype? Eur J Clin Nutr. 2019;73(1):24-37. PMID 29581563. [doi:10.1038/s41430-018-0135-9](https://doi.org/10.1038/s41430-018-0135-9)
- Kreider RB et al. International Society of Sports Nutrition position stand: safety and efficacy of creatine supplementation in exercise, sport, and medicine. J Int Soc Sports Nutr. 2017;14():18. PMID 28615996. [doi:10.1186/s12970-017-0173-z](https://doi.org/10.1186/s12970-017-0173-z)
- LeBoff MS et al. Supplemental Vitamin D and Incident Fractures in Midlife and Older Adults. N Engl J Med. 2022;387(4):299-309. PMID 35939577. [doi:10.1056/NEJMoa2202106](https://doi.org/10.1056/NEJMoa2202106)
- Li D et al. Association of Biotin Ingestion With Performance of Hormone and Nonhormone Assays in Healthy Adults. JAMA. 2017;318(12):1150-1160. PMID 28973622. [doi:10.1001/jama.2017.13705](https://doi.org/10.1001/jama.2017.13705)
- Li L et al. Evaluating the Safety of Ashwagandha as a Food Additive: A Focus on Reproductive, Thyroid, and Immune System Effects. Phytother Res. 2026;40(8):4862-4879. PMID 41454545. [doi:10.1002/ptr.70157](https://doi.org/10.1002/ptr.70157)
- Liwanpo L et al. Conditions and drugs interfering with thyroxine absorption. Best Pract Res Clin Endocrinol Metab. 2009;23(6):781-92. PMID 19942153. [doi:10.1016/j.beem.2009.06.006](https://doi.org/10.1016/j.beem.2009.06.006)
- Mah J et al. Oral magnesium supplementation for insomnia in older adults: a Systematic Review & Meta-Analysis. BMC Complement Med Ther. 2021;21(1):125. PMID 33865376. [doi:10.1186/s12906-021-03297-z](https://doi.org/10.1186/s12906-021-03297-z)
- Manson JE et al. Vitamin D Supplements and Prevention of Cancer and Cardiovascular Disease. N Engl J Med. 2019;380(1):33-44. PMID 30415629. [doi:10.1056/NEJMoa1809944](https://doi.org/10.1056/NEJMoa1809944)
- Manson JE et al. Marine n-3 Fatty Acids and Prevention of Cardiovascular Disease and Cancer. N Engl J Med. 2019;380(1):23-32. PMID 30415637. [doi:10.1056/NEJMoa1811403](https://doi.org/10.1056/NEJMoa1811403)
- Miller ER 3rd et al. Meta-analysis: high-dosage vitamin E supplementation may increase all-cause mortality. Ann Intern Med. 2005;142(1):37-46. PMID 15537682. [doi:10.7326/0003-4819-142-1-200501040-00110](https://doi.org/10.7326/0003-4819-142-1-200501040-00110)
- Morton RW et al. A systematic review, meta-analysis and meta-regression of the effect of protein supplementation on resistance training-induced gains in muscle mass and strength in healthy adults. Br J Sports Med. 2018;52(6):376-384. PMID 28698222. [doi:10.1136/bjsports-2017-097608](https://doi.org/10.1136/bjsports-2017-097608)
- Myung SK et al. Effects of Collagen Supplements on Skin Aging: A Systematic Review and Meta-Analysis of Randomized Controlled Trials. Am J Med. 2025;138(9):1264-1277. PMID 40324552. [doi:10.1016/j.amjmed.2025.04.034](https://doi.org/10.1016/j.amjmed.2025.04.034)
- Nault D et al. Zinc for prevention and treatment of the common cold. Cochrane Database Syst Rev. 2024;5(5):CD014914. PMID 38719213. [doi:10.1002/14651858.CD014914.pub2](https://doi.org/10.1002/14651858.CD014914.pub2)
- Patel DP et al. A Review of the Use of Biotin for Hair Loss. Skin Appendage Disord. 2017;3(3):166-169. PMID 28879195. [doi:10.1159/000462981](https://doi.org/10.1159/000462981)
- Pawlak R et al. The prevalence of cobalamin deficiency among vegetarians assessed by serum vitamin B12: a review of literature. Eur J Clin Nutr. 2014;68(5):541-8. PMID 24667752. [doi:10.1038/ejcn.2014.46](https://doi.org/10.1038/ejcn.2014.46)
- Schoofs H et al. Zinc Toxicity: Understanding the Limits. Molecules. 2024;29(13):. PMID 38999082. [doi:10.3390/molecules29133130](https://doi.org/10.3390/molecules29133130)
- Sharma AK et al. Efficacy and Safety of Ashwagandha Root Extract in Subclinical Hypothyroid Patients: A Double-Blind, Randomized Placebo-Controlled Trial. J Altern Complement Med. 2018;24(3):243-248. PMID 28829155. [doi:10.1089/acm.2017.0183](https://doi.org/10.1089/acm.2017.0183)
- Tolkien Z et al. Ferrous sulfate supplementation causes significant gastrointestinal side-effects in adults: a systematic review and meta-analysis. PLoS One. 2015;10(2):e0117383. PMID 25700159. [doi:10.1371/journal.pone.0117383](https://doi.org/10.1371/journal.pone.0117383)
- US Preventive Services Task Force et al. Vitamin, Mineral, and Multivitamin Supplementation to Prevent Cardiovascular Disease and Cancer: US Preventive Services Task Force Recommendation Statement. JAMA. 2022;327(23):2326-2333. PMID 35727271. [doi:10.1001/jama.2022.8970](https://doi.org/10.1001/jama.2022.8970)
- Violi F et al. Interaction Between Dietary Vitamin K Intake and Anticoagulation by Vitamin K Antagonists: Is It Really True?: A Systematic Review. Medicine (Baltimore). 2016;95(10):e2895. PMID 26962786. [doi:10.1097/MD.0000000000002895](https://doi.org/10.1097/MD.0000000000002895)
- Wikoff D et al. Systematic review of the potential adverse effects of caffeine consumption in healthy adults, pregnant women, adolescents, and children. Food Chem Toxicol. 2017;109(Pt 1):585-648. PMID 28438661. [doi:10.1016/j.fct.2017.04.002](https://doi.org/10.1016/j.fct.2017.04.002)
