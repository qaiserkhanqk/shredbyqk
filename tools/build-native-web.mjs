// Copies the web app into www/, the folder the native iPhone/Android app (Capacitor) loads. See native/README.md.
// Run before every `npx cap sync`: node tools/build-native-web.mjs
import { cpSync, rmSync, mkdirSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { buildIdFrom } from '../js/build.js';
import { isRetiredPath } from '../js/asset-registry.js';
import policy from './lib/policy-gaps.cjs';
import indb from './lib/indb-switch.cjs'; // tools/indb.json: the INDB recipes in or out
const root = new URL('..', import.meta.url).pathname, out = root + 'www/';
// 26 Dec 2026 (launch audit A07): a build for the App Store, TestFlight or Google Play must use --store, which refuses
// while a public page has an unfilled field. Without it this is the owner's own copy, for a phone plugged into this
// computer: it is made, and the app itself calls the policy a draft.
const unfinished = policy.siteGaps(root);
if (unfinished.length) { console.error(policy.refusal(unfinished)); if (process.argv.includes('--store')) process.exit(1); console.error('Made for your own phone only. Do not send this build to a store.'); }
rmSync(out, { recursive: true, force: true }); mkdirSync(out);
// Every page the app links to must be here, or the link opens a blank "no such file" page in the store app.
// img/: exercise pictures (RepDB, js/library-img.js), 2026-12-11.
// data/: the Quran text (reader, memorising, Verse Order). It was missing, so those failed silently in the app (QK, 2026-11-30).
// privacy.html: the policy page the sign-up and Me links open (23 Dec 2026, audit item 12: it was missing, so the link failed in the app).
const items = ['index.html', 'coach.html', 'privacy.html', 'manifest.webmanifest', 'css', 'js', 'vendor', 'models', 'audio', 'icons', 'img', 'data', 'print', 'media', 'fonts'];
// fonts/: Inter for the QK Studio preview (css/studio.css, 20 Dec 2026), local so it works offline and in the app.
// Retired files (QK Atlas, the skin cross-section; js/asset-registry.js RETIRED_PATHS) stay out of the app bundle (19 Dec 2026).
const keep = src => !isRetiredPath(src.slice(root.length));
for (const it of items) if (existsSync(root + it)) cpSync(root + it, out + it, { recursive: true, filter: keep });
if (!indb.applyIndb(out)) console.log('INDB recipes left out (tools/indb.json)');
// 23 Dec 2026 (build 2, backend): index.html now carries a Content-Security-Policy. It has been tried in a desktop
// browser only (tests/csp.cjs). Whether the phone's web view accepts the same line for the app's own address
// (capacitor://localhost), the camera models and the native plug-ins is NOT known, and a wrong policy would leave a
// blank app. So the store app's copy has the line removed unless this tool is run with --csp. Try --csp on a phone
// (camera tracking, pulse, Apple Health, chat), then make it the default.
if (!process.argv.includes('--csp')) {
  const page = readFileSync(out + 'index.html', 'utf8'), cut = page.replace(/[ \t]*<meta http-equiv="Content-Security-Policy"[^>]*>\n?/, '');
  if (cut === page) { console.error('index.html has no Content-Security-Policy line to remove: check tools/build-native-web.mjs'); process.exit(1); }
  writeFileSync(out + 'index.html', cut);
}
// The service worker is for the website (offline caching); a native app ships its files inside, so it's left out.
// Its cache name is still the one build ID (R2, 18 Dec 2026): written to www/build.json for diagnostics (js/build.js).
const build = buildIdFrom(readFileSync(root + 'sw.js', 'utf8'));
if (!build) { console.error('sw.js has no CACHE line: cannot stamp the build'); process.exit(1); }
writeFileSync(out + 'build.json', JSON.stringify({ build, ...(unfinished.length ? { publish: false } : {}) }) + '\n');
console.log(`www/ ready (${build}): ${items.filter(i => existsSync(root + i)).join(', ')}`);
