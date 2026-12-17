# Rehab shoulder raises: where they sit in each programme (for physio review)

Prepared 11 December 2026 for QK to take to his physiotherapist. **Every placement, dose and rule below is [J]:
working judgement pending physio sign-off.** Please tick or amend each line. This sheet is not a diagnosis; the app
offers exercise programmes and the person's own clinician leads.

**Sign-off record.** Version `fe457a5` of this sheet (11 Dec 2026) was shown to QK's physiotherapist, who approved all
placements without amendment. **Signed off by QK's physio, reported by QK on 12 Dec 2026.** Still to add for the
medical-device file: the physio's name, registration number and the signed paper copy. Any line changed after
`fe457a5` is marked *(changed after sign-off)* and needs the physio again.

Generated from the app's programme data by `tools/rehab-shoulder-sheet.mjs`; the placements live in
`RAISE_PLACEMENT` in `js/rehab.js` and are checked by `tests/rehab-shoulder-placement.test.mjs`.

## How this works in every programme

- **The raises** *(changed after sign-off, 12 Dec 2026)*. *Shoulder Forward Raise (rehab)* (forward, side-on to the
  camera), *Shoulder Side Raise (rehab)* (out to the side, facing the camera) and, new, *Shoulder Scaption Raise (rehab)*
  (about a hand's width forward of the side, facing the camera; in the library, not placed in any programme). No "stop
  at shoulder height" rule. Retuned on 1,601 labelled lab reps, each person scored with numbers chosen without them:
  a rep counts once the arm is 30° above where it rested (small-range reps now count); short of range below 120°
  (forward), 140° (side) or 90° (scaption), or the person's measured range less 15° when lower; trunk leaning forwards,
  back or sideways more than 10° from the start of the rep is cued. The elbow-bend and body-sway checks were dropped
  (they made the lab score worse). Details and the score table: `docs/rehab-range-rules.md` section 7 and
  `docs/rehab-form-vs-trained-2026-12-11.md`. ☐ Agree ☐ Amend: ____________
- **Easier versions (fallbacks).** If the measured forward raise is *limited*, the forward raise is swapped for the
  table slide; if the side raise is limited, the side and scaption raises are swapped for the side-raise isometric hold. If either is
  *partial*, the raise stays with "only as high as is comfortable" added (`js/rehab-range.js`). ☐ Agree ☐ Amend: ____________
- **Entry and exit.** A person enters a phase by passing the previous phase's checks, after its minimum weeks. The checks
  are listed per phase below. ☐ Agree ☐ Amend: ____________
- **Progression.** Within a phase: add about 10% (a few repetitions, then a little load) every 1–2 weeks when there has
  been no flare lasting into the next day. ☐ Agree ☐ Amend: ____________
- **Regression.** Stepping back a phase is offered and is normal. Two flare-ups in a row prompt "ease off and get your
  plan reviewed". High irritability at the start gives one set fewer on each exercise and a pain limit one lower. ☐ Agree ☐ Amend: ____________
- **Pain monitoring** (adapted from the pain-monitoring model, Silbernagel et al., Am J Sports Med 2007;35:897–906):
  pain during the raises is acceptable up to the programme's pain limit if it has settled by the next morning and is no
  worse than before; over the limit, or lasting into the next day, means fewer repetitions, a lower height, or the
  easier version. ☐ Agree ☐ Amend: ____________
- **Stop and get checked** (from the NHS shoulder pain page, reviewed 22 May 2023): the arm suddenly becomes weak or
  can't be lifted; pins and needles or numbness in the arm that does not go away; the shoulder changes shape or becomes
  badly swollen. Plus each programme's safety questions (chest pain with arm pain is an emergency; after a fall, an arm
  that can't be lifted or looks out of place is urgent; numbness on the outer upper arm or weak lifting over 40 after a
  dislocation is urgent; the polymyalgia pattern needs a doctor within 2 weeks). ☐ Agree ☐ Amend: ____________


---

## Frozen shoulder

Pain limit: 3/10.

### Phase 1: Painful stage: protect and keep moving (at least 2 weeks)

Keep the movement you have without flaring it.

- Exercises: Pendulum Swings 2 min, 3× daily; Table Slide 2×10; External Rotation Isometric 5×20 s; Brisk Walk daily
- Checks to move on: pain 3/10 or less on recent check-ins; own-goal score (PSFS) 4/10 or more

### Phase 2: Stiff stage: regain movement (at least 4 weeks)

Stretch firmly but not into sharp pain.

- Exercises: Wall Slide 3×10; Cross-body Stretch 3×30 s; Towel Stretch Behind Back 3×30 s; Band External Rotation 3×12; Shoulder Forward Raise (rehab) 2×10, as high as is comfortable
- Checks to move on: pain 3/10 or less on recent check-ins; Forward raise 140°+; own-goal score (PSFS) 6/10 or more
- **Placed here: Shoulder Forward Raise (rehab), 2×10, as high as is comfortable [J].** Stiff stage: active range within tolerance once pain settles. Source: BESS/BOA patient care pathway: frozen shoulder (Rangan et al., Shoulder Elbow 2015;7:299–307); NHS frozen shoulder page (reviewed 24 Jun 2024). ☐ Agree ☐ Amend: ____________

### Phase 3: Thawing: strength and full use (at least 4 weeks)

Rebuild strength through the new range.

- Exercises: Lateral Raise 3×12 light; Seated Dumbbell Press 3×10 light; Seated Cable Row 3×12; Band External Rotation 3×15; Shoulder Side Raise (rehab) 3×10, as high as is comfortable
- Checks to move on: pain 2/10 or less on recent check-ins; Side raise within 10% of your other arm; own-goal score (PSFS) 8/10 or more
- **Placed here: Shoulder Side Raise (rehab), 3×10, as high as is comfortable [J].** Thawing: strength through the range that has returned. Source: BESS/BOA frozen shoulder pathway (2015); UK FROST (Rangan et al., Lancet 2020). ☐ Agree ☐ Amend: ____________

Physio comments: ______________________________________________

---

## Shoulder pain lifting the arm (rotator cuff)

Pain limit: 4/10.

### Phase 1: Settle and activate (at least 2 weeks)

Load the tendons gently with holds.

- Exercises: External Rotation Isometric 5×30 s; Abduction Isometric 5×30 s; Pendulum Swings 1–2 min; Brisk Walk daily
- Checks to move on: pain 4/10 or less on recent check-ins; own-goal score (PSFS) 5/10 or more

### Phase 2: Strengthen (at least 5 weeks)

Progressive rotator cuff and shoulder blade strength.

- Exercises: Band External Rotation 3×15; Lateral Raise 3×12 light; Seated Cable Row 3×12; Wall Slide 3×10; Incline Push-up 3×10; Shoulder Forward Raise (rehab) 3×10 slow, as high as is comfortable
- Checks to move on: pain 3/10 or less on recent check-ins; Shoulder strength 80%+ of your other arm (straight-arm hold, or a clinician's dynamometer); Forward raise 160°+ (phone on arm); own-goal score (PSFS) 7/10 or more
- **Placed here: Shoulder Forward Raise (rehab), 3×10 slow, as high as is comfortable [J].** Progressive loading dosed to pain; the forward raise usually avoids the painful arc of the side raise. Source: BESS/BOA patient care pathway: subacromial shoulder pain (Kulkarni et al., Shoulder Elbow 2015;7:135–143); JOSPT rotator cuff guideline 2025 (from summaries); GRASP (Hopewell et al., Lancet 2021). ☐ Agree ☐ Amend: ____________

### Phase 3: Overhead and full load (at least 5 weeks)

Return to pressing, throwing and sport.

- Exercises: Seated Dumbbell Press 3×10; Face Pull 3×15; Push-up 3×12; Lat Pulldown 3×10; Shoulder Side Raise (rehab) 3×10 slow, full range
- Checks to move on: pain 2/10 or less on recent check-ins; Shoulder strength 90%+ of your other arm (straight-arm hold, or a clinician's dynamometer); Side raise within 10% of your other arm (phone on arm); own-goal score (PSFS) 9/10 or more
- **Placed here: Shoulder Side Raise (rehab), 3×10 slow, full range [J].** Side raise through the full range last, once the forward raise and strength checks are passed. Source: BESS/BOA subacromial pathway (2015); JOSPT 2025 (from summaries). ☐ Agree ☐ Amend: ____________

Physio comments: ______________________________________________

---

## AC joint sprain (top of the shoulder)

Pain limit: 3/10. A clinician confirms what this is before starting.

### Phase 1: Protect (at least 1 weeks)

Sling for comfort only; keep the elbow, wrist and hand moving.

- Exercises: Pendulum Swings 1–2 min, 3× daily; Table Slide 2×10; External Rotation Isometric 5×20 s; Shoulder Blade Setting 3×10
- Checks to move on: pain 3/10 or less on recent check-ins

### Phase 2: Range and strength (at least 3 weeks)

Full range, then cuff and shoulder-blade strength.

- Exercises: Wall Slide 3×10; Band External Rotation 3×15; Serratus Punch 3×12; Seated Cable Row 3×12; Lateral Raise 3×12 light; Shoulder Forward Raise (rehab) 2×10, stop below the top if the top of the shoulder hurts
- Checks to move on: pain 2/10 or less on recent check-ins; Forward raise within 10% of your other arm (phone on arm)
- **Placed here: Shoulder Forward Raise (rehab), 2×10, stop below the top if the top of the shoulder hurts [J].** Regain forward range; the top of the range loads the AC joint, so it is approached gradually. Source: Cote et al., Clin Sports Med 2010;29:213–228 (rehabilitation of AC joint separations). ☐ Agree ☐ Amend: ____________

### Phase 3: Pressing and contact (at least 4 weeks)

Horizontal and overhead pressing last: they load this joint most.

- Exercises: Incline Push-up 3×10; Seated Dumbbell Press 3×10; Push-up 3×12; Barbell Bench Press 3×8, build up; Cross-body Stretch 3×20 s as a check: it should be pain-free; Shoulder Side Raise (rehab) 3×10
- Checks to move on: pain 1/10 or less on recent check-ins; Side-lift strength 90%+ of your other arm, measured by a clinician with a dynamometer; own-goal score (PSFS) 9/10 or more
- **Placed here: Shoulder Side Raise (rehab), 3×10 [J].** Full side range with pressing, the positions that load the joint most. Source: Cote et al. 2010. ☐ Agree ☐ Amend: ____________

Physio comments: ______________________________________________

---

## Shoulder instability or after a dislocation

Pain limit: 3/10. A clinician confirms what this is before starting.

### Phase 1: Protect and control (at least 2 weeks)

Avoid the arm out to the side and turned back (the "throwing" position).

- Exercises: External Rotation Isometric 5×20 s; Abduction Isometric 5×20 s; Internal Rotation Isometric 5×20 s; Shoulder Blade Setting 3×10; Pendulum Swings 1–2 min
- Checks to move on: pain 3/10 or less on recent check-ins

### Phase 2: Strength in safe positions (at least 4 weeks)

Cuff and shoulder-blade strength with the arm by your side, then in front.

- Exercises: Band External Rotation 3×15; Band Internal Rotation 3×15; Serratus Punch 3×12; Seated Cable Row 3×12; Prone Y-T-W Raise 3×10; Shoulder Forward Raise (rehab) 3×10, arm in front, thumb up
- Checks to move on: pain 2/10 or less on recent check-ins; Outward-rotation strength 80%+ of your other arm, measured by a clinician with a dynamometer; No feeling of the shoulder slipping in daily life for 2 weeks
- **Placed here: Shoulder Forward Raise (rehab), 3×10, arm in front, thumb up [J].** Strength with the arm in front, a safe position; arm out to the side and turned back is avoided. Source: BESS/BOA patient care pathway: traumatic anterior shoulder instability (Brownson et al., Shoulder Elbow 2015;7:214–226); BESS/BOA atraumatic instability (Noorani et al., Shoulder Elbow 2019;11:60–70). ☐ Agree ☐ Amend: ____________

### Phase 3: End-range and sport (at least 6 weeks)

Strength in overhead and throwing positions; fast catching and throwing last.

- Exercises: Band External Rotation at 90° 3×12 at 90° out to the side; Seated Dumbbell Press 3×10; Push-up 3×12; Ball Wall Taps 3×20 s; Shoulder Side Raise (rehab) 3×10 slow; stop if the shoulder feels it could slip
- Checks to move on: pain 1/10 or less on recent check-ins; Outward-rotation strength 90%+ of your other arm, measured by a clinician with a dynamometer; Clinician cleared end-range positions and contact
- **Placed here: Shoulder Side Raise (rehab), 3×10 slow; stop if the shoulder feels it could slip [J].** Side raise only in the end-range phase, after strength and apprehension checks. Source: Brownson et al. 2015; Noorani et al. 2019. ☐ Agree ☐ Amend: ____________

Kept out on purpose: no side raise before the end-range phase (arm out to the side and turned back is the position that dislocates). ☐ Agree ☐ Amend

Physio comments: ______________________________________________

---

## After rotator cuff repair

Pain limit: 4/10. Surgeon-led: a clinician starts each phase in clinician mode.

### Phase 1: Protected (passive only) (at least 0 weeks)

Sling as told; passive movement only if your surgeon allows it.

- Exercises: Pendulum Swings only as prescribed; Elbow, Wrist and Hand Movement 3×10
- Checks to move on: Clinician started active movement

### Phase 2: Active movement (at least 0 weeks)

Moving the arm under its own power, with no added resistance.

- Exercises: Table Slide 2×10; Wall Slide 2×10; Shoulder Blade Setting 3×10; External Rotation Isometric 5×10 s gentle; Shoulder Forward Raise (rehab) 2×10, no weight, only as high as your surgeon allows
- Checks to move on: pain 3/10 or less on recent check-ins; Clinician started resistance work
- **Placed here: Shoulder Forward Raise (rehab), 2×10, no weight, only as high as your surgeon allows [J].** Active movement after the protected phase; the clinician starts this phase. Source: ASSET consensus on rehabilitation after rotator cuff repair (Thigpen et al., J Shoulder Elbow Surg 2016;25:521–535): active range after protected passive range, strengthening from about week 12. ☐ Agree ☐ Amend: ____________

### Phase 3: Strength (at least 8 weeks)

Light, progressive cuff and shoulder-blade strength.

- Exercises: Band External Rotation 3×15; Band Internal Rotation 3×15; Lateral Raise 3×12 light; Seated Cable Row 3×12; Shoulder Side Raise (rehab) 2×10, no weight, then light
- Checks to move on: pain 3/10 or less on recent check-ins; Forward raise 85%+ of your other arm (phone on arm)
- **Placed here: Shoulder Side Raise (rehab), 2×10, no weight, then light [J].** Side raise once resistance work has been started by the clinician. Source: Thigpen et al. 2016. ☐ Agree ☐ Amend: ____________

### Phase 4: Full function (at least 8 weeks)

Strength for overhead and daily use.

- Exercises: Seated Dumbbell Press 3×10; Face Pull 3×15; Incline Push-up 3×10
- Checks to move on: pain 2/10 or less on recent check-ins; Outward-rotation strength 85%+ of your other arm, measured by a clinician with a dynamometer; own-goal score (PSFS) 8/10 or more

Kept out on purpose: no raise in the protected phase; doses are unweighted until the clinician starts resistance. Surgeon's restrictions override this sheet. ☐ Agree ☐ Amend

Physio comments: ______________________________________________

---

## Shoulder pain (movement check)

Pain limit: 3/10.

### Phase 1: Settle and keep moving (at least 2 weeks)

Keep the movement you have without flaring it.

- Exercises: Pendulum Swings 1–2 min; External Rotation Isometric 5×30 s; Table Slide 2×10; Brisk Walk daily
- Checks to move on: pain 3/10 or less on recent check-ins; own-goal score (PSFS) 5/10 or more

### Phase 2: Strength (at least 3 weeks)

Rotator cuff and shoulder blade strength.

- Exercises: Band External Rotation 3×15; Wall Slide 3×10; Seated Cable Row 3×12; Lateral Raise 3×12 light; Shoulder Forward Raise (rehab) 3×10, as high as is comfortable
- Checks to move on: pain 3/10 or less on recent check-ins; own-goal score (PSFS) 7/10 or more
- **Placed here: Shoulder Forward Raise (rehab), 3×10, as high as is comfortable [J].** General shoulder pain: active range and strength, dosed to pain. Source: BESS/BOA subacromial pathway (2015); NHS shoulder pain page (reviewed 22 May 2023): keep the shoulder moving, exercises for 6 to 8 weeks. ☐ Agree ☐ Amend: ____________

### Phase 3: Overhead and full use (at least 3 weeks)

Pressing and full use of the arm.

- Exercises: Seated Dumbbell Press 3×10; Face Pull 3×15; Push-up 3×10; Shoulder Side Raise (rehab) 3×10
- Checks to move on: pain 2/10 or less on recent check-ins; own-goal score (PSFS) 9/10 or more
- **Placed here: Shoulder Side Raise (rehab), 3×10 [J].** Full side range with overhead use. Source: BESS/BOA subacromial pathway (2015). ☐ Agree ☐ Amend: ____________

Physio comments: ______________________________________________

---

## Rheumatoid arthritis: hands and whole-body exercise

Pain limit: 4/10. A clinician confirms what this is before starting.

### Phase 1: Gentle start (at least 2 weeks)

Keep the hands and wrists moving; light whole-body strength; short walks.

- Exercises: Tendon Glides 2×5; Wrist Movement 2×10 each way; Grip Squeeze 2×10, soft ball; Thumb to Fingertips 2×10; Sit to Stand 2×8; Wall Push-up 2×8; Brisk Walk 10–20 min, most days
- Checks to move on: pain 4/10 or less on recent check-ins; own-goal score (PSFS) 5/10 or more

### Phase 2: Build strength (at least 4 weeks)

Hand strength with a band or putty; whole-body strength twice a week; brisk walking.

- Exercises: Grip Squeeze 3×10; Reverse Wrist Curl 2×10, very light; Band Thumb Open 2×10; Sit to Stand 3×10; Band Row 3×10; Step-up 2×10; Brisk Walk 20–30 min brisk, most days; Shoulder Forward Raise (rehab) 2×10, no weight, as high as is comfortable
- Checks to move on: pain 4/10 or less on recent check-ins; own-goal score (PSFS) 7/10 or more
- **Placed here: Shoulder Forward Raise (rehab), 2×10, no weight, as high as is comfortable [J].** Keeps shoulder range as part of flexibility work; swapped out on a flare day. Source: EULAR 2018 recommendations for physical activity in inflammatory arthritis and osteoarthritis (Rausch Osthoff et al., Ann Rheum Dis 2018;77:1251–1260). ☐ Agree ☐ Amend: ____________

### Phase 3: Keep it going (at least 4 weeks)

Long-term routine: strength twice a week, activity on most days.

- Exercises: Grip Squeeze 3×12; Band Thumb Open 3×10; Goblet Squat 3×10, light; One-arm Dumbbell Row 3×10, light; Standing Calf Raise 3×12; Brisk Walk build towards 150 min a week; Shoulder Forward Raise (rehab) 2×10, no weight, as high as is comfortable
- Checks to move on: pain 4/10 or less on recent check-ins; own-goal score (PSFS) 8/10 or more
- **Placed here: Shoulder Forward Raise (rehab), 2×10, no weight, as high as is comfortable [J].** Long-term routine keeps the shoulder range. Source: EULAR 2018. ☐ Agree ☐ Amend: ____________

Not placed: Shoulder Side Raise (rehab). ☐ Agree ☐ Amend: ____________

On a flare day the app swaps to the gentle flare version, which has no raise. ☐ Agree ☐ Amend

Physio comments: ______________________________________________

---

## Not covered here

Front-of-shoulder pain (biceps tendon) has no rehab raise: its programme is about elbow-bending load. The other
programmes that use wall slides (upper back, neck, axial spondyloarthritis) were left unchanged. ☐ Agree ☐ Amend

Sign-off: physiotherapist name ____________ registration ____________ date ____________
