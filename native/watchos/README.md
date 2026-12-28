# Shred on Apple Watch: status (13 December 2026)

Status: **source written, not on any watch.** Nothing here is in the app QK installs.

## What exists

| Piece | File | Checked how |
|---|---|---|
| Shared workout contract (identities, replay-safe operations, conflicts, kg/lb, rest deadlines, revoke, history without duplicates) | `js/workoutsync.js` | `tests/workoutsync.test.mjs`: 20 checks with mock phone and watch devices, Dubai and Karachi time |
| Watch app: plan list, one exercise with the last comparable set and target, one-tap set log, weight and reps steppers, rest timer with +30 s and a haptic at zero, undo last set, swap exercise, pause/resume, finish, live heart rate with permission | `native/watchos/ShredWatch/*.swift` | `swiftc -typecheck` against the watchOS 27.2 simulator SDK: 0 errors, 0 warnings |
| Phone bridge (plan to watch, operations back, acknowledge, revoke) | `native/ios/WatchBridgePlugin.swift` | Written only. Not compiled: it needs the Capacitor module from the app build |

## What this does NOT prove

- No watch target in `ios/App/App.xcodeproj`, so nothing is built, signed or installed.
- No watchOS simulator runtime on this Mac (`xcrun simctl list runtimes` shows none), so the app has never run.
- No paired-device test: battery, latency, tap counts and offline reconnection on a real watch are **unknown**.
- The JS side does not yet call `WatchBridge` or merge `watchOps` events into `S.sessions`. The contract is ready for it.

## To finish phase 1 (needs QK at the Mac)

1. Xcode › File › New › Target › watchOS App, name `ShredWatch`, embed in `App`. Add the three Swift files in
   `native/watchos/ShredWatch/`. Enable HealthKit on the watch target. Use the same team as the phone app.
2. Copy `native/ios/WatchBridgePlugin.swift` into `ios/App/App` and add it to the App target.
3. Wire the web app: send today's plan with `WatchBridge.sendPlan`, listen for `watchOps`, merge with
   `workoutsync.merge`, then `ack`. Show `workoutsync.deviceStatus` in Settings › Connected devices.
4. Run the acceptance workout on a paired watch: phone away, two exercises, undo, swap, pause, finish, reconnect,
   then a second workout with the same lift. Record model, watchOS version, taps, time and battery.

## Phases 2–4

- **Phase 2 (less manual work):** not started. Rep counting from wrist motion stays off until measured against one-tap
  logging; the watch app never fills a weight it did not get from the person or their last set.
- **Phase 3 (WHOOP, Oura, Garmin data):** not started. Each needs a developer account, approval and a server to hold
  credentials, which are QK's decisions. Apple Health imports already work and stay the first source.
- **Phase 4 (Wear OS, Samsung, Garmin Connect IQ):** not started. `native/android/HealthPlugin.kt` reads Health Connect on
  the phone; there is no Wear OS module. Garmin needs a separate Connect IQ app.
