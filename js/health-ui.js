// Apple Health / Health Connect on screen: the settings card (per-type Connected / Not connected / No data) and the
// lines on Today's readiness card. The logic is in js/health.js. Everything stays in the phone's own app store
// (S.health); it is not part of what js/sync.js sends to the coach.
import { TODAY_TYPES, TYPES, canReadHealth, platform, storeName, typesFor, typeStatus, STATUS_LABEL, statusHelp, askHealth, syncHealth, healthSignals, WORKOUT_TYPES, askSaveWorkouts, OUTSIDE_TYPES, readOutsideWorkouts } from './health.js';
import { normalise as outsideNormalise } from './outside.js';
import { dayKey } from './load.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let ctx = null, busy = false;
const H = () => (ctx.S.health ||= { data: {}, asked: {}, granted: null, at: 0, status: null });

/** What Today uses from Health right now (see healthSignals). */
export const bandToday = (S, now = Date.now()) => healthSignals(S.health?.data, dayKey(now));

/** Read again if the last read is older than 15 minutes (or when forced). */
export async function refreshHealth(force = false) {
  if (!ctx || !canReadHealth() || busy) return;
  const h = H(); if (!force && h.at && Date.now() - h.at < 15 * 60e3) return;
  const types = typesFor(platform()).filter(t => platform() === 'android' ? true : h.asked[t]);
  const outside = platform() === 'ios' && OUTSIDE_TYPES.every(t => h.asked[t]);
  if (!types.length && !outside) return; // nothing asked for yet: wait for the person to press Connect
  busy = true;
  try {
    if (types.length) { const r = await syncHealth(h.data, { types, today: dayKey(Date.now()) }); Object.assign(h, { data: r.health, status: r.status }); }
    h.at = Date.now();
    // Outside workouts (cricket, football, runs...) from other apps and watches, last 14 days. A failed read keeps
    // the last list; workouts this app saved are dropped (js/outside.js).
    if (outside) { const raw = await readOutsideWorkouts(14); if (raw) ctx.S.outside = outsideNormalise(raw, { saved: ctx.S.healthSaved || [] }); }
    ctx.persist(); ctx.onChange?.(); renderHealthCard();
  } finally { busy = false; }
}

async function connect() {
  const p = platform(), types = typesFor(p), h = H(), extra = p === 'ios' ? [...WORKOUT_TYPES, ...OUTSIDE_TYPES] : [];
  const r = await askHealth([...types, ...extra]);
  if (r.ok) { for (const t of [...types, ...extra]) h.asked[t] = true; if (r.granted) h.granted = r.granted; }
  if (p === 'ios' && (await askSaveWorkouts()).ok) h.asked.saveWorkout = true;
  else h.status = r.status;
  ctx.persist(); await refreshHealth(true); renderHealthCard();
}

/** Settings card body. */
export function healthCardHTML(S, now = Date.now()) {
  const p = platform(), h = S.health || {}, today = dayKey(now);
  const head = `<p class="muted small" style="margin:0">${p ? `Reads what your band, ring or watch (WHOOP, Oura, Fitbit, Garmin, Apple Watch and others) writes to ${storeName(p)}. It stays on this phone and is not sent to your coach.` : 'In the iPhone and Android app, this reads what your band, ring or watch writes to Apple Health or Health Connect. A website can\'t.'}</p>`;
  const rows = typesFor(p || 'ios').map(t => {
    const st = typeStatus(t, { p, asked: h.asked || {}, granted: h.granted, health: h.data || {}, today }), help = statusHelp(t, st, p);
    return `<div class="hrow" data-htype="${t}"><div><b>${esc(TYPES[t].label)}</b>${help ? `<span class="muted small" style="display:block">${esc(help)}</span>` : ''}</div><span class="chip hstatus ${st}" data-status="${st}">${STATUS_LABEL[st]}</span></div>`;
  }).join('');
  const temp = `<div class="hrow" data-htype="skin_temp"><div><b>${esc(TYPES.skin_temp.label)}</b><span class="muted small" style="display:block">Read only on the cycle page, and used only by its research switch. It never changes period dates.</span></div></div>`;
  const what = '<p class="muted small" style="margin:0">Resting heart rate and HRV are compared with your own normal (after 14 nights). If they are clearly off, Today says "go lighter" and tells you why. Sleep fills in your hours if you didn\'t type them. Breathing rate is shown only.</p>';
  const btns = p ? `<div class="btn-row"><button type="button" class="ghost" id="healthConnect">${Object.keys(h.asked || {}).length || h.granted?.length ? 'Choose what to share' : `Connect ${storeName(p)}`}</button><button type="button" class="ghost" id="healthSync">Read again</button></div>` : '';
  const err = h.status && h.status !== 'ok' ? `<p class="muted small" style="margin:0" id="healthErr">${esc(h.status === 'unavailable' ? (p === 'android' ? 'This phone needs the Health Connect app from the Play Store.' : 'Apple Health isn\'t available on this device.') : 'Couldn\'t read just now. It tries again next time you open the app.')}</p>` : '';
  return head + `<div class="stack" style="gap:8px">${rows}${temp}</div>` + what + btns + err;
}
export function renderHealthCard() {
  const el = globalThis.document?.getElementById('healthBody'); if (!el || !ctx) return;
  el.innerHTML = healthCardHTML(ctx.S);
  const sum = globalThis.document.getElementById('healthTitle'); if (sum) sum.textContent = canReadHealth() ? storeName() : 'Apple Health / Health Connect';
}

/**
 * Connected on iPhone, but nothing at all came back (2026-12-06, seen on QK's phone: every type asked, 0 readings).
 * iOS never tells an app that reading was refused, and an iPhone alone writes no sleep or heart rate. Say so on
 * Today, with where to look, instead of showing nothing.
 */
export function healthEmptyHTML(S, p = platform()) {
  const h = S?.health || {}, d = h.data || {};
  if (p !== 'ios' || !Object.values(h.asked || {}).some(Boolean)) return '';
  const filled = o => Object.values(o || {}).some(s => s && Object.keys(s).length);
  if (Object.keys(d.nights || {}).length || filled(d.daily) || filled(d.nightly)) return '';
  return `<span class="eyebrow">From Apple Health</span><p class="muted small" style="margin:4px 0 0">Connected, but no sleep or heart-rate data has come in yet. This needs a watch or ring that writes to Apple Health. If you wear one, check reading is on: Settings → Health → Data Access & Devices → Shred by QK → Turn On All.</p>`;
}

/** Lines for Today's readiness card. */
export function bandHTML(sig) {
  if (!sig?.any && !sig?.learning?.length) return '';
  return `<span class="eyebrow">From ${esc(storeName())}</span><ul class="issues" style="margin-top:4px">${sig.lines.map(l => `<li>${esc(l)}</li>`).join('')}</ul>`;
}

/**
 * Home card (A-to-Z #5): connect Apple Health in the first 3 days on the phone, so the 14 days the app needs to learn
 * the person's normal start on day 1 instead of whenever they find Settings. Shown only on iPhone, only if nothing
 * was asked for yet, never again after 3 days or "Not now".
 */
export const NUDGE_DAYS = 3;
export function healthNudgeShown(S, { now = Date.now(), ios = platform() === 'ios' } = {}) {
  const h = S.health || {}, p = S.prog || {};
  if (!ios || p.healthNudgeOff || Object.values(h.asked || {}).some(Boolean)) return false;
  return !p.healthNudgeFirst || now - p.healthNudgeFirst < NUDGE_DAYS * 864e5;
}
export function renderHealthNudge() {
  const el = globalThis.document?.getElementById('healthNudge'); if (!el || !ctx) return;
  const S = ctx.S, show = healthNudgeShown(S);
  el.hidden = !show; if (!show) { el.innerHTML = ''; return; }
  if (!(S.prog ||= {}).healthNudgeFirst) { S.prog.healthNudgeFirst = Date.now(); ctx.persist(); }
  el.innerHTML = `<span class="eyebrow">Apple Health</span><b>Connect your watch or ring</b>
    <span class="muted small">The app needs about 14 nights of your sleep and heart rate to learn your normal before it uses them for Today. If Apple Health already has those nights, that can be straight away. The app doesn't send it anywhere.</span>
    <div class="btn-row"><button class="ghost" type="button" id="healthNudgeOff">Not now</button><button class="cta" type="button" id="healthNudgeGo">Connect Apple Health</button></div>`;
}

export function initHealthUI(c) {
  ctx = c; H();
  renderHealthCard(); renderHealthNudge();
  const doc = globalThis.document;
  doc?.addEventListener('click', e => {
    if (e.target.closest?.('#healthConnect')) { connect(); return; }
    if (e.target.closest?.('#healthNudgeGo')) { connect().then(renderHealthNudge); return; }
    if (e.target.closest?.('#healthNudgeOff')) { (ctx.S.prog ||= {}).healthNudgeOff = true; ctx.persist(); renderHealthNudge(); return; }
    if (e.target.closest?.('#healthSync')) { refreshHealth(true); }
  });
  doc?.addEventListener('visibilitychange', () => { if (doc.visibilityState === 'visible') refreshHealth(); });
  refreshHealth();
}
export { TODAY_TYPES };

/** Already connected before workout calories existed: ask once for active calories and heart rate (Apple shows its
 *  sheet only for the new types). Called when a workout starts. */
export async function askWorkoutTypes() {
  if (!ctx || platform() !== 'ios') return;
  const h = H(); if (!Object.values(h.asked || {}).some(Boolean) || ([...WORKOUT_TYPES, ...OUTSIDE_TYPES].every(t => h.asked[t]) && h.asked.saveWorkout)) return;
  const r = await askSaveWorkouts(); // reading active calories, heart rate and other apps' workouts, and saving workouts, in one Apple sheet
  if (r.ok) { for (const t of [...WORKOUT_TYPES, ...OUTSIDE_TYPES]) h.asked[t] = true; h.asked.saveWorkout = true; ctx.persist(); }
}
