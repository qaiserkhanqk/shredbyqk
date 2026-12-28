// "Was this useful?" (brief §8): one small, dismissible question after a meaningful moment, at most once every
// 14 days (js/usage.js canAsk). The reasons are a fixed list; the optional note stays on this phone.
import { canAsk, answer, refine, REASONS, FEEDBACK_TOPIC } from './usage.js';
import { shown as askShown } from './askbudget.js';

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** Append the question to `host` if it may be asked now. save(): persist S. Returns true when shown. */
export function mountFeedback(host, S, surface, { save, now = Date.now(), question = 'Was this useful?' } = {}) {
  if (!host || !canAsk(S, surface, { now }).ok) return false;
  askShown(S, FEEDBACK_TOPIC, now); save?.(); // uses the day's optional question (js/askbudget.js), like any other
  const box = document.createElement('div');
  box.className = 'fb-ask small'; box.setAttribute('role', 'group'); box.setAttribute('aria-label', question);
  box.innerHTML = `<span>${esc(question)}</span>
    <button type="button" class="ghost small" data-fb="yes">Yes</button>
    <button type="button" class="ghost small" data-fb="no">Not really</button>
    <button type="button" class="linkbtn small" data-fb="skip" aria-label="Not now">Not now</button>`;
  const done = text => { box.innerHTML = `<span class="muted">${esc(text)}</span>`; save?.(); };
  box.onclick = e => {
    const b = e.target.closest('[data-fb]'); if (!b) return;
    e.stopPropagation(); // never also opens the score card
    const v = b.dataset.fb;
    if (v === 'yes' || v === 'skip') { answer(S, surface, v, { now: Date.now() }); return done(v === 'yes' ? 'Thanks. Good to know.' : 'No problem.'); }
    if (v === 'no') {
      // 19 Dec 2026 (follow-up brief Phase 4): the "Not really" is saved now; the reason and note below only add to it.
      const at = Date.now(); answer(S, surface, 'no', { now: at }); save?.();
      box.innerHTML = `<span>What was off? (optional)</span>
        <div class="chip-wrap">${REASONS.map(r => `<button type="button" class="chip" data-fbr="${esc(r)}">${esc(r)}</button>`).join('')}</div>
        <label class="field">A note just for this phone (optional)<input maxlength="300" data-fbnote autocomplete="off"></label>
        <div><button type="button" class="ghost small" data-fbsend>Send</button> <button type="button" class="linkbtn small" data-fbnever>Don't ask again</button></div>`;
      let reason = null;
      box.onclick = ev => {
        ev.stopPropagation();
        const r = ev.target.closest('[data-fbr]');
        if (r) { reason = r.dataset.fbr; refine(S, at, { reason }); save?.(); box.querySelectorAll('[data-fbr]').forEach(x => x.classList.toggle('on', x === r)); return; }
        if (ev.target.closest('[data-fbnever]')) { refine(S, at, { reason }); answer(S, surface, 'never', { now: at }); return done('Okay, we won\'t ask again.'); }
        if (ev.target.closest('[data-fbsend]')) { refine(S, at, { reason, note: box.querySelector('[data-fbnote]')?.value.trim() }); return done('Thanks. Noted on this phone.'); }
      };
    }
  };
  host.appendChild(box);
  return true;
}
