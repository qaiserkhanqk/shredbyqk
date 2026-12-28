# Overnight report: Home, daily wins and leaderboard (15–16 December 2026)

For QK. Nothing was pushed, deployed, sent to members or changed on the live server, and no prizes were given.
The work is on branch `claude/home-wins-board`, merged into `claude/integrate` on this Mac only (not pushed).

## What changed

1. **Home** always shows a "Your progress" card now, for new members too. Before, new members never saw it, and active
   members had to scroll to the bottom of Home to find it. It sits straight under today's Start button, so the main
   action stays first. It shows today's wins ("2 wins today · You trained today"), this week's points and the member's
   rank if they joined the board. More detail is one tap away.
2. **After training, Today says the session is done.** Before, someone who had trained two hours earlier was told to
   weigh in.
3. **Scoring bugs fixed.** 11 of the 14 new scoring checks failed before tonight's fixes. What was wrong:
   - entries dated in the future counted;
   - recovery points could go negative (−31);
   - steps were stored under one date format and looked up under another, so they never counted;
   - a 7,500-step fallback replaced members' own step goals;
   - video and timed sessions didn't count as training;
   - the weekly target changed for past weeks when a plan changed.

   Each fix has its own test.
4. **Leaderboard.** It is now called "Consistency leaderboard" (it no longer says "Who's healthiest"). A rank only
   shows for the week or month it belongs to. The gap line states plain facts, such as "6 points behind #2", instead
   of promising one training day will close it. New members start **private**. Anyone can hide their rank or leave.
5. **Monthly awards.** The coach dashboard's "Record" buttons are gone, because during the month a tie could produce
   two winners for 1st place. Once a month closes, there is a 24-hour wait for late syncs. Then a "Month-end awards"
   panel shows:
   - who would win;
   - who isn't eligible, and why;
   - any tie for you to settle.

   You confirm each place by hand, then mark it given.
6. **"Was this useful?"** A short question appears after someone opens today's wins. It never shows in their first 3
   days, appears at most once every 14 days, and "Don't ask again" is permanent. Usage counts stay on the phone unless
   the member opts in.
7. **3D replay.** Closing and reopening the skeleton viewer no longer leaves old copies running in the background.
   Before the fix, after 100 reopenings one tap moved 100 hidden viewers; now it moves one. In rehab, the viewer never
   guesses which leg was measured: with no confirmed side, it says so and draws no arc.

## Score examples (proposed next-season rules, not live)

- 3-day plan, everything done: 30 + 20 + 10 + 10 + 10 + 10 + 10 = **100**.
- 5-day plan, trained 4 days and logged food 3 days, nothing else: 4 ÷ 5 × 30 = 24, plus 3 ÷ 5 × 20 = 12, makes **36**.
- No training in the plan, calm on 5 days only: training is left out, so 70 points are open; 10 ÷ 70 × 100 = **14.3**.
- Ill Monday to Thursday (account on hold), everything done Friday to Sunday: **100**. A hold pauses the week instead
  of costing points.

The full rules and more examples are in `published-rules-draft.md`. The fairness run is in `fairness.md`.

One finding about the **current** season: sleep and recovery points depend on what members answer. Someone who
reports feeling great scores 76; someone doing exactly the same things but reporting worse scores 70. I did not change
this mid-season. The proposed rules fix it: answering earns the points, and the answer itself doesn't change them. It
is your call (decision D4).

## Before and after (measured on a 700 px tall screen)

| | Before | After |
|---|---|---|
| Score card, new member | not shown | shown (top at y = 839 at 375 px, under the Today card) |
| Score card, active member | top at y = 1139 (bottom of Home) | top at y = 578, right under Today |
| Today's Start button, active member | bottom at y = 514 | bottom at y = 545 (the new "done" line adds a little) |
| Sideways scrolling at 320 / 375 / 390 / 430 px | none | none |

The screenshots are `docs/test-logs/home-wins/before-*.png` and `after-*.png`. The measured boxes are in the
`*-boxes.json` files.

## Tests run (on this Mac, synthetic data, frozen clocks)

- **Full unit suite** (`npm run test:unit`): passes.
- **Browser tests, all passing:**

| Test | Passed |
|---|---|
| e2e | 374/374 |
| food e2e | 263/263 |
| mobile layout | 125/125 |
| movement screens | 58/58 |
| signup | 38/38 |
| movement app | 25/25 |
| Home folds | 21/21 |
| coach loop | 19/19 |
| navigation | 17/17 |
| feedback | 12/12 |
| Today card | 11/11 |
| retention | 11/11 |
| coach awards | 11/11 |
| viewer lifecycle | 11/11 |
| Performance Lab replay | 11/11 |

- **New test files.** Unit: wins, scoring-regressions, scoresync, season, boardstate, awards, usage. Browser:
  coach-awards-ui, feedback-ui, viewer-lifecycle.
- **Two older test checks changed on purpose, each with a dated note in the file:**
  - the coach dashboard check now expects the Month-end awards panel instead of "Record" buttons;
  - the Today-card check now expects the score card directly under the Today card.

## Database changes (written, NOT applied, NOT run)

There are two new files. Both only add to the database, and each has an undo file:

- `supabase/migrations/20261215_board_privacy.sql`
- `supabase/migrations/20261215_awards.sql`

The undo files are in `supabase/migrations/rollback/`.

There was no Postgres database on this Mac, and downloading one needs your OK, so **the SQL has not been run against
any database**. The app keeps working on the current server without these files: it falls back to the old server
calls and still keeps new members private.

To apply them later:
1. Run `board_privacy` first, then `awards`, on a copy of the database in the Supabase SQL editor.
2. Check it, then do the same on the live database.

To undo, run the matching `_down.sql` files in reverse order (`awards` first).

## Not tested, or not done

- **Not tested:**
  - nothing was tried on your iPhone, because you said to install only when you ask;
  - speed on a real phone;
  - how VoiceOver reads the new card;
  - Arabic and Urdu layout of the new text.
- **Not done:**
  - the database files were not run (see above);
  - the server table for the opt-in usage counts was not built;
  - three movement items from §9 of the brief: mirroring for the selfie camera, frame-by-frame overlays in Performance
    Lab, and close-up anatomy.
- **Stages 1 and 2 share one commit.** The Home card is built on the new scoring model, so the two can't be split.
- **One mistake, caught and undone.** For about two minutes I overwrote `js/measure.js` (the camera measurement code)
  with a new file. I restored it from git before any commit, and re-ran the tests that had run during that window.

## Decisions you need to make before any live prize

The details are in `owner-decisions.md`:

- D1: prizes and how many places;
- D2: who is eligible;
- D3: the tie rule;
- D4: next season's scoring;
- D5: applying the database changes;
- D6: sharing usage counts;
- D7: the experiment plan;
- D8: publishing the rules after compliance review;
- D9: keeping existing members on the board;
- D10: when to push and install.

## Commits

| Commit | What |
|---|---|
| ba0a5ce | stages 1 and 2 |
| fecda8d | stage 3 |
| 13005d0 | stage 4 |
| b1bcbfa | stage 5 |
| 7975ab2 | stage 6 |
| 17f8a57 | Home layout fix |
| 583fd14 | merge into `claude/integrate` |

This report is the commit after those.
