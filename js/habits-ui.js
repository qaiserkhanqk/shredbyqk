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
import { activityGate } from './activity-gate.js';
import { guardsOf } from './nutrition-conditions.js';
import { habitCoverage } from './weekly-summary.js';
import { previewOn } from './ownerpreview.js'; // 31 Dec 2026: viewing as someone else must not touch the phone's own reminders or send anything

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const DEMO_HABITS = 'qk_demo_habits';
const REMIND_ID = 7150; // was 7101, which is also the breakfast reminder id (js/mealremind.js notifId): each replaced the other
let ctx; // { S, persist, toast, cloud: () => Cloud|null }

const steps = () => ctx.S.food?.steps || {};
// Protein from the food log, against the client's protein target (the app's targets). Missing → no auto tick.
const proteinTarget = () => { try { return N.targets(ctx.S.profile)?.protein || null; } catch { return null; } };
const auto = () => ({ steps: steps(), protein: H.proteinByDay(ctx.S.food?.log), proteinTarget: proteinTarget(), goals: ctx.S.habits?.goals || null });
/**
 * Which kinds of habit may not get a harder target now (26 Dec 2026, audit J07): { steps, protein, water }. The same
 * decisions every other screen uses: steps from the one activity decision (js/activity-gate.js), protein while the app
 * withholds a protein target (js/nutrition.js proteinHeld) and water while a condition or medicine sets a fluid limit
 * (js/nutrition-conditions.js fluidLimit). If one can't be worked out it holds. Read when shown AND again at the tap.
 */
export function holdsFor(S, now = Date.now()) {
  const held = f => { try { return !!f(); } catch { return true; } };
  const g = (() => { try { return guardsOf(S); } catch { return null; } })();
  return { steps: held(() => !activityGate(S, { now }).steps), protein: held(() => N.targets(S.profile || {})?.proteinHeld || g?.noProteinBoost), water: !g || !!g.fluidLimit };
}
/** One pause check for the web prompt and the phone's reminder (audit J10): a pause of the habits themselves, or a pause,
 *  finish or paused membership for the whole app (js/motivate.js optionalHeld). */
export const reminderHeld = (S, now = Date.now()) => H.paused(S.habits?.pauses, H.dayKey(now)) || optionalHeld(S, now);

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
    const S = ctx.S, holds = holdsFor(S), o = H.stepOffers(S.habits, { ...auto(), holds, weightKg: +S.profile?.weightKg || null }).find(x => x.id === b.dataset.hbstep);
    if (!o) { renderHabits(); return; } // no longer on offer (a hold or a pause since it was drawn)
    if (b.dataset.hbans === 'yes') { S.habits = H.acceptStep(S.habits, o, Date.now(), { holds }); ctx.toast(`New target: ${o.label}. QK can change it.`); }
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
    ctx.toast(!r.on ? 'Habit reminder off' : reminderHeld(S) ? `Reminder saved for ${r.time}. It starts again when your pause ends.` : `Reminder set for ${r.time} every day`);
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
  document.addEventListener('click', e => { if (e.target.closest('.tabs [data-tab=today]')) renderHabits(); });
  renderHabits();
  setTimeout(refresh, 0); // the app's server connection is set up later in app.js
  // The reminder id moved from 7101 (shared with breakfast) to 7150 on 2026-12-06: schedule it again at start, quietly,
  // so existing reminders carry on.
  setTimeout(() => { scheduleReminder(true); }, 2500); // also when it is off or paused: an old one left on the phone is cancelled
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
  keepReminder();
  if (!S.habits?.list?.length) { box.hidden = true; box.innerHTML = ''; return; }
  const o = auto(), at = H.autoTick(S.habits, o);
  if (at.changed) { S.habits = at.store; o.goals = S.habits.goals || null; ctx.persist(); }
  const list = H.today(S.habits, o), done = list.filter(h => h.done).length;
  const st = H.habitStats(S.habits.list, S.habits.log, { ...o, pauses: S.habits.pauses }), r = S.habits.remind || { on: false, time: '20:00' };
  const pausedNow = H.paused(S.habits.pauses, H.dayKey(Date.now()));
  const autoSteps = canSyncSteps();
  const offers = pausedNow ? [] : H.stepOffers(S.habits, { ...o, holds: holdsFor(S), weightKg: +S.profile?.weightKg || null }).slice(0, 1); // one at a time
  box.hidden = false;
  box.innerHTML = `<div class="card-head" style="margin:0"><div><span class="eyebrow">Habits from QK</span><b class="hb-title">Today: ${done} of ${list.length} done</b></div>${st.rate != null ? `<span class="muted small">Last 7 days ${st.rate}%${(c => (c ? ` · logged on ${c.n} of ${c.m} days` : ''))(habitCoverage(st))}${st.streak >= 2 ? ` · ${st.streak}-day streak` : ''}</span>` : ''}</div>
    ${S.habits.note ? `<p class="muted small" style="margin:0">QK: “${esc(S.habits.note)}”</p>` : ''}
    <div class="hb-list" role="list">${list.map(h => `<button type="button" role="listitem" class="hb-item ${h.done ? 'on' : ''}" data-habit="${esc(h.id)}" aria-pressed="${h.done}">
      <span class="hb-box" aria-hidden="true">${h.done ? '✓' : ''}</span><span><b>${esc(h.text)}</b>${h.kind === 'steps' ? `<span class="muted small">${h.stepsToday.toLocaleString('en-US')} steps today${h.auto ? ` · ticked by the app from ${esc(storeName())}` : autoSteps ? ` · ticks itself from ${esc(storeName())}` : ' · tap when done'}</span>` : h.kind === 'protein' ? `<span class="muted small">${proteinLine(h)}</span>` : ''}</span></button>`).join('')}</div>
    ${offers.map(x => `<div class="hb-offer" data-hboffer="${esc(x.id)}"><p class="small" style="margin:0"><b>Suggestion</b> · ${esc(x.text)}</p><div class="btn-row"><button type="button" class="ghost" data-hbstep="${esc(x.id)}" data-hbans="no">Not now</button><button type="button" class="cta" data-hbstep="${esc(x.id)}" data-hbans="yes">Try: ${esc(x.label)}</button></div></div>`).join('')}
    <div class="hb-remind"><label class="cc-toggle"><input type="checkbox" id="hbRemind" ${r.on ? 'checked' : ''}> Remind me</label><button type="button" class="linkbtn small" id="hbPause" aria-pressed="${pausedNow}">${pausedNow ? 'Paused: resume' : 'Pause (travel, ill)'}</button><input type="time" id="hbTime" value="${esc(r.time)}" aria-label="Reminder time" ${r.on ? '' : 'disabled'}></div>`;
  if (H.reminderDue(S.habits, o) && !nativeLN() && !reminderHeld(S)) {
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

const nativeLN = () => (!previewOn() && globalThis.Capacitor?.isNativePlatform?.() && globalThis.Capacitor.Plugins?.LocalNotifications) || null;
/** The time the phone should remind at now, 'HH:MM', or null: off, no habits left, or held (reminderHeld). */
const wanted = () => { const hb = ctx.S.habits; return hb?.remind?.on && hb.list?.length && !reminderHeld(ctx.S) && H.reminderAt(hb.remind.time) ? hb.remind.time : null; };
// What was last asked of the phone. Every render compares: a pause, a resume, a changed or removed habit list or a paused
// membership from any screen cancels or restores the reminder once, and an unchanged one is left alone.
let asked, queue = Promise.resolve();
const keepReminder = () => { if (asked !== undefined && wanted() !== asked) scheduleReminder(true); };
/** A daily local notification at the chosen time (phone app). Web: the in-app reminder above. One at a time, so a quick
 *  pause and resume can't finish in the wrong order. */
function scheduleReminder(quiet = false) { if (!nativeLN()) return queue; asked = wanted(); return (queue = queue.then(() => setReminder(quiet))); }
async function setReminder(quiet) {
  const LN = nativeLN(); if (!LN) return;
  // A behaviour prompt: none during a pause the person chose (decision I, 20 Dec 2026); it comes back when the pause ends.
  const at = H.reminderAt(wanted());
  try {
    await LN.cancel({ notifications: [{ id: REMIND_ID }] });
    if (!at) return;
    let perm = await LN.checkPermissions();
    if (!quiet && (perm.display === 'prompt' || perm.display === 'prompt-with-rationale')) perm = await LN.requestPermissions();
    if (perm.display !== 'granted') { if (!quiet) ctx.toast('Allow notifications for Shred in Settings to get the reminder.'); return; }
    await LN.schedule({ notifications: [{ id: REMIND_ID, ...lockText({ title: 'Your habits for today', body: 'Open Shred and tick off what you have done.' }), schedule: { on: { hour: at.hour, minute: at.minute }, allowWhileIdle: true } }] });
  } catch (e) { console.warn('habit reminder', e); }
}
