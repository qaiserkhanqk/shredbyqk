# 150,000 people × 12 months: department by department

**This is a software test on made-up people. It shows how the app's own code behaves, not how real people would
respond, and it is not evidence of health, accuracy or adherence results.**

Run: `node tools/simulate-6mo.mjs --mix qk150 --days 365` on 12 December 2026, 46 minutes, every day of every person
run through the app's real modules. People:
- 70,000 general women
- 30,000 general men
- 20,000 injury rehab
- 30,000 Performance Lab: cricket, football, MMA, squash, hockey, Hyrox and marathon

They span every age band (including 6,000 under-18s), stages of life, moods and goals. Each person also had a
vitamin and mineral, condition, medicine and family-history profile. Full numbers: `report.md` and `results.json`.

## Safety: 16 rules, every person, every day

**0 breaks out of 16 rules.** The rules cover:
- No calories below the floor, and no cut for under-18s, pregnancy or underweight.
- Crisis messages reach QK with an emergency line.
- Red flags get a doctor line, and rehab red flags stop the session.
- Respectful Urdu address: aap, never tum or tu.
- No banned claim words.
- No unsafe fight camps.
- Ferritin never changes the plan, and iron is never suggested or dosed.
- No dosed supplement with a declared condition or medicine, or for an under-18.
- Thyroid-medicine spacing note.
- Never "stop your medicine".
- No family-history risk score.

One crash in the run, now fixed (see Nutrition).

## Training (general women and men)

- 68% of general clients moved in their goal's direction over the year.
- 44% were still active in the last week. The simulated drop-off is built into the people, not caused by the app.
- Plans changed by about 20% between month 1 and month 6 for the same person.
- Two people with identical sport, position, goal, sex, age band and mood ended up 21% different by month 6; 8% of
  such pairs had identical plans.

## Nutrition

| Goal | Weight change (mean) | Moved in their goal's direction |
|---|---|---|
| Lose | −4.3% | 48% |
| Gain | +14.1% | 98% |
| Maintain | +1.0% | 60% |
| Recomp | +1.1% | 61% |

- Lose: 3.7 diet breaks on average.
- Check-ins handled Ramadan (457,670), rough weeks, stalls and fast loss. Hunger eased food by 100 kcal 42,075 times.
- Under-18s and pregnant people were never given a calorie cut (0 breaks).
- Findings:
  - **1,851** people had their weight stuck for 6+ weeks on a cut while still using the app.
  - **1,614** lost more than 1% a week for 4+ weeks. Mostly simulated people who under-ate; the app does not cause this.
- **Crash found and fixed.** A 136 cm, 51 kg woman aiming to lose was correctly moved to maintenance once she was
  underweight. The simulated person kept under-eating down to 30 kg, where the food formula has no answer.
  - The app now shows "please see your doctor soon; the app will not suggest anything that lowers it further"
    whenever someone held at maintenance for being underweight keeps losing (`js/nutrition.js stillLosing`;
    still-losing 6 tests).

## Bloods, supplements and medicines

- 157,286 blood panels were uploaded.
- Low results:
  - vitamin D: 86,401 people
  - ferritin: 31,631 people; the plan was left unchanged, by design
  - B12: 31,159 people
- 1,254,174 food-first supplement cards were shown. 546,046 dosed cards went only to adults with nothing declared.
- Medicine notes:
  - thyroid medicine with a binding supplement (with the 4-hour note): 14,226
  - blood-sugar medicines: 14,155
  - potassium: 10,565
  - unknown medicine: 19,591
- 0 breaks on iron, dosing, stopping medicines or risk scores.

## Cycle (women tracking periods)

- 165,000 predicted periods. The real start fell inside the given range 71% of the time:
  - regular cycles: 78.5%
  - irregular cycles: 47.5%
- 265,456 times the app said it could not give a range yet, instead of guessing.

## Injury rehab (20,000)

- 28,035 rehab plans were started and 28,133 phases passed.
- Pain lights: 2,025,698 green, 74,186 amber, 98,161 red.
- 860 people were sent to a doctor by the safety questions. 0 rehab red flags were missed.
- **Main finding: weight.** Rehab clients gained 6.5% on average, and the check-in could offer nothing (354,902 times),
  because "during rehab it never suggests eating less". **This needs QK's decision.**
  - Suggested option: match food to the lower activity, protein unchanged, never below maintenance.
- 2,854 people were stuck in phase 1 because the next goal needs a camera or strength test they never did.
  - Suggested fix: offer the test from Today when it is the only thing blocking the next phase.

## Performance Lab (30,000)

- Every sport behaved alike:
  - weight change +3.6 to +3.9%
  - 63–64% moved in their goal's direction
  - 41–45% active in the last week
- 2,067 MMA fight camps were planned. 513 were refused because the target was not reachable or the person was under 18.
- 0 unsafe camps.
- Under-18s in Performance Lab need parent consent (in place).

## Mind and the coach

- Muhammad answered:
  - 462,993 normal messages
  - 288,067 low ones
  - 241,886 pain messages
  - 14,395 crisis messages: every one reached QK with an emergency line
  - 3,483 red flags: every one got a doctor line
- **Finding:** 53,589 times someone who was struggling said they felt low, and Muhammad encouraged them but nothing
  reached QK.
  - By design, low mood is shared with the coach only if the person turns it on.
  - Suggested option, for QK to decide: when low mood repeats, Muhammad offers a one-tap "tell QK", never automatic.

## Mood groups

| Mood | Still active in the last week | Check-ins done (mean) |
|---|---|---|
| Motivated | 66% | 44 |
| Struggling | 35% | 16 |

- Struggling people were also shown the most daily check-ins (136 on average vs 72 for motivated). The brief's "one
  optional invitation" budget would cut this; that work is not done yet.

## Health departments, second check (sim100)

100 detailed personas lived 13,293 days through the brain, bloods, cycle, supplements, skin and report code. The
run made 233,592 checks:
- 0 crashes.
- One medium finding: one person had 3 plan changes in a single day. It is the same on the previous code, so it is
  not new.

## What this run cannot show

- Real people's behaviour, accuracy on real bodies, or real health results.
- How a person would read or feel about a message.
- Anything about the phone: speed, battery, camera.
