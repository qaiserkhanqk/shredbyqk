# QK Atlas v2: integration record (18 Dec 2026)

Supplied as `QK-Atlas-Final.zip` (checksums verified against its `SHA256SUMS`; patch target 7119688c, applied cleanly at
`claude/integrate` dbdce363). Staging only: **off for everyone** until acceptance testing and the asset-rights review.

## How to turn it on

- Web preview, one browser tab: add `?atlas=1` to the address (kept for that tab even if a campaign link cleans the
  address bar; `?atlas=0` turns it off again).
- Native app (no address bar): Owner preview card in Settings (tap the app version seven times), then
  "QK Atlas 3D views (staging, this phone only)". Stored as `atlasV2` in `js/proto-flags.js`; default `false`.
- One gate for all three hooks: `atlasOn()` in `js/proto-flags.js`.

## Where it appears (one "Explore" button per screen, appended under the screen's own content)

| Department | Screen id | Opens on |
|---|---|---|
| Everyday training | `train` | Movement (scripted squat) + this month's logged sets |
| Performance Lab | `perflab`, `lab` | Movement |
| Biomechanics | `combine`, `gait` | Movement |
| Injury rehabilitation | `rehab` | Movement (bones and muscles) |
| Skin health | `skin`, `skincheck` | Skin & scalp |
| Hair and scalp | `hair`, `scalp` | Skin & scalp, on the scalp |
| Brain health, neuroscience | `brain` | Brain (cortex); Deep brain one tap away |
| Cardiovascular | `vitals` | Heart (scripted beat; says it does not read your pulse) |
| Longevity | `longevity` | Body systems |
| Nutrition | `food` | Food (bowl + weighed-meal calculator) |
| Monthly progress | `progress` | Body systems + this month's logged sets |
| Monthly report | `#bxReport` sheet | Body systems + the report's own headline lines (training, form, cardio, nutrition, recovery, habits, skin, hair, biomechanics, rehab only; never mind, cycle or bloods) |
| Movement replay | replay "More" row | Movement; pauses the recorded replay first; the replay keeps its own measured frames |

## What it never does

No upload, no analysis of the local photo or video (object URL only, released on close), no change to any measurement,
score, calorie or coaching rule, no personal data in the models. Numbers shown inside the viewer are the app's own
logged records or the monthly report's lines, in a separate "records" box, labelled as such.

## Shred changes to the supplied package

1. `.mjs` → `.js` (`js/atlas-v2/host.js`, `reuse.js`, `viewer.js`): the iOS wrapper may not serve `.mjs` as
   JavaScript, and the repo's wording checks only read `.js`.
2. Gate: `?atlas=1` only → `atlasOn()` (URL, tab latch, or the `atlasV2` switch for the native app).
3. `host.js`: `combine` and `scalp` screens added; `health` removed (it opens Longevity since 17 Dec 2026);
   deleted sets no longer counted in the month strip.
4. `viewer.js`: the lost-graphics handler returned early once the viewer is closed (closing called `loseContext()`
   and the late event wrote to removed elements: a page error on every close).
5. `host.js`: Escape and the browser's close request now close the viewer directly. The dialog's own
   cancel-then-close path was seen to stall for more than 5 s while the page was busy drawing.
6. `sw.js`: the three modules added to the offline shell, cache `shred-qk-v290` → `v291` (renumber at merge).
   Models (`models/atlas-v2/*.bin`, 18.2 MB) are not precached; they load on demand, cache-first.

## Measured (18 Dec 2026; not a phone)

MacBook Air M1, Chrome 156 in the Claude browser pane (ANGLE Metal), 375 × 812 viewport, pixel ratio 2, local server:
first open 308 ms; view switch 29–169 ms; draw time per frame, GPU work included (forced with `readPixels`),
median 2.9–4.3 ms, worst 8.1–14.1 ms; JS heap 35 MB before, 41 MB open, 41 MB after closing (no forced garbage
collection). Bytes per view, fetched once per session: Movement 3.43 MB (the app's own skeleton and muscle GLBs),
Skin 5.45 MB, Brain 1.56 MB, Deep brain 2.77 MB, Heart 0.64 MB (the app's own heart GLB), Body 5.40 MB, Food 3.02 MB;
viewer modules 0.22 MB. Real frame rate could not be measured (the pane was hidden, so animation frames were
paused); headless software rendering (SwiftShader) gives about 1 frame a second and is not a guide to a phone.

## Rollback

- Instant, no deploy: leave the switch off (default). Without `?atlas=1` or the switch, no Atlas module or model is
  requested (tests/atlas-v2-ui.cjs, section 1).
- Code: `git revert <the Atlas commit>`; or by hand: remove `js/atlas-v2/`, `models/atlas-v2/`, the `atlasOn` import
  and block in `js/app.js`, `js/move-ui.js`, `js/brain-today-ui.js`, the `atlasV2` entry and `atlasOn` in
  `js/proto-flags.js`, the `opAtlas` line and handler in `js/ownerpreview.js`, the three `js/atlas-v2/` lines in
  `sw.js` (bump the cache again), the `viewer.js` exception in `tests/wording-sweep.test.mjs`, and the two tests.

## Still open before any client sees it

- Physical iPhone: touch rotation, pinch, VoiceOver, memory and frame rate on a named device (not done; headless
  software rendering only).
- Rights: fsaverage5 (nilearn, BSD) and ENIGMA (BSD) attribution is in `models/atlas-v2/CREDITS.md`; the supplier
  asks for a commercial-use check of the cortical template. BodyParts3D is CC BY 4.0 (already credited in the app).
- Two 3D viewers now exist on training and rehab (the app's anatomy viewer and Atlas Movement). Pick one before launch.
- `viewer.js` (219 KB) is in the offline shell, so every install downloads it even with the switch off.
