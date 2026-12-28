# Coaching intelligence and 3D anatomy: final report (17 December 2026)

Brief: `QK-Final-Coaching-Intelligence-and-3D-Anatomy.md`, revision 3. Branch `claude/coach-intel`, merged into
`claude/integrate`. The assessment written before the work started is in `ASSESSMENT.md`.

## The small test: how much better it got

Same 200 made-up people, same seed, run on the live app (`6dc7480`) and on this build
(`tools/eval-coach-intel.mjs`; results in `eval-before-live.json` and `eval-after-final.json`).

| Measure | Live app | This build |
|---|---|---|
| "Missed" days flagged when nothing was missed | 540 (112 people asked why) | 0 |
| Real skips caught | 104 of 104 | 104 of 104 |
| Weekly plan changes suggested from silence | 196 | 0 |
| Undo wipes a newer edit | yes | no |
| "Just today" rewrites the whole week | yes | no |
| Coach told someone was inactive when resting, travelling or syncing late | 75 of 75 | 0 |

These are synthetic checks of the app's logic. They don't show real-world retention or results; only a pilot can.

## What was built

1. **Coach-led plans.**
   - Every planned day gets a status. Silence, a late Watch sync or travel are "unknown", never "missed".
   - "Just today" changes never touch the base week.
   - Weekly changes are a preview tied to the plan version, the account and an expiry.
   - Undo refuses to overwrite a later edit.
   - The automatic days-per-week change is now only a suggestion.
   - "Something changed?" on the Today card (time short, no equipment, unwell or pain, just today or going forward).
   - The coach dashboard separates "no recent data" (no nudge) from confirmed skips.
2. **3D anatomy** (behind the `anatomyViewer` switch, still off for users).
   - Muscles and bones together by default, in a graphite studio look, with no lime and no arc wedges.
   - A Combined / Muscles / Bones control and a see-through slider.
   - One degree wording everywhere: "Knee bend: 112° (0° = straight)".
   - Zoom and pinch aim at the joint.
   - An angle trace linked to the replay, with Descent / Bottom / Ascent phases.
   - Every replay says what kind of data it is.
   - Impossible poses show "Tracking unsure here".
   - Pictures: `docs/anatomy/comparison-2026-12-17/`.
3. **Memory and support.**
   - "What QK remembers", which the client can edit, expire, forget and export. Only "Share with my coach" items leave the phone.
   - "Talk to QK" with four choices: Just listen, Help me decide, Change my plan, Talk to a person. Safety always comes first.
   - Promises are tracked until the client closes them.
   - Membership is shown honestly: there's no billing system yet, so the app says to ask QK.
   - Paired tests prove that members on different plans get identical care.
4. **Measurement integrity.**
   - The video server now times frames from the real timestamps. A 240 fps clip used to be cut at 5 seconds with no warning, and slow-motion clips were 8× off.
   - A measurement record keeps "estimated", "withheld" and "uncalibrated" visible.
   - Appendix A validation tools and templates: none of it has been run, because there is no physical data yet.
5. **Also merged today.**
   - The UX session's Training, Nutrition and Health first screens, plus its test fixes.
   - The MedGemma scan-report step: switched off; it only stores a report for the physio and changes nothing automatically.

## Tests on the final build

- **Unit:** 410 of 410 test files pass (Asia/Dubai). The new and changed suites also pass in Asia/Karachi.
- **Browser:** 99 of 99 pass after two old test fixes.
  - `bodytape-ui` and `ownerpreview-ui` also failed on the live build.
  - `food.e2e` failed only while the Mac was overloaded.
- **Not tested on a real phone:** the new 3D look's speed and smoothness on the iPhone 12 Pro Max.

## Still open (needs QK, people or data)

- **Missing muscles:** hands, feet, head and neck, and several trunk, hip and lower-leg muscles. That needs QK's OK to download the BodyParts3D "is-a" set (CC BY 4.0, from the official archive) and rebuild.
- **Deploy the video timing fix:** add PyAV to the Modal server and redeploy. It isn't deployed.
- **Real-world proof:**
  - the Appendix A paired validation study;
  - a pilot for retention and satisfaction;
  - checking that the "uncertainty" figures hold.
- **Decisions:**
  - which day "Too tired, going forward" drops (the build keeps the sessions evenly spaced, so Wednesday from Mon/Wed/Fri);
  - real support hours (`STAFFING` in `js/talk.js`);
  - a billing source for Membership;
  - UX owner decisions O9 and O10.
- **The coach page doesn't yet show** the shared memory items or the four facts per day (prescribed, adjusted, done, felt).
- **The ExRx / Physiopedia / heart-visual research** is paused on a web-access approval in its own session.
