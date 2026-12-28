// The "Any of these right now?" questions (js/pain-check.js), used at sign-up and as a sheet anywhere else.
// Every line starts unticked; "None of these" is a tap of its own, so silence is never read as "no".
import { painQuestions, painResult, recordPainCheck, clearedByPro, painDue, areaLabel } from './pain-check.js';

let A = null;
export function initPainCheck(api) { A = api; }
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function questionsHtml(area) {
  return `<div class="pc-list" role="group" aria-label="Any of these right now?">${painQuestions(area).map((f, i) => `<button type="button" class="pc-q" data-pcq="${i}" aria-pressed="false">${esc(f.q)}</button>`).join('')}</div>
    <button type="button" class="cta" data-pcnone>None of these</button><button type="button" class="cta" data-pcgo hidden>Next</button>`;
}
/** Handles a tap inside a box drawn with questionsHtml. Returns the result once answered, else null. */
export function questionsTap(box, area, e) {
  const q = e.target.closest('[data-pcq]'), none = e.target.closest('[data-pcnone]'), go = e.target.closest('[data-pcgo]');
  const on = () => [...box.querySelectorAll('[data-pcq][aria-pressed=true]')].map(b => +b.dataset.pcq);
  if (q) {
    const t = q.getAttribute('aria-pressed') !== 'true'; q.setAttribute('aria-pressed', t); q.classList.toggle('on', t);
    box.querySelector('[data-pcnone]').hidden = on().length > 0; box.querySelector('[data-pcgo]').hidden = !on().length;
    // An emergency sign is acted on the moment it is ticked, as in Rehab.
    const r = t ? painResult(area, on()) : null; return r?.level === 'emergency' ? r : null;
  }
  if (none) return painResult(area, [], true);
  if (go) return painResult(area, on());
  return null;
}
/** Saves the answers, and passes a serious sign to the one rehab warning record every screen reads. */
export function save(area, res) {
  const S = A.S(); recordPainCheck(S, area, res, Date.now());
  if (res.stop) A.warn(res.level, res.hits);
  A.persist();
}

export function openPainSheet(area, { then } = {}) {
  const a = areaLabel(area), due = painDue(A.S(), A.ctx());
  if (due?.area === a && due.held) return openHeld(a, then);
  A.openSheet(`<div><span class="eyebrow">${esc(a)}</span><h2 class="display h2" id="rsheetTitle" style="margin-top:6px;font-size:1.3rem">Any of these right now?</h2></div><div id="pcBox" class="stack">${questionsHtml(a)}</div>`);
  const box = document.getElementById('pcBox');
  box.onclick = e => {
    const r = questionsTap(box, a, e); if (!r || r.unanswered) return;
    save(a, r);
    if (!r.ok) { A.render(); return A.stop(r.level, r.hits); }
    A.closeSheet(); A.render(); if (then) then(); else A.toast('Thanks. You can train.');
  };
}
function openHeld(a, then) {
  A.openSheet(`<div><span class="eyebrow">${esc(a)}</span><h2 class="display h2" id="rsheetTitle" style="margin-top:6px;font-size:1.3rem">Check with your doctor or physio first</h2>
    <p class="muted small" style="margin:6px 0 0">Training waits until your ${esc(a.toLowerCase())} has been checked.</p></div>
    <button type="button" class="cta" id="pcCleared">I've been checked and cleared</button><button type="button" class="ghost full" id="pcAgain">Answer again</button>`);
  document.getElementById('pcCleared').onclick = () => { if (!clearedByPro(A.S(), a, Date.now())) return; A.persist(); A.closeSheet(); A.render(); then?.(); };
  document.getElementById('pcAgain').onclick = () => { const r = A.S().profile.painCheck?.[a]; if (r) delete r.held; openPainSheet(a, { then }); };
}
