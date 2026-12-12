# Movement checks: synthetic test results (2026-12-10)

Everything here comes from synthetic people: 3D stick figures (average 1.75 m, tall 1.92 m, short 1.56 m) posed
through each exercise, projected through a pinhole phone camera (portrait, 62° field of view), with landmark jitter,
visibility loss on the far side, and dropouts. They then go through the live coach's own code
(tools/lib/motion-run.mjs follows js/app.js formFrame step by step). **No real person, real camera or real phone was
involved.** These numbers show whether the logic does what it means to. They don't show how well it works on people.
The recording plan for real clips is docs/motion-training-plan.md.

Reproduce: `node tools/eval-motion.mjs` (about 90 s), or `--quick`. Before/after: `--compare docs/motion-eval/baseline.json`.
Full tables: docs/motion-eval/baseline.txt (app before this work) and docs/motion-eval/after.txt.

## Grid

- Views: front (0°), three-quarter (45°), side (±90°), as each exercise is filmed. Distance 2.6 m and 4.5 m.
- Bodies: three heights. Clean and noisy landmarks (jitter 0.8% of frame, visibility noise, 25% chance of a 5-frame
  dropout).
- Good sets: 5 reps with a pause at the bottom, a 2.5 s rest at the top and one slow rep. Partial reps: stopping at
  about half depth. Each fault at mild, moderate and severe.
- ARKit-shaped frames (iPhone 3D body tracking, js/arlive.js) on a smaller grid.

## Before → after, standard camera tracker

| Exercise | Sets counted exactly | Clean reps flagged |
|---|---|---|
| Squat | 98.2 → 98.2% | 12.4 → 2.9% |
| Romanian deadlift | 100 → 100% | 0 → 1.4% |
| Lunge | 85.7 → 100% | 0 → 0% |
| Overhead press | 96.4 → 96.4% | 2.9 → 0.7% |
| Curl | 100 → 95.2% | 0 → 0% |
| Lateral raise | 100 → 92.9% | 2.9 → 0% |
| Row | 100 → 100% | 0 → 0% |
| Push-up | 96.4 → 100% | 0 → 0% |
| Hip thrust | 100 → 100% | 0 → 0% |

Every exercise is now under the 5% target for clean reps flagged. The curl and raise counts vary by one rep in 1–2
sets between runs with different random seeds (a separate run gave 100% for curl); not traced to a single cause.

## What changed in the app, and why

| Change | Effect on synthetic sets |
|---|---|
| Side-shift checks (squat, press) only judged when the body is square to the camera (within 30°, from 3D world landmarks) | Squat clean reps flagged at 45°: 43% → 0. Sitting back looks like a sideways shift from three-quarter on. |
| Knee cave line 0.8 → 0.9 of ankle width; the personal line now lowers only for someone standing narrower than 0.75 | Severe knee cave caught 16% → 63%. Mild and moderate (about 5–10° in) still missed: a single camera can't separate them from normal knee travel. |
| Hip thrust: hip angle carries on past 180° when the hips go above the shoulder–knee line | Over-arching at the top caught 0% → 97–100% (moderate/severe). Before, the top of the rep was read before the arch. |
| Wrist-over-elbow line on the press 0.45 → 0.35 upper-arm lengths | Severe flare 0 → 19%. Still weak: the rep isn't counted when the forearm tilts far. |
| New: leaning back at the top of an RDL, side-on (rdl_arch). Feeds the pelvic-tilt weak link | 97–100% moderate/severe, 1.4% of clean RDL reps |
| New: lower back rounding at the bottom of a squat or RDL (sq_round, rdl_round). **3D tracking only** | ARKit: RDL 75 / 96 / 100%, squat 29 / 63 / 67% (mild/moderate/severe), 0% clean reps flagged. Not possible on the standard camera tracker: one 2D camera has no point on the lower back. |
| Map-me-first count drops by 4 frames on an unclear frame instead of restarting | Noisy side-on sets now lock on before the first rep (lunge counted exactly 86 → 100%) |
| Lunge depth also judged by hip height: hips still above 0.7 of their standing height at the bottom = not deep enough (works side-on and three-quarter on) | Half-depth lunges flagged 0 → 100%; clean lunge reps flagged 0% |
| Shoulder angle smoothed like the other angles | Lateral raise clean reps flagged 7.4 → 0%; mild "too high" caught 100 → 94% |

Some of the other gains in docs/motion-eval/after.txt come from fixing the test itself (who owns a rep for exercises
that start at the bottom, and a fault held through the top of the rep), not from the app.

## Still weak

- Mild faults on a single camera: knee cave, heels lifting, hips rising first, bar drifting, body sway, press flare.
- Knee cave, mild: about 17% on squats (see the knee-cave section below), 2% on lunges. Mild cave and ordinary knee
  travel overlap on one 2D camera.
- Lunge short stride: about 20–30% on the camera tracker.
- Lower-back rounding can't be seen without 3D tracking.

## Knee cave against the person's own feet (2026-12-11)

The knee-cave check (squat `sq_valgus`, new lunge `lu_valgus`, code in `js/kneecave.js`) no longer uses one fixed
knee-width line. From the standing frames it reads each shin's length and each foot's angle; at the bottom and early in
the drive up it works out where a knee following its own foot would be, and how far inside that the knee is, in shin
lengths. A rep is flagged past a fixed line (squat 0.14, lunge 0.10), or 0.08 past the person's own first two reps
(cave that starts part-way through a set). The old line (knees narrower than 0.9 of the ankles) stays for severe cave.
Squats are judged square on and three-quarter on (turned up to 60°); lunges only square on (up to 30°), because turned
45° the front knee's forward travel and its drift inwards land on the same line on screen. Side-on it says nothing.

Why not the hip–knee–ankle angle on screen (FPPA): on double-leg tasks it agreed poorly with 3D (ICC 0–0.57) while
knee-to-ankle width measures agreed well (ICC 0.94–0.96) (Ortiz et al. 2016, doi 10.2147/OAJSM.S100242). The 0.08 drop
is close to the 7.5–9° smallest change a 2D knee angle can tell apart from noise (Munro, Herrington & Carolan 2012,
doi 10.1123/jsr.21.1.7). On one leg FPPA holds up better (r = 0.79 with 3D; Herrington et al. 2017,
doi 10.1016/j.jelekin.2017.04.004), but on the synthetic lunges it mixed thigh foreshortening into the angle.

The synthetic people now differ: stance width, toes forward to 30° out, knees tracking 0.8–1.2 of the foot line,
and a small habitual push out. Full grid, `node tools/eval-kneecave.mjs` (docs/motion-eval/kneecave-before.txt and
kneecave-after.txt). **Synthetic people only. These numbers need QK's real front-view clips to confirm them.**

| Squat, % of caving reps caught | Before | After |
|---|---|---|
| Mild (about 3.5 cm in) | 3.9 | 16.5 |
| Moderate (about 6 cm) | 12.6 | 57.8 |
| Severe (about 9 cm) | 19.5 | 84.4 |
| Mild / moderate cave that starts at rep 3 | 3.3 / 3.8 | 50.7 / 85.5 |

| Squat, good reps flagged % | Before | After |
|---|---|---|
| Narrow, toes forward | 0 | 0.9 |
| Hip-width, toes forward | 0 | 0.4 |
| Shoulder-width, toes out 15° | 0 | 0 |
| Wide, toes out 30° | 0 | 0 |
| Side-on (good and severe cave) | 0 | 0 |

| Lunge (front knee, square on) | Before | After |
|---|---|---|
| Mild / moderate / severe caught | 0 / 0 / 0 | 2.3 / 16.2 / 59.8 |
| Mild / moderate cave that starts at rep 3 | 0 / 0 | 68 / 95.9 |
| Good reps flagged: narrow / hip-width / wide track | 0 / 0 / 0 | 2.2 / 0.8 / 0.6 |
| Three-quarter and side-on reps flagged | 0 | 0 |

The lines were set so every stance stays under 5% false alarms on the smaller quick grid too (worst: one rep in 20).
A lower squat line (0.11–0.12) caught more mild cave but flagged 7–15% of good reps in a wide, toes-out stance with the
phone close. Squat counting is unchanged (94.1%); the lunge "counted" figure moved because the views tested changed.

## Rehab range tests: angle error against the true angle (degrees)

Camera, mean absolute error. Columns: ideal set-up / camera 15° off / camera 30° off / noisy landmarks / 5 m away.

| Test | Ideal | 15° off | 30° off | Noisy | Far |
|---|---|---|---|---|---|
| Shoulder forward raise | 1.3 | 2.6 | 5.5 | 4.1 | 2.0 |
| Forward bend | 0.6 | 1.0 | 3.1 | 1.7 | 0.4 |
| Hip forward lift | 0.7 | 3.3 | 5.3 | 2.1 | 0.9 |
| Ankle bend (knee to wall) | 0.6 | 2.7 | 5.1 | 2.2 | 0.9 |
| Knee bend | 0.4 | 1.3 | 6.7 | 0.3 | 0.3 |
| Hip turn-in, seated (new) | 0.4 | 0.6 | 4.2 | 1.7 | 0.7 |
| Upper-back turn, kneeling (new) | 1.1 | 1.2 | 5.1 | 0.4 | 1.2 |

Phone on the limb (gravity sensor): under 0.5° when the phone sits the same way for every reading. Moving the phone
between readings is the main error: up to about 1.5° mean at ±10° for most tests. Knee straightening is the worst:
3.3° mean, 8.4° at the 95th percentile when the phone moves ±10° on the shin. The app's instructions to keep the phone
in one place matter more than any filter.

Rule of thumb from these figures: with the camera square on, about 1–3° from the true angle on synthetic bodies;
expect more on real people (clothing, soft tissue, landmark model error), which these tests can't measure. None of
these tests has been compared with a goniometer. Nothing here supports calling a measurement validated.

## Not verified

- Real phone cameras, real lighting, real clothes, real bodies.
- MediaPipe's own landmark error (the synthetic data adds noise, not the model's mistakes).
- ARKit spine-joint behaviour on a real device: the rounding check reads ARKit's spine joint, whose placement has not
  been checked against a real back.
