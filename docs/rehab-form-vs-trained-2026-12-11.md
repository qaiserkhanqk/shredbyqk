# Shred's form rules vs a small trained model, on public rehab movement data (2026-12-11)

No app code was changed. This is a check of how often Shred's per-rep verdict ("clean" or "flagged") agrees with the
labels in two public datasets. Those labels were made in a lab, not by Shred's users, so the numbers here are agreement
with that dataset, not proof that Shred is right or wrong for real people on a phone.

## The short answer

**Does a small trained model beat Shred's hand-written rules on people it has never seen?**

| Exercise (dataset, camera) | Shred exercise used | Verdict | Why, in one line |
|---|---|---|---|
| Deep squat (UI-PRMD, side-on) | Goblet squat | **No / unclear** | Both agree with the labels about 3 times in 4 (76% vs 77–79%); the gap could be zero. |
| Deep squat (UI-PRMD, facing) | Goblet squat | **Yes, with a caveat** | 55% vs 84%. But Shred counted no rep on 40 of the 100 correct squats, so this is mostly a counting problem in the facing view, not a fault-rule problem. |
| Inline lunge (UI-PRMD, side-on) | Reverse lunge | **Unclear** | 72% vs 76–79%; the gap could be zero. The dataset's lunge stays in a split stance, which is not quite Shred's lunge. |
| Sit to stand (UI-PRMD, side-on) | Sit to stand | **Probably yes** | 69% vs 80–83%. Shred caught only 55 of 100 incorrect reps. The interval for the gap only just clears zero for one model version. |
| Shoulder abduction (UI-PRMD, facing) | Lateral raise | **Yes, but not a fair fight** | 41% vs 94–97%. Shred's lateral raise flags anything above 110° ("stop at shoulder height"), and this exercise is a full overhead raise, so every correct rep is flagged. |
| Shoulder scaption (UI-PRMD, facing) | Lateral raise | **Yes, same caveat** | 50% vs 82–83%. Same 110° rule. |
| Elbow flexion (IntelliRehabDS, side-on) | Dumbbell curl (seated when seated) | **Yes** | 74–76% vs 87–89%, gap 6 to 21 points. Holds on patients only (59–66% vs 76–77%). |
| Shoulder flexion (IntelliRehabDS, side-on) | Front raise | **Yes, but not a fair fight** | 43% vs 89%. Same "too high" rule on a full-range rehab movement. |
| Shoulder abduction (IntelliRehabDS, facing) | Lateral raise | **Yes, but not a fair fight** | 49% vs 76–77%. Same rule. |

**What that means for Shred:**

1. For the movements Shred was built for (squat, lunge, curl), the trained model is only clearly better on the curl.
   On squat and lunge the honest answer is "no clear difference" with 9–10 people.
2. The big wins for the model are almost all on shoulder movements, and they come from one design choice: Shred's
   raise rules are written for gym raises to shoulder height, so a full-range rehab raise is "too high" by definition.
   That is a missing rehab version of the exercise, not evidence that a model is needed. A rehab shoulder-abduction /
   flexion exercise with its own range would be the first thing to build.
3. Sit to stand is the one rehab movement where Shred's rules look weak on their own terms: they miss almost half the
   reps the dataset calls incorrect (people leaning far forward or using momentum).
4. None of this is enough to swap rules for a model. The model is trained on 9–29 people in a lab, with acted-out
   errors, and is only better at agreeing with those labels.

## Thresholds that look off (evidence, not changes)

- **Raise height, 110° (`raise_high` in js/exercises.js).** Correct full-range rehab shoulder raises peak at a median
  of 168° (IntelliRehabDS flexion) and 112° (UI-PRMD scaption, median of correct reps). It flagged 80 of 100 correct
  UI-PRMD abductions and 387 of 432 correct IntelliRehabDS flexions. Right for a gym lateral raise; wrong for rehab.
- **Curl elbow swing, 30° (`cu_swing`).** Flagged on 96 of 435 correct curls (22%), including 59 of 126 correct curls by
  patients. Kinect skeletons are jittery, so part of this may be noise rather than a real swing; worth a phone check.
- **"Back to standing" height without the map-me-first step (`STAND_MIN` 1.3 torso lengths).** In UI-PRMD's deep squat
  the arms are held overhead, which lifts the shoulders; for one person (s05) every correct rep was refused as "not
  standing" until the person's own standing height from their best frame was used (as the app's lock-on would). In the
  app this only bites if the lock-on step is skipped.
- **Facing-view squats with arms overhead.** Shred's own view guess said "side" on 93% of facing-squat frames, and with
  the view forced to "facing" it still counted no rep on 40 correct squats and flagged "not standing all the way up"
  (`sq_lockout`, knee under 165°) on 32 more. This may be partly the projection (see limits), but it is worth testing on a
  phone with arms raised.
- **Sit to stand forward lean (`sq_chest`).** Points the right way: incorrect reps lean further (median peak 44° vs 25°
  for correct), and it caught 45 of 100 incorrect reps while flagging 6 of 100 correct. It is just not catching enough.

## Tables

BA = balanced accuracy (the average of the two rates below, 50% = coin toss). Sensitivity = share of incorrect episodes
flagged. Specificity = share of correct episodes left alone. Brackets = 95% interval from 2000 resamples of people.
"Gap" = model minus Shred balanced accuracy, 95% interval from the same paired resamples (if it includes 0, there is no
clear winner). Shred = the strict verdict (any fault, screening check, continuous fault or "not deep enough" counts as
flagged; an episode where no rep was counted counts as flagged). Model = logistic regression, leave-one-person-out;
"no timing" = the same model without rep duration features.

| Task | Episodes (incorrect) | People | Shred BA | Shred sens | Shred spec | Model BA | Model sens | Model spec | No-timing BA | Gap (model) | Gap (no timing) |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Deep squat, side-on | 200 (100) | 10 | 76 (64–88) | 70 (70/100) | 83 (83/100) | 77 (68–88) | 85 (85/100) | 70 (70/100) | 79 | −10 to 13 | −7 to 12 |
| Deep squat, facing | 200 (100) | 10 | 55 (50–63) | 94 (94/100) | 16 (16/100) | 84 (73–94) | 91 (91/100) | 77 (77/100) | 84 | 15 to 41 | 16 to 40 |
| Inline lunge, side-on | 180 (90) | 9 | 72 (64–81) | 67 (60/90) | 78 (70/90) | 76 (70–82) | 69 (62/90) | 83 (75/90) | 79 | −4 to 11 | −3 to 15 |
| Sit to stand, side-on | 200 (100) | 10 | 69 (60–79) | 55 (55/100) | 83 (83/100) | 80 (70–88) | 85 (85/100) | 74 (74/100) | 83 | −2 to 21 | 0 to 27 |
| Shoulder abduction, facing (UI-PRMD) | 200 (100) | 10 | 41 (37–44) | 81 (81/100) | 0 (0/100) | 94 (88–98) | 90 (90/100) | 97 (97/100) | 97 | 46 to 60 | 52 to 61 |
| Shoulder scaption, facing | 199 (99) | 10 | 50 (43–58) | 63 (62/99) | 38 (38/100) | 83 (72–93) | 92 (91/99) | 74 (74/100) | 82 | 15 to 49 | 15 to 49 |
| Elbow flexion, side-on | 524 (89) | 27 | 74 (66–80) | 96 (85/89) | 52 (227/435) | 87 (79–92) | 84 (75/89) | 90 (392/435) | 89 | 6 to 20 | 9 to 21 |
| Shoulder flexion, side-on | 681 (249) | 28 | 43 (37–50) | 86 (214/249) | 0 (2/432) | 89 (81–94) | 83 (206/249) | 95 (411/432) | 89 | 35 to 50 | 33 to 52 |
| Shoulder abduction, facing (IRDS) | 522 (83) | 28 | 49 (48–50) | 98 (81/83) | 0 (1/439) | 77 (66–85) | 64 (53/83) | 90 (395/439) | 76 | 17 to 36 | 15 to 34 |
| Elbow flexion, patients only | 213 (87) | 13 | 59 (50–68) | 95 (83/87) | 22 (28/126) | 76 (66–84) | 74 (64/87) | 78 (98/126) | 77 | 8 to 28 | 9 to 28 |
| Shoulder flexion, patients only | 377 (249) | 14 | 44 (37–51) | 86 (214/249) | 2 (2/128) | 84 (74–88) | 82 (205/249) | 85 (109/128) | 84 | 26 to 49 | 27 to 48 |
| Shoulder abduction, patients only | 205 (78) | 14 | 49 (48–51) | 97 (76/78) | 1 (1/127) | 72 (57–81) | 69 (54/78) | 76 (96/127) | 72 | 8 to 32 | 8 to 32 |

What Shred flagged, by label (counts of episodes; one episode can carry several flags):

| Task | On correct episodes | On incorrect episodes |
|---|---|---|
| Deep squat, side-on | clean 83, chest 10, lockout 5, not counted 2 | not deep 37, chest 29, clean 30, lockout 3 |
| Deep squat, facing | not counted 40, lockout 32, clean 16, not deep 10 | not counted 43, not deep 33, lockout 12, knee cave check 10, clean 6 |
| Inline lunge | clean 70, not counted 20 | clean 30, not counted 28, depth 20, torso 15 |
| Sit to stand | clean 83, chest 6, not counted 7, lockout 4 | clean 45, chest 45, not counted 6, lockout 4 |
| Shoulder abduction (UI-PRMD) | too high 80, not counted 20 | too high 53, body 33, swing 33, clean 19 |
| Elbow flexion (IRDS) | clean 227, swing 96, not counted 63, extend 38, body 32 | swing 52, body 31, not counted 18, clean 4 |
| Shoulder flexion (IRDS) | too high 387, body 228, swing 63 | body 102, swing 88, not counted 62, clean 35 |

The 20 uncounted correct lunges come from people who never straighten the front knee between reps (an inline lunge
stays in a split stance; two people's knees topped out at 130–158°), so Shred's lunge never sees a "top". That is a
mismatch between the dataset's movement and Shred's, not a rule fault.

## Method

Fixed before looking at results:

1. **Data to BlazePose.** Both datasets are 3D skeletons. Each joint was mapped to the BlazePose landmark Shred uses
   (tools/rehab-eval/modal_prep.py):
   - UI-PRMD (Vicon markers on the skin): hips from the Harrington 2007 pelvis formula, knees and ankles moved 50 mm and
     35 mm inwards from the outside markers, shoulders 40 mm down from the shoulder marker, wrists the mid-point of the
     two wrist markers, nose and ears estimated from the four head markers. Gaps filled by interpolation, resampled
     from 100 to 30 frames a second.
   - IntelliRehabDS (Kinect v2): joints taken directly (head, shoulders, elbows, wrists, hand tips, hips, knees, ankles,
     feet); ears placed either side of the head; heels set to the ankles (Kinect has no heel).
2. **3D to the phone picture.** A virtual phone (720×1280 portrait, focal length 1400 px) 3.5 m away, side-on or facing,
   as each Shred exercise's set-up asks, at hip height for leg exercises and chest height for arm exercises. The far
   side of the body in side view gets lower landmark confidence, as BlazePose does.
3. **Shred's real engine.** One person's labelled episodes are joined into one set with short still holds between them
   and run through tools/lib/motion-run.mjs, the same smoothing, visibility gate and RepEngine as the app. The camera
   view is set to what the set-up asks for (Shred's own view guess is logged as a finding). The person's standing
   height comes from their most upright frame, as the app's lock-on step would provide. IntelliRehabDS reps done sitting
   use the seated version of the exercise. The moving arm is read from the data (see limits).
4. **The trained model.** For every frame, the same angle measures Shred computes (knee, hip, elbow, arm-out, torso
   lean, neck, side tilt, shoulder angle, and a few more), then each measure's minimum, maximum, range and mean over the
   episode, plus rep duration. A class-balanced logistic regression (L2 penalty, written in plain JavaScript), scored by
   leaving out one person at a time. The largest weights are printed so the model can be read.
5. **Scoring.** Incorrect = the positive class. Balanced accuracy because the classes are uneven in IntelliRehabDS. 95%
   intervals by resampling people (not episodes), 2000 times, fixed seed.

Movements with no Shred counterpart were left out rather than forced: UI-PRMD hurdle step, side lunge, standing active
straight-leg raise, shoulder extension, internal/external rotation; IntelliRehabDS side taps and forward elevation.

## Limits (read before quoting any number)

- **Clean motion capture, not a phone.** These are lab skeletons projected to a perfect virtual camera. Real BlazePose
  on a phone adds jitter, lost limbs and a camera that is never exactly side-on. Shred will do worse on a phone; the
  model might too.
- **Joint positions are estimates.** Marker-to-joint offsets for UI-PRMD are textbook averages; Kinect joints are noisy
  and Kinect has no heel or face, so heel and ear rules cannot be judged on IntelliRehabDS.
- **Acted errors.** UI-PRMD's 10 healthy people performed "incorrect" episodes on purpose, with no label for which error.
  Some acted errors are things Shred does not check, and some Shred checks are not in the acted errors.
- **IntelliRehabDS incorrect reps come mostly from patients** (all but a handful). The patients-only rows remove the
  shortcut "patient or healthy"; the model still wins there, but with 13–14 people.
- **Left/right labels.** In IntelliRehabDS the "left"/"right" in the gesture names turned out to be the opposite of the
  Kinect arm that moves (checked on one subject), so the moving arm is taken from which wrist travels further.
- **Small numbers.** 9–10 people in UI-PRMD. Intervals are wide; "no clear difference" is the right reading where the gap
  interval includes zero.
- **Projection artefacts.** The facing-view squat result depends on how the overhead arms project; it needs a phone test
  before anyone acts on it.
- Agreement with a dataset's labels is not proof that a rep was safe or unsafe. Nothing here supports any accuracy claim
  for Shred (see open decision D-013).

## Data sources and licences

- **UI-PRMD**: Vakanski A, Jun H-p, Paul D, Baker R. "A Data Set of Human Body Movements for Physical Rehabilitation
  Exercises." Data 2018, 3(1):2, doi 10.3390/data3010002. Licence: Open Data Commons Public Domain Dedication and Licence
  (ODC PDDL), free for commercial use. The University of Idaho page is gone; the zips were fetched from the Internet
  Archive copy of 7 July 2024 (`web.archive.org/web/20240707id_/https://www.webpages.uidaho.edu/ui-prmd/`). No log-in,
  no terms accepted.
- **IntelliRehabDS**: Miron A, Sadawi N, Ismail W, Hussain H, Grosan C. "IntelliRehabDS (IRDS) — A Dataset of Physical
  Rehabilitation Movements." Data 2021, 6(5):46, doi 10.3390/data6050046. Zenodo record 4610859, licence CC BY 4.0
  (commercial use allowed with attribution). Only SkeletonData.zip was used; the depth-image zips were never downloaded.

Raw data was downloaded and converted on Modal (a throwaway volume, nothing deployed). Only a 29 MB compact copy was
brought back, to the session scratchpad, not the repo.

## Reproduce

```
~/.local/bin/modal run tools/rehab-eval/modal_prep.py --out <folder>
node tools/rehab-eval/eval.mjs --dir <folder> --boot 2000
```

## Follow-up: the rehab shoulder raise (added later on 11 Dec 2026)

QK asked for a separate full-range rehab shoulder raise (`EXERCISES.rehabRaise`; library `shoulderFlexRaise`,
`shoulderAbdRaise`; thresholds in `docs/rehab-range-rules.md` section 7, all pending physio sign-off). The gym raise is
unchanged. The thresholds were set from clinical reasoning before re-scoring and were **not** tuned on this data.

Same data, same method, same people. Balanced accuracy (strict verdict, as in the tables above), with Shred's
engine-only verdict (faults on counted reps) in brackets. The trained model's figures do not change.

| Movement | Gym raise (before) | Rehab raise (after) | Trained model |
|---|---|---|---|
| Shoulder abduction, UI-PRMD (facing) | 41% (39%) | **68% (53%)** | 94% |
| Shoulder scaption, UI-PRMD (facing) | 50% (40%) | **85% (76%)** | 83% |
| Shoulder flexion, IntelliRehabDS (side-on) | 43% (39%) | **62% (82%)** | 89% |
| Shoulder abduction, IntelliRehabDS (facing) | 49% (49%) | **71% (76%)** | 77% |
| Shoulder flexion, patients only | 44% (41%) | **62% (75%)** | 84% |
| Shoulder abduction, patients only | 49% (49%) | **59% (59%)** | 72% |

What it means:
- Correct full-range raises are no longer flagged as "too high". Leaving correct reps alone rose from 0–2% to 34–91%,
  depending on movement and verdict.
- On scaption the rehab raise is level with the trained model. On the others the model is still ahead.
- Many reps are still not counted at all (for example 198 of 681 shoulder-flexion episodes, many of them seated
  patients with a small range). That is a rep-counting question for a phone test, not a fault rule.
- These are agreement figures with lab labels on Kinect skeletons projected to a virtual phone camera, not a test on
  real phone video.

Reproduce: `node tools/rehab-eval/eval.mjs --task <key>` with the `*-rehab` task keys.

## Follow-up 2: rehab raise retuned on the lab data (12 Dec 2026)

QK asked for Shred to be brought level with the trained models where possible. What changed in the rehab raise
(`docs/rehab-range-rules.md` section 7; all [J], needs the physio again):

1. **Counting from where the person rests.** A rep starts 30° above the resting arm, not at a fixed height, so
   small-range reps count (before, most patients' reps were never counted).
2. **Short-of-range line per raise:** forward 120°, side 140°, and a new scaption raise at 90°.
3. **Body movement as change during the rep** (trunk forwards/back or sideways more than 10°), not absolute lean,
   which flagged seated people who lean all through.
4. **Dropped:** elbow bend, hip sway and shrug checks; each made the score worse.

The numbers were chosen with `tools/rehab-eval/tune.mjs` on the same 1,601 reps. To keep the score honest, each person
is scored with numbers chosen without them ("held-out"). The "app" column is the real engine with the final numbers
(chosen on everyone, so slightly optimistic). The trained model is held-out in the same way.

| Movement | Before (11 Dec rehab raise) | Shred held-out | Shred in app (final numbers) | Trained model |
|---|---|---|---|---|
| Shoulder abduction, UI-PRMD | 68% | **95%** | 95% | 94% |
| Shoulder scaption, UI-PRMD | 85% | 82% | 82% | 83% |
| Shoulder flexion, IntelliRehabDS | 62% | 88% | 89% | 89% |
| Shoulder abduction, IntelliRehabDS | 71% | **83%** | 86% | 77% |
| Shoulder flexion, patients only | 62% | 71% | 74% | 84% |
| Shoulder abduction, patients only | 59% | **74%** | 75% | 72% |

Shred is ahead or level on four movements and within a point on scaption; it is still behind on shoulder flexion in
patients. What holds it back there:
- Some reps labelled "correct" barely move (2–4° of arm movement in total), which no counter can count.
- Correct patient reps peak lower than healthy ones; a single line can't separate them from short reps. The app's
  personal line (measured range less 15°) is meant for this, but the lab labels call a patient's partial lift
  "incorrect" whatever their range, so it can't be scored fairly here.

Limits as before: Kinect skeletons projected to a virtual phone camera, lab labels, not real phone video. Next proof
step: the same check on phone video of real patients.

Reproduce: `REHAB_SERIES=1 node tools/rehab-eval/tune.mjs` (held-out), then `node tools/rehab-eval/eval.mjs --task <key>-rehab`.

## Follow-up 3: trained form model on the phone (12 Dec 2026)

A small per-exercise model now runs beside the rules in rehab (`js/rehab-model.js`). On people it never saw it lifts
sit to stand from 69% to 82%, side-on squat from 76% to 89% and curl from 74% to 78%; elsewhere the rules stay in
charge and the model is only logged. Full figures, licences and limits: `docs/rehab-model-card.md`.
