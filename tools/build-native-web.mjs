// Copies the web app into www/, the folder the native iPhone/Android app (Capacitor) loads. See native/README.md.
// Run before every `npx cap sync`: node tools/build-native-web.mjs
import { cpSync, rmSync, mkdirSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { buildIdFrom } from '../js/build.js';
import { isRetiredPath } from '../js/asset-registry.js';
const root = new URL('..', import.meta.url).pathname, out = root + 'www/';
rmSync(out, { recursive: true, force: true }); mkdirSync(out);
// Every page the app links to must be here, or the link opens a blank "no such file" page in the store app.
// img/: exercise pictures (RepDB, js/library-img.js), 2026-12-11.
// data/: the Quran text (reader, memorising, Verse Order). It was missing, so those failed silently in the app (QK, 2026-11-30).
const items = ['index.html', 'coach.html', 'manifest.webmanifest', 'css', 'js', 'vendor', 'models', 'audio', 'icons', 'img', 'data', 'print', 'media', 'fonts'];
// fonts/: Inter for the QK Studio preview (css/studio.css, 20 Dec 2026), local so it works offline and in the app.
// Retired files (QK Atlas, the skin cross-section; js/asset-registry.js RETIRED_PATHS) stay out of the app bundle (19 Dec 2026).
const keep = src => !isRetiredPath(src.slice(root.length));
for (const it of items) if (existsSync(root + it)) cpSync(root + it, out + it, { recursive: true, filter: keep });
// The service worker is for the website (offline caching); a native app ships its files inside, so it's left out.
// Its cache name is still the one build ID (R2, 18 Dec 2026): written to www/build.json for diagnostics (js/build.js).
const build = buildIdFrom(readFileSync(root + 'sw.js', 'utf8'));
if (!build) { console.error('sw.js has no CACHE line: cannot stamp the build'); process.exit(1); }
writeFileSync(out + 'build.json', JSON.stringify({ build }) + '\n');
console.log(`www/ ready (${build}): ${items.filter(i => existsSync(root + i)).join(', ')}`);
