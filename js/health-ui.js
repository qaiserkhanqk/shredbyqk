// Apple Health / Health Connect on screen: the settings card (per-type Connected / Not connected / No data) and the
// lines on Today's readiness card. The logic is in js/health.js. Everything stays in the phone's own app store
// (S.health); it is not part of what js/sync.js sends to the coach.
import { lastReadings, PARAMS, addDays, TODAY_TYPES, TYPES, canReadHealth, platform, storeName, typesFor, typeStatus, STATUS_LABEL, statusHelp, askHealth, syncHealth, healthSignals, WORKOUT_TYPES, askSaveWorkouts, OUTSIDE_TYPES, readOutsideWorkouts } from './health.js';
import { normalise as outsideNormalise } from './outside.js';
import { dayKey } from './load.js';
import * as HS from './healthsync.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let ctx = null, busy = false;
const H = () => (ctx.S.health ||= { data: {}, asked: {}, granted: null, at: 0, status: null });

/** What Today uses from Health right now (see healthSignals). */
export const bandToday = (S, now = Date.now()) => healthSignals(S.health?.data, dayKey(now));

/**
 * "Disconnect and delete what this app copied" (journey brief, device data, 19 Dec 2026). Reproduced on 22d27c26: the
 * delete cleared only the nightly readings; the next read (15 minutes later, every Android type) copied them straight
 * back, and outside workouts, scale weigh-ins and body composition imported from Health stayed. The exact scope now:
 *   disconnect   nothing is read again until the person presses Connect (asked, granted cleared; off: true; weight and
 *                food links turned off)
 *   remove       every copy this app made from Health: nightly and daily readings, outside workouts (S.outside), scale
 *                weigh-ins marked from Health, body fat and lean mass (S.healthBody), and the learning window
 *   keep         everything the person entered here: typed weigh-ins, meals, workouts, check-ins. The list of workouts this
 *                app saved TO Health (S.healthSaved) stays, so they are never read back as outside workouts.
 * Nothing is deleted from Apple Health or Health Connect: the app cannot, and never says it did. Pure apart from S.
 */
export function forgetHealth(S) {
  const h = (S.health ||= {}), weights = S.food?.weights || [];
  const removed = { readings: Object.values(h.data || {}).reduce((a, k) => a + Object.values(k || {}).reduce((b, v) => b + (v && typeof v === 'object' ? Object.keys(v).length : 1), 0), 0),
    workouts: (S.outside || []).length, weighIns: weights.filter(w => w?.src === 'health').length, body: !!S.healthBody };
  // An explicitly empty store (not a missing one) so the learning model drops these nights too (js/personal-model-app.js).
  h.data = { nights: {}, daily: { resting_hr: {} }, nightly: { hrv_sdnn: {}, hrv_rmssd: {}, breathing_rate: {}, skin_temp: {} } };
  h.asked = {}; h.granted = null; h.at = 0; h.status = null; h.off = true;
  // 23 Dec 2026: WHOOP, Oura and Garmin sign-ins are dropped from this phone too, so nothing is read again until she
  // connects again herself. (Their access is ended at the provider by the Disconnect button in that card.)
  if (S.wear) S.wear = {};
  if (h.weight) h.weight = { ...h.weight, on: false, seen: [] };
  if (h.food) h.food = { ...h.food, on: false };
  S.outside = [];
  if (S.food?.weights) S.food.weights = weights.filter(w => w?.src !== 'health');
  delete S.healthBody;
  delete S.modelCoverage?.health;
  return removed;
}
export const FORGET_TEXT = 'Disconnected. The readings, outside workouts and scale weigh-ins this app copied from Health are deleted here; what you typed in yourself stays. Apple Health or Health Connect keeps its own copy; to remove it there, use that app.';

/** Read again if the last read is older than 15 minutes (or when forced). */
export async function refreshHealth(force = false) {
  if (!ctx || !canReadHealth() || busy) return;
  const h = H(); if (h.off) return; // disconnected: nothing is read until the person presses Connect
  if (!force && h.at && Date.now() - h.at < 15 * 60e3) return;
  const types = typesFor(platform()).filter(t => platform() === 'android' ? true : h.asked[t]);
  const outside = platform() === 'ios' && OUTSIDE_TYPES.every(t => h.asked[t]);
  if (!types.length && !outside && !h.weight?.on) { queueFoodSync(0); return; } // nothing asked for yet: wait for the person to press Connect
  busy = true;
  try {
    if (types.length) { const r = await syncHealth(h.data, { types, today: dayKey(Date.now()) }); Object.assign(h, { data: r.health, status: r.status });
      if (r.status === 'ok') (ctx.S.modelCoverage ||= {}).health = addDays(dayKey(Date.now()), 1-PARAMS.keepDays); }
    h.at = Date.now();
    // Outside workouts (cricket, football, runs...) from other apps and watches, last 14 days. A failed read keeps
    // the last list; workouts this app saved are dropped (js/outside.js).
    if (outside) { const raw = await readOutsideWorkouts(14); if (raw) ctx.S.outside = outsideNormalise(raw, { saved: ctx.S.healthSaved || [] }); }
    await importScaleWeights();
    ctx.persist(); ctx.onChange?.(); renderHealthCard();
    queueFoodSync(0);
  } finally { busy = false; }
}

async function connect() {
  const p = platform(), types = typesFor(p), h = H(), extra = p === 'ios' ? [...WORKOUT_TYPES, ...OUTSIDE_TYPES] : [];
  delete h.off; // Connect is the person's explicit choice to read again
  const r = await askHealth([...types, ...extra]);
  if (r.ok) { for (const t of [...types, ...extra]) h.asked[t] = true; if (r.granted) h.granted = r.granted; }
  if (p === 'ios' && (await askSaveWorkouts()).ok) h.asked.saveWorkout = true;
  else h.status = r.status;
  ctx.persist(); await refreshHealth(true); renderHealthCard();
}

/**
 * Sign-up (23 Dec 2026, QK: one Apple Health step, not one per device). One optional tap: Apple's own sheet for the
 * readings the app uses, plus reading scale weight so sign-up can offer it. Asks for nothing to be written. The read
 * is not waited for, so sign-up never hangs on it. Returns { ok, kg } where kg is the latest scale weigh-in, if any.
 */
export async function connectAtSignup() {
  const p = platform(); if (!p || !ctx) return { ok: false, status: 'web' };
  const types = typesFor(p), extra = p === 'ios' ? [...WORKOUT_TYPES, ...OUTSIDE_TYPES] : [], h = H();
  delete h.off;
  const r = await askHealth([...types, ...extra, ...(p === 'ios' ? [HS.WEIGHT_TYPE] : [])]);
  if (!r.ok) { h.status = r.status; ctx.persist(); return { ok: false, status: r.status }; }
  for (const t of [...types, ...extra]) h.asked[t] = true; if (r.granted) h.granted = r.granted;
  ctx.persist();
  refreshHealth(true).then(() => renderHealthCard()).catch(() => {});
  let kg = null;
  if (p === 'ios') { const list = await HS.readWeights({ today: dayKey(Date.now()) }); if (list?.length) kg = list[list.length - 1].kg; }
  return { ok: true, kg };
}

/** Settings card body. */
export function healthCardHTML(S, now = Date.now()) {
  const p = platform(), h = S.health || {}, today = dayKey(now);
  const head = `<p class="muted small" style="margin:0">${p ? `Reads what your band, ring or watch (WHOOP, Oura, Fitbit, Garmin, Apple Watch and others) writes to ${storeName(p)}. It stays on this phone and is not sent to your coach.` : 'In the iPhone and Android app, this reads what your band, ring or watch writes to Apple Health or Health Connect. A website can\'t.'}</p>`;
  const rows = typesFor(p || 'ios').map(t => {
    const st = typeStatus(t, { p, asked: h.asked || {}, granted: h.granted, health: h.data || {}, today }), last = lastReadings(h.data || {})[t];
    const help = [statusHelp(t, st, p), last ? `Last reading ${TYPES[t].show && last.value != null ? `${last.value} ${TYPES[t].unit === '%' ? '%' : TYPES[t].unit}, ` : ''}${new Date(last.day + 'T12:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}${last.source ? ` from ${last.source}` : ''}${last.sources.length > 1 ? ` (also ${last.sources.filter(x => x !== last.source).join(', ')}: each has its own normal)` : ''}.` : ''].filter(Boolean).join(' ');
    return `<div class="hrow" data-htype="${t}"><div><b>${esc(TYPES[t].label)}</b>${help ? `<span class="muted small" style="display:block">${esc(help)}</span>` : ''}</div><span class="chip hstatus ${st}" data-status="${st}">${STATUS_LABEL[st]}</span></div>`;
  }).join('');
  const what = '<p class="muted small" style="margin:0">Resting heart rate and HRV are compared with your own normal (after 14 nights). If they are clearly off, Today says "go lighter" and tells you why. Sleep fills in your hours if you didn\'t type them. If your wrist temperature at night and your resting heart rate are both clearly above your normal, Today suggests a rest day, as you may be getting ill. Breathing rate is shown only.</p>';
  const btns = p ? `<div class="btn-row"><button type="button" class="ghost" id="healthConnect">${Object.keys(h.asked || {}).length || h.granted?.length ? 'Choose what to share' : `Connect ${storeName(p)}`}</button><button type="button" class="ghost" id="healthSync">Read again</button></div>` : '';
  const err = h.status && h.status !== 'ok' ? `<p class="muted small" style="margin:0" id="healthErr">${esc(h.status === 'unavailable' ? (p === 'android' ? 'This phone needs the Health Connect app from the Play Store.' : 'Apple Health isn\'t available on this device.') : 'Couldn\'t read just now. It tries again next time you open the app.')}</p>` : '';
  const when = h.at ? `<p class="muted small" style="margin:0" id="healthLast">Last read: ${new Date(h.at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}${h.status && h.status !== 'ok' ? ' (that read did not work)' : ''}.</p>` : '';
  const forget = (Object.keys(h.data || {}).some(k => Object.values(h.data[k] || {}).some(v => v && typeof v === 'object' ? Object.keys(v).length : v != null)) || Object.values(h.asked || {}).some(Boolean) || (S.outside || []).length) ? `<button type="button" class="linkbtn" id="healthForget">Disconnect and delete what this app copied from Health</button><p class="muted small" style="margin:0" id="healthForgetScope">Deletes the readings, outside workouts and scale weigh-ins copied into this app, and stops reading. What you typed in yourself stays. Nothing is deleted from ${p === 'android' ? 'Health Connect' : 'Apple Health'}.</p><p class="muted small" style="margin:0">To stop sharing, turn it off in ${p === 'android' ? 'Health Connect → App permissions' : 'Settings → Health → Data Access & Devices → Shred by QK'}. The app then keeps nothing new.</p>` : '';
  return head + when + `<div class="stack" style="gap:8px">${rows}</div>` + what + btns + err + forget + syncHTML(S);
}

/**
 * Weight and food in Apple Health (js/healthsync.js): iPhone only, each one asked for only when it is turned on here.
 * Hidden on the website and on Android.
 */
export function syncHTML(S, ios = HS.canSyncHealth()) {
  if (!ios) return '';
  const h = S.health || {}, w = h.weight || {}, f = h.food || {};
  const wNote = w.on ? (w.write === false ? 'On. Reading from your scale; saving your weigh-ins is turned off in Apple Health (Settings → Health → Data Access & Devices → Shred by QK).' : 'On. Weigh-ins from your scale come in by themselves, marked "from Apple Health", and you can change them. Weigh-ins you type are saved to Apple Health.')
    : 'Weigh-ins from a smart scale fill your weekly check-in by themselves. Weigh-ins you type here are saved to Apple Health.';
  const fNote = f.on ? (f.write === false ? 'Saving food is turned off in Apple Health (Settings → Health → Data Access & Devices → Shred by QK).' : `On since ${new Date(f.since || Date.now()).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}. Each meal's calories, protein, carbs and fat go to Apple Health. Change or delete a meal here and it changes there too.`)
    : 'Save each meal\'s calories, protein, carbs and fat to Apple Health, from today on.';
  const row = (id, title, note, on) => `<div class="hrow" data-hsync="${id}"><div><b>${title}</b><span class="muted small" style="display:block">${esc(note)}</span></div><button type="button" class="ghost" data-hsync-toggle="${id}" aria-pressed="${!!on}">${on ? 'Turn off' : 'Turn on'}</button></div>`;
  return `<span class="eyebrow" style="margin-top:6px">Weight and food</span><div class="stack" style="gap:8px">${row('weight', 'Weight', wNote, w.on)}${row('food', 'Food', fNote, f.on)}</div>`;
}

/** Scale weigh-ins from Apple Health into the food log's weigh-ins (S.food.weights). */
async function importScaleWeights() {
  const h = H(); if (!h.weight?.on || !HS.canSyncHealth()) return 0;
  const list = await HS.readWeights({ today: dayKey(Date.now()) }); if (!list) return 0;
  const f = (ctx.S.food ||= {}), ws = (f.weights ||= []), added = HS.importWeights(ws, list, (h.weight.seen ||= []));
  if (added.length) {
    const last = ws[ws.length - 1]; if (last?.kg) (ctx.S.profile ||= {}).weightKg = last.kg;
    globalThis.dispatchEvent?.(new CustomEvent('shred:weights'));
  }
  // Body fat and lean mass from the same scale (2026-12-11): kept as read, for Longevity → Body composition.
  const body = await HS.readBody({ today: dayKey(Date.now()) });
  if (body) ctx.S.healthBody = { fat: body.fat.slice(-200), lean: body.lean.slice(-200), at: Date.now() };
  return added.length;
}

/** A weigh-in typed in the app: save it to Apple Health when weight is on (Apple refuses if writing isn't allowed). */
export async function saveTypedWeight(kg, at = Date.now()) {
  if (!ctx || !H().weight?.on) return false;
  return HS.saveWeight(kg, at);
}

/** Food to Apple Health, a moment after the log changes (called from persist; cheap when food saving is off). */
let foodT = 0, foodBusy = false;
export function queueFoodSync(ms = 1500) {
  if (!ctx || !H().food?.on || !HS.canSyncHealth()) return;
  clearTimeout(foodT);
  foodT = setTimeout(async () => {
    if (foodBusy) return queueFoodSync(ms || 1500);
    foodBusy = true;
    try { const r = await HS.syncFood(ctx.S.food?.log || [], H().food); if (r.saved || r.removed) ctx.persist(); if (r.status === 'permission') { H().food.write = false; renderHealthCard(); } }
    finally { foodBusy = false; }
  }, ms);
}

async function toggleSync(id) {
  const h = H(), cur = h[id] || {};
  if (cur.on) { h[id] = { ...cur, on: false }; ctx.persist(); renderHealthCard(); ctx.toast?.(id === 'food' ? 'Food is no longer saved to Apple Health. What is there already stays; delete it in the Health app if you want.' : 'Weight is no longer read from or saved to Apple Health.'); return; }
  const r = id === 'food' ? await HS.askFood() : await HS.askWeight();
  if (!r.ok) { ctx.toast?.('Apple Health didn\'t open. Try again in a moment.'); return; }
  const types = id === 'food' ? HS.FOOD_TYPES : [HS.WEIGHT_TYPE], st = await HS.writeStatus(types);
  const write = Object.keys(st).length ? types.some(t => st[t] === 'authorized') : null;
  if (id === 'food') h.food = { ...cur, on: true, since: new Date(new Date().setHours(0, 0, 0, 0)).getTime(), synced: cur.synced || {}, write };
  else { h.weight = { ...cur, on: true, write, seen: cur.seen || [] }; h.asked[HS.WEIGHT_TYPE] = true; }
  ctx.persist(); renderHealthCard();
  if (id === 'weight') { if (await importScaleWeights()) ctx.persist(); }
  else queueFoodSync(0);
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
    if (e.target.closest?.('#healthSync')) { refreshHealth(true); return; }
    const fg = e.target.closest?.('#healthForget');
    if (fg) { // two taps: deleting is not undoable
      if (!fg.dataset.armed) { fg.dataset.armed = '1'; fg.textContent = 'Tap again to disconnect and delete the copies. This cannot be undone.'; return; }
      forgetHealth(ctx.S); ctx.persist(); ctx.onChange?.(); renderHealthCard();
      ctx.toast?.(FORGET_TEXT); return;
    }
    const ts = e.target.closest?.('[data-hsync-toggle]'); if (ts) toggleSync(ts.dataset.hsyncToggle);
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
