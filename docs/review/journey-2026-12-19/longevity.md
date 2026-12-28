# Journey brief, 19 Dec 2026 · Longevity and data sources

Branch `claude/j-long`, from `claude/journey-1219` at 22d27c26 (sw.js CACHE v307, not bumped).
Scope: acceptance checks 11, 18, 19, 20 and 21, and the feature-table rows for Sleep and wearable recovery,
Pulse/HRV, Longevity/Fitness age, Cycle and life stage, Hair and scalp, Bloods and Family history.
The Senses rows in `js/lghome.js` (checks 16–17) belong to j-trust: this branch touches only the Cycle row,
`whatChanged` and nothing in `startHere` or the Senses row.

## Acceptance file (QK-Client-Journey-Checks.mjs, unchanged)

| Zone | Before (22d27c26) | After (this branch) |
|---|---|---|
| Asia/Dubai | 3 pass · 25 gaps | 8 pass · 20 gaps (11, 18, 19, 20, 21 now PASS; controls 26–28 PASS) |
| Asia/Karachi | 3 pass · 25 gaps | 8 pass · 20 gaps (same) |

No other check changed state. The remaining 20 gaps belong to other helpers.

## Findings

| # | Finding | Reproduced? | Before | Fix | After | Test |
|---|---|---|---|---|---|---|
| 11 | Approving a Performance Lab sample dropped its "sample" marker; the approved sample then stood the app's own correctives down (coach cover), counted as progress, and the athlete screen said "Sent to your coach for review" even in cloud mode, where a sample never leaves the phone | Yes, check 11 GAP: `labelledSample:false, coachingSuppressedFor:["asymmetry"]` | Sample looked real after approval | `js/perflab.js`: `isSample()`; `athleteVersion` keeps `sample:true`; `coachCovers` and `athleteProgress` ignore samples; demo-club tests carry the marker; `SAMPLE_LINE`. `js/perflab-ui.js` shows "Sample saved on this phone only. It was not sent to a club coach." after a sample | PASS; a real approved programme still covers its weak links and counts as progress; a newer sample never hides an older real programme | tests/journey-longevity.test.mjs (14 checks), tests/journey-longevity-ui.cjs, tests/perflab.test.mjs (fixture changed, see below) |
| 18 | Home's Sleep tile read typed hours only, so seven recorded nights showed "–" and "Enter your hours…" | Yes, check 18 GAP: `home:"–"` | Device wearers had to re-type | `js/daily-inputs.js` `sleepWindow()`: one figure per wake day for the last 7 days; recorded nights count; typed hours win on their own day (the morning card pre-fills the device figure and says "Change it if it's wrong", so a typed figure is a correction); never added; 2 days needed. `js/brain.js` uses it (Brain score sleep habit and `detail.sleep`). `js/homecard.js` names the source (device / typed / both), coverage ("7 of the last 7 nights") and the correction route | PASS; manual-only, device-only, overlap (6 + 8 → 7, not 14), stale (>7 days → none) and empty cases checked | tests/journey-longevity.test.mjs (11 checks), tests/journey-longevity-ui.cjs |
| 19 | Longevity listed a Cycle row although `prefs.cycleHidden` was set; Me and the sign-up offer used their own copies of the rule; the Home card ignored it | Yes, check 19 GAP: `rowVisible:true` | Three separate rules | New `js/cycle/visibility.js` (in sw.js SHELL): `cycleHidden`, `isMinor` (age or under-18 band), `cycleAllowed`, `cycleOffered`, `cycleRowShown`, `cycleHomeCard`. Used by `js/lghome.js records()` and `js/app.js` (Me entry, sign-up offer, Home card). "Hide details on Home" (`qk_cycle_home_discreet`) stays a separate, Home-only choice | PASS; hidden feature: no row, no Me entry, no Home card, data untouched. Details hidden on Home: row and card stay. Under-18 by age or band and men: no row | tests/journey-longevity.test.mjs (12 checks), tests/journey-longevity-ui.cjs |
| 20 | A saved crown photo did not count as Hair activity ("Not checked yet") | Yes, check 20 GAP | Photo invisible in Longevity | `js/biology.js hair()`: the tile date is the newer of comb count and scalp photo; the sub-line says e.g. "Crown photo 2 days ago"; no value, no direction from photos; comb-count direction unchanged and `changeAt` keeps "What changed" between the two counts | PASS | tests/journey-longevity.test.mjs (5), tests/journey-longevity-ui.cjs |
| 21 | One watch resting rate and one camera pulse made an "up" heart trend ("Apple Health and the phone camera") | Yes, check 21 GAP: `direction:"up"` | Mixed methods compared | `js/biology.js heart()`: each reading has a series (`phone:<source>` or `device:<sourceName>`); a direction only within one series; a new sensor starts a new baseline; `source` names the latest reading's method. `js/lghome.js whatChanged` dates a change by the compared readings (`changeAt`), not by newer unrelated records | PASS; two camera readings and the same watch twice still give a direction | tests/journey-longevity.test.mjs (6), tests/journey-longevity-ui.cjs |

### Changed test assumption

`tests/perflab.test.mjs`: the approval and progress checks used `sampleResult()` as if it were a real server
result. A sample now earns no progress by design, so those two fixtures strip the sample marker (as a real result
would have none). Dated comment "19 Dec 2026 (journey brief check 11)". Every invariant (approval rules, athlete
sees approved versions only, progress from approved tests only) is kept; the sample side is tested in
tests/journey-longevity.test.mjs.

## Feature-table rows

| Row | Decision | Evidence |
|---|---|---|
| Sleep and wearable recovery | **Fixed** for Home and the Brain score (latest reliable duration, source, coverage, correction, never added). Split sleep, shift sleep and the time zone of the night were already handled by `sleepByWakeDay`; subjective sleep quality (`sleepQ`) is untouched and separate | Finding 18 |
| Pulse, HRV and body check | **Fixed**: latest reading, method in `source`, comparison only within method and sensor. HRV stays beside the pulse, not compared across methods | Finding 21 |
| Longevity, Fitness age and body trends | **Kept with evidence / partly fixed**: rows now take their date from their latest eligible event (hair: comb count or photo; heart: pulse or HRV; changes dated by the compared pair). Fitness age already reads confirmed tests only (`visibleTests`). Important follow-up first: readings worth a look already lead via `lgnext.nextStep`; the Senses priority is j-trust's (checks 16–17) | tests/lghome.test.mjs, tests/longevity2.test.mjs pass unchanged |
| Cycle and life stage | **Fixed** visibility and age rules (finding 19) | Finding 19 |
| Hair and scalp | **Kept**: Hair already opens on the "Scan scalp" card with the newest comparable result and one button (hair-ui.js, 19 Dec). Longevity now shows the dated photo (finding 20). **Deferred**: folding the long hair profile into a separate edit flow (a layout change for QK to approve; hair-ui.cjs covers the current layout) | tests/hair-ui.cjs 25/25, tests/scalp-ui.cjs 41/41 |
| Bloods | **Kept with evidence**: a result over 365 days old proposes nothing (`bloodsplan.update`, stale → no actions; urgent still routes to the doctor); a fresh result only *proposes* changes (pending until accepted); report-read values are labelled "Read from your report and confirmed by you" | tests/journey-longevity.test.mjs (2 new checks), tests/bloodsplan.test.mjs |
| Family history | **Kept with evidence**: "You don't know your family history" and "None that you know of" are separate statuses and lines | tests/journey-longevity.test.mjs (1 new check), tests/family.test.mjs |

## Files changed

- js/perflab.js, js/perflab-ui.js
- js/daily-inputs.js (new `sleepWindow`), js/brain.js, js/homecard.js
- js/cycle/visibility.js (new), js/lghome.js, js/app.js (3 lines + 1 import), sw.js (SHELL entry only)
- js/biology.js
- tests/journey-longevity.test.mjs (new, in test:unit), tests/journey-longevity-ui.cjs (new, in test:e2e), tests/perflab.test.mjs
- No Supabase migrations. Rollback: revert the commits on `claude/j-long`; no stored data changes shape (new fields
  `sample`, `changeAt`, `series`, `photoAt`, `detail.sleep` are derived or additive and ignored by old code).

## Tests run (both Asia/Dubai and Asia/Karachi unless noted)

- QK-Client-Journey-Checks.mjs: 8 pass · 20 gaps in each zone (was 3 · 25).
- tests/journey-longevity.test.mjs: 48/48 in each zone.
- Unit, Dubai: perflab, perflab-weaklinks (27), perflab-pairing (97), perflab-server (7), brain, brain-5of5 (67),
  brain-wiring (36), brain-lab, daily-inputs (24), home-order (45), homecontext (23), homeplan (19), scores,
  review-sleep, sleep-observed (45), learning-5of5 (44), mood, daybrain (131), review-mind-2 (49), lghome,
  longevity, longevity2, longevity-5of5 (43), longevity-plan (17), dept-longevity (24), hair, scalp (60), family (29).
  Karachi: syntax (553 files), journey, journeys-gaps, cycle, home-order, homecontext, homeplan, family, health, sw,
  dept-reliability, atlas-retired, owner-guard, launch-flags. All pass.
- Browser, one file at a time: journey-longevity-ui.cjs 12/12 (Dubai and Karachi); perflab-ui 19/19, hair-ui 25/25,
  longevity-layout-1215 all pass, longevity-clinic-ui 24/24, scalp-ui 41/41 (Dubai).

## Not done or not verified

- Monthly report (`brain-report.js`), Mind's Recent changes (`healthhub.js`) and the twin still choose one sleep source
  per period with `pickSleepSource`; they do not yet apply "a typed day corrects that day's device night". Same
  no-adding rule; worth aligning in a follow-up so every surface uses `sleepWindow`'s per-day rule.
- Correcting an *older* recorded night: the morning card corrects last night only; older nights must be corrected at
  the source (Apple Health / Health Connect). The panel says so.
- A person with Cycle tracking on *and* `prefs.cycleHidden` set: the Home card hides, but period reminders follow the
  tracking switch as before. No UI sets `cycleHidden` today (only read); needs a QK decision on where the
  "Hide Cycle" control lives.
- `js/longevity-ui.js` does not pass the tracking flag to `records()` (kept out to avoid clashing with j-trust's
  edits on that line); the row still shows for female profiles, saved periods and legacy `cycle.on`.
- Heart visualisation "clearly illustrative" (heartbeat.js) and hair profile fold: not reviewed here.
- Real-device checks (Apple Health / Health Connect sleep and resting heart rate, a second wearable) not possible:
  synthetic data only. Needs a phone with a watch, and ideally a second device, to confirm `sourceName` arrives.
- Nothing needs a clinician or physio from this change; the Bloods and family rows were only verified, not changed.
