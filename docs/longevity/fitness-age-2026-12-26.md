# Fitness Age, one next step and a short physical check

26 December 2026 · branch `claude/longevity-fitness-age-d6e56a` · built on `364b1443` · not pushed, not live

Everything below was tested with made-up people in a browser on a Mac. Nothing here was tested on a real phone, with real members, or by a clinician.

## In short

- Both Fitness Age screens now use one sum and one activity question. They show the same result, whichever one you save on.
- Every check keeps its own date. A new one no longer replaces the last one.
- The Longevity page shows one next step, not two.
- There is a short physical check and a private monthly look-back.
- The four-metre walk is built but switched off until a clinician reviews it.

## What was wrong

| Gap in the brief | Found in the app? | Now |
|---|---|---|
| A. The two screens gave different answers for the same week | Yes, seen in the running app | Same answer on both |
| B. After a save, the tile still said "Not estimated yet" | Yes, seen in the running app | Gone |
| C. A new detailed check replaced the last one | Yes, by reading the code and with a new test | Both dates are kept |
| D. The empty page asked for Fitness Age and a blood report together | Yes, seen in the running app | One start button. Blood tests never lead for a new member |
| Hiding Metabolic or Recovery did nothing | Yes. This was not in the brief | Fixed |

Already right before this work: the published equations and all 12 comparison averages. I checked them against the papers.

## The same 160 minutes, before and after

A man of 43, waist 87 cm, resting pulse 65.

| Week | Saved on | Before | After, on both screens |
|---|---|---|---|
| 4 days of 40 min | Fitness Age screen, "Yes" | 50.3, group 30–39, "about 33" | 47.2, group 40–49 |
| 4 days of 40 min | Longevity details | 47.2, group 40–49, only there | 47.2, group 40–49 |
| 5 days of 32 min | Either screen | Showed only on the screen it was saved on | 50.3, group 30–39 |

The study counted how many days people were active, not only the total time. That is why the two weeks differ. The app says this is how the sum works. It does not say a fifth day makes anyone younger.

A woman with the same numbers gets 34.6 (group 50–59) and 37.3 (group 40–49).

An old "Yes" answer cannot tell us which of these weeks it meant. So the app keeps it as "Previous estimate saved" and asks one question to bring it up to date. It does not guess.

## What a member sees

**Day one.** One button: "Start my longevity check". It took 3 taps and 2 typed numbers to get a result. It was 3 taps before as well, so the first save is not shorter. The gain is after it. The old app then asked for six of the same answers again on the second screen. Now it asks for none.

**The physical check.** The member picks something they want to keep doing, such as climbing stairs. The app suggests one test. It asks three safety questions every time. If a test is stopped early, no number is saved, and it is not counted as a zero.

**Each month.** The page says what improved, what to watch, one next step and a date to look again. It compares two months only if each has 12 or more full check-ins over 3 weeks. If not, it says what is missing. The member can write their own next step.

**Who is not offered a physical test:** under 18s, pregnancy, after a recent birth, anyone on a rehab plan, and anyone the existing safety check holds back.

## Privacy

- The private checks, blood pressure, physical checks and the month stay on the phone. They do not go to the coach, weekly report, share cards, PDF or notifications. A test fails if that changes.
- A check saved on the Fitness Age screen still goes where it went before.
- One new thing is visible to reminders: the date a new check is due. It holds no result.
- Deleting removes the values. Restoring an old backup does not bring them back.

## Pictures

From the running app, made-up data, in [shots-2026-12-26](shots-2026-12-26/):
[empty](shots-2026-12-26/10-empty.png) · [saved](shots-2026-12-26/01-fitness-age-saved.png) · [returning](shots-2026-12-26/11-returning.png) · [previous estimate](shots-2026-12-26/02-previous-estimate.png) · [unsupported (pregnancy)](shots-2026-12-26/03-unsupported.png) · [safety hold](shots-2026-12-26/16-safety-held.png) · [very high blood pressure](shots-2026-12-26/17-urgent.png) · [goal](shots-2026-12-26/12-goal.png) · [test set-up](shots-2026-12-26/13-setup.png) · [test result](shots-2026-12-26/14-guided-result.png) · [month](shots-2026-12-26/15-month.png) · [camera refused](shots-2026-12-26/18-camera-refused.png) · [Urdu](shots-2026-12-26/19-urdu.png)

## Tests

| What ran | Result |
|---|---|
| Full unit chain, every command in `test:unit`, Dubai time | 756 of 758 passed. The other two are speed limits, below |
| 158 related unit tests, Karachi time | 154 passed. 4 failed, all known before this work, below |
| The six example weeks from the brief, expected answers written by hand | All 6 pass |
| Simulation with made-up people: `tools/lg-history-sim.mjs`, 5 blocks of 20,000, seeds 20261226 to 20261230 | 100,000 people, 1,451,587 checks, 0 failed. 2,838 people skipped because their made-up body gave a fitness figure under 10 |
| The same tool, exact edge cases (midnight, month end, leap day, the cut-offs) | 256 cases, 3,829 checks, 0 failed |
| Older Longevity simulation: `tools/lg-sim.mjs` | 1,542,563 checks, 0 failed |
| Browser tests of Longevity, Fitness Age and Studio health, one at a time (10 files) | 362 checks, all pass |
| Browser test `screens-ui` | 18 passed, 1 failed on Nutrition. It fails the same way on `364b1443`, before this work |

**The two speed limits.** `sim100` took 65 seconds against a limit of 60 on a very busy Mac. Alone it took 28 seconds and passed. `domaintrain-perf` also fails on the code before this work. The monthly report took 47 to 100 ms now and 36 to 273 ms before, so the Mac was too busy to show a real difference. Run it again on a quiet Mac.

**The four in Karachi time.** `master12-a-labs`, `master12-f-food` and `master12-h-distribution` list known gaps and are not in the unit chain. `study100k-evaluator` works only in Dubai time by design, and passed there.

Some older checks were changed on purpose, each with a dated note. They expected a single age, or two "next" buttons. The new checks look at both screens or the whole page.

To run them: `node tests/longevity-lead-ui.cjs`, `node tests/longevity-fitage-ui.cjs`, `TZ=Asia/Dubai node tests/lg-history.test.mjs`, `TZ=Asia/Dubai node tests/lg-lead-month.test.mjs`, `TZ=Asia/Dubai node tools/lg-history-sim.mjs --n 20000 --seed 20261226`. The first two are now in the browser list in `package.json`.

## Not checked

- A real iPhone or Android phone, a real camera count, and VoiceOver or TalkBack. Labels, 44 px buttons and keyboard use were checked in the browser only.
- The Urdu is a draft. A native speaker needs to read it. The four result tiles were in English before and still are.
- The full browser suite. The coordinating session runs it on the joined build.
- Whether any of this helps people come back. Only real members can show that.

## How to turn it off

- `longevityHistory` off (`js/launch-flags.js`): saving and correcting stop. Saved results stay visible. The old sum that disagreed does not come back.
- `guidedCheck` off: the physical check is hidden. Its records stay.
- The upgrade only adds records. It leaves the older ones as they were, and running it twice changes nothing.
- Do not go back to the older app code. It would show the two different answers again and would not know about the new dated records. Use the switches.

## For a clinician to review

1. The four-metre walk done at home. It is off until this is agreed.
2. The three safety questions before a physical test, and who is not offered one.
3. Four weeks between physical checks, and treating fewer than 2 extra chair stands as "about the same". Both are our judgement, not from a study.
4. Very high blood pressure in pregnancy, after a birth and under 18. The app sends these members to a clinician but does not pause exercise, even at 195/125. I left this as it was. It is already question 02-2 in `docs/twin-coordinator/CLINICIAN-QUEUE.md`.
5. For under 18s, the lab summary no longer shows comments written for adults. Urgent lines stay.
6. The likely error shown beside Fitness Age. The app says 5.70 for men and 5.14 for women. The paper gives 5.88 and 5.37. I did not change it.

No clinical review register was filled in.

## Pilot plan

Real members who have agreed, for at least two months, so that repeat checks can fall due. Count events only. Never send a result, a measurement or a group.

| Question | Count |
|---|---|
| Do people finish the first check? | Finished ÷ started |
| Do they type things twice? | Members who enter the same check on both screens on one day |
| How quickly do they act? | Time from opening the page to the first action |
| Do they repeat it? | Repeats with the same set-up ÷ members whose repeat was due |
| Do they follow through? | Next steps done ÷ next steps due |

None of this counting is built yet.

## Later, in this order

Not built. Each needs a clinician before it starts.

1. **Blood pressure diary over several days.** Reuse the new dated readings. Needs a rule for how many readings count.
2. **Urine ACR beside eGFR.** Reuse the blood results screen. Needs urine units and wording.
3. **Lp(a).** Reuse the blood results screen. The two units in use cannot be converted exactly.
4. **Preventive review calendar.** Reuse the due dates. Needs a rule set for each country and no blanket screening.
5. **DXA and bone density reports.** Needs its own report form.
6. **Private skin photos of the same spot.** Reuse the skin screen. Must not suggest a diagnosis.
7. **Exercise or imaging reports written by a clinician.** Needs proof of who wrote them.

Genetic and epigenetic imports stay off.

## Sources

- Fitness Age equations: Nauman and others, 2017, https://doi.org/10.1016/j.mayocp.2016.10.007
- Comparison averages, according to PubMed: Loe and others, 2013, https://doi.org/10.1371/journal.pone.0064319. Its correction (https://doi.org/10.1371/annotation/e3115a8e-ca9d-4d33-87ef-f355f07db28e) moves a column heading and changes no value.
- The later HUNT version that uses weekly volume (https://doi.org/10.1161/JAHA.118.010293) is a different method and is not mixed in.

## Files

`git diff --stat 364b1443..HEAD` lists every file. New app files: `js/lg-history.js`, `js/fit-ui-parts.js`, `js/lg-lead.js`, `js/lg-month.js`, `js/lg-physical.js`, `js/lg-phys-ui.js`. All six are in the `sw.js` list. **The cache name in `sw.js` was not changed. It must be raised once when the branches are joined.**
