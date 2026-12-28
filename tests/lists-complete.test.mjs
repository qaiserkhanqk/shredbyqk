// 26 Dec 2026: about 70 test files were in no run list, so "the full run" never ran them. Every test file must be in
// package.json, or be named here with the reason. Run: node tests/lists-complete.test.mjs
import fs from 'node:fs';
const LEFT_OUT = {
  'browser.cjs': 'shared helper, not a test', 'ease-audit-rules.cjs': 'the pass conditions that ease-audit.cjs loads and runs; prints nothing alone (28 Dec 2026)', 'onephone-fixtures-make.cjs': 'makes sample files', 'scenario-snapshots.cjs': 'takes pictures',
  'female-repro.cjs': 'reproduces old faults on old builds',
  'ir-qa-pending.test.mjs': 'lists open clinical decisions; fails until they are made', 'master12-h-distribution.test.mjs': 'lists open launch gaps', 'master12-f-food.test.mjs': 'fails until the INDB recipes are settled',
};
const pkg = fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8'), all = fs.readdirSync(new URL('.', import.meta.url)).filter(f => /(\.cjs|\.test\.mjs|\.pglite\.mjs)$/.test(f));
const missing = all.filter(f => !pkg.includes(`tests/${f}`) && !(f in LEFT_OUT)), stale = Object.keys(LEFT_OUT).filter(f => !all.includes(f));
if (missing.length || stale.length) { console.log('FAIL in no run list:', missing.join(', ') || '-', '| named here but gone:', stale.join(', ') || '-'); process.exit(1); }
console.log(`lists-complete: all ${all.length} test files are in a run list or left out with a reason (${Object.keys(LEFT_OUT).length})`);
