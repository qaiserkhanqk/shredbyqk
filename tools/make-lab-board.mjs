// Writes print/lab-board.pdf: the 3D Lab calibration board, 8 × 6 squares of exactly 3 cm on A4 landscape.
// Hand-written PDF (no library): black squares as filled rectangles, in points (1 cm = 28.3465 pt).
// Run: node tools/make-lab-board.mjs
import { writeFileSync, mkdirSync } from 'node:fs';
const PT = 72 / 2.54, W = 841.89, H = 595.28, sq = +(3 * PT).toFixed(2), cols = 8, rows = 6;
const bw = cols * sq, bh = rows * sq, x0 = +((W - bw) / 2).toFixed(2), y0 = +((H - bh) / 2).toFixed(2); // 15 mm top and bottom
const ops = ['0 g'];
for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if ((r + c) % 2 === 0) ops.push(`${(x0 + c * sq).toFixed(2)} ${(y0 + (rows - 1 - r) * sq).toFixed(2)} ${sq} ${sq} re f`);
const txt = (x, y, size, s) => `BT /F1 ${size} Tf ${x} ${y} Td (${s.replace(/[()\\]/g, m => '\\' + m)}) Tj ET`;
// Small print in the 15 mm margins, clear of the board (the detector needs the white border round it).
ops.push(txt(x0, H - 16, 8, 'Shred 3D Lab calibration board (optional). Print at 100% (actual size, not "fit to page"); check one square measures 3 cm.'));
ops.push(txt(x0, H - 27, 8, 'Tape it flat to card, stand it upright facing between the two phones (about 2 m from each), in view of both for the first 2 seconds.'));
ops.push(txt(x0, 18, 8, 'Then take it away and film the movement. The phones work out where they stand from the board. Video stays on the phones.'));
const stream = ops.join('\n');
const objs = [
  '<< /Type /Catalog /Pages 2 0 R >>',
  '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
  `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>`,
  `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
  '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
];
let out = '%PDF-1.4\n', offs = [];
objs.forEach((o, i) => { offs.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
const xref = out.length;
out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offs.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
mkdirSync(new URL('../print/', import.meta.url), { recursive: true });
writeFileSync(new URL('../print/lab-board.pdf', import.meta.url), out, 'latin1');
console.log(`print/lab-board.pdf: ${cols} × ${rows} squares of ${sq} pt (3 cm), ${out.length} bytes`);
