// The race rehearsal's screen inside Running and gym (js/hybrid-ui.js draws it as the view 'rehearsal').
// Rules, times and saving: js/hybrid-rehearsal.js.
import * as R from './hybrid-rehearsal.js';
import { HYROX_DIVISIONS } from './running.js';
import { todayKey } from './opportunity.js';

let X = null; // { S(), guard(), persist, toast, say, draw, leave, changed }
let pick = null, open = null, editing = false, tick = null, wake = null;
export function initRehearsal(ctx) { X = ctx; }
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const el = id => document.getElementById(id);
const S = () => X.S();
export const isLive = () => !!(X && R.peek(S()).live);
const stopNow = () => R.stopFor(X.guard(), S(), todayKey());
const dateOf = at => new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const TAP = 'style="min-height:44px"';
const back = `<button type="button" class="linkbtn" data-hyreh="leave" ${TAP}>‹ My week</button>`;

/** The one row under the week, for a HYROX plan or anyone with a rehearsal saved. */
export function rowHtml() {
  if (!X) return ''; const { live, list } = R.peek(S());
  if (!live && !list.length && S().hybrid?.run?.goal !== 'hyrox') return '';
  return `<button type="button" class="prog-line" data-hyview="rehearsal"><span><b>Race rehearsal</b><span class="muted small">${live ? 'Running now' : 'A time for every station'}</span></span><span class="chev" aria-hidden="true">›</span></button>`;
}
/** On Training while one is under way, so it is easy to find again after the app was closed. */
export const liveLine = () => (isLive() ? `<button type="button" class="cta" data-hyreh="open">Back to my rehearsal</button>` : '');

const weightsField = (id, cur, note) => `<label class="field">Weights<select id="${id}"><option value="">Not sure</option>${Object.entries(HYROX_DIVISIONS).map(([k, d]) => `<option value="${k}" ${k === cur ? 'selected' : ''}>${esc(d.name)}</option>`).join('')}<option value="other" ${cur === 'other' ? 'selected' : ''}>Other weights</option></select></label>
  <label class="field" id="${id}NoteWrap" ${cur === 'other' ? '' : 'hidden'}>Which weights?<input id="${id}Note" type="text" maxlength="80" value="${esc(note || '')}"></label>`;
const rpeField = (id, cur) => `<label class="field">How hard was it? (1 easy – 10 all-out)<select id="${id}">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => `<option ${n === cur ? 'selected' : ''}>${n}</option>`).join('')}</select></label>`;

export function rehearsalHtml() {
  const { live, list } = R.peek(S());
  if (live) return R.isOver(live) ? overHtml(live) : liveHtml(live, list);
  const e = open && list.find(x => x.id === open); if (e) return editing ? editHtml(e) : resultHtml(e, list);
  return introHtml(list);
}
function introHtml(list) {
  const stop = stopNow(), last = [...list].sort((a, b) => b.at - a.at);
  pick ||= { format: 'full', weights: S().hybrid?.run?.division || S().run?.plan?.division || last[0]?.weights || '', note: last[0]?.weights === 'other' ? last[0].note : '' };
  const notes = stop ? [] : R.notesFor(X.guard()).slice(0, 2);
  const body = stop ? `<p class="small" id="hrStop" style="margin:0">${esc(stop)}</p>` : `<div class="btn-row" role="group" aria-label="Length">${Object.entries(R.FORMATS).map(([k, f]) => `<button type="button" class="mchip ${pick.format === k ? 'on' : ''}" data-hyreh="format:${k}" aria-pressed="${pick.format === k}" ${TAP}>${f.name}</button>`).join('')}</div>
    <span class="small muted">${esc(R.FORMATS[pick.format].about)}</span>${weightsField('hrWeights', pick.weights, pick.note)}
    ${notes.map(n => `<span class="small">${esc(n)}</span>`).join('')}<span class="small">Warm up first. Stop if something hurts.</span>
    <button type="button" class="cta" data-hyreh="start">Start</button>`;
  return `${back}<div class="card stack" id="hrIntro"><b>Race rehearsal</b>${body}</div>
    ${last.length ? `<div class="card stack" id="hrList"><b>Your rehearsals</b>${last.map(e => `<button type="button" class="hy-row linkbtn" data-hyreh="open:${esc(e.id)}" style="width:100%;text-align:left;min-height:44px"><span>${R.FORMATS[e.format]?.name || ''}${R.isWhole(e) ? '' : ', part done'}<br><span class="muted small">${dateOf(e.at)}</span></span><span>${R.fmt(R.totalOf(e))}</span></button>`).join('')}</div>` : ''}`;
}
function liveHtml(live, list) {
  const p = R.progress(live, Date.now()), prev = R.lastOf(list, live.format, live.at)?.segs.find(s => s.id === p.seg.id), kg = R.weightOf(live, p.seg.id), stop = stopNow();
  return `<div class="card stack" id="hrLive"><span class="eyebrow">${R.FORMATS[live.format].name} · ${p.i + 1} of ${p.of}</span><div class="hy-bar" role="img" aria-label="${p.i} of ${p.of} done"><i style="width:${Math.round(p.i / p.of * 100)}%"></i></div>
    ${stop ? `<p class="small" style="margin:0"><b>${esc(stop)}</b></p>` : ''}
    <b style="font-size:1.4rem">${esc(p.seg.name)}</b>${kg ? `<span class="small muted">${esc(kg)}</span>` : ''}
    <div class="hy-big" id="hrPart" role="timer" aria-live="off">${R.fmt(p.part)}</div><span class="small muted">${prev ? `Last time ${R.fmt(prev.secs)} · ` : ''}Total <span id="hrTotal">${R.fmt(p.total)}</span></span>
    <button type="button" class="cta" data-hyreh="tap" style="min-height:88px;font-size:1.15rem">${p.next ? `Done. Next: ${esc(p.next.name)}` : 'Done. Finish'}</button>
    <div class="btn-row">${p.i ? `<button type="button" class="ghost" data-hyreh="untap">Undo last tap</button>` : ''}<button type="button" class="ghost" data-hyreh="stop">Stop here</button></div></div>`;
}
function overHtml(live) {
  const p = R.progress(live, Date.now()), all = p.i >= p.of;
  return `<div class="card stack" id="hrOver"><b>${all ? 'Rehearsal finished' : 'Stopped'}</b><div class="hy-big">${R.fmt(p.total)}</div><span class="small muted">${p.i} of ${p.of} done</span>
    ${p.i ? `${rpeField('hrRpe', 8)}<button type="button" class="cta" data-hyreh="save">Save</button>` : ''}
    <button type="button" class="ghost" data-hyreh="${all ? 'untap' : 'resume'}">${all ? 'Undo last tap' : 'Carry on'}</button><button type="button" class="linkbtn" data-hyreh="drop" ${TAP}>Delete</button></div>`;
}
const WEIGHT_NOTE = { different: 'Your weights were different last time.', unknown: 'Your weights may have been different last time.' };
function resultHtml(e, list) {
  const c = R.compare(e, R.lastOf(list, e.format, e.at));
  const beside = (prev, diff, weight) => (prev == null ? '' : `<br><span class="muted small">Last time ${R.fmt(prev)} · ${R.diffText(diff)}${weight === 'different' ? ' · other weight' : ''}</span>`);
  return `<button type="button" class="linkbtn" data-hyreh="list" ${TAP}>‹ Rehearsals</button><div class="card stack" id="hrResult"><span class="eyebrow">${R.FORMATS[e.format]?.name || ''}${R.isWhole(e) ? '' : ', part done'} · ${dateOf(e.at)}</span>
    <div class="hy-big">${R.fmt(c.total)}</div>${c.totalDiff == null ? '' : `<span class="small">Last time ${R.fmt(c.prevTotal)} · ${R.diffText(c.totalDiff)}</span>`}
    ${WEIGHT_NOTE[c.weights] ? `<p class="small" id="hrWeightNote" style="margin:0">${WEIGHT_NOTE[c.weights]}</p>` : ''}
    <div>${c.rows.map(r => `<div class="hy-row"><span>${esc(r.name)}${beside(r.prev, r.diff, r.weight)}</span><b>${R.fmt(r.secs)}</b></div>`).join('')}</div>
    <div class="btn-row"><button type="button" class="ghost" data-hyreh="edit">Edit</button><button type="button" class="ghost" data-hyreh="delete">Delete</button></div></div>`;
}
function editHtml(e) {
  const names = new Map(R.segments(e.format).map(s => [s.id, s.name]));
  return `<div class="card stack" id="hrEdit"><b>Edit rehearsal</b>${e.segs.map(s => `<label class="field">${esc(names.get(s.id) || s.id)}<input data-hrseg="${esc(s.id)}" type="text" inputmode="text" value="${R.fmt(s.secs)}"></label>`).join('')}
    ${weightsField('hrEditWeights', e.weights, e.note)}${rpeField('hrEditRpe', e.rpe)}
    <button type="button" class="cta" data-hyreh="editSave">Save</button><button type="button" class="linkbtn" data-hyreh="editCancel" ${TAP}>Cancel</button></div>`;
}

/* ---------- The clock ---------- */
/** Redraws the two times each second while the live card is on screen; the times come from the saved taps. */
export function afterDraw() {
  clearInterval(tick); tick = null;
  const live = R.peek(S()).live; if (!live || R.isOver(live)) { try { wake?.release?.(); } catch { /* already off */ } wake = null; return; }
  keepOn();
  tick = setInterval(() => { const a = el('hrPart'), b = el('hrTotal'), l = R.peek(S()).live; if (!a || !b || !l) { clearInterval(tick); tick = null; return; } const p = R.progress(l, Date.now()); a.textContent = R.fmt(p.part); b.textContent = R.fmt(p.total); }, 1000);
}
async function keepOn() { if (wake && !wake.released) return; try { wake = await navigator.wakeLock?.request('screen'); } catch { wake = null; } } // not supported: the times are still right

/* ---------- Taps ---------- */
const saved = () => { X.persist(); X.draw(); };
const readPick = () => { if (el('hrWeights')) { pick.weights = el('hrWeights').value; pick.note = el('hrWeightsNote')?.value || ''; } };
export function onClick(t) {
  const b = t.closest?.('[data-hyreh]'); if (!b) return false;
  const [act, arg] = b.dataset.hyreh.split(':'), now = Date.now(); run(act, arg, now); return true;
}
function run(act, arg, now) {
  const s = S();
  if (act === 'leave') { open = null; editing = false; return X.leave(); }
  if (act === 'list') { open = null; editing = false; return X.draw(); }
  if (act === 'open') { open = arg || null; editing = false; return X.draw(); }
  if (act === 'format') { readPick(); pick.format = arg; return X.draw(); }
  if (act === 'start') { readPick(); const stop = stopNow(); if (stop) { X.toast(stop); return X.draw(); } // asked again at the tap
    R.start(s, { ...pick, now }); X.say('Go.'); return saved(); }
  if (act === 'tap') { if (!R.mark(s, now)) return; const l = R.peek(s).live; X.say(R.isOver(l) ? 'Finished.' : R.progress(l, now).seg.name); return saved(); }
  if (act === 'untap') { R.unmark(s); return saved(); }
  if (act === 'stop' || act === 'resume') { R.stopHere(s, act === 'stop'); return saved(); }
  if (act === 'drop') { if (!confirm('Delete this rehearsal? This cannot be undone.')) return; R.drop(s); return saved(); }
  if (act === 'save') { const e = R.save(s, { rpe: el('hrRpe')?.value }); if (!e) return; open = e.id; pick = null; saved(); return X.changed(); }
  if (act === 'edit') { editing = true; return X.draw(); }
  if (act === 'editCancel') { editing = false; return X.draw(); }
  if (act === 'editSave') {
    const times = Object.fromEntries([...document.querySelectorAll('[data-hrseg]')].map(i => [i.dataset.hrseg, i.value]));
    const r = R.edit(s, open, { times, weights: el('hrEditWeights').value, note: el('hrEditWeightsNote')?.value, rpe: el('hrEditRpe').value });
    if (!r.ok) { X.toast('Enter each time like 4:35.'); document.querySelector(`[data-hrseg="${r.bad}"]`)?.focus(); return; }
    editing = false; saved(); return X.changed();
  }
  if (act === 'delete') { if (!confirm('Delete this rehearsal? This cannot be undone.')) return; R.remove(s, open); open = null; saved(); return X.changed(); }
}
/** The "Which weights?" box shows only for "Other weights". */
export function onChange(t) {
  if (t.id !== 'hrWeights' && t.id !== 'hrEditWeights') return false;
  const w = el(`${t.id}NoteWrap`); if (w) w.hidden = t.value !== 'other'; if (t.id === 'hrWeights') readPick(); return true;
}
