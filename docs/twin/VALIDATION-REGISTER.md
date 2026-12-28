# Validation register: what each twin measure is, and what is not known about it (18 Dec 2026)

QK's brief §25. Visual fidelity is kept apart from scientific accuracy: a measure that looks right in a drawing has not
been shown to be right. No measure below has a QK-specific validation study. Agreement statistics (MAE, RMSE, bias,
Bland-Altman limits, ICC, SEM, minimum detectable change) are **not measured** for any of them and are therefore not
shown in the app. Where a published figure exists for the source device it is cited as the device's, never as QK's.
OpenCap results are not transferred to QK.

| Measure | Source and method | Hardware | Population it is meant for | Reference method | Known limitations | Uncertainty shown | Repeatability | Intended use | Validation state |
|---|---|---|---|---|---|---|---|---|---|
| Steps | Phone or Watch count via the existing steps record (`S.food.steps`) | iPhone, Apple Watch, Android | Adults | Hand-counted steps | Pockets, bags, prams and treadmills undercount; partial today left out | Days recorded per window | Not measured | Personal trend | Device-level only; not validated by QK |
| Sleep | Watch nights by wake day (`js/daily-inputs.js`), else typed hours | Apple Watch / wearables | Adults | Polysomnography | Wearables mis-time wake periods; typed hours rounded | Nights recorded; typed and worn never mixed | Not measured | Personal trend | Device-level only |
| Mood | Person's own 1-5 rating | Phone | Adults | None (self-report) | Self-report; time of day varies | Check-ins counted | Not applicable | Personal reflection | Not a clinical scale; never scored as one |
| Resting pulse | Wearable resting heart rate | Apple Watch / wearables | Adults | ECG | Device algorithms differ; illness and heat raise it | Days recorded | Not measured | Personal trend | Device-level only |
| Waist | Tape, typed by the person | Tape measure | Adults | Trained measurer, standard site | Site and tension vary | Readings counted; dates shown | Not measured | Personal trend | Self-measured |
| HbA1c | Lab result typed from a report, `%` only (`js/bloods.js` validEntry) | Clinical lab | Adults | The lab's own method | Typing errors; different labs | Result to result only; never averaged | Lab's own | Keeping results together | Lab result, not reinterpreted |
| VO₂ max (estimate) | Fitness-age estimate (`js/fitnessage.js`) | Phone | Adults | Cardiopulmonary exercise test | Estimate from questions and tests; wide error | Labelled "estimate"; never mixed with a lab test | Not measured | Motivation and trend | Estimate only |
| Training time | Workout timer minutes when one workout that day | Phone | All app users | Stopwatch | Pauses and rests included; two workouts in a day: not split | Timed sessions counted | Not measured | Context | Not validated |
| Effort | Person's own 1-10 rating after a workout (optional) | Phone | Adults | Borg CR-10 style rating | Self-report; not every session | Count of rated sessions | Not measured | Context | Self-report |
| Muscle workload state | Logged sets mapped to muscle groups (exercise library) | Phone | All app users | None | Library mapping is coarse; no load per muscle | Symbol and words; no percentage | Not applicable | Seeing what was trained | Descriptive only; no readiness or recovery inferred |
| Joined-up week signals | Week-on-week changes in sleep, mood, steps, effort, sessions with [J] limits | Phone | Adults | None | Short weeks vary a lot; thresholds are judgement | Days recorded per signal; stated as a suggestion | Not measured | One suggestion the person may decline | Judgement thresholds; needs coach review |
| Biggest improvement (story) | Largest 30-day change in the person's usual direction | Phone | Adults | None | Direction assumption may not match every goal | Withheld when coverage is short | Not applicable | Encouragement | Descriptive only |
| Knee drawing | Bend angle chosen on a slider; roll-and-glide drawn [J] | Any | Knee rehab users | Physiotherapist assessment | Illustrative geometry; not the person's knee; not from the camera | Stated on screen | Not applicable | Education | Needs physiotherapist review (switch kneeModel off) |
| Anatomy models | BodyParts3D and others (`js/asset-registry.js`) | Any with WebGL 2 | Everyone | Anatomical atlases | One male body; simplified meshes | "Reference anatomy, not your body" | Not applicable | Education | Licence verified except Atlas assets (rights review open) |

## What would be needed for a claim

For any of the above to be shown as more than a personal trend: a protocol, a reference method on the same people,
agreement statistics with confidence intervals, a minimum detectable change for the intended use, and review by the
relevant professional. Until then the app keeps the wording "your records", "estimate", "reference" and "not a finding".
