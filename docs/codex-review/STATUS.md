# Where Shred stands (7 December 2026)

This covers `origin/main` at `4eb9d04` (cache `shred-qk-v206`). The scores are the author's judgement from code, tests and public competitor sources. No real users have tested the app.

## Release state

- **Not released.** No App Store listing, no users, no reviews. The final app name isn't chosen yet; it won't be "Shred".
- Runs on one iPhone (12 Pro Max) as a development build.
- The server (Supabase) is built but switched off, so coach link, food photo, push notifications and backup are off.
- No privacy policy URL yet. No price, no payments.
- The camera has **not** been tested against lab equipment. Every accuracy check so far uses synthetic (computer-made) data.

## Scores out of 10

| # | Aspect | Shred | Best rival (score) | Main reason |
|---|---|---|---|---|
| 1 | Sign-up and first day | 6 | MacroFactor (9) | Up to 14 screens, wordy; ends in a real plan |
| 2 | Daily ease of use | 5 | Hevy (9) | Too much per screen (Training about 1,300 words, 64 controls at last count) |
| 3 | Logging sets | 8 | Hevy / Strong (9.5) | At parity; no lock-screen rest timer, no Apple Watch |
| 4 | Programme personalisation | 8 | Future (9) | Sport, position, season plan, weak points, monthly refresh |
| 5 | Camera form coaching | 7 | Kemtai / Kaia (8) | On-device; side-on tracking fixed 6 Dec |
| 6 | Camera accuracy | 3 | My Jump Lab / VALD (9 / 10) | Not validated on real people |
| 7 | Exercise videos and images | 2 | Physitrack / Everfit (9) | None |
| 8 | Food logging | 7 | MyFitnessPal / Cronometer (8) | Strong desi coverage; photo logging off; smaller packaged-food database |
| 9 | Adaptive calorie targets | 7.5 | MacroFactor (9.5) | Weekly check-in from the weight trend |
| 10 | Local fit (desi/Gulf food, Urdu, Qur'an, Ramadan, prayer) | 9 | none (2–3) | Unique |
| 11 | Recovery and readiness | 6 | WHOOP / Oura (9) | Questions plus Apple Health HRV |
| 12 | Wearables and integrations | 4 | Strava / TrainingPeaks (9) | Apple Health read only |
| 13 | Injury rehab | 6.5 | Sword / Hinge (9) | Wide and careful; no videos, no clinician of its own, unregistered, no evidence |
| 14 | Athlete performance lab | 6 | VALD (9.5) | Cricket depth; no force data, unvalidated |
| 15 | Cycle tracking | 6.5 | Natural Cycles / Flo (9 / 8.5) | Encrypted, on the phone; wording awaiting clinician review |
| 16 | Mind and wellbeing | 5.5 | Headspace (9) | No daily mood log |
| 17 | Coach link and dashboard | 4 | Everfit / Trainerize (9) | Server off; coach can't assign training |
| 18 | Reasons to come back | 5.5 | Hevy / WHOOP (8.5) | No social, push off |
| 19 | Safety rules | 8.5 | Sword (9) | Crisis numbers, unsafe-cut refusal, red flags, teen and pregnancy rules |
| 20 | Privacy | 7.5 | Apple Health (9) | On the phone, delete-all exists; no privacy policy |
| 21 | Backup and account | 3 | everyone (9) | No account; data lost with the phone |
| 22 | Speed and size | 7 | native apps (8.5) | 1.7 s cold load at 4× CPU slowdown in Chromium, about 5 MB of code, 54 MB heap; not measured on the iPhone |
| 23 | Reliability and testing | 7 | — | Large test suite, all green except one stale end-to-end check; no crash reporting |
| 24 | Look and feel | 7 | WHOOP / Oura (9) | Modern dark design; not user-tested |
| 25 | Ready to sell | 2 | — | No price, payments, privacy policy or name |
| 26 | Market standing | 1 | Hevy / MyFitnessPal (9) | Unreleased |
| — | Arabic interface | 3 | — | Muhammad replies in Arabic; screens are English only |
| — | Accessibility | not rated | — | Never audited |

**Overall:** 6.5/10 as a product being built; 3/10 as something a customer can download and trust today.

## Open pull requests (not merged)

| PR | What | State |
|---|---|---|
| #117 | Flow fixes 8–17 and a Cycle tab | Conflicts with main |
| #118 | Three-level sign-up (general / plays a sport / competitive) and lab-equipment import (force plates etc.) into the Combine | Conflicts with main; uses cache v203, needs v207+ |
| #119 | Women's health extras on, fuller back and neck rehab, athlete lifts, Combine PDF report | Built on #117, not on main |

## Known bugs on main

1. **Home life cards crash at start** with `ReferenceError: Cannot access 'GUIDE' before initialization` (`js/app.js`). `GUIDE` is a `const` declared at line ~6192, but `renderLifeCards()` runs at boot (line 722) and reaches `guideCard()`. The error is caught, so the life cards don't render. Fix on this branch: declare `GUIDE` near the top, next to `pickingWeek`.
2. **One end-to-end check is stale** (`tests/e2e.cjs`, "goniometer pair saved; no summary or study export below 5 pairs"). A later change offers the accuracy-pair export from the first pair, on purpose, because the study pools pairs across patients. Fix on this branch: update the assertion. It failed on main before 6 December too.
3. **The app won't open on the owner's iPhone** (7 December). Cause found: iOS refuses it because the free 7-day development profile expired on 7 December, and Xcode is signed out of the Apple ID. Needs the owner to sign in to Xcode, then a rebuild. A paid Apple Developer membership stops the 7-day expiry.
4. **The end-to-end test stops at the reaction-light step.** It times out waiting for `#gnLight.idle, #gnFin` after 173 passing checks. It happened on main before this branch too.

## Known weak spots in the code (from the 6 December camera audit)

- The Olympic hang-pull movement range is 17 units wide, below the 25° minimum range the rep counter needs. It may never count.
- `analyseBowling` in `js/sportsbio.js` is dead code.
- The phone-on-limb knee angle (`js/limb.js`) is unsigned, so it can't tell bending from over-straightening.
- The live rep counter's per-frame joint angles still use `bestSide`. Only the position checks are locked to one side.
- A single-leg jump result replaces an older left/right pair until the other leg is retested (intended, but confusing).
