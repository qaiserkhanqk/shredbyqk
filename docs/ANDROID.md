# The Android app (Samsung and every other Android phone)

The Android app is the same web app as the iPhone app, wrapped with Capacitor 7 in `android/`. Every native feature
the iPhone app has now has an Android version. **None of the Android code has been compiled or run yet**: on
2026-12-04 this Mac had no Java, no Android SDK and no Android phone attached. The first build will probably need
small fixes (wrong import, changed library field name). Before calling it done, go through "First build" and
"Check on a phone" below.

## What is where

| Feature | iPhone | Android |
|---|---|---|
| Steps (Food tab) | `StepsPlugin.swift` (Apple Health) | `StepsPlugin.kt` (Health Connect) |
| Sleep, resting HR, HRV, breathing, wrist temperature | `HealthPlugin.swift` | `HealthPlugin.kt` (Health Connect) |
| Fingertip pulse and HRV: torch, high frame rate | `PulseCameraPlugin.swift` | `PulseCameraPlugin.kt` (Camera2) |
| Voice input (food voice log, Muhammad) | `SpeechPlugin.swift` | `SpeechPlugin.kt` (the phone's recogniser: Google's, or Samsung's on Galaxy) |
| Barcode scanner | `BarcodePlugin.swift` | `BarcodePlugin.kt` (Google's code scanner, Play services) |
| Reading a lab report (photo or PDF) | `TextScanPlugin.swift` (Vision) | `TextScanPlugin.kt` (ML Kit, Play services) |
| Share sheet, notifications, keep-awake, read aloud | the iPhone web view has them | `AndroidExtrasPlugin.kt` + `js/android.js` |
| Camera form check (MediaPipe) | in the web view | in the web view (WebGL, `models/*.task` shipped inside the app) |
| Photo and video upload | in the web view | in the web view (Capacitor's file chooser) |
| Offline | files ship inside the app | files ship inside the app |

The `.kt` files are written in `native/android/` and copied into `android/app/src/main/java/com/shredbyqk/app/`.
`tests/native-sync.test.mjs` fails if the copies differ, if a plugin isn't registered in `MainActivity.kt`, or if the
iPhone has a plugin Android lacks.

`js/android.js` runs only in the Android app. Android's WebView has no `navigator.share`, no `Notification`, no
working `speechSynthesis` and an unreliable wake lock; the file puts Android-backed versions in their place, so the
rest of the app is unchanged. The service worker stays off in the store apps (`js/app.js`): the app's files are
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

## What QK must install (once)

1. **Android Studio** (free): https://developer.android.com/studio. Open it once and let the setup wizard install
   the Android SDK (Platform 35), the SDK build tools and the platform tools. It brings its own Java (JDK 21), which
   is what Capacitor 7 needs.
2. Tell the terminal where they are (add to `~/.zshrc`, then open a new terminal):
   ```bash
   export ANDROID_HOME="$HOME/Library/Android/sdk"
   export JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home"
   export PATH="$PATH:$ANDROID_HOME/platform-tools"
   ```
3. **An Android phone with USB debugging**, ideally a Samsung Galaxy (the main target): Settings → About phone →
   Software information → tap *Build number* 7 times → back to Settings → Developer options → *USB debugging* on.
   Plug it in with a USB cable and accept "Allow USB debugging?" on the phone. `adb devices` should list it.
   An emulator works for most screens but has no real camera, torch, Health Connect data or microphone quality.
4. For release: a **Google Play developer account** (one-off $25) in QK's name or the company's.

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

If the build stops on a Kotlin error, it is almost certainly in a file that was never compiled: fix it in
`native/android/`, copy it into `android/app/src/main/java/com/shredbyqk/app/`, and build again. Library versions are
in `android/app/build.gradle` (Health Connect `connect-client` must stay 1.1.0 or newer for skin temperature).

After every web change: `node tools/build-native-web.mjs && npx cap sync android`, then build again.
After a logo change (e.g. the rename): `node tools/render-android-icons.cjs` redraws the launcher icons.

## Check on a phone (in this order)

1. Sign up, Start workout → workout list → tick a set.
2. Camera form check: allow the camera; the skeleton should follow you at a smooth rate (the log line `[cam]` in
   `adb logcat | grep -i console` shows the frame size).
3. Body check → Heart rate: the torch comes on, *Signal* shows the frame rate. Then HRV. HRV needs 55+ fps; many
   Android phones only give 30 fps to apps outside slow-motion video, and then the app says HRV can't be read on this
   phone (heart rate still works). Note the fps on each test phone.
4. Food → voice log: allow the microphone, say "do parathe aur chai". Check English and Urdu/Hindi.
5. Food → barcode: the full-screen scanner opens and fills in the number.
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

## Not done or not known yet (honest list)

- **Nothing compiled.** No JDK or Android SDK on this Mac on 2026-12-04, so no APK and no screenshots.
- **HRV frame rate:** Android apps usually get 30 fps from the camera outside slow-motion video. Where the phone offers
  only 30, HRV is refused (by design, `js/hr.js`); heart rate works. Getting 60–240 fps needs Camera2's high-speed
  session, which isn't written.
- **Voice in two languages at once:** iPhone listens in English and Hindi side by side and keeps the better one.
  Android's recogniser does one language at a time; the app passes the recogniser's other guesses to the food page.
- **Samsung's own data types:** which ones Samsung Health writes to Health Connect is to be checked on a Galaxy Watch
  and Ring (see above).
- **Barcode from a photo:** Google's scanner reads from the camera only; the iPhone's "Photo" button has no Android
  twin yet. Typing the number still works.
- **Notifications** are shown while the app is open (as on the website and iPhone). Scheduled reminders when the app
  is closed would need Android's alarm or push setup.
- **Phones without Google Play services** (Huawei, some phones sold in China): barcode and lab-report reading don't
  work there; everything else does.
