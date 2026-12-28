# Nutrition rules for clinical review

Written 23 Dec 2026 (audit fixes, nutrition). For a registered dietitian or doctor to read and sign in one sitting.

**How this works**

- **Part A, guards.** Safer-by-default rules. They only make the app more careful: cap a calorie cut, keep a food out,
  stop a push, put lower-salt dishes first, add "check with your doctor or dietitian". They are live now. Please check
  them and tell us what is wrong.
- **Part B, patterns.** Rules that tell a member what to eat, with amounts, for a condition. Each is written in full
  with its source. **None of them changes anyone's plan today.** A member with that condition sees the text as general
  information, with the line "General information, not your plan yet: a dietitian has not reviewed this for the app. Ask your doctor or dietitian."
- **To approve a pattern:** fill in its row here (name, registration, date), then record the same three things against
  its id in `REVIEWED` in `js/nutrition-conditions.js`. The app reads only that record. Nobody may be recorded who has
  not reviewed the rule. The record is empty today.
- Sources were opened on 22–23 Dec 2026 on PubMed or the publisher's page. Where only a summary or a secondary source
  could be read, the row says so. **[J]** marks a coaching judgement with no published figure behind it.
- App wording never says a food or plan treats, cures or prevents a condition.

## Part A. Guards (live now)

| Rule id | When it applies | What the member is told | Source | Status |
|---|---|---|---|---|
| `hypoMeds.noBigCut` | insulin, a sulfonylurea, type 1 diabetes, or a diabetes medicine the app cannot name | You take a medicine that can cause low blood sugar, so the app keeps any calorie cut small and builds no fasting or very-low-carb plan until your doctor has agreed it. Never skip a meal to hit a number. | ADA Standards of Care 2026 §5, PMID 41358898; cap size [J] | live; not yet reviewed |
| `diabetes.doctor` | diabetes without such a medicine | With diabetes, tell your doctor or dietitian before a big change in how much you eat or in your carbohydrates: medicines may need to change with it. | ADA Standards of Care 2026 §5, PMID 41358898 | live; not yet reviewed |
| `prediabetes.doctor` | prediabetes | With prediabetes, the plan stays a normal balanced plan. Check with your doctor or dietitian. | [J] caution line | live; not yet reviewed |
| `kidney.protein` | kidney disease | With kidney disease the app sets no high-protein target, suggests no creatine and does not push high-potassium foods, salt substitutes or extra fluid. Your kidney doctor or dietitian sets your real amounts. | KDIGO 2024 CKD guideline, PMID 38490803 (avoid high protein intake; 0.8 g/kg/day in CKD G3–G5) | live; not yet reviewed |
| `bp.salt` | high blood pressure, or a blood-pressure medicine | For blood pressure, the plan leads with dishes usually made with less salt, and the app does not suggest salt or electrolyte drinks. Cook with less salt and go easy on achar, chutney, packet masala and salted snacks. | ESC 2024 hypertension guideline, PMID 39210715 (sodium about 2 g a day or less) | live; not yet reviewed |
| `bpMedsK.potassium` | an ACE inhibitor, ARB or spironolactone-type medicine named in the member's words | Your blood-pressure medicine can raise potassium, so the app does not push potassium-rich foods or salt substitutes. Ask your doctor before using a "low-sodium" salt. | ESC 2024 hypertension guideline, PMID 39210715 (monitor potassium with ACE inhibitors, ARBs, spironolactone) | live; not yet reviewed |
| `cholesterol.doctor` | high cholesterol | With high cholesterol, the plan is built as usual from the foods you pick. Check with your doctor or dietitian. | [J] caution line | live; not yet reviewed |
| `gout.purines` | gout | For gout, the app keeps organ meats (kaleji, gurda, maghaz) and shellfish out of your plan and ideas, and does not lead with red meat. Keep sweet fizzy drinks occasional. | ACR 2020 gout guideline, PMID 32391934 (limit purine intake, alcohol and high-fructose corn syrup: conditional) | live; not yet reviewed |
| `coeliac.gluten` | coeliac disease | For coeliac disease, wheat, barley and ordinary oats are kept out of your plan and ideas. The app reads ingredient lists, not kitchens: always check labels and ask how food was made. | ACG 2023 coeliac guideline, PMID 36602836; NICE NG20 (lifelong gluten-free diet; only gluten-free oats) | live; not yet reviewed |
| `ibs.doctor` | IBS | With IBS, the plan does not cut out food groups for you. A low-FODMAP diet should be done with a dietitian, not from an app. | McKenzie 2016 BDA IBS guideline, PMID 27272325 (a low-FODMAP diet is dietitian-led) | live; not yet reviewed |
| `anaemia.doctor` | anaemia | With anaemia, the app never suggests an iron dose: your doctor decides that from a blood count and ferritin test. | [J] the app never doses iron (js/supplements.js) | live; not yet reviewed |
| `pregnant.food` | pregnancy or breastfeeding | In pregnancy and while breastfeeding there is no calorie cut. In pregnancy, liver dishes are kept out; keep tea and coffee to about two cups a day. Your doctor or midwife decides the rest. | NHS foods to avoid in pregnancy (liver); ACOG CO 462, PMID 20664420 and EFSA 2015 (caffeine under 200 mg a day) | live; not yet reviewed |
| `warfarin.steady` | warfarin | With warfarin, keep green leafy vegetables (palak, saag, methi) about the same from week to week rather than cutting them out, and tell your clinic before a big change in diet. The app will not suddenly add or remove them. | Violi 2016 systematic review, PMID 26962786 (keep vitamin K intake stable; restriction is not a valid strategy) | live; not yet reviewed |
| `levothyroxine.timing` | levothyroxine | Take your thyroid tablet the way your doctor told you, at the same time each day, and keep calcium or iron tablets well apart from it. Ask your pharmacist about timing. | ATA 2014 hypothyroidism guideline, PMID 25266247 (taken consistently, away from food, calcium and iron) | live; not yet reviewed |
| `thyroid.doctor` | a thyroid condition, no levothyroxine named | With a thyroid condition, the app suggests no iodine, kelp or "thyroid support" products. Check with your doctor or dietitian. | [J] caution line | live; not yet reviewed |
| `pmos.noRestrict` | PCOS | With PCOS no single diet has been shown to be better than another, so the plan stays balanced and the app builds nothing extreme. | 2023 International PCOS guideline, PMID 37580314 (no one diet type is better; avoid unduly restrictive diets) | live; not yet reviewed |
| `liver.doctor` | a liver condition | With a liver condition, the app suggests no herbal or "detox" products. Check with your doctor or dietitian. | [J] caution line | live; not yet reviewed |

**What the guards do in the app, in numbers**

| Guard | Effect | Source |
|---|---|---|
| `hypoMeds.noBigCut` | Daily calories never more than 10% under the estimated daily burn, until the member ticks "My doctor has agreed my eating plan". No Ramadan day plan; the app says to plan the fast with the doctor. | ADA 2026 §5 (PMID 41358898) for the principle; the 10% figure is [J] |
| `kidney.protein` | Protein target 0.8 g per kg (never the 1.8–2.0 g/kg training target); no "protein left" nudges; creatine and magnesium left out of supplements; no salt or electrolyte drink advice; no water goal (fluid limit line). | KDIGO 2024 (PMID 38490803); creatine: Kreider 2017 (PMID 28615996) |
| `bp.salt` | Plan options built on salted lassi, chana chaat, kebabs, biryani and parathas move behind the others. Amounts never change. Which dishes count as "salty" is [J]: the recipes hold no salt figure. | ESC 2024 (PMID 39210715) |
| `bpMedsK.potassium` | Banana, dates, orange, avocado and lassi options move behind the others. | ESC 2024 (PMID 39210715); the food list is [J] |
| `gout.purines` | Liver, brain, kidney, bone marrow and shellfish dishes are never suggested or planned; beef, mutton and qeema options move behind the others. | ACR 2020 (PMID 32391934), conditional recommendation |
| `coeliac.gluten` | Wheat, barley, suji, bread, pasta and ordinary oats are never suggested or planned. The app reads ingredient lists only and says so. | ACG 2023 (PMID 36602836); NICE NG20 |
| `pregnant.food` | No calorie cut (already the rule). Liver dishes never suggested or planned. | NHS "Foods to avoid in pregnancy" |
| Water goal | Kidney or heart condition, blood-pressure medicine or a doctor's fluid limit: no water goal at all. Pregnancy +300 ml, breastfeeding +700 ml. | EFSA 2010 (doi 10.2903/j.efsa.2010.1459) |

**Added 26 Dec 2026: chosen pace, rate of gain, own numbers (live, not yet reviewed)**

| Rule id | Effect | Source |
|---|---|---|
| `aim.ahead` | On a chosen pace of loss, a two to three week trend more than 0.25 points faster (for example over 0.5% a week when 0.25% was picked) is named, and eating less is not offered. Over 1% a week still leads to "eat more". | 0.25 is [J] |
| `aim.near` | Within 0.15 points of the chosen rate counts as on it, for loss and gain. Eating less is offered on a chosen pace only when loss is slower than that. | 0.15 is [J], the app's existing "flat" line |
| `gain.rate` | A member may pick 0.25% or 0.5% of body weight a week. Extra food at 7,700 kcal per kg, never more than 15% over the burn. No choice: 10%, as before. | the range and the 15% limit were already in the app; 7,700 for gained weight is [J] |
| `own.kcal` | A member may set their own calories: within 30% of the estimated burn either way and never under the safety floor. | 30% under: the app's existing limit on a cut; 30% over is [J] |
| `own.protein` | A member may set their own protein: 1.4 to 2.2 g per kg, also at most 40% of calories. | ISSN 2017 (PMID 28642676), low end; Morton 2018 (PMID 28698222), top of the 95% interval |
| `own.held` | Own numbers are not used under 18, underweight, in pregnancy, breastfeeding or recovery after a birth, with kidney disease, with a medicine that can cause low blood sugar, or while a cut is paused. | existing holds |

## Part B. Patterns (built, waiting for a named review; not acting)

| Rule id | Title | What it would tell the member | What it would change in the plan once approved | Source | Reviewed by (name, registration) | Date |
|---|---|---|---|---|---|---|
| `diabetes.pattern` | Eating with diabetes or prediabetes | No single mix of carbohydrate, protein and fat is best. Spread carbohydrate evenly across meals; choose high-fibre, less-processed carbohydrate (daal, chana, rajma, whole-wheat roti, oats, fruit) and aim for at least 14 g of fibre per 1,000 kcal; water in place of sweet drinks. With a fixed insulin dose, keep carbohydrate similar from day to day. | lead with: daal, daalMoong, cholay, rajma, oats, roti, salad, chanaChaat; move back: sweetLassi, mithai, kheer, cornflakes; carbohydrate spread evenly over meals | ADA Standards of Care in Diabetes 2026, section 5 (Rec 5.24, 5.28), PMID 41358898, doi 10.2337/dc26-S005 | | |
| `bp.pattern` | Eating for blood pressure | Keep sodium to about 2 g a day or less (about 5 g, one teaspoon, of salt in everything you eat). More vegetables, fruit, daal and low-fat dairy. A potassium-enriched salt only if your doctor agrees, and not with kidney disease or a medicine that raises potassium. | lead with: daal, daalMoong, sabzi, salad, dahi, fish; move back: lassi, chanaChaat, seekhKebab, shamiKebab, reshmiKebab, biryani, paratha, alooParatha; sodium under 2000 mg | ESC 2024 hypertension guideline (McEvoy), PMID 39210715, doi 10.1093/eurheartj/ehae178; WHO 2012 sodium guideline (<2 g sodium a day) | | |
| `cholesterol.pattern` | Eating for cholesterol | Saturated fat under 7% of calories (less ghee, butter, cream, fatty meat and fried food; oil in place of ghee); no trans fat; 25–40 g of fibre a day, with oats, daal and chana for soluble fibre; fish twice a week. | lead with: oats, daal, daalMoong, cholay, rajma, fish, salmon, salad; move back: paratha, alooParatha, andaFry, muttonKarahi, qeema, mithai, kheer; saturated fat under 7% of calories | 2019 ESC/EAS dyslipidaemia guideline (Mach 2020), PMID 31504418, doi 10.1093/eurheartj/ehz455 | | |
| `kidney.pattern` | Eating with kidney disease | Protein about 0.8 g per kg of body weight a day in CKD stages 3 to 5 (not for children, and frail older adults may need more); sodium under 2 g a day; limit potassium-rich processed foods only if your blood potassium has run high. Your renal dietitian sets the real figures. | move back: lassi, chanaChaat, seekhKebab, shamiKebab, reshmiKebab, biryani, paratha, alooParatha; sodium under 2000 mg; protein 0.8 g/kg | KDIGO 2024 CKD guideline (Rec 3.3.1.1, 3.3.2.1, PP 3.11.5.2), PMID 38490803, doi 10.1016/j.kint.2023.10.018 | | |
| `pmos.pattern` | Eating with PCOS | Any balanced, sustainable way of eating; no diet type is better than another. Regular meals with protein and high-fibre carbohydrate. Inositol "could be considered" by personal choice: limited benefit, limited harm; a doctor or pharmacist decides with you. | lead with: daal, cholay, rajma, oats, salad; move back: sweetLassi, mithai | 2023 International Evidence-based Guideline for PCOS (Teede), PMID 37580314, doi 10.1210/clinem/dgad463 | | |
| `gout.pattern` | Eating with gout | Limit purine-rich foods (organ meats, shellfish, large portions of red meat), alcohol and drinks sweetened with high-fructose corn syrup. Low-fat dairy, daal, eggs and chicken in normal portions; steady weight loss if overweight. Vitamin C tablets are not recommended for gout. | lead with: dahi, greekYogurt, milk, eggs, boiledEgg, daal, daalMoong; move back: beef, mutton, qeema, muttonKarahi, seekhKebab, shamiKebab | 2020 American College of Rheumatology gout guideline (FitzGerald), PMID 32391934, doi 10.1002/acr.24180 | | |
| `coeliac.pattern` | Eating with coeliac disease | A strict gluten-free diet for life: no wheat (atta, maida, suji), barley or rye. Rice, makai, bajra, jowar, besan, daal, potatoes are naturally gluten-free. Gluten-free oats can be included, watching how you feel. Regular follow-up with your doctor. | lead with: rice, besanChilla, daal, daalMoong, cholay | ACG 2023 coeliac guideline (Rubio-Tapia), PMID 36602836, doi 10.14309/ajg.0000000000002075; NICE NG20 (2015) | | |
| `ibs.pattern` | Eating with IBS | First step: regular meals without long gaps; tea and coffee up to 3 cups a day; fresh fruit up to 3 portions (about 80 g each) a day; go easy on fried and very spicy food. Second step, only with a dietitian: a low-FODMAP diet. | move back: chanaChaat, paratha, alooParatha | McKenzie 2016, British Dietetic Association IBS guideline, PMID 27272325, doi 10.1111/jhn.12385; NICE CG61 | | |
| `anaemia.pattern` | Eating with iron-deficiency anaemia | Iron-rich dishes most days (qeema, palak gosht, cholay, daal, rajma; kaleji unless pregnant), with lemon or fruit at the same meal; tea and coffee an hour away from meals. Iron tablets only as your doctor prescribes. | lead with: qeema, beef, mutton, cholay, daal, rajma, palakPaneer, chanaChaat | [J] food-first pattern, the same foods as the unreviewed blood rule "ironFoods" (js/bloods-rules.js); iron reference intake 18 mg (women 19–50) vs 8 mg (men), IOM 2001 | | |
| `pregnant.pattern` | Eating in pregnancy | No extra energy is needed in the first trimester; about 340 kcal a day more in the second and about 450 kcal more in the third. Caffeine under 200 mg a day. No liver or liver products; no vitamin A supplements unless prescribed. | extra calories {"t2":340,"t3":450} | Energy: Institute of Medicine DRI 2005, as cited by Most 2019 (PMID 31390778): primary table not opened; caffeine: ACOG Committee Opinion 462, PMID 20664420; liver: NHS "Foods to avoid in pregnancy" | | |
| `breastfeeding.pattern` | Eating while breastfeeding | About 330 kcal a day more in the first six months and about 400 kcal more after that; about 700 ml more fluid a day; caffeine up to 200 mg a day. | extra calories {"m0_6":330,"m7_12":400} | Energy: Institute of Medicine DRI 2005 (secondary source only: needs checking against the primary table); water: EFSA 2010, doi 10.2903/j.efsa.2010.1459; caffeine: EFSA 2015, doi 10.2903/j.efsa.2015.4102 | | |
| `warfarin.pattern` | Eating with warfarin | Do not avoid vitamin K foods; eat a steady amount of green leafy vegetables each week and avoid sudden large changes. Tell the anticoagulation clinic about any new supplement or diet. | text only | Violi 2016 systematic review, Medicine (Baltimore), PMID 26962786, doi 10.1097/MD.0000000000002895 | | |
| `levothyroxine.pattern` | Food and levothyroxine | Take it at the same time each day on an empty stomach: 30–60 minutes before breakfast, or at bedtime at least 3 hours after the evening meal. Keep calcium and iron supplements about 4 hours away from it. | text only | ATA 2014 hypothyroidism guideline (Jonklaas), PMID 25266247, doi 10.1089/thy.2014.0028. Exact timing wording seen in secondary sources only (Mahzari 2023, PMID 36818804): confirm against the full text | | |
| `ramadan.diabetes` | Fasting in Ramadan with diabetes | See your doctor 6–8 weeks before Ramadan for a risk assessment and medicine changes. If you fast: check blood glucose through the day (it does not break the fast) and end the fast if it is under 70 mg/dL (3.9 mmol/L) or over 300 mg/dL, or you feel unwell. Do not skip sehri. | text only | IDF-DAR Practical Guidelines 2021 (Hassanein 2022), PMID 35016991, doi 10.1016/j.diabres.2021.109185 (numbers seen via ADA 2026 Table 5.3 and a secondary source); ADA 2026 Rec 5.32–5.33 | | |

Plan food ids in the fourth column are the app's own plan foods (`js/dietplan.js`). Once a pattern is approved, the app
re-orders plan options with them; amounts stay inside the member's calories and protein.

### Part B2. What one signature switches on (built 23 Dec 2026; nothing below acts today)

Each row is finished in code (`js/nutrition-patterns.js`) and waits only for the review record of the same id in
`js/nutrition-conditions.js`. No other code change is needed. A live guard from Part A always wins over a pattern.
`tests/nutrition-patterns.test.mjs` proves each switch with a test-only stand-in for the reviewer, and proves the real
register is empty. Please check the second and third columns as well as the wording in Part B.

| Rule id | What changes in the app once signed | Line shown on the plan card | Reviewed by (name, registration) | Date |
|---|---|---|---|---|
| `diabetes.pattern` | Meal options re-ordered (lead with / move back); the option closest to the meal's carbohydrate share leads; a fibre aim for the day; the higher-fibre option leads on a tie. Fibre aim: 14 g per 1,000 kcal of the day's target, shown under the plan. No carbohydrate amount is changed. | none | | |
| `bp.pattern` | Meal options re-ordered (lead with / move back); the 2,000 mg sodium guide shown as theirs. The vitamins and minerals card already shows the sodium the foods themselves carry, as a floor. Cooking salt is not counted, so the app never says a day is under 2,000 mg. | none | | |
| `cholesterol.pattern` | Meal options re-ordered (lead with / move back); a fibre aim for the day; the higher-fibre option leads on a tie; the oil-for-ghee line on the plan card. Fibre aim as above. The 7% saturated-fat figure is shown as a line; the app holds no saturated-fat data, so it is not counted. | none | | |
| `kidney.pattern` | Meal options re-ordered (lead with / move back); the 2,000 mg sodium guide shown as theirs; one line on the plan card. The live guard already holds protein at 0.8 g/kg; the pattern adds ordering, the sodium guide and one line. Potassium and phosphate are never set by the app. | “Protein stays at the general adult amount. Your renal dietitian sets your real figures.” | | |
| `pmos.pattern` | Meal options re-ordered (lead with / move back); one line on the plan card.  | “Regular meals, each with protein and a high-fibre carbohydrate.” | | |
| `gout.pattern` | Meal options re-ordered (lead with / move back); one line on the plan card.  | “Low-fat dairy, daal, eggs and chicken lead. Red meat comes in normal portions, less often.” | | |
| `coeliac.pattern` | Meal options re-ordered (lead with / move back); one line on the plan card.  | “Rice, makai, bajra, besan and daal lead. Check every label and ask how food was made.” | | |
| `ibs.pattern` | Meal options re-ordered (lead with / move back); one line on the plan card.  | “Regular meals without long gaps. Tea and coffee up to 3 cups a day.” | | |
| `anaemia.pattern` | Meal options re-ordered (lead with / move back); one line on the plan card.  | “Add lemon or fruit to iron-rich meals. Keep tea and coffee an hour away from them.” | | |
| `pregnant.pattern` | Extra energy added to the day's target; one line on the plan card. +340 kcal a day in weeks 14–27 and +450 kcal from week 28, added as carbohydrate and fat; protein unchanged. Needs the due date, asked for in Food settings only once this row is signed. No date: nothing is added and the app says what it needs. | “Caffeine under 200 mg a day, about two cups of tea or coffee. No liver.” | | |
| `breastfeeding.pattern` | Extra energy added to the day's target; one line on the plan card. +330 kcal a day to six months and +400 kcal to twelve months, added as carbohydrate and fat. Needs the baby's birth date, asked for only once this row is signed. | “Drink to thirst and a little more. Caffeine up to 200 mg a day.” | | |
| `warfarin.pattern` | One line on the plan card.  | “Keep green leafy vegetables about the same each week. Tell your clinic before a big change.” | | |
| `levothyroxine.pattern` | One line on the plan card.  | “Take your tablet as your doctor said, on an empty stomach, at the same time each day.” | | |
| `ramadan.diabetes` | One line on the plan card.  | “If you fast, check your glucose through the day. Checking does not break the fast.” | | |

What stays out even after a signature, and why:

- **Sodium as a daily total.** The recipes hold no figure for salt added in cooking, so the app shows only the sodium
  the foods themselves carry, worded "at least". It never tells a member a day was under the guide.
- **Saturated fat.** The app holds no saturated-fat data. The 7% figure is a line of advice only.
- **Potassium and phosphate limits in kidney disease.** Set by the renal team from blood results; the app sets none.
- **Low-FODMAP.** Not built. The IBS pattern is first-line advice only and points to a dietitian.
- **Any dose of iron, folic acid, vitamin D or B12.** The patterns name foods only.

## Part C. Other nutrition numbers added on 23 Dec 2026 (live; please check)

| Id | Rule | Source | Notes |
|---|---|---|---|
| `targets.defaultCut` | With no pace chosen, the calorie cut is 20% of the daily burn and never more than 500 kcal a day. | Murphy & Koehler 2022 (PMID 34623696) | The paper shows about 500 kcal/day blunts lean-mass gain; using it as a ceiling is [J] |
| `targets.pace` | The fastest pace a member can pick is 0.7% of body weight a week (was 0.75%). | Garthe 2011 (PMID 21558571) | One trial, athletes |
| `targets.eaFloor` | Calories never planned under 30 kcal per kg of fat-free mass plus the session, also when no body-fat figure is saved: fat-free mass is then estimated from weight, height and sex, for leaner members only (a waist under half the height, or weight for height under 25 kg/m²: see body-measure.md `size.eaFloor`). | IOC REDs 2023 (PMID 37752011): 30 is a guide, not a cut-off; Janmahasatian 2005 (PMID 16176118) | Equation read from secondary sources; the BMI limit is [J] |
| `targets.proteinOlder` | From age 65 protein is never under 1.2 g/kg (not with kidney disease); a per-meal line of about 0.4 g/kg. | PROT-AGE, Bauer 2013 (PMID 23867520); Moore 2015 (PMID 25056502) | |
| `targets.carbsByLoad` | Carbohydrate moves inside the day's calories with training: light 3–5, about an hour a day 5–7, 1–3 h a day 6–10, over 4 h 8–12 g/kg. Protein fixed; fat kept at 20–40% of calories. With diabetes it is kept the same every day. | ACSM/AND/DC 2016 (PMID 26891166); Burke 2011 (PMID 21660838); ADA 2026 Rec 5.28 | Where in the band a training or rest day sits (60% and 25% of the way up) and the hours-to-band mapping are [J] |
| `targets.fuelHold` | No period logged for 3 months while in a calorie cut: the cut ends and a doctor line shows. | ACOG CO 651 (PMID 26595586); IOC REDs 2023 | Signal comes from the Cycle helper; kept in memory only |
| `water.goal` | About 35 ml per kg (2–4 L), +0.5 L on a training day. | [J]; EFSA 2010 gives 2.0 L / 2.5 L total water and no per-kg figure | |
| `supp.caffeine` | 3 mg per kg, never more than 200 mg at one time, 400 mg in a day. | ISSN, Guest 2021 (PMID 33388079); EFSA 2015 (doi 10.2903/j.efsa.2015.4102) | Stricter figure used |
| `supp.magnesium` | One ceiling: 250 mg a day from supplements. No longer suggested for sleep. | EFSA (250 mg); US level 350 mg not used | |
| `supp.vitaminD` | Offered only for little sun (600–800 IU) or a low result on file (2,000 IU and "show your doctor"). Upper level 4,000 IU. No "a blood test tells you". | Endocrine Society 2024 (PMID 38828931); EFSA 2023 (PMID 37560437) | The 2,000 IU line for a low result is tied to a blood result: please confirm or remove |
| `supp.glycine` | No longer suggested. | Bannai 2012 (PMID 22529837), n = 10; two more trials of 11 and 19 people | |
| `cyclefood.*` | Food lines for a day with cravings, pain, low energy or heavy bleeding. No numbers, no supplement. | Appetite before a period: Tucker 2025 (PMID 39008822). Food choices are [J] | Iron dose never suggested; blood count and ferritin "ask a doctor" |
| `ramadan.day` | Sehri 30%, iftar 40%, later meal 30% of the day; training before iftar (easy) or about 3 h after (hard); hardest work down 10–30%. | Aspetar, Chamari 2023 (PMID 37682254); Abaïdia 2020 (PMID 31960369) | Meal shares and fluid spread are [J] |
| `halal.words` | Pork and alcohol word lists that hide a food by default. | [J] | Not a halal certificate; says so in the app |
| `micro.upper` | A logged day above an upper level (calcium 2,500 mg, 2,000 mg from 51; zinc 25 mg; selenium 255 µg; iron 40 mg) gets a calm line pointing at supplements. Salt guide: under 5 g a day. | NASEM; EFSA (stricter figure used); WHO 2012; ESC 2024 | From food alone, so wording is calm |
| `photo.low` | The photo sheet says estimates often come in low. No accuracy figure. | Ho 2020 (PMID 32839035) | |
| `learn.*` | An idea shown on 5 days and never picked is dropped; a food logged on 3 of 28 days leads. | [J] product rule | Each change has an Undo |
| `micro.main` | The vitamins and minerals card leads with eight (iron, calcium, vitamin D, B12, folate, potassium, magnesium, zinc); the other eleven are one tap away. | [J] choice of which to show first; all values USDA FoodData Central | Display only |
| `micro.sodiumFloor` | Sodium is shown as "at least N mg from the foods themselves", with the salt it equals (sodium × 2.54), against under 2,000 mg a day. Cooking and table salt are not counted and the line says so. No number under 60% of the day read. | USDA FoodData Central per ingredient; WHO 2012; ESC 2024 (PMID 39210715) | Never a total; never "you are under" |
| `micro.fibre` | Fibre for the day against 38 g (men to 50), 25 g (women to 50), 30 g and 21 g after 50. | Institute of Medicine 2005 Adequate Intake (14 g per 1,000 kcal) | Table written from memory of the published values; see Part D |
| `plan.vegOrder` | Vegetarian, vegetarian-with-eggs and vegan plans: among meal options of the same size and protein, the one with more iron and B12 leads. Amounts never change. Other diets are untouched. | [J] ordering rule; values USDA FoodData Central | Vegan plans get a line pointing to fortified foods and a doctor; no product, no dose |
| `portion.hand` | Hand measures on the portion sheet: fish 140 g cooked (palm), meat 90 g cooked (deck of cards), fruit 80 g (fist), dried fruit and nuts 30 g (small handful), boiled rice 150 g, hard cheese 30 g. Raw weights are worked out with the plan's cooking yields and say "about". | British Dietetic Association, "Portion sizes" food fact sheet (April 2021), opened 23 Dec 2026 | Shown as a starting point |
| `eatout.picks` | Searching a restaurant shows up to three dishes that fit what is left today (or the meal-out budget), most protein for their size first. Nothing left: the lighter dishes, with a kind line. | [J] ordering rule; figures are the restaurant's own or the app's recipe estimate, and each row says which | Calorie-free mode: by protein, no calorie figure |
| `travel.day` | A day tagged Travel: targets stay, nothing to make up, four easy foods. No water line with a fluid limit. | [J] | No number |
| `brain.foodTips` | The day brain's food flags show as up to three one-line tips, each with "Not today". Kidney disease: no protein or fluids tip. Fasting plan held for medical reasons: no suhoor-iftar tip. | Each tip's wording and rule come from the day brain (`js/brain-rules.js`) | Display only |
| `adapt.why` | The weekly check-in says why in one line, names any rule holding the target, and after a missed check-in says nothing needs catching up. | [J] wording; no new threshold | No rule or limit changed |

## Part D. Numbers that still need a human to open the primary source

- **Fibre Adequate Intake by age and sex** (38/25 g to age 50, 30/21 g after): Institute of Medicine 2005. Written
  from the published values as remembered; the table was not re-opened on 23 Dec 2026. Live in `js/micros-main.js`
  as a reference line only.

- **Pregnancy and breastfeeding energy** (+340 / +450 kcal; +330 / +400 kcal): Institute of Medicine 2005, seen only
  through Most 2019 (PMID 31390778). In `pregnant.pattern` and `breastfeeding.pattern`; not acting.
- **Levothyroxine timing** (30–60 minutes before breakfast, or bedtime 3 hours after food; 4 hours from calcium and
  iron): ATA 2014 (PMID 25266247) identified; exact wording seen in a secondary source only. In
  `levothyroxine.pattern`; not acting. The live guard gives no minutes.
- **IDF-DAR break-the-fast glucose values** (under 70 mg/dL, over 300 mg/dL): Hassanein 2022 (PMID 35016991)
  identified; numbers seen via ADA 2026 and a secondary source. In `ramadan.diabetes`; not acting.
- **Fat-free-mass equation** (Janmahasatian 2005, PMID 16176118): coefficients read from two secondary sources that
  agree. Live in `targets.eaFloor`.
- **Sodium 2,300 mg (US) against 2,000 mg (WHO, ESC):** the stricter 2,000 mg is written in the patterns.
- **Creatine 3–5 g a day** (ISSN, Kreider 2017, PMID 28615996): an existing figure in `js/supplements.js`, not changed
  here. The dose is not in the abstract and the full text was not opened for it on 22–23 Dec: please check.
- The carbohydrate bands were read in the ACSM 2016 paper's own table.
- **Calcium upper level of 2,000 mg from age 51** (NASEM 2011) in `js/micro-notes.js`: written from the published
  table as remembered, not re-opened on 22–23 Dec. The 2,500 mg adult figure, zinc 25 mg, selenium 255 µg and iron 40 mg
  were checked. Live as a calm information line only.
- **WHO salt guide (under 5 g of salt, 2 g of sodium, a day):** the WHO 2012 guideline has no PubMed record; the ESC
  2024 guideline (PMID 39210715) gives the same sodium figure.
