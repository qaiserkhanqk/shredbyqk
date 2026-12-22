# Mind, sleep and behaviour: rules waiting for review

Written 23 Dec 2026 by the mind and cycle build helper (Claude). Nothing here has been reviewed by a clinician. No reviewer is named anywhere, in this file or in code. A rule marked "applies now" is safer by default: it shows support sooner, eases a day, or adds a caution. It can be changed after review.

"[J]" means the number is our judgement, with no published cut-off behind it.

## Low mood: when the care card shows

| Rule id | Plain wording | Numbers | Source | Status |
|---|---|---|---|---|
| mind.care.streak | The care card shows after 3 days in a row on the lowest face. Unchanged. | 3 days, face 1 | [J] (existing rule, `js/mood.js` `MOOD.careStreak`) | Applies now. For a therapist to confirm. |
| mind.care.sustained-share | The care card also shows when more than half of the days she checked in, over the last 14 days, were "Low" or the lowest face. At least 7 check-ins are needed. | 14 days, 7 check-ins, more than 50%, faces 1 and 2 | [J]. The two-week window follows the PHQ-9 time frame ("over the last 2 weeks", Kroenke 2001, PMID 11556941); the share and the minimum are ours. | Applies now (`js/mood.js` `SUSTAINED`, `sustainedLow`). For a therapist to set the numbers. |
| mind.care.sustained-run | The care card also shows when her last 5 check-ins in those 14 days were all "Low" or the lowest face, and the latest is within 3 days. | 5 check-ins, 3 days | [J] | Applies now. For a therapist. |
| mind.care.close | Closing the card hides the sustained version for 7 days. The 3-day version keeps its own close rule. | 7 days | [J] | Applies now. |

One definition is used by Mind, by Home's support card and by the Mind tool matcher (`sustainedLow` in `js/mood.js`). Home's older rule (80% of days) is gone: the new one is broader, so support shows sooner, never later.

What a therapist should look at: the three numbers above; the card's words (`js/moodui.js` `careCard`); whether "Low" (face 2) should count the same as the lowest face.

Not changed: Help now's layout and risk wording, the PHQ-9 self-harm item handling, the crisis line text. There is no low, medium or high risk sorting anywhere (NICE NG225).

## Mind learns what helped

| Rule id | Plain wording | Numbers | Source | Status |
|---|---|---|---|---|
| mind.learn.order | A tool she said helped, at least 3 times and at least 6 times in 10, moves to the top of the tool list in Mind. One line says why. One tap puts the usual order back. | 3 answers, 60% | [J] (`js/mind-adapt.js` `LEARN`) | Applies now. It only reorders a list. |
| mind.learn.worse | A tool she said made things worse twice is no longer offered first. | 2 answers | [J] | Applies now. |

The learned order never moves Help now, the "talk to a person" option or the care card. Those always come first.

## Slow breathing

The breathing tool now has a meta-analysis to point to: slow-paced breathing raises heart-rate variability during and after practice (Laborde 2022, PMID 35623448), and breathwork lowered self-reported stress in randomised trials, with a small effect and some risk of bias (Fincham 2023, PMID 36624160). The app's words stay modest: "can help you feel calmer", never a health outcome.

## Days on plan (was "streaks")

| Rule id | Plain wording | Source | Status |
|---|---|---|---|
| mind.reward.quiet | For anyone the existing `distressed()` rule covers (a low face in the last 3 days, or a recent questionnaire in the moderate band or above), the workout-done screen shows no day count, no badge for days and no "N more to…" lines. | [J] | Applies now (`js/reward-loop.js`). |
| mind.reward.excused | A day she was ill, a rest day the app set, and a rest day she chose on a hard cycle day never end the count. | [J] | Applies now. |
| mind.reward.no-21 | The 21-day mark is removed. Habit formation took a median of 59 to 66 days in a 2024 review, with a very wide range (Singh 2024, PMID 39685110). The app makes no promise about how long a habit takes. | Cited | Applies now. |

## Sleep and recovery numbers

QK's Recovery decision is untouched: full check-ins only; "your usual week" and sleep are separate lines.

| Where | Number | Source | Status |
|---|---|---|---|
| Brain rule `recovery.short-sleep` | Under 6 h: suggest an earlier night | [J] | Applies now. For a sleep clinician. |
| Brain rule `recovery.very-short-sleep` | Under 5 h: lighter session and an earlier night | [J] | Applies now. |
| Brain rule `recovery.sleep-personal` | 1.5 of her own spreads and at least 1 h under her usual | [J] | Applies now. |
| Morning readiness (`js/load.js`) | Under 6 h takes 10 points off | [J] | Applies now. |
| Load spike (`js/load.js` `SPIKE_RATIO`) | This week more than 1.3 times the last three weeks' average | The 0.8 to 1.3 band and a 1.5 "spike" come from Gabbett 2016 (PMID 26758673); the ratio is contested. The app keeps the stricter 1.3 for the member's day. | [J]. Applies now. |
| Weekly Recovery formula, 3-day minimum, sleep habit card at 6.5 h, 10-night minimum | as built | [J] (not changed in this pass) | For a sleep clinician. |

The brain's "last night" now comes from the shared sleep reader (`js/daily-inputs.js`), so a night typed on the Sleep screen counts.
