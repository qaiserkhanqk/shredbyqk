# Warm-up set first, last set near failure, heel lift: what the research says

Date: 14 December 2026. Written after QK's phone session. All citations were retrieved from PubMed on 14 Dec 2026
(title, authors, journal, PMID and DOI checked against the PubMed record, not written from memory).

Grades used below:
- **Research**: a published study or review supports the statement directly.
- **Convention**: standard coaching practice, not tested directly in this form.
- **Our judgement**: a number or rule we picked; it needs checking on real recordings or by a coach.

## A. Should the last working set go to failure?

QK's request: "make the last working set a to-failure set, but get it checked from research."

### What the research says

1. Training to failure is **not needed** for strength or muscle size.
   - Grgic J, Schoenfeld BJ, Orazem J, Sabol F. Effects of resistance training performed to repetition failure or
     non-failure on muscular strength and hypertrophy: a systematic review and meta-analysis. J Sport Health Sci.
     2022;11(2):202-211. PMID 33497853. https://doi.org/10.1016/j.jshs.2021.01.007
     15 studies. No significant difference between failure and non-failure for strength (effect size -0.09) or muscle
     size (effect size 0.22). When training volume was not matched, strength favoured NOT going to failure (effect size
     -0.32). In trained lifters only, a small muscle-size benefit of failure (effect size 0.15).
   - Vieira AF, Umpierre D, Teodoro JL, et al. Effects of resistance training performed to failure or not to failure on
     muscle strength, hypertrophy, and power output: a systematic review with meta-analysis. J Strength Cond Res.
     2021;35(4):1165-1175. PMID 33555822. https://doi.org/10.1519/JSC.0000000000003936
     13 studies. No strength difference with equal volume; when volume was not equal, non-failure was better for
     strength and power. No muscle-size difference with equal volume.
   - Refalo MC, Helms ER, Trexler ET, Hamilton DL, Fyfe JJ. Influence of resistance training proximity-to-failure on
     skeletal muscle hypertrophy: a systematic review with meta-analysis. Sports Med. 2023;53(3):649-665.
     PMID 36334240. https://doi.org/10.1007/s40279-022-01784-y
     No evidence that reaching momentary failure is better for muscle size than stopping short (effect size 0.12, not
     significant); a trivial advantage when "failure" of any definition is compared with clearly stopping short (0.19).

2. For muscle size, ending sets **closer** to failure helps a little; for strength it does not matter.
   - Robinson ZP, Pelland JC, Remmert JF, et al. Exploring the dose-response relationship between estimated resistance
     training proximity to failure, strength gain, and muscle hypertrophy: a series of meta-regressions. Sports Med.
     2024;54(9):2209-2231. PMID 38970765. https://doi.org/10.1007/s40279-024-02069-2
     Strength gains were similar across a wide range of reps left in reserve. Muscle growth improved as sets ended
     closer to failure. The authors call the analysis exploratory.

3. Stopping 1 to 2 reps short grows the same muscle with less fatigue.
   - Refalo MC, Helms ER, Robinson ZP, Hamilton DL, Fyfe JJ. Similar muscle hypertrophy following eight weeks of
     resistance training to momentary muscular failure or with repetitions-in-reserve in resistance-trained
     individuals. J Sports Sci. 2024;42(1):85-101. PMID 38393985. https://doi.org/10.1080/02640414.2024.2321021
     Trained lifters, 8 weeks, leg press and leg extension: failure and 1 to 2 reps in reserve gave similar quadriceps
     growth; failure cost more fatigue (larger loss of lifting speed and of reps across sets).

### Plain answer

"Failure on every last set" is **not supported as a rule**. It does not make people stronger than stopping short, and for
muscle size the gain from the very last rep is small while the fatigue cost is real. What the research does support is
taking the last set **close** to failure.

### What the app does (js/worklog.js `lastSetRule`)

| Who / what | Last working set | Grade |
|---|---|---|
| Low-risk exercise (machine, cable, dumbbell, kettlebell, bodyweight), adult, not a beginner, ordinary day | "As many good reps as you can. Stop when you have 0-1 left or your form changes." | Research for "close to failure, not past it" (Refalo 2023, Robinson 2024, Refalo 2024). Which exercises count as low-risk: our judgement. |
| Heavy free-weight barbell or trap-bar lift (squat, deadlift and hinges, bench, overhead press, Olympic pulls, barbell lunge) | "Stop with 2 good reps left." A beginner cannot pick "To failure" on these. | Research that stopping short loses nothing for strength (Grgic 2022, Vieira 2021). The list of lifts and the beginner block: our judgement (a failed rep under a bar is the risk). |
| Beginner, any other exercise | "Stop with 2 good reps left." ("To failure" can still be chosen by hand.) | Our judgement. |
| Under 18, rehab plan, pregnancy or after a birth, a lighter or rest day from the check-in or health data | "Stop with 2 good reps left." "To failure" cannot be picked. | Our judgement (safety first; a safety hold always wins). |

- The set itself is saved as an ordinary working set with a flag `last: 'near' | 'reserve'`. Progression reads `rir` and
  `type` as before; nothing in js/progression.js changed.
- A lifter who wants a true failure set can still choose "To failure" from the set-type list where it is allowed.
- The app never says "go to failure" by default.

## B. Is a warm-up set first supported?

QK's rule: the first set of every exercise is a warm-up, the second set is the first working set.

### What the research says

- Strength-test protocols use a lighter specific warm-up before heavy work: 8 reps at about 50% and 3 reps at about 70%
  of the expected maximum. Adding a general warm-up to that specific warm-up gave an 8.4% higher leg-press 1RM.
  Abad CCC, Prado ML, Ugrinowitsch C, Tricoli V, Barroso R. Combination of general and specific warm-ups improves leg-press
  one repetition maximum compared with specific warm-up in trained individuals. J Strength Cond Res. 2011;25(8):2242-5.
  PMID 21544000. https://doi.org/10.1519/JSC.0b013e3181e8611b
- The intensity and duration of the general warm-up changed the leg-press 1RM result.
  Barroso R, Silva-Batista C, Tricoli V, Roschel H, Ugrinowitsch C. The effects of different intensities and durations of
  the general warm-up on leg press 1RM. J Strength Cond Res. 2013;27(4):1009-13. PMID 22692116.
  https://doi.org/10.1519/JSC.0b013e3182606cd9
- A time-efficiency review advises keeping warm-up to exercise-specific warm-up sets.
  Iversen VM, Norum M, Schoenfeld BJ, Fimland MS. No time to lift? Designing time-efficient training programs for strength
  and hypertrophy: a narrative review. Sports Med. 2021;51(10):2079-2095. PMID 34125411.
  https://doi.org/10.1007/s40279-021-01490-1
- The direct evidence in ordinary sessions is **mixed**. Two recent trials found warm-up sets lowered the reps done in
  the working sets: Lisboa et al. 2024 (older women, upper limb; PMID 39725788,
  https://doi.org/10.1007/s40520-024-02880-x) and Monteiro et al. 2024 (all warm-up strategies lowered reps and volume
  against no warm-up; PMID 39852285, https://doi.org/10.3390/jcdd12010007).

### Plain answer

A lighter set of the same exercise before the working sets is standard practice and matches how strength is tested. Its
measured effect on a normal training session is small and mixed, and no trial shows fewer injuries from it. So the rule
is graded **Convention + QK's coaching rule**, not "research shows".

### What the app does (js/worklog.js `warmFirst`, js/app.js `wlAutoWarm`)

- Each weighted exercise with a known working weight opens with one warm-up row: about 50% of the working weight
  (rounded down to loadable weight), same reps as planned up to 8. [Convention, after the first step of Abad 2011]
- The warm-up row is added **in front of** the planned working sets; the number of working sets is unchanged.
- A warm-up set is saved with type `W`: left out of totals, personal bests, "Previous" and progression (already the
  rule for type `W`).
- Not added: bodyweight exercises; a lift's first time ever (that first set finds the working weight); when the 50%
  weight cannot be loaded lighter than the working weight; when "Warm-up set first" is switched off.
- Heavy barbell lifts of 40 kg and more still offer the longer ramp (about 40% x 8, 60% x 5, 80% x 3); choosing it
  replaces the single warm-up row.

## C. Heel lift in the squat (camera threshold)

- Limited ankle bend changes how the trunk, pelvis and thigh move in a squat, so heels lifting is a real, common fault.
  da Costa GV, et al. Gait Posture. 2021;86:106-111. PMID 33713896. https://doi.org/10.1016/j.gaitpost.2021.03.015
  Chiu LZF, et al. J Sports Sci. 2017;35(1):35-43. PMID 26930422. https://doi.org/10.1080/02640414.2016.1154978
- No published study gives a camera threshold for "heel has lifted". The app's number, `HEEL_LIFT = 0.17` (the heel
  rising by 17% of the foot's on-screen length compared with the lifter's own standing position, about 10 degrees of
  foot tilt), is **our judgement**. It was 0.30 (about 17 degrees) and missed QK's heels on 14 Dec 2026.
- The heel is only judged when the heel and toe points are clearly seen (`FEET_VIS = 0.5`). Otherwise the app says
  "I couldn't see your feet" once and the summary says "Heels not checked"; it never reports the heels as fine.
- To check on real clips: QK's 25 kg goblet squat recordings, side-on, feet in frame.

## D. Other camera gates added on 14 Dec 2026 (all our judgement)

None of these has a published threshold; each is a geometric gate picked from synthetic figures and needs real clips.

| Gate | Value | What it stops |
|---|---|---|
| Push-up and plank posture (`PRONE`) | trunk at least 35 degrees from upright, thighs at least 30 degrees, hands below the shoulders | Standing hip-hinges and standing arm pushes counted as push-ups |
| Push-up shoulder travel | shoulders rise at least 8% of body length per rep | Arm-only movement |
| Hip thrust at the top | trunk at least 40 degrees from upright | Standing hinges counted as thrusts |
| Hinge (RDL, swing) | a lifted knee with an upright trunk is not a rep | Marching on the spot |
| Lunge | hips rise at least 10% of body length | Small shuffles |
| Pull-up / pulldown | arms start above 100 degrees (overhead) | Curls counted as pulls |
| Dip | arms stay below 75 degrees | Overhead movements counted as dips |
| Set ended (`AWAY`) | body 35% bigger or smaller on screen, or moved a body-length sideways, for 8 frames; or posture lost for 30 frames | Walking to the phone counted as reps |

Known limits: wall push-ups (body near upright) are not counted; kettlebell swings need a side-on camera.
