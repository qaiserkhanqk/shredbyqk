# Body stress score: the evidence behind it

Date: 14 December 2026. Code: `js/bodyload.js` (score), `js/bodyload-ui.js` (card), rule `recovery.body-stress-run` in `js/brain-rules.js`.

**How this file was made.** Every paper below was looked up on PubMed on 14 December 2026 and its authors, year, journal, PMID and DOI were copied from the PubMed record. Nothing is cited from memory. Where PubMed did not have something we looked for, it is listed under "Looked for and not found" instead of being cited. One-line findings are taken from each paper's abstract.

**What the score is.** One number each morning, 0 to 100, called **Body stress** (low / moderate / high / very high). It says how far last night's body signs sit from this person's **own** normal. It reflects physical strain on the body: training, short sleep, illness, heat, cycle phase, alcohol, and sometimes mental stress. It **cannot tell which**. So it is not a measure of mental stress and it is not a medical test. Section 5 is the evidence for that wording.

Marking used below: **[R]** supported by the research cited; **[C]** a common convention in the field, not proven as the best choice; **[J]** our own judgement, to be reviewed by QK and a clinician.

---

## 1. HRV (heart rate variability) as a sign of load and recovery

- Plews DJ, Laursen PB, Stanley J, Kilding AE, Buchheit M. Training adaptation and heart rate variability in elite endurance athletes: opening the door to effective monitoring. Sports Med. 2013;43(9):773-81. PMID 23852425. [DOI](https://doi.org/10.1007/s40279-013-0071-8). Review: HRV must be read against the athlete's own long-term record ("individual HRV fingerprint"), with averaging.
- Plews DJ, Laursen PB, Kilding AE, Buchheit M. Evaluating training adaptation with heart-rate measures: a methodological comparison. Int J Sports Physiol Perform. 2013;8(6):688-91. PMID 23479420. [DOI](https://doi.org/10.1123/ijspp.8.6.688). 10 runners: a single day's Ln rMSSD barely tracked performance change (r = -.06), the weekly average did (r = .72). Same for resting heart rate.
- Plews DJ, Laursen PB, Kilding AE, Buchheit M. Heart rate variability in elite triathletes, is variation in variability the key to effective training? A case comparison. Eur J Appl Physiol. 2012;112(11):3729-41. PMID 22367011. [DOI](https://doi.org/10.1007/s00421-012-2354-4). Two athletes: the 7-day rolling average of Ln rMSSD fell steadily in the one who became over-reached and ill.
- Plews DJ, Laursen PB, Le Meur Y, Hausswirth C, Kilding AE, Buchheit M. Monitoring training with heart rate-variability: how much compliance is needed for valid assessment? Int J Sports Physiol Perform. 2014;9(5):783-90. PMID 24334285. [DOI](https://doi.org/10.1123/ijspp.2013-0455). At least 3 readings a week are needed.
- Buchheit M. Monitoring training status with HR measures: do all roads lead to Rome? Front Physiol. 2014;5:73. PMID 24578692. [DOI](https://doi.org/10.3389/fphys.2014.00073). Review: a change counts only when it is bigger than the measure's own error and the smallest important change; heart-rate measures cannot show every kind of fatigue.
- Kiviniemi AM, Hautala AJ, Kinnunen H, Tulppo MP. Endurance training guided individually by daily heart rate variability measurements. Eur J Appl Physiol. 2007;101(6):743-51. PMID 17849143. [DOI](https://doi.org/10.1007/s00421-007-0552-2). Randomised trial, 26 men: easier training when HRV was below the person's own 10-day mean minus 1 SD, or falling for 2 days; fitness improved at least as well.
- Vesterinen V, et al. Individual Endurance Training Prescription with Heart Rate Variability. Med Sci Sports Exerc. 2016;48(7):1347-54. PMID 26909534. [DOI](https://doi.org/10.1249/MSS.0000000000000910). Randomised trial, n = 40: hard sessions only when HRV was inside the person's own smallest-worthwhile-change band.
- Nuuttila OP, Seipäjärvi S, Kyröläinen H, Nummela A. Reliability and Sensitivity of Nocturnal Heart Rate and Heart-Rate Variability in Monitoring Individual Responses to Training Load. Int J Sports Physiol Perform. 2022;17(8):1296-1303. PMID 35894977. [DOI](https://doi.org/10.1123/ijspp.2022-0145). Runners: overnight heart rate and Ln rMSSD were repeatable (ICC .92 to .98); after a maximal 3000 m run overnight heart rate rose and HRV fell.
- Bellenger CR, et al. Monitoring Athletic Training Status Through Autonomic Heart Rate Regulation: A Systematic Review and Meta-Analysis. Sports Med. 2016;46(10):1461-86. PMID 26888648. [DOI](https://doi.org/10.1007/s40279-016-0484-2). 27 studies: resting rMSSD rose with good adaptation, and also slightly with over-reaching, so HRV alone can mislead.
- Shaffer F, Ginsberg JP. An Overview of Heart Rate Variability Metrics and Norms. Front Public Health. 2017;5:258. PMID 29034226. [DOI](https://doi.org/10.3389/fpubh.2017.00258). Different HRV measures and recording lengths are not interchangeable.
- Dobbs WC, et al. The Accuracy of Acquiring Heart Rate Variability from Portable Devices: A Systematic Review and Meta-Analysis. Sports Med. 2019;49(3):417-435. PMID 30706234. [DOI](https://doi.org/10.1007/s40279-019-01061-5). 23 studies: small error against ECG overall, larger for SDNN.

**Limits to state.** Group-level effects of HRV-guided training on performance are small and not statistically clear (Manresa-Rocamora A, et al. Int J Environ Res Public Health. 2021;18(19). PMID 34639599. [DOI](https://doi.org/10.3390/ijerph181910299); Düking P, et al. J Sci Med Sport. 2021;24(11):1180-1192. PMID 34489178. [DOI](https://doi.org/10.1016/j.jsams.2021.04.012)). In one study overnight HRV did not differ between overtrained athletes and controls (Hynynen E, Uusitalo A, Konttinen N, Rusko H. Med Sci Sports Exerc. 2006;38(2):313-7. PMID 16531900. [DOI](https://doi.org/10.1249/01.mss.0000184631.27641.b5)). We found no PubMed study checking Apple Watch SDNN against ECG, so Apple's SDNN is used only against the same person's earlier SDNN from the same device.

## 2. Resting heart rate rising with over-reaching and illness

- Bosquet L, Merkari S, Arvisais D, Aubert AE. Is heart rate a convenient tool to monitor over-reaching? A systematic review of the literature. Br J Sports Med. 2008;42(9):709-14. PMID 18308872. [DOI](https://doi.org/10.1136/bjsm.2007.042200). Short-term overload raised resting heart rate moderately (SMD 0.55), but within normal day-to-day movement, so read it with other signs. (A correction was published.)
- Meeusen R, et al. Prevention, diagnosis, and treatment of the overtraining syndrome: joint consensus statement of the ECSS and the ACSM. Med Sci Sports Exerc. 2013;45(1):186-205. PMID 23247672. [DOI](https://doi.org/10.1249/MSS.0b013e318279a10a). No single marker is enough.
- Radin JM, Wineinger NE, Topol EJ, Steinhubl SR. Harnessing wearable device data to improve state-level real-time surveillance of influenza-like illness in the USA. Lancet Digit Health. 2020;2(2):e85-e93. PMID 33334565. [DOI](https://doi.org/10.1016/S2589-7500(19)30222-5). 47,249 Fitbit users: weeks with raised resting heart rate and longer sleep tracked flu rates.
- Mishra T, et al. Pre-symptomatic detection of COVID-19 from smartwatch data. Nat Biomed Eng. 2020;4(12):1208-1220. PMID 33208926. [DOI](https://doi.org/10.1038/s41551-020-00640-6). 26 of 32 cases showed changes in heart rate, steps or sleep; detection used rises in resting heart rate against the person's own baseline.
- Quer G, et al. Wearable sensor data and self-reported symptoms for COVID-19 detection. Nat Med. 2021;27(1):73-77. PMID 33122860. [DOI](https://doi.org/10.1038/s41591-020-1123-x). Sensors plus symptoms AUC 0.80, symptoms alone 0.71.
- Alavi A, et al. Real-time alerting system for COVID-19 and other stress events using wearable data. Nat Med. 2022;28(1):175-184. PMID 34845389. [DOI](https://doi.org/10.1038/s41591-021-01593-2). Alerts in 80% of infected people, **and also** from other infections, stress, alcohol and travel.
- Natarajan A, Su HW, Heneghan C. Assessment of physiological signs associated with COVID-19 measured using wearable devices. NPJ Digit Med. 2020;3(1):156. PMID 33299095. [DOI](https://doi.org/10.1038/s41746-020-00363-7). 2,745 cases: heart rate up, HRV down; AUC 0.77.
- Li X, et al. Digital Health: Tracking Physiomes and Activity Using Wearable Biosensors Reveals Useful Health-Related Information. PLoS Biol. 2017;15(1):e2001402. PMID 28081144. [DOI](https://doi.org/10.1371/journal.pbio.2001402). Changes from a personal baseline marked early infection and inflammation.

## 3. Wrist and skin temperature: illness and the menstrual cycle

- Smarr BL, et al. Feasibility of continuous fever monitoring using wearable devices. Sci Rep. 2020;10(1):21640. PMID 33318528. [DOI](https://doi.org/10.1038/s41598-020-78355-6). Temperature rises were visible around illness in 50 cases. (Correction published.)
- Mason AE, et al. Detection of COVID-19 using multimodal data from a wearable device: results from the first TemPredict Study. Sci Rep. 2022;12(1):3463. PMID 35236896. [DOI](https://doi.org/10.1038/s41598-022-07314-0). 63,153 people: sensitivity 82%, specificity 63%. (Correction published.)
- Maijala A, et al. Nocturnal finger skin temperature in menstrual cycle tracking: ambulatory pilot study using a wearable Oura ring. BMC Womens Health. 2019;19(1):150. PMID 31783840. [DOI](https://doi.org/10.1186/s12905-019-0844-9). n = 22: night skin temperature 0.30 °C higher in the second half of the cycle.
- Alzueta E, et al. Tracking Sleep, Temperature, Heart Rate, and Daily Symptoms Across the Menstrual Cycle with the Oura Ring in Healthy Women. Int J Womens Health. 2022;14:491-503. PMID 35422659. [DOI](https://doi.org/10.2147/IJWH.S341917). n = 26: sleeping heart rate and skin temperature higher in the luteal phase.
- Schmalenberger KM, et al. A Systematic Review and Meta-Analysis of Within-Person Changes in Cardiac Vagal Activity across the Menstrual Cycle. J Clin Med. 2019;8(11). PMID 31726666. [DOI](https://doi.org/10.3390/jcm8111946). 37 studies: HRV falls from the first to the second half of the cycle (d = -0.39).
- Sims ST, Ware L, Capodilupo ER. Patterns of endogenous and exogenous ovarian hormone modulation on recovery metrics across the menstrual cycle. BMJ Open Sport Exerc Med. 2021;7(3):e001047. PMID 34367655. [DOI](https://doi.org/10.1136/bmjsem-2021-001047). 4,594 women: HRV fell and resting heart rate rose toward the late luteal phase (two authors work for WHOOP).
- Wang Y, et al. Performance of algorithms using wrist temperature for retrospective ovulation day estimate and next menses start day prediction. Hum Reprod. 2025;40(3):469-478. PMID 39881571. [DOI](https://doi.org/10.1093/humrep/deaf005). Apple Watch wrist temperature follows the cycle (Apple-funded).

So a raised wrist temperature is a flag for illness or cycle phase. None of these papers supports using it as a day-to-day sign of training or mental strain.

## 4. Sleep length and the next day

- Watson NF, et al. Recommended Amount of Sleep for a Healthy Adult: A Joint Consensus Statement of the AASM and Sleep Research Society. Sleep. 2015;38(6):843-4. PMID 26039963. [DOI](https://doi.org/10.5665/sleep.4716).
- Walsh NP, et al. Sleep and the athlete: narrative review and 2021 expert consensus recommendations. Br J Sports Med. Epub 2020. PMID 33144349. [DOI](https://doi.org/10.1136/bjsports-2020-102025). Recommends an individual approach.
- Fullagar HH, et al. Sleep and athletic performance. Sports Med. 2015;45(2):161-86. PMID 25315456. [DOI](https://doi.org/10.1007/s40279-014-0260-0). Sleep loss may shift the autonomic balance; the evidence is mixed.
- Yang H, et al. Heart rate variability rebound following exposure to persistent and repetitive sleep restriction. Sleep. 2019;42(2). PMID 30476269. [DOI](https://doi.org/10.1093/sleep/zsy226). n = 21: after restricted sleep, autonomic recovery took at least three nights.
- Prather AA, Janicki-Deverts D, Hall MH, Cohen S. Behaviorally Assessed Sleep and Susceptibility to the Common Cold. Sleep. 2015;38(9):1353-9. PMID 26118561. [DOI](https://doi.org/10.5665/sleep.4968). Under 5 hours: odds of a cold 4.5 times higher.
- Sin NL, et al. Bidirectional, Temporal Associations of Sleep with Positive Events, Affect, and Stressors in Daily Life Across a Week. Ann Behav Med. 2017;51(3):402-415. PMID 28188584. [DOI](https://doi.org/10.1007/s12160-016-9864-y). Sleep quality, more than length, predicted next-day well-being.

## 5. Why it is not called a mental-stress score

Studies comparing watch "stress" or HRV with what people **say** they feel:

- Martinez GJ, et al. Alignment Between Heart Rate Variability From Fitness Trackers and Perceived Stress. JMIR Hum Factors. 2022;9(3):e33754. PMID 35925662. [DOI](https://doi.org/10.2196/33754). 657 workers, 14,695 answers: HRV explained about **1%** of the variation in perceived stress.
- Siepe BS, et al. Associations between ecological momentary assessment and passive sensor data in a large student sample. J Psychopathol Clin Sci. 2025;134(8):912-925. PMID 40742761. [DOI](https://doi.org/10.1037/abn0001013). 781 students, Garmin: the watch's stress and self-reported stress "did not overlap for most individuals".
- Rosenbach H, Itzkovitch A, Gidron Y, Schonberg T. Assessing Stress Level Scores Against Wearables-Driven Physiological Measurements. Stress Health. 2025;41(6):e70125. PMID 41292097. [DOI](https://doi.org/10.1002/smi.70125). Lab study, Garmin: the stress score had "only marginal predictive value" for self-reported stress.
- de Vries H, et al. Does Wearable-Measured Heart Rate Variability During Sleep Predict Perceived Morning Mental and Physical Fitness? Appl Psychophysiol Biofeedback. 2023;48(2):247-257. PMID 36622531. [DOI](https://doi.org/10.1007/s10484-022-09578-8). Sleep HRV weakly predicted feeling physically fit (R² = .031) and did not predict feeling mentally fit.
- Tutunji R, et al. Detecting Prolonged Stress in Real Life Using Wearable Biosensors and Ecological Momentary Assessments. J Med Internet Res. 2023;25:e39995. PMID 37856180. [DOI](https://doi.org/10.2196/39995). Body arousal peaks went with both stress and good mood.

Studies showing the same signals move for physical reasons:

- Teisala T, et al. J Occup Med Toxicol. 2014;9:16. PMID 24742265. [DOI](https://doi.org/10.1186/1745-6673-9-16). Fitness, activity and body composition explained 27.5% of HRV-based "stress".
- Pietilä J, et al. Acute Effect of Alcohol Intake on Cardiovascular Autonomic Regulation During the First Hours of Sleep. JMIR Ment Health. 2018;5(1):e23. PMID 29549064. [DOI](https://doi.org/10.2196/mental.9519). 4,098 people: alcohol cut HRV-based recovery by 9 to 39 percentage units.
- Plus training (Nuuttila 2022), illness (section 2), cycle phase (section 3) and sleep loss (section 4).

**Evidence on the other side, stated fairly.** HRV does respond to mental stress on average: Kim HG, et al. Stress and Heart Rate Variability: A Meta-Analysis and Review of the Literature. Psychiatry Investig. 2018;15(3):235-245. PMID 29486547. [DOI](https://doi.org/10.30773/pi.2017.08.17); Immanuel S, et al. Neuropsychobiology. 2023;82(4):187-202. PMID 37290411. [DOI](https://doi.org/10.1159/000530376); Takezawa J, et al. J Med Internet Res. 2026;28:e78244. PMID 42214068. [DOI](https://doi.org/10.2196/78244) (rMSSD 2.24 ms lower at stressful moments; one Garmin author). Our point is not that mental stress never shows. It is that the signals move for many reasons and, for one person on one morning, agree poorly with how stressed they say they feel. We did not find a review that states "HRV is not specific to mental stress" in those words; the conclusion rests on the primary studies above.

## 6. The no-watch version: morning check-in answers

- Hooper SL, Mackinnon LT, Howard A, Gordon RD, Bachmann AW. Markers for monitoring overtraining and recovery. Med Sci Sports Exerc. 1995;27(1):106-12. PMID 7898325 (no DOI on PubMed). 14 swimmers: self-rated well-being explained 76% of staleness scores.
- Hooper SL, Mackinnon LT. Monitoring overtraining in athletes. Recommendations. Sports Med. 1995;20(5):321-7. PMID 8571005. [DOI](https://doi.org/10.2165/00007256-199520050-00003).
- Saw AE, Main LC, Gastin PB. Monitoring the athlete training response: subjective self-reported measures trump commonly used objective measures: a systematic review. Br J Sports Med. 2016;50(5):281-91. PMID 26423706. [DOI](https://doi.org/10.1136/bjsports-2015-094758). 56 studies: self-report responded to training load more consistently than objective measures.
- Gallo TF, Cormack SJ, Gabbett TJ, Lorenzen CH. Pre-training perceived wellness impacts training output in Australian football players. J Sports Sci. 2016;34(15):1445-51. PMID 26637525. [DOI](https://doi.org/10.1080/02640414.2015.1119295). A wellness score 1 SD below the player's own normal went with 4.9% lower output.
- Thorpe RT, et al. Monitoring Fatigue During the In-Season Competitive Phase in Elite Soccer Players. Int J Sports Physiol Perform. 2015;10(8):958-64. PMID 25710257. [DOI](https://doi.org/10.1123/ijspp.2015-0004). Perceived fatigue tracked the previous day's hard running (r = -.51) better than HRV did (r = -.24).

**Limits.** Jeffries AC, et al. Int J Sports Physiol Perform. 2020;15(9):1203-1215. PMID 32957081. [DOI](https://doi.org/10.1123/ijspp.2020-0386): commonly used single-item wellness questions "have not been validated". Duignan C, et al. J Athl Train. 2020;55(9):944-953. PMID 32991706. [DOI](https://doi.org/10.4085/1062-6050-0528.19): links with training load are mostly trivial to moderate.

## 7. Composite "readiness" scores

- Doherty C, et al. Associations of Google Pixel Watch 3 Daily Readiness with Autonomic Physiology and Self-Reported Wellness. Sensors (Basel). 2026;26(22). PMID 43092581. [DOI](https://doi.org/10.3390/s26227105). n = 38: the score moved with HRV and fatigue ratings, did not improve prediction of wellness, and the authors say the findings "do not validate the composite".
- Grosicki GJ, et al. Wearable-Derived Sleep and Physiological Metrics Are Associated With Performance in Professional Golfers. Int J Sports Physiol Perform. 2026;21(2):180-191. PMID 41265431. [DOI](https://doi.org/10.1123/ijspp.2025-0226). A small link between WHOOP recovery and golf scores; all authors work for WHOOP. (Correction published.)
- Spetz L, et al. Sports Med Open. 2025;11(1):154. PMID 41369808. [DOI](https://doi.org/10.1186/s40798-025-00958-y). Self-ratings and wearable measures agreed r = 0.39 to 0.81, very differently from person to person.
- Nuuttila OP, et al. Individualized Endurance Training Based on Recovery and Training Status in Recreational Runners. Med Sci Sports Exerc. 2022;54(10):1690-1701. PMID 35975912. [DOI](https://doi.org/10.1249/MSS.0000000000002968). Adjusting training on overnight HRV **plus** perceived recovery improved 10 km time (6.2% against 2.9%). This supports combining signals; it did not test a published score.

**Bottom line:** the ingredients have research behind them. No combined score, ours included, has been independently shown to measure anything better than its parts. Our weights are our own.

---

## Design choices in the build, and what each rests on

| Choice | Basis |
|---|---|
| Every part is compared with the person's own 28-day normal, never a population number | **[R]** Plews 2013 (review), Buchheit 2014, Mishra 2020, Li 2017, Gallo 2016 |
| HRV on a log scale; rMSSD and SDNN never mixed; a new device builds its own normal | **[R]** Plews papers (Ln rMSSD); Shaffer & Ginsberg 2017; Dobbs 2019. Apple SDNN itself: not checked against ECG in anything we found |
| HRV part = half last night, half the 7-night trend (when 28+ nights exist) | **[R]** that a weekly average is more meaningful than one day (Plews 2013, 2012). **[J]** the half-and-half split |
| HRV and resting heart rate carry most of the score (40% and 30%) | **[R]** both respond to training load and illness (sections 1, 2). **[J]** the exact percentages |
| Sleep length 20% | **[R]** short sleep affects recovery and illness risk (section 4). **[J]** the percentage; evidence for next-day effects is mixed and quality matters more than length (Sin 2017) |
| Wrist temperature 10%, and only when 0.3 °C or more above normal | **[R]** temperature marks illness and cycle phase, not daily strain (section 3); 0.30 °C is the average luteal rise in Maijala 2019. **[J]** the cut-off and the percentage |
| "Within about half a standard deviation of normal" counts as low | **[C]** the smallest worthwhile change (Buchheit 2014; Vesterinen 2016) |
| A person's spread is never taken as smaller than 7% for HRV, 2 bpm, 30 minutes of sleep, 0.15 °C | **[J]**, so that a trivial change in a very steady person does not read as high. Resting heart rate moves within normal day-to-day variation (Bosquet 2008); HRV varies several per cent from day to day (Nakamura FY, et al. J Strength Cond Res. 2017;31(2):548-551. PMID 27243917. [DOI](https://doi.org/10.1519/JSC.0000000000001514)) |
| Bands: low under 40, moderate 40 to 59, high 60 to 79, very high 80+ (roughly 0.6, 1.4 and 2.2 SD from normal) | **[J]** |
| A part that was not measured is left out and shown as "not measured"; the rest are re-weighted | **[J]** (honesty rule: unknown stays unknown) |
| At least one of HRV or resting heart rate needed, with 14 nights of history | **[R]** these are the two with direct evidence. **[J]** 14 nights (same as the rest of the app) |
| No-watch version from the four check-in answers against the person's own normal (7+ check-ins) | **[R]** Hooper 1995, Saw 2016, Gallo 2016. Limits: Jeffries 2020, Duignan 2020 |
| The name: "Body stress", with "cannot tell which cause" on the card | **[R]** section 5; Alavi 2022 |
| Reason line: hard session, short sleep, possible illness pattern, cycle phase, fasting, heat, travel | **[R]** each is a documented cause (Nuuttila 2022; section 4; section 2; section 3; Trabelsi K, et al. Br J Sports Med. 2020;54(11):674-680. PMID 31154342. [DOI](https://doi.org/10.1136/bjsports-2018-099898) for shorter sleep in Ramadan; Alavi 2022 for travel). Heat: we found no resting-HRV heat study on PubMed, so heat is **[J]** |
| Cycle note only in the second half of the cycle, only on her phone | **[R]** Schmalenberger 2019, Sims 2021, Alzueta 2022, Maijala 2019. Privacy: product rule |
| Rule: high on 3 of the last 5 days → earlier night, and an offer of an easier session (her choice) | **[R]** that several days matter more than one (Plews 2012, 2013; Kiviniemi 2007 acted on a 2-day fall). **[J]** "3 of 5" |
| The score does not add to the existing HRV, heart-rate and sleep rules | **[J]** (it is a summary of the same signals; counting it again would double their weight) |
| Coach sees only the word low / moderate / high | Product privacy rule |

## What we can and cannot claim

**We can say**
- The score shows how far overnight HRV, resting heart rate, sleep length and wrist temperature are from the person's own usual values.
- Published studies link each of those signs to training load, short sleep, illness, alcohol and cycle phase.
- Comparing with a personal baseline, and looking at several days and not one, follows published practice.
- Without a watch, the score comes from the person's own check-in answers, and self-report is a recognised way to follow training response.

**We cannot say**
- That it measures mental stress, or tells mental stress from physical causes. The research says it cannot.
- That it detects, predicts or rules out any illness. The illness studies are about groups and specific devices; ours is a pattern note with no medical meaning.
- That the combined score, its weights or its bands have been tested. They have not. No consumer readiness score has been independently confirmed either.
- That following it improves fitness or health. HRV-guided training trials show small, uncertain benefits.
- That Apple Watch SDNN matches a clinical ECG measure; we found no such study.
- Anything for people on heart-rate-changing medicine (the app switches HRV and heart-rate signals off for them), in pregnancy, or under 18: the studies are in healthy adults and athletes.

**Looked for and not found on PubMed (so not cited):** an Apple Watch HRV/SDNN-against-ECG study; a 2025 review of composite wearable scores in *Translational Exercise Biomedicine*; a review stating in terms that HRV is not specific to mental stress; a study of heat and resting HRV.

**For clinician and coach review:** the weights, the bands, the minimum spreads, the 0.3 °C cut-off, "3 of 5 days", and whether a coach should see the level word at all for clients whose score comes from check-in answers.

Source: PubMed (National Library of Medicine), searched 14 December 2026.
