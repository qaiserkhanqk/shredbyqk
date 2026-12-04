// The native plugins live in native/ios and native/android; the Xcode and Android Studio projects hold copies.
// This keeps them equal, checks every Android plugin is registered and permitted, and runs js/android.js (the shim
// that gives Android's WebView share, notifications, keep-awake and read-aloud) against a fake Capacitor.
// Run: node tests/native-sync.test.mjs
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';
const root = new URL('..', import.meta.url).pathname, read = p => readFileSync(join(root, p), 'utf8');
let fails = 0; const check = (name, ok) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}`); if (!ok) fails++; };

const pairs = [['native/ios', 'ios/App/App', '.swift'], ['native/android', 'android/app/src/main/java/com/shredbyqk/app', '.kt']];
for (const [src, dst, ext] of pairs) {
  if (!existsSync(join(root, dst))) { check(`${dst} exists`, false); continue; }
  for (const f of readdirSync(join(root, src)).filter(f => f.endsWith(ext)))
    check(`${dst}/${f} is the same as ${src}/${f}`, existsSync(join(root, dst, f)) && read(`${src}/${f}`) === read(`${dst}/${f}`));
}
check('no leftover MainActivity.java next to MainActivity.kt', !existsSync(join(root, 'android/app/src/main/java/com/shredbyqk/app/MainActivity.java')));

const main = read('native/android/MainActivity.kt');
for (const f of readdirSync(join(root, 'native/android')).filter(f => f.endsWith('Plugin.kt')))
  check(`MainActivity registers ${f}`, main.includes(`registerPlugin(${f.replace('.kt', '')}::class.java)`));
// The iPhone's JS names must exist on Android too, or a feature silently disappears there.
const jsNames = d => readdirSync(join(root, d)).flatMap(f => [...read(`${d}/${f}`).matchAll(/jsName = "(\w+)"|@CapacitorPlugin\(\s*name = "(\w+)"/g)].map(m => m[1] || m[2]));
const ios = jsNames('native/ios'), android = jsNames('native/android');
for (const n of ios) check(`Android has the "${n}" plugin the iPhone has`, android.includes(n));

const manifest = read('android/app/src/main/AndroidManifest.xml');
for (const p of ['CAMERA', 'RECORD_AUDIO', 'POST_NOTIFICATIONS', 'health.READ_STEPS', 'health.READ_SLEEP', 'health.READ_RESTING_HEART_RATE', 'health.READ_HEART_RATE_VARIABILITY'])
  check(`manifest asks for ${p}`, manifest.includes(`android.permission.${p}"`));
check('manifest has the Health Connect rationale intent (no permission screen without it)', manifest.includes('androidx.health.ACTION_SHOW_PERMISSIONS_RATIONALE') && manifest.includes('android.intent.action.VIEW_PERMISSION_USAGE'));
check('manifest can find the speech recogniser and speech engine (Android 11+)', manifest.includes('android.speech.RecognitionService') && manifest.includes('android.intent.action.TTS_SERVICE'));
const gradle = read('android/app/build.gradle');
check('app module builds Kotlin and has Health Connect', gradle.includes('org.jetbrains.kotlin.android') && /connect-client:1\.(1|[2-9])/.test(gradle));
check('minSdk is at least 26 (Health Connect)', +read('android/variables.gradle').match(/minSdkVersion = (\d+)/)[1] >= 26);

const html = read('index.html');
check('index.html loads js/android.js before js/app.js', html.indexOf('<script src="js/android.js">') > 0 && html.indexOf('<script src="js/android.js">') < html.indexOf('<script type="module" src="js/app.js">'));
check('sw.js caches js/android.js', read('sw.js').includes("'js/android.js'"));

// js/android.js against a fake Android Capacitor.
const calls = [], handlers = {};
const X = new Proxy({}, { get: (_, k) => k === 'addListener' ? (ev, fn) => { handlers[ev] = fn; return Promise.resolve({ remove() {} }); }
  : k === 'voices' ? () => Promise.resolve({ voices: [{ name: 'en-gb-x-1', lang: 'en-GB' }] })
  : k === 'notifyState' ? () => Promise.resolve({ granted: false }) : k === 'notifyPermission' ? () => Promise.resolve({ granted: true })
  : (a => { calls.push([k, a]); return Promise.resolve({}); }) });
const doc = { hidden: false, addEventListener() {} };
const ctx = { navigator: {}, document: doc, Capacitor: { isNativePlatform: () => true, getPlatform: () => 'android', Plugins: { AndroidExtras: X } } };
ctx.globalThis = ctx; vm.createContext(ctx); vm.runInContext(read('js/android.js'), ctx);
await new Promise(r => setTimeout(r, 0));
check('Android: speechSynthesis and SpeechSynthesisUtterance exist', !!ctx.speechSynthesis && typeof ctx.SpeechSynthesisUtterance === 'function');
check('Android: the phone\'s voices are listed', ctx.speechSynthesis.getVoices()[0]?.lang === 'en-GB');
const u = new ctx.SpeechSynthesisUtterance('Feet planted'); let ended = false; u.onend = () => { ended = true; };
ctx.speechSynthesis.speak(u);
const sp = calls.find(c => c[0] === 'speak');
check('Android: speak() goes to the native speech engine', sp?.[1]?.text === 'Feet planted');
handlers.tts({ id: sp[1].id, event: 'start' }); check('Android: speaking while it plays', ctx.speechSynthesis.speaking === true);
handlers.tts({ id: sp[1].id, event: 'end' }); check('Android: onend fires when it finishes', ended && !ctx.speechSynthesis.speaking);
await ctx.navigator.share({ text: 'My week', url: 'https://x.y' });
check('Android: navigator.share opens the share sheet', calls.some(c => c[0] === 'share' && c[1].text === 'My week\nhttps://x.y'));
check('Android: Notification asks Android 13+ for permission', (await ctx.Notification.requestPermission()) === 'granted' && ctx.Notification.permission === 'granted');
new ctx.Notification('Check-in day', { body: 'Weigh in', tag: 'qk-checkin' });
check('Android: a notification is shown natively', calls.some(c => c[0] === 'notify' && c[1].tag === 'qk-checkin'));
const lock = await ctx.navigator.wakeLock.request('screen'); await lock.release();
check('Android: wake lock keeps the screen on, then lets it go', calls.filter(c => c[0] === 'keepAwake').map(c => c[1].on).join() === 'true,false');
// iPhone and website: does nothing.
const web = { navigator: {}, document: doc, Capacitor: { isNativePlatform: () => true, getPlatform: () => 'ios', Plugins: {} } }; web.globalThis = web;
vm.createContext(web); vm.runInContext(read('js/android.js'), web);
check('iPhone: js/android.js changes nothing', !('speechSynthesis' in web) && !web.navigator.share && !('Notification' in web));

console.log(fails ? `native-sync: ${fails} failed` : 'native-sync: all pass');
if (fails) process.exit(1);
