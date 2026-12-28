// "Was this useful?" (brief §8): one small, dismissible question after a meaningful moment, at most once every
// 14 days (js/usage.js canAsk). The reasons are a fixed list; the optional note stays on this phone.
import { canAsk, answer, refine, feedbackShown, presenceGate, REASONS, FEEDBACK_TOPIC } from './usage.js';
import { shown as askShown } from './askbudget.js';
import { outreachHold } from './motivate.js';

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** Is the question itself in view: on the page, not in a hidden tab or a closed card, inside the window? */
const inView = box => { const r = box.isConnected && box.getClientRects().length ? box.getBoundingClientRect() : null; return !!r && r.height > 0 && r.bottom > 0 && r.top < innerHeight; };
/** Count the question once it has really been in front of the person (js/usage.js presenceGate, as the goal card does).
 *  Looks again when they scroll, come back to the app or reach it by keyboard; stops when seen or redrawn. */
function whenSeen(box, env, seen) {
  const gate = presenceGate(env || { visible: () => !document.hidden, shown: () => inView(box), later: (f, ms) => setTimeout(f, ms), cancel: h => clearTimeout(h) });
  const again = e => { if (!box.isConnected) return stop(); if (e?.type === 'focusin' && box.contains(e.target)) gate.announced('fb'); else gate.nudge(); };
  const on = [['scroll', { capture: true, passive: true }], ['visibilitychange', false], ['focusin', false], ['click', false]];
  const stop = () => { for (const [k, o] of on) document.removeEventListener(k, again, o); gate.drop(); };
  for (const [k, o] of on) document.addEventListener(k, again, o);
  gate.offer('fb', () => { stop(); seen(); });
  return stop;
}

/** Append the question to `host` if it may be asked now. save(): persist S. env: a stand-in screen, for tests. Returns
 *  true when it was drawn; it counts as asked only once it has been seen. */
export function mountFeedback(host, S, surface, { save, now = Date.now(), question = 'Was this useful?', env } = {}) {
  if (!host || !canAsk(S, surface, { now, hold: outreachHold(S, now) }).ok) return false;
  let answered = false;
  // Seen: starts its own 14 days and uses the day's optional question (js/askbudget.js), like any other.
  const seen = () => { feedbackShown(S, surface, { now }); askShown(S, FEEDBACK_TOPIC, now); save?.(); };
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
    if (answered) return; answered = true; // a double tap is one answer
    const v = b.dataset.fb; stopWatch(); seen(); // answering it is seeing it
    if (v === 'yes' || v === 'skip') { answer(S, surface, v, { now: Date.now() }); return done(v === 'yes' ? 'Thanks. Good to know.' : 'No problem.'); }
    if (v === 'no') {
      // 19 Dec 2026 (follow-up brief Phase 4): the "Not really" is saved now; the reason and note below only add to it.
      const at = Date.now(); answer(S, surface, 'no', { now: at }); save?.();
      box.innerHTML = `<span>What was off? (optional)</span>
        <div class="chip-wrap">${REASONS.map(r => `<button type="button" class="chip" data-fbr="${esc(r)}">${esc(r)}</button>`).join('')}</div>
        <label class="field">A note just for this phone (optional)<input maxlength="300" data-fbnote autocomplete="off"></label>
        <div><button type="button" class="ghost small" data-fbsend>Save</button> <button type="button" class="linkbtn small" data-fbnever>Don't ask again</button></div>`;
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
  const stopWatch = whenSeen(box, env, seen);
  return true;
}
