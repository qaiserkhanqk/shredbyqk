# Ease-of-use benchmark: brain, mental health, sign-up and overall navigation (12 Dec 2026)

**For QK.** This compares Shred with the best-regarded app in three departments, to borrow ideas, not screens. Nothing
was installed. Everything about other apps comes from public pages (links at the end). Everything about Shred comes
from reading the code in this branch. Where a public source did not say something, it is marked **NF** (not found).
Nothing here is copied from another app: the patterns are described in plain words and the proposals are our own.

**How to read the numbers.** "Taps" means taps from the app's first screen after sign-up. Third-party recordings of
other apps are undated, and those apps run experiments, so their step counts can differ from what a new user sees today.

---

## 1. The benchmarks, and why

| Department | Primary benchmark | Why | Runner-up | Why |
|---|---|---|---|---|
| Brain | **Elevate** | 4.8 stars from about 549,000 ratings and Apple Editors' Choice [S1]. One daily session of 3 to 5 short games chosen for you [S1], three bottom tabs [S2], and a published design critique to learn from [S3]. | **Peak** | One overall score built from seven skill areas, with charts over time; featured by Apple as App of the Day [S4]. |
| Mental health | **How We Feel** | Apple App Store Award 2022 (Cultural Impact) [S5]; 4.9 stars from about 31,000 ratings, Editors' Choice, free, no adverts, made by a non-profit [S6]. Its whole design is one fast mood check-in that leads to a one-minute strategy [S6][S7]. | **Headspace** | Apple Design Award 2023 (Social Impact) [S8]; Apple's own design write-up explains how it cut its tabs down to a single "Today" screen [S9]. Best public example of calm tone and one-tap calming. |
| Overall, sign-up, navigation | **Duolingo** | Apple Design Award 2023 (Delight and Fun) [S8]. The most-studied sign-up in consumer apps: the first lesson happens before the account is created, and Duolingo's growth lead said that change raised daily users by about 20% [S10]. | **Headspace** for all-in-one layout [S9]; **Everfit** because QK named it | Everfit's client app has four tabs and a Today screen that shows only what the coach assigned [S11][S12]. |

Two things to be clear about:

- **Elevate is the benchmark for flow, not for claims.** Its store page says its skills are "proven to boost
  productivity, earning power, and self-confidence" [S1]. Shred should not use wording like that. Lumosity paid
  US$2 million to settle a US regulator's charge that it claimed its games improved everyday performance and protected
  against dementia without the science to back it [S13]. Shred's current wording ("you get better at this game") is the
  safer model and should stay.
- **No single app is a like-for-like match.** None of the benchmarks combines training, food, longevity, mind and faith
  content. The all-in-one lessons come from Headspace (many content types, one Today screen) and Everfit (one Today
  screen driven by what was assigned).

---

## 2. Brain health

### 2.1 Elevate's flow (public sources)

- **First screen after sign-up:** a "Today" tab. The recommended daily session is at the top as the largest item with a
  Start button; other session types sit below it [S2][S3].
- **Bottom tabs:** three named in the recording: Today, Games, Me [S2].
- **Taps to start:** Start opens the session list, then the user taps the first game; after that the app moves from one
  game to the next by itself [S3]. That is 2 taps to the first game. The critique says the second tap is not obvious,
  and that the automatic sequence can make people feel they must finish in one sitting [S3].
- **Session length:** 3 to 5 games a day, chosen by the user; "regular" is four [S1][S2]. Minutes per session: one flow
  library records a "5 minutes a day" promise on the welcome screen [S14]; the store page says only "short" [S1].
- **Before the first game:** about 19 steps in the recording, including a goal choice, a "how did you hear about us"
  question, a short test, account creation and a paywall [S2]. This is the part **not** to copy.
- **Progress and scores:** starting scores in five skill areas after the test [S2]; weekly reports that compare
  performance over time [S1]; difficulty adapts [S1]. A success screen and a streak follow the first session [S2].
- **Claims avoided:** NF. Elevate's page leans on strong claims rather than avoiding them [S1]. See the note above.
- **Peak (runner-up):** one "Peak Brain Score" from seven categories, with stats and charts over time [S4]. Free users
  are limited in how often they can replay a game (user reviews) [S4]. Onboarding steps: NF.

**Design patterns worth noting (Elevate and Peak)**

1. One daily session is the biggest thing on the first screen; the full game list lives on a separate tab [S2][S3].
2. A session is a short set (3 to 5 games), not a single long game [S1].
3. Games chain automatically once started [S3].
4. The user picks the session length once (3, 4 or 5 games) [S1][S2].
5. Scores are grouped into a handful of skill areas, not one score per game [S2][S4].
6. Progress is told weekly, as "you versus you" [S1].
7. A clear finish screen and a streak after the first session [S2].
8. Three tabs only: today, everything, me [S2].

### 2.2 Shred's flow today (from the code)

- **Where it lives:** the Mind tab (`#brain` in `index.html`, drawn by `js/brainui.js`). The same tab also holds Peace,
  Quran, the mood check-in and, in Ramadan, worship cards.
- **Mind tab, top to bottom:** three buttons (Peace, Quran, Brain optimisation) → "Your brain step today" with one
  filled button → mood check-in → Brain score (five habit bars) → Quran memory → five folds: Mind tools, Speed training
  plan, Games (7), Reaction and attention lab (6 tasks), Learn your brain (lessons) → a "does not diagnose or treat"
  line. `docs/ux-clean-2026-12-11.md` records Mind as 2,235 px tall at 390 wide, about 2.6 phone screens.
- **Taps to a first brain game (new user):** Home → "Brain optimisation" (1) → "Start Speed Flash" (2) → "Start" on the
  instruction screen (3). **3 taps.** The instruction screen is three paragraphs. The session is about 4 minutes.
- **Taps to pick a particular game:** Mind tab (1) → scroll past six blocks → open the Games fold (2) → game card (3) →
  Start (4). **4 taps and a long scroll** for the 45-second Colour Clash.
- **Session length:** Speed Flash 4 min; Memory Grid 3; Colour Clash 45 s; Lights Out, Reaction Wall 1; Tracker 2; lab
  tasks 1 to 3 min (`js/brain.js`).
- **What "today's step" picks:** Speed Flash if due, else Quran review if verses are due, else a lesson, else "Play a
  brain game", which only opens the Games fold (`brainNext`, `doNext`). So on some days the main button starts nothing.
- **Scores:** each game ends with one result and a "last time" line. The Brain score rates habits (movement, sleep,
  calm, drills, learning), not game points, and says so.
- **Claims:** careful. Each lab task has a plain line such as "It trains this task." The footer says none of it
  diagnoses or treats anything. Keep this.

### 2.3 Side by side

| | Elevate | Shred |
|---|---|---|
| First thing on the brain screen | Today's session, one Start button [S3] | Three shortcut buttons, then today's step |
| Taps to first game | 2 [S3] | 3 from Home |
| What one tap of "start" gives | A set of 3 to 5 short games, chained [S1][S3] | One 4-minute game, or on some days just an open list |
| First-ever game | NF (first recorded session opens with a writing game) [S2] | Speed Flash, the longest and hardest to explain |
| Instructions | Short in-game tutorial screen [S2] | Three paragraphs before Start |
| Where the full list lives | Its own "Games" tab [S2] | Two folds (Games, Lab) far down the Mind tab |
| Number of things on the screen | Session plus alternatives [S3] | Brain, mood, Quran, tools, plan, games, lab, lessons |
| Progress | Five skill scores, weekly report [S1][S2] | One result per game; habit-based Brain score |
| Streak or finish moment | Success screen and streak [S2] | "Done" button; sessions counted "x of 10" |
| Claims | Strong marketing claims [S1] | Plain, limited, honest |
| Before the first game | About 19 steps, account and paywall first [S2] | Whole sign-up (12 screens), but no paywall |

### 2.4 What to take as inspiration (ranked)

| # | What changes on screen | Why it is easier | Size | Risk |
|---|---|---|---|---|
| 1 | "Today's brain session": one Start button that runs three short items back to back (for example Colour Clash 45 s, Memory Grid, one lab check), about 4 minutes in total, then one finish screen. | One decision instead of many; the main button always starts something. | Medium | Speed Flash has a 10-session plan; keep it as one of the three items on its due days so the plan still completes. |
| 2 | A brand-new user's first game is the shortest one (Colour Clash, 45 s), not Speed Flash. | A first win in under a minute. | Small | None. Speed Flash moves to day 2. |
| 3 | Replace the three-paragraph instructions with one line plus two practice goes that do not count. | People learn by doing; less reading on a small screen. | Medium | Each game needs its own practice round; do the session games first. |
| 4 | A "Brain · 4 min · Start" card on Home starts the session directly. | 2 taps from Home instead of 3; no scroll. | Small | Home is capped at a few cards (`js/ux-fold.js`); it must take a slot only for people whose focus includes mind. |
| 5 | Move Games and Lab into one "All games" screen behind a single row, each item tagged "practice" or "check". | The Mind tab gets shorter; "game" versus "lab" no longer needs explaining. | Medium | Browser tests tap the folds by id; they need updating. |
| 6 | One finish screen for the session: three results, each "same / quicker / slower than last time", then "See you tomorrow". | A clear end; no number without meaning. | Small | Keep the wording about the game only, never about the brain. |
| 7 | A weekly line on Sunday: "3 sessions this week; Colour Clash 21 → 24". | Progress is told as you-versus-you, which needs no norms. | Small | Do not compare with other people or with age groups. |
| 8 | Let the user choose session length once: 2, 3 or 4 items. | People with 2 minutes still finish something. | Small | None. |

Rules that stay: no claim that the games raise IQ, prevent dementia or change anything beyond the game itself; the
"does not diagnose or treat" line stays; Quran memory and Verse Order stay and can be session items for people who use
them.

---

## 3. Mental health

### 3.1 How We Feel's flow (public sources), with Headspace for calming

- **First screen:** NF in detail. The store page and Apple describe a daily check-in as the centre of the app, with home
  screen widgets as a quick way in [S6][S15].
- **The check-in:** pick one of four coloured areas (high or low energy, pleasant or unpleasant), then one word from a
  list of more than 140 [S7]; optionally add who you are with, where you are, body sensations, a note, a photo or a
  voice memo [S6][S7]. Exact tap count: NF. Recent versions made it "simpler" and added a start-from-a-thought route
  [S6].
- **After the check-in:** short strategy videos, "as little as one minute", in four groups: change your thinking, move
  your body, be mindful, reach out [S6]. A recent version recommends tools to the user [S6].
- **Patterns over time:** charts and a weekly review; can use sleep and exercise data [S6][S7].
- **Privacy:** the developer says data stays on the device unless the user opts in to share an anonymised copy for
  research; no login required [S6][S7].
- **Crisis and help:** no in-app crisis feature is described in the public review, which notes the app cannot replace
  professional or emergency care [S7]. So this is **not** a strength to borrow. Headspace's public pages tell people in
  an emergency to call emergency services or a crisis line, keep a country-by-country list of helplines, and the app has
  short "SOS" sessions for panic and stress [S16]. Where exactly these sit in the Headspace app: NF.
- **Tone:** Apple's editors call the colour system "sensible" and the listing calls the check-in "elegant" [S6][S15]. A
  reviewer's caution: the big word grid can feel overwhelming [S7].
- **Headspace, calming:** the Today tab gives one-tap access to activities of different lengths for morning, afternoon
  and night, without showing categories [S9]. Apple quotes the team: "There's still simplicity at the surface." [S9]

**Design patterns worth noting**

1. The check-in is the product: it is the first and largest action, and it takes two choices [S6][S7].
2. Feeling first, tool second: the app suggests a short strategy that fits what was just logged [S6].
3. Strategies are one minute and grouped by kind of action, not by diagnosis [S6].
4. Colour does the sorting, so there is little to read [S6][S15].
5. Everything optional (note, tags, people) comes after the core answer, never before [S6][S7].
6. A check-in is possible without opening the app (widget) [S6].
7. Private by default, no account needed [S7].
8. Headspace: time of day decides what is offered; the library is one tab away [S9].

### 3.2 Shred's flow today (from the code)

- **Where it lives:** the Peace screen (`#calm`, `js/calm.js`, `js/sukoon.js`), reached from Home's "Peace" button or
  the Mind tab's "Peace" button. The mood check-in is on the Mind tab (`js/moodui.js`), and on Home in the evening.
- **Peace screen, top to bottom:** "Calm now" (filled) → 12 feelings to choose from (Anxiety, Jealousy and others, each
  with a matched surah and dua) → detail card → "Start Sukoon" → four tools (Worry time, 1-minute grounding, Three good
  things, Journal) → Settings fold → history → "Why it works, and what's not proven" → small-print line with "Need
  support now?".
- **Taps to a calming exercise:** Home → Peace (1) → Calm now (2) → answer "How tense do you feel?" 0 to 10, or "Skip
  and start" (3). **3 taps.** On a rest day Home's own main button is "Calm now", which makes it 2.
- **Taps to a mood check-in:** Mind tab (1) → tap a face (2). **2 taps**, but it sits under the brain step. On Home it
  appears only in the evening.
- **Taps to grounding:** Home → Peace (1) → scroll → 1-minute grounding (2) → Start (3).
- **Crisis and help:** three routes. A tension score of 9 or 10 shows a "Get support now" sheet before breathing
  starts, with the emergency-number line and a "Find a helpline" link. After three very low mood days a care card
  appears and is never folded away. Otherwise the only way in is the small "Need support now?" link at the very bottom
  of the Peace screen.
- **Tone:** warm and honest. It says what is and is not proven, says Sukoon is a wellbeing exercise and not treatment,
  and frames seeking medical help as part of tawakkul. Faith content is central, not an add-on.
- **Names:** the same place is called Peace (buttons), Sukoon (eyebrow, start button), "Calm your mind" (heading) and
  "Calm now" (main button). The four tools appear twice: on Peace and again in the Mind tab's "Mind tools" fold.

### 3.3 Side by side

| | How We Feel / Headspace | Shred |
|---|---|---|
| First action | Mood check-in [S6] | Brain step; mood is second on Mind, evening-only on Home |
| Check-in effort | Two choices (area, word), extras after [S7] | One tap on a face; energy and a note after. **Shred is already quicker.** |
| What happens after a check-in | A matching one-minute strategy is offered [S6] | A toast: "Saved for today." No next step unless mood is very low for three days |
| Taps to a calming exercise | One tap from Today (Headspace) [S9] | 3 from Home (2 on rest days) |
| Choosing a calming session | Sorted by time of day (Headspace) [S9] | 12 feelings in a grid |
| Help in a crisis | Not an in-app strength (HWF) [S7]; helpline pages and SOS sessions (Headspace) [S16] | Automatic at tension 9 to 10 and after three low days; otherwise a small link at the bottom. **Shred's triggers are a strength; the link is hard to find.** |
| Privacy | On device, no login [S7] | On device ("Private, only on this phone") |
| Names for the calm area | NF | Four names for one place |
| Honesty about evidence | NF | A full "what's not proven" section. **Keep.** |
| Faith content | None | Recitation, dua, surah matched by meaning. **Keep.** |

### 3.4 What to take as inspiration (ranked)

| # | What changes on screen | Why it is easier | Size | Risk |
|---|---|---|---|---|
| 1 | After a mood tap, show one matching next step on the same card: low → "2 minutes of Sukoon"; worried → "Park it in worry time"; good → "Three good things". One button, easy to ignore. | Turns a log into help at the moment it is wanted. | Medium | Suggestions must be exercises, never advice about a condition. The three-low-days care card keeps priority. |
| 2 | "Need support?" becomes a small, always-visible link at the top of Peace and Mind, opening the existing support sheet. | Someone in distress should not have to scroll to the bottom. | Small | Wording must stay calm, not alarming. Numbers keep coming from `js/safety.js`. |
| 3 | Put "Calm now" on Home every day (it is there on rest days already), and let the mood card show at any time of day, not only evenings. | Calming in 2 taps for everyone; check-in in 1 tap from Home. | Small | Home shows few cards by design; this replaces the Peace quick button rather than adding a card. |
| 4 | One name. Suggest the tab button and heading both say "Peace · Sukoon", and the main button "Start calming". | Four names for one place makes people think there are four places. | Small | Muhammad's "take me to" answers and tests use the old names. |
| 5 | Show four feelings first (the four most used, or Anxiety, Stress, Low, Can't sleep) with "More feelings" for the other eight. | A grid of 12 is a lot to read when tense; the same caution reviewers give How We Feel's word wall [S7]. | Small | The surah and dua matching is unchanged; nothing is removed. |
| 6 | Keep the tension question, but make it part of the breathing screen: the first breath starts at once and the 0 to 10 row sits under it for the first ten seconds. | The exercise starts on the tap; the score is still collected. | Medium | A score of 9 or 10 must still pause and show the support sheet first. Needs care with audio, which phones only allow from a tap. |
| 7 | List the four tools (worry time, grounding, good things, journal) in one place only, on Peace; Mind links to it. | One home per thing. | Small | Tests that open tools from the Mind fold. |
| 8 | A visible choice on the start screen: "With recitation" or "Breathing only" (the setting exists already, inside a fold). | Respects both the user who wants the Quran and the one who is somewhere they cannot listen. | Small | Default stays "with recitation". |

Rules that stay: no wording that diagnoses, treats or cures; no promised result from any exercise; any AI reflection
or chat stays adults-only behind the existing age gate; Quran and Sukoon stay central.

---

## 4. Overall: sign-up, navigation, and how an all-in-one app stays simple

### 4.1 The benchmarks' flows (public sources)

**Duolingo sign-up (one third-party recording, undated) [S17]**

| Step | What it is | A question? |
|---|---|---|
| 1 | Welcome | No |
| 2 | Choose language | Yes |
| 3 | "Building your course" animation | No |
| 4 | How did you hear about us | Yes (marketing) |
| 5 | Tracking permission | Permission |
| 6 | How much do you already know | Yes |
| 7 | Why are you learning | Yes |
| 8 | Weekly time goal | Yes |
| 9 | Feature tour and paywall | No |
| 10 | Notification permission | Permission |
| 11–12 | Widget promotion | No |
| 13–14 | Goal and starting point | Yes |
| — | **First lesson: under 2 minutes** (02:45 to 04:34 in the recording) | — |
| After | Celebration, streak starts, 7-day commitment, **then** age, name, email, password | 4 fields |

- About 14 steps and roughly 6 real questions before the first lesson; no typing until after it [S17]. Another review
  counts a 7-step flow [S18]. Counts vary with experiments.
- **Deferred:** the whole account (age, name, email, password) comes after the first lesson [S17]. Duolingo's growth
  lead said moving sign-up back raised daily active users by about 20%, and that skippable "Later" prompts before the
  one compulsory prompt did better than a compulsory prompt alone [S10].
- **First win:** a finished lesson, a celebration screen and day 1 of a streak, inside the first five minutes [S17].
- **Not worth copying:** a paywall, a marketing question and two widget promotions before the first lesson [S17].
- **Bottom tabs:** names and count NF. Duolingo says it refreshed its core tabs in early 2026 for a "simplified"
  experience [S19].

**Headspace [S9][S20][S21]**

- **Tabs:** Today and Explore are named in public sources, plus a profile tab; its help centre says the AI companion
  (Ebb) is also in the bottom bar [S9][S21][S22]. Full list: NF.
- **How it stops sections competing:** earlier versions had a tab per category (meditation, focus, movement, sleep).
  After user research the team removed them. Today now offers a few activities by time of day; Explore holds the whole
  library, labelled by purpose [S9].
- **Sign-up:** an older teardown counts three questions (experience, reason, when in the day) then a recap [S20]. A
  newer recording shows account creation first, then about four questions, a paywall, then notifications [S21]. An
  external study reported 38% of people dropping out between the start and end of onboarding [S23].
- **Personalisation:** the reason given at sign-up and the time of day decide what Today shows [S9][S20].

**Everfit client app (QK named it) [S11][S12][S24]**

- **Tabs:** four: Today, Coaching, Inbox, You [S11].
- **Today:** the assigned workout first with a Start Workout button, or a rest-day note; then today's tasks; then other
  sections only if the coach assigned them (steps, food journal, forums, notifications), up to six [S11][S12].
- **Sign-up:** the coach decides. On first login the client fills in up to two forms (welcome, medical history, or
  nutrition intake), may see a welcome video, then lands on Today [S24]. Question counts: NF.
- **How it stops sections competing:** a section does not exist on Today unless it was assigned [S11].

**Apple's guidance on tabs [S25]:** fewer tabs are easier to navigate; avoid overflow; use single-word labels; do not
hide or disable a tab in some cases and not others, because that makes the app feel unpredictable.

**Design patterns worth noting**

1. Do the thing first, ask for the account after (Duolingo) [S10][S17].
2. Sign-up asks by tapping, not typing; typing waits until after the first win [S17].
3. A first win inside five minutes, with a clear "you did it" moment [S17].
4. Skippable prompts ("Later") before any compulsory one [S10].
5. One Today screen with a few items; the full library one tab away (Headspace) [S9].
6. Fewer tabs after research, not more (Headspace) [S9]; four tabs (Everfit) [S11]; three (Elevate) [S2].
7. Sections appear only when they apply to this person (Everfit) [S11].
8. What you said at sign-up visibly shapes the first screen (Headspace, Everfit) [S9][S24].

### 4.2 Shred today (from the code)

**Navigation**

- **Bottom tabs:** Training, Nutrition, Home, Longevity, Mind: five, with Home in the middle. Cycle is a sixth for people
  who turn on period tracking. A round "Me" button at the top right opens progress, profile and settings.
- **Home:** greeting, scores, how you feel, one line each for training and food, up to two more cards, a "More for
  today" fold, then three quick buttons (Snap meal, Peace, Brain optimisation). One filled button (`js/ux-fold.js`).
- **Names that differ for one place:** tab "Mind" / heading "Mind and brain" / button "Brain optimisation"; and the four
  Peace names in section 3.2.

**Sign-up (the `#welcome` block in `index.html`, `OB_STEPS` and the `ob*` handlers in `js/app.js`)**

Screens by path: physical health 12; competitive athlete 13; hybrid athlete 11; injury rehab 11; mainly mind and sleep 10.

| # | Screen (physical-health path) | Questions asked | Typed? | Can skip? |
|---|---|---|---|---|
| 1 | Welcome | First name | Yes | Can be left blank (see note) |
| 2 | Main focus | 1 of 5 (physical, athlete, hybrid, rehab, mind) | No | No |
| 3 | Goal | 1 of 4 | No | No |
| 4 | How you'll train | Gym or home; (home: kit); kind (strength, Pilates, both); days a week; play a sport? (which; times a week) | No | Next works with defaults |
| 5 | About you | Sex; age; (women 18+: track periods?; if not now, why; cycle set-up) | Age | Next works with blanks |
| 6 | Height and weight | Country; height; weight | Yes | Skip |
| 7 | Posture check | Do it after sign-up? | No | Skip |
| 8 | Normal day activity | 1 of several step ranges, or "Not sure" | No | No, but "Not sure" |
| 9 | How you like to eat | Diet style; (fat loss: pace); folded: training-day calories, check-in day | No | Skip |
| 10 | Sleep and stress | Sleep 1 to 10; stress 1 to 10 | No | Skip |
| 11 | Blood results | Upload now, later, or none | No | Later / none |
| 12 | Your plan | Training days (pre-filled); folded: email, usual lifts | Optional | Start |

- **Count:** 12 screens and **18 answers at the least** (a man, gym, no sport). A woman on fat loss training at home
  answers 21 or more, before any cycle set-up questions. Four typed fields (name, age, height, weight).
- **Skippable:** five screens have a Skip (6, 7, 9, 10, 11). Screens 4 and 5 pass with Next.
- **Deferred already:** posture photos (after sign-up), blood upload (later), training-day calories and check-in day
  (folded), usual lifts and email (folded), cycle details (Cycle's own consent screen).
- **Time to first win:** the first useful thing the person sees is the plan on screen 12. The first thing they *do* is
  after sign-up: the posture scan, rehab questions, Cycle, or Home. Nothing is done during sign-up.
- **No account or password, and no paywall.** Email is optional and stays on the phone. This is better than every
  benchmark.
- **Two things found while reading the code:**
  - There is **no Back button** inside sign-up (none in the `#welcome` block or the `ob*` handlers). A wrong tap on
    focus, goal, sport or activity cannot be undone without starting again.
  - If the name is left blank, the app appears to **show sign-up again on the next open**, because the welcome screen is
    hidden at start-up only when a name is saved (`if (S.profile.name)` in the boot code). Not run on a device to confirm.
- `docs/ux-sweep-2026-12.md` (#19) already called sign-up long at 11 steps and cut its words; the bloods step has since
  made it 12. `docs/ux-clean-2026-12-11.md` lists sign-up under "no round-2 changes".

### 4.3 Sign-up side by side

| | Duolingo [S17] | Headspace [S20][S21] | Everfit [S24] | Shred |
|---|---|---|---|---|
| Screens before the first useful action | About 14 (incl. paywall, promos) | 9 to 11 (incl. account, paywall) | Up to 2 coach forms | 12 (10 to 13 by path) |
| Real questions | About 6 | 3 to 4 | Set by coach; NF | 18 to 21+ |
| Typed fields before first win | 0 | Email and password | NF | 4 |
| Account or password | After the first lesson | First | Invited by coach | None |
| Paywall | Yes, before first lesson | Yes | No (coach pays) | None |
| Deferred to later | Age, name, email, password | NF | Whatever the coach leaves out | Posture photos, bloods, lifts, email |
| First win | A lesson finished in under 2 minutes, streak day 1 | NF | Today screen with assigned workout | A plan to read; nothing done yet |
| Back within sign-up | NF | NF | NF | No |

### 4.4 Navigation side by side

| | Benchmarks | Shred |
|---|---|---|
| Bottom tabs | Elevate 3 [S2]; Everfit 4 [S11]; Headspace: Today, Explore, profile, Ebb named [S9][S21][S22] | 5, or 6 with Cycle, plus a "Me" button at the top |
| Home screen | One Today list; library elsewhere [S9][S11] | Home with one filled action and a fold (good); every department also has its own tab |
| Sections that don't apply | Not shown (Everfit) [S11] | Cycle hidden unless turned on (good); Longevity, Mind, Nutrition shown to all |
| Sign-up answer shapes home | Yes [S9][S24] | Partly: it sets the programme and the first screen after sign-up, but Home's order is the same for every focus |
| One name per place | NF | Several places have two to four names |

### 4.5 What to take as inspiration (ranked)

| # | What changes on screen | Why it is easier | Size | Risk |
|---|---|---|---|---|
| 1 | **Halve sign-up** to 6 screens using the order in 4.6; everything else is asked later, one question at a time, where it is used. | The benchmark asks about 6 questions; Shred asks 18 or more before anything happens. | Large | Calorie targets start from defaults (middle activity, balanced diet) and must say "estimate, tap to refine". Tests walk the 12 steps. |
| 2 | **A first win in the first two minutes**, chosen by focus: physical → the first set of today's workout or the posture photos; mind → a 1-minute breathing round; brain → 45-second Colour Clash; rehab → the safety questions (unchanged). End with a clear "Day 1 done". | People judge an app by the first thing they do in it, not the first thing they read. | Medium | Rehab must keep its safety-first order. No streak pressure wording on the mind side. |
| 3 | **Add Back to every sign-up screen**, and fix the blank-name loop (save a "sign-up finished" flag instead of relying on the name). | Mistakes become cheap; skipping the name no longer repeats sign-up. | Small | Back must clear answers that depended on the changed one (the code already does this for sex and periods). |
| 4 | **"One quick question" card on Home**, at most one a day for the first week: activity level, diet style, sleep and stress, "do you play a sport?", blood results. Each is one tap and says what it changes. | Same information, spread over a week, each asked when the answer is visibly used. | Medium | Some people never answer; defaults must be safe. Never more than one a day. |
| 5 | **Home follows the focus.** The first card and the quick buttons are ordered by what the person chose: mind-first users see mood and Calm; athletes see today's session and readiness. | The app feels built for them; other departments are still one tap away. | Medium | QK's rule that scores and "how you feel" lead Home (4 Dec) needs a decision: does it still hold for mind-first users? |
| 6 | **One name per place**: pick "Mind" (tab, heading, button) and "Peace · Sukoon"; "Me" everywhere for profile. | Removes the "is that a different screen?" doubt. | Small | Copy in Muhammad's guide and tests. |
| 7 | **Ask for the email after the first win** ("Save your progress"), with "Later". | The benchmark's biggest proven gain came from this order [S10]. | Small | Until accounts exist the email stays on the phone; say so, as now. |
| 8 | **Decide the tab count.** Option A (small): keep 5 + Cycle, check six labels fit at 320 px. Option B (large): five fixed tabs (Home, Training, Nutrition, Mind, Health) with Longevity, Cycle, skin and hair inside Health. | Apple's guidance is that fewer tabs are easier and that tabs should not come and go [S25]. | A small / B large | B moves Cycle one tap deeper for the women who use it daily; a Home card would have to cover that. QK's call. |

### 4.6 Proposed shorter sign-up for Shred

**Six screens, 9 to 11 answers, two typed numbers at most, then straight into a first win.**

| # | Screen | Asks | Why it stays |
|---|---|---|---|
| 1 | What brings you here? | Focus (5 cards). No name yet. | Decides everything after it. First screen is a tap, not typing. |
| 2 | Goal | Physical: 1 of 4. Athlete: sport, then position. Rehab: where is the injury. Hybrid and mind: skipped. | Picks the programme. |
| 3 | About you | Sex; age. Women 18+: "Track your periods?" (yes / not now / no) only. | Needed for calories, for the 18+ rules on period tracking and AI features, and for under-18 handling. |
| 4 | Height and weight | Height; weight; units. Skip allowed. | Needed for a calorie target on day 1. |
| 5 | Training | Gym or home (home: kit); days a week. Rehab and mind: skipped. | Needed to build the week. |
| 6 | Your plan | Shows training, food and mind lines; "What should we call you?" (optional); **Start my first [session / minute]**. | The pay-off, and the door to the first win. |

**Moved to later (asked where it is used)**

| Question | Where it goes | Until then |
|---|---|---|
| Name | Plan screen, optional; else first chat with Muhammad | Greeting without a name |
| Country | Confirm on first open of Nutrition | Inferred from the phone's region and time zone |
| Units | — | Inferred from region; switch stays on the height screen |
| Activity on a normal day | Home question card, day 2; or read from Apple Health steps if connected | "Not sure" middle band (already supported) |
| Diet style; pace; training-day calories; check-in day | First open of Nutrition | Balanced, steady pace, same every day |
| Sleep and stress 1 to 10 | First mood check-in on Mind, or Home question card, day 1 evening | Mind line of the plan uses neutral wording |
| Posture check | Home card on day 1 (it already shows "until it's done") | — |
| Blood results | Home card on day 3, and Longevity | — |
| Kind of training (strength, Pilates, both) | Training tab, first open | Strength |
| Play a sport? Which, how often | Training tab card in week 1 | No |
| Athlete level and season phase | Training tab, first open (before the first athlete session) | Pre-season, as the code defaults now |
| Body goal for athletes and hybrid | First open of Nutrition | Keep it (already the default) |
| Reason for "not now" (pregnant, after a birth, menopause); cycle set-up | Cycle's own consent and set-up screen | Period tracking off |
| Usual lifts | First workout ("light first set" already handles it) | — |
| Email | After the first win | — |

**Inferred, never asked:** country and units (phone region); which weekdays to train (pre-filled from days a week, as
now); the mind line of the plan.

**What this does not change:** rehab's safety questions, the under-18 rules, period tracking only by her own answer,
and "stays on this phone".

---

## 5. Limits of this research

- Other apps were not installed. Step counts come from third-party recordings and teardowns with no recording date, and
  from help pages. Treat them as "about".
- Two Headspace help pages returned an access error, so their content is cited only as far as the search result showed.
- NF items: Duolingo's tab names; Headspace's full tab list and where crisis help sits in the app; How We Feel's first
  screen and exact tap count; Everfit's form lengths; Elevate's minutes per session.
- Shred's flow was read from code, not run on a phone. The blank-name finding in particular should be checked on a
  device.

## 6. Sources

- [S1] Elevate on the App Store (rating, Editors' Choice, 3 to 5 games a day, claims): https://apps.apple.com/us/app/elevate-brain-training-games/id875063456
- [S2] ScreensDesign recording of Elevate (onboarding chapters, first session, tab names): https://screensdesign.com/apps/elevate-brain-training-games/
- [S3] Pratt Institute design critique of Elevate (Feb 2023): https://ixd.prattsi.org/2023/02/design-critique-elevate-ios-app/
- [S4] Peak on the App Store and Apple's App of the Day feature: https://apps.apple.com/us/app/peak-brain-training/id806223188 and https://apps.apple.com/id/story/id1295713363
- [S5] Apple Newsroom, App Store Awards 2022: https://www.apple.com/newsroom/2022/11/app-store-awards-celebrate-the-best-apps-and-games-of-2022/
- [S6] How We Feel on the App Store (rating, features, release notes, privacy summary): https://apps.apple.com/us/app/how-we-feel/id1562706384
- [S7] Healthify (NZ) clinical review of How We Feel, reviewed Nov 2026: https://healthify.nz/apps/h/how-we-feel-app
- [S8] Apple Newsroom, Apple Design Awards 2023: https://www.apple.com/ae/newsroom/2023/06/apple-announces-winners-of-the-2023-apple-design-awards/
- [S9] Apple Developer, "Behind the Design: Headspace" (5 Jun 2023): https://developer.apple.com/news/?id=fkfnhq8u
- [S10] First Round Review, interview with Duolingo's growth lead on A/B tests: https://review.firstround.com/the-tenets-of-a-b-testing-from-duolingos-master-growth-hacker
- [S11] Everfit help centre, onboarding walkthrough for clients (tabs, Today sections): https://help.everfit.io/en/articles/5555389-onboarding-walkthrough-for-client
- [S12] Everfit help centre, client app Today: https://help.everfit.io/en/articles/3581190-client-app-today
- [S13] US Federal Trade Commission, Lumosity settlement (Jan 2016): https://www.ftc.gov/news-events/news/press-releases/2016/01/lumosity-pay-2-million-settle-ftc-deceptive-advertising-charges-its-brain-training-program
- [S14] Lazyweb flow listing for Elevate onboarding: https://lazyweb.com/canvas/flows/elevate/onboarding
- [S15] App Store editorial story featuring How We Feel: https://apps.apple.com/story/id1638393948
- [S16] Headspace mental-health resources page and in-the-moment support article: https://www.headspace.com/mental-health-resources and https://help.headspace.com/hc/en-us/articles/39817407791259-What-if-I-need-in-the-moment-support
- [S17] ScreensDesign recording of Duolingo (onboarding chapters, first lesson, account prompts): https://screensdesign.com/apps/duolingo-language-lessons/
- [S18] UserGuiding review of Duolingo onboarding (updated Feb 2024): https://userguiding.com/blog/duolingo-onboarding-ux
- [S19] Duolingo blog, core tabs redesign: https://blog.duolingo.com/core-tabs-redesign
- [S20] Appcues teardown of Headspace onboarding: https://goodux.appcues.com/blog/headspaces-mindful-onboarding-sequence
- [S21] ScreensDesign recording of Headspace: https://screensdesign.com/apps/headspace-meditation-sleep/
- [S22] Headspace help centre, refreshed Today tab (June 2026): https://help.headspace.com/hc/en-us/articles/51443842967195-Refreshed-Today-Tab-Experience-June-2026
- [S23] Raw.Studio case study on Headspace: https://raw.studio/blog/how-headspace-designs-for-mindfulness/
- [S24] Everfit help centre, onboarding flow: https://help.everfit.io/en/articles/8440572-introducing-onboarding-flow
- [S25] Apple Human Interface Guidelines, tab bars: https://developer.apple.com/design/human-interface-guidelines/tab-bars

Shred files read: `index.html` (`#brain`, `#calm`, `#welcome`, the tab bar, Home), `js/app.js` (sign-up handlers and
boot code), `js/onboarding.js`, `js/journey.js`, `js/brainui.js`, `js/brain.js`, `js/calm.js`, `js/sukoon.js`,
`js/moodui.js`, `docs/ux-clean-2026-12-11.md`, `docs/ux-sweep-2026-12.md`.
