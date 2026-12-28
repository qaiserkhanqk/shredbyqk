// Builds ONE printable sign-off pack from the clinical review sheets in docs/clinical-review/ (23 Dec 2026).
// Run: NODE_PATH=<node_modules with playwright> node tools/clinical-pack.mjs
// Writes docs/clinical-review/QK-Clinical-Sign-Off-Pack.html and .pdf. It changes no rule and fills no register:
// a signature on paper becomes live only when the reviewer's name, registration and date are typed into the rule's
// REVIEWED register in code.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..'), DIR = path.join(ROOT, 'docs/clinical-review');
const SHEETS = [
  ['journey.md', 'Health question, safety check and learning limits', 'Doctor; physiotherapist for the area map'],
  ['nutrition.md', 'Nutrition and supplements', 'Registered dietitian'],
  ['body-measure.md', 'Body measure: waist to height', 'Doctor or registered dietitian'],
  ['training-rehab.md', 'Training, correctives and rehab', 'Physiotherapist; doctor for the condition rules'],
  ['bloods.md', 'Blood results', 'Doctor; clinical biochemist for the reference figures'],
  ['skin-hair.md', 'Skin, scalp and hair', 'Dermatologist'],
  ['cycle.md', 'Menstrual cycle care', 'Gynaecologist; pharmacist for the pain-relief line'],
  ['mind.md', 'Mind and low-mood support', 'Clinical psychologist or therapist'],
  ['genes.md', 'Genes guide wording', 'Clinical geneticist; lawyer for UAE and Pakistan law'],
  ['urdu-wording.md', 'Urdu wording', 'Urdu-speaking clinician'],
];
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const inline = s => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/(^|[\s(])_([^_]+)_(?=[\s).,;:]|$)/g, '$1<i>$2</i>').replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '$1 ($2)');
const cells = l => l.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map(c => c.trim().replace(/\\\|/g, '|'));

/** A small Markdown reader: headings, tables, lists, paragraphs, code fences. Enough for the review sheets. */
function md(text, shift = 1) {
  const L = text.split('\n'), out = []; let i = 0;
  while (i < L.length) {
    const l = L[i];
    if (/^```/.test(l)) { const b = []; i++; while (i < L.length && !/^```/.test(L[i])) b.push(L[i++]); i++; out.push(`<pre>${esc(b.join('\n'))}</pre>`); continue; }
    if (/^#{1,6} /.test(l)) { const n = Math.min(6, l.match(/^#+/)[0].length + shift); out.push(`<h${n}>${inline(l.replace(/^#+ /, ''))}</h${n}>`); i++; continue; }
    if (/^\|/.test(l) && /^\|?[\s:|-]+\|?$/.test(L[i + 1] || '')) {
      const head = cells(l); i += 2; const rows = [];
      while (i < L.length && /^\|/.test(L[i])) rows.push(cells(L[i++]));
      out.push(`<table><thead><tr>${head.map(h => `<th>${inline(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`); continue;
    }
    if (/^\s*([-*]|\d+\.) /.test(l)) { const ord = /^\s*\d+\./.test(l), b = [];
      while (i < L.length && (/^\s*([-*]|\d+\.) /.test(L[i]) || (/^\s{2,}\S/.test(L[i]) && b.length))) { if (/^\s*([-*]|\d+\.) /.test(L[i])) b.push(L[i].replace(/^\s*([-*]|\d+\.) /, '')); else b[b.length - 1] += ' ' + L[i].trim(); i++; }
      out.push(`<${ord ? 'ol' : 'ul'}>${b.map(x => `<li>${inline(x)}</li>`).join('')}</${ord ? 'ol' : 'ul'}>`); continue; }
    if (/^\s*$/.test(l) || /^<!--/.test(l) || /^---+$/.test(l)) { i++; continue; }
    const p = []; while (i < L.length && !/^\s*$/.test(L[i]) && !/^(#{1,6} |\||```|\s*([-*]|\d+\.) )/.test(L[i])) p.push(L[i++]);
    out.push(`<p>${inline(p.join(' '))}</p>`);
  }
  return out.join('\n');
}
const sign = who => `<div class="sign"><h3>Reviewer's sign-off for this section</h3>
<p class="small">Suggested reviewer: ${esc(who)}. Tick one box per rule in the margin, or list the rule ids below.</p>
<table class="signt"><tbody>
<tr><td>Rule ids approved as written</td><td class="fill tall"></td></tr>
<tr><td>Rule ids approved with changes (write the change)</td><td class="fill tall"></td></tr>
<tr><td>Rule ids not approved</td><td class="fill tall"></td></tr>
<tr><td>Full name</td><td class="fill"></td></tr><tr><td>Profession and specialty</td><td class="fill"></td></tr>
<tr><td>Licensing body and registration number</td><td class="fill"></td></tr>
<tr><td>Date</td><td class="fill"></td></tr><tr><td>Signature</td><td class="fill tall"></td></tr>
</tbody></table></div>`;

const today = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
const parts = SHEETS.filter(([f]) => fs.existsSync(path.join(DIR, f))).map(([f, title, who], n) =>
  `<section><h1>${n + 1}. ${esc(title)}</h1><p class="small">Source sheet: docs/clinical-review/${f}</p>${md(fs.readFileSync(path.join(DIR, f), 'utf8'))}${sign(who)}</section>`);
const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>QK clinical sign-off pack</title><style>
@page { size: A4 landscape; margin: 12mm; }
body { font: 9.5pt/1.4 -apple-system, "Helvetica Neue", Arial, sans-serif; color: #111; }
h1 { font-size: 17pt; margin: 0 0 4pt; } h2 { font-size: 13pt; margin: 12pt 0 4pt; } h3 { font-size: 11pt; margin: 10pt 0 3pt; } h4, h5, h6 { font-size: 10pt; margin: 8pt 0 2pt; }
section { page-break-before: always; } .cover { page-break-before: auto; }
table { border-collapse: collapse; width: 100%; margin: 4pt 0 8pt; table-layout: auto; } th, td { border: 0.5pt solid #888; padding: 3pt 4pt; vertical-align: top; text-align: left; word-break: normal; overflow-wrap: break-word; }
th { background: #eee; white-space: nowrap; } td:first-child { min-width: 62pt; } tr { page-break-inside: avoid; } code { font: 8.5pt Menlo, monospace; word-break: break-all; } pre { font: 8pt Menlo, monospace; white-space: pre-wrap; }
.small { font-size: 8.5pt; color: #444; } .sign { page-break-inside: avoid; margin-top: 14pt; border-top: 1.5pt solid #111; padding-top: 6pt; }
.signt td:first-child { width: 34%; background: #f4f4f4; } .fill { height: 20pt; } .tall { height: 38pt; }
ul, ol { margin: 3pt 0 6pt 16pt; padding: 0; }
</style></head><body>
<section class="cover"><h1>QK Health and Human Performance: clinical sign-off pack</h1>
<p>Prepared ${esc(today)} from the app's code (branch claude/five-star). For review by licensed clinicians.</p>
<h2>What this is</h2>
<p>Every health rule in the app that needs a clinician's judgement, in nine sections. Each row gives the rule's id, what the member sees or what the app does, and the source. Rules marked "judgement" or [J] are the app's own choice and need your view most.</p>
<h2>How the rules behave today</h2>
<ul><li><b>Cautious rules already act.</b> They only make the app more careful (hold an increase, remove a suggestion, add "ask your doctor"). Please check they are right and not too loose.</li>
<li><b>Prescriptive rules do not act.</b> Anything that tells a member with a condition what to eat, take or do in amounts stays as general information until a named clinician approves that rule.</li></ul>
<h2>What your signature does</h2>
<p>Nothing changes when this paper is signed. After it is returned, the reviewer's name, profession, registration number and date are entered against each approved rule id in the app's review register, and only those rules switch on. A rule you change is rewritten and shown to you again before it is switched on. A rule you do not approve stays off.</p>
<h2>Limits you should know</h2>
<ul><li>Where a source was read only as an abstract or a summary, the sheet says so. Please check the figure against the full guideline.</li>
<li>No rule names a disease from a photo or a questionnaire, and no rule sets a medicine dose.</li>
<li>Nothing here has been tested on patients. All app testing used made-up data.</li></ul>
<h2>Sections</h2><ol>${SHEETS.map(([, t, w]) => `<li>${esc(t)}: ${esc(w)}</li>`).join('')}</ol></section>
${parts.join('\n')}</body></html>`;
const H = path.join(DIR, 'QK-Clinical-Sign-Off-Pack.html'), P = path.join(DIR, 'QK-Clinical-Sign-Off-Pack.pdf');
fs.writeFileSync(H, html);
const { chromium } = createRequire(import.meta.url)('playwright');
const b = await chromium.launch(), pg = await b.newPage();
await pg.goto('file://' + H); await pg.pdf({ path: P, format: 'A4', landscape: true, printBackground: true, displayHeaderFooter: true, headerTemplate: '<span></span>',
  footerTemplate: '<div style="font-size:7pt;width:100%;text-align:center;color:#666">QK clinical sign-off pack · page <span class="pageNumber"></span> of <span class="totalPages"></span></div>', margin: { top: '12mm', bottom: '14mm', left: '12mm', right: '12mm' } });
await b.close();
console.log('wrote', path.relative(ROOT, P), Math.round(fs.statSync(P).size / 1024) + ' KB');
