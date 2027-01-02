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
import { syncBpUrgent } from './lg-model.js';
import { migrateAtStart, currentFit } from './lg-history.js';
import { lgModel } from './lg-model.js';
import { ownCycleData } from './cycle/visibility.js'; import { readFlags } from './cycle/flags.js'; // 28 Dec 2026: her own Cycle stays in view
import { leadAction, withPrivateFit } from './lg-lead.js'; // 26 Dec 2026: one leading action for the whole page
import { allowed as oneScanAllowed } from './onescan.js'; import { readProtoFlags } from './proto-flags.js'; // 31 Dec 2026: the "Full scan" button
import { simple } from './steps.js'; import { ringSvg } from './scoreview.js'; // 1 Jan 2027: a ring on every tile
import { status as physStatus, physOn } from './lg-physical.js';
import { lgOn, extraTiles, renderLgFour, openView, viewOpen, callsHTML, hiddenHTML, showResult, homeRings, tabTapped } from './lg-ui.js'; // QK Longevity preview: four results (21 Dec 2026, default off) // Gut health row (18 Dec 2026)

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
/** Home's rings (js/scoreview.js): null while the four results are switched off. A tap opens the result here. */
export const ringsForHome = S => (lgOn() ? homeRings(S) : null);
export { tabTapped };
export const openFromHome = key => openView(key, { home: true });

/* The assessments, as a longevity clinic lists them (QK, 26 Dec 2026: "skin, hair, gut... listed on top, because that is what
   makes longevity"). One tile each: a picture, a name, and the last value or "Worth a look" when there is one. */
const TILE = { // record id (js/lghome.js) or our own → short name, picture
  bloods: ['Blood', '<path d="M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z"/>'],
  sleep: ['Heart', '<path d="M12 20S4 15 4 9a4 4 0 0 1 8-1 4 4 0 0 1 8 1c0 6-8 11-8 11z"/>'],
  skin: ['Skin', '<circle cx="12" cy="12" r="8"/><path d="M9 10h.01M15 10h.01M9 15c2 1.5 4 1.5 6 0"/>'],
  hair: ['Hair', '<path d="M6 20V11a6 6 0 0 1 12 0v9M10 20v-8M14 20v-8"/>'],
  gut: ['Gut', '<path d="M9 3v4c0 3-4 3-4 7a6 6 0 0 0 12 0c0-3-3-3-3-6 0-2 4-2 4 1"/>'],
  braincheck: ['Brain', '<path d="M12 5a3 3 0 0 0-6 1 3 3 0 0 0-1 6 3 3 0 0 0 3 6 3 3 0 0 0 4 0 3 3 0 0 0 4 0 3 3 0 0 0 3-6 3 3 0 0 0-1-6 3 3 0 0 0-6-1zM12 5v13"/>'],
  fit: ['Fitness', '<path d="M3 12h4l3-7 4 14 3-7h4"/>'],
  met: ['Metabolic', '<circle cx="12" cy="13" r="8"/><path d="M12 13l3-4M8 3h8"/>'],
  phys: ['Movement', '<circle cx="13" cy="4" r="2"/><path d="M12 8l-3 5 4 2v6M12 8l4 3M9 13l-3 6"/>'],
  body: ['Body', '<circle cx="12" cy="4" r="2"/><path d="M7 9h10M12 7v7M12 14l-3 7M12 14l3 7"/>'],
  senses: ['Eyes, ears, mouth', '<path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6-10-6-10-6z"/><circle cx="12" cy="12" r="2.5"/>'],
  family: ['Family', '<circle cx="8" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M2 20c0-4 3-6 6-6s6 2 6 6M15 14c4 0 6 2 6 5"/>'],
  genes: ['Genes', '<path d="M7 3c0 6 10 6 10 12v6M17 3c0 6-10 6-10 12v6M8 6h8M8 18h8"/>'],
  cycle: ['Cycle', '<circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 8 8"/>'],
  posture: ['Posture', '<circle cx="12" cy="4" r="2"/><path d="M12 7v8M8 10h8M12 15l-2 6M12 15l2 6"/>'],
  onescan: ['Full scan', '<path d="M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4"/><circle cx="12" cy="9" r="2"/><path d="M8 17c0-3 2-4 4-4s4 1 4 4"/>'],
  organs: ['Organs', '<path d="M12 4c-5 0-8 3-8 7 0 3 2 5 5 5 2 0 3-1 5-1 3 0 6-2 6-5 0-4-4-6-8-6z"/><path d="M9 16v4"/>'], // 27 Dec 2026: saved blood results by organ (js/organ-results.js)
  six: ['Six months', '<path d="M4 20V5M4 6h11l-2 3 2 3H4M8 20h12"/>'], // 27 Dec 2026: the six-month plan (js/lg-six.js)
};
const ORDER = Object.keys(TILE);
const oneScanOn = S => { try { return oneScanAllowed(S, readProtoFlags().oneScan); } catch { return false; } };
const tracks = () => { try { return !!readFlags().cycleTracking; } catch { return false; } };
const MAIN = ['bloods', 'sleep', 'skin', 'hair', 'gut', 'braincheck', 'fit', 'met', 'phys'];
let moreOpen = false; globalThis.document?.addEventListener('toggle', e => { if (e.target.id === 'lgMore' && e.target.isConnected) moreOpen = e.target.open; }, true);
const openAllLg = () => { try { return ['qk_unfold', 'qk_openfolds'].some(k => localStorage.getItem(k) === '1'); } catch { return false; } };
/** Every assessment, in the order above. The private four open here (act); the rest open their own screen (go). */
export function assessments(S, tiles, four) {
  const rows = LH.records(tiles, S, { cycleTracking: tracks() }).filter(r => !(four && r.id === 'fitage')).map(r => (r.id === 'fitage' ? { ...r, id: 'fit' } : r)), genes = tiles.find(t => t.id === 'genes');
  if (genes) rows.push({ id: 'genes', bio: 'genes', label: genes.title, go: genes.go });
  if (four) { rows.push({ id: 'fit', label: 'Fitness', act: 'fit' }, { id: 'met', label: 'Metabolic health', act: 'met' }, ...extraTiles(S)); if (physOn()) rows.push({ id: 'phys', label: 'Movement: a short physical check', act: 'phys' }); }
  return rows.filter(r => TILE[r.id]).sort((a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id));
}
const assessHTML = r => { // A saved urgent eye or ear answer keeps its own reviewed words on the tile (js/lghome.js), never just "Worth a look".
  const [name, d] = TILE[r.id], hot = r.id === 'senses' && r.look && r.sub, sub = hot || (r.look ? 'Worth a look' : r.value || '');
  return `<button type="button" class="lg-as${r.look ? ' look' : ''}${hot ? ' hot' : ''}" ${r.act ? `data-lgact="${r.act}"` : `data-go="${r.go}"`}${r.bio ? ` data-bio="${r.bio}"` : ` data-rec="${r.id}"`} aria-label="${esc([r.label, sub].filter(Boolean).join('. '))}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg><b>${esc(name)}</b>${sub ? `<span class="small">${esc(sub)}</span>` : ''}</button>`; };

/* 1 Jan 2027 (QK: "make it simple", "scores at the start of the screen"): each tile is a ring. Full or part full: what has
   been measured (never "good health", as on Home). Empty: the two words say what fills it. One bright ring: the next one. */
const FILLS = { bloods: 'Add report', sleep: 'Measure', skin: 'Scan', hair: 'Scan', gut: '3 taps', braincheck: '1 minute', fit: 'Quick check', met: '5 checks', phys: 'Quick check',
  body: 'Measure', senses: 'Quick check', family: 'Add', genes: 'Guide', cycle: 'Open', organs: 'Results', six: 'Plan', onescan: 'Camera' };
export function tileRing(r, rings = []) {
  const own = rings.find(x => x.key === r.id);
  if (own && own.fill > 0 && !['!', '?', '+', '–'].includes(String(own.mid))) return { fill: own.fill, text: String(own.mid) };
  if (own?.parts?.some(p => p !== 'unknown')) { const n = own.parts.filter(p => p !== 'unknown').length, k = own.parts.filter(p => p === 'flagged').length; return { parts: own.parts, fill: n / 5, text: k ? `${k} flagged` : `${n} of 5` }; }
  return r.value ? { fill: 1, text: r.value.replace(/ resting pulse$/, '') } : { fill: 0, text: FILLS[r.id] || '' };
}
const ringTile = (r, rings, next) => {
  const [name, d] = TILE[r.id], hot = r.id === 'senses' && r.look && r.sub, q = tileRing(r, rings), sub = hot || (r.look ? 'Worth a look' : q.text);
  return `<button type="button" class="lg-as lg-rg${r.look ? ' look' : ''}${hot ? ' hot' : ''}${r.id === next ? ' next' : ''}" ${r.act ? `data-lgact="${r.act}"` : `data-go="${r.go}"`}${r.bio ? ` data-bio="${r.bio}"` : ` data-rec="${r.id}"`} aria-label="${esc([r.label, sub].filter(Boolean).join('. '))}"><span class="lg-ring">${ringSvg(q)}<svg class="lg-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg></span><b>${esc(name)}</b>${sub ? `<span class="small">${esc(sub)}</span>` : ''}</button>`; };

const leadOf = (S, m) => { const now = Date.now(), tz = S.profile?.tz || Intl.DateTimeFormat().resolvedOptions().timeZone; return leadAction({ S, m: m || lgModel(S, { now, tz }), tiles: BIO.tiles(S), phys: physStatus(S, { now, tz }), now }); };
/** The next step: one line and one button. A reason only when something needs attention. Nothing to do: no card. */
function nextHTML(ns) {
  if (!ns || !ns.cta || (lgOn() && viewOpen() && ns.defer !== false)) return '';
  const why = ns.defer === false ? ns.why : '';
  return `<div class="card stack" id="lgNext" data-kind="${ns.kind}"><b id="lgNextLine">${esc(ns.line)}</b>${why ? `<p class="small muted" id="lgNextWhy" style="margin:0">${esc(why)}</p>` : ''}
      ${ns.call ? `<b>${esc(ns.cta)}</b>${callsHTML(X.S)}` : `<div class="row lg-next-btns"><button type="button" class="cta" id="lgNextBtn" ${ns.act ? `data-lgact="${esc(ns.act)}"` : `data-go="${esc(ns.go)}"`}>${esc(ns.cta)}</button>${ns.defer ? `<button type="button" class="linkbtn" id="lgNextLater" data-lgdefer="${esc(ns.id)}">Not now</button>` : ''}</div>`}</div>`;
}
/** After a save inside the four results: only the card above them is drawn again, so nothing typed elsewhere is lost. */
function redrawNext() { if (simple() && !viewOpen()) return renderLongevity(); const S = X.S, html = nextHTML(leadOf(S)), el = $('#lgNext'), host = $('#lgFourHost'); if (el) { if (html) el.outerHTML = html; else el.remove(); } else if (html && host) host.insertAdjacentHTML('afterend', html); }

/** 26 Dec 2026 (QK): safety alerts when there are any, then the assessments, then at most one suggestion. Scores are on
 *  Home, steps in Training. What moved and why: docs/longevity/simple-screen-2026-12-26.md. */
export function renderLongevity() {
  if (globalThis.__qkLgView) { openView(globalThis.__qkLgView); globalThis.__qkLgView = null; } // opened from Review my body (js/twin/twin-ui.js)
  const S = X.S, four = lgOn(), now = Date.now(), tz = S.profile?.tz || Intl.DateTimeFormat().resolvedOptions().timeZone;
  const tiles = four ? withPrivateFit(BIO.tiles(S), currentFit(S, { now, tz })) : BIO.tiles(S);
  const ns = four ? leadOf(S) : LH.startHere(tiles, { deferred: S.longevity?.deferred || {}, S }), first = ns?.defer === false, next = nextHTML(ns);
  const hid = four ? hiddenHTML(S) : '';
  // 27 Dec 2026 (QK: "way too crowded"): nine main checks in view, the rest behind "More checks". A check worth a look always stays in view.
  const all = assessments(S, tiles, four), mine = r => r.id === 'cycle' && ownCycleData(S, tracks()), /* 28 Dec 2026: whoever tracks finds Cycle at once, not behind a fold */ main = all.filter(r => MAIN.includes(r.id) || r.look || mine(r)), rest = all.filter(r => !main.includes(r));
  const easy = four && simple(); if (easy) return drawEasy(S, tiles, all, mine, ns, first ? next : '', first ? '' : next, hid, { now, tz });
  const scan = oneScanOn(S), tile = assessHTML, card = next;
  $('#lgBio').innerHTML = `<div id="lgAlerts">${alertsHTML(S, { where: 'longevity' })}</div>${first ? next : ''}<div id="lgAssess" class="lg-assess" role="group" aria-label="Assessments">${main.map(tile).join('')}</div>${scan ? `<button type="button" class="ghost full" data-go="onescan" id="lgOneScan">Full scan</button>` : ''}${first ? '' : card}
    ${rest.length ? `<details class="card fold-more" id="lgMore"${moreOpen || openAllLg() ? ' open' : ''}><summary><span>More checks</span></summary><div class="lg-assess" role="group" aria-label="More checks">${rest.map(tile).join('')}</div></details>` : ''}
    ${hid ? `<div id="lgHidden">${hid}</div>` : ''}<p class="muted small" id="lgNote" style="margin:0">Estimates, not a diagnosis.</p>`;
  if (four) hostFour(S);
}
function hostFour(S) {
  const host = document.createElement('div'); host.id = 'lgFourHost';
  $('#lgAlerts').after(host);
  renderLgFour(host, { S, save: () => X.persist?.(), now: Date.now(), tz: S.profile?.tz, lead: m => leadOf(S, m), go: id => X.go?.(id), onDraw: redrawNext, camera: X.camera, gate: X.gate });
}
/* 1 Jan 2027 (QK: "you come in, there's one scan... fewer tiles, bigger rings, bigger number inside"): the scan, the four big
   rings it is about, and every other check under one row. Until something has been scanned the scan leads; after that the
   results lead and the scan follows them. A check worth a look, and her own Cycle, always stay in view. */
const BIG = ['sleep', 'posture', 'skin', 'hair'];
/** What goes inside a big ring. A number only where there is a real one: pulse, and how many things the posture check
 *  found. Skin and hair have no score, so they say when they were last looked at. */
export function bigRing(id, t, S, now = Date.now()) {
  if (id === 'sleep') return t?.value ? { mid: t.value, text: t.unit.startsWith('ms') ? 'ms HRV' : 'bpm', fill: 1 } : { text: '30 seconds', fill: 0 };
  if (id === 'posture') { const p = S.posture, n = p?.findings?.length || 0; return p?.at ? { mid: n ? String(n) : '✓', text: n ? 'to work on' : 'Balanced', fill: 1 } : { text: 'Not scanned', fill: 0 }; }
  const at = id === 'hair' ? t?.photoAt || t?.at : t?.at; return at ? { mid: '✓', text: BIO.ago(at, now), fill: 1 } : { text: 'Not scanned', fill: 0 };
}
const bigTile = (r, q) => { const [name, d] = TILE[r.id], sub = r.look ? 'Worth a look' : q.text;
  return `<button type="button" class="lg-as lg-big${r.look ? ' look' : ''}" data-go="${r.go}"${r.bio ? ` data-bio="${r.bio}"` : ` data-rec="${r.id}"`} aria-label="${esc([r.label, q.mid && q.mid !== '✓' ? `${q.mid} ${q.text}` : sub, r.look ? sub : ''].filter((x, i, l) => x && l.indexOf(x) === i).join('. '))}"><span class="lg-ring">${ringSvg(q)}${q.mid ? `<b class="num${String(q.mid).length > 3 ? ' long' : ''}">${esc(q.mid)}</b>` : icon(d)}</span><b>${esc(name)}</b><span class="small">${esc(sub)}</span></button>`; };
const icon = d => `<svg class="lg-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
function drawEasy(S, tiles, all, mine, ns, urgent, next, hid, { now }) {
  const rings = homeRings(S), scan = oneScanOn(S), card = scan && ns?.kind === 'start' ? '' : next, by = id => tiles.find(t => t?.id === id);
  const rows = [...all, { id: 'posture', label: 'Posture', go: 'scan' }], big = BIG.map(id => rows.find(r => r.id === id)).filter(Boolean);
  const rest = all.filter(r => !BIG.includes(r.id)), up = rest.filter(r => r.look || mine(r) || r.id === 'cycle') /* every woman it applies to (QK, 1 Jan 2027) */, under = rest.filter(r => !up.includes(r));
  const q = big.map(r => bigRing(r.id, by(r.id === 'sleep' ? 'heart' : r.id), S, now)), fresh = scan && !card && !big.some((r, i) => r.id !== 'sleep' && q[i].fill);
  const go = !scan ? '' : fresh ? `<button type="button" class="lg-scan" data-go="onescan" id="lgOneScan"><span>${icon(TILE.onescan[1])}</span><b>Start full scan</b><span class="small">Posture, skin and hair</span></button>` : `<button type="button" class="${card ? 'ghost' : 'cta'} full" data-go="onescan" id="lgOneScan">Scan again</button>`;
  $('#lgBio').innerHTML = `<div id="lgAlerts">${alertsHTML(S, { where: 'longevity' })}</div>${urgent}${fresh ? go : ''}<div id="lgAssess" class="lg-assess lg-two" role="group" aria-label="Your results">${big.map((r, i) => bigTile(r, q[i])).join('')}</div>${up.length ? `<div id="lgLook" class="lg-assess" role="group" aria-label="Also for you">${up.map(r => ringTile(r, rings)).join('')}</div>` : ''}${card}${fresh ? '' : go}
    <details class="card fold-more" id="lgMore"${moreOpen || openAllLg() ? ' open' : ''}><summary><span>More checks</span></summary><div class="lg-assess" role="group" aria-label="More checks">${under.map(r => ringTile(r, rings)).join('')}</div></details>
    ${hid ? `<div id="lgHidden">${hid}</div>` : ''}<p class="muted small" id="lgNote" style="margin:0">Estimates, not a diagnosis.</p>`;
  hostFour(S);
}
