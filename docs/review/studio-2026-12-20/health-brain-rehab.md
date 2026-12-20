# Studio: health · brain · rehab (20 Dec 2026)

Branch `claude/st-health`. Brief §02 (realistic 4D), §07 (Injury rehab), §08 (Brain), §09 (My Health, blood reports),
§10 surface table, appendix checks. Everything is behind the Studio gate (`isStudio()`); classic is unchanged.
Screenshots and frame figures are **browser emulation** (headless Chromium, software WebGL), not device results.

## What was built

| File | What |
|---|---|
| `js/studio-health.js` | One Studio panel per route, inserted under the route's heading; the classic screen stays below. Loaded by one line in `tab()` (`js/app.js`) only when `isStudio()`. Links its own stylesheet. Disposes every 4D view on each route change. |
| `js/studio-health-data.js` | Pure readers: rehab completion, where/phase/week, symptom entry and correction, knee reading (clinician vs estimate), the seven-day brain view, blood rows, body callouts, the time scrubber, the share view, watch vs clinic VO₂ max. |
| `js/studio-4d.js` | The 4D player: separate clock (`t`, playing, speed) and camera (yaw, pitch, zoom); drag, pinch, wheel, double-tap reset, pause, ¼ speed, scrub, step; "Illustrative motion" label; text description; labelled still; lost-context and reduced-motion fallbacks; dispose. Adapters on the app's engines: knee = `js/skeleton3d.js` + `js/muscles3d.js`; heart = `js/heart3d-worker.js`; neuron = `js/studio-neuron.js` (2D). |
| `js/studio-neuron.js` | The kit's `neural.js` drawing as a module, with its timer and pointer code removed so the player owns time and camera; loop made seamless (whole laps per period). Reads no record. |
| `js/heart3d-worker.js` | Added an `illus` message (draw one illustrative cycle at the page's phase and camera, no pulse, no sway, no timer), a `webglcontextlost` notice and a `lose` test hook. Classic never sends these; its pulse path is unchanged. |
| `css/studio-health.css` | Scoped to `html[data-qk-theme="studio"]`; 44 px targets, logical properties, reflows at 320 px. |
| `img/studio/rehab-leg.webp`, `heart-still.webp` | Kit concept art, 720/600 px WebP q60 (24 KB, 39 KB). Illustrations, labelled on screen. |
| `sw.js` | The four new modules added to the offline shell (tests/sw.test.mjs requires every module there). |

No second 3D engine, no new tabs, no new router. The kit's demo data, dates and fixed canvas were not used.

## Routes

| Route | Status | Primary action | Data source | Flag | Test | Outstanding |
|---|---|---|---|---|---|---|
| longevity / health (My Health) | working | Open/Add blood results | `S.longevity.bloods`, `S.vitals`, `S.fitage`, `S.family` | Studio gate | ui: check-up first, sources | — |
| bloods | working | Add blood results (empty) / tap an area | `S.longevity.bloods` via `js/bloods.js` validation | Studio gate | unit + ui: qualifier, units, ref text, stale, mismatched unit, missing range, deletion, share view, URL, offline | clinician-review field does not exist yet: shows "Not reviewed by a clinician" unless `clinicianReviewed === true` |
| bloods → heart 4D | illustrated | See an illustrative heartbeat | none (illustrative) | Studio gate | ui: still when paused, moves only with its own time | — |
| brain | working | Rate today's focus / Daily check-in | `S.brainCheck.focus` (new, today-only), `S.moodLog` energy, sleep resolver | Studio gate | unit + ui | focus rating is new (no earlier focus record existed) |
| brain → neuron 4D | illustrated | How nerve cells signal | none (illustrative) | Studio gate | ui: same frame after a different rating | — |
| braincheck | working (summary over classic) | Start a check | `S.brainCheck` | Studio gate | ui: interrupted task stays incomplete | — |
| rehab | working | Log symptoms | `S.rehab.active` (+ `symptoms`, new) | Studio gate; scan rules fail closed (unsigned) | unit + ui | video replay with synced angle: unavailable (no video is stored) |
| rehab → knee 4D | illustrated | Knee motion | none (illustrative curve) | Studio gate | ui: frame comparison, lost context, reduced motion, 20 entries, fps | — |
| calm, cycle, fitage, vitals, bodycomp, gut, skin, skinroutine, skincheck, hair, scalp, senses, family | working (summary over classic) | the classic page's own first action | their existing records | Studio gate | ui: panel present, no sideways scroll at 5 widths | full Studio redesign of these pages not done |
| hearing | unavailable to clients | (classic `listeningPractice` gate sends it to senses) | — | `listeningPractice` | ui | — |

## Results

See the end of this file (filled in after the runs).
