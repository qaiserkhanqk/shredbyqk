// "Compare two dates" on the posture screen (27 Dec 2026). Logic in js/posture-compare.js. Hidden until there are two
// days to compare. Numbers only: no photo is kept, so none is shown.
import { choices, compare } from './posture-compare.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const date = d => new Date(d.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const PATTERN = /\s*\((?:kyphosis|lordosis|flat-back) pattern\)|\s*\(sway-back\)/gi; // as js/bodyscan.js plainTitle: the pose model it brings is not needed here
let picked = null;

export function renderPostureCompare(box, S) {
  if (!box) return;
  const c = choices(S.scans); box.hidden = !c; if (!c) { box.innerHTML = ''; return; }
  if (!c.earlier.some(d => d.day === picked)) picked = null;
  const r = compare(S.scans, picked), open = !!box.querySelector('details')?.open;
  const list = xs => (xs.length ? `<ul class="br-plain">${xs.map(t => `<li class="small">${esc(t.replace(PATTERN, ''))}</li>`).join('')}</ul>` : '<p class="small muted" style="margin:0">Nothing noted</p>');
  box.innerHTML = `<details class="lg-add-fold"${open ? ' open' : ''}><summary>Compare two dates</summary><div class="stack" style="margin-top:10px">
    <label class="field">Earlier date<select id="pcDate">${c.earlier.map(d => `<option value="${d.day}"${d.day === r.from.day ? ' selected' : ''}>${esc(date(d))}</option>`).join('')}</select></label>
    ${r.rows.length ? `<table class="bx-table" id="pcTable"><thead><tr><td></td><th scope="col">${esc(date(r.from))}</th><th scope="col">${esc(date(r.to))}</th></tr></thead><tbody>${r.rows.map(x => `<tr><th scope="row" style="text-align:start;font-weight:400">${esc(x.label)}<br><span class="small muted">${esc(x.diff)}</span></th><td class="num">${esc(x.from)}</td><td class="num">${esc(x.to)}</td></tr>`).join('')}</tbody></table>`
      : `<p class="small muted" style="margin:0">One of these dates has no numbers saved, so this is what each scan noted.</p><div class="grid2" id="pcNoted"><div><b class="small">${esc(date(r.from))}</b>${list(r.noted.from)}</div><div><b class="small">${esc(date(r.to))}</b>${list(r.noted.to)}</div></div>`}
  </div></details>`;
  box.querySelector('#pcDate').onchange = e => { picked = e.target.value; renderPostureCompare(box, S); box.querySelector('#pcDate')?.focus(); };
}
