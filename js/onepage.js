// One A4 page as PDF bytes, written on the phone (29 Dec 2026: taken out of js/doctor-summary.js so the blood page and the
// Cycle page for a doctor share it). Pure: no DOM, no network, no storage. Tests: tests/cycle-report.test.mjs, tests/doctor-summary.test.mjs.
import { textWidth, pdfSafe } from './bloodreport.js';

export const A4 = Object.freeze({ W: 595.28, H: 841.89, MX: 44 });
export function wrapText(text, size, bold, max) {
  const words = pdfSafe(text).split(/\s+/).filter(Boolean), lines = []; let cur = '';
  for (let w of words) {
    while (textWidth(w, size, bold) > max) { let i = w.length; while (i > 1 && textWidth(w.slice(0, i), size, bold) > max) i--; if (cur) { lines.push(cur); cur = ''; } lines.push(w.slice(0, i)); w = w.slice(i); }
    const t = cur ? cur + ' ' + w : w; if (textWidth(t, size, bold) <= max) cur = t; else { lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur); return lines.length ? lines : [''];
}
export const pdfStr = s => '(' + pdfSafe(s).replace(/[\\()]/g, c => '\\' + c) + ')';
/** The drawing commands of one page as a whole PDF file. F1 Helvetica, F2 Helvetica bold. */
export function pdfBytes(ops, title) {
  const c = ops.join('\n'), objs = ['<< /Type /Catalog /Pages 2 0 R /Lang (en-GB) >>', '<< /Type /Pages /Kids [5 0 R] /Count 1 >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${A4.W} ${A4.H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents 6 0 R >>`, `<< /Length ${c.length} >>\nstream\n${c}\nendstream`];
  let out = '%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n'; const offs = [];
  objs.forEach((o, i) => { offs.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offs.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${objs.length + 1} /Root 1 0 R /Info << /Title ${pdfStr(title)} /Producer (QK Wellness Lab, on this phone) >> >>\nstartxref\n${xref}\n%%EOF\n`;
  const bytes = new Uint8Array(out.length); for (let i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i) & 255;
  return bytes;
}
/* A page of plain lines: { k: 'title' | 'h' | 'p' | 'row', t }. */
const STYLE = { title: { up: 0, grow: 5, bold: true, indent: 0 }, h: { up: 6, grow: 1, bold: true, indent: 0 }, p: { up: 2, grow: 0, bold: false, indent: 0 }, row: { up: 0, grow: 0, bold: false, indent: 8 } };
const LEAD = 1.32, TOP = 44, FOOT = 40;
const laid = (lines, size) => lines.flatMap(l => { const st = STYLE[l.k], z = size + st.grow; return wrapText(l.t, z, st.bold, A4.W - 2 * A4.MX - st.indent).map((t, i) => ({ t, z, bold: st.bold, x: A4.MX + st.indent, up: i ? 0 : st.up })); });
export const pageHeight = (lines, size) => laid(lines, size).reduce((h, l) => h + l.up + l.z * LEAD, 0);
export const ROOM = A4.H - TOP - FOOT;
/** @returns {{ bytes: Uint8Array, lowestY: number }} */
export function linesPDF(lines, { size = 9, title = '' } = {}) {
  let y = A4.H - TOP; const ops = [];
  for (const l of laid(lines, size)) { y -= l.up + l.z * LEAD; ops.push(`BT /${l.bold ? 'F2' : 'F1'} ${l.z} Tf 0 g 1 0 0 1 ${l.x.toFixed(2)} ${y.toFixed(2)} Tm ${pdfStr(l.t)} Tj ET`); }
  return { bytes: pdfBytes(ops, title), lowestY: y };
}
