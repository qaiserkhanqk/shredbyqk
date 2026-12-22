// Home: the one learned suggestion (js/learn-guard.js). Draws into #learnOffer; nothing else.
import * as LG from './learn-guard.js';
import * as PM from './personal-model.js';
import * as PMA from './personal-model-app.js';
import * as R from './remember.js';
import { dayKey } from './load.js';
import * as ASK from './askbudget.js';

let A = null;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const TOPIC = 'learn-offer';

function current(S, now) {
  let modelOffer = null, records = [];
  try { modelOffer = S.pmodel?.since ? PM.suggestion(PMA.model(S), dayKey(now)) : null; } catch { /* no model yet */ }
  try { records = R.memoryOn(S) ? R.list(S, now) : []; } catch { /* no memory store */ }
  return LG.offer(S, now, { held: !!A.held(), records, modelOffer });
}

export function initLearnOffer(api) {
  A = api;
  // Me → Training days and reminders: the member's own switch for learned changes (js/learn-guard.js learnOn).
  const sw = document.querySelector('#pLearnAdj');
  if (sw) {
    sw.checked = LG.learnOn(A.S());
    sw.onchange = () => { (A.S().prefs ||= {}).learnAdjust = sw.checked; A.persist(); A.toast(sw.checked ? 'On. The app can make small changes from what it learns.' : 'Off. Your plan stays as written.'); A.changed?.(); renderLearnOffer(); };
  }
}

export function renderLearnOffer() {
  const box = document.getElementById('learnOffer'); if (!box || !A) return;
  const S = A.S(), now = Date.now(), u = LG.undoable(S, now);
  if (u) {
    box.hidden = false;
    box.innerHTML = `<span class="muted small">Usual training time set to ${esc(u.time)}.</span><button type="button" class="linkbtn" data-lo="undo">Undo</button>`;
  } else {
    const o = current(S, now), ok = o && ASK.allowed(S, TOPIC, now).ok;
    box.hidden = !ok; if (!ok) { box.innerHTML = ''; return; }
    ASK.shown(S, TOPIC, now);
    box.innerHTML = `<span class="eyebrow">A suggestion</span><b>${esc(o.text)}</b><span class="muted small">${esc(o.why)}</span>
      <div class="row"><button type="button" class="cta" data-lo="accept">Accept</button><button type="button" class="linkbtn" data-lo="later">Not now</button></div>`;
  }
  box.onclick = e => {
    const b = e.target.closest('[data-lo]'); if (!b) return;
    const S2 = A.S(), t = Date.now(), v = b.dataset.lo;
    if (v === 'undo') { const was = LG.undoable(S2, t); if (LG.undo(S2, t)) { if (was?.id === 'model') { try { PM.undoOffer(PMA.model(S2)); } catch { /* nothing to undo there */ } } A.toast('Undone. Your old time is back.'); } }
    else {
      const o = current(S2, t); if (!o) return renderLearnOffer();
      if (o.source === 'logs') { // the personal model keeps its own record, with its own Undo under Me
        const M = PMA.model(S2), day = dayKey(t);
        if (v === 'accept') { const prev = S2.plan?.time ?? null; (S2.plan ||= {}).time = o.time; PM.answerOffer(M, day, o.slot, 'accept', prev); ((S2.prefs ||= {}).learnOffers ||= {}).model = { answer: 'accept', at: t, prev, time: o.time }; S2.prefs.learnOffers.last = 'model'; }
        else PM.answerOffer(M, day, o.slot, 'later');
      } else if (v === 'accept') LG.accept(S2, o, t); else LG.later(S2, o, t);
      A.toast(v === 'accept' ? `Usual training time set to ${o.time}. You can undo this.` : 'Okay, not now.');
    }
    A.persist(); A.reminders?.(); renderLearnOffer(); A.changed?.();
  };
}
