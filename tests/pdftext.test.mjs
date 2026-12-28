// PDF lab reports on the phone (js/pdftext.js): text PDFs (plain and compressed, hex strings, ToUnicode fonts) are
// read into lines that js/bloodread.js understands; a scanned (image-only) PDF says so. Run: node tests/pdftext.test.mjs
import { pdfLines, toLines, parseCMap } from '../js/pdftext.js';
import { readReport } from '../js/bloodread.js';
import { deflateSync } from 'node:zlib';

let fails = 0, n = 0;
const ok = (name, cond, got) => { n++; if (!cond) { fails++; console.log(`FAIL ${name}${got !== undefined ? ` — ${JSON.stringify(got).slice(0, 300)}` : ''}`); } else console.log(`ok   ${name}`); };

/** A minimal PDF: objects as strings, content streams optionally Flate-compressed. */
function pdf(contents, { flate = false, extraObjs = [], fontExtra = '' } = {}) {
  const objs = ['<< /Type /Catalog /Pages 2 0 R >>', `<< /Type /Pages /Kids [${contents.map((_, i) => `${4 + i} 0 R`).join(' ')}] /Count ${contents.length} >>`, `<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica ${fontExtra}>>`];
  const pages = contents.map((_, i) => `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${4 + contents.length + i} 0 R >>`);
  const streams = contents.map(c => { const body = flate ? deflateSync(Buffer.from(c, 'latin1')).toString('latin1') : c; return `<< /Length ${body.length}${flate ? ' /Filter /FlateDecode' : ''} >>\nstream\n${body}\nendstream`; });
  const all = [...objs, ...pages, ...streams, ...extraObjs];
  let out = '%PDF-1.4\n'; all.forEach((o, i) => { out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  out += `trailer\n<< /Root 1 0 R /Size ${all.length + 1} >>\n%%EOF`;
  return Buffer.from(out, 'latin1');
}
const page = rows => `BT /F1 10 Tf ${rows.map(([x, y, t]) => `1 0 0 1 ${x} ${y} Tm (${t}) Tj`).join(' ')} ET`;
const report = page([[50, 800, 'City Lab - Blood report'], [50, 780, 'Collected: 12/05/2026'], [50, 740, 'Ferritin'], [250, 740, '18'], [320, 740, 'ug/L'], [400, 740, '30 - 400'],
  [50, 720, 'Vitamin D (25-OH)'], [250, 720, '42'], [320, 720, 'nmol/L'], [400, 720, '50 - 250'], [50, 700, 'HbA1c'], [250, 700, '6.1'], [320, 700, '%'], [400, 700, '4.0 - 5.6']]);

const plain = await pdfLines(pdf([report]));
ok('text PDF: lines rebuilt top to bottom, columns joined', plain.lines.includes('Ferritin 18 ug/L 30 - 400') && plain.lines[0].startsWith('City Lab'), plain.lines);
ok('text PDF: not flagged as a scan', !plain.image && plain.textPages === 1);
const r = readReport(plain.lines);
ok('the report reader finds ferritin 18, vitamin D 42 and HbA1c 6.1 from the PDF', ['ferritin', 'vitd', 'hba1c'].every(id => r.found.some(f => f.id === id)) && r.found.find(f => f.id === 'ferritin').value == 18, r.found.map(f => [f.id, f.value]));

const flate = await pdfLines(pdf([report, page([[50, 800, 'Page 2'], [50, 760, 'LDL Cholesterol'], [250, 760, '3.9'], [320, 760, 'mmol/L']])], { flate: true }));
ok('compressed (Flate) PDF with two pages: both read in order', flate.pages === 2 && flate.lines.includes('LDL Cholesterol 3.9 mmol/L') && flate.lines.indexOf('LDL Cholesterol 3.9 mmol/L') > flate.lines.indexOf('Ferritin 18 ug/L 30 - 400'), flate.lines);

const tj = await pdfLines(pdf(['BT /F1 10 Tf 1 0 0 1 50 700 Tm [(Haemo) -20 (globin)] TJ 1 0 0 1 250 700 Tm <313332> Tj ET']));
ok('TJ arrays and hex strings', tj.lines[0] === 'Haemoglobin 132', tj.lines);

const cmap = '/CIDInit /ProcSet findresource begin begincmap 1 begincodespacerange <0000> <FFFF> endcodespacerange 2 beginbfchar <0001> <0046> <0002> <0065> endbfchar 1 beginbfrange <0003> <0005> <0072> endbfrange endcmap';
ok('ToUnicode CMap: bfchar and bfrange', parseCMap(cmap).map.get(1) === 'F' && parseCMap(cmap).map.get(5) === 't' && parseCMap(cmap).width === 2);
const uni = await pdfLines(pdf(['BT /F1 10 Tf 1 0 0 1 50 700 Tm <0001000200030003> Tj ET'], { fontExtra: '/ToUnicode 6 0 R ', extraObjs: [`<< /Length ${cmap.length} >>\nstream\n${cmap}\nendstream`] }));
ok('a font with a ToUnicode map is decoded', uni.lines[0] === 'Ferr', uni.lines);

const scan = await pdfLines(pdf(['q 595 0 0 842 0 0 cm /Im1 Do Q']));
ok('scanned (image-only) PDF: image = true, so the screen asks for a photo', scan.image && !scan.lines.length);
ok('not a PDF: error', (await pdfLines(Buffer.from('hello'))).error === 'not-pdf');
ok('password-protected PDF: locked', (await pdfLines(Buffer.from('%PDF-1.4\ntrailer << /Encrypt 5 0 R >>'))).error === 'locked');
ok('toLines: same row within a few points joins, left to right', toLines([{ x: 200, y: 701, size: 10, text: 'B' }, { x: 50, y: 700, size: 10, text: 'A' }])[0] === 'A B');

console.log(fails ? `pdftext: ${fails} of ${n} FAILED` : `pdftext: all ${n} pass`);
process.exit(fails ? 1 : 0);
