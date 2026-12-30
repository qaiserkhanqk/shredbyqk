// On screen: the OA class session card, the flare-day switch for the RA and axSpA programmes, the "talk to your
// doctor or physio before starting if…" card, and the brisk walking plan. Logic lives in js/rheum.js, js/rehab.js
// (classState) and js/walking.js. Loaded lazily by js/app.js (progMod) and drawn into placeholders it leaves:
// #progCards on the rehab programme screen and #walkStart on the rehab start list.
import { classState } from './rehab.js';
import { flareOn, todayKey, safetyCardText, CLASS_LEVEL_NAME, BEFORE_YOU_START } from './rheum.js';
import { startWalking, walkingWeeks, weekWords, timerWalk, dayBouts, daysFromSamples, dayKeyOf, BRISK_CADENCE } from './walking.js';
import { readStepSamples, canReadHealth, askHealth, addDays } from './health.js';

let ctx = { S: {}, persist() {}, toast() {}, rerender() {} };
export function initProgrammes(c) { ctx = { ...ctx, ...c }; }
const esc = s => String(s ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
const W = () => ctx.S.walking;

/* ---------- Rehab programme screen ---------- */
function safetyHtml(id) {
  return `<details class="card" id="progSafety"><summary>Talk to your doctor or physio before starting if…</summary>
    <ul class="small" style="margin:8px 0 0;padding-left:18px">${BEFORE_YOU_START[id].map(t => `<li>${esc(t)}</li>`).join('')}</ul>
    <p class="muted small" style="margin:8px 0 0">This programme supports exercise. It doesn't diagnose, and it doesn't replace your rheumatology or physio team.</p></details>`;
}
function classHtml(c, p) {
  const st = classState(c, p); if (!st) return '';
  const s = st.current;
  return `<div class="card stack" id="classCard"><span class="eyebrow">${st.finished ? `Class finished: all ${st.total} sessions done` : `Class session ${st.session} of ${st.total}`} · ${esc(CLASS_LEVEL_NAME[st.level])}</span>
    <b>Today's topic: ${esc(s.topic)}</b><span class="small">${esc(s.text)}</span>
    <span class="muted small">Then do the circuit below: each exercise for the time shown, one after another, then go round again. Two sessions a week, with a rest day between. After the session, check in: the circuit time goes up when the joint settled by the next morning, and down after a flare-up.</span></div>`;
}
function flareHtml(c, p) {
  if (!c.flareVersion) return '';
  const on = flareOn(ctx.S, p), fromDiary = on && p.flareDay !== todayKey();
  return `<div class="card stack" id="flareCard"><span class="eyebrow">${on ? 'Flare day' : 'Having a flare today?'}</span>
    <span class="small">${on ? 'Today\'s list is the gentle flare-day version: keep joints moving within comfort, rest hot or swollen joints. Go back to the usual programme when it settles. If a joint is hot, red and very swollen, or you feel unwell, see a doctor today.' : 'Switch to a short, gentle version of today\'s exercises.'}</span>
    ${fromDiary ? '<span class="muted small">From your flare diary.</span>' : `<button type="button" class="ghost" id="flareToggle">${on ? 'Not a flare day: back to the usual list' : 'Yes: use the flare-day version'}</button>`}</div>`;
}
/** HTML for the programme screen (the cards above the exercise list come from app.js). */
export function programmeCards(c, p) {
  const id = BEFORE_YOU_START[c.id] ? c.id : null;
  return [classHtml(c, p), flareHtml(c, p), c.walkingPlan ? '<div id="rehabWalkCard"></div>' : '', id ? safetyHtml(id) : ''].join('');
}
/** Draw into #progCards and wire the buttons. */
export function fillProgrammeCards(c, p) {
  const box = document.getElementById('progCards'); if (!box) return;
  box.innerHTML = programmeCards(c, p);
  const t = document.getElementById('flareToggle');
  if (t) t.onclick = () => { p.flareDay = flareOn(ctx.S, p) ? null : todayKey(); ctx.persist(); ctx.rerender(); };
  if (c.walkingPlan) fillWalking(document.getElementById('rehabWalkCard'));
}

/* ---------- Brisk walking plan ---------- */
let syncedAt = 0;
export function walkingHtml(now = Date.now()) {
  const w = W();
  if (!w?.on) return `<div class="card stack" id="walkPlan"><span class="eyebrow">Brisk walking plan</span>
    <span class="small">Counts brisk walking in 10-minute spells ("brisk 10s"). It starts at 5 a week and adds 2 a week when you manage the target, up to 3 a day.</span>
    <span class="muted small">${canReadHealth() ? `Uses your step data from Apple Health: minutes at about ${BRISK_CADENCE} steps a minute or faster. You can also use a timer.` : 'Use the timer: start it when you set off at a brisk pace (you can talk but not sing), stop it when you slow down.'}</span>
    <span class="muted small">${esc(safetyCardText('walking'))}</span>
    <button type="button" class="cta" id="walkStartBtn">Start the walking plan</button></div>`;
  const weeks = walkingWeeks(w, now), cur = weeks[weeks.length - 1], today = dayBouts(w.days?.[dayKeyOf(now)]);
  const h = w.days?.[dayKeyOf(now)]?.health;
  return `<div class="card stack" id="walkPlan"><span class="eyebrow">Brisk walking plan</span>
    <b id="walkWeek">${esc(weekWords(cur))}</b>
    ${cur?.why ? `<span class="muted small" id="walkWhy">${esc(cur.why)}</span>` : ''}
    <span class="small" id="walkToday">Today: ${today} brisk 10${today === 1 ? '' : 's'}${h ? ` (Apple Health: ${h.briskMin} brisk minutes in spells of 10 or more)` : ''}</span>
    ${w.timerStart ? `<span class="small" id="walkRunning">Timer running since ${new Date(w.timerStart).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>` : ''}
    <div class="btn-row"><button type="button" class="${w.timerStart ? 'cta' : 'ghost'}" id="walkTimer">${w.timerStart ? 'Stop the brisk walk' : 'Start a brisk walk timer'}</button>${canReadHealth() ? '<button type="button" class="ghost" id="walkSync">Update from Apple Health</button>' : ''}</div>
    <span class="muted small">About ${BRISK_CADENCE} steps a minute is an estimate of a brisk pace, not a measure of effort. Next week's target follows what you did this week. On a flare day, a shorter, easy walk is fine.</span>
    <button type="button" class="ghost" id="walkStop">Stop the walking plan</button></div>`;
}
/** Pull the last 7 days of step samples into S.walking.days (iPhone only). */
export async function syncWalking(now = Date.now()) {
  const w = W(); if (!w?.on || !canReadHealth()) return { status: 'web' };
  const to = dayKeyOf(now), from = addDays(to, -7);
  const r = await readStepSamples(from, to);
  if (r.status !== 'ok') return r;
  const days = daysFromSamples(r.samples);
  for (const [k, v] of Object.entries(days)) (w.days[k] ||= {}).health = v;
  syncedAt = now; ctx.persist();
  return { status: 'ok', days: Object.keys(days).length };
}
export function fillWalking(box) {
  if (!box) return;
  box.innerHTML = walkingHtml();
  const $ = id => box.querySelector('#' + id);
  const redraw = () => fillWalking(box);
  $('walkStartBtn') && ($('walkStartBtn').onclick = async () => {
    if (ctx.held?.()) return; // 25 Dec 2026 (Digital Twin brief, requirement 11): no walking plan starts under a rehab stop or an open urgent warning
    ctx.S.walking = startWalking(W()); ctx.persist();
    if (canReadHealth()) { await askHealth(['steps']); await syncWalking(); }
    redraw(); ctx.toast('Walking plan started: 5 brisk 10s this week.');
  });
  $('walkTimer') && ($('walkTimer').onclick = () => {
    const w = W(), now = Date.now();
    if (!w.timerStart) { if (ctx.held?.()) return; w.timerStart = now; ctx.persist(); return redraw(); } // ending and logging a walk already under way is never held
    const r = timerWalk(w.timerStart, now), key = dayKeyOf(w.timerStart);
    w.timerStart = null;
    if (r.minutes) ((w.days[key] ||= {}).timer ||= []).push({ start: now - r.minutes * 60e3, minutes: r.minutes, bouts: r.bouts });
    ctx.persist(); redraw();
    ctx.toast(r.bouts ? `${r.minutes} brisk minutes: ${r.bouts} brisk 10${r.bouts > 1 ? 's' : ''} counted.` : r.minutes ? `${r.minutes} minutes. A brisk 10 needs 10 minutes in a row.` : 'Timer stopped.');
  });
  $('walkSync') && ($('walkSync').onclick = async () => { const r = await syncWalking(); redraw(); ctx.toast(r.status === 'ok' ? 'Updated from Apple Health.' : 'Couldn\'t read Apple Health just now.'); });
  $('walkStop') && ($('walkStop').onclick = () => { if (!confirm('Stop the walking plan? What you logged is kept.')) return; W().on = false; W().timerStart = null; ctx.persist(); redraw(); });
  // Opening the card updates from Apple Health at most every 10 minutes.
  if (W()?.on && canReadHealth() && Date.now() - syncedAt > 10 * 60e3) syncWalking().then(r => { if (r.status === 'ok' && box.isConnected) fillWalking(box); });
}
