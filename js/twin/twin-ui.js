// "Review my body": Shred's side of the QK My Body kit (18 Dec 2026). Loaded with import() only when bodyReviewOn()
// (js/proto-flags.js) is true, so with the switch off nothing here is fetched, drawn, stored or listened for.
//
//   entry(host)          one "Review my body" button on Progress, under the weekly report card
//   open(host)           full-screen private dialog: a one-time consent, then js/twin/host.js attach()
//   close()              abort + dispose (route exit, sign-out, account switch, switch off, consent withdrawn)
//   doneContext(host,id) optional workout details on the finish screen (effort, surface, shoes; skip / same as last)
//   brainCard(host)      the six-cue practice inside Mind
//
// host = { S, persist, go(tabId), toast, lib, persona (owner preview id or null), anatomyOn(), openAnat(ctx),
//          rehab() → { area, side } | null }. Nothing here sends anything anywhere: openReview only opens an existing screen.
import { applyView } from '../mindview.js';
import { bodyReviewOn, twinLabOn, readProtoFlags } from '../proto-flags.js';
import { sleepByWakeDay, pickSleepSource } from '../daily-inputs.js';
import { summaryLines } from '../brain-report.js';
import { bendSeries } from '../anatomy-4d.js';
import { openFor } from '../anatomy-viewer.js';
import { dayIn } from '../homecontext.js';
import * as GR from '../goalrecord.js';
import { welcomeBack } from '../personal.js';
import { attach } from './host.js';
import { mount } from './view.js';
import { mountPractice } from './practice.js';
import { subjectOf, observationsFrom, sessionsFrom, sleepMethod, reportFor, savedOrSummary, lapse, SURFACE_SPORTS, SURFACES } from './records.js';

export const CONSENT_VERSION = 1;
export const CONSENT_TEXT = 'This page puts your own records side by side: steps, sleep, mood, resting pulse, waist, blood results you typed in, fitness estimates and completed workouts. It is worked out on this phone and nothing is sent anywhere. It does not change your plan, and it is not a medical assessment. You can turn it off at any time.';
const MOVE_WHY = 'Performance Lab replays stay with your coach: the version released to you has your findings and plan, not the frame-by-frame angles, so no replay is shown here.';

let live = null; // { controller, dialog, dispose, key }
const tz = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { return undefined; } };
const consented = S => S?.twin?.consent?.v === CONSENT_VERSION && Number.isFinite(S.twin.consent.at);
/** Who is looking, from the host's live state. Rechecked before every render and every action. */
const keyOf = host => [subjectOf(host.S, host.persona), bodyReviewOn(host.S) ? 1 : 0, consented(host.S) ? 1 : 0].join('|');

export function entry(host) {
  const box = document.getElementById('progress');
  if (!box || box.querySelector('[data-twin-entry]') || !bodyReviewOn(host.S)) return;
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'card b-card'; b.dataset.twinEntry = '1';
  b.innerHTML = '<span><span class="eyebrow">Your records</span><b class="display h2" style="display:block">Review my body</b><span class="muted small">Your own numbers side by side, private to you</span></span><span class="b-chev">›</span>';
  b.onclick = () => open(host);
  const after = box.querySelector('[data-go="report"]');
  if (after) after.after(b); else box.append(b);
}
/** Remove the entry (switch turned off). */
export function removeEntry() { document.querySelectorAll('[data-twin-entry]').forEach(b => b.remove()); }

export function close() {
  const l = live; live = null; if (!l) return;
  try { l.controller.abort(); } catch {}
  try { l.dispose?.(); } catch {}
  if (l.dialog.open) l.dialog.close();
  l.dialog.remove();
  if (l.prev?.isConnected) l.prev.focus?.({ preventScroll: true });
}
/** Called by the app on any tab change, sign-in, sign-out or account switch: the review never outlives its route. */
export const onLeave = () => close();

export function open(host) {
  close();
  if (!bodyReviewOn(host.S)) return;
  const dialog = document.createElement('dialog'), controller = new AbortController();
  dialog.className = 'twin-dialog'; dialog.setAttribute('aria-label', 'Review my body');
  dialog.style.cssText = 'position:fixed;inset:0;margin:0;inline-size:100%;block-size:100%;max-inline-size:100%;max-block-size:100%;padding:12px 12px 24px;border:0;background:var(--ink,#060708);color:var(--text,#e9eaec);overflow:auto;overscroll-behavior:contain';
  const bar = document.createElement('div'); bar.className = 'btn-row'; bar.style.margin = '0';
  const back = document.createElement('button'); back.type = 'button'; back.className = 'back'; back.textContent = '‹ Progress'; back.onclick = close;
  bar.append(back);
  const body = document.createElement('div');
  dialog.append(bar, body); document.body.append(dialog);
  dialog.addEventListener('cancel', e => { e.preventDefault(); close(); });
  live = { controller, dialog, dispose: null, prev: document.activeElement, key: keyOf(host) };
  try { dialog.showModal(); } catch { dialog.setAttribute('open', ''); }
  if (!consented(host.S)) return consentStep(host, body);
  render(host, body, controller);
  todayLine(bar);
  back.focus({ preventScroll: true });
}
// Today's plan as one dated fact beside the records (js/decision.js forTwin, 23 Dec 2026). Read from the one record;
// nothing is worked out here. No line when the record is not there.
function todayLine(bar) {
  let t = null; try { const d = globalThis.__qkDecision?.(); t = d ? { day: d.day, line: d.restricted ? 'Training is off today.' : d.minutes ? `Planned today: about ${d.minutes.today} min${d.minutes.changedBy ? ' (you made it shorter)' : ''}.` : 'No session planned today.' } : null; } catch { t = null; }
  if (!t) return;
  const p = document.createElement('p'); p.className = 'muted small'; p.id = 'twinToday'; p.style.margin = '6px 0 0'; p.textContent = `${t.line}`;
  bar.after(p);
}

function consentStep(host, body) {
  body.innerHTML = '<div class="card stack" style="max-inline-size:640px;margin:24px auto"><span class="eyebrow">Before you start</span><h1 class="display h1" style="margin:0">Review my body</h1><p></p><div class="btn-row"><button type="button" class="cta" data-twin="yes">Show my review</button><button type="button" class="ghost" data-twin="no">Not now</button></div></div>';
  body.querySelector('p').textContent = CONSENT_TEXT;
  body.querySelector('[data-twin="no"]').onclick = close;
  body.querySelector('[data-twin="yes"]').onclick = () => {
    host.S.twin = { ...(host.S.twin || {}), consent: { v: CONSENT_VERSION, at: Date.now() } }; host.persist();
    const l = live; if (!l) return; l.key = keyOf(host); body.replaceChildren(); render(host, body, l.controller);
  };
  body.querySelector('[data-twin="yes"]').focus({ preventScroll: true });
}

/** Withdraw consent: the review closes and its own record (S.twin, S.workoutContext) is kept or removed as chosen. */
export function revoke(host, { forget = false } = {}) {
  const t = host.S.twin || {}; host.S.twin = { ...t, consent: null, withdrawnAt: Date.now() };
  if (forget) delete host.S.workoutContext;
  host.persist(); close();
}

/** Everything the review shows, from this person's own records only. Pure apart from reading host.S. */
export function context(host, { now = Date.now(), signal } = {}) {
  const S = host.S, subject = subjectOf(S, host.persona), day = dayIn(now, tz()), key = keyOf(host);
  const sessions = sessionsFrom(S, { subject, day, lib: host.lib, now }); // 23 Dec 2026 (Codex P4): the real clock, so a future-dated set is not a workout
  return {
    enabled: bodyReviewOn(S), consent: consented(S), subject, day, now,
    // The owner, the switch and consent at the time of opening must all still hold.
    isCurrent: id => id === subjectOf(host.S, host.persona) && keyOf(host) === key && !!live && live.key === key,
    scopedState: { health: { data: { nights: S.health?.data?.nights || {} } }, readiness: S.readiness || [] },
    sleepAllowed: true, sleepMethod,
    observations: observationsFrom(S, { subject, day, now }), sessions,
    privateReportAllowed: true, reportOwner: subject, report: reportFor(S, day),
    replayAllowed: false, replayOwner: null, frames: [], side: null, // see MOVE_WHY
    signal, openReview: () => { close(); host.go('report'); },
  };
}

/** Small win, restart and reached-goal choices, from the app's own rules (js/personal.js, js/goalrecord.js). */
export function coaching(host, sessions, day, now = Date.now()) {
  const out = {}, l = lapse(sessions, day);
  if (l.returnedAfter) out.win = `You are back after ${l.returnedAfter} days off. That return counts.`;
  const wb = welcomeBack((host.S.sessions || []).filter(s => !s.demo), { now });
  if (l.since != null && l.since >= 14) out.restart = `Your last workout was ${l.since} days ago. ${wb ? 'The app already starts you lighter and builds back up over a few sessions.' : ''} A short session is a good restart.`;
  if (l.since == null) out.restart = 'No completed workout yet. A short first session is a good start.';
  const cg = GR.cardGoal(host.S, { now, tz: tz() });
  if (cg) {
    const wn = GR.winAndNext(host.S, cg.id, { now, tz: tz() });
    const PREVIEW = { keep: 'Records that you will keep your routine. The app checks in with you in a few weeks.', new: 'Records that you want something new. Your current plan stays until you choose one.', less: 'Records that you want fewer check-ins. The app checks in again in a few weeks.', pause: 'Records a break. Nothing counts against you while you are on a break, and the app checks in later.', finish: 'Records that you are finishing with a plan you can keep. No follow-up is set.' };
    out.goal = { id: cg.id, win: wn.win, choices: GR.NEXT.map(n => ({ id: n.id, label: n.label, preview: PREVIEW[n.id] || '' })) };
  }
  return out;
}

function anatomyFor(host, sessions) {
  const list = [];
  if (host.anatomyOn()) {
    const r = host.rehab?.();
    if (r?.area) list.push({ id: 'rehab', label: `Reference bones: ${r.side === 'R' ? 'right' : r.side === 'L' ? 'left' : ''} ${r.area.toLowerCase()}`.replace('  ', ' '), where: 'movement' });
    if (sessions.length) list.push({ id: 'muscles', label: 'Muscles from your last workout in 3D', where: 'movement' });
  }
  return list;
}

function render(host, body, controller) {
  const ctx = context(host, { signal: controller.signal });
  const lastGroups = [...ctx.sessions].reverse().find(s => s.groups.length)?.groups || [];
  const opts = {
    coaching: coaching(host, ctx.sessions, ctx.day), anatomy: anatomyFor(host, ctx.sessions), replayWhy: MOVE_WHY,
    onNav: id => { close(); if (id === 'organs') { globalThis.__qkLgView = 'organs'; return host.go('longevity'); } if (id === 'brain') wanted = Date.now(); host.go(id); }, // 'brain' is only ever the practice shortcut
    onAnatomy: id => {
      if (id === 'rehab') { const r = host.rehab?.(); return r ? host.openAnat({ feature: 'rehab', joint: r.area, side: r.side }) : undefined; }
      if (id === 'muscles') return host.openAnat({ feature: 'gym', muscles: lastGroups.map(g => (g === 'Arms' ? 'Biceps' : g)) });
    },
    onGoal: (goalId, choice) => {
      const before = structuredClone(host.S.goalRecords || []);
      const r = GR.setNext(host.S, goalId, choice, Date.now(), { tz: tz() });
      if (!r) return null;
      host.persist();
      return () => { host.S.goalRecords = before; host.persist(); };
    },
    onRevoke: () => revoke(host),
    lab: twinLabOn(host.S) ? labOpts(host) : null,
  };
  if (live) live.dispose = attach(body, ctx, { sleepByWakeDay, pickSleepSource, summaryLines: savedOrSummary(summaryLines), bendSeries, openFor }, mount, opts);
}

/** Twin lab options (twinLab switch). The joined-up week records the person's choice only; "Change it" opens Train. */
function labOpts(host) {
  const r = host.rehab?.();
  // 23 Dec 2026 (Codex regression brief, Phase 1): today's one activity decision (js/app.js gateNow → js/activity-gate.js),
  // so the joined-up week never suggests a session or a walk the rest of the app is holding back. "Unwell" is the
  // gate's own ill day, no longer a fixed false. No decision (older host) → lab.js drops those lines.
  let gate = null; try { gate = host.gate?.() || null; } catch { gate = null; }
  return {
    next: () => null, // the plan does not name muscle groups per day yet, so no next exposure is claimed
    unwell: !!gate?.reasons?.includes('ill'), gate,
    // 25 Dec 2026 (requirement 17, G07): whether a training plan really exists, from the host; null when it cannot say.
    plan: (() => { try { const p = host.plan?.(); return typeof p === 'boolean' ? p : null; } catch { return null; } })(),
    joint: readProtoFlags().kneeModel === true && r?.area ? { area: r.area, side: r.side } : null, // lab.js (lazy) picks the drawing
    onRespond: (choice, co) => {
      if (!isLive(host)) return;
      const t = host.S.twin || (host.S.twin = {});
      // 25 Dec 2026 (requirement 17, G02b): one suggestion, one record. opId names this week's suggestion (its week
      // and its signals). A second tap of the same choice is already recorded and does nothing more; a different
      // choice replaces the earlier answer for the same suggestion instead of adding a row.
      const opId = responseOpId(host, co), all = t.responses || [];
      if (all.some(r => r.opId === opId && r.choice === choice)) return;
      t.responses = [...all.filter(r => r.opId !== opId).slice(-19), { at: Date.now(), opId, choice, signals: co.signals.map(x => x.key) }];
      host.persist();
      if (choice === 'edit') { close(); host.go('train'); }
    },
  };
}
const isLive = host => !!live && live.key === keyOf(host);
/** The operation key of this week's joined-up suggestion: member, the Monday of its week, and its signals. */
export function responseOpId(host, co, now = Date.now()) {
  const d = new Date(now), monday = new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7));
  const wk = `${monday.getFullYear()}-${String(monday.getMonth() + 1).padStart(2, '0')}-${String(monday.getDate()).padStart(2, '0')}`;
  return `week:${keyOf(host)}:${wk}:${(co?.signals || []).map(x => x.key).sort().join('+')}`;
}

/* ---------- Optional workout details on the finish screen ---------- */
/** Adds a small "Workout details (optional)" block under the finish screen. Never required; Skip leaves nothing. */
export function doneContext(host, workoutId) {
  const box = document.getElementById('doneBody');
  if (!box || !workoutId || box.querySelector('[data-twin-ctx]') || !bodyReviewOn(host.S) || !consented(host.S)) return;
  const sets = (host.S.sessions || []).filter(s => s.workoutId === workoutId && !s.demo);
  const kinds = sets.map(s => String(s.kind || '').toLowerCase());
  const sport = kinds.find(k => ['run', 'running'].includes(k)) ? 'run' : kinds.find(k => ['walk', 'walking'].includes(k)) ? 'walk' : 'gym';
  const surfaces = SURFACE_SPORTS.includes(sport);
  const prev = Object.values(host.S.workoutContext || {}).filter(c => c?.sport === sport).sort((a, b) => b.at - a.at)[0] || null;
  const d = document.createElement('details'); d.dataset.twinCtx = '1'; d.className = 'card';
  d.innerHTML = `<summary>Workout details (optional)</summary><div class="stack"><label class="field">How hard was it overall? (1 easy, 10 maximum)<input type="range" min="1" max="10" value="5" data-k="effort"><output data-o="effort">5</output></label>
  ${surfaces ? `<label class="field">Surface<select data-k="surface"><option value="">Not saying</option>${Object.entries(SURFACES).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label>
  <label class="field">Shoes (a short name you will recognise, like "blue trainers")<input type="text" maxlength="24" data-k="shoe" autocomplete="off"></label>` : ''}
  ${twinLabOn(host.S) ? `<fieldset class="stack" style="border:0;padding:0;margin:0"><legend class="small">Where and in what conditions (all optional)</legend>
  <label class="field">Setting<select data-k="setting"><option value="">Not saying</option><option value="indoor">Indoors</option><option value="outdoor">Outdoors</option></select></label>
  <label class="field">Temperature (°C)<input type="number" inputmode="numeric" min="-30" max="55" data-k="tempC"></label>
  <label class="field">Humidity (%)<input type="number" inputmode="numeric" min="0" max="100" data-k="humidity"></label>
  <label class="field">Altitude (metres, if you know it)<input type="number" inputmode="numeric" min="-500" max="6000" data-k="altitudeM"></label>
  <label class="check"><input type="checkbox" data-k="travel"> I'm travelling</label></fieldset>` : ''}
  <div class="seg" role="group" aria-label="Muscles afterwards"><button type="button" data-feel="clear">No soreness</button><button type="button" data-feel="sore">Sore</button></div>
  <p class="muted small" style="margin:0">Pain in a joint? Use "This hurts" on that exercise, so it goes to your coach's pain check.</p>
  <div class="btn-row"><button type="button" class="cta" data-twin="save">Save details</button>${prev ? '<button type="button" class="ghost" data-twin="same">Same as last time</button>' : ''}<button type="button" class="ghost" data-twin="skip">Skip</button></div></div>`;
  box.append(d);
  let feel = null;
  const val = k => d.querySelector(`[data-k="${k}"]`)?.value;
  d.querySelector('[data-k="effort"]').oninput = e => { d.querySelector('[data-o="effort"]').textContent = e.target.value; };
  d.querySelectorAll('[data-feel]').forEach(b => { b.onclick = () => { feel = b.dataset.feel; d.querySelectorAll('[data-feel]').forEach(x => x.classList.toggle('on', x === b)); }; });
  const save = c => {
    const shoe = String(c.shoe || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24);
    (host.S.workoutContext ||= {})[workoutId] = { at: Date.now(), sport, effort: Number.isInteger(+c.effort) ? +c.effort : null, surface: SURFACES[c.surface] ? c.surface : null, shoe: shoe || null, feel: ['clear', 'sore'].includes(c.feel) ? c.feel : null, ...(c.env ? { env: c.env } : {}) };
    host.persist(); d.open = false; d.querySelector('summary').textContent = 'Workout details saved (edit any time by opening this again)';
  };
  // Training environment (laboratory brief §13, twinLab switch): every value optional, checked to a plausible range.
  const num = (k, lo, hi) => { const v = val(k); return v === '' || v == null || !Number.isFinite(+v) || +v < lo || +v > hi ? null : Math.round(+v); };
  const env = () => {
    if (!d.querySelector('[data-k="setting"]')) return null;
    const e = { setting: ['indoor', 'outdoor'].includes(val('setting')) ? val('setting') : null, tempC: num('tempC', -30, 55), humidity: num('humidity', 0, 100), altitudeM: num('altitudeM', -500, 6000), travel: d.querySelector('[data-k="travel"]').checked || null };
    return Object.values(e).some(v => v != null) ? e : null;
  };
  d.querySelector('[data-twin="save"]').onclick = () => save({ effort: val('effort'), surface: val('surface'), shoe: val('shoe'), feel, env: env() });
  d.querySelector('[data-twin="same"]')?.addEventListener('click', () => save({ effort: prev.effort, surface: prev.surface, shoe: prev.shoe, feel, env: prev.env || null }));
  d.querySelector('[data-twin="skip"]').onclick = () => d.remove();
}

/* ---------- Mind ---------- */
let practiceOff = null, wanted = 0, shown = false;
/** 26 Dec 2026 (Mind and Twin brief, item 5): the shortcut opens Brain Optimisation for this visit only. The view the
 *  person last chose is not changed; brainLeave puts it back. Start gets the focus once and nothing starts by itself. */
function showPractice(box) {
  const due = Date.now() - wanted < 60000; wanted = 0; if (!due) return; // [J] a shortcut held up by the phone lock for over a minute is forgotten
  applyView('brain'); shown = true; const row = box.closest('#brainRest'); if (row) row.open = true;
  const go = box.querySelector('#twp-go'), card = go?.closest('[data-twin-practice]'); if (!card) return;
  const land = () => card.scrollIntoView({ block: 'center' });
  go.focus({ preventScroll: true }); land();
  // The cards above are still being drawn: keep the practice in place for a moment, unless the person moves first.
  const ro = globalThis.ResizeObserver ? new ResizeObserver(() => (document.activeElement === go ? land() : stop())) : null, evs = ['pointerdown', 'wheel', 'touchstart', 'keydown'];
  const stop = () => { ro?.disconnect(); clearTimeout(t); evs.forEach(e => removeEventListener(e, stop, true)); }, t = setTimeout(stop, 1500);
  ro?.observe(box); evs.forEach(e => addEventListener(e, stop, { capture: true, passive: true }));
}
export function brainCard(host) {
  practiceOff?.(); practiceOff = null;
  // 23 Dec 2026 (ease): the attention practice sits in Brain Optimisation, with the other brain tasks. It used to hang
  // under both views and made Mental Health a screen longer.
  const box = document.querySelector('#brainRest .fold-body') || document.getElementById('mindBrain') || document.getElementById('brain'); // 1 Jan 2027: with the other practice, where that row is drawn
  if (!box || !bodyReviewOn(host.S)) return;
  practiceOff = mountPractice(box); showPractice(box);
}
export function brainLeave() { practiceOff?.(); practiceOff = null; if (shown) { shown = false; applyView(); } }
