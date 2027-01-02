// Screens for the "Cycle & life stage" card (QK female brief, 23 Dec 2026). Logic: js/lifestage-card.js,
// js/stage-resolver.js, js/stage-plan.js. This file only draws and saves. Nothing here is sent anywhere.
//   • sign-up: the first view of the Health step (#obHealth), only for an adult who chose Female;
//   • Me → Health profile: the same answers, changeable; one follow-up at a time; the return to running after a birth;
//     a discreet "Cycle & life stage" link for any other adult;
//   • Home: one action, one easier option, the reason, "How are you feeling today?" (#stageToday);
//   • the urgent warning signs, one tap from all three, with no account, network or payment needed (#lcUrgent).
import { openChange, keepStage } from './lifestage.js';
import { simple } from './steps.js'; // the short pages members see (QK, 1 Jan 2027)
import * as LC from './lifestage-card.js';
import * as SR from './stage-resolver.js';
import * as SP from './stage-plan.js';
import { PREGNANCY_WARNING_SIGNS, POSTPARTUM_WARNING_SIGNS } from './cycle/pregnancy.js';
import { fromCard as maternalFromCard } from './maternal-urgent.js'; // "Something feels wrong" in pregnancy or after a birth closes exercise too (25 Dec 2026, Twin brief 06)

let A = null; // { S(), persist(), toast(msg), changed(), session(): { planned }, checkedIn(): boolean, shorter(), train(), calm(), cycleOffer() }
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = id => document.getElementById(id);
const dayKey = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const chip = (attr, id, label, on) => `<button type="button" class="mchip ${on ? 'on' : ''}" ${attr}="${esc(id)}" aria-pressed="${!!on}">${esc(label)}</button>`;
const saved = () => { A.persist(); try { SR.record(A.S(), Date.now()); A.persist(); } catch (e) { console.warn('stage record', e); } A.changed?.(); };

export function initLifeCard(api) { A = api; try { if (SR.record(A.S(), Date.now())) A.persist(); } catch (e) { console.warn('stage record', e); } }

/* ---------- Urgent warning signs: always one tap away, works offline ---------- */
// Wording: QK, 23 Dec 2026: "call your local emergency number / go to the nearest emergency department" plus the two
// ambulance numbers already in the app. No other number is added here. The lists are the ones Cycle already shows
// (js/cycle/pregnancy.js, CDC Hear Her), with one line added for sudden confusion (NICE CG192; LS-URG-1, adds care only).
export const URGENT_INTRO = 'Get medical help now if you have any of these. Call your local emergency number or go to the nearest emergency department. Ambulance: 998 in the UAE, 1122 in Pakistan. Do not wait for the app, a coach or your next appointment.';
export const CONFUSION_SIGN = 'Sudden confusion, or seeing or hearing things that others do not';
export const URGENT_AFTER = 'These signs matter through pregnancy and for a year after a birth. If something feels wrong and it is not on the list, get help anyway.';
export function urgentHTML() {
  const li = xs => xs.map(x => `<li>${esc(x)}</li>`).join('');
  return `<div class="stack" id="lcUrgentBody"><h2 class="display h2" tabindex="-1">Urgent warning signs</h2><p role="alert"><b>${esc(URGENT_INTRO)}</b></p>
    <b class="small">In pregnancy</b><ul class="issues">${li([...PREGNANCY_WARNING_SIGNS, CONFUSION_SIGN])}</ul>
    <b class="small">After a birth</b><ul class="issues">${li([...POSTPARTUM_WARNING_SIGNS, CONFUSION_SIGN])}</ul>
    <p class="muted small">${esc(URGENT_AFTER)}</p><button type="button" class="cta" id="lcUrgentClose">Close</button></div>`;
}
export function openUrgent() {
  let dlg = $('lcUrgent'); if (!dlg) { dlg = document.createElement('dialog'); dlg.id = 'lcUrgent'; dlg.className = 'body-ask lc-urgent'; dlg.setAttribute('aria-label', 'Urgent warning signs'); document.body.appendChild(dlg); }
  dlg.innerHTML = urgentHTML();
  const close = () => { try { dlg.close(); } catch { dlg.removeAttribute('open'); } };
  $('lcUrgentClose').onclick = close;
  try { dlg.showModal(); } catch { dlg.setAttribute('open', ''); }
  setTimeout(() => dlg.querySelector('h2')?.focus?.(), 30);
}
const URGENT_LINK = '<button type="button" class="linkbtn small" data-lc="urgent">Urgent warning signs</button>';

/* ---------- The card itself (shared by sign-up and Me) ---------- */
const draft = { picks: [], step: 'card', confirm: null, fu: null, fuVal: null };
const loadDraft = () => { draft.picks = LC.picksOf(A.S()); draft.step = 'card'; draft.confirm = null; draft.fu = null; draft.fuVal = null; };
const shortChips = () => LC.SHORT_GROUPS.map(([t, ids]) => `<div class="about-q">${t ? `<b>${esc(t)}</b>` : ''}<div class="chips-wrap lc-chips" role="group" aria-label="${esc(t || LC.SHORT.none)}">${ids.map(id => chip('data-lcp', id, LC.SHORT[id], draft.picks.includes(id))).join('')}</div></div>`).join('');
const chipsHTML = () => simple() ? shortChips() : `<div class="chips-wrap lc-chips" role="group" aria-label="${esc(LC.QUESTION)}">${LC.OPTIONS.map(o => chip('data-lcp', o.id, o.label, draft.picks.includes(o.id))).join('')}</div>`;
const consentHTML = () => `<div class="stack lc-consent" id="lcConsent" role="group" aria-label="Use these answers for your plan?"><b>Use these answers for your plan?</b>${LC.CONSENT_LINES.map(l => `<p class="muted small" style="margin:0">${esc(l)}</p>`).join('')}
  ${draft.confirm ? `<p class="small" id="lcConflict" role="status">${esc(draft.confirm)}</p>` : ''}
  <button type="button" class="cta" data-lc="use">${esc(LC.USE_LABEL)}</button><button type="button" class="ghost" data-lc="dont">${esc(LC.DONT_LABEL)}</button><button type="button" class="linkbtn" data-lc="back">Back</button></div>`;
function followHTML(f, named = false) { // named: the question is already the page's heading
  const multi = !!f.multi, cur = draft.fuVal;
  const on = v => (multi ? (cur || []).includes(v) : cur === v);
  const then = f.then && cur && cur !== 'unknown' && cur !== 'skip' ? `<b class="small">${esc(f.then.q)}</b><div class="chips-wrap" role="group" aria-label="${esc(f.then.q)}">${f.then.options.map(o => chip('data-lcfu2', o.v, o.label, draft.fuMore === o.v)).join('')}</div>` : '';
  return `<div class="stack lc-follow" id="lcFollow" data-fu="${esc(f.id)}">${named ? '' : `<b>${esc(f.q)}</b>`}<div class="chips-wrap" role="group" aria-label="${esc(f.q)}">${f.options.map(o => chip('data-lcfu', o.v, o.label, on(o.v))).join('')}</div>${then}
    ${multi || f.then ? '<button type="button" class="cta" data-lc="fuSave">Save</button>' : ''}<button type="button" class="linkbtn" data-lc="fuSkip">Skip</button></div>`;
}
/** Handles a tap inside any of the card's views. Returns 'redraw' | 'done' | null. onDone: leave the card. */
function tap(e, { signup = false } = {}) {
  const t = e.target, S = A.S(), now = Date.now();
  if (t.closest('[data-lc=urgent]')) { openUrgent(); return 'handled'; }
  const p = t.closest('[data-lcp]');
  if (p) { draft.picks = LC.toggle(draft.picks, p.dataset.lcp); return 'redraw'; }
  const fu = t.closest('[data-lcfu]'), fu2 = t.closest('[data-lcfu2]'), f = draft.fu;
  if (fu && f) {
    const v = fu.dataset.lcfu;
    if (f.multi) { const cur = new Set(draft.fuVal || []); cur.has(v) ? cur.delete(v) : cur.add(v); draft.fuVal = [...cur]; return 'redraw'; }
    draft.fuVal = v;
    if (f.then && v !== 'unknown' && v !== 'skip') return 'redraw';
    return finishFollow(v);
  }
  if (fu2 && f) { draft.fuMore = fu2.dataset.lcfu2; return 'redraw'; }
  const b = t.closest('[data-lc]')?.dataset.lc; if (!b) return null;
  if (b === 'continue') {
    if (!draft.picks.length) { LC.skipCard(S, now); saved(); return 'done'; }
    if (draft.picks.length === 1 && draft.picks[0] === 'none') { LC.applyNone(S, now); saved(); return 'done'; }
    const c = LC.conflicts(draft.picks); draft.confirm = c.length ? `${c[0].ask} Go back to change it, or carry on.` : null;
    draft.step = 'consent'; return 'redraw';
  }
  if (b === 'skip') { LC.skipCard(S, now); saved(); return 'done'; }
  if (b === 'back') { draft.step = 'card'; return 'redraw'; }
  if (b === 'dont') { LC.applyCard(S, { picks: draft.picks, use: false }, now); saved(); if (!signup) A.toast('Not saved. Your plan uses general checks only.'); return 'done'; }
  if (b === 'use') {
    const wasPreg = !!LC.cardOf(S)?.stages?.pregnant && !draft.picks.includes('pregnant'); LC.applyCard(S, { picks: draft.picks, use: true }, now); saved();
    draft.fu = LC.nextFollowUp(S) || (!signup && !wasPreg && draft.picks.includes('postpartum') ? LC.FOLLOW_UPS.find(f => f.id === 'ppSince') : null); /* saved again in Me: a wrong tap can be put right; leaving it keeps the old answer */ draft.fuVal = null; draft.fuMore = undefined;
    if (draft.fu) { draft.step = 'follow'; return 'redraw'; }
    if (!signup) A.toast('Saved. Your plan works around this.');
    return 'done';
  }
  if (b === 'fuSave' && f) return finishFollow(draft.fuVal);
  if (b === 'fuSkip' && f) return finishFollow(undefined);
  return null;
}
function finishFollow(v) {
  const f = draft.fu, S = A.S();
  LC.answerFollowUp(S, f.id, v, Date.now(), draft.fuMore); saved();
  if (f.id === 'tracking' && v === 'yes') { try { A.cycleOffer?.(); } catch { /* offered later in Me */ } }
  draft.fu = null; draft.fuVal = null; draft.fuMore = undefined;
  // After a birth the plan needs one more answer before it is made: how long ago (QK, 30 Dec 2026: "Yes, add it").
  if (f.id === 'restrictions') { const n = LC.nextFollowUp(S); if (n?.id === 'ppSince') { draft.fu = n; return 'redraw'; } }
  return 'done'; // one follow-up at a time: the next one waits in Me → Health profile
}

/* ---------- sign-up: the first view of #obHealth ---------- */
/** Should sign-up show the card now? */
export const signupDue = () => !!A && LC.askAtSignup(A.S());
/** The simple sign-up card: answers and permission on one page. Nothing is saved before "Use for my plan". */
function oneCard() {
  const c = draft.picks.length ? LC.conflicts(draft.picks) : [];
  return `<h2 class="display h2" tabindex="-1">${esc(LC.TITLE)}</h2>${shortChips()}
    ${draft.picks.length ? `<div class="stack lc-consent" id="lcConsent" role="group" aria-label="Use these answers for your plan?">${c.length ? `<p class="small" id="lcConflict" role="status">${esc(c[0].ask)}</p>` : ''}
      ${LC.CONSENT_LINES.map(l => `<p class="muted small" style="margin:0">${esc(l)}</p>`).join('')}<button type="button" class="cta" data-lc="use">${esc(LC.USE_LABEL)}</button><button type="button" class="ghost" data-lc="dont">${esc(LC.DONT_LABEL)}</button></div>`
    : `<button class="ghost" type="button" data-lc="skip">${esc(LC.SKIP_LABEL)}</button>`}${URGENT_LINK}`;
}
/** Draws the card into box. next(): called when the person leaves it (saved, not saved, or skipped). */
export function drawSignup(box, next) {
  loadDraft();
  const paint = () => {
    box.innerHTML = draft.step === 'consent' ? `<h2 class="display h2" tabindex="-1">${esc(LC.TITLE)}</h2>${consentHTML()}`
      : draft.step === 'follow' && draft.fu ? `<h2 class="display h2" tabindex="-1">${esc(simple() ? draft.fu.q : LC.TITLE)}</h2>${followHTML(draft.fu, simple())}`
      : simple() ? oneCard()
      : `<h2 class="display h2" tabindex="-1">${esc(LC.TITLE)}</h2><div class="about-q"><b>${esc(LC.QUESTION)}</b><span class="muted small">${esc(LC.HINT)}</span>${chipsHTML()}</div>
         <button class="cta" type="button" data-lc="continue">${esc(LC.CONTINUE_LABEL)}</button><button class="linkbtn" type="button" data-lc="skip">${esc(LC.SKIP_LABEL)}</button>${URGENT_LINK}`;
    box.dataset.lcview = draft.step; A.bar?.(draft.step === 'card' ? 1 : 2);
  };
  box.onclick = e => {
    if (simple() && e.target.closest('[data-lcp=none]')) { LC.applyNone(A.S(), Date.now()); saved(); delete box.dataset.lcview; return next(); } // one tap, as "None" is on the next two pages
    const r = tap(e, { signup: true });
    if (r === 'redraw') { paint(); if (e.target.closest('[data-lc], [data-lcfu]')) { box.closest('#welcome')?.scrollTo?.(0, 0); box.querySelector('h2')?.focus?.(); } }
    else if (r === 'done') { delete box.dataset.lcview; next(); }
  };
  paint();
}

/** Sign-up, for an adult the card is NOT offered to by itself: one quiet link under the conditions question. */
export const manualLink = S => (!(simple() && S?.profile?.gender === 'man') /* a man is not shown Cycle at sign-up; it stays in Me */ && LC.manualOffer(S?.profile) && !LC.autoOffer(S?.profile) && ['unasked', 'skipped'].includes(LC.cardState(S)) ? `<button class="linkbtn small" type="button" id="hpLife">${esc(LC.TITLE)} (optional)</button>` : '');

/* ---------- Me → Health profile ---------- */
let editing = false, runOpen = false;
const runDraft = new Set();
function runHTML(S) {
  const c = LC.cardOf(S); if (!c?.consent?.plan || !c.stages?.postpartum) return '';
  const r = LC.impactReady(S, Date.now());
  if (LC.earlyBirth(S, Date.now()).early) return '<div class="stack lc-run" id="lcRun"><b class="small">Running and impact</b><p class="muted small" style="margin:0">Not in the first 6 weeks after a birth. You can come back to this then.</p></div>';
  if (r.ok) return `<div class="stack lc-run" id="lcRun"><b class="small">Running and impact</b><p class="muted small" style="margin:0">Back in your plan. This is your own report of your care team's approval, not a medical clearance held by the app. Tell the app at any new pain, leaking or heaviness.</p><button type="button" class="linkbtn" data-lcr="off">Take running and impact out again</button></div>`;
  if (!runOpen) return `<div class="stack lc-run" id="lcRun"><b class="small">Running and impact</b><p class="muted small" style="margin:0">${r.why === 'stopped' ? 'Paused since you said something felt wrong. Check in with your care team, then do the readiness check again.' : 'Left out while you recover. They come back when your doctor, midwife or physio has approved them and your readiness check is clear.'}</p><button type="button" class="ghost" data-lcr="open">My care team has approved running</button></div>`;
  return `<div class="stack lc-run" id="lcRun"><b class="small">Readiness check</b><p class="muted small" style="margin:0">Tick anything you have noticed in the last week. If nothing applies, leave them all blank.</p>
    <div class="chips-wrap" role="group" aria-label="Readiness check">${LC.READINESS_ITEMS.map(i => chip('data-lcri', i.id, i.label, runDraft.has(i.id))).join('')}</div>
    <button type="button" class="cta" data-lcr="save">Save</button><button type="button" class="linkbtn" data-lcr="cancel">Cancel</button></div>`;
}
/** The block inside the Health profile card. */
export function blockHTML() {
  if (!A) return '';
  const S = A.S(), p = S.profile || {}; if (!LC.manualOffer(p)) return '';
  const st = LC.cardState(S), auto = LC.autoOffer(p), r = SR.resolve(S, { now: Date.now() });
  if (editing) return `<div class="stack lc-block" id="lcBlock"><b>${esc(LC.TITLE)}</b>${draft.step === 'consent' ? consentHTML() : draft.step === 'follow' && draft.fu ? followHTML(draft.fu) : `<span class="muted small">${esc(LC.HINT)}</span>${chipsHTML()}<button type="button" class="cta" data-lc="continue">${esc(LC.CONTINUE_LABEL)}</button><button type="button" class="linkbtn" data-lcb="cancel">Cancel</button>`}</div>`;
  // Someone the card is not offered to by itself gets one quiet link, and nothing else, until they open it.
  if (!auto && (st === 'unasked' || st === 'skipped')) return `<div class="lc-block" id="lcBlock"><button type="button" class="linkbtn" data-lcb="edit">${esc(LC.TITLE)} (optional)</button></div>`;
  const fu = LC.nextFollowUp(S);
  return `<div class="stack lc-block" id="lcBlock"><b>${esc(LC.TITLE)}</b><p class="muted small" style="margin:0" id="lcSummary">${esc(LC.summary(S))}</p>
    ${r.stages.unclear ? '<p class="small" id="lcUnclear" style="margin:0">An earlier answer says "pregnant or breastfeeding". Your plan stays careful for both. If you like, tell the app which applies.</p>' : ''}
    ${LC.noPeriodsLine(S) ? `<p class="small" id="lcNoPeriods" style="margin:0">${esc(LC.NO_PERIODS_LINE)}</p>` : ''}
    ${r.reason ? `<p class="small" id="lcReason" style="margin:0">${esc(r.reason)}</p>` : ''}
    ${fu ? ((draft.fu = draft.fu?.id === fu.id ? draft.fu : fu), followHTML(draft.fu)) : ''}
    ${runHTML(S)}
    <button type="button" class="ghost" data-lcb="edit">${st === 'unasked' || st === 'skipped' ? 'Answer now' : 'Change'}</button>
    ${LC.planPermitted(S) ? '<button type="button" class="linkbtn" data-lcb="withdraw">Stop using this for my plan</button>' : ''}${r.restrictions.urgentFirst ? URGENT_LINK : ''}
    <p class="muted small" style="margin:0">Stays on this phone. Your coach does not see it. The app never works a life stage out for itself.</p></div>`;
}
/** A tap inside the Health profile card. Returns true when it was one of ours (the caller redraws). */
export function blockTap(e) {
  if (!A || !e.target.closest('#lcBlock')) return false;
  const S = A.S(), now = Date.now(), b = e.target.closest('[data-lcb]')?.dataset.lcb, rr = e.target.closest('[data-lcr]')?.dataset.lcr, ri = e.target.closest('[data-lcri]');
  if (b === 'edit') { loadDraft(); editing = true; return true; }
  if (b === 'cancel') { editing = false; return true; }
  if (b === 'withdraw') { if (!confirm('Stop using these answers for your plan? They are deleted from this phone. Your plan goes back to general checks.')) return true; LC.withdraw(S, now); SR.eraseRecords(S); saved(); A.toast('Deleted. Your plan uses general checks only.'); return true; }
  if (ri) { const id = ri.dataset.lcri; runDraft.has(id) ? runDraft.delete(id) : runDraft.add(id); return true; }
  if (rr && rr !== 'off' && LC.earlyBirth(S, now).early) { runOpen = false; return true; }
  if (rr === 'open') { if (!confirm('Has your doctor, midwife or physio said running or impact is fine for you now? The app keeps this as your own report.')) return true; LC.setRunOk(S, true, now); runDraft.clear(); runOpen = true; saved(); return true; }
  if (rr === 'cancel') { runOpen = false; return true; }
  if (rr === 'save') { LC.setReadiness(S, [...runDraft], now); runOpen = false; saved(); A.toast(runDraft.size ? 'Saved. Running and impact wait. Please mention this to your care team.' : 'Saved. Running and impact are back, one step at a time.'); return true; }
  if (rr === 'off') { LC.setRunOk(S, false, now); saved(); A.toast('Running and impact are out again.'); return true; }
  const r = tap(e);
  if (r === 'done') { editing = false; return true; }
  return !!r;
}
/** Opens the card for editing from elsewhere (the Home card, the general check). */
export function editNow() { if (!A) return; loadDraft(); editing = true; }

/* ---------- She changed an answer in one place and another still has the old one (29 Dec 2026) ----------
   Neutral on purpose: after a loss it never asks whether she is pregnant, and never says why it asks. */
const CHANGED = { pregnant: 'Your pregnancy answer has changed.', postpartum: 'Your answer about recovering after a birth has changed.', breastfeeding: 'Your breastfeeding answer has changed.', trying: 'Your answer about trying for a baby has changed.' };
export const changeHTML = k => `<div class="stack" id="stChanged" role="group" aria-label="${esc(CHANGED[k])}"><b class="small">${esc(CHANGED[k])}</b><p class="small" style="margin:0">Use it in the whole app?</p><div class="btn-row"><button type="button" class="ghost" data-stchange="all" data-k="${k}">Yes, use it</button><button type="button" class="linkbtn" data-stchange="keep" data-k="${k}">No, keep it as it was</button></div></div>`;

/* ---------- Home: one action, one easier option, the reason ---------- */
export function renderHome() {
  const el = $('stageToday'); if (!el || !A) return;
  const S = A.S(), day = dayKey(), plan = (() => { try { return SP.dayPlan(S, { day, now: Date.now(), held: !!A.held?.(), session: A.session?.() || null, checkedIn: !!A.checkedIn?.() }); } catch (e) { console.warn('stage plan', e); return null; } })();
  if (LC.dropBirthSince(S)) saved();
  if (!plan) { el.hidden = true; el.innerHTML = ''; delete el.dataset.felt; return; }
  const btn = a => (a?.act ? `<button type="button" class="${a.act === 'urgent' ? 'stop' : 'cta'}" data-st="${a.act}">${esc(a.act === 'urgent' ? 'See the warning signs' : a.act === 'train' ? 'Open today\'s session' : a.act === 'shorter' ? 'Make today shorter' : 'Open')}</button>` : '');
  el.hidden = false; el.dataset.hash = plan.hash; el.dataset.urgent = plan.urgent ? '1' : ''; if (LC.feelToday(S, day)) el.dataset.felt = '1'; else delete el.dataset.felt;
  const changed = plan.urgent ? null : openChange(S), born = !plan.urgent && !changed && LC.birthAskDue(S, Date.now()) ? LC.FOLLOW_UPS.find(f => f.id === 'ppSince') : null;
  el.innerHTML = `${changed ? changeHTML(changed) : ''}${born ? `<div class="stack" id="stBorn" role="group" aria-label="${esc(born.q)}"><b class="small">${esc(born.q)}</b><div class="chips-wrap">${born.options.map(o => chip('data-stborn', o.v, o.t ?? o.label ?? o.l, false)).join('')}</div></div>` : ''}${LC.noPeriodsLine(S) ? `<p class="small" id="stNoPeriods" style="margin:0">${esc(LC.NO_PERIODS_LINE)}</p>` : ''}<span class="eyebrow">Your plan today</span><b id="stAction">${esc(plan.action.text)}</b>${btn(plan.action)}
    ${plan.alt ? `<p class="small" id="stAlt" style="margin:0">${esc(plan.alt.text)}</p>` : ''}
    ${plan.reason ? `<p class="muted small" id="stReason" style="margin:0">${esc(plan.reason)}</p>` : ''}
    ${plan.ask ? `<div class="stack" id="stFeel" role="group" aria-label="How are you feeling today?"><b class="small">How are you feeling today?</b><div class="chips-wrap">${Object.entries(LC.FEEL).map(([v, l]) => chip('data-stfeel', v, l, false)).join('')}${chip('data-stfeel', 'skip', 'Skip', false)}</div></div>` : ''}
    ${plan.offer ? `<div class="stack" id="stOffer"><p class="small" style="margin:0">${esc(plan.offer.text)}</p><div class="btn-row"><button type="button" class="ghost" data-stoffer="yes">Yes, a lighter week</button><button type="button" class="linkbtn" data-stoffer="no">No thanks</button></div></div>` : ''}
    ${plan.lighter ? '<p class="small" id="stLighter" style="margin:0">Lighter week on. <button type="button" class="linkbtn" data-st="undoLighter">Undo</button></p>' : ''}
    ${!plan.urgent && !changed && A.planOffer?.() ? '<div class="stack" id="stPlans"><p class="small" style="margin:0">There is a workout plan for you now.</p><div class="btn-row"><button type="button" class="ghost" data-stplan="see">See it</button><button type="button" class="linkbtn" data-stplan="no">No thanks</button></div></div>' : ''}
    ${plan.helped ? `<div class="stack" id="stHelped"><b class="small">Did the lighter week help?</b><div class="chips-wrap">${chip('data-sthelped', 'yes', 'Yes', false)}${chip('data-sthelped', 'no', 'Not really', false)}${chip('data-sthelped', 'skip', 'Skip', false)}</div></div>` : ''}
    ${plan.paused.length ? `<details class="lc-paused"><summary class="linkbtn small">What is paused</summary><ul class="issues" id="stPaused">${plan.paused.map(x => `<li>${esc(x)}</li>`).join('')}</ul></details>` : ''}
    ${URGENT_LINK}`;
  el.onclick = e => {
    const S2 = A.S(), now = Date.now(), f = e.target.closest('[data-stfeel]')?.dataset.stfeel, o = e.target.closest('[data-stoffer]')?.dataset.stoffer, h = e.target.closest('[data-sthelped]')?.dataset.sthelped, st = e.target.closest('[data-st]')?.dataset.st;
    if (e.target.closest('[data-lc=urgent]') || st === 'urgent') return openUrgent();
    const sp = e.target.closest('[data-stplan]')?.dataset.stplan;
    if (sp === 'see') return A.planSee?.();
    if (sp === 'no') { A.planNo?.(); return renderHome(); }
    const cg = e.target.closest('[data-stchange]');
    if (cg) { const k = cg.dataset.k; if (cg.dataset.stchange === 'keep') { keepStage(S2, k, now); saved(); renderHome(); return; }
      const r = LC.endEverywhere(S2, k, now); saved(); renderHome(); return A.toast(r === 'cycle' ? 'Saved. Cycle still has your old answer. You can change it there.' : 'Saved.'); }
    const bn = e.target.closest('[data-stborn]')?.dataset.stborn;
    if (bn) { LC.saveBirthSince(S2, bn, now); saved(); renderHome(); return A.toast(bn === 'skip' ? 'Skipped. Your plan stays short and gentle. You can add it in Me.' : 'Saved.'); }
    if (f) { LC.setFeel(S2, f, dayKey(), now); maternalFromCard(S2, { feel: f, day: dayKey(), now }); saved(); renderHome(); if (f === 'wrong') openUrgent(); return; } // help first: no reassurance, no workout offer
    if (o) { LC.answerOffer(S2, 'lighterWeek', o, dayKey(), now); saved(); renderHome(); return A.toast(o === 'yes' ? 'Lighter week on. You can undo it here.' : 'Left as it is.'); }
    if (h) { LC.setHelped(S2, h, now); saved(); return renderHome(); }
    if (st === 'undoLighter') { LC.undoOffer(S2, 'lighterWeek', now); saved(); renderHome(); return A.toast('Back to your usual week.'); }
    if (st === 'train') return A.train?.();
    if (st === 'shorter') return A.shorter?.();
    if (st === 'calm') return A.calm?.();
  };
}

/* ---------- The general safety question before an all-out test (nothing known about her) ---------- */
let generalAsked = '';
/** { ok, why } for the Performance Lab. Asked at most once a day; never stored as an answer about her. */
export function generalCheck() {
  if (!A) return { ok: true, why: '' };
  const r = SR.resolve(A.S(), { now: Date.now() }); if (!r.generalCheck) return { ok: true, why: '' };
  const day = dayKey(); if (generalAsked === day + ':go') return { ok: true, why: '' };
  if (generalAsked === day + ':skip') return { ok: false, why: 'Skipped for today. You can tell the app more in Me, under Health profile.' };
  const go = confirm(`${SR.GENERAL_CHECK.q}\n\n${SR.GENERAL_CHECK.hint}\n\nOK: ${SR.GENERAL_CHECK.yes}.  Cancel: ${SR.GENERAL_CHECK.no}.`);
  generalAsked = day + (go ? ':go' : ':skip');
  return go ? { ok: true, why: '' } : { ok: false, why: 'Skipped for today. You can tell the app more in Me, under Health profile.' };
}
