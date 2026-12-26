import { alertsHTML } from './bloodalerts-ui.js';
import { visibleTests } from './fitnessage.js';
// Longevity overview (QK 2026-12-10): "Know your biology" tiles (js/biology.js) and "Your picture" (js/picture-ui.js).
// The bloods screen is js/bloods-ui.js. The old "Your checks" card (push-ups, waist, pulse, grip...) is gone from here;
// its saved results (S.longevity.tests) stay, and inputs() below still reads them for the Healthspan score maths.
import * as L from './longevity.js';
import { activityGate } from './activity-gate.js'; // the one activity decision (twin brief 10, 25 Dec 2026)
import * as DIN from './daily-inputs.js';
import * as PU from './picture-ui.js';
import * as BIO from './biology.js';
import * as LH from './lghome.js'; // Your next step, What changed, Your health records (15 Dec 2026)
import { initBloods, renderBloods } from './bloods-ui.js';
import { initFamily, renderFamily } from './family-ui.js';
import * as GG from './gutguide.js';
import { syncBpUrgent } from './lg-model.js';
import { migrateAtStart, currentFit } from './lg-history.js';
import { lgModel } from './lg-model.js';
import { leadAction, withPrivateFit } from './lg-lead.js'; // 26 Dec 2026: one leading action for the whole page
import { status as physStatus } from './lg-physical.js';
import { lgOn, renderLgFour, openView, viewOpen, callsHTML } from './lg-ui.js'; // QK Longevity preview: four results (21 Dec 2026, default off) // Gut health row (18 Dec 2026)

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
/** "What matters most for you" (js/longevity.js weakestLever): adapts to the lowest of the five levers with data. */
function leverHTML(S) {
  // 25 Dec 2026 (twin brief 10): the lever asks the one activity gate. Before, only a blood-result hold counted, so a
  // member told not to exercise (chest pain, fainting or breathlessness when active) was still shown "one session a
  // week that leaves you breathing hard". A gate that cannot be read counts as closed.
  let w, g; try { g = (() => { try { return activityGate(S, { now: Date.now() }); } catch { return { exercise: false, steps: false, text: '' }; } })();
    const hold = (S.bloodPlan?.holdUntil || 0) > Date.now() || g.exercise === false; w = L.weakestLever(inputs(S), { hold, noSteps: g.steps === false }); } catch { return ''; }
  // 26 Dec 2026: folded, so the page asks for one thing at a time (Longevity brief, section 05). Same words inside.
  return `<details class="card stack" id="lgLever" data-lever="${w.lever ? w.lever.id : ''}"><summary><b>What matters most over time</b></summary>
    ${w.lever ? `<b id="lgLeverName">${esc(w.lever.label)}${w.lever.value ? `: ${esc(w.lever.value)}` : ''}</b><p class="small" style="margin:0">${esc(w.lever.text)}</p>` : ''}
    <p class="muted small" style="margin:0" id="lgLeverWhy">${esc(w.why)}</p>${g.text && g.exercise === false ? `<p class="small" style="margin:0" id="lgLeverGate">${esc(g.text)}</p>` : ''}
    ${w.unknown.length ? `<p class="muted small" style="margin:0" id="lgLeverUnknown">Not measured yet: ${w.unknown.map(u => `${esc(u.label.toLowerCase())} (${esc(u.need.replace(/\.$/, '').toLowerCase())})`).join('; ')}.</p>` : ''}
    <details class="small"><summary class="linkbtn small">Where this comes from</summary><ul class="sk-list">${w.all.map(l => `<li class="small muted"><b>${esc(l.label)}</b>: ${esc(l.source)}</li>`).join('')}</ul><p class="muted small" style="margin:4px 0 0">${esc(L.LEVER_NOTE)}</p></details></details>`;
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
    const b = e.target.closest('[data-lgdefer]'); if (!b) return;
    const lg = (X.S.longevity ||= {}); (lg.deferred ||= {})[b.dataset.lgdefer] = Date.now() + LH.DEFER_DAYS * 864e5;
    X.persist?.(); renderLongevity(); document.getElementById('lgNextBtn')?.focus({ preventScroll: true });
  });
}
export { renderBloods, renderFamily };

const tileHTML = t => {
  // An information row (Genes, 23 Dec 2026): a button to its guide; no value, no "not checked yet", no arrow.
  if (t.info) return `<button type="button" class="card bio-tile bio-info" data-go="${t.go}" data-bio="${t.id}"><span class="bio-top"><b>${esc(t.title)}</b></span><span class="muted small bio-sub">${esc(t.sub)}</span></button>`;
  const a = t.dir ? BIO.ARROWS[t.dir] : null;
  const inner = `<span class="bio-top"><b>${esc(t.title)}</b>${a ? `<span class="bio-arrow" aria-label="${a[1]}">${a[0]}</span>` : ''}</span>
    ${t.soon ? '<span class="bio-val muted">Coming soon</span>' : t.value != null ? `<span class="bio-val"><span class="num">${esc(t.value)}</span> <span class="small">${esc(t.unit)}</span></span>` : '<span class="bio-val muted small">Not checked yet</span>'}
    <span class="muted small bio-sub${t.look ? ' look' : ''}">${esc(t.soon ? t.sub : t.value == null ? 'Tap to start' : [t.sub, BIO.ago(t.at)].filter(Boolean).join(' · '))}</span>`;
  return t.soon ? `<div class="card bio-tile soon" data-bio="${t.id}" aria-disabled="true">${inner}</div>`
    : `<button type="button" class="card bio-tile" data-go="${t.go}" data-bio="${t.id}">${inner}</button>`;
};

// One record row: a labelled button to its screen, with the latest value, its note and when it was checked.
const recordHTML = r => `<button type="button" class="card bio-row${r.bio ? ' bio-tile' : ''}" data-go="${r.go}"${r.bio ? ` data-bio="${r.bio}"` : ` data-rec="${r.id}"`}>
    <span class="bio-top"><b>${esc(r.label)}</b>${r.look ? '<span class="small bio-look">Worth a look</span>' : ''}</span>
    <span class="muted small">${esc([r.value, r.sub, r.when].filter(Boolean).join(' · ') || 'Open')}</span><span class="chev" aria-hidden="true">›</span></button>`;

/** Gut health row: this week's plants and fermented days, opening the gut guide (js/gutguide-ui.js via app.js). */
function gutRow(S) {
  if (!GG.GUIDE_FLAGS.gutGuide) return '';
  const w = GG.week(S);
  return `<button type="button" class="card bio-row" id="lgGut" data-gut="open"><span class="bio-top"><b>Gut health</b></span>
    <span class="muted small">${w.count} of ${w.goal} plants this week · fermented food on ${w.fermentDays.length} day${w.fermentDays.length === 1 ? '' : 's'}</span><span class="chev" aria-hidden="true">›</span></button>`;
}

/** One Gut entry (journey brief "Gut and digestion", 19 Dec 2026). There were two rows: "Gut and digestion" (the symptom
 *  notes, js/gut-ui.js) and "Gut health" (the food guide). Now one card with the two things to do: Log a symptom, or
 *  Review food patterns (this week's plants and fermented days, from real meals only). */
function gutCard(S, r) {
  const w = GG.GUIDE_FLAGS.gutGuide ? GG.week(S) : null;
  const plants = w ? `${w.count} of ${w.goal} plants this week · fermented food on ${w.fermentDays.length} day${w.fermentDays.length === 1 ? '' : 's'}` : '';
  return `<div class="card bio-row lg-gut stack" id="lgGutCard" data-rec="gut" role="group" aria-labelledby="lgGutTitle">
    <span class="bio-top"><b id="lgGutTitle">Gut health and digestion</b>${r.look ? '<span class="small bio-look">Worth a look</span>' : ''}</span>
    <span class="muted small">${esc([r.value, r.sub, r.when].filter(Boolean).join(' · ') || 'Private notes, no streaks')}</span>
    <div class="row lg-gut-btns"><button type="button" class="ghost" data-go="${r.go}" id="lgGutLog">Log a symptom</button>${w ? `<button type="button" class="ghost" id="lgGut" data-gut="open" aria-describedby="lgGutPlants">Review food patterns</button>` : ''}</div>
    ${w ? `<span class="muted small" id="lgGutPlants">${esc(plants)}</span>` : ''}</div>`;
}

const leadOf = (S, m) => { const now = Date.now(), tz = S.profile?.tz || Intl.DateTimeFormat().resolvedOptions().timeZone; return leadAction({ S, m: m || lgModel(S, { now, tz }), tiles: BIO.tiles(S), phys: physStatus(S, { now, tz }), now }); };
/** "Your next step": the one filled button of the page. Not drawn while a check is open, unless it is urgent. */
function nextHTML(ns) {
  if (!ns || (lgOn() && viewOpen() && ns.defer !== false)) return '';
  return `<div class="card stack" id="lgNext" data-kind="${ns.kind}"><span class="eyebrow">Your next step</span><b id="lgNextLine">${esc(ns.line)}</b>${ns.why ? `<p class="small muted" id="lgNextWhy" style="margin:0">${esc(ns.why)}</p>` : ''}
      ${ns.call ? `<b>${esc(ns.cta)}</b>${callsHTML(X.S)}` : ns.cta ? `<div class="row lg-next-btns"><button type="button" class="cta" id="lgNextBtn" ${ns.act ? `data-lgact="${esc(ns.act)}"` : `data-go="${esc(ns.go)}"`}>${esc(ns.cta)}</button>${ns.defer ? `<button type="button" class="linkbtn" id="lgNextLater" data-lgdefer="${esc(ns.id)}">Not now</button>` : ''}</div>` : ''}</div>`;
}
/** After a save inside the four results: only the card above them is drawn again, so nothing typed elsewhere is lost. */
function redrawNext() { const S = X.S, html = nextHTML(leadOf(S)), el = $('#lgNext'), host = $('#lgFourHost'); if (el) { if (html) el.outerHTML = html; else el.remove(); } else if (html && host) host.insertAdjacentHTML('beforebegin', html); }

export function renderLongevity() {
  const S = X.S;
  // Launch brief §06 (15 Dec 2026): one next step, at most two changes, then the records as labelled rows (js/lghome.js),
  // replacing the grid of equal tiles. The Genes item stays after Family history (QK, 13 Dec 2026: "bring it back").
  // 23 Dec 2026: it opens the Genes guide instead of being a dead end; still information only, never a value or a step.
  // 26 Dec 2026 (Longevity brief, section 05): with the four results on, one function picks the page's one leading action.
  const four = lgOn(), now = Date.now(), tz = S.profile?.tz || Intl.DateTimeFormat().resolvedOptions().timeZone;
  const tiles = four ? withPrivateFit(BIO.tiles(S), currentFit(S, { now, tz })) : BIO.tiles(S), ch = LH.whatChanged(tiles), rows = LH.records(tiles, S);
  const ns = four ? leadOf(S) : LH.startHere(tiles, { deferred: S.longevity?.deferred || {}, S });
  const genes = tiles.find(t => t.id === 'genes'), fam = rows.findIndex(r => r.id === 'family');
  const list = rows.map(r => (r.id === 'gut' ? gutCard(S, r) : recordHTML(r)));
  if (genes) list.splice(fam >= 0 ? fam + 1 : list.length, 0, tileHTML(genes));
  $('#lgBio').innerHTML = `<div id="lgAlerts">${alertsHTML(S, { where: 'longevity' })}</div>${nextHTML(ns)}
    <div class="card stack" id="lgChanged"><span class="eyebrow">What changed</span>
      ${ch.items.length ? ch.items.map(x => `<button type="button" class="lg-change" data-go="${x.go}" data-change="${x.id}"><span class="bio-top"><b>${esc(x.title)}: ${esc(x.word.toLowerCase())}</b>${BIO.ARROWS[x.dir] ? `<span class="bio-arrow" aria-hidden="true">${BIO.ARROWS[x.dir][0]}</span>` : ''}</span><span class="small">${esc([x.value, x.unit].filter(Boolean).join(' '))}</span><span class="muted small">${esc(x.period)} · latest ${esc(x.fresh.toLowerCase())} · ${esc(x.source)}</span></button>`).join('')
        : `<p class="muted small" style="margin:0" id="lgChangedMissing">${esc(ch.missing)}</p>`}</div>
    <h3 class="lg-sub">Your health records</h3>
    <div class="bio-grid lg-records">${list.join('')}${rows.some(r => r.id === 'gut') ? '' : gutRow(S)}</div>
    ${leverHTML(S)}
    <p class="muted small" style="margin:0">Patterns from your own readings. Not a diagnosis.</p>`;
  // QK Longevity preview (21 Dec 2026, LG_FLAGS.overview, default OFF): the four results, after the existing next step
  // (which carries any safety alert) and before the records. Off: nothing here runs and the screen is unchanged.
  if (four) {
    const host = document.createElement('div'); host.id = 'lgFourHost';
    const anchor = $('#lgNext') || $('#lgAlerts'); anchor.after(host);
    renderLgFour(host, { S, save: () => X.persist?.(), now: Date.now(), tz: S.profile?.tz, lead: m => leadOf(S, m), onDraw: redrawNext, camera: X.camera });
  }
  PU.renderPicture(S);
}
