// Isolation: the life-stage, training-guard, cycle and nutrition-condition modules must not reach any gene module,
// directly or through anything they import. And js/genes-contract.js is a sandbox: nothing in the app loads it.
// A static test: it reads the source files and follows the import statements. It runs no app code.
// Run: node tests/genes-isolation.test.mjs
// If this finds a real violation, do not weaken the assertion. Report it.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const JS = path.join(ROOT, 'js');
let fails = 0, n = 0;
const check = (name, ok, detail = '') => { n++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
const note = t => console.log(`note ${t}`);
const rel = p => path.relative(ROOT, p).split(path.sep).join('/');
const exists = r => fs.existsSync(path.join(ROOT, r));
const walkDir = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? walkDir(path.join(d, e.name)) : /\.(m?js|cjs)$/.test(e.name) ? [path.join(d, e.name)] : []));
const ALL = walkDir(JS).map(rel).sort();

/* ---------- Reading imports ---------- */
// Whole-line and block comments are dropped, so a file that only talks about another file is not counted as importing it.
// Code after a string that holds "//" (a web address) is kept: only lines that START with // are dropped.
const stripComments = s => s.replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ' ')).replace(/^[ \t]*\/\/.*$/gm, '');
const STR = String.raw`(?:'[^'\n]*'|"[^"\n]*"|\`[^\`$\n]*\`)`;
const CONCAT = new RegExp(String.raw`^\s*${STR}(?:\s*\+\s*${STR})*\s*$`);
const joinLiterals = expr => (CONCAT.test(expr) ? expr.match(new RegExp(STR, 'g')).map(x => x.slice(1, -1)).join('') : null);
/** @returns {{ specs: string[], unresolved: string[] }} every module specifier a file can load */
function importsOf(file) {
  const src = stripComments(fs.readFileSync(path.join(ROOT, file), 'utf8')), specs = [], unresolved = [];
  for (const m of src.matchAll(/(?:^|[;\n}])\s*import\s*(?:[\w$*\s{},]+?\s*from\s*)?(['"])([^'"\n]+)\1/g)) specs.push(m[2]);
  for (const m of src.matchAll(/\bexport\s*(?:\*(?:\s*as\s+[\w$]+)?|\{[^}]*\})\s*from\s*(['"])([^'"\n]+)\1/g)) specs.push(m[2]);
  for (const m of src.matchAll(/\bimport\s*\(\s*([^()]*?)\s*\)/g)) {
    const arg = m[1]; let spec = joinLiterals(arg);
    if (spec === null && /^[\w$]+$/.test(arg)) { // import(name): look for  const name = 'a' + 'b';  in the same file
      const d = src.match(new RegExp(String.raw`\b(?:const|let|var)\s+${arg.replace(/\$/g, '\\$')}\s*=\s*([^;\n]+?)\s*;`));
      if (d) spec = joinLiterals(d[1]);
    }
    if (spec === null) unresolved.push(arg.slice(0, 60)); else specs.push(spec);
  }
  for (const m of src.matchAll(/\bnew\s+(?:Shared)?Worker\s*\(\s*(?:new\s+URL\s*\(\s*)?(['"])([^'"\n]+)\1/g)) specs.push(m[2]);
  for (const m of src.matchAll(/\bimportScripts\s*\(\s*(['"])([^'"\n]+)\1/g)) specs.push(m[2]);
  return { specs, unresolved };
}
const resolve = (from, spec) => {
  if (!/^\.\.?\//.test(spec)) return null; // a package or a web address: not an app module
  const p = rel(path.resolve(path.join(ROOT, path.dirname(from)), spec.replace(/[?#].*$/, '')));
  return [p, `${p}.js`, `${p}/index.js`].find(exists) || p;
};
const cache = new Map();
const edges = file => { if (!cache.has(file)) { const { specs, unresolved } = importsOf(file); cache.set(file, { to: [...new Set(specs.map(s => resolve(file, s)).filter(Boolean))], unresolved }); } return cache.get(file); };
/** Everything a module can reach. @returns {Map<string, string|null>} module → the module that led to it */
function closure(root) {
  const via = new Map([[root, null]]), queue = [root];
  while (queue.length) { const f = queue.shift(); if (!exists(f)) continue; for (const t of edges(f).to) if (!via.has(t)) { via.set(t, f); queue.push(t); } }
  return via;
}
const chain = (via, target) => { const out = []; for (let f = target; f; f = via.get(f)) out.unshift(f); return out.join(' -> '); };

/* ---------- Which modules are gene modules ---------- */
const byName = ALL.filter(f => /gene/i.test(path.basename(f)));
// Found by reading the code on 23 Dec 2026. These do not have "gene" in the name but handle genetic data rules.
const BY_CONTENT = ['js/specialist.js']; // raw genetic file gate, "Genomic report" kind (js/genes.js imports it)
const GENE = [...new Set([...byName, ...BY_CONTENT.filter(exists)])].sort();
console.log(`Gene modules by file name (/gene/i): ${byName.join(', ') || 'none'}`);
console.log(`Gene modules by content: ${BY_CONTENT.join(', ')}`);
check('the gene modules found are the ones expected (a new one must be added to this test on purpose)', JSON.stringify(byName) === JSON.stringify(['js/genes-contract.js', 'js/genes-ui.js', 'js/genes.js']), byName.join(', '));
// Reported, not counted as a gene module: a dormant "DNA tendency" reader lives inside a general signals file.
const DNA_READER = 'js/brain-signals.js';

/* ---------- The walker works (controls) ---------- */
check('control: static import is followed (genes-ui -> genes -> specialist)', closure('js/genes-ui.js').has('js/genes.js') && closure('js/genes-ui.js').has('js/specialist.js'));
check('control: literal import() is followed (app -> genes-ui)', edges('js/app.js').to.includes('js/genes-ui.js'));
check('control: an import() whose name is put together from pieces is followed (food -> cycle-care)', edges('js/food.js').to.includes('js/cycle-care.js') && edges('js/food.js').to.includes('js/brain-today-ui.js'));
check('control: a comment that names a file is not an import', (() => { const c = fs.readFileSync(path.join(ROOT, 'js/genes.js'), 'utf8'); return /js\/specialist\.js/.test(c) && JSON.stringify(edges('js/genes.js').to) === JSON.stringify(['js/specialist.js']); })());
check(`control: the import graph was read (${ALL.length} files)`, ALL.length > 400 && ALL.filter(f => edges(f).to.length).length > 200);

/* ---------- The protected modules ---------- */
const REQUIRED = ['js/lifestage.js', 'js/train-guard.js', 'js/cycle-care.js', 'js/nutrition-conditions.js', ...ALL.filter(f => f.startsWith('js/cycle/'))];
const OPTIONAL = ['js/stage-resolver.js', 'js/lifestage-card.js', 'js/stage-plan.js', 'js/maternal-urgent.js'];
check(`js/cycle/ was found (${REQUIRED.length - 4} files)`, REQUIRED.length - 4 >= 40);
const protectedList = [...REQUIRED];
for (const f of OPTIONAL) { if (exists(f)) protectedList.push(f); else note(`skipped, not present yet: ${f}`); }

let dnaReach = [];
for (const root of protectedList) {
  if (!exists(root)) { check(`${root} exists`, false, 'file is missing'); continue; }
  const via = closure(root), hit = GENE.filter(g => g !== root && via.has(g));
  const loose = [...via.keys()].filter(exists).flatMap(f => edges(f).unresolved.map(u => `${f}: import(${u})`));
  check(`${root} reaches no gene module (${via.size} modules followed)`, hit.length === 0, hit.map(h => chain(via, h)).join(' ; '));
  if (loose.length) check(`${root}: every import() it can reach was resolved`, false, loose.join(' ; '));
  if (via.has(DNA_READER)) dnaReach.push(chain(via, DNA_READER));
}
check(`all ${protectedList.length} protected modules were checked`, protectedList.length >= REQUIRED.length);
// The dormant DNA reader (js/brain-signals.js readDna, flag off, no provider registered). Maternity code must not reach it either.
check(`no protected module reaches the dormant DNA reader in ${DNA_READER}`, dnaReach.length === 0, dnaReach.join(' ; '));
// And by text: none of the protected files mentions a gene module or a DNA input in code.
const mentions = protectedList.filter(exists).filter(f => /genes(-ui|-contract)?\.js|specialist\.js|readDna|getDnaSignals|dnaWeight|\bdna\s*[:=.]/.test(stripComments(fs.readFileSync(path.join(ROOT, f), 'utf8'))));
check('no protected file names a gene module or a DNA input in its code', mentions.length === 0, mentions.join(', '));

/* ---------- js/genes-contract.js is sandbox only ---------- */
const CONTRACT = 'js/genes-contract.js';
const importers = ALL.filter(f => f !== CONTRACT && edges(f).to.includes(CONTRACT));
check('no app module imports js/genes-contract.js', importers.length === 0, importers.join(', '));
const shell = [...ALL.filter(f => f !== CONTRACT), ...fs.readdirSync(ROOT).filter(f => /\.(html|js|mjs|json|webmanifest)$/.test(f) && fs.statSync(path.join(ROOT, f)).isFile())];
// package.json is read without its test commands: listing tests/genes-contract.test.mjs there runs the test, it ships nothing (23 Dec 2026).
const named = shell.filter(f => /genes-contract|genes-['"`]\s*\+\s*['"`]contract/.test(fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/node tests\/genes-contract\.test\.mjs/g, '')));
check(`no app file names genes-contract at all, comments included (${shell.length} files: js/, and the html, js and json files beside index.html)`, named.length === 0, named.join(', '));
check('sw.js exists and does not list js/genes-contract.js', exists('sw.js') && !fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8').includes('genes-contract'));
check('index.html does not load it', exists('index.html') && !fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').includes('genes-contract'));
const csrc = fs.readFileSync(path.join(ROOT, CONTRACT), 'utf8');
check('js/genes-contract.js makes no network call (no fetch, XMLHttpRequest or import( anywhere in the file)', !/\bfetch\b/.test(csrc) && !/XMLHttpRequest/.test(csrc) && !/\bimport\s*\(/.test(csrc) && !/WebSocket|sendBeacon|EventSource|importScripts/.test(csrc));
check('js/genes-contract.js imports nothing at all', edges(CONTRACT).to.length === 0 && edges(CONTRACT).unresolved.length === 0 && !/^\s*import\s/m.test(csrc) && !/\bexport\s*(\*|\{[^}]*\})\s*from/.test(csrc));
check('js/genes-contract.js touches no storage, page or clock', !/\b(localStorage|sessionStorage|indexedDB|document|window|navigator|caches|Date|Math\.random)\b/.test(stripComments(csrc)));
const gc = closure(CONTRACT);
check('js/genes-contract.js does not reach the live gene feature', gc.size === 1);
// The live gene feature must not depend on the sandbox either.
check('the live Genes screen does not reach the sandbox', !closure('js/genes-ui.js').has(CONTRACT) && !closure('js/app.js').has(CONTRACT));

console.log(`\n${n - fails}/${n} checks passed${fails ? `, ${fails} FAILED` : ''}`);
if (fails) process.exit(1);
