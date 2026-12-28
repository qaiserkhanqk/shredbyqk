# Studio: health · brain · rehab (20 Dec 2026)

Branch `claude/st-health`, from `claude/studio` at 5f5659d5. Brief §02 (realistic 4D), §07 (Injury rehab), §08 (Brain),
§09 (My Health, blood reports), §10 surface table, appendix checks. Everything sits behind the Studio gate (`isStudio()`);
classic is unchanged (proved below). Screenshots, frame rates and pixel comparisons are **browser emulation** (headless
Chromium, software WebGL on a loaded machine), not phone results.

## What was built

| File | What |
|---|---|
| `js/studio-health.js` | One Studio panel per route, inserted under the route's heading; the classic screen stays below it, unchanged. Loaded by one line in `tab()` (`js/app.js`) only when `isStudio()`. Links its own stylesheet. Stops every 4D view when the route changes or the screen stops being shown. |
| `js/studio-health-data.js` | Pure readers: rehab completion, side/region/phase/week, symptom entry and correction, knee reading (clinician vs estimate), the seven-day brain view, blood rows, body callouts, the time scrubber, the share view, watch vs clinic VO₂ max. |
| `js/studio-4d.js` | The 4D player on the app's own engines. Clock (time, playing, speed) and camera (yaw, pitch, zoom) are separate objects. Drag, pinch, wheel, double-tap reset, Play/Pause, ¼ speed, slider, ±1/24 step, arrow keys. "Illustrative motion" label, a "Describe this motion" text, a labelled still. Lost-context, no-WebGL, reduced-motion and slow-device fallbacks. Adapters: knee = `js/skeleton3d.js` + `js/muscles3d.js` (BodyParts3D); heart = `js/heart3d-worker.js`; nerve cell = `js/studio-neuron.js`. |
| `js/studio-neuron.js` | The kit's `neural.js` drawing as a module, its own timer and pointer code removed so the player owns time and camera; the loop is seamless (whole laps per period). Reads no record. |
| `js/heart3d-worker.js` | Additive: an `illus` message (draw one illustrative cycle at the page's phase and camera: no pulse, no sway, no timer), a lost-context notice, and two test hooks (`lose`, `probe`). Classic never sends these; its pulse path is unchanged. |
| `css/studio-health.css` | Scoped to `html[data-qk-theme="studio"]`; 44 px targets, reflows at 320 px, reduced motion, forced colours, print. |
| `img/studio/rehab-leg.webp`, `heart-still.webp` | Kit concept art, WebP q60 (24 KB, 39 KB), credited in `img/studio/CREDITS.md`, labelled on screen. |
| `sw.js`, `package.json` | The four modules added to the offline shell (required by `tests/sw.test.mjs`); the unit suite runs `tests/studio-health.test.mjs`. |

No second 3D engine, no new tab, no new router, no new top-level stored key. The kit's demo data, dates and fixed canvas
were not used.

## Routes

Status: working = real records, real actions; illustrated = a labelled illustration; summary = a Studio card over the
classic page, whose own controls do the work.

| Route | Status | Primary action | Data source | Flag | Test | Outstanding |
|---|---|---|---|---|---|---|
| longevity / health (My Health) | working | Open / Add blood results | `S.longevity.bloods`, `S.vitals`, `S.fitage` (family history is not read: only its own screens may) | Studio gate | ui: "My check-up" first, sources shown | — |
| bloods | working | Tap an area / Add blood results | `S.longevity.bloods` through `js/bloods.js` validation | Studio gate | unit + ui | No clinician-review field exists yet: rows say "Not reviewed by a clinician" unless a record carries `clinicianReviewed: true` |
| bloods → heart | illustrated | See an illustrative heartbeat | none | Studio gate | ui: worker pixel checksums | — |
| brain | working | Rate today's focus; Daily check-in | `S.brainCheck.focus` (new, today-only list under an existing personal key), `S.moodLog` energy, the app's sleep resolver | Studio gate | unit + ui | Focus rating is new: there was no focus record before |
| brain → nerve cell | illustrated | How nerve cells signal | none | Studio gate | ui: same frame after a different rating | — |
| braincheck | summary | Start a check | `S.brainCheck` | Studio gate | ui: interrupted task stays incomplete | — |
| rehab | working | Log symptoms | `S.rehab.active` (+ `symptoms`, new list in the plan record) | Studio gate; scan rules fail closed | unit + ui | Video replay with a synced angle: **unavailable** (no recorded video is kept), said on screen |
| rehab → Knee motion | illustrated | Knee motion | none (illustrative curve) | Studio gate | ui: pixels, lost context, reduced motion, slow device, 20 entries | — |
| calm, cycle, fitage, vitals, bodycomp, gut, skin, skinroutine, skincheck, hair, scalp, senses, family | summary | the classic page's first control (hidden when that control is hidden or gated) | their existing records | Studio gate | ui: panel present, no sideways scroll at five widths | A full Studio redesign of these pages was not done |
| hearing | unavailable to clients | — (the router sends it to senses while `listeningPractice` is off) | — | `listeningPractice` | ui | — |

## Requirements, and where they are met

**4D (§02).** Camera is separate from time: `makeClock` / `makeCamera` (unit-tested: turning, dragging and pinching never
move time; time controls never move the camera). Releasing the slider leaves the frame still (pixel-identical after
400 ms). Pause at 50 %, turn 90°, turn back: the 50 % frame is drawn again exactly. Pause at 50 %, turn 90°, resume for one
frame at ¼ speed, pause: time 0.5009, pixel difference to the paused frame 0.004 (a full 25 % step differs by 2.05), and
the resumed frame equals the frame drawn by scrubbing to its time. The heart is drawn by the pulse worker in an
illustrative mode that never reads a pulse: paused, its pixels do not change; moved to another phase, they do (checksums
read in the worker, since its canvas is transferred). The nerve-cell drawing reads no record (unit test on its source) and
is pixel-identical after a different focus rating. Each view has a "Describe this motion" text and a labelled still. It
loads on request only, is disposed on route change and when its screen is hidden; lost context shows the still with a
message and keeps time; reduced motion starts paused on a still frame.

**Slow devices.** Playback that runs below about 15 frames a second ([J]) pauses once on its frame with a note; the slider,
steps and turning still work. In emulation the knee draws at about 2 frames a second while playing and 2.2–2.7 while being
turned (software WebGL on a machine running several browser tests at once), so emulation takes the still path. This says
nothing about phones: measure on the iPhone.

**Rehab (§07).** "9 of 12 planned" and "75 %" come from one `rehabProgress` record: done = days with a check-in since the
plan started; total = Σ phase minimum weeks × sessions per week ([J]; null for surgeon-timed plans, so no percentage).
Worded as completion only ("not healing"). Side, region, week and phase from the plan. Symptom entry: tap upper, middle or
lower hamstring on the image or choose from the text list; confirm side, place, pain 0–10, soreness 0–10, context and
time; a review screen; Change; correction keeps the earlier values beside the new ones; pain above the plan's limit says
so and links Help now; no diagnosis wording. Knee motion (illustrative) is separate from My movement (the person's own
recordings). A clinician's value is labelled "Recorded by a clinician"; a phone value "Phone estimate (about)"; no
measurement shows "Not measured. No angle"; a recording below the quality floor offers a retake. Nothing on the page can
move a phase: with the old scan switches on and the rules unsigned, every Studio control was used and the plan record was
identical afterwards (symptoms excepted, a separate list). Escalation, decision G's urgent hold and patch 01's fail-closed
scan rules are untouched (their code is not edited; `tests/rehab-scan-ui.cjs` passes). The symptom location persists after
a reload. Back returns to Training.

**Brain (§08).** Lateral illustration labelled "Illustration, not a scan"; "You rated focus 8"; last sleep with its source;
mental energy in its own words; the daily check-in. View week: seven days, a missing day is an empty slot and a break in
the line, never 0; each column keeps its own unit; no combined grade. A prior day opens read-only; Back to today. Help now
is on the page and opens the help screen without AI. A brain-speed task left part-way saves nothing.

**Bloods (§09).** Rows keep the qualifier ("< 5 U/L"), unit, the lab's reference text, date and source; a unit that does
not match the value, an unknown marker or a future date goes to "Needs checking"; a missing range says "No reference range
saved" and is not judged; results older than a year ([J]) are marked; deleted rows are gone. "Confirmed by you" is separate
from "Reviewed by a clinician". The body view has up to three area callouts plus Lungs ("Lung function not assessed" when
there is no lung test) and a full list below; an area opens its records with a time slider across report dates. Callouts
carry counts only. The share view hides every value, unit and range; no value enters the URL or a canvas. Offline, the
saved results still show. Watch VO₂ max and a clinic test are kept as separate observations. Duplicate imports merge
(`mergeResults`); results on this phone are refused to another account (`owner.check`).

## Results (browser emulation unless marked unit)

- `tests/studio-health.test.mjs` (unit): **67 checks pass** in Asia/Dubai and Asia/Karachi.
- `tests/studio-health-ui.cjs`: **all 74 checks pass** on the final code, run with the test runner in Asia/Dubai and again in Asia/Karachi (the run before the last small change also passed). Emulated knee: 1.2–1.6 frames a second playing (so it paused itself on its frame with the note), 2.2–2.7 while turned. Every route at 320, 375, 390, 402 and 430 px: no sideways scroll, a Studio
  panel on the screen it opens, no page errors. Screenshots: `docs/review/studio-2026-12-20/shots/health-brain-rehab/`
  (`<route>-<width>.webp`, 95 files).
- Classic unchanged, run through the lock: `anatomy-viewer-ui` 29/29, `rehab-scan-ui` all passed, `organ-records-ui` passed
  in Dubai and Karachi, `journey-longevity-ui` 12/12, `studio-shell-ui` 33/33 (includes "classic: no Studio stylesheet,
  font or image is requested").
  After the last changes, `studio-shell-ui` (33/33) and `rehab-scan-ui` (all passed) were run again.
- Unit suite (`npm run test:unit`), Asia/Dubai: everything passes except two items that are not from this branch:
  `journey-trust` 2 failures (the same 2 fail on the base commit 5f5659d5), and the `domaintrain-perf` timing check
  ("monthly report under 100 ms at ×4": 101 ms and 113 ms while the machine's load average was about 20; it passes when run
  alone). Asia/Karachi: the suite stops at a test that requires TZ=Asia/Dubai (by design); the new test passes in Karachi.

## Open items

1. **Phone check of the 4D views.** Only emulation was measured. Check frame rate, heat and memory on the iPhone; if the
   knee is slow there too, it already shows still.
2. **Clinician review of blood rows** needs a real field and a way to set it (for example a clinic import). Until then
   nothing says "Reviewed by a clinician".
3. **Recorded-video replay with a synced angle** is not possible: the app does not keep recordings. The page says so.
4. **Summary routes** (calm … family) have a Studio card only; their pages below are the classic ones in the Studio look.
5. The 20-entries test once found a knee view left in the rehab panel after a Train tap. Views now also stop as soon as
   their screen is hidden (a MutationObserver on the screen), and the test passes; why the route hook did not stop it first
   was not pinned down.
6. `[J]` judgement values to review: 15 frames a second for the slow-device still; plan total = Σ minimum weeks × sessions a
   week; a blood result older than 365 days is "older than a year"; the step size of 1/24 of a cycle.
