// Audit N3 (26 Dec 2026): a database test whose tool is missing must not look like a pass. With REQUIRE_PGLITE=1 it
// fails; without it, it says NOT RUN. Every *.pglite.mjs file is started with the tool hidden, so a new one is covered.
// Run: node tests/lf-coach-dbtool.test.mjs
import { spawnSync } from 'node:child_process';
import { readdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), empty = mkdtempSync(path.join(tmpdir(), 'nopg-'));
let fails = 0, n = 0; const ok = (name, pass, got = '') => { n++; if (!pass) fails++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${pass ? '' : '  — ' + got}`); };
const run = (f, must) => { const env = { ...process.env, PGLITE_DIR: empty }; delete env.NODE_PATH; delete env.REQUIRE_PGLITE; if (must) env.REQUIRE_PGLITE = '1'; const r = spawnSync(process.execPath, [path.join(here, f)], { env, encoding: 'utf8' }); return { code: r.status, out: `${r.stdout}${r.stderr}` }; };
const files = readdirSync(here).filter(f => f.endsWith('.pglite.mjs')).sort();
ok('there are database tests to check', files.length >= 10, files.length);
for (const f of files) {
  const a = run(f, false), b = run(f, true);
  ok(`${f}: tool missing, says NOT RUN`, a.code === 0 && /NOT RUN/.test(a.out) && !/SKIPPED|\bpass/i.test(a.out), `${a.code} ${a.out.slice(0, 200)}`);
  ok(`${f}: tool missing and required, fails`, b.code === 1 && /REQUIRE_PGLITE/.test(b.out), `${b.code} ${b.out.slice(0, 200)}`);
}
rmSync(empty, { recursive: true, force: true });
console.log(`\nlf-coach-dbtool: ${n - fails} PASS, ${fails} FAIL`); process.exitCode = fails ? 1 : 0;
