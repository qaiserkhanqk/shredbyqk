# Workout plans before, during and after pregnancy: evidence

**Date:** 29 December 2026. **Code:** `js/mommyplans.js`. **Tests:** `tests/mommyplans.test.mjs`.
**Status:** "Getting Ready" acts now (ordinary training). The pregnancy and after-birth plans are built but **not offered to anyone** until a clinician signs rules `LS-PRE-WEEK` and `LS-POST-GRADE` in `js/stage-rules.js`. This page is an AI literature review, not a sign-off. **[J]** marks a judgement with no direct source.

## What guidance says
| Point | Source | Used as |
|---|---|---|
| At least 150 minutes a week of moderate activity, plus strength work twice a week, in pregnancy and after birth | [UK CMO guidance](https://www.gov.uk/government/publications/physical-activity-guidelines-pregnancy-and-after-childbirth); [WHO 2020](https://doi.org/10.1136/bjsports-2020-102955); [Canada 2019](https://doi.org/10.1136/bjsports-2018-100056) | 2 or 3 strength days; walking on the other days |
| You should be able to talk but not sing; in later pregnancy, no more than a few minutes flat on the back; strength training at a gym "if you do this already" | [NHS](https://www.nhs.uk/pregnancy/keeping-well/exercise/) (reviewed 24 Sep 2026) | "You should be able to talk". The gym plans are also open to beginners, which this page does not cover: **[J]**, question 10 |
| Pelvic floor work daily | [Canada 2019](https://doi.org/10.1136/bjsports-2018-100056) (may be done daily), [UK CMO after birth](https://www.gov.uk/government/publications/physical-activity-guidelines-pregnancy-and-after-childbirth) (start as soon as you can, daily) | Pelvic floor in every session |
| Strength training in pregnancy is linked with lower odds of high blood pressure (0.42) and gestational diabetes (0.62) | [Prevett 2025](https://doi.org/10.1136/bjsports-2024-109123) | Why strength is included. Not shown to members, and never a promise |
| No agreed sets, load or effort for strength training in pregnancy | [Geard 2026](https://doi.org/10.1016/j.jsams.2026.02.017) | 2 to 3 sets of 8 to 12 with 3 or 4 left is **[J]** |
| Ten slow squeezes of up to 10 seconds, then ten quick, three times a day | [POGP Fit for Pregnancy](https://thepogp.co.uk/_userfiles/pages/files/372365_fit_for_pregnancy_booklet_a5_web_01092026.pdf) | The pelvic floor row |
| Pelvic floor training after birth lowers the odds of leaking by about 37% | [Beamish 2025](https://doi.org/10.1136/bjsports-2024-108619), the review behind [Canada 2025](https://doi.org/10.1136/bjsports-2025-109785) | Kept in every after-birth session |
| First 6 weeks: gentle; after a caesarean nothing heavier than the baby; strength from 6 to 12 weeks; running and impact from 12 weeks with checks | [POGP Fit for the Future](https://thepogp.co.uk/_userfiles/pages/files/resources/241419pogpfffuture_1.pdf) and NHS hospital leaflets | "First Weeks" under 6 weeks; no running or jumping in any plan |

## Where this differs from "low intensity, mainly core and legs"
Guidance asks for **moderate** effort and the **whole body**, back and arms included. Low intensity fits the first weeks after a birth and complete beginners. The plans are whole-body, with pelvic floor, glutes and deep core in extra amounts.

## Judgements [J]
- **Nothing flat on the back at any week.** Sources disagree on when to stop (WHO says to avoid it after the first trimester; NHS says only a few minutes in later pregnancy; POGP says short periods are safe and only a short time after 28 weeks; Canada 2019 says change position if it makes her feel unwell), and the app does not always know the week.
- **6 weeks for every birth** before "Postnatal Mommy", not only caesareans. Time is counted from the lowest week of the answer she picked. No answer means the gentle plan.
- **No month-by-month increase** and no new exercises on their own (`steady`).
- **12 quiet weeks after a pregnancy ends:** "Getting Ready" is not offered and weight changes pass without praise. No reason is asked. Only one date is kept, with nothing beside it to say what it is for, so it also holds after "Don't save".
- **Swaps:** for missing kit, a sore area or her own choice, only a short approved list may come in (`outOfPlan`). If nothing on it fits, the row is left out. No sport work is added.
- **Every pregnant member, on any plan:** sprint starts, cuts, hops, ab wheel, Nordic curls, Copenhagen planks, hanging raises, sit-ups and similar are now left out as well (`pregnancyOut`).
- Warm-ups and stretches lose moves on the back, on the front, planks and springing (`js/train-guard.js routineMoveOk`).

## Who is never offered one
Under 18 or age not given; a care-team limit, or "not sure" about one; "I'm unsure"; pregnant and after birth both ticked; an open warning sign; breastfeeding alone (time since birth unknown).

## The safety question
Shown before a pregnancy or after-birth plan starts. The list follows the reasons to seek advice in Canada 2019 and Canada 2025, in plain words. "Yes, or not sure" stops the start and points to her midwife or doctor. Which reason applies is never asked, kept or sent.

## Privacy
The plan's name never leaves the phone and is never spoken aloud. The coach and the chat server get no programme, and pelvic floor, pelvic tilt and heel slide sets are left out of what is sent, because they would point to it. A coach therefore sees fewer details for this member; that is the intended trade.

## Questions for the clinician
1. Is a self-reported safety question enough before starting?
2. Is "nothing flat on the back" at every week right, or too strict early on?
3. The effort limit for women who lifted heavy before pregnancy.
4. Breath-holding and bracing; heat limits in the Gulf.
5. When strength should restart after a caesarean, forceps, a tear or prolapse.
6. When pelvic floor squeezes should be replaced by relaxation.
7. "Getting Ready" with IVF, missed periods or an earlier loss.
8. The list of moves that may stand in for others, and the wider list now left out in pregnancy.
9. The Saudi Ministry of Health is stricter on twins and past miscarriage: should Gulf members get that list?

10. Is a gym strength plan right for someone who has not lifted before? The NHS page says "if you do this already".
11. The app still raises weights in these plans when every set reaches the top of its range, and the ordinary rule for easy sets can raise them faster. Is that right in pregnancy and after a birth?
12. The after-birth safety question leaves out four reasons on the Canada 2025 list: malnutrition, extreme tiredness, weakness or poor balance from a nerve problem, and a fracture or other serious injury.

**Links checked 30 December 2026.** The CDC Hear Her page (updated 15 May 2024) was opened in a browser: it supports the stop signs, and also lists the baby moving less, trouble breathing, changes in vision and fever, which the plans' stop line leaves out. The journal pages refuse automatic reading; the papers were checked on PubMed, the WHO text in PubMed Central and the Canadian lists on official copies.

**Not verified:** NICE NG210 and ACOG 804 were read as abstracts or summaries only.
