// Coach dashboard page (coach.html): who's training, who isn't, what each client did, and one-tap messages.
// With no server configured (js/cloud-config.js) it shows sample clients so the coach can try it.
import { CLOUD, cloudOn } from './cloud-config.js';
import { dayLine, ADH_RULE } from './train-adherence.js'; // 23 Dec 2026 (build 2): full and short sessions apart
import { studioChoice, applyStudio } from './studio-shell.js';
// QK Studio look for the coach desk (20 Dec 2026): same gate as the app (?qkTheme=studio or the studioShell switch, off),
// styles only (css/studio-coach.css, desktop layout); every coach function is unchanged.
try { if (studioChoice(location.search) === 'studio') applyStudio(document); } catch {}
import { Cloud } from './sync.js';
import { clientCard, sortCards, overview, TEMPLATES, fill, demoData, localClient, LOCAL_ID, DEMO_INBOX, careChips, needsYou, openSupport, careWithAck, TONE, GROUP } from './dash.js';
import { LIB } from './library.js';
import { coachStatus } from './coachinbox.js'; // what the dashboard may say about a sent message (19 Dec 2026)
import { byId as programById } from './programs.js';
import { EXERCISES, allRules } from './exercises.js';
import { retotal, FOOD_CHOICES, FOODS } from './dietplan.js';
import { cleanProfile } from './clean.js';
import { initCoachExtra, loadBoard, loadAccuracy, dictateHTML } from './coach-extra.js';
import { initSquad, loadSquad } from './coach-squad.js';
import { initCoachPerfLab, loadPerfLab } from './coach-perflab.js';
import { scoreChips } from './scoreview.js';
import { initCoachChat, loadChats, chatHTML } from './coach-chat.js';
import { renderWeek, weekHTML, initReword } from './coach-summary.js';
import { foodHTML } from './coach-food.js';
import { initCoachHabits, loadHabits, habitsHTML, habitChip } from './coach-habits.js';
import { initCoachRehab, loadRehab, rehabHTML, reviewHTML, familyShareHTML } from './coach-rehab.js';
import { initCoachMenus, loadMenus } from './coach-menus.js';
import { initCoachCorrectives, loadCorrectives, correctivesHTML } from './coach-correctives.js';
import { initCoachBloodPlan, loadBloodPlan, bloodPlanHTML, cycleFlagHTML } from './coach-bloodplan.js';
import { initCoachBrain, loadBrain, brainHTML, renderTeam } from './coach-brain.js';
import { initCoachPerf, loadPrograms, renderAlerts, perfRowChips, perfHTML, assignHTML } from './coach-perf.js';
import { initCoachDesk, renderDesk, renderTriage, notesHTML, afterDetail, tagOk } from './coach-desk.js'; // the coach's own desk (five-star roadmap, 22 Dec 2026)

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let toastT; const toast = m => { const t = $('#toast'); t.textContent = m; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => (t.hidden = true), 2600); };
const D = 864e5, names = Object.fromEntries(Object.values(LIB).map(x => [x.id, x.name]));
// Fault id → what the client did wrong, in plain words ("Knees caving in").
const RULES_BY_ID = {}; for (const ex of Object.values(EXERCISES)) for (const r of allRules(ex)) RULES_BY_ID[r.id] ||= r.wrong || r.tag || r.id;
const ago = t => { if (t == null) return 'never'; const d = Math.floor((Date.now() - t) / D); return d <= 0 ? 'today' : d === 1 ? 'yesterday' : `${d} days ago`; };
const statusCls = s => TONE[s] || s.replace(' ', '-'); // 17 Dec 2026: seven statuses, four tones (js/dash.js)

const state = { demo: !cloudOn(), cards: [], raw: null, sel: null, filter: 'all', q: '', sent: {}, edit: {}, coachPlans: {} };
const store = { get: k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
const cloud = cloudOn() ? new Cloud({ url: CLOUD.url, anonKey: CLOUD.anonKey, session: store.get('qk_coach_session'), onSession: s => store.set('qk_coach_session', s) }) : null;

async function load() {
  const now = Date.now();
  if (state.demo) {
    state.raw = demoData(now);
    // Your own training on this device joins the sample clients, at the top.
    const me = localClient(store.get('shred_qk_v1'), now);
    if (me) { state.raw.profiles.unshift(cleanProfile(me.profile)); state.raw.sets.push(...me.sets); state.raw.opens.push(...me.opens); state.raw.checks.push(...me.checks); (state.raw.food ||= []).push(...me.food); }
  }
  else {
    const me = await cloud.me();
    if (me?.role !== 'coach') { showLogin('This account isn\'t set up as a coach yet. See supabase/README.md, step 4.'); return; }
    $('#cdMe').innerHTML = `${esc(me.name || '')}<br>Client invite code: <code>${esc(me.invite_code)}</code>`;
    const profiles = await cloud.clients(), ids = profiles.map(p => p.id), from = new Date(now - 70 * D).toISOString();
    const [sets, opens, checks, sent, food] = await Promise.all([cloud.since('sessions', ids, from), cloud.since('events', ids, from), cloud.since('checkins', ids, from), cloud.sent(new Date(now - 14 * D).toISOString()), cloud.since('food_days', ids, new Date(now - 14 * D).toISOString().slice(0, 10)).catch(() => [])]);
    // Deleted sets (tombstones, 20261219_session_sync.sql) never reach any coach view (19 Dec 2026, Phase 2).
    state.raw = { profiles: profiles.map(cleanProfile), sets: (sets || []).filter(r => !r.deleted_at), opens, checks, food };
    state.coachPlans = {}; for (const cp of await cloud.plans(ids).catch(() => [])) state.coachPlans[cp.client_id] = cp;
    state.sent = {}; for (const m of sent) (state.sent[m.client_id] ||= []).push(m);
    // "Received" marks on physio review requests (QK decision F, 20 Dec 2026). An older server has no table: none.
    state.reviewAcks = {}; for (const a of await cloud.reviewAcks(ids).catch(() => [])) state.reviewAcks[a.client_id] = a;
  }
  await loadHabits(state.raw.profiles.map(p => p.id));
  await loadRehab(state.raw.profiles.map(p => p.id)).catch(e => console.warn('rehab:', e.message));
  await loadCorrectives(state.raw.profiles.map(p => p.id)).catch(e => console.warn('correctives:', e.message));
  await loadBloodPlan(state.raw.profiles.map(p => p.id)).catch(e => console.warn('blood plan:', e.message));
  await loadBrain(state.raw.profiles.map(p => p.id)).catch(e => console.warn('day brain:', e.message));
  await loadPrograms(state.raw.profiles.map(p => p.id)).catch(e => console.warn('programmes:', e.message));
  const { profiles, sets, opens, checks, food = [] } = state.raw, by = (rows, id) => rows.filter(r => r.client_id === id);
  state.cards = sortCards(profiles.map(p => clientCard(p, by(sets, p.id), by(opens, p.id), by(checks, p.id), { now, names, food: by(food, p.id) })));
  // Demo: your own row first, so you can find yourself.
  const mine = state.cards.findIndex(c => c.id === LOCAL_ID); if (mine > 0) state.cards.unshift(...state.cards.splice(mine, 1));
  render();
  if (!state.extra) { initCoachExtra({ state, cloud, toast }); initSquad({ state, cloud, toast }); initCoachPerfLab({ state, cloud, toast }); initCoachChat({ state, cloud, toast, render, select: id => { state.sel = id; render(); } }); state.extra = true; }
  await loadChats().catch(e => console.warn('chats:', e.message));
  renderTriage(); // messages handed to the coach are known only now
  await loadBoard().catch(e => console.warn('board:', e.message));
  await loadAccuracy().catch(e => console.warn('accuracy:', e.message));
  await loadSquad().catch(e => console.warn('squad:', e.message));
  await loadPerfLab().catch(e => console.warn('perflab:', e.message));
  await loadMenus().catch(e => console.warn('menus:', e.message));
  $('#bcAud').dispatchEvent(new Event('change'));
}

function render() {
  const ov = overview(state.cards);
  // Needs you today: a short list, most urgent first; tap one to open that client.
  renderAlerts();
  // Every open support request is listed, first, however many there are; "Nobody needs you" only when there is
  // truly nothing, including no request (13 Dec 2026 review, coach.md C1).
  const ny = needsYou(state.cards), asks = ny.filter(x => x.support).length;
  $('#cdTodayCount').textContent = ny.length ? `${ny.length} to look at${asks ? ` · ${asks} asked for support` : ''}` : '';
  // A support row also carries "Mark as seen": the client's app then says "Your coach has seen it" (server ack only).
  $('#cdTodayList').innerHTML = ny.length ? ny.map(x => { const row = `<button type="button" class="cd-today${x.support ? ' ask' : ''}" data-today="${esc(x.id)}"><span><b>${esc(x.name)}</b><span class="why">${esc(x.why)}</span></span><span class="cd-act">${esc(x.action)} ›</span></button>`;
    return x.support ? `<div class="cd-today-ask" style="display:flex;gap:6px;align-items:stretch">${row}<button type="button" class="ghost" data-ackseen="${esc(x.id)}" style="flex:none" aria-label="Mark ${esc(x.name)}'s request as seen">Mark as seen</button></div>` : row; }).join('')
    : state.cards.some(c => openSupport(c.care)) ? '' : '<p class="empty">Nobody needs you right now. Everyone is on track.</p>';
  $('#cdStats').innerHTML = [
    ['', ov.total, 'clients'], ['good', ov.onTrack, 'on track'], ['bad', ov.needs, 'need you (asked, skipped or form)'], ['', ov.noData + ov.notStarted, 'no recent data or not started'],
    ['', ov.openedToday, 'opened the app today'], ['good', ov.prs, 'personal bests this week'],
  ].map(([c, n, l]) => `<div class="cd-stat ${c}"><b>${n}</b><span>${l}</span></div>`).join('');
  const q = state.q.toLowerCase();
  const list = state.cards.filter(c => (state.filter === 'all' || GROUP[c.status] === state.filter || c.status === state.filter) && tagOk(c.id) && (!q || c.name.toLowerCase().includes(q)));
  $('#cdList').innerHTML = list.map(c => `<button type="button" role="listitem" class="cd-row ${c.id === state.sel ? 'sel' : ''}" data-client="${esc(c.id)}">
      <span class="cd-dot ${statusCls(c.status)}" aria-label="${c.status}"></span><b>${esc(c.name)}</b>
      <span class="nums"><strong title="Full sessions${c.adh?.short ? ' plus short ones' : ''} out of the weekly goal">${c.adh ? c.adh.chip : `${c.daysTrained}/${c.weeklyGoal}`}</strong> ${c.adh ? 'full' : 'days'}<span>${c.form == null ? '–' : c.form + '%'} form</span></span>
      <span class="why">${esc(c.reason)} · last update ${ago(c.lastSeen)}${healthOf(c.id) != null ? ` · <span class="sc-chip ${healthOf(c.id) >= 75 ? 'good' : healthOf(c.id) >= 50 ? 'mid' : 'low'}">Health ${healthOf(c.id)}</span>` : ''}${habitChip(c.id)}${perfRowChips(c.id)}</span>${careChips(c.care).length ? `<span class="cd-care">${careChips(c.care).map(x => `<i>${esc(x)}</i>`).join('')}</span>` : ''}</button>`).join('') || '<p class="empty">No clients match.</p>';
  renderWeek(state);
  renderDesk(); // who needs me today, tag filter, review marks, programmes to several clients (js/coach-desk.js)
  try { renderTeam(); } catch (e) { console.warn('team view', e); }
  renderDetail();
}

/* The client asked for support (13 Dec 2026 review, coach.md C1): when, and "Mark as seen" until you do. The client's
 * app shows "Your coach has seen it" only from the server's ack (ack_support() in supabase/schema.sql). */
function supportHTML(c) {
  const sp = c.care?.support; if (!sp) return '';
  const seen = sp.state === 'acknowledged';
  return `<div class="cd-food" id="cdSupport" data-support="${esc(sp.state)}"><span class="eyebrow">Asked for support${sp.at ? ` · ${ago(sp.at)}` : ''}</span>
    <p class="small" style="margin:0">${seen ? 'Marked as seen. Their app says your coach has seen it.' : 'Only that they asked: no notes, moods or check-in answers. Reply, then mark it as seen so they know a person saw it.'}</p>
    ${seen ? '' : `<div class="btn-row"><button type="button" class="cta" data-ackseen="${esc(c.id)}">Mark as seen</button></div>`}</div>`;
}
async function ackSupport(id) {
  const c = state.cards.find(x => x.id === id); if (!c?.care?.support || c.care.support.state === 'acknowledged') return;
  try {
    const at = state.demo ? new Date().toISOString() : await cloud.ackSupport(id);
    const p = state.raw?.profiles.find(x => x.id === id); if (p) p.support_ack_at = at;
    c.care = careWithAck(c.care, at);
    render();
    toast(state.demo ? `Sample mode: ${c.name.split(' ')[0]}'s app would say their coach has seen it.` : `Marked as seen. ${c.name.split(' ')[0]}'s app shows it next time it syncs.`);
  } catch (err) { toast(`Couldn't mark as seen: ${err.message}`); }
}
// Mark a physio review request as received (QK decision F, 20 Dec 2026). Received only: it is not a clinical review
// and not clearance, and the client's app says so. Only for the request id and revision the server holds.
async function ackReviewReq(id) {
  const p = state.raw?.profiles.find(x => x.id === id), r = p?.review_request; if (!r?.id) return;
  try {
    const at = state.demo ? new Date().toISOString() : await cloud.ackReview(id, r.id, r.rev || 1);
    (state.reviewAcks ||= {})[id] = { client_id: id, review_id: r.id, review_rev: r.rev || 1, acked_at: at };
    render(); toast(state.demo ? 'Sample mode: their app would say you received the request.' : 'Marked as received. Their app says it arrived; it does not say it was reviewed.');
  } catch (err) { toast(`Couldn't mark as received: ${err.message}`); }
}
document.addEventListener('click', e => { const b = e.target.closest?.('[data-ackreview]'); if (b) { e.stopPropagation(); ackReviewReq(b.dataset.ackreview); } }, true);
document.addEventListener('click', e => { const b = e.target.closest?.('[data-ackseen]'); if (b) { e.stopPropagation(); ackSupport(b.dataset.ackseen); } }, true);

const healthOf = id => { const v = state.raw?.profiles.find(p => p.id === id)?.scores?.health; return Number.isFinite(v) ? Math.round(v) : null; };
function renderDetail() {
  const c = state.cards.find(x => x.id === state.sel), box = $('#cdDetail');
  if (!c) { box.innerHTML = '<p class="empty">Pick a client to see their week, lifts and form, and to send a message.</p>'; return; }
  const prog = c.program?.id ? programById(c.program.id) : null;
  const kind = c.status === 'on track' || c.status === 'paused' ? 'cheer' : ['not started', 'no recent data'].includes(c.status) ? 'hello' : 'nudge', sent = state.sent[c.id] || [];
  const fault = c.topFault ? (RULES_BY_ID[c.topFault.id] || c.topFault.id) : null;
  box.innerHTML = `<div><span class="cd-badge ${statusCls(c.status)}">${c.status}</span><h2 class="display h2" style="margin-top:6px">${esc(c.name)}</h2><p class="muted small" style="margin:2px 0 0">${esc(c.reason)}${c.lifecycle ? ` · ${esc(c.lifecycle.label)}` : ''}</p></div>
    ${supportHTML(c)}
    ${notesHTML(c)}
    <div class="cd-scores">${scoreChips(state.raw?.profiles.find(p => p.id === c.id)?.scores)}</div>
    ${state.extra ? chatHTML(c) : ''}
    <div class="cd-kv">
      <span>Last opened the app</span><span>${c.lastOpened == null ? 'not in the last 10 weeks' : ago(c.lastOpened)}</span>
      <span>Last data received</span><span>${ago(c.lastSeen)}</span>
      <span>Sessions this week</span><span id="cdAdh">${c.adh ? esc(c.adh.line) : `${c.daysTrained} of ${c.weeklyGoal} days`}</span>
      ${c.adh?.days.length ? `<span>Each day</span><span id="cdAdhDays">${c.adh.days.map(d => esc(dayLine(d))).join(' · ')}</span>` : ''}
      ${c.adhWeeks?.some(w => w.full || w.short) ? `<span>Last 6 weeks (full + short)</span><span id="cdAdhWeeks">${c.adhWeeks.map(w => `${w.full}${w.short ? '+' + w.short : ''}`).join(' · ')}</span>` : ''}
      ${c.adh ? `<span></span><span><details class="small" id="cdAdhWhy"><summary>What counts as full?</summary>${esc(ADH_RULE)}</details></span>` : ''}
      <span>Sets this week</span><span>${c.sets}</span>
      <span>Volume this week</span><span>${c.volume.toLocaleString()} kg</span>
      <span>Form score this week (last week)</span><span>${c.form == null ? '–' : c.form + '%'}${c.formPrev == null ? '' : ` (${c.formPrev}%)`}</span>
      <span>Programme</span><span>${prog || c.program?.name ? `${esc(prog?.name || c.program.name)} · month ${Number.isFinite(c.program.block) ? c.program.block : 1}` : '–'}</span>
      <span>Last workout</span><span>${c.lastWorkout ? `${ago(c.lastWorkout.at)}: ${esc(c.lastWorkout.exercises.slice(0, 3).join(', '))}` : '–'}</span>
      <span>Personal bests this week</span><span>${c.prs.length ? esc(c.prs.map(p => p.name).join(', ')) : '–'}</span>
      <span>Most common fault (4 weeks)</span><span>${fault ? `${esc(fault)} ×${c.topFault.n}` : '–'}</span>
      <span>Clean reps, all time</span><span>${c.cleanReps}${c.medal ? ` · ${esc(c.medal.name)}` : ''}</span>
    </div>
    ${perfHTML(c)}
    ${assignHTML(c)}
    ${weekHTML(state, c.id)}
    ${foodHTML(c.food)}
    ${planHTML(c)}
    ${habitsHTML(c)}
    ${brainHTML(c)}
    ${correctivesHTML(c)}
    ${bloodPlanHTML(c)}
    ${cycleFlagHTML(c)}
    ${reviewHTML(c, state.raw?.profiles.find(p => p.id === c.id), state.reviewAcks?.[c.id])}
    ${familyShareHTML(state.raw?.profiles.find(p => p.id === c.id))}
    ${rehabHTML(c)}
    <div class="cd-msg">
      <span class="eyebrow">${kind === 'cheer' ? 'Send a cheer' : 'Send a message'} · it waits in their app until they read it</span>
      <div class="cd-tpl">${TEMPLATES[kind].map((t, i) => `<button type="button" data-tpl="${kind}:${i}">${esc(fill(t, c.name))}</button>`).join('')}</div>
      <textarea id="cdText" maxlength="500" placeholder="Or write your own…"></textarea>
      ${dictateHTML('#cdText')}
      <button class="cta" type="button" id="cdSendMsg" data-kind="${kind}">Send to ${esc(c.name.split(' ')[0])}</button>
      ${sent.length ? `<p class="cd-sent">Last sent ${ago(Date.parse(sent[0].created_at))}: “${esc(sent[0].body)}” · <span data-msgstate="${coachStatus(sent[0]).key}">${coachStatus(sent[0]).text}</span></p>` : ''}
    </div>`;
  afterDetail(); // the coach's own saved messages and "save as template" (js/coach-desk.js)
}

// The food block (Phase 5, 19 Dec 2026): js/coach-food.js, pure so it is unit tested (tests/fooddays.test.mjs).
/* ---- QK edits a client's diet plan ---- */
const r0 = v => Math.round(v);
// The plan QK is editing: an unsaved edit, else the one QK last saved, else the client's own.
const planFor = id => state.edit[id] || state.coachPlans[id]?.plan || state.raw?.profiles.find(p => p.id === id)?.diet_plan || null;
function planHTML(c) {
  const plan = planFor(c.id);
  if (!plan?.meals) return '<div class="cd-food"><span class="eyebrow">Diet plan</span><p class="muted small" style="margin:4px 0 0">No plan yet. When the client answers the food questions in the app, their plan appears here for you to edit.</p></div>';
  const t = plan.target || {}, d = plan.day, edited = !!state.edit[c.id];
  const gap = k => t[k] ? Math.round((d[k] - t[k]) / t[k] * 100) : 0;
  return `<div class="cd-food cd-plan"><span class="eyebrow">Diet plan · ${state.coachPlans[c.id] ? 'edited by you' : 'made in the app'}${edited ? ' · unsaved changes' : ''}</span>
    <p class="small" style="margin:4px 0 8px"><b>${r0(d.kcal).toLocaleString()} kcal</b> · P ${r0(d.protein)} · C ${r0(d.carbs)} · F ${r0(d.fat)} g
      <span class="muted">(target ${(t.kcal || 0).toLocaleString()} kcal${t.kcal ? `, ${gap('kcal') > 0 ? '+' : ''}${gap('kcal')}%` : ''}; protein ${t.protein || '–'} g)</span></p>
    ${plan.meals.map((m, mi) => `<div class="cdp-meal"><b>${esc(m.name)}</b> <span class="muted small">${r0(m.target?.kcal || 0)} kcal target</span>
      ${m.options.map((o, oi) => `<div class="cdp-opt"><div class="cdp-head"><span>${m.options.length > 1 ? 'ABC'[oi] + '. ' : ''}${esc(o.title)}</span><span class="muted small">${r0(o.total.kcal)} kcal · P ${r0(o.total.protein)}</span></div>
        ${o.items.map((it, ii) => `<div class="cdp-item"><span>${esc(it.name)}</span>
          <input type="number" min="0" step="${FOODS[it.id]?.step || 1}" value="${Number.isFinite(it.amount) ? it.amount : 0}" data-amt="${mi}|${oi}|${ii}" aria-label="Amount of ${esc(it.name)}">
          <span class="muted small">${esc(FOODS[it.id]?.unit === 'g' ? 'g' : FOODS[it.id]?.unit || '')}</span><span class="muted small cdp-k">${r0(it.kcal)}</span>
          <button type="button" class="cdp-x" data-del="${mi}|${oi}|${ii}" aria-label="Remove ${esc(it.name)}">✕</button></div>`).join('')}
        <div class="cdp-add"><select data-addsel="${mi}|${oi}" aria-label="Add a food"><option value="">+ Add a food…</option>${FOOD_CHOICES.map(f => `<option value="${f.id}">${esc(f.name)}</option>`).join('')}</select></div>
      </div>`).join('')}</div>`).join('')}
    <textarea id="cdPlanNote" maxlength="300" placeholder="A note for ${esc(c.name.split(' ')[0])} (optional): what you changed and why">${esc(state.edit[c.id]?.noteDraft || state.coachPlans[c.id]?.note || '')}</textarea>
    <div class="btn-row"><button class="cta" type="button" id="cdPlanSave" ${edited ? '' : 'disabled'}>Save and send to ${esc(c.name.split(' ')[0])}</button>${edited ? '<button class="ghost" type="button" id="cdPlanUndo">Discard changes</button>' : ''}</div></div>`;
}
function editPlan(id, fn) {
  const p = structuredClone(planFor(id)); fn(p);
  state.edit[id] = { ...retotal(p), noteDraft: $('#cdPlanNote')?.value || '' };
  renderDetail();
}
$('#cdDetail').addEventListener('change', e => {
  const id = state.sel, a = e.target.dataset;
  if (a.amt) { const [mi, oi, ii] = a.amt.split('|').map(Number); return editPlan(id, p => { p.meals[mi].options[oi].items[ii].amount = Math.max(0, +e.target.value || 0); }); }
  if (a.addsel && e.target.value) {
    const [mi, oi] = a.addsel.split('|').map(Number), f = FOODS[e.target.value];
    return editPlan(id, p => { p.meals[mi].options[oi].items.push({ id: f.id, amount: f.unit === 'g' || f.unit === 'ml' ? f.min : Math.max(f.min, f.step) }); });
  }
});
$('#cdDetail').addEventListener('click', async e => {
  const id = state.sel, del = e.target.closest('[data-del]');
  if (del) { const [mi, oi, ii] = del.dataset.del.split('|').map(Number); return editPlan(id, p => { p.meals[mi].options[oi].items.splice(ii, 1); }); }
  if (e.target.id === 'cdPlanUndo') { delete state.edit[id]; return renderDetail(); }
  if (e.target.id !== 'cdPlanSave') return;
  const c = state.cards.find(x => x.id === id), { noteDraft, ...plan } = state.edit[id], note = $('#cdPlanNote').value.trim(), at = new Date().toISOString();
  try {
    if (!state.demo) await cloud.setPlan(id, plan, note);
    else if (id === LOCAL_ID) store.set('qk_demo_plan', { plan, note, at });
    state.coachPlans[id] = { plan, note, updated_at: at }; delete state.edit[id]; renderDetail();
    toast(state.demo && id !== LOCAL_ID ? `Sample mode: this would go to ${c.name}.` : state.demo ? 'Saved. Open the app on this phone to see it.' : `Saved. ${c.name.split(' ')[0]} gets it next time the app syncs, with a notification.`);
  } catch (err) { toast(`Couldn't save: ${err.message}`); }
});

$('#cdWeekList').onclick = e => { const b = e.target.closest('[data-wsopen]'); if (!b) return; state.sel = b.dataset.wsopen; state.filter = 'all'; render(); $('#cdDetail').scrollIntoView({ behavior: 'smooth', block: 'start' }); };
$('#cdTodayList').onclick = e => { const b = e.target.closest('[data-today]'); if (!b) return; state.sel = b.dataset.today; state.filter = 'all'; render(); $('#cdDetail').scrollIntoView({ behavior: 'smooth', block: 'start' }); };
$('#cdList').onclick = e => { const b = e.target.closest('[data-client]'); if (!b) return; state.sel = b.dataset.client; render(); if (innerWidth < 820) $('#cdDetail').scrollIntoView({ behavior: 'smooth' }); };
$('#cdFilter').onclick = e => { const b = e.target.closest('[data-f]'); if (!b) return; state.filter = b.dataset.f; $('#cdFilter').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); render(); };
$('#cdSearch').oninput = e => { state.q = e.target.value; render(); };
$('#cdDetail').addEventListener('click', async e => {
  const t = e.target.closest('[data-tpl]');
  if (t) { $('#cdText').value = t.textContent; $('#cdText').focus(); return; }
  if (e.target.id !== 'cdSendMsg') return;
  const body = $('#cdText').value.trim(), c = state.cards.find(x => x.id === state.sel);
  if (!body || !c) return toast('Pick a message or write one first.');
  try {
    if (!state.demo) await cloud.send(c.id, e.target.dataset.kind, body);
    else if (c.id === LOCAL_ID) store.set(DEMO_INBOX, [...(store.get(DEMO_INBOX) || []), { id: Date.now(), kind: e.target.dataset.kind, body }]);
    (state.sent[c.id] ||= []).unshift({ body, created_at: new Date().toISOString() });
    renderDetail(); toast(state.demo && c.id !== LOCAL_ID ? `Sample mode: this would be sent to ${c.name}.` : state.demo ? 'Sent. Open the app on this phone to see it.' : `Sent. ${c.name.split(' ')[0]} sees it in the app at its next sync; "Read" shows here once they mark it read.`);
  } catch (err) { toast(`Couldn't send: ${err.message}`); }
});

/* ---- sign in (real server only) ---- */
function showLogin(msg) { $('#cdMain').hidden = true; $('#cdLogin').hidden = false; $('#cdErr').hidden = !msg; $('#cdErr').textContent = msg || ''; }
$('#cdSend').onclick = async () => {
  const email = $('#cdEmail').value.trim(); if (!email) return;
  try { await cloud.sendCode(email); $('#cdCodeWrap').hidden = false; $('#cdErr').hidden = true; toast('Code sent. Check your email.'); }
  catch (err) { showLogin(err.message); }
};
$('#cdVerify').onclick = async () => {
  try { await cloud.verify($('#cdEmail').value, $('#cdCode').value); $('#cdLogin').hidden = true; $('#cdMain').hidden = false; await load(); }
  catch (err) { showLogin(err.message); }
};

initCoachHabits({ state, cloud, toast, render: () => render(), renderDetail: () => renderDetail() });
initCoachRehab({ state, cloud, toast });
initCoachCorrectives({ state, cloud, toast, renderDetail: () => renderDetail() });
initCoachBloodPlan({ state, cloud, toast, renderDetail: () => renderDetail() });
initCoachBrain({ state, cloud, toast, renderDetail: () => renderDetail(), select: id => { state.sel = id; render(); } });
initCoachMenus({ state, cloud, toast });
initCoachDesk({ state, cloud, toast, render: () => render(), renderDetail: () => renderDetail(), select: id => { state.sel = id; state.filter = 'all'; render(); } });
initCoachPerf({ state, cloud, toast, render: () => render(), renderDetail: () => renderDetail(), select: id => { state.sel = id; state.filter = 'all'; render(); } });
initReword({ token: () => cloud?.session?.access_token || null, rerender: () => render() });
(async () => {
  if (state.demo) { $('#cdDemo').hidden = false; $('#cdMain').hidden = false; $('#cdMe').textContent = 'Sample mode'; return load(); }
  if (!cloud.signedIn) return showLogin();
  $('#cdMain').hidden = false;
  try { await load(); } catch (err) { showLogin(err.status === 401 ? 'Please sign in again.' : err.message); }
})();
window.__coach = state;
/* Community (Implementation Brief 03, 25 Dec 2026): one collapsed section, loaded only when a community switch is on
 * for this browser (js/community/flags.js; all ship off). With the switches off nothing is fetched or drawn. */
try { if (cloud && localStorage.getItem('shred_club_flags_v1')) import('./community/club-coach.js').then(m => m.initCoachClub({ cloud, toast })).catch(e => console.warn('community', e)); } catch { /* storage blocked */ }
// Reported photos and comments, for a moderator (1 Jan 2027): the same rule, and the file draws nothing unless friends is on.
try { if (cloud && localStorage.getItem('shred_club_flags_v1')) import('./community/friends-moderate.js').then(m => m.initFriendModerate({ cloud, toast })).catch(e => console.warn('reports', e)); } catch { /* storage blocked */ }
