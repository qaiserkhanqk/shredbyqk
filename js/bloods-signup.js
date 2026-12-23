// Sign-up: an optional bloods step near the end (#obBloods, after sleep and stress, before the plan). Three choices:
// "Upload now" (report photo on the iPhone, a PDF, or typing results; every value is ticked by the person before it
// is saved), "I'll do it later", "I don't have any". Results saved here are in the first plan (js/bloodsplan.js runs
// when sign-up finishes) and the first card says what changed. Skipping changes nothing; a skip gets one reminder a
// week later (js/bloodsplan.js nudgeDue): one a week at most, with no cap; snooze and stop are respected. Everything is read on the phone; nothing goes to an AI server.
import { tooBig } from './import-guard.js';
import * as B from './bloods.js';
import { readReport } from './bloodread.js';
import { pdfLines } from './pdftext.js';
import * as BT from './bloods-tests.js';
import { labListFor } from './bloodsplan.js';

// The default panel to type in at sign-up (the "What should I test?" list); hormones are added on the Bloods page.
export const SIGNUP_MARKERS = Object.freeze(['hb', 'ferritin', 'vitd', 'b12', 'hba1c', 'glucose', 'chol', 'ldl', 'hdl', 'tg', 'hscrp', 'tsh', 'alt', 'creat', 'egfr']);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = q => document.querySelector(q);
let X = null, open = false, found = [], keep = new Set(), day = '', note = '';

/** x: { S(), persist(), next(), toast(t) } */
export function initBloodsSignup(x) {
  X = x;
  const root = $('#obBloods'); if (!root) return;
  root.addEventListener('click', onClick);
  root.addEventListener('change', onChange);
  render();
}
const canScan = () => !!globalThis.Capacitor?.Plugins?.TextScan;

/** No results yet: exactly which tests to get and how to prepare (js/bloods-tests.js). */
function testsHTML() {
  const S = X?.S?.() || {}, list = labListFor(S), fem = S.profile?.sex === 'female', prep = BT.prepChecklist(list, { female: fem, cycleOn: false });
  return `<details class="lg-add-fold" id="obbTests"><summary class="small">Which tests to get, and how to prepare</summary>
    <p class="small" style="margin:6px 0 0">Ask the lab for: ${list.main.map(x => esc(x.label)).join(', ')}.</p>
    ${list.timed ? `<p class="muted small" style="margin:4px 0 0">Optional: ${esc(list.timed.label)}. ${esc(list.timed.note)}</p>` : ''}
    <ul class="small" style="margin:6px 0 0;padding-left:18px">${prep.map(x => `<li data-prep="${x.id}">${esc(x.text)}</li>`).join('')}</ul>
    <p class="muted small" style="margin:4px 0 0">The full list and a card to show at the lab are on the Bloods page.</p></details>`;
}
export function render() {
  const t = $('#obBloodsTests'); if (t) t.innerHTML = open ? '' : testsHTML();
  const el = $('#obBloodsBody'); if (!el) return;
  if (!open) { el.innerHTML = ''; return; }
  const n = keep.size;
  el.innerHTML = `<div class="stack ob-bloods-up" id="obBloodsUp" style="gap:10px">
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
      ${found.map((f, i) => `<label class="lg-found"><input type="checkbox" data-obbkeep="${i}" ${keep.has(i) ? 'checked' : ''} aria-label="${esc(f.name)} ${f.value} ${esc(f.unit)} matches my report"><span><b>${esc(f.name)}</b> <span class="data">${f.value} ${esc(f.unit)}</span></span></label>`).join('')}</div>` : ''}
    <button type="button" class="cta" data-obb="save" ${n && day ? '' : 'disabled'}>${n ? `Save ${n} and continue` : 'Tick a result to save'}</button>
  </div>`;
}
const setFound = (xs, msg = '') => {
  found = [...found, ...xs]; note = msg;
  day ||= xs.find(x => x.date)?.date || '';
  render();
};
async function fromLines(lines) {
  const r = readReport(lines || []);
  if (r.date?.date && !day) day = r.date.date;
  setFound(r.found, r.found.length ? `Found ${r.found.length}. Check each one.` : 'Couldn\'t read any results. Try a sharper photo, or type them.');
}
async function onChange(e) {
  if (e.target.id === 'obbId') { $('#obbUnit').innerHTML = B.marker(e.target.value).units.map(u => `<option>${esc(u)}</option>`).join(''); return; }
  if (e.target.id === 'obbDate') { day = e.target.value; render(); return; }
  if (e.target.matches('[data-obbkeep]')) { const i = +e.target.dataset.obbkeep; e.target.checked ? keep.add(i) : keep.delete(i); render(); return; }
  if (e.target.id === 'obbPdf' && e.target.files?.[0]) {
    { const big = tooBig(e.target.files[0], 'pdf'); if (big) { note = big; return render(); } } // 23 Dec 2026 (js/import-guard.js)
    note = 'Reading the PDF…'; render();
    try {
      const out = await pdfLines(await e.target.files[0].arrayBuffer());
      if (out.error === 'locked') { note = 'That PDF is password-protected. Type the results instead.'; return render(); }
      if (out.image || out.error) { note = 'This PDF is a scanned picture, so it can\'t be read here. Take a photo of the report instead, or type the results.'; return render(); }
      await fromLines(out.lines);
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
    keep.add(i); day ||= B.dayKey(Date.now()); note = `${B.marker(id).name} added.`; render(); return;
  }
  if (b.dataset.obb === 'save') {
    const at = day ? new Date(day + 'T12:00').getTime() : null; if (!at || !keep.size) return;
    const S = X.S(), lg = (S.longevity ||= {});
    const xs = found.filter((_, i) => keep.has(i)).map(f => ({ via: 'report', ...f.entry, at })); // via: typed or read from the report (18 Dec 2026, L1)
    const mg = B.mergeResults(lg.bloods || [], xs); lg.bloods = mg.log;
    (lg.reports ||= []).push({ at, savedAt: Date.now(), n: xs.length, added: mg.added, signup: true }); lg.lastReportAt = Date.now();
    lg.signup = { at: Date.now(), choice: 'upload', n: xs.length };
    open = false; found = []; keep = new Set(); note = ''; X.persist(); X.toast(`${xs.length} result${xs.length === 1 ? '' : 's'} saved.`); return X.next();
  }
}
