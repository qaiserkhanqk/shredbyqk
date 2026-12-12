# Model card: rehab form models (`rehab-form-2026-12-12a`)

Status: built 12 Dec 2026. **Not yet checked on phone video.**
Physio approval: reported by QK on 12 Dec 2026 (said in chat). Still to add for the file: the physio's name, registration
number and a signed copy naming this version.
Code: `js/rehab-model.js` (runs on the phone), `js/rehab-model-weights.js` (the numbers), `tools/rehab-eval/train.mjs`
(training), `tests/rehab-model.test.mjs` (tests).

## What it is

One small statistical model (logistic regression) per rehab exercise. After each counted rep it gives a number from 0
to 1: how much the rep looks like the reps physiotherapists labelled "incorrect" in two public lab data sets. It names
no cause and no condition; it only says a rep's movement pattern looks like the labelled-incorrect ones.

- **Input:** 52 numbers per rep. For 13 measures the app already takes from the camera's body landmarks (knee, hip and
  elbow angles, arm angle, trunk lean, neck, side-bend, shoulder angle, knee-to-ankle width, pelvis tilt, hip and ankle
  position, wrist height): the lowest, highest, range and average during the rep. No timing (phone frame rates differ).
- **Runs on the phone.** No video, image or landmark leaves the phone. The model code makes no network calls (tested).
- **Size and speed:** all eight models together are about 12 KB. One rep is judged in well under 1 ms, once per rep.

## How model and rules work together

The rule checks in `js/exercises.js` always run. Per exercise, one of these was chosen on the lab data:

| Mode | Meaning |
|---|---|
| model | The model decides if the rep is flagged. A rule fault the model clears becomes a replay note ("worth a look"), not a fault. A problem only the model sees gets a general cue: "That one didn't look quite right…" |
| stack | As "model", and the model also sees whether the rules flagged the rep. |
| rules | The rules decide. The model runs in the background and is only logged. Used where the model did not beat the rules on people it had not seen. |

Safety:
- **Not sure.** When rules and model strongly disagree (rules found a fault and the model's number is 0.15 or lower; or
  rules found none and it is 0.85 or higher), the rep shows "not sure about this one, check the replay". It is never
  counted clean and never counted as a fault.
- **Fallback.** No model for the exercise, rep not counted, joints not seen clearly, or too few frames: the rules decide
  as before.
- **Log.** Each set stores, per rep, the model's number, the rules' verdict, the final verdict and "not sure"
  (`formModel` on the session), so the model can be checked against QK's own phone clips later.
- **Where it is on.** Rehab exercises always; gym exercises (squat, curl) only inside an active rehab plan.

## Data and licences

| Data set | What | Licence | Commercial use |
|---|---|---|---|
| UI-PRMD (Vakanski et al., Data 2018, doi 10.3390/data3010002) | 10 healthy people, each movement done correctly and deliberately incorrectly, Vicon motion capture | Open Data Commons Public Domain Dedication and Licence (PDDL) | Yes |
| IntelliRehabDS (Miron et al., Data 2021, doi 10.3390/data6050046; Zenodo 4610859) | 29 people (15 patients, 14 healthy), reps labelled correct / incorrect by physiotherapists, Kinect | CC BY 4.0 | Yes, with credit (given here; to add to the app's credits screen before release) |

No pretrained model or other data were used. The model is trained from scratch by `tools/rehab-eval/train.mjs`.
The data are not stored in the repository (size); sources and the preparation steps are in
`docs/rehab-form-vs-trained-2026-12-11.md`.

## Results per exercise

Balanced accuracy: the average of "share of incorrect reps caught" and "share of correct reps passed". Every figure is
for **people the model never saw** (leave one person out; the choice of mode and settings is redone inside each round).
"Not sure" reps count as not clean. Gap: 95% range of (after minus before), resampling people.

| Model | Exercise | Reps (people) | Rules only | With model | Gap | Not sure | Shipped mode |
|---|---|---|---|---|---|---|---|
| `sitToStand` | Sit to stand, side-on | 200 (10) | 69% | **82%** | +4 to +21 | 9% | model |
| `gobletSquat:side` | Squat, side-on (rehab plan) | 200 (10) | 76% | **89%** | +6 to +19 | 5% | model |
| `curl` | Elbow flexion / curl, side-on (rehab plan) | 524 (27) | 74% | **78%** | +1 to +8 | 5% | model |
| `shoulderScapRaise` | Scaption raise, facing | 199 (10) | 82% | 85% | −3 to +11 | 12% | stack |
| `shoulderAbdRaise` | Side raise, facing | 722 (38) | 89% | 89% | 0 | 0% | rules (model logged only) |
| `shoulderFlexRaise` | Forward raise, side-on | 681 (28) | 89% | 88% | −3 to +1 | 3% | rules (model logged only) |
| `reverseLunge` | Lunge, side-on (rehab plan) | 180 (9) | 72% | 66% | −18 to +2 | 5% | rules (model logged only) |
| `gobletSquat:front` | Squat, facing (rehab plan) | 200 (10) | 55% | 54% | −8 to +6 | 15% | rules (model logged only) |

Patients only (IntelliRehabDS): curl 59% → 65%; side raise 75% → 75%; forward raise 74% → 74%.

Reading it:
- Clear gain: sit to stand, side-on squat, curl. Sit to stand catches 88% of incorrect reps (55% before) and passes 75%
  of correct ones (83% before).
- Scaption: better on average, but the gap could be zero. Shipped because it was better on unseen people; watch the log.
- Shoulder side and forward raise: the rules retuned on 12 Dec already match the model, so the rules stay in charge.
- Lunge and facing squat: the model did not help. Facing squat is held back by reps the counter misses (40 of 100
  correct squats not counted), which a form model cannot fix.

## Limits

- **Lab recordings, not phone video.** Joints came from motion capture and Kinect, projected to a virtual phone camera.
  Phone landmarks are noisier. Agreement on phone video is unknown until tested.
- **Small groups.** 9–10 people for the UI-PRMD exercises; ranges are wide.
- **Acted errors.** UI-PRMD "incorrect" reps were healthy people moving wrongly on purpose, with no label for which error.
- **Patients vs healthy.** In IntelliRehabDS most incorrect reps come from patients; the patients-only figures are lower.
- **Labels are one lab's opinion** of correct form, and mark a partial lift as incorrect whatever the person's range.
- **Movement match.** The lab deep squat and inline lunge are not exactly the app's squat and reverse lunge.
- **No named fault.** A model-only flag gives a general cue, not a specific correction.
- The figures are agreement with lab labels, not a measure of clinical benefit.

## Before release

1. Physio reviews this card and the "not sure" wording. Approval reported by QK 12 Dec 2026; signed copy with name and registration ☐
2. Phone check: QK films labelled clips per exercise; compare the logged model and rule verdicts with the physio's. ☐
3. Decide per exercise whether the model keeps deciding or goes back to logged-only. ☐
4. Add the IntelliRehabDS credit (CC BY 4.0) to the app's credits screen. ☐

## Reproduce

`node tools/rehab-eval/train.mjs` (about 10 minutes) rewrites `js/rehab-model-weights.js` and
`tools/rehab-eval/train-results.json`. Training is deterministic: same data, same weights. Node 20+, no packages.
