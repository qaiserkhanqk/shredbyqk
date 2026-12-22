// Bring-your-own blood report (QK one-phone brief, 22 Dec 2026, §3). Pure logic behind js/bloodimport-ui.js: a report's
// text becomes a DRAFT the person checks row by row; nothing reaches the blood log until it is ticked. Rules:
//   - the original printed snippet stays beside every proposed value, and is saved with the confirmed result (src.line);
//   - a draft survives closing the app (S.longevity.importDraft): text rows only, never the photo or PDF itself;
//   - each collection (sample date and time) is saved as its own blood draw; two draws on one day never merge;
//   - saving the same report again adds nothing (the draw is recognised by its date and matching values);
//   - a different value for the same sample is kept as an unresolved conflict (js/bloods.js), unless the person says the
//     report is a correction;
//   - rows that are not a test the app knows are kept as text for the person to review (S.longevity.otherRows).
// Report text is untrusted: it is matched and shown as text only. No network, no storage, no clock (pass `now`).
// Tests: tests/bloodimport.test.mjs.
import * as B from './bloods.js';
import { readSections } from './bloodread.js';

export const DRAFT_V = 1;
const hash = s => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(36); };
const txt = (s, n = 160) => String(s ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, n);
export const UNCERTAIN_WORDS = Object.freeze({
  'decimal-comma': 'Printed with a comma. Check the decimal point.',
  'wrapped-line': 'The value was on the next line. Check it belongs to this test.',
  'unit-not-beside-value': 'The unit was not printed beside the value. Check the unit.',
  'no-lab-range': 'No lab range found on this line. Add it if your report prints one.',
  'no-unit': 'No unit printed. Pick the unit from your report.',
  'date-not-collection': 'This is not marked as the sample date on the report. Check the day the blood was taken.',
  'no-date': 'No date found. Pick the day the blood was taken.',
  'conflict': 'This test is printed twice with different values. Tick only the right one.',
  'serious': 'This value would need urgent attention. Check it carefully against your report.',
});

const rowOf = (h, n) => ({ rid: 'r' + n, id: h.id, name: h.name, line: txt(h.line), rawValue: txt(h.rawValue ?? h.value, 24), value: String(h.value), unit: h.unit || '', q: h.q || '',
  labLow: h.labLow != null ? String(h.labLow) : '', labHigh: h.labHigh != null ? String(h.labHigh) : '', uncertain: [...(h.uncertain || [])], ok: false });

/** Lines of text from a report → a draft to check. source: 'pdf' | 'photo' | 'paste' | 'scan'. */
export function draftFrom(lines = [], { now = Date.now(), source = 'pdf', pages = 1 } = {}) {
  const s = readSections(lines, now); let n = 0;
  const collections = s.collections.map(c => {
    const rows = c.rows.map(h => { const r = rowOf(h, n++); if (c.conflicts.includes(h.id)) r.uncertain.push('conflict'); return r; });
    for (const x of c.needUnit) rows.push({ ...rowOf({ ...x, uncertain: ['no-unit'] }, n++), unit: '' });
    return { key: c.key, date: c.date || '', time: c.time || '', dateKind: c.dateKind, dateLine: txt(c.dateLine, 90), specimen: txt(c.specimen, 40), corrected: !!c.corrected, isCorrection: false, oneDraw: false,
      dateWhy: !c.date ? 'no-date' : c.dateKind !== 'collected' ? 'date-not-collection' : '', rows, unreadable: c.unreadable.slice(0, 40) };
  });
  return { v: DRAFT_V, id: 'imp-' + hash(lines.join('\n') + now), source, pages, createdAt: now, patient: s.patient ? { name: txt(s.patient.name, 60), line: txt(s.patient.line) } : null, memberOk: false,
    collections, other: s.other.slice(0, 200).map(o => ({ line: txt(o.line), key: o.key, ...(o.name ? { name: o.name } : {}) })), lines: s.lines };
}
/** An empty draft for typing a report in by hand (side-by-side with the picture, which is never stored). */
export function emptyDraft({ now = Date.now(), source = 'manual', date = '' } = {}) {
  return { v: DRAFT_V, id: 'imp-' + hash('manual' + now), source, pages: 1, createdAt: now, patient: null, memberOk: true,
    collections: [{ key: date + '|', date, time: '', dateKind: 'typed', dateLine: '', specimen: '', corrected: false, isCorrection: false, oneDraw: false, dateWhy: date ? '' : 'no-date', rows: [], unreadable: [] }], other: [], lines: 0 };
}
export function addRow(draft, ci, { id, value = '', unit = '', q = '', labLow = '', labHigh = '' } = {}) {
  const c = draft.collections[ci], m = B.marker(id); if (!c || !m) return null;
  const n = draft.collections.reduce((t, x) => t + x.rows.length, 0) + (draft.seq = (draft.seq || 0) + 1);
  const row = { rid: 'm' + n, id, name: m.name, line: '', rawValue: '', value: String(value), unit: unit || '', q, labLow: String(labLow), labHigh: String(labHigh), uncertain: unit ? [] : ['no-unit'], ok: false, manual: true };
  c.rows.push(row); return row;
}
const validDay = d => /^\d{4}-\d{2}-\d{2}$/.test(d || '');
/** When a collection was taken, on this phone's clock: the printed time, else midday. */
export function atOf(col) { const t = /^\d{2}:\d{2}$/.test(col.time || '') ? col.time : '12:00'; return validDay(col.date) ? new Date(`${col.date}T${t}`).getTime() : NaN; }

/** One row checked against js/bloods.js (unit required, plausible value, sensible range). { ok, entry } or { ok: false, error }. */
export function rowCheck(row, col, now = Date.now()) {
  const at = atOf(col); if (!Number.isFinite(at)) return { ok: false, error: 'Pick the day the blood was taken.' };
  if (at > now + 864e5) return { ok: false, error: 'The sample date is in the future.' };
  const r = B.readResult({ id: row.id, value: String(row.value).trim().replace(/^(\d+),(\d{1,2})$/, '$1.$2'), unit: row.unit, labLow: row.labLow, labHigh: row.labHigh, at });
  if (!r.ok) return r;
  if (['<', '>', '<=', '>='].includes(row.q)) r.entry.q = row.q;
  return r;
}
/** Would this draft row be an urgent result if it is right? (Existing js/bloods.js thresholds; nothing new.) */
export function rowSerious(row, col, sex, now = Date.now()) { const r = rowCheck(row, col, now); return !!r.ok && B.assess(r.entry, sex).level === 'urgent'; }

/** Draft rows not yet confirmed, as unconfirmed records for the safety check (js/bloods.js safetyAlerts → 'verify'). */
export function pendingEntries(draft, now = Date.now()) {
  const out = [];
  for (const c of draft?.collections || []) for (const row of c.rows) { if (row.ok) continue; const r = rowCheck(row, c, now); if (r.ok) out.push({ ...r.entry, via: 'report', confirmed: false, draft: draft.id }); }
  return out;
}

/** The draw this collection belongs to: an existing draw on that day whose shared tests all agree (the same report
 *  again, or another page of it), else a new id made from the date, time and values (the same on every phone). */
export function drawFor(log = [], col, entries = []) {
  const day = B.dayKey(atOf(col)), live = log.filter(e => B.isLive(e) && e.draw && B.dayKey(e.at) === day);
  const same = (a, b) => Math.abs(a.si - b.si) <= Math.max(0.01, Math.abs(b.si) * 0.005) && (a.q || '') === (b.q || '');
  for (const d of [...new Set(live.map(e => e.draw))]) {
    const theirs = live.filter(e => e.draw === d), shared = entries.filter(e => theirs.some(t => t.id === e.id));
    if (shared.length && shared.every(e => theirs.some(t => t.id === e.id && same(t, e)))) return { draw: d, known: true };
    // Same day, same printed time, different value: the same sample printed differently → same draw, so it conflicts.
    if (shared.length && col.time && theirs.some(t => t.drawTime === col.time)) return { draw: d, known: true };
    if (shared.length && !col.time && !theirs.some(t => t.drawTime) && [...new Set(live.map(e => e.draw))].length === 1 && !col.second) return { draw: d, known: true };
  }
  const sig = entries.map(e => `${e.id}:${Math.round(e.si * 1000) / 1000}${e.q || ''}`).sort().join(',');
  return { draw: `r${col.date.replace(/-/g, '')}${(col.time || '').replace(':', '')}-${hash(col.date + '|' + (col.time || '') + '|' + sig)}`, known: false };
}

/**
 * What saving this draft would do. Nothing is changed. problems: plain sentences that block saving.
 * @returns {{ ok, problems: string[], entries, log, added, same, updated, conflicts, draws: [{ draw, date, n, known }], fp }}
 */
export function planSave(log = [], draft, { now = Date.now(), profileName = '' } = {}) {
  const problems = [], all = [], draws = [];
  if (!draft || draft.v !== DRAFT_V) return { ok: false, problems: ['Nothing to save.'], entries: [], log, added: 0, same: 0, updated: 0, conflicts: 0, draws, fp: '' };
  if (draft.patient?.name && !draft.memberOk && !sameName(draft.patient.name, profileName)) problems.push('Confirm this report is yours.');
  let out = log.slice(), added = 0, same = 0, updated = 0, conflicts = 0, ticked = 0;
  for (const c of draft.collections) {
    const rows = c.rows.filter(r => r.ok); if (!rows.length) continue;
    ticked += rows.length;
    if (!validDay(c.date)) { problems.push('Pick the day the blood was taken.'); continue; }
    const es = [];
    for (const row of rows) { const r = rowCheck(row, c, now); if (!r.ok) { problems.push(`${row.name}: ${r.error}`); continue; } es.push({ row, entry: r.entry }); }
    for (const id of new Set(es.map(x => x.row.id))) if (new Set(es.filter(x => x.row.id === id).map(x => `${x.entry.si}|${x.entry.q || ''}`)).size > 1) problems.push(`${B.marker(id).name} is ticked twice with different values. Keep only the one on your report.`);
    if (problems.length) continue;
    const d = drawFor(out, c, es.map(x => x.entry)), fp = draft.id;
    const entries = es.map(({ row, entry }) => ({ ...entry, via: row.manual ? 'typed' : 'report', confirmed: true, draw: d.draw, drawDate: c.date, ...(c.time ? { drawTime: c.time } : {}), drawConfirmed: c.oneDraw === true,
      ...(c.specimen ? { specimen: c.specimen } : {}), src: { ...(row.line ? { line: row.line } : {}), ...(row.rawValue ? { raw: row.rawValue } : {}), report: fp } }));
    const mg = B.mergeResults(out, entries, { correct: c.isCorrection === true, now });
    out = mg.log; added += mg.added; same += mg.same; updated += mg.updated; conflicts += mg.conflicts;
    all.push(...entries); draws.push({ draw: d.draw, date: c.date, time: c.time || '', n: entries.length, known: d.known });
  }
  if (!ticked) problems.push('Tick each result that matches your report first.');
  return { ok: !problems.length, problems: [...new Set(problems)], entries: all, log: out, added, same, updated, conflicts, draws, fp: draft.id };
}
// A printed name counts as the member's own only when the profile holds a full name (two words or more) and every word
// of it is printed on the report. A first name alone is shared by too many relatives: then the person is asked.
const sameName = (a, b) => { const n = s => String(s || '').toLowerCase().replace(/[^a-z ]/g, ' ').split(/\s+/).filter(w => w.length > 1); const x = n(a), y = n(b); return y.length >= 2 && y.every(w => x.includes(w)); };
export const nameMatches = sameName;

/** Save a checked draft into the app state. Returns the planSave summary; on problems nothing is changed. */
export function applySave(S, draft, { now = Date.now() } = {}) {
  const lg = (S.longevity ||= {}); lg.bloods ||= [];
  const plan = planSave(lg.bloods, draft, { now, profileName: S.profile?.name });
  if (!plan.ok) return plan;
  lg.bloods = plan.log;
  (lg.reports ||= []).push({ at: Number.isFinite(atOf(draft.collections[0])) ? atOf(draft.collections[0]) : now, savedAt: now, pages: draft.pages, n: plan.entries.length, added: plan.added, source: draft.source, draws: plan.draws.map(d => d.draw), import: draft.id });
  // Rows the app does not recognise: kept as text with their sample date, shown under "Other results". Never scored.
  const seen = new Set((lg.otherRows ||= []).map(o => `${o.date}|${o.line}`));
  for (const o of draft.other) { const c = draft.collections.find(x => x.key === o.key) || draft.collections[0]; const k = `${c?.date || ''}|${o.line}`; if (!seen.has(k)) { seen.add(k); lg.otherRows.push({ line: o.line, date: c?.date || '', savedAt: now, import: draft.id }); } }
  lg.otherRows = lg.otherRows.slice(-400);
  lg.lastReportAt = now; lg.importDraft = null;
  return plan;
}
/** Keep or drop the working draft (text rows only). The original document is never part of it. */
export function keepDraft(S, draft) { (S.longevity ||= {}).importDraft = draft ? JSON.parse(JSON.stringify(draft)) : null; }
export const savedDraft = S => (S?.longevity?.importDraft?.v === DRAFT_V ? S.longevity.importDraft : null);
/** How much of the draft is still to check. */
export function progress(draft) {
  const rows = (draft?.collections || []).flatMap(c => c.rows);
  return { total: rows.length, ticked: rows.filter(r => r.ok).length, uncertain: rows.filter(r => !r.ok && r.uncertain.some(u => u !== 'no-lab-range')).length, collections: (draft?.collections || []).length, other: (draft?.other || []).length };
}
