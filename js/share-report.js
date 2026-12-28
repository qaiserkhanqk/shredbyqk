// A page the member can hand to someone: the week in review, or a family history for their own doctor (27 Dec 2026).
// Pure: a model of sections, the plain lines each one holds, and the PDF, written by hand on the phone with nothing
// downloaded (the text measuring is js/bloodreport.js's). The preview on screen (js/share-report-ui.js) and the PDF
// both read linesOf(), so what the member sees is what the file holds.
//   • A section the member leaves out is not in the file, and nothing in the file says it was left out.
//   • A gap is written as a gap ("Nothing logged"), never as zero.
//   • Private sections start left out. Cycle, bloods, genes and rehab are never offered here: bloods and rehab have
//     their own reports, and a gene note never leaves the phone.
// Tests: tests/share-report.test.mjs.
import { pdfSafe, textWidth } from './bloodreport.js';

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const day = t => { const d = new Date(t); return `${d.getDate()} ${MON[d.getMonth()]} ${d.getFullYear()}`; };
const short = t => { const d = new Date(t); return `${d.getDate()} ${MON[d.getMonth()]}`; };
const iso = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const fin = v => typeof v === 'number' && Number.isFinite(v);
const whole = v => Math.round(v).toLocaleString('en-GB');
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

/** The member's own name, or null when there is none or the PDF's font cannot draw it (never a row of "?"). */
export function nameSection(name) {
  const t = String(name ?? '').replace(/\s+/g, ' ').trim().slice(0, 60); if (!t) return null;
  const safe = pdfSafe(t); return safe.includes('?') && !t.includes('?') ? null : { id: 'name', title: 'My name', rows: [[safe, '']] };
}

/* ---------- the week, or the last four ---------- */
export const NONE = 'Nothing logged', FEW = 'Not enough logged';
export const WEEKS = 4; // [J] "month" is the last four full weeks: the review is built Monday to Sunday, so no week is cut in half
// Each section: its figures for one week, as [label, value]. `have` is false when the week holds nothing for it.
const score = v => (fin(v) && v > 0 ? `${Math.round(v)} of 100` : FEW);
const PARTS = [
  { id: 'training', title: 'Training', of: ({ training: T, running: R }, anyRun) => [
    ['Days trained', T.days ? `${T.days} of ${T.planned} planned` : NONE],
    ['Weight lifted', T.kg > 0 ? `${whole(T.kg)} kg` : NONE],
    ['Sets', T.sets > 0 ? String(T.sets) : NONE],
    ...(fin(T.form) ? [['Clean form', `${T.form}%`]] : []),
    ...(anyRun ? [['Running', R ? `${plural(R.runs, 'run')}, ${R.km} km` : NONE]] : [])] },
  { id: 'scores', title: 'Scores', of: ({ health: H, training: T }) => [['Recovery', score(H.recovery)], ['Nutrition', score(H.nutrition)], ['Workouts', T.days ? score(H.workout) : NONE], ['Activity', score(H.activity)]] },
  { id: 'sleep', title: 'Sleep', of: ({ mind: M }) => [['Average night', fin(M.sleepH) && M.sleepH > 0 ? `${M.sleepH.toFixed(1)} h` : NONE], ['Morning check-ins', M.checkDays ? `${M.checkDays} of 7` : NONE]] },
  { id: 'food', title: 'Food', of: ({ food: F }) => [['Full days logged', F?.logged ? `${F.logged} of 7` : NONE], ['Protein', F?.logged && fin(F.protein) && F.protein > 0 ? `${Math.round(F.protein)} g a day${fin(F.target?.protein) ? ` (target ${Math.round(F.target.protein)} g)` : ''}` : NONE]] },
  { id: 'mood', title: 'Mood and stress', private: true, of: ({ mind: M }) => [
    ['Mood', M.moodDays ? `${fin(M.mood) ? `mostly ${M.mood >= 3.5 ? 'good' : M.mood >= 2.5 ? 'in the middle' : 'low'}, ` : ''}${plural(M.moodDays, 'day')} logged` : NONE], // same words and lines as the review itself (js/report-ui.js)
    ['Stress', fin(M.stress) ? (M.stress <= 3 ? 'low' : M.stress <= 4.5 ? 'some' : 'high') : NONE],
    ['Calm sessions', M.calm ? String(M.calm) : NONE]] },
];
/**
 * @param reports what js/report.js buildReport returned, one for each week, any order
 * @returns {{ title, sub, name, sections, notes }}
 */
export function weekModel(reports, { name = '', now = Date.now() } = {}) {
  const rs = [...(reports || [])].filter(Boolean).sort((a, b) => a.from - b.from); if (!rs.length) return null;
  const one = rs.length === 1, first = rs[0], last = rs[rs.length - 1], anyRun = rs.some(r => r.running);
  const sections = PARTS.map(p => {
    if (one) return { id: p.id, title: p.title, private: !!p.private, rows: p.of(first, anyRun) };
    // Several weeks: a small heading for each figure, then one line for each week, so an empty week shows as a gap and is never averaged away.
    const weeks = rs.map(r => new Map(p.of(r, anyRun))), labels = [...new Set(weeks.flatMap(w => [...w.keys()]))];
    return { id: p.id, title: p.title, private: !!p.private, rows: labels.flatMap(l => [[l, null], ...weeks.map((w, i) => [`Week of ${short(rs[i].from)}`, w.get(l) ?? FEW])]) };
  });
  return { kind: 'week', title: one ? 'Week in review' : `${rs.length} weeks in review`, sub: `${day(first.from)} to ${day(last.to)}`, madeOn: day(now), name: `${one ? 'week' : 'weeks'}-in-review-${iso(first.from)}.pdf`,
    sections: [nameSection(name), ...sections].filter(Boolean), notes: ['From what I logged in the app. "Nothing logged" means no record, not zero.'] };
}

/* ---------- family history, for the member's own doctor ---------- */
/** @param groups [{ id, title: condition, lines: ['Mother, type 2'] }], already in words, relatives by relation only. */
export function familyModel(groups, { name = '', now = Date.now() } = {}) {
  const gs = (groups || []).filter(g => g?.lines?.length); if (!gs.length) return null;
  const long = gs.reduce((n, g) => n + g.lines.length, 0) > 24; // [J] a long list puts one condition's relatives on one line, so it stays one page
  return { kind: 'family', title: 'Family history', sub: 'For my doctor', madeOn: day(now), name: `family-history-${iso(now)}.pdf`,
    sections: [nameSection(name), ...gs.map(g => ({ id: `c-${g.id}`, title: g.title, rows: (long ? [g.lines.join('; ')] : g.lines).map(l => [l, '']) }))].filter(Boolean),
    notes: ['This is what I reported myself. Nobody has checked it, and it may not be complete.', 'Relatives are listed by relation. The same relation on two lines may be one person.'] };
}

/* ---------- choosing, and the lines ---------- */
/** The sections left out before the member touches anything. */
export const startOff = m => new Set((m?.sections || []).filter(s => s.private).map(s => s.id));
/** The model with only what the member kept, or null when nothing but the name is left. */
export function chosen(m, off = new Set()) {
  const sections = (m?.sections || []).filter(s => !off.has(s.id));
  return sections.some(s => s.id !== 'name') ? { ...m, sections } : null;
}
/** One row as words. value null marks a small heading. */
export const rowText = ([label, value]) => (value ? `${label}: ${value}` : label);
export const linesOf = s => s.rows.map(rowText);

/* ---------- the PDF ---------- */
function wrap(text, size, bold, max) {
  const lines = []; let cur = '';
  for (let w of pdfSafe(text).split(/\s+/).filter(Boolean)) {
    while (textWidth(w, size, bold) > max) { let i = w.length; while (i > 1 && textWidth(w.slice(0, i), size, bold) > max) i--; if (cur) { lines.push(cur); cur = ''; } lines.push(w.slice(0, i)); w = w.slice(i); }
    const t = cur ? `${cur} ${w}` : w; if (textWidth(t, size, bold) <= max) cur = t; else { lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur); return lines.length ? lines : [''];
}
const pdfStr = s => '(' + pdfSafe(s).replace(/[\\()]/g, c => '\\' + c) + ')';
const PW = 595.28, PH = 841.89, MX = 48, TOP = PH - 52, BOTTOM = 52, MAXW = PW - 2 * MX;
function layout(m, k) {
  const pages = [[]]; let y = TOP;
  const line = (text, { size = 10.5, bold = false, gray = false, indent = 0, right = '' } = {}) => {
    const s = size * k, rw = right ? textWidth(pdfSafe(right), s, false) : 0, ls = wrap(text, s, bold, MAXW - indent);
    const same = right && textWidth(ls[ls.length - 1], s, bold) + rw + 14 <= MAXW - indent;
    const out = [...ls.map((t, i) => ({ t, indent, right: same && i === ls.length - 1 ? right : '' })), ...(right && !same ? wrap(right, s, false, MAXW - indent - 12).map(t => ({ t, indent: indent + 12, right: '' })) : [])];
    for (const l of out) {
      if (y - s * 1.45 < BOTTOM) { pages.push([]); y = TOP; } y -= s * 1.45;
      const put = (t, x, b) => pages[pages.length - 1].push(`BT /${b ? 'F2' : 'F1'} ${s.toFixed(2)} Tf ${gray ? '0.38 g' : '0 g'} 1 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)} Tm ${pdfStr(t)} Tj ET`);
      put(l.t, MX + l.indent, bold); if (l.right) put(l.right, PW - MX - rw, false);
    }
  };
  line(m.title, { size: 18, bold: true }); line(`${m.sub}. Made on ${m.madeOn}.`, { size: 10, gray: true }); y -= 6 * k;
  for (const s of m.sections) {
    if (y - 60 * k < BOTTOM) { pages.push([]); y = TOP; } // a heading keeps its first lines
    y -= 8 * k; line(s.title, { size: 12.5, bold: true });
    for (const [label, value] of s.rows) line(label, value === null ? { size: 10, bold: true, indent: 8 } : { indent: 8, right: value });
  }
  y -= 12 * k; for (const n of m.notes) line(n, { size: 9, gray: true });
  return pages;
}
/**
 * An A4 page made on the phone. The text is made a little smaller (never under 80%) to keep it on one page; if it still
 * does not fit it runs on to another page, so nothing is dropped.
 * @returns {{ bytes: Uint8Array, pages: number, name: string }}
 */
export function modelPDF(m) {
  let pages; for (const k of [1, .9, .8]) { pages = layout(m, k); if (pages.length === 1) break; } // [J] 80% keeps the smallest text at about 7 pt
  if (pages.length > 1) pages = layout(m, 1);
  const N = pages.length; pages.forEach((ops, i) => ops.push(`BT /F1 8 Tf 0.38 g 1 0 0 1 ${MX} 28 Tm ${pdfStr(`Private. Made on my phone.${N > 1 ? ` Page ${i + 1} of ${N}` : ''}`)} Tj ET`));
  const objs = ['<< /Type /Catalog /Pages 2 0 R /Lang (en-GB) >>', `<< /Type /Pages /Kids [${pages.map((_, i) => `${5 + 2 * i} 0 R`).join(' ')}] /Count ${N} >>`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'];
  pages.forEach((ops, i) => { const c = ops.join('\n'); objs.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PW} ${PH}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${6 + 2 * i} 0 R >>`, `<< /Length ${c.length} >>\nstream\n${c}\nendstream`); });
  let out = '%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n'; const offs = [];
  objs.forEach((o, i) => { offs.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offs.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${objs.length + 1} /Root 1 0 R /Info << /Title ${pdfStr(m.title)} >> >>\nstartxref\n${xref}\n%%EOF\n`;
  const bytes = new Uint8Array(out.length); for (let i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i) & 255;
  return { bytes, pages: N, name: m.name };
}
