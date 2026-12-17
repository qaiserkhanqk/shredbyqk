# How Shred is built

State of `origin/main` at `4eb9d04` (7 December 2026, service-worker cache `shred-qk-v206`).

## What it is

One phone app that combines:
- training, with camera form coaching
- nutrition, with South Asian and Gulf food
- injury rehab
- an athlete performance lab (Combine)
- cycle tracking
- mind, faith and wellbeing tools
- longevity tools (bloods, skin, fitness age)
- an assistant called Muhammad
- a link to a human coach (QK) and his dashboard

It is built for iPhone first. Android is built (PR #78) but on hold.

## Technology

| Layer | What is used | Where |
|---|---|---|
| UI | Plain HTML, CSS and JavaScript ES modules. No framework, no build step for the web app. | `index.html`, `css/`, `js/` (261 files, about 53,500 lines) |
| Native shell | Capacitor (iOS), app id `com.shredbyqk.app` | `capacitor.config.json`, `ios/App/` |
| Native plugins (Swift) | Apple Health (`HealthPlugin.swift`), barcode scanner (`BarcodePlugin.swift`), fingertip pulse camera (`PulseCameraPlugin.swift`) | `ios/App/App/` |
| Pose tracking | Google MediaPipe Pose Landmarker **lite** (BlazePose, 33 landmarks), running on the phone (WASM). Video never leaves the phone. | `vendor/`, `models/pose_landmarker_lite.task`, `js/pose.js` |
| Storage | `localStorage`, one JSON state object (`S`) per user. Cycle data is encrypted with WebCrypto. | `js/store.js`, `js/cycle/store.js` |
| Offline | Service worker: app shell precached, code network-first, models cache-first | `sw.js` |
| Server (built, **switched off**) | Supabase (Postgres + row-level security + email codes). Empty URL and key mean the app runs fully on the phone. | `js/cloud-config.js`, `supabase/schema.sql`, `supabase/README.md` |
| Optional services (off until set up) | Food photo recognition (Gemini, through a server function), web push (VAPID), chat relay to QK, text-to-speech endpoint | `js/foodphoto.js`, `js/push.js`, `js/chatui.js`, `js/coach.js` |
| Food data | Built-in desi and Gulf dish models, the Indian Food Composition Tables (INDB), restaurant lists, Open Food Facts (barcode), FatSecret fallback | `js/food*.js`, `js/places-*.js`, `js/foods-indb.js` |
| Tests | Node unit tests (`npm test`, 215 test commands) and Playwright browser tests (`npm run test:e2e`, 36 suites) in Chromium, WebKit and Firefox | `tests/`, `tools/run-browser-suites.mjs` |

## How the app runs

1. **Boot.** `index.html` loads `js/app.js`. `app.js` (6,366 lines) is the controller: it reads state from `store.js`, draws the tabs (Home, Training, Nutrition, Longevity, Mind, plus Body and Progress), and wires every button.
2. **Sign-up.** `js/onboarding.js` asks name, focus, goal, body, activity, sleep and stress. Then `js/personal.js`, `js/programs.js` and `js/periodise.js` build the plan.
3. **Daily loop.**
   - Home shows today's workout and a readiness score (`js/today.js`, `js/scores.js`).
   - Training logs sets (`js/worklog.js`), with progression from effort ratings (`js/progression.js`).
   - Nutrition logs food against targets (`js/nutrition.js`). The weekly check-in adjusts calories from the weight trend (`js/adapt.js`).
4. **Camera.**
   - `startLive` in `app.js` opens the camera and runs MediaPipe each video frame.
   - Frames are timed by `requestVideoFrameCallback`.
   - Results go to a mode handler:
     - live rep counting and form cues: `js/exercises.js` (the `RepEngine`), `js/feedback.js`
     - rehab range-of-motion tests: `js/rom.js`
     - jumps and hops: `js/jump.js`
     - Combine tests: `js/combine/tests.js`
     - gait: `js/gait.js`
     - bowling and sport biomechanics: `js/sportsbio.js`
   - A quality gate (`js/measure.js`) rejects frames where the needed joints aren't seen. When filmed side-on, it only asks for the joints on the side nearest the camera.
5. **Muhammad.** The local, offline answers come from `js/assist.js` (fixed rules and app knowledge in `js/knowledge.js`). The AI chat (`js/chatbot.js`, `js/chatui.js`) only works when the chat server is set up. Safety terms (crisis, pregnancy, eating disorder) are checked first and route to fixed responses (`js/chatbot.js`). The crisis and emergency numbers live in one module (`js/safety.js`).
6. **Coach link.**
   - With the server on, the app sends numbers only to Supabase (sets, check-ins, food totals, scores, habits); see `js/sync.js`.
   - QK's dashboard is `coach.html` plus `js/coach*.js`.
   - The privacy rules are in `supabase/schema.sql`.

## Where the key logic and its science are written down

| Topic | Code | Explanation and sources |
|---|---|---|
| Training science, load, progression | `js/progression.js`, `js/load.js`, `js/periodise.js` | `SCIENCE.md` |
| Camera measurement and its limits | `js/measure.js`, `js/angles.js`, `js/rom.js` | `TESTING.md`, `docs/ACCURACY-AUDIT.md`, `docs/mocap-bench.md` |
| Nutrition targets and adaptive calories | `js/nutrition.js`, `js/adapt.js`, `js/dietplan.js` | `docs/NUTRITION.md` |
| Rehab programmes, red flags, progression gates | `js/rehab.js`, `js/safety.js`, `js/outcomes.js` | `docs/rehab-design-history.md`, `docs/rehab-evidence/` |
| Cycle predictions | `js/cycle/` | `CYCLE.md`, `docs/cycle-evidence-register.md`, `docs/cycle-validation-plan.md` |
| Athlete Combine and sport depth | `js/combine/`, `js/sportdepth.js`, `js/athletes.js` | `docs/athlete-combine.md`, `docs/research/sport-depth-2026-12-06.md` |
| Server set-up | `supabase/` | `docs/SERVER-SETUP-CHECKLIST.md` |

## Wording rules the code follows

These apply to everything a user sees. The rules come from a compliance review for UAE health advertising.

- The app never says it diagnoses, treats, cures or prevents anything.
- No accuracy or "validated" claims: the camera has not been tested against lab equipment. Angles say "about".
- Links between data are "patterns", never "causes".
- No promised results or timeframes for body change.

## File map

See `MODULES.md` for every JavaScript file with a one-line description.
