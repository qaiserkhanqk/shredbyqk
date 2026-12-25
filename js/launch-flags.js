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
//   Longevity (five-star roadmap, 25 Dec 2026). Four switches, each OFF until QK says so. Off: the screen is exactly
//   as it was before the switch existed. None of them is a safety gate (the under-18 gate on the blood screens,
//   js/bloods-age.js, is always on and has no switch).
//   lgEarlier      "Earlier results" on Fitness Age and Metabolic Health (fitness estimates, blood pressure readings
//                  and the five-check counts the member saved before). The dated list is KEPT whether this is on or
//                  off, so nothing is lost while it is off; the switch only shows it.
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

export const LAUNCH_FLAGS = Object.freeze({
  usageEvents: true,
  entryLinks: true,
  scoringV2: true,
  shortPlan: true,   // 20 Dec 2026: QK "Turn on everything"
  studioShell: true, // 20 Dec 2026: QK "Turn on everything"
  lgEarlier: false,     // 25 Dec 2026, Longevity roadmap gap 2: off until QK switches it on
  bioChange: false,     // gap 3
  sampleDateFix: false, // gap 4
  bloodCsv: false,      // gap 8
  faithReminders: false, // 25 Dec 2026: new behaviour, off until QK switches it on (docs/launch/flags.md)
  microsSupplements: false, // 25 Dec 2026: new, waits for QK (docs/roadmap/micronutrients.md)
  microsGapFoods: false, // 25 Dec 2026: new, waits for QK
  microsTrend: false, // 25 Dec 2026: new, waits for QK
  microsPackagedSodium: false, // 25 Dec 2026: new, waits for QK
  microsUrdu: false, // 25 Dec 2026: new, waits for QK and a native Urdu reader
  microsDoctorTargets: false, // 25 Dec 2026: new, waits for QK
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
