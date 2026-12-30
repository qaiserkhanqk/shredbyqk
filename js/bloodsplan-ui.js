// Bloods plan on screen (js/bloodsplan.js), built like the weak links (js/weaklinks-ui.js):
//  #bpHome   on Home: the card for the latest upload (each change with its "Why" and Undo), or the weekly reminder
//            (no results yet, or a retest due) with Upload results / Remind me next month / Stop these reminders.
//  #flagBloodRemind in Settings: turns the reminders back on (or off).
//  #bpTrain  in the workout plan: a short line when today is lighter or a hold is on, plus the recovery targets.
//  #bpBloods on the Bloods page: "Your plan changes from bloods", every change with Undo.
// Also: the coach's edits (Supabase coach_bloodplan, or this device's demo dashboard), the training changes for today
// (forToday, called from js/app.js dayItems), the urgent-result hold (adjust) and the bloods reminder notification.
import { confirmNone } from './health-intake.js'; // one check before "no conditions, no medicines" is saved (audit J03)
import * as BP from './bloodsplan.js';
import { isOn } from './bloods-switch.js'; // the one on/off switch: wording only, js/bloodsplan.js decides
import * as OWN from './owner.js';
import * as SUPP from './supplements.js';
import { reportPlanHTML, onContextClick } from './bloods-report-plan-ui.js'; // "Your plan from this report" (23 Dec 2026)
import { bloodsMinor, MINOR_HOLD } from './bloods-age.js'; // under-18s: holds stay, adult plan ideas do not show or apply (25 Dec 2026)
import { openAssistant } from './chatui.js'; // one support entry: Talk to Muhammad (journey brief §2 step 10; #chatFab is retired, 20 Dec 2026)

const DEMO_KEY = 'qk_coach_bloodplan', LOCAL_ID = 'this-phone';
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let H = null; // { S(), LIB, persist(), cloud(), ctx(), onChange(), go(tab), toast(t) }
const minor = () => !!H && bloodsMinor(H.S().profile);

export function initBloodsPlan(host) {
  H = host;
  document.addEventListener('click', e => {
    if (H && onContextClick(e, { S: () => H.S(), after: t => { BP.update(H.S()); H.persist(); render(); H.onChange?.(); if (t) H.toast?.(t); } })) return; // the four sample questions (build 2)
    const sb = e.target.closest('[data-bpsupp]');
    // "I have no health conditions and take no regular medicines": the explicit answer a dose needs (13 Dec 2026 review).
    if (sb && H && sb.dataset.bpsupp === 'confirmnone') { if (!confirmNone(H.S(), Date.now())) H.toast?.('You told the app about a condition or a medicine, so this can\'t be saved.'); H.persist(); render(); return; }
    if (sb && H) { const w = H.S().bloodPlan || (H.S().bloodPlan = BP.blank()); w.suppHidden ||= {}; if (sb.dataset.bpsupp === 'hide') w.suppHidden[sb.dataset.id] = Date.now(); else delete w.suppHidden[sb.dataset.id]; H.persist(); render(); return; }
    const cb = e.target.closest('[data-bpcoach]'); if (cb) { messageCoach(cb.dataset.bpcoach); return; }
    // The plan preview (18 Dec 2026, L1): accept the ticked lines (with any "fewer a week" choice), or decline them all.
    const pv = e.target.closest('[data-bppreview]');
    if (pv && H) {
      const S = H.S(), box = pv.closest('.bp-preview'), how = pv.dataset.bppreview;
      if (how === 'later') { H.toast?.('Your plan stays as it is. The suggestions wait here.'); return; }
      if (how === 'decline') { const r = BP.decide(S, 'decline'); if (r.declined.length) H.toast?.('No changes made to your plan.'); }
      if (how === 'accept') {
        const ticked = [...(box?.querySelectorAll('input[data-bpitem]') || [])].filter(x => x.checked).flatMap(x => x.dataset.keys.split(' '));
        const perWeek = {}; for (const sel of box?.querySelectorAll('select[data-bppw]') || []) perWeek[sel.dataset.bppw] = +sel.value;
        if (!ticked.length) { H.toast?.('Tick at least one change, or choose "No thanks".'); return; }
        const r = BP.decide(S, 'accept', ticked, { perWeek });
        if (r.accepted.length) H.toast?.(BP.notesOnly(S.bloodPlan).length && !BP.applied(S.bloodPlan).filter(c => c.area !== 'nudge').length ? 'Kept as notes for your doctor. Your plan stays as it is.' : 'Added to your plan. You can undo any of them on the Bloods page.');
      }
      H.persist(); render(); H.onChange?.(); return;
    }
    const b = e.target.closest('[data-bp]'); if (!b || !H) return;
    const S = H.S(), how = b.dataset.bp;
    if (how === 'undo') { if (BP.undo(S, b.dataset.key)) H.toast?.('Taken out of your plan.'); }
    else if (how === 'ok') BP.closeCard(S, b.dataset.card);
    else if (how === 'upload') { H.go?.('bloods'); }
    else if (how === 'later') { BP.answerAsk(S, 'later'); H.toast?.('We\'ll remind you in 4 weeks.'); }
    else if (how === 'never') { BP.answerAsk(S, 'stop'); H.toast?.('Blood test reminders are off. Turn them back on in Settings.'); }
    else if (how === 'resume') { BP.answerAsk(S, 'resume'); H.toast?.('Blood test reminders are back on.'); }
    else if (how === 'resolve') { BP.resolveUrgent(S); H.toast?.('Noted. Your training can build again.'); }
    else return;
    H.persist(); render(); H.onChange?.(); syncReminder(); settingsSync();
  });
  // Settings: "Blood test reminders" (index.html #flagBloodRemind).
  document.addEventListener('change', e => {
    if (e.target.id !== 'flagBloodRemind' || !H) return;
    BP.answerAsk(H.S(), e.target.checked ? 'resume' : 'stop'); H.persist(); render(); syncReminder();
  });
}
function settingsSync() { const t = document.getElementById('flagBloodRemind'); if (t && H) t.checked = !H.S().bloodPlan?.ask?.stopped; }

/** Coach edits: from the server when signed in, else the demo dashboard on this device. */
async function coachRow() {
  try { const cl = H.cloud?.(); if (cl?.signedIn && cl.coachBloodPlan) return (await OWN.during(cl, c => c.coachBloodPlan())) ?? null; } catch { return null; } // after an account change: nothing (js/owner.js)
  try { return JSON.parse(localStorage.getItem(DEMO_KEY) || 'null')?.[LOCAL_ID] || null; } catch { return null; }
}

/** Bring the plan up to date with the saved results and the coach's edits. Safe to call often. */
export function update() {
  if (!H) return null;
  const S = H.S(); if(BP.retireLegacyFerritin(S.bloodPlan)) H.persist();
  const card = BP.update(S);
  if (card) { H.persist(); H.onChange?.(); }
  if (BP.startClock(S)) H.persist(); // older accounts: the weekly count starts now
  settingsSync();
  coachRow().then(row => { if (row && BP.applyCoachEdits(H.S(), row).length) { H.persist(); render(); H.onChange?.(); } }).catch(() => {});
  render(); syncReminder();
  return card;
}

/** Today's session with the bloods training changes in (dayItems in js/app.js). */
export function forToday(items) {
  if (!H || !items || !H.S().bloodPlan || minor()) return items; // under 18: no plan change from a blood result (the urgent hold below still applies)
  BP.holdNow(H.S());
  return BP.forSession(items, H.S().bloodPlan, H.LIB, H.ctx?.() || {}).items;
}
/** The day's adjustment with the urgent-result hold (no added sets that week). */
export const adjust = r => (H?.S().bloodPlan ? BP.adjust(r, H.S().bloodPlan) : r);
/** No weight increase this week (js/app.js rxFor passes it to the progression). */
export const holding = () => !!H && BP.holdActive(H.S().bloodPlan);

/* ---------- Cards ---------- */
const keyText = (w, k) => w.changes[k] ? BP.changeText(w.changes[k]) : null;
// A long list shows its first few changes; the rest open under "Show all" (clean pass, 2026-12-11).
const foldList = (items, show = 3) => items.length <= show ? `<ul class="bp-list">${items.join('')}</ul>`
  : `<ul class="bp-list">${items.slice(0, show).join('')}</ul><details class="more-list"><summary>Show all ${items.length}</summary><ul class="bp-list">${items.slice(show).join('')}</ul></details>`;
function changeLi(c, undo = true) {
  return `<li class="bp-change" data-bpkey="${esc(c.key)}"><span class="small"><b>${esc(BP.changeText(c))}</b></span>
    <span class="muted small bp-why">Why: ${esc(c.why)}</span>${isOn() && BP.waitText(c) ? ` <span class="small" data-bpwait>${esc(BP.waitText(c))}</span>` : ''}${undo ? ` <button type="button" class="linkbtn" style="margin-left:6px" data-bp="undo" data-key="${esc(c.key)}" aria-label="Undo: ${esc(c.text)}">Undo</button>` : ''}</li>`;
}
/**
 * The one plan preview (js/bloodsplan.js preview; 18 Dec 2026, department finding L1): every suggested change grouped by
 * calories, meals, activity, strength, stress and recovery, each listed once with the results behind it. Nothing applies
 * until the person accepts. She can untick a line or choose fewer sessions (change), accept, decline, or leave it.
 */
export function previewHTML(S) {
  const P = BP.preview(S); if (!P) return '';
  const item = i => `<li class="bp-pitem"><label class="row" style="gap:8px;align-items:flex-start"><input type="checkbox" checked data-bpitem="${esc(i.id)}" data-keys="${esc(i.keys.join(' '))}" aria-label="Add: ${esc(i.text)}">
      <span class="small"><b>${esc(i.text)}</b><span class="muted small bp-why"> Why: ${esc(i.reasons.join('; '))}.</span></span></label>
      ${i.perWeek > 1 ? `<label class="small">How many a week <select data-bppw="${esc(i.action)}" aria-label="How many a week: ${esc(i.text)}">${Array.from({ length: i.perWeek }, (_, k) => k + 1).reverse().map(n => `<option value="${n}">${n}</option>`).join('')}</select></label>` : ''}
      ${isOn() ? (i.waits.length ? `<span class="small" data-bpwait>${esc(i.waits.join(' '))}</span>` : '') : `<span class="muted small" data-bpreview>${i.infoOnly ? 'Not reviewed by a clinician: for information, changes nothing' : 'Reviewed'}</span>`}</li>`;
  const groups = P.groups.map(g => `<div class="bp-pgroup" data-domain="${g.id}"><span class="small"><b>${esc(g.label)}</b></span>
      ${g.items.length ? `<ul class="bp-list">${g.items.map(item).join('')}</ul>` : `<p class="muted small" style="margin:0">${esc(g.none)}</p>`}</div>`).join('');
  const src = P.sources.map(x => `<li class="small" data-bpsource="${esc(x.rule)}"><b>${esc(x.name)}</b> ${esc(x.value)} ${esc(x.unit)} · sample ${esc(x.date)} · ${esc(x.range)}.<br><span class="muted">${esc(x.extraction.text)}</span></li>`).join('');
  return `<div class="card stack bp-preview" id="bpPreview" data-bppreviewid="${esc(P.id)}" style="gap:8px"><span class="eyebrow">Suggested from your blood results</span>
    <b>${P.infoOnly ? `${P.count} idea${P.count === 1 ? '' : 's'} to discuss. Your plan stays as it is` : `A plan to review: ${P.count} change${P.count === 1 ? '' : 's'}`}</b>
    <p class="small" style="margin:0" data-bpgate>${P.infoOnly ? (isOn() ? 'These wait for now, so your plan stays as it is. Keep the ones you want as notes to take to your doctor or coach.' : 'These do not change your training, meals, calories or supplements. Keep the ones you want as notes to take to your doctor or coach.') : 'Nothing changes until you choose. Untick anything you don\'t want.'}</p>
    <p class="small" style="margin:0" data-bpreviewstatus><b>${esc(P.review.text)}</b></p>
    ${groups}
    ${P.doctor.length ? `<p class="small" style="margin:0">For your doctor: ${esc(P.doctor.join(' '))}</p>` : ''}
    <details class="more-list"><summary>The results behind this (${P.sources.length})</summary><ul class="bp-list">${src}</ul></details>
    <p class="muted small" style="margin:0">Patterns to plan around, not a diagnosis.</p>
    <div class="btn-row"><button type="button" class="ghost" data-bppreview="decline">No thanks</button><button type="button" class="ghost" data-bppreview="later">Decide later</button><button type="button" class="cta" data-bppreview="accept">${P.infoOnly ? 'Keep the ticked notes' : 'Add the ticked changes'}</button></div></div>`;
}
/** The card for one upload. Pure apart from the state it reads (tests use it through the DOM). */
export function cardHTML(w, card) {
  if (!card) return '';
  if (card.coach) {
    const xs = card.coach.map(k => keyText(w, k) && `<li class="small">${esc(keyText(w, k))}${w.changes[k].coachRemoved ? ' (taken out by your coach)' : ''}</li>`).filter(Boolean).join('');
    return `<div class="card stack bp-card" data-bpcard="${esc(card.id)}" style="gap:6px"><span class="eyebrow">Changed by your coach</span><ul class="bp-list">${xs || '<li class="small">Your coach changed your bloods plan.</li>'}</ul>
      <div class="btn-row">${H?.S().cloud?.coach ? '<button type="button" class="ghost" data-bpcoach="blood">Message your coach</button>' : ''}<button class="cta" type="button" data-bp="ok" data-card="${esc(card.id)}">OK</button></div></div>`;
  }
  // 18 Dec 2026 (L1): suggestions still waiting are shown in the plan preview, not as changes already made.
  const preview = H ? previewHTML(H.S()) : '';
  const added = (card.added || []).map(k => w.changes[k]).filter(c => c && !c.coachRemoved && !c.pending && !(preview && c.area === 'nudge'));
  const urgent = (card.urgent || []).map(u => `<li class="small bp-urgent"><b>Please see your doctor soon about this result.</b> <span class="muted">${esc(u.why)}</span></li>`).join('');
  const doctor = (card.doctor || []).map(u => `<li class="small"><b>Please see your doctor about this result.</b> No change to your plan. <span class="muted">${esc(u.why)}</span></li>`).join('');
  const removed = (card.removed || []).map(r => `<li class="small bp-back">${r.back ? '<b>Back in range.</b> ' : ''}Taken out of your plan: ${esc(r.texts.join('; '))}. <span class="muted">${esc(r.why)}</span></li>`).join('');
  const hold = (card.urgent || []).length ? '<p class="small" style="margin:0">No increase in your training this week.</p>' : '';
  const n = added.length;
  const noted = added.length > 0 && added.every(c => c.area === 'nudge' || !BP.applied(w).includes(c));
  const head = n ? (noted ? `${n} note${n === 1 ? '' : 's'} from your blood results (your plan has not changed)` : `${n} change${n === 1 ? '' : 's'} to your plan from your blood results`) : preview ? 'Your blood results: suggestions to review' : removed ? 'Your plan, after your new results' : 'About your blood results';
  return `<div class="card stack bp-card" data-bpcard="${esc(card.id)}" style="gap:6px"><span class="eyebrow">From your blood results</span>
    <b>${esc(head)}</b>${hold}
    ${urgent || doctor ? `<ul class="bp-list">${urgent}${doctor}</ul>` : ''}
    ${preview}
    ${n ? foldList(added.map(c => changeLi(c))) : ''}
    ${removed ? `<ul class="bp-list">${removed}</ul>` : ''}
    ${n ? '<p class="muted small" style="margin:0">Patterns to plan around, not a diagnosis.</p>' : ''}
    <div class="btn-row">${H?.S().cloud?.coach ? '<button type="button" class="ghost" data-bpcoach="blood">Message your coach</button>' : ''}<button class="cta" type="button" data-bp="ok" data-card="${esc(card.id)}">OK</button></div></div>`;
}
function nudgeHTML(n) {
  return `<div class="card stack bp-nudge" id="bpNudge" data-kind="${n.kind}" style="gap:6px"><span class="eyebrow">${n.kind === 'retest' ? 'Retest' : 'Blood tests'}</span><b>${esc(n.title)}</b>
    <p class="small" style="margin:0">${esc(n.text)}</p>
    <div class="btn-row"><button class="ghost" type="button" data-bp="never">Stop these reminders</button><button class="ghost" type="button" data-bp="later">Remind me next month</button><button class="cta" type="button" data-bp="upload">Upload results</button></div></div>`;
}
function homeHTML() {
  // Under 18: no plan card and no "upload results" reminder. What stays is the message an urgent result gives an adult
  // on Home: see your doctor, and no increase in training. The safety banner on Home is separate (js/bloodalerts-ui.js).
  if (minor()) return BP.holdActive(H.S().bloodPlan) ? `<div class="card stack" id="bpMinorHold" style="gap:6px"><span class="eyebrow">Blood results</span><b>Please see your doctor about your blood result</b>
    <p class="small" style="margin:0">${esc(MINOR_HOLD)}</p><div class="btn-row"><button class="ghost" type="button" data-bp="upload">Open blood results</button></div></div>` : '';
  const S = H.S(), w = S.bloodPlan, card = w && BP.openCard(w);
  if (card) return cardHTML(w, card);
  const n = BP.nudgeDue(S); if (!n) return '';
  BP.markAsked(S, n.kind) && H.persist(); // the Home card took its turn: one a week
  return nudgeHTML(n);
}
function trainHTML() {
  const S = H.S(), w = S.bloodPlan; if (!w) return '';
  const lines = [];
  if (BP.holdActive(w)) lines.push('No increase this week: please see your doctor about your blood result first.');
  if (minor()) return lines.length ? `<div class="bp-train stack" style="gap:2px">${lines.map(l => `<p class="muted small" style="margin:0">${esc(l)}</p>`).join('')}</div>` : ''; // under 18: the hold line only
  BP.holdNow(S);
  const ch = BP.applied(w).filter(c => c.area === 'training');
  if (ch.length) lines.push(`From your bloods plan: ${[...new Set(ch.map(c => c.text.toLowerCase()))].join('; ')}.`);
  lines.push(...BP.todayNotes(w));
  return lines.length ? `<div class="bp-train stack" style="gap:2px">${lines.map(l => `<p class="muted small" style="margin:0">${esc(l)}</p>`).join('')}</div>` : '';
}
/** "Your plan changes from bloods" on the Bloods page. */
export function bloodsHTML() {
  if (!H || minor()) return '';
  const S = H.S(), w = S.bloodPlan, ch = w ? BP.active(w) : [], card = w && BP.openCard(w);
  const tips = BP.foodBias(S).tips;
  const pv = card ? '' : previewHTML(S); // the open card already carries the preview
  const notes = w ? BP.notesOnly(w) : [], onlyNotes = notes.length > 0 && notes.length === ch.filter(c => c.area !== 'nudge').length;
  return `${reportPlanHTML(S)}<div class="card stack" id="bpPlan"><b>${onlyNotes ? 'Notes from your blood results' : 'Your plan changes from bloods'}</b>
    ${notes.length ? `<p class="small" style="margin:0" id="bpNotesOnly">${isOn() ? 'Some of these wait and do not change your plan yet.' : 'These are notes, not plan changes: they have not been reviewed by a clinician, so they do not change your training, meals, calories or supplements.'}</p>` : ''}
    ${card ? cardHTML(w, card) : pv}
    ${ch.length ? (card ? `<details class="more-list"><summary>All ${ch.length} changes</summary><ul class="bp-list">${ch.map(c => changeLi(c)).join('')}</ul></details>` : foldList(ch.map(c => changeLi(c)))) : '<p class="muted small" style="margin:0" id="bpNone">No changes from your bloods right now.</p>'}
    ${tips.length ? `<p class="muted small" style="margin:0">${esc(tips.join(' '))}</p>` : ''}
    ${BP.holdActive(w) ? `<p class="small" style="margin:0">No increase in your training until you've seen your doctor about your result.</p>${Object.keys(w.urgentOpen || {}).length ? '<div class="btn-row"><button type="button" class="ghost" data-bp="resolve">I\'ve seen a doctor about this result</button></div>' : ''}` : ''}</div>
    ${suppsHTML()}`;
}
/* ---------- Supplements from your results (js/supplements.js fromBloods): food first, a dose only as a second step ---------- */
let cycleStatus; // from getCycleSignals (encrypted store), loaded once, async; again when she changes what Cycle may share
globalThis.addEventListener?.('cycle:access', () => { cycleStatus = undefined; });
export function suppContext(S) {
  return SUPP.contextOf(S, { cycleStatus }); // every declared medicine and condition (sim100 B3)
}
export function suppCards(S) { return SUPP.fromBloods(BP.getBloodsSignals(S).filter(x=>x.id!=="ferritin"), suppContext(S)); }
const shortDate = t => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
function suppCardHTML(c, hidden, coached) {
  if (hidden) return `<li class="bp-supp hidden" data-suppcard="${esc(c.id)}"><span class="small muted">${esc(c.name)}: hidden.</span> <button type="button" class="linkbtn" data-bpsupp="undo" data-id="${esc(c.id)}">Undo</button></li>`;
  return `<li class="bp-supp" data-suppcard="${esc(c.id)}" data-kind="${c.kind}"><b class="small">${esc(c.name)}</b>
    ${c.food.length ? `<p class="small" style="margin:2px 0 0" data-supp-food>Food first: ${esc(c.food.join('; '))}.</p>` : ''}
    ${c.supplement ? `<p class="small" style="margin:2px 0 0" data-supp-dose>${esc(c.supplement.lead)} ${esc(c.supplement.name)}, ${esc(c.supplement.dose)} (upper limit: ${esc(c.supplement.ul)}).</p>` : ''}
    ${c.clash ? `<p class="small over" style="margin:2px 0 0" data-supp-clash>${esc(c.clash)}</p>` : ''}
    ${c.allergy ? `<p class="small" style="margin:2px 0 0" data-supp-allergy>${esc(c.allergy)}</p>` : ''}
    ${c.line ? `<p class="small" style="margin:2px 0 0" data-supp-line>${esc(c.line)}</p>` : ''}
    ${c.retestAt ? `<p class="muted small" style="margin:2px 0 0">Retest by ${shortDate(c.retestAt)}.</p>` : ''}
    <p class="muted small" style="margin:2px 0 0">Why: ${esc(c.why)}</p>
    ${c.needsConfirm ? `<div class="btn-row"><button type="button" class="ghost" data-bpsupp="confirmnone" data-id="${esc(c.id)}">I have no health conditions and take no regular medicines</button></div>`
      : c.action?.id === 'age' ? `<div class="btn-row"><button type="button" class="ghost" data-go="progress" data-scrollto="#meCard">${esc(c.action.label)}</button></div>` : ''}
    <div class="btn-row">${coached ? `<button type="button" class="ghost" data-bpcoach="${esc(c.name)}">Message your coach</button>` : ''}<button type="button" class="linkbtn" data-bpsupp="hide" data-id="${esc(c.id)}">Hide</button></div></li>`;
}
export function suppsHTML() {
  if (!H || minor()) return '';
  const S = H.S(), cards = suppCards(S); if (!cards.length) return '';
  if (cycleStatus === undefined) loadCycle();
  const hid = S.bloodPlan?.suppHidden || {}, coached = !!S.cloud?.coach;
  return `<div class="card stack" id="bpSupps"><b>Food and supplements from your results</b>
    <ul class="bp-list">${cards.map(c => suppCardHTML(c, !!hid[c.id], coached)).join('')}</ul>
    <p class="muted small" style="margin:0">Supplements support a good diet. They top up what food leaves short; they are not a medicine.${SUPP.supplementsCommercialLink ? '' : ''}</p></div>`;
}
function loadCycle() {
  cycleStatus = null;
  import('./hormones-ui.js').then(m => m.getCycleSignals?.()).then(sig => { if (sig?.status && sig.status !== 'natural') { cycleStatus = sig.status; render(); } }).catch(() => {});
}
/** "Message your coach": open the chat with a starter line about this card. */
function messageCoach(topic) {
  openAssistant();
  setTimeout(() => { const t = document.getElementById('chatText'); if (t && !t.value) { t.value = `About my ${topic} result: `; t.focus?.(); } }, 300);
}
/** Changes for one rule (the detail under a result on the Bloods page). */
export function ruleChangesHTML(ruleId) {
  if (!H) return '';
  const w = H.S().bloodPlan, ch = w ? BP.active(w).filter(c => c.rule === ruleId) : [];
  return ch.length ? `<ul class="bp-list">${ch.map(c => changeLi(c)).join('')}</ul>` : '';
}
export function render() {
  if (!H) return;
  for (const [sel, fn] of [['#bpHome', homeHTML], ['#bpTrain', trainHTML], ['#bpBloods', bloodsHTML]]) {
    const el = document.querySelector(sel); if (!el) continue;
    const html = fn(); el.innerHTML = html; el.hidden = !html;
  }
}

/* ---------- The reminder as a notification (js/localnotify.js, channel 'bloods') ---------- */
let LNX = null;
export async function syncReminder() {
  if (!H) return;
  try {
    LNX ||= await import('./localnotify.js');
    const S = H.S(), items = H.notifyOff?.() || minor() ? [] : BP.nudgePlan(S); // under 18: no blood-test reminder
    await LNX.syncChannel('bloods', items);
    const shown = S.remindShown?.bloods || [], next = await LNX.showDue('bloods', items, shown);
    if (next !== shown) { (S.remindShown ||= {}).bloods = next; H.persist(); }
  } catch { /* reminders are a nicety */ }
}

/** Read-only bloods summary for other modules (the "brain"): each marker's band, trend and date. See js/bloodsplan.js. */
export const getBloodsSignals = () => (H ? BP.getBloodsSignals(H.S()) : []);
