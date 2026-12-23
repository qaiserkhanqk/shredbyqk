// The web build (tools/build-web.mjs) and its stripper (tools/lib/strip-js.mjs): build 2, backend, 23 Dec 2026.
// The stripper may only remove comments and indentation. These checks prove that on awkward cases, then on every
// JavaScript file of the app: each still parses, and every module that can be loaded here exports the same data
// before and after. Run: node tests/build-web.test.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { strip, stripCss } from '../tools/lib/strip-js.mjs';
let pass = 0, fail = 0;
const ok = (name, cond, extra = '') => { if (cond) pass++; else { fail++; console.log('FAIL', name, typeof extra === 'string' ? extra : JSON.stringify(extra)?.slice(0, 500)); } };
const ROOT = new URL('..', import.meta.url).pathname;
const run = code => new Function(code)();

// ---- awkward cases: the value computed must be the same before and after
const CASES = {
  'a web address inside a string is not a comment': `return 'https://example.com/a//b' + "http://x//y";`,
  'a line comment goes': [`// gone\nreturn 1; // also gone`, s => !/gone/.test(s)],
  'a block comment goes': [`/* gone */ return /* gone */ 2;`, s => !/gone/.test(s)],
  'a comment mark inside a template stays': 'const a = 3; return `x // not a comment ${a /* gone */ + 1} /* stays */ y`;',
  'templates inside templates': 'const f = n => `<${n > 0 ? `b${`${n}//`}` : "i"}>`; return f(1) + f(0);',
  'indentation inside a template is kept': 'return `a\n    b\n\tc`;',
  'a regular expression with // and quotes in it': `return 'a//b"c'.replace(/\\/\\//g, '-').replace(/["']/g, '_') + /[/]\\/\\/x/.test('//x');`,
  'a regular expression after a bracket or keyword': `const t = s => { if (s) return /\\/\\*x\\*\\//.test(s); return typeof /a\\/\\/b/; }; return [t('/*x*/'), t('')].join();`,
  'division is not a regular expression': `const a = 8, b = 2, g = 1; return a / b / g + (a) / 2 + [4][0] / 2; // 9`,
  'division then a comment': `const a = 8, b = 2; return a /b/ 2 // x\n;`,
  'a line break is kept where a line comment ended (automatic semicolons)': `let a = 1 // one\nlet b = 2 // two\nreturn a + b`,
  'a block comment across lines keeps one line break': `let a = 1 /* x\n y */ let_b: { }\nreturn a`,
  'return on its own line still returns nothing': `function f() { return // nothing\n  5 }\nreturn String(f())`,
  'escaped quotes and backslashes': `return 'it\\'s // fine' + "a\\\\" + '//b' + "\\"/*c*/";`,
  'a string holding the comment marks': `return ['/*', '*/', '//', '\`'].join(' ');`,
  'increment after a line break': `let a = 1, b = 2\na\n++b\nreturn a + '-' + b`,
  'a class with comments between members': `class A { /* x */ static v = 1; // y\n  m() { return A.v /* z */ + 1; } }\nreturn new A().m();`,
  'object braces inside a template expression': 'const o = { a: { b: 2 } }; return `v=${ { a: o.a.b }.a }/*k*/ ${[1, 2].map(x => { return `${x}//`; }).join("")}`;',
  'non-English text and emoji': `return 'آپ // 📷' + /* gone */ ' ok';`,
};
for (const [name, c] of Object.entries(CASES)) {
  const [src, also] = Array.isArray(c) ? c : [c, null]; let a, b, err = '';
  try { a = run(src); b = run(strip(src)); } catch (e) { err = e.message; }
  ok(name, !err && a === b && (!also || also(strip(src))), err || [a, b, strip(src)]);
}
ok('indentation and trailing spaces go, the line count of code lines stays', strip('a = 1;   \n      b = 2;\n\n\n   c = 3;') === 'a = 1;\nb = 2;\nc = 3;');
ok('stripping is the same the second time', Object.values(CASES).every(c => { const s = strip(Array.isArray(c) ? c[0] : c); return strip(s) === s; }));
ok('CSS: comments go, strings and addresses stay', stripCss('/* x */\n  a { background: url("a/*b*/c.png"); content: "/* keep */"; } /* y */') === 'a { background: url("a/*b*/c.png"); content: "/* keep */"; } ');

// ---- every file of the app
const files = []; const walk = d => { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); fs.statSync(p).isDirectory() ? walk(p) : /\.m?js$/.test(f) && files.push(p); } };
walk(path.join(ROOT, 'js'));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'shred-strip-'));
try {
  fs.mkdirSync(path.join(tmp, 'js')); let before = 0, after = 0, twice = 0, midline = 0, lines = 0; const lost = [];
  for (const f of files) {
    const src = fs.readFileSync(f, 'utf8'), res = strip(src), to = path.join(tmp, path.relative(ROOT, f));
    fs.mkdirSync(path.dirname(to), { recursive: true }); fs.writeFileSync(to, res); before += src.length; after += res.length;
    if (strip(res) !== res) twice++;
    // Nothing added, nothing moved: each stripped line must be found in the original, in order, after the one before.
    // A line that had a comment in its middle cannot match whole; those are counted and must still be the original's
    // characters in the original's order.
    let at = 0; for (const line of res.split('\n')) { if (!line) continue; const k = src.indexOf(line, at); if (k >= 0) { at = k + line.length; continue; }
      midline++; let q = at, good = true; for (const ch of line) { if (ch === ' ') continue; q = src.indexOf(ch, q); if (q < 0) { good = false; break; } q++; } if (!good && !lost.length) lost.push(`${path.relative(ROOT, f)}: ${line.slice(0, 80)}`); else if (good) at = q; }
    lines += res.split('\n').length;
  }
  ok(`all ${files.length} app files were stripped`, files.length > 600);
  ok('the app is at least a fifth smaller before compression', after < before * 0.8, [before, after]);
  ok('stripping any app file twice changes nothing', twice === 0, twice);
  ok('every stripped line is the original line, in the original order (nothing added or moved)', lost.length === 0, lost);
  ok('lines that lost a comment from their middle are few (under 1 in 50)', midline < lines / 50, [midline, lines]);
  fs.writeFileSync(path.join(tmp, 'package.json'), '{"type":"module"}'); // as the repository itself is read
  if (fs.existsSync(path.join(ROOT, 'package.json'))) { try { const t = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).type; fs.writeFileSync(path.join(tmp, 'package.json'), JSON.stringify(t ? { type: t } : {})); } catch {} }
  let bad = 0; const badList = [];
  for (const f of files) { const to = path.join(tmp, path.relative(ROOT, f)); try { execFileSync(process.execPath, ['--check', to], { stdio: 'pipe' }); } catch (e) { bad++; badList.push(path.relative(ROOT, f) + ' ' + String(e.stderr).split('\n').slice(0, 3).join(' ').slice(0, 160)); } }
  ok('every stripped file still parses', bad === 0, badList.slice(0, 5));

  // Same data out: load each module from both copies and compare everything it exports that is not a function.
  // Modules that need a browser to load are skipped, in both copies alike; the count that could be compared is checked.
  for (const d of ['vendor', 'data']) { try { fs.symlinkSync(path.join(ROOT, d), path.join(tmp, d)); } catch {} }
  const seenObj = () => { const seen = new WeakSet(); return (k, v) => { if (typeof v === 'function') return `fn:${v.name}:${v.length}`; if (typeof v === 'bigint') return String(v); if (v instanceof RegExp) return String(v); if (v instanceof Map) return ['Map', [...v]]; if (v instanceof Set) return ['Set', [...v]]; if (v && typeof v === 'object') { if (seen.has(v)) return '[seen]'; seen.add(v); } return v; }; };
  const digest = m => { const o = {}; for (const k of Object.keys(m).sort()) { try { o[k] = JSON.stringify(m[k], seenObj()); } catch { o[k] = 'unprintable'; } } return o; };
  let compared = 0, exportsCompared = 0; const differ = [];
  for (const f of files) {
    const rel = path.relative(ROOT, f); if (/worker|crash-guard|compat-check/.test(rel)) continue;
    let a, b; try { a = await import(pathToFileURL(f).href); } catch { continue; }
    try { b = await import(pathToFileURL(path.join(tmp, rel)).href); } catch (e) { differ.push(`${rel}: loads from the repository but not once stripped: ${e.message.slice(0, 120)}`); continue; }
    const da = digest(a), db = digest(b); compared++;
    for (const k of Object.keys(da)) { exportsCompared++; if (da[k] !== db[k] && !/^"?fn:/.test(da[k] || '')) { // values holding dates or random ids differ between two loads of the same file too: check that before blaming the stripper
        differ.push(`${rel}: export ${k}`); } }
    if (Object.keys(da).join() !== Object.keys(db).join()) differ.push(`${rel}: different exports`);
  }
  // An export that differs between two copies may simply be made fresh on each load (a date, a random id): keep only
  // those that are stable when the ORIGINAL is loaded twice.
  const real = [];
  for (const d of differ) { const m = /^(.*?): export (.*)$/.exec(d); if (!m) { real.push(d); continue; }
    try { const again = await import(pathToFileURL(path.join(ROOT, m[1])).href + '?again=' + real.length + Math.random()); const first = await import(pathToFileURL(path.join(ROOT, m[1])).href); if (JSON.stringify(again[m[2]], seenObj()) === JSON.stringify(first[m[2]], seenObj())) real.push(d); } catch { real.push(d); } }
  ok(`most modules could be loaded and compared here (${compared} of ${files.length}, ${exportsCompared} exports)`, compared > files.length * 0.6 && exportsCompared > 2000, [compared, exportsCompared]);
  ok('every loadable module exports the same data stripped as not', real.length === 0, real.slice(0, 8));
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }

// ---- the tool itself
const tool = fs.readFileSync(path.join(ROOT, 'tools/build-web.mjs'), 'utf8');
ok('the build refuses a file that no longer parses, a missing kept file and a lost build name', /no longer parses/.test(tool) && /missing from the build/.test(tool) && /lost its build name/.test(tool) && /process\.exit\(1\)/.test(tool));
ok('the build leaves other people\'s code (vendor) alone', /walk\(out \+ 'js'\); walk\(out \+ 'css'\); files\.push\(out \+ 'sw\.js'\)/.test(tool));
ok('the build does not deploy or send anything', !/fetch\(|https?:\/\/|git push|gh-pages|wrangler|netlify/.test(tool.replace(/^\/\/.*$/gm, '')));
ok('dist/ is never committed', /^dist\/$/m.test(fs.readFileSync(path.join(ROOT, '.gitignore'), 'utf8')));
const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8'), swS = strip(sw);
ok('the service worker keeps its build name and its whole list when stripped', /const CACHE = 'shred-qk-v\d+'/.test(swS) && (swS.match(/'js\/[^']+'/g) || []).length === (sw.replace(/^\s*\/\/.*$/gm, '').match(/'js\/[^']+'/g) || []).length);
console.log(fail ? `build-web: ${fail} FAILED, ${pass} passed` : `build-web: all ${pass} pass`);
process.exit(fail ? 1 : 0);
