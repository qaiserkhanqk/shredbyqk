// A spreadsheet file of the member's own confirmed blood results (five-star roadmap, Longevity gap 8, 25 Dec 2026).
// Pure: no DOM, no network, no clock of its own. The file is built on the phone and handed to the phone's own
// "save file" step by js/bloods-ui.js; the app uploads it nowhere. Switch: `bloodCsv` (js/launch-flags.js, off).
//
// What is in it: one row per confirmed, live result (js/bloods.js usableLog + validEntry), the number and unit as
// printed on the report (js/bloods.js shown), and the range the lab printed, if one was saved. What is NOT in it: any
// reading of a result (no "low", "high", band or direction), the typical ranges kept in the app, values still waiting
// to be checked, both sides of an unsettled conflict, removed or corrected-away values, and anything from another part
// of the app. So the file carries no threshold of ours and needs none.
//
// Format: RFC 4180 CSV (comma separated, CRLF line ends, a field with a comma, quote or line break is quoted and its
// quotes doubled), with a UTF-8 byte-order mark so spreadsheet programs read "µmol/L" correctly. A text cell that starts
// with = + - or @ is prefixed with an apostrophe, so a spreadsheet never runs it as a formula.
import * as B from './bloods.js';

export const CSV_COLUMNS = Object.freeze(['Sample date', 'Sample time', 'Group', 'Test', 'Sign', 'Result', 'Unit', 'Lab range from', 'Lab range to', 'Cycle phase', 'Time of day', 'How it was added', 'Corrected']);
export const CSV_NOTE = 'Made on this phone from results you confirmed. The app sends it nowhere. It holds your numbers and your lab\'s own ranges only: no reading of any result.';

const text = s => { const t = String(s ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, ' ').trim(); return /^[=+\-@]/.test(t) ? `'${t}` : t; };
/** One CSV field. Numbers are written as they are; text is made safe and quoted when it needs to be. */
export function csvCell(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? String(v) : '';
  const t = text(v);
  return /[",\r\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
}
const dayOf = e => (/^\d{4}-\d{2}-\d{2}$/.test(e.drawDate || '') ? e.drawDate : B.dayKey(e.at));

/**
 * The rows of the file as data (also used by tests), oldest sample first, then by group and test name.
 * @returns [{ date, time, group, test, sign, result, unit, from, to, phase, timeOfDay, source, corrected }]
 */
export function csvRows(S) {
  const log = B.usableLog(S?.longevity?.bloods || []).filter(B.validEntry);
  return log.map(e => {
    const m = B.marker(e.id); if (!m) return null;
    const v = B.shown(e), lim = x => (x == null ? '' : B.show(m, v.unit, x));
    return { date: dayOf(e), time: /^\d{2}:\d{2}$/.test(e.drawTime || '') ? e.drawTime : '', group: m.group || '', test: m.name, sign: e.q === '<' || e.q === '>' ? e.q : '',
      result: v.value, unit: v.unit, from: lim(e.lo), to: lim(e.hi),
      phase: e.phase ? (B.PHASES.find(p => p.id === e.phase)?.label || '') : '', timeOfDay: e.time ? (B.TIMES.find(t => t.id === e.time)?.label || '') : '',
      source: e.via === 'report' ? 'Lab report, checked by you' : 'Typed in by you', corrected: e.corrects ? 'yes' : 'no', at: e.at };
  }).filter(Boolean).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0) || a.group.localeCompare(b.group) || a.test.localeCompare(b.test) || a.at - b.at);
}

/**
 * The file. now: only for the file name (the day it was made).
 * @returns null when there is nothing to export, else { name, text, rows: number, mime }
 */
export function bloodsCSV(S, { now = Date.now() } = {}) {
  const rows = csvRows(S); if (!rows.length) return null;
  const line = r => [r.date, r.time, r.group, r.test, r.sign, r.result, r.unit, r.from, r.to, r.phase, r.timeOfDay, r.source, r.corrected].map(csvCell).join(',');
  const body = [CSV_COLUMNS.map(csvCell).join(','), ...rows.map(line)].join('\r\n') + '\r\n';
  return { name: `blood-results-${B.dayKey(now)}.csv`, text: '\ufeff' + body, rows: rows.length, mime: 'text/csv;charset=utf-8' };
}
