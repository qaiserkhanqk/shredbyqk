# Longevity: one simple screen (26 December 2026)

QK's words: Longevity is "more of a hospital", "way too complicated even for me". "Make it extremely simple. Use rings and bars." No references, no lists of what a result would need, no extra wording. The same rule goes for the whole app.

## What a member sees now

1. A safety alert, only when there is one.
2. One next step: one line and one button.
3. Four rings: Fitness Age, Biological Age, Metabolic, Recovery. A tap opens that result, and the rest of the page steps aside.
4. This week: bars for steps, sleep and plants. A bar shows only when something was logged.
5. All checks: one row that opens the list.
6. One line: "Estimates, not a diagnosis."

For a new made-up member at 390 px: about 2.8 screens became 0.9, and 253 words became 39.

## What a ring means

A ring fills with what has been measured. It is never a health score and there is no overall score. Recovery is the one ring that shows a score out of 100. The metabolic ring has five parts; a flagged one is in the warning colour.

## What left the screen, and where it is

| Was on Longevity | Now |
|---|---|
| What changed | Off the page. The rule stays in `js/lghome.js` |
| What matters most over time | Off the page. The rule stays in `js/longevity.js` |
| Your month | Off the page. Saved plans are kept. The rule stays in `js/lg-month.js` |
| Your picture | Settings, Data sources (the same list) |
| Fitness estimate settings | The Fitness Age ring |
| Skin and hair: start here | All checks, Skin and hair notes |
| Review food patterns | The Plants bar, and a button on the Gut screen |
| Your physical check | All checks, Physical check |
| Hidden results | The end of All checks |
| How it works, study names, limits, what to ask the lab for | Off the screen. Sources stay in the code and in the documents |
| DNA report demo (was switched off) | Off the screen |

## What did not change

The rules and numbers behind every result, the blood and blood pressure alerts, the ambulance links, the exercise pauses, the safety questions before a physical test, and who is not shown a result (pregnancy, under 18).

## For QK's clinician and compliance

The Biological Age limits ("Anaemia, an infection or a hard training week can throw it off", and that it has not been checked in Pakistan or the UAE) are no longer on the screen. "Estimates, not a diagnosis" is. Someone qualified should confirm that is enough before release.
