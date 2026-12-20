// Home: today's habits from QK as a small tick list, with an optional daily reminder at a time the client picks.
// Logic in js/habits.js. Habits arrive the same way QK's diet plan edits do: from the coach server when connected
// (coach_habits, supabase/schema.sql), or, with no server, from the dashboard demo on this same device
// (localStorage 'qk_demo_habits'). Ticks go back to QK with the normal sync (profiles.habits, js/sync.js).
import * as H from './habits.js';
import * as OWN from './owner.js';
import { lockText } from './localnotify.js';
import { optionalHeld } from './motivate.js';
import { canSyncSteps, storeName } from './activity.js';
import * as N from './nutrition.js';
import { habitCoverage } from './weekly-summary.js';

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const DEMO_HABITS = 'qk_demo_habits';
const REMIND_ID = 7150; // was 7101, which is also the breakfast reminder id (js/mealremind.js notifId): each replaced the other
let ctx; // { S, persist, toast, cloud: () => Cloud|null }

const steps = () => ctx.S.food?.steps || {};
// Protein from the food log, against the client's protein target (the app's targets). Missing → no auto tick.
const proteinTarget = () => { try { return N.targets(ctx.S.profile)?.protein || null; } catch { return null; } };
const auto = () => ({ steps: steps(), protein: H.proteinByDay(ctx.S.food?.log), proteinTarget: proteinTarget() });

export function initHabits(c) {
  ctx = c;
  const box = $('#habitsCard'); if (!box) return;
  box.addEventListener('click', e => {
    const b = e.target.closest('[data-habit]'); if (!b) return;
    const S = ctx.S, h = H.today(S.habits, auto()).find(x => x.id === b.dataset.habit);
    if (!h || h.auto) return; // steps or protein that reached the target stay ticked
    S.habits.log = H.toggle(S.habits.log, H.dayKey(Date.now()), h.id); ctx.persist(); renderHabits();
  });
  // A suggested next (or easier) step: changes the target only on "Try it" (14 Dec 2026 5/5 work (training)).
  box.addEventListener('click', e => {
    const b = e.target.closest('[data-hbstep]'); if (!b) return;
    const S = ctx.S, o = H.stepOffers(S.habits, { ...auto(), weightKg: +S.profile?.weightKg || null }).find(x => x.id === b.dataset.hbstep); if (!o) return;
    if (b.dataset.hbans === 'yes') { S.habits = H.acceptStep(S.habits, o); ctx.toast(`New target: ${o.label}. QK can change it.`); }
    else { S.habits = H.declineStep(S.habits, o.id); ctx.toast('Kept as it is. No suggestion for this habit for 2 weeks.'); }
    ctx.persist(); renderHabits();
  });
  box.addEventListener('click', e => {
    if (!e.target.closest('#hbPause')) return;
    const S = ctx.S, d = H.dayKey(Date.now()), on = H.paused(S.habits.pauses, d);
    S.habits = on ? H.resume(S.habits, d) : H.pause(S.habits, d); ctx.persist(); renderHabits();
    ctx.toast(on ? 'Habits back on from today' : 'Habits paused. Your earlier days are kept, the streak waits, and there are no reminders.');
  });
  box.addEventListener('change', e => {
    const S = ctx.S; if (!S.habits) return;
    const r = (S.habits.remind ||= { on: false, time: '20:00' });
    if (e.target.id === 'hbRemind') r.on = e.target.checked;
    if (e.target.id === 'hbTime' && H.reminderAt(e.target.value)) r.time = e.target.value;
    delete r.shown; ctx.persist(); scheduleReminder(); renderHabits();
    ctx.toast(r.on ? `Reminder set for ${r.time} every day` : 'Habit reminder off');
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
  document.addEventListener('click', e => { if (e.target.closest('.tabs [data-tab=today]')) renderHabits(); });
  renderHabits();
  setTimeout(refresh, 0); // the app's server connection is set up later in app.js
  // The reminder id moved from 7101 (shared with breakfast) to 7150 on 2026-12-06: schedule it again at start, quietly,
  // so existing reminders carry on.
  setTimeout(() => { if (ctx.S.habits?.remind?.on) scheduleReminder(true); }, 2500);
}

/** Pick up habits QK assigned (server, or the dashboard demo on this device), then draw. */
export async function refresh() {
  if (!ctx) return;
  let a = null, cloud;
  try { cloud = ctx.cloud?.(); } catch { setTimeout(refresh, 500); return; } // not ready yet
  try {
    if (cloud) { if (cloud.signedIn && ctx.S.cloud?.coach && cloud.coachHabits) a = await OWN.during(cloud, c => c.coachHabits()); else a = undefined; } // undefined after an account change: keep what's on the phone (js/owner.js)
    else a = JSON.parse(localStorage.getItem(DEMO_HABITS) || 'null');
  } catch { a = undefined; } // offline or server error: keep what's on the phone
  if (a) {
    const next = H.applyAssignment(ctx.S.habits, { habits: a.habits, note: a.note, at: a.at || a.updated_at });
    if (next) { ctx.S.habits = { ...next, ...(cloud ? { fromServer: true } : {}) }; ctx.persist(); ctx.toast(next.list.length ? 'QK set your habits' : 'QK cleared your habits'); scheduleReminder(); }
  } else if (cloud && a === null && ctx.S.habits?.fromServer && ctx.S.habits.list?.length) {
    // The server has no habits for me any more (I joined a new coach, which clears the old coach's): clear them here too.
    ctx.S.habits = { ...ctx.S.habits, list: [], note: '', at: null, fromServer: false }; ctx.persist(); scheduleReminder();
  }
  renderHabits();
}

export function renderHabits() {
  const box = $('#habitsCard'); if (!box || !ctx) return;
  const S = ctx.S;
  if (!S.habits?.list?.length) { box.hidden = true; box.innerHTML = ''; return; }
  const o = auto(), at = H.autoTick(S.habits, o);
  if (at.ticked.length || at.unticked.length) { S.habits = at.store; ctx.persist(); }
  const list = H.today(S.habits, o), done = list.filter(h => h.done).length;
  const st = H.habitStats(S.habits.list, S.habits.log, { ...o, pauses: S.habits.pauses }), r = S.habits.remind || { on: false, time: '20:00' };
  const pausedNow = H.paused(S.habits.pauses, H.dayKey(Date.now()));
  const autoSteps = canSyncSteps();
  const offers = pausedNow ? [] : H.stepOffers(S.habits, { ...o, weightKg: +S.profile?.weightKg || null }).slice(0, 1); // one at a time
  box.hidden = false;
  box.innerHTML = `<div class="card-head" style="margin:0"><div><span class="eyebrow">Habits from QK</span><b class="hb-title">Today: ${done} of ${list.length} done</b></div>${st.rate != null ? `<span class="muted small">Last 7 days ${st.rate}%${(c => (c ? ` · logged on ${c.n} of ${c.m} days` : ''))(habitCoverage(st))}${st.streak >= 2 ? ` · ${st.streak}-day streak` : ''}</span>` : ''}</div>
    ${S.habits.note ? `<p class="muted small" style="margin:0">QK: “${esc(S.habits.note)}”</p>` : ''}
    <div class="hb-list" role="list">${list.map(h => `<button type="button" role="listitem" class="hb-item ${h.done ? 'on' : ''}" data-habit="${esc(h.id)}" aria-pressed="${h.done}">
      <span class="hb-box" aria-hidden="true">${h.done ? '✓' : ''}</span><span><b>${esc(h.text)}</b>${h.kind === 'steps' ? `<span class="muted small">${h.stepsToday.toLocaleString('en-US')} steps today${h.auto ? ` · ticked by the app from ${esc(storeName())}` : autoSteps ? ` · ticks itself from ${esc(storeName())}` : ' · tap when done'}</span>` : h.kind === 'protein' ? `<span class="muted small">${proteinLine(h)}</span>` : ''}</span></button>`).join('')}</div>
    ${offers.map(x => `<div class="hb-offer" data-hboffer="${esc(x.id)}"><p class="small" style="margin:0"><b>Suggestion</b> · ${esc(x.text)}</p><div class="btn-row"><button type="button" class="ghost" data-hbstep="${esc(x.id)}" data-hbans="no">Not now</button><button type="button" class="cta" data-hbstep="${esc(x.id)}" data-hbans="yes">Try: ${esc(x.label)}</button></div></div>`).join('')}
    <div class="hb-remind"><label class="cc-toggle"><input type="checkbox" id="hbRemind" ${r.on ? 'checked' : ''}> Remind me</label><button type="button" class="linkbtn small" id="hbPause" aria-pressed="${pausedNow}">${pausedNow ? 'Paused: resume' : 'Pause (travel, ill)'}</button><input type="time" id="hbTime" value="${esc(r.time)}" aria-label="Reminder time" ${r.on ? '' : 'disabled'}></div>`;
  if (H.reminderDue(S.habits, o) && !nativeLN()) {
    S.habits.remind.shown = H.dayKey(Date.now()); ctx.persist();
    ctx.toast(`Habits left today: ${list.filter(h => !h.done).map(h => h.text).join(', ')}`);
  }
}

/** Under the protein habit: today's grams from the food log, and whether the app ticked it. */
function proteinLine(h) {
  if (!h.proteinGoal) return 'Tap when done';
  const t = `${h.proteinToday} of ${h.proteinGoal} g logged today`;
  return h.auto ? `${t} · ticked by the app from your food log` : h.done ? `${t} · ticked by you` : `${t} · ticks itself when your food log reaches it`;
}

const nativeLN = () => (globalThis.Capacitor?.isNativePlatform?.() && globalThis.Capacitor.Plugins?.LocalNotifications) || null;
/** A daily local notification at the chosen time (phone app). Web: the in-app reminder above. */
async function scheduleReminder(quiet = false) {
  const LN = nativeLN(); if (!LN) return;
  // A behaviour prompt: none during a pause the person chose (decision I, 20 Dec 2026); it comes back when the pause ends.
  const hb = ctx.S.habits, at = hb?.remind?.on && hb.list?.length && !optionalHeld(ctx.S) ? H.reminderAt(hb.remind.time) : null;
  try {
    await LN.cancel({ notifications: [{ id: REMIND_ID }] });
    if (!at) return;
    let perm = await LN.checkPermissions();
    if (!quiet && (perm.display === 'prompt' || perm.display === 'prompt-with-rationale')) perm = await LN.requestPermissions();
    if (perm.display !== 'granted') { if (!quiet) ctx.toast('Allow notifications for Shred in Settings to get the reminder.'); return; }
    await LN.schedule({ notifications: [{ id: REMIND_ID, ...lockText({ title: 'Your habits for today', body: 'Open Shred and tick off what you have done.' }), schedule: { on: { hour: at.hour, minute: at.minute }, allowWhileIdle: true } }] });
  } catch (e) { console.warn('habit reminder', e); }
}
