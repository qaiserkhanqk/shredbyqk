# Fitness Age heart-rate provenance (pre-launch brief §3), 20 Dec 2026

Branch `claude/pl-fitage`, from `18426465` (code `00fcce5c`, test fix `b23b86a2`). Files: `js/fitage-ui.js`, `tests/e2e.cjs`, `tests/fitage-rhr.test.mjs` (new),
`tests/fitage-rhr.cjs` (new), `package.json` (unit list), `SCIENCE.md` (one paragraph).

## What was found

1. **The 77-instead-of-72 failure was a test-fixture race, now traced.** `tests/e2e.cjs` opened the app, waited 400 ms,
   wrote the 72 bpm camera reading straight into storage, then reloaded. On a busy machine the app was still starting:
   its own save (the `persist` passed to `initFood`, `js/app.js` line 435) landed 29 ms (first case) and 370 ms (second
   case) after the fixture write and replaced the whole saved state with the app's in-memory copy, which had no 72.
   After the reload only the older readings were left, and the old prefill rule picked the tap reading (77).
   Evidence: a storage-write trace (every write of `shred_qk_v1` with its heart-rate list and caller) and a render trace,
   in a temporary script kept out of the repository. Original code, 6 parallel browsers × 4 rounds, Dubai, load average
   about 400: **2 of 24 runs showed 77**, both with the same write order (fixture `[81,77,72]`, then app `[81,77]`).
2. **`restingFromVitals` took the lowest bpm from any source** (confirmed): camera, tap-along, HRV, anything with a
   `bpm`, with no check for future dates or range. A lower tap reading (68) beat a camera 72 every time, in quiet runs too.
   The written rule (SCIENCE.md "Fitness Age" step 1) is "the lowest camera reading in the last 30 days, or a fresh one".
3. **The Fitness Age measure button saved tap readings as camera readings** (confirmed): when the camera finds no
   pulse the measure screen offers tap-along, which returns `source: 'taps'`; `fitage-ui.js` saved `source: 'camera'`.
4. **Every render overwrote the heart-rate box**, so a late render (opening the screen again, the hide switch) replaced
   what the client had typed, and a deliberate correction saved with an estimate was replaced by the camera value on the
   next visit. The saved estimate did not record where its heart rate came from.

## What was fixed

- `restingPick` (with `restingFromVitals` kept as its number form): only `source: 'camera'` readings of kind `hr` or
  `hrv`, 30–130 bpm (the range `fitnessage.js missing()` already accepts), dated, not in the future, not deleted, within
  30 days; lowest wins, ties go to the newest. A reading with no source is `unknown` and is never treated as camera.
- `rhrPrefill`: a heart rate the client typed and saved with their latest estimate stays in the box until a newer camera
  reading arrives; otherwise the camera rule; otherwise the latest estimate's heart rate (source `unknown` if it was
  never recorded).
- The measure button saves the true source (`taps` or `camera`) and rejects values outside 30–130.
- Typing marks the box as the client's own: no render replaces it until they calculate or measure again.
- Each saved estimate records `rhr`, `rhrSource` (`camera`, `taps`, `manual` or `unknown`) and `rhrAt`. The number in the
  box, the number in the sum and the number saved are the same value.
- `tests/e2e.cjs`: the fixture is now written on an app-free page of the same origin (`/package.json`), then the app is
  opened, so no app save can race it. The original check is unchanged; one check was added (saved 72, camera, 57, shown).

## Tests (real counts)

Synthetic profile: male, 40, waist 100 cm, not active (72 → 57, 77 → 59, 68 → 55, 70 → 56).

| Test | Zone | Machine | Result |
|---|---|---|---|
| `tests/fitage-rhr.test.mjs` (unit, 25 checks) | Dubai, Karachi | — | 25 / 25 each |
| `tests/fitage-rhr.cjs` (9 scenarios + measure button, each its own browser context; box, saved bpm, source, Fitness Age after calculating and after reload) | Dubai, 1 pass | under load (load avg ~400, my 6-browser repro running alongside) | 60 / 60 |
| same | Karachi, `FA_REPEAT=2` | under load (load avg 92–152, other helpers) | 120 / 120 |
| same | Dubai, `FA_REPEAT=2`, nothing of mine alongside | load avg 290 at start, 30 at end (other helpers only) | 120 / 120 |
| Repro, original code, old fixture, 6 × 4 | Dubai | load ~400 | 22 × 72, **2 × 77** |
| Repro, new code, old fixture, 6 × 4 | Karachi | heavy load | 20 × 72, 4 × 81 (fixture lost; the remaining camera reading, never a tap) |
| Repro, new code, new fixture, 6 × 4 | Dubai | heavy load | 24 × 72 |
| Repro, new code, new fixture, 6 × 4 | Karachi | heavy load | 24 × 72 |
| `tests/e2e.cjs` through the lock | Dubai | load avg 3–8 | **375 / 375** (374 before + the new agreement check). Earlier attempts under load avg 160–400 crashed before Fitness Age (a cycle two-tab click and a reload timeout, both `page` timeouts in other areas); one attempt had my own regex bug in the new check (`57` joined to the date), fixed in `b23b86a2` |
| `tests/e2e.cjs` through the lock | Karachi | load avg ~5 | **375 / 375** |
| `tools/run-tests.mjs test:unit` (500 commands) | Dubai | load avg 160–230 | 498 passed, 2 failed: `journey-trust` (2 checks, fails the same at the base commit `18426465`: a date-dependent senses row, not this area) and `domaintrain-perf` (timing; passes 11 / 11 alone at load avg 3) |
| `tools/run-tests.mjs test:unit` (500 commands) | Karachi | heavy load | 496 passed, 4 failed: `journey-trust` (as above), `domaintrain-perf` (passes alone, 11 / 11), `study100k-ledger` and `study100k-evaluator` (Dubai-only by design: "Run with TZ=Asia/Dubai") |

"Quiet" on this machine means only that none of my own load ran alongside: other helpers shared it throughout, and the
load average is given for each run. The scenarios cover camera 72 + tap 77, camera 72 + tap 68, both reversed, several
camera readings, no camera reading (empty box, nothing saved, then typed 77), a manual correction (68), a delayed store
update plus late render while typing (kept 68), a lower camera reading arriving before typing (70), and the measure
button's tap-along path (saved as `taps`). The temporary tracing lived only in the reproduction script (served patched
copies, storage-write hook); nothing of it is in the app.

## Still open

- **Clinical review (not decided here):** the written rule allows only camera readings. Whether a tap-along pulse, a
  watch or ring resting heart rate (Apple Health `resting_hr`, already imported by `js/health.js`), or a typed value should
  be eligible to pre-fill, and whether the lowest-in-30-days choice should become a median of resting readings, is a
  method question for the clinical reviewer. Camera HRV readings carry a heart rate and count as camera readings, as before.
- **App-wide, not Fitness Age:** the app saves its whole state as one value, so a second tab (or any other writer) that
  saves while the app is starting is replaced by the app's next save. This is what the test fixture hit. A real client
  would need two tabs open at once; it is not changed here and belongs to whoever owns `store.js`.
- **Activity answer:** each render clears the activity answer (by design since 19 Dec: one answer per assessment), so a
  late render while the client is on the screen also clears it. Not changed; worth a product decision.
- **Device:** the camera and tap-along paths were exercised only with Chromium's fake camera; a phone run is still owed.
