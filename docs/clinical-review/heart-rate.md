# Fingertip heart rate: uneven beats and very fast pulses

Written 27 Dec 2026. For a doctor (ideally a cardiologist) to read and answer in one sitting.

**Nobody has reviewed these rules yet.** The "Reviewed by" column is empty on purpose. Only QK may fill it, with a
named clinician's own answer. The app never fills it in.

## What the check is, and is not

The member lays a fingertip on the back camera with the light on. The app shows a heart rate after 30 seconds, or HRV after
1 or 2 minutes. It is an estimate for the member's own tracking. It has **not** been compared with an ECG or any other device,
and it does not look for any condition.

All numbers below come from **made-up signals on a computer, not people**. Every limit is a judgement [J] with no source yet.

## Part A. What the app does now

| Id | What the rule does | What the member reads | Evidence so far (made-up signals) | Reviewed by |
|---|---|---|---|---|
| `pulse.uneven` | No heart rate and no HRV when the gaps between beats are too uneven: at least a quarter of the gaps differ by over 20% from the next gap. Only judged when the beats are clear, there are at least 12 gaps to compare, and the finger never came off. A pulse that rises and falls with the breath passes. | "This reading was too uneven to give one number. Sit still, rest your hand on a table and try again." | 161 very uneven recordings: numbers over 5 beats off fell from 37 to 12. 161 with a breathing pattern: all kept their number. | |
| `pulse.fast` | Over 165 a minute a number is given only when two ways of reading it agree. A hand shaking 3 times a second, with no pulse in the picture at all, looks like 180. | Usually "No steady pulse this time. Rest your hand on a table and try again." | True 178 a minute: no number in 22 of 24 still-hand recordings with a weak to very weak signal. | |
| `hrv.beats` | HRV (1 or 2 minutes) leaves out a beat that does not look like the person's own average beat (3 times the usual misfit and over 0.8 of a beat's size), and any gap over 20% from its neighbours. Only gaps that follow each other are compared. Over 10% left out: no HRV. | "HRV not shown: the signal wasn't steady enough for the whole minute." and the heart rate | 800 made-up readings not used to set the limits: HRVs more than 5 ms and a fifth off fell from 128 to 3; right ones went from 393 to 411. | |
| `hrv.noise` | No HRV when timing error has probably made it over 5 ms and over a tenth too high, or when most beats do not match the average one (shaking). The heart rate is still given, without extra waiting. | The same, or "your hand was shaking" | A hand shaking by 0.3% of the light read a true 10 ms as 33 before; now it gets the heart rate only. | |

## Part B. What is still wrong

- Very uneven beats can still give a number: 25 of 161, and 12 of those were over 5 beats off. When the signal is weak the app
  cannot tell uneven beats from noise.
- Someone whose pulse really is very fast mostly gets "no number". They are not told why, or that it might be fast.
- A faint pulse (0.3% of the light or less) mostly gets a heart rate and no HRV, at 1 and at 2 minutes.
- While measuring, a live number can show for a moment before the reading ends as too uneven.

## Part C. Questions for the clinician

1. Is "no number" the right answer for very uneven beats, or should the app show an average or a range?
2. If a member gets the uneven message several times on different days, should the app say anything more? If so, in what words?
3. For a pulse that may be over 165 at rest, what should the member read, and when should it point them to medical help?
4. Are the limits in `pulse.uneven` (a quarter of the gaps, over 20%) sensible for adults of all ages?
5. What comparison with an ECG would you want to see before these rules are relied on?
