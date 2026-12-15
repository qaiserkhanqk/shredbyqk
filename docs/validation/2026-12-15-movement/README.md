# Movement brief — report for Qaiser (15 Dec 2026, Dubai)

Branch `claude/movement-brief-39ef33`, from `claude/qk-health-update` at b5c889b7. Not pushed, not deployed, not
installed on any phone. Offline cache bumped to `shred-qk-v258`.

**The honest headline.** This session built the *rules underneath* the three products, the part that decides what may be
measured, what may change and who must approve it, and tested it with made-up data: 1,585 new checks, all passing. It did
**not** build the new screens (anatomical skeleton viewer, replay player, MacBook console), and nothing was tried on a
phone, a second phone, a GPU server or against a goniometer or motion capture. Every new screen switch ships **off**.

Files in this folder: `PROGRESS.md` (resume point) · `requirement-ledger.md` (every brief item and its status) ·
`traceability.md` (Q01–X02 → tests) · `clinical-rule-register.md` (579 rehab rules) · `exercise-matrix.md` (720
exercises) · `validation-templates.md` (blank sheets) · `baseline-unit.md` (test run) · `results.json`.

---

## 1. Workout with Qaiser Khan (one phone)

- **What the client sees today:** the same as before, with one change: the set summary no longer shows "Reps left in the
  tank" guessed from how much the reps slowed. Your brief says that guess is research-only, so it is switched off
  (`MOVEMENT_FLAGS.videoRir`). Turn it back on in one line if you disagree.
- **Ready but switched off:** the rest-timer line ("10 reps completed. I could check 8. Your last two were shallower.
  Watch the replay or continue."), one-cue-at-a-time coaching that remembers cues that helped and drops ones that don't,
  and between-set suggestions.
- **What can change on its own:** only a longer rest (up to 2 extra minutes), and it can be undone.
- **What needs the person's OK:** any load or rep change (Accept / Keep original / Edit), shown with the reasons. Keep is
  the default. Nothing changes during a set; a late answer from the server is ignored.
- **What the coach sees:** each change is recorded with its evidence, old and new values, who decided and how to undo
  it. A blocked camera's evidence is dropped; a watch alone never changes a set; pain goes to the existing pain check.
- **Offline:** all of this runs on the phone; no server needed.
- **Demonstrated:** with made-up data only (Q01, Q02, Q04, Q05, Q06).
- **Still blocked / not built:** the skeleton viewer and replay screens; an editable movement profile; equipment-occlusion
  checks on a real bench or machine; speed and battery numbers on your iPhone.

## 2. Home Injury Rehabilitation (one phone)

- **What the client sees:** unchanged. I checked the one-question safety check on repeat visits in the browser test and
  it works ("Anything new since…?", then straight to the plan).
- **New guard (off):** a range that went up while symptoms got worse never moves the programme on; an active restriction
  stays; a rule nobody has signed off can never move someone on by itself; 115° then 118° gets no "improved" label
  because no margin has been agreed (only the physio-approved phone-sensor margins of 5° and 4° are used); front and side
  recordings on the same phone stay separate; a stop, skip or shaky sensor reading stores nothing, never a zero.
- **Offline:** the last approved routine stays available; restrictions still apply offline; no second phone or helper.
- **Clinical rule register:** 579 rules found in the code. **None is marked as signed off by a physio**, so under the
  new guard none could move a patient on by itself. That is the main job for your physio.
- **Demonstrated:** with made-up data only (R01–R05). Nothing measured against a goniometer.

## 3. Performance Lab (two phones, MacBook review, athlete)

- **Built (off):** one assessment number from coach to athlete; an expiring pairing code; a check that both cameras were
  really ready (one camera recorded is never called two); timing checks that catch unequal frame rates, unknown or
  drifting offsets, swapped views, dropped frames and bad calibration, and withhold only the affected numbers; true
  frame-rate reporting (a 30 fps clip doubled to 60 is reported as 30, so no false 240 Hz claims); a queue for 25
  athletes where results attach by assessment number only, never by file name; consent withdrawal cancels and blocks
  replay; deletion after analysis stays the default.
- **Coach approval:** partial approval, report-only (never changes the programme), double taps apply once, a plan that
  changed since the review re-opens the comparison, a failed notification never duplicates a plan.
- **Athlete sees:** "Your coach is reviewing your assessment." until approval; then plain words only, no degrees, no
  coach notes, nobody else's results.
- **Sport and role:** every sport and role in the app is covered by tests. The role decides what to test; only a
  measured gap of 10% or more (our judgement) can make something a "Develop" priority; missing data means "Monitor"; no
  automatic extra core work. Wrestling, BJJ, taekwondo and Muay Thai are listed but inactive until reviewed.
- **Inspect turn:** approach, plant, deepest knee bend, redirection, push-off and exit, each with its original time and
  side, marked "ambiguous" when the feet were not seen, and correctable by the coach.
- **Blocked:** the server does not yet accept two videos together, no GPU timing or cost was measured, and the MacBook
  console screens are not built. The pairing code needs a real server signature before use.

---

## What I changed in existing code

1. `js/gait.js`: a heel strike on a frame where that leg was not really seen is now ignored. Before, a far leg hidden at
   exactly its foot contacts (but well seen otherwise) still got compared left vs right. The test failed before the fix
   and passes after; the 0.6 threshold was not lowered. All existing gait tests still pass.
2. `js/app.js`: the "Reps left in the tank" row is behind a switch (off); the rest-timer line is wired behind a switch (off).
3. `sw.js`: nine new files listed for offline use, cache v258. `package.json`: seven new test files in the unit run.

## Switches and rollback

All in `js/move-contract.js` `MOVEMENT_FLAGS`: `setReview`, `cueCoach`, `planLedger`, `anatomyViewer`, `rehabGuard`,
`sportPriority`, `pairCapture`, `videoRir`, all `false`. Everyday features can be switched on without the Lab or rehab
ones. No database migration and no saved-data format change, so rolling back is reverting the commit.

## Try it yourself (on your Mac, nothing to install on the phone)

Each line below runs one group of checks and should end with "checks passed":

- Gym set: `NODE_PATH=/Users/qaiserkhan/shredbyqk-device/node_modules node tests/set-coach.test.mjs`
- Home rehab: `NODE_PATH=/Users/qaiserkhan/shredbyqk-device/node_modules node tests/rehab-guard.test.mjs`
- Two-phone assessment to athlete: `NODE_PATH=/Users/qaiserkhan/shredbyqk-device/node_modules node tests/perflab-pairing.test.mjs`

## Hands-on walkthrough for your devices (once the switches are turned on in a build)

**One gym set.** Back squat, phone side-on at hip height, whole body in view. Do 2 setup steps (they must not count),
then 8 reps, making the last 2 shallower on purpose. Expect: 8 reps, a line saying how many were checked and that the
last two were shallower. Then do a set of 6 when 8 were planned and answer "0 left": expect a longer rest applied and a
lighter load *offered*, with Keep as the default. Walk a friend through the frame mid-set: no extra reps.

**One home rehab session.** Knee programme, phone propped, airplane mode on. Expect the routine to open. Deny the motion
sensor: expect the camera or a reviewed alternative, never a request for a second phone. Report worse pain with a
better knee bend: the programme must stay where it is.

**One two-phone assessment.** Not possible end to end yet: the server and MacBook screens are missing. What can be tried
now is the existing two-phone recording in Lab; note both phones' models and the frame rate each reports.

## Things only you (or your physio) can decide

- Physio sign-off for the rehab rules (none signed off in code today).
- Agreed "real change" margins for camera range readings (none exist, so no improvement labels are shown).
- Whether "Reps left in the tank" should come back.
- A licensed anatomical skeleton model for the viewer (none bundled; a generated stand-in is ready).
- Server work for paired two-phone analysis and signed pairing codes.
