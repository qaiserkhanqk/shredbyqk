// Weak links on screen (js/weaklinks.js): one short card on Home (#wlHome) and in the workout (#wlTrain, inside the
// day's plan): what we noticed, what was added, Undo / Not now; then "taken out" after a clean re-check. Also pulls the
// coach's removals and edits (Supabase coach_correctives, or this device's demo dashboard) and puts the corrective
// exercises into today's session (forToday, called from js/app.js dayItems).
import * as WL from './weaklinks.js';
import * as OWN from './owner.js';

const DEMO_KEY = 'qk_coach_correctives', LOCAL_ID = 'this-phone';
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let H = null; // { S(), LIB, persist(), cloud(), ctx(), onChange() }

export function initWeakLinks(host) {
  H = host;
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-wl]'); if (!b || !H) return;
    const S = H.S(), how = b.dataset.wl;
    if (how === 'undo' || how === 'notnow') WL.dismiss(S, b.dataset.rule, how);
    else WL.seen(S, b.dataset.notice);
    H.persist(); render(); H.onChange?.();
    if (how === 'rehab') H.openRehab?.(b.dataset.area || null);
  });
}

const startOfToday = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); };
/** Context for the engine, from the app (equipment, pain, skips, rehab state, programme position, time cap). */
function ctx() {
  const c = H.ctx() || {}, S = H.S();
  // A weak link found during today's workout starts with the NEXT session, not the one in progress.
  const today = (S.sessions || []).filter(s => !s.demo && s.at >= startOfToday()).map(s => s.at);
  return { ...c, startedAt: today.length ? Math.min(...today) : null };
}

/** Coach edits: from the server when signed in, else the demo dashboard on this device. */
async function coachRow() {
  try { const cl = H.cloud?.(); if (cl?.signedIn && cl.coachCorrectives) return (await OWN.during(cl, c => c.coachCorrectives())) ?? null; } catch { return null; } // after an account change: nothing (js/owner.js)
  try { return JSON.parse(localStorage.getItem(DEMO_KEY) || 'null')?.[LOCAL_ID] || null; } catch { return null; }
}

/** Confirm, re-check and clear; take in the coach's edits. Safe to call often (after a set, on Home). */
export function update() {
  if (!H) return { added: [], removed: [] };
  const S = H.S(), r = WL.update(S, H.LIB, ctx());
  if (r.added.length || r.removed.length) H.persist();
  coachRow().then(row => { if (row && WL.applyCoachEdits(H.S(), row).length) { H.persist(); render(); H.onChange?.(); } }).catch(() => {});
  render();
  return r;
}

/** Today's session with its corrective exercises in (dayItems in js/app.js). */
export function forToday(items) {
  if (!H || !items) return items;
  const S = H.S(); if (!S.weakLinks) return items;
  const c = ctx(), state = c.startedAt ? { ...S.weakLinks, active: Object.fromEntries(Object.entries(S.weakLinks.active || {}).filter(([, a]) => a.since < c.startedAt)) } : S.weakLinks;
  return WL.forSession(items, state, H.LIB, c).items;
}

/** What the daily posture card leaves out: exercises this rule really has in her workouts now, and any her coach took out. */
export function planned(ruleId) {
  const S = H?.S(), a = S?.weakLinks?.active?.[ruleId], out = Object.values(S?.weakLinks?.active || {}).filter(x => x.coachRemoved).flatMap(x => x.items.map(i => i.id));
  return a && !a.coachRemoved ? [...out, ...WL.placed(S.weakLinks, H.LIB, ctx(), ruleId).ids] : out;
}
function cardHTML(where, rule = null) {
  const S = H.S(), w = S.weakLinks; if (!w) return '';
  const n = WL.openNotices(w).find(x => !rule || x.rule === rule);
  if (n) {
    const a = w.active[n.rule], text = WL.noticeText(n, w, H.LIB), sub = n.kind === 'added' ? WL.retestText(a, H.LIB) : '';
    const eyebrow = n.kind === 'added' ? 'Added to your plan' : n.kind === 'removed' ? 'Taken out of your plan' : n.kind === 'rehab' ? 'Worth a rehab plan' : n.kind === 'physio' ? 'Taken out of your plan' : 'Changed by your coach';
    const btns = n.kind === 'rehab'
      ? `<button class="ghost" type="button" data-wl="ok" data-notice="${esc(n.id)}">Not now</button><button class="cta" type="button" data-wl="rehab" data-notice="${esc(n.id)}" data-area="${esc(n.area || '')}">Start rehab</button>`
      : n.kind === 'added'
      ? `<button class="ghost" type="button" data-wl="undo" data-rule="${esc(n.rule)}">Undo</button><button class="ghost" type="button" data-wl="notnow" data-rule="${esc(n.rule)}">Not now</button><button class="cta" type="button" data-wl="ok" data-notice="${esc(n.id)}">OK</button>`
      : `<button class="cta" type="button" data-wl="ok" data-notice="${esc(n.id)}">OK</button>`;
    return `<div class="card stack wl-card" data-wlcard="${where}" data-kind="${n.kind}" data-rule="${esc(n.rule)}" style="gap:6px"><span class="eyebrow">${eyebrow}</span>
      <p class="small" style="margin:0">${esc(text)}</p>${sub ? `<p class="muted small" style="margin:0">${esc(sub)}</p>` : ''}<div class="btn-row">${btns}</div></div>`;
  }
  // No news: in the workout only, a quiet line when a re-check is due.
  const due = where === 'train' && Object.values(w.active || {}).find(a => a.due && !a.coachRemoved);
  return due ? `<p class="muted small wl-due" style="margin:0">${esc(WL.retestText(due, H.LIB))}</p>` : '';
}
export function render() {
  if (!H) return;
  for (const [sel, where] of [['#wlHome', 'home'], ['#wlTrain', 'train'], ['#wlTrainTop', 'train']]) {
    const el = document.querySelector(sel); if (!el) continue;
    const html = cardHTML(where); el.innerHTML = html; el.hidden = !html;
  }
  // Under a check's own result: only that check's card (posture, walking, landing).
  for (const el of document.querySelectorAll('[data-wlresult]')) { const html = cardHTML('result', el.dataset.wlresult); el.innerHTML = html; el.hidden = !html; }
}
