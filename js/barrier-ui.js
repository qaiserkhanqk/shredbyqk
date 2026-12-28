// "What got in the way?" card on Training (launch brief §09, repeated friction; QK master prompt rev 3, 17 Dec 2026).
// Logic in js/barrier.js. Shown only after confirmed skips, never after silence. One optional question → one idea for
// today → Accept or Keep my plan. "Going forward instead?" opens a separate before/after preview that is committed only
// on Accept, and Undo refuses to overwrite a later edit. The same card welcomes someone back after a break, asks what
// to change when sessions are done but disliked, and reflects a goal reached. 18 Dec 2026 (brief §5A): a goal reached
// by its own evidence (js/goalrecord.js) shows one plain win and the same four next choices; after "Not enough time" it
// asks ONCE whether that keeps happening (never in quiet hours, stops after two unanswered days).
import * as BR from './barrier.js';
import * as GR from './goalrecord.js';
import { presenceGate } from './usage.js';
import { todayKey } from './opportunity.js';
import { openAssistant } from './chatui.js'; // one support entry: Talk to Muhammad (journey brief §2 step 10; #chatFab is retired, 20 Dec 2026)

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let X; // { S, persist, toast, go, refresh, todayChange }
/** Today's activity decision as the screen knows it (it includes this morning's check-in). */
const gateArg = () => (X.gate ? { gate: X.gate() } : {});
let picked = null; // the answer chosen this visit, before Accept

// Presentation gate (audit brief Phase 4, 18 Dec 2026). Rendering the card is not showing it: Training is drawn behind
// Home at start-up and on every refresh. Recognising a reached goal, and counting a goal or "does it keep happening?"
// prompt as shown, waits until the card has been in front of the person: app in front, Training showing, sign-up not
// covering it, the card on screen, for js/usage.js PRESENT_DWELL_MS (600 ms), or reached by keyboard or a screen reader
// (focus moved into it). A tab switch, the app going to the background or the card scrolling away restarts the wait; a
// new key (another account, a new revision, a correction) replaces it; the write re-checks the key (js/goalrecord.js).
let gate = null;
function presentGate() {
  if (gate) return gate;
  const $ = id => document.getElementById(id);
  gate = presenceGate({
    visible: () => !document.hidden,
    shown: () => {
      const el = $('barrierCard'), w = $('welcome');
      if (!el || el.hidden || !$('train')?.classList.contains('on') || (w && w.hidden === false) || !el.dataset.present || el.dataset.present !== gate?.pending) return false;
      const r = el.getBoundingClientRect(); return r.height > 0 && r.bottom > 0 && r.top < (window.innerHeight || document.documentElement.clientHeight || 0);
    },
    later: (fn, ms) => setTimeout(fn, ms), cancel: h => clearTimeout(h),
  });
  return gate;
}
/** Re-check a waiting presentation (tab switch, app back in front or to the background, scrolling). */
export function nudgeBarrier() { try { gate?.nudge(); } catch { /* never breaks the screen */ } }
/** Another account, sign-out: forget a presentation that was waiting. */
export function cancelBarrierPresentation() { try { gate?.drop(); } catch { /* never breaks the screen */ } }

export function initBarrier(ctx) {
  X = ctx;
  document.addEventListener('visibilitychange', nudgeBarrier);
  document.addEventListener('scroll', nudgeBarrier, { capture: true, passive: true });
  document.addEventListener('focusin', e => { const el = e.target?.closest?.('#barrierCard'); if (el?.dataset.present && gate) gate.announced(el.dataset.present); });
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-barrier]'); if (!b) return;
    const [act, arg] = b.dataset.barrier.split(':'), S = X.S, now = Date.now();
    if (act === 'pick') { picked = arg; BR.answered(S, arg, now); X.persist(); }
    else if (act === 'accept') { const r = BR.accept(S, BR.proposal(S, picked, { now }), now); X.persist(); X.toast(r?.ok ? 'Done for today. Your usual plan stays as it is. You can undo it here.' : 'Nothing changed.'); X.refresh?.(); }
    else if (act === 'forward') { BR.review(S, BR.proposal(S, picked, { scope: 'forward', now }), now); X.persist(); }
    else if (act === 'commit') {
      const r = BR.commit(S, S.barrier?.pending, now); X.persist();
      X.toast(r.ok ? 'Done. Your weekly plan is updated. You can undo it here.' : { stale: 'Your plan changed since this preview, so nothing was changed. Have another look.', expired: 'That preview expired, so nothing was changed.', account: 'This preview belongs to another account on this phone.', changed: 'The suggestion changed since you saw it, so nothing was changed. Have another look.', hold: 'Weekly changes wait while a hold or rehab review is active.' }[r.reason] || 'Nothing changed.');
      X.refresh?.();
    }
    else if (act === 'keep') { picked = null; S.barrier = { ...S.barrier, pending: null }; X.persist(); X.toast('Your plan stays as it is.'); }
    else if (act === 'undo') {
      const today = S.barrier?.accepted?.scope === 'today', r = today ? BR.undoToday(S, now) : BR.undo(S, now); X.persist(); picked = null;
      X.toast(r.ok ? 'Put back as it was.' : r.reason === 'newer-edit' ? 'Your plan was changed after this, so Undo left it alone. Your newer plan stays.' : 'Nothing to undo.'); X.refresh?.();
    }
    else if (act === 'route') { const p = BR.proposal(S, picked, { now }); picked = null; route(p.go); }
    else if (act === 'later') { BR.notNow(S, now); X.persist(); picked = null; }
    else if (act === 'stop') { BR.stopAsking(S); X.persist(); picked = null; X.toast("We won't ask this again."); }
    else if (act === 'done') { picked = null; S.barrier = { ...S.barrier, accepted: null }; X.persist(); }
    else if (act === 'back') { const w = BR.welcomeBack(S, now, gateArg()); if (!w) return renderBarrier(); BR.welcomed(S, w.last); X.persist(); // asked again at the tap: no longer due, nothing happens
      if (arg === 'fewer') { picked = 'energy'; BR.review(S, BR.proposal(S, 'energy', { scope: 'forward', now }), now); X.persist(); }
      else if (arg === 'coach') route('coach'); else X.toast('Same plan. Start whenever suits you.'); }
    else if (act === 'fit') { S.barrier = { ...S.barrier, fitAskedAt: now, fitAnswer: arg }; X.persist(); route(arg === 'exercises' ? 'swap' : arg === 'time' ? 'shortToday' : arg === 'days' ? 'days' : 'coach'); }
    else if (act === 'grgoal') { const id = b.closest('[data-gr]')?.dataset.gr; const r = BR.goalChoice(S, arg, now, { goalId: id }); if (id && arg !== 'finish') GR.setNext(S, id, arg, now); X.persist(); X.toast(r.line); if (r.go) route(r.go); X.refresh?.(); }
    else if (act === 'rec') { const r = BR.answerRecurring(S, arg, now); if (r.next?.kind === 'change') { picked = 'time'; BR.review(S, r.next, now); } X.persist(); X.toast(r.line); }
    else if (act === 'goal') { const r = BR.goalChoice(S, arg, now); S.barrier = { ...S.barrier, goalAnswered: now }; X.persist(); X.toast(r.line); if (r.go) route(r.go); X.refresh?.(); }
    renderBarrier();
  });
}

function route(go) {
  const $ = s => document.querySelector(s);
  if (go === 'pain') return X.go('rehab');
  if (go === 'rehab') return X.go('rehab');
  if (go === 'recovery') return X.go('vitals');
  if (go === 'coach') return openAssistant();
  if (go === 'todayChange') return X.todayChange ? X.todayChange() : X.go('train');
  if (go === 'shortToday') return $('#planTime')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  if (go === 'days' || go === 'contact') { const c = $('#planCard'); if (c) { c.open = true; c.scrollIntoView({ behavior: 'smooth', block: 'center' }); } return; }
  if (go === 'swap' || go === 'goal') return X.go(go === 'goal' ? 'progress' : 'train');
  if (go === 'equipment') { const r = $('#setupRow'); if (r && !r.hidden) r.scrollIntoView({ behavior: 'smooth', block: 'center' }); else X.toast('Choose Gym, Home or Travel when you start your next workout.'); }
}

export function renderBarrier() {
  const el = document.getElementById('barrierCard'); if (!el || !X) return;
  const S = X.S, b = S.barrier || {}, now = Date.now();
  if (BR.invalidate(S, now)) X.persist(); // another account, an edited plan or an expired preview: drop it quietly
  // key: the presentation this card is offered under (goal reached, recurring question); other cards are not gated.
  const show = (html, key = null) => { el.hidden = false; el.innerHTML = html; if (key) el.dataset.present = key; else { delete el.dataset.present; presentGate().drop(); } };
  // After Accept: confirm what changed, with Undo, until the person closes it.
  if (b.accepted && (b.undo || b.today)) return show(`<span class="eyebrow">${b.accepted.scope === 'today' ? 'Today only' : 'Plan updated'}</span><p style="margin:0">${esc(b.accepted.line)}</p>
      <div class="btn-row"><button type="button" class="ghost" data-barrier="undo">Undo</button><button type="button" class="linkbtn" data-barrier="done">Close</button></div>`);
  // A weekly change waiting for a yes: before and after, side by side.
  if (b.pending) { const v = b.pending.preview || {};
    return show(`<span class="eyebrow">Going forward</span><p style="margin:0">${esc(b.pending.line)}</p>
      <p class="small" style="margin:0">${esc(v.before)}<br><b>${esc(v.after)}</b></p><p class="muted small" style="margin:0">Nothing changes unless you accept. Past sessions stay as they are. You can undo it.</p>
      <div class="btn-row"><button type="button" class="cta" data-barrier="commit">Accept</button><button type="button" class="ghost" data-barrier="keep">Keep my plan</button></div>`); }
  if (picked) {
    const p = BR.proposal(S, picked, { now }), fwd = BR.proposal(S, picked, { scope: 'forward', now });
    const more = fwd.kind === 'change' ? '<button type="button" class="linkbtn" data-barrier="forward">Going forward instead?</button>' : '';
    return show(`<span class="eyebrow">One idea</span><p style="margin:0">${esc(p.line)}</p>
      ${p.kind === 'exception' ? `<p class="muted small" style="margin:0">Just for today. Nothing changes unless you accept.</p><div class="btn-row"><button type="button" class="cta" data-barrier="accept">Accept</button><button type="button" class="ghost" data-barrier="keep">Keep my plan</button></div>${more}`
        : p.kind === 'route' ? `<div class="btn-row"><button type="button" class="cta" data-barrier="route">${esc({ pain: 'Tell it where it hurts', rehab: 'Open rehab', recovery: 'See my recovery', coach: 'Message QK', shortToday: 'Show "Short on time?"', equipment: 'Change my kit', todayChange: 'Change today\'s session' }[p.go] || 'Open')}</button><button type="button" class="ghost" data-barrier="keep">Not now</button></div>${more}`
        : `<div class="btn-row"><button type="button" class="ghost" data-barrier="keep">Close</button></div>${more}`}`);
  }
  if (S.profile?.goalReachedAt && !b.goalAnswered) return show(`<span class="eyebrow">Your goal</span><b>${esc(BR.GOAL_DONE.line)}</b>
      <div class="chips-wrap" role="group" aria-label="What next">${BR.GOAL_DONE.options.map(o => `<button type="button" class="mchip" data-barrier="goal:${o.id}">${esc(o.label)}</button>`).join('')}</div>`);
  // A goal reached by its own evidence: one plain win and one next choice. Recognised (shown) once per revision.
  const had = JSON.stringify(S.goalRecords || []);
  GR.fromProfile(S, { now });
  const cg = GR.cardGoal(S, { now }), key = cg ? GR.presentKey(S, cg.id, { now }) : null;
  if (JSON.stringify(S.goalRecords || []) !== had) X.persist();
  if (cg && key && !GR.ignoredPrompt(S, cg.id)) {
    const wn = GR.winAndNext(S, cg.id, { now }), id = cg.id;
    el.dataset.gr = id;
    show(`<span class="eyebrow">Your goal</span><b role="status">${esc(wn.win)}</b><p class="muted small" style="margin:0">What would feel useful now?</p>
      <div class="chips-wrap" role="group" aria-label="What next">${BR.GOAL_DONE.options.map(o => `<button type="button" class="mchip" data-barrier="grgoal:${o.id}">${esc(o.label)}</button>`).join('')}</div>`, key);
    // Recognised (and one prompt day counted) only once presented; js/goalrecord.js presented() re-checks the key.
    presentGate().offer(key, () => { const r = GR.presented(X.S, id, key, { now: Date.now() }); if (r.reason !== 'stale') X.persist(); });
    return;
  }
  // After "Not enough time": one question, once, whether it keeps happening. Counted as asked only once presented.
  const q = BR.recurringAsk(S, now);
  if (q) { const rk = `rec|${BR.accountOf(S)}|${todayKey(now)}`;
    show(`<span class="eyebrow">Optional</span><b>${esc(q.line)}</b>
      <div class="chips-wrap" role="group" aria-label="Does it keep happening?">${q.options.map(o => `<button type="button" class="mchip" data-barrier="rec:${o.id}">${esc(o.label)}</button>`).join('')}</div>
      <div class="btn-row"><button type="button" class="linkbtn" data-barrier="stop">Don't ask again</button></div>`, rk);
    presentGate().offer(rk, () => { const S2 = X.S, t = Date.now(); if (`rec|${BR.accountOf(S2)}|${todayKey(t)}` !== rk || !BR.recurringAsk(S2, t)) return; BR.recurringShown(S2, t); X.persist(); });
    return; }
  // 19 Dec 2026 (journey brief check 04): each optional question below is counted in the app's one daily allowance
  // (js/askbudget.js) once it has been in front of the person, through the same presentation gate as the goal card.
  const counted = (which, html) => { const k = `${which}|${BR.accountOf(S)}|${todayKey(now)}`; show(html, k);
    presentGate().offer(k, () => { const S2 = X.S, t = Date.now(); if (`${which}|${BR.accountOf(S2)}|${todayKey(t)}` !== k) return; BR.markShown(S2, which, t); X.persist(); }); };
  const w = BR.welcomeBack(S, now, gateArg());
  if (w) return counted('welcome', `<span class="eyebrow">Welcome back</span><b>${esc(w.line)}</b>
      <div class="chips-wrap" role="group" aria-label="What fits this week?">${w.options.map(o => `<button type="button" class="mchip" data-barrier="back:${o.id}">${esc(o.label)}</button>`).join('')}</div>`);
  const f = BR.fitCheck(S, now, gateArg());
  if (f) return counted('fit', `<span class="eyebrow">Optional</span><b>${esc(f.line)}</b>
      <div class="chips-wrap" role="group" aria-label="What would you change?">${f.options.map(o => `<button type="button" class="mchip" data-barrier="fit:${o.id}">${esc(o.label)}</button>`).join('')}</div>
      <div class="btn-row"><button type="button" class="linkbtn" data-barrier="later">Not now</button></div>`);
  const d = BR.due(S, now, gateArg());
  if (!d) { el.hidden = true; el.innerHTML = ''; delete el.dataset.present; presentGate().drop(); return; }
  counted('due', `<span class="eyebrow">Optional</span><b>You skipped ${d.missed} planned sessions lately. What got in the way?</b>
    <p class="muted small" style="margin:0">No problem either way. Your answer stays on this phone.</p>
    <div class="chips-wrap" role="group" aria-label="What got in the way?">${BR.OPTIONS.map(o => `<button type="button" class="mchip" data-barrier="pick:${o.id}">${esc(o.label)}</button>`).join('')}</div>
    <div class="btn-row"><button type="button" class="linkbtn" data-barrier="later">Not now</button><button type="button" class="linkbtn" data-barrier="stop">Don't ask again</button></div>`);
}
