# Shred accuracy audit and psychology plan

**Date:** 3 December 2026 · **Branch:** `claude/simple-journey` · **Scope:** every module compared with the professional it stands in for, plus a plan for a psychology section in the Mind tab.

**How this was done.** Seven passes ran side by side, one per module group plus one for mental health. Each pass read the code, ran its tests, probed suspect functions with small scripts, and checked the evidence on PubMed, Consensus and primary sources. No app code was changed. File and line numbers refer to the branch above as of today.

**Verdicts.** *At par*: does what the professional does, within the limits of the method. *Close*: right method, but unvalidated or missing a piece. *Gap*: the professional does something the app does not, or does it less safely.

---

## 1. The short version

| Module | Compared with | Verdict | Biggest issue |
|---|---|---|---|
| Menstrual cycle | Cycle-prediction research | **At par** | None blocking. 2.2 days average error on real data (Marquette, 159 women) |
| Strength & conditioning | NSCA/UKSCA coach | **At par** (adults) | No youth or masters rules |
| Nutrition | Registered dietitian | **Close** | Diet-break calorie bug; teenagers, underweight users and pregnancy get a deficit |
| Supplements | Sports dietitian (ISSN/AIS) | **At par** | No 200 mg cap per caffeine dose |
| Injury rehab | Physio, doctor, rheumatologist | **Close**, with one **dangerous gap** | No inflammatory-arthritis screen for joints; self-reported diagnosis skips fracture flags |
| Performance lab & combine | Sports-science lab | **Close** for timing tests, **gap** for bar speed and force | Jump bug (reads ~1.3 cm low); live "bar speed" is not bar speed |
| Camera biomechanics | Motion-capture lab | **Gap** for numbers, **close** for coarse cues | Never tested on a real person against a reference |
| Phone-on-limb sensor | Goniometer | **Close to par** | Measures against gravity, not the trunk |
| Heart rate (fingertip) | ECG / chest strap | **Close to par** at rest | HRV inflated at 30 fps; untested on real people |
| Longevity & bloods | Validated tests, lab ranges | **Close** | Blood-report unit bug misreads values without warning |
| Brain training | ACTIVE trial and the brain-training evidence | **Close** | "Proven" label on a much smaller dose than ACTIVE |
| Psychology / mental health | Psychologist | **Not built** | Plan in section 5 |

**What the tests show.** `npm test` runs 154 test files and about 4,000 checks. 152 files pass. The two failures are speed limits (`volume.test.mjs`: 614 ms for 20,000 sets; `muhammad-offline.test.mjs`: 331 ms for a spoken meal against a 180 ms reference), and they failed while six research jobs shared the machine. They are not accuracy failures, but worth rerunning on a quiet machine. **Almost every accuracy test uses synthetic data with a known answer.** The tests prove the maths. They do not prove the app is accurate on a real person. The only real-data validation in the app is the cycle evaluation.

**The ceiling.** A phone cannot examine a joint, measure force or read an ECG. Where a test only needs timing or counting (cycle dates, jump flight time, sprint splits, resting pulse), a phone can come close to the lab. Where it needs force, 3D angles or a hands-on examination, it cannot, and the honest target is "consistent enough to track your own change".

**Update, later on 3 December.** Five of the bugs and two of the safety gaps are now fixed in code and tested (section 6). Nothing is committed. The fixes still need professional sign-off before release, and none of them replaces the real-person validation in section 8.

---

## 2. Bugs found (fix before anything else)

None of these is caught by the current tests. Each was reproduced by a probe script.

| # | Bug | Where | Effect | Fix |
|---|---|---|---|---|
| B1 | Blood-report reader takes the first unit it knows anywhere on the line, not the unit next to the number | `js/bloodread.js:38` `unitIn()` | `Vitamin D 18 ng/mL (45 nmol/L)` is saved as **18 nmol/L** (true 45). B12 the same. HbA1c, glucose and testosterone lines with two units are rejected. UAE reports often print both units. | Use the unit next to the chosen number. Add these five lines as tests. Create the missing `tests/bloods.test.mjs` (named in `js/bloods.js:9` but absent). |
| B2 | A check-in choice during a diet break is applied against the "lose" baseline | `js/adapt.js:142-144` `applyChoice` | 90 kg man on a break at 2,370 kcal picks "+100" and gets 2,944 kcal (+574). The adjustment stays after the break, so his "cut" sits above maintenance. With a dated goal plan, "−100" becomes −130. | Take the baseline from `targets()`, or clear `kcalAdjust` when a break starts and ends. One test per case. |
| B3 | Combine jumps run without a scale, so the take-off correction is skipped | `js/combine/ui.js` calls `analyseJumps(frames, {})`; `js/jump.js:47` | CMJ and single-leg jumps read about **1.3 cm (3–4%) low**. Peak power and left/right gap inherit the bias. | Reuse the scale-free threshold extrapolation already in `combine/tests.js:50-53`. Add a no-scale case to `tests/measurement.test.mjs` (it only tests with a scale). |
| B4 | Live "BAR SPEED / PEAK" is wrist speed relative to the hips | `js/prolab.js:24-28, 167` | MediaPipe world landmarks are centred on the hips. On a squat or deadlift the hips move with the bar, so most of the bar's movement is lost. Shown in m/s. | Rename it "Hand speed (relative)", or feed it from BarTracker's vertical speed. Never show m/s here. |
| B5 | No visibility gate on knee bend, knee straightening and ankle range tests | `js/rom.js` ~90-110 | Low-confidence guessed frames count. Shoulder and trunk tests already require 0.6. Published data: the gate is what lifts knee agreement from ICC 0.43 to 0.77 (PMID 42976294). | Same 0.6 gate, plus a test. |
| B6 | Side-view gait reports left/right symmetry using the far leg, which the tracker guesses | `js/gait.js` | Synthetic walker shows a 27% step asymmetry that was never set; stance reads 67–70% (textbook ~60%). | Film both sides; compare only the near leg each time. |
| B7 | Heart-rate correction reports its error on the same pairs it was fitted on | `js/hr.js:212` `fitCorrection` | Error looks better than it is; a slope from 10 pairs can overfit. | Leave-one-out error, or fit the offset only until 30+ pairs. |
| B8 | HRV inflated at 30 fps | `js/hr.js`, `js/vitals.js:134` | Synthetic: true 8.3 ms reads 10.6 ms at 30 fps (+28%), 9.8 ms at 60 fps. iPhone browsers cannot switch on the flash. | Refuse HRV below 60 fps in the web build, or label it "lower precision". |
| B9 | Alertness check counts a lapse at 500 ms | `js/brain.js:203-226` | 500 ms is the 10-minute PVT. The 3-minute version uses 355 ms and 2–5 s waits (Basner 2011). | Switch to 355 ms and 2–5 s waits for the 3-minute test. Measure touch latency once. |
| B10 | Wrong citation | `js/fitnessage.js:20-23` | The DOI cited as Aspenes 2011 is Loe 2013 (PLoS One, PMID 23691196). The numbers match Loe. | Fix the citation. |

---

## 3. Module by module

### 3.1 Performance lab and athlete combine: compared with a sports-science lab

| Test | App method | Lab method | Evidence for the phone method | Verdict |
|---|---|---|---|---|
| CMJ height | Flight time from pose-tracked foot height, `jump.js:19-66` | Force plate (impulse–momentum) | My Jump (hand-picked frames, 240 fps) vs force plate ICC 0.997, bias 1.1 cm (Balsalobre-Fernández 2015, doi 10.1080/02640414.2014.996184). Shred's automatic method has no validation of its own. Synthetic: ±0.6 cm at 240 fps, ±4.7 cm at 30 fps. | **Close** (after B3) |
| Peak power | Sayers 1999 equation, `combine/tests.js:23` | Force plate | Population equation; individual error is several hundred watts | **Gap** (estimate only) |
| Reactive hops (RSI) | Flight and contact per hop, best 5 | Contact mat or force plate | My Jump 2 RSI ICC 0.95–0.98 (Haynes 2019); every device had RSI CV ≥12.5% (Montalvo 2021) | **Close** at ≥120 fps, **gap** at 30 fps (one frame ≈ 15% of a 200 ms contact) |
| Flying 10 m, 5-0-5 | Hip crossing tapped cone lines | Timing gates | MySprint SE 0.007–0.015 s (Romero-Franco 2017); CODTimer vs gates r 0.964 (Balsalobre-Fernández 2019) | **Close**. The precision shown counts frame timing only, not parallax, which usually dominates. |
| Nordic | Break-point angle | NordBord force / dynamometer | Angle vs eccentric torque r 0.58 (Lee 2017) | **Gap**: an angle, not a force. Fine as a trend. |
| Bar speed and e1RM | Wrist/shoulder landmark × scale; load–velocity fit, `vbt.js:81-91` | Linear position transducer | Bar-tracking apps reach SE 0.03–0.05 m/s (PowerLift). No study validates landmark-based speed. A 0.03 m/s bias moves bench e1RM ~4 kg. | **Gap** |
| 3D lab | 2–4 synced phones | 8+ camera markers at ≥200 Hz | ~6.4° for 3 synced cameras; single-camera MediaPipe valgus ~19° off in absolute value (Asaeda 2024) | **Gap** for absolute angles, usable for trends |
| Combine scoring bands | Linear between band edges, under-16s not scored | Population norms | Bands unsourced (labelled provisional) | Guide only |

**Wording to change.** `index.html:484, 493, 502` still say "knee-injury risk", "ACL-injury risk sign" and "back-injury risk factor", which `docs/athlete-combine.md` says were removed. `lab3d.js:218` "Within the 15° the ICC allows" is a legality verdict from two phones sampled at 30 Hz (`lab-ui.js:52`). Drop it and say an accredited test is needed. `app.js:2614` "(±5%) … exact speed": remove the figure and "exact". `app.js:2603/2612` show m/s and e1RM, which contradicts `SCIENCE.md:667` (only the *change* in speed is used). Label them "estimate, not checked against a bar-speed sensor".

**Ceiling.** Timing tests at ≥120 fps can come close to gates and contact mats. Bar speed reaches about ±0.05 m/s only with true bar or plate tracking. Force cannot be measured.

**What closes it.** One validation day: 20–30 athletes, iPhone at 240 fps next to a force plate (CMJ, 10/5 hops), dual-beam gates (fly-10, 5-0-5) and a transducer (squat and bench at 4–5 loads plus a true 1RM), repeated on a second day. Report ICC, Bland–Altman bias and limits, CV and smallest real change.

### 3.2 Camera biomechanics: compared with a motion-capture lab

Pipeline: MediaPipe Pose Landmarker (BlazePose, 33 points; lite/full live, heavy for uploads), `pose.js:1-37`. Angles are 2D from pixels (`angles.js:16-27`). 3D world points are used only to reject a limb turned more than 30° out of the camera plane (`rom.js:43-58`). One-Euro filter, visibility gate 0.5, 95th percentile rather than a single maximum.

| Capability | Evidence | Verdict | Phone ceiling |
|---|---|---|---|
| Live joint angles and form cues | Single-camera BlazePose knee: squat ICC 0.43, RMSE 25° without a quality gate; static RMSE ~15° (PMID 42976294). Ankle unreliable (PMID 37744429). | **Gap** for numbers, **close** for coarse cues | ~4–8° side view, good light; OpenCap 2 cameras ~4.5° (PMID 37856442) |
| Rep counting | No real labels yet; `accuracy.js` collects "Was QK right?" | **Unverified** | ≥95% exact plausible for slow lifts |
| Camera range of motion | As above | **Gap** | ~5° side view |
| Phone-on-limb sensor (`limb.js`) | Knee ICC 0.75–0.95 (PMID 38812867); app ICC 0.79 vs goniometer 0.36 between raters (PMID 38714213) | **Close to par** | 2–4°, equal to or better than a goniometer |
| Front-view knee drift / pelvic drop | Valgus ~19° off 3D in absolute value (PMID 39281584); 2D front-view hip angles poor (PMID 32066107) | **Gap** (screening only) | Change from own baseline only |
| Gait, side view | Cadence usable; angles 4–8°; nothing validates footstrike at 30 fps | Cadence **close**, angles and stance % **gap** | Cadence ±1–2 steps/min |

**Wording to change.** `gait.js:173` and `kneetest.js` name the "Trendelenburg sign", say it "points to a weak glute medius" and is "linked to knee and lower-back pain". `gait.js` says >15% asymmetry "suggests incomplete rehab". These name a clinical sign and a cause from a view that cannot measure it. Say "your hips weren't level" and drop the cause. `limb.js` measures the arm against gravity, so a backward lean inflates shoulder flexion: add "keep your back against a wall".

**What closes it.** 20–30 healthy adults filmed with Shred and Vicon/Qualisys at the same time, plus a goniometer for range of motion. Report Bland–Altman bias and 95% limits, ICC(2,1), MAE and RMSE per joint, per view, per phone. A rehab subgroup only after ethics approval (DSREC). `tools/validate` and `TESTING.md` are already built for this. Rep counting: collect at least 500 labelled sets before quoting any figure.

### 3.3 Heart rate and HRV: compared with ECG and a chest strap

Fingertip camera, red/green average, peak detection refined against an average beat shape, beats rejected outside 300–2000 ms or >20% off the median (`hr.js`). **No SpO2, blood pressure, stress score or AF detection anywhere** — good, because each of those is medical-device territory.

| Capability | Evidence | Verdict |
|---|---|---|
| Resting HR (15 s) | Contact-PPG apps vs ECG MAE 2–4.5 bpm (Coppetti 2017, PMID 28464700); no significant bias at rest in sinus rhythm (De Ridder 2018, PMID 31758768); worse in AF (PMID 30269602). Synthetic: 48–165 bpm all within ±2. | **Close to par** at rest (Shred itself unverified) |
| HRV (RMSSD) | Phone PPG vs ECG TEE ~6% in athletes at rest (Plews 2017, PMID 28290720) | **Close** with flash and ≥60 fps; **gap** at 30 fps (B8) |
| Skin tone | Mixed evidence, mostly for wrist reflectance PPG (PMID 36376641); fingertip less studied | **Unverified** |

**Wording to change.** `vitals.js:217` "usually within a few beats of a medical monitor" is true of the literature, not of Shred. Change it to "Phone readings are estimates." `vitals.js:175` drop "accurate". When irregular beats keep failing a reading, add one neutral line: "If this keeps happening, mention it to your doctor." Never name AF.

**What closes it.** 30 seated adults, Shred against a Polar H10 or ECG, at 30 and 60 fps, across Fitzpatrick skin types I–VI. Report HR MAE and Bland–Altman, and RMSSD error.

### 3.4 Injury rehab: compared with a physio, a doctor and a rheumatologist

| Area | App | Clinician | Verdict |
|---|---|---|---|
| Triage logic | Worst "yes" across four levels, emergency numbers by region (`rehab.js:136-175`) | History, examination, red flags weighed together (Finucane 2020, PMID 32438853) | **Close**, but a self-reported diagnosis skips items (below) |
| Red flags | 5 general, area sets, post-op set (`rehab.js:28-118`): cauda equina (GIRFT wording), DVT/PE, cardiac, Ottawa ankle/knee, Canadian C-spine, scaphoid, compartment syndrome, stress fractures, GCA, SAH, myelopathy, spinal infection | IFOMPT, Ottawa, NICE CKS | **Close**, above most consumer apps |
| Inflammatory arthritis | One back-pain item (`rehab.js:49`), all four features required, spine/pelvis only, `assess` level. **No screen for joints.** | ASAS needs 4 of 5 (PMID 19147614); Berlin 2 of 4 (PMID 16447233); NICE NG65 features; EULAR early-arthritis referral: ≥3 swollen joints, positive squeeze test, morning stiffness ≥30 min (Emery 2002, PMID 11874828); NICE NG100 | **Dangerous gap** |
| Programmes | 57 in 13 areas citing NICE NG59/NG226, JOSPT, Aspetar, LEAP, UK FROST | Guideline-based, adjusted after examination | **Close** (needs physio sign-off, `rehab.js:18-19`) |
| Progression | Time plus criteria, next-morning pain rule (Silbernagel, PMID 17307888), two red check-ins trigger review, surgeon lock (`rehab.js:1045-1424`) | Criteria plus judgement | **Close** |
| ACL return to sport | ≥9 months, quad ≥90% by clinician dynamometer, 4 hop tests ≥90%, readiness ≥60/100 | Same battery plus ACL-RSI; side-to-side ratios overstate function (Wellsandt 2017, PMID 28355978) | **Close** |
| Outcome measures | PSFS, pain 0–10, chair stand, TUG, hops, ROM with error bands, Bland–Altman goniometer comparison | KOOS, ODI, NDI, QuickDASH, SPADI, LEFS, STarT Back, VISA | **Gap** (deliberately not built: licences) |
| Yellow flags / mood | Education card only | STarT Back, Örebro | **Gap** |
| Discharge | "Last phase" text | Discharge criteria, self-management plan, when to come back | **Gap** (minor) |
| Clinician mode | Anyone sets a name, role and PIN (`app.js:3123-3140`); report says the name is unverified | Registered clinician | **Gap** |

**Ranked by danger.**
1. **No inflammatory-arthritis screen for joints.** Knee OA, hip OA, thumb-base and tendon programmes would load a joint with early rheumatoid or psoriatic arthritis. NICE NG226 calls knee/hip pain OA only at age ≥45 with morning stiffness ≤30 min; the code checks neither before `kneeOA` or `hipOA` (`rehab.js:466, 522`). Early arthritis needs a specialist within weeks.
2. **The back-pain inflammatory item is built to miss people.** It needs all four features in one question, is skipped when the user taps "diagnosed", is not asked for the neck or upper back, and never asks about psoriasis, uveitis, IBD or family history.
3. **One tap on "diagnosed" also skips trauma flags** (deformed wrist, can't weight-bear after a fall, Achilles snap, neck pain after trauma at ≥65, Ottawa rules; `rehab.js:53-100, 179`).
4. **The surgeon lock can be bypassed**: a patient can create their own clinician PIN.
5. **Missing red flags:** aortic aneurysm, polymyalgia rheumatica, gout/crystal arthritis, hip avascular necrosis, joint bleeding on blood thinners, night sweats, the full cervical vascular list (5Ds/3Ns), upper-neck instability in RA or Down syndrome, kidney/visceral referred pain, and no under-18 gate.
6. **Possible under-triage (doctor to confirm):** a hot, red, swollen joint is "same-day doctor" where suspected septic arthritis needs hospital the same day; pain down both legs is "within 2 weeks" where GIRFT treats it as a cauda equina at-risk sign.

**Wording to watch.** "They can restart it in Clinician mode" (`app.js:2973`) when anyone can be a clinician. The OA reassurance line (`rehab.js:469`) assumes OA without a screen. "The shoulder capsule becomes inflamed then stiff" (`rehab.js:348`) and programme names like "plantar fasciitis" name a pathology, which is diagnosis-adjacent under D-013.

**Ceiling.** No hands-on examination: no palpation for synovitis, real squeeze test, effusion grading, neuro or vascular checks. The right target is a high-sensitivity rule-out screen with deliberately low thresholds, accepting extra referrals.

**What closes it.** (1) A rheumatologist designs a 2-of-N screen for back and joints, asked in every area and not skippable. (2) Physio sign-off on every flag and level, plus the missing flags. (3) Self-report never suppresses trauma or fracture flags. (4) Verified clinician identity (DHA/MOHAP registration), as a separate account. (5) A sensitivity study: run the app's triage on clinic patients and compare with a blinded clinician's decision. (6) Licence region-specific questionnaires and STarT Back. (7) D-013 regulatory route: treat the area as probable SaMD (ISO 14971 risk file, IEC 62304, ISO 13485), class to be confirmed by counsel.

### 3.5 Strength and conditioning: compared with a qualified S&C coach

| Capability | App | Verdict |
|---|---|---|
| Needs analysis | Sport/role templates plus Combine weakest quality (`athletes.js`, `periodise.js` `nextBlock`) | **Close** (no injury history or training age) |
| Periodisation | General prep → Max strength → strength-speed → speed-strength → speed → in-season → taper; deload every 4th week at 60% of sets; taper ~half work at same load (Bosquet 2007) (`periodise.js:15-31`) | **At par** (3-week blocks never deload) |
| Match week | Heavy MD-4, power MD-2, 15-min primer MD-1, recovery MD+1; two-game weeks handled (`periodise.js:83-101`) | **At par** |
| Load | RIR, weekly wave ×1.10 / ×0.85 of the 8-rep load, Epley to 12 reps (`progression.js:169`) | **At par** |
| Progression | Linear then wave after a stall; reps before load on isolation; hold if bar speed drops ≥30% or form fails; −10% after two misses (`progression.js:96-150`) | **At par** |
| Volume | 10–20 hard sets per muscle per week, ≤10 per session (`frequency.js:25`, `programs.js:36`); `volume.js` tracks tonnage, not hard sets per muscle | **Gap** (minor) |
| Load monitoring | Hooper readiness vs own baseline; sRPE, monotony, strain; acute:chronic >1.3 hedged with Impellizzeri 2020 (`load.js`) | **At par** |
| Running | No run >10% longer than the longest in 30 days (PMID 40623829); gentler track for BMI 30+, injury, 45+ new runners | **At par** |
| Fight camp | ISSN 2025 position stand; no cuts under 18 | **At par** |
| Youth and masters | Only running and fight camp look at age | **Gap** (Lloyd 2014, PMID 24055781; Fragala 2019, PMID 31343601) |

**Wording.** `athletes.js:44` "each cut injuries in trials" and `load.js:79` "Big jumps raise injury risk" read as prevention claims. Use "linked to fewer / more".

**Ceiling.** Template-level programming with good autoregulation. It cannot judge movement quality in person or run team GPS loads. **What closes it:** age-banded rules for youth (Lloyd) and older adults (Fragala); hard-set counting per muscle; review by a CSCS of the templates.

### 3.6 Nutrition and supplements: compared with a registered dietitian

| Capability | App | Verdict |
|---|---|---|
| BMR | Mifflin-St Jeor (`nutrition.js:719`): within 10% of measured for ~82% of non-obese people (Frankenfield 2005, PMID 15883556). No Katch-McArdle when body fat is known. | **Close** |
| Activity | Job factor + 4 kcal/kg per session, or step band (`journey.js:28-34`) | **At par** |
| Adaptive target | 21-day trend every 14 days, ±100–150 kcal nudges, handles Ramadan and period week (`adapt.js`). MacroFactor back-calculates burn; Shred nudges, so it is slower. | **Close** (and see B2) |
| Protein | 2.0 g/kg cutting, else 1.8; reference weight above BMI 30; ≤35% of calories (Morton 2018, Helms 2014) | **At par** |
| Loss pace | 0.7%/wk under BMI 25, 1.0% above, ≤1.5 kg/wk (Garthe 2011) | **At par** |
| Calorie floor | Higher of 1,200 / 1,500 and 90% of BMR | **At par for adults** |
| Food database | USDA, CoFID, Pakistani lab study (Khan 2019), Indian Nutrient Databank; each row cited; cook-dependent fat | **Close** (not checked against weighed or lab-analysed plates; INDB licence open, `NUTRITION.md:31`) |
| Meal phrases | 135/135, 60/60, 40/40 understood exactly (training, holdout, blind sets) | **At par** for parsing |
| Photo logging | Gemini 3.1 Flash-Lite: 38/70 right, 20 one-tap fixes, 12 wrong. Calorie accuracy not measured. Published: photo apps under-count by 250–345 kcal a meal. | **Gap** |
| Supplements | ISSN/EFSA/PCOS 2023 doses, blocked for under-18s and pregnancy, kidney/thyroid/liver/heart/medication rules, evidence tiers | **At par** (no 200 mg cap per caffeine dose: 130 kg user is told 390 mg) |
| Eating-disorder safeguards | Chatbot keyword handover only (`chatbot.js:27`) | **Gap** |
| Medical conditions | `targets()` ignores pregnancy, diabetes and kidney disease (flags exist in `supplements.js`) | **Gap** |

**Safety gaps.** A 15-year-old girl at 52 kg choosing "lose" gets 1,260 kcal (`nutrition.js:718` accepts age 14+). Someone at BMI 16.6 choosing "lose" gets 1,210 kcal (`goalweight.js:61` only checks the *target* BMI). A pregnant or breastfeeding user can be given a deficit.

**Ceiling.** A good self-guided calorie and macro tracker. Medical nutrition therapy (diabetes, kidney disease, pregnancy) needs a clinician. Personalised prescriptions may also count as licensed nutrition practice (D-010 open).

**What closes it.** Maintenance only under 18; block "lose" below BMI 18.5 with a referral line; reuse the pregnancy and kidney flags in `targets()`; a SCOFF-style check before weight-loss goals; cap caffeine at 200 mg a dose; a weighed-plate study of ~100 plates using the existing `calibrate.js` CSV export; spot-check 30 core dishes against lab values; dietitian review of floors and rules.

### 3.7 Longevity, fitness age and bloods: compared with validated tests

| Capability | App | Verdict |
|---|---|---|
| Fitness age | HUNT non-exercise VO2 model (`fitnessage.js:14-41`); VO2 error ~±5–6 mL/kg/min, i.e. roughly ±5–10 years; shown as a single year | **Close** (show a band) |
| Levers | "Bring your waist down 5 cm, −N yrs" moves the model, not measured fitness | Wording gap |
| Sit-to-rise, one-leg stand, push-ups, resting HR, steps | Effect sizes from Brito, Araújo 2022, Yang 2019, Kodama, Zhang, Paluch 2022; bands labelled provisional | **At par** for sources |
| Grip | Collected (`longevity.js:26`) but unused | **Gap** (Dodds 2014 centiles; PURE: each 5 kg lower, HR ~1.16 for death) |
| Gait speed | Not measured | **Gap** (4 m gait speed, Studenski 2011) |
| Biological age | Refused on purpose (`longevity.js:2`) | **Correct** |
| Blood log | 17 markers, correct unit factors, lab's own range first, urgent/review tiers; never names a condition | **Close**, but near clinical decision support (D-013) |
| Report reading | On-device OCR, then pattern extraction, then the user confirms | **Bug B1** |
| Skin | Own ratings, lighting check, UV estimate, one sunscreen RCT | **At par** |

### 3.8 Menstrual cycle: compared with cycle-prediction research

Next period = median of the last 6 usable cycles, range calibrated to her own variability, no 28-day default (`predict.js`). On real Marquette data (159 women, 1,637 cycles, walk-forward): **average error 2.20 days** (2.04 with 6+ past cycles), beating a fixed 28 days (2.83) and "same as last" (2.79). Within ±1/±2/±3 days: 50% / 70% / 80%. The real start fell inside the shown range 82.6% of the time (83.5% held out), median width ~7 days. Ovulation is never inferred from dates; only "possibly after ovulation" from a sustained wrist-temperature rise behind a research flag. LH tests are recorded, never interpreted. "Not contraception… can't detect pregnancy… not clinically validated" (`predict.js:123`, `ui.js:179`). No fertile-window or safe-day output.

**Verdict: at par** for a dates-only method (Bull 2019, 600k cycles). **Ceiling:** about 2 days without temperature. **Next step:** validate the wrist-temperature path on real data (PhysioNet mcPHASES, credentialed access) and get the gynaecologists' sign-off on the doctor checks.

### 3.9 Brain training: compared with the evidence base

| Capability | App | Evidence | Verdict |
|---|---|---|---|
| Speed Flash | UFOV-style, 2-down/1-up, 10 × ~4 min, 4-session boosters every 90 days (`brain.js:21-71`) | ACTIVE used ~10 × 60–75 min, boosters at 11 and 35 months. 20-year follow-up: speed training plus a booster HR 0.75 (0.59–0.95); without boosters HR 1.01 (Coe 2026, doi 10.1002/trc2.70197). After multiplicity correction every CI includes 1 (Dickens 2026, doi 10.1002/trc2.70280). | **Gap**: ~40 min against ~10 hours, yet labelled `proven: true` (`brain.js:109`) and "the drill with long-term evidence" (`brain.js:500`) |
| Other games and lab | "Trains this task" only (`brain.js:185-197`) | Near transfer only (Simons 2016; Melby-Lervåg 2016) | **At par** |
| Alertness check | 3-min PVT, trend vs own baseline | Basner 2011 | **Close** (B9) |
| Brain score | Weekly habit score | Not a measure of cognition | Rename "Brain habits" |
| Lessons | "Hearing aids and glasses… are brain protection" (`brain.js:433`); MIND diet "slower brain ageing" (`brain.js:427`) | Lancet Commission 2024 is observational; MIND diet RCT was null (Barnes 2023, NEJM) | **Over-claim** (reads as prevention) |
| Calm / sukoon / reflect | "May help", no-treatment note (`calm.js:123`) | Binaural beats g 0.45 (Garcia-Argibay 2019) | **Close**; the "Anxiety" goal label (`sukoon.js:25`) names a condition |

Lumosity paid the FTC $2M in 2016 for unsupported dementia and school claims. "Proven" on a 4-minute adaptation is the same kind of claim. **Fix:** remove `proven: true`; say "modelled on a task from a trial in adults 65+; our sessions are much shorter, and the long-term result came from a secondary analysis".

---

## 4. All gaps, ranked

| Rank | Gap | Module | Type of fix | Who |
|---|---|---|---|---|
| 1 | No inflammatory-arthritis screen for joints; back item built to miss | Rehab | Design + code | Rheumatologist |
| 2 | Self-reported diagnosis skips fracture and trauma flags | Rehab | Code | Physio sign-off |
| 3 | Teenagers, underweight users and pregnancy get a calorie deficit; no ED check | Nutrition | Code | Dietitian sign-off |
| 4 | Blood-report unit bug (B1) | Bloods | Code + tests | — |
| 5 | Diet-break calorie bug (B2) | Nutrition | Code + tests | — |
| 6 | Missing red flags; possible under-triage of hot joint and both-leg pain | Rehab | Code | Physio + doctor |
| 7 | Over-claiming wording (injury risk, Trendelenburg, "proven", brain protection, "within the 15°", "medical monitor", m/s and e1RM shown as exact) | Lab, biomech, brain, vitals | Copy | `compliance-checker` |
| 8 | Clinician mode unverified; surgeon lock bypassable | Rehab | Product + regulatory | Counsel (D-013) |
| 9 | Combine jump bias (B3) and live "bar speed" (B4) | Lab | Code + tests | — |
| 10 | Knee/ankle visibility gate (B5), far-leg gait symmetry (B6) | Biomech | Code + tests | — |
| 11 | No real-person validation of camera angles, jumps, sprints, bar speed or pulse | Lab, biomech, vitals | Validation study | Biomechanist / sports scientist |
| 12 | HRV at 30 fps (B8), correction overfit (B7), PVT threshold (B9) | Vitals, brain | Code | — |
| 13 | Photo calories and food database unvalidated | Nutrition | Weighed-plate study | Dietitian |
| 14 | Youth and masters S&C rules; hard-set counting | S&C | Code | CSCS review |
| 15 | Licensed outcome questionnaires, STarT Back, discharge screen | Rehab | Licences + code | Physio |
| 16 | Fitness-age band, grip norms, gait speed, citation (B10) | Longevity | Code | — |

**Three studies would cover most of rank 11.** (1) Sports-science day: force plate, gates and transducer next to an iPhone at 240 fps, 20–30 athletes, two days. (2) Motion-capture day: Vicon/Qualisys plus goniometer, 20–30 adults, plus the phone-on-limb sensor by two raters. (3) Pulse day: Polar H10 or ECG, 30 adults, skin types I–VI, 30 and 60 fps. Each reports Bland–Altman bias and limits, ICC and MAE. Until they run, no accuracy figure appears in the app or in marketing (D-013).

---

## 5. Psychology in the Mind tab: research and plan

### 5.1 What the leading apps do

| App | Psychology features | Regulatory status | Crisis handling |
|---|---|---|---|
| Headspace (Ebb, Care) | Meditation, CBT-style exercises, journaling; Ebb is an AI companion for problems below clinical level; Care adds coaching and therapy | Sold as wellness; no device clearance found for Ebb | Company-described risk detection that routes to more care |
| Calm | Meditation, sleep, breathing | Wellness | Signposting |
| Wysa | CBT chatbot, reframing, mood tracking; paid human coaches | FDA Breakthrough designation (May 2022) for chronic pain with depression or anxiety only (not authorisation); NHS referral assistant UKCA Class I; NICE HTE30 (Jul 2025) early value assessment | SOS button to helplines and a safety plan |
| Woebot | CBT chatbot | **Consumer app shut 30 June 2025**; founder cited the cost of FDA requirements (STAT) | — |
| Bearable | Mood and symptom log with correlations | Wellness tracker | — |
| MindDoc | Mood monitoring with CBT courses | "MindDoc auf Rezept" is a German DiGA for mild–moderate depression (CE-marked device) | — |
| NHS Talking Therapies digital (SilverCloud, Space from Depression) | Structured online CBT with a therapist | Inside a clinical service; NICE HTE8 | A clinician triages risk |

**The pattern.** Apps become regulated devices when they claim to treat a named condition, screen or triage for one, or run inside a clinical pathway. Wellness apps keep skills, tracking and meditation, and leave scores and treatment claims out. Woebot shows what crossing that line costs.

### 5.2 Evidence

- **Mental-health apps overall:** depression g 0.28 (NNT 11.5), generalised anxiety g 0.26, across 176 trials; CBT content, mood monitoring and reminders went with larger effects (Linardon 2024, World Psychiatry, PMID 38214614). Against active controls the effect is smaller, g 0.22 (Firth 2017, PMID 28941113).
- **Mindfulness apps:** depression g 0.24, anxiety g 0.28; no benefit over active comparisons (Linardon 2023).
- **People stop quickly:** median retention 3.9% at day 15 and 3.3% at day 30 across 93 apps (Baumel 2019, JMIR). Keep exercises short.
- **Activity planning (behavioural activation):** self-guided g 0.36 (Cuijpers 2026, 105 trials); digital versions help at 2–6 months, not 12 (Jia 2025). The best fit for a fitness app.
- **Expressive writing:** small (g 0.12), shows up later, raises distress straight afterwards (Guo 2022; Smyth 1998).
- **Movement:** walking or jogging g −0.62, yoga −0.55, strength training −0.49 for depressive symptoms; confidence low to very low (Noetel 2024, BMJ, PMID 38355154). In the app say "research links movement and mood"; do not name depression.
- **PHQ-9 / GAD-7** (Kroenke 2001, PMID 11556941; Spitzer 2006, PMID 16717171) are free to use and have validated Urdu (sensitivity 94.7%, specificity 88.9% at 10, Gallis 2018) and Arabic versions. **The licence is not the barrier; device status is.**
- **WHO-5** is CC BY-NC-SA 3.0 IGO since WHO's 2 October 2024 republication: commercial use needs WHO's permission.
- **PHQ-9 item 9 is a poor risk detector:** only 27–29% of "yes" answers were truly at risk (Na 2018; Chung 2022). It over-flags and creates a duty to act that an app with no clinician cannot meet.

### 5.3 Regulation

- **UAE devices:** Federal Decree-Law 38/2024 moved devices to the Emirates Drug Establishment (EDE). No EDE guidance on software or apps was found as of 3 Dec 2026. Saudi SFDA MDS-G025 names "an app that claims to treat an anxiety disorder" as a device — a regional signal, not UAE law.
- **UAE mental-health law:** Federal Law No. 10 of 2023 on Mental Health (in force 30 May 2024; executive regulations Cabinet Resolution 213/2025; not ADGM/DIFC). Counselling and therapy in Dubai need a Community Development Authority licence and ad approval; DHA advertising rules apply. **Never call a feature "therapy", "counselling" or "treatment".**
- **Comparisons:** FDA general wellness guidance (reissued 6 Jan 2026): wellness-only use and low risk. EU MDR Rule 11: software that outputs depression severity from a symptom score is Class IIb; any score used for decisions is at least IIa; home psychological exercises are low.
- **Pakistan:** DRAP Medical Devices Rules 2017 have no software provisions found (unverified); Sindh Mental Health Act 2013 and Punjab's 2014 amendment do not appear to cover self-help apps.
- **Health data:** Federal Law 2/2019 Art. 13 keeps health data in the UAE unless an exception applies. **Keeping entries on the phone only avoids this.**

### 5.4 Crisis signposting

| Number | Status |
|---|---|
| UAE 999 police, 998 ambulance | Standard, already in code |
| **800 4673 (800 HOPE)**, call or WhatsApp, Arabic and English | Verified as listed in 2026 (Emirates 24/7); hours unverified |
| 800 1717 (SEHA Istijaba), 800 506 (Dubai), 800 725 462 (Abu Dhabi Sakina) | Single secondary source each: **unverified** |
| Pakistan 1122 ambulance, 15 police | Standard, already in code |
| **Rozan 0800-22444** | Verified (findahelpline); Rozan also lists 0304-111-1741 |
| Umang 0311-7786264, Pakistan 1166 | **Unverified** (number attributed to two organisations) |

**Gap now:** `js/calm.js:122` (`showSupport`) and `js/mind.js:51` do not yet show 800 HOPE or Rozan. Test-call every number before release.

### 5.5 Proposed design

**Mind tab → Psychology card.** A **Need help now** button pinned at the top, then four tiles, then "My log".

| # | Feature | Evidence | Wording |
|---|---|---|---|
| 1 | **Plan a good thing**: pick 1–3 small activities, rate expected and actual enjoyment and satisfaction; can link to logged workouts | Moderate (self-guided g ≈ 0.36) | "Plan one small thing you'd enjoy or feel good finishing. Rate it after." |
| 2 | **Move and notice**: mood 1–5 before and after a workout, shown as the user's own trend | Moderate for exercise, low for the log | "Research links movement and mood. Here's how your sessions have felt." |
| 3 | **Thought check**: situation → thought → evidence for and against → a fairer thought. No score. | Moderate (CBT features, Linardon 2024) | "A thinking tool coaches and athletes use. It doesn't replace professional help." |
| 4 | **Write it out**: 15-minute prompt, spaced 1–3 days apart, heads-up first | Low (g ≈ 0.12) | "Writing about something hard can stir feelings up for a while. Stop whenever you like." |
| 5 | **Mood log**: five faces, optional tags (sleep, training, prayer) | Low–moderate | "Your log. No score, no diagnosis." |
| 6 | Existing worry time, grounding, Calm, reflect | As graded | Unchanged |

**Need help now.** One tap opens a full-screen sheet with no form. Country from the phone's locale, switchable. Each number is a tap-to-call link; 800 HOPE also gets WhatsApp. Works offline, logs nothing. UAE: 999/998 first, then 800 HOPE. Pakistan: 1122/15 first, then Rozan. Elsewhere: findahelpline.com. Plain "Back" to close. Keep the existing `SUPPORT_AT = 9` self-rating gate in sukoon. Before writing exercises, one optional line: "If you're thinking about harming yourself, use Need help now." Do not infer risk from text, keywords or scores.

**Words.** Use "skills", "tools", "plan", "log", "notice", "can help". Never "therapy", "treatment", "CBT programme", "depression", "anxiety disorder", "symptoms", "heal", "cure", "screen", "assess", "score", "risk". Footer on every Psychology screen: "Shred is a coaching app, not a medical or counselling service."

**Data.** On the phone only, ideally encrypted; excluded from iCloud backup; no analytics on text; one-tap "Delete all my entries"; no sync until D-013 settles.

**Not until D-013, D-010 and a licensed psychologist say yes:** PHQ-9/PHQ-2/GAD-7/GAD-2 with scores or bands (and WHO-5 without WHO's permission); AI chat; automatic risk flags or keyword detection; courses claiming to treat a condition (including CBT for insomnia); coach dashboards showing users' mood; syncing or exporting journal text.

**Sign-off needed.** A UAE-licensed psychologist: the thought-check and activity scripts, the writing prompts and heads-up, the crisis sheet's content and order, Arabic and Urdu translations, and the rule that mood logs never trigger automated messages. A UAE regulatory lawyer (D-013): confirmation that score-free skills stay outside device scope, and any future screener.

---

## 6. Code changes: made, and still to do

### 6.1 Made on 3 December (not committed)

| # | Fix | Files | Test that proves it |
|---|---|---|---|
| B1 | The blood-report reader takes the unit printed right after the number. `Vitamin D 18 ng/mL (45 nmol/L)` is now 18 ng/mL. Lines with two units are no longer rejected. | `js/bloodread.js` (`unitAfter`) | `tests/bloodread.test.mjs`: 6 new dual-unit lines |
| B2 | A check-in choice is measured from the plan's real starting point: maintenance + 100 kcal on a diet break, or the goal plan's own deficit. Before, a break choice was taken against the "lose" target and undid the break. | `js/nutrition.js` (`baseKcal`), `js/adapt.js` | `tests/nutrition-safety.test.mjs` |
| Gap 3 | No calorie deficit for under-18s, BMI under 18.5, or a pregnancy flag. "Lose" becomes "maintain" and a saved negative adjustment can't bring the deficit back. The food screen says why. Kidney flag: protein 0.8 g/kg. | `js/nutrition.js` (`deficitHeld`, `effectiveGoal`), `js/food.js`, `js/weekly.js` | `tests/nutrition-safety.test.mjs`: 13 checks |
| Gap 2 | One tap on "diagnosed" no longer skips fracture and trauma questions at emergency or urgent level (Ottawa ankle and knee, scaphoid, deformed wrist, can't weight-bear, Achilles snap, neck pain after a fall). It still skips "get it checked first" items and history that the diagnosis itself covers (a fast-swelling knee for a diagnosed ACL). A clinician-confirmed diagnosis keeps the old rule. A locked knee is now asked as a current symptom on its own. | `js/rehab.js` (`skipWhenDiagnosed`, `safetyResult`), `js/app.js` safety check | `tests/rehab-safety.test.mjs`, updated `rehab.test.mjs` and `rehab-fullbody.test.mjs` |
| Gap 1 | Inflammatory-arthritis screen for every programme: 4 questions (morning stiffness over 30 min; 3+ swollen joints or both hands; psoriasis, bowel disease, uveitis or family history; pain that wakes you late at night and eases with movement). 2 or more → see a doctor within 2 weeks. Never skipped by a diagnosis. Knee and hip OA also ask "under 45?" (NICE NG226). | `js/rehab.js` (`INFLAM_SCREEN`, `OA_AGE`) | `tests/rehab-safety.test.mjs` |
| B3 | Jumps recorded without a scale (the Combine) are now extrapolated back to the floor from the 2×threshold crossing. A 40 cm jump read 38.7 cm before and 40.0 cm now. | `js/jump.js` (`floorPad`) | `tests/measurement.test.mjs`: no-scale checks at 60, 120, 240 fps (fail on the old code) |
| B4 | The live readout shows "HAND SPEED" as a share of the session's best, not "BAR SPEED / PEAK" in m/s. | `js/prolab.js` (`relSpeed`) | `tests/prolab.test.mjs` |

All 156 commands in `npm test` pass when run one by one. The `muhammad-offline` speed check failed once in a full run while the machine was busy and passed on rerun.

**Sign-off still needed for these:** a physiotherapist for the diagnosis rule and the question wording; a rheumatologist for the 4 questions and the 2-of-4 rule; a dietitian for the deficit holds and the kidney protein figure.

### 6.2 Still to do

1. `js/nutrition.js`: SCOFF-style eating check before any deficit; breastfeeding flag; caffeine ≤200 mg a dose. A separate under-18 path in `js/goalweight.js`.
2. `js/rehab.js`: the missing red flags (aortic aneurysm, polymyalgia, hot swollen joint as emergency); under-18 gate; discharge screen. Physio sign-off first.
3. `js/rom.js`: 0.6 visibility gate on knee and ankle (B5); `js/gait.js`: near leg only (B6).
4. `js/hr.js` / `js/vitals.js`: HRV only at 60 fps or more (B8); leave-one-out correction error (B7); neutral irregular-beat line; "estimate" wording.
5. `js/brain.js`: drop `proven`, fix lessons wording, 355 ms PVT lapse (B9), rename Brain score.
6. Copy: `index.html:484/493/502`, `lab3d.js:218`, `app.js:2603-2614, 2973, 4335`, `gait.js:173`, `kneetest.js`, `athletes.js:44`, `load.js:79`, `sukoon.js:25`, `fitage-ui.js:95`. All through `compliance-checker`.
7. `js/calm.js:122`, `js/mind.js:51`: add 800 HOPE and Rozan after test calls; then the Psychology section (5.5).
8. `js/fitnessage.js`: band and citation (B10); `js/longevity.js`: score grip, add 4 m gait speed.
9. Missing `tests/bloods.test.mjs` (named in `js/bloods.js:9`).

## 7. Decisions

Nothing here settles an open decision. **D-013** (medical-device status) now has more weight: the rehab triage, the blood-result tiers and any future mental-health screener all sit near the device line. **D-010** still governs personalised nutrition and any public mental-health claim.

## 8. How to close the remaining shortcomings

Code fixes close bugs. They don't make the app as accurate as a professional. Three things do, in this order.

**1. Sign-offs, before release (weeks, low cost).** Each named professional reviews the parts listed and signs a short record of what they checked.

| Who | Reviews |
|---|---|
| Physiotherapist (UAE-licensed) | All red-flag wording and levels, the diagnosis rule, the 57 programmes, progression rules, clinician mode |
| Rheumatologist | The inflammatory screen, the back item, the OA age and stiffness gates |
| Registered dietitian | Deficit holds, kidney and pregnancy rules, eating check, supplement caps, photo-calorie wording |
| Psychologist (UAE-licensed) | The Psychology section scripts, crisis sheet, translations (section 5.5) |
| CSCS / UKSCA coach | Youth and masters rules, hard-set counting, e1RM wording |
| Regulatory lawyer | D-013 (is any part a medical device?) and D-010 (claims). This decides what the rehab triage, blood tiers and any mood screener may say |

**2. Validation studies (months, the real test).** Each one turns "the maths is right" into "the app is right on people".

| Study | People | Reference | Report |
|---|---|---|---|
| Camera angles and range of motion | 20–30 healthy adults | Vicon or Qualisys plus a goniometer, filmed at the same time | Bland–Altman bias and 95% limits, ICC(2,1), MAE per joint, view and phone |
| Jumps and sprints | 20–30 | Force plate (jump) and timing gates (sprint) | Same, plus test–retest |
| Fingertip pulse and HRV | 30, at rest | Chest strap or ECG | Bias and limits; HRV at 30 vs 60+ fps |
| Food photos | 100 weighed plates | Kitchen scale and the UAE/PK food tables | Median portion and calorie error |
| Rep counting | 500+ labelled sets | Video labelled by hand | Miscounts per 100 reps |

`tools/validate` and `TESTING.md` already hold the method. A rehab subgroup needs ethics approval (DSREC) first.

**3. Say what is measured, and how well.** Until a study reports, every number from the camera or the fingertip should read as an estimate for tracking your own change, with the error shown where it is known (jump: ±1–2 cm at 120 fps). After a study, show its error figure next to the number. This is what keeps the app honest and inside the "not a medical device" line while D-013 is open.

