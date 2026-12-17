// The evening question on Home (#trainAsk): "Did you train today?" on a planned day with nothing logged, from 19:00
// (or two hours after the planned time); until noon the next day it asks about yesterday. One tap answers it for the
// learning model (js/personal-model-app.js answerPlan → S.oppLog). "Not now" records nothing: the day stays unknown,
// never a miss. Answers stay on this phone. It changes nothing in the plan.
import * as PMA from './personal-model-app.js';
import * as ASK from './askbudget.js';

let H = null; // { S(), persist(), toast(t), onChange(), decision() }
const DONE = { completed: 'Noted: you trained. To add the details, use "Trained without the app?" in Training.', rescheduled: 'Noted: moved to another day. That session stays next.', missed: 'Noted: skipped. That session stays next.' };

export function initTrainAsk(host) {
  H = host;
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-trask]'); if (!b || !H) return;
    const S = H.S(), q = PMA.trainAsk(S); if (!q) return render();
    const v = b.dataset.trask;
    if (v === 'later') PMA.askLater(S, q.day);
    else { PMA.answerPlan(S, v, Date.now(), q.day); try { PMA.update(S, H.decision?.()); } catch {} H.toast?.(DONE[v]); }
    H.persist(); render(); H.onChange?.();
  });
}

export function askHTML(q) {
  if (!q) return '';
  const when = q.yesterday ? 'yesterday' : 'today';
  return `<b>Did you train ${when}?</b>
    <p class="muted small" style="margin:0">Your planned session isn't logged. One tap helps the app learn which days work for you.</p>
    <div class="btn-row trask-row"><button type="button" class="cta" data-trask="completed">Yes, I trained</button><button type="button" class="ghost" data-trask="rescheduled">Moved it</button><button type="button" class="ghost" data-trask="missed">Skipped it</button></div>
    <button type="button" class="linkbtn" data-trask="later">Not now</button>`;
}

export function render() {
  const el = document.getElementById('trainAsk'); if (!el || !H) return;
  const S = H.S(), q0 = PMA.trainAsk(S), q = q0 && ASK.allowed(S, 'trainAsk').ok ? q0 : null;
  if (q) ASK.shown(S, 'trainAsk');
  const h = askHTML(q); el.innerHTML = h; el.hidden = !h;
}
