// Every app file must at least parse. Found 2026-11-30: a comment pasted mid-line switched off the chat mic, and no
// unit test loads that file (it needs a browser). Run: node tests/syntax.test.mjs
import { readdirSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
const files = [];
const walk = d => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (/\.m?js$/.test(f)) files.push(p); } };
walk(new URL('../js', import.meta.url).pathname);
let bad = 0;
for (const f of files) { try { execFileSync(process.execPath, ['--check', f], { stdio: 'pipe' }); } catch (e) { bad++; console.log(`FAIL ${f}\n${String(e.stderr).split('\n').slice(0, 4).join('\n')}`); } }
console.log(bad ? `${bad} FAILED` : `syntax: all ${files.length} files parse`); if (bad) process.exit(1);
