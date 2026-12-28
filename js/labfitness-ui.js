// "Measured in a lab?" on the Fitness Age screen (QK one-phone brief §6, 22 Dec 2026): add a VO₂ max or resting
// metabolic rate report you already have, with its date, method, lab and unit. Optional. Shown apart from the phone's
// estimate and never combined with it. Rules: js/labfitness.js.
import * as LF from './labfitness.js';
let C = null, undo = null, open = false, problems = [];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const day = at => new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export function html() {
  const v = LF.view(C.S());
  const rows = v.measured.map((t, i) => `<li class="br-row" data-lf="${esc(t.id)}"><span class="br-top"><b>${esc(t.name)}</b><span class="data">${t.value} ${esc(t.unit)}</span></span>
    <span class="muted small">${esc(t.label)} · ${esc(day(t.at))} · ${esc(t.source)}</span><span class="muted small">${esc(t.methodText)} · typed in by you from your report</span>
    <button type="button" class="linkbtn del" data-lfrm="${i}" aria-label="Remove ${esc(t.name)} of ${esc(day(t.at))}">Remove</button></li>`).join('');
  return `<div class="card stack" id="lfCard"><b>Measured in a lab?</b>
    <p class="muted small" style="margin:0" id="lfNote">${esc(v.note)}</p>
    ${rows ? `<ul class="br-list" id="lfList">${rows}</ul>` : ''}
    ${undo ? `<p class="small" style="margin:0" id="lfUndo">Removed. <button type="button" class="linkbtn" data-lfundo>Undo</button></p>` : ''}
    ${open ? `<div class="stack" id="lfForm">
      <label class="field">Which test<select id="lfKind">${Object.entries(LF.KINDS).map(([k, x]) => `<option value="${k}">${esc(x.name)} (${esc(x.units[0])})</option>`).join('')}</select></label>
      <label class="field">Result, as printed<input id="lfValue" type="text" inputmode="decimal" autocomplete="off"></label>
      <label class="field">Date of the test<input id="lfDate" type="date" max="${today()}"></label>
      <label class="field">How it was done<select id="lfMethod">${Object.entries(LF.METHODS).map(([k, t]) => `<option value="${k}">${esc(t)}</option>`).join('')}</select></label>
      <label class="field">Lab or clinic on the report<input id="lfSource" type="text" maxlength="60" autocomplete="off"></label>
      ${problems.length ? `<ul class="br-plain" id="lfProblems" role="alert">${problems.map(p => `<li class="small">${esc(p)}</li>`).join('')}</ul>` : ''}
      <div class="row" style="gap:10px"><button type="button" class="cta" data-lfsave>Save this report</button><button type="button" class="linkbtn" data-lfcancel>Cancel</button></div></div>`
      : '<button type="button" class="ghost" data-lfopen>Add a lab report</button>'}
    <p class="muted small" style="margin:0">Optional. The app does not need a lab test, and it does not turn a lab figure into an estimate or the other way round.</p></div>`;
}
export function render() { const host = document.querySelector('#labFit'); if (host && C) host.innerHTML = html(); }
export function initLabFitness(ctx) {
  C = ctx; const host = document.querySelector('#labFit'); if (!host) return;
  host.addEventListener('click', e => {
    const hit = s => e.target.closest(s), S = C.S();
    if (hit('[data-lfopen]')) { open = true; problems = []; render(); host.querySelector('#lfValue')?.focus(); return; }
    if (hit('[data-lfcancel]')) { open = false; problems = []; render(); return; }
    if (hit('[data-lfsave]')) {
      const q = id => host.querySelector(id)?.value ?? '', kind = q('#lfKind'), method = q('#lfMethod');
      const input = { kind, value: q('#lfValue'), date: q('#lfDate'), method: LF.KINDS[kind]?.methods.includes(method) ? method : 'other', source: q('#lfSource') };
      const r = LF.add(S, input);
      if (!r.ok) { const keep = { ...input, method }; problems = r.problems; render(); for (const [id, v] of [['#lfKind', keep.kind], ['#lfValue', keep.value], ['#lfDate', keep.date], ['#lfMethod', keep.method], ['#lfSource', keep.source]]) { const el = host.querySelector(id); if (el) el.value = v; } host.querySelector('#lfProblems')?.focus?.(); return; }
      open = false; problems = []; undo = null; C.persist(); render(); C.toast(r.added ? 'Saved. Shown apart from your phone estimate.' : 'That report is already saved.'); return;
    }
    const rm = hit('[data-lfrm]'); if (rm) { const t = LF.list(S)[+rm.dataset.lfrm]; if (t && LF.remove(S, t)) { undo = t; C.persist(); render(); } return; }
    if (hit('[data-lfundo]') && undo) { LF.restore(S, undo); undo = null; C.persist(); render(); }
  });
  render();
}
