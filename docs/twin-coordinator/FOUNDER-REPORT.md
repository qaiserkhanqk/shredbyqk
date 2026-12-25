# Digital Twin brief: report for QK

25 December 2026. Branch `claude/twin-coordinator`, built on v332. App version in this branch: v333. **Not pushed to GitHub. Not installed on the iPhone yet.** All data used was made up.

This is not ready to release. The software work is done and tested. The clinical wording and thresholds have not been seen by a clinician, and that is the gate.

## What you asked for

One daily plan that every part of the app agrees with, the Twin as the coordinator behind it, and the full clinical safety repair from the audit kit (20 requirements).

## What now exists

**1. One decision a day.** Home, the Twin, Train, classes, rehab, Talk, the leaderboard, reminders and the coach view all read the same dated record. If the safety check cannot be read, the app offers no training and says so; before, a failed check meant "go ahead".

**2. An urgent finding anywhere closes training everywhere.** Blood results, blood pressure, pregnancy warning signs, a hot swollen joint, sudden sight or hearing loss: each raises the same neutral hold. Other screens only see "please see a doctor before training". They never see which result it was.

**3. "Why today?" on Home.** One tap shows today's next step, the reason, what is not known, each task by department, and what would change it. No scores, no percentages. English and Urdu.

**4. Joined-up planning is the member's choice.** Off by default. She picks what the Twin may use (sleep, food, mood and so on), one by one. Cycle, blood results, Longevity, genes and skin can never be joined in, whatever is ticked. Turning it off changes nothing else. Safety advice does not depend on it.

**5. All 20 repairs from the kit.** Each has a before, an after and a test. The table is in `REQUIREMENTS.md`.

## What the tests say

| Check | Result |
|---|---|
| Kit probes, before | every audited fault reproduced on v332 |
| Kit probes, after, both time zones | none reproduces |
| Kit science checks | 13 OK, 1 "review". That one calls an internal function with the old inputs; the real screen is fixed and has its own test |
| 100,000 made-up days, 15 safety and privacy rules, both time zones | every rule held. Six faults planted on purpose were each caught |
| Full unit suite, Dubai time | 716 of 716 files pass |
| Full unit suite, Karachi time | 713 of 716. Two only run in Dubai time by design. One speed check (monthly report, 108 ms against a 100 ms limit) fails when the Mac is busy; not yet rechecked on a quiet machine |
| Full browser suite (188 files) | 182 passed first time. Five of the six failures came from the new rehab hold or a test set-up and pass after correction. The sixth is the main journey test: see "Not verified" |
| Same day on every screen (ordinary day, urgent finding, cleared) | passes in both time zones |

These are software tests on made-up data. They do not show that any rule is right for a real person, and they say nothing about retention.

## Decisions I made that you should confirm or reverse

1. **Crisis wording.** "I don't want to kill myself", a message about someone else, and a quotation now get a gentle check with the emergency numbers, not the full alarm. A hedged denial still gets the full alarm.
2. **Kidney.** A kidney result under the line, or declared kidney disease, now hides the protein target, creatine and supplement doses. The old automatic 0.8 g/kg for declared kidney disease is removed. No meal plan with amounts is built while this is so. Only a newer result releases it.
3. **Supplements.** "Room left under the upper limit" is never offered as a dose, for any nutrient.
4. **Low energy.** A member who eats the app's own calorie target but trains far more now gets "eat enough", and no calorie cut is pushed that day. In the 100-person simulation this happened on 2 days for 1 person. It means the target itself can sit too low for heavy trainers; that needs a dietitian.
5. **Pregnancy calories.** Until a clinician signs the rule, no calorie figure is shown in pregnancy, breastfeeding or recovery. Meals are still tracked.
6. **Loading.** With 2.5 kg plates, beginners and under-18s below 25 kg are only offered more reps, never more weight (the 10% rule).
7. **Blood pressure, 180/120 or more** holds training for adults. I used "or more" (NICE). The American wording is "higher than".

## Gaps you need to know about

- **Blood pressure in pregnancy, after a birth and under 18 has no rule.** The app says "contact your doctor or midwife" and holds nothing, even at 195/125. A clinician must write this rule.
- **Crisis phrases:** how many real messages the list catches is unmeasured. Urdu-script messages about someone else still get the full alarm (the safe side).
- **One chat path** does not yet show the "low glucose with diabetes" line (54 to 69). The urgent line under 54 works everywhere.
- **The doctor summary used by the blood report has no age check.**
- **Rewards:** three reward modules were not checked for prompting activity during a hold. The leaderboard and reminders were, and they are silent.
- **Pattern spotting in Cycle** finds chance "patterns" in random data for up to 96 in 100 made-up people. I did not change it. It should not be relied on yet.
- **First open after an update:** the blood-pressure record is re-read 1.2 seconds after start, so for that moment an old reading does not yet hold training.

## Not verified

- The main journey test (`tests/e2e.cjs`): 240 checks passed, then it stopped on an audio-timing check and a page timeout while the Mac load was above 50. Two other chats saw the same on their own branches today. A rerun on a quiet machine is in progress; until it is clean, treat this as open.
- Nothing was run on a real iPhone. Screenshots are from a test build in a desktop browser at phone size.
- The Urdu was written by me and has not been read by a native reader.
- No clinician has reviewed anything. No register is filled.

## What only you can do

1. Read the seven decisions above and say keep or reverse.
2. Give `CLINICIAN-QUEUE.md` to your clinicians. It lists every rule and sentence waiting for them, with the sign-off columns blank.
3. Decide whether I may push this branch to GitHub. I have not.
4. The earlier open items still stand: coach seeing declared conditions, under-18 consent in backups, the physio's name and registration, the medical-device question.

## How to switch it off

- "Why today?" is one button and one file. Removing the button hides it; the plan is unaffected.
- Joined-up planning is off unless a member turns it on.
- The safety repairs have no switch, on purpose.
- To go back fully: `claude/five-star` at `bcd79a8c` is v332, untouched.

## Where things are

`REQUIREMENTS.md` (the 20, before and after) · `CLINICIAN-QUEUE.md` · `RULE-REGISTER.md` · `DEVELOPER-MAP.md` · `VALIDATION-PLAN.md` (a draft study plan for Pakistan and the UAE; nothing started) · `PROGRESS.md` · `shots/` · `sim-100k-Dubai.json`, `sim-100k-Karachi.json`.
