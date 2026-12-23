# Build 2: ease of use, Home, sign-up and Urdu

Branch `claude/5s2-ease`. Written 23 Dec 2026. Synthetic people only in every test.

## Gap list, ranked by value to a member

| # | Gap | Found how | State |
|---|---|---|---|
| 1 | Every card added on 22–23 Dec was English only | read the modules; `tests/food-urdu-rtl.cjs` covered Nutrition only | **closed**: 475 lines in Urdu, one language setting, a test that fails on a missing line |
| 2 | A woman on her period met three morning forms (check-in, cycle log, mood) | walked Home as a synthetic woman with an open period | **closed**: one short set of rows inside the check-in card |
| 3 | On a hold day "Trained without the app?" could not be reached | doctor-hold sign-up, Training tab | **closed**: the line shows under the Training card when there is no workout to start |
| 4 | Mind was 3.2 phone screens tall at 375×667 | `tests/ease-ui.cjs`, and a probe at 21:30 | **closed, thin margin on the smallest phone**: 2.49 at 375×667 and 1.89 at 390×844 (limit 2.5); `tests/ease-ui.cjs` reads 1.82 |
| 5 | Training rest-day button sat 3 px under the tab bar at 375×667 | `tests/first-screens.cjs` | **closed**: the sub-line is one line now |
| 6 | A raw error could reach a member ("Cannot read properties…") in a notice | read every `toast(e.message)` and `.textContent = e.message` | **closed**: `js/ease-errors.js`, used by the app's notice and rehab's save forms |
| 7 | The audit's own "four-question check-in" job failed (Save did nothing) | `tests/ease-audit.cjs` baseline: 1 failed of 644 | **closed**: the job moves the four sliders, as a member must since 22 Dec |
| 8 | Home said "rest is part of the plan" three times on a rest day | first-view text dump | **closed**: said once on the card, once in the reason |
| 9 | Small print under 12 px on first views (feel labels, score names, mood labels, calendar days) | `tests/ease-audit.cjs` report, "tinyText" at 390 | **part closed**: eight selectors raised to 12 px (audit count at 390: new account 66 → 23, active account 87 → 37); the rest are listed below |
| 10 | No Urdu-speaking person has read the Urdu | it was written by the build helper | **open, needs a person**: `docs/clinical-review/urdu-wording.md` |
| 11 | Cycle calendar days are 36 px wide at 320 px | audit report, "targets" | **open**: seven days cannot each be 44 px wide on a 320 px screen; they are 44 px tall |
| 12 | Brand line "HUMAN PERFORMANCE LAB" is 10.6 px | audit report | **left as designed**: it is the logo, sized on 18 Dec to fit 320 px |
| 13 | Help now shows two filled buttons (two emergency numbers) | audit report | **left alone**: the brief says not to touch Help now |
| 14 | Urdu covers the newer cards, not the whole app | by design of this round | **open**: Home scores, Training, Longevity results, Mind and sign-up steps other than the health step are still English |

## What a member sees now

1. **One morning flow.** After "How do you feel today?", the same card shows "Also today · 2 quick taps": five mood faces,
   and for a woman with an open period, flow and pain chips. Each saves the moment it is tapped, to the same stores as
   before (mood to the mood log, flow and pain to her encrypted cycle record). "Not now" hides the rows for the day and
   leaves a one-line link. Nothing here changes training: a poor answer still only offers an easier session.
2. **Logging on a hold day.** Under the Training card: "Trained without the app? Log it · Rate effort". It shows when
   the card is not a workout to start (doctor hold, rehab day, finished day). The hold itself is unchanged.
3. **Urdu.** Me → "App language", or the اردو button on Nutrition. One setting. In Urdu the health question, safety
   check, Health profile, Food settings, food care, condition eating patterns, cycle care, blood plan card, skin summary,
   genes guide, training guard notes, run guard, learning offers, return card, the morning rows and their notices read
   right to left in Nastaliq, with "aap". Switching back restores every English word.
4. **Mind is shorter.** The hero is smaller, the wind-down's evidence sits behind "Why?", the empty week says one line,
   and the practice card lives in the Brain view. No feature or id was removed.
5. **Training rest day fits a small phone.** The button clears the tab bar at 375×667.
6. **Plain errors.** A failed save says "That did not work. Nothing was changed. Please try again." or, with no
   connection, "No connection just now. Check your internet and try again."
7. **Fewer words.** Home's rest-day reason, the steps note on Nutrition and the Mind empty state are shorter.

## Words and controls on first view, before and after

Measured by a probe (`scratchpad/ease/m1.cjs`): a new woman's account at 09:00, words and controls that fit the screen
before scrolling, and the page height in phone screens. "Before" is commit `da8da9b6`.

**375×667**

| Screen | Words before | Words after | Controls before | Controls after | Filled buttons before → after | Screens tall before → after |
|---|---|---|---|---|---|---|
| Home | 78 | 75 | 13 | 13 | 1 → 1 | 3.12 → 3.1 |
| Training | 128 | 121 | 25 | 25 | 1 → 1 | 1.89 → 1.85 |
| Nutrition | 102 | 102 | 29 | 29 | 1 → 1 | 3.47 → 3.45 |
| Longevity | 63 | 63 | 4 | 4 | 1 → 1 | 4.31 → 4.31 |
| Mind | 36 | 44 | 9 | 11 | 1 → 1 | 3.2 → 2.49 |
| Me | 43 | 43 | 7 | 7 | 0 → 0 | 5.61 → 5.61 |

**390×844**

| Screen | Words before | Words after | Controls before | Controls after | Filled buttons before → after | Screens tall before → after |
|---|---|---|---|---|---|---|
| Home | 105 | 99 | 13 | 15 | 1 → 1 | 2.47 → 2.45 |
| Training | 144 | 135 | 26 | 26 | 1 → 1 | 1.58 → 1.55 |
| Nutrition | 139 | 139 | 30 | 30 | 1 → 1 | 2.74 → 2.72 |
| Longevity | 90 | 90 | 6 | 6 | 1 → 1 | 3.31 → 3.31 |
| Mind | 52 | 68 | 14 | 14 | 1 → 1 | 2.48 → 1.89 |
| Me | 59 | 59 | 8 | 8 | 0 → 0 | 4.43 → 4.43 |

Sign-up was already inside its limit and its wording was not changed this round (`tests/ease-ui.cjs`): Welcome 28 words,
About you 35, Body 34, Route 38, Lifestyle 38, Goal 35, Training 16, Food 35, Mind 40, Bloods 34, Health 36,
Safety check 38, Plan 37. The limit is 40 a step. The short path uses the same steps, fewer of them.

Honest reading of the table: Training and Mind moved; Home lost a line; Nutrition, Longevity and Me did not change on
first view. Home at 390×844 counts two more controls: nothing was added to Home for this account (the count at 375×667
is unchanged), so they are buttons of the next card that now fit on the first screen. Mind at 375×667 is 2.49 screens
against a limit of 2.5, so the next card added to Mind will break it. Mind shows more words on first view because the hero is smaller, so more of the page fits the screen.
Nutrition and Longevity are owned by other helpers this round; their first views were left as they are.

## How the Urdu works

- `js/ur-cards.js` translates text on the page, not in each module. It watches the listed cards and swaps a known
  English line for its Urdu. The modules were not edited, so other helpers' work is not touched.
- `js/ur-cards-dict.js` holds the lines: the English exactly as the module writes it, then the Urdu. It was first
  filled by a script that read the modules; from now on it is edited by hand, one row a line. A line with a number
  keeps a numbered slot.
- Inside the listed cards every line is translated and the card is right to left. Outside them only a whole sentence
  that matches is translated (a notice, for example). Inputs, numbers, units and what the member typed are left alone.
- A list of names ("Diabetes, Asthma.") is translated name by name.
- The language is the one Nutrition already saved (`S.food.lang`). No new stored key for it.
- `tests/ur-coverage.test.mjs` reads the 25 modules and fails when a member-facing line has no Urdu. Sources, PMIDs,
  lab range lines and audit-log text are the only exemptions, and each is named in `tests/lib/js-strings.mjs`.
- Not yet read by a native speaker or a clinician. See `docs/clinical-review/urdu-wording.md`.

## Small print still under 12 px (found, not changed)

Workout table heads "Set / Previous / kg / Reps" (11.2 px), rehab stat labels (11.2 px), illustration tags and labels on
the body and brain pictures (11.5 px), rehab tags (11.5 px), streak chip (11.5 px), blood plan chip (11.5 px), tab bar
labels (11.2 px). They sit inside other helpers' screens or in tight tables; raising them needs a layout pass per screen.

## Rules followed

- No store or id was changed or removed. One new harmless key: `shred_morning_flow_day` (a date; registered in
  `js/owner.js`). It holds no health data.
- No hold, consent gate, age rule or crisis wording was touched. Help now was not touched.
- No BMI wording. No helpline numbers. Tabs not reordered. "aap" in Urdu.
- A poor check-in still only offers an easier session.
- Shared files got thin hooks only; logic is in `js/morning-flow.js`, `js/morning-flow-ui.js`, `js/ur-cards.js`,
  `js/ur-cards-dict.js`, `js/ease-errors.js`. CSS is one block at the end of `css/styles.css`.
- `sw.js` CACHE was not bumped; the five new files are in its precache.

## Tests changed on purpose (each has a comment dated 23 Dec 2026)

- `tests/ease-audit.cjs` and `tests/ease-audit-rules.cjs`: the four-question check-in job now moves the four sliders;
  its tap limit went from 2 to 6. Since 22 Dec an untouched slider is not an answer, so two taps saved nothing.
- `tests/twin-ui.cjs`: opens the Brain view before the practice card, which moved there.
