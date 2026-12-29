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
import { readSections, samePerson } from './bloodread.js';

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
  'confirm-date': 'Check the day the blood was taken.',
  'no-date': 'No date found. Pick the day the blood was taken.',
  'conflict': 'This test is printed twice with different values. Tick only the right one.',
  'check-year': 'The year is printed with two digits and reads as some years ago. If the edge of the page was cut off it may be wrong. Check the year.',
  'printed-twice': 'Your report prints this test twice with different values. Tap the one that is your result. If you are not sure, leave it and ask your lab.',
  'pick-value': 'The report prints more than one number here and no heading says which is the result. Pick the one printed as your result.',
  'previous-column': 'The report also prints a previous value. It has no date here, so it is not saved as a result.',
  'one-value-two-columns': 'The table has a previous and a current column but only one number is printed. Check it is in the current column.',
  'date-column': 'The date comes from the heading of this column. Check it.',
  'pick-date': 'The table has a column for each visit but only one number is printed. Pick the visit it belongs to.',
  'serious': 'This value would need urgent attention. Check it carefully against your report.',
  'range-by-sex': 'Your report prints one range for men and one for women. Add your sex in your profile, or type the range that is yours.',
  'range-from-bands': 'Your report prints several bands. The app took the one your lab labels as normal. Check it against your report.',
  'range-bands': 'Your report prints several bands, not one range. Type the range your lab calls normal, or leave it empty.',
  'lakh': 'Printed in lakh. The app converted it: 1 lakh is 100 thousand. Check the number and the range.',
});

// A row keeps what ties its value to the page: the printed line, the column heading and column name, and any previous
// value printed beside it (context only: it has no date here, so it is never saved as a result). A row with `choices`
// has no value yet: the report printed more than one number and nothing says which is the result (pickValue).
const rowOf = (h, n) => ({ ...(h.page != null ? { page: h.page } : {}), rid: 'r' + n, id: h.id, name: h.name, line: txt(h.line), rawValue: txt(h.rawValue ?? h.value ?? '', 24), value: h.value == null ? '' : String(h.value), unit: h.unit || '', q: h.q || '',
  labLow: h.labLow != null ? String(h.labLow) : '', labHigh: h.labHigh != null ? String(h.labHigh) : '', uncertain: [...(h.uncertain || [])], ok: false,
  ...(h.column ? { column: { header: txt(h.column.header, 140), name: txt(h.column.name, 40), index: h.column.index } } : {}),
  ...(h.previous ? { previous: { value: h.previous.value, raw: txt(h.previous.raw, 24), column: txt(h.previous.column, 40), date: null } } : {}),
  ...(h.also ? { also: h.also.slice(0, 3).map(a => ({ value: a.value, unit: txt(a.unit, 16), raw: txt(a.raw, 24), line: txt(a.line) })) } : {}),
  ...(h.choices ? { choices: h.choices.slice(0, 6).map(c => ({ value: c.value, raw: txt(c.raw, 24) })) } : {}) });
// 22 Dec 2026 (QK, first run on his iPhone): a test printed twice with different values used to be two rows, each with a
// tick box, and he could not tell what to do. It is now ONE row with no value: he taps the printed value that is his
// result. Each choice keeps its own printed line, unit and range. Nothing is chosen for him.
function twiceRow(rows) {
  const [a] = rows, pick = r => ({ value: r.value, raw: r.rawValue || r.value, unit: r.unit, q: r.q, line: r.line, labLow: r.labLow, labHigh: r.labHigh, ...(r.page != null ? { page: r.page } : {}), ...(r.column ? { column: r.column } : {}), ...(r.also ? { also: r.also } : {}) });
  return { rid: a.rid, id: a.id, name: a.name, line: '', rawValue: '', value: '', unit: a.unit, q: '', labLow: '', labHigh: '', ok: false, twice: true,
    uncertain: ['pick-value'], choices: rows.slice(0, 6).map(pick) };
}
/** The member picks which printed number is the result (one tap; nothing is retyped). */
export function pickValue(draft, rid, i) {
  const row = (draft?.collections || []).flatMap(c => c.rows).find(r => r.rid === rid), c = row?.choices?.[i]; if (!c) return false;
  row.value = String(c.value); row.rawValue = c.raw; row.picked = i; row.uncertain = row.uncertain.filter(u => u !== 'pick-value');
  if (row.twice) { for (const k of ['unit', 'q', 'line', 'labLow', 'labHigh']) row[k] = c[k] ?? ''; for (const k of ['page', 'column', 'also']) { if (c[k] != null) row[k] = c[k]; else delete row[k]; }
    if (row.labLow === '' && row.labHigh === '') row.uncertain.push('no-lab-range'); }
  return true;
}
/** The member picks which dated column a held collection belongs to. */
export function pickDate(draft, ci, date) {
  const c = draft?.collections?.[ci]; if (!c || !(c.dateChoices || []).some(d => d.date === date)) return false;
  c.date = date; c.dateWhy = ''; c.dateKind = 'collected'; for (const r of c.rows) r.uncertain = r.uncertain.filter(u => u !== 'pick-date'); return true;
}

/** Lines of text from a report → a draft to check. source: 'pdf' | 'photo' | 'paste' | 'scan'. */
export function draftFrom(lines = [], { now = Date.now(), source = 'pdf', pages = 1, pageOf = null, sex = null } = {}) {
  const s = readSections(lines, now, { pageOf, sex }); let n = 0;
  const collections = s.collections.map(c => {
    const read = c.rows.map(h => rowOf(h, n++)), rows = [];
    for (const r of read) { if (!c.conflicts.includes(r.id) || r.value === '') { rows.push(r); continue; }
      if (rows.some(x => x.twice && x.id === r.id)) continue;
      rows.push(twiceRow(read.filter(x => x.id === r.id && x.value !== ''))); }
    for (const x of c.needUnit) rows.push({ ...rowOf({ ...x, uncertain: ['no-unit'] }, n++), unit: '' });
    return { key: c.key, date: c.date || '', time: c.time || '', dateKind: c.dateKind, dateLine: txt(c.dateLine, 90), specimen: txt(c.specimen, 40), corrected: !!c.corrected, isCorrection: false, oneDraw: false,
      // A two-digit year that lands more than two years back ("10 Dec 20") may be an old report or a date cut off at the
      // edge of the page: the app does not decide, she confirms or changes it. [J] two years: QK to confirm.
      dateWhy: !c.date ? 'no-date' : c.shortYear && now - Date.parse(`${c.date}T12:00:00`) > 2 * 365 * 864e5 ? 'check-year' : c.dateKind !== 'collected' ? 'date-not-collection' : '',
      ...(c.dateChoices ? { dateChoices: c.dateChoices } : {}), ...(c.member ? { member: txt(c.member, 60) } : {}), rows, unreadable: c.unreadable.slice(0, 40) };
  });
  return { v: DRAFT_V, id: 'imp-' + hash(lines.join('\n') + now), source, pages, createdAt: now, patient: s.patient ? { name: txt(s.patient.name, 60), line: txt(s.patient.line) } : null, memberOk: false,
    ...(s.members?.length > 1 ? { members: s.members.map(m => ({ name: txt(m.name, 60), line: txt(m.line), pages: m.pages })) } : {}),
    collections, other: s.other.slice(0, 200).map(o => ({ line: txt(o.line), key: o.key, ...(o.name ? { name: o.name } : {}), ...(o.member ? { member: txt(o.member, 60) } : {}) })), lines: s.lines };
}
/**
 * One file, more than one person (Edition 2 §4A step 6). A sample is hers when its printed name matches the full name
 * on her profile, or when she has said so herself (claimMember). Every other sample is set aside: it cannot be saved,
 * whatever is ticked, and nothing from it is kept in her record.
 * @returns {{ ci, member, rows, pages: number[] }[]} the samples set aside
 */
export function setAside(draft, profileName = '') {
  if (!(draft?.members?.length > 1)) return [];
  const mine = n => sameName(n, profileName) || (draft.mine || []).some(m => m === n || (!/\(record /.test(m + n) && samePerson(m, n))); // two people told apart by record number: only the one she picked
  return draft.collections.map((c, ci) => ({ ci, own: !!c.signup && !c.member, member: c.member || '', rows: c.rows.length, pages: [...new Set(c.rows.map(r => r.page).filter(p => p != null))].sort((a, b) => a - b) })).filter(x => !x.own && !mine(x.member)); // own: read or typed at sign-up as hers
}
/** She says a printed name is hers (her own tap; one name at a time). */
export function claimMember(draft, name) { if (!(draft?.members || []).some(m => m.name === name)) return false; draft.mine = [...new Set([...(draft.mine || []), name])]; return true; }
export function unclaimMember(draft, name) { draft.mine = (draft.mine || []).filter(m => m !== name); return true; }
/** She confirms a date the app flagged (check-year). */
export function confirmDate(draft, ci) { const c = draft?.collections?.[ci]; if (!c || c.dateWhy !== 'check-year') return false; c.dateWhy = ''; c.dateOk = true; return true; }
/** An empty draft for typing a report in by hand (side-by-side with the picture, which is never stored). */
export function emptyDraft({ now = Date.now(), source = 'manual', date = '' } = {}) {
  return { v: DRAFT_V, id: 'imp-' + hash('manual' + now), source, pages: 1, createdAt: now, patient: null, memberOk: true,
    collections: [{ key: date + '|', date, time: '', dateKind: 'typed', dateLine: '', specimen: '', corrected: false, isCorrection: false, oneDraw: false, dateWhy: date ? '' : 'no-date', rows: [], unreadable: [] }], other: [], lines: 0 };
}
export function addRow(draft, ci, { id, value = '', unit = '', q = '', labLow = '', labHigh = '' } = {}) {
  const c = draft.collections[ci], m = B.marker(id); if (!c || !m) return null;
  const taken = draft.collections.flatMap(x => x.rows).map(r => +String(r.rid).slice(1) || 0), n = draft.seq = Math.max(draft.seq || 0, ...taken) + 1; // never a number another row has or had
  const row = { rid: 'm' + n, id, name: m.name, line: '', rawValue: '', value: String(value), unit: unit || '', q, labLow: String(labLow), labHigh: String(labHigh), uncertain: unit ? [] : ['no-unit'], ok: false, manual: true };
  c.rows.push(row); return row;
}
/**
 * 26 Dec 2026 (launch audit E01): a report with no name printed on it (or none the app could read) says nothing about
 * whose it is. She has to say it is hers (draft.ownerSaid, her own tick) before anything from it is saved. Ticking the
 * values is a separate check and never counts as this answer. Results she types with no report open are her own entry.
 */
export function ownerNeeded(draft) {
  if (!draft || draft.members?.length > 1 || draft.patient?.name || draft.ownerSaid === true) return false;
  return draft.source !== 'manual' || (draft.collections || []).some(c => c.rows.some(r => !r.manual));
}
/** Two printed times can be one sample: the same, or one of them missing. */
const timesFit = (a, b) => !a || !b || a === b;
const { sameNumber } = B;
const validDay = d => /^\d{4}-\d{2}-\d{2}$/.test(d || '');
/** When a collection was taken, on this phone's clock: the printed time, else midday. */
export function atOf(col) { const t = /^\d{2}:\d{2}$/.test(col.time || '') ? col.time : '12:00'; return validDay(col.date) ? new Date(`${col.date}T${t}`).getTime() : NaN; }

/** One row checked against js/bloods.js (unit required, plausible value, sensible range). { ok, entry } or { ok: false, error }. */
export function rowCheck(row, col, now = Date.now()) {
  const at = atOf(col); if (!Number.isFinite(at)) return { ok: false, error: 'Pick the day the blood was taken.' };
  const r = B.readResult({ id: row.id, value: String(row.value).trim().replace(/^(\d+),(\d{1,2})$/, '$1.$2'), unit: row.unit, labLow: row.labLow, labHigh: row.labHigh, at, now });
  if (!r.ok) return r;
  if (['<', '>', '<=', '>='].includes(row.q)) r.entry.q = row.q;
  return r;
}
/** Would this draft row be an urgent result if it is right? (Existing js/bloods.js thresholds; nothing new.) */
export function rowSerious(row, col, sex, now = Date.now()) { return printed(row).some(x => { const r = rowCheck(x, col, now); return !!r.ok && B.assess(r.entry, sex).level === 'urgent'; }); }

/* ---------- Upload once and it saves (QK, 28 Dec 2026: "way too many steps. Just upload it and then it should be done") ---------- */
// What the app read clearly is saved without a tick, marked `auto` and never "confirmed by you". It stops only for what
// it cannot know: whose report it is, the day, a number it is not sure of, or a value that would need urgent care.
// Notes that say something about the RANGE or an extra column leave the result itself clear. [J]
const CLEAR_NOTES = new Set(['no-lab-range', 'previous-column', 'range-by-sex', 'range-bands', 'range-from-bands']);
const FLOOR = { ldl: 0.5, nonhdl: 0.7 }; // [J] mmol/L: lower than this is not a believable result with the point put back (138 mg/dL is not a lost 13.8)
const COUNTS = new Set(['wbc', 'neut', 'lymph']); // white cells: a low count is the risk, so a lost point must not need a normal value to be noticed
const FAR = 5; // [J] read from a picture and five times past the range: a lost decimal point looks like this
/** Read from a picture: could a decimal point be lost? Uses the lab's range, else the app's usual one; with neither, a look is needed. */
function pointLost(e, row, sex) {
  const printed = String(row.rawValue || row.value).trim();
  if (/^0\d/.test(printed)) return true; // "002" or "04": nobody prints a result like that, the point was lost
  const r = B.rangeFor(e, sex), hi = r.hi > 0 ? r.hi : null, lo = r.lo > 0 ? r.lo : null; if (hi == null && lo == null) return true;
  if ((hi && e.si > hi * FAR) || (lo && e.si < lo / FAR)) return true;
  if (COUNTS.has(e.id) && hi && e.si > hi && /^\d{1,3}$/.test(printed)) return true; // [J] "21" may be 2.1; "12000" per µL may not
  const least = FLOOR[e.id] ?? B.marker(e.id)?.plausible?.[0] ?? 0, inside = v => v >= least && (!hi || v <= hi) && (!lo || v >= lo); // no point printed, too high, and right once one is put back [J]
  return !!hi && e.si > hi && !/[.,]/.test(printed) && (inside(e.si / 10) || inside(e.si / 100));
}
/** The day is known well enough to save: printed as the sample, received or report date, or confirmed by the member. */
export const dayClear = c => validDay(c?.date) && c.dateWhy !== 'check-year' && (!c.dateWhy || c.dateOk === true || ['received', 'reported'].includes(c.dateKind));
/** The sample with a day the checks can use: its own, or today while the day is still being asked. */
const anyDay = (col, now) => (dayClear(col) ? col : { ...col, date: B.dayKey(now), time: '' });
/** Why a row waits for the member, in plain words; '' when it can be saved as read. */
export function waitsFor(row, col, { sex = null, now = Date.now(), ocr = false } = {}) {
  const note = (row.uncertain || []).find(u => !CLEAR_NOTES.has(u)), r = rowCheck(row, anyDay(col, now), now);
  if (note) return (note === 'pick-value' && row.twice ? UNCERTAIN_WORDS['printed-twice'] : UNCERTAIN_WORDS[note] || 'Check this against your report.') + (rowSerious(row, anyDay(col, now), sex, now) ? ` ${UNCERTAIN_WORDS.serious}` : '');
  if (!r.ok) return r.error || 'Check this against your report.';
  if (B.assess(r.entry, sex).level === 'urgent') return UNCERTAIN_WORDS.serious;
  if (ocr && pointLost(r.entry, row, sex)) return 'Check the decimal point.';
  return row.kept ? 'Check this against your report.' : ''; // kept: she kept the urgent result this one would have changed (js/blood-guard.js)
}
/** Whose report: 'mine' (nothing to ask), 'name' (another name printed), 'none' (no name read), 'many' (several people). */
export function ownerAsk(draft, S) {
  const names = [S?.profile?.name, ...(S?.longevity?.reportNames || [])], known = n => names.some(x => sameName(n, x));
  if (draft.members?.length > 1) { const hers = draft.members.filter(m => known(m.name)); if (hers.length === 1) claimMember(draft, hers[0].name); return setAside(draft, S?.profile?.name).length < draft.collections.length ? 'mine' : 'many'; }
  if (draft.patient?.name) { if (known(draft.patient.name)) draft.memberOk = true; return draft.memberOk ? 'mine' : 'name'; }
  return ownerNeeded(draft) ? 'none' : 'mine';
}
/** Her "yes, this is me" for a printed name, kept so the next report from the same lab asks nothing. */
export function rememberName(S, name) { if (!name) return []; const lg = (S.longevity ||= {}), all = [...new Set([...(lg.reportNames || []), txt(name, 60)])]; lg.reportNames = all.slice(-5); return all.slice(0, -5); }
/**
 * Save everything that is clear. The rows that wait stay in the draft. Nothing is saved while the owner is not known,
 * or when the report disagrees with a result already saved for the same sample ('differs': the full check opens).
 * @returns {{ state: 'owner'|'differs'|'saved'|'waiting', n, plan }}
 */
export function saveClear(S, draft, { now = Date.now(), sex = null } = {}) {
  if (ownerAsk(draft, S) !== 'mine') return { state: 'owner', n: 0 };
  const out = new Set(setAside(draft, S.profile?.name).map(x => x.ci));
  draft.collections.forEach((c, ci) => { for (const r of c.rows) {
    // An urgent number is always looked at once as that number: picking a value or fixing its unit does not skip it.
    const shown = `${r.q || ''}${r.value}|${r.unit}`, urgent = rowSerious(r, anyDay(c, now), sex, now);
    if (r.yes && urgent && r.look !== shown) r.yes = false;
    if (urgent) r.look = shown;
    if (r.yes) { r.ok = dayClear(c); continue; } r.ok = r.auto = !out.has(ci) && dayClear(c) && !waitsFor(r, c, { sex, now, ocr: draft.ocr }); } });
  // Already saved, same day, same number: the saved one stays (it may be confirmed, or reviewed by a clinician).
  let had = 0; const live = (S.longevity?.bloods || []).filter(B.isLive), dayOf = c => B.dayKey(atOf(c));
  for (const c of draft.collections) c.rows = c.rows.filter(r => { if (!r.ok || c.second) return true; const e = rowCheck(r, c, now).entry, old = live.find(x => x.id === r.id && B.sampleDay(x) === dayOf(c) && timesFit(x.drawTime, c.time) && sameNumber(x, e));
    if (!old || (old.lo == null && old.hi == null && (e.lo != null || e.hi != null))) return true; // it brings the lab range the saved one lacks
    had++; (c.had ||= []).push(r); if (old.draw) c.draw ||= old.draw; return false; });
  // Another value for a test already saved that day, in ANY sample whose time fits: asked about, never saved beside it.
  let clash = false;
  for (const c of draft.collections) if (!c.second && !c.isCorrection) for (const r of c.rows) { if (!r.ok) continue; const e = rowCheck(r, c, now).entry, old = live.find(x => x.id === r.id && B.sampleDay(x) === dayOf(c) && timesFit(x.drawTime, c.time) && !sameNumber(x, e)); if (old) { clash = true; if (old.draw) c.draw = old.draw; } }
  if (!draft.collections.some(c => c.rows.some(r => r.ok))) return had ? { state: 'saved', n: 0, plan: null } : { state: 'waiting', n: 0 };
  const look = planSave(S.longevity?.bloods || [], draft, { now, profileName: S.profile?.name });
  if (clash || !look.ok || look.conflicts || look.matches.some(m => m.different && !m.decided)) { for (const c of draft.collections) { c.rows = [...(c.had || []), ...c.rows]; delete c.had; /* a second sample needs its matching results too */ for (const r of c.rows) { r.ok = false; delete r.auto; } } return { state: 'differs', n: 0, plan: look }; }
  const was = new Map(live.map(e => [e.resultId, e])), kept = draft.collections.map(c => c.rows.filter(r => r.ok)), plan = applySave(S, draft, { now });
  draft.clash = null;
  // What this upload replaced is kept with it, so Undo can put it back. A confirmation of the same number carries over.
  const rep = S.longevity.reports.find(r => r.import === draft.id), out1 = S.longevity.bloods.filter(e => e.superseded && was.has(e.resultId)).map(e => e.resultId), swapped = S.longevity.bloods.filter(e => B.isLive(e) && e.src?.report === draft.id && was.has(e.resultId) && was.get(e.resultId).src?.report !== draft.id);
  if (out1.length) rep.corrected = [...(rep.corrected || []), ...out1]; // results this report corrected
  for (const e of swapped) { const old = was.get(e.resultId); (rep.replaced ||= []).push(JSON.parse(JSON.stringify(old))); if (e.auto && old.confirmed === true) { delete e.auto; e.confirmed = true; } }
  if (draft.claimed && plan.added + plan.updated && !(S.longevity.reportNames || []).includes(draft.claimed)) { rep.forgot = rememberName(S, draft.claimed); rep.claimed = draft.claimed; }
  draft.collections.forEach((c, i) => { if (!kept[i].length) return; const d = plan.draws.find(x => x.date === c.date && x.time === (c.time || '')); if (d) { c.draw = d.draw; if (!d.known) c.own = d.draw; } // own: a sample only this report made
     c.rows = c.rows.filter(r => !kept[i].includes(r)); });
  return { state: 'saved', n: plan.added + plan.updated, plan };
}
/** Take one upload back: every live result it added. Marked as removed, like any other removal (js/bloods.js). */
export function undoImport(S, id) {
  const lg = S.longevity || {}, rep = (lg.reports || []).find(r => r.import === id), back = new Map((rep?.replaced || []).map(e => [e.resultId, e])), mine = (lg.bloods || []).filter(e => B.isLive(e) && e.src?.report === id);
  const byId = id => lg.bloods.find(x => x.resultId === id);
  let kept = 0; const standing = []; // what her kept numbers replaced: not brought back beside them
  // Changed by hand: an edit keeps the printed line it came from; a second line of the report that corrects the first does not.
  const byHand = e => { let root = e; const seen = new Set([e]); for (let p; (p = root.correctsId && byId(root.correctsId)) && !seen.has(p) && p.src?.report === id && JSON.stringify(p.src) === JSON.stringify(e.src); root = p) seen.add(p); return e.value !== root.value ? root : null; };
  for (const e of mine) {
    const root = B.assess(e).level === 'urgent' && byHand(e);
    if (root) { standing.push(root); const { src, auto, ...own } = e; lg.bloods[lg.bloods.indexOf(e)] = { ...own, via: 'typed' }; kept++; continue; } // corrected by hand to an urgent number: hers stays
    let was = e; const seen = new Set(); // edited since: go back along its corrections to the one this upload replaced
    while (was && !back.has(was.resultId) && !seen.has(was)) { seen.add(was); was = was.correctsId ? byId(was.correctsId) : null; }
    const old = was && back.get(was.resultId);
    if (was !== e || !old) B.removeResult(lg.bloods, e.resultId);
    if (old) lg.bloods[lg.bloods.indexOf(was)] = old;
  }
  for (const id of rep?.corrected || []) { const e = byId(id); if (e?.superseded && !standing.some(r => r.id === e.id && (r.correctsId === e.resultId || (B.sameSpecimen(r, e) && !lg.bloods.some(x => x !== r && x.src?.report === rep.import && x.correctsId === e.resultId && x.id === e.id))))) { delete e.superseded; delete e.supersededWhy; } }
  if (rep?.claimed) lg.reportNames = [...(rep.forgot || []), ...(lg.reportNames || [])].filter(n => n !== rep.claimed); // a wrong "it's mine" is forgotten with it
  lg.reports = (lg.reports || []).filter(r => r.import !== id); lg.otherRows = (lg.otherRows || []).filter(o => o.import !== id); lg.lastReportAt = lg.reports.at(-1)?.savedAt || null; return mine.length - kept;
}
/** Does anything this upload saved still stand (not deleted, not replaced)? */
export const importLive = (S, id) => (S?.longevity?.bloods || []).some(e => B.isLive(e) && e.src?.report === id);

/** Every value a report holds that is not saved yet, as unconfirmed records for the safety check (js/bloods.js safetyAlerts → 'verify').
 *  30 Dec 2026: a value keeps its warning until it is SAVED, or she is shown it by name and drops it (js/blood-guard.js). So a
 *  tick does not end it, a day that cannot be used does not, and a test printed with two numbers counts with both. */
// 23 Dec 2026 (journey 14, check 2.8): a page set aside as another person's is not hers, so its rows raise no notice
// on her screens while the draft is open. With no profile name given, every row is read as before.
export function pendingEntries(draft, now = Date.now(), { profileName = null } = {}) {
  // Only once one page is known to be hers: while she has not said which name is hers, every page may be, so every
  // unconfirmed urgent value still asks to be checked (the cautious side).
  let aside = profileName == null ? new Set() : new Set(setAside(draft, profileName).map(x => x.ci));
  if (aside.size >= (draft?.collections || []).length) aside = new Set();
  const out = [], today = c => ({ ...c, date: B.dayKey(now), time: '' });
  for (const [ci, c] of (draft?.collections || []).entries()) for (const row of c.rows || []) { if (aside.has(ci)) continue;
    for (const x of printed(row)) { const dated = validDay(c.date) ? rowCheck(x, c, now) : { ok: false }, r = dated.ok ? dated : rowCheck(x, today(c), now); // no usable day yet: an urgent value still asks to be checked
      if (r.ok) out.push({ ...r.entry, via: 'report', confirmed: false, draft: draft.id, rid: row.rid, ...(dated.ok ? { drawDate: c.date } : {}), ...(row.ok || row.manual ? { unsaved: true } : {}) }); } }
  return out;
}
/** The numbers a row stands for: its own, or every one printed while she has not said which is hers. */
const printed = row => (row.choices?.length && (row.uncertain || []).includes('pick-value') ? row.choices.map(c => ({ ...row, value: String(c.value), unit: c.unit || row.unit, q: c.q || '' })) : [row]);

/** The draw this collection belongs to: an existing draw on that day whose shared tests all agree (the same report
 *  again, or another page of it), else a new id made from the date, time and values (the same on every phone). */
export function drawFor(log = [], col, entries = []) {
  const day = B.dayKey(atOf(col)), live = log.filter(e => B.isLive(e) && e.draw && B.sampleDay(e) === day);
  const same = sameNumber, draws = [...new Set(live.map(e => e.draw))];
  for (const d of draws) { // the draw that agrees on every shared test comes first
    const theirs = live.filter(e => e.draw === d), shared = entries.filter(e => theirs.some(t => t.id === e.id));
    if (shared.length && shared.every(e => theirs.some(t => t.id === e.id && same(t, e)))) return { draw: d, known: true };
  }
  for (const d of draws) {
    const theirs = live.filter(e => e.draw === d), shared = entries.filter(e => theirs.some(t => t.id === e.id));
    // Same day, same printed time, different value: the same sample printed differently → same draw, so it conflicts.
    if (shared.length && !col.second && col.time && theirs.some(t => t.drawTime === col.time)) return { draw: d, known: true };
    // 28 Dec 2026: a time printed on only one of the two proves nothing either way, so the member is asked (a second sample, or a correction).
    if (shared.length && !col.second && theirs.every(t => timesFit(t.drawTime, col.time))) return { draw: d, known: true };
  }
  const sig = entries.map(e => `${e.id}:${Math.round(e.si * 1000) / 1000}${e.q || ''}`).sort().join(',');
  return { draw: `r${col.date.replace(/-/g, '')}${(col.time || '').replace(':', '')}-${hash(col.date + '|' + (col.time || '') + '|' + sig)}`, known: false };
}

/**
 * What saving this draft would do. Nothing is changed. problems: plain sentences that block saving.
 * @returns {{ ok, problems: string[], entries, log, added, same, updated, conflicts, draws: [{ draw, date, n, known }], fp }}
 */
export function planSave(log = [], draft, { now = Date.now(), profileName = '' } = {}) {
  const problems = [], all = [], draws = [], matches = [];
  if (!draft || draft.v !== DRAFT_V) return { ok: false, problems: ['Nothing to save.'], entries: [], log, added: 0, same: 0, updated: 0, conflicts: 0, draws, matches, fp: '' };
  const multi = draft.members?.length > 1, aside = setAside(draft, profileName), asideCi = new Set(aside.map(x => x.ci));
  // One name printed: she confirms it is hers. Several names: one tick cannot cover them all; she says which name is hers.
  if (!multi && draft.patient?.name && !draft.memberOk && !sameName(draft.patient.name, profileName)) problems.push('Confirm this report is yours.');
  if (ownerNeeded(draft)) problems.push('Say whether this report is yours: no name could be read on it.');
  if (multi && aside.length === draft.collections.length) problems.push('This file has results for more than one person. Say which name is yours.');
  let out = log.slice(), added = 0, same = 0, updated = 0, conflicts = 0, ticked = 0;
  for (const c of draft.collections) {
    if (asideCi.has(draft.collections.indexOf(c))) continue; // another person's page: never saved
    const rows = c.rows.filter(r => r.ok); if (!rows.length) continue;
    ticked += rows.length;
    if (!validDay(c.date)) { problems.push('Pick the day the blood was taken.'); continue; }
    if (c.dateWhy === 'check-year') { problems.push(`Check the year of the sample date (${c.date.slice(0, 4)}).`); continue; }
    const es = [];
    for (const row of rows) {
      if (row.uncertain.includes('pick-value')) { problems.push(`${row.name}: pick which printed number is your result.`); continue; }
      const r = rowCheck(row, c, now); if (!r.ok) { problems.push(`${row.name}: ${r.error}`); continue; } es.push({ row, entry: r.entry }); }
    for (const id of new Set(es.map(x => x.row.id))) if (new Set(es.filter(x => x.row.id === id).map(x => `${x.entry.si}|${x.entry.q || ''}`)).size > 1) problems.push(`${B.marker(id).name} is ticked twice with different values. Keep only the one on your report.`);
    if (problems.length) continue;
    // A result typed by hand has no sample of its own: once she says this is a different one, it gets one, so they stay apart.
    const loose = e => B.isLive(e) && !e.draw && B.sampleDay(e) === c.date;
    if (c.second) out = out.map(e => (loose(e) ? { ...e, draw: `t${c.date.replace(/-/g, '')}`, drawDate: c.date } : e));
    const mine = c.second ? c.own : c.draw; // "a different sample" never goes into the one it disagrees with
    const d = mine ? { draw: mine, known: true } : drawFor(out, c, es.map(x => x.entry)), fp = draft.id; // c.draw: the rest of this sample is saved already
    // The same id each time this is worked out: an answer given about a row that is not saved yet still fits it on the next redraw.
    const idOf = row => { let id = `u-${fp}-${row.rid}`; while (out.some(x => x?.resultId === id)) id += 'x'; return id; };
    const entries = es.map(({ row, entry }) => ({ ...entry, resultId: idOf(row), via: row.manual ? 'typed' : 'report', ...(row.auto ? { auto: true } : { confirmed: true }), draw: d.draw, drawDate: c.date, ...(c.time ? { drawTime: c.time } : {}), drawConfirmed: c.oneDraw === true,
      ...(c.specimen ? { specimen: c.specimen } : {}), src: { ...(row.line ? { line: row.line } : {}), ...(row.rawValue ? { raw: row.rawValue } : {}), ...(row.also?.length ? { alsoPrinted: row.also.map(a => ({ raw: a.raw, unit: a.unit })) } : {}), ...(row.twice ? { printedTwice: true } : {}), report: fp,
        ...(row.column ? { column: { header: row.column.header, name: row.column.name } } : {}), ...(row.previous ? { printedPrevious: { value: row.previous.value, raw: row.previous.raw, column: row.previous.column } } : {}),
        ...(c.dateLine ? { dateLine: c.dateLine } : {}), ...(row.page != null ? { page: row.page } : {}), ...(row.picked != null ? { pickedBy: 'member' } : {}) } }));
    // What is already saved for this sample (Edition 2, appendix C): the same report again adds nothing; a result that
    // differs from the saved one is shown as a possible match for her to decide, never merged or duplicated quietly.
    let unseen = false; // an answer never replaces an urgent saved result its question did not show (c.seen: what it showed)
    { const theirs = out.filter(e => (d.known && B.isLive(e) && e.draw === d.draw) || loose(e)), found = d.known || entries.some(e => theirs.some(t => t.id === e.id)), close = sameNumber;
      const pairs = entries.map(e => ({ e, old: theirs.filter(t => t.id === e.id) })), identical = pairs.filter(x => x.old.some(t => close(t, x.e))).length, diff = pairs.filter(x => x.old.length && !x.old.some(t => close(t, x.e)));
      unseen = !!c.seen && diff.some(x => x.old.some(t => B.assess(t).level === 'urgent' && !c.seen.includes(t.resultId)));
      const show = e => `${e.q ? e.q + ' ' : ''}${e.value} ${e.unit}`, dayWords = new Date(`${c.date}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
      matches.push({ ci: draft.collections.indexOf(c), date: c.date, time: c.time || '', draw: d.draw, known: found, identical, different: diff.length, diffs: diff.map(x => ({ name: B.marker(x.e.id).name, now: show(x.e), was: x.old.map(show).join(' and ') })), fresh: entries.length - identical - diff.length, ids: diff.flatMap(x => x.old.map(t => t.resultId)),
        decided: c.isCorrection === true && !unseen ? 'correction' : c.second === true ? 'second-sample' : '',
        text: !found ? '' : !diff.length ? `Already saved: ${identical} of ${entries.length} result${entries.length === 1 ? '' : 's'} for ${dayWords} match what you have. Nothing will be added twice.`
          : `You already have results saved for ${dayWords}. This report prints ${diff.map(x => `${B.marker(x.e.id).name} ${show(x.e)} where ${x.old.map(show).join(' and ')} is saved`).join('; ')}. Is this a corrected report, or a different blood sample taken that day?` }); }
    const mg = B.mergeResults(out, entries, { correct: c.isCorrection === true && !unseen, now });
    out = mg.log; added += mg.added; same += mg.same; updated += mg.updated; conflicts += mg.conflicts;
    all.push(...entries); draws.push({ draw: d.draw, date: c.date, time: c.time || '', n: entries.length, known: d.known });
  }
  if (!ticked && !(multi && aside.length === draft.collections.length)) problems.push('Tick each result that matches your report first.');
  return { ok: !problems.length, problems: [...new Set(problems)], entries: all, log: out, added, same, updated, conflicts, draws, matches, setAside: aside, fp: draft.id };
}
// A printed name counts as the member's own only when the profile holds a full name (two words or more) and every word
// of it is printed on the report. A first name alone is shared by too many relatives: then the person is asked.
// 23 Dec 2026 (master brief 12 A, A04 to A08): "every word of the profile name is printed" let the member "Ali Khan" own a
// page printed "Ali Ahmed Khan". The printed name must now hold the same words as the profile name, titles aside; any
// extra or missing word means she is asked to confirm. This only ever asks.
const TITLES = /^(mr|mrs|ms|miss|dr|mst|master|md|bin|bint|binte)$/;
const sameName = (a, b) => { const n = s => [...new Set(String(s || '').toLowerCase().replace(/[^a-z ]/g, ' ').split(/\s+/).filter(w => w.length > 1 && !TITLES.test(w)))].sort(); const x = n(a), y = n(b); return y.length >= 2 && x.length === y.length && y.every((w, i) => w === x[i]); };
export const nameMatches = sameName;

/** Save a checked draft into the app state. Returns the planSave summary; on problems nothing is changed. */
export function applySave(S, draft, { now = Date.now() } = {}) {
  const lg = (S.longevity ||= {}); lg.bloods ||= [];
  const plan = planSave(lg.bloods, draft, { now, profileName: S.profile?.name });
  if (!plan.ok) return plan;
  lg.bloods = plan.log;
  const asideCi = new Set((plan.setAside || []).map(x => x.ci)), firstMine = draft.collections.find((c, i) => !asideCi.has(i)) || draft.collections[0];
  const before = (lg.reports ||= []).find(r => r.import === draft.id); // the rows that waited: the same report, not a second one
  if (before) { before.n += plan.entries.length; before.added += plan.added; before.draws = [...new Set([...(before.draws || []), ...plan.draws.map(d => d.draw)])]; }
  else lg.reports.push({ at: Number.isFinite(atOf(firstMine)) ? atOf(firstMine) : now, savedAt: now, pages: draft.pages, n: plan.entries.length, added: plan.added, source: draft.source, draws: plan.draws.map(d => d.draw), import: draft.id });
  // Rows the app does not recognise: kept as text with their sample date, shown under "Other results". Never scored.
  const seen = new Set((lg.otherRows ||= []).map(o => `${o.date}|${o.line}`));
  for (const o of draft.other) { const c = draft.collections.find(x => x.key === o.key) || firstMine;
    if (asideCi.has(draft.collections.indexOf(c)) || (o.member && (plan.setAside || []).some(x => x.member === o.member))) continue; // another person's page: nothing of it is kept
    const k = `${c?.date || ''}|${o.line}`; if (!seen.has(k)) { seen.add(k); lg.otherRows.push({ line: o.line, date: c?.date || '', savedAt: now, import: draft.id }); } }
  lg.otherRows = lg.otherRows.slice(-400);
  lg.lastReportAt = now; lg.importDraft = null;
  return plan;
}
/** What is left of a report once Undo has taken back what it saved: rows that still wait, tied to no saved sample. */
export const unsaved = draft => ({ ...draft, clash: null, collections: draft.collections.map(({ draw, own, had, ...c }) => c) });
/** Keep or drop the working draft (text rows only). The original document is never part of it. */
export function keepDraft(S, draft) { (S.longevity ||= {}).importDraft = draft ? JSON.parse(JSON.stringify(draft)) : null; }
export function savedDraft(S) {
  const d = S?.longevity?.importDraft; if (d?.v !== DRAFT_V) return null;
  // 28 Dec 2026: an answer kept by an older version does not say which results it was shown (c.seen), so it is asked again.
  for (const c of d.collections || []) if (c.isCorrection && !Array.isArray(c.seen)) c.isCorrection = false;
  // Two reports joined into one (two windows, or "They are mine") can hold the same row number: a tap on one would change the other.
  const seen = new Set(); for (const [ci, c] of (d.collections || []).entries()) for (const r of c.rows || []) { let id = r.rid; for (let k = 0; seen.has(id); k++) id = `${r.rid}-${ci}${k || ''}`; r.rid = id; seen.add(id); }
  return d;
}
/** How much of the draft is still to check. */
export function progress(draft) {
  const rows = (draft?.collections || []).flatMap(c => c.rows);
  return { total: rows.length, ticked: rows.filter(r => r.ok).length, uncertain: rows.filter(r => !r.ok && r.uncertain.some(u => u !== 'no-lab-range')).length, collections: (draft?.collections || []).length, other: (draft?.other || []).length };
}

/** What an upload could not read, for its one line: test names, and pages that were left out. */
export function unreadOf(draft, { truncated = false, pageCount = 0, partScan = false } = {}) {
  const names = new Set();
  for (const c of draft?.collections || []) for (const n of c.unreadable || []) names.add(n);
  for (const o of draft?.other || []) if (o.name) names.add(o.name);
  for (const c of draft?.collections || []) for (const r of c.rows) names.delete(r.name);
  const N = [...names];
  return [N.length ? `Could not read: ${N.slice(0, 4).join(', ')}${N.length > 4 ? ` and ${N.length - 4} more` : ''}.` : '', truncated ? `Read ${draft.pages} of ${pageCount} pages.` : '', partScan ? 'Some pages could not be read.' : ''].filter(Boolean).join(' ');
}
