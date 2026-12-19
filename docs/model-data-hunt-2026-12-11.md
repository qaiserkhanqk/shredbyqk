# Trained models and large datasets for Shred: licence-checked hunt (11 December 2026)

This follows the quick Hugging Face/SimTK search (`docs/skin-hair-cycle-resources-2026-12-11.md` on `claude/integrate`)
and goes wider: university and hospital labs, PhysioNet, Zenodo, Kaggle, Mendeley, Dataverse, Figshare, government data
and papers with released code. Pose and 3D-body models are covered by a separate session and are left out here.

Nothing was downloaded, nothing was signed up for, no terms were accepted and no app code was changed.

**How to read the licence column**
- **Yes** means commercial use is allowed under the licence text that was read.
- **No** means non-commercial, research-only, no-derivatives, or a ban on training models.
- **Unverified** means the licence page could not be read. Treat it as **No** until someone reads it.
- Checked by hand for this doc: SCIN licence text, Nutrition5k README, the IntelliRehabDS and REHAB24-6 Zenodo records,
  and the mcPHASES licence.

**Ground rules that shape every pick**
- Shred describes patterns, not causes, and never diagnoses. A model that outputs a condition (melanoma, acne grade,
  Norwood stage, PCOS, "ovulated on day X" used for contraception) is medical-device territory. That is true even where
  the licence allows it.
- Data from people who never agreed to commercial use is a risk for the planned UAE/FDA submission, even if a
  re-uploader labels it CC BY. Public domain, CC0 and CC BY from the **original** maker are the safest.
- None of the published models below report results for South Asian or Middle Eastern people. That gap is the same in
  every area: Shred's own consented data from Pakistan and the UAE is what closes it.

---

## Headline

| Area | Can Shred use a ready-made trained model today? | Best realistic path |
|---|---|---|
| Menstrual cycle | **No.** No open, commercially licensed cycle model or large individual-level cycle dataset exists. Real data sits with Oura, WHOOP, Apple, Clue and Natural Cycles. | Keep the rules. Re-implement published temperature-shift methods with MIT reference code. Validate on Shred's own consented users. |
| Skin | **Partly.** On-phone face regions (MediaPipe, Apple Vision) are licence-clean. No cosmetic selfie dataset with Fitzpatrick V–VI coverage is commercially licensed. | Use SCIN to test across skin tones. Build Shred's own consented selfie panel. |
| Hair | **Only segmentation.** Every Norwood/Ludwig dataset is non-commercial, no-derivatives or paid. | Use an on-phone hair mask to log a trend against the person's own baseline. |
| Rehab / injury | **No outcome model.** A few small, commercially usable exercise-quality datasets exist (Kinect/mocap). | Use them to test and tune thresholds and to train a small form classifier on the server. |
| Nutrition | **Nutrient data yes, photo models no.** Every Food-101-trained model inherits Food-101's non-commercial images. | USDA FDC + Nutrition5k + Open Food Facts. Pakistani dish recognition needs Shred's own photos. |

---

## 1. Menstrual cycle

### Datasets

| Name | What / size | Maker + link | Licence: commercial? | Population | Plug-in for Shred | Risks |
|---|---|---|---|---|---|---|
| **mcPHASES** | 42 young adults, two 3-month blocks (2022, 2024). Fitbit Sense temperature, HR, HRV and sleep; Dexcom glucose; Mira urine LH/E3G/PdG; daily diary | Univ. of Toronto; [PhysioNet](https://physionet.org/content/mcphases/) | **No.** PhysioNet Credentialed Health Data Licence 1.5.0: "sole purpose of lawful use in scientific research", no sharing, and code from publications must be made open | Toronto; ethnicity not reported | Internal benchmarking only (research) | Small. Cannot train a shipped model on it. |
| **Apple Women's Health Study** (published results) | 12,608 US participants, 165,668 cycles (Li et al. 2023, *npj Digital Medicine*, [doi](https://doi.org/10.1038/s41746-023-00848-1)) | Harvard Chan / NIEHS / Apple | Paper CC BY. **No individual data released.** | US; Asian group cycles 1.6 days longer (95% CI 1.2–2.0) and more variable than white non-Hispanic | Evidence-register prior (no download) | US Asian ≠ Pakistani; use as a pattern, not a rule. |
| **NHANES RHQ_L** (2021–23) | 3,917 US females aged 12+: age at menarche, periods in last 12 months, age at last period. No PCOS item. | CDC, [RHQ_L](https://wwwn.cdc.gov/Nchs/Data/Nhanes/Public/2021/DataFiles/RHQ_L.htm) | **Yes.** US government public-use data | US; has an Asian group, no South Asian split | Population priors (menarche and menopause ages) | Survey answers, not tracked cycles. |
| **Marquette / Fehring FAM** | 159 women, 1,637 cycles (free CSV; Kaggle "menstrual cycle" sets are copies) | Marquette Univ. (already used in `docs/real-data-eval-marquette.md`) | No licence named; reuse was consented in the study. Treat as **evaluation only**. | US | Evaluation (as now) | Not a training licence. |
| **UK Biobank** | ~500k UK adults, reproductive history fields; large UK South Asian subgroup (size unverified) | [ukbiobank.ac.uk](https://www.ukbiobank.ac.uk/use-our-data/fees) | Commercial organisations may apply (not insurers), for health research in the public interest. About £3,000 per 3 years plus cloud costs. **Research, not product features.** | UK, includes South Asian | Research only | Application process; one page said applications were paused (unverified). |
| **Clue (Columbia: Urteaga, Li, Elhadad)** | ~186k users / 2M+ cycles (JAMIA 2021); 1.2M+ users in a 2026 foundation-model paper | Columbia / Clue | **No.** Data not public; 2026 paper CC BY-NC-ND; no weights | Global app users | None | — |
| **Natural Cycles** | Large, FDA-cleared app data | Natural Cycles | **No.** Shared only with clinical researchers under their agreement | — | None | Competitor. |
| **Kindara / Sympto** (Symul 2019) | 32M and 1.6M observations; only per-figure aggregates public | [FAM-Public-Repo](https://lasy.github.io/FAM-Public-Repo) | Unverified | — | Read the published figures only | — |
| **Kaggle PCOS (Kottarathil)** | 541 records, 10 hospitals in Kerala, India | [Kaggle](https://www.kaggle.com/datasets/prasoonkottarathil/polycystic-ovary-syndrome-pcos) | **No.** CC BY-NC-SA 4.0; no consent statement | South India (the only South Asian clinical set found) | None | PCOS screening is a diagnosis anyway. |

### Models and code

| Item | Reported performance (metric, population) | Code / weights | Licence | Plug-in |
|---|---|---|---|---|
| **Oura ovulation detection** (Thigpen 2025, JMIR, Oura staff; PMC11829181) | 96.4% of 1,155 ovulations detected; mean absolute error 1.26 days (calendar method 3.44); 87.9% within ±2 days; against home LH tests; 964 users; ethnicity not reported | None released | Paper CC BY | Method description to re-implement |
| **Stanford / WHOOP physiology across the cycle** (Gonzalez 2026, *npj Digital Medicine*; PMC13482339) | Descriptive: 2,596 women, 42,759 cycles (temperature, RHR, HRV, sleep by phase) | [Code, MIT](https://github.com/alexgonzl/menstrual_cycle_physiology_sleep_whoop); no data, no weights | **Code: yes (MIT)** | Reference code for phase-wise signal patterns |
| **Columbia cycle-length forecasting** (Urteaga / Li) | Beats 5 baselines in the paper; no headline numbers | [Code, MIT](https://github.com/iurteaga/menstrual_cycle_analysis); no weights; bundled `cycle_lengths.npz` is **simulated** | **Code: yes (MIT)** | Fit on Shred's own consented data (server or on-phone; the model is small) |
| **Ava bracelet** (Goodale 2019 JMIR; Zhu 2021 JMIR) | Fertile window 90% accuracy, 237 Swiss women; wrist temperature sensitivity 0.62 vs 0.23 for BBT, specificity 0.26 | None | — | Evidence only |
| **Shilaih 2018** | Sustained wrist-temperature rise in 82% of 437 cycles | None | — | Evidence only |
| **Yu 2022** (Huawei Band 5, Shanghai; PMC9375297) | Fertile window 87.5% (regular cycles), 72.5% (irregular); 114 women | Data on request | Paper CC BY | Evidence only |
| **Kilungeja 2025** (*npj Women's Health*) | 4-phase random forest: 68% accuracy, AUC 0.77 | Unverified | — | Evidence only; shows how hard phase detection is |
| **Apple retrospective ovulation estimate** | Apple publishes no accuracy figures | None | — | — |

### Top 3: cycle
1. **Re-implement the published temperature-shift method** (three-day sustained rise or cosinor fit, as Oura, Ava and
   Shilaih describe), using the MIT WHOOP/Stanford code as a reference. Feed it Apple Health / Health Connect wrist
   temperature. Keep it behind a flag. Validate on Shred's own consented UAE and Pakistani users before any user sees it.
   Benchmark on mcPHASES only if QK gets PhysioNet credentials, and only as research.
2. **Columbia MIT forecasting code** for next-period prediction, fitted on Shred's own consented data. Use Marquette and
   NHANES only for evaluation and priors.
3. **Apple Women's Health Study figures as priors** in `js/cycle/evidence.js` (Asian cycles +1.6 days and more
   variable; BMI ≥40 +1.5 days). No download, no licence risk.

**Risk:** an "ovulation day" output, if marketed for avoiding or planning pregnancy, is a regulated contraceptive or
fertility device (Natural Cycles is FDA-cleared for exactly that). Keep wording to "your temperature pattern suggests
the fertile window has probably passed", never contraceptive advice.

---

## 2. Skin

Almost every dermatology dataset is **lesion-focused** (moles, cancer, rashes, often dermoscope close-ups). Very few
are **cosmetic** face selfies. Lesion data pulls Shred towards diagnosis even where the licence allows it.

| Name | Type | What / size | Maker + link | Licence: commercial? | Tone / population coverage | Plug-in for Shred | Risks |
|---|---|---|---|---|---|---|---|
| **MediaPipe Face Landmarker** | Tool (model) | 478 face landmarks + 52 blendshapes; iOS, Android, web | Google, [MediaPipe](https://ai.google.dev/edge/mediapipe/solutions/vision/face_landmarker) | **Yes** (Apache 2.0) | Not published by tone | **On-phone**: pick cheek and forehead patches for the existing skin check | Landmarks can drift on very dark or low-light faces; test with SCIN/own panel. |
| **Apple Vision + camera semantic mattes** | Tool (OS) | Face landmarks; skin, hair, teeth and glasses mattes on supported cameras | Apple | **Yes** (part of iOS) | Apple publishes no tone data | **On-phone**, nothing to ship | Matte availability varies by camera and iOS version; check `availableSemanticSegmentationMatteTypes` at runtime (from memory, not re-read). |
| **SCIN** (original) | Mixed (concerns, mostly body close-ups) | 5,000+ cases, 10,000+ phone photos, dermatologist Fitzpatrick + layperson Monk labels | Google / Stanford, [GitHub](https://github.com/google-research-datasets/scin) | **Yes.** SCIN Data Use License: worldwide, royalty-free, adaptations allowed, no non-commercial clause. **Any attempt to re-identify people ends the licence.** Attribution when shared. | All Fitzpatrick types but thin at Monk 8–10 | **Evaluation**: check the skin check's colour/brightness logic across tones | Condition labels are medical; never train a condition classifier on it. |
| **Google Derm Foundation** | Model (embeddings) | General skin-image feature model | [HF](https://huggingface.co/google/derm-foundation) | Gated Health AI Developer Foundations terms; commercial use possible after accepting with a company account | Not published per tone in the card | Server, later, for small cosmetic heads (dryness/redness trend) | Google says not for diagnosis without validation. |
| **Monk Skin Tone estimator** | Model | Swin-T, Monk 1–10 | [haic-hmgu](https://huggingface.co/haic-hmgu/monk-skin-tone-prediction-swin-t) | **Yes** (CC BY 4.0) | Monk 1–10; test error ~0.6 of a step | Internal fairness testing (not a user score) | Trained on AI-labelled images. |
| **FairFace** | Faces (no skin labels) | ~108k Flickr faces (size unverified), includes an "Indian" group | [GitHub](https://github.com/joojs/fairface) | Images **yes** (CC BY 4.0; source photos CC BY/BY-SA). Pretrained weights: no stated licence, so don't ship them | Includes South Asian faces | Source photos for a Shred-labelled cosmetic set | Labels would be Shred's own; dermatologist cost. |
| **PAD-UFES-20** | Lesion | 2,298 **smartphone** lesion photos, 6 lesion types | Brazil, [Mendeley](https://data.mendeley.com/datasets/zr7vgbcyr2) | **Yes** (CC BY 4.0) | Mostly light skin (no Fitzpatrick breakdown) | Phone-camera robustness tests only | Cancer screening labels. |
| **BCN20000** | Lesion | ~19k dermoscope images | Hospital Clínic Barcelona | CC BY 4.0 per its *Sci Data* descriptor (ISIC page shows none; partly unverified) | Light skin | Not useful (wrong camera) | — |
| **ISIC Archive** | Lesion | Very large, dermoscope | [isic-archive.com](https://www.isic-archive.com) | **Per image**: CC0 / CC BY yes; CC BY-NC no | Mostly light skin | Not useful | Must filter per image. |
| **Hartmann et al. 2026** (*Sci Rep*, doi 10.1038/s41598-026-65514-4) | **Cosmetic** | 3,203 standardised consumer selfies, 8 cosmetic features, explicitly non-diagnostic | — | Paper CC BY; **dataset licence unverified** | Unknown | Possible test set, if the authors allow | Best lead for cosmetic selfies; email authors. |
| **SkinAnalysis** (Draelos/Kesty 2025, *J Cosmet Dermatol*, doi 10.1111/jocd.70050) | **Cosmetic** | 3,662 internet faces labelled by a dermatologist for Fitzpatrick, pigmentation, redness and wrinkles | — | Data on request only (sources were CC BY/BY-SA/public domain) | "Diverse", no V–VI counts | **Copy the method** | Reported mean test accuracy 85.4 ± 9.9 and AUROC 0.83, averaged across scale levels (likely flattering); clinical laser-planning framing. |

### Top 3: skin
1. **MediaPipe Face Landmarker + Apple Vision mattes (on-phone).** These fix "where to measure" for the existing skin
   check with no licence risk and no model to ship.
2. **SCIN for testing across skin tones, plus Shred's own consented selfie panel** (Monk 1–10, Pakistani and UAE users,
   fixed lighting guide). This is the only route to checking the skin check on real faces, which it has never been.
3. **A Shred-owned cosmetic label set** built the SkinAnalysis way: FairFace (CC BY) and Shred's own consented selfies,
   labelled by a contracted dermatologist for cosmetic scales only (redness, uneven tone, oiliness, texture). Also ask
   the Hartmann 2026 and SkinAnalysis authors about commercial licences.

---

## 3. Hair

| Name | What | Maker + link | Licence: commercial? | Plug-in | Risks |
|---|---|---|---|---|---|
| **MediaPipe Hair Segmenter** | On-phone hair mask (LiteRT) | Google, [HF](https://huggingface.co/litert-community/MediaPipe-ImageSegmenter-Hair) | **Yes** (Apache 2.0) | **On-phone**: monthly top-of-head / parting photo, scalp-visible area vs own baseline | Lighting and angle change the number more than hair does; needs a strict capture guide. |
| **Apple hair matte** | Camera hair matte | Apple | **Yes** (iOS) | **On-phone** second opinion; check it agrees with MediaPipe | Camera/iOS support varies. |
| **Unidata male (Norwood) / female (Ludwig) hair-loss sets** | 2,260 images / 452 people (male) | Unidata (commercial seller) | Paid; price on request. (Their HF copies are NC-ND.) | Training data, only if the contract allows training | Stage labels = diagnosis framing; cost. |
| **TrainingDataPro bald_classification** | 5,000 Norwood photos (42-image free sample) | TrainingDataPro | Sample CC BY-ND (no derivatives); full set paid | — | ND clause blocks training on the sample. |
| **Figaro-1k** | 1,050 web hair images with masks | Univ. of Brescia | **Unverified** (official page didn't resolve; web-scraped images) | Testing at most | Don't train. |
| **Trichoscopy / scalp sets** (Mendeley, Zenodo, arXiv) | Small disease sets; a 160-patient androgenetic alopecia set (arXiv 2610.02421) not yet released | Various | No open, commercially usable set found; Zenodo follicle weights restricted | — | Dermatoscope + disease labels = medical. |

### Top 3: hair
1. **MediaPipe Hair Segmenter (Apache 2.0)**: on-phone hair-area trend against the person's own baseline, with a
   fixed capture guide.
2. **Apple hair matte**: free on-device cross-check.
3. **Shred's own consented photo series** (trend only, never Norwood/Ludwig stages shown to users). A paid Unidata set
   only if QK accepts the cost and the contract explicitly allows training.

No verified open Norwood/Ludwig model with commercial rights exists.

---

## 4. Rehab and injury (outcomes, form quality; pose models excluded)

| Name | What / size | Maker + link | Licence: commercial? | Performance | Population | Plug-in | Risks |
|---|---|---|---|---|---|---|---|
| **IntelliRehabDS (IRDS)** | Kinect 3D skeletons; 15 patients + 14 healthy; 9 rehab exercises; every rep labelled correct/incorrect by 2 annotators; skeletons ~199 MB of 41 GB | Miron et al., *Data* 2021, [Zenodo 4610859](https://zenodo.org/records/4610859) | **Yes** (CC BY 4.0, checked) | No standard benchmark | Not reported | **Server**: test thresholds, train a small form-quality classifier after mapping Kinect joints to BlazePose/Vision | Kinect ≠ phone pose; small. |
| **UI-PRMD** | Vicon + Kinect; 10 exercises (deep squat, lunges, sit-to-stand, shoulder), correct vs "non-optimal" reps; ~10 healthy people (count unverified) | Univ. of Idaho, Vakanski et al., [*Data* 2018](https://www.mdpi.com/2306-5729/3/1/2) | **Yes** (ODC PDDL, public domain) | — | Healthy, likely US | **Evaluation**: check squat/lunge thresholds (not covered by the AddBiomechanics check) | Errors are acted out by healthy people; old uidaho.edu page is gone. |
| **Lövdal runners' injury log** | 7 years (2012–19) of daily training logs from 74 Dutch high-level runners, with injury events; replication notebook | Univ. of Groningen, [DataverseNL](https://dataverse.nl/dataset.xhtml?persistentId=doi:10.34894/UWU9PV) | **Yes** (CC0; citation asked) | Paper (IJSPP 2021) reported AUC ~0.72 for a day-level model (**verify before quoting**) | Dutch elite runners | **Server**: training-load "take care" flag in Running/Performance Lab, not a diagnosis | Elite runners ≠ app users; injury prediction is weak everywhere. |
| **MM-Fit** | 20 workout sessions: phone, watch, earbud sensors, RGB-D video, pose | Univ. of Edinburgh, [Zenodo 7672767](https://zenodo.org/records/7672767) | Video record **yes** (CC BY 4.0); sensor part **unverified** | — | Small, not South Asian | Rep counting / exercise recognition | Check the sensor part's licence. |
| **PhysioNet Gait in Aging and Disease** | Walking data: young, old, Parkinson's | [PhysioNet gaitdb](https://physionet.org/content/gaitdb/) | **Yes** (ODC-By) | — | US | Gait-variability reference | Old and small. |
| **KIMORE** | RGB-D + skeleton; 78 people (44 healthy, 34 with motor problems); 5 low-back exercises; **clinical quality scores** | Univ. Politecnica delle Marche, Capecci et al., IEEE TNSRE 2019 | Described as "free"; **licence unverified** | — | Italian | Best real-patient quality labels **if** licence allows | Email the authors for commercial terms. |
| **FMS dataset** (Xing et al., *Sci Data* 2022) | 45 people, 7 Functional Movement Screen movements, 2× Azure Kinect, expert scores; 190 GB | [Nature](https://www.nature.com/articles/s41597-022-01188-7) / Figshare | Probably CC BY but **unverified** | — | Chinese | Server screening scorer if confirmed | Large download; single-site. |
| **ACL return-to-sport ML papers** | CART / random forest on ACL-RSI, time since surgery, strength tests | Various | No code or weights released | Paper-only | — | Copy the published variables into rules, with a physio | Shipping a return-to-sport **prediction** is medical-device territory. |
| **Osteoarthritis Initiative (OAI)** | Large knee OA cohort (X-ray, MRI, outcomes) | NIMH Data Archive | Free with application; **commercial terms unverified** | — | US | Training, only if a physio-led knee OA feature is planned | Application; terms. |

### Top 3: rehab
1. **IntelliRehabDS (CC BY 4.0)**: real patients with per-rep correct/incorrect labels. Map joints, then test the
   rehab thresholds and train a small server-side form classifier as a second opinion beside the rules.
2. **UI-PRMD (public domain)**: correct vs non-optimal squats and lunges, to check those thresholds.
3. **Lövdal runners' log (CC0)**: a training-load flag model for Running and Performance Lab. Runner-up: MM-Fit
   (CC BY) for rep counting.

**Honest verdict:** nothing found is better than Shred's rule thresholds as a ready-made, commercially licensed rehab
**outcome** model. These datasets are for testing and tuning the rules. Any trained model that replaces rules in the
medical-device rehab track needs a physio's sign-off and a clean data trail.

---

## 5. Nutrition

| Name | What / size | Maker + link | Licence: commercial? | Performance / notes | South Asian coverage | Plug-in |
|---|---|---|---|---|---|---|
| **USDA FoodData Central** | Nutrient database + API | [USDA](https://fdc.nal.usda.gov/) | **Yes** (CC0 / public domain; credit asked) | — | Raw ingredients; few dishes | **Server** nutrient backbone; free API key |
| **Nutrition5k** | 5,006 real cafeteria plates: overhead RGB-D, 4 side videos, per-ingredient mass and macros; 181 GB | Google, [GitHub](https://github.com/google-research-datasets/Nutrition5k) | **Yes** (CC BY 4.0, checked: "even commercially") | Results in CVPR 2021 paper; repo has an evaluation script | **None** (US cafeteria) | **Server**: evaluate and train portion/calorie estimation (e.g. check the Gemini food-photo estimates) |
| **Open Food Facts** | Packaged-food barcodes | [openfoodfacts.org](https://world.openfoodfacts.org/terms-of-use) | **Yes, with conditions**: ODbL database (share-alike for database changes), DbCL contents, CC BY-SA images; credit required | — | Some Pakistani brands | Barcode scanner (already noted in `docs/NUTRITION.md`) |
| **Pakistan Food Composition Table** (2001; minerals partly updated 2016) | Lab values for Pakistani foods | NWFP Agri Univ / UNICEF / Ministry of Planning, via [FAO INFOODS](https://www.fao.org/infoods/infoods/tables-and-databases/pakistan/en/) | **No licence found** | Out of date | Yes | Cross-checking values only |
| **IFCT 2017** (India) | Lab values for South Asian raw foods | ICMR-NIN | Request from NIN; not open for redistribution | — | Yes | Reference only |
| **FoodSeg103** | 7,118 images, 104 ingredient classes | CMU / SMU, [GitHub](https://github.com/LARC-CMU-SMU/FoodSeg103-Benchmark-v1) | Code Apache 2.0; **dataset licence not stated** | Best 45.1 mIoU (ViT-B MLA) | Few | Evaluation at most |
| **Khana** | 131k images, 80 Indian dish classes | [arXiv 2509.06006](https://arxiv.org/html/2509.06006v1) | **Dataset licence not stated** (paper CC BY-NC-ND) | ConvNeXt-S 86.7% top-1 | Indian; no Pakistani dishes listed | Ask the authors |

### Top 3: nutrition
1. **USDA FoodData Central (CC0)**: nutrient backbone.
2. **Nutrition5k (CC BY 4.0)**: portion and calorie evaluation and mass-model training on the server. It says nothing
   about Pakistani dishes.
3. **Open Food Facts (ODbL)**: barcodes, with credit and share-back.

**Food photos:** no openly licensed South Asian food-photo set could be verified. The only clean path to recognising
Pakistani dishes is Shred's own consented user photos, labelled against its Pakistani dish list.

---

## Do not use (licence)

| Item | Why |
|---|---|
| mcPHASES (for training or product) | PhysioNet credentialed licence: scientific research only |
| Kaggle PCOS (Kerala) and models trained on it | CC BY-NC-SA; also a diagnosis |
| Clue / Columbia foundation model and data | Data not public; paper CC BY-NC-ND |
| Oura, WHOOP, Apple, Natural Cycles, Ava, Huawei/Yu data | Proprietary; case-by-case permission only |
| Columbia `cycle_lengths.npz` | Simulated, not real data |
| HAM10000 | CC BY-NC 4.0 |
| Fitzpatrick17k (original and HF copy) | CC BY-NC-SA |
| DDI (Stanford) | Research agreement: no commercial use, no derivatives, no clinical use |
| DermaCon-IN (South India) | CC BY-NC-SA 4.0 (could ask authors for a commercial licence) |
| MST-E (Monk examples) | Research / annotator training only; must not train models |
| ACNE04 and its Roboflow copies | Academic use only; uploaders' CC BY labels don't override it |
| DermNet free images | CC BY-NC-ND and clause 25 bans AI training (paid AI dataset exists) |
| FFHQ, FFHQ-Wrinkle and its released weights | CC BY-NC-SA |
| CelebAMask-HQ and any face/hair parser trained on it | Non-commercial research only |
| LaPa | Non-commercial |
| Chicago Face Database incl. CFD-INDIA | Non-commercial research only; no redistribution to AI services |
| Casual Conversations v1/v2 (for training) | v1 evaluation only; v2 restricted |
| ISIC images marked CC BY-NC | Non-commercial |
| UniDataPro HF hair sets; TrainingDataPro sample | NC-ND / ND |
| DermLIP, DermFM-Zero | CC BY-NC (from the earlier search) |
| REHAB24-6 | CC BY-NC 4.0 (checked) |
| Fit3D | Licence bans training for commercial use of any kind |
| Fitness-AQA | Non-commercial |
| FLEX | Academic use only |
| Food-101 and every model trained on it (incl. `nateraw/food`) | Images owned by Foodspotting users; "scientific fair use" only |
| UECFoodPix, UEC-256 | Non-commercial research (UEC-256 unverified, likely same) |
| MM-Food-100K | OpenRAIL-M non-commercial; paid licence on request |
| IndianFoodNet (Roboflow) | Academic research; commercial needs permission |

**Avoid until someone reads the licence:** KIMORE, Xing FMS, OAI (commercial terms), MM-Fit sensor part, Figaro-1k,
iBugMask, SD-198, Khana, ISIA Food-500, Food2K, FoodSeg103 data and FoodSAM weights, Roboflow "Pakistan Foods",
acne and hair sets whose photo origin is unknown, Hartmann 2026 data.

---

## Sign-ups QK would need (only if pursued; nothing has been started)

| For | Steps | Cost |
|---|---|---|
| **mcPHASES** (research benchmark only) | 1. Create a PhysioNet account at physionet.org. 2. Apply for credentialed access (needs a referee). 3. Complete the CITI "Data or Specimens Only Research" course and upload the certificate. 4. Sign the mcPHASES data use agreement on its page. Ask PhysioNet in writing whether research inside a company is acceptable. | Free |
| **Google Derm Foundation** | On Hugging Face, sign in with a company account, open google/derm-foundation, read and accept the Health AI Developer Foundations terms. | Free |
| **SCIN** | None: public Google Cloud bucket. Read the SCIN licence (re-identification ban). | Free |
| **USDA FoodData Central API** | fdc.nal.usda.gov → "Get an API Key" (api.data.gov form, email only). | Free |
| **UK Biobank** (research only) | Register on the UK Biobank access portal → institution and researcher approval → project application → pay fee. | ~£3,000 / 3 years + cloud |
| **OAI** | NIMH Data Archive account via eRA Commons or Login.gov, then data access request; read commercial terms first. | Free |
| **KIMORE, Hartmann 2026, SkinAnalysis, DermaCon-IN, Khana** | Email the corresponding authors and ask explicitly for **commercial** use terms. | Unknown |
| **DermNet AI dataset** | Application form on dermnetnz.org; price quoted. | Paid |
| **Unidata hair-loss sets** | Sales contact; contract must explicitly allow model training. | Paid |

---

## Decisions for QK

1. **Fund a consented selfie panel and a dermatologist to label it?** This is the only route to testing the skin check
   on real faces across Pakistani and UAE skin tones. It would also feed hair tracking.
2. **Collect consented food photos** to build a Pakistani dish recogniser?
3. **May a trained model ever replace rule thresholds in rehab?** Needs a physio's view, given the medical-device route.
4. **Ask KIMORE's authors for commercial terms?** It is the best real-patient exercise-quality set.

Settled by this search (for the record): there is no open, commercially licensed trained model or large
individual-level dataset for the menstrual cycle. Shred's rules plus cited evidence remain the right base.

---

## Head-to-head: outside models vs Shred (added later on 11 Dec 2026)

QK's question: are any of these better than what Shred does now, and if so, switch.

| Area | What was compared | Result | Switched? |
|---|---|---|---|
| Skin | Top pick (MediaPipe Face Landmarker) | Shred already uses it (`js/skinface.js`). | Nothing to switch |
| Cycle, dates | Shred's estimate vs 5 alternatives, incl. pulling towards the population average (the core of the Columbia model) | Already tested on 100 held-out women (`docs/design-comparison-marquette.md`): no alternative clearly better. | No |
| Cycle, temperature | Shred's research-only rule vs Oura/Ava methods | Not testable: the only open temperature data (mcPHASES) needs PhysioNet credentials. | No |
| Hair | — | No outside model replaces anything; Shred doesn't measure hair from photos. | No |
| Rehab form | Shred's real per-rep rules vs a small trained model, on UI-PRMD and IntelliRehabDS, scored on unseen people | Squat (side) and lunge: no clear difference. Curl (elbow flexion): model better (74–76% vs 87–89% agreement). Sit-to-stand: probably better. Shoulder raises: model far ahead, but only because Shred's gym raise rule flags anything above 110°, so full-range rehab raises always fail. Full report: `docs/rehab-form-vs-trained-2026-12-11.md`. | **Not yet**: lab skeletons only, no phone test, and rehab thresholds await physio sign-off |
| Food photos | Shred's photo-to-calories on 60 weighed Nutrition5k plates vs published models | Shred about 60% off on US cafeteria food (largely outside its Pakistani catalogue). Published models reach 15–26%, but none have released weights and all are trained on that one cafeteria only. Full report: `docs/food-photo-nutrition5k-2026-12-11.md`. | No usable model exists |
