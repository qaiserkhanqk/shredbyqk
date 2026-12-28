// Audit QA01 (26 Dec 2026): the study suite tests THIS checkout, and a check that could not run is never a pass.
// Run: node tests/lf-coach-study.test.mjs
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), file = path.join(here, 'study100k-evaluator.test.mjs');
let fails = 0, n = 0; const ok = (name, pass, got = '') => { n++; if (!pass) fails++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${pass ? '' : '  — ' + got}`); };
const run = env => { const e = { ...process.env, ...env }; if (!env.REQUIRE_STUDY_BUILDS) delete e.REQUIRE_STUDY_BUILDS; const r = spawnSync(process.execPath, [file], { env: e, encoding: 'utf8' }); const m = /(\d+) passed, (\d+) failed, (\d+) NOT RUN/.exec(r.stdout) || []; return { code: r.status, out: r.stdout + r.stderr, pass: +m[1], fail: +m[2], not: +m[3] }; };
const src = readFileSync(file, 'utf8');
ok('no build is found by a neighbouring folder\'s name', !/path\.join\(WT|fix-everything|'\.\.', '\.\.'/.test(src));
const a = run({ STUDY_NO_HISTORY: '1' });
ok('without the frozen builds: said out loud, none counted as passed', a.not > 0 && (a.out.match(/^NOT RUN /gm) || []).length === a.not && a.pass + a.fail + a.not === 14, a.out.slice(-400));
ok('and the checks on this checkout still run', /^ok §9A\.1 two sessions/m.test(a.out) && /^ok §9A\.2 weekly training points/m.test(a.out) && a.fail === 0 && a.code === 0, a.out.slice(-400));
const b = run({ STUDY_NO_HISTORY: '1', REQUIRE_STUDY_BUILDS: '1' });
ok('when they are required, a missing build fails the run', b.code === 1 && /REQUIRE_STUDY_BUILDS/.test(b.out), b.code);
console.log(`\nlf-coach-study: ${n - fails} PASS, ${fails} FAIL`); process.exitCode = fails ? 1 : 0;
