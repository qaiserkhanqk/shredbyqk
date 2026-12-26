// Genes screen (#genes), opened from the Longevity "Genes" row. Logic and the encrypted store: js/genes.js.
// One guide and one private note. No file input, no upload, no reading of the note, no score. 23 Dec 2026.
import * as G from './genes.js';

let X = null, bound = false, store = null, state = { mode: 'view', err: '', rec: null, loaded: false, failed: false };
const $ = q => document.querySelector(q);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const list = xs => `<ul class="sk-list">${xs.map(x => `<li class="small">${esc(x.text)}</li>`).join('')}</ul>`;
const day = iso => { const d = new Date(`${iso}T12:00`); return Number.isNaN(+d) ? '' : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }); };

export function initGenes(x) {
  X = x; store ||= x.store || G.geneStore({ backend: G.idbBackend() });
  const root = $('#genes');
  if (root && !bound) { bound = true; root.addEventListener('click', onClick); }
}

function guideHTML() {
  const E = G.EXPLAIN, src = [...new Set([...E.can, ...E.cannot, ...E.before].map(x => x.source))];
  return `<div class="card stack" id="gnGuide">
    <b>What a gene report can tell you</b>${list(E.can)}
    <b>What it cannot</b>${list(E.cannot)}
    <details id="gnBefore"><summary class="linkbtn small">Before you buy a test</summary>${list(E.before)}</details>
    <details id="gnKits"><summary class="linkbtn small">${esc(G.HOME_KIT.title)}</summary><b class="small">What a kit can tell you</b>${list(G.HOME_KIT.can)}<b class="small">What it cannot</b>${list(G.HOME_KIT.cannot)}<b class="small">In this app</b>${list(G.HOME_KIT.here)}<b class="small">What to do</b>${list(G.HOME_KIT.next)}</details>
    <details class="small"><summary data-srcs class="linkbtn small">Sources</summary><ul class="sk-list">${src.map(s => `<li class="small muted">${esc(s)}</li>`).join('')}</ul></details>
    <p class="small" style="margin:0" id="gnSee">${esc(G.SEE)}</p>
    <p class="muted small" style="margin:0" id="gnNever">${esc(G.NEVER)}</p></div>`;
}
function noteHTML() {
  const adult = G.isAdult(X.S.profile), r = state.rec;
  const head = '<div class="card-head"><b>Your own note</b><span class="muted small">on this phone only</span></div>';
  if (!adult) return `<div class="card stack" id="gnNote">${head}<p class="small" style="margin:0" id="gnAdults">For adults only.</p></div>`;
  if (state.failed || !store.available()) return `<div class="card stack" id="gnNote">${head}<p class="small" style="margin:0" id="gnNoStore">This phone cannot lock a note safely, so none is kept.</p></div>`;
  if (state.mode === 'form') {
    const n = r?.note || {};
    return `<div class="card stack" id="gnNote">${head}
      <p class="small" style="margin:0">A result you already have from a clinic or lab. Your own words.</p>
      ${G.CONSENT.map((c, i) => `<label class="check"><input type="checkbox" data-gnok="${i}"> ${esc(c)}</label>`).join('')}
      <label class="field">Clinic or lab<input id="gnLab" type="text" maxlength="${G.LIMITS.lab}" value="${esc(n.lab || '')}" autocomplete="off"></label>
      <label class="field">Date of the report<input id="gnDate" type="date" value="${esc(n.date || '')}"></label>
      <label class="field">What was tested<input id="gnTest" type="text" maxlength="${G.LIMITS.test}" value="${esc(n.test || '')}" autocomplete="off"></label>
      <label class="field">What you were told<textarea id="gnText" rows="4" maxlength="${G.LIMITS.text}">${esc(n.text || '')}</textarea></label>
      <div class="btn-row"><button type="button" class="cta" data-gn="save" id="gnSave">Save on this phone</button><button type="button" class="ghost" data-gn="cancel">Cancel</button></div>
      <p class="small" role="alert" style="margin:0" id="gnErr">${esc(state.err)}</p></div>`;
  }
  if (r?.note) {
    const n = r.note;
    return `<div class="card stack" id="gnNote">${head}
      <p class="small" style="margin:0" id="gnSaved"><b>${esc(n.lab)}</b>${n.date ? ` · ${esc(day(n.date))}` : ''}${n.test ? `<br>${esc(n.test)}` : ''}</p>
      ${n.text ? `<p class="small" style="margin:0;white-space:pre-wrap" id="gnSavedText">${esc(n.text)}</p>` : ''}
      <p class="muted small" style="margin:0">Locked on this phone. Not sent, not backed up, not read by the app. Show it to your doctor yourself.</p>
      <div class="btn-row"><button type="button" class="ghost" data-gn="edit">Change</button><button type="button" class="linkbtn del" data-gn="delete" id="gnDelete">Delete note and withdraw consent</button></div></div>`;
  }
  return `<div class="card stack" id="gnNote">${head}
    <p class="small" style="margin:0">Have a result from a clinic or lab? Keep a short note to show your doctor.</p>
    <p class="muted small" style="margin:0">Locked on this phone. Not sent, not backed up, not read by the app.</p>
    <button type="button" class="ghost" data-gn="add" id="gnAdd">Add my note</button></div>`;
}

export async function renderGenes() {
  const root = $('#gnRoot'); if (!root || !X) return;
  if (!state.loaded) { try { state.rec = G.isAdult(X.S.profile) ? await store.read() : null; } catch { state.failed = true; } state.loaded = true; }
  root.innerHTML = guideHTML() + noteHTML();
}

async function onClick(e) {
  const b = e.target.closest('[data-gn]'); if (!b) return;
  const act = b.dataset.gn;
  if (act === 'add' || act === 'edit') { state.mode = 'form'; state.err = ''; return renderGenes(); }
  if (act === 'cancel') { state.mode = 'view'; state.err = ''; return renderGenes(); }
  if (act === 'save') {
    const consent = [...document.querySelectorAll('#gnNote [data-gnok]')].every(c => c.checked);
    const v = G.validateNote({ lab: $('#gnLab').value, date: $('#gnDate').value, test: $('#gnTest').value, text: $('#gnText').value }, { adult: G.isAdult(X.S.profile), consent });
    if (!v.ok) { $('#gnErr').textContent = v.error; return; } // typed text stays in the form
    try { state.rec = await store.save(v.note, { consent }); state.mode = 'view'; state.err = ''; X.toast?.('Saved on this phone'); }
    catch { state.err = 'Could not save. Nothing was kept.'; }
    return renderGenes();
  }
  if (act === 'delete') {
    if (!confirm('Delete your gene note from this phone? This cannot be undone.')) return;
    let gone = false; try { gone = await store.remove(); } catch { gone = false; }
    if (gone) { state.rec = null; state.mode = 'view'; X.toast?.('Deleted. Nothing is kept.'); } else X.toast?.('Could not delete. Try again.');
    return renderGenes();
  }
}
/** For sign-out and account changes: forget what this screen has in memory. */
export function forgetGenes() { state = { mode: 'view', err: '', rec: null, loaded: false, failed: false }; }
