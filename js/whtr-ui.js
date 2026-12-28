// The waist tape step and the "Waist to height" card (QK, 23 Dec 2026). Rules and sources: js/whtr.js.
// One optional step: one line on where the tape goes, one field, one Save. It lives on Body composition (Longevity →
// Body composition) and is offered from Me and the running plan when a plan rule would use it. The reading is saved
// with the other Longevity checks (S.longevity.tests, id 'waist', in cm) and stays on the phone.
import * as W from './whtr.js';
import { pregnantNow } from './lifestage.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const unitOf = S => ((S.prefs?.tapeUnit || 'cm') === 'in' ? 'in' : 'cm');
// 23 Dec 2026: a member who measures in inches reads the target in inches too (the stored value stays cm).
export const inUnit = (line, u) => (u === 'in' ? String(line).replace(/(\d+(?:\.\d+)?) cm\b/g, (_, n) => `${Math.round(+n / 2.54 * 10) / 10} in`) : line);

/** The card. '' under 18 (adult classes only) and in pregnancy (a waist says nothing about body shape then). */
export function cardHtml(S, now = Date.now()) {
  const p = S.profile || {};
  if (+p.age < 18 || pregnantNow(S)) return ''; // pregnancy said on any screen (js/lifestage.js; 25 Dec 2026, Twin brief 05)
  const res = W.memberResult(S, now), last = W.newestWaist(S, now), u = unitOf(S), noHeight = !(+p.heightCm > 100);
  const shown = last ? (u === 'in' ? Math.round(last.cm / 2.54 * 10) / 10 : last.cm) : null;
  const head = res ? res.title : last && !last.fresh ? 'Time to measure again' : last ? 'Waist saved' : 'Not measured yet';
  const line = noHeight ? 'Add your height in Me, then measure your waist.' : res ? inUnit(res.line, u) : last && !last.fresh ? 'Your last reading is over 6 months old.' : last ? `Waist ${shown} ${u}.` : W.MEMBER_LINE;
  return `<div class="card stack" id="whtrCard">
    <div class="card-head" style="margin:0"><div><span class="eyebrow">Waist to height</span><h2 class="display h2" id="whtrTitle">${esc(head)}</h2></div>${res ? `<span class="num" id="whtrRatio" aria-label="Waist divided by height">${res.ratio.toFixed(2)}</span>` : ''}</div>
    <p class="small" style="margin:0" id="whtrLine">${esc(line)}</p>
    ${noHeight ? '<button type="button" class="ghost" data-go="profile">Add your height</button>' : `<details id="whtrStep"${last ? '' : ' open'}><summary class="small" style="min-height:44px;display:flex;align-items:center">${last ? 'Measure again' : 'Measure your waist'}</summary>
      <div class="stack" style="margin-top:8px">
        <p class="muted small" style="margin:0" id="whtrHow">${esc(W.HOW)}</p>
        <label class="field">Waist (${u === 'in' ? 'inches' : 'cm'})<input id="whtrIn" type="number" inputmode="decimal" step="0.1" min="${u === 'in' ? 16 : 40}" max="${u === 'in' ? 79 : 200}"></label>
        <p class="small" id="whtrErr" role="alert" style="margin:0" hidden></p>
        <button type="button" class="cta" id="whtrSave">Save waist</button>
      </div></details>`}
    <p class="muted small" style="margin:0">Stays on this phone.</p></div>`;
}

/** Read the field, save the reading, and redraw. ctx: { persist, toast }. @returns the saved cm, or null */
export function save(S, value, now = Date.now()) {
  const cm = W.toCm(value, unitOf(S));
  if (!W.okWaist(cm)) return null;
  ((S.longevity ||= {}).tests ||= []).push({ id: 'waist', value: cm, at: now });
  W.syncWaist(S, now);
  return cm;
}
export function bind(root, S, ctx = {}, redraw = () => {}) {
  const btn = root?.querySelector('#whtrSave'); if (!btn) return;
  btn.addEventListener('click', () => {
    const inp = root.querySelector('#whtrIn'), err = root.querySelector('#whtrErr');
    const cm = save(S, inp.value);
    if (cm == null) { err.textContent = `Enter your waist in ${unitOf(S) === 'in' ? 'inches (16 to 79)' : 'cm (40 to 200)'}.`; err.hidden = false; inp.focus(); return; }
    try { ctx.persist?.(); } catch (e) { console.warn('waist save', e); }
    redraw();
    ctx.toast?.('Waist saved.');
  });
}

/** One quiet line offering the tape step where a plan rule would use it, or ''. */
export function offerHtml(S, now = Date.now()) {
  const o = W.offerTape(S, now);
  return o ? `<button type="button" class="ghost small" id="whtrOfferLine" data-go="bodycomp" data-scrollto="#whtrCard" style="min-height:44px">${esc(o.text)}</button>` : '';
}
