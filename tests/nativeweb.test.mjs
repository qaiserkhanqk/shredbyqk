// Every local file the app fetches must be copied into the store app (www/). Found 2026-11-30: data/ was missing, so
// the Quran reader and Verse Order did nothing on the iPhone. Run: node tests/nativeweb.test.mjs
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
const root = new URL('..', import.meta.url).pathname;
const build = readFileSync(join(root, 'tools/build-native-web.mjs'), 'utf8');
const copied = JSON.parse(build.match(/const items = (\[[^\]]+\])/)[1].replace(/'/g, '"'));
const files = []; const walk = d => { for (const f of readdirSync(d)) { const p = join(d, f); statSync(p).isDirectory() ? walk(p) : /\.m?js$/.test(f) && files.push(p); } };
walk(join(root, 'js'));
const used = new Set();
for (const f of files) for (const m of readFileSync(f, 'utf8').matchAll(/fetch\(\s*['`]([a-z][^'`$:]*)/g)) used.add(m[1].split('/')[0]);
const missing = [...used].filter(top => !copied.some(c => c === top || c.startsWith(top + '/')));
console.log(missing.length ? `FAIL these folders are fetched but not copied into the app: ${missing.join(', ')}` : `nativeweb: every fetched folder is copied (${[...used].join(', ')})`);
if (missing.length) process.exit(1);
