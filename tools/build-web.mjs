// Makes the copy of the app that goes on the web (build 2, backend, 23 Dec 2026): node tools/build-web.mjs [out-folder] [--preview]
//
// Why: on a weak signal the first open is limited by how much must be downloaded (docs/audit/2026-12-22/
// build2-backend.md has the measurements). Nearly a third of the app's JavaScript, once compressed, is comments and
// indentation. This tool copies the site into dist/ with those removed from the app's own JavaScript and CSS
// (tools/lib/strip-js.mjs). It changes nothing else: same files, same names, same code, so the service worker, the
// offline copy and every import work as they do from the repository. vendor/ (other people's code) is copied as it is.
//
// It refuses to finish if any stripped file no longer parses, if a file the service worker expects is missing, or if
// the build name was lost. It does not deploy anything: see docs/server/go-live.md for when to point the host at dist/.
import { cpSync, rmSync, mkdirSync, existsSync, readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, relative } from 'node:path';
import { gzipSync, brotliCompressSync, constants as Z } from 'node:zlib';
import { strip, stripCss } from './lib/strip-js.mjs';
import { buildIdFrom } from '../js/build.js';
import policy from './lib/policy-gaps.cjs';
import indb from './lib/indb-switch.cjs'; // tools/indb.json: the INDB recipes in or out

const root = new URL('..', import.meta.url).pathname;
const preview = process.argv.includes('--preview'), to = process.argv.slice(2).find(a => !a.startsWith('--'));
const out = (to ? (to.startsWith('/') ? to : join(process.cwd(), to)) : join(root, 'dist')).replace(/\/?$/, '/');
if (out === root || root.startsWith(out)) { console.error('refusing to build over the repository itself'); process.exit(1); }
// 26 Dec 2026 (launch audit A07): no public page goes out with an unfilled field. --preview makes a copy for testing only.
const unfinished = policy.siteGaps(root);
if (unfinished.length) { console.error(policy.refusal(unfinished)); if (!preview) process.exit(1); console.error('--preview: made for testing on this computer only. Do not publish this folder.'); }
// The whole site. sw.js lists what the phone keeps; every one of those must be among these (checked below).
const ITEMS = ['index.html', 'coach.html', 'privacy.html', 'manifest.webmanifest', 'sw.js', 'app-status.json', '_headers', 'css', 'js', 'vendor', 'models', 'audio', 'icons', 'img', 'data', 'print', 'media', 'fonts'];
rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true });
for (const it of ITEMS) if (existsSync(root + it)) cpSync(root + it, out + it, { recursive: true });
if (!indb.applyIndb(out)) console.log('INDB recipes left out (tools/indb.json)');

const files = []; const walk = d => { for (const f of readdirSync(d)) { const p = join(d, f); statSync(p).isDirectory() ? walk(p) : files.push(p); } };
walk(out + 'js'); walk(out + 'css'); files.push(out + 'sw.js');
const size = b => ({ raw: b.length, gz: gzipSync(b, { level: 9 }).length, br: brotliCompressSync(b, { params: { [Z.BROTLI_PARAM_QUALITY]: 11 } }).length });
const tot = { before: { raw: 0, gz: 0, br: 0 }, after: { raw: 0, gz: 0, br: 0 } }; let n = 0; const bad = [];
for (const f of files) {
  const isJs = /\.m?js$/.test(f), isCss = /\.css$/.test(f); if (!isJs && !isCss) continue;
  const src = readFileSync(f, 'utf8'), res = isJs ? strip(src) : stripCss(src);
  if ((isJs ? strip(res) : stripCss(res)) !== res) bad.push(`${relative(out, f)}: stripping twice gave a different file`);
  writeFileSync(f, res); n++;
  const a = size(Buffer.from(src)), b = size(Buffer.from(res)); for (const k of ['raw', 'gz', 'br']) { tot.before[k] += a[k]; tot.after[k] += b[k]; }
  if (isJs) { try { execFileSync(process.execPath, ['--check', f], { stdio: 'pipe' }); } catch (e) { bad.push(`${relative(out, f)}: no longer parses: ${String(e.stderr).split('\n').slice(0, 3).join(' ')}`); } }
}
// The service worker's list and build name must have survived.
const sw = readFileSync(out + 'sw.js', 'utf8'), build = buildIdFrom(sw);
if (!build || build !== buildIdFrom(readFileSync(root + 'sw.js', 'utf8'))) bad.push('sw.js lost its build name');
const shell = [...(sw.match(/const SHELL = \[([\s\S]*?)\n\];/)?.[1] || '').matchAll(/'([^']+)'/g)].map(m => m[1]).filter(p => p !== './');
if (shell.length < 300) bad.push(`sw.js lists only ${shell.length} files: the list was not read`);
const missing = shell.filter(p => !existsSync(out + p)); if (missing.length) bad.push(`files the service worker keeps are missing from the build: ${missing.slice(0, 8).join(', ')}`);
if (bad.length) { console.error('BUILD FAILED\n' + bad.join('\n')); rmSync(out, { recursive: true, force: true }); process.exit(1); }
const kb = x => Math.round(x / 1024);
writeFileSync(out + 'build.json', JSON.stringify({ build, stripped: true, ...(unfinished.length ? { publish: false } : {}) }) + '\n');
console.log(`${relative(process.cwd(), out) || out} ready (${build}): ${n} files stripped; app code ${kb(tot.before.raw)} -> ${kb(tot.after.raw)} kB, gzip ${kb(tot.before.gz)} -> ${kb(tot.after.gz)} kB, brotli ${kb(tot.before.br)} -> ${kb(tot.after.br)} kB`);
