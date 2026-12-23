# Feature inventory: notes

Written 23 December 2026. Goes with `feature-inventory.csv` in this folder.
Read-only work. No code was changed. No tests were run.

## How I traced

1. Read `CODE-BRIEF.md`, section 01 (points 5 to 7), sections 03 and 04, and Appendix A of the master prompt.
2. Read `docs/audit/2026-12-22/MASTER-REPORT.md` and `FIXES.md` in full. Used the six numbered audits and the fixes files by search, for their file-and-line leads.
3. For each group: found the visible control in `index.html` or `coach.html`, then the handler in `js/app.js` (by function name and line, not by reading the whole file), then the owning module's exports, then stored keys where they showed.
4. Checked every evidence reference by script: the file exists and the line number is inside it. Checked every test name against the `tests/` listing.
5. Did not open a browser or a phone. "Reachable" here means a visible control and a handler exist in code. It does not mean I watched it work.

Limits, plainly:

- Most rows are traced from the control to the module's exported functions. Save, reload, sync, undo, export and delete were traced only where the row says so. Where a key name was not seen it says "key not traced".
- Some labels are drawn by modules at run time. Where I did not open that code the row says "label not quoted".
- `docs/roadmap/feature-flow-comparison.md` does not exist in this tree. It is only named in a comment in `js/localnotify.js`.
- `docs/launch/flags.md` is out of date (see flags below).
- **The tree moved while I worked.** Other helpers were editing the same worktree. `js/app.js` grew from 9,480 to 9,505 lines during the session, and `js/decision.js` went from unused to imported. I re-anchored every `js/app.js` reference at the end and checked each one lands on the intended line. References in other files were checked for existence and spot-checked. Expect small drift again once the lead commits.
- Uncommitted at the end: edits to `index.html`, `js/app.js`, `js/brain-today.js`, `js/changed-ui.js`, `js/cycle-care-ui.js`, `js/feedback.js`, `js/foodtext.js`, `js/owner.js`, `js/store.js`, `js/train-guard.js`, `sw.js`; new files `js/decision.js`, `js/decision-ui.js`, `js/assistant-policy.js`, `js/condition-alias.js`, `js/hygiene-guide.js`, `js/skin-compare.js`, `js/skin-entry.js`, `js/skin-entry-ui.js` and some tests. The six new files after `decision-ui.js` appeared late and are not in the inventory.

## Counts by status

103 rows: 84 historical groups, 8 extra features (N01 to N08), 11 retired or duplicated routes (R01 to R11).

| Status | Rows |
|---|---|
| partial | 67 |
| working-reachable | 22 |
| prototype | 5 |
| dead-path | 4 |
| flagged-off | 2 |
| unverified | 3 |
| broken | 0 |
| missing | 0 |

By action: keep 52, integrate 14, simplify 10, repair 9, connect 7, defer 7, build 2, retire 2.
By release decision: internal-testing 41, professional-review-required 25, limited-pilot-candidate 16, verification-required 16, withheld 5.

"partial" is the honest default. It covers three different things: a feature that works but depends on a server or key I could not exercise; a feature whose medical rules wait for a clinician; and a feature I traced only part of the way. The `remaining_gap` column says which.

No row is marked "broken" because I ran nothing. Two browser test files are recorded as still failing on 23 Dec (`FIXES.md` lines 112 and 113): `first-screens` (rest-day button 3 px under the tab bar at 375 by 667) and `ease-ui` (Mind screen 3.2 screens tall against a limit of 2.5). Those sit in rows 01 and 03.

## Reconciling the historical numbers

All four historical numbers matched the code exactly at my first count, using the repository's own audit tools. A second run at the end of the session gave slightly higher figures because other helpers had added markup and routes in the meantime.

| Historical | First count | End of session | Method |
|---|---|---|---|
| 38 client screens | 38 | 38 | `parseControls('index.html','client').sections` |
| 18 coach sections | 18 | 18 | `parseControls('coach.html','coach').sections` |
| 587 static controls | 587 (519 client + 68 coach) | 588 (520 + 68) | `parseControls(...).controls` for both pages |
| 420 route references | 420 | 436 | `buildRouteGraph().edges` |

Command (writes nothing; run from the repository root):

```
node --input-type=module -e "
const inv=await import('./tools/ux-audit/inventory.mjs');
const rg=await import('./tools/ux-audit/route-graph.mjs');
const c=inv.parseControls('index.html','client'), k=inv.parseControls('coach.html','coach');
console.log(c.sections.length, k.sections.length, c.controls.length, k.controls.length,
  c.controls.filter(x=>x.hiddenAncestry).length, rg.buildRouteGraph().edges.length);"
```

Cross-checks by plain search:

- `grep -cE '<section[^>]*class="[^"]*\bscreen\b' index.html` gives 38.
- `grep -oE '<(button|input|select|textarea|summary|a)\b' index.html | wc -l` gives 520 at the end of the session, the same as the parser. The same search on `coach.html` gives 68.

Detail:

- Client screens: today, train, food, brain, reader, quran, report, board, hybrid, perflab, lab, skin, skinroutine, skincheck, braincheck, senses, hearing, gut, hair, scalp, longevity, bloods, help, talk, family, genes, bodycomp, sleep, fitage, vitals, calm, cycle, gait, combine, scan, rehab, workout, progress.
- Coach sections: cdLogin, cdMain, cdTriage, cdAlerts, cdToday, cdWeek, cbTeamCard, ccInboxCard, ccSettings, cdBroadcast, cdBulk, cdDesk, cdMenus, cdAccuracy, cdBoard, cdSquad, cdPerfLab, cdMoveQueue.
- Client controls by tag at the first count: button 318, input 106, select 42, summary 41, a 11, textarea 1. **243 of the 519 sat under a hidden ancestor** (244 of 520 at the end). A static control is not a released feature.
- Route edges by kind at the first count: js-call 112, js-object-go 108, template-data-go 63, back 32, href 24, data-go 23, js-onclick 15, deep-link 15, notification 12, tab 5, template-data-tabgo 4, view 3, data-tabgo 2, scroll 2. 352 point at a screen; none is unknown.
- Against the 18 December snapshot in `docs/review/ux-audit-2026-12-18/coverage/`: 37 screens then, 38 now (genes and sleep added, health removed); 15 coach sections then, 18 now (cdTriage, cdBulk, cdDesk added); 558 controls then, 587 now; 362 edges then, 420 now.
- Screens with a single inbound link: `lab` (index.html:262), `sleep` (index.html:94), `genes` (js/biology.js), `scalp` (js/hair-ui.js). `hybrid` and `workout` are reached only from handlers in `js/app.js`.
- Many controls are drawn by modules at run time and are in none of these counts.

## Feature switches and their defaults

Off or empty today:

| Switch | File | Value | Effect |
|---|---|---|---|
| `LG_FLAGS.specialist` | js/lg-flags.js:6 | false | "DNA and specialist reports" fold hidden |
| `LG_FLAGS.recoveryShadow` | js/lg-flags.js:6 | false | shadow recovery figure hidden |
| `cycleTracking` | js/cycle/flags.js | false per person | Cycle is on only for a woman 18+ who says yes |
| Cycle research flags | js/cycle/flags.js:53 | need research permission | research features off without it |
| `SERVER3D_CONFIG.feature` | js/server3d.js:10 | false, endpoint empty | no server 3D analysis |
| `VOICE_CONFIG.endpoint` | js/voicecloud.js:19 | empty | no cloud speech-to-text |
| `CHAT.endpoint` | js/cloud-config.js:24 | empty | chat runs as a preview on the phone |
| `PUSH.vapidPublicKey` | js/cloud-config.js:18 | empty | no closed-app web push |
| `ENTRY.publicBase` | js/entry-links.js:17 | empty | invitation links off |
| `PHOTO_CONFIG.searchEndpoint` | js/foodphoto.js:20 | empty | no FatSecret live search |
| `STAFFING` | js/talk.js:26 | null | no promised response time from a person |
| Clinician registers `REVIEWED` | js/skin-rules.js, js/train-guard.js, js/nutrition-conditions.js, js/bloods-rules.js, js/cycle-care.js:22 | empty | medical rules stay in the unreviewed tier |
| Retired | js/proto-flags.js:36 | `atlasV2`, `skinTissue3D` | names only |

On by default:

- `js/launch-flags.js:27` LAUNCH_FLAGS: usageEvents, entryLinks, scoringV2, shortPlan, studioShell all true; render3d follows MOVEMENT_FLAGS.anatomyViewer. Stored in `shred_launch_flags_v1`.
- `js/proto-flags.js` PROTO_FLAGS: heartIllustration, listeningPractice, scalpScanner, libraryGaps, bodyReview, twinLab, viewerLarge, kneeModel, homeCalendar all true. `bodyReviewOn()` is false for under-18s. Stored in `shred_proto_flags_v1`.
- `js/move-contract.js:25` MOVEMENT_FLAGS: setReview, cueCoach, planLedger, anatomyViewer, bodyTape, rehabGuard, sportPriority, pairCapture, videoRir, rehabResults, athleteReceipt all true. Stored in `shred_move_flags_v1`.
- `js/lg-flags.js:6`: overview true. `?lgPreview=1` turns all three on for one load.
- `js/cycle/flags.js`: phaseEducation, patternInsights, premenstrualPatterns, learnedSleepTiming, symptomForecast, quickSuggestions, sensorPrompts, lhTests, energyTraining, companion, pregnancyMode, midlifeMode, comfortSuggestions, temperatureEstimate, planAhead, temperatureResearch all true behind cycleTracking. Stored in `shred_flags_v2`.
- Others: JOINT_FLAGS (oxfordScores, fraxWording, functionRating), IMAGING_FLAGS (imagingReport, scanRules), ADAPT_FLAGS.useOutcomes, LEARN_FLAGS (enabled, shadow, suggest), ORGAN_FLAGS.organViews, ASK_FLAGS.weekly, DEPTH_FLAGS (depthCapture, depthPortion), GUT_FLAGS.digestionView, GUIDE_FLAGS.gutGuide, BOWL_FLAGS.myBowl, SPONSORED_OWNER_SWITCH (js/beauty/evidence.js), `DEEP_CONFIG.feature` true with a server address set and the access key held on the phone (js/deep-config.js:2).

Things to note:

- Nearly everything is on, including nine switches in a file named for prototypes. On does not mean ready.
- `MOVEMENT_FLAGS.rehabGuard` is true but nothing reads it and nothing imports `js/rehab-guard.js`.
- `pregnancyMode` and `midlifeMode` are on while their modules mark themselves "awaiting_clinician_review".
- `docs/launch/flags.md` says each default is the behaviour from before the switch existed. That no longer holds for studioShell.
- A comment in `js/hair-ui.js:12` says the scalp scanner is off by default. The flag is on.

## Duplicated paths

| What | Where | Row |
|---|---|---|
| Two readiness deciders, both run daily | js/app.js:1092 to 1094 with js/personal.js and js/load.js; js/brain-rules.js with js/brain-today.js | R01 |
| Rehab guard built, not wired | js/rehab-guard.js:16; sw.js:293; js/move-contract.js:31 | R02 |
| Two chats | "Talk to QK" (js/talk-ui.js) and "Chat with Muhammad" (js/chatui.js, js/chatbot.js) | R03 |
| Two learning cores | js/learn.js family; js/personal-model.js family | R04 |
| Longevity built three times | js/longevity-ui.js; lghome and lgnext; js/lg-core.js, js/lg-model.js, js/lg-ui.js | R05 |
| Two blood plan modules | js/bloodsplan.js; js/bloods-report-plan.js | R06 |
| Home decided in several places | js/todaycard.js, js/homeplan.js, js/homecontext.js, js/brain-today.js, and new js/decision.js with js/decision-ui.js (wired during this session, uncommitted) | 04, N08 |
| Two period records; two mood logs | S.food.periods and the encrypted Cycle store; Mind face and Cycle "Mood" | R10 |
| Two diaries of the same thing | none found for food; one diary, `S.food.log` | |
| Two routers | none. Classic and Studio shells share `tab()` at js/app.js:622. Old names are aliases | R08 |
| Two recovery figures | weekly Recovery score; shadow recovery behind a flag that is off | 48 |
| Repeated rows on Training | three to Rehab, two to Combine, three labels for two labs | R11 |
| Watch app and bridge, source only | native/ios/WatchBridgePlugin.swift:11; native/watchos/README.md:3 | R09 |

## The ten rows I am least sure about

0. **N08 One dated decision.** It was being wired by another helper as I finished. I recorded where it connects and stopped there.
1. **N07 Guided classes.** Class functions exist in `js/app.js` (4117 to 4191). I did not find which control opens them.
2. **58 Research permission.** I saw the flags and a test. I did not open the Cycle screen code, so no label is quoted and withdrawal is not confirmed.
3. **43 Import and identity.** I did not find the check that a report belongs to this person.
4. **33 Oil, sugar and sharing.** Sharing is traced. Oil and sugar controls were seen only in a file comment.
5. **60 Pregnancy and midlife.** Flags are on, modules say they await review. I did not see what a user is shown.
6. **10 and 11 Review my body, Time and body views.** Traced to the twin modules and the consent rule. Not seen on a phone; 3D assets not checked.
7. **R04 Two learning cores.** `js/learn.js` itself was not opened; overlap is inferred from the two families of files.
8. **R05 Longevity three times.** I did not trace which older parts still draw.
9. **02 Health and age.** The beginner-protection fix is recorded in the fixes file. I did not re-read the code.
10. **36 Barcode and labels.** Barcode is traced. The label-reading entry point was not found in static markup, though a native TextScan plugin is called from three places.

Also uncertain in general: every row whose `release_decision` is verification-required depends on a live server, a key or a real phone that I was told not to use.
