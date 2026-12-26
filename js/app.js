// First import on purpose: the owner preview sandbox must be in place before any module reads storage.
import * as NOCAL from './nocal.js'; // 19 Dec 2026: one calorie-free rule (sign-up choice or settings)
import { askSupport, supportState, supportDelivered, supportAcknowledged, ackCovers, SUPPORT_TOAST, supportToast } from './dash.js'; // support request: 'sent' only after the server has it (13 Dec 2026 review, coach.md C1)
import * as OP from './ownerpreview.js';
import { installAlerts, paintAlerts } from './bloodalerts-ui.js'; // one safety banner for blood results on every screen (22 Dec 2026)
import { crisisLine as localHelp } from './safety.js';
import { videoHtml } from './exvideos.js';
import { listen as listenOnce, listening, stopListening, canListen } from './listen.js';
import * as store from './store.js';
import { makeRetry } from './sync-retry.js';
import { initDrafts } from './drafts.js';
import * as REL from './reliability.js'; // 22 Dec 2026: save and load notices (docs/roadmap/reliability.md)
import * as SD from './signup-draft.js';
import * as TWA from './twin-adapters.js'; // 25 Dec 2026 (Digital Twin brief): what each department hands to today's decision
import * as TWC from './twin-consent.js'; // the separate, optional choice for joined-up planning
import * as TWH from './twin-home.js'; // "Why today?": the Twin's account of today's one decision
import { syncSensesUrgent as twSyncSenses } from './senses.js'; // 25 Dec 2026 (Twin brief): urgent holds are re-read once at start
import { syncMaternalUrgent as twSyncMaternal } from './maternal-urgent.js';
import { syncJointUrgent as twSyncJoint } from './rehab-flow.js';
import { syncBloodsUrgent as twSyncBloods, syncRenalReview as twSyncRenal } from './bloodsplan.js';
import * as DEC from './decision-ui.js'; // 23 Dec 2026: one dated decision for today and the "I only have N minutes" sheet (js/decision.js)
import * as PC from './plan-change.js'; // Keep / Adjust / Move / Rest, one generic today-only change (complete brief, section 9)
import { RUN_GOALS } from './run-adapter.js';
import * as HYB from './hybrid.js'; // the same calendar solver the Training tab uses, so the sign-up preview is the saved week // sign-up draft, kept apart from the live plan until Use my plan (complete brief, section 2)
import { localUserId as cycleLocalUserId, hasCycleRecord } from './cycle/store.js';
// What the owner check (js/owner.js) cannot see in S: the encrypted Cycle record (presence only), photos and imaging
// files in IndexedDB, the private sign-up draft and other stores outside S. Fails closed (19 Dec 2026, PHASE 1).
const ownerHeld = async () => ({ held: await owner.deviceHeld({ cycle: () => hasCycleRecord() }) });
import { say, registerAvatar, setMuted, greeting, CONFIG, setLang as setCoachLang, urduVoice, heard as heardLines, hush } from './coach.js';
import * as INBOX from './coachinbox.js'; // coach messages: received → available → displayed → read (19 Dec 2026, Phase 4)
import * as personal from './personal.js';
import { loadEntries } from './loadone.js'; // one load list and one spike rule
import * as TG from './train-guard.js';
import { progressionGuard } from './rehab-guard.js'; // 23 Dec 2026: asked at the moment a rehab programme would move on a phase
import * as TLEARN from './train-learn.js'; // swaps she keeps and the session length she finishes (learning, small and reversible) // beginner, sore areas, rehab and condition guards for training (23 Dec 2026)
import { healthFlagsOf, healthFlagMap } from './health-profile.js';
import * as R1 from './readyone.js';
import { initUrCards, urduReviewNote } from './ur-cards.js'; // Urdu for the cards added 22–23 Dec 2026; follows the language chosen on Nutrition or in Me
import { plainError } from './ease-errors.js'; // no raw error text in a notice (23 Dec 2026)
import * as morningFlowUI from './morning-flow-ui.js'; // one morning flow: body, mood and period asked once (23 Dec 2026)
import { addJump, mergeJumps } from './jumps.js';
import { fitItem } from './reprange.js';
import { youthItems, isYouth } from './youth.js';
import * as lifestage from './lifestage.js';
import * as WL from './worklog.js';
import * as JF from './jointflag.js';
import * as SU from './setups.js';
import * as OW from './outside.js';
import * as PL from './pastlog.js';
import * as CARDIO from './cardio.js';
import { withCore } from './corework.js'; // McGill Big 3 + one abs exercise at the end of every gym day (QK, 14 Dec 2026)
import * as memory from './memory.js';
import * as care from './care.js';
import { parse as parseVoice } from './voicecmd.js';
import { screen as screenWords } from './assistant-policy.js'; // the one shared safety and intent policy (23 Dec 2026)
import { initVoiceNote } from './voice-note-ui.js'; // voice notes on Talk to Muhammad (23 Dec 2026)
import { EXERCISES, RepEngine, allRules, estimateRIR, TIPS, BREATHING } from './exercises.js';
import { showDepthMeter, NOT_DEEP as DEPTH_WORDS } from './squatdepth.js';
import { FeedbackCoach, restSeconds } from './feedback.js';
// Speed (2026-12-09): the pose model code (js/pose.js + MediaPipe) loads when the camera is first used, not at start-up.
let POSE = null; const poseMod = () => import('./pose.js').then(m => (POSE = m));
// Warm-up (final brief §7, 19 Dec 2026): the first camera session used to open the camera and only then load the pose
// model, which can hold the page for seconds; End pressed meanwhile was ignored (audit perf.md: 15 s). Opening the setup
// screen now starts the load while the person reads the setup line. Once per page; a failure just allows another try.
let poseWarm = false;
const warmPose = () => { if (poseWarm) return; poseWarm = true;
  (globalThis.requestIdleCallback || (f => setTimeout(f, 300)))(() => poseMod().then(m => m.getVideoLandmarker(m.liveModelName())).catch(() => { poseWarm = false; })); };
const getVideoLandmarker = (...a) => poseMod().then(m => m.getVideoLandmarker(...a));
const drawPose = (...a) => POSE.drawPose(...a); // only called from camera frames, after startLive has loaded it
const liveModelName = () => POSE ? POSE.liveModelName() : (poseMod().then(() => { try { renderDiag(); } catch {} }), '…');
import * as AR from './arlive.js'; // ARKit live 3D tracking, picked per screen by js/tracker-table.js
import { toPx, viewOf, Smoother, OneEuro, jointVisibility, VIS_MIN, bestSide, angle } from './angles.js';
import * as acc from './accuracy.js';
import { MotionTracker, romSummary, torsoLen } from './motion.js';
import { analyseGait } from './gait.js';
import { analyseJumps } from './jump.js';
import { testAverage, jumpDayReadiness, historyLine as jumpLine, basisLine as jumpBasis, WHY as JUMP_WHY, SOURCE as JUMP_SOURCE } from './jump-avg.js'; // build 2, 23 Dec 2026: the day's average, not the best
import { analyseSingleLegSquat, kneeSay } from './kneetest.js';
import { BarTracker, estimate1RM, velocityZone, speedLabel } from './vbt.js';
import { practiceNote } from './measure-quality.js';
import { scaleFromPlate, scaleFromHeight, assessQuality, measuredFps, nearSideJoints, majorityView, timingPrecision } from './measure.js';
import { probeInterval, seekFrame, stepPlan, resolveSlow } from './videostep.js';
import { PlateTracker, plateFromTaps, toGray } from './platetrack.js';
import { testGate as testGateRaw, withoutImpact, selfChecksFor, recordSelfCheck, clinicianChecksFor, checksFor, phaseExercises, runHeld, pathwayFor, isQuota, safetyQuestions, safetyResult, ageGate, UNDER18_Q, UNDER18_CLEAR_Q, sessionStopQuestions, pauseForFlag, DISCHARGE_ITEMS, dischargeQuestions, dischargeResult, FLARE_ADVICE, ANTICOAG, recordReading, clinicianWords } from './rehab.js';
import { flareOn } from './rheum.js';
import { rangeTests, rangeProfile, adaptExercises, rangeLine, changeWords, rangeDiff, RANGE_RULES } from './rehab-range.js';
import { savedAnswers, rememberAnswers, answersCheck, lastPlanFor, flagAck, flagBanner, ACK_WORDS, flagOpen, resolveFlag, carryFlag, recordWarning, openWarning, resolveWarning, SELF_CLEAR, selfClearOn, recheckWarnings, recheckMessage, syncJointUrgent, startHeld, REASK_LEVELS } from './rehab-flow.js';
import { rehabSchedule, rehabAlertNow, defaultDays as remindDefaultDays, validRemind, remindWords, WEEKDAYS, REMIND_ID_BASE, REMIND_MAX } from './rehab-remind.js';
import { decideLegacy, restoredLegacy } from './setsync.js'; // QK decision K (20 Dec 2026)
import { decideShare, shareStatus, rehabRecord, recordCsv, exportName, endShare, endedCopies, removeEndedCopy } from './rehab-share.js';
import { imagingOn, scanRulesOn } from './rehab-imaging.js'; // scan reports in rehab intake: flag OFF until QK approves (docs/medgemma2-recommendation.html)
import * as IMG from './rehab-imaging-ui.js';
import * as IRC from './ir-camera-ui.js'; // 25 Dec 2026 (Injury & Recovery brief, 05 and G): capture request, one prescription, reported limits
import { ANGLE_LINE } from './perflab-history.js'; // 23 Dec 2026 (build 2): said wherever a joint angle is shown
import * as PCHECK from './program-check.js'; // 23 Dec 2026 (build 2): the plan per muscle and against ACSM 2026
import * as TRX from './train-rx.js'; import * as TRXUI from './train-rx-ui.js'; // 23 Dec 2026 (build 2): what a signed condition rule does
import { progressGate, mayAdvance } from './rehab-progress.js'; // 23 Dec 2026 (build 2): js/rehab-guard.js wired in; acts only once the physio's record is filled
import * as IRS from './ir-safety.js'; // 25 Dec 2026 (Injury & Recovery brief, helper "safety"): the shared safety checks (finish, age band, orders, start-of-exercise)
import * as IRF from './ir-safety-forms.js'; // the stop, weekly and finish forms: nothing pre-chosen, Yes / No / Not sure
import * as RSTOP from './rehab-stop.js'; // 25 Dec 2026 (Digital Twin brief, requirement 11): the one rehab stop answer, asked again at every start
import * as RRUI from './rehab-period-ui.js'; // 25 Dec 2026 (Injury & Recovery brief 02): the private weekly rehab report and the monthly chapter
import * as REHABNOW from './rehab-now-ui.js'; // 22 Dec 2026 (five-star, rehab): the hold leads, sessions by week, dated trend, why lines
import * as IRD from './ir-daily-ui.js'; // 25 Dec 2026 (Injury & Recovery brief §01/§03, care helper): the one daily card and its sheets
import * as SCAN from './rehab-scan-ui.js'; // tick-list rules: change the plan only with scanRules on (off until QK + physio sign docs/scan-rules-evidence.html)
import { decide as scanDecide, filterExercises as scanFilter, phaseAllowed as scanPhaseOk, signedOff as scanSigned } from './rehab-scan-rules.js';
import { OUTCOME_MEASURES, measuresFor, recordOutcome, outcomeTrend, trendWords, LICENCE_NOTE } from './outcomes.js';
import { CONDITIONS, COND, regionOf, AREAS, GENERAL_FLAGS, flagAdvice, triage, painLight, evaluatePhase, psfsScore, checkinDays, needsReview, consult, carePlan, dose,
  screenQueue, screenConditionFor, screenFindings, screenAdjust, affectedSide, screenCriteria, clinicianSetup, verifyPin, applyClinician, advanceBlock, canAdvance, reportData, reportText, REPORT_DISCLAIMER, grocLabel } from './rehab.js';
import { SENSOR_TESTS, TRIES, angleBetween, tiltFromVertical, steadyReading, isMoving, sensorResult, listenGravity } from './limb.js';
import { STRENGTH_TESTS, strengthFor, strengthSummary, DYNAMOMETER_GROUPS, saneQuestion, GROC, GROC_QUESTION, agreement, AGREEMENT_MIN_PAIRS, realChange, errorBand, agreementCsv } from './assess.js';
import { ROM_TESTS, runRomTest, qualityJoints } from './rom.js';
import { readiness, recommendToday, withBandSleep, sleepPrefill, sessionLoad, weekStats, loadSpike, dayKey } from './load.js';
import { initHealthUI, bandToday, bandHTML, healthEmptyHTML, askWorkoutTypes, queueFoodSync, connectAtSignup } from './health-ui.js';
import { initWearCloud } from './wear-cloud-ui.js'; // WHOOP, Oura, Garmin (23 Dec 2026)
import { WEAR } from './cloud-config.js';
import { readWorkout, saveWorkoutToHealth, nightSleepMin, canReadHealth, askHealth, storeName } from './health.js';
import * as BURN from './burn.js';
import * as HIST from './history.js';
import * as CP from './calpick.js';
import * as BESTS from './bests.js';
import * as MF from './musclefeel.js';
import './photos-ui.js'; // progress photos card (stays on the phone)
// Speed (2026-12-09): screens used now and then load the first time they are opened (see the *Mod loaders below).
const studioMod = () => import('./studio.js');
const saveClip = async (...a) => (await studioMod()).saveClip(...a), getClip = async (...a) => (await studioMod()).getClip(...a), deleteClip = async (...a) => (await studioMod()).deleteClip(...a);
const listClipIds = async (...a) => (await studioMod()).listClipIds(...a), startRecording = async (...a) => (await studioMod()).startRecording(...a), exportClips = async (...a) => (await studioMod()).exportClips(...a);
import { SessionRecorder, ErrorLog, downloadJSON, APP_VERSION } from './diagnostics.js';
import { buildId, loadBuildId } from './build.js'; // one build ID from sw.js CACHE (R2, 18 Dec 2026)
import { studioChoice, applyStudio, studioLit, markArea, isStudio, studioTitle } from './studio-shell.js'; // QK Studio preview shell (20 Dec 2026)
import { launchState, launchFlag } from './launch-flags.js';
import { LIBRARY, LIB, MUSCLES, KINDS, exFor } from './library.js';
import { HipThrustDemo, SquatDemo, BenchDemo, WalkDemo, BodyMapDemo, BODYMAP_SECS, BODYMAP_DEMO_STEPS, DEMO_W, DEMO_H, demoTimes } from './demo.js';
import { analyseBodyMap, personalFor, explainBodyMap, fitLines, bmParts, mergeBodyMap, BM_PARTS, TAPE, checkTape, withTape, cameraBody } from './bodymap.js';
import { BodyMapCoach } from './bmcoach.js';
import { BodyMapClock } from './bmclock.js';
import { sportIntent, sportReply, isGreeting, athleteNoSport, rehabTalk, greetReply, athleteReply, rehabReply } from './pa.js';
import { ProView } from './prolab.js';
import { standingInView, proportions, plausible, lockStep, LOCK_FRAMES } from './lockon.js';
import { heroScan } from './hero.js';
import { followUpDue } from './bloodread.js';
import { FormFX, drawDepthArc } from './fx.js';
import { TrackHUD } from './hud.js';
import * as rewards from './rewards.js';
import * as prog from './progression.js';
import * as brief from './brief.js';
import { icsFor, trainAlertNow, trainSchedule, trainMissCount, noReminderTime, TRAIN_ID_BASE, TRAIN_MAX, faithWindows, faithShift } from './reminders.js';
import * as EXP from './experiment.js';
import { notifyLevel, setCyclePeriods } from './signals.js';
import * as cycleCareUI from './cycle-care-ui.js'; // one card for a hard cycle day (23 Dec 2026)
import { oneReason } from './one-reason.js';
import * as rewardLoop from './reward-loop.js';
import { distressed as moodDistressed } from './mood.js';
import { coachFacts } from './coach-context.js';
import { foodHook as cycleFoodHook } from './cycle-care.js';
import { waterGoal as waterGoalUnits } from './weekly.js';
import * as refresh from './refresh.js';
import { CLOUD, cloudOn } from './cloud-config.js';
import { loadPlaces } from './menus.js';
import * as classes from './classes.js';
import * as routines from './routines.js';
import * as athletes from './athletes.js';
import * as sportplay from './sportplay.js';
import { fastMode, nativeFast, recordFast, routeUploads, uploadTimeScale, bestWebFps } from './fastcam.js'; // the app picks slow-motion itself
import { initCombine, renderCombine, finishCombine, finishCombineTrial, logCombineRefusal, currentFocus, isCombineMode, combineModeName, combineMinFps, combineMoving, combineView, combineSecs, combineIntro, gatesFor, COMBINE_MODES } from './combine/ui.js';
import { jumpCheck } from './combine/flow.js';
import { analyseBowling, analyseLanding } from './sportsbio.js';
import { initAssign } from './assign-ui.js';
import { Cloud, pushAll, pullMenus } from './sync.js';
import { recommend as recommendProgram } from './programs.js';
import { PROGRAMS, scheme as progScheme, weeklySets, currentDay, missedSwap, byId as builtinById, GOALS, pickProgram, defaultDays, COLLECTIONS, collectionOf } from './programs.js';
import * as builder from './builder.js';
import * as SS from './supersets.js';
import * as RT from './resttimer.js'; // rest on the clock, own rest per exercise, end beep (22 Dec 2026)
import * as SUI from './strength-ui.js'; // plates, tap Previous, history trend and records (22 Dec 2026)
import * as warm from './warmup.js';
import * as sessionCap from './sessioncap.js'; // short time cap on run and HYROX days, weekly run ramp
import { homeProgramFor } from './bodybuild.js'; // home muscle programmes (no equipment, bands)
import * as freq from './frequency.js';
import { ExerciseDetector, PICK_LIST } from './detect.js';
import { initCalm, renderCalm, startCalmNow, faithOn as calmFaithOn } from './calm.js';
import { initMindLib, renderMindLib, renderMindLibRow } from './mind-lib-ui.js'; // 23 Dec 2026: Mind library, programmes, what shows first
import { initMindPlus, renderMindPlus } from './mind-plus-ui.js'; // 22 Dec 2026 (five-star, Mind): welcome back, your week, wind-down
import { initMood, renderMood, renderMoodHome } from './moodui.js';
import { urgentToday } from './urgent-note.js'; // help before celebrations (M1, 18 Dec 2026)
import { buildCheckin, answeredFrom, heldUntilAccepted, acceptedToday } from './checkin-entry.js'; // an untouched check-in slider is never saved as an answer (one-phone brief §2)
import { openCamera, stopStream, releaseOnHide, needsReopen, videoLight } from './camrelease.js'; // camera release rules (one-phone brief §6, 22 Dec 2026)
import { bodyReviewOn, readProtoFlags, retireLegacyFlags } from './proto-flags.js'; // "Review my body" gate (js/twin/, 18 Dec 2026); the module loads only when on
// A lazy screen module that failed to load (offline, a blocked chunk) is not remembered: the next try fetches it again.
// Only the import is retried; a module that loaded is initialised once, so its listeners are never added twice (UX audit 19 Dec 2026).
function retryImport(p, clear) { return p.catch(e => { clear(); throw e; }); }
let twinUI = null; // js/twin/twin-ui.js once loaded; null means nothing of the review exists on this page
const twinMod = () => import('./twin/twin-ui.js').then(m => (twinUI = m));
const twinHost = () => ({ S, plan: () => !!S.program /* 25 Dec 2026, G07: a real plan, not logged workouts */, gate: () => gateNow() /* 23 Dec 2026 Codex P1: the one activity decision, for the weekly twin */, persist: () => persist(), go: id => tab(id), toast: m => toast(m), lib: LIB, persona: OP.previewOn() ? OP.previewPersona()?.id || 'preview' : null,
  anatomyOn: () => moveFlag('anatomyViewer'), openAnat: ctx => openAnat(ctx),
  rehab: () => { const p = S.rehab?.active, c = p && COND[p.cond]; return c?.area && areaJointOf(c.area) ? { area: areaJointOf(c.area), side: p.injured === 'R' ? 'R' : 'L' } : null; } });
let brainUI = null, brainLoaded = false;
const brainMod = () => (brainUI ||= retryImport(import('./brainui.js'), () => { brainUI = null; }).then(m => { m.initBrain({ S, persist: () => persist(), toast: m => toast(m), go: id => tab(id), say: (t, o) => say(t, o), afterMindTools: () => renderMindLibRow() }); brainLoaded = true; return m; }));
// A Mind tile ([data-brain], on the Mind and Sukoon screens) tapped before js/brainui.js has loaded: load it, then tap again.
document.addEventListener('click', e => { if (brainLoaded) return; const a = e.target.closest('[data-brain]'); if (!a) return; e.stopImmediatePropagation(); e.preventDefault(); brainMod().then(() => a.click()); }, true);
import { initLearn, renderLearn, learnedNow } from './learn-ui.js';
import * as dietWhere from './dietplan.js';
import * as learnMod from './learn.js';
import * as mindMod from './mind.js';
import { GAMES as BRAIN_GAMES, LAB as BRAIN_LAB, speedProgram } from './brain.js';
import * as LNX from './localnotify.js';
import { localDay } from './local-day.js'; // the phone's own calendar day, not the UTC day (25 Dec 2026, Pakistan and UAE fit)
import * as RA from './restactivity.js';
let readerUI = null, readerLoaded = null;
const readerMod = () => (readerUI ||= retryImport(brainMod().then(() => import('./reader.js')), () => { readerUI = null; }).then(m => { m.initReader({ S, persist: () => persist(), toast: m => toast(m) }); return (readerLoaded = m); }));
import * as dailyName from './dailyname.js';
import * as worship from './ramadanworship.js';
const loadSurah = async s => (await brainMod()).loadSurah(s), quranIndex = async () => (await brainMod()).quranIndex();
import { WEIGHTED, lastLoad, weekSummary } from './share.js';
import { initVitals, renderVitals, morningHrv, hrvDueThisMorning } from './vitals.js';
import { initFitAge, renderFitAge } from './fitage-ui.js';
import { initSleep, renderSleep } from './sleep-ui.js'; // Sleep screen (five-star build-out, 22 Dec 2026)
import { initLabFitness, render as renderLabFitness } from './labfitness-ui.js'; // lab-measured VO2 max / RMR reports, apart from estimates (one-phone brief §6)
import { initBoard, renderBoard, renderBoardCard, setRange as setBoardRange, resetBoard, leaveBoardScreen } from './board-ui.js';
import { dayWins, winsLine, toCelebrate, remember as rememberWins } from './wins.js';
import { homeSummary } from './homecard.js';
import * as ACTS from './acts.js';
import { winsHistoryHTML, handleWinsEvent } from './winstory-ui.js';
import { applyRewards, freezeTarget } from './scoresync.js';
import { saveLine, pending as pendingSaves, syncStatus } from './confirm.js';
import { track as trackUse, homeVisit, milestone, noteRoute, setSharing, accountChanged as usageAccount, presenceGate, quickStart as usageQuickStart, returnGap } from './usage.js';
import * as DIN from './daily-inputs.js';
import { mountFeedback } from './feedback-ui.js';
import { initHabits } from './habits-ui.js';
import { initUxFold } from './ux-fold.js'; // clean-and-easy pass: Home shows less, the rest under "More for today"
import { initDone, showDone, updateBurn } from './done-ui.js';
import * as walkMod from './walk-rewards.js';
import { initReport, renderReport, weeklyTick } from './report-ui.js';
import { buildReport, lastWeekStart, mondayMoment, nextMondayMorning } from './report.js';
let labUI = null;
const perflabMod = () => import('./perflab-ui.js').then(m => { m.initPerfLab({ S, persist: () => persist(), toast: t => toast(t), cloud: () => cloud, maxTest: () => TG.maxTestAllowed(S) }); return m; });
const labMod = () => (labUI ||= retryImport(import('./lab-ui.js'), () => { labUI = null; }).then(m => { m.initLab({ S, persist: () => persist(), toast: m => toast(m), say: (t, o) => say(t, o), cloud: () => cloud }); return m; }));
import * as volume from './volume.js';
import * as mind from './mind.js';
import { vitalNotes } from './hr.js';
import { nextStep } from './today.js';
import { addPlanLike, applyShared, menuDecisions, initFood, renderFood, dayFigures, homeFoodLine, chatLogMeal, chatRemoveFood, chatPreviewMeal, chatFixMeal, chatFoodToday, chatMakePlan, chatWeekSaves, chatWeekSwap, chatWeekSwapApply, weekMealNow, chatDislike, chatUsual, chatSupplements, suppGate, chatEatOut, foodEvents, nightPattern as foodNight, replanForRoutine, foodLeftToday, mealsLoggedToday, removeLogged, saveWeighIn, weighInToday, applyPhotoGate } from './food.js';
import * as goalText from './goaltext.js';
import * as videoMod from './videos.js';
import * as scenes from './sportscenes.js';
import * as sigMod from './signature.js';
import * as liftFix from './liftfix.js';
import * as dayBrainUI from './brain-today-ui.js';
import * as PMA from './personal-model-app.js'; // "Not training today?" answers → S.oppLog (learning only)
import { setProviders as setBrainProviders, bloodsForBrain, cycleForBrain } from './brain-signals.js';
import { getBloodsSignals as bloodsSignalsOf } from './bloodsplan.js';
import { reportReminders } from './brain-report.js'; // the daily brain: one decision a day from every signal (js/brain-today.js)
import * as wlUI from './weaklinks-ui.js';
import * as BS from './bioscan.js'; // Biomechanics Scan: monthly guided check, read together with the camera sets
import * as bsUI from './bioscan-ui.js'; // weak links: noticed patterns → corrective exercises in the plan
import * as askUI from './trainask-ui.js'; // "Did you train today?" (learning only)
import * as cnUI from './connections-ui.js'; // how things connect: low ferritin first (js/connections.js)
import * as bpUI from './bloodsplan-ui.js'; // blood results → plan changes (js/bloodsplan.js), same loop as the weak links
import { initBloodsSignup } from './bloods-signup.js'; // optional bloods step at sign-up
import { bloodsMinor } from './bloods-age.js'; // under-18s: no adult reading of a blood result (25 Dec 2026)
import { initHormones, getCycleSignals as hormonesCycleSignals } from './hormones-ui.js'; // hormone results, home test strips and her own patterns (Bloods page)
import * as runMod from './running.js';
import { banRuns } from './run-offer.js'; import { runBan, runStop } from './run-guard.js'; // 26 Dec 2026 (audit M01)
import * as lockMod from './lock.js';
import { lockAreaFor } from './scanprivacy.js'; // one list of locked screens, checked inside tab() (QK final brief §5, 19 Dec 2026)
import * as heavier from './heavier.js';
import * as whtr from './whtr.js'; // waist to height: the one body-shape measure (23 Dec 2026)
import * as goalsMod from './goals.js';
import * as depth from './sportdepth.js';
import * as motivate from './motivate.js';
import * as hydr from './hydration.js';
import { waterPlan } from './water.js'; // one water goal everywhere (23 Dec 2026)
import * as fightCamp from './fightcamp.js';
import * as goalW from './goalweight.js';
import * as routineMod from './routine.js';
import * as OUT from './eatout.js';
import { enablePush, dropPush } from './push.js';
import { renderScoreCard } from './scoreview.js';
import { allScores } from './scores.js';
import { weekScore } from './leaderboard.js';
import { initChat, checkReplies, renderCard as renderChatCard, openAssistant } from './chatui.js';
import { sanitizePlan } from './dietplan.js';
import { PHOTO_CONFIG } from './foodphoto.js';
import { FOODCLOUD_CONFIG } from './foodcloud.js';
import { IG_CONFIG } from './ig-flags.js'; // QK brief 02 (25 Dec 2026): off by default
import { onCoachPlan as weekOnCoachPlan } from './weekplan.js';
const bodyscanMod = () => import('./bodyscan.js'); // photo body scan (and the pose model it needs) loads on first use
import { VOICE_CONFIG } from './voicecloud.js';
import { postureRoutine, needsPhysio, streak as postureStreak } from './posturefix.js';
import { personalise, GENDERS, AGES, PERIODS, NOT_NOW, NOTES as ABOUT_NOTES } from './onboarding.js';
import { about, ageBandOf, renderAbout, bindAbout, aboutReady, drawRoutes } from './signup-about.js'; // 25 Dec 2026: shared with js/first-open.js
import * as cycleSetup from './cycle/setup-ui.js'; // "Your cycle" questions at sign-up (women who track; all optional)
import { LIGHTER as CYCLE_LIGHTER, lighterToday } from './cycle/energy.js';
// Speed (2026-12-09): the cycle screen (js/cycle/ui.js and its modules) loads the first time it is needed.
let cycleUI = null;
let hybridUI = null; // hybrid athlete + run recording (js/hybrid-ui.js)
const hybridMod = () => (hybridUI ||= retryImport(import('./hybrid-ui.js'), () => { hybridUI = null; }).then(m => { m.initHybrid({ S, persist: () => persist(), toast: t => toast(t), say: t => say(t), runGuard: () => runGuardCtx(), onChange: () => { try { renderHero(); } catch { /* not on screen */ } try { renderToday(); } catch { /* not on screen */ } } }); return m; }));
const cycleMod = () => (cycleUI ||= retryImport(import('./cycle/ui.js'), () => { cycleUI = null; }).then(m => { m.initCycle({ root: $('#cycleRoot'), toast, onTracking: () => { applyCycleFlag(); Promise.resolve(cycleCareUI.today()).catch(() => {}); }, onLifeStage: x => { if (x.gapOnly) return void cycleCareUI.gapSaid(x.gapUse === true); // Twin 08: one boolean
    // 23 Dec 2026 (female brief): x.permission is her Cycle "use for my plan" answer; x.withdraw removes everything Cycle passed on before
    let ch = (S.profile.cyclePlan?.permission ?? null) !== (x.permission ?? null); if (ch) S.profile.cyclePlan = { permission: x.permission ?? null, at: Date.now() };
    if (x.withdraw) ch = lifestage.dropLifeStage(S.profile, 'cycle') || ch;
    else ch = !!(lifestage.setBreastfeeding(S.profile, 'cycle', x.breastfeeding) | (x.stage ? lifestage.setLifeStage(S.profile, 'cycle', x.stage) : false)) || ch;
    if (x.withdraw || 'urgent' in x) ch = maternalFromCycle(S, { urgent: !x.withdraw && x.urgent, now: Date.now() }) || ch; // false, or opaque marks (audit T14), with her plan permission only (js/maternal-urgent.js)
    if (ch) { stageChanged(); try { dayBrainUI.refresh({ force: true }).catch(() => {}); } catch {} } } /* one life stage everywhere (13 Dec 2026 review, R2) */ }); return m; }));
import { readFlags, setFlag } from './cycle/flags.js';
import { cycleOffered, cycleHomeCard, cycleEntry, cycleSwitchShown, cycleHidden } from './cycle/visibility.js'; // one Cycle visibility rule (journey brief check 19, 19 Dec 2026)
import * as journey from './journey.js';
import * as laterq from './laterq.js';
// Audit fixes, 23 Dec 2026 (journey): the health question, the safety check, who the plan is for, exercise limits.
import * as HIU from './health-intake-ui.js';
import { fromCycle as maternalFromCycle } from './maternal-urgent.js';
import * as LCU from './lifestage-card-ui.js'; // 23 Dec 2026 (female brief): the "Cycle & life stage" card, Home's stage card and the urgent warning signs
import * as SRES from './stage-resolver.js';
import { lastTiltLine, signInEmail } from './signup-uses.js';
import * as LGUARD from './learn-guard.js';
import { lapseLine, DONE_LINE, returnOwner } from './return-rule.js';
import { initMeSections, reveal as revealMe } from './me-sections.js';
import { initLearnOffer, renderLearnOffer } from './learn-offer-ui.js';
import * as HI from './health-intake.js';
import * as PERSON from './person.js';
import { carryLimitation, injuriesOf, limitLine } from './limits.js';
import { doctorHold } from './exercise-safety.js';
import * as ASK from './askbudget.js';
import * as HEAR from './hear.js';
import { daysFrom as QS_days, tempStrength, expireTemp, acceptTemp } from './quickstart.js';
import * as WX from './weather.js';
import * as QSUI from './quickstart-ui.js';
import * as ENTRY from './entry-ui.js'; // the two starts, campaign links and the optional invitation (owner's brief §3)
import { entitlement as billingOf } from './membership.js';
import * as todayCard from './todaycard.js';
import * as HP from './homeplan.js';
import * as HV from './homeview.js'; // Home's wording of the one decision (journey brief, 19 Dec 2026)
import * as RC from './receipt.js'; // the receipt after an action replaces Home's primary card (journey brief, 19 Dec 2026)
import { activityGate } from './activity-gate.js'; // one decision for every activity prompt (V300 audit, 18 Dec 2026)
import * as HCX from './homecontext.js'; // Home's one current context, built before anything on Home is drawn
import * as prayer from './prayer.js';
import * as season from './periodise.js';
let longevityUI = null;
const longevityMod = () => (longevityUI ||= retryImport(import('./longevity-ui.js'), () => { longevityUI = null; }).then(m => { m.initLongevity({ S, camera: privateChairCount, persist: () => persist(), toast: m => toast(m), sync: () => syncNow(), onSaved: () => { try { bpUI.update(); dayBrainUI.refresh({force:true}).catch(()=>{}); } catch {} } }); return m; }));
import * as scen from './scenarios.js';
import * as owner from './owner.js'; // two people on one phone (master brief, journey 10)
import * as backnav from './backnav.js'; // Back returns to the same scroll position; edge swipe = Back (QK, 2026-12-10)
let skinUI = null;
const skinMod = () => (skinUI ||= retryImport(import('./skin-ui.js'), () => { skinUI = null; }).then(m => { m.initSkin(skinOpts()); return m; }));
let skinCheckUI = null, skinCheckLoaded = null;
const skinCheckMod = () => (skinCheckUI ||= retryImport(import('./skincheck-ui.js'), () => { skinCheckUI = null; }).then(m => { m.initSkinCheck({ S, N, gate: () => gateNow(), persist: () => persist(), toast: m => toast(m), cycleTags: keys => cycleMod().then(c => c.cycleTagsFor(keys)) }); return (skinCheckLoaded = m); }));
let jointsUI = null; // joints, flares and medicines on the Rehab page (js/joints-ui.js), loaded the first time Rehab opens
const jointsMod = () => (jointsUI ||= retryImport(import('./joints-ui.js'), () => { jointsUI = null; }).then(m => { m.initJoints({ S, persist: () => persist(), toast: m => toast(m), go: id => tab(id), cloud: () => cloud, syncNow: () => syncNow() }); return m; }));
let hairUI = null;
let bcUI = null, bcLoaded = null; // Brain and mood check (js/braincheck-ui.js)
const bcMod = () => (bcUI ||= retryImport(import('./braincheck-ui.js'), () => { bcUI = null; }).then(m => { m.initBrainCheck({ S, persist: () => persist(), toast: t => toast(t), go: id => tab(id) }); return (bcLoaded = m); }));
let seUI = null; // Mouth, eyes and ears (js/senses-ui.js)
const seMod = () => (seUI ||= retryImport(import('./senses-ui.js'), () => { seUI = null; }).then(m => { m.initSenses({ S, persist: () => persist(), toast: t => toast(t), go: id => tab(id) }); return m; }));
let hrnUI = null, hrnLoaded = null; // Listening practice (js/hearing-ui.js), behind proto flag listeningPractice (on by default since 20 Dec 2026; practice only, never a hearing test)
const hrnMod = () => (hrnUI ||= retryImport(import('./hearing-ui.js'), () => { hrnUI = null; }).then(m => { m.initHearing({ S, persist: () => persist(), toast: t => toast(t) }); return (hrnLoaded = m); }));
let gutUI = null; // Gut check and plan (js/gut-ui.js), behind GUT_FLAGS.digestionView
const gutMod = () => (gutUI ||= retryImport(import('./gut-ui.js'), () => { gutUI = null; }).then(m => { m.initGut({ S, persist: () => persist(), toast: t => toast(t), go: id => tab(id), gate: () => gateNow() }); return m; }));
// Scalp scanner (prototype, flag scalpScanner in js/proto-flags.js): js/scalp-ui.js, opened from the Hair page.
let scalpUI = null, scalpLoaded = null;
const scalpMod = () => (scalpUI ||= retryImport(import('./scalp-ui.js'), () => { scalpUI = null; }).then(m => { m.initScalp({ S, persist: () => persist(), toast: t => toast(t), go: id => tab(id), N, gate: () => gateNow() }); return (scalpLoaded = m); }));
// OA class, flare-day switch and brisk walking plan (js/programmes-ui.js, 2026-12-10).
let progUI = null;
const progMod = () => (progUI ||= retryImport(import('./programmes-ui.js'), () => { progUI = null; }).then(m => { m.initProgrammes({ S, persist: () => persist(), toast: t => toast(t), rerender: () => renderRehab(), held: () => rehabStopGuard() }); return m; }));
const hairMod = () => (hairUI ||= retryImport(import('./hair-ui.js'), () => { hairUI = null; }).then(m => { m.initHair({ S, persist: () => persist(), toast: m => toast(m), N, go: id => tab(id), periodStarts: () => cycleMod().then(c => c.periodStartsForHair()), place: () => { const c = S.prefs?.prayer; if (!c?.city) return null; const x = c.city === 'My location' ? null : prayer.city(c.city); return x ? { name: x.name } : { name: c.city }; } }); return m; }));
import * as N from './nutrition.js';
import { col, rgba } from './theme.js';
import { setAgeSource } from './aigate.js';
import { formScore, repsLine, setTally, cleanLabel, SetPraise, shownSetScore, assessedLine, HIDDEN_FORM_LINE, formCoverage } from './formscore.js';
import { moveFlag, newPoseBuffer, pushPose, trimLeadGap } from './move-contract.js';
import { setReview, calibration, resolveCalibration, readCalibration, choiceKey } from './set-coach.js';
import * as TM from './trainmode.js'; // the one programme Training shows (QK 2026-12-11)
import { wireDeepKeySetting } from './deep-config.js';
import { initBarrier, renderBarrier, nudgeBarrier, cancelBarrierPresentation } from './barrier-ui.js'; // "What got in the way?" after missed sessions (launch brief §09)
import * as OPP from './opportunity.js';
import { workingSetCounts } from './evidence.js'; // 23 Dec 2026 (Codex P5): the open workout's count uses the shared evidence contract
import * as WEV from './workout-evidence.js'; // session outcome records (S.opportunities), 17 Dec 2026
import * as BRK from './barrier.js';
import * as TRIP from './trip.js'; // a short trip as one dated change: accept, review or keep current (25 Dec 2026, Brief 01 section 4)
import { initChanged, openChanged } from './changed-ui.js'; // "Something changed?" on the Today card (17 Dec 2026) // plan revisions + dated one-off changes; confirmed misses only (QK master prompt rev 3, 17 Dec 2026)
import { initMindView } from './mindview.js'; // Mind: Mental Health / Brain Optimisation, last choice remembered on this phone (launch brief §06)
import * as HH from './healthhub.js'; // Health tab: Mind and Longevity in one place (UX & retention master brief, 16 Dec 2026)
import { initTalk, renderTalk, renderRemember, renderMembership } from './talk-ui.js'; // Talk to Muhammad, What QK remembers, Membership (17 Dec 2026)
import { initHelp, renderHelp, renderMindHelp } from './helpnow-ui.js'; // Help now + "What would help right now?" (offline, QK brief 12 Dec) // Settings → Deep analysis key (hidden unless switched on)
// js/studio-health.js once loaded (Studio only). Declared before any code that can call tab(): a route restored at start
// calls studioHealthRoute() long before the end of this file is evaluated (20 Dec 2026, area gaps: a `let` there was in
// its temporal dead zone on a reload onto a health route, and the app stopped starting).
let stHealthMod = null, stHealthLoad = null;
// Studio Home pages (js/studio-home.js): same reason. persist() → studioRepaint() runs during start-up (learn-ui init), and
// read stHomeT in its dead zone (console: "Cannot access 'stHomeT' before initialization"), so the first repaint was lost.
const ST_HOME = new Set(['today', 'food', 'train', 'workout', 'hybrid', 'progress', 'report', 'board']);
let stHomeMod = null, stHomeT = null;

// Client visual preview (kit patch 02), extended 20 Dec 2026 into the QK Studio shell gate (js/studio-shell.js):
// ?qkTheme=studio for one load, ?qkTheme=classic to force classic, else the owner launch switch studioShell (off).
// No connection to the recording Studio (?studio=1). Closed gate: no attribute, no stylesheet, no DOM change.
const STUDIO_ON = studioChoice(location.search) === 'studio';
if (STUDIO_ON) document.documentElement.setAttribute('data-qk-theme', 'studio');
else document.documentElement.removeAttribute('data-qk-theme');
// Five destinations on the same .tabs buttons and the same tab() router (hoisted); runs before the first tab() call.
if (STUDIO_ON) applyStudio(document, { go: (id, how) => tab(id, how) });

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
// In the iPhone/Android app, page zoom is off: a stray pinch left the whole app zoomed in with no way back (QK,
// 2026-12-03). The web version keeps pinch-zoom for people who need it.
try { if (window.Capacitor?.isNativePlatform?.()) document.querySelector('meta[name=viewport]')?.setAttribute('content', 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover'); } catch { /* no native bridge */ }
let S = store.load();
retireLegacyFlags(); // QK Atlas and the skin cross-section are retired (19 Dec 2026): old switches and the ?atlas=1 tab latch are cleared
setAgeSource(() => S.profile); // js/aigate.js: AI-server features (Gemini) are for 18 and over
let pickingWeek = false; // the number chips under "This week" are open (declared early: renderLifeCards runs at boot)
// Declared early: renderLifeCards runs at boot and reaches guideCard(), which reads GUIDE.
/** Muhammad's first-day guide: three short steps on the Today screen, shown once to someone who has just signed up. */
const GUIDE = [
  { text: 'This is Home. Your scores, how you feel, and today\'s training in one line. Start here every day.', spot: '.tabs [data-tab="today"]' },
  { text: 'Talk to Muhammad, at the top, reaches me, the app\'s assistant, and the way to your coach or a person. Type or talk: tell me what you ate, ask what to do, or ask where anything is.', spot: '#talkBtn' }, // 19 Dec 2026: the one support entry
  { text: 'Every tool sits in its own tab at the bottom: Training, Nutrition, Longevity and Mind. That\'s all you need to know for now.', spot: '.tabs' },
];
renderScenBanner(); // a loaded scenario says so from the first frame (js/scenarios.js)
OP.initOwnerPreview({ toast: m => toast(m) }); // owner preview banner and Settings switch (js/ownerpreview.js)
// Screenshot runs on the Mac's iPhone simulator: ?scenario=<id>&week=<n> loads that person. Only on this computer (localhost).
{ const q = new URLSearchParams(location.search), id = q.get('scenario');
  if (id && /^(localhost|127\.0\.0\.1)$/.test(location.hostname)) {
    const on = scen.scenarioOn(), week = +q.get('week') || 26;
    if (id === 'exit') scen.exitScenario({ reload: () => location.replace(location.pathname) });
    else if (!on || on.id !== id || +on.week !== week) scen.loadScenario({ id, week, title: q.get('title') || id }, { reload: () => location.replace(location.pathname + '?scenario=' + encodeURIComponent(id) + '&week=' + week) }).catch(e => console.warn('scenario', e));
  } }
S.gaits ||= [];
let persistAsked = false, wiping = false, trainSyncT = 0;
let ownerRefused = false; // the last sign-in was refused because this phone holds another person's records (js/owner.js)
let saveWarned = false;
// Returns whether the state reached storage (17 Dec 2026): sign-up acceptance must not report a plan it could not save.
let saveOk = true; // the last save to this phone worked (Home's receipt offers Retry when it did not)
const persist = () => {
  if (wiping) return false; // "Delete all my data" is running: nothing may be written back
  try { whtr.syncWaist(S); } catch (e) { console.warn('waist', e); } // the newest waist, copied to the profile for the plan rules (js/whtr.js)
  delete S.privateVisit; // the handoff's draft note (v241): the ferritin flow is js/connections.js
  try { if (S.plan?.days) OPP.trackPlan(S); } catch (e) { console.warn('plan rev', e); } // every writer of plan.days/minutes gets a revision (17 Dec 2026)
  try { wlAutoFinish(); } catch (e) { console.warn('auto finish', e); } // every planned set logged = done (QK, 22 Dec 2026)
  // 20 Dec 2026 (store-overwrite.md): another window of the app wrote first. js/store.js merged its records into S, or,
  // when that window holds another account's data or deleted the data, took that state instead of writing over it.
  const saved = store.save(S); saveOk = saved; if (!saved && store.saveProblem() != 'full') return otherWindow(), false;
  // Storage full or blocked: say so once a session, so nobody believes a change was kept when it was not.
  // 22 Dec 2026 (reliability.md): a notice that stays until closed (the 2.6 s toast was easy to miss); wording in js/reliability.js.
  if (!saved && !saveWarned) { saveWarned = true; try { REL.saveNotice({ toast }); } catch {} }
  clearTimeout(trainSyncT); trainSyncT = setTimeout(() => syncTrainReminders(), 400); // plan, time or a session may have changed
  studioRepaint(); // Studio only: a change, correction or deletion recalculates the Studio summary of the open screen
  queueFoodSync(); // meals to Apple Health, when the person turned that on (js/healthsync.js); nothing otherwise
  // Ask once for storage the browser won't clear on its own (Safari can wipe site data after 7 days unused).
  if (!persistAsked) { persistAsked = true; navigator.storage?.persist?.().catch(() => {}); }
  return saved;
};
// Another window of the app (a second tab of the web app) saved: its records are merged into S in place by js/store.js.
// 'owner' / 'deleted': that window now holds another account's data, or deleted the data: work started for the old
// data is obsolete (owner.bump), and this window says so once instead of writing the old data back.
let otherWarned = false;
function otherWindow(kind = store.saveProblem()) {
  if (kind === 'owner' || kind === 'deleted') {
    owner.bump();
    // Nothing more is saved from this window (js/store.js): reloading shows what is on the phone now.
    if (!otherWarned) { otherWarned = true; try { toastAct(kind === 'deleted' ? 'The data on this phone was deleted in another window of the app. Reload this window to carry on: nothing more is saved from it.' : 'Another window of the app now holds a different account\'s data. Reload this window to carry on: nothing more is saved from it.', 'Reload', () => location.reload()); } catch {} }
  }
  // Show what is stored now, unless the person is typing (the next render picks it up).
  if (document.hidden || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '')) return;
  try { hsRefresh(); } catch {}
  try { if ($('#workout')?.classList.contains('on')) renderWorkLog(); } catch {}
}
store.watch(({ kind }) => otherWindow(kind));
try { initDrafts({ owner: () => S.ownerUid || null, saved: () => { try { return JSON.stringify(S); } catch { return ''; } }, ask: (m, l, f) => toastAct(m, l, f) }); } catch (e) { console.warn('drafts', e); } // 22 Dec 2026 (reliability.md): typed notes and messages survive a reload (js/drafts.js)
setTimeout(() => { try { REL.loadNotice(store); } catch (e) { console.warn('load notice', e); } }, 1500); // 22 Dec 2026 (reliability.md): saved data that could not be read at start
ErrorLog.install();
initCalm({ S, persist: () => persist(), toast: m => toast(m) });
try { initMindPlus({ get S() { return S; }, persist: () => persist(), toast: m => toast(m), go: id => tab(id), startCalm: o => { tab('calm'); startCalmNow(o); }, save: (n, t, ty) => saveFile(n, t, ty), refresh: () => { try { renderMood(); } catch {} } }); } catch (e) { console.warn('mind plus', e); }
try { initMindLib({ get S() { return S; }, persist: () => persist(), toast: m => toast(m), toastAct: (m, l, f) => toastAct(m, l, f), go: id => tab(id), startCalm: o => { tab('calm'); startCalmNow(o); }, say: t => say(t, { priority: 'now', id: 'mindlib' }), faith: () => calmFaithOn(S) }); } catch (e) { console.warn('mind library', e); }
initVitals({ S, persist: () => persist(), toast: m => toast(m), gate: () => gateNow() });
initMood({ S, persist: () => persist(), toast: m => toast(m), go: id => tab(id), extras: () => ({ cycleOn: readFlags().cycleTracking, skip: cycleCareUI.answeredToday(), ramadanOn: personal.ramadanOn(S.profile) }), onExtras: () => { try { dayBrainUI.refresh({ force: true }); } catch {} } });
initFitAge({ S, persist: () => persist(), toast: m => toast(m), say: (t, o) => say(t, o) });
try { initSleep({ S, persist: () => persist() }); } catch (e) { console.warn('sleep', e); }
initBoard({ S, persist: () => persist(), toast: m => toast(m), cloud: () => cloud, sync: () => syncNow() });
initHabits({ S, persist: () => persist(), toast: m => toast(m), cloud: () => cloud }); // habits QK assigned, on Home (js/habits-ui.js)
initUxFold();
initAssign({ S, persist: () => persist(), toast: m => toast(m), cloud: () => cloud, start: id => startAssigned(id) }); // "QK set your programme", on Home (js/assign-ui.js)
initDone({ S, persist: () => persist(), toast: m => toast(m), say: (t, o) => say(t, o), lib: LIB, unit: () => unit(), toUnit: prog.toUnit,
  rewardsLine: () => { const p = rewards.progress(rewards.lifetimeClean(S.sessions, isHoldId)); return p.next ? `${p.left} clean reps to ${p.next.name}` : null; },
  rewardFacts: () => doneFacts() });
// Walking rewards (js/walk-rewards.js): steps from Apple Health / Health Connect become journeys people know.
// The card on Today, and a cheer from QK the first time a journey or a day badge is reached (each one once).
function renderWalkCard() {
  const box = $('#walkCard'); if (!box) return;
  const w = walkMod.walkSummary(S.food?.steps || {}, +S.profile.heightCm || null, Date.now(), { weightKg: +S.profile.weightKg || null, age: +S.profile.age || null, since: S.profile.startedAt || 0 });
  box.hidden = !w; if (!w) return;
  box.innerHTML = `<span class="eyebrow">Walking</span><h2 class="display h2" style="margin:6px 0 2px;font-size:1.2rem">${esc(w.headline)}</h2>
    ${w.nextLine ? `<div class="bar" aria-hidden="true"><i style="width:${w.progress.pct}%"></i></div><p class="small" style="margin:0">${esc(w.nextLine)}</p>` : ''}
    ${w.lines.length ? `<p class="muted small" style="margin:4px 0 0">${esc(w.lines.join(' · '))}</p>` : ''}
    <p class="muted small" style="margin:6px 0 0;font-size:.72rem">${esc(w.note)}</p>`;
}
function walkNews() {
  const w = walkMod.walkSummary(S.food?.steps || {}, +S.profile.heightCm || null, Date.now(), { weightKg: +S.profile.weightKg || null, age: +S.profile.age || null, since: S.profile.startedAt || 0 }); if (!w) return;
  const today = dayKey(Date.now()), seen = (S.walkSeen ||= []);
  const fresh = [...w.justReached.map(j => ({ id: 'j_' + j.id, text: j.from ? `You've walked the distance from ${j.from} to ${j.to}!` : `You've walked ${j.name}!` })),
    ...w.badges.map(b => ({ id: `b_${b.name}_${today}`, text: `${b.name}! ${b.why}.` }))].filter(x => !seen.includes(x.id));
  if (fresh.length) {
    S.walkSeen = [...seen, ...fresh.map(x => x.id)].slice(-60); persist();
    const nm = S.profile.name ? S.profile.name.split(' ')[0] : '';
    say(`${nm ? `Shabash ${nm}! ` : 'Shabash! '}${fresh[0].text}${w.nextLine ? ` Next stop: ${w.progress.next.name}.` : ''}`, { id: 'walk_' + fresh[0].id, priority: 'high' });
    toast(`${w.progress.done.at(-1)?.emoji || '🚶'} ${fresh[0].text}`);
  }
  try { renderWalkCard(); } catch {}
}
// Facts for the reward loop on the workout-complete screen (js/reward-loop.js): all from the client's own log.
function doneFacts() {
  const today = dayKey(Date.now());
  const cleanAfter = rewards.lifetimeClean(S.sessions, isHoldId), cleanBefore = rewards.lifetimeClean(S.sessions.filter(s => dayKey(s.at) < today), isHoldId);
  let program = null;
  const p = activeProgram(), d = programDay();
  if (p && d) {
    const done = weekDone(), week = Math.min(4, Math.floor((Date.now() - (S.program.blockStart || S.program.start)) / (7 * 864e5)) + 1);
    const nextDay = d.doneToday ? p.plan[(d.index + 1) % p.plan.length] : d.day;
    const nb = new Date((S.program.blockStart || S.program.start) + MONTH);
    program = { name: p.name, block: S.program.block || 1, week, perWeek: p.days, doneThisWeek: done.length, next: nextDay ? { name: nextDay.name, focus: nextDay.focus } : null,
      nextBlockOn: nb.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }) };
  }
  const days = S.plan?.days || [], names = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  let nextPlanned = null;
  if (!program && days.length) for (let i = 1; i <= 7; i++) { const wd = (new Date().getDay() + i) % 7; if (days.includes(wd)) { nextPlanned = i === 1 ? 'tomorrow' : names[wd]; break; } }
  let walk = null; try { walk = walkMod.walkSummary(S.food?.steps || {}, +S.profile.heightCm || null, Date.now(), { weightKg: +S.profile.weightKg || null, age: +S.profile.age || null, since: S.profile.startedAt || 0 }); } catch {}
  // With a programme, the week is the programme's week (same numbers as the Train tab); otherwise the weekly goal.
  // 23 Dec 2026 (audit §9): ill days, rest days the app set and a rest she chose never end the count; quiet for anyone the distressed() rule covers (js/reward-loop.js).
  return { streak: rewardLoop.onPlanDays(store.activeDays(S), S.plan?.days || [], rewardLoop.excusedDays(S, (() => { try { return JSON.parse(localStorage.getItem(rewardLoop.REST_OK_KEY) || '[]'); } catch { return []; } })())), quiet: (() => { try { return moodDistressed(S); } catch { return false; } })(), weekDone: program ? program.doneThisWeek : store.thisWeek(S), weekGoal: program ? program.perWeek : S.profile.weeklyGoal || 4, cleanBefore, cleanAfter, program, nextPlanned, walk };
}
initReport({ S, persist: () => persist(), lib: LIB, say: (t, o) => say(t, o), rehabCard: at => { try { return RRUI.weekCardHtml(S, { at }); } catch (e) { console.warn('rehab card', e); return ''; } } });
// 25 Dec 2026 (Injury & Recovery brief 02): rehab reports. They only read. The one button that leads back to training
// asks today's safety check first (rehabStopGuard: the stop rules, then DEC.mayDo), so a report opened days later cannot
// start what a hold now forbids. Reports are private to this account (S.ownerUid) and are never synced.
RRUI.mountRehabReports({ S: () => S, persist: () => persist(), openSheet: h => openSheet(h), closeSheet: () => closeSheet(), toast: m => toast(m), saveFile: (n, t, ty) => saveFile(n, t, ty),
  member: () => S.ownerUid || 'local', mayOpenPlan: () => rehabStopGuard(), goRehab: () => tab('rehab'), reschedule: () => scheduleWeekNote() });
$('#labDemo').onclick = async () => { await labMod(); const { demoVideos4 } = await import('./lab-demo.js'); if (!$('#labName').value) $('#labName').value = 'Demo athlete'; window.__qkLab.analyse(demoVideos4()); };
setTimeout(() => { try { if (weeklyTick()) renderToday(); showWeekMoment(); scheduleWeekNote(); } catch (e) { console.warn('weekly report:', e); } try { const line = RRUI.readyLine(RRUI.tick()); if (line) toast(line); } catch (e) { console.warn('rehab reports:', e); } }, 1200);
// The Monday moment (A-to-Z #4): the first open of a new week shows last week in 3 numbers, its main win and one
// thing for this week, once, then the full report is a tap away. Only once a report for that week was saved.
function showWeekMoment() {
  const el = $('#weekMoment'); if (!el) return;
  const ws = lastWeekStart(), key = new Date(ws).toDateString(), P = (S.prog ||= {});
  const hide = () => { el.hidden = true; el.innerHTML = ''; };
  if (!(S.profile?.name || S.profile?.signedUp) || P.weekMomentDone === key || !S.reports?.[volume.weekKey(ws)]) return hide(); // 22 Dec 2026 (audit): the short sign-up makes the name optional, so signed-up members without one see it too, as the Monday notification already allowed // only once last week's report was saved
  const r = buildReport(S, ws, { lib: LIB });
  const m = mondayMoment(r);
  el.innerHTML = `<span class="eyebrow">Your week</span><b>Last week in 3 numbers</b>
    <div class="done-stats">${m.numbers.map(n => `<div><b class="num">${esc(n.value)}</b><span>${esc(n.label)}</span></div>`).join('')}</div>
    ${m.win ? `<p class="rp-win" style="margin:0">✓ ${esc(m.win)}</p>` : ''}
    <p style="margin:0"><span class="muted small">This week, one thing:</span> <b>${esc(m.focus)}</b></p>
    <div class="btn-row"><button class="ghost" type="button" id="wmClose">Got it</button><button class="cta" type="button" id="wmFull">Full report</button></div>`;
  el.hidden = false;
  const done = () => { P.weekMomentDone = key; persist(); hide(); };
  $('#wmFull').onclick = () => { done(); tab('report'); };
  $('#wmClose').onclick = done;
}
// iPhone: a notification on Monday at 09:00 that last week's report is ready (only once the person has a plan).
const WEEK_NOTE_ID = 7210;
async function scheduleWeekNote() {
  const LN = nativeLN(); if (!LN || wiping) return;
  try {
    await LN.cancel({ notifications: [{ id: WEEK_NOTE_ID }] });
    // Only for someone who turned training reminders on and hasn't set notifications to off.
    // 25 Dec 2026 (Injury & Recovery brief 02): someone in rehab with no training plan gets no "week in review" reminder.
    // If they asked for one (their own tick-box on the weekly rehab report), this same id carries one generic line, so
    // two can never be pending. It names no injury and no figure. None with notifications off or during a chosen pause.
    if (!(S.plan?.days?.length && S.profile?.remind)) {
      const rr = RRUI.reminder({ off: notifyLevel(S) === 'off' || motivate.optionalHeld(S) });
      if (rr && (await LN.checkPermissions()).display === 'granted') await LN.schedule({ notifications: [{ id: WEEK_NOTE_ID, title: rr.title, body: rr.body, schedule: { at: new Date(rr.at) }, extra: { url: './?tab=rehab' } }] });
      return;
    }
    if (!(S.profile?.name || S.profile?.signedUp) || !S.plan?.days?.length || !S.profile.remind || notifyLevel(S) === 'off' || motivate.optionalHeld(S)) return; // none during a chosen pause (decision I)
    if ((await LN.checkPermissions()).display !== 'granted') return;
    await LN.schedule({ notifications: [{ id: WEEK_NOTE_ID, ...LNX.lockText({ title: 'Your week in review is ready', body: 'Three numbers from last week and one thing for this week.', kind: 'update' }), schedule: { at: new Date(nextMondayMorning()) }, extra: { url: './?tab=today' } }] });
  } catch (e) { console.warn('week note', e); }
}
if (S.profile) { lifestage.setBreastfeeding(S.profile, 'skin', lifestage.skinSays(S.beauty?.skin?.routine?.answers)); const st = lifestage.skinStage(S.beauty?.skin?.routine?.answers); if (st) lifestage.setLifeStage(S.profile, 'skin', st); } // an answer saved before this wiring (js/lifestage.js)
initFood({ S, persist: () => persist(), fast: d => lifestage.fastHours(d, S.prefs?.prayer?.city ? prayerOpts() : null), toast: m => toast(m), toastAct: (m, l, fn) => toastAct(m, l, fn), rehab: () => !!S.rehab?.active, onSteps: () => walkNews(), sync: () => syncNow(), onLockDetail: on => lockDetailChanged(on) });
const recorder2 = new SessionRecorder();
const bar = new BarTracker();
const VBT_EQUIP = ['Barbell', 'Dumbbell', 'Dumbbells', 'EZ bar', 'Kettlebell'];
// The height-based scale assumes an upright body, so only standing lifts may use it; others need the plate.
const STANDING_LIFTS = ['squat', 'rdl', 'press', 'curl', 'lunge', 'raise'];
const vbtOn = () => { const it = LIB[exKey]; return !!it?.pattern && VBT_EQUIP.includes(it.equipment) && it.pattern !== 'plank'; };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

let toastTimer;
const NO_WEBGL = 'This browser can\'t run the pose analysis: it needs graphics acceleration (WebGL). Turn on hardware acceleration in your browser settings, or try another browser.';
const noWebGL = e => e?.message === 'webgl_unavailable';
try { initMindView(); } catch (e) { console.warn('mind view', e); }
try { initUrCards({ lang: () => (S.food?.lang === 'ur' ? 'ur' : 'en') }); } catch (e) { console.warn('urdu cards', e); }
// 25 Dec 2026 (Pakistan and UAE fit): while no native reader has checked the Urdu, a member who chooses it is told so,
// beside both language switches (Me and Nutrition). js/ur-cards.js holds the status and the line.
const paintUrduNote = () => { const t = urduReviewNote(S.food?.lang === 'ur' ? 'ur' : 'en'); for (const id of ['pAppLangNote', 'foodLangNote']) { const el = document.getElementById(id); if (el) { el.hidden = !t; el.textContent = t; } } };
try { document.addEventListener('qk:lang', paintUrduNote); paintUrduNote(); } catch (e) { console.warn('urdu note', e); }
initBarrier({ get S() { return S; }, persist: () => persist(), toast: m => toast(m), go: id => tab(id), refresh: () => { try { renderToday(); } catch (e) { console.warn('refresh', e); } }, todayChange: () => { const d = S.program && programDay(); if (d?.day) openTodayChange(d); else tab('train'); } });
initChanged({ get S() { return S; }, persist: () => persist(), toast: m => toast(m), go: id => tab(id), openSheet: h => openSheet(h), closeSheet: () => closeSheet(), refresh: () => { rawMemo.key = null; try { renderToday(); } catch (e) { console.warn('refresh', e); } },
  todayChange: () => { const d = S.program && programDay(); if (d?.day) openTodayChange(d); else { tab('train'); setTimeout(() => $('#planTime')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 60); } },
  stop: () => { if (S.wl) endWorkout(); else toast('Nothing is running. Rest is always fine.'); },
  forward: () => { tab('train'); setTimeout(() => { try { renderBarrier(); $('#barrierCard')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch {} }, 60); } });
initHelp({ get S() { return S; }, persist: () => persist(), toast: m => toast(m), go: id => tab(id), brain: () => brainMod(), syncNow: () => syncNow(), mindCtx: () => ({ hrvLow: dayBrainUI.current?.()?.signals?.hrv?.steadyLow === true }) }); // mindCtx: a steady low HRV puts slow breathing first in Mind (js/mind-adapt.js offer)
// "Change my plan" hands over to today's Keep / Shorter / Move / Rest sheet (openTodayChange); with no session today, Training.
initTalk({ get S() { return S; }, persist: () => persist(), toast: m => toast(m), go: id => tab(id), syncNow: () => syncNow(), uid: () => (cloud?.signedIn ? cloud.uid : null), // uid: Ask Muhammad's account check (js/askqk.js, 20 Dec 2026)
  assistant: o => openAssistant(o), coach: () => { try { const uid = cloud?.signedIn ? cloud.uid : null; return { n: uid ? INBOX.unread(S, uid).length : 0, from: S.cloud?.coach || 'your coach' }; } catch { return { n: 0 }; } }, openCoach: () => openCoachInbox(), changePlan: () => { /* 25 Dec 2026: Talk asks today's one decision first, so it never offers a change while training is off */ const ta = DEC.talkAnswer?.(), off = !DEC.mayDo('shorter-today').ok && HARD_STOPS.includes(DEC.mayDo('start-workout').reason); if (off) { tab('today'); TWH.openWhy?.(); toast(ta?.what ? `${ta.what} ${ta.change}` : 'Training is off today. Open Home to see why.'); return false; } const d = S.program && programDay(); if (d?.day && !d.doneToday) { tab('today'); openTodayChange(d); return true; } tab('train'); toast('No session planned today. Change your training days in Me › Settings.'); return false; } });
initVoiceNote({ get S() { return S; }, persist: () => persist(), toast: m => toast(m), go: id => tab(id), cloud: () => cloud || null }); // 23 Dec 2026: voice notes (js/voice-note-ui.js)
function toast(msg) { const t = $('#toast'); t.textContent = plainError(msg); t.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => t.hidden = true, 2600); }

/* ---------- Coach avatar ---------- */
function mountOrbs() {
  $$('.orb-slot').forEach(slot => {
    slot.innerHTML = '';
    const el = $('#orb-tpl').content.firstElementChild.cloneNode(true);
    el.style.setProperty('--s', (slot.dataset.size || 84) + 'px');
    if (S.coachPhoto) { const img = el.querySelector('img'); img.src = S.coachPhoto; img.hidden = false; el.querySelector('.mono').hidden = true; }
    slot.appendChild(el); registerAvatar(el);
  });
  $('#heroOrb .orb').onclick = () => say(nudgeLine(), { id: 'nudge_' + Date.now(), priority: 'high' });
  $('#liveOrb .orb').onclick = () => { if (fb) { const l = fb.onRequest(); say(l.text, l); } };
}

/* ---------- Navigation ---------- */
$('#meBtn').onclick = () => tab('progress');
$('#exLibTile').onclick = () => { document.body.classList.add('ex-open'); tab('train'); setTimeout(() => $('#exArea')?.scrollIntoView({ block: 'start' }), 150); };
function meInitial() { const n = (S.profile?.name || '').trim(); $('#meInitial').textContent = n ? n[0].toUpperCase() : 'Me'; $('#meBtn').classList.toggle('named', !!n); } // a small "Me" under the initial (UX sweep #16)
// Five tabs (QK, restored 17 Dec 2026; js/healthhub.js): Mind screens light Mind, Longevity screens light Longevity.
const hubOf = id => HH.hubOf(id);
// Back goes to the screen you came from (QK, 2026-12-04), else to the screen's parent (its data-back).
// 19 Dec 2026 (UX audit, "Fix these first"): one in-app trail instead of a single "came from" (js/healthhub.js forward/back).
// Every forward move records where it came from (screen id, scroll, the focused control, Training's picked day);
// Back pops once; a tab-bar press or a link/notification starts a fresh trail. The label names the real target from one
// title map (Skin → Routine says "‹ Skin", never "‹ Longevity"); an unknown target says "Back".
// Deep-link fallback: a link or notification (tab(id, 'link')) opens the screen with its parent as Back and lights the
// screen's own tab (Brain check → Mind). Nothing typed on a screen is kept in the trail, the URL, history or analytics.
let cameFrom = null, navStack = [];
// A screen's static parent: its own Back button's data-back (the markup's hierarchy), used to tell "going up" from a new step.
const staticParent = id => (id && document.querySelector(`#${CSS.escape(id)} > .back[data-back]`)?.dataset.back) || null;
function setBacks(id) {
  const entry = HH.entryFor(navStack, id);
  for (const b of $$(`#${id} > .back[data-back]`)) {
    const t = HH.backTarget(id, b.dataset.back, entry);
    b.hidden = !t; if (!t) { delete b.dataset.to; b.removeAttribute('aria-label'); continue; }
    b.dataset.to = t.to; b.textContent = isStudio() ? studioTitle(t.text) : t.text; b.setAttribute('aria-label', isStudio() ? studioTitle(t.label) : t.label); // Studio: new tab names
  }
}
/** A selector for the control that opened the next screen, so Back can put focus back on it (never a field value). */
function focusToken() {
  const a = document.activeElement; if (!a || a === document.body || !a.closest?.('.screen.on, .tabs')) return null;
  if (a.id) return `#${CSS.escape(a.id)}`;
  for (const k of ['go', 'bio', 'rec', 'tabgo', 'tab', 'homecal']) if (a.dataset?.[k]) return `[data-${k}="${CSS.escape(a.dataset[k])}"]`;
  return null;
}
/** Back: pop the trail once, return to that screen at its old scroll, focus the control that opened the screen and,
 *  on Training, the day that was picked. An open sheet closes first instead (js/backnav.js does the same for a swipe). */
function goBack(btn) {
  const cur = $('.screen.on')?.id, r = HH.back(navStack, cur), to = btn.dataset.to || btn.dataset.back || 'today';
  navStack = r.stack; backnav.markBack(); tab(to, 'back');
  if (to === 'train' && r.entry && 'date' in r.entry && r.entry.date !== tdayKey) { tdayKey = r.entry.date; try { renderTrainCal(); renderTrainDay(); } catch (e) { console.warn('train day', e); } }
  const f = r.entry?.focus;
  if (f) setTimeout(() => { const el = document.querySelector(`#${to} ${f}`) || document.querySelector(f); if (el && el.offsetParent && $(`#${to}`)?.classList.contains('on')) el.focus({ preventScroll: true }); }, 0);
}
/* Lazy screens (UX audit 19 Dec 2026): a screen whose module fails to load (offline, a blocked file) shows an inline
   "didn't load" card with Try again and Back instead of an empty page. Only the newest request for a screen may draw,
   and only while that screen is still showing: a late load never changes the route, takes focus or draws twice. */
const routeTok = {};
let bcOpen = null; // the mood form a "Weekly mood check" button asked for (data-bcopen), opened once Brain check has drawn
function routeLoad(id, load, draw) {
  const scr = document.getElementById(id); if (!scr) return;
  const tok = routeTok[id] = (routeTok[id] || 0) + 1;
  scr.querySelector(':scope > .route-err')?.remove();
  const live = () => routeTok[id] === tok && scr.classList.contains('on');
  Promise.resolve().then(load).then(m => { if (live()) return Promise.resolve(draw(m)).then(() => { if (live()) try { stHealthMod?.routeDrawn?.(id); } catch (e) { console.warn('studio health', e); } }); }).catch(e => {
    console.warn(`${id} did not load`, e); if (!live()) return;
    const box = document.createElement('div'); box.className = 'card stack route-err'; box.setAttribute('role', 'alert');
    box.innerHTML = '<b>This page didn\'t load.</b><p class="muted small" style="margin:0">Check your connection, then try again. Nothing you saved is lost.</p><div class="row" style="gap:8px;flex-wrap:wrap"><button type="button" class="cta" data-routeretry>Try again</button><button type="button" class="ghost" data-routeback>Back</button></div>';
    box.querySelector('[data-routeretry]').onclick = () => routeLoad(id, load, draw);
    box.querySelector('[data-routeback]').onclick = () => { const b = scr.querySelector(':scope > .back:not([hidden])'); if (b) b.click(); else tab(hubOf(id) === id ? 'today' : hubOf(id), 'back'); };
    const head = scr.querySelector(':scope > .page-head'); if (head) head.after(box); else scr.prepend(box);
  });
}
// Recent changes (17 Dec 2026): mood check-ins and sleep by wake date, from js/daily-inputs.js (the same reading the
// monthly report uses). Both sleep inputs go in; js/healthhub.js recentChanges picks one inside the fortnight shown
// (before 17 Dec 2026 the pick compared all-time counts, so old watch nights hid two weeks of typed hours).
// Shown in Mind (#mindRecent) since the five tabs came back; the Health screen keeps it too.
function recentFacts() {
  const now = Date.now(), sl = DIN.sleepByWakeDay(S, { now });
  return { moods: DIN.moodByDay(S.moodLog, { now }).moods, sleep: [...sl.recorded, ...sl.reported], today: dayKey(now) };
}
// renderHealthHub removed 20 Dec 2026: its section (#health) was unreachable ('health' opens Longevity); HH.render stays in js/healthhub.js.
// how: 'tab' (the bottom bar), 'back' (a Back button or swipe), 'link' (a link or notification), else a forward move.
function tab(id, how) {
  // An old, unknown or non-screen id (an element that is not a .screen) never leaves a blank page: Home instead (19 Dec 2026).
  id = HH.canonicalTab(id); if (!document.getElementById(id)?.classList.contains('screen')) { if (id) console.warn('not a screen:', id); id = 'today'; }
  if (id === 'today') try { LCU.renderHome(); } catch { /* not started yet */ } // 23 Dec 2026 (female brief): the stage card is redrawn whenever Home opens, so it never shows a line from before the plan or the day changed
  // Leaving while the camera runs (a link, a notification or a stale route; the tabs are hidden in live view) ends the
  // session as End does, so the camera never keeps running behind another screen (19 Dec 2026, audit perf.md).
  if (live && !live.done && !$('#live').hidden) $('#endLive').click();
  // Listening practice follows its switch (listeningPractice, on by default since 20 Dec 2026): with the switch off, a link, bookmark or restored route to it
  // opens Eye and ear symptoms instead (QK final brief §3, 19 Dec 2026). js/hearing-ui.js guards the screen too.
  if (id === 'hearing' && !readProtoFlags().listeningPractice) id = 'senses';
  // Face lock on EVERY way in (deep link, notification, restored route, window.__shred.tab, back), not only taps: a locked
  // screen opens only after the phone's own check; until then the current screen stays (QK final brief §5, 19 Dec 2026).
  { const area = lockAreaFor(id); if (area && lockMod.isLocked(area)) { if (!$('.screen.on')) tab('today'); lockMod.unlock().then(ok => { if (ok) tab(id, how); else toast('Locked. Use Face ID to open it.'); }).catch(() => toast('Locked. Use Face ID to open it.')); return; } } // nothing on screen yet (start-up): Home, never a blank page
  const cur = $('.screen.on')?.id || null, from = cameFrom || cur; cameFrom = null;
  if (how === 'tab' || how === 'link') navStack = [];
  else if (how !== 'back' && id !== cur) navStack = HH.forward(navStack, from, id, { y: Math.round(globalThis.scrollY || 0), focus: focusToken(), ...(from === 'train' ? { date: tdayKey } : {}) }, staticParent);
  backnav.leave(cur);
  twinUI?.onLeave(); if (id !== 'brain') twinUI?.brainLeave(); // "Review my body" never outlives its route (js/twin/twin-ui.js)
  if (id !== 'board') leaveBoardScreen(); // a board reply still loading may not render or save once the screen has gone (17 Dec 2026)
  if (id !== 'train') document.body.classList.remove('ex-open');
  if (id !== 'today') $$('.guide-spot').forEach(x => x.classList.remove('guide-spot')); // Home's tour spotlight only on Home
  $$('.screen').forEach(s => s.classList.toggle('on', s.id === id));
  try { setBacks(id); } catch (e) { console.warn('back buttons', e); }
  // Each part of the app glows in its own colour (css: body[data-sec]).
  document.body.dataset.sec = ['train', 'lab', 'combine', 'gait', 'scan', 'rehab', 'vitals'].includes(id) ? 'lab'
    : ['brain', 'calm', 'quran', 'reader', 'help'].includes(id) ? 'neuro' : id === 'food' ? 'food' : id === 'cycle' ? 'cycle' : 'genes';
  // Five tabs: each screen lights the tab it belongs to (Me belongs to Home); a shared screen (Brain check) lights the tab
  // it was opened from. Exactly one control says aria-current="page": the lit tab, or Me on the Me screen (19 Dec 2026).
  const tabFor = isStudio() ? studioLit(id, HH.litTab(id, HH.entryFor(navStack, id)?.from)) : HH.litTab(id, HH.entryFor(navStack, id)?.from); // Studio: same lit tab as classic (QK order, 21 Dec 2026)
  markArea(id); // Studio only: one accent per area (no-op when the gate is closed)
  $$('.tabs button').forEach(b => { const on = b.dataset.tab === tabFor; b.classList.toggle('on', on); if (on && id !== 'progress') b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  if (id === 'progress') $('#meBtn')?.setAttribute('aria-current', 'page'); else $('#meBtn')?.removeAttribute('aria-current');
  if (id === 'today') { renderToday(); homeShown(); } else try { hsGatesCheck(); } catch {} // a screen switch cancels an unfinished presentation
  nudgeBarrier(); // the Training goal card's presentation (js/barrier-ui.js): leaving Training cancels the wait, arriving starts it
  if (id === 'brain' || id === 'longevity') { const ph = (S.prefs ||= {}); if (ph.lastHealth !== id) { ph.lastHealth = id; persist(); } }
  if (id === 'train') { renderPrograms(); renderEnergyCard(); }
  if (id === 'progress') { renderProgress(); renderLoad(); renderToday(); $('#youName').textContent = S.profile.name || 'You'; renderBoardCard(); showCoachLink(); }
  if (id === 'rehab') { renderRehab(); jointsMod().then(m => m.renderJoints()).catch(e => console.warn('joints', e)); }
  if (id === 'cycle') { routeLoad(id, cycleMod, m => m.renderCycle()); drawCycleSwitch(); }
  if (id === 'hybrid') routeLoad(id, hybridMod, m => m.renderHybrid());
  if (id === 'calm') renderCalm();
  if (id === 'help') { try { renderHelp(); } catch (e) { console.warn('help', e); } const ur = $('#helpUr'); if (ur) ur.textContent = localHelp('ur'); } // Urdu line kept from Home's old help card (19 Dec 2026)
  if (id === 'talk') try { renderTalk(); } catch (e) { console.warn('talk', e); }
  if (id === 'progress') try { renderMembership(); renderRemember(); } catch (e) { console.warn('remember', e); }
  if (id === 'progress') try { drawWaistOffer(); } catch (e) { console.warn('waist', e); }
  if (id === 'progress') try { HIU.renderCard(); bindPersonal(); } catch (e) { console.warn('health profile', e); } // bindPersonal: the "Anything hurting?" chips show what sign-up carried in
  if (id === 'progress' || id === 'brain') { // "Review my body" (js/twin/): only when its switch is on; nothing loads otherwise
    if (bodyReviewOn(S)) twinMod().then(m => { if (!document.getElementById(id)?.classList.contains('on')) return; if (id === 'progress') m.entry(twinHost()); else m.brainCard(twinHost()); }).catch(e => console.warn('body review', e));
    else twinUI?.removeEntry();
  }
  if (id === 'vitals') renderVitals();
  if (id === 'brain') { try { HH.renderRecent($('#mindRecent'), recentFacts()); } catch (e) { console.warn('recent changes', e); } try { renderMindHelp(); } catch (e) { console.warn('mind help', e); } try { renderMood(); } catch (e) { console.warn('mood', e); } try { renderMindPlus(); } catch (e) { console.warn('mind plus', e); } routeLoad(id, brainMod, m => m.renderBrain()); try { renderRamadanMind(); } catch (e) { console.warn('ramadan cards', e); } }
  if (id === 'quran') routeLoad(id, brainMod, m => m.renderQuran());
  if (id !== 'reader') readerLoaded?.leaveReader();
  if (id === 'reader') routeLoad(id, readerMod, m => m.renderReader());
  if (id === 'fitage') { renderFitAge(); renderLabFitness(); }
  if (id === 'sleep') try { renderSleep(); } catch (e) { console.warn('sleep', e); }
  if (id === 'mindlib') try { renderMindLib(); } catch (e) { console.warn('mind library', e); }
  if (id === 'longevity') routeLoad(id, longevityMod, m => m.renderLongevity());
  if (id === 'bloods') routeLoad(id, longevityMod, m => m.renderBloods());
  if (id === 'family') routeLoad(id, longevityMod, m => m.renderFamily());
  if (id === 'genes') routeLoad(id, () => import('./genes-ui.js'), m => { m.initGenes({ S, toast: t => toast(t) }); return m.renderGenes(); }); // guide and one private note (23 Dec 2026)
  if (id === 'bodycomp') routeLoad(id, () => import('./bodycomp-ui.js'), m => m.renderBodyComp(S, { persist, toast }));
  if (id === 'progress') import('./picture-ui.js').then(m => m.renderSourcesSettings(S)).catch(e => console.warn('sources', e)); // Settings → Data sources
  if (id === 'skin') routeLoad(id, skinMod, m => m.renderSkin());
  if (id === 'skinhair') routeLoad(id, () => import('./skin-entry-ui.js'), m => { m.initSkinEntry({ S, persist: () => persist(), toast: t => toast(t), go: to => tab(to), cycleOn: () => !!readFlags().cycleTracking, tellCycle: cyc => cycleSetup.holdAlso(cyc, (() => { try { return cycleLocalUserId(); } catch { return null; } })()) }); return m.renderSkinEntry(); }); // one private entry for skin and hair (23 Dec 2026)
  if (id === 'skinroutine') routeLoad(id, () => skinMod().then(() => import('./skinroutine-ui.js')), m => m.renderSkinRoutine());
  if (id !== 'skincheck') skinCheckLoaded?.leaveSkinCheck();
  if (id === 'skincheck') routeLoad(id, skinCheckMod, m => m.renderSkinCheck());
  if (id === 'hair') routeLoad(id, hairMod, m => m.renderHair());
  if (id === 'gut') routeLoad(id, gutMod, m => m.renderGut());
  if (id === 'senses') routeLoad(id, seMod, m => m.renderSenses());
  if (id === 'hearing') routeLoad(id, hrnMod, m => m.renderHearing());
  if (id !== 'hearing') hrnLoaded?.leaveHearing();
  if (id !== 'scalp') scalpLoaded?.leaveScalp();
  if (id !== 'braincheck') bcLoaded?.leaveBrainCheck();
  if (id === 'braincheck') routeLoad(id, bcMod, m => { m.renderBrainCheck(); const f = bcOpen; bcOpen = null; if (f) $(`#bcCheck [data-bcform="${f}"]`)?.click(); }); // "Weekly mood check: 4 questions" opens those questions (19 Dec 2026)
  else bcOpen = null;
  if (id === 'scalp') routeLoad(id, scalpMod, m => m.renderScalp());
  if (id === 'combine') renderCombine();
  if (id === 'board') renderBoard();
  if (id === 'report') renderReport();
  if (id === 'lab') routeLoad(id, labMod, m => m.renderLab());
  if (id === 'perflab') routeLoad(id, perflabMod, m => m.renderPerfLab());
  if (id === 'food') { renderFood(); import('./bowl-ui.js').then(m => m.renderBowls($('#foodBowls'), { S, persist: () => persist(), toast: m2 => toast(m2) })).catch(e => console.warn('My bowls', e)); }
  if (id === 'scan') $('#hipWrap').hidden = S.profile.sex === 'male';
  studioPaint(id); // Studio only: Home, Nutrition, Train and their sub-screens (no-op when the gate is closed)
  // Studio pages for health, brain and rehab (20 Dec 2026, js/studio-health.js): only behind the Studio gate; every route
  // change is passed on so 4D views are disposed on exit.
  // 20 Dec 2026 (area gaps): once the module has loaded it is called synchronously, so a 4D view of the screen being left
  // is stopped inside this tab() call. Before, every call waited for a fresh import(), and in that gap (one software-GL
  // frame can take half a second) the old screen's knee view kept drawing and could still be in the page after the
  // switch. A late first load draws only the screen still shown.
  if (isStudio()) studioHealthRoute(id);
  backnav.arrive(id);
}
backnav.initEdgeSwipe();
// Prayer times (js/prayer.js): settings in Me > Profile. Today shows one line: the next prayer, or iftar and suhoor in Ramadan.
function prayerOpts() {
  const c = S.prefs?.prayer || {}, city = c.city === 'My location' && c.here ? { ...c.here, ...prayer.methodFor(c.here.lat, c.here.lng) } : prayer.city(c.city) || prayer.CITIES[0];
  return { lat: city.lat, lng: city.lng, method: c.method || city.method, asr: c.asr || city.asr, offset: +c.offset || 0, ramadan: personal.ramadanOn(S.profile) };
}
function prayerInfo(now = new Date()) {
  if (!S.prefs?.prayer?.on) return null;
  const o = prayerOpts(), n = prayer.nextPrayer(now, o), t = prayer.prayerTimes(now, o);
  return { next: n, times: t, city: S.prefs.prayer.city, ramadan: o.ramadan, fast: o.ramadan ? prayer.fasting(now, o) : null };
}
function renderPrayerLine() {
  const el = $('#prayerLine'); if (!el) return;
  const i = prayerInfo(); el.hidden = !i; if (!i) return;
  const now = new Date();
  if (i.ramadan && i.fast.iftar > now && now > i.fast.suhoorEnds) el.textContent = `Iftar ${prayer.fmtTime(i.fast.iftar)} (${prayer.fmtIn(Math.round((i.fast.iftar - now) / 60000))}) · next: ${i.next.name} ${prayer.fmtTime(i.next.at)}`;
  else if (i.ramadan) { const tm = new Date(now); if (now > i.fast.iftar) tm.setDate(tm.getDate() + 1); const s2 = prayer.fasting(tm, prayerOpts()).suhoorEnds; el.textContent = `Suhoor ends ${prayer.fmtTime(s2)} · next: ${i.next.name} ${prayer.fmtTime(i.next.at)}`; }
  else el.textContent = `${i.next.name} ${prayer.fmtTime(i.next.at)} · ${prayer.fmtIn(i.next.inMin)}`;
}
// Daily name of Allah (js/dailyname.js): small card under the greeting. Tap to open: the reflection,
// a short verse from the bundled Quran (Saheeh International), the morning reminder and "hide".
function renderFaithCard() {
  const el = $('#faithCard'); if (!el) return;
  const F = (S.faith ||= {});
  el.hidden = !dailyName.cardShown(F, S.prefs); if (el.hidden) return; // no faith text when they asked for none (13 Dec 2026 review, mind.md M04)
  const { day, name, verse } = dailyName.pickForDay(), open = F.openDay === day;
  // 19 Dec 2026 (QK final brief §4): one compact row, first on Home; the help text and verse stay one tap away.
  el.innerHTML = `<button type="button" class="faith-head" data-faith="toggle" aria-expanded="${open}">
      <span class="faith-name"><span class="ar" dir="rtl" lang="ar">${esc(name.ar)}</span><span class="faith-txt"><span class="eyebrow">Name of Allah · ${name.n} of 99</span><b>${esc(name.tr)}</b><span class="muted small">${esc(name.en)}</span></span><span class="faith-chev" aria-hidden="true">${open ? '−' : '+'}</span></span>
    </button>
    <div class="faith-more"${open ? '' : ' hidden'}>
      <p class="faith-help">${esc(name.help)}</p>
      <div class="faith-verse" id="faithVerse"></div>
      <div class="faith-actions"><label class="check small"><input type="checkbox" data-faith="notify"${F.notify ? ' checked' : ''}> Morning reminder</label><button type="button" class="linkbtn small" data-faith="hide">Hide</button></div>
      <p class="muted small faith-src">${esc(dailyName.SOURCE_NOTE)}</p>
    </div>`;
  if (open) fillFaithVerse(verse);
}
async function fillFaithVerse({ s, a }) {
  const box = $('#faithVerse'); if (!box) return;
  try {
    const d = await loadSurah(s), v = d.ayahs[a - 1], idx = await quranIndex().catch(() => null);
    const sname = idx?.surahs?.[s - 1]?.name || `Surah ${s}`;
    if (!v || !$('#faithVerse')) return;
    box.innerHTML = `<p class="ar faith-ar" dir="rtl" lang="ar">${esc(v.ar.replace(/۞\s*/, ""))}</p><p class="faith-en">${esc(v.en)}</p>
      <button type="button" class="linkbtn small" data-faith="read" data-s="${s}" data-a="${a}">${esc(sname)} ${s}:${a} · open in the Quran reader</button>`;
  } catch { box.innerHTML = ''; } // offline before the surah was ever opened: the name alone is enough
}
$('#faithCard')?.addEventListener('click', e => {
  const t = e.target.closest('[data-faith]'); if (!t) return;
  const F = (S.faith ||= {}), act = t.dataset.faith;
  if (act === 'toggle') { const d = dailyName.dayNumber(); F.openDay = F.openDay === d ? null : d; persist(); return renderFaithCard(); }
  if (act === 'hide') { F.hide = true; persist(); renderFaithCard(); syncFaithSetting(); return toast('Hidden. Turn it back on in Me → Settings.'); }
  if (act === 'read') { const s0 = +t.dataset.s, a0 = +t.dataset.a; readerMod().then(m => m.openReaderAt(s0, a0)); return tab('reader'); }
});
$('#faithCard')?.addEventListener('change', async e => {
  if (e.target.dataset.faith !== 'notify') return;
  const F = (S.faith ||= {});
  if (!e.target.checked) { F.notify = false; persist(); return; }
  if (!('Notification' in window)) { e.target.checked = false; return toast('This phone doesn\'t support app notifications.'); }
  const p = await Notification.requestPermission();
  F.notify = p === 'granted'; e.target.checked = F.notify; persist();
  toast(F.notify ? 'Done. When you open the app in the morning, today\'s name will pop up.' : 'Notifications are off on this phone.');
  checkFaithNotify();
});
function syncFaithSetting() { const c = $('#faithShow'); if (c) c.checked = S.faith?.hide !== true; const a = $('#askNone'); if (a) a.checked = !!S.prefs?.askNone; syncChoiceMode(); }
// "Give me your recommendation" (default) or "Show me alternatives too" (17 Dec 2026): how much "Something changed?" shows, never safety.
function syncChoiceMode() { const m = S.profile?.choiceMode === 'alternatives' ? 'alternatives' : 'recommend'; document.querySelectorAll('[data-choicemode]').forEach(b => { const on = b.dataset.choicemode === m; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); }); }
$('#choiceModeSetting')?.addEventListener('click', e => { const b = e.target.closest('[data-choicemode]'); if (!b) return; S.profile.choiceMode = b.dataset.choicemode; persist(); syncChoiceMode(); toast(b.dataset.choicemode === 'alternatives' ? 'You\'ll see other options straight away.' : 'You\'ll see one recommendation, with other options a tap away.'); });
wireDeepKeySetting();
$('#faithShow')?.addEventListener('change', e => { (S.faith ||= {}).hide = !e.target.checked; persist(); renderFaithCard(); });
// The zero option for optional questions (js/askbudget.js): Home questions and "Did you train?" stop until turned back on.
$('#askNone')?.addEventListener('change', e => { (S.prefs ||= {}).askNone = e.target.checked; persist(); renderLaterQ(); askUI.render(); toast(e.target.checked ? 'Optional questions are off.' : 'Optional questions are back on, one a day at most.'); });
syncFaithSetting();

// Ramadan worship (js/ramadanworship.js). It lives in Mind, not on Home: the app is for everyone, so faith is opt-in.
// - #ramadanDayCard: the Ramadan day count and a sourced dua for the moment, and Eid after it.
// - #khatamCard: a plan to finish the Quran, today's pages split around the prayers, and "continue reading".
// - #worshipCard: a private check-in for today (nothing is synced, nothing is counted across days).
// Each card has a "Show on Home" switch (off by default); pinned cards appear on Home as one short line each (#ramadanHome).
const pins = () => (S.ramadanPins ||= {});
const pinHtml = k => `<label class="check small rmd-pin"><input type="checkbox" data-pin="${k}"${pins()[k] ? ' checked' : ''}> Show on Home</label>`;
function renderRamadanDay() {
  const el = $('#ramadanDayCard'); if (!el) return;
  const html = ramadanBlock(); el.hidden = !html;
  el.innerHTML = html ? html + pinHtml('day') : '';
}
function renderRamadanMind() {
  renderRamadanDay(); renderKhatamCard(); renderWorshipCard();
  const box = $('#ramadanMind'); if (box) box.hidden = ['#ramadanDayCard', '#khatamCard', '#worshipCard'].every(q => $(q)?.hidden !== false);
}
// Home: one short line per pinned card. Tapping a line opens Mind; "Continue" opens the reader at the next page.
function renderRamadanHome() {
  const el = $('#ramadanHome'); if (!el) return;
  const P = pins(), r = S.profile?.ramadan, ram = personal.ramadanOn(S.profile), rows = [];
  const row = (title, sub, extra = '') => rows.push(`<div class="rh-row"><button type="button" class="rh-open" data-rh="mind"><b>${esc(title)}</b>${sub ? `<span class="muted small">${esc(sub)}</span>` : ''}</button>${extra}</div>`);
  if (P.day && r && worship.eidOn(r)) row('Eid Mubarak', worship.DUAS.eid.tr);
  else if (P.day && ram) { const mg = prayerInfo()?.times?.maghrib || null, d = worship.ramadanDay(r, Date.now(), { afterMaghrib: mg ? Date.now() >= +mg : new Date().getHours() >= 18 }), dua = worship.duaNow(d, Date.now(), mg); row(d.label, dua ? `${dua.when}: ${dua.tr}` : ''); }
  if (P.khatam && S.khatam?.plan) {
    const k = worship.todayPortion(S.khatam.plan);
    if (k.finished) row('Quran khatam', 'The whole Quran, read. Alhamdulillah.');
    else row(k.doneToday ? 'Today\'s Quran pages are read' : `Quran: pages ${k.from}–${k.to} today`, `${worship.reached(S.khatam.plan)} of ${worship.TOTAL_PAGES} pages`, k.next ? `<button type="button" class="ghost sm" data-rh="read:${k.next}">Continue</button>` : '');
  }
  if (P.checkin && ram) { const day = (S.worship || {})[worship.dayKey()] || {}, n = worship.CHECKS.filter(c => day[c.id]).length; row('Today, just for you', n ? `${n} of ${worship.CHECKS.length} ticked` : 'Nothing ticked yet'); }
  el.hidden = !rows.length;
  el.innerHTML = rows.length ? `<span class="eyebrow">${r && worship.eidOn(r) ? 'Eid' : ram ? 'Ramadan' : 'Quran'}</span>${rows.join('')}` : '';
}
$('#ramadanHome')?.addEventListener('click', async e => {
  const t = e.target.closest('[data-rh]'); if (!t) return;
  const [act, a] = t.dataset.rh.split(':');
  if (act === 'mind') return tab('brain');
  if (act === 'read') { const x = worship.pageStart(await loadPages(), +a); if (x) { readerMod().then(m => m.openReaderAt(x.s, x.a)); tab('reader'); } }
});
$('#ramadanMind')?.addEventListener('change', e => {
  const k = e.target.dataset?.pin; if (!k) return;
  pins()[k] = e.target.checked; persist(); renderRamadanHome();
  toast(e.target.checked ? 'Shown on Home too.' : 'Only here in Mind now.');
});
$('#ramadanDayCard')?.addEventListener('click', e => {
  const t = e.target.closest('[data-rday]'); if (!t) return;
  const r = S.profile.ramadan, d = +t.dataset.rday * 864e5;
  r.start = new Date(worship.ramadanStart(r) + 'T00:00').getTime() + d; r.until += d; persist();
  renderRamadanMind(); renderRamadanHome(); toast(`Day ${worship.ramadanDay(r).day} of Ramadan`);
});
function duaHtml(d) {
  return `<div class="rmd-dua"><span class="eyebrow">${esc(d.when)}</span><p class="ar faith-ar" dir="rtl" lang="ar">${esc(d.ar)}</p>
    <p class="small muted rmd-tr">${esc(d.tr)}</p><p class="faith-en">${esc(d.en)}</p><p class="muted small faith-src">${esc(d.source)}</p></div>`;
}
function ramadanBlock() {
  const r = S.profile?.ramadan; if (!r) return '';
  const now = Date.now();
  if (worship.eidOn(r, now)) return `<div class="rmd">${duaHtml(worship.DUAS.eid)}</div>`;
  if (!personal.ramadanOn(S.profile)) return '';
  const mg = prayerInfo()?.times?.maghrib || null;
  const d = worship.ramadanDay(r, now, { afterMaghrib: mg ? now >= +mg : new Date().getHours() >= 18 }), dua = worship.duaNow(d, now, mg);
  return `<div class="rmd"><div class="rmd-top"><b class="rmd-day">${esc(d.label)}</b>
      <details class="rmd-adj"><summary class="linkbtn small">Change day</summary><span class="rmd-adj-row">
        <button type="button" class="ghost sm" data-rday="1">− 1 day</button><button type="button" class="ghost sm" data-rday="-1">+ 1 day</button></span></details></div>
    ${dua ? duaHtml(dua) : ''}
    <p class="muted small faith-src">Counting 30 days. The month ends with the sighting of the new moon.</p></div>`;
}

// Day options for a new plan; in Ramadan the first (and default) is "to the end of Ramadan", today included.
function khDayOptions(ram) {
  const left = ram ? worship.ramadanDay(S.profile.ramadan).left + 1 : 0, opts = left ? [left, ...worship.PLAN_DAYS.filter(n => n !== left)] : worship.PLAN_DAYS;
  return opts.map((n, i) => `<option value="${n}"${(left ? i === 0 : n === 30) ? ' selected' : ''}>${n} days${left && i === 0 ? ', to Eid' : ''}</option>`).join('');
}
let quranPages = null;
const loadPages = () => quranPages ? Promise.resolve(quranPages) : fetch('data/quran/pages.json').then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(j => (quranPages = j));
function renderKhatamCard() {
  const el = $('#khatamCard'); if (!el) return;
  const K = (S.khatam ||= {}), ram = personal.ramadanOn(S.profile);
  el.hidden = !K.plan && (!ram || K.offerOff === worship.dayKey(S.profile.ramadan?.until || 0));
  if (el.hidden) return;
  if (!K.plan) {
    el.innerHTML = `<span class="eyebrow">Quran khatam</span><b>Read the whole Quran this Ramadan</b>
      <p class="muted small" style="margin:0">604 pages, split into a few pages after each prayer. If a day is quiet, the rest is spread over the days ahead.</p>
      <div class="kh-start"><label class="field small">Finish in<select id="khDays">${khDayOptions(ram)}</select></label>
        <button type="button" class="cta" data-kh="start">Start</button></div>
      <button type="button" class="linkbtn small" data-kh="later" style="align-self:flex-start">Not now</button>`;
    return;
  }
  if (!quranPages) { el.innerHTML = '<span class="eyebrow">Quran khatam</span><p class="muted small" style="margin:0">Loading…</p>'; loadPages().then(renderKhatamCard).catch(() => { el.innerHTML = '<span class="eyebrow">Quran khatam</span><p class="muted small" style="margin:0">Couldn\'t load the page list. Check your connection and try again.</p>'; }); return; }
  const T = quranPages, P = worship.todayPortion(K.plan), got = worship.reached(K.plan);
  if (P.finished) {
    el.innerHTML = `<span class="eyebrow">Quran khatam</span><b>${esc(worship.planLine(P))}</b>
      <div class="btn-row"><button type="button" class="ghost" data-kh="stop">Close the plan</button><button type="button" class="cta" data-kh="again">Start another</button></div>`;
    return;
  }
  const at = p => worship.pageStart(T, p), ref = p => { const x = at(p); return x ? `${x.s}:${x.a}` : ''; };
  const pieces = worship.splitAroundPrayers(P.from, P.to);
  // Where the reader stopped, if it is inside today's portion and further than what is ticked.
  const last = S.reader?.last, lp = last && last.at >= new Date().setHours(0, 0, 0, 0) ? worship.pageOf(T, last.s, last.a) : null;
  const offerMark = lp && lp > got && lp >= P.from && lp <= P.to ? lp : null;
  el.innerHTML = `<div class="kh-top"><span class="eyebrow">Quran khatam · ${P.day > P.of ? 'your pace' : `day ${P.day} of ${P.of}`}</span><span class="muted small num">${got} / ${worship.TOTAL_PAGES}</span></div>
    <b>${P.doneToday ? 'Today\'s pages are read' : `Today: pages ${P.from}–${P.to}`}</b>
    <span class="muted small">${esc(worship.juzLabel(T, P.from, P.to))} · starts at ${esc(ref(P.from))}</span>
    <div class="kh-bar" role="progressbar" aria-label="Pages read" aria-valuemin="0" aria-valuemax="${worship.TOTAL_PAGES}" aria-valuenow="${got}"><i style="width:${(got / worship.TOTAL_PAGES * 100).toFixed(1)}%"></i></div>
    ${P.next ? `<button type="button" class="cta" data-kh="read:${P.next}">Continue reading · page ${P.next}</button>` : ''}
    ${offerMark ? `<button type="button" class="linkbtn small" data-kh="tick:${offerMark}:0">You stopped on page ${offerMark}. Mark up to there as read</button>` : ''}
    <ul class="kh-list">${pieces.map(x => { const done = got >= x.to; return `<li class="kh-row">
      <button type="button" class="kh-open" data-kh="read:${x.from}"><b>${esc(x.label)}</b><span class="muted small">${x.from === x.to ? `Page ${x.from}` : `Pages ${x.from}–${x.to}`} · ${esc(ref(x.from))}</span></button>
      <button type="button" class="ghost sm" data-kh="tick:${x.to}:${x.from}" aria-pressed="${done}">${done ? 'Read ✓' : 'Mark read'}</button></li>`; }).join('')}</ul>
    <p class="muted small" style="margin:0">${esc(worship.planLine(P))}</p>
    <div class="rmd-foot">${pinHtml('khatam')}<button type="button" class="linkbtn small" data-kh="stop">Stop the plan</button></div>`;
}
$('#khatamCard')?.addEventListener('click', e => {
  const t = e.target.closest('[data-kh]'); if (!t) return;
  const K = (S.khatam ||= {}), [act, a, b] = t.dataset.kh.split(':');
  if (act === 'start' || act === 'again') { K.plan = worship.newPlan({ days: +($('#khDays')?.value || K.plan?.days || 30) }); persist(); renderRamadanMind(); return renderRamadanHome(); }
  if (act === 'later') { K.offerOff = worship.dayKey(S.profile.ramadan?.until || 0); persist(); renderRamadanMind(); return renderRamadanHome(); }
  if (act === 'stop') { if (!confirm('Stop this khatam plan? The pages you marked are cleared.')) return; delete K.plan; persist(); renderRamadanMind(); return renderRamadanHome(); }
  if (act === 'read') { const x = worship.pageStart(quranPages, +a); if (!x) return; readerMod().then(m => m.openReaderAt(x.s, x.a)); return tab('reader'); }
  if (act === 'tick') {
    const to = +a, from = +b, done = t.getAttribute('aria-pressed') === 'true';
    K.plan = done ? worship.unmarkTo(K.plan, from - 1) : worship.markRead(K.plan, to);
    const P = worship.todayPortion(K.plan), day = (S.worship || {})[worship.dayKey()] || {};
    if (P.doneToday && !day.quran && personal.ramadanOn(S.profile)) S.worship = worship.toggleCheck(S.worship || {}, 'quran');
    persist(); renderKhatamCard(); renderWorshipCard(); renderRamadanHome();
    if (!done && P.doneToday) toast(P.finished ? 'The whole Quran, read. Alhamdulillah.' : 'Today\'s portion is read. Alhamdulillah.');
  }
});

function renderWorshipCard() {
  const el = $('#worshipCard'); if (!el) return;
  el.hidden = !personal.ramadanOn(S.profile); if (el.hidden) return;
  const day = (S.worship || {})[worship.dayKey()] || {};
  el.innerHTML = `<span class="eyebrow">Today, just for you</span>
    <div class="wk-grid" role="group" aria-label="Today's worship check-in">${worship.CHECKS.map(c => `<button type="button" class="ghost sm" data-wk="${c.id}" aria-pressed="${!!day[c.id]}">${esc(c.label)}</button>`).join('')}</div>
    <p class="small" style="margin:0">${esc(worship.checkLine(day))}</p>
    <p class="muted small" style="margin:0">Kept on this phone only. Never synced, never counted across days.</p>${pinHtml('checkin')}`;
}
$('#worshipCard')?.addEventListener('click', e => {
  const t = e.target.closest('[data-wk]'); if (!t) return;
  S.worship = worship.toggleCheck(S.worship || {}, t.dataset.wk); persist(); renderWorshipCard(); renderRamadanHome();
});
/** Ramadan: when to train today around iftar and taraweeh, from the prayer times (empty if those are off). */
function ramadanTrainLine() {
  if (!personal.ramadanOn(S.profile)) return '';
  const tw = worship.trainingWindow(prayerInfo()?.times);
  return tw ? ' ' + tw.line : '';
}
// Morning notification for today's name, shown once a day when the app is opened or running (same path as checkReminder).
async function checkFaithNotify() {
  const F = S.faith || {};
  if (F.hide || S.prefs?.secularCalm === true || !('Notification' in window) || Notification.permission !== 'granted') return;
  if (!dailyName.notifyDue({ enabled: !!F.notify, notifiedOn: F.notifiedOn })) return;
  const { title, body } = LNX.lockText(dailyName.notificationText(dailyName.pickForDay())); // faith practice is private: generic unless chosen (decision H)
  try {
    const reg = await navigator.serviceWorker?.getRegistration?.();
    reg ? reg.showNotification(title, { body, icon: 'icons/icon-192.png', tag: 'qk-name' }) : new Notification(title, { body, tag: 'qk-name' });
    (S.faith ||= {}).notifiedOn = dailyName.dayNumber(); persist();
  } catch {}
}
setTimeout(checkFaithNotify, 1500); setInterval(checkFaithNotify, 5 * 60e3);
document.addEventListener('visibilitychange', () => { if (!document.hidden) checkFaithNotify(); });
$$('.tabs button').forEach(b => b.onclick = () => tab(b.dataset.tab, 'tab'));
document.addEventListener('click', e => {
  const g = e.target.closest('[data-go]');
  if (g) { cameFrom = $('.screen.on')?.id || null; if (g.closest('#rsheet')) closeSheet(); /* a sheet closes before its screen is left */ if (g.dataset.bcopen) bcOpen = g.dataset.bcopen; if (g.dataset.go === 'calm-now') { tab('calm'); return startCalmNow(); } tab(g.dataset.go); if (g.dataset.scrollto) setTimeout(() => { const el = document.querySelector(g.dataset.scrollto); if (el?.tagName === 'DETAILS') el.open = true; /* 20 Dec 2026: "Add your age" opens the profile card it points at */ el?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 300); return; }
  const bk = e.target.closest('[data-back]'); if (bk) goBack(bk);
  if (e.target.closest('[data-home]')) tab('today');
  const tg = e.target.closest('[data-tabgo]'); if (tg) { if (tg.classList.contains('back')) { backnav.markBack(); tab(tg.dataset.tabgo, 'back'); } else tab(tg.dataset.tabgo); }
  // 18 Dec 2026 (UX audit, Me → account control): open the card, bring it to the top, focus its heading.
  const mt = e.target.closest('[data-meto]'); if (mt && mt.id !== 'toMembership') { const d = document.querySelector(mt.dataset.meto);
    if (d) { revealMe(d); d.open = true; d.scrollIntoView({ behavior: 'smooth', block: 'start' }); d.querySelector('summary')?.focus({ preventScroll: true }); } }
  const st = e.target.closest('[data-scrollto]'); if (st) document.querySelector(st.dataset.scrollto)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
});

/* ---------- Today ---------- */
const TODAY_DEFAULT = [['hipThrust', '4×10'], ['rdl', '3×10'], ['lunge', '3×12'], ['bandedWalk', '2×20']];
// Today's workout: the next day of the active program, or the starter glute session.
const baseProgram = () => { const d = S.program?.id ? programById(S.program.id) : null; return d && S.program.plan ? { ...d, plan: S.program.plan } : d; };
let adaptMemo = {};
const daysView = (p, n) => {
  if (!p || !n || !freq.canAdapt(p)) return p;
  if (adaptMemo.plan === p.plan && adaptMemo.n === n && adaptMemo.id === p.id) return adaptMemo.out;
  const out = freq.adapt(p, n, LIB); adaptMemo = { plan: p.plan, n, id: p.id, out }; return out;
};
// Plays a sport (sign-up level 2, js/sportplay.js): their sport's work goes inside the goal programme's days.
let sportMemo = {};
const withSport = p => {
  const pl = S.profile?.playsSport; if (!p || !pl || p.athlete) return p;
  if (sportMemo.p === p && sportMemo.sport === pl.sport && sportMemo.n === pl.perWeek) return sportMemo.out;
  const out = sportplay.addSportWork(p, pl, LIB); sportMemo = { p, sport: pl.sport, n: pl.perWeek, out }; return out;
};
const activeProgram = () => { const b = baseProgram(); return b ? withSport(daysView(b, S.program.days)) : b; };
// One shared decision of who sees what (15 Dec 2026, launch brief §03): js/trainmode.js eligibility, a superset of
// trainSections. Training, Home, the Performance lab line and the athlete checks all read it.
const trainSec = () => TM.eligibility(S, { athleteProgram: !!(S.program && (activeProgram()?.athlete || athletes.parseId(S.program.id))) });
/** Set profile.also and note when "sport" or "rehab" was turned on or off, so a stale value left in the profile, an
 *  old sign-up area or an old athlete plan can't beat a later choice. Idempotent: the same list notes nothing. */
function setAlso(next) {
  const p = S.profile, before = p.also || [], now = Date.now();
  for (const id of ['sport', 'rehab']) {
    const was = before.includes(id), is = next.includes(id);
    if (was && !is) (p.optOut ||= {})[id] = now;
    if (!was && is) (p.alsoAt ||= {})[id] = now;
  }
  p.also = next;
}
// A missed training day: the more important of the missed session and the next one runs today, the other is left out
// this week (programs.js missedSwap; QK, 2026-12-09). Only on the weekdays the person chose. "Keep the old order" undoes it.
const dayWeight = dd => (dd?.items || []).reduce((a, it) => { const c = prog.liftClass(LIB[it[0]]) || ''; return a + (+it[1] || 1) * (c.startsWith('big') ? 3 : c ? 2 : 1); }, 0);
const programDay = () => {
  const p = activeProgram(); if (!p) return null;
  const d = currentDay(p, S.program); if (!d || d.doneToday || d.picked || S.swapOff === todayKey()) return d;
  const sw = missedSwap(p, S.program, { weekdays: S.plan?.days || [], rank: i => dayWeight(p.plan[i]) });
  return sw ? { ...d, index: sw.index, day: p.plan[sw.index], swap: sw } : d;
};
// Minutes allowed today: a one-off "short on time" cap, else the client's budget for this weekday.
const capToday = () => { const c = personal.minutesFor(S.plan?.minutes, S.timeCap?.day === new Date().toDateString() ? S.timeCap.mins : null); return personal.ramadanOn(S.profile) ? Math.min(c || personal.RAMADAN.maxMinutes, personal.RAMADAN.maxMinutes) : c; };
// Rough count of warm-up sets for a day (heavy barbell lifts get about three).
const warmCount = items => items.reduce((a, it) => a + ((prog.liftClass(LIB[it[0]]) || '').startsWith('big') ? 3 : prog.liftClass(LIB[it[0]]) === 'mid' ? 1 : 0), 0);
// Today's session, made personal: starting volume (age, experience), the client's equipment, pain areas and
// skipped exercises, today's "machine taken" swaps, and a missed session's main lifts; then readiness and time.
let personalNote = { swaps: [], rescue: null }, rawMemo = { key: null, items: null, note: null };
const todayKey = () => new Date().toDateString();
// Training guards (js/train-guard.js, 23 Dec 2026): the areas today's session works around (Profile sore areas, the
// sign-up limit and an active rehab programme's area), and what a declared medical condition changes.
const painNow = () => TG.painAreas(S, { rehabArea: COND[S.rehab?.active?.cond]?.area });
let condMemo = { key: '', g: null, avoid: [] };
// 23 Dec 2026 (build 2): the signed condition rules are folded in (js/train-rx.js). None is signed, so today this adds
// nothing; with a signature it adds that rule's limits and weekly plan. pregWk: today's week from Cycle, in memory only.
let pregWk = null;
function refreshPregWeek() { if (!readFlags().cycleTracking) { pregWk = null; return; } cycleMod().then(m => m.pregnancyWeekToday?.()).then(x => { const w = x?.week ?? null; if (w !== pregWk) { pregWk = w; condMemo.key = ''; rawMemo.key = null; try { renderToday(); } catch {} } }).catch(() => {}); }
const condNow = () => { const key = JSON.stringify([[...healthFlagsOf(S)], S.profile.age, S.profile.lifeStageFrom, S.profile.pregnant, S.beauty?.pregnant, S.rehab?.active?.cond, S.profile.exerciseCleared, S.trainRx, pregWk, dayKey(Date.now()), S.sessions?.length, S.profile.lifeCard?.at, S.profile.lifeCard?.runOk?.at, S.profile.lifeCard?.readiness, S.profile.lifeCard?.detail?.care, S.food?.supp?.flags]); if (condMemo.key !== key) { const g0 = TG.conditionGuards(S, { now: Date.now() }), pr = TRX.prescriptions(S, { now: Date.now(), guards: g0, pregnancyWeek: pregWk }), g = TRX.guardsWith(g0, pr); condMemo = { key, g, avoid: TRX.avoidWith(g0.avoid(LIB), LIB, pr) }; } return condMemo.g; };
const condAvoid = () => (condNow(), condMemo.avoid);
// 23 Dec 2026 (female brief): ONE thing every life-stage change runs, whichever screen it came from (the card, Cycle
// with her plan permission, Skin, the health question). It marks a paused calorie cut, writes the decision record when
// the restrictions changed, drops every cached plan and redraws, so a saved workout or target from before the change
// is never shown or started as it was.
document.addEventListener('click', e => { // rehab: her own statement that running was approved for her (never set by the app)
  if (!e.target.closest?.('#rehabRunOk')) return; const p = S.rehab?.active; if (!p) return;
  if (!confirm('Has your physio, doctor or midwife approved running for you?')) return;
  p.runAllowed = { at: new Date().toISOString(), by: 'self' }; persist(); try { renderRehab(); } catch { /* not on screen */ }
});
document.addEventListener('click', e => { // Food: her own tap restarts a calorie cut that a life stage paused (never automatic)
  if (!e.target.closest?.('#cutRestart')) return;
  if (!confirm('Restart your calorie cut? Tap OK only if pregnancy, breastfeeding and recovery after birth no longer apply to you.')) return;
  lifestage.resumeCut(S.profile); stageChanged(); toast('Your cut is back on.');
});
function stageChanged() {
  try { lifestage.noteCutHold(S.profile, lifestage.lifeStage(S)); } catch { /* nothing declared */ }
  try { SRES.record(S, Date.now()); } catch (e) { console.warn('stage record', e); }
  persist(); condMemo.key = ''; try { rawMemo.key = null; } catch { /* not built yet */ }
  try { renderToday(); } catch { /* not on screen */ } try { renderFood?.(); } catch { /* not on screen */ } try { LCU.renderHome(); } catch (e) { console.warn('stage card', e); }
}
const rehabLightNow = () => { const r = S.rehab?.active, rk = r?.checkins?.slice(-1)[0]; return rk ? painLight({ ...rk, usualMorning: r.usualMorning }, COND[r.cond]?.painLimit).light : null; };
// ONE set of readiness inputs for the Home card, the session changer and Today's step (audit 02 fix 7, 23 Dec 2026):
// the same check-in, the same load list (rated sessions, ticked runs and rehab sessions, js/loadone.js), today's jump,
// the rehab pain light and the band. Before this the session changer saw only the check-in and the rated sessions.
const loadsNow = () => loadEntries(S);
function readyArgs(c) {
  const jr = jumpDayReadiness(S.jumps, Date.now()); // today's average against earlier days' averages (js/jump-avg.js)
  return { check: c, history: (S.readiness || []).filter(x => x !== c), sessions: loadsNow(), jumpStatus: jr?.status, rehabLight: rehabLightNow(), band: bandToday(S) };
}
const rehabAdjustNow = () => { try { return TG.rehabAdjust(S, { light: rehabLightNow(), warning: !!openWarning(S) }); } catch (e) { console.warn('rehab adjust', e); return null; } };
// 26 Dec 2026 (audit M06): may a set be added today? One answer for the day's list, the "catch up" lifts and the muscle-feel line. Not readable = no.
const noAddNow = () => { try { return !!condNow().noAdd || !!TG.rehabAdjust(S, { light: rehabLightNow(), warning: !!openWarning(S) })?.noAdd; } catch (e) { console.warn('added sets', e); return true; } };
const avoidList = () => [...new Set([...avoidListOwn(), ...condAvoid()])];
// What today's run reads (js/run-guard.js): the same gate, sore areas, condition guards, check-in level, rehab light,
// Ramadan mode and heat signal as the gym session.
function runGuardCtx() {
  const safe = f => { try { return f(); } catch { return null; } };
  return { gate: safe(() => gateNow()), areas: painNow(), guards: safe(() => condNow()), level: safe(() => { const c = (S.readiness || []).find(x => dayKey(x.at) === dayKey(Date.now())); return c ? recommendToday(readyArgs(c)).level : null; }),
    rehabLight: rehabLightNow(), ramadan: personal.ramadanOn(S.profile), heat: safe(() => dayBrainUI.decision?.()?.signals?.heat?.value) || null };
}
// 26 Dec 2026 (audit M01): the running plan's days for every screen outside the running sheet, with a "no running" limit
// already applied. If the limit cannot be read, no run is shown as planned.
const planRuns = (from, to) => { const all = runMod.runningDays(S, from, to); let g = null; try { g = condNow(); } catch (e) { console.warn('run days', e); }
  return Object.fromEntries(Object.entries(all).map(([k, items]) => [k, g ? banRuns(items, g) : items.filter(x => x.kind !== 'run')])); };
const avoidListOwn = () => { const p = activeProgram?.(); return personal.expandAvoid([...new Set([...(S.prefs?.avoid || []), ...personal.skipDrops(S.prefs?.skips)])], LIB, { runningPlan: !!p?.athlete || /run|hyrox/i.test(p?.id || '') || trainSec?.().kind === 'hybrid' }); };
// Today's gym session from a hybrid week (set when Training draws the hybrid card): it replaces the gym programme's day.
let hyGym = null, hyPick = null;
const hyGymOn = () => !!hyGym && hyGym.day === todayKey() && trainSec().kind === 'hybrid';
// Gym days only (a day with at least one non-cardio exercise); walks, runs and rides get no core finisher.
function coreDay(items, dayIndex) {
  const gym = items.some(it => LIB[it[0]] && (LIB[it[0]].kind || 'gym') === 'gym' && !CARDIO.isCardio(it[0], LIB[it[0]]));
  if (!gym) return items;
  let ls = null; try { ls = lifestage.lifeStage(S); } catch { /* not set up */ }
  return withCore(items, { dayIndex, pregnant: !!(ls?.pregnant || ls?.postpartum), lib: LIB });
}
// Last step of the day (audit M01): a swap picked by hand, or a change saved before the limit, cannot put a run back.
const noRunItems = items => (runBan(condNow()) ? items.filter(it => !TG.isRunItem(LIB[it[0]])) : items);
function dayItemsRaw() {
  if (hyGymOn()) {
    const pd = personal.personalDay(personal.startItems(coreDay(hyGym.items, 0), LIB, S.profile, 1), LIB, { have: personal.equipNow(S.profile), pain: painNow(), avoid: avoidList(), impact: heavier.impactIds(LIB, S.profile), must: condAvoid() });
    personalNote = { swaps: pd.swaps, rescue: null, vol: [] };
    return noRunItems(TRX.addBalance(TG.moderateItems(youthItems(pd.items.map(it => fitItem(it, LIB)), LIB, S.profile), LIB, condNow()), LIB, condNow().rx));
  }
  const d = programDay(); if (!d?.day) return null;
  const noAdd = noAddNow(), p = activeProgram(), key = JSON.stringify([noAdd, p.id, p.days, S.profile.playsSport || null, d.index, d.doneToday, S.program.block, (S.program.log || []).length, S.program.restartAt, personal.equipNow(S.profile), painNow(), condNow().active, S.profile.age, TG.isBeginner(S.profile), heavier.lowImpactOn(S.profile), avoidList(), S.todaySwap, S.trainLearn?.swaps, S.rescueOff, S.rescueOn, S.plan?.days, todayKey(), S.program.plan ? 1 : 0, S.timeCap, S.program.daysSince, (S.muscleFeel || []).length, S.program.blockStart, lightWeek()]);
  if (rawMemo.key === key) { personalNote = rawMemo.note; return rawMemo.items; }
  let items = personal.startItems(coreDay(d.day.items, d.index || 0), LIB, S.profile, S.program.block || 1);
  const pd = personal.personalDay(items, LIB, { have: personal.equipNow(S.profile), pain: painNow(), avoid: avoidList(), impact: heavier.impactIds(LIB, S.profile), must: condAvoid() });
  items = pd.items;
  // How each muscle felt after recent workouts this month: ±1–2 sets on its first exercise (js/musclefeel.js).
  let vol = [];
  if (!lightWeek()) { const r = MF.applyAdjust(items, MF.setAdjust(S.muscleFeel, S.program.blockStart || S.program.start || 0), LIB, { noAdd }); items = r.items; vol = r.changed; }
  const sw = S.todaySwap?.day === todayKey() ? S.todaySwap.map : {};
  items = items.map(it => (sw[it[0]] ? [sw[it[0]], ...it.slice(1)] : it));
  // A swap she has picked by hand on 3 days is made for her (js/train-learn.js), only where today's own rules allow it.
  const lr = TLEARN.applyLearned(items, S, { skip: [...Object.keys(sw), ...Object.values(sw)], ok: id => !!LIB[id] && personal.canDo(LIB, id, personal.equipNow(S.profile)) && !personal.hurts(LIB, id, painNow()) && !avoidList().includes(id) });
  items = lr.items;
  const pch = S.planChange?.changes?.[todaySessionId(d)];
  if (pch?.after?.items && pch.choice === 'adjust') { const keepS = new Map(pch.after.items.map(x => [x.id, x.sets])); items = items.filter(it => keepS.has(it[0])).map(it => [it[0], keepS.get(it[0]), ...it.slice(2)]); }
  // 23 Dec 2026 (acceptance journey 04): a session not logged earlier in the week is never folded into today by default.
  // Today stays as written; the main lifts of the next session are added only when she asks (S.rescueOn, today only).
  let rescue = null, rescueOffer = null;
  if (!noAdd && !d.doneToday && !d.swap && p.plan.length > 1) { // opt-in: applied only when S.rescueOn === todayKey()
    const b = personal.behind((S.program.log || []).slice(S.program.restartAt || 0), { perWeek: p.days, weekdays: S.plan?.days || [], since: S.program.daysSince || S.program.start });
    if (b) {
      const ni = (d.index + 1) % p.plan.length, nextItems = personal.personalDay(p.plan[ni].items, LIB, { have: personal.equipNow(S.profile), pain: painNow(), avoid: avoidList(), impact: heavier.impactIds(LIB, S.profile), must: condAvoid() }).items;
      const r = personal.rescue(items, nextItems, LIB, { maxMinutes: Math.max(80, capToday() || 0) });
      if (r.added.length && S.rescueOn === todayKey()) { items = r.items; rescue = { ...b, next: ni, nextName: p.plan[ni].name, added: r.added }; }
      else if (r.added.length) rescueOffer = { ...b, next: ni, nextName: p.plan[ni].name, added: r.added };
    }
  }
  // Bodyweight and low-load exercises never keep a heavy range (a swap can put a glute bridge in a hip thrust's 6-rep
  // slot): they get bodyweight reps (js/reprange.js; QK, 2026-12-09).
  items = noRunItems(TRX.addBalance(TG.moderateItems(youthItems(items.map(it => fitItem(it, LIB)), LIB, S.profile), LIB, condNow()), LIB, condNow().rx)); // under 18; a condition guard's rep floor: no 1–5 rep loaded sets (js/youth.js)
  personalNote = { swaps: [...pd.swaps, ...Object.entries(sw).map(([from, to]) => ({ from, to, why: 'busy' })), ...lr.used], rescue, rescueOffer, vol };
  rawMemo = { key, items, note: personalNote };
  return items;
}
// Today's readiness: the pre-workout check-in, else the morning "How do you feel?" card on Today.
const MORNING = { go: null, adjust: { sleep: 'bad', sore: 'some', energy: 'ok' }, recover: { sleep: 'bad', sore: 'very', energy: 'low' } };
// 22 Dec 2026 (QK one-phone brief §5: "a poor full check-in may offer a lighter workout with confirmation"). What her
// check-in would make of today is worked out here as before, but it no longer changes the weights by itself. It is held
// as an offer (Home's check-in card and the workout start sheet) and applies after her own tap, for today only, with
// Undo (S.readyOffer, js/checkin-entry.js heldUntilAccepted). Her own "I'm tired" tap in a workout (S.checkin) and the
// feel buttons on the workout start sheet, which say "The app adjusts today's weights", are her choice already.
function readyHeld() { return heldUntilAccepted({ explicit: S.checkin?.day === todayKey() ? S.checkin.r : null, fromCheck: readyFromCheck(), accepted: acceptedToday(S, todayKey()) }); }
function readyToday() { return readyHeld().apply; }
function readyFromCheck() {
  const c = (S.readiness || []).find(x => dayKey(x.at) === dayKey(Date.now())); if (!c) return null;
  const lvl = recommendToday(readyArgs(c)).level, a = MORNING[lvl];
  // Her own three answers, against her usual ones once 10+ exist (js/personal.js readiness, 14 Dec 2026 5/5 work,
  // training). It can only make the day easier than the morning check did, never harder.
  const own = c.sleep && c.sore && c.energy ? personal.readiness({ sleep: c.sleep, sore: c.sore, energy: c.energy }, { history: R1.tapHistory(S.readiness, { excludeDay: todayKey(), dayKey }) }) : null;
  if (own?.basis === 'personal' && own.load < (a ? personal.readiness(a).load : 1)) return { ...own, note: own.note || 'Your answers today are below your usual, so today is a little lighter.' };
  return a ? { ...personal.readiness(a), note: lvl === 'recover' ? 'Your morning check says recover. Today is lighter, as you chose: 10% less weight and one set fewer on the extras. A recovery session is also an option.' : 'Your morning check says go lighter: 5% off every lift and one set fewer on the extras. Main lifts keep all their sets.' } : null;
}
// Everything that changes today's load: how they feel, coming back from a break, Ramadan, how the last workouts felt.
function todayAdjust(o = {}) {
  const r = readyToday();
  // o.own: a weight the person set themselves. The comeback ramp is the app's own suggestion, so it doesn't override
  // their number; safety limits (how they feel, sore spot, urgent bloods, kit) still do (13 Dec 2026 review, T01).
  // 23 Dec 2026 (audit §6): one decision, one explanation. Every source still counts (lightest weight, fewest sets),
  // but the member reads one reason: the note of the source that set today's weight (js/one-reason.js).
  const brain = (() => { try { return dayBrainUI.planAdjust(); } catch { return null; } })();
  const parts = [r && r.load < 1 ? r : null, lighterToday() ? CYCLE_LIGHTER : null, o.own ? null : personal.welcomeBack(S.sessions), personal.ramadanOn(S.profile) ? personal.RAMADAN : null, memory.sessionFeel(S.feels || []), (() => { try { return LGUARD.guard(learnMod.adjust(learnedNow()), S, { held: !!activityGate(S, { now: Date.now() })?.restricted }); } catch { return null; } })() /* never above a hold or a declared condition (js/learn-guard.js) */, brain, rehabAdjustNow(), TG.conditionAdjust(condNow())]; // same order as before, so the numbers and level are unchanged
  const all = personal.combine(...parts);
  // For the wording, her own check-in and choice come first, then the app's reading of the day, then the standing ramps.
  return bpUI.adjust(all ? { ...all, note: oneReason([parts[0], parts[1], brain, ...parts.slice(7), ...parts.slice(2, 6)]) } : null); // an urgent blood result: no added sets that week
}
// One exercise's weight today: the day's adjustment, 80% for two weeks after a sore spot clears, the home-weights ceiling.
function adjustKg(id, kg, cls, o = {}) {
  const r = todayAdjust(o), notes = [];
  let k = kg * (r?.load || 1);
  if (r && r.load < 1) notes.push(r.note);
  const back = memory.returningAreas(S.profile);
  if (back.length && personal.hurts(LIB, id, back)) { k *= 0.8; notes.push('Back after your sore spot: 80% for two weeks, then the app builds up again.'); }
  k = prog.roundLoad(k, cls, unit(), !!S.profile.micro);
  const cap = personal.capLoad(LIB, id, k, SU.maxKgFor(S.profile)); // heaviest dumbbells of today's setup
  if (cap) { k = cap.kg; notes.push(cap.note); }
  return { kg: k, changed: Math.abs(k - kg) > 0.01, note: notes.join(' ') };
}
// Fit a day into the time allowed: first pair the extras into supersets (similar results, about half the time),
// then trim accessory sets if it still doesn't fit. Main lifts are never cut.
// Run and HYROX days: runs get shorter (same easy pace), HYROX loses rounds, never past the cap; after a shorter week runs
// come back about 10% a week (js/sessioncap.js, fx-workoutgaps 11 Dec 2026).
function fitToday(items, cap) {
  const f = sessionCap.fitDay(items, cap, LIB, { warm: warmCount, last: S.runRamp || {}, longest: sessionCap.longestDay(S.plan?.minutes, S.plan?.days || []) });
  const next = sessionCap.rampAfter(S.runRamp || {}, f.scaled);
  if (JSON.stringify(Object.keys(next).sort()) !== JSON.stringify(Object.keys(S.runRamp || {}).sort()) || Object.entries(f.scaled).some(([id, x]) => x.given < x.full && S.runRamp?.[id]?.given !== x.given)) { S.runRamp = next; try { persist(); } catch {} }
  return { items: f.items, cut: f.cut, paired: f.paired, notes: f.notes };
}
const dayItems = (full = false) => { let raw = dayItemsRaw(); if (!raw) return null; raw = personal.readyItems(raw, todayAdjust(), LIB); const list = withCardio(bpUI.forToday(wlUI.forToday(fitToday(raw, capToday()).items))); return full ? list : withRestCap(list); };
// Mid-session "Short on time?" (js/sessioncap.js fitRest): each exercise's sets for today, fixed when the person chose,
// so what is already done never changes and every screen shows the same trimmed workout.
const restCap = () => (S.timeCap?.sets && S.timeCap.day === todayKey() ? S.timeCap.sets : null);
const withRestCap = list => {
  const rc = restCap(), g = S.timeCap?.groups || {};
  if (!rc || !list) return list;
  return list.map(it => { if (!(it[0] in rc)) return it; const x = [it[0], rc[it[0]], ...it.slice(2)]; if (g[it[0]]) { while (x.length < 5) x.push(''); x[5] = g[it[0]]; } return x; }).filter(it => !(it[0] in rc) || rc[it[0]] > 0);
};
// Weak links (js/weaklinks.js): what the engine needs from the app to add correctives safely.
function wlCtx() {
  const p = S.program && activeProgram(), d = p && programDay(), n = p?.plan?.length || 1;
  return { have: personal.equipNow(S.profile), pain: painNow(), avoid: avoidList(), impact: heavier.impactIds(LIB, S.profile),
    rehabPaused: !!S.rehab?.active?.paused, rehabArea: COND[S.rehab?.active?.cond]?.area || null,
    coachCovers: Date.now() < (S.perflabCovers?.until || 0) ? S.perflabCovers.kinds || [] : [],
    nextIndex: d ? (d.doneToday ? (d.index + 1) % n : d.index) : 0, dayIndex: d?.index ?? 0, planLen: n, cap: capToday() };
}
bsUI.initBioScan({ S: () => S, LIB, persist: () => persist(), startScan: () => showBodyMapIntro() });
wlUI.initWeakLinks({ S: () => S, LIB, persist: () => persist(), openRehab: area => { if (area) rehabArea = area; tab('rehab'); }, cloud: () => { try { return cloud; } catch { return null; } }, ctx: () => wlCtx(), onChange: () => { try { renderToday(); } catch {} } });
initHormones({ S: () => S, persist: () => persist(), toast: t => toast(t) });
bpUI.initBloodsPlan({ S: () => S, LIB, persist: () => persist(), cloud: () => { try { return cloud; } catch { return null; } }, ctx: () => ({ ...wlCtx(), rehabProgramme: /rehab/i.test(activeProgram()?.id || '') }), onChange: () => { try { renderToday(); } catch {} }, go: id => tab(id), toast: t => toast(t), notifyOff: () => notifyLevel(S) === 'off' });
cnUI.initConnections({ S: () => S, persist: () => persist(), go: id => tab(id), toast: t => toast(t), onChange: () => { try { renderToday(); } catch {} } });
askUI.initTrainAsk({ S: () => S, persist: () => persist(), toast: t => toast(t), onChange: () => { try { renderToday(); } catch {} }, decision: () => dayBrainUI.decision() });
// The daily brain reads blood results and the cycle through these (js/brain-signals.js); without them those rules never fire.
// Under 18 (js/bloods-age.js, 25 Dec 2026): only an urgent blood result reaches the day plan; no adult band does.
setBrainProviders({ getBloodsSignals: () => bloodsForBrain(bloodsSignalsOf(S).filter(x=>(x.id!=="ferritin" || x.band==="urgent") && (!bloodsMinor(S.profile) || x.band==="urgent")), S.profile?.sex), getCycleSignals: async () => cycleCareUI.withOffer(cycleForBrain(await hormonesCycleSignals())) });
// Cycle care (js/cycle-care-ui.js): Training's one card for a hard cycle day; reads today's entry from the encrypted store.
cycleCareUI.initCycleCare({ S: () => S, cycle: () => cycleMod(), flags: () => readFlags(), dayKey: t => dayKey(t), changed: () => { persist(); try { renderToday(); } catch { /* not on screen */ } try { renderFood?.(); } catch { /* not on screen */ } },
  deficit: () => { try { const t = N.targets(S.profile), m = N.maintenance(S.profile); return !!(t && m && t.kcal < m.tdee - 100); } catch { return false; } } });
// One period record (23 Dec 2026): with Cycle tracking on, the weigh-in logic reads period starts from the Cycle log,
// held in memory only (js/signals.js setCyclePeriods). Never copied into S.
refreshPregWeek();
function refreshWeighInPeriods() {
  if (!readFlags().cycleTracking) return setCyclePeriods(null);
  cycleMod().then(m => m.periodStartsForHair()).then(st => setCyclePeriods(st)).catch(() => setCyclePeriods(null));
}
try { setTimeout(refreshWeighInPeriods, 4000); if (typeof BroadcastChannel !== 'undefined') new BroadcastChannel('shred-cycle').addEventListener('message', () => refreshWeighInPeriods()); } catch { /* older browsers: refreshed when Training draws */ }
dayBrainUI.initBrainToday({ rehabChapter: r => RRUI.chapterFor(r), S: () => S, persist: () => persist(), cloud: () => { try { return cloud; } catch { return null; } }, toast: m => toast(m), go: id => tab(id), openSheet: h => openSheet(h), cycleOn: () => readFlags().cycleTracking, rehabArea: () => COND[S.rehab?.active?.cond]?.area || null, tempC: () => wxToday().tempC, weatherLine: od => wxToday(od).note + (S.prefs?.weather ? '' : ' Local forecast is off.'),
  weatherOn: () => S.prefs?.weather === true,
  // On sends only the rough location of the city chosen for prayer times (Me > Profile) to the forecast service.
  toggleWeather: async () => { (S.prefs ||= {}).weather = !S.prefs.weather; if (!S.prefs.weather) delete S.weather; persist(); if (S.prefs.weather) { const r = await WX.refresh(S, REL.timedFetch(12000), Date.now(), prayerOpts()); persist(); toast(r.ok ? `Forecast on for ${S.prefs?.prayer?.city || 'your city'}. Its rough location (about 10 km) is sent to Open-Meteo; no name or health data.` : `Forecast on, but not available now: ${r.why}.`); } else toast('Forecast off. Tap Hot or Very hot when it is.'); }, onChange: () => { try { renderToday(); } catch {} } });
// Easy cardio closes every gym workout, by goal: fat loss 20 min, recomposition 15, muscle building 10 (QK,
// 2026-12-02). Not for athlete, rehab or running plans, and not when the day already has cardio in it.
function withCardio(items) {
  const g = S.profile?.goal, id = { lose: 'cardio20', recomp: 'cardio15', muscle: 'cardio10' }[g], p = activeProgram();
  if (!id || !LIB[id] || !items?.length || p?.athlete || /run|rehab/i.test(p?.id || '')) return items;
  const isCardio = id => { const x = LIB[id]; return !!x && (x.finisher || x.kind === 'run' || x.kind === 'cardio' || x.coach === 'timer' || x.coach === 'intervals' || /^(run|bike|walk$|hyrox|y(Walking|Jogging|Running|Bicycling|Elliptical|Recumbent|TrailRunning))/.test(id)); };
  if (items.some(it => isCardio(it[0]))) return items;
  return [...items, [id, 1, `${LIB[id].hold / 60} min`, 0]];
}
const todayItems = () => { const items = dayItems(); return items ? items.map(it => [it[0], `${it[1]}×${it[2]}`]) : TODAY_DEFAULT; };
// Hybrid members: Home follows the solved week (js/hybrid.js), so a rest day stays a rest day and a run day says run.
let hyDaysMemo = { key: null, days: null };
function hybridToday() {
  if (!S.hybrid || trainSec?.().kind !== 'hybrid') return null;
  let lim = null; try { lim = condNow(); } catch (e) { console.warn('hybrid limits', e); } const ban = !lim || !!runBan(lim); // audit M01: a "no running" limit (or one that cannot be read) takes the runs out here too
  const key = JSON.stringify([S.hybrid, HYB.rollStart(S.hybrid), HYB.weekNo(S.hybrid), ban]); // the rolling week from the start date (build 2, 23 Dec 2026)
  if (hyDaysMemo.key !== key) {
    let w = null; try { w = HYB.hybridWeek({ run: S.hybrid.run, side: S.hybrid.side, priority: S.hybrid.priority, week: HYB.weekNo(S.hybrid), prefs: S.hybrid.prefs, weekStart: HYB.rollStart(S.hybrid, Date.now()), S }); } catch { w = null; }
    hyDaysMemo = { key, days: w?.days ? (ban ? w.days.map(d => ({ ...d, items: d.items.filter(x => x.kind !== 'run') })) : w.days) : null };
  }
  const days = hyDaysMemo.days; if (!days) return null;
  const today = days.find(d => d.dow === HYB.toMon0(new Date().getDay())) || { items: [] };
  return { planDays: days.filter(d => d.items.length).map(d => HYB.toSun0(d.dow)), today };
}
const todayName = () => { if (hyGymOn()) return `Hybrid athlete: ${hyGym.name}`; const h = hybridToday(); if (h) return h.today.items.some(x => x.kind === 'run') ? 'Today\'s run' : h.today.items.length ? 'Today\'s session' : 'Rest day'; const p = activeProgram(), d = programDay(); return p && d ? `${p.name}: ${d.day.name}` : 'Your workout'; };
const ICONS = {
  hipThrust: '<path d="M6 20h9l8-5 8 3M23 15l3 11M6 28h14"/><circle cx="23" cy="13" r="3.5"/>',
  squat: '<circle cx="18" cy="6" r="3.5"/><path d="M18 10l2 10-8 4 2 10M20 20l6 6-2 8"/>',
  rdl: '<circle cx="15" cy="8" r="3.5"/><path d="M16 12l10 8M16 12l-2 12 2 10M14 24l8 10"/>',
  pushUp: '<circle cx="8" cy="18" r="3.5"/><path d="M12 20l24 4M14 21v8M34 24v6"/>',
  lunge: '<circle cx="20" cy="7" r="3.5"/><path d="M20 11v12M20 23l-8 4v7M20 23l8 6 1 5"/>',
  curl: '<circle cx="20" cy="7" r="3.5"/><path d="M20 11v16M20 27l-5 9M20 27l5 9M20 14l-6 8 4-10M20 14l6 8"/>',
  press: '<circle cx="20" cy="12" r="3.5"/><path d="M20 16v12M20 28l-5 8M20 28l5 8M20 18l-7-4V4M20 18l7-4V4M10 4h20"/>',
  band: '<path d="M8 30c4-10 20-10 24 0M14 30v-6M26 30v-6"/>',
};
const icon = (k, cls = '') => `<svg class="${cls}" viewBox="0 0 40 40" fill="none" stroke="url(#zoneStroke)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${ICONS[k] || ICONS.band}</svg>`;

function nudgeLine() {
  const since = store.daysSinceLast(S), wk = store.thisWeek(S), goal = S.profile.weeklyGoal || 4;
  const plan = S.plan || {}, planned = (plan.days || []).includes(new Date().getDay());
  const when = plan.time ? ` at ${plan.time}` : '', where = plan.place ? ` at ${plan.place}` : '';
  if (since === null) return plan.days?.length ? 'Your plan is set. First session today, and I\'ll be right here with you.' : 'Tap Training with QK and let\'s do your first session together. You can set your training days under You.';
  if (since === 0) return DONE_LINE; // 23 Dec 2026: no run of days in the coach line (js/return-rule.js); the data is kept
  if (planned) return `Today's a training day${when}${where}. You planned it, so let's keep that promise to yourself.`;
  if (since === 1) return wk >= goal ? 'Weekly goal hit. Enjoy the rest day.' /* 23 Dec 2026: was an uncited claim about muscle (audit section 5) */ : `${goal - wk} more session${goal - wk > 1 ? 's' : ''} this week gets you to your goal.`;
  return lapseLine(since); // one voice for a gap, with no day count (js/return-rule.js)
}

// Only sets the camera judged, with both counts (js/formscore.js): demo, imported or old sets without a clean count
// used to give "NaN%".
function formScoreOf(list) { return formScore(list); }

function setRing(id, frac) {
  const c = $(id), L = 2 * Math.PI * c.r.baseVal.value;
  c.style.strokeDasharray = L;
  if (!c.dataset.init) { c.style.strokeDashoffset = L; c.dataset.init = 1; }
  requestAnimationFrame(() => requestAnimationFrame(() => { c.style.strokeDashoffset = L * (1 - Math.max(0, Math.min(1, frac))); }));
}

// A month after a lab report: "got new blood work?" (QK, 2026-12-02). "Not yet" asks again in a week.
function renderBloodDue() {
  const box = $('#bloodDue'); if (!box) return;
  // Now one of the daily check-ins (js/care.js, kind 'labs'), so it never shows next to another one.
  const due = false;
  box.hidden = !due; if (!due) return;
  box.innerHTML = `<span class="eyebrow">Blood work</span><b>It's been a month since your last lab report.</b>
    <p class="small" style="margin:0">Had your blood work done again? Add the new report and QK shows what changed.</p>
    <div class="row" style="gap:8px"><button type="button" class="cta" data-blooddue="go">Upload new report</button><button type="button" class="ghost" data-blooddue="later">Not yet</button></div>`;
  box.onclick = e => { const b = e.target.closest('[data-blooddue]'); if (!b) return;
    if (b.dataset.blooddue === 'later') { (S.longevity ||= {}).bloodSnooze = Date.now() + 30 * 864e5; persist(); box.hidden = true; return toast('The app will ask again in a month.'); }
    tab('longevity'); setTimeout(() => document.querySelector('[data-lgbscan]')?.scrollIntoView({ block: 'center' }), 200); };
}
// One short question a day on Home (js/laterq.js): what sign-up no longer asks. Tapping an answer saves it and closes
// the card until tomorrow; "Not now" asks again another day, and after two of those it stops (it stays in Settings).
// Topics the person actually answered (not defaults filled in by a skipped sign-up): never asked again on Home.
const markAsked = k => { (S.profile.asked ||= {})[k] = Date.now(); };
function laterCtx() { return { healthOpen: HI.needsAsk(S), askSex: PERSON.askSex(S.profile), askAge: PERSON.askAge(S.profile), profile: S.profile, area: S.profile.area, hybrid: S.profile.goal === 'hybrid', athlete: S.athlete, postureDone: !!S.posture?.at, bloodsDone: !!(S.bloods?.results?.length || S.bloods?.panels?.length || S.labs?.length) }; }
function renderLaterQ() {
  const box = $('#laterQ'); if (!box) return;
  // One optional question a day across Home and "Did you train?", none on day one (js/askbudget.js). "Did you train?"
  // goes first when it is due, because its day passes; the Home question can wait.
  const q0 = laterq.next(laterCtx(), S.profile.laterQ), q = q0 && !PMA.trainAsk(S) && !PMA.finishAsk(S) && ASK.allowed(S, 'later:' + q0.id).ok ? q0 : null;
  box.hidden = !q; if (!q) { box.innerHTML = ''; return; }
  ASK.shown(S, 'later:' + q.id);
  const chip = (v, label, sub) => `<button type="button" data-lq="${esc(String(v))}"${sub ? ` aria-label="${esc(label)}: ${esc(sub)}"` : ''}><b>${esc(label)}</b></button>`;
  const scale = () => `<div class="ob-scale" role="group" aria-label="${esc(q.title)}">${Array.from({ length: 10 }, (_, i) => `<button type="button" data-lq="${i + 1}">${i + 1}</button>`).join('')}</div>`;
  const picks = {
    level: () => athletes.LEVELS.map(l => chip(l.id, l.name, l.sub)),
    activity: () => [...journey.STEP_BANDS.map(b => chip(b.id, b.sub.split(' · ')[0], b.label)), chip(journey.NOT_SURE_BAND + ':ns', 'Not sure')],
    diet: () => [['balanced', 'Balanced'], ['protein', 'More protein'], ['lowcarb', 'Lower carb'], ['lowfat', 'Lower fat']].map(([k, l]) => chip(k, l)),
    style: () => [['strength', 'Strength'], ['pilates', 'Pilates'], ['both', 'Both']].map(([k, l]) => chip(k, l)),
    sport: () => [chip('none', 'No'), ...sportplay.playSports().map(sp => chip(sp.id, `${sp.icon} ${sp.name}`))],
    sex: () => [chip('woman', 'Woman'), chip('man', 'Man'), chip('other', 'Other or prefer not to say')], // 23 Dec 2026: asked once when never answered (js/person.js)
  };
  const body = q.action ? `<button class="cta" type="button" data-lq="go">${q.id === 'posture' ? 'Check how I stand' : q.id === 'health' ? 'Answer now' : q.id === 'age' ? 'Add my age' : 'Add my results'}</button>`
    : picks[q.id] ? `<div class="ob-pick" role="group" aria-label="${esc(q.title)}">${picks[q.id]().join('')}</div>` : scale();
  box.innerHTML = `<div class="later-row"><span class="eyebrow">One quick question</span><button type="button" class="linkbtn" data-lq="skip">Not now</button></div><b>${esc(q.title)}</b><span class="muted small">${esc(q.why)}</span>${body}`;
  box.onclick = e => {
    const b = e.target.closest('[data-lq]'); if (!b) return; const v = b.dataset.lq, skip = v === 'skip';
    // A sport was picked: ask how often in the same card, then close it.
    if (b.dataset.lqweek) { S.profile.playsSport = sportplay.cleanPlay({ ...S.profile.playsSport, perWeek: +b.dataset.lqweek }); S.profile.laterQ = laterq.answered(S.profile.laterQ, 'sport'); persist(); toast('Saved. Thank you.'); return renderToday(); }
    if (!skip) {
      if (q.id === 'level' && S.athlete) S.athlete.level = v;
      else if (q.id === 'activity') { S.profile.stepsBand = v.split(':')[0]; markAsked('activity'); }
      else if (q.id === 'diet') { S.profile.dietStyle = v; markAsked('diet'); }
      else if (q.id === 'style') S.profile.trainStyle = v;
      else if (q.id === 'sex') { S.profile.gender = v; S.profile.sexGiven = v !== 'other'; if (v !== 'other') { S.profile.sex = v === 'woman' ? 'female' : 'male'; if ($('#pSex')) $('#pSex').value = S.profile.sex; } }
      else if (q.id === 'sleep' || q.id === 'stress') { const n = +v; S.profile[q.id + 'Score'] = n; (S.mindLog ||= []).push({ at: Date.now(), sleep: q.id === 'sleep' ? n : null, stress: q.id === 'stress' ? n : null }); }
      else if (q.id === 'sport' && v !== 'none') {
        S.profile.playsSport = sportplay.cleanPlay({ sport: v, perWeek: 2 }); setAlso(goalsMod.clean([...(S.profile.also || []), 'sport'], S.profile.goal)); persist();
        box.innerHTML = `<span class="eyebrow">One quick question</span><b>How many times a week?</b><div class="ob-scale" role="group" aria-label="Times a week">${sportplay.PER_WEEK.map(n => `<button type="button" data-lq="w" data-lqweek="${n}">${n === 4 ? '4+' : n}</button>`).join('')}</div>`; return;
      }
    }
    if (skip && q.id === 'health') HI.skip(S, Date.now()); // "Not now" is not "none": asked once more at most (js/health-intake.js)
    S.profile.laterQ = laterq.answered(S.profile.laterQ, q.id, { skip }); persist();
    if (!skip && q.id === 'health') return HIU.openCard({ edit: true });
    if (!skip && q.id === 'age') { tab('progress'); const el = $('#pAge'); for (let d = el?.closest('details'); d; d = d.parentElement?.closest('details')) d.open = true; setTimeout(() => { el?.scrollIntoView({ block: 'center' }); el?.focus(); }, 80); return; }
    if (!skip && q.id === 'posture') return tab('scan');
    if (!skip && q.id === 'bloods') { tab('longevity'); let tries = 0; const go = () => { const t = document.querySelector('#lgBio [data-bio=bloods]'); if (t) { t.click(); setTimeout(() => { if (!$('#bdAdd')?.offsetParent) document.querySelector('[data-bdup]')?.click(); }, 400); } else if (tries++ < 20) setTimeout(go, 150); }; go(); return; } // straight to the Bloods page, add form open
    if (!skip) toast('Saved. Thank you.');
    renderToday();
  };
}

/* ---------- Home's score card: ring, today's wins, standings (brief §2–§3, 15 Dec 2026) ---------- */
// Drawn from the phone's own records first (no network). Each part is computed on its own so one failing module
// never takes the card, the wins or the Today action with it.
let hsWinsOpen = false;
function renderHomeScore() {
  const el = $('#scoreCard'); if (!el) return;
  el.hidden = false;
  const safe = (name, f, d) => { try { return f(); } catch (e) { console.warn('score card ' + name, e); return d; } };
  const scores = safe('scores', () => allScores(S), {});
  safe('freeze', () => { if (freezeTarget(S)) store.save(S); }); // this week's planned days, frozen on first sight (brief §5.3)
  const week = safe('week', () => weekScore(S, null, Date.now(), { readiness: readyLevelNow() }), null);
  // Today's context, never a step left over from another render or another day (owner's brief §4, 17 Dec 2026).
  if (!homeCtx || !HCX.fresh(homeCtx.step, HCX.dayIn(Date.now(), homeCtx.tz))) safe('context', () => buildHomeCtx(readyLevelNow()));
  const mode = HCX.walkMode(homeCtx), rest = mode.rest;
  const tzNow = safe('tz', () => Intl.DateTimeFormat().resolvedOptions().timeZone, undefined);
  safe('acts tz', () => { if (ACTS.ingest(S, { tz: tzNow })) store.save(S); });
  // Today's wins are facts. On a recovery or hold day, or in rehab, a walk win keeps its facts and drops the "N more to
  // reach your goal" push (the same rule as the walk line below; tests/home-context.cjs).
  const wins = safe('wins', () => {
    const w = dayWins(S, { uid: S.ownerUid || 'local', exName: k => LIB[k]?.name || k });
    if (!mode.recovery && !mode.restricted) return w;
    const hw = ACTS.habitWeek(S, ACTS.habitOf(S), ACTS.mondayOfNow(tzNow), { uid: S.ownerUid || 'local', tz: tzNow }), facts = ACTS.walkLine(hw, { recovery: true, restricted: true });
    return facts ? w.map(x => /^walk\.[a-z-]+\.(more|one-more)$/.test(x.key || '') ? { ...x, title: facts.text, key: facts.key } : x) : w;
  }, []);
  // What happens next, after a win (audit brief Phase 4, 18 Dec 2026): one line from the plan and this week's records.
  const next = wins.length ? safe('next', () => {
    const now = Date.now(), t = OPP.todayKey(now), mon = OPP.keyAdd(t, -((OPP.weekdayOf(t) + 6) % 7)), wk = OPP.range(S, mon, OPP.keyAdd(mon, 6), now).filter(x => !['void', 'rest', 'held'].includes(x.status));
    const nx = OPP.range(S, OPP.keyAdd(t, 1), OPP.keyAdd(t, 14), now).find(x => x.status === 'planned');
    return HCX.nextAfterWin({ ctx: homeCtx, returnedAfterDays: returnGap(S, { now, tz: tzNow }), nextKey: nx?.key || null,
      week: { planned: wk.length, completed: wk.filter(x => x.status === 'completed').length, remaining: wk.filter(x => x.status === 'planned').length } });
  }, '') : '';
  const line = safe('wins line', () => winsLine(wins, { rest, suggestion: rest ? '' : 'Your next step is below.', next }), { count: 0, line: '', top: [] });
  // This week's walks, from canonical walk records (js/acts.js): one walk counted once whichever device saw it. On a
  // recovery or safety-hold day, or while a rehab plan is active, the sentence keeps the facts and never pushes a walk.
  const walk = safe('walk', () => {
    const uid = S.ownerUid || 'local', hb = ACTS.habitOf(S), hw = ACTS.habitWeek(S, hb, ACTS.mondayOfNow(tzNow), { uid, tz: tzNow });
    const { recovery, restricted } = mode;
    const wl = ACTS.walkLine(hw, { recovery, restricted, canPlan: LNX.isNative() });
    if (wl) wl.why = `${hw.walks.length} walk${hw.walks.length === 1 ? '' : 's'} recorded this week (${[...new Set(hw.walks.flatMap(x => x.devices))].join(', ')}).${hb?.after === 'Dinner' ? ` "After dinner" is used only when a dinner was logged up to ${ACTS.AFTER_MEAL_MIN / 60} hours before the walk.` : ''}`;
    return wl;
  }, null);
  // 19 Dec 2026 (QK final brief §4): uid lets a rank saved under another account be refused (js/boardstate.js usable);
  // online separates "offline" from "not available yet" on My standing.
  const sum = safe('summary', () => homeSummary({ S, scores, week, winsLine: line, walk, connected: !!(cloud && S.cloud?.coach), uid: cloud?.uid || null, online: navigator.onLine !== false }), null);
  if (!sum) { el.innerHTML = '<h2 class="eyebrow hs-title" id="hsTitle">Your scores</h2><p class="small muted" style="margin:0">Your scores will be back in a moment.</p>'; return; }
  // A note today that sounded unsafe (js/urgent-note.js): no celebration on Home today; help comes first (M1, 18 Dec 2026).
  const cheer = S.prefs?.celebrations === false || safe('urgent', () => urgentToday(S), null) ? null : safe('cheer', () => toCelebrate(wins, S.winsSeen || []), null);
  // 17 Dec 2026 (owner's brief §5B): a win is remembered as celebrated, and counted, only once it has been on screen
  // (app in front, Home showing, js/usage.js presenceGate). Before, any render marked it: a background render, opening
  // Progress (which renders Home's card) or the day-change refresh used up the celebration unseen. Renders also no longer
  // count Home visits or home_open; a visit is counted when Home is presented (homeShown below).
  const cheerKey = cheer ? `${dayKey(Date.now())}:${cheer.id}` : null;
  if (cheer) hsGates().cheer.offer(cheerKey, () => { S.winsSeen = rememberWins(S.winsSeen, [cheer.id], cheer.members || []); safe('count', () => trackUse(S, 'win_celebrated')); store.save(S); });
  else hsGates().cheer.drop(); // celebrations off, nothing new, or a new day: an unseen win is never marked later
  renderScoreCard(el, S, sum, {
    standEl: $('#homeStanding'), winsEl: $('#homeWins'),
    scores, week, winsOpen: hsWinsOpen, cheer: cheer?.id, onWins: v => { hsWinsOpen = v; if (v) { safe('count', () => trackUse(S, 'wins_open')); setTimeout(askFb, 0); } }, // after the card re-renders
    onBoard: range => { setBoardRange(range); cameFrom = 'today'; tab('board'); },
    history: () => winsHistoryHTML(S, { uid: S.ownerUid || 'local', tz: tzNow, exName: k => LIB[k]?.name || k }),
    onHistory: e => handleWinsEvent(e, { S: () => S, persist, rerender: renderHomeScore, toast, tz: tzNow, uid: S.ownerUid || 'local' }),
    onAction: id => { if (id === 'plan-walk') planNextWalk(); },
    onToggle: open => { (S.prefs ||= {}).scoreOpen = open; if (open) safe('count', () => trackUse(S, 'score_open')); persist(); renderHomeScore(); },
    onPref: (k, v) => { if (k === 'shareUsage') setSharing(S, v, Date.now(), { uid: cloud?.uid || null }); else (S.prefs ||= {})[k] = v; persist(); renderHomeScore(); },
  });
  // "Was this useful?" only after a real win today and once the member has opened their wins (a meaningful moment,
  // not on the collapsed card, which must stay short), at most once every 14 days (brief §8).
  askFb();
  function askFb() { const box = $('#homeWins') || el; if (line.count > 0 && hsWinsOpen && !box.querySelector('.fb-ask')) safe('feedback', () => mountFeedback(box, S, 'home_wins', { save: persist, question: 'Were today\'s wins useful to see?' })); }
}
// Presentation gates (js/usage.js presenceGate): Home is "shown" when its screen is on and sign-up is not covering it.
// Built on first use (a function declaration, so a render during start-up never meets an uninitialised binding).
function hsGates() {
  if (!hsGates.v) { const env = { visible: () => !document.hidden, shown: () => !!$('#today')?.classList.contains('on') && $('#welcome')?.hidden !== false, later: (fn, ms) => setTimeout(fn, ms), cancel: h => clearTimeout(h) }; hsGates.v = { cheer: presenceGate(env), visit: presenceGate(env), seq: 0 }; }
  return hsGates.v;
}
/** Home came into view (tab switch, app back in front, start-up): one visit, counted once presented. */
function homeShown() { const g = hsGates(); g.visit.offer(`visit:${++g.seq}`, () => { try { homeVisit(S); store.save(S); } catch (e) { console.warn('count', e); } }); g.cheer.nudge(); }
function hsGatesCheck() { const g = hsGates(); g.visit.nudge(); g.cheer.nudge(); }
/* Shared anatomy viewer (Connected coaching brief §6, 17 Dec 2026): opened from inside Daily Gym and the rehab plan, behind
   the anatomyViewer switch. Loaded with import() on first open so start-up is unchanged. Reference anatomy only. */
const ANAT_GROUPS = ['Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps', 'Forearms', 'Quads', 'Hamstrings', 'Glutes', 'Calves', 'Core']; // js/muscles3d.js MUSCLE_GROUPS keys
const ANAT_AREAS = new Set(['Knee', 'Hip', 'Pelvis', 'Thigh', 'Ankle & foot', 'Shin', 'Shoulder', 'Elbow', 'Wrist & hand', 'Lower back', 'Upper back', 'Neck']); // js/anatomy-viewer.js AREA_JOINT keys
const areaJointOf = area => (ANAT_AREAS.has(area) ? area : null);
function anatBtn(k, it) {
  if (!moveFlag('anatomyViewer') || !(it.muscles || []).some(g => ANAT_GROUPS.includes(g))) return '';
  return `<button type="button" class="linkbtn wl-anat" data-anat="${esc(k)}">Explore the muscles in 3D</button>`;
}
async function openAnat(ctx) {
  try {
    const [{ openAnatomy }, AV] = await Promise.all([import('./anatomy-viewer-ui.js'), import('./anatomy-viewer.js')]);
    if (ctx.feature === 'rehab') ctx = { ...ctx, joint: AV.areaJoint(ctx.joint) };
    openAnatomy(ctx, { S, lib: LIB, onGut: () => openGut(), onPlan: addPlanLike, large: readProtoFlags().viewerLarge === true });
  } catch { toast('The anatomy viewer could not open. Check your connection and try again.'); }
}
/* Gut guide (18 Dec 2026): plants this week, fermented foods, build a plate; from Longevity's Gut health row. */
async function openGut() {
  try {
    const { openGutGuide } = await import('./gutguide-ui.js');
    openGutGuide({ S, save: () => persist(), onPlan: addPlanLike, on3d: organ => openAnat({ feature: 'gut', organ }), onClose: () => { if ($('#longevity.on')) import('./longevity-ui.js').then(m => m.renderLongevity()).catch(() => {}); } });
  } catch { toast('The gut guide could not open. Check your connection and try again.'); }
}
document.addEventListener('click', e => { if (e.target.closest('[data-gut="open"]')) openGut(); });
// "Plan my next walk": one local reminder, only when the person taps it (no new push by default), at the time they
// usually walk after dinner (median of their recent walks), or 8:30 p.m. [J] without history.
async function planNextWalk() {
  const at = ACTS.nextWalkAt(S, Date.now());
  if (!(await LNX.askPermission())) return toast('Reminders are off for Shred. You can turn them on in Settings.');
  const ok = await LNX.syncChannel('habit', [{ key: 'walk:' + at, at, title: 'Your walk', body: 'A short walk after dinner, as planned.', url: './?tab=today' }], { force: true });
  toast(ok ? `Reminder set for ${new Date(at).toLocaleString('en-GB', { weekday: 'long', hour: 'numeric', minute: '2-digit' })}.` : 'Couldn\'t set the reminder just now.');
}

// Refresh on coming back to the app and when the local day changes (yesterday's wins must not linger as "today").
let hsDay = dayKey(Date.now());
const hsRefresh = () => { if (!$('#today')?.classList.contains('on')) return; const d = dayKey(Date.now()); if (d !== hsDay) { hsDay = d; try { renderToday(); } catch {} } else try { renderHomeScore(); } catch {} };
document.addEventListener('visibilitychange', () => { if (!document.hidden) { hsRefresh(); if ($('#today')?.classList.contains('on')) homeShown(); } else hsGatesCheck(); });
setTimeout(() => { if ($('#today')?.classList.contains('on')) homeShown(); }, 0); // start-up on Home
setInterval(() => { if (dayKey(Date.now()) !== hsDay) hsRefresh(); }, 60e3);

function renderToday() {
  // One current context before anything on Home is drawn (owner's brief §4): never yesterday's step, never none.
  try { buildHomeCtx(readyLevelNow()); } catch (e) { console.warn('home context', e); }
  try { paintAlerts($('#baToday'), S, { where: 'today' }); } catch (e) { console.warn('blood alerts', e); }
  try { QSUI.render(); } catch (e) { console.warn('quick start', e); }
  try { renderObFinish(); } catch (e) { console.warn('finish set-up', e); }
  try { meInitial(); } catch {}
  try { applyPhotoGate(); } catch {} // Snap meal: adults only (js/aigate.js); re-checked so an 18th birthday unlocks it
  try { renderBloodDue(); } catch (e) { console.warn('blood due', e); }
  try { renderPostureCard(); } catch (e) { console.warn('posture card', e); }
  try { renderLaterQ(); } catch (e) { console.warn('later question', e); }
  try { renderLearnOffer(); } catch (e) { console.warn('learn offer', e); }
  renderHomeScore(); // always shown (brief §2, 15 Dec 2026): the old rule hid it until sessions, food, check-ins or calm existed
  try { renderChatCard(); } catch {} // the Muhammad button's dot: a reply, or something he wants to say
  try { renderPrayerLine(); } catch {}
  try { renderFaithCard(); } catch (e) { console.warn('faith card', e); }
  try { renderRamadanMind(); renderRamadanHome(); } catch (e) { console.warn('ramadan cards', e); }
  try { renderLifeCards(); } catch (e) { console.warn('life cards', e); }
  try { wlUI.update(); } catch (e) { console.warn('weak links', e); }
  try { bpUI.update(); } catch (e) { console.warn('bloods plan', e); }
  try { dayBrainUI.update(); } catch (e) { console.warn('day brain', e); }
  try { renderHomeFood(); } catch (e) { console.warn('home food', e); }
  try { renderTodayCard(); } catch (e) { console.warn('today card', e); } // after the food line and weigh-in are drawn
  drawHomeCycle().catch(() => {});
  try { renderWalkCard(); } catch (e) { console.warn('walk card', e); }
  try { const w = mindMod.worryState(S.worry), el = $('#worryDue'); if (el) { el.hidden = w.phase !== 'due'; if (w.phase === 'due') el.innerHTML = `<span><span class="eyebrow">Worry time</span><b style="display:block">${w.open} parked ${w.open === 1 ? 'worry' : 'worries'} to look at now</b><span class="muted small">15 minutes, then it's done for today.</span></span>`; } } catch {}
  try { renderMoodHome(); } catch (e) { console.warn('mood home', e); }
  renderMemory();
  if (typeof renderRehabToday === 'function' && S.rehab) renderRehabToday();
  if (S.readiness) renderReady(); else renderNext(null);
  const now = new Date();
  $('#dateLine').textContent = now.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
  try { renderHomeCal(); } catch (e) { console.warn('home calendar', e); }
  const part = now.getHours() < 12 ? 'Morning' : now.getHours() < 18 ? 'Afternoon' : 'Evening';
  $('#hello').textContent = `${part}${S.profile.name ? ', ' + S.profile.name : ''}.`;
  $('#nudge').textContent = nudgeLine();

  const goal = S.profile.weeklyGoal || 4, wk = store.thisWeek(S), st = store.streak(S);
  const weekStart = new Date(); weekStart.setHours(0, 0, 0, 0); weekStart.setDate(weekStart.getDate() - ((weekStart.getDay() + 6) % 7));
  const weekSessions = S.sessions.filter(s => s.at >= weekStart.getTime());
  const fs = formScoreOf(weekSessions.length ? weekSessions : S.sessions.slice(-5));
  setRing('#ring1', wk / goal); setRing('#ring2', (fs ?? 0) / 100); setRing('#ring3', Math.min(st, 14) / 14);
  $('#lgSessions').textContent = `${wk}/${goal}`;
  $('#lgForm').textContent = fs == null ? '–' : fs + '%';
  // 20 Dec 2026 (QK decision E): say how many reps the figure rests on, and why it is hidden when the camera saw too little.
  const fcov = formCoverage(weekSessions.length ? weekSessions : S.sessions.slice(-5));
  $('#lgFormL').textContent = !fcov.counted ? 'form score after your first set' : fs == null ? `${assessedLine(fcov.assessed, fcov.counted)}: too few to score` : `form score · ${assessedLine(fcov.assessed, fcov.counted)}`;
  $('#lgStreak').textContent = `${st} day${st === 1 ? '' : 's'}`;
  $('#weekTitle').textContent = wk >= goal ? 'Goal hit' : wk ? 'On track' : 'Let\'s start';
  $('#ringsSvg').setAttribute('aria-label', `Sessions ${wk} of ${goal}, form score ${fs ?? 'not yet measured'}, plan kept ${st} days`);

  const p = S.plan || {};
  $('#sessionMeta').textContent = [p.time, p.place].filter(Boolean).join(' · ');
  rollMonth(); autoDays();
  const plan = planToday(), tgt = Object.fromEntries(plan.map(r => [r.id, r]));
  // Superset labels (A1, A2…) in the workout list too, including pairs made by "Short on time?" (ledger 09).
  const tdItems = dayItems() || [], tdLab = Object.fromEntries(SS.labels(tdItems).map((l, i) => [tdItems[i][0], l]));
  $('#todayList').innerHTML = todayItems().map(([k, sets]) => `<button type="button" class="ex-row" data-train="${k}" style="width:100%;background:none;border-left:0;border-right:0;border-bottom:0;text-align:left;cursor:pointer;padding-inline:0"><span class="pic">${icon(iconKey(k))}</span>
    <div><b>${tdLab[k] ? `<span class="ss">${tdLab[k]}</span> ` : ''}${esc(LIB[k].name)}</b>${LIB[k].pattern ? '<span class="tag">The app checks your form</span>' : '<span class="tag" style="color:var(--z3)">The app coaches your tempo</span>'}</div>
    <span class="sets">${tgt[k]?.rx ? esc(tgt[k].line) : sets}</span></button>`).join('');
  renderPlan(plan); renderRecover();

  // Focus: the most frequent fault, and how often it's been clean recently.
  const tally = {};
  S.sessions.forEach(s => Object.entries(s.faults || {}).forEach(([id, n]) => { tally[id] = (tally[id] || 0) + n; }));
  const top = Object.entries(tally).sort((a, b) => b[1] - a[1])[0];
  $('#focusCard').hidden = !top;
  if (top) {
    const rule = Object.values(EXERCISES).flatMap(allRules).find(r => r.id === top[0]);
    const recent = S.sessions.filter(s => s.faults && exFor(s.ex) && allRules(exFor(s.ex)).some(r => r.id === top[0])).slice(-6);
    const clean = recent.filter(s => !s.faults[top[0]]).length;
    $('#focusTitle').textContent = rule?.cue || top[0];
    $('#focusNum').textContent = `${clean}/${recent.length} sets clean`;
    $('#focusBar').style.width = (recent.length ? clean / recent.length * 100 : 0) + '%';
    $('#focusWhy').textContent = rule?.why || '';
  }

  const items = [
    // 22 Dec 2026 (reliability.md, tests/text-scan.cjs): a set saved without its name (an older record) showed "undefined: 8 reps".
    ...S.sessions.map(s => { const nm = esc(s.name || LIB[s.ex]?.name || 'Exercise'); return { at: s.at, icon: 'good', t: s.manual ? `${nm}: ${s.kg ? prog.fmtW(s.kg, unit()) + ' × ' : ''}${s.reps} reps, ${feelWord(s.rir) || 'logged'}` : `${nm}: ${repsLine(s)}` }; }),
    ...S.checkins.map(c => ({ at: c.at, icon: 'good', t: 'Trained (logged without camera)' })),
    ...S.scans.map(c => ({ at: c.at, icon: 'z1', t: c.bf ? `Body fat ${c.bf.toFixed(1)}%` : 'Posture scan' })),
    ...S.gaits.map(g => ({ at: g.at, icon: 'z1', t: `Gait check: ${Math.round(g.cadence)} steps/min` })),
  ].sort((a, b) => b.at - a.at).slice(0, 5);
  $('#recent').innerHTML = items.length ? items.map(i => `<div class="row"><span class="badge"><svg viewBox="0 0 24 24" fill="none" stroke="var(--${i.icon})" stroke-width="2.4" stroke-linecap="round"><path d="${i.icon === 'good' ? 'M5 12l5 5 9-10' : 'M4 18 10 12l4 4 6-8'}"/></svg></span><div>${i.t}</div><time>${new Date(i.at).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric' })}</time></div>`).join('') : '<p class="empty">Your sessions, scans and wins will show up here.</p>';
}

$('#listenBtn').onclick = () => say($('#nudge').textContent, { id: 'nudge_' + Date.now(), priority: 'high' });
$('#checkinBtn').onclick = () => {
  if (REL.sameTap('checkin')) return; // 22 Dec 2026 (reliability.md): a double tap logged two check-ins
  S.checkins.push({ at: Date.now() }); persist(); renderToday();
  const st = store.streak(S);
  say(`Logged. That's ${st} day${st > 1 ? 's' : ''} on plan. Keep showing up.`, { priority: 'high' }); // a live number: no fixed recording (review 04F)
  toast('Session logged');
};

/* Implementation intentions (Gollwitzer & Sheeran 2006). */
function bindPlan() {
  S.plan ||= { days: [], time: '', place: '' };
  const names = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], order = [1, 2, 3, 4, 5, 6, 0];
  const draw = () => {
    $('#planDays').innerHTML = order.map(d => `<button type="button" class="day ${S.plan.days.includes(d) ? 'on' : ''}" data-day="${d}" aria-pressed="${S.plan.days.includes(d)}">${names[d]}</button>`).join('');
    const ds = order.filter(d => S.plan.days.includes(d)).map(d => names[d]);
    $('#planLine').textContent = ds.length ? `"On ${ds.join(', ')}${S.plan.time ? ' at ' + S.plan.time : ''}, I train${S.plan.place ? ' at ' + S.plan.place : ''}."` : '';
  };
  $('#planDays').onclick = e => {
    const b = e.target.closest('[data-day]'); if (!b) return;
    const d = +b.dataset.day, i = S.plan.days.indexOf(d);
    i >= 0 ? S.plan.days.splice(i, 1) : S.plan.days.push(d);
    if (S.plan.days.length) S.profile.weeklyGoal = S.plan.days.length;
    if (S.program && S.plan.days.length >= freq.MIN_DAYS && S.plan.days.length <= freq.MAX_DAYS) setDays(S.plan.days.length, 'plan');
    persist(); draw(); renderToday(); renderPrograms();
  };
  $('#planAt').value = S.plan.time; $('#planPlace').value = S.plan.place;
  $('#planAt').onchange = e => { S.plan.time = e.target.value; persist(); draw(); renderToday(); };
  $('#planPlace').onchange = e => { S.plan.place = e.target.value.trim(); persist(); draw(); renderToday(); };
  draw();
}

function bindProfile() {
  const p = S.profile;
  $('#pName').value = p.name || ''; $('#pSex').value = PERSON.sexOf(p) || (p.sexGiven === false ? '' : p.sex || 'male'); $('#pHeight').value = p.heightCm || '';
  $('#pName').onchange = e => { p.name = e.target.value.trim(); persist(); renderToday(); };
  // Their own name for the assistant (Muhammad by default): Jason, Ali, Sarah, Zara, Alicia…
  $('#pBotName').value = S.prefs?.botName || '';
  $('#pChatStyle').value = S.prefs?.chatStyle || 'match';
  $('#pChatStyle').onchange = e => { (S.prefs ||= {}).chatStyle = e.target.value; persist(); };
  $('#pBotName').onchange = e => { const v = e.target.value.trim().replace(/[<>]/g, '').slice(0, 20); (S.prefs ||= {}).botName = v || undefined; persist(); renderChatCard(); };
  $('#pSex').onchange = e => { const v = e.target.value; p.sexGiven = !!v; p.sex = v || 'male'; if (!v && (p.gender === 'woman' || p.gender === 'man')) p.gender = 'other'; persist(); }; // sexGiven: chosen by the person, not the blank profile's default (js/person.js)
  $('#pHeight').onchange = e => { p.heightCm = +e.target.value; persist(); };
  $('#pUnit').value = p.unit || 'kg';
  $('#pUnit').onchange = e => { p.unit = e.target.value; persist(); unitLabels(); };
  setTimeout(unitLabels);
  $('#coachPhoto').onchange = async e => { const f = e.target.files[0]; if (!f) return; S.coachPhoto = await downscale(f, 320); persist(); mountOrbs(); toast('Coach photo updated'); };
  const fill = () => {
    const vs = speechSynthesis.getVoices().filter(v => v.lang.startsWith('en'));
    let saved = null; try { saved = localStorage.getItem('qk_voice'); } catch {}
    $('#voiceSel').innerHTML = '<option value="">Automatic</option>' + vs.map(v => `<option ${v.name === saved ? 'selected' : ''}>${esc(v.name)}</option>`).join('');
  };
  if ('speechSynthesis' in window) { fill(); speechSynthesis.onvoiceschanged = fill; }
  $('#voiceSel').onchange = e => { try { localStorage.setItem('qk_voice', e.target.value); } catch {} };
  $('#testVoice').onclick = () => say('Right, let\'s go. Feet planted, brace your core, and give me ten good reps.', { id: 'test_' + Date.now(), priority: 'high' });
}

function downscale(file, max) {
  return new Promise(res => {
    const img = new Image();
    img.onload = () => { const s = Math.min(1, max / Math.max(img.width, img.height)); const c = document.createElement('canvas'); c.width = img.width * s; c.height = img.height * s; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', .82)); };
    img.src = URL.createObjectURL(file);
  });
}

let muted = false;
try { muted = localStorage.getItem('qk_muted') === '1'; } catch {}
const applyMute = () => {
  // 18 Dec 2026 (UX audit, header): one fixed name and its state in aria-pressed, so a screen reader says "Mute coach
  // voice, toggle button, pressed" when the voice is off. The name used to flip to "Unmute", which hid the state.
  setMuted(muted); $('#spk').style.opacity = muted ? .35 : 1; $('#muteBtn').setAttribute('aria-pressed', String(muted));
  const lv = $('#liveVoice'); if (lv) { lv.setAttribute('aria-pressed', String(muted)); lv.querySelector('span').textContent = muted ? 'Voice off' : 'Voice'; lv.setAttribute('aria-label', muted ? 'Coach voice off. Tap to turn it on.' : 'Coach voice on. Tap to turn it off (play your music).'); }
};
$('#liveVoice').onclick = () => $('#muteBtn').click(); // the same switch, on the camera screen
// Pro view on/off, remembered.
// On by default (QK, 2026-11-30: "should have all these things automatically"); the button only turns it off.
const proOn = () => S.prefs?.proView !== false;
const applyPro = () => { const b = $('#livePro'); if (b) b.setAttribute('aria-pressed', String(proOn())); };
$('#livePro').onclick = () => { (S.prefs ||= {}).proView = !proOn(); persist(); pro.reset(); applyPro(); toast(proOn() ? 'Pro view: live angles, paths, 3D and bar speed' : 'Pro view off'); };
setTimeout(applyPro);
$('#muteBtn').onclick = () => { muted = !muted; try { localStorage.setItem('qk_muted', muted ? '1' : '0'); } catch {} applyMute(); toast(muted ? 'Voice off. Play your music: QK still counts and shows corrections on screen.' : 'Coach voice on'); };

/* ---------- Train picker + setup ---------- */
const WATCH = { squat: 'Depth, chest, knees', hipThrust: 'Foot position, lockout, back arch', pushUp: 'Depth, body line', rdl: 'Hinge, lockout, bar path', lunge: 'Depth, torso', curl: 'Elbow swing, range', press: 'Lockout, evenness',
  row: 'Full pull, full reach', vPull: 'Full range, even pull', bench: 'Depth, lockout', dip: 'Safe depth, lockout', fly: 'Elbow shape', triExt: 'Lockout', raise: 'Height, no swinging',
  calf: 'Full height, pause', torsoCurl: 'Full crunch', legRaise: 'Leg height', kneeExt: 'Full squeeze', kneeFlex: 'Full curl, full stretch', plank: 'Hip height, time held' };
const PATTERN_ICON = { bench: 'pushUp', dip: 'press', fly: 'press', row: 'rdl', vPull: 'press', triExt: 'curl', raise: 'press', calf: 'lunge', torsoCurl: 'pushUp', legRaise: 'pushUp', kneeExt: 'squat', kneeFlex: 'lunge', plank: 'pushUp' };
const iconKey = id => { const p = LIB[id]?.pattern; return p ? (ICONS[p] ? p : PATTERN_ICON[p]) : 'band'; };
// How QK coaches an exercise the camera can't judge. Each mode has a label for the card, a setup title
// and a line saying what QK will do.
const mmss = sec => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
const coachOf = x => x.coach && x.coach !== 'camera' ? x.coach : x.hold ? 'hold' : 'tempo';
const COACH = {
  tempo: { pill: 'Tempo coach', title: 'QK coaches your tempo', how: () => 'QK calls out a controlled tempo: three seconds down, a pause, then up.' },
  hold: { pill: 'Hold timer', title: 'QK times your hold', how: x => `QK times a ${x.hold}-second hold and counts you down.` },
  explosive: { pill: 'Rep pacer', title: 'QK paces your reps', how: x => `${x.reps || 6} reps. QK says "Set" and "Go" for each one, with ${x.gap || 5} seconds to reset in between.` },
  mobility: { pill: 'Rep pacer', title: 'QK paces your reps', how: x => `${x.reps || 10} slow reps. QK counts them with you.` },
  timer: { pill: 'Timer', title: 'QK times your session', how: x => `${x.mins || 20} minutes. QK tells you the time left as you go.` },
  intervals: { pill: 'Intervals', title: 'QK runs your intervals', how: x => `${x.rounds} rounds of ${mmss(x.work)} work and ${mmss(x.rest)} rest. QK calls "Go" and "Rest" for you.` },
  stopwatch: { pill: 'Stopwatch', title: 'QK times you', how: () => 'Tap End when you finish. QK saves your time so you can see your progress.' },
};
COACH.tempo.note = COACH.hold.note = 'A camera can\'t judge this movement reliably, so there\'s no form score. QK still coaches every rep with you.';

let muscleFilter = 'All', searchQ = '', libOpen = false;
function renderTrain() {
  renderPrograms(); renderClasses(); renderHome(); renderRecover(); renderAthleteBtn();
  $('#muscleChips').innerHTML = ['All', ...Object.keys(KINDS), ...MUSCLES, 'Rehab'].map(m => `<button type="button" class="mchip ${m === muscleFilter ? 'on' : ''}" data-muscle="${m}" aria-pressed="${m === muscleFilter}">${m}</button>`).join('');
  const q = searchQ.trim().toLowerCase();
  // Physio exercises live under their own Rehab filter so they don't clutter the gym library.
  const kind = KINDS[muscleFilter];
  const list = LIBRARY.filter(x => (muscleFilter === 'Rehab' ? x.rehab : !x.rehab && (muscleFilter === 'All' || (kind ? x.kind === kind : x.muscles.includes(muscleFilter)))) && (!q || `${x.name} ${x.muscles.join(' ')} ${x.equipment}`.toLowerCase().includes(q)));
  const cam = list.filter(x => x.pattern).length;
  $('#exSearch').placeholder = `Search ${LIBRARY.filter(x => !x.rehab).length} exercises, e.g. row, box jump, sled`;
  $('#exCount').textContent = `${list.length} exercise${list.length === 1 ? '' : 's'} · ${cam} with camera form check`;
  const show = libOpen || !!q; $('#exGrid').hidden = $('#exCount').hidden = !show; $('#exOpen').hidden = show;
  if (!show) return;
  $('#exGrid').innerHTML = list.map(x => x.id === 'hipThrust' && muscleFilter === 'All' && !q
    ? `<button type="button" class="ex-card feature" data-train="${x.id}"><div><span class="eyebrow" style="color:var(--z1)">Live form check</span><h2 class="display h2" style="margin:8px 0 6px">${x.name}</h2><span class="watch">QK watches: ${WATCH[x.pattern]}</span></div>${icon('hipThrust', 'fig')}</button>`
    : `<button type="button" class="ex-card" data-train="${x.id}">${icon(iconKey(x.id), 'fig')}<b>${esc(x.name)}</b>
        <span class="watch">${esc(x.muscles.slice(0, 2).join(' · '))} · ${esc(x.equipment)}</span>
        <span class="meta">${x.pattern ? '<span class="pill cam">Form check</span>' : `<span class="pill voice">${COACH[coachOf(x)].pill}</span>`}</span></button>`).join('') || '<p class="empty">No exercises match. Try another word.</p>';
}
$('#muscleChips').onclick = e => { const b = e.target.closest('[data-muscle]'); if (!b) return; muscleFilter = b.dataset.muscle; libOpen = true; renderTrain(); };
$('#exOpen').onclick = () => { libOpen = true; renderTrain(); };
$('#exSearch').oninput = e => { searchQ = e.target.value; renderTrain(); };
document.addEventListener('click', e => { const b = e.target.closest('[data-train]'); if (b) openSetup(b.dataset.train); });

let exKey = 'hipThrust';
// Simulated demo lifters are for automated tests only: hidden unless ?demo or localStorage qk_demo=1.
const DEMO = (() => { try { return /[?&]demo\b/.test(location.search) || localStorage.getItem('qk_demo') === '1'; } catch { return false; } })();
const curEx = () => exFor(exKey);
const isHoldId = id => !!exFor(id)?.hold;
// 25 Dec 2026 (Injury & Recovery brief, section 05 step 8): ONE resolved rehab list (range, scan and limit rules applied),
// read by the programme screen, the set-up line, the timer and the spoken cue. Reproduced: the programme row said
// "Wall Sit 5×30 s at a pain-free depth" and the timer ran the library's 45 seconds with the cue "thighs parallel".
// 26 Dec 2026 (audit M04): one answer to "is impact left out?" for the rehab list, its checks and the start guard. Not readable = left out.
const noImpactNow = () => { try { return !!condNow().noImpact; } catch (e) { console.warn('impact limit', e); return true; } };
const testGate = (c, id, p = {}, ...r) => testGateRaw(c, id, { ...p, noImpact: noImpactNow() }, ...r);
function rehabRows(p = plan(), c = p && COND[p.cond]) {
  const scan = scanNow(p); // the shared decision: unsigned rules and out-of-date reports never release a hold
  const prof = rangeProfile(c, p.tests, { injured: p.injured }), rng = adaptExercises(IRD.permitList(scanFilter(phaseExercises(c, p.phase, { ...p, noImpact: noImpactNow() }, { flare: flareOn(S, p) }), scan), p, c, launchFlag('irPermit')), prof); // irPermit (off): the care helper's cross-injury filter, narrowing only
  const lim = IRC.limitRows(S, scanFilter(rng.list, scan)); rng.list = withoutImpact(lim.rows, noImpactNow()); // a reported limit only ever takes rows away; impact is asked last, after every swap
  return { scan, prof, rng, lim, rx: IRC.prescriptions(S, rng.list, { cond: p.cond, phaseIndex: p.phase, doseText: d => dose(d, p.doseLevel), changes: rng.changes, lib: LIB }) };
}
const rehabRx = k => { try { const p = plan(); return p && COND[p.cond] && !p.paused ? rehabRows(p).rx.find(x => x.id === k) || null : null; } catch (e) { console.warn('rehab rx', e); return null; } };
const rxItem = k => IRC.asItem(LIB[k], rehabRx(k));
/** 26 Dec 2026 (audit M01): a run opened from the library, a link, an old list or by voice under a "no running" limit. True = stopped. */
function runItemGuard(k) {
  if (!TG.isRunItem(LIB[k])) return false;
  let g = null; try { g = condNow(); } catch (e) { console.warn('run limit', e); }
  const why = g ? runBan(g)?.line : 'Today\'s safety check could not be read, so nothing was started. Please try again.';
  if (!why) return false;
  toast(why); return true;
}
function openSetup(k) {
  if (runItemGuard(k)) return;
  if (rehabExerciseGuard(k)) return; // 25 Dec 2026 (brief 05 B1): an exercise the rehab plan has taken out does not open from any list, search or link
  // A reported limit ("no running", "no jumping"…) holds the matching exercise wherever it is opened from.
  try { if (IRC.exerciseHeld(S, k)) return toast(IRC.HELD_EXERCISE); } catch (e) { console.warn('limits', e); }
  exKey = k; const item = rxItem(k), ex = exFor(k);
  $('#setupEyebrow').textContent = `${item.name} · set ${setsToday(k) + 1}`;
  if (ex) {
    $('#setupTitle').textContent = 'Set up your phone';
    // One line on screen; everything else QK says out loud when the set starts.
    $('#setupSteps').innerHTML = `<li>${esc(ex.setup)}</li>`;
  } else {
    const c = COACH[coachOf(item)], cardio = ['walk', 'bikeEasy', 'runEasy'].includes(k);
    // One line on screen, the rest folded (QK, 2026-12-10 #4: the easy bike's screen was all text). Steady cardio is
    // timed in minutes, not as a "hold".
    const guide = String(item.guide || ''), first = guide.split(/(?<=\.)\s/)[0], rest = guide.slice(first.length).trim();
    // Today's dose, not the library default, so the intro line says the same minutes or rounds as the timer.
    const it = (dayItems() || []).find(x => x[0] === k);
    const how = cardio ? `QK times about ${sessionCap.steadyMins(item, it)} minutes and tells you the time left. A camera can't judge this one, so there's no form score.` : c.how(sessionCap.withDose(item, it));
    $('#setupTitle').textContent = cardio ? 'QK times your session' : c.title;
    $('#setupSteps').innerHTML = `<li>${esc(first)}<details class="fold setup-more"><summary class="small">More detail</summary><p class="small" style="margin:6px 0 0">${esc([rest, how, ...(c.note && !cardio ? [c.note] : [])].filter(Boolean).join(' '))}</p></details></li>`;
  }
  $('#startCam').hidden = !ex; $('#videoFile').parentElement.hidden = !ex; $('#recordChk').parentElement.hidden = !ex;
  if (ex && navigator.mediaDevices?.getUserMedia) warmPose(); // load the pose model now, not after Start (19 Dec 2026, see warmPose)
  $('#startGuided').hidden = !!ex;
  $('#formTestBtn').hidden = !item.formTest;
  $('#startDemo').hidden = !DEMO || !['hipThrust', 'squat', 'benchPress'].includes(k);
  const fit = !!ex, mapped = S.profile.body?.ok, lines = mapped && ex ? fitLines(ex.patternKey, S.profile.body) : [];
  $('#fitNote').hidden = !fit; $('#fitNote').classList.toggle('on', !!mapped);
  $('#fitNote').innerHTML = mapped ? `<span><b>✓ Fit to your body.</b> ${lines.length ? esc(lines.join('. ')) + '.' : 'Your body matches the standard limits for this one.'}</span><button class="ghost" type="button" id="fitView">View</button>`
    : `<span>QK uses standard limits until your Biomechanics Scan (1 min).</span><button class="ghost" type="button" id="fitMap">Biomechanics Scan</button>`;
  $('#fitView')?.addEventListener('click', () => { $('#setup').hidden = true; showBodyMap(S.profile.body); });
  $('#fitMap')?.addEventListener('click', () => { $('#setup').hidden = true; showBodyMapIntro(); });
  $('#loadWrap').hidden = !vbtOn();
  const ll = lastLoad(S.sessions, k);
  $('#setupLast').textContent = ll ? `Last time: ${prog.fmtW(ll.kg, unit())} × ${ll.reps}` : '';
  showRx(k); quickLog(k);
  const inT = (dayItems() || []).some(x => x[0] === k);
  $('#busyBtn').hidden = $('#painBtn').hidden = !inT; $('#timeLeftBtn').hidden = !inT || !S.sessions.some(s => s.at >= new Date().setHours(0, 0, 0, 0) && !s.demo); $('#skipEx').hidden = !flow || !inT;
  $('#setup').hidden = false;
}
const setsToday = k => { const d = new Date(); d.setHours(0, 0, 0, 0); return S.sessions.filter(s => s.ex === k && s.at >= d.getTime()).length; };
$('#setup').onclick = e => { if (e.target.id === 'setup') $('#setup').hidden = true; };
$('#startCam').onclick = () => { camFromWork = false; startLive({ mode: 'form', source: 'camera' }); };
$('#startDemo').onclick = () => startLive({ mode: 'form', source: 'demo' });
$('#startGuided').onclick = () => startGuided();
$('#formTestBtn').onclick = () => { $('#setup').hidden = true; gaitMode = 'run'; startLive({ mode: 'gait', source: 'camera' }); };
// iPhone app: video uploads open the native picker (original file, real speed) and the "slowed down?" questions hide.
if (routeUploads()) document.documentElement.classList.add('native-fast');
$('#videoFile').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) startLive({ mode: 'form', source: 'file', file: f }); };

/* ---------- Live session (form check + gait capture) ---------- */
let live = null, fb = null, engine = null, stream = null, recorder = null, chunks = [], facing = 'user', raf = 0;
const smooth = new OneEuro(); // adaptive: steady when still, no lag when moving (see angles.js)
const fx = new FormFX();
// Visible tracking: lock-on scan, body brackets, rep read-out and the LIVE chip (see hud.js).
const hud = new TrackHUD(), pro = new ProView();
// QK's plan (sets, weights, short-on-time) waits in #qkHome, off the tab; the workout overview borrows it (2026-12-04).
// Test runs open every folded section (like qk_demo, a switch only the test sets).
try { heroScan(); } catch (e) { console.warn('hero', e); }
try { if (localStorage.getItem('qk_unfold') === '1') { document.body.classList.add('unfold'); document.querySelectorAll('details.fold, #todayDetails').forEach(d => { d.open = true; }); } } catch {}
let chipT = 0;
function hudFrame(ctx, px, s, t, seen) {
  const mirror = $('#viewport').classList.contains('mirror');
  hud.draw(ctx, px, s, t, { mirror, seen });
  if (t - chipT > 500) {
    chipT = t; const el = $('#trackChip');
    el.classList.toggle('on', hud.locked);
    el.innerHTML = hud.locked ? `<i></i>Live · ${hud.points(px)} points · ${hud.fps()} fps` : '<i></i>Finding you…';
  }
}
const motion = new MotionTracker();

// Keep the screen on during a set and the rest after it, so the phone doesn't lock mid-session.
let wake = null;
async function keepAwake(on) {
  // In the iPhone app the screen is kept on natively too (PulseCameraPlugin.keepAwake): the web lock isn't reliable there.
  try { if (globalThis.Capacitor?.isNativePlatform?.()) globalThis.Capacitor.Plugins?.PulseCamera?.keepAwake?.({ on: !!on })?.catch?.(() => {}); } catch {}
  if (!on) { try { await wake?.release(); } catch {} wake = null; return; }
  if (wake && !wake.released) return;
  try { wake = await navigator.wakeLock?.request('screen'); } catch {}
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && (!$('#live').hidden || !$('#summary').hidden)) keepAwake(true); });
let lastSource = null, lastSet = null;

async function startLive({ mode, source, file, auto = false, opts = {} }) {
  if (holdGuard()) return; // 23 Dec 2026: Record, a camera set, a jump or all-out test and the next set all start here; none may start under a hold
  // 26 Dec 2026 (audit M01): filming a run or a sprint asks for running, so a "no running" limit stops it here too, whichever link opened it.
  if ((mode === 'sprint' || (mode === 'gait' && gaitMode === 'run')) && source === 'camera') { const stop = runStop(runGuardCtx()); if (stop) { toast(stop); return; } }
  if (mode === 'form' && rehabExerciseGuard(exKey)) return; // 25 Dec 2026 (Injury & Recovery brief 05 B1): asked again at the start, not only when the screen was drawn
  if ((mode === 'jump' || mode === 'land') && source === 'camera' && noImpactNow()) { toast('This check has a jump or a landing in it, and impact is left out of your plan for now.'); return; } // audit M04
  // iPhone app, fast movement: film with the native camera in its fastest mode (slow-motion, set by the app), then read
  // the real-speed file frame by frame like an upload. Cancel goes back; any other failure falls back to the web camera.
  if (source === 'camera' && fastMode(mode, auto) && nativeFast()) {
    try {
      const T = TEST[mode], title = isCombineMode(mode) ? combineModeName(mode, opts) : T?.label || '';
      file = await recordFast({ seconds: T?.secs || 10, facing, title });
      source = 'file';
    } catch (err) {
      const why = String(err?.message || err);
      if (why === 'cancelled') return;
      if (why === 'camera-denied') { toast('Camera blocked. Allow camera access for Shred in the iPhone Settings, then try again.'); return; }
      console.warn('[fastcam] native recording failed, using the web camera', err);
      toast(`Slow-motion camera didn't open (${why.slice(0, 80)}). Using the normal camera.`);
    }
  } else if (source === 'camera' && fastMode(mode, auto) && globalThis.Capacitor?.isNativePlatform?.()) {
    // In the iPhone app a fast test should always film in slow motion: say so when the native camera isn't there.
    toast('Slow-motion camera not found in this build. Using the normal camera.');
  }
  await poseMod();
  keepAwake(true);
  $('#setup').hidden = true; $('#summary').hidden = true; $('#live').hidden = false;
  $('#tempoRing').hidden = true;
  if (auto) exKey = null;
  const ex = mode === 'form' && !auto ? curEx() : null;
  const rx = mode === 'form' && !auto ? rxNow(exKey) : null;
  live = { rx, mode, source, opts, gates: [], timeScale: 1, frames: [], t0: null, lost: 0, wrong: 0, setupFrames: 0, demo: null, done: false, steps: 0, mPerPx: null, standFrames: [], times: [],
    auto, det: auto ? new ExerciseDetector() : null, buf: [], sets: [], lastRepT: 0 };
  const me = live; // End, a route change or a new session can replace or finish it while something below is awaited
  // Movement brief replay (anatomyViewer switch, off): the set's skeleton points, memory only (js/move-contract.js pushPose).
  dropSetPose(); live.pose = ((mode === 'form' && !auto) || mode === 'rom') && moveFlag('anatomyViewer') ? newPoseBuffer() : null; // rom: rehab camera checks (romPoses)
  // The frame clock starts again for every recording. Before, a camera session left it at a large performance.now()
  // value, so every frame of the next uploaded video looked "old" and was skipped ("Recording is too short").
  lastTs = -1;
  bar.reset(); recorder2.start({ kind: mode, exercise: mode === 'form' && !auto ? exKey : undefined, gaitMode: mode === 'gait' ? gaitMode : undefined, source, loadKg: mode === 'form' ? loadNow(exKey) : undefined });
  engine = null; fb = null; smooth.reset(); motion.reset(); fx.reset(); hud.reset(); pro.reset(); comp = null; recorder = null; $('#trackChip').innerHTML = '<i></i>Finding you…'; $('#trackChip').classList.remove('on'); $('#faultBanner').hidden = true;
  $('#formMeters').hidden = mode !== 'form'; $('#gaitMeters').hidden = mode === 'form';
  $('#repBig').hidden = mode !== 'form'; $('#trackChip').hidden = mode !== 'form'; $('#cueHint').hidden = mode !== 'form';
  $('#repNum').textContent = '0'; $('#repLbl').textContent = ex?.hold ? 'seconds' : 'reps'; $('#dots').innerHTML = ''; $('#repLine').textContent = ''; $('#repLine').className = 'rep-line'; $('#cleanCt').textContent = '0 clean'; $('#vlKnob').style.left = '0%'; $('#vlTxt').textContent = 'fresh';
  $('#gSteps').textContent = '0'; $('#gProg').style.width = '0'; $('#gStepsLbl').textContent = mode === 'gait' ? 'Steps seen' : 'Time';
  const testName = { rom: TEST.rom?.label || 'Measurement', gait: `Gait · ${gaitMode === 'run' ? 'running' : 'walking'}`, jump: 'Jump test', sls: 'Single-leg squat knee test', land: 'Landing test', bowl: 'Bowling action check', bodymap: 'Biomechanics Scan' };
  if (isCombineMode(mode)) testName[mode] = combineModeName(mode, opts);
  $('#detectChip').hidden = !auto; $('#detectChip').classList.remove('found'); $('#detectAlt').hidden = true; $('#detectChange').hidden = true;
  $('#detectTxt').textContent = 'Start your exercise. I\'ll recognise it.';
  $('#liveEyebrow').textContent = auto ? 'Camera coach' : mode === 'form' ? ex.name : testName[mode];
  $('#liveTitle').textContent = auto ? 'Start moving' : mode === 'form' ? `Set ${setsToday(exKey) + 1}${source === 'demo' ? ' · demo' : ''}` : (mode === 'bodymap' ? 'Stand still, side-on' : source === 'demo' ? 'Demo walker' : source === 'file' ? 'Analysing your video (precise mode)' : mode === 'gait' ? 'Walk naturally for 10 seconds' : mode === 'jump' ? 'Up to 3 jumps' : mode === 'rom' ? `${TEST.rom.secs} seconds` : mode === 'land' ? 'Step off and land, 3 times' : mode === 'bowl' ? 'Bowl one delivery' : mode === 'sprint' ? 'Sprint through the picture' : isCombineMode(mode) ? 'Athlete Combine' : 'Left leg first, then right');
  $('#endLive').textContent = mode === 'form' ? 'End set' : 'Stop';
  $('#flipCam').hidden = source !== 'camera';
  $('#calBtn').hidden = !(mode === 'form' && vbtOn() && source !== 'demo');
  $('#viewport').classList.remove('calibrating');
  $('#readout').innerHTML = ''; $('#recBadge').hidden = true;
  const video = $('#video'), canvas = $('#overlay');
  $('#viewport').classList.remove('mirror');
  $('#status').textContent = source === 'demo' ? '' : 'Loading coach vision…';

  try {
    if (source === 'demo') {
      video.hidden = true; live.demo = auto && window.__qkFeed ? { frame: now => window.__qkFeed(now), drawScene() {} } : mode === 'form' && window.__qkFormFeed ? { frame: now => window.__qkFormFeed(now), drawScene() {} }: mode === 'bodymap' ? new BodyMapDemo() : mode === 'sprint' ? new (await runUi()).SprintDemo(DEMO_W, DEMO_H) : mode !== 'form' ? new WalkDemo() : ex.patternKey === 'squat' ? new SquatDemo() : ex.patternKey === 'bench' ? new BenchDemo() : new HipThrustDemo();
      canvas.width = DEMO_W; canvas.height = DEMO_H;
    } else if (source === 'camera' && await arBegin(mode, ex)) {
      $('#status').textContent = '';
    } else {
      video.hidden = false;
      if (source === 'file') {
        video.srcObject = null; video.src = URL.createObjectURL(file); video.loop = false;
        // A slow-motion file plays slowed down, so its media time runs 4× or 8× real time: divide it back.
        // Real-time uploads of tests play at half speed so the pose model sees more of the frames.
        // Timed tests and measurements read the file frame by frame (stepFile, js/videostep.js), not by playing it.
        const slow = $(isCombineMode(mode) ? '#combSlow' : mode === 'rom' ? null : mode === 'sprint' ? '#sprintSlow' : '#gaitSlow');
        live.timeScale = uploadTimeScale(file, slow?.value, mode); // a real-speed file from the app's own camera or picker is never slowed
        live.stepped = mode !== 'form';
        video.playbackRate = 1;
      }
      else {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('nocam');
        // Tests ask for 60 fps: event timing (jump flight, foot contacts) gets twice as precise.
        // Ask for the camera they chose by name (an iPhone may otherwise hand back the front one), then fall back gently.
        const want = { width: { ideal: mode === 'form' ? 1280 : 1920 }, height: { ideal: mode === 'form' ? 720 : 1080 }, frameRate: { ideal: mode === 'form' ? 30 : 60 } };
        // 22 Dec 2026 (one-phone brief §6): a camera granted after the person already left is stopped at once (js/camrelease.js).
        const got = await openCamera(navigator.mediaDevices, want, facing, () => live === me && !me.done);
        if (!got) return;
        stream = got;
        // Fast movement: raise the camera to the fastest rate it offers (most browsers stop at 60; some phones give more).
        if (fastMode(mode, auto)) { const tr = stream.getVideoTracks()[0], top = bestWebFps(tr?.getCapabilities?.()); if (top) await tr.applyConstraints({ frameRate: { ideal: top } }).catch(() => {}); }
        console.log(`[cam] opened ${facing}: ${stream.getVideoTracks()[0]?.label || '?'} ${JSON.stringify(stream.getVideoTracks()[0]?.getSettings?.() || {})}`);
        video.removeAttribute('src'); video.srcObject = stream;
        $('#viewport').classList.toggle('mirror', facing === 'user');

      }
      await video.play();
      if (live.stepped) video.pause(); else watchVideoFrames(video);
      // Uploaded videos don't need real-time speed, so they use the most precise model.
      live.model = source === 'file' ? 'heavy' : mode === 'form' ? liveModelName() : 'full';
      live.lm = await getVideoLandmarker(live.model);
      if (live !== me || me.done) return; // ended while the model loaded: never restart the loop or the camera
      $('#status').textContent = '';
      const prompts = gatesFor(mode);
      if (prompts.length) { // the athlete taps the cones on the video before timing starts
        if (source === 'file') { video.pause(); video.currentTime = 0; }
        await tapGates(prompts);
        if (!live) return;
        if (source === 'file' && !live.stepped) await video.play();
      }
    }
    if (mode === 'form' && source !== 'file' && $('#recordChk').checked) startComposite(source === 'demo' || live.ar ? canvas : video);
  } catch (err) {
    console.warn(err);
    $('#status').textContent = noWebGL(err) ? NO_WEBGL : source === 'file' ? 'That video couldn\'t be played. Try an MP4 or MOV.' : 'Camera blocked. Allow camera access for this site in your browser settings, then try again.';
    return;
  }

  if (auto) say('Camera coach. Step back so I can see your whole body, then start your exercise. I\'ll recognise it in a rep or two.', { id: 'auto_intro', priority: 'high' });
  else if (mode === 'form') say(setupLine(ex), { id: `setup_${exKey}`, priority: 'high' });
  else if (source !== 'file') { say(TEST[mode].intro(), { id: mode + '_intro', priority: 'high' }); await countdown(3); }
  if (live !== me || me.done) return; // ended during the intro or countdown
  live.t0 = performance.now();
  cancelAnimationFrame(raf);
  if (live.stepped) stepFile(live); else raf = requestAnimationFrame(loop);
}

// An uploaded test video, read one frame at a time (see js/videostep.js for why). Each frame is timed by its place in
// the file ÷ the slow-motion factor, so the measured frame rate is the video's real one.
async function stepFile(me) {
  const video = $('#video'), canvas = $('#overlay'), ctx = canvas.getContext('2d'), cfg = TEST[me.mode];
  const alive = () => live === me && !me.done;
  $('#status').textContent = 'Reading your video…';
  const interval = await probeInterval(video);
  if (!alive()) return;
  const slow = resolveSlow(me.timeScale, interval ? 1 / interval : null);
  me.timeScale = slow.timeScale; me.notes = slow.note ? [slow.note] : [];
  const iv = interval || 1 / 30, plan = stepPlan(video.duration, iv, { maxFrames: 1500 });
  me.fileFps = interval ? Math.round(1 / interval) : null;
  if (plan.every > 1) me.notes.push(`Long high-frame-rate video: every ${plan.every === 2 ? 'second' : plan.every === 3 ? 'third' : plan.every + 'th'} frame was read. Trim it to the movement for full precision.`);
  let misses = 0, lastMt = null;
  for (let i = 0; i < plan.times.length; i++) {
    if (!alive()) return;
    const sk = await seekFrame(video, plan.times[i]);
    if (!alive()) return;
    if (!sk.ok) { if (++misses >= 3) break; continue; } // the browser stopped answering near the end: finish with what was read
    misses = 0;
    // The frame's own time when the browser reported it for this seek; else the seek time (the middle of the frame).
    const mt = sk.mediaTime != null && Math.abs(sk.mediaTime - plan.times[i]) <= 0.75 * iv ? sk.mediaTime : plan.times[i];
    if (lastMt != null && Math.abs(mt - lastMt) < 1e-6) continue; // the same frame again
    lastMt = mt;
    if (canvas.width !== video.videoWidth) { canvas.width = video.videoWidth; canvas.height = video.videoHeight; }
    const px = readPose(video, canvas, ctx), t = mt * 1000 / me.timeScale;
    if (px) { try { live.times.push(t); testFrame(px, ctx, t); } catch (e) { live.ferrs = (live.ferrs || 0) + 1; if (live.ferrs <= 3) console.error('[cam] frame step failed:', e?.message || e); } }
    if (!alive()) return;
    $('#gProg').style.width = Math.round((i + 1) / plan.times.length * 100) + '%';
    if (i % 5 === 0) { $('#status').textContent = `Reading your video: frame ${i + 1} of ${plan.times.length}`; await new Promise(r => requestAnimationFrame(() => r())); }
  }
  if (!alive()) return;
  $('#status').textContent = '';
  if (cfg) finishTest();
}

/** Run the pose model on the frame the video shows now. Returns landmarks in pixels, or null. */
function readPose(video, canvas, ctx) {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  // A throw here used to end the loop for good, so the camera looked frozen. Count it and keep going.
  let res = null, px = null;
  try { res = live.lm.detectForVideo(video, performance.now()); }
  catch (e) { live.errs = (live.errs || 0) + 1; if (live.errs <= 3) console.error('[cam] pose detection failed:', e?.message || e); if (live.errs === 60) $('#status').textContent = 'The camera tracker stopped working. Close the camera and open it again.'; }
  const raw = res?.landmarks?.[0];
  if (raw) { px = toPx(raw, canvas.width, canvas.height); px.world = res.worldLandmarks?.[0]; live.seen = (live.seen || 0) + 1; }
  else if (res && ++live.lost === 45) say('I can\'t see you. Step back so your whole body is in the frame.', { id: 'not_visible', priority: 'high' });
  live.camN = (live.camN || 0) + 1;
  return px;
}

function countdown(n) {
  return new Promise(res => {
    const el = $('#countdown'); el.hidden = false;
    const step = () => { if (!live) return res(); if (n === 0) { el.hidden = true; return res(); } el.textContent = n--; setTimeout(step, 900); };
    step();
  });
}

/* Recording: the camera image with the skeleton and coaching graphics burned in, so the replay
   shows exactly what QK saw and said. Recorded from a canvas, so it never leaves the phone. */
let comp = null;
function startComposite(src) {
  const c = document.createElement('canvas'), sw = src.videoWidth || src.width, sh = src.videoHeight || src.height;
  const k = Math.min(1, 720 / Math.max(sw, sh)); c.width = Math.round(sw * k); c.height = Math.round(sh * k);
  if (!window.MediaRecorder || !c.captureStream) return;
  try {
    chunks = []; recorder = new MediaRecorder(c.captureStream(30));
    recorder.ondataavailable = e => e.data.size && chunks.push(e.data); recorder.start(1000);
    comp = { c, ctx: c.getContext('2d'), src, mirror: $('#viewport').classList.contains('mirror') };
    live.recT0 = performance.now(); live.marks = []; $('#recBadge').hidden = false;
  } catch (e) { console.warn(e); recorder = null; comp = null; }
}
function drawComposite() {
  if (!comp || !recorder || recorder.state !== 'recording') return;
  const { c, ctx, src, mirror } = comp, ov = $('#overlay');
  ctx.save(); if (mirror) { ctx.translate(c.width, 0); ctx.scale(-1, 1); }
  if (src.tagName === 'VIDEO') ctx.drawImage(src, 0, 0, c.width, c.height); else { ctx.fillStyle = col('night'); ctx.fillRect(0, 0, c.width, c.height); }
  ctx.drawImage(ov, 0, 0, c.width, c.height); ctx.restore();
}
// Every correction is marked on the recording so the lifter can jump straight to it afterwards.
function markFault(rule, fixed) {
  if (!live?.marks || !rule) return;
  live.marks.push({ t: (performance.now() - live.recT0) / 1000, label: fixed ? (rule.yes || `Fixed: ${rule.tag || rule.cue}`) : (rule.wrong || rule.cue), fix: fixed ? '' : (rule.tag || ''), ok: !!fixed });
}

// A note that stays on the live screen until its cause is gone: counting paused, wrong camera angle.
let liveNoteKind = '';
function liveNote(text, kind = '', btn = '') {
  const el = $('#liveNote'); if (!el) return;
  liveNoteKind = text ? kind : ''; el.hidden = !text;
  $('#liveNoteTxt').textContent = text || ''; $('#liveNoteBtn').hidden = !btn; $('#liveNoteBtn').textContent = btn || '';
}
// What the camera has found so far this set, kept on the live screen (QK, 14 Dec 2026: "highlight what I am doing
// wrong"). One chip per fault: a mark and a word for how serious (not colour alone), the count, and the fix.
function faultChips(ex, tally, { max = 0, now = [] } = {}) {
  const rules = allRules(ex), nowIds = new Set(now.map(f => f.id));
  const rows = [...new Set([...Object.keys(tally || {}), ...nowIds])].map(id => ({ n: tally?.[id] || 0, rule: rules.find(r => r.id === id) })).filter(f => f.rule && !f.rule.screen)
    .sort((a, b) => (a.rule.priority || 9) - (b.rule.priority || 9) || b.n - a.n);
  return (max ? rows.slice(0, max) : rows).map(({ n, rule }) => {
    const first = rule.priority === 1;
    return `<li class="fchip ${first ? 'p1' : 'p2'}"><span class="fchip-k">${first ? '✕ Fix first' : '! Work on'}</span><b>${esc(rule.wrong || rule.tag || 'Check your form')}</b>${n ? `<span class="fchip-n">${n} rep${n === 1 ? '' : 's'}</span>` : ''}<span class="fchip-fix">→ ${esc(rule.cue)}</span></li>`;
  }).join('');
}
function renderLiveFaults(now = []) {
  const el = $('#liveFaults'); if (!el) return;
  const html = engine && live && !live.replaying ? faultChips(curEx(), engine.faultTally, { max: 2, now }) : '';
  el.innerHTML = html; el.hidden = !html;
}

let bannerT;
function showBanner(rule, fixed) {
  const el = $('#faultBanner'); if (!rule) return;
  $('#fbWrong').textContent = fixed ? (rule.yes || 'Fixed') : (rule.wrong || rule.tag || 'Check your form');
  $('#fbFix').textContent = fixed ? '' : (rule.tag || rule.cue);
  $('#fbFix').hidden = fixed;
  el.classList.toggle('fixed', !!fixed); el.hidden = false;
  el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
  clearTimeout(bannerT); bannerT = setTimeout(() => { el.hidden = true; }, fixed ? 1800 : 2600);
  if (!fixed && live) live.badUntil = performance.now() + 1500;
}

let lastTs = -1;
// Each video frame is read once, stamped with its own time: the camera's capture time, or the frame's place in the
// uploaded file. Before, frames were stamped by the drawing loop, which runs faster than the camera, so one frame could
// be read twice under two times. A 30 fps camera then measured as 60 fps, the slow-motion warning never showed, and jump
// timing was off by up to a frame (camera audit, 2026-12-06). Browsers without this callback keep the old timing.
function watchVideoFrames(video) {
  if (!live || !('requestVideoFrameCallback' in video)) return;
  const me = live; me.vfc = { n: -1, t: 0 };
  const onFrame = (now, md) => {
    if (live !== me || me.done) return;
    me.vfc.n = md.presentedFrames;
    me.vfc.t = me.source === 'file' ? md.mediaTime * 1000 / me.timeScale : (md.expectedDisplayTime ?? now); // same clock as the drawing loop on every browser
    video.requestVideoFrameCallback(onFrame);
  };
  video.requestVideoFrameCallback(onFrame);
}
function loop(now) {
  if (!live || live.done) return;
  const video = $('#video'), canvas = $('#overlay'), ctx = canvas.getContext('2d');
  let px = null, t = now, read = false;
  if (live.demo) {
    // A demo lifting set catches up on the frames a slow screen missed (js/demo.js demoTimes); the last one is drawn below.
    const ts = live.mode === 'form' && live.demo.lifter ? demoTimes(live.demoAt, now) : [now];
    t = live.demoAt = ts.at(-1);
    for (const at of ts.slice(0, -1)) { live.times.push(at); formFrame(live.demo.frame(at), ctx, at); if (!live || live.done) return; }
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    px = live.demo.frame(t); live.demo.drawScene(ctx);
  } else if (live.ar) {
    const f = live.ar.take();
    if (f) { arCanvas(canvas); ctx.clearRect(0, 0, canvas.width, canvas.height); px = AR.toLandmarks(f, canvas.width, canvas.height); t = f.t; read = true; live.seen = (live.seen || 0) + 1; live.camN = (live.camN || 0) + 1; arExtras(px, f, t); }
    const why = live.ar?.fallbackReason(now); if (why) arFallback(why);
  } else if (live.lm && video.readyState >= 2 && video.videoWidth) {
    if (canvas.width !== video.videoWidth) { canvas.width = video.videoWidth; canvas.height = video.videoHeight; }
    const vf = live.vfc && live.vfc.n >= 0 ? live.vfc : null;
    const ts = vf ? vf.t : live.source === 'file' ? video.currentTime * 1000 / live.timeScale : now;
    const fresh = vf ? vf.n !== live.vfcSeen : (ts > lastTs || live.source === 'camera');
    if (fresh) {
      if (vf) live.vfcSeen = vf.n;
      lastTs = ts; t = vf || live.source === 'file' ? ts : now;
      px = readPose(video, canvas, ctx); read = true;
    }
  }
  // In the store app, a line in the device log every 3 s (how many frames were read and how many found a body), so a
  // frozen camera can be diagnosed from the phone's log. Not shown to the client.
  if (globalThis.Capacitor?.isNativePlatform?.() && now - (live.logAt || 0) > 3000) { live.logAt = now; console.log(`[cam] ready=${video.readyState} size=${video.videoWidth}x${video.videoHeight} t=${video.currentTime?.toFixed?.(2)} paused=${video.paused} frames=${live.camN || 0} body=${live.seen || 0} errors=${live.errs || 0}`); }
  if (px) { try { live.times.push(t); live.mode === 'form' ? formFrame(px, ctx, t) : testFrame(px, ctx, t); } catch (e) { live.ferrs = (live.ferrs || 0) + 1; if (live.ferrs <= 3) console.error('[cam] frame step failed:', e?.message || e, e?.stack?.split('\n')[1] || ''); } }
  else if (live.mode === 'bodymap' && live.source === 'camera' && live.t0 != null && (read || now - (live.frameAt || now) > 700)) bodyMapLost(now);
  if (read) live.frameAt = now;
  if (!live || live.done) return;
  drawComposite();
  if (!live || live.done) return;
  if (live.source === 'file' && video.ended) return live.mode === 'form' ? endSet() : finishTest();
  if (live.demo?.done && live.mode === 'form' && !live.ending) { live.ending = true; setTimeout(() => live && endSet(), 1500); }
  raf = requestAnimationFrame(loop);
}

const fmtA = v => (v == null || Number.isNaN(v) ? '–' : Math.round(v) + '°');
function formFrame(px, ctx, t) {
  if (live.auto && !live.replaying && autoFrame(px, ctx, t)) return;
  const ex = curEx(), view = viewOf(px), quiet = live.replaying;
  const speak = (...a) => { if (!quiet) say(...a); };
  if (!engine) {
    // Every camera exercise is judged against the lifter's own body map (not the demo athlete's).
    live.P = live.source !== 'demo' ? personalFor(ex.patternKey, S.profile.body) : null;
    // NSCA (TSAC Report 80): with a painful or unstable shoulder, avoid full arm extension in pulldowns.
    const shoulderRehab = S.rehab?.active && COND[S.rehab.active.cond]?.area === 'Shoulder';
    if (shoulderRehab && ex.patternKey === 'vPull') live.P = { ...(live.P || {}), lockElbow: Math.min(live.P?.lockElbow ?? 155, 140), upT: Math.min(live.P?.upT ?? 150, 135) };
    // Squats count at about 90° (js/squatdepth.js), except in a leg or back rehab plan, which keeps its own range.
    if (S.rehab?.active && ['Knee', 'Hip', 'Thigh', 'Ankle & foot', 'Shin', 'Lower back', 'Pelvis'].includes(COND[S.rehab.active.cond]?.area)) live.P = { ...(live.P || {}), noDepthRule: true };
    // In a rehab plan, exercises with a trained form model use it (js/rehab-model.js); rehab exercises always do.
    if (S.rehab?.active) live.P = { ...(live.P || {}), rehab: true };
    // autoView: the view is re-decided from the ready frames, not taken from frame 1.
    engine = new RepEngine(ex, ex.view === 'either' ? view : ex.view, live.P, { autoView: true }); fb = new FeedbackCoach({ countAloud: !!S.prefs?.countAloud });
    live.cleanBase = rewards.lifetimeClean(S.sessions, isHoldId); // reward milestones count from here
    live.praise = new SetPraise(rewards.crossed); // each milestone is said once a set (14 Dec 2026)
    live.feetSaid = false; liveNote(''); renderLiveFaults();
  }
  // Side-on, measured on the rep engine's locked side, so the smoothed angles don't jump to the far side's.
  const raw = ex.metrics(px, engine.view, engine.lockedSide?.()), m = { ...raw };
  if (live.pose && !live.replaying) pushPose(live.pose, px, t);
  for (const k of ['knee', 'hip', 'elbow', 'torsoLean', 'heelLift', 'shY', 'hipY', 'spineBend', 'leanBack', 'shoulder']) if (raw[k] != null) m[k] = smooth.push(k, raw[k], t);
  // Per-joint gate: if a joint this exercise is judged on is hidden or blurry, count the rep but don't judge it.
  const vis = jointVisibility(px, ex.primary, engine.view);
  m.unsure = vis < VIS_MIN; live.visSum = (live.visSum || 0) + vis; live.visN = (live.visN || 0) + 1;
  // Setup check once, a second into the set: view, whole body in frame, distance, frame rate.
  if (!quiet && !live.setupDone && ++live.setupFrames >= 30) {
    live.setupDone = true;
    const sc = acc.setupCheck({ px, w: ctx.canvas?.width || $('#video').videoWidth, h: ctx.canvas?.height || $('#video').videoHeight, view, wantView: ex.view, fps: hud.fps(), ex, light: live.source === 'camera' ? videoLight($('#video')) : null });
    live.setupIssues = sc.issues.map(i => i.id);
    if (live.setupIssues.includes('dark')) liveNote('Too dark to follow you well. Turn on a light or face a window.');
    if (!sc.ok) speak(sc.issues[0].say, { id: 'setup_' + sc.issues[0].id, priority: 'high' });
  }

  // Confidence gate: low-confidence landmarks give wrong angles, so stay quiet instead.
  if (raw.s.conf < 0.55) {
    engine?.gap?.(t); // a lost frame mid-rep (often the bottom of a deep squat) is remembered, not a restart
    if ((++live.lost === 10 && !engine?.midRep?.()) || live.lost === 45) engine?.disarm?.(); // out of view: the next rep needs the start position again
    if (live.lost === 45) speak('Move back a little. I need to see your whole body.', { id: 'not_visible', priority: 'high' });
    drawPose(ctx, px, { color: rgba('text', .35) }); if (!quiet) hudFrame(ctx, px, raw.s, t, false); return;
  }
  live.lost = 0;
  // About 2 s without starting because the joints aren't clear: say so once, instead of staying silent.
  if (engine?.unclear && !live.saidUnclear) { live.saidUnclear = true; speak('I can\'t see you clearly yet. Step back or turn the way the set-up shows.', { id: 'unclear_start', priority: 'high' }); }
  // Wrong camera angle: said once, and kept on screen for as long as it lasts (14 Dec 2026: QK's kettlebell swings
  // "were not read at all" with nothing on screen to say why).
  if (ex.view !== 'either' && view !== ex.view) {
    if (++live.wrong === 60) speak(ex.view === 'side' ? 'Turn side-on to the camera for this one.' : 'Face the camera for this one.', { id: ex.view === 'side' ? 'wrong_view' : 'wrong_view_front', priority: 'high' });
    if (live.wrong >= 45 && !quiet && !engine?.away) liveNote(ex.view === 'side' ? `I can't read ${ex.name} from this angle. Put the phone to your side, at hip height, whole body in view.` : `I can't read ${ex.name} from this angle. Face the camera, whole body in view.`, 'view');
  } else { live.wrong = 0; if (liveNoteKind === 'view') liveNote(''); }

  // Map me first (QK, 2026-11-30): on the real camera nothing counts until the person has stood in full view for ~1.5 s.
  // Their proportions then filter out frames that aren't them (a chair moving, someone walking past).
  if (live.source === 'camera' && !live.locked) {
    const st = standingInView(px, ctx.canvas.width, ctx.canvas.height);
    live.lockN = lockStep(live.lockN || 0, st.ok);
    const left = Math.max(0, LOCK_FRAMES - live.lockN);
    $('#status').textContent = st.ok ? `Hold still… mapping you` : st.why === 'view' ? 'Stand in front of the camera, whole body in view, head to feet' : 'Stand up straight for a moment so I can map you';
    if (!live.lockSaid) { live.lockSaid = true; speak('Stand in front of the camera so I can see you head to feet. Then we start.', { id: 'lock_start', priority: 'high' }); }
    drawPose(ctx, px, { color: st.ok ? col('accent') : rgba('text', .45) });
    if (st.ok) { ctx.save(); ctx.strokeStyle = col('accent'); ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(ctx.canvas.width / 2, ctx.canvas.height * 0.12, 26, -Math.PI / 2, -Math.PI / 2 + 2 * Math.PI * (1 - left / LOCK_FRAMES)); ctx.stroke(); ctx.restore(); }
    if (left === 0) { live.locked = true; live.bodyRef = proportions(px); $('#status').textContent = ''; engine?.disarm?.(); speak('Got you. Start when you\'re ready.', { id: 'lock_done', priority: 'high' }); }
    return;
  }
  if (live.bodyRef && !plausible(live.bodyRef, px)) { live.odd = (live.odd || 0) + 1; engine?.gap?.(t); drawPose(ctx, px, { color: rgba('text', .35) }); return; } // not this person's body: ignored
  if (live.bodyRef && engine) engine.standRef = live.bodyRef.standH; // standing height from the map, for 'not standing' reps
  motion.push(raw.s[ex.track], torsoLen(px), t);
  if (!quiet) recorder2.push(t, px);
  // Bar speed: scale from the plate (if calibrated) or, for standing lifts, from the lifter's height.
  if (vbtOn()) {
    if (!live.mPerPx && live.standFrames.length < 20) { live.standFrames.push({ px }); if (live.standFrames.length === 20 && STANDING_LIFTS.includes(ex.patternKey)) live.mPerPx = scaleFromHeight(live.standFrames, (S.profile.heightCm || 0) / 100); }
    let p = null;
    if (live.plate) { // after calibration the plate itself is followed (js/platetrack.js), not a body point
      const img = grabGray(live.plateF), r = img && live.plate.track(img);
      if (r?.ok) { p = { y: r.y * live.plateF }; live.plateLost = 0; ctx.save(); ctx.strokeStyle = '#9FD0B6'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(r.x * live.plateF, p.y, live.plateR, 0, 2 * Math.PI); ctx.stroke(); ctx.restore(); }
      else if (++live.plateLost === 15) { $('#status').textContent = 'Plate out of sight: bar speed paused. Keep the plate side-on to the camera.'; setTimeout(() => live && ($('#status').textContent = ''), 3000); }
    } else p = ex.patternKey === 'squat' ? { y: (px[11].y + px[12].y) / 2 } : raw.s.wr;
    // The source is kept so a body point is never called bar speed (14 Dec 2026 5/5 work, measurement; audit B4).
    if (p) bar.push(t, p.y, live.mPerPx, live.plate ? 'plate' : ex.patternKey === 'squat' ? 'shoulder' : 'wrist');
  }
  // Holds (plank): time in position, and time in GOOD position, instead of reps.
  if (ex.hold) {
    const dt = live.lastT ? Math.min(0.2, (t - live.lastT) / 1000) : 0; live.lastT = t;
    const bad = (ex.always || []).some(r => r.test(m));
    live.held = (live.held || 0) + dt; if (!bad) live.goodHeld = (live.goodHeld || 0) + dt;
    const sec = Math.floor(live.held);
    if (sec !== live.lastSec) { live.lastSec = sec; $('#repNum').textContent = sec; if (sec && sec % 10 === 0) speak(`${sec} seconds.${bad ? '' : ' Solid.'}`, { priority: 'low' }); }
    $('#cleanCt').textContent = `${Math.floor(live.goodHeld || 0)} s good`;
  }
  // Phone log, twice a second: what the counter sees (QK, 2026-11-30: a seated arm raise still counted once).
  if (globalThis.Capacitor?.isNativePlatform?.() && (live.traceN = (live.traceN || 0) + 1) % 15 === 0)
    console.log(`[trace] ${ex.patternKey} ${engine.phase}${engine.armed ? '' : ' (not armed)'} ${ex.primary}=${Math.round(m[ex.primary])} knee=${Math.round(m.knee)} standH=${m.standH?.toFixed(2)} ref=${engine.standRef?.toFixed(2)} thigh=${m.thighDrop?.toFixed(2)} hipY=${Math.round(raw.s.hip.y)} view=${view} rej=${engine.rejected || 0}`);
  let flagged = false;
  for (const ev of engine.update(m, t)) {
    // Wrong body position for this exercise (e.g. standing while it's set for a bench press): no reps counted. Said once.
    if (ev.type === 'posture' && ev.need === 'standing') {
      $('#repLine').textContent = `${ex.name} is done standing, so seated reps aren't counted.`; $('#repLine').className = 'rep-line u';
      if (!quiet) say(`${ex.name} is done standing, so I'm not counting reps while you're sitting.`, { id: 'posture_standing', priority: 'high' });
      continue;
    }
    if (ev.type === 'posture' && ev.need === 'shape') {
      $('#repLine').textContent = `That doesn't look like ${ex.name}, so it isn't counted.`; $('#repLine').className = 'rep-line u';
      if (!quiet) say(`That doesn't look like ${ex.name}, so I'm not counting it. Change the exercise if you've switched.`, { id: 'posture_shape', priority: 'high' });
      continue;
    }
    // Not this exercise's position (push-ups done standing, a knee lift for a hinge): not counted. Said once a set.
    if (ev.type === 'posture' && ev.need === 'position') {
      $('#repLine').textContent = `That isn't the ${ex.name} position, so it isn't counted.`; $('#repLine').className = 'rep-line u';
      if (!quiet) say(`${ex.name} ${ex.postureSay || 'has its own start position'}, so I'm not counting those.`, { id: 'posture_position', priority: 'high' });
      continue;
    }
    // Left the spot or the position (walked to the phone, stood up): counting is paused until they are back.
    if (ev.type === 'away') {
      if (!quiet) {
        liveNote(ev.why === 'position' ? `Counting paused: you left the ${ex.name} position. Get back into it to carry on, or tap Done.` : 'Counting paused: you moved away from your spot. Step back to carry on, or tap Done.', 'away', ev.why === 'position' ? '' : 'Count from here');
        if (!live.awaySaid) { live.awaySaid = true; say('Counting paused. Tap Done if the set is over.', { id: 'away', priority: 'high' }); }
      }
      continue;
    }
    if (ev.type === 'back') { if (liveNoteKind === 'away') liveNote(''); continue; }
    if (ev.type === 'posture') {
      $('#repLine').textContent = `Set for ${ex.name}: done lying on a bench. Reps aren't counted standing.`; $('#repLine').className = 'rep-line u';
      if (!quiet) say(`I'm set for ${ex.name}, which is done lying on a bench, so I'm not counting these. Lie on the bench side-on to the camera, or change the exercise.`, { id: 'posture_lying', priority: 'high' });
      continue;
    }
    // A squat above about thigh-parallel: not counted, said on screen every time (spoken in full once, then short).
    if (ev.notDeep) {
      $('#repLine').textContent = ev.line > 90 ? DEPTH_WORDS.own : DEPTH_WORDS.line; $('#repLine').className = 'rep-line f';
      if (!quiet) say(ev.n === 1 ? DEPTH_WORDS.say : DEPTH_WORDS.short, { id: 'notdeep_' + ev.n, priority: 'high' });
      continue;
    }
    if (ev.type === 'rep' && ev.depth?.unseen && engine.view === 'front' && !live.saidTurn && !quiet) { live.saidTurn = true; say(DEPTH_WORDS.turn, { id: 'depth_turn', priority: 'low' }); }
    if (ev.type === 'rep') {
      if (globalThis.Capacitor?.isNativePlatform?.()) console.log(`[rep] ${ex.name} #${ev.reps} view=${engine.view}/${view} locked=${!!live.locked} ${JSON.stringify(engine.lastCount || {})} faults=${(ev.faults || []).map(f => f.id).join(',') || '-'}${ev.model ? ` model=${JSON.stringify({ p: ev.model.p, rule: ev.model.ruleFlag, flagged: ev.model.flagged, unsure: ev.model.unsure, mode: ev.model.mode })}` : ''}`);
      live.lastRepT = t;
      ev.drift = motion.endRep();
      $('#repNum').textContent = engine.reps;
      // ev.clean / ev.judged come from the rep engine and are the only source of "clean" (14 Dec 2026): a rep that was
      // counted but not judged gets no green flash and no red one.
      if (ev.judged) flash(ev.clean ? 'good' : 'bad');
      const dot = document.createElement('i'); dot.className = !ev.judged ? 'u' : ev.clean ? '' : 'f'; dot.dataset.rom = ev.rom || 0; $('#dots').appendChild(dot);
      // Visual feedback after every rep (Weakley 2023: visual beat verbal): bar height = depth vs your best rep.
      const all = [...$('#dots').children], best = Math.max(1, ...all.map(d => +d.dataset.rom));
      all.forEach(d => { d.style.height = `${Math.max(20, Math.round(+d.dataset.rom / best * 100))}%`; });
      const depthPct = Math.round((ev.rom || 0) / best * 100), slow = ev.vl >= 0.25;
      $('#repLine').textContent = ev.unsure ? `Rep ${engine.reps} counted · couldn't see clearly, not judged` : ev.modelUnsure ? `Rep ${engine.reps} counted · not sure about this one, check the replay` : `Rep ${engine.reps} · ${depthPct >= 95 ? 'full range' : depthPct + '% range'} · ${slow ? 'slowing down' : 'speed holding'}`;
      $('#repLine').className = `rep-line ${!ev.judged ? 'u' : ev.clean ? 'ok' : 'f'}`;
      if (ev.unsure && !live.saidUnsure && !quiet) { live.saidUnsure = true; say("Rep counted. I couldn't see your joints clearly, so I didn't judge that one.", { id: 'unsure_' + Date.now(), priority: 'low' }); }
      $('#cleanCt').textContent = cleanLabel(setTally(engine));
      // Heels (free squats, side-on): the feet were not clearly in view, so the heels were not checked. Said once.
      if (ev.feetUnseen && engine.feetUnseenReps === 2 && !live.feetSaid && !quiet) {
        live.feetSaid = true; say("I couldn't see your feet, so I'm not checking your heels. Keep your feet in the picture.", { id: 'feet_unseen', priority: 'low' });
      }
      renderLiveFaults();
      $('#vlKnob').style.left = Math.min(100, ev.vl / .5 * 100) + '%';
      $('#vlTxt').textContent = ev.vl < .1 ? 'fresh' : ev.vl < .25 ? `−${Math.round(ev.vl * 100)}%` : `−${Math.round(ev.vl * 100)}% · near failure`;
      if (vbtOn() && live.mPerPx) { const v = bar.closeRep(); if (v) { live.lastV = v; $('#vlTxt').textContent = `${v.mcv.toFixed(2)} m/s ${live.plate ? '±0.05' : '(est.)'}`; } }
    }
    if (quiet) continue; // replaying the reps seen while recognising the exercise: count them, don't re-coach
    if (ev.faults.length && ev.type !== 'rep') flagged = true;
    const awaiting = fb.awaitingFix;
    const line = ev.type === 'live' ? fb.onLive(ev.faults[0]) : ev.type === 'rep' ? fb.onRep(ev) : fb.onContinuousFault(ev.faults[0], !!ex.hold);
    if (line) say(line.text, line);
    // Front-view screening flags (knee cave): a gentle check once per set, never counted as a fault.
    else if (ev.type === 'rep' && ev.checks?.length && !live.checkSaid) { live.checkSaid = true; say(`Worth a look on the replay: ${ev.checks[0].cue}`, { id: 'check_' + Date.now(), priority: 'low' }); }
    if (ev.type === 'rep') {
      // Rep read-out on the body and a shout at clean-streak milestones. No vibration: the phone is
      // propped up or on the floor, and a buzz can shift it out of position.
      // 14 Dec 2026 (QK): the streak on screen, the spoken milestones and the summary all read the engine's own clean
      // flag and streak; each milestone is given out once a set (SetPraise), so "25 clean reps" cannot repeat.
      hud.rep(t, engine.reps, ev.judged ? ev.clean : null, ev.streak);
      const pr = (live.praise ||= new SetPraise(rewards.crossed)).after(ev, live.source === 'demo' ? -1e9 : live.cleanBase);
      if (pr?.tier) { hud.celebrate(t, `${pr.tier.n} clean reps`, pr.tier.name); say(rewards.cheer(pr.tier, S.profile.name), { id: 'tier_' + pr.tier.n, priority: 'now' }); }
      else if (pr?.streak && !line) say(`${pr.streak} clean in a row. That's how it's done.`, { id: 'streak_' + pr.streak, priority: 'low' });
      else if (pr?.first3 && !line) hud.celebrate(t, '3 clean in a row', 'On fire');
    }
    // On screen, at the same moment as the voice: what's wrong, what to do, and the graphic on the body.
    const cued = line?.id && ev.faults.find(f => line.id === f.id || line.id === f.id + '_short');
    if (line?.id?.startsWith('yes_')) { fx.fixed(awaiting, t); showBanner(awaiting, true); markFault(awaiting, true); }
    else if (cued) { fx.cue(cued, t); showBanner(cued); markFault(cued); }
    else if (ev.type === 'rep' && ev.clean) fx.clean(t);
    if (ev.type !== 'rep' && ev.faults?.length) renderLiveFaults(ev.faults);
  }
  if (quiet) return;
  motion.draw(ctx);
  const s = raw.s;
  if (live.badUntil > performance.now()) flagged = true; // skeleton stays red while the fault is on screen
  // With Pro view on, its own angle arcs replace these labels (no angle shown twice).
  drawPose(ctx, px, { color: flagged ? col('bad') : col('accent'), labels: S.prefs?.proView !== false ? [] : [{ at: s.kn, value: m.knee }, { at: s.hip, value: m.hip }, ...(ex.primary === 'elbow' ? [{ at: s.el, value: m.elbow }] : [])] });
  if (ex.primary === 'knee') drawDepthArc(ctx, s.kn, s.hip, s.an, m.knee, { start: ex.upT + 10, target: engine.depthLine ?? 100 });
  else if (ex.primary === 'elbow') drawDepthArc(ctx, s.el, s.sh, s.wr, m.elbow, { start: ex.upT + 15, target: 95 });
  showDepthMeter(document, engine.depthOn ? engine.depthNow : null, engine.view, engine.depthLine); // live squat depth vs the line (hidden otherwise)
  fx.draw(ctx, px, s, t, { mirror: $('#viewport').classList.contains('mirror') });
  hudFrame(ctx, px, s, t, true);
  // Pro view (camera screen toggle): live angles, paths, telemetry strip, 3D skeleton and bar speed (js/prolab.js).
  if (S.prefs?.proView !== false && !quiet) pro.draw(ctx, px, t, { value: m[ex.primary], downT: engine.downT, upT: engine.upT, name: ex.primary, mirror: $('#viewport').classList.contains('mirror') });
  const keys = ex.primary === 'elbow' ? ['elbow', 'hip'] : ['hip', 'knee'];
  $('#readout').innerHTML = keys.map(k => `<span>${k} ${fmtA(m[k])}</span>`).join('') + (live.lastV ? `<span>${live.lastV.mcv.toFixed(2)} m/s</span>` : '') + `<span class="muted">${engine.view} view</span>` + (live.P ? '<span class="fit">fit to your body</span>' : '');
}

// What QK says as a set starts: where to put the phone, two short commands, and how to breathe.
// The breathing safety note is said once per app session, the first time a heavy lift starts.
let saidBreathSafety = false;
const LOADED = ['squat', 'rdl', 'lunge', 'bench', 'press', 'row', 'vPull', 'hipThrust', 'dip'];
function setupLine(ex) {
  if (ex.hold) return `${ex.name}. Get into position and hold.`;
  const row = ex.libId ? brief.planRows([ex.libId], { lib: LIB, sets: S.sessions, unit: unit(), light: lightWeek(), schemeFor: programScheme, youth: isYouth(S.profile), beginner: TG.isBeginner(S.profile) })[0] : null;
  let target = row?.rx ? ' ' + brief.spokenTarget(row, unit()) : '';
  if (row?.rx && !setsToday(ex.libId)) { const wu = warm.warmupSpeech(warm.warmupSets(LIB[ex.libId], row.rx.kg, unit()), unit()); if (wu) target += ' ' + wu; }
  const wk = brief.weekOf(Date.now()), P = (S.prog ||= {});
  if (target && P.briefWeek !== wk) { const sum = brief.summary(planToday().filter(r => r.rx), { deload: deloadWeek() }); if (sum) target = ` New week. ${sum}` + target; P.briefWeek = wk; persist(); }
  const tips = (TIPS[ex.patternKey] || []).map(t => t[0]).join(' ');
  const heavy = LOADED.includes(ex.patternKey);
  const safety = ''; // QK, 2026-11-30: no health warnings spoken before a set.
  return `${ex.name}.${target} ${ex.setup} ${tips}${safety} ${heavy ? BREATHING.cue : 'Start when you\'re ready.'}`.replace(/\s+/g, ' ');
}

/* ---------- Camera coach: recognise the exercise, then coach it ---------- */
// While no exercise is known: draw the skeleton with joint angles, feed the detector, keep ~4 s of frames.
// Once recognised: adopt it and replay those frames so the first reps count. Afterwards keep watching:
// if the lifter clearly switches to another exercise (no rep for 5 s and a confident new match), the
// finished set is saved and QK moves on with them.
function autoFrame(px, ctx, t) {
  live.lastFrameT = t; live.ctx = ctx;
  const res = live.det.push(px, t);
  // Always keep the last ~4 s: when the exercise is recognised (or changes), these frames are replayed
  // into the new coach so the reps already done still count.
  live.buf.push({ px, t }); while (live.buf.length && t - live.buf[0].t > 4000) live.buf.shift();
  if (!exKey) {
    recorder2.push(t, px);
    const s = bestSide(px), seen = s.conf >= 0.55;
    drawPose(ctx, px, { color: seen ? col('accent') : rgba('text', .35), labels: seen ? [{ at: s.kn, value: angle(s.hip, s.kn, s.an) }, { at: s.hip, value: angle(s.sh, s.hip, s.kn) }, { at: s.el, value: angle(s.sh, s.el, s.wr) }] : [] });
    hudFrame(ctx, px, s, t, seen);
    if (!seen) { if (++live.lost === 45) say('Step back so I can see your whole body, head to feet.', { id: 'not_visible', priority: 'high' }); }
    else live.lost = 0;
    live.searchT ??= t;
    if (t - live.searchT > 10000 && !live.hinted) {
      live.hinted = true; $('#detectTxt').textContent = 'Not sure yet. Try side-on, with a slow full rep.';
      say('I can\'t tell which exercise yet. Turn side-on to the camera and do one slow, full rep. Or tap Change to pick it.', { id: 'det_hint', priority: 'high' });
      $('#detectChange').hidden = false;
    }
    if (res) adoptExercise(res, t, true);
    return true;
  }
  // Switching exercise: as soon as a different exercise is seen with confidence, stop coaching the old
  // one (its rules would misread the new movement), and switch once the old one has had no rep for 3 s.
  if (res) live.other = res.key !== live.detected?.key && res.confidence >= 0.8 ? (live.other?.key === res.key ? live.other : { ...res, since: t }) : null;
  if (live.other) {
    if (t - live.lastRepT > 3000 && t - live.other.since > 600) { const next = live.other; live.other = null; saveQuietSet(); adoptExercise(next, t, true); return true; }
    const s = bestSide(px);
    drawPose(ctx, px, { color: col('accent'), labels: [{ at: s.kn, value: angle(s.hip, s.kn, s.an) }, { at: s.el, value: angle(s.sh, s.el, s.wr) }] });
    $('#detectTxt').textContent = `${live.other.label}?`;
    return true;
  }
  return false;
}

function adoptExercise(res, t, replay) {
  exKey = res.id; live.detected = res; live.lastRepT = t;
  engine = null; fb = null; smooth.reset(); motion.reset(); fx.reset(); hud.streak = 0;
  live.held = 0; live.goodHeld = 0; live.lastT = null; live.lastSec = null; live.wrong = 0;
  const ex = curEx();
  $('#liveEyebrow').textContent = ex.name; $('#liveTitle').textContent = `Set ${setsToday(exKey) + 1}`;
  $('#repLbl').textContent = ex.hold ? 'seconds' : 'reps'; $('#repNum').textContent = '0'; $('#dots').innerHTML = ''; $('#repLine').textContent = ''; $('#repLine').className = 'rep-line'; $('#cleanCt').textContent = '0 clean';
  $('#detectChip').classList.add('found'); $('#detectTxt').textContent = `${res.label} ✓`; $('#faultBanner').hidden = true; live.badUntil = 0; liveNote(''); renderLiveFaults();
  $('#detectAlt').hidden = !res.alt; if (res.alt) $('#detectAlt').textContent = `Or ${res.alt.label.toLowerCase()}?`;
  $('#detectChange').hidden = false;
  const tip = (TIPS[ex.patternKey] || []).map(t => t[0]).slice(0, 1).join(' ');
  say(`${res.label}. Got it. ${tip} Keep going.`.replace(/\s+/g, ' '), { id: 'det_' + res.key, priority: 'now' });
  if (replay && live.buf.length) {
    const buf = live.buf.slice(); live.replaying = true;
    try { for (const b of buf) formFrame(b.px, live.ctx, b.t); } finally { live.replaying = false; }
  }
}

function saveQuietSet() {
  if (!engine?.reps || !exKey) return;
  const ex = curEx(), reps = engine.reps;
  S.sessions.push({ ...activeStamp(), at: Date.now(), ex: exKey, name: ex.name, reps, good: engine.goodReps, unsure: setTally(engine).notJudged || undefined, faults: engine.faultTally, vl: engine.velocityLoss(), tempo: engine.tempo, roms: engine.roms.map(r => Math.round(r.rom)), auto: true, formModel: engine.modelLog?.length ? engine.modelLog : undefined });
  persist(); live.sets.push(`${ex.name} ${reps}`); toast(`${ex.name}: ${reps} reps saved`);
}

function pickExercise(id) {
  if (!live) return;
  const r = PICK_LIST.find(x => x.id === id) || { key: id, id, label: LIB[id]?.name || id };
  saveQuietSet(); live.det.reset(); adoptExercise(r, live.lastFrameT || 0, false);
}
$('#detectAlt').onclick = () => live?.detected?.alt && pickExercise(live.detected.alt.id);
$('#detectChange').onclick = () => openSheet(`<div><span class="eyebrow">Camera coach</span><h2 class="display h2" id="rsheetTitle" style="margin-top:6px;font-size:1.3rem">Which exercise?</h2></div>
  <div class="pick-grid">${PICK_LIST.map(x => `<button type="button" class="ghost" data-pick="${x.id}">${esc(x.label)}</button>`).join('')}</div>`);
$('#rsheetBody').addEventListener('click', e => { const b = e.target.closest('[data-pick]'); if (!b) return; closeSheet(); pickExercise(b.dataset.pick); });
const startAuto = () => startLive({ mode: 'form', source: DEMO && window.__qkFeed ? 'demo' : 'camera', auto: true });
$('#camCoach').onclick = startAuto; $('#camCoach2').onclick = startAuto;

// A border flash per rep: green clean, red fault. Readable from across the room, unlike numbers.
let flashT;
function flash(kind) { const v = $('#viewport'); v.classList.remove('flash-good', 'flash-bad'); void v.offsetWidth; v.classList.add('flash-' + kind); clearTimeout(flashT); flashT = setTimeout(() => v.classList.remove('flash-' + kind), 450); }

function endSet() {
  if (!live) return;
  if (live.mode === 'guided') return endGuided();
  if (live.auto && !exKey) {
    stopLive(); $('#live').hidden = true; keepAwake(false); live = null;
    return toast('No exercise recognised. Next time stand side-on, whole body in view, and do a slow full rep.');
  }
  const wasRec = recorder && recorder.state !== 'inactive';
  lastSource = live.source;
  const hold = curEx().hold, held = Math.round(live.held || 0), goodHeld = Math.round(live.goodHeld || 0);
  stopLive();
  $('#live').hidden = true; $('#summary').hidden = false;
  $('#scoreRing').parentElement.hidden = false; $('#sTable').hidden = false; $('#romBars').parentElement.hidden = !!hold;
  // One tally (js/formscore.js setTally), the same numbers the live screen showed: clean + faulty + not judged = reps.
  const tl = setTally(engine);
  const ex = curEx(), reps = hold ? held : tl.reps, good = hold ? goodHeld : tl.clean, tally = engine?.faultTally || {};
  liveNote('');
  const rules = allRules(ex);
  const faults = Object.entries(tally).sort((a, b) => b[1] - a[1]).map(([id, n]) => ({ n, rule: rules.find(r => r.id === id) })).filter(f => f.rule);
  const tempo = engine?.tempo || [], vl = engine?.velocityLoss() || 0, roms = engine?.roms || [];
  const avg = k => tempo.length ? (tempo.reduce((a, t) => a + t[k], 0) / tempo.length).toFixed(1) : '–';
  const prev = [...S.sessions].reverse().find(x => x.ex === exKey);
  // Form score over the reps that were judged; reps the camera could not judge are left out, not counted against it.
  // 20 Dec 2026 (QK decision E): a set shows its % only when at least half its reps were judged (provisional [J],
  // js/formscore.js FORM_COVERAGE); otherwise "–" with how many reps were assessed. Before, any judged rep showed a %.
  const shownSet = hold ? true : shownSetScore(tl) != null, formHidden = !hold && !!reps && !shownSet;
  const score = hold ? (reps ? Math.round(good / reps * 100) : 0) : (shownSetScore(tl) ?? 0), prevScore = prev ? formScore([prev]) : null;
  const typical = (S.romTyp || {})[exKey] || 0;
  const rs = romSummary(roms, typical), drift = motion.drifts.length ? Math.max(...motion.drifts) : 0;

  $('#sumEyebrow').textContent = `${ex.name} · set ${setsToday(exKey) + 1}`;
  $('#scoreRing').hidden = false;
  $('#sReps').textContent = hold ? `${reps} s` : reps; $('#sClean').textContent = hold ? `${good} s in good position` : cleanLabel(tl);
  $('#sCompare').textContent = !reps ? 'No reps counted. Check the camera angle in the setup tips.' : formHidden ? `${assessedLine(tl.judged, tl.reps)}. ${HIDDEN_FORM_LINE}` : prevScore == null ? 'First set logged. Next time you\'ll see your progress here.' : score > prevScore ? `Up from ${prevScore}% last time.` : `Last time: ${prevScore}%.`;
  // The set's skeleton replay (anatomyViewer, off). The frames stay in memory and are dropped when the summary closes.
  // Joint inspection in the replay: the main joint's range over the judged reps, as the rep counter measured it.
  // Each rep carries its own judged flag (js/exercises.js): hidden reps in the middle of a set stay out of the range,
  // the replay picks and the review line, wherever they fell (23 Dec 2026, acceptance journey 07).
  const repRows = roms.map(r => (r.judged ? { assessed: true, minAngle: r.rom } : { assessed: false }));
  const ends = roms.filter(r => r.judged).flatMap(r => [r.top, r.bottom]).filter(Number.isFinite);
  const inspect = ends.length >= 2 && ex.primary ? { joint: ex.primary, lo: Math.min(...ends), hi: Math.max(...ends) } : null;
  const poseFrames = trimLeadGap(live?.pose?.frames);
  setPose = !hold && poseFrames.length >= 2 ? { frames: poseFrames, view: engine?.view === 'front' ? 'front' : 'side', inspect, muscles: LIB[exKey]?.muscles || null, movement: exKey, mirrored: $('#viewport').classList.contains('mirror'), reps: repRows } : null;
  if (live) live.pose = null;
  try { setPoseViewer?.destroy(); } catch {} setPoseViewer = null;
  $('#sReplayBox').hidden = !setPose; $('#sReplayBtn').hidden = false; $('#sReplay').innerHTML = ''; $('#sReplay').hidden = true;
  // Movement brief (15 Dec 2026), behind the setReview switch (ships off; moveFlag reads a per-device owner override): one short line, e.g. "10 reps completed. I could
  // check 8. Your last two were shallower." Range here is the rep engine's own range per rep (bigger = deeper).
  if (moveFlag('setReview') && !hold && reps) $('#sCompare').textContent = setReview({ completed: tl.reps, reps: repRows, deeperIsLower: false }).text;
  // After the set review (18 Dec 2026 fix): the review replaced this line and dropped what else this session saved.
  if (live?.sets?.length) $('#sCompare').textContent += ` Also saved this session: ${live.sets.join(', ')} reps.`;
  const L = 2 * Math.PI * 50;
  $('#scoreRing').innerHTML = `<circle cx="60" cy="60" r="50" fill="none" style="stroke:var(--surface-2)" stroke-width="11"/><circle cx="60" cy="60" r="50" fill="none" stroke="url(#zoneStroke)" stroke-width="11" stroke-linecap="round" stroke-dasharray="${L}" stroke-dashoffset="${L * (1 - score / 100)}" transform="rotate(-90 60 60)"/><text x="60" y="64" text-anchor="middle" style="fill:var(--text)" font-family="Archivo, sans-serif" font-weight="800" font-size="26">${formHidden ? '–' : score + '%'}</text><text x="60" y="81" text-anchor="middle" style="fill:var(--muted)" font-family="Figtree, sans-serif" font-size="10">${formHidden ? `${tl.judged} of ${tl.reps} assessed` : 'form score'}</text>`;
  $('#scoreRing').setAttribute('aria-label', formHidden ? `Form score hidden: ${assessedLine(tl.judged, tl.reps)}` : `Form score ${score} percent${!hold && tl.notJudged ? `, ${assessedLine(tl.judged, tl.reps)}` : ''}`);
  const top = faults[0]?.rule;
  // What the camera found, each with its fix, highlighted above everything else.
  const feetNote = !hold && engine?.feetUnseenReps ? `<li class="fchip p0"><span class="fchip-k">? Not checked</span><b>Heels</b><span class="fchip-n">${engine.feetUnseenReps} rep${engine.feetUnseenReps === 1 ? '' : 's'}</span><span class="fchip-fix">I couldn't see your feet. Keep them in the picture, side-on.</span></li>` : '';
  const judgeNote = !hold && tl.notJudged ? `<li class="fchip p0"><span class="fchip-k">? Not judged</span><b>${tl.notJudged} rep${tl.notJudged === 1 ? '' : 's'}</b><span class="fchip-fix">Counted, but a joint was hidden at the key moment, so they are neither clean nor faulty. Check the camera set-up.</span></li>` : '';
  const chips = (reps ? faultChips(ex, tally) : '') + feetNote + judgeNote;
  $('#sFaults').innerHTML = chips; $('#sFaultsBox').hidden = !chips;
  $('#sFocusBox').hidden = !reps;
  // 23 Dec 2026 (master brief 12 E, E08 to E10): no praise over reps the camera did not judge. tl.judged and tl.notJudged come from the same tally the score uses.
  $('#sFocus').textContent = top ? top.cue : hold || (tl?.judged && !tl?.notJudged) ? 'Nothing to fix. Same again next set.' : tl?.judged ? `Nothing to fix in the ${tl.judged} rep${tl.judged === 1 ? '' : 's'} I could judge. ${tl.notJudged} not judged.` : 'I could not judge these reps, so there is no form feedback. Check the camera set-up.';
  $('#sWhy').textContent = top ? top.why : '';
  $('#romBars').innerHTML = roms.map(r => `<i class="${r.clean ? '' : 'f'}" style="height:${rs.best ? Math.max(6, r.rom / rs.best * 100) : 0}%" title="${Math.round(r.rom)}°"></i>`).join('');
  $('#romNote').textContent = roms.length ? (rs.partial ? `${rs.partial} rep${rs.partial > 1 ? 's were' : ' was'} short of your full range (under 85% of your best ${Math.round(rs.best)}°).` : `${tl?.notJudged ? 'Every rep I could measure hit full range' : 'Every rep hit full range'}. Best ${Math.round(rs.best)}°.${tl?.notJudged ? ` ${tl.notJudged} not judged.` : ''}`) : 'No reps yet.';
  const driftTxt = ['squat', 'rdl'].includes(ex.patternKey) ? `<span>Bar / hip path drift</span><span class="${drift > .25 ? 'hot' : 'ok'}">${Math.round(drift * 100)}% of torso</span>` : '';
  $('#sTable').innerHTML = `<span>Lowering time</span><span>${avg('ecc')} s</span><span>Lifting time</span><span>${avg('con')} s</span>
    <span>Slowing down by the end</span><span class="${vl >= .3 ? 'hot' : ''}">${Math.round(vl * 100)}%</span>${moveFlag('videoRir') ? `<span>Reps left in the tank</span><span>${tempo.length >= 3 ? estimateRIR(vl) : '–'}</span>` : ''}${driftTxt}`;
  try { renderLiftFix(ex, reps, tally, drift); } catch (e) { console.warn('lift fix', e); }
  renderVBT(ex, reps);
  renderSetReward({ reps, good, hold, demo: live?.source === 'demo' });
  recorder2.finish({ reps, good, faults: tally });
  const rest = restSeconds(ex.patternKey, vl); restLeft = rest; restTotal = rest; drawRest();
  $('#restWhy').textContent = vl >= .3 ? 'Longer, because you went close to failure' : 'Recovery for the next set';
  $('#restCard').hidden = !reps;

  lastSet = null;
  const weighted = WEIGHTED.includes(LIB[exKey]?.equipment), last = lastLoad(S.sessions, exKey);
  $('#repFix').hidden = !reps || !!hold;
  $('#kgWrap').hidden = !reps || !weighted;
  const typed = loadNow(exKey), preKg = typed ? prog.fromUnit(typed, unit()) : live?.rx?.kg || last?.kg;
  $('#setKg').value = preKg ? +prog.toUnit(preKg, unit()).toFixed(2) : '';
  $('#sNext').hidden = true;
  $('#sLast').textContent = last ? `Last time: ${prog.fmtW(last.kg, unit())} × ${last.reps}` : '';
  if (reps) {
    const kg = weighted && parseFloat($('#setKg').value) > 0 ? prog.fromUnit(parseFloat($('#setKg').value), unit()) : undefined;
    const rx = live?.rx;
    S.sessions.push(lastSet = { ...activeStamp(), at: Date.now(), ex: exKey, name: ex.name, reps, good, faults: tally, vl, tempo, roms: roms.map(r => Math.round(r.rom)), kg, demo: live?.source === 'demo' || undefined,
      unsure: tl.notJudged || undefined, checks: Object.keys(engine?.checkTally || {}).length ? engine.checkTally : undefined, view: engine?.view, vis: live?.visN ? Math.round(live.visSum / live.visN * 100) / 100 : undefined,
      formModel: engine?.modelLog?.length ? engine.modelLog : undefined, // model and rules per rep (js/rehab-model.js)
      ...(rx ? { target: rx.reps, mode: rx.mode === 'wave' ? 'wave' : undefined, wave: rx.day, rxKg: rx.kg, planSets: plannedSets(exKey) } : {}) }); // planSets: the day's agreed sets (review T02)
    logProgramDay(exKey);
    try { wlUI.update(); } catch (e) { console.warn('weak links', e); }
    if (live?.source !== 'demo') try { bsUI.afterSet(); } catch (e) { console.warn('bioscan', e); }
    // This lifter's usual full range (median of recent clean reps), for catching sets of half reps next time.
    if (live?.source !== 'demo') { const clean = roms.filter(r => r.clean).map(r => r.rom); if (clean.length >= 3) { const sorted = clean.sort((a, b) => a - b), med = sorted[sorted.length >> 1]; S.romTyp ||= {}; S.romTyp[exKey] = Math.round(S.romTyp[exKey] ? S.romTyp[exKey] * 0.7 + med * 0.3 : med); } }
    showWasRight({ at: lastSet.at, ex: exKey, counted: reps, cue: top?.id || null, view: engine?.view, vis: lastSet.vis, unsure: engine?.unsureReps || 0, demo: live?.source === 'demo' });
    showNext(); setTimeout(() => syncNow?.(), 2000);
    persist();
    const better = prevScore != null && score > prevScore ? ` Your form score is up from ${prevScore} to ${score} percent.` : '';
    say(`Set done. ${reps} reps, ${good} clean.${better} ${top ? 'One thing for next set: ' + top.cue : hold || (tl?.judged && !tl?.notJudged) ? 'Great form. Keep it up.' : tl?.judged ? `No fault in the ${tl.judged} I could judge.` : 'I could not judge your form this set.'}`, { id: 'summary_' + Date.now(), priority: 'high' });
  }
  if (reps) { stopRest(); $('#restBtn').click(); } // rest starts by itself
  showFlowNext();
  const pb = $('#playback'); pb.hidden = true;
  const marks = live?.marks || [], fm = $('#faultMarks'); fm.hidden = true;
  if (wasRec) setTimeout(() => {
    if (!chunks.length) return; pb.src = URL.createObjectURL(new Blob(chunks, { type: chunks[0].type || 'video/webm' })); pb.hidden = false;
    if (marks.length) {
      const mmss = x => `${Math.floor(x / 60)}:${String(Math.floor(x % 60)).padStart(2, '0')}`;
      fm.innerHTML = `<span class="eyebrow">Watch it back · ${marks.filter(m => !m.ok).length} correction${marks.filter(m => !m.ok).length === 1 ? '' : 's'}</span>` +
        marks.map(m => `<button type="button" class="${m.ok ? 'ok' : ''}" data-seek="${m.t}"><span class="data">${mmss(m.t)}</span><span><b>${esc(m.label)}</b>${m.fix ? `<br><span class="muted small">${esc(m.fix)}</span>` : ''}</span></button>`).join('');
      fm.hidden = false;
      fm.onclick = e => { const b = e.target.closest('[data-seek]'); if (!b) return; pb.currentTime = Math.max(0, +b.dataset.seek - 1.5); pb.play(); pb.scrollIntoView({ block: 'center', behavior: 'smooth' }); };
    }
  }, 400);
  live = null;
}

// The last set's skeleton frames for "Watch replay" (memory only; dropped with the set summary).
let setPose = null, setPoseViewer = null;
/* Rehab camera checks in 3D (anatomyViewer, off; 15 Dec 2026): each check's skeleton points stay in memory for this
   movement check only, keyed "test|side", and are dropped when the plan opens or a new check starts. No video, and
   nothing written to storage. The view draws the angle the check measured (romInspect); it measures nothing. */
const romPoses = new Map(), romViewers = [];
// mirrored: recorded on the selfie camera, so the replay is shown as the person saw themselves (display only).
function keepRomPose(test, side, frames, view, mirrored = $('#viewport')?.classList.contains('mirror') || false) { romPoses.set(`${test}|${side || ''}`, { frames, view: view === 'front' ? 'front' : 'side', mirrored }); }
function dropRomPoses() { romPoses.clear(); while (romViewers.length) try { romViewers.pop().destroy(); } catch {} }
async function mountRomView(box, key, rec) {
  const P = romPoses.get(key); if (!P || box.dataset.on) return;
  box.dataset.on = '1'; box.hidden = false;
  const [ui, K] = await Promise.all([import('./move-ui.js'), import('./skeleton3d.js')]);
  ui.ensureCss(document);
  let skeleton = null, bodyScale = null;
  try { skeleton = await K.loadSkeleton(); bodyScale = K.scaleFromBody(skeleton.manifest, S.profile?.body?.ok ? S.profile.body : null); } catch { skeleton = null; }
  if (!romPoses.has(key)) return; // the screen was left while the bones loaded
  box.insertAdjacentHTML('afterbegin', '<p class="muted small" style="margin:6px 0">Your skeleton from this check, held in this phone’s memory until your plan opens or you finish. No video is kept and nothing is saved.</p>');
  const host = document.createElement('div'); box.appendChild(host);
  romViewers.push(ui.mountViewer(host, P.frames, { recordedView: P.view, skeleton, bodyScale, inspect: ui.romInspect(rec.test, { ...rec, units: rec.units || ROM_TESTS[rec.test]?.unit }, { frames: P.frames }), mirrored: P.mirrored, reduceMotion: matchMedia('(prefers-reduced-motion: reduce)').matches }));
}
function dropSetPose() {
  setPose = null; try { setPoseViewer?.destroy(); } catch {} setPoseViewer = null;
  const b = document.getElementById('sReplayBox'); if (b) { b.hidden = true; document.getElementById('sReplay').innerHTML = ''; }
}
async function openSetReplay() {
  if (!setPose) return;
  const ui = await import('./move-ui.js'), box = $('#sReplay');
  box.hidden = false;
  // The anatomical 3D skeleton (local files, about 4.7 MB, kept offline after first use); the 2D drawing if it can't load.
  let skeleton = null;
  try { skeleton = await (await import('./skeleton3d.js')).loadSkeleton(); } catch { skeleton = null; }
  if (!setPose) return; // the summary was left while the bones loaded
  let bodyScale = null; // the scan's (or tape's) proportions draw the bones; display only, never a measurement
  if (skeleton) try { bodyScale = (await import('./skeleton3d.js')).scaleFromBody(skeleton.manifest, S.profile?.body?.ok ? S.profile.body : null); } catch { bodyScale = null; }
  if (!setPose) return;
  if (!setPoseViewer) setPoseViewer = ui.mountViewer(box, setPose.frames, { recordedView: setPose.view, skeleton, bodyScale, inspect: setPose.inspect, muscles: setPose.muscles, movement: setPose.movement, mirrored: setPose.mirrored, reduceMotion: matchMedia('(prefers-reduced-motion: reduce)').matches });
  $('#sReplayBtn').hidden = true;
}
function stopLive() {
  cancelAnimationFrame(raf);
  arEnd(live);
  if (recorder && recorder.state !== 'inactive') recorder.stop();
  stream?.getTracks().forEach(t => t.stop()); stream = null;
  const v = $('#video'); v.pause();
  $('#countdown').hidden = true;
  if (live) live.done = true;
}

/* ---------- ARKit live 3D tracking (js/arlive.js, ios/App/App/ARBodyLivePlugin.swift) ----------
   pickTracker reads js/tracker-table.js: standing full-body lifts, jumps, sprints and athlete tests open in ARKit 3D on a
   supported iPhone (rear camera); everything else, and any phone without it, keeps the standard tracker. If ARKit loses
   the body for more than a second, fails, or the phone gets hot, the set carries on with the standard tracker. */
let facingChosen = false; // the person tapped Flip camera: their choice of camera wins over the 3D default
async function arBegin(mode, ex) {
  const me = live, support = await AR.arSupport();
  const pick = AR.pickTracker({ mode, ex: ex ? { ...ex, id: exKey } : null, romId: mode === 'rom' ? TEST.rom?.romId : null, source: 'camera',
    facing: facingChosen ? facing : 'environment', support, prefs: S.prefs });
  me.tracker = pick; recorder2.meta.tracker = pick.tracker; recorder2.meta.trackerWhy = pick.reason;
  if (pick.tracker !== 'arkit') return false;
  const ar = new AR.ArSession(), cmp = AR.compareOn();
  document.documentElement.classList.add('ar-live'); $('#video').hidden = true;
  try { await ar.start(AR.rectOf($('#viewport')), { rate: mode === 'form' ? 30 : 60, images: cmp }); }
  catch (e) {
    console.warn('[arlive] start failed', e?.message || e); await ar.stop();
    document.documentElement.classList.remove('ar-live'); $('#video').hidden = false;
    me.tracker = { tracker: 'standard', reason: 'start-failed' }; recorder2.meta.tracker = 'standard'; return false;
  }
  if (live !== me || me.done) { await ar.stop(); document.documentElement.classList.remove('ar-live'); return true; }
  facing = 'environment'; me.ar = ar; me.lidar = !!support.lidar; $('#calBtn').hidden = true; // plate calibration needs the video picture
  if (cmp) { // testing: the standard tracker runs on small copies of the same camera picture
    me.cmp = new AR.CompareLog({ mode, exercise: exKey || null });
    me.model = me.mode === 'form' ? liveModelName() : 'full';
    getVideoLandmarker(me.model).then(lm => { me.cmpLm = lm; }).catch(() => {});
    ar.onImage = im => arCompareImage(me, im);
  }
  return true;
}
function arCanvas(canvas) {
  const r = $('#viewport').getBoundingClientRect(), k = Math.min(2, devicePixelRatio || 1), w = Math.round(r.width * k), h = Math.round(r.height * k);
  if (w && h && (canvas.width !== w || canvas.height !== h)) { canvas.width = w; canvas.height = h; live.ar?.setRect(AR.rectOf($('#viewport'))); }
}
function arExtras(px, f, t) {
  const me = live;
  // Bar speed scale from the leg length, once (a plate calibration still wins).
  if (S.profile.legs && !me.mPerPx && me.seen === 20) me.mPerPx = AR.metresPerPixel(px, f.j, S.profile.legs);
  // LiDAR iPhones: measure thigh and shank once, keep them on the profile.
  if (me.lidar && !S.profile.legs && !me.legAsked && me.seen >= 30) {
    me.legAsked = true;
    me.ar.measureLegs(45).then(m => { if (AR.validLegs(m)) { S.profile.legs = AR.legsRecord(m); persist(); console.log('[arlive] legs measured'); } }).catch(e => console.warn('[arlive] legs', e?.message || e));
  }
  me.cmp?.pushAr(t, px);
}
async function arCompareImage(me, im) {
  if (live !== me || me.done || !me.cmpLm || me.cmpBusy || !me.ar) return;
  me.cmpBusy = true;
  try {
    const img = new Image(); img.src = 'data:image/jpeg;base64,' + im.data; await img.decode();
    me.cmpTs = Math.max((me.cmpTs || 0) + 1, Math.round(performance.now()));
    const raw = me.cmpLm.detectForVideo(img, me.cmpTs)?.landmarks?.[0];
    if (raw && me.cmp) me.cmp.pushStd(im.t + (me.ar?.off ?? 0), toPx(raw, im.w, im.h));
  } catch (e) { console.warn('[arlive] compare', e?.message || e); }
  me.cmpBusy = false;
}
function arEnd(me) {
  if (!me) return;
  if (me.cmp) { AR.saveCompare(me.cmp); me.cmp = null; }
  if (me.ar) { const ar = me.ar; me.ar = null; recorder2.meta.thermal = ar.thermalLog; ar.stop(); }
  document.documentElement.classList.remove('ar-live');
}
// Tracking lost, session failed or the phone is hot: the set carries on with the standard tracker, one short line.
async function arFallback(why) {
  const me = live; if (!me?.ar) return;
  console.log('[arlive] fallback:', why);
  recorder2.meta.trackerFallback = why; me.tracker = { tracker: 'standard', reason: why };
  arEnd(me);
  if (live !== me || me.done) return;
  const line = AR.FALLBACK_LINE[why] || AR.FALLBACK_LINE.failed;
  $('#status').textContent = line; setTimeout(() => { if ($('#status').textContent === line) $('#status').textContent = ''; }, 3500);
  try {
    const video = $('#video'); video.hidden = false;
    const want = { width: { ideal: me.mode === 'form' ? 1280 : 1920 }, height: { ideal: me.mode === 'form' ? 720 : 1080 }, frameRate: { ideal: me.mode === 'form' ? 30 : 60 } };
    try { stream = await navigator.mediaDevices.getUserMedia({ video: { ...want, facingMode: { exact: 'environment' } }, audio: false }); }
    catch { stream = await navigator.mediaDevices.getUserMedia({ video: { ...want, facingMode: 'environment' }, audio: false }); }
    if (live !== me || me.done) { stream.getTracks().forEach(x => x.stop()); return; }
    video.removeAttribute('src'); video.srcObject = stream; await video.play(); watchVideoFrames(video);
    me.model = me.mode === 'form' ? liveModelName() : 'full';
    me.lm = await getVideoLandmarker(me.model);
  } catch (e) { console.warn(e); $('#status').textContent = noWebGL(e) ? NO_WEBGL : 'Camera blocked. Allow camera access, then try again.'; }
}
document.addEventListener('visibilitychange', () => live?.ar?.visible(!document.hidden));
addEventListener('pagehide', () => { if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; } }); // never leave the camera on when the page goes away

const showAngles = () => { try { return localStorage.getItem('qk_angles') === '1'; } catch { return false; } };
$('#readout').hidden = !showAngles();
$('#anglesBtn').onclick = () => { const on = !showAngles(); try { localStorage.setItem('qk_angles', on ? '1' : '0'); } catch {} $('#readout').hidden = !on; $('#anglesBtn').textContent = on ? 'Hide angles' : 'Angles'; };
$('#anglesBtn').textContent = showAngles() ? 'Hide angles' : 'Angles';
// "Count from here": the lifter really did move; the place they are in now becomes the spot for the rest of the set.
$('#liveNoteBtn').onclick = () => { engine?.rehome?.(); liveNote(''); };
$('#endLive').onclick = () => { if (!live) return; ['gait', 'jump', 'sls', 'rom', 'land', 'bowl', 'bodymap', ...COMBINE_MODES].includes(live.mode) ? finishTest() : endSet(); };
// Switching cameras: let go of the old one fully before opening the other (an iPhone can return a black picture otherwise).
$('#flipCam').onclick = () => { const m = live?.mode || 'form'; live && (live.done = true); facingChosen = true; facing = facing === 'user' ? 'environment' : 'user'; stopLive(); live = null; const v = $('#video'); v.srcObject = null; setTimeout(() => startLive({ mode: m, source: 'camera' }), 400); };
// A form check started from today's workout returns to that workout, not Home.
let camFromWork = false;
$('#doneBtn').onclick = () => {
  // Set done never leaves training (QK, 2026-12-09: "ticking done set takes me to Home"): back to the open workout,
  // else the Training screen underneath.
  const back = wl && !wl.done && wl.day === todayKey() && (camFromWork || $('#workout').classList.contains('on')); camFromWork = false;
  stopRest(); dropSetPose(); $('#summary').hidden = true;
  // 14 Dec 2026 (QK): the list opened at the top after a form check; it now comes back to the exercise he is on.
  if (back) { tab('workout'); renderWorkLog(); return wlFocus(exKey); }
  flow = null; keepAwake(false);
  const under = $('.screen.on')?.id; tab(under && under !== 'workout' && hubOf(under) === 'train' ? under : 'train'); renderToday();
};
// After a camera set the phone is already placed, so the next set starts straight away.
$('#sReplayBtn').onclick = () => openSetReplay().catch(e => toast('Replay could not open: ' + e.message));
$('#nextSet').onclick = () => { if (flow) return nextInFlow(); stopRest(); dropSetPose(); $('#summary').hidden = true; if (lastSource === 'camera' && curEx()) startLive({ mode: 'form', source: 'camera' }); else openSetup(exKey); };
// Fix a miscount. The form score then leaves this set out, because the camera didn't see the added reps.
function fixReps(d) {
  if (!lastSet) return;
  lastSet.reps = Math.max(1, lastSet.reps + d); lastSet.good = Math.min(lastSet.good, lastSet.reps); lastSet.edited = true; lastSet.editedAt = Date.now(); // when, for two-phone edits (js/setsync.js)
  if (wasRight && wasRight.at === lastSet.at) { wasRight.verdict = 'count'; wasRight.reps = lastSet.reps; if (!wasRight.demo) acc.saveLabel(S, acc.makeLabel(wasRight)); }
  $('#sReps').textContent = lastSet.reps; $('#sCompare').textContent = 'Count corrected. This set is left out of your form score.';
  // 26 Dec 2026 (audit M17): the camera's clean count, score, medal and range notes were for its own count, so they go.
  $('#sClean').textContent = 'count corrected by you'; $('#sReward').hidden = true; $('#romNote').textContent = 'These bars are the reps the camera saw, before you corrected the count.';
  const ring = $('#scoreRing'), txt = ring.querySelector('text'), arc = ring.querySelectorAll('circle')[1];
  if (txt) txt.textContent = '–';
  if (arc) arc.setAttribute('stroke-dashoffset', arc.getAttribute('stroke-dasharray'));
  ring.setAttribute('aria-label', 'Form score hidden: you corrected the count');
  persist(); setCorrected();
}
// 26 Dec 2026 (audit M18): reps or weight changed after the set: the next target is worked out again from the corrected set.
// A weight picked for the next set belonged to the old numbers, so it is dropped; her answer about spare reps is kept.
function setCorrected() {
  if (lastSet.nextLoad) { lastSet.nextLoad = undefined; persist(); }
  if (lastSet.kg > 0) setLoad(lastSet.ex, lastSet.kg);
  curRxFor = null; // the next set asks for its target again
  showNext({ corrected: true });
}
$('#repMinus').onclick = () => fixReps(-1);
$('#repPlus').onclick = () => fixReps(1);
$('#setKg').onchange = e => { if (!lastSet) return; const v = parseFloat(e.target.value); lastSet.kg = v > 0 ? prog.fromUnit(v, unit()) : undefined; lastSet.editedAt = Date.now(); persist(); setCorrected(); };

let restLeft = 120, restTotal = 120, restTimer = null;
function drawRest() { $('#restClock').textContent = `${Math.floor(restLeft / 60)}:${String(restLeft % 60).padStart(2, '0')}`; $('#restArc').style.strokeDashoffset = 201 * (1 - restLeft / restTotal); }
function stopRest() { if (restTimer) RA.endRest(); clearInterval(restTimer); restTimer = null; $('#restBtn').textContent = 'Start'; }
$('#restBtn').onclick = () => {
  if (restTimer) return stopRest();
  $('#restBtn').textContent = 'Pause';
  RA.startRest(restLeft, { exercise: LIB[exKey]?.name || 'Rest' }); // lock screen and Dynamic Island (iPhone)
  restTimer = setInterval(() => {
    restLeft = Math.max(0, restLeft - 1); drawRest();
    if (restLeft === 10) say('Ten seconds. Get set up.', { id: 'rest10', event: 'rest10_' + Date.now(), priority: 'high' });
    // Rest over: say so, then wait. The next set starts only when they tap (QK, 2026-12-02: looking at the graph, the
    // timer ended and it jumped to the next set; some people want 3 minutes).
    if (restLeft === 0) { stopRest(); restLeft = restTotal; drawRest(); $('#restBtn').textContent = 'Rest more';
      if (flow && !$('#summary').hidden && $('#flowNext')) { const eb = $('#flowNext .eyebrow'); if (eb) eb.textContent = 'Up next · rest is over, go when ready'; }
      say('Rest over. Go when you\'re ready.', { id: 'rest0', event: 'rest0_' + Date.now(), priority: 'high' }); }
  }, 1000);
};

/* ---------- Tempo coach (voice-only, no camera) ---------- */
// Used where a phone camera can't judge the movement. QK paces a controlled tempo
// (3 s lowering, 1 s pause, 1 s lifting) or times a hold — no form score is invented.
function startGuided() {
  if (rehabStopGuard()) return; // 25 Dec 2026 (requirement 11): a voice-paced set is exercise too; it had no check of its own
  if (holdGuard()) return; // 25 Dec 2026: the voice-guided set starts here without the camera, so it needs the same check
  if (runItemGuard(exKey)) return;
  if (rehabExerciseGuard(exKey)) return; // 25 Dec 2026 (Injury & Recovery brief 05 B1): this exercise, by name, against the plan as it is now
  try { if (IRC.exerciseHeld(S, exKey)) return void toast(IRC.HELD_EXERCISE); } catch (e) { console.warn('limits', e); }
  const item = rxItem(exKey), mode = coachOf(item), dose = sessionCap.withDose(item, (dayItems() || []).find(x => x[0] === exKey)); // today's minutes or rounds, as the intro line says; rxItem: the rehab row's own seconds and cue
  const target = mode === 'hold' ? item.hold || 10 : mode === 'timer' ? (dose.mins || 20) * 60 : mode === 'intervals' ? dose.rounds : mode === 'stopwatch' ? 0 : item.reps || 10;
  $('#setup').hidden = true; dropSetPose(); $('#summary').hidden = true; $('#live').hidden = false;
  live = { mode: 'guided', coach: mode, source: 'voice', done: false, reps: 0, secs: 0, timers: [], target };
  $('#formMeters').hidden = true; $('#gaitMeters').hidden = true; $('#repBig').hidden = false; $('#cueHint').hidden = true; $('#detectChip').hidden = true;
  $('#flipCam').hidden = true; $('#readout').innerHTML = ''; $('#status').textContent = ''; $('#recBadge').hidden = true;
  $('#video').hidden = true; const c = $('#overlay'); c.getContext('2d').clearRect(0, 0, c.width, c.height);
  $('#tempoRing').hidden = false; $('#tempoWord').textContent = 'Get set';
  $('#liveEyebrow').textContent = item.name; $('#liveTitle').textContent = COACH[mode].title;
  $('#endLive').textContent = mode === 'stopwatch' ? 'Finish' : 'End';
  say(`${item.name}. ${item.guide}`, { id: 'guide_' + Date.now(), priority: 'high' });
  const T = (fn, ms) => live.timers.push(setTimeout(() => { if (live && !live.done) fn(); }, ms));
  const word = w => { $('#tempoWord').textContent = w; };
  const big = (v, lbl) => { $('#repNum').textContent = v; $('#repLbl').textContent = lbl; };

  if (mode === 'hold') {
    let left = target; big(target, 'seconds left');
    T(function tick() {
      if (left === target) { word('Hold'); say('Go. Hold it.', { id: 'hold_go', priority: 'high' }); }
      $('#repNum').textContent = left; live.reps = target - left;
      if (left === Math.floor(target / 2)) say('Halfway. Breathe.', { id: 'hold_half', priority: 'high' });
      if (left === 10 && target > 15) say('Ten seconds left.', { id: 'hold_10', priority: 'high' });
      if (left <= 3 && left > 0) say(String(left), { priority: 'low' });
      if (left === 0) { live.reps = target; return endGuided(); }
      left--; T(tick, 1000);
    }, 5000);
  } else if (mode === 'timer') {
    // A session timer: time left on screen, a voice update every 5 minutes and for the last minute.
    let left = target; big(mmss(left), 'left');
    T(function tick() {
      if (left === target) { word('Go'); say('Go. Settle into your pace.', { id: 'timer_go', priority: 'high' }); }
      $('#repNum').textContent = mmss(left); live.secs = target - left;
      const m = left / 60;
      if (left !== target && left % 300 === 0 && left > 60) say(`${m} minutes left.`, { id: 'timer_' + left, priority: 'high' });
      if (left === Math.floor(target / 2) && target >= 600) say('Halfway.', { id: 'timer_half', priority: 'high' });
      if (left === 60) say('Last minute.', { id: 'timer_60', priority: 'high' });
      if (left === 0) { live.secs = target; return endGuided(); }
      left--; T(tick, 1000);
    }, 4000);
  } else if (mode === 'intervals') {
    // Work / rest rounds, with "Go", "Rest" and a 3-2-1 before each switch.
    let round = 0, phase = 'rest', left = 4; big('1', `of ${target} rounds`);
    T(function tick() {
      if (left <= 3 && left > 0) say(String(left), { priority: 'low' });
      if (left === 0) {
        if (phase === 'rest') {
          if (round >= target) { live.reps = round; return endGuided(); }
          round++; phase = 'work'; left = item.work; word('Go'); say(round === target ? 'Last round. Go!' : 'Go!', { id: 'int_go_' + round, priority: 'now' });
        } else {
          phase = 'rest'; left = item.rest; word('Rest'); live.reps = round;
          if (round >= target) { left = 0; return endGuided(); }
          say(`Rest. ${target - round} to go.`, { id: 'int_rest_' + round, priority: 'now' });
        }
        $('#repNum').textContent = round;
      }
      $('#tempoWord').textContent = `${phase === 'work' ? 'Go' : 'Rest'} ${mmss(left)}`;
      live.secs += phase === 'work' ? 1 : 0; left--; T(tick, 1000);
    }, 1000);
  } else if (mode === 'stopwatch') {
    // Counts up until the lifter taps Finish; the time is what gets saved.
    big('0:00', 'time');
    T(() => { word('Go'); say('Three, two, one, go!', { id: 'sw_go', priority: 'now' }); live.t0 = performance.now();
      T(function tick() { live.secs = Math.round((performance.now() - live.t0) / 1000); $('#repNum').textContent = mmss(live.secs);
        if (live.secs && live.secs % 60 === 0) say(`${live.secs / 60} minute${live.secs > 60 ? 's' : ''}.`, { id: 'sw_' + live.secs, priority: 'low' });
        T(tick, 1000); }, 1000); }, 3000);
  } else if (mode === 'explosive' || mode === 'mobility') {
    // Explosive: "Set", then "Go", with time to reset fully between reps. Mobility: slow counted reps.
    const gap = (item.gap || (mode === 'mobility' ? 3 : 5)) * 1000; big(0, `of ${target} reps`);
    const rep = () => {
      if (mode === 'explosive') { word('Set'); T(() => { word('Go!'); say('Go!', { priority: 'now' }); }, 1200); }
      else word(item.kind === 'pilates' ? 'Control' : 'Reach');
      T(() => {
        live.reps++; $('#repNum').textContent = live.reps;
        if (mode === 'mobility') say(String(live.reps), { priority: 'low' });
        if (live.reps >= target) T(endGuided, 900); else { word('Reset'); T(rep, mode === 'explosive' ? gap - 1200 : 400); }
      }, mode === 'explosive' ? 1700 : gap);
    };
    T(rep, 4000);
  } else {
    big(0, `of ${target} reps`);
    const rep = () => {
      word('Down'); say('Down', { priority: 'low' });
      T(() => word('2'), 1000); T(() => word('3'), 2000);
      T(() => word('Pause'), 3000);
      T(() => { word('Up'); say('Up', { priority: 'low' }); }, 4000);
      T(() => {
        live.reps++; $('#repNum').textContent = live.reps;
        say(live.reps === target - 2 ? 'Two more. Stay controlled.' : String(live.reps), { priority: live.reps === target - 2 ? 'high' : 'low' });
        if (live.reps >= target) T(endGuided, 900); else T(rep, 1000);
      }, 5000);
    };
    T(rep, 5000);
  }
}

function endGuided() {
  if (!live) return;
  live.timers.forEach(clearTimeout);
  const item = LIB[exKey], reps = live.reps, secs = live.secs, mode = live.coach, hold = mode === 'hold', timed = mode === 'timer' || mode === 'stopwatch';
  stopLive(); live = null;
  $('#live').hidden = true; $('#tempoRing').hidden = true; $('#summary').hidden = false;
  $('#sumEyebrow').textContent = `${item.name} · set ${setsToday(exKey) + 1}`;
  $('#scoreRing').hidden = true; $('#romBars').parentElement.hidden = true; $('#sTable').hidden = true;
  $('#sReps').textContent = timed ? mmss(secs) : hold ? `${reps} s` : reps;
  $('#sClean').textContent = timed ? (mode === 'stopwatch' ? 'your time' : 'time done') : mode === 'intervals' ? `rounds · ${mmss(secs)} of work` : 'coached by voice';
  const prevTime = mode === 'stopwatch' ? [...S.sessions].reverse().find(x => x.ex === exKey && x.secs) : null;
  $('#sCompare').textContent = prevTime ? (secs < prevTime.secs ? `${mmss(prevTime.secs - secs)} faster than last time (${mmss(prevTime.secs)}).` : `Last time: ${mmss(prevTime.secs)}.`) : 'Voice-coached. No camera form score for this one.';
  $('#sFocusBox').hidden = false; $('#sFocus').textContent = item.guide; $('#sWhy').textContent = '';
  restLeft = restTotal = item.muscles.includes('Full body') || ['Quads', 'Hamstrings', 'Back', 'Chest'].includes(item.muscles[0]) ? 120 : 75; drawRest();
  $('#restWhy').textContent = 'Recovery for the next set'; $('#restCard').hidden = !reps || timed || mode === 'intervals';
  $('#playback').hidden = true;
  const done = timed ? secs >= 10 : reps > 0;
  if (done) { S.sessions.push({ ...activeStamp(), at: Date.now(), ex: exKey, name: item.name, reps: timed ? 0 : reps, secs: secs || undefined, good: 0, guided: true, kind: item.kind }); persist(); logProgramDay(exKey); }
  say(!done ? 'Ended.' : timed ? `Done. ${Math.floor(secs / 60)} minutes ${secs % 60} seconds.` : mode === 'intervals' ? `Done. ${reps} rounds. Great work.` : `Set done. ${hold ? reps + ' seconds' : reps + ' reps'}. Nice work.`, { id: 'gsum_' + Date.now(), priority: 'high' });
  // In a workout, rest runs by itself (when there's rest) and QK moves on; otherwise show what's next.
  if (flow) { showFlowNext(); if (done && !$('#restCard').hidden) { stopRest(); $('#restBtn').click(); } }
}

/* ---------- Movement tests: gait, jump, single-leg squat ---------- */
let gaitMode = 'walk', testMode = 'gait';
// What QK says and shows for each body-map step.
const BM_STEP = {
  stand: ['', 'Stand still, side-on'],
  toes: ['Rise up onto your toes as high as you can, and hold.', 'Up on your toes'],
  squat: ['Now three slow squats. As deep as is comfortable, heels down.', '3 slow squats'],
  reach: ['Stand tall and reach both arms straight up, as high as you can.', 'Arms overhead'],
  hinge: ['Soft knees. Slide your hands down your thighs as far as you can with a flat back, then stand. Twice.', '2 slow hinges'],
  face: ['Now turn and face me. Stand still.', 'Face the camera'],
  arms: ['Raise your arms out to the sides and up, as high as you can.', 'Arms out and up'],
  fsquat: ['Two more slow squats, facing me.', '2 slow squats, facing me'],
};
const TEST = {
  gait: { secs: 10, label: 'Record 10 seconds', minFps: 25, view: null, intro: () => gaitMode === 'run' ? 'Start running at an easy pace. Recording starts after the countdown.' : 'Walk naturally. Recording starts after the countdown.' },
  jump: { secs: 15, label: 'Record jumps (15 s)', minFps: 50, view: 'side', intro: () => 'Hands on hips. Stand still for a second, then jump as high as you can. Three jumps with a short rest.' },
  bodymap: { secs: 62, label: 'Biomechanics Scan', minFps: 15, view: null, intro: () => 'Let\'s map your body. Stand side-on to me, whole body in view, arms by your sides, and stay still.',
    // [seconds, step]. The demo athlete runs a faster timeline (BODYMAP_DEMO_STEPS in demo.js).
    steps: demo => demo ? BODYMAP_DEMO_STEPS : [[0, 'stand'], [5, 'toes'], [10, 'squat'], [25, 'reach'], [31, 'hinge'], [41, 'face'], [45, 'arms'], [51, 'fsquat']] },
  sls: { secs: 30, label: 'Record knee test (30 s)', minFps: 25, view: 'front', intro: () => 'Stand on your left leg and do five slow squats.' },
  land: { secs: 12, label: 'Record 3 landings (12 s)', minFps: 25, view: 'front', intro: () => 'Step onto the box. Step off and land on both feet. Three times.' },
  bowl: { secs: 8, label: 'Record a delivery (8 s)', minFps: 25, view: null, intro: () => 'Bowl when you\'re ready. Keep your whole body in frame.' },
  sprint: { secs: 6, label: 'Record a sprint (6 s)', minFps: 25, view: 'side', intro: () => 'Sprint through the picture after the countdown. Keep running past the phone.' }, // js/run-ui.js, js/sprint.js
  // Athlete Combine (js/combine/): tests and one-phone movement checks.
  ...Object.fromEntries(COMBINE_MODES.map(m => [m, { secs: combineSecs(m), minFps: combineMinFps(m), view: combineView(m), // the hop works facing the phone too
    intro: () => ({ c_cmj: 'Hands on hips. Stand still for a second, then jump as high as you can. Three jumps.', c_slHop: `On your ${live?.opts?.side === 'R' ? 'right' : 'left'} leg, hands on hips. Side-on with that leg nearest me, or facing me. Stand still, then jump straight up. Three jumps.`,
      c_hops: 'Hands on hips. Stand still for a second, then ten fast, high hops. As little time on the ground as you can.', c_nordic: 'Kneel upright, side-on to me. Lower forward as slowly as you can.' }[m] || combineIntro(m, live?.opts) || 'Go when you\'re ready. Keep your whole body in frame.') }])),
};
$$('[data-gmode]').forEach(b => b.onclick = () => { gaitMode = b.dataset.gmode; $$('[data-gmode]').forEach(x => x.classList.toggle('on', x === b)); });
$$('[data-test]').forEach(b => b.onclick = () => {
  testMode = b.dataset.test;
  $$('[data-test]').forEach(x => x.classList.toggle('on', x === b));
  $$('[data-panel]').forEach(p => p.hidden = p.dataset.panel !== testMode);
  $('#testLiveLbl').textContent = TEST[testMode].label;
  $('#gaitDemo').hidden = !DEMO || testMode !== 'gait';
  $('#gaitResult').hidden = true; renderTestHistory();
});
/* ---------- Map my body ---------- */
$('#bodyMapTile').onclick = () => S.profile.body?.ok ? showBodyMap(S.profile.body) : showBodyMapIntro();
function showBodyMapIntro() {
  openSheet(`<div><span class="eyebrow">Monthly · 1 minute · on camera</span><h2 class="display h2" id="rsheetTitle" style="margin-top:6px;font-size:1.3rem">Biomechanics Scan</h2></div>
    <p class="muted" style="margin:0">QK finds the joints and movement patterns to work on, reads them together with any sets you've filmed, and adds the right exercises to your plan. It also fits every exercise to <b>your</b> body: long thighs need more forward lean, tight hamstrings limit a hinge.</p>
    <ol class="steps"><li>Phone at hip height, 2–3 metres away. Whole body in view.</li><li>Side-on: stand still, rise onto your toes, 3 slow squats, reach overhead, 2 slow hinges.</li><li>Facing the camera: stand still, arms out and up, 2 slow squats. QK talks you through each step.</li><li>If you step out of view, the map pauses and carries on when you're back. Tap Stop to finish early: what was measured is kept.</li></ol>
    <button class="cta" type="button" data-bm="start">Start (1 min)</button>
    <div class="btn-row">${DEMO ? '<button class="ghost" type="button" data-bm="demo">Watch a demo</button>' : ''}<button class="ghost" type="button" data-bm="close">Not now</button></div>`);
}
function startBodyMap(demo) { closeSheet(); $('#setup').hidden = true; startLive({ mode: 'bodymap', source: demo ? 'demo' : 'camera' }); }
function renderBodyMapTile() {
  const b = S.profile.body;
  $('#bodyMapTitle').textContent = b?.ok ? 'Your Biomechanics Scan' : 'Biomechanics Scan';
  $('#bodyMapSub').textContent = b?.ok ? (b.v >= 2 ? `Scanned ${new Date(b.at).toLocaleDateString()}${BS.isDue(S) ? ' · your monthly scan is due' : ''}. Your weak spots are in your plan, and every exercise is judged against your body.` : 'Re-map (1 min) so the app can fit every exercise to you, not just squats.') : 'One minute on camera. The app learns your proportions and mobility, then judges every exercise against your body, not a textbook.';
}
// No body in view (or no camera frames at all): pause the map, say so once, and end it with what it has if they've gone.
function bodyMapLost(now) {
  const me = live; if (!me || me.done) return;
  me.bmClock ||= new BodyMapClock();
  const ck = me.bmClock.tick(now, false);
  if (ck.pause) { $('#liveTitle').textContent = 'Paused · step back into view'; $('#gSteps').textContent = 'Paused'; say('Paused. Step back so I can see your whole body, and we\'ll carry on.', { id: 'bm_paused', priority: 'high' }); }
  const last = me.bmStep && me.bmStep.i === me.bmStep.n - 1;
  if (me.bmClock.giveUp(now, last)) { me.bmStop = last ? null : 'lost'; finishTest(); }
}
// Back from the background (phone locked, another app): the camera may have been stopped by iOS. Open it again and
// carry on from the same step; the time away never counts.
// 22 Dec 2026 (one-phone brief §6, "release the camera on exit or interruption"): this now covers EVERY camera mode
// (form coach, rep count, solo tests), not only the body map, and the camera is released when the app is hidden rather
// than left to the system. AR sessions (live.ar) manage their own camera and are left alone.
async function resumeLiveCamera() {
  const me = live; if (!me || me.done || me.source !== 'camera' || me.ar) return;
  const v = $('#video');
  try {
    if (needsReopen(stream)) {
      stream = stopStream(stream);
      const fast = me.mode !== 'form', want = { width: { ideal: fast ? 1920 : 1280 }, height: { ideal: fast ? 1080 : 720 }, frameRate: { ideal: fast ? 60 : 30 } };
      const got = await openCamera(navigator.mediaDevices, want, facing, () => live === me && !me.done && !document.hidden);
      if (!got) return;
      stream = got; v.srcObject = stream;
    }
    await v.play(); watchVideoFrames(v);
    if ($('#status').textContent === CAM_RELEASED) $('#status').textContent = '';
    if (me.mode === 'bodymap') say('Welcome back. Carrying on from the same step.', { id: 'bm_back_' + Date.now(), priority: 'high' });
  } catch (e) { console.warn(e); if (me.mode === 'bodymap') { me.bmStop = 'camera'; finishTest(); } else $('#status').textContent = 'The camera could not be opened again. End this set and start a new one.'; }
}
const CAM_RELEASED = 'Camera off while the app was in the background. Opening it again…';
document.addEventListener('visibilitychange', () => {
  if (releaseOnHide({ hidden: document.hidden, source: live?.source, hasStream: !!stream, done: live?.done }) && !live?.ar) { stream = stopStream(stream); try { $('#video').srcObject = null; } catch { /* no video element */ } $('#status').textContent = CAM_RELEASED; return; }
  if (!document.hidden) resumeLiveCamera();
});
const BM_STOP = { lost: 'The map paused because I couldn\'t see you for 30 seconds, so it stopped there.', camera: 'The camera stopped (the phone may have locked), so the map stopped there.', button: 'You stopped the map early.' };
function finishBodyMap(frames, demo, why = null) {
  const b0 = analyseBodyMap(frames), prev = S.profile.body;
  tab('train');
  const reason = why && BM_STOP[why] ? BM_STOP[why] + ' ' : '';
  if (!b0.ok) {
    // Keep what was measured (e.g. proportions) without replacing a complete earlier map, and say what's left.
    const part = b0.partial ? bmParts(b0) : null;
    if (part && !demo) { S.profile.bodyPartial = { ...b0, at: Date.now() }; persist(); }
    say(reason + b0.issues[0], { id: 'bm_fail_' + Date.now(), priority: 'high' });
    return openSheet(`<div><span class="eyebrow">Map my body</span><h2 class="display h2" id="rsheetTitle" style="margin-top:6px;font-size:1.3rem">${part ? 'Part of your map is saved' : 'Let\'s try that again'}</h2></div>
      ${reason ? `<p class="small" style="margin:0">${esc(reason)}</p>` : ''}<p class="muted" style="margin:0">${esc(b0.issues[0])}</p>
      ${part ? `<p class="small" style="margin:0"><b>Measured:</b> ${esc(part.done.map(k => BM_PARTS[k]).join(', '))}.<br><b>Still to do:</b> ${esc(part.missing.map(k => BM_PARTS[k]).join(', '))}.</p><p class="muted small" style="margin:0">${prev?.ok ? 'Your earlier complete map stays in use until a new one finishes.' : 'Exercises use the standard limits until the map is finished.'}</p>` : ''}
      <div class="btn-row"><button class="ghost" type="button" data-bm="close">Not now</button><button class="cta" type="button" data-bm="again">${part ? 'Finish the map' : 'Try again'}</button></div>`);
  }
  let b = demo ? b0 : mergeBodyMap(cameraBody(b0), cameraBody(prev));
  if (!demo && S.profile.tape && moveFlag('bodyTape')) b = withTape(b, S.profile.tape); // a saved tape keeps setting the proportions
  b.demo = demo || undefined;
  if (why) b.stopped = why;
  if (!demo) { S.profile.body = b; delete S.profile.bodyPartial; try { BS.recordScan(S, b, LIB); } catch (e) { console.warn('bioscan', e); } persist(); renderBodyMapTile(); try { wlUI.update(); bsUI.render(); } catch (e) { console.warn('weak links', e); } }
  const P = personalFor('squat', b), fixes = explainBodyMap(b).filter(x => x.fix);
  say(`${reason}Body mapped. ${demo ? 'This is a demo lifter. ' : ''}From now on I'll judge every exercise against your own body. ${P.sqLean > 50 ? 'You have long thighs, so leaning forward more is normal for you.' : ''} ${fixes.length ? 'One thing to work on: ' + fixes[0].title.toLowerCase() + '.' : ''}`, { id: 'bm_done_' + Date.now(), priority: 'high' });
  showBodyMap(b);
}
function showBodyMap(b) {
  const P = personalFor('squat', b), find = explainBodyMap(b);
  // Which exercises it changed, grouped by movement, so the lifter sees it applies everywhere.
  const GROUPS = [['squat', 'Squats'], ['lunge', 'Lunges'], ['rdl', 'Hinges'], ['bench', 'Bench'], ['pushUp', 'Push-ups'], ['press', 'Overhead press'], ['dip', 'Dips'], ['triExt', 'Triceps'], ['curl', 'Curls'], ['row', 'Rows'], ['vPull', 'Pull-downs'], ['raise', 'Raises'], ['calf', 'Calf raises'], ['legRaise', 'Leg raises'], ['kneeExt', 'Leg extension'], ['kneeFlex', 'Leg curl'], ['hipThrust', 'Hip thrust'], ['plank', 'Plank']];
  const changed = GROUPS.map(([k, n]) => [n, fitLines(k, b)]).filter(([, l]) => l.length);
  openSheet(`<div><span class="eyebrow">${b.demo ? 'Demo lifter · not saved' : 'Your Biomechanics Scan'}</span><h2 class="display h2" id="rsheetTitle" style="margin-top:6px;font-size:1.3rem">QK now coaches your body</h2></div>
    <div class="bm-grid">
      <div><span class="num">${b.femurTorso}</span><small>thigh : torso</small></div>
      <div><span class="num">${b.kneeMin}°</span><small>your best depth</small></div>
      <div><span class="num">${b.shinAtDepth}°</span><small>ankle bend</small></div>
      ${b.hingeMin != null ? `<div><span class="num">${b.hingeMin}°</span><small>hinge</small></div>` : ''}
      ${b.shoulderFlex != null ? `<div><span class="num">${b.shoulderFlex}°</span><small>overhead reach</small></div>` : ''}
      ${b.elbowStraight != null ? `<div><span class="num">${b.elbowStraight}°</span><small>elbow straight</small></div>` : ''}
    </div>
    ${b.demo ? '' : bsUI.resultsHTML(S, LIB)}
    <div class="card stack" style="padding:12px 14px;gap:8px"><span class="eyebrow">Fitted to you · ${changed.length} movement${changed.length === 1 ? '' : 's'}</span>${changed.map(([n, l]) => `<div><b class="small">${esc(n)}</b>${l.map(x => `<div class="muted small">${esc(x)}</div>`).join('')}</div>`).join('') || '<span class="muted small">Your body matches the standard limits for every movement.</span>'}<span class="muted small">Every other limit stays at the standard, which already suits your body.</span></div>
    ${find.map(f => `<div class="bm-find ${f.fix ? 'fix' : ''}"><b>${esc(f.title)}</b><span class="muted small">${esc(f.detail)}</span></div>`).join('')}
    ${(() => { const m = bmParts(b).missing, k = b.kept || []; return (m.length || k.length) ? `<p class="muted small" style="margin:0">${k.length ? `Kept from your last map: ${esc(k.map(x => BM_PARTS[x]).join(', '))}. ` : ''}${m.length ? `Not measured in this map: ${esc(m.map(x => BM_PARTS[x]).join(', '))}. Re-map to add ${m.length > 1 ? 'them' : 'it'}.` : ''}</p>` : ''; })()}
    <p class="muted small" style="margin:0">Re-map every few weeks: as your mobility improves, QK raises the bar with you.</p>
    ${!b.demo && moveFlag('bodyTape') ? `<button class="ghost" type="button" data-bm="tape">${b.ratioSource === 'tape' ? 'Edit tape measurements' : 'Add tape measurements (more exact)'}</button>` : ''}
    <div class="btn-row"><button class="ghost" type="button" data-bm="again">${b.demo ? 'Map my body' : 'Re-map'}</button><button class="cta" type="button" data-bm="close">Done</button></div>`);
}
// Tape measurements (behind the bodyTape switch): typed in cm, checked, and saved beside the scan. Only the proportions
// change (thigh : torso, shin : thigh, arm : torso); every range of motion stays as the camera measured it.
function showBodyTape(issues = []) {
  const t = S.profile.tape || {};
  openSheet(`<div><span class="eyebrow">Your Biomechanics Scan</span><h2 class="display h2" id="rsheetTitle" style="margin-top:6px;font-size:1.3rem">Tape measurements</h2></div>
    <p class="muted small" style="margin:0">Stand tall. A friend can help. Measure in centimetres between the bony points below. Thigh and torso are needed; the rest are optional.</p>
    ${issues.length ? `<p class="small" role="alert" style="margin:0"><b>Check:</b> ${esc(issues.join('; '))}</p>` : ''}
    <form id="bmTapeForm" novalidate class="stack" style="gap:10px">
      ${Object.entries(TAPE).map(([k, f]) => `<label class="stack" style="gap:2px"><b class="small">${esc(f.label)} (cm)</b><span class="muted small">${esc(f.how)}</span><input name="${k}" type="number" inputmode="decimal" step="0.5" min="${f.min}" max="${f.max}" value="${t[k] ?? ''}"></label>`).join('')}
      <div class="btn-row">${S.profile.tape ? '<button class="ghost" type="button" data-bm="tapeClear">Remove tape</button>' : '<button class="ghost" type="button" data-bm="tapeBack">Back</button>'}<button class="cta" type="submit">Save</button></div>
    </form>`);
  $('#bmTapeForm').onsubmit = e => {
    e.preventDefault();
    const c = checkTape(Object.fromEntries(new FormData(e.target)));
    if (!c.ok) return showBodyTape(c.issues);
    S.profile.tape = c.values;
    if (S.profile.body?.ok) S.profile.body = withTape(S.profile.body, c.values);
    persist(); renderBodyMapTile(); if (S.profile.body?.ok) showBodyMap(S.profile.body); else closeSheet();
  };
}
$('#rsheetBody').addEventListener('click', e => { const b = e.target.closest('[data-bm]'); if (!b) return; const a = b.dataset.bm; if (a === 'again') showBodyMapIntro(); else if (a === 'start') startBodyMap(); else if (a === 'demo') startBodyMap(true); else if (a === 'tape') showBodyTape(); else if (a === 'tapeBack') showBodyMap(S.profile.body); else if (a === 'tapeClear') { delete S.profile.tape; if (S.profile.body?.ok) S.profile.body = cameraBody(S.profile.body); persist(); renderBodyMapTile(); showBodyMap(S.profile.body); } else closeSheet(); });
renderBodyMapTile();

$('#testLive').onclick = () => startLive({ mode: testMode, source: 'camera' });
$('#gaitDemo').onclick = () => startLive({ mode: 'gait', source: 'demo' });
$('#gaitFile').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) startLive({ mode: testMode, source: 'file', file: f }); };
const footTrails = { L: new MotionTracker(40), R: new MotionTracker(40) };

function testFrame(px, ctx, t) {
  live.frames.push({ t, px }); recorder2.push(t, px);
  if (live.pose && !live.replaying) pushPose(live.pose, px, t); // rehab camera checks: kept for the 3D view, memory only
  if (live.mode === 'gait') { footTrails.L.push(px[31], 1); footTrails.R.push(px[32], 1); footTrails.L.draw(ctx); footTrails.R.draw(ctx); }
  drawPose(ctx, px, { color: col('accent') });
  // Pro view on the lab and test screens too (QK, 2026-11-30: "I entered Pro but it's still the same").
  if (S.prefs?.proView !== false) try { const sd = bestSide(px); pro.draw(ctx, px, t, { value: angle(sd.hip, sd.kn, sd.an), name: 'knee', mirror: $('#viewport').classList.contains('mirror') }); } catch {} // a drawing slip never stops the test
  if (live.gates.length) { ctx.save(); ctx.strokeStyle = col('warn'); ctx.lineWidth = 3; ctx.setLineDash([10, 8]); for (const x of live.gates) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, ctx.canvas.height); ctx.stroke(); } ctx.restore(); }
  const cfg = TEST[live.mode], el = (t - (live.source === 'file' ? 0 : live.t0)) / 1000;
  if (live.mode === 'bodymap' && live.source !== 'file') {
    // The map runs on time the camera could see the person (js/bmclock.js): out of view it pauses, then carries on.
    live.bmClock ||= new BodyMapClock();
    const ck = live.bmClock.tick(t, true), el = ck.el;
    if (ck.resume) { live.step = -1; say('Carrying on.', { id: 'bm_resume_' + Date.now(), priority: 'now' }); }
    const steps = cfg.steps(live.source === 'demo'), i = steps.filter(x => el >= x[0]).length - 1, [line, label] = BM_STEP[steps[i][1]];
    live.bmStep = { i, n: steps.length };
    if (i !== live.step) { live.step = i; $('#liveTitle').textContent = `Step ${i + 1} of ${steps.length} · ${label}`; if (line || ck.resume) say(line || 'Stand still, side-on.', { id: 'bm_' + steps[i][1] + (ck.resume ? '_again' : ''), priority: 'now' }); }
    // Watches each step: counts the squats and hinges it asked for, and says "back into position" only when they're off.
    live.bmCoach ||= new BodyMapCoach();
    const ev = live.bmCoach.frame(px, steps[i][1], el, ctx.canvas.width, ctx.canvas.height);
    if (ev) { say(ev.say, { id: ev.id, priority: ev.count ? 'now' : 'high' }); if (ev.count) live.bmCount = `${ev.count} done`; }
    $('#gProg').style.width = Math.min(100, el / (live.source === 'demo' ? BODYMAP_SECS : cfg.secs) * 100) + '%';
    if (el >= (live.source === 'demo' ? BODYMAP_SECS : cfg.secs)) return finishTest();
    $('#gSteps').textContent = live.bmCoach?.reps && live.bmCount ? live.bmCount : Math.round(el) + ' s';
    return;
  }
  if (live.source !== 'file') {
    $('#gProg').style.width = Math.min(100, el / cfg.secs * 100) + '%';
    if (live.mode === 'sls' && el >= cfg.secs / 2 && !live.switched) { live.switched = true; say('Switch. Now your right leg, five slow squats.', { id: 'sls_switch', priority: 'high' }); }
    if (el >= cfg.secs) return finishTest();
  } else { const v = $('#video'); $('#gProg').style.width = (v.duration ? v.currentTime / v.duration * 100 : 0) + '%'; }
  if (live.mode === 'gait') {
    const sg = Math.sign(px[27].x - px[28].x);
    if (live.lastSign && sg && sg !== live.lastSign) $('#gSteps').textContent = ++live.steps;
    if (sg) live.lastSign = sg;
  } else $('#gSteps').textContent = Math.round(el) + ' s';
}

// The joints the recording-quality check asks for, per test. Side-on tests ask only for the side facing the camera
// (the far side is hidden behind the body); front-on tests ask for both sides.
const LEGS = [23, 25, 27, 29, 31];
function gateJoints(mode, cfg, frames) {
  if (mode === 'rom') return qualityJoints(cfg.romId, frames, cfg.side);
  if (mode === 'c_slHop') return nearSideJoints(frames, [23, 25, 27]); // heel and toe are often unclear in ordinary clothes
  if (['jump', 'c_cmj', 'c_hops'].includes(mode)) return nearSideJoints(frames, LEGS);
  if (mode === 'c_nordic') return nearSideJoints(frames, [11, 23, 25]); // the partner's hands cover the ankles
  if (mode === 'sprint') return nearSideJoints(frames, [23, 25, 27]); // the runner crosses the frame; hip, knee and ankle of the near side
  if (mode === 'gait') return majorityView(frames, viewOf) === 'side' ? nearSideJoints(frames, LEGS) : undefined;
  if (mode === 'bowl') return $('#bowlView').value === 'side' ? nearSideJoints(frames, [11, 23, 25, 27]) : [11, 12, 23, 24];
  if (isCombineMode(mode) && cfg.view === 'side') return nearSideJoints(frames, [23, 25, 27]);
  return undefined; // front-on tests (knee test, landing): both sides
}
function finishTest() {
  if (!live) return;
  const { frames, mode, source } = live, demo = source === 'demo', live0 = live;
  const w = $('#overlay').width, h = $('#overlay').height;
  stopLive(); $('#live').hidden = true; live = null;
  footTrails.L.reset(); footTrails.R.reset();
  const cfg = TEST[mode];
  // Quality gate first: a bad recording gives a bad answer, so say what to fix instead.
  const q = demo ? { ok: true, score: 100, issues: [], notes: [], fps: 30 } : assessQuality(frames, { w, h, minFps: cfg.minFps, view: cfg.view, viewOf: cfg.viewOf || viewOf, joints: gateJoints(mode, cfg, frames) });
  q.notes = [...(live0.notes || []), ...(q.notes || [])]; // e.g. "this video already plays at real speed"
  if (live0.fileFps) q.fileFps = live0.fileFps;
  if (mode === 'rom') { recorder2.finish({ mode, quality: q }); const rp = trimLeadGap(live0.pose?.frames); return finishRom(frames, q, rp.length >= 2 ? rp : null); }
  if (mode === 'bodymap') { recorder2.finish({ mode, quality: q }); return finishBodyMap(frames, demo, live0.bmStop || (live0.bmStep && live0.bmStep.i < live0.bmStep.n - 1 ? 'button' : null)); }
  if (mode === 'sprint') { // the runner crosses the frame, so only the frame-rate warning applies
    recorder2.finish({ mode, quality: q }); tab('gait'); const box = $('#gaitResult'); box.hidden = false; box.innerHTML = '<p class="muted small">Reading your sprint…</p>';
    return runUi().then(m => { m.afterSprint(frames, q, { demo, box }); box.insertAdjacentHTML('afterbegin', qualityHTML({ ...q, issues: q.issues.filter(i => /frames a second/i.test(i)) })); box.scrollIntoView({ behavior: 'smooth', block: 'start' }); }).catch(e => console.warn('sprint', e));
  }
  if (isCombineMode(mode)) {
    recorder2.finish({ mode, quality: q });
    // Sprints, deliveries and punches cross the frame, so only the frame-rate warning applies there.
    const moving = combineMoving(mode);
    // Jumps and hops are timed from the feet: a lower quality score gives a lower-precision result with tips, not
    // nothing (QK, 2026-12-10: single-leg hop "Quality 22/100", no result). Only a very poor recording is refused.
    const floorQ = ['c_cmj', 'c_slHop', 'c_hops'].includes(mode) ? 15 : 40;
    const out = !moving && q.score < floorQ ? { ok: false, say: 'The recording quality was too low. ' + (q.issues[0] || ''), html: `${qualityHTML(q)}<div class="card"><b>No result yet</b></div>` }
      : finishCombineTrial(mode, frames, moving ? { issues: q.issues.filter(i => /frames a second/i.test(i)), notes: q.notes } : q, { side: live0.opts?.side, gates: live0.gates, heightM: (S.profile.heightCm || 0) / 100 || null, source });
    if (!moving && q.score < floorQ) logCombineRefusal(mode, out.say, q.score); // the trial log keeps failed attempts apart (js/trials.js)
    tab('combine');
    const box = $('#combineResult'); box.hidden = false; box.innerHTML = out.html; box.scrollIntoView({ behavior: 'smooth', block: 'start' });
    say(out.say, { id: 'comb_done_' + Date.now(), priority: 'high' });
    return;
  }
  const mPerPx = scaleFromHeight(frames.slice(0, 20), (S.profile.heightCm || 0) / 100);
  // Treadmill speed is read before the analysis so the cadence and overstride lines use it (13 Dec 2026 review, movement.md).
  const tmKmh = mode === 'gait' ? parseFloat($('#tmSpeed')?.value) : NaN;
  const r = mode === 'gait' ? analyseGait(frames, { mode: gaitMode, speed: tmKmh > 0 ? tmKmh / 3.6 : null }) : mode === 'jump' ? analyseJumps(frames, { mPerPx, heightM: (S.profile.heightCm || 0) / 100 || null, clockChecked: source !== 'file' })
    : mode === 'land' ? analyseLanding(frames) : mode === 'bowl' ? analyseBowling(frames, { arm: $('#bowlArm').value, view: $('#bowlView').value }) : analyseSingleLegSquat(frames);
  recorder2.finish({ mode, quality: q, result: summarise(mode, r) });
  const box = $('#gaitResult'); box.hidden = false;
  const pn = practiceNote(r?.quality); // fair or poor camera view: practice feedback, never a plan change
  const qHTML = qualityHTML(q) + (pn ? `<p class="muted small" id="practiceNote" style="margin:6px 0">${esc(pn)}</p>` : '');
  const fail = msg => { box.innerHTML = `${qHTML}<div class="card"><b>No result yet</b><p class="muted small" style="margin:6px 0 0">${esc(msg)}</p></div>`; say(msg, { id: 'test_fail_' + Date.now(), priority: 'high' }); tab('gait'); };
  if (q.score < 40) return fail('The recording quality was too low to give a reading. ' + (q.issues[0] || ''));
  if (mode === 'gait') {
    if (!r.ok) return fail(r.reason);
    const speed = tmKmh;
    if (speed > 0 && r.cadence) r.strideCm = Math.round((speed / 3.6) / (r.cadence / 120) * 100); // stride length = speed ÷ strides per second
    if (!demo) { S.gaits.push({ at: Date.now(), mode: r.mode, view: r.view, ...(speed > 0 ? { kmh: speed } : {}), cadence: r.cadence, strideCm: r.strideCm, findings: r.findings.map(f => f.title), quality: q.score, ...(r.quality?.level ? { level: r.quality.level } : {}) }); persist(); }
    box.innerHTML = qHTML + gaitHTML(r, demo) + (r.mode === 'run' ? runTechniqueHTML(r) + sigBlock('run', gaitNumbers(r), demo) : '');
    if (r.mode === 'run') runUi().then(m => m.afterGait(r, demo, box)).catch(e => console.warn('run add-ons', e)); // "Add to my plan" (js/gaitplan.js)
    const issues = r.findings.filter(f => !f.ok);
    say(issues.length ? `Gait check done. ${Math.round(r.cadence)} steps a minute. The main thing I noticed: ${issues[0].title}. Your fixes are below.` : `Gait check done. ${Math.round(r.cadence)} steps a minute, and ${r.view === 'front' ? 'your hips and knees stayed in line' : 'your left and right sides are well matched'}.`, { id: 'gait_done_' + Date.now(), priority: 'high' });
  } else if (mode === 'jump') {
    if (!r.ok) return fail(r.issues[0] || 'No jump detected.');
    const odd = !demo && jumpCheck('cmj', r.best.heightCm, { age: +S.profile.age || null });
    if (odd) return fail(odd); // a missed take-off or landing: re-test rather than save it (QK's 6.7 cm, 2026-12-10)
    q.notes = q.notes.filter(n => !/this test prefers/.test(n)); // the result card states the precision itself
    S.jumps ||= [];
    // 23 Dec 2026: the record keeps the best (cm) and adds the average of this test's jumps (avgCm, n). Readiness reads the average.
    const ta = testAverage(r.jumps) || { avgCm: r.best.heightCm, bestCm: r.best.heightCm, n: 1 };
    if (!demo) { addJump(S, { cm: r.best.heightCm, avgCm: ta.avgCm, n: ta.n, fps: r.fps, quality: q.score, source: 'test' }); mergeJumps(S); persist(); }
    const ready = jumpDayReadiness(S.jumps, Date.now(), demo ? ta : null); r.avg = ta; // one jump list, the Combine's too (js/jumps.js)
    box.innerHTML = qualityHTML(q) + jumpHTML(r, ready) + sigBlock('jump', { height: r.best.heightCm }, demo);
    say(`${ta.n > 1 ? `Average of ${ta.n} jumps` : 'Your jump'}: ${Math.round(ta.avgCm)} centimetres.${ready ? ready.status === 'ready' ? ' You\'re ready to train hard today.' : ` That's ${Math.abs(ready.pct)} percent below your usual, so keep today lighter.` : ''}`, { id: 'jump_done_' + Date.now(), priority: 'high' });
  } else if (mode === 'land' || mode === 'bowl') {
    if (!r.ok) return fail(r.issues[0]);
    const key = mode === 'land' ? 'landings' : 'bowls';
    if (!demo) { (S[key] ||= []).push(mode === 'land' ? { at: Date.now(), L: r.L, R: r.R, asym: r.asym } : { at: Date.now(), view: r.view, frontLeg: r.frontLeg, kneeFfc: r.kneeFfc, kneeRelease: r.kneeRelease, sideBend: r.sideBend, fps: r.fps }); persist(); }
    box.innerHTML = qHTML + bioHTML(mode, r) + (mode === 'bowl' ? sigBlock('bowl', { kneeFFC: r.kneeFfc, kneeRelease: r.kneeRelease, trunkSide: r.sideBend }, demo) : sigBlock('land', { kneeIn: Math.max(Math.abs(r.L ?? NaN), Math.abs(r.R ?? NaN)), asymmetry: r.asym }, demo));
    const issue = r.findings.find(f => !f.ok);
    say(`${mode === 'land' ? 'Landing test' : 'Bowling check'} done. ${issue ? issue.title + '. The fix is below.' : r.findings[0].title + '.'}`, { id: mode + '_done_' + Date.now(), priority: 'high' });
  } else {
    if (!r.ok) return fail(r.issues[0] || 'No single-leg squats found.');
    S.knees ||= [];
    if (!demo) { const kt = { at: Date.now(), L: r.legs.L?.meanFppa ?? null, R: r.legs.R?.meanFppa ?? null, quality: q.score }; S.knees.push(kt); if (S.rehab?.active && regionOf(COND[S.rehab.active.cond]).leg) (S.rehab.active.kneeTests ||= []).push(kt); persist(); } // 21 Dec 2026: only a leg plan keeps it (B1-5)
    box.innerHTML = qHTML + slsHTML(r);
    // 25 Dec 2026 (Digital Twin brief, requirement 12): the spoken line comes from js/kneetest.js. It used to say "Good
    // knee control on both legs" whenever nothing was flagged, even with one leg recorded.
    say(kneeSay(r), { id: 'sls_done_' + Date.now(), priority: 'high' });
  }
  tab('gait'); renderTestHistory(); box.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

const summarise = (mode, r) => mode === 'gait' ? { cadence: r.cadence, findings: r.findings?.map(f => f.title) } : mode === 'jump' ? { best: r.best, n: r.jumps?.length } : mode === 'land' ? { L: r.L, R: r.R, asym: r.asym } : mode === 'bowl' ? { view: r.view, frontLeg: r.frontLeg, kneeFfc: r.kneeFfc, kneeRelease: r.kneeRelease, sideBend: r.sideBend } : { legs: r.legs, asymmetry: r.asymmetry };
function qualityHTML(q, extraNotes = []) {
  const cls = q.score >= 80 ? '' : q.score >= 60 ? 'mid' : 'low';
  const notes = [...new Set([...(q.notes || []), ...extraNotes])];
  return `<div class="card stack"><div class="quality"><span class="q ${cls}">Quality ${q.score}/100</span><span class="muted">${q.fps ? q.fps + ' fps · ' : ''}${q.issues.length ? 'see tips below' : notes.length ? 'see the note below' : 'good recording'}</span></div>${q.issues.length ? `<ul class="issues">${q.issues.map(i => `<li>${esc(i)}</li>`).join('')}</ul>` : ''}${notes.length ? `<ul class="issues notes">${notes.map(i => `<li>${esc(i)}</li>`).join('')}</ul>` : ''}</div>`;
}
const findingsHTML = fs => `<div class="stack">${fs.map(f => `<div class="finding ${f.ok ? 'ok' : ''}"><b>${esc(f.title)}</b><p>${esc(f.why)}</p>${f.fix.length ? `<div class="fixes">${f.fix.map(x => `<span>${esc(x)}</span>`).join('')}</div>` : ''}</div>`).join('')}</div>`;
/** How precise a jump result is at its frame rate, in words: ±1 frame of flight time, as centimetres of height. */
function precisionLine(r) {
  const p = timingPrecision(r.fps, r.best?.flightMs);
  if (!p.cm) return '';
  return `${r.fps < 50 ? 'Lower precision. ' : ''}Filmed at ${r.fps} fps: each frame is ${p.frameMs} ms, so the flight time is known to about ±${p.frameMs} ms and the height to about ±${p.cm} cm.${r.fps < 100 ? ' The back camera at 60 fps, or slow-motion, is more precise.' : ''}`;
}
function jumpHTML(r, ready) {
  const ta = r.avg || testAverage(r.jumps) || { avgCm: r.best.heightCm, bestCm: r.best.heightCm, n: 1 };
  return `<div class="card stack" id="jumpResult"><span class="eyebrow">${ta.n > 1 ? `Average of ${ta.n} jumps` : 'Your jump'} · ${r.fps} fps</span>
    <div class="big-result" id="jumpAvg">${ta.avgCm.toFixed(1)}<small>cm</small></div>
    ${ta.n > 1 ? `<span class="small" id="jumpBest">Best jump ${ta.bestCm.toFixed(1)} cm</span>` : '<span class="muted small" id="jumpOne">Do 3 jumps next time. The average of 3 is steadier than one jump.</span>'}
    <details class="fold small" id="jumpWhy"><summary>Why the average?</summary><p class="muted small" style="margin:0">${esc(JUMP_WHY)} Your best jump is still kept as your record. Older results were saved as the best jump only, so they are shown apart. Source: ${esc(JUMP_SOURCE)}.</p></details>
    <span class="muted small">${esc(precisionLine(r))}</span>
    ${(r.notes || []).filter(n => !/^Filmed at/.test(n)).map(n => `<p class="muted small" style="margin:0">${esc(n)}</p>`).join('')}
    <div class="kv">${r.jumps.map((j, i) => `<span>Jump ${i + 1}</span><span>${j.heightCm.toFixed(1)} cm · ${j.flightMs} ms${j.flagged ? ' ⚠' : ''}</span>`).join('')}
    ${ready ? `<span>Against your usual</span><span class="${ready.status === 'ready' ? 'ok' : 'hot'}">${ready.pct > 0 ? '+' : ''}${ready.pct}% · ${ready.status}</span>` : ''}</div>
    ${ready ? `<span class="muted small" id="jumpBasis">${esc(jumpBasis(ready))}</span>` : ''}
    ${r.jumps.some(j => j.flagged) ? `<p class="muted small" style="margin:0">⚠ ${esc(r.jumps.find(j => j.flagged).flagged)}</p>` : ''}
    ${r.issues.length ? `<ul class="issues">${r.issues.map(i => `<li>${esc(i)}</li>`).join('')}</ul>` : ''}</div>`;
}
// Sports screens: the numbers, the findings and what the measure can and can't tell you.
function bioHTML(mode, r) {
  const m = (label, v, warn) => `<div class="metric ${warn ? 'warn' : ''}"><small>${label}</small><span class="num">${v}</span></div>`;
  const metrics = mode === 'land' ? m('Left knee', `${r.L}°`, r.L > 10) + m('Right knee', `${r.R}°`, r.R > 10) + m('Difference', `${r.asym}°`, r.asym > 5)
    : r.view === 'side' ? m('Knee at landing', `${r.kneeFfc}°`) + m('Knee at release', `${r.kneeRelease}°`, r.frontLeg === 'collapsing') + m('Front leg', r.frontLeg, r.frontLeg === 'collapsing')
    : m('Side-bend at release', `${r.sideBend}°`, r.sideBend > 45);
  return `<div class="card stack"><span class="eyebrow">${mode === 'land' ? 'Landing test · front view' : `Bowling action · ${r.view === 'side' ? 'side-on' : 'from behind'}${r.fps ? ` · ${r.fps} fps` : ''}`}</span>
    <div class="metric-grid">${metrics}</div>${(r.issues || []).map(x => `<p class="muted small" style="margin:0">${esc(x)}</p>`).join('')}</div>
    ${findingsHTML(r.findings.map(f => ({ ...f, why: f.detail, fix: [] })))}${mode === 'bowl' && r.breakdown ? bowlBodyHTML(r.breakdown) : ''}<p class="muted small" style="margin:0">Measured from a single camera (2D): angles are estimates in the plane the camera faces, and no forces are measured. A screen, not a diagnosis.</p>`;
}
// Bowling body breakdown: each phase, the angles the camera measured in it, and the main muscle groups working.
function bowlBodyHTML(bd) {
  const when = p => (p.at == null ? '' : p.at === 0 ? 'ball leaves the hand' : `${Math.abs(p.at)} ms ${p.at < 0 ? 'before' : 'after'} release`);
  return `<div class="card stack bowl-body"><span class="eyebrow">Your body through the delivery</span>
    <p class="muted small" style="margin:0">What the camera measured in each phase, and the main muscle groups working there, from published fast-bowling research. These are patterns, not an assessment of an injury.</p>
    ${bd.map(p => `<div class="stack" style="gap:4px"><b class="small">${esc(p.name)}${p.seen ? (when(p) ? ` <span class="muted">· ${esc(when(p))}</span>` : '') : ' <span class="muted">· not clearly seen in this clip</span>'}</b>
      ${p.angles.length ? `<span class="small">${p.angles.map(a => `${esc(a.label)}: about ${a.deg}°`).join(' · ')}</span>` : ''}
      <span class="muted small">${esc(p.muscles)}</span></div>`).join('')}
    <span class="muted small" data-angle-line="1">${esc(ANGLE_LINE)}</span></div>`;
}
function slsHTML(r) {
  const leg = (n, d) => d ? `<div class="metric ${d.meanFppa > 10 ? 'warn' : ''}"><small>${n} knee</small><span class="num">${d.meanFppa}°</span><small>inward drift · ${d.reps} reps · hip drop ${d.pelvicDrop}°</small></div>` : `<div class="metric warn"><small>${n} knee</small><span class="num">–</span><small>not recorded</small></div>`;
  return `<div class="card stack"><span class="eyebrow">Single-leg squat · front view</span>
    <div class="metric-grid">${leg('Left', r.legs.L)}${leg('Right', r.legs.R)}</div>
    ${r.asymmetry != null ? `<span class="muted small">Left/right difference ${r.asymmetry}°. Screening lines: drift over 10° or a difference over 5°. Both are coaching guides.</span>` : ''}
    <span class="muted small" data-angle-line="1">${esc(ANGLE_LINE)}</span></div>
    ${findingsHTML(r.findings)}<p class="muted small" style="margin:0">A screen, not a diagnosis. Pain or a past knee injury? See a physio.</p>`;
}
function renderTestHistory() {
  // QK Studio (20 Dec 2026, appendix `gait`): when comparing, each row also says walk or run, the camera view and the pace.
  const gaitCtx = g => isStudio() ? `${g.mode === 'run' ? 'Run' : 'Walk'} · ${g.view ? `${g.view} view` : 'view not recorded'} · ${g.kmh > 0 ? `${g.kmh} km/h` : 'pace not recorded'} · ` : '';
  const rows = testMode === 'gait' ? (S.gaits || []).map(g => [g.at, `${gaitCtx(g)}${Math.round(g.cadence)} steps/min${g.strideCm ? ` · stride ${g.strideCm} cm` : ''}`])
    : testMode === 'jump' ? (S.jumps || []).map(j => [j.at, jumpLine(j)])
    : testMode === 'land' ? (S.landings || []).map(l => [l.at, `L ${l.L}° · R ${l.R}°`])
    : testMode === 'bowl' ? (S.bowls || []).map(b => [b.at, b.view === 'side' ? `Front leg ${b.frontLeg} · ${b.kneeFfc}°→${b.kneeRelease}°` : `Side-bend ${b.sideBend}°`])
    : (S.knees || []).map(k => [k.at, `L ${k.L ?? '–'}° · R ${k.R ?? '–'}°`]);
  $('#testHistory').hidden = !rows.length;
  $('#testHistoryList').innerHTML = rows.slice(-6).reverse().map(([at, t]) => `<div class="row"><div>${t}</div><time>${new Date(at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</time></div>`).join('');
}

function gaitHTML(r, demo) {
  const metric = m => `<div class="metric ${m.ok === null ? 'na' : m.ok ? '' : 'warn'}"><small>${esc(m.label)}</small><span class="num">${esc(m.value)}</span><small>${esc(m.unit)} · typical ${esc(m.norm)}</small></div>`;
  return `<div class="card stack">
      <div class="card-head" style="margin:0"><div><span class="eyebrow">${r.view === 'side' ? 'Side view' : 'Front view'} · ${r.mode === 'run' ? 'running' : 'walking'}${demo ? ' · demo' : ''}</span><h2 class="display h2">${Math.round(r.cadence)} steps/min</h2>${r.strideCm ? `<span class="muted small">Stride length ${r.strideCm} cm (from treadmill speed)</span>` : ''}</div><span class="chip-note">${r.steps} steps</span></div>
      <div class="metric-grid">${r.metrics.map(metric).join('')}</div>
    </div>
    ${r.curves?.L?.length ? `<div class="card gait-chart stack"><span class="eyebrow">Knee bend through one stride</span>${kneeChart(r.curves, r.mode)}
      <div class="legend-inline"><span><i style="background:var(--z1)"></i>Left</span><span><i style="background:var(--z3)"></i>Right</span><span><i style="background:rgba(var(--z2-rgb),.35);height:8px"></i>Typical range</span></div></div>` : ''}
    <div class="stack">${r.findings.map(f => `<div class="finding ${f.ok ? 'ok' : ''}"><b>${esc(f.title)}</b><p>${esc(f.why)}</p>${f.fix.length ? `<div class="fixes">${f.fix.map(x => `<span>${esc(x)}</span>`).join('')}</div>` : ''}</div>`).join('')}</div>
    <p class="muted small" style="margin:0">A movement screen, not a clinical gait lab. Pain or a recent injury? See a physio.</p>`;
}

function kneeChart(curves, mode) {
  const W = 360, H = 170, l = 30, r = 10, t = 10, b = 24, max = mode === 'run' ? 130 : 80;
  const X = i => l + i / 50 * (W - l - r), Y = v => t + (1 - v / max) * (H - t - b);
  // Typical walking knee pattern (Perry): ~5° at contact, ~15–20° loading, ~60° peak in swing.
  const norm = mode === 'run' ? [[20, 45], [40, 25], [55, 60], [80, 120]] : [[0, 8], [15, 22], [40, 8], [60, 40], [73, 62], [90, 25], [100, 5]];
  const ny = x => { for (let i = 1; i < norm.length; i++) if (x <= norm[i][0]) { const [x0, y0] = norm[i - 1], [x1, y1] = norm[i]; return y0 + (y1 - y0) * (x - x0) / (x1 - x0); } return norm[norm.length - 1][1]; };
  const band = Array.from({ length: 51 }, (_, i) => ny(i * 2));
  let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Knee angle through the gait cycle, left and right">`;
  for (let v = 0; v <= max; v += mode === 'run' ? 40 : 20) s += `<line x1="${l}" x2="${W - r}" y1="${Y(v)}" y2="${Y(v)}" style="stroke:var(--line)"/><text x="${l - 6}" y="${Y(v) + 4}" text-anchor="end" style="fill:var(--muted)" font-size="10" font-family="IBM Plex Mono, monospace">${v}°</text>`;
  [0, 25, 50, 75, 100].forEach(p => { s += `<text x="${X(p / 2)}" y="${H - 6}" text-anchor="middle" style="fill:var(--muted)" font-size="10" font-family="IBM Plex Mono, monospace">${p}%</text>`; });
  s += `<path d="${band.map((v, i) => `${i ? 'L' : 'M'}${X(i)} ${Y(Math.min(max, v + 8))}`).join(' ')} ${band.map((v, i) => `L${X(50 - i)} ${Y(Math.max(0, band[50 - i] - 8))}`).join(' ')} Z" style="fill:rgba(var(--z2-rgb),.2)"/>`;
  const line = (c, col) => c.length ? `<path d="${c.map((v, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(Math.max(0, Math.min(max, v))).toFixed(1)}`).join(' ')}" fill="none" style="stroke:${col}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>` : '';
  s += line(curves.L, 'var(--accent)') + line(curves.R, 'var(--info)') + '</svg>';
  return s;
}

/* ---------- Body scan ---------- */
async function runScan(file) {
  if (!file) return;
  const { landmarksFrom, analyse, render, stanceProblem, plainTitle } = await bodyscanMod();
  $('#scanStatus').textContent = 'Analysing your posture…'; $('#scanResult').hidden = true;
  try {
    const { source, w, h, lms, mask } = await landmarksFrom(file);
    if (!lms) { $('#scanStatus').textContent = 'I couldn\'t find a full body. Stand further back, in good light.'; return; }
    const px = toPx(lms, w, h);
    const problem = stanceProblem(px, viewOf(px));
    if (problem) { $('#scanStatus').textContent = problem; say(problem, { id: 'stance', priority: 'high' }); return; }
    const r = analyse(px, viewOf(px), mask, w, h);
    render($('#scanCanvas'), source, w, h, px, r.labels, r.view);
    tiltReset(r.view === 'side' ? { source, w, h, px, labels: r.labels } : null);
    $('#scanWhen').textContent = `${new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'short' })} · ${r.view} view`;
    $('#scanMetrics').innerHTML = r.metrics.map(([k, v, bad]) => `<span>${esc(k)}</span><span class="${bad ? 'hot' : 'ok'}">${esc(v)}</span>`).join('');
    $('#scanFindings').innerHTML = r.findings.map(f => `<div class="finding ${f.good ? 'ok' : ''}"><b>${esc(isStudio() ? plainTitle(f.title) : f.title)}</b><p>${esc(f.why)}</p>${f.fix.length ? `<div class="fixes">${f.fix.map(x => `<span>${esc(x)}</span>`).join('')}</div>` : ''}</div>`).join('');
    $('#scanResult').hidden = false; $('#scanStatus').textContent = '';
    S.scans.push({ at: Date.now(), view: r.view, findings: r.findings.map(f => f.title) });
    const issues = r.findings.filter(f => !f.good);
    // One photo also updates the daily posture routine under the programme (QK 2026-12-12), keeping the other view's findings.
    { const keep = (S.posture?.views?.[r.view === 'front' ? 'side' : 'front']) || [], all = [...keep, ...issues];
      S.posture = { at: Date.now(), views: { ...(S.posture?.views || {}), [r.view]: issues }, findings: all.map(x => x.title), routine: postureRoutine(all), physio: needsPhysio(all), physioTitle: all.find(x => x.physio)?.title || null, done: S.posture?.done || [] }; }
    persist(); try { renderPostureCard(); } catch {}
    say(issues.length ? `Scan done. I spotted ${issues.length} thing${issues.length > 1 ? 's' : ''} to work on. The main one: ${isStudio() ? plainTitle(issues[0].title) : issues[0].title}.` : 'Scan done. Your alignment looks good.', { id: 'scan_' + Date.now(), priority: 'high' });
  } catch (e) { if (noWebGL(e)) { $('#scanStatus').textContent = NO_WEBGL; return; } console.error(e); $('#scanStatus').textContent = 'That file couldn\'t be read. Try a JPG photo instead.'; }
}
// Pelvic tilt (QK, 2026-12-11): the pose model has no pelvis points, so the person taps the front hip bone, then the
// back dimple, on their side photo. Shown as information only: a forward tilt is the common case (js/bodyscan.js).
let tiltScan = null, tiltTaps = [];
function tiltReset(scan) {
  tiltScan = scan; tiltTaps = [];
  $('#tiltBox').hidden = !scan; $('#tiltHelp').textContent = ''; $('#tiltStart').hidden = false;
  $('#scanCanvas').classList.remove('tapping');
}
$('#tiltStart').onclick = () => {
  tiltTaps = []; $('#tiltStart').hidden = true; $('#scanCanvas').classList.add('tapping');
  $('#tiltHelp').textContent = 'Tap the bony point at the front of your hip (it helps to lift your top for the photo).';
};
$('#scanCanvas').addEventListener('click', async e => {
  if (!tiltScan || !$('#scanCanvas').classList.contains('tapping')) return;
  const c = $('#scanCanvas'), b = c.getBoundingClientRect(), k = tiltScan.w / b.width;
  tiltTaps.push({ x: (e.clientX - b.left) * k, y: (e.clientY - b.top) * k });
  const { pelvicTilt, render } = await bodyscanMod();
  const ctx = c.getContext('2d'), sc = c.width / tiltScan.w;
  ctx.fillStyle = col('accent'); for (const t of tiltTaps) { ctx.beginPath(); ctx.arc(t.x * sc, t.y * sc, 6, 0, Math.PI * 2); ctx.fill(); }
  if (tiltTaps.length === 1) { $('#tiltHelp').textContent = 'Now tap the dimple at the back of your pelvis, just above the buttock.'; return; }
  const r = pelvicTilt(tiltTaps[0], tiltTaps[1]);
  render(c, tiltScan.source, tiltScan.w, tiltScan.h, tiltScan.px, tiltScan.labels, 'side');
  ctx.strokeStyle = col('accent'); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(tiltTaps[0].x * sc, tiltTaps[0].y * sc); ctx.lineTo(tiltTaps[1].x * sc, tiltTaps[1].y * sc); ctx.stroke();
  c.classList.remove('tapping'); $('#tiltStart').hidden = false; $('#tiltStart').textContent = 'Tap the points again';
  $('#tiltHelp').textContent = r ? `Pelvic tilt about ${Math.abs(r.deg)}° ${r.dir === 'level' ? '(about level)' : r.dir}. ${r.note}` : 'Those two points were straight above each other. Try again.';
  if (r) { $('#tiltHelp').textContent += lastTiltLine(S.pelvicTilt); S.pelvicTilt = { at: Date.now(), deg: r.deg }; persist(); } // the last reading is shown beside the new one (js/signup-uses.js)
});
$('#scanFile').onchange = e => { runScan(e.target.files[0]); e.target.value = ''; };
$('#scanFile2').onchange = e => { runScan(e.target.files[0]); e.target.value = ''; };

$('#calcBf').onclick = async () => {
  const { navyBodyFat, bfCategory } = await bodyscanMod();
  const p = S.profile, raw = id => parseFloat($(id).value), inch = (S.prefs?.tapeUnit || 'cm') === 'in', TAPE = ['#bNeck', '#bWaist', '#bHip', '#bChest', '#bArm', '#bThigh'], v = id => (TAPE.includes(id) && inch ? Math.round(raw(id) * 2.54 * 10) / 10 : raw(id));
  const known = raw('#bKnown');
  if (!p.heightCm) { $('#bfOut').innerHTML = '<p class="muted small">Add your height under Me (the round button at the top) → Profile &amp; coach first.</p>'; return; }
  const bf = known >= 3 && known <= 65 ? known : navyBodyFat({ sex: p.sex, heightCm: p.heightCm, neckCm: v('#bNeck'), waistCm: v('#bWaist'), hipCm: v('#bHip') });
  if (Number.isNaN(bf)) { $('#bfOut').innerHTML = `<p class="muted small">Check your neck and waist${p.sex === 'female' ? ' and hip' : ''} measurements.</p>`; return; }
  const wRaw = v('#bWeight'), wt = wRaw > 25 && wRaw < 350 ? wRaw : null, lean = wt ? wt * (1 - bf / 100) : null; // a typo here would feed the weight trend
  S.scans.push({ at: Date.now(), bf, bfFrom: known >= 3 && known <= 65 ? 'device' : 'tape', weight: wt || null, lean, water: v('#bWater') || null, muscle: v('#bMuscle') || null, waistCm: v('#bWaist') || null, neckCm: v('#bNeck') || null, hipCm: v('#bHip') || null, chestCm: v('#bChest') || null, armCm: v('#bArm') || null, thighCm: v('#bThigh') || null }); persist(); try { renderTape(); } catch {} // waist also feeds fitness age
  const prev = S.scans.filter(s => s.bf).slice(-2, -1)[0];
  const off = 176 * (1 - Math.min(40, bf) / 40);
  $('#bfOut').innerHTML = `<div class="gauge"><svg viewBox="0 0 132 80" role="img" aria-label="Body fat ${bf.toFixed(1)} percent"><path d="M10 72a56 56 0 0 1 112 0" fill="none" style="stroke:var(--surface-2)" stroke-width="12" stroke-linecap="round"/><path d="M10 72a56 56 0 0 1 112 0" fill="none" stroke="url(#zoneStroke)" stroke-width="12" stroke-linecap="round" stroke-dasharray="176" stroke-dashoffset="${off}"/><text x="66" y="62" text-anchor="middle" style="fill:var(--text)" font-family="Archivo, sans-serif" font-weight="800" font-size="24">${bf.toFixed(1)}%</text><text x="66" y="76" text-anchor="middle" style="fill:var(--muted)" font-family="Figtree, sans-serif" font-size="9">body fat</text></svg>
    <span class="small"><b>${bfCategory(bf, p.sex)}</b><br><span class="muted">${prev ? `${bf < prev.bf ? 'Down' : 'Up'} ${Math.abs(bf - prev.bf).toFixed(1)}% since last time.` : 'Re-measure every two weeks, same time of day.'}</span></span></div>
    ${lean ? `<div class="comp" style="margin-top:12px"><div><span class="num">${lean.toFixed(1)}</span><small>lean kg</small></div><div><span class="num">${(wt - lean).toFixed(1)}</span><small>fat kg</small></div><div><span class="num">${v('#bWater') || '–'}</span><small>water % · scale</small></div></div>` : ''}`;
  say(`Body fat is about ${Math.round(bf)} percent, in the ${bfCategory(bf, p.sex).toLowerCase()} range.`, { id: 'bf_' + Date.now(), priority: 'high' });
};

/* ---------- Progression: QK's next weight, units, strength chart ---------- */
const unit = () => S.profile.unit || 'kg';
function unitLabels() {
  const u = unit();
  $('#setKgLbl').textContent = `Weight used (${u})`; $('#loadKgLbl').textContent = `Weight (${u})`;
  if (!$('#progress').hidden) renderStrength();
}
// Light week: starts by itself when due (every ~7 training weeks, or after 2 lifts backed off) and lasts 7 days.
/** Week of the programme's month block, 1–4. */
function blockWeek() { return S.program ? Math.min(4, Math.floor((Date.now() - (S.program.blockStart || S.program.start)) / (7 * 864e5)) + 1) : 0; }
/** Week 4 of a gym programme's month is a deload: same weights (strength: back to week 1's %), about 2/3 of the sets.
 *  Athlete programmes plan their own deloads (periodise.js). (QK, 2026-12-04) */
// Week 4 of a programme month is the planned light week, unless the one light-week decision holds it back (a comeback,
// or a light week that ended under a week ago): never two light weeks back to back (14 Dec 2026 5/5 work, training).
function blockDeloadWeek() { const p = S.program && activeProgram(); return !!p && !p.athlete && blockWeek() === 4; }
function deloadWeek() { return blockDeloadWeek() && lightWeek(); }
const sameDay = (a, b) => new Date(a).toDateString() === new Date(b).toDateString();
let lwMemo = null;
/** One decision for light weeks (js/personal.js lightWeekDecision): every trigger in one place, spaced apart. */
function lightDecision() {
  const P = (S.prog ||= {}), now = Date.now(), p = S.program && activeProgram();
  const key = [S.sessions.length, S.readiness?.length || 0, P.lightAt, P.lastDeload, P.lightOfferAt, (P.resets || []).length, p?.id, blockWeek()].join('|');
  if (lwMemo && lwMemo.key === key && sameDay(lwMemo.at, now) && now - lwMemo.at < 60e3) return lwMemo.d;
  const d = personal.lightWeekDecision({ sessions: S.sessions, checks: (S.readiness || []).filter(R1.isRough).map(c => ({ at: c.at, level: c.level || 'rest' })),
    profile: S.profile, prog: P, blockWeek: p && !p.athlete ? blockWeek() : 0, athlete: !!p?.athlete,
    learned: (() => { try { return LGUARD.guard(learnMod.adjust(learnedNow()), S, { held: !!activityGate(S, { now: Date.now() })?.restricted }); } catch { return null; } })() /* never above a hold or a declared condition (js/learn-guard.js) */, now });
  if (d.start) { if (d.kind === 'block') P.lastDeload = now; else P.lightAt = now; persist(); }
  lwMemo = { key: [S.sessions.length, S.readiness?.length || 0, P.lightAt, P.lastDeload, P.lightOfferAt, (P.resets || []).length, p?.id, blockWeek()].join('|'), at: now, d };
  return d;
}
function lightWeek() { return !!lightDecision().light; }
/** Strength programmes ("Get strong"): this week's target in % of the estimated max. */
const PCT_WAVE = [0.75, 0.825, 0.9, 0.75];
function strengthPct() { const p = S.program && activeProgram(); return p && collectionOf(S.program.id)?.key === 'strength' ? PCT_WAVE[blockWeek() - 1] : null; }
// The prescription for an exercise, with a coach/lifter override if one was set since the last session.
function rxFor(k) {
  const item = LIB[k]; if (!item) return null;
  const r = prog.nextFor(item, S.sessions, { unit: unit(), light: lightWeek(), scheme: programScheme(k), micro: !!S.profile.micro, pct: strengthPct(), week: blockWeek(), youth: isYouth(S.profile), beginner: TG.isBeginner(S.profile) });
  const choice = selectedLoad(k);
  if (choice != null && r) return holdRx(k, { ...r, kg: choice, action: 'set', why: 'Your choice for the next set.' });
  const o = S.prog?.override?.[k];
  if (WL.overrideHolds(o, S.sessions, k)) { // today's warm-ups and sets don't cancel it (js/worklog.js)
    const base = r || { reps: prog.liftClass(item) === 'small' || prog.liftClass(item) === 'mid' ? prog.RANGE.lo : 8, sets: 3, mode: 'linear', cls: prog.liftClass(item) };
    // Your own weight still passes today's safety limits (sore spot, home kit, urgent blood result) — 13 Dec 2026 review
    // T01: the manual override used to return before every cap.
    const own = { ...base, kg: o.kg, action: 'set', why: 'Weight set by you.' }, a = adjustKg(k, own.kg, own.cls, { own: true });
    let mine = a.changed && a.kg < own.kg ? { ...own, kg: a.kg, why: `Weight set by you, lowered today: ${a.note}` } : own;
    const last = isYouth(S.profile) ? [...(S.sessions || [])].reverse().find(x => x.ex === k && x.kg > 0 && !x.demo) : null;
    if (last && mine.kg > last.kg * 1.1 + 1e-9) mine = { ...mine, kg: last.kg, why: 'Under 18: no more than 10% above your last weight, so it stays the same today.' };
    return holdRx(k, mine);
  }
  if (r?.action === 'reset') { const P = (S.prog ||= {}); P.resets ||= []; if (!P.resets.some(x => x.ex === k && Date.now() - x.at < 3 * 864e5)) { P.resets.push({ ex: k, at: Date.now() }); persist(); } }
  if (r && r.action !== 'set') { const a = adjustKg(k, r.kg, r.cls); if (a.changed) return holdRx(k, { ...r, kg: a.kg, why: a.note }); }
  return holdRx(k, r);
}
// An urgent blood result in the last week (js/bloodsplan.js): never more weight than last time.
function holdRx(k, r) {
  if (!r || !bpUI.holding()) return r;
  const last = [...(S.sessions || [])].reverse().find(s => s.ex === k && s.kg > 0 && !s.demo);
  return last && r.kg > last.kg ? { ...r, kg: last.kg, action: 'same', why: 'No increase this week: please see your doctor about your blood result first.' } : r;
}
const rxLine = r => `${r.sets} × ${r.reps} at ${prog.fmtW(r.kg, unit())}${r.day ? ` · ${r.day} day` : ''}`;
let curRx = null, curRxFor = null;
// 26 Dec 2026 (audit M16): there is one weight field for every lift, so it carries the lift it was filled in for. Hip thrust at
// 80 kg, then a first bench press: the bench used to be shown, and saved, at 80 kg. A new lift now starts empty.
let loadFor = null;
function setLoad(k, kg) { loadFor = k; $('#loadKg').value = kg > 0 ? +prog.toUnit(kg, unit()).toFixed(2) : ''; }
const loadNow = k => (k && loadFor === k ? parseFloat($('#loadKg').value) || null : null); // in her unit; null = nothing entered for this lift
const rxNow = k => (curRxFor === k ? curRx : k ? rxFor(k) : null); // the target shown for this lift, or worked out when its set-up was not opened
function showRx(k) {
  const item = LIB[k], cls = prog.liftClass(item); curRx = null; curRxFor = k;
  if (loadFor !== k) setLoad(k, null);
  $('#rxEditWrap').hidden = true;
  $('#swapBtn').hidden = !inPlan(k);
  if (!cls) {
    const it = (dayItems() || []).find(x => x[0] === k), sec = it && /^(\d+)\s*s$/.exec(String(it[2]));
    const bw = it && personal.bwTarget(S.sessions, k, sec ? { sets: it[1], secs: +sec[1] } : programScheme(k));
    $('#rxBox').hidden = !inPlan(k) && !bw;
    $('#rxPlates').hidden = true; $('#rxEdit').hidden = true; $('#rxWarm').hidden = true;
    if (bw) { $('#rxEyebrow').textContent = 'Today\'s target'; $('#rxLine').textContent = bw.line; $('#rxWhy').textContent = bw.why; }
    else if (inPlan(k)) { $('#rxLine').textContent = LIB[k].name; $('#rxWhy').textContent = 'Part of your programme. Not for you? Swap it.'; $('#rxEyebrow').textContent = 'In your programme'; }
    return;
  }
  $('#rxEdit').hidden = false;
  const r = rxFor(k); curRx = r;
  $('#rxBox').hidden = false; $('#rxBox').classList.toggle('lightwk', r?.action === 'light');
  $('#rxEyebrow').textContent = r?.action === 'light' ? 'Light week' : 'Today\'s target';
  const sc = programScheme(k);
  $('#rxLine').textContent = r ? rxLine(r) : sc ? `First time: ${sc.sets} × ${sc.lo === sc.hi ? sc.lo : sc.lo + '–' + sc.hi}, pick a weight you can do with good form` : 'First time: pick a weight you can lift 8 times with good form';
  $('#rxWhy').textContent = r ? r.why : 'Log the weight after your set and the app plans the next one from how it went.';
  const pl = r && cls.startsWith('big') ? prog.plates(r.kg, unit()) : null;
  $('#rxPlates').hidden = !pl; $('#rxPlates').textContent = pl ? pl.text : '';
  const wu = r && !setsToday(k) ? warm.warmupSets(LIB[k], r.kg, unit()) : [];
  $('#rxWarm').hidden = !wu.length; $('#rxWarm').textContent = wu.length ? `Warm-up first: ${warm.warmupLine(wu, unit())}` : '';
  $('#rxEditLbl').textContent = `Weight (${unit()})`; $('#rxKg').value = r ? +prog.toUnit(r.kg, unit()).toFixed(2) : '';
  if (r) setLoad(k, r.kg);
}
$('#rxEdit').onclick = () => { $('#rxEditWrap').hidden = !$('#rxEditWrap').hidden; if (!$('#rxEditWrap').hidden) $('#rxKg').focus(); };
$('#rxSave').onclick = () => {
  const v = parseFloat($('#rxKg').value); if (!(v > 0) || !exKey) return;
  const P = (S.prog ||= {}); P.override ||= {}; P.override[exKey] = { kg: prog.fromUnit(v, unit()), at: Date.now() };
  persist(); showRx(exKey); toast('Saved. The app will build from this weight.');
};
// After a set: what QK will ask for next time, and why.
function showNext({ corrected = false } = {}) {
  const item = LIB[exKey], box = $('#sNext');
  // First day on a weighted exercise: ask how many more reps were left, and set the next set from it.
  const firstDay = lastSet?.kg && prog.liftClass(item) && !S.sessions.some(s => s.ex === exKey && s.kg && new Date(s.at).toDateString() !== new Date().toDateString());
  const answered = lastSet?.rir != null;
  $('#rirBox').hidden = !firstDay || !!lastSet.demo || (answered && !corrected); // 20 Dec 2026: demo sets never calibrate (patch 03), so don't ask
  $$('#rirSeg button').forEach(b => b.classList.toggle('on', answered && +b.dataset.rir === lastSet.rir)); $('#rirNote').textContent = answered && corrected ? 'You changed this set. Tap your answer again to pick your next weight.' : 'You choose any change to your next weight.';
  if (!lastSet?.kg || !prog.liftClass(item)) { box.hidden = true; return; }
  const r = prog.nextFor(item, S.sessions, { unit: unit(), scheme: programScheme(exKey), micro: !!S.profile.micro, youth: isYouth(S.profile), beginner: TG.isBeginner(S.profile) });
  if (!r) { box.hidden = true; return; }
  box.hidden = false; $('#sNextLine').textContent = rxLine(r); $('#sNextWhy').textContent = r.why;
}
// Lines for the weekly message to the coach: what QK changed and why, so the coach can step in.
function progressionLines() {
  const W = 7 * 864e5, ids = [...new Set(S.sessions.filter(s => s.kg > 0 && !s.demo && Date.now() - s.at < W).map(s => s.ex))];
  const lines = ids.map(k => { const r = prog.nextFor(LIB[k], S.sessions, { unit: unit(), youth: isYouth(S.profile), beginner: TG.isBeginner(S.profile) }); return r && LIB[k] ? `${LIB[k].name}: ${rxLine(r)} (${r.why})` : null; }).filter(Boolean);
  const joints = JF.coachLines(S.jointFlags, LIB);
  return (lines.length ? '\nNext session targets:\n' + lines.join('\n') : '') + (joints.length ? '\nJoint pain flagged by the client this week:\n' + joints.join('\n') : '');
}
let stRange = '3M';
function renderStrength() {
  // Lifts with logged weights, most-trained first; the chart opens on the main one.
  const n = {}; for (const x of S.sessions) if (x.kg > 0 && !x.demo && !x.guided && LIB[x.ex]) n[x.ex] = (n[x.ex] || 0) + 1;
  const lifts = Object.keys(n).sort((a, b) => n[b] - n[a]);
  const sel = $('#stLift'), cur = lifts.includes(sel.value) ? sel.value : lifts[0];
  sel.innerHTML = lifts.map(k => `<option value="${k}" ${k === cur ? 'selected' : ''}>${esc(LIB[k].name)}</option>`).join('');
  const u = unit(), vol = prog.weeklyVolume(S.sessions, 8);
  const vmax = Math.max(1, ...vol);
  $('#volChart').innerHTML = `<div class="vol-bars" role="img" aria-label="Weekly volume, last 8 weeks">${vol.map((v, i) => `<i class="${i === 7 ? 'now' : ''}" style="height:${Math.max(4, v / vmax * 100)}%" title="${Math.round(prog.toUnit(v, u)).toLocaleString()} ${u}"></i>`).join('')}</div><p class="muted small" style="margin:6px 0 0">This week: ${Math.round(prog.toUnit(vol[7], u)).toLocaleString()} ${u}${vol[6] ? ` · last week ${Math.round(prog.toUnit(vol[6], u)).toLocaleString()} ${u}` : ''}</p>`;
  if (!cur) { $('#stChart').innerHTML = '<p class="empty">Log the weight after a set and your strength chart starts here.</p>'; $('#stNote').textContent = ''; $('#stDelta').textContent = ''; return; }
  const { points, change } = prog.strengthSeries(S.sessions, cur, stRange);
  $('#stTitle').textContent = LIB[cur].name;
  $('#stDelta').textContent = change == null ? '' : `${change >= 0 ? '+' : ''}${Math.round(change * 100)}%`;
  $('#stDelta').style.color = change > 0 ? 'var(--good)' : 'var(--muted)';
  const vals = points.map(p => prog.toUnit(p.e1rm, u));
  const fmtD = t => new Date(t).toLocaleDateString(undefined, stRange === '1M' || stRange === '3M' ? { day: 'numeric', month: 'short' } : { month: 'short' });
  $('#stChart').innerHTML = vals.length >= 2 ? lineChart(vals, { min: Math.floor(Math.min(...vals) * 0.95), max: Math.ceil(Math.max(...vals) * 1.03), labels: points.map(p => fmtD(p.t)), marks: points.map(p => p.pr) })
    : `<p class="empty">${vals.length ? 'One session so far in this range. Train it again to see the line.' : 'No sets of this lift in this range.'}</p>`;
  const best = Math.max(0, ...points.map(p => p.e1rm)), prs = points.filter(p => p.pr).length;
  $('#stNote').textContent = vals.length ? `Estimated 1-rep max, best ${prog.fmtW(best, u)}${prs ? ` · ${prs} personal best${prs > 1 ? 's' : ''} (gold dots)` : ''}.` : '';
}
$('#stLift').onchange = renderStrength;
$('#stRange').onclick = e => { const b = e.target.closest('[data-r]'); if (!b) return; stRange = b.dataset.r; $('#stRange').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); renderStrength(); };

/* ---------- QK's plan: every weight decided before the lifter asks ---------- */
const planToday = () => {
  const rows = brief.planRows(todayItems().map(x => x[0]), { lib: LIB, sets: S.sessions, unit: unit(), light: lightWeek(), schemeFor: programScheme, micro: !!S.profile.micro, pct: strengthPct(), week: blockWeek(), youth: isYouth(S.profile), beginner: TG.isBeginner(S.profile) });
  const rc = restCap();
  // Hybrid lighter/taper weeks set fewer sets per lift; the day's plan must use them (13 Dec 2026 review, training.md T06).
  const hyN = hyGymOn() ? Object.fromEntries(todayItems().map(([k, v]) => [k, parseInt(v, 10)]).filter(([, n]) => n > 0)) : null;
  return rows.map(x => { if (x.rx && rc && x.id in rc && rc[x.id] < x.rx.sets) x = { ...x, rx: { ...x.rx, sets: rc[x.id] } }; if (x.rx && hyN?.[x.id] && hyN[x.id] < x.rx.sets) x = { ...x, rx: { ...x.rx, sets: hyN[x.id] } }; if (!x.rx) return x; const a = adjustKg(x.id, x.rx.kg, x.rx.cls); if (!a.changed) return x; return { ...x, rx: { ...x.rx, kg: a.kg }, change: x.change === 'up' ? 'same' : x.change, tag: 'adjusted today', line: `${x.rx.sets} × ${x.rx.reps} · ${prog.fmtW(a.kg, unit())}`, why: a.note }; });
};
let planAll = false;
function renderPlan(rows) {
  // With a program, every item of the day is listed (runs and stations too); without one, only weighted lifts.
  const sets = Object.fromEntries(todayItems()), prg = !!activeProgram();
  const lifts = rows.filter(r => r.change !== 'none' || prg).map(r => (r.change === 'none' ? { ...r, line: (sets[r.id] || '').replace('×', ' × '), why: LIB[r.id]?.pattern ? 'QK counts your reps and checks your form.' : 'QK coaches you through it by voice.', tag: '' } : r));
  const card = $('#qkPlan');
  if (!lifts.length) { card.hidden = true; return; }
  card.hidden = false;
  const p = activeProgram(), newWeek = (S.prog?.briefWeek ?? -1) !== brief.weekOf(Date.now());
  const mw = p ? Math.min(4, Math.floor((Date.now() - (S.program.blockStart || S.program.start)) / (7 * 864e5)) + 1) : 0, pw = null;
  $('#planEyebrow').textContent = hyGymOn() ? 'Hybrid athlete · today\'s gym session' : p ? `${p.name} · month ${S.program.block || 1} · week ${mw} of 4${deloadWeek() ? ' · deload' : ''}` : 'QK\'s plan for today';
  renderNews();
  try { wlUI.render(); bpUI.render(); bsUI.render(); cnUI.render(); askUI.render(); } catch {}
  const known = lifts.filter(r => r.rx), needW = lifts.some(r => r.change === 'new');
  $('#planTitle').textContent = known.length ? (newWeek ? 'New week. Your weights are set.' : 'Your weights are set') : needW ? 'Pick your starting weights' : `Today: ${programDay()?.day?.name || 'your workout'}`;
  $('#planSummary').textContent = (brief.summary(known, { deload: deloadWeek() }) + (known.length ? ' Based on how your last session went. Just follow the numbers.' : needW ? ' Do your first set and the app plans every one after it.' : ' Tap Start workout and follow QK.')).trim();
  if (needW && quickMode() && !known.length) { $('#planTitle').textContent = 'First week: the app finds your weights'; $('#planSummary').textContent = 'Start each new exercise light and tap how it felt. The app sets the rest of your sets from that.'; }
  const dItems = dayItems() || [], lab = Object.fromEntries(SS.labels(dItems).map((l, i) => [dItems[i][0], l]));
  const raw = dayItemsRaw(), cap = capToday();
  $('#planTime').hidden = !raw;
  if (raw) {
    const shown = dayItems(), mins = Math.max(...sessionCap.sessionsOf(shown).map(x => warm.dayMinutes(x, warmCount(x), LIB))), full = warm.dayMinutes(raw, warmCount(raw), LIB);
    $('#planMins').textContent = cap ? `About ${mins} min (trimmed from ${full})` : `About ${mins} min`;
    $('#planTime').querySelectorAll('[data-cap]').forEach(b => { b.classList.toggle('on', +b.dataset.cap === cap); b.hidden = +b.dataset.cap >= full && +b.dataset.cap !== cap; });
    { // her usual finishing length, offered (never applied by itself, never over a hold): js/train-learn.js
      $('#lenOffer')?.remove();
      const lo = (() => { try { return TLEARN.lengthOffer(S, { plannedMinutes: full, hold: !!todayAdjust()?.hold, capOn: !!cap }); } catch { return null; } })();
      if (lo) { const d = document.createElement('p'); d.id = 'lenOffer'; d.className = 'small'; d.style.margin = '6px 0 0'; d.innerHTML = `${esc(lo.text)} <button type="button" class="linkbtn" data-len="yes">Use ${lo.minutes}</button> <button type="button" class="linkbtn" data-len="no">Not now</button>`;
        d.onclick = ev => { const b = ev.target.closest('[data-len]'); if (!b) return; if (b.dataset.len === 'yes') S.timeCap = { day: new Date().toDateString(), mins: lo.minutes }; else TLEARN.snoozeLength(S); persist(); renderToday(); };
        $('#planTime').after(d); }
    }
    // One line per exercise: if it was cut down and then skipped, just say skipped.
    const ft = fitToday(personal.readyItems(raw, todayAdjust(), LIB), cap), cut = Object.values(Object.fromEntries(ft.cut.map(c => [c.id, c])));
    const pairTxt = ft.paired ? `QK paired ${ft.paired * 2} extras into supersets to save time. ` : '';
    $('#planCut').hidden = !cut.length && !ft.paired && !ft.notes?.length;
    $('#planCut').textContent = pairTxt + (cut.length ? 'Trimmed: ' + cut.map(c => c.to ? `${LIB[c.id]?.name} ${c.from}→${c.to} sets` : `skipped ${LIB[c.id]?.name}`).join(', ') + '. Main lifts stay.' : ft.paired ? 'Same sets, less waiting.' : '') + (ft.notes?.length ? ' ' + ft.notes.join(' ') : '');
  }
  renderPlanAnswer(!!raw);
  const firstWeek = r => r.change === 'new' && quickMode();
  $('#planRows').innerHTML = lifts.map((r, i) => `<button type="button" class="plan-row ${r.change} ${i >= 4 && !planAll ? 'more' : ''}" data-train="${r.id}"><b>${lab[r.id] ? `<span class="ss">${lab[r.id]}</span> ` : ''}${esc(r.name)}</b><span class="tgt">${esc(firstWeek(r) ? r.line.replace('pick weight', 'the app finds it') : r.line)}</span>${r.change === 'new' || r.change === 'none' ? '' : `<span class="why">${esc(r.why)}</span>`}<span class="chg">${esc(r.tag || '')}</span>${platesFor(r)}</button>`).join('')
    + (lifts.length > 4 && !planAll ? `<button type="button" class="linkbtn" id="planAllBtn">Show all ${lifts.length} exercises</button>` : '');
}
const platesFor = r => { const pl = r.rx && r.rx.cls?.startsWith('big') ? prog.plates(r.rx.kg, unit()) : null; return pl ? `<span class="plates">${esc(pl.text)}</span>` : ''; };
// The plan, out loud: the weekly summary then each lift's target.
function planSpeech() {
  const rows = planToday().filter(r => r.rx);
  if (!rows.length) return '';
  return `${brief.summary(rows, { deload: deloadWeek() })} ${rows.map(r => `${r.name}: ${brief.spokenTarget(r, unit()).replace(/^Today: /, '')}`).join(' ')}`;
}
$('#planTime').onclick = e => {
  if (e.target.closest('[data-capask]')) return void DEC.openTimeToday(); // "Other": her own number, previewed first (js/decision-ui.js)
  const b = e.target.closest('[data-cap]'); if (!b) return;
  const m = +b.dataset.cap, today = new Date().toDateString();
  S.timeCap = capToday() === m ? null : { day: today, mins: m }; persist(); renderToday();
  if (S.timeCap) say(`Got it. ${m} minutes. I've trimmed today's workout and kept your main lifts.`, { priority: 'high' });
};
// "Not training today?" on a planned day: the person's own answer, kept for the learning model (js/personal-model-app.js).
// It changes nothing in the plan: the same session is still next, and training later today still counts as done.
const PLAN_ANS_NOTE = { rescheduled: 'Noted: you\'ll do it another day. This session stays next.', missed: 'Noted: skipping today. This session stays next.', completed: 'Noted: you trained today.' };
function renderPlanAnswer(hasWorkout) {
  const el = $('#planAns'), planned = (S.plan?.days || []).includes(new Date().getDay()) && !programDay()?.doneToday;
  el.hidden = !hasWorkout || !planned; if (el.hidden) return;
  const a = PMA.planAnswer(S);
  el.innerHTML = a ? `<span>${PLAN_ANS_NOTE[a]}</span><span class="tc-btns"><button type="button" data-planans="undo">Undo</button></span>`
    : '<span>Not training today?</span><span class="tc-btns"><button type="button" data-planans="rescheduled">Another day</button><button type="button" data-planans="missed">Skipping today</button></span>';
}
$('#planAns').onclick = e => {
  const b = e.target.closest('[data-planans]'); if (!b) return;
  const v = b.dataset.planans; PMA.answerPlan(S, v === 'undo' ? null : v);
  try { PMA.update(S, dayBrainUI.decision()); } catch {}
  persist(); renderPlanAnswer(true);
};
$('#planListen').onclick = () => { const t = planSpeech(); if (t) say(t, { id: 'plan_' + Date.now(), priority: 'now' }); };

/* ---------- One-tap workout: QK walks the lifter through every set ---------- */
// Start once. After each set the rest timer runs by itself; when it ends, the next set starts (same
// exercise: the camera reopens straight away) or the next exercise's setup opens. The weights are already
// filled in, so the lifter only lifts.
let flow = null;
function plannedSets(k) {
  const row = planToday().find(r => r.id === k); if (row?.rx) return row.rx.sets;
  const it = todayItems().find(x => x[0] === k); return parseInt(it?.[1], 10) || 3;
}
// The next exercise, following supersets and circuits (A1 → A2 → rest → A1 …).
const flowStep = () => {
  if (!flow) return null;
  const items = dayItems() || todayItems().map(([k, s]) => [k, parseInt(s, 10) || 3]);
  const its = items.filter(it => flow.items.includes(it[0]));
  return SS.nextUp(its, Object.fromEntries(its.map(it => [it[0], setsToday(it[0])])), Object.fromEntries(its.map(it => [it[0], plannedSets(it[0])])), exKey);
};
const flowNextId = () => flowStep()?.id;
function hrToday() {
  const hr = (S.vitals || []).filter(v => v.bpm && (v.kind === 'hr' || v.kind === 'hrv')), t = todayKey();
  const now = hr.filter(v => new Date(v.at).toDateString() === t).pop()?.bpm, past = hr.filter(v => new Date(v.at).toDateString() !== t && Date.now() - v.at < 30 * 864e5).map(v => v.bpm).sort((a, b) => a - b);
  return past.length >= 3 && now ? { restHr: now, baseHr: past[Math.floor(past.length / 2)] } : {};
}
/* ---------- Workout overview (Everfit-style, QK 2026-12-04) ----------
   Start on the Training card opens one screen. Optimise pass 2026-12-10: Start sits at the top, under the title, so
   it never needs a scroll; then QK's plan for today; today's one readiness answer (the Home card's, with Change, or
   the same one-tap question if not answered yet; optional); the camera line; and Log it / Rate effort folded away.
   The warm-up is no longer a tick here: it is the first card in the workout list (renderWorkLog), so it never blocks
   the sets. */
let ovChange = false;
const warmedToday = () => (S.classes || []).some(r => r.routine === 'drills' && new Date(r.at).toDateString() === new Date().toDateString());
const askReadyHere = () => S.prefs?.checkin !== false && !!activeProgram();
function startFlow() { openOverview(); }
// One plan before any session starts or resumes (ChatGPT review 02B, 2026-12-12): wait for today's brain decision on a
// cold start, then refuse to start loaded work on a safety hold. Deep links, reminders and voice all come through here.
let planWaited = false; let staleWaited = false;
function holdGuard() {
  let hold = false, why = ''; try { const a = todayAdjust(); hold = !!a?.hold; why = a?.note || ''; } catch { /* no brain yet */ }
  // 23 Dec 2026: say the real reason when the hold carries one (a rehab safety check, a doctor's hold), not one general line.
  if (hold) { toast(why || 'Rest today: your check-in or health data says no training. Rehab and mobility are still open.'); renderNext(); return true; }
  // 23 Dec 2026 (master brief section 12 B, tests/master12-b-restricted.test.mjs B2, B9): the day plan's hold was the only
  // thing read here, so a doctor's "do not exercise", a rehab warning sign, a safety stop or an ill day (fever) stopped
  // Home and the step challenge but not the workout itself. The activity gate already knows all of them (one source,
  // js/activity-gate.js); this only ever blocks, and says the gate's own line. A rest the member chose, a pause or a
  // finished programme are their own choices and do not block a start they ask for.
  let g = null; try { g = gateNow(); } catch { g = null; }
  if (!g || !Array.isArray(g.reasons)) { toast(UNREAD_STOP); return true; } // 26 Dec 2026 (audit T20): a check that could not run is not permission
  const hard = g.reasons.find(r => HARD_STOPS.includes(r));
  if (hard) { toast(g.reason === hard ? g.text : 'Training is off today. Open Home to see why.'); renderNext(); return true; }
  // 23 Dec 2026 (acceptance journeys 03 and 08): today's one decision is asked again at the moment of the start, so a
  // restriction that arrived after the screen was drawn still stops it. Blocks only for the same hard stops as above.
  const again = DEC.mayDo('start-workout');
  const stop = startStop(again); if (stop) { toast(stop); renderNext(); return true; }
  return false;
}
/**
 * 25 Dec 2026 (Digital Twin brief, section 04, "check again at the point of execution"): the hard stops alone, asked of
 * today's one decision at the tap. For starts that a plain rest day leaves open (a stretch or mobility class) but a
 * doctor's hold, an urgent finding, a rehab warning, an ill day or a missing safety check must still stop.
 */
function hardStopGuard(action = 'start-workout') {
  const may = DEC.mayDo(action);
  const stop = startStop(may); if (stop) { toast(stop); return true; }
  return false;
}
// 26 Dec 2026 (audit T20): the line to show when this answer stops a start, or null. The facts can fail to load, and the
// decision then comes back as 'unknown' (or with no usable answer): that stops the start too. A rest day the member chose, a
// "recover" check-in, a pause or a finished programme still leave the start to them.
function startStop(may) {
  if (may?.ok === true) return null;
  if (typeof may?.reason !== 'string' || may.reason === 'unknown') return UNREAD_STOP;
  return HARD_STOPS.includes(may.reason) ? may.text || 'Training is off today. Open Home to see why.' : null;
}
const UNREAD_STOP = 'Today\'s safety check could not be read, so nothing was started. Please try again. Logging and your history are open.';
const HARD_STOPS = ['unchecked', 'doctor', 'safety-stop', 'medical', 'warning', 'ill']; // 25 Dec 2026: 'unchecked' = the safety check did not arrive (js/decision.js v2)
function openOverview() {
  if (!planWaited && !dayBrainUI.decision?.()) { planWaited = true; return Promise.resolve(dayBrainUI.refresh?.()).catch(() => null).then(() => openOverview()); }
  // 23 Dec 2026: a check-in or safety fact changed since today's decision was made: decide again first, once (js/brain-today-ui.js stale).
  if (!staleWaited && dayBrainUI.stale?.()) { staleWaited = true; return Promise.resolve(dayBrainUI.refresh?.()).catch(() => null).then(() => { try { openOverview(); } finally { staleWaited = false; } }); }
  if (holdGuard()) return;
  const ids = todayItems().map(x => x[0]); if (!ids.length) return runFlow();
  ovChange = false;
  // Coached mode (QK takes you through each set) still leads with the warm-up, so its switch stays here; the quick
  // workout list shows the warm-up as its first card instead.
  const wu = !quickMode() && !warmedToday() ? routines.warmupFor(ids, LIB) : null;
  openSheet(`<div><span class="eyebrow">Today's workout</span><h2 class="display h2" id="rsheetTitle" style="margin-top:6px;font-size:1.4rem">${esc(todayName?.() || 'Your workout')}</h2></div>
    <div id="ovStart"></div>
    <div class="ov-ready stack" id="ovReady" hidden></div>
    <div id="ovPlan"></div>
    ${wu ? `<label class="ov-warm"><input type="checkbox" id="ovWarm" ${S.prog?.skipDrills ? '' : 'checked'}><span><b>Warm up first</b><span class="muted small">${esc(wu.name)} · ${classes.minutes(wu)} min, picked for today</span></span></label>` : ''}
    <button type="button" class="cam-line" data-ovcam>Or just start moving: the camera recognises your exercise</button>
    <details class="fold ov-other" id="ovOther"><summary class="small">Trained without the app?</summary>
      <p class="log-line" style="margin:6px 0 0"><button class="linkbtn" type="button" data-ovlog="log">Log it</button> · <button class="linkbtn" type="button" data-ovlog="rate">Rate effort</button></p></details>`);
  const plan = $('#qkPlan'); $('#ovPlan').appendChild(plan); plan.classList.add('in-ov');
  $('#ovStart').appendChild($('#planStart'));
  drawOvReady();
  $('#rsheetBody').onclick = ovClick;
}
// The overview borrows QK's plan card and its Start button; give them back whenever the sheet closes or changes.
function homePlan() {
  const pl = $('#qkPlan'), st = $('#planStart'); if (!pl) return;
  if (st && st.parentElement !== pl) pl.appendChild(st);
  if (pl.parentElement?.id !== 'qkHome') { $('#qkHome').appendChild(pl); pl.classList.remove('in-ov'); }
}
function drawOvReady() {
  const box = $('#ovReady'); if (!box) return;
  box.hidden = !askReadyHere(); if (box.hidden) return;
  const c = todayCheck(), r = readyToday();
  const btns = `<div class="seg" role="group" aria-label="How do you feel today?">${Object.entries(R1.FEEL_WORD).map(([v, l]) => `<button type="button" data-ovfeel="${v}" class="${c?.feel === v ? 'on' : ''}" aria-pressed="${c?.feel === v}">${l}</button>`).join('')}</div>`;
  box.innerHTML = c && !ovChange
    ? `<p style="margin:0" id="ovFeelNow"><b>Today: ${esc(R1.feelWord(c))}</b> <button type="button" class="linkbtn" data-ovfeelchange>Change</button></p>`
      + (r?.load < 1 ? `<p class="ready-note ${r.level}" style="margin:0">${esc(r.note)}</p>${r.level === 'rest' ? '<button class="ghost" type="button" id="rqRecover">Recovery session instead</button>' : ''}${acceptedToday(S, todayKey()) && !(S.checkin?.day === todayKey()) ? ' <button type="button" class="linkbtn" data-oveasierundo>Undo</button>' : ''}`
        : readyHeld().offer ? '<p class="ready-note" style="margin:0" id="ovOffer">Your check-in points to an easier day. Your plan stays as written unless you choose an easier session.</p><button class="ghost" type="button" data-oveasier>Make today easier</button>' : '')
    : `<div><b>How do you feel today?</b> <span class="muted small">Optional. The app adjusts today's weights.</span></div>${btns}`;
}
function ovClick(e) {
  const f = e.target.closest('[data-ovfeel]');
  // This prompt says "The app adjusts today's weights", so a tap here is her choice of that (today only).
  if (f) { setTodayFeel(f.dataset.ovfeel); S.readyOffer = { day: todayKey(), at: Date.now(), via: 'workout-start' }; persist(); ovChange = false; renderToday(); return drawOvReady(); }
  if (e.target.closest('[data-oveasier]')) { S.readyOffer = { day: todayKey(), at: Date.now(), via: 'workout-start' }; persist(); toast('Easier session set for today only.'); renderToday(); return drawOvReady(); }
  if (e.target.closest('[data-oveasierundo]')) { delete S.readyOffer; persist(); toast('Undone. Today goes back to your plan.'); renderToday(); return drawOvReady(); }
  if (e.target.closest('[data-ovfeelchange]')) { ovChange = true; return drawOvReady(); }
  if (e.target.id === 'rqRecover') { closeSheet(); return startClass(routineById('restDay15')); }
  if (e.target.closest('[data-ovcam]')) { closeSheet(); return startAuto(); }
  const lg = e.target.closest('[data-ovlog]'); if (lg) { closeSheet(); return $(lg.dataset.ovlog === 'log' ? '#checkinBtn' : '#logSession').click(); }
}
document.addEventListener('change', e => { if (e.target.id === 'ovWarm') { (S.prog ||= {}).skipDrills = !e.target.checked; persist(); } });
// Start: straight to the sets. The quick workout list shows the warm-up as its first card; the coached flow (QK takes
// you through every set) still leads with the warm-up unless it was turned off.
function runFlow() {
  askWorkoutTypes().catch(() => {}); // connected to Apple Health before workout calories existed: ask once for them
  $('#rsheetBody').onclick = null;
  const ids = todayItems().map(x => x[0]);
  if (!quickMode() && !S.prog?.skipDrills && !warmedToday()) return startClass(routines.warmupFor(ids, LIB), { then: () => beginFlow(ids) });
  beginFlow(ids);
}
function beginFlow(ids) {
  if (holdGuard()) return;
  flow = { items: ids }; voiceListen(true);
  if (quickMode()) { say(`Let's go. ${ids.length} exercises today. Your weights are filled in. Tick each set as you finish it.`, { id: 'flow_start', priority: 'high' }); return openWorkLog(ids); }
  say(`Let's go. ${flow.items.length} exercises today. I'll take you through every set.`, { id: 'flow_start', priority: 'high' });
  nextInFlow(true);
}
function nextInFlow(first, finish) {
  if (!flow) return;
  const k = flowNextId();
  stopRest(); dropSetPose(); $('#summary').hidden = true; $('#flowNext').hidden = true;
  // Workout list on: after a camera set or a coached exercise, go back to the list (the list finishes the workout).
  if (!finish && wl && wl.day === todayKey() && quickMode()) { $('#setup').hidden = true; tab('workout'); renderWorkLog(); return wlFocus(exKey); }
  if (!k || finish) return finishFlow();
  function finishFlow() {
    const trained = flow.items; flow = null; voiceListen(false); keepAwake(false); tab('train'); renderToday();
    const st = routines.stretchFor(trained, LIB);
    const b = workoutBurn();
    const doneIds = [...new Set(S.sessions.filter(s => !s.demo && dayKey(s.at) === dayKey(Date.now()) && s.type !== 'W').map(s => s.ex))];
    const mus = MF.mainMuscles(doneIds, LIB), joints = doneIds.filter(id => LIB[id] && (LIB[id].kind || 'gym') === 'gym' && !CARDIO.isCardio(id, LIB[id])).map(id => ({ id, name: LIB[id].name }));
    if (showDone({ burn: b.now, rate: { stretch: `${classes.minutes(st)} min`, onRate: r => saveFeel(r, true), onDislike: () => { OPP.recordFelt(S, dayKey(Date.now()), 'disliked'); persist(); }, onNote: saveWorkoutNote, onStretch: () => startClass(st), muscles: mus, onMuscle: saveMuscleFeel, joints, onJoint: saveJointFlag, restAsk: restAskDue() ? answerRestAsk : null } })) { b.later(); if (bodyReviewOn(S)) { const wid = S.sessions.filter(s => !s.demo && s.workoutId && dayKey(s.at) === dayKey(Date.now())).at(-1)?.workoutId; twinMod().then(m => m.doneContext(twinHost(), wid)).catch(e => console.warn('body review', e)); } try { ENTRY.offerAfterDone({ demo: !doneIds.length }); } catch (e) { console.warn('invite', e); } return; }
    say('Workout done. Every set is logged and your next session is already planned. Cool-down stretch? Six minutes.', { id: 'flow_done', priority: 'high' });
    toast('Workout done ✓ Next session is planned.');
    cooldownOffer(trained);
    return;
  }
  function cooldownOffer(trained) {
    const st = routines.stretchFor(trained, LIB);
    openSheet(`<div><span class="eyebrow">Workout done ✓</span><h2 class="display h2" id="rsheetTitle" style="margin-top:6px;font-size:1.3rem">Cool-down stretch · ${classes.minutes(st)} min</h2></div>
      <div class="rq"><span class="small">How was today's workout?</span><div class="seg" id="feelSeg">${[['easy', 'Too easy'], ['right', 'Just right'], ['hard', 'Too hard']].map(([v, l]) => `<button type="button" data-feelr="${v}">${l}</button>`).join('')}</div></div>
      <p class="muted small" style="margin:0">${esc(st.tagline)} Helps you feel looser tomorrow.</p>
      <div class="btn-row"><button class="ghost" type="button" id="cdSkip">Not now</button><button class="cta" type="button" id="cdGo">Stretch with QK</button></div>`);
    $('#cdGo').onclick = () => { closeSheet(); startClass(st); };
    $('#cdSkip').onclick = () => closeSheet();
    return;
  }
  const n = setsToday(k) + 1, of = plannedSets(k);
  if (!first && k === exKey && lastSource === 'camera' && exFor(k) && !quickMode()) { // quick log stays in quick log
    say(`Set ${n} of ${of}.`, { id: 'flow_set_' + Date.now(), priority: 'high' });
    return startLive({ mode: 'form', source: 'camera' });
  }
  if (!first) tab('train');
  openSetup(k);
}
function showFlowNext() {
  const st = flowStep(), k = st?.id, box = $('#flowNext');
  // Superset partner next: a short switch-over instead of the full rest.
  if (flow && st && !st.rest && k !== exKey) { stopRest(); restLeft = restTotal = 15; drawRest(); $('#restWhy').textContent = 'Superset: straight to the next exercise'; $('#restCard').hidden = false; $('#restBtn').click(); }
  if (!flow) { box.hidden = true; return; }
  box.hidden = false;
  if (!k) { $('#flowNextLine').textContent = 'That was the last set'; $('#flowNextSub').textContent = 'Tap Go now to finish. Everything is saved.'; return; }
  const row = planToday().find(r => r.id === k), n = setsToday(k) + 1, of = plannedSets(k);
  $('#flowNextLine').textContent = k === exKey ? `Set ${n} of ${of}` : `${LIB[k].name}`;
  $('#flowNextSub').textContent = k === exKey ? `${LIB[k].name}${row?.rx ? ' · ' + row.line : ''}` : `${of} sets${row?.rx ? ' · ' + row.line : ''}. Set up your phone for it while you rest.`;
}
$('#flowGo').onclick = () => nextInFlow();
$('#planStart').onclick = () => { closeSheet(); runFlow(); };

/* ---------- Training-day reminders ---------- */
$('#remindCal').onclick = () => {
  const text = icsFor(S.plan, { name: S.profile.name, url: location.href.split('#')[0].split('?')[0] + '?start=today' });
  if (!text) return toast('Pick your training days first.');
  const url = URL.createObjectURL(new Blob([text], { type: 'text/calendar' }));
  const a = document.createElement('a'); a.href = url; a.download = 'shred-qk-training.ics'; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  toast('Open the file to add it to your calendar.');
};
$('#remindNotify').onclick = async () => {
  const LN = nativeLN();
  if (LN) { // iPhone: real notifications on training days, even with the app closed (A-to-Z #2)
    const ok = await askNotifyPermission();
    S.profile.remind = ok; (S.prog ||= {}).remindSince = Date.now(); persist();
    await syncTrainReminders(true); renderRemindNote();
    return toast(ok ? 'Done. You\'ll get a reminder 30 minutes before each training day.' : 'Notifications are off for Shred. Turn them on in Settings, or use the calendar reminders.');
  }
  if (!('Notification' in window)) return toast('This phone doesn\'t support app notifications. Use the calendar reminders.');
  const p = await Notification.requestPermission();
  S.profile.remind = p === 'granted'; persist();
  if (p === 'granted' && cloud?.signedIn) enablePush(owner.pin(cloud).cloud).catch(() => {}); // also when the app is closed; pinned to the account asking (19 Dec 2026)
  toast(p === 'granted' ? 'Done. The app will remind you on training days.' : 'Notifications are off. The calendar reminders still work.');
  checkReminder();
};
// When the app is open on a training day and it's nearly time, show today's plan as a notification.
async function checkReminder() {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  // 23 Dec 2026 (Codex regression brief, Phase 6): one decision (js/reminders.js trainAlertNow) that also reads the
  // notification preference; "Off" was obeyed when scheduling on iPhone but not here.
  if (!trainAlertNow(S, { skip: gateSkip, hold: faithHold })) return;
  const rows = planToday().filter(r => r.rx);
  const body = rows.length ? rows.slice(0, 4).map(r => `${r.name}: ${r.line}`).join('\n') : `${todayName()}: ${todayItems().length} exercises. Your weights are set.`;
  const t = LNX.lockText({ title: `Time to train${S.profile.name ? ', ' + S.profile.name : ''}`, body }); // name and plan only by choice (decision H)
  try {
    const reg = await navigator.serviceWorker?.getRegistration?.();
    reg ? reg.showNotification(t.title, { body: t.body, icon: 'icons/icon-192.png', tag: 'qk-train' }) : new Notification(t.title, { body: t.body, tag: 'qk-train' });
    (S.prog ||= {}).notifiedOn = new Date().toDateString(); persist();
  } catch {}
}
// iPhone: keep the next 7 days of training-day notifications scheduled. After 2 planned days in a row with a
// reminder and no training they stop (nudges fade and ignored ones annoy); the settings line says so and the button
// turns them back on.
const nativeLN = () => (globalThis.Capacitor?.isNativePlatform?.() && globalThis.Capacitor.Plugins?.LocalNotifications) || null;
const trainedDaySet = () => new Set([...S.sessions.filter(x => !x.demo), ...(S.checkins || [])].map(x => new Date(x.at).toDateString()));
const gateSkip = d => gateNow(d.getTime())?.exercise === false; // the activity gate's answer for that day
// 25 Dec 2026 (Pakistan and UAE fit): training reminders keep clear of prayer times, Friday prayer and iftar
// (js/reminders.js faithWindows). Only for a member who switched prayer times on herself, and only while the launch
// switch faithReminders is on (it ships off). Off, or prayer times off: both answers are "no change".
const faithOn = () => { try { return !!S.prefs?.prayer?.on && launchFlag('faithReminders'); } catch { return false; } };
const faithMove = t => { try { return faithOn() ? faithShift(t, faithWindows(prayer.prayerTimes(new Date(t), prayerOpts()), { ramadan: personal.ramadanOn(S.profile, t) })) : { at: t, why: null }; } catch { return { at: t, why: null }; } };
const faithShiftAt = t => faithMove(t).at, faithHold = t => faithMove(t).why != null;
const trainMisses = () => trainMissCount(S, { leadMin: EXP.leadNow(S), skip: gateSkip }); // 23 Dec 2026 (Codex P6): a held day is not a miss
let trainSig = null;
async function syncTrainReminders(force = false) {
  const LN = nativeLN(); if (!LN) return;
  if (wiping) return;
  const list = trainSchedule(S, { leadMin: EXP.leadNow(S), skip: gateSkip, shift: faithShiftAt }).filter(r => !TRIP.remindersQuiet(S, OPP.todayKey(r.at))); // 25 Dec 2026: gym reminders are quiet on the days of a trip the member accepted (js/trip.js) // [] when reminders or notifications are off (23 Dec 2026, Codex P6: the same decision the tests call)
  const sig = JSON.stringify(list);
  if (!force && sig === trainSig) return;
  try {
    await LN.cancel({ notifications: Array.from({ length: TRAIN_MAX }, (_, i) => ({ id: TRAIN_ID_BASE + i })) });
    if (list.length) {
      if ((await LN.checkPermissions()).display !== 'granted') return; // try again next time: they may allow it in Settings
      const name = S.profile.name ? `, ${S.profile.name}` : '';
      await LN.schedule({ notifications: list.map(r => ({ id: r.id, ...LNX.lockText({ title: `Training soon${name}`, body: 'Your weights are set. Open Shred and tap Start.' }), schedule: { at: new Date(r.at) }, extra: { url: './?start=today' } })) });
    }
    trainSig = sig; // only once done, so a failure or a missing permission is retried
  } catch (e) { console.warn('training reminders', e); }
}
function renderRemindNote() {
  const el = $('#remindNote'); if (!el || !nativeLN()) return;
  const paused = S.profile.remind && S.prog?.remindSince && trainMisses() >= 2;
  if (S.profile.remind && S.prog?.remindSince && noReminderTime(S.plan)) { el.textContent = `Your training time (${S.plan?.time || ''}) is in quiet hours (23:00–08:00), so there's no reminder before it. Pick a time from 08:30 to get one.`; return; }
  el.textContent = paused ? 'Reminders paused after 2 training days in a row without a session. Change your days above, or tap "Remind me in the app" to turn them back on.'
    : S.profile.remind && S.prog?.remindSince ? 'On: a reminder 30 minutes before each training day, even with the app closed. They pause after 2 missed days in a row.' + (faithOn() ? ' With prayer times on, a reminder that would land on a prayer time, Friday prayer or iftar waits until after it.' : '')
    : 'Your calendar reminds you on training days, 30 minutes before. Or let the app send a reminder 30 minutes before each training day.';
}
setInterval(() => { checkReminder(); syncTrainReminders(); }, 5 * 60e3); document.addEventListener('visibilitychange', () => { if (!document.hidden) { checkReminder(); renderRemindNote(); } syncTrainReminders(); }); // also on hiding: the last change is scheduled before iOS suspends the app
setTimeout(() => { syncTrainReminders(); renderRemindNote(); }, 1500);
setTimeout(() => offerBackup(), 1500); document.addEventListener('visibilitychange', () => { if (!document.hidden) offerBackup(); });

/* ---------- Monthly refresh: new month, same formula ---------- */
const MONTH = 28 * 864e5;
const inPlan = k => !!activeProgram()?.plan.some(d => d.items.some(it => it[0] === k));
// Reps done cleanly in the last 4 weeks (form quality for the volume decision).
const cleanRate = () => { const from = Date.now() - MONTH, xs = S.sessions.filter(x => x.at >= from && !x.demo && !x.guided && !x.manual && !x.edited && x.reps); const r = xs.reduce((a, x) => a + x.reps, 0); return r ? xs.reduce((a, x) => a + Math.min(x.good || 0, x.reps), 0) / r : 1; };
// Days a week. `how`: 'auto' (QK judged it), 'manual' (the lifter chose), 'undo'.
function setDays(n, how, extra = {}) {
  const P = S.program, def = P && programById(P.id); if (!def || !freq.canAdapt(def)) return;
  const from = P.days || def.days; if (n === from) return;
  Object.assign(P, { days: n, daysSince: Date.now(), restartAt: (P.log || []).length }, extra);
  if (S.plan && how !== 'plan') { S.plan.days = freq.usualDays(P.log, n); S.profile.weeklyGoal = n; }
  if (S.plan?.days?.length) S.profile.trainDays = S.plan.days.length; // Nutrition's calories follow (js/food.js programDays)
  persist();
}
function autoDays() {
  const P = S.program, def = P && programById(P.id); if (!def || !freq.canAdapt(def)) return;
  const cur = P.days || def.days, j = freq.judgeDays(P.log, { current: cur, since: P.daysSince || P.start, hold: P.daysHold || 0 });
  if (!j || (P.daysNote && !P.daysNote.seen && P.daysNote.pending)) return;
  // 17 Dec 2026 (QK master prompt rev 3, §4 and section B): a weekly change is a proposal with a before and after,
  // applied only on "Sounds good", bound to the plan revision it was made against. It never changes the week by itself.
  P.daysNote = { from: cur, to: j.days, counts: j.counts, dir: j.dir, at: Date.now(), seen: false, pending: true, baseSig: OPP.planSig(S), account: BRK.accountOf(S) };
  persist(); say(daysLine(P.daysNote, true), { id: 'days_' + j.days, priority: 'high' });
  renderPrograms();
}
const daysLine = (n, spoken) => n.dir === 'down'
  ? `${spoken ? 'I' : 'QK'} suggest${spoken ? '' : 's'} ${n.to} days a week instead of ${n.from}. You trained ${n.counts.join(', ')} days the last ${n.counts.length} weeks. Same weekly sets for every muscle, packed into ${n.to} sessions. Nothing changes unless you say so.`
  : `${spoken ? 'I' : 'QK'} suggest${spoken ? '' : 's'} going up to ${n.to} days a week. You trained ${n.counts.join(', ')} days the last ${n.counts.length} weeks. Same weekly sets, shorter sessions. Nothing changes unless you say so.`;
function renderDaysNews() {
  const n = S.program?.daysNote, show = n && !n.seen;
  for (const box of [$('#daysNews'), $('#heroDaysNews')]) {
    if (!box) continue;
    box.hidden = !show; if (!show) continue;
    box.innerHTML = `<b>${n.pending ? `Try ${n.to} days a week?` : `Now ${n.to} days a week`}</b><p class="small" style="margin:0">Now: ${n.from} days · After: ${n.to} days</p><p class="muted small">${esc(daysLine(n))}</p><div class="btn-row"><button class="ghost" type="button" data-daysundo>Keep ${n.from} days</button><button class="cta" type="button" data-daysok>Sounds good</button></div>`;
  }
}
document.addEventListener('click', e => {
  const ok = e.target.closest('[data-daysok]'), undo = e.target.closest('[data-daysundo]'), n = S.program?.daysNote;
  if (!n || !(ok || undo)) return;
  n.seen = true;
  if (n.pending) { // a suggestion: "Sounds good" applies it once, if the plan and account are what it was made for
    n.pending = false;
    if (ok && n.baseSig === OPP.planSig(S) && (!n.account || n.account === BRK.accountOf(S))) { setDays(n.to, 'auto', { daysNote: { ...n } }); toast(`Done. ${n.to} days a week from now on.`); }
    else if (ok) toast('Your plan changed since this suggestion, so nothing was changed.');
    else { S.program.daysHold = Date.now() + 28 * 864e5; toast(`Kept ${n.from} days a week. QK won't suggest it again for 4 weeks.`); }
  }
  else if (undo) { setDays(n.from, 'undo', { daysHold: Date.now() + 28 * 864e5 }); if (n.planDays?.length && OPP.planSig(S) === n.sigAfter) S.plan.days = n.planDays; persist(); toast(`Kept ${n.from} days a week. QK won't change it for 4 weeks.`); }
  persist(); renderToday(); renderPrograms();
});
function rollMonth() {
  const P = S.program, def = P?.id && programById(P.id); if (!def) return;
  P.blockStart ||= P.start; P.block ||= 1;
  if (Date.now() - P.blockStart < MONTH) return;
  const nb = refresh.nextBlock(def, { block: P.block, plan: P.plan || def.plan }, { lib: LIB, avoid: avoidList(), compliance: refresh.compliance(P, P.days || def.days), clean: cleanRate(), keep: personal.favourites(S.sessions) });
  const weak = personal.weakPoints(S.sessions, LIB, { plan: nb.plan, have: personal.equipNow(S.profile), pain: painNow(), avoid: avoidList() });
  if (weak.length) nb.plan = personal.addWeak(nb.plan, weak);
  const recap = BESTS.blockRecap(S.sessions || [], P.blockStart, Date.now()); // start vs now on the main lifts (fix #13)
  Object.assign(P, { block: nb.block, plan: nb.plan, blockStart: Date.now(), news: { block: nb.block, changes: nb.changes, note: nb.note, weak, recap, seen: false } });
  persist();
  say(`Month ${nb.block} of ${def.name} is ready. ${nb.changes.length} new exercises, same formula. ${nb.note}`, { id: 'month_' + nb.block, priority: 'high' });
}
function renderNews() {
  renderDaysNews(); renderPersonalNotes();
  const n = S.program?.news, box = $('#planNews');
  if (!n || n.seen) { box.hidden = true; return; }
  box.hidden = false;
  $('#newsTitle').textContent = n.recap?.length ? `Month ${n.block - 1} done. Month ${n.block} is ready` : `Month ${n.block} is ready: new exercises, same formula`;
  $('#newsNote').textContent = n.note;
  $('#newsList').innerHTML = (n.recap || []).map(r => `<li class="recap"><b>${esc(LIB[r.ex]?.name || r.ex)}</b>: estimated 1-rep max ${r.from} → <b>${r.to} kg</b>${r.to > r.from ? ' ↑' : ''}</li>`).join('') + (n.weak || []).map(w => `<li><b>+ ${esc(LIB[w.id]?.name || w.id)}</b>: ${esc(w.why)}</li>`).join('') + n.changes.slice(0, 6).map(c => `<li>${esc(LIB[c.from]?.name || c.from)} → <b>${esc(LIB[c.to]?.name || c.to)}</b></li>`).join('') + (n.changes.length > 6 ? `<li class="muted">and ${n.changes.length - 6} more</li>` : '');
}
$('#newsOk').onclick = () => { if (S.program?.news) { S.program.news.seen = true; persist(); renderNews(); } };
// Swap an exercise the lifter doesn't like: similar options, and it never comes back in later months.
$('#swapBtn').onclick = () => {
  const k = exKey, plan = activeProgram()?.plan; if (!plan) return;
  const exclude = plan.flatMap(d => d.items.map(it => it[0]));
  const opts = refresh.alternatives(k, LIB, { avoid: avoidList(), exclude, n: 16 }).filter(id => personal.canDo(LIB, id, personal.equipNow(S.profile)) && !personal.hurts(LIB, id, painNow())).slice(0, 6);
  if (!opts.length) return toast('No close alternatives for this one.');
  $('#setup').hidden = true;
  openSheet(`<div><span class="eyebrow">Swap exercise</span><h2 class="display h2" id="rsheetTitle" style="margin-top:6px;font-size:1.3rem">Instead of ${esc(LIB[k].name)}</h2></div>
    <p class="muted small" style="margin:0">Same muscles, same sets and reps. QK won't bring ${esc(LIB[k].name)} back in later months.</p>
    <div class="swap-list">${opts.map(id => `<button type="button" class="ghost" data-swapto="${id}"><b>${esc(LIB[id].name)}</b><span>${esc(LIB[id].muscles.slice(0, 3).join(' · '))} · ${esc(LIB[id].equipment)}${LIB[id].pattern ? ' · form check' : ''}</span></button>`).join('')}</div>`);
  $('#rsheetBody').dataset.swapFrom = k;
};
$('#rsheetBody').addEventListener('click', e => {
  const b = e.target.closest('[data-swapto]'); if (!b) return;
  const from = $('#rsheetBody').dataset.swapFrom, to = b.dataset.swapto, plan = baseProgram()?.plan; if (!from || !plan) return;
  S.program.plan = refresh.swapIn(plan, from, to);
  (S.prefs ||= {}).avoid = [...new Set([...(S.prefs.avoid || []), from])];
  persist(); closeSheet(); renderToday(); renderPrograms();
  toast(`Swapped. ${LIB[to].name} from now on.`);
  openSetup(to);
});

/* ---------- Coach connection: sync numbers, hear the coach's messages ---------- */
// Off unless the server is configured (js/cloud-config.js). Everything works offline; sync catches up later.
// A loaded scenario (js/scenarios.js) is simulated data: no cloud client, so nothing of it reaches the coach server.
const cloud = cloudOn() && !scen.scenarioOn() && !OP.previewOn() ? new Cloud({ url: CLOUD.url, anonKey: CLOUD.anonKey, session: S.cloud?.session || null, onSession: s => { owner.bumpIfChanged(s); (S.cloud ||= {}).session = s; persist(); } }) : null;
owner.bumpIfChanged(cloud?.session || null); // the session this page starts with
let syncing = false;
const syncRetry = makeRetry({ run: () => syncNow() }); // 22 Dec 2026 (reliability.md): a failed sync is tried again with back-off (js/sync-retry.js)
PHOTO_CONFIG.getToken = () => cloud?.session?.access_token || null; // lets the photo server check it's a real client
VOICE_CONFIG.getToken = () => cloud?.session?.access_token || null; // same for the voice server (js/voicecloud.js)
// 20 Dec 2026 (pre-launch brief §5): food AI consent is kept per account, and a photo, meal text or voice request is
// tied to the account it started for (js/foodcloud.js, js/foodphoto.js): a second person on this phone never inherits it.
FOODCLOUD_CONFIG.getUid = () => (cloud?.signedIn ? cloud.uid : null);
FOODCLOUD_CONFIG.getCloud = () => cloud;
// The food-AI yes/no goes onto the person's own profile row so the server can check it (25 Dec 2026, Brief 01 2B).
FOODCLOUD_CONFIG.saveConsent = yes => (cloud?.signedIn && cloud.updateMe ? cloud.updateMe({ ai_food_ok: yes === true }) : Promise.reject(new Error('signed out')));
// 25 Dec 2026 (QK brief 02): "From Instagram" asks its server as the signed-in account. No endpoint is set in this
// build (js/ig-flags.js), so nothing is fetched. A local test endpoint may be set on a developer's own machine only.
IG_CONFIG.getToken = () => cloud?.session?.access_token || null;
IG_CONFIG.getUid = () => (cloud?.signedIn ? cloud.uid : null);
IG_CONFIG.market = () => ({ pk: 'PK', ae: 'AE' })[S.profile?.shopsIn] || null;
try { if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) { const e = localStorage.getItem('shred_ig_local_v1'); if (e && /^http:\/\/(127\.0\.0\.1|localhost):\d+\//.test(e)) { IG_CONFIG.endpoint = e; const who = localStorage.getItem('shred_ig_local_user_v1'); if (who && /^[\w-]{1,40}$/.test(who)) { IG_CONFIG.getToken = () => `dev-${who}`; IG_CONFIG.getUid = () => `local-${who}`; } } } } catch {}
// Lock-screen words (QK decision H, 20 Dec 2026): every notification is generic ("Shred") unless the person signed in
// now chose detail (js/localnotify.js). A change re-schedules what is already waiting and tells the coach server.
LNX.setLockDetail(() => LNX.lockDetailChosen(S, cloud?.signedIn ? cloud.uid : null));
function lockDetailChanged(on) {
  try { syncTrainReminders(true); syncRehabReminders(true); scheduleWeekNote(); syncFeatureReminders(); } catch (e) { console.warn('lock-screen resync', e); }
  if (cloud?.signedIn) owner.during(cloud, c => c.updateMe({ push_detail: !!on })).catch(() => {}); // a server without the column: phone-side only
}
// Sign-out ends this phone's push address for the account leaving (js/push.js dropPush, 20 Dec 2026): a copy of the
// client keeps the leaving account's sign-in for the server call, since the real one is signed out straight after.
const pushGone = () => { try { const was = cloud?.signedIn ? Object.assign(Object.create(Object.getPrototypeOf(cloud)), cloud, { onSession: () => {} }) : null; return dropPush(was); } catch { return Promise.resolve(false); } };
// What Muhammad knows on the phone (js/assist.js): today's workout, food, the week and the last weigh-in.
function assistCtx() {
  const now = new Date(), today = dayKey(now.getTime()), real = S.sessions.filter(x => !x.demo);
  const wk = new Date(now); wk.setHours(0, 0, 0, 0); wk.setDate(wk.getDate() - ((wk.getDay() + 6) % 7));
  const done = real.some(x => dayKey(x.at) === today), days = S.plan?.days || [];
  const planned = !days.length || days.includes(now.getDay()) || !real.length;
  const nextD = [1, 2, 3, 4, 5, 6, 7].map(d => (now.getDay() + d) % 7).find(d => days.includes(d));
  const its = activeProgram() ? todayItems() : null;
  const weights = (S.food?.weights || []).map(w => w.at).filter(Boolean);
  const area = S.profile.area || journey.areaForFocus(S.profile.focus).id;
  return {
    now,
    workout: its ? { name: todayName(), items: its.map(([id, rx]) => `${LIB[id]?.name || id} ${rx}`), minutes: (it => (it ? warm.dayMinutes(it, warmCount(it)) : 38))(dayItems()),
      done, rest: !planned || gateNow()?.exercise === false, nextDay: nextD != null ? ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][nextD] : null } : null,
    food: chatFoodToday(),
    week: { done: new Set(real.filter(x => x.at >= wk.getTime()).map(x => dayKey(x.at))).size, goal: S.profile.weeklyGoal || days.length || 0 },
    daysSinceWeighIn: weights.length ? Math.floor((Date.now() - Math.max(...weights)) / 864e5) : null,
    // 24 Dec 2026 (integration review): running, read on the phone. The Longevity results are NOT read here: they are
    // private to their own screen (tests/lg-privacy.test.mjs), so Muhammad points there instead.
    run: (() => { try { if (!S.run?.plan) return { plan: false }; const k = dayKey(now.getTime()), wr = buildReport(S, wk.getTime(), { lib: LIB }).running;
      return { plan: true, today: (planRuns(now.getTime(), now.getTime())[k] || []).filter(x => x.kind === 'run').map(x => ({ title: x.title || 'Run', done: !!x.done })), week: wr || { runs: 0, km: 0 } }; } catch { return null; } })(),
    // 23 Dec 2026 (audit §8): today's health picture, minimised (js/coach-context.js). Built and read on the phone.
    rehab: (() => { const rp = S.rehab?.active, c = rp && COND[rp.cond]; return c ? { name: c.name, due: false } : null; })(),
    health: (() => { try { const rp = S.rehab?.active, c = rp && COND[rp.cond], fh = cycleFoodHook(S, Date.now());
      return coachFacts(S, { adjust: todayAdjust(), brain: dayBrainUI.current?.() || null, rehab: c ? { name: c.name, phase: (rp.phase || 0) + 1, phases: c.phases?.length } : null, cycleHardDay: readFlags().cycleTracking ? !!fh.hardDay : null }); } catch { return null; } })(),
    mind: journey.MIND_LINE[area]?.replace(/^Mind( first)?: /, '') || null,
    prayer: (i => i && { city: i.city, ramadan: i.ramadan, list: prayer.PRAYERS.map(k => ({ name: prayer.nameOn(k, i.times[k]), time: prayer.fmtTime(i.times[k]) })),
      next: { name: i.next.name, time: prayer.fmtTime(i.next.at), in: prayer.fmtIn(i.next.inMin) }, suhoor: i.fast && prayer.fmtTime(i.fast.suhoorEnds), iftar: i.fast && prayer.fmtTime(i.fast.iftar) })(prayerInfo(now)),
  };
}
// What Muhammad notices on his own (js/assist.js coachNotes): wins, and how they're sleeping and feeling.
function coachCtx() {
  const now = new Date(), real = S.sessions.filter(x => !x.demo), days = [...new Set(real.map(x => dayKey(x.at)))];
  const wk = new Date(now); wk.setHours(0, 0, 0, 0); wk.setDate(wk.getDate() - ((wk.getDay() + 6) % 7));
  const t = N.targets(S.profile); let streak = 0;
  if (t) for (let i = 1; i <= 14; i++) { const d = N.dayTotals(S.food?.log || [], Date.now() - i * 864e5); if (d.items.length && d.protein >= t.protein * 0.9) streak++; else break; }
  return {
    now, goal: S.profile.goal, urgent: (() => { try { return !!urgentToday(S); } catch { return false; } })(), weights: (S.food?.weights || []).map(w => ({ at: w.at, kg: +w.kg })),
    week: { done: days.filter(k => k >= dayKey(wk.getTime())).length, goal: S.profile.weeklyGoal || S.plan?.days?.length || 0, key: dayKey(wk.getTime()) },
    sessionsTotal: days.length, proteinStreak: streak, checkins: (S.readiness || []).filter(r => r.from === 'workout'), feel: (S.readiness || []).filter(r => r.from !== 'workout'), workoutNotes: (S.workoutNotes || []).slice(-3), mind: (S.mindLog || []).slice(-1)[0] || null, usual: (() => { try { return chatUsual(); } catch { return null; } })(), water: (() => { const u = S.food?.water?.[dayKey(Date.now())] || 0, kg = +S.profile.weightKg; return kg > 30 ? { litres: Math.round(u * 25) / 100, goalL: Math.round(waterGoalUnits(kg) * 25) / 100 } : null; })(), // 23 Dec 2026: one water goal (js/weekly.js waterGoal), no second copy of the formula
  };
}
// Muhammad as PA (js/pa.js): "I play cricket, I'm a fast bowler" sets up that sport plan straight away, like the
// Train for your sport sheet would, and he says what he set and what today's session is.
function paSport(text, lang) {
  const it = sportIntent(text); if (!it) return null;
  const id = `ath-${it.sport}-${it.role}-${it.phase}`;
  S.athlete = { sport: it.sport, role: it.role, phase: it.phase, season: { start: Date.now() } };
  S.program = { id, start: Date.now(), blockStart: Date.now(), block: 1, log: [] };
  persist(); renderPrograms(); renderToday();
  const d = programDay(), today = (d?.day?.items || d?.items || []).map(x => LIB[x[0]]?.name).filter(Boolean);
  return { reply: sportReply(it, { programName: activeProgram()?.name, today, lang }), act: { type: 'start' } };
}
// What Muhammad knows about this client before he answers anything, even "hi" (js/pa.js greetReply).
function paCtx() {
  const a = S.athlete && athletes.parseId(S.program?.id) ? S.athlete : null, sp = a && athletes.sportById(a.sport), r = a && athletes.roleOf(a.sport, a.role);
  const rp = S.rehab?.active, c = rp && COND[rp.cond], ph = c?.phases?.[rp.phase];
  const ac = assistCtx(), fd = ac.food;
  return {
    name: (S.profile.name || '').split(' ')[0], goal: S.profile.goal || '',
    athlete: a && sp && r ? { label: `${sp.name} · ${r.name}${athletes.levelById(a.level) ? ` (${athletes.levelById(a.level).name.toLowerCase()})` : ''}, ${athletes.PHASES.find(p => p.id === a.phase)?.name.toLowerCase() || ''}`.replace(/, $/, '') } : null,
    rehab: c && ph ? { name: c.name, phase: rp.phase + 1, phases: c.phases.length, phaseName: ph.name, painLimit: c.painLimit, today: ph.exercises.map(([id, rx]) => `${LIB[id]?.name || id} ${rx}`) } : null,
    workout: ac.workout, food: fd?.target ? { kcalLeft: Math.max(0, Math.round(fd.target.kcal - fd.eaten.kcal)), proteinLeft: Math.max(0, Math.round(fd.target.protein - fd.eaten.protein)) } : null,
  };
}
/** Muhammad's first look at a message: a greeting, "I'm an athlete", or coming back from injury. null = not one of those. */
function paTriage(text, lang) {
  if (isGreeting(text)) return greetReply(paCtx(), lang, text);
  if (athleteNoSport(text)) return athleteReply(lang);
  if (rehabTalk(text) && !S.rehab?.active) return rehabReply(lang);
  return null;
}
// Muhammad's buttons: start today, change the sport, or open a screen.
function paDo(a) { if (a === 'start') return paStart(); if (a === 'sport') return paChange(); if (a?.startsWith('go:')) tab(a.slice(3)); }
// Muhammad's Start and Change buttons.
function paStart() { tab('train'); setTimeout(() => $('#nextBtn')?.click(), 250); }
function paChange() { tab('train'); setTimeout(() => openAthlete('sport'), 250); }
// Being heard (js/hear.js): apply, save, and only then reply. If the save fails, nothing changed and the reply says so.
function chatHeard(text) {
  const it = HEAR.classify(text); if (!it) return null;
  const before = JSON.stringify(S.prefs || {}), r = HEAR.apply(S, it); if (!r) return null;
  try { persist(); if (JSON.stringify(store.load()?.prefs || {}) !== JSON.stringify(S.prefs || {})) throw new Error('not saved'); }
  catch { S.prefs = JSON.parse(before); return { reply: "I couldn't save that just now, so nothing has changed. Please try again in a moment.", undo: null }; }
  if (it.kind === 'avoid' && (S.profile?.goal === 'hybrid' || /run/i.test(S.program?.id || ''))) r.reply += ' Your programme itself has runs because you chose a running plan; you can change it in Training.';
  else if (it.kind === 'avoid') r.reply += ' Runs in your programme are swapped for other cardio from today.';
  try { renderLaterQ(); askUI.render(); renderFood?.(); } catch {}
  return r;
}
function chatUnheard(u) { const ok = HEAR.revert(S, u); if (ok) { persist(); try { renderLaterQ(); askUI.render(); renderFood?.(); renderCalm?.(); } catch {} } return ok; }
initChat({ heard: chatHeard, unheard: chatUnheard, hear: t => { try { if (care.hear(S, t, Date.now(), { areaOf: careAreaOf }).length) persist(); } catch (e) { console.warn('care hear', e); } }, sport: paSport, triage: paTriage, paDo, startToday: paStart, changeSport: paChange, lifeReply: t => lifeReply(t), cloud, S, persist, toast, go: id => { $('#welcome').hidden = true; tab(id); }, assistCtx, coachCtx, logMeal: chatLogMeal, previewMeal: chatPreviewMeal, fixMeal: chatFixMeal, removeFood: chatRemoveFood, makePlan: chatMakePlan, weekSaves: chatWeekSaves, weekSwap: chatWeekSwap, weekSwapApply: chatWeekSwapApply, dislike: chatDislike, supplements: chatSupplements, suppGate, trip: { ctx: tripCtx, changed: () => { persist(); tripTick(); try { syncTrainReminders(true); } catch {} }, cancel: tripCancel } }); // Message QK (Muhammad, QK's AI assistant, replies straight away)
// Menus QK approved or restaurants verified (everyone gets them, coach or not), and QK's answer on menus this client sent.
// At most every 6 hours unless a sent menu is still waiting or a sync asks for it.
async function menusNow(force = false) {
  if (!cloud || !navigator.onLine) return;
  const f = (S.food ||= { log: [], prefs: {}, style: 'home' }), waiting = (f.menuSubs || []).some(m => m.status === 'pending' && m.sent);
  if (!force && !waiting && f.sharedPulled && Date.now() - f.sharedPulled < 6 * 36e5) return;
  // Signed in: the answer (with this account's menu decisions) is dropped after a sign-out or account change (js/owner.js pin).
  const S0 = S, signed = cloud.signedIn, p = owner.pin(cloud, { also: () => S === S0 && !wiping });
  try { const ch = await pullMenus(signed ? p.cloud : cloud, S); if (signed && !p.live()) return; f.sharedPulled = Date.now(); if (ch) { applyShared(); menuDecisions(); renderFood(); } persist(); }
  catch (e) { console.warn('shared menus skipped:', e.message); }
}
const helpRefresh = () => { try { if ($('#help')?.classList.contains('on')) renderHelp(); } catch (e) { console.warn('help', e); } };
const savesWaiting = pendingSaves(); // saves the server has not confirmed yet (js/confirm.js)
// The visible "last synced" line under the coach connection (25 Dec 2026, Brief 01 section 3; js/confirm.js syncStatus).
function renderSyncLine() {
  const el = $('#syncLine'); if (!el) return;
  const st = cloud?.signedIn ? syncStatus(S, { online: navigator.onLine !== false, waiting: savesWaiting.size }) : null;
  el.hidden = !st; el.textContent = st ? st.line : ''; if (st) el.dataset.state = st.state;
}
// Every request below goes through a client pinned to the account and session signed in when the sync began
// (js/owner.js pin, 19 Dec 2026): after a sign-out, an account change or "Delete all my data", nothing more is sent
// and no answer is applied. The ownership is checked before the sync and again once the check's own await is over.
function syncNow() {
  if (!cloud?.signedIn || !S.cloud?.coach || syncing || !navigator.onLine) return;
  const S0 = S, p = owner.pin(cloud, { also: () => S === S0 && !wiping });
  return syncPinned(p.cloud, p).catch(e => { if (!owner.isStale(e)) console.warn('sync', e); });
}
async function syncPinned(cloud, pinned) {
  if (owner.check(S, cloud.uid, await ownerHeld()) === 'other' || !pinned.live()) return; // never send one person's history to another's account
  if (syncing) return;
  syncing = true;
  try {
    const wasPending = supportState(S.mindShare) === 'pending';
    S.cloud.mark = await pushAll(cloud, S, S.cloud.mark || {});
    // 19 Dec 2026 (Phase 2): the server kept another phone's newer version of a set (js/setsync.js): this phone took it
    // too, so the calendar, sessions, bests and progress are redrawn from the corrected sets, and the person is told.
    if (S.cloud.setsChanged) { S.cloud.setsChanged = false; try { renderHome(); renderTrain(); renderProgress(); } catch (e) { console.warn('redraw after sync', e); } }
    if (S.cloud.setConflictsNew) { S.cloud.setConflictsNew = 0; toast('A set was also changed on another phone. The newer version was kept.'); }
    S.cloud.lastSyncAt = Date.now(); // a completed push (js/usage.js reportState: data reaching us, not activity)
    { const line = savesWaiting.synced(S.cloud.lastSyncAt); if (line && !wasPending) toast(line); } // a support notice wins
    renderSyncLine();
    if (wasPending && supportDelivered(S) === 'delivered') { toast(SUPPORT_TOAST.sent); helpRefresh(); } // confirmed by the server, not assumed
    // "Your coach has seen it": only when the server's ack (set by the coach, profiles.support_ack_at) covers this
    // request, never assumed (13 Dec 2026 review, coach.md C1 / mind.md M06). Older servers without the column skip it.
    if (supportState(S.mindShare) === 'delivered') {
      const ack = await cloud.supportAck().catch(() => null);
      if (ackCovers(S.mindShare, ack) && supportAcknowledged(S) === 'acknowledged') { toast('Your coach has seen your request.'); helpRefresh(); }
    }
    persist();
    await menusNow(true);
    // A diet plan QK edited on the dashboard replaces the app's own.
    const cp = await cloud.coachPlan().catch(() => null);
    if (cp && applyCoachPlan(cp.plan, cp.note, cp.updated_at)) toast('QK updated your diet plan');
    // §5.9: tell "the server said none" apart from "we could not ask" (js/scoresync.js applyRewards).
    const rewards = await cloud.myRewards().catch(() => null); pinned.guard(); // a stale answer is not "could not ask"
    applyRewards(S, rewards); persist();
    // 19 Dec 2026 (follow-up brief Phase 4): fetching is not reading. Was: speak + toast on blind timers, then
    // markRead straight after the fetch, so the coach saw "read" for messages nobody had seen.
    await coachMsgsNow();
    syncRetry.ok();
  } catch (e) { if (owner.isStale(e) || !pinned.live()) return; /* that session is over: say nothing, change nothing */ if (e.status === 401) syncRetry.stop(); else syncRetry.failed(); if (supportState(S.mindShare) === 'pending') toast(SUPPORT_TOAST.failed); if (e.status === 401) { cancelCoachMsgs(); S.cloud.session = null; persist(); renderCoachLink(); } }
  finally { syncing = false; }
}
/* ---------- Messages from the coach (follow-up brief, 19 Dec 2026, Phase 4; states in js/coachinbox.js) ----------
 * received (fetched) → available (Me › Your coach, this account only, offline too) → displayed (on screen while the
 * app is in front) → read (the member pressed "Mark as read"; only then the server gets read_at). Pop-ups and the
 * voice follow the member's choices; the message text is read aloud only if they chose it. Signing out or another
 * account cancels everything still waiting and removes the stored messages. */
const coachMsg = { gen: 0, timers: new Set(), toast: null };
const msgLive = (uid, g) => g === coachMsg.gen && !!cloud?.signedIn && cloud.uid === uid;
function cancelCoachMsgs() {
  coachMsg.gen++; coachMsg.timers.forEach(clearTimeout); coachMsg.timers.clear();
  try { hush('coachmsg_'); } catch {}
  const t = $('#toast'); if (t && coachMsg.toast && t.textContent.startsWith(coachMsg.toast)) t.hidden = true;
  coachMsg.toast = null;
}
function leaveCoachMsgs() { cancelCoachMsgs(); INBOX.forget(S); renderCoachInbox(); }
async function coachMsgsNow() {
  const uid = cloud.uid, g = coachMsg.gen;
  const rows = await cloud.unread();
  if (!msgLive(uid, g)) return; // the account changed while asking: drop the answer
  INBOX.receive(S, uid, rows); persist();
  const tell = INBOX.pendingDelivered(S, uid);
  if (tell.length) {
    const ok = await cloud.delivered(tell).catch(() => null); // null: no connection, try again next sync
    if (!msgLive(uid, g)) return;
    if (ok !== null) { INBOX.deliveredSent(S, uid, tell); persist(); }
  }
  await sendReadReceipts(uid, g);
  if (!msgLive(uid, g)) return;
  renderCoachInbox(); presentCoachMsgs();
}
async function sendReadReceipts(uid = cloud?.uid, g = coachMsg.gen) {
  const ids = INBOX.pendingAcks(S, uid); if (!ids.length || !navigator.onLine || !msgLive(uid, g)) return;
  try { await cloud.markRead(ids); if (msgLive(uid, g)) { INBOX.acked(S, uid, ids); persist(); } }
  catch (e) { console.warn('read receipt waits for the next sync:', e.message); }
}
/** Pop up what was received but never shown, one at a time, only while the app is in front. */
function presentCoachMsgs() {
  if (!cloud?.signedIn || document.hidden || coachMsg.timers.size) return;
  const uid = cloud.uid, g = coachMsg.gen;
  if (!INBOX.due(S, uid).length) return;
  if (S.prefs?.coachMsgPop === false) { renderCoachInbox(); return; } // pop-ups off: they wait in Me › Your coach
  const step = first => { const t = setTimeout(() => {
    coachMsg.timers.delete(t);
    if (!msgLive(uid, g) || document.hidden) return; // left, or in the background: shown next time the app is in front
    const m = INBOX.due(S, uid)[0]; if (!m) return;
    showCoachMsg(m, uid);
    if (INBOX.due(S, uid).length) step(false);
  }, first ? 1500 : 7500); coachMsg.timers.add(t); };
  step(true);
}
function showCoachMsg(m, uid) {
  const from = S.cloud?.coach || 'Your coach', head = m.kind === 'broadcast' ? m.title || from : from;
  coachMsg.toast = `${head}: ${m.body}`;
  toastAct(coachMsg.toast, 'Open', () => openCoachInbox());
  INBOX.shown(S, uid, m.id); persist(); renderCoachInbox();
  if (muted) return; // sound off: nothing spoken (the caption is not used either, so the text never shows twice)
  const full = S.prefs?.coachMsgVoice === true, text = `${m.title ? m.title + '. ' : ''}${m.body}`;
  say(full ? (m.kind === 'broadcast' ? text : `Message from ${from}. ${text}`) : `New message from ${from}.`, { id: 'coachmsg_' + m.id, priority: 'high' });
}
const shortMsg = m => { const b = m.body.length > 40 ? m.body.slice(0, 40) + '…' : m.body; return m.title ? `${m.title}, ${b}` : b; };
function renderCoachInbox() {
  const box = $('#clInbox'); if (!box) return;
  const uid = cloud?.signedIn ? cloud.uid : null, list = INBOX.items(S, uid), n = INBOX.unread(S, uid).length, from = S.cloud?.coach || 'your coach';
  box.hidden = !uid || (!S.cloud?.coach && !list.length);
  const badge = $('#clBadge'); if (badge) { badge.hidden = !n; badge.textContent = `${n} unread`; }
  const home = $('#coachMsgHome');
  if (home) { home.hidden = !n; home.innerHTML = n ? `<span class="eyebrow">Your coach</span><b>${n} new message${n === 1 ? '' : 's'} from ${esc(from)}</b><span class="muted small">Open to read</span>` : ''; }
  if (box.hidden) return;
  $('#clInboxNote').textContent = list.length ? (n ? `${n} unread. Mark each one as read when you have read it; ${from} sees "Read" only then.` : 'All read.') : `No messages yet. When ${from} sends one, it appears here, also when you are offline.`;
  $('#clInboxList').innerHTML = list.map(m => { const u = !m.readAt, d = new Date(m.at);
    return `<li class="ci-msg${u ? ' unread' : ''}"><p class="ci-head"><b>${u ? '<span class="ci-new">New</span> ' : ''}${esc(m.kind === 'broadcast' && m.title ? m.title : S.cloud?.coach || 'Your coach')}</b> <time class="muted small" datetime="${d.toISOString()}">${d.toLocaleDateString([], { day: 'numeric', month: 'short' })}, ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</time></p>`
      + `<p class="ci-body" dir="auto">${esc(m.body)}</p>`
      + (u ? `<button type="button" class="linkbtn small" data-ciread="${m.id}" aria-label="Mark as read: ${esc(shortMsg(m))}">Mark as read</button>` : `<span class="muted small">${m.ackAt ? 'Read' : 'Read on this phone. Your coach is told when you are online.'}</span>`) + '</li>'; }).join('');
  $('#clInboxAll').hidden = n < 2;
  $('#clMsgPop').checked = S.prefs?.coachMsgPop !== false; $('#clMsgVoice').checked = S.prefs?.coachMsgVoice === true;
  if ($('#coachLink')?.open && $('#progress')?.classList.contains('on') && !document.hidden) { let ch = false; for (const m of list) ch = INBOX.shown(S, uid, m.id) || ch; if (ch) persist(); } // the list is on screen
}
function openCoachInbox() {
  tab('progress'); const c = $('#coachLink'); if (!c) return;
  c.hidden = false; c.open = true; renderCoachInbox();
  const first = $('#clInbox [data-ciread]') || $('#clInboxH'); first?.scrollIntoView?.({ block: 'center' }); first?.focus?.();
}
function readCoachMsgs(ids) {
  const uid = cloud?.signedIn ? cloud.uid : null; if (!uid) return;
  if (!INBOX.markRead(S, uid, ids).length) return;
  persist(); renderCoachInbox(); ($('#clInbox [data-ciread]') || $('#clInboxH'))?.focus?.();
  sendReadReceipts(uid).then(() => renderCoachInbox());
}
function renderCoachLink() {
  renderChatCard(); renderCoachInbox();
  const card = $('#coachLink'); card.hidden = !cloud; if (!cloud) return;
  const signed = cloud.signedIn, coach = S.cloud?.coach;
  $('#clStep1').hidden = signed; $('#clStep2').hidden = true; $('#clStep3').hidden = !signed || !!coach; $('#clOut').hidden = !signed;
  $('#clDelete').hidden = !signed;
  // Must match docs/PRIVACY-POLICY.md "Connecting to a coach" (compliance review 2026-12-09: "only numbers" was untrue).
  const shares = 'Connecting shares your training, food totals and dish names, steps, profile (name, age, sex, goals), pain and injury flags, average sleep, readiness, training load, jump and test scores and a weekly summary with your coach. A low-mood streak count is shared only if you turn it on in Mind, and your coach sees that you asked for support only if you tap "Let QK know". Your coach reads your chats, and an AI assistant answers them. Videos and photos are not sent.';
  $('#clStatus').textContent = coach ? `Connected to ${coach} ✓ Your data syncs automatically. ${shares}`
    : signed ? `Signed in. Now enter your coach's invite code. ${shares}` : ownerRefused ? owner.OTHER_TEXT : `Connect to your coach so they can see your training and cheer you on. ${shares}`;
  renderSyncLine();
  renderLegacySets();
}
// QK decision K (20 Dec 2026): sets on the coach's record that this phone no longer has, written by an older app
// version. Never removed without the member's answer; "Keep them" is the default and is remembered (js/setsync.js).
function renderLegacySets() {
  let box = $('#legacySets'); const rows = (cloud?.signedIn && S.cloud?.legacyAsk) || [];
  const undo = (cloud?.signedIn && (S.cloud?.legacyUndo || []).filter(u => u.until > Date.now())) || [];
  if (!rows.length && undo.length) {
    if (!box) { box = document.createElement('div'); box.id = 'legacySets'; box.className = 'alert'; $('#clStatus')?.after(box); }
    box.innerHTML = `<span class="small">You removed ${undo.length} older set${undo.length > 1 ? 's' : ''} from your coach's record.</span><button class="ghost" type="button" id="legacyUndo">Undo</button>`;
    $('#legacyUndo').onclick = async () => {
      let back = 0;
      for (const u of undo) { try { const e = S.cloud.sets?.items?.[u.key]; if (!(e && (e.ack || 0) < e.rev)) await cloud.restoreSet(u.at, u.ex); /* not sent yet: undone on the phone alone */ restoredLegacy(S, u.key); back++; } catch (e) { console.warn('restore skipped:', e.message); } }
      S.cloud.legacyUndo = (S.cloud.legacyUndo || []).filter(u => !undo.includes(u) || !S.cloud.sets?.legacy?.[u.key]?.restored);
      persist(); renderLegacySets(); toast(back === undo.length ? 'Restored to your coach\'s record' : `Restored ${back} of ${undo.length}. Try again when you are online.`);
    };
    return;
  }
  if (!rows.length) { if (box) box.remove(); return; }
  if (!box) { box = document.createElement('div'); box.id = 'legacySets'; box.className = 'alert'; $('#clStatus')?.after(box); }
  box.innerHTML = `<span class="small">${rows.length} older set${rows.length > 1 ? 's are' : ' is'} on your coach's record but not on this phone. An older version of the app may have deleted ${rows.length > 1 ? 'them' : 'it'} here without telling the server, or ${rows.length > 1 ? 'they were' : 'it was'} logged on another phone. Nothing is removed unless you choose.</span>
    <div class="btn-row"><button class="ghost" type="button" id="legacyKeep">Keep them</button><button class="ghost" type="button" id="legacyReview">Review</button></div>`;
  $('#legacyKeep').onclick = () => { decideLegacy(S, rows, 'keep'); S.cloud.legacyAsk = []; persist(); renderLegacySets(); };
  $('#legacyReview').onclick = () => {
    openSheet(`<b id="rsheetTitle">Older sets on your coach's record</b><p class="muted small" style="margin:0">Tick the ones you deleted. They leave your coach's record; you can undo this for 30 days.</p>
      ${rows.map((r, i) => `<label class="check small"><input type="checkbox" data-leg="${i}"> ${esc(fmtDate(Date.parse(r.at)))} · ${esc(r.name || r.ex)}${r.reps != null ? ` · ${r.reps} reps` : ''}${r.kg != null ? ` · ${r.kg} kg` : ''}</label>`).join('')}
      <div class="btn-row"><button class="ghost" type="button" id="legacyNo">Keep all</button><button class="stop" type="button" id="legacyGo">Remove ticked</button></div>`);
    $('#legacyNo').onclick = () => { decideLegacy(S, rows, 'keep'); S.cloud.legacyAsk = []; persist(); closeSheet(); renderLegacySets(); };
    $('#legacyGo').onclick = () => {
      const pick = [...document.querySelectorAll('[data-leg]')].filter(x => x.checked).map(x => rows[+x.dataset.leg]);
      decideLegacy(S, pick, 'remove'); decideLegacy(S, rows.filter(r => !pick.includes(r)), 'keep');
      S.cloud.legacyUndo = pick.map(r => ({ key: r.key, at: r.at, ex: r.ex, until: Date.now() + 30 * 864e5 }));
      S.cloud.legacyAsk = []; persist(); closeSheet(); renderLegacySets(); syncNow();
      if (pick.length) toast(`${pick.length} set${pick.length > 1 ? 's' : ''} will leave your coach's record. Undo in Settings for 30 days.`);
    };
  };
}
function applyCoachPlan(plan, note, at) {
  if (!plan || !at || (S.food?.coachPlanAt && S.food.coachPlanAt >= at)) return false;
  const clean = sanitizePlan(plan); if (!clean) return false; // rebuilt from known foods only
  (S.food ||= { log: [], prefs: {}, style: 'home' }).plan = { ...clean, byCoach: true, note: String(note || '').slice(0, 300), editedAt: at };
  S.food.coachPlanAt = at; weekOnCoachPlan(S, at); // a coach's plan retires a member-made week and drops a waiting preview (brief 02)
  persist(); renderFood(); return true;
}
// Demo (no server yet): messages sent to "this phone" from the dashboard demo are read out here.
function demoInbox() {
  if (cloud) return;
  try { const dp = JSON.parse(localStorage.getItem('qk_demo_plan') || 'null'); if (dp && applyCoachPlan(dp.plan, dp.note, dp.at)) toast('QK updated your diet plan'); } catch {}
  let msgs = []; try { msgs = JSON.parse(localStorage.getItem('qk_demo_inbox') || '[]'); localStorage.removeItem('qk_demo_inbox'); } catch {}
  // 19 Dec 2026: the text is read aloud only if the member chose it, never with the sound off (as for real messages).
  msgs.forEach((m, i) => setTimeout(() => { if (!muted) say(S.prefs?.coachMsgVoice === true ? `Message from your coach. ${m.body}` : 'New message from your coach.', { id: 'demomsg_' + m.id, priority: 'high' }); if (S.prefs?.coachMsgPop !== false) toast(`Coach: ${m.body}`); }, 1500 + i * 6000));
}
if (!cloud) { demoInbox(); document.addEventListener('visibilitychange', () => { if (!document.hidden) { demoInbox(); applyShared(); renderFood(); } }); }
if (cloud) {
  $('#clSend').onclick = async () => { const e = $('#clEmail').value.trim(); if (!e) return; try { await cloud.sendCode(e); $('#clStep2').hidden = false; toast('Code sent. Check your email.'); } catch (err) { toast(err.message); } };
  // What is on the phone is read before the code is checked, so the new account is accepted or refused in the same step
  // as its sign-in: no await in between, so nothing can run for it while the phone holds someone else's records.
  $('#clVerify').onclick = async () => { try { const held = await ownerHeld(); cancelCoachMsgs(); await cloud.verify($('#clEmail').value, $('#clCode').value);
    if (S.coachInbox && S.coachInbox.uid !== cloud.uid) leaveCoachMsgs(); // another account's messages never carry over
    twinUI?.onLeave(); skinCheckLoaded?.leaveSkinCheck?.(); scalpLoaded?.leaveScalp?.(); bcLoaded?.resetBrainCheckForAccount?.(); /* open mood answers belong to the last person (21 Dec 2026) */ resetBoard('account'); ownerRefused = false; if (owner.claim(S, cloud.uid, held) === 'other') { cloud.signOut(); dropPush(null); /* an address left by the phone's owner ends too (20 Dec 2026) */ S.cloud = {}; ownerRefused = true; leaveCoachMsgs(); toast(owner.OTHER_TEXT); } else if (globalThis.Notification?.permission === 'granted' && S.cloud?.coach) enablePush(owner.pin(cloud).cloud).catch(() => {}); /* a sign-out ended the address; this account's own comes back (20 Dec 2026) */ usageAccount(S, cloud.uid); cancelBarrierPresentation(); delete S.serviceExit; persist(); renderCoachLink(); } catch (err) { toast(err.message); } };
  $('#clJoin').onclick = async () => {
    try { const pj = owner.pin(cloud), name = await pj.cloud.joinCoach($('#clInvite').value.trim()); if (!pj.live()) return; if (!name) throw new Error('No coach with that code'); if ((S.cloud ||= {}).coach !== name) resetBoard('coach'); S.cloud.coach = name; if (S.rehab?.active?.share?.on) decideShare(S.rehab, S.rehab.active, false, { owner: S.ownerUid || cloud.uid }); /* queued removal too, for servers whose join_coach predates the server-side delete (19 Dec 2026) */ persist(); renderCoachLink(); if (globalThis.Notification?.permission === 'granted') enablePush(pj.cloud).catch(() => {}); /* pinned: saved for this account only (19 Dec 2026) */ toast(`Connected to ${S.cloud.coach} ✓`); say(`You're connected to ${S.cloud.coach}. They'll see your training and cheer you on.`, { priority: 'high' }); await cloud.opened(); syncNow(); }
    catch (err) { toast(/No coach/.test(err.message) ? 'That invite code didn\'t match. Check it with your coach.' : /Too many/.test(err.message) ? 'Too many tries. Check the code with your coach and try again in an hour.' : err.message); }
  };
  // Signing out forgets the board standing and ends usage sharing for that account (17 Dec 2026, brief §1B).
  $('#clOut').onclick = () => { leaveCoachMsgs(); twinUI?.onLeave(); skinCheckLoaded?.leaveSkinCheck?.(); scalpLoaded?.leaveScalp?.(); bcLoaded?.resetBrainCheckForAccount?.(); lockMod.lockNow(); resetBoard('logout'); pushGone(); cloud.signOut(); S.cloud = {}; usageAccount(S, null); cancelBarrierPresentation(); persist(); renderCoachLink(); };
  // Delete the server account and everything stored with it (Apple 5.1.1(v)). Data on this phone stays; Settings > Delete all my data removes that.
  $('#clDelete').onclick = async () => {
    if (!confirm('Delete your coach account? This deletes your account and everything stored with it on the coach server: training, food, check-ins, chats, scores and shared rehab records. It cannot be undone. Data on this phone is not deleted.')) return;
    try { await cloud.deleteAccount(); dropPush(null); leaveCoachMsgs(); S.cloud = {}; S.serviceExit = { at: Date.now() }; /* the member's own explicit exit (js/usage.js reportState) */ persist(); renderCoachLink(); toast('Your coach account and its data on the server are deleted.'); }
    catch (err) { toast(`Couldn't delete it just now (${err.message}). Try again, or email us from the privacy policy.`); }
  };
  if (cloud.signedIn && S.cloud?.coach && !S.ownerUid) { S.ownerUid = cloud.uid; persist(); } // accounts from before this check own the data they made
  renderCoachLink();
  // Coach messages: the list, the two choices, and pop-ups that waited while the app was in the background.
  $('#clInbox').addEventListener('click', e => { const b = e.target.closest('[data-ciread]'); if (b) readCoachMsgs([+b.dataset.ciread]); else if (e.target.closest('#clInboxAll')) readCoachMsgs(INBOX.unread(S, cloud.uid).map(i => i.id)); });
  $('#clMsgPop').onchange = e => { (S.prefs ||= {}).coachMsgPop = e.target.checked; persist(); toast(e.target.checked ? 'New coach messages pop up when the app is open.' : 'No pop-ups. New messages wait here, and Home shows how many.'); };
  $('#clMsgVoice').onchange = e => { (S.prefs ||= {}).coachMsgVoice = e.target.checked; persist(); toast(e.target.checked ? 'QK will read new messages aloud when the sound is on. People nearby may hear them.' : 'Messages are not read aloud. You hear only that one arrived.'); };
  $('#coachLink').addEventListener('toggle', () => renderCoachInbox());
  $('#coachMsgHome')?.addEventListener('click', () => openCoachInbox());
  document.addEventListener('visibilitychange', () => { if (!document.hidden) presentCoachMsgs(); });
  // An app open counts as "logged in today" for the coach; then sync anything new.
  if (cloud.signedIn && S.cloud?.coach) cloud.opened().catch(() => {}).finally(syncNow);
  else menusNow();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) syncNow(); });
  addEventListener('online', syncNow); setInterval(syncNow, 5 * 60e3);
  addEventListener('online', renderSyncLine); addEventListener('offline', renderSyncLine); setInterval(renderSyncLine, 60e3); // the line ages by itself
}

/* ---------- Warm up, stretch & recover ---------- */
// Today's drills and cool-down are built from today's workout; recovery routines are fixed.
const todayRoutineIds = () => { const d = new Date().toDateString(), done = S.sessions.filter(x => new Date(x.at).toDateString() === d && !x.demo).map(x => x.ex); return done.length ? [...new Set(done)] : todayItems().map(x => x[0]); };
const routineById = id => routines.ROUTINES.find(r => r.id === id) || (id === 'today-drills' ? routines.warmupFor(todayRoutineIds(), LIB) : id === 'today-stretch' ? routines.stretchFor(todayRoutineIds(), LIB) : null);
function renderRecover() {
  const ids = todayRoutineIds(), wu = routines.warmupFor(ids, LIB), st = routines.stretchFor(ids, LIB);
  const card = (id, r, tag) => `<button type="button" role="listitem" class="prog-card class-card routine-card" data-routine="${id}"><span class="pgoal">${tag} · ${classes.minutes(r)} min</span><b>${esc(r.name)}</b><p>${esc(r.tagline)}</p><span class="meta">${r.blocks[0].moves.length} moves · QK guides you${r.equipment !== 'none' ? ' · ' + r.equipment : ''}</span></button>`;
  // Chose Pilates (or both) at sign-up: the mat Pilates classes and QK's Pilates videos come first.
  const pil = ['pilates', 'both'].includes(S.profile.trainStyle), pilKinds = ['mat', 'reformer'];
  const pilCards = pil ? ['pilStart12', 'pilCore20', 'pilPosture15', 'pilClassic30'].map(id => routineById(id)).filter(Boolean).map(r => card(r.id, r, 'Mat Pilates')) : [];
  const vids = videoMod.playable().slice().sort((x, y) => pil ? pilKinds.includes(y.kind) - pilKinds.includes(x.kind) : 0);
  $('#recoverStrip').innerHTML = [...(S.profile.trainStyle === 'pilates' ? pilCards : []), card('today-drills', wu, 'Before training'), card('today-stretch', st, 'After training'), ...(S.profile.trainStyle === 'both' ? pilCards : []), ...vids.map(v => `<button type="button" role="listitem" class="prog-card class-card video-card" data-video="${esc(v.id)}"><span class="pgoal">${esc(videoMod.KIND_LABEL[v.kind] || 'Video class')} · ${v.minutes || '?'} min</span><b>${esc(v.title)}</b><p>${esc(v.note || 'Follow QK on video.')}</p><span class="meta">▶ Video · ${esc(v.level || 'All levels')}</span></button>`), ...routines.ROUTINES.map(r => card(r.id, r, r.kind === 'pilates' ? 'Pilates at home' : r.calm ? 'Before bed' : 'Recovery'))].join('');
  // Today: suggest recovery on a rest day, a rough check-in day, or late evening.
  const planned = (S.plan?.days || []).includes(new Date().getDay()), h = new Date().getHours();
  const rough = (S.readiness || []).some(r => new Date(r.at).toDateString() === new Date().toDateString() && /rough|red/i.test(r.feel || r.level || ''));
  const trainedLegs = S.sessions.some(x => Date.now() - x.at < 2 * 864e5 && /Quads|Hamstrings|Glutes/.test((LIB[x.ex]?.muscles || [])[0] || ''));
  // Only when it's the clear choice (QK, 2026-11-30: less on Today): rough today, or the evening. On a plain rest day the
  // workout card already says what's next, and rest-day mobility is under Train > Warm up, stretch & recover.
  void planned; void trainedLegs;
  const pick = h >= 20 ? 'bedtime' : rough ? 'restDay15' : null;
  const r = pick && routines.ROUTINES.find(x => x.id === pick), box = $('#recoverCard');
  box.hidden = !r;
  if (r) { box.dataset.routine = r.id; $('#recoverEyebrow').textContent = h >= 20 ? 'Wind down' : rough ? 'Feeling rough? Recover instead' : 'Rest day'; $('#recoverTitle').textContent = `${r.name} · ${classes.minutes(r)} min`; $('#recoverSub').textContent = r.tagline; }
}
$('#recoverStrip').onclick = e => { const b = e.target.closest('[data-routine]'); if (b) startClass(routineById(b.dataset.routine)); };
$('#recoverCard').onclick = () => { const id = $('#recoverCard').dataset.routine; if (id) startClass(routineById(id)); };

/* ---------- QK classes: on-demand classes run by voice ---------- */
function renderClasses() {
  S.classes ||= [];
  $('#classStrip').innerHTML = classes.CLASSES.filter(classOk).map(c => { const best = classes.bestScore(S.classes, c.id), done = S.classes.filter(r => r.class === c.id).length;
    return `<button type="button" role="listitem" class="prog-card class-card" data-class="${c.id}"><span class="pgoal">${classes.minutes(c)} min · ${esc(c.level)}</span><b>${esc(c.name)}</b><p>${esc(c.tagline)}</p>
      <span class="meta">${esc(classes.format(c))}${c.equipment === 'dumbbells' ? ' · dumbbells' : ' · no equipment'}${done ? ` · done ${done}×${best ? `, best ${best} rounds` : ''}` : ''}</span></button>`; }).join('');
}
function showClass(id) {
  const c = classes.byId(id); if (!c) return;
  const t = classes.timeline(c, { pain: painNow(), seated: !!S.profile.seated && !!classes.byId(c.id) }), best = classes.bestScore(S.classes || [], id);
  const blocks = c.blocks.map(b => `<div class="prog-day"><h3>${esc(b.name)} <span class="muted small">· ${b.type === 'intervals' ? `${b.rounds} rounds, ${b.work} s on / ${b.rest} s off` : b.type === 'tabata' ? '8 × 20 s on / 10 s off' : b.type === 'emom' ? `${b.minutes} minutes, every minute` : `${b.secs / 60} minutes, as many rounds as possible`}</span></h3>
    <ol>${(b.moves || []).map(m => { const [id2, reps] = Array.isArray(m) ? m : [m]; return `<li>${esc(classes.MOVES[id2].name)}${reps ? ` <span>${reps} reps</span>` : ''}</li>`; }).join('')}</ol></div>`).join('');
  openSheet(`<div><span class="eyebrow">QK class · ${classes.minutes(c)} min · ${esc(c.level)}</span><h2 class="display h2" id="rsheetTitle" style="margin-top:6px;font-size:1.4rem">${esc(c.name)}</h2></div>
    <p style="margin:0">${esc(c.tagline)}</p>
    <p class="muted small" style="margin:0">QK calls every move and counts you down. Warm-up and cool-down included. Prop your phone up where you can see it.${best ? ` Your best finisher: ${best} rounds.` : ''}</p>
    ${c.quiet ? '' : `<label class="check"><input type="checkbox" id="classQuiet" ${sorePounding() ? 'checked' : ''}> Quiet mode: no jumping (apartments, sore knees)${sorePounding() ? ' · on for your ' + esc(sorePounding()) : ''}</label>`}
    ${blocks}
    <button class="cta" type="button" data-classstart="${c.id}">Start class · ${Math.round(t.total / 60)} min</button>`);
}
$('#classStrip').onclick = e => { const b = e.target.closest('[data-class]'); if (b) showClass(b.dataset.class); };
// At home: home programs and the home-friendly classes in one row.
const HOME_EQ = { none: 'no equipment', dumbbells: 'dumbbells', bands: 'bands' };
function renderHome() {
  try { LCU.renderHome(); } catch (e) { console.warn('stage card', e); }
  const act = activeProgram();
  const progs = PROGRAMS.filter(p => p.home).map(p => `<button type="button" role="listitem" class="prog-card ${p.id === act?.id ? 'on' : ''}" data-prog="${p.id}"><span class="pgoal">Programme · ${HOME_EQ[p.home]}</span><b>${esc(p.name)}</b><p>${esc(p.tagline)}</p><span class="meta">${p.days} days/week · ${p.weeks} weeks · ${esc(p.level)}</span></button>`);
  const sess = classes.CLASSES.filter(c => c.home && classOk(c)).map(c => `<button type="button" role="listitem" class="prog-card class-card" data-class="${c.id}"><span class="pgoal">${classes.minutes(c)} min · ${c.equipment === 'dumbbells' ? 'dumbbells' : 'no equipment'}</span><b>${esc(c.name)}</b><p>${esc(c.tagline)}</p><span class="meta">${esc(classes.format(c))}${c.quiet ? ' · no jumping' : ''}</span></button>`);
  $('#homeStrip').innerHTML = [...sess, ...progs].join('');
}
$('#homeStrip').onclick = e => { const c = e.target.closest('[data-class]'), p = e.target.closest('[data-prog]'); if (c) showClass(c.dataset.class); else if (p) showProgram(p.dataset.prog); };
$('#rsheetBody').addEventListener('click', e => { const b = e.target.closest('[data-classstart]'); if (b) { const quiet = !!$('#classQuiet')?.checked; closeSheet(); startClass(b.dataset.classstart, { quiet }); } });

let cls = null;
function startClass(id, { quiet = false, then = null } = {}) {
  if (rehabStopGuard()) return; // 25 Dec 2026 (requirement 11): no class or routine under a rehab stop or an open urgent warning
  if (hardStopGuard()) return; // 25 Dec 2026: a class is movement; it was the one start no hold reached
  const c = typeof id === 'string' ? classes.byId(id) || routineById(id) : id, { segs, total } = classes.timeline(c, { quiet: quiet || c.quiet || !!sorePounding(), pain: painNow(), seated: !!S.profile.seated && !!classes.byId(c.id) });
  cls = { c, segs, total, i: -1, left: 0, done: 0, paused: false, score: 0, t0: Date.now(), last: Date.now(), timer: null, then };
  $('#classPlayer').hidden = false; keepAwake(true);
  say(c.routine ? `${c.name}. ${Math.round(total / 60)} minutes. Follow my voice.` : `${c.name}. ${Math.round(total / 60)} minutes. Let's warm up.`, { id: 'class_start', priority: 'now' });
  setTimeout(() => { if (cls) { nextSeg(); cls.timer = setInterval(tickClass, 250); } }, 2500);
}
function nextSeg() {
  if (!cls) return;
  cls.i++;
  if (cls.i >= cls.segs.length) return finishClass(true);
  const s = cls.segs[cls.i], nx = cls.segs[cls.i + 1];
  cls.left = s.secs; cls.half = false; cls.counted = 0;
  const rest = s.kind === 'rest';
  $('#classPlayer').classList.toggle('rest', rest);
  $('#cpBlock').textContent = `${s.block}${s.round ? ` · ${s.kind === 'emom' ? 'minute' : 'round'} ${s.round} of ${s.of}` : ''}`;
  $('#cpKind').textContent = { warmup: 'Warm-up', work: 'Work', rest: s.label, emom: `${s.reps} reps`, amrap: 'Finisher · as many rounds as you can', cooldown: 'Cool-down', hold: `${cls.c.kind === 'drills' ? 'Drill' : 'Hold'}${s.side ? ` · side ${s.side}` : ''}` }[s.kind];
  const name = m => classes.MOVES[m]?.name || m;
  $('#cpMove').innerHTML = rest ? 'Rest' : s.kind === 'amrap' ? s.moves.map(([m, r]) => `<span>${r} ${esc(name(m))}</span>`).join('') : esc(name(s.move));
  $('#cpMove').classList.toggle('list', s.kind === 'amrap');
  $('#cpCue').textContent = rest ? '' : s.kind === 'amrap' ? 'Tap +1 after every full round.' : (classes.MOVES[s.move]?.cue || '');
  $('#cpNext').textContent = nx ? `Next: ${nx.kind === 'rest' ? 'rest' : nx.kind === 'amrap' ? 'finisher' : name(nx.move)}` : 'Last one!';
  $('#cpRound').hidden = s.kind !== 'amrap'; $('#cpScore').textContent = cls.score;
  say(classes.callout(s, nx), { id: 'cls_' + cls.i + '_' + Date.now(), priority: 'now' });
  drawClass();
}
function tickClass() {
  if (!cls || cls.paused) { if (cls) cls.last = Date.now(); return; }
  const now = Date.now(), dt = (now - cls.last) / 1000; cls.last = now;
  cls.left -= dt; cls.done += dt;
  const s = cls.segs[cls.i], sec = Math.ceil(cls.left);
  if (s && s.kind !== 'rest' && sec <= 3 && sec >= 1 && cls.counted !== sec) { cls.counted = sec; say(String(sec), { id: 'cd_' + cls.i + '_' + sec, priority: 'now' }); }
  if (s && s.kind === 'work' && s.secs >= 40 && !cls.half && cls.left <= s.secs / 2) { cls.half = true; say('Halfway. Keep pushing!', { id: 'half_' + cls.i, priority: 'low' }); }
  if (cls.left <= 0) return nextSeg();
  drawClass();
}
function drawClass() {
  const s = cls.segs[cls.i]; if (!s) return;
  const left = Math.max(0, Math.ceil(cls.left));
  $('#cpTime').textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
  $('#cpArc').style.strokeDashoffset = 327 * (1 - Math.max(0, cls.left) / s.secs);
  $('#cpBar').style.width = Math.min(100, cls.done / cls.total * 100) + '%';
}
function finishClass(complete) {
  if (!cls) return;
  clearInterval(cls.timer); keepAwake(false);
  const c = cls.c, then = cls.then, mins = Math.max(1, Math.round((Date.now() - cls.t0) / 60000)), hadAmrap = cls.segs.some(s => s.kind === 'amrap');
  const best = classes.bestScore(S.classes || [], c.id), score = hadAmrap ? cls.score : null;
  $('#classPlayer').hidden = true;
  const done = complete || cls.done >= cls.total * 0.5;
  cls = null;
  if (!done) { toast('Class ended early. No worries, come back to it.'); return then?.(); }
  // Routines (drills, stretches, recovery): save and move on, no effort rating.
  if (c.routine) {
    (S.classes ||= []).push({ at: Date.now(), class: c.id, name: c.name, minutes: mins, routine: c.kind });
    persist(); renderClasses(); renderToday();
    say(c.kind === 'drills' ? 'Warm-up done. You\'re ready. Let\'s lift.' : c.kind === 'stretch' ? 'Cool-down done. Great session. Drink some water.' : `${c.name} done. Nice work looking after your body.`, { id: 'routine_done', priority: 'high' });
    toast(`${c.name} ✓`);
    return then?.();
  }
  const beat = score != null && best && score > best;
  say(`${c.name} done! ${mins} minutes.${score != null ? ` ${score} rounds on the finisher.${beat ? ' New best!' : best ? ` Your best is ${best}.` : ''}` : ''} How hard was that?`, { id: 'class_done', priority: 'now' });
  openSheet(`<div><span class="eyebrow">Class done</span><h2 class="display h2" id="rsheetTitle" style="margin-top:6px;font-size:1.4rem">${esc(c.name)} ✓</h2></div>
    <p style="margin:0">${mins} minutes${score != null ? ` · finisher <b>${score} rounds</b>${beat ? ' · new best!' : best ? ` (best ${best})` : ''}` : ''}</p>
    <label class="field slider">How hard was it? <span class="val" id="crpeV">7</span><input type="range" min="1" max="10" value="7" id="crpe"></label>
    <button class="cta" type="button" id="classSave">Save</button>`);
  $('#crpe').oninput = e => ($('#crpeV').textContent = e.target.value);
  $('#classSave').onclick = () => {
    const rpe = +$('#crpe').value, at = Date.now();
    (S.classes ||= []).push({ at, class: c.id, name: c.name, minutes: mins, score, rpe });
    S.loads.push({ at, rpe, minutes: mins });
    persist(); closeSheet(); renderClasses(); renderToday(); toast(`Saved. ${mins} minutes${score != null ? `, ${score} rounds` : ''}.`);
  };
}
$('#cpPause').onclick = () => { if (!cls) return; cls.paused = !cls.paused; $('#cpPause').textContent = cls.paused ? 'Resume' : 'Pause'; say(cls.paused ? 'Paused.' : 'And go!', { priority: 'now' }); };
$('#cpSkip').onclick = () => { if (cls) { cls.done += Math.max(0, cls.left); nextSeg(); } };
$('#cpEnd').onclick = () => finishClass(false);
$('#cpRound').onclick = () => { if (!cls) return; cls.score++; $('#cpScore').textContent = cls.score; say(String(cls.score), { id: 'rnd_' + cls.score, priority: 'now' }); };

/* ---------- Workout builder ---------- */
// Built programs live in S.customPrograms and behave exactly like the built-in ones.
const programById = id => builtinById(id) || (S.customPrograms || []).find(p => p.id === id) || athleteProgram(id) || null;
// The Athlete Combine's limiter and movement fixes shape the programme when it's for the same sport and position.
// The athlete's season (js/periodise.js): where the phase started, how long it is, match days and a key event.
function athleteSeason(a = S.athlete) {
  if (!a) return null;
  const se = (a.season ||= {}), start = se.start || S.program?.start || Date.now();
  const plan = season.seasonPlan({ phase: a.phase, start, weeks: +se.weeks || undefined, event: se.event || undefined });
  return { plan, pos: season.position(plan), start, matchDays: se.matchDays || [], event: se.event || null };
}
const limiterKind = f => { const n = (f?.limiter?.name || '').toLowerCase(); return !n ? undefined : /speed|sprint|accel/.test(n) ? 'speed' : /agil|change|cut/.test(n) ? 'agility' : /power|reactive|jump|spring/.test(n) ? 'power' : /aerobic|engine|endur|fitness/.test(n) ? 'engine' : 'strength'; };
const athleteProgram = id => { const a = athletes.parseId(id); if (!a) return null; const c = S.combine, f = c?.sport === a.sport && c?.role === a.role ? currentFocus() : null;
  const mine = S.athlete && S.athlete.sport === a.sport && S.athlete.role === a.role && S.athlete.phase === a.phase, se = mine ? athleteSeason() : null;
  const tier = athletes.tierOf(S.athlete);
  return athletes.buildProgram(a.sport, a.role, a.phase, LIB, f, se ? { block: se.pos.block, week: se.pos.week, tier } : { tier }); };
/** Sport in detail (js/sportdepth.js): movement directions for this position, what to build, tests with published
 * values and sources, and the return-to-play ladder when that is the phase. */
function sportDepthHTML(p) {
  const pr = p.athlete && depth.profile(p.athlete.sport, p.athlete.role); if (!pr) return '';
  const dots = n => `<span class="need" aria-label="${['Not needed', 'Some', 'A lot', 'Key'][n]}">${'●'.repeat(n)}${'○'.repeat(3 - n)}</span>`;
  const rtp = p.athlete.phase === 'rtp' && pr.rtp.length;
  return `<details class="fold sport-depth" id="sportDepth"${rtp ? ' open' : ''}><summary><b>Your sport in detail</b> <span class="muted small">movement, fitness, tests</span></summary><div class="stack" style="gap:8px;margin-top:10px">
    ${rtp ? `<div id="rtpLadder"><span class="eyebrow">Return to play, step by step</span><ol class="small" style="margin:6px 0 0;padding-left:20px">${pr.rtp.map(x => `<li>${esc(x)}</li>`).join('')}</ol><p class="muted small" style="margin:4px 0 0">Move on only when the last step felt fine the next day; pain or swelling means going back a step and asking your physio. Source: ${esc(pr.rtpSrc)}.</p></div>` : ''}
    <span class="eyebrow">How you move</span>
    ${pr.directions.map(x => `<p class="small" style="margin:0" data-dir="${x.id}"><b>${esc(x.name)}</b> ${dots(x.need)} <span class="muted">${esc(x.sub)}</span></p>`).join('')}
    ${pr.segments.length ? `<span class="eyebrow">What to build</span>${pr.segments.map(x => `<p class="small" style="margin:0" data-seg="${x.id}"><b>${esc(x.name)}.</b> ${esc(x.text)}</p>`).join('')}` : ''}
    ${pr.tests.length ? `<span class="eyebrow">Tests and what good looks like</span>${pr.tests.map(x => `<div class="small depth-test" data-tref="${x.id}"><b>${esc(x.name)}</b> <span class="muted">(${esc(x.unit)})</span><br>${esc(x.ref)}<br><span class="muted">How: ${esc(x.how)} Source: ${esc(x.src)}.</span></div>`).join('')}
      <p class="muted small" style="margin:0">Published values come from timing gates, jump mats and force plates. The app's camera tests aren't checked against those yet, so your own trend counts most.</p>` : ''}
  </div></details>`;
}
/** The season card on an athlete programme: the season (macro), this block (meso) and this week (micro). */
function seasonCardHTML(p) {
  const a = S.athlete; if (!a || !p.athlete || a.sport !== p.athlete.sport || a.role !== p.athlete.role || a.phase !== p.athlete.phase) return '';
  const se = athleteSeason(), pos = se.pos, b = season.BLOCKS[pos.block], c = S.combine, f = c?.sport === a.sport && c?.role === a.role ? currentFocus() : null;
  const d = t => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  const weeksToEvent = se.event ? Math.round((se.event - Date.now()) / (7 * 864e5)) : undefined;
  const nb = season.nextBlock({ phase: a.phase, limiter: limiterKind(f), readiness: S.checkin?.r?.level === 'rest' ? 'recover' : undefined, weeksToEvent, lastBlock: pos.block });
  const week = season.microcycle({ matchDays: se.matchDays, trainDays: S.plan?.days?.length ? S.plan.days : [1, 3, 5], block: pos.block });
  const DN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  return `<div class="season" id="seasonCard"><span class="eyebrow">Your season</span>
    ${se.plan[0]?.fitted && se.plan[0].review ? `<p class="muted small" style="margin:0" id="seasonFitted">${esc(se.plan[0].review)}</p>` : ''}<!-- short season fitted to the event (review T05) -->
    <div class="season-macro">${se.plan.map((x, i) => `<button type="button" class="season-block ${i === pos.index ? 'on' : ''}" style="flex:${x.weeks}" data-sblock="${i}" aria-label="${esc(x.name)}: what this block is"><b>${esc(x.name)}</b><span class="muted small">${x.weeks} wk · ${d(x.start)}</span></button>`).join('')}</div>
    <p class="small season-peek" id="seasonPeek" hidden></p>
    <p class="small" style="margin:0" id="seasonNow"><b>${esc(b.name)} · week ${pos.week} of ${pos.of}${pos.deload ? ' · deload' : ''}.</b> ${esc(b.emphasis)}. Leave about ${b.rir} reps in the tank. ${esc(pos.deload ? season.DELOAD.note : b.why)}</p>
    <div class="season-week" id="seasonWeek">${week.map(x => `<div class="season-day k${x.kind}"><b>${x.name.slice(0, 3)}</b><span class="small">${esc(x.text)}${x.md && x.md !== 'MD' ? ` <span class="muted">(${x.md})</span>` : ''}</span></div>`).join('')}</div>
    <div class="season-set"><span class="small"><b>Match days</b></span><div class="chips-wrap" role="group" aria-label="Match days">${[1, 2, 3, 4, 5, 6, 0].map(n => `<button type="button" class="mchip ${se.matchDays.includes(n) ? 'on' : ''}" data-matchday="${n}" aria-pressed="${se.matchDays.includes(n)}">${DN[n]}</button>`).join('')}</div>
      <div class="grid2"><label class="field">Weeks in this phase<input id="seasonWeeks" type="number" inputmode="numeric" min="2" max="40" placeholder="${se.plan.reduce((x, y) => x + y.weeks, 0)}" value="${a.season?.weeks || ''}"></label>
        <label class="field">Key match or event<input id="seasonEvent" type="date" value="${se.event ? new Date(se.event).toISOString().slice(0, 10) : ''}"></label></div></div>
    <p class="qk-line" style="margin:0" id="seasonNext"><span class="eyebrow">Next block</span> ${esc(season.BLOCKS[nb.block].name)}${nb.deload ? ' (after a deload week)' : ''}. ${esc(nb.reason)}</p></div>`;
}
let bd = null, bdDay = 0;
function openBuilder(p) {
  bd = p ? JSON.parse(JSON.stringify(p)) : builder.blank();
  $('#bdName').value = bd.name; $('#bdTag').value = bd.tagline || ''; $('#bdErr').hidden = true;
  $('#builder').hidden = false; drawBuilder();
}
function drawBuilder() {
  $('#bdDays').innerHTML = bd.plan.map((d, di) => `<div class="bd-day" data-day="${di}">
    <div class="bd-day-head"><input data-dname="${di}" value="${esc(d.name)}" aria-label="Day name"><button type="button" data-ddel="${di}" aria-label="Remove day" title="Remove day">✕</button></div>
    ${d.items.length ? '<div class="bd-cols"><span>Exercise</span><span>Sets</span><span>Reps</span><span>Rest s</span><span></span></div>' : ''}
    ${d.items.map((it, ii) => `<div class="bd-item"><b>${SS.labels(d.items)[ii] ? `<span class="ss">${SS.labels(d.items)[ii]}</span> ` : ''}${esc(LIB[it[0]]?.name || it[0])}</b>
      <input data-f="1" data-d="${di}" data-i="${ii}" value="${it[1]}" inputmode="numeric" aria-label="Sets">
      <input data-f="2" data-d="${di}" data-i="${ii}" value="${esc(it[2])}" aria-label="Reps">
      <input data-f="3" data-d="${di}" data-i="${ii}" value="${it[3]}" inputmode="numeric" aria-label="Rest seconds">
      <span class="bd-btns">${ii < d.items.length - 1 ? `<button type="button" data-link="${di}:${ii}" aria-label="Superset with the next exercise" title="Superset with the next exercise" class="${SS.groupOf(it) && SS.groupOf(it) === SS.groupOf(d.items[ii + 1]) ? 'on' : ''}">⛓</button>` : ''}<button type="button" data-up="${di}:${ii}" aria-label="Move up">↑</button><button type="button" data-down="${di}:${ii}" aria-label="Move down">↓</button><button type="button" data-rm="${di}:${ii}" aria-label="Remove">✕</button></span></div>`).join('')}
    <button class="ghost" type="button" data-add="${di}">+ Add exercise</button></div>`).join('');
}
$('#builder').addEventListener('input', () => { $('#bdErr').hidden = true; });
$('#bdDays').addEventListener('input', e => {
  const t = e.target;
  if (t.dataset.dname != null) bd.plan[+t.dataset.dname].name = t.value;
  if (t.dataset.f) bd.plan[+t.dataset.d].items[+t.dataset.i][+t.dataset.f] = t.value;
});
$('#bdDays').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const [di, ii] = (b.dataset.up || b.dataset.down || b.dataset.rm || b.dataset.link || '').split(':').map(Number);
  if (b.dataset.link) bd.plan[di].items = SS.toggleLink(bd.plan[di].items, ii);
  else if (b.dataset.up) bd.plan[di].items = builder.move(bd.plan[di].items, ii, -1);
  else if (b.dataset.down) bd.plan[di].items = builder.move(bd.plan[di].items, ii, 1);
  else if (b.dataset.rm) bd.plan[di].items.splice(ii, 1);
  else if (b.dataset.ddel) { if (bd.plan.length > 1) bd.plan.splice(+b.dataset.ddel, 1); }
  else if (b.dataset.add) { bdDay = +b.dataset.add; $('#bdSearchTitle').textContent = `Add to ${bd.plan[bdDay].name || 'this day'}`; $('#bdQ').value = ''; $('#bdSearch').hidden = false; drawSearch(); $('#bdQ').focus(); return; }
  drawBuilder();
});
function drawSearch() {
  const q = $('#bdQ').value.trim(), inDay = bd.plan[bdDay].items.map(it => it[0]);
  const hits = q ? builder.search(LIB, q) : builder.search(LIB, '', { limit: 0 });
  $('#bdResults').innerHTML = q ? (hits.map(x => `<button type="button" data-pick="${x.id}" class="${inDay.includes(x.id) ? 'added' : ''}"><b>${esc(x.name)}</b><span>${esc((x.muscles || []).slice(0, 2).join(' · '))} · ${esc(x.equipment)}${x.pattern ? ' · form check' : ''}${inDay.includes(x.id) ? ' · added ✓' : ''}</span></button>`).join('') || '<p class="empty">Nothing matches. Try another word.</p>') : '<p class="empty">Type an exercise, muscle or piece of equipment.</p>';
}
$('#bdQ').oninput = drawSearch;
$('#bdResults').onclick = e => { const b = e.target.closest('[data-pick]'); if (!b) return; const id = b.dataset.pick; if (!bd.plan[bdDay].items.some(it => it[0] === id)) { bd.plan[bdDay].items.push([id, ...builder.defaults(LIB[id])]); drawSearch(); toast(`Added ${LIB[id].name}`); } };
$('#bdSearchClose').onclick = () => { $('#bdSearch').hidden = true; drawBuilder(); };
$('#bdAddDay').onclick = () => { bd.plan.push({ name: `Day ${bd.plan.length + 1}`, focus: '', items: [] }); drawBuilder(); };
$('#bdCancel').onclick = () => { bd = null; $('#builder').hidden = true; };
$('#bdSave').onclick = () => {
  bd.name = $('#bdName').value; bd.tagline = $('#bdTag').value;
  const errs = builder.validate(bd, LIB);
  if (errs.length) { $('#bdErr').textContent = errs.slice(0, 3).join(' '); $('#bdErr').hidden = false; return; }
  const p = builder.finalize(bd), list = (S.customPrograms ||= []), i = list.findIndex(x => x.id === p.id);
  i >= 0 ? (list[i] = p) : list.unshift(p);
  // Editing the program you're on updates this month's plan too.
  if (S.program?.id === p.id) S.program.plan = p.plan;
  persist(); bd = null; $('#builder').hidden = true; renderPrograms(); renderToday(); toast(`Saved "${p.name}". Tap it to start.`);
  showProgram(p.id);
};
$('#buildNew').onclick = () => openBuilder();
$('#rsheetBody').addEventListener('click', e => {
  const ed = e.target.closest('[data-progedit]'), del = e.target.closest('[data-progdel]');
  if (ed) { const p = programById(ed.dataset.progedit); closeSheet(); openBuilder(p.custom ? p : builder.fromTemplate(p)); }
  if (del) { S.customPrograms = (S.customPrograms || []).filter(p => p.id !== del.dataset.progdel); persist(); closeSheet(); renderPrograms(); toast('Programme deleted.'); }
});

/* ---------- Athletes: sport → position → season ---------- */
function openAthlete(step = 'sport', pick = {}) {
  if (step === 'sport') return openSheet(`<div><span class="eyebrow">Train for your sport</span><h2 class="display h2" id="rsheetTitle" style="margin-top:6px;font-size:1.3rem">Which sport?</h2></div>
    <div class="sport-grid">${athletes.SPORTS.map(s => `<button type="button" data-sport="${s.id}"><b>${s.icon} ${esc(s.name)}</b><span class="muted small">${s.roles.length} positions</span></button>`).join('')}</div>
    <p class="muted small" style="margin:0">More sports coming. Built from sport-science research for each position.</p>`);
  const sp = athletes.sportById(pick.sport);
  if (step === 'role') return openSheet(`<div><span class="eyebrow">${sp.icon} ${esc(sp.name)}</span><h2 class="display h2" id="rsheetTitle" style="margin-top:6px;font-size:1.3rem">Your position or style</h2></div>
    <p class="muted small" style="margin:0">${esc(sp.intro)}</p>
    <div class="role-list">${sp.roles.map(r => `<button type="button" data-role="${r.id}" data-rsport="${sp.id}"><b>${esc(r.name)}</b><span>${esc(r.desc)}</span></button>`).join('')}</div>`);
  if (step === 'phase') return openSheet(`<div><span class="eyebrow">${sp.icon} ${esc(athletes.roleOf(sp.id, pick.role).name)}</span><h2 class="display h2" id="rsheetTitle" style="margin-top:6px;font-size:1.3rem">Where are you in the season?</h2></div>
    <div class="phase-list">${athletes.PHASES.map(ph => `<button type="button" data-phase="${ph.id}" data-psport="${sp.id}" data-prole="${pick.role}"><b>${ph.name}</b><span>${ph.sub} · ${esc(sp.season[ph.id])}</span></button>`).join('')}</div>`);
}
$('#athleteBtn').onclick = () => openAthlete('sport');
// The Performance lab line at the bottom of Training: always there, so a gym sign-up can still reach the sport tools.
function openPerfLab() {
  const on = (S.profile?.also || []).includes('sport');
  openSheet(`<div><span class="eyebrow">Performance lab</span><h2 class="display h2" id="rsheetTitle" style="margin-top:6px;font-size:1.3rem">Train like an athlete</h2></div>
    <p class="muted small" style="margin:0">Test your speed, power and agility, then train for your sport and position through the season.</p>
    <div class="stack" style="gap:10px">
      <button type="button" class="tile" data-perf="sport"><span><b>Train for your sport</b><span>${esc(athletes.SPORTS.map(s => s.name).join(', '))}. Built for your position.</span></span></button>
      <button type="button" class="tile" data-perf="combine"><span><b>Athlete Combine</b><span>Jumps, sprints and change of direction on camera; your #1 limiter.</span></span></button>
      <button type="button" class="tile" data-perf="lab"><span><b>3D Lab</b><span>Two phones, one movement: a 3D skeleton and a report.</span></span></button>
    </div>
    <button type="button" class="ghost" data-perf="pin" aria-pressed="${on}">${on ? 'Shown on Training ✓ · tap to hide' : 'Show these on Training'}</button>`);
}
$('#perfLabBtn').onclick = openPerfLab;
$('#rsheetBody').addEventListener('click', e => {
  const b = e.target.closest('[data-perf]'); if (!b) return;
  const k = b.dataset.perf;
  if (k === 'sport') return openAthlete('sport');
  if (k === 'pin') { setAlso(goalsMod.toggle(S.profile.also || [], 'sport', S.profile.goal)); S.profile.alsoAsked = true; persist(); try { applyToolPrefs(); renderAlsoSettings(); renderToday(); } catch {} return openPerfLab(); }
  closeSheet(); cameFrom = 'train'; tab(k);
});
$('#rsheetBody').addEventListener('click', e => {
  // A block in the season timeline: what it is and when it starts (they looked like buttons and did nothing).
  const sb = e.target.closest('[data-sblock]');
  if (sb && S.athlete) {
    const se2 = athleteSeason(), x = se2.plan[+sb.dataset.sblock], B = Object.values(season.BLOCKS).find(b => b.name === x?.name) || season.BLOCKS[x?.block], pk = $('#seasonPeek');
    if (x && B && pk) { const now = +sb.dataset.sblock === se2.pos.index; pk.hidden = false;
      pk.innerHTML = `<b>${esc(B.name)}${now ? ' · now' : ` · starts ${new Date(x.start).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}`}, ${x.weeks} weeks.</b> ${esc(B.emphasis)}. ${B.days} training days a week, about ${B.rir} reps left in the tank. ${esc(B.why || '')}`;
      document.querySelectorAll('#seasonCard [data-sblock]').forEach(b => b.classList.toggle('peek', b === sb)); }
    return;
  }
  const m = e.target.closest('[data-matchday]'); if (!m || !S.athlete) return;
  const se = (S.athlete.season ||= {}), n = +m.dataset.matchday, md = new Set(se.matchDays || []);
  if (!md.has(n) && md.size >= 3) { toast('Up to 3 match days a week. Tap one to take it off first.'); return; }
  md.has(n) ? md.delete(n) : md.add(n); se.matchDays = [...md]; persist(); showProgram(S.program?.id && athletes.parseId(S.program.id) ? S.program.id : `ath-${S.athlete.sport}-${S.athlete.role}-${S.athlete.phase}`);
});
$('#rsheetBody').addEventListener('change', e => {
  if (!S.athlete || !['seasonWeeks', 'seasonEvent'].includes(e.target.id)) return;
  const se = (S.athlete.season ||= {});
  if (e.target.id === 'seasonWeeks') { const v = Math.round(+e.target.value); se.weeks = v >= 2 && v <= 40 ? v : undefined; }
  else se.event = e.target.value ? new Date(e.target.value + 'T12:00').getTime() : undefined;
  persist(); renderToday(); showProgram(`ath-${S.athlete.sport}-${S.athlete.role}-${S.athlete.phase}`);
});
// Open a sport screen from an athlete programme.
$('#rsheetBody').addEventListener('click', e => { const b = e.target.closest('[data-screen]'); if (!b) return; closeSheet(); tab('gait'); const t = document.querySelector(`[data-test="${b.dataset.screen}"]`); t?.click(); if (b.dataset.screen === 'gait') document.querySelector('[data-gmode=run]')?.click(); });
$('#rsheetBody').addEventListener('click', e => {
  const s1 = e.target.closest('[data-sport]'), r1 = e.target.closest('[data-role]'), p1 = e.target.closest('[data-phase]'), ph = e.target.closest('[data-athphase]'), tr = e.target.closest('[data-athtier]');
  if (s1) openAthlete('role', { sport: s1.dataset.sport });
  else if (r1) openAthlete('phase', { sport: r1.dataset.rsport, role: r1.dataset.role });
  else if (p1) {
    const id = `ath-${p1.dataset.psport}-${p1.dataset.prole}-${p1.dataset.phase}`; S.athlete = { ...(S.athlete?.tier && { tier: S.athlete.tier }), sport: p1.dataset.psport, role: p1.dataset.prole, phase: p1.dataset.phase, season: { start: Date.now() } };
    // Already on a sport programme: switching sport or position switches the programme too (as the Combine does), and
    // the Combine compares against the same position.
    if (athletes.parseId(S.program?.id) && S.program.id !== id) { S.program = { id, start: Date.now(), blockStart: Date.now(), block: 1, log: [] }; renderToday(); renderPrograms(); toast(`Switched to ${athletes.sportById(p1.dataset.psport).name}: ${athletes.roleOf(p1.dataset.psport, p1.dataset.prole).name}.`); }
    S.combine = { ...(S.combine || {}), sport: p1.dataset.psport, role: p1.dataset.prole };
    persist(); renderAthSportLine(); showProgram(id);
  }
  else if (tr) {
    // Training level (recreational / competitive amateur / professional): changes how many sessions a week, not the exercises' purpose.
    const a = S.athlete || athletes.parseId(S.program?.id); if (!a) return;
    const id = `ath-${a.sport}-${a.role}-${a.phase}`; S.athlete = { ...a, tier: tr.dataset.athtier };
    if (S.program?.id === id) { S.program = { ...S.program, blockStart: Date.now() }; renderToday(); renderPrograms(); toast(`${athletes.tierById(tr.dataset.athtier).name}: ${athletes.buildProgram(a.sport, a.role, a.phase, LIB, null, { tier: tr.dataset.athtier }).days} sessions a week.`); }
    persist(); showProgram(id);
  }
  else if (ph) {
    const a = S.athlete || athletes.parseId(S.program?.id); if (!a) return;
    const id = `ath-${a.sport}-${a.role}-${ph.dataset.athphase}`; S.athlete = { ...a, phase: ph.dataset.athphase, season: { start: Date.now(), matchDays: a.season?.matchDays || [] } };
    // On this programme already: switch phase in place (keeps the training log).
    if (athletes.parseId(S.program?.id)) { S.program = { id, start: Date.now(), blockStart: Date.now(), block: 1, log: [] }; renderToday(); renderPrograms(); toast(`Switched to ${athletes.PHASES.find(x => x.id === ph.dataset.athphase).name}.`); }
    persist(); showProgram(id);
  }
});
// Training, athlete section: the sport and position now, one tap to change (optimise pass 2026-12-10).
function athNow() { const a = athletes.parseId(S.program?.id) || S.athlete; return a && athletes.sportById(a.sport) && athletes.roleOf(a.sport, a.role) ? a : null; }
function renderAthSportLine() {
  const el = $('#athSportNow'); if (!el) return; const a = athNow();
  el.textContent = a ? `${athletes.sportById(a.sport).icon} ${athletes.sportById(a.sport).name} · ${athletes.roleOf(a.sport, a.role).name}` : 'Pick your sport';
}
$('#athSportLine')?.addEventListener('click', () => openAthlete('sport'));
function renderAthleteBtn() {
  try { renderAthSportLine(); } catch {}
  const a = athletes.parseId(S.program?.id), sp = a && athletes.sportById(a.sport), r = a && athletes.roleOf(a.sport, a.role);
  $('#athleteSub').textContent = r ? `On ${sp.name}: ${r.name} · ${athletes.PHASES.find(p => p.id === a.phase).name}. Tap to change.` : 'Cricket, football, MMA, boxing, wrestling, jiu-jitsu, taekwondo, Muay Thai, padel, tennis, hockey, squash. Built for your position.';
}

/* ---------- Programs ---------- */
// The home programme for where they said they train at sign-up (gym uses their goal's programme).
function homeProgram(place) { return homeProgramFor(place, S.profile?.goal); } // muscle goals: js/bodybuild.js // a function: renderHero runs before this line at start-up
// The program's rep target for an exercise on today's program day (feeds the progression engine).
function programScheme(k) {
  const it = (dayItems() || []).find(x => x[0] === k);
  return it ? progScheme(it[1], it[2]) : undefined;
}
// A program day counts as trained when a set of one of its exercises is saved.
function logProgramDay(k) {
  if (hyGymOn()) return; // a hybrid gym day is not a day of the gym programme
  const d = programDay(); if (!d || d.doneToday || !(dayItems() || []).some(x => x[0] === k)) return;
  const r = personalNote.rescue;
  const drop = d.swap && d.swap.index === d.swap.missedIndex ? d.swap.dropped : null; // the next session was left out
  (S.program.log ||= []).push({ day: d.index, at: Date.now(), ...(r ? { merged: r.next } : {}), ...(drop != null ? { dropped: drop } : {}) }); persist();
}
// Train tab, program first: your program (or the pick), then every program grouped by goal.
let collFilter = 'all';
const progMins = p => Math.round(p.plan.reduce((a, dd) => a + warm.dayMinutes(dd.items, warmCount(dd.items)), 0) / p.plan.length);
const progText = p => p.desc || p.tagline;
const progEquip = p => p.home ? HOME_EQ[p.home] : p.custom || p.athlete ? '' : 'gym';
function progCard(p, rec) {
  const c = collectionOf(p.id), flex = freq.canAdapt(p), v = flex ? daysView(p, freq.defaultDaysFor(p)) : p;
  return `<button type="button" role="listitem" class="prog-card big" data-prog="${p.id}" data-coll="${c?.key || 'yours'}">
    <span class="pgoal">${p.custom ? 'Yours' : esc(c?.name || p.goal)} · ${esc(p.level)}</span><b>${esc(p.name)}</b><p>${esc(progText(p))}</p>
    ${rec ? '<span class="rec-tag">Recommended for your goal</span>' : ''}
    <span class="meta">${flex ? '3–6' : p.days} days/week · ~${progMins(v)} min · ${p.weeks} weeks${progEquip(p) ? ' · ' + progEquip(p) : ''}</span></button>`;
}
function weekDone() {
  const wk = brief.weekOf(Date.now());
  return (S.program?.log || []).filter(l => brief.weekOf(l.at) === wk).map(l => l.day);
}
/* ---------- Training day calendar (QK, 2026-12-05: "like the nutrition calendar, do that for workout as well… the dates
   should be visible"). Same look as the Food tab's strip: past days show what was trained, coming days the split planned. ---------- */
/** Muscle recovery 0–1 from logged sets plus outside workouts read from Apple Health (js/outside.js). */
const recoveryNow = (sessions = S.sessions) => HIST.recovery(sessions, LIB, Date.now(), OW.recoveryLoad(S.outside));
const trainWeekdays = p => S.plan?.days?.length ? S.plan.days : freq.usualDays(S.program?.log || [], p?.days || 3);
// The strip runs in whole Monday-to-Sunday weeks (QK, 2026-12-09: "previous week shown ending on Monday"): it used to
// start 13 days back and centre today, so a "week" on screen ran from any weekday. Now: last week, this week and next
// week, Monday first, opening on this week's Monday; earlier weeks load two at a time.
const sinceMon = () => (new Date().getDay() + 6) % 7;
let tcalCells = [], tcalBack = null, tcalKeep = null, cpState = null, tdayKey = null;
/** The session after today's when it isn't just the next one: today's merged in the next (rescue) or one was left out. */
function afterToday(p, d) {
  if (!p || !d) return null;
  const last = (S.program?.log || []).slice(-1)[0];
  if (d.doneToday) return last && (last.dropped ?? last.merged) != null ? (last.dropped ?? last.merged) + 1 : null;
  return d.swap && d.swap.index === d.swap.missedIndex ? d.swap.dropped + 1 : null;
}
function trainStrip() {
  const p = activeProgram(), d = p ? programDay() : null, real = (S.sessions || []).filter(s => !s.demo);
  return HIST.dayStrip({ plan: p?.plan || [], log: S.program?.log || [], sessions: real, weekdays: p ? trainWeekdays(p) : (S.plan?.days || []), start: S.program?.start || 0, nextIndex: d?.index || 0, doneToday: !!d?.doneToday, after: afterToday(p, d), back: tcalBack ??= sinceMon() + 7, ahead: 13 - sinceMon() });
}
const tcalDate = (t, opt = { weekday: 'short', day: 'numeric', month: 'short' }) => new Date(t).toLocaleDateString('en-GB', opt);
/* ---------- This week on Home (laboratory brief §19, 18 Dec 2026; proto flag homeCalendar, off). The same cells as the
   Training calendar (one source of truth), Monday to Sunday, no scrolling; a tap opens that day in Train. ---------- */
function renderHomeCal() {
  const box = $('#homeCal'); if (!box) return;
  const p = activeProgram(), real = (S.sessions || []).filter(s => !s.demo);
  // 19 Dec 2026 (UX audit P2): the same eligibility as the Training calendar, so a running plan alone shows the week here too.
  if (!readProtoFlags().homeCalendar || (!p && !real.length && !S.run?.plan)) { box.hidden = true; box.innerHTML = ''; return; }
  const mon = -((new Date().getDay() + 6) % 7), week = trainStrip().filter(c => c.n >= mon && c.n <= mon + 6);
  if (week.length !== 7) { box.hidden = true; box.innerHTML = ''; return; }
  let runs = {}; try { runs = planRuns(week[0].at, week[6].at); } catch (e) { console.warn('run days', e); }
  const word = { done: 'trained', missed: 'planned, not logged', rest: 'rest day', plan: 'planned' };
  box.hidden = false;
  box.innerHTML = `<div class="tcal-strip home-cal-strip" role="group" aria-label="This week: tap a day to open it in Train">${week.map(c => { const run = (runs[c.key] || []).find(x => x.kind === 'run');
    return `<button type="button" class="tcal-d ${c.state}${c.n === 0 ? ' now sel' : ''}${c.n > 0 ? ' fut' : ''}${run ? ' run' : ''}" data-homecal="${c.key}" aria-label="${c.n === 0 ? 'Today, ' : ''}${tcalDate(c.at, { weekday: 'long', day: 'numeric', month: 'long' })}: ${run ? `run: ${esc(run.title)}${run.done ? ', done' : ''}, ` : ''}${word[c.state] || c.state}"${c.n === 0 ? ' aria-current="date"' : ''}><span class="tcal-w">${c.n === 0 ? 'Today' : tcalDate(c.at, { weekday: 'short' })}</span><b class="tcal-n num">${c.date}</b><i class="tcal-m" aria-hidden="true">${c.state === 'done' ? '✓' : ''}</i></button>`; }).join('')}</div>`;
}
$('#homeCal')?.addEventListener('click', e => { const b = e.target.closest('[data-homecal]'); if (!b) return; tab('train'); openTrainDay(b.dataset.homecal); });
function renderTrainCal() {
  const box = $('#trainCal'); if (!box) return;
  const p = activeProgram(), real = (S.sessions || []).filter(s => !s.demo);
  if (!p && !real.length && !S.run?.plan) { box.hidden = true; box.innerHTML = ''; tcalCells = []; renderTrainFigs(); return; }
  tcalCells = trainStrip(); box.hidden = false;
  let runs = {}; try { runs = tcalCells.length ? planRuns(tcalCells[0].at, tcalCells.at(-1).at) : {}; } catch (e) { console.warn('run days', e); } // planned runs sit alongside workouts
  const word = { done: 'trained', missed: 'planned, not logged', rest: 'rest day', plan: 'planned' };
  const cells = tcalCells.map(c => {
    const out = c.n <= 0 && c.state !== 'done' ? OW.onDay(S.outside, c.key)[0] : null; // an outside workout (Apple Health) on a day with no session
    const run = (runs[c.key] || []).find(x => x.kind === 'run'), lab0 = out ? out.label.split(/[ /(]/)[0] : c.state === 'rest' ? 'Rest' : HIST.splitShort(c.split || (c.state === 'done' ? pastSplit(c.key) : '')) || (c.state === 'done' ? 'Trained' : '');
    const lab = run ? (lab0 && lab0 !== 'Rest' ? `${lab0} + run` : 'Run') : lab0;
    const label = `${c.n === 0 ? 'Today, ' : c.n === -1 ? 'Yesterday, ' : c.n === 1 ? 'Tomorrow, ' : ''}${tcalDate(c.at, { weekday: 'long', day: 'numeric', month: 'long' })}: ${c.split ? c.split + ', ' : ''}${run ? `run: ${run.title}${run.done ? ', done' : ''}, ` : ''}${word[c.state]}${out ? `, ${out.label} from Apple Health` : ''}`;
    return `<button type="button" class="tcal-d ${c.state}${c.weekday === 1 ? ' mon' : ''}${out ? ' out' : ''}${c.n === 0 ? ' now' : ''}${(tdayKey ? c.key === tdayKey : c.n === 0) ? ' sel' : ''}${c.n > 0 ? ' fut' : ''}${run ? ' run' : ''}" data-tcal="${c.n}" aria-label="${esc(label)}"${c.n === 0 ? ' aria-current="date"' : ''} aria-pressed="${(tdayKey ? c.key === tdayKey : c.n === 0) ? 'true' : 'false'}">
      <span class="tcal-w">${c.n === 0 ? 'Today' : tcalDate(c.at, { weekday: 'short' })}</span><b class="tcal-n num">${c.date}</b><span class="tcal-s">${esc(lab)}</span><i class="tcal-m" aria-hidden="true">${c.state === 'done' ? '✓' : ''}</i></button>`;
  }).join('');
  const mon = new Date().toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
  box.innerHTML = `<div class="tcal-head"><button type="button" class="linkbtn tcal-month" data-tcalpick aria-label="Pick any day: month and year calendar">${esc(mon)} ▾</button><span class="muted small tcal-hint">Swipe back for earlier weeks</span></div>
    <div class="tcal-strip" role="group" aria-label="Training days: tap a day">${cells}</div>
    <p class="muted small tcal-key"><span class="tcal-k done">✓ trained</span><span class="tcal-k missed">planned, not logged</span><span class="tcal-k fut">dashed: coming up</span></p>`;
  const strip = box.querySelector('.tcal-strip'), sel = strip.querySelector('.sel');
  if (tcalKeep != null) { strip.scrollLeft = strip.scrollWidth - tcalKeep; tcalKeep = null; } // after loading earlier weeks: stay on the same day
  else if (sel && strip.clientWidth) {
    // Open on the selected day's week, Monday at the left edge.
    const i = tcalCells.findIndex(c => c.key === (tdayKey || tcalCells.find(x => x.n === 0)?.key)), m = strip.children[Math.max(0, i - (tcalCells[i]?.weekday + 6) % 7)];
    strip.scrollLeft = 0; strip.scrollLeft = Math.max(0, (m || sel).getBoundingClientRect().left - strip.getBoundingClientRect().left - 2);
  }
  // Swiping to the start loads two more weeks (up to about a year); the month calendar reaches any day.
  strip.addEventListener('scroll', () => { if (!strip.isConnected || strip.scrollLeft > 8 || tcalBack >= 371) return; tcalKeep = strip.scrollWidth - strip.scrollLeft; tcalBack += 14; renderTrainCal(); }, { passive: true });
  if (tdayKey) renderTrainDay(); // keep the open day's panel up to date
  renderTrainFigs();
}
/* ---------- The selected day at a glance (15 Dec 2026, launch brief §04): the date and a Today control at the top, then
   the day's workout state, steps against the goal and calories eaten against the target, compact, under the week.
   Past days: eaten only (an old day's target isn't stored, so today's is never applied to it). Future days: planned
   values only. No data shows as "no data", never as 0. No calorie figure in calorie-free mode. ---------- */
function renderTrainFigs() {
  try { renderBarrier(); } catch (e) { console.warn('barrier', e); }
  const box = $('#trainFigs'); if (!box) return;
  const today = dayKey(Date.now()), key = tdayKey || today, cell = tcalCells.find(c => c.key === key);
  const dt = new Date(key + 'T12:00'), lab = dt.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  const rel = key === today ? 'Today' : cell?.n === -1 ? 'Yesterday' : cell?.n === 1 ? 'Tomorrow' : '';
  const t = $('#trainTitle'); if (t) t.textContent = rel ? `${lab} · ${rel}` : lab;
  const tb = $('#trainTodayBtn'); if (tb) { tb.hidden = key === today; tb.onclick = () => closePastDay(); }
  let f = null; try { f = dayFigures(key); } catch (e) { console.warn('day figures', e); }
  const state = !cell ? null : cell.state === 'done' ? 'Done' : cell.state === 'rest' ? 'Rest day' : cell.state === 'missed' ? (key === today ? 'Planned' : 'Not logged') : cell.state === 'plan' ? 'Planned' : null;
  const split = cell?.split ? HIST.splitShort(cell.split) || cell.split : '';
  const items = [];
  if (state) items.push(['Workout', `${split && cell.state !== 'rest' ? `${esc(split)} · ` : ''}${state}`, '']);
  if (f) {
    if (f.back < 0) items.push(['Steps', `Goal ${fmtN(f.stepGoal)}`, '']);
    else items.push(['Steps', f.steps == null ? 'No data' : `${fmtN(f.steps)} / ${fmtN(f.stepGoal)}`, f.steps != null && f.back === 0 ? (f.steps >= f.stepGoal ? 'Goal reached' : `${fmtN(f.stepGoal - f.steps)} left`) : '']);
    if (f.kcal) {
      const { eaten, target } = f.kcal;
      if (f.back < 0) { if (target) items.push(['Calories', `Target ${fmtN(target)} kcal`, '']); }
      else items.push(['Calories', target ? `${fmtN(eaten)} / ${fmtN(target)} kcal` : `${fmtN(eaten)} kcal eaten`, target && f.back === 0 ? (eaten <= target ? `${fmtN(target - eaten)} left` : 'Above plan today') : '']);
    }
  }
  box.hidden = !items.length;
  box.innerHTML = items.map(([k, v, sub]) => `<div class="tfig"><span class="eyebrow">${k}</span><b class="num">${v}</b>${sub ? `<span class="muted small">${sub}</span>` : ''}</div>`).join('');
}
const fmtN = n => Math.round(+n || 0).toLocaleString('en-GB');
/* ---------- A past day's panel under the calendar (QK, 2026-12-05: "When I tap on Friday… it should show me the workouts
   that I did. It takes me to the history page… I don't want that."). Tap the day again, ✕ or swipe down to close. ---------- */
function renderTrainDay() {
  const box = $('#trainDay'); if (!box) return;
  if (!tdayKey) { box.hidden = true; box.innerHTML = ''; return; }
  const key = tdayKey, real = (S.sessions || []).filter(s => !s.demo), daySets = real.filter(s => HIST.dayKey(s.at) === key);
  const det = HIST.dayDetail(real, key, LIB), outs = OW.onDay(S.outside, key), kgUser = S.profile.weightKg;
  const p = activeProgram(), lg = (S.program?.log || []).filter(l => HIST.dayKey(l.at) === key).pop();
  const name = lg && p?.plan?.[lg.day]?.name ? p.plan[lg.day].name : det.length ? pastSplit(key) || 'Workout' : '';
  const work = daySets.filter(x => x.type !== 'W'), vol = work.reduce((a, x) => a + (x.kg && x.reps ? x.kg * x.reps : 0), 0);
  const ts = daySets.map(x => x.at), span = ts.length > 1 ? Math.round((Math.max(...ts) - Math.min(...ts)) / 60e3) : 0;
  const mins = span >= 5 ? span : daySets.reduce((a, x) => a + (x.mins || 0), 0);
  const burn = (S.burns || []).find(b => HIST.dayKey(b.at) === key), ob = OW.dayBurn(S.outside, key, kgUser), kcal = (burn?.kcal || 0) + (ob?.kcal || 0);
  const facts = [det.length ? `${det.reduce((a, e) => a + e.sets.length, 0)} sets` : '', mins ? `about ${mins} min` : '', vol ? `${prog.fmtW(Math.round(vol), unit())} lifted` : '', kcal ? `about ${kcal} kcal${ob && burn ? ' with outside workouts' : ''}` : ''].filter(Boolean).join(' · ');
  const when = new Date(key + 'T12:00').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  box.hidden = false;
  box.innerHTML = `<div class="tday-head"><div><span class="eyebrow">${esc(when)}</span><b class="tday-name">${esc(name || (outs.length ? 'Outside workouts' : 'Nothing logged'))}</b></div>
      <button type="button" class="icon-btn tday-x" data-tdayclose aria-label="Close this day">✕</button></div>
    ${facts ? `<p class="muted small" style="margin:0">${facts}</p>` : ''}
    ${det.length ? `<ol class="hist-day tday-list">${det.map(e => `<li><b>${esc(e.name)}</b><span>${e.sets.map(setLabel).join(', ')}</span></li>`).join('')}</ol>` : ''}
    ${outs.length ? `<p class="eyebrow" style="margin:10px 0 0">From Apple Health</p><ul class="hist-out">${outs.map(w => `<li>${esc(OW.line(w, kgUser))}</li>`).join('')}</ul>` : ''}
    ${runDayHTML(key)}
    ${!det.length && !outs.length ? '<p class="muted small" style="margin:0">Nothing logged this day.</p>' : ''}
    ${PL.canLog(key) ? (det.length ? '<button type="button" class="ghost tday-act" data-tdayadd>Add a set</button>' : '<button type="button" class="cta tday-act" data-tdaylog>Log a workout for this day</button>') : ''}
    <button type="button" class="linkbtn small tday-hist" data-tdayhist>See it in History</button>`;
}
/** The running plan's sessions on a day, for the day panel (js/running.js runningDay). */
function runDayHTML(key) {
  let items = []; try { const at = new Date(key + 'T12:00').getTime(); items = planRuns(at, at)[key] || []; } catch { return ''; }
  if (!items.length) return '';
  return `<p class="eyebrow" style="margin:10px 0 0">Running plan</p><ul class="hist-out">${items.map(x => `<li>${esc(x.title)}${x.done ? ' ✓' : ''}</li>`).join('')}</ul><button type="button" class="linkbtn small" id="runOwnDay">Open my running plan</button>`;
}
/* ---------- Log a workout on an earlier day (js/pastlog.js; QK, 2026-12-05) ----------
   The live work log runs on today's clock (rest timer, re-planning each set, the finish screen), so an earlier day gets
   this sheet instead: pick the session, change the exercises, enter weight × reps. Sets are saved like any other set,
   with that day's date and in time order; today's session and any weight set by hand stay as they are. */
let pastLog = null; // { key, add, planDay, items: [{ ex, rows: [{ kg, reps }] }] }
/** The session name a back-dated day was logged as (sets carry planDay), or ''. */
function pastSplit(key) {
  const p = activeProgram(), s = (S.sessions || []).find(x => x.past && x.planDay != null && HIST.dayKey(x.at) === key);
  return s && p?.plan?.[s.planDay]?.name || '';
}
const wIn = kg => (kg > 0 ? (unit() === 'lb' ? Math.round(kg / prog.KG_PER_LB) : Math.round(kg * 100) / 100) : '');
const wOut = v => (+v > 0 ? (unit() === 'lb' ? +v * prog.KG_PER_LB : +v) : '');
function pastRows(ex, key, n, reps) { // filled from the last set before that day; the plan's reps only as a hint
  const lb = PL.lastBefore(S.sessions, ex, key);
  return Array.from({ length: n }, () => ({ kg: lb?.kg ? wIn(lb.kg) : '', reps: lb?.reps || '', hint: reps || '' }));
}
function pastItemsFor(key, planDay) {
  if (planDay === 'recent') { // the most recent day trained before this one, exercise by exercise
    const t0 = new Date(key + 'T00:00').getTime(), last = [...(S.sessions || [])].reverse().find(x => !x.demo && !x.guided && x.reps && x.type !== 'W' && !x.mins && LIB[x.ex] && x.at < t0);
    if (!last) return [];
    const exs = [...new Set(S.sessions.filter(x => !x.demo && !x.guided && x.type !== 'W' && !x.mins && LIB[x.ex] && HIST.dayKey(x.at) === HIST.dayKey(last.at)).map(x => x.ex))];
    return exs.map(ex => ({ ex, rows: pastRows(ex, key, Math.min(5, S.sessions.filter(x => x.ex === ex && x.type !== 'W' && HIST.dayKey(x.at) === HIST.dayKey(last.at)).length) || 3) }));
  }
  const items = activeProgram()?.plan?.[planDay]?.items || [];
  return items.filter(x => LIB[x[0]] && !CARDIO.isCardio(x[0], x)).map(x => ({ ex: x[0], rows: pastRows(x[0], key, Math.min(5, +x[1] || 3), /s\s*$/.test(String(x[2])) ? '' : parseInt(x[2], 10) || '') }));
}
function openPastLog(key, add) {
  if (!PL.canLog(key)) return toast('Only earlier days can be logged here. Today uses the work log.');
  const p = activeProgram(), c = tcalCells.find(x => x.key === key), t0 = new Date(key + 'T00:00').getTime();
  if (add) {
    const day = HIST.dayDetail((S.sessions || []).filter(x => !x.demo), key, LIB);
    pastLog = { key, add, planDay: null, items: day.filter(e => LIB[e.ex]).map(e => { const w = e.sets.filter(x => x.type !== 'W').pop() || e.sets[e.sets.length - 1]; return { ex: e.ex, rows: [{ kg: w?.kg ? wIn(w.kg) : '', reps: w?.reps || '' }] }; }) };
  } else {
    const hasRecent = (S.sessions || []).some(x => !x.demo && !x.guided && x.reps && x.at < t0 && LIB[x.ex]);
    const planDay = p?.plan?.length ? (c && c.index >= 0 ? c.index : 0) : hasRecent ? 'recent' : null;
    pastLog = { key, add, planDay, items: planDay == null ? [] : pastItemsFor(key, planDay) };
  }
  renderPastLog();
}
function pastLogRead() { // keep what was typed before redrawing
  if (!pastLog) return;
  document.querySelectorAll('#plItems [data-plkg]').forEach(i => { const [a, b] = i.dataset.plkg.split(':').map(Number); if (pastLog.items[a]?.rows[b]) pastLog.items[a].rows[b].kg = i.value; });
  document.querySelectorAll('#plItems [data-plreps]').forEach(i => { const [a, b] = i.dataset.plreps.split(':').map(Number); if (pastLog.items[a]?.rows[b]) pastLog.items[a].rows[b].reps = i.value; });
}
function renderPastLog() {
  const L = pastLog, p = activeProgram(), u = unit();
  const when = new Date(L.key + 'T12:00').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  const chips = !L.add && (p?.plan?.length || (S.sessions || []).length) ? `<div class="pl-pick" role="group" aria-label="Which session">${(p?.plan || []).map((d, i) => `<button type="button" data-plday="${i}" class="${L.planDay === i ? 'on' : ''}" aria-pressed="${L.planDay === i}">${esc(d.name)}</button>`).join('')}<button type="button" data-plday="recent" class="${L.planDay === 'recent' ? 'on' : ''}" aria-pressed="${L.planDay === 'recent'}">Most recent workout</button></div>` : '';
  const items = L.items.map((it, i) => `<div class="pl-ex" data-plex="${i}"><div class="pl-head"><b>${esc(LIB[it.ex].name)}</b><button type="button" class="linkbtn" data-plrm="${i}" aria-label="Remove ${esc(LIB[it.ex].name)}">Remove</button></div>
      ${it.rows.map((r, j) => `<div class="pl-row"><span class="muted small">Set ${j + 1}</span><input type="number" inputmode="decimal" min="0" step="0.5" data-plkg="${i}:${j}" value="${esc(r.kg)}" placeholder="${u}" aria-label="Set ${j + 1} weight in ${u}"><span aria-hidden="true">×</span><input type="number" inputmode="numeric" min="0" step="1" data-plreps="${i}:${j}" value="${esc(r.reps)}" placeholder="${r.hint ? esc(r.hint) + ' reps' : 'reps'}" aria-label="Set ${j + 1} reps"></div>`).join('')}
      <button type="button" class="linkbtn small" data-pladdrow="${i}">+ Set</button></div>`).join('');
  const pool = [...new Set([...(p?.plan || []).flatMap(d => d.items.map(x => x[0])), ...(S.sessions || []).filter(x => !x.demo && !x.guided).map(x => x.ex)])].filter(k => LIB[k] && !CARDIO.isCardio(k) && !L.items.some(it => it.ex === k));
  const opts = (pool.length ? pool : Object.keys(LIB).filter(k => !CARDIO.isCardio(k))).map(k => [k, LIB[k].name]).sort((a, b) => a[1].localeCompare(b[1])).map(([k, n]) => `<option value="${k}">${esc(n)}</option>`).join('');
  openSheet(`<div class="stack" id="pastLog" style="gap:12px"><div><span class="eyebrow">${L.add ? 'Add a set' : 'Log a workout'}</span><h2 class="display h2" id="rsheetTitle" style="margin-top:6px;font-size:1.4rem">${esc(when)}</h2>
      <p class="muted small" style="margin:4px 0 0">Saved with this date, so History, the calendar and your bests count it like any other day. Today's session doesn't change.</p></div>
    ${chips}<div id="plItems" class="stack" style="gap:10px">${items || '<p class="muted small" style="margin:0">Pick a session above, or add an exercise.</p>'}</div>
    <label class="field"><span class="small">Add an exercise</span><select id="plAdd"><option value="">Choose…</option>${opts}</select></label>
    <button type="button" class="cta" data-plsave>Save</button></div>`);
}
function savePastLog() {
  pastLogRead(); const L = pastLog; if (!L) return;
  if (!PL.canLog(L.key)) { toast('Only earlier days can be logged here.'); return; }
  const rows = L.items.flatMap(it => it.rows.map(r => ({ ex: it.ex, kg: wOut(r.kg), reps: r.reps })));
  const sets = PL.buildSets(rows, L.key, LIB, { sessions: S.sessions, planDay: typeof L.planDay === 'number' ? L.planDay : null });
  if (!sets.length) return toast('Enter the reps for at least one set.');
  const historyStamp = WL.workoutStamp({ start: sets[0].at });
  for (const set of sets) Object.assign(set, historyStamp);
  PL.insertSorted(S.sessions, sets); persist(); setTimeout(() => syncNow?.(), 2000);
  const key = L.key; pastLog = null; closeSheet(); tdayKey = key;
  try { renderToday(); } catch (e) { console.warn('past log redraw', e); }
  renderTrainCal(); renderTrainDay();
  toast(`Saved ${sets.length} set${sets.length === 1 ? '' : 's'} for ${new Date(key + 'T12:00').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' })}.`);
}
$('#rsheetBody').addEventListener('click', e => {
  if (!pastLog || !e.target.closest('#pastLog')) return;
  const d = e.target.closest('[data-plday]');
  if (d) { pastLogRead(); pastLog.planDay = d.dataset.plday === 'recent' ? 'recent' : +d.dataset.plday; pastLog.items = pastItemsFor(pastLog.key, pastLog.planDay); return renderPastLog(); }
  const rm = e.target.closest('[data-plrm]'); if (rm) { pastLogRead(); pastLog.items.splice(+rm.dataset.plrm, 1); return renderPastLog(); }
  const ar = e.target.closest('[data-pladdrow]'); if (ar) { pastLogRead(); const it = pastLog.items[+ar.dataset.pladdrow], l = it.rows[it.rows.length - 1] || {}; it.rows.push({ kg: l.kg || '', reps: l.reps || '' }); return renderPastLog(); }
  if (e.target.closest('[data-plsave]')) return savePastLog();
});
$('#rsheetBody').addEventListener('change', e => {
  if (!pastLog || e.target.id !== 'plAdd' || !e.target.value) return;
  pastLogRead(); const ex = e.target.value; pastLog.items.push({ ex, rows: pastRows(ex, pastLog.key, pastLog.add ? 1 : 3) }); renderPastLog();
});
function openPastDay(key) {
  tdayKey = tdayKey === key ? null : key; // tapping the open day again closes it
  renderTrainCal(); renderTrainDay();
  if (tdayKey) $('#trainDay')?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
}
function closePastDay() { if (!tdayKey) return; tdayKey = null; renderTrainCal(); renderTrainDay(); }
$('#trainDay')?.addEventListener('click', e => {
  if (e.target.closest('[data-tdayclose]')) return closePastDay();
  if (e.target.closest('[data-tdaylog]')) return openPastLog(tdayKey, false);
  if (e.target.closest('[data-tdayadd]')) return openPastLog(tdayKey, true);
  if (e.target.closest('[data-tdayhist]')) { const dt = new Date(tdayKey + 'T12:00'); return openHistory({ y: dt.getFullYear(), m: dt.getMonth() }, tdayKey); }
});
{ // swipe down on the panel closes it
  let y0 = null;
  $('#trainDay')?.addEventListener('touchstart', e => { y0 = e.touches[0]?.clientY ?? null; }, { passive: true });
  $('#trainDay')?.addEventListener('touchend', e => { const y1 = e.changedTouches[0]?.clientY; if (y0 != null && y1 - y0 > 50) closePastDay(); y0 = null; }, { passive: true });
}
/** Open one day from the strip or the month calendar: a past day in the panel under the calendar, today as before (its
 *  sets in History once trained), a planned day's session. */
function openTrainDay(key) {
  const n = -CP.daysAgo(key), c = tcalCells.find(x => x.key === key);
  if (n < 0) { closeSheet(); return openPastDay(key); }
  if (tdayKey) closePastDay();
  const trained = c ? c.state === 'done' : (S.sessions || []).some(s => !s.demo && HIST.dayKey(s.at) === key);
  if (trained) { const dt = new Date(key + 'T12:00'); return openHistory({ y: dt.getFullYear(), m: dt.getMonth() }, key); }
  if (c?.state === 'plan' && c.index >= 0) return showDay(c.index);
  const nx = tcalCells.find(x => x.n > n && x.state === 'plan');
  closeSheet();
  toast(nx ? `Rest day. Next: ${nx.split} on ${tcalDate(nx.at, { weekday: 'long', day: 'numeric', month: 'short' })}.` : 'Rest day.');
}
function trainedKeys() { return new Set([...(S.sessions || []).filter(s => !s.demo).map(s => HIST.dayKey(s.at)), ...(S.program?.log || []).map(l => HIST.dayKey(l.at))]); }
function renderTrainPicker() {
  const today = HIST.dayKey(Date.now()), max = HIST.dayKey(Date.now() + 7 * 864e5);
  openSheet(`<div class="stack" style="gap:12px"><div><span class="eyebrow">Training calendar</span><h2 class="display h2" id="rsheetTitle" style="margin-top:6px;font-size:1.4rem">Pick a day</h2>
    <p class="muted small" style="margin:4px 0 0">Dotted days have training logged. Tap the month to see the whole year.</p></div>
    <div id="cpBox">${CP.render(cpState, { today, marks: trainedKeys(), max, markLabel: 'trained' })}</div></div>`);
}
$('#trainCal')?.addEventListener('click', e => {
  if (e.target.closest('[data-tcalpick]')) { cpState = CP.start(null); return renderTrainPicker(); }
  const b = e.target.closest('[data-tcal]'); if (!b) return;
  const c = tcalCells.find(x => x.n === +b.dataset.tcal); if (c) openTrainDay(c.key);
});
$('#rsheetBody').addEventListener('click', e => {
  if (!cpState || !e.target.closest('#cpBox')) return;
  const r = CP.tap(cpState, e.target); if (!r) return;
  if (r.pick) { cpState = null; return openTrainDay(r.pick); }
  cpState = r.state; $('#cpBox').innerHTML = CP.render(cpState, { today: HIST.dayKey(Date.now()), marks: trainedKeys(), max: HIST.dayKey(Date.now() + 7 * 864e5), markLabel: 'trained' });
});
/* ---------- Equipment setups: Gym / Home / Travel (js/setups.js) ---------- */
function renderSetupRow() {
  const box = $('#setupRow'); if (!box) return;
  if (!activeProgram()) { box.hidden = true; return; }
  try { dayItems(); } catch {} // fills personalNote for today
  const k = SU.setupKey(S.profile), n = (personalNote.swaps || []).filter(x => x.why === 'equipment').length;
  box.hidden = false;
  box.innerHTML = `<div class="setup-head"><span class="eyebrow">Training at</span><button type="button" class="linkbtn" data-setupedit="${k}">Edit equipment</button></div>
    <div class="seg" role="group" aria-label="Where you train today">${SU.SETUPS.map(x => `<button type="button" data-setup="${x.key}" class="${x.key === k ? 'on' : ''}" aria-pressed="${x.key === k}">${x.label}</button>`).join('')}</div>
    <p class="muted small" id="setupSum" style="margin:0">${esc(SU.summary(S.profile, k))}${k !== 'gym' && n ? ` · ${n} exercise${n === 1 ? '' : 's'} swapped for this equipment, same muscles` : ''}</p>`;
}
function setSetup(k) {
  S.profile.setup = k; persist(); renderToday(); renderPrograms();
  try { renderClasses(); renderHome(); } catch (e) { console.warn('setup redraw', e); }
  const n = (personalNote.swaps || []).filter(x => x.why === 'equipment').length;
  toast(k === 'gym' ? 'Gym: your usual session.' : `${SU.setupLabel(k)}: ${n ? `${n} exercise${n === 1 ? '' : 's'} swapped for what you have, same muscles.` : 'today\'s session fits this equipment.'}`);
}
function openSetupEdit(k) {
  const c = SU.setupOf(S.profile, k);
  openSheet(`<div class="stack" style="gap:12px"><div><span class="eyebrow">Equipment</span><h2 class="display h2" id="rsheetTitle" style="margin-top:6px;font-size:1.4rem">${esc(SU.setupLabel(k))} setup</h2>
    <p class="muted small" style="margin:4px 0 0">${k === 'gym' ? 'Nothing ticked means a full gym.' : 'Nothing ticked means bodyweight only.'} Exercises that need something missing are swapped for the closest one for the same muscles.</p></div>
    <div class="setup-items" id="setupItems" data-setupk="${k}">${SU.ITEMS.map(i => `<button type="button" class="${c.equip.includes(i.key) ? 'on' : ''}" data-setupitem="${i.key}" aria-pressed="${c.equip.includes(i.key)}">${esc(i.label)}</button>`).join('')}</div>
    <label class="field"><span class="small">Heaviest dumbbells (kg, per hand) <span class="muted">optional</span></span><input type="number" inputmode="decimal" min="0" step="0.5" id="setupDb" value="${c.dbMax || ''}" placeholder="e.g. 20"></label>
    <p class="muted small" id="setupEditSum" style="margin:0">${esc(SU.summary(S.profile, k))}</p></div>`);
}
function saveSetupEdit(k, equip, dbMax) {
  if (k === 'gym') { S.profile.equip = equip; const m = { ...(S.profile.maxKg || {}) }; if (dbMax > 0) m.dumbbells = dbMax; else delete m.dumbbells; S.profile.maxKg = m; }
  else S.profile.setups = SU.saveSetup(S.profile, k, { equip, dbMax: dbMax > 0 ? dbMax : null });
  persist(); renderToday(); renderPrograms(); if ($('#setupEditSum')) $('#setupEditSum').textContent = SU.summary(S.profile, k);
}
const setupPicked = () => [...document.querySelectorAll('#setupItems .on')].map(x => x.dataset.setupitem);
$('#setupRow')?.addEventListener('click', e => {
  const b = e.target.closest('[data-setup]'); if (b) return setSetup(b.dataset.setup);
  const ed = e.target.closest('[data-setupedit]'); if (ed) openSetupEdit(ed.dataset.setupedit);
});
$('#rsheetBody').addEventListener('click', e => {
  const it = e.target.closest('[data-setupitem]'); if (!it) return;
  const on = !it.classList.contains('on'); it.classList.toggle('on', on); it.setAttribute('aria-pressed', String(on));
  saveSetupEdit($('#setupItems').dataset.setupk, setupPicked(), parseFloat($('#setupDb').value));
});
$('#rsheetBody').addEventListener('change', e => {
  if (e.target.id !== 'setupDb') return;
  saveSetupEdit($('#setupItems').dataset.setupk, setupPicked(), parseFloat(e.target.value));
});
function renderHero() {
  try { renderTrainCal(); } catch (e) { console.warn('train calendar', e); }
  try { renderSetupRow(); } catch (e) { console.warn('setup row', e); }
  const p = activeProgram(), box = $('#progHero');
  // A hybrid week is the programme: Training shows it in place of the gym or sport programme (QK 2026-12-11).
  if (trainSec().kind === 'hybrid') {
    if (!box.querySelector('#hyTrainLine')) box.innerHTML = '<div class="prog-line" id="hyTrainLine"><span><span class="eyebrow">Your programme · Hybrid athlete</span><b>Loading your week…</b></span></div>';
    hybridMod().then(m => { if (trainSec().kind !== 'hybrid') return; box.innerHTML = m.trainCardHtml(); $('#hyTrainLine').onclick = () => tab('hybrid');
      // Today's session, or another day's the person chose to do today (kept until midnight).
      const useGym = () => { const g = hyPick?.day === todayKey() ? m.gymFor(hyPick.dow) || m.todayGym() : m.todayGym(); hyGym = g ? { ...g, day: todayKey() } : null; rawMemo.key = null; };
      useGym();
      if ($('#hyStartGym')) $('#hyStartGym').onclick = () => { hyPick = null; useGym(); openOverview(); };
      box.querySelectorAll('[data-hygym]').forEach(b => { b.onclick = () => { hyPick = { dow: +b.dataset.hygym, day: todayKey() }; useGym(); if (hyGym) openOverview(); }; });
      box.querySelectorAll('[data-hyrun]').forEach(b => { b.onclick = () => { tab('hybrid'); m.renderHybrid('record'); }; });
      if ($('#hyStartRun')) $('#hyStartRun').onclick = () => { tab('hybrid'); m.renderHybrid('record'); };
    }).catch(e => console.warn('hybrid card', e));
    return;
  }
  if (!p) {
    const recId = homeProgram(S.profile.trainPlace) || (S.profile.goal ? pickProgram(S.profile.goal) : null), rec = recId && programById(recId);
    // No programme and none to recommend (e.g. signed up for rehab): don't say "ready" when nothing is (UX pass 2026-12-06).
    const rehabFirst = !rec && (S.profile?.area === 'rehab' || !!S.rehab?.active);
    box.innerHTML = `<div class="hero-prog pick"><span class="eyebrow">How it works</span><h2 class="display h2">${rec ? 'Your programme is ready' : rehabFirst ? 'Rehab first' : 'Pick a programme'}</h2>
      <p>${rec ? 'Built from your goal and where you train. The app plans every session and every weight. Each month you get a fresh block of the same type.'
        : rehabFirst ? 'Your rehab plan below is your training for now. You can add a gym programme later; the app plans it around your rehab.'
        : 'Pick one further down. The app plans every session and every weight, and each month brings a fresh block.'}</p>
      ${rec ? `<button type="button" class="hero-rec" data-prog="${rec.id}"><span class="eyebrow">Your programme</span><b>${esc(rec.name)}</b><span>${esc(rec.tagline)}</span></button>` : ''}</div>`;
    return;
  }
  const d = programDay(), done = weekDone(), mw = Math.min(4, Math.floor((Date.now() - (S.program.blockStart || S.program.start)) / (7 * 864e5)) + 1);
  const items = d.day.items, mins = warm.dayMinutes(items, warmCount(items));
  const fresh = HIST.freshest(p.plan, recoveryNow(), LIB, { skip: done }); // the session whose main muscles are most rested
  // Each session's date (QK, 2026-12-05: "the dates should be visible"): done this week, else when it is next planned.
  const wk0 = HIST.weekStart(Date.now()), dayWhen = i => { const past = tcalCells.filter(c => c.state === 'done' && c.index === i && c.at >= wk0).pop(); if (past) return `${tcalDate(past.at)} · done`; const nx = tcalCells.find(c => c.state === 'plan' && c.index === i); return nx ? tcalDate(nx.at) : ''; };
  // On a rest day in the calendar the line said "today: Day A" under a strip saying "Rest" (UX sweep, 2026-12-05): say "next".
  const restToday = tcalCells.find(c => c.n === 0)?.state === 'rest';
  // One weekly count across the app (UX sweep #23): the days the client chose (Home's number), not the programme's day
  // count. A programme with more days than that marks the extra sessions "Optional".
  const pdays = +p.days || p.plan.length, goal = Math.min(pdays, motivate.targetFor(S) || pdays), optional = i => pdays > goal && i >= goal && !done.includes(i);
  // Training shows the programme as one line (Everfit-style, QK 2026-12-04); a tap opens the full week.
  box.innerHTML = `<button type="button" class="prog-line" id="progLine" aria-label="Your programme: ${esc(p.name)}. Opens the full week.">
    <span><span class="eyebrow">Your programme · month ${S.program.block || 1} · week ${mw} of 4${deloadWeek() ? ' · deload' : ''}</span><b id="heroName">${esc(p.name)}</b>
    <span class="muted small">${Math.min(done.length, goal)} of ${goal} sessions this week${pdays > goal ? ` · ${pdays - goal} optional` : ''} · ${d.doneToday ? 'done today' : restToday ? 'next' : 'today'}: ${esc(d.day.name)}</span></span><span class="chev" aria-hidden="true">›</span></button>
    ${p.athlete ? athSeasonLineHTML(p.athlete) : ''}
    <div class="news" id="heroDaysNews" hidden></div>`;
  heroWeek = `<div class="hero-prog" data-coll="${collectionOf(p.id)?.key || 'yours'}">
    <span class="eyebrow">Month ${S.program.block || 1} · week ${mw} of 4 · ${p.days} days a week</span>
    <h2 class="display h2" id="rsheetTitle">${esc(p.name)}</h2>
    <p class="hero-sub">${esc(progText(p))}</p>
    <div class="wk-row"><span class="wk-dots" aria-hidden="true">${Array.from({ length: goal }, (_, i) => `<i class="${i < done.length ? 'on' : ''}"></i>`).join('')}</span><span class="small">${Math.min(done.length, goal)} of ${goal} sessions this week${pdays > goal ? ` · ${pdays - goal} more optional` : ''}</span></div>
    ${d.doneToday ? '<button class="cta" type="button" data-dayreview>See or change today\'s workout</button>' : `<button class="cta" type="button" data-daystart="${d.index}">Start ${esc(d.day.name)}</button>`}
    <div class="hero-next"><span class="eyebrow">${d.doneToday ? 'Done today ✓' : 'Today'}</span><b>${esc(d.day.name)}</b><span class="muted small">${esc(d.day.focus)} · ${items.length} exercises · about ${mins} min</span></div>
    <div class="hero-days">${p.plan.map((dd, i) => `<button type="button" class="hero-day ${i === d.index && !d.doneToday ? 'next' : ''}" data-pday="${i}"><span class="n">${i + 1}</span><span>${dayWhen(i) ? `<span class="hero-when">${esc(dayWhen(i))}</span>` : ''}<b>${esc(dd.name)}</b><span class="muted small">${esc(dd.focus)}</span>${i === fresh && !done.includes(i) ? '<span class="fresh">Most rested</span>' : ''}</span><span class="tag">${done.includes(i) ? '✓' : i === d.index && !d.doneToday ? 'Next' : optional(i) ? 'Optional' : `${warm.dayMinutes(dd.items, warmCount(dd.items))} min`}</span></button>`).join('')}</div>
    ${p.athlete ? `<button class="ghost" type="button" data-prog="${p.id}">Season and tests</button>` : ''}</div>`;
  renderDaysNews(); renderHistLine();
  $('#progLine').onclick = () => openSheet(heroWeek); // sessions and "Season and tests" are handled on #rsheetBody below
  const sl = $('#athSeasonLine'); if (sl) sl.onclick = () => openAthSeason(p.athlete);
}
// Athletes: season phase and training level as one line under the programme title (optimise pass 2026-12-10; they
// were two button rows halfway down the programme sheet). A tap opens just those two choices; the buttons are the
// programme sheet's own, so the same handlers switch phase in place and change sessions a week.
const athTierName = a => (a.phase === 'rtp' ? '' : athletes.tierById(a.tier || athletes.tierOf(S.athlete)).name);
function athSeasonLineHTML(a) {
  const ph = athletes.PHASES.find(x => x.id === a.phase)?.name || '', t = athTierName(a);
  return `<button type="button" class="linkbtn ath-season-line" id="athSeasonLine" aria-label="Season and level: ${esc(ph)}${t ? `, ${esc(t)}` : ''}. Tap to change.">${esc(ph)}${t ? ` · ${esc(t)}` : ''} <span aria-hidden="true">›</span></button>`;
}
function openAthSeason(a) {
  const tier = a.tier || athletes.tierOf(S.athlete);
  openSheet(`<div><span class="eyebrow">Your season</span><h2 class="display h2" id="rsheetTitle" style="margin-top:6px;font-size:1.3rem">Season and level</h2></div>
    <span class="eyebrow">Where you are in the season</span>
    <div class="seg phase-seg" role="group" aria-label="Season phase">${athletes.PHASES.map(ph => `<button type="button" data-athphase="${ph.id}" class="${ph.id === a.phase ? 'on' : ''}" aria-pressed="${ph.id === a.phase}">${ph.name}</button>`).join('')}</div>
    ${a.phase !== 'rtp' ? `<span class="eyebrow">Training level</span><div class="seg phase-seg" role="group" aria-label="Training level">${athletes.TIERS.map(t => `<button type="button" data-athtier="${t.id}" class="${t.id === tier ? 'on' : ''}" aria-pressed="${t.id === tier}" title="${esc(t.sub)}">${t.name}</button>`).join('')}</div>` : ''}
    <p class="muted small" style="margin:0">Changing the season starts that phase's sessions; changing the level changes how many sessions a week.</p>`);
}
// One program day: what's in it, in order.
function showDay(i) {
  const p = activeProgram(), dd = p?.plan[i]; if (!dd) return;
  const lb = SS.labels(dd.items), d = programDay(), n = p.plan.length;
  // When this session was last done this week (QK, 2026-12-04: a done session can be opened, checked and changed).
  const wk = brief.weekOf(Date.now()), hit = (S.program.log || []).filter(l => l.day === i && brief.weekOf(l.at) === wk).pop();
  const today = hit && new Date(hit.at).toDateString() === todayKey(), dayOf = t => new Date(t).toDateString();
  const logged = hit && !today ? dd.items.map(it => {
    const sets = S.sessions.filter(x => x.ex === it[0] && !x.demo && dayOf(x.at) === dayOf(hit.at));
    return sets.length ? `<li>${esc(LIB[it[0]]?.name || it[0])} <span>${sets.map(x => x.kg ? `${prog.fmtW(x.kg, unit())} × ${x.reps}` : `${x.reps} reps`).join(', ')}</span></li>` : '';
  }).join('') : '';
  const nx = tcalCells.find(c => c.state === 'plan' && c.index === i && c.n > 0);
  const when = hit ? (today ? 'Done today ✓' : `Done ${tcalDate(hit.at, { weekday: 'short', day: 'numeric', month: 'short' })} ✓`) : i === d.index && !d.doneToday ? 'Today' : nx ? `Planned ${tcalDate(nx.at)}` : '';
  const actions = today
    ? '<button class="cta" type="button" data-dayreview>See or change your sets</button>'
    : `<button class="cta" type="button" data-daystart="${i}">${hit ? 'Do it again today' : 'Start this workout'}</button>`;
  openSheet(`<div class="day-nav"><button type="button" class="linkbtn" data-dayweek>‹ Week</button><span>
      <button type="button" class="linkbtn" data-daygo="${(i + n - 1) % n}" aria-label="Previous session">‹ Previous</button>
      <button type="button" class="linkbtn" data-daygo="${(i + 1) % n}" aria-label="Next session">Next ›</button></span></div>
    <div><span class="eyebrow">${esc(p.name)} · session ${i + 1} of ${n}${when ? ` · ${when}` : ''}</span><h2 class="display h2" id="rsheetTitle" style="margin-top:6px;font-size:1.4rem">${esc(dd.name)}</h2></div>
    <p class="muted small" style="margin:0">${esc(dd.focus)} · about ${warm.dayMinutes(dd.items, warmCount(dd.items))} min. The app picks every weight.</p>
    ${logged ? `<div class="prog-day"><span class="eyebrow">What you did</span><ol>${logged}</ol></div>` : ''}
    <div class="prog-day"><ol>${dd.items.map((it, ix) => `<li>${lb[ix] ? `<span class="ss">${lb[ix]}</span> ` : ''}${esc(LIB[it[0]]?.name || it[0])} <span>${it[1]} × ${esc(it[2])}${it[3] ? ` · rest ${it[3] < 120 ? it[3] + ' s' : it[3] / 60 + ' min'}` : ''}</span>${it[4] ? `<br><span class="muted small">${esc(it[4])}</span>` : ''}</li>`).join('')}</ol></div>
    ${actions}`);
}
/** Start session i today: the next one in order, or any other picked from the week. */
function startDay(i) {
  const d = programDay();
  if (!(i === d.index && !d.doneToday)) { S.program.pick = { day: i, at: Date.now() }; if (S.wl && !S.wl.done) S.wl.done = true; persist(); }
  closeSheet(); tab('train'); renderToday(); startFlow();
}
/** Today's finished workout, open again: every set can be changed, undone or added to. */
function reviewToday() {
  const ids = (dayItems() || []).map(x => x[0]); if (!ids.length) return;
  closeSheet(); flow = { items: ids };
  wl = { ...(S.wl?.day === todayKey() ? S.wl : { day: todayKey(), start: Date.now(), extra: {}, edit: {}, next: {}, feel: null }), ids, done: true, review: true };
  S.wl = wl; persist(); tab('workout'); renderWorkLog();
}
/* ---------- History: calendar, sets per muscle this week, recovery (js/history.js) ---------- */
function renderHistLine() {
  const b = $('#histLine'); if (!b) return;
  const real = (S.sessions || []).filter(s => !s.demo);
  b.hidden = !real.length; if (!real.length) return;
  const wk = HIST.weekMuscles(real, LIB), hit = wk.filter(m => m.sets > 0).length;
  const days = new Set(real.filter(s => s.at >= HIST.weekStart(Date.now())).map(s => HIST.dayKey(s.at))).size;
  $('#histSub').textContent = `${days} ${days === 1 ? 'day' : 'days'} trained this week · ${hit} of ${wk.length} muscle groups worked`;
}
/** One set as shown in History and the calendar's day panel: "80 kg × 8", "W 40 kg × 10", "12 reps", "10 min Bike". */
const setLabel = x => (x.type ? `<span class="st t-${x.type}">${x.type}</span>` : '') + (x.mins ? `${x.mins} min${x.machine ? ' ' + esc(CARDIO.byId(x.machine).name) : ''}` : x.kg ? `${prog.fmtW(x.kg, unit())} × ${x.reps}` : `${x.reps} reps`);
let histMonth = null, histDay = null;
function openHistory(month = histMonth, day = histDay) {
  const now = new Date(); histMonth = month || { y: now.getFullYear(), m: now.getMonth() }; histDay = day || HIST.dayKey(Date.now());
  const real = (S.sessions || []).filter(s => !s.demo), wk = HIST.weekMuscles(real, LIB), rec = recoveryNow(real);
  const bars = wk.map(m => `<div class="mb-row ${m.status}"><span>${esc(m.muscle)}</span><span class="mb-bar"><i style="width:${Math.min(100, m.sets / HIST.RANGE.hi * 100)}%"></i><b class="lo"></b><b class="hi"></b></span><span class="small">${m.sets ? (m.sets % 1 ? m.sets.toFixed(1) : m.sets) : '–'}${rec[m.muscle] < 0.5 ? ' <span class="rest r-hi" title="Trained hard in the last day">●</span>' : rec[m.muscle] < 0.95 ? ' <span class="rest r-mid" title="Trained hard in the last 2–3 days">●</span>' : ''}</span></div>`).join('');
  const grid = HIST.monthGrid(histMonth.y, histMonth.m, real), today = HIST.dayKey(Date.now());
  const title = new Date(histMonth.y, histMonth.m, 1).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
  const cal = ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map(d => `<span class="cal-h">${d}</span>`).join('') + grid.map(c => c
    ? `<button type="button" class="cal-d${c.trained ? ' on' : ''}${c.key === today ? ' today' : ''}${c.key === histDay ? ' sel' : ''}" data-histd="${c.key}" aria-label="${c.key}${c.trained ? ', trained' : ''}">${c.day}</button>`
    : '<span></span>').join('');
  const det = HIST.dayDetail(real, histDay, LIB), burn = (S.burns || []).find(b => HIST.dayKey(b.at) === histDay);
  const kg = det.reduce((a, e) => a + e.sets.filter(x => x.kg && x.type !== 'W').reduce((b, x) => b + x.kg * x.reps, 0), 0);
  const setTxt = setLabel;
  const outs = OW.onDay(S.outside, histDay), outHTML = outs.length ? `<ul class="hist-out">${outs.map(w => `<li>${esc(OW.line(w, S.profile.weightKg))}</li>`).join('')}</ul>` : '';
  const dayHTML = det.length
    ? `<p class="muted small" style="margin:0">${det.reduce((a, e) => a + e.sets.length, 0)} sets${kg ? ` · ${prog.fmtW(Math.round(kg), unit())} lifted` : ''}${burn ? ` · about ${burn.kcal} kcal` : ''}</p>
       <ol class="hist-day">${det.map(e => `<li><b>${esc(e.name)}</b><span>${e.sets.map(setTxt).join(', ')}</span></li>`).join('')}</ol>${outHTML}`
    : outHTML || '<p class="muted small" style="margin:0">No training logged this day.</p>';
  openSheet(`<div class="stack" style="gap:14px">
    <div><span class="eyebrow">This week · sets per muscle</span><h2 class="display h2" id="rsheetTitle" style="margin-top:6px;font-size:1.4rem">History</h2>
      <p class="muted small" style="margin:4px 0 0">For building muscle, ${HIST.RANGE.lo} or more hard sets a week per muscle is the line. Warm-up sets don't count.</p>
      <p class="rest-key small"><span><span class="rest r-hi">●</span> trained hard in the last day</span><span><span class="rest r-mid">●</span> in the last 2–3 days</span><span>no dot: rested</span></p></div>
    <div class="mbars">${bars}</div>
    ${(() => { try { const ap = activeProgram(); return ap ? PCHECK.planHtml(ap, LIB, wk) : ''; } catch { return ''; } })()}
    <div class="cal-nav"><button type="button" class="linkbtn" data-histm="-1" aria-label="Previous month">‹</button><b>${esc(title)}</b><button type="button" class="linkbtn" data-histm="1" aria-label="Next month">›</button></div>
    <div class="cal">${cal}</div>
    <div id="histDayBox"><span class="eyebrow">${esc(new Date(histDay + 'T12:00').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }))}</span>${dayHTML}</div></div>`);
}
$('#histLine')?.addEventListener('click', () => openHistory(null, null));
// "Other programmes" (QK 2026-12-11): picking one makes it the programme on Training and the old one stops showing.
$('#hybridLine')?.addEventListener('click', () => { if (S.hybrid) { S.trainPick = { kind: 'hybrid', at: Date.now() }; persist(); toast('Your hybrid week is now your programme on Training.'); } $('#progSwitch').open = false; tab('hybrid'); }); // no week yet: it becomes the programme once saved
$('#pickGym')?.addEventListener('click', () => {
  $('#progSwitch').open = false;
  const ap = S.program?.id ? activeProgram() : null, back = ap && !ap.athlete;
  const goal = S.profile.goal && S.profile.goal !== 'hybrid' ? S.profile.goal : 'recomp';
  const rec = homeProgram(S.profile.trainPlace) || pickProgram(goal) || pickProgram('recomp') || COLLECTIONS[0]?.ids?.[0];
  const t = back ? ap : rec && programById(rec); if (!t) return;
  // Asks first and says what changes (QK, 2026-12-13: "I tap on it, it shows me a circuit, it gets chosen. I don't
  // understand the flow"). Before this, one tap swapped the programme with only a toast.
  const k = trainSec().kind, from = k === 'hybrid' ? 'hybrid week' : k === 'sport' ? 'sport programme' : k === 'rehab' ? 'rehab plan' : 'current programme';
  const nd = back ? S.program.days || t.days : freq.canAdapt(t) ? startDays(t) : t.days;
  openSheet(`<span class="eyebrow">Change programme</span><h2 class="display h2" style="margin:6px 0">Switch to ${esc(t.name)}?</h2>
    <p style="margin:0">${esc(t.tagline || '')} ${nd} days a week${t.home ? ' at home' : ' in the gym'}.</p>
    <p class="muted small" style="margin:8px 0 0">Training will show this in place of your ${from}. Nothing is deleted: your ${from} is kept, and you can switch back from Change programme at any time.</p>
    <div class="btn-row"><button class="ghost" type="button" data-sheetback>Keep my ${from}</button><button class="cta" type="button" id="pickGymGo">Switch</button></div>`);
  $('#pickGymGo').onclick = () => {
    closeSheet();
    if (back) { S.trainPick = { kind: 'gym', at: Date.now() }; persist(); renderPrograms(); renderToday(); return toast(`${ap.name} is now your programme on Training.`); }
    startProgram(rec);
  };
});
$('#rsheetBody').addEventListener('click', e => {
  const m = e.target.closest('[data-histm]'); if (m) { const d = new Date(histMonth.y, histMonth.m + +m.dataset.histm, 1); return openHistory({ y: d.getFullYear(), m: d.getMonth() }, histDay); }
  const d = e.target.closest('[data-histd]'); if (d) { openHistory(histMonth, d.dataset.histd); $('#histDayBox')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
});
var heroWeek; // var, no value: renderHero fills it at start-up, before this line runs
const heroClick = e => { const day = e.target.closest('[data-pday]'), pr = e.target.closest('[data-prog]'); if (day) showDay(+day.dataset.pday); else if (pr) showProgram(pr.dataset.prog); };
$('#progHero').addEventListener('click', heroClick);
$('#rsheetBody').addEventListener('click', e => {
  const st = e.target.closest('[data-daystart]'); if (st) return startDay(+st.dataset.daystart);
  if (e.target.closest('[data-dayreview]')) return reviewToday();
  const go = e.target.closest('[data-daygo]'); if (go) return showDay(+go.dataset.daygo);
  if (e.target.closest('[data-dayweek]')) return openSheet(heroWeek);
  if (e.target.closest('.hero-prog')) heroClick(e);
});
function renderPrograms() {
  $('#train').dataset.kind = trainSec().kind; // css hides the gym programme parts for a hybrid week or rehab
  renderAthleteBtn(); renderHero();
  { const rp = S.run?.plan; $('#runOwn').hidden = !rp; } // a running plan they started stays one tap away
  try { applyToolPrefs(); } catch {} // sport and rehab sections follow the sign-up answers
  const act = activeProgram(), d = programDay();
  $('#progActive').textContent = act ? `On ${act.name} · ${d.doneToday ? 'today done ✓' : 'next: ' + d.day.name}` : '';
  $('#pickEyebrow').textContent = act ? 'Change programme' : 'Choose your programme';
  // No program yet: the list is open to choose from; with one, it folds away behind "Change programme".
  // Opens or closes only when that changes, so tapping it open by hand isn't undone on the next redraw.
  const pf = $('#pickFold'); if (pf && pf.dataset.act !== String(!!act) && !document.body.classList.contains('unfold')) { pf.dataset.act = String(!!act); pf.open = !act; }
  const mine = S.customPrograms || [], recId = !act && S.profile.goal ? pickProgram(S.profile.goal) : null;
  const groups = [...(mine.length ? [{ key: 'yours', name: 'Yours', sub: 'Programmes you built', list: mine }] : []), ...COLLECTIONS.filter(c => c.key !== 'engine').map(c => ({ ...c, list: c.ids.map(builtinById) }))]
    .map(g => ({ ...g, list: g.list.filter(p => p && p.id !== act?.id) })).filter(g => g.list.length);
  if (collFilter !== 'all' && !groups.some(g => g.key === collFilter)) collFilter = 'all';
  $('#collChips').innerHTML = [{ key: 'all', name: 'All' }, ...groups].map(g => `<button type="button" class="mchip ${g.key === collFilter ? 'on' : ''}" data-coll="${g.key}" aria-pressed="${g.key === collFilter}">${esc(g.name)}</button>`).join('');
  $('#progStrip').innerHTML = groups.filter(g => collFilter === 'all' || g.key === collFilter)
    .map(g => `<div class="coll-head"><b>${esc(g.name)}</b><span class="muted small">${esc(g.sub)}</span></div>${g.list.map(p => progCard(p, p.id === recId)).join('')}`).join('');
}
$('#collChips').onclick = e => { const b = e.target.closest('[data-coll]'); if (!b) return; collFilter = b.dataset.coll; renderPrograms(); };
let pickDays = {};
// Starting days: the client's pick, else the number of weekdays they already train (3–6), else the program default.
const startDays = p => { const known = S.plan?.days?.length || 0; return pickDays[p.id] || (known >= freq.MIN_DAYS && known <= freq.MAX_DAYS ? known : freq.defaultDaysFor(p)); };
function showProgram(id) {
  const on = S.program?.id === id, base = on ? baseProgram() : programById(id); if (!base) return;
  const flex = freq.canAdapt(base), n = flex ? (on ? S.program.days || base.days : startDays(base)) : base.days, p = on ? withSport(daysView(base, n)) : daysView(base, n);
  const cuts = p.adapted?.cut || [];
  const daysHTML = flex ? `<div class="seg days-seg" role="group" aria-label="Days a week">${freq.DAY_CHOICES.map(d => `<button type="button" data-pdays="${d}" class="${d === n ? 'on' : ''}" aria-pressed="${d === n}">${d} days</button>`).join('')}</div>
    <p class="muted small" style="margin:0" id="daysWhy">${n === base.days ? `Built for ${base.days} days a week.` : p.adapted?.rotated ? `Set to ${n} days a week: the same ${base.plan.length} full-body sessions take turns, so each week picks up where the last one stopped.` : `Re-packed from ${base.days} to ${n} days a week: the same weekly sets for each muscle${cuts.length ? ` (${cuts.length} accessor${cuts.length === 1 ? 'y' : 'ies'} one or two sets lighter to keep sessions a sensible length)` : ''}.`} If your weeks show a different pattern, the app adjusts this by itself and tells you.</p>` : '';
  openSheet(`<div><span class="eyebrow">${esc(p.goal)} · ${esc(p.level)}</span><h2 class="display h2" id="rsheetTitle" style="margin-top:6px;font-size:1.4rem">${esc(p.name)}</h2></div>
    <p style="margin:0">${esc(progText(p))}</p>
    <p class="muted small" style="margin:0"><b>How it works:</b> ${esc(p.method)} The app picks your weights from how each session went.</p>
    ${on ? '' : daysHTML}
    <p class="data small" style="margin:0">${p.days} days a week · about ${progMins(p)} min a session · ${p.weeks} weeks · about ${Math.round(weeklySets(p))} working sets a week</p>
    ${p.flag ? `<p class="ath-flag">⚠️ ${esc(p.flag)}</p>` : ''}
    ${p.gaps ? `<p class="ath-gaps">Evidence note: ${esc(p.gaps)}</p>` : ''}
    ${p.athlete ? `<div class="btn-row">${p.athlete.sport === 'cricket' && /^(fast|allrounder|spin)/.test(p.athlete.role) ? '<button class="ghost" type="button" data-screen="bowl">Check my bowling action</button>' : ''}<button class="ghost" type="button" data-screen="land">Landing test</button>${['football', 'hockey'].includes(p.athlete.sport) ? '<button class="ghost" type="button" data-screen="gait">Running form</button>' : ''}</div>` : ''}
    ${p.athlete ? `<div class="seg phase-seg" role="group" aria-label="Season phase">${athletes.PHASES.map(ph => `<button type="button" data-athphase="${ph.id}" class="${ph.id === p.athlete.phase ? 'on' : ''}">${ph.name}</button>`).join('')}</div>` : ''}
    ${p.athlete && p.athlete.phase !== 'rtp' ? `<div class="seg phase-seg" id="athTier" role="group" aria-label="Training level">${athletes.TIERS.map(t => `<button type="button" data-athtier="${t.id}" class="${t.id === p.athlete.tier ? 'on' : ''}" aria-pressed="${t.id === p.athlete.tier}" title="${esc(t.sub)}">${t.name}</button>`).join('')}</div>` : ''}
    ${p.athlete?.phase === 'rtp' ? '<p class="ath-flag" id="rtpNote">For coming back after an injury, once your physio or doctor has cleared you to train. Each step only when the last one felt fine the next day.</p>' : ''}
    ${seasonCardHTML(p)}
    ${sportDepthHTML(p)}
    ${p.plan.map(dd => { const lb = SS.labels(dd.items); return `<div class="prog-day"><h3>${esc(dd.name)} <span class="muted small">· ${esc(dd.focus)}</span></h3><ol>${dd.items.map((it, ix) => `<li>${lb[ix] ? `<span class="ss">${lb[ix]}</span> ` : ''}${esc(LIB[it[0]]?.name || it[0])} <span>${it[1]} × ${esc(it[2])}${it[3] ? ` · rest ${it[3] < 120 ? it[3] + ' s' : it[3] / 60 + ' min'}` : ''}</span>${it[4] ? `<br><span class="muted small">${esc(it[4])}</span>` : ''}</li>`).join('')}</ol></div>`; }).join('')}
    <div class="btn-row"><button class="ghost" type="button" data-sheetback>Back</button>${on ? '' : `<button class="cta" type="button" data-progstart="${p.id}">Start this programme</button>`}</div>`);
  // No copy, edit, stop or restart here (QK, 2026-12-04: "confusing" and "unnecessary"): the programme was built from
  // their answers, the month lock keeps it 4 weeks, and Swap on any exercise covers pain or missing equipment.
}
$('#rsheetBody').addEventListener('click', e => { if (e.target.closest('[data-sheetback]')) closeSheet(); });
$('#progStrip').onclick = e => { const b = e.target.closest('[data-prog]'); if (b) showProgram(b.dataset.prog); };
$('#rsheetBody').addEventListener('click', e => {
  const b = e.target.closest('[data-pdays]'); if (!b) return;
  const id = $('#rsheetBody [data-progstart]')?.dataset.progstart, n = +b.dataset.pdays; if (!id) return;
  if (S.program?.id === id) { setDays(n, 'manual'); if (S.program.daysNote) S.program.daysNote.seen = true; persist(); renderToday(); renderPrograms(); toast(`${n} days a week. Same weekly sets, new sessions.`); }
  else pickDays[id] = n;
  showProgram(id);
});
$('#rsheetBody').addEventListener('click', e => {
  const st = e.target.closest('[data-progstart]'), sp = e.target.closest('[data-progstop]');
  if (st) { const sid = st.dataset.progstart; if (S.program?.id && S.program.id !== sid && WL.lockState(S.program).locked) return monthLock(() => startProgram(sid)); return startProgram(sid); }
  if (sp) { if (WL.lockState(S.program).locked) return monthLock(stopProgram, true); stopProgram(); }
});
function startProgram(sid) {
  const d0 = programById(sid), nd = freq.canAdapt(d0) ? startDays(d0) : undefined;
  S.program = { id: sid, start: Date.now(), blockStart: Date.now(), block: 1, log: [], ...(nd ? { days: nd } : {}) };
  if (nd && S.plan && S.plan.days.length !== nd) { S.plan.days = freq.fitWeekdays(S.plan.days, nd); S.profile.weeklyGoal = nd; }
  persist(); closeSheet(); renderPrograms(); renderToday(); const p = activeProgram(); toast(`${p.name} started. Day 1 is on your Today screen.`); say(`${p.name}. Let's go. Day one is ready on your Today screen.`, { priority: 'high' });
}
// A programme QK assigned on the dashboard (js/assign-ui.js): a gym programme, or a sport position and season phase.
function startAssigned(id) {
  const a = athletes.parseId(id);
  if (!a) return startProgram(id);
  S.athlete = { ...(S.athlete || {}), sport: a.sport, role: a.role, phase: a.phase, season: { start: Date.now() } };
  S.program = { id, start: Date.now(), blockStart: Date.now(), block: 1, log: [] };
  persist(); renderPrograms(); renderToday();
  const p = activeProgram(); toast(`${p?.name || 'Your programme'} started. Day 1 is on your Today screen.`); say(`QK set your programme. Day one is ready on your Today screen.`, { priority: 'high' });
}
// Stopping a programme is a voluntary exit (lifecycle event 'exit', 17 Dec 2026).
function stopProgram() { try { milestone(S, 'exit'); } catch {} S.program = null; persist(); closeSheet(); renderPrograms(); renderToday(); toast('Programme stopped.'); }

// The month lock: a programme runs for 4 weeks so progress is measured on the same lifts. Changing early asks why.
// Pain or missing equipment: swap the exercise and keep the month. Too hard: QK already lightens weights from how sets feel.
function monthLock(proceed, stopping) {
  const l = WL.lockState(S.program), p = activeProgram();
  openSheet(`<div><span class="eyebrow">Week ${l.week} of 4 · ${l.daysLeft} days left</span><h2 class="display h2" id="rsheetTitle" style="margin-top:6px;font-size:1.3rem">${stopping ? 'Stop' : 'Change'} ${esc(p?.name || 'your programme')}?</h2></div>
    <p class="muted small" style="margin:0">QK measures progress on the same exercises for 4 weeks. Changing now starts that over. What's the reason?</p>
    <div class="swap-list">${WL.CHANGE_REASONS.map(r => `<button type="button" class="ghost" data-lockwhy="${r.key}"><b>${esc(r.label)}</b></button>`).join('')}</div>
    <button type="button" class="ghost" id="lockKeep">Keep my programme</button>`);
  $('#rsheetBody').onclick = e => {
    if (e.target.id === 'lockKeep') { $('#rsheetBody').onclick = null; return closeSheet(); }
    const b = e.target.closest('[data-lockwhy]'); if (!b) return;
    const why = b.dataset.lockwhy, act = WL.reasonAction(why);
    (S.prog ||= {}).changeLog ||= []; S.prog.changeLog.push({ at: Date.now(), from: S.program?.id, why, act }); persist();
    $('#rsheetBody').onclick = null;
    if (act === 'swap') { closeSheet(); return toast(why === 'pain' ? 'Keep the programme: on the day, tap "This hurts" or Swap on that exercise. the app picks one for the same muscles.' : 'Keep the programme: tap Swap on any exercise you can\'t do and the app picks one for the same muscles with your equipment.'); }
    if (act === 'ease') { closeSheet(); return toast('Keep the programme: tap Hard or Max after a set and QK lowers the weight. Answer "rough" in the check-in for a lighter day.'); }
    closeSheet(); proceed();
  };
}

/* ---------- Progress ---------- */
function lineChart(vals, { min, max, suffix = '', labels, marks }) {
  const W = 360, H = 150, l = 34, r = 12, t = 14, b = 24, n = vals.length;
  const X = i => l + (n === 1 ? 0 : i * (W - l - r) / (n - 1)), Y = v => t + (1 - (v - min) / (max - min || 1)) * (H - t - b);
  let s = `<svg viewBox="0 0 ${W} ${H}" role="img"><defs><linearGradient id="fillG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--z2)" stop-opacity=".35"/><stop offset="1" style="stop-color:var(--z2)" stop-opacity="0"/></linearGradient></defs>`;
  const ticks = 3; for (let k = 0; k <= ticks; k++) { const v = min + (max - min) * k / ticks; s += `<line x1="${l}" x2="${W - r}" y1="${Y(v)}" y2="${Y(v)}" style="stroke:var(--line)"/><text x="${l - 8}" y="${Y(v) + 4}" text-anchor="end" style="fill:var(--muted)" font-size="10" font-family="IBM Plex Mono, monospace">${Math.round(v)}${suffix}</text>`; }
  labels.forEach((lb, i) => { if (n <= 8 || i % Math.ceil(n / 6) === 0 || i === n - 1) s += `<text x="${X(i)}" y="${H - 6}" text-anchor="middle" style="fill:var(--muted)" font-size="10" font-family="IBM Plex Mono, monospace">${lb}</text>`; });
  const path = vals.map((v, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(v).toFixed(1)}`).join(' ');
  s += `<path d="${path} L${X(n - 1)} ${H - b} L${X(0)} ${H - b} Z" fill="url(#fillG)"/><path d="${path}" fill="none" stroke="url(#zoneStroke)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`;
  if (marks) vals.forEach((v, i) => { if (marks[i]) s += `<circle cx="${X(i)}" cy="${Y(v)}" r="4" style="fill:var(--warn)"/>`; });
  s += `<circle cx="${X(n - 1)}" cy="${Y(vals[n - 1])}" r="9" style="fill:var(--z3)" fill-opacity=".25"/><circle cx="${X(n - 1)}" cy="${Y(vals[n - 1])}" r="4.5" style="fill:var(--text)"/></svg>`;
  return s;
}

// The reward line on the set summary: a milestone passed in this set, a perfect set, or how close
// the next milestone is. The clean-rep total doesn't include this set yet (it's saved after this).
function renderSetReward({ reps, good, hold, demo }) {
  const box = $('#sReward');
  if (!reps || hold || demo) { box.hidden = true; return; }
  const before = rewards.lifetimeClean(S.sessions, isHoldId), after = before + Math.min(good, reps);
  const tier = rewards.crossed(before, after), perfect = rewards.isPerfect(reps, good), pr = rewards.progress(after);
  box.hidden = false; box.classList.toggle('won', !!(tier || perfect));
  $('#sMedal').textContent = tier || perfect ? '★' : '↑';
  $('#sRewardTitle').textContent = tier ? `${tier.name} badge earned: ${tier.n} clean reps` : perfect ? `Perfect set: all ${reps} reps clean` : `+${Math.min(good, reps)} clean reps`;
  $('#sRewardSub').textContent = pr.next ? `${pr.left} more clean rep${pr.left === 1 ? '' : 's'} to ${pr.next.name} (${pr.next.n}).` : `${after} clean reps. Every medal earned.`;
  $('#sRewardBar').style.width = Math.round(pr.frac * 100) + '%';
  if (perfect && !tier) say(`Perfect set. All ${reps} reps clean.`, { id: 'perfect', priority: 'high' });
}

function renderRewards() {
  const total = rewards.lifetimeClean(S.sessions, isHoldId), pr = rewards.progress(total), perfect = rewards.perfectSets(S.sessions, isHoldId);
  $('#rwTotal').textContent = total;
  $('#rwTitle').textContent = pr.earned.length ? pr.earned[pr.earned.length - 1].name : 'Clean reps';
  $('#rwNext').textContent = pr.next ? `${pr.left} more clean rep${pr.left === 1 ? '' : 's'} to ${pr.next.name}. Only reps with good form count.` : 'Every medal earned. Legend.';
  $('#rwBar').style.width = Math.round(pr.frac * 100) + '%';
  $('#rwMedals').innerHTML = rewards.TIERS.map(t => `<div class="${total >= t.n ? 'on ' + t.medal : ''}"><span>${t.n >= 1000 ? t.n / 1000 + 'k' : t.n}</span>${esc(t.name)}</div>`).join('');
  $('#rwPerfect').textContent = perfect ? `${perfect} perfect set${perfect === 1 ? '' : 's'} (5+ reps, every one clean).` : 'Perfect set: 5 or more reps, every one clean.';
}

function renderProgress() {
  renderScenCard();
  // Charts wait for data: a new account sees one line instead of eight empty cards.
  { const has = S.sessions.some(x => !x.demo) || (S.checkins || []).length > 1; if ($('#statsWrap')) { $('#statsWrap').hidden = !has && !document.body.classList.contains('unfold'); $('#statsEmpty').hidden = has || document.body.classList.contains('unfold'); } }
  renderRewards(); renderStrength(); renderWeak(); try { renderLearn(); } catch (e) { console.warn('learn', e); }
  // Me, simpler (QK, 2026-11-30): before the first workout, the leaderboard (0 points), rewards (0 reps) and the empty
  // charts line are left out; they appear with the first real session.
  { const fresh = !S.sessions.some(x => !x.demo) && !document.body.classList.contains('unfold');
    const board = document.querySelector('#progress [data-go=board]'); if (board) board.hidden = fresh;
    if ($('#rewardsCard')) $('#rewardsCard').hidden = fresh;
    if ($('#statsEmpty') && fresh) $('#statsEmpty').hidden = true; }
  const sets = S.sessions.filter(s => s.reps && !s.guided && !s.manual && !s.edited && s.good != null).slice(-12); // a corrected count has no form score (audit M17)
  const scores = sets.map(s => Math.round(s.good / s.reps * 100));
  $('#pfScore').textContent = scores.length ? scores[scores.length - 1] + '%' : '–';
  $('#pfDelta').textContent = scores.length >= 2 ? `${scores[scores.length - 1] - scores[0] >= 0 ? '+' : ''}${scores[scores.length - 1] - scores[0]} pts` : '';
  $('#pfDelta').style.color = scores.length >= 2 && scores[scores.length - 1] >= scores[0] ? 'var(--good)' : 'var(--muted)';
  $('#formChart').innerHTML = scores.length >= 2 ? lineChart(scores, { min: Math.max(0, Math.min(...scores) - 10), max: 100, suffix: '%', labels: sets.map((s, i) => `S${i + 1}`) }) : '<p class="empty">Train with the camera twice to see your form trend.</p>';

  const days = store.activeDays(S), cells = [], today = new Date(); today.setHours(0, 0, 0, 0);
  const start = new Date(today); start.setDate(start.getDate() - ((start.getDay() + 6) % 7) - 7 * 11);
  const dk = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const repsOn = {}; S.sessions.forEach(s => { const k = dk(new Date(s.at)); repsOn[k] = (repsOn[k] || 0) + s.reps; });
  for (let d = 0; d < 7; d++) for (let w = 0; w < 12; w++) {
    const x = new Date(start); x.setDate(start.getDate() + w * 7 + d); const k = dk(x);
    const lvl = !days.has(k) ? 0 : (repsOn[k] || 0) >= 30 ? 3 : (repsOn[k] || 0) >= 10 ? 2 : 1;
    cells.push(`<i class="${lvl ? 'l' + lvl : ''} ${x > today ? 'future' : ''}" title="${x.toLocaleDateString()}"></i>`);
  }
  $('#heat').innerHTML = cells.join('');
  $('#consTitle').textContent = days.size ? `${days.size} training day${days.size > 1 ? 's' : ''} logged` : 'Every session counts';

  const bfs = S.scans.filter(s => s.bf);
  $('#bfNow').textContent = bfs.length ? bfs[bfs.length - 1].bf.toFixed(1) + '%' : '–';
  $('#bfChart').innerHTML = bfs.length >= 2 ? lineChart(bfs.map(s => s.bf), { min: Math.floor(Math.min(...bfs.map(s => s.bf)) - 1), max: Math.ceil(Math.max(...bfs.map(s => s.bf)) + 1), suffix: '%', labels: bfs.map(s => new Date(s.at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })) }) : '<p class="empty">Log two measurements to see your trend.</p>';

  const rules = Object.values(EXERCISES).flatMap(allRules), first = {}, last = {};
  const half = Math.floor(S.sessions.length / 2);
  S.sessions.forEach((s, i) => Object.entries(s.faults || {}).forEach(([id, n]) => { (i < half ? first : last)[id] = ((i < half ? first : last)[id] || 0) + n; }));
  const ids = [...new Set([...Object.keys(first), ...Object.keys(last)])].sort((a, b) => ((first[b] || 0) + (last[b] || 0)) - ((first[a] || 0) + (last[a] || 0))).slice(0, 5);
  $('#faultList').innerHTML = ids.length ? ids.map(id => { const r = rules.find(x => x.id === id); return `<div class="row"><div><b class="small">${esc(r?.cue || id)}</b><br><span class="muted small">${esc(r?.why || '')}</span></div><span class="r data">${first[id] || 0} → ${last[id] || 0}</span></div>`; }).join('') : '<p class="empty">Form faults from your sets will show here, and fade as you fix them.</p>';
}

/* ---------- Bar speed summary ---------- */
function renderVBT(ex, reps) {
  const card = $('#vbtCard'), vr = bar.reps;
  card.hidden = !(vbtOn() && reps);
  if (card.hidden) return;
  if (!vr.length) {
    $('#vbtBest').textContent = '–'; $('#vbtZone').textContent = ''; $('#vbtBars').innerHTML = ''; $('#vbtTable').innerHTML = '';
    $('#vbtNote').textContent = S.profile.heightCm ? 'Bar speed needs a 45 cm plate in view: tap Calibrate during your next set.' : 'Add your height in Profile, or tap Calibrate during the set and mark a 45 cm plate, to see bar speed.';
    return;
  }
  const best = Math.max(...vr.map(r => r.mcv)), loss = bar.velocityLoss(), load = loadNow(exKey);
  const src = vr.every(r => r.source === 'plate') ? 'plate' : vr[0].source;
  $('#vbtLabel') && ($('#vbtLabel').textContent = speedLabel(src));
  $('#vbtBest').textContent = `${best.toFixed(2)} m/s`; $('#vbtZone').textContent = velocityZone(best);
  $('#vbtBars').innerHTML = vr.map(r => `<i style="height:${Math.max(6, r.mcv / best * 100)}%" title="${r.mcv.toFixed(2)} m/s"></i>`).join('');
  const lift = ex.patternKey === 'squat' ? 'squat' : ex.patternKey === 'bench' ? 'bench' : ex.patternKey === 'rdl' ? 'deadlift' : ex.patternKey === 'press' ? 'press' : ex.patternKey === 'row' ? 'row' : 'default';
  S.vbt ||= [];
  if (load && live?.source !== 'demo') { S.vbt.push({ at: Date.now(), ex: exKey, loadKg: load, mcv: best, source: src }); persist(); }
  const month = Date.now() - 30 * 864e5, sets = S.vbt.filter(v => v.ex === exKey && v.at > month);
  const e = estimate1RM(sets, lift);
  $('#vbtTable').innerHTML = `<span>Mean speed, first rep</span><span>${vr[0].mcv.toFixed(2)} m/s</span><span>Peak speed</span><span>${Math.max(...vr.map(r => r.peak)).toFixed(2)} m/s</span>
    <span>Bar travel</span><span>${Math.round(vr[0].romM * 100)} cm</span><span>Speed loss in the set</span><span class="${loss >= .3 ? 'hot' : ''}">${Math.round(loss * 100)}%</span>
    ${e ? `<span>Estimated 1-rep max</span><span class="${e.reliable ? 'ok' : 'hot'}">${Math.round(e.e1rm)} kg${e.reliable ? '' : ' (rough)'}</span>` : ''}`;
  $('#vbtNote').textContent = (live?.plate ? 'Bar speed followed from the plate: about ±0.05 m/s (working figure, not yet tested against a lab sensor). ' : live?.mPerPx && live.calibrated ? 'Scaled from the plate, speed from your body (estimate). ' : 'Estimate: scaled from your height (±5%) and your body, not the bar. Calibrate with the plate for bar speed. ')
    + (e ? (e.reliable ? '' : 'Log sets at 3+ different weights, at least 20% apart, for a reliable 1-rep max.') : load ? 'Log this lift at another weight to estimate your 1-rep max.' : 'Enter the weight before a set to build your load–speed profile.');
}

/* ---------- Plate calibration: tap the top and bottom edge of a 45 cm plate ---------- */
const plateCanvas = document.createElement('canvas');
/** The current camera frame as grey pixels, scaled down by f (for the plate tracker). */
function grabGray(f) {
  const v = $('#video'), w = Math.floor(v.videoWidth / f), h = Math.floor(v.videoHeight / f);
  if (!w || !h) return null;
  if (plateCanvas.width !== w || plateCanvas.height !== h) { plateCanvas.width = w; plateCanvas.height = h; }
  const c = plateCanvas.getContext('2d', { willReadFrequently: true }); c.drawImage(v, 0, 0, w, h);
  return toGray(c.getImageData(0, 0, w, h).data, w, h, 1);
}
$('#calBtn').onclick = () => {
  if (!live) return; live.calPts = []; $('#viewport').classList.add('calibrating');
  $('#status').textContent = 'Tap the TOP edge of a 45 cm plate';
};
$('#viewport').addEventListener('click', e => {
  if (live?.gateWait) { // Athlete Combine: cone positions for the sprint and 5-0-5
    const c = $('#overlay'), r = c.getBoundingClientRect(), k = Math.min(r.width / c.width, r.height / c.height), ox = (r.width - c.width * k) / 2;
    let x = e.clientX - r.left; if ($('#viewport').classList.contains('mirror')) x = r.width - x;
    live.gates.push((x - ox) / k);
    const w = live.gateWait;
    if (live.gates.length < w.prompts.length) { $('#status').textContent = w.prompts[live.gates.length]; return; }
    live.gateWait = null; $('#viewport').classList.remove('calibrating'); $('#status').textContent = '';
    return w.res();
  }
  if (!live?.calPts) return;
  const c = $('#overlay'), r = c.getBoundingClientRect();
  const k = Math.min(r.width / c.width, r.height / c.height), ox = (r.width - c.width * k) / 2, oy = (r.height - c.height * k) / 2;
  let x = e.clientX - r.left; if ($('#viewport').classList.contains('mirror')) x = r.width - x; // undo the selfie mirror
  live.calPts.push({ x: (x - ox) / k, y: (e.clientY - r.top - oy) / k });
  if (live.calPts.length === 1) { $('#status').textContent = 'Now tap the BOTTOM edge of the same plate'; return; }
  const s = scaleFromPlate(live.calPts[0], live.calPts[1]), pl = plateFromTaps(live.calPts[0], live.calPts[1]);
  live.calPts = null; $('#viewport').classList.remove('calibrating');
  if (!s) { $('#status').textContent = 'Those points were too close. Tap Calibrate and try again.'; setTimeout(() => live && ($('#status').textContent = ''), 2500); return; }
  live.mPerPx = s; live.calibrated = true; bar.reset();
  // Follow the plate from now on. Work on a smaller copy of the frame (plate about 22 px across the radius) for speed.
  if (pl) { live.plateF = Math.max(1, pl.r / 22); live.plateR = pl.r; live.plateLost = 0; const img = grabGray(live.plateF);
    live.plate = img ? new PlateTracker(img, { x: pl.x / live.plateF, y: pl.y / live.plateF, r: pl.r / live.plateF }) : null; }
  $('#status').textContent = live.plate ? 'Plate found. Bar speed now follows the plate.' : 'Scale set from the plate.'; setTimeout(() => live && ($('#status').textContent = ''), 3000);
});

/* ---------- Daily posture fix on Home (js/posturefix.js) ---------- */
function renderPostureCard() {
  const el = $('#homePosture'); if (!el) return;
  const P = S.posture, today = localDay(); // the phone's own day: was the UTC day, so a fix ticked before 04:00 (Dubai) or 05:00 (Karachi) went on yesterday (25 Dec 2026)
  // Posture lives on Training (QK, 2026-12-04): the "Check how you stand" tile starts it; this card is the daily fix after.
  $('#postureTile') && ($('#postureTile').querySelector('b').textContent = P ? 'Check how you stand again' : 'Check how you stand');
  if (!P) { el.hidden = true; return; }
  // Shoulders and hips both uneven: only the physio line, no routine (compliance review 2026-12-03: exercises for a
  // possible spine curve read as treatment).
  if (P.physio) { el.hidden = false; el.innerHTML = `<span class="eyebrow">Posture</span><b>${esc(P.physioTitle || 'Shoulders and hips both look uneven')}</b><span class="muted small">A camera can't tell why. A physio can check it.</span><button class="linkbtn" type="button" data-go="scan">Retake check</button>`; return; }
  if (!P.routine?.length) { el.hidden = true; return; } // nothing stood out: no daily routine
  const done = (P.done || []).includes(today), n = postureStreak(P.done || []);
  el.hidden = false;
  el.innerHTML = `<div class="card-head" style="margin:0"><div><span class="eyebrow">Posture routine · 5 min</span><b>${done ? 'Done today' : 'Today’s posture routine'}</b></div>${n ? `<span class="pill">${n} day${n === 1 ? '' : 's'}</span>` : ''}</div>
    <div class="list">${P.routine.map(([id, d]) => `<div class="row"><b class="small">${esc(LIB[id]?.name || id)}</b><span class="muted small">${esc(d)}</span></div>`).join('')}</div>
    ${done ? '' : '<button class="cta" type="button" id="postureDone">Done today</button>'}
    <button class="linkbtn" type="button" data-go="scan">Retake check</button>`;
  $('#postureDone') && ($('#postureDone').onclick = () => { P.done = [...new Set([...(P.done || []), today])].slice(-120); persist(); renderPostureCard(); say('Posture routine done. Nice.', { id: 'posture_done' }); });
}

/* ---------- Guided two-view posture screen ---------- */
const fullScan = {};
async function guidedScan(file, want) {
  if (!file) return;
  const { landmarksFrom, analyse, stanceProblem } = await bodyscanMod();
  const slot = $(want === 'front' ? '#frontSlot' : '#sideSlot');
  try {
    const { w, h, lms, mask } = await landmarksFrom(file);
    if (!lms) return toast('No full body found. Stand further back in good light.');
    const px = toPx(lms, w, h), view = viewOf(px);
    // Trust the slot they tapped (QK's phone, 2026-12-02: the shoulder-width guess took a side photo as the front and
    // refused the real front one). A mismatch is only mentioned, never a refusal.
    if (view !== want) toast(want === 'front' ? 'Saved as the front photo. If it was side-on, take it again facing the camera.' : 'Saved as the side photo. If it was facing the camera, take it again side-on.');
    const problem = stanceProblem(px, want); if (problem) return toast(problem);
    fullScan[want] = analyse(px, want, mask, w, h);
    slot.firstChild.textContent = (want === 'front' ? '1 · Front ✓' : '2 · Side ✓');
    renderFullScan();
  } catch (e) { if (noWebGL(e)) return toast(NO_WEBGL); console.error(e); toast('That file couldn\'t be read. Try a JPG photo.'); }
}
function renderFullScan() {
  const box = $('#fullScreen'), f = fullScan.front, sd = fullScan.side;
  box.hidden = !(f || sd);
  const issues = [...(f?.findings || []), ...(sd?.findings || [])].filter(x => !x.good);
  box.innerHTML = `${!f || !sd ? `<p class="muted small" style="margin:0">${f ? 'Now add the side photo.' : 'Now add the front photo.'}</p>` : ''}
    <div class="kv">${[...(f?.metrics || []), ...(sd?.metrics || [])].map(([k, v, bad]) => `<span>${esc(k)}</span><span class="${bad ? 'hot' : 'ok'}">${esc(v)}</span>`).join('')}</div>
    ${issues.length ? findingsHTML(issues.map(x => ({ ...x, ok: false }))) : f && sd ? findingsHTML([{ ok: true, title: 'Balanced posture from both views', why: 'No alignment issues beyond normal ranges.', fix: [] }]) : ''}`;
  if (f && sd) { S.scans.push({ at: Date.now(), view: 'both', findings: issues.map(x => x.title) }); S.posture = { at: Date.now(), views: { front: f.findings.filter(x => !x.good), side: sd.findings.filter(x => !x.good) }, findings: issues.map(x => x.title), routine: postureRoutine(issues), physio: needsPhysio(issues), physioTitle: issues.find(x => x.physio)?.title || null, done: S.posture?.done || [] }; S.profile.postureNext = false; persist(); say(issues.length ? `Full screen done. ${issues.length} thing${issues.length > 1 ? 's' : ''} to work on, starting with ${issues[0].title}.` : 'Full screen done. Your posture looks balanced from the front and the side.', { id: 'fullscan_' + Date.now(), priority: 'high' }); }
}
$('#scanFront').onchange = e => { guidedScan(e.target.files[0], 'front'); e.target.value = ''; };
$('#scanSide').onchange = e => { guidedScan(e.target.files[0], 'side'); e.target.value = ''; };

/* ---------- Diagnostics ---------- */
function renderDiag() {
  const errs = ErrorLog.read(), last = recorder2.toJSON();
  $('#diagTable').innerHTML = `<span data-appver>App version</span><span data-appver>${APP_VERSION}</span><span>Build</span><span data-build>${esc(buildId())}</span><span>Live tracking model</span><span>${liveModelName()}</span>
    <span>Last session</span><span>${last.frames.length ? `${last.meta.kind} · ${last.frames.length} frames · ${Math.round(measuredFps(last.frames.map(f => f.t))) || '–'} fps` : 'none yet'}</span>
    ${last.meta?.result?.quality ? `<span>Last recording quality</span><span>${last.meta.result.quality.score}/100</span>` : ''}
    <span>Errors logged</span><span class="${errs.length ? 'hot' : 'ok'}">${errs.length}</span>
    <span>3D body tracking</span><span>${arSup == null ? '…' : !arSup.supported ? 'not on this phone' : S.prefs?.standardTracking ? 'off (standard tracking)' : 'on for standing lifts, jumps and athlete tests'}</span>
    ${S.profile.legs ? `<span>Leg length (LiDAR)</span><span>thigh about ${Math.round(S.profile.legs.thigh * 100)} cm, shank about ${Math.round(S.profile.legs.shank * 100)} cm</span>` : ''}`;
  $('#legsAgain').hidden = !S.profile.legs;
  if (arSup == null) AR.arSupport().then(r => { arSup = r; if ($('#diagCard').open) renderDiag(); });
}
let arSup = null;
try { $('#trackCompare').checked = AR.compareOn(); } catch {}
$('#trackCompare').onchange = e => { try { localStorage.setItem('qk_trackcompare', e.target.checked ? '1' : '0'); } catch {} };
$('#exportCompare').onclick = () => { let all = []; try { all = JSON.parse(localStorage.getItem(AR.COMPARE_KEY) || '[]'); } catch {} if (!all.length) return toast('No comparison saved yet. Turn it on, then do a set.'); downloadJSON(`shred-tracker-compare-${Date.now()}.json`, all); };
$('#legsAgain').onclick = () => { delete S.profile.legs; persist(); renderDiag(); toast('Leg length cleared. It is measured again next time 3D tracking runs.'); };
$('#diagCard').addEventListener('toggle', () => { if ($('#diagCard').open) renderDiag(); });
try { $('#precisionSel').value = localStorage.getItem('qk_precision') || ''; } catch {}
$('#precisionSel').onchange = e => { try { e.target.value ? localStorage.setItem('qk_precision', e.target.value) : localStorage.removeItem('qk_precision'); } catch {} renderDiag(); toast('Tracking precision saved'); };
$('#exportSession').onclick = () => { if (!recorder2.meta.kind) return toast('No session recorded yet.'); downloadJSON(`shred-session-${Date.now()}.json`, recorder2.toJSON()); };
// Apple Health data stays out of the backup file (App Review 5.1.3: no HealthKit data in iCloud, and a saved file may
// end up there). Health is the source of truth, so after a restore the app reads it again. Which types were asked for
// is kept, so a restore doesn't ask again.
// 22 Dec 2026 (privacy build-out): the sign-in tokens are left out too. The file is meant to be kept and may be passed on;
// with the tokens in it, anyone holding the file could act as the account. After a restore the person signs in again.
const backupData = () => ({ ...S, cloud: S.cloud ? { ...S.cloud, session: undefined } : S.cloud, health: S.health ? { asked: S.health.asked || {}, granted: S.health.granted ?? null } : undefined, outside: undefined, wear: undefined /* WHOOP, Oura, Garmin sign-in tokens never go into a file (23 Dec 2026) */, burns: (S.burns || []).filter(b => b.how !== 'watch'), otherRecords: owner.exportOutside(localStorage) }); // otherRecords: personal records kept outside S (js/owner.js, 22 Dec 2026)
// 23 Dec 2026 (build 2, backend): the file can be locked with a password, and a restore asks before it replaces anything.
// The screen code loads on first use (js/backup-ui.js); the format and the checks are js/backup-file.js.
const backupCtx = { $, state: () => S, backupData, store, owner, toast, get build() { return buildId(); }, lock: () => { wiping = true; owner.bump(); } };
const backupUi = () => import('./backup-ui.js');
$('#backupBtn').onclick = async () => { try { await (await backupUi()).save(backupCtx); } catch { downloadJSON(`shred-backup-${localDay()}.json`, backupData()); } };
$('#backupCard').addEventListener('toggle', async () => { try { (await backupUi()).init(backupCtx); } catch {} });
$('#bkLock').onchange = async () => { try { (await backupUi()).init(backupCtx); } catch {} }; // init replaces this handler with its own
// Privacy policy (Settings, the coach card and sign-up): privacy.html in an overlay, so nothing typed is lost.
document.addEventListener('click', e => {
  const a = e.target.closest?.('a[data-privacy]'); if (!a) return;
  e.preventDefault();
  const f = $('#privacyFrame'); if (!f.getAttribute('src')) f.src = 'privacy.html#in-app';
  $('#privacySheet').hidden = false; $('#privacyClose').focus();
});
$('#privacyClose').onclick = () => { $('#privacySheet').hidden = true; };
// 20 Dec 2026 (pre-launch simplicity pass, real Tab presses in tests/simplicity-ui.cjs K): while sign-up is open, the app
// behind it (header with Talk to Muhammad, the screens, the tab bar) is inert, so keyboard and screen-reader focus stay in the
// sign-up instead of wandering into buttons that sit under the overlay. The sheets sign-up opens (privacy, sign-in) live
// outside .app and stay usable. Watching the hidden attribute covers every place that opens or closes #welcome.
{
  const behind = () => [document.querySelector('body > .app'), $('#chatFab'), document.querySelector('body > .tabs')].filter(Boolean);
  const sync = () => { const on = !$('#welcome').hidden; for (const el of behind()) el.inert = on; };
  new MutationObserver(sync).observe($('#welcome'), { attributes: true, attributeFilter: ['hidden'] }); sync();
}
// Delete all my data (A-to-Z #8): everything this app keeps on the phone, after typing DELETE. localStorage belongs to
// this app's origin only; IndexedDB holds photos, skin checks, hair photos, voice cues and the cycle's encrypted store.
// 22 Dec 2026: 'shred_rehab_imaging' (scan and X-ray pictures kept for rehab) was missing: on a browser without
// indexedDB.databases() those pictures survived the delete. tests/owner-inventory.test.mjs now checks the list both ways.
const APP_DBS = ['shred_photos', 'shred_skin', 'shred_hair', 'shred_scalp', 'shred_rehab_imaging', 'shred-studio', 'shred_cycle_keys', 'shred_genes', 'shred_voice_notes'];
$('#wipeConfirm').oninput = e => { $('#wipeBtn').disabled = e.target.value.trim().toUpperCase() !== 'DELETE'; };
$('#wipeBtn').onclick = async () => {
  if ($('#wipeConfirm').value.trim().toUpperCase() !== 'DELETE') return;
  wiping = true; owner.bump(); // first: no save and no reminder sync may run from here on, and running work is obsolete
  await Promise.race([pushGone(), new Promise(r => setTimeout(r, 3000))]); // the phone's push address ends with its data (20 Dec 2026)
  $('#wipeBtn').disabled = true; $('#wipeBtn').textContent = 'Deleting…';
  let names = APP_DBS;
  try { const all = await indexedDB.databases?.(); if (all?.length) names = [...new Set([...APP_DBS, ...all.map(d => d.name).filter(Boolean)])]; } catch {}
  await Promise.all(names.map(n => new Promise(res => { try { const r = indexedDB.deleteDatabase(n); r.onsuccess = r.onerror = r.onblocked = () => res(); } catch { res(); } })));
  try { localStorage.clear(); sessionStorage.clear(); } catch {}
  try { await Promise.all((await caches.keys()).map(k => caches.delete(k))); } catch {} // shared meal images too
  try { // last, so nothing scheduled during the deletes survives
    const LN = nativeLN(); if (LN) { const p = await LN.getPending().catch(() => null); if (p?.notifications?.length) await LN.cancel({ notifications: p.notifications.map(n => ({ id: n.id })) }); }
  } catch {}
  location.replace(location.pathname);
};
// After the first finished workout: the history is only on this phone, so offer a backup file once (A-to-Z #8).
function offerBackup() {
  const el = $('#backupNudge'); if (!el) return;
  const show = !S.prog?.backupOffered && !!(S.profile?.name || S.profile?.signedUp) && S.sessions.some(x => !x.demo);
  el.hidden = !show; if (!show) { el.innerHTML = ''; return; }
  el.innerHTML = `<span class="eyebrow">Keep a copy</span><b>Your history is only on this phone</b>
    <span class="muted small">If the phone is lost or replaced, your history may be gone. Saving a backup file takes a moment. Keep it somewhere private: anyone with the file can read it.</span>
    <div class="btn-row"><button class="ghost" type="button" id="boLater">Not now</button><button class="cta" type="button" id="boSave">Save backup file</button></div>`;
  const done = () => { (S.prog ||= {}).backupOffered = Date.now(); persist(); offerBackup(); };
  $('#boSave').onclick = () => { $('#backupBtn').click(); done(); };
  $('#boLater').onclick = done;
}
$('#restoreFile').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  // 23 Dec 2026: opened and checked first, then the member confirms (js/backup-ui.js restore). Until the reload nothing
  // may write the old in-memory data back over the backup (19 Dec 2026, fu-pin): backupCtx.lock is the wipe's lock.
  try { await (await backupUi()).restore(f, backupCtx); } catch { toast('That file isn\'t a Shred backup.'); }
};
$('#sendWeek').onclick = async () => {
  const faultName = id => { for (const k of Object.keys(LIB)) { const r = exFor(k) && allRules(exFor(k)).find(x => x.id === id); if (r) return r.cue; } return id; };
  const rk = S.rehab?.active?.checkins?.slice(-1)[0];
  const light = rk ? painLight({ ...rk, usualMorning: S.rehab.active.usualMorning }, COND[S.rehab.active.cond]?.painLimit).light : null;
  const text = weekSummary(S, { faultName, light, isHold: isHoldId }) + progressionLines();
  try { if (navigator.share) { await navigator.share({ text }); return; } } catch (err) { if (err?.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(text); toast('Copied. Paste it into WhatsApp or a message to QK.'); }
  catch { $('#weekText').textContent = text; $('#weekText').hidden = false; toast('Select the text below and copy it.'); }
};
// 23 Dec 2026 (build 2, backend): a report the member reads first and chooses to send (js/error-report.js). Sending to
// a server is off until QK sets the address; Share and Copy work today.
$('#sendErrors').onclick = async () => { try { (await import('./error-report.js')).open({ $, entries: () => ErrorLog.read(), build: buildId(), app: APP_VERSION, switches: () => launchState(), toast }); } catch { toast('The report could not be made.'); } };
$('#exportErrors').onclick = () => downloadJSON(`shred-errors-${Date.now()}.json`, { app: APP_VERSION, build: buildId(), switches: launchState(), ua: navigator.userAgent, errors: ErrorLog.read() });

/* ---------- Rehab ---------- */
// Step-by-step rehab exercise programmes, two ways in:
//   - a camera movement check for people who don't know what's wrong: it measures how the joint moves,
//     compares sides and builds goals from that. It never names a condition.
//   - a named programme for people a physio or doctor has already diagnosed.
// A physio can unlock clinician mode on this phone (their own PIN) to confirm a diagnosis and set phases,
// doses and approval. Otherwise no clinician is involved, and the wording says so: no "clinic", "care plan"
// or "treatment" (compliance review, 2026-11-27).
S.rehab ||= { active: null, history: [] };
let rehabArea = 'Knee';
const plan = () => S.rehab.active;
const condOf = p => COND[p.cond];
const limitOf = p => p.painLimit ?? condOf(p).painLimit;
const openSheet = html => { homePlan(); $('#rsheetBody').innerHTML = html; $('#rsheet').hidden = false; };
const closeSheet = () => { $('#rsheet').hidden = true; homePlan(); };
$('#rsheetBack').onclick = closeSheet;
// Escape closes the top open sheet, whichever it is (it only closed this one): each sheet closes on a tap of its backdrop.
document.addEventListener('keydown', e => { if (e.key !== 'Escape') return; if (!$('#rsheet').hidden) return closeSheet(); const w = [...document.querySelectorAll('#foodSheet, #calmSheet, #chatSheet')].filter(x => !x.hidden).pop(); w?.click(); });
$('#rsheet').onclick = e => { if (e.target.id === 'rsheet') closeSheet(); };
const note = (p, text) => { (p.notes ||= []).push({ at: Date.now(), text }); };
const fmtDate = at => new Date(at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
const LEVEL_NAME = { high: 'Gentle start', moderate: 'Standard start', low: 'Standard start' };
const REASSESS_MS = 7 * 864e5;
const nextReassess = p => (p.lastReassessAt || p.startedAt) + REASSESS_MS;
const sideWord = s => (s === 'L' ? 'left' : s === 'R' ? 'right' : '');
// A choice row: buttons with data-v, one pre-selected. Read back with choiceOf().
const choice = (id, label, opts, on) => `<div class="field"><span>${label}</span><div class="mode-switch ${opts.length === 3 ? 'three' : ''}" role="group" aria-label="${esc(label)}" id="${id}">${opts.map(([v, t]) => `<button type="button" data-v="${v}" class="${v === on ? 'on' : ''}" aria-pressed="${v === on}">${t}</button>`).join('')}</div></div>`;
const bindChoices = root => root.querySelectorAll('.mode-switch[id]').forEach(g => g.addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (!b) return; g.querySelectorAll('[data-v]').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); }));
const choiceOf = id => $(`#${id} .on`)?.dataset.v;
function slider(id, label, v = 0) { return `<label class="field slider">${label} <span class="val" id="${id}v">${v}</span><input type="range" min="0" max="10" value="${v}" id="${id}"></label>`; }
function bindSliders(ids) { ids.forEach(id => $('#' + id).oninput = e => $('#' + id + 'v').textContent = e.target.value); }
// One tap fills an activity instead of typing it.
const ACT_HINTS = {
  Knee: ['Stairs', 'Squatting', 'Running', 'Kneeling', 'Walking'], Shoulder: ['Reaching overhead', 'Getting dressed', 'Lying on that side', 'Lifting', 'Throwing'],
  'Lower back': ['Bending', 'Sitting for long', 'Lifting', 'Getting out of bed', 'Walking'], Neck: ['Looking over my shoulder', 'Desk work', 'Sleeping', 'Driving'],
  Elbow: ['Gripping', 'Carrying a bag', 'Typing', 'Racket sport'], Hip: ['Stairs', 'Walking', 'Lying on that side', 'Getting out of a car', 'Running'],
  Thigh: ['Sprinting', 'Bending to the floor', 'Kicking', 'Running'], 'Ankle & foot': ['First steps in the morning', 'Walking', 'Running', 'Stairs', 'Jumping'],
  Shin: ['Running', 'Walking far', 'Jumping'],
};

function renderRehab() {
  const p = plan(), ik = S.rehab.intake;
  $('#rehabStart').hidden = !!p; $('#rehabActive').hidden = !p;
  // 22 Dec 2026 (five-star, rehab): a programme this version does not know used to throw here and leave a blank screen.
  if (p && !COND[p.cond]) { $('#rehabTitle').textContent = 'Rehab'; $('#rehabActive').innerHTML = REHABNOW.unknownHtml(); return; }
  $('#rehabTitle').textContent = p ? condOf(p).name : 'Start a rehab programme';
  if (p) return renderRehabDashboard();
  syncRehabReminders(); // no programme: cancels any scheduled rehab reminders
  if (!S.rehab?.active && $('#rehabTitle')) $('#rehabTitle').textContent = S.profile?.injuryArea ? `Rehab for your ${S.profile.injuryArea.toLowerCase()}` : 'Start a rehab programme';
  $('#areaChips').innerHTML = AREAS.map(a => `<button type="button" class="mchip ${a === rehabArea ? 'on' : ''}" data-area="${a}">${a}</button>`).join('');
  { const on = $('#areaChips .on'), row = $('#areaChips'); if (on && row) row.scrollLeft = on.offsetLeft - (row.clientWidth - on.offsetWidth) / 2; } // her area in view (flow review #8)
  const q = screenQueue(rehabArea), secs = q.reduce((s, x) => s + ROM_TESTS[x.test].secs, 0);
  const named = CONDITIONS.filter(c => (c.area === rehabArea || c.alsoAreas?.includes(rehabArea)) && !c.general);
  const ended = endedCopies(S.rehab)[0]; // 20 Dec 2026 (QK decision F): an ended programme's shared copy can still be removed here
  $('#condList').innerHTML = `${warningCardHtml()}${ended ? `<div class="alert" id="endedShare"><span class="small">Your ended ${esc(condOf(ended).name)} programme: sharing stopped. Your coach or physio still has the copy they received.</span><button class="ghost" type="button" id="endedRemove">Delete their copy</button></div>` : ''}
    ${ik ? `<button type="button" class="card rehab-today" data-resume><span class="eyebrow" style="color:var(--z1)">In progress</span><b>Continue your movement check</b><span class="muted small">${ik.idx} of ${ik.queue.length} done.</span></button>` : ''}
    ${q.length ? `<button type="button" class="cond screen-card" data-screen="${esc(rehabArea)}"><span class="eyebrow" style="color:var(--z1)">Not sure what it is?</span><b>Camera movement check</b>
        <span>${q.length} short movements, about ${secs} seconds of recording. The app measures how it moves, compares left and right, and builds your programme around what it finds. It doesn't diagnose.</span>
        <span class="tags"><span class="pill cam">${q.length} camera tests</span><span class="pill">No typing needed</span></span></button>`
      : '<p class="muted small" style="margin:0">There\'s no camera movement check for this area yet. Choose your diagnosis below, or see a physio first.</p>'}
    ${named.length ? `<span class="eyebrow">Already diagnosed by a physio or doctor?</span>` : ''}
    ${named.map(c => `<button type="button" class="cond" data-cond="${c.id}"><b>${esc(c.name)}</b><span>${esc(String(c.about || '').split(/(?<=\.)\s/)[0])}</span>
      <span class="tags"><span class="pill">${c.phases.length} phases</span>${c.tests.length ? `<span class="pill cam">${c.tests.length} camera test${c.tests.length > 1 ? 's' : ''}</span>` : ''}${c.postOp ? '<span class="pill voice">After surgery: follow your physio</span>' : ''}</span></button>`).join('')}
    ${rehabArea === 'General' ? '<div id="walkStart"></div>' : ''}`;
  if (rehabArea === 'General') progMod().then(m => m.fillWalking($('#walkStart')));
  REHABNOW.mountPast($('#condList'), { S, open: openReport }); // 22 Dec 2026: an ended programme's record can still be opened, printed and exported
  try { $('#condList')?.insertAdjacentHTML('beforeend', RRUI.progressLinkHtml(S)); } catch (e) { console.warn('rehab report link', e); } // 25 Dec 2026: the weekly report stays reachable after a programme ends
}
document.addEventListener('click', e => { if (e.target?.id !== 'endedRemove') return; const ended = endedCopies(S.rehab)[0]; if (ended && removeEndedCopy(S.rehab, ended, { owner: S.ownerUid || cloud?.uid || null })) { persist(); renderRehab(); toast('Their copy will be deleted at the next sync'); if (cloud?.signedIn) syncNow(); } });
$('#areaChips').onclick = e => { const b = e.target.closest('[data-area]'); if (b) { rehabArea = b.dataset.area; renderRehab(); } };
$('#condList').onclick = e => {
  if (e.target.closest('[data-resume]')) return openScreenRunner();
  const s = e.target.closest('[data-screen]');
  if (s) { S.rehab.intake = null; return startCond(COND[screenConditionFor(s.dataset.screen)], { screen: true, area: s.dataset.screen }); }
  const b = e.target.closest('[data-cond]'); if (b) startCond(COND[b.dataset.cond], { area: COND[b.dataset.cond].area });
};

// Questions once (QK, 2026-12-10 #6): start answers are kept per condition (js/rehab-flow.js). A later visit goes
// straight to the tests and the plan, with "Update my answers"; they are asked again when over 6 weeks old or after a flare.
function answersKey(c, opts) { return opts.screen ? `screen:${opts.area}` : c.id; }
// 25 Dec 2026 (Digital Twin brief, requirement 11): no exercise, test, class or new plan starts under a rehab stop, an
// open emergency or urgent warning sign, or an urgent finding (js/rehab-stop.js exerciseBlock). It says why. Asked at the
// moment of the start, so a link, a voice command, a resumed check or a button drawn earlier get the same answer.
// Logging, check-ins, Stop, the report and Clinician mode never ask this. If the check itself fails, nothing starts.
// 25 Dec 2026 (Injury & Recovery brief 05 B6, QA-020, QA-021): the scan decision every screen and every start uses. While
// the scan rules are unsigned, or a report went out of date with its hold never lifted, nothing is released by time or by
// a phase: only a clinician marking the report read lifts it (js/ir-safety.js scanDecision). It only ever holds more.
const scanNow = p => (p && scanRulesOn() ? IRS.scanDecision(S.rehab.imaging || [], { decide: scanDecide, signed: scanSigned(), now: Date.now(), phase: p.phase }) : null);
// 25 Dec 2026 (brief 05 B1, QA-051): may THIS exercise start now? Asked when its set-up screen opens and again when the
// set starts, so the Train list, search, a reminder, a link, a voice command, a button drawn earlier and a plan kept
// offline all get today's answer. A rehab stop blocks the programme's own exercises here; an exercise the surgeon's
// orders, the scan hold or the phase has taken out is blocked by name. With no programme running it changes nothing.
function rehabExerciseGuard(k) {
  let b = null;
  try {
    const p = S.rehab?.active, c = p && COND[p.cond];
    if (!p) return false;
    if (!c) b = RSTOP.exerciseBlock(S, { scan: null, gate: null });
    else {
      const scan = scanNow(p), cur = scanFilter(phaseExercises(c, p.phase, { ...p, noImpact: noImpactNow() }, { flare: flareOn(S, p) }), scan);
      const prog = IRS.programmeIds(c, p.phase, cur);
      b = IRS.startBlock({ id: k, programme: prog, plan: p, scanBlock: scan?.block || null, stop: prog.all.includes(k) ? RSTOP.exerciseBlock(S, { scan, gate: gateNow() }) : null });
    }
  } catch (e) { console.warn('rehab exercise guard', e); b = { text: 'The safety check could not run, so nothing was started. Please try again.' }; }
  if (!b) return false;
  toast(b.text); return true;
}
function rehabStopGuard() {
  let b = null;
  try { const p = S.rehab?.active; b = RSTOP.exerciseBlock(S, { scan: scanNow(p), gate: gateNow() }); }
  catch (e) { console.warn('rehab stop', e); b = { text: 'The safety check could not run, so nothing was started. Please try again.' }; }
  if (!b) {
    // 25 Dec 2026 (Digital Twin brief, section 04): today's one decision is asked again at the tap, so an urgent finding
    // from any other department (or a safety check that did not arrive) stops a rehab start as well.
    const may = DEC.mayDo('start-rehab');
    if (!may?.ok && (typeof may?.reason !== 'string' || ['unknown', 'unchecked', 'doctor', 'safety-stop', 'medical', 'warning'].includes(may.reason))) { /* 'unknown': 26 Dec 2026, audit T20 */ toast(may?.text || 'Exercise is off for now. Open Home to see why.'); return true; }
    return false;
  }
  toast(b.text); return true;
}
// While a warning sign is open the start flow shows the advice and how it is cleared, and builds nothing.
function showStartHeld() {
  const h = startHeld(S, fmtDate); if (!h) return false;
  const a = flagAdvice(h.level);
  openSheet(`<div class="alert ${h.level}" id="startHeld"><b id="rsheetTitle">${esc(h.title)}</b><span>${esc(a.title)}. ${esc(a.text)}</span>
    ${h.level === 'emergency' && a.number ? `<span class="emergency-num">${a.number}</span><span class="small">${esc(a.numberNote || '')}</span>` : ''}
    <span class="small">${esc(h.text)}</span></div><button class="ghost full" type="button" id="stopOk">OK</button>`);
  $('#stopOk').onclick = closeSheet;
  return true;
}
function startCond(c, opts = {}) {
  if (showStartHeld()) return;
  const key = answersKey(c, opts), rec = savedAnswers(S.rehab, key), chk = answersCheck(rec, { lastPlan: lastPlanFor(S.rehab, c.id) });
  if (chk.ask || !rec?.a || !rec?.info || !COND[rec.cond2]) return openSafety(c, { ...opts, reask: chk.text });
  const info = { ...rec.info, key, origCond: c.id, saved: rec.at };
  const go = () => { if (opts.screen) { S.rehab.intake = { cond: rec.cond2, info, a: rec.a, queue: screenQueue(opts.area), idx: 0, results: [], startedAt: Date.now() }; persist(); return openScreenRunner(); } showPlan(COND[rec.cond2], info, rec.a); };
  // Saved answers never skip the safety check on their own: one question first, every visit (13 Dec 2026 review,
  // movement.md). Anything new or worse → the full safety questions again.
  openSheet(`<div><span class="eyebrow">Quick safety check</span><h2 class="display h2" id="rsheetTitle" style="margin-top:6px;font-size:1.3rem">Anything new since ${esc(fmtDate(rec.at))}?</h2>
    <p class="small" style="margin:6px 0 0">New numbness or tingling, weakness, fever, pain at night or at rest, swelling, or not being able to put weight on it?</p></div>
    <div class="btn-row"><button type="button" class="cta" id="rkNothing">No, nothing new</button><button type="button" class="ghost" id="rkNew">Yes, something new or worse</button></div>`);
  $('#rkNothing').onclick = go;
  $('#rkNew').onclick = () => openSafety(c, { ...opts, reask: 'You said something is new or worse, so please answer the safety questions again.' });
}
// Range tests that can be done now (a test a surgeon's timeline holds back stays cautious). One-sided tests: the sore
// side when known, else both sides so they can be compared.
function rangeQueue(c, side, stub) {
  return rangeTests(c).filter(t => ROM_TESTS[t] && !ROM_TESTS[t].sensorOnly && testGate(c, t, stub).ok).flatMap(t => {
    const d = ROM_TESTS[t];
    return d.midline || d.bothSides ? [{ test: t, side: null }] : side ? [{ test: t, side }] : [{ test: t, side: 'L' }, { test: t, side: 'R' }];
  });
}
// 19 Dec 2026 (journey brief check 10): on the running programme an open warning offers its two resolution routes
// (js/rehab-flow.js resolveFlag); a resolved one says when and how. Saying "I understand" never resolves it.
function flagBannerHtml(ack, { onPlan = false } = {}) {
  const b = flagBanner(ack, fmtDate); if (!b) return '';
  const open = onPlan && flagOpen(ack), done = ack.resolved ? `Checked on ${fmtDate(ack.resolved.at)}${ack.resolved.by ? ` by ${ack.resolved.by} in clinician mode (the app can't verify who entered the name)` : ''}.` : '';
  return `<div class="alert assess" id="flagBanner"><b>${esc(b.title)}</b><span class="small">${esc(b.text)}</span>${done ? `<span class="small">${esc(done)}</span>` : ''}${open ? `<span class="small">${esc(warnHoldLine())}</span>${selfClearOn({ review: OP.previewOn() }) ? '<button class="ghost" type="button" id="flagRecheck">Answer the safety questions again</button>' : ''}` : ''}</div>`;
}
// 20 Dec 2026 (QK decision G): until a clinician approves a self-clearance protocol (js/rehab-flow.js SELF_CLEAR), only a
// physio or doctor can mark an urgent warning checked; answering the questions again on a later day does not clear it.
// 21 Dec 2026: with the self-clear protocol on for review (SELF_CLEAR.approved), the line also says the second route.
// 23 Dec 2026 (Codex regression brief, Phase 2): the second route is named, and its button offered, only where a
// re-answer can really clear: a signed protocol, or the owner preview while it is on for review (js/rehab-flow.js selfClearOn).
const warnHoldLine = () => (selfClearOn({ review: OP.previewOn() })
  ? 'Training and step challenges stay off until a physio or doctor has checked this and marked it in Clinician mode on this phone, or, on a later day, you answer the safety questions again with no warning sign.'
  : 'Training and step challenges stay off until a physio or doctor has checked this and marked it in Clinician mode on this phone.');
// The person's own open warning (answered with "OK", or from a programme since ended): the same advice, the emergency
// number when it is an emergency, and how it is cleared. Shown on the rehab screen whether or not a programme runs.
function warningCardHtml() {
  const w = S.rehab?.warning; if (!flagOpen(w) || flagOpen(plan()?.flagAck)) return ''; // the programme's own banner already holds it
  const a = flagAdvice(w.level);
  return `<div class="alert ${w.level === 'emergency' ? 'emergency' : 'urgent'}" id="warnCard"><b>${esc(w.level === 'emergency' ? 'You reported an urgent warning sign' : 'You reported a warning sign')}</b>
    <span class="small">On ${esc(fmtDate(w.at))} you said yes to: ${esc((w.hits || []).join(' '))}</span><span class="small">${esc(a.title)}. ${esc(a.text)}</span>
    ${w.level === 'emergency' && a.number ? `<span class="emergency-num">${a.number}</span><span class="small">${esc(a.numberNote || '')}</span>` : ''}
    <span class="small">${esc(warnHoldLine())}</span></div>`;
}

// 1. Safety screen: every question must be answered.
function openSafety(c, opts = {}) {
  const qs = safetyQuestions(c), total = opts.screen || rangeTests(c).length ? 4 : 3;
  const about = String(c.about || ''), first = about.split(/(?<=\.)\s/)[0], rest = about.slice(first.length).trim();
  // 25 Dec 2026 (brief 05 B4, QA-037): the real age band. Before, an unknown age with "under 18: yes" was passed on as
  // the number 17, so a 12-year-old could get the 13-to-17 path. Now the band is asked (under 13 / 13 to 17 / 18 or over)
  // and under 13 stays out. The clinician's check and the guardian's agreement are two separate answers.
  const knownBand = IRS.ageBandOf(S.profile);
  const ynRow = (i, q) => `<div class="flag-q" data-i="${i}"><span>${esc(q)}</span><span class="yn"><button type="button" class="yes" data-v="1">Yes</button><button type="button" class="no" data-v="0">No</button></span></div>`;
  const minorRows = ynRow('u18dr', IRS.MINOR_CLINICIAN_Q) + ynRow('u18ok', IRS.MINOR_GUARDIAN_Q);
  const structural = ['acl', 'pcl', 'meniscus'].includes(c.id);
  openSheet(`<div><span class="eyebrow">Step 1 of ${total} · safety check</span><h2 class="display h2" id="rsheetTitle" style="margin-top:6px;font-size:1.3rem">${esc(opts.screen ? `${opts.area} pain` : c.name)}</h2>
    ${opts.reask ? `<p class="small" style="margin:6px 0 0"><b>${esc(opts.reask)}</b></p>` : ''}
    ${!opts.screen && about ? `<p class="small" style="margin:6px 0 0">${esc(first)}</p>${rest ? `<details class="fold"><summary class="small">More about this</summary><p class="small" style="margin:6px 0 0">${esc(rest)}</p></details>` : ''}` : ''}
    <p class="muted small" style="margin:6px 0 0">These questions check for some warning signs that need a doctor, not exercise. They can't rule everything out.</p></div>
    <div id="flagList">${qs.map((f, i) => `<div class="flag-q" data-i="${i}"><span>${esc(f.q)}</span><span class="yn"><button type="button" class="yes" data-v="1">Yes</button><button type="button" class="no" data-v="0">No</button></span></div>`).join('')}
    ${opts.screen ? '' : `<div class="flag-q" data-i="dx"><span>Has a physio or doctor diagnosed this problem?</span><span class="yn"><button type="button" class="yes" data-v="1">Yes</button><button type="button" class="no" data-v="0">No</button></span></div>`}
    ${knownBand == null ? `<div class="flag-q" data-i="ageBand" id="ageBandRow" style="grid-template-columns:1fr"><span>${esc(IRS.AGE_BAND_Q)}</span><span class="yn" role="group" aria-label="${esc(IRS.AGE_BAND_Q)}">${IRS.AGE_BANDS.map(([v, t]) => `<button type="button" data-band="${v}" aria-pressed="false">${esc(t)}</button>`).join('')}</span></div>` : ''}
    ${knownBand === '13-17' ? minorRows : ''}
    ${c.postOp && !opts.screen ? `<div class="flag-q" data-i="op"><span>Have you had surgery for this?</span><span class="yn"><button type="button" class="yes" data-v="1">Yes</button><button type="button" class="no" data-v="0">No</button></span></div>` : ''}</div>
    <button class="cta" type="button" id="safetyGo">Continue</button><p class="note" id="safetyMsg"></p>`);
  const ans = {};
  let band = knownBand;
  // 25 Dec 2026 (brief 05 B2, QA-001): an emergency sign is acted on the moment it is answered, with the rest of the form
  // blank (age, diagnosis and sign-in included). It is kept on the record exactly as the full check keeps it.
  const routeAtOnce = r => { if (recordWarning(S.rehab, r.level, r.hits, { where: opts.recheck ? 'recheck' : 'start' })) { syncJointUrgent(S, Date.now()); persist(); try { renderRehab(); renderToday(); } catch {} } return showStop(r.level, r.hits); };
  $('#flagList').onclick = e => {
    const bb = e.target.closest('[data-band]');
    if (bb) { band = bb.dataset.band; bb.parentElement.querySelectorAll('[data-band]').forEach(x => { x.classList.toggle('on', x === bb); x.classList.toggle('no', x === bb); x.setAttribute('aria-pressed', x === bb); });
      const have = $('#flagList [data-i=u18ok]');
      if (band === '13-17' && !have) $('#ageBandRow').insertAdjacentHTML('afterend', minorRows);
      if (band !== '13-17' && have) { $('#flagList [data-i=u18dr]')?.remove(); have.remove(); delete ans.u18ok; delete ans.u18dr; }
      return; }
    const b = e.target.closest('[data-v]'); if (!b) return;
    const row = b.closest('.flag-q'); ans[row.dataset.i] = b.dataset.v === '1';
    row.querySelectorAll('[data-v]').forEach(x => x.classList.toggle('on', x === b));
    const now = /^\d+$/.test(row.dataset.i) ? IRS.routeNow(qs, ans, { diagnosed: ans.dx === true, levels: ['emergency'] }) : null;
    if (now) routeAtOnce(now);
  };
  $('#safetyGo').onclick = () => {
    // An emergency or urgent sign already answered "yes" is acted on first, even with other rows still blank: a blank is
    // never read as "no". (Whether a diagnosis covers a sign is only trusted once that question is answered yes.)
    const early = IRS.routeNow(qs, ans, { diagnosed: ans.dx === true });
    if (early) return routeAtOnce(early);
    const minor = band === '13-17';
    const need = [...qs.map((_, i) => String(i)), ...(opts.screen ? [] : ['dx']), ...(c.postOp && !opts.screen ? ['op'] : []), ...(minor ? ['u18dr', 'u18ok'] : [])];
    if (need.some(k => ans[k] === undefined) || band == null) { $('#safetyMsg').textContent = band == null && !need.some(k => ans[k] === undefined) ? 'Please choose your age group.' : 'Please answer every question.'; return; }
    const { level, hits: hit } = safetyResult(qs, ans, { diagnosed: !!ans.dx }); // rehab.js: trauma flags count even after a self-reported diagnosis
    const go = ack => {
      if (showStartHeld()) return; // 25 Dec 2026 (requirement 11): clean answers today do not clear a warning still open
      const gate = IRS.ageBandGate(band, { clinician: ans.u18dr, guardian: ans.u18ok, condId: c.id, approvedOnly: launchFlag('irMinorApprovedPaths') });
      if (knownBand == null && band) { S.rehab.ageBand = band; if (!S.profile.ageBand) S.profile.ageBand = band === '18+' ? '18+' : 'under18'; persist(); } // what the person said, kept; never a number
      if (!gate.ok) return showStop(gate.level, [{ q: gate.why }]);
      if (gate.minor) opts.minorNote = gate.note;
      if (!opts.screen && !ans.dx && structural) return showStop('assess', [{ q: 'This injury needs a confirmed diagnosis (often a scan) before rehab, because the right programme depends on what\'s damaged.' }]);
      const c2 = COND[pathwayFor(c.id, { postOp: c.postOp && !opts.screen ? !!ans.op : undefined })] || c; // no surgery → the non-operative pathway, where there is one
      openAssessment(c2, { diagnosed: !!ans.dx, postOp: !!ans.op, screen: !!opts.screen, area: opts.area || c2.area, minorNote: opts.minorNote || null, flagAck: ack, key: answersKey(c, opts), origCond: c.id });
    };
    // A warning sign used to end the flow here (QK, 2026-12-10 #3): now the advice, then an explicit, logged choice to continue.
    // Emergency-level signs (possible clot, cauda equina, aneurysm, neck artery) stop the flow again: a tickbox is not
    // medical clearance, and the app does not build a programme on top of them (QK, 2026-12-12, ChatGPT review 02B).
    // 19 Dec 2026 (journey brief check 10): "Answer the safety questions again" from the programme's warning banner
    // re-checks the open warning only; it never builds a new plan. A sign still present shows the same advice.
    // 20 Dec 2026 (QK decision G): an emergency or urgent sign is kept on the rehab record BEFORE the person chooses, so
    // "OK", closing the sheet or leaving never makes it disappear (js/rehab-flow.js recordWarning).
    if (recordWarning(S.rehab, level, hit, { where: opts.recheck ? 'recheck' : 'start' })) { syncJointUrgent(S, Date.now()); persist(); try { renderRehab(); renderToday(); } catch {} }
    if (opts.recheck && S.rehab?.active) {
      if (level) return showStop(level, hit);
      // 23 Dec 2026 (Codex P2): both records, one result; the words come from the activity decision after the recheck.
      const r = recheckWarnings(S, { level, review: OP.previewOn() }); syncJointUrgent(S, Date.now());
      persist(); closeSheet(); renderRehab(); renderToday();
      return toast(recheckMessage(r, gateNow()));
    }
    // 25 Dec 2026 (Digital Twin brief, requirement 11): an urgent sign ("see a doctor today", e.g. a hot, red, swollen
    // joint) stops the flow like an emergency one. Before, "I understand" led on to the tests and a plan, so the advice
    // "get this checked before you exercise" sat on top of an exercise offer. 'soon' and 'assess' keep the logged choice.
    if (REASK_LEVELS.includes(level)) return showStop(level, hit);
    // 25 Dec 2026 (brief 05 B2): "see a doctor within 2 weeks" and "get this assessed first" no longer offer
    // "I understand, continue" to the tests and a plan: reading the advice is not an assessment. The old logged choice is
    // kept behind the irAckContinue switch (js/launch-flags.js, default off) so it can be put back in one line.
    if (level) return launchFlag('irAckContinue') ? showFlagWarning(level, hit, go) : showStop(level, hit);
    go(null);
  };
}

function showStop(level, hits) {
  const a = flagAdvice(level);
  openSheet(`<div class="alert ${level}"><b>${a.title}</b><span>${esc(a.text)}</span>
    ${level === 'emergency' && a.number ? `<span class="emergency-num">${a.number}</span><span class="small">${esc(a.numberNote)}</span>` : ''}
    ${hits.map(h => `<span class="small">• ${esc(h.q)}${h.why ? ' ' + esc(h.why) : ''}</span>`).join('')}</div>
    <p class="muted small" style="margin:0">Once you've been checked and cleared, come back and start your programme.</p>
    <button class="ghost full" type="button" id="stopOk">OK</button>`);
  say(`${a.title}. ${a.text}`, { id: 'stop_' + Date.now(), priority: 'high' });
  $('#stopOk').onclick = closeSheet;
}

// Warning signs at the start: the same advice and emergency number, then the person decides. Continuing needs an
// explicit "I understand" (and a tick for an emergency sign); the time and the answers are logged on the programme.
// [J, physio sign-off: docs/rehab-range-rules.md]
function showFlagWarning(level, hits, onGo) {
  const a = flagAdvice(level), em = level === 'emergency';
  openSheet(`<div class="alert ${level}"><b>${a.title}</b><span>${esc(a.text)}</span>
    ${em && a.number ? `<span class="emergency-num">${a.number}</span><span class="small">${esc(a.numberNote)}</span>` : ''}
    ${hits.map(h => `<span class="small">• ${esc(h.q)}${h.why ? ' ' + esc(h.why) : ''}</span>`).join('')}</div>
    <p class="small" style="margin:0"><b>Our advice:</b> get this checked before you exercise. You can still go on to the tests and a plan, but the app can't tell what these signs mean, and it doesn't replace a doctor.</p>
    <button class="cta" type="button" id="stopOk">OK, I'll get checked first</button>
    ${em ? `<label class="field small" style="display:flex;gap:8px;align-items:flex-start"><input type="checkbox" id="flagTick" style="width:auto;margin-top:3px"><span>${esc(ACK_WORDS.tick)}</span></label>` : ''}
    <button class="ghost full" type="button" id="flagContinue"${em ? ' disabled' : ''}>${esc(ACK_WORDS.button)}</button>`);
  say(`${a.title}. ${a.text}`, { id: 'stop_' + Date.now(), priority: 'high' });
  $('#stopOk').onclick = closeSheet;
  $('#flagTick') && ($('#flagTick').onchange = e => { $('#flagContinue').disabled = !e.target.checked; });
  $('#flagContinue').onclick = () => { if (em && !$('#flagTick')?.checked) return; onGo(flagAck(level, hits)); };
}

// Urgent help, shown in place (so a form or an upload in progress is not lost). The wording and the number are the
// reviewed ones (js/rehab.js flagAdvice / emergencyInfo); nothing here decides anything.
function urgentHelpHtml() {
  const a = flagAdvice('emergency');
  return `<div class="alert emergency" id="riUrgent"><b>${esc(a.title)}</b><span class="small">${esc(a.text)}</span>${a.number ? `<span class="emergency-num">${a.number}</span><span class="small">${esc(a.numberNote || '')}</span>` : ''}<span class="small">You don't need to finish this step first.</span></div>`;
}
// 2. About your pain: decides how hard to start.
function openAssessment(c, info) {
  const limb = !['Lower back', 'Neck'].includes(info.area), total = info.screen || rangeTests(c).length ? 4 : 3, hints = ACT_HINTS[info.area] || [];
  openSheet(`<div><span class="eyebrow">Step 2 of ${total} · about your pain</span><h2 class="display h2" id="rsheetTitle" style="margin-top:6px;font-size:1.3rem">Tell us about the pain</h2>
    <p class="muted small" style="margin:6px 0 0">These answers decide how hard you start. 0 = no pain, 10 = worst imaginable.</p></div>
    ${slider('aRest', 'Pain right now, at rest', 2)}${slider('aWorst', 'Worst pain in the last week', 5)}
    ${choice('aSettle', 'After an activity that hurts, the pain settles…', [['minutes', 'Within minutes'], ['hours', 'Within hours'], ['nextDay', 'Lasts to the next day']], 'hours')}
    ${choice('aNight', 'Does it wake you at night?', [['0', 'No'], ['1', 'Yes']], '0')}
    ${choice('aDur', 'How long have you had it?', [['acute', 'Under 6 weeks'], ['subacute', '6 weeks–3 months'], ['persistent', 'Over 3 months']], 'subacute')}
    ${c.needsDate ? `<label class="field">Date of surgery (or injury, if no surgery)<input type="date" id="aDate" max="${localDay()}"></label>` : ''}
    ${limb ? choice('sideSel', 'Which side hurts?', [['L', 'Left'], ['R', 'Right'], ['', 'Both / not sure']], '') : ''}
    <details class="fold"><summary class="small"><b>Sharpen your plan</b> <span class="muted">(optional, about 1 minute)</span></summary><div class="stack" style="margin-top:8px">
    ${choice('aGoal', 'What do you want to get back to?', [['daily', 'Everyday life'], ['gym', 'Gym training'], ['sport', 'My sport']], 'daily')}
    ${slider('aDays', 'Days a week you can do your rehab', 3).replace('max="10"', 'max="7"').replace('min="0"', 'min="1"')}
    <span class="eyebrow">What does it stop you doing?</span>
    <p class="muted small" style="margin:0">Tap or type up to 3 activities, then rate each: 0 = can't do it, 10 = as well as before.</p>
    ${hints.length ? `<div class="chips-scroll" id="actHints">${hints.map(h => `<button type="button" class="mchip" data-hint="${esc(h)}">${esc(h)}</button>`).join('')}</div>` : ''}
    ${[0, 1, 2].map(i => `<div class="grid2"><label class="field">Activity ${i + 1}<input id="act${i}" placeholder="${['e.g. Walking upstairs', 'e.g. Running 5 km', 'e.g. Squatting to lift'][i]}"></label>
      <label class="field slider">Ability <span class="val" id="actv${i}">5</span><input type="range" min="0" max="10" value="5" id="actr${i}"></label></div>`).join('')}
    ${slider('um', 'Pain or stiffness first thing in the morning (usual)', 2)}
    </div></details>
    ${imagingOn() ? IMG.foldHtml() : ''}
    ${info.postOp ? '<div class="alert assess"><b>After surgery</b><span class="small">Follow your surgeon\'s and physio\'s protocol first: their timelines and restrictions override this programme. Use Shred to track your measurements and do the exercises they approve.</span></div>' : ''}
    ${!info.screen && !info.diagnosed ? '<div class="alert assess"><b>Not confirmed yet</b><span class="small">You picked this condition yourself, so it may not be the right match. A physio or doctor can confirm it. If you start meanwhile, you stay in phase 1, and stop if anything gets worse. The camera movement check is the other option: it doesn\'t need a diagnosis.</span></div>' : ''}
    <button class="cta" type="button" id="seePlan">${info.screen ? 'Next: movement check' : rangeTests(c).length ? 'Next: measure, then your plan' : 'See my plan'}</button>
    ${info.screen ? '<button class="ghost full" type="button" id="skipCam">Start without the camera for now</button><p class="muted small" style="margin:0">You start gently, and you can do the movement check later from your programme.</p>' : ''}<p class="note" id="assessMsg"></p>`);
  bindChoices($('#rsheetBody'));
  // 25 Dec 2026 (Injury & Recovery brief, section G): "Add a scan or report" saves by itself, on its own Continue.
  if (imagingOn()) IMG.bindFold($('#rsheetBody'), { S, persist, toast, area: info.area, condId: c.id, side: () => (limb ? choiceOf('sideSel') || null : null), member: romMember, urgentHtml: urgentHelpHtml });
  bindSliders(['aRest', 'aWorst', 'aDays', 'um']);
  [0, 1, 2].forEach(i => $('#actr' + i).oninput = e => $('#actv' + i).textContent = e.target.value);
  $('#actHints') && ($('#actHints').onclick = e => {
    const b = e.target.closest('[data-hint]'); if (!b) return;
    const empty = [0, 1, 2].map(i => $('#act' + i)).find(x => !x.value.trim());
    if (empty && ![0, 1, 2].some(i => $('#act' + i).value === b.dataset.hint)) { empty.value = b.dataset.hint; b.classList.add('on'); }
  });
  const collect = () => {
    const dateVal = c.needsDate ? $('#aDate').value : '';
    if (c.needsDate && !dateVal) { $('#assessMsg').textContent = 'Add the date of your surgery or injury. Return to sport is timed from it.'; return; }
    const answers = { restPain: +$('#aRest').value, worstPain: +$('#aWorst').value, settle: choiceOf('aSettle'), nightPain: choiceOf('aNight') === '1',
      duration: choiceOf('aDur'), goal: choiceOf('aGoal'), daysAvailable: +$('#aDays').value };
    const acts = [0, 1, 2].map(i => ({ name: $('#act' + i).value.trim(), v: +$('#actr' + i).value })).filter(a => a.name);
    const a = { answers, acts, side: limb ? choiceOf('sideSel') || null : null, dateAt: dateVal ? new Date(dateVal + 'T12:00').getTime() : null, usualMorning: +$('#um').value };
    const im = imagingOn() ? IMG.readFold($('#rsheetBody'), { area: info.area, condId: c.id }) : { none: true }; // kept for the clinician; the plan ignores it
    if (im.error) { $('#assessMsg').textContent = im.error; $('#imFold') && ($('#imFold').open = true); return; } // an answer left unsaved is never dropped silently
    if (info.key) { rememberAnswers(S.rehab, info.key, { cond2: c.id, info: { ...info, saved: undefined }, a }); persist(); }
    return a;
  };
  $('#skipCam') && ($('#skipCam').onclick = () => { const a = collect(); if (a) showPlan(c, { ...info, screen: false, cautious: true }, a, [], [], { gentle: true, physioAdvised: false, reasons: ['You skipped the movement check, so you start gently.'] }); });
  $('#seePlan').onclick = () => {
    const a = collect(); if (!a) return;
    if (!info.screen) return showPlan(c, info, a);
    S.rehab.intake = { cond: c.id, info, a, queue: screenQueue(info.area), idx: 0, results: [], startedAt: Date.now() };
    dropRomPoses(); persist(); openScreenRunner();
  };
}

// 3. Movement check: a short guided series of camera tests, one after another.
function openScreenRunner(msg = '') {
  const ik = S.rehab.intake; if (!ik) return;
  if (showStartHeld()) return; // 25 Dec 2026 (requirement 11): a resumed movement check does not run under an open warning
  if (ik.idx >= ik.queue.length) return finishScreen();
  const step = ik.queue[ik.idx], d = ROM_TESTS[step.test];
  openSheet(`<div><span class="eyebrow">Step 3 of 4 · ${ik.info?.tested ? 'measure your range' : 'movement check'} · ${ik.idx + 1} of ${ik.queue.length}</span><h2 class="display h2" id="rsheetTitle" style="margin-top:6px;font-size:1.3rem">${esc(d.name)}${step.side ? ` · ${sideWord(step.side)}` : ''}</h2></div>
    <div class="phase-track">${ik.queue.map((_, i) => `<i class="${i < ik.idx ? 'done' : i === ik.idx ? 'now' : ''}"></i>`).join('')}</div>
    ${msg ? `<p class="note" style="color:var(--warn);margin:0">${esc(msg)}</p>` : ''}
    ${d.measures ? `<p class="muted small" style="margin:0">${esc(d.measures)}</p>` : ''}
    <ol class="steps"><li>${esc(d.how)}</li>${step.side && d.view === 'side' ? `<li>Turn so your ${sideWord(step.side)} side is nearest the camera.</li>` : ''}<li>Recording lasts ${d.secs} seconds after a countdown. Only move as far as is comfortable: a small movement still counts, and it gets measured.</li></ol>
    ${SENSOR_TESTS[step.test] ? `<button class="cta" type="button" id="scrSensor">Measure with the phone on your ${SENSOR_TESTS[step.test].where}</button>` : ''}
    <button class="${SENSOR_TESTS[step.test] ? 'ghost' : 'cta'}" type="button" id="scrGo">Start camera</button>
    <label class="ghost">Upload a video instead<input type="file" id="scrFile" accept="video/*" hidden></label>
    <span class="eyebrow">Can't do this one?</span>
    <div class="btn-row"><button class="ghost" type="button" id="scrPain">Too painful</button><button class="ghost" type="button" id="scrCant">Can't get into position</button></div>
    <button class="linkbtn" type="button" id="scrTech" style="align-self:flex-start;min-height:44px">No camera or no space: skip this one</button>
    <p class="muted small" style="margin:0">Camera angles are estimates, not clinical measurements. A skipped check stays unknown, so that part of your plan stays cautious.</p>`);
  const go = (source, file) => {
    if (IRC.testHeld(S, step.test, { kind: 'intake' })) return toast(IRC.HELD_TEST); // a reported limit holds the matching check
    const req = romRequest('intake', step.test, step.side, source === 'file' ? 'file' : 'camera'); if (!req) return;
    closeSheet();
    TEST.rom = { secs: d.secs, label: d.name, minFps: 20, view: d.view, viewOf: d.viewOf || null, intro: () => d.how, romId: step.test, side: step.side, intake: true, req };
    startLive(source === 'file' ? { mode: 'rom', source: 'file', file } : { mode: 'rom', source: 'camera' });
  };
  $('#scrGo').onclick = () => go('camera');
  $('#scrSensor') && ($('#scrSensor').onclick = () => openSensorRunner({ id: step.test, side: step.side, intake: true }));
  $('#scrFile').onchange = e => { const f = e.target.files[0]; if (f) go('file', f); };
  // Not being able to do a movement is recorded as a result: it changes how the programme starts.
  const skip = reason => { ik.results.push({ at: Date.now(), test: step.test, side: step.side, skipped: true, reason }); ik.idx++; persist(); openScreenRunner(); };
  $('#scrPain').onclick = () => skip('pain');
  $('#scrCant').onclick = () => skip('cant');
  $('#scrTech').onclick = () => skip('tech'); // 25 Dec 2026: a camera or space problem is its own event, not pain and not "unable"
}
// 25 Dec 2026 (Injury & Recovery brief, section 05): the capture request (js/ir-capture-request.js). Opened at the tap,
// frozen, and checked again after the reading is worked out, before it is saved and when the app comes back. A check
// that was cancelled, timed out, backgrounded or overtaken by a safety hold or another programme writes nothing.
const romMember = () => (cloud?.signedIn ? cloud.uid : 'local');
const romStop = () => { try { const p = S.rehab?.active; return !!RSTOP.exerciseBlock(S, { scan: scanNow(p), gate: gateNow() }); } catch { return true; } };
function romRequest(kind, romId, side, method) {
  const req = IRC.openRequest(S, { kind, romId, side, def: ROM_TESTS[romId], method, member: romMember(), device: navigator.userAgent, now: Date.now() });
  if (!req) { toast('This check could not be started. Choose the side and try again.'); return null; }
  const c = IRC.checkRequest(S, req, 'launch', { member: romMember(), stop: romStop(), now: Date.now() });
  if (!c.ok) { toast(c.words); return null; }
  return req;
}
/** Is this run's request still in force? Says why and writes nothing when it is not. */
function romStill(cfg, stage) {
  const c = IRC.checkRequest(S, cfg?.req, stage, { member: romMember(), stop: romStop(), now: Date.now() });
  if (c.ok) return true;
  if (cfg?.done) { console.warn('capture closed', c.why, stage); tab('longevity'); toast(c.words); cfg.done({ ok: false }); return false; } // 26 Dec 2026: Longevity's private count goes back there, never to Rehab
  console.warn('capture closed', c.why, stage); tab('rehab'); toast(c.words);
  if (cfg?.intake && S.rehab.intake && !['safety', 'member', 'episode', 'condition'].includes(c.why)) openScreenRunner(c.words); else renderRehab();
  return false;
}
document.addEventListener('visibilitychange', () => {
  IRC.noteHidden(document.hidden, Date.now());
  // Back from the background in the middle of a camera check: the two halves are not one take. End it; nothing is saved.
  if (!document.hidden && live && live.mode === 'rom' && live.source === 'camera' && !live.done) { const cfg = TEST.rom; stopLive(); $('#live').hidden = true; keepAwake(false); if (live.frames) live.frames.length = 0; live = null; romStill(cfg, 'resume'); }
});

function finishScreen() {
  const ik = S.rehab.intake, done = ik.results.filter(x => !x.skipped), findings = screenFindings(ik.results);
  const plan = () => { dropRomPoses(); return showPlan(COND[ik.cond], ik.info, ik.a, findings, done, screenAdjust(ik.results)); };
  if (!moveFlag('rehabResults')) return plan();
  // Movement brief (rehabResults switch, off): what we could check, the next step and when to check again, first.
  import('./move-ui.js').then(ui => {
    ui.ensureCss(document);
    const names = Object.fromEntries(Object.keys(ROM_TESTS).map(k => [k, ROM_TESTS[k].name]));
    const has3d = moveFlag('anatomyViewer') ? [...romPoses.keys()] : [];
    openSheet(`${ui.rehabResultsCard(ui.rehabResultsData({ results: ik.results, findings, names, has3d }))}<div class="btn-row"><button class="cta" type="button" id="rrPlan">See my plan</button></div>`);
    $('#rrPlan').onclick = plan;
    document.querySelectorAll('#rsheetBody [data-view3d]').forEach(b => b.onclick = () => { // a measured check, replayed in 3D
      const key = b.dataset.view3d, [test, side] = key.split('|'), rec = [...ik.results].reverse().find(r => !r.skipped && r.test === test && (r.side || '') === side);
      const box = document.querySelector(`#rsheetBody [data-r3d="${CSS.escape(key)}"]`); if (!box || !rec) return;
      b.hidden = true; b.setAttribute('aria-expanded', 'true');
      mountRomView(box, key, rec).catch(() => { box.textContent = 'The 3D view could not open. Your result is saved.'; });
    });
    document.querySelectorAll('#rsheetBody [data-retry]').forEach(b => b.onclick = () => {
      const [test, side] = b.dataset.retry.split('|'), i = ik.results.findIndex(r => r.skipped && r.test === test && (r.side || '') === side);
      if (i < 0) return;
      ik.results.splice(i, 1); ik.queue.push({ test, side: side || null }); ik.idx = ik.queue.length - 1; persist(); openScreenRunner();
    });
    document.querySelectorAll('#rsheetBody [data-skip]').forEach(b => b.onclick = () => { b.closest('li').querySelectorAll('button').forEach(x => { x.hidden = true; }); });
  }).catch(() => plan());
}

// 4. The plan, before the programme starts. Test first (QK, 2026-12-10 #1 and #7): a condition whose plan depends on
// range shows the tests first; the exercises below are the cautious version until they are done, and the plan is
// rebuilt from the measurements (js/rehab-range.js).
function showPlan(c, info, a, findings = [], baseline = [], adj = { gentle: false, physioAdvised: false, reasons: [] }) {
  if (showStartHeld()) return; // 25 Dec 2026 (requirement 11): no plan is built on top of an open warning
  let con = consult(a.answers);
  // Movements the person couldn't do mean a gentle start, whatever the pain answers said.
  if (adj.gentle && con.irritability !== 'high') con = { ...con, irritability: 'high', reasons: [...adj.reasons] };
  else if (adj.gentle) con = { ...con, reasons: [...con.reasons, ...adj.reasons] };
  const cp = carePlan(c, con), ph = c.phases[0], measured = !!(info.screen || info.tested);
  const goals = findings.filter(f => f.criterion), side = a.side || affectedSide(findings) || null;
  const stub = { phase: 0, startedAt: Date.now(), ...(a.dateAt ? (info.postOp ? { surgeryAt: a.dateAt } : { injuryAt: a.dateAt }) : {}) };
  const queue = rangeQueue(c, side, stub), untested = !measured && !info.cautious && queue.length > 0;
  const total = info.screen || rangeTests(c).length ? 4 : 3;
  const prof = rangeProfile(c, baseline, { injured: side, skipped: findings.filter(f => f.skipped).map(f => f.test) });
  const rng = adaptExercises(phaseExercises(c, 0, { noImpact: noImpactNow() }), prof), secs = queue.reduce((n, q) => n + ROM_TESTS[q.test].secs, 0);
  // 25 Dec 2026: a check skipped for the camera or the room is already listed as "not measured" above; one line explains it.
  const techSkips = info.screen ? findings.filter(f => f.skipped && f.reason === 'tech').length : 0, shownFindings = techSkips ? findings.filter(f => !(f.skipped && f.reason === 'tech')) : findings;
  openSheet(`<div><span class="eyebrow">${untested ? `Step 3 of ${total} · measure, then your plan` : `Step ${total} of ${total} · your plan`}</span><h2 class="display h2" id="rsheetTitle" style="margin-top:6px;font-size:1.3rem">${esc(c.name)}</h2>
    <p class="muted small" style="margin:6px 0 0">Made by the app from your answers${measured ? ' and measurements' : ''} and the sources below. It isn't a diagnosis, and no clinician has checked it.</p></div>
    ${info.saved ? `<p class="small" style="margin:0">Using your answers from ${fmtDate(info.saved)}. <button type="button" class="linkbtn" id="updAnswers">Update my answers</button></p>` : ''}
    ${info.flagAck ? flagBannerHtml(info.flagAck) : ''}
    ${untested ? `<div class="careplan" id="testFirst"><span class="eyebrow">First: measure your range</span>
      <p class="small" style="margin:0">Your exercises are chosen from how far it moves, so nothing goes past your range. ${queue.length} short test${queue.length === 1 ? '' : 's'}, about ${secs} seconds of recording. Only move as far as is comfortable.</p>
      <ul class="small" style="margin:0;padding-left:18px">${queue.map(q => `<li>${esc(ROM_TESTS[q.test].name)}${q.side ? ` (${sideWord(q.side)})` : ''}</li>`).join('')}</ul>
      <button class="cta" type="button" id="tfStart">Start the tests</button></div>` : ''}
    ${measured ? `<div class="careplan" id="moveToday"><span class="eyebrow">How you're moving today</span>
      ${info.screen && S.rehab.intake?.results?.length ? `<ul class="small" style="margin:0;padding-left:18px" id="moveTodayList">${IRC.movingToday(S.rehab.intake.results, ROM_TESTS, sideWord).map(x => `<li${x.measured ? '' : ' class="muted"'}>${esc(x.text)}</li>`).join('')}</ul>` : ''}
      ${techSkips ? '<p class="small muted" style="margin:0" id="moveUnknown">What was not measured stays unknown, so that part of your plan stays cautious. You can measure it later from your programme.</p>' : ''}
      ${shownFindings.length ? `<ul class="findings">${shownFindings.map(f => `<li class="small">${f.criterion && info.screen ? '<span class="pill cam">Goal</span> ' : ''}${esc(f.text)}</li>`).join('')}</ul>` : techSkips ? '' : '<p class="small" style="margin:0">Nothing was measured. You can retest from your programme.</p>'}
      ${baseline.length && !goals.length ? '<p class="small" style="margin:0">Movement looked even between sides and within typical ranges, so the programme focuses on pain and strength.</p>' : ''}
      ${goals.length && info.screen ? `<p class="small muted" style="margin:0">Each goal must be reached before the last phase. You'll retest with the camera as you go.</p>` : ''}</div>` : ''}
    ${adj.physioAdvised ? '<div class="alert urgent"><b>See a physio before going further</b><span class="small">Get a physio to check it before you go further. You can do the phase 1 exercises gently meanwhile, as long as they don\'t increase your pain. The programme stays in phase 1 until a physio has seen you. Your report shows them what you recorded.</span></div>' : ''}
    <div class="careplan">
      <div class="cp-row"><span>Starting level</span><b><span class="pill ${con.irritability === 'high' ? 'voice' : 'cam'}">${LEVEL_NAME[con.irritability]}</span></b></div>
      <div class="cp-row"><span>Pain limit during exercise</span><b>${cp.painLimit}/10</b></div>
      <div class="cp-row"><span>Sessions</span><b>${cp.sessionsPerWeek} a week</b></div>
      <div class="cp-row"><span>Check-ins</span><b>after each session, and weekly</b></div>
      <p class="small" style="margin:6px 0 0">${esc(cp.summary)}</p>
      <details class="fold"><summary class="small">Why this start</summary><ul class="small muted" style="margin:6px 0 0;padding-left:18px">${cp.reasons.map(r => `<li>${esc(r)}</li>`).join('')}</ul>
      <p class="small" style="margin:6px 0 0">${esc(cp.goal)} ${esc(cp.expect)}</p></details>
      ${cp.warnings.map(w => `<p class="small" style="margin:0;color:var(--warn)">${esc(w)}</p>`).join('')}
    </div>
    ${prof.length ? `<div class="careplan" id="rangeBox"><span class="eyebrow">Set to your range</span><p class="small" style="margin:0"><b>${esc(rangeLine(prof))}</b></p>
      ${rng.changes.length ? `<ul class="small" style="margin:0;padding-left:18px" id="rangeChanges">${rng.changes.map(x => `<li>${esc(changeWords(x))}</li>`).join('')}</ul>` : '<p class="small muted" style="margin:0">All phase 1 exercises fit your range.</p>'}</div>` : ''}
    <div class="careplan" id="planStartsAt"><span class="eyebrow">Where your plan starts</span>
      <p class="small" style="margin:0"><b>Phase 1 of ${c.phases.length}: ${esc(ph.name)}.</b> ${esc(ph.goal || '')}</p>
      <details class="fold" id="whyPlan"><summary class="small">Why this plan?</summary><ul class="small muted" style="margin:6px 0 0;padding-left:18px">${IRC.planStart(c.id).why.map(w => `<li>${esc(w)}</li>`).join('')}</ul></details></div>
    <span class="eyebrow">Phase 1 · ${esc(ph.name)}${untested ? ' · cautious version' : ''}</span>
    <div class="list">${rng.list.map(([id, d]) => `<div class="row"><b class="small">${esc(LIB[id].name)}</b><span class="muted small">${esc(dose(d, cp.doseLevel))}</span></div>`).join('')}</div>
    <details id="planSources"><summary class="small">Sources</summary><p class="muted small">${esc(c.evidence)}</p></details>
    <button class="${untested ? 'ghost full' : 'cta'}" type="button" id="startPlan">${untested ? 'Skip and use a cautious plan' : 'Start programme'}</button>`);
  $('#updAnswers') && ($('#updAnswers').onclick = () => openSafety(COND[info.origCond] || c, { screen: !!info.screen, area: info.area }));
  $('#tfStart') && ($('#tfStart').onclick = () => { S.rehab.intake = { cond: c.id, info: { ...info, tested: true }, a, queue, idx: 0, results: [], startedAt: Date.now() }; persist(); openScreenRunner(); });
  $('#startPlan').onclick = () => {
    if (showStartHeld()) return; // a sheet drawn before the warning
    const now = Date.now(), cautious = untested || !!info.cautious;
    const keptAck = carryFlag(S.rehab.active, info.flagAck || null, { now, review: OP.previewOn() }); // 19 Dec 2026 (journey brief check 10)
    S.rehab.active = { cond: c.id, startedAt: now, phase: 0, phaseStartedAt: now, injured: side, postOp: info.postOp, diagnosed: info.diagnosed,
      acts: a.acts.map(x => x.name), psfs: a.acts.length ? [{ at: now, score: psfsScore(a.acts.map(x => x.v)), ratings: a.acts.map(x => x.v) }] : [],
      usualMorning: a.usualMorning, checkins: [], tests: baseline.map(t => ({ ...t })), kneeTests: [], notes: [],
      consult: con, painLimit: cp.painLimit, doseLevel: cp.doseLevel, sessionsPerWeek: cp.sessionsPerWeek, lastReassessAt: now,
      // Reminders on from the start (comparison doc 2026-12-06: PhysiApp and Sword remind at set times; adherence is what
      // the trials won on). Spread over the week at 18:00; changed or turned off from the Reminders card.
      remind: { on: true, days: remindDefaultDays(cp.sessionsPerWeek), time: '18:00' },
      // Only the camera movement check (no diagnosis) turns findings into phase goals; a named programme keeps its own checks.
      screened: !!info.screen, tested: !!info.tested, findings: findings.map(f => ({ test: f.test, text: f.text, goal: !!f.criterion && !!info.screen })), extraCriteria: info.screen ? screenCriteria(findings) : [], physioAdvised: !!adj.physioAdvised,
      ...(cautious ? { rangeCautious: true } : {}), ...(keptAck ? { flagAck: keptAck } : {}),
      ...(a.dateAt ? (info.postOp ? { surgeryAt: a.dateAt } : { injuryAt: a.dateAt }) : {}), ...(info.minorNote ? { minor: true } : {}) };
    note(S.rehab.active, `Start: ${LEVEL_NAME[con.irritability].toLowerCase()}, pain limit ${cp.painLimit}/10, ${cp.sessionsPerWeek} sessions a week.${info.screen ? ` Movement check: ${baseline.length} measurement${baseline.length === 1 ? '' : 's'}, ${goals.length} goal${goals.length === 1 ? '' : 's'}.` : ''} Phase 1 started.${info.minorNote ? ' ' + info.minorNote : ''}`);
    if (prof.length) note(S.rehab.active, `${rangeLine(prof)}${rng.changes.length ? ` ${rng.changes.length} exercise${rng.changes.length === 1 ? '' : 's'} adjusted for range.` : ''}`);
    if (info.flagAck) note(S.rehab.active, `Warning sign reported at the start (${info.flagAck.hits.join(' ')}). Advice given: ${flagAdvice(info.flagAck.level).title.toLowerCase()}. You chose to continue at ${new Date(info.flagAck.at).toLocaleString()}.`);
    S.rehab.intake = null;
    persist(); closeSheet(); renderRehab(); renderToday();
    say(`Your plan is ready. Phase one: ${ph.name}. Do today's exercises, then check in so the app can adjust your load.`, { id: 'rehab_start', priority: 'high' });
    askNotifyPermission().then(ok => toast(ok ? `Reminders: ${remindWords(S.rehab.active.remind)}. Change them under Reminders.` : 'Reminders are set. Notifications are off for Shred, so turn them on in Settings to get them.'));
  };
}

// 5. Your programme: exercises, check-ins, phase checks, measurements, weekly check-ins and the log.
function renderRehabDashboard() {
  const p = plan(), c = condOf(p), ph = c.phases[p.phase], ev = evaluatePhase(c, p.phase, p), block = advanceBlock(p);
  const last = p.checkins.slice(-1)[0], lightInfo = last ? painLight({ ...last, usualMorning: p.usualMorning }, limitOf(p), { quota: isQuota(c, p) }) : null;
  const pending = p.checkins.find(k => k.nextMorning == null && Date.now() - k.at > 8 * 3600e3 && Date.now() - k.at < 48 * 3600e3);
  const review = needsReview(c, p), due = Date.now() >= nextReassess(p);
  const pgate = progressGate(p, c, { flagOpen: flagOpen(p.flagAck) }); // hold is always false until the physio's record is filled
  const latest = id => [...p.tests].reverse().find(t => t.test === id);
  const testRow = id => { const d = ROM_TESTS[id], t = latest(id); const v = t ? (t.value != null ? `${t.value}${d.unit === '°' ? '°' : ' ' + d.unit}${t.side ? ` (${sideWord(t.side)})` : ''}` : `L ${t.L ?? '–'} · R ${t.R ?? '–'}`) + ` · ${METHOD_LABEL[t.method] || 'camera'}` + (errorBand(id, t.method) ? ` · ±${errorBand(id, t.method)}° working margin` : '') : 'not tested'; const gt = testGate(c, id, p); return `<div class="row"><div><b class="small">${esc(d.name)}</b><br><span class="muted small">${esc(v)} · typical ${esc(d.norm)}${gt.cap ? ` · stop at ${gt.cap}° (your surgeon's limit)` : ''}</span>${gt.ok ? '' : `<br><span class="muted small">${esc(gt.why)}</span>`}</div>${gt.ok ? `<button type="button" class="ghost" data-romtest="${id}">Test</button>` : '<span class="muted small">Later</span>'}</div>`; };
  const painSeries = checkinDays(p.checkins).slice(-12).map(k => k.during), psfsSeries = p.psfs.map(x => x.score);
  const strIds = [...new Set([...checksFor(c), ...strengthFor(c.area)])].filter(id => STRENGTH_TESTS[id]), strSum = strengthSummary(p.strength || [], p.injured);
  const oneVal = id => [...(p.strength || [])].reverse().find(r => r.test === id && r.value != null);
  const selfChecks = selfChecksFor(c, p.phase, p), clinChecks = clinicianChecksFor(c, p.phase, p);
  // Tests and scores stay folded unless this phase's checklist needs one of them (QK, 2026-12-06: week one was ~20 items).
  const moreOpen = document.body.classList.contains('unfold') || ph.criteria.some(k => ['strength', 'lsi', 'kneeTest', 'psfs', 'trend'].includes(k.type));
  const strRow = id => { const x = strSum.find(y => y.test === id), t = STRENGTH_TESTS[id]; return `<div class="row"><div><b class="small">${esc(t.name)}</b><br><span class="muted small">${t.sides === false ? (oneVal(id) ? `${oneVal(id).value} ${t.unit}` : 'not entered') : x ? `L ${x.latest.L ?? '–'} · R ${x.latest.R ?? '–'} ${t.unit}${x.lsi != null ? ` · ${sideWord(x.weaker)} side ${x.lsi}% of the other` : ''}` : 'not tested'}</span>${testGate(c, id, p).ok ? '' : `<br><span class="muted small">${esc(testGate(c, id, p).why)}</span>`}</div>${testGate(c, id, p).ok ? `<button type="button" class="ghost" data-strength="${id}">Test</button>` : '<span class="muted small">Later</span>'}</div>`; };
  const dynRows = strSum.filter(x => x.method === 'dynamometer');
  const sane = (p.sane || []).slice(-1)[0], groc = (p.groc || []).slice(-1)[0];
  const level = p.consult ? LEVEL_NAME[p.consult.irritability] : (p.doseLevel === 'gentle' ? 'Gentle start' : 'Standard start');
  // Set to the measured range (js/rehab-range.js): not measured yet = the cautious versions.
  // Scan tick-list holds (cautious only): fewer exercises, a phase ceiling, or a stop. Null unless scanRules is on.
  if (IRC.carryScanHolds(S, Date.now())) persist(); // 25 Dec 2026: the draft tick-list's holds become the person's own limits, once (js/rehab-limits.js)
  const { scan, prof, rng, lim } = rehabRows(p, c), limNote = IRC.limitsNotice(S, IRC.episodeNow(S, 'plan'), fmtDate); // one resolved list (25 Dec 2026)
  const runWaits = runHeld(c, p.phase, { ...p, noImpact: noImpactNow() }); // 23 Dec 2026 (female brief): a running or impact step held back, with the one line that says why
  const notMeasured = prof.filter(x => !x.measured && testGate(c, x.test, p).ok && !ROM_TESTS[x.test]?.sensorOnly);
  const firstTest = !p.rangeCautious && prof.length && prof.every(x => !x.measured) && notMeasured.length;
  const CARDIO = ['walk', 'bikeEasy', 'runEasy', 'runSprints'];
  const status = p.diagnosed ? (p.confirmedBy ? `Marked confirmed by ${esc(p.confirmedBy)} (clinician mode)` : 'You said a physio or doctor diagnosed this') : p.screened ? 'From your movement check' : c.general ? 'Not diagnosed yet' : 'Not confirmed';
  $('#rehabActive').innerHTML = `
    ${review ? `<div class="alert urgent"><b>Get your plan reviewed by a physio</b><span class="small">Your last 2 sessions were flare-ups. Ease off to the exercises that don't flare it, and ask a physiotherapist to review the plan before you progress. If anything new or worrying appears, repeat the safety check.</span><button class="ghost" type="button" id="reviewAgain">Repeat the safety check</button></div>` : ''}
    ${p.flagAck ? flagBannerHtml(p.flagAck, { onPlan: true }) : ''}${warningCardHtml()}
    ${runWaits ? `<div class="card stack" id="rehabRunWait"><b>Running and impact wait</b><span class="muted small">${c.id === 'pelvicGirdle' && !p.runAllowed ? 'Running comes into this plan when your physio, doctor or midwife has approved it for you.' : 'They are left out while your plan is being careful. See Me, Health profile.'}</span>${c.id === 'pelvicGirdle' && !p.runAllowed ? '<button type="button" class="ghost" id="rehabRunOk">They have approved running</button>' : ''}</div>` : ''}
    ${firstTest ? `<div class="card stack" id="testFirstCard"><span class="eyebrow" style="color:var(--z1)">First: measure your range</span><b>Your exercises follow how far it moves</b>
      <span class="muted small">Until you measure, the list below uses cautious versions. ${notMeasured.length} short test${notMeasured.length === 1 ? '' : 's'}: ${esc(notMeasured.map(x => ROM_TESTS[x.test].name.toLowerCase()).join(', '))}.</span>
      <button class="cta" type="button" data-romtest="${notMeasured[0].test}" id="tfDash">Start the tests</button><button class="ghost" type="button" id="tfSkipDash">Skip and use a cautious plan</button></div>` : ''}
    ${pending ? `<button type="button" class="card rehab-today" id="morningBtn"><span class="eyebrow" style="color:var(--warn)">Quick check</span><b>How does it feel this morning?</b><span class="muted small">This tells the app whether yesterday's load was right. Phase checks only count days with a morning answer.</span></button>` : ''}
    ${due ? `<button type="button" class="card rehab-today" id="reassessBtn"><span class="eyebrow" style="color:var(--z1)">Check-in due</span><b>Weekly check-in</b><span class="muted small">A 1-minute warning-sign recheck and your activity ratings.</span></button>` : ''}
    ${(() => { // Comparison doc fix #8 (Sword re-tests on a schedule): the next phase is only waiting on a measurement, so say so.
      const req = ev.items.filter(i => !i.advisory), wait = req.filter(i => !i.met && (i.test || i.check));
      return wait.length && req.every(i => i.met || i.test || i.check) && p.phase < c.phases.length - 1 && !p.paused
        ? `<button type="button" class="card rehab-today" id="measureWait"><span class="eyebrow" style="color:var(--z1)">Next phase</span><b>Only ${wait.length === 1 ? 'one measurement' : `${wait.length} measurements`} left</b><span class="muted small">${esc(wait.map(i => i.label).slice(0, 2).join('; '))}. Measure it now to see if you can move on.</span></button>` : ''; })()}
    ${(() => { // Today's session first (QK, 2026-12-12; ux-benchmark rehab B5 #1 and #8): one card, one filled Start.
      // Safety prompts above keep their place; a paused programme or the first range test shows no Start here.
      if (p.paused || firstTest || !rng.list.length) return '';
      const n = rng.list.length, first = rng.list[0][0], doneToday = p.checkins.some(k => dayKey(k.at) === dayKey(Date.now())), { done, want } = rehabWeek(p);
      return `<div class="card stack" id="rehabSession"><span class="eyebrow">Today's session</span><b>${n} exercise${n === 1 ? '' : 's'} · stop if pain goes above ${limitOf(p)}/10</b>
        <span class="muted small" id="rsWeek">${Math.min(done, 7)} of ${want} this week${doneToday ? ' · today\'s check-in is saved' : ''}</span>
        ${doneToday ? '' : `<button class="cta" type="button" id="rsStart" data-train="${first}">Start with ${esc(LIB[first].name)}</button>`}
        <button class="linkbtn" type="button" id="rsList" style="align-self:flex-start;min-height:44px">See all ${n} exercises</button></div>`; })()}
    <div class="card stack patient-file">
      <div class="card-head" style="margin:0"><div><span class="eyebrow">Your programme · phase ${p.phase + 1} of ${c.phases.length}${p.postOp ? ' · after surgery: follow your physio\'s plan' : ''}</span><h2 class="display h2">${esc(ph.name)}</h2><span class="muted small">${esc(ph.goal)}</span></div></div>${moveFlag('anatomyViewer') && areaJointOf(c.area) ? `<button type="button" class="linkbtn" data-anatrehab="1">See the ${esc(c.area.toLowerCase())} in 3D (reference anatomy)</button>` : ''}
      <div class="phase-track">${c.phases.map((_, i) => `<i class="${i < p.phase ? 'done' : i === p.phase ? 'now' : ''}"></i>`).join('')}</div>
      ${(() => { // Comparison doc fix #17: the patient sees their adherence this week (Monday to Sunday).
        const { done, want } = rehabWeek(p);
        return `<span class="small" id="weekSessions"><b>This week:</b> ${Math.min(done, 7)} of ${want} session${want === 1 ? '' : 's'} done${done >= want ? ' ✓' : ''}</span>`; })()}
      <div class="file-facts"><span><small>Level</small>${esc(level)}</span><span><small>Pain limit</small>${limitOf(p)}/10</span><span><small>Sessions</small>${p.sessionsPerWeek || 3}/week</span><span><small>Next check-in</small>${due ? 'today' : fmtDate(nextReassess(p))}</span></div>
      <span class="muted small">${status}.${p.requireApproval ? ' Your clinician approves phase changes.' : ''}</span>
      <div class="btn-row"><button class="ghost" type="button" id="shareReport">Share report</button><button class="ghost" type="button" id="clinicianBtn">Clinician mode</button></div>
      ${RRUI.progressLinkHtml(S)}
    </div>
    <div id="progCards"></div>
    <div class="card" id="rehabExList"><span class="eyebrow">Today's exercises</span>
      ${prof.length ? `<p class="small" id="rangeLine" style="margin:6px 0 0">${esc(rangeLine(prof))}${notMeasured.length && !firstTest ? ` <button type="button" class="linkbtn" data-romtest="${notMeasured[0].test}">Measure now</button>` : ''}</p>
        ${rng.changes.length ? `<details class="fold" id="rangeChanges"><summary class="small">What changed for your range (${rng.changes.length})</summary><ul class="small" style="margin:6px 0 0;padding-left:18px">${rng.changes.map(x => `<li>${esc(changeWords(x))}</li>`).join('')}</ul>
        <p class="muted small" style="margin:6px 0 0">Measure again as it improves: fuller versions come back when your range does.</p></details>` : ''}` : ''}
      ${!rng.list.length && !p.paused && !limNote ? `<p class="small" id="rehabNoneLeft" style="margin:6px 0 0">${runWaits ? 'Every exercise in this phase has running or impact in it, so nothing is listed for now.' : 'Nothing is listed for this phase right now.'} Ask your physio what to do in the meantime.</p>` : ''}
      <div style="margin-top:4px">${rng.list.map(([id, d]) => { const x = LIB[id]; return `<button type="button" class="ex-row" data-train="${id}" style="width:100%;background:none;border-left:0;border-right:0;border-bottom:0;text-align:left;cursor:pointer;padding-inline:0"><span class="pic">${icon(iconKey(id))}</span><div><b>${esc(x.name)}</b><span class="tag" style="${x.pattern ? '' : 'color:var(--z3)'}">${x.pattern ? 'Form check on' : CARDIO.includes(id) ? 'Timer' : 'Tempo coaching on'}</span></div><span class="sets">${esc(dose(d, p.doseLevel))}</span></button>`; }).join('')}</div>
      <div class="stack" style="margin-top:12px">${p.paused ? '' : '<button class="stop" type="button" id="sessionStop">Stop: something feels wrong</button>'}<button class="cta" type="button" id="checkinRehab">${p.checkins.some(k => dayKey(k.at) === dayKey(Date.now())) ? 'Update today\'s check-in' : 'Check in after today\'s session'}</button></div>
      ${lightInfo ? `<p style="margin:12px 0 0"><span class="light ${lightInfo.light}">${lightInfo.light === 'green' ? 'On track' : lightInfo.light === 'amber' ? 'Hold the load' : 'Ease off'}</span><br><span class="muted small">${esc(lightInfo.advice)}</span></p>` : ''}
    </div>
    ${SCAN.noticeHtml(scan, { phases: c.phases.length })}${scan?.review ? `<p class="muted small" id="scanReviewHold" style="margin:0">${esc(IRS.SCAN_REVIEW_TEXT[scan.reviewWhy] || '')}</p>` : ''}
    ${limNote ? `<div class="alert assess" id="limitHold"><b>${esc(limNote.title)}</b><span class="small">${esc(limNote.text)}</span><span class="small">${esc(limNote.tail)}</span>${lim.paused.length && !limNote.all ? `<span class="small muted">Paused today: ${esc(lim.paused.map(id => LIB[id]?.name || id).join(', '))}.</span>` : ''}</div>` : ''}
    ${p.paused ? `<div class="alert urgent" id="rehabPaused"><b>Programme paused</b><span class="small">${esc(p.paused.reason || 'A safety check stopped the programme.')} See your physio or doctor before doing more. They can restart it in Clinician mode.</span></div>` : ''}
    ${selfChecks.length ? `<div class="card" id="selfChecks"><span class="eyebrow">Quick checks for this phase</span>
      ${selfChecks.map(k => `<div class="self-check"><span class="small">${esc(k.label)}${k.last ? ` <span class="muted">· you said ${k.last.yes ? 'yes' : 'no'} on ${fmtDate(k.last.at)}</span>` : ''}</span><span class="yn"><button type="button" class="yes ${k.last?.yes === true ? 'on' : ''}" data-selfcheck="${esc(k.id)}" data-v="1">Yes</button><button type="button" class="no ${k.last?.yes === false ? 'on' : ''}" data-selfcheck="${esc(k.id)}" data-v="0">No</button></span></div>`).join('')}
      <p class="muted small" style="margin:8px 0 0">Answer honestly: these decide when the next phase is safe.</p></div>` : ''}
    ${clinChecks.length ? `<div class="card"><span class="eyebrow">Your clinician signs these off</span>${clinChecks.map(k => `<div class="crit ${k.signed ? 'met' : ''}"><span class="tick">${k.signed ? '✓' : ''}</span><span>${esc(k.label)}<small>${k.signed ? `Signed by ${esc(k.signed.by || 'your clinician')}` : 'In Clinician mode'}</small></span></div>`).join('')}</div>` : ''}
    <div class="card"><span class="eyebrow">To move to the next phase</span>
      <div style="margin-top:8px">${ev.items.map(i => `<div class="crit ${i.met ? 'met' : ''}"><span class="tick">${i.met ? '✓' : ''}</span><span>${esc(i.label)}<small>${esc(i.detail || '')}</small>${!i.met && i.test && ROM_TESTS[i.test]?.unit.startsWith('°') && i.test !== 'landingFPPA' ? `<span class="btn-row" style="margin-top:6px">${testGate(c, i.test, p).ok ? `<button type="button" class="ghost" data-romtest="${i.test}">Measure</button>` : ''}<button type="button" class="ghost" data-enter="${i.test}">Enter a reading</button></span>` : ''}</span></div>`).join('')}</div>
      ${block && p.phase < c.phases.length - 1 ? `<p class="muted small" style="margin:10px 0 0">${esc(block)}</p>` : ''}
      ${pgate.acting && pgate.hold && canAdvance(p, ev) && p.phase < c.phases.length - 1 ? `<p class="small" id="rhGuardHold" data-route="${esc(pgate.route || '')}" style="margin:10px 0 0">${esc(pgate.message)}</p>` : ''}
      ${mayAdvance(canAdvance(p, ev), pgate) && scanPhaseOk(scan, p.phase + 1) && !limNote && p.phase < c.phases.length - 1 ? `<button class="cta" type="button" id="nextPhase" style="margin-top:10px">Move to phase ${p.phase + 2}</button>` : ''}
      ${ev.allMet && p.phase === c.phases.length - 1 ? `<div class="alert assess" style="margin-top:10px"><b>All checks met</b><span class="small">One last check before you finish: a few questions to make sure it's safe to stop the programme.</span><button class="cta" type="button" id="dischargeBtn">Finish the programme</button></div>` : ''}
    </div>
    <details class="card fold rehab-more" id="rehabMore"${moreOpen ? ' open' : ''}><summary>Tests and scores</summary>
    <p class="muted small" style="margin:8px 0 0">${moreOpen ? 'Some of these count towards the next phase.' : 'Measurements, strength checks and scores. Your physio may ask for them; the next phase doesn\'t need them yet.'}</p>
    ${c.tests.length || ph.criteria.some(k => k.type === 'kneeTest') ? `<div class="card"><span class="eyebrow">Your measurements</span><div class="list" style="margin-top:6px">${c.tests.map(testRow).join('')}
      ${ph.criteria.some(k => k.type === 'kneeTest') ? `<div class="row"><div><b class="small">Single-leg squat knee test</b><br><span class="muted small">${p.kneeTests.length ? `L ${p.kneeTests.slice(-1)[0].L ?? '–'}° · R ${p.kneeTests.slice(-1)[0].R ?? '–'}°` : 'not tested'}</span></div><button type="button" class="ghost" id="goKneeTest">Test</button></div>` : ''}</div>
      <p class="muted small" style="margin:8px 0 0">Camera angles are estimates, not clinical measurements.</p></div>` : ''}
    ${strIds.length || dynRows.length ? `<div class="card"><span class="eyebrow">Strength checks</span><div class="list" style="margin-top:6px">${strIds.map(strRow).join('')}
      ${dynRows.map(x => `<div class="row"><div><b class="small">${esc(x.name)}</b><br><span class="muted small">L ${x.latest.L ?? '–'} · R ${x.latest.R ?? '–'} kg${x.lsi != null ? ` · ${sideWord(x.weaker)} side ${x.lsi}% of the other` : ''} · entered in clinician mode</span></div></div>`).join('')}</div>
      <p class="muted small" style="margin:8px 0 0">Angles don't show strength. Test both sides, so they can be compared.</p></div>` : ''}
    <div class="card stack"><div class="card-head" style="margin:0"><div><span class="eyebrow">How it is overall</span><div class="num" style="font-size:1.8rem;margin-top:4px">${sane ? sane.value + '%' : '–'}<small class="muted" style="font-size:.8rem"> of normal</small></div>${groc ? `<span class="muted small">Compared with the start: ${esc((GROC.find(([v]) => v === groc.value) || [, ''])[1].toLowerCase())}</span>` : ''}</div><button type="button" class="ghost" id="rateOverall">Rate it</button></div>
      ${(p.sane || []).length >= 2 ? lineChart(p.sane.map(x => x.value), { min: 0, max: 100, labels: p.sane.map(x => fmtDate(x.at)) }) : '<span class="muted small">One question, rated each week, so you and your physio can see the trend.</span>'}</div>
    ${measuresFor(c.area).length ? `<div class="card" id="outcomeCard"><span class="eyebrow">Questionnaire scores</span>
      <p class="muted small" style="margin:4px 0 0">If your physio gives you one of these forms, enter the total score here so the trend is kept.</p>
      <div class="list" style="margin-top:6px">${measuresFor(c.area).map(id => { const t = outcomeTrend(p.outcomes || [], id); return `<div class="row"><div><b class="small">${esc(OUTCOME_MEASURES[id].name)}</b><br><span class="muted small">${t ? esc(trendWords(t)) : 'no score yet'}</span></div><button type="button" class="ghost" data-outcome="${id}">Enter</button></div>`; }).join('')}</div></div>` : ''}
    ${p.findings?.length ? `<details class="card"><summary>Movement check at the start</summary><ul class="findings">${p.findings.map(f => `<li class="small">${f.goal ? '<span class="pill cam">Goal</span> ' : ''}${esc(f.text)}</li>`).join('')}</ul></details>` : ''}
    <div class="card stack"><div class="card-head" style="margin:0"><div><span class="eyebrow">Daily activities</span><div class="num" style="font-size:1.8rem;margin-top:4px">${psfsSeries.length ? psfsSeries[psfsSeries.length - 1] + '/10' : '–'}</div></div><button type="button" class="ghost" id="rerate">Re-rate</button></div>
      ${psfsSeries.length >= 2 ? lineChart(psfsSeries, { min: 0, max: 10, labels: p.psfs.map(x => fmtDate(x.at)) }) : '<span class="muted small">Your weekly check-in re-rates these, so you can see progress.</span>'}
      ${painSeries.length >= 2 ? `<span class="eyebrow">Pain during exercise (worst each day)</span>${lineChart(painSeries, { min: 0, max: 10, labels: painSeries.map((_, i) => String(i + 1)) })}` : ''}</div>
    </details>
    ${cloud || p.share?.on ? `<div class="card" id="shareCard"><div class="card-head" style="margin:0"><div><span class="eyebrow">Your physio's view</span><br><span class="small">${p.share?.on ? `Shared with your coach or physio since ${fmtDate(p.share.since ?? p.share.at)}` : 'Not shared'}</span></div><button type="button" class="ghost" id="shareBtn">${p.share?.on ? 'Change' : 'Share'}</button></div>
      <span class="muted small">${p.share?.on ? (cloud?.signedIn && S.cloud?.coach ? esc(shareStatus(p, S.rehab).text) : 'Sign in and join your coach in Settings, so it can reach them.') : ['removing', 'removed'].includes(shareStatus(p, S.rehab).state) ? esc(shareStatus(p, S.rehab).text) : 'Lets the coach or physio you joined see this programme between visits.'}</span></div>` : '' /* no server yet: hide a share that would go nowhere (comparison doc fix #14) */}
    <div class="card" id="remindCard"><div class="card-head" style="margin:0"><div><span class="eyebrow">Reminders</span><br><span class="small">${p.paused ? 'Off while the programme is paused' : esc(p.remind?.on ? remindWords(p.remind) : 'Off')}</span></div><button type="button" class="ghost" id="remindBtn"${p.paused ? ' disabled' : ''}>${p.remind?.on ? 'Change' : 'Set up'}</button></div>
      <span class="muted small">On session days, the morning after, and when the weekly check-in is due. The lock screen only says "Rehab".</span></div>
    ${imagingOn() ? '<div id="imagingCard"></div>' : ''}
    <details class="card"><summary>Programme log (${(p.notes || []).length})</summary><div class="notes">${[...(p.notes || [])].reverse().map(n => `<div class="note-row"><small>${fmtDate(n.at)}</small><span class="small">${esc(n.text)}</span></div>`).join('') || '<span class="muted small">Nothing logged yet.</span>'}</div></details>
    <details class="card"><summary>About ${esc(c.name.toLowerCase())}</summary><p class="small" style="margin:10px 0 0">${esc(c.about)}</p>
      <p class="muted small">Pain rule: up to ${limitOf(p)}/10 during exercise is OK if it settles by the next morning.</p></details>
    <details class="card" id="rehabSources"><summary>Sources</summary><p class="muted small" style="margin:10px 0 0">${esc(c.evidence)}</p>${c.classSessions ? `<ul class="muted small" style="margin:6px 0 0;padding-left:18px">${[...new Set(c.classSessions.map(x => x.src).filter(Boolean))].map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}</details>
    <div class="btn-row">${p.phase > 0 ? '<button class="ghost" type="button" id="prevPhase">Step back a phase</button>' : ''}<button class="ghost" type="button" id="endPlan">End programme</button></div>
    <p class="muted small" style="margin:0">Shred supports rehab exercise. It doesn't diagnose or treat, and no clinician reviews your answers unless one uses clinician mode with you. If symptoms get worse, or a warning sign appears, stop and get checked.</p>`;
  if (c.classSessions || c.flareVersion || c.walkingPlan) progMod().then(m => m.fillProgrammeCards(c, p));
  if (imagingOn()) IMG.mountImagingCard($('#imagingCard'), { S, persist, toast, fmtDate, area: c.area, condId: c.id, side: p.injured, member: romMember, urgentHtml: urgentHelpHtml, rerender: renderRehab });
  $('#checkinRehab').onclick = openCheckin;
  $('#sessionStop') && ($('#sessionStop').onclick = openSessionStop);
  $('#dischargeBtn') && ($('#dischargeBtn').onclick = openDischarge);
  $$('#rehabActive [data-selfcheck]').forEach(b => b.onclick = () => { try { recordSelfCheck(p, b.dataset.selfcheck, b.dataset.v === '1'); persist(); renderRehab(); if (p.paused) toast('Programme paused. See your physio or doctor before doing more.'); } catch (e) { toast(e.message); } });
  $('#morningBtn') && ($('#morningBtn').onclick = () => openMorning(pending));
  $('#reassessBtn') && ($('#reassessBtn').onclick = openReassess);
  $('#reviewAgain') && ($('#reviewAgain').onclick = () => openSafety(c, { area: c.area, screen: !!c.general }));
  $('#flagRecheck') && ($('#flagRecheck').onclick = () => openSafety(c, { area: c.area, screen: !!c.general, recheck: true }));
  $('#tfSkipDash') && ($('#tfSkipDash').onclick = () => { p.rangeCautious = true; note(p, 'Range tests skipped: cautious versions kept until you measure.'); persist(); renderRehab(); });
  if ($('#rsList')) $('#rsList').onclick = () => $('#rehabExList')?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  $('#shareReport').onclick = openReport;
  $('#clinicianBtn').onclick = openClinician;
  $('#nextPhase') && ($('#nextPhase').onclick = () => {
    // 23 Dec 2026 (acceptance journey 08): the rehab guard is asked at the moment the programme would move on. Only its
    // three protective answers act here (a stop, an open warning sign, an active restriction); whether the phase's own
    // checks are met stays with evaluatePhase above. This only ever blocks.
    let rg = null; try { const w = openWarning(S); rg = progressionGuard({ redFlag: w?.level || null, restrictions: p.paused ? [{ id: 'paused', label: 'a safety pause' }] : [], where: { timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone, lang: navigator.language } }); } catch { rg = null; }
    if (rg && ['stop', 'safety', 'restriction'].includes(rg.route)) { toast(rg.message); return renderRehab(); }
    // 25 Dec 2026 (brief 05 B1, B8): the phase's own checks and every hold are worked out again at the tap, so a button
    // drawn before a flare-up, a pause or a new scan hold cannot move the programme on.
    { let ok = false; try { const sc = scanNow(p), evNow = evaluatePhase(c, p.phase, p); ok = p.phase < c.phases.length - 1 && canAdvance(p, evNow) && scanPhaseOk(sc, p.phase + 1) && !RSTOP.rehabHolds(S, { scan: sc }).some(h => h.stop); } catch { ok = false; }
      if (!ok) { toast('The checks for the next phase are not all met now, so the phase was not changed.'); return renderRehab(); } }
    p.phase++; p.phaseStartedAt = Date.now(); note(p, `Passed phase ${p.phase} checks. Moved to phase ${p.phase + 1}: ${c.phases[p.phase].name}.`); persist(); renderRehab(); say(`Great work. Phase ${p.phase + 1}: ${c.phases[p.phase].name}.`, { id: 'phase_' + Date.now(), priority: 'high' }); });
  $('#prevPhase') && ($('#prevPhase').onclick = () => { p.phase--; p.phaseStartedAt = Date.now(); note(p, `Stepped back to phase ${p.phase + 1}.`); persist(); renderRehab(); toast('Stepped back a phase. That\'s a normal part of rehab.'); });
  // 20 Dec 2026 (QK decision F): ending stops sharing this programme from now on; what was already shared stays with the
  // coach under the same permissions unless the person ticks the box (js/rehab-share.js endShare). An open warning sign
  // is kept on the rehab record, so ending never clears it (QK decision G).
  $('#endPlan').onclick = () => openSheet(`<b id="rsheetTitle">End this programme?</b><p class="muted small" style="margin:0">Your results are kept in your history.${p.share?.on ? ' Sharing with your coach or physio stops: nothing more is sent.' : ''}${flagOpen(p.flagAck) ? ' The warning sign stays until a physio or doctor has checked it.' : ''}</p>${p.share?.on ? '<label class="check small"><input type="checkbox" id="endRemove"> Also delete the copy they already have</label>' : ''}<div class="btn-row"><button class="ghost" type="button" id="endNo">Keep going</button><button class="stop" type="button" id="endYes">End programme</button></div>`) || ($('#endNo').onclick = closeSheet, $('#endYes').onclick = () => {
    const now = Date.now(); endShare(S.rehab, p, { now, removeCopy: !!$('#endRemove')?.checked, owner: S.ownerUid || cloud?.uid || null });
    if (flagOpen(p.flagAck) && !flagOpen(S.rehab.warning)) recordWarning(S.rehab, p.flagAck.level, p.flagAck.hits, { now: p.flagAck.at, where: 'start' });
    S.rehab.history.push({ ...p, endedAt: now }); S.rehab.active = null; syncJointUrgent(S, now); persist(); closeSheet(); renderRehab(); renderToday(); if (cloud?.signedIn) syncNow(); });
  $('#rerate').onclick = openReassess;
  $('#goKneeTest') && ($('#goKneeTest').onclick = () => { tab('gait'); $('[data-test=sls]').click(); });
  $$('#rehabActive [data-romtest]').forEach(b => b.onclick = () => startRomTest(b.dataset.romtest));
  $$('#rehabActive [data-anatrehab]').forEach(b => b.onclick = () => openAnat({ feature: 'rehab', joint: areaJointOf(c.area), side: p.injured === 'L' || p.injured === 'R' ? p.injured : 'L' }));
  $$('#rehabActive [data-strength]').forEach(b => b.onclick = () => openStrength(b.dataset.strength));
  $('#rateOverall').onclick = () => openRating();
  $$('#rehabActive [data-outcome]').forEach(b => b.onclick = () => openOutcome(b.dataset.outcome));
  $$('#rehabActive [data-enter]').forEach(b => b.onclick = () => openReading(b.dataset.enter));
  $('#remindBtn').onclick = openRemind;
  $('#measureWait') && ($('#measureWait').onclick = () => { const el = $('#rehabActive .crit:not(.met)'); el?.scrollIntoView({ block: 'center', behavior: 'smooth' }); el?.classList.add('flash'); setTimeout(() => el?.classList.remove('flash'), 1600); });
  $('#shareBtn') && ($('#shareBtn').onclick = openShare);
  // 22 Dec 2026 (five-star, rehab): js/rehab-now-ui.js puts the hold first, holds the exercise rows under a stop, and adds
  // sessions by week, the dated trend and the why lines. It reads this screen's own list and saves nothing.
  REHABNOW.mountRehabNow($('#rehabActive'), { S, scan, review, flagOpen: flagOpen(p.flagAck), list: rng.list, changes: rng.changes, flare: flareOn(S, p), save: saveFile, fileName: () => exportName(rehabRecord(p, S.profile), 'csv').replace(/\.csv$/, '') });
  // 25 Dec 2026 (Injury & Recovery brief §01, care helper): the one daily card. js/ir-daily-ui.js re-heads the session
  // card drawn above (same ids) or names the single next step; whether Start may show is asked of js/rehab-stop.js and
  // today's decision again. Switch: irDailyCard (js/launch-flags.js). Off: this screen as it was.
  if (launchFlag('irDailyCard')) { try { IRD.mountDaily($('#rehabActive'), { S, cond: c, list: rng.list, firstTest: !!firstTest, morningDue: !!pending, weeklyDue: due, doneToday: p.checkins.some(k => dayKey(k.at) === dayKey(Date.now())), week: rehabWeek(p), limit: limitOf(p), scan, gate: gateNow(), may: DEC.mayDo('start-rehab'), unmet: ev.items.filter(i => !i.advisory && !i.met).map(i => i.label), lang: S.food?.lang, multi: launchFlag('irEpisodes'), openSheet, closeSheet, persist, rerender: renderRehab, toast, safety: () => openSafety(c, { area: c.area, screen: !!c.general }), stop: openSessionStop }); } catch (e) { console.warn('daily card', e); } }
  syncRehabReminders();
}

// Share with the physio (gap #6, js/rehab-share.js). Consent is asked here, in words, and logged.
function openShare() {
  const p = plan(), on = !!p.share?.on;
  openSheet(`<div><span class="eyebrow">Your physio's view</span><h2 class="display h2" id="rsheetTitle" style="margin-top:6px;font-size:1.3rem">${on ? 'Stop sharing?' : 'Share this programme?'}</h2>
    <p class="muted small" style="margin:6px 0 0">${on ? 'Your coach or physio will no longer see it. The copy on the server is deleted the next time the app syncs. Your programme stays on this phone.'
      : 'The coach or physio you joined in Settings will see this programme: your injury, phase, every measurement and how it was taken, check-ins, pain ratings, questionnaire scores, warning-sign pauses, the programme log, and your symptom diary and joint map if you keep them (never your medicines). It is stored on the app\'s server, and only they and you can read it. You can stop at any time.'}</p></div>
    <div class="btn-row"><button class="ghost" type="button" id="shNo">${on ? 'Keep sharing' : 'Not now'}</button><button class="${on ? 'stop' : 'cta'}" type="button" id="shYes">${on ? 'Stop sharing' : 'I agree, share it'}</button></div>`);
  $('#shNo').onclick = closeSheet;
  $('#shYes').onclick = () => { decideShare(S.rehab, p, !on, { owner: S.ownerUid || cloud?.uid || null }); persist(); /* latest decision wins, revisioned (19 Dec 2026, follow-up Phase 3) */ closeSheet(); renderRehab(); toast(on ? 'Sharing stopped' : 'Shared with your coach or physio'); if (cloud?.signedIn) syncNow(); };
}

const METHOD_LABEL = { camera: 'camera', sensor: 'phone on limb', clinician: 'clinician goniometer', entered: 'entered by you' };

// A reading typed in (gap #10): from a physio's goniometer note, when the camera or phone can't measure it.
// It counts where camera readings count; the stricter checks still need the phone on the limb or the clinician.
function openReading(test) {
  const p = plan(), d = ROM_TESTS[test];
  openSheet(`<div><span class="eyebrow">Enter a reading</span><h2 class="display h2" id="rsheetTitle" style="margin-top:6px;font-size:1.3rem">${esc(d.name)}</h2>
    <p class="muted small" style="margin:6px 0 0">Use a reading your physio took, in degrees (${esc(d.unit)}). It's saved as entered by you, not measured by the app.</p></div>
    <label class="field">Degrees<input id="rdVal" type="number" inputmode="decimal" min="-30" max="200" step="1"></label>
    <div class="btn-row" role="group" aria-label="Side"><button type="button" class="mchip ${p.injured === 'L' ? 'on' : ''}" data-rdside="L" aria-pressed="${p.injured === 'L'}">Left</button><button type="button" class="mchip ${p.injured === 'R' ? 'on' : ''}" data-rdside="R" aria-pressed="${p.injured === 'R'}">Right</button></div>
    <button class="cta" type="button" id="rdSave">Save</button><p class="note" id="rdMsg"></p>`);
  let side = p.injured || null;
  $$('[data-rdside]').forEach(b => b.onclick = () => { side = b.dataset.rdside; $$('[data-rdside]').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); });
  $('#rdSave').onclick = () => {
    try { recordReading(p, { test, value: $('#rdVal').value, side, method: 'entered', name: d.name }); } catch (e) { $('#rdMsg').textContent = plainError(e.message); return; }
    persist(); closeSheet(); renderRehab(); toast(`${d.name}: saved`);
  };
}

// Rehab reminders (gap #7, js/rehab-remind.js). The patient picks the days and the time; the app does the rest.
function openRemind() {
  const p = plan(), cur = p.remind?.on ? p.remind : { days: remindDefaultDays(p.sessionsPerWeek || 3), time: '18:00' };
  let days = new Set(cur.days);
  openSheet(`<div><span class="eyebrow">Reminders</span><h2 class="display h2" id="rsheetTitle" style="margin-top:6px;font-size:1.3rem">When do you do your exercises?</h2>
    <p class="muted small" style="margin:6px 0 0">The app reminds you on these days, asks how it feels the next morning, and tells you when the weekly check-in is due.</p></div>
    <div class="btn-row" role="group" aria-label="Days">${[1, 2, 3, 4, 5, 6, 0].map(d => `<button type="button" class="mchip ${days.has(d) ? 'on' : ''}" data-rmday="${d}" aria-pressed="${days.has(d)}">${WEEKDAYS[d]}</button>`).join('')}</div>
    <label class="field">Time<input id="rmTime" type="time" value="${esc(cur.time)}"></label>
    <button class="cta" type="button" id="rmSave">Save reminders</button>${p.remind?.on ? '<button class="ghost" type="button" id="rmOff">Turn reminders off</button>' : ''}<p class="note" id="rmMsg"></p>`);
  $$('[data-rmday]').forEach(b => b.onclick = () => { const d = +b.dataset.rmday; days.has(d) ? days.delete(d) : days.add(d); b.classList.toggle('on', days.has(d)); b.setAttribute('aria-pressed', days.has(d)); });
  $('#rmSave').onclick = async () => {
    const v = validRemind({ days: [...days], time: $('#rmTime').value });
    if (!v.ok) { $('#rmMsg').textContent = v.why; return; }
    p.remind = { on: true, ...v.value }; note(p, `Reminders on: ${remindWords(p.remind)}.`);
    persist(); closeSheet(); renderRehab();
    const ok = await askNotifyPermission();
    toast(ok ? `Reminders: ${remindWords(p.remind)}` : 'Saved. Notifications are off for Shred, so turn them on in Settings to get the reminders.');
  };
  $('#rmOff') && ($('#rmOff').onclick = () => { p.remind = { ...p.remind, on: false }; note(p, 'Reminders off.'); persist(); closeSheet(); renderRehab(); toast('Reminders off'); });
}
async function askNotifyPermission() {
  const LN = globalThis.Capacitor?.isNativePlatform?.() && globalThis.Capacitor.Plugins?.LocalNotifications;
  try {
    if (LN) { let perm = await LN.checkPermissions(); if (perm.display === 'prompt' || perm.display === 'prompt-with-rationale') perm = await LN.requestPermissions(); syncRehabReminders(true); return perm.display === 'granted'; }
    if (!('Notification' in window)) return false;
    if (Notification.permission === 'default') await Notification.requestPermission();
    return Notification.permission === 'granted';
  } catch { return false; }
}
// iPhone: replace the scheduled rehab notifications whenever the list changes (a pause, discharge or end clears them).
let remindSig = null;
async function syncRehabReminders(force = false) {
  const LN = globalThis.Capacitor?.isNativePlatform?.() && globalThis.Capacitor.Plugins?.LocalNotifications; if (!LN) return;
  const list = rehabSchedule(S), sig = JSON.stringify(list.map(r => [r.id, r.at])); // 23 Dec 2026 (Codex P6): [] when notifications are "Off", so the pending ones are cancelled below
  if (!force && sig === remindSig) return;
  try {
    await LN.cancel({ notifications: Array.from({ length: REMIND_MAX }, (_, i) => ({ id: REMIND_ID_BASE + i })) });
    if (!list.length) { remindSig = sig; return; }
    if ((await LN.checkPermissions()).display !== 'granted') return; // try again next time: notifications may be turned on in Settings
    await LN.schedule({ notifications: list.map(r => ({ id: r.id, ...LNX.lockText(r), schedule: { at: new Date(r.at) } })) });
    remindSig = sig; // only once scheduled, so a failure is retried
  } catch (e) { console.warn('rehab reminders', e); }
}
// Web: while the app is open, show the rehab reminder that has fallen due.
async function checkRehabReminder() {
  if (globalThis.Capacitor?.isNativePlatform?.() || !('Notification' in window) || Notification.permission !== 'granted') return;
  const shown = S.rehab?.remindShown || [];
  const r = rehabAlertNow(S); if (!r) return; // 23 Dec 2026 (Codex P6): reads the notification preference and quiet hours
  try {
    const reg = await navigator.serviceWorker?.getRegistration?.();
    const t = LNX.lockText(r); reg ? reg.showNotification(t.title, { body: t.body, icon: 'icons/icon-192.png', tag: 'qk-rehab' }) : new Notification(t.title, { body: t.body, tag: 'qk-rehab' });
  } catch {}
  S.rehab.remindShown = [...shown, `${r.kind}:${r.at}`].slice(-20); persist();
}
setInterval(checkRehabReminder, 5 * 60e3); document.addEventListener('visibilitychange', () => { if (!document.hidden) checkRehabReminder(); });
// Brain booster and combine re-test reminders (js/localnotify.js, comparison doc 2026-12-06 fix #6). Sukoon, the
// nutrition check-in and period tracking schedule their own from calm.js, food.js and cycle/ui.js.
async function syncFeatureReminders() {
  if (wiping) return; // "Delete all my data" is running
  const off = notifyLevel(S) === 'off' || motivate.optionalHeld(S); // a chosen pause holds these too (decision I, 20 Dec 2026)
  const lists = { brain: LNX.brainPlan(speedProgram(S.brain?.drills || []), { off }), combine: LNX.combinePlan(S.combine, { off }), report: reportReminders(S, Date.now(), { off }) };
  let changed = false;
  for (const [ch, items] of Object.entries(lists)) {
    await LNX.syncChannel(ch, items);
    const shown = S.remindShown?.[ch] || [], next = await LNX.showDue(ch, items, shown);
    if (next !== shown) { (S.remindShown ||= {})[ch] = next; changed = true; }
  }
  if (changed) persist();
}
setTimeout(syncFeatureReminders, 2500); setInterval(syncFeatureReminders, 5 * 60e3);
document.addEventListener('visibilitychange', () => { if (!document.hidden) syncFeatureReminders(); });
// iPhone: tapping a reminder opens its screen (the url in its extra, e.g. ./?tab=calm). Before this a tap only opened the app.
try {
  const ln = globalThis.Capacitor?.isNativePlatform?.() && globalThis.Capacitor.Plugins?.LocalNotifications;
  ln?.addListener?.('localNotificationActionPerformed', a => {
    const t = new URLSearchParams(String(a?.notification?.extra?.url || '').split('?')[1] || '').get('tab');
    if (t && document.getElementById(t)?.classList.contains('screen') && (S.profile?.name || S.profile?.signedUp)) { $('#welcome').hidden = true; tab(t, 'link'); }
  });
} catch (e) { console.warn('reminder taps', e); }

// Questionnaire total from a form the physio gave (js/outcomes.js). The app never shows the form itself.
function openOutcome(id, who = null) {
  const p = plan(), m = OUTCOME_MEASURES[id];
  openSheet(`<div><span class="eyebrow">Questionnaire score</span><h2 class="display h2" id="rsheetTitle" style="margin-top:6px;font-size:1.3rem">${esc(m.name)}</h2>
    <p class="muted small" style="margin:6px 0 0">Enter the total from the completed form (${m.min}–${m.max}, ${m.better === 'higher' ? 'higher is better' : 'lower is better'}).</p></div>
    <label class="field">Total score<input id="omVal" type="number" inputmode="decimal" min="${m.min}" max="${m.max}" step="${m.step}"></label>
    <button class="cta" type="button" id="omSave">Save</button><p class="note" id="omMsg"></p>`);
  $('#omSave').onclick = () => {
    try { recordOutcome(p, id, $('#omVal').value, who || 'self'); } catch (e) { $('#omMsg').textContent = plainError(e.message); return; }
    persist(); closeSheet(); renderRehab(); toast(`${m.name}: saved`);
  };
}

// Strength checks: reps the person counts, or holds the app times. One side at a time.
function openStrength(id) {
  if (rehabStopGuard()) return; // 25 Dec 2026 (requirement 11)
  { const rp = S.rehab?.active, g = rp && COND[rp.cond] ? testGate(COND[rp.cond], id, rp) : { ok: true }; if (!g.ok) return toast(g.why); }
  const t = STRENGTH_TESTS[id], p = plan();
  let side = p.injured || 'L', timer = null, startAt = 0, secs = 0;
  openSheet(`<div><span class="eyebrow">Strength check</span><h2 class="display h2" id="rsheetTitle" style="margin-top:6px;font-size:1.3rem">${esc(t.name)}</h2></div>
    <ol class="steps"><li>${esc(t.how)}</li><li>Stop if pain goes above ${limitOf(p)}/10. Test your other side too.</li><li>Skip this check if your physio has told you not to load this area yet, or if you had surgery recently and haven't been cleared.</li></ol>
    ${t.sides === false ? '' : choice('stSide', 'Which side?', [['L', `Left${p.injured === 'L' ? ' (injured)' : ''}`], ['R', `Right${p.injured === 'R' ? ' (injured)' : ''}`]], side)}
    ${t.kind === 'hold' ? `<div class="num" id="stClock" style="font-size:2.6rem">0 s</div><button class="cta" type="button" id="stTimer">Start timer</button>`
      : `<label class="field">${t.kind === 'reps' || !t.kind ? 'Reps done with good control' : `${{ distance: 'Distance', weight: 'Weight', time: 'Time', score: 'Your number' }[t.kind] || 'Value'}${t.unit ? ` (${esc(t.unit)})` : ''}`}<input id="stReps" type="number" inputmode="decimal" min="0" max="${t.kind === 'reps' || !t.kind ? 200 : 100000}" step="${t.kind === 'time' || t.kind === 'weight' ? 0.1 : 1}"></label>`}
    <button class="${t.kind === 'hold' ? 'ghost' : 'cta'}" type="button" id="stSave">Save</button><p class="note" id="stMsg"></p>`);
  bindChoices($('#rsheetBody'));
  const tick = () => { secs = Math.round((performance.now() - startAt) / 1000); if ($('#stClock')) $('#stClock').textContent = secs + ' s'; else clearInterval(timer); };
  $('#stTimer') && ($('#stTimer').onclick = () => {
    if (timer) { clearInterval(timer); timer = null; tick(); $('#stTimer').textContent = 'Start again'; say(`${secs} seconds.`, { id: 'st_' + Date.now(), priority: 'high' }); return; }
    startAt = performance.now(); secs = 0; timer = setInterval(tick, 250); $('#stTimer').textContent = 'Stop'; say('Go.', { id: 'st_go_' + Date.now(), priority: 'high' });
  });
  $('#stSave').onclick = () => {
    if (timer) { clearInterval(timer); timer = null; tick(); }
    const raw = $('#stReps')?.value, v = t.kind === 'hold' ? secs : (t.kind === 'time' || t.kind === 'weight' ? Math.round(+raw * 10) / 10 : Math.round(+raw));
    const zeroOk = t.kind === 'score' && raw !== '' && raw != null;
    if (!(v > 0) && !(zeroOk && v === 0)) { $('#stMsg').textContent = t.kind === 'hold' ? 'Time a hold first.' : t.kind === 'reps' || !t.kind ? 'Enter how many reps you did.' : 'Enter the number first.'; return; }
    if (t.sides === false) {
      (p.strength ||= []).push({ at: Date.now(), test: id, value: v, method: 'self' });
      note(p, `${t.name}: ${v} ${t.unit}.`);
      persist(); closeSheet(); renderRehab(); toast(`${t.name}: ${v} ${t.unit}`); return;
    }
    side = choiceOf('stSide') || side;
    (p.strength ||= []).push({ at: Date.now(), test: id, [side]: v, method: 'self' });
    note(p, `${t.name} (${sideWord(side)}): ${v} ${t.unit}.`);
    persist(); closeSheet(); renderRehab(); toast(`${t.name}, ${sideWord(side)}: ${v} ${t.unit}`);
  };
}

// One overall rating (SANE, % of normal) and, after the first week, how it compares with the start (GROC).
function openRating() { return IRF.openRating();
}

// One check-in per day: a second one updates today's record (the evaluator also keeps the worst of the day).
function openCheckin() {
  const p = plan(), c = condOf(p), today = p.checkins.find(k => dayKey(k.at) === dayKey(Date.now()));
  // 25 Dec 2026 (Injury & Recovery brief §01, care helper): no answer is selected for the member; they tap a number each. Off with irDailyCard: the sliders.
  const irPick = launchFlag('irDailyCard');
  openSheet(`<div><span class="eyebrow">Session check-in</span><h2 class="display h2" id="rsheetTitle" style="margin-top:6px;font-size:1.3rem">How did it feel?</h2>
    <p class="muted small" style="margin:6px 0 0">0 = no pain, 10 = worst imaginable. Your limit is ${limitOf(p)}/10.${today ? ' This updates today\'s check-in.' : ''}</p></div>
    ${irPick ? IRD.pick('pd', 'Highest pain during the exercises') + IRD.pick('pa', 'Pain now, after the session') : slider('pd', 'Highest pain during the exercises', today?.during ?? 2) + slider('pa', 'Pain now, after the session', today?.after ?? 2)}
    <button class="cta" type="button" id="saveCheckin">Save</button>`);
  irPick ? IRD.bindPicks($('#rsheetBody'), ['pd', 'pa'], $('#saveCheckin')) : bindSliders(['pd', 'pa']);
  $('#saveCheckin').onclick = () => {
    if (irPick && IRD.unpicked($('#rsheetBody'), ['pd', 'pa'])) return;
    const during = +$('#pd').value, after = +$('#pa').value;
    // Keep the worst of the day: an update can't erase a flare-up already reported today.
    const k = today ? Object.assign(today, { at: Date.now(), during: Math.max(today.during, during), after: Math.max(today.after ?? 0, after) }) : { at: Date.now(), during, after, nextMorning: null };
    if (!today) p.checkins.push(k);
    const l = painLight({ ...k, usualMorning: p.usualMorning }, limitOf(p));
    if (l.light === 'red') note(p, `Flare-up: pain ${k.during}/10 during exercise.`);
    if (needsReview(c, p)) note(p, 'Second flare-up in a row: physio review advised, progression paused.');
    persist(); closeSheet(); renderRehab();
    say(l.light === 'green' ? 'Good session. Pain stayed within your limit. The app will ask how it feels tomorrow morning.' : l.light === 'amber' ? 'A little over your limit. Keep the same load next time and see how it settles.' : 'That was too much today. Next session, ease off: fewer sets or a smaller range.', { id: 'ck_' + Date.now(), priority: 'high' });
  };
}
function openMorning(k) {
  const p = plan();
  const irPick = launchFlag('irDailyCard'); // 25 Dec 2026 (care helper): no preselected answer, as in openCheckin
  openSheet(`<h2 class="display h2" id="rsheetTitle" style="font-size:1.3rem">This morning</h2>${irPick ? IRD.pick('pm', 'Pain or stiffness right now') : slider('pm', 'Pain or stiffness right now', p.usualMorning ?? 2)}<button class="cta" type="button" id="saveMorning">Save</button>`);
  irPick ? IRD.bindPicks($('#rsheetBody'), ['pm'], $('#saveMorning')) : bindSliders(['pm']);
  $('#saveMorning').onclick = () => {
    if (irPick && IRD.unpicked($('#rsheetBody'), ['pm'])) return;
    k.nextMorning = +$('#pm').value;
    const l = painLight({ ...k, usualMorning: p.usualMorning }, limitOf(p));
    if (l.light === 'red') note(p, `Worse the next morning (${k.nextMorning}/10 against a usual ${p.usualMorning}/10).`);
    persist(); closeSheet(); renderRehab();
    say(l.light === 'red' ? 'It\'s more irritated than usual this morning, so go lighter today.' : 'It settled well. Yesterday\'s load looks about right.', { id: 'mn_' + Date.now(), priority: 'high' });
  };
}

// "Stop: something feels wrong" during a session (rehab.js SESSION_STOP). Any yes pauses the programme until a clinician
// restarts it; all no just ends today's session with advice.
// 25 Dec 2026 (brief 04 B): the stop, weekly and finish forms live in js/ir-safety-forms.js. Nothing is chosen for the
// person, the answers are Yes / No / Not sure, an emergency "yes" acts at once, and stopping is recorded on opening.
function openSessionStop() { return IRF.openSessionStop(); }

// Discharge screen (rehab.js dischargeResult): warning signs, then 4 readiness questions, before the programme is marked done.
function openDischarge() { return IRF.openDischarge(); }

// Weekly check-in: recheck the warning signs that can appear during rehab, then re-rate activities.
function openReassess() { return IRF.openReassess(); }

// 6. Clinician mode: the physio's own PIN, on this phone, at a visit. Every change is logged under their name.
function openClinician() {
  const rec = S.rehab.clinician;
  if (!rec) {
    openSheet(`<div><span class="eyebrow">Clinician mode</span><h2 class="display h2" id="rsheetTitle" style="margin-top:6px;font-size:1.3rem">Set up clinician access</h2>
      <p class="muted small" style="margin:6px 0 0">For the physiotherapist or doctor treating you, at a visit. They choose the PIN, not you. Every change they make is logged under their name and shown on your report.</p></div>
      <label class="field">Clinician's name<input id="cName" autocomplete="off"></label>
      <label class="field">Profession<select id="cRole"><option>Physiotherapist</option><option>Doctor</option><option>Other clinician</option></select></label>
      <label class="field">PIN (4–8 digits)<input id="cPin" type="password" inputmode="numeric" autocomplete="off"></label>
      <label class="field">PIN again<input id="cPin2" type="password" inputmode="numeric" autocomplete="off"></label>
      <button class="cta" type="button" id="cSave">Save and open</button><p class="note" id="cMsg"></p>`);
    $('#cSave').onclick = async () => {
      if ($('#cPin').value !== $('#cPin2').value) { $('#cMsg').textContent = 'The PINs don\'t match.'; return; }
      try {
        const r = await clinicianSetup({ name: $('#cName').value, role: $('#cRole').value, pin: $('#cPin').value });
        S.rehab.clinician = r;
        if (plan()) note(plan(), `Clinician access set up: ${clinicianWords(r)}.`);
        persist(); openClinicianPanel(r);
      } catch (e) { $('#cMsg').textContent = plainError(e.message); }
    };
    return;
  }
  openSheet(`<div><span class="eyebrow">Clinician mode</span><h2 class="display h2" id="rsheetTitle" style="margin-top:6px;font-size:1.3rem">${esc(rec.name)}</h2><p class="muted small" style="margin:6px 0 0">${esc(rec.role)}</p></div>
    <label class="field">PIN<input id="cPin" type="password" inputmode="numeric" autocomplete="off"></label>
    <button class="cta" type="button" id="cOpen">Open</button><p class="note" id="cMsg"></p>
    <button class="linkbtn" type="button" id="cReset">Different clinician, or forgot the PIN? Reset access</button>`);
  $('#cOpen').onclick = async () => {
    const r = await verifyPin(rec, $('#cPin').value); persist();
    if (r.ok) return openClinicianPanel(rec);
    $('#cMsg').textContent = r.lockedFor ? `Too many wrong PINs. Try again in ${Math.ceil(r.lockedFor / 60e3)} minutes.` : `Wrong PIN. ${r.triesLeft} ${r.triesLeft === 1 ? 'try' : 'tries'} left.`;
  };
  $('#cReset').onclick = () => {
    openSheet(`<b id="rsheetTitle">Reset clinician access?</b><p class="muted small" style="margin:0">The clinician will need to set it up again. The reset is recorded in your programme log and on your report.</p><div class="btn-row"><button class="ghost" type="button" id="crNo">Cancel</button><button class="stop" type="button" id="crYes">Reset</button></div>`);
    $('#crNo').onclick = openClinician;
    $('#crYes').onclick = () => { S.rehab.clinician = null; if (plan()) note(plan(), 'Clinician access was reset on this phone.'); persist(); renderRehab(); openClinician(); };
  };
}

function openClinicianPanel(rec, msg = '') {
  const p = plan();
  if (!p) {
    // 20 Dec 2026 (QK decision G): with no programme running, an open warning sign can still be checked here, by name.
    const w = flagOpen(S.rehab?.warning) ? S.rehab.warning : null;
    openSheet(`<p id="rsheetTitle" class="small">Clinician access is set up for ${esc(rec.name)}. Start a programme first, then open clinician mode from it.</p>${msg ? `<p class="note" style="margin:0;color:var(--good)">${esc(msg)}</p>` : ''}
      ${w ? `<div class="cl-block"><b class="small">Warning sign reported on ${esc(fmtDate(w.at))}</b><span class="muted small">${esc((w.hits || []).join(' '))} Mark it only after you have checked it. Training and step challenges stay off until then.</span><button class="ghost" type="button" id="clFlag">Warning sign checked</button></div>` : ''}
      <button class="cta" type="button" id="clDone">Close</button>`);
    $('#clDone').onclick = closeSheet;
    $('#clFlag') && ($('#clFlag').onclick = () => { const r = resolveWarning(S.rehab, 'clinician', { by: `${rec.name}${rec.role ? ` (${rec.role})` : ''}` }); syncJointUrgent(S, Date.now()); persist(); renderRehab(); renderToday(); openClinicianPanel(rec, r.ok ? 'Warning sign marked checked.' : 'Nothing to update.'); });
    return;
  }
  const c = condOf(p), who = { name: rec.name, role: rec.role };
  const degTests = p.tests.map((t, i) => ({ t, i })).filter(({ t }) => ROM_TESTS[t.test]?.unit.startsWith('°') && t.test !== 'landingFPPA').slice(-10).reverse();
  const study = agreement(p.validation || []);
  const opts = CONDITIONS.filter(x => !x.general).map(x => `<option value="${x.id}" ${x.id === p.cond ? 'selected' : ''}>${esc(x.area)} · ${esc(x.name)}</option>`).join('');
  openSheet(`<div><span class="eyebrow">Clinician mode · ${esc(rec.name)}</span><h2 class="display h2" id="rsheetTitle" style="margin-top:6px;font-size:1.3rem">${esc(c.name)}</h2>
      <p class="muted small" style="margin:6px 0 0">Phase ${p.phase + 1} of ${c.phases.length} · ${p.diagnosed ? (p.confirmedBy ? `confirmed by ${esc(p.confirmedBy)}` : 'patient reports a diagnosis') : 'not confirmed'}${p.injured ? ` · ${sideWord(p.injured)} side` : ''}. Changes are logged under your name.</p></div>
    ${msg ? `<p class="note" style="margin:0;color:var(--good)">${esc(msg)}</p>` : ''}
    <div class="cl-block"><b class="small">Confirm the diagnosis</b><select id="clCond" aria-label="Diagnosis">${c.general ? `<option value="" selected>Choose…</option>` : ''}${opts}</select><button class="ghost" type="button" id="clDx">Confirm and switch programme</button></div>
    ${c.needsDate ? `<div class="cl-block"><b class="small">Surgery or injury date</b>${choice('clDateKind', 'Date of', [['surgery', 'Surgery'], ['injury', 'Injury']], p.surgeryAt != null || p.postOp ? 'surgery' : 'injury')}<input type="date" id="clDate" aria-label="Date" max="${localDay()}"><button class="ghost" type="button" id="clDateSave">Save date</button></div>` : ''}
    <div class="cl-block"><b class="small">Set the phase</b><select id="clPhase" aria-label="Phase">${c.phases.map((ph, i) => `<option value="${i}" ${i === p.phase ? 'selected' : ''}>Phase ${i + 1}: ${esc(ph.name)}</option>`).join('')}</select><input id="clReason" placeholder="Reason (required)" aria-label="Reason"><button class="ghost" type="button" id="clPh">Set phase</button></div>
    <div class="cl-block"><b class="small">Dose and pain limit</b>${choice('clDose', 'Dose', [['gentle', 'Gentle'], ['standard', 'Standard']], p.doseLevel || 'standard')}<label class="field">Pain limit during exercise (0–10)<input id="clLimit" type="number" min="0" max="10" value="${limitOf(p)}"></label><button class="ghost" type="button" id="clDoseSave">Save dose</button></div>
    <div class="cl-block">${choice('clAppr', 'Phase changes', [['0', 'Patient moves on when checks are met'], ['1', 'Need my approval']], p.requireApproval ? '1' : '0')}<button class="ghost" type="button" id="clApprSave">Save</button></div>
    ${(() => { // 25 Dec 2026 (Injury & Recovery brief 04 B): a surgeon-led or approval-only programme is finished with the clinician's approval
      const cc = condOf(p); if (!cc || p.phase !== cc.phases.length - 1 || p.paused) return '';
      const done = p.finishApproval?.phase === p.phase;
      return `<div class="cl-block" id="clFinishBlock"><span class="small">${done ? `Finishing approved by ${esc(p.finishApproval.by)}.` : 'Last phase: approve finishing, once its checks are met.'}</span>${done ? '' : '<button class="ghost" type="button" id="clFinish">Approve finishing</button>'}</div>`; })()}
    <div class="cl-block"><b class="small">Dynamometer reading (kg)</b><select id="clDynG" aria-label="Muscle group">${Object.entries(DYNAMOMETER_GROUPS).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join('')}</select>
      <div class="btn-row"><label class="field">Left<input id="clDynL" type="number" inputmode="decimal" min="0" step="0.1"></label><label class="field">Right<input id="clDynR" type="number" inputmode="decimal" min="0" step="0.1"></label></div><button class="ghost" type="button" id="clDynSave">Save reading</button></div>
    ${degTests.length ? `<div class="cl-block"><b class="small">Compare with your goniometer</b><span class="muted small">Measure the same movement straight after the app did, and enter your reading, to compare the two for this patient.</span>
      <select id="clValT" aria-label="App measurement">${degTests.map(({ t, i }) => `<option value="${i}">${esc(ROM_TESTS[t.test]?.name || t.test)}${t.side ? ` (${sideWord(t.side)})` : ''}: ${t.value ?? `L ${t.L} · R ${t.R}`}° · ${t.method === 'sensor' ? 'phone' : 'camera'} · ${fmtDate(t.at)}</option>`).join('')}</select>
      ${choice('clValS', 'Side (for two-sided results)', [['', 'As recorded'], ['L', 'Left'], ['R', 'Right']], '')}
      <label class="field">Goniometer reading (°)<input id="clValRef" type="number" inputmode="decimal" step="1"></label><button class="ghost" type="button" id="clValSave">Save pair</button>${(p.validation || []).length ? '<button class="ghost" type="button" id="clValCsv">Export the pairs (CSV) for the accuracy study</button>' : ''}
      ${study.n >= AGREEMENT_MIN_PAIRS ? `<span class="small">Pairs for this patient: ${study.n}. Average difference ${study.bias}° (app minus goniometer); 95% of differences between ${study.loaLow}° and ${study.loaHigh}°; average difference ignoring direction ${study.mae}°. A small number of readings: this is not a test of the app's accuracy.</span>` : study.n ? `<span class="small">Pairs for this patient: ${study.n}. A summary appears after ${AGREEMENT_MIN_PAIRS} pairs.</span>` : ''}</div>` : ''}
    ${measuresFor(c.area).length ? `<div class="cl-block"><b class="small">Questionnaire score (from your licensed form)</b><select id="clOm" aria-label="Questionnaire">${measuresFor(c.area).map(id => `<option value="${id}">${esc(OUTCOME_MEASURES[id].name)} · ${OUTCOME_MEASURES[id].min}–${OUTCOME_MEASURES[id].max}</option>`).join('')}</select>
      <label class="field">Total score<input id="clOmVal" type="number" inputmode="decimal"></label><button class="ghost" type="button" id="clOmSave">Save score</button></div>` : ''}
    ${c.tests.length ? `<div class="cl-block"><b class="small">Joint angle (your goniometer)</b><select id="clRomT" aria-label="Measurement">${c.tests.map(t => `<option value="${t}">${esc(ROM_TESTS[t].name)}</option>`).join('')}</select>
      <div class="btn-row"><select id="clRomS" aria-label="Side"><option value="L"${p.injured === 'L' ? ' selected' : ''}>Left</option><option value="R"${p.injured === 'R' ? ' selected' : ''}>Right</option></select><label class="field">Degrees<input id="clRomV" type="number" inputmode="decimal" step="1"></label></div><button class="ghost" type="button" id="clRomSave">Save angle</button></div>` : ''}
    ${imagingOn() ? SCAN.clinicianBlockHtml(S.rehab.imaging || [], fmtDate) : ''}
    ${flagOpen(p.flagAck) || flagOpen(S.rehab?.warning) ? `<div class="cl-block"><b class="small">${flagOpen(p.flagAck) ? 'Warning sign reported at the start' : 'Warning sign reported'}</b><span class="muted small">Mark it only after you have checked it. Training and step challenges stay off until then.</span><button class="ghost" type="button" id="clFlag">Warning sign checked</button></div>` : ''}
    <div class="cl-block"><b class="small">Note</b><textarea id="clNote" rows="3" aria-label="Note"></textarea><button class="ghost" type="button" id="clNoteSave">Add note</button></div>
    <p class="note" id="clMsg"></p>
    <button class="cta" type="button" id="clDone">Close clinician mode</button>`);
  bindChoices($('#rsheetBody'));
  const act = (a, done) => { try { applyClinician(p, a, who); persist(); renderRehab(); openClinicianPanel(rec, done); } catch (e) { $('#clMsg').textContent = plainError(e.message); } };
  $('#clDx').onclick = () => { const v = $('#clCond').value; if (!v) { $('#clMsg').textContent = 'Choose a diagnosis first.'; return; } act({ type: 'diagnose', cond: v }, 'Diagnosis confirmed. Programme switched to phase 1.'); };
  $('#clDateSave') && ($('#clDateSave').onclick = () => { const v = $('#clDate').value; if (!v) { $('#clMsg').textContent = 'Pick a date.'; return; } const at = new Date(v + 'T12:00').getTime(); act(choiceOf('clDateKind') === 'surgery' ? { type: 'dates', surgeryAt: at } : { type: 'dates', injuryAt: at }, 'Date saved.'); });
  $('#clPh').onclick = () => act({ type: 'setPhase', phase: +$('#clPhase').value, reason: $('#clReason').value }, 'Phase set.');
  $('#clDoseSave').onclick = () => act({ type: 'dose', doseLevel: choiceOf('clDose'), painLimit: +$('#clLimit').value }, 'Dose saved.');
  $('#clApprSave').onclick = () => act({ type: 'requireApproval', on: choiceOf('clAppr') === '1' }, 'Saved.');
  $('#clFinish') && ($('#clFinish').onclick = () => act({ type: 'approveFinish' }, 'Saved.'));
  $('#clFlag') && ($('#clFlag').onclick = () => { const by = `${rec.name}${rec.role ? ` (${rec.role})` : ''}`, r1 = resolveFlag(p, 'clinician', { by }), r2 = resolveWarning(S.rehab, 'clinician', { by }), r = { ok: r1.ok || r2.ok }; syncJointUrgent(S, Date.now()); persist(); renderRehab(); renderToday(); openClinicianPanel(rec, r.ok ? 'Warning sign marked checked.' : 'Nothing to update.'); });
  $('#clNoteSave').onclick = () => act({ type: 'note', text: $('#clNote').value }, 'Note added.');
  SCAN.bindClinicianBlock($('#rsheetBody'), { S, persist, who, note: t => note(p, t), done: m => { renderRehab(); openClinicianPanel(rec, m); }, fail: m => { $('#clMsg').textContent = m; } });
  $('#clValCsv') && ($('#clValCsv').onclick = () => saveFile(`shred-accuracy-pairs-${new Date().toISOString().slice(0, 10)}.csv`, agreementCsv(p.validation), 'text/csv'));
  $('#clRomSave') && ($('#clRomSave').onclick = () => act({ type: 'rom', test: $('#clRomT').value, name: ROM_TESTS[$('#clRomT').value]?.name, side: $('#clRomS').value, value: $('#clRomV').value }, 'Angle saved.'));
  $('#clOmSave') && ($('#clOmSave').onclick = () => act({ type: 'outcome', id: $('#clOm').value, value: $('#clOmVal').value }, 'Score saved.'));
  $('#clDynSave').onclick = () => act({ type: 'dynamometer', group: $('#clDynG').value, L: $('#clDynL').value, R: $('#clDynR').value }, 'Dynamometer reading saved.');
  $('#clValSave') && ($('#clValSave').onclick = () => {
    act({ type: 'goniometer', index: +$('#clValT').value, side: choiceOf('clValS') || null, ref: $('#clValRef').value }, 'Pair saved.');
  });
  $('#clDone').onclick = closeSheet;
}

// 7. Report to share with a physio before or at a visit.
const rpDate = at => new Date(at).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
function reportHtml(d) {
  const status = d.diagnosed ? (d.confirmedBy ? `marked confirmed in clinician mode as "${esc(d.confirmedBy)}"; the app can't verify who entered this` : 'patient reports a diagnosis') : d.screened ? 'from the movement check, no diagnosis' : d.general ? 'no diagnosis, no movement check yet' : 'picked by the patient, not confirmed';
  return `<div class="report"><h3>Rehab progress report${d.name ? ` · ${esc(d.name)}` : ''}</h3><p class="small muted">${rpDate(d.generatedAt)}</p>
    <table class="rp"><tr><th>Programme</th><td>${esc(d.condition)} (${status})</td></tr>
      <tr><th>Phase</th><td>${d.phase} of ${d.phases}: ${esc(d.phaseName)}</td></tr>
      <tr><th>Started</th><td>${rpDate(d.startedAt)}${d.surgeryAt ? ` · surgery ${rpDate(d.surgeryAt)}` : d.injuryAt ? ` · injury ${rpDate(d.injuryAt)}` : ''}</td></tr>
      <tr><th>Side</th><td>${d.injured ? sideWord(d.injured) : 'both / not a limb'}</td></tr>
      <tr><th>Pain limit</th><td>${d.painLimit}/10 · ${d.doseLevel} dose${d.requireApproval ? ' · phase changes need clinician approval' : ''}</td></tr></table>
    ${d.findings.length ? `<h4>Movement check at the start</h4><ul>${d.findings.map(f => `<li>${esc(f.text)}</li>`).join('')}</ul>` : ''}
    ${d.measurements.length ? `<h4>Measurements</h4><table class="rp"><tr><th>Test</th><th>First</th><th>Latest</th><th>Other side</th><th>Approx. % of other side</th><th>Method</th></tr>${d.measurements.map(m => `<tr><td>${esc(m.name)}${m.side ? ` (${sideWord(m.side)})` : ''}</td><td>${m.first}${esc(m.unit)}</td><td>${m.latest}${esc(m.unit)}${m.change ? `<br><small>${m.change.real ? 'bigger than the app\'s working margin' : `within the app\'s working margin (±${m.change.band}°)`}</small>` : ''}</td><td>${m.other ?? '–'}${m.other != null ? esc(m.unit) : ''}</td><td>${m.lsi != null ? m.lsi + '%' : '–'}</td><td>${(m.methods || ['camera']).map(x => (x === 'sensor' ? 'phone on limb' : 'camera')).join(' + ')}</td></tr>`).join('')}</table>` : ''}
    ${d.strength?.length ? `<h4>Strength</h4><table class="rp"><tr><th>Check</th><th>Left</th><th>Right</th><th>Side to side</th><th>Source</th></tr>${d.strength.map(x => `<tr><td>${esc(x.name)}</td><td>${x.latest.L ?? '–'} ${esc(x.unit)}</td><td>${x.latest.R ?? '–'} ${esc(x.unit)}</td><td>${x.lsi != null ? `${sideWord(x.weaker)} side ${x.lsi}% of the other` : '–'}</td><td>${x.method === 'dynamometer' ? 'clinician mode' : 'patient'}</td></tr>`).join('')}</table>` : ''}
    ${d.sane || d.groc != null ? `<h4>Patient's own rating</h4><p>${d.sane ? `${d.sane.first}% → ${d.sane.latest}% of normal (SANE)` : ''}${d.groc != null ? `${d.sane ? ' · ' : ''}compared with the start: ${esc(grocLabel(d.groc).toLowerCase())}` : ''}</p>` : ''}
    ${d.clinicians?.length ? `<h4>Clinicians who used clinician mode</h4><ul class="findings">${d.clinicians.map(x => `<li class="small">${esc(clinicianWords(x))}</li>`).join('')}</ul>` : ''}
    ${d.outcomes?.length ? `<h4>Outcome questionnaires (total scores)</h4><table class="rp"><tr><th>Measure</th><th>First → latest</th><th>Latest entered by</th></tr>${d.outcomes.map(t => `<tr><td>${esc(t.name)}</td><td>${esc(trendWords(t))}</td><td>${t.latestBy === 'clinician' ? 'clinician mode' : 'patient'}</td></tr>`).join('')}</table>` : ''}
    ${d.accuracy?.n ? `<h4>App vs goniometer (this patient)</h4><p>${d.accuracy.n} readings · average difference ${d.accuracy.bias}° · 95% of differences between ${d.accuracy.loaLow}° and ${d.accuracy.loaHigh}°. Readings on one person only; not a test of the app's accuracy.</p>` : ''}
    ${d.painDays.length ? `<h4>Pain during exercise, last ${d.painDays.length} session days</h4><p>${d.painDays.map(x => x.during).join(' · ')} (0–10) · flare-ups so far: ${d.flareUps}</p>` : ''}
    ${d.psfs ? `<h4>Daily activities (0–10)</h4><p>${d.psfs.first} → ${d.psfs.latest}${d.psfs.activities.length ? ` · ${esc(d.psfs.activities.join(', '))}` : ''}</p>` : ''}
    ${d.notes.length ? `<h4>Programme log</h4><ul>${d.notes.map(n => `<li>${rpDate(n.at)}: ${esc(n.text)}</li>`).join('')}</ul>` : ''}
    <p class="small muted">${esc(REPORT_DISCLAIMER)}</p></div>`;
}
// Save a text file: the share sheet where it can take files (iPhone), else a download.
async function saveFile(name, text, type) {
  const file = typeof File === 'function' ? new File([text], name, { type }) : null;
  try { if (file && navigator.canShare?.({ files: [file] })) return await navigator.share({ files: [file], title: name }); } catch (e) { if (e.name === 'AbortError') return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name;
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

function openReport(rp = plan()) { // 22 Dec 2026 (five-star, rehab): also opens an ended programme (js/rehab-now-ui.js mountPast); adds the dated rows and sessions by week
  if (!rp || !COND[rp.cond] || rp instanceof Event) rp = plan(); if (!rp) return;
  const d = reportData(rp, S.profile), text = [reportText(d), REHABNOW.recordText(rp)].filter(Boolean).join('\n\n'), html = reportHtml(d) + REHABNOW.recordHtml(rp);
  $('#reportPrint').innerHTML = html;
  openSheet(`<div><span class="eyebrow">Share with your physio</span><h2 class="display h2" id="rsheetTitle" style="margin-top:6px;font-size:1.3rem">Progress report</h2>
    <p class="muted small" style="margin:6px 0 0">Send it before a visit, or show it on your phone. It holds your name, injury and results, so only share it with people you choose.</p></div>
    <div class="report-preview">${html}</div>
    <div class="btn-row"><button class="cta" type="button" id="rpShare">Share as text</button><button class="ghost" type="button" id="rpPrint">Print or save as PDF</button></div>
    <div class="btn-row"><button class="ghost" type="button" id="rpCsv">Export data (CSV)</button><button class="ghost" type="button" id="rpJson">Export everything (JSON)</button></div>
    <div class="btn-row"><button class="ghost" type="button" id="rpTrend">Pain and function by date (CSV)</button></div>
    <p class="muted small" style="margin:0">For your physio's own system: every measurement, check-in, score and log entry, with how and by whom it was recorded.</p><p class="note" id="rpMsg"></p>`);
  $('#rpCsv').onclick = () => { const r = rehabRecord(rp, S.profile); saveFile(exportName(r, 'csv'), recordCsv(r), 'text/csv'); };
  $('#rpTrend').onclick = () => saveFile(exportName(rehabRecord(rp, S.profile), 'csv').replace(/\.csv$/, '-by-date.csv'), REHABNOW.trendCsv(rp), 'text/csv');
  $('#rpJson').onclick = () => { const r = rehabRecord(rp, S.profile); saveFile(exportName(r, 'json'), JSON.stringify(r, null, 2), 'application/json'); };
  $('#rpShare').onclick = async () => {
    try {
      if (navigator.share) await navigator.share({ title: 'Rehab progress report', text });
      else { await navigator.clipboard.writeText(text); $('#rpMsg').textContent = 'Copied. Paste it into a message to your physio.'; }
    } catch (e) { if (e.name !== 'AbortError') $('#rpMsg').textContent = 'Sharing didn\'t work on this device. Use Print or save as PDF.'; }
  };
  $('#rpPrint').onclick = () => { document.body.classList.add('printing-report'); window.print(); setTimeout(() => document.body.classList.remove('printing-report'), 1000); };
}

// 8. Camera measurement tests. For a one-sided injury, the person states which side is being tested,
// because only the injured side's results can pass a phase check.
/** 26 Dec 2026 (Longevity brief, section 04): the same chair counter for the private Longevity check. The count goes back
 *  to that screen only: it is not written to a rehab programme, and no picture or recording is kept. */
const privateChairCount = (id, done) => startRomTest(id, { camera: true, done });
function startRomTest(id, { camera = false, done = null } = {}) {
  if (rehabStopGuard()) return; // 25 Dec 2026 (requirement 11)
  { const rp = S.rehab?.active, g = rp && COND[rp.cond] ? testGate(COND[rp.cond], id, rp) : { ok: true }; if (!g.ok) return toast(g.why); }
  const d = ROM_TESTS[id], p = plan(), sensor = !!SENSOR_TESTS[id] && !camera;
  if (IRC.testHeld(S, id)) return toast(IRC.HELD_TEST); // 25 Dec 2026: a reported limit holds the matching check, however good the range
  // 25 Dec 2026 (Injury & Recovery brief): every one-sided test states its side, so the side the camera sees can be
  // checked against it. Was: asked only with an injured side or for some tests; the rest took whichever side was seen.
  const askSide = !d.bothSides && !d.midline;
  let side = p?.injured || 'L';
  const go = (source, file) => {
    const req = romRequest(p ? 'plan' : 'free', id, askSide ? side : null, source === 'file' ? 'file' : 'camera'); if (!req) return;
    closeSheet();
    TEST.rom = { secs: d.secs, label: d.name, minFps: 20, view: d.view, viewOf: d.viewOf || null, intro: () => d.how, romId: id, side: askSide ? side : null, req, done };
    startLive(source === 'file' ? { mode: 'rom', source: 'file', file } : { mode: 'rom', source: 'camera' });
  };
  openSheet(`<div><span class="eyebrow">Measurement</span><h2 class="display h2" id="rsheetTitle" style="margin-top:6px;font-size:1.3rem">${esc(d.name)}</h2></div>
    ${d.measures ? `<p class="muted small" style="margin:0">${esc(d.measures)}</p>` : ''}
    <ol class="steps"><li>${esc(d.how)}</li>${d.sensorOnly ? '' : `<li>Recording lasts ${d.secs} seconds and starts after a countdown.</li>`}${d.view === 'side' && askSide ? '<li>Put the side you are testing nearest the camera.</li>' : ''}</ol>
    ${askSide ? choice('romSide', 'Which side are you testing?', [['L', `Left${p?.injured === 'L' ? ' (injured)' : ''}`], ['R', `Right${p?.injured === 'R' ? ' (injured)' : ''}`]], side) : ''}
    ${sensor ? `<button class="cta" type="button" id="romSensor">Measure with the phone on your ${SENSOR_TESTS[id].where}</button>` : ''}
    ${d.sensorOnly ? '<p class="muted small" style="margin:0">The camera can\'t see this movement, so it\'s measured with the phone on the limb.</p>' : `<button class="${sensor ? 'ghost' : 'cta'}" type="button" data-side="go">${sensor ? 'Use the camera' : 'Start'}</button>
    <label class="ghost">Upload a video instead<input type="file" id="romFile" accept="video/*" hidden></label>
    <p class="muted small" style="margin:0">Camera angles are estimates, not clinical measurements.</p>`}`);
  bindChoices($('#rsheetBody'));
  const readSide = () => { if (askSide) side = choiceOf('romSide') || side; };
  $('#romSensor') && ($('#romSensor').onclick = () => { readSide(); openSensorRunner({ id, side: askSide ? side : null }); });
  if (d.sensorOnly) return;
  $('#rsheetBody [data-side]').onclick = () => { readSide(); go('camera'); };
  $('#romFile').onchange = e => { const f = e.target.files[0]; if (!f) return; readSide(); go('file', f); };
}

async function finishRom(frames, q, pose = null) {
  const cfg = TEST.rom, d = ROM_TESTS[cfg.romId], p = plan();
  if (!romStill(cfg, 'inference')) { frames.length = 0; return; } // cancelled, timed out, backgrounded, or the programme changed: nothing is read
  const mPerPx = scaleFromHeight(frames.slice(0, 20), (S.profile.heightCm || 0) / 100);
  const r = await runRomTest(cfg.romId, frames, { mPerPx, side: cfg.side });
  frames.length = 0; // the frames are not needed after the reading: nothing of the recording is kept
  if (!romStill(cfg, 'save')) return; // the app moved on while the reading was worked out: it is not written anywhere
  tab('rehab');
  // 25 Dec 2026 (Injury & Recovery brief, section 05): ONE capture check (js/rehab.js cameraCaptureOK). Was:
  // `q.score < 40 || !r.ok`, which took a number from a recording whose own check had failed (q.ok false at 50/100)
  // or whose tracking grade was fair or poor. Anything short of a good recording is "record it again": it is not
  // stored, and it is never pain, "unable" or a low reading.
  const bad = !IRC.cameraCaptureOK({ romId: cfg.romId, side: cfg.side }, d, q, r);
  // The check's skeleton for the 3D view (anatomyViewer, off): memory only, keyed by test and side, never saved.
  if (!bad && pose) keepRomPose(cfg.romId, cfg.side || r.side || null, pose, d.view);
  if (cfg.done) { if (!bad) IRC.endCapture(cfg.req.attemptId); else IRC.cancelCapture(cfg.req?.attemptId, 'retry'); tab('longevity'); return cfg.done(bad ? { ok: false } : { ok: true, value: r.value }); }
  const msg = bad ? IRC.retryWords({ romId: cfg.romId, side: cfg.side }, d, q, r) : '';
  if (bad) IRC.cancelCapture(cfg.req?.attemptId, 'retry'); // this take is over; a new one gets its own request
  // During the movement check, results go into the check, and the next test follows.
  if (cfg.intake && S.rehab.intake) {
    if (bad) { say('The camera couldn\'t measure that one.', { id: 'rom_fail_' + Date.now(), priority: 'high' }); return openScreenRunner(`The camera couldn't measure that: ${msg} If the camera was the problem, start it again. If the movement itself was too hard, say so below: that's useful too.`); }
    return storeRom(cfg, r, q.score);
  }
  if (bad) {
    say('The camera couldn\'t measure that one.', { id: 'rom_fail_' + Date.now(), priority: 'high' });
    // Without a programme this used to be a toast only, with no way forward (QK, 2026-12-09). Now: what went wrong,
    // how to set up the camera for this test, and buttons to try again or upload a video.
    if (!p) {
      openSheet(`<div><span class="eyebrow">Measurement</span><h2 class="display h2" id="rsheetTitle" style="margin-top:6px;font-size:1.3rem">${esc(d.name)}: not measured</h2>
        <p class="muted small" style="margin:6px 0 0">${esc(msg)}</p></div>
        <p class="small" style="margin:0"><b>Next:</b> set the camera up like this, then try again. ${esc(d.how)}</p>
        <button class="cta" type="button" id="rfAgain">Try again</button>
        <button class="ghost" type="button" id="rfDone">Not now</button>`);
      $('#rfAgain').onclick = () => startRomTest(cfg.romId);
      $('#rfDone').onclick = () => closeSheet();
      return;
    }
    openSheet(`<div><span class="eyebrow">Measurement</span><h2 class="display h2" id="rsheetTitle" style="margin-top:6px;font-size:1.3rem">${esc(d.name)}: not measured</h2>
      <p class="muted small" style="margin:6px 0 0">${esc(msg)}</p></div>
      <p class="small" style="margin:0">Was it the camera, or the movement?</p>
      <button class="cta" type="button" id="rfAgain">Camera: try again</button>
      <div class="btn-row"><button class="ghost" type="button" id="rfPain">Too painful</button><button class="ghost" type="button" id="rfCant">Couldn't do it</button></div>`);
    $('#rfAgain').onclick = () => startRomTest(cfg.romId);
    const log = why => { note(p, `${d.name}${cfg.side ? ` (${sideWord(cfg.side)})` : ''}: ${why}.`); persist(); closeSheet(); renderRehab(); toast('Noted in your programme log. If a movement is newly too painful, ease off and repeat the safety check. If it keeps happening, see a physio.'); };
    $('#rfPain').onclick = () => log('too painful to do');
    $('#rfCant').onclick = () => log('couldn\'t do the movement');
    return;
  }
  storeRom(cfg, r, q.score);
}

// Save one measurement, from the camera or the phone sensor, into the movement check or the programme.
function storeRom(cfg, r, quality) {
  const d = ROM_TESTS[cfg.romId], p = plan();
  // 25 Dec 2026 (Injury & Recovery brief): no request, or one that is no longer in force, writes nothing. The check runs
  // here too because the phone-on-limb path and a late callback both end in this function.
  if (!romStill(cfg, 'save')) return;
  IRC.endCapture(cfg.req.attemptId); // one request, one record: a replay of the same callback is refused
  // level: the camera's good / fair / poor label; only a good one may add correctives (js/measure-quality.js, 14 Dec 2026).
  // view, protocol, device and take: so a later reading is only compared with one taken the same way.
  const rec = { at: Date.now(), test: cfg.romId, side: cfg.side || r.side || null, value: r.value, L: r.L, R: r.R, quality, ...(r.quality?.level ? { level: r.quality.level } : {}), method: r.method || 'camera',
    view: cfg.req.view, protocol: cfg.req.protocol, model: cfg.req.model, take: cfg.req.attemptId, ...(cfg.req.method === 'file' ? { source: 'file' } : {}),
    ...(r.trials?.length ? { trials: r.trials } : {}), ...(r.spread != null ? { spread: r.spread } : {}), ...(r.pastStraightNote ? { pastStraight: r.pastStraight } : {}) };
  const unsure = [r.issues?.[0], practiceNote(r.quality)].filter(Boolean).join(' ');
  if (cfg.intake && S.rehab.intake) {
    const ik = S.rehab.intake; ik.results.push(rec); ik.idx++; persist();
    say(`${d.name}: done.`, { id: 'rom_' + Date.now(), priority: 'high' });
    if (r.pastStraightNote || unsure) toast([r.pastStraightNote, unsure].filter(Boolean).join(' '));
    return openScreenRunner();
  }
  const val = r.value != null ? `${r.value}${d.unit === '°' ? ' degrees' : ' ' + d.unit}` : `left ${r.L}, right ${r.R}`;
  let rangeMsg = '';
  if (p) {
    const prev = [...p.tests].reverse().find(t => t.test === rec.test && (t.side || null) === rec.side && t.value != null);
    const c = COND[p.cond], before = RANGE_RULES[rec.test] && c ? rangeProfile(c, p.tests, { injured: p.injured }) : null;
    p.tests.push(rec);
    if (before) { // Re-testing updates the plan: say what came back or went out (js/rehab-range.js).
      const d = rangeDiff(phaseExercises(c, p.phase, { ...p, noImpact: noImpactNow() }), before, rangeProfile(c, p.tests, { injured: p.injured }));
      rangeMsg = d.back.length ? `Back in your plan: ${d.back.join(', ')}.` : d.out.length ? `Swapped for your range: ${d.out.join(', ')} for now.` : '';
      // A reading close to the line does not bring fuller versions back (js/ir-range-hold.js): say so, plainly.
      if (!rangeMsg) { const held = rangeProfile(c, p.tests, { injured: p.injured }).find(x => x.test === rec.test)?.held; if (held && held !== true) rangeMsg = IRC.heldLine([held], RANGE_RULES[rec.test].name); }
      if (rangeMsg) note(p, `Range update. ${rangeMsg}`);
    }
    const ch = prev && rec.value != null && d.unit.startsWith('°') ? realChange(rec.test, prev, rec) : null;
    note(p, `${d.name}: ${val}${rec.side ? ` (${sideWord(rec.side)})` : ''}${rec.method === 'sensor' ? ', phone on limb' : ', camera'}${ch ? (ch.real ? `; changed ${ch.change > 0 ? '+' : ''}${ch.change}°` : `; ${Math.abs(ch.change)}° from last time, too small for the app to count as a change (working margin ±${ch.band}°, not yet tested)`) : ''}.`);
    persist(); renderRehab();
  }
  say(`${d.name}: ${val}.`, { id: 'rom_' + Date.now(), priority: 'high' });
  romDoneSheet(cfg, r, unsure, rangeMsg);
}

/** After a measurement: the result, and one clear next step (the next test in the programme, or back to it). */
function romDoneSheet(cfg, r, unsure = '', rangeMsg = '') {
  const d = ROM_TESTS[cfg.romId], p = plan(), c = p && COND[p.cond];
  const shown = r.value != null ? `${r.value}${d.unit === '°' ? '°' : ' ' + d.unit}` : `Left ${r.L ?? '–'}${d.unit === '°' ? '°' : ''} · right ${r.R ?? '–'}${d.unit === '°' ? '°' : ''}`;
  const list = c?.tests || [], at = list.indexOf(cfg.romId), next = at >= 0 ? list.slice(at + 1).find(t => ROM_TESTS[t]) : null;
  const k3d = `${cfg.romId}|${cfg.side || r.side || ''}`, has3d = moveFlag('anatomyViewer') && romPoses.has(k3d);
  openSheet(`<div><span class="eyebrow">Measurement saved</span><h2 class="display h2" id="rsheetTitle" style="margin-top:6px;font-size:1.3rem">${esc(d.name)}: about ${esc(shown)}</h2>
      <p class="muted small" style="margin:6px 0 0">${esc(d.norm ? 'Typical: ' + d.norm + '. ' : '')}Camera angles are estimates, not clinical measurements.${unsure ? ' ' + esc(unsure) : ''}</p></div>
    ${r.pastStraightNote ? `<p class="small" style="margin:0" id="pastStraightMsg">${esc(r.pastStraightNote)}</p>` : ''}
    ${rangeMsg ? `<p class="small" style="margin:0" id="rangeMsg"><b>Your plan:</b> ${esc(rangeMsg)}</p>` : ''}
    <p class="small" style="margin:0"><b>Next:</b> ${next ? `measure ${esc(ROM_TESTS[next].name.toLowerCase())}.` : p ? 'carry on with today\'s exercises in your programme. Measure again in about a week to see the trend.' : 'measure again in about a week, at the same time of day, to see the trend.'}</p>
    ${has3d ? '<button class="ghost" type="button" id="rd3d" aria-expanded="false">View in 3D</button><div id="rd3dBox" hidden></div>' : ''}
    ${next ? `<button class="cta" type="button" id="rdNext">Next: ${esc(ROM_TESTS[next].name)}</button>` : ''}
    <button class="${next ? 'ghost' : 'cta'}" type="button" id="rdDone">${p ? 'Back to my programme' : 'Done'}</button>`);
  $('#rd3d') && ($('#rd3d').onclick = () => { $('#rd3d').hidden = true; $('#rd3d').setAttribute('aria-expanded', 'true');
    mountRomView($('#rd3dBox'), k3d, { test: cfg.romId, side: cfg.side || r.side || null, value: r.value, method: r.method || 'camera', ...(r.quality?.level ? { level: r.quality.level } : {}) }).catch(() => { $('#rd3dBox').textContent = 'The 3D view could not open. Your result is saved.'; }); });
  $('#rdNext') && ($('#rdNext').onclick = () => { dropRomPoses(); startRomTest(next); });
  $('#rdDone').onclick = () => { dropRomPoses(); closeSheet(); if (p) renderRehab(); };
}

// 8b. Phone on the limb: the phone's motion sensor used as an inclinometer. Published studies favour it over a
// single camera for knee angles, so it's offered first; the app makes no accuracy claim until its own study is run.
function openSensorRunner({ id, side = null, intake = false }) {
  if (rehabStopGuard()) return; // 25 Dec 2026 (requirement 11)
  if (IRC.testHeld(S, id, { kind: intake ? 'intake' : null })) return toast(IRC.HELD_TEST);
  const sensorReq = romRequest(intake ? 'intake' : plan() ? 'plan' : 'free', id, side, 'sensor'); if (!sensorReq) return;
  const t = SENSOR_TESTS[id], d = ROM_TESTS[id], n = t.steps.length;
  let tries = [], cur = [], tryIdx = 0, stepIdx = 0, samples = [], stop = null, armed = true, stepAt = 0, gotSample = false;
  const where = t.where === 'leg' ? 'leg' : 'arm';
  openSheet(`<div><span class="eyebrow">Measurement · phone on your ${where}</span><h2 class="display h2" id="rsheetTitle" style="margin-top:6px;font-size:1.3rem">${esc(t.name)}${side ? ` · ${sideWord(side)}` : ''}</h2>
      <p class="muted small" style="margin:6px 0 0">The phone's motion sensor estimates the angle from how the phone tilts. You do it ${TRIES} times and the middle result is kept. Hold the phone flat against the limb, screen facing out. It buzzes when it has a steady reading.</p></div>
    <div class="careplan sensor-box"><span class="eyebrow" id="snTry">Try 1 of ${TRIES} · position 1 of ${n}</span><p class="small" id="snStep" style="margin:0">${esc(t.steps[0].say)}</p>
      <div class="num" id="snLive" style="font-size:2.6rem;margin-top:4px" aria-live="off">–</div><span class="muted small" id="snStatus" aria-live="polite">Tap start when you're in position.</span></div>
    <button class="cta" type="button" id="snGo">Start</button>
    <div class="btn-row"><button class="ghost" type="button" id="snCam">Use the camera instead</button>${intake ? '<button class="ghost" type="button" id="snPain">Too painful</button><button class="ghost" type="button" id="snCant">Can\'t get into position</button>' : ''}</div>
    <p class="muted small" style="margin:0">Only move as far as is comfortable. Phone readings are estimates, not clinical measurements.</p>`);
  const end = () => { stop?.(); stop = null; };
  const showStep = () => {
    $('#snTry').textContent = `Try ${tryIdx + 1} of ${TRIES} · position ${stepIdx + 1} of ${n}`;
    $('#snStep').textContent = t.steps[stepIdx].say; stepAt = performance.now();
    say(t.steps[stepIdx].say, { id: `sn_${id}_${tryIdx}_${stepIdx}`, priority: 'high' });
  };
  const done = () => {
    end();
    const r = sensorResult(id, tries);
    if (!r.ok) { $('#snStatus').textContent = r.issues[0]; return; }
    closeSheet();
    storeRom({ romId: id, side, intake, req: sensorReq }, { ...r, side }, 100);
  };
  const onSample = smp => {
    if (!$('#snLive')) return end(); // sheet closed
    gotSample = true; samples.push(smp);
    while (samples.length && samples[0].t < smp.t - 2500) samples.shift();
    const live = stepIdx > 0 ? angleBetween(cur[0], smp) : n === 1 ? tiltFromVertical(smp) : null;
    $('#snLive').textContent = live == null ? 'Hold still' : Math.round(live) + '°';
    // After a reading, wait until the phone has clearly been moved before taking the next one.
    if (!armed) { if (isMoving(samples)) { armed = true; $('#snStatus').textContent = 'Moving. Get into position and hold still.'; } return; }
    const st = steadyReading(samples);
    if (!st || smp.t - stepAt < 1500) return;
    cur.push(st); armed = false;
    navigator.vibrate?.(80);
    stepIdx++;
    if (stepIdx === n) {
      tries.push(cur); cur = []; stepIdx = 0; tryIdx++;
      const last = sensorResult(id, [tries[tries.length - 1]]);
      $('#snStatus').textContent = `Try ${tryIdx}: ${last.ok ? last.value + '°' : 'no reading'}.${tryIdx < TRIES ? ' Relax, then do it again.' : ''}`;
      if (tryIdx === TRIES) return done();
    } else $('#snStatus').textContent = 'Got it.';
    showStep();
  };
  $('#snGo').onclick = async () => {
    try { stop = await listenGravity(onSample); }
    catch (e) { $('#snStatus').textContent = e.message === 'sensor_denied' ? 'Motion access was not allowed. Allow it in your browser settings, or use the camera.' : 'This device has no motion sensor. Use the camera instead.'; return; }
    $('#snGo').hidden = true; showStep();
    setTimeout(() => { if (!gotSample && $('#snStatus')) { end(); $('#snStatus').textContent = 'No motion sensor readings came through. On a laptop, use the camera instead.'; $('#snGo').hidden = false; } }, 2000);
  };
  $('#snCam').onclick = () => { end(); intake ? openScreenRunner() : startRomTest(id, { camera: true }); };
  if (intake) {
    const skip = reason => { end(); const ik = S.rehab.intake; ik.results.push({ at: Date.now(), test: id, side, skipped: true, reason }); ik.idx++; persist(); openScreenRunner(); };
    $('#snPain').onclick = () => skip('pain');
    $('#snCant').onclick = () => skip('cant');
  }
}

function renderRehabToday() {
  const p = plan(), el = $('#rehabToday'); el.hidden = true; if (!p) return; // the next-step card covers rehab now
  const c = condOf(p), ev = evaluatePhase(c, p.phase, p), due = Date.now() >= nextReassess(p);
  el.innerHTML = `<span class="eyebrow" style="color:var(--good)">Rehab · phase ${p.phase + 1} of ${c.phases.length}</span><b>${esc(c.name)}</b><span class="muted small">${c.phases[p.phase].exercises.length} exercises today · ${ev.items.filter(i => i.met).length}/${ev.items.length} phase checks met${due ? ' · weekly check-in due' : ''}</span>`;
  el.onclick = () => tab('rehab');
}

/* ---------- Readiness and training load ---------- */
S.readiness ||= []; S.loads ||= [];
if (R1.migrateCheckins(S, dayKey) || 'checkinLog' in S) persist(); // one readiness store (js/readyone.js)
if (mergeJumps(S)) persist(); // one jump list for jump readiness and the Combine (js/jumps.js)
initHealthUI({ S, persist: () => persist(), toast: m => toast(m), onChange: () => { renderReady(); try { renderHero(); } catch (e) { console.warn('outside workouts redraw', e); } } });
try { initWearCloud({ S, persist: () => persist(), toast: m => toast(m), cfg: WEAR, onChange: () => renderReady() }); } catch (e) { console.warn('wear cloud', e); }
const todayCheck = () => S.readiness.find(c => dayKey(c.at) === dayKey(Date.now()));
function renderReady() {
  const c = todayCheck(), hist = S.readiness.filter(x => x !== c);
  const jr = jumpDayReadiness(S.jumps, Date.now());
  const rk = S.rehab?.active?.checkins?.slice(-1)[0];
  const rl = rk ? painLight({ ...rk, usualMorning: S.rehab.active.usualMorning }, COND[S.rehab.active.cond]?.painLimit).light : null;
  const band = bandToday(S); // Apple Health / Health Connect (js/health.js)
  const recArgs = readyArgs(c);
  const rec = recommendToday(recArgs);
  // A part-answered check-in with nothing else pointing either way gives no level (js/load.js recommendToday).
  const lvl = recLevel(rec);
  const card = $('#readyCard'); card.className = 'card stack ' + (c ? (lvl || '') + ' answered' : '');
  $('#readyChange').hidden = !c;
  $('#readyResult').hidden = !c;
  $$('[data-feel]').forEach(b => b.classList.toggle('on', !!c && c.feel === b.dataset.feel));
  $('#readyTitle').textContent = c ? rec.title : '';
  { const sc = c ? readiness(withBandSleep(c, band), hist, { rhr: band.rhr }).score : null; $('#readyScore').textContent = sc == null ? '' : sc + '/100'; }
  // The easier session her check-in points to: offered here, applied only on her tap (readyHeld above).
  { const h = readyHeld(), box = $('#readyOffer'), acc = acceptedToday(S, todayKey()) && !(S.checkin?.day === todayKey()) && !!h.apply;
    if (box) { box.hidden = !c || !(h.offer || acc);
      $('#readyOfferText').textContent = h.offer ? 'Your check-in points to an easier day. Your plan stays as written unless you choose an easier session. Today only.' : acc ? 'Easier session set for today only. ' + (h.apply.note || '') : '';
      $('#readyEasier').hidden = !h.offer; $('#readyEasierUndo').hidden = !acc; } }
  { const bh = bandHTML(band) || healthEmptyHTML(S), el = $('#readyBand'); el.innerHTML = bh; el.hidden = !bh; }
  // Today's camera HRV and alertness test, compared with the client's own normal, add to the reasons.
  const vn = vitalNotes(S.vitals, Date.now()).map(n => n.text);
  $('#readyReasons').innerHTML = c ? [...rec.reasons, ...vn].map(r => '<li>' + esc(r) + '</li>').join('') : '';
  // 22 Dec 2026 (QK decision): only full answers count for the weekly Recovery, so the link says so. A one-tap answer
  // today keeps the invitation to answer all four; a full answer can be changed.
  $('#morningCheck').textContent = c?.partial ? 'Answer the rest (all four count for your weekly Recovery)' : c && !R1.isEstimate(c) ? 'Change your answers' : 'Answer all four questions (counts for your weekly Recovery)';
  { const hb = $('#readyHrv'); if (hb) hb.hidden = !hrvDueThisMorning(S.vitals || []); }
  try { morningFlowUI.render(); } catch { /* drawn again once the flow is set up */ }
  // Without a check-in, Health alone can only say "go lighter" (never a recovery day).
  { const al = c ? appliedLevel(recArgs, rec) : null; renderNext(al ? al : band.lighter ? 'adjust' : null); }
}
function recLevel(rec) { return rec.incomplete && rec.level === 'go' ? null : rec.level; }
// The level that may change Home's next step and the day's gates (one-phone brief §5, 22 Dec 2026). The card above
// always shows the advice from her check-in. The step itself follows her check-in only after her tap (S.readyOffer) or
// her own "I'm tired" in a workout. Until then it follows whatever else is known: the watch, a jump test, training
// load, rehab pain. Those are worked out by asking the same question without the check-in.
function appliedLevel(args, rec = recommendToday(args)) {
  if (!args.check || acceptedToday(S, todayKey()) || S.checkin?.day === todayKey()) return recLevel(rec);
  const base = recommendToday({ ...args, check: null }).level, rank = { go: 0, adjust: 1, recover: 2 };
  return rank[base] < rank[rec.level] ? (rec.incomplete && base === 'go' ? null : base) : recLevel(rec);
}
{ const redraw = () => { renderReady(); try { renderToday(); } catch (e) { console.warn('today redraw', e); } };
  const e1 = $('#readyEasier'), e2 = $('#readyEasierUndo');
  if (e1) e1.onclick = () => { S.readyOffer = { day: todayKey(), at: Date.now(), via: 'home' }; persist(); redraw(); toast('Easier session set for today only. Tap Undo to go back to your plan.'); };
  if (e2) e2.onclick = () => { delete S.readyOffer; persist(); redraw(); toast('Undone. Today goes back to your plan.'); }; }
$('#readyHrv') && ($('#readyHrv').onclick = () => morningHrv().then(() => renderReady()));
$('#readyChange').onclick = () => { $('#readyCard').classList.remove('answered'); $('#readyChange').hidden = true; };

/* ---------- Weather for an outdoor session (js/weather.js) ---------- */
function wxToday(venue) {
  const k = dayKey(Date.now()); venue ??= S.dayBrainPrefs?.outdoor?.[k];
  return WX.sessionTemp({ fc: S.weather, dateKey: k, time: S.plan?.time, venue, now: Date.now(), place: prayerOpts() }); // forecast must be for this place (review R5)
}
if (S.prefs?.weather) WX.refresh(S, REL.timedFetch(12000), Date.now(), prayerOpts()).then(r => { if (r.ok && r.why !== 'fresh') { persist(); try { renderToday(); } catch {} } }).catch(() => {});

/* ---------- The one next step on Today ---------- */
// Home's Today card: one sentence, one button (js/todaycard.js). The Start button keeps its own handler from
// renderNext; every other action gets #tcBtn, so exactly one filled button shows.
let lastStep = null;
// Home's Cycle card: where she is and one button, or just "Your cycle" when she hides the details (QK, 2026-12-13).
const HC_HIDE = 'qk_cycle_home_discreet';
async function drawHomeCycle() {
  const card = $('#homeCycle'); if (!card || card.hidden) return;
  let hide = false; try { hide = localStorage.getItem(HC_HIDE) === '1'; } catch { /* storage blocked: show details */ }
  $('#hcHide').textContent = hide ? 'Show details on Home' : 'Hide details on Home';
  const set = (line, sub, btn) => { $('#hcLine').textContent = line; $('#hcSub').textContent = sub || ''; $('#hcSub').hidden = !sub;
    $('#hcAct').hidden = !btn; if (btn) { $('#hcAct').textContent = btn.label; $('#hcAct').dataset.act = btn.act; } };
  if (hide) return set('Open Cycle', '', null);
  const x = await cycleMod().then(m => m.homeSummary()).catch(() => null);
  if (!x) return set('Open Cycle', '', null);
  set(x.line || 'Open Cycle', x.sub, x.button);
  try { morningFlowUI.render({ reload: true }); } catch { /* Home's rows follow the next draw */ }
}
$('#hcHide')?.addEventListener('click', () => { try { localStorage.getItem(HC_HIDE) === '1' ? localStorage.removeItem(HC_HIDE) : localStorage.setItem(HC_HIDE, '1'); } catch { /* blocked */ } drawHomeCycle(); });
$('#hcAct')?.addEventListener('click', async () => { const a = $('#hcAct').dataset.act; if (await cycleMod().then(m => m.homeAct(a)).catch(() => false)) drawHomeCycle(); });
// Which card leads Home, from the data (not from what is drawn: the quick-start card can draw after this one).
const homeLead = () => HP.primaryCard({ qkShown: !!S.profile?.quickStart && !S.profile?.fullSetup, kind: lastStep?.kind, ...(c => ({ recovery: !!c?.recovery, restricted: !!c?.restricted }))((() => { try { return homeCtx; } catch { return null; } })()) }); // homeCtx is declared further down (start-up order)
function renderTodayCard() { renderTodayCard0(); try { renderReceipt(); } catch (e) { console.warn('receipt', e); } studioRepaint(); }
// After an action (journey brief §2 step 7, 19 Dec 2026): a receipt replaces the primary card for a short while, with Edit,
// Undo, one verified fact and a stopping point; a failed save says so and offers Retry (the meal is still in memory).
// A hold, a workout in progress or rehab keep their own card: the receipt never hides a safety message.
const receiptShut = [];
function renderReceipt() {
  const el = $('#homeReceipt'); if (!el) return;
  const k = lastStep?.kind || '', g = (() => { try { return gateNow(); } catch { return null; } })();
  const r = ['hold', 'continue'].includes(k) || k.startsWith('rehab') || g?.restricted ? null : RC.receipt(S, { saved: saveOk, dismissed: receiptShut });
  el.hidden = !r; if (!r) { el.innerHTML = ''; return; }
  ['#todayCard', '#qkToday', '#tcChange'].forEach(s => { const x = $(s); if (x) x.hidden = true; });
  el.innerHTML = `<span class="eyebrow">${r.saved ? 'Saved' : 'Not saved yet'}</span><b id="rcLine">${esc(r.line)}</b>
    <span class="small${r.saved ? ' muted' : ''}">${r.saved ? `${r.mealsToday} meal${r.mealsToday === 1 ? '' : 's'} in today's diary. That's all for now.` : 'Your meal is still here. Free some space on the phone, then try again.'}</span>
    <div class="btn-row" style="flex-wrap:wrap">${r.saved ? '' : '<button type="button" class="cta" data-rc="retry">Retry</button>'}<button type="button" class="ghost" data-rc="edit">Edit</button><button type="button" class="ghost" data-rc="undo">Undo</button><button type="button" class="linkbtn" data-rc="done">Done</button></div>`;
  el.onclick = e => {
    const b = e.target.closest('[data-rc]'); if (!b) return;
    const a = b.dataset.rc;
    if (a === 'retry') { const ok = persist() !== false; toast(ok ? `${r.title} saved.` : 'Still not saved. Free some space on the phone, then try again.'); return renderToday(); }
    if (a === 'edit') return tab('food');
    if (a === 'undo') { removeLogged(r.ids); receiptShut.push(r.id); toast(`${r.title} removed from today's diary.`); return renderToday(); }
    if (a === 'done') { receiptShut.push(r.id); renderToday(); return $('#todayCard:not([hidden]) button:not([hidden]), #qkToday:not([hidden]) button')?.focus({ preventScroll: true }); }
  };
}
// Today's one decision (js/decision.js): the facts every screen's copy is built from. Nothing is decided here: the gate,
// the day brain, the plan and Home's own next step are read as they already are (master brief 23 Dec 2026, section 06).
// lastCard removed 25 Dec 2026: Home's drawn card is no longer an input of the decision (see homeCandidate).
// 24 Dec 2026 (integration review): what else is planned today besides the gym session, for the one decision.
function alsoToday(now) {
  const out = [], k = dayKey(now);
  try { for (const r of (planRuns(now, now)[k] || [])) if (r.kind === 'run') out.push({ kind: 'run', title: r.title || 'Run', done: !!r.done }); } catch { /* no running plan */ }
  try { const a = S.rehab?.active, c = a && COND[a.cond]; if (c) out.push({ kind: 'rehab', title: c.name, done: (a.checkins || []).some(x => dayKey(x.at) === k) }); } catch { /* no rehab plan */ }
  return out;
}
/**
 * The departments' contributions and the member's joined-up planning choice, for the decision (25 Dec 2026). Reads
 * only what Home already reads; sleep, food and mood are handed over but the decision refuses them unless the member
 * allowed that category (js/twin-consent.js, js/twin-coord.js collect). Cycle, blood results, Longevity, genes and
 * skin are never read here.
 */
function joinedFacts(now, d, raw, shown, full, brain, tc) {
  try {
    const k = dayKey(now), member = BRK.accountOf(S), permission = TWC.permission(S);
    const session = raw ? { id: todaySessionId(d), planned: true, minutes: shown, fullMinutes: full, started: obLiveWorkout(), done: !!d.doneToday } : null;
    let sleep, meals, mood, plannedMeal;
    if (permission.cats.sleep) { try { const sl = DIN.sleepByWakeDay(S, { now }), rec = sl.recorded.find(x => x.day === k), rep = sl.reported.find(x => x.day === k); sleep = rec ? { hours: rec.h, source: 'recorded' } : rep ? { hours: rep.h, source: 'reported' } : null; } catch { sleep = undefined; } }
    if (permission.cats.food) { try { meals = mealsLoggedToday(); } catch { meals = undefined; } try { plannedMeal = weekMealNow(); } catch { plannedMeal = undefined; } } // the week's next meal (brief 02): only with the member's food permission
    if (permission.cats.mind) { try { const m = DIN.moodByDay(S.moodLog, { now }).moods.find(x => x.day === k); mood = m ? { score: m.mood, at: m.at ?? now } : null; } catch { mood = undefined; } }
    const ex = S.opps?.ex?.[k];
    return { permission, contributions: TWA.contributions({ now, member, session, also: alsoToday(now), checkin: tc ? { at: tc.at, level: tc.level || null } : null, exerciseOff: (g => !g || !g.exercise)(gateNow()), brain, timeChosen: ex?.kind === 'time' ? ex.mins : null, sleep, meals, mood, plannedMeal }) };
  } catch (e) { console.warn('joined facts', e); return { permission: { version: 0, on: false, cats: {} }, contributions: [] }; }
}
function decisionFacts() {
  const now = Date.now(), d = S.program && programDay(), raw = d?.day ? dayItemsRaw() : null;
  const full = raw ? warm.dayMinutes(raw, warmCount(raw), LIB) : 0;
  let shown = full; try { const it = raw && dayItems(); if (it?.length) shown = Math.max(...sessionCap.sessionsOf(it).map(x => warm.dayMinutes(x, warmCount(x), LIB))); } catch { /* the full length stands */ }
  let brain = null; try { const b = dayBrainUI.current?.(); brain = b ? { hold: !!b.hold, locked: !!b.locked, changes: b.changes || [] } : null; } catch { /* no brain yet */ }
  const tc = todayCheck(), chAt = S.opps?.ex?.[dayKey(now)]?.at || 0;
  return { now, day: dayKey(now), member: BRK.accountOf(S), planRev: pcRev(), gate: gateNow(), brain, step: (() => { try { return homeCandidate()?.card || null; } catch { return null; } })(), checkin: tc ? { at: tc.at, level: tc.level || null } : null,
    session: raw ? { id: todaySessionId(d), planned: true, minutes: shown, fullMinutes: full, exercises: raw.length, started: obLiveWorkout(), done: !!d.doneToday } : null,
    also: alsoToday(now), ...joinedFacts(now, d, raw, shown, full, brain, tc),
    items: (raw || []).map(it => ({ id: it[0], sets: +it[1] || 1 })), loggedSince: chAt ? (S.sessions || []).filter(x => x.at > chAt && dayKey(x.at) === dayKey(now)).length : 0 };
}
function decisionPreview(m) {
  const raw = dayItemsRaw(); if (!raw) return null;
  const base = personal.readyItems(raw, todayAdjust(), LIB);
  const f = sessionCap.fitDay(base, m, LIB, { warm: warmCount, last: S.runRamp || {}, longest: sessionCap.longestDay(S.plan?.minutes, S.plan?.days || []) }), keep = new Set(f.items.map(i => i[0]));
  return { minutes: Math.max(...sessionCap.sessionsOf(f.items).map(x => warm.dayMinutes(x, warmCount(x), LIB))), fullCount: raw.length,
    items: f.items.map(i => ({ name: LIB[i[0]]?.name || i[0], sets: +i[1] || 1 })), cut: base.filter(i => !keep.has(i[0])).map(i => LIB[i[0]]?.name || i[0]) };
}
// 25 Dec 2026: today's changes in plain words, from the one decision's own log (nothing is worked out again).
function decisionChangesToday() {
  const k = dayKey(Date.now());
  return (S.decision?.log || []).filter(x => x.day === k).slice(-5).map(x => x.op === 'shorten'
    ? (x.decision === 'accept' ? `You made today's session shorter: about ${x.to?.minutes} minutes.` : x.decision === 'undo' ? 'You went back to the full session.' : 'You kept the session as planned.')
    : x.op === 'task' ? (x.decision === 'declined' ? 'You set one item aside for today.' : 'You put one item back.') : null).filter(Boolean);
}
// 25 Dec 2026 (Digital Twin brief, section 07): every department that can hold an urgent finding re-reads its own
// record once at start, so an answer saved before this update still closes activity. Each one only ever raises or
// clears its own entry; a failure in one never stops the others or the app.
{ let changed = false; for (const f of [twSyncJoint, twSyncSenses, twSyncMaternal, twSyncBloods, twSyncRenal]) { try { const b = JSON.stringify([S.profile?.exSafety?.urgent || null, S.profile?.renalReview || null]); f(S, Date.now()); if (JSON.stringify([S.profile?.exSafety?.urgent || null, S.profile?.renalReview || null]) !== b) changed = true; } catch (e) { console.warn('urgent sync', e); } } if (changed) persist(); }
// Blood pressure belongs to Longevity, which only its own modules may read (tests/lg-privacy.test.mjs), so its record is
// re-read through the Longevity screen's module, just after start. Only the neutral hold (time and level) comes back.
// 26 Dec 2026 (Longevity brief, section 03): the old single snapshots move into dated lists once, checked after saving.
// The 1.2 second wait is gone: a very high saved reading now closes exercise suggestions as soon as the module has loaded.
import('./longevity-ui.js').then(m => { m.migrateLongevity?.(S, persist, () => store.load()); if (m.syncUrgentAtStart?.(S, Date.now())) { persist(); try { renderToday(); } catch { /* Home not drawn yet */ } } }).catch(e => console.warn('bp sync', e));
// A trip the member accepted (js/trip.js). Each time the app is opened or seen again: close trips whose dates have
// passed, and apply TODAY's part through the one today-only writer, only if today's session is not done, the coach
// has not set today and nothing says stop. Nothing runs while the phone is closed: a missed day is simply picked up
// on the next open, and a day that has gone is left as it was.
function tripCtx() {
  const key = OPP.todayKey(); let done = false, may = { ok: true };
  try { done = obLiveWorkout() || !!OPP.range(S, key, key)[0]?.done; } catch { /* no record yet */ }
  try { may = DEC.mayDo('shorter-today'); } catch { /* no decision yet */ }
  return { gate: gateNow(), mayChange: may, done, homeUtcHours: -new Date().getTimezoneOffset() / 60 };
}
function renderTripLine() {
  const el = $('#tripLine'); if (!el) return;
  let h = null; try { h = TRIP.homeLine(S); } catch { h = null; }
  el.hidden = !h; el.innerHTML = h ? `${esc(h.text)} <button type="button" class="linkbtn" data-tripcancel="${esc(h.id)}">Cancel trip plan</button>` : '';
}
function tripTick() {
  try {
    const was = JSON.stringify(S.trips || null), f = TRIP.finish(S), a = TRIP.applyDay(S, { now: Date.now(), ...tripCtx() });
    if (JSON.stringify(S.trips || null) !== was || a.applied) persist();
    if (f.line) toast(f.line); else if (a.applied) toast(a.line);
    if (a.applied || f.ended.length) { try { renderHome(); renderTrain(); syncTrainReminders(true); } catch (e) { console.warn('redraw after trip', e); } }
  } catch (e) { console.warn('trip', e); }
  renderTripLine();
}
function tripCancel(id) {
  const r = TRIP.cancel(S, id, { done: tripCtx().done }); if (!r.ok) return r;
  persist(); toast(r.line); try { renderHome(); renderTrain(); syncTrainReminders(true); } catch (e) { console.warn('redraw after trip', e); }
  renderTripLine(); return r;
}
document.addEventListener('click', e => { const b = e.target.closest?.('[data-tripcancel]'); if (b && b.closest('#tripLine')) tripCancel(b.dataset.tripcancel); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) tripTick(); });
setTimeout(tripTick, 1500); setInterval(tripTick, 15 * 60e3); // day rollover while the app stays open
TWH.initTwinHome({ S: () => S, persist: () => persist(), toast: m => toast(m), openSheet: h => openSheet(h), closeSheet: () => closeSheet(), go: id => tab(id), see: sel => { const el = $(sel); el?.scrollIntoView({ block: 'center', behavior: 'smooth' }); el?.querySelector('button, input')?.focus({ preventScroll: true }); }, help: () => tab('help'),
  refresh: () => { rawMemo.key = null; try { renderToday(); } catch (e) { console.warn('refresh', e); } }, decision: () => DEC.current(), mayDo: a => DEC.mayDo(a), openTime: () => DEC.openTimeToday(), changes: () => decisionChangesToday() });
IRF.initSafetyForms({ get S() { return S; }, $, esc, openSheet: h => openSheet(h), closeSheet: () => closeSheet(), plan: () => S.rehab.active, condOf: p => COND[p.cond], note: (p, t) => note(p, t), persist: () => persist(), renderRehab: () => renderRehab(), renderToday: () => renderToday(), toast: m => toast(m), showStop: (l, h) => showStop(l, h), milestone: (s, k) => milestone(s, k),
  // every hold the finish check must know about that is not written on the plan itself
  holds: () => { const p = S.rehab?.active; try { return RSTOP.rehabHolds(S, { scan: scanNow(p) }).filter(h => h.stop || h.id === 'restrictions').map(h => ({ id: h.id, title: h.title })).concat([RSTOP.exerciseBlock(S, { scan: scanNow(p), gate: gateNow() })].filter(b => b && !['paused', 'scan-stop', 'warning'].includes(b.id)).map(b => ({ id: b.id, title: b.title }))); } catch { return [{ id: 'unknown' }]; } } });
DEC.initDecision({ get S() { return S; }, persist: () => persist(), toast: m => toast(m), go: id => tab(id), openSheet: h => openSheet(h), closeSheet: () => closeSheet(),
  refresh: () => { rawMemo.key = null; try { renderToday(); } catch (e) { console.warn('refresh', e); } }, facts: () => decisionFacts(), preview: m => decisionPreview(m) });
/**
 * Home's next step as one candidate, worked out from facts before anything is drawn (25 Dec 2026). `step` defaults to
 * a fresh read of the day; Home passes the step it is drawing so the card and the decision are the same answer.
 * Reads no screen and writes nothing: the weigh-in is asked of js/food.js weighInToday, not of the page.
 */
function homeCandidate(step) {
  if (!step) { try { step = homeCtxOf(readyLevelNow()).step; } catch (e) { console.warn('home candidate', e); return null; } }
  if (!step) return null;
  const f = (() => { try { return foodLeftToday(); } catch { return null; } })();
  const tdk = dayKey(Date.now()), trainedToday = S.sessions.some(x => !x.demo && dayKey(x.at) === tdk) || (S.checkins || []).some(x => dayKey(x.at) === tdk);
  // What counted and what remains (brief, onboarding): only for an accepted weekly plan, never a quick-start session.
  const accepted = !!S.profile?.planAcceptedAt && !S.program?.temp && +S.profile?.weeklyGoal > 0;
  const nextPlanned = () => { const d = S.plan?.days || [], wd = new Date().getDay(); for (let i = 1; i <= 7; i++) { const k = (wd + i) % 7; if (d.includes(k)) return i === 1 ? 'Tomorrow' : new Date(Date.now() + i * 864e5).toLocaleDateString('en-GB', { weekday: 'long' }); } return null; };
  const week = accepted ? { done: store.thisWeek(S), goal: +S.profile.weeklyGoal, next: nextPlanned() } : null;
  let weighDue = false; try { weighDue = !!weighInToday()?.due; } catch { weighDue = false; }
  const c = todayCard.pick({ week, step, trainedToday, hour: new Date().getHours(), feelAnswered: !!todayCheck(), weighDue, mealsToday: f?.count || (() => { try { return mealsLoggedToday(); } catch { return 0; } })(),
    name: step.kind === 'workout' ? todayName() : '', minutes: step.kind === 'workout' ? (it => (it ? warm.dayMinutes(it, warmCount(it)) : 0))(dayItems()) : 0 });
  // 19 Dec 2026 (client-journey brief, Home fixtures): js/homeview.js words the decision from facts the client can check
  // (sets logged today, an accepted rest day and the plan's next training day); the decision itself is unchanged.
  const pd = S.program && programDay(), pcId = pd && todaySessionId(pd), restCh = pcId && S.planChange?.changes?.[pcId]?.after?.rest;
  const v = HV.todayView(c, step.kind, { inProgress: step.kind === 'continue' ? wlOpen() : null,
    rest: restCh ? { accepted: true, next: HV.nextPlannedDay(S.plan?.days, new Date().getDay(), d => new Date(Date.now() + ((d - new Date().getDay() + 7) % 7) * 864e5).toLocaleDateString('en-GB', { weekday: 'long' })) } : null });
  return { step, c, v, pcId, card: { act: c.act, label: v.line, why: c.why || '', go: todayCard.GO?.[c.act] || null } };
}
function renderTodayCard0() {
  const box = $('#todayCard'); if (!box || !lastStep) return;
  const cand = homeCandidate(lastStep); if (!cand) return;
  const { c, v, pcId } = cand;
  // One primary card (UX & retention brief P0 §2): the quick-start card leads for quick-start members, unless a hold,
  // a workout in progress or rehab says what to do now (js/homeplan.js).
  const qk = $('#qkToday'), lead = homeLead();
  if (lead === 'qkToday') { box.hidden = true; $('#tcChange') && ($('#tcChange').hidden = true); return; }
  if (qk) qk.hidden = true;
  try { DEC.recheck(); DEC.paintHome(); } catch (e) { console.warn('decision', e); } // Home no longer hands its card to the decision: both read homeCandidate
  try { const g = gateNow(); document.getElementById('today').dataset.restricted = g?.restricted || lastStep.kind === 'hold' ? '1' : ''; } catch { /* no gate yet */ }
  box.hidden = false; $('#tcEyebrow').textContent = c.eyebrow; $('#tcLine').textContent = v.line;
  // the reason comes with the decision (js/todaycard.js pick: action, label, reason, destination together; journey
  // check 05); hidden on an accepted rest day and when the line was reworded for the week (integrator, 20 Dec 2026)
  const why = $('#tcWhy'); if (why) why.textContent = v.act === 'undo-rest' || v.act === 'week' && v.line !== c.line ? '' : c.why || '';
  const td = $('#tcDone'); if (td) { td.hidden = !v.win; td.textContent = v.win ? `✓ ${v.win}` : ''; } // one verified win (brief §3)
  if (v.act === 'undo-rest') { // an accepted rest day: Undo is the card's one button; no workout start competes with it
    const hs0 = $('#hwStart'), tb0 = $('#tcBtn'); hs0.hidden = true; tb0.hidden = false; tb0.textContent = 'Undo'; tb0.setAttribute('aria-label', 'Undo rest today');
    tb0.onclick = () => undoTodayChange(pcId); const tc = $('#tcChange'); if (tc) tc.hidden = true; return;
  }
  $('#tcBtn')?.removeAttribute('aria-label');
  if (v.cta === 'Resume') { const hs1 = $('#hwStart'); if (hs1) hs1.textContent = 'Resume'; }
  // The Start button (Start, Continue, or Calm now on a rest day) shows only when the card says so and renderNext
  // armed it (data-on); this runs more than once a render, so it never reads the button's own hidden state.
  const hs = $('#hwStart'), tb = $('#tcBtn'), own = c.act === 'start' && hs.dataset.on === '1';
  drawTcChange(own);
  hs.hidden = !own; tb.hidden = own; if (own) return;
  if (c.act === 'start') { tb.textContent = 'Open Training'; tb.onclick = () => tab('train'); return; }
  tb.textContent = v.cta;
  const see = sel => { const el = $(sel); el?.scrollIntoView({ block: 'center', behavior: 'smooth' }); el?.querySelector('button, input')?.focus({ preventScroll: true }); };
  tb.onclick = { rehab: () => tab('rehab'), feel: () => see('#readyCard'), weigh: () => see('#homeWeigh'), food: () => tab('food'), calm: () => { tab('calm'); startCalmNow(); }, week: () => tab('progress') }[v.act];
}
// "Change today's session": the person's own choice (never an unsolicited prompt). Preview before Apply; Undo after.
// Time per training day as { weekday: minutes }. An accepted weekly "about N minutes" (js/barrier.js) is stored as one
// number for every day; it is shown and edited per day here (19 Dec 2026, journey brief check 03: it was read as a map).
const minutesMap = () => { const m = S.plan?.minutes; return typeof m === 'number' ? Object.fromEntries((S.plan?.days || []).map(d => [d, m])) : { ...(m || {}) }; };
const todaySessionId = d => `${todayKey()}:${S.program?.id || 'plan'}:${d?.index ?? 0}`;
// 17 Dec 2026 (QK master prompt rev 3, "one decision at the point of need"): the same quiet link now reads "Something
// changed?" and opens js/changed-ui.js (time, kit, unwell or pain, just today or going forward; Stop and Help always
// there). "Change today's session" is one of its "Other options". A today-only change shows Undo here.
function drawTcChange(startShown) {
  const b = $('#tcChange'); if (!b) return;
  const d = S.program && programDay(), id = d && todaySessionId(d), ch = id && S.planChange?.changes?.[id];
  const ex = S.barrier?.today?.key === dayKey(Date.now()) && OPP.exceptionOn(S, dayKey(Date.now()));
  b.hidden = !(startShown && (!d || (d.day && !d.doneToday))) && !ch && !ex;
  b.textContent = ch || ex ? 'Today was changed · Undo' : 'Something changed?';
  b.onclick = () => ch ? undoTodayChange(id) : ex ? (ex.kind === 'time' ? DEC.undoTime() : (BRK.undoToday(S), persist(), renderToday(), toast('Back to your usual session.'))) : openChanged();
}
function todaySession(d) {
  const items = (dayItemsRaw() || []).map(it => ({ id: it[0], sets: +it[1] || 1, main: (prog.liftClass(LIB[it[0]]) || '').startsWith('big'), optional: /finisher|burnout/i.test(LIB[it[0]]?.name || '') }));
  const minutes = Math.max(20, Math.round(items.reduce((n, it) => n + it.sets, 0) * 2.6 / 5) * 5);
  // 19 Dec 2026 (journey brief §1, check 01): the session's date is YYYY-MM-DD like the free dates it is compared with
  // (it was the display date "Sat Dec 19 2026", so Move never appeared). The id keeps its old form so a change saved
  // earlier today still matches; js/plan-change.js isoDay reads both.
  return { id: todaySessionId(d), date: dayKey(Date.now()), kind: 'gym', minutes, items };
}
let pcOpen = null;
// The offer is bound to the account that opened it and to the plan as it was (programme position + weekly plan revision,
// js/opportunity.js), not the fixed owner 'me' (17 Dec 2026, brief §4): another account or any plan edit makes it stale.
const pcRev = () => `${(S.program?.block || 0) * 1000 + (S.program?.log || []).length}.${OPP.planRev(S)}`;
function openTodayChange(d) {
  const sess = todaySession(d), free = [1, 2, 3].map(i => dayKey(Date.now() + i * 864e5)).filter(k => !(S.plan?.days || []).includes(new Date(k + 'T12:00:00').getDay()));
  // A coach lock for today keeps the session as written (Keep only, with the coach's note); js/plan-change.js dayPlan.
  const lock = PC.dayPlan(S, sess.date).coachLock;
  pcOpen = PC.propose({ session: sess, planRev: pcRev(), signals: [{ level: 'choice', source: 'person' }], locks: lock ? { coach: 'Your coach' } : {}, freeDates: free, now: Date.now() });
  if (!pcOpen) return; pcOpen.account = BRK.accountOf(S);
  const a = pcOpen.after.adjust, names = it => esc(LIB[it.id]?.name || it.id);
  const diff = a ? `<p class="small" style="margin:0"><b>Now:</b> about ${sess.minutes} min · ${sess.items.length} exercises</p><p class="small" style="margin:0"><b>Shorter:</b> about ${a.minutes} min · ${a.items.map(it => `${names(it)} ${it.sets}×`).join(', ')}</p>` : '';
  const LBL = { keep: 'Keep it as planned', adjust: 'Shorter session', move: `Move to ${pcOpen.after.move ? new Date(pcOpen.after.move + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'long' }) : ''}`, rest: 'Rest today' };
  openSheet(`<h2 class="display h2">Change today's session</h2>${diff}<p class="muted small">Today only. Your programme and past sessions stay as they are. You can undo this.</p>
    <div class="ob-pick" role="group" aria-label="Choose">${pcOpen.options.map(o => `<button type="button" data-pc="${o}"><b>${esc(LBL[o])}</b></button>`).join('')}</div>`);
  $('#rsheetBody').onclick = e => {
    const b = e.target.closest('[data-pc]'); if (!b || !pcOpen) return;
    const live = !!(S.live || S.session?.live);
    const r = PC.apply(S.planChange || {}, pcOpen, b.dataset.pc, { planRev: pcRev(), owner: BRK.accountOf(S), proposalOwner: pcOpen.account, now: Date.now(), day: dayKey(Date.now()), started: live });
    if (!r.ok) { toast(r.reason === 'started' ? 'A workout is in progress; it was not changed.' : 'This offer is out of date. Open it again.'); closeSheet(); return; }
    S.planChange = r.state; if (r.change?.choice === 'move') S.planChange.moved = { from: dayKey(Date.now()), to: r.change.after.date }; // both YYYY-MM-DD (19 Dec 2026)
    rawMemo.key = null; persist(); closeSheet(); renderToday(); pcOpen = null;
    if (r.change) toast(r.change.choice === 'rest' ? 'Rest today. Nothing counts against you.' : r.change.choice === 'move' ? 'Moved. Today is a rest day.' : 'Shorter session ready.');
  };
}
function undoTodayChange(id) {
  // 19 Dec 2026 (journey brief check 01): compare like with like. dayKey is YYYY-MM-DD and todayKey() is the display date,
  // so sets logged since the change were never counted and Undo never asked to reconfirm.
  const logged = (S.sessions || []).filter(x => x.at > (S.planChange?.changes?.[id]?.at || 0) && dayKey(x.at) === dayKey(Date.now())).length;
  let r = PC.undo(S.planChange || {}, id, { loggedSince: logged });
  if (!r.ok && r.reason === 'reconfirm') { if (!confirm('You have logged sets since the change. Undo anyway? Your logged sets stay.')) return; r = PC.undo(S.planChange || {}, id, { loggedSince: logged, confirm: true }); }
  if (r.ok) { S.planChange = r.state; rawMemo.key = null; persist(); renderToday(); toast('Back to the original session.'); }
}
/* Today's step without touching the screen (owner's brief §4, 17 Dec 2026): Home builds its one context from this
   before drawing anything, and renderNext draws the same step. level: readiness level, or undefined to work it out. */
// The one activity decision for a moment (js/activity-gate.js): paused rehab, safety stops, ill days, holds, pauses,
// a chosen rest day and a "recover" check-in. Home, the score card, Today, the board tips and reminders all read it.
function gateNow(t = Date.now(), level = null) {
  let hold = null; try { hold = t === Date.now() || dayKey(t) === dayKey(Date.now()) ? (todayAdjust()?.hold ? 'Your check-in or health data says rest today.' : null) : null; } catch { /* no brain yet */ }
  try { return activityGate(S, { now: t, readiness: level, hold }); } catch (e) { console.warn('activity gate', e); return null; }
}
function stepNow(level) {
  const today = dayKey(Date.now()), now = new Date();
  const p = S.rehab?.active, c = p && COND[p.cond];
  const morningDue = p ? p.checkins.find(k => k.nextMorning == null && Date.now() - k.at > 8 * 3600e3 && Date.now() - k.at < 48 * 3600e3) : null;
  if (level === undefined) { const t = todayCheck(), band = bandToday(S); level = t ? (appliedLevel(readyArgs(t)) ?? (band.lighter ? 'adjust' : null)) : band.lighter ? 'adjust' : null; }
  // General wellbeing with no training plan (complete brief, stage 3): no workout day, and no "rest day" either.
  const noTraining = S.profile.focus === 'calm' && !S.plan?.days?.length && !activeProgram() && !hybridToday();
  const step = nextStep({
    hour: now.getHours(), weekday: now.getDay(), plan: hybridToday() ? { ...(S.plan || {}), days: hybridToday().planDays } : S.plan || { days: [] }, focus: S.profile.focus || 'train', readiness: level,
    trainedToday: S.sessions.some(s => !s.demo && dayKey(s.at) === today) || S.checkins.some(x => dayKey(x.at) === today),
    calmedToday: (S.calm || []).some(x => !x.aborted && dayKey(x.at) === today), // a stopped timer is not done (17 Dec 2026)
    faith: calmFaithOn(S), // 22 Dec 2026 (five-star, Mind): the calm card names the recitation and dua only for someone who chose them
    // A week confirmed at sign-up (complete brief, stage 9): a rest day stays a rest day, even on day one.
    neverTrained: !S.profile.planAcceptedAt && !S.sessions.some(x => !x.demo),
    noTraining,
    rehab: p ? { name: c.name, phase: p.phase, phases: c.phases.length, morningDue: !!morningDue } : null,
    workout: { name: todayName(), minutes: (it => (it ? warm.dayMinutes(it, warmCount(it)) : 38))(dayItems()), count: todayItems().length },
    inProgress: wlOpen(),
    // 18 Dec 2026 (V300 audit, Phase 1): a paused rehab programme, an ill day or a plan pause is a hold too, with no
    // alternative activity suggested (holdStrict). It used to fall through to "Today's workout".
    ...(g => g && !g.exercise && g.reason !== 'recover' && g.reason !== 'rest'
      ? { hold: g.reason === 'hold' ? 'Your check-in or health data says rest today.' : g.text, holdStrict: ['doctor', 'safety-stop', 'medical', 'warning', 'ill', 'pause'].includes(g.reason) }
      : { hold: (() => { try { return todayAdjust()?.hold ? 'Your check-in or health data says rest today.' : null; } catch { return null; } })() })(gateNow(Date.now(), level)),
  });
  // Today's programme session already done: it stays in the programme, open to check or change (QK, 2026-12-04).
  const pd = S.program && programDay();
  if ((step.kind === 'done' || step.kind === 'calm') && pd?.doneToday) Object.assign(step, { kind: 'reviewDay', eyebrow: 'Done today ✓', title: pd.day.name,
    sub: `${pd.day.items.length} exercises`, cta: 'Today\'s workout', secondary: 'Pick another session' });
  // Rest day on Training: training first. "Train anyway" opens the full workout like any other day (QK, 2026-12-05:
  // it used to open one exercise on its own, with no list and no way to move between exercises); calm is second.
  // A check-in that says rest, or a calm-focus day with no session planned: still one tap from training.
  if (step.kind === 'calm' && step.eyebrow === 'Recovery day') step.kind = 'rest';
  if (step.kind === 'calm' && step.eyebrow === 'For you today' && !noTraining) Object.assign(step, { kind: 'rest', eyebrow: 'Rest day', title: 'Rest is part of the plan', sub: 'If you want to move today, a short walk or a calm session is plenty.' });
  // A workout offered on a day that isn't one of their training days (first session, or a programme day falling on a
  // rest day): say so, so the card agrees with the calendar's "Rest" (UX sweep #24).
  if (step.kind === 'workout' && S.plan?.days?.length && !S.plan.days.includes(new Date().getDay())) step.eyebrow = /lighter/.test(step.eyebrow) ? 'Optional today · go a bit lighter' : 'Optional today · rest day'; // keep the readiness advice
  // 17 Dec 2026 (UX & retention brief P0 §2): one short line, so "Train anyway" sits above the tab bar on a 667 px phone.
  // It used to repeat Home's three-sentence rest paragraph after the next session (5 lines on a 375 px screen).
  if (step.kind === 'rest') Object.assign(step, { kind: 'restTrain', sub: `Next: ${todayName()}${todayItems().length ? `, ${todayItems().length} exercises` : ''}.`, cta: 'Train anyway', secondary: 'Calm now' }); // 23 Dec 2026 (ease): one short line, so the button clears the tab bar at 375 x 667; "Calm now" under it already offers the calm session
  return { step, morningDue, level, noTraining };
}
/** Home's one current context: hold, rehab, a session in progress, readiness, goals, minutes, time zone and plan. */
let homeCtx = null;
// 25 Dec 2026 (Digital Twin brief, section 04, "eliminate the circular Home flow"): homeCtxOf works the context out
// from facts and writes nothing; buildHomeCtx keeps Home's copy. The decision asks homeCtxOf (via homeCandidate), so it
// no longer depends on which screen was drawn last.
function buildHomeCtx(level, ns = stepNow(level)) {
  homeCtx = homeCtxOf(level, ns);
  lastStep = homeCtx.step;
  return homeCtx;
}
function homeCtxOf(level, ns = stepNow(level)) {
  const tdk = dayKey(Date.now()), it = (() => { try { return dayItems(); } catch { return null; } })();
  let tz; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { /* device day */ }
  return HCX.homeContext({
    now: Date.now(), tz, step: ns.step, hold: ns.step.kind === 'hold' ? ns.step.sub || true : null, gate: gateNow(Date.now(), ns.level ?? null),
    rehab: S.rehab?.active ? { name: COND[S.rehab.active.cond]?.name } : null, inProgress: !!wlOpen(), readiness: ns.level ?? null,
    goals: [S.profile?.goal, ...(S.profile?.goals || [])].filter(x => typeof x === 'string'),
    minutes: ns.step.kind === 'workout' && it ? warm.dayMinutes(it, warmCount(it)) : null,
    plan: { days: S.plan?.days || [], accepted: !!S.profile?.planAcceptedAt },
    trainedToday: S.sessions.some(x => !x.demo && dayKey(x.at) === tdk) || (S.checkins || []).some(x => dayKey(x.at) === tdk),
  });
}
/** The readiness level renderReady uses (check-in, jump, rehab light, Health band), without drawing the card. */
function readyLevelNow() {
  if (!S.readiness) return null;
  const c = todayCheck(), band = bandToday(S);
  if (!c) return band.lighter ? 'adjust' : null;
  const jr = jumpDayReadiness(S.jumps, Date.now());
  const rk = S.rehab?.active?.checkins?.slice(-1)[0], rl = rk ? painLight({ ...rk, usualMorning: S.rehab.active.usualMorning }, COND[S.rehab.active.cond]?.painLimit).light : null;
  return appliedLevel(readyArgs(c)) ?? (band.lighter ? 'adjust' : null);
}
function renderNext(level) {
  const ns = stepNow(level), { step, morningDue } = ns;
  // One context for Home (owner's brief §4): renderNext and the score card read the same step, stamped with today.
  const before = JSON.stringify(HCX.walkMode(homeCtx)), fresh = homeCtx && HCX.fresh(homeCtx.step, HCX.dayIn(Date.now(), homeCtx.tz));
  buildHomeCtx(ns.level, ns);
  if (!fresh || JSON.stringify(HCX.walkMode(homeCtx)) !== before) try { renderHomeScore(); } catch (e) { console.warn('score card', e); }
  $('#nextBtn').classList.toggle('no-ic', step.kind === 'reviewDay');
  $('#nextCard').dataset.kind = step.kind;
  // QK 2026-12-04: Training shows training. "Done for today" and calm cards are not here; calm lives in Mind.
  $('#nextCard').hidden = step.kind === 'done' || step.kind === 'calm';
  $('#train').classList.toggle('day-done', $('#nextCard').hidden); // and no "Start workout" plan once today's work is done
  $('#nextEyebrow').textContent = step.eyebrow; $('#nextTitle').textContent = step.title; $('#nextSub').textContent = step.sub; $('#nextCta').textContent = step.cta;
  $('#todayDetails').hidden = step.kind !== 'workout';
  $('#nextAlt').hidden = !step.secondary; $('#nextAlt').textContent = step.secondary || '';
  // 23 Dec 2026 (ease, audit finding: logging outside training could not be reached on a hold day): "Trained without the
  // app?" lived only inside the session overview, which a hold, a rehab day and a finished day do not open. It shows here then.
  { const ll = $('#trainLogLine'); if (ll) ll.hidden = ['workout', 'restTrain', 'continue'].includes(step.kind); }
  renderHomeWorkout(step); offerBackup();
  const go = {
    'rehab-morning': () => { tab('rehab'); openMorning(morningDue); },
    rehab: () => tab('rehab'), 'rehab-start': () => tab('rehab'),
    calm: () => { tab('calm'); startCalmNow(); }, rest: () => { tab('calm'); startCalmNow(); }, hold: () => { tab('calm'); startCalmNow(); },
    done: () => tab('progress'), workout: () => openOverview(), restTrain: () => openOverview(), continue: () => resumeWorkout(), reviewDay: () => reviewToday(),
  };
  $('#nextBtn').onclick = go[step.kind];
  // Home's Start button (A-to-Z #1): the same action as Training's main button, on days with a session or one to resume.
  const hs = $('#hwStart');
  if (hs) {
    // Rest or recovery day (clean pass 2026-12-11): Home still has one filled action, the existing "Calm now".
    const rest = step.kind === 'restTrain' || step.kind === 'hold';
    hs.hidden = !['workout', 'continue'].includes(step.kind) && !rest;
    hs.dataset.on = hs.hidden ? '0' : '1'; // the Today card decides whether it actually shows (renderTodayCard)
    hs.textContent = rest ? (step.kind === 'hold' ? 'Calm now' : step.secondary || 'Calm now') : step.kind === 'continue' ? 'Continue workout' : /^optional/i.test(step.eyebrow || '') ? 'Start optional workout' : 'Start today\'s workout';
    hs.onclick = rest ? () => { tab('calm'); startCalmNow(); } : () => { tab('train'); go[step.kind](); };
  }
  try { renderTodayCard(); } catch (e) { console.warn('today card', e); }
  $('#nextAlt').onclick = step.kind === 'continue' || step.kind === 'hold' ? endWorkout : step.kind === 'reviewDay' ? () => openSheet(heroWeek) : step.kind === 'restTrain' ? () => { tab('calm'); startCalmNow(); } : () => openOverview();
}
// Home's one line about food (UX sweep #25): the same "left" number as Nutrition's calories card.
function renderHomeFood() {
  const el = $('#homeFood'); if (!el) return;
  const f = foodLeftToday();
  if (!f) { $('#hfTitle').textContent = 'How much to eat each day'; $('#hfSub').textContent = 'Add your weight, height and age'; }
  else {
    const n = Math.round(Math.abs(f.left)).toLocaleString('en-US');
    $('#hfTitle').textContent = NOCAL.on(S) ? 'Log a meal' : f.left >= 0 ? `${n} kcal left` : `${n} kcal above today`; // calorie-free mode (js/nocal.js)
    $('#hfSub').textContent = f.count ? `${f.count} logged today · log a meal` : 'Nothing logged yet · log a meal';
  }
  // Steps against today's target from Home (brief §4): a count that was never read says so, it is never shown as 0.
  { const x = $('#hfExtra'); let fig = null; try { fig = dayFigures(dayKey(Date.now())); } catch { /* no figures yet */ }
    const tags = String(homeFoodLine() || '').split(' · ').filter(t => t && !/ steps today$/.test(t));
    const line = [fig ? HCX.stepLine(fig.steps, fig.stepGoal) : String(homeFoodLine() || '').split(' · ').find(t => / steps today$/.test(t)), ...tags].filter(Boolean).join(' · ');
    if (x) { x.textContent = line; x.hidden = !line; } }
  el.setAttribute('aria-label', `Nutrition: ${$('#hfTitle').textContent}. ${$('#hfSub').textContent}. Opens Nutrition.`);
  renderHomeWeigh();
}
// Weigh-in on a check-in day, straight from Home (ease-of-use pass, 2026-12-09). The check-in itself stays in Nutrition.
function renderHomeWeigh() {
  const el = $('#homeWeigh'); if (!el) return;
  let w; try { w = weighInToday(); } catch { w = null; }
  el.hidden = !w?.due; if (el.hidden) { el.innerHTML = ''; return; }
  if (el.querySelector('#hwKg')) return; // keep what they're typing
  el.innerHTML = `<span class="eyebrow">Weekly check-in</span><b>${w.first ? 'Your first weigh-in' : 'Weigh-in day'}</b>
    <div class="weigh"><label class="field">Today's weight (${w.unit})<input id="hwKg" type="number" inputmode="decimal" step="0.1" placeholder="${w.last ?? 'e.g. 72.5'}"></label><button type="button" class="ghost" id="hwKgSave">Save</button></div>
    <button type="button" class="linkbtn" id="hwWhy" aria-expanded="false">Why?</button>
    <p class="muted small" id="hwWhyText" hidden style="margin:0">Weigh yourself in the morning, after the toilet and before breakfast. Each week the app reads your weight trend in Nutrition and suggests a next step.</p>`;
  $('#hwKgSave').onclick = () => { if (saveWeighIn($('#hwKg').value)) { el.innerHTML = ''; renderHomeWeigh(); } };
  $('#hwKg').onkeydown = e => { if (e.key === 'Enter') $('#hwKgSave').click(); };
  $('#hwWhy').onclick = () => { const t = $('#hwWhyText'); t.hidden = !t.hidden; $('#hwWhy').setAttribute('aria-expanded', String(!t.hidden)); };
}
// Rehab sessions this week (Monday to Sunday): check-in days against the plan's sessions per week.
function rehabWeek(p) {
  const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return { done: Math.min(checkinDays(p.checkins || [], d.getTime()).length, 7), want: p.sessionsPerWeek || 3 };
}
// Home's one line about training (QK, 2026-12-04): plan, day, minutes and this week's count; a tap opens Training.
function renderHomeWorkout(step) {
  const el = $('#homeWorkout'); if (!el) return;
  const w = motivate.weekStatus(S, Date.now()), wk = `${w.done} of ${w.target} this week`;
  const p = activeProgram(), d = p ? programDay() : null;
  $('#hwEyebrow').textContent = step.eyebrow;
  if (trainSec().kind === 'hybrid' && !String(step.kind || '').startsWith('rehab')) {
    // A hybrid week is the programme (js/trainmode.js): Home names today's hybrid session, the same as Training,
    // whatever the gym plan says about today.
    $('#hwEyebrow').textContent = 'Today'; $('#hwTitle').textContent = 'Hybrid athlete'; $('#hwSub').textContent = wk;
    return void hybridMod().then(m => { const t = m.homeToday(); $('#hwTitle').textContent = t.title; $('#hwSub').textContent = `${t.sub} · ${wk}`;
      el.setAttribute('aria-label', `Today: ${t.title}, ${t.sub}. Opens Training.`); }).catch(e => console.warn('hybrid home', e));
  }
  if (step.kind === 'workout') {
    const mins = (it => (it ? warm.dayMinutes(it, warmCount(it)) : 38))(dayItems());
    $('#hwTitle').textContent = p ? p.name : todayName();
    $('#hwSub').textContent = [d?.day?.name, `about ${mins} min`, wk].filter(Boolean).join(' · ');
  } else {
    $('#hwTitle').textContent = step.title;
    // A rehab card counts rehab sessions, the same number as the rehab screen (flow review 2026-12-06 #2).
    const rp = String(step.kind || '').startsWith('rehab') && S.rehab?.active;
    $('#hwSub').textContent = rp ? (r => `${r.done} of ${r.want} rehab sessions this week`)(rehabWeek(rp)) : wk;
  }
  el.setAttribute('aria-label', `${step.eyebrow}: ${$('#hwTitle').textContent}, ${$('#hwSub').textContent}. Opens Training.`);
}
// Check-in slider: shows "–" and is marked unanswered until the person moves it; a saved answer shows its number.
const scale7c = (id, label, lo, hi, saved) => { const has = Number.isInteger(saved) && saved >= 1 && saved <= 7; return `<label class="field slider">${label} <span class="val" id="${id}v">${has ? saved : '–'}</span><input type="range" min="1" max="7" value="${has ? saved : 4}" id="${id}" ${has ? '' : 'data-unanswered aria-valuetext="not answered yet"'}><span class="muted small" style="display:flex;justify-content:space-between"><span>${lo}</span><span>${hi}</span></span></label>`; };
// One tap: Great / OK / Rough maps onto the Hooper scale (1 = very good ... 7 = very bad), js/readyone.js.
// The one readiness answer of the day: Home's card and the workout start sheet both save it here.
function setTodayFeel(feel) {
  const entry = R1.feelEntry(feel);
  S.readiness = S.readiness.filter(x => dayKey(x.at) !== dayKey(entry.at)); S.readiness.push(entry);
  if (S.checkin?.day === todayKey()) delete S.checkin; // today's weights follow the new answer
  delete S.readyOffer; // a new answer is a new offer: an earlier "make today easier" does not carry over to it
  persist(); renderReady();
  try { dayBrainUI.refresh?.(); } catch { /* the overview also waits for a fresh decision */ }
}
$$('[data-feel]').forEach(b => b.onclick = () => {
  setTodayFeel(b.dataset.feel);
  say($('#readyTitle').textContent + '.', { id: 'ready_' + Date.now(), priority: 'high' });
});
// One morning flow (js/morning-flow-ui.js, 23 Dec 2026): after Home's one tap, the same card asks the mood and (on a
// period day) flow and pain, once each. Every answer goes to the store it always used. Nothing here changes the plan.
morningFlowUI.initMorningFlow({ S: () => S, dayKey: t => dayKey(t), feelToday: () => todayCheck(),
  cycle: () => (readFlags().cycleTracking ? cycleMod() : null),
  changed: () => { try { drawHomeCycle(); } catch {} try { dayBrainUI.refresh({ force: true }); } catch {} } });
$('#morningCheck').onclick = () => {
  const c0 = todayCheck() || {}, c = R1.isEstimate(c0) ? { sleepH: c0.sleepH } : c0; // a one-tap estimate: its numbers are not shown or kept as her slider answers (23 Dec 2026)
  // Hours slept: what they typed, else Apple Health's night (optimise pass 2026-12-10: a fixed 7.5 was saved as if typed
  // and overrode Health), else blank: left blank, Health still fills it in later (js/load.js withBandSleep).
  const hSleep = (() => { try { return bandToday(S)?.sleep?.hours; } catch { return null; } })(), sleepV = sleepPrefill(c.sleepH, hSleep);
  openSheet(`<div><span class="eyebrow">Morning check-in · 20 seconds</span><h2 class="display h2" id="rsheetTitle" style="margin-top:6px;font-size:1.3rem">How are you today?</h2></div>
    <label class="field">Hours slept<input id="rdH" type="number" inputmode="decimal" min="0" max="14" step="0.5" value="${sleepV ?? ''}" placeholder="e.g. 7.5"></label>
    ${c.sleepH == null && sleepV != null ? '<p class="muted small" style="margin:-6px 0 0" id="rdHFrom">From Apple Health. Change it if it\'s wrong.</p>' : c.sleepH == null ? '<p class="muted small" style="margin:-6px 0 0" id="rdHFrom">Leave blank if you\'re not sure.</p>' : ''}
    <p class="muted small" style="margin:0" id="rdHow">Move each slider to answer it. One you don't move is left unanswered, not saved as a number.</p>
    ${scale7c('rdS', 'Sleep quality', 'great', 'awful', c.sleepQ)}${scale7c('rdF', 'Tiredness', 'fresh', 'exhausted', c.fatigue)}
    ${scale7c('rdT', 'Stress', 'relaxed', 'very stressed', c.stress)}${scale7c('rdM', 'Muscle soreness', 'none', 'very sore', c.soreness)}
    <button class="cta" type="button" id="rdSave">Save</button>`);
  // 22 Dec 2026 (one-phone brief §2): a slider counts as answered only once it is moved or tapped (js/checkin-entry.js).
  const rdIds = { sleepQ: 'rdS', fatigue: 'rdF', stress: 'rdT', soreness: 'rdM' }, rdAnswered = answeredFrom(c);
  for (const [k, id] of Object.entries(rdIds)) { const el = $('#' + id), mark = () => { rdAnswered[k] = true; el.removeAttribute('data-unanswered'); el.removeAttribute('aria-valuetext'); $('#' + id + 'v').textContent = el.value; };
    el.oninput = mark; el.onchange = mark; el.onpointerdown = mark; el.onkeydown = e => { if (/^(Arrow|Home|End|Page)/.test(e.key) || e.key === ' ' || e.key === 'Enter') mark(); }; }
  $('#rdSave').onclick = () => {
    // A detailed answer supersedes today's one-tap estimate; the one-tap word is kept on it (review 02C).
    const prevFeel = S.readiness.find(x => dayKey(x.at) === dayKey(Date.now()))?.feel;
    // 20 Dec 2026 (QK decision D): hours changed from the device's prefilled night are an explicit correction
    // (sleepFix: the device figure and when it was corrected) and win for that day; an unchanged or untouched figure is
    // not, so the recorded night stays the source (js/daily-inputs.js resolveSleepDay). Earlier corrections are kept.
    const typedH = parseFloat($('#rdH').value) || null, prevSame = S.readiness.find(x => dayKey(x.at) === dayKey(Date.now()));
    const devH = hSleep > 0 && hSleep < 24 ? Math.round(hSleep * 2) / 2 : (prevSame?.sleepFix ? +prevSame.sleepFix.from : null); // the device's night, as prefilled
    const fix = typedH != null && devH != null && Math.abs(typedH - devH) >= 0.25 ? { sleepFix: { from: devH, at: Date.now() }, ...(prevSame?.sleepFix ? { sleepFixes: [...(prevSame.sleepFixes || []), prevSame.sleepFix] } : {}) } : {};
    const built = buildCheckin({ values: Object.fromEntries(Object.entries(rdIds).map(([k, id]) => [k, +$('#' + id).value])), answered: rdAnswered, sleepH: typedH, now: Date.now(), extra: { ...fix, ...(prevFeel ? { feel: prevFeel } : {}) } });
    if (!built.entry) { toast(built.message); return; }
    const entry = built.entry;
    // A part-answered save never wipes a full answer already given today: the earlier answers stay for the questions left alone.
    if (!built.full && prevSame?.detailed) { toast('Your full check-in from earlier today is kept. Move all four sliders to replace it.'); return; }
    S.readiness = S.readiness.filter(x => dayKey(x.at) !== dayKey(entry.at)); S.readiness.push(entry); if (S.checkin?.day === todayKey()) delete S.checkin; delete S.readyOffer; persist(); closeSheet(); renderReady();
    if (!built.full) toast(built.answered.length ? `Saved ${built.answered.length} of 4 answers. The rest stay unanswered.` : 'Saved your hours of sleep.');
    say(`${$('#readyTitle').textContent}.`, { id: 'ready_' + Date.now(), priority: 'high' });
  };
};
$('#trainLogLine')?.addEventListener('click', e => { const b = e.target.closest('[data-trainlog]'); if (b) $(b.dataset.trainlog === 'log' ? '#checkinBtn' : '#logSession').click(); });
$('#logSession').onclick = () => {
  const firstToday = [...S.sessions, ...S.checkins].filter(s => dayKey(s.at) === dayKey(Date.now())).map(s => s.at).sort()[0];
  const guess = firstToday ? Math.max(10, Math.round((Date.now() - firstToday) / 60000) + 5) : 45;
  openSheet(`<div><span class="eyebrow">Session effort</span><h2 class="display h2" id="rsheetTitle" style="margin-top:6px;font-size:1.3rem">How hard was today's session?</h2>
    <p class="muted small" style="margin:6px 0 0">Rate the whole session now, or any time in the next half hour. 0 = rest, 3 = moderate, 5 = hard, 7 = very hard, 10 = maximal.</p></div>
    <label class="field slider">Effort <span class="val" id="rpeV">5</span><input type="range" min="0" max="10" value="5" id="rpe"></label>
    <label class="field">Minutes<input id="mins" type="number" inputmode="numeric" value="${Math.min(guess, 180)}"></label>
    <button class="cta" type="button" id="loadSave">Save</button>`);
  $('#rpe').oninput = e => $('#rpeV').textContent = e.target.value;
  $('#loadSave').onclick = () => {
    const s = { at: Date.now(), rpe: +$('#rpe').value, minutes: Math.max(0, parseInt($('#mins').value) || 0) };
    S.loads.push(s); persist(); closeSheet(); renderReady(); toast('Saved: ' + sessionLoad(s) + ' training points');
  };
};
function renderLoad() {
  const weeks = [7, 6, 5, 4, 3, 2, 1, 0].map(w => weekStats(S.loads, Date.now() - w * 7 * 864e5).load);
  const sp = loadSpike(S.loads), wk = weekStats(S.loads);
  $('#loadNow').textContent = S.loads.length ? wk.load + ' points' : '–';
  $('#loadDelta').textContent = sp.ratio ? `${sp.ratio >= 1 ? '+' : ''}${Math.round((sp.ratio - 1) * 100)}% vs usual` : '';
  $('#loadDelta').style.color = sp.spike ? 'var(--warn)' : 'var(--muted)';
  if (!S.loads.length) return;
  const max = Math.max(...weeks, 1), W = 360, H = 130, bw = (W - 40) / 8;
  $('#loadChart').innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Weekly training load, last 8 weeks">${weeks.map((v, i) => { const h = v / max * (H - 30); return `<rect x="${30 + i * bw + 4}" y="${H - 20 - h}" width="${bw - 8}" height="${h}" rx="5" style="fill:${i === 7 ? (sp.spike ? 'var(--warn)' : 'url(#zoneStroke)') : 'var(--surface-2)'}"/><text x="${30 + i * bw + bw / 2}" y="${H - 5}" text-anchor="middle" style="fill:var(--muted)" font-size="10" font-family="IBM Plex Mono, monospace">${i === 7 ? 'now' : '-' + (7 - i) + 'w'}</text>`; }).join('')}</svg>`;
  $('#loadNote').textContent = (sp.spike ? 'This week is well above your usual. Big jumps raise injury risk, so build up gradually. ' : '') + (wk.monotony > 2 ? 'Most days are the same effort. Mix in some easier days.' : 'Effort × minutes for each session you rate.');
}

/* ---------- Studio ---------- */
let studioGroup = 'Coaching', studioRec = null, studioHave = new Set(), studioBusy = false;
async function renderStudio() {
  const cues = (await studioMod()).cueList(heardLines()); studioHave = new Set(await listClipIds());
  const groups = [...new Set(cues.map(c => c.group))];
  $('#studioGroups').innerHTML = groups.map(g => `<button type="button" class="mchip ${g === studioGroup ? 'on' : ''}" data-sg="${esc(g)}">${esc(g)}</button>`).join('');
  const done = cues.filter(c => studioHave.has(c.id)).length;
  $('#studioBar').style.width = (done / cues.length * 100) + '%';
  $('#studioCount').textContent = `${done} of ${cues.length} lines recorded`;
  $('#studioList').innerHTML = cues.filter(c => c.group === studioGroup).map(c => `<div class="studio-row" data-cue="${c.id}"><span>${esc(c.text)}${studioHave.has(c.id) ? ' <span class="done">✓ recorded</span>' : ''}</span>
    <span class="acts"><button type="button" data-act="rec">${studioRec?.id === c.id ? 'Stop' : 'Record'}</button>${studioHave.has(c.id) ? '<button type="button" data-act="play">Play</button><button type="button" data-act="del">✕</button>' : ''}</span></div>`).join('');
  if (studioRec) $(`[data-cue="${studioRec.id}"] [data-act=rec]`)?.classList.add('rec');
}
// The Studio is QK's tool, not the client's: it shows only after the app is opened once with ?studio=1 on that phone.
try { if (new URLSearchParams(location.search).has('studio')) localStorage.setItem('qk_studio', new URLSearchParams(location.search).get('studio') === '0' ? '0' : '1'); } catch {}
$('#studioCard').hidden = (() => { try { return localStorage.getItem('qk_studio') !== '1'; } catch { return true; } })();
$('#studioCard').addEventListener('toggle', () => { if ($('#studioCard').open) renderStudio(); });
$('#studioGroups').onclick = e => { const b = e.target.closest('[data-sg]'); if (b) { studioGroup = b.dataset.sg; renderStudio(); } };
$('#studioList').onclick = async e => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  const id = b.closest('[data-cue]').dataset.cue, act = b.dataset.act;
  if (studioBusy) return; // the microphone is still starting or a clip is still saving: a second tap must not start another recording
  studioBusy = true; if (act === 'rec' && studioRec?.id !== id) b.textContent = 'Starting…';
  try {
    if (act === 'rec') {
      if (studioRec?.id === id) { const blob = await studioRec.r.stop(); studioRec = null; await saveClip(id, blob); toast('Saved'); }
      else { if (studioRec) await studioRec.r.stop(); studioRec = { id, r: await startRecording() }; }
    } else if (act === 'play') { const blob = await getClip(id); if (blob) new Audio(URL.createObjectURL(blob)).play(); }
    else if (act === 'del') { await deleteClip(id); }
  } catch (err) { toast(err?.message === 'recording_unsupported' ? 'This browser can\'t record audio. Try a recent Safari, Chrome or Firefox.' : 'Microphone not available. Allow microphone access for this site.'); studioRec = null; }
  studioBusy = false;
  renderStudio();
};
$('#studioExport').onclick = async () => { const data = await exportClips(); if (!Object.keys(data.clips).length) return toast('Record some lines first.'); downloadJSON(`shred-voice-${Date.now()}.json`, data); };

/* ---------- Athlete Combine (js/combine/) ---------- */
function tapGates(prompts) {
  // Size the drawing canvas to the video before the taps are read: the tap maths uses the canvas size, and for an
  // upload the canvas is otherwise only sized once playback starts, so the first taps landed in the wrong place.
  const v = $('#video'), c = $('#overlay');
  if (v?.videoWidth && (c.width !== v.videoWidth || c.height !== v.videoHeight)) { c.width = v.videoWidth; c.height = v.videoHeight; }
  return new Promise(res => { live.gateWait = { prompts, res }; $('#viewport').classList.add('calibrating'); $('#status').textContent = prompts[0]; });
}
initCombine({ $, esc, S, persist, say, toast, lib: LIB, maxTest: () => { const m = TG.maxTestAllowed(S, { now: Date.now() }); if (m.ok && condNow().noMax) return { ok: false, why: 'All-out tests are off for you for now. A doctor who knows you can say when they are fine.' }; return m.ok ? LCU.generalCheck() /* 23 Dec 2026: nothing known about her is not clearance; one general question, at most once a day */ : m; }, isAthlete: () => isAthlete(), saveFile, // saveFile: 22 Dec 2026, the results CSV (js/perflab-history-ui.js)
  // The sport and position picked in the Performance lab is the training programme's too (QK, 2026-12-02: picked
  // defensive midfielder, the programme stayed cricket all-rounder from an earlier chat).
  setAthlete: (sport, role) => {
    if (!sport || !role || (S.athlete?.sport === sport && S.athlete?.role === role)) return false;
    const phase = S.athlete?.phase || 'pre';
    S.athlete = { sport, role, phase, season: { start: Date.now(), matchDays: [] } };
    S.program = { id: `ath-${sport}-${role}-${phase}`, start: Date.now(), blockStart: Date.now(), block: 1, log: [] };
    persist(); renderPrograms(); renderToday(); return true;
  },
  startTest: (mode, source, file, opts) => { if (source === 'file' && !file) return; startLive({ mode, source, file, opts }); },
  openProgram: id => showProgram(id) });

/* ---------- Cycle tracking (off by default; on for women who say yes at sign-up) ----------
   Lives in its own encrypted store (js/cycle/store.js). Nothing from it goes into S, the coach voice,
   session exports or the error log. */
function applyCycleFlag() {
  // Under 18 (her own answer at sign-up): the Profile switch can't turn period tracking on; the note says why.
  const minor = S.profile.ageBand === 'under18';
  if (minor && readFlags().cycleTracking) setFlag('cycleTracking', false);
  // A man never sees period tracking (product owner, 2026-12-06), in Profile as at sign-up.
  const man = S.profile.gender === 'man'; // their own sign-up answer (the profile's default sex is 'male', so not that)
  if (man && readFlags().cycleTracking) setFlag('cycleTracking', false);
  $('#profileCycle').closest('label').hidden = man; drawMeCycle();
  $('#profileCycle').disabled = minor; $('#profileCycleNote').hidden = !minor; $('#profileCycleNote').textContent = minor ? ABOUT_NOTES.under18 : '';
  const on = readFlags().cycleTracking; if (!on) LNX.syncChannel('cycle', []); /* tracking off: no period reminders left on the lock screen */ if ($('#homeCycle')) $('#homeCycle').hidden = !cycleHomeCard(S, { tracking: on }); /* a hidden feature hides the card too; 'Hide details on Home' only makes it plain (19 Dec 2026) */ $('#cycle .back').hidden = false; /* five tabs for everyone; Cycle opens from the Home card (QK, 2026-12-13) */ drawHomeCycle(); if (!on && $('#cycle').classList.contains('on')) tab('today'); $('#flagCycle').checked = on; $('#profileCycle').checked = on; }
// Availability is not tracking: opening it shows Cycle's own consent screen; nothing is saved before she agrees.
function drawMeCycle() { const b = $('#meCycle'); if (b) b.hidden = !cycleEntry(S, { tracking: !!readFlags().cycleTracking }); drawCycleSwitch(); } // one visibility rule (js/cycle/visibility.js); own records always reachable (QK decision L, 20 Dec 2026)
function drawCycleSwitch() {
  const row = $('#cycleShowRow'); if (!row) return;
  const shown = cycleSwitchShown(S, { tracking: !!readFlags().cycleTracking });
  row.hidden = !shown; $('#cycleShowNote').hidden = !shown || !cycleHidden(S); $('#cycleShow').checked = !cycleHidden(S);
}
$('#cycleShow')?.addEventListener('change', e => {
  (S.prefs ||= {}).cycleHidden = !e.target.checked; persist(); applyCycleFlag(); drawMeCycle();
  try { renderToday(); } catch {}
  toast(e.target.checked ? 'Cycle is shown on Home and in Longevity again' : 'Cycle is hidden from Home and Longevity. Your records are kept.');
});
const exploreCycle = () => cycleMod().then(m => { m.exploreCycle(); tab('cycle'); });
$('#meCycle')?.addEventListener('click', exploreCycle);
$('#flagCycle').onchange = e => { setFlag('cycleTracking', e.target.checked); applyCycleFlag(); };
$('#profileCycle').onchange = e => { setFlag('cycleTracking', e.target.checked); applyCycleFlag(); };


/* ---------- Personalised sign-up (js/onboarding.js; product owner's flow, 2026-11-27) ----------
   Asked once, on the welcome screen. A man never sees period tracking; a woman (or "Other or prefer not to say") aged
   13 or over is asked whether she would like to track her periods. Skipping changes nothing and asks again next time.
   The period answer only sets the switches; it is not kept in the profile. */
// 25 Dec 2026 (first open): the answers, the drawing of this step and its taps live in js/signup-about.js, so the
// small start file (js/first-open.js) can show this step before the rest of the app has arrived. Same code, one copy.
bindAbout({ onCycleSetup: (cur, k, v) => cycleSetup.nextSetup(cur, k, v) });
/** Applies the answers when they tap Next. Returns where to go, or null if they skipped or left a question open. */
function applyAbout() {
  const yrs = Math.round(+$('#aboutYears')?.value); if (yrs >= 13 && yrs <= 99) { about.years = yrs; if (S.profile.age !== yrs) S.profile.ageSetAt = Date.now(); S.profile.age = yrs; $('#pAge') && ($('#pAge').value = yrs); persist(); }
  about.age = ageBandOf(about.years);
  if (S.profile.aboutDone || !about.gender) return null;
  // Complete brief (13 Dec 2026), stage 7: period, pregnancy and life-stage questions are asked only inside the private
  // Cycle route, after consent. Sign-up records sex and age only; it never switches tracking on.
  const a = { gender: about.gender, age: about.age };
  const r = personalise(a);
  if (r.ask.age && !a.age) return null; // age still open: ask again next time
  if (a.age === 'under18' && readFlags().cycleTracking) setFlag('cycleTracking', false);
  S.profile.gender = about.gender; S.profile.ageBand = a.age || null; S.profile.aboutDone = true;
  S.profile.sexGiven = !!r.sex; // "Other or prefer not to say": not given, so nothing treats them as a man by default (js/person.js)
  if (r.sex) { S.profile.sex = r.sex; $('#pSex').value = r.sex; } else { S.profile.sex = 'male'; $('#pSex').value = ''; }
  persist(); applyCycleFlag();
  try { if (r.intent) localStorage.setItem('shred_onboard_intent', r.intent); } catch {}
  // "Your cycle" answers wait on this phone until the cycle screen's own consent, then move into its encrypted store.
  // ("Not right now: pregnant / after a birth" already opens pregnancy mode, which asks for the due or birth date.)
  const cyc = about.cycle;
  if (r.flags.cycleTracking && cycleSetup.answered(cyc)) cycleSetup.holdPending(cyc, (() => { try { return cycleLocalUserId(); } catch { return null; } })()); // memory only until Cycle consent
  return r.route;
}

/* ---------- Boot ---------- */
const skinOpts = () => ({ S, N, persist: () => persist(), toast: m => toast(m), cycleTags: keys => cycleMod().then(c => c.cycleTagsFor(keys)), place: () => { const c = S.prefs?.prayer; if (!c?.city) return null; if (c.city === 'My location' && c.here) return { name: c.here.near ? `near ${c.here.near}` : 'your location', lat: c.here.lat, lng: c.here.lng }; const x = prayer.city(c.city); return x ? { name: x.name, lat: x.lat, lng: x.lng } : null; } });
try { if (PERSON.markSexGiven(S.profile)) persist(); } catch (e) { console.warn('person', e); }
try { const ce = $('#clEmail'); if (ce && !ce.value) ce.value = signInEmail(S.profile); } catch {} // the email typed at sign-up fills the sign-in box; nothing is sent until they press the button
try { initMeSections(); } catch (e) { console.warn('me sections', e); }
try { initLearnOffer({ S: () => S, persist: () => persist(), toast: m => toast(m), held: () => { try { return !!gateNow()?.restricted; } catch { return true; } }, reminders: () => syncTrainReminders(true), changed: () => { try { renderToday(); } catch {} } }); } catch (e) { console.warn('learn offer', e); }
try { HIU.initHealthIntake({ S: () => S, persist: () => persist(), toast: m => toast(m), goSettings: () => tab('progress'), changed: () => { try { stageChanged(); renderHome(); } catch {} } }); } catch (e) { console.warn('health profile', e); }
try { LCU.initLifeCard({ S: () => S, persist: () => persist(), toast: m => toast(m), changed: () => { stageChanged(); try { HIU.renderCard(); } catch {} }, session: () => { try { return decisionFacts().session; } catch (e) { console.warn('stage card: session', e?.message); return null; } }, checkedIn: () => { try { return !!decisionFacts().checkin; } catch { return false; } },
  train: () => tab('train'), shorter: () => { try { DEC.openTimeToday(); } catch { tab('train'); } }, calm: () => tab('brain'), cycleOffer: () => { try { if (cycleEligible()) obCycleNext ||= 'explore'; } catch {} } }); LCU.renderHome(); } catch (e) { console.warn('life stage card', e); }
applyCycleFlag(); mountOrbs(); bindPlan(); bindProfile(); bindPersonal(); renderTrain(); renderToday(); applyMute(); renderTestHistory();
// Speed (2026-12-09, changed 25 Dec 2026, Brief 01 section 3): the restaurant lists (js/places-*.js, about 30 files)
// are not part of start-up, and no longer start on the first tap either (that put some 30 downloads in the middle of
// the person's first touch). They load when the phone is idle after start-up, and at once when food is the subject:
// opening Food (js/food.js renderFood) or a food message to Muhammad (js/chatui.js). On "data saver" they wait for that.
{ const lists = () => loadPlaces().catch(() => {});
  const saver = !!navigator.connection?.saveData;
  if (!saver) { if (typeof requestIdleCallback === 'function') requestIdleCallback(lists, { timeout: 6000 }); else setTimeout(lists, 2500); } } // [J] 6 s ceiling: the lists are in before most people reach Food
const joined = () => !!(S.profile?.name || S.profile?.signedUp); // the short sign-up makes the name optional (2026-12-12)
if (joined()) {
  // Returning client: straight to Today. The first tap anywhere wakes the voice (phones need a tap before sound).
  $('#welcome').hidden = true;
  // No pose-model warm-up here (QK 18 Dec 2026): building it makes a WebGL context on the main thread, which held the
  // whole app for 3-7 s on a Mac and froze QK's iPhone on the Skin page. The camera screens load it when they open.
  document.addEventListener('pointerdown', () => { try { speechSynthesis.speak(new SpeechSynthesisUtterance('')); } catch {} }, { once: true });
} else { try { globalThis.__firstOpen?.notJoined(); } catch {} } // 25 Dec 2026: js/first-open.js takes Welcome off early for a saved person; if this check disagrees, it goes back
// Home-screen shortcut or a shared link: ?calm=now opens Sukoon.
// 17 Dec 2026: both shortcuts are quick starts (the shared record in js/usage.js quickStart); opening one is not a session.
if (new URLSearchParams(location.search).has('calm') || location.hash === '#calm') { $('#welcome').hidden = true; tab('calm'); startCalmNow(); try { usageQuickStart(S, 'quiet'); persist(); } catch {} }
// A notification tap: ?tab=food opens Food (check-in day, or a plan the app updated); the reminders in js/localnotify.js
// open their own screen the same way.
else if (['food', 'train', 'today', 'progress', 'calm', 'brain', 'mind', 'health', 'longevity', 'combine', 'cycle', 'rehab'].includes(new URLSearchParams(location.search).get('tab')) && joined()) { $('#welcome').hidden = true; tab(new URLSearchParams(location.search).get('tab'), 'link'); }
// "Log a meal" shortcut and photos shared from the gallery/WhatsApp open Food (js/food.js reads the shared photo).
if (['snap', 'shared'].includes(new URLSearchParams(location.search).get('food')) && joined()) { $('#welcome').hidden = true; tab('food'); try { usageQuickStart(S, 'meal'); persist(); } catch {} }
// From a calendar reminder or the app-icon shortcut: ?start=today opens straight into today's workout.
if (new URLSearchParams(location.search).get('start') === 'today' && joined()) { $('#welcome').hidden = true; tab('today'); if (activeProgram()) setTimeout(startFlow, 500); }
// First run (js/journey.js): name, main focus, goal (physical health only), about you, height and weight, daily
// activity, then the plan with training, food and mind, and an email to save it.
// Short sign-up (QK, 2026-12-12, docs/research/ux-benchmark-2026-12-12-mind-signup-overall.md 4.6): six screens at most.
// Focus, goal (or sport and position, or the injury), about you, height and weight, training, plan. Everything else is
// asked later, one question a day on Home (js/laterq.js). OB_ALL also lists the retired screens so they stay hidden.
// The nine stages (QK complete brief, 13 Dec 2026, section 2): Welcome · About you · Primary goal · Lifestyle · Your plan
// (route questions only) · Nutrition · Optional health · Personalised plan · Home. Screens map onto stages below.
const OB_STEPS = ['ob2', 'obAbout', 'obBody', 'obRoute', 'obLife', 'obGoal', 'obSport', 'obRole', 'obInjury', 'obHybridQ', 'obWell', 'obTrain', 'obFood', 'obMind', 'obHealth', 'obBloods', 'ob3']; // 23 Dec 2026 (female brief): the health step, with the "Cycle & life stage" card, now comes BEFORE the bloods step, so no test is offered before she has been asked
const OB_ALL = [...OB_STEPS, 'obPosture', 'obActivity'];
const OB_STAGE = { obAbout: 'about', obBody: 'about', obRoute: 'goal', obLife: 'lifestyle', obGoal: 'plan', obSport: 'plan', obRole: 'plan', obInjury: 'plan', obHybridQ: 'plan', obWell: 'plan', obTrain: 'plan', obFood: 'food', obMind: 'health', obBloods: 'health', obHealth: 'health', ob3: 'review' };
const obHist = []; let obCur = 'ob2';
let obRoute = null; // 'cycle' when she chose to track her periods (js/onboarding.js)
// The sign-up draft (js/signup-draft.js): owner-scoped, on this phone only, never holding cycle or reproductive answers.
const OB_DRAFT_KEY = 'shred_signup_draft';
const obOwner = () => { try { return cloud?.uid || cycleLocalUserId(); } catch { return null; } };
let obDraft = null;
function saveObDraft() { try { if (obDraft) { localStorage.setItem(OB_DRAFT_KEY, JSON.stringify(obDraft)); if (milestone(S, 'draft_saved')) persist(); } } catch { /* storage blocked: the draft lives for this session */ } }
function loadObDraft() { try { return SD.loadDraft(localStorage.getItem(OB_DRAFT_KEY), obOwner()); } catch { return null; } }
const draftSet = (sec, k, v) => { if (!obDraft) obDraft = SD.blankDraft(obOwner()); obDraft = SD.setAnswer(obDraft, sec, k, v); saveObDraft(); };
let obAth = null; // the sport, role, level and season being chosen: becomes S.athlete only on Use my plan
let obHyb = null; // the gym + running week being chosen: becomes S.hybrid only on Use my plan
let obArea = null, obGoalKey = null, obHybrid = false; // obHybrid: picked Hybrid athlete on the focus step (area stays 'physical')
const obStep = (n, back = false) => {
  const id = typeof n === 'number' ? [null, 'ob2', 'ob3'][n - 1] : n;
  if (!back && obCur !== id) obHist.push(obCur);
  obCur = id; $('#obBack').hidden = !obHist.length;
  OB_ALL.forEach(x => $('#' + x).hidden = x !== id);
  $('#obIntro').hidden = id !== 'ob2'; $('#welcome').classList.toggle('stepped', id !== 'ob2');
  // Step counter: physical health has one more question (the goal).
  // Each branch has its own questions: physical health the goal, athletes their sport and position, rehab the injury.
  // Route-aware progress: the stages this route shows (rehab and wellbeing have no food stage).
  // Short path (20 Dec 2026): count only the stages it shows (no food or health; no Lifestyle where the week asks the limit).
  const order = SD.stagesFor(obDraft?.route).filter(s => !shortPlan() || !(s === 'food' || (s === 'lifestyle' && shortTrainRoute()))), i = Math.max(0, order.indexOf(OB_STAGE[id]));
  if (obDraft && id !== 'ob2') { obDraft = { ...obDraft, screen: id }; saveObDraft(); } // resume here after a restart
  $('#obProgress').hidden = id === 'ob2'; if ($('#obPrivacy')) $('#obPrivacy').hidden = id !== 'ob2';
  $('#obStepText').textContent = id === 'ob3' ? 'Last step' : `Step ${i + 1} of ${order.length + 1}`;
  $('#obBar').style.width = `${Math.round((i + 1) / (order.length + 1) * 100)}%`;
  $('#welcome').scrollTo?.(0, 0);
};
// Back: one screen at a time. The screens keep what was tapped; a new focus clears the answers that hung off the old one.
$('#obBack').onclick = () => { const prev = obHist.pop(); if (prev === 'obHealth') HIU.drawSignup(() => afterHealth()); /* back to the conditions view, answers shown */ if (prev) obStep(prev, true); };
// Three main ways in (QK, 2026-12-02): physical health, professional athlete, injury rehab; mind is part of every plan
// (the sleep and stress step and the Mind tab). "Mainly mind and sleep" stays as a last, quieter option.
// Hybrid athlete sits on this first choice, next to physical health and the competitive athlete (QK, 2026-12-10).
// It is stored as area 'physical' (focus 'train') with goal 'hybrid', so the later steps treat it as physical health;
// obHybrid only drops the goal question from the step counter.
const OB_HYBRID = '<button type="button" id="obHybrid" data-area="hybrid" data-focus="train"><b>Hybrid athlete</b><span>Run and lift</span></button>';
// Stage 3: five routes (js/signup-draft.js ROUTES); data-area keeps the identifiers the rest of the app uses.
function drawObAreas() { drawRoutes(); } // 25 Dec 2026: the drawing is in js/signup-about.js, shared with js/first-open.js
function drawObAreasOld() { $('#obAreas').innerHTML = [...journey.AREAS.filter(a => a.id !== 'mental'), ...journey.AREAS.filter(a => a.id === 'mental')].map(a => `<button type="button" data-area="${a.id}" data-focus="${a.focus}"><b>${esc(a.label)}</b><span>${esc(a.sub)}</span></button>${a.id === 'performance' ? OB_HYBRID : ''}`).join(''); }
const toAbout = () => { renderAbout(); if ($('#aboutName') && S.profile.name) $('#aboutName').value = S.profile.name; obStep('obAbout'); };
const toRoute = () => { drawObAreas(); obStep('obRoute'); };
const beginSignUp = () => { try { milestone(S, 'signup'); } catch {} obDraft ||= loadObDraft() || SD.blankDraft(obOwner()); saveObDraft(); toAbout(); }; // sign-up begun (17 Dec 2026)
$('#obMake').onclick = beginSignUp; // 19 Dec 2026: also js/entry-ui.js for a plan link, without a synthetic click
// Sign in: the existing email code in Me › Your coach. Nothing is set up or invented for them meanwhile.
$('#obSignIn').onclick = () => { $('#welcome').hidden = true; bindPlan(); renderToday(); tab('progress'); setTimeout(() => { const c = $('#coachLink'); if (c) { c.hidden = false; c.open = true; c.scrollIntoView?.({ block: 'center' }); } }, 300); };
$('#obExplore').onclick = () => { $('#qkStart').hidden = false; $('#obStart').hidden = true; $('#qkStart').scrollIntoView?.({ block: 'start' }); };
$('#obRoute').onclick = e => {
  const b = e.target.closest('[data-area]'); if (!b) return;
  try { milestone(S, 'route_selected'); } catch {}
  obDraft = SD.chooseRoute(obDraft || SD.blankDraft(obOwner()), b.dataset.route || (b.dataset.area === 'hybrid' ? 'hybrid' : b.dataset.area === 'performance' ? 'sport' : b.dataset.area === 'mental' ? 'wellbeing' : b.dataset.area)); saveObDraft();
  obAth = obDraft.route === 'sport' ? obAth : null; obHyb = obDraft.route === 'hybrid' ? obHyb : null; // a new route clears the old route's choices
  obHybrid = b.dataset.area === 'hybrid'; obArea = obHybrid ? 'physical' : b.dataset.area;
  // A changed mind (Back, then another focus): drop what belonged to the earlier choice.
  if (obArea !== 'performance') delete S.athlete; if (obArea !== 'rehab') delete S.profile.injuryArea; if (!obHybrid) delete S.hybridOffer; delete S.profile.goal; obGoalKey = null;
  // (No pose-model warm-up here: it blocks the main thread for seconds; the camera screens load it when they open.)
  if (obHybrid) { S.profile.area = 'physical'; S.profile.focus = 'train'; obGoalKey = 'hybrid'; S.profile.goal = 'hybrid'; noteRoute(S, 'physical'); persist(); return toLifeOrQs(); }
  S.profile.area = obArea; S.profile.focus = b.dataset.focus; noteRoute(S, obArea); persist(); // 23 Dec 2026 (Codex P7): the route they arrived by, kept once
  if (obArea !== 'physical' && obArea !== 'performance') { obGoalKey = journey.goalFor(obArea); if (obGoalKey) S.profile.goal = obGoalKey; persist(); }
  toLifeOrQs();
};
// After stage 4, the route's own questions (stage 5). Only what the chosen route needs.
function toRouteQs() {
  if (obHybrid) return toHybridQ();
  if (obArea === 'physical') { drawObGoals(); return obStep('obGoal'); }
  if (obArea === 'performance') { drawObSports(); return obStep('obSport'); }
  if (obArea === 'rehab') { drawObInjuries(); return obStep('obInjury'); }
  drawObWell(); obStep('obWell');
}
/* Stage 4 · Lifestyle. Work sets the daily-movement estimate once (no double counting with steps). */
const OB_WORK_BAND = { seated: 'sitting', mixed: 'light', feet: 'active', physical: 'very' };
const OB_SHIFTS = [['regular', 'Regular hours'], ['changing', 'Changing shifts']];
const OB_LIMIT = [['none', 'No'], ['yes', 'Yes']];
/* Short path (launch switch shortPlan; pre-launch simplicity pass, 20 Dec 2026). Three decisions, then the preview:
   about you (age and sex, the eligibility answers), the goal, and the week. The safety question "Any limits on exercise?"
   is never dropped: on routes with a training screen (physical health, sport) it is asked there, next to where and how
   often; on the other routes (hybrid, rehab, wellbeing) Lifestyle shows only that question. In the short path it must be
   answered (no "Do this later"); "No", or the place after "Yes", moves on by itself, as the goal and route choices do.
   Work, experience and shifts keep their defaults (work sets the activity estimate, asked later on Home, js/laterq.js). */
const shortTrainRoute = () => shortPlan() && !obHybrid && (obArea === 'physical' || obArea === 'performance');
const toLifeOrQs = () => shortTrainRoute() ? toRouteQs() : toLife();
const limitQ = () => $('#obLimit').closest('.about-q');
const limitAnswered = () => !!(S.profile.limitation || S.profile.limitationNone);
function placeLimitQ(host) { const q = limitQ(), before = host === 'obTrain' ? $('#obTrainErr') : $('#obLifeNext'); if (q.parentElement !== before.parentElement || q.nextElementSibling !== before) before.before(q); }
function drawObLimit() {
  const lim = S.profile.limitation ? 'yes' : (S.profile.limitationNone ? 'none' : null);
  $('#obLimit').innerHTML = OB_LIMIT.map(([k, l]) => `<button type="button" class="${lim === k ? 'on' : ''}" data-limit="${k}" aria-pressed="${lim === k}"><b>${l}</b></button>`).join('');
  $('#obLimitWhere').hidden = lim !== 'yes';
  $('#obLimitWhere').innerHTML = AREAS.map(a => { const on = S.profile.limitation?.area === a; return `<button type="button" class="${on ? 'on' : ''}" data-limwhere="${esc(a)}" aria-pressed="${on}"><b>${esc(a)}</b></button>`; }).join('');
}
/** The limit answer (both screens). Returns 'none' | 'yes' | 'area' when the tap was on it, else null. */
function obLimitTap(e) {
  const l = e.target.closest('[data-limit]'), lw = e.target.closest('[data-limwhere]');
  if (l) { if (l.dataset.limit === 'none') { delete S.profile.limitation; S.profile.limitationNone = true; } else { S.profile.limitation ||= { at: Date.now() }; delete S.profile.limitationNone; } draftSet('lifestyle', 'limitation', l.dataset.limit); carryLimitation(S.profile, Date.now()); persist(); return l.dataset.limit; }
  if (lw) { S.profile.limitation = { area: lw.dataset.limwhere, at: Date.now() }; delete S.profile.limitationNone; draftSet('lifestyle', 'limitationArea', lw.dataset.limwhere); carryLimitation(S.profile, Date.now()); persist(); return 'area'; } // 23 Dec 2026: into profile.pain, which the workout builder reads (js/limits.js)
  return null;
}
function drawObLife() {
  const pick = (list, key, attr) => list.map(([k, l]) => { const on = S.profile[key] === k; return `<button type="button" class="${on ? 'on' : ''}" data-${attr}="${k}" aria-pressed="${on}"><b>${esc(l)}</b></button>`; }).join('');
  $('#obWork').innerHTML = pick(SD.WORK, 'workType', 'work');
  $('#obExp').innerHTML = pick(SD.EXPERIENCE, 'trainingAge', 'exp');
  $('#obShifts').innerHTML = pick(OB_SHIFTS, 'shifts', 'shift'); // not shown since 23 Dec 2026: nothing used the answer (audit finding 6)
  placeLimitQ('obLife'); drawObLimit();
  const sh = shortPlan(); // short path: only the limit question, and it must be answered
  for (const id of ['obWork', 'obExp', 'obShifts']) $('#' + id).closest('.about-q').hidden = sh;
  $('#obLifeSkip').hidden = sh; $('#obLifeNext').hidden = sh && !S.profile.limitation; // "Yes" without a listed place can still go on
  $('#obLifeTitle').textContent = sh ? 'Before your plan' : 'Your usual week';
}
const toLife = () => { drawObLife(); obStep('obLife'); };
$('#obLife').onclick = e => {
  const lt = obLimitTap(e);
  if (lt) { drawObLife(); if (shortPlan() && lt !== 'yes') toRouteQs(); return; } // short path: the answer moves on
  const w = e.target.closest('[data-work]'), x = e.target.closest('[data-exp]'), sh = e.target.closest('[data-shift]');
  if (w) { S.profile.workType = w.dataset.work; S.profile.stepsBand = OB_WORK_BAND[w.dataset.work]; markAsked('activity'); draftSet('lifestyle', 'work', w.dataset.work); }
  else if (x) { S.profile.trainingAge = x.dataset.exp; draftSet('lifestyle', 'experience', x.dataset.exp); }
  else if (sh) { S.profile.shifts = sh.dataset.shift; draftSet('lifestyle', 'shifts', sh.dataset.shift); }
  else return;
  persist(); drawObLife();
};
$('#obLifeNext').onclick = () => toRouteQs();
$('#obLifeSkip').onclick = () => toRouteQs();
/* Stage 5 · General wellbeing: one priority, a time of day, and a first step. No gym, calories or days. */
const OB_WELL = [['sleep', 'Sleep', 'Wind down and sleep better'], ['stress', 'Stress', 'Calm in a few minutes'], ['focus', 'Focus', 'Clearer, steadier attention'], ['move', 'Everyday movement', 'Walk and move more']];
const OB_WELL_TIME = [['morning', 'Morning'], ['evening', 'Evening'], ['any', 'Any time']];
function drawObWell() {
  const w = S.profile.wellbeing || {};
  $('#obWellPick').innerHTML = OB_WELL.map(([k, l, sub]) => `<button type="button" class="${w.priority === k ? 'on' : ''}" data-well="${k}" aria-pressed="${w.priority === k}"><b>${esc(l)}</b><span>${esc(sub)}</span></button>`).join('');
  $('#obWellTime').innerHTML = OB_WELL_TIME.map(([k, l]) => `<button type="button" class="${w.time === k ? 'on' : ''}" data-welltime="${k}" aria-pressed="${w.time === k}"><b>${esc(l)}</b></button>`).join('');
}
$('#obWell').onclick = e => {
  const a = e.target.closest('[data-well]'), t = e.target.closest('[data-welltime]'); if (!a && !t) return;
  const w = (S.profile.wellbeing ||= {});
  if (a) { w.priority = a.dataset.well; draftSet('plan', 'priority', a.dataset.well); } else { w.time = t.dataset.welltime; draftSet('plan', 'time', t.dataset.welltime); }
  persist(); drawObWell();
};
$('#obWellNext').onclick = () => toMind();
/* Stage 5 · Gym + running: one combined week (js/hybrid.js). Run days are chosen here and can be changed before Use my plan. */
const OB_DOW = [1, 2, 3, 4, 5, 6, 0], OB_DOW_NAME = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
// Sign-up choices → the solver's weekly preferences (Monday-zero, js/hybrid.js weekPrefs). Run days are must-locks.
const obHybPrefs = h => ({ v: 1, activeDays: h.active, runDays: { must: h.runDows.map(HYB.toMon0) }, doubles: h.doubles ? [0, 1, 2, 3, 4, 5, 6] : [] });
const obHybCfg = h => ({ startedAt: Date.now(), run: { goal: h.runGoal, days: h.run, level: S.profile.trainingAge === 'starting' ? 'beginner' : S.profile.trainingAge === 'returning' ? 'returning' : 'prepared' }, side: { kind: 'gym', goal: 'general', days: h.gym }, priority: 'balanced', prefs: obHybPrefs(h) });
function obHybDefault() { return { runGoal: 'general', active: 5, gym: 3, run: 2, runDows: [2, 6], doubles: false }; }
function drawObHybrid() {
  const h = obHyb ||= obHybDefault();
  $('#obRunGoal').innerHTML = [{ id: 'general', name: 'Just build a base' }, ...RUN_GOALS.filter(g => g.id !== 'general')].map(g => `<button type="button" class="${h.runGoal === g.id ? 'on' : ''}" data-rungoal="${g.id}" aria-pressed="${h.runGoal === g.id}"><b>${esc(g.name || g.label || g.id)}</b></button>`).join('');
  $('#obActiveDays').innerHTML = [3, 4, 5, 6].map(n => `<button type="button" class="${h.active === n ? 'on' : ''}" data-active="${n}" aria-pressed="${h.active === n}">${n}</button>`).join('');
  const splits = []; for (let r = 1; r < h.active; r++) splits.push([h.active - r, r]);
  $('#obSplit').innerHTML = splits.map(([g, r]) => { const on = h.gym === g && h.run === r; return `<button type="button" class="${on ? 'on' : ''}" data-split="${g}:${r}" aria-pressed="${on}"><b>${g} gym + ${r} run${r > 1 ? 's' : ''}</b></button>`; }).join('');
  $('#obRunDays').innerHTML = OB_DOW.map(d => { const on = h.runDows.includes(d); return `<button type="button" class="day ${on ? 'on' : ''}" data-rundow="${d}" aria-pressed="${on}">${OB_DOW_NAME[d]}</button>`; }).join('');
  $('#obDoubles').checked = !!h.doubles;
  const err = h.runDows.length !== h.run ? `Pick ${h.run} run day${h.run > 1 ? 's' : ''} (you have ${h.runDows.length}).` : '';
  $('#obHybridErr').hidden = !err; $('#obHybridErr').textContent = err;
}
const toHybridQ = () => { drawObHybrid(); obStep('obHybridQ'); };
$('#obHybridQ').onclick = e => {
  const h = obHyb ||= obHybDefault();
  const g = e.target.closest('[data-rungoal]'), a = e.target.closest('[data-active]'), sp = e.target.closest('[data-split]'), d = e.target.closest('[data-rundow]');
  if (g) h.runGoal = g.dataset.rungoal;
  else if (a) { h.active = +a.dataset.active; if (h.gym + h.run !== h.active) { h.run = Math.min(h.run, h.active - 1); h.gym = h.active - h.run; } h.runDows = h.runDows.slice(0, h.run); }
  else if (sp) { const [gg, rr] = sp.dataset.split.split(':').map(Number); h.gym = gg; h.run = rr; h.runDows = h.runDows.slice(0, rr); }
  else if (d) { const n = +d.dataset.rundow, i = h.runDows.indexOf(n); if (i >= 0) h.runDows.splice(i, 1); else if (h.runDows.length < h.run) h.runDows.push(n); else { h.runDows.shift(); h.runDows.push(n); } }
  else return;
  draftSet('plan', 'activeDays', h.active); drawObHybrid();
};
$('#obDoubles').onchange = e => { (obHyb ||= obHybDefault()).doubles = e.target.checked; draftSet('plan', 'doubles', e.target.checked); };
$('#obHybridNext').onclick = () => {
  const h = obHyb ||= obHybDefault(); if (h.runDows.length !== h.run) return drawObHybrid();
  draftSet('plan', 'activeDays', h.active); draftSet('plan', 'split', `${h.gym}:${h.run}`); draftSet('plan', 'runDays', h.runDows.slice());
  toFood();
};
// 23 Dec 2026: the health question and the safety check, one step on every path, just before the plan (js/health-intake-ui.js).
const afterHealth = () => (shortPlan() || bloodsMinor(S.profile) ? toPlan() : obStep('obBloods')); // full path: bloods after the health answers (23 Dec 2026); short path: straight to the plan
const toHealth = () => { HIU.drawSignup(() => afterHealth()); obStep('obHealth'); };
const toFood = () => { if (shortPlan()) return toHealth(); drawObFood(); obStep('obFood'); }; // short path: food, health extras and bloods later
let obSportId = null;
function drawObSports() { $('#obSports').innerHTML = athletes.SPORTS.map(sp => `<button type="button" data-obsport="${sp.id}"><b>${sp.icon || ''} ${esc(sp.name)}</b></button>`).join(''); }
$('#obSports').onclick = e => {
  const b = e.target.closest('[data-obsport]'); if (!b) return; obSportId = b.dataset.obsport; const sp = athletes.sportById(obSportId);
  $('#obRoleTitle').textContent = `Your position in ${sp.name.toLowerCase()}`;
  $('#obRoles').innerHTML = sp.roles.map(r => `<button type="button" data-obrole="${r.id}"><b>${esc(r.name)}</b></button>`).join(''); obStep('obRole');
};
$('#obRoles').onclick = e => {
  const b = e.target.closest('[data-obrole]'); if (!b || !obSportId) return;
  // Their sport sets the programme and the Performance lab (one place, so they can't disagree).
  // Held in the draft: S.athlete and the Performance lab are set only on Use my plan. Season is chosen, never assumed.
  obAth = { sport: obSportId, role: b.dataset.obrole, level: obAth?.sport === obSportId ? obAth.level : undefined, phase: obAth?.sport === obSportId ? obAth.phase : undefined };
  draftSet('plan', 'sport', obSportId); draftSet('plan', 'role', b.dataset.obrole);
  obGoalKey = journey.goalFor('performance'); if (obGoalKey) S.profile.goal = obGoalKey; persist(); toTrain();
};
function drawObInjuries() { $('#obInjuries').innerHTML = AREAS.map(a => `<button type="button" data-obinjury="${esc(a)}"><b>${esc(a)}</b></button>`).join(''); }
$('#obInjuries').onclick = e => {
  const b = e.target.closest('[data-obinjury]'); if (!b) return;
  S.profile.injuryArea = b.dataset.obinjury; rehabArea = b.dataset.obinjury; draftSet('plan', 'injuryArea', b.dataset.obinjury);
  obGoalKey = journey.goalFor('rehab'); if (obGoalKey) S.profile.goal = obGoalKey; persist(); toMind(); // rehab: no food or workout questions
};
function drawObGoals() { $('#obGoals').innerHTML = journey.PHYSICAL_GOALS.map(g => `<button type="button" data-goal="${g.goal}"><b>${esc(g.label)}</b><span>${esc(g.sub)}</span></button>`).join(''); }
$('#obGoals').onclick = e => {
  const b = e.target.closest('[data-goal]'); if (!b) return;
  obGoalKey = b.dataset.goal; S.profile.goal = obGoalKey; draftSet('plan', 'goal', obGoalKey); persist();
  toTrain();
};
// Where they train and how many days a week (QK, 2026-12-04): asked once here, so the Train tab shows one programme
// built for them instead of a list to choose from. Athletes train where their sport puts them, so only days are asked.
// Where, then (at home) what kit, then what kind of training (QK, 2026-12-10: gym or home, strength or Pilates).
// trainPlace keeps its old values (gym | none | dumbbells | bands) so programmes and saved profiles still work.
const OB_EQUIP = [['none', 'Nothing', 'Bodyweight only'], ['dumbbells', 'Dumbbells', 'A pair of dumbbells'], ['bands', 'Bands', 'Resistance bands']];
const OB_STYLE = [['strength', 'Strength'], ['pilates', 'Pilates'], ['both', 'Both']];
// Athletes and hybrid athletes have no gym goal, so they say what they want from their body this season.
// It sets the food goal (nutrition.dietGoal); "Keep it" is the default (Hexis asks the same: lose, maintain, gain).
const OB_BODY = [['lose', 'Lose some weight'], ['maintain', 'Keep it'], ['gain', 'Gain muscle']];
let obPlaysOpen = false; // "Yes" to playing a sport shows the sport list (ease-of-use pass, 2026-12-09)
function drawObTrain() {
  const where = S.profile.trainPlace || 'gym', n = S.profile.daysWanted || 3;
  $('#obWhereQ').hidden = obArea === 'performance';
  // Competitive athletes: their level and where they are in the season (sign-up level 3).
  // Sport: level and season are asked here, once, after sport and position (complete brief: never twice, never assumed).
  const ath = obArea === 'performance' && obAth, lv = obAth?.level, ph = obAth?.phase;
  $('#obLevelQ').hidden = $('#obSeasonQ').hidden = !ath;
  if (ath) {
    $('#obLevels').innerHTML = athletes.LEVELS.map(l => `<button type="button" data-level="${l.id}" class="${l.id === lv ? 'on' : ''}" aria-pressed="${l.id === lv}"><b>${esc(l.name)}</b><span>${esc(l.sub)}</span></button>`).join('');
    $('#obSeason').innerHTML = athletes.PHASES.filter(x => ['off', 'pre', 'in'].includes(x.id)).map(x => `<button type="button" data-season="${x.id}" class="${x.id === ph ? 'on' : ''}" aria-pressed="${x.id === ph}"><b>${esc(x.name)}</b><span>${esc(x.sub)}</span></button>`).join('');
  }
  // Physical health: do they play a sport regularly (sign-up level 2)? "No" is the default.
  const phys = obArea === 'physical', pl = S.profile.playsSport;
  $('#obPlaysQ').hidden = $('#obPerWeekQ').hidden = true; // asked later on Home
  if (false && phys) {
    const none = !pl && !obPlaysOpen;
    $('#obPlaySports').innerHTML = `<button type="button" data-play="none" class="${none ? 'on' : ''}" aria-pressed="${none}"><b>No</b></button>`
      + (pl || obPlaysOpen ? '' : '<button type="button" data-play="yes" aria-pressed="false"><b>Yes</b></button>')
      + (!pl && !obPlaysOpen ? [] : sportplay.playSports()).map(sp => { const on = pl?.sport === sp.id; return `<button type="button" data-play="${sp.id}" class="${on ? 'on' : ''}" aria-pressed="${on}"><b>${sp.icon} ${esc(sp.name)}</b></button>`; }).join('');
    if (pl) $('#obPerWeek').innerHTML = sportplay.PER_WEEK.map(n => `<button type="button" data-perweek="${n}" class="${n === pl.perWeek ? 'on' : ''}" aria-pressed="${n === pl.perWeek}">${n === 4 ? '4+' : n}</button>`).join('');
  }
  const home = where !== 'gym', style = S.profile.trainStyle || 'strength', pick = (attr, k, l, on, aria) => `<button type="button" data-${attr}="${k}" class="${on ? 'on' : ''}" aria-pressed="${on}"${aria ? ` aria-label="${aria}"` : ''}><b>${l}</b></button>`;
  $('#obWhere').innerHTML = pick('where', 'gym', 'Gym', !home) + pick('where', 'home', 'Home', home);
  $('#obEquip').hidden = !home || style === 'pilates'; // mat Pilates needs no kit
  $('#obEquip').innerHTML = OB_EQUIP.map(([k, l, sub]) => pick('where', k, l, k === where, `${l}: ${sub}`)).join('');
  $('#obStyleQ').hidden = true; // asked later on Home; strength is the default
  $('#obStyle').innerHTML = OB_STYLE.map(([k, l]) => pick('style', k, l, k === style)).join('');
  const bodyQ = obArea === 'performance' || obHybrid, bg = ['lose', 'maintain', 'gain'].includes(S.profile.dietGoal) ? S.profile.dietGoal : 'maintain';
  $('#obBodyQ').hidden = true; // "Keep it" is the default; changed in Nutrition
  if (false && bodyQ) $('#obBodyGoal').innerHTML = OB_BODY.map(([k, l]) => pick('bodygoal', k, l, k === bg)).join('');
  $('#obDaysN').innerHTML = freq.DAY_CHOICES.map(d => `<button type="button" data-daysn="${d}" class="${d === n ? 'on' : ''}" aria-pressed="${d === n}">${d}</button>`).join('');
  if (shortTrainRoute()) { placeLimitQ('obTrain'); drawObLimit(); } // short path: the safety question sits with the week
  $('#obTrainTitle').textContent = shortTrainRoute() ? 'Your week' : 'How you\'ll train';
}
const toTrain = () => { drawObTrain(); obStep('obTrain'); };
$('#obTrain').onclick = e => {
  if (obLimitTap(e)) { $('#obTrainErr').hidden = true; drawObTrain(); return; }
  const w = e.target.closest('[data-where]'), d = e.target.closest('[data-daysn]'), lv = e.target.closest('[data-level]'), se = e.target.closest('[data-season]'), pl = e.target.closest('[data-play]'), pw = e.target.closest('[data-perweek]');
  const sty = e.target.closest('[data-style]'), bgl = e.target.closest('[data-bodygoal]');
  if (w) S.profile.trainPlace = w.dataset.where === 'home' ? (S.profile.trainPlace && S.profile.trainPlace !== 'gym' ? S.profile.trainPlace : 'none') : w.dataset.where;
  else if (d) S.profile.daysWanted = +d.dataset.daysn;
  else if (sty) { S.profile.trainStyle = sty.dataset.style; if (sty.dataset.style === 'pilates' && S.profile.trainPlace && S.profile.trainPlace !== 'gym') S.profile.trainPlace = 'none'; }
  else if (bgl) S.profile.dietGoal = bgl.dataset.bodygoal;
  else if (lv && obAth) { obAth.level = lv.dataset.level; draftSet('plan', 'level', obAth.level); }
  else if (se && obAth) { obAth.phase = se.dataset.season; draftSet('plan', 'season', obAth.phase); }
  else if (pl) {
    if (pl.dataset.play === 'yes') { obPlaysOpen = true; drawObTrain(); return; }
    if (pl.dataset.play === 'none') { obPlaysOpen = false; delete S.profile.playsSport; setAlso((S.profile.also || []).filter(x => x !== 'sport')); }
    else { S.profile.playsSport = sportplay.cleanPlay({ sport: pl.dataset.play, perWeek: S.profile.playsSport?.perWeek || 2 }); setAlso(goalsMod.clean([...(S.profile.also || []), 'sport'], S.profile.goal)); }
  } else if (pw && S.profile.playsSport) S.profile.playsSport = sportplay.cleanPlay({ ...S.profile.playsSport, perWeek: +pw.dataset.perweek });
  else return;
  persist(); drawObTrain();
};
$('#obTrainNext').onclick = () => {
  // Short path: the limit question has no "later" here, so it is answered before the plan is built.
  if (shortTrainRoute() && !limitAnswered()) { $('#obTrainErr').hidden = false; $('#obTrainErr').textContent = 'One answer first: any limits on exercise?'; limitQ().scrollIntoView?.({ block: 'center' }); $('#obLimit button')?.focus(); return; }
  S.profile.trainPlace ||= 'gym'; S.profile.daysWanted ||= 3; if (obArea !== 'performance') S.profile.trainStyle ||= 'strength';
  if ((obArea === 'performance' || obHybrid) && !S.profile.dietGoal) S.profile.dietGoal = 'maintain';
  draftSet('plan', 'days', S.profile.daysWanted); persist(); toFood();
};
$('#aboutNext').onclick = () => {
  // 23 Dec 2026 (audit finding 1): gender and age are needed before the plan ("Other or prefer not to say" is an answer).
  // Under 13 the sign-up stops here with a kind message; nothing typed on this step is saved.
  if (!aboutReady(S.profile.aboutDone ? S.profile.gender : null)) return; // the check and its wording: js/signup-about.js (25 Dec 2026, shared with js/first-open.js)
  const nm = ($('#aboutName')?.value || '').trim(); if (nm) { S.profile.name = nm; if ($('#pName')) $('#pName').value = nm; persist(); }
  obRoute = applyAbout(); if (shortPlan()) return toRoute(); toBody(); // short path: body data is asked later (journey brief)
};
const shortPlan = () => { try { return launchFlag('shortPlan'); } catch { return false; } };
// Height and weight, in cm or ft + in, kg or lb.
let obHU = 'cm', obWU = 'kg';
function toBody() {
  if (S.profile.heightCm) { if (obHU === 'cm') $('#obHeightCm').value = S.profile.heightCm; else { const f = journey.ftInFromCm(S.profile.heightCm); $('#obHeightFt').value = f.ft; $('#obHeightIn').value = f.inch; } }
  if (S.profile.weightKg) $('#obWeight').value = obWU === 'kg' ? S.profile.weightKg : journey.lbFromKg(S.profile.weightKg);
  obStep('obBody');
}
const readBody = () => ({
  heightCm: obHU === 'cm' ? Math.round(+$('#obHeightCm').value) : journey.cmFromFtIn($('#obHeightFt').value, $('#obHeightIn').value),
  weightKg: obWU === 'kg' ? Math.round(+$('#obWeight').value * 10) / 10 : journey.kgFromLb($('#obWeight').value),
});
$('#obBody').onclick = e => {
  const h = e.target.closest('[data-hu]'), w = e.target.closest('[data-wu]');
  if (h && h.dataset.hu !== obHU) {
    const cm = readBody().heightCm; obHU = h.dataset.hu;
    $$('#obBody [data-hu]').forEach(x => { x.classList.toggle('on', x === h); x.setAttribute('aria-pressed', x === h); });
    $('#obHcm').hidden = obHU !== 'cm'; $('#obHft').hidden = obHU === 'cm';
    if (cm) { if (obHU === 'cm') $('#obHeightCm').value = cm; else { const f = journey.ftInFromCm(cm); $('#obHeightFt').value = f.ft; $('#obHeightIn').value = f.inch; } }
  }
  if (w && w.dataset.wu !== obWU) {
    const kg = readBody().weightKg; obWU = w.dataset.wu;
    $$('#obBody [data-wu]').forEach(x => { x.classList.toggle('on', x === w); x.setAttribute('aria-pressed', x === w); });
    $('#obWeightUnit').textContent = obWU;
    if (kg) $('#obWeight').value = obWU === 'kg' ? kg : journey.lbFromKg(kg);
  }
};
$('#obBodyNext').onclick = () => {
  const b = readBody(), err = journey.checkBody(b, { weightOptional: true });
  $('#obBodyErr').hidden = !err; $('#obBodyErr').textContent = err || '';
  if (err) return;
  if ($('#obCountry')?.value) S.profile.shopsIn = $('#obCountry').value;
  if (b.heightCm) S.profile.heightCm = b.heightCm; if (b.weightKg > 0) S.profile.weightKg = b.weightKg; else draftSet('about', 'weightKg', null); // no weight: no invented calorie target
  if (obWU === 'lb' && S.profile.units == null) S.profile.units = 'lb';
  persist(); afterBody();
};
// Sign-up, 23 Dec 2026 (QK): one optional "Connect Apple Health" tap on this step, in the phone app only. It covers
// Apple Watch, Oura, WHOOP and Garmin through the phone's own health store; nothing is asked device by device. Skipping
// it changes nothing. It sits on "A little about you", the one step every sign-up path shows. A scale weight found
// there is offered in the weight box of the next step, never saved without Next.
{ const box = $('#obHealthLink'), btn = $('#obHealthBtn'), done = $('#obHealthDone');
  if (box && canReadHealth()) {
    const name = storeName(); box.hidden = false; btn.textContent = `Connect ${name}`;
    $('#obHealthWhy').textContent = `One tap reads your sleep, heart rate, steps and weight from ${name}. It stays on this phone. You can skip this.`;
    btn.onclick = async () => {
      btn.disabled = true; let r; try { r = await connectAtSignup(); } catch { r = { ok: false }; } btn.disabled = false; done.hidden = false;
      if (!r.ok) { done.textContent = 'Could not connect just now. You can do this later in Me.'; return; }
      btn.hidden = true;
      let msg = `Connected. If you wear a WHOOP, Oura or Garmin, turn on sharing with ${name} in its own app.`;
      if (r.kg > 0 && !$('#obWeight').value) { $('#obWeight').value = obWU === 'lb' ? Math.round(r.kg * 2.20462 * 10) / 10 : r.kg; if (!shortPlan()) msg += ' Your latest scale weight is filled in on the next step. Change it if it is wrong.'; }
      done.textContent = msg;
    };
  } }
// Rehab and mind have no training question: straight to the plan.
const afterBody = () => toRoute(); // stage 3 follows "About you"
$('#obBodySkip').onclick = () => afterBody();
// Posture check for everyone, whatever the goal (QK, 2026-12-03). The camera part runs right after sign-up.
$('#obPostureGo').onclick = () => { S.profile.postureNext = true; persist(); drawObSteps(); obStep('obActivity'); };
$('#obPostureSkip').onclick = () => { S.profile.postureNext = false; persist(); drawObSteps(); obStep('obActivity'); };
function drawObSteps() {
  // Short labels (ease-of-use pass, 2026-12-09): the step range shows; the band name and examples are read out.
  $('#obSteps').innerHTML = journey.STEP_BANDS.map(s => `<button type="button" data-steps="${s.id}" aria-label="${esc(s.label)}: ${esc(s.sub)}"><b>${esc(s.sub.split(' · ')[0])}</b></button>`).join('')
    + `<button type="button" class="ob-notsure" data-steps="${journey.NOT_SURE_BAND}" data-notsure="1" aria-label="Not sure: QK starts in the middle and adjusts"><b>Not sure</b></button>`;
}
$('#obSteps').onclick = e => {
  const b = e.target.closest('[data-steps]'); if (!b) return;
  S.profile.stepsBand = b.dataset.steps; markAsked('activity'); persist();
  drawObFood(); obStep('obFood');
};
// How they like to eat (QK, 2026-12-05: choices that need the client's answer go in sign-up, not on the Food tab).
// Diet style moves carbs and fat (protein never drops); training days can get a bit more, rest days a bit less.
const OB_DIETS = [['balanced', 'Balanced', 'A normal mix of roti, rice, protein and fat'], ['protein', 'More protein', 'A bit more meat, eggs, dahi and daal'], ['lowcarb', 'Lower carb', 'Less roti and rice, more protein and fat'], ['lowfat', 'Lower fat', 'Less oil and ghee, more carbs']];
const OB_SHIFT = [['', 'The same every day', 'Simple and steady'], ['on', 'A bit more on training days', 'Same weekly total, more when you train']];
function drawObFood() {
  const pick = (list, key, attr, subs = true) => list.map(([id, label, sub]) => { const on = (S.profile[key] || list[0][0]) === id; return `<button type="button" class="${on ? 'on' : ''}" data-${attr}="${id}" aria-pressed="${on}" aria-label="${esc(label)}: ${esc(sub)}"><b>${esc(label)}</b>${subs ? `<span>${esc(sub)}</span>` : ''}</button>`; }).join('');
  $('#obDiet').innerHTML = pick(OB_DIETS, 'dietStyle', 'diet', false);
  $('#obShift').innerHTML = pick(OB_SHIFT, 'trainShift', 'shift'); drawObAllergy();
  // Pace only matters on a cut. Default "steady" is shown first; nothing is saved unless they tap one.
  const losing = N.dietGoal(S.profile) === 'lose'; $('#obPaceQ').hidden = !losing;
  if (losing) $('#obPace').innerHTML = N.PACES.map(pc => { const on = S.profile.pace === pc.id; return `<button type="button" class="${on ? 'on' : ''}" data-pace="${pc.id}" aria-pressed="${on}" aria-label="${esc(pc.label)}: ${esc(pc.sub)}"><b>${esc(pc.label)}</b>${on ? `<span>${pc.pct}% a week</span>` : ''}</button>`; }).join('');
  const cd = $('#obCheckinDay'); if (cd) cd.value = S.food?.adapt?.checkinDow ?? '';
}
$('#obCheckinDay')?.addEventListener('change', e => { S.food ||= {}; const A = (S.food.adapt ||= {}); if (e.target.value === '') delete A.checkinDow; else A.checkinDow = +e.target.value; persist(); });
$('#obFood').onclick = e => {
  const d = e.target.closest('[data-diet]'), sh = e.target.closest('[data-shift]'), pc = e.target.closest('[data-pace]');
  if (d) { S.profile.dietStyle = d.dataset.diet; markAsked('diet'); }
  if (sh) S.profile.trainShift = sh.dataset.shift;
  if (pc) S.profile.pace = pc.dataset.pace;
  if (d || sh || pc) { persist(); drawObFood(); }
};
const cycleEligible = () => S.profile.gender === 'woman' && +S.profile.age >= 18; // 18+ policy; unknown age: not offered
const toMind = () => { if (shortPlan()) return toHealth(); drawObMind(); $('#obCycleOffer').hidden = !cycleEligible() || !cycleOffered(S); obStep('obMind'); };
// "Explore Cycle" / "Sleep support" / "Maybe later": a choice of where to go after sign-up; nothing is saved or tracked.
$('#obCycleOffer').onclick = e => { const b = e.target.closest('[data-cyoffer]'); if (!b) return; obCycleNext = b.dataset.cyoffer === 'later' ? null : b.dataset.cyoffer; $$('#obCycleOffer [data-cyoffer]').forEach(x => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); }); };
let obCycleNext = null;
$('#obFoodNext').onclick = () => { S.profile.dietStyle ||= 'balanced'; persist(); toMind(); };
$('#obFoodSkip').onclick = toMind; // skipping keeps allergies "unknown": nothing is called allergy-safe
const OB_ALLERGY = [['none', 'None'], ['known', 'Yes'], ['unknown', 'Not sure']];
function drawObAllergy() {
  const st = S.food?.allergyState || 'unknown', items = S.food?.restrict?.avoid || [], asked = !!S.food?.allergyAt;
  $('#obAllergy').innerHTML = OB_ALLERGY.map(([k, l]) => { const on = asked && st === k; return `<button type="button" class="${on ? 'on' : ''}" data-allergy="${k}" aria-pressed="${on}"><b>${l}</b></button>`; }).join('');
  $('#obAllergyItems').hidden = !(asked && st === 'known');
  $('#obAllergyItems').innerHTML = SD.ALLERGENS.map(([k, l]) => `<button type="button" class="mchip ${items.includes(k) ? 'on' : ''}" data-allergen="${k}" aria-pressed="${items.includes(k)}">${esc(l)}</button>`).join('');
  $('#obNoCal').checked = !!S.profile.noCalories;
}
$('#obAllergyQ').onclick = e => {
  const a = e.target.closest('[data-allergy]'), it = e.target.closest('[data-allergen]'); if (!a && !it) return;
  S.food ||= {}; const r = (S.food.restrict ||= {}); r.avoid ||= [];
  if (a) { S.food.allergyState = a.dataset.allergy; S.food.allergyAt = Date.now(); if (a.dataset.allergy === 'none') r.avoid = r.avoid.filter(x => !SD.ALLERGENS.some(([k]) => k === x)); }
  else { const k = it.dataset.allergen, i = r.avoid.indexOf(k); if (i >= 0) r.avoid.splice(i, 1); else r.avoid.push(k); S.food.allergyState = 'known'; } // applied to meal ranking straight away (a safety restriction)
  try { obDraft && (obDraft = SD.setAllergies(obDraft, S.food.allergyState, r.avoid.filter(x => SD.ALLERGENS.some(([k]) => k === x)))); saveObDraft(); } catch { /* "Yes" with nothing ticked yet */ }
  persist(); drawObAllergy();
};
$('#obNoCal').onchange = e => { S.profile.noCalories = e.target.checked; persist(); };
// Sleep and stress, 1 to 10: a starting point Muhammad and the Mind plan work from (js/assist.js coachNotes).
const obMind = { sleep: null, stress: null };
function drawObMind() {
  const row = (k, sel) => { $(sel).innerHTML = Array.from({ length: 10 }, (_, i) => i + 1).map(n => `<button type="button" class="${obMind[k] === n ? 'on' : ''}" data-${k}="${n}" aria-pressed="${obMind[k] === n}">${n}</button>`).join(''); };
  row('sleep', '#obSleep'); row('stress', '#obStress');
}
$('#obMind').onclick = e => {
  const b = e.target.closest('[data-sleep], [data-stress]'); if (!b) return;
  if (b.dataset.sleep) obMind.sleep = +b.dataset.sleep; else obMind.stress = +b.dataset.stress;
  drawObMind();
};
$('#obMindNext').onclick = () => {
  if (obMind.sleep || obMind.stress) {
    S.profile.startedAt ||= Date.now(); S.profile.sleepScore = obMind.sleep || undefined; S.profile.stressScore = obMind.stress || undefined;
    (S.mindLog ||= []).push({ at: Date.now(), sleep: obMind.sleep || null, stress: obMind.stress || null }); persist();
  }
  toHealth();
};
$('#obMindSkip').onclick = () => toHealth();
// Optional bloods step (js/bloods-signup.js): saved results are in the first plan, and its card says what changed.
initBloodsSignup({ S: () => S, persist: () => persist(), toast: t => toast(t), next: () => { try { bpUI.update(); } catch {} toPlan(); } });
// The plan: the program for their focus, food targets, and the mind line. Everyone gets all three.
function toPlan() {
  // Defaults for what sign-up no longer asks; each is refined by a Home question later (js/laterq.js).
  S.profile.stepsBand ||= journey.NOT_SURE_BAND; S.profile.dietStyle ||= 'balanced';
  // Physical health: the catalogue recommender (js/programs.js recommend) picks one best fit and up to four to compare.
  obRec = obArea === 'physical' && !obHybrid && obGoalKey ? recommendProgram({ goal: obGoalKey, equipment: S.profile.trainPlace || 'gym', days: S.profile.daysWanted || null, minutes: null, /* no screen asks this (audit finding 6); per-day time lives under Me */ experience: S.profile.trainingAge || null, injuries: injuriesOf(S.profile) }, { lib: LIB }) : null;
  const picked = obPreview?.pick && obRec?.options.some(o => o.id === obPreview.pick) ? obPreview.pick : null;
  const home = obArea === 'physical' && homeProgram(S.profile.trainPlace);
  // Sport: the season is never silently assumed; without one the preview says it is shown as pre-season and asks.
  const id = obArea === 'performance' && obAth ? `ath-${obAth.sport}-${obAth.role}-${obAth.phase || 'pre'}` : picked || obRec?.best?.id || home || (obArea === 'physical' || obArea === 'performance' ? pickProgram(obGoalKey, true) : journey.AREA_PROGRAM[obArea]);
  const p = !obHybrid && obArea !== 'mental' && id && programById(id); // wellbeing: a first step, never a workout plan
  // A preview only (complete brief, stage 8): nothing is activated until Use my plan.
  if (p) {
    const nd = freq.canAdapt(p) && S.profile.daysWanted ? freq.clampDays(S.profile.daysWanted) : freq.defaultDaysFor(p);
    const want = freq.canAdapt(p) ? nd : p.days, keep = obPreview?.id === id && obPreview.days?.length === want ? obPreview.days : (S.plan.days.length === want ? S.plan.days.slice() : defaultDays(want));
    obPreview = { id, nd, adapt: freq.canAdapt(p), days: keep, rev: obDraft?.rev ?? 0, route: obDraft?.route ?? null, pick: picked };
    drawObDays(); drawObKnow(p);
    $('#obDaysNote').textContent = 'Tap to change your days.';
  } else obPreview = { id: null, hybrid: obHybrid ? { ...(obHyb ||= obHybDefault()) } : null, days: [], rev: obDraft?.rev ?? 0, route: obDraft?.route ?? null };
  $('#obDays').hidden = $('#obDaysNote').hidden = !p; if (!p) $('#obKnowWrap').hidden = true;
  try { milestone(S, 'preview_shown'); } catch {}
  persist(); drawObPlan(p); drawObWeek(p); drawObCompare(); obStep(3);
}
let obPreview = null, obRec = null;
// "Compare plans": the other plans that fit, with why; and which answer ruled others out (never padded with unsuitable plans).
function drawObCompare() {
  const w = $('#obCompareWrap'); if (!w) return;
  const others = (obRec?.options || []).filter(o => o.id !== obPreview?.id);
  w.hidden = !others.length && !obRec?.suggest && !obRec?.note;
  $('#obCompare').innerHTML = others.map(o => `<button type="button" data-cmp="${esc(o.id)}" aria-pressed="false"><b>${esc(o.name)}</b><span>${esc(o.why)}${o.minutes ? ` · about ${o.minutes} min` : ''}</span></button>`).join('')
    + (obRec?.suggest ? `<p class="muted small" style="margin:6px 0">${esc(obRec.suggest.text)}</p>` : '') + (obRec?.note ? `<p class="muted small" style="margin:6px 0">${esc(obRec.note)}</p>` : '');
}
$('#obCompare')?.addEventListener('click', e => { const b = e.target.closest('[data-cmp]'); if (!b) return; obPreview = { ...(obPreview || {}), pick: b.dataset.cmp, days: [] }; toPlan(); $('#obCompareWrap').open = false; });
// The next seven dates with what happens on each (actual dates, rest stays rest).
function drawObWeek(p) {
  const box = $('#obWeek'); if (!box) return;
  const today = new Date(); today.setHours(12, 0, 0, 0); const rows = [];
  if (obPreview?.hybrid) {
    let w = null; try { const c = obHybCfg(obPreview.hybrid); w = HYB.hybridWeek({ ...c, week: 1, weekStart: HYB.isoDate(Date.now()), S: {} }); } catch (e) { console.warn('hybrid preview', e); }
    obPreview.hybridWeek = w;
    if (w?.conflict) rows.push(`<p class="err small" role="alert" style="margin:8px 16px">${esc(w.conflict.message)}</p>`);
    // The next seven dates from today (never days already past); each takes its weekday's slot in the solved week.
    for (let i = 0; i < 7 && w?.days; i++) {
      const dt = new Date(today); dt.setDate(today.getDate() + i);
      const d = w.days.find(x => x.dow === HYB.toMon0(dt.getDay())) || { items: [] };
      const label = dt.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
      const what = d.items.length ? d.items.map(x => x.kind === 'run' ? (x.type === 'long' ? 'Longer run' : x.hard ? 'Run (hard)' : 'Easy run') : 'Gym').join(' + ') : 'Rest';
      rows.push(`<div class="ob-week-row"><span>${esc(label)}</span><b>${esc(what)}</b></div>`);
    }
    box.hidden = false; box.innerHTML = rows.join(''); return;
  }
  const runs = obPreview?.hybrid ? obPreview.hybrid.runDows : [], gyms = obPreview?.hybrid ? OB_DOW.filter(d => !runs.includes(d)).slice(0, obPreview.hybrid.gym) : (obPreview?.days || []);
  const v = p && (obPreview?.adapt ? daysView(p, obPreview.nd) : p); let gi = 0;
  for (let i = 0; i < 7; i++) {
    const d = new Date(today); d.setDate(today.getDate() + i); const dow = d.getDay();
    const label = d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
    let what = 'Rest';
    if (runs.includes(dow)) what = gyms.includes(dow) ? 'Run + gym' : 'Run';
    else if (gyms.includes(dow)) what = obPreview?.hybrid ? 'Gym' : (v?.plan?.[gi++ % (v.plan.length || 1)]?.name || 'Workout');
    rows.push(`<div class="ob-week-row"><span>${esc(label)}</span><b>${esc(what)}</b></div>`);
  }
  box.hidden = !(p || obPreview?.hybrid); box.innerHTML = rows.join('');
}
function drawObPlan(p) {
  // Stage 8 answers three things: what is my plan, why does it fit me, what do I do first (complete brief, section 2).
  const t = !S.profile.noCalories && S.profile.weightKg > 0 ? N.targets(S.profile) : null, area = obArea || 'physical', h = obPreview?.hybrid;
  const nDays = obPreview?.days?.length || 0, lim = S.profile.limitation?.area;
  const seasonNote = area === 'performance' && obAth && !obAth.phase ? ' Season not chosen: shown as pre-season. Go back to change it.' : '';
  const WELL_FIRST = { sleep: 'Tonight: a 10-minute wind-down in Mind.', stress: 'Today: a 3-minute breathing break in Mind.', focus: 'Today: a short focus session in Mind.', move: 'Today: a 10-minute easy walk.' };
  const training = h ? `Gym + running: ${h.gym} gym day${h.gym > 1 ? 's' : ''} and ${h.run} run${h.run > 1 ? 's' : ''} on ${h.active} separate days${h.doubles ? ' (doubles allowed)' : ''}.`
    : p ? `${esc(p.name)}, ${nDays} day${nDays === 1 ? '' : 's'} a week.${esc(seasonNote)}`
    : area === 'rehab' ? 'Your rehab plan comes first: a few safety questions, then step-by-step exercises. Gym sessions open when rehab says you\'re ready.'
    : area === 'mental' ? 'No workout plan needed. Your plan is one small daily step.'
    : 'Choose a programme on the Training tab when you\'re ready.';
  const why = [S.profile.trainingAge && `${SD.EXPERIENCE.find(x => x[0] === S.profile.trainingAge)?.[1]} level`, S.profile.workType && `${SD.WORK.find(x => x[0] === S.profile.workType)?.[1].toLowerCase()} work`, p && S.profile.trainPlace && S.profile.trainPlace !== 'gym' ? 'home kit' : p && 'full gym', obAth && `${obAth.sport}${obAth.level ? ', ' + obAth.level : ''}`].filter(Boolean).join(' · ');
  const food = S.profile.noCalories ? 'No calorie numbers, as you asked. Meal ideas follow how you like to eat.'
    : t ? `${t.kcal.toLocaleString()} kcal${t.protein != null ? `, ${t.protein} g protein` : ''} daily (estimate).` // no protein figure while the target is withheld (js/nutrition-targets.js renalHold)
    : 'No calorie target yet: add your weight in Nutrition.';
  const first = doctorHold(S) ? 'First: see a doctor. Training starts when you record that a doctor has cleared you.'
    : lim ? `First: the safety check for your ${esc(lim.toLowerCase())}, in Rehab.`
    : area === 'mental' ? (WELL_FIRST[S.profile.wellbeing?.priority] || 'Today: pick one small step in Mind.')
    : area === 'rehab' ? 'First: the safety questions in Rehab.'
    : (p || h) ? obFirstSession() : 'First: look around; nothing is set up yet.';
  // Visible: what, how much food, mind, and the first session's date and length. "Why it fits" sits behind one tap
  // (15 Dec 2026 audit: the plan step read 98 words against the 40-word rule in tests/ease-ui.cjs).
  const rows = [['Training', training], ...(area === 'rehab' || area === 'mental' ? [] : [['Food', food]]), ['Mind', journey.mindPlanLine(area, S.profile.sleepScore, S.profile.stressScore)], ['Next', first]];
  $('#obPlan').innerHTML = rows.map(([k, v]) => `<div class="ob-plan-row"><b>${k}</b><span>${v}</span></div>`).join('');
  const fits = [why, limitLine(S.profile), HI.planLine(S)].filter(Boolean).join(' · '); // 23 Dec 2026: what the limit and health answers changed
  const wy = $('#obWhy'); if (wy) wy.innerHTML = fits ? `<div class="ob-plan-row"><b>Why it fits</b><span>${esc(fits)}</span></div>` : '';
}
/** "First session: Tue 16 Dec, about 45 min." from the chosen days (or "Today", or the next day in the week). */
function obFirstSession() {
  const days = obPreview?.hybrid ? OB_DOW.filter(d => !obPreview.hybrid.runDows.includes(d)).slice(0, obPreview.hybrid.gym).concat(obPreview.hybrid.runDows) : (obPreview?.days || []);
  const mins = ''; // minutesWanted was never asked (audit finding 6, 23 Dec 2026)
  if (!days.length) return 'First: Home shows today\'s session or rest.';
  const d = new Date(); d.setHours(12, 0, 0, 0);
  for (let i = 0; i < 7; i++) { if (days.includes(d.getDay())) return `Starts ${i === 0 ? 'today' : d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}${mins}.`; d.setDate(d.getDate() + 1); }
  return 'First: Home shows today\'s session or rest.';
}
// "I know my numbers": the program's big lifts, weight × reps. QK turns them into day-1 working weights.
function drawObKnow(p) {
  const v = freq.canAdapt(p) ? daysView(p, obPreview?.nd || S.program?.days || p.days) : p, seen = new Set();
  const lifts = v.plan.flatMap(d => d.items.map(it => it[0])).filter(id => (prog.liftClass(LIB[id]) || '').startsWith('big') && !seen.has(id) && seen.add(id)).slice(0, 4);
  $('#obKnowWrap').hidden = !lifts.length;
  $('#obKnow').innerHTML = lifts.map(id => `<div class="know-row" data-know="${id}"><span>${esc(LIB[id].name)}</span><label class="field"><input type="number" inputmode="decimal" min="0" placeholder="${unit()}" aria-label="${esc(LIB[id].name)} weight (${unit()})" data-kk></label><span class="muted">×</span><label class="field"><input type="number" inputmode="numeric" min="1" max="20" placeholder="reps" aria-label="${esc(LIB[id].name)} reps" data-kr></label></div>`).join('');
}
function saveObKnow() {
  const p = S.program && programById(S.program.id); if (!p) return;
  const P = (S.prog ||= {}); P.override ||= {}; let n = 0;
  for (const row of $$('#obKnow [data-know]')) {
    const id = row.dataset.know, kg = parseFloat(row.querySelector('[data-kk]').value), reps = parseInt(row.querySelector('[data-kr]').value, 10);
    if (!(kg > 0 && reps > 0 && reps <= 20)) continue;
    const it = activeProgram()?.plan.flatMap(d => d.items).find(x => x[0] === id), sc = it ? progScheme(it[1], it[2]) : null, target = sc?.lo ?? 8;
    // Their usual set (assume ~1 rep left) → the weight for today's target with about 2 left.
    const w = prog.roundLoad(personal.rirKg(prog.fromUnit(kg, unit()), reps, 1, target), prog.liftClass(LIB[id]), unit(), !!S.profile.micro);
    P.override[id] = { kg: w, at: Date.now(), known: true }; n++;
  }
  if (n) persist();
}
const OB_ORDER = [1, 2, 3, 4, 5, 6, 0], OB_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
function drawObDays() { const sel = obPreview?.days || S.plan.days; $('#obDays').innerHTML = OB_ORDER.map(d => `<button type="button" class="day ${sel.includes(d) ? 'on' : ''}" data-day="${d}" aria-pressed="${sel.includes(d)}">${OB_NAMES[d]}</button>`).join(''); }
// Changing days on the review edits the preview, and the week list follows it at once (no stale preview).
$('#obDays').onclick = e => { const b = e.target.closest('[data-day]'); if (!b || !obPreview) return; const L = obPreview.days, d = +b.dataset.day, i = L.indexOf(d); i >= 0 ? L.splice(i, 1) : L.push(d); drawObDays(); drawObWeek(obPreview.id && programById(obPreview.id)); };
// Applies the accepted preview to the live state, once (SD.commit says whether this acceptance is new).
// 17 Dec 2026 (owner's brief §1C): an existing programme is kept. The same programme keeps its start, block and log (only
// the days follow the review); a route without a programme (wellbeing, rehab) leaves it alone. A quick-start session for
// today ends here, never during a workout (acceptance is refused then anyway, obLiveWorkout).
function applyObPreview() {
  const pv = obPreview || {}; S.profile.planAcceptedAt = Date.now();
  if (S.program?.temp) expireTemp(S, { today: todayKey(), remember: false, live: obLiveWorkout() }); // the full set-up replaces a quick-start session
  if (obArea === 'performance' && obAth) {
    S.athlete = { sport: obAth.sport, role: obAth.role, ...(obAth.level ? { level: obAth.level } : {}), phase: obAth.phase || 'pre', season: { start: Date.now(), matchDays: [] } };
    S.combine = { ...(S.combine || {}), sport: obAth.sport, role: obAth.role };
  }
  if (obHybrid && pv.hybrid) {
    const h = pv.hybrid;
    S.hybrid = obHybCfg(h); // exactly what the preview showed: same solver, same preferences
    S.trainPick = { kind: 'hybrid', at: Date.now() };
  } else if (pv.id) {
    const p = programById(pv.id), same = !!S.program && !S.program.temp && S.program.id === pv.id;
    S.program = same ? { ...S.program, ...(pv.adapt ? { days: pv.nd } : {}) } : { id: pv.id, start: Date.now(), blockStart: Date.now(), block: 1, log: [], ...(pv.adapt ? { days: pv.nd } : {}) };
    S.plan.days = pv.days.slice(); S.profile.weeklyGoal = S.profile.trainDays = S.plan.days.length;
    if (p && S.trainPick?.kind === 'hybrid') delete S.trainPick;
  }
}
// A workout in progress (17 Dec 2026): the camera coach, a class or routine playing, or today's work log with sets logged
// and not finished (wlOpen). The old S.live / S.session / S.workout fields were never written, so that check never fired.
function obLiveWorkout() { try { return !!(live || cls || wlOpen() || S.live || S.session?.live || S.workout?.live); } catch { return false; } }
// What acceptance may change, kept so a failed save can put it all back (nothing half-applied, nothing claimed).
const OB_SNAP_KEYS = ['program', 'plan', 'profile', 'athlete', 'combine', 'hybrid', 'trainPick', 'measure', 'prog'];
const obSnap = () => JSON.stringify(Object.fromEntries(OB_SNAP_KEYS.filter(k => S[k] !== undefined).map(k => [k, S[k]])));
function obRestore(snap) { const o = JSON.parse(snap); for (const k of OB_SNAP_KEYS) { if (k in o) S[k] = o[k]; else delete S[k]; } }
const obErr = t => { const e = $('#welcomeErr'); e.hidden = !t; e.textContent = t || ''; };
const OB_SAVE_FAILED = 'Your plan could not be saved on this phone: storage is full or blocked. Nothing was changed. Try again.';
// Finishing sign-up, state side. accepted: the reviewed plan was accepted; false: "Decide later" (no plan, no full set-up).
function obFinishState({ accepted }) {
  const nm = $('#welcomeName').value.trim(); if (nm && !S.profile.name) { S.profile.name = nm; $('#pName').value = nm; }
  S.profile.signedUp = true; S.profile.startedAt ||= Date.now(); // signedUp, not the name, says sign-up is finished (on this phone; not a paid account)
  if (accepted) { if (S.profile.quickStart) S.profile.fullSetup = Date.now(); delete S.profile.planDeferred; }
}
function obFinishUi({ accepted }) {
  meInitial();
  if (accepted) { saveObKnow(); if (S.program && S.plan?.days.length) setDays(freq.clampDays(S.plan.days.length), 'plan'); }
  $('#welcome').hidden = true; bindPlan(); renderPrograms(); renderToday();
  // One destination after set-up (js/homeplan.js afterSetup, 19 Dec 2026): safety first, then the person's own choice.
  // The home screen shows at once; the one onward screen follows after the welcome has closed, unless the person has
  // already tapped or pressed a key, so no delayed screen ever replaces their first tap.
  const dest = HP.afterSetup({ route: obRoute, area: obArea, injuryArea: S.profile.injuryArea, athleteGoal: S.profile.goal === 'athlete', hasAthlete: !!S.athlete, planDeferred: !!S.profile.planDeferred, cycleNext: obCycleNext, postureNext: !!S.profile.postureNext });
  tab(obRoute === 'cycle' ? 'cycle' : 'today');
  if (dest.open) {
    let gone = false; const stop = () => { gone = true; }; const opt = { capture: true, once: true };
    document.addEventListener('pointerdown', stop, opt); document.addEventListener('keydown', stop, opt);
    setTimeout(() => {
      document.removeEventListener('pointerdown', stop, opt); document.removeEventListener('keydown', stop, opt);
      if (gone) return;
      if (dest.open === 'cycle-explore') exploreCycle(); // she asked to look: the Cycle screen asks for consent first and saves nothing before it
      else if (dest.open === 'athlete') { tab('train'); openAthlete('sport'); }
      else if (dest.open === 'rehab') { rehabArea = dest.area; tab('rehab'); }
      else tab(dest.tab);
    }, 400);
  }
  say(`${greeting(S.profile.name)} ${nudgeLine()}`, { id: 'greet', priority: 'high' });
}
// Use my plan (owner's brief §1C, 17 Dec 2026). Sign-up finishes only when this commit succeeds and is saved; every refusal
// says why and stays here. Before: a refused commit (another owner, an incomplete route) fell through to Home anyway.
let obAccepting = false;
$('#obDone').onclick = () => {
  if (obAccepting || $('#welcome').hidden) return; // a second tap once the plan is accepted does nothing
  // Validate every field (the optional email too) BEFORE anything is committed (UX & retention brief, onboarding).
  const em = $('#welcomeEmail').value.trim();
  if (!journey.emailOk(em)) { if ($('#obExtras')) $('#obExtras').open = true; obErr('That email doesn\'t look right. Check it, or leave it empty for now.'); return; }
  obErr('');
  obAccepting = true;
  try { obAccept(em); } finally { obAccepting = false; }
};
function obAccept(em) {
  const owner = obOwner();
  obDraft ||= SD.blankDraft(owner);
  // Re-read the stored draft: another tab on this phone may have changed the same draft since this preview was built.
  const stored = loadObDraft();
  if (stored && stored.owner === obDraft.owner && stored.rev !== obDraft.rev && (stored.updatedAt || 0) > (obDraft.updatedAt || 0)) adoptDraft(stored);
  const res = SD.commit(obDraft, { rev: obPreview?.rev, route: obPreview?.route, programId: obPreview?.id || (obPreview?.hybrid ? 'hybrid' : null) }, { owner, liveWorkout: obLiveWorkout() });
  if (!res.ok) return obRefused(res);
  const snap = obSnap();
  if (!res.already) { applyObPreview(); try { milestone(S, 'signup'); milestone(S, 'onboarding_done'); milestone(S, 'plan_accepted'); } catch {} }
  obFinishState({ accepted: true });
  if (em) S.profile.email = em.toLowerCase(); // kept on this phone only; nothing is sent anywhere
  if (em && $('#clEmail') && !$('#clEmail').value) $('#clEmail').value = signInEmail(S.profile);
  if (!persist()) { obRestore(snap); obErr(OB_SAVE_FAILED); return; } // the plan and its milestones are saved together, or not at all
  obDraft = res.draft; saveObDraft();
  obFinishUi({ accepted: true });
}
function obRefused(res) {
  if (res.reason === 'owner') {
    // The draft was started on another account on this phone: none of its answers are used here.
    obDraft = null; obPreview = null; obHist.length = 0; obAth = obHyb = null; obArea = obGoalKey = null; obHybrid = false;
    $('#welcomeEmail').value = ''; $('#obResume').hidden = true; obStep('ob2', true);
    toast('This set-up was started on another account on this phone, so it was not used. Start again for this account.');
    return;
  }
  const missing = SD.firstMissingScreen(obDraft);
  if (res.reason === 'incomplete' || (res.reason === 'stale' && missing)) { (OB_DRAW[missing] || toRoute)(); toast('This plan needs one more answer. Choose it here, then carry on.'); return; }
  if (res.reason === 'stale') { toPlan(); obErr('Your answers changed, so the plan was rebuilt. Check it, then tap Use my plan again.'); return; }
  if (res.reason === 'live-workout') { obErr('A workout is in progress. Finish or end it first, then tap Use my plan. Your answers are kept.'); return; }
  obErr('Your plan could not be set up just now. Try again.');
}
// "Skip the email" clears the optional email only (17 Dec 2026). Before, it finished sign-up at once: no plan accepted
// and the reviewed preview thrown away. The preview stays and the next step is Use my plan.
$('#obSkip').onclick = () => { $('#welcomeEmail').value = ''; obErr(''); $('#obDone').focus(); };
// Decide later: Home opens with no plan invented; the draft waits and Home offers to finish it (#obFinishSetup).
// Nothing from the preview is applied, the quick-start card stays and no lift numbers are saved (17 Dec 2026).
$('#obLater').onclick = () => {
  if ($('#welcome').hidden) return;
  const snap = obSnap();
  obFinishState({ accepted: false }); S.profile.planDeferred = Date.now();
  try { milestone(S, 'signup'); milestone(S, 'deferred'); } catch {}
  if (!persist()) { obRestore(snap); obErr('Could not save on this phone: storage is full or blocked. Try again.'); return; }
  if (obDraft) { obDraft = { ...SD.defer(obDraft), screen: 'ob3' }; saveObDraft(); }
  obFinishUi({ accepted: false });
};
$('#obEdit').onclick = () => { const prev = obHist.pop(); if (prev) obStep(prev, true); };
if (!joined()) drawObAreas();
// Resume a sign-up draft after a restart (same account only; js/signup-draft.js loadDraft checks the owner).
const OB_DRAW = { obAbout: () => toAbout(), obBody: () => toBody(), obRoute: () => toRoute(), obLife: () => toLife(), obGoal: () => { drawObGoals(); obStep('obGoal'); }, obSport: () => { drawObSports(); obStep('obSport'); }, obInjury: () => { drawObInjuries(); obStep('obInjury'); }, obHybridQ: () => toHybridQ(), obWell: () => { drawObWell(); obStep('obWell'); }, obTrain: () => toTrain(), obFood: () => toFood(), obMind: () => toMind(), obBloods: () => obStep('obBloods'), obHealth: () => toHealth(), ob3: () => toPlan() };
// Takes a stored draft as the one in use: the route's working choices are rebuilt from its answers.
function adoptDraft(d) {
  obDraft = d; const r = d.route, P = k => SD.answer(d, 'plan', k);
  obHybrid = r === 'hybrid'; obArea = r ? SD.route(r).area : null; obGoalKey = obHybrid ? 'hybrid' : P('goal') || null;
  obAth = r === 'sport' && P('sport') ? { sport: P('sport'), role: P('role'), level: P('level'), phase: P('season') } : null;
  if (r === 'hybrid' && P('split')) { const [g, rr] = String(P('split')).split(':').map(Number); obHyb = { ...obHybDefault(), active: P('activeDays') || g + rr, gym: g, run: rr, runDows: P('runDays') || [], doubles: !!P('doubles') }; }
  else if (r !== 'hybrid') obHyb = null;
  if (r) { S.profile.area = SD.route(r).area; S.profile.focus = SD.route(r).focus; noteRoute(S, S.profile.area); if (obGoalKey) S.profile.goal = obGoalKey; }
}
function resumeObDraft(d) { adoptDraft(d); (OB_DRAW[d.screen === 'obRole' ? 'obSport' : d.screen] || toAbout)(); }
{
  const d0 = !joined() || S.profile.planDeferred ? loadObDraft() : null;
  if (d0 && d0.screen && !d0.accepted) { $('#obResume').hidden = false; $('#obResume').onclick = () => resumeObDraft(d0); }
}
// Decide later, then Home (17 Dec 2026): the waiting plan is one tap away. Before, the only way back was the "Continue"
// button on the welcome screen, which a member who had chosen Decide later never saw again.
function renderObFinish() {
  const b = $('#obFinishSetup'); if (!b) return;
  const d = S.profile?.planDeferred ? loadObDraft() : null;
  b.hidden = !(d && d.screen && !d.accepted);
  b.onclick = () => { const d1 = loadObDraft(); if (!d1 || d1.accepted) { b.hidden = true; return; } $('#welcome').hidden = false; $('#qkStart').hidden = true; resumeObDraft(d1); };
}
// The first renderToday runs before this part of the file has loaded (the draft key is not set yet), so draw it again now.
try { renderObFinish(); } catch (e) { console.warn('finish set-up', e); }
// Quick start (js/quickstart-ui.js): the first screen's "What would you like help with today?".
// A quick-start session that was never kept as a plan ends on reopening with Remember off, or the next day.
try { if (expireTemp(S, { today: todayKey(), remember: S.prefs?.remember === true, live: !!(S.live || S.session?.live || S.workout?.live) })) persist(); } catch (e) { console.warn('temp plan', e); }
QSUI.init({
  S: () => S, persist: () => persist(), renderToday: () => renderToday(), tab: t => tab(t), toast: t => toast(t),
  leadsHome: () => homeLead() === 'qkToday', // one primary card on Home (js/homeplan.js)
  tempPlan: () => !!S.program?.temp,
  keepPlan: () => { if (acceptTemp(S)) { try { milestone(S, 'plan_accepted'); } catch {} persist(); toast('Saved as your weekly plan. You can change it in Training.'); renderToday(); } },
  closeWelcome: () => { $('#welcome').hidden = true; bindPlan(); renderPrograms(); tab('today'); },
  // Strength with no programme yet: a no-equipment session today (asks nothing about kit; the full set-up refines it).
  setupStrength: () => {
    // A temporary session for today, not a plan (UX & retention brief, onboarding): js/quickstart.js tempStrength.
    if (S.program) return;
    const id = homeProgramFor('none', 'muscle') || 'anywhereBurn', p = programById(id); if (!p) return;
    const nd = freq.canAdapt(p) ? 3 : p.days;
    tempStrength(S, { id, nd: freq.canAdapt(p) ? nd : 0, today: todayKey(), days: QS_days(new Date().getDay(), nd) });
    // quick_start is recorded once for every kind in the shared path (quickStarted below), not here (17 Dec 2026).
  },
  quickStarted: kind => { try { usageQuickStart(S, kind); } catch {} },
  // Easy movement carries the person's restrictions (a health hold, a limitation, a sore area) to the activity.
  restrictions: () => ({ hold: (() => { try { return !!todayAdjust()?.hold || doctorHold(S); } catch { return doctorHold(S); } })(), limitation: S.profile.limitation?.area || null, pain: (S.profile.pain || []).map(k => personal.PAIN[k]?.label || k) }),
  sensors: { available: () => { try { return canReadHealth(); } catch { return false; } }, ask: () => askHealth(['steps']) },
  recordMove: rec => { (S.easyMoves ||= []).push(rec); return persist(); },
  session: () => { const it = dayItems(); if (!it) return null; const m = Math.max(...sessionCap.sessionsOf(it).map(x => warm.dayMinutes(x, warmCount(x), LIB))); return { name: todayName(), minutes: m }; },
  // Read the hold itself, not whichever card Home picked (13 Dec 2026 review: a rehab card hid the hold from quick start).
  // 19 Dec 2026 (journey brief check 10): the one activity decision too, so an open rehab warning sign or a paused
  // programme holds quick start the way a health hold does.
  hold: () => { if (gateNow()?.exercise === false && !['rest', 'recover'].includes(gateNow()?.reason)) return true; try { return !!todayAdjust()?.hold; } catch { return lastStep?.kind === 'hold'; } },
  startWorkout: () => { tab('today'); if (activeProgram()) startFlow(); else tab('train'); },
  startCalm: minutes => { tab('calm'); startCalmNow({ minutes }); }, // this session's length only; the saved default stays
  openSetup: () => { $('#welcome').hidden = false; $('#qkStart').hidden = true; $('#ob2').classList.remove('qk-first'); $('#obFocusTitle').textContent = 'What\'s your main focus?'; drawObAreas(); obStep('ob2'); },
});
// Entry links and the two starts (js/entry-ui.js, docs/launch/link-contract.md). Owner: the signed-in account, never a
// device ID, so a shared phone does not credit one person's link to another.
ENTRY.init({
  S: () => S, persist: () => persist(), toast: t => toast(t), tab: t => tab(t), joined: () => joined(),
  hasPlan: () => !!(S.program && !S.program.temp) || !!S.profile?.area, owner: () => (cloud?.signedIn && cloud.uid) || S.ownerUid || null,
  signedIn: () => !!cloud?.signedIn, billing: () => billingOf(S), hold: () => { if (gateNow()?.exercise === false && !['rest', 'recover'].includes(gateNow()?.reason)) return true; try { return !!todayAdjust()?.hold; } catch { return false; } },
  startCalm: () => { $('#welcome').hidden = true; tab('calm'); startCalmNow(); },
  closeWelcome: () => { $('#welcome').hidden = true; bindPlan(); renderPrograms(); },
  quickStarted: kind => { try { usageQuickStart(S, kind); } catch {} }, // the shared lifecycle start (V300 audit, 18 Dec 2026)
  beginSignUp: () => beginSignUp(), // 19 Dec 2026 (follow-up brief, Phase 6): a plan link opens the sign-up directly
  openSetup: () => { $('#welcome').hidden = false; $('#qkStart').hidden = true; $('#ob2').classList.remove('qk-first'); $('#obFocusTitle').textContent = 'What\'s your main focus?'; drawObAreas(); obStep('ob2'); },
});
// The website caches itself for offline use; the native app (native/README.md) ships its files inside, so it skips this.
if ('serviceWorker' in navigator && location.protocol === 'https:' && !globalThis.Capacitor?.isNativePlatform?.()) REL.watchUpdates(); // 22 Dec 2026 (reliability.md): registers sw.js and applies a new build when it is safe
// 23 Dec 2026 (build 2, backend): the "must update" switch (js/must-update.js, app-status.json). Off while minBuild is 0.
loadBuildId().catch(() => null).then(() => import('./must-update.js')).then(m => m.watch({ build: () => buildId(), native: !!globalThis.Capacitor?.isNativePlatform?.() })).catch(() => {}); // also reads the build ID for diagnostics and reports (js/build.js); never blocks start-up
window.__shred = { S, CONFIG, tab: (id, how) => tab(id, how), nav: () => navStack.map(e => ({ ...e })), twin: () => twinUI, hybrid: () => hybridMod(), openOverview: () => openOverview(), openWorkLog: ids => openWorkLog(ids), dayItems: () => dayItemsRaw(), openSetup: k => openSetup(k), timerMins: k => sessionCap.withDose(LIB[k], (dayItems() || []).find(x => x[0] === k)).mins, progressionLines: () => progressionLines(), recoveryNow: () => recoveryNow(), rxFor: k => rxFor(k), openPastLog: (k, add) => openPastLog(k, add), openDischarge: () => openDischarge(), openOutcome: id => openOutcome(id), openReading: t => openReading(t), openRemind: () => openRemind(), rehabReminders: () => rehabSchedule(S), renderRehab: () => renderRehab(), showProgram: id => showProgram(id), openShare: () => openShare(), rehabRecord: () => rehabRecord(plan(), S.profile),
  jumpCard: r => jumpHTML({ ...r, avg: testAverage(r.jumps) }, jumpDayReadiness(S.jumps, Date.now(), testAverage(r.jumps))) /* build 2: the jump result card, for tests/jump-avg-ui.cjs */ };
// Demo devices only (qk_demo): feed one movement-check result with made-up skeleton frames, as a finished camera
// check would, so the browser tests can reach the rehab 3D view without a camera. Same storeRom path as the camera.
if (DEMO) window.__shred.romSample = (frames, value) => {
  const ik = S.rehab.intake, step = ik?.queue[ik.idx]; if (!step) return false;
  if (moveFlag('anatomyViewer') && frames?.length >= 2) keepRomPose(step.test, step.side, frames, ROM_TESTS[step.test].view);
  const req = romRequest('intake', step.test, step.side, 'file'); if (!req) return false; // the same request path as a real check
  storeRom({ romId: step.test, side: step.side, intake: true, req }, { ok: true, value, side: step.side }, 100); return true;
};


/* ---------- Make it yours: equipment, pain, age, time per day, check-in, voice, language ---------- */
// A function, not a constant: startup code calls bindPersonal() before this line runs.
function WDAY_(d) { return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d]; }
function bindPersonal() {
  const p = S.profile, P = (S.prefs ||= {});
  $('#pAge').value = p.age || ''; $('#pExp').value = p.experience || '';
  $('#pAge').onchange = e => { const v = +e.target.value, ra = PERSON.readAge(e.target.value); if (ra.under13) { e.target.value = p.age || ''; return toast('Shred is for ages 13 and over.'); } // 23 Dec 2026: was accepted from 12; the minimum is 13 everywhere (js/person.js)
    p.age = v >= 13 && v <= 99 ? v : undefined; p.ageSetAt = p.age ? Date.now() : undefined; /* counted forward from here (js/aigate.js) */ persist(); renderToday(); renderPrograms(); applyPhotoGate(); };
  $('#pExp').onchange = e => { p.experience = e.target.value || undefined; persist(); renderToday(); };
  const chips = () => {
    $('#eqChips').innerHTML = personal.EQUIP.map(e => `<button type="button" class="mchip ${(p.equip || []).includes(e.key) ? 'on' : ''}" data-eq="${e.key}" aria-pressed="${(p.equip || []).includes(e.key)}">${esc(e.label)}</button>`).join('');
    $('#painChips').innerHTML = Object.entries(personal.PAIN).map(([k, a]) => `<button type="button" class="mchip ${(p.pain || []).includes(k) ? 'on' : ''}" data-painarea="${k}" aria-pressed="${(p.pain || []).includes(k)}">${esc(a.label)}</button>`).join('');
    const days = [...(S.plan?.days || [])].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)), mins = minutesMap();
    $('#dayMins').innerHTML = days.length ? days.map(d => `<label class="field inline-field">${WDAY_(d)}<select data-dmin="${d}">${['', 30, 45, 60, 75, 90].map(m => `<option value="${m}" ${String(mins[d] || '') === String(m) ? 'selected' : ''}>${m ? m + ' min' : 'No limit'}</option>`).join('')}</select></label>`).join('') : '<p class="muted small" style="margin:0">Pick your training days first (Training days, above).</p>';
  };
  chips();
  $('#eqChips').onclick = e => { const b = e.target.closest('[data-eq]'); if (!b) return; const s = new Set(p.equip || []); s.has(b.dataset.eq) ? s.delete(b.dataset.eq) : s.add(b.dataset.eq); p.equip = [...s]; persist(); chips(); renderToday(); };
  $('#painChips').onclick = e => {
    const b = e.target.closest('[data-painarea]'); if (!b) return; const a = b.dataset.painarea, s = new Set(p.pain || []);
    if (s.has(a)) { s.delete(a); p.painCleared = { ...(p.painCleared || {}), [a]: Date.now() }; delete p.painSince?.[a]; }
    else { s.add(a); p.painSince = { ...(p.painSince || {}), [a]: Date.now() }; }
    p.pain = [...s]; persist(); chips(); renderToday(); renderClasses(); renderHome();
  };
  $('#dayMins').onchange = e => { const sel = e.target.closest('[data-dmin]'); if (!sel) return; S.plan.minutes = minutesMap(); if (sel.value) S.plan.minutes[sel.dataset.dmin] = +sel.value; else delete S.plan.minutes[sel.dataset.dmin]; persist(); renderToday(); };
  $('#meCard').ontoggle = () => { if ($('#meCard').open) bindPersonal(); };
  // Home weights ceiling, micro plates, travel, Ramadan.
  const max = p.maxKg || {};
  $('#pMaxDb').value = max.dumbbells || ''; $('#pMaxKb').value = max.kettlebell || '';
  const setMax = (k, v) => { p.maxKg = { ...(p.maxKg || {}) }; if (v > 0) p.maxKg[k] = v; else delete p.maxKg[k]; persist(); renderToday(); };
  $('#pMaxDb').onchange = e => setMax('dumbbells', +e.target.value); $('#pMaxKb').onchange = e => setMax('kettlebell', +e.target.value);
  $('#pMicro').checked = !!p.micro; $('#pMicro').onchange = e => { p.micro = e.target.checked; persist(); renderToday(); };
  const trav = () => {
    const t = p.travel, on = t && Date.now() < t.until;
    $('#pTravel').value = on ? t.kind : '';
    $('#travelNote').textContent = on ? `Travelling (${personal.TRAVEL[t.kind].label.toLowerCase()}) until ${new Date(t.until).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}. The app switches back to your own gym by itself.` : 'The app switches your workouts to what you\'ll have, then back to your own gym by itself.';
  };
  const setTravel = () => { const k = $('#pTravel').value; if (k) p.travel = { kind: k, until: Date.now() + +$('#pTravelDays').value * 864e5 }; else delete p.travel; persist(); trav(); renderToday(); renderClasses(); renderHome(); };
  $('#pTravel').onchange = setTravel; $('#pTravelDays').onchange = () => { if ($('#pTravel').value) setTravel(); };
  trav();
  const ram = () => { const on = personal.ramadanOn(p); $('#pRamadan').checked = on; $('#ramadanNote').textContent = on ? `Ramadan mode until ${new Date(p.ramadan.until).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}: sessions up to 45 minutes, one set fewer on the extras. Train after iftar if you can.` : 'Train after iftar if you can: in a 2023 study, strength gains were better fed than fasted.'; };
  // Prayer times: off unless they turn it on; a city from the list (no location needed); the usual method for it.
  // 25 Dec 2026: the first settings follow her country and city (js/prayer.js defaultFor); they were Dubai for everyone.
  const PR = () => (S.prefs ||= {}).prayer ||= (d => ({ on: false, city: d.city, method: d.method, asr: d.asr, offset: 0 }))(prayer.defaultFor({ shopsIn: S.profile?.shopsIn, city: S.food?.city }));
  const cityOpts = () => { $('#pPrayerCity').innerHTML = (PR().here ? '<option>My location</option>' : '') + prayer.CITIES.map(c => `<option>${esc(c.name)}</option>`).join(''); };
  cityOpts();
  $('#pPrayerMethod').innerHTML = Object.entries(prayer.METHODS).map(([k, m]) => `<option value="${k}">${esc(m.name)}</option>`).join('');
  const drawPrayer = () => {
    const c = PR(); $('#pPrayerOn').checked = !!c.on; $('#prayerSet').hidden = !c.on;
    $('#pPrayerCity').value = c.city; $('#pPrayerMethod').value = c.method; $('#pPrayerAsr').value = c.asr; $('#pPrayerOffset').value = c.offset || '';
    if (c.on) { const t = prayer.prayerTimes(new Date(), prayerOpts()); $('#prayerToday').textContent = `Today ${c.city === 'My location' ? `at your location${c.here?.near ? ` (near ${c.here.near})` : ''}` : `in ${c.city}`}, in this phone's time: ` + prayer.PRAYERS.map(k => `${prayer.nameOn(k, t[k])} ${prayer.fmtTime(t[k])}`).join(' · '); }
    renderPrayerLine();
  };
  $('#pPrayerOn').onchange = e => { PR().on = e.target.checked; persist(); drawPrayer(); };
  $('#pPrayerCity').onchange = e => { const o = PR(), c = e.target.value === 'My location' && o.here ? { name: 'My location', ...prayer.methodFor(o.here.lat, o.here.lng) } : prayer.city(e.target.value); o.city = c.name; o.method = c.method; o.asr = c.asr; persist(); drawPrayer(); };
  // Anywhere on Earth: the phone's own location, rounded to about 1 km and kept on this phone only.
  $('#prayerHere').onclick = () => {
    if (!navigator.geolocation) return toast('This phone can\'t share its location here. Pick the nearest city.');
    navigator.geolocation.getCurrentPosition(pos => {
      const o = PR(), lat = Math.round(pos.coords.latitude * 100) / 100, lng = Math.round(pos.coords.longitude * 100) / 100, m = prayer.methodFor(lat, lng), near = prayer.nearestCity(lat, lng);
      o.here = { lat, lng, near: near.km <= 60 ? near.city.name : '' }; o.city = 'My location'; o.method = m.method; o.asr = m.asr; persist(); cityOpts(); drawPrayer();
      toast(`Prayer times set for your location${o.here.near ? ` (near ${o.here.near})` : ''}.`);
    }, () => toast('Location wasn\'t shared. Pick the nearest city from the list.'), { maximumAge: 6e5, timeout: 15000 });
  };
  $('#pPrayerMethod').onchange = e => { PR().method = e.target.value; persist(); drawPrayer(); };
  $('#pPrayerAsr').onchange = e => { PR().asr = e.target.value; persist(); drawPrayer(); };
  $('#pPrayerOffset').onchange = e => { const v = Math.round(+e.target.value); PR().offset = v >= -15 && v <= 15 ? v : 0; persist(); drawPrayer(); };
  $('#prayerCal').onclick = () => {
    const text = prayer.prayerIcs(new Date(), { ...prayerOpts(), days: 30, place: PR().city });
    const url = URL.createObjectURL(new Blob([text], { type: 'text/calendar' }));
    const a = document.createElement('a'); a.href = url; a.download = 'shred-qk-prayer-times.ics'; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    toast('Open the file to add the prayer alerts to your calendar.');
  };
  drawPrayer();
  $('#pRamadan').onchange = e => { if (e.target.checked) { const d0 = new Date(); d0.setHours(0, 0, 0, 0); p.ramadan = { start: d0.getTime(), until: d0.getTime() + 30 * 864e5 }; } else if (p.ramadan) p.ramadan.until = Date.now() - 1; persist(); ram(); renderToday(); renderPrayerLine(); };
  ram();
  $('#pLogMode').value = P.logMode || 'quick'; $('#pLogMode').onchange = e => { P.logMode = e.target.value; persist(); };
  $('#pCheckin').checked = P.checkin !== false; $('#pCheckin').onchange = e => { P.checkin = e.target.checked; persist(); };
  if ($('#pCareOn')) { $('#pCareOn').checked = !care.isOff(S); $('#pCareOn').onchange = e => { S.profile.careOff = !e.target.checked; if (e.target.checked && S.care) S.care.pausedUntil = 0; persist(); renderToday(); }; }
  $('#pStdTrack').checked = !!P.standardTracking; $('#pStdTrack').onchange = e => { P.standardTracking = e.target.checked; persist(); };
  $('#pCountAloud').checked = !!P.countAloud; $('#pCountAloud').onchange = e => { P.countAloud = e.target.checked; persist(); };
  const SR = canListen();
  $('#pVoiceCmd').checked = !!P.voiceCmd; $('#pVoiceCmd').disabled = !SR;
  if (!SR) $('#voiceCmdNote').textContent = 'This browser has no speech recognition, so voice commands are off. Chrome on Android supports them.';
  $('#pVoiceCmd').onchange = e => { P.voiceCmd = e.target.checked; persist(); if (!P.voiceCmd) voiceListen(false); };
  const lang = () => {
    setCoachLang(p.coachLang); $('#pLang').value = p.coachLang || 'en';
    const noVoice = p.coachLang === 'ur' && 'speechSynthesis' in window && !urduVoice();
    $('#langNote').hidden = !noVoice;
    $('#langNote').textContent = noVoice ? 'This phone has no Urdu voice yet, so QK keeps speaking English. Add Urdu in your phone\'s text-to-speech settings and QK switches by itself.' : '';
  };
  $('#pLang').onchange = e => { p.coachLang = e.target.value; persist(); lang(); };
  // 23 Dec 2026 (ease): the app language in one place. It is the same choice as the اردو button on Nutrition (S.food.lang).
  { const al = $('#pAppLang'); if (al) { al.value = S.food?.lang === 'ur' ? 'ur' : 'en'; al.onchange = e => { const v = e.target.value === 'ur' ? 'ur' : 'en'; (S.food ||= {}).lang = v; persist(); document.dispatchEvent(new CustomEvent('qk:lang', { detail: { lang: v } })); }; } }
  lang(); if (!bindPersonal.bound && 'speechSynthesis' in window) { bindPersonal.bound = true; speechSynthesis.addEventListener?.('voiceschanged', () => bindPersonal()); }
}

// Notes on the Today plan: a missed session folded in, exercises fitted to the client, how they feel today.
function renderPersonalNotes() {
  setTimeout(oneNotice);
  const r = personalNote.rescue, ro = !r && S.rescueOff !== todayKey() ? personalNote.rescueOffer : null, box = $('#rescueNews');
  box.hidden = !r && !ro;
  // The offer: today is as written. Nothing is added unless she taps, and nothing calls the earlier day a miss.
  if (ro) box.innerHTML = `<b>Today is as written.</b><p class="muted small">No session was logged on ${ro.missedDays.map(d => WDAY_(d)).join(' and ')}. Nothing is lost. If you would like, today can also take the main lifts from ${esc(ro.nextName)}, one set lighter each.</p><div class="btn-row"><button class="ghost" type="button" id="rescueOn">Add them today</button><button class="ghost" type="button" id="rescueOff">Leave today as it is</button></div>`;
  const mv = !r && programDay()?.swap, pl = activeProgram()?.plan;
  if (mv && pl) {
    box.hidden = false;
    box.innerHTML = `<b>No session logged on ${WDAY_(mv.missedDays[mv.missedDays.length - 1])}, so your week moved.</b><p class="muted small">Today: ${esc(pl[mv.index].name)}, the more important session. ${esc(pl[mv.dropped].name)} is left out this week, so the rest of your week keeps its days.</p><div class="btn-row"><button class="ghost" type="button" id="swapOff">Keep the old order</button></div>`;
  }
  if (r) box.innerHTML = `<b>No session logged on ${r.missedDays.map(d => WDAY_(d)).join(' and ')}. Nothing is lost.</b><p class="muted small">Today also has the main lifts from ${esc(r.nextName)}: ${r.added.map(id => esc(LIB[id]?.name || id)).join(', ')}. One set lighter each, so it still fits.</p><div class="btn-row"><button class="ghost" type="button" id="rescueOff">Just today's session</button></div>`;
  const travelling = S.profile.travel && Date.now() < S.profile.travel.until;
  const sk = SU.setupKey(S.profile), sw = personalNote.swaps, why = { equipment: travelling ? 'your travel kit' : sk !== 'gym' ? `your ${SU.setupLabel(sk).toLowerCase()} setup` : 'your equipment', pain: 'easy on the sore spot', skipped: 'you skipped it twice', condition: 'your health answers', impact: 'lower impact', busy: 'machine taken', learned: 'you usually pick this' };
  // Sets changed by how each muscle felt: said in the same "fitted to you" box (js/musclefeel.js).
  const vol = personalNote.vol || [], volTxt = vol.map(v => `${LIB[v.id]?.name}: ${v.to} sets instead of ${v.from} (${v.to > v.from ? `you rated ${v.muscle.toLowerCase()} as easy` : `you rated ${v.muscle.toLowerCase()} as too much`})`);
  $('#swapBox').hidden = !sw.length && !vol.length;
  $('#swapSum').textContent = sw.length === 1 ? '1 exercise fitted to you' : `${sw.length} exercises fitted to you`;
  $('#swapNote').textContent = sw.length || vol.length ? 'Fitted to you: ' + [...sw.map(x => (x.to ? `${LIB[x.from]?.name} → ${LIB[x.to]?.name} (${why[x.why]})` : `${LIB[x.from]?.name} left out (nothing similar for ${why[x.why]})`)), ...volTxt].join('; ') + '.' : '';
  { // learned swaps: one line of why, and a way to stop each (js/train-learn.js)
    $('#learnedSwapStop')?.remove();
    const ls = sw.filter(x => x.why === 'learned');
    if (ls.length) { const bt = document.createElement('button'); bt.type = 'button'; bt.className = 'linkbtn'; bt.id = 'learnedSwapStop'; bt.textContent = ls.length === 1 ? `Stop swapping ${LIB[ls[0].from]?.name}` : 'Stop these usual swaps';
      bt.onclick = () => { ls.forEach(x => TLEARN.forgetSwap(S, x.from)); rawMemo.key = null; persist(); renderToday(); toast('Done. Your plan\'s own exercise is back.'); }; $('#swapNote').after(bt); }
  }
  if (!sw.length && vol.length) $('#swapSum').textContent = vol.length === 1 ? '1 exercise fitted to you' : `${vol.length} exercises fitted to you`;
  const adj = todayAdjust();
  $('#readyNote').hidden = !adj?.note;
  if (adj?.note) { $('#readyNote').textContent = adj.note + ramadanTrainLine(); $('#readyNote').className = 'ready-note ' + (adj.load < 0.9 ? 'rest' : adj.load < 1 || adj.setDelta < 0 ? 'easy' : 'normal'); }
  { // What a declared condition changes in training, behind one fold (js/train-guard.js). General information is labelled so.
    $('#condNote')?.remove();
    const g = condNow(), acting = new Set((g.rx?.acting || []).map(a => a.id)), lines = [...g.notes, ...g.info.filter(id => !acting.has(id)).map(id => g.infoNotes[g.info.indexOf(id)])];
    const rxH = TRXUI.rxHtml(g.rx, { S, pregnant: g.active.includes('pregnancy.safer') }), pw = TRX.powerLine(g.rx); // '' until a rule is signed or a pregnancy week is known
    if (lines.length || rxH) { const d = document.createElement('details'); d.id = 'condNote'; d.className = 'small'; d.innerHTML = `<summary>For your health: ${g.notes.length || acting.size ? 'what the app changes' : 'general information'}</summary><ul class="lf-todo">${lines.map(l => `<li>${esc(l)}</li>`).join('')}${pw ? `<li>${esc(pw)}</li>` : ''}</ul>${rxH}<p class="muted" style="margin:4px 0 0">Not a diagnosis. Your doctor knows your health; this app does not.</p>`; $('#readyNote').after(d); TRXUI.wireRx(d, { S, persist, rerender: () => { condMemo.key = ''; rawMemo.key = null; renderToday(); } }); }
  }
  // An early light week: three rough days this week, or every lift stalled.
  const P = (S.prog ||= {}), lw = lightDecision().offer; // the one light-week decision spaces and limits offers
  $('#lightNews').hidden = !lw;
  if (lw) $('#lightNews').innerHTML = `<b>${lw.why === 'fatigue' ? 'A light week might help' : 'Time for a reset'}</b><p class="muted small">${esc(lw.note)}</p><div class="btn-row"><button class="ghost" type="button" data-lw="no">Not now</button><button class="cta" type="button" data-lw="yes">Take a light week</button></div>`;
}
document.addEventListener('click', e => { if (e.target.id === 'swapOff') { S.swapOff = todayKey(); persist(); renderToday(); toast('Kept the old order: the missed session is today and the rest follow it.'); } });
document.addEventListener('click', e => { if (e.target.id === 'rescueOn') { S.rescueOn = todayKey(); delete S.rescueOff; persist(); renderToday(); toast('Added for today only. Tap "Just today\'s session" to take them off.'); } });
document.addEventListener('click', e => { if (e.target.id === 'rescueOff') { S.rescueOff = todayKey(); delete S.rescueOn; persist(); renderToday(); toast('Just today\'s session. The rest of your week stays as planned.'); } });

// Machine taken: an equivalent exercise for today only.
$('#busyBtn').onclick = () => {
  const k = exKey, ids = (dayItems() || []).map(x => x[0]);
  const opts = refresh.alternatives(k, LIB, { avoid: avoidList(), exclude: ids, n: 16 }).filter(id => personal.canDo(LIB, id, personal.equipNow(S.profile)) && !personal.hurts(LIB, id, painNow())).slice(0, 4);
  if (!opts.length) return toast('No close alternative here. Do the next exercise first and come back.');
  $('#setup').hidden = true;
  openSheet(`<div><span class="eyebrow">Machine taken</span><h2 class="display h2" id="rsheetTitle" style="margin-top:6px;font-size:1.3rem">Do one of these today</h2></div>
    <p class="muted small" style="margin:0">Same muscles, same sets and reps. ${esc(LIB[k].name)} is back next time.</p>
    <div class="swap-list">${opts.map(id => `<button type="button" class="ghost" data-busyto="${id}"><b>${esc(LIB[id].name)}</b><span>${esc(LIB[id].muscles.slice(0, 3).join(' · '))} · ${esc(LIB[id].equipment)}${LIB[id].pattern ? ' · form check' : ''}</span></button>`).join('')}</div>`);
  $('#rsheetBody').dataset.busyFrom = k;
};
$('#rsheetBody').addEventListener('click', e => {
  const b = e.target.closest('[data-busyto]'); if (!b) return;
  const from = $('#rsheetBody').dataset.busyFrom, to = b.dataset.busyto, t = todayKey();
  if (S.todaySwap?.day !== t) S.todaySwap = { day: t, map: {} };
  const orig = Object.keys(S.todaySwap.map).find(o => S.todaySwap.map[o] === from) || from;
  S.todaySwap.map[orig] = to; TLEARN.noteSwap(S, orig, to, todayKey()); persist();
  if (flow) flow.items = flow.items.map(x => (x === from ? to : x));
  closeSheet(); renderToday(); openSetup(to);
  toast(`${LIB[to].name} today. ${LIB[from].name} is back next time.`);
});
// Short on time, mid-session: "I have N minutes left". Done sets stay; the rest is fitted into N minutes (main lifts
// stay, extras are paired or trimmed). "Back to the full workout" undoes it.
$('#timeLeftBtn').onclick = () => {
  $('#setup').hidden = true;
  openSheet(`<div><span class="eyebrow">Short on time</span><h2 class="display h2" id="rsheetTitle" style="margin-top:6px;font-size:1.3rem">How long have you got left?</h2></div>
    <p class="muted small" style="margin:0">What you've done stays. Your main lifts stay. QK trims the extras still to come.</p>
    <div class="swap-list">${[10, 15, 20, 30].map(m => `<button type="button" class="ghost" data-leftmin="${m}"><b>${m} minutes</b></button>`).join('')}</div>
    ${restCap() ? '<button type="button" class="linkbtn" data-leftmin="0">Back to the full workout</button>' : ''}`);
};
$('#rsheetBody').addEventListener('click', e => {
  const b = e.target.closest('[data-leftmin]'); if (!b) return;
  const m = +b.dataset.leftmin;
  const pre = S.timeCap?.day === todayKey() && S.timeCap.mins ? { day: todayKey(), mins: S.timeCap.mins } : null; // a cap chosen before the start stays
  if (!m) { S.timeCap = pre; persist(); closeSheet(); renderToday(); if (exKey) openSetup(exKey); return toast('Back to the full workout.'); }
  const items = dayItems(true) || [], done = Object.fromEntries(items.map(it => [it[0], setsToday(it[0])]).filter(([, n]) => n > 0));
  const r = sessionCap.fitRest(items, done, m, LIB, { warm: warmCount });
  S.timeCap = { ...(pre || {}), day: todayKey(), left: m, at: Date.now(), sets: r.sets, groups: r.groups }; persist();
  if (flow) flow.items = flow.items.filter(x => !(x in r.sets) || r.sets[x] > 0);
  const gone = items.filter(it => r.sets[it[0]] === 0 && !done[it[0]]).map(it => LIB[it[0]]?.name || it[0]);
  const fewer = items.filter(it => r.sets[it[0]] > 0 && r.sets[it[0]] < +it[1]).length;
  closeSheet(); renderToday(); if (exKey && (r.sets[exKey] ?? 1) > setsToday(exKey)) openSetup(exKey); else if (flow) nextInFlow();
  const pairs = Object.keys(r.groups || {}).length / 2 | 0;
  const msg = gone.length || fewer || pairs ? `${m} minutes: main lifts stay.${pairs ? ` ${pairs * 2} extras paired into supersets.` : ''}${fewer ? ` ${fewer} exercise${fewer === 1 ? '' : 's'} with fewer sets.` : ''}${gone.length ? ` Left out today: ${gone.join(', ')}.` : ''}` : `${m} minutes is enough for the rest. Nothing changes.`;
  toast(msg); say(msg, { priority: 'high' });
});
// Skip: twice in four weeks and QK swaps it out for good.
$('#skipEx').onclick = () => {
  const k = exKey, P = (S.prefs ||= {}); P.skips ||= {}; (P.skips[k] ||= []).push(Date.now()); persist();
  const dropped = personal.skipDrops(P.skips).includes(k);
  $('#setup').hidden = true;
  if (flow) { flow.items = flow.items.filter(x => x !== k); nextInFlow(); }
  toast(dropped ? `Skipped twice in 4 weeks: QK swaps ${LIB[k].name} for something similar from now on.` : `Skipped ${LIB[k].name}.`);
};
// This hurts: mark the area; today's session and every later one work around it.
$('#painBtn').onclick = () => {
  $('#setup').hidden = true;
  openSheet(`<div><span class="eyebrow">This hurts</span><h2 class="display h2" id="rsheetTitle" style="margin-top:6px;font-size:1.3rem">Where is it?</h2></div>
    <div class="chip-wrap">${Object.entries(personal.PAIN).map(([k, a]) => `<button type="button" class="mchip" data-painto="${k}">${esc(a.label)}</button>`).join('')}</div>
    <p class="muted small" style="margin:0">QK swaps moves that load it and adds two gentle rehab exercises. Remove it any time in Me → Make it yours. Not a diagnosis: sharp pain, swelling, numbness or pain lasting more than two weeks, see a physio or doctor.</p>`);
};
$('#rsheetBody').addEventListener('click', e => {
  const b = e.target.closest('[data-painto]'); if (!b) return;
  const p = S.profile; p.pain = [...new Set([...(p.pain || []), b.dataset.painto])]; p.painSince = { ...(p.painSince || {}), [b.dataset.painto]: p.painSince?.[b.dataset.painto] || Date.now() }; persist(); closeSheet();
  if (flow) { flow.items = (dayItems() || []).map(x => x[0]); nextInFlow(); }
  renderToday(); bindPersonal();
  toast(`${personal.PAIN[b.dataset.painto].label}: the app works around it and checks in with you in a few days.`);
});

// Weak points on the Progress tab: what QK will add next month, and why.
function renderWeak() {
  const w = personal.weakPoints(S.sessions, LIB, { plan: activeProgram()?.plan || [], have: personal.equipNow(S.profile), pain: painNow(), avoid: avoidList() });
  $('#weakTitle').textContent = w.length ? `${w.length} to work on` : 'None found';
  $('#weakList').innerHTML = w.length ? w.map(x => `<p style="margin:0"><b>+ ${esc(LIB[x.id].name)}</b><br><span class="muted small">${esc(x.why)}</span></p>`).join('') + '<p class="muted small" style="margin:0">The app adds these to your programme next month.</p>'
    : '<p class="muted small" style="margin:0">Your lifts are moving together and your form is steady. The app checks your numbers and form every time you train.</p>';
}

// Hands-free voice commands (opt-in). The parser is in voicecmd.js.
// Listens a phrase at a time with the iPhone's own recogniser in the app (js/listen.js) and starts again after each,
// while voice commands are on and a workout is running.
let recog = null;
function voiceListen(on) {
  if (!on) { recog = null; if (listening()) stopListening(); return; }
  if (!canListen() || recog || !S.prefs?.voiceCmd) return;
  recog = true;
  const once = () => {
    if (!recog || !S.prefs?.voiceCmd) { recog = null; return; }
    listenOnce({ lang: S.profile.coachLang === 'ur' ? 'ur-PK' : 'en-US', interim: false, pauseMs: 1200,
      onText: (t, fin) => { if (fin) handleVoice(t); },
      onEnd: () => setTimeout(() => { if (recog && flow) once(); else recog = null; }, 300) });
  };
  once();
}
function handleVoice(text) {
  // 23 Dec 2026 (js/assistant-policy.js): words heard during a workout are screened first. A crisis or an urgent body
  // sign is never read as a command: the app says so and offers Help now. A voice command can only control the workout.
  const heard = screenWords(text, { source: 'voice-command' });
  if (heard.safety?.level === 'crisis' || heard.safety?.level === 'urgent-body') { toastAct('That sounded serious. Stop if you need to.', 'Help now', () => tab('help')); return null; }
  const c = parseVoice(text); if (!c) return null;
  const setupOpen = !$('#setup').hidden, sumOpen = !$('#summary').hidden;
  const showKg = kg => +prog.toUnit(kg, unit()).toFixed(2);
  const setRx = kg => { $('#rxKg').value = showKg(kg); $('#rxSave').click(); if (ql && !$('#qlog').hidden) { ql.kg = kg; qlDraw(); } };
  if (c.cmd === 'weight') {
    const kg = prog.fromUnit(c.kg, c.unit), said = `${c.kg} ${c.unit === 'lb' ? 'pounds' : 'kilos'}.`;
    if (setupOpen) { setRx(kg); say(said, { priority: 'high' }); }
    else if (sumOpen) { $('#setKg').value = showKg(kg); $('#setKg').dispatchEvent(new Event('change')); say(said, { priority: 'high' }); }
    else return null;
  } else if ((c.cmd === 'heavier' || c.cmd === 'lighter') && setupOpen && (curRx || ql?.cls)) {
    const base = ql?.cls && !$('#qlog').hidden ? { kg: ql.kg, cls: ql.cls } : curRx, st = prog.stepKg(base.cls, unit()); setRx(Math.max(0, base.kg + (c.cmd === 'heavier' ? st : -st))); say(c.cmd === 'heavier' ? 'Heavier.' : 'Lighter.', { priority: 'high' });
  } else if (c.cmd === 'start' && setupOpen) (!$('#startCam').hidden ? $('#startCam') : $('#startGuided')).click();
  else if (c.cmd === 'done' && live) $('#endLive').click();
  else if (c.cmd === 'done' && setupOpen && ql && !$('#qlog').hidden) $('#qlFeel [data-qlog="2.5"]').click();
  else if (c.cmd === 'next' && flow && sumOpen) nextInFlow();
  else if (c.cmd === 'skip' && flow && setupOpen) $('#skipEx').click();
  else return null;
  return c;
}
window.__qkVoice = handleVoice;


/* ---------- QK remembers: one follow-up at a time, said once ---------- */
function careAreaOf(c) { return COND[c]?.area; }
function renderMemory() {
  const box = $('#memCard'); if (!box) return;
  // At most one check-in a day (js/care.js pickToday); paused or turned off in Make it yours: none.
  const f = memory.todayCheckin(S, { lib: LIB, program: activeProgram(), areaOf: careAreaOf, returnOwned: returnOwner({ barrier: (() => { try { return !!BRK.welcomeBack(S); } catch { return false; } })() }) === 'barrier' });
  box.hidden = !f; if (!f) return;
  if (care.markShown(S, f)) persist();
  box.dataset.id = f.id; box.dataset.heard = f.heard || '';
  box.innerHTML = `<span class="eyebrow">Checking in</span><b>${esc(f.title)}</b><p class="muted small" style="margin:0">${esc(f.text)}</p><div class="btn-row">${f.actions.map(a => `<button type="button" class="${a === f.actions[0] ? 'cta' : 'ghost'}" data-mem="${esc(a.act)}">${esc(a.label)}</button>`).join('')}</div>${f.kind === 'mindReply' ? '' : '<button type="button" class="linkbtn small" data-mem="pause" style="align-self:flex-start">Pause check-ins for a week</button>'}`;
  const M = (S.memory ||= { done: {} }); M.said ||= {};
  if (!M.said[f.id] && S.profile.name) { M.said[f.id] = Date.now(); persist(); setTimeout(() => say(f.say, { id: 'mem_' + f.id, priority: 'high' }), 1200); }
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-mem]'); if (!b) return;
  const id = $('#memCard').dataset.id, [kind, a, v] = b.dataset.mem.split(':'), p = S.profile, now = Date.now(), M = (S.memory ||= { done: {} });
  M.done ||= {}; M.done[id] = now;
  if (kind === 'ok' && id?.startsWith('mindr:')) S.mindReply = null;
  if (kind === 'pain') {
    p.painAsked = { ...(p.painAsked || {}), [a]: now }; p.painAskCount = { ...(p.painAskCount || {}), [a]: (p.painAskCount?.[a] || 0) + 1 };
    const label = personal.PAIN[a]?.label.toLowerCase() || a;
    if (v === 'better') {
      p.pain = (p.pain || []).filter(x => x !== a); p.painCleared = { ...(p.painCleared || {}), [a]: now };
      delete p.painSince?.[a]; delete p.painSame?.[a];
      say(`Great news about your ${label}. Those exercises come back at 80 percent for two weeks.`, { priority: 'high' });
      toast(`Great news. ${personal.PAIN[a]?.label} moves come back at 80% for two weeks.`);
    } else {
      p.painSame = { ...(p.painSame || {}), [a]: (p.painSame?.[a] || 0) + 1 };
      // Not easing: the app's rehab plan works on it (its safety questions send major injuries to a doctor).
      const rehabNow = v === 'worse' || p.painSame[a] >= 2;
      toast(rehabNow ? `Let's work on your ${label}: start a rehab plan.` : `OK. QK keeps working around your ${label} and asks again next week.`);
      if (rehabNow) { say(`Let's work on your ${label} with a rehab plan.`, { priority: 'high' }); if (!S.rehab?.active) setTimeout(() => tab('rehab'), 400); }
    }
  } else if (kind === 'rough') {
    if (a === 'tired') { S.checkin = { day: todayKey(), a: { sleep: 'bad', sore: 'some', energy: 'ok' }, r: personal.readiness({ sleep: 'bad', sore: 'some', energy: 'ok' }) }; toast('OK. Today is a little lighter.'); }
    else say('Good to hear. Let\'s get after it.', { priority: 'high' });
  } else if (kind === 'time') {
    S.plan.time = `${a}:${v}`; toast(`Reminder moved to ${a}:${v}. Re-add it to your calendar from Training days to update it there.`); bindPlan();
  } else if (kind === 'programs') {
    tab('train');
  } else if (kind === 'fitage') {
    tab('fitage');
  } else if (kind === 'combine') {
    tab('combine');
  } else if (kind === 'report') {
    tab('report');
  } else if (kind === 'mind') {
    (S.mind ||= []).push({ at: now, answer: a });
    const r = mind.reply(a, S, now); S.mindReply = { at: now, ...r };
    if (r.light) S.checkin = { day: todayKey(), a: { sleep: 'bad', sore: 'none', energy: 'ok' }, r: personal.readiness({ sleep: 'bad', sore: 'none', energy: 'ok' }) };
    say(`${r.title}. ${r.text}`, { priority: 'high' });
  } else if (kind === 'mindshare') {
    askSupport(S, now); S.mindReply = null;
    toast(supportToast(!!S.cloud?.session, navigator.onLine)); setTimeout(() => syncNow(), 0);
  } else if (kind === 'helpline') {
    window.open('https://findahelpline.com', '_blank', 'noopener');
  } else if (kind === 'heard') {
    // Something they said in chat or by voice (js/care.js): a pain, an event, a bad night.
    const r = care.answerHeard(S, a, v, now), h = (S.care?.heard || []).find(x => x.id === a), label = care.AREAS[h?.key]?.label || 'it';
    if (r.workAround && personal.PAIN[r.workAround] && !(p.pain || []).includes(r.workAround)) { p.pain = [...(p.pain || []), r.workAround]; p.painSince = { ...(p.painSince || {}), [r.workAround]: now }; }
    if (r.doctor) { toast(`Please get your ${label} checked by a doctor.`); say(`That sounds like more than a niggle. Please get your ${label} checked by a doctor.`, { priority: 'high' }); }
    else if (r.rehab) { toast(`Let's work on your ${label}: start a rehab plan.`); say(`Let's work on your ${label} with a rehab plan.`, { priority: 'high' }); if (!S.rehab?.active) setTimeout(() => tab('rehab'), 400); }
    else if (h?.kind === 'pain') toast(v === 'better' ? 'Good to hear.' : `OK. QK asks again in a few days.`);
    else if (v === 'good') say('Love that. Well done.', { priority: 'high' });
    else if (v === 'meh') say('Next one is yours. Proud of you for showing up.', { priority: 'high' });
    else if (v === 'tired') { S.checkin = { day: todayKey(), a: { sleep: 'bad', sore: 'none', energy: 'ok' }, r: personal.readiness({ sleep: 'bad', sore: 'none', energy: 'ok' }) }; toast('OK. Today is a little lighter.'); }
  } else if (kind === 'lighter') {
    S.checkin = { day: todayKey(), a: { sleep: 'bad', sore: 'none', energy: 'ok' }, r: personal.readiness({ sleep: 'bad', sore: 'none', energy: 'ok' }) }; toast('OK. Today is a little lighter.');
  } else if (kind === 'go') {
    tab(a);
  } else if (kind === 'foodbreak') {
    (S.care ||= { heard: [] }).foodBreakUntil = now + 14 * 864e5; toast('Enjoy the break. QK won\'t ask about food for two weeks.');
  } else if (kind === 'labs') {
    if (a === 'later') { (S.longevity ||= {}).bloodSnooze = now + 30 * 864e5; toast('The app will ask again in a month.'); } // bloods stay optional: at most one prompt a month
    else { tab('longevity'); setTimeout(() => document.querySelector('[data-lgbscan]')?.scrollIntoView({ block: 'center' }), 200); }
  } else if (kind === 'pause') {
    care.pause(S, now); toast('Check-ins paused for a week. Turn them off in Make it yours.');
  } else if (kind === 'skip' && v === 'swap') {
    const P = (S.prefs ||= {}); P.avoid = [...new Set([...(P.avoid || []), a])]; toast(`Swapped for good: no more ${LIB[a]?.name}.`);
  }
  persist(); renderToday(); renderPrograms();
});
// Light-week offer.
document.addEventListener('click', e => {
  const b = e.target.closest('[data-lw]'); if (!b) return;
  const P = (S.prog ||= {});
  if (b.dataset.lw === 'yes') { P.lightAt = Date.now(); toast('Light week: same weights, fewer sets. Recover and come back stronger.'); say('Light week it is. Same weights, fewer sets. Recover and come back stronger.', { priority: 'high' }); }
  else P.lightOfferAt = Date.now();
  persist(); renderToday();
});
// "How was it?" after a workout.
$('#rsheetBody').addEventListener('click', e => {
  const b = e.target.closest('[data-feelr]'); if (!b) return;
  $$('#feelSeg button').forEach(x => x.classList.toggle('on', x === b));
  saveFeel(b.dataset.feelr);
});
// One rating per workout (tapping again changes it), and an optional note for QK.
/** One muscle's answer after a workout; tells the lifter what it changes next time. */
function saveMuscleFeel(muscle, v) {
  S.muscleFeel = MF.record(S.muscleFeel, muscle, v); persist();
  if (!S.program) return toast('Got it. The app remembers how it felt.');
  const d = MF.setAdjust(S.muscleFeel, S.program.blockStart || S.program.start || 0)[muscle] || 0;
  toast(MF.feelLine(muscle, d, { noAdd: noAddNow() }));
}
/** Joint pain on one exercise after a workout (js/jointflag.js). Returns the line to show under the buttons. */
function saveJointFlag(ex, area) {
  S.jointFlags = JF.record(S.jointFlags, ex, area); persist();
  if (!area) return 'Taken off.';
  const rep = jointStreaks().find(x => x.area === area);
  return rep ? JF.patternNote(rep) : `Noted. Next time ${LIB[ex]?.name || 'this exercise'} comes up, the app offers a swap that loads your ${JF.areaLabel(area).toLowerCase()} differently.`;
}
/** Areas flagged in the last 2+ training sessions in a row. */
const jointStreaks = ({ beforeToday = false } = {}) => JF.streaks(S.jointFlags, (S.sessions || []).filter(s => !s.demo && (!beforeToday || dayKey(s.at) !== dayKey(Date.now()))).map(s => s.at));
function saveFeel(rating, quiet = false) {
  S.feels = WL.rateWorkout(S.feels ||= [], rating, { workoutId: S.wl?.identity?.workoutId || null });
  if (S.opps?.felt?.[dayKey(Date.now())]?.felt !== 'disliked') OPP.recordFelt(S, dayKey(Date.now()), rating); // how it felt, kept apart from what was done
  persist(); if (quiet) return;
  const f = memory.sessionFeel(S.feels);
  toast(f ? f.note : 'Got it. The app remembers how each workout felt.');
}
function saveWorkoutNote(text) {
  const t = String(text || '').trim().slice(0, 500); if (!t) return;
  const workoutId = S.wl?.identity?.workoutId; // the note belongs to the workout just finished (review 12 Dec 2026)
  (S.workoutNotes ||= []).push({ at: Date.now(), text: t, ...(workoutId ? { workoutId } : {}) }); S.workoutNotes = S.workoutNotes.slice(-30); persist();
}
// Classes follow the client: no jumping with a sore knee or hip; no dumbbell classes without dumbbells.
function sorePounding() { const a = painNow().find(x => x === 'knee' || x === 'hip'); return a ? personal.PAIN[a].label.toLowerCase() : ''; }
function classOk(c) { const eq = personal.equipNow(S.profile); return !(c.equipment === 'dumbbells' && eq && eq.length && !eq.includes('dumbbells')); }

// First-set feedback is a fact. Changing weight is a separate choice.
function latestCalibration(k) {
  const w = S.wl, id = w && !w.done && !w.review && w.day === todayKey() ? w.identity?.workoutId : undefined;
  return S.sessions.filter(x => x.ex === k && !x.demo && x.type !== 'W' && x.workoutId === id &&
    new Date(x.at).toDateString() === todayKey()).sort((a,b) => b.at - a.at)[0];
}
function nextLoadPlan(s, target) {
  const k = s.ex, cls = prog.liftClass(LIB[k]), u = unit(), micro = !!S.profile.micro;
  if (!cls || !Number.isFinite(s.kg) || s.kg <= 0) return null;
  try {
    const who = wlWho(), level = readyLevelNow(), gate = gateNow(Date.now(), level);
    const state = todayAdjust(), ls = lifestage.lifeStage(S);
    const adult = +S.profile.age >= 18 || S.profile.ageBand === '18+';
    const mayRaise = gate?.exercise === true && gate.restricted === false && !state?.hold &&
      !['recover','adjust','rest'].includes(level) && !lightWeek() && !bpUI.holding() &&
      adult && !who.minor && !who.pregnant && !ls?.pregnant && !ls?.postpartum &&
      !who.hold && !who.pain && !who.rehab && !who.beginner && !S.wl?.review &&
      !(S.jointFlags || []).some(x => x.ex === k && Date.now() - x.at < 14 * 864e5) &&
      !personal.hurts(LIB, k, memory.returningAreas(S.profile));
    const base = Math.min(s.kg, adjustKg(k, s.kg, cls).kg);
    const capKg = mayRaise && base >= s.kg ? adjustKg(k, s.kg + prog.stepKg(cls, u, micro), cls).kg : base;
    return calibration(s, { target, cls, unit: u, micro, mayRaise, capKg });
  } catch { return null; } // No escalation when context cannot be evaluated.
}
function selectedLoad(k) {
  const s = latestCalibration(k);
  if (!s?.nextLoad || S.prog?.override?.[k]?.at > s.at) return null;
  const p = nextLoadPlan(s, s.nextLoad.target);
  return readCalibration(s, p) ?? null;
}
function askNextLoad(s, target, update) {
  const k = s.ex, p = nextLoadPlan(s, target);
  if (!p || latestCalibration(k) !== s) return;
  const key = choiceKey(s), u = unit(), fmt = kg => prog.fmtW(kg, u);
  const save = (action, kg) => {
    s.nextLoad = { key, target, action, kg };
    persist(); update(kg);
  };
  // The safe default is recorded before the dialog opens, including if the app is killed.
  save('keep', p.keep);
  if (Math.abs(p.offer - p.keep) < .00001 || gateNow(Date.now(), readyLevelNow())?.exercise !== true) return;
  const d = document.createElement('dialog');
  if (typeof d.showModal !== 'function' || document.querySelector('#setLoadChoice')) return;
  d.id = 'setLoadChoice'; d.setAttribute('aria-labelledby', 'setLoadHeading');
  d.style.cssText = 'width:min(90vw,380px);margin:auto;padding:20px;color:#f4faf9;border-radius:20px;background:#112124;border:1px solid #506062';
  d.innerHTML = '<div class="stack"><b id="setLoadHeading">Next set only</b><p id="setLoadReason"></p>' +
    '<button type="button" class="ghost" data-load="keep" autofocus>Keep</button>' +
    '<button type="button" class="cta" data-load="accept">Accept</button>' +
    '<button type="button" class="linkbtn" data-load="edit">Edit</button>' +
    '<div hidden><label>Weight (' + u + ')<input type="number" min="0" step="any" inputmode="decimal"></label>' +
    '<button type="button" class="ghost" data-load="save">Use this weight</button><p role="alert"></p></div></div>';
  const q = sel => d.querySelector(sel), input = q('input');
  q('#setLoadReason').textContent = LIB[k].name + ' · ' + s.reps + ' reps at ' + fmt(s.kg) + '. ' +
    (p.offer > p.keep ? 'You reported spare reps. Only increase if comfortable.' : 'A lighter option based on your reps and effort.');
  q('[data-load=keep]').textContent = 'Keep ' + fmt(p.keep);
  q('[data-load=accept]').textContent = 'Accept ' + fmt(p.offer);
  const hide = () => { if (d.open) d.close(); };
  const loseFocus = () => { if (document.hidden) hide(); };
  d.onclose = () => {
    window.removeEventListener('pagehide', hide); window.removeEventListener('popstate', hide);
    document.removeEventListener('visibilitychange', loseFocus); d.remove();
  };
  d.onclick = event => {
    const action = event.target.dataset.load;
    if (!d.open || !action) return;
    if (action === 'keep') return hide();
    if (action === 'edit') {
      input.parentElement.parentElement.hidden = false;
      input.value = +prog.toUnit(p.keep, u).toFixed(2); input.focus(); input.select(); return;
    }
    const fresh = nextLoadPlan(s, target);
    if (gateNow(Date.now(), readyLevelNow())?.exercise !== true || !fresh || key !== choiceKey(s) || latestCalibration(k) !== s || unit() !== u ||
        s.nextLoad?.action !== 'keep' || fresh.keep !== p.keep || fresh.offer !== p.offer ||
        S.prog?.override?.[k]?.at > s.at) { hide(); return toast('Set changed. Check your next weight.'); }
    const mode = action === 'save' ? 'edit' : action;
    const kg = resolveCalibration(fresh, mode, prog.fromUnit(input.valueAsNumber, u));
    if (kg == null) { q('[role=alert]').textContent = 'Choose an available weight up to ' + fmt(fresh.limit) + '.'; return; }
    hide(); save(mode, kg);
  };
  document.body.append(d);
  try { d.showModal(); } catch { d.remove(); return; }
  window.addEventListener('pagehide', hide); window.addEventListener('popstate', hide);
  document.addEventListener('visibilitychange', loseFocus);
}

$('#rirSeg').onclick = e => {
  const b = e.target.closest('[data-rir]'), s = lastSet;
  if (!b || !s?.kg || s.ex !== exKey || s.demo || s.nextLoad || latestCalibration(exKey) !== s) return;
  s.rir = +b.dataset.rir; persist();
  $$('#rirSeg button').forEach(x => x.classList.toggle('on', x === b));
  askNextLoad(s, s.target ?? programScheme(exKey)?.lo ?? 8, kg => {
    if (lastSet !== s || exKey !== s.ex) return;
    setLoad(exKey, kg);
    $('#rirNote').textContent = 'Next set: ' + prog.fmtW(kg, unit()) + '.';
    $('#sNext').hidden = true;
  });
};

/* ---------- Quick log: the default way to log a set (camera is the option) ---------- */
// Weight and reps come pre-filled from QK's plan; the four feel buttons ARE the log button, so a set the
// client did as planned is one tap. First time on an exercise: a light feeler set, and how it felt sets the next one.
function feelWord(rir) { return { 4: 'easy', 2.5: 'good', 1: 'hard', 0: 'max' }[rir]; } // hoisted: the activity list uses it at startup
function quickMode() { return (S.prefs?.logMode || 'quick') === 'quick'; } // hoisted: Today uses it while drawing at startup
let ql = null, qlTimer = null;
function qlStartKg(k) {
  const it = LIB[k], cls = prog.liftClass(it), eq = it.equipment, newb = TG.isBeginner(S.profile);
  const kg = cls?.startsWith('big') ? (unit() === 'lb' ? prog.fromUnit(45, 'lb') : 20) : /Dumbbell/.test(eq) ? (newb ? 4 : 8) : /Kettlebell/.test(eq) ? 8 : 10;
  return prog.roundLoad(kg, cls, unit());
}
function quickLog(k) {
  const it = LIB[k], cls = prog.liftClass(it), item = (dayItems() || []).find(x => x[0] === k);
  const timed = item && /s$|min|m$|km|rounds/.test(String(item[2])) || it.kind === 'run' || it.kind === 'hyrox';
  // Weight-and-reps exercises only: holds, intervals and stopwatch work keep QK's voice coaching.
  const show = quickMode() && !timed && !isHoldId(k) && !['hold', 'intervals', 'stopwatch'].includes(coachOf(it)) && (cls || !!exFor(k) || (it.kind || 'gym') === 'gym');
  $('#qlog').hidden = !show; clearInterval(qlTimer); $('#qlRest').hidden = true;
  // The camera becomes the second option while quick log is on.
  $('#startCam').classList.toggle('cta', !show); $('#startCam').classList.toggle('ghost', show);
  $('#startCam').lastChild.textContent = show ? 'Check my form with the camera' : 'Start camera';
  $('#recordChk').parentElement.hidden = show || !exFor(k);
  $('#startGuided').hidden = show || !!exFor(k);
  // Hand logging: hide the camera set-up (placement line, body map, bar speed) and the duplicate target box.
  if (show) { $('#setupSteps').hidden = true; $('#fitNote').hidden = true; $('#loadWrap').hidden = true; $('#rxBox').hidden = true; }
  $('#qlSwap').hidden = !show || !inPlan(k);
  if (!show) { $('#setupSteps').hidden = false; ql = null; return; }
  const sc = programScheme(k), r = cls ? rxFor(k) : null, bw = !cls ? personal.bwTarget(S.sessions, k, sc) : null;
  const first = cls && !S.sessions.some(s => s.ex === k && s.kg > 0 && !s.demo && new Date(s.at).toDateString() !== todayKey());
  // Later sets today: the weight just used (or QK's calibrated one) and the day's rep target, not next session's.
  const last = latestCalibration(k); // warm-ups never set the working weight
  const o = S.prog?.override?.[k], kgToday = selectedLoad(k) ?? (last?.kg ? (o && o.at > last.at ? r?.kg : last.kg) : null);
  const target = sc?.lo ?? last?.target ?? r?.reps ?? 8;
  const hist = S.sessions.some(s => s.ex === k && s.kg > 0 && !s.demo);
  ql = { k, cls, kg: cls ? (kgToday ?? r?.kg ?? qlStartKg(k)) : null, reps: last || (cls && !hist) ? target : r?.reps ?? bw?.reps ?? target, first: first && !S.prog?.override?.[k]?.known && !last, target };
  $('#qlKgRow').hidden = !cls; $('#qlUnit').textContent = unit();
  qlDraw();
  const known = S.prog?.override?.[k]?.known && !hist;
  $('#qlHint').textContent = ql.first ? 'First time: start light' : known ? 'From your numbers' : '';
  $('#qlNote').textContent = ql.first ? 'Know your usual weight? Type it in. Otherwise start light. You choose any change after the set.' : known ? 'Worked out from the numbers you gave QK. Tap how it felt and the app fine-tunes from here.' : r ? 'Pre-filled from your plan. Change the numbers only if you did something different.' : '';
  $('#setupTitle').textContent = cls || exFor(k) ? 'Log your sets' : $('#setupTitle').textContent;
}
function qlDraw() {
  if (!ql) return;
  const done = setsToday(ql.k), of = plannedSets(ql.k);
  $('#qlSet').textContent = `Set ${done + 1}${of ? ' of ' + of : ''}`;
  $('#setupEyebrow').textContent = `${LIB[ql.k].name} · set ${done + 1}`;
  if (ql.cls) $('#qlKg').value = +prog.toUnit(ql.kg, unit()).toFixed(2);
  $('#qlReps').value = ql.reps;
  // Plates for barbell lifts; warm-up sets before the first working set.
  const pl = ql.cls?.startsWith('big') ? prog.plates(ql.kg, unit()) : null;
  $('#qlPlates').hidden = !pl; $('#qlPlates').textContent = pl ? pl.text : '';
  const wu = !ql.first && !done && ql.cls ? warm.warmupSets(LIB[ql.k], ql.kg, unit()) : [];
  $('#qlWarm').hidden = !wu.length; $('#qlWarm').textContent = wu.length ? `Warm-up first: ${warm.warmupLine(wu, unit())}` : '';
}
$('#qlSwap').onclick = () => $('#swapBtn').click();
$('#qlog').addEventListener('click', e => {
  const b = e.target.closest('[data-ql]'); if (!b || !ql) return;
  const st = ql.cls ? prog.stepKg(ql.cls, unit(), !!S.profile.micro) : 0;
  if (b.dataset.ql === 'kg+') ql.kg += st; if (b.dataset.ql === 'kg-') ql.kg = Math.max(0, ql.kg - st);
  if (b.dataset.ql === 'r+') ql.reps += 1; if (b.dataset.ql === 'r-') ql.reps = Math.max(1, ql.reps - 1);
  qlDraw();
});
$('#qlKg').onchange = e => { if (ql) { const v = parseFloat(e.target.value); if (v >= 0) ql.kg = prog.fromUnit(v, unit()); } };
$('#qlReps').onchange = e => { if (ql) { const v = parseInt(e.target.value, 10); if (v > 0) ql.reps = v; } };
$('#qlFeel').addEventListener('click', e => {
  const b = e.target.closest('[data-qlog]'); if (!b || !ql) return;
  const rir = +b.dataset.qlog, k = ql.k, it = LIB[k];
  S.sessions.push(lastSet = { ...activeStamp(), at: Date.now(), ex: k, name: it.name, reps: ql.reps, kg: ql.cls ? ql.kg : undefined, rir, manual: true, target: ql.target, planSets: plannedSets(k) });
  logProgramDay(k); persist(); setTimeout(() => syncNow?.(), 2000);
  try { bsUI.afterSet(); } catch (e) { console.warn('bioscan', e); }
  $$('#qlFeel button').forEach(x => x.classList.toggle('on', x === b)); setTimeout(() => $$('#qlFeel button').forEach(x => x.classList.remove('on')), 900);
  let note;
  if (ql.first && ql.cls) {
    const active = ql;
    ql.reps = ql.target; ql.first = false;
    note = 'Your last weight stays unless you choose a change.';
    if (setsToday(k) < plannedSets(k) || !plannedSets(k)) askNextLoad(lastSet, ql.target, kg => {
      if (ql !== active) return;
      ql.kg = kg; qlDraw();
      $('#qlNote').textContent = 'Next set: ' + prog.fmtW(kg, unit()) + '.';
    });
  } else note = { 4: 'Felt easy. If the rest feel the same, the app adds weight next time.', 2.5: 'Right where it should be.', 1: 'Hard but done. Same weight next set.', 0: 'Nothing left. If the next one is the same, drop a little.' }[rir];
  $('#qlNote').textContent = `Logged ✓ ${note}`;
  $('#qlHint').textContent = '';
  const done = setsToday(k), of = plannedSets(k), item = (dayItems() || []).find(x => x[0] === k), rest = item?.[3] || 90;
  const allDone = of && done >= of;
  // In a workout: rest, then the next set or exercise (supersets go straight on). Outside one: just rest.
  const st = flow ? flowStep() : null, goNow = flow && st && !st.rest && st.id !== k;
  if (goNow && !document.querySelector('#setLoadChoice[open]')) { say('Logged. Next exercise.', { priority: 'high' }); return setTimeout(() => nextInFlow(), 600); }
  if (allDone && !flow) { say(`Logged. All ${of} sets done.`, { priority: 'high' }); qlDraw(); $('#qlSet').textContent = `All ${of} sets done ✓`; return; }
  qlRest(rest, () => { if (flow) nextInFlow(); else { qlDraw(); say(`Set ${setsToday(k) + 1}. Go.`, { priority: 'high' }); } });
  say(`Logged. Rest ${rest >= 120 && rest % 60 === 0 ? rest / 60 + ' minutes' : rest + ' seconds'}.`, { priority: 'high' });
  qlDraw();
});
function qlRest(secs, then) { // 22 Dec 2026: read from the clock (js/resttimer.js), like the workout list's rest
  clearInterval(qlTimer); const box = $('#qlRest'); box.hidden = false; const rt = RT.startRest(secs); let prev = secs;
  const draw = () => { $('#qlRestT').textContent = RT.fmtRest(RT.leftOf(rt)); };
  draw(); RT.readyBeep();
  const end = () => { clearInterval(qlTimer); qlTimer = null; box.hidden = true; then(); };
  $('#qlRestSkip').onclick = end; $('#qlRestSkip').textContent = 'Skip';
  // At zero it waits for a tap rather than moving on by itself.
  qlTimer = setInterval(() => { const left = RT.leftOf(rt), late = RT.isLate(rt); draw();
    for (const ev of RT.crossed(prev, left)) {
      if (ev === 'ten' && !late) say('Ten seconds. Get set up.', { id: 'rest10', event: 'rest10_' + Date.now(), priority: 'low' });
      if (ev === 'over') { clearInterval(qlTimer); qlTimer = null; $('#qlRestSkip').textContent = 'Go'; if (!late) { RT.beep(); RT.buzz(); say('Rest over. Go when you\'re ready.', { id: 'rest0', event: 'rest0_' + Date.now(), priority: 'high' }); } }
    }
    prev = left; }, 250);
}

/* ---------- Workout list: today's whole session on one screen (Hevy / Everfit style) ---------- */
// Every exercise and set row is visible. Weights come from QK's plan; ✓ logs a set, tapping it again undoes it.
// Sets go in any order, can be edited after logging, and the camera form check is an option per exercise.
// The open workout is kept in S.wl, so closing the app never loses it: Training then says "Continue workout".
// No synthetic session boundaries for stand-alone sets without an open list.
function activeStamp() {
  const w = S.wl;
  if (!w || (w.done && !w.review) || w.day !== todayKey()) return {};
  if (w.review && !w.identity) return {};
  return WL.workoutStamp(w);
}
let wl = S.wl?.day === new Date().toDateString() && !S.wl.done ? S.wl : null, wlTimer = null, wlClock = null;
/** Today's started, unfinished workout: { done, total } sets, or null. */
// 22 Dec 2026 (QK): every planned set of every exercise logged means the workout is done, with no Finish tap and no
// question. One rule (js/workout-evidence.js allPlannedLogged) for this and the Finish button. Runs on every save, and
// only does the sums when a set, the exercise list or the record changed. Today's open workout only: the planned sets
// are today's plan.
// 23 Dec 2026 (Codex regression brief, Phase 5): genuine working sets only (js/evidence.js workingSetCounts). Was every
// non-demo, non-warm-up row, so an invalid, deleted or duplicated row could complete a workout.
const wlCounts = w => { const now = Date.now(), since = WL.workoutSince(w, now); return workingSetCounts(WL.forWorkout(S.sessions, w, now).filter(s => s.at >= since), w.ids || [], now); };
const wlPlanned = w => Object.fromEntries((w.ids || []).map(k => [k, plannedSets(k)]));
let wlAutoSig = '';
function wlAutoFinish() {
  const w = S.wl; if (!w?.identity || w.review || w.day !== todayKey() || !w.ids?.length) return;
  // 23 Dec 2026 (Codex P5): the planned sets are part of the signature, so a plan lowered after the sets were logged
  // is noticed. They are only worked out once every exercise has a working set (no workout can be complete before
  // that) or an automatic finish may need taking back, so an ordinary save stays cheap.
  const counts = wlCounts(w), near = !!w.autoDone || w.ids.every(k => counts[k] > 0), planned = near ? wlPlanned(w) : null;
  const sig = WEV.autoSig(w, counts, planned, (S.opportunities || []).length);
  if (sig === wlAutoSig) return; wlAutoSig = sig;
  if (!planned) return;
  const rec = WEV.autoOutcome(S, w, { counts, planned });
  if (rec?.status === 'completed' && !w.done) { try { toast('All planned sets logged. Workout saved as done.'); } catch {} }
}
function wlOpen() {
  const w = S.wl; if (!w || w.done || w.autoDone || w.day !== todayKey() || !w.ids?.length) return null; // w.autoDone: all planned sets logged, so nothing is left to resume
  const done = w.ids.reduce((a, k) => a + setsToday(k), 0); if (!done) return null;
  return { done, total: Math.max(done, w.ids.reduce((a, k) => a + plannedSets(k), 0)) };
}
// Resume follows today's current plan: exercises the plan has since dropped (a shorter time cap, a lighter day) leave the
// list unless sets were already logged on them (ChatGPT review 02B, 2026-12-12).
function resumeWorkout() {
  if (!S.wl) return openOverview();
  if (holdGuard()) return;
  const now = new Set((dayItems() || []).map(x => x[0])), ids = S.wl.ids.filter(k => now.has(k) || workToday(k) > 0);
  flow = { items: ids.length ? ids : S.wl.ids }; voiceListen(true); openWorkLog(flow.items);
}
// Form check from the workout list (audit M16): the weight in this lift's own next row, never the last lift's.
function loadFromRow(k) { const v = parseFloat($(`#wlList .wl-row.wl-next[data-wlk="${k}"] [data-wlf="kg"]`)?.value); setLoad(k, v > 0 ? prog.fromUnit(v, unit()) : null); }
function endWorkout() { if (!S.wl) return; wl = S.wl; flow ||= { items: S.wl.ids }; $('#wlFinish').onclick(); }
const wlLoggable = k => {
  const it = LIB[k]; if (!it) return false;
  const item = (dayItems() || []).find(x => x[0] === k), cls = prog.liftClass(it);
  const timed = item && /s$|min|m$|km|rounds/.test(String(item[2])) || it.kind === 'run' || it.kind === 'hyrox';
  return !timed && !isHoldId(k) && !['hold', 'intervals', 'stopwatch'].includes(coachOf(it)) && (!!cls || !!exFor(k) || (it.kind || 'gym') === 'gym');
};
function wlPlan(k) {
  const cls = prog.liftClass(LIB[k]), r = cls ? rxFor(k) : null, sc = programScheme(k), bw = !cls ? personal.bwTarget(S.sessions, k, sc) : null;
  // Bodyweight: last time's reps move the target up (personal.bwTarget), so it goes first. Lifts: the app's target for
  // today (r.reps, e.g. 9 after 8s last time) comes before the bottom of the range. Pre-filling the bottom meant a plain
  // tap on ✓ logged the same reps every week, so double progression never reached the top and the weight never went up.
  return { sets: plannedSets(k), kg: cls ? (r?.kg ?? qlStartKg(k)) : null, reps: cls ? r?.reps ?? sc?.lo ?? 8 : bw?.reps ?? sc?.lo ?? 8, cls };
}
let wlTapGuard = { key: '', t: 0 }; // see the ✓ handler: one tap, one set
const wlFirstTime = k => !!prog.liftClass(LIB[k]) && !S.sessions.some(s => s.ex === k && s.kg > 0 && !s.demo && new Date(s.at).toDateString() !== todayKey());
function openWorkLog(ids) {
  if (wl && !wl.identity && !wl.done) wl.legacy = true;
  if (!wl || wl.day !== todayKey() || wl.done) wl = { day: todayKey(), start: Date.now(), extra: {}, edit: {}, next: {}, feel: null };
  WL.workoutStamp(wl); wl.ids = ids; S.wl = wl; persist(); tab('workout'); renderWorkLog(); keepAwake?.(true);
  if (wl.ids.some(k => S.sessions.some(x => x.ex === k && x.at >= wl.start))) wlFocus(); // a workout already under way reopens at the next set
  // 18 Dec 2026 (UX audit, Home → first set): a fresh list opened with set 1's ✓ below the fold at 375 × 667. Bring
  // the first set just into view ('nearest': the title and stats stay as far as they fit), after the screen settles.
  else { const first = () => document.querySelector('#wlList .wl-row.wl-next'); const go = () => { if ($('#workout')?.classList.contains('on')) first()?.scrollIntoView({ block: 'nearest' }); };
    globalThis.requestAnimationFrame?.(go); setTimeout(go, 200); }
  clearInterval(wlClock); wlClock = setInterval(() => { if (!$('#workout').classList.contains('on')) return; const s = Math.floor((Date.now() - wl.start) / 1000); $('#wlTime').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }, 1000);
}
/**
 * Bring the exercise the lifter is on into view (QK, 14 Dec 2026: after a form check or "next" the list opened at the
 * top, not at exercise 5). k: the exercise just done. If it still has sets to do, its card; else the card holding the
 * next set to do. tab() scrolls a newly shown screen to the top, so this runs after it and again once the list is drawn.
 */
function wlFocus(k) {
  const go = () => {
    if (!$('#workout')?.classList.contains('on')) return;
    const card = k ? document.querySelector(`#wlList [data-wlex="${k}"], #wlList [data-wlcardio="${k}"], #wlList [data-wlcoachcard="${k}"]`) : null;
    const next = document.querySelector('#wlList .wl-row.wl-next');
    const el = card?.querySelector('.wl-row:not(.done)') ? card : next?.closest('.wl-ex') || card;
    if (!el) return;
    const head = (document.querySelector('#workout .wl-top')?.getBoundingClientRect().height || 0) + 12;
    globalThis.scrollTo?.(0, Math.max(0, el.getBoundingClientRect().top + (globalThis.scrollY || 0) - head - 56));
  };
  go(); globalThis.requestAnimationFrame?.(go); setTimeout(go, 150); setTimeout(go, 400);
}
/** Who is training today, for the last-set rule (js/worklog.js lastSetRule). */
function wlWho() {
  const p = S.profile || {}; let ls = null, hold = false;
  try { ls = lifestage.lifeStage(S); } catch { /* not set up */ }
  try { const a = todayAdjust(); hold = !!(a?.hold || (a?.load != null && a.load < 1)); } catch { /* no brain yet */ }
  return { minor: p.ageBand === 'under18' || (+p.age > 0 && +p.age < 18), rehab: !!S.rehab?.active, pain: (p.pain || []).length > 0, pregnant: !!(ls?.pregnant || ls?.postpartum), hold, beginner: TG.isBeginner(S.profile) };
}
/**
 * QK's rule (14 Dec 2026): the first set of a weighted exercise is a lighter warm-up set and the second is the first
 * working set. Added once per exercise per workout, in front of the planned working sets (they are not reduced), as a
 * warm-up row: not counted in totals, bests or progression. Not added on a lift's first time ever (that first set finds
 * the working weight), on exercises without a weight, or when switched off (Warm-up set first: off).
 */
function wlAutoWarm(k, plan) {
  const A = (wl.auto ||= {}); if (A[k] != null || wl.review) return;
  A[k] = 0;
  if (S.prefs?.warmFirst === false || !plan.cls || !(plan.kg > 0) || wlFirstTime(k)) return;
  if (Object.values(wl.types?.[k] || {}).includes('W') || wl.warm?.[k] || S.sessions.some(x => x.ex === k && x.at >= WL.workoutSince(wl))) return;
  const u = unit(), w = WL.warmFirst(plan.kg, plan.reps); if (!w) return;
  const kg = prog.floorLoad(w.kg, plan.cls, u, !!S.profile.micro); if (!(kg > 0) || kg >= plan.kg) return;
  (wl.types ||= {})[k] = WL.insertRow(wl.types[k], 1, 'W'); wl.edit[k] = WL.insertRow(wl.edit[k], 1, { kg, reps: w.reps });
  wl.extra[k] = (wl.extra[k] || 0) + 1; A[k] = 1;
}
/** Take the automatic warm-up row out again (switched off, or replaced by the heavier lift's ramp of warm-ups). */
function wlDropAutoWarm(k) {
  if (wl.auto?.[k] !== 1 || wl.types?.[k]?.[1] !== 'W') return false;
  if (S.sessions.some(x => x.ex === k && x.type === 'W' && x.at >= WL.workoutSince(wl))) return false; // already done: it stays
  wl.types[k] = WL.removeRow(wl.types[k], 1); wl.edit[k] = WL.removeRow(wl.edit[k], 1); wl.extra[k] = (wl.extra[k] || 0) - 1; wl.auto[k] = 0;
  return true;
}
/** A toast with one button (Undo). Stays a little longer than a plain toast. */
function toastAct(msg, label, fn) {
  const t = $('#toast'); t.textContent = msg + ' ';
  const b = document.createElement('button'); b.type = 'button'; b.className = 'linkbtn toast-act'; b.textContent = label;
  b.onclick = () => { t.hidden = true; fn(); }; t.appendChild(b);
  t.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, 7000);
}
/** Working sets logged today for one exercise (warm-ups left out). */
const workToday = k => { const d = new Date(); d.setHours(0, 0, 0, 0); return S.sessions.filter(s => s.ex === k && s.at >= d.getTime() && s.type !== 'W').length; };
/** "🏆 New best" under a logged set that beat everything before it on that exercise (js/bests.js). */
function pbLine(k, at) {
  const s = S.sessions.find(x => x.ex === k && x.at === at), b = s && BESTS.newBests(S.sessions, s)[0];
  return b ? `<div class="wl-pbline">🏆 New best · ${esc(b.label)}</div>` : '';
}
/** The exercise's own note (seat, grip...), or the field to write it. */
function exNote(k) {
  const t = S.exNotes?.[k];
  if (wl.noteEdit === k) return `<input type="text" class="wl-notein" data-wlnotein="${k}" value="${esc(t || '')}" maxlength="140" placeholder="Seat height, grip, cues… (kept for next time)" aria-label="Note for this exercise">`;
  return t ? `<button type="button" class="wl-note" data-wlnote="${k}" aria-label="Your note: ${esc(t)}. Tap to change.">📝 ${esc(t)}</button>` : '';
}
/** The first working (not warm-up) row of an exercise. */
const workRow = e => e.rows.find(r => r.type !== 'W') || e.rows[0];
/** A lift stuck for 3 sessions (js/musclefeel.js): offer a 10% reset or a swap, once per stall. Quiet after an
 *  automatic reset in the last two weeks (progression.js already handles missed reps). */
function stallLine(e) {
  if (!e.plan.cls || e.doneCount) return '';
  const st = MF.stalled(S.sessions, e.k), P = S.prog || {};
  if (!st || P.stallSeen?.[e.k] === st.last || (P.resets || []).some(x => x.ex === e.k && Date.now() - x.at < 14 * 864e5)) return '';
  const kg = prog.floorLoad((workRow(e)?.kg || e.plan.kg || 0) * 0.9, e.plan.cls, unit(), !!S.profile.micro);
  return `<div class="wl-stall"><span class="small"><b>Stuck for 3 sessions.</b> A common option is a short step back: about 10% lighter, then build back up. Or try a similar exercise.</span>
    <span><button type="button" class="linkbtn" data-wlstall="reset" data-k="${e.k}" data-kg="${kg}">Reset to ${esc(prog.fmtW(kg, unit()))}</button><button type="button" class="linkbtn" data-wlstall="swap" data-k="${e.k}">Swap exercise</button><button type="button" class="linkbtn muted" data-wlstall="keep" data-k="${e.k}">Keep going</button></span></div>`;
}
/** Joint pain flagged on this exercise last time: offer a related exercise that loads that joint differently, or keep
 *  it. The same joint flagged in 2+ sessions in a row adds a calm note pointing to Rehab and a professional. */
function jointLine(e) {
  if (e.doneCount) return '';
  const f = JF.openFlag(S.jointFlags, e.k, { keep: S.jointKeep?.[e.k] || 0 }); if (!f) return '';
  const area = JF.areaLabel(f.area).toLowerCase(), name = LIB[e.k].name;
  const to = JF.swapFor(LIB, e.k, f.area, { avoid: avoidList(), exclude: wl.ids, ok: id => personal.canDo(LIB, id, personal.equipNow(S.profile)) && !personal.hurts(LIB, id, painNow()) })[0];
  const rep = jointStreaks({ beforeToday: true }).find(x => x.area === f.area); // today's session isn't over yet
  return `<div class="wl-joint" data-wljointbox="${e.k}"><span class="small"><b>${esc(JF.areaLabel(f.area))} pain flagged here last time.</b> ${to ? `${esc(LIB[to].name)} works the same muscles and loads your ${esc(area)} differently.` : `No close swap with your equipment. A lighter weight or a smaller range is an option today.`}</span>
    <span>${to ? `<button type="button" class="linkbtn" data-wljoint="swap" data-k="${e.k}" data-to="${to}">Swap for today</button>` : ''}<button type="button" class="linkbtn muted" data-wljoint="keep" data-k="${e.k}">Keep ${esc(name)}</button></span>
    ${rep ? `<span class="small jnote">${esc(JF.patternNote(rep))} <button type="button" class="linkbtn" data-wljoint="rehab">Open Rehab</button></span>` : ''}</div>`;
}
/** Warm-up suggestion before a heavy barbell lift, until it is added or dismissed (not on a lift's first time). */
function warmLine(e, first) {
  if (first || e.doneCount || wl.warm?.[e.k] || !e.plan.cls) return '';
  const u = unit(), mic = !!S.profile.micro, seen = new Set();
  const list = WL.warmupSets(workRow(e)?.kg, e.plan.cls).map(x => ({ kg: prog.floorLoad(x.kg, e.plan.cls, u, mic), reps: x.reps }))
    .filter(x => x.kg < workRow(e).kg && !seen.has(x.kg) && seen.add(x.kg));
  if (!list.length) return '';
  return `<div class="wl-warm"><span class="small">Warm up first: ${list.map(x => `${esc(prog.fmtW(x.kg, u))} × ${x.reps}`).join(' · ')}</span>
    <span><button type="button" class="linkbtn" data-wlwarm="${e.k}" data-sets="${esc(JSON.stringify(list))}">Add warm-up sets</button><button type="button" class="linkbtn muted" data-wlwarmno="${e.k}">No thanks</button></span></div>`;
}
// The warm-up as the first card of the workout list (optimise pass 2026-12-10): picked for today's exercises, started
// or skipped right here, never a stage before the first set. Done or skipped, it shrinks to one line.
function wlWarmCard() {
  if (wl?.review) return '';
  const wu = routines.warmupFor(wl.ids || [], LIB); if (!wu) return '';
  if (warmedToday()) return `<div class="wl-ex wl-wu complete" id="wlWarmCard"><div class="wl-exhead"><b>Warm-up done ✓</b><span class="muted small">${esc(wu.name)}</span></div></div>`;
  if (wl.warmSkip || S.prog?.skipDrills) return `<div class="wl-ex wl-wu" id="wlWarmCard"><div class="wl-exhead"><span class="muted small">Warm-up skipped</span><button type="button" class="linkbtn" data-wlwu="start">Do it now</button></div></div>`;
  return `<div class="wl-ex wl-wu" id="wlWarmCard"><div class="wl-exhead"><b>Warm up</b><span class="muted small">${esc(wu.name)} · ${classes.minutes(wu)} min</span></div>
    <p class="muted small" style="margin:0">Picked for today's exercises. QK talks you through it.</p>
    <div class="wl-tools"><button type="button" class="cta" data-wlwu="start">Start warm-up</button><button type="button" class="ghost" data-wlwu="skip">Skip</button></div></div>`;
}
function renderWorkLog() {
  if (!wl) return;
  const u = unit(), show = kg => (kg == null ? '' : +prog.toUnit(kg, u).toFixed(2));
  const who = wlWho();
  const exs = wl.ids.filter(k => LIB[k]).map(k => {
    const plan = wlPlan(k); wlAutoWarm(k, plan);
    const e = WL.exerciseRows(WL.forWorkout(S.sessions, wl), k, plan, { extra: wl.extra[k] || 0, nextKg: selectedLoad(k), types: wl.types?.[k] || {}, since: WL.workoutSince(wl) });
    e.rows.forEach(r => { const ed = wl.edit[k]?.[r.n]; if (ed && !r.done) Object.assign(r, ed); });
    // The last working set of the exercise carries the last-set rule (js/worklog.js lastSetRule).
    const work = e.rows.filter(r => r.type !== 'W'), lastRow = work.length >= 2 ? work[work.length - 1] : null, rule = WL.lastSetRule(LIB[k], who);
    return { ...e, plan, loggable: wlLoggable(k), rule, lastN: lastRow?.n ?? null };
  });
  const p = WL.progress(exs);
  $('#wlTitle').textContent = todayName?.() || 'Workout';
  $('#wlDone').textContent = `${p.done}/${p.total}`; $('#wlVol').textContent = Math.round(prog.toUnit(WL.volume(exs), u)); $('#wlVolU').textContent = u;
  const item = k => (dayItems() || []).find(x => x[0] === k);
  $('#wlList').innerHTML = wlWarmCard() + exs.map(e => {
    const it = LIB[e.k], rest = item(e.k)?.[3] || 90, first = wlFirstTime(e.k) && !e.doneCount;
    const tools = [exFor(e.k) ? `<button type="button" class="ghost" data-wlcam="${e.k}">Form check</button>` : '', inPlan(e.k) ? `<button type="button" class="ghost" data-wlswap="${e.k}">Swap</button>` : ''].join('');
    const note = `${first ? 'First time: start light. Tap how the first set felt and the app sets your working weight. ' : ''}${S.prefs?.restTimer === false ? `Rest ${rest} s between sets. ` : ''}`;
    const vid = videoHtml(e.k, it.name, esc); // demo video with its credit (js/exvideos.js)
    // Pictures (RepDB, credit in Settings): start and end pose, loaded only when the fold opens.
    const pics = it.img?.length ? `<div class="ex-pics">${it.img.map((src, i) => `<img src="${esc(src)}" alt="${esc(it.name)}: ${it.img.length > 1 ? (i ? 'end position' : 'start position') : 'position'}" loading="lazy" decoding="async" width="128" height="128">`).join('')}</div>` : '';
    const how = it.guide || vid || pics ? `<details class="fold"><summary class="${vid ? 'small wl-hasvid' : 'muted small'}">${vid ? 'Watch the video · how to do it' : 'How to do it'}</summary>${vid || pics}${it.guide ? `<p class="small" style="margin:6px 0 0">${esc(it.guide)}</p>` : ''}</details>` : '';
    if (CARDIO.isCardio(e.k, it)) return cardioBlock(e, it, how);
    if (!e.loggable) return `<div class="wl-ex${e.complete ? ' complete' : ''}" data-wlcoachcard="${e.k}"><div class="wl-exhead"><b>${esc(it.name)}</b><span class="muted small">${e.doneCount}/${e.planned} done</span></div>
      <p class="muted small" style="margin:0">${esc(String(item(e.k)?.[1] || e.planned))} × ${esc(String(item(e.k)?.[2] || ''))}. QK coaches this one with a timer.</p>${how}
      <div class="wl-tools"><button type="button" class="cta" data-wlcoach="${e.k}">${e.complete ? 'Do it again' : 'Start with QK'}</button></div></div>`;
    return `<div class="wl-ex${e.complete ? ' complete' : ''}" data-wlex="${e.k}">
      <div class="wl-exhead"><button type="button" class="wl-name" data-wlhist="${e.k}" aria-label="${esc(it.name)}: history"><b>${esc(it.name)}</b><span class="chev" aria-hidden="true">›</span></button><div class="wl-tools">${tools}</div></div>
      ${note ? `<p class="muted small" style="margin:0">${esc(note.trim())}</p>` : ''}${exNote(e.k)}${jointLine(e)}${stallLine(e)}${warmLine(e, first)}${how}${anatBtn(e.k, it)}
      <div class="wl-grid head"><span>Set</span><span>Previous</span><span>${e.plan.cls ? u : ''}</span><span>Reps</span><span>✓</span></div>
      ${e.rows.map(r => `<div class="wl-grid wl-row${r.done ? ' done' : ''}${r.type ? ' ty-' + r.type : ''}" data-wlk="${e.k}" data-wln="${r.n}" ${r.done ? `data-wlat="${r.at}"` : ''} ${r.n === e.lastN && !r.type ? `data-wllast="${e.rule.mode}"` : ''}>
        <span class="n wl-type${r.type ? ' t-' + r.type : ''}" aria-hidden="true">${r.type || r.wn || r.n}</span><span class="prev">${r.prev ? (r.prev.kg != null ? `${show(r.prev.kg)} ${u} × ${r.prev.reps}` : `${r.prev.reps} reps`) : '–'}</span>
        ${e.plan.cls ? `<input type="number" inputmode="decimal" step="0.5" min="0" data-wlf="kg" value="${show(r.kg)}" aria-label="Weight, set ${r.n}">` : '<span></span>'}
        <input type="number" inputmode="numeric" min="1" data-wlf="reps" value="${r.reps ?? ''}" aria-label="Reps, set ${r.n}">
        <button type="button" class="wl-tick" data-wltick aria-label="${r.done ? `Undo set ${r.n}` : `Log set ${r.n}`}">✓</button>
        <div class="wl-meta"><label class="wl-typesel"><span>Set type</span><select data-wltypesel aria-label="Set ${r.n} type">${WL.SET_TYPES.map(ty => `<option value="${ty}" ${ty === (r.type || '') ? 'selected' : ''} ${ty === 'F' && !e.rule.failureOk && r.type !== 'F' ? 'disabled' : ''}>${WL.SET_TYPE_LABEL[ty]}${ty === 'F' && !e.rule.failureOk ? ' (not today)' : ''}</option>`).join('')}</select></label>${r.n === e.lastN && !r.type ? `<span class="wl-lastchip">Last set · ${e.rule.left} left</span>` : ''}${r.done ? '' : `<button type="button" class="linkbtn wl-del" data-wldel aria-label="Remove set ${r.n}">Remove</button>`}</div>
        ${r.done ? pbLine(e.k, r.at) : ''}
        ${r.done && wl.feel === r.at ? `<div class="wl-feel"><span>How did it feel? <span class="opt">optional</span></span>${[[4, 'Easy'], [2.5, 'Good'], [1, 'Hard'], [0, 'Max']].map(([v, l]) => `<button type="button" data-wlfeel="${v}" class="${r.rir === v ? 'on' : ''}">${l}</button>`).join('')}</div>` : ''}
      </div>`).join('')}
      ${e.lastN && !e.complete ? `<p class="wl-lastnote small">${esc(e.rule.text)}${e.rule.failureOk ? '' : ` To-failure sets are off (${esc(e.rule.why)}).`}</p>` : ''}
      <div class="wl-foot"><button type="button" class="linkbtn wl-add" data-wladd="${e.k}">+ Add set</button>${S.exNotes?.[e.k] || wl.noteEdit === e.k ? '' : `<button type="button" class="linkbtn wl-add" data-wlnote="${e.k}">+ Note</button>`}</div>
    </div>`;
  }).join('');
  // The next set to do gets a clear outline (QK, 2026-12-12; ux-benchmark training A5 #5), and comes into view after
  // a tick. Never while a number is being typed, so it cannot fight the keyboard.
  const nextRow = document.querySelector('#wlList .wl-row:not(.done)');
  if (nextRow) { nextRow.classList.add('wl-next'); nextRow.setAttribute('aria-current', 'step');
    if (wl.justTicked && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '')) nextRow.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
  wl.justTicked = false;
  $('#wlRestToggle').textContent = `Rest timer: ${S.prefs?.restTimer === false ? 'off' : 'on'}`;
  if ($('#wlWarmToggle')) $('#wlWarmToggle').textContent = `Warm-up set first: ${S.prefs?.warmFirst === false ? 'off' : 'on'}`;
  $('#wlHelp').hidden = (S.workouts || []).length >= 2; // after two workouts the ✓ explains itself
  $('#wlFinish').textContent = wl.review ? 'Save changes' : p.done >= p.total && p.total ? 'Finish workout ✓' : 'Finish workout';
  try { SUI.decorate(); } catch (e) { console.warn('strength extras', e); } // plates, tap Previous, new-best note (js/strength-ui.js)
}
/** The next set to do after k, read from the rendered list (weight is already in the user's unit), for the lock screen. */
function wlNextSet(k) {
  const rows = [...document.querySelectorAll('#wlList .wl-row:not(.done)')], row = rows.find(r => r.dataset.wlk === k) || rows[0]; if (!row) return null;
  const kg = parseFloat(row.querySelector('[data-wlf="kg"]')?.value), reps = parseInt(row.querySelector('[data-wlf="reps"]')?.value, 10);
  return { sameExercise: row.dataset.wlk === k, n: row.dataset.wln, name: LIB[row.dataset.wlk]?.name || '', kg: kg > 0 ? kg : 0, reps: reps > 0 ? reps : 0 };
}
// 22 Dec 2026 (five-star: strength): the rest is one end time read from the clock (js/resttimer.js), so a locked phone or
// a slowed tab can no longer leave the on-screen timer behind the real rest. −15 s joins +15 s; a rest the lifter
// changes is remembered for that exercise (opts.plan = the programme's rest; warm-up rests are not remembered); two
// beeps and a vibration mark the end as well as the voice. A rest that ended while the phone was locked just shows Ready.
let wlRestT = null, wlRestHide = null;
function wlRest(secs, k, opts = {}) {
  clearInterval(wlTimer); clearTimeout(wlRestHide); wlRestT = null; if (S.prefs?.restTimer === false) return;
  const box = $('#wlRest'); box.hidden = false; box.classList.remove('over'); wlRestT = RT.startRest(secs); if (!wlRestT) { box.hidden = true; return; }
  let prev = secs;
  const draw = () => { $('#wlRestT').textContent = RT.fmtRest(RT.leftOf(wlRestT)); };
  draw();
  restAlert(secs); RT.readyBeep();
  RA.startRest(secs, { exercise: LIB[k]?.name || 'Rest', next: RA.nextSetText(wlNextSet(k), unit()) }); // lock screen and Dynamic Island (iPhone)
  $('#wlRestSkip').onclick = () => { clearInterval(wlTimer); clearTimeout(wlRestHide); wlRestT = null; box.hidden = true; restAlert(0); RA.endRest(); };
  const move = d => { if (!wlRestT || RT.isOver(wlRestT)) return; wlRestT = RT.addRest(wlRestT, d); const left = RT.leftOf(wlRestT); prev = left || prev; draw(); restAlert(left); RA.updateRest(left);
    if (opts.plan && LIB[k]) { const r = RT.rememberRest((S.prefs ||= {}), k, wlRestT.total, opts.plan); persist(); toast(r.kept ? `${LIB[k].name}: ${RT.words(r.kept)} rest from now on.` : `${LIB[k].name}: back to the planned ${RT.words(opts.plan)} rest.`); } };
  $('#wlRestAdd').onclick = () => move(RT.LIMITS.step);
  if ($('#wlRestLess')) $('#wlRestLess').onclick = () => move(-RT.LIMITS.step);
  wlTimer = setInterval(() => {
    if (!wlRestT) return clearInterval(wlTimer);
    const left = RT.leftOf(wlRestT), late = RT.isLate(wlRestT); draw();
    for (const ev of RT.crossed(prev, left)) {
      if (ev === 'ten' && !late) say('Ten seconds. Get set up.', { id: 'rest10', event: 'rest10_' + Date.now(), priority: 'low' });
      if (ev === 'over') { clearInterval(wlTimer); RA.endRest(); box.classList.add('over');
        if (!late) { RT.beep(); RT.buzz(); say('Rest over. Go when you\'re ready.', { id: 'rest0', event: 'rest0_' + Date.now(), priority: 'high' }); }
        wlRestHide = setTimeout(() => { box.hidden = true; box.classList.remove('over'); }, 8000); }
    }
    prev = left;
  }, 250);
}
// The voice says "Rest over" while the app is open; with the phone locked or another app in front, a local
// notification does. secs 0 cancels it. Web and Android without the plugin: nothing happens.
const REST_ID = 7001;
let restPerm = null; // the phone's notification permission, read once at start (native app only)
try { const LN0 = globalThis.Capacitor?.isNativePlatform?.() && globalThis.Capacitor.Plugins?.LocalNotifications; LN0?.checkPermissions?.().then(p => { restPerm = p.display; }).catch(() => {}); } catch {}
/** Offer "Alert me when rest is over?" on the finished-workout screen: once, native app, not yet answered by iOS. */
const restAskDue = () => !S.prefs?.restAsked && ['prompt', 'prompt-with-rationale'].includes(restPerm);
async function answerRestAsk(yes) {
  (S.prefs ||= {}).restAsked = true; persist();
  if (!yes) return;
  const LN = globalThis.Capacitor?.isNativePlatform?.() && globalThis.Capacitor.Plugins?.LocalNotifications; if (!LN) return;
  try { const p = await LN.requestPermissions(); restPerm = p.display; toast(p.display === 'granted' ? 'Done. Your phone will tell you when rest is over.' : 'Notifications are off for Shred. You can turn them on in Settings.'); } catch {}
}
async function restAlert(secs) {
  const LN = globalThis.Capacitor?.isNativePlatform?.() && globalThis.Capacitor.Plugins?.LocalNotifications; if (!LN) return;
  try {
    await LN.cancel({ notifications: [{ id: REST_ID }] });
    if (!(secs > 0)) return;
    // Never asks here: iOS's "allow notifications?" used to pop up mid-set, when the first rest began (optimise pass
    // 2026-12-10). It is asked once at the end of the first workout instead (restAskDue, js/done-ui.js).
    const perm = await LN.checkPermissions(); restPerm = perm.display;
    if (perm.display !== 'granted') return;
    await LN.schedule({ notifications: [{ id: REST_ID, title: 'Rest over', body: 'Next set when you\'re ready.', schedule: { at: new Date(Date.now() + secs * 1000) } }] });
  } catch (e) { console.warn('rest alert', e); }
}
/** Calories for the workout just finished: the estimate now, then the watch or heart-rate number when Apple Health
 *  answers (js/burn.js). Kept in S.burns for Progress and QK. */
function workoutBurn() {
  const to = Date.now(), today = S.sessions.filter(x => !x.demo && new Date(x.at).toDateString() === todayKey());
  const from = Math.min(S.wl?.day === todayKey() ? S.wl.start : to, ...today.map(x => x.at - 3 * 60e3));
  const who = { kg: S.profile.weightKg, age: S.profile.age, sex: S.profile.sex, sets: today, cardio: today.filter(x => x.machine) };
  const save = r => { if (!r) return; (S.burns ||= []).push({ at: to, kcal: r.kcal, how: r.how }); S.burns = S.burns.filter((x, i, a) => !(i < a.length - 1 && new Date(x.at).toDateString() === new Date(to).toDateString())).slice(-120); persist(); };
  const now = BURN.sessionBurn({ from, to, ...who }); save(now);
  // Then save the workout to Apple Health as Strength Training (Activity rings). Active calories go in only when
  // no watch recorded the session, so they are never counted twice: estimate minus the resting 1 kcal/kg/hour.
  const toHealth = r => { if (!S.health?.asked?.saveWorkout) return; const best = r || now;
    const active = best && best.how !== 'watch' && S.profile.weightKg ? Math.max(0, Math.round(best.kcal - S.profile.weightKg * (to - from) / 3600e3)) : 0;
    saveWorkoutToHealth({ start: from, end: to, kcal: best?.kcal || 0, activeKcal: active }).then(ok => { if (ok) { (S.healthSaved ||= []).push(to); S.healthSaved = S.healthSaved.slice(-60); persist(); } }); };
  return { now, later: () => readWorkout(from, to).then(samples => { const r = BURN.sessionBurn({ samples, from, to, ...who }); if (r && r.how !== 'estimate') { updateBurn(r); save(r); } toHealth(r && r.how !== 'estimate' ? r : null); }).catch(() => toHealth(null)) };
}
/** The cardio finisher in the set list: pick a machine and the minutes, tap Done, see about how many calories. */
function cardioBlock(e, it, how) {
  const c = ((wl.cardio ||= {})[e.k] ||= { m: S.prefs?.cardioMachine || 'treadmill', min: CARDIO.plannedMinutes(it) });
  const kg = S.profile.weightKg, done = S.sessions.filter(x => x.ex === e.k && !x.demo && new Date(x.at).toDateString() === todayKey()).pop();
  if (done) return `<div class="wl-ex complete cardio" data-wlcardio="${e.k}"><div class="wl-exhead"><b>Cardio</b><span class="muted small">Done ✓</span></div>
    <p style="margin:0"><b>${esc(CARDIO.byId(done.machine).name)} · ${done.mins} min</b>${done.kcal ? ` · about ${done.kcal} kcal` : ''}</p>
    <button type="button" class="linkbtn" data-cdundo="${done.at}">Undo</button></div>`;
  const est = CARDIO.kcal(c.m, c.min, kg);
  return `<div class="wl-ex cardio" data-wlcardio="${e.k}"><div class="wl-exhead"><b>Cardio · ${c.min} min</b><span class="muted small">0/1 done</span></div>
    <p class="muted small" style="margin:0">Easy pace: you can talk, but not sing.</p>
    <div class="cd-chips" role="group" aria-label="Machine">${CARDIO.MACHINES.map(m => `<button type="button" data-cdm="${m.id}" class="${m.id === c.m ? 'on' : ''}" aria-pressed="${m.id === c.m}">${esc(m.name)}</button>`).join('')}</div>
    <div class="seg" role="group" aria-label="Minutes">${CARDIO.MINUTES.map(n => `<button type="button" data-cdmin="${n}" class="${n === c.min ? 'on' : ''}">${n} min</button>`).join('')}</div>
    <p class="muted small" style="margin:0">${esc(CARDIO.byId(c.m).how)}. ${est ? `About <b>${est} kcal</b> for ${Math.round(kg)} kg.${CARDIO.byId(c.m).estimate ? ` <span id="cdEstNote">${esc(CARDIO.byId(c.m).note)}</span>` : ''}` : 'Add your weight in Me to see the calories.'}</p>
    ${how}
    <button type="button" class="cta" data-cddone>Done</button></div>`;
}
function wlRowVals(row) {
  const kgIn = row.querySelector('[data-wlf="kg"]'), rIn = row.querySelector('[data-wlf="reps"]');
  const kg = kgIn ? parseFloat(kgIn.value) : NaN, reps = parseInt(rIn.value, 10);
  return { kg: kgIn && kg >= 0 ? prog.fromUnit(kg, unit()) : undefined, reps: reps > 0 ? reps : null };
}
$('#wlList').addEventListener('click', e => {
  const t = e.target, cdBox = t.closest('[data-wlcardio]');
  if (cdBox) {
    const k = cdBox.dataset.wlcardio, c = ((wl.cardio ||= {})[k] ||= { m: 'treadmill', min: CARDIO.plannedMinutes(LIB[k]) });
    const m = t.closest('[data-cdm]'); if (m) { c.m = m.dataset.cdm; (S.prefs ||= {}).cardioMachine = c.m; persist(); return renderWorkLog(); }
    const mn = t.closest('[data-cdmin]'); if (mn) { c.min = +mn.dataset.cdmin; return renderWorkLog(); }
    if (t.closest('[data-cddone]')) {
      const kcal = CARDIO.kcal(c.m, c.min, S.profile.weightKg);
      S.sessions.push({ ...activeStamp(), at: Date.now(), ex: k, name: LIB[k].name, reps: 1, mins: c.min, machine: c.m, kcal, manual: true });
      logProgramDay(k); persist(); setTimeout(() => syncNow?.(), 2000);
      say(kcal ? `${c.min} minutes done. About ${kcal} calories.` : `${c.min} minutes of cardio done.`, { priority: 'high' });
      return renderWorkLog();
    }
    const un = t.closest('[data-cdundo]'); if (un) { S.sessions = S.sessions.filter(x => !(x.ex === k && x.at === +un.dataset.cdundo)); persist(); return renderWorkLog(); }
    if (!t.closest('summary')) return;
  }
  const tick = t.closest('[data-wltick]');
  if (tick) {
    const row = tick.closest('.wl-row'), k = row.dataset.wlk, at = +row.dataset.wlat || 0;
    // 18 Dec 2026 (UX audit, log a set): a rapid double tap on ✓ used to log the set and undo it at once (the second
    // tap landed on the same button, now "Undo set"). A second tap on the same row within 600 ms is the same tap; a
    // deliberate tap after that still undoes.
    const tapKey = `${k}:${row.dataset.wln}`;
    if (wlTapGuard.key === tapKey && Date.now() - wlTapGuard.t < 600) return;
    wlTapGuard = { key: tapKey, t: Date.now() };
    if (at) { // undo
      S.sessions = S.sessions.filter(s => !(s.ex === k && s.at === at)); persist(); setTimeout(() => syncNow?.(), 2000);
      if (wl.feel === at) wl.feel = null; restAlert(0); RA.endRest(); renderWorkLog(); return toast(`Set ${row.dataset.wln} undone.`);
    }
    const v = wlRowVals(row), plan = wlPlan(k);
    if (!v.reps) return toast('Enter the reps first.');
    // No typo question: what they lift is what they lift (QK, 2026-12-04).
    const ty = wl.types?.[k]?.[row.dataset.wln] || '';
    // last: this was the exercise's last working set and what it was asked to be ('near' = 0-1 reps left, 'reserve' =
    // 2 left). A flag for the record only: js/progression.js reads rir and type, as before.
    const s = { ...activeStamp(), at: Date.now(), ex: k, name: LIB[k].name, reps: v.reps, kg: plan.cls ? v.kg : undefined, rir: ty === 'F' ? 0 : 2.5, manual: true, target: plan.reps, planSets: plannedSets(k), ...(ty ? { type: ty } : {}), ...(row.dataset.wllast && !ty ? { last: row.dataset.wllast } : {}) };
    S.sessions.push(lastSet = s); logProgramDay(k); persist(); wl.justTicked = true; setTimeout(() => syncNow?.(), 2000);
    if (ty !== 'W') delete wl.edit[k]?.[row.dataset.wln]; // a warm-up row keeps its own weight if the set is undone
    // Ask how it felt only where it matters: a lift's first set ever (sets the working weight) and the last
    // planned set (how close to the limit). Middle sets keep the default. (QK, 2026-12-04: fewer taps.)
    const firstEver = S.sessions.filter(x => x.ex === k && !x.demo && x.type !== 'W').length === 1;
    // Set 1 far from the plan (40 kg where QK planned 20): ask how it felt now, and the rest of today follows it.
    const farOff = s.type !== 'W' && WL.farOff(plan.kg, s.kg) && workToday(k) === 1;
    if (farOff) (wl.reset ||= {})[k] = s.at;
    wl.feel = s.type !== 'W' && (firstEver || farOff || workToday(k) >= plan.sets) ? s.at : null;
    const planRest = (dayItems() || []).find(x => x[0] === k)?.[3] || 90, rest = s.type === 'W' ? 60 : RT.restFor(k, planRest, S.prefs); // a minute after a warm-up; the lifter's own rest if they set one (js/resttimer.js)
    const pb = BESTS.newBests(S.sessions, s)[0];
    if (pb) { const what = s.kg > 0 ? `${prog.fmtW(s.kg, unit())} × ${s.reps}` : `${s.reps} reps`; toast(`🏆 New best: ${what}. ${pb.label}.`); say(`New personal best! ${pb.label}.`, { priority: 'high' }); }
    else say(`Set ${row.dataset.wln} logged.`, { priority: 'high' });
    renderWorkLog();
    // 22 Dec 2026: inside a superset the partner comes straight after, and the rest is taken when the round is done
    // (js/supersets.js nextUp, the rule the one-exercise-at-a-time flow already follows).
    const nx = s.type !== 'W' ? SS.afterSet((dayItems() || []).filter(x => wl.ids.includes(x[0])), Object.fromEntries(wl.ids.map(id => [id, workToday(id)])), Object.fromEntries(wl.ids.map(id => [id, plannedSets(id)])), k) : null;
    if (nx && !nx.rest && nx.id !== k && LIB[nx.id]) { clearInterval(wlTimer); clearTimeout(wlRestHide); wlRestT = null; $('#wlRest').hidden = true; restAlert(0); RA.endRest(); toast(`Superset: straight on to ${LIB[nx.id].name}. Rest after it.`); wlFocus(nx.id); return; }
    wlRest(rest, k, s.type === 'W' ? {} : { plan: planRest }); return;
  }
  const feel = t.closest('[data-wlfeel]');
  if (feel) {
    const row = feel.closest('.wl-row'), k = row.dataset.wlk, at = +row.dataset.wlat, s = S.sessions.find(x => x.ex === k && x.at === at); if (!s) return;
    const rir = +feel.dataset.wlfeel; s.rir = rir;
    const plan = wlPlan(k);
    const eligible = !wl.review && plan.cls && (S.sessions.filter(x => x.ex === k && !x.demo && x.type !== 'W').length === 1 ||
      wl.reset?.[k] === at) && s.kg > 0 && WL.forWorkout(S.sessions, wl).filter(x => x.ex === k && !x.demo && x.at >= WL.workoutSince(wl) && x.type !== 'W').length < plan.sets;
    wl.feel = null; persist();
    if (eligible) {
      const active = wl;
      askNextLoad(s, s.target ?? plan.reps, () => { if (wl === active) renderWorkLog(); });
    }
    return renderWorkLog();
  }
  // Remove a set that has not been done (14 Dec 2026, QK: "there is add a set but no way to delete one"). The rows
  // above it move down; Undo in the toast puts it back exactly as it was.
  const del = t.closest('[data-wldel]');
  if (del) {
    const row = del.closest('.wl-row'), k = row.dataset.wlk, n = +row.dataset.wln, total = document.querySelectorAll(`#wlList .wl-row[data-wlk="${k}"]`).length;
    if (total <= 1) return toast('An exercise keeps at least one set. Use Swap to change the exercise.');
    const before = { types: { ...(wl.types?.[k] || {}) }, edit: { ...(wl.edit[k] || {}) }, extra: wl.extra[k] || 0, auto: wl.auto?.[k] };
    (wl.types ||= {})[k] = WL.removeRow(wl.types[k], n); wl.edit[k] = WL.removeRow(wl.edit[k], n); wl.extra[k] = before.extra - 1;
    if (n === 1 && wl.auto?.[k] === 1) wl.auto[k] = 0;
    persist(); renderWorkLog();
    return toastAct(`Set ${n} removed.`, 'Undo', () => { wl.types[k] = before.types; wl.edit[k] = before.edit; wl.extra[k] = before.extra; if (before.auto != null) (wl.auto ||= {})[k] = before.auto; persist(); renderWorkLog(); });
  }
  const stl = t.closest('[data-wlstall]');
  if (stl) {
    const k = stl.dataset.k, P = (S.prog ||= {}), st = MF.stalled(S.sessions, k); (P.stallSeen ||= {})[k] = st?.last || Date.now();
    if (stl.dataset.wlstall === 'reset') { const kg = +stl.dataset.kg; (P.override ||= {})[k] = { kg, at: Date.now() + 1 }; (P.resets ||= []).push({ ex: k, at: Date.now() }); persist(); renderWorkLog(); return toast(`${LIB[k].name}: ${prog.fmtW(kg, unit())} today, then the app builds back up.`); }
    persist();
    if (stl.dataset.wlstall === 'swap') { exKey = k; return $('#swapBtn').onclick(); }
    return renderWorkLog();
  }
  const jt = t.closest('[data-wljoint]');
  if (jt) {
    if (jt.dataset.wljoint === 'rehab') return tab('rehab');
    const k = jt.dataset.k;
    if (jt.dataset.wljoint === 'keep') { (S.jointKeep ||= {})[k] = Date.now(); persist(); renderWorkLog(); return toast(`Keeping ${LIB[k].name}. Go by feel and stop if it hurts.`); }
    const to = jt.dataset.to, day = todayKey(); if (!LIB[to]) return;
    if (S.todaySwap?.day !== day) S.todaySwap = { day, map: {} };
    const orig = Object.keys(S.todaySwap.map).find(o => S.todaySwap.map[o] === k) || k;
    S.todaySwap.map[orig] = to; TLEARN.noteSwap(S, orig, to, day); (S.jointKeep ||= {})[k] = Date.now();
    wl.ids = wl.ids.map(x => (x === k ? to : x)); if (flow) flow.items = flow.items.map(x => (x === k ? to : x));
    persist(); renderWorkLog(); return toast(`${LIB[to].name} today. ${LIB[k].name} is back next time.`);
  }
  const wu = t.closest('[data-wlwarm]');
  if (wu) { // put the suggested warm-ups in front of the working sets, as W rows
    wlDropAutoWarm(wu.dataset.wlwarm); // the ramp of warm-ups replaces the single automatic one
    const k = wu.dataset.wlwarm, list = JSON.parse(wu.dataset.sets), m = list.length, shift = o => Object.fromEntries(Object.entries(o || {}).map(([n, v]) => [+n + m, v]));
    wl.types ||= {}; wl.types[k] = shift(wl.types[k]); wl.edit[k] = shift(wl.edit[k]);
    list.forEach((x, i) => { wl.types[k][i + 1] = 'W'; wl.edit[k][i + 1] = { kg: x.kg, reps: x.reps }; });
    wl.extra[k] = (wl.extra[k] || 0) + m; (wl.warm ||= {})[k] = m; persist(); return renderWorkLog();
  }
  const wuNo = t.closest('[data-wlwarmno]'); if (wuNo) { (wl.warm ||= {})[wuNo.dataset.wlwarmno] = -1; return renderWorkLog(); }
  const nt = t.closest('[data-wlnote]'); if (nt) { wl.noteEdit = nt.dataset.wlnote; renderWorkLog(); const i = $(`[data-wlnotein="${nt.dataset.wlnote}"]`); i?.focus(); return; }
  const add = t.closest('[data-wladd]'); if (add) { wl.extra[add.dataset.wladd] = (wl.extra[add.dataset.wladd] || 0) + 1; return renderWorkLog(); }
  const cam = t.closest('[data-wlcam]'); if (cam) { exKey = cam.dataset.wlcam; camFromWork = true; loadFromRow(exKey); return startLive({ mode: 'form', source: DEMO && window.__qkFormFeed ? 'demo' : 'camera' }); } // __qkFormFeed: scripted frames (browser tests, ?demo only)
  const wuB = t.closest('[data-wlwu]');
  if (wuB) {
    if (wuB.dataset.wlwu === 'skip') { wl.warmSkip = true; persist(); return renderWorkLog(); }
    delete wl.warmSkip; persist(); return startClass(routines.warmupFor(wl.ids, LIB), { then: () => { tab('workout'); renderWorkLog(); } });
  }
  const coach = t.closest('[data-wlcoach]'); if (coach) { camFromWork = true; return openSetup(coach.dataset.wlcoach); }
  const sw = t.closest('[data-wlswap]'); if (sw) { exKey = sw.dataset.wlswap; return $('#busyBtn').onclick(); }
  const anb = t.closest('[data-anat]'); if (anb) { const x = LIB[anb.dataset.anat]; return openAnat({ feature: 'gym', muscles: x?.muscles || [], exercise: x?.name }); }
  const hist = t.closest('[data-wlhist]'); if (hist) return showExHistory(hist.dataset.wlhist);
});
/** One exercise's past sessions (newest first) and best set; the charts live in Progress. */
function showExHistory(k) {
  const u = unit(), days = new Map();
  for (const s of S.sessions) if (s.ex === k && !s.demo && s.reps) { const d = new Date(s.at).toDateString(); if (!days.has(d)) days.set(d, []); days.get(d).push(s); }
  const list = [...days.entries()].sort((a, b) => b[1][0].at - a[1][0].at).slice(0, 8);
  const all = [...days.values()].flat(), best = all.filter(s => s.kg > 0).sort((a, b) => b.kg - a.kg || b.reps - a.reps)[0];
  const set = s => s.kg > 0 ? `${prog.fmtW(s.kg, u)} × ${s.reps}` : `${s.reps} reps`;
  openSheet(`<div><span class="eyebrow">History</span><h2 class="display h2" id="rsheetTitle" style="margin-top:6px;font-size:1.3rem">${esc(LIB[k]?.name || k)}</h2></div>
    ${best ? `<p style="margin:0">Best set: <b>${esc(set(best))}</b> <span class="muted small">${new Date(best.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</span></p>` : ''}
    ${(() => { const r = BESTS.bestsFor(S.sessions, k), e1 = r.bestE1 && BESTS.e1rm(r.bestE1.kg, r.bestE1.reps); return e1 ? `<p class="muted small" style="margin:0">🏆 Estimated 1-rep max: <b>${esc(prog.fmtW(Math.round(e1 * 2) / 2, u))}</b>, from ${esc(set(r.bestE1))}</p>` : ''; })()}
    ${S.exNotes?.[k] ? `<p class="small" style="margin:0">📝 ${esc(S.exNotes[k])}</p>` : ''}
    ${SUI.historyHtml(k)}
    ${list.length ? `<div class="stack" style="gap:8px">${list.map(([d, ss]) => `<div class="lr-row"><span class="lr-tag">${new Date(ss[0].at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</span><span class="small">${ss.map(s => esc(set(s))).join(' · ')}</span></div>`).join('')}</div>` : '<p class="muted small" style="margin:0">No sets logged yet. Your first one shows here.</p>'}
    <button type="button" class="ghost" id="histProgress">All your charts in Progress</button>`);
  $('#histProgress').onclick = () => { closeSheet(); tab('progress'); };
}
// Exercise notes that stay (seat height, grip...): saved when the field is left or Enter is pressed.
function saveNote(inp) {
  if (!inp?.isConnected || wl?.noteEdit !== inp.dataset.wlnotein) return;
  const k = inp.dataset.wlnotein, v = inp.value.trim().slice(0, 140); S.exNotes ||= {};
  if (v) S.exNotes[k] = v; else delete S.exNotes[k];
  wl.noteEdit = null; persist(); renderWorkLog();
}
$('#wlList').addEventListener('focusout', e => { const i = e.target.closest?.('[data-wlnotein]'); if (i) saveNote(i); });
$('#wlList').addEventListener('keydown', e => { const i = e.target.closest?.('[data-wlnotein]'); if (i && e.key === 'Enter') { e.preventDefault(); saveNote(i); } });
$('#wlList').addEventListener('change', e => {
  // Set type, chosen from a labelled list (14 Dec 2026, QK: a tap on the set number changed the type by accident).
  const sel = e.target.closest('[data-wltypesel]');
  if (sel) {
    const row = sel.closest('.wl-row'), k = row.dataset.wlk, n = row.dataset.wln, at = +row.dataset.wlat || 0, nx = sel.value;
    if (nx === 'F' && !WL.lastSetRule(LIB[k], wlWho()).failureOk) { toast('To-failure sets are off for this exercise today.'); return renderWorkLog(); }
    if (at) { const x = S.sessions.find(y => y.ex === k && y.at === at); if (x) { if (nx) x.type = nx; else delete x.type; if (nx === 'F') x.rir = 0; persist(); } }
    else { ((wl.types ||= {})[k] ||= {})[n] = nx; persist(); }
    toast(WL.SET_TYPE_NAME[nx]); return renderWorkLog();
  }
  const inp = e.target.closest('[data-wlf]'); if (!inp) return;
  const row = inp.closest('.wl-row'), k = row.dataset.wlk, n = row.dataset.wln, at = +row.dataset.wlat || 0, v = wlRowVals(row);
  if (at) { const s = S.sessions.find(x => x.ex === k && x.at === at); if (s) { if (v.reps) s.reps = v.reps; if (v.kg !== undefined) s.kg = v.kg; s.editedAt = Date.now(); persist(); renderWorkLog(); setTimeout(() => syncNow?.(), 2000); } return; }
  ((wl.edit[k] ||= {})[n] = { ...(v.kg !== undefined ? { kg: v.kg } : {}), ...(v.reps ? { reps: v.reps } : {}) });
});
SUI.initStrength({ S: () => S, persist: () => persist(), unit: () => unit(), lib: LIB, toUnit: prog.toUnit, fromUnit: prog.fromUnit, fmtW: prog.fmtW, openSheet: h => openSheet(h), closeSheet: () => closeSheet(), toast: m => toast(m),
  labels: () => { const d = dayItems() || [], l = SS.labels(d); return Object.fromEntries(d.map((x, i) => [x[0], l[i]])); } });
$('#wlBack').onclick = () => { tab('train'); renderToday(); };
if ($('#wlWarmToggle')) $('#wlWarmToggle').onclick = () => {
  const P = (S.prefs ||= {}); P.warmFirst = P.warmFirst === false;
  if (wl && P.warmFirst === false) for (const k of wl.ids) wlDropAutoWarm(k);
  if (wl && P.warmFirst !== false) for (const k of wl.ids) if (wl.auto?.[k] === 0 && !S.sessions.some(x => x.ex === k && x.at >= WL.workoutSince(wl))) delete wl.auto[k];
  persist(); renderWorkLog(); toast(P.warmFirst === false ? 'Warm-up set first: off.' : 'Warm-up set first: on. A lighter set is added before the working sets.');
};
$('#wlRestToggle').onclick = () => { const P = (S.prefs ||= {}); P.restTimer = P.restTimer === false; persist(); if (P.restTimer === false) { clearInterval(wlTimer); $('#wlRest').hidden = true; restAlert(0); RA.endRest(); } renderWorkLog(); };
$('#wlFinish').onclick = () => {
  if (wl?.review) { clearInterval(wlTimer); clearInterval(wlClock); $('#wlRest').hidden = true; restAlert(0); RA.endRest(); delete wl.review; persist(); tab('train'); renderToday(); return toast('Changes saved.'); }
  const done = wl?.ids.some(k => WL.todaySets(WL.forWorkout(S.sessions, wl), k, Date.now(), WL.workoutSince(wl)).length > 0);
  if (!done) return toast('Log at least one set first, or go back to Today.');
  clearInterval(wlTimer); clearInterval(wlClock); $('#wlRest').hidden = true; restAlert(0); RA.endRest();
  // How the session ended (17 Dec 2026, owner's brief §2): every exercise at its prescribed sets is 'completed'
  // (a one-set prescription done is complete); finishing with work left is a deliberate 'stopped'. Read by Home's wins,
  // the monthly story and the coach through js/evidence.js, so nothing there guesses completion from one set.
  // 22 Dec 2026 (QK's rule: "Finish tapped → done"): Finish with at least one working set is 'completed', also with
  // planned sets left (until today that was 'stopped', so the person who tapped Finish got less credit than the one who
  // answered "Yes, I finished" later). Warm-ups only: still 'stopped', never done.
  if (wl?.identity) { try {
    WEV.recordOutcome(S, wl.identity, Object.values(wlCounts(wl)).some(n => n > 0) ? 'completed' : 'stopped', Date.now(), { kind: 'strength' });
  } catch (e) { console.warn('session outcome', e); } }
  try { const cnt = wlCounts(wl), planned = wl.ids.reduce((n, k) => n + (plannedSets(k) || 0), 0), dn = Object.values(cnt).reduce((n, v) => n + v, 0); TLEARN.noteLength(S, { at: Date.now(), planned, done: Math.min(dn, planned), minutes: (Date.now() - (wl.start || Date.now())) / 60e3 }); } catch (e) { console.warn('session length', e); }
  if (wl) { wl.done = true; S.wl = wl; persist(); }
  // 19 Dec 2026 (follow-up Phase 7): a short, true confirmation (js/confirm.js). "Updated everywhere." follows only once
  // the server has the workout (syncNow). Any later notice on this screen replaces it.
  toast(saveLine(S, { online: navigator.onLine !== false }));
  if (cloud?.signedIn && S.cloud?.coach) { savesWaiting.add(Date.now()); renderSyncLine(); syncNow(); }
  if (flow) { flow.items = flow.items.filter(k => setsToday(k) > 0); nextInFlow(false, true); } else { tab('train'); renderToday(); }
};

document.addEventListener('click', e => { if (e.target.id === 'planAllBtn') { planAll = true; renderToday(); } });
// One notice at a time on Today: the most important shows, the rest wait their turn.
function oneNotice() {
  const ids = ['#memCard', '#rescueNews', '#lightNews', '#daysNews', '#planNews'];
  let shown = false;
  for (const id of ids) { const el = $(id); if (!el) continue; if (el.hidden) continue; if (shown) el.hidden = true; else shown = true; }
}

// "Was QK right?" after each camera set: one tap. Each answer is a label QK's accuracy is measured and tuned on.
let wasRight = null;
function showWasRight(info) {
  wasRight = { ...info, verdict: null, model: (() => { try { return localStorage.getItem('qk_precision') || null; } catch { return null; } })() };
  const box = $('#wasRight'); if (!box) return;
  box.hidden = false; box.querySelectorAll('button').forEach(b => b.classList.remove('on'));
  $('#wrCue').hidden = !info.cue; $('#wrThanks').hidden = true;
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-wr]'); if (!b || !wasRight) return;
  const v = b.dataset.wr;
  b.parentElement.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
  wasRight.verdict = v;
  if (v === 'count') { $('#repFix').scrollIntoView({ block: 'center', behavior: 'smooth' }); toast('Use − and + to set the real count.'); }
  if (!wasRight.demo) acc.saveLabel(S, acc.makeLabel(wasRight));
  $('#wrThanks').hidden = false; persist();
});
// What QK has learned + the lifelong record (Progress screen). Names for lifts, camera cues and brain games.
initLearn({ S, persist: () => persist(), lineChart, areaOf: careAreaOf, reminders: () => syncTrainReminders(true),
  targets: () => { try { const t = N.targets(S.profile); return t ? { kcal: t.kcal, protein: t.protein } : null; } catch { return null; } },
  names: () => ({ ...Object.fromEntries(Object.values(LIB).map(x => [x.id, x.name])), ...Object.fromEntries([...BRAIN_GAMES, ...BRAIN_LAB].map(g => ['brain:' + g.id, g.name])) }),
  faultLabels: () => Object.fromEntries(Object.values(EXERCISES).flatMap(allRules).map(r => [r.id, r.cue || r.id])) });
$('#worryDue')?.addEventListener('click', () => brainMod().then(m => m.openWorryTime()));
// Sign-up: "Where do you live?" (starts on a guess from the phone's time zone; the food plan uses it).
{ const sel = $('#obCountry'); if (sel) { let guess = S.profile.shopsIn; if (!guess) { try { guess = dietWhere.whereFromZone(Intl.DateTimeFormat().resolvedOptions().timeZone); } catch { guess = 'other'; } }
  sel.innerHTML = dietWhere.WHERE.map(w => `<option value="${w.id}" ${w.id === guess ? 'selected' : ''}>${esc(w.label)}</option>`).join(''); } }

/* ---------- Life: weight goal with a date, daily routine, eating out, evening check-in ---------- */
const fmtDay = d => new Date(d + 'T12:00').toLocaleDateString(undefined, { weekday: 'long' });
function goalInputs() { const t = N.targets(S.profile); return t && S.profile.weightKg ? { kg: +S.profile.weightKg, heightCm: +S.profile.heightCm, waistCm: S.profile.waistCm, waistAt: S.profile.waistAt, sex: S.profile.sex, tdee: t.tdee, floor: t.floor } : null; }
function setGoalPlan(a, choice = null) {
  const p = goalW.planFor(a, choice); if (!p) return null;
  S.profile.goalPlan = { ...p, setAt: Date.now(), by: Date.now() + p.days * 864e5 }; S.profile.dietGoal = 'lose'; S.pendingGoal = null; persist();
  try { renderFood(); renderToday(); } catch {}
  return p;
}
/** What Muhammad does with a message about the person's life. Returns { reply, go, label } or null (not one of these). */
function lifeReply(text) {
  const t = String(text || ''), low = t.toLowerCase(), logging = /^\s*((hey|hi|ok|okay|please|yaar|bhai|muhammad|plz|pls)[\s,]+){0,2}(add|log)\b|\b(i (ate|had)|maine|khaya|khayi|khaye|kha liya)\b/i.test(t);
  // A choice after an unrealistic goal: "the steady one" / "hard".
  if (S.pendingGoal && /\b(steady|slow|first|safe|sustainable|hard|fast|second|aggressive)\b/.test(low) && low.length < 60) {
    const a = goalW.assess(S.pendingGoal), choice = /hard|fast|second|aggressive/.test(low) ? 'aggressive' : 'sustainable', p = a && setGoalPlan(a, a.options.some(o => o.id === choice) ? choice : 'sustainable');
    if (p) return { reply: `Done. ${p.perWeekKg} kg a week, reaching ${p.targetKg} kg in about ${Math.round(p.days / 7)} weeks. Your food targets are updated${choice === 'aggressive' ? '. If training or mood drops, tell me and I\'ll ease it' : ''}.`, go: 'food', label: 'Food' };
  }
  // A date after "by when?"
  if (S.pendingGoal && !S.pendingGoal.days) { const w = goalText.parseWhen(t); if (w && w.days > 0) { S.pendingGoal.days = w.days; return answerGoal(S.pendingGoal); } }
  if (!logging) {
    const kgNow = +S.profile.weightKg || null, sportNow = S.athlete?.sport || null, combat = scenes.SPORTS.find(x => x.id === sportNow)?.combat;
    // A fight with a date and a weight class: the fight-camp plan (slow part + fight week), not a plain diet goal.
    const fg = goalText.parseGoal(t, { currentKg: kgNow });
    if (fg?.fight && fg.targetKg && fg.when?.days > 0 && kgNow) {
      const rec = /same[- ]day|on the day|morning of/.test(low) ? 2 : 24, fp = fightCamp.plan({ kg: kgNow, classKg: fg.targetKg, daysToWeighIn: fg.when.days, recoveryHours: rec, age: S.profile.age });
      if (fp) { S.fight = { classKg: fg.targetKg, weighIn: Date.now() + fg.when.days * 864e5, recoveryHours: rec, setAt: Date.now() }; persist();
        if (fp.ok && fp.camp) { const a2 = goalW.assess({ ...goalInputs(), targetKg: fp.camp.endKg, days: Math.max(7, fg.when.days - 7) }); if (a2?.canSet) setGoalPlan(a2); }
        return { reply: fp.minor ? fp.why : fp.ok ? `${fp.summary} I assumed a weigh-in ${rec === 24 ? 'the day before' : 'on the day'}; tell me if not. ${fp.warn[0] || ''} Open the plan for the day-by-day steps and what to avoid.`.replace(/\s+/g, ' ') : `${fp.why} ${fp.options.join(' Or: ')}`, go: 'train', label: 'Train' }; }
    }
    if (/\b(how much (water|should i drink)|electrolytes?|ors|salt tablets?|sports drinks?|namkeen pani|pani kitna)\b/.test(low)) {
      const mins = +(low.match(/(\d{2,3})\s*min/) || [])[1] || (/(two|2) hours?/.test(low) ? 120 : 60), hot = /\b(hot|heat|garmi|summer|outdoor)\b/.test(low), e2 = hydr.electrolytes({ mins, hot, sweatLph: hydr.SPORT_SWEAT[sportNow] ?? null, ill: /\b(vomit|diarrh|loose motion|stomach bug|ulti)\b/.test(low), flags: healthFlagMap(S) });
      const f2 = kgNow ? hydr.sessionFluid({ kg: kgNow, mins, hot }) : null;
      return { reply: `${waterPlan(S).text} ${f2 ? `Before training: ${f2.before.ml[0]}–${f2.before.ml[1]} ml in the 2–4 hours before. ` : ''}${e2.text}` };
    }
    const sit = sportNow || /\b(ramadan|ramzan|roza)\b/.test(low) ? scenes.situationIn(t) : null;
    if (sit && scenes.situationsFor(sportNow || 'football').some(x => x.id === sit)) {
      const ad = scenes.advise({ sport: sportNow || 'football', situation: sit, kg: kgNow, age: S.profile.age, female: S.profile.sex === 'female', hot: /\b(hot|heat|garmi)\b/.test(low), flags: healthFlagMap(S) });
      if (ad) return { reply: `${ad.title}. ${ad.rows.slice(0, 4).map(r2 => `${r2.area}: ${r2.text}`).join(' ')}${ad.warnings[0] ? ' ' + ad.warnings[0] : ''}`, go: 'train', label: 'Train' };
    }
    const g = combat && fg?.fight && !fg.when ? null : goalText.parseGoal(t, { currentKg: +S.profile.weightKg || null });
    if (g && (g.kg || g.targetKg)) {
      const inp = goalInputs(); if (!inp) return { reply: 'Add your height, weight and age in Nutrition > Your targets first, then tell me your goal again.', go: 'food', label: 'Food' };
      const targetKg = g.targetKg ?? Math.round((inp.kg + (g.kind === 'gain' ? g.kg : -g.kg)) * 10) / 10;
      S.pendingGoal = { ...inp, targetKg, days: g.when?.days > 0 ? g.when.days : 0, fight: g.fight }; persist();
      if (!S.pendingGoal.days) return { reply: `${targetKg} kg. By when? Give me a date or a number of weeks.` };
      return answerGoal(S.pendingGoal);
    }
    const ev = /\b(tonight|tomorrow|kal|weekend|saturday|sunday|friday|monday|tuesday|wednesday|thursday|wedding|shaadi|dawat|buffet|going out|dinner out|lunch out|eating out)\b/.test(low) ? chatEatOut(t) : { events: [] };
    if (ev.events.length) {
      S.food.weekendAsked = OUT.weekendAskDue(Date.now()) || S.food.weekendAsked; persist(); try { renderToday(); } catch {}
      const lines = ev.events.map(e => `${e.label || ''} ${fmtDay(e.day)} ${e.meal}: +${(+e.extra || 0).toLocaleString('en-GB')} kcal that day${e.dayKcal ? ` (${e.dayKcal.toLocaleString('en-GB')} kcal in all)` : ''}${e.budget ? `, ${e.budget.kcal.toLocaleString('en-GB')} kcal of it for the ${e.meal}` : ''}`.trim());
      return { reply: `Planned. ${lines.join('; ')}. The days before give a little, so your week still adds up; protein stays the same. See it on the day calendar at the top of Food. ${ev.events[0].budget?.tip || ''}`.trim(), go: 'food', label: 'Food' };
    }
    const r = /\b(wake|get up|uth|sleep|bed|sota|soti|train at|gym at|routine|schedule|my day)\b/.test(low) ? routineMod.parseRoutine(t) : null;
    if (r && (r.sessions.length + (r.wake != null) + (r.sleep != null) + (r.work ? 1 : 0)) >= 2) {
      const c = routineMod.complete(r); S.profile.routine = { ...c, at: Date.now() }; persist();
      let replanned = false; try { replanned = replanForRoutine(); } catch (e) { console.warn('replan', e); }
      const ft = routineMod.fmtTime, parts = [`up at ${ft(c.wake)}`, ...c.sessions.map(s => `${s.kind === 'hard' ? 'a hard session' : s.kind === 'light' ? 'a light session' : 'training'} at ${ft(s.at)}`), c.work ? `work ${ft(c.work.from)} to ${ft(c.work.to)}` : '', `bed at ${ft(c.sleep)}`].filter(Boolean);
      return { reply: `Got your day: ${parts.join(', ')}.${c.assumed.length ? ` I assumed your ${c.assumed.join(' and ')} time; tell me if that's wrong.` : ''} That is about ${c.sleepHours} hours in bed.${c.sleepHours < 7 ? ' That is short for someone training; an earlier night is the cheapest recovery there is.' : ''}${replanned ? ' Your food plan now has meal times and puts more of your carbs around training.' : ' Make a diet plan and it will follow these times.'}`, go: 'food', label: 'Food' };
    }
  }
  return null;
}
function answerGoal(inp) {
  const a = goalW.assess(inp); if (!a) return null;
  let reply = goalW.say(a);
  if (a.dir === 'lose' && a.canSet) setGoalPlan(a); else persist();
  if (a.dir !== 'lose') S.pendingGoal = null;
  if (inp.fight && a.dir === 'lose') reply += ' This is the fat-loss part only. Any last-week water cut is separate and is not planned here yet.';
  return { reply, go: 'food', label: 'Food' };
}
/** Today screen: the Friday weekend question, today's meal out, the evening check-in, the active weight goal. */
function renderLifeCards() {
  const box = $('#lifeCards'); if (!box || !(S.profile?.name || S.profile?.startedAt)) return; // shown once they have signed up, with or without a name
  const now = Date.now(), cards = [], F2 = (S.food ||= {});
  const gp = S.profile.goalPlan;
  if (gp && gp.by > now && S.profile.weightKg) { const left = Math.max(0, Math.round((+S.profile.weightKg - gp.targetKg) * 10) / 10); cards.push(`<div class="card b-card" id="goalCard"><span><span class="eyebrow">Your goal</span><b style="display:block">${gp.targetKg} kg by ${new Date(gp.by).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</b><span class="muted small">${left ? `${left} kg to go · ${gp.perWeekKg} kg a week` : 'You are there. Tell Muhammad your next goal.'}</span></span><button type="button" class="linkbtn" data-life="goaloff">Remove</button></div>`); }
  const today = foodEvents().find(e => e.day === OUT.dayKey(now));
  if (today) cards.push(`<button type="button" class="card b-card" data-go="food"><span><span class="eyebrow">Today</span><b style="display:block">${esc(today.kind === 'restaurant' ? 'Meal out' : today.kind[0].toUpperCase() + today.kind.slice(1))} for ${esc(today.meal)}</b><span class="muted small">Your other meals are lighter. Tap to see them.</span></span></button>`);
  const wk = OUT.weekendAskDue(now, F2.weekendAsked);
  if (wk) cards.push(`<div class="card stack" id="weekendCard"><span class="eyebrow">This weekend</span><p style="margin:0">${esc(OUT.WEEKEND_ASK)}</p>
    <div class="chips-wrap"><button type="button" class="mchip" data-life="wk" data-say="dinner out on Saturday">Dinner out Saturday</button><button type="button" class="mchip" data-life="wk" data-say="lunch out on Sunday">Lunch out Sunday</button><button type="button" class="mchip" data-life="wk" data-say="wedding on Saturday night">A wedding or dawat</button><button type="button" class="mchip" data-life="wknone">No plans</button></div>
    <div class="row" style="gap:8px"><input id="weekendText" type="text" placeholder="Or type it: BBQ Sunday night" style="flex:1;min-width:0"><button type="button" class="ghost" data-life="wktext">Plan it</button></div></div>`);
  const np = foodNight(now);
  if (OUT.eveningCheckDue(np, now, F2.eveningDay)) cards.push(`<div class="card stack" id="eveningCard"><span class="eyebrow">This evening</span><p style="margin:0">${esc(OUT.EVENING.ask)}</p><div class="chips-wrap">${OUT.EVENING.choices.map(c => `<button type="button" class="mchip" data-life="eve" data-id="${c.id}">${esc(c.label)}</button>`).join('')}</div></div>`);
  if (F2.eveningSaid?.day === OUT.dayKey(now)) { const c = OUT.EVENING.choices.find(x => x.id === F2.eveningSaid.id); if (c) cards.push(`<div class="card stack" id="eveningReply"><span class="eyebrow">This evening</span><p style="margin:0">${esc(c.reply)}</p>${c.go ? `<button type="button" class="cta" data-go="${c.go}">Open Calm</button>` : ''}${c.id === 'stressed' && (F2.stressedEvenings || 0) >= 3 ? `<p class="muted small" style="margin:0">${esc(OUT.EVENING.support)}</p>` : ''}</div>`); }
  // ----- This week's promise, and the way back after days off (js/motivate.js) -----
  const top = [];
  { const w = motivate.weekStatus(S, now), kept = motivate.weeksKept(S, now);
    top.push(`<div class="card stack" id="weekCard" style="gap:6px"><div class="card-head"><b>This week: ${w.done} of ${w.target}</b><span class="muted small">${kept ? `${kept} week${kept === 1 ? '' : 's'} kept in a row` : motivate.isOwn(S, now) ? 'your number this week' : 'your usual number'}</span></div><div class="bar"><i style="width:${w.pct}%"></i></div><p class="small" style="margin:0">${esc(w.text)}</p>${pickingWeek ? `<div class="chips-wrap" id="weekPick">${motivate.COMMIT_CHOICES.map(n => `<button type="button" class="mchip ${n === w.target ? 'on' : ''}" data-life="commit" data-n="${n}">${n}</button>`).join('')}</div>` : `<button type="button" class="ghost small" data-life="recommit" style="align-self:flex-start">Change this week's number</button>`}</div>`); }
  const back = motivate.comeback(S, now);
  if (back) top.push(`<div class="card stack" id="comebackCard"><span class="eyebrow">${esc(back.title)}</span><p style="margin:0">${esc(back.text)}</p><button type="button" class="cta" data-life="gotab" data-tab="train">${esc(back.cta)}</button></div>`);
  // ----- Also working on (js/goals.js): asked in Me > Profile; today's small steps sit in Training -----
  top.shift(); // the week card: the programme card already shows this week's sessions (QK, 2026-12-04)
  const gp2 = goalsMod.plan(S.profile, S, now), train = [];
  if (gp2.today.length) train.push(`<div class="card stack" id="alsoCard" style="gap:6px"><div class="card-head"><b>Also today</b><span class="muted small">${gp2.today.length - gp2.left} of ${gp2.today.length} done</span></div>${gp2.today.map(t => `<button type="button" class="lf-row also-row ${t.done ? 'done' : ''}" ${t.go ? `data-go="${t.go}"` : `data-life="gotab" data-tab="${t.tab}"`}><span><b>${t.done ? '✓ ' : ''}${esc(t.title)}</b><span class="muted small" style="display:block">${esc(t.done ? 'Done today.' : t.sub)}</span></span></button>${t.id === 'brain' ? `<button type="button" class="linkbtn small" data-life="nogames" aria-pressed="${!!S.prefs?.noGamesBeforeWork}">${S.prefs?.noGamesBeforeWork ? 'Allow games before work' : 'No games before work'}</button>` : ''}`).join('')}</div>`);
  // ----- Heavier clients, hunger and diet breaks (js/heavier.js) -----
  const losing = N.effectiveGoal(S.profile, now) === 'lose'; // a held cut (under 18, pregnant, underweight) gets no hunger question or break offer
  if (losing) F2.dietSince ||= now; else F2.dietSince = null;
  if (heavier.onBreak(S.profile, now)) cards.push(`<div class="card stack" id="breakCard"><span class="eyebrow">Diet break</span><p style="margin:0">${esc(heavier.breakLine(S.profile, now))}</p><button type="button" class="ghost small" data-life="breakend" style="align-self:flex-start">End the break now</button></div>`);
  // The Food tab's diet break (js/phase.js) may already be running, or breaks may be switched off: then no offer here.
  else { const bd = losing && S.profile.breakMode !== 'off' && !(+S.profile.dietBreak?.end > now) ? heavier.breakDue({ since: F2.dietSince, lastBreakEnd: F2.lastBreakEnd || 0, snoozedAt: F2.breakSnoozed || 0, now }) : null;
    if (bd) cards.push(`<div class="card stack" id="breakOffer"><span class="eyebrow">${esc(bd.title)}</span><p style="margin:0">${esc(bd.text)}</p><div class="row" style="gap:8px"><button type="button" class="cta" data-life="breakyes">${esc(bd.yes)}</button><button type="button" class="ghost" data-life="breakno">${esc(bd.no)}</button></div></div>`); }
  const hlog = F2.hunger || [];
  if (losing && !heavier.onBreak(S.profile, now) && heavier.hungerDue(hlog, { goal: 'lose', now })) cards.push(`<div class="card stack" id="hungerCard"><span class="eyebrow">Weekly check</span><p style="margin:0">${esc(heavier.HUNGER.ask)}</p><div class="chips-wrap">${heavier.HUNGER.choices.map(c => `<button type="button" class="mchip" data-life="hunger" data-n="${c.level}">${esc(c.label)}</button>`).join('')}</div></div>`);
  else if (hlog.length && OUT.dayKey(hlog[hlog.length - 1].at) === OUT.dayKey(now)) { const adv = heavier.hungerAdvice(hlog, { eased: F2.hungerEased || 0 }); if (adv) cards.push(`<div class="card stack" id="hungerReply"><span class="eyebrow">Hunger</span><p style="margin:0">${esc(adv.text)}</p>${adv.kind === 'ease' && !F2.hungerOffer ? `<div class="row" style="gap:8px"><button type="button" class="cta" data-life="hungeryes" data-n="${adv.delta}">Add ${adv.delta} kcal</button><button type="button" class="ghost" data-life="hungerno">Keep it as it is</button></div>` : ''}</div>`); }
  box.innerHTML = top.join('') + train.join('') + cards.join(''); // "Also today" sits on Home, like Everfit's tasks (2026-12-04)
  { const gs = $('#guideSlot'); if (gs) gs.innerHTML = guideCard(); } // the tour: under the greeting, not below the scores (UX sweep #26)
  const tw = $('#trainWeek'); if (tw) tw.innerHTML = '';
}
// "Also working on": the picker, in Me > Profile (it left Home on 2026-12-04: QK found it confusing there).
function alsoPicker() {
  const mine = goalsMod.clean(S.profile.also || [], S.profile.goal), chips = goalsMod.ALSO.map(a => `<button type="button" class="mchip ${mine.includes(a.id) ? 'on' : ''}" data-life="also" data-id="${a.id}" aria-pressed="${mine.includes(a.id)}">${esc(a.label)}</button>`).join('');
  return chips;
}
function renderAlsoSettings() {
  const box = $('#pAlso'); if (!box) return;
  box.innerHTML = alsoPicker();
  const fits = goalsMod.plan(S.profile, S).today.filter(t => t.fit).map(t => `<p class="muted small" style="margin:0"><b>${esc(t.title)}:</b> ${esc(t.fit)}</p>`).join('');
  $('#pAlsoFit').innerHTML = fits;
  { const se = $('#pSeated'); if (se) se.checked = !!S.profile.seated; }
  const li = $('#pLowImpact'); if (li) { $('#pLowImpactWrap').hidden = heavier.tier(S.profile) == null; li.checked = heavier.lowImpactOn(S.profile); }
  drawWaistOffer();
}
// The waist tape step: always reachable from Me (by Height), and offered in words when a plan rule would use it (js/whtr.js, 23 Dec 2026).
function drawWaistOffer() { const wo = $('#whtrOffer'), o = whtr.offerTape(S), no = +S.profile.age < 18 || lifestage.pregnantNow(S); if (wo) { wo.hidden = no; wo.textContent = o ? o.text : whtr.whtrOf(S) != null ? 'Waist to height: update your waist' : 'Waist to height: measure your waist'; }
}
document.addEventListener('change', e => { if (e.target?.id !== 'pSeated') return; S.profile.seated = e.target.checked; persist(); toast(e.target.checked ? 'Seated only: classes now use chair versions of every move.' : 'Standing moves are back in classes.'); });
document.addEventListener('change', e => { if (e.target?.id !== 'pLowImpact') return; S.profile.lowImpact = e.target.checked; persist(); try { renderToday(); } catch {} toast(e.target.checked ? 'Joint-friendly training is on.' : 'Joint-friendly training is off: jumps are back in your sessions.'); });
try { renderAlsoSettings(); } catch {}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-life]'); if (!b) return;
  const F2 = (S.food ||= {}), now = Date.now(), act = b.dataset.life;
  if (act === 'commit') { const n = motivate.commit(S, +b.dataset.n, now); pickingWeek = false; persist(); renderToday(); return toast(`${n} sessions this week. I'll keep count.`); }
  if (act === 'recommit') { pickingWeek = true; return renderToday(); }
  if (act === 'nogames') { (S.prefs ||= {}).noGamesBeforeWork = !S.prefs.noGamesBeforeWork; persist(); renderToday(); return toast(S.prefs.noGamesBeforeWork ? `Done: no game suggestions before ${goalsMod.workStart(S)} on work days. Games stay on Mind.` : 'Games can be suggested before work again.'); }
  if (act === 'gotab') { return document.querySelector(`.tabs [data-tab="${b.dataset.tab}"]`)?.click(); }
  if (act === 'also') { setAlso(goalsMod.toggle(S.profile.also || [], b.dataset.id, S.profile.goal)); S.profile.alsoAsked = true; persist(); renderAlsoSettings(); try { applyToolPrefs(); } catch {} return renderToday(); }
  if (act === 'hunger') { (F2.hunger ||= []).push({ at: now, level: +b.dataset.n }); F2.hunger = F2.hunger.slice(-60); F2.hungerOffer = null; persist(); return renderToday(); }
  if (act === 'hungeryes') { const d = Math.min(+b.dataset.n || 0, heavier.HUNGER_MAX - (F2.hungerEased || 0)); if (d > 0) { S.profile.kcalAdjust = (+S.profile.kcalAdjust || 0) + d; F2.hungerEased = (F2.hungerEased || 0) + d; } F2.hungerOffer = 'yes'; persist(); renderToday(); try { renderFood(); } catch {} return toast(`Added ${d} kcal a day.`); }
  if (act === 'hungerno') { F2.hungerOffer = 'no'; persist(); return renderToday(); }
  if (act === 'breakyes') { S.profile.dietBreak = { from: now, until: heavier.breakUntil(now) }; persist(); renderToday(); try { renderFood(); } catch {} return toast('Diet break started. Your food target is at maintenance for 2 weeks.'); }
  if (act === 'breakno') { F2.breakSnoozed = now; persist(); return renderToday(); }
  if (act === 'breakend') { F2.lastBreakEnd = now; S.profile.dietBreak = null; persist(); renderToday(); try { renderFood(); } catch {} return toast('Break ended. Back to your plan.'); }
  if (act === 'goaloff') { S.profile.goalPlan = null; persist(); renderToday(); try { renderFood(); } catch {} return toast('Goal removed. Your food is back to the usual plan.'); }
  if (act === 'wknone') { F2.weekendAsked = OUT.weekendAskDue(now) || F2.weekendAsked; persist(); renderToday(); return toast('No changes. Enjoy the weekend.'); }
  if (act === 'wk' || act === 'wktext') {
    const said = act === 'wk' ? b.dataset.say : ($('#weekendText')?.value || '').trim(); if (!said) return $('#weekendText')?.focus();
    const r = chatEatOut(said, now); if (!r.events.length) return toast('I didn\'t catch a day or a meal. Try "dinner out Saturday".');
    F2.weekendAsked = OUT.weekendAskDue(now) || F2.weekendAsked; persist(); renderToday();
    return toast(`Planned: ${r.events.map(x => `${fmtDay(x.day)} ${x.meal}`).join(', ')}`);
  }
  if (act === 'eve') { F2.eveningDay = OUT.dayKey(now); F2.eveningSaid = { day: OUT.dayKey(now), id: b.dataset.id }; if (b.dataset.id === 'stressed') F2.stressedEvenings = (F2.stressedEvenings || 0) + 1; persist(); renderToday(); }
});
// QK's video classes: play in a sheet (the video stays on its host; the app embeds it).
document.addEventListener('click', e => {
  const b = e.target.closest('[data-video]'); if (!b) return;
  const v = videoMod.playable().find(x => x.id === b.dataset.video), pl = v && videoMod.player(v.url); if (!pl) return;
  openSheet(`<h2 class="display h2">${esc(v.title)}</h2><p class="muted small" style="margin:0">${esc(videoMod.KIND_LABEL[v.kind] || 'Video class')} · ${v.minutes || '?'} min · ${esc(v.level || 'All levels')}</p>
    <div class="video-frame">${pl.type === 'video' ? `<video src="${esc(pl.src)}" controls playsinline preload="metadata"></video>` : `<iframe src="${esc(pl.src)}" title="${esc(v.title)}" allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>`}</div>
    <button type="button" class="cta" data-videodone="${esc(v.id)}">I finished this class</button>`);
});
document.addEventListener('click', e => {
  const b = e.target.closest('[data-videodone]'); if (!b) return;
  const v = videoMod.playable().find(x => x.id === b.dataset.videodone); if (!v) return;
  S.sessions.push({ ...WL.workoutStamp({start:Date.now()}), at: Date.now(), ex: 'video:' + v.id, name: v.title, reps: 0, secs: (v.minutes || 0) * 60, good: 0, guided: true, kind: v.kind === 'reformer' || v.kind === 'mat' ? 'pilates' : v.kind });
  persist(); closeSheet(); renderToday(); toast(`${v.title} done. Logged.`);
});
/* ---------- Sport situations, fluids and fight camp (sheet opened from Train) ---------- */
let sitState = { sport: null, situation: 'match', hot: false, mins: 90 };
function renderSituations() {
  sitState.sport ||= S.athlete?.sport || 'football';
  const sits = scenes.situationsFor(sitState.sport); if (!sits.some(x => x.id === sitState.situation)) sitState.situation = sits[0].id;
  const kg = +S.profile.weightKg || null, opt = (list, cur) => list.map(x => `<option value="${x.id}" ${x.id === cur ? 'selected' : ''}>${esc(x.name || x.label)}</option>`).join('');
  const ad = scenes.advise({ sport: sitState.sport, situation: sitState.situation, kg, age: S.profile.age, female: S.profile.sex === 'female', hot: sitState.hot, mins: sitState.mins, flags: healthFlagMap(S) });
  let extra = '';
  if (sitState.situation === 'weightcut') {
    const f = S.fight || {}, days = f.weighIn ? Math.max(0, Math.round((f.weighIn - Date.now()) / 864e5)) : '';
    const fp = kg && f.classKg && days !== '' ? fightCamp.plan({ kg, classKg: f.classKg, daysToWeighIn: days, recoveryHours: f.recoveryHours || 24, age: S.profile.age }) : null;
    extra = `<div class="card stack"><b>Fight camp</b>
      <div class="grid2"><label class="field">Weight class (kg)<input id="fcClass" type="number" inputmode="decimal" step="0.1" value="${f.classKg || ''}"></label><label class="field">Days to weigh-in<input id="fcDays" type="number" inputmode="numeric" value="${days}"></label></div>
      <label class="field">Weigh-in<select id="fcRec"><option value="24" ${(f.recoveryHours || 24) >= 12 ? 'selected' : ''}>The day before the fight</option><option value="2" ${(f.recoveryHours || 24) < 12 ? 'selected' : ''}>On the day of the fight</option></select></label>
      <button type="button" class="cta" id="fcGo">Plan my cut</button>
      ${!kg ? '<p class="muted small" style="margin:0">Add your current weight in Nutrition > Your targets first.</p>' : ''}
      ${fp ? (fp.ok ? `<p style="margin:0"><b>${esc(fp.summary)}</b></p>${fp.warn.map(w => `<div class="alert"><span class="small">${esc(w)}</span></div>`).join('')}
        ${fp.camp ? `<span class="eyebrow">Camp</span><p class="small" style="margin:0">${fp.camp.kg} kg over ${Math.round(fp.camp.weeks)} weeks: about ${fp.camp.rateKg} kg (${fp.camp.ratePct}%) a week, down to ${fp.camp.endKg} kg. ${esc(fp.camp.note)}</p>` : ''}
        ${fp.fightWeek ? `<span class="eyebrow">Fight week</span><ul class="small lf-todo">${fp.fightWeek.steps.map(st => `<li><b>${st.day} days:</b> ${esc(st.text)}</li>`).join('')}</ul>
          <p class="small" style="margin:0">Check-points: no more than ${fp.fightWeek.checkpoints.map(c => `${c.maxKg} kg at ${c.hours} h`).join(', ')} before weigh-in.</p>
          <span class="eyebrow">After weigh-in</span><p class="small" style="margin:0">${esc(fp.refuel.text)}</p>
          <span class="eyebrow">Never</span><p class="small" style="margin:0">${fp.avoid.map(esc).join(' · ')}</p>
          <span class="eyebrow">Stop and get help if</span><p class="small" style="margin:0">${fp.stopSigns.map(esc).join(' · ')}</p>
          <p class="muted small" style="margin:0">People have died cutting weight by dehydration. Do the fight-week part with your coach present, and a doctor for anything above the plan.</p>` : ''}`
        : `<div class="alert urgent"><b>Not planned</b><span class="small">${esc(fp.why)} ${(fp.options || []).map(esc).join(' Or: ')}</span></div>`) : ''}</div>`;
  }
  if (sitState.situation === 'heat' || sitState.situation === 'match') extra += `<div class="card stack"><b>Find your own sweat rate</b><p class="muted small" style="margin:0">Weigh yourself before and after one session, in the same clothes, towelled dry.</p>
      <div class="grid2"><label class="field">Before (kg)<input id="swB" type="number" inputmode="decimal" step="0.1"></label><label class="field">After (kg)<input id="swA" type="number" inputmode="decimal" step="0.1"></label><label class="field">Drank (litres)<input id="swD" type="number" inputmode="decimal" step="0.1" value="0.5"></label><label class="field">Minutes<input id="swM" type="number" inputmode="numeric" value="${sitState.mins}"></label></div>
      <button type="button" class="ghost" id="swGo">Work it out</button><p class="small" id="swOut" style="margin:0">${S.sweat ? esc(`Last test: ${S.sweat.rateLph} litres an hour.`) : ''}</p></div>`;
  openSheet(`<h2 class="display h2">What to do when…</h2>
    <div class="grid2"><label class="field">Sport<select id="sitSport">${opt(scenes.SPORTS, sitState.sport)}</select></label><label class="field">Situation<select id="sitWhat">${opt(sits, sitState.situation)}</select></label></div>
    ${['match', 'heat', 'twoaday'].includes(sitState.situation) ? `<div class="grid2"><label class="field">How long (minutes)<input id="sitMins" type="number" inputmode="numeric" value="${sitState.mins}"></label><label class="field" style="flex-direction:row;align-items:center;gap:8px"><input id="sitHot" type="checkbox" ${sitState.hot ? 'checked' : ''}> It will be hot</label></div>` : ''}
    ${ad?.demands ? `<p class="muted small" style="margin:0">${esc(ad.demands)}</p>` : ''}
    <div class="stack" style="gap:8px" id="sitRows">${(ad?.rows || []).map(r2 => `<div class="lr-row"><span class="lr-tag">${esc(r2.area)}</span><span class="small">${esc(r2.text)}</span></div>`).join('')}</div>
    ${(ad?.warnings || []).map(w => `<div class="alert"><span class="small">${esc(w)}</span></div>`).join('')}
    ${(ad?.unknown || []).map(u => `<p class="muted small" style="margin:0">Not known: ${esc(u)}</p>`).join('')}
    ${ad && !ad.programmes ? '<p class="muted small" style="margin:0">This sport has situation advice only for now; a full training programme for it is not in the app yet.</p>' : ''}
    ${extra}`);
}
$('#situationsBtn')?.addEventListener('click', renderSituations);
document.addEventListener('change', e => {
  if (e.target.id === 'sitSport') { sitState.sport = e.target.value; renderSituations(); }
  else if (e.target.id === 'sitWhat') { sitState.situation = e.target.value; renderSituations(); }
  else if (e.target.id === 'sitHot') { sitState.hot = e.target.checked; renderSituations(); }
  else if (e.target.id === 'sitMins') { sitState.mins = Math.max(10, Math.min(360, +e.target.value || 90)); renderSituations(); }
});
document.addEventListener('click', e => {
  if (e.target.id === 'fcGo') { const cls = +$('#fcClass').value, d = +$('#fcDays').value; if (!(cls > 30) || !(d >= 0)) return toast('Enter your weight class and the days to weigh-in.'); S.fight = { classKg: cls, weighIn: Date.now() + d * 864e5, recoveryHours: +$('#fcRec').value, setAt: Date.now() }; persist(); renderSituations(); }
  if (e.target.id === 'swGo') { const r2 = hydr.sweatTest({ beforeKg: +$('#swB').value, afterKg: +$('#swA').value, drankL: +$('#swD').value || 0, mins: +$('#swM').value }); if (!r2) return toast('Enter your weight before and after, and the minutes.'); S.sweat = { at: Date.now(), rateLph: r2.rateLph, lossPct: r2.lossPct }; persist(); $('#swOut').textContent = r2.text; }
});
/* ---------- The athlete's own movement signature (js/signature.js) ---------- */
/** Numbers from a running check, for the signature. */
function gaitNumbers(r) {
  const num = re => { const m = (r.metrics || []).find(x => re.test(x.label)); if (!m) return NaN; const n = String(m.value).match(/-?\d+(\.\d+)?/g); return n ? n.map(Number).reduce((a, b) => a + Math.abs(b), 0) / n.length : NaN; };
  return { cadence: r.cadence, kneeContact: num(/knee.*(contact|landing)/i), trunkLean: num(/trunk|lean/i), pelvicDrop: num(/pelvic drop/i), asymmetry: num(/symmetry|left.?right/i) };
}
/** Save this recording to the athlete's signature and show it against their own normal. */
function sigBlock(movement, values, demo) {
  try {
    if (!demo) { S.signature = sigMod.record(S.signature, movement, values); persist(); }
    const rows = sigMod.compare(demo ? sigMod.record(S.signature, movement, values) : S.signature, movement); if (!rows.length) return '';
    const tr = demo ? [] : sigMod.trends(S.signature, movement), kinds = [...new Set((sigMod.METRICS[movement] || []).filter(m => rows.some(x => x.id === m.id)).map(m => m.kind))];
    const badge = x => x.learning ? '' : x.verdict === 'better' ? '<span class="sig-b up">better</span>' : x.verdict === 'worse' || x.verdict === 'watch' ? '<span class="sig-b watch">look</span>' : x.verdict === 'changed' ? '<span class="sig-b">changed</span>' : '<span class="sig-b same">your normal</span>';
    return `<div class="card stack" id="sigCard"><div><span class="eyebrow">Against your own normal</span><b style="display:block">${rows.some(x => x.learning) ? 'Learning how you move' : rows.some(x => x.real) ? 'Something has changed' : 'Moving like yourself'}</b></div>
      ${rows.map(x => `<div class="sig-row"><span class="small">${esc(x.text)}</span>${badge(x)}</div>`).join('')}
      ${tr.map(t => `<div class="alert${t.better ? '' : ' soon'}"><span class="small"><b>${esc(t.label)}</b> has moved from ${t.from} to ${t.to} ${esc(t.unit)} over your last recordings${t.better ? ': a real improvement.' : '. Tell your coach.'}</span></div>`).join('')}
      <details><summary class="small">How sure is the camera, and how to film well</summary><ul class="small lf-todo" style="margin-top:8px">${kinds.map(k => `<li>${esc(sigMod.confidence(k))}</li>`).join('')}${sigMod.RECORD_WELL.map(t => `<li>${esc(t)}</li>`).join('')}</ul></details></div>`;
  } catch (e) { console.warn('signature', e); return ''; }
}
/* ---------- What is holding this lift back (js/liftfix.js): squat, deadlift, bench ---------- */
function renderLiftFix(ex, reps, tally, drift) {
  let box = $('#liftFix'); if (!box) { box = document.createElement('div'); box.id = 'liftFix'; box.className = 'card stack'; $('#sTable').insertAdjacentElement('afterend', box); }
  box.hidden = !reps; if (!reps) return;
  const pattern = ex.patternKey, big = !!liftFix.LIFT_OF[pattern], sticking = big ? liftFix.setSticking(motion.paths) : null;
  const list = big && reps >= 3 ? liftFix.diagnose({ pattern, faults: tally, reps, sticking, drift, have: id => !!LIB[id] }) : [];
  const tip = liftFix.tipFor(allRules(ex), tally, reps);
  if (live?.source !== 'demo' && exKey && big) { S.signature = sigMod.record(S.signature, 'lift:' + exKey, { drift: Math.round(drift * 100), stick: sticking?.third ? { bottom: 1, middle: 2, top: 3 }[sticking.third] : 0 }); }
  // Nothing wrong: say so and leave them alone.
  if (!list.length && !tip) { box.innerHTML = `<div><span class="eyebrow">Your form</span><b style="display:block" id="liftGood">${esc(liftFix.GOOD_SET[reps % liftFix.GOOD_SET.length])}</b></div>`; return; }
  const maybe = id => (liftFix.MAYBE[id] ? `<span class="small"><b>Possibly:</b> ${esc(liftFix.MAYBE[id])}</span>` : '');
  box.innerHTML = `<div><span class="eyebrow">Your form, from the camera</span><b style="display:block">${list.length + (tip && !list.some(x => x.id === tip.id) ? 1 : 0) > 1 ? 'Two things to work on' : 'One thing to work on'}</b></div>
    ${list.map(x => `<div class="stack" style="gap:4px;border-top:1px solid var(--line);padding-top:8px"><b class="small">${esc(x.title)}</b>${x.seen ? `<span class="muted small">Seen in ${esc(x.seen)}.</span>` : ''}
      ${maybe(x.id) || `<span class="small"><b>Possibly:</b> ${esc(x.often.replace(/^Often: /, '').replace(/^./, c => c.toUpperCase()))}</span>`}<span class="small"><b>Cue:</b> ${esc(x.cue)}</span><span class="small"><b>Drill:</b> ${esc(x.drill)}</span>
      ${x.add.length ? `<span class="small"><b>Add:</b> ${x.add.map(id => esc(LIB[id].name)).join(', ')}</span>` : ''}</div>`).join('')}
    ${tip && !list.some(x => x.id === tip.id) && list.length < 2 ? `<div class="stack" style="gap:4px;border-top:1px solid var(--line);padding-top:8px"><b class="small">${esc(tip.cue || 'One thing')}</b><span class="muted small">Seen in ${esc(tip.seen)}.</span><span class="small"><b>Possibly:</b> ${esc(tip.maybe)}</span></div>` : ''}
    <p class="muted small" style="margin:0">The camera sees your joints and the bar, not your muscles, so these are possibilities to try, not a verdict.</p>
    ${big ? '<button type="button" class="ghost" id="liftUpload">Check a video of this lift instead</button>' : ''}`;
  if (big) $('#liftUpload').onclick = () => $('#videoFile')?.click();
}

/* ---------- A calm first impression: show less, guide once ---------- */
// An athlete: signed up for performance, or running a sport programme now. A sport picked once and then left for
// a gym programme (Mass Monster, fat loss) no longer counts, so that lifter sees no sport tools. (QK, 2026-12-04)
// Or chose "Train for a sport" under Me → Profile → Also working on (QK, 2026-12-06: any client can reach the lab).
// A function declaration (hoisted): the Combine asks this while the page is still starting up on ?tab=combine.
function isAthlete() { return TM.eligibility(S, { athleteProgram: !!(S.program && (activeProgram()?.athlete || athletes.parseId(S.program.id))) }).athleteAccess; } // opt-outs respected (15 Dec 2026)
const toolName = t => (t.querySelector('b')?.textContent || t.textContent || '').trim().slice(0, 40);
const toolKey = t => t.dataset.go || t.id || toolName(t);
/** Athlete-only buttons for athletes only. */
const isRehab = () => S.profile?.area === 'rehab' || !!S.rehab?.active || (S.profile?.also || []).includes('rehab');
/** Training shows the sport section to athletes only and the rehab section to people in rehab only (QK, 2026-12-04). */
// QK 2026-12-11: Training shows only the programme the person picked (js/trainmode.js). Sport tools with a sport
// programme (or "Train for a sport" in Profile), rehab only with a rehab plan running; the rest behind "Other programmes".
function applyToolPrefs() {
  const sec = trainSec(), a = $('#athleteTools'), r = $('#rehabTools'), pl = $('#painLine'), perf = $('#perfLine');
  if (a) a.hidden = !sec.sportTools; if (r) r.hidden = !sec.rehab; if (pl) pl.hidden = sec.rehab; if ($('#painLink')) $('#painLink').hidden = sec.rehab;
  if (perf) perf.hidden = true; // athletes only (QK 2026-12-12): athletes get the Performance lab section itself
  const hl = $('#hybridLine'), pg = $('#pickGym'); if (hl) hl.hidden = sec.kind === 'hybrid'; if (pg) pg.hidden = sec.kind === 'gym';
  const t = r?.querySelector('[data-go=rehab]'), rp = S.rehab?.active, c = rp && COND[rp.cond];
  if (t && t.querySelector('b')) {
    t.querySelector('b').textContent = c ? 'Your rehab plan' : 'Rehab for a pain or injury';
    const sub = t.querySelector('b + span, .muted'); if (sub) sub.textContent = c ? `${c.name} · phase ${(rp.phase || 0) + 1} of ${c.phases.length}. Exercises, check-ins, measurements and reminders.` : 'Back, shoulder, knee, ankle and more. A step-by-step exercise plan, with safety checks first.';
  }
}
try { applyToolPrefs(); } catch {}

/** "Coach dashboard" in Settings for coach accounts only (UX sweep #17), the same check as the 3D Lab's squad picker. */
async function showCoachLink() {
  const l = $('#coachDashLink'); if (!l) return;
  l.hidden = true; // until the cloud says so; also covers the first render, before the cloud client exists
  try { if (cloud?.signedIn) { const r = await owner.during(cloud, c => c.me()); if (r !== undefined) l.hidden = r?.role !== 'coach'; } } catch {} // an answer for an earlier session is dropped (js/owner.js)
}

// 20 Dec 2026 (pre-launch simplicity pass): the tour's Next is a quiet button, not a second filled one. At 430 px the
// tour sits on the first screen with today's action, and Home keeps ONE primary button (tests/simplicity-ui.cjs H).
function guideCard() {
  const P = S.prefs || {}, st = S.profile?.startedAt;
  if (P.guided || !st || Date.now() - st > 3 * 864e5) return '';
  const i = Math.min(P.guideStep || 0, GUIDE.length - 1), g = { ...GUIDE[i] };
  // The spotlight only while Home is open, so two tabs never look selected at once (flow review 2026-12-06 #1).
  setTimeout(() => { $$('.guide-spot').forEach(x => x.classList.remove('guide-spot')); if ($('#today')?.classList.contains('on')) $(g.spot)?.classList.add('guide-spot'); }, 0);
  return `<div class="card stack guide-card" id="guideCard"><span class="eyebrow">${esc(S.prefs?.botName || 'Muhammad')} · ${i + 1} of ${GUIDE.length}</span><p style="margin:0">${esc(g.text)}</p>
    <div class="row" style="gap:8px"><button type="button" class="ghost" data-guide="next">${i === GUIDE.length - 1 ? 'Got it' : 'Next'}</button>${i < GUIDE.length - 1 ? '<button type="button" class="linkbtn" data-guide="skip">Skip</button>' : ''}</div></div>`;
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-guide]'); if (!b) return;
  const P = (S.prefs ||= {});
  if (b.dataset.guide === 'skip' || (P.guideStep || 0) >= GUIDE.length - 1) { P.guided = true; $$('.guide-spot').forEach(x => x.classList.remove('guide-spot')); }
  else P.guideStep = (P.guideStep || 0) + 1;
  persist(); renderToday();
});
// The cards above are defined late in this file; draw them once everything exists.
try { renderLifeCards(); } catch (e) { console.warn('life cards', e); }

/* ---------- Running: paces from a test, plans, conditioning (js/running.js) ---------- */
const RUN = () => (S.run ||= { test: null, plan: null, done: {}, log: [] });
/** Coaching from a running check: one thing to try, or "nothing to change". */
function runTechniqueHTML(r) {
  try {
    const over = (r.findings || []).some(f => !f.ok && /overstrid|ahead of|braking|low running cadence/i.test(f.title)), usual = sigMod.baseline(S.signature, 'run', 'cadence', { exclude: 0 });
    const t = runMod.technique({ cadence: r.cadence, overstride: over, usual: usual.ready ? usual.value : null })[0]; if (!t) return '';
    return `<div class="card stack" id="runTech"><div><span class="eyebrow">Your running</span><b style="display:block">${esc(t.title)}</b></div><p class="small" style="margin:0">${esc(t.text)}</p>${t.cue ? `<p class="small" style="margin:0"><b>Cue:</b> ${esc(t.cue)}</p><p class="small" style="margin:0"><b>Drill:</b> ${esc(t.drill)}</p>` : ''}
      <details><summary class="small">What the camera can and can't tell you</summary><ul class="small lf-todo" style="margin-top:8px">${[...runMod.CAMERA_CLAIMS.can, ...runMod.CAMERA_CLAIMS.cannot].map(x => `<li>${esc(x)}</li>`).join('')}</ul></details></div>`;
  } catch (e) { console.warn('run technique', e); return ''; }
}
// The running sheet, plan picker, gait add-ons, re-check, drills library and sprint check live in js/run-ui.js (lazy).
let runUI = null;
const runUi = () => (runUI ||= import('./run-ui.js').then(m => { m.initRunUi({ S, runGuard: () => runGuardCtx(), persist: () => persist(), toast: m2 => toast(m2), openSheet, closeSheet, tab: id => tab(id), startLive, isAthlete,
  sportName: id => scenes.SPORTS.find(x => x.id === id)?.name, renderToday: () => renderToday(), DEMO, setGaitMode: m2 => { gaitMode = m2; $$('[data-gmode]').forEach(x => x.classList.toggle('on', x.dataset.gmode === m2)); } }); return m; }));
const renderRun = () => runUi().then(m => m.renderRun()).catch(e => { console.warn('running', e); toast('Running could not open. Try again.'); });
$('#runBtn')?.addEventListener('click', renderRun);
$('#runOwn')?.addEventListener('click', renderRun);
document.addEventListener('click', e => { if (e.target.id === 'runOwnDay') renderRun(); });
/* ---------- Tape measurements: cm or inches, and the change since the first reading ---------- */
function renderTape() {
  const inch = (S.prefs?.tapeUnit || 'cm') === 'in', u = inch ? 'in' : 'cm', show = cm => (inch ? Math.round(cm / 2.54 * 10) / 10 : Math.round(cm * 10) / 10);
  $$('[data-tapeunit]').forEach(x => { x.textContent = u; });
  $$('[data-tape]').forEach(b => { const on = b.dataset.tape === u; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
  const box = $('#tapeTrend'); if (!box) return;
  const rows = [['waistCm', 'Waist'], ['hipCm', 'Hips'], ['chestCm', 'Chest'], ['armCm', 'Upper arm'], ['thighCm', 'Thigh'], ['neckCm', 'Neck']].map(([k, label]) => { const v = (S.scans || []).filter(x => x[k] > 0); return v.length ? { label, first: v[0][k], last: v[v.length - 1][k], n: v.length } : null; }).filter(Boolean);
  box.innerHTML = rows.length ? `<span class="eyebrow">Your measurements</span>${rows.map(r => `<div class="lf-row"><span>${r.label}</span><span class="data">${r.n > 1 ? `<span class="muted">${show(r.first)}</span> → ` : ''}<b>${show(r.last)} ${u}</b>${r.n > 1 && Math.abs(r.last - r.first) >= 0.5 ? ` <span class="muted">(${r.last < r.first ? '−' : '+'}${show(Math.abs(r.last - r.first))})</span>` : ''}</span></div>`).join('')}` : '';
}
document.addEventListener('click', e => { const b = e.target.closest('[data-tape]'); if (!b) return; (S.prefs ||= {}).tapeUnit = b.dataset.tape; persist(); renderTape(); });
try { renderTape(); } catch {}
try { whtr.syncWaist(S); } catch {} // the newest waist on the profile from the first screen (js/whtr.js)

/* ---------- Face lock (js/lock.js): photos by default; journal and cycle if switched on ---------- */
async function renderLock() {
  const ok = await lockMod.lockSupported(), on = lockMod.lockIsOn(), areas = lockMod.lockAreas(), wrap = $('#pLockWrap'); if (!wrap) return;
  $('#pLockNote').textContent = ok ? 'Keeps your photos behind this phone\'s own Face ID or fingerprint. The app never sees your face. Once opened, it stays open for 5 minutes.' : 'Face lock needs a phone with Face ID, a fingerprint reader or a screen lock, opened over a secure connection.';
  $('#pLockBtn').hidden = !ok; $('#pLockBtn').textContent = on ? 'Turn off Face lock' : 'Turn on Face lock';
  $('#pLockAreas').innerHTML = on ? lockMod.LOCK_AREAS.map(a => `<label class="tool-toggle"><input type="checkbox" data-lockarea="${a.id}" ${areas.includes(a.id) ? 'checked' : ''}><span>${esc(a.label)}</span></label>`).join('') : '';
}
$('#pLockBtn')?.addEventListener('click', async () => {
  try { if (lockMod.lockIsOn()) { if (await lockMod.lockOff()) toast('Face lock is off.'); } else if (await lockMod.lockOn(['photos'], S.profile?.name || 'Shred')) toast('Face lock is on for your photos.'); }
  catch { toast('Face lock isn\'t available on this phone or browser.'); }
  renderLock();
});
document.addEventListener('change', async e => { const c = e.target.closest('[data-lockarea]'); if (!c) return; const areas = $$('[data-lockarea]').filter(x => x.checked).map(x => x.dataset.lockarea); if (!(await lockMod.setLockAreas(areas))) toast('Not changed.'); renderLock(); });
renderLock();
// Opening a locked screen asks the phone to check first. Capture phase, so it runs before the screen opens.
document.addEventListener('click', e => {
  const g = e.target.closest('[data-go], [data-tab], [data-brain]'); if (!g || g.dataset.unlocked) return;
  const area = g.dataset.brain ? (['journal', 'gratitude'].includes(g.dataset.brain) ? 'journal' : null) : lockAreaFor(g.dataset.go || g.dataset.tab);
  if (!area || !lockMod.isLocked(area)) return;
  e.preventDefault(); e.stopPropagation();
  lockMod.unlock().then(ok => { if (!ok) return toast('Locked. Use Face ID to open it.'); g.dataset.unlocked = '1'; g.click(); delete g.dataset.unlocked; });
}, true);
(() => { const b = S.profile?.dietBreak; if (b && b.until <= Date.now()) { (S.food ||= {}).lastBreakEnd = b.until; S.profile.dietBreak = null; persist(); } })();

/* ---------- Scenario viewer (QK only, js/scenarios.js) ---------- */
// Five quick taps on "Your progress" turn the picker on or off. A loaded scenario shows a banner on every screen.
var scenIndex = null, scenChosen = null, scenTaps = []; // var: renderProgress can run before this line
async function renderScenCard() {
  const box = $('#scenCard'); if (!box) return;
  box.hidden = !scen.ownerOn() && !scen.scenarioOn(); if (box.hidden) return;
  if (!scenIndex) { try { scenIndex = await scen.scenarioIndex(); } catch { scenIndex = []; } }
  box.innerHTML = scen.pickerHTML(scenIndex, scen.scenarioOn(), scenChosen || scen.scenarioOn()?.id);
}
function renderScenBanner() {
  let b = $('#scenBanner'); const html = scen.bannerHTML();
  if (!html) { b?.remove(); return; }
  if (!b) { b = document.createElement('div'); b.id = 'scenBanner'; document.body.prepend(b); }
  b.innerHTML = html;
}
document.addEventListener('click', async e => {
  const h = e.target.closest('#progress .page-head h1');
  if (h) { const t = Date.now(); scenTaps = [...scenTaps.filter(x => t - x < 3000), t]; if (scenTaps.length >= 5) { scenTaps = []; toast(scen.toggleOwner() ? 'Scenarios on' : 'Scenarios off'); renderScenCard(); } return; }
  const b = e.target.closest('[data-scen]'); if (!b) return;
  if (b.dataset.scen === 'exit') return scen.exitScenario();
  if (b.dataset.scen === 'load') {
    const list = scenIndex?.personas || scenIndex || [], id = $('#scenPick')?.value, p = list.find(x => x.id === id); if (!p) return;
    try { toast('Loading…'); await scen.loadScenario({ id: p.id, week: +b.dataset.week, title: p.title }); } catch (err) { toast('That scenario could not be loaded.'); console.warn('scenario', err); }
  }
});
document.addEventListener('change', e => { if (e.target.id === 'scenPick') { scenChosen = e.target.value; renderScenCard(); } });

/* ---------- Energy days (js/cycle/energy.js, flag energyTraining) ----------
   A card on Training from her own cycle logs: offer a lighter session, or on her period days ask how her energy is.
   The card text comes from the encrypted cycle store each time; nothing of it is kept in S or synced. */
async function renderEnergyCard() {
  const box = $('#energyCard'); if (!box) return;
  // 23 Dec 2026: one card for a hard cycle day (js/cycle-care.js). It carries the energy card's offer, what can help,
  // and any "worth a doctor's check" line; the daily brain's cramps offer stands down when this one shows (one offer a day).
  let c = null; try { c = await cycleCareUI.today(); } catch { c = null; }
  try { refreshWeighInPeriods(); } catch { /* the weight screen falls back to its own record */ }
  box.hidden = !c; box.innerHTML = c ? cycleCareUI.cardHTML(c) : '';
}
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-energy]'); if (!b) return;
  const a = b.dataset.energy, ok = await (await cycleMod()).energyAnswer(a, b.dataset.v);
  if (!ok) return toast('That didn\'t save. Nothing was changed.');
  if (a === 'lighter') toast('Lighter session set for today.');
  if (a === 'keep') toast('Plan kept.');
  if (a === 'rest') toast('Rest today. Training will be here tomorrow.');
  renderPrograms(); renderToday(); renderEnergyCard();
});

/* ---------- QK Studio: Home, Nutrition, Train, Workout, Hybrid, Progress, Report and Board (20 Dec 2026, QK Wellness Lab
   brief §04-§06; js/studio-home.js). Gate closed: nothing here runs and nothing is loaded. The Studio block calls these
   classic functions, so routing, consent, safety flows, undo and duplicate guards stay the classic ones. ---------- */
function studioHealthRoute(id) {
  const ctx = { S, persist: () => persist(), tab: (to, how) => tab(to, how), toast: m2 => toast(m2) };
  if (stHealthMod) { try { stHealthMod.studioHealth(id, ctx); } catch (e) { console.warn('studio health', e); } return; }
  (stHealthLoad ||= import('./studio-health.js')).then(m => { stHealthMod = m; const on = $('.screen.on')?.id; if (on === id) m.studioHealth(id, ctx); }).catch(e => { stHealthLoad = null; console.warn('studio health', e); });
}
function studioPaint(id = $('.screen.on')?.id) {
  if (!isStudio() || !ST_HOME.has(id)) return;
  (stHomeMod ||= import('./studio-home.js')).then(m => { if ($('.screen.on')?.id === id) m.paint(id, studioApi()); }).catch(e => console.warn('studio home', e));
}
// The blood-results banner's buttons (js/bloodalerts-ui.js): open Blood results, or settle a conflict, then redraw.
initLabFitness({ S: () => S, persist: () => persist(), toast: m => toast(m) });
installAlerts({ S: () => S, persist: () => persist(), toast: m => toast(m), tab: id => tab(id),
  repaint: () => { try { renderToday(); } catch (e) { console.warn('home', e); } const on = document.querySelector('.screen.on')?.id; if (['bloods', 'longevity'].includes(on)) tab(on, 'replace'); studioRepaint(); } });
function studioRepaint() { if (!isStudio()) return; clearTimeout(stHomeT); stHomeT = setTimeout(() => studioPaint(), 60); }
function studioApi() {
  return studioApi.v ||= {
    S: () => S, LIB, tab: (id, how) => tab(id, how), save: () => store.save(S), toast: m => toast(m),
    unit: () => unit(), fmtW: kg => prog.fmtW(kg, unit()), fromUnit: v => prog.fromUnit(v, unit()),
    setUnit: u => { const el = $('#pUnit'); if (!el || el.value === u) return; el.value = u; el.onchange?.({ target: el }); if (wl && $('#workout')?.classList.contains('on')) renderWorkLog(); },
    gate: () => gateNow(), urgent: () => urgentToday(S), wlOpen: () => wlOpen(), step: () => lastStep, todayName: () => todayName(),
    resume: () => resumeWorkout(), openTrainDay: key => { if ($('.screen.on')?.id !== 'train') tab('train'); openTrainDay(key); },
    stripCell: key => trainStrip().find(c => c.key === key) || null,
    dayItems: () => dayItems(), plannedSets: k => plannedSets(k), wlPlan: k => wlPlan(k),
    hurts: k => personal.hurts(LIB, k, painNow()),
    // 20 Dec 2026 (area gaps): why the Studio proposed load may not go above last time, from the classic next-load rule
    // (nextLoadPlan mayRaise): a joint flagged on this exercise in the last 14 days, pain reported anywhere, or an area
    // back from a sore spot. null = nothing here holds it (the activity gate is read separately).
    loadHold: k => { const w = wlWho();
      if ((S.jointFlags || []).some(x => x.ex === k && Date.now() - x.at < 14 * 864e5)) return 'No increase today: joint pain was flagged on this exercise. Same as last time.';
      if (w.pain) return 'No increase today: you reported pain. Same as last time.';
      const back = memory.returningAreas(S.profile); if (back.length && personal.hurts(LIB, k, back)) return 'No increase today: back after a sore spot. Same as last time.';
      return null; },
    // Training's own start: today's list in the workout log (resumes a started one), as the classic Start button does.
    // 26 Dec 2026 (audit U03): never through Home's button. On a rest or held day that button says "Calm now", so "Start and
    // log sets" opened the calm session. Both routes below ask the safety decision again (holdGuard).
    startTraining: () => (wlOpen() || (S.wl?.day === todayKey() && !S.wl.done) ? resumeWorkout() : openOverview()),
    trainFacts: () => ({ step: stepNow().step, may: DEC.mayDo('start-workout'), hard: HARD_STOPS }),
    calm: () => { tab('calm'); startCalmNow(); },
    busy: k => { exKey = k; $('#busyBtn').onclick(); },
    hurt: k => { exKey = k; if ($('#wlRest') && !$('#wlRest').hidden) $('#wlRestSkip')?.onclick?.(); $('#painBtn').onclick(); }, // the rest timer stops first
  };
}
// 23 Dec 2026 (master brief 12 C, C08): the "no period for a while, so the calorie cut is held" decision was only worked
// out when Training opened, so after a restart Home and Food showed the cut number until then. Work it out once, quietly,
// after the first paint. It reads her own cycle records on the phone; when they are locked or absent nothing happens.
// 25 Dec 2026 (Twin brief 08): no timer. The pause she authorised is restored synchronously in initCycleCare, so the
// first number drawn is the settled one; this read only refreshes Training's card and confirms the record.
try { Promise.resolve(cycleCareUI.today()).then(c => { if (c) { try { renderToday(); } catch { /* Home redraws on its next visit */ } } }).catch(() => {}); } catch { /* no cycle module yet */ }
/* ── Community (Implementation Brief 03, 25 Dec 2026) ─────────────────────────────────────────────────────────────────
 * The ONE hook in this file; everything else is in js/community/. All ten community switches ship off
 * (js/community/flags.js), and a switch can only be on when its per-device key exists, so with the switches off this
 * line reads one storage key and stops: no community file is fetched, nothing is drawn, nothing is asked.
 * If a community switch ever ships ON by default, this test must change with it (tests/club-baseline.cjs will say so). */
try {
  if (localStorage.getItem('shred_club_flags_v1')) import('./community/club-ui.js').then(m => m.initClub({ get S() { return S; }, persist: () => persist(), toast: m => toast(m), go: id => tab(id), openSheet: h => openSheet(h), closeSheet: () => closeSheet(),
    refresh: () => { rawMemo.key = null; try { renderToday(); } catch (e) { console.warn('refresh', e); } }, facts: () => decisionFacts(), cloud, openChanged: () => openChanged(), openTimeToday: n => DEC.openTimeToday(n), coach: () => openCoachInbox(),
    todayChange: () => { const d = S.program && programDay(); if (d?.day) openTodayChange(d); else tab('train'); },
    forward: () => { tab('train'); setTimeout(() => { try { renderBarrier(); $('#barrierCard')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch {} }, 60); } })).catch(e => console.warn('community', e));
} catch { /* storage blocked: community stays off */ }

// 22 Dec 2026 (reliability.md): the app's script ran to its end. js/crash-guard.js shows a notice when this never happens.
// 25 Dec 2026 (first open): a new person may already have tapped a Welcome button, served by js/first-open.js while this
// file was still arriving. Hand those taps to the app's own buttons now. Nothing happens for anyone else.
try { globalThis.__firstOpen?.takeOver(); } catch (e) { console.warn('first open', e); }
globalThis.__shredGuard?.booted();
