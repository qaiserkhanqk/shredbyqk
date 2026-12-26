# The simpler app (26 December 2026)

QK asked for an extremely simple app: all scores on Home, Longevity as a list of assessments, steps in Training, Nutrition
laid out like the best food app, no references or extra wording, and no text squeezed into a vertical line.
Only the arrangement of other apps was used as a guide. No artwork or wording was copied.

## What each page shows

| Page | On the page | Behind one tap |
|---|---|---|
| Home | One thing to do, eight small score rings, how do you feel | "More for today" |
| Longevity | Safety alerts if any, then the assessments as tiles, one suggestion | Each tile opens its own screen |
| Training | Week, steps and calories, today's work | More training tools, Change programme |
| Nutrition | Day ring and macro bars, add food, weight trend and daily burn, plan, today's food, water | "More" |
| Mind | Help now, what would help, mood | "More"; "Focus and energy" on the Brain side |

## Rules that did not change

- Blood pressure alerts, ambulance links, exercise holds, under-18 and pregnancy rules, calorie-free mode, hidden results.
- The four private results are drawn on Home only. They are not copied into scores that sync, or that a coach sees.
- Biological Age is withheld on Home while something urgent is open.
- Steps show no goal and no bar while an exercise hold closes steps (new check in `renderTrainFigs`, `js/app.js`).

## What left the screen

- Research references, on every member screen (`data-srcs` on a fold's summary hides it). They stay in the code for reviewers.
- The "All scores" panel, the old overall Health score, the Studio week strip and measures row on Home, "My check-up" and the
  shortcut row on Longevity, the Studio blocks on Nutrition (including "Ask" about one meal: use Talk).

## Squeezed text

Cause: `overflow-wrap: anywhere` on every screen let a flex row shrink words to single letters, next to a full-width button.
Fixed for rows, buttons, labels and headings in `css/styles.css`. Found in "My week of meals", the evening wind-down steps and
the Quran audio player.

## Still open

- Is "Estimates, not a diagnosis" enough now that the longer notes are gone? For a clinician.
- New Urdu tile names are a draft and need an Urdu speaker.
