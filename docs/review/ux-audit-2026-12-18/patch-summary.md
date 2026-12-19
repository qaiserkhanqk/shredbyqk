# Patch summary: overnight UX audit, 18–19 December 2026

All changes are on the local branch `claude/ux-audit` (cut from `6d018ef4`). Not pushed, not merged into `claude/integrate`, as the brief asked. Every helper branch was merged in with a merge commit, so each area can be reverted as a whole (`git revert -m 1 <merge>`), and inside each area every fix is its own commit (see the helper write-up).

## By area

| Merge / commit | Area | Files | Risk | Rollback |
|---|---|---|---|---|
| `db2be278` merge ux-nav | Back labels from one title map; in-memory origin trail (ids, scroll, focus selector, picked day only); shared-screen lit tab; Cycle Back; exactly one `aria-current="page"`; calendar `aria-pressed`; Home week for run-only plans; page-target guard (unknown ids open Home); lazy-screen Retry/Back; swipe closes an open sheet first | js/app.js, js/healthhub.js, js/backnav.js, index.html | Medium: touches the router. 73 browser checks + existing nav tests pass. | revert the merge, or the single ux-nav commits |
| `59e9009e` merge ux-food | macros bar guard (Nutrition open, summary scrolled away, no field focused); calorie-free mode on Nutrition (calendar aria, bar, portion sheet); Undo on remove; double-tap guards on Add, "Ate it", supplements; mic-refused message; 44 px targets; one duplicate CSS block removed | js/food.js, js/nocal.js, css | Low–medium. food.e2e 261/261. | revert merge (revert 67753237 and 4aa5aac1 together) |
| `023041f0` merge ux-specialist | Help now on every Mind step; hearing test sound stops on leave/background, interrupted run unscored; no streak line on a hard day (`distressed()`); weekly report no invented win; Cycle-off wording by eligibility; senses partial answers; coach heading; vitals wording | js/brainui.js, js/braincheck-ui.js, js/hearing-ui.js, js/mood.js, js/report.js, js/senses-ui.js, js/cycle/ui.js, coach.html | Low. `distressed()` thresholds are a [J] item needing clinical sign-off. | revert merge |
| `2c265882` merge ux-journeys | double-tap guard on a set's ✓; pain help line outside the "Change programme" fold; 44 px Talk to QK and Me rows; header/tabs cap their size at large text; Mute `aria-pressed`; Me account links (Data sources, Back up, Delete); test key moved under diagnostics; wipe card renamed | js/app.js, index.html, css | Low–medium (header size cap is a visual change at large text only). | revert merge |
| `1d10cc8a` merge ux-coverage | audit tooling only (`tools/ux-audit/*`, `tests/ux-audit-runtime.cjs`, `npm run audit:ux`) | tools, tests, docs | None for the app. | revert merge |
| `e9d02cbb` | Home honours a sign-up "Hide calories" choice; toast is `role="status"` `aria-live="polite"`; vitals failure wording; sheet Back 44 px | js/app.js, index.html, css | Low | revert commit |
| `342ca60d` | emergency call rows wrap at 200 % text; `scroll-padding-bottom` so focused controls clear the tab bar (fixed 255 findings) | css | Low | revert commit |
| `d7575eb8` | Back trail pops only to a real parent (data-back chain); a forward tap to a screen seen earlier is a new step | js/healthhub.js, js/app.js | Low; fixes two round-trip P1s the audit found after the ux-nav merge | revert commit |
| `bfa27e95` | visible focus ring on the Home tab, Talk to QK and the chat button | css | Low | revert commit |
| test-only commits | phonefix tile list (gut), nutrition-layout Undo timing, audit accepts Me as current page | tests | None | revert commit |

## Cache and migrations

- **No database migration** in the UX audit work.
- **Service worker:** no new `js/` file, so the shell list is unchanged. `CACHE` was **not** bumped on this branch (the brief said no release). When QK approves merging it into `claude/integrate`, bump `CACHE` one above the integrate value (v305 at the time of writing), or phones keep the old screens.
- Feature flags, clinical rules, safety holds, scoring, privacy choices and paid access are unchanged.

## Not in the default experience

- No redesign was started. The legacy Health hub section is kept (unreachable, [J]).
- Icon-only tabs at large text were not built ([J] alternative to the size cap).
