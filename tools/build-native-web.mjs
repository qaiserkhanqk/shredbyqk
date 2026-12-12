// Copies the web app into www/, the folder the native iPhone/Android app (Capacitor) loads. See native/README.md.
// Run before every `npx cap sync`: node tools/build-native-web.mjs
import { cpSync, rmSync, mkdirSync, existsSync } from 'node:fs';
const root = new URL('..', import.meta.url).pathname, out = root + 'www/';
rmSync(out, { recursive: true, force: true }); mkdirSync(out);
// Every page the app links to must be here, or the link opens a blank "no such file" page in the store app.
// img/: exercise pictures (RepDB, js/library-img.js), 2026-12-11.
// data/: the Quran text (reader, memorising, Verse Order). It was missing, so those failed silently in the app (QK, 2026-11-30).
const items = ['index.html', 'coach.html', 'manifest.webmanifest', 'css', 'js', 'vendor', 'models', 'audio', 'icons', 'img', 'data', 'print', 'media'];
for (const it of items) if (existsSync(root + it)) cpSync(root + it, out + it, { recursive: true });
// The service worker is for the website (offline caching); a native app ships its files inside, so it's left out.
console.log(`www/ ready: ${items.filter(i => existsSync(root + i)).join(', ')}`);
