# Scenario traceability — movement brief, 15 Dec 2026

All runs: `NODE_PATH=/Users/qaiserkhan/shredbyqk-device/node_modules TZ=Asia/Dubai node tests/<file>`. Synthetic data only.
"Tested with fixtures" is the highest level reached by anything here.

| ID | Test file | What the test proves | Status |
|---|---|---|---|
| Q01 | tests/move-contract.test.mjs | 30 fps, 15 fps and noisy tiers, mirrored selfie and 90° rotated phone give the same side, lowest angle (±2–4°) and count; interpolated 60 fps display frames are never counted or measured; saved rep rows identical | tested with fixtures |
| Q02 | tests/move-contract.test.mjs | setup movement not counted; no rep counted while the wrist is hidden, a second person is near, or tracking drops; the same person is re-acquired; elbow feedback withheld then restored | tested with fixtures |
| Q03 | tests/q03-gait.test.mjs (+ tests/qk-1215-p0.test.mjs) | 0.59 / 0.61 boundary unchanged; normal, left and right differences on the right side; far leg hidden only at its contacts (median confidence high) → one leg, no both-sides reassurance — **this failed on b5c889b and is fixed in js/gait.js**; still foot; partial occlusion; 1.5 s gap | tested with fixtures |
| Q04 | tests/set-coach.test.mjs | a helpful cue is remembered ("followed", not "caused"); a failing cue swaps once to the reviewed alternative, then stops; prescribed slow tempo never hurried; no fatigue wording; minimal and tracking-only modes | tested with fixtures |
| Q05 | tests/set-coach.test.mjs | 80 kg × 8 bench, 6 done: bounded automatic rest + load proposal (Keep is default); RIR 3 → keep weight; RIR unknown → one question; blocked camera evidence removed; wearable / missing sleep has no influence; discomfort → pain check; nothing during a set; late reply refused | tested with fixtures |
| Q06 | tests/set-coach.test.mjs | shortened session, equipment swap, declined move, no cramming, recurring change as version 2, undo, two full reconnect replays → one active plan, correct weekly minutes / sets / volume, completed session untouched, stale decision re-opened, withdrawn evidence flagged | tested with fixtures |
| R01 | tests/rehab-guard.test.mjs | one phone, offline, sensor denied, camera optional: last authorised routine or reviewed alternative; no second device; restriction kept offline | tested with fixtures |
| R02 | tests/rehab-guard.test.mjs | front then side on one phone stay separate trials; no simultaneous 3D or bilateral conclusion | tested with fixtures |
| R03 | tests/rehab-guard.test.mjs | better range + worse symptoms, active restriction, unsigned rule → no progression, next step explained | tested with fixtures |
| R04 | tests/rehab-guard.test.mjs | 115° → 118° with no established margin → no label; different methods → new baseline | tested with fixtures |
| R05 | tests/rehab-guard.test.mjs | red flag → existing safety route; stop / skip / wrong placement / inconsistent sensor → nothing stored, never zero | tested with fixtures |
| P01 | tests/perflab-pairing.test.mjs | unequal fps, unknown offset, drift, swapped views, missing frames, bad calibration each gate the right metrics; timestamps preserved | tested with fixtures |
| P02 | tests/perflab-pairing.test.mjs | real 240 fixture passes; 30 fps duplicated to 60 reports ~30; low-rate input refused for 240 Hz metrics | tested with fixtures |
| P03 | tests/perflab-pairing.test.mjs | 25 queued athletes, resumed transfer, duplicate completion → one report, revoked consent → cancelled and no replay; swapped filenames never cross athletes | tested with fixtures |
| P04–P06 | tests/sport-priority.test.mjs | full registry loop (every sport and role), reused role ids, multiple / unknown roles, injected new sport, contrasting batters, goalkeeper vs winger, padel sides, MMA and boxing styles | tested with fixtures |
| P07 | tests/perflab-pairing.test.mjs | edit, partial approval, report-only, double approval, simultaneous staff edit (stale → re-open), failed notification | tested with fixtures |
| P08 | tests/perflab-pairing.test.mjs | athlete before approval, unrelated coach, other club, expired media link, old consent | tested with fixtures |
| P09 | tests/perflab-pairing.test.mjs | demo, no GPU, rejected clip, timeout → no result, recovery choices | tested with fixtures |
| P10 | tests/perflab-pairing.test.mjs | one plant event record (time, side) used by views, avatar, graph and export; ambiguous contact marked; nothing invented | tested with fixtures |
| X01 | — | No storage format, migration or saved record changed by this branch. Old gait reports keep their stored numbers; a re-analysis of an old clip may now leave out guessed far-leg steps. | not run (no migration to test) |
| X02 | tests/move-ui.cjs (part) | Reduced motion (replay never starts on its own), right-to-left layout mirrors, 44 × 44 buttons, axe WCAG A/AA clean. Urdu / Roman Urdu wording and large text not run: the new lines are English only and behind switches that are off | partly tested with fixtures |
| UI | tests/move-ui.cjs (`AXE_PATH` to axe.min.js) | move-preview.html: replay clock keeps time across views, recorded vs estimated label, 0.25× speed, scrub, skeleton drawn; review line; Accept / Keep original / Edit / Undo; rehab three questions and Try again / Skip; coach queue, workspace, angle gaps; athlete receipt before / after approval; no banned words; coach.html queue hidden and not loaded when off, shown when on; the app never loads the screens when off | tested with fixtures (browser, 38 checks) |
| SRV | server/body3d/tests/test_paired.py | paired upload: consent required, bad manifest refused, loose sync / unknown offset / rate mismatch / dropped frames / same view withhold only alignment, padded 60 fps counted as 30, bad calibration, two-camera 3D refused (not built), thresholds equal to js/capture-timing.js | tested with fixtures (11 checks) |
