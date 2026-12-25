// Screens for imaging reports in rehab (js/rehab-imaging.js has the rules). Behind the imagingReport flag, OFF.
// The file is kept on this phone only (IndexedDB 'shred_rehab_imaging'); the list of reports (text only) sits in
// S.rehab.imaging. Nothing here reads the image, and nothing here changes the programme.

import { ACCEPT, SCAN_KINDS, NOTICE, newImagingItem, addImaging, removeImaging, imagingLine, setTicks } from './rehab-imaging.js';
import { tickListHtml, bindTickList, readTicks } from './rehab-scan-ui.js';
import { ROWS } from './rehab-scan-rules.js';
import { localDay } from './local-day.js'; // the phone's own calendar day, not the UTC day (25 Dec 2026)

const DB = 'shred_rehab_imaging', STORE = 'files';
const db = () => new Promise((res, rej) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore(STORE); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
const idb = async (mode, fn) => { const d = await db(); try { return await new Promise((res, rej) => { const t = d.transaction(STORE, mode), q = fn(t.objectStore(STORE)); t.oncomplete = () => res(q?.result); t.onerror = () => rej(t.error); }); } finally { d.close(); } };
export const saveFile = (id, file) => idb('readwrite', s => s.put(file, id));
export const loadFile = id => idb('readonly', s => s.get(id));
export const deleteFile = id => idb('readwrite', s => s.delete(id));

const escape = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export { bindTickList };
/** The optional "imaging report" fold for rehab intake step 2 (and the dashboard card). ids are prefixed. */
export function foldHtml({ open = false, pre = 'im', extra = '' } = {}) {
  return `<details class="fold" id="${pre}Fold"${open ? ' open' : ''}><summary class="small"><b>Have an X-ray, MRI or scan report?</b> <span class="muted">(optional)</span></summary><div class="stack" style="margin-top:8px">
    <p class="small" style="margin:0">${escape(NOTICE)}</p>
    <p class="muted small" style="margin:0">Add the written report (a photo of the page or the PDF), not the scan pictures. It is saved as "needs clinician review" so your physio or doctor can read it with you.</p>
    <label class="field">Photo or PDF of the report<input type="file" id="${pre}File" accept="${ACCEPT}"></label>
    <div class="grid2"><label class="field">Type of scan<select id="${pre}Kind">${SCAN_KINDS.map(([v, l]) => `<option value="${v}">${escape(l)}</option>`).join('')}</select></label>
      <label class="field">Date of the scan<input type="date" id="${pre}Date" max="${localDay()}"></label></div>
    <label class="field">In your own words: what did the report or your doctor say to avoid or be careful with?<textarea id="${pre}Words" rows="3" maxlength="600" style="font:inherit" placeholder="e.g. No running for 6 weeks. Don't bend the knee past 90 degrees."></textarea></label>
    ${tickListHtml(pre)}
    <label class="field small" style="display:flex;flex-direction:row;gap:8px;align-items:flex-start"><input type="checkbox" id="${pre}Consent" style="width:auto;margin-top:3px"><span>Keep this report on this phone only. I can delete it at any time. It is not sent anywhere.</span></label>${extra}
  </div></details>`;
}

/** Read the fold. { none } when left empty, { error } to show, or { item, file } to save. */
export function readFold(root, { area = null, condId = null } = {}, pre = 'im', now = Date.now()) {
  const q = id => root.querySelector('#' + pre + id); if (!q('Fold')) return { none: true };
  const file = q('File')?.files?.[0] || null, words = q('Words')?.value || '', ticks = readTicks(root, pre);
  if (!file && !words.trim() && !Object.keys(ticks).length) return { none: true }; // optional: untouched means nothing to save
  const r = newImagingItem({ kind: q('Kind')?.value, takenOn: q('Date')?.value, restrictions: words, area, condId, consent: !!q('Consent')?.checked, file }, now);
  return r.error ? r : { item: setTicks(r.item, ticks, ROWS.map(x => x.id)), file };
}

/** Save the item and its file. Returns the item; the text is kept even if the phone refuses to store the file. */
export async function store(S, persist, { item, file }) {
  S.rehab.imaging = addImaging(S.rehab.imaging, item); persist();
  if (file) { try { await saveFile(item.id, file); } catch { item.file = null; item.fileFailed = true; persist(); } }
  return item;
}

/** The dashboard card: the list, open the file, delete, add another. */
export function mountImagingCard(el, { S, persist, toast = () => {}, fmtDate, area = null, condId = null, rerender = () => {} }) {
  if (!el) return;
  const list = S.rehab.imaging || [];
  el.className = 'card'; el.innerHTML = `<span class="eyebrow">Scan reports</span>
    <p class="muted small" style="margin:4px 0 0">${escape(NOTICE)}</p>
    ${list.map(x => { const l = imagingLine(x, fmtDate); return `<div class="row"><div><b class="small">${escape(l.title)}</b><br><span class="small"${x.status === 'needs-review' ? ' style="color:var(--warn)"' : ''}>${escape(l.status)}</span><br><span class="muted small">${escape(l.words)}</span><br><span class="muted small">${escape(x.fileFailed ? 'The phone could not store the file' : l.file)}</span></div>
      <span style="display:flex;gap:6px">${x.file ? `<button type="button" class="ghost" data-imopen="${x.id}">Open</button>` : ''}<button type="button" class="ghost" data-imdel="${x.id}">Delete</button></span></div>`; }).join('') || '<p class="muted small" style="margin:6px 0 0">No reports added.</p>'}
    ${foldHtml({ pre: 'imd', extra: '<button type="button" class="ghost full" id="imdSave">Save report</button><p class="note" id="imdMsg"></p>' })}`;
  bindTickList(el, 'imd');
  el.onclick = async e => {
    const o = e.target.closest('[data-imopen]'), d = e.target.closest('[data-imdel]');
    if (o) { const f = await loadFile(o.dataset.imopen).catch(() => null); if (!f) return toast('The file is not on this phone any more.'); const u = URL.createObjectURL(f); window.open(u, '_blank'); setTimeout(() => URL.revokeObjectURL(u), 60e3); return; }
    if (d) { if (!confirm('Delete this report from your phone? This cannot be undone.')) return; S.rehab.imaging = removeImaging(S.rehab.imaging, d.dataset.imdel); persist(); await deleteFile(d.dataset.imdel).catch(() => {}); toast('Report deleted'); return rerender(); }
    if (e.target.id === 'imdSave') {
      const r = readFold(el, { area, condId }, 'imd'); if (r.none) return void (el.querySelector('#imdMsg').textContent = 'Add the report or your own words first.');
      if (r.error) return void (el.querySelector('#imdMsg').textContent = r.error);
      await store(S, persist, r); toast('Report saved. It needs a clinician to read it.'); rerender();
    }
  };
}
