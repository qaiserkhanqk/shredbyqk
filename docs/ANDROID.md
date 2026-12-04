# The Android app (Samsung and every other Android phone)

The Android app is the same web app as the iPhone app, wrapped with Capacitor 7 in `android/`. Every native feature
the iPhone app has has an Android version. On 2026-12-04 it was built on this Mac (debug APK) and run on the Android 15
emulator (Pixel, Google Play image): sign-up, Start workout → tick a set, the camera form check, keep-awake and all
seven plugins were checked there; screenshots are in `docs/android-screens/`. What an emulator cannot show (real
camera and torch, Samsung Health data, microphone quality) is listed at the end and needs a real phone.

## What is where

| Feature | iPhone | Android |
|---|---|---|
| Steps (Food tab) | `StepsPlugin.swift` (Apple Health) | `StepsPlugin.kt` (Health Connect) |
| Sleep, resting HR, HRV, breathing, wrist temperature | `HealthPlugin.swift` | `HealthPlugin.kt` (Health Connect) |
| Fingertip pulse and HRV: torch, high frame rate | `PulseCameraPlugin.swift` (up to 240 fps) | `PulseCameraPlugin.kt` (Camera2; 120–240 fps high-speed mode where the phone has it, else 60/30) |
| Voice input (food voice log, Muhammad) | `SpeechPlugin.swift` (English + Hindi side by side) | `SpeechPlugin.kt` (the phone's recogniser; Android 14+ listens for both languages and follows a switch mid-sentence) |
| Barcode scanner | `BarcodePlugin.swift` (camera + photo) | `BarcodePlugin.kt` (Google's scanner; photo or gallery read by ML Kit bundled in the app; phones without Google Play take a photo instead) |
| Reading a lab report (photo or PDF) | `TextScanPlugin.swift` (Vision) | `TextScanPlugin.kt` (ML Kit text model bundled in the app) |
| Share sheet, notifications, keep-awake, read aloud | the iPhone web view has them | `AndroidExtrasPlugin.kt` + `js/android.js` |
| Notch and home-bar spacing | `env(safe-area-inset-*)` | the real status-bar and gesture-bar heights from Android (`--sat` / `--sab` in `css/styles.css`) |
| Camera form check (MediaPipe) | in the web view (GPU) | in the web view; GPU, checked once per phone against `data/pose-probe.jpg`, CPU if the GPU finds no one |
| Photo and video upload | in the web view | in the web view (Capacitor's file chooser) |
| Offline | files ship inside the app | files ship inside the app |

The `.kt` files are written in `native/android/` and copied into `android/app/src/main/java/com/shredbyqk/app/`.
`tests/native-sync.test.mjs` fails if the copies differ, if a plugin isn't registered in `MainActivity.kt`, or if the
iPhone has a plugin Android lacks.

`js/android.js` runs only in the Android app. Android's WebView has no `navigator.share`, no `Notification`, no
working `speechSynthesis` and an unreliable wake lock; the file puts Android-backed versions in their place, so the
rest of the app is unchanged. It also fixes two things only Android does: Android 15 draws the app under the gesture
bar but tells the page the bottom inset is 0 (the tab bar and sheet buttons sat under it), and the WebView paints a
grey play button on the camera view until the first frame. The service worker stays off in the store apps (`js/app.js`): the app's files are
inside the APK, so it works offline without one.

## Samsung Galaxy Watch and Galaxy Ring

Samsung Health does not let other apps read it directly. It copies data into **Health Connect**, and the app reads
Health Connect. Samsung Health only does that once the person turns it on:
**Samsung Health → Settings → Health Connect → allow Samsung Health to share** (sleep, heart rate, steps).
The Health Connect card in Me and the steps card on Food both say this on Android.

On Android 13 and older, Health Connect is an app from the Play Store; on Android 14 and newer it is built in
(Settings → Security and privacy → Privacy → Health Connect on Galaxy phones).

What Samsung Health actually shares into Health Connect has to be checked on a real Galaxy Watch / Ring. Expected:
steps and sleep (with stages) yes. Resting heart rate and HRV (RMSSD) only if Samsung Health writes those record
types; if it writes only raw heart-rate samples, the app shows "No data" for them, because the app uses the
watch's own resting HR and HRV and never works them out itself (`js/health.js`, honesty rules).

## What is installed on this Mac (2026-12-04)

Without Android Studio, from Homebrew: Java 21 (`openjdk@21`), the Android command-line tools
(`android-commandlinetools`), and through them platforms 35 and 36, build-tools 35, platform-tools, the emulator and
an Android 15 Google Play system image (AVD `shred35`, 4 GB data partition: the disk had 11 GB free). To use them in a
terminal (add to `~/.zshrc`):
```bash
export JAVA_HOME=/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home
export ANDROID_HOME=/opt/homebrew/share/android-commandlinetools
export PATH="$PATH:$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator"
```
Start the emulator with `emulator -avd shred35 -gpu host -no-snapshot`. `-gpu host` matters: with software drawing
the emulator took over the Mac's CPU. Android Studio (https://developer.android.com/studio) works too and is easier
for debugging; it is optional.

## What QK must do (once)

1. Nothing to install any more (see above).
3. **An Android phone with USB debugging**, ideally a Samsung Galaxy (the main target): Settings → About phone →
   Software information → tap *Build number* 7 times → back to Settings → Developer options → *USB debugging* on.
   Plug it in with a USB cable and accept "Allow USB debugging?" on the phone. `adb devices` should list it.
   An emulator works for most screens but has no real camera, torch, Health Connect data or microphone quality.
3. For release: a **Google Play developer account** (one-off $25) in QK's name or the company's.

## First build

```bash
cd /path/to/the/repo
npm install
node tools/build-native-web.mjs && npx cap sync android
cd android && ./gradlew assembleDebug
```
The debug APK is `android/app/build/outputs/apk/debug/app-debug.apk`. Install it on the plugged-in phone:
```bash
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
```
Or open Android Studio (`npx cap open android`) and press Run.

Kotlin is edited in `native/android/` and copied into `android/app/src/main/java/com/shredbyqk/app/`
(`for f in native/android/*.kt; do cp $f android/app/src/main/java/com/shredbyqk/app/; done`). Library versions are in
`android/app/build.gradle`. Health Connect `connect-client` 1.1.0 (needed for skin temperature) requires compileSdk 36
and Android Gradle Plugin 8.9+, which is why those are set.

After `npx cap sync`, check `android/capacitor.settings.gradle` still says `'../node_modules/@capacitor/android/capacitor'`
(in a worktree whose `node_modules` is a link, sync writes an absolute path; `npx cap copy android` doesn't touch it).

After every web change: `node tools/build-native-web.mjs && npx cap copy android`, then build again. Without it the
APK keeps the old web files (`www/` is a generated copy).
After a logo change (e.g. the rename): `node tools/render-android-icons.cjs` redraws the launcher icons.

## Check on a phone (in this order)

1. Sign up, Start workout → workout list → tick a set.
2. Camera form check: allow the camera; the skeleton should follow you at a smooth rate (the log line `[cam]` in
   `adb logcat | grep -i console` shows the frame size).
3. Body check → Heart rate: the torch comes on, *Signal* shows the frame rate. Then HRV. HRV needs 55+ fps; many
   Android phones only give 30 fps to apps outside slow-motion video, and then the app says HRV can't be read on this
   phone (heart rate still works). Note the fps on each test phone.
4. Food → voice log: allow the microphone, say "do parathe aur chai". Check English and Urdu/Hindi.
5. Food → barcode: the full-screen scanner opens and fills in the number. Then "Read it from a photo".
6. Me → Health Connect: Connect, allow the types, then *Read again*. On a Galaxy, turn on Samsung Health → Settings →
   Health Connect first. Steps on Food should match Samsung Health's count for today.
7. Longevity → read a lab report from a photo and from a PDF.
8. Share a result (share sheet opens), turn on a reminder (Android 13+ asks to allow notifications), Muhammad reads a
   message aloud, the screen stays on during a camera session.
9. Airplane mode: the app still opens and logs a workout.

## Play Store

- App id `com.shredbyqk.app` (change it before the first upload if the app is renamed: it can never change after).
- **Signing:** make an upload key once (`keytool -genkeypair -v -keystore upload.jks -alias upload -keyalg RSA -keysize 2048 -validity 10000`),
  keep it in `~/.shred-secrets/` (never in the repo: `*.jks` is ignored), and let Google Play manage the app signing key.
- Build the release bundle: `cd android && ./gradlew bundleRelease` → `android/app/build/outputs/bundle/release/app-release.aab`.
- **Health Connect declaration:** Play Console → App content → Health apps, plus the Health Connect permissions form:
  say why each type is read (steps for food targets; sleep, resting HR, HRV and breathing to adjust training; skin
  temperature for the cycle page). Google reviews this by hand.
- **Privacy policy URL** (required): must cover camera, microphone, health data, and that video and health data stay
  on the phone. Health Connect's "why does this app need access?" link opens the Health Connect card in Me; a full
  privacy policy page in the app would be better.
- **Data safety form:** health and fitness data (on device, not shared), audio (voice, processed by the phone's
  recogniser), photos and videos (on device), approximate location (prayer times), account details if signed in.
- Target API level must be the one Google currently requires (35 in 2026; raise `targetSdkVersion` in
  `android/variables.gradle` when Google asks).

## Checked on the emulator (2026-12-04)

- Builds with Gradle (compileSdk 36, AGP 8.9.1, Kotlin 2.1); all Kotlin compiled.
- The app opens; all seven plugins are registered (`Capacitor.Plugins`: Steps, Health, Barcode, AndroidExtras, Speech,
  PulseCamera, TextScan) and the shim gives `navigator.share`, `Notification`, `navigator.wakeLock`, `speechSynthesis`.
- Sign-up (9 steps), Start workout → before-you-train sheet → workout list → tick a set with a real tap (1/20 sets,
  rest timer starts). Screenshots `docs/android-screens/`.
- Keep-awake: Android's `FLAG_KEEP_SCREEN_ON` is set on the window during the workout.
- Camera form check: the camera opens (720×1280), frames go through MediaPipe, no errors. The emulator's camera is a
  computer-drawn room with no person in it, so it finds no one there. On `tests/pose.jpg` inside the Android WebView,
  MediaPipe on the CPU finds the person (nose and ankles in the right places); on the emulator's GPU it finds no one,
  which is why the per-phone GPU check was added.
- Gesture-bar spacing: the WebView reported 0; the app now gets 24 px from Android and the tab bar and sheet buttons
  clear the bar (`fix-before-gesture-bar.png` is before).
- Pose GPU check: on the emulator the check answered "GPU finds no one", so the form check ran on the CPU, without errors.
- Food voice log: "Listening… tap to stop", the recogniser started with English + Hindi on Android 15; with no
  microphone audio in the emulator it ended with "Didn't catch anything", as it should.
- Body check pulse: the native camera streams the colour signal at 30 fps and says "No fingertip found" with no finger.
  Asked for 240 fps on a camera without a high-speed mode, it answers `{ fps: 30, mode: "normal" }`.
- Health Connect: the card shows the Galaxy Watch / Ring steps; with permissions allowed it reads Health Connect and
  shows "No data" (an emulator has no watch).
- Barcode: Google's scanner couldn't start on the emulator (its module comes through the Play Store), so the app took a
  photo with the camera app instead, as on a phone without Google Play; "Read it from a photo" → Android's photo
  picker → ML Kit read a generated EAN-13 (8964000123454) and the app looked it up.
- Share opens Android's share sheet; a notification is posted natively (Android 13+ permission granted).

## Not done or not known yet (honest list)

Needs a real Android phone (ideally a Galaxy):
- **HRV frame rate and the torch in high-speed mode.** The 120–240 fps mode is built and compiles; whether a given
  phone keeps the torch on in that mode is checked after 2.5 s, and the app falls back to the normal 60/30 fps mode if
  not. HRV is refused below 55 fps (by design, `js/hr.js`). Note the fps each test phone reaches.
- **Samsung's own data types:** which ones Samsung Health writes to Health Connect (see above).
- **Voice:** recognition quality, and the two-language mode (Android 14+ only; Android 13 and older hear one language).
- **Form check speed** on a real phone (the emulator ran at under 1 frame a second because the Mac was overloaded).
- **Barcode** camera scan, photo read, and the no-Google-Play fallback: compiled, not run with a real barcode.

Different from iPhone by design:
- **Notifications** are shown while the app is open (as on the website and iPhone). Scheduled reminders when the app
  is closed would need Android's alarm or push setup, as they would on iPhone.
