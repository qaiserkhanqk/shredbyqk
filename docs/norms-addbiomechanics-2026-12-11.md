# Shred coaching thresholds against lab data (AddBiomechanics), 11 December 2026

Markers: **[J]** is a suggested change. It is coaching judgement read from the lab spread, not a validated cut-off, and QK should review every one before anything changes.

**Update, 11 December 2026:** QK replied "Apply all". Every [J] below is marked with the value used in the code (branch `claude/fx-norms`; pinned by `tests/norms-signoff.test.mjs` and `tests/combine-screens.test.mjs`). The two Deep analysis rules awaiting sign-off (overstride 30 cm, shin 12°) live on another branch and were not changed here.

## Summary for QK

We took 26 people's motion-capture recordings from a free Stanford dataset and measured each movement the way the app measures it. Then we asked one question per rule: how many ordinary, healthy people would this rule flag?

- **Squat knee-cave rules (kneecave.js) look right.** They flagged none of the normal squats. They did flag 7 of the 10 people when those same people squatted on purpose with their weight shifted to one side.
- **Several squat rules look too strict.** They would flag most healthy people:
  - perflab "trunk lean over 45°": 9 of 10 people flagged
  - perflab "ankle under 25°": 5 of 10 flagged
  - bodymap "tight ankles", shin under 28°: 10 of 10 flagged
- **Landing rule "knee bend at touch-down under 30°" flagged every person.** The other landing rules look sensible.
- **Running rules depend heavily on speed.** Cadence, how far the foot lands ahead of the hips and shin angle all rise with speed. A single fixed number therefore flags slow joggers on one rule and fast runners on another.
- **The overstride and shin rules awaiting your sign-off (30 cm and 12°):**
  - 30 cm flagged nobody's average running.
  - 12° flagged 8 of 10 people at 5 m/s.
  - My advice: don't sign off 12° for running as it stands.
- **Not testable here:** true sprinting (the fastest lab runs are 5 m/s on a treadmill), sprint starts and lunges. Nothing in this data can confirm or reject those rules.
- **Lab cameras are a best case.** These are clean marker recordings viewed from a perfect virtual camera. A phone will be noisier. Treat every number below as a pattern, not as proof that a rule is right.

## Data

- **Source.** AddBiomechanics 1.0, Stanford. The core dataset is "available for free under a Creative Commons BY 4.0" licence (addbiomechanics.org/download_data.html). No login or sign-up was needed.
- **How we fetched it.** The public archive is one 389 GB zip. We read only the members we needed using HTTP range requests. The total download was about 2.4 GB.

| Source study | People | What we used | Trials |
|---|---|---|---|
| Hamner & Delp 2013 | 10 | Treadmill running at 2, 3, 4 and 5 m/s | 40 runs |
| Carter et al. 2023 | 6 | Treadmill running, "fast" condition, about 3.5 m/s | 6 long runs (about 330 steps each) |
| Uhlrich et al. 2023 (OpenCap) | 10 | Bodyweight squats, normal and deliberately asymmetric | 101 reps |
| Uhlrich et al. 2023 (OpenCap) | 10 | Drop jumps from about 0.4 m, normal and asymmetric | 57 jumps |

- 26 people in total: 17 men and 9 women.
- No lunges exist in any set we fetched.
- Results are in `~/shred-eval-data/addbiomechanics/addbio_results.json` and `summary.txt`.

## Results

**How to read the table.**
- "Lab spread" means the median across people, with the 10th to 90th percentile in brackets, then n people. Each person's value is the median of their own steps or reps.
- "Flagged" is how many people the rule would flag on their typical rep.
- Rules marked *sprint* were checked against the fastest running available. That is not sprinting.

### Squats (Uhlrich, 10 people, normal reps unless stated)

| Rule | File:line | Lab spread | Flagged | Verdict | Suggested |
|---|---|---|---|---|---|
| Knee in > 0.14 shin lengths | js/kneecave.js:36 | 0.03 (−0.04 to 0.07), n=10. Asymmetric squats: 0.17 (0.06 to 0.28) | 0/10. Asymmetric: 7/10 | Sensible | Keep |
| Knee in rises > 0.08 against own first reps | js/kneecave.js:37 | Biggest rise in a set 0.001 (p90 0.056), 10 sets | Reps 0/31. Asymmetric: 18/30 | Sensible | Keep |
| Lunge knee in > 0.10, facing ≤ 30° | js/kneecave.js:38–39 | No lunges in data | — | Not measurable | — |
| Knee/ankle width backstop < 0.9 × min(1, stand/0.75) | js/exercises.js:149, 211 | Ratio 1.08 (1.01 to 1.20) | 0/10. Asymmetric: 1/10 | Sensible (lenient) | Keep |
| Depth, side view: knee ≤ 92° or thigh within 10° of level | js/squatdepth.js:23 | Included knee angle 77° (65 to 82). Thigh 9° above level (−0.3 to 12) | 1/10 not counted | Sensible | Keep |
| Depth, front view: thigh ratio ≤ 0.38 | js/squatdepth.js:23 | 0.18 (0.02 to 0.23) | 0/10 | Sensible | Keep |
| shallowSquat: knee flexion < 80° | js/perflab-rules.js:80 | Model knee flexion 103° (97 to 114) | 0/10 | Sensible | Keep |
| trunkLeanSquat > 45° | js/perflab-rules.js:74 | 59° (48 to 74) | 9/10 | Too strict | [J] 65°, or show as information only. **Signed off by QK, 11 Dec 2026 — applied: 65°** |
| ankleL/R < 25° dorsiflexion | js/perflab-rules.js:62, 68 | Worse side 24.7° (17.3 to 27.8) | 5/10 | Too strict | [J] 18°. **Signed off by QK, 11 Dec 2026 — applied: 18°** |
| tightAnkles: shin from vertical < 28° | js/bodymap.js:164 | Worse side 22.9° (16.1 to 26.2) | 10/10 | Too strict | [J] 17°. **Signed off by QK, 11 Dec 2026 — applied: 17°** |
| "Typical" squat values: trunk 35°, ankle 32–33°, shin 35° | js/perflab.js:352, js/bodymap.js:207 | Trunk 59°, ankle 25°, shin 23° | — | Reference values sit above the lab spread | [J] update to the lab medians. **Signed off by QK, 11 Dec 2026 — applied: trunk 59°, ankle 25° (perflab sample); lean 59°, shin 23° (body map typical)** |
| Knee valgus 3D at deepest ≥ 10° | js/perflab-rules.js:50, 56; js/lab3d.js:217 | −53° (−91 to −39). Asymmetric: −17° | 0/10 | Not measurable at depth (see limitations) | [J] measure at about 60° knee bend, or use the kneecave shin-length method. **Signed off by QK, 11 Dec 2026 — applied: measured at about 60° of knee bend (±15°) on the way down to the deepest point, still ≥ 10°** |
| Left/right knee bend difference > 10° | js/perflab-rules.js:32 | 1.6° (0.4 to 3.8). Asymmetric: 3.6° (1.8 to 8.8) | 0/10. Asymmetric: 1/10 | Sensible (lenient) | Keep |

### Drop-jump landings (Uhlrich, 10 people, normal jumps)

| Rule | File:line | Lab spread | Flagged | Verdict | Suggested |
|---|---|---|---|---|---|
| Knee inward angle (2D) > 10° within 0.25 s | js/combine/screens.js:250 | −4.3° (−7.7 to 1.4). Asymmetric: 0.7° (−5.6 to 15.1) | 0/10. Asymmetric: 2/9 | Sensible | Keep |
| Knee/ankle width ratio < 0.8 | js/combine/screens.js:250 | 0.86 (0.76 to 0.95) | 3/10 | Slightly strict | [J] 0.75. **Signed off by QK, 11 Dec 2026 — applied: 0.75** |
| Trunk side lean > 10° | js/combine/screens.js:251 | 2.7° (1.8 to 4.9) | 0/10 | Sensible | Keep |
| Knee bend at touch-down < 30° | js/combine/screens.js:263 | 17.6° (14.5 to 24.3) | 10/10 | Too strict as a fault (it is a LESS scoring item, not a norm) | [J] 15°, or report as information only. **Signed off by QK, 11 Dec 2026 — applied: 15°** |
| Extra knee bend after touch-down < 45° | js/combine/screens.js:263 | 85° (75 to 93) | 0/10 | Sensible | Keep |
| 3D valgus at deepest landing ≥ 10° | js/lab3d.js:217 | −21° (−62 to −0.3) | 0/10 | Not measurable at depth | As for squats |

Context only (no Shred rule uses these):
- ground contact 663 ms
- flight 473 ms
- jump height 27.5 cm (21 to 38)
- RSI 0.4

These were not reactive drop jumps, so the contact times are long.

### Running (16 people; per-speed values from Hamner, "fast" from Carter)

| Rule | File:line | Lab spread by speed (median, people flagged) | Verdict | Suggested |
|---|---|---|---|---|
| Cadence 160–190 spm | js/gait.js:38 | 2 m/s: 161 (5/10 under 160). 3 m/s: 167 (0/10). 4 m/s: 179 (1/10). 5 m/s: 193 (7/10 over 190). Carter: 175 (0/6) | Fine at 3–4 m/s, wrong at either end | [J] Make it speed-aware: flag under 160 only above about 2.5 m/s, and never flag over 190. **Signed off by QK, 11 Dec 2026 — applied: never over 190; under 160 only above 2.5 m/s when speed is known; with no speed, under 160 is still flagged** |
| Stance 25–45% of stride | js/gait.js:38 | 2 m/s: 44% (3/10 over 45). Faster: 27–40% (0) | Sensible | Keep, or [J] 48% upper for jogging. **Signed off by QK, 11 Dec 2026 — kept at 25–45% (48% not applied)** |
| Swing knee 80–130° | js/gait.js:38 | 83° at 2 m/s (2/10 under) up to 123° at 5 m/s | Sensible | Keep |
| Hip extension ≥ 5° | js/gait.js:38 | 21° (16 to 23), 0/16 | Sensible (never fires) | Keep |
| Trunk lean 2–15° | js/gait.js:38 | 15.0° (10.4 to 17.7), 8/16 people over 15 | Too strict at the top | [J] 2–20°. **Signed off by QK, 11 Dec 2026 — applied: 2–20°** |
| Knee bend at contact ≥ 12° | js/gait.js:38, 142 | 18° (10 to 25), 3/16 | Sensible | Keep |
| Overstriding: ankle strike > 0.32 leg lengths | js/gait.js:142 | 2 m/s 0.21 → 5 m/s 0.41. 8/16 overall, 10/10 at 5 m/s | Too strict at speed | [J] Scale with speed, or 0.40. **Signed off by QK, 11 Dec 2026 — applied: 0.40 with no speed; with a known speed, lab median + 0.06 (0.30 at 2 m/s, 0.40 at 4, 0.47 at 5), kept within 0.30–0.50** |
| Left/right symmetry > 10% | js/gait.js:22, 145 | Not computed in this pass | — | — |
| Front view: pelvic drop < 5°, knee < 5%, step width 40–110% | js/gait.js frontView | Not computed in this pass | — | — |
| *sprint* Foot ahead of hips > 0.35 leg lengths (top speed) | js/sprint.js:103 | 5 m/s: 0.34 (0.27 to 0.40), 5/10 | Not measurable at sprint speed. Borderline at 5 m/s | Keep; recheck on sprint video |
| *sprint* Foot ahead at touchdown > 0.30 | js/combine/screens.js:220 | 4 m/s 7/10, 5 m/s 10/10 | Not measurable at sprint speed. Inconsistent with sprint.js (0.35) | [J] Use one number in both files. **Signed off by QK, 11 Dec 2026 — applied: 0.35 in both** |
| *sprint* Contact > 140 ms | js/sprint.js:104 | 172–360 ms, all flagged | Not measurable (rule is for sprinting only) | Make sure it never runs on jogging |
| *sprint* Heel fold < 100° | js/sprint.js:102 | 83° (2 m/s), 101° (3), 121° (4), 123° (5) | Sensible for fast running | Keep |
| *sprint* Thigh at toe-off < 50° (top speed) | js/sprint.js:101 | 20° → 31° → 42° → 48° from 2 to 5 m/s | Not measurable. The trend suggests 50° fits only true sprinting | Keep |
| *sprint* Free thigh more than 20° behind at touchdown | js/combine/screens.js:221 | −29° (2 m/s) to −51° (5 m/s), all flagged | Not measurable. It flags every runner below sprint speed | Make sure it runs only on sprint video |
| *sprint* Hip drop in stance > 0.08 leg lengths | js/combine/screens.js:222 | 0.06 (0.05 to 0.07), 0/16 | Sensible | Keep |
| *sprint* Trunk lean > 15° (combine) / > 20° (sprint.js) | js/combine/screens.js:223; js/sprint.js:100 | 15.0° (10.4 to 17.7). Over 15: 8/16. Over 20: 0/16 | 15 too strict, 20 sensible | [J] 20° in both. **Signed off by QK, 11 Dec 2026 — applied: 20° in both** |
| *sprint* Knee drive: hip bend max < 70° | js/perflab-rules.js:101 | 48° → 54° → 61° → 65° (5 m/s P90 69.5), 15/16 | Not measurable. It flags almost every runner | Use only on sprint video |
| *sprint* Early-step trunk < 25° (sprint.js) / < 15° (perflab) | js/sprint.js:99; js/perflab-rules.js:107 | No sprint starts in data | Not measurable | — |
| **Awaiting sign-off:** overstride > 30 cm, heel ahead of pelvis | fx-deepanalysis js/perflab-rules.js:114 | 19 cm (10 to 28), 0/16. At 5 m/s: 28.6 cm, 4/10 | Sensible for running; unknown for sprinting | [J] Express as % of leg length so height doesn't matter |
| **Awaiting sign-off:** shin at strike > 12° | fx-deepanalysis js/perflab-rules.js:120 | 7.6° (−2.4 to 12.0). 4 m/s: 10.9°, 3/10. 5 m/s: 13.7°, 8/10 | Too strict at fast running speeds | [J] Don't sign off 12° for running. Consider 15°, or a speed-aware value |

Jump flight time and RSI have no numeric coaching threshold in the code (js/jump.js only detects the jump), so they appear as context only.

## Method

1. **Reading the data.** `tools/norms/addbio_norms.py` reads each `.b3d` file with nimblephysics, which needs Python 3.9. It takes the last processing pass of each trial (the dynamics pass where present). That gives:
   - the model's 3D joint centres
   - the OpenSim joint angles
   - the foot forces

   Segments of one trial are joined in order.
2. **Virtual camera.** We project the 3D joint centres onto a perfect side-on plane (forward, up) or front-on plane (right, up), aligned to the hip line. 2D angles are then computed exactly as the app does from phone landmarks. Where the app uses OpenSim-style angles (Performance Lab ankle and knee flexion from the server), the model angles are used directly.
3. **Running events.** Foot contact comes from the force plates (on above 20 N after 40 ms of flight). Carter P011's plates gave too few steps, so its contacts came from foot markers. Cadence is 120 divided by the median same-leg stride time.
4. **Drop-jump events.** Landing is when total plate force rises after the drop from the box. Take-off is when it falls below 20 N. The second landing is when it rises again.
5. **Squat events.** Each rep's bottom is a minimum of hip height. The standing reference comes from frames before the first rep.
6. **Statistics.** Each person's value is the median of their steps or reps. The table gives the median, 10th and 90th percentile across people, plus how many people (and single reps) each rule would flag. This is done by `tools/norms/summarise.py`, which uses the standard library only.
7. **Re-running.** Save the `.b3d` files in one folder, then run:
   - `nimvenv/bin/python -I tools/norms/addbio_norms.py <folder> out.json`
   - `python3 -I tools/norms/summarise.py out.json`

## Limitations

- **Lab is not phone.** These are marker-based models seen through a noise-free virtual camera: the best case. Phone landmarks wobble, sit at different points on the body, and the camera is rarely exactly side-on or front-on. A rule that looks sensible here can still misfire on a phone.
- **Valgus at depth.** The 3D "knee in" angle (lab3d / Performance Lab) is computed from the hip–knee–ankle angle. At deep bend the thigh is foreshortened, so the number mostly tracks how deep the person went, not whether the knee caved. In normal squats it read strongly negative. It cannot be judged here.
- **Trunk lean definition.** Here it is pelvis tilt plus lumbar bend from the model. The app uses the shoulder–hip line. These can differ by a few degrees. The direction was checked on a standing trial, which read 2.7° forward.
- **No sprinting.** 5 m/s is fast running on a treadmill, not sprinting. Sprint rules are reported against the fastest data available and marked "not measurable".
- **No sprint starts, no lunges, no heel-rise measure, no frontal-plane running measures** in this pass.
- **Treadmill running** can differ slightly from overground running.
- **Small samples.** 10 runners, 6 fast runners and 10 squatters, mostly young adults. Ten percent of a sample of ten is one person.
- **Fixed protocols.** The OpenCap squats were bodyweight and self-paced. The drop jumps were not instructed to be reactive.
- **Not a diagnosis.** These are patterns in healthy volunteers. Nothing here says a movement causes injury or that a flag means something is wrong with someone.

## Attribution

Data from the AddBiomechanics Dataset (CC BY 4.0):

- Werling K, et al. AddBiomechanics Dataset: Capturing the Physics of Human Motion at Scale. ECCV 2024, Springer, pp. 490–508. doi:10.1007/978-3-031-73223-2_27
- Werling K, et al. AddBiomechanics: Automating model scaling, inverse kinematics, and inverse dynamics from human motion data through sequential optimization. PLoS ONE 2023;18(11):e0295152. doi:10.1371/journal.pone.0295152

Original studies whose recordings were used:

- Hamner SR, Delp SL. Muscle contributions to fore-aft and vertical body mass center accelerations over a range of running speeds. J Biomech 2013;46(4):780–787. PubMed 23246045
- Uhlrich SD, Falisse A, Kidziński Ł, et al. OpenCap: Human movement dynamics from smartphone videos. PLoS Comput Biol 2023;19(10):e1011462. doi:10.1371/journal.pcbi.1011462
- Carter J, et al. Dataset, University of Bath, 2023. doi:10.15125/BATH-01341
