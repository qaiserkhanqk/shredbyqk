// The published copy of the app (tools/build-site.cjs, 25 Dec 2026): comments and spacing out of js/ and css/, and
// nothing else changed. These checks hold the tool to that promise and hold the release file to using it safely.
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync, existsSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = p => readFileSync(join(ROOT, p), 'utf8');
let pass = 0, fail = 0;
const check = (name, ok, detail = '') => { if (ok) { pass++; console.log(`PASS ${name}`); } else { fail++; console.log(`FAIL ${name}${detail ? '  ' + detail : ''}`); } };

// ---- 1. The release file and the pinned tool (no extra install needed to check these) ----
{
  const yml = read('.github/workflows/pages.yml'), lines = yml.split('\n'), at = re => lines.findIndex(l => re.test(l));
  const test = at(/- run: npm test\b/), clean = at(/- run: git clean/), b1 = at(/build-site\.cjs --out _check/), smoke = at(/- run: node _check\/tests\/e2e\.cjs/), b2 = at(/build-site\.cjs --out _site/), upload = at(/upload-pages-artifact@/), deploy = at(/deploy-pages@/);
  check('release: tests, then the copy, then the browser check on the copy, then a fresh copy, then upload', [test, clean, b1, smoke, b2, upload, deploy].every(n => n >= 0) && test < clean && clean < b1 && b1 < smoke && smoke < b2 && b2 < upload && upload < deploy, JSON.stringify({ test, clean, b1, smoke, b2, upload, deploy }));
  const first = at(/- run: node _check\/tests\/first-open-ui\.cjs/);
  check('release: the first open of the copy is checked in a browser too, before the fresh copy is made (25 Dec 2026)', first > smoke && first < b2, JSON.stringify({ smoke, first, b2 }));
  check('release: the uploaded folder is the fresh copy (_site), not the one a test has opened', /upload-pages-artifact@[^\n]*\n\s+with:\n\s+path: _site\n/.test(yml));
  check('release: putting the committed files back keeps node_modules (the copy tool lives there)', /git clean -fdx -e node_modules && git checkout -- \./.test(yml));
  check('release: no step may fail quietly', !/continue-on-error:\s*true/.test(yml));
  const pkg = JSON.parse(read('package.json')), lock = JSON.parse(read('package-lock.json'));
  check('the copy tool\'s one dependency is pinned to an exact version', /^\d+\.\d+\.\d+$/.test(pkg.devDependencies?.esbuild || ''), String(pkg.devDependencies?.esbuild));
  check('the lockfile holds that version, with the Linux build the release machine needs', lock.packages?.['node_modules/esbuild']?.version === pkg.devDependencies?.esbuild && !!lock.packages?.['node_modules/@esbuild/linux-x64']);
  check('the copy folders are never committed', /^_site\/$/m.test(read('.gitignore')) && /^_check\/$/m.test(read('.gitignore')));
}

// ---- 2. The tool itself ----
let esbuild = null;
try { esbuild = require('esbuild'); } catch { /* reported below */ }
if (!esbuild) {
  // The release machine always has it (npm ci). A developer folder that shares another folder's node_modules may not.
  if (process.env.CI) { console.log('FAIL esbuild is not installed on the release machine (npm ci should have installed it)'); process.exit(1); }
  console.log(`build-site: ${pass} passed, ${fail} failed. NOT RUN: the checks of the tool itself, because esbuild is not installed here (npm ci installs it).`);
  process.exit(fail ? 1 : 0);
}
const { shrinks, shrink, build } = require('../tools/build-site.cjs');

check('only the app\'s own code and styles are made smaller', shrinks('js/app.js') === 'js' && shrinks('js/twin/lab.js') === 'js' && shrinks('css/styles.css') === 'css');
check('sw.js, pages, vendor code, tools, data and already-small files are left alone', ['sw.js', 'index.html', 'privacy.html', 'vendor/three.js', 'tools/build-site.cjs', 'tests/e2e.cjs', 'js/x.min.js', 'css/x.min.css', 'js/data.json', 'manifest.webmanifest', 'docs/js/a.js'].every(f => shrinks(f) === null));

const SRC = `// A note for people.
/**
 * A longer note: threshold 5 [J].
 */
export const NAME = 'shred // not a comment';
export const BLOCK = "/* not a comment */";
const veryLongLocalName = 7;   // trailing note
export function sum(firstNumber, secondNumber) {
  const total = firstNumber + secondNumber + veryLongLocalName;
  return total;
}
export const TEMPLATE = \`line one
  line two // kept
line three\`;
export const RE = /\\/\\/ slashes/;
export class Thing { static label = 'Thing'; name() { return Thing.name; } }
export const arrow = (value) => { if (value == null) { return 'none'; } return String(value); };
`;
const small = shrink(esbuild, SRC, 'js');
check('comments are gone', !/A note for people|A longer note|trailing note/.test(small));
check('the file is smaller', small.length < SRC.length * 0.8, `${SRC.length} -> ${small.length}`);
check('no name is shortened or changed', ['NAME', 'BLOCK', 'veryLongLocalName', 'firstNumber', 'secondNumber', 'total', 'TEMPLATE', 'Thing', 'arrow', 'value'].every(n => new RegExp(`\\b${n}\\b`).test(small)));
check('no code is rewritten (== null stays == null, if stays if)', small.includes('value==null') && small.includes('if(') && small.includes('return String(value)'));
{
  const dir = mkdtempSync(join(tmpdir(), 'build-site-'));
  try {
    writeFileSync(join(dir, 'a.mjs'), SRC); writeFileSync(join(dir, 'b.mjs'), small);
    const a = await import(pathToFileURL(join(dir, 'a.mjs')).href), b = await import(pathToFileURL(join(dir, 'b.mjs')).href);
    const same = a.NAME === b.NAME && a.BLOCK === b.BLOCK && a.TEMPLATE === b.TEMPLATE && a.sum(2, 3) === b.sum(2, 3) && String(a.RE) === String(b.RE) && new a.Thing().name() === new b.Thing().name() && a.arrow(null) === b.arrow(null) && a.arrow(4) === b.arrow(4) && Object.keys(a).join() === Object.keys(b).join();
    check('the smaller file behaves the same and exports the same names (strings, multi-line text, patterns, class names)', same);
  } finally { rmSync(dir, { recursive: true, force: true }); }
}
const css = shrink(esbuild, '/* note */\n.card {\n  color: #ff0000;\n  margin: 0px 4px;\n}\n@media (min-width: 600px) { .card { display: grid; } }\n', 'css');
check('styles: comments and spacing out, the rules as written', !css.includes('note') && css.includes('.card{color:#ff0000;margin:0px 4px}') && css.includes('@media(min-width:600px){.card{display:grid}}'), css);
check('text that is not code is refused, not guessed', (() => { try { shrink(esbuild, 'export const = ;', 'js'); return false; } catch { return true; } })());

// A small made-up site: what is copied, what is shrunk, what is left exactly as it was.
{
  const dir = mkdtempSync(join(tmpdir(), 'build-site-')), src = join(dir, 'src'), out = join(src, '_site');
  try {
    const put = (rel, body) => { mkdirSync(dirname(join(src, rel)), { recursive: true }); writeFileSync(join(src, rel), body); };
    const SW = "// service worker\nconst CACHE = 'shred-qk-v999';   // build number\nself.addEventListener('install', () => {});\n";
    put('sw.js', SW); put('index.html', '<!-- page -->\n<script type="module" src="js/app.js"></script>\n');
    put('js/app.js', "// start\nimport { n } from './lib/n.js';\n\nexport const twice = n * 2; // doubled\n");
    put('js/lib/n.js', '/** the number */\nexport const n = 21;\n'); put('js/broken.js', 'export const = ;\n');
    put('js/ready.min.js', '// keep me\nvar a=1;\n'); put('css/styles.css', '/* c */\nbody {\n  margin: 0;\n}\n');
    put('vendor/lib.js', '// vendor note\nvar v = 1;\n'); put('img/dot.bin', Buffer.from([0, 255, 1, 254, 10, 13]));
    const sum = build({ root: src, out, fromDisk: true, esbuild });
    const o = rel => readFileSync(join(out, rel)), s = rel => readFileSync(join(src, rel));
    check('made-up site: sw.js is byte for byte the same (the build number is read from its text)', o('sw.js').equals(s('sw.js')) && /const CACHE = 'shred-qk-v999'/.test(String(o('sw.js'))));
    check('made-up site: the page, vendor code, a .min.js file and a picture are byte for byte the same', ['index.html', 'vendor/lib.js', 'js/ready.min.js', 'img/dot.bin'].every(f => o(f).equals(s(f))));
    check('made-up site: app code and styles are smaller, at the same addresses', o('js/app.js').length < s('js/app.js').length && o('js/lib/n.js').length < s('js/lib/n.js').length && o('css/styles.css').length < s('css/styles.css').length && !String(o('js/app.js')).includes('doubled'));
    check('made-up site: a file that is not valid code is published as committed and named', o('js/broken.js').equals(s('js/broken.js')) && sum.keptAsCommitted.length === 1 && sum.keptAsCommitted[0].startsWith('js/broken.js'));
    check('made-up site: the counts are right', sum.files === 9 && sum.shrunk === 3, JSON.stringify(sum));
    const m = await import(pathToFileURL(join(out, 'js/app.js')).href);
    check('made-up site: the copy runs (imports still resolve)', m.twice === 42);
    build({ root: src, out, fromDisk: true, esbuild });
    check('made-up site: building again into a folder inside the site does not copy the copy', !existsSync(join(out, '_site')));
    check('the copy may not replace the checkout', (() => { try { build({ root: src, out: src, fromDisk: true, esbuild }); return false; } catch { return true; } })());
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

// The real app: every file of js/ and css/ must shrink cleanly (none "kept as committed"), and by a real amount.
{
  const all = []; (function walk(d) { for (const e of readdirSync(join(ROOT, d), { withFileTypes: true })) { const rel = `${d}/${e.name}`; if (e.isDirectory()) walk(rel); else all.push(rel); } })('js'); for (const e of readdirSync(join(ROOT, 'css'))) all.push(`css/${e}`);
  let before = 0, after = 0; const bad = [], lost = [];
  for (const rel of all) {
    const kind = shrinks(rel); if (!kind) continue; const text = read(rel);
    try {
      const out = shrink(esbuild, text, kind); before += text.length; after += out.length;
      // Every exported name the source declares is still declared in the copy.
      if (kind === 'js') for (const m of text.matchAll(/^export (?:async )?(?:function\*?|const|let|class) ([A-Za-z_$][\w$]*)/gm)) if (!new RegExp(`\\b${m[1].replace(/\$/g, '\\$')}\\b`).test(out)) lost.push(`${rel}: ${m[1]}`);
    } catch (e) { bad.push(rel); }
  }
  check(`the real app: all ${all.length} files of js/ and css/ shrink cleanly`, bad.length === 0, bad.slice(0, 5).join(', '));
  check('the real app: no exported name is lost', lost.length === 0, lost.slice(0, 5).join(', '));
  check('the real app: at least a quarter smaller before the website compresses it', after < before * 0.75, `${before} -> ${after}`);
  check('the real app: js/build.js can still read the build number from sw.js', (() => { const out = shrink(esbuild, read('js/build.js'), 'js'); return out.includes("/const CACHE = '([^']+)'/") && /const CACHE = 'shred-qk-v\d+'/.test(read('sw.js')); })());
}

console.log(`build-site: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
