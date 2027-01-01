// Bloods screen (Longevity > Bloods). Simple first (QK 2026-12-10, "a non-expert gets it in 3 seconds"):
//  1. one header card: "Your last results: 12 May · 3 need attention" and a big Add report button (photo, PDF or
//     typing; every value confirmed before it is saved). No results yet: "No results yet", Upload and "What should
//     I test?".
//  2. only the results that need attention, one line each: plain name (lab name), value, Low / High / Good and an
//     arrow against last time. Tapping a line opens its Why, the plan changes it made and its history.
//  3. "Your plan changes from bloods" (js/bloodsplan-ui.js).
//  4. Everything else folded and closed: all results, search, the groups in lab-report order, the loop.
// Hormones are track-and-trend only (no plan change; out of range: "Talk to your doctor"); a female sex-hormone result
// keeps the cycle day and phase, and cortisol the time of day, because their ranges depend on them.
// Logic: js/bloods.js; everything stays on the phone.
import * as B from './bloods.js';
import * as FAM from './family.js';
import * as BP from './bloodsplan.js';
import { RULES } from './bloods-rules.js';
import { bloodsHTML, ruleChangesHTML } from './bloodsplan-ui.js';
import { connectionsHTML } from './connections-ui.js';
import { cycleDay } from './hair.js';
import { sectionHTML as hormonesHTML, render as renderHormones } from './hormones-ui.js';
import * as P from './picture.js';
import * as IU from './bloodimport-ui.js';
import { alertsHTML } from './bloodalerts-ui.js';
import * as RU from './bloodreport-ui.js';
import * as BR from './bloodreport.js';
import { chartSVG } from './bloodchart.js';
import * as BT from './bloods-tests.js';
import { launchFlag } from './launch-flags.js'; // Longevity roadmap switches (25 Dec 2026), all off by default
import { bloodsCSV, CSV_NOTE } from './bloods-csv.js'; // a spreadsheet file made on the phone (switch bloodCsv)
import { bloodsMinor, minorPageHTML } from './bloods-age.js'; // under-18s: no adult reading of a result (25 Dec 2026)
import { keepOpen, openTo } from './pages.js'; import { testOpen } from './ux-fold.js'; // the parts of this page that open as pages (28 Dec 2026)
import { localDay } from './local-day.js'; // the phone's own calendar day, not the UTC day (25 Dec 2026)
import { saveBloods } from './blood-guard.js';

// The report being added lives in js/bloodimport-ui.js (nothing is pre-ticked: each value is confirmed). openHist: test whose history is open.
let inAll = false; // a result opened from inside "All results" keeps that section open
let X = null, openHist = null, editing = null, progress = '', query = '', uploading = false, openNeed = null;
const $ = q => document.querySelector(q);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = () => { const s = (X.S.longevity ||= {}); s.tests ||= []; s.bloods ||= []; B.ensureResultIds(s.bloods); return s; };
const day = t => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const canScan = () => !!globalThis.Capacitor?.Plugins?.TextScan;
const shortDay = t => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

/** Plain name first, lab name second: "Iron stores (ferritin)". */
const PLAIN = {
  ferritin: ['Iron stores', 'ferritin'], iron: ['Iron in the blood', 'serum iron'], tsat: ['Iron saturation', 'TSAT'], hb: ['Haemoglobin', null],
  vitd: ['Vitamin D', null], b12: ['Vitamin B12', null], folate: ['Folate', null], hba1c: ['Average blood sugar', 'HbA1c'], glucose: ['Fasting blood sugar', 'glucose'],
  insulin: ['Insulin', 'fasting not stated'], finsulin: ['Fasting insulin', null], rinsulin: ['Insulin', 'not fasting'], chol: ['Total cholesterol', null], ldl: ['"Bad" cholesterol', 'LDL'], hdl: ['"Good" cholesterol', 'HDL'], tg: ['Blood fats', 'triglycerides'],
  hscrp: ['Inflammation', 'hs-CRP'], crp: ['Inflammation', 'CRP'], tsh: ['Thyroid', 'TSH'], alt: ['Liver', 'ALT'], ast: ['Liver', 'AST'], ggt: ['Liver', 'GGT'],
  creat: ['Kidney', 'creatinine'], egfr: ['Kidney filtering', 'eGFR'], omega3: ['Omega-3 level', 'omega-3 index'], testo: ['Testosterone', 'total'],
};
export function plainName(id) {
  const m = B.marker(id), p = PLAIN[id]; if (!p) return m?.name || id;
  return p[1] ? `${p[0]} (${p[1]})` : p[0];
}
/** Low / High / Good, from the plan band when there is a rule for it, else from the range. */
export function statusOf(r, sex) {
  const rule = RULES.find(x => x.markers.includes(r.entry.id));
  if (r.invalid) return { word: 'Check this result', need: false, rule: null, note: r.text }; // unreadable saved record (13 Dec 2026 review)
  if (rule && !r.marker.hormone && BP.band(rule, r.entry, sex).band !== 'none') { const b = BP.band(rule, r.entry, sex); if (b.band === 'preferred') return { word: 'In range', need: false, rule: rule.id, note: `Inside the lab's range. Some guidance prefers it a little ${b.side === 'low' ? 'higher' : 'lower'}; nothing in your plan changes.` }; if (b.band !== 'optimal') return { word: b.side === 'low' ? 'Low' : 'High', need: true, urgent: b.band === 'urgent', rule: rule.id }; return { word: 'Good', need: false, rule: rule.id }; }
  if (r.level === 'urgent' || r.level === 'review') return { word: r.where === 'below' ? 'Low' : 'High', need: true, urgent: true, rule: null };
  // No range printed on the report: the typical range is information only, never "Low", "High" or "Good" (13 Dec 2026
  // review, clinical.md missing range).
  if (r.rangeSource && r.rangeSource !== 'lab') return { word: 'Needs lab range', need: false, rule: rule?.id || null, note: 'Add the range printed on your report to see where this sits. The typical adult range is shown for information only.' };
  if (r.level === 'outside') return { word: r.where === 'below' ? 'Low' : 'High', need: true, urgent: false, rule: null };
  return { word: r.level === 'none' ? 'Needs lab range' : 'Good', need: false, rule: null };
}
/** 23 Dec 2026 (female brief, Layer 2): there is no default panel and no list of extras to ask for. The keys stay for
 *  older callers; the words now say what the Bloods page does. */
export const TEST_HELP = Object.freeze({
  panel: 'There is no standard list. A test is shown only if your clinician asked for it, or if one of your own results is worth raising.',
  extras: 'More tests are not better. Ask only for results that could change a decision.',
  timing: 'A hormone result depends on the sample: the time of day, the cycle day and your life stage. One result is never a diagnosis.',
});

/** Lab-report order. Names as people read them on a report. */
export const GROUPS = Object.freeze([
  ['Full blood count', 'Full blood count'], ['Sugar', 'Sugar'], ['Kidney', 'Kidney'], ['Liver', 'Liver'], ['Lipids', 'Lipids'],
  ['Thyroid', 'Thyroid'], ['Vitamins and minerals', 'Vitamins & minerals'], ['Iron', 'Iron'], ['Salts and minerals', 'Salts (electrolytes)'],
  ['Inflammation and muscle', 'Inflammation & muscle'], ['Hormones', 'Hormones'],
]);
const LOOK = new Set(['urgent', 'review', 'outside']);
const slug = g => g.toLowerCase().replace(/[^a-z]+/g, '-');

/** Per group: markers, the latest entered results, and how many to look at. Pure (tests/bloods-ui.test.mjs). */
export function groupSummary(latest) {
  return GROUPS.map(([id, label]) => {
    const markers = B.MARKERS.filter(m => m.group === id), rs = latest.filter(r => r.marker.group === id);
    return { id, label, slug: slug(id), markers, results: rs, entered: rs.length, total: markers.length, look: rs.filter(r => LOOK.has(r.level)).length };
  }).filter(g => g.total);
}
export const groupLine = g => `${g.entered} of ${g.total} entered${g.look ? ` · ${g.look} to look at` : ''}`;
/** Latest results, the ones to look at first (urgent, then review, then outside), then the rest by date. */
export const latestOrdered = latest => [...latest].sort((a, b) => (rank(b.level) - rank(a.level)) || b.entry.at - a.entry.at);
const rank = l => ({ urgent: 3, review: 2, outside: 1 }[l] || 0);

export function initBloods(x) {
  X = x;
  const root = $('#bloods'); if (!root) return;
  IU.initImport({ S: () => X.S, persist: () => X.persist(), toast: m => X.toast(m), onSaved: () => X.onSaved?.(), canScan,
    rerender: done => { if (done) uploading = false; renderBloods(); } });
  RU.initReports({ S: () => X.S, persist: () => X.persist(), toast: m => X.toast(m), onSaved: () => X.onSaved?.(), rerender: () => renderBloods() });
  root.addEventListener('click', onClick);
  root.addEventListener('change', e => {
    if (e.target.id === 'bdShareCoach') return shareChange(e.target);
    if (IU.onChange(e)) return;
    if (e.target.id === 'lgbDate' && !$('#lgbPhaseRow')?.hidden) { $('#lgbCday').value = ''; fillCycleDay(); }
  });
  root.addEventListener('input', e => { if (RU.onInput(e)) return; if (e.target.id === 'bdSearch') { query = e.target.value; filter(); } });
}

// "Since your last visit" (Edition 2 §4A, 22 Dec 2026): what changed, where each number came from, one next step.
// Every number is a button: tapping it shows the saved source of that one result. No body picture is needed for any of it.
let sinceRef = null, moreOpen = false;
const dShort = d => { const [y, m, dd] = String(d).split('-').map(Number); return `${dd} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m - 1]} ${y}`; };
function sourceHTML(S, ref) {
  const d = BR.sourceOf(S, ref);
  if (!d) return '<div class="bd-source stack" id="bdSource" role="status"><p class="small" style="margin:0">This result is no longer on file.</p></div>';
  const mark = d.printed && d.printedValue && d.printed.includes(d.printedValue) ? `${esc(d.printed.slice(0, d.printed.indexOf(d.printedValue)))}<mark>${esc(d.printedValue)}</mark>${esc(d.printed.slice(d.printed.indexOf(d.printedValue) + d.printedValue.length))}` : esc(d.printed);
  return `<div class="bd-source stack" id="bdSource" role="region" aria-label="Where this number came from" tabindex="-1">
    <span class="eyebrow">Where this number came from</span>
    <p style="margin:0"><b>${esc(d.name)} ${esc(d.value)}</b> · sample of ${esc(d.dateWords)}${d.time ? ` at ${esc(d.time)}` : ''}</p>
    <dl class="bd-src">
      <dt>Source</dt><dd>${esc(d.how)}${d.page != null ? `, page ${d.page}` : ''}</dd>
      ${d.printed ? `<dt>Printed line</dt><dd><span class="bi-snip">${mark}</span></dd>` : ''}
      ${d.column?.header ? `<dt>Table heading</dt><dd><span class="bi-snip">${esc(d.column.header)}</span>${d.column.name ? ` Read from the ${esc(d.column.name)} column.` : ''}</dd>` : ''}
      ${d.dateLine ? `<dt>Date line</dt><dd><span class="bi-snip">${esc(d.dateLine)}</span></dd>` : ''}
      ${d.printedPrevious ? `<dt>Also printed</dt><dd>${esc(d.printedPrevious.column || 'Previous')}: ${esc(d.printedPrevious.raw)}. It had no date on that report, so it was not saved as a result.</dd>` : ''}
      <dt>Lab range</dt><dd>${esc(d.range || 'None saved')}</dd>
      ${d.specimen ? `<dt>Sample type</dt><dd>${esc(d.specimen)}</dd>` : ''}
      <dt>How it was read</dt><dd>${esc(d.method)}${d.pickedBy ? '. You picked this number from the ones printed.' : ''}</dd>
      <dt>Checked</dt><dd>${esc(d.verification)}</dd>
      ${d.quality.length ? `<dt>Notes</dt><dd>${esc(d.quality.join('; '))}</dd>` : ''}
      ${d.corrections.length ? `<dt>Earlier values</dt><dd>${d.corrections.map(c => `${esc(c.text)} (${esc(c.why)}${c.changedAt ? ` on ${esc(dShort(B.dayKey(c.changedAt)))}` : ''})`).join('; ')}</dd>` : ''}
      <dt>Original file</dt><dd>Not kept. Only the result lines are saved.</dd>
    </dl>
    <button type="button" class="linkbtn" data-bdptx>Close</button></div>`;
}
function sinceHTML(S) {
  const m = BR.sinceLast(S, { now: Date.now() }); if (!m) return '';
  // No aria-label: the button's own text (value, date) is its name, so nothing about a value sits in an attribute
  // (the Studio share view checks that no attribute on this page carries a value).
  const pt = p => `<button type="button" class="bd-pt${sinceRef === p.ref ? ' on' : ''}" data-bdpt="${esc(p.ref)}" aria-expanded="${sinceRef === p.ref}"><span class="data">${esc(p.text)}</span><span class="muted small">${esc(dShort(p.date))}</span><span class="bd-vh">, show where this number came from</span></button>`;
  const line = c => `<li data-bdchange="${esc(c.id)}"><span class="bd-ch-name"><b>${esc(c.name)}</b> <span class="small bd-ch-dir" data-dir="${esc(c.direction || 'none')}">${c.direction ? `<span aria-hidden="true">${arrow[c.direction]}</span> ` : ''}${esc(c.change)}</span></span>
      <span class="bd-ch-pts">${pt(c.before)}<span aria-hidden="true" class="muted">→</span>${pt(c.now)}</span></li>`;
  // The first three sit on the first screen with the next step; the rest open with one tap (or stay open while one of them is selected).
  const TOP = 3, top = m.changes.slice(0, TOP), rest = m.changes.slice(TOP), restOpen = rest.some(c => c.now.ref === sinceRef || c.before.ref === sinceRef);
  const arrow = { up: '↑', down: '↓', same: '=' };
  return `<div class="card stack" id="bdSince" aria-labelledby="bdSinceT">
    <b id="bdSinceT">${m.first ? 'Your latest results' : 'Since your last visit'}</b>
    <p class="small" style="margin:0" id="bdSinceLine">${esc(m.headline)}</p>
    <div class="bd-next stack" id="bdSinceNext"><span class="eyebrow">One next step</span><b>${esc(m.next.label)}</b><span class="small">${esc(m.next.why)}</span></div>
    ${m.changes.length ? `<ul class="bd-changes" id="bdChanges">${top.map(line).join('')}</ul>
      ${rest.length ? `<details class="lg-add-fold" id="bdMoreChanges"${restOpen || moreOpen ? ' open' : ''}><summary>${rest.length} more change${rest.length === 1 ? '' : 's'}</summary><ul class="bd-changes">${rest.map(line).join('')}</ul></details>` : ''}
      <p class="muted small" style="margin:0">Up and down describe the number only, not whether a change is good or bad. Tap a number to see where it came from.</p>` : ''}
    ${m.noEarlier.length ? `<details class="lg-add-fold" id="bdNoEarlier"${m.first ? ' open' : ''}><summary>${m.first ? `${m.noEarlier.length} result${m.noEarlier.length === 1 ? '' : 's'} on this report` : `${m.noEarlier.length} with no earlier result to compare`}</summary>
      <ul class="bd-changes">${m.noEarlier.map(c => `<li data-bdchange="${esc(c.id)}"><span class="bd-ch-name"><b>${esc(c.name)}</b></span><span class="bd-ch-pts">${pt(c.now)}</span></li>`).join('')}</ul></details>` : ''}
    ${sinceRef ? sourceHTML(S, sinceRef) : ''}
    ${m.review.length ? `<div class="bd-review stack" id="bdSinceReview" role="status"><span class="small bi-note">${m.review.length} thing${m.review.length === 1 ? '' : 's'} to check before this is complete:</span><ul class="br-plain">${m.review.slice(0, 3).map(u => `<li class="small">${esc(u.text)}</li>`).join('')}</ul>
      <button type="button" class="ghost" data-bropen="${esc(m.key)}">Review this report</button></div>` : ''}
    <button type="button" class="ghost" data-bropen="${esc(m.key)}" id="bdSinceFull">Full list with units and ranges</button>
  </div>`;
}
/** A list drawn already open is not a tap, so it must not open the page around it (js/ux-fold.js data-inner). */
const drawnOpen = html => html.replace(/<details(?=[^>]*\sopen[\s>])/g, '<details data-inner');
/** A part of this page behind one row; it opens as its own page (js/pages.js). Nothing to show: no row. */
const part = (id, title, line, html) => (html.trim() ? `<details class="card fold-more" id="${id}"${testOpen() ? ' open' : ''}><summary><span><b>${title}</b></span>${line ? `<span class="muted small fold-n">${esc(line)}</span>` : ''}</summary><div class="stack fold-body">${drawnOpen(html)}</div></details>` : '');
/** What the plan row says without being opened: a training hold and a waiting answer are never hidden behind a tap. */
function planLine(S) {
  const w = S.bloodPlan; if (!w) return '';
  if (BP.holdActive(w)) return 'Training held until you have seen your doctor';
  const n = BP.active(w).length; return BP.openCard(w) ? 'New: have a look' : n ? `${n}` : '';
}
function sinceLine(S) { const m = BR.sinceLast(S, { now: Date.now() }); return !m ? '' : m.review.length ? `${m.review.length} to check` : m.changes.length ? `${m.changes.length}` : ''; }
let restOpen = null; // the results in range: open or closed as they left it
/** Every result as the same row: the ones that need attention first, the others behind one line when there are many. */
function resultsHTML(need, rest) {
  if (!need.length && !rest.length) return '';
  const open = testOpen() || (restOpen ?? (rest.length <= 6 || !need.length)) || rest.some(x => x.r.entry.id === openNeed);
  const good = rest.every(x => ['Good', 'In range'].includes(x.s.word));
  return `${need.length ? `<div class="bd-need-list" id="bdNeed">${need.map(needLine).join('')}</div>` : ''}
    ${rest.length ? `<details class="lg-add-fold" id="bdRest"${open ? ' open' : ''}><summary>${rest.length}${need.length ? ' other' : ''} result${rest.length === 1 ? '' : 's'}${good ? ' in range' : ''}</summary><div>${rest.map(needLine).join('')}</div></details>` : ''}`;
}
export function renderBloods() {
  if (bloodsMinor(X.S.profile)) return renderMinor();
  const r = $('#bdRest'); if (r && !testOpen()) restOpen = r.open;
  keepOpen($('#lgBloods'), draw);
}
function draw() {
  // Under 18 (js/bloods-age.js, 25 Dec 2026): the safety banner and any training hold stay; no adult range, band, plan
  // idea, supplement card, trend or report is drawn, and nothing can be added. A safety gate: it sits behind no switch.
  const S = X.S, st = store(), sex = S.profile?.sex, latest = B.latestAll(st.bloods, sex, B.resultContext(S)), groups = groupSummary(latest), ch = B.changesSinceLast(st.bloods, sex);
  const adding = IU.active(), lastAt = latest.length ? Math.max(...latest.map(r => r.entry.at)) : null;
  const all = latestOrdered(latest).map(r => ({ r, s: statusOf(r, sex) })), need = all.filter(x => x.s.need), rest = all.filter(x => !x.s.need);
  const noRange = latest.filter(r => statusOf(r, sex).word === 'Needs lab range').length; // never "all good" without ranges (13 Dec 2026 review)
  $('#lgBloods').innerHTML = `
    <div id="bdAlerts">${alertsHTML(S, { where: 'bloods' })}</div>
    ${futureHTML()}
    <div class="card stack bd-head" id="bdHead">
      ${latest.length ? `<p style="margin:0" id="bdHeadLine"><b>Your last results: ${shortDay(lastAt)}</b>${need.length ? ` · ${need.length} need${need.length === 1 ? 's' : ''} attention` : noRange ? ` · ${noRange} need${noRange === 1 ? 's' : ''} the lab range` : ' · all inside your lab\'s ranges'}</p>`
        : '<p style="margin:0" id="bdHeadLine"><b>No results yet</b></p>'}
      ${IU.savedHTML()}
      ${resultsHTML(need, rest)}
      <button type="button" class="cta bd-upload" data-bdup aria-expanded="${uploading || adding}">${adding ? 'Carry on with your report' : 'Add report'}</button>
      <details class="lg-add-fold" id="bdWhat"><summary>What should I bring?</summary>
        ${whatHTML()}</details>
    </div>
    ${latest.length ? part('bdSincePage', 'What changed', sinceLine(S), sinceHTML(S) + trendsHTML(S)) : ''}
    <div class="card stack" id="bdAdd" ${uploading || adding ? '' : 'hidden'}>
      <b id="bdAddTitle">Add report</b>
      ${IU.sourcesHTML()}
      ${IU.reviewHTML()}
      <details class="lg-add-fold" id="bdTypeFold"><summary>Type a result</summary>
      <div class="lg-add">
        <div class="grid2"><label class="field">Test<select id="lgbId">${GROUPS.map(([g, label]) => `<optgroup label="${esc(label)}">${B.MARKERS.filter(m => m.group === g).map(m => `<option value="${m.id}">${esc(m.name)}</option>`).join('')}</optgroup>`).join('')}</select></label>
          <label class="field">Unit<select id="lgbUnit"></select></label></div>
        <div class="grid2"><label class="field">Result<input id="lgbVal" type="number" inputmode="decimal" step="any"></label><label class="field">Sample date<input id="lgbDate" type="date" max="${localDay()}"></label></div>
        <div class="grid2" id="lgbPhaseRow" hidden><label class="field">Cycle day<input id="lgbCday" type="number" inputmode="numeric" min="1" max="60" placeholder="optional"></label>
          <label class="field">Cycle phase<select id="lgbPhase"><option value="">Not sure</option>${B.PHASES.map(p => `<option value="${p.id}">${esc(p.label)}</option>`).join('')}</select></label></div>
        <label class="field" id="lgbTimeRow" hidden>Time of the test<select id="lgbTime">${B.TIMES.map(t => `<option value="${t.id}">${esc(t.label)}</option>`).join('')}</select></label>
        <p class="muted small" id="lgbWhen" style="margin:0" hidden></p>
        <div class="grid2"><label class="field" id="lgbLoLab">Lab range: low<input id="lgbLo" type="number" inputmode="decimal" step="any" placeholder="optional"></label><label class="field">Lab range: high<input id="lgbHi" type="number" inputmode="decimal" step="any" placeholder="optional"></label></div>
        <p class="err small" id="lgbErr" role="alert" hidden></p>
        <button type="button" class="cta" data-lgbadd>Save result</button></div></details>
    </div>
    ${part('bdPlanPage', 'Your plan', planLine(S), `<div id="bpBloods">${bloodsHTML()}</div><div id="cnBloods">${connectionsHTML()}</div>${planHistoryHTML(S)}`)}
    <div id="bdHormones">${hormonesHTML()}</div>
    ${familyHTML(S)}
    <details class="card bd-all" id="bdAll"${openHist ? ' open' : ''}><summary><b>All results and markers</b></summary>
    <div class="stack" style="gap:12px;margin-top:10px">
    <div class="stack" id="bdLatest"><b>Your results</b>
      ${B.lastRemovedToday(store().bloods) ? '<button type="button" class="linkbtn" data-bdundo id="bdUndo">Undo: put the removed result back</button>' : ''}
      ${latest.length ? latestOrdered(latest).map(bloodCard).join('') : '<p class="muted small" style="margin:0" id="bdNone">No results yet. Tap Add report above.</p>'}
      ${ch ? changesHTML(ch) : ''}${retestHTML()}</div>
    <div class="stack">${loopHTML(S)}</div>
    <div class="bd-jump" id="bdJump" role="navigation" aria-label="Blood test groups">
      <label class="field"><span class="sr-only">Search blood tests</span><input type="search" id="bdSearch" placeholder="Search tests" value="${esc(query)}" autocomplete="off"></label>
      <div class="bd-chips">${groups.map(g => `<button type="button" class="chip${g.look ? ' look' : ''}" data-bdjump="${g.slug}">${esc(g.label)}</button>`).join('')}</div>
    </div>
    <div class="stack bd-groups" id="bdGroups">${groups.map(groupHTML).join('')}<p class="muted small" id="bdNoMatch" style="margin:0" hidden>No test with that name.</p></div>
    </div></details>
    ${part('bdReportsPage', 'Reports and sharing', '', `<div id="brReports">${RU.reportsHTML()}</div>${launchFlag('bloodCsv') && latest.length ? `<div class="card stack" id="bdCsvCard"><b>Your results as a spreadsheet file</b>
      <p class="small muted" style="margin:0" id="bdCsvNote">${esc(CSV_NOTE)}</p>
      <button type="button" class="ghost" data-bdcsv id="bdCsv">Download the file (CSV)</button></div>` : ''}
    <label class="check small" id="bdShareWrap"><input type="checkbox" id="bdShareCoach" ${S.profile?.shareBloods === true ? 'checked' : ''}> Share my blood results with my coach</label>
    <p class="muted small" id="bdShareNote" style="margin:0">${S.profile?.shareBloods === true ? `On since ${S.profile.shareBloodsAt ? day(S.profile.shareBloodsAt) : 'you switched it on'}. Switch it off at any time and your coach stops seeing them.` : 'Off. Your coach sees no blood results unless you switch this on.'}</p>`)}
    <p class="muted small bd-foot" style="margin:0">General guidance, not a diagnosis.</p>`;
  const sel = $('#lgbId'), units = () => { $('#lgbUnit').innerHTML = B.marker(sel.value).units.map(u => `<option>${esc(u)}</option>`).join(''); extras(); };
  sel.onchange = units; units();
  $('#lgbDate').value = localDay();
  if (query) filter();
  IU.afterRender();
  renderHormones();
}
/** The Bloods page for a member known to be under 18. Reads the saved results for their name, value and date only. */
function renderMinor() {
  const S = X.S, st = store(), w = S.bloodPlan, host = $('#lgBloods'); if (!host) return;
  uploading = false; openHist = null; editing = null; openNeed = null; sinceRef = null;
  const rows = B.usableLog(st.bloods).filter(B.validEntry).sort((a, b) => b.at - a.at).map(e => { const v = B.shown(e); return { name: B.marker(e.id)?.name || e.id, value: `${e.q ? e.q + ' ' : ''}${v.value} ${v.unit}`.trim(), date: day(e.at) }; });
  host.innerHTML = minorPageHTML({ alerts: alertsHTML(S, { where: 'bloods' }), rows, hold: BP.holdActive(w), canResolve: Object.keys(w?.urgentOpen || {}).length > 0 });
}
/* "What should I bring?" (js/bloods-tests.js): four groups built from her own record. Nothing is listed because of her
   sex, age or goal. A test is "requested" only when she says her clinician asked for it. 23 Dec 2026, female brief. */
const whatList = () => BP.labListFor(X.S);
function whatHTML() {
  const S = X.S, list = whatList(), bring = BT.bringChecklist(list), asked = new Set(list.requested.map(x => x.id));
  const opts = Object.keys(BT.TESTS).filter(id => !asked.has(id));
  return `<p class="small" style="margin:6px 0 0" id="bdBringIntro">Optional. A blood test is your choice, and a partial report is fine.</p>
    ${bring.groups.map(g => `<div class="stack" data-bdgroup="${g.id}" style="gap:2px;margin-top:8px"><b class="small">${esc(g.title)}</b>
      <ul class="small"${g.id === 'requested' ? ' id="bdWhatCore"' : ''} style="margin:0;padding-left:18px">${g.items.map(x => `<li data-bdtest="${esc(x.id)}">${esc(x.text)}${x.note ? `<br><span class="muted">${esc(x.note)}</span>` : ''}${g.id === 'requested' ? ` <button type="button" class="linkbtn" data-bdreqdel="${esc(x.id)}" aria-label="Remove ${esc(x.text)}">Remove</button>` : ''}</li>`).join('')}</ul></div>`).join('')}
    <div class="row" style="gap:8px;margin-top:8px;align-items:flex-end;flex-wrap:wrap"><label class="field" style="flex:1;min-width:180px">My clinician asked for<select id="bdReqId">${opts.map(id => `<option value="${id}">${esc(BT.label(id))}</option>`).join('')}</select></label>
      <button type="button" class="ghost" data-bdreqadd>Add</button></div>
    ${list.timing.length ? `<p class="small" style="margin:8px 0 0"><b>Before you go</b></p>
    <ul class="small" id="bdPrep" style="margin:2px 0 0;padding-left:18px">${list.timing.map(x => `<li data-prep="${x.id}">${esc(x.text)}</li>`).join('')}</ul>` : ''}
    <details class="more-list" id="bdBringNotes"><summary class="small">Good to know</summary><ul class="small" style="margin:4px 0 0;padding-left:18px">${bring.notes.map(t => `<li>${esc(t)}</li>`).join('')}</ul></details>
    ${BT.cardHTML(list, S.profile?.name)}`;
}
async function shareCard(how) {
  const list = whatList(), name = X.S.profile?.name, text = BT.cardText(list, name);
  try {
    if (how === 'image') {
      const blob = await BT.cardPNG(list, name); if (!blob) return;
      const file = new File([blob], 'tests-to-request.png', { type: 'image/png' });
      if (navigator.canShare?.({ files: [file] })) return await navigator.share({ files: [file], title: 'Tests my clinician requested' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'tests-to-request.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); return;
    }
    if (navigator.share) return await navigator.share({ title: 'Tests my clinician requested', text });
    location.href = `https://wa.me/?text=${encodeURIComponent(BT.cardText(list, ""))}`; // no name in a link
  } catch { /* share closed */ }
}
/** Hormone extras on the typing form: cycle day and phase (filled from period tracking when there is one), time. */
function extras() {
  const m = B.marker($('#lgbId').value), fem = X.S.profile?.sex === 'female' || X.S.profile?.gender === 'woman';
  $('#lgbPhaseRow').hidden = !(m.phase && fem); $('#lgbTimeRow').hidden = !m.timed;
  const when = m.when || (m.phase && fem ? 'Your range depends on where you are in your cycle. Enter the range your lab printed for that phase.' : '');
  $('#lgbWhen').hidden = !when; $('#lgbWhen').textContent = when;
  if (m.phase && fem && !$('#lgbCday').value) fillCycleDay();
}
async function fillCycleDay() {
  try {
    const starts = await import('./cycle/ui.js').then(c => c.periodStartsForHair()); if (!starts?.length) return;
    const d = cycleDay($('#lgbDate').value || B.dayKey(Date.now()), starts); if (d && !$('#lgbCday').value) $('#lgbCday').value = d;
  } catch { /* no period tracking: she types it */ }
}
function needLine({ r, s }) {
  const st = store(), tr = B.trend(st.bloods, r.entry.id), prev = tr.length > 1 ? tr[tr.length - 2] : null, open = openNeed === r.entry.id;
  const dir = prev ? B.moveDir(prev.si, r.entry.si) : null; // the one "about the same" rule (js/bloods.js SAME_SHARE)
  return `<button type="button" class="bd-row bd-need ${s.urgent ? 'urgent' : s.need ? 'outside' : ''}" data-bdneed="${esc(r.entry.id)}" aria-expanded="${open}">
      <span class="small">${esc(plainName(r.entry.id))}</span>
      <span class="data small">${val(r.marker, r.entry.unit, r.entry.si, r.entry.q)} <b class="bd-word">${s.word}</b>${dir ? ` <span aria-label="${dir === 'same' ? 'about the same as last time' : dir === 'up' ? 'up since last time' : 'down since last time'}">${ARROW[dir]}</span>` : ''}</span></button>
    ${open ? `<div class="bd-detail stack" id="bdDetail" style="gap:6px">${detailHTML(r, s, prev)}</div>` : ''}`;
}
function detailHTML(r, s, prev) {
  const sex = X.S.profile?.sex, rule = RULES.find(x => x.id === s.rule);
  const why = rule ? BP.whyText(rule, r.entry, BP.rangeOf(rule, r.entry, sex), prev) : `${r.marker.name} ${val(r.marker, r.entry.unit, r.entry.si, r.entry.q)}`;
  const doctor = r.marker.hormone || s.urgent || (rule && !rule.low && !rule.high) || (rule && (rule.doctorOnly || []).includes(BP.band(rule, r.entry, sex).side));
  const changes = s.rule ? ruleChangesHTML(s.rule) : '', tr = B.trend(store().bloods, r.entry.id);
  const chart = tr.length > 1 ? chartSVG(store().bloods, r.marker.id, sex, { unit: r.entry.unit }) : '';
  // A result that needs nothing: its own line and the graph, no "why" and no doctor line made up for it.
  if (!s.need) return `<p class="small" style="margin:0">${esc(s.note || (r.level === 'urgent' || r.level === 'review' ? r.text : SHORT[r.level]?.(r) || r.text || ''))}</p>${chart}
    <button type="button" class="linkbtn" data-lghist="${esc(r.entry.id)}">History and edit</button>`;
  const phase = r.entry.phase || r.entry.cycleDay ? `<p class="muted small" style="margin:0">Tested ${r.entry.cycleDay ? `on cycle day ${r.entry.cycleDay}` : ''}${r.entry.phase ? ` (${B.PHASES.find(p => p.id === r.entry.phase)?.label.toLowerCase()})` : ''}.</p>` : '';
  return `<p class="small" style="margin:0"><b>Why:</b> ${esc(why)}</p>${phase}
    ${s.urgent ? '<p class="small" style="margin:0"><b>Please see your doctor soon about this result.</b></p>' : doctor ? '<p class="small" style="margin:0">Talk to your doctor about this result. No change to your plan.</p>' : ''}
    ${r.marker.when ? `<p class="muted small" style="margin:0">${esc(r.marker.when)}</p>` : ''}
    ${changes ? `<span class="small"><b>Changes to your plan</b></span>${changes}` : ''}
    ${chart}
    <button type="button" class="linkbtn" data-lghist="${esc(r.entry.id)}">History and edit</button>`;
}
function retestHTML() {
  // 14 Dec 2026 5/5 work (bloods): a retest whose date has passed is said first, and stays until a newer result is saved.
  const all = BP.retestList(X.S), due = all.filter(x => x.due), xs = all.filter(x => !x.due).slice(0, 4);
  return (due.length ? `<p class="small" style="margin:0" id="bdRetestDue"><b>Retest due:</b> ${due.map(x => `${esc(x.name)} (since ${esc(x.date)})`).join('; ')}. A new result shows whether your plan changes are working.</p>` : '')
    + (xs.length ? `<p class="muted small" style="margin:0" id="bdRetest">Retest, if your doctor agrees: ${xs.map(x => `${esc(x.name)} around ${day(x.at)}`).join('; ')}.</p>` : '');
}
/* ---- 14 Dec 2026 5/5 work (bloods): direction across uploads, the dated plan record, and the family link ---- */
function trendsHTML(S) {
  const xs = BP.trajectories(S); if (!xs.length) return '';
  const n = k => xs.filter(x => x.dir === k).length, head = [n('worsening') + n('crossed') ? `${n('worsening') + n('crossed')} to show your doctor` : '', n('improving') ? `${n('improving')} improving` : '', n('steady') ? `${n('steady')} steady` : ''].filter(Boolean).join(' · ');
  return `<details class="card" id="bdTrends"><summary><b>How your results are moving</b><span class="muted small bd-line"> ${esc(head || `${xs.length} with two or more results`)}</span></summary>
    <ul class="small" style="margin:8px 0 0;padding-left:1.1em">${xs.map(x => `<li data-bdtrend="${esc(x.id)}" data-dir="${x.dir}">${esc(x.text)}</li>`).join('')}</ul>
    <p class="muted small" style="margin:6px 0 0">${esc(BP.TRAJ_NOTE)}</p></details>`;
}
function planHistoryHTML(S) {
  const xs = BP.planHistory(S); if (!xs.length) return '';
  return `<details class="card" id="bdPlanHistory"><summary><b>What your results changed in your plan</b><span class="muted small bd-line"> ${xs.length} update${xs.length === 1 ? '' : 's'}</span></summary>
    <div class="stack" style="gap:8px;margin-top:8px">${xs.slice(0, 12).map(h => `<div class="small"><b>${esc(h.date)}</b>${h.sample ? ` <span class="muted">(results from ${esc(h.sample)})</span>` : ''}<ul style="margin:2px 0 0;padding-left:1.1em">${h.lines.map(l => `<li>${esc(l.text)}${l.why ? ` <span class="muted">Why: ${esc(l.why)}</span>` : ''}</li>`).join('')}</ul></div>`).join('')}</div></details>`;
}
function familyHTML(S) {
  let link; try { const bloods = store().bloods.map(b => ({ id: b.id, at: b.at })); link = BP.familyLink(S, { ask: FAM.markersToAsk(S, { bloods }), emphasis: FAM.emphasis(S) }); } catch { return ''; }
  if (!link.ask.length) return '';
  return `<details class="card" id="bdFamily"><summary><b>From your family history</b><span class="muted small bd-line"> private to this phone</span></summary>
    <ul class="small" style="margin:8px 0 0;padding-left:1.1em">${link.ask.map(a => `<li data-bdfam="${esc(a.id)}"><b>${esc(a.label)}</b> (you noted: ${esc(a.because.join(', ').toLowerCase())}). ${a.trend ? esc(a.trend.text) : a.onFile ? 'One result saved. Take it to your next appointment.' : 'No result saved yet. Worth asking your doctor about.'}</li>`).join('')}
    ${link.overlap.map(t => `<li>${esc(t)}</li>`).join('')}</ul>
    <p class="muted small" style="margin:6px 0 0">Your doctor decides which tests you need. Family history is not a diagnosis. <button type="button" class="linkbtn" data-go="family">Open Family history</button></p></details>`;
}

function groupHTML(g) {
  const missing = g.markers.filter(m => !g.results.some(r => r.marker.id === m.id));
  return `<details class="card bd-group" id="bd-${g.slug}" data-bdgroup="${g.slug}"${g.results.some(r => r.entry.id === openHist) ? ' open' : ''}>
    <summary><b>${esc(g.label)}</b><span class="muted small bd-line${g.look ? ' look' : ''}">${groupLine(g)}</span></summary>
    <div class="stack bd-rows">${latestOrdered(g.results).map(r => `<button type="button" class="bd-row ${r.level}" data-bdname="${esc(r.marker.name.toLowerCase())}" data-lghist="${esc(r.entry.id)}" data-bdgo><span class="small">${esc(r.marker.name)}</span><span class="data small">${val(r.marker, r.entry.unit, r.entry.si, r.entry.q)}</span></button>`).join('')}
    ${missing.map(m => `<div class="bd-row bd-empty" data-bdname="${esc(m.name.toLowerCase())}"><span class="small">${esc(m.name)}</span><button type="button" class="linkbtn" data-bdaddid="${m.id}" aria-label="Add a ${esc(m.name)} result">Add</button></div>`).join('')}</div></details>`;
}
/** Search: show matching rows only, open the groups that have them. */
function filter() {
  const q = query.trim().toLowerCase(); let any = false;
  for (const d of document.querySelectorAll('#bdGroups [data-bdgroup]')) {
    let n = 0; for (const r of d.querySelectorAll('.bd-row')) { const hit = !q || r.dataset.bdname.includes(q); r.hidden = !hit; if (hit) n++; }
    d.hidden = !!q && !n; if (q && n) d.open = true; if (n) any = true;
  }
  const nm = $('#bdNoMatch'); if (nm) nm.hidden = !q || any;
}

/** Upload → Act → Retest → See the change. Each step is a button that goes to the part of the page for it. */
export function loopHTML(S, now = Date.now()) {
  const l = P.bloodLoop(S.longevity?.bloods || [], S.profile?.sex, now);
  const step = (name, i) => { const cls = i === l.step ? 'now' : l.done[i] ? 'done' : 'todo';
    return `<li class="${cls}"${i === l.step ? ' aria-current="step"' : ''}><button type="button" data-bdloop="${i}"><span class="pic-step-n" aria-hidden="true">${l.done[i] && i !== l.step ? '✓' : i + 1}</span><span>${esc(name)}</span>${cls === 'done' ? '<span class="sr-only"> (done)</span>' : ''}</button></li>`; };
  return `<div class="pic-loop-wrap" id="lgLoop"><span class="eyebrow">Your bloods loop</span>
    <ol class="pic-loop">${P.LOOP.map(step).join('')}</ol>
    <p class="small" style="margin:0" id="lgLoopLine">${esc(P.loopLine(l, now))}</p></div>`;
}
const LOOP_TO = ['#bdAdd', '#bdLatest', '#bdAdd', '#lgChanges'];

const ARROW = { up: '↑', down: '↓', same: '→' };
const WHERE = { within: 'within', above: 'above', below: 'below' };
const val = (m, u, si, q) => `${q ? esc(q) + ' ' : ''}${B.show(m, u, si)} ${esc(u)}`;
function changesHTML(ch) {
  const item = c => `<li class="lg-ch${c.moved ? ' moved' : ''}"><b>${esc(c.marker.name)}</b> <span class="data">${B.show(c.marker, c.now.unit, c.prev.si)} → ${val(c.marker, c.now.unit, c.now.si, c.now.q)}</span> <span aria-label="${c.dir === 'same' ? 'about the same' : c.dir === 'up' ? 'went up' : 'went down'}">${ARROW[c.dir]}</span>${c.moved ? `<br><span class="small">Was ${WHERE[c.before]} the range, now ${WHERE[c.after]} it.</span>` : ''}</li>`;
  return `<details class="lg-changes" id="lgChanges"><summary class="small"><b>Changed since your last report</b> · ${ch.items.length}</summary>
    <span class="muted small">${day(new Date(ch.from + 'T12:00').getTime())} → ${day(new Date(ch.to + 'T12:00').getTime())}</span>
    <ul class="lg-ch-list">${ch.items.map(item).join('')}</ul></details>`;
}
/** One test: latest value, one line, and its history in a fold. Urgent and review lines stay in full (safety). */
function bloodCard(r) {
  const st = store(), u = r.entry.unit, tr = B.trend(st.bloods, r.entry.id), prev = tr.length > 1 ? tr[tr.length - 2] : null, open = openHist === r.entry.id;
  const dir = prev ? B.moveDir(prev.si, r.entry.si) : null; // the one "about the same" rule (js/bloods.js SAME_SHARE)
  const line = r.level === 'urgent' || r.level === 'review' ? r.text : SHORT[r.level](r);
  return `<div class="lg-blood ${r.level}" data-lgcard="${esc(r.entry.id)}"><div class="lg-blood-top"><b>${esc(r.marker.name)}</b><span class="data">${val(r.marker, u, r.entry.si, r.entry.q)}${dir ? ` <span aria-label="${dir === 'same' ? 'about the same as last time' : dir === 'up' ? 'up since last time' : 'down since last time'}">${ARROW[dir]}</span>` : ''}</span></div>
    <span class="small">${esc(line)}</span>
    <button type="button" class="linkbtn" data-lghist="${esc(r.entry.id)}" aria-expanded="${open}" aria-label="${open ? 'Hide' : 'More about'} ${esc(r.marker.name)}">${open ? 'Hide' : 'More'}</button>
    ${open ? histHTML(r, tr) : ''}</div>`;
}
const SHORT = {
  // No printed range: lead with what's missing, never a reassurance (13 Dec 2026 review, clinical.md missing range).
  outside: r => r.rangeSource !== 'lab' ? `Needs the lab range · ${day(r.entry.at)}. ${r.where === 'above' ? 'Above' : 'Below'} the typical adult range (for information only): add the range from your report.` : `${r.where === 'above' ? 'Above' : 'Below'} the range · ${day(r.entry.at)}. Worth asking your doctor.`,
  within: r => r.rangeSource !== 'lab' ? `Needs the lab range · ${day(r.entry.at)}. Add the range from your report; the typical adult range is for information only.` : `Within the range · ${day(r.entry.at)}`,
  none: r => `No range saved · ${day(r.entry.at)}`,
};
const editRowHTML = (m, e) => `<li class="lg-hist-row editing"><div class="grid2"><label class="field">Result (${esc(e.unit)})<input id="lgeVal" type="number" inputmode="decimal" step="any" value="${esc(B.shown(e).value)}"></label>
      <label class="field">Sample date<input id="lgeDate" type="date" value="${B.sampleDay(e)}" max="${localDay()}"></label></div><p class="err small" id="lgeErr" role="alert" hidden></p>
      <div class="row" style="gap:12px"><button type="button" class="cta" data-lgesave="${esc(e.resultId)}">Save</button><button type="button" class="linkbtn" data-lgecancel>Cancel</button></div></li>`;
/** 26 Dec 2026 (audit T08): results already saved with a date after today. Kept, never used, and shown so the date can be put right. */
function futureHTML() {
  const rows = B.futureRows(store().bloods); if (!rows.length) return '';
  return `<div class="alert assess stack" id="bdFuture"><b>${rows.length === 1 ? 'One result has' : `${rows.length} results have`} a date in the future</b>
    <span class="small">The app keeps ${rows.length === 1 ? 'it but does not use it' : 'them but does not use them'} for anything until the sample date is right.</span>
    <ul class="lg-hist-list">${rows.map(e => { const m = B.marker(e.id), s = B.shown(e); return editing === e.resultId ? editRowHTML(m, e)
      : `<li class="lg-hist-row"><span><b>${esc(m.name)}</b> <span class="data">${e.q ? esc(e.q) + ' ' : ''}${esc(s.value)} ${esc(s.unit)}</span> <span class="muted small">${day(e.at)}</span></span>
      <span class="row" style="gap:10px"><button type="button" class="linkbtn" data-lgedit="${esc(e.resultId)}" aria-label="Correct the ${esc(m.name)} result dated ${day(e.at)}">Edit</button><button type="button" class="linkbtn del" data-lgdel="${esc(e.resultId)}" aria-label="Remove the ${esc(m.name)} result dated ${day(e.at)}">Remove</button></span></li>`; }).join('')}</ul></div>`;
}
function histHTML(r, tr) {
  const m = r.marker;
  const rows = [...tr].reverse().map(e => {
    const key = e.resultId; // this row's own lasting ID (26 Dec 2026, audit T09), never the test and time
    if (editing === key) return editRowHTML(m, e);
    return `<li class="lg-hist-row"><span><span class="data">${val(m, e.unit, e.si, e.q)}</span> <span class="muted small">${day(e.at)}${e.lo != null || e.hi != null ? ` · lab range ${e.lo != null ? B.show(m, e.unit, e.lo) : ''}${e.lo != null && e.hi != null ? '–' : e.hi != null ? 'up to ' : ' and above'}${e.hi != null ? B.show(m, e.unit, e.hi) : ''}` : ''}</span></span>
      <span class="row" style="gap:10px"><button type="button" class="linkbtn" data-lgedit="${esc(key)}" aria-label="Correct the ${esc(m.name)} result of ${day(e.at)}">Edit</button><button type="button" class="linkbtn del" data-lgdel="${esc(key)}" aria-label="Remove the ${esc(m.name)} result of ${day(e.at)}">Remove</button></span></li>`;
  }).join('');
  const chart = tr.length > 1 ? chartSVG(store().bloods, m.id, X.S.profile?.sex, { unit: r.entry.unit }) : '';
  return `<div class="lg-hist">${r.level === 'outside' ? `<p class="small" style="margin:0">${esc(r.text)}</p>` : ''}${chart ? `${chart}<span class="muted small">Shaded: ${tr.some(e => e.lo != null || e.hi != null) ? 'your lab\'s range' : 'the typical adult range'}.</span>` : ''}<ul class="lg-hist-list">${rows}</ul></div>`;
}

function openType(id) {
  uploading = true; if (!$('#bdTypeFold')?.offsetParent) renderBloods();
  const f = $('#bdTypeFold'); if (!f) return; f.open = true;
  if (id) { $('#lgbId').value = id; $('#lgbId').onchange(); }
  f.scrollIntoView({ block: 'center', behavior: 'smooth' }); setTimeout(() => $('#lgbVal')?.focus(), 250);
}
function onClick(e) {
  if (bloodsMinor(X.S.profile)) { if (e.target.closest('[data-bp="resolve"]')) setTimeout(renderBloods, 0); return; } // under 18: nothing on this page adds, edits or reads a result
  const card = e.target.closest('[data-bdcard]'); if (card) { shareCard(card.dataset.bdcard); return; }
  { // "My clinician asked for": her own word adds or removes a requested test (js/bloods-tests.js). Nothing is assumed.
    const add = e.target.closest('[data-bdreqadd]'), del = e.target.closest('[data-bdreqdel]');
    if (add || del) { const ch = add ? BT.addRequest(X.S, $('#bdReqId')?.value) : BT.removeRequest(X.S, del.dataset.bdreqdel); if (ch) X.persist(); renderBloods(); const el = $('#bdWhat'); if (el) el.open = true; return; } }
  if (e.target.closest('[data-bdcsv]')) { // made here, saved by the phone; no request leaves the app
    if (!launchFlag('bloodCsv')) return;
    const f = bloodsCSV(X.S, { now: Date.now() }); if (!f) return X.toast('No confirmed results to put in a file yet.');
    const url = URL.createObjectURL(new Blob([f.text], { type: f.mime })), a = document.createElement('a'); a.href = url; a.download = f.name; a.rel = 'noopener'; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    return X.toast(`${f.rows} result${f.rows === 1 ? '' : 's'} saved to this phone as ${f.name}. Nothing was sent.`);
  }
  const st = store(), del = e.target.closest('[data-lgdel]');
  if (e.target.closest('[data-bdup]')) { uploading = !uploading || IU.active(); renderBloods(); if (uploading && canScan() && !IU.active() && !testOpen()) IU.scanNative(); /* iPhone: straight to its chooser (PDF, photos or camera) */ if (uploading) $('#bdAdd')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); return; }
  const nd = e.target.closest('[data-bdneed]'); if (nd) { openNeed = openNeed === nd.dataset.bdneed ? null : nd.dataset.bdneed; return renderBloods(); }
  { const mc = document.querySelector('#bdMoreChanges'); if (mc) moreOpen = mc.open; }
  { const pt = e.target.closest('[data-bdpt]'); if (pt) { sinceRef = sinceRef === pt.dataset.bdpt ? null : pt.dataset.bdpt; renderBloods(); const el = $('#bdSource'); if (el) { el.scrollIntoView({ block: 'nearest' }); el.focus({ preventScroll: true }); } return; } }
  if (e.target.closest('[data-bdptx]')) { sinceRef = null; renderBloods(); return; }
  const toReport = !!e.target.closest('[data-bropen]');
  if (IU.onClick(e) || RU.onClick(e)) { if (toReport) { openTo($('#brCard')); $('#brCard')?.scrollIntoView({ block: 'start' }); } return; }
  const ad = e.target.closest('[data-bdaddid]'); if (ad) return openType(ad.dataset.bdaddid);
  const lp = e.target.closest('[data-bdloop]');
  if (lp) { if ([0, 2].includes(+lp.dataset.bdloop)) { uploading = true; renderBloods(); } const el = $(LOOP_TO[+lp.dataset.bdloop]) || $('#bdLatest'); if (el?.tagName === 'DETAILS') el.open = true; el?.scrollIntoView({ block: 'start', behavior: 'smooth' }); return; }
  const jp = e.target.closest('[data-bdjump]');
  if (jp) { const g = $(`#bd-${jp.dataset.bdjump}`); if (g) { g.open = true; g.scrollIntoView({ block: 'start', behavior: 'smooth' }); } return; }
  const hs = e.target.closest('[data-lghist]');
  if (hs) { const all = $('#bdAll'); if (all) all.open = true; const id = hs.dataset.lghist, fromGroup = hs.hasAttribute('data-bdgo') || !!hs.closest('#bdHead'); openHist = fromGroup || openHist !== id ? id : null; inAll = !!hs.closest('#bdAll'); editing = null; renderBloods(); $(`[data-lgcard="${CSS.escape(id)}"]`)?.scrollIntoView({ block: fromGroup ? 'start' : 'nearest', behavior: fromGroup ? 'smooth' : 'auto' }); return; }
  const ed = e.target.closest('[data-lgedit]'); if (ed) { editing = ed.dataset.lgedit; return renderBloods(); }
  if (e.target.closest('[data-lgecancel]')) { editing = null; return renderBloods(); }
  const es = e.target.closest('[data-lgesave]');
  if (es) {
    const old = B.liveResult(st.bloods, es.dataset.lgesave); if (!old) { editing = null; return renderBloods(); } // changed in another window: draw what is there now
    const id = old.id, on = $('#lgeDate').value, at = on && on !== B.sampleDay(old) ? new Date(on + 'T12:00').getTime() : old.at; // the same day keeps the sample's own time
    const r = B.readResult({ id, value: $('#lgeVal').value, unit: old.unit, at });
    $('#lgeErr').hidden = r.ok; $('#lgeErr').textContent = r.error || ''; if (!r.ok) return;
    // 22 Dec 2026 (one-phone brief §3): a correction never rewrites the record. The old value stays as history
    // (superseded, out of every view); the new one carries the same draw, range and sign, and when it was corrected.
    const { superseded, supersededWhy, ...keep } = old, next = { ...keep, si: r.entry.si, value: r.entry.value, at };
    if (at !== old.at) { delete next.draw; next.drawDate = on; delete next.drawTime; delete next.drawConfirmed; }
    // The row being edited is the one on screen: it is named. Nothing else may go with it.
    saveBloods(X.S, () => { const s = store(); s.bloods = B.correctEntry(s.bloods, B.liveResult(s.bloods, old.resultId), next, Date.now()); }, { named: [old.resultId], done: () => { editing = null; X.persist(); X.onSaved?.(); renderBloods(); X.toast(`${B.marker(id).name} corrected. The earlier value is kept as history.`); } }); return;
  }
  if (e.target.closest('[data-lgbadd]')) {
    const at = $('#lgbDate').value ? new Date($('#lgbDate').value + 'T12:00').getTime() : Date.now();
    const r = B.readResult({ id: $('#lgbId').value, value: $('#lgbVal').value, unit: $('#lgbUnit').value, labLow: $('#lgbLo').value, labHigh: $('#lgbHi').value, at,
      ...($('#lgbPhaseRow').hidden ? {} : { phase: $('#lgbPhase').value, cycleDay: $('#lgbCday').value }), ...($('#lgbTimeRow').hidden ? {} : { time: $('#lgbTime').value }) });
    $('#lgbErr').hidden = r.ok; $('#lgbErr').textContent = r.error || '';
    if (!r.ok) return;
    saveBloods(X.S, () => { const s = store(), mg = B.mergeResults(s.bloods, [{ ...r.entry, via: 'typed', drawDate: B.dayKey(at) }]); s.bloods = mg.log; return mg; }, { done: mg => { X.persist(); X.onSaved?.(); renderBloods();
    if (mg.same) X.toast('That result is already saved for that day.');
    else X.toast(`${B.marker(r.entry.id).name} saved`);
    if (B.assess(r.entry, X.S.profile?.sex, B.resultContext(X.S)).level === 'urgent') X.toast('This result needs medical attention today. See the card.'); } });
    return;
  }
  if (del) { // removed results are marked, not erased, so Undo works and nothing reads them (js/bloods.js isLive)
    saveBloods(X.S, () => B.removeResult(store().bloods, del.dataset.lgdel), { named: [del.dataset.lgdel], done: hit => { // the row she tapped shows its number
      if (!hit) return renderBloods();
      const id = hit.id; X.persist(); X.onSaved?.(); renderBloods(); X.toast(`${B.marker(id)?.name || 'Result'} removed. Undo is at the top of Your results.`); } }); return;
  }
  if (e.target.closest('[data-bdundo]')) { const last = B.lastRemovedToday(st.bloods); if (!last) return renderBloods();
    saveBloods(X.S, () => B.restoreResult(store().bloods, last.resultId), { cancel: () => renderBloods(), done: hit => { if (!hit) return renderBloods(); X.persist(); X.onSaved?.(); renderBloods(); X.toast('Result put back.'); } }); return; }
}
// Sharing blood results with a coach: the choice, and when it was made, are recorded; switching off takes effect at once.
function shareChange(box) {
  const p = (X.S.profile ||= {}); p.shareBloods = box.checked; p.shareBloodsAt = Date.now(); X.persist();
  const n = $('#bdShareNote'); if (n) n.textContent = box.checked ? `On since ${day(p.shareBloodsAt)}. Switch it off at any time and your coach stops seeing them.` : 'Off. Your coach sees no blood results unless you switch this on.';
  X.toast(box.checked ? 'Your coach can see your blood results.' : 'Your coach no longer sees your blood results.');
}
