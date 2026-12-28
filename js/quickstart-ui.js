// Quick start on screen (js/quickstart.js has the logic). The first screen asks "What would you like help with today?";
// the answer closes the welcome and Home shows one card that matches it. The card offers Change (5/10/20/30 minutes),
// Undo and "Set up my full plan". Today's time goes into S.timeCap, the same setting the Training tab's "Short on
// time?" buttons use, so Home, the workout list and the timer cannot disagree.
// Remember off (default): the choice lives in memory for this session only; reopening the app starts neutral.
// Remember on: the choice for today and one stated example (S.firstChoices) are saved on this phone.
import * as QS from './quickstart.js';
import { quickLine } from './homeview.js';
let ctx = null, live = null; // live: today's choice when it is not saved (remember off)
const $ = s => document.querySelector(s);
const today = () => new Date().toDateString();
const remember = () => ctx.S().prefs?.remember === true;
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let pending = { intent: null, mins: null, scope: null, beforeWork: false };
let moving = null; // the easy-movement timer on Home: { session, startedAt, timer }
let changing = false; // 19 Dec 2026 (journey brief F1): the minute chips wait behind Change; no second duration prompt

export function current() {
  if (!ctx) return null; // Home can be drawn before this part is set up
  const S = ctx.S(), saved = S.qkToday?.day === today() ? S.qkToday : null;
  return live?.day === today() ? live : saved;
}
function store(choice) {
  const S = ctx.S();
  if (remember()) { S.qkToday = choice; live = null; } else { live = choice; delete S.qkToday; }
  // Today's time is a plan setting for today only (expires at midnight), so the workout, list and timer follow it.
  if (choice?.intent === 'strength' && choice.mins) S.timeCap = { day: today(), mins: choice.mins };
  else if (S.timeCap?.day === today() && !S.timeCap.left) S.timeCap = null;
}

function drawStart() {
  const box = $('#qkStart'); if (!box) return;
  box.querySelectorAll('[data-qs-intent]').forEach(b => { const on = b.dataset.qsIntent === pending.intent; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  box.querySelectorAll('[data-qs-min]').forEach(b => { const on = +b.dataset.qsMin === pending.mins; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  const mb = $('#qkStartMins'); if (mb) mb.hidden = !(pending.intent === 'strength' || pending.mins);
  const hint = $('#qkStartHint');
  if (hint) hint.textContent = pending.intent === 'strength' && !pending.mins ? 'How long have you got?' : pending.mins && !pending.intent ? `${pending.mins} minutes. What would you like to do with them?` : '';
}

function commit(now = Date.now()) {
  const S = ctx.S(), choice = { day: today(), intent: pending.intent, mins: pending.mins, scope: pending.scope, beforeWork: pending.beforeWork, prev: null };
  if (choice.intent === 'strength') ctx.setupStrength(); // a no-equipment session today when there is no programme yet
  // One shared record for every quick start, programme or not (17 Dec 2026). Choosing is not a completed session.
  if (choice.intent) ctx.quickStarted?.(choice.intent);
  S.profile ||= {}; S.profile.signedUp = true; S.profile.quickStart ||= now; S.profile.startedAt ||= now;
  store(choice);
  const ob = QS.observation(choice, remember(), now);
  if (ob) (S.firstChoices ||= []).push(ob);
  ctx.persist(); ctx.closeWelcome(); render(); ctx.renderToday();
}

/** Called once at start-up. c = { S, persist, renderToday, closeWelcome, setupStrength, session, hold, startWorkout, startCalm(minutes), openSetup, tab, toast,
 *  quickStarted(kind), restrictions() → { hold, limitation, pain }, sensors: { available(), ask() }, recordMove(record) → saved } */
export function init(c) {
  ctx = c;
  const box = $('#qkStart'); if (!box) return;
  const rem = $('#qkRemember'); if (rem) { rem.checked = remember(); rem.onchange = () => { (ctx.S().prefs ||= {}).remember = rem.checked; ctx.persist(); }; }
  box.onclick = e => {
    const i = e.target.closest('[data-qs-intent]'), m = e.target.closest('[data-qs-min]');
    if (i) { pending.intent = i.dataset.qsIntent; if (pending.intent !== 'strength' || pending.mins) return commit(); drawStart(); return; }
    if (m) { pending.mins = +m.dataset.qsMin; pending.scope = 'today'; if (pending.intent) return commit(); drawStart(); }
  };
  const go = () => {
    const r = QS.parse($('#qkStartText')?.value || '');
    if (r.mins) { pending.mins = r.mins; pending.scope = r.scope; }
    pending.beforeWork = r.beforeWork;
    if (r.intent) pending.intent = r.intent;
    // Pain mentioned: nothing is started from the text. The person picks a gentle option themselves (master brief).
    if (r.pain) { pending.intent = null; drawStart(); $('#qkStartHint').textContent = 'You mentioned pain, so nothing starts automatically. If it is sharp, new or getting worse, check with a physio or doctor first. Otherwise pick an easy choice above.'; return; }
    if (pending.intent && (pending.intent !== 'strength' || pending.mins)) return commit();
    drawStart(); if (!r.mins && !r.intent) $('#qkStartHint').textContent = 'Tap one of the choices above, or Skip.';
  };
  $('#qkStartGo') && ($('#qkStartGo').onclick = go);
  $('#qkStartText') && ($('#qkStartText').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); go(); } });
  $('#qkStartSkip') && ($('#qkStartSkip').onclick = () => { pending = { intent: null, mins: null, scope: null, beforeWork: false }; const S = ctx.S(); S.profile ||= {}; S.profile.signedUp = true; S.profile.quickStart ||= Date.now(); S.profile.startedAt ||= Date.now(); ctx.persist(); ctx.closeWelcome(); render(); ctx.renderToday(); });
  const card = $('#qkToday');
  if (card) card.onclick = e => {
    const S = ctx.S(), cur = current();
    const mv = e.target.closest('[data-qk-move]');
    if (mv) { const k = mv.dataset.qkMove; return k === 'start' ? startTimer() : k === 'steps' ? askSteps() : stopMove(); }
    if (e.target.closest('[data-qk-change]')) { changing = !changing; render(); return card.querySelector(changing ? '[data-qk-min]' : '[data-qk-change]')?.focus({ preventScroll: true }); }
    const m = e.target.closest('[data-qk-min]'), u = e.target.closest('[data-qk-undo]'), a = e.target.closest('[data-qk-intent]'), act = e.target.closest('[data-qk-act]');
    if (a) { pending = { intent: a.dataset.qkIntent, mins: cur?.mins ?? pending.mins, scope: 'today', beforeWork: false }; if (pending.intent === 'strength' && !pending.mins) pending.mins = 20; return commit(); }
    if (m && cur) { changing = false; const next = { ...cur, mins: +m.dataset.qkMin, prev: { intent: cur.intent, mins: cur.mins } }; store(next); ctx.persist(); render(); ctx.renderToday(); return; }
    if (u && cur?.prev) {
      // Undo restores the earlier version only if it is still allowed now (a hold added since wins).
      if (ctx.hold()) { ctx.toast('Not now: a health hold is on today.'); return; }
      store({ ...cur, intent: cur.prev.intent, mins: cur.prev.mins, prev: null }); ctx.persist(); render(); ctx.renderToday(); return;
    }
    if (act) {
      const k = act.dataset.qkAct;
      if (k === 'workout') return ctx.startWorkout();
      if (k === 'calm') return ctx.startCalm(QS.card(cur, { hold: ctx.hold() }).minutes); // the chosen length, this time only
      if (k === 'walk') return startMove();
      if (k === 'setup') return ctx.openSetup();
      if (k === 'keep') return ctx.keepPlan?.();
    }
  };
  const ob2 = $('#ob2'), ttl = $('#obFocusTitle');
  if (ob2 && !box.hidden) { ob2.classList.add('qk-first'); if (ttl) ttl.textContent = 'Or set up your full plan'; }
  drawStart(); render();
}

/* ---------- Easy movement (17 Dec 2026): the chosen minutes and the person's restrictions go to the activity ---------- */
function startMove() {
  const r = ctx.restrictions?.() || {};
  const sensors = ctx.sensors?.available?.() ? 'ask' : 'none';
  moving = { session: QS.moveSession(current(), { ...r, sensors }), startedAt: null, timer: null };
  render();
}
async function askSteps() {
  if (!moving) return;
  let granted = false;
  try { const a = await ctx.sensors.ask(); granted = !!a?.ok && a.granted !== false; } catch { granted = false; }
  if (!moving) return;
  moving.session = QS.moveSession(current(), { ...(ctx.restrictions?.() || {}), sensors: granted ? 'granted' : 'declined' });
  render();
}
function startTimer() {
  if (!moving || moving.startedAt) return;
  moving.startedAt = Date.now();
  moving.timer = setInterval(tickMove, 1000);
  render();
}
function tickMove() {
  if (!moving?.startedAt) return;
  const left = moving.session.seconds - Math.floor((Date.now() - moving.startedAt) / 1000);
  if (left > 0) { const c = $('#qkMoveClock'); if (c) c.textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`; return; }
  const rec = QS.moveRecord(moving.session, { startedAt: moving.startedAt, endedAt: Date.now() });
  clearInterval(moving.timer); moving = null;
  const saved = rec ? ctx.recordMove?.(rec) : false;
  ctx.toast(rec ? (saved === false ? `${rec.minutes} minutes done, but it could not be saved on this phone.` : `Done: ${rec.minutes} minutes of easy movement.`) : 'Stopped.');
  render(); ctx.renderToday();
}
function stopMove() {
  if (!moving) return;
  const started = !!moving.startedAt; clearInterval(moving.timer); moving = null;
  ctx.toast(started ? 'Stopped before the end, so nothing was counted.' : 'Cancelled.');
  render();
}
function moveHtml() {
  const m = moving.session, run = !!moving.startedAt, left = run ? Math.max(0, m.seconds - Math.floor((Date.now() - moving.startedAt) / 1000)) : m.seconds;
  return `<span class="eyebrow">Easy movement</span><b>${esc(m.title)}</b>
    ${m.notes.map(n => `<p class="small" style="margin:0">${esc(n)}</p>`).join('')}
    <p class="small muted" style="margin:0" id="qkMoveSensors">${esc(m.sensorLine)}</p>
    <b class="num" id="qkMoveClock" role="timer" aria-live="off">${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}</b>
    <div class="row" style="gap:8px;flex-wrap:wrap">${run ? '<button type="button" class="ghost" data-qk-move="stop">Stop</button>'
      : `<button type="button" class="cta" data-qk-move="start">Start the timer</button>${m.sensors === 'ask' ? '<button type="button" class="chip" data-qk-move="steps">Count my steps</button>' : ''}<button type="button" class="linkbtn" data-qk-move="cancel">Cancel</button>`}</div>`;
}

/** Home's quick-start card. Shown to people who started with the quick start, until they set up a full plan. */
export function render() {
  const el = $('#qkToday'); if (!el || !ctx) return;
  if (moving) { el.hidden = false; el.innerHTML = moveHtml(); return; }
  const S = ctx.S(), show = !!S.profile?.quickStart && !S.profile?.fullSetup && (ctx.leadsHome ? ctx.leadsHome() : true);
  el.hidden = !show; if (!show) return;
  const cur = current(), c = QS.card(cur, { hold: ctx.hold(), session: cur?.intent === 'strength' ? ctx.session() : null });
  // 19 Dec 2026 (client-journey brief, Home fixtures F1 and F4): one short line ("10-minute strength session", "5 minutes
  // of calm"), Start, and Change in reach; the minutes appear only after Change. An honest "won't fit" line is kept.
  const minBtns = c.change && changing ? `<div class="chips-scroll" role="group" aria-label="Change today's time">${QS.MINUTES.map(m => `<button type="button" class="chip ${cur?.mins === m ? 'on' : ''}" data-qk-min="${m}" aria-pressed="${cur?.mins === m}">${m} min</button>`).join('')}</div>` : '';
  const ask = c.ask ? `<div class="chips-scroll" role="group" aria-label="What would you like help with today?">${Object.entries(QS.INTENTS).map(([k, v]) => `<button type="button" class="chip" data-qk-intent="${k}">${esc(v.label)}</button>`).join('')}</div>` : '';
  const what = { workout: 'Start the strength session', calm: 'Start the quiet break', walk: 'Start easy movement' }[c.start];
  const line = quickLine(c, cur);
  el.innerHTML = `<span class="eyebrow">${esc(c.eyebrow)}</span><b>${esc(line)}</b>
    ${c.why ? `<details class="fold"><summary>Why this?</summary><p class="small">${esc(c.why)}</p><p class="small muted">${remember() ? 'Saved on this phone. You can turn this off in the first-day card or Settings.' : 'This choice won\'t be remembered after you close the app. The minutes you picked are kept on this phone until midnight.'}</p></details>` : ''}
    ${ask}${minBtns}
    <div class="row qk-actions" style="gap:8px;flex-wrap:wrap">${what ? `<button type="button" class="cta" data-qk-act="${c.start}" aria-label="${esc(what)}">Start</button>` : ''}
    ${c.change ? `<button type="button" class="ghost" data-qk-change aria-expanded="${changing}">Change</button>` : ''}
    ${c.alt ? `<button type="button" class="chip" data-qk-intent="${c.alt}">${cur?.mins || 10}-minute walk or stretch</button>` : ''}
    ${c.undo ? '<button type="button" class="linkbtn" data-qk-undo>Undo</button>' : ''}
    ${ctx.tempPlan?.() ? '<button type="button" class="linkbtn" data-qk-act="keep">Keep this as my weekly plan</button>' : ''}
    <button type="button" class="linkbtn" data-qk-act="setup">Set up my full plan</button></div>`;
}
