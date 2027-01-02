// Offline cache: every app module is cached for offline use. Until 22 Dec 2026 app code was fetched network-first so
// a deploy reached phones on their next open (a cache-first shell kept old versions alive); see the dated note below.
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
let fail = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : ' ' + extra}`); if (!ok) fail++; };
// 23 Dec 2026 (female brief, deliberate): three files are kept OFF the phone on purpose. They are sandbox or
// clinician-preview code that no app file may import (asserted in tests/genes-isolation.test.mjs and
// tests/bloods2-preview.test.mjs). Each must stay out of sw.js, and nothing else may be added here without that proof.
const NOT_SHIPPED = ['genes-contract.js', 'bloods-plan-preview.js', 'bloods-notes.js'];
const missing = readdirSync(new URL('../js', import.meta.url)).filter(f => f.endsWith('.js') && !NOT_SHIPPED.includes(f) && !sw.includes(`'js/${f}'`));
// 2026-11-28: the file must also be valid JavaScript. A merge on main left a line of files before "const SHELL = [", so
// sw.js did not parse and the offline cache could not install; the text checks below still passed.
check('sw.js is valid JavaScript (it parses)', (() => { try { new Function(sw); return true; } catch (e) { return false; } })(), 'SyntaxError');
check('every js module is in the offline shell', !missing.length, missing.join(' '));
{ const jsDir = new URL('../js/', import.meta.url), all = readdirSync(jsDir).filter(f => f.endsWith('.js') && !NOT_SHIPPED.includes(f));
  const users = all.filter(f => NOT_SHIPPED.some(n => readFileSync(new URL(f, jsDir), 'utf8').replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, '').includes(n)));
  check('the sandbox and preview files are not in the offline shell and no shipped file imports them', NOT_SHIPPED.every(f => !sw.includes(`'js/${f}'`)) && !users.length, users.join(' ')); }
// 2026-12-06: a merge put the cache name 'shred-qk-v194' into the file list. cache.addAll fails on any missing URL, so the
// offline cache would not install. Every listed entry must be a real file (or the site root).
const shell = (sw.match(/const SHELL = \[([\s\S]*?)\];/) || [, ''])[1];
const notFiles = [...shell.matchAll(/'([^']+)'/g)].map(m => m[1])
  .filter(p => p !== './' && !existsSync(new URL('../' + p.replace(/^\.\//, ''), import.meta.url)));
check('every offline-shell entry is a real file', !notFiles.length, notFiles.join(' '));
// 22 Dec 2026 (docs/roadmap/reliability.md): the two checks here used to be "app code is network-first"
// (/fetch(e.request).then(save).catch/) and "models stay cache-first" (/heavy ? caches.match/). Network-first made every
// open download the whole app again (about a minute on weak 3G) and wrote new files into the installed copy one by
// one, so a phone could hold a mix of old and new files. The behaviour changed on purpose: the installed build is
// served first and replaced only whole. The worry the old check guarded (a cache-first shell keeping old versions
// alive) is now covered by the update flow, which tests/sw-update.test.mjs runs for real: a new build installs in
// the background, takes over when the page allows, and a deploy that forgot to change CACHE is still picked up.
check('app code is served from the installed build first', /\.then\(built\)\.then\(hit => hit \|\|/.test(sw));
check('files outside the build are newest-first when online, kept copy when not', /fetch\(e\.request\)\.then\(extra\)\.catch\(\(\) => kept\(\)/.test(sw));
check('models stay cache-first', /heavy\s*\n?\s*\? kept\(\)\.then\(k => k \|\| fetch\(e\.request\)\.then\(extra\)\)/.test(sw));
check('nothing fetched later is written into the installed build', !/caches\.open\(CACHE\)\.then\(c => c\.put\(e\.request/.test(sw));
check('install checks every file with the server (never a stale copy from the browser\'s own cache)', /new Request\(urls\[n\], \{ cache: 'no-cache' \}\)/.test(sw) && !/addAll\(/.test(sw));
check('a new build does not take over a running page by itself', /if \(!self\.registration\.active\) return self\.skipWaiting\(\)/.test(sw) && (sw.match(/skipWaiting\(\)/g) || []).length === 2);

// 22 Dec 2026: every file the two pages can reach must be in the build. The check above only sees js/*.js; this one
// starts at index.html and coach.html and follows script/link tags, static and dynamic imports, workers and
// new URL(…, import.meta.url), so a module imported by another module from a sub-folder, a vendor file or a model is
// caught too. A file missing from the build works online and fails with no signal.
import path from 'node:path';
const inShell = new Set([...shell.matchAll(/'([^']+)'/g)].map(m => m[1].replace(/^\.\//, '')));
// Loaded on first use by choice (large): works with no signal only after it has been used once with signal.
// 2 Jan 2027, deliberate: vendor/tf.fesm.min.mjs (1.1 MB) checks a photo before it is shared with friends. Sharing needs the internet, and
// friends is off, so it is fetched and kept the first time it is used instead of being downloaded by every phone.
const FIRST_USE = new Set(['models/face_landmarker.task', 'vendor/tf.fesm.min.mjs']);
const at = rel => new URL('../' + rel, import.meta.url);
const strip = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');
const seen = new Map(), queue = [];
const add = (rel, from) => { rel = path.posix.normalize(rel); if (!seen.has(rel)) { seen.set(rel, from); queue.push(rel); } };
for (const page of ['index.html', 'coach.html']) {
  for (const m of readFileSync(at(page), 'utf8').matchAll(/<(?:script|link|img|source)\b[^>]*?\b(?:src|href)="([^"#?]+)[^"]*"/g)) if (!/^(https?:|data:|mailto:|\/\/)/.test(m[1])) add(m[1].replace(/^\.\//, ''), page);
}
const FROM_FILE = [/(?:import|export)\s[^'"`;]*?from\s*['"]([^'"]+)['"]/g, /import\s*['"]([^'"]+)['"]/g, /import\(\s*['"]([^'"]+)['"]\s*\)/g, /new URL\(\s*['"]([^'"]+)['"]\s*,\s*import\.meta\.url\s*\)/g];
const FROM_PAGE = [/new (?:Shared)?Worker\(\s*['"]([^'"]+)['"]/g, /importScripts\(\s*['"]([^'"]+)['"]/g];
while (queue.length) {
  const f = queue.shift(); if (!/\.(js|mjs)$/.test(f) || !existsSync(at(f))) continue;
  const src = strip(readFileSync(at(f), 'utf8'));
  for (const rx of FROM_FILE) for (const m of src.matchAll(rx)) if (/^\.{0,2}\//.test(m[1])) add(path.posix.join(path.posix.dirname(f), m[1]), f);
  for (const rx of FROM_PAGE) for (const m of src.matchAll(rx)) if (!/^https?:/.test(m[1])) add(m[1].replace(/^\.\//, ''), f);
}
const isDir = rel => { try { return statSync(at(rel)).isDirectory(); } catch { return false; } };
const reach = [...seen].filter(([f]) => !isDir(f) && !FIRST_USE.has(f));
const gone = reach.filter(([f]) => !existsSync(at(f))), unlisted = reach.filter(([f]) => existsSync(at(f)) && !inShell.has(f));
check('the reach check follows the app (hundreds of files from the two pages)', seen.size > 400, String(seen.size));
check('every file the pages reach exists', !gone.length, gone.map(([f, from]) => `${f} (from ${from})`).join(' '));
check('every file the pages reach is in the offline build', !unlisted.length, unlisted.map(([f, from]) => `${f} (from ${from})`).join(' '));
check('files left to first use are real files', [...FIRST_USE].every(f => existsSync(at(f))));
if (fail) { console.log(`${fail} FAILED`); process.exit(1); }
console.log('sw: all pass');
