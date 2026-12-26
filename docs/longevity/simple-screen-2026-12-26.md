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

## Two additions (QK, 26 December 2026)

- **Done / Part done.** The Fitness Age, Biological Age and Metabolic rings fill with what is measured, not with good health, so
  each says "Done" when full and "Part done" in between, on screen and to a screen reader. Nothing measured or withheld: no word.
  Recovery is a score and has no word. (`ringWord` in `js/lg-ui.js`)
- **"Illness or a hard training week can throw this off."** Inside the Biological Age view only. Left out where an urgent result
  holds the estimate, where the estimate is not offered, or where the sample is already set aside for that reason.
- Tests: `tests/lg-ring-words.test.mjs`, and new checks in `tests/lg-four-ui.cjs`.

## Squeezed text

Cause: `overflow-wrap: anywhere` on every screen let a flex row shrink words to single letters, next to a full-width button.
Fixed for rows, buttons, labels and headings in `css/styles.css`. Found in "My week of meals", the evening wind-down steps and
the Quran audio player.

## Still open

- Are "Estimates, not a diagnosis" and the one line in the Biological Age view enough, now that the longer notes are gone? For a clinician.
- Home and the main Longevity page are not in the list of translated areas (`ROOTS`, `js/ur-cards-dict.js`), so the Urdu drafts for
  tiles, rings and the new line are in the dictionary but do not show yet.
- New Urdu tile names are a draft and need an Urdu speaker.
