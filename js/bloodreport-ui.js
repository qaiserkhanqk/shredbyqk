// "Your reports" on the Bloods page (QK one-phone brief §4, 22 Dec 2026): one private report per blood sample, on the
// screen and as a PDF made on the phone (js/bloodreport.js), a timeline of the samples on file, and "Other results"
// (lines kept as text). Sharing a detailed copy is its own explicit step: say who it is for, see exactly what the file
// holds, then choose where it goes in the phone's own share sheet. Nothing is sent by the app, and never automatically.
import * as R from './bloodreport.js';
import { launchFlag } from './launch-flags.js'; // sampleDateFix (Longevity roadmap, 25 Dec 2026; off by default)
import { correctCollectionDate } from './bloods-stage.js';
import * as DS from './doctor-summary.js'; // one page across all samples, to take to a doctor (build 2, 23 Dec 2026)
import { saveBloods, urgentIn, namesHTML } from './blood-guard.js';

let sum = null; // { conditions: bool } while the one-page summary is open
let dateErr = ''; // the last refusal from "Wrong sample date?", shown under its box
let delUrgent = []; // the urgent results the delete question names
let C = null, openKey = null, share = null, del = null; // share: { key, who } while the recipient preview is open
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// Fixed month names: the same date reads the same in every browser and beside the other blood screens (Chromium's en-GB gives "Sept", Safari "Sep").
const day = d => { const [y, m, dd] = d.split('-').map(Number); return `${dd} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m - 1]} ${y}`; };
export function initReports(ctx) { C = ctx; }

function shareHTML(m) {
  const who = share.who || '', plan = R.sharePlan(m, { explicit: true, recipient: who });
  const lines = m.rows.map(R.rowLine);
  return `<div class="br-share stack" id="brShare"><span class="eyebrow">Share a detailed copy</span>
    <p class="small" style="margin:0">This makes a PDF that holds your values. The app does not send it. You choose where it goes on the next screen.</p>
    <label class="field">Who is this for?<input id="brWho" type="text" maxlength="60" autocomplete="off" placeholder="e.g. Dr Ahmed, my GP" value="${esc(who)}"></label>
    <details class="lg-add-fold" open><summary>What the file holds (${lines.length} result${lines.length === 1 ? '' : 's'})</summary>
      <ul class="br-plain" id="brPreview">${lines.map(l => `<li class="small">${esc(l)}</li>`).join('')}</ul>
      <p class="small muted" style="margin:0">Also: the questions for your doctor. Not in the file: your other reports, DNA, mood, cycle, photos, video, training or food logs.</p></details>
    <div class="row" style="gap:10px"><button type="button" class="cta" data-brsend ${plan.ok ? '' : 'disabled'}>Make the PDF and choose where it goes</button><button type="button" class="linkbtn" data-brsharex>Cancel</button></div></div>`;
}
export function reportsHTML() {
  const S = C.S(), cols = R.collections(S.longevity?.bloods || []), other = S.longevity?.otherRows || [], log = S.longevity?.shareLog || [];
  if (!cols.length && !other.length) return '';
  if (sum && cols.length) { const dm = DS.summaryModel(S, { now: Date.now(), conditions: sum.conditions });
    return `<div class="card stack" id="brCard"><b>Your reports</b>${DS.summaryHTML(dm)}
      <label class="check small" style="min-height:44px"><input type="checkbox" id="dsCondOn"${sum.conditions ? ' checked' : ''}> Add the conditions and medicines I have noted</label>
      <div class="row br-actions" style="gap:10px;flex-wrap:wrap"><button type="button" class="cta" data-dspdf>Download the one-page PDF</button><button type="button" class="linkbtn" data-dsclose>Back to the list</button></div>
      <p class="small muted" style="margin:0">Made on this phone. The app sends it nowhere.</p></div>`; }
  const m = openKey ? R.reportModel(S, openKey, { now: Date.now() }) : null;
  const otherDays = [...new Set(other.map(o => o.date || ''))].sort().reverse();
  return `<div class="card stack" id="brCard"><b>Your reports</b>
    ${m ? `${R.reportHTML(m)}
      ${share && share.key === m.key ? shareHTML(m) : `<div class="row br-actions" style="gap:10px;flex-wrap:wrap"><button type="button" class="cta" data-brpdf="${esc(m.key)}">Download the PDF</button><button type="button" class="ghost" data-brshare="${esc(m.key)}">Share a detailed copy…</button><button type="button" class="linkbtn" data-brclose>Back to the list</button></div>
        ${del === m.key ? `<div class="br-del stack" id="brDel" role="alertdialog" aria-label="Delete this sample"><p class="small" style="margin:0"><b>Delete the sample of ${esc(day(m.head.date))}?</b> All ${m.rows.length} result${m.rows.length === 1 ? '' : 's'} of it are removed from this app, from your trends and from every view. Your other samples stay. This cannot be undone here.</p>${namesHTML(delUrgent = urgentIn(S, e => R.keyOf(e) === m.key))}
          <p class="small muted" style="margin:0">A PDF you already downloaded or sent is not changed: the app cannot take a copy back.</p>
          <div class="row" style="gap:10px"><button type="button" class="cta danger" data-brdelgo="${esc(m.key)}">Delete ${m.rows.length} result${m.rows.length === 1 ? '' : 's'}</button><button type="button" class="linkbtn" data-brdelx>Keep it</button></div></div>`
          : `<button type="button" class="linkbtn del" data-brdel="${esc(m.key)}">Delete this sample…</button>`}${launchFlag('sampleDateFix') ? dateFixHTML(m) : ''}`}`
      : `<p class="muted small" style="margin:0">One report for each blood sample: what was measured, your lab's ranges, what changed since last time, and questions to take to your doctor. Private to you.</p>
      ${cols.length ? '<button type="button" class="ghost" data-dsopen id="dsOpenBtn">One page for your doctor</button>' : ''}
      <ol class="br-timeline" id="brTimeline" aria-label="Blood samples on file, newest first">${cols.map(c => `<li><button type="button" class="br-tl" data-bropen="${esc(c.key)}"><span><b>${esc(day(c.date))}</b>${c.time ? ` <span class="muted small">${esc(c.time)}</span>` : ''}</span><span class="muted small">${c.n} result${c.n === 1 ? '' : 's'} · ${c.source === 'typed' ? 'typed in' : 'from a report'} · Open report</span></button></li>`).join('')}</ol>`}
    ${other.length ? `<details class="lg-add-fold" id="brOtherAll"><summary>Other results (${other.length})</summary><p class="muted small" style="margin:0">Lines from your reports that the app keeps as text. It does not score or interpret them, and a line here is not a normal result.</p>
      ${otherDays.map(d => `<span class="eyebrow">${d ? esc(day(d)) : 'No date'}</span><ul class="br-plain">${other.map((o, i) => ({ o, i })).filter(x => (x.o.date || '') === d).map(x => `<li class="small"><span>${esc(x.o.line)}</span> <button type="button" class="linkbtn del" data-brotherrm="${x.i}" aria-label="Remove this line">Remove</button></li>`).join('')}</ul>`).join('')}</details>` : ''}
    ${log.length ? `<details class="lg-add-fold" id="brLog"><summary>Copies you have made (${log.length})</summary><ul class="br-plain">${log.slice(-10).reverse().map(l => `<li class="small">${esc(new Date(l.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }))}: report of ${esc(day(l.date))} for ${esc(l.recipient)}</li>`).join('')}</ul><p class="muted small" style="margin:0">The app cannot take back a file once you have sent it.</p></details>` : ''}
  </div>`;
}
/** "Wrong sample date?" (switch sampleDateFix; js/bloods-stage.js correctCollectionDate): moves every result of ONE
 *  sample to the day the blood was really taken. The earlier date is kept as history; no other sample is touched. */
const todayKey = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
function dateFixHTML(m) {
  const n = m.rows.length; if (!n) return ''; // a sample with only unsettled values: settle them first
  return `<details class="lg-add-fold" id="brDateFix"${dateErr ? ' open' : ''}><summary>Wrong sample date?</summary>
    <p class="small" style="margin:0">Pick the day the blood was taken. ${n === 1 ? 'The result' : `All ${n} results`} of this sample move${n === 1 ? 's' : ''} to that day. Your other samples stay as they are, and the earlier date is kept as history.</p>
    <label class="field">Day the blood was taken<input id="brDateNew" type="date" value="${esc(m.head.date)}" max="${todayKey()}"></label>
    <p class="err small" id="brDateErr" role="alert"${dateErr ? '' : ' hidden'}>${esc(dateErr)}</p>
    <p class="small muted" style="margin:0">If the app asked whether you were pregnant or breastfeeding when this sample was taken, it will ask again for the new date.</p>
    <button type="button" class="ghost" data-brdatego="${esc(m.key)}">Move to this date</button></details>`;
}
function fileOf(m) { const pdf = R.reportPDF(m); return { pdf, blob: new Blob([pdf.bytes], { type: 'application/pdf' }) }; }
function download(blob, name) {
  const url = URL.createObjectURL(blob), a = document.createElement('a'); a.href = url; a.download = name; a.rel = 'noopener'; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
export function onInput(e) { if (e.target.id === 'dsCondOn' && sum) { sum.conditions = !!e.target.checked; C.rerender(); return true; }
  if (e.target.id !== 'brWho' || !share) return false; share.who = e.target.value; const b = $('[data-brsend]'); if (b) b.disabled = share.who.trim().length < 2; return true; }
export function onClick(e) {
  const hit = s => e.target.closest(s), S = C.S();
  if (hit('[data-dsopen]')) { sum = { conditions: false }; openKey = null; share = null; C.rerender(); $('#dsSummary')?.scrollIntoView({ block: 'start' }); return true; }
  if (hit('[data-dsclose]')) { sum = null; C.rerender(); $('#brCard')?.scrollIntoView({ block: 'start' }); return true; }
  if (hit('[data-dspdf]') && sum) { const dm = DS.summaryModel(S, { now: Date.now(), conditions: sum.conditions }); if (!dm) return true; const pdf = DS.summaryPDF(dm); download(new Blob([pdf.bytes], { type: 'application/pdf' }), pdf.name); C.toast('One page saved to this phone. Nothing was sent.'); return true; }
  const op = hit('[data-bropen]'); if (op) { openKey = op.dataset.bropen; share = null; dateErr = ''; C.rerender(); $('#brReport')?.scrollIntoView({ block: 'start' }); return true; }
  if (hit('[data-brclose]')) { openKey = null; share = null; dateErr = ''; C.rerender(); $('#brCard')?.scrollIntoView({ block: 'start' }); return true; }
  const pd = hit('[data-brpdf]');
  if (pd) { const m = R.reportModel(S, pd.dataset.brpdf, { now: Date.now() }); if (!m) return true; const { pdf, blob } = fileOf(m); download(blob, pdf.name); C.toast(`PDF saved to this phone (${pdf.pages} page${pdf.pages === 1 ? '' : 's'}). Nothing was sent.`); return true; }
  const sh = hit('[data-brshare]'); if (sh) { share = { key: sh.dataset.brshare, who: '' }; C.rerender(); $('#brWho')?.focus(); return true; }
  if (hit('[data-brsharex]')) { share = null; C.rerender(); return true; }
  if (hit('[data-brsend]') && share) {
    const m = R.reportModel(S, share.key, { now: Date.now() }), plan = R.sharePlan(m, { explicit: true, recipient: share.who }); if (!plan.ok) return true;
    const { pdf, blob } = fileOf(m), file = typeof File === 'function' ? new File([blob], pdf.name, { type: 'application/pdf' }) : null;
    const done = how => { ((S.longevity ||= {}).shareLog ||= []).push({ ...R.shareLogEntry(m, plan), how }); S.longevity.shareLog = S.longevity.shareLog.slice(-50); share = null; C.persist(); C.rerender(); };
    if (file && navigator.canShare?.({ files: [file] }) && navigator.share) {
      navigator.share({ files: [file], title: `Blood report ${m.head.date}` }).then(() => { done('share-sheet'); C.toast('Done. The app sent nothing itself.'); }).catch(err => { if (!/abort|cancel/i.test(String(err?.name || err))) { download(blob, pdf.name); done('file'); C.toast('PDF saved to this phone. Send it yourself from Files.'); } });
    } else { download(blob, pdf.name); done('file'); C.toast('PDF saved to this phone. Send it yourself from Files.'); }
    return true;
  }
  const dgo = hit('[data-brdatego]');
  if (dgo) {
    if (!launchFlag('sampleDateFix')) return true;
    const to = $('#brDateNew')?.value || '', from = R.collections(S.longevity?.bloods || []).find(c => c.key === dgo.dataset.brdatego);
    if (from && to === from.date) { dateErr = 'That is the date already saved for this sample.'; C.rerender(); return true; }
    saveBloods(S, () => correctCollectionDate(S, dgo.dataset.brdatego, to, Date.now()), { done: r => {
    if (!r.ok) { dateErr = r.error || 'That date could not be saved.'; C.rerender(); $('#brDateNew')?.focus(); return; }
    dateErr = ''; openKey = r.to; share = null; del = null; C.persist(); C.onSaved?.(); C.rerender();
    C.toast(`Sample moved to ${day(to)} (${r.moved} result${r.moved === 1 ? '' : 's'}). The earlier date is kept as history.`); } }); return true;
  }
  const dl = hit('[data-brdel]'); if (dl) { del = dl.dataset.brdel; C.rerender(); $('#brDel')?.scrollIntoView({ block: 'center' }); return true; }
  if (hit('[data-brdelx]')) { del = null; C.rerender(); return true; }
  const dg = hit('[data-brdelgo]');
  if (dg) { saveBloods(S, () => R.deleteCollection(S, dg.dataset.brdelgo, { now: Date.now() }), { named: delUrgent.map(e => e.resultId), done: r => { del = null; if (r.ok) { openKey = null; share = null; C.persist(); C.onSaved?.(); C.rerender(); C.toast(`Deleted ${r.removed} result${r.removed === 1 ? '' : 's'} of ${day(r.date)}. Copies you already downloaded or sent are not changed.`); } } }); return true; }
  const rm = hit('[data-brotherrm]'); if (rm) { const xs = S.longevity?.otherRows || []; xs.splice(+rm.dataset.brotherrm, 1); C.persist(); C.rerender(); return true; }
  return false;
}
