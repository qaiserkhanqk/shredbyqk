// Draws saved blood results by organ as plain text (six-month Twin brief, section 2, 27 Dec 2026). Rules:
// js/organ-results.js. Used by the Organs screen in Longevity and by the 3D viewer's private fold. Works with no 3D, no
// network and a screen reader. Nothing here writes anything.
import { ORGANS, organResults } from './organ-results.js';
import { fmtDay } from './fit-ui-parts.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = p => `<span class="num">${esc(p.q)}${esc(p.value)} ${esc(p.unit)}</span>`;
const MOVE = { up: 'Higher than before', down: 'Lower than before', same: 'Same as before' };
const WHY = { inexact: 'Not compared: one number is not exact.', unit: 'Not compared: the units differ.', 'same-day': 'Not compared: both are from the same day.' };
const pointHTML = p => `<li data-result="${esc(p.resultId || '')}">${num(p)}<br><span class="muted">${esc(fmtDay(p.date))}${p.time ? ` · ${esc(p.time)}` : ''} · ${esc(p.source)}</span>${p.range ? `<br><span class="muted"><span>Lab range</span> ${esc(p.range.lo ?? '')}–${esc(p.range.hi ?? '')}</span>` : ''}${p.corrections.map(c => `<br><span class="muted"><span>Was</span> ${esc(c.q)}${esc(c.value)} ${esc(c.unit)}</span>`).join('')}</li>`;
/** The tests of one organ. Newest first; earlier results and the saved original behind one tap. */
export function testsHTML(o) {
  if (!o) return '';
  if (!o.linked) return '<p class="small" style="margin:0">No blood test here is linked to this organ.</p>';
  if (!o.tests.length) return '<p class="small" style="margin:0">Nothing saved yet.</p>';
  return o.tests.map(t => `<div data-otest="${esc(t.id)}"><b>${esc(t.name)}</b> ${num(t.points[0])}
    <br><span class="muted small">${esc(fmtDay(t.points[0].date))}</span>${t.direction ? `<br><span class="small">${MOVE[t.direction]}</span>` : t.why ? `<br><span class="small">${WHY[t.why]}</span>` : ''}
    ${t.also.length ? `<br><span class="muted small"><span>Same result also under:</span> ${t.also.map(x => `<span>${esc(x)}</span>`).join(', ')}</span>` : ''}
    <details><summary class="small">See the saved results</summary><ul class="small" style="margin:6px 0 0;padding-inline-start:18px;display:grid;gap:8px">${t.points.map(pointHTML).join('')}</ul></details></div>`).join('');
}
/** One organ's fold. extra: a provider's own reading (js/organ-ages-ui.js), or nothing. */
export const organFold = (o, { open = false, extra = '' } = {}) => `<details class="fold" data-organ="${o.id}"${open ? ' open' : ''}><summary><span>${esc(o.name)}</span>${o.tests.length ? ` <span class="muted small num">${o.tests.length}</span>` : ''}</summary><div class="stack"><p class="small" style="margin:0">${esc(o.does)}</p>${extra}${testsHTML(o)}${o.model ? `<button type="button" class="ghost" data-organ3d="${o.id}">See it in 3D</button>` : ''}</div></details>`;
/** The Organs screen: one fold for each organ. open: the organ to show open. */
export function organsHTML(S, { now = Date.now(), open = null } = {}) {
  return `<h2 class="display h2">Organs</h2>${ORGANS.map(x => { const o = organResults(x.id, S, { now }); return o ? organFold(o, { open: open === o.id }) : ''; }).join('')}
    <button type="button" class="linkbtn" data-go="bloods">Open blood results</button>
    <p class="muted small" style="margin:0">Your saved numbers, not a check of an organ.</p>`;
}
