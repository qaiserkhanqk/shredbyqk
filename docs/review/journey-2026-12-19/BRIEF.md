# QK • Make every client journey simpler
## Implementation brief for Claude Code  |  19 December 2026

Read this entire prompt, including the test code at the end. Implement the changes locally and verify them. Continue beyond the audit through fixes, regression tests, simulation and a final evidence report.

Work in qaiserkhanqk/shredbyqk. Begin with the current descendant of [claude/final-brief at 74e95c67](https://github.com/qaiserkhanqk/shredbyqk/tree/74e95c67e1db227ac9ee0a35b956a16b7d686632), the v306 reference reviewed here. Check the active branch, SHA, worktree and cache version first. At audit time claude/integrate was [bc81e98d](https://github.com/qaiserkhanqk/shredbyqk/tree/bc81e98d74e2ee662a6ae853900ebc4ac935b818), v304. Preserve any newer work. Recheck every claim against the active source. If branches have diverged, use a clean local worktree based on the current containing branch and document what differs. Never silently replace a newer implementation. Implement and test in small reversible changes. Do not push, deploy, migrate production data, contact clients, enable paid services or activate experimental health features.

The two outcomes are a shorter journey for clients and better decisions from the features already available. Retain Training, Nutrition, Home in the middle, Longevity and Mind. Preserve the optional daily name of Allah at the top of ordinary Home, the Training calendar, quick start without an account, manual alternatives, private tools, accessible help, device-independent use and the full scorecard. Do not bring back Atlas. Put complex analysis behind the action it informs. Keep each personal recommendation traceable to a fact the client can inspect or correct.

### How to use the evidence

The final section contains a runnable test file. Extract its JavaScript block unchanged as `QK-Client-Journey-Checks.mjs` beside package.json. Run both time zones before editing and after each change. Archive the original output. Baseline on v306 was 25 gaps and three passing controls in each zone. The 25 were deliberately selected after source inspection. They represent proposed expectations and discrepancies, not a random test sample, incidence estimate, or 25 independent production incidents. Some checks mirror the old caller. If you fix a caller, verify it through its real UI path and retain a legacy-input test. Do not weaken a safety rule, delete a red test or manufacture a passing result. Where a product decision changes an existing test, preserve its valuable invariants and state the changed assumption.

The audit verified the contents of all 547 files under js/ by Git blob ID, reviewed selected source paths, the repository’s [saved layouts](https://github.com/qaiserkhanqk/shredbyqk/tree/74e95c67e1db227ac9ee0a35b956a16b7d686632/docs/review/final-2026-12-19/shots) and [runtime ledger](https://github.com/qaiserkhanqk/shredbyqk/blob/74e95c67e1db227ac9ee0a35b956a16b7d686632/docs/review/final-2026-12-19/ux-coverage/coverage-ledger.md). The ledger exercised 805 client controls across states and sizes. Of these, 352 fell below the app’s 44 px design target on at least one dimension in at least one configuration. This does not make them all accessibility failures. The sweep measured visibility and tapped navigation selectively. It did not exercise every save, deletion or camera action. A fresh interactive browser run and physical device checks were unavailable in this audit. The examples below use synthetic data. No retention lift, camera accuracy, clinical efficacy or release readiness is inferred.

## 1. Start with the contradictions

Implement these before making any suggestion more prominent. Paths below are relative to the repository, under js/ unless indicated otherwise. Numbers map to the runnable checks.

| Priority · checks | Reproduced behavior and code to inspect | Required behavior and integration test |
|---|---|---|
| First · 10 | rehab-guard.js 115–125 blocks progression while activity-gate.js 58–75 permits exercise with the same urgent flag. app.js 5125–5160 and 5319–5341 handle acknowledgement and plan creation. | Reuse the reviewed unresolved restriction across intake, Home, Training, reminders, deep links and assistant. Acknowledgement alone cannot clear it. Preserve draft, existing help and correction. Test restart, offline and appropriate resolution. |
| First · 16–17 | senses.js 52–55 recognizes an emergency answer. lghome.js 29–43 and 69–83 can put Fitness age first and label the flagged record unchecked. longevity-ui.js 87–97 renders both. | Prioritize the existing urgent route without deferral. Use last answered date. An answered, unresolved state survives reload. Changing a mistaken answer must recompute consistently. Keep private details off shared surfaces. |
| First · 12–13 | dietplan.js refAllowed rejects excluded foods. gutguide.js 189–204 and 232–255 can still offer nuts, dahi, atta or lassi. index.html promises exclusions in onboarding. | Filter named ingredients, composite recipes, fallback text and swaps before display and on Apply. No verified option means no suggestion. Preserve free recording of actual intake. Test each exclusion, their intersection and unknown ingredients. |
| First · 14–15 | supplements.js 67–87 and 467–480 disagree about eligibility for a minor identified by age band and a breastfeeding profile. The helper emitted dose fields. This test does not prove a client saw them. | Share one eligibility check across Nutrition, checker, chat, coach suggestions and labs. Explicitly withhold restricted or uncertain personalized dose output. Keep the record and existing warnings. Verify rendered output, including age-only and band-only profiles. |
| First · 11, 19 | perflab.js approval loses a sample marker and creates coach coverage. lghome.js records can surface a Cycle row with the internal cycleHidden preference set. | Demo data must carry its origin through approval and never suppress real prompts, earn credit, upload as real or imply delivery. Use the same feature-visibility and consent rules everywhere. Test hiding the feature separately from hiding its details only on Home. |
| Next · 01–03 | app.js 915 and 6186–6198 passes a display date to plan-change.js 45 alongside ISO dates. Rest is recorded but a train question remains possible. barrier.js 105–111 and 175–181 commits a 30-minute scalar that personal.js 302 reads as a weekday map. | Normalize legacy dates before comparing. Resolve a dated plan once, including move-in, move-out, rest, cap, availability, coach locks and time zone. Preview and execution must use the same version. Test cross-midnight travel, cancellation, Undo and later sync. A personal rest suppresses prompts and remains reversible. A safety restriction retains its own clearance rule. |
| Next · 04–05 | askbudget.js 28–37 rejects optional requests while barrier.js 239–244 can still ask. today.js 58–61 selects calm, todaycard.js 50–56 switches to food, homeplan.js 64 says nothing was logged, and app.js 6144–6162 binds them. | Make the selected action, label, reason and destination a single decision. Use the same prompt allowance in all optional surfaces. Respect topic mute, global off, day one and listening. Preserve urgent help and client-requested actions. |
| Next · 06–07 | brain-outcomes.js 54–66, 86–93 and 129–136 interprets four unknown lighter days as zero completions. barrier.js 312–316 and membership.js 149–163 produce different Finish effects. | Resolve completion with opportunity.js. Keep missing days unknown and count them separately. One exit operation must retire future commitments, stop routine prompts, save the chosen private summary and preserve access to history from both paths. |
| Next · 08–09 | done-ui.js 71–92 merges workouts by date. volume.js 30–31, 56–59 and 79–85 count days and the entire time span. formscore.js 13–23 and Finish disagree on two unseen reps. | Use durable workout IDs and linked device copies. Distinguish active days and sessions. Use assessed reps only, show coverage and suppress a percentage if coverage is inadequate. Test two sessions, offline duplicates, overnight sessions and unassessed sets. |
| Next · 18, 20–21 | daily-inputs.js 36–70 knows seven device nights. homecard.js 129–135 asks for typed hours. biology.js 28–37 and 50–53 can mix pulse sources or ignore a scalp record. | Share a per-wake-day source policy. Identify source and coverage, support correction, and never add device and manual hours. Separate pulse series by method and conditions. Show a dated scalp record without implying a completed hair assessment. |
| Next · 22–25 | firstaction.js 30,53 accepts a zero portion. store.js 17–39 counts demo days. beauty/patterns.js 47–63 and gutguide.js week() use raw food logs. | Use evidence.js recordWhy, mealSig and sessionIndex at decision boundaries. Exclude invalid, pending, demo, deleted and duplicate evidence. A deliberate non-calorie log may qualify without invented numbers. Keep draft history editable. Recompute affected views after correction. |
| Preserve · 26–28 | Positive controls verify valid input, invalid input and the urgent-plan restriction. | Keep the three controls passing while resolving the discrepancies. Add counterpart cases for valid coach reviews, opt-in, updated preferences, ordinary rest and a normal day. |

### Additional paths to verify through the interface

These follow from code review and targeted helper or handler checks. Do not treat them as observations from live clients.

- Run completion in run-ui.js 252–257 removes the run log on Undo and leaves the sessions entry. Done → Undo → Done should leave exactly one confirmed run. Ask for actual distance or confirm the prescription. Link plan revision, session and event ID.
- food.js 279, 1127–1148 and 2707–2710 can put yesterday’s breakfast in Dinner when copied in the evening. One entry, even a drink, can close a meal. Preserve the source slot unless the client changes it, distinguish logged items from completed meals and never push a skipped breakfast at night.
- food.js 561–578 reads the latest vitamin D value without the freshness rule in bloodsplan.js 135–162. Test confirmed, corrected, removed and 400-day-old records in Food and chat. food.js 635–655 sums a planned supplement list while displaying “today”. Separate projected totals, confirmed intake, skipped and unknown. Preserve warnings after Skip and Undo.
- skincheck-ui.js 103, 321–322, 341, 354 and 380–383 rebuilds photo retention controls on view changes. Verify an explicit opt-out survives zone taps, switching overlays, Back and retry. In scalp-ui.js 212–228, 273–277 and 335 preserve unsaved answers during tone changes. An existing urgent message must never depend on agreeing to save a photo.
- health-ui.js 28–30, 82–89 and 180–191 separates imported data from weights and other workouts. The delete action must state the exact scope and honor it. Offer disconnect, remove imported copies and retain manual records distinctly. Do not claim deletion from the original device store.
- app.js 7122–7131 schedules several post-setup transitions. Resolve one destination after acceptance. Explicit sleep support opens wind-down, sport opens the selected role and rehab resumes the selected area. Safety overrides optional routes. No delayed screen may replace a user’s first tap.
- talk.js 20,77–80 returns three questions despite promising one at a time. Show only the most useful unanswered question. helpnow.js 79–92 and moodui.js 64–74,127 should honor the same declined tool. mind-adapt.js 127–135 must distinguish opened, completed and explicitly helpful.

## 2. The simplest client journey

1. **Arrival.** Keep Try something now, Build my plan and Sign in. A valid invitation previews the exact promised task. An existing plan stays intact unless replacement is explicitly accepted. Keep a guest path even if offline. Never require an account, wearable or report merely to try a basic task.
2. **Try something now.** Make Strength, Easy movement, Quiet break and Log a meal equal choices. Keep time selection only where needed. After choosing a quiet break, show Start or a single confirmation in context. A meal goes straight to Nutrition with Snap, Search and Repeat. Do not open the camera automatically or demand a profile.
3. **Build my plan.** In tests/lib/signup.cjs the skip-heavy physical route uses 11 click calls through acceptance. Test a shorter path with one goal, the constraints that change this action and an editable preview. For a basic training plan ask availability, experience, equipment and required restrictions as needed. Ask age and eligibility before any age-dependent advice. Keep specialty screening before relevant actions. Defer body data, food targets, devices, optional personal questions and lab uploads until they unlock something the person chose. A skipped answer stays unknown.
4. **Home.** Keep the compact daily name when enabled, then the selected date and one current action with a time or amount. Include a short reason only if it explains a choice. Keep Change in reach. A single compact strip shows up to three relevant measures with usable data. New clients get a concrete invitation instead of empty rings. All scores and the existing eight-tile explanations stay one tap away. Standings appear on request or in a compact joined-member link. Preserve direct access to Cycle when opted in.
5. **Core tabs.** Training opens on the calendar and the next set or scheduled activity. Nutrition opens on today’s meal entry and progress. Longevity shows any follow-up, then recent records and a searchable or grouped list. Mind offers a brief check-in, an immediate break and visible urgent help. Keep the existing route map, Back focus, selected date and scroll restoration. Do not add another permanent tab.
6. **A changed day.** Show easy choices only when available. “I have 20 minutes” produces one preview containing what stays and what moves. Use today, Keep plan and Undo must be clear. Changing the weekly plan is a separate, explicit approval. Pain, a hold or a coach lock can prevent an option. Explain the reason privately.
7. **After an action.** Replace the primary card with a receipt, e.g. “Lunch saved · 1 roti and daal” plus Edit and Undo. Show one verified win and a natural stopping point. Avoid the next questionnaire, invitation, rank and upsell appearing together. A failed save yields Retry with the draft intact. Offline storage and server delivery have different statuses.
8. **If a client struggles.** Reuse barrier.js and its existing welcomeBack logic. Show “What fits this week?” with Same, Fewer days or Talk to QK. Honor silence and explicit pauses. Do not infer poor motivation, missed training or an abandoned goal from an empty log.
9. **When the goal is reached.** Reuse goalrecord.js NEXT choices. Offer Maintain as the default preview, with New goal, Check in less, Pause and Finish accessible. Never enroll silently. Include monthly wins, one barrier if reported, one editable next step, optional export and a clear way back.
10. **One support entry.** Make Talk to QK the single persistent entry to automated help and human contact. Clearly identify Muhammad as the assistant and distinguish a message to the coach. Preserve Just listen, Help me decide, Change my plan and Talk to a person. Keep immediate help independently visible where needed. Retire the duplicate floating shortcut only once parity is verified on every screen.

### Home examples to implement as fixtures

| State | What the client sees | What must stay out |
|---|---|---|
| First strength visit, 10 minutes chosen | “10-minute strength session” · Start · Change | Empty scores, rank enrollment, a second duration prompt |
| Resume interrupted activity | “Continue set 3 of 4” · Resume | A competing workout prompt or a second session ID |
| Recovery choice accepted | “Rest today. Your next session is Friday.” · Undo | A step challenge, “Did you train?” or missed-session label. Show Friday only if verified. |
| Logged lunch, quiet break selected | “5 minutes of calm” · Start | Claims of an empty diary or another meal request |
| Important unresolved flag | Existing reviewed message and appropriate action | Routine checks, promotions, competition or exercise prompts |
| Enough for today | “Your plan for today is complete.” · View progress | Tasks manufactured to keep the client scrolling |

## 3. How the features should work together

Extend the existing selectors in homeplan.js, homecontext.js, today.js, todaycard.js, brain-today.js, activity-gate.js, personal-model.js, opportunity.js and evidence.js. Avoid introducing another independent decision engine. The key product rule is that one accepted change must be reflected everywhere it matters.

- **Observe once.** Give each confirmed event a durable ID, account, intended local date, source, timestamp, consent scope, data quality, status and revision. Keep private Cycle, mood, medical and scan details within their protected domains. Share only permitted, minimal derived constraints. No raw private data in general logs, notifications, rankings, URLs or routine analytics.
- **Choose once.** Resolve existing urgent instructions and restrictions first, then any active session that is still permitted, an explicit current request or accepted edit, the agreed plan, and finally optional suggestions. A client can explicitly abandon an unfinished task. A coach lock or safety rule constrains available changes. Several weak signals cannot override a stronger restriction or reduce the same session multiple times. If nothing is due, show completion or rest.
- **Render consistently.** Produce a single decision containing action ID, target, permitted options, short rationale, evidence reference, validity window, owner, plan revision and current status. Home displays it, the destination executes it and the assistant explains it. Reminders re-check it just before sending. Avoid exposing a sensitive reason to general surfaces. Re-evaluate on save, correction, midnight, account switch, sync and restoration.
- **Learn from outcomes.** Keep offered, accepted, started, partial, completed, corrected, declined, helpful and unknown separate. An open screen is weak evidence. Learn timing, frequent meals, preferred duration and tool choice only with permission. Hold back suggestions with sparse or conflicting evidence. Reuse existing minimums and validation gates. Compare similar days, show the supporting count, forget invalidated observations and permit editing or resetting memory. Behavioral patterns may suggest a reversible trial. Never infer a diagnosis, injury clearance, emotional state, hormonal phase or biological change from engagement.
- **Ask only when the answer changes the next action.** Suppress duplicate and optional questions on day one and after opt-out. Respect the existing stricter limits. During normal use allow at most one unsolicited, optional question across the app in a day, with no requirement to fill the allowance. A client-initiated workflow, explicit reminder and urgent help are different cases. Quiet hours, account changes, pause and expiry must reach queued notifications.
- **Use the same proof.** A partial set can be a real effort without completing the entire session. A workout, a training day, a goal achieved and competition credit are distinct. Persist raw facts once and derive each view by explicit, documented rules. Allow corrections without rewriting finalized competition results. Reuse the closed-period review path.

### Feature-by-feature work list

These are proposed changes or invariants to preserve, including capabilities already partly implemented. Resolve each item as keep, fix or intentionally deferred with evidence. Source anchors are starting points. Retain the current data model when it already meets the requirement.

| Client task | Reduce the work | Intelligence and proof of completion | Start in js/ |
|---|---|---|---|
| Invite, referral, sign-in | Open the promised task after preview. | Keep a current plan on expired or duplicate links. Never count the click as activation. | entry-ui, entry-links, acquisition, firstaction |
| Setup, preferences, language | Ask one related group at a time. Resume at the unanswered step. | Reuse answers with consent. Confirm ambiguous quantities and local units. Test English, Urdu and Roman Urdu where supported, including an unsupported voice fallback. | signup-draft, quickstart, translit, food-ur |
| Home, calendar, score rings | Show date, action, Change and a compact progress strip. | Prioritize what matters to the current goal. A missing score stays absent on the compact view and has an explanation in All scores. Tap a figure to inspect source and correct it. | homecard, scoreview, homeplan, todaycard |
| Plans, habits and time | One Change control previews shorter, move or rest. | A recurring suggestion needs repeated evidence and explicit acceptance. Undo restores only the affected revision. Never change the week from a one-day edit. | changed-ui, plan-change, barrier, habits |
| Strength and classes | Show the next set with last confirmed load and reps. Keep manual logging available. | Compare the same exercise, equipment and rep range. Use effort, completion and form quality. A single poor camera view must not reduce a training target. | worklog, progression, set-coach, classes, done-ui |
| Running, GPS, hybrid | Show today’s run or lift with one Start. Let the client reorder a double day. | Separate prescription, manual confirmation and GPS activity. Match IDs, pauses and actual distance. Test Undo, replacement plans and two sessions per day. | run-ui, runtrack, hybrid, outside, workoutsync |
| Steps, walking and activity | Show progress toward the person’s goal once. | Deduplicate overlapping devices. Respect a zero target, access denial, illness or rest. No make-up pressure. | walking, activity, evidence, walk-rewards |
| Recovery and training load | One plain-language readiness action and a reason. | Compare like-for-like weeks. Use fresh inputs and self-report together, resolve conflicts explicitly, cap once and preserve coach restrictions. | readyone, bodyload, trainload, brain-today |
| Camera, form and biomechanics | Give one placement cue, a quality check and a single useful cue after a set. | Track judged status per rep. Offer retry or manual log when uncertain. Keep optional 3D replay tied to visible evidence. Test occlusion, low light, side and front views. | exercises, measure-quality, formscore, motion, move-contract |
| Athlete and Performance Lab | Remember sport, role, season and last valid protocol. Offer one relevant retest. | Compare only matched protocol, calibration and conditions. Any unvalidated measure stays descriptive and out of programming. Show local practice, submitted, reviewed and released accurately. | sport-priority, perflab, perflab-ui, combine/combine, lab-twophone |
| Injury rehab and retest | Resume the next appropriate step, retain a draft and expose Stop. | Apply one restriction to rehab, gym, running, reminders and coach. Compare the same side and protocol. No automated clearance from images or progress. | rehab-flow, rehab-guard, rehab-scan-rules, joints |
| Body scans and posture | Guide setup one step at a time, then show the one comparable observation. | Keep manual, camera and imported measures distinct. Show method and date. Request retake when position or quality differs. | bodyscan, bodycomp, bodymap, posturefix |
| Meal entry and repeats | Surface Snap, Search and the usual meal. Consolidate other input tools. | Use confirmed dishes, meal slot, region and portion corrections. Offer a favorite only if still eligible. One review, one save and one Undo for a batch. Test chai, daal, roti and mixed dishes. | food, foodmemory, foodrank, foodquick |
| Voice, barcode and photo | Keep a single editable meal draft when switching input method. | Ask about the uncertain item or share of a shared plate. Never infer ownership or exact hidden ingredients. Reject a non-food photo. Keep unvalidated depth portions inactive. | foodcam-ui, foodphoto, fooddepth, bowl-ui, barcode, voicetier |
| Meal plans, eating out and fasting | Present one appropriate meal and a Swap. Preserve snack and calorie-free modes. | Match the user’s schedule, available food, budget and declared restrictions. Re-check swaps. Distinguish a partial log from an eaten meal. Test travel, night shifts and opted-in fasting. | dietplan, eatout, foodweek, daytags, nocal |
| Calories, macros and 29 nutrients | Show one food-level opportunity only when evidence is usable. | Separate estimates, missing coverage and confirmed zero. Use confidence by nutrient and day. Keep incomplete diaries out of automatic target changes. Preserve review requirements for unvalidated pathways. | nutrition, adapt, foodplus, bloodsplan, supplements |
| Water, caffeine and supplements | Allow one tap for a drink or Taken, Skipped, Undo. | Include duplicate ingredients and known quantities, distinguish projected plans from actual intake, and use the same eligibility and freshness rules in chat. No speculative doses. | hydration, supplements, suppcheck, food |
| Gut and digestion | Merge the two Gut entries. Offer Log a symptom or Review food patterns. | Respect all exclusions and unknown ingredients. Never count pending or duplicate meals. Display co-occurrence and sample size without suggesting a diagnosis. | gut, gutguide, longevity-ui, lghome |
| Bloods, metabolic health and hormones | Review only unconfirmed report fields, then show a single follow-up. | Preserve source, units, date, range and reviewer. Route potentially linked findings to one coordinated review. No automatic diet or workout changes from OCR or stale values. | bloodread, bloods, bloodsplan, hormones |
| Sleep and wearable recovery | Show the latest reliable duration and coverage. Let the client correct it. | Resolve by wake date and source, handle split sleep and travel, keep subjective sleep quality separate. Test manual only, device only, overlap and stale data. | daily-inputs, health, homecard, brain-report |
| Pulse, HRV and body check | Show latest reading, method and time. Offer retake only when useful. | Compare within device and protocol. A change in sensor starts a new baseline. Any heart visualization remains clearly illustrative. | biology, vitals, hr, heartbeat, lghome |
| Longevity, Fitness age and body trends | Put important follow-up first. Group recent records before optional tests. | Each row derives its status from the latest eligible event. Show estimate, method and uncertainty. No unearned improvement, medical interpretation or mandatory baseline test. | longevity-ui, lghome, fitnessage, bodycomp |
| Cycle and life stage | Offer private Log and Today. Keep details, forecasts and trends optional. | Respect visibility, separate opt-in and age rules, and generic notifications. Prefer reported symptoms and personal history to calendar inference. Private restrictions reach only approved consumers. | cycle/store, cycle/adjust, cycle/ui, lifestage |
| Mind, mood and immediate help | One tap for support, reflection or a quiet break. Keep Help now visible. | Respect declined tools across routes. Distinguish a tool opened from helpful feedback. Do not infer mental illness from app usage or send sensitive copy to a lock screen. | moodui, helpnow, mind-adapt, safety |
| Focus, brain health and games | Show one relevant short exercise or a return to the last one. | Separate habits, game practice and standardized performance. Compare matched tasks and device conditions. No brain-region changes inferred from app activity. | brain, braincheck, brain-today, brain-outcomes |
| Sukoon, Quran, prayer and Ramadan | Keep the preferred daily name, resume reading or a quiet practice without browsing a catalog. | Remember position and audio settings only as allowed. Honor quiet hours and selected city. Never infer observance or score faith. Test an interrupted session and offline audio. | dailyname, reader, sukoon, prayer, ramadanworship |
| Face and skin routine | Keep Scan face for a first visit. Offer today’s routine or a comparable retake to a returning client. | Check image quality and comparable conditions. Preserve per-capture consent. Report visible observations only. Show one next action and keep detailed zones optional. | skincheck-ui, skinscan, skinroutine, beauty/patterns |
| Hair and scalp | Lead with one chosen view, last comparable photo and Retake. Fold the long profile into a separate edit flow. | Compare matched crown, parting or hairline views. Keep photo history distinct from counts, track wash context, retain unsaved fields and suppress unsupported conclusions. | hair-ui, scalp-ui, scalp, biology |
| Mouth, eye and ear symptoms | One question at a time with existing urgent action ahead of other checks. | Carry unresolved priority across reloads and entry points. Withhold unsupported scores, reassuring all-clears and unvalidated hearing tests. | senses, senses-ui, lghome, proto-flags |
| Family history and genetics | Ask only about a relevant relative when the client chooses to record it. | Unknown is distinct from no history. Keep relative details private and revocable. Do not surface genetic conclusions from family history or advertise an unavailable test. | family, family-ui, longevity-ui |
| Assistant and coach support | One support entry with clear automated and human options. | Resolve one unanswered constraint, preview any plan edit, and show pending, received and acknowledged accurately. Never send on opening a draft. | talk, talk-ui, chatbot, dash, coach-summary |
| Device connection and sync | Offer connection only when it removes manual work. Show last successful import per type. | Distinguish permissions, no records, stale data and disconnected. Keep dates through offline sync. Test separate same-day workouts and conflict resolution on paired hardware. | health-ui, healthsync, workoutsync, sync |
| Daily wins, leaderboards and prizes | One verified win first. Show competition details only to interested clients. | Credit actions the person controls once. Keep personal health data private. Label scoring period, time zone and provisional review. A correction must not silently rewrite a closed result. | wins, winstory, compevidence, leaderboard, scoresync |
| Weekly, monthly and coach reports | Start with one win, one obstacle and one decision. Expand to domain detail and share preview. | Reconcile with the diary and agreed plan. Show coverage and reasons the client gave. Never infer why a client left or call a missing entry a failure. | weekreview, report, brain-report, goalrecord |
| Retention, reminders, pause and exit | Offer a lighter week, maintenance, pause or a private plan to keep. | Honor chosen frequency and return date. Keep Finish identical from every entry. A voluntary successful exit is separate from unexplained inactivity. | barrier, membership, reminders, localnotify, goalrecord |
| Settings, data, backup and recovery | Group profile, plan, devices, privacy and membership. Provide a visible save state. | Keep imports and manual records distinct. On storage failure keep the draft. Confirm destructive scope, prevent cross-account state leakage and retain deletion rights. | store, owner, lock, remember, sync |

## 4. Build and verification order

**Pass A · Trust.** Add failing tests first. Align restrictions, eligibility, data validity and privacy. Reuse the existing checks before adding new ones. Keep all reviewed urgent wording intact. Escalate policy changes for appropriate review. No dosing rules, clinical thresholds or prototype permissions are being authorized here.

**Pass B · Daily flow.** Normalize dates and session IDs, unify decisions and reasons, and fix reversible edits. Add a reversible local switch for the Home layout if useful. Update the intentional order assertions in tests/home-final-ui.cjs and tests/home-order.test.mjs. Keep the existing score detail, focus, navigation and accessibility tests. Test both filled and empty states. Use a visible primary button above the fixed bar on 320×568, 375×667, 390×844 and 430×932 at standard text size. At 200% text, permit vertical scrolling and require no overlap, truncation of critical information or horizontal scrolling. Prefer 44×44 CSS-pixel hit areas. Check the recorded Mind collision with the chat button, both keyboard focus states and the coach table overflow. Test with screen readers and RTL text.

**Pass C · Learning.** Validate the feature list by domain. Check low-data behavior before adding inference. Test repeated choices with permission, a counterexample, consent withdrawal, Undo, corrections and forgotten data. Use shared confirmed events and existing launch switches. Provide manual and offline fallbacks. Keep proposed personalization silent until eligibility, conflict and false-positive tests pass.

**Pass D · Observe real usability.** After release blockers and permission requirements are satisfied, compare the original flow against the revised one in a counterbalanced usability study. Include first-time and returning clients, older adults, users of Urdu and English, clients without wearables, a busy professional, an athlete, rehab and privacy-sensitive use. Use synthetic profiles for sensitive or urgent scenarios. Observe without coaching. Ask “What would you do next?” before any hints. Run accessible devices at default and enlarged text and at least one low-end Android device. Record failures separately from time. A code audit and simulator cannot answer these questions.

| Task | Proposed acceptance target for a usability round |
|---|---|
| Recognize today’s primary action | At least 9 of 10 unprompted in five seconds on each tested layout. Repeat with a new group after material changes. |
| Try a quiet break or reach a meal draft | Two choices from Welcome to the selected task. A separate explicit Start or Save is allowed. No registration or unrelated form. |
| Start or resume a prepared session | One tap from Home when eligible. Never bypass required setup, restrictions or camera permission. |
| Build a basic plan | Target three relevant decisions plus preview and acceptance. Log route-specific screening separately. Compare time and abandonment against v306. |
| Repeat breakfast and correct it | At most two taps from Nutrition for a confirmed usual meal. One Undo reverses the entire batch. |
| Change, move or rest | The choice is reachable in at most three taps from Home before preview and confirmation. Other screens and reminders agree after reload. |
| Find immediate support, undo a mistake, pause or finish | No obstructed route, misleading success status or hidden exit. Verify from Home, Mind and Me as applicable. |

Report the denominators. Track median and 90th percentile time to first useful action, optional questions shown, backtracks, saves corrected, reported confusion and agreement between screens. For onboarding use the share with a verified eligible action within 24 hours of first start. For ongoing coaching use the share completing the next accepted eligible action within seven days, excluding safety holds, pauses and incomplete observation windows. Report unknown outcomes separately. Split returns by 7 and 30 days, goal status, opt-in and device access. Measure confirmed outcomes separately from recorded actions. Ask an optional reason on exit. Use the existing measurement opt-in and privacy rules. Do not collect raw health data or invent a churn forecast.

Run selected unit tests, the repository’s safe browser journeys and paired-device checks where available. Never report a suite as passed if it did not run. Return the starting and ending SHA, changed paths, tests and exact failures, before/after screenshots of synthetic cases, actual tap counts, manual verification still needed, feature switches and rollback. State which work requires device, coach or clinical review. Keep sensitive screenshots private.

### Whole-app interface and performance review

Inventory every client route, control, modal and empty, loading, offline, permission, error and recovery state. For each, record purpose, location, observed issue and decision to keep, simplify, merge, move, defer, repair or remove if redundant. Implement the resulting changes and preserve useful deep functionality. Test navigation, Back, resume, save and Undo. Check the Nutrition macro overlay, chat obstruction and all sticky controls. Use concise labels, large touch targets, the calm premium dark style and compact progress rings. Keep optional 3D playback tied to measurements with adequate confidence. Place camera guidance and results inside the relevant task. Keep reminders respectful, predictable and easy to turn off.

Profile first load, transitions, memory, camera startup, repeated requests, cache updates, interrupted sync and recovery. Lazy-load heavy specialist features. Compare equivalent before and after runs on small mobile layouts, representative Android widths, tablet and desktop coach views. Separate real-device measurements from simulated cases. Do not introduce paid dependencies.

### Required simulation after the fixes

Build and run a reproducible suite of at least 100,000 distinct synthetic scenarios using the real application logic, with approximately 70% female profiles for stress testing. Use a fixed seed, stratified coverage, independent expected outcomes and meaningful counterexamples. Include new, returning, older, busy, low-connectivity, injury, athlete, private-mode and wearable-free users. Vary language, location, devices, restrictions, diet, schedule, time zones, data quality and corrections. Cover day one, week one, months one, three, six and twelve and selected three-year histories. Include a double training day, travel, insufficient sleep, a declined tool, opt-out, goal attainment, voluntary pause, account switch and urgent restrictions.

Compare baseline and revised versions on the same cases. Measure conflicting decisions, repeated questions, ignored preferences, false credit, missed restrictions, duplicate records, stale recommendations, incorrect reports, failures to recover and unnecessary user work. Save failing seeds, minimized reproductions, subgroup counts and denominators. Fix defects and rerun the full suite. Treat retention, goal attainment and reasons for leaving as hypothetical when simulated. Document assumptions and sensitivity. Do not infer actual client outcomes, medical accuracy or real usage from simulation.

For each of the 36 areas, summarize what changed, supporting tests, what remains unverified and launch blockers. Include the control inventory, real tap counts where measured, screenshots, test and simulation logs, performance results and rollback steps. Grade simplicity, personalization, consistency, reliability, safety and evidence quality against explicit criteria. Treat 9.5/10 as an aspiration. Mark unmeasured dimensions unverified. Clearly identify any tests that could not run.

## 5. Runnable acceptance checks

The audit ran 107 selected existing Node test files directly and two more with an offline SDK stand-in for the mocked food provider. They passed in Karachi time. This is a partial test run. Neither provider traffic nor the installed SDK was verified. The 28 new checks below run independently of the SDK. Check numbers follow source order. Exit status 1 on the reference build is intentional.

```sh
TZ=Asia/Karachi node QK-Client-Journey-Checks.mjs
TZ=Asia/Dubai node QK-Client-Journey-Checks.mjs
```

Save the following block as the file named above. Use a separate worktree if that filename already exists.

```javascript
/**
 * QK client journey • independent acceptance checks for the v306 JavaScript modules
 * Reviewed revision 74e95c67e1db227ac9ee0a35b956a16b7d686632 on 19 Dec 2026.
 * Place next to package.json in a checkout. Run with Node 24, no installation or API keys needed.
 * TZ=Asia/Karachi node QK-Client-Journey-Checks.mjs
 * TZ=Asia/Dubai node QK-Client-Journey-Checks.mjs
 *
 * This is a set of proposed acceptance criteria, including deliberate behavior changes.
 * It should exit 1 on the original build. Failures describe disagreement with the desired
 * behavior, not confirmed field incidents. Preserve these scenarios during migrations.
 * Adapt the test boundary if selectors move. Also verify rendered workflows on devices.
 * In-memory, synthetic data. No real account, database, device, network or clinical testing.
 */
let failures=0, count=0;
function check(title, pass, observed) {
  const id=String(++count).padStart(2,'0');
  if(!pass) failures++;
  console.log((pass?'PASS ':'GAP  ')+id+'  '+title);
  if(!pass) console.log('   '+JSON.stringify(observed));
}
console.log('QK client experience · '+Intl.DateTimeFormat().resolvedOptions().timeZone);
// Synthetic local-day fixtures. The first check mirrors app.js todaySession/openTodayChange.
// After a date migration, keep a legacy record regression and test the live UI separately.
import * as intelPC from './js/plan-change.js';
import * as intelOP from './js/opportunity.js';
import * as intelBR from './js/barrier.js';
import * as intelBO from './js/brain-outcomes.js';
import { activityGate as intelGate } from './js/activity-gate.js';
import { trainAsk as intelAsk } from './js/personal-model-app.js';
import { allowed as intelAllowed } from './js/askbudget.js';
import { nextStep as intelNext } from './js/today.js';
import { pick as intelPick } from './js/todaycard.js';
import { reasonFor as intelReason } from './js/homeplan.js';
import { minutesFor as intelMinutes } from './js/personal.js';
import { afterGoal as intelGoal } from './js/membership.js';
{
  const now = new Date(2026,11,19,20).getTime(), day = intelOP.todayKey(now);
  const base = () => ({profile:{planAcceptedAt:now-35*864e5},plan:{days:[1,3,6]},sessions:[],checkins:[]});
  const date = new Date(now).toDateString();
  const session = {id:date+':demo:0',date,kind:'gym',minutes:30,items:[{id:'squat',sets:3}]};
  const proposal = d => intelPC.propose({session:{...session,date:d},planRev:1,signals:[{level:'choice',source:'person'}],freeDates:['2026-12-20','2026-12-22'],now});
  const p = proposal(date);
  check('Move finds the next available date',p.after.move==='2026-12-20',{input:date,move:p.after.move,isoControl:proposal(day).after.move});
  const rest = base(), saved = intelPC.apply({},p,'rest',{now,planRev:1});
  rest.planChange = saved.state;
  const status = intelOP.range(rest,day,day,now)[0]?.status, gate = intelGate(rest,{now}), ask = intelAsk(rest,now);
  check('Accepted rest suppresses training suggestions and the evening train question',saved.ok && status==='rest' && !gate.exercise && !ask,{status,exercise:gate.exercise,ask});
  const brief = base(), edit = intelBR.proposal(brief,'time',{scope:'forward',now});
  const committed = intelBR.commit(brief,intelBR.review(brief,edit,now),now);
  const minutes = intelMinutes(brief.plan.minutes,null,now);
  check('Accepting a shorter weekly plan caps the workout even without prior day budgets',committed.ok && minutes===30,{preview:edit.after,appliedCap:minutes});
  const no = {...base(),prefs:{askNone:true}};
  intelBR.timeConflict(no,now-864e5);
  const ok = intelAllowed(no,'recurring',now).ok, question = intelBR.recurringAsk(no,now);
  check('Optional time follow-up honours the global opt-out',!ok && !question,{allowed:ok,followUp:question?.line??null});
  const step = intelNext({hour:14,weekday:6,focus:'calm',plan:{days:[]},noTraining:true,calmedToday:false});
  const card = intelPick({step,hour:14,feelAnswered:true,mealsToday:1}), why = intelReason(card.act,step.kind);
  check('A calm-only afternoon keeps the chosen focus and acknowledges the meal already logged',card.act==='calm' && !/nothing is logged|it is late/i.test(why),{selected:step.title,button:card.cta,why});
  const silent = base(), changes = [{rule:'synthetic',setting:'intensity',value:'lighter'}];
  for (const d of ['2026-12-07','2026-12-09','2026-12-14','2026-12-16']) intelBO.record(silent,{day:d,changes},now);
  const counts = intelBO.score(silent,now).log, line = intelBO.lighterLine(counts,changes,day);
  check('Four unlogged lighter days do not become four failures',!line && !counts.some(r=>r.result?.done===false),{knownStatuses:intelOP.range(silent,'2026-12-16','2026-12-16',now).map(r=>r.status),line});
  const exit = (via) => {
    const s = base(); via(s,'finish',now);
    return {summary:!!s.goalNext?.summary,session:intelOP.range(s,day,day,now)[0]?.status};
  };
  const a = exit(intelBR.goalChoice), b = exit(intelGoal);
  check('Both finish paths save a private plan and retire future obligations',[a,b].every(x=>x.summary && x.session==='void'),{training:a,membership:b});
}
// Synthetic records only. The host runner supplies check(title, pass, observed).
import { rollup as movementRollup, workoutSummary as movementSummary } from './js/volume.js';
import { formScore as movementForm } from './js/formscore.js';
import { progressionGuard as movementProgression } from './js/rehab-guard.js';
import { activityGate as movementGate } from './js/activity-gate.js';
import * as movementLab from './js/perflab.js';

{
  const at = hour => new Date(2026, 11, 19, hour, 0, 0, 0).getTime();
  const now = at(18);
  const sets = [
    { at: at(8), workoutId: 'w-am', ex: 'squat', reps: 10, kg: 10 },
    { at: at(17), workoutId: 'w-pm', ex: 'bench', reps: 5, kg: 20 }
  ];
  const totals = movementRollup({ sessions: sets });
  // v306 done-ui.todaySummary sends all same-day sets to workoutSummary.
  const { todaySummary } = await import("./js/done-ui.js");
  const combined = todaySummary({ sessions: sets }, now);
  check('Two same-day workout IDs count as two sessions', totals.workouts === 2 && combined?.minutes !== 542, {
    sessions: totals.workouts, finishMinutes: combined?.minutes
  });

  const camera = [{ at: now, ex: 'squat', reps: 10, good: 8, unsure: 2 }];
  const form = movementForm(camera), finish = movementSummary(camera).form;
  check('Unassessed reps do not lower the finish score', form === 100 && finish === form, {
    progressPercent: form, finishPercent: finish
  });

  const flagAck = { level: 'urgent', at: now, hits: ['synthetic warning'] };
  const guard = movementProgression({ redFlag: flagAck });
  const gate = movementGate({ rehab: { active: { startedAt: now, flagAck } } }, { now });
  check('An unresolved urgent warning also blocks exercise prompts',
    guard.allowed === false && gate.exercise === false, {
      progressionAllowed: guard.allowed, exerciseAllowed: gate.exercise, reason: gate.reason
    });

  const M = movementLab, db = M.demoDb({ name: 'Test', age: 30, ageSetAt: now }, now);
  const athlete = M.athleteOf(db, M.LOCAL_ME)[0];
  db.athletes = db.athletes.map(a => a.id === athlete.id ? M.giveAdultConsent(a, now) : a);
  const result = M.sampleResult('squat', { kneeL: 88, kneeR: 102, hipAddL: 13, trunkLean: 48 });
  const pending = M.addTest(db, { athleteId: athlete.id, by: M.LOCAL_ME, result, preset: 'squat', now });
  const released = M.approve(pending.db, M.LOCAL_COACH, pending.test.id, { now });
  const reports = M.athleteView(released, M.LOCAL_ME).reports;
  const sample = reports.find(r => r.testId === pending.test.id);
  const coverage = M.coachCovers(reports, now);
  check('Demo approval cannot look real or suppress coaching', pending.test.sample === true &&
    (!sample || sample.sample === true) && coverage.kinds.length === 0, {
      inputSample: pending.test.sample, visible: !!sample, labelledSample: sample?.sample === true,
      coachingSuppressedFor: coverage.kinds
    });
}
// Synthetic unit checks. These test suggestion outputs, not plan mutations or clinical outcomes.
import * as gut from './js/gutguide.js';
import { refAllowed } from './js/dietplan.js';
import * as supplements from './js/supplements.js';

{
  const now = Date.parse('2026-12-19T12:30:00+05:00');
  const restrict = { avoid: ['nuts', 'dairy', 'gluten'], noTags: [] };
  const state = { profile: { age: 36 }, food: { restrict, log: [
    { at: now, name: 'Daal, spinach, apple, oats' }
  ] } };
  const wk = gut.week(state, { now, tz: 'Asia/Karachi' });
  const idea = gut.nextIdea(state, wk, { now });
  const blocked = ['nuts', 'dahi', 'atta'].filter(id => !refAllowed({ t: 'ing', id }, restrict));
  const excluded = /\b(?:nuts?|almonds?|dahi|lassi|atta)\b/i;
  check('Gut suggestion honours Nutrition exclusions', blocked.length === 3 &&
    !excluded.test([idea?.id, idea?.text].join(' ')), { blocked, idea });
  const swaps = gut.plate(['naan', 'cola'], state).swaps;
  check('Gut swaps honour Nutrition exclusions', blocked.length === 3 &&
    !swaps.some(s => excluded.test([s.to, s.text].join(' '))), { blocked, swaps });
}

// These compare public rules on the same input. Also test each actual screen independently.
for (const [label, profile] of [
  ['Under-18 age band with no exact age', { ageBand: 'under18' }],
  ['Breastfeeding flag', { age: 35, breastfeeding: true, healthConfirmedNone: true }]
]) {
  const ctx = supplements.contextOf({ profile });
  const reason = supplements.restrictedBy(ctx);
  const doses = supplements.guide(ctx).items.filter(i => i.dose).map(i => i.id);
  check(label + ' suppresses dose suggestions in the guide', Boolean(reason) && !doses.length,
    { reason, itemsWithDose: doses });
}
// Synthetic feature consistency probes. These call the same selectors used by Longevity and Home.
{
  const BIO = await import('./js/biology.js'), LG = await import('./js/lghome.js')
  const {urgency} = await import('./js/senses.js')
  const {record} = await import('./js/scalp.js')
  const {sleepByWakeDay, pickSleepSource, localDay} = await import('./js/daily-inputs.js')
  const {brainScore} = await import('./js/brain.js'), {scoreTiles} = await import('./js/homecard.js')
  const now = Date.now(), rows = s => LG.records(BIO.tiles(s), s)
  const s = {senses:{at:now, answers:{suddenSight:true}}}
  const top = LG.startHere(BIO.tiles(s), {now, deferred:{}, S:s})
  const level = urgency(s.senses.answers).level
  check('An urgent Senses answer takes priority over optional checks', level === 'emergency' && top?.go === 'senses' && !top.defer,
    {level, primary:top?.go, cta:top?.cta})
  const entry = rows(s).find(x=>x.id==='senses')
  check('Saved Senses answers have a consistent record status', !!entry?.look && entry.when !== 'Not checked yet', {saved:true, flagged:entry?.look, when:entry?.when})
  const nights = {}
  for (let i=0;i<7;i++) {
    const wake=new Date(now)
    wake.setDate(wake.getDate()-i)
    const end=wake.getTime(), label=localDay(end)
    nights[label]={asleepMin:450,end,start:end-450*60000,tz:-wake.getTimezoneOffset()}
  }
  const user={health:{data:{nights}},readiness:[],sessions:[]}
  const sleepData=sleepByWakeDay(user,{now}), source=pickSleepSource(sleepData)
  const sleep=scoreTiles({},brainScore(user,now),user).find(t=>t.key==='sleep')
  check('Home uses seven recorded nights without manual re-entry', sleepData.recorded.length===7 && source==='recorded' && sleep?.value===7.5,
    {nights:sleepData.recorded.length,source,home:sleep?.text,reason:sleep?.reason})
  const hidden = rows({profile:{age:30,gender:'woman',sex:'female'}, prefs:{cycleHidden:true}}).some(x=>x.id==='cycle')
  check('Longevity respects a hidden Cycle preference', !hidden, {cycleHidden:true,rowVisible:hidden})
  const scan=record({id:'synthetic',at:now,view:'crown',q:{light:{mean:120},sharp:100},measures:{share:0.2}})
  const hair=rows({beauty:{hair:{counts:[],scalp:{scans:[scan]}}}}).find(x=>x.id==='hair')
  check('A saved crown photo counts as Hair activity without a comb count', !!hair && hair.when!=='Not checked yet',
    {crownPhotos:1,combCounts:0,when:hair?.when})
  const day=new Date(now-3*86400000).toISOString().slice(0,10)
  const mixed={health:{data:{daily:{resting_hr:{[day]:{value:60}}}}},vitals:[{kind:'hr',at:now,bpm:80}]}
  const pulse=LG.whatChanged(BIO.tiles(mixed),now).items.find(x=>x.id==='heart')
  check('A single wearable and single camera reading do not establish a like-for-like trend', !pulse?.dir,
    {direction:pulse?.dir??null,source:pulse?.source??null})
}

// Cross-feature evidence and controls. Synthetic example nutrition records.
{
  const {recordWhy,validSet}=await import('./js/evidence.js');
  const {genuineMeal}=await import('./js/firstaction.js');
  const {thisWeek}=await import('./js/store.js');
  const {dayKey,lifestyleDays}=await import('./js/beauty/patterns.js');
  const N=await import('./js/nutrition.js');
  const GUIDE=await import('./js/gutguide.js');
  const now=Date.now(), at=now, key=dayKey(at);
  const meal={id:'example-1',at,ref:{t:'ing',id:'milk'},name:'Milk',opts:{grams:200},kcal:120,protein:6};
  const zero={...meal,opts:{grams:0}};
  const deleted={...meal,deleted:true};
  const pending={...meal,confirmed:false};
  const dairy=log=>lifestyleDays({food:{log}},N,[key])[key].dairy;
  check('Activation rejects a zero-portion meal just as the evidence rule does',
    !!recordWhy('meal',zero,now) && !genuineMeal(zero,now),{eligibility:recordWhy('meal',zero,now),activation:genuineMeal(zero,now)});
  const sample={at,reps:6,demo:true};
  const weekly=thisWeek({sessions:[sample],checkins:[]});
  check('Home weekly totals exclude demo work', !validSet(sample,now)&&weekly===0,{valid:validSet(sample,now),weekly});
  check('Unconfirmed and deleted meals are absent from appearance pattern inputs',
    dairy([pending])==null && dairy([deleted])==null,{unconfirmed:dairy([pending]),deleted:dairy([deleted])});
  const oats={...meal,id:'example-2',name:'Oats',ref:{t:'ing',id:'oats'},opts:{grams:50},fibre:5};
  const fibre=log=>GUIDE.week({food:{log}},{now}).fibre;
  check('One food ID contributes once to both Gut and appearance patterns',
    dairy([meal,meal])===200 && fibre([oats,oats]).avg===5,{dairyGrams:dairy([meal,meal]),fibreGrams:fibre([oats,oats]).avg});
  // Positive controls: ensure a broken fixture cannot be misreported as an improvement.
  check('Control • A confirmed meal counts once and 200 g of milk is recognised',
    recordWhy('meal',meal,now)===null && genuineMeal(meal,now) && dairy([meal])===200 && fibre([oats]).avg===5,
    {eligibility:recordWhy('meal',meal,now),dairy:dairy([meal]),fibre:fibre([oats])});
  check('Control • A pending or deleted meal fails completion rules',
    recordWhy('meal',pending,now)==='unconfirmed' && recordWhy('meal',deleted,now)==='deleted' && !genuineMeal(pending,now) && !genuineMeal(deleted,now),
    {pending:recordWhy('meal',pending,now),deleted:recordWhy('meal',deleted,now)});
  const hold=intelPC.propose({session:{id:'dummy',date:key,kind:'gym'},signals:[{level:'urgent'}],now});
  check('Control • An urgent proposal cannot suggest training',hold.safetyStop && hold.options.length===1 && hold.options[0]==='rest',hold.options);
}
console.log(count+' checks · '+(count-failures)+' pass · '+failures+' gaps');
process.exitCode=failures?1:0;
```
</pasted_content id="4114">
