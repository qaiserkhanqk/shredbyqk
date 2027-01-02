# Build ID and launch switches

Department finding R2 (18 Dec 2026). One build identifier for every report, and one switch per launch feature so
each can be turned off on its own. Code: `js/build.js`, `js/launch-flags.js`. Tests: `tests/launch-flags.test.mjs`.

## The build ID

There is one copy: the cache name in `sw.js`.

```js
const CACHE = 'shred-qk-v287';
```

The integrator bumps it once per release (helpers never do). Everything else reads it:

| Where | How it gets the build ID |
|---|---|
| Service worker (website) | uses `CACHE` directly |
| App on the website | `loadBuildId()` reads `sw.js` at start-up; the last value is kept for offline starts |
| App on the phone (Capacitor) | `tools/build-native-web.mjs` writes `www/build.json` from the same line |
| Settings → Diagnostics | "Build" row |
| Recorded sessions and the error log | `build` field on every session and every logged error |
| "Export errors" report | `build` plus the switches in force (`switches`) |
| 100,000-person study | `build` in each run's `progress.json` and in the report heading |

If it cannot be read (first start with no network, or a test page) it says `unknown`. It is never guessed.
`APP_VERSION` in `js/diagnostics.js` is the store version label, not a build ID.

## The switches

Every default is the behaviour the app had before the switch existed. Turning one off changes nothing else.

| Switch | Default | What it turns off | Where |
|---|---|---|---|
| `usageEvents` | on | Counting for measurement: Home visits, card opens, wins seen, lifecycle milestones, quick starts. Nothing new is counted, so nothing new can be uploaded. Records, plans and wins are untouched. | `js/usage.js` |
| `entryLinks` | on | Campaign link previews, the invitation after a workout, and acquisition events. A link still opens the app and its code is still removed from the address bar. The two starts on the first screen stay. | `js/entry-ui.js` |
| `scoringV2` | on | The new leaderboard scoring rule. Hook only: `js/leaderboard.js` (changed separately, `SCORING.v2From`) must read `launchFlag('scoringV2')` and use the previous rule for every week when it is off. Until that line exists, this switch does nothing. | `js/leaderboard.js` (to wire) |
| `studioShell` | **off** | QK Studio preview shell (20 Dec 2026, QK Wellness Lab brief §02.5/§03): Studio look and five destinations (Home, Train, Nutrition, My Health, Coach) on the same routes. Off: the classic app, unchanged; nothing Studio is loaded. `?qkTheme=studio` / `?qkTheme=classic` override it for one page load. Owner/dev preview only until QK approves. | `js/studio-shell.js`, `css/studio.css` |
| `irDailyCard` | on | Injury & Recovery daily card (25 Dec 2026, brief §01): one card with one main action on the rehab screen, number chips with nothing preselected in the two check-ins, and the "Something changed?" and "Why this plan?" sheets. Shows the plan the app already had. Off: the previous rehab screen and sliders. | `js/ir-daily-ui.js`, `js/app.js` |
| `irEpisodes` | **off** | More than one open injury with one combined daily plan. Off because what one injury forbids another is a judgement no clinician has signed. | `js/ir-episodes.js` |
| `irPermit` | **off** | Removal-only filter for recorded restrictions. Off because its exercise lists are judgement no physiotherapist has reviewed. | `js/ir-permit.js` |
| `irRoutes` | **off** | Activating any of the 200 proposed routes. Off because none has a signed clinical record. | `js/ir-catalogue.js` |
| `irSportLoadRules` | **off** | Acting on reported sport load. Off because there are no signed workload values. | `js/ir-load.js` |
| `irService` | **off** | Case states and a named reviewer. Off because no provider is connected; every plan reads "unmonitored". | `js/ir-service.js` |
| `progressTrial` | **off** | One progress line on Home, as an experiment for half of those who qualify (safety brief, phase 10). No screen reads it yet, so on or off nothing changes. Starting it is the owner's decision: `docs/safety-activation/experiment-progress-line.md`. | `js/progress-trial.js` |
| `lgEarlier` | **off** | "Earlier results of the five checks" on Metabolic Health, newest first, with no comparison. Worked out from the one dated history (26 Dec 2026). Fitness checks and blood pressure readings have their own lists on those screens and do not need this switch. Off: the list is not shown and nothing is lost. | `js/lg-ui.js` (`earlierHTML`), `js/lg-history.js` (`metEarlier`) |
| `bioChange` | **off** | Longevity roadmap, 25 Dec 2026. Biological Age: "What changed since your last estimate": which of the nine results pushed the estimate up or down between two tests, from the same equation, with no new number. Off: not shown. | `js/lg-ui.js` (`bioChangeHTML`), `js/lg-core.js` (`bioChange`) |
| `sampleDateFix` | **off** | Longevity roadmap, 25 Dec 2026. "Wrong sample date?" on an open blood report: moves every result of that one sample to the right day; the earlier date is kept as history. Off: no button (the per-result Edit on the Bloods page is unchanged). | `js/bloodreport-ui.js`, `js/bloods-stage.js` (`correctCollectionDate`) |
| `bloodCsv` | **off** | Longevity roadmap, 25 Dec 2026. "Your results as a spreadsheet file" on the Bloods page: a CSV of confirmed results and the lab's own ranges, made on the phone and saved by the phone. Nothing is uploaded. Off: no card. | `js/bloods-ui.js`, `js/bloods-csv.js` |
| `faithReminders` | **off** | 25 Dec 2026 (Pakistan and UAE fit). On: for a member who has switched prayer times on herself, a training reminder that would land on a prayer time (20 minutes), on Friday prayer (30 minutes before Dhuhr to 60 after) or, in Ramadan mode, on iftar (30 minutes before Maghrib to 45 after) goes out when that window ends. The session is not moved. All five lengths are [J]. Off: reminders go out at the times they always did. A member with prayer times off sees no change either way. | `js/reminders.js` (`faithWindows`, `faithShift`), read in `js/app.js` (`faithOn`) |
| `microsSupplements` | **off** | New on 25 Dec 2026 (five-star roadmap, micronutrients): the member's own supplements shown beside the food figures on the "Vitamins and minerals" card, and one line when food and supplements together pass an upper level. Off: the card reads food only, as it always has. Waits for QK. | `js/micros-supp.js`, `js/food.js`, `js/micros-ui.js` |
| `microsGapFoods` | **off** | New on 25 Dec 2026 (micronutrients, second round): on the "Vitamins and minerals" card, everyday foods for the main nutrients the member's 7-day average runs under (below 80% of the reference amount, judgement), with her diet, allergy, halal and condition rules applied. Food only: it never names a supplement. Off: no such block. Waits for QK. | `js/micros-gap.js`, `js/micros-ui.js`, `js/food.js` |
| `microsTrend` | **off** | New on 25 Dec 2026: a "Weeks" view on the card, the last 4 or 12 weeks of the eight main nutrients, one bar a week. A week with fewer than 3 complete food days is left empty. Off: "Today" and "7-day average" only, as before. Waits for QK. | `js/micros-trend.js`, `js/micros-ui.js` |
| `microsPackagedSodium` | **off** | New on 25 Dec 2026: a scanned packaged food's own label salt (as sodium, salt ÷ 2.5) counts in the card's sodium line. The figure is saved on the log entry from 25 Dec whether the switch is on or off; the switch only decides whether the card adds it. Off: the sodium line is as before. Waits for QK. | `js/micros-main.js`, `js/nutrition.js`, `js/food.js`, `js/micros-ui.js` |
| `microsUrdu` | **off** | New on 25 Dec 2026: the card's own lines in Urdu when the member reads the app in Urdu. **The Urdu has not been read by a native reader.** Off: the card stays in English, as before. Waits for QK and the Urdu reader. | `js/micros-ur.js`, `js/micros-ui.js` |
| `microsDoctorTargets` | **off** | New on 25 Dec 2026: opening a nutrient on the card offers a field for the daily target the member's own doctor or dietitian gave her. That row (and the foods block, if on) is then measured against her figure and says so. The app refuses a figure that is far from the general amount (ten times over or under) or above an adult upper level it holds, and asks her to check it. Off: no field, and a saved target is ignored. Waits for QK. | `js/micros-target.js`, `js/micros-ui.js`, `js/food.js` |
| `suppCheckFullFood` | **off** | New on 25 Dec 2026: "Check what I take" would read its "You likely get enough from food" from every recipe ingredient with a figure, not only 10 plain foods. **This changes supplement verdicts (B12, magnesium, zinc), so it must stay off until a clinician has agreed it.** Off: the check is exactly as before. | `js/suppcheck.js`, `js/suppcheck-ui.js`, `js/food.js` |
| `earlySignal` | on | New on 1 Jan 2027, switched on by QK. Two of three night signs (resting heart rate, HRV, wrist temperature) off the member's own normal two nights running: one card on Home offers an easier day. Off: no card. The illness rule is separate and stays. Limits are unsigned: `docs/clinical-review/early-signal.md`. | `js/early-signal.js`, `js/brain-today.js` |
| `render3d` | on | 3D anatomy rendering. Not a new switch: it is `MOVEMENT_FLAGS.anatomyViewer` in `js/move-contract.js`, listed here so there is one list. | `js/move-contract.js` |
| `irLaterEntryPreview` | **off** | Nothing while off. On, the plan screen may *show* (never commit) a later-phase start, and only for a condition with a signed entry table in `js/ir-entry.js`. No table exists, so on or off every plan starts in phase 1. Needs clinician sign-off before it is switched on. | `js/ir-entry.js`, `js/ir-camera-ui.js` |
| `longevityHistory` | on | Saving, correcting and confirming Fitness Age checks (26 Dec 2026). Off: read-only. Saved results and dates stay visible on both screens; the older sum that disagreed never comes back. | `js/lg-ui.js`, `js/fitage-ui.js` |
| `guidedCheck` | on | The goal question and the short guided physical check on the private Longevity screen. Off: not drawn; saved records stay. | `js/lg-physical.js` |
| `guidedWalk` | **off** | The four-metre walk inside the guided check. Off until a clinician has reviewed the self-guided protocol. | `js/lg-physical.js` |
| `irReportText` | **off** | Nothing while off. Adapter for a text reader of report files. No reader is built in, nothing is sent, and its output can never change a plan. | `js/rehab-report-text.js` |

Related 3D switches that stay where they are: `PROTO_FLAGS.heartIllustration` (beating heart during pulse checks,
`js/proto-flags.js`), the organ, digestion and bowl views (`js/gut.js`, `js/bowl.js`, off).
`PROTO_FLAGS.bodyReview` (off) is the "Review my body" page on Progress and the six-cue practice in Mind
(`js/twin/`); off means no module is fetched and nothing is shown or stored. See `docs/twin/INTEGRATION.md`.
**18 Dec 2026: QK switched every feature on** ("switch on each and every feature of the app"; see docs/twin/LAB-REPORT.md, "Update").
Laboratory switches (18 Dec 2026, now on, owner preview card can turn each off): `PROTO_FLAGS.twinLab` (timeline, before/after, muscle
map, joined-up week, story and brain regions inside Review my body; needs bodyReview; lab code fetched only when on),
`kneeModel` (articulated knee drawing on knee rehab plans; needs physio review), `viewerLarge` (larger anatomy viewer
with views, report view and full screen) and `homeCalendar` (this week under the date on Home). See `docs/twin/LAB-REPORT.md`.

**Not a switch, on purpose:** the under-18 gate on the blood screens (`js/bloods-age.js`, 25 Dec 2026) is a safety gate.
It is always on and cannot be turned off from here.

**Switching a Longevity switch on (QK's decision):** set it to `true` in `LAUNCH_FLAGS` in `js/launch-flags.js`, run
`node tests/launch-flags.test.mjs`, `node tests/lg-history.test.mjs`, `node tests/bloods-csv.test.mjs`,
`node tests/bloods-datefix.test.mjs` and `node tests/lg-buildout-ui.cjs` (three of their checks assert "ships off" and
must be updated with a dated note in the same change), then release as usual. To try one on a single phone first:
`localStorage['shred_launch_flags_v1'] = '{"lgEarlier":true,"bioChange":true,"sampleDateFix":true,"bloodCsv":true}'`.

### Testing on one phone

`localStorage['shred_launch_flags_v1'] = '{"entryLinks":false}'` turns a switch off on that phone only (owner testing,
never synced). For `render3d` use `localStorage['shred_move_flags_v1'] = '{"anatomyViewer":false}'`.

## Rolling back

Each switch is a constant. Rolling one back is a one-line change and a normal release:

1. Change the default in the file named below.
2. Run the unit tests (`npm run test:unit`) and `node tests/launch-flags.test.mjs`.
3. Bump `CACHE` in `sw.js` (integrator), deploy the website, and for the phone app run
   `node tools/build-native-web.mjs`, `npx cap sync`, then build.
4. Check Settings → Diagnostics shows the new build and the "Export errors" file lists the switch as off.

**Roll back `usageEvents`:** `js/launch-flags.js`, set `usageEvents: false`. Counts already on phones stay there
and nothing new is added. Turn it back on with `true`; counting resumes from that moment.

**Roll back `entryLinks`:** `js/launch-flags.js`, set `entryLinks: false`. Links already shared still open the app,
just without the preview card. Nothing a person has done is lost.

**Roll back `scoringV2`:** `js/launch-flags.js`, set `scoringV2: false`. Effective only once `js/leaderboard.js`
reads the switch (see above); check the leaderboard tests before relying on it.

**Roll back `studioShell`:** it ships off. If it was turned on by default later, set `studioShell: false` in
`js/launch-flags.js`; a phone with a saved owner switch keeps its own value (clear `shred_launch_flags_v1`).

**Roll back `lgEarlier`, `bioChange`, `sampleDateFix` or `bloodCsv`:** `js/launch-flags.js`, set it back to `false`. The
screen returns to what it was. Nothing a member saved is lost: the dated rows behind `lgEarlier` stay on the phone, a
sample whose date was corrected stays corrected (the earlier date is in its history), and a file already downloaded is
the member's own copy.
**Roll back `faithReminders`:** it ships off. If it was turned on later, set `faithReminders: false` in
`js/launch-flags.js`. Reminders already scheduled on a phone are replaced the next time the app is opened.

**Roll back `render3d`:** `js/move-contract.js`, set `anatomyViewer: false` in `MOVEMENT_FLAGS`. The 3D buttons and
replays disappear; the 2D screens and all numbers are unchanged.

**Roll back a whole release:** redeploy the previous commit. Its `CACHE` value differs, so phones replace the
offline copy on their next open and every report afterwards names the older build.
