# Rehab phone-on-limb sensor vs lab motion capture (SAME-Limb), 11 Dec 2026

## Plain summary for QK

We took a public lab dataset where 30 healthy young adults had small motion sensors stuck on the front of the thigh and
the front of the shin while a lab camera system (motion capture, "mocap") tracked their legs. We fed those sensor
readings through **Shred's own phone-on-limb code** (the same functions the rehab knee and ankle tests use) and
compared the answers with the mocap knee angle at the same moment.

What we found:

- **Knee bent (sitting, mocap about 79°):** the app's number was on average **about 12° higher** than mocap, and for
  95% of people it fell between about 8° lower and 31° higher. Typical miss (MAE) about 12°.
- **Knee straight (standing, mocap about 14°):** typical miss about 8°. Worse: for **3–27% of people, depending on
  where the sensor sat**, the app would have reported the knee as "past straight" (hyperextended) when mocap showed
  it slightly bent. Near straight, the app's angle is mostly made of how the sensor sits on the muscle, not the knee.
- **Shin lean (the formula behind the knee-to-wall ankle test):** typical miss **about 4–7°**, the sensor reading a
  little less lean than mocap. This was the closest of the three.
- **Moving a few centimetres along the same muscle** (the dataset has four sensors per muscle) changed the sitting knee
  result by up to about 6° on average. Where the phone sits matters, so the "same spot every time" instruction matters.
- **Squats and lunges:** the app only takes a reading when the limb is held still. People in the dataset did not pause
  at the bottom, so the app found steady readings only while they stood between reps (2–5% of the time). That is the
  intended behaviour (it refuses to measure while moving), not a fault. A live, every-moment knee angle during the
  squat missed by about 11–18° on average, with very wide spread, which is why the app does not use one.
- **Rep counting:** the phone-on-limb tests do not count reps, so there was nothing to compare.

**What this does and does not mean.** These were not phones. They were small sensors glued on muscle bellies, which
tilt as the muscle changes shape; a phone is longer and flatter and sits more along the bone. The person also wore
both sensors at once, while the app has one phone moved from thigh to shin. And the mocap "knee angle" is itself not a
clinical measurement: it read about 14° bent in quiet standing, which a physio's goniometer would not. So these numbers
are a **rough, worst-case-leaning check of the maths on real legs**, not a measure of how close the app is to a physio.
They do say two useful things: the formulas behave sensibly on real limbs (sitting values track mocap, r about 0.6),
and the near-straight "past straight" call is fragile. Nothing here supports saying the phone test is accurate or
validated, and the doc makes no such claim. Our own goniometer comparison (TESTING.md) is still the study that counts.

**No code was changed in the app by this report (11 Dec 2026).** The two items below were then signed off and item 1
was applied on 12 Dec 2026.

## Signed off by QK, 12 Dec 2026 (physio-approved)

1. **"Past straight" near a straight knee. Signed off by QK, 12 Dec 2026 (physio-approved).** In the
   knee-straightening test, when all three tries are under 15°, the sign that says "bent" or "past straight" comes only
   from which way gravity turned about the phone's across-leg axis. If the phone is rolled on the leg, that sign can be
   wrong. Decision (options b and c together), applied in `js/limb.js` (`PAST_STRAIGHT_MIN`, `PAST_STRAIGHT_PHYSIO`):
   - "Past straight" is reported only when the phone reads **more than 5°** past straight (raised from 2°, to match
     the phone's working margin). From 0° to 5° past straight the result is shown as straight.
   - Wherever "past straight" is shown to the person, this line goes with it: "Check with your physio if this says
     past straight."
   - Option (a), the across-leg-axis cut-off, is not applied.
   - The "Shown as past straight" figures in this report and in `docs/rehab-sensor-eval/samelimb-2026-12-11.md` were
     worked out with the earlier 2° rule and have not been re-run.
2. **The phone's working margin (js/assess.js MEASURE_ERROR.sensor, 5°; 4° for the ankle). Signed off by QK,
   12 Dec 2026 (physio-approved): kept as it is.** This dataset's misses (about 8–12° knee, 4–7° shin lean) are larger
   than the margin, but they come from muscle-mounted sensors, not a phone, against a mocap angle with its own offset.
   They are not grounds to change the margin either way; the goniometer study should set it. The margin is still a
   working value, not one checked against a goniometer.

## Method

- **Data:** SAME-Limb v2.0.3 (Hugging Face `Tdongxu/A_Synchronized_Lower_Limb_AMG_sEMG_and_Mocap`, DOI
  10.57967/hf/9950). 30 healthy adults (15 female, 15 male, age 21–33). 16 tasks are in the set: quiet stand, quiet
  sit, deadlift, deep squat, stair ascent, left lunge, single-leg stance, forward lunge, vertical jump, stand–sit,
  heel raise, and treadmill walking at 1–5 km/h. Accelerometers: 16 three-axis sensors on the **left** leg, four each on
  rectus femoris (front of thigh), vastus medialis, tibialis anterior (front of shin) and gastrocnemius, at 1600 Hz.
  Mocap: 15 markers at 90 Hz; knee and ankle angles from marker-defined segment vectors (not a clinical joint system).
- **Used:** repetition A1 of quiet stand, quiet sit, deep squat and forward lunge for all 30 people (120 trials, about
  1.3 GB downloaded). Each file was reduced straight away to the raw (gravity-included) thigh and shin accelerometer
  axes, converted to m/s² (card: digits × 19.14258 mm/s²) and averaged to 100 Hz (about a phone's motion rate), plus
  the left knee angle and the knee/ankle markers; the original files were then deleted.
  Scripts: `tools/samelimb/fetch.sh`, `tools/samelimb/reduce.py` (Python run with `-I`, numpy only, no pickles).
- **Shred's logic, called directly** (`tools/eval-limb-mocap.mjs` imports `js/limb.js`): for each 1-second window,
  `steadyReading` (the app's still-limb check: 1 s, every sample within 1.5°, gravity 9.81 ± 1.5 m/s²) must accept
  both the thigh and the shin reading. Three steady windows (a quarter, half and three quarters through the trial) are
  the three tries, and `sensorResult` gives the app's result: `kneeExtension` for standing, `kneeFlexion` otherwise,
  and `ankleDorsiflexion` (shin lean from vertical) for every task. Thigh sensor k is paired with shin sensor k
  (k = 1–4), giving four placements per person.
- **Reference:** the median mocap left knee angle over the same three windows; shin lean from the knee and ankle
  markers against vertical.
- **Statistics:** one value per person per task per placement (like the app's one result per test). Error = app −
  mocap. MAE, bias (mean error) and 95% limits of agreement (bias ± 1.96 SD), as in Bland and Altman.
- **Reproduce:** `tools/samelimb/fetch.sh`, then `node tools/eval-limb-mocap.mjs ~/shred-eval-data/same-limb/reduced`.
  The full output is in `docs/rehab-sensor-eval/samelimb-2026-12-11.md`. The tool itself is checked by
  `tests/limb-mocap-eval.test.mjs` on made-up legs with known angles.

## Results

Knee: the app's result minus mocap, pooled over the four sensor placements (each person counted once per placement).

| Task (app test) | Mocap knee, median | Results | MAE | Bias | 95% limits | Shown as "past straight" |
|---|---:|---:|---:|---:|---:|---:|
| Quiet sit (knee bend) | 79° | 120 | 12.5° | +11.6° | −8.2° to +31.3° | 0% |
| Quiet stand (knee straightening) | 14° | 119 | 8.0° | −4.6° | −22.0° to +12.7° | 3–27% by placement |
| Deep squat, standing pauses only (knee bend) | 11° | 64 | 7.7° | +0.3° | −18.5° to +19.0° | 7–22% |
| Forward lunge, standing pauses only (knee bend) | 13–17° | 24 | 9.1° | −4.6° | −25.2° to +15.9° | 29–40% |

Per placement, quiet sit: MAE 10.8°, 11.5°, 12.6°, 15.2° (bias +8.9° to +15.0°); correlation with mocap r = 0.55–0.61.
Quiet stand: MAE 6.9–9.6°, correlation r = −0.11 to 0.17 (near straight, the app's number barely follows mocap).

Shin lean (knee-to-wall formula) minus mocap shin lean:

| Task | MAE (by placement) | Bias (by placement) | 95% limits, widest placement |
|---|---:|---:|---:|
| Quiet stand | 5.3–7.1° | −3.7° to −6.5° | −15.6° to +2.7° |
| Quiet sit | 4.3–7.6° | −2.7° to −4.4° | −19.4° to +10.5° |
| Deep squat, standing pauses | 3.0–5.2° | −3.0° to +3.5° | −12.6° to +6.8° |
| Forward lunge, standing pauses (5–7 people) | 11.1–14.9° | +11.1° to +14.9° | +1.1° to +28.8° |

Other checks: the still-limb check accepted 80–81% of 1-s windows in quiet standing, 94% in quiet sitting, 4–5% in
deep squats and 1–2% in lunges. A live knee angle every 0.1 s (not used by the app) missed by 11–18° on average in
squats and lunges, with 95% limits of about ±27° to ±53°.

The lunge rows rest on 5–7 people and on whatever stance they paused in, so read them as a warning sign, not a
number. No task in this dataset is a knee-to-wall lunge, so the shin-lean rows check the formula, not the test.

## Limits (why these are not the phone's accuracy)

- **Not a phone.** Small sensors stuck on muscle bellies tilt with muscle shape (most in sitting, when the quadriceps
  flatten against the chair); a 15 cm phone lying along the thigh or shin averages that out more. Placement offsets
  here are likely larger than a well-placed phone's.
- **Accelerometer only, like the app.** The dataset has no gyroscope, and neither do the app's limb tests: they use
  gravity only. So the comparison is like for like, but neither can sense turning about the vertical, and both are
  thrown off by movement, which is why only still readings count.
- **Both sensors at once.** The app moves one phone from thigh to shin, so the person must hold the same knee angle
  for both readings. Any drift between the two readings adds error that this dataset cannot show.
- **The reference has its own offset.** The mocap knee angle read about 14° in quiet standing (range 6–24°), so part
  of every "miss" is the mocap's, not the sensor's. The dataset card says these angles are not clinical
  joint-coordinate measurements.
- **Sensor axes are not lined up with the leg.** The app's "bent or past straight" sign assumes the phone's x axis
  runs across the leg. In this dataset the knee turned mostly about each sensor's z axis, so the sign test is weaker
  here than on a correctly held phone. The bent-knee size (what the knee-bend test reports) does not depend on this.
- **Healthy young adults, left leg, lab setting.** No one with a knee problem, swelling or a brace; no older adults.
- **Tasks don't match the app's protocol.** Nobody held a deep knee bend or a knee-to-wall lunge; quiet sitting is the
  closest to the knee-bend test.

## Attribution (CC BY 4.0)

Data: Dongxu Tang, Ying-Lei Shih, Zhuoyi Ren, Jianting Liao and Yitian Shao, *SAME-Limb: Synchronized AMG and EMG Dataset of Lower-limb Muscle Activities in Everyday
Training*, version 2.0.3, Hugging Face, DOI [10.57967/hf/9950](https://doi.org/10.57967/hf/9950); article
arXiv:2608.11958. Licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) (data and metadata; the
dataset's code is Apache-2.0 and was not used). Changes made: selected 120 trials; kept only the raw thigh (rectus
femoris) and shin (tibialis anterior) accelerometer axes, converted to m/s² and averaged to 100 Hz; kept the left knee
angle and five leg markers; computed new derived angles with Shred's code. No endorsement by the dataset authors is
implied; the data is provided as is, without warranties. The reduced files are not redistributed in this repository.
