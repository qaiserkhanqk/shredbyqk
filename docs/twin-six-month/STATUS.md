# What version 340 already does

Written 27 December 2026, before any code was changed. Base commit `519dcd37` (branch `claude/v340-fixes`).
Proof: 21 test files run in Asia/Karachi and again in Asia/Dubai, all passing. "Read" means the code was read, not run.

## Sections

| Section | State at the start | Proof, or what is missing |
|---|---|---|
| 1. One decision everywhere | Partial | Working: `js/decision.js`, `js/twin-coord.js`, `js/twin-consent.js` (tests twin-coord, twin-consent, twin-adapters, decision-v2). Missing: a suggestion that mixes a model's words with one measured fact kept its higher rank (`js/twin-proposals.js`). No "What's up to date?". |
| 2. Organ view and saved results | Partial | Working: a "My saved blood results" fold inside the 3D viewer (anatomy-viewer, anatomy-isolation). Missing: any list outside 3D, trend, corrections, a way to open the original, and text for heart, brain and thyroid. |
| 3. Body view over time | Mostly working | Working: "Review my body" with 7, 30, 90, 180 and 365 days, date slider, first against latest, reasons when not compared (twin-lab). Front, side and back progress photos stay on the phone. Missing: written capture guidance for body photos. |
| 4. Safe "What if?" | Partial | Working: 45 to 20 minutes for today, accept once, undo (decision, codex-p3-stale-offer). Missing: the preview was saved into live data; a changed offer with the same ID was accepted; no week total. |
| 5. Six-month plan | Absent | Only a private month (`js/lg-month.js`), which no screen shows since 26 December. |
| 6. Specialist reports | Partial | Working: closed gate, raw DNA refused, zero weight in scores (specialist, genes-contract, genes-isolation). Missing: the full workflow with made-up reports in a test harness. A missing telomere unit was filled in as "kb". |

## The 14 acceptance cases

| Case | State at the start | Note |
|---|---|---|
| 01 New member, no labs or devices | Partial | Daily plan works. No six-month start. |
| 02 Poor night with a rehab restriction | Working | decision-v2, activity-gate, rehab-stop. A later hold cancels a preview (codex-p3-stale-offer). |
| 03 45 to 20 minute preview | Partial | Preview and cancel wrote to live data. Changed payload was accepted. |
| 04 Two draws on one day | Partial | Stable IDs work in `js/bloods.js`. The organ rows carried no ID. |
| 05 Nine blood markers | Working | lg-core. |
| 06 Result needing attention | Working | lg-core, twin-coord, lg-privacy. |
| 07 Viewer and text results | Partial | Nothing for organs without a model. |
| 08 Camera, device and network fallbacks | Partial | Fallbacks exist. Browser proof needed. |
| 09 Six-month dates and pauses | Absent | |
| 10 Specialist gate closed on every route | Partial | Gate is closed. Each safeguard was not tested alone. |
| 11 Raw DNA refused | Working | tw-genetics-upload, bloods2-guard, specialist. |
| 12 Specialist comparison rules | Absent | |
| 13 Withdrawal and deletion of specialist data | Absent | No store exists to delete from. |
| 14 App works with each module off | Partial | Existing switches only. |
