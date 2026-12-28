// Runs one or more package.json test scripts command by command, without stopping at the first failure, and prints a
// summary. `npm test` = unit tests first (test:unit), then the browser suites (test:e2e). A failing or missing browser
// never hides unit-test results: each command runs and reports on its own.
//   node tools/run-tests.mjs test:unit test:e2e [--bail]
// Exit code 1 when any command failed. When Chromium isn't installed for Playwright, the browser suites are listed as
// NOT RUN (and the exit code is 1, so a skipped browser run is never reported as passed).
import { spawnSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const pkg = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const args = process.argv.slice(2), bail = args.includes('--bail'), names = args.filter(a => !a.startsWith('--'));
const env = { ...process.env, NODE_PATH: process.env.NODE_PATH || path.join(ROOT, 'node_modules') };

function browserReady() {
  try {
    const pw = createRequire(path.join(ROOT, 'package.json'))('playwright');
    const exe = pw[(process.env.E2E_BROWSER || 'chromium').toLowerCase()]?.executablePath?.();
    return !!exe && existsSync(exe);
  } catch { return false; }
}

// 26 Dec 2026 (audit N3): the database tests need PGlite (tests/lib/need-pg.mjs). Without it they end quietly, so they are
// counted here as not run, never as passed. Set REQUIRE_PGLITE=1 (CI, full runs) to make them fail instead.
const pgReady = () => { try { createRequire(path.join(process.env.PGLITE_DIR || ROOT, 'package.json')).resolve('@electric-sql/pglite'); return true; } catch { return false; } };
const isPg = c => /\.pglite\.mjs\b/.test(c), pg = pgReady();

const results = [];
outer: for (const name of names) {
  const chain = pkg.scripts[name];
  if (!chain) { console.error(`No script "${name}" in package.json`); results.push({ name, cmd: name, code: 1 }); continue; }
  const cmds = chain.split(/\s*&&\s*/).filter(Boolean);
  const browser = cmds.some(c => /\.cjs\b/.test(c)) && !browserReady();
  console.log(`\n=== ${name}: ${cmds.length} commands${browser ? ' (browser not installed: NOT RUN)' : ''} ===`);
  for (const cmd of cmds) {
    if (browser && /\.cjs\b/.test(cmd)) { results.push({ name, cmd, code: null }); continue; }
    const t0 = Date.now(), r = spawnSync(cmd, { cwd: ROOT, env, shell: true, stdio: 'inherit' });
    results.push({ name, cmd, code: r.status ?? 1, noPg: isPg(cmd) && !pg && r.status === 0, secs: (Date.now() - t0) / 1000 });
    if (r.status !== 0) { console.log(`--- FAILED: ${cmd}`); if (bail) break outer; }
  }
}

console.log('\n=== Summary ===');
for (const name of names) {
  const rs = results.filter(r => r.name === name), ok = rs.filter(r => r.code === 0 && !r.noPg).length, noPg = rs.filter(r => r.noPg), bad = rs.filter(r => r.code > 0), notRun = rs.filter(r => r.code == null);
  console.log(`${name}: ${ok} passed, ${bad.length} failed${notRun.length ? `, ${notRun.length} not run (browser missing)` : ''}${noPg.length ? `, ${noPg.length} database tests NOT RUN (PGlite missing)` : ''}`);
  for (const r of bad) console.log(`  FAILED  ${r.cmd}`);
}
process.exit(results.some(r => r.code !== 0) ? 1 : 0);
