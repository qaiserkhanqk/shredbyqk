#!/usr/bin/env node
// Offline shadow evaluation of Mental Health prompt rules (launch brief §07). Reads a JSON file of consented,
// pseudonymous check-ins and labels, writes a versioned report. Nothing is sent anywhere.
//   node tools/mind-shadow-eval.mjs data.json out/        → out/mind-shadow-<date>.json and .md
//   node tools/mind-shadow-eval.mjs --synthetic out/      → runs on the fixed synthetic sample (tests the code only)
import fs from 'node:fs';
import path from 'node:path';
import { evaluate, syntheticSample, VERSION } from '../js/mind-shadow.js';

const [src, outDir = '.'] = process.argv.slice(2);
if (!src) { console.error('usage: node tools/mind-shadow-eval.mjs <data.json | --synthetic> [outDir]'); process.exit(2); }
const data = src === '--synthetic' ? syntheticSample() : JSON.parse(fs.readFileSync(src, 'utf8'));
const r = evaluate(data);
const pct = x => (x ? `${(x.p * 100).toFixed(1)}% (95% CI ${(x.lo * 100).toFixed(1)}–${(x.hi * 100).toFixed(1)}, n=${x.n})` : 'n/a');
const md = [`# Mind shadow evaluation`, ``, `${VERSION} · labels: **${r.labelSource}** · held-out people: ${r.split.heldout} (train ${r.split.train}, tune ${r.split.tune}) · prompt budget ${r.budgetPerWeek}/person-week`, ``,
  `**${r.verdict}**`, r.labelSource === 'synthetic' ? `\nSynthetic labels: these numbers test the code and say nothing about real people.\n` : '', ``,
  `| Rule | Coverage | Abstain | Precision | Recall | Prompts/pw | False/pw | Dismissed | Helpful |`, `|---|---|---|---|---|---|---|---|---|`,
  ...Object.entries(r.rules).map(([k, v]) => { const o = v.overall; return `| ${k} | ${o.coverage ?? 'n/a'} | ${o.abstentions} | ${pct(o.precision)} | ${pct(o.recall)} | ${o.promptsPerPersonWeek} | ${o.falsePromptsPerPersonWeek} | ${o.dismissed} | ${pct(o.helpful)} |`; }),
  ``, `Unknown labels are left out (never counted as "fine"). Subgroup tables are in the JSON file.`].join('\n');
fs.mkdirSync(outDir, { recursive: true });
const stem = path.join(outDir, `mind-shadow-${new Date().toISOString().slice(0, 10)}`);
fs.writeFileSync(stem + '.json', JSON.stringify(r, null, 2)); fs.writeFileSync(stem + '.md', md + '\n');
console.log(md);
