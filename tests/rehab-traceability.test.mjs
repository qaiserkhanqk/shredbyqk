// Design-history traceability (comparison doc 2026-12-06, Part 1 gap #8). Reads docs/rehab-design-history.md and
// fails when a requirement loses its link to code, to a test that runs, or to the hazard it controls, or when the risk
// table names a control that isn't a requirement. Run: node tests/rehab-traceability.test.mjs
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + d : ''}`); };

const doc = readFileSync(join(ROOT, 'docs/rehab-design-history.md'), 'utf8');
const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).scripts;
const chains = [pkg.test, pkg['test:unit'], pkg['test:e2e'], pkg['test:db']].join(' ');
const walk = d => readdirSync(d).flatMap(f => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
const code = [...walk(join(ROOT, 'js')).filter(f => f.endsWith('.js')), join(ROOT, 'supabase/schema.sql'), join(ROOT, 'index.html')].map(f => readFileSync(f, 'utf8')).join('\n');
const cells = line => line.split('|').slice(1, -1).map(c => c.trim());
const ticks = s => [...s.matchAll(/`([^`]+)`/g)].map(m => m[1]);

const reqs = doc.split('\n').filter(l => /^\| (?!HZ-)[A-Z]{2}-\d+ \|/.test(l)).map(cells).map(([id, requirement, source, codeCell, test, hazard]) => ({ id, requirement, source, codeCell, test, hazard }));
const hazards = doc.split('\n').filter(l => /^\| HZ-\d+ \|/.test(l)).map(cells).map(([id, , harm, severity, controls]) => ({ id, harm, severity, controls }));
const ids = new Set(reqs.map(r => r.id));

check('the file has requirements and a risk table', reqs.length >= 30 && hazards.length >= 10, `${reqs.length} requirements, ${hazards.length} hazards`);
check('every requirement ID is unique', ids.size === reqs.length, reqs.map(r => r.id).filter((x, i, a) => a.indexOf(x) !== i).join());

const bad = { noTest: [], missingFile: [], notRun: [], idAbsent: [], code: [], hazard: [], requirement: [] };
for (const r of reqs) {
  const files = ticks(r.test);
  if (!files.length) bad.noTest.push(r.id);
  for (const f of files) {
    if (!existsSync(join(ROOT, f))) { bad.missingFile.push(`${r.id}: ${f}`); continue; }
    if (!chains.includes(f.replace(/^tests\//, '')) && !(f === 'tests/rls.sql' && /rls\.sh/.test(chains))) bad.notRun.push(`${r.id}: ${f}`);
  }
  if (files.length && !files.some(f => existsSync(join(ROOT, f)) && new RegExp(`\\b${r.id}\\b`).test(readFileSync(join(ROOT, f), 'utf8')))) bad.idAbsent.push(r.id);
  for (const t of ticks(r.codeCell)) {
    if (/^(js|supabase|tests)\//.test(t)) { if (!existsSync(join(ROOT, t.split(' ')[0]))) bad.code.push(`${r.id}: ${t}`); continue; }
    const name = (t.replace(/^#/, '').match(/[A-Za-z_$][\w$]*/) || [])[0];
    if (name && !new RegExp(`\\b${name.replace(/\$/g, '\\$')}\\b`).test(code)) bad.code.push(`${r.id}: ${t}`);
  }
  if (!r.hazard || r.hazard === '—') bad.hazard.push(r.id);
  if (!r.requirement || r.requirement.length < 20) bad.requirement.push(r.id);
}
check('every requirement names at least one test', !bad.noTest.length, bad.noTest.join());
check('every test file named exists', !bad.missingFile.length, bad.missingFile.join('; '));
check('every test file named runs in npm test, test:e2e or test:db', !bad.notRun.length, bad.notRun.join('; '));
check('every requirement ID appears in one of its test files', !bad.idAbsent.length, bad.idAbsent.join());
check('every code name in the Code column exists', !bad.code.length, bad.code.join('; '));
check('every requirement names the hazard it controls', !bad.hazard.length, bad.hazard.join());
check('every requirement says what is required', !bad.requirement.length, bad.requirement.join());

const unknown = hazards.flatMap(h => h.controls.split(/,\s*/).filter(c => !ids.has(c)).map(c => `${h.id}: ${c}`));
check('every hazard names at least one control', hazards.every(h => h.controls.trim()), hazards.filter(h => !h.controls.trim()).map(h => h.id).join());
check('every control in the risk table is a requirement in this file', !unknown.length, unknown.join('; '));
check('every hazard has a harm and a severity', hazards.every(h => h.harm && /Catastrophic|Critical|Serious|Moderate|Minor|Negligible/.test(h.severity)));
const controlled = new Set(hazards.flatMap(h => h.controls.split(/,\s*/)));
const orphan = reqs.filter(r => !controlled.has(r.id)).map(r => r.id);
console.log(`info ${orphan.length} requirement(s) not yet tied to a risk-table hazard${orphan.length ? ': ' + orphan.join(', ') : ''}`);

console.log(fails ? `${fails} FAILED` : 'rehab-traceability: all pass'); if (fails) process.exit(1);
