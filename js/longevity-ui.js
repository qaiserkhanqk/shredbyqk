import { alertsHTML } from './bloodalerts-ui.js';
import { visibleTests } from './fitnessage.js';
// Longevity overview (QK 2026-12-10): "Know your biology" tiles (js/biology.js) and "Your picture" (js/picture-ui.js).
// The bloods screen is js/bloods-ui.js. The old "Your checks" card (push-ups, waist, pulse, grip...) is gone from here;
// its saved results (S.longevity.tests) stay, and inputs() below still reads them for the Healthspan score maths.
import * as L from './longevity.js';
import { activityGate } from './activity-gate.js'; // the one activity decision (twin brief 10, 25 Dec 2026)
import * as DIN from './daily-inputs.js';
import * as BIO from './biology.js';
import * as LH from './lghome.js'; // Your next step, What changed, Your health records (15 Dec 2026)
import { initBloods, renderBloods } from './bloods-ui.js';
import { initFamily, renderFamily } from './family-ui.js';
import * as GG from './gutguide.js';
import { syncBpUrgent } from './lg-model.js';
import { migrateAtStart, currentFit } from './lg-history.js';
import { lgModel } from './lg-model.js';
import { leadAction, withPrivateFit } from './lg-lead.js'; // 26 Dec 2026: one leading action for the whole page
import { status as physStatus, physOn } from './lg-physical.js';
import { stepGoal } from './evidence.js'; // the one step goal
import { sleepNeed } from './health.js'; // the one sleep-by-age line
import { lgOn, renderLgFour, openView, viewOpen, callsHTML, hiddenHTML, showResult } from './lg-ui.js'; // QK Longevity preview: four results (21 Dec 2026, default off) // Gut health row (18 Dec 2026)

let X = null;
const $ = q => document.querySelector(q);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const DAY = 864e5;

/** Everything the score uses, from what the app already knows plus the tests logged here. */
export function inputs(S, now = Date.now()) {
  const p = S.profile || {}, t = S.longevity?.tests || [], v = id => L.latest(t, id, now)?.value ?? null;
  const fa = visibleTests(S,now).at(-1);
  const days = new Set((S.sessions || []).filter(x => !x.demo && now - x.at <= 28 * DAY).map(x => new Date(x.at).toDateString()));
  const steps = Object.entries(S.food?.steps || {}).filter(([k, n]) => now - new Date(k).getTime() <= 14 * DAY && +n > 0).map(([, n]) => +n);
  const sleep = (S.readiness || []).filter(r => now - r.at <= 14 * DAY && r.sleepQ).map(r => r.sleepQ);
  const pulse = v('restHr') ?? (S.vitals || []).filter(x => x.bpm && now - x.at <= 30 * DAY).slice(-1)[0]?.bpm ?? null;
  return { age: +p.age || null, sex: p.sex, heightCm: +p.heightCm || null, fitnessAge: fa ? fa.fitnessAge : null, pushups: v('pushups'),
    strengthPerWeek: (S.sessions || []).some(x => !x.demo) ? days.size / 4 : null, srt: v('srt'), oneLeg: v('oneLeg'),
    steps: steps.length >= 3 ? steps.reduce((a, b) => a + b, 0) / steps.length : null, waist: v('waist'), restHr: pulse, sleepQ: sleep.length >= 3 ? sleep.reduce((a, b) => a + b, 0) / sleep.length : null, grip: v('grip'), ...sleepSpread(S, now) };
}

/** Night-to-night variation in logged sleep hours over the last 14 days (standard deviation, minutes): the app's
 *  stand-in for sleep regularity. Fewer than 7 nights → unknown. One entry per night (the latest). */
export function sleepSpread(S, now = Date.now()) {
  // 20 Dec 2026 (QK decision D): one figure per wake day from the shared resolver (recorded nights preferred, an explicit
  // correction wins, never added); before, morning-card hours only. Same 14-day window and 16 h ceiling.
  const h = DIN.sleepRecent(S, { now, days: 14 }).rows.map(x => x.h).filter(v => v <= 16); if (h.length < L.SLEEP_SD.minNights) return { sleepSdMin: null, sleepNights: h.length };
  const m = h.reduce((a, b) => a + b, 0) / h.length;
  return { sleepSdMin: Math.round(Math.sqrt(h.reduce((a, b) => a + (b - m) ** 2, 0) / (h.length - 1)) * 60), sleepNights: h.length };
}
/** "This week": up to three bars from what is already logged, against the goals the app already uses (QK, 26 Dec 2026:
 *  rings and bars, nothing extra). Nothing logged: no bar, never a zero that was not measured. Steps follow the one
 *  activity decision: while it closes steps there is no step goal to aim for. */
export function weekBars(S, now = Date.now()) {
  const out = [], bar = (id, label, have, goal, text, go) => out.push({ id, label, pct: Math.max(0, Math.min(100, Math.round(have / goal * 100))), text, go });
  let steps = false; try { steps = activityGate(S, { now }).steps !== false; } catch { /* cannot be read: closed */ }
  const g = stepGoal(S), avg = inputs(S, now).steps; if (steps && g.eligible && avg != null) bar('steps', 'Steps', avg, g.goal, Math.round(avg).toLocaleString('en-GB'), 'progress');
  const n = sleepNeed(S.profile?.age, { minor: S.profile?.ageBand === 'under18' }), sl = DIN.sleepRecent(S, { now, days: 7 }); if (sl.n >= 3) bar('sleep', 'Sleep', sl.avg, n.minH, `${(Math.round(sl.avg * 10) / 10)} h`, 'sleep');
  if (GG.GUIDE_FLAGS.gutGuide) { const w = GG.week(S, { now }); if (w.count) bar('plants', 'Plants', w.count, w.goal, `${w.count} of ${w.goal}`, null); }
  return out;
}
function barsHTML(S) {
  const xs = weekBars(S); if (!xs.length) return '';
  return `<div class="card stack" id="lgBars"><span class="eyebrow">This week</span>${xs.map(b => `<button type="button" class="lg-bar" data-lgbar="${b.id}" ${b.go ? `data-go="${b.go}"` : 'data-gut="open"'}><span class="lg-bar-top"><b>${esc(b.label)}</b><span class="num">${esc(b.text)}</span></span><span class="lg-bar-track" aria-hidden="true"><i style="width:${b.pct}%"></i></span></button>`).join('')}</div>`;
}

/** 26 Dec 2026: see js/lg-history.js migrateAtStart. Repeatable; a phone that cannot save keeps what it had. */
export const migrateLongevity = (S, save, stored) => { const r = migrateAtStart(S, save, { now: Date.now(), stored }); if (!r.ok) console.warn('longevity history: not moved yet'); return r; };
/** 25 Dec 2026 (Digital Twin brief): re-read the blood pressure safety record once at start. True when it wrote
 *  anything. The reading stays inside Longevity; this file only passes the call on (it reads no safety state itself). */
export function syncUrgentAtStart(S, now = Date.now()) {
  const before = JSON.stringify(S);
  try { syncBpUrgent(S, { now, tz: S?.profile?.tz || Intl.DateTimeFormat().resolvedOptions().timeZone }); } catch (e) { console.warn('bp sync', e); }
  return JSON.stringify(S) !== before;
}
export function initLongevity(x) {
  X = x; initBloods(x); initFamily(x);
  // "Not now" on Your next step (15 Dec 2026): hides that step for a few days; a reading worth a look can't be put off.
  document.getElementById('lgBio')?.addEventListener('click', e => {
    const go = e.target.closest('[data-lgact]'); if (go) { openView(go.dataset.lgact); renderLongevity(); const h = document.querySelector('#lgFour h2, #lg4Bp'); h?.setAttribute('tabindex', '-1'); h?.focus({ preventScroll: true }); document.getElementById('lgFour')?.scrollIntoView({ block: 'start' }); return; }
    const sh = e.target.closest('[data-lg4show]'); if (sh) { showResult(X.S, sh.dataset.lg4show); X.persist?.(); renderLongevity(); return; }
    const b = e.target.closest('[data-lgdefer]'); if (!b) return;
    const lg = (X.S.longevity ||= {}); (lg.deferred ||= {})[b.dataset.lgdefer] = Date.now() + LH.DEFER_DAYS * 864e5;
    X.persist?.(); renderLongevity(); document.getElementById('lgNextBtn')?.focus({ preventScroll: true });
  });
}
export { renderBloods, renderFamily };

/** Every check in one closed list: a name, its last value when there is one, and "Worth a look" when something is. */
const recordHTML = r => `<button type="button" class="card bio-row${r.bio ? ' bio-tile' : ''}" ${r.act ? `data-lgact="${r.act}"` : `data-go="${r.go}"`}${r.bio ? ` data-bio="${r.bio}"` : ` data-rec="${r.id}"`}>
    <span class="bio-top"><b>${esc(r.label)}</b>${r.look ? '<span class="small bio-look">Worth a look</span>' : ''}</span>
    ${r.value ? `<span class="muted small">${esc(r.value)}</span>` : ''}<span class="chev" aria-hidden="true">›</span></button>`;
// The list stays as the member left it while the page is redrawn. qk_unfold: the browser tests' switch for folds (js/ux-fold.js).
let allOpen = (() => { try { return localStorage.getItem('qk_unfold') === '1' || localStorage.getItem('qk_openfolds') === '1'; } catch { return false; } })();
function allHTML(S, tiles, four) {
  const genes = tiles.find(t => t.id === 'genes'), rows = LH.records(tiles, S).filter(r => !(four && r.id === 'fitage')); // Fitness Age is a ring above
  const h = rows.findIndex(r => r.id === 'hair'); if (h >= 0) rows.splice(h + 1, 0, { id: 'skinhair', bio: null, label: 'Skin and hair notes', go: 'skinhair' });
  if (genes) { const f = rows.findIndex(r => r.id === 'family'); rows.splice(f >= 0 ? f + 1 : rows.length, 0, { id: 'genes', bio: 'genes', label: genes.title, go: genes.go }); }
  if (four && physOn()) rows.push({ id: 'phys', bio: null, label: 'Physical check', act: 'phys' });
  return `<details class="card" id="lgAll"${allOpen ? ' open' : ''}><summary><b>All checks</b>${rows.some(r => r.look) ? '<span class="small bio-look">Worth a look</span>' : ''}</summary><div class="bio-grid lg-records">${rows.map(recordHTML).join('')}${four ? hiddenHTML(S) : ''}</div></details>`;
}

const leadOf = (S, m) => { const now = Date.now(), tz = S.profile?.tz || Intl.DateTimeFormat().resolvedOptions().timeZone; return leadAction({ S, m: m || lgModel(S, { now, tz }), tiles: BIO.tiles(S), phys: physStatus(S, { now, tz }), now }); };
/** The next step: one line and one button. A reason only when something needs attention. Nothing to do: no card. */
function nextHTML(ns) {
  if (!ns || !ns.cta || (lgOn() && viewOpen() && ns.defer !== false)) return '';
  const why = ns.defer === false ? ns.why : '';
  return `<div class="card stack" id="lgNext" data-kind="${ns.kind}"><b id="lgNextLine">${esc(ns.line)}</b>${why ? `<p class="small muted" id="lgNextWhy" style="margin:0">${esc(why)}</p>` : ''}
      ${ns.call ? `<b>${esc(ns.cta)}</b>${callsHTML(X.S)}` : `<div class="row lg-next-btns"><button type="button" class="cta" id="lgNextBtn" ${ns.act ? `data-lgact="${esc(ns.act)}"` : `data-go="${esc(ns.go)}"`}>${esc(ns.cta)}</button>${ns.defer ? `<button type="button" class="linkbtn" id="lgNextLater" data-lgdefer="${esc(ns.id)}">Not now</button>` : ''}</div>`}</div>`;
}
/** After a save inside the four results: only the card above them is drawn again, so nothing typed elsewhere is lost. */
function redrawNext() { const S = X.S, html = nextHTML(leadOf(S)), el = $('#lgNext'), host = $('#lgFourHost'); if (el) { if (html) el.outerHTML = html; else el.remove(); } else if (html && host) host.insertAdjacentHTML('beforebegin', html); }

/** 26 Dec 2026 (QK: "extremely simple, rings and bars, no extra anything"): safety alerts when there are any, one next
 *  step, four rings, this week's bars, and every check behind one row. What came off the page and why:
 *  docs/longevity/simple-screen-2026-12-26.md. */
export function renderLongevity() {
  const S = X.S, four = lgOn(), now = Date.now(), tz = S.profile?.tz || Intl.DateTimeFormat().resolvedOptions().timeZone;
  const tiles = four ? withPrivateFit(BIO.tiles(S), currentFit(S, { now, tz })) : BIO.tiles(S);
  const ns = four ? leadOf(S) : LH.startHere(tiles, { deferred: S.longevity?.deferred || {}, S });
  $('#lgBio').innerHTML = `<div id="lgAlerts">${alertsHTML(S, { where: 'longevity' })}</div>${nextHTML(ns)}${barsHTML(S)}${allHTML(S, tiles, four)}
    <p class="muted small" id="lgNote" style="margin:0">Estimates, not a diagnosis.</p>`;
  $('#lgAll').addEventListener('toggle', e => { allOpen = e.target.open; });
  if (four) {
    const host = document.createElement('div'); host.id = 'lgFourHost';
    const anchor = $('#lgNext') || $('#lgAlerts'); anchor.after(host);
    renderLgFour(host, { S, save: () => X.persist?.(), now: Date.now(), tz: S.profile?.tz, lead: m => leadOf(S, m), onDraw: redrawNext, camera: X.camera });
  }
}
