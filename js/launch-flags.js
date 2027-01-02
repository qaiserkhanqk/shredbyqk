// Launch switches (department finding R2, 18 Dec 2026). Each one turns one launch feature off on its own without a
// code change elsewhere. Every default is the behaviour the app had before the switch existed, so shipping this file
// changes nothing. How to roll each one back: docs/launch/flags.md.
//
//   usageEvents   counting for measurement (js/usage.js): Home visits, card opens, wins seen, lifecycle milestones,
//                 quick starts. Off: nothing new is counted (and so nothing can ever be uploaded). The member's own
//                 records, plans and wins are untouched; only the counting stops.
//   entryLinks    campaign links, the invitation after a workout and the acquisition events (js/entry-ui.js,
//                 js/acquisition.js). Off: a link opens the app normally (its code is still wiped from the address
//                 bar), no invitation is offered and no acquisition event is recorded. The two starts stay.
//   scoringV2     hook for the new leaderboard scoring rule (SCORING.v2From in js/leaderboard.js, added separately).
//                 Off: the scoring code should use the previous rule for every week. This file only defines the
//                 switch; js/leaderboard.js reads it in SCORING.ruleFor (wired 18 Dec 2026).
//   shortPlan     "Build my plan" short path (QK client-journey brief §2 step 6, 19 Dec 2026): About you, the goal,
//                 Lifestyle (it holds the injury or limitation question, a constraint that changes today's action),
//                 the training questions, then the editable plan preview. Body measurements, food targets, the
//                 health extras (Cycle offer, devices) and blood results are asked later, where they are used.
//                 On since 20 Dec 2026 (QK). Off: the full sign-up, unchanged.
//   studioShell   QK Studio preview shell (QK Wellness Lab brief §02.5 / §03, 20 Dec 2026): the new look and five
//                 destinations in QK's order (Training, Nutrition, Home, Longevity, Mind; 21 Dec 2026) on the same routes. On for everyone since 20 Dec 2026 (QK).
//                 Off: the classic app, unchanged. ?qkTheme=studio / ?qkTheme=classic override it
//                 for one page load (js/studio-shell.js).
//   rehabReports  Injury & Recovery reports (Injury & Recovery brief 02, 25 Dec 2026): the private weekly rehab report,
//                 the "Injury & Recovery" chapter of the monthly report, their print and private copy, and the one
//                 opt-in Monday reminder (js/rehab-period.js, js/rehab-period-view.js, js/rehab-period-ui.js).
//                 Read-only: they prescribe nothing. On. Off: the links and the chapter are not drawn and no report
//                 is made; the weekly review and monthly card keep their corrected rehab counts.
//   rehabLimitsToCoach  sends a consenting member's functional limits to their coach as fixed codes (js/sync.js
//                 coachLimits). OFF: it is a new outward flow of health-adjacent data and waits for QK's decision.
//                 Off: nothing about rehab is added to the coach's weekly record.
//   irLaterEntryPreview  Injury & Recovery, camera: show (never commit) a later-phase start. OFF. Needs a signed entry
//                 table per condition (js/ir-entry.js), which does not exist. Off or on: every plan starts in phase 1.
//   irReportText  Injury & Recovery, scan or report: a text reader for report files (js/rehab-report-text.js). OFF.
//                 Adapter only: no reader is built in, nothing is sent, and its output can never change a plan.
//   irDailyCard, irEpisodes, irRoutes, irSportLoadRules, irService
//                 Injury & Recovery brief (25 Dec 2026, care helper). Only irDailyCard ships on: it is a clearer first
//                 screen for the plan the member already has. The other four gate new automation and stay off until
//                 a clinician signs the content or a provider is connected (docs/injury-recovery/care.md).
//   Longevity (five-star roadmap, 25 Dec 2026). Four switches, each OFF until QK says so. Off: the screen is exactly
//   as it was before the switch existed. None of them is a safety gate (the under-18 gate on the blood screens,
//   js/bloods-age.js, is always on and has no switch).
//   lgEarlier      "Earlier results of the five checks" on Metabolic Health, worked out from the one dated history
//                  (js/lg-history.js, 26 Dec 2026). The switch only shows the list; nothing is lost while it is off.
//   bioChange      Biological Age: "What changed since your last estimate" (which of the nine results moved it).
//   sampleDateFix  "Wrong sample date?" on a blood report: move every result of one sample to the right day
//                  (js/bloods-stage.js correctCollectionDate).
//   bloodCsv       "Download as a spreadsheet file" on the Bloods page: a CSV made on the phone, never uploaded.
//   faithReminders  Training reminders keep clear of prayer times, of Friday prayer and of iftar in Ramadan mode
//                 (js/reminders.js faithWindows, 25 Dec 2026, Pakistan and UAE fit). Only ever for a member who has
//                 switched prayer times on herself. Ships OFF: reminders go out at the times they always did.
//   microsSupplements  The member's own supplements beside the food figures on the "Vitamins and minerals" card, and one
//                 line when food and supplements together pass an upper level (js/micros-supp.js, five-star roadmap
//                 batch 4, 25 Dec 2026). OFF by default: QK decides. Off: the card reads food only, as before.
//   microsGapFoods  Everyday foods for the nutrients the member's 7-day average runs under, with her diet, allergy and
//                 condition rules applied (js/micros-gap.js, 25 Dec 2026). OFF by default: QK decides. Off: no such block.
//   microsTrend   The last 4 or 12 weeks of the eight main vitamins and minerals, week by week (js/micros-trend.js,
//                 25 Dec 2026). OFF by default. Off: the card has "Today" and "7-day average" only, as before.
//   microsPackagedSodium  A scanned packaged food's own label sodium counts in the card's sodium line
//                 (js/micros-main.js sodiumFloor, 25 Dec 2026). OFF by default. Off: the line is as before.
//   microsUrdu    The card's own lines in Urdu when the member reads the app in Urdu (js/micros-ur.js, 25 Dec 2026).
//                 OFF by default: the Urdu has NOT been read by a native reader. Off: the card stays in English.
//   microsDoctorTargets  A field on each nutrient for the daily target the member's own doctor or dietitian gave her; that
//                 row is then measured against it (js/micros-target.js, 25 Dec 2026). OFF by default: QK decides.
//                 Off: no field, and a saved target is ignored.
//   suppCheckFullFood  "Check what I take" reads its "enough from food" from every recipe ingredient with a figure
//                 (js/micros.js) instead of 10 plain foods (js/suppcheck.js foodIntake, 25 Dec 2026). It would change
//                 supplement verdicts, so it is OFF and must stay off until a clinician has agreed it.
//   render3d      3D anatomy rendering. Not a new switch: it is MOVEMENT_FLAGS.anatomyViewer in js/move-contract.js,
//                 read here under a launch name so there is one list.
import { MOVEMENT_FLAGS, moveFlag } from './move-contract.js';

// 26 Dec 2026, QK: "turn on all features for clients as well. Nothing should be kept aside." Thirteen switches that only waited
// for QK now ship ON for everyone (notes above and beside them that say OFF describe how each one first shipped):
//   rehabLimitsToCoach, irPermit (it can only remove an exercise, never add one), lgEarlier, bioChange, sampleDateFix, bloodCsv,
//   faithReminders, microsSupplements, microsGapFoods, microsTrend, microsPackagedSodium, microsUrdu (draft Urdu), microsDoctorTargets.
// Still off: irAckContinue (it would let a member click past a see-a-doctor stop), irMinorApprovedPaths (its list is empty, so it
// would close rehab to every teenager), irLaterEntryPreview, irReportText, irRoutes, irService (nothing behind them yet), and
// irEpisodes, irSportLoadRules, guidedWalk, suppCheckFullFood (new health rules that need a named clinician).
export const LAUNCH_FLAGS = Object.freeze({
  usageEvents: true,
  entryLinks: true,
  scoringV2: true,
  shortPlan: true,   // 20 Dec 2026: QK "Turn on everything"
  studioShell: true, // 20 Dec 2026: QK "Turn on everything"
  rehabReports: true,        // 25 Dec 2026: read-only reports of the member's own records
  rehabLimitsToCoach: true, // 25 Dec 2026: new outward flow; stays off until QK decides
  // 25 Dec 2026 (Injury & Recovery brief, section 05; camera helper). OFF: new therapeutic automation stays off until a
  // clinician signs. On, it only lets the plan screen SHOW a later-phase proposal (never commit one), and only for a
  // condition with a signed entry table in js/ir-entry.js ENTRY_TABLES. That table is empty, so on or off every plan
  // starts in phase 1.
  irLaterEntryPreview: false,
  // 25 Dec 2026 (Injury & Recovery brief, section G; camera helper). OFF: reading the words of a report
  // (js/rehab-report-text.js). No reader is built in and no file leaves the phone; on, it still reads nothing.
  irReportText: false,
  // 25 Dec 2026 (Injury & Recovery brief, helper "safety"). Both ship OFF, which is the safe side.
  irAckContinue: false,        // true puts back "I understand, continue" after a see-a-doctor or get-assessed sign at the rehab start
  irMinorApprovedPaths: false, // true limits ages 13 to 17 to js/ir-safety.js MINOR_APPROVED_PATHS (empty until a clinician signs a list)
  // 25 Dec 2026 (Injury & Recovery brief, care helper). How each rolls back: docs/injury-recovery/care.md.
  irDailyCard: true,       // the one daily card and its "Something changed?" / "Why this plan?" sheets. Shows the plan the app already had; adds no exercise, dose or rule. Off: the previous rehab screen, unchanged.
  irEpisodes: false,       // more than one open injury with one combined daily plan (js/ir-episodes.js). OFF: the rule for what one injury forbids another is a judgement no clinician has signed.
  irRoutes: false,         // activating any of the 200 proposed routes (js/ir-catalogue.js). OFF: no route has a signed clinical record.
  irSportLoadRules: false, // acting on reported sport load (js/ir-load.js). OFF: no signed workload values. Reporting sport is still possible; it only counts.
  irService: false,        // case states and a named reviewer (js/ir-service.js). OFF: no provider is connected, so every plan reads "unmonitored".
  // Removal-only filter for recorded restrictions (js/ir-permit.js). Off: its exercise lists are judgement and no physiotherapist has reviewed them.
  irPermit: true,
  // 26 Dec 2026 (Longevity brief). Rollback notes: docs/longevity/fitness-age-2026-12-26.md.
  longevityHistory: true, // saving, correcting and confirming Fitness Age checks. Off: read-only. Every saved result stays visible and the older, conflicting sum never comes back.
  guidedCheck: true,      // the goal question and the short guided check on the private Longevity screen (js/lg-physical.js). Off: not drawn; its saved records stay.
  guidedWalk: false,      // the four-metre walk inside it. OFF until a clinician has reviewed the self-guided protocol.
  lgEarlier: true,     // 25 Dec 2026, Longevity roadmap gap 2: off until QK switches it on
  bioChange: true,     // gap 3
  sampleDateFix: true, // gap 4
  bloodCsv: true,      // gap 8
  faithReminders: true, // 25 Dec 2026: new behaviour, off until QK switches it on (docs/launch/flags.md)
  microsSupplements: true, // 25 Dec 2026: new, waits for QK (docs/roadmap/micronutrients.md)
  microsGapFoods: true, // 25 Dec 2026: new, waits for QK
  microsTrend: true, // 25 Dec 2026: new, waits for QK
  microsPackagedSodium: true, // 25 Dec 2026: new, waits for QK
  microsUrdu: true, // 25 Dec 2026: new, waits for QK and a native Urdu reader
  microsDoctorTargets: true, // 25 Dec 2026: new, waits for QK
  progressTrial: false, // 27 Dec 2026 (safety brief, phase 10): the one-line progress experiment (js/progress-trial.js). OFF, and no screen reads it yet: starting it on real members is QK's decision.
  earlySignal: true, // 1 Jan 2027: QK switched it on; its limits wait for a clinician (docs/clinical-review/early-signal.md)
  suppCheckFullFood: false, // 25 Dec 2026: new; changes supplement verdicts, so it waits for a clinician
});
export const LAUNCH_NAMES = Object.freeze([...Object.keys(LAUNCH_FLAGS), 'render3d']);

/** Per-device override (owner testing only, never synced). The shipped defaults above are what everyone gets. */
export const LAUNCH_KEY = 'shred_launch_flags_v1';
const saved = storage => { try { return JSON.parse(storage?.getItem(LAUNCH_KEY) || '{}') || {}; } catch { return {}; } };

export function launchFlag(name, storage = globalThis.localStorage) {
  if (name === 'render3d') return moveFlag('anatomyViewer', storage);
  if (!(name in LAUNCH_FLAGS)) return false;
  const v = saved(storage)[name];
  return typeof v === 'boolean' ? v : LAUNCH_FLAGS[name];
}
export function setLaunchFlag(name, on, storage = globalThis.localStorage) {
  if (!LAUNCH_NAMES.includes(name)) throw new Error('unknown switch');
  if (name === 'render3d') throw new Error('render3d is MOVEMENT_FLAGS.anatomyViewer: use setMoveFlag');
  const f = saved(storage); f[name] = !!on;
  try { storage.setItem(LAUNCH_KEY, JSON.stringify(f)); } catch {}
  return f;
}
/** All switches with their current value, for diagnostics. */
export const launchState = (storage = globalThis.localStorage) => Object.fromEntries(LAUNCH_NAMES.map(n => [n, launchFlag(n, storage)]));
export const RENDER3D_DEFAULT = MOVEMENT_FLAGS.anatomyViewer;
