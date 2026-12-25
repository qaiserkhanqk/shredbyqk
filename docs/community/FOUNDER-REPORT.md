# Community (brief 03): report for QK

25 December 2026. Written for you, not for a developer.

## The short version

- **Nothing has shipped.** All of this is on a development branch on this Mac. Nothing was pushed, deployed or run on
  the real server. No member was enrolled, messaged or notified.
- **Every one of the ten features ships switched off.** With the switches off the app is the same as before. This
  was checked against a recording of the app made before any change.
- **Stage A works end to end with made-up accounts**: a coach publishes once, and four members on four separate
  phones each get a different, private, correct answer. It passes in both Karachi and Dubai time.
- **Stage B and Stage C have their rules and server parts written and tested, but no screens.** They stay off.
- **Stage A is ready for a small isolated pilot only after three things a person must do** (listed under "Decision").

## Where it is

| | |
|---|---|
| Branch | `claude/community-brief-03-173141` (local only) |
| Started from | `bcd79a8c` (build v332) |
| Development | done as described below |
| Staging | none exists; not done |
| Production | untouched |

## Status of each feature

| | Feature | Status | In plain words |
|---|---|---|---|
| A1 | Coach question, coach response, private "See my option" | **Implemented and verified** (development) | Works on the member's phone and the coach page against the real server functions in a throwaway database. |
| A2 | Test my plan before I start | **Implemented and verified** (development) | A quiet link in "Training days" in Me. Counts are checked against hand-worked examples. |
| A3 | Did this change work? | **Implemented and verified** (development) | One item inside the weekly review. No cause-and-effect wording. |
| A4 | 30 days of consistency, private groups, start together, shared wins, cheers | **Implemented and verified** (development) | Each member's own plan is their part. A cheer changes no score, win or award. |
| B5 | Life Event Mode | **Implemented but unverified** | Rules written and tested (part of 200 checks). **No screen.** Off. |
| B6 | Time, money and effort budget | **Implemented but unverified** | Rules written and tested. **No screen.** Off. |
| B7 | Private comeback recognition | **Implemented but unverified** | Rules written and tested. **No screen.** Off. |
| C8 | Collective goal and reward status | **Implemented but unverified** | Server functions and rules written and tested (151 + 105 checks). **No screen.** Off. No reward has been promised to anyone. |
| C9 | What can I stop tracking? | **Outstanding in practice** | The rule exists, but the app does not yet keep the history it needs, so today it can only answer "unknown". Off. |
| C10 | Verified local updates | **Implemented but unverified** | Server functions and rules written and tested. **No screen**, and no way yet to add a venue except by hand. Off. |

"Verified" above means verified on this Mac with made-up accounts. It does not mean verified on the real Supabase
service or on a real phone.

## What a member sees with Stage A on

1. In **Me**, one small "Community" card. Nothing on Home. No new tab. No pop-up. No notification.
2. They join with a one-person code from their coach.
3. They see **one** coach response for the week, with who wrote it and its dates, and an optional one-tap question.
4. "See my option" opens a **private preview**: what changes, what stays, today's date, and "Keep my plan".
   Nothing is changed until they tap "Use this today". It uses the app's existing shorter-session rule.
5. The same response gives different answers (pictures in `docs/community/screens/`):
   - Sara, a full session and 30 minutes: her own shorter session, today only (`chromium-sara-option-preview.jpg`).
   - Ali, 10 minutes: "move it or rest"; no workout is invented (`chromium-ali-move-or-rest.jpg`).
   - Hira, training on hold: nothing to do; a correct no-action answer (`chromium-hira-no-action.jpg`).
   - Bilal, a session his own coach set: only "Message my coach" (`chromium-bilal-coach-lock.jpg`).
6. The coach sees totals only, only for 10 or more people, and never who did what.

Before pictures (switches off) are in `docs/community/baseline/`.

## Taps

| Who | Before | With Stage A on |
|---|---|---|
| New member: sign-up | 14 taps | 14 taps (unchanged; nothing is added to sign-up) |
| Existing member: Home to today's session | unchanged | unchanged (nothing added to Home or Training) |
| Returning member | unchanged | unchanged |
| Solo member who never joins | unchanged | unchanged; sees one card in Me, which they can ignore |
| Member: open Community | not there | 2 taps (Me, then "Open Community") |
| Member: coach response to an accepted shorter session | not there | 2 taps ("See my option", "Use this today") |
| Coach: open the Community section | not there | 1 tap on a collapsed section at the end of the coach page |

## What was tested, and the totals

| Check | Result |
|---|---|
| "Nothing changes with switches off", 7 member situations | Identical to the base recording, in Dubai and Karachi time |
| Stage A rules | 130 passed, 0 failed, in both time zones |
| Stage A server (real schema, separate signed-in accounts, throwaway database) | 162 passed, 0 failed |
| Stage A end to end in a browser (Chromium) | 76 passed, 0 failed, in both time zones |
| Stage B rules | 200 passed, 0 failed, in both time zones |
| Stage C rules | 105 passed, 0 failed, in both time zones |
| Stage C server | 151 passed, 0 failed |
| 100,000 made-up sequences (two seeds) | every rule held |
| The app's whole test suite (690 test files), Dubai time | 688 passed; the 2 that failed were fixed and pass when re-run |
| The same, Karachi time, on the final code | 686 passed; 4 did not, none in community code (below) |
| The app's main existing browser test (`tests/e2e.cjs`) | **378 passed, 0 failed** ("ALL PASS"), Dubai time, on the final code, 25 Dec. It took many tries on a busy Mac (below) |

### Full suite

The suite was run one test file at a time, 690 files, about 18,400 individual checks each time.

**Dubai time:** 688 files passed. The two that failed were the app's own guards catching my new work (see "Faults
found" 3 and 4). Both were fixed and both pass when run again. The whole suite was not run a second time in Dubai.

**Karachi time, final code:** 686 files passed. The four that did not:

| Test file | What happened | Caused by this work? |
|---|---|---|
| `tests/syntax.test.mjs` | Ran past my 10-minute limit on a busy Mac. Run alone it passes (all 743 files). | No |
| `tests/study100k-evaluator.test.mjs`, `tests/study100k-ledger.test.mjs` | These two refuse to run outside Dubai time by design ("Run with TZ=Asia/Dubai"). They pass in Dubai. | No |
| `tests/domaintrain-perf.test.mjs` | A speed test (food search, monthly report). Too slow three times in a row while other sessions were loading the Mac. Run again alone in Karachi time on 25 Dec: **11 passed, 0 failed.** Two timings were over their target and the test reports those as notes, not failures. | No |

### The app's main browser test (`tests/e2e.cjs`)

**It passes: 378 checks passed, 0 failed, no JavaScript errors**, on this branch at `c73a9b5b` (the same code as
`f5365dcc`; only this report changed in between), in Dubai time, in Chromium, at 23:05 on 25 Dec 2026.

It took many tries. This Mac has 8 processor cores and other sessions were running their own test suites all
evening. The load figure for a quiet Mac is under about 4.

| Runs | Result | Load |
|---|---|---|
| First run on this branch | 240 passed, 1 failed (tap-along pulse timing), then stopped at the camera screen, line 876 | 30 to 100 |
| Untouched base code (`bcd79a8c`) | 241 passed, 0 failed, stopped at the same line 876 | 22 to 26 |
| 27 more runs on this branch, evening of 25 Dec | All stopped on a 30-second wait running out, in 9 different places (most often line 189, a camera screen). Only one of them had a failed check: 3 camera checks, at load 35 to 45 | 16 to 90 |
| **Last run on this branch** | **378 passed, 0 failed, complete** | 25 falling to 17 |

What this shows:

- The test and the app are sound. The stops were the Mac running out of processor time on the camera screens,
  where the app follows the body on every frame and the test browser has no graphics chip to help.
- Line 876 is not a fault. The base code stopped there too, and the passing run went straight through it.
- The one failed check in the first run (tap-along pulse timing) passed in the complete run.
- I changed nothing in the app or the test to get this pass. No wait was lengthened and no check was removed.

Not shown: a pass in Karachi time (this test was only run in Dubai time), and a pass in Safari's engine.

## Not verified. Please read this part.

- **The real Supabase service.** Everything server-side ran in a local throwaway database, not the hosted service.
  The project's own database test (`npm run test:db`) could not run: this Mac has no Postgres or Docker.
- **A real phone.** Nothing was run on an iPhone. Safe areas, large type and the keyboard were not checked by eye.
- **Safari/WebKit.** Not installed here, so only Chromium was used.
- **Urdu and Roman Urdu.** Community text is **English only**. It needs writing and a native check ("aap" form).
- **Screen widths 390 and 430, and timed cold starts.** Not measured. Only 375 × 667, plus a 320 overflow check.
- **A screen-reader pass by a person.**
- **Stage B and C on a screen.** There are no screens.
- **Whether any of this helps members.** Tests show the software behaves. They say nothing about results.

## Choices I made for you (you were away; each is the cautious one)

1. Community lives in **Me** only. Nothing on Home, no new tab.
2. "Test this plan" sits in **Training days** in Me, because that is where the plan details are in the app today.
3. Smallest group a coach can see totals for: **10**. Private groups: **2 to 5**. Join codes: one person, three days.
4. Being counted in the coach's totals is **off unless the member turns it on**.
5. **No notifications of any kind.**
6. A rest day in the challenge is the member's own report, and is labelled so.
7. A coach response runs **7 days** and the weekly question **3 days** unless changed.
8. Only adults whose age you have confirmed can join (a list you keep on the server). No under-18s.
9. Stage B and C were given rules and tests, not screens, rather than rushed screens nobody has checked.
10. Community text was left in English rather than shipping Urdu nobody has reviewed.
11. No helpline numbers, no cycle-phase advice, no health claims anywhere in Community.

Thresholds without a research source are marked `[J]` (judgement) in the code.

## Decision

**Stage A: ready for an isolated pilot once these are done by a person.** Until then, keep it off.

1. Run the two server files on a **separate test Supabase project** and repeat the walkthrough there with test
   accounts. This is the one check a local database cannot replace.
2. Try it on a **real iPhone**, in English, at normal and large type.
3. Decide on **Urdu**: write and review it, or run the pilot in English and say so to the pilot group.

**Stage B and C: keep off.** They need screens and then the same checks.

## How to run it yourself (made-up accounts only; no real messages are sent)

```
cd /Users/qaiserkhan/shredbyqk/.claude/worktrees/community-brief-03-173141
export NODE_PATH=/Users/qaiserkhan/shredbyqk-device/node_modules
mkdir -p /tmp/pg && (cd /tmp/pg && npm init -y >/dev/null && npm i @electric-sql/pglite)   # once

# The unchanged app (all switches off) compared with the recording:
TZ=Asia/Karachi node tests/club-baseline.cjs

# Stage A, the whole coach-to-member story, with pictures saved to docs/community/screens:
CLUB_SHOTS=1 PGLITE_DIR=/tmp/pg TZ=Asia/Karachi node tests/club-ui.cjs

# 100,000 sequences:
node tools/club-sequences.mjs
```

To switch Stage A on for one device, or everything off again: `docs/community/SWITCHES.md`.
Server set-up and how to take it back: `docs/community/SERVER.md`.
Requirement-by-requirement table: `docs/community/ACCEPTANCE-MATRIX.md`.
Extra server load at 1,000, 10,000 and 100,000 members: `docs/community/COST-ESTIMATE.md`.

## Files touched that existed before

Six small edits; everything else is new files under `js/community/`, `supabase/migrations/`, `tests/`, `tools/` and
`docs/community/`.

- `js/app.js`: one marked block (12 lines). Loads Community only when a switch is on.
- `js/coach-page.js`: one marked line.
- `js/owner.js`, `js/store.js`: the new saved key registered (so sign-out clears it).
- `sw.js`: new files listed; cache name v333.
- `package.json`: new tests added to the test commands.

Nothing in the daily decision, the twin or Home was edited.

## Pilot (prepared, not launched)

Proposed: up to 50 consenting adults, one QK-hosted club, 30 days, four weekly cycles, one coach. Measure with what
the members agreed to be counted for, and nothing else. Do not read cause and effect into volunteers' results.
Nothing has been set up for this on the server.
