// The preview and the phone's share sheet for js/share-report.js (27 Dec 2026). The member sees every line the file will
// hold, can leave sections out, and picks where it goes. The app sends nothing itself. Same flow as the blood report's
// (js/bloodreport-ui.js): the share sheet where it takes files, else the PDF is saved on the phone.
import { chosen, linesOf, modelPDF } from './share-report.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** The panel. `extra` goes above the list (the week / four weeks choice). */
export function panelHTML(m, off, { id, extra = '', line = '' }) {
  return `<div class="card stack" id="${id}" role="group" aria-label="What the PDF holds" tabindex="-1">
    <b>${esc(m.title)}</b><p class="small muted" style="margin:0">${esc(m.sub)}. Untick anything to leave it out.</p>${extra}
    ${m.sections.map(s => `<div><label class="check"><input type="checkbox" data-srsec="${esc(s.id)}"${off.has(s.id) ? '' : ' checked'}> <b>${esc(s.title)}</b></label>
      <ul class="br-plain" data-srlines="${esc(s.id)}"${off.has(s.id) ? ' style="display:none"' : ''}>${s.rows.map((r, i) => `<li class="small">${r[1] === null ? `<b>${esc(r[0])}</b>` : esc(linesOf(s)[i])}</li>`).join('')}</ul></div>`).join('')}
    ${m.notes.map(n => `<p class="small muted" style="margin:0">${esc(n)}</p>`).join('')}${line ? `<p class="small muted" style="margin:0">${esc(line)}</p>` : ''}
    <div class="row br-actions" style="gap:10px;flex-wrap:wrap"><button type="button" class="cta" data-srgo ${chosen(m, off) ? '' : 'disabled'}>Share as PDF</button><button type="button" class="linkbtn" data-srclose>Cancel</button></div>
    <p class="small muted" style="margin:0">The app sends nothing. You choose where it goes.</p></div>`;
}
/** A tick changed: keep `off`, the lines and the button in step without redrawing, so focus and scroll stay put. */
export function onTick(box, m, off) {
  const id = box.dataset.srsec, root = box.closest('[role="group"]'); if (box.checked) off.delete(id); else off.add(id);
  const ul = root.querySelector(`[data-srlines="${id}"]`); if (ul) ul.style.display = box.checked ? '' : 'none';
  root.querySelector('[data-srgo]').disabled = !chosen(m, off);
}
function download(blob, name) {
  const url = URL.createObjectURL(blob), a = document.createElement('a'); a.href = url; a.download = name; a.rel = 'noopener'; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
/** Make the PDF from what was kept and open the phone's share sheet. Call it straight from the tap. */
export function sharePDF(m, off, { toast = () => {}, done = () => {} } = {}) {
  const kept = chosen(m, off); if (!kept) return false;
  const pdf = modelPDF(kept), blob = new Blob([pdf.bytes], { type: 'application/pdf' }), file = typeof File === 'function' ? new File([blob], pdf.name, { type: 'application/pdf' }) : null;
  const save = () => { download(blob, pdf.name); toast('PDF saved to this phone. Nothing was sent.'); done(); };
  if (!file || !navigator.share || !navigator.canShare?.({ files: [file] })) { save(); return true; }
  navigator.share({ files: [file], title: kept.title }).then(done).catch(err => { if (!/abort|cancel/i.test(String(err?.name || err))) save(); }); // closed the share sheet: nothing happens
  return true;
}
