// Screens for imaging reports in rehab (js/rehab-imaging.js has the rules). Behind the imagingReport flag.
// 25 Dec 2026 (Injury & Recovery brief, section G): the fold and the card now host ONE component, "Add a scan or
// report" (js/rehab-report-intake.js): three ways to add a file, one question with plain chips, Skip for now. The
// 13-row tick-list is no longer shown to the person (its saved ticks stay with the report for the clinician, and what
// it was holding back is kept as limits: js/rehab-limits.js). No typed text is needed.
// The file is kept on this phone only (IndexedDB 'shred_rehab_imaging'); the list of reports (text only) sits in
// S.rehab.imaging. Nothing here reads the image, and nothing here changes the programme.

import { NOTICE, newImagingItem, addImaging, removeImaging, imagingLine } from './rehab-imaging.js';
import { mountIntake, INTAKE_CSS } from './rehab-report-intake.js';
import { recordLimit, episodeFor, limitsNotice, limitsFor } from './rehab-limits.js';
import { sniffFile } from './rehab-report-file.js';
import { bindTickList } from './rehab-scan-ui.js';

const DB = 'shred_rehab_imaging', STORE = 'files';
const db = () => new Promise((res, rej) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore(STORE); r.onsuccess = () => { r.result.onversionchange = () => r.result.close(); /* let go when a restore or "Delete all my data" needs the store */ res(r.result); }; r.onerror = () => rej(r.error); });
const idb = async (mode, fn) => { const d = await db(); try { return await new Promise((res, rej) => { const t = d.transaction(STORE, mode), q = fn(t.objectStore(STORE)); t.oncomplete = () => res(q?.result); t.onerror = () => rej(t.error); }); } finally { d.close(); } };
export const saveFile = (id, file) => idb('readwrite', s => s.put(file, id));
export const loadFile = id => idb('readonly', s => s.get(id));
export const deleteFile = id => idb('readwrite', s => s.delete(id));

const escape = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export { bindTickList };
const ensureCss = doc => { if (!doc || doc.getElementById('riCss')) return; const s = doc.createElement('style'); s.id = 'riCss'; s.textContent = INTAKE_CSS; doc.head.appendChild(s); };

/** The optional "Add a scan or report" fold for rehab intake step 2 (and the dashboard card). Call bindFold after. */
export function foldHtml({ open = false, pre = 'im', extra = '' } = {}) {
  return `<details class="fold" id="${pre}Fold"${open ? ' open' : ''}><summary class="small"><b>Add a scan or report</b> <span class="muted">(optional)</span></summary><div class="stack" style="margin-top:8px">
    <p class="muted small" style="margin:0">${escape(NOTICE)}</p>
    <div id="${pre}Intake"></div><div id="${pre}Urgent" hidden></div><p class="small" id="${pre}Done" role="status" style="margin:0" hidden></p>${extra}
  </div></details>`;
}

/**
 * Mount the component inside a fold drawn by foldHtml. ctx: { S, persist, area, condId, side: () => 'L'|'R'|null,
 * member: () => id, urgentHtml: () => html, toast, onDone }. Returns { pending(): is an answer or a file waiting?, close() }.
 * The answer is written to the person's limits first, on its own; the file second. A failed file never loses the answer.
 */
export function bindFold(root, ctx, pre = 'im') {
  const host = root.querySelector('#' + pre + 'Intake'); if (!host) return { pending: () => false, close() {} };
  ensureCss(root.ownerDocument || globalThis.document);
  const { S, persist, area = null, condId = null, toast = () => {} } = ctx;
  const sideNow = () => episodeFor(area, typeof ctx.side === 'function' ? ctx.side() : ctx.side ?? null).side;
  const ep = episodeFor(area, null), who = () => (typeof ctx.member === 'function' ? ctx.member() : 'local');
  let finished = false, destroy = () => {};
  const done = root.querySelector('#' + pre + 'Done'), urgent = root.querySelector('#' + pre + 'Urgent');
  const mount = () => { finished = false; destroy = mountIntake(host, {
    episode: ep.id, side: sideNow, bodyLabel: `For your ${String(area || 'injury').toLowerCase()}${sideNow() === 'left' ? ', left side' : sideNow() === 'right' ? ', right side' : ''}. Wrong? Change the side above first.`,
    onHold: async rec => { // the limit is saved on its own, before and apart from any file
      const r = recordLimit(S, { ...rec, answer: rec.limits.includes('unsure') && rec.limits.length === 1 ? 'unsure' : 'yes' }, Date.now());
      if (r.committed) await persist();
      return { committed: !!r.committed && (S.rehab.limits || []).some(h => h.eventId === rec.eventId) };
    },
    onSave: async ({ fileId, file, kind, consentedAt }) => {
      const me = who(), sn = await sniffFile(file);
      if (!sn.ok) return { committed: false, why: sn.why };
      const answer = host.querySelector('[name=ri-advice]:checked')?.value || null;
      const r = newImagingItem({ area, condId, consent: true, file, answer, docKind: kind, side: sideNow(), episode: ep.id }, consentedAt);
      if (r.error) return { committed: false, why: r.error };
      const item = { ...r.item, id: 'im' + String(fileId).replace(/[^a-z0-9]/gi, '').slice(0, 20) };
      if ((S.rehab.imaging || []).some(x => x.id === item.id)) return { committed: true, where: 'device' }; // the same save, sent twice
      try { await saveFile(item.id, file); if (!(await loadFile(item.id))) throw Error('not stored'); } catch { return { committed: false }; }
      // Signed out or another account opened while the phone was writing: the file does not belong to this person now.
      if (who() !== me) { await deleteFile(item.id).catch(() => {}); return { committed: false, why: 'You signed out while the file was saving, so it was not kept.' }; }
      S.rehab.imaging = addImaging(S.rehab.imaging, item); await persist();
      return { committed: true, where: 'device' };
    },
    onFinish: r => { finished = true;
      if (done) { done.hidden = false; done.textContent = r.skipped ? 'Skipped. You can add one later from your programme.' : `${r.attached ? 'Saved on this phone only. No one has received this.' : 'Noted.'}${r.held ? ' Your limits are on your plan. Only a clinician can confirm when to restart.' : ''}`; }
      destroy(); ctx.onDone?.(r); },
    onUrgent: () => { if (urgent) { urgent.hidden = false; urgent.innerHTML = typeof ctx.urgentHtml === 'function' ? ctx.urgentHtml() : ''; urgent.scrollIntoView?.({ block: 'nearest' }); } },
  }); };
  mount();
  return { pending: () => !finished && !!(host.querySelector('[name=ri-advice]:checked') || host.querySelector('#ri-picked:not([hidden])')), close: () => destroy(), again: mount };
}

/** Read the fold. Since 25 Dec 2026 the component saves by itself; this only says whether something is left unfinished. */
export function readFold(root, _ctx = {}, pre = 'im') {
  const host = root.querySelector('#' + pre + 'Intake'); if (!host) return { none: true };
  const waiting = !!(host.querySelector('[name=ri-advice]:checked') || host.querySelector('#ri-picked:not([hidden])')) && !!host.querySelector('#ri-next');
  return waiting ? { error: 'You started "Add a scan or report". Tap Continue there to save it, or remove your answer to skip it.' } : { none: true };
}

/** Save the item and its file. Returns the item; the text is kept even if the phone refuses to store the file. */
export async function store(S, persist, { item, file }) {
  S.rehab.imaging = addImaging(S.rehab.imaging, item); persist();
  if (file) { try { await saveFile(item.id, file); } catch { item.file = null; item.fileFailed = true; item.delivery = 'none'; persist(); } }
  return item;
}

/** The dashboard card: limits in force, the files, open, delete, add another. */
export function mountImagingCard(el, { S, persist, toast = () => {}, fmtDate, area = null, condId = null, side = null, member = null, urgentHtml = null, rerender = () => {} }) {
  if (!el) return;
  const list = S.rehab.imaging || [], ep = episodeFor(area, typeof side === 'function' ? side() : side), lim = limitsNotice(S, ep, fmtDate), held = limitsFor(S, ep).length > 0;
  el.className = 'card'; el.innerHTML = `<span class="eyebrow">Scans and reports</span>
    <p class="muted small" style="margin:4px 0 0">${escape(NOTICE)}</p>
    ${lim ? `<div class="alert assess" id="imLimits"><b>${escape(lim.title)}</b><span class="small">${escape(lim.text)}</span><span class="small">${escape(lim.tail)}</span></div>` : ''}
    ${list.map(x => { const l = imagingLine(x, fmtDate); return `<div class="row"><div><b class="small">${escape(l.title)}</b><br><span class="small"${x.status === 'needs-review' ? ' style="color:var(--warn)"' : ''}>${escape(l.status)}</span>${l.words ? `<br><span class="muted small">${escape(l.words)}</span>` : ''}<br><span class="muted small" data-imstate="${escape(x.delivery || (x.file ? 'phone' : 'none'))}">${escape(x.fileFailed ? 'The phone could not store the file' : l.delivery || l.file)}</span></div>
      <span style="display:flex;gap:6px">${x.file ? `<button type="button" class="ghost" data-imopen="${x.id}">Open</button>` : ''}<button type="button" class="ghost" data-imdel="${x.id}">Delete</button></span></div>`; }).join('') || '<p class="muted small" style="margin:6px 0 0">Nothing added.</p>'}
    ${foldHtml({ pre: 'imd' })}`;
  bindFold(el, { S, persist, area, condId, side, member, urgentHtml, toast, onDone: r => { if (!r.skipped) { toast(r.attached ? 'Saved on this phone only. No one has received this.' : 'Noted on your plan.'); rerender(); } } }, 'imd');
  el.onclick = async e => {
    const o = e.target.closest('[data-imopen]'), d = e.target.closest('[data-imdel]');
    if (o) { const f = await loadFile(o.dataset.imopen).catch(() => null); if (!f) return toast('The file is not on this phone any more.'); const u = URL.createObjectURL(f); window.open(u, '_blank'); setTimeout(() => URL.revokeObjectURL(u), 60e3); return; }
    if (d) { if (!confirm(`Delete this file from your phone? This cannot be undone.${held ? ' The limits you told us about stay on your plan.' : ''}`)) return; S.rehab.imaging = removeImaging(S.rehab.imaging, d.dataset.imdel); persist(); await deleteFile(d.dataset.imdel).catch(() => {}); toast(held ? 'File deleted. Your limits stay on your plan.' : 'File deleted'); return rerender(); }
  };
}
