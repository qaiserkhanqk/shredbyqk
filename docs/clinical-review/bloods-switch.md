# Blood results that change the plan: what is on, what is off, and why

Written by `tools/clinical-review-bloods-switch.mjs` from the code.

## The switch

`js/bloods-switch.js`: **ON**. What it records: "QK states signed pages are held offline", stated 2026-12-27.

It records nothing else. The app does not know who signed, when, or which rules a page covers, so nothing here says a named clinician approved a rule. The register `REVIEWED` in `js/bloods-rules.js` stays empty. When QK has the pages to hand, check each row below against them: a row not covered by a page should be added to `LEFT_OFF`.

**To turn it all off:** set `on: false` in that file. Agreed changes stop at once and nothing else needs editing (tested in `tests/bloods-switch.test.mjs`).

## How a change reaches a member

1. A result is saved and confirmed. Nothing changes yet.
2. The app shows the ideas in one preview, each with its reason in one line.
3. Only ideas the member ticks join the plan. Undo takes any of them out.
4. Ideas kept as notes before 27 Dec 2026 are asked again. They never turn into changes by themselves.

Doctor-only results (iron stores, thyroid, liver, kidney, hormones and others) still change nothing.

## Every idea, checked 27 Dec 2026

"paper" means the PubMed record was opened and supports the idea. Two of the records used here have no abstract, so only their titles and subject headings could be read there: PMID 23301732 (B12) and PMID 12551878 (CRP). "[J]" means our judgement, with no trial behind it.

| Result | Idea | Now | Basis | Source, or why it is off |
|---|---|---|---|---|
| hb (low) | More iron-rich dishes: kaleji, palak gosht, qeema, cholay, daal with lemon or fruit on the side | OFF | [J] | Low haemoglobin has many causes. With thalassaemia or iron overload, more iron can harm, and a doctor has to find the cause first (BSG 2021, PMID 34497146). |
| hb (low) | One lighter day a week: one set fewer on the extra exercises | on | [J] | Coaching judgement. |
| hb (low) | Keep an eye on tiredness: if you feel unusually tired or out of breath, ease off and tell your doctor | on | [J] | Safety line, coaching judgement. |
| vitd (low) | Foods with some vitamin D: oily fish, eggs, and milk with added vitamin D | on | [J] | Coaching judgement. Guidelines set no vitamin D target for healthy adults (Endocrine Society 2024, PMID 38828931). |
| vitd (low) | A little daylight on your arms most days, outside the hottest hours | on | [J] | Coaching judgement. Mind the heat and your skin. |
| b12 (low) | Foods with B12: eggs, dahi, milk, fish and meat | on | paper | Low intake from food is a named reason for low B12 (Stabler 2013, PMID 23301732). The food list is coaching judgement. |
| hba1c (high) | Fewer sweets and sweet drinks: mithai, jalebi and sweet lassi less often | on | paper | A lifestyle programme of food change, activity and weight loss cut new diabetes cases by 58% over about 3 years in adults at risk (PMID 11832527). The food list is coaching judgement. |
| hba1c (high) | More oats, daal, chana and rajma | on | paper | More fibre lowered HbA1c by about 0.2 points in 33 trials of adults with prediabetes or diabetes (meta-analysis, PMID 32142510). The food list is coaching judgement. |
| hba1c (high) | A 10-minute walk after your main meals | on | [J] | Ten minutes after meals: coaching judgement. |
| hba1c (high) | Two easy cardio sessions a week, at a pace where you can still talk | on | paper | Structured exercise lowered HbA1c by about 0.67 points in adults with type 2 diabetes (meta-analysis, PMID 21540423). Two easy sessions is coaching judgement. |
| glucose (high) | Fewer sweets and sweet drinks: mithai, jalebi and sweet lassi less often | on | paper | A lifestyle programme of food change, activity and weight loss cut new diabetes cases by 58% over about 3 years in adults at risk (PMID 11832527). The food list is coaching judgement. |
| glucose (high) | More oats, daal, chana and rajma | on | paper | More fibre lowered fasting glucose by about 0.6 mmol/L in 34 trials of adults with prediabetes or diabetes (meta-analysis, PMID 32142510). The food list is coaching judgement. |
| glucose (high) | A 10-minute walk after your main meals | on | [J] | Ten minutes after meals: coaching judgement. |
| glucose (high) | Two easy cardio sessions a week, at a pace where you can still talk | on | paper | Structured exercise lowered HbA1c by about 0.67 points in adults with type 2 diabetes (meta-analysis, PMID 21540423). Two easy sessions is coaching judgement. |
| ldl (high) | Less ghee and fried food: paratha, puri, pakoray and samosay less often | on | paper | Swapping saturated fat for unsaturated fat improved blood fats in 60 trials (meta-analysis, PMID 12716665). The food list is coaching judgement. |
| ldl (high) | Oily fish twice a week | OFF | [J] | Oily fish did not change LDL in the pooled trials (PMID 28992469). |
| ldl (high) | More oats, daal, chana and rajma | on | paper | Soluble fibre lowers LDL a little: about 0.13 mmol/L from three bowls of oatmeal a day (meta-analysis, PMID 9925120). |
| ldl (high) | Two easy cardio sessions a week, at a pace where you can still talk | on | paper | Regular activity helps cholesterol levels (review of 13 studies, PMID 24174305). Two easy sessions is coaching judgement. |
| hdl (low) | Oily fish twice a week | on | paper | Oily fish raised HDL a little in 14 trials: 0.06 mmol/L (meta-analysis, PMID 28992469). Twice a week is coaching judgement. |
| hdl (low) | Less ghee and fried food: paratha, puri, pakoray and samosay less often | OFF | [J] | No source shows that eating less fried food raises HDL. Cutting saturated fat can lower HDL as well as LDL (PMID 12716665). |
| hdl (low) | Two easy cardio sessions a week, at a pace where you can still talk | OFF | paper | HDL rose in trials from about 120 minutes a week (PMID 17533202). Two easy sessions here add about 40. |
| tg (high) | Fewer sweets and sweet drinks: mithai, jalebi and sweet lassi less often | on | paper | More carbohydrate in place of fat raised triglycerides in 60 trials (meta-analysis, PMID 12716665). The food list is coaching judgement. |
| tg (high) | Oily fish twice a week | on | paper | Oily fish lowered triglycerides a little in 14 trials: 0.11 mmol/L (meta-analysis, PMID 28992469). Twice a week is coaching judgement. |
| tg (high) | Less ghee and fried food: paratha, puri, pakoray and samosay less often | OFF | [J] | Swapping fat for carbohydrate raised triglycerides in the pooled trials (PMID 12716665), so this could work against the aim. |
| tg (high) | A 10-minute walk after your main meals | on | [J] | Ten minutes after meals: coaching judgement. |
| tg (high) | Two easy cardio sessions a week, at a pace where you can still talk | on | paper | Regular activity helps blood fats (review of 13 studies, PMID 24174305). Two easy sessions is coaching judgement. |
| crp (high) | A deload check once a week: if you feel run-down, take that session lighter | OFF | [J] | The source for these bands reads CRP from two samples two weeks apart (PMID 12551878). The rule acts on one sample. |
| crp (high) | Sleep target up: aim for about 30 minutes more in bed each night | OFF | [J] | The source for these bands reads CRP from two samples two weeks apart (PMID 12551878). The rule acts on one sample. |
| crp (high) | Oily fish twice a week | OFF | [J] | The source for these bands reads CRP from two samples two weeks apart (PMID 12551878). The rule acts on one sample. |
| crp (high) | Less ghee and fried food: paratha, puri, pakoray and samosay less often | OFF | [J] | The source for these bands reads CRP from two samples two weeks apart (PMID 12551878). The rule acts on one sample. |
| omega3 (low) | Oily fish twice a week | on | paper | People who ate more fish had a higher omega-3 index (two surveys, PMID 30773210). A link, not proof. |

6 entries are left off. An entry comes off that list only when its reason has been answered.

## When an idea waits instead of changing the plan

- Tell us about any health conditions or medicines first, in your profile.
- Two of your results do not agree. Ask your doctor which one to go by.
- Your red blood cell results can throw HbA1c off. Ask your doctor which sugar test to go by.
- The report gives a limit, not an exact number. Ask your doctor about it.
- Results more than 365 days old, with no lab range, with two different values for one sample, or outside what a body can produce (often a wrong unit) suggest nothing.
- HbA1c and glucose taken within 30 days of each other must agree [J].
- An urgent result stops every change except the careful ones (lighterDay, deloadCheck, watchFatigue, sleepUp) and sends the member to a doctor.

Vitamin D and B12 cannot be told apart by value when typed in the wrong unit. The result is compared with the lab's own range typed in the same unit, so the high or low reading still holds.

## Who is held back

| Guard | Who | What the member reads |
|---|---|---|
| g-pregnant | pregnant | Pregnant or breastfeeding: blood ranges and needs are different. Take this report to your doctor or midwife before changing food or training. |
| g-pregnant-liver | pregnant | Leave out kaleji (liver) while pregnant: it is very high in vitamin A. Ask your doctor or midwife about iron and B12. |
| g-kidney | kidney | Kidney condition: food changes need your kidney doctor or dietitian first. |
| g-liver | liver | Liver condition: check food changes with your doctor or dietitian first. |
| g-heart | heart, bpMeds, betaBlockers | Heart or blood pressure condition: agree any new cardio with your doctor first. |
| g-sugar-meds | meds, diabetes, insulin, sulfonylurea | You told us about a regular medicine or diabetes. If you take anything for blood sugar, eating less sugar or moving more can drop your sugar too far: agree changes with your doctor first. |
| g-kidney-result | kidneyResult | Your kidney result needs a doctor to look at it first. Food changes wait until then. |
| g-warfarin | warfarin | You take warfarin: a change in food can change how it works. Ask your doctor or clinic first. |
| g-gout | gout | You told us about gout: some fish and meat, kaleji above all, can set it off. Ask your doctor first. |
| g-gut | gut, coeliac, ibs | You told us about a digestive condition: more oats, daal and beans may not suit you. Ask your doctor or dietitian first. |
| g-eating | eatingHistory | The app does not suggest cutting foods for you. Talk to your doctor or dietitian. |
| g-sun-meds | meds | Some medicines make skin burn more easily. Ask your doctor or pharmacist before more sun. |

Under 18: no preview and no food change. Supplement doses stay withheld for any condition or regular medicine, as before.

## Not known

- Which rules QK's signed pages cover.
- Whether these ideas suit members in Pakistan and the UAE as written: the trials were mostly done elsewhere.
