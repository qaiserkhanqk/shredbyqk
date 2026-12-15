// "What got in the way?" card on Training (launch brief §09, repeated friction). Logic in js/barrier.js.
// One optional question → one proposed change shown before anything happens → Accept or Keep my plan → Undo.
import * as BR from './barrier.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let X; // { S, persist, toast, go, refresh }
let picked = null; // the answer chosen this visit, before Accept

export function initBarrier(ctx) {
  X = ctx;
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-barrier]'); if (!b) return;
    const [act, arg] = b.dataset.barrier.split(':'), S = X.S, now = Date.now();
    if (act === 'pick') { picked = arg; BR.answered(S, arg, now); X.persist(); }
    else if (act === 'accept') { const p = BR.proposal(S, picked); BR.accept(S, p, now); X.persist(); X.toast('Done. Your plan is updated. You can undo it here.'); X.refresh?.(); }
    else if (act === 'keep') { picked = null; X.toast('Your plan stays as it is.'); }
    else if (act === 'undo') { BR.undo(S); X.persist(); picked = null; X.toast('Put back as it was.'); X.refresh?.(); }
    else if (act === 'route') { const p = BR.proposal(S, picked); picked = null; route(p.go); }
    else if (act === 'later') { BR.notNow(S, now); X.persist(); picked = null; }
    else if (act === 'stop') { BR.stopAsking(S); X.persist(); picked = null; X.toast("We won't ask this again."); }
    else if (act === 'done') { picked = null; S.barrier = { ...S.barrier, accepted: null }; X.persist(); }
    renderBarrier();
  });
}

function route(go) {
  const $ = s => document.querySelector(s);
  if (go === 'pain') return X.go('rehab');
  if (go === 'recovery') return X.go('vitals');
  if (go === 'coach') return $('#chatFab')?.click();
  if (go === 'shortToday') return $('#planTime')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  if (go === 'equipment') { const r = $('#setupRow'); if (r && !r.hidden) r.scrollIntoView({ behavior: 'smooth', block: 'center' }); else X.toast('Choose Gym, Home or Travel when you start your next workout.'); }
}

export function renderBarrier() {
  const el = document.getElementById('barrierCard'); if (!el || !X) return;
  const S = X.S, b = S.barrier || {};
  // After Accept: confirm what changed, with Undo, until the person closes it.
  if (b.accepted && b.undo) {
    el.hidden = false;
    el.innerHTML = `<span class="eyebrow">Plan updated</span><p style="margin:0">${esc(b.accepted.line)}</p>
      <div class="btn-row"><button type="button" class="ghost" data-barrier="undo">Undo</button><button type="button" class="linkbtn" data-barrier="done">Close</button></div>`;
    return;
  }
  if (picked) {
    const p = BR.proposal(S, picked);
    el.hidden = false;
    el.innerHTML = `<span class="eyebrow">One idea</span><p style="margin:0">${esc(p.line)}</p>
      ${p.kind === 'change' ? '<p class="muted small" style="margin:0">Nothing changes unless you accept. You can undo it.</p><div class="btn-row"><button type="button" class="cta" data-barrier="accept">Accept</button><button type="button" class="ghost" data-barrier="keep">Keep my plan</button></div>'
        : p.kind === 'route' ? `<div class="btn-row"><button type="button" class="cta" data-barrier="route">${esc({ pain: 'Tell it where it hurts', recovery: 'See my recovery', coach: 'Message QK', shortToday: 'Show "Short on time?"', equipment: 'Change my kit' }[p.go] || 'Open')}</button><button type="button" class="ghost" data-barrier="keep">Not now</button></div>`
        : '<div class="btn-row"><button type="button" class="ghost" data-barrier="keep">Close</button></div>'}`;
    return;
  }
  const d = BR.due(S);
  if (!d) { el.hidden = true; el.innerHTML = ''; return; }
  el.hidden = false;
  el.innerHTML = `<span class="eyebrow">Optional</span><b>${d.missed} planned sessions didn't happen lately. What got in the way?</b>
    <p class="muted small" style="margin:0">No problem either way. Your answer stays on this phone.</p>
    <div class="chips-wrap" role="group" aria-label="What got in the way?">${BR.OPTIONS.map(o => `<button type="button" class="mchip" data-barrier="pick:${o.id}">${esc(o.label)}</button>`).join('')}</div>
    <div class="btn-row"><button type="button" class="linkbtn" data-barrier="later">Not now</button><button type="button" class="linkbtn" data-barrier="stop">Don't ask again</button></div>`;
}
