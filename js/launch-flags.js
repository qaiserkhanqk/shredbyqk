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
