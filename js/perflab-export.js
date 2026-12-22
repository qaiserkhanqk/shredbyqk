// Performance Lab: the athlete's results as a file and as a report a coach can read (five-star build-out, 22 Dec 2026;
// docs/roadmap/perflab.md).
//   toCsv / csvRows   every saved reading, one row each, with the date, source, left and right, the camera's frame rate
//                     and timing limit where they were kept, the day's test conditions, and the latest movement checks;
//   summaryText       the same story in plain sentences, to paste into a message;
//   reportHtml        a table for the printed Combine report.
// No band, score or limiter is written by this file. The single-leg landing screen is left out of the CSV on purpose:
// it has its own under-18 rule (a parent's agreement), which is checked on the Combine screen, not here.
// The file holds no name: the athlete chooses who gets it. Pure: no DOM. Tests: tests/perflab-history.test.mjs.
import { SCREENS } from './combine/screens.js';
import { overview, fmtValue, fmtDate, dayKey, changeText, legWord, sourceWord, CAMERA_LINE } from './perflab-history.js';
import { conditionsFor, conditionsText, conditionsDiff, diffText, optionLabel } from './perflab-conditions.js';

export const CSV_HEADER = Object.freeze(['date', 'time', 'type', 'test', 'value', 'unit', 'source', 'left', 'right', 'gap_pct', 'camera_fps', 'camera_timing_limit', 'best_of_day', 'personal_best', 'surface', 'footwear', 'legs', 'note']);
const pad = n => String(n).padStart(2, '0');
const timeOf = ts => { const d = new Date(ts); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };

/** One CSV cell. Text that a spreadsheet would run as a formula (=, +, -, @ first) is made plain text; numbers pass. */
export function csvCell(v) {
  if (v == null) return '';
  if (typeof v === 'number') return Number.isFinite(v) ? String(v) : '';
  let s = String(v).replace(/\r\n?/g, '\n');
  if (/^[=+\-@\t]/.test(s)) s = "'" + s;
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
export const toCsv = rows => rows.map(r => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
export const csvName = now => `shred-performance-results-${dayKey(now)}.csv`;

/** Header row plus one row per saved reading (oldest first), then the latest movement checks. */
export function csvRows(c, S = {}, now = Date.now()) {
  const rows = [[...CSV_HEADER]], o = overview(c, S, now);
  const tests = [...o.tests].sort((a, b) => a.name.localeCompare(b.name));
  const body = [];
  for (const t of tests) {
    const picks = new Set(t.sessions.map(s => s.at));
    for (const r of t.series) {
      const n = conditionsFor(c, r.day), sided = r.L != null;
      body.push([r.day, timeOf(r.at), 'test', t.name, r.v, t.id === 'slHop' ? '% gap' : t.unit, r.source, sided ? r.L : '', sided ? r.R : '',
        t.id === 'slHop' ? r.v : '', r.fps ?? '', r.p ?? '', picks.has(r.at) ? 'yes' : '', t.best && t.best.at === r.at && t.sessions.length > 1 ? 'yes' : '',
        optionLabel('surface', n.surface), optionLabel('shoes', n.shoes), optionLabel('state', n.state), '']);
    }
  }
  body.sort((a, b) => (a[0] + a[1]).localeCompare(b[0] + b[1]) || a[3].localeCompare(b[3]));
  rows.push(...body);
  for (const [id, ch] of Object.entries(c?.checks || {})) {
    const sc = SCREENS[id]; if (!sc || !ch || !Number.isFinite(ch.at)) continue;
    const day = dayKey(ch.at), tm = timeOf(ch.at);
    for (const m of ch.metrics || []) rows.push([day, tm, 'movement check', `${sc.name}: ${m.label}`, m.value, m.unit || '', 'camera', '', '', '', ch.fps ?? '', '', '', '', '', '', '', m.target || '']);
    for (const f of ch.faults || []) rows.push([day, tm, 'movement flag', `${sc.name}: ${f.title}`, f.value, f.unit || '', 'camera', '', '', '', ch.fps ?? '', '', '', '', '', '', '', f.threshold ? `flag line: ${f.threshold}` : '']);
  }
  return rows;
}

/** "Personal best" said honestly: a best that beats the old one by less than the test's noise says so. */
export const bestLine = t => (t.change?.call === 'within' ? 'Your best reading so far, though by less than this test\'s noise.' : 'A personal best.');
/** The results in plain sentences, newest test first. */
export function summaryText(c, S = {}, now = Date.now(), who = '') {
  const o = overview(c, S, now);
  const head = `Performance results${who ? ` · ${who}` : ''} · ${fmtDate(now)}`;
  if (o.empty) return `${head}\nNo saved results yet.`;
  const lines = [head, ''];
  for (const t of o.tests) {
    const parts = [`${t.name}: ${fmtValue(t.id, t.latest.v)} on ${fmtDate(t.latest.at)} (${sourceWord(t.latest.source)}).`];
    if (t.best) parts.push(t.isBest ? bestLine(t) : t.sessions.length > 1 ? `Personal best ${fmtValue(t.id, t.best.v)} on ${fmtDate(t.best.at)}.` : '');
    if (t.change) parts.push(changeText(t.id, t.change));
    if (t.previous) parts.push(diffText(conditionsDiff(conditionsFor(c, t.previous.day), conditionsFor(c, t.latest.day))));
    if (t.spread) parts.push(`Same-day spread about ${fmtValue(t.id, t.spread.typical)} (from ${t.spread.days} day${t.spread.days > 1 ? 's' : ''}).`);
    parts.push(`${t.sessions.length} test day${t.sessions.length > 1 ? 's' : ''}.`);
    lines.push(parts.filter(Boolean).join(' '));
  }
  if (o.sides.length) { lines.push('', 'Left against right'); for (const s of o.sides) lines.push(`${s.name}: ${s.text}${s.swapped ? ' The lower side was the other one last time.' : ''}`); }
  lines.push('', CAMERA_LINE, 'A performance screen from one phone, not a medical assessment.');
  return lines.join('\n');
}

/** A table for the printed report. `e` escapes text (the caller's own escaper). */
export function reportHtml(c, S = {}, now = Date.now(), e = x => String(x ?? '')) {
  const o = overview(c, S, now); if (o.empty) return '';
  const rows = o.tests.map(t => {
    const note = t.previous ? diffText(conditionsDiff(conditionsFor(c, t.previous.day), conditionsFor(c, t.latest.day))) : '';
    return `<tr><td>${e(t.name)}</td><td>${e(fmtValue(t.id, t.latest.v))}<br>${e(fmtDate(t.latest.at))}${conditionsText(conditionsFor(c, t.latest.day)) ? `<br>${e(conditionsText(conditionsFor(c, t.latest.day)))}` : ''}</td>
      <td>${t.best && t.sessions.length > 1 ? `${e(fmtValue(t.id, t.best.v))}<br>${e(fmtDate(t.best.at))}` : '–'}</td>
      <td>${t.change ? e(changeText(t.id, t.change)) : 'First test day.'}${note ? ` ${e(note)}` : ''}</td>
      <td>${t.sessions.length}${t.spread ? `<br>spread ${e(fmtValue(t.id, t.spread.typical))}` : ''}</td></tr>`;
  }).join('');
  const sides = o.sides.map(s => `<li><b>${e(s.name)}</b>: ${e(s.text)}${s.lower ? ` (lower side: ${e(legWord(s.lower))})` : ''}${s.swapped ? ' The lower side was the other one last time.' : ''}</li>`).join('');
  return `<h4>Results over time</h4><table class="rp"><thead><tr><th>Test</th><th>Latest</th><th>Personal best</th><th>Change since the last test day</th><th>Test days</th></tr></thead><tbody>${rows}</tbody></table>
    ${sides ? `<h4>Left against right</h4><ul>${sides}</ul>` : ''}
    <p class="muted">"Spread" is how much this athlete's own readings differed on days with more than one. A change inside the test's noise is reported as no change yet. ${e(CAMERA_LINE)}</p>`;
}
