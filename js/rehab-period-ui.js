// Injury & Recovery reports on screen (Injury & Recovery brief 02, 25 Dec 2026): the weekly rehab report sheet, the
// monthly chapter, the private print and export, the quiet links and the one opt-in reminder.
// The figures come from js/rehab-period.js and the words from js/rehab-period-view.js; this file only draws and wires.
//
// Read-only by design. Opening, printing, exporting or remaking a report changes no plan, phase, hold or session: the
// only thing ever written is the private index of reports made (S.rehabReports) and the reminder preference.
// The one button that leads back to training asks today's safety check first (host.mayOpenPlan, which is the app's own
// rehabStopGuard and DEC.mayDo path), so a report read days later can never start something a hold now forbids.
// Nothing here sends a report anywhere: no email, no upload, no coach copy. An export is a file the member saves.
import { launchFlag } from './launch-flags.js';
import * as RP from './rehab-period.js';
import * as RV from './rehab-period-view.js';

let host = null; // { S(), persist(), openSheet(html), closeSheet(), toast(msg), saveFile(name, text, type), member(), mayOpenPlan(), goRehab(), reschedule() }
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const on = () => launchFlag('rehabReports');
const scope = () => ({ member: host?.member?.() || 'local', tenant: 'self' });
const hasAny = S => !!(S?.rehab?.active || (S?.rehab?.history || []).length);

export function mountRehabReports(h) {
  host = h;
  document.addEventListener('click', e => {
    const b = e.target.closest?.('[data-rr]'); if (b) { e.preventDefault(); act(b.dataset.rr, b); return; }
    const w = e.target.closest?.('[data-rr-week]'); if (w) { e.preventDefault(); openWeekly(w.dataset.rrWeek); }
  });
  document.addEventListener('change', e => { if (e.target.closest?.('#rrExport')) drawPreview(); });
  document.addEventListener('input', e => { if (e.target.id === 'rrTo') drawPreview(); });
}

/**
 * On app open: make the reports that are due (last week, last month, and any missed while the app was closed).
 * Returns { made, revised, latestWeek } so the caller can show one quiet line. Several caught-up reports are one piece
 * of news. Nothing is claimed about a background job: these are made now, on this phone, and say so.
 */
export function tick(now = Date.now()) {
  const none = { made: [], revised: [], latestWeek: null, latestMonth: null };
  if (!host || !on()) return none;
  const S = host.S(); if (!hasAny(S)) return none;
  try { const r = RP.reportTick(S, { now, ...scope() }); if (r.made.length || r.revised.length) host.persist(); return r; }
  catch (e) { console.warn('rehab reports', e); return none; }
}

/* ---------- Links ---------- */
/** The quiet link under Injury & Recovery → Progress. Empty when there is nothing to report on. */
export function progressLinkHtml(S = host?.S()) {
  if (!on() || !hasAny(S)) return '';
  return '<p class="rr-link" id="rrProgressLink" style="margin:0"><button type="button" class="linkish" data-rr="week" id="rrOpenWeek">Weekly rehab report</button></p>';
}
/** The card on the weekly review screen: the week's rehab figures and one tap to the full report. Private to the member. */
export function weekCardHtml(S = host?.S(), { start = null, at = null, now = Date.now() } = {}) {
  if (!on() || !hasAny(S)) return '';
  const f = RP.periodFigures(S, { cadence: 'week', start, at, asOf: now, ...scope() });
  if (!f) return '';
  const pain = f.pain ? (f.pain.min === f.pain.max ? `Pain during exercise: ${f.pain.min}/10.` : `Pain during exercise: lowest ${f.pain.min}/10, highest ${f.pain.max}/10.`) : 'Pain during exercise was not recorded.';
  const line = [`Sessions completed: ${f.sessions}.`, `Check-ins: ${f.checkins}.`, pain, 'Only you see this.'].join(' ');
  return `<div class="card stack rr" id="rpRehab"><span class="eyebrow">Injury &amp; Recovery</span><p style="margin:0">${esc(line)}</p><div class="btn-row"><button type="button" class="ghost" data-rr-week="${esc(f.start)}" id="rrFromReview">Weekly rehab report</button></div></div>`;
}

/* ---------- The weekly report ---------- */
let shown = null; // { record, view } of the report on screen
const build = (cadence, start, now = Date.now()) => {
  const S = host.S(), zone = RP.reportZone(S), sc = scope();
  let rec = RP.buildRehabPeriod(S, { cadence, zone, asOf: now, start: start || null, ...sc });
  // Nothing in the last closed period (a programme started this week): show the period still running, labelled as such.
  if (!rec && !start) rec = RP.buildRehabPeriod(S, { cadence, zone, asOf: now, start: RP.openWindow(cadence, zone, now).start, ...sc });
  if (!rec) return null;
  let entry = null;
  if (rec.status === 'final') { const r = RP.savePeriodRevision(RP.storeOf(S), rec, { now }); entry = r.entry; if (r.created || r.revised) host.persist(); }
  return { record: rec, view: RV.reportView(rec, { entry }) };
};
const chooser = (cadence, cur) => {
  const S = host.S(), list = RP.listRecords(S.rehabReports, scope().member, cadence).slice(0, 12);
  if (list.length < 2 && list[0]?.start === cur) return '';
  return `<label class="rr-pick"><span>${cadence === 'week' ? 'Another week' : 'Another month'}</span> <select id="rrPick" data-rr-cadence="${cadence}" data-no-ur>${list.map(r => `<option value="${esc(r.start)}"${r.start === cur ? ' selected' : ''}>${esc(RV.rangeText(r))}</option>`).join('')}</select></label>`;
};
const noteRow = () => {
  const S = host.S(), onNow = S.prefs?.rehabReportNote === true;
  return `<label class="row rr-note" style="gap:8px"><input type="checkbox" id="rrNote"${onNow ? ' checked' : ''}> <span>Remind me on Mondays that my weekly report is ready</span></label><p class="muted small" style="margin:0">The reminder says only "Your weekly report is ready." It carries no health detail.</p>`;
};
const actions = cadence => `<div class="btn-row rr-actions"><button type="button" class="ghost" data-rr="print">Print or save as PDF</button><button type="button" class="ghost" data-rr="export">Make a private copy</button></div>${cadence === 'week' ? `<div class="btn-row"><button type="button" class="cta" data-rr="plan" id="rrPlan">Open Injury &amp; Recovery</button></div>` : ''}`;

export function openWeekly(start = null) {
  if (!host || !on()) return false;
  let b = null;
  try { b = build('week', start); } catch (e) { console.warn('weekly rehab report', e); }
  if (!b) { host.openSheet('<div class="rr" id="rrReport"><h2 class="display h2" id="rsheetTitle">Weekly rehab report</h2><p>There is no rehab programme in that week, so there is no report for it.</p></div>'); return false; }
  shown = b;
  // The month still running first (labelled "Month to date" when opened), then up to three closed months.
  const zone = RP.reportZone(host.S()), open = RP.openWindow('month', zone, Date.now());
  const months = [open, ...RP.listRecords(host.S().rehabReports, scope().member, 'month').slice(0, 3)];
  const monthLinks = `<p class="rr-foot rr-months">${months.map(m => `<button type="button" class="linkish" data-rr="month" data-rr-start="${esc(m.start)}">${esc(RV.rangeText(m))}: Injury &amp; Recovery chapter</button>`).join(' ')}</p>`;
  host.openSheet(`${RV.weeklyHtml(b.view)}${chooser('week', b.record.start)}${monthLinks}${actions('week')}${noteRow()}`);
  wire();
  return true;
}
/** The chapter on its own (a closed month opened from the weekly report, or the month still running). */
export function openMonthly(start = null) {
  if (!host || !on()) return false;
  let b = null;
  try { b = build('month', start); } catch (e) { console.warn('monthly rehab chapter', e); }
  if (!b) return false;
  shown = b;
  host.openSheet(`<h2 class="display h2" id="rsheetTitle" style="font-size:1.2rem">Monthly report</h2>${RV.chapterHtml(b.view)}${chooser('month', b.record.start)}${actions('month')}`);
  wire();
  return true;
}
/**
 * The chapter for the existing monthly report (js/brain-today-ui.js openReport). month: 'YYYY-MM'. It is attached to
 * the report under `private.rehab` and returned as HTML; it never enters the report's `features` or `lines`, which are
 * the parts that can reach a coach or a share card. Returns '' when no programme was active in that month.
 */
export function chapterFor(report, now = Date.now()) {
  if (!host || !on() || !report?.month) return '';
  const S = host.S(); if (!hasAny(S)) return '';
  const zone = RP.reportZone(S), rec = RP.buildRehabPeriod(S, { cadence: 'month', zone, asOf: now, start: report.month, ...scope() });
  if (!rec) return '';
  let entry = null;
  if (rec.status === 'final') { const r = RP.savePeriodRevision(RP.storeOf(S), rec, { now }); entry = r.entry; if (r.created || r.revised) host.persist(); }
  RP.attachPrivateRehabChapter(report, rec);
  const view = RV.reportView(rec, { entry });
  shown = { record: rec, view };
  const prev = RP.listRecords(S.rehabReports, scope().member, 'month').find(m => m.start < rec.start);
  return `${RV.chapterHtml(view)}${prev ? `<p class="rr-foot"><button type="button" class="linkish" data-rr="month" data-rr-start="${esc(prev.start)}">${esc(RV.rangeText(prev))}: final chapter</button></p>` : ''}<div class="btn-row rr-actions"><button type="button" class="ghost" data-rr="export">Make a private copy</button></div>`;
}

function wire() {
  const pick = $('#rrPick'); if (pick) pick.onchange = () => (pick.dataset.rrCadence === 'month' ? openMonthly(pick.value) : openWeekly(pick.value));
  const note = $('#rrNote'); if (note) note.onchange = () => { const S = host.S(); (S.prefs ||= {}).rehabReportNote = note.checked; if (!note.checked && S.rehabReports) S.rehabReports.note = null; host.persist(); try { host.reschedule?.(); } catch (e) { console.warn('rehab report reminder', e); } };
}

/* ---------- Print and private export ---------- */
function print() {
  if (!shown) return;
  const el = $('#reportPrint'); if (!el) return;
  // The printed page shows every section open, in a single column that reflows at any text size.
  el.innerHTML = shown.view.cadence === 'week' ? RV.weeklyHtml(shown.view, { open: true }) : RV.chapterHtml(shown.view, { open: true });
  el.querySelectorAll('[id]').forEach(n => n.removeAttribute('id')); el.querySelectorAll('button').forEach(n => n.remove());
  document.body.classList.add('printing-report'); window.print(); setTimeout(() => document.body.classList.remove('printing-report'), 1000);
}
const chosen = () => ({
  sections: [...document.querySelectorAll('#rrExport [data-rr-sec]:checked')].map(x => x.dataset.rrSec),
  episodes: [...document.querySelectorAll('#rrExport [data-rr-ep]:checked')].map(x => x.dataset.rrEp),
  summary: !!$('#rrSum')?.checked, recipient: $('#rrTo')?.value || '',
});
function drawPreview() {
  const pre = $('#rrPreview'); if (!pre || !shown) return;
  pre.textContent = RV.exportText(shown.view, chosen());
  const okBox = $('#rrOk'), save = $('#rrSave'); if (okBox && save) save.disabled = !okBox.checked;
}
function openExport() {
  if (!shown) return;
  const v = shown.view, def = RV.defaultSections(), cadence = v.cadence;
  const periods = RP.listRecords(host.S().rehabReports, scope().member, cadence).slice(0, 12);
  if (!periods.some(p => p.start === v.start)) periods.unshift({ cadence, start: v.start, end: v.end });
  host.openSheet(`<div class="rr stack" id="rrExport"><h2 class="display h2" id="rsheetTitle" style="font-size:1.2rem">Make a private copy</h2>
    <p style="margin:0">You choose what goes in. The copy is saved as a file on this phone. The app sends it to no one.</p>
    <label class="rr-pick"><span>Period</span> <select id="rrExportPeriod" data-no-ur>${periods.map(p => `<option value="${esc(p.start)}"${p.start === v.start ? ' selected' : ''}>${esc(RV.rangeText(p))}</option>`).join('')}</select></label>
    <fieldset class="rr-set"><legend>Injuries</legend>${v.episodes.map(e => `<label class="row" style="gap:8px"><input type="checkbox" data-rr-ep="${esc(e.id)}" checked> <span>${esc(e.title)}</span></label>`).join('')}</fieldset>
    <fieldset class="rr-set"><legend>Sections</legend><label class="row" style="gap:8px"><input type="checkbox" id="rrSum" checked> <span>The three plain answers</span></label>${v.episodes[0].domains.map(d => `<label class="row" style="gap:8px"><input type="checkbox" data-rr-sec="${d.id}"${def.includes(d.id) ? ' checked' : ''}> <span>${esc(d.title)}</span></label>`).join('')}
      <p class="muted small" style="margin:0">Clinical status, safety and connected factors start unticked. Tick them only if this reader needs them.</p></fieldset>
    <label class="stack" style="gap:4px"><span>Who is this copy for? (optional, written at the top only)</span><input type="text" id="rrTo" maxlength="80" autocomplete="off"></label>
    <b>Preview</b><pre class="rr-pre" id="rrPreview" tabindex="0" aria-label="Preview of the copy" data-no-ur></pre>
    <label class="row" style="gap:8px"><input type="checkbox" id="rrOk"> <span>I have read the preview and I choose to make this copy. It holds my health details.</span></label>
    <div class="btn-row"><button type="button" class="cta" id="rrSave" data-rr="save" disabled>Save the file</button><button type="button" class="ghost" data-rr="back">Back to the report</button></div></div>`);
  const per = $('#rrExportPeriod'); if (per) per.onchange = () => { try { const b = build(cadence, per.value); if (b) { shown = b; openExport(); } } catch (e) { console.warn('rehab export', e); } };
  drawPreview();
}
async function save() {
  if (!shown || !$('#rrOk')?.checked) return; // explicit permission, every time
  const text = RV.exportText(shown.view, chosen());
  try { await host.saveFile(RV.exportName(shown.view), text, 'text/plain'); host.toast('Saved. The app did not send it anywhere.'); }
  catch (e) { console.warn('rehab export', e); host.toast('The file could not be saved. Nothing was sent.'); }
}
const back = () => (shown?.view.cadence === 'month' ? openMonthly(shown.record.start) : openWeekly(shown?.record.start || null));

function act(what, el) {
  if (what === 'week') return openWeekly(el.dataset.rrStart || null);
  if (what === 'month') return openMonthly(el.dataset.rrStart || null);
  if (what === 'print') return print();
  if (what === 'export') return openExport();
  if (what === 'save') return save();
  if (what === 'back') return back();
  if (what === 'plan') {
    // A report can be days old. Today's safety check is asked now; the report itself never starts anything.
    let blocked = true;
    try { blocked = !!host.mayOpenPlan?.(); } catch (e) { console.warn('rehab report action', e); blocked = true; }
    host.closeSheet(); host.goRehab?.(blocked);
  }
}

/* ---------- The one reminder ---------- */
/**
 * What to schedule, or null. general: the app's own "your week is ready" reminder is already going out that Monday, so
 * this one is not added. The caller uses one fixed notification id, so a second can never be pending at once.
 */
export function reminder({ now = Date.now(), off = false, general = false } = {}) {
  if (!host || !on()) return null;
  const S = host.S();
  return RP.weeklyReminder(S, { now, off, general });
}
/** The in-app line for a report made on this open, or ''. One line however many weeks were caught up. */
export function readyLine(r) {
  if (!r?.made?.length) return '';
  const weeks = r.made.filter(x => x.cadence === 'week').length;
  return weeks > 1 ? `Your weekly rehab reports for ${weeks} weeks are ready.` : weeks === 1 ? 'Your weekly rehab report is ready.' : 'Your monthly Injury & Recovery chapter is ready.';
}
