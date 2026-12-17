# Shred by QK as an iPhone and Android app

The same web app, wrapped as a store app with [Capacitor](https://capacitorjs.com). Everything works as on the website, plus a native **pulse camera** for Body check:

| | Website (Safari / Chrome) | Native app |
|---|---|---|
| Flash on iPhone | ❌ Safari can't turn it on | ✅ |
| Frame rate | 30 fps (60 on some Androids) | up to 120–240 fps on recent iPhones, usually 60 on Android |
| Exposure / colour locked during a reading | Android Chrome only | ✅ both |

Higher frame rates time each heartbeat more finely, which is what HRV needs. In our fake-camera tests, going from 30 to 60 fps already brought very low HRV closer to the truth.

**Source of truth:** `ios/App/App/` is the live Xcode project. The Swift files in `native/ios/` are copies for setting up a fresh Capacitor project and were last brought in line with it on 2026-12-10 (Body3D, pulse camera, main view controller, live ARKit body, rest timer). After changing a plugin in `ios/App/App/`, copy it here too.

**Status:** the plugin code (`native/ios/PulseCameraPlugin.swift`, `native/android/PulseCameraPlugin.kt`) is written but **has not been compiled or run yet**. iPhone apps can only be built on a Mac with Xcode, and the build environment where this was written has neither Xcode nor the Android SDK. Build it on a real device and check a reading against a chest strap (Body check → *Check it against a chest strap*) before releasing.

The JavaScript side is already in the app: `js/vitals.js` uses the plugin automatically when it's running inside the native app, and the web camera otherwise.

## What you need
- **iPhone:** a Mac with Xcode, an Apple Developer account (£79/year) for TestFlight and the App Store.
- **Android:** Android Studio, a Google Play developer account (one-off $25).
- Node.js 20+.

## One-time setup
```bash
npm install -D @capacitor/cli@7 @capacitor/core@7 @capacitor/ios@7 @capacitor/android@7
node tools/build-native-web.mjs
npx cap add ios
npx cap add android
```
`capacitor.config.json` (app id `com.shredbyqk.app`) is already in the repo root.

### iPhone
1. Copy `native/ios/PulseCameraPlugin.swift` into `ios/App/App/` and add it to the **App** target in Xcode.
2. Register it. Create `ios/App/App/MainViewController.swift`:
   ```swift
   import Capacitor
   class MainViewController: CAPBridgeViewController {
       override open func capacitorDidLoad() { bridge?.registerPluginInstance(PulseCameraPlugin()) }
   }
   ```
   In `Main.storyboard`, set the Bridge View Controller's **Custom Class** to `MainViewController`.
3. In `ios/App/App/Info.plist` add **Privacy – Camera Usage Description**: "Shred uses the camera to check your form and to read your pulse from your fingertip. Video never leaves your phone." Also add **Privacy – Microphone Usage Description** if you use the voice Studio.
4. `npx cap open ios`, choose your team under Signing, run on a real iPhone (the simulator has no camera).

### Android
1. Copy `native/android/PulseCameraPlugin.kt` into `android/app/src/main/java/com/shredbyqk/app/`.
2. Register it in `MainActivity` (same folder):
   ```kotlin
   class MainActivity : BridgeActivity() {
       override fun onCreate(savedInstanceState: Bundle?) {
           registerPlugin(PulseCameraPlugin::class.java)
           super.onCreate(savedInstanceState)
       }
   }
   ```
   (If `MainActivity` is Java, write `registerPlugin(PulseCameraPlugin.class);` before `super.onCreate`.)
   Kotlin must be enabled in the app module; Android Studio offers to add it when you open a `.kt` file.
3. `android/app/src/main/AndroidManifest.xml` needs `<uses-permission android:name="android.permission.CAMERA" />` and `<uses-permission android:name="android.permission.RECORD_AUDIO" />` (voice Studio).
4. `npx cap open android` and run on a real phone.

## Two phones for the 3D Lab (Multipeer Connectivity)

`TwoPhonePlugin.swift` (JavaScript name `TwoPhone`, registered in `MainViewController.swift`) pairs two iPhones for
the 3D Lab: QR code on the main phone, scan on the second, a direct encrypted connection (no internet, no server),
one record button for both, clock-synced start, and the second phone's video sent to the main one. It needs in
`Info.plist`: **NSLocalNetworkUsageDescription** and **NSBonjourServices** with `_shred-lab._tcp` and
`_shred-lab._udp` (both already added), plus the camera permission. Testing needs two iPhones with the app installed.

## Every time the web app changes
```bash
node tools/build-native-web.mjs
npx cap sync
```

## Checking it works
1. Body check → Heart rate. The camera preview is hidden in the native app; the flash should come on and the *Signal* line should show the frame rate (e.g. `240 fps`).
2. Turn on **Check it against a chest strap**, wear a Polar H10 (or similar) and take 10+ HRV readings over a few mornings, typing in the strap's number each time.
3. Export the comparisons and run `npm run validate shred-camera-vs-strap-….csv` for bias, typical error and agreement (ICC). Turn on the correction if it helps.

## Rest timer on the lock screen (Live Activity, iPhone iOS 16.2+)

When a rest starts in a workout, the countdown also shows on the lock screen and in the Dynamic Island (exercise,
big countdown, next set). Code: `ios/App/App/RestActivityPlugin.swift` (JS name `RestActivity`), the `RestTimer`
widget extension in `ios/App/RestTimer/` (bundle id `com.shredbyqk.app.RestTimer`), and `RestTimerAttributes.swift`,
which is compiled into both targets. JS: `js/restactivity.js`. `NSSupportsLiveActivities` is on in the app's
Info.plist. If someone turns Live Activities off (Settings → Shred → Live Activities) or the phone is older than
iOS 16.2, nothing shows and the in-app timer and the "Rest over" notification work as before.

## Steps (Apple Health / Health Connect)

Clients never type their steps (product owner, 2026-11-29). In the store app the Food tab reads them by itself when the
app opens and every time it comes back to the front: from **Apple Health** on iPhone and **Health Connect** on Android
(where Google Fit, Samsung Health, Fitbit and most watches put their steps). A watch that syncs to either comes along.
On the website the steps card says steps come in by themselves in the app. Like the pulse camera, the plugins **have
not been compiled yet**: this Mac has only the Command Line Tools, not Xcode, and no Android SDK.

**iPhone** (needs Xcode, from the Mac App Store, and your Apple ID signed in to Xcode):
The project is already in the repo (`ios/`, made 2026-11-29 with Swift Package Manager, so CocoaPods is not needed).
The three plugin files, the HealthKit capability (`ios/App/App/App.entitlements`), the permission texts in
`Info.plist` and the storyboard's `MainViewController` are all wired in. What is left:
1. Once: `sudo xcode-select -s /Applications/Xcode.app/Contents/Developer` (asks for your Mac password), then open
   Xcode once to finish installing its parts.
2. After any web change: `node tools/build-native-web.mjs && npx cap sync ios`.
3. `npx cap open ios`, pick your team under *Signing & Capabilities*, plug in the iPhone and press Run.
   (Capacitor 7.6 has a bug where `npx cap add ios --packagemanager SPM` asks for CocoaPods; only matters if `ios/`
   is ever re-made.)
4. Run on a real iPhone.

iOS 27 refuses to start an app without the UIScene life cycle ("UIScene life cycle is required for apps": the app
shows a black screen or closes). Capacitor 7's template has none, so `ios/` adds `SceneDelegate.swift`
(`native/ios/SceneDelegate.swift`) and a `UIApplicationSceneManifest` in `Info.plist` that loads `Main.storyboard`.
Minimum iOS is 15 (Xcode 27 no longer builds for 14). Free Apple ID: pass `DEVELOPMENT_TEAM=<your team>` when
building (kept out of the repo); the phone must trust the developer profile once and the app stops opening after
7 days until reinstalled. The first time the Food tab opens, Apple's own Health screen asks to allow Steps.

**Android** (needs Android Studio):
1. `npx cap add android`, then `npx cap open android`.
2. Copy `StepsPlugin.kt`, `PulseCameraPlugin.kt` and `MainActivity.kt` from `native/android/` into `android/app/src/main/java/com/shredbyqk/app/`.
3. Add the lines in `native/android/AndroidManifest-health.xml` to the manifest and to `app/build.gradle`.
4. Run on a real phone with Health Connect installed. The steps card shows **Allow steps**, which opens Health Connect's own screen.
5. Google Play asks every app that reads Health Connect to fill in a health-data declaration before release.

**Both:** Apple and Google require a privacy policy that says how step data is used. The lawyer should cover it.
Check a day's count against the Health / Fit app before release.

## Overnight data from bands and rings (Apple Health / Health Connect)

`HealthPlugin.swift` (iPhone, already in the Xcode project and registered) and `HealthPlugin.kt` (Android, not yet
compiled) read resting heart rate, HRV, breathing rate, sleep and wrist temperature. What it does, the App Store text,
and the on-phone checks: `docs/health-integration.md`.
