// The Body stress card on Home (logic: js/bodyload.js). Drawn by js/brain-today-ui.js from today's decision, into
// #bodyLoadHome (made just above #brainHome when the page has no such element yet).
//   Score and level, each part "vs your normal" (or "not measured"), a reason line from what the app knows, and a
//   "How this is worked out" fold with a plain paragraph and "Not a medical test."
// Runs on the phone only. The cycle note is drawn here and nowhere else: it never leaves the phone.
import { NAME, NO_CAUSE, NOT_MEDICAL, howText } from './bodyload.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cap = s => (s ? s[0].toUpperCase() + s.slice(1) : s);
let ready = false;

/** The card's HTML for a scoreOf()+reasons result (d.bodyLoad), or '' when there is nothing to show. Pure. */
export function cardHTML(bl) {
  if (!bl || bl.status === 'none') return '';
  const from = bl.mode === 'checkin' ? ' <span class="muted small" data-blfrom>from your check-in</span>' : '';
  const fold = `<details class="more-list" id="blHow"><summary>How this is worked out</summary><p class="muted small" style="margin:6px 0 0">${esc(howText(bl.mode))}</p><p class="small" style="margin:6px 0 0"><b>${esc(NOT_MEDICAL)}</b></p></details>`;
  if (bl.status === 'learning') {
    const rows = (bl.parts || []).filter(p => !p.measured).map(p => `<tr><td>${esc(p.label)}</td><td class="muted small">${esc(p.say)}</td></tr>`).join('');
    return `<div class="card stack bx-card" id="bodyStressCard" data-bxcard="bodystress" data-blstatus="learning"><span class="eyebrow">${esc(NAME)}</span><b id="blText">${esc(bl.text)}</b>${from}<span class="muted small">No number yet: it needs your own normal first.</span>${rows ? `<table class="bx-table"><tbody>${rows}</tbody></table>` : ''}${fold}</div>`;
  }
  const rows = bl.parts.map(p => (p.measured
    ? `<tr data-blpart="${esc(p.key)}"><td>${esc(p.label)}</td><td><b>${esc(p.say)}</b></td></tr>`
    : `<tr data-blpart="${esc(p.key)}" data-blmissing><td>${esc(p.label)}</td><td class="muted small">${esc(p.say)}</td></tr>`)).join('')
    + (bl.detail || []).map(p => `<tr data-bldetail="${esc(p.key)}"><td class="muted small">${esc(p.label)}</td><td class="muted small">${esc(p.say)}</td></tr>`).join('');
  const rs = bl.reasons || [];
  const reason = !rs.length ? (bl.level === 'low' ? '<p class="muted small" style="margin:0" id="blReason">Your body signs are close to your normal today.</p>' : '')
    : rs[0].ask ? `<p style="margin:0" id="blReason">${esc(NO_CAUSE)} <button type="button" class="linkbtn" data-bl="checkin" id="blCheckin">Open the check-in</button></p>`
    : `<p style="margin:0" id="blReason">${rs.map(r => esc(r.text)).join('. ')}.</p>`;
  return `<div class="card stack bx-card" id="bodyStressCard" data-bxcard="bodystress" data-blstatus="ok" data-bllevel="${esc(bl.level)}"><span class="eyebrow">${esc(NAME)}</span>
    <b id="blScore"><span class="num">${bl.score}</span> of 100 · ${esc(cap(bl.level))}</b>${from}
    <table class="bx-table" id="blParts"><caption class="muted small" style="text-align:left">Against your own normal</caption><tbody>${rows}</tbody></table>
    ${reason}${fold}</div>`;
}

/** Draw (or clear) the card. Makes its own mount above #brainHome when index.html has none. */
export function render(bl) {
  let el = document.querySelector('#bodyLoadHome');
  if (!el) {
    const anchor = document.querySelector('#brainHome'); if (!anchor) return;
    el = document.createElement('div'); el.className = 'stack'; el.id = 'bodyLoadHome'; el.hidden = true;
    anchor.insertAdjacentElement('beforebegin', el);
  }
  const open = !!el.querySelector('#blHow')?.open, html = cardHTML(bl);
  el.innerHTML = html; el.hidden = !html;
  if (open && el.querySelector('#blHow')) el.querySelector('#blHow').open = true; // a redraw does not close the fold
}

/** "How are you feeling?" goes to the morning check-in on Home. */
export function init() {
  if (ready || typeof document === 'undefined') return; ready = true;
  document.addEventListener('click', e => {
    const b = e.target.closest?.('[data-bl="checkin"]'); if (!b) return;
    const c = document.querySelector('#readyCard'); if (!c) return; c.dataset.open = '1';
    c.scrollIntoView({ behavior: 'smooth', block: 'center' });
    (c.querySelector('button:not([hidden]), input, select') || c).focus?.({ preventScroll: true });
  });
}
