# Mind and Brain audit: tones, mental-health features, reaction and brain games

Date: 2026-11-29 · Scope: `js/calm.js`, `js/sukoon.js`, `js/mind.js`, `js/brain.js`, `js/brainui.js` (read only; no code changed) · Track B (B2C app).

Sources were checked through PubMed metadata, Consensus and web search. Every claim below has a link. Where a fact could not be confirmed, it says **UNVERIFIED**.

Constraints carried in from `~/business/decisions.md` and `learnings.md`:
- **D-010 is still open** (Track B regulatory position, including mental-health content).
- **D-013 is still open** (whether the Shred app is a medical device).
- Depression-symptom claims are blocked until D-010 is settled.
- The UAE crisis footer compliance-checker approved is "800 HOPE (800 4673). Emergency: 999", and it must be test-called before use (learnings, 2026-11-13).

Anything in this report that screens for, or scores, a mental-health condition depends on D-010 and D-013.

---

## 0. Ranked changes (do in this order)

| # | Change | Why | Effort |
|---|---|---|---|
| 1 | **Add UAE and better Pakistan crisis numbers** to `showSupport()` (calm.js:122) and to the mind.js "struggling" reply. The sheet now lists only the UK, US and Pakistan 1122/15. The UAE, where the business is based, is missing. | Safety. The owner and the main audience are in the UAE and Pakistan. | S |
| 2 | **Stop showing "Evidence: moderate" for goals with no evidence:** anger, jealousy, backbiting, mind reset. The moderate evidence is for anxiety, plus some evidence for procedural pain, from trials in surgical and dental patients. Nobody has tested tones for envy or backbiting. | This is a claim accuracy issue under the UAE health-advertising rules. | S |
| 3 | **Fix the 40 Hz "Focus" tone.** A 40 Hz difference is above the range where binaural beats are reliably heard (about 1–30 Hz), and the 200 Hz carrier is low. Either play it as a pulsing (amplitude-modulated) tone, or use a ~400 Hz carrier, and keep the weak label. | Physics and perception. As built, the effect probably isn't delivered. | S |
| 4 | **Rename or relabel "Healing (shifa)" tones.** Remove 7.83 Hz on 432 Hz as a "healing" pairing. If pain support stays, use an alpha 10 Hz or theta 6 Hz beat (low-certainty pain evidence) and call it "comfort", not healing. | Claims to heal are prohibited (CLAUDE.md). Schumann/432 Hz have no human trials. | S |
| 5 | **Add a headphone and volume safety line plus an epilepsy caution** to the tones setting. | Low cost. It is a standard caution, though the evidence for seizure risk is thin. | S |
| 6 | **Add a Psychomotor Vigilance Test (PVT) game** to Brain. It is a 3-minute alertness check that is sensitive to sleep loss, and it links into the Sleep pillar. | It is a real measuring tool with an honest claim. | M |
| 7 | **Add "worry time" and a 1-minute grounding exercise** to Sukoon. Worry postponement has small meta-analytic support. Grounding has none of its own, so label it "a simple attention reset". | Low-risk CBT-style skills. | M |
| 8 | **Add a choice-reaction and go/no-go "false start" mode** to Lights Out, plus a time-to-contact anticipation game. | Closer to what racing drivers and batters actually do. The claim stays limited to the trained task. | M |
| 9 | **Fix copy:** the "sleep clears waste" lesson; the "Speed Flash = proven" framing (ACTIVE studied adults 65+, the result is "linked to", and the trial software is commercial); and the "fastest" quiz answer in the stress lesson. | Accuracy. | S |
| 10 | **Consider, but do not build until D-010/D-013 are settled:** PHQ-9/GAD-7 check-ins, digital CBT-I sleep course, behavioural-activation planner, AI "talk it through" chat. | Each can turn the app into a screening or treatment tool. | L |

---

## 1. Binaural beats and isochronic tones

### 1.1 What the evidence says

- **Overall effect.**
  - Garcia-Argibay et al. 2019 pooled 22 studies (35 effect sizes) and found **g = 0.45** across memory, attention, anxiety and pain.
  - Exposure **before** a task worked better than exposure during it, and longer exposure worked better.
  - The effect "depends upon the frequency used" ([doi:10.1007/s00426-018-1066-8](https://doi.org/10.1007/s00426-018-1066-8)).
- **Anxiety, in procedures.** Xiong et al. 2025 pooled 15 RCTs in surgical patients:
  - against blank audio, anxiety SMD −1.38, with **I² = 91.6%** (the studies disagree a lot);
  - against non-binaural audio, SMD −1.01 (I² 95%);
  - pain SMD −0.61 ([doi:10.1016/j.ctim.2025.103299](https://doi.org/10.1016/j.ctim.2025.103299));
  - a dental meta-analysis also found lower dental anxiety, with high risk of bias ([doi:10.5005/jp-journals-10005-3230](https://doi.org/10.5005/jp-journals-10005-3230)).
- **A recent null result.** A 2026 RCT in 90 wisdom-tooth surgery patients found **no** difference in anxiety scores for binaural or isochronic tones versus silence ([doi:10.1016/j.ijom.2026.07.006](https://doi.org/10.1016/j.ijom.2026.07.006)).
- **Pain.** A systematic review of 16 RCTs judged the evidence low to very low certainty. Alpha, or a delta-to-alpha mix, looked most promising for acute pain ([doi:10.1186/s12906-024-04339-y](https://doi.org/10.1186/s12906-024-04339-y)). A 2026 meta-analysis of theta (4–8 Hz) beats found pain SMD −0.53 (4 RCTs, low certainty) ([doi:10.1016/j.explore.2026.103471](https://doi.org/10.1016/j.explore.2026.103471)).
- **Memory and attention.**
  - A meta-analysis found g = 0.40, but with conflicting results for theta and beta ([doi:10.1007/s00426-022-01706-7](https://doi.org/10.1007/s00426-022-01706-7)).
  - Beta 16 Hz did **not** improve sustained attention across three experiments ([doi:10.1007/s00426-021-01524-3](https://doi.org/10.1007/s00426-021-01524-3)).
  - A 2025 factorial study found that gamma beats on a **340 Hz carrier** with white noise improved general attention, but did not reduce the drop-off in attention over time ([Melnichuk 2025, Sci Rep](https://consensus.app/papers/details/w:55466c3e-8dea-4bf5-aaf1-9b047ea89bf2/)).
- **Sleep.**
  - Small RCTs, mostly with beats embedded in music, found better sleep quality: older adults, 14 days ([doi:10.1111/ggi.14827](https://doi.org/10.1111/ggi.14827)); students, 4 weeks ([doi:10.3389/fpsyg.2026.1859138](https://doi.org/10.3389/fpsyg.2026.1859138)).
  - A narrative review rates binaural beats for sleep as "promise but require further validation". It found that slow, soft music was what worked most consistently ([doi:10.3389/frsle.2025.1707162](https://doi.org/10.3389/frsle.2025.1707162)).
  - A crossover trial in fibromyalgia found that pre-sleep alpha 10 Hz entrainment raised alpha power and modestly improved pain and sleep ([doi:10.1016/j.jpain.2025.105393](https://doi.org/10.1016/j.jpain.2025.105393)).
- **Mechanism ("entrainment").** It is not established. Of 14 EEG studies, 5 supported entrainment, 8 contradicted it and 1 was mixed ([Ingendoh 2023, doi:10.1371/journal.pone.0286023](https://doi.org/10.1371/journal.pone.0286023)). **Don't say "puts your brain into theta/alpha".**
- **Isochronic and amplitude-modulated tones.**
  - They produced larger EEG power changes than gamma binaural beats in one lab study ([doi:10.1016/j.neuroscience.2024.07.014](https://doi.org/10.1016/j.neuroscience.2024.07.014)). That study had a commercial co-affiliation (Allyane).
  - Outcome evidence for isochronic tones is thinner than for binaural beats. One pilot found no effect on cycling ([doi:10.3389/fnhum.2021.713193](https://doi.org/10.3389/fnhum.2021.713193)).
- **40 Hz in Alzheimer's disease.** Cognito's 40 Hz light-and-sound HOPE trial (n = 673) **missed its primary endpoint** in November 2026. A positive result in the mild subgroup is not peer reviewed ([NeurologyLive](https://www.neurologylive.com/view/spectris-misses-primary-end-point-pivotal-hope-trial-alzheimer-disease)). No good trial in healthy adults supports 40 Hz for study focus.
- **Perception limits.**
  - Binaural beats are heard at roughly **1–30 Hz** beat rates ([Ingendoh 2023](https://doi.org/10.1371/journal.pone.0286023)).
  - The beat is clearest with carriers of about **250–500 Hz**, and it disappears above about 1,000 Hz ([search summary of Licklider 1950 / Perrott; acoustics.ippt.pan.pl](https://acoustics.ippt.pan.pl/index.php/aa/article/download/359/297)).
- **Safety.** No peer-reviewed adverse-event data were found. The usual cautions are volume (headphones), seizure disorders (theoretical) and not using tones while driving. These come from secondary, mostly commercial sources ([brain.fm](https://www.brain.fm/blog/binaural-beats-safety), [drweil.com](https://drweil.com/?p=106708)). Treat the epilepsy line as a precaution, not as a known risk.

### 1.2 Check of the app's frequencies (`sukoon.js` GOALS)

| Goal | Current | Verdict | Recommended |
|---|---|---|---|
| Anxiety | theta 6 Hz / 200 Hz, "moderate" | OK. Theta and alpha are both used in the anxiety trials. A 200 Hz carrier is at the low edge. | 6 Hz on **~250–400 Hz** carrier. Keep the "moderate" label, but reword it (see 1.3). |
| Mind reset | alpha 10 / 200, "moderate" | The "moderate" label is not supported: no trials for "overload". | 10 Hz / ~300 Hz. Label **weak (untested for this goal)**. |
| Anger | alpha 10 / 200, "moderate" | No trials on anger. | Same tone. Label **weak**. The breathing and the sit-down sunnah carry this goal. |
| Jealousy | theta 6 / 200, "moderate" | No trials. | Label **weak**, or offer no tone. |
| Backbiting | alpha 10 / 200, "moderate" | No trials. | Label **weak**, or offer no tone. |
| Focus & study | gamma 40 / 200 (binaural), "weak" | **Physically doubtful.** 40 Hz is above the reliable binaural range, and at 180/220 Hz it will mostly sound like two tones or roughness. | Use the **pulsing (AM) mode at 40 Hz on ~400 Hz**, or a binaural ~400 Hz carrier as in Melnichuk 2025. Keep "weak". |
| Deep sleep | delta 2 / 160, "weak" | The label is fair. A 160 Hz carrier is very low, and many phone speakers reproduce it poorly (**UNVERIFIED on target phones**; test it). | 2–3 Hz on ~200–250 Hz, headphones only. Allow a "tones fade out after N min" option. |
| Love & connection | 7.83 / 528, "weak" | No human evidence for Schumann or 528 Hz. 528 Hz is a perceivable carrier. | Keep as a preference only, or drop it. Never call it a "love frequency". |
| Healing (shifa) | 7.83 / 432, "weak" | "Healing" frequency language breaks the CLAUDE.md "no heal/cure" rule. | Rename to **"When unwell or in pain: comfort"**. Use alpha 10 Hz or theta 6 Hz (the pain-review bands), labelled **weak (low-certainty studies in procedural pain)**. Keep the dua and ruqyah text; it is religious content, not a medical claim. |

**Implementation note.** The isochronic mode is a sine LFO on gain (0.5 ± 0.5), which is **amplitude modulation**, not on/off isochronic pulses. Either name it "pulsing (amplitude-modulated) tone" or change it to a square-ish gated envelope. Either is fine, but the UI should say what it is.

### 1.3 Wording guidance (tones)

**MAY say:**
- "In studies, mostly in people waiting for surgery or dental work, listening to binaural beats lowered anxiety ratings. Results vary a lot between studies and between people."
- "Optional background tone. The breathing does most of the work."
- "Headphones, low volume."

**MAY NOT say:**
- "puts your brain into alpha/theta"
- "rewires", "heals", "healing frequency", "528 Hz love frequency", "Schumann resonance grounds you"
- "boosts focus/IQ"
- "treats anxiety or insomnia"
- "clinically proven"

**Fix to `EVIDENCE.moderate`.** It says "reduced anxiety with a medium effect in meta-analyses of 15–22 trials". The 22-trial pooled g = 0.45 covered mixed outcomes, not anxiety alone. Suggested text: "In trials, mostly before surgery or dental work, binaural beats lowered anxiety ratings. Studies disagree a lot, and one 2026 trial found no effect."

---

## 2. What mental-health apps do, and what is worth adding

| Feature (who has it) | Evidence | Add? | Safety handling |
|---|---|---|---|
| Slow breathing ~6/min (already in) | Breathwork meta-analysis, 12 RCTs: stress g = −0.35, anxiety −0.32, depression −0.40; moderate risk of bias ([Fincham 2023, doi:10.1038/s41598-022-27247-y](https://doi.org/10.1038/s41598-022-27247-y)). | Have it. | None needed. |
| Cyclic sighing / physiological sigh (already in) | Balban 2023 RCT: 5 min a day improved mood and lowered breathing rate more than mindfulness. Heart rate did not change ([doi:10.1016/j.xcrm.2022.100895](https://pubmed.ncbi.nlm.nih.gov/36630953/), [Stanford](https://med.stanford.edu/news/insights/2023/02/cyclic-sighing-can-help-breathe-away-anxiety.html)). | Have it. | The app copy "improved mood more than mindfulness" is accurate. Add "in one month-long study". |
| Box breathing, 4-7-8 | Box breathing beat mindfulness on some measures in Balban 2023. **No RCT found for 4-7-8** ([search](https://insighttimer.com/techniques/grounding/5-4-3-2-1-sensory-grounding)). | Optional pattern. Box breathing: yes. 4-7-8: as a preference only. | Long holds can make some people dizzy. Add "stop if dizzy". |
| CBT skills in apps (Wysa, Woebot, Headspace programmes) | 176-RCT meta-analysis: apps g ≈ 0.28 for depression and 0.26 for anxiety vs controls, with larger effects when the app includes CBT. **Not better than active treatments** ([Linardon 2024, World Psychiatry](https://pmc.ncbi.nlm.nih.gov/articles/PMC10785982)). | Small, skill-sized pieces only (worry time, thought check). | Depression wording is blocked until D-010. |
| Worry time / postponement (CBT self-help) | Meta-analysis, 7 RCTs, n = 999: small effects on worry duration (d ≈ 0.31) and frequency (d ≈ 0.19); no long-term data ([Dippel et al.](https://scholarlypublications.universiteitleiden.nl/access/item%3A4105123/download), [GAD RCT](https://pubmed.ncbi.nlm.nih.gov/39119056/)). | **Yes**, in Sukoon: "park it" now, then a 15-minute worry slot later. | Low risk. |
| 5-4-3-2-1 grounding (Calm, Insight Timer) | **No RCT of the technique itself** ([Insight Timer](https://insighttimer.com/techniques/grounding/5-4-3-2-1-sensory-grounding), [Cleveland Clinic](https://health.clevelandclinic.org/54321-grounding-technique)). | Yes, as a 1-minute "attention reset", with no efficacy claim. | None needed. |
| Mood tracking (Daylio, Bearable) | Mood monitoring alone did not improve mood symptoms (SMD −0.21, not significant). It helps people understand their own patterns ([JMIR Ment Health 2026](https://mental.jmir.org/2026/1/e84020/PDF), [feature review](https://pubmed.ncbi.nlm.nih.gov/29854114/)). | The app already logs stress and sleep. **Add pattern insights** (e.g. "your stress is higher after <6 h sleep"), not just a mood log. | Don't present a pattern as a diagnosis. |
| Journaling / expressive writing | Small effect: Guo 2023, 31 RCTs, g ≈ −0.12, builds over time ([summary](https://www.simplypsychology.org/expressive-writing-for-anxiety.html)); Frattaroli 2006, r = .075 ([pdf](https://Www.Gwern.net/doc/psychology/2006-frattaroli.pdf)). | Optional 3-line note after a Sukoon session. | Keep it on the device. Content may be very sensitive. |
| Behavioural activation planner | Internet BA reduced depressive symptoms (mostly guided studies) ([JMIR 2023](https://jmir.org/2023/1/e41643/PDF), [JMIR 2025](https://www.jmir.org/2025/1/e68054)). | Fits a fitness app ("plan one thing you enjoy plus a walk"). **Hold** the depression framing until D-010. | Frame it as activity planning. |
| Sleep course (dCBT-I, e.g. Sleepio-style) | Digital CBT-I: insomnia SMD −0.85, depression −0.47, similar to face-to-face ([PMC10624170](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC10624170/)); fully automated dCBT-I effective, 29 RCTs ([npj Digit Med 2025](https://doaj.org/article/dbfe6bf435d7445faee348235881cbea)). | Strongest evidence of any item here. A "sleep basics" course (fixed wake time, bed only for sleep, wind-down) is safe. **Sleep restriction needs clinical oversight; do not build it.** | Sleep restriction is risky for people with bipolar disorder or seizures, and for drivers. |
| Sleep stories / meditation (Calm, Headspace) | Headspace: 14 RCTs, half with company conflicts of interest. Calm: 1 RCT ([JMIR Ment Health 2022](https://mental.jmir.org/2022/9/e40924/)). | Low priority. Quran recitation already fills this slot culturally. | None needed. |
| PHQ-9 / GAD-7 screening with crisis routing | PHQ-9 ≥ 10: sensitivity 0.85–0.88, specificity 0.85 ([Levis 2019 BMJ](https://pubmed.ncbi.nlm.nih.gov/30967483/); 2021 update BMJ 374:n2183). GAD-7 accuracy was not checked here. | **Not until D-010 and D-013 are settled.** A screening score probably counts as a diagnostic aid. | Item 9 (self-harm) must route to crisis support straight away, in every case. |
| AI therapy chat (Wysa, Woebot) | Woebot **shut down** its app on 30 June 2025, citing its business model and regulation ([telehealth.org](https://telehealth.org/news/ai-psychotherapy-shutdown-what-woebots-exit-signals-for-clinicians/)). Illinois banned AI therapy (HB 1806, Aug 2025) ([Axios](https://www.axios.com/local/chicago/2025/08/06/illinois-ai-therapy-ban-mental-health-regulation)). | **No** "therapy" chat. If QK's chatbot meets distress, it should hand off to crisis numbers and a person. | High risk. |

### 2.1 Crisis numbers to show (verify by test call before release)

**UAE**
- Police **999**, ambulance **998** ([u.ae](https://u.ae/en/information-and-services/justice-safety-and-the-law/handling-emergencies)).
- National mental-support line **800 HOPE (800 4673)**, call or WhatsApp, Arabic and English. Hours were reported as 8 am–8 pm and must be checked on hope.hw.gov.ae ([The National](https://www.thenationalnews.com/uae/health/coronavirus-uae-sets-up-free-national-helpline-to-support-mental-health-1.1021577), [Gulf News](https://gulfnews.com/lifestyle/you-do-not-have-to-cope-alone-10-free-uae-mental-health-services-1.500462890)).
- Abu Dhabi **800 SAKINA (800 725462)**, reported as 24/7 (**UNVERIFIED**, single source: [Emirates247](https://www.emirates247.com/uae-guide/uae-mental-health-helplines-2026-numbers-to-call-in-dubai-abu-dhabi-and-across-the-emirates/6178)).

**Pakistan**
- Rescue **1122**, police **15** (already in the app).
- **Rozan counselling helpline 0304 111 1741** ([findahelpline](https://findahelpline.com/countries/pk/topics/suicidal-thoughts)).
- **Umang**, 24/7 and free ([umang.com.pk](https://www.umang.com.pk/?p=968)). The number is **UNVERIFIED** (third-party listing 0317-4288665). Take it from umang.com.pk directly.
- Sehat Tahaffuz **1166** (Humraaz mental-health service; single source, [therapyroute](https://www.therapyroute.com/article/suicide-hotlines-and-crisis-lines-in-pakistan-by-therapyroute)).

**Code gaps**
- `mind.js` `reply('struggling')` gives no numbers at all ("call your local emergency number"). Reuse the same country list there.
- Pick the country list from the user's locale or profile country.

---

## 3. Reaction and cognitive training

### 3.1 What athletes use, and transfer evidence

- **NeuroTracker (3D multiple-object tracking).** A critical systematic review found only 3 far-transfer studies to real-world tasks, 2 of them null, and no preregistered studies. The tracking ability is "not those advertised" by the maker ([Vater, Gray & Holcombe 2021, doi:10.3758/s13423-021-01892-2](https://www.doi.org/10.3758/S13423-021-01892-2)). Claims that F1 drivers use it come from vendor pages and name nobody ([neurotrackerx](https://www.neurotrackerx.com/use-cases/motor-sports)).
- **Light boards (Batak-style) in racing drivers.** A 6-week light-based reactive-agility study in 24 drivers (including Formula 4) improved reaction and agility measures ([PMC9445110](https://pmc.ncbi.nlm.nih.gov/articles/PMC9445110)). It is small, and the outcomes were tests, not lap times.
- **Perceptual-cognitive training in team sports.** Meta-analysis: lab gains ES 1.51, but real-game ES 0.65 ([Zhu 2024, Behav Sci](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC11505547/)). Fransen 2024 argues there is no evidence for far transfer from *generic* training ([summary](https://www.frontiersin.org/articles/10.3389/fphys.2025.1664572/full)).
- **Working memory / n-back.** Gains transfer to untrained n-back tasks, but transfer to fluid intelligence is small or nil once active controls are used. Rodas 2024 found no gain in fluid intelligence ([doi:10.3758/s13423-024-02466-8](https://link.springer.com/content/pdf/10.3758/s13423-024-02466-8.pdf), [Au 2015](https://pubmed.ncbi.nlm.nih.gov/25102926/), [Sala & Gobet 2017](https://Www.Gwern.net/doc/dual-n-back/2017-sala.pdf)).
- **Action video games.** Training studies g = 0.34 (spatial cognition, top-down attention), with publication bias concerns ([Bediou 2018](https://learningtransferlab.wiscweb.wisc.edu/wp-content/uploads/sites/280/2017/11/Bediou_et_al_PsychBull_2017.pdf)).
- **Speed of processing (ACTIVE).**
  - In adults 65+, 20 years later, those who did speed training **plus boosters** had 40% dementia diagnoses vs 49% in controls (HR 0.75). Only the boosted group showed this.
  - The outcome came from medical records, and the result is described as "linked to".
  - Posit Science markets the trial software ([NIH](https://www.nih.gov/news-events/news-releases/cognitive-speed-training-over-weeks-may-delay-diagnosis-dementia-over-decades), [Johns Hopkins](https://www.hopkinsmedicine.org/news/newsroom/news-releases/2026/02/cognitive-speed-training-linked-to-lower-dementia-incidence-up-to-20-years-later); doi 10.1002/trc2.70197).
  - The app's lesson is accurate. It should add "in adults over 65", "linked to", and that Speed Flash is *modelled on* the trial task, not the same software.

### 3.2 "How high performers' brains function": what is credible

- **Practice matters, but less than claimed.** Deliberate practice explains 18% of variance in sports performance and only **1% among elite athletes** ([Macnamara 2016](https://hhs.purdue.edu/skill-learning-and-performance-lab/wp-content/uploads/sites/43/2024/08/macnamara-et-al-2016-the-relationship-between-deliberate-practice-and-performance-in-sports-a-meta-analysis.pdf), [Macnamara 2014](https://pubmed.ncbi.nlm.nih.gov/24986855/)). Say "practice is necessary, not the whole story".
- **Sleep.** Short-term sleep loss hits simple and complex attention hardest of six cognitive domains ([Lim & Dinges 2010, PMC3290659](https://pmc.ncbi.nlm.nih.gov/articles/PMC3290659)).
- **Exercise.** Umbrella review of 2,724 RCTs: general cognition SMD 0.42, memory 0.26, executive function 0.24 ([Singh 2025 BJSM](https://pubmed.ncbi.nlm.nih.gov/40049759/)).
- **Brain games.** They improve the trained task and rarely anything else (Simons 2016, already in learnings). Already in the app.
- **Avoid:** "use 100% of your brain", "IQ booster", "neuroscience proves", "left/right-brained", "F1-level reflexes".

### 3.3 Browser game designs with honest claims

| # | Game | Design | Honest claim |
|---|---|---|---|
| 1 | **Alertness check (PVT)** | 3 min. A counter appears at random 2–10 s intervals; tap as fast as you can. Report median reaction time and lapses (>500 ms). Compare with the user's own baseline and that night's sleep. | "A short alertness check like the one sleep researchers use. Slower days often follow short sleep." It is a measurement, not training ([Lim & Dinges](https://pmc.ncbi.nlm.nih.gov/articles/PMC3290659)). |
| 2 | **Lights Out: false start mode (go/no-go)** | On some starts the lights don't go out, or a yellow "abort" shows. Score reaction time and false starts separately. | "Practises holding back as well as going fast. You'll get better at this game; we don't claim it changes driving." |
| 3 | **Choice reaction** | 2, then 4, then 8 possible targets mapped to screen zones. Shows how reaction time grows with the number of choices. | "Shows how more options slow decisions. It trains this task." |
| 4 | **Reaction Wall plus periphery** (upgrade Batak) | Lights placed toward the screen edges while the eyes stay on a centre fixation (a central letter must be reported). | "Practises spotting things at the edge of vision, like the light-board drills racing drivers use. Small studies only." ([PMC9445110](https://pmc.ncbi.nlm.nih.gov/articles/PMC9445110)) |
| 5 | **Tracker (MOT)** (have it) | Keep the adaptive speed. Add a "dual task" level: count flashes while tracking. | "Object tracking drills like NeuroTracker. Studies don't show it carries over to sport." ([Vater 2021](https://www.doi.org/10.3758/S13423-021-01892-2)). The current copy already does this well. |
| 6 | **Time to contact (anticipation)** | A ball or car moves toward a line and disappears halfway; tap when it would arrive. Score timing error in ms. | "Practises judging speed and timing, a skill used in batting and braking. Trains this task." |
| 7 | **N-back (single 1–3)** | Letters or positions; adaptive n. | "A working-memory challenge. Studies show you get better at n-back, not smarter overall." |
| 8 | **Speed Flash** (have it) | Keep the staircase and boosters. | "Modelled on the speed training in the ACTIVE study of adults over 65, where speed training with boosters was linked to fewer dementia diagnoses 20 years later." |

**Lights Out copy.** "F1 drivers react in about 0.2 s, measured by the car" (brainui.js:356) has **no source** here (**UNVERIFIED**). Find a primary source (e.g. FIA timing) or say "Racing drivers' start reactions are usually a few tenths of a second".

---

## 4. Other copy fixes found

- **LESSONS.sleep:** "It also clears waste that builds up while you're awake." A 2024 mouse study found brain clearance was *reduced* during sleep, and the idea is disputed ([Miao 2024, doi:10.1038/s41593-024-01638-y](https://www.nature.com/articles/s41593-024-01638-y.pdf), [Imperial](https://www.imperial.ac.uk/news/253273/scientists-find-sleep-clear-brain-toxins/)). Replace it with "Sleep helps lock in what you learned. After a short night, attention drops first."
- **LESSONS.stress quiz:** "What breathing pace calms the body fastest?" There is no "fastest" evidence. Change it to "Which breathing pace is linked to calmer heart rhythms?"
- **GAMES.speed sub:** "The drill with long-term evidence" → add "(in adults 65+)".
- **calm.js `showSupport`:** Lead with the user's own country's numbers (UAE and Pakistan first). Show findahelpline.com for everywhere else.

---

## 5. Open items for the owner

1. D-010 / D-013 decide whether PHQ-9/GAD-7, depression wording, behavioural activation framed for depression, or a sleep course can go in.
2. Test-call 800 HOPE and confirm its hours. Confirm the Umang number on umang.com.pk.
3. A qualified scholar review is still pending for the surah pairings (SCIENCE.md §10). Renaming "Healing (shifa)" should go through that review.
