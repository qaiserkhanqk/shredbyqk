# Client-experience sweep, December 2026

Walked through the whole app as a brand-new client and as a returning one, in a 390×844 viewport (Playwright, the same
harness as the e2e tests), on `origin/main` at `2569dc1`. QK's brief: "the nutrition part is way too difficult", then
"make the whole app experience easy… extremely easy to use and easy to navigate". The aim: open Food and know at once
how to log a meal and how much is left, and find any feature in two taps.

No console errors, NaN, `undefined` or `null` showed on Home, Training, Nutrition, Longevity, Mind, Progress or the
chat. Logged food survived a reload.

Ranked by how badly it blocks a client. **Fixed** items are in PR #94 (#1–8, #12–14, #21–22) or the follow-up branch `claude/ux-sweep-2` (#15–20, #23–26), each with a test.

## Nutrition

| # | Problem | Where | Why it matters | Fix | Status |
|---|---|---|---|---|---|
| 1 | Weight and age entered under **Your targets** did nothing for a client who skipped the body step at sign-up. Calories need height, which was only under Profile, so the card kept saying "Add your weight and age". | Your targets | A new client couldn't get a calorie target or a diet plan from Nutrition at all. | Height and Sex added to Your targets, kept in step with Profile. The message asks for weight, height and age. | **Fixed** (`food.e2e.cjs`) |
| 2 | The calories card pointed at "Your targets", a form folded at the very bottom of the page. | Calories card | The first step a new client must take had no button. | A **Set my targets** button opens the fold and puts the cursor in the first empty box. | **Fixed** (`food.e2e.cjs`) |
| 3 | The plate check ("do roti aur karahi" → Log it) didn't say which meal it would log into. It picked by the clock, so a late lunch typed at 4 pm went into Snack and the plan's lunch stayed up. | Search / voice plate check | Wrong meal, and the client only finds out afterwards. | **Which meal?** chips on the plate check, like the single-food sheet already has, preset to the "+ Add" meal or the time of day. The toast says where it went. | **Fixed** (`food.e2e.cjs`) |
| 4 | Nine "Tag today" chips filled a screen on every visit, between today's food and the plan. | Tag today | Too much on screen for an optional feature. | Folded to one line. Opens by itself when a tag is set that day or there are patterns to read. | **Fixed** (`journey-all.cjs`) |
| 5 | The food sheet had no visible way out: only a tap on the dimmed area closed it. | Food sheet | Clients who opened the wrong dish felt stuck. | The same "‹ Back" bar as the other sheets; Escape closes it too. | **Fixed** (`food.e2e.cjs`) |
| 6 | The calories card showed the target twice: "Left 2,610 / 2,610", then "Calories 0 / 2,610 kcal". | Calories card | Busy; "Left" is the number that matters. | The "/ 2,610" under Left is gone; the Calories bar keeps the total. | **Fixed** (`food.e2e.cjs`) |
| 7 | The tab says **Nutrition**; the page it opens said **Food**. Muhammad says "Tap Nutrition". | Page heading | Two names for one place. | The page's eyebrow says Nutrition. | **Fixed** (`food.e2e.cjs`) |
| 8 | Copy said "QK" for things the app does by itself: "QK names each dish", "QK builds the plan from everyday staples", "QK is naming each dish". The supplement card's "Anything QK should know?" is left to the session that owns that card. | Snap, plan form, photo, menu sheet | Clients think a person is doing it. | "The app". "QK estimate", "Edited by QK", "ask QK" and "QK reviews it" stay: those are QK himself. | **Fixed** |
| 9 | The plan card says "Set Your targets and QK builds your plan" with no button, and it uses "QK" for an automatic step. | Plan card (`renderPlan`) | Same as #2 and #8. | Same fixes. Done: "the app builds your plan", with the Set my targets button, below Today's food until targets exist. | **Fixed** (`food.e2e.cjs`) |
| 10 | The supplement guide sits in the plan card at the top for a new client before they have any targets. | Plan card | Clutter before the first step. | Show it once targets exist. Done: the guide waits until targets exist, unless the client already keeps a list. "Anything the app should know?" | **Fixed** (`food.e2e.cjs`) |
| 11 | Nutrition is still the busiest screen: about 1,070 words and 109 controls, 2.1 phone screens tall (nav audit). | Nutrition | Most of it is folded, but the order still mixes daily and rare things. | Water's custom amount and the nutrient chips were already inside the "Carbs, fat, fibre" fold; "What the app has learned" now sits last, after the weight and targets fold. | **Fixed** (`food.e2e.cjs`) |

## Navigation

Measured with `tools/nav-audit.cjs` (updated in this branch: it was stuck on the old sign-up and never opened Progress).

| # | Problem | Where | Why it matters | Fix | Status |
|---|---|---|---|---|---|
| 12 | Sheets closed in different ways: Training's sheet had "‹ Back" and Escape; chat had "Close" on the right; the food and Peace sheets had nothing visible, only a tap outside. | All sheets | "Is there a way back?" had four answers. | The food and Peace sheets now have the same "‹ Back" bar. Escape closes whichever sheet is on top. Chat keeps "Close". | **Fixed** (`food.e2e.cjs`, `e2e.cjs`) |
| 13 | The chat button says "Chat with Muhammad"; the sheet it opens was titled "Message QK". | Chat | Clients don't know who they're talking to. | Titled "Chat with Muhammad"; the line under it still says QK handles anything medical. | **Fixed** |
| 14 | The chat box's placeholder ("Type a message, or tap 🎤 and talk") was cut off on a 390 px phone. | Chat | Looks broken. | "Type, or tap 🎤 to talk". | **Fixed** |
| 15 | **Rehab** is only listed for clients who picked injury rehab at sign-up. A client who signs up to train and later hurts a knee has no way to find it, except "This hurts" in a set or asking Muhammad. | Training | A safety feature can't be found when it's needed. | A "Pain or injury?" line at the bottom of Training for everyone, opening Rehab. Hidden when the Rehab section is already on Training. | **Fixed** (`train-flow.cjs`) |
| 16 | Profile and settings sit behind a round button showing the client's initial ("S"), then at the bottom of a 2.7-screen Progress page, then inside "Profile & coach": 3 taps and a long scroll. | Top bar → Progress | New clients don't know "S" means "me". | A **Settings** link at the top of Progress scrolls to Settings, and a small "Me" label sits under the initial. | **Fixed** (`ux-nav.cjs`) |
| 17 | "Coach dashboard" is shown to every client under Settings. | Progress | A coach tool in a client's settings is confusing. | Shown only when the cloud says the account is a coach (`me.role === 'coach'`, as the 3D Lab does). Hidden while signed out. | **Fixed** (`ux-nav.cjs`) |
| 18 | The leaderboard is 3 taps from Home (Me → Weekly report → board). | Progress | Over the two-tap aim. | No change. The audit used a new account: the Leaderboard card is left out before the first workout on purpose (QK, 2026-11-30: no 0-point board). After a session it sits right under "This week", 2 taps from Home. | **Checked, by design** (`ux-nav.cjs`) |
| 19 | Sign-up is 11 steps and about 650 words; the food step alone is 193 words. | Sign-up | Long before the first useful screen. | Shorter: one line under the heading, no repeated "weekly total" lines; the minimum-calories line stays. Under 130 words now. | **Fixed** (`ux-nav.cjs`) |
| 20 | Mind lists Peace and Quran twice: as the three buttons at the top and again as tiles in "Mind tools". | Mind | Duplicate ways in to the same place. | "Read the Quran" and "Calm: Sukoon" tiles removed: they opened the same places as the Quran and Peace buttons. Quran memory keeps its tile (nothing else opens it). | **Fixed** (`ux-nav.cjs`) |

## Home and Training

| # | Problem | Where | Why it matters | Fix | Status |
|---|---|---|---|---|---|
| 21 | On a day the calendar marks **Rest**, the programme line said "today: Day A". | Training | Two answers to "do I train today?" on one screen. | Says "next: Day A" on rest days. | **Fixed** (`train-flow.cjs`) |
| 22 | "QK checks your form", "QK learns your proportions", "QK gives you a short daily routine", "QK is watching how you train" for automatic features. | Training tiles, exercise tags, Home workout card, Progress | House rule: "the app". | Reworded, including the "Map my body" line the code overwrote at runtime, "QK checks your numbers" on Progress and the rehab card. Still to reword: "Thanks. QK learns from this." (weekly report), the Urdu/Roman "QK checks your form" in `js/assist-i18n.js`, and exercise guide text in `js/library*.js`. | **Fixed** |
| 23 | Home said "0 of 2 this week" while Training said "0 of 3 sessions this week". Home counts the days picked at sign-up; Training counts the programme's days. | Home, Training | Contradicting numbers make both look wrong. | Both count the days the client chose (Home's number). A programme with more days shows the rest as "optional" on the line and "Optional" in the week sheet. | **Fixed** (`train-flow.cjs`) |
| 24 | The workout card still says "Today's workout · Day A" on a rest day. | Training, Home (`js/today.js`) | Same contradiction as #21, on the card. | The card and Home's workout line say "Optional today · rest day" when a workout is offered on a day that isn't a training day. | **Fixed** (`train-flow.cjs`) |
| 25 | Home has no food line: nothing says how much is left today. | Home | The question clients ask most needs a tab switch. | A Nutrition line on Home: "2,120 kcal left" and "log a meal", the same number as the calories card; a tap opens Nutrition. Before targets it asks for weight, height and age. | **Fixed** (`ux-nav.cjs`) |
| 26 | The Muhammad "1 of 3" tour card on Home is below the scores and the workout, so a new client may never see it. | Home | The tour should be the first thing read. | The tour card sits right under the greeting until it's finished or skipped. | **Fixed** (`ux-nav.cjs`) |
| 27 | The Gym / Home / Travel row. | Training | Not reviewed: another session is moving `#setupRow`. | — | Skipped |

## How it was checked

- Brand-new client: sign up, skip every optional step, open each tab with no weight or height.
- Returning client: targets set, diet plan made, a typed meal logged, reload, every tab opened, text scanned for NaN,
  `undefined`, `null` and `[object`, console errors collected.
- `tools/nav-audit.cjs`: taps from Home to every screen, words and controls per screen, back links. Screens it lists as
  "not reachable" (Quran memory, rehab, cycle, the athlete tools) open from buttons it doesn't follow, or are shown only
  to some clients; they were checked by hand.
