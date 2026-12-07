# Fixes needed, ranked

Ranked by how much each fix moves the app toward something people will download, keep and trust. "Code" means it can be done in this repo. "Owner" means it needs the owner (QK): money, accounts, filming, partners or decisions.

## A. Bugs to fix first (code)

| # | Fix | Where |
|---|---|---|
| A1 | Life cards crash at start (`GUIDE` used before it's declared) | `js/app.js` (fixed on this branch) |
| A2 | Stale goniometer assertion in the end-to-end test | `tests/e2e.cjs` (fixed on this branch) |
| A3 | App won't open on the iPhone: expired 7-day profile. Owner signs in to Xcode, then rebuild and install | Xcode, `ios/` |
| A3b | End-to-end test times out at the reaction-light step (`#gnLight`) | `tests/e2e.cjs`, reaction screen |
| A4 | Rebase and land PRs #117, #118, #119 so later work doesn't conflict | GitHub |
| A5 | Olympic hang-pull range below the rep counter's 25° minimum | `js/exercises.js` |
| A6 | Signed knee angle for the phone-on-limb sensor | `js/limb.js` |
| A7 | Remove dead `analyseBowling` | `js/sportsbio.js` |

## B. Product fixes (code)

| # | Fix | Moves | Where |
|---|---|---|---|
| B1 | Cut each main tab to a dashboard: one number, one button, one list; move explanations behind folds. Training first (about 1,300 words) | Ease of use 5 → 7 | `index.html`, `js/app.js` |
| B2 | Shorter sign-up: fewer words per step, plan screen under 40 words | Sign-up 6 → 8 | `js/onboarding.js` |
| B3 | Lock-screen rest timer (ActivityKit Live Activity) | Logging 8 → 9 | new Swift plugin in `ios/App/App/` |
| B4 | Daily mood log with a chart | Mind 5.5 → 7 | `js/mind.js` |
| B5 | Local backup: automatic file export to iCloud Drive, restore on reinstall | Backup 3 → 6 | `js/store.js`, native |
| B6 | Read and write weight and food in Apple Health | Integrations 4 → 6 | `HealthPlugin.swift`, `js/health.js` |
| B7 | Arabic interface (right-to-left) | UAE fit | all UI strings |
| B8 | Accessibility audit and fixes (labels, contrast, Dynamic Type) | Not yet rated | `npm run test:a11y` |
| B9 | Coach dashboard: readiness, load, jumps, Combine, with alerts | Coach 4 → 6 (7+ with server) | `js/coach*.js` |
| B10 | Draft a privacy policy (through compliance review) | Privacy, App Store | new page |

## C. Owner-only (no code can do these)

| # | Fix | Moves |
|---|---|---|
| C1 | Film exercise videos: about 40 first-month lifts plus 110 rehab exercises; `js/videos.js` is ready | Videos 2 → 8 |
| C2 | Accuracy study with a clinic or university lab (camera vs goniometer; jumps and sprints vs force plate or timing gates). Needs ethics approval | Accuracy 3 → 7, lab 6 → 8 |
| C3 | Set up the server (`docs/SERVER-SETUP-CHECKLIST.md`): turns on coach link, food photo, push, cloud backup | Four aspects +3 to +5 |
| C4 | Choose the name, price and payments; host the privacy policy; App Store release | Ready to sell 2 → 7; market standing can start |
| C5 | Medical-device route for rehab and cycle (UAE regulatory lawyer) | Regulatory status |
| C6 | Optional accounts: crash reporting, Strava or Garmin developer access | Reliability, integrations |
