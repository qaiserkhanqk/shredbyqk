# Motion training plan: what QK should film

The movement checks have only been tuned on synthetic people (tools/eval-motion.mjs, numbers in
docs/motion-accuracy.md). Synthetic sets test the logic. They don't test the camera model on real bodies, clothes,
rooms or light. This plan sets out the smallest set of real clips that would show where the synthetic numbers are wrong.

## How to record and label (no new app screen needed)

1. Open the app on the phone, start the exercise as normal, and open the diagnostics panel (it already records the
   landmarks for the set; js/diagnostics.js). After the set, export the session. The file holds joint positions only,
   never video.
2. Copy the files to `~/shred-eval-data/motion/` on the Mac (outside git). Name them
   `<exercise>-<angle>-<nn>.json`, for example `squat-front-01.json`.
3. Film the same set on a second phone at the same time (ordinary video). This is the reference for labelling. Keep
   it in the same folder; it is never committed.
4. Watch the video and add one entry per clip to `~/shred-eval-data/motion/labels.json`:

```json
[{ "file": "squat-front-01.json", "exercise": "squat", "reps": 8,
   "faults": { "sq_valgus": [3, 4, 5] },
   "angle": 0, "distanceM": 3, "light": "indoor", "notes": "knees in on the last three" }]
```

   `faults` maps the app's rule id (the WRONG list in js/exercises.js) to the rep numbers that showed it. Leave it
   empty for a clean set. Label what a coach would cue, not what the app said.
5. Run `node tools/eval-motion-real.mjs`. It replays every clip through the live coach's own code and prints the rep
   count per clip, recall and precision per rule, and the share of clean reps that were flagged.

Two people should label the same 10 clips once, to see how often coaches disagree. A rule can't be held to a higher
standard than that.

## Clips to record (priority order)

Each block is one person unless it says otherwise. Aim for 3 people of different heights (one under 1.60 m, one over
1.85 m), both sexes, ordinary training clothes (one set in loose clothes).

| # | Exercise | Camera | Sets × reps | What to do in the set | Why |
|---|---|---|---|---|---|
| 1 | Back squat (bar or goblet) | front, 3 m, hip height | 3 × 8 clean (one set toes forward, one toes out, one wide stance), 2 × 6 knees caving in on purpose (mild, then obvious) | | knee cave is now judged against each person's own feet and first reps (js/kneecave.js); the 0.14 line and 0.08 drop are synthetic only. Film one set caving only on reps 4–6 so the own-reps check is tested |
| 2 | Back squat | three-quarter (45°), 3 m | 2 × 8 clean | | the new "square to the camera" gate for side shift; synthetic false alarms fell from 43% to 0 at 45° |
| 3 | Back squat | side, 3 m | 2 × 8 clean, 1 × 6 chest dropping, 1 × 6 heels lifting | | chest and heel rules at mild levels (heels caught only when severe) |
| 4 | Romanian deadlift | side, 3 m | 2 × 8 clean, 1 × 6 leaning back at the top | | new rdl_arch rule (leaning back) |
| 5 | Romanian deadlift and squat | side, 2.5 m, **iPhone with 3D body tracking (ARKit)** | 2 × 8 clean, 1 × 5 back rounding (light load, done gently with a coach watching) | | new lower-back rounding check works only on 3D tracking; threshold 15° past standing is a guess |
| 6 | Hip thrust | side, 2.5 m, bench height | 2 × 10 clean, 1 × 8 over-arching at the top, 1 × 8 feet too far | | hip thrust arch now caught (was never caught); feet-position rules |
| 7 | Overhead press | front, 3 m | 2 × 8 clean, 1 × 6 one arm short, 1 × 6 leaning to one side | | uneven press and side lean (safety) |
| 8 | Lateral raise | front, 3 m | 2 × 12 clean to shoulder height, 1 × 10 lifting too high | | shoulder angle now smoothed: clean false alarms went 7% → 0, mild "too high" recall 100% → 81% |
| 9 | Lunge | side and 45°, 3 m; **plus front (square on), 3 m** | 2 × 8 each leg, 1 × 6 short steps, 1 × 6 stopping at half depth; front: 2 × 8 clean, 1 × 6 front knee drifting in | | short-stride rule is weak on synthetic data (about 25%); new hip-height depth line (0.7 of standing) is synthetic only; front-knee cave (lu_valgus, line 0.10) is synthetic only |
| 10 | Push-up | side, floor level, 2 m | 2 × 10 clean, 1 × 8 hips sagging, 1 × 8 head dropping | | hips sagging is a safety rule |
| 11 | Curl, bent-over row | side, 3 m | 1 × 10 each clean, 1 × 8 swinging | | body sway and swing at mild levels |

Conditions to add once the list above is done (one clean set of squats and one of presses for each):

- Light: dim room (one lamp), bright window behind the person (backlit), outdoors in sun.
- Distance: 2 m (feet near the edge of the frame) and 5 m.
- Phone held at chest height instead of hip height.
- Busy background (other people walking past).

## Range tests (rehab) with a goniometer

The camera and phone-on-limb range tests have only been checked against synthetic true angles. For a real comparison,
a physio measures with a goniometer at the same moment the app records.

| Test | Who | Repeats | Notes |
|---|---|---|---|
| Knee bend, ankle bend (knee to wall), hip forward lift, shoulder forward raise | 5 people, both sides | 3 each | camera side-on and the phone-on-limb version |
| Hip turn-in (seated) | 5 people, both sides | 3 each | new test: camera front-on and phone on the shin |
| Upper-back turn (kneeling) | 5 people, both sides | 3 each | new test: camera on the floor in front of the head |

Record: the goniometer reading, the app's reading, camera angle, distance, clothing. Report mean difference and the
95% range per joint. Until this exists the app must not call any range number validated.

## What this cannot show

A handful of people filmed by QK can show that a rule is wrong. It cannot show that a rule is right for everyone.
That needs more people, independent labellers and (for rehab) a proper clinical comparison.
