// Coach dashboard: the page side of the coach's desk (five-star roadmap, Coaching, 22 Dec 2026).
//   • "Who needs me today"   – one ranked row per client with the rule behind it (js/coach-triage.js);
//   • private notes and tags – in the client's panel, never shown to the client (js/coach-notes.js);
//   • the weekly review round – marks on the "This week" card (js/coach-review.js);
//   • saved templates and one programme to several clients (js/coach-templates.js).
// The desk is kept in this browser only (localStorage DESK_KEY, one record per coach account) and never goes to the
// coach server; the page offers a backup file. Sending a programme uses the call that already exists for one client.
// Works the same with sample clients (demo) and with real ones; nothing here changes what a client's phone uploads.
import * as N from './coach-notes.js';
import * as T from './coach-templates.js';
import * as R from './coach-review.js';
import { triage, triageCount, doneMark, pruneDone, TRIAGE_RULES } from './coach-triage.js';
import * as P from './coachperf.js';
import { LOCAL_ID, fill } from './dash.js';
import { summaries } from './coach-summary.js';
import { waitingByClient } from './coach-chat.js';

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const DEMO_PROGRAMS = 'qk_coach_programs'; // the demo's assignment record, same key as js/coach-perf.js
const read = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
const first = c => (c?.name || 'them').split(' ')[0];
const when = iso => new Date(Date.parse(iso)).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
let X; // { state, cloud, toast, render, renderDetail, select }
const U = { tag: '', bulk: new Set(), editing: null, doneOpen: false };

const coachId = () => (X.state.demo ? null : X.cloud?.uid || null);
// One desk per coach account. It is read again whenever the signed-in coach changes, and a real dashboard with nobody
// signed in gets an empty desk that is never saved, so the demo record and a coach's own record can never mix.
const deskOwner = () => (X.state.demo ? 'demo' : coachId());
function desk() { const k = deskOwner(); if (X.state.deskFor !== k || !X.state.desk) { X.state.desk = k ? N.readDesk(read(N.DESK_KEY), X.state.demo ? null : k) : N.blankDesk(); X.state.deskFor = k; } return X.state.desk; }
// Read the stored record again before writing, so another tab's (or another coach's) notes are never overwritten.
function save() { if (!deskOwner()) return; if (!write(N.DESK_KEY, N.writeDesk(read(N.DESK_KEY), coachId(), desk()))) X.toast('Could not save on this browser: its storage is full or blocked.'); }

/* ------------------------------------------------ who needs me today ------------------------------------------------ */
function triageInput(now = Date.now()) {
  const st = X.state, profiles = st.raw?.profiles || [], alerts = {}, reviews = {}, recovery = {}, programs = {};
  for (const p of profiles) {
    alerts[p.id] = P.alertsFor(p.perf || null, { now });
    const r = p.review_request, ack = st.reviewAcks?.[p.id];
    if (r?.id && r.at && !(ack && ack.review_id === r.id && Number(ack.review_rev) >= (r.rev || 1))) reviews[p.id] = true;
    if (Number.isFinite(p.scores?.recovery)) recovery[p.id] = p.scores.recovery;
    const a = st.programs?.[p.id]; if (a) programs[p.id] = { ...a, label: P.programLabel(a.id) };
  }
  return { now, alerts, reviews, recovery, programs, waiting: waitingByClient(), done: desk().done };
}
export function currentTriage(now = Date.now()) { return triage(X?.state.cards || [], triageInput(now)); }

export function renderTriage() {
  const box = $('#cdTriageList'); if (!box || !X) return;
  desk().done = pruneDone(desk().done);
  const t = currentTriage();
  $('#cdTriageCount').textContent = triageCount(t);
  const rowHTML = (r, done) => `<div class="tr-row${r.top.rule === 'support' ? ' ask' : ''}${done ? ' done' : ''}" data-trrow="${esc(r.id)}" data-rule="${r.top.rule}">
      <button type="button" class="cd-today" data-triage="${esc(r.id)}"><span><b>${esc(r.name)} · ${esc(r.top.label)}</b><span class="why">${esc(r.top.why)}</span>${r.more.length ? `<span class="why tr-more">Also: ${r.more.map(m => esc(m.label.toLowerCase())).join(' · ')}</span>` : ''}</span><span class="cd-act">${esc(r.top.action)} ›</span></button>
      ${done ? `<button type="button" class="ghost" data-trundo="${esc(r.id)}" aria-label="Put ${esc(r.name)} back on today's list">Undo</button>` : r.top.rule === 'support' ? '' : `<button type="button" class="ghost" data-trdone="${esc(r.id)}" aria-label="Mark ${esc(r.name)} as done for today">Done for today</button>`}</div>`;
  box.innerHTML = (t.open.length ? t.open.map(r => rowHTML(r, false)).join('') : `<p class="empty">${t.counts.handled ? 'Everyone on today\'s list is done.' : 'Nobody needs you right now.'}</p>`)
    + (t.handled.length ? `<details class="tr-done"${U.doneOpen ? ' open' : ''}><summary>Done today (${t.handled.length})</summary><div class="stack" style="gap:6px;margin-top:6px">${t.handled.map(r => rowHTML(r, true)).join('')}</div></details>` : '');
  const rules = $('#cdTriageRules');
  if (rules && !rules.dataset.on) { rules.dataset.on = '1'; rules.innerHTML = `<ol class="tr-rules">${TRIAGE_RULES.map(r => `<li><b>${esc(r.label)}.</b> ${esc(r.rule)}</li>`).join('')}</ol><p class="muted small" style="margin:0">Most urgent first; one row per client, with their other reasons under it. [J] marks a threshold that is coaching judgement. A client on a pause they chose is only listed if they ask for you. "Done for today" brings the row back tomorrow, or sooner if something more urgent appears. These are prompts for a conversation, not a statement about anyone's health.</p>`; }
}
function onTriage(e) {
  const done = e.target.closest('[data-trdone]'), undo = e.target.closest('[data-trundo]'), open = e.target.closest('[data-triage]');
  if (done) { const row = currentTriage().open.find(r => r.id === done.dataset.trdone), m = doneMark(row); if (m) { desk().done[row.id] = m; save(); renderTriage(); } return; }
  if (undo) { delete desk().done[undo.dataset.trundo]; U.doneOpen = true; save(); renderTriage(); return; }
  if (open) { X.select(open.dataset.triage); $('#cdDetail').scrollIntoView({ behavior: 'smooth', block: 'start' }); }
}

/* ------------------------------------------------ private notes and tags ------------------------------------------------ */
/** The block in a client's panel. Notes are escaped text; nothing here is sent anywhere. */
export function notesHTML(c) {
  if (!X || !c) return '';
  const d = desk(), list = N.notesFor(d, c.id), tags = N.tagsFor(d, c.id), rv = R.reviewOf(d.reviews, c.id);
  return `<div class="cd-food cd-notes" id="cdNotes"><span class="eyebrow">Your private notes · ${list.length || 'none yet'}</span>
    <p class="muted small" style="margin:0">Only you see these. They stay in this browser and are never sent to ${esc(first(c))} or to the server, so keep a backup (Your desk, below).</p>
    <label class="field">Tags <span class="muted small">(comma between each: Online, Ramadan group)</span><input id="cnTags" maxlength="220" value="${esc(tags.join(', '))}" placeholder="Add a tag to filter the client list"></label>
    <textarea id="cnText" maxlength="${N.LIMITS.note}" rows="2" placeholder="What you want to remember about ${esc(first(c))}: preferences, life events, what you agreed"></textarea>
    <div class="btn-row"><button type="button" class="ghost" data-cnadd>Save note</button></div>
    ${rv?.note ? `<p class="small cn-rv" style="margin:0"><b>${esc(R.reviewedLabel(rv))}:</b> ${esc(rv.note)}</p>` : ''}
    <div class="stack cn-list" style="gap:6px">${list.map(n => U.editing === n.id
    ? `<div class="cn-note" data-note="${esc(n.id)}"><textarea id="cnEdit" maxlength="${N.LIMITS.note}" rows="3">${esc(n.text)}</textarea><div class="btn-row"><button type="button" class="ghost" data-cnsave="${esc(n.id)}">Save</button><button type="button" class="linkbtn" data-cncancel>Cancel</button></div></div>`
    : `<div class="cn-note${n.pin ? ' pin' : ''}" data-note="${esc(n.id)}"><p class="small" style="margin:0;white-space:pre-wrap">${esc(n.text)}</p>
        <span class="muted small">${n.pin ? 'Pinned · ' : ''}${esc(when(n.at))}${n.edited ? ` · edited ${esc(when(n.edited))}` : ''} · <button type="button" class="linkbtn" data-cnpin="${esc(n.id)}">${n.pin ? 'Unpin' : 'Pin'}</button> · <button type="button" class="linkbtn" data-cnedit="${esc(n.id)}">Edit</button> · <button type="button" class="linkbtn" data-cndel="${esc(n.id)}">Delete</button></span></div>`).join('')}</div></div>`;
}
function onDetail(e) {
  const id = X.state.sel, d = desk(), b = s => e.target.closest(s); if (!id) return;
  if (b('[data-cnadd]')) { const n = N.addNote(d, id, $('#cnText').value); if (!n) return X.toast($('#cnText').value.trim() ? `That is the most notes one client can hold (${N.LIMITS.perClient}). Delete an old one first.` : 'Write the note first.'); save(); X.renderDetail(); return X.toast('Note saved in this browser. Only you see it.'); }
  if (b('[data-cnpin]')) { N.togglePin(d, id, b('[data-cnpin]').dataset.cnpin); save(); return X.renderDetail(); }
  if (b('[data-cnedit]')) { U.editing = b('[data-cnedit]').dataset.cnedit; return X.renderDetail(); }
  if (b('[data-cncancel]')) { U.editing = null; return X.renderDetail(); }
  if (b('[data-cnsave]')) { if (!N.editNote(d, id, b('[data-cnsave]').dataset.cnsave, $('#cnEdit').value)) return X.toast('A note cannot be empty. Use Delete to remove it.'); U.editing = null; save(); return X.renderDetail(); }
  if (b('[data-cndel]')) { const nid = b('[data-cndel]').dataset.cndel, btn = b('[data-cndel]'); if (btn.dataset.sure !== '1') { btn.dataset.sure = '1'; btn.textContent = 'Delete for good?'; return; } N.deleteNote(d, id, nid); save(); return X.renderDetail(); }
  if (b('[data-mtsave]')) { const text = $('#cdText')?.value || '', c = X.state.cards.find(x => x.id === id); if (!text.trim()) return X.toast('Write the message first, then save it as a template.');
    // Their first name becomes {name}, so the template fits the next client too.
    const fn = first(c), generic = fn.length > 1 ? text.replace(new RegExp(`(?<![\\p{L}\\p{N}])${fn.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}])`, 'gu'), '{name}') : text; if (!T.addMessage(d.templates, $('#cdSendMsg')?.dataset.kind, generic)) return X.toast(`You already have ${T.TPL_LIMITS.each} saved messages. Remove one under Your desk first.`); save(); X.renderDetail(); renderDeskCard(); return X.toast('Saved as one of your templates.'); }
}
function onDetailChange(e) {
  if (e.target.id !== 'cnTags' || !X.state.sel) return;
  N.setTags(desk(), X.state.sel, e.target.value); save();
  if (U.tag && !N.allTags(desk(), X.state.cards.map(c => c.id)).some(t => t.tag.toLowerCase() === U.tag.toLowerCase())) U.tag = '';
  X.render();
}
/** After the client's panel is drawn: the coach's own saved messages join the ready-made ones, plus "save as template". */
export function afterDetail() {
  if (!X) return; const c = X.state.cards.find(x => x.id === X.state.sel), tpl = $('#cdDetail .cd-tpl'), send = $('#cdSendMsg'); if (!c || !tpl || !send) return;
  tpl.insertAdjacentHTML('beforeend', T.messagesFor(desk().templates, send.dataset.kind).map(m => `<button type="button" class="mine" data-tpl="mine:${esc(m.id)}">${esc(fill(m.text, c.name))}</button>`).join(''));
  send.insertAdjacentHTML('afterend', '<button type="button" class="linkbtn" data-mtsave>Save this message as a template</button>');
}

/* ---- tags filter above the client list ---- */
/** Does this client pass the tag picked above the list? (No tag picked: everyone does.) */
export const tagOk = id => !X || !U.tag || N.hasTag(desk(), id, U.tag);
export function renderTagFilter() {
  const box = $('#cdTagFilter'); if (!box || !X) return;
  const tags = N.allTags(desk(), X.state.cards.map(c => c.id));
  box.hidden = !tags.length;
  box.innerHTML = tags.length ? `<span class="muted small">Your tags:</span>${tags.map(t => `<button type="button" class="chip${U.tag.toLowerCase() === t.tag.toLowerCase() ? ' on' : ''}" data-tag="${esc(t.tag)}" aria-pressed="${U.tag.toLowerCase() === t.tag.toLowerCase()}">${esc(t.tag)} · ${t.n}</button>`).join('')}` : '';
}

/* ------------------------------------------------ the weekly review round ------------------------------------------------ */
/** Runs after the "This week" card is drawn: progress line, reviewed clients moved under the rest, a mark per client. */
export function decorateWeek() {
  const list = $('#cdWeekList'), line = $('#cdReviewLine'); if (!list || !X) return;
  const sums = summaries(X.state), d = desk(), round = R.reviewRound(sums, d.reviews);
  if (line) { const hist = R.roundHistory(d.reviews, sums.map(s => s.id)).slice(0, -1).filter(h => h.done); line.textContent = round.line ? `${round.line}${hist.length ? ` · earlier weeks: ${hist.map(h => `${h.done} (w/c ${h.week.slice(8)}/${h.week.slice(5, 7)})`).join(', ')}` : ''}. The round starts again each Monday.` : ''; line.dataset.left = String(round.left); }
  for (const s of round.done) { const el = list.querySelector(`[data-ws="${CSS.escape(s.id)}"]`); if (el) list.appendChild(el); } // reviewed go last
  for (const el of list.querySelectorAll('[data-ws]')) {
    const id = el.dataset.ws, rv = d.reviews[round.week]?.[id], name = sums.find(s => s.id === id)?.name || 'them';
    el.classList.toggle('reviewed', !!rv);
    el.querySelector('summary .ws-head')?.insertAdjacentHTML('beforeend', rv ? ` · <span class="sc-chip good" data-reviewed="${esc(id)}">${esc(R.reviewedLabel(rv))}</span>` : '');
    el.querySelector('[data-wsopen]')?.insertAdjacentHTML('beforebegin', `<div class="ws-review"><label class="field">Your line on this review <span class="muted small">(private)</span><input data-rvnote="${esc(id)}" maxlength="${R.REVIEW_NOTE_MAX}" value="${esc(rv?.note || '')}" placeholder="What you decided for ${esc(String(name).split(' ')[0])} this week"></label>
      <div class="btn-row"><button type="button" class="ghost" data-rvmark="${esc(id)}">${rv ? 'Update' : 'Mark reviewed'}</button>${rv ? `<button type="button" class="linkbtn" data-rvundo="${esc(id)}">Not reviewed after all</button>` : ''}</div></div>`);
  }
}
function onWeek(e) {
  const mark = e.target.closest('[data-rvmark]'), undo = e.target.closest('[data-rvundo]'); if (!mark && !undo) return;
  const id = (mark || undo).dataset.rvmark || undo.dataset.rvundo;
  if (mark) R.markReviewed(desk().reviews, id, { note: $(`#cdWeekList [data-rvnote="${CSS.escape(id)}"]`)?.value || '' }); else R.unmarkReviewed(desk().reviews, id);
  save(); X.render();
}

/* ------------------------------------------------ templates and several clients at once ------------------------------------------------ */
function progOptions() {
  const a = P.assignable(), groups = {}; for (const s of a.sport) (groups[s.group] ||= []).push(s);
  return `<option value="">Pick a programme…</option><optgroup label="Gym programmes">${a.gym.map(p => `<option value="${p.id}">${esc(p.name)} · ${esc(p.sub)}</option>`).join('')}</optgroup>` + Object.entries(groups).map(([g, rs]) => `<optgroup label="${esc(g)}">${rs.map(r => `<option value="${r.id}">${esc(g)}: ${esc(r.name)}</option>`).join('')}</optgroup>`).join('');
}
const pickedProgram = () => { let v = $('#bkProg')?.value || ''; if (v.startsWith('ath-')) v = `${v}-${$('#bkPhase').value}`; return P.validProgramId(v); };
function setPicked(pid) { // a saved template back into the two selects
  const a = P.assignable(), ph = pid.startsWith('ath-') ? a.phases.find(p => pid.endsWith(`-${p.id}`)) : null;
  $('#bkProg').value = ph ? pid.slice(0, -ph.id.length - 1) : pid; if (ph) $('#bkPhase').value = ph.id; $('#bkPhaseWrap').hidden = !ph;
}
function bulkPlanNow() { return T.bulkPlan(X.state.cards, [...U.bulk], pickedProgram(), { programs: X.state.programs || {} }); }
export function renderBulk() {
  const who = $('#bkWho'); if (!who || !X) return;
  const d = desk(), cards = X.state.cards, ids = new Set(cards.map(c => c.id)); for (const id of [...U.bulk]) if (!ids.has(id)) U.bulk.delete(id);
  if (!$('#bkProg').options.length) { $('#bkProg').innerHTML = progOptions(); $('#bkPhase').innerHTML = P.assignable().phases.map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join(''); }
  $('#bkTpls').innerHTML = d.templates.programmes.length ? d.templates.programmes.map(t => `<span class="bk-tpl"><button type="button" class="chip" data-bktpl="${esc(t.id)}">${esc(t.name)} <span class="muted">· ${esc(P.programLabel(t.programId))}</span></button><button type="button" class="linkbtn" data-tplrm="${esc(t.id)}" aria-label="Remove the template ${esc(t.name)}">✕</button></span>`).join('') : '<span class="muted small">No saved templates yet. Pick a programme, write the note, name it and save.</span>';
  const tags = N.allTags(d, [...ids]);
  $('#bkQuick').innerHTML = `<button type="button" class="chip" data-bkall="1">Everyone</button><button type="button" class="chip" data-bkall="0">Nobody</button>${tags.map(t => `<button type="button" class="chip" data-bktag="${esc(t.tag)}">Tag: ${esc(t.tag)}</button>`).join('')}`;
  const plan = bulkPlanNow(), row = id => plan.rows.find(r => r.id === id);
  who.innerHTML = cards.map(c => { const r = U.bulk.has(c.id) ? row(c.id) : null; return `<label class="bk-row${r && !r.send ? ' out' : ''}"><input type="checkbox" data-bkc="${esc(c.id)}"${U.bulk.has(c.id) ? ' checked' : ''}> <span><b>${esc(c.name)}</b>${N.tagsFor(d, c.id).map(t => ` <span class="sc-chip">${esc(t)}</span>`).join('')}${r?.why ? `<span class="why">${r.send ? 'Will get it; ' : 'Left out: '}${esc(r.why)}</span>` : ''}</span></label>`; }).join('') || '<p class="empty">No clients yet.</p>';
  const n = plan.send.length, out = plan.rows.length - n;
  $('#bkCount').textContent = !U.bulk.size ? 'Tick the clients who should get it.' : !plan.programId ? `${U.bulk.size} ticked. Now pick the programme.` : `${plan.label} goes to ${n} client${n === 1 ? '' : 's'}${out ? ` · ${out} left out (reasons beside their names)` : ''}.`;
  $('#bkSend').disabled = !n; $('#bkSend').textContent = n ? `Send to ${n} client${n === 1 ? '' : 's'}` : 'Send';
}
async function sendBulk() {
  const st = X.state, plan = bulkPlanNow(), note = $('#bkNote').value.trim().slice(0, T.TPL_LIMITS.note); if (!plan.send.length) return;
  const btn = $('#bkSend'); btn.disabled = true; btn.textContent = 'Sending…';
  const results = [];
  for (const id of plan.send) { // one at a time, the same call as setting one client's programme; one failure never stops the rest
    const a = { id: plan.programId, note, at: new Date().toISOString(), acceptedAt: null };
    try {
      if (!st.demo) await X.cloud.setProgram(id, plan.programId, note);
      else { write(DEMO_PROGRAMS, { ...(read(DEMO_PROGRAMS) || {}), [id]: a }); if (id === LOCAL_ID) write(P.DEMO_PROGRAM, a); }
      (st.programs ||= {})[id] = a; results.push({ id, ok: true });
    } catch (err) { console.warn('bulk programme', id, err?.message); results.push({ id, ok: false }); }
  }
  for (const r of results) if (r.ok) U.bulk.delete(r.id);
  $('#bkResult').textContent = `${T.bulkSummary(plan, results)}${st.demo ? '. Sample mode: only "this phone" really receives it.' : '. Each sees "QK set your programme" at their next sync.'}`;
  X.render();
}
function onBulk(e) {
  const b = s => e.target.closest(s), d = desk();
  if (b('[data-bktpl]')) { const t = d.templates.programmes.find(x => x.id === b('[data-bktpl]').dataset.bktpl); if (t) { setPicked(t.programId); $('#bkNote').value = t.note; $('#bkName').value = t.name; } return renderBulk(); }
  if (b('[data-tplrm]')) { T.removeTemplate(d.templates, b('[data-tplrm]').dataset.tplrm); save(); renderBulk(); return renderDeskCard(); }
  if (b('[data-bkall]')) { U.bulk = new Set(b('[data-bkall]').dataset.bkall === '1' ? X.state.cards.map(c => c.id) : []); return renderBulk(); }
  if (b('[data-bktag]')) { for (const c of X.state.cards) if (N.hasTag(d, c.id, b('[data-bktag]').dataset.bktag)) U.bulk.add(c.id); return renderBulk(); }
  if (e.target.id === 'bkSave') { const pid = pickedProgram(); if (!pid) return X.toast('Pick a programme first.'); if (!$('#bkName').value.trim()) return X.toast('Give the template a name first.');
    if (!T.addProgramme(d.templates, $('#bkName').value, pid, $('#bkNote').value)) return X.toast(`You already have ${T.TPL_LIMITS.each} programme templates. Remove one first.`); save(); renderBulk(); return X.toast('Template saved in this browser.'); }
  if (e.target.id === 'bkSend') return sendBulk();
}

/* ------------------------------------------------ your desk: saved messages and the backup file ------------------------------------------------ */
export function renderDeskCard() {
  const box = $('#dkBody'); if (!box || !X) return;
  const d = desk(), notes = Object.values(d.notes).reduce((a, l) => a + l.length, 0), withNotes = Object.keys(d.notes).length;
  box.innerHTML = `<p class="small" style="margin:0" id="dkCounts">${notes} private note${notes === 1 ? '' : 's'} on ${withNotes} client${withNotes === 1 ? '' : 's'} · ${d.templates.messages.length} saved message${d.templates.messages.length === 1 ? '' : 's'} · ${d.templates.programmes.length} programme template${d.templates.programmes.length === 1 ? '' : 's'}</p>
    ${d.templates.messages.length ? `<div class="stack" style="gap:4px">${d.templates.messages.map(m => `<p class="small dk-msg" style="margin:0"><span class="sc-chip">${esc(m.kind)}</span> ${esc(m.text)} <button type="button" class="linkbtn" data-tplrm="${esc(m.id)}" aria-label="Remove this saved message">Remove</button></p>`).join('')}</div>` : ''}`;
}
function onDesk(e) {
  const d = desk();
  if (e.target.closest('[data-tplrm]')) { T.removeTemplate(d.templates, e.target.closest('[data-tplrm]').dataset.tplrm); save(); renderDeskCard(); renderBulk(); return X.renderDetail(); }
  if (e.target.id === 'dkExport') {
    const names = Object.fromEntries(X.state.cards.map(c => [c.id, c.name])), a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(N.backup(d, { names }), null, 1)], { type: 'application/json' })); a.download = N.backupName(); a.click();
    return X.toast('Backup saved to your downloads. It holds your private notes: keep it somewhere only you can open.');
  }
}
async function onRestore(e) {
  const f = e.target.files?.[0]; e.target.value = ''; if (!f) return;
  let file = null; try { file = JSON.parse(await f.text()); } catch {}
  const r = N.restore(desk(), file); if (!r.ok) return X.toast(r.error || 'That file could not be read.');
  save(); X.render(); X.toast(`Backup merged: ${r.added} added, ${r.updated} updated. Nothing already here was removed.`);
}

/* ------------------------------------------------ wiring ------------------------------------------------ */
export function initCoachDesk(x) {
  X = x;
  $('#cdTriageList')?.addEventListener('click', onTriage);
  $('#cdDetail')?.addEventListener('click', onDetail);
  $('#cdDetail')?.addEventListener('change', onDetailChange);
  $('#cdWeekList')?.addEventListener('click', onWeek);
  $('#cdTagFilter')?.addEventListener('click', e => { const b = e.target.closest('[data-tag]'); if (!b) return; U.tag = U.tag.toLowerCase() === b.dataset.tag.toLowerCase() ? '' : b.dataset.tag; X.render(); });
  $('#cdBulk')?.addEventListener('click', onBulk);
  $('#cdBulk')?.addEventListener('change', e => { const c = e.target.dataset?.bkc; if (c) { e.target.checked ? U.bulk.add(c) : U.bulk.delete(c); } if (e.target.id === 'bkProg') $('#bkPhaseWrap').hidden = !e.target.value.startsWith('ath-'); if (c || ['bkProg', 'bkPhase'].includes(e.target.id)) renderBulk(); });
  $('#cdDesk')?.addEventListener('click', onDesk);
  $('#dkRestore')?.addEventListener('change', onRestore);
}
/** Everything the desk draws outside the client's panel. Called from the page's render(). */
export function renderDesk() {
  if (!X) return;
  for (const f of [renderTriage, renderTagFilter, decorateWeek, renderBulk, renderDeskCard]) { try { f(); } catch (e) { console.warn('coach desk', e); } }
}
