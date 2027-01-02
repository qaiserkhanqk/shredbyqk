// Brain and mood check screen (Mind > Brain Optimisation > Brain and mood check). Logic: js/braincheck.js.
// Everything stays on this phone (S.brainCheck: { mood: [...], speed: [...] }); it is in the backup file and removed by
// "Delete all my data". A self-harm answer stops the questions and shows support first.
import * as B from './braincheck.js';
import { localDay } from './local-day.js';
import { memberView, agesHTML } from './brain-ages.js'; // OFF: draws nothing until QK has real people's results
import { planHTML, resultHTML, checkHTML } from './longevity-plan.js';
import { crisisLine } from './safety.js';
import { activityGate } from './activity-gate.js'; // the one activity decision (twin brief 10, 25 Dec 2026)

import { simple } from './steps.js'; // 1 Jan 2027: one question at a time

let X = null, asking = false, at = 0, form = 'phq4', ans = [], task = null, timer = null;
// 21 Dec 2026 (QK 4.7 brief, Batch 1 item 1): support is shown at answer time, not after saving, and stays shown for
// the rest of this visit (an edit back to 0 never withdraws help). formUid: the account the open answers belong to, so
// a different account signing in never sees them (same pattern as js/moodui.js noteFlagUid).
let supportOn = false, formUid = null;
const uidNow = () => X?.S?.ownerUid || 'local';
const $ = q => document.querySelector(q);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const st = () => { const b = (X.S.brainCheck ||= {}); b.mood ||= []; b.speed ||= []; return b; };
const day = t => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

export function initBrainCheck(x) { X = x; $('#braincheck').addEventListener('click', onClick); $('#braincheck').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'bcSpanIn') submitSpan(); }); }
export function leaveBrainCheck() { clearInterval(timer); clearTimeout(timer); timer = null; task = null; document.removeEventListener('visibilitychange', onHide); }
/** Leaving the app or locking the phone during a task ends it: the time could not be used, so nothing is saved. */
function onHide() { if (!document.hidden || !task) return; leaveBrainCheck(); X.toast('The task stopped because you left the app. Nothing was saved.'); renderTask(); }
/** Start a task for the account that is signed in now. */
function begin(t) { leaveBrainCheck(); task = { ...t, uid: uidNow() }; document.addEventListener('visibilitychange', onHide); }
/** Sign-out or a different account: drop the open answers and the support box (they belong to the last person). */
export function resetBrainCheckForAccount() { leaveBrainCheck(); renderTask(); form = 'phq4'; ans = []; asking = false; at = 0; supportOn = false; formUid = null; const sb = $('#bcSupport'); if (sb) { sb.hidden = true; sb.innerHTML = ''; } }
const lastOf = f => st().mood.filter(e => e.form === f).at(-1) || null;

export function renderBrainCheck() {
  if (formUid !== null && formUid !== uidNow()) { form = 'phq4'; ans = []; asking = false; at = 0; supportOn = false; const sb = $('#bcSupport'); if (sb) { sb.hidden = true; sb.innerHTML = ''; } }
  formUid = uidNow();
  const s = st();
  $('#bcCheck').innerHTML = checkHTML({ id: 'bc', eyebrow: 'Brain and mood check', title: 'How is your mind doing?', line: 'A 1-minute mood check and two short brain-speed tasks. Your results are compared only with your own earlier runs.', button: B.moodDue(s.mood) ? 'Start the weekly mood check' : 'Mood check again', attr: 'data-bcform="phq4"', last: s.mood.length ? `Last mood check ${day(s.mood.at(-1).at)}` : '' })
    .replace('</div>', '<div class="row" style="gap:8px;flex-wrap:wrap"><button type="button" class="ghost" data-bctask="span">Sequence memory · 2 min</button><button type="button" class="ghost" data-bctask="symbol">Symbol match · 1 min</button></div></div>');
  if (simple()) { const b = $('#bcCheckIn .cta'); if (b) b.textContent = B.moodDue(s.mood) ? 'Start' : 'Check again'; // the other two mood checks stay one tap further; the long line goes
    $('#bcCheckIn p')?.remove(); $('#bcCheckIn .eyebrow')?.remove();
    $('#bcCheck').insertAdjacentHTML('beforeend', `<details class="small" id="bcLonger"><summary class="linkbtn small">More</summary><div class="chips-wrap">${Object.entries(B.FORMS).filter(([k]) => k !== 'phq4').map(([k, v]) => `<button type="button" class="mchip" data-bcform="${k}">${esc(v.title)}</button>`).join('')}</div>${scanNote()}</details>`);
  }
  renderForm(); renderTask(); renderResultPlan();
  const lastHarm = s.mood.filter(e => e.form === 'phq9' && Date.now() - e.at <= 14 * 864e5).at(-1); // a saved answer keeps support on screen
  if (supportOn || B.entryNeedsSupport(lastHarm)) support(false);
}
function renderForm() {
  const el = $('#bcForm'), easy = simple(); $('#braincheck').toggleAttribute('data-asking', !!(easy && asking && form));
  if (!form || (easy && !asking)) { el.hidden = true; return; }
  const f = B.FORMS[form]; el.hidden = false;
  if (easy) { el.innerHTML = oneQuestion(f); return; }
  el.innerHTML = `<div class="card-head"><b>${esc(f.title)}</b><span class="muted small">${ans.filter(v => v != null).length} of ${f.items.length}</span></div>
    <div class="chips-wrap" role="group" aria-label="Which check">${Object.entries(B.FORMS).map(([k, v]) => `<button type="button" class="mchip${k === form ? ' on' : ''}" aria-pressed="${k === form}" data-bcform="${k}">${esc(v.title)}</button>`).join('')}</div>
    <p class="small" style="margin:0"><b>${esc(B.STEM)}</b></p>
    ${f.items.map((q, i) => `<div class="bc-q" data-bcq="${i}"><span class="small">${i + 1}. ${esc(q)}</span><div class="chips-wrap">${B.OPTIONS.map((o, v) => `<button type="button" class="mchip${ans[i] === v ? ' on' : ''}" aria-pressed="${ans[i] === v}" data-bcans="${i}" data-v="${v}">${esc(o)}</button>`).join('')}</div></div>`).join('')}
    <button type="button" class="cta" data-bcsave ${ans.filter(v => v != null).length === f.items.length ? '' : 'disabled'}>See my result</button>
    <p class="muted small" style="margin:0">Questions © Pfizer, free to use (PHQ and GAD-7 screeners). Not a medical opinion.</p>
    <p class="muted small" style="margin:0">Struggling right now? <button type="button" class="linkbtn support-top" data-go="help">Help now</button></p>`;
}
/** One question, four big answers; an answer brings the next. The words of the questions and answers never change. */
function oneQuestion(f) {
  const n = f.items.length, done = at >= n, help = `<p class="muted small" style="margin:0">Struggling right now? <button type="button" class="linkbtn support-top" data-go="help">Help now</button></p>`;
  return `<span class="step-bar" role="img" aria-label="${Math.min(at + 1, n)} of ${n}"><i style="width:${Math.round(Math.min(at, n) / n * 100)}%"></i></span>
    ${done ? `<b>${esc(f.title)}</b><button type="button" class="cta" data-bcsave ${ans.filter(v => v != null).length === n ? '' : 'disabled'}>See my result</button><p class="muted small" style="margin:0">Questions © Pfizer, free to use (PHQ and GAD-7 screeners). Not a medical opinion.</p>`
    : `<p class="small muted" style="margin:0">${esc(B.STEM)}</p><b class="bc-one" id="bcOne" tabindex="-1" data-bcq="${at}">${esc(f.items[at])}</b><div class="stack bc-opts" role="group" aria-labelledby="bcOne">${B.OPTIONS.map((o, v) => `<button type="button" class="ghost${ans[at] === v ? ' on' : ''}" aria-pressed="${ans[at] === v}" data-bcans="${at}" data-v="${v}">${esc(o)}</button>`).join('')}</div>`}
    <div class="row" style="justify-content:space-between"><button type="button" class="linkbtn" data-bcback>${at ? 'Back' : 'Stop'}</button></div>${help}`;
}
function support(scroll = true) {
  const box = $('#bcSupport'), fresh = box.hidden; box.hidden = false;
  $('#bcSupport').innerHTML = `<b>Thank you for telling us. You do not have to carry this alone.</b>
    <p class="small" style="margin:0">If you might act on these thoughts, call now: ${esc(crisisLine('en'))}.</p>
    <p class="small" style="margin:0">If you are safe right now, please talk to someone today: a person you trust, your doctor, or a counsellor.</p>
    <p class="small" style="margin:0">These numbers are stored on this phone, so they show without internet.</p>
    <button type="button" class="cta" data-bcgo="help">Open Help now</button>`;
  if (scroll && fresh) box.scrollIntoView?.({ block: 'start' });
}
function save() {
  const f = B.FORMS[form]; if (ans.filter(v => v != null).length !== f.items.length) return;
  if (B.needsSupport(form, ans)) { supportOn = true; support(); } // before saving: a failed save never hides help
  const s = st(), r = B.score(form, ans); let kept = true;
  try { s.mood = B.addMood(s.mood, form, ans); kept = X.persist() !== false; } catch { kept = false; } // kept in memory either way; the next save may succeed
  if (!kept) { X.toast(supportOn ? 'Your answers could not be saved on this phone. Help now is still here for you.' : 'Your answers could not be saved on this phone. Please try again.'); form = null; ans = []; asking = false; at = 0; renderBrainCheck(); return; }
  X.toast(B.meaning(form, r, ans));
  if (form === 'phq4' && r.flag) { form = r.sub.mood >= 3 ? 'phq9' : 'gad7'; ans = []; at = 0; } else { form = null; ans = []; asking = false; at = 0; }
  renderBrainCheck();
}

/* ---------- Brain-speed tasks ---------- */
function renderTask() {
  const el = $('#bcTask'); if (!task) { el.hidden = true; el.innerHTML = ''; return; }
  el.hidden = false;
  if (task.kind === 'ready') { // 30 Dec 2026 (user test): the clock starts when the member says so, with the task in view
    const span = task.game === 'span';
    el.innerHTML = `<div class="card-head"><b>${span ? 'Sequence memory' : 'Symbol match'}</b><span class="muted small">${span ? '2 min' : '60 seconds'}</span></div><p class="small" style="margin:0">${span ? 'Watch the digits. Then type them in order.' : 'Tap the number that goes with the symbol. As many as you can in 60 seconds.'}</p><button type="button" class="cta" data-bcready>Start</button>`;
    el.scrollIntoView?.({ block: 'center' }); el.querySelector('[data-bcready]').focus({ preventScroll: true });
  } else if (task.kind === 'span') {
    el.innerHTML = task.phase === 'show' ? `<div class="card-head"><b>Sequence memory</b><span class="muted small">${task.st.len} digits</span></div><div class="bc-big" id="bcShow" aria-live="polite">${task.shown ?? ''}</div><p class="muted small" style="margin:0">Watch the digits. Then type them in order.</p>`
      : `<div class="card-head"><b>Sequence memory</b><span class="muted small">${task.st.len} digits</span></div><label class="field">Type the digits in order<input id="bcSpanIn" inputmode="numeric" autocomplete="off" maxlength="12"></label><button type="button" class="cta" data-bcspan>Check</button>`;
    if (task.phase === 'type') setTimeout(() => $('#bcSpanIn')?.focus(), 0);
  } else {
    el.innerHTML = `<div class="card-head"><b>Symbol match</b><span class="muted small" id="bcLeft">${B.symbolLeft(task.run, performance.now())}s</span></div>
      <div class="bc-key">${B.SYMBOLS.map((sy, i) => `<span><b>${sy}</b><small>${i + 1}</small></span>`).join('')}</div>
      <div class="bc-big" id="bcSym">${task.run.trial.symbol}</div>
      <div class="bc-pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(d => `<button type="button" class="ghost" data-bcsym="${d}">${d}</button>`).join('')}</div>
      <p class="muted small" style="margin:0">Tap the number that goes with the symbol. As many as you can in 60 seconds.</p>`;
  }
}
function startSpan() { begin({ kind: 'span', st: { len: 3, misses: 0, best: 0 } }); showSeq(); }
function showSeq() {
  task.seq = B.sequence(task.st.len); task.phase = 'show'; let i = 0; task.shown = ''; renderTask();
  clearInterval(timer); timer = setInterval(() => { if (!task) return clearInterval(timer); if (i < task.seq.length) { task.shown = task.seq[i++]; const e = $('#bcShow'); if (e) e.textContent = task.shown; } else { clearInterval(timer); task.phase = 'type'; renderTask(); } }, 900);
}
function submitSpan() {
  if (task?.kind !== 'span' || task.phase !== 'type') return;
  const ok = B.spanAnswer($('#bcSpanIn')?.value, task.seq); if (ok === null) return X.toast('Type the digits first.'); // an empty box is not a miss
  task.st = B.spanStep(task.st, ok);
  if (task.st.done) { finish({ span: task.st.best }); return; }
  X.toast(ok ? 'Right. One more digit.' : 'Not quite. Same length again.'); showSeq();
}
function startSymbol() {
  begin({ kind: 'symbol', run: B.symbolRun(performance.now()) }); renderTask();
  timer = setInterval(() => { if (!task) return clearInterval(timer); const left = B.symbolLeft(task.run, performance.now()), e = $('#bcLeft'); if (e) e.textContent = `${left}s`; if (left <= 0) endSymbol(); }, 250);
}
function answerSymbol(d) { if (!B.symbolTap(task.run, d, performance.now())) return endSymbol(); const e = $('#bcSym'); if (e) e.textContent = task.run.trial.symbol; } // the clock is read on every tap
function endSymbol() { if (task?.kind === 'symbol') finish(B.symbolResult(task.run)); }
/** res: the result, or null when nothing was answered (nothing is saved, and it is not a score of 0). */
function finish(res) {
  if (!task) return; // already finished: one run is saved once
  const mine = task.uid === uidNow(); leaveBrainCheck();
  if (!mine) return renderBrainCheck(); // another account is signed in now: this run is not theirs
  if (!res) { X.toast('No answers, so nothing was saved. Try again when you are ready.'); return renderBrainCheck(); }
  const s = st(), at = Date.now(); s.speed.push({ at, day: localDay(at), tzMin: -new Date(at).getTimezoneOffset(), ...res }); s.speed = s.speed.slice(-200);
  const kept = X.persist() !== false, said = res.span != null ? `Longest sequence: ${res.span} digits.` : `${res.symbol} matched in 60 seconds, ${res.wrong} wrong.`;
  X.toast(kept ? said : `${said} It could not be saved on this phone.`); renderBrainCheck();
}

/* ---------- Result and plan ---------- */
const scanNote = () => `<details class="card" id="bcNoScan"><summary><b>What about a brain scan?</b></summary><div class="stack" style="margin-top:10px"><p class="small" style="margin:0">${esc(B.NO_SCAN)}</p><span class="eyebrow">Ask your clinic for</span><ul class="sk-list">${B.ASK_CLINIC.map(a => `<li class="small">${esc(a)}</li>`).join('')}</ul></div></details>`;
function renderResultPlan() {
  const s = st(), last = { phq4: lastOf('phq4'), phq9: lastOf('phq9'), gad7: lastOf('gad7') };
  const spans = s.speed.filter(r => r.span != null), syms = s.speed.filter(r => r.symbol != null);
  const tSpan = B.speedTrend(spans, 'span'), tSym = B.speedTrend(syms, 'symbol');
  const tw = t => t.status === 'warmup' ? `Warming up: ${t.left} more run${t.left === 1 ? '' : 's'} before comparing` : t.status === 'building' ? 'One more day to compare' : t.status === 'same' ? 'About your own normal' : t.status === 'up' ? 'Better than your own normal' : 'Below your own normal';
  const when = (list, k, v) => day(list.findLast(r => r[k] === v).at); // each result keeps its own date
  const tiles = [
    ...['phq4', 'phq9', 'gad7'].filter(k => last[k]).map(k => ({ id: k, label: B.FORMS[k].title, value: last[k].score, unit: `of ${B.FORMS[k].max}`, state: B.tileState(last[k]), change: day(last[k].at) })),
    tSpan.last != null && { id: 'span', label: 'Sequence memory', value: tSpan.last, unit: 'digits', state: tw(tSpan), change: when(spans, 'span', tSpan.last) },
    tSym.last != null && { id: 'symbol', label: 'Symbol match', value: tSym.last, unit: `in 60 s, ${syms.findLast(r => r.symbol === tSym.last)?.wrong ?? 0} wrong`, state: tw(tSym), change: when(syms, 'symbol', tSym.last) },
  ].filter(Boolean);
  $('#bcResultPlan').innerHTML = resultHTML(tiles, { id: 'bc', title: 'Your latest results', note: simple() ? '' : 'Mood bands are the published ones for these questions. Brain speed is compared only with your own earlier runs.' })
    + agesHTML(memberView(X.S));
  $('#bcPlanBox').innerHTML = (simple() ? '' : scanNote())
    + planHTML(B.brainPlan(last, { span: tSpan.status, symbol: tSym.status }, { minor: X.S.profile?.ageBand === 'under18', age: +X.S.profile?.age || null, faith: false, gate: (() => { try { return activityGate(X.S, { now: Date.now() }); } catch { return { exercise: false, text: '' }; /* unknown is not permission: no exercise card */ } })() }), { id: 'bc', title: 'Your brain plan', fold: true });
}
function onClick(e) {
  const t = e.target;
  const f = t.closest('[data-bcform]'); if (f) { form = f.dataset.bcform; ans = []; asking = true; at = 0; leaveBrainCheck(); renderTask(); renderForm(); return $('#bcForm').scrollIntoView?.({ block: 'start' }); }
  const a = t.closest('[data-bcans]'); if (a) { ans[+a.dataset.bcans] = +a.dataset.v; if (B.needsSupport(form, ans)) { supportOn = true; support(); } if (simple()) { at = +a.dataset.bcans + 1; renderForm(); if (!supportOn) $('#bcForm [data-bcsave], #bcOne')?.focus({ preventScroll: true }); return; } return renderForm(); }
  if (t.closest('[data-bcback]')) { if (at) at--; else { asking = false; ans = []; } return renderForm(); }
  if (t.closest('[data-bcsave]')) return save();
  const k = t.closest('[data-bctask]'); if (k) { form = null; renderForm(); begin({ kind: 'ready', game: k.dataset.bctask }); return renderTask(); }
  if (t.closest('[data-bcready]') && task?.kind === 'ready') { task.game === 'span' ? startSpan() : startSymbol(); $('#bcTask').scrollIntoView?.({ block: 'center' }); return; }
  if (t.closest('[data-bcspan]')) return submitSpan();
  const sy = t.closest('[data-bcsym]'); if (sy && task?.kind === 'symbol') return answerSymbol(+sy.dataset.bcsym);
  const g = t.closest('[data-bcgo]'); if (g) return X.go?.(g.dataset.bcgo);
}
