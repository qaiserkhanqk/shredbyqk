// One page to take to a doctor (build 2, item 7; 23 Dec 2026). Pure: no DOM, no network, no clock.
// The per-sample report (js/bloodreport.js) can run to several pages. A doctor has a minute. This is ONE A4 page across
// all samples on file: the results outside their lab's range first, each with its earlier values, then everything else
// in a line, then how each sample was taken and up to three questions.
// Rules (the same as the per-sample report):
//  - only confirmed, live results; each compared with the range printed on the person's OWN report, never another;
//  - "up", "down", "about the same" describe the number only; nothing is called better or worse; no score;
//  - a result with no printed range is listed as such and compared with nothing;
//  - conditions and medicines are left out unless the person ticks them in;
//  - it is made on the phone and sent nowhere. Tests: tests/doctor-summary.test.mjs.
// "About the same" is a move of 2% or less, the figure js/bloodreport.js already uses [J]: real within-person variation
// differs by test (EFLM database, PMID 29222339) and a per-test table is still to build.
import * as B from './bloods.js';
import { textWidth, pdfSafe } from './bloodreport.js';
import { keyOf, contextOf, contextLines, effectsFor } from './bloods-context.js';
import { healthFlagsOf, CONDITIONS } from './health-profile.js';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const day = d => { const [y, m, dd] = String(d).split('-').map(Number); return `${dd} ${MONTHS[m - 1]} ${y}`; };
const txt = (s, n = 160) => String(s ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, n);
const val = (m, e, unit = e.unit) => { const s = unit === e.unit ? B.shown(e) : { value: B.show(m, unit, e.si), unit }; return `${e.q ? e.q + ' ' : ''}${s.value} ${s.unit}`; };
const range = (m, e) => (e.lo == null && e.hi == null ? null : `${e.lo != null ? B.show(m, e.unit, e.lo) : ''}${e.lo != null && e.hi != null ? ' to ' : e.hi != null ? 'up to ' : ' and above'}${e.hi != null ? B.show(m, e.unit, e.hi) : ''}`);
const sameRange = (a, b) => (a.lo ?? null) === (b.lo ?? null) && (a.hi ?? null) === (b.hi ?? null);
export const SAME = B.SAME_SHARE; // 25 Dec 2026: the one "about the same" rule (js/bloods.js SAME_SHARE, [J]); was a second line of 0.02 here
const WHERE = { above: 'above', below: 'below', within: 'inside' };
const RANK = { urgent: 0, review: 1, outside: 2 };

/**
 * @param opts { now, conditions: boolean (include declared conditions and medicines; default false) }
 * @returns null with no results, else { madeAt, member, samples, flagged, within, noRange, open, conditions, questions, notes }
 */
export function summaryModel(S, { now = Date.now(), conditions = false } = {}) {
  const all = S?.longevity?.bloods || [], log = B.usableLog(all).filter(B.validEntry), sex = S?.profile?.sex; if (!log.length) return null;
  // 26 Dec 2026 (Longevity brief, section 05): the app's "worth a doctor's look" lines use adult limits. Under 18 they are
  // left out and the lab's own printed range decides. An urgent line stays: leaving help out would be the unsafe side.
  const minor = S?.profile?.ageBand === 'under18' || (+S?.profile?.age > 0 && +S.profile.age < 18);
  const latest = B.latestAll(log, sex, B.resultContext(S)), flagged = [], within = [], noRange = [];
  for (const r0 of latest) {
    const r = minor && r0.level === 'review' ? { ...r0, level: 'none', text: '' } : r0, e = r.entry, m = r.marker, hasLab = e.lo != null || e.hi != null;
    const before = log.filter(x => x.id === e.id && x.at < e.at && keyOf(x) !== keyOf(e)).sort((a, b) => b.at - a.at).slice(0, 2);
    const prev = before[0] || null, comparable = !!prev && !e.q && !prev.q;
    const dir = !comparable ? null : ({ same: 'about the same', up: 'up', down: 'down' })[B.moveDir(prev.si, e.si)];
    const row = { id: e.id, name: m.name, value: val(m, e), date: B.dayKey(e.at), labRange: hasLab ? `${range(m, e)} ${e.unit}` : null,
      where: hasLab ? B.whereIn(e.si, { lo: e.lo ?? null, hi: e.hi ?? null }) || 'within' : null, level: r.level, levelText: r.level === 'urgent' || r.level === 'review' ? r.text : '',
      earlier: before.map(x => ({ value: val(m, x, e.unit), date: B.dayKey(x.at) })), direction: dir,
      rangeChanged: !!prev && hasLab && (prev.lo != null || prev.hi != null) && !sameRange(prev, e), cautions: effectsFor(S, e).cautions };
    if (r.level === 'urgent' || r.level === 'review' || (hasLab && row.where !== 'within')) flagged.push(row); else if (!hasLab) noRange.push(row); else within.push(row);
  }
  flagged.sort((a, b) => (RANK[a.level] ?? 2) - (RANK[b.level] ?? 2) || a.name.localeCompare(b.name));
  within.sort((a, b) => a.name.localeCompare(b.name)); noRange.sort((a, b) => a.name.localeCompare(b.name));
  const keys = new Map(); for (const e of log) { const k = keyOf(e); keys.set(k, { key: k, at: Math.max(keys.get(k)?.at || 0, e.at), n: (keys.get(k)?.n || 0) + 1 }); }
  const samples = [...keys.values()].sort((a, b) => b.at - a.at).slice(0, 4).map(s => ({ key: s.key, date: B.dayKey(s.at), n: s.n, context: contextLines(contextOf(S, s.key)) }));
  const open = B.conflictsIn(all).length;
  const flags = healthFlagsOf(S), declared = conditions ? CONDITIONS.filter(c => flags.has(c.id)).map(c => c.label) : null;
  const qs = [];
  for (const r of flagged.slice(0, 2)) qs.push(`My ${r.name} was ${r.value} on ${day(r.date)}${r.labRange ? `, ${WHERE[r.where]} the lab's range of ${r.labRange}` : ''}. What does it mean for me, and should it be repeated?`);
  const moved = [...flagged, ...within].find(r => r.direction && r.direction !== 'about the same' && !qs.some(q => q.includes(`My ${r.name} `)));
  if (moved) qs.push(`My ${moved.name} went ${moved.direction} from ${moved.earlier[0].value} to ${moved.value}. Is that change meaningful?`);
  if (!qs.length) qs.push('Is there anything in these results you would like me to repeat or follow up?');
  return { madeAt: now, madeOn: B.dayKey(now), member: txt(S?.profile?.name || '', 60), samples, flagged, within, noRange, open, conditions: declared, questions: qs.slice(0, 3),
    counts: { total: latest.length, flagged: flagged.length, within: within.length, noRange: noRange.length },
    notes: [...(minor ? ['For someone under 18. The app\'s own comments are written for adults, so only the lab\'s ranges are shown. A child\'s results are read by their own doctor.'] : []), 'Ranges are the ones printed on my own lab reports. Up and down describe the number only.',
      'Made on my phone from results I confirmed. General information, not a diagnosis.'] };
}
/** One flagged row as plain lines (the screen and the PDF use the same words). */
export function rowLines(r) {
  const out = [r.labRange ? `Lab range ${r.labRange}: ${WHERE[r.where]} it. Sample ${day(r.date)}.` : `No lab range saved. Sample ${day(r.date)}.`];
  if (r.earlier.length) out.push(`Earlier: ${r.earlier.map(x => `${x.value} (${day(x.date)})`).join(', ')}${r.direction ? `. Now ${r.direction}` : ''}.${r.rangeChanged ? ' The lab range was different then.' : ''}`);
  else out.push('No earlier result on file.');
  if (r.levelText) out.push(r.levelText);
  for (const c of r.cautions) out.push(c);
  return out;
}

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export function summaryHTML(m) {
  if (!m) return '';
  return `<article class="ds" id="dsSummary"><header><span class="eyebrow">For your doctor</span><h3 class="br-title">Blood results on one page</h3>
      <p class="small muted" style="margin:0">Made ${esc(day(m.madeOn))} · ${m.counts.total} tests · ${m.samples.length} sample${m.samples.length === 1 ? '' : 's'}</p></header>
    ${m.flagged.length ? `<section class="br-group" id="dsFlagged"><h4 class="br-h">Outside the lab's range (${m.flagged.length})</h4><ul class="br-list">${m.flagged.map(r => `<li class="br-row" data-ds="${esc(r.id)}"><span class="br-top"><b>${esc(r.name)}</b><span class="data">${esc(r.value)}</span></span>${rowLines(r).map(l => `<span class="small muted">${esc(l)}</span>`).join('')}</li>`).join('')}</ul></section>`
      : `<p class="small" id="dsNone" style="margin:0">No result with a lab range is outside that range.</p>`}
    ${m.within.length ? `<section class="br-group" id="dsWithin"><h4 class="br-h">Inside the lab's range (${m.within.length})</h4><p class="small" style="margin:0">${m.within.map(r => `${esc(r.name)} ${esc(r.value)}`).join(' · ')}</p></section>` : ''}
    ${m.noRange.length ? `<section class="br-group" id="dsNoRange"><h4 class="br-h">No lab range saved (${m.noRange.length})</h4><p class="small" style="margin:0">${m.noRange.map(r => `${esc(r.name)} ${esc(r.value)}`).join(' · ')}</p></section>` : ''}
    <section class="br-group" id="dsSamples"><h4 class="br-h">How the samples were taken</h4><ul class="br-plain">${m.samples.map(s => `<li class="small">${esc(day(s.date))}: ${s.n} result${s.n === 1 ? '' : 's'}. ${s.context.length ? esc(s.context.join('. ')) + '.' : 'Questions about this sample not answered.'}</li>`).join('')}</ul></section>
    ${m.conditions ? `<section class="br-group" id="dsCond"><h4 class="br-h">Conditions and medicines I have noted</h4><p class="small" style="margin:0">${m.conditions.length ? esc(m.conditions.join(', ')) : 'None noted.'}</p></section>` : ''}
    ${m.open ? `<p class="small" id="dsOpen" style="margin:0">${m.open} test${m.open === 1 ? ' has' : 's have'} two different values saved and ${m.open === 1 ? 'is' : 'are'} left out until settled.</p>` : ''}
    <section class="br-group" id="dsAsk"><h4 class="br-h">My questions</h4><ol class="br-plain">${m.questions.map(q => `<li class="small">${esc(q)}</li>`).join('')}</ol></section>
    <footer class="br-foot">${m.notes.map(n => `<p class="small muted" style="margin:0">${esc(n.replace(/\bmy\b/g, 'your').replace(/\bI\b/g, 'you'))}</p>`).join('')}</footer></article>`;
}

/* ---------------- one A4 page, written by hand on the phone ---------------- */
function wrap(text, size, bold, max) {
  const words = pdfSafe(text).split(/\s+/).filter(Boolean), lines = []; let cur = '';
  for (let w of words) {
    while (textWidth(w, size, bold) > max) { let i = w.length; while (i > 1 && textWidth(w.slice(0, i), size, bold) > max) i--; if (cur) { lines.push(cur); cur = ''; } lines.push(w.slice(0, i)); w = w.slice(i); }
    const t = cur ? cur + ' ' + w : w; if (textWidth(t, size, bold) <= max) cur = t; else { lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur); return lines.length ? lines : [''];
}
const pdfStr = s => '(' + pdfSafe(s).replace(/[\\()]/g, c => '\\' + c) + ')';
/**
 * The summary as ONE A4 page. Whatever does not fit is counted, never squeezed: the page says how many results were
 * left to the full reports. @returns {{ bytes: Uint8Array, pages: 1, name: string, left: { flagged, within } }}
 */
export function summaryPDF(m) {
  const PW = 595.28, PH = 841.89, MX = 44, MAXW = PW - 2 * MX, FOOT = 64; let y = PH - 48; const ops = [];
  const line = (text, { size = 9.5, bold = false, gray = false, indent = 0, right = null } = {}) => { y -= size * 1.34;
    ops.push(`BT /${bold ? 'F2' : 'F1'} ${size} Tf ${gray ? '0.38 g' : '0 g'} 1 0 0 1 ${(MX + indent).toFixed(2)} ${y.toFixed(2)} Tm ${pdfStr(text)} Tj ET`);
    if (right) ops.push(`BT /F2 ${size} Tf 0 g 1 0 0 1 ${(PW - MX - textWidth(pdfSafe(right), size, true)).toFixed(2)} ${y.toFixed(2)} Tm ${pdfStr(right)} Tj ET`); };
  const para = (text, o = {}) => wrap(text, o.size || 9.5, o.bold, MAXW - (o.indent || 0)).map(t => ({ t, o }));
  const height = ls => ls.reduce((s, l) => s + (l.o.size || 9.5) * 1.34, 0);
  const put = ls => { for (const l of ls) line(l.t, l.o); };
  const room = () => y - FOOT;
  const h2 = t => { y -= 6; line(t, { size: 11, bold: true }); };
  line('Blood results on one page', { size: 16, bold: true });
  line(`${m.member && pdfSafe(m.member).replace(/[? ]/g, '') ? `For: ${m.member}. ` : ''}Made ${day(m.madeOn)}. ${m.counts.total} tests from ${m.samples.length} sample${m.samples.length === 1 ? '' : 's'}: ${m.counts.flagged} outside the lab's range, ${m.counts.within} inside, ${m.counts.noRange} with no range saved.`, { size: 9, gray: true });
  // Reserve the closing sections first, so the page always ends with the samples, the questions and the notes.
  const tail = [];
  tail.push({ h: 'How the samples were taken', ls: m.samples.flatMap(s => para(`${day(s.date)}: ${s.n} result${s.n === 1 ? '' : 's'}. ${s.context.length ? s.context.join('. ') + '.' : 'Questions about this sample not answered.'}`, { size: 9 })) });
  if (m.conditions) tail.push({ h: 'Conditions and medicines I have noted', ls: para(m.conditions.length ? m.conditions.join(', ') : 'None noted.', { size: 9 }) });
  tail.push({ h: 'My questions', ls: m.questions.flatMap((q, i) => para(`${i + 1}. ${q}`, { size: 9 })) });
  const tailH = tail.reduce((s, t) => s + 6 + 11 * 1.34 + height(t.ls), 0);
  const left = { flagged: 0, within: 0 };
  if (m.flagged.length) {
    h2(`Outside the lab's range (${m.flagged.length})`);
    for (let i = 0; i < m.flagged.length; i++) {
      const r = m.flagged[i], ls = [{ t: pdfSafe(r.name), o: { size: 10, bold: true, right: r.value } }, ...rowLines(r).flatMap(t => para(t, { size: 8.8, indent: 8, gray: !/doctor|today/i.test(t) }))];
      if (height(ls) + 3 > room() - tailH - 14) { left.flagged = m.flagged.length - i; break; }
      put(ls); y -= 3;
    }
    if (left.flagged) line(`${left.flagged} more outside the lab's range: see the full report for each sample.`, { size: 9, bold: true });
  } else { y -= 4; line('No result with a lab range is outside that range.', { size: 10 }); }
  const list = (title, rows, key) => { if (!rows.length) return;
    const all = para(rows.map(r => `${r.name} ${r.value}`).join('  |  '), { size: 8.8 }), fit = Math.max(0, Math.floor((room() - tailH - 11 * 1.34 - 12) / (8.8 * 1.34)));
    if (!fit) { left[key] = (left[key] || 0) + rows.length; return; }
    h2(`${title} (${rows.length})`); put(all.slice(0, fit)); if (all.length > fit) { left[key] = (left[key] || 0) + 1; line('More results are in the full reports.', { size: 8.8, gray: true }); } };
  list("Inside the lab's range", m.within, 'within'); list('No lab range saved', m.noRange, 'within');
  if (m.open) { y -= 4; line(`${m.open} test${m.open === 1 ? ' has' : 's have'} two different values saved and ${m.open === 1 ? 'is' : 'are'} left out until settled.`, { size: 9 }); }
  for (const t of tail) { if (11 * 1.34 + 6 + height(t.ls) > room()) continue; h2(t.h); put(t.ls); }
  let fy = 40; for (const n of [...m.notes].reverse()) { ops.push(`BT /F1 7.8 Tf 0.38 g 1 0 0 1 ${MX} ${fy.toFixed(2)} Tm ${pdfStr(n)} Tj ET`); fy += 10.5; }
  ops.push(`0.8 G 0.5 w ${MX} ${(fy + 2).toFixed(2)} m ${(PW - MX).toFixed(2)} ${(fy + 2).toFixed(2)} l S`);
  const c = ops.join('\n'), objs = ['<< /Type /Catalog /Pages 2 0 R /Lang (en-GB) >>', '<< /Type /Pages /Kids [5 0 R] /Count 1 >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PW} ${PH}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents 6 0 R >>`, `<< /Length ${c.length} >>\nstream\n${c}\nendstream`];
  let out = '%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n'; const offs = [];
  objs.forEach((o, i) => { offs.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offs.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${objs.length + 1} /Root 1 0 R /Info << /Title ${pdfStr('Blood results on one page ' + m.madeOn)} /Producer (QK Wellness Lab, on this phone) >> >>\nstartxref\n${xref}\n%%EOF\n`;
  const bytes = new Uint8Array(out.length); for (let i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i) & 255;
  return { bytes, pages: 1, name: `blood-summary-for-doctor-${m.madeOn}.pdf`, left, lowestY: y };
}
