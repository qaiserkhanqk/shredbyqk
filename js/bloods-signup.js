// Sign-up: an optional bloods step near the end (#obBloods, after sleep and stress, before the plan). Three choices:
// "Upload now" (report photo on the iPhone, a PDF, or typing results; every value is ticked by the person before it
// is saved), "I'll do it later", "I don't have any". Results saved here are in the first plan (js/bloodsplan.js runs
// when sign-up finishes) and the first card says what changed. Skipping changes nothing; a skip gets one reminder a
// week later (js/bloodsplan.js nudgeDue): one a week at most, with no cap; snooze and stop are respected. Everything is read on the phone; nothing goes to an AI server.
import { tooBig } from './import-guard.js';
import * as B from './bloods.js';
import { readReport } from './bloodread.js';
import { pdfLines } from './pdftext.js';
import { looksGenetic, GENETIC_TEXT, GENETIC_NEXT } from './blood-upload-guard.js';
import { coverage, coverageLine } from './bloods-coverage.js';
import { saveBloods, waitingUrgent } from './blood-guard.js';
import * as I from './bloodimport.js';
import { alertsHTML } from './bloodalerts-ui.js';

// The tests that can be typed in at sign-up (the common ones); hormones are added on the Bloods page. Not a list to ask for.
export const SIGNUP_MARKERS = Object.freeze(['hb', 'ferritin', 'vitd', 'b12', 'hba1c', 'glucose', 'chol', 'ldl', 'hdl', 'tg', 'hscrp', 'tsh', 'alt', 'creat', 'egfr']);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = q => document.querySelector(q);
let X = null, open = false, found = [], keep = new Set(), day = '', note = '', mine = false;

/** x: { S(), persist(), next(), toast(t) } */
export function initBloodsSignup(x) {
  X = x;
  const root = $('#obBloods'); if (!root) return;
  root.addEventListener('click', onClick);
  root.addEventListener('change', onChange);
  render();
}
// 26 Dec 2026 (launch audit E01): results read from a report are saved only after she says the report is hers. Ticking the
// values is a different check. Results she typed herself do not ask.
const fromReport = () => found.some((f, i) => keep.has(i) && f.entry?.via !== 'typed');
const canScan = () => !!globalThis.Capacitor?.Plugins?.TextScan;

/** 23 Dec 2026 (female brief, Layer 2): sign-up offers NO test list. This step can come before the health question,
 *  so nothing here may depend on life stage, and nothing is suggested from sex, age or a goal. It says only that a blood
 *  test is optional and where the "What should I bring?" checklist lives. */
function testsHTML() {
  return `<details class="lg-add-fold" id="obbTests"><summary class="small">Do I need a blood test?</summary>
    <p class="small" style="margin:6px 0 0">No. You do not need a blood test to use the app.</p>
    <p class="muted small" style="margin:4px 0 0">If your clinician has asked for tests, the Bloods page has a short "What should I bring?" checklist.</p></details>`;
}
/** An urgent value read or typed here is kept as an unfinished report at once (30 Dec 2026): the same warning shows here, on Home
 *  and on Blood results, and the save step asks before it is dropped, whatever she does next. */
function park(d) {
  const S = X.S(), aside = new Set(I.setAside(d, S.profile?.name || '').map(x => x.ci));
  if (aside.size < d.collections.length && d.members) { d.collections = d.collections.filter((c, ci) => !aside.has(ci)); for (const c of d.collections) delete c.member; delete d.members; } // a family report: only her own pages wait
  if (!waitingUrgent(S, d).length) return;
  for (const c of d.collections) { c.signup = true; dated(c); }
  saveBloods(S, () => { const cur = I.savedDraft(S); I.keepDraft(S, cur ? { ...cur, ...(d.members ? { members: [...(cur.members || []), ...d.members] } : {}), collections: [...cur.collections, ...d.collections] } : d); I.savedDraft(S); }); X.persist();
}
/** Sign-up saves everything under one day: what waits follows it. */
const dated = c => { if (day) Object.assign(c, { date: day, dateWhy: '', key: `${day}|${c.time || ''}` }); };
function redate() { const S = X.S(), d = I.savedDraft(S); if (!d?.collections.some(c => c.signup)) return; for (const c of d.collections) if (c.signup) dated(c); saveBloods(S, () => I.keepDraft(S, d)); X.persist(); }
/** The sign-up part of the unfinished report has been answered: the rest of it stays. */
function unpark(S) { const d = I.savedDraft(S), rest = (d?.collections || []).filter(c => !c.signup); if (d && rest.length < d.collections.length) I.keepDraft(S, rest.length ? { ...d, collections: rest } : null); }
export function render() {
  const t = $('#obBloodsTests'); if (t) t.innerHTML = open ? '' : testsHTML();
  const el = $('#obBloodsBody'); if (!el) return;
  if (!open) { el.innerHTML = ''; return; }
  const n = keep.size;
  el.innerHTML = `<div class="stack ob-bloods-up" id="obBloodsUp" style="gap:10px">${alertsHTML(X.S(), { where: 'bloods' })}
    ${canScan() ? '<button type="button" class="ghost" data-obb="scan">Photo of the report</button>' : ''}
    <label class="ghost file-btn">Choose a PDF<input type="file" id="obbPdf" accept="application/pdf,.pdf" hidden></label>
    <details class="lg-add-fold" id="obbTypeFold"><summary>Type a result</summary><div class="lg-add">
      <div class="grid2"><label class="field">Test<select id="obbId">${SIGNUP_MARKERS.map(id => `<option value="${id}">${esc(B.marker(id).name)}</option>`).join('')}</select></label>
      <label class="field">Unit<select id="obbUnit">${B.marker(SIGNUP_MARKERS[0]).units.map(u => `<option>${esc(u)}</option>`).join('')}</select></label></div>
      <label class="field">Result<input id="obbVal" type="number" inputmode="decimal" step="any"></label>
      <p class="err small" id="obbErr" role="alert" hidden></p>
      <button type="button" class="ghost" data-obb="add">Add</button></div></details>
    ${note ? `<p class="small" role="status" id="obbNote" style="margin:0">${esc(note)}</p>` : ''}
    ${found.length ? `<div class="stack" id="obbReview" style="gap:6px"><span class="eyebrow">Check each result</span>
      <p class="muted small" style="margin:0">Tick each one that matches your report. Nothing is saved until you tick it.</p>
      <label class="field">Sample date<input id="obbDate" type="date" value="${esc(day)}" max="${B.dayKey(Date.now())}"></label>
      ${found.map((f, i) => `<label class="lg-found"><input type="checkbox" data-obbkeep="${i}" ${keep.has(i) ? 'checked' : ''} aria-label="${esc(f.name)} ${f.value} ${esc(f.unit)} matches my report"><span><b>${esc(f.name)}</b> <span class="data">${f.value} ${esc(f.unit)}</span></span></label>`).join('')}
      ${fromReport() ? `<label class="check small"><input type="checkbox" id="obbMine" ${mine ? 'checked' : ''}> This report is mine: these are my own results</label>` : ''}</div>` : ''}
    <button type="button" class="cta" data-obb="save" ${n && day && (mine || !fromReport()) ? '' : 'disabled'}>${n && !mine && fromReport() ? 'Say whose report this is' : n ? `Save ${n} and continue` : 'Tick a result to save'}</button>
  </div>`;
}
const setFound = (xs, msg = '') => {
  found = [...found, ...xs]; note = msg; if (xs.length) mine = false; // another report: asked again
  day ||= xs.find(x => x.date)?.date || '';
  render();
};
async function fromLines(lines, { name = '', pages = 0, textPages = null } = {}) {
  // 23 Dec 2026: a DNA data file is refused before anything is read. None of it is kept (js/blood-upload-guard.js).
  if (looksGenetic(lines || [], { name }).genetic) { note = `${GENETIC_TEXT} ${GENETIC_NEXT}`; return render(); }
  const r = readReport(lines || []);
  if (r.rejected === 'genetic') { note = `${GENETIC_TEXT} ${GENETIC_NEXT}`; return render(); }
  if (r.date?.date && !day) day = r.date.date;
  park(I.draftFrom(lines || [], { now: Date.now(), source: 'signup', sex: X.S().profile?.sex }));
  // The coverage line uses real counts only: what can be checked, what needs help, pages that could not be read.
  const cov = coverage({ ready: r.found.length, help: r.unreadable.length + (r.needUnit?.length || 0), pagesUnread: textPages == null ? 0 : Math.max(0, pages - textPages) });
  setFound(r.found, cov.total || cov.pagesUnread ? `${coverageLine(cov)}.${r.unreadable.length ? ` Type these in: ${r.unreadable.slice(0, 6).join(', ')}.` : ''}` : 'Couldn\'t read any results. Try a sharper photo, or type them.');
}
async function onChange(e) {
  if (e.target.id === 'obbId') { $('#obbUnit').innerHTML = B.marker(e.target.value).units.map(u => `<option>${esc(u)}</option>`).join(''); return; }
  if (e.target.id === 'obbMine') { mine = e.target.checked; render(); return; }
  if (e.target.id === 'obbDate') { day = e.target.value; redate(); render(); return; }
  if (e.target.matches('[data-obbkeep]')) { const i = +e.target.dataset.obbkeep; e.target.checked ? keep.add(i) : keep.delete(i); render(); return; }
  if (e.target.id === 'obbPdf' && e.target.files?.[0]) {
    { const big = tooBig(e.target.files[0], 'pdf'); if (big) { note = big; return render(); } } // 23 Dec 2026 (js/import-guard.js)
    if (looksGenetic([], { name: e.target.files[0].name }).genetic) { note = `${GENETIC_TEXT} ${GENETIC_NEXT}`; return render(); } // refused by its name, before it is opened
    note = 'Reading the PDF…'; render();
    try {
      const out = await pdfLines(await e.target.files[0].arrayBuffer());
      if (out.error === 'locked') { note = 'That PDF is password-protected. Type the results instead.'; return render(); }
      if (out.image || out.error) { note = 'This PDF is a scanned picture, so it can\'t be read here. Take a photo of the report instead, or type the results.'; return render(); }
      await fromLines(out.lines, { name: e.target.files[0].name, pages: out.pages || 0, textPages: out.textPages ?? null });
    } catch { note = 'Couldn\'t read that PDF. Type the results instead.'; render(); }
  }
}
async function onClick(e) {
  const c = e.target.closest('[data-obchoice]');
  if (c) {
    const how = c.dataset.obchoice, S = X.S(), lg = (S.longevity ||= {});
    if (how === 'now') { open = true; render(); $('#obBloodsUp')?.scrollIntoView({ block: 'start' }); return; }
    lg.signup = { at: Date.now(), choice: how }; X.persist(); return X.next();
  }
  const b = e.target.closest('[data-obb]'); if (!b) return;
  if (b.dataset.obb === 'scan') {
    try { const r = await globalThis.Capacitor.Plugins.TextScan.scan(); await fromLines(r.lines); }
    catch (err) { if (!/cancel/i.test(String(err?.message || err))) X.toast('Couldn\'t read that. Try a sharper photo, flat and in good light.'); }
    return;
  }
  if (b.dataset.obb === 'add') {
    const id = $('#obbId').value, r = B.readResult({ id, value: $('#obbVal').value, unit: $('#obbUnit').value });
    $('#obbErr').hidden = r.ok; $('#obbErr').textContent = r.error || ''; if (!r.ok) return;
    // Typed by the person: already confirmed.
    const i = found.length; found.push({ id, name: B.marker(id).name, value: $('#obbVal').value, unit: $('#obbUnit').value, entry: { ...r.entry, via: 'typed' } });
    keep.add(i); day ||= B.dayKey(Date.now()); { const d = I.emptyDraft({ now: Date.now(), source: 'signup', date: day }); I.addRow(d, 0, { id, value: $('#obbVal').value, unit: $('#obbUnit').value }); park(d); } note = `${B.marker(id).name} added.`; render(); return;
  }
  if (b.dataset.obb === 'save') {
    const at = day ? new Date(day + 'T12:00').getTime() : null; if (!at || !keep.size) return;
    if (fromReport() && !mine) { note = 'Tick that this report is yours first.'; return render(); }
    if (B.futureDay(at)) { note = B.FUTURE_DATE; return render(); } // 26 Dec 2026 (audit T08)
    const S = X.S(); S.longevity ||= {};
    const xs = found.filter((_, i) => keep.has(i)).map(f => ({ via: 'report', ...f.entry, at, drawDate: day })); // via: typed or read from the report (18 Dec 2026, L1)
    saveBloods(S, () => {
    const lg = S.longevity, mg = B.mergeResults(lg.bloods || [], xs); lg.bloods = mg.log;
    (lg.reports ||= []).push({ at, savedAt: Date.now(), n: xs.length, added: mg.added, signup: true }); lg.lastReportAt = Date.now();
    lg.signup = { at: Date.now(), choice: 'upload', n: xs.length }; unpark(S);
    }, { cancel: render, done: () => { open = false; found = []; keep = new Set(); note = ''; mine = false; X.persist(); X.toast(`${xs.length} result${xs.length === 1 ? '' : 's'} saved.`); X.next(); } }); return;
  }
}
