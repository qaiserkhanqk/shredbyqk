// "Add report" on the Bloods page (QK one-phone brief §3, 22 Dec 2026). One ordinary phone is enough:
//   - Take a photo / choose a photo: read on the phone where the phone can (the iPhone app's scanner, or the browser's
//     own text reader where it has one). Where it cannot, the picture is shown beside a typing form.
//   - Choose a PDF: text PDFs are read here (js/pdftext.js). A scanned PDF shows its pages beside the typing form.
//   - Paste text: copy the text from the photo with the phone's own Live Text or Lens, paste it here.
//   - Type it in.
// 28 Dec 2026 (QK: "just upload it and then it should be done"): a scanned, photographed or PDF report saves itself. It
// stops only for whose report it is, the day, or a value the app is not sure of (js/bloodimport.js saveClear). Pasted
// text and typed rows still save when they are ticked. The photo or PDF is held in memory for this screen only:
// it is never stored in the app and never sent anywhere. The checked rows (text) are kept as a draft so closing the app
// loses nothing (js/bloodimport.js). Report text is untrusted: it is only ever shown escaped.
import { tooBig } from './import-guard.js';
import { looksGenetic, GENETIC_TEXT, GENETIC_NEXT } from './blood-upload-guard.js';
import * as B from './bloods.js';
import * as I from './bloodimport.js';
import { testOpen } from './ux-fold.js';
import { pdfLines, pdfJpegs } from './pdftext.js';
import { saveBloods, asking, askReport, waitingUrgent } from './blood-guard.js';

let C = null;           // { S(), persist(), toast(), rerender(), onSaved(), canScan() }
let draft = null;       // the working draft (also kept in S.longevity.importDraft)
let pics = [];          // object URLs of the pictures being transcribed (memory only, revoked on close)
let pic = 0, zoom = 1, editRow = null, busy = '', pasteOpen = false, problems = [], meta = { pageCount: 1, truncated: false }, partScan = false;

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const day = t => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
// Samples printed under another person's name are set aside: their rows are not listed, ticked or saved.
const asideSet = () => new Set(draft ? I.setAside(draft, C.S().profile?.name).map(x => x.ci) : []);
const mineCount = () => (draft?.collections || []).length - asideSet().size;
const flat = () => { const out = asideSet(); return (draft?.collections || []).flatMap((c, ci) => (out.has(ci) ? [] : c.rows.map((r, ri) => ({ c, ci, r, ri })))); };
const saveLabel = n => (n ? `Save ${n} confirmed` : 'Confirm a result to save');
const sex = () => C.S().profile?.sex;
/** The only way the unfinished report is stored or dropped (draft = null). It runs in the save step: an urgent value that would
 *  go is asked about by name first. named: the rows whose numbers were on the control she tapped. then: once it is stored. */
const keep = (named = [], then) => { const S = C.S(), d = draft; return saveBloods(S, () => { I.keepDraft(S, d); }, { named, done: () => { draft = d; /* the page may have been drawn again while the question was open */ C.persist(); then?.(); }, cancel: () => { draft = I.savedDraft(S); C.rerender(); } }); };
const row = rid => [`w:${rid}`];
const dropPics = () => { for (const u of pics) { try { URL.revokeObjectURL(u); } catch {} } pics = []; pic = 0; zoom = 1; };

export function initImport(ctx) { C = ctx; }
/** True while a report is being added or checked, so the Bloods page keeps the panel open. */
export function active() { if (!draft && C) draft = I.savedDraft(C.S()); return !!draft || !!busy || pasteOpen || reading > 0; }
export const currentDraft = () => { if (!draft && C) draft = I.savedDraft(C.S()); return draft; };
/** Rows read from a report (any route) become the draft. */
// 23 Dec 2026 (female brief, Layer 2): a DNA data file is refused in plain words on every way in. Nothing from it is
// read into a draft or kept (js/blood-upload-guard.js).
const dnaRefused = (lines, name = '') => { if (!looksGenetic(lines || [], { name }).genetic) return false; busy = `${GENETIC_TEXT} ${GENETIC_NEXT}`; C.rerender(); return true; };
export function startFromLines(lines, { source = 'pdf', pages = 1, pageCount = pages, truncated = false, pageOf = null, named = [] } = {}) {
  last = null; partScan = false;
  draft = I.draftFrom(lines, { now: Date.now(), source, pages, pageOf, sex: sex() }); meta = { pageCount, truncated }; editRow = null; problems = []; busy = '';
  keep(named);
}
function startManual(source) { draft = I.emptyDraft({ now: Date.now(), source }); meta = { pageCount: 1, truncated: false }; editRow = null; problems = []; keep(); }
function close() { dropPics(); busy = ''; pasteOpen = false; problems = []; partScan = false; }

/* ---------- upload once (28 Dec 2026) ---------- */
let reading = 0; // reports being read now: no second one is offered meanwhile
const unfinished = () => { const d = currentDraft(); return d?.collections.some(c => c.rows.length) ? d : null; };
/** A new report takes the place of an unfinished one only after she has said so; "Finish it" leaves out the new one. */
const inPlace = go => askReport(C.S(), unfinished, go, () => { busy = ''; pasteOpen = false; C.rerender(); $('#lgReview')?.scrollIntoView({ block: 'start' }); });
/** Nothing readable in the new one: what she already has stays as it is. */
const nothingIn = lines => { if (!unfinished() || I.draftFrom(lines).collections.some(c => c.rows.length)) return false; busy = ''; C.toast('No results found in that report.'); C.rerender(); return true; };
/** The same for a report that finished reading: it waits for an open question, then goes on in the same step. */
async function myTurn(go) { while (asking()) await asking(); inPlace(go); } // go(named): what she was shown of the report that makes way
let last = null; // the upload just saved: { id, n, at }, for its one line and Undo
let tapWas = ''; // the report as it was before the tap now being handled
function autoSave(seen = []) {
  const S = C.S(), id = draft.id, was = tapWas; draft.unread ??= I.unreadOf(draft, { ...meta, partScan });
  // Named: what the answered questions listed (c.seen). Kept: the report stays open, with Leave out and Discard.
  saveBloods(S, () => { const r = I.saveClear(S, draft, { now: Date.now(), sex: sex() }); I.keepDraft(S, r.state === 'owner' || draft.collections.some(c => c.rows.length) ? draft : null); return r; }, { named: [...namedIn(draft), ...seen], also: [draft], done: r => autoSaved(S, id, r), cancel: lost => {
    if (was) draft = JSON.parse(was); // as it was before her tap
    draft.auto = true; let more = false;
    for (const { r, c } of flat()) if (lost.some(e => e.id === r.id) && !I.waitsFor(r, c, { sex: sex(), ocr: draft.ocr })) { r.kept = true; delete r.yes; more = true; } // it waits for her; the rest of the report is saved
    if (more && draft.id === id) return autoSave();
    keep(); C.persist(); C.rerender();
  } });
}
/** The saved results her answers on this report named. */
const namedIn = d => d.collections.flatMap(c => (c.isCorrection ? c.seen || [] : []));
function autoSaved(S, id, r) {
  draft.clash = r.state === 'differs' ? (r.plan?.matches || []).filter(m => m.known && m.different && !m.decided).map(m => ({ ci: m.ci, date: m.date, diffs: m.diffs, ids: m.ids })) : null;
  if (r.state === 'differs' && !draft.clash.length) { draft.auto = false; draft.clash = null; keep(); C.rerender(); return; } // nothing one tap can settle: the full check
  draft.auto = true;
  if (r.state === 'saved') {
    last = { id, n: r.n + (last?.id === id ? last.n : 0), at: I.atOf(draft.collections.find(c => c.draw) || {}), unread: draft.unread };
    if (!last.n) { last = null; C.toast(`Already saved: nothing was added twice.${draft.unread ? ' ' + draft.unread : ''}`); }
  }
  const left = r.state === 'owner' || flat().length;
  if (left) keep(); else { draft = null; close(); keep(); }
  C.persist(); if (r.state === 'saved') C.onSaved?.();
  C.rerender(!left); if (left) $('#lgReview')?.scrollIntoView({ block: 'start' }); else ($('#bdAlerts')?.childElementCount ? $('#bdAlerts') : $('#bdHead'))?.scrollIntoView({ block: 'start' }); // a warning is never scrolled past
}
/** One line after an upload: how many, which day, and Undo. */
export function savedHTML() { if (last && !I.importLive(C.S(), last.id)) last = null; /* that sample was deleted: nothing to undo */ return last ? `<div class="row bi-saved" id="biSaved" role="status"><span><b>${last.n} result${last.n === 1 ? '' : 's'} saved</b>${Number.isFinite(last.at) ? ` <span class="muted small">${day(last.at)}</span>` : ''}</span><button type="button" class="linkbtn" data-biundo>Undo</button></div>${last.unread ? `<p class="small bi-note" id="biUnread" style="margin:0">${esc(last.unread)}</p>` : ''}` : ''; }
/** What is left to ask: whose report, the day, then only the results that wait. Nothing else. */
let shown = []; // the questions last drawn: an answer covers these results and no others
const cover = (c, ci) => { c.seen = [...new Set([...(c.seen || []), ...((draft.auto ? draft.clash : shown) || []).filter(m => m.ci === ci).flatMap(m => m.ids || [])])]; };
function askHTML() {
  const S = C.S(), who = I.ownerAsk(draft, S), drop = '<button type="button" class="linkbtn" data-lgbdrop>Discard</button>';
  const box = html => `<div class="lg-review stack" id="lgReview">${picsHTML()}${html}</div>`;
  if (who === 'many') return box(`<b>Which name is yours?</b><div class="stack" id="biWho">${draft.members.map(m => `<button type="button" class="ghost full" data-bime="${esc(m.name)}">${esc(m.name)}</button>`).join('')}</div>${drop}`);
  if (who !== 'mine') return box(`<b>Is this your report?</b>${who === 'name' ? `<span class="small">Name on it: ${esc(draft.patient.name)}</span>` : '<span class="small">No name could be read on it.</span>'}<div class="row" id="biWho" style="gap:10px"><button type="button" class="cta" data-bime="">Yes, it's mine</button>${drop}</div>`);
  const cols = draft.collections.map((c, ci) => ({ c, ci })).filter(x => x.c.rows.length && !asideSet().has(x.ci));
  // Another value is already saved for that day: one question, then it saves.
  const x = (draft.clash || [])[0];
  if (x) return box(`<div class="stack" data-bimatch="${x.ci}"><b>You already have ${x.diffs.length === 1 ? 'a different result' : 'different results'} for ${day(new Date(`${x.date}T12:00`).getTime())}</b>
      ${x.diffs.map(d => `<span class="small"><b>${esc(d.name)}</b> ${esc(d.now)} on this report, ${esc(d.was)} saved</span>`).join('')}
      <button type="button" class="cta" data-bimatchcorr="${x.ci}">Use this report</button><button type="button" class="ghost full" data-bisecond="${x.ci}">Keep both: two samples that day</button></div>${drop}`);
  return box(cols.map(({ c, ci }) => {
    if (!I.dayClear(c)) return `<div class="stack" data-bicol="${ci}"><b>When was the blood taken?</b>${c.dateLine ? `<span class="bi-snip">${esc(c.dateLine)}</span>` : ''}
      ${c.dateChoices && !c.date ? `<span class="bi-picks">${c.dateChoices.map(d => `<button type="button" class="ghost" data-bipickdate="${ci}:${esc(d.date)}">${esc(d.name)}</button>`).join('')}</span>` : ''}
      <label class="field">Date<input id="lgbRDate" data-bidate="${ci}" type="date" value="${esc(c.date)}" max="${B.dayKey(Date.now())}"></label><button type="button" class="cta" data-bidayok="${ci}" ${c.date ? '' : 'disabled'}>Save</button>
      ${c.rows.filter(r => I.rowSerious(r, { ...c, date: B.dayKey(Date.now()), time: '' }, sex())).map(r => `<span class="small bi-note" role="alert"><b>${esc(r.name)} ${esc(r.q)}${esc(r.value)} ${esc(r.unit)}</b> ${esc(I.UNCERTAIN_WORDS.serious)}</span>`).join('')}</div>`;
    return `<b>${c.rows.length === 1 ? 'One result to check' : `${c.rows.length} results to check`}</b>${c.rows.map(r => askRow(r, c)).join('')}`;
  }).join('') + drop);
}
function askRow(r, c) {
  const why = I.waitsFor(r, c, { sex: sex(), ocr: draft.ocr }), ready = I.rowCheck(r, c).ok && !r.uncertain.includes('pick-value'), m = B.marker(r.id), open = editRow === r.rid || !r.unit;
  return `<div class="lg-found bi-row stack" data-birow="${esc(r.rid)}"><span><b>${esc(r.name)}</b> <span class="data">${esc(r.q)}${esc(r.value)} ${esc(r.unit)}</span></span>${r.line ? `<span class="bi-snip">${snipHTML(r)}</span>` : ''}<span class="small bi-note">${esc(why)}</span>
    ${r.choices && r.uncertain.includes('pick-value') ? `<span class="bi-picks" role="group" aria-label="Which number is your ${esc(r.name)} result?">${r.choices.map((x, k) => `<button type="button" class="ghost" data-bipick="${esc(r.rid)}:${k}">${esc(x.q || '')}${esc(x.raw)} ${esc(x.unit || r.unit || '')}</button>`).join('')}</span>` : ''}
    ${open ? `<span class="grid2"><label class="field">Result<input type="text" inputmode="decimal" data-bif="value" data-rid="${esc(r.rid)}" value="${esc(r.value)}"></label><label class="field">Unit<select data-bif="unit" data-rid="${esc(r.rid)}"><option value="">Pick the unit</option>${[...m.units, ...Object.keys(m.same || {})].map(u => `<option${r.unit === u ? ' selected' : ''}>${esc(u)}</option>`).join('')}</select></label></span>` : ''}
    <span class="row" style="gap:12px"><button type="button" class="ghost" data-biyes="${esc(r.rid)}" ${ready || open ? '' : 'hidden'}>${open ? 'Save' : 'Yes, that\'s right'}</button>${open ? '' : `<button type="button" class="linkbtn" data-biedit="${esc(r.rid)}">Change</button>`}<button type="button" class="linkbtn" data-birm="${esc(r.rid)}">Leave out</button></span></div>`;
}

/* ---------- the ways in ---------- */
export function sourcesHTML() {
  if (reading || currentDraft()?.auto) return busy ? `<p class="small" id="lgbProgress" role="status" style="margin:0">${esc(busy)}</p>` : ''; // answer or discard what waits first: a new upload would drop it
  const scan = C.canScan();
  // The iPhone's own chooser covers a PDF, photos and the camera, so it is the one button there. The rest is for the odd case.
  if (scan && !testOpen()) return `<div class="bi-sources" id="biSources"><button type="button" class="cta" data-lgbscan>Choose a PDF or photo</button>
      ${busy ? `<p class="small" id="lgbProgress" role="status" style="margin:0">${esc(busy)}</p>` : ''}
      <details class="lg-add-fold" id="biOtherWays"${pasteOpen ? ' open' : ''}><summary>Other ways</summary><div class="stack"><button type="button" class="ghost" data-bipaste aria-expanded="${pasteOpen}">Paste the report text</button><button type="button" class="ghost" data-bimanual>Type the report in</button>
      ${pasteOpen ? pasteHTML() : ''}</div></details></div>`;
  return `<div class="bi-sources" id="biSources">
      <button type="button" class="ghost" data-lgbscan ${scan ? '' : 'disabled aria-describedby="bdSoon"'}>Scan the report (read it for me)</button>
      ${scan ? '' : '<span class="muted small" id="bdSoon">Automatic reading of a photo: coming soon here. Take a photo and type beside it, choose a PDF, or paste the text.</span>'}
      <label class="ghost file-btn" id="biCamBtn">Take a photo<input type="file" id="biCam" accept="image/*" capture="environment" hidden></label>
      <label class="ghost file-btn" id="biPhotoBtn">Choose photos<input type="file" id="biPhoto" accept="image/*" multiple hidden></label>
      <label class="ghost file-btn" id="bdPdfBtn">Choose a PDF<input type="file" id="bdPdf" accept="application/pdf,.pdf" hidden></label>
      <button type="button" class="ghost" data-bipaste aria-expanded="${pasteOpen}">Paste the report text</button>
      <button type="button" class="ghost" data-bimanual>Type the report in</button>
      <p class="muted small" style="margin:0">Your photo or PDF stays on this phone. It is read here, never uploaded, and not kept after you finish.</p>
      ${pasteOpen ? pasteHTML() : ''}
      ${busy ? `<p class="small" id="lgbProgress" role="status" style="margin:0">${esc(busy)}</p>` : ''}
    </div>`;
}
function pasteHTML() {
  return `<div class="stack" id="biPaste"><label class="field">Report text<textarea id="biPasteText" rows="6" placeholder="On iPhone: open the photo, press and hold the text, Select All, Copy. Then paste here."></textarea></label>
        <div class="row" style="gap:8px"><button type="button" class="cta" data-bipastego>Read this text</button><button type="button" class="linkbtn" data-bipaste>Cancel</button></div></div>`;
}

/* ---------- the check screen ---------- */
function rowHTML({ c, ci, r }, i) {
  const m = B.marker(r.id), chk = I.rowCheck(r, c), a = chk.ok ? B.assess(chk.entry, sex(), B.resultContext(C.S())) : null, serious = a?.level === 'urgent';
  const notes = r.uncertain.filter(u => (u !== 'no-lab-range' || !r.manual) && u !== 'previous-column' && u !== 'pick-date').map(u => (u === 'pick-value' && r.twice ? I.UNCERTAIN_WORDS['printed-twice'] : I.UNCERTAIN_WORDS[u])).filter(Boolean);
  // The same result printed in a second unit (HbA1c in % and in mmol/mol): said once, beside the row that is kept.
  const also = r.also?.length ? `<span class="small muted" data-bialso>Your report also prints this as ${r.also.map(a => `<b>${esc(a.raw)} ${esc(a.unit)}</b>`).join(' and ')}. That is the same result in another unit, so it is listed once.</span>` : '';
  // What ties this value to the page (Edition 2 appendix A): its column heading, and any previous value printed beside it.
  const col = r.column?.header && (r.previous || r.choices || r.uncertain.some(u => u === 'date-column' || u === 'one-value-two-columns' || u === 'pick-date')) ? `<span class="small muted bi-colhead" data-bicolhead>Table heading: <span class="bi-snip">${esc(r.column.header)}</span>${r.column.name ? ` Read from the <b>${esc(r.column.name)}</b> column.` : ''}</span>` : '';
  const prev = r.previous ? `<span class="small bi-note" data-biprev>The ${esc(r.previous.column || 'previous')} column prints ${esc(r.previous.raw)}. It has no date on this report, so it is not saved as a result.</span>` : '';
  const picks = !(r.choices && r.uncertain.includes('pick-value')) ? '' : r.twice
    ? `<span class="bi-twice" role="group" aria-label="Which printed value is your ${esc(r.name)} result?">${r.choices.map((c, k) => `<button type="button" class="ghost bi-twice-opt" data-bipick="${esc(r.rid)}:${k}"><span class="data">${c.q ? esc(c.q) + ' ' : ''}${esc(c.raw)} ${esc(c.unit)}</span><span class="bi-snip">${esc(c.line)}</span></button>`).join('')}</span>`
    : `<span class="bi-picks" role="group" aria-label="Which printed number is your ${esc(r.name)} result?">${r.choices.map((c, k) => `<button type="button" class="ghost" data-bipick="${esc(r.rid)}:${k}">${esc(c.raw)}</button>`).join('')}</span>`;
  const mark = r.uncertain.some(u => u !== 'no-lab-range') || serious || !chk.ok;
  const range = r.labLow !== '' || r.labHigh !== '' ? `lab range ${esc(r.labLow)}${r.labLow !== '' && r.labHigh !== '' ? '–' : r.labHigh !== '' ? 'up to ' : ' and above'}${esc(r.labHigh)}` : 'no lab range';
  const editing = editRow === r.rid || (!chk.ok && !r.ok && r.unit === '');
  const snippet = r.line ? `<span class="bi-snip" aria-label="Printed on your report">${snipHTML(r)}</span>` : r.twice ? '' : '<span class="muted small">Typed by you</span>';
  return `<div class="lg-found bi-row ${a?.level || ''}${mark ? ' bi-check' : ''}" data-birow="${esc(r.rid)}">
    <input type="checkbox" data-lgkeep="${i}" ${r.ok ? 'checked' : ''} ${chk.ok || !c.date ? '' : 'disabled'} aria-label="${esc(r.name)} ${esc(r.q)}${esc(r.value)} ${esc(r.unit)} matches my report">
    <span class="bi-body"><span><b>${esc(r.name)}</b> <span class="data">${r.q ? esc(r.q) + ' ' : ''}${r.value === '' && r.choices ? (r.twice ? 'printed twice' : '(pick the result)') : esc(r.value)} ${r.value === '' && r.twice ? '' : esc(r.unit || '(unit?)')}</span> ${r.value === '' && r.twice ? '' : `<span class="muted small">${range}</span>`}</span>
      ${snippet}
      ${also}${col}${prev}
      ${notes.map(n => `<span class="small bi-note">${esc(n)}</span>`).join('')}
      ${picks}
      ${serious ? `<span class="small bi-note bi-serious">${esc(I.UNCERTAIN_WORDS.serious)}</span>` : ''}
      ${chk.ok || !c.date ? '' : `<span class="err small">${esc(chk.error)}</span>`}
      ${editing ? `<span class="bi-edit"><span class="grid2"><label class="field">Sign<select data-bif="q" data-rid="${esc(r.rid)}">${['', '<', '>', '<=', '>='].map(q => `<option value="${esc(q)}"${r.q === q ? ' selected' : ''}>${q ? esc(q) : 'exact'}</option>`).join('')}</select></label>
          <label class="field">Result<input type="text" inputmode="decimal" data-bif="value" data-rid="${esc(r.rid)}" value="${esc(r.value)}"></label></span>
        <span class="grid2"><label class="field">Unit<select data-bif="unit" data-rid="${esc(r.rid)}"><option value="">Pick the unit</option>${[...m.units, ...Object.keys(m.same || {})].map(u => `<option${r.unit === u ? ' selected' : ''}>${esc(u)}</option>`).join('')}</select></label>
          <span class="grid2"><label class="field">Range low<input type="text" inputmode="decimal" data-bif="labLow" data-rid="${esc(r.rid)}" value="${esc(r.labLow)}"></label><label class="field">high<input type="text" inputmode="decimal" data-bif="labHigh" data-rid="${esc(r.rid)}" value="${esc(r.labHigh)}"></label></span></span>
        <span class="row" style="gap:12px"><button type="button" class="linkbtn" data-biedit="">Done</button><button type="button" class="linkbtn del" data-birm="${esc(r.rid)}">Not on my report: remove</button></span></span>`
        : `<button type="button" class="linkbtn" data-biedit="${esc(r.rid)}" aria-label="Change ${esc(r.name)}">Change</button>`}
    </span></div>`;
}
// The printed line with the number that was read marked, so the eye lands on it.
function snipHTML(r) { const line = r.line, raw = r.rawValue, at = raw ? line.indexOf(raw) : -1; return at < 0 ? esc(line) : `${esc(line.slice(0, at))}<mark>${esc(raw)}</mark>${esc(line.slice(at + raw.length))}`; }

function asideHTML(c, ci) {
  const pages = [...new Set(c.rows.map(r => r.page).filter(p => p != null))];
  return `<div class="bi-col bi-aside stack" data-biaside="${ci}"><span class="eyebrow">Set aside</span>
    <p class="small" style="margin:0">${c.rows.length} result${c.rows.length === 1 ? '' : 's'}${pages.length ? ` on page ${pages.join(', ')}` : ''} ${c.rows.length === 1 ? 'is' : 'are'} printed under another name: <b>${esc(c.member || 'no name')}</b>. ${c.rows.length === 1 ? 'It is' : 'They are'} not shown, not saved and not mixed with your results.</p>
    <button type="button" class="linkbtn" data-biclaim="${esc(c.member || '')}">This name is mine too</button></div>`;
}
function collectionHTML(c, ci, base) {
  const first = ci === 0;
  return `<div class="bi-col stack" data-bicol="${ci}">
    ${mineCount() > 1 ? `<span class="eyebrow">Sample ${draft.collections.filter((x, k) => k <= ci && !asideSet().has(k)).length} of ${mineCount()}</span>` : ''}
    <div class="grid2"><label class="field">Sample date<input ${first ? 'id="lgbRDate"' : ''} data-bidate="${ci}" type="date" value="${esc(c.date)}" max="${B.dayKey(Date.now())}"></label>
      <label class="field">Time (if printed)<input data-bitime="${ci}" type="time" value="${esc(c.time)}"></label></div>
    ${c.dateLine ? `<span class="bi-snip">${esc(c.dateLine)}</span>` : ''}
    ${c.dateWhy ? `<p class="small bi-note" style="margin:0">${esc(I.UNCERTAIN_WORDS[c.dateChoices ? 'pick-date' : c.dateWhy])}</p>` : ''}
    ${c.dateWhy === 'check-year' ? `<button type="button" class="ghost" data-bidateok="${ci}">Yes, it was ${esc(c.date.slice(0, 4))}</button>` : ''}
    ${draft.members?.length > 1 && c.member ? `<span class="muted small" data-bimember>Printed for ${esc(c.member)}${c.rows[0]?.page != null ? `, page ${[...new Set(c.rows.map(r => r.page).filter(p => p != null))].join(', ')}` : ''}</span>` : ''}
    ${c.dateChoices && !c.date ? `<span class="bi-picks" role="group" aria-label="Which visit is this result from?">${c.dateChoices.map(d => `<button type="button" class="ghost" data-bipickdate="${ci}:${esc(d.date)}">${esc(d.name)}</button>`).join('')}</span>` : ''}
    <label class="field">Sample type (as printed)<input data-bispec="${ci}" type="text" maxlength="40" value="${esc(c.specimen)}" placeholder="e.g. serum, whole blood"></label>
    ${c.corrected || c.isCorrection ? `<label class="check small"><input type="checkbox" data-bicorr="${ci}" ${c.isCorrection ? 'checked' : ''}> This is a corrected report: replace the values saved earlier for this sample (the old ones are kept as history)</label>` : ''}
    ${c.rows.map((r, ri) => rowHTML({ c, ci, r, ri }, base + ri)).join('')}
    ${c.rows.length ? '' : '<p class="muted small" style="margin:0">No results yet for this sample. Add them below.</p>'}
  </div>`;
}
function addRowHTML() {
  const cs = draft.collections;
  return `<details class="lg-add-fold" id="biAddFold"${pics.length || !flat().length ? ' open' : ''}><summary>Add a result from the report</summary>
    <div class="lg-add">
      ${cs.length > 1 ? `<label class="field">Which sample<select id="biNewCol">${cs.map((c, i) => `<option value="${i}">Sample ${i + 1}${c.date ? ' · ' + esc(c.date) : ''}${c.time ? ' ' + esc(c.time) : ''}</option>`).join('')}</select></label>` : ''}
      <div class="grid2"><label class="field">Test<select id="biNewId">${[...new Set(B.MARKERS.map(m => m.group))].map(g => `<optgroup label="${esc(g)}">${B.MARKERS.filter(m => m.group === g).map(m => `<option value="${m.id}">${esc(m.name)}</option>`).join('')}</optgroup>`).join('')}</select></label>
        <label class="field">Unit<select id="biNewUnit"></select></label></div>
      <div class="grid2"><label class="field">Sign<select id="biNewQ"><option value="">exact</option><option>&lt;</option><option>&gt;</option></select></label><label class="field">Result<input id="biNewVal" type="text" inputmode="decimal"></label></div>
      <div class="grid2"><label class="field">Lab range: low<input id="biNewLo" type="text" inputmode="decimal" placeholder="optional"></label><label class="field">Lab range: high<input id="biNewHi" type="text" inputmode="decimal" placeholder="optional"></label></div>
      <p class="err small" id="biNewErr" role="alert" hidden></p>
      <div class="row" style="gap:12px"><button type="button" class="ghost" data-biadd>Add to the list</button><button type="button" class="linkbtn" data-biaddcol>Another sample date in this report</button></div>
    </div></details>`;
}
function picsHTML() {
  if (!pics.length) return draft.source === 'photo' || draft.source === 'scan-pdf' ? '<p class="small bi-note" id="biPicGone" style="margin:0">The picture is not kept in the app. Your typed rows are still here. Choose the photo or PDF again to carry on beside it.</p>' : '';
  return `<div class="bi-pic" id="biPic"><div class="bi-pic-view" tabindex="0" aria-label="Your report, page ${pic + 1} of ${pics.length}. Scroll to move around."><img src="${esc(pics[pic])}" alt="Your report, page ${pic + 1}" style="width:${Math.round(zoom * 100)}%"></div>
    <div class="row bi-pic-bar" style="gap:10px"><button type="button" class="linkbtn" data-bizoom="-1" aria-label="Smaller">−</button><button type="button" class="linkbtn" data-bizoom="1" aria-label="Bigger">+</button>
      ${pics.length > 1 ? `<button type="button" class="linkbtn" data-bipage="-1" ${pic ? '' : 'disabled'}>Previous page</button><span class="muted small">${pic + 1} / ${pics.length}</span><button type="button" class="linkbtn" data-bipage="1" ${pic < pics.length - 1 ? '' : 'disabled'}>Next page</button>` : ''}</div></div>`;
}
export function reviewHTML() {
  if (!currentDraft()) return '';
  if (draft.auto) return askHTML();
  const S = C.S(), rows = flat(), n = rows.length, ticked = rows.filter(x => x.r.ok).length;
  const plan = I.planSave(S.longevity?.bloods || [], draft, { now: Date.now(), profileName: S.profile?.name });
  shown = plan.matches || [];
  const dup = plan.ok && ticked && !plan.added && !plan.updated && !plan.conflicts;
  const named = draft.patient?.name, mine = named && I.nameMatches(named, S.profile?.name);
  const firstAt = I.atOf(draft.collections[0] || {});
  let base = 0;
  const aside = asideSet(), multi = draft.members?.length > 1;
  const cols = draft.collections.map((c, ci) => { if (aside.has(ci)) return asideHTML(c, ci); const h = collectionHTML(c, ci, base); base += c.rows.length; return h; }).join('');
  const needUnit = rows.filter(x => !x.r.unit && !x.r.twice);
  const todo = rows.filter(x => x.r.uncertain.includes('pick-value')).length;
  const others = draft.other || [];
  return `<div class="lg-review" id="lgReview"><span class="eyebrow">Check each result</span>
    ${picsHTML()}
    <p style="margin:0" id="biFound"><b>${n ? `We read ${n} result${n === 1 ? '' : 's'} from your report.` : 'Nothing read yet.'}</b> <span class="small muted">${draft.pages} page${draft.pages === 1 ? '' : 's'}${mineCount() > 1 ? `, ${mineCount()} sample dates` : ''}. Nothing is saved yet.</span></p>
    ${n ? `<ol class="bi-steps small" id="biSteps"><li>Look at each number below. Is it the same as on your report?</li><li><b>Same:</b> tick its box. <b>Different:</b> tap Change and fix it.</li><li>Tap <b>Save</b> at the bottom.</li></ol>` : ''}
    ${todo ? `<p class="small bi-note" id="biTodo" role="status" style="margin:0">${todo} result${todo === 1 ? ' needs' : 's need'} one tap from you first: the report prints more than one value. ${todo === 1 ? 'It is' : 'They are'} marked below.</p>` : ''}
    ${meta.truncated ? `<p class="small plan-short" style="margin:0">Read the first ${draft.pages} of ${meta.pageCount} pages. Type the rest.</p>` : ''}
    ${partScan ? '<p class="small plan-short" id="biPart" style="margin:0">Some pages of this PDF are pictures and could not be read. Check nothing is missing and add those results by hand.</p>' : ''}
    ${multi ? `<div class="bi-member stack" id="biMembers" role="status"><span class="small"><b>This file has results for ${draft.members.length} people.</b> Only results printed under your own name can be saved here.</span>
      ${draft.members.map(m => { const hers = !draft.collections.some((c, ci) => c.member === m.name && aside.has(ci)), claimed = (draft.mine || []).includes(m.name);
        return `<span class="small" data-binamed="${esc(m.name)}">${esc(m.name)}${m.pages?.length ? ` · page ${m.pages.join(', ')}` : ''}: ${hers ? `<b>yours</b>${claimed ? ` <button type="button" class="linkbtn" data-biunclaim="${esc(m.name)}">Undo</button>` : ''}` : `set aside <button type="button" class="linkbtn" data-biclaim="${esc(m.name)}">This name is mine</button>`}</span>`; }).join('')}</div>`
    : named ? `<div class="bi-member" id="biMember"><span class="small">Name printed on the report: <b>${esc(named)}</b></span>${mine ? '<span class="muted small">Matches your name.</span>' : `<label class="check small"><input type="checkbox" id="lgbMine" ${draft.memberOk ? 'checked' : ''}> This is my own report</label>`}</div>`
      : I.ownerNeeded(draft) || draft.ownerSaid ? `<div class="bi-member" id="biMember"><span class="small"><b>No name could be read on this report.</b> The app cannot tell whose it is, so it asks before saving anything.${draft.patient?.line ? ` The line about the name reads: <span class="bi-snip">${esc(draft.patient.line)}</span>` : ''}</span><label class="check small"><input type="checkbox" id="lgbOwner" ${draft.ownerSaid ? 'checked' : ''}> These are my own results</label></div>`
      : `<p class="muted small" id="biMember" style="margin:0">Saving to your own results${S.profile?.name ? ` (${esc(S.profile.name)})` : ''}. Only add your own reports here.</p>`}
    ${dup ? `<p class="small plan-short" id="lgbDup" role="status" style="margin:0">Already saved (${day(firstAt)}).</p>` : ''}
    ${(plan.matches || []).filter(m => m.known && m.different && !m.decided).map(m => `<div class="bi-match stack" data-bimatch="${m.ci}"><p class="small bi-note" role="status" style="margin:0">${esc(m.text)}</p>
      <div class="row" style="gap:12px;flex-wrap:wrap"><button type="button" class="ghost" data-bimatchcorr="${m.ci}">It corrects the saved result</button><button type="button" class="ghost" data-bisecond="${m.ci}">A different sample that day</button></div>
      <p class="muted small" style="margin:0">If you are not sure, save as it is: both values are kept and nothing uses either until you choose.</p></div>`).join('')}
    ${(plan.matches || []).filter(m => m.decided === 'second-sample').map(m => `<p class="small plan-short" data-bimatchdone="${m.ci}" style="margin:0">Saving as a different blood sample taken on the same day. <button type="button" class="linkbtn" data-bisecondundo="${m.ci}">Undo</button></p>`).join('')}
    ${plan.conflicts ? `<p class="small bi-note" id="biConflict" role="status" style="margin:0">${plan.conflicts} result${plan.conflicts === 1 ? '' : 's'} differ from what is already saved for the same sample. Both will be kept and nothing will use them until you choose the right one. If this is a corrected report, say so below.</p>${draft.collections.some(c => !c.corrected && !c.isCorrection) ? '<button type="button" class="linkbtn" data-bisetcorr>This is a corrected report</button>' : ''}` : ''}
    ${n > 1 ? `<button type="button" class="ghost" data-lgball>${n && ticked === n ? 'Untick all' : `They all match: tick all ${n}`}</button>` : ''}
    ${n || pics.length || draft.source === 'manual' ? cols : '<p class="small" style="margin:0">Couldn\'t read any results. Try a sharper, flat photo, or type them.</p>' + cols}
    ${needUnit.length ? `<p class="small" style="margin:0" id="lgNeedUnit">No unit printed for: ${esc(needUnit.map(x => x.r.name).join(', '))}. Tap Change and pick the unit from your report.</p>` : ''}
    ${addRowHTML()}
    ${others.length ? `<details class="lg-add-fold" id="biOther"><summary>Other lines on the report (${others.length})</summary><p class="muted small" style="margin:0">Kept as text under “Other results”. The app does not score or interpret these. A line listed here is not a normal result: ask your doctor about anything you are unsure of.</p>
      <ul class="bi-other">${others.map(o => `<li class="small">${o.name ? `<b>${esc(o.name)}: couldn't read the number.</b> ` : ''}${esc(o.line)}</li>`).join('')}</ul></details>` : ''}
    ${problems.length ? `<p class="err small" id="lgbProblems" role="alert" style="margin:0">${problems.map(esc).join(' ')}</p>` : ''}
    ${n ? `<p class="small muted" id="biCount" role="status" style="margin:0">${ticked} of ${n} ticked.${ticked && ticked < n ? ' Only ticked results are saved.' : ''}</p>` : ''}
    <div class="row" style="gap:8px"><button type="button" class="cta" data-lgbkeep ${ticked ? '' : 'disabled'}>${saveLabel(ticked)}</button><button type="button" class="linkbtn" data-bilater>Finish later</button><button type="button" class="linkbtn" data-lgbdrop>Discard</button></div>
    <p class="muted small" style="margin:0">Finish later keeps these rows on this phone. The photo or PDF itself is not kept.</p></div>`;
}
/** After the panel is drawn: fill the unit list of the add form. */
export function afterRender() {
  const sel = $('#biNewId'); if (!sel) return;
  const units = () => { const m = B.marker(sel.value); $('#biNewUnit').innerHTML = [...m.units, ...Object.keys(m.same || {})].map(u => `<option>${esc(u)}</option>`).join(''); };
  sel.onchange = units; units();
}

/* ---------- reading ---------- */
export async function scanNative() {
  const TS = globalThis.Capacitor?.Plugins?.TextScan; if (!TS) return;
  let sub = null, read = false; reading++; let on = true; const done = () => { if (on) { on = false; reading--; } };
  try {
    sub = await TS.addListener?.('progress', e => { busy = `Reading page ${e.page} of ${e.of}…`; const el = $('#lgbProgress'); if (el) el.textContent = busy; else C.rerender(); });
    const r = await TS.scan(); done();
    read = true; busy = ''; if (nothingIn(r.lines || [])) return;
    await myTurn(named => {
      startFromLines(r.lines || [], { named, source: 'scan', pages: r.pages || 1, pageCount: r.pageCount || r.pages || 1, truncated: !!r.truncated });
      draft.ocr = r.ocrPages !== 0; // no page count given: treated as read from a picture
      if (flat().length) return autoSave();
      C.rerender(); $('#lgReview')?.scrollIntoView({ block: 'start' });
    });
  } catch (e) { if (!/cancel/i.test(String(e?.message || e))) C.toast('Couldn\'t read that. Try a sharper photo, flat and in good light.'); }
  finally { done(); busy = ''; try { sub?.remove?.(); } catch {} }
  if (!read) C.rerender();
}
// The browser's own on-device text reader, where the phone has one (some Android Chrome builds). Lines top to bottom.
async function detectLines(file) {
  if (typeof globalThis.TextDetector !== 'function' || typeof createImageBitmap !== 'function') return null;
  try {
    const bmp = await createImageBitmap(file), blocks = await new globalThis.TextDetector().detect(bmp);
    const items = blocks.map(b => ({ t: String(b.rawValue || '').trim(), x: b.boundingBox?.x || 0, y: (b.boundingBox?.y || 0) + (b.boundingBox?.height || 0) / 2, h: b.boundingBox?.height || 12 })).filter(b => b.t).sort((a, b) => a.y - b.y);
    const lines = []; let cur = [];
    for (const it of items) { if (cur.length && Math.abs(it.y - cur[0].y) > Math.max(cur[0].h, it.h) * 0.6) { lines.push(cur); cur = []; } cur.push(it); }
    if (cur.length) lines.push(cur);
    return lines.map(l => l.sort((a, b) => a.x - b.x).map(i => i.t).join('   '));
  } catch { return null; }
}
async function readPhotos(files) {
  const imgs = [...files].filter(f => /^image\//.test(f.type || '') || /\.(jpe?g|png|heic|webp)$/i.test(f.name || '')).slice(0, 12);
  if (!imgs.length) { busy = ''; C.toast('That is not a photo.'); return C.rerender(); }
  busy = 'Opening the photo…'; reading++; C.rerender();
  let lines = [], fresh = false; const pageOf = [];
  try { for (let k = 0; k < imgs.length; k++) { const l = await detectLines(imgs[k]); if (l) for (const x of l) { lines.push(x); pageOf.push(k + 1); } } } finally { reading--; }
  if (dnaRefused(lines)) return;
  const readable = lines.length && I.draftFrom(lines).collections.length, put = named => {
  const had = currentDraft();
  if (readable) { startFromLines(lines, { named, source: 'photo', pages: imgs.length, pageOf }); fresh = true; }
  else if (!had) startManual('photo');
  dropPics(); pics = imgs.map(f => URL.createObjectURL(f)); busy = '';
  if (draft.source === 'manual') draft.source = 'photo';
  draft.pages = Math.max(draft.pages || 1, imgs.length); keep();
  if (fresh && flat().length) { draft.ocr = true; return autoSave(); } // only what this upload read, never an older pasted draft
  C.rerender(); $('#lgReview')?.scrollIntoView({ block: 'start' });
  };
  if (readable) return myTurn(put);
  while (asking()) await asking(); put(); // pictures beside the report she is on: nothing is replaced
}
async function readPdf(file) {
  { const big = tooBig(file, 'pdf'); if (big) { busy = big; return C.rerender(); } } // 23 Dec 2026: refused before it is read into memory (js/import-guard.js)
  if (dnaRefused([], file.name)) return;
  busy = 'Reading the PDF…'; reading++; let on = true; const done = () => { if (on) { on = false; reading--; } }; C.rerender();
  try {
    const buf = await file.arrayBuffer(), out = await pdfLines(buf);
    if (out.error) done();
    if (out.error === 'locked') { busy = 'That PDF is password-protected. Type the results instead.'; return C.rerender(); }
    if (out.error === 'not-pdf') { busy = 'That file is not a PDF.'; return C.rerender(); }
    if (out.image || out.error) {
      // A scanned PDF: show its pages beside the typing form (22 Dec 2026). Nothing is uploaded to read it.
      const jp = pdfJpegs(buf), blobs = jp.map(b => new Blob([b], { type: 'image/jpeg' }));
      // Where the phone has its own on-device text reader, the page pictures are read with it (assisted: every row is
      // still checked against the picture). Where it has none, the pictures sit beside the typing form.
      const ocr = [], ocrPage = []; let fresh = false;
      for (let k = 0; k < blobs.length; k++) { const l = await detectLines(blobs[k]); if (l) for (const x of l) { ocr.push(x); ocrPage.push(k + 1); } }
      done(); if (dnaRefused(ocr, file.name)) return;
      const readable = ocr.length && I.draftFrom(ocr).collections.length, put = named => {
      const had = currentDraft();
      if (readable) { startFromLines(ocr, { named, source: 'scan-pdf', pages: Math.max(out.pages || 1, 1), pageOf: ocrPage }); fresh = true; }
      else if (!had) startManual('scan-pdf'); else if (draft.source === 'manual') draft.source = 'scan-pdf';
      dropPics(); pics = blobs.map(b => URL.createObjectURL(b));
      draft.pages = Math.max(out.pages || 1, 1); keep();
      if (fresh && flat().length) { busy = ''; draft.ocr = true; return autoSave(); }
      busy = jp.length ? '' : 'This PDF is a scanned picture, so it can\'t be read here. Take a photo of the report instead, or type the results below with the PDF open beside you.';
      C.rerender(); $('#lgReview')?.scrollIntoView({ block: 'start' });
      };
      if (readable) return await myTurn(put);
      while (asking()) await asking(); return put();
    }
    done(); if (dnaRefused(out.lines, file.name) || nothingIn(out.lines)) return;
    return await myTurn(named => {
      startFromLines(out.lines, { named, source: 'pdf', pages: out.pages || 1, pageOf: out.pageOf });
      partScan = out.textPages < out.pages;
      if (flat().length) return autoSave();
      C.rerender(); $('#lgReview')?.scrollIntoView({ block: 'start' });
    });
  } catch { busy = 'Couldn\'t read that PDF. Type the results instead.'; } finally { done(); }
  C.rerender(); $('#lgReview')?.scrollIntoView({ block: 'start' });
}

/* ---------- events (called by js/bloods-ui.js; true when handled) ---------- */
export function onChange(e) {
  const t = e.target;
  if (t.id === 'bdPdf' && t.files?.[0]) { readPdf(t.files[0]); t.value = ''; return true; }
  if ((t.id === 'biPhoto' || t.id === 'biCam') && t.files?.length) { readPhotos(t.files); t.value = ''; return true; }
  if (!draft) return false;
  if (t.id === 'lgbOwner') { draft.ownerSaid = t.checked; problems = []; keep(); C.rerender(); return true; }
  if (t.id === 'lgbMine') { draft.memberOk = t.checked; keep(); C.rerender(); return true; }
  if (t.dataset.bidate != null) { const c = draft.collections[+t.dataset.bidate]; c.isCorrection = false; delete c.seen; c.date = t.value; c.dateWhy = !t.value ? 'no-date' : draft.auto ? 'confirm-date' : ''; if (draft.auto) { c.dateOk = false; c.dateKind = 'typed'; } c.key = `${c.date}|${c.time}`; keep(); C.rerender(); return true; }
  if (t.dataset.bitime != null) { const c = draft.collections[+t.dataset.bitime]; c.isCorrection = false; delete c.seen; c.time = t.value; c.key = `${c.date}|${c.time}`; keep(); C.rerender(); return true; }
  if (t.dataset.bispec != null) { draft.collections[+t.dataset.bispec].specimen = t.value.slice(0, 40); keep(); return true; }
  if (t.dataset.bicorr != null) { const c = draft.collections[+t.dataset.bicorr]; c.isCorrection = t.checked; delete c.seen; if (t.checked) cover(c, +t.dataset.bicorr); /* an answer taken back covers nothing */ keep(); C.rerender(); return true; }
  if (t.dataset.bif) {
    const x = flat().find(y => y.r.rid === t.dataset.rid); if (!x) return true;
    x.r[t.dataset.bif] = String(t.value).trim().slice(0, 24); x.r.ok = false; x.r.edited = true; // a changed row must be ticked again
    if (t.dataset.bif === 'unit') x.r.uncertain = x.r.uncertain.filter(u => u !== 'no-unit');
    if (t.dataset.bif === 'value' && x.r[t.dataset.bif] !== '') x.r.uncertain = x.r.uncertain.filter(u => u !== 'pick-value'); // she typed the result herself
    keep(row(x.r.rid)); if (t.tagName === 'SELECT') C.rerender();
    return true;
  }
  return false;
}
export function onClick(e) { tapWas = draft ? JSON.stringify(draft) : ''; try { return tapped(e); } finally { tapWas = ''; } }
function tapped(e) {
  const hit = s => e.target.closest(s);
  if (hit('[data-lgbscan]')) { scanNative(); return true; }
  if (hit('[data-bipaste]')) { pasteOpen = !pasteOpen; C.rerender(); if (pasteOpen) $('#biPasteText')?.focus(); return true; }
  if (hit('[data-bipastego]')) {
    const text = ($('#biPasteText')?.value || '').slice(0, 200000), lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    if (!lines.length) { C.toast('Paste the text from your report first.'); return true; }
    if (dnaRefused(lines)) return true;
    if (nothingIn(lines)) return true;
    inPlace(named => { startFromLines(lines, { source: 'paste', pages: 1, named }); pasteOpen = false; C.rerender(); $('#lgReview')?.scrollIntoView({ block: 'start' }); }); return true;
  }
  if (hit('[data-bimanual]')) { if (!currentDraft()) startManual('manual'); C.rerender(); $('#biAddFold')?.scrollIntoView({ block: 'start' }); return true; }
  if (hit('[data-biundo]')) { const id = last?.id; if (id) saveBloods(C.S(), () => { const S = C.S(), n = I.undoImport(S, id); if (draft?.id === id) I.keepDraft(S, waitingUrgent(S, draft).length ? I.unsaved(draft) : null); return n; }, { done: n => { last = null; if (draft?.id === id) { draft = I.savedDraft(C.S()); if (!draft) close(); } /* what was saved is taken back; an urgent value that still waits goes on waiting */ C.persist(); C.onSaved?.(); C.rerender(true); C.toast(`${n} result${n === 1 ? '' : 's'} taken back.`); } }); return true; }
  if (!draft) return false;
  { const me = hit('[data-bime]'); if (me) { tapWas = ''; /* whose report it is stays answered, whatever she keeps */ const n = me.dataset.bime; if (n) I.claimMember(draft, n); else { draft.memberOk = true; draft.ownerSaid = true; } draft.claimed = n || draft.patient?.name || ''; autoSave(); return true; } }
  { const dy = hit('[data-bidayok]'); if (dy) { const c = draft.collections[+dy.dataset.bidayok]; if (c?.date) { tapWas = ''; c.dateOk = true; c.dateWhy = ''; autoSave(); } return true; } }
  { const y = hit('[data-biyes]'); if (y) { const x = flat().find(z => z.r.rid === y.dataset.biyes); if (!x) return true;
    for (const el of document.querySelectorAll(`[data-birow="${CSS.escape(x.r.rid)}"] [data-bif]`)) x.r[el.dataset.bif] = String(el.value).trim().slice(0, 24);
    if (x.r.unit) x.r.uncertain = x.r.uncertain.filter(u => u !== 'no-unit');
    const chk = I.rowCheck(x.r, x.c); if (!chk.ok || x.r.uncertain.includes('pick-value')) { editRow = x.r.rid; keep(); C.toast(chk.error || 'Tap the number that is yours first.'); C.rerender(); return true; }
    x.r.yes = true; editRow = null; autoSave(row(x.r.rid)); return true; } }
  const kp = hit('[data-lgkeep]');
  if (kp) { // no redraw on a single tick: the list stays where the thumb is
    const x = flat()[+kp.dataset.lgkeep]; if (x) { x.r.ok = kp.checked; keep(); problems = []; const n = flat().filter(y => y.r.ok).length, b = $('[data-lgbkeep]'); if (b) { b.textContent = saveLabel(n); b.disabled = !n; } }
    return true; }
  { const pk = hit('[data-bipick]'); if (pk) { const [rid, k] = pk.dataset.bipick.split(':'); if (I.pickValue(draft, rid, +k)) { const x = flat().find(y => y.r.rid === rid); if (x) { x.r.ok = false; if (draft.auto) { x.r.yes = true; autoSave(row(rid)); return true; } } keep(row(rid)); C.rerender(); } return true; } }
  { const pd = hit('[data-bipickdate]'); if (pd) { const [ci, d] = pd.dataset.bipickdate.split(':'); if (I.pickDate(draft, +ci, d)) { const c = draft.collections[+ci]; c.key = `${c.date}|${c.time}`; if (draft.auto) { tapWas = ''; c.dateOk = true; keep(); autoSave(); return true; } keep(); C.rerender(); } return true; } }
  { const cl = hit('[data-biclaim]'); if (cl) { if (I.claimMember(draft, cl.dataset.biclaim)) { keep(); C.rerender(); } return true; } }
  { const uc = hit('[data-biunclaim]'); if (uc) { I.unclaimMember(draft, uc.dataset.biunclaim); for (const c of draft.collections) if (c.member === uc.dataset.biunclaim) for (const r of c.rows) r.ok = false; keep(); C.rerender(); return true; } }
  { const dk = hit('[data-bidateok]'); if (dk) { if (I.confirmDate(draft, +dk.dataset.bidateok)) { keep(); C.rerender(); } return true; } }
  { const mc = hit('[data-bimatchcorr]'); if (mc) { const c = draft.collections[+mc.dataset.bimatchcorr]; if (c) { c.corrected = true; c.isCorrection = true; c.second = false; cover(c, +mc.dataset.bimatchcorr); if (draft.auto) { autoSave(); return true; } keep(); C.rerender(); } return true; } }
  { const sc = hit('[data-bisecond]'); if (sc) { const c = draft.collections[+sc.dataset.bisecond]; if (c) { c.second = true; c.isCorrection = false; delete c.seen; if (draft.auto) { autoSave(); return true; } keep(); C.rerender(); } return true; } }
  { const su = hit('[data-bisecondundo]'); if (su) { const c = draft.collections[+su.dataset.bisecondundo]; if (c) { c.second = false; keep(); C.rerender(); } return true; } }
  if (hit('[data-lgball]')) { const rows = flat().filter(x => !x.r.uncertain.includes('pick-value') && (I.rowCheck(x.r, x.c).ok || !x.c.date)), all = rows.length > 0 && rows.every(x => x.r.ok); for (const x of flat()) x.r.ok = false; if (!all) for (const x of rows) x.r.ok = true; keep(); C.rerender(); $('#lgReview')?.scrollIntoView({ block: 'start' }); return true; }
  if (hit('[data-lgbdrop]')) { draft = null; keep([], () => { close(); C.rerender(); }); return true; }
  if (hit('[data-bilater]')) { keep(); dropPics(); C.toast('Kept on this phone. Open Blood results to carry on.'); C.rerender(true); return true; }
  if (hit('[data-bisetcorr]')) { for (const c of draft.collections) { c.corrected = true; } keep(); C.rerender(); return true; }
  const ed = hit('[data-biedit]'); if (ed) { editRow = ed.dataset.biedit || null; C.rerender(); return true; }
  const rm = hit('[data-birm]'); if (rm) { for (const c of draft.collections) c.rows = c.rows.filter(r => r.rid !== rm.dataset.birm); editRow = null; if (draft.auto && !flat().length) { draft = null; keep(row(rm.dataset.birm), () => { close(); C.rerender(true); }); return true; } keep(row(rm.dataset.birm)); C.rerender(); return true; }
  const zm = hit('[data-bizoom]'); if (zm) { zoom = Math.min(4, Math.max(1, zoom + (+zm.dataset.bizoom) * 0.5)); const im = $('#biPic img'); if (im) im.style.width = `${Math.round(zoom * 100)}%`; return true; }
  const pg = hit('[data-bipage]'); if (pg) { pic = Math.min(pics.length - 1, Math.max(0, pic + +pg.dataset.bipage)); C.rerender(); return true; }
  if (hit('[data-biaddcol]')) { draft.collections.push({ key: '|', date: '', time: '', dateKind: 'typed', dateLine: '', specimen: '', corrected: false, isCorrection: false, oneDraw: false, dateWhy: 'no-date', rows: [], unreadable: [], second: true }); keep(); C.rerender(); return true; }
  if (hit('[data-biadd]')) {
    const ci = +($('#biNewCol')?.value || 0), row = { id: $('#biNewId').value, value: $('#biNewVal').value.trim(), unit: $('#biNewUnit').value, q: $('#biNewQ').value, labLow: $('#biNewLo').value.trim(), labHigh: $('#biNewHi').value.trim() };
    const c = draft.collections[ci], probe = I.rowCheck({ ...row }, c.date ? c : { ...c, date: B.dayKey(Date.now()) }), err = $('#biNewErr');
    err.hidden = probe.ok; err.textContent = probe.error || ''; if (!probe.ok) return true;
    I.addRow(draft, ci, row); keep(); C.rerender(); $('#biNewVal')?.focus(); return true;
  }
  if (hit('[data-lgbkeep]')) {
    const S = C.S(), first = draft.collections.find(c => c.rows.some(r => r.ok)), at = first ? I.atOf(first) : NaN;
    saveBloods(S, named => {
      for (const c of draft.collections) if (c.isCorrection && c.seen) c.seen = [...new Set([...c.seen, ...named])]; // named in the question too, so "Go on" corrects them all
      return I.applySave(S, draft, { now: Date.now() }); }, { named: namedIn(draft), also: [draft], done: plan => checkSaved(plan, at), cancel: () => { keep(); C.persist(); C.rerender(); } });
    return true;
  }
  return false;
}
function checkSaved(plan, at) {
    if (!plan.ok) { problems = plan.problems; C.toast(plan.problems[0]); C.rerender(); $('#lgbProblems')?.scrollIntoView({ block: 'center' }); return; }
    const n = plan.added + plan.updated, urgent = plan.entries.some(x => B.assess(x, sex(), B.resultContext(C.S())).level === 'urgent');
    draft = null; last = null; close(); C.onSaved?.(); C.persist(); C.rerender(true); // no one-tap Undo here: a correction replaces an older result
    C.toast(plan.conflicts ? `Saved. ${plan.conflicts} result${plan.conflicts === 1 ? '' : 's'} need you to choose the right value.` : n ? `${n} result${n === 1 ? '' : 's'} saved under ${plan.draws.length > 1 ? `${plan.draws.length} sample dates` : day(at)}.` : 'Already saved: nothing was added twice.');
    if (urgent) C.toast('One result needs medical attention today. See its card.');
}
