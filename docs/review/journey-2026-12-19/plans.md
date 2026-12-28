# Plans and decisions (journey brief, Pass B) — 19 Dec 2026

Helper: j-plan · branch `claude/j-plan` · base `22d27c26` (sw.js CACHE `shred-qk-v307`, not bumped; no new js files).
Scope: acceptance checks 01–05 and the brief's additional paths (post-set-up destination, Talk one question at a time,
one declined Mind tool, opened ≠ completed ≠ helpful). Layout of Home is j-home's; this branch changes only decisions
(which action, which reason, which destination) and keeps `js/app.js` edits small and local.

No new decision engine: everything extends existing selectors — `plan-change.js` (one dated plan), `activity-gate.js`,
`personal-model-app.js` (trainAsk), `personal.js`, `sessioncap.js`, `barrier.js` + `askbudget.js`, `todaycard.js` +
`homeplan.js`, `talk.js`, `helpnow.js`, `moodui.js`, `mind-adapt.js`.

## Findings

| # | Finding | Reproduced? | Before | Fix | After | Test file |
|---|---|---|---|---|---|---|
| 01 | Move never appeared for today's session: app.js gave the session its *display* date ("Sat Dec 19 2026") and plan-change compared it as text with `YYYY-MM-DD` free dates | Yes — acceptance 01 GAP (move `null`); unit "legacy display date: Move finds the next free day" failed at base | `after.move: null` | `plan-change.isoDay` normalises both sides (legacy display date, timestamp, ISO); `propose` carries `day`; `todaySession` now sends `dayKey(Date.now())` (id unchanged, so stored changes still match); offers made before midnight are refused after it (`stale`) | PASS both zones; Move → next free day | `tests/journey-plans.test.mjs` |
| 01b | A coach lock for today was not passed to the Today change sheet | Yes — read of `openTodayChange` (no `locks`) | Rest/Move/Shorter offered on a coach-locked day | `plan-change.dayPlan(S, day).coachLock` → `locks: { coach }`: Keep only, with the coach's note | unit PASS | `tests/journey-plans.test.mjs` |
| 02 | Accepted rest still produced training prompts and the evening "Did you train?" | Yes — acceptance 02 GAP (`exercise:true`, ask present) | rest from plan-change, a "just today" rest and a moved-out day were each invisible to the gate and the question | One resolver: `plan-change.dayPlan` (rest, moved out/in, cap, coach lock) read by `activity-gate` and `trainAsk`; Undo removes the change so both come back; later-synced training still counts as completed | PASS both zones | `tests/journey-plans.test.mjs` |
| 03 | An accepted shorter weekly plan never capped the workout | Yes — acceptance 03 GAP (`appliedCap: null`) | barrier.js commits `plan.minutes = 30` (a number); personal.js read it as a weekday map (`30[6]` = undefined) | `personal.minutesFor` and `sessioncap.longestDay` read one number as every day; Training's time-per-day editor turns it into a per-day map before editing (it threw on a number) | PASS both zones; Undo restores "no limit" | `tests/journey-plans.test.mjs` |
| 04 | "Does it keep happening?" (and the other barrier questions) ignored the app-wide opt-out | Yes — acceptance 04 GAP (`allowed:false` but asked) | barrier.js never consulted `askbudget` | `recurringAsk`, `due`, `fitCheck`, `welcomeBack` ask `askbudget.allowed` first (off switch, muted topic, just listen, day one, one optional question a day); presentation is counted with `askbudget.shown` through the card's existing presence gate. Goal reached, Undo and accepted changes are not optional and are unaffected | PASS both zones | `tests/journey-plans.test.mjs` |
| 05 | Home's button, reason and destination came from three places and disagreed (calm chosen → "Log a meal" + "Nothing is logged yet today." with a meal logged) | Yes — acceptance 05 GAP | `pickAction` ignored a calm step; `reasonFor` ignored meals/hour; app.js re-derived the reason | `todaycard.pick` keeps a chosen calm (focus or recovery check-in) over the meal prompt once the morning question is answered (morning question, night wind-down and check-in-day weigh-in keep their places [J]) and returns `why` + `go` with the action; `reasonFor` reads the same facts (eyebrow, hour, meals); app.js draws `c.why` | PASS both zones | `tests/journey-plans.test.mjs` |
| A1 | After set-up up to four delayed screen changes were queued (Cycle 400 ms; Sport, Rehab, Posture 600 ms): the last won and could replace a screen the person had tapped into | Yes — read of `obFinishUi` | several `setTimeout(tab…)` in a row | `homeplan.afterSetup` picks ONE destination: injury check first [J: safety], then the person's own set-up choice (Cycle explore / Sleep), then sport set-up, then posture, else home. app.js goes there once, and not at all if the person has already tapped or pressed a key | unit PASS; browser: see below | `tests/journey-plans.test.mjs` |
| A2 | "Help me decide" promised one question at a time but showed three | Yes — `respond('decide')` returned 3 | 3 questions | `talk.respond(mode, text, { asked })` returns the next one; talk-ui counts per thread and resets on mode change; safety route unchanged | unit PASS | `tests/journey-plans.test.mjs` |
| A3 | A tool declined in Help now was still offered by the mood check-in's next step | Yes — `nextStepFor` had no state | breathing / grounding offered after "Don't suggest this again" | `helpnow.decline/declined` shared; mood card reads it (low day without breathing → grounding; both declined → nothing) and can decline its own suggestion; Help now's "Tools you asked me not to suggest" lists slow breathing too, with Suggest again; mind-adapt already read the same field | unit PASS | `tests/journey-plans.test.mjs` |
| A4 | mind-adapt logged one `used` flag: opening counted as using and helping | Yes — log entry had only `used` | opened = completed = "helped" in effect | `opened`, `completed`, `helpful` kept apart; `outcome()` fills the last two from the person's own answer in Help now ("skip" = not completed; only "better" = helpful); `funnel()` counts them separately; old entries still read | unit PASS | `tests/journey-plans.test.mjs` |

## Tests

Acceptance file (unchanged, never edited) — `QK-Client-Journey-Checks.mjs`:

| Zone | Before (base 22d27c26) | After (this branch) |
|---|---|---|
| Asia/Karachi | 28 checks · 3 pass · 25 gaps | 28 checks · 8 pass · 20 gaps (01–05 now PASS; 06–25 unchanged; controls 26–28 PASS) |
| Asia/Dubai | 28 checks · 3 pass · 25 gaps | 28 checks · 8 pass · 20 gaps (same) |

New unit test `tests/journey-plans.test.mjs` (added to `test:unit`): 89 cases incl. legacy display dates, cross-midnight
(offer at 23:50 refused at 00:10), coach lock, move-in/out, cancellation (Not now, Keep), Undo (rest and weekly
minutes), later sync (training recorded on a rest day counts as completed), the shared prompt allowance, one Home
decision, after-set-up destination, Talk, declined tools and the Mind funnel.
Run at base with a shim for the missing helpers: **22 passed, 39 failed** (first 61 cases) in both zones.
After: **89 passed, 0 failed** in both zones.

Browser test `tests/journey-plans-ui.cjs` (added to `test:e2e`): "Something changed?" → Not enough time → Other
options → today's change sheet → Move to Friday → today is a rest day → Undo. At base it fails at the first step (sheet
offers Keep, Shorter, Rest only); on this branch 7/7 pass in both zones.

Full unit suite (`test:unit`, 491 files, Dubai), base vs branch run side by side on a shared, loaded Mac:
base 480 pass, branch 484 pass. Files failing on the branch: `platetrack`, `foodvoice` (time-outs, also at base),
`domaintrain-training`, `domaintrain-perf` (speed budgets, also at base), `foodtext`, `urdu-address` (pass on rerun),
`remember` (one assertion expected all three "Help me decide" questions at once: changed on purpose with a dated
comment, invariant kept; now 73/73 in both zones). Base-only failures (`photoserver`, `security`, `voicefood`,
`foodclaude`, `voicetier`, `gemini-photo`) passed on the branch, so they are load-related.
24 related suites rerun on the final head in both zones: all pass (48/48 runs).

Existing browser tests run one at a time on the branch, both zones: something-changed, home-first-screen,
todaycard-ui, trainask-ui, retention-1215, goal-present-1218, rehab-journey, onboarding-ui (41), signup-short,
coach-intel-milestone (30), helpnow-ui, mood-ui, bloodsplan-ui — all pass. `todaycard-ui` (4) and `retention-1215` (1)
failed on the first pass and led to the two follow-up fixes noted under 05 and the barrier pacing [J] below.

## Files changed

`js/plan-change.js`, `js/activity-gate.js`, `js/personal-model-app.js`, `js/personal.js`, `js/sessioncap.js`,
`js/barrier.js`, `js/barrier-ui.js`, `js/todaycard.js`, `js/homeplan.js`, `js/app.js` (todaySession date, coach lock
into the change sheet, `day` on apply, time-per-day map, Home reason from the card's decision, one post-set-up
destination), `js/talk.js`, `js/talk-ui.js`, `js/helpnow.js`, `js/helpnow-ui.js`, `js/moodui.js`, `js/mind-adapt.js`,
`tests/journey-plans.test.mjs`, `tests/journey-plans-ui.cjs`, `tests/remember.test.mjs` (one dated assertion),
`package.json`.

Migrations: none. No stored shape is removed: old `planChange` entries (display-date ids, no `day`), a numeric
`plan.minutes` and mind-adapt entries with only `used` are all still read.

## Judgement calls [J]

- Post-set-up order: injury check → the person's explicit set-up choice → sport set-up → posture → home. The injury is
  first because rehab opens with its symptom check. Previously the last timer won, so this is a choice, not a restoration.
- "Helpful" is only the person's own "Better"; "About the same" and "Skip" are unknown, never counted either way.
- New app text (British English, no banned words): "Calm is your focus today.", "Your check-in says recover today.",
  "Today's session is done. Winding down helps recovery.", "Add each meal when you eat, and today's totals stay right.",
  "Thanks. One more question.", "Thanks. You have thought it through; the choice is yours.", "Don't suggest this",
  "Okay. It won't be suggested again. Turn it back on in Help now."

## Not done / not verified

- Checks 06–25 belong to other helpers and are untouched.
- [J] "What got in the way?" and "Welcome back" honour every switch (off, muted, just listen, day one) but keep their
  own stricter pacing instead of the shared one-a-day/one-a-week pacing (found by `tests/retention-1215.cjs`: a Home
  "later" question shown earlier the same day hid the barrier question for up to a week). Showing them still uses up
  the day's allowance. The follow-ups ("Does it keep happening?", "What would you change?") take the full allowance.
- Not run on a real phone.

## Needs QK

- Confirm the post-set-up order above.
- Confirm that "What got in the way?" and "Welcome back" may show on a day another optional question was already shown
  (current: yes, they use their own pacing; the person's switches always apply).
