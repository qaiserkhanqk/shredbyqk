// Offline support: the whole app is installed as one build, so it opens at once with or without signal.
// 22 Dec 2026 (docs/roadmap/reliability.md): app code is served from the installed build; a new build is fetched
// whole in the background and takes over when the page says it is safe (was network-first, which downloaded the app
// again on every open and could mix old and new files). Models and audio are cache-first (large, rarely change).
const CACHE = 'shred-qk-v353';
const SHELL = [
  'js/build.js', 'js/launch-flags.js', // one build ID and the launch switches (R2, 18 Dec 2026)
  'js/studio-shell.js', // QK Studio preview gate (20 Dec 2026). css/studio.css, fonts/inter and img/studio are not
                        // pre-cached: they load only when Studio is on, and are cached on first use like other code.
  'js/studio-health.js', 'js/studio-health-data.js', 'js/studio-gaps-data.js', 'js/studio-4d.js', 'js/studio-neuron.js', // Studio health · brain · rehab (20 Dec 2026)
  'js/askqk.js', 'js/trials.js', // QK Studio coach and Performance Lab (20 Dec 2026): Ask QK answers and the trial log
  'css/fonts.css', // the font files load when their letters are first shown, and are kept then
  'js/goalrecord.js',
  'js/crash-guard.js', 'js/reliability.js', 'js/sync-retry.js', 'js/drafts.js', 'js/fetch-timeout.js', // 22 Dec 2026: crash guard and save notices (docs/roadmap/reliability.md)
  'js/urgent-note.js',
  'js/backup-file.js', 'js/backup-photos.js', 'js/backup-ui.js', // 23 Dec 2026 (build 2, backend): locked backup file
  'js/must-update.js', 'js/error-report.js', 'js/import-guard.js', // 23 Dec 2026 (build 2, backend): must-update switch (off) and the error report a member chooses to send
  './',
  'index.html',
  'coach.html',
  'css/styles.css',
  'css/coach.css',
  'css/move.css',
  'manifest.webmanifest',
  'icons/favicon-32.png', // index.html asks for it on every open (found by the reach check in tests/sw.test.mjs, 22 Dec 2026)
  'icons/icon.svg',
  'icons/mark.svg',
  'icons/icon-192.png',
  'icons/apple-touch-icon.png',
  'js/accuracy.js',
  'js/library-howto.js',
  'js/library-img.js',
  'js/menushare.js',
  'js/coach-menus.js',
  'js/activity.js',
  'js/adapt.js',
  'js/energy.js',
  'js/angles.js',
  'js/arlive.js',
  'js/cam-setup.js',
  'js/trackertest.js',
  'js/trackertest-ui.js',
  'js/tracker-table.js',
  'js/app.js',
  'js/twin/core.js',
  'js/twin/bridge.js',
  'js/twin/host.js',
  'js/twin/view.js',
  'js/twin/practice.js',
  'js/twin/records.js',
  'js/twin/twin-ui.js', 'js/twin/tokens.js', 'js/twin/lab-core.js', 'js/twin/lab.js', 'js/twin/knee.js', 'js/twin/joint-drawings.js', 'js/asset-registry.js',
  'js/remember.js',
  'js/talk.js',
  'js/membership.js',
  'js/talk-ui.js',
  'js/assistant-policy.js', 'js/voice-note.js', 'js/voice-note-ui.js', 'js/journal-bounds.js',
  'js/rehab-imaging.js',
  'js/rehab-imaging-ui.js',
  'js/rehab-scan-rules.js',
  'js/rehab-scan-ui.js',
  // 25 Dec 2026 (Injury & Recovery brief, camera helper): the movement check, one prescription, reported limits, scan or report.
  'js/ir-camera-entry.js', 'js/ir-rom-adapter.js', 'js/ir-resolve-today.js', 'js/ir-capture-request.js', 'js/ir-range-hold.js', 'js/ir-prescription.js', 'js/ir-entry.js', 'js/ir-camera-ui.js',
  'js/rehab-limits.js', 'js/rehab-report-policy.js', 'js/rehab-report-intake.js', 'js/rehab-report-file.js', 'js/rehab-report-text.js',
  'js/summary-reword.js',
  'js/coach-habits.js',
  'js/coachperf.js',
  'js/coach-perf.js',
  'js/coach-desk.js',
  'js/coach-triage.js',
  'js/coach-notes.js',
  'js/coach-templates.js',
  'js/coach-review.js',
  'js/assign-ui.js',
  'js/habits-ui.js',
  'js/ux-fold.js', 'js/pages.js', 'js/rehab-page.js',
  'js/habits.js',
  'js/coach-summary.js',
  'js/weekly-summary.js',
  'js/mealremind.js',
  'js/weeknote.js',
  'js/daytags.js',
  'js/pastlog.js',
  'js/outside.js',
  'js/setups.js',
  'js/jointflag.js',
  'js/rehab-session.js', 'js/rehab-session-ui.js', 'js/rehab-media.js', 'js/prehab.js', 'js/prehab-ui.js', 'js/run-realign.js', 'js/run-view.js', 'js/run-ur.js', 'js/race-gate.js', 'js/run-realign-ui.js', 'js/hybrid-rehearsal.js', 'js/hybrid-rehearsal-ui.js', 'js/cycle/strip.js', 'js/fitage-direction.js', 'js/share-report.js', 'js/share-report-ui.js', 'js/posture-compare.js', 'js/posture-compare-ui.js', 'js/gut-days.js', // 27 Dec 2026: page gaps against the best apps
  'js/scenarios.js',
  'js/ownerpreview.js',
  'js/ownerpreview-personas.js',
  'js/assess.js',
  'js/assist-i18n.js',
  'js/assist.js', 'js/unwell-words.js', 'js/alarm-words.js', 'js/alarm-signs.js', 'js/knowledge-match.js', 'js/knowledge-more.js',
  'js/assist-own.js',
  'js/athletes.js',
  'js/barcode.js',
  'js/bloods.js',
  'js/board-ui.js',
  'js/bodymap.js',
  'js/bodyscan.js',
  'js/brain.js',
  'js/brainui.js',
  'js/brief.js',
  'js/builder.js',
  'js/calibrate.js',
  'js/calpick.js',
  'js/calm.js',
  'js/care.js',
  'js/chatbot.js',
  'js/muhammad-knowledge.js',
  'js/muhammad-safety.js', 'js/danger-score.js', 'js/danger-weights.js', 'js/chat-feelings.js', 'js/name-line.js', 'js/follow-view.js',
  'js/chatui.js',
  'js/chat-outbox.js',
  'js/trip.js',
  'js/past-meal.js', 'js/journal.js',
  'js/twin-proposals.js',
  'js/twin-memory.js',
  'js/classes.js',
  'js/clean.js',
  'js/cloud-config.js',
  'js/coach-chat.js',
  'js/coach-extra.js',
  'js/coach-page.js',
  'js/coach-jump.js',
  'js/coach-squad.js',
  'js/coach-ur.js',
  'js/coach.js',
  'js/coachinbox.js',
  'js/combine/combine.js',
  'js/combine/plates.js',
  'js/sportplay.js',
  'js/combine/screens.js',
  'js/combine/bodyreport.js',
  'js/combine/tests.js',
  'js/combine/ui.js',
  'js/combine/flow.js',
  'js/compat-check.js',
  'js/cycle/adjust.js', 'js/cycle/ahead.js', 'js/cycle/calendar.js', 'js/cycle/glance.js', 'js/cycle/numbers.js', 'js/cycle/byphase.js', 'js/cycle/phase-labels.js', 'js/cycle/phase-training.js', 'js/cycle/pregnancy-heart.js', 'js/cycle/restore.js', 'js/cycle/overview-ui.js',
  'js/cycle/asks.js',
  'js/cycle/checkins.js',
  'js/cycle/comfort.js',
  'js/cycle/insight.js',
  'js/cycle/energy.js',
  'js/cycle/todayblock.js',
  'js/onepage.js', 'js/cycle/ticks.js', 'js/cycle/likely.js', 'js/cycle/stage-tiles.js', 'js/cycle/fertile.js', 'js/cycle/learn.js', 'js/cycle/foodhold.js', 'js/cycle/outside.js',
  'js/cycle/companion.js',
  'js/cycle/dates.js',
  'js/cycle/doctorchecks.js',
  'js/cycle/flags.js',
  'js/cycle/learning.js',
  'js/cycle/midlife.js', 'js/cycle/symptom-score.js', 'js/cycle/symptom-score-ui.js',
  'js/cycle/model.js',
  'js/cycle/patterns.js',
  'js/cycle/phase.js',
  'js/cycle/predict.js',
  'js/cycle/pregnancy.js',
  'js/cycle/premenstrual.js',
  'js/cycle/sleepwindows.js',
  'js/cycle/impact.js',
  'js/cycle/sleepstreak.js',
  'js/cycle/stated.js',
  'js/cycle/sleepoffer.js',
  'js/cycle/sleepdates.js',
  'js/cycle/reminders.js',
  'js/cycle/store.js',
  'js/cycle/summary.js',
  'js/cycle/tempshift.js',
  'js/cycle/ui.js',
  'js/cycle/visibility.js',
  'js/cycle/wearables.js',
  'js/dash.js',
  'js/demo.js',
  'js/detect.js',
  'js/diagnostics.js', 'js/clip-mark.js', 'js/clip-scan.js', 'js/clip-mark-ui.js', 'js/two-check.js',
  'js/dietplan.js',
  'js/dietvoice.js',
  'js/done-ui.js',
  'js/lift-compare.js',
  'js/reward-loop.js',
  'js/walk-rewards.js',
  'js/eatout.js',
  'js/exercises.js',
  'js/squatdepth.js',
  'js/exvideos.js',
  'js/rehab-model.js',
  'js/rehab-model-weights.js',
  'js/fatsecret.js',
  'js/feedback.js',
  'js/fitage-ui.js',
  'js/fitnessage.js',
  'js/food-ur.js',
  'js/valuebar.js',
  'js/healthhub.js', 'js/daily-inputs.js', 'js/local-day.js', // local-day: the calendar day on the phone clock (25 Dec 2026)
  'js/comprules.js',
  'js/homeplan.js', 'js/homecontext.js', 'js/homestrip.js', 'js/homeview.js', 'js/receipt.js', // Home strip and wording (journey brief, 19 Dec 2026)
  'js/food.js', 'js/food-target.js', // one date-aware meal target for every reader (21 Dec 2026, QK 4.7 B1-4)
  'js/foodmemory.js',
  'js/foodphoto.js',
  'js/photo-refine.js',
  'js/foodcloud.js',
  'js/foodplus.js',
  'js/foodplus-ui.js',
  'js/recipe-reader.js', 'js/recipe-ref.js', 'js/recipe-outcome.js', 'js/weekplan.js', 'js/ig-flags.js', 'js/ig-store.js', 'js/ig-ui.js', // QK brief 02 (25 Dec 2026)
  'js/foodweek.js',
  'js/foodviews.js', 'js/supptoday.js', 'js/supptoday-ui.js', 'js/log-next.js', 'js/foodboard.js', 'js/foodboard-ui.js', // goal, week grid, one page per number, 30-day squares (29 Dec 2026)
  'js/foodquick.js',
  'js/foodrank.js',
  'js/formscore.js',
  'js/foods-indb.js',
  'js/foodsync.js',
  'js/fooddays.js',
  'js/foodexport.js',
  'js/microdata.js',
  'js/micros-ui.js',
  'js/micros.js',
  'js/coach-food.js',
  'js/foodtext.js', 'js/not-food.js', 'js/foodsugar.js', 'js/foodfix.js', // 23 Dec 2026: sugar question and spoken corrections (cache number left for the merge)
  'js/frequency.js',
  'js/fuzzy.js',
  'js/fx.js',
  'js/gait.js',
  'js/health.js',
  'js/health-ui.js', 'js/sleep-core.js', 'js/sleep-ui.js', 'js/wear-cloud.js', 'js/wear-cloud-ui.js', 'js/sleep-insight.js', 'js/mind-lib.js', 'js/mind-lib-ui.js', 'js/mind-learn.js', 'js/mind-paths.js',
  'js/hr.js',
  'js/heartbeat.js',
  'js/heart3d.js', 'js/heart3d-worker.js',
  'js/proto-flags.js',
  'js/urdu-pause.js',
  'js/hud.js',
  'js/fightcamp.js',
  'js/fueltiming.js',
  'js/goaltext.js',
  'js/goalweight.js',
  'js/hydration.js',
  'js/journey.js',
  'js/laterq.js',
  'js/lgnext.js',
  'js/lghome.js',
  'js/mindview.js',
  'js/barrier.js',
  'js/barrier-ui.js',
  'js/opportunity.js', // canonical opportunities: confirmed misses only (17 Dec 2026)
  'js/changed-ui.js', // "Something changed?" on the Today card (17 Dec 2026)
  'js/todaycard.js',
  'js/evidence.js', 'js/wins.js', 'js/acts.js', 'js/activities-ui.js', 'js/winstory.js', 'js/winstory-ui.js', 'js/homecard.js', 'js/periods.js', 'js/scoresync.js', 'js/season.js', 'js/boardstate.js', 'js/awards.js', 'js/usage.js', 'js/cohort.js', 'js/feedback-ui.js',
  'js/combine/dropjump.js',
  'js/learn.js',
  'js/learn-ui.js',
  'js/chat-emergency.js',
  'js/helpnow.js',
  'js/helpnow-ui.js',
  'js/workout-evidence.js',
  'js/workoutsync.js',
  'js/personal-model.js',
  'js/personal-model-app.js',
  'js/lifelog.js',
  'js/jump.js',
  'js/kneetest.js',
  'js/kneecave.js',
  'js/lab-demo.js',
  'js/lab-ui.js',
  'js/lab3d.js',
  'js/lab3d-calib.js',
  'js/lab-twophone.js',
  'print/lab-board.pdf',
  'js/leaderboard.js',
  'js/activity-gate.js', // 18 Dec 2026: one activity decision (V300 audit Phase 1)
  'js/compevidence.js', // 18 Dec 2026: one competition-evidence layer (V300 audit Phase 2)
  'js/library-athlete.js',
  'js/library-extra.js',
  'js/library-gaps.js',
  'js/library-more.js',
  'js/library.js',
  'js/liftfix.js',
  'js/weaklinks.js',
  'js/weaklinks-ui.js',
  'js/bioscan.js',
  'js/bioscan-ui.js',
  'js/bloods-rules.js',
  'js/bloods-guards.js',
  'js/bloods-switch.js',
  'js/skin-rules.js',
  'js/genes.js',
  'js/genes-ui.js',
  'js/skin-summary.js',
  'js/bloods-report-plan.js',
  'js/bloods-report-plan-ui.js',
  'js/bloods-context.js',
  'js/blood-upload-guard.js', // 23 Dec 2026 (female brief, Layer 2)
  'js/bloods-stage.js',
  'js/bloods-age.js', 'js/bloods-csv.js', // 25 Dec 2026 (five-star roadmap, Longevity): under-18 gate on the blood screens; spreadsheet file made on the phone
  'js/bloods-coverage.js',
  'js/doctor-summary.js',
  'js/bio-ask.js',
  'js/grip-norms.js',
  'js/photo-guide.js',
  'js/shed-lookback.js',
  'js/health-profile.js',
  'js/bloodsplan.js',
  'js/bloodsplan-ui.js',
  'js/connections.js',
  'js/connections-ui.js',
  'js/trainask-ui.js',
  'js/nocal.js',
  'js/quickstart.js',
  'js/quickstart-ui.js',
  'js/entry-links.js',
  'js/entry-ui.js',
  'js/acquisition.js',
  'js/firstaction.js', 'js/progress-trial.js', 'js/record-void.js',
  'js/weather.js',
  'js/weekreview.js',
  'js/experiment.js',
  'js/askbudget.js',
  'js/hear.js',
  'js/owner.js',
  'js/signup-draft.js',
  'js/first-open.js', 'js/signup-about.js', // first open (25 Dec 2026): first taps on the Welcome screen, before the app arrives
  'js/plan-change.js',
  'js/anatomy-rig.js',
  'js/announce.js', 'js/dept-verdicts.js', 'js/twin-supervise.js',
  'js/capture-timing.js',
  'js/inspect-turn.js',
  'js/move-contract.js',
  'js/pair-session.js',
  'js/plan-ledger.js',
  'js/community/api.js', 'js/community/budget.js', 'js/community/challenge.js', 'js/community/change-review.js', 'js/community/club-accept.js', 'js/community/club-coach.js', 'js/community/club-ui.js', 'js/community/club.js', 'js/community/comeback.js', 'js/community/friends.js', 'js/community/friends-ui.js', 'js/community/friends-moderate.js', 'js/community/photo-check.js', 'js/community/photo-model.js', 'js/community/flags.js', 'js/community/goal.js', 'js/community/life-event.js', 'js/community/local-updates.js', 'js/community/plan-test.js', 'js/community/simplify.js', // 25 Dec 2026: community (brief 03); fetched only when a community switch is on
  'js/decision.js', 'js/decision-ui.js', 'js/twin-coord.js', 'js/twin-consent.js', 'js/twin-adapters.js', 'js/twin-home.js', 'js/twin-fresh.js', 'js/twin-whatif.js', 'js/maternal-urgent.js', // 23 Dec 2026: one dated decision; the 45 → 20 minute sheet (master brief §06)
  'js/move-ui.js', 'js/skeleton3d.js', 'js/live-skeleton.js', 'js/live-skeleton-flags.js', 'js/live-skeleton-gl.js', 'js/live-skeleton-ui.js', 'js/live-skeleton-native.js', 'js/live-skeleton-replay.js', 'js/muscles3d.js', 'js/anatomy-4d.js', 'js/anatomy-viewer.js', 'js/anatomy-viewer-ui.js', 'js/gut.js', 'js/organs.js', 'js/organs3d.js', 'js/bowl.js', 'js/bowl-ui.js', 'js/gutguide.js', 'js/gutguide-ui.js', 'js/fooddepth.js', 'js/foodcam-ui.js', 'js/portion.js', 'js/replay-pose.js',
  'js/coach-move.js',
  'js/move-preview.js',
  'js/rehab-guard.js',
  'js/set-coach.js',
  'js/sport-priority.js',
  'js/score-preview.js',
  'js/bloods-signup.js',
  'js/pdftext.js',
  'js/coach-bloodplan.js',
  'js/hormones.js',
  'js/hormones-ui.js',
  'js/cycle/status-rules.js',
  'js/cycle/status.js',
  'js/cycle/setup-ui.js',
  'js/cycle/evidence.js',
  'js/bloods-tests.js',
  'js/brain-signals.js',
  'js/brain-rules.js',
  'js/brain-patterns.js',
  'js/brain-today.js',
  'js/brain-outcomes.js',
  'js/bodyload.js', 'js/early-signal.js',
  'js/bodyload-ui.js',
  'js/mind-adapt.js',
  'js/cycle-care.js', 'js/cycle-care-ui.js', 'js/one-reason.js', 'js/coach-context.js', 'js/brain-hooks.js',
  'js/trainload.js', 'js/corework.js',
  'js/train-guard.js', 'js/loadone.js', 'js/workouts.js', 'js/run-guard.js', 'js/train-learn.js',
  'js/suppcheck-ui.js',
  'js/beauty/focus.js',
  'js/suppcheck.js',
  'js/quantity.js',
  'js/brain-report.js',
  'js/brain-checkin.js',
  'js/brain-today-ui.js',
  'js/coach-brain.js',
  'js/correctives-rules.js',
  'js/coach-correctives.js',
  'js/limb.js',
  'js/load.js',
  'js/lock.js',
  'js/listen.js',
  'js/pa.js',
  'js/lockon.js',
  'js/places-khi3.js',
  'js/places-khi4.js',
  'js/places-lhe4.js',
  'js/places-pk2.js',
  'js/places-isb3.js',
  'js/places-lhe3.js',
  'js/places-dxb2.js',
  'js/places-halal.js',
  'js/places-isb4.js',
  'js/places-khi5.js',
  'js/places-lhe5.js',
  'js/places-psh2.js',
  'js/places-isb3x.js',
  'js/places-isb4x.js',
  'js/places-isb5.js',
  'js/places-khi3x.js',
  'js/places-khi4x.js',
  'js/places-khi5x.js',
  'js/places-lhe3x.js',
  'js/places-lhe4x.js',
  'js/places-lhe5x.js',
  'js/places-psh2x.js',
  'js/places-rwp.js',
  'js/cities.js',
  'js/prolab.js',
  'js/bmcoach.js',
  'js/bmclock.js',
  'js/translit.js',
  'js/heavier.js',
  'js/whtr.js',
  'js/whtr-ui.js',
  'js/goals.js',
  'js/motivate.js',
  'js/confirm.js',
  'js/longevity-ui.js',
  'js/lg-core.js',
  'js/lg-model.js',
  'js/lg-history.js',
  'js/fit-ui-parts.js',
  'js/lg-lead.js',
  'js/steps.js', 'js/allergy-ask.js', 'js/food-names.js', 'js/hair-foods.js', 'js/food-answer.js', 'js/mind-hub.js', 'js/train-scores.js', 'js/cycle/dial.js', 'js/cycle/plain.js', 'js/cycle/settings-text.js',
  'js/lg-month.js',
  'js/organ-results.js',
  'js/organ-list-ui.js',
  'js/organ-ages.js',
  'js/organ-ages-ui.js',
  'js/lg-six.js',
  'js/lg-six-ui.js',
  'js/twin-real.js', 'js/twin-human-gl.js', 'js/twin-muscles.js', 'js/twin-motion.js', 'js/twin-cut.js', 'js/twin-home3d.js', 'js/twin-look.js', 'js/twin-store.js', 'js/twin-body.js', 'js/twin-person-gl.js', 'js/twin-face.js', 'js/twin-face-points.js',
  'js/lg-physical.js',
  'js/lg-phys-ui.js',
  'js/lg-ui.js',
  'js/lg-flags.js',
  'js/bloods-ui.js',
  'js/biology.js',
  'js/bodycomp.js',
  'js/bodycomp-ui.js',
  'js/family.js',
  'js/family-ui.js',
  'js/trainmode.js',
  'js/skinzones.js',
  'js/skinheld.js',
  'js/skinroutine.js',
  'js/skinroutine-ui.js',
  'js/skinactives.js',
  'js/skinpacks.js',
  'js/skinproducts.js',
  'js/skin-picks.js',
  'js/skinproducts-ui.js',
  'js/skinfacts.js', // 29 Dec 2026: every product fact in one place
  'data/skin-products.json',
  'js/backnav.js',
  'js/picture.js',
  'js/picture-ui.js',
  'js/bloodread.js',
  'js/blood-guard.js',
  'js/bloodimport.js',
  'js/bloodimport-ui.js',
  'js/bloodalerts-ui.js',
  'js/bloodreport.js',
  'js/bloodreport-ui.js',
  'js/health-record.js',
  'js/camrelease.js',
  'js/labfitness.js',
  'js/labfitness-ui.js',
  'js/specialist.js',
  'js/checkin-entry.js',
  'js/longevity.js',
  'js/measure.js',
  'js/measure-quality.js',
  'js/memory.js',
  'js/menus.js',
  'js/mind.js',
  'js/motion.js',
  'js/nutrition.js',
  'js/nutrition-conditions.js',
  'js/nutrition-targets.js',
  'js/water.js', 'js/preg-food.js', 'js/test-replay.js',
  'js/cycle-food.js',
  'js/food-learn.js',
  'js/ramadan-plan.js',
  'js/food-prefs-ui.js',
  'js/micro-notes.js',
  // 23 Dec 2026, build 2 (nutrition)
  'js/micros-main.js',
  'js/micros-supp.js',
  'js/micros-gap.js',
  'js/micros-trend.js',
  'js/micros-target.js',
  'js/micros-ur.js',
  'js/plan-micros.js',
  'js/adapt-reason.js',
  'js/food-tips.js',
  'js/hand-portions.js',
  'js/log-speed.js',
  'js/eatout-picks.js',
  'js/nutrition-patterns.js',
  'js/food-build2-ui.js',
  'js/halal.js',
  
  'js/onboarding.js',
  'js/periodise.js',
  'js/personal.js',
  'js/posturefix.js',
  'js/places-asian.js',
  'js/places-chains2.js',
  'js/places-isb.js',
  'js/places-isb2.js',
  'js/places-khi.js',
  'js/places-khi2.js',
  'js/places-lhe.js',
  'js/places-lhe2.js',
  'js/places-local.js',
  'js/places-psh.js',
  'js/places-uae.js',
  'js/pose.js',
  'js/prayer.js',
  'js/programs.js',
  'js/progression.js',
  'js/push.js',
  'js/reader.js',
  'js/dailyname.js',
  'js/ramadanworship.js',
  'js/refresh.js',
  'js/rehab.js',
  'js/outcomes.js',
  'js/rehab-remind.js',
  'js/rehab-range.js',
  'js/rehab-flow.js',
  'js/safety.js',
  'js/localnotify.js',
  'js/reminders.js',
  'js/report-ui.js',
  'js/report.js',
  'js/rewards.js',
  'js/rom.js',
  'js/readplay.js',
  'js/reflect.js',
  'js/routine.js',
  'js/routines.js',
  'js/running.js',
  'js/rundrills.js',
  'js/gaitplan.js',
  'js/sprint.js',
  'js/run-ui.js',
  'js/scores.js',
  'js/scoreview.js',
  'js/hero.js',
  'js/theme.js',
  'js/share.js',
  'js/signals.js',
  'js/signature.js',
  'js/skin-ui.js',
  'js/skin.js',
  'js/sportsbio.js',
  'js/squad.js',
  'js/store.js',
  'js/sportscenes.js',
  'js/studio-home-model.js', 'js/studio-home.js', 'js/homeboard.js', 'js/appboard.js', // Studio pages (20 Dec 2026): loaded only when Studio is on; css/studio-home.css is not pre-cached
  'js/studio-lines.js',
  'js/studio.js',
  'js/sukoon.js',
  'js/supersets.js',
  'js/supplements.js',
  // Audit fixes, 23 Dec 2026 (journey): the shared health profile, the sign-up health question and safety check, who the plan is for.
  'js/signup-uses.js', 'js/learn-guard.js', 'js/learn-offer-ui.js', 'js/return-rule.js', 'js/me-sections.js', 'js/health-intake.js', 'js/pain-check.js', 'js/pain-check-ui.js', 'js/signup-flow.js', 'js/flow-ui.js', 'js/health-intake-ui.js', 'js/exercise-safety.js', 'js/person.js', 'js/limits.js',
  'js/sync.js',
  'js/setsync.js',
  'js/today.js',
  'js/vbt.js',
  'js/platetrack.js',
  'js/worklog.js',
  'js/cardio.js',
  'js/burn.js',
  'js/history.js',
  'js/photos.js',
  'js/photos-ui.js',
  'js/bests.js',
  'js/resttimer.js', 'js/startweight.js', 'js/beginnerstart.js',
  'js/platecalc.js',
  'js/lifthistory.js',
  'js/strength-ui.js',
  'js/musclefeel.js',
  'js/videos.js',
  'js/vitals.js',
  'js/cut-off.js', // 27 Dec 2026: what was open when the phone ended the page
  'js/voicecmd.js',
  'js/volume.js',
  'js/warmup.js',
  'js/sessioncap.js',
  'js/bodybuild.js',
  'js/goalplans.js', 'js/weeks.js', 'js/techniques.js', 'js/meetprep.js', 'js/loadplan.js', 'js/strengthforecast.js', 'js/lifts-card.js',
  'js/mommyplans.js',
  'js/youth.js',
  'js/lifestage.js',
  'js/lifestage-card.js', // 23 Dec 2026 (female brief): the "Cycle & life stage" card, the one resolver, the day card
  'js/lifestage-card-ui.js',
  'js/stage-resolver.js',
  'js/stage-rules.js',
  'js/stage-plan.js',
  'js/stage-plan-version.js',
  'js/stage-preview.js',
  'js/weekly.js',
  'js/phase.js',
  'js/diet-phase.js',
  'js/phase-now.js',
  'js/phase-train.js',
  'js/knowledge.js', 'js/stroke-signs.js',
  'js/rehab-share.js',
  'js/rehab-stop.js',
  'js/ir-safety.js',
  'js/ir-safety-forms.js',
  'js/rehab-adherence.js',
  'js/rehab-trend.js',
  'js/rehab-why.js',
  'js/rehab-now-ui.js',
  'js/rehab-period.js', 'js/rehab-period-view.js', 'js/rehab-period-ui.js', // 25 Dec 2026: Injury & Recovery reports
  'js/ir-text.js',
  'js/ir-daily.js',
  'js/ir-daily-ui.js',
  'js/ir-care.js',
  'js/ir-load.js',
  'js/ir-episodes.js','js/ir-permit.js',
  'js/ir-service.js','js/ir-catalogue.js','js/ir-routes-data.js', // cached only: no app file imports them (tests/ir-catalogue.test.mjs)
  'js/coach-rehab.js',
  'js/sportdepth.js',
  'js/restactivity.js',
  'js/mood.js',
  'js/moodui.js',
  'js/mind-breath.js',
  'js/mind-week.js',
  'js/mind-winddown.js',
  'js/mind-return.js',
  'js/ease-errors.js',
  'js/morning-flow.js',
  'js/ur-cards.js',
  'js/ur-cards-dict.js',
  'js/morning-flow-ui.js',
  'js/mind-plus-ui.js',
  'privacy.html',
  'js/healthsync.js',
  'js/videostep.js', 'js/filemodel.js',
  'js/fastcam.js',
  'js/reprange.js',
  'js/aigate.js',
  'js/skincheck.js',
  'js/skinscan.js',
  'js/skinfx.js',
  'js/onescan.js',
  'js/onescan-ui.js',
  'js/bodymesh.js',
  'js/scalplive.js',
  'js/scalplive-ui.js',
  'js/skinlayers.js',
  'js/skinlayers-worker.js',
  'js/scanprivacy.js',
  'js/skincheck-ui.js',
  'js/skincare.js',
  'js/skinface.js',
  'js/beauty/evidence.js',
  'js/beauty/profile.js',
  'js/beauty/patterns.js',
  'js/cycle/skintags.js',
  'js/hair.js',
  'js/hair-ui.js',
  'js/skin-entry.js',
  'js/skin-entry-ui.js',
  'js/skin-compare.js',
  'js/skin-escalation.js',
  'js/visit-summary.js',
  'js/hygiene-guide.js',
  'js/condition-alias.js',
  'js/scalp.js',
  'js/scalp-ui.js',
  'js/longevity-plan.js',
  'js/heartplan.js',
  'js/gut-ui.js',
  'js/braincheck.js', 'js/brain-ages.js',
  'js/alertness.js', // the two alertness checks, one engine (26 Dec 2026)
  'js/report-share.js', // approved figures for the coach copy and the social card (26 Dec 2026)
  'js/braincheck-ui.js',
  'js/senses.js',
  'js/senses-ui.js',
  'js/hearing.js',
  'js/hearing-ui.js',
  'js/bloodchart.js',
  'js/voicefood.js',
  'js/foodvoicematch.js',
  'js/food-mishear.js',
  'js/voicetier.js',
  'js/voicechain.js',
  'js/food-chains.js',
  'js/voicetier-ui.js',
  'js/voicevocab.js',
  'js/everyday.js',
  'js/voicecloud.js',
  'js/surahplay.js',
  'js/joints.js',
  'js/joints-ui.js',
  'js/joints-proms-data.js',
  'js/body3d.js',
  'vendor/vision_bundle.mjs',
  'vendor/wasm/vision_wasm_internal.js',
  'vendor/wasm/vision_wasm_internal.wasm',
  'models/pose_landmarker_lite.task',
  'models/twin/person.bin', 'models/twin/human.bin', 'models/twin/shell.bin', 'models/twin/skin-m.webp', 'models/twin/skin-w.webp', 'models/twin/wear-m.webp', 'models/twin/wear-w.webp', 'models/twin/hair-short.webp', 'models/twin/hair-tied.webp', 'models/twin/hair-long.webp', 'models/twin/lashes.webp', 'models/twin/brows.webp', 'models/twin/shoes.webp', 'models/twin/eye.webp', // the twin on Home (27 Dec 2026)
  'audio/cues/manifest.json',
  'audio/din/d0.wav',
  'audio/din/d1.wav',
  'audio/din/d2.wav',
  'audio/din/d3.wav',
  'audio/din/d4.wav',
  'audio/din/d5.wav',
  'audio/din/d6.wav',
  'audio/din/d8.wav',
  'audio/din/d9.wav',
  'audio/din/noise.wav',
  'data/quran-hifz.json',
  'data/quran/index.json',
  'data/quran/pages.json',
  'js/jumps.js',
  'js/program-check.js',
  'js/train-adherence.js',
  'js/train-rx-ui.js',
  'js/train-rx.js',
  'js/rehab-progress.js',
  'js/run-offer.js',
  'js/jump-avg.js',
  'js/programmes-ui.js',
  'js/hybrid.js',
  'js/hybrid-ui.js',
  'js/run-adapter.js',
  'js/runtrack.js',
  'js/runprivacy.js',
  'js/segments.js',
  'js/runsocial.js',
  'js/readyone.js',
  'js/rheum.js',
  'js/server3d-ui.js',
  'js/perflab.js', 'js/measure-envelope.js',
  'js/perflab-rules.js',
  'js/perflab-ui.js',
  'js/perflab-cloud.js',
  'js/perflab-history.js', 'js/perflab-conditions.js', 'js/perflab-export.js', 'js/perflab-history-ui.js', // 22 Dec 2026 (five-star, Performance Lab): results over time, test conditions, export
  'js/deep-config.js',
  'js/deep.js', 'js/deep-pair.js',
  'js/deep-ui.js',
  'js/deep-upload.js',
  'js/deep-clip.js',
  'js/coach-perflab.js',
  'js/server3d.js',
  'js/walking.js',
  'js/fuse3d.js'
];
/* ---------- Install, update and serving (reliability, 22 Dec 2026: docs/roadmap/reliability.md) ----------
 * What was wrong (measured and reproduced in tests/sw-update.cjs):
 *   • app code was network-first, so every open downloaded all of it again (about 390 files, 2.6 MB compressed) before
 *     Home could be used: about a minute on a weak 3G signal, every time, although a full copy was on the phone;
 *   • answers from the network were written into the installed copy file by file. After a deploy the copy on the phone
 *     became part old, part new; opened later with no signal, a new app.js could meet an old module and not start;
 *   • a new version took over a page that was still running the old one (skipWaiting on install).
 * Now the installed copy is one complete build and is never changed piece by piece:
 *   • install: every file is checked with the server (cache: 'no-cache': the browser's own copy is used only when
 *     the server confirms it is still current, so nothing unchanged is downloaded twice and nothing stale gets in)
 *     and the copy is written only when ALL of them arrived. One failed file = nothing written, the version in use carries on, the browser tries again;
 *   • serving: files of the build come from the installed copy (instant, the same with or without signal). Only files
 *     outside the build (Studio styles, fonts, images loaded on first use) go to the network and are kept after;
 *   • update: a new build waits until the page says it is safe (js/reliability.js: straight away while the app is
 *     starting, otherwise the member is offered "Update now", otherwise the next time the app is opened). The old
 *     build serves the running page until then, so old and new files are never mixed;
 *   • if a deploy forgot to change CACHE, the copy would never update. So on each open the worker compares the
 *     server's index.html and js/app.js (headers only) with the copy; if they differ it fetches the whole build again,
 *     tells the page, and swaps it in when a page next starts to load.
 */
const fresh = async () => {
  const urls = [...new Set(SHELL)], got = new Array(urls.length); let i = 0;
  // Each file is read to its end here, so a download that breaks half-way fails the install instead of the copy.
  const one = async () => { while (i < urls.length) { const n = i++, r = await fetch(new Request(urls[n], { cache: 'no-cache' })); if (!r.ok) throw new Error(`${urls[n]}: HTTP ${r.status}`); got[n] = [urls[n], new Response(await r.arrayBuffer(), { status: 200, headers: r.headers })]; } };
  await Promise.all(Array.from({ length: 12 }, one)); // 12 at a time: gentle on a weak link, every file must arrive
  return got;
};
const putAll = async entries => { const c = await caches.open(CACHE); await Promise.all(entries.map(([u, r]) => c.put(u, r.clone()))); };
// No room for the new build: an old build kept for a page that is still open (below) makes way, and it is tried once more.
const store = entries => putAll(entries).catch(async err => { if (!(await dropOld())) throw err; return putAll(entries); });
self.addEventListener('install', e => e.waitUntil(fresh().then(store).then(() => { if (!self.registration.active) return self.skipWaiting(); /* first install: nothing older is running */ })));
self.addEventListener('message', e => { if (e.data === 'skipWaiting') self.skipWaiting(); if (e.data === 'need-room' && !coming()) e.waitUntil(dropOld().catch(() => {})); }); // need-room: the member's own data could not be saved (js/reliability.js)
// Caches the person chose to keep (a surah downloaded for offline, js/surahplay.js) survive app updates.
const EXTRA = CACHE + '-extra', STAGED = CACHE + '-staged', META = 'shred-sw-meta'; // files outside the build, loaded on first use; a re-fetched build waiting its turn; when the copy was last checked
const KEEP = ['shred-quran-audio', EXTRA, STAGED, META];
// 26 Dec 2026 (launch audit A09): an update removes only this app's own old builds (shred-qk-v…). Before this it removed
// every other cache on the address, a meal photo shared a moment earlier included. That photo (qk-shared) is used once by
// js/food.js; one nobody opened goes at the first update a day or more after an update first saw it. [J] one day.
const OLD_BUILD = /^shred-qk-v\d/, SHARE_KEEP_MS = 24 * 3600e3;
const oldShare = async () => {
  try {
    if (!(await caches.has('qk-shared'))) return;
    const c = await caches.open('qk-shared'), r = await c.match('shared-meal'), seen = await c.match('seen'); if (!r) return;
    const id = `${r.headers.get('x-taken')}|${(await r.clone().blob()).size}`, was = seen ? await seen.json() : null;
    if (was?.id !== id) await c.put('seen', new Response(JSON.stringify({ id, at: Date.now() })));
    else if (Date.now() - was.at >= SHARE_KEEP_MS) await caches.delete('qk-shared');
  } catch { /* the photo stays; the update goes on */ }
};
/* 30 Dec 2026: a page left open while a new build takes over keeps its own old files (tests/sw-update.test.mjs part 5).
 * The browser can hold a new build back for minutes, and another tab can bring it in, so the switch can come while the
 * member is using the app; the page is then not reloaded under them (js/reliability.js). The files it loads later must
 * be the ones it was built with: of 8 real version changes, one broke 9 of 80 on-demand parts and another 14 of 82.
 *   • at the switch the pages this worker inherits are written down with the name of their build (the worker can be stopped
 *     at any time, so never in memory only), and that build is kept. One old build at most, the newest that has a page open;
 *   • those pages, and the background workers they start, read that build. A page load always gets the new one;
 *   • a code file it does not hold is refused, never replaced by a new one, and that page is told a new version is ready;
 *   • it goes at the first page load after its last page closed (a reload counts: looked at once its new page is in place), or when the phone is short of room. A page that is no
 *     longer listed is remembered as "gone", so if it comes back it is refused, never given new code. */
const OLD = 'old-pages', ROOM = 100e6; // [J] free room under which the old build is not kept: about two and a half builds of 39 MB
const isBuild = k => OLD_BUILD.test(k) && !/-(extra|staged)$/.test(k);
let oldNote = null; // { cur, build, ids: pages on that build, gone: pages whose build is no longer kept }
const readOld = () => (oldNote ||= caches.open(META).then(c => c.match(OLD)).then(r => (r ? r.json() : null)).catch(() => null));
const save = async o => (await caches.open(META)).put(OLD, new Response(JSON.stringify(o)));
let turn = Promise.resolve(); // one change at a time: pages and workers start together
/** f gets the note and returns the new one, or null for no change. must (at the switch): if it cannot be saved the old build makes way, then once more. */
const change = (f, must) => (turn = turn.catch(() => {}).then(readOld).then(f).then(async o => {
  if (!o) return; oldNote = Promise.resolve(o);
  await save(o).catch(async () => { if (!must) return; const p = { ...o, build: null, ids: [], gone: [...o.gone, ...o.ids] }; oldNote = Promise.resolve(p); if (o.build) await remove(o.build); await save(p).catch(() => {}); });
}));
const idsOf = async opt => (await self.clients.matchAll({ type: 'all', ...opt })).map(c => c.id).filter(Boolean);
const hasRoom = async () => { try { const { quota, usage } = await self.navigator.storage.estimate(); return !(quota - usage < ROOM); } catch { return true; } };
const coming = () => !!(self.registration.waiting || self.registration.installing); // a build on its way may carry the old one's name (a release taken back): nothing is tidied until it is in
const remove = async build => { if (build && build !== CACHE) await Promise.all([build, build + '-extra'].map(k => caches.delete(k))); }; // never the build in use
const dropOld = async () => { let had = null; await change(o => { had = o?.build; return had ? { ...o, build: null, ids: [], gone: [...o.gone, ...o.ids] } : null; }); if (!had || had === CACHE) return false; await remove(had); return true; };
// At the switch. matchAll without includeUncontrolled: by now the pages of the build before answer to this worker, while one
// that was never under a worker (a first visit, a forced refresh) holds the server's files, not that build's.
const noteOld = () => (oldNote = null, change)(async was => { // read afresh: the worker before may have changed it
  const names = await caches.keys(), open = await idsOf(), all = await idsOf({ includeUncontrolled: true });
  const back = was?.build === CACHE ? was.ids : [], listed = back.length ? [] : was?.ids || [], held = listed.filter(i => all.includes(i)), gone = [...(was?.gone || []), ...listed.filter(i => !all.includes(i))], mine = open.filter(i => !held.includes(i) && !gone.includes(i) && !back.includes(i)); // back: this build again, its pages are current
  // The build just replaced: as written down; else the oldest one here (one that never took over was downloaded later). This
  // build again (a release taken back before it took over): its pages are not old.
  const last = was?.cur === CACHE ? null : was && names.includes(was.cur) ? was.cur : names.find(k => isBuild(k) && k !== CACHE && k !== was?.build);
  let build = null, ids = [];
  if (last && mine.length) { build = last; ids = mine; gone.push(...held); } else if (held.length) { build = was.build; ids = held; }
  if (build && !(await hasRoom())) { gone.push(...ids); build = null; ids = []; }
  return { cur: CACHE, build, ids, gone: gone.slice(-50) }; // [J] 50: far more than are ever open
}, true).then(readOld).then(o => o?.build);
const tidyOld = async () => {
  if (coming() || !(await readOld())?.build) return;
  if (!(await hasRoom())) return dropOld();
  let done = null;
  await change(async o => { const all = await idsOf({ includeUncontrolled: true }), ids = o.ids.filter(i => all.includes(i)); if (!o.build || ids.length) return null; // nothing moves while one is open: a worker just starting is not listed yet
    done = o.build; return { ...o, build: null, ids, gone: [...o.gone, ...o.ids].slice(-50) }; });
  if (done) await remove(done);
};
let looked = ''; // the last new page after which the old one was looked for
/** The build of the page asking: a name, '' when it is no longer kept, null for a page of this build. */
const buildOf = async e => {
  if (e.request.mode === 'navigate' || !e.clientId) return null;
  const o = await readOld(), list = o?.ids.includes(e.clientId) ? 'ids' : o?.gone.includes(e.clientId) ? 'gone' : null;
  if (!list) { if (o?.build && looked !== e.clientId) { looked = e.clientId; try { e.waitUntil(tidyOld().catch(() => {})); } catch { /* at the next page load */ } } return null; }
  if (/worker$/.test(e.request.destination) && e.resultingClientId) await change(n => { const l = n.ids.includes(e.clientId) ? 'ids' : 'gone'; return n[l].includes(e.resultingClientId) ? null : { ...n, [l]: [...n[l], e.resultingClientId] }; });
  return list === 'ids' ? o.build : '';
};
const fromOld = async (e, build) => {
  for (const k of build ? [build, build + '-extra'] : []) if (await caches.has(k)) { const r = await (await caches.open(k)).match(e.request, { ignoreSearch: true }); if (r) return r; }
  const at = new URL(e.request.url).pathname; if (!/\.m?js$/.test(at) || /\/vendor\//.test(at)) return null; // no app code: pictures, styles, data and camera files as for any page
  self.clients.get(e.clientId).then(c => c?.postMessage({ type: 'shred-refused' })).catch(() => {});
  return Response.error();
};
self.addEventListener('activate', e => e.waitUntil(noteOld().catch(() => null).then(keep => caches.keys().then(ks => Promise.all(ks.filter(k => OLD_BUILD.test(k) && k !== CACHE && !KEEP.includes(k) && !(keep && (k === keep || k === keep + '-extra'))).map(k => caches.delete(k))))).then(oldShare).then(() => self.clients.claim())));
// A deploy that did not change CACHE: compare two files by their headers, at most once every ten minutes; a full
// re-download at most once a day (a host whose headers change by themselves must not make the phone download the app
// over and over).
let checkedAt = 0, healing = null;
const tag = r => (r && r.ok ? r.headers.get('etag') || r.headers.get('last-modified') || '' : '');
const stale = async () => {
  const c = await caches.open(CACHE);
  for (const u of ['index.html', 'js/app.js']) {
    const have = tag(await c.match(u)); if (!have) return false; // nothing to compare with: leave it
    const now = tag(await fetch(new Request(u, { method: 'HEAD', cache: 'no-store' })));
    if (now && now.replace(/^W\//, '') !== have.replace(/^W\//, '')) return true;
  }
  return false;
};
// 25 Dec 2026 (Pakistan and UAE fit): the phone's data-saver setting. The repair download below fetches the whole
// build again (about 19 MB of files before compression) without the member asking. With data saver on it now waits a
// week between repairs instead of a day. [J] 7 days: long enough to matter on a small data bundle, short enough that a
// forgotten version number still heals. A NEW version (CACHE changed) is not held back by this: an app that is part old
// and part new is a safety matter, and that download is the browser's own update, which this file does not time.
// navigator.connection is not offered by every browser (Safari has none): there the setting cannot be read, and
// nothing changes.
const dataSaver = () => { try { return self.navigator?.connection?.saveData === true; } catch { return false; } };
const HEAL_EVERY_MS = 24 * 3600e3, HEAL_EVERY_SAVER_MS = 7 * 24 * 3600e3;
const lastHeal = async () => { try { const r = await (await caches.open(META)).match('healed-at'); return r ? +(await r.text()) || 0 : 0; } catch { return 0; } };
// The re-fetched build waits in STAGED and replaces the installed one only when a page starts to load (adopt, below):
// swapping files under a page that is half-way through loading would be the very mix this is here to prevent.
const heal = () => {
  if (healing || Date.now() - checkedAt < 10 * 60e3 || self.registration.waiting || self.registration.installing) return healing;
  checkedAt = Date.now();
  return (healing = (async () => {
    if ((await caches.has(STAGED)) || !(await stale()) || Date.now() - (await lastHeal()) < (dataSaver() ? HEAL_EVERY_SAVER_MS : HEAL_EVERY_MS)) return;
    const got = await fresh(); // every file, or nothing
    await (await caches.open(META)).put('healed-at', new Response(String(Date.now())));
    const st = await caches.open(STAGED);
    await Promise.all(got.map(([u, r]) => st.put(u, r)));
    await st.put('__ready', new Response('1')); // written last: a staged copy without it is not complete
    (await self.clients.matchAll({ type: 'window' })).forEach(c => c.postMessage({ type: 'shred-updated' }));
  })().catch(() => {}).finally(() => { healing = null; }));
};
const adopt = async () => {
  if (!(await caches.has(STAGED))) return;
  const st = await caches.open(STAGED);
  if (await st.match('__ready')) {
    const c = await caches.open(CACHE);
    for (const k of await st.keys()) { if (/__ready$/.test(k.url || k)) continue; const r = await st.match(k); if (r) await c.put(k, r); }
  }
  await caches.delete(STAGED); // if the worker is stopped before this line, the next page load copies again: same result
};
// "Share" a meal photo from the gallery or WhatsApp to Shred (Android): keep the photo, open Food, QK reads it.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'POST' || !new URL(e.request.url).pathname.endsWith('/share-meal')) return;
  e.respondWith((async () => {
    try {
      const form = await e.request.formData(), file = form.get('photo');
      if (file && file.size) await (await caches.open('qk-shared')).put('shared-meal', new Response(file, { headers: { 'content-type': file.type || 'image/jpeg', 'x-taken': String(file.lastModified || Date.now()) } }));
    } catch {}
    return Response.redirect('./?food=shared', 303);
  })());
});
// Retired for clients (QK final brief, 19 Dec 2026): Atlas modules and models and the skin cross-section. A page from an
// older cached build that still asks for them gets a 410 from here, with no network request and nothing cached. Same list
// as RETIRED_PATHS in js/asset-registry.js (tests/atlas-retired.test.mjs checks both).
const RETIRED = /\/(models\/atlas-v2\/|js\/atlas-v2\/|js\/skin3d(-worker)?\.js)/;
self.addEventListener('fetch', e => {
  if (e.request.method === 'GET' && e.request.url.startsWith(self.location.origin) && RETIRED.test(new URL(e.request.url).pathname)) { e.respondWith(new Response('', { status: 410, statusText: 'Retired' })); return; }
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin)) return;
  if (/\/app-status\.json$/.test(new URL(e.request.url).pathname)) return; // the must-update switch (js/must-update.js): always from the network, never kept
  if (/\/media\//.test(e.request.url)) return; // demo videos: left to the browser (they load in parts, which the cache can't store)
  const heavy = /\/(models|audio|vendor|data\/quran)\//.test(e.request.url); // the Quran text never changes: cache-first
  // The page reads the build ID from sw.js (js/build.js): answer with the build this worker serves.
  if (/\/sw\.js$/.test(new URL(e.request.url).pathname)) { e.respondWith(buildOf(e).then(b => new Response(`const CACHE = '${b || CACHE}';\n`, { headers: { 'content-type': 'text/javascript' } }))); return; }
  if (e.request.mode === 'navigate') { e.waitUntil(Promise.resolve().then(heal).catch(() => {})); e.waitUntil(tidyOld().catch(() => {})); }
  // 22 Dec 2026: the installed build first (see the install handler). Was network-first, which downloaded the app
  // again on every open. Files outside the build are kept apart in EXTRA, so the build itself is never altered.
  const built = old => old || caches.open(CACHE).then(c => c.match(e.request, { ignoreSearch: true }));
  const extra = res => { if (res.ok) { const copy = res.clone(); caches.open(EXTRA).then(c => c.put(e.request, copy)).catch(() => {}); } return res; };
  const kept = () => caches.open(EXTRA).then(c => c.match(e.request));
  const home = () => caches.open(CACHE).then(c => c.match('index.html'));
  const own = () => buildOf(e).then(b => (b == null ? null : fromOld(e, b)));
  e.respondWith((e.request.mode === 'navigate' ? adopt().catch(() => {}) : own()).then(built).then(hit => hit || (heavy
    ? kept().then(k => k || fetch(e.request).then(extra))                                    // large files: first copy wins
    : fetch(e.request).then(extra).catch(() => kept().then(k => k || (e.request.mode === 'navigate' ? home() : null))))) // others: newest when online
    .then(r => r || Response.error()));
});
// A push from the daily job (tools/push-checkins.mjs) while the app is closed: check-in day, or a plan update from QK.
self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch {}
  // 20 Dec 2026 (QK decision H): the server sends generic words unless the client chose detail; a push that arrives with
  // none shows the generic line too, never a health instruction on the lock screen.
  e.waitUntil(self.registration.showNotification(d.title || 'Shred', {
    body: d.body || 'You have a reminder. Open Shred to see it.',
    icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: d.tag || 'qk-checkin', data: { url: d.url || './?tab=food' },
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  // 23 Dec 2026 (privacy.md section 8): a push may only open a page of this app. An address on another site (a forged
  // or mistaken push) opens Home instead.
  let url = './'; try { const u = new URL(e.notification.data?.url || './', self.registration.scope); if (u.origin === self.location.origin) url = u.href; } catch {}
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(cs => cs.length ? cs[0].focus().then(c => c.navigate?.(url) || c) : self.clients.openWindow(url)));
});
