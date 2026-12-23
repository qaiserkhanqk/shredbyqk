// QK, 23 Dec 2026: "let's keep BMI out of this and stick to waist to height ratio."
// Nothing a member or a coach reads may say "BMI" or "body mass index". This reads every string the app can show:
// each '…', "…" and `…` in js/ (all folders), and the text and attributes of index.html and coach.html. Comments,
// variable names and regular expressions that READ a lab report are not shown to anyone, so they are not counted.
// A new string with the word in it fails here. Run: node tests/no-bmi-wording.test.mjs
import fs from 'node:fs';
import path from 'node:path';
import { literals } from './wording-sweep.lib.mjs';

let pass = 0, fail = 0;
const check = (n, ok, d = '') => { ok ? pass++ : fail++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + d : ''}`); };
const ROOT = new URL('..', import.meta.url).pathname;
const WORD = /\bBMI\b|body[\s-]+mass[\s-]+index/i;

// The reader itself: it must catch the word in each kind of string, and must not count comments or names.
const probe = "// BMI in a comment\nconst bmi = 1, lowBmi = 2; /* BMI */\nconst a = 'Your BMI is 31', b = \"Body mass index\", c = `BMI ${bmi} today`;\nconst re = /\\bBMI\\b/i;";
const got = literals(probe).filter(s => WORD.test(s));
check('the reader catches the word in single, double and template strings', got.length === 3, JSON.stringify(got));
check('…and does not count comments, variable names or a regular expression', literals("// BMI\nconst bmi = 1, lowBmi = 2; /* BMI */ const re = /\\bBMI\\b/i; const k = 'lowBmi';").filter(s => WORD.test(s)).length === 0);

const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith('.js') ? [path.join(d, e.name)] : []));
const files = walk(path.join(ROOT, 'js'));
const hits = [];
for (const f of files) for (const s of literals(fs.readFileSync(f, 'utf8'))) if (WORD.test(s)) hits.push(`${path.relative(ROOT, f)}: ${s.replace(/\s+/g, ' ').slice(0, 140)}`);
check(`no string in js/ says BMI (${files.length} files read)`, files.length > 300 && hits.length === 0, hits.slice(0, 8).join(' | '));

for (const page of ['index.html', 'coach.html']) {
  const html = fs.readFileSync(path.join(ROOT, page), 'utf8').replace(/<!--[\s\S]*?-->/g, ' ');
  // Inline scripts are code: read their strings the same way as js/. Everything else (text and attributes) is read whole.
  const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map(m => m[1]);
  const rest = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ').replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ');
  const bad = [...(rest.match(new RegExp(`.{0,60}(${WORD.source}).{0,60}`, 'gi')) || []), ...scripts.flatMap(literals).filter(s => WORD.test(s))];
  check(`${page}: no text or attribute says BMI`, bad.length === 0, bad.slice(0, 5).join(' | '));
}

// The helper nobody used is gone, and the fallback is named as one.
const NT = fs.readFileSync(path.join(ROOT, 'js/nutrition-targets.js'), 'utf8'), HV = fs.readFileSync(path.join(ROOT, 'js/heavier.js'), 'utf8');
check('bmiActionPoints is removed', !/bmiActionPoints|BMI_ACTION/.test(NT));
check('no module exports a helper called bmiOf any more (the fallback is massForHeight)', files.every(f => !/export\s+(const|function)\s+bmiOf\b/.test(fs.readFileSync(f, 'utf8'))) && /massForHeight/.test(HV));

console.log(`\nno-bmi-wording: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
