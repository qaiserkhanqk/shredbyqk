// Screens for the health question and the pre-exercise safety check (audit fixes, 23 Dec 2026).
//   • sign-up step #obHealth: two short views in one step (conditions and medicines, then the safety check);
//   • Me → "Health profile" card (#hpCard): the same answers, changeable any time; lifts a doctor hold only through
//     "A doctor has cleared me to exercise";
//   • the one-step height / weight ask used the first time a calorie target is needed (openBodyAsk).
// Logic lives in js/health-intake.js and js/exercise-safety.js; this file only draws and saves. Nothing here is sent
// anywhere: the answers stay in S.profile and S.food.supp on this phone.
import * as HI from './health-intake.js';
import * as XS from './exercise-safety.js';
import { conditionOf } from './health-profile.js';
import { readAge, WHOLE_AGE_TEXT } from './person.js';
import * as LCU from './lifestage-card-ui.js'; // 23 Dec 2026 (female brief): the "Cycle & life stage" card

let A = null; // { S(), persist(), toast(msg), changed(), today() }
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = id => document.getElementById(id);
const dayKey = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

export function initHealthIntake(api) {
  A = api;
  document.addEventListener('qk:health-profile', e => openCard({ edit: !!e.detail?.edit }));
  try { if (XS.syncLongevity(A.S(), dayKey())) A.persist(); } catch (e) { console.warn('health profile', e); }
}

/* ---------- the two groups of chips (shared by sign-up and the card) ---------- */
const draft = { ids: new Set(), none: false, meds: '', safety: new Set(), safeNone: false };
function loadDraft() {
  const S = A.S(), st = HI.answerState(S);
  draft.ids = new Set(HI.picksOf(S)); draft.none = st === 'none'; draft.meds = HI.medsOf(S);
  draft.safety = new Set(XS.picksOf(S, dayKey())); draft.safeNone = XS.safetyAnswered(S) && !draft.safety.size;
}
const chip = (attr, id, label, on, lock = false) => `<button type="button" class="mchip ${on ? 'on' : ''}" ${attr}="${esc(id)}" aria-pressed="${on}"${lock ? ' aria-disabled="true"' : ''}>${esc(label)}</button>`;
function condHTML() {
  const S = A.S(), shown = HI.chipsFor(S.profile), ids = new Set(shown.map(c => c.id));
  // A tick made before (or on another screen) always shows, even when its chip is not offered to this person now.
  const more = HI.followUpsFor(draft.ids); for (const c of more) ids.add(c.id); // Insulin under Diabetes, Arthritis under Joint: only once the parent is ticked
  const extra = [...draft.ids].filter(id => !ids.has(id)).map(conditionOf).filter(Boolean);
  return `<div class="chips-wrap" role="group" aria-label="Medical conditions">${[...shown, ...extra].map(c => chip('data-hpc', c.id, c.label, draft.ids.has(c.id))).join('')}${chip('data-hpc', 'none', 'None', draft.none && !draft.ids.size)}</div>
    ${more.length ? `<div class="chips-wrap hp-more" role="group" aria-label="Does any of this apply too?">${more.map(c => chip('data-hpc', c.id, c.label, draft.ids.has(c.id))).join('')}</div>` : ''}
    <input class="hp-meds" id="hpMeds" maxlength="${HI.MEDS_MAX}" autocomplete="off" placeholder="Medicines you take (optional)" aria-label="Medicines you take regularly" value="${esc(draft.meds)}">`;
}
function safeHTML() {
  const held = XS.doctorHold(A.S()), e = XS.safetyOf(A.S()) || {};
  return `<div class="ob-pick hp-safe" role="group" aria-label="Safety check">${XS.SAFETY_ITEMS.map(i => { const on = draft.safety.has(i.id), lock = i.holds === 'doctor' && !!e[i.id]; return `<button type="button" class="${on ? 'on' : ''}" data-hps="${i.id}" aria-pressed="${on}"${lock ? ' aria-disabled="true"' : ''}><b>${esc(i.label)}</b></button>`; }).join('')}<button type="button" class="${draft.safeNone && !draft.safety.size ? 'on' : ''}" data-hps="none" aria-pressed="${draft.safeNone && !draft.safety.size}"${held ? ' aria-disabled="true"' : ''}><b>None of these</b></button></div>`;
}
/** Handles a tap on either group. Returns true when it was one of ours. */
function tap(e) {
  const c = e.target.closest('[data-hpc]'), s = e.target.closest('[data-hps]');
  if (c) {
    const id = c.dataset.hpc, m = $('hpMeds'); if (m) draft.meds = m.value;
    if (id === 'none') { draft.none = !draft.none; if (draft.none) { draft.ids.clear(); draft.meds = ''; } }
    else { draft.ids.has(id) ? draft.ids.delete(id) : draft.ids.add(id); draft.none = false; }
    { const keep = new Set(HI.followUpsFor(draft.ids).map(c => c.id)); for (const k of [...draft.ids]) if (conditionOf(k)?.under && !keep.has(k)) draft.ids.delete(k); }
    return 'cond';
  }
  if (s) {
    const id = s.dataset.hps, e0 = XS.safetyOf(A.S()) || {};
    if (s.getAttribute('aria-disabled') === 'true') { A.toast('This stays on until you record that a doctor has cleared you.'); return 'safe'; }
    if (id === 'none') { draft.safeNone = !draft.safeNone; if (draft.safeNone) for (const k of [...draft.safety]) if (!e0[k]) draft.safety.delete(k); }
    else { draft.safety.has(id) ? draft.safety.delete(id) : draft.safety.add(id); draft.safeNone = false; }
    return 'safe';
  }
  return null;
}
function saveCond() {
  const m = $('hpMeds'); if (m) draft.meds = m.value;
  return HI.applyAnswer(A.S(), { ids: [...draft.ids], meds: draft.meds, none: draft.none }, Date.now());
}
const safetyTouched = () => draft.safety.size > 0 || draft.safeNone;
function saveSafety() {
  if (!safetyTouched()) { XS.skipSafety(A.S(), Date.now()); return { hold: XS.doctorHold(A.S()) ? 'doctor' : null, newHold: false }; }
  return XS.answerSafety(A.S(), [...draft.safety], Date.now(), dayKey());
}

/* ---------- sign-up: #obHealth, two views ---------- */
let signupDone = null, view = 1;
/** Draws the step. done(): called when the person leaves it (answered or skipped). */
export function drawSignup(done) {
  // 23 Dec 2026 (female brief): for an adult who chose Female, the optional "Cycle & life stage" card comes first
  // (view 0), before the conditions question, the lab checklist, any calorie target and any workout.
  signupDone = done; view = LCU.signupDue() ? 0 : 1; loadDraft(); paintSignup();
}
/** Back inside this step: from the safety check to the conditions, one page at a time. */
export function backOne() { if (view !== 2) return false; view = 1; loadDraft(); paintSignup(); return true; }
function paintSignup() {
  const box = $('obHealth'); if (!box) return; if (view) A.bar?.(view + 2);
  if (view === 0) return LCU.drawSignup(box, () => { view = 1; loadDraft(); paintSignup(); box.closest('#welcome')?.scrollTo?.(0, 0); box.querySelector('h2')?.focus?.(); });
  box.innerHTML = view === 1
    ? `<h2 class="display h2">Do you have any medical conditions or take regular medicines?</h2>${condHTML()}
       <p class="note" style="margin:0">Stays on this phone.</p>
       <button class="cta" type="button" id="hpNext">Next</button><button class="linkbtn" type="button" id="hpSkip">Skip for now</button>${LCU.manualLink(A.S())}`
    : `<h2 class="display h2">One safety check</h2><div class="about-q"><b>Is any of this true for you?</b>${safeHTML()}</div>
       <button class="cta" type="button" id="hpNext">Next</button><button class="linkbtn" type="button" id="hpSkip">Skip for now</button>`;
  box.onclick = e => {
    if (e.target.closest('#hpLife')) { view = 0; return LCU.drawSignup(box, () => { view = 1; loadDraft(); paintSignup(); }); } // the discreet manual entry, for an adult the card is not offered to by itself
    const t = tap(e);
    // In sign-up a tap on "None" always means none, also when it was already chosen (coming Back, or signing up again
    // on the same phone): it never un-ticks itself and leaves the person stuck on the step.
    if (e.target.closest('[data-hpc=none]') && !draft.none) { draft.none = true; draft.ids.clear(); draft.meds = ''; }
    if (e.target.closest('[data-hps=none]') && !draft.safeNone && e.target.closest('[data-hps=none]').getAttribute('aria-disabled') !== 'true') { const e0 = XS.safetyOf(A.S()) || {}; draft.safeNone = true; for (const k of [...draft.safety]) if (!e0[k]) draft.safety.delete(k); }
    // "None" and "None of these" move on by themselves, as the goal and limit answers do (one tap each).
    const auto = (t === 'cond' && view === 1 && draft.none && !draft.ids.size) || (t === 'safe' && view === 2 && draft.safeNone && !draft.safety.size);
    if (t && !auto) return paintSignup();
    const next = auto || e.target.closest('#hpNext'), skip = !auto && e.target.closest('#hpSkip'); if (!next && !skip) return;
    const S = A.S();
    if (view === 1) {
      if (skip) HI.skip(S, Date.now()); else saveCond();
      A.persist(); view = 2; paintSignup(); box.closest('#welcome')?.scrollTo?.(0, 0); box.querySelector('h2')?.focus?.(); return;
    }
    if (skip) XS.skipSafety(S, Date.now()); else saveSafety();
    A.persist(); A.changed?.(); signupDone?.();
  };
}

/* ---------- Me → Health profile ---------- */
export function renderCard() {
  const box = $('hpBody'); if (!box || !A) return;
  const S = A.S(), held = XS.doctorHold(S), open = box.dataset.edit === '1';
  if (!open) {
    box.innerHTML = `${LCU.blockHTML()}<p class="muted small" style="margin:0" id="hpSummary">${esc(HI.summary(S))} ${esc(XS.summary(S, dayKey()))}</p>
      ${held ? `<p class="note hp-hold" id="hpHold" role="status">${esc(XS.HOLD_TEXT)}</p><button type="button" class="ghost" id="hpClear">${esc(XS.CLEAR_LABEL)}</button>` : XS.cleared(S) ? `<button type="button" class="linkbtn" id="hpUnclear">${esc(XS.WITHDRAW_LABEL)}</button>` : XS.canRecordClearance(S) ? `<button type="button" class="ghost" id="hpClear">${esc(XS.CLEAR_LABEL)}</button>` : ''}
      <button type="button" class="ghost" id="hpEdit">Change my answers</button>
      <p class="muted small" style="margin:0">Stays on this phone. Not a diagnosis: the app only works more carefully around what you tell it.</p>`;
  } else {
    box.innerHTML = `<div class="about-q"><b>Any medical conditions or regular medicines?</b>${condHTML()}</div>
      <div class="about-q"><b>Is any of this true for you?</b>${safeHTML()}</div>
      <button type="button" class="cta" id="hpSave">Save</button><button type="button" class="linkbtn" id="hpCancel">Cancel</button>`;
  }
  box.onclick = e => {
    if (LCU.blockTap(e)) return renderCard();
    if (tap(e)) return renderCard();
    if (e.target.closest('#hpEdit')) { loadDraft(); box.dataset.edit = '1'; return renderCard(); }
    if (e.target.closest('#hpCancel')) { box.dataset.edit = ''; return renderCard(); }
    if (e.target.closest('#hpSave')) {
      const saidNone = draft.none && !draft.ids.size, st = saveCond(), r = safetyTouched() ? saveSafety() : null;
      A.persist(); box.dataset.edit = ''; renderCard(); A.changed?.();
      if (saidNone && st === 'declared' && HI.detailsOn(A.S()).length) return A.toast(`"None" can't be saved while Food settings still has: ${HI.detailsOn(A.S()).join(', ')}. Remove it there first.`);
      return A.toast(r?.newHold ? 'Saved. Please see a doctor before training.' : 'Saved. Your plan works around this.');
    }
    if (e.target.closest('#hpClear')) {
      if (!confirm(XS.CLEAR_CONFIRM)) return;
      const wasHeld = XS.doctorHold(A.S());
      if (XS.recordClearance(A.S(), Date.now(), dayKey())) { A.persist(); renderCard(); A.changed?.(); A.toast(wasHeld ? 'Recorded. Training is back on.' : 'Recorded.'); }
      else A.toast('This hold comes from another screen. Open Longevity to see it.');
    }
    if (e.target.closest('#hpUnclear')) {
      XS.withdrawClearance(A.S(), Date.now()); A.persist(); renderCard(); A.changed?.(); A.toast('Removed. Your plan is careful again.');
    }
  };
}
/** Opens Me with the card in view (from Home's question, the plan line or Studio's safety button). */
export function openCard({ edit = false } = {}) {
  A?.goSettings?.();
  const card = $('hpCard'), box = $('hpBody'); if (!card) return;
  for (let d = card; d; d = d.parentElement?.closest('details')) d.open = true;
  if (edit && box) { loadDraft(); box.dataset.edit = '1'; }
  renderCard();
  setTimeout(() => card.scrollIntoView({ block: 'start', behavior: 'auto' }), 60);
}

/* ---------- height and weight in one step, the first time a calorie target needs them ---------- */
/** Shows only what is missing (weight, height, age), saves on one tap, then calls done(). Returns false when nothing is missing. */
export function openBodyAsk(done) {
  const S = A.S(), p = S.profile, need = [['weightKg', 'Weight (kg)', 30, 300, 'e.g. 75'], ['heightCm', 'Height (cm)', 120, 230, 'e.g. 175'], ['age', 'Age', 13, 99, 'e.g. 30']].filter(([k]) => !(+p[k] > 0));
  if (!need.length) return false;
  let dlg = $('bodyAsk'); if (!dlg) { dlg = document.createElement('dialog'); dlg.id = 'bodyAsk'; dlg.className = 'body-ask'; document.body.appendChild(dlg); }
  dlg.innerHTML = `<form method="dialog" class="stack" id="bodyAskForm"><b class="display h3">For your calories</b>
    ${need.map(([k, l, mn, mx, ph]) => `<label class="field">${l}<input id="ba_${k}" type="number" inputmode="decimal" min="${mn}" max="${mx}" placeholder="${ph}"></label>`).join('')}
    <p class="err small" id="bodyAskErr" role="alert" hidden></p>
    <button class="cta" type="submit" id="bodyAskSave">Save</button><button class="linkbtn" type="button" id="bodyAskLater">Not now</button>
    <p class="muted small" style="margin:0">Stays on this phone. Without them the app shows no calorie number.</p></form>`;
  const close = () => { try { dlg.close(); } catch { dlg.removeAttribute('open'); } };
  $('bodyAskLater').onclick = close;
  $('bodyAskForm').onsubmit = e => {
    e.preventDefault(); const vals = {};
    for (const [k, l, mn, mx] of need) { const v = +$('ba_' + k).value, part = k === 'age' && readAge($('ba_' + k).value).decimal; if (part || !(v >= mn && v <= mx)) { const er = $('bodyAskErr'); er.hidden = false; er.textContent = part ? WHOLE_AGE_TEXT : k === 'age' && v > 0 && v < 13 ? 'The app is for ages 13 and over.' : `${l.replace(/ \(.*/, '')}: a number from ${mn} to ${mx}.`; $('ba_' + k).focus(); return; } vals[k] = v; }
    for (const [k, v] of Object.entries(vals)) {
      if (k === 'weightKg') p.weightKg = v;
      else if (k === 'age') { p.age = v; p.ageSetAt = Date.now(); p.ageBand = v >= 18 ? '18+' : 'under18'; }
      else p[k] = v;
    }
    A.persist(); close(); A.toast('Saved. Your calories are ready.'); done?.();
  };
  try { dlg.showModal(); } catch { dlg.setAttribute('open', ''); }
  setTimeout(() => $('ba_' + need[0][0])?.focus(), 30);
  return true;
}
