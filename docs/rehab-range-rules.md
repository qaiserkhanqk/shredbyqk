# Rehab: plans set to the measured range, and the new start flow

From QK's phone test on 10 Dec 2026 (items 1–7). Code: `js/rehab-range.js`, `js/rehab-flow.js`, the rehab section
of `js/app.js`, and two new camera tests in `js/rom.js`. Tests: `tests/rehab-range.test.mjs`, `tests/rehab-flow-ui.cjs`.

Every number and mapping marked **[J]** is a working judgement, not taken from a guideline. Each needs physio sign-off
before release. Measured angles are estimates from one camera or a phone; the app says "about" for every angle.

## 1. How a measurement sets the plan

The latest measurement for each test is used. One-sided tests use the injured side when it is known, else the lower
side. When both sides are measured, the tested side as a % of the other side can also set the level.
A test that has not been measured counts as **limited** (the "cautious plan") until it is measured.

| Test | Limited below | Partial below | Side-to-side rule | Typical (as shown) |
|---|---|---|---|---|
| Shoulder forward raise | 120° [J] | 150° [J] | – | 160–180° |
| Shoulder side raise | 90° [J] | 150° [J] | – | 160–180° |
| Forward bend (trunk from vertical, includes the hips) | 60° [J] | 80° [J] | – | about 90°+ |
| Backward bend | 10° [J] | 15° [J] | – | about 20–30° |
| Knee bend | 90° [J] | 120° [J] | – | about 130–140° |
| Knee-to-wall ankle bend | 25° [J] | – | limited under 80% of the other side [J] | about 35°+ |
| Hip forward lift (new) | 70° [J] | 90° [J] | partial under 85% [J] | about 90°+ standing |
| Hip backward reach (new) | 5° [J] | 10° [J] | – | about 10–20° |

## 2. What each level changes [J]

Swaps keep the original dose. If the replacement is already in the list, the item is left out instead.

- **Shoulder, limited:** overhead press, seated dumbbell press → serratus punch; lat pulldown, chin-up, pull-up → cable
  row; wall slide → table slide; prone Y-T-W → band pull-apart. **Partial:** the pressing and pulling swaps; wall slide
  "only as high as is comfortable"; Y-T-W "leave out the Y".
- **Shoulder side raise, limited:** as above, plus lateral raise → abduction isometric. **Partial:** presses swapped;
  lateral raise "to shoulder height or below".
- **Forward bend, limited:** RDL → hip hinge with dowel; back squat, goblet squat → sit to stand; wood chop → Pallof
  press; seated forward bend, cat-camel → pelvic tilt; notes on hip hinge, knee to chest, sit to stand and the row.
  **Partial:** RDL → hip hinge; squats "only as deep as stays comfortable"; cat-camel "small, comfortable range".
- **Backward bend, limited:** back extension → bird dog; notes on prone press-up, prone upper-back lift, cat-camel.
  **Partial:** back extension "stop short of a full arch".
- **Knee bend, limited:** squats → sit to stand; lunges, Bulgarian split squat → supported split squat; jump squat →
  calf raise; decline squat → Spanish squat; notes on leg press, wall sit, bike seat, step height. **Partial:** depth notes.
- **Ankle, limited:** hops and jumps → single-leg balance or calf raise; sprints → easy bike.
- **Hip forward lift, limited:** hanging knee raise → standing knee raise; graded kicking → band knee drive; deep squats
  → sit to stand or supported split squat. **Hip backward reach, limited:** sprints → easy bike; A-skip → band knee drive.

Re-testing updates the plan straight away. The measurement sheet says which exercises came back ("Back in your plan:
Romanian Deadlift.") and the programme log keeps it.

## 3. New camera tests for the pelvis and hip [J]

`hipFlexion` (standing knee raise) and `hipExtension` (standing leg swing back), side-on. Both measure the thigh against
the trunk line. They say on screen that pelvic tilt or arching adds to the number and that they **don't test the SI
joint itself**. Added to: pelvic girdle / SI joint pain, FAI / hip-related pain, hip flexor strain. Sciatica now has the
forward bend. The movement-check findings for these tests compare sides only (no population target).

Conditions still without any camera or phone test: thoracic (upper back), neck, neck-related headache, cervical
radiculopathy, whiplash, tennis elbow, golfer's elbow, carpal tunnel, thumb base OA, gluteal tendinopathy, groin pain,
patellar tendinopathy, ITB pain, hamstring strain, proximal hamstring tendinopathy, hallux (big toe). Several have
strength or self-report checks (grip, side plank, leg-lift difficulty) but no range test.

## 4. Warning signs at the start — physio sign-off needed

Before: any "yes" to a warning-sign question ended the flow. Now the same advice is shown (with 998 / 999 for an
emergency), then two buttons: "OK, I'll get checked first" and "I understand — continue with the tests and plan".
For emergency-level signs (for example loss of bladder or bowel control, numbness in the saddle area, rapidly worsening
leg weakness, chest pain) the continue button stays off until the person ticks "I understand this could be serious and
that I should get emergency help. I choose to continue for now."

Continuing stores `flagAck = { at, level, hits }` on the programme, writes it to the programme log, and shows a small
banner on the programme screen advising a doctor. The under-18 gate and the "needs a confirmed diagnosis" stop for
structural knee injuries are unchanged (they still stop). The weekly check-in and the session stop still pause the
programme as before.

**This is a change of safety behaviour. It needs physio (and regulatory) sign-off before release.**

## 5. Questions once

Start answers are kept per condition (and per area for the camera movement check) in `S.rehab.answers`. A later visit
goes straight to the tests and the plan, with "Update my answers". They are asked again when they are over 6 weeks old
[J], or when the last two check-ins of the latest programme for that condition include a flare-up (pain 2+ above the
limit), a "worse" weekly rating, or a pause. Repeating the safety check after flare-ups still asks everything.

## 6. Rotation checks that feed weak links (added 2026-12-10) [J]

Two range checks exist only to feed the everyday weak links (js/weaklinks.js collect, limits in
js/correctives-rules.js TEST_LIMITS). They do not set rehab plan levels.

| Check | Where | Flagged when | Typical (as shown) |
|---|---|---|---|
| Hip turn-in, seated (js/rom.js hipInternalRotation; phone-on-shin version js/limb.js) | front view, both sides | either side under 30° [J], or the sides more than 10° apart [J] | about 30–45° |
| Upper-back turn, kneeling (js/rom.js thoracicRotation) | camera on the floor in front of the head | either side under 40° [J], or the sides more than 10° apart [J] | about 45°+ |

Synthetic error figures for both are in docs/motion-accuracy.md. Neither has been compared with a goniometer on real
people.

## 7. Rehab shoulder raise (added 2026-12-11, retuned 2026-12-12) [J]

Code: `EXERCISES.rehabRaise`, `REHAB_RAISE` and `rehabRaiseLine` in `js/exercises.js`; library items `shoulderFlexRaise`
(forward raise, side-on), `shoulderAbdRaise` (side raise, facing the camera) and `shoulderScapRaise` (scaption raise,
facing; added 12 Dec) in `js/library.js`. Tests: `tests/rehabraise.test.mjs`. Tuning: `tools/rehab-eval/tune.mjs`.

**Why it exists.** The gym lateral and front raises cue "stop at shoulder height" above 110°. On public lab data
(UI-PRMD and IntelliRehabDS, `docs/rehab-form-vs-trained-2026-12-11.md`) that rule flagged nearly every correct
full-range rehab raise. The rehab raise is a separate exercise; the gym raise is unchanged.

**How the numbers were set (12 Dec 2026).** Chosen on 1,601 labelled lab reps. Each person was scored with numbers
chosen without them (leave-one-person-out), so the reported scores are not the numbers marking their own homework.
The first version (11 Dec, set from clinical reasoning: short below 90°, lean over 15°, elbow under 140°, body sway) was
replaced. Physio signed off the 11 Dec placements; **every number below changed after sign-off and needs the physio
again.**

| Check | Number | What the person hears |
|---|---|---|
| Counting a rep | starts once the arm is 30° [J] above where it rested; counted once back within 15° [J] of it | — |
| Forward raise short of range | top below 120° [J] | "Lift a little higher if it stays comfortable." (refinement, lowest priority) |
| Side raise short of range | top below 140° [J] | the same |
| Scaption raise short of range | top below 90° [J] | the same |
| Personal line | measured range less 15° [J], when lower than the raise's line | the same |
| Leaning forwards or back | trunk moves more than 10° [J] from the start of the rep, with the arm 20° [J] above rest | "Stand tall. Let the arm do the lifting, not your body." |
| Leaning to the side | trunk side-bend changes more than 10° [J] from the start of the rep, arm up | "Keep your body upright. Don't lean to the side to lift higher." |

Tried and dropped because they made the lab score worse: elbow bend (any line from 110° to 150°), hip sway (unreliable
seated and in wheelchairs), shrugging (ear-to-shoulder distance). The old absolute lean check (lean over 15°) flagged
seated people who lean all through the set; the new one looks only at change during the rep.

There is no "too high" check: the aim is the full range the person has, within mild discomfort.

**Trade-off for the physio.** The lab experts marked a partial lift as incorrect even when it was a patient's most. The
personal line (measured range less 15°) does the opposite on purpose: it stops a person with limited range being told
to go higher. Tested by standing in each person's best lift for their measured range, it lowered the lab score a little;
it is kept as the safety choice. ☐ Keep ☐ Remove

**Range levels [J]:** shoulder forward raise limited → forward rehab raise swapped for table slide; partial → "only as
high as is comfortable". Shoulder side raise limited → side and scaption rehab raises swapped for the abduction
isometric; partial → "only as high as is comfortable".
