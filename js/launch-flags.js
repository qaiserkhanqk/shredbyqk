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
//   render3d      3D anatomy rendering. Not a new switch: it is MOVEMENT_FLAGS.anatomyViewer in js/move-contract.js,
//                 read here under a launch name so there is one list.
import { MOVEMENT_FLAGS, moveFlag } from './move-contract.js';

export const LAUNCH_FLAGS = Object.freeze({
  usageEvents: true,
  entryLinks: true,
  scoringV2: true,
  shortPlan: true,   // 20 Dec 2026: QK "Turn on everything"
  studioShell: true, // 20 Dec 2026: QK "Turn on everything"
  rehabReports: true,        // 25 Dec 2026: read-only reports of the member's own records
  rehabLimitsToCoach: false, // 25 Dec 2026: new outward flow; stays off until QK decides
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
  irPermit: false,
  // 26 Dec 2026 (Longevity brief). Rollback notes: docs/longevity/fitness-age-2026-12-26.md.
  longevityHistory: true, // saving, correcting and confirming Fitness Age checks. Off: read-only. Every saved result stays visible and the older, conflicting sum never comes back.
  guidedCheck: true,      // the goal question and the short guided check on the private Longevity screen (js/lg-physical.js). Off: not drawn; its saved records stay.
  guidedWalk: false,      // the four-metre walk inside it. OFF until a clinician has reviewed the self-guided protocol.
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
