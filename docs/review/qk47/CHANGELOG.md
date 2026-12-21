# QK 4.7–4.8 brief: change log (branch `claude/studio-47`, from `claude/studio` 2b12b641, cache v309)

One entry per defect: the reproducing case, root cause, files, before/after, commands and rollback.
"Before" runs use a detached copy of 2b12b641; "after" runs use this branch. Browser runs are headless Chromium
emulation, not device results. Synthetic people and answers only.

Commands (from the worktree root):
- Unit: `NODE_PATH=/Users/qaiserkhan/shredbyqk-device/node_modules TZ=Asia/Dubai node tests/<file>.test.mjs`
- Browser: `NODE_PATH=… TZ=Asia/Karachi node tests/<file>.cjs` (before: add `SHRED_ROOT=<baseline copy>`)

## B1-1 · Mood check: support only after saving, and reassurance beside a self-harm answer

**Reproducing case.** Shipped defaults (Studio + short sign-up). Mind › Brain and mood check › Mood (9 questions).
Tap "Several days" on question 9 with every other question blank: nothing appears. Answer 0 to questions 1–8 and 1 to
question 9, then "See my result": the toast says "Your answers show little low mood over the last 2 weeks." and the tile
says "Low range". Reload: no support on screen.

**Root cause.** `js/braincheck-ui.js` called `needsSupport` only inside `save()`, after `addMood` and `persist()`, so
a blank question or a failed save meant no support; the toast, tile and plan came from the total score
(`meaning`, `BAND_WORDS`, `brainPlan`), which knows nothing about item 9. Open answers were module state that survived a
change of account.

**Fix.** `needsSupport` is checked on every answer tap; support shows before saving and stays for the visit (an edit
back to 0 never withdraws it); a saved PHQ-9 with item 9 above 0 in the last 14 days keeps it on screen. `meaning(form,
r, answers)` returns support-first words instead of any routine line; tiles use `tileState` ("Support offered: see Help
now"); `brainPlan` adds "Talk to someone" and a soon-to-a-doctor line; `mood.distressed` treats it as a hard day (no
streak pressure). A failed save keeps the answers in memory and says so. Sign-in/out and a different `ownerUid` clear
the open answers and the box. Questionnaire wording and scoring are unchanged (tested: total 1, band "none").
Urgency is never inferred: the words always offer both the urgent and the non-urgent route.

**Files.** `js/braincheck.js`, `js/braincheck-ui.js`, `js/mood.js`, `js/app.js` (two reset calls),
`tests/braincheck.test.mjs` (+3), `tests/braincheck-ui.cjs` (new, 21 checks, default flags), `package.json`.

**Before → after.** `tests/braincheck-ui.cjs` on 2b12b641: 10 FAIL then a time-out (support box never appears).
This branch: 21 passed, 0 failed, in Asia/Karachi and Asia/Dubai. `tests/braincheck.test.mjs`: 2 new checks fail on
the baseline (reassurance, saved entry), 12/12 pass after.

**Not done here (needs people).** A qualified mental-health clinician must review the wording and the route before client
use: form at `docs/review/qk47/mood-check-clinician-review.md`. Urdu wording of the support box is not yet written
(the box is English; Help now has the Urdu numbers line via `crisisLine('ur')` elsewhere).

**Rollback.** `git revert <this commit>`; no stored data changes shape (saved entries already kept `answers`).
