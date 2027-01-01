# Weak links: noticed pattern → corrective exercises

Code: `js/weaklinks.js` (engine), `js/correctives-rules.js` (this table), `js/weaklinks-ui.js` (cards),
`js/coach-correctives.js` (coach dashboard). Tests: `tests/weaklinks.test.mjs`, `tests/weaklinks-ui.cjs`.

**Every rule and threshold below is [J] needs QK sign-off.** They are coaching judgement, not measured
evidence. General population only; the sport-specific table is separate (perflab). When a coach-approved Performance
Lab programme covers the same fault, the weak link here stands down until that programme's retest (+14 days) [J]
(docs/perflab-rules.md, "Same fault, one set of drills").

## How a pattern becomes a weak link

| Step | Rule | [J] |
|---|---|---|
| A set "shows" a pattern | the camera cue fired on **≥ 2 reps and ≥ 30 %** of the set (one noisy rep never counts) | [J] needs QK sign-off |
| Faults that last through a rep (hips sagging, hips high) | counted **once per rep** they are seen in, so they can reach the 2 reps / 30 % line (before 14 Dec 2026 they counted once per unbroken spell, so a push-up set with sagging hips never "showed" it) | [J] needs QK sign-off |
| Confirmed from training | **≥ 2 such sets** (any sessions) within **28 days** | [J] needs QK sign-off |
| Confirmed from an assessment | **once** from a deliberate test (knee check, single-leg jump, ankle/shoulder range, body map, or `recordFinding`) | [J] needs QK sign-off |
| Added when | from the **next** session (sets found during today's workout don't change today's plan) | [J] needs QK sign-off |
| Cap | at most **3** correctives in one session, highest priority first; no exercise already in the session is added again | [J] needs QK sign-off |
| Fixed session time | each corrective takes **one set** off a non-main accessory that has more than 2 sets; main lifts untouched | [J] needs QK sign-off |
| Stands down | pain in the rule's area; rehab of that area running (rehab owns it); rehab paused by a warning sign; exercise hurts, needs missing kit, is avoided or is high-impact for this person → next exercise in the list | [J] needs QK sign-off |
| Re-check | after **3–4 weeks** (per rule). Clean repeat test, or **2 clean sets** of the movement → removed and the person is told. Seen again → kept, next re-check in another 3–4 weeks | [J] needs QK sign-off |
| Undo / Not now | Undo: out, not re-added for **8 weeks** or until new evidence after that. Not now: **2 weeks** | [J] needs QK sign-off |
| Coach | the addition still happens; the coach sees it in the dashboard and can remove it or change sets/reps | [J] needs QK sign-off |

## Rules

| Pattern (what the person reads) | Priority | Seen from | Added (sets × reps, place) | Days/wk | Re-check | Stands down for pain in | [J] |
|---|---|---|---|---|---|---|---|
| Knees moving inwards | 1 | squat cue `sq_valgus`; knee check > 10° | Banded Lateral Walk 2×12/side warm-up; Side-lying Hip Abduction 2×12/side warm-up; Step-down 2×8/side end; Single-leg Glute Bridge 2×10/side end | 3 | 3 wk | knee, hip | [J] needs QK sign-off |
| Lower back arching or trunk tipping forward (QK's split-squat case) | 2 | split-squat/lunge `lu_torso`; hip thrust `ht_arch`; press `pr_lean`; plank `pl_sag`; push-up `pu_sag` | Dead Bug 2×8/side warm-up; Bird Dog 2×8/side warm-up; Kneeling Hip Flexor 2×30s/side warm-up; Plank 2×30s end | 3 | 3 wk | back | [J] needs QK sign-off |
| Hips lifting high instead of one straight line (push-up, plank). Added 14 Dec 2026 after QK's phone session. The notice adds: "Hips lifting high often goes with the trunk (core) or shoulders tiring" (never a diagnosis) | 3 | push-up `pu_pike`; plank `pl_pike` | Dead Bug 2×8/side warm-up; Bird Dog 2×8/side warm-up; Plank 2×20-30s end; Incline Push-up 2×8 end | 3 | 3 wk | back | [J] needs QK sign-off |
| Lower back rounding at the bottom of a squat or in a hinge (butt wink) | 2 | squat `sq_round`; Romanian deadlift `rdl_round` (iPhone 3D tracking only) | Hip Hinge with Dowel 2×8 warm-up; Knee-to-Wall Ankle Mobility 2×10/side warm-up; Dead Bug 2×8/side warm-up; Goblet Squat 2×8 end, only as deep as the back stays still | 3 | 3 wk | back | [J] needs QK sign-off |
| One side doing more of the work | 2 | `sq_shift`, `pr_even`, `vp_even`; knee check L/R gap > 5° | Dumbbell Split Squat 2×8/side end; Single-leg RDL 2×8/side end; Step-down 2×8/side end ("weaker side first") | 2 | 4 wk | – | [J] needs QK sign-off |
| Gap between left and right single-leg jump | 2 | Combine single-leg hop gap > 15 % | Single-leg Balance 2×30s/side warm-up; Step-down 2×8/side end; Single-leg Glute Bridge 2×10/side end | 2 | 4 wk | knee | [J] needs QK sign-off |
| Heels lifting / ankles not bending much | 3 | `sq_heels`; ankle test < 25° or < 80 % of the other side; body map tight ankles | Knee-to-wall Ankle Bend 2×10/side warm-up; Calf Stretch 2×30s/side warm-up; Calf Stretch Hands Against Wall 2×30s/side warm-up | 3 | 3 wk | – | [J] needs QK sign-off |
| Chest dropping forward | 3 | `sq_chest`, `sq_hips_first` | Thoracic Extension on Roller 2×8 warm-up; Goblet Squat 2×8 end; Plank 2×30s end | 2 | 3 wk | back | [J] needs QK sign-off |
| Arms not reaching fully overhead | 3 | shoulder test < 150°; body map reach < 160° | Wall Slide 2×10 warm-up; Thoracic Extension on Roller 2×8 warm-up; Serratus Punch 2×12 warm-up | 3 | 4 wk | shoulder | [J] needs QK sign-off |
| Upper back not turning much | 4 | `recordFinding` only (no test in the app yet) | Open Book Rotation 2×8/side warm-up; Thoracic Extension on Roller 2×8 warm-up | 3 | 4 wk | back | [J] needs QK sign-off |
| Hips not turning in much | 4 | `recordFinding` only (no test in the app yet) | Hip Circles (prone) 2×8/side warm-up; Standing Hip Circles 2×8/side warm-up | 3 | 4 wk | hip | [J] needs QK sign-off |

## Findings from a whole check (30 Dec 2026)
QK, 30 Dec 2026, on posture, walking and landing findings going into the plan: "Yes, add them". One rule per check, so one
notice and one Undo however many findings a photo or film has. Every line is [J] and **NOT YET CHECKED by a physio**.

| Check | What counts | Findings → exercises (first that suits the person) | Dose | Re-check |
|---|---|---|---|---|
| Landing test | a clear film with 2+ landings in the last 28 days; knee in > 10° or sides > 5° apart | knee in → Banded Lateral Walk, Side-lying Hip Abduction, Step-down; side gap → Single-leg Balance, Step-down. No jumping drill is ever added by itself | 2 a session, 2 days a week | 4 wk |
| Walking film (**off since 1 Jan 2027**, QK: results only; `WALK_ADDS` in js/weaklinks.js) | last 28 days; clear enough for joint angles. Uneven steps also needs a film fast enough to time steps | hip drop, knee drifting in, narrow steps, leg not travelling behind, uneven steps, stiff knee, leaning forward | 2 a session, 3 days a week | 4 wk |
| Posture photo | newest photo of each view, last 28 days | the exercises the posture check already shows for each finding | 2 a session, 3 days a week | 4 wk |

- One exercise from each finding first. Each finding stands down on its own for a sore area or a running rehab plan.
- **A photo that asks for a physio adds nothing**, and takes out what an earlier photo added.
- Front and side answer only for themselves: a clean front photo never clears something seen from the side. A clean posture
  photo or walk never clears a fault seen in a lift.
- No plan chosen: nothing is announced; the check's page still shows its advice.
- The daily posture routine leaves out what is already in the workouts, and now follows the same limits (sore areas,
  pregnancy, equipment, a paused rehab plan).
- A film clears only what it could judge: a 30-frame film never clears uneven steps, and a film of one leg never clears a leg finding.
- A notice names only exercises the workouts have room for (3 a session, all rules together). A coach's removal holds for every check.
- Where the coach's Performance Lab programme covers a pattern (knees moving in, one side), the same finding here stands down.
- Still advice only: slow walking pace (the pace chosen for the film), and bowling (technique).

Notes for QK:
- There is no dedicated pelvic-tilt camera rule. The split-squat cue `lu_torso` (lower back arching /
  trunk tipping) is the closest signal, so the card says "your lower back arching or your trunk tipping
  forward", never "anterior pelvic tilt". [J] needs QK sign-off
- Hip turn-in and upper-back rotation have no test in the app; they work once another feature calls
  `recordFinding(S, { kind: 'hipIR' | 'thoracicRot', test })`.

## Wording
"We noticed …", "pattern", "not a diagnosis". Never "causes", "diagnoses", "treats", "fixes".
Example card: *We noticed your lower back arching or your trunk tipping forward in your Bulgarian Split
Squat sets, so we've added Dead Bug and Bird Dog to your warm-up, 3 days a week.* Buttons: Undo, Not now.
