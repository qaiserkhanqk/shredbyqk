// The Train screen's view of the signed condition rules (js/train-rx.js). Build 2, 23 Dec 2026.
// Draws nothing until a rule is signed in js/train-guard.js. It only reads `pr` (prescriptions()) and writes the two
// answers a rule may ask for: her diabetes team's own amounts, and whether she has had a spine fracture (S.trainRx).
// Those answers stay on the phone (js/owner.js; tests/privacy-payloads.test.mjs "never" list).
import { rxCards, weekNote } from './train-rx.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** HTML for inside the "For your health" fold. '' when nothing is signed and no week is known. */
export function rxHtml(pr, { S = {}, pregnant = false } = {}) {
  const cards = rxCards(pr), wk = pregnant ? weekNote(pr?.pregnancyWeek) : '';
  const input = c => c.id === 'diabetes.carb-plan'
    ? `<details class="fold" data-rxin="diabetes"><summary class="small">${S.trainRx?.diabetes ? 'Change these amounts' : 'Add your team\'s amounts'}</summary>
        <label class="small">Before exercise<input type="text" id="rxDmBefore" maxlength="80" value="${esc(S.trainRx?.diabetes?.before || '')}" placeholder="What your team told you"></label>
        <label class="small">During exercise<input type="text" id="rxDmDuring" maxlength="80" value="${esc(S.trainRx?.diabetes?.during || '')}" placeholder="What your team told you"></label>
        <button type="button" class="ghost" data-rxsave="diabetes">Save</button></details>`
    : c.id === 'osteoporosis.loading'
      ? `<div class="btn-row" data-rxin="fracture"><span class="small">Have you had a spine fracture?</span><button type="button" class="ghost${S.trainRx?.spineFracture === true ? ' on' : ''}" data-rxfx="1">Yes</button><button type="button" class="ghost${S.trainRx?.spineFracture === false ? ' on' : ''}" data-rxfx="0">No</button></div>` : '';
  return (wk ? `<p class="small" id="rxWeek" style="margin:6px 0 0">${esc(wk)}</p>` : '')
    + cards.map(c => `<div class="rx-card" data-rx="${esc(c.id)}"><b class="small">${esc(c.title)}</b><ul class="lf-todo">${c.lines.map(l => `<li>${esc(l)}</li>`).join('')}</ul>${c.progress ? `<p class="small" data-rxprog="1" style="margin:2px 0 0">${esc(c.progress)}</p>` : ''}${input(c)}</div>`).join('');
}

/** Wire the two inputs. ctx: { S, persist(), rerender() } */
export function wireRx(root, ctx) {
  if (!root) return;
  root.querySelectorAll('[data-rxsave="diabetes"]').forEach(b => b.onclick = () => {
    const before = root.querySelector('#rxDmBefore')?.value.trim().slice(0, 80) || '', during = root.querySelector('#rxDmDuring')?.value.trim().slice(0, 80) || '';
    const rx = (ctx.S.trainRx ||= {}); if (before || during) rx.diabetes = { before, during, at: Date.now() }; else delete rx.diabetes;
    ctx.persist(); ctx.rerender();
  });
  root.querySelectorAll('[data-rxfx]').forEach(b => b.onclick = () => { (ctx.S.trainRx ||= {}).spineFracture = b.dataset.rxfx === '1'; ctx.persist(); ctx.rerender(); });
}
