// The evening question on Home (#trainAsk): "Did you train today?" on a planned day with nothing logged, from 19:00
// (or two hours after the planned time); until noon the next day it asks about yesterday. One tap answers it for the
// learning model (js/personal-model-app.js answerPlan → S.oppLog). "Not now" records nothing: the day stays unknown,
// never a miss. Answers stay on this phone. It changes nothing in the plan.
// 22 Dec 2026 (QK): the same card asks "Did you finish this workout?" when real sets were logged with no Finish
// (js/personal-model-app.js finishAsk). It completes a record the person started, so it does not wait for, or use, the
// one-optional-question allowance; "no questions" and "just listen" still switch it off (js/askbudget.js).
import * as PMA from './personal-model-app.js';
import * as ASK from './askbudget.js';

let H = null; // { S(), persist(), toast(t), onChange(), decision() }
const DONE = { completed: 'Noted: you trained. To add the details, use "Trained without the app?" in Training.', rescheduled: 'Noted: moved to another day. That session stays next.', missed: 'Noted: skipped. That session stays next.' };

/** What the card asks now: { kind: 'finish' | 'train', q } or null. The unfinished workout goes first. */
export function current(S, now = Date.now()) {
  const f = PMA.finishAsk(S, now);
  if (f && !['off', 'muted', 'listening'].includes(ASK.allowed(S, 'finishAsk', now).why)) return { kind: 'finish', q: f };
  const t = PMA.trainAsk(S, now);
  return t && ASK.allowed(S, 'trainAsk', now).ok ? { kind: 'train', q: t } : null;
}

export function initTrainAsk(host) {
  H = host;
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-trfin]'); if (!b || !H) return;
    // The answer belongs to the workout the card named, even if another one became due since it was drawn.
    const S = H.S(), q = PMA.finishAsk(S); if (!q || q.workoutId !== b.dataset.wid) return render();
    const yes = b.dataset.trfin === 'yes';
    PMA.answerFinish(S, q, yes); if (yes) { try { PMA.update(S, H.decision?.()); } catch {} }
    H.toast?.(yes ? 'Saved: workout finished.' : 'OK. It stays as started, not finished.');
    H.persist(); render(); H.onChange?.();
  });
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

export function finishHTML(q) {
  if (!q) return '';
  const wid = String(q.workoutId || '').replace(/[^\w.:~-]/g, '');
  return `<b>Did you finish this workout?</b>
    <p class="muted small" style="margin:0">You logged ${q.sets} set${q.sets === 1 ? '' : 's'} ${q.yesterday ? 'yesterday' : 'today'} but didn't tap Finish. It counts as done only when you finish it.</p>
    <div class="btn-row trask-row"><button type="button" class="cta" data-trfin="yes" data-wid="${wid}">Yes, I finished</button><button type="button" class="ghost" data-trfin="no" data-wid="${wid}">No</button></div>`;
}

export function render() {
  const el = document.getElementById('trainAsk'); if (!el || !H) return;
  const S = H.S(), c = current(S);
  if (c?.kind === 'train') ASK.shown(S, 'trainAsk');
  const h = c?.kind === 'finish' ? finishHTML(c.q) : askHTML(c?.q); el.innerHTML = h; el.hidden = !h;
}
