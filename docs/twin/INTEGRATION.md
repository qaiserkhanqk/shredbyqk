# Review my body — integration of the QK twin kit (18 Dec 2026)

Branch `claude/digital-twin-090c68`, from `claude/integrate` at `0cf81c58`. Switch: `PROTO_FLAGS.bodyReview`, **off**.

## What it is

One button, "Review my body", under the weekly report on Progress. It opens a full-screen private page that puts the
person's own records side by side: steps, sleep, mood, resting pulse, waist, HbA1c typed in from a lab, estimated
VO₂ max, training load and completed workouts. Worked out on the phone; nothing is sent. It never changes the plan by
itself: goal choices go through the existing goal record with a preview, Confirm, and Undo. In Mind, a six-cue
attention practice (arrows by default, tones only on Start). No new tab, Today is not touched.

## Files

| Path | What |
|---|---|
| `js/twin/core.js` | Kit core (snapshot, trend, compare, baseline, lab results, pattern, muscle, environment, review, month). |
| `js/twin/bridge.js` | Kit bridge (unchanged apart from `.js` imports). |
| `js/twin/host.js` | Kit `attach()`; now requires `isCurrent`, refuses an aborted signal, guards every action, disposes once. |
| `js/twin/view.js` | Production renderer (shadow DOM, app colours, reduced motion, logical properties). Replaces the kit view. |
| `js/twin/practice.js` | Six-cue practice with Stop, words with arrows, quiet volume. |
| `js/twin/records.js` | Shred records → twin rows (subject, observations, sessions, monthly report, lapse). |
| `js/twin/twin-ui.js` | Entry, consent, dialog, close/revoke, coaching, anatomy hand-off, workout details, Mind card. |
| `js/app.js`, `js/proto-flags.js`, `js/ownerpreview.js`, `sw.js` | Hooks, switch, owner toggle, cache v297 + 7 files. |
| `tests/twin.test.mjs`, `tests/twin-records.test.mjs`, `tests/twin-ui.cjs` | Tests (registered in `package.json`). |

Not shipped from the kit: `demo.mjs`, `QK-Twin-Preview.html`, `index.html`, sample data, kit `package.json`, kit
checks, `js/atlas-v2/*` and `models/atlas-v2/*` (the Atlas branch `claude/qk-atlas` owns Atlas and reuses the
installed skeleton and heart GLBs; the twin only calls Atlas when `atlasOn()` exists and is on).

## Changes from the kit, and why

- **Skin removed.** The kit tracked a "skin" photo score; a photo quality score is not skin health. Not mapped.
- **HbA1c** only from a verified lab entry in `%` (`bloods.js` `validEntry`); shown result-to-result, never averaged
  over a window ("A single result is a result, not a finding").
- **VO₂ max**: the estimate (`fitnessage.js`) is its own field (`vo2est`, source "estimate"); a lab VO₂ max field
  exists but nothing in Shred records one yet, so it never shows.
- **Unknown is never zero.** Blank step days are missing, not 0; today's partial steps are left out; effort, surface,
  shoe and minutes are "not recorded" unless saved. Withheld comparisons give the reason and the count needed.
- **Sessions** are completed workouts only (no demo, deleted, warm-up or empty sets), grouped by workout id;
  the optional details (effort, surface, shoe, feel) are separate and asked once after a workout, skippable.
- **Pain** comes only from the existing "This hurts" joint flags; the review points to Rehab, never treats.
- **Windows** 7/28/90/365 days, history 730 days [J], stale after 14 days [J], minimum coverage per window from the
  kit (ceil(n × min/7)) [J].
- `trend()` and `muscle()` no longer throw on empty data (kit bug).
- Averages shown at recorded precision (whole steps/beats/minutes) — found by the browser test.
- `[hidden]` forced to `display:none` inside the shadow root — found by the browser test (window buttons showed for
  HbA1c).

## Integration matrix

| Capability | State | Evidence |
|---|---|---|
| Default-off switch (no request, listener, storage, UI) | Implemented, verified | twin-ui "off" checks 1–4, records G1–G4 |
| One entry on Progress, no new tab, Today unchanged | Implemented, verified | twin-ui "on" checks |
| Consent once, "Not now" saves nothing, withdraw | Implemented, verified | twin-ui, J8 |
| Opaque subject, isCurrent on every action | Implemented, verified | P1–P3, H5–H8, twin-ui account switch |
| Close on tab change, sign-out, account switch, Escape | Implemented, verified | twin-ui leaving checks |
| Under-18 hidden | Implemented, verified | G3 (known age only; unknown age allowed [J]) |
| Local-calendar day, wake-day sleep, travel | Implemented (reuses `daily-inputs.js`), verified in unit | H1, J6, J7 |
| 7/28/90/365 comparisons with coverage and reasons | Implemented, verified | A1–A5, J10, twin-ui |
| Dated baseline / latest comparable | Implemented, verified | A6, A7, twin-ui |
| Lab result-to-result (HbA1c) | Implemented, verified | A8, O2, twin-ui |
| Estimated vs lab VO₂ max kept apart | Implemented; lab field has no source in Shred | A9, O3 |
| Training context, shoe/surface change | Implemented, verified | B1–B7, W1–W7, twin-ui |
| Coaching: small win, restart, maintain/new goal/pause/finish with preview + Undo | Implemented (reuses `goalrecord.js`, `personal.welcomeBack`), unit-verified | J1, J2, J9 |
| Monthly report: saved lines, private owner view | Implemented (reads `S.dayBrain.reports`), unit-verified | H2, H3, J4, J5 |
| Movement replay of approved joint frames | **Blocked by design**: athletes receive Perf Lab findings without per-frame curves; replay stays with the coach. Reason is shown. | twin-ui |
| Anatomy hand-off | Implemented: rehab bones and last-workout muscles via existing viewer (`render3d` on); Atlas scenes only after the Atlas merge | H4 |
| Six-cue practice in Mind | Implemented, verified (arrows); tones need a device | twin-ui Mind checks |
| Kill switch / rollback | Implemented | below |
| Brain age, tissue/force/activation inference, diagnosis | Not built (research-only / out of scope by rule) | — |

## Test results (18 Dec 2026, Node 26, TZ Asia/Dubai)

- Kit as supplied: `SHA256SUMS` 33/33 OK; kit `npm test` 18/18 + 100,000-case simulation passed (seed 287).
- `node tests/twin.test.mjs` → `twin: all 47 pass` (includes the 100,000-case run on the ported core).
- `node tests/twin-records.test.mjs` → `twin-records: all 30 pass`.
- `node tests/twin-ui.cjs` → `twin-ui: 32/32 passed`.
- Affected suites: sw, wording-sweep (7/7), ownerpreview (39/39), launch-flags (27/27), daily-inputs (24/24),
  goal-record (100/100), homecontext (23/23), daybrain (131/131), daybrain-report (46/46), brain-mind — all pass.
- Pre-existing failure, not caused by this work: `tests/voicetier.test.mjs` cannot find `@anthropic-ai/sdk`
  (imported by `tools/food-claude.mjs`) in this environment.

## Cost (desktop Chromium, synthetic person)

- Off: 0 bytes, 0 requests. On: 7 modules, about 66 KB uncompressed, loaded only when Progress or Mind is shown.
- First open after consent ≈ 200 ms. 20 open/close cycles: no dialog or view left; JS heap 39.6 MB → 39.6 MB.
- Frame rate and memory on an iPhone are **not measured** (device-only).

## Switching it off and rolling back

1. Leave `bodyReview` off (default). On one phone: Settings → tap the version 7 times → untick "Review my body".
2. Remove: `git revert` the three commits, or delete `js/twin/`, the twin lines in `js/app.js` (search `twin`),
   `bodyReview` in `js/proto-flags.js`, `opBody` in `js/ownerpreview.js`, the seven `sw.js` entries (bump CACHE),
   the three tests and their `package.json` entries.
3. Data: `S.twin` (consent) and `S.workoutContext` (optional details) stay in the person's record and are never
   deleted by switching off; "Turn this review off" withdraws consent and keeps them.

## Merge notes for `claude/integrate`

- `claude/qk-atlas` also edits `js/proto-flags.js` (adds `atlasV2` and `atlasOn`), `js/ownerpreview.js` (opAtlas),
  `js/app.js` imports near the urgent-note import, and bumps `sw.js` CACHE. Keep both flags, both toggles, and renumber
  CACHE above both. `app.js` reads `PROTO.atlasOn` through a namespace import so it works before and after that merge.

## Device-only checks still to do

iPhone 12 Pro Max frame rate and memory; Android; tones with AirPods, wired and no headset; VoiceOver reading order;
large text; Urdu and right-to-left layout; offline restart; WebGL context loss in the anatomy hand-off; Atlas scenes
after the Atlas merge.
