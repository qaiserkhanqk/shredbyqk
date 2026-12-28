# The Athlete Combine: how it works

QK asked (phone test, 10 Dec 2026): "Reactive hops recorded but didn't ask to add the exercise. Explain the flow to me."
This is the flow in plain English. Code: `js/combine/` (`combine.js` scoring, `ui.js` screen, `flow.js` what happens
after a test). Tests: `tests/combine-flow.test.mjs`, `tests/athlete-lab.cjs`.

## In one line

Do a test → see what it means → choose whether to add the matching exercises to your programme.
The same three steps are shown at the top of the Combine screen.

## The flow

1. **Set-up (once).** Sport and position come from sign-up (sex, age and weight too). Edit them any time.
   The app picks the **quick check**: 3 tests that need no cones or partner (for example the jump, the single-leg
   jump and the reactive hops), plus up to 3 quick questions for what can't be tested indoors. The full combine is
   one tap away.
2. **Before you record.** Tapping *Record* on a jump test shows the filming tips first: phone propped at about knee
   height, 2–3 metres away, whole body and feet in view, side-on (or facing the phone), which leg for the single-leg
   jump, ordinary clothes are fine, 60 fps or slow-motion is more precise. Then *I'm set: start recording*.
3. **The recording.** The phone times take-off and landing from your feet (flight time). At 30 fps the result is
   less precise and says so (about ±4 cm on a jump) instead of being refused. A very poor recording is still refused,
   with what to fix.
4. **Check the result makes sense.** A jump far lower than adults usually reach (under about 12 cm, or 4 cm on one
   leg) is most likely a missed take-off or landing, so it is **not saved**: the app asks you to re-test, with the
   tips. If it really was your jump, *It was a real jump: save it* keeps it.
5. **What it means.** Each result is compared with provisional guide bands for your position (developing, solid,
   strong, elite) and explained in one or two plain sentences. The quality with the biggest gap, weighted for your
   position, is your **#1 limiter**. These are patterns from one test on one day, not a diagnosis, and camera
   readings are not yet checked against lab equipment.
6. **Add to my programme.** The result card names the exercises the app would add for that quality (for example
   reactive hops → Pogo Jumps and Lateral Bound; the jump → Trap-Bar Jump and Front Box Jump) and exactly what will
   change ("added near the start of each gym session; the rest stays the same").
   - If the work is already in your programme, it says so.
   - If the result is strong, there is nothing to add.
   - For the single-leg jump, this waits until both legs are recorded on the same day.
7. **You confirm.** *Add to my programme* opens a confirmation ("Add Pogo Jumps and Lateral Bound to your MMA
   programme?"). Only *Yes, add them* changes the programme. *Not now* / *Cancel* leaves it as it is.
8. **In your programme.** The exercises open each gym session. The Combine's programme card lists what you added,
   each with *Remove*. When a new result changes your #1 limiter, the Combine asks before updating the programme.

## Why QK saw no offer after the reactive hops

His jump had been saved at 6.7 cm, which made explosive power the #1 limiter, and that was already in his programme.
The hops result didn't change the limiter, and the old screen only asked when the limiter changed, so nothing was
offered. Now every result offers its own work (step 6), and the 6.7 cm reading would have been held back for a
re-test (step 4). It was most likely a missed landing, or the slow-motion clock check wrongly "correcting" a live
recording, which can report a quarter of the real height; live recordings no longer get that check.
