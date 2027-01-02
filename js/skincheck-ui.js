// Face scanner (Longevity > Skin > Scan face). Rebuilt 27 Dec 2026 as a live scanner (QK: "it should be a scanner").
// Flow: the camera opens full screen, already scanning → one short instruction at a time → the mesh follows the face and
// each view (redness, dark spots, shine, texture) lights up on the live picture where it was really read → it finishes by
// itself → the member's own frame with up to three areas to work on → tap one for an illustrated layer → My routine.
// A scan is still several looks combined by js/skinscan.js; a poor one gives one reason and Retake and saves nothing.
// Nothing is kept unless the person taps Save; keeping the photo is a separate tick. Everything else that used to fill
// this screen (skin type, ingredients, patterns, history) sits behind one "More".
// Everything runs on the phone. Numbers are stored in S.skinCheck; a photo only if ticked at Save, in IndexedDB
// 'shred_skin' (wiped by "Delete all my data", never in the backup file).
import * as K from './skincheck.js';
import * as C from './skincare.js';
import * as BP from './beauty/profile.js';
import * as PT from './beauty/patterns.js';
import * as SC from './skinscan.js';
import * as P from './scanprivacy.js';
import * as CMP from './skin-compare.js'; // 23 Dec 2026: one guard for every photo comparison
import { fallbackHTML } from './skin-entry.js'; // 23 Dec 2026: an unreadable scan never reassures; Log manually and Get help beside Retake
import { heldActives } from './skin-rules.js';
import { evidenceCard, sponsoredSlot, productsFor } from './beauty/evidence.js';
import { provider } from './skinface.js';
import * as FX from './skinfx.js';
import { showLayer, WHERE } from './skinlayers.js';
import { planHTML, holdActivity } from './longevity-plan.js';
import { guideHTML, thenNow, thenNowHTML } from './photo-guide.js'; // 23 Dec 2026: the written photo guide and the then-and-now view

let X = null, cam = null, scan = null, stopper = null;
// pending: a good scan waiting for Save / Discard ({ outcome, canvas, at }); poor: { text } of a failed scan;
// viewing: a saved check opened from History; view: 'all' | a view id | 'photo'; manual: camera unavailable;
// areaOpen: the area whose illustrated layer is open; block: that 3D drawing.
let pending = null, poor = null, viewing = null, view = 'all', manual = null, areaOpen = null, block = null;
// 29 Dec 2026: a finished scan opens one finding at a time. page: which finding is showing; null = the summary page.
let page = null;
// 19 Dec 2026 (journey brief, additional paths): the "keep the photo" box is drawn again on every zone tap, overlay
// switch, Back and retry, and used to be redrawn from the saved default, so an untick could silently come back ticked.
// keepNow is this capture's own answer (null = not touched yet). An untick is also saved as the default at once, so an
// explicit opt-out survives everything; a tick only ever counts for the capture it was given on.
let keepNow = null;
const keepChecked = () => keepNow ?? !!st().keepPhotos;
const $ = q => document.querySelector(q);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const day = t => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
const st = () => { const s = (X.S.skinCheck ||= {}); s.checks ||= []; s.keepPhotos ??= false; s.worries ||= {}; return s; };
const saved = () => SC.usableChecks(st().checks);
// A check is a few hundred bytes without its photo, so years fit; past the limit the history is thinned, never the start.
const MAX_CHECKS = 400, MAX_SIDE = 1280;
const PATTERN_SIGNS = K.SIGNS.filter(s => ['breakouts', 'pores', 'shine', 'redness'].includes(s.id));

/* ---------- Photo storage (only when ticked at Save). Errors are never swallowed. ---------- */
const photoReq = (mode, fn) => P.idbRequest('shred_skin', 'photos', mode, fn);
const putPhoto = (id, blob) => photoReq('readwrite', s => s.put(blob, 'chk' + id));
const getPhoto = id => photoReq('readonly', s => s.get('chk' + id));
const delPhoto = id => photoReq('readwrite', s => s.delete('chk' + id));

export function initSkinCheck(x) {
  X = x;
  const root = $('#skincheck');
  root.addEventListener('click', onClick);
  root.addEventListener('change', onChange);
}
/** Leaving the screen, signing out or switching person: camera off, every frame, canvas and unsaved result cleared. */
export function leaveSkinCheck() {
  giveBack();
  stopScan();
  dropPending();
  closeArea(); poor = null; viewing = null; manual = null; view = 'all';
  P.wipeVisuals({ canvases: [$('#scCanvas')] });
  const r = $('#scResult'); if (r) { r.innerHTML = ''; r.hidden = true; }
}
/* One Scan (js/onescan-ui.js) borrows this camera for its face part, 31 Dec 2026: the same scan, checks and refusals. */
let lent = null;
/** The camera box goes back to this page. */
function giveBack() { const g = lent; lent = null; if (g) g.home.insertBefore(g.box, g.before); return g; }
/** Runs the scan inside `host`. done({ ok } | { ok: false, why, noCamera } | { closed }). A good result waits, unsaved, for saveFaceScan. */
export function scanFaceFor(host, done) {
  giveBack(); const box = $('#scCam'); lent = { box, home: box.parentNode, before: box.nextSibling, done }; host.append(box);
  return startScan('front');
}
/** Tells One Scan how it ended. False when nobody borrowed the camera, so the page carries on as usual. */
function ended(r) { const g = giveBack(); if (!g) return false; poor = null; manual = null; g.done(r); return true; }
export function faceTap(e) { const t = e.target.closest('[data-sc]'); if (!lent || !t) return false; onClick(e); return true; }
export const dropFaceScan = () => { giveBack(); stopScan(); dropPending(); SC.holdScan(null); };
/** The finished scan's own picture, for One Scan to show beside its Twin question. Not a copy: it is cleared with the scan. */
export const faceFrame = () => pending?.canvas || null;
/** What the unsaved scan pointed at, for marking (js/clip-mark-ui.js). */
export const faceAreas = () => (pending ? { found: SC.workAreas(pending.outcome.zones, SC.VIEWS.length).map(a => a.sign), unread: SC.unreadViews(pending.outcome.zones).map(v => v.id) } : null);
export async function saveFaceScan() {
  if (!pending || !SC.canSave(pending.outcome)) return { ok: false, gone: true };
  storeCheck(SC.toCheck(pending.outcome, { id: Date.now(), at: pending.at, provider: provider().id })); dropPending(); return { ok: true }; // numbers only: a photo is kept only from the Skin page's own tick
}
function dropPending() { if (pending) P.wipeVisuals({ canvases: [pending.canvas, ...Object.values(pending.pics || {})] }); pending = null; page = null; }
function closeArea() { block?.stop(); block = null; areaOpen = null; const s = $('#scLayer'); if (s) { s.hidden = true; s.innerHTML = ''; } }

/* ---------- Render ---------- */
export async function renderSkinCheck() {
  const s = st(), minor = BP.isMinor(X.S), last = saved().slice(-1)[0];
  $('#scIntro').innerHTML = `<button class="cta" type="button" data-sc="front" id="scStart">Scan face</button>
    <p class="small" id="scClear" style="margin:0">${esc(SC.CLEAR_FACE)}</p>
    <div class="sc-week" id="scWeek" role="group" aria-label="Scans this week">${SC.weekDots(s.checks, Date.now()).map(d => { const on = d.id != null, name = new Date(d.at).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' }), dot = `<span aria-hidden="true">${d.day}</span><i aria-hidden="true"></i>`; return on ? `<button type="button" class="on${d.today ? ' today' : ''}" data-sc="open" data-id="${esc(d.id)}" aria-label="${name}: open scan">${dot}</button>` : `<span class="${d.today ? 'today' : ''}" role="img" aria-label="${name}: no scan">${dot}</span>`; }).join('')}</div>
    <p class="muted small" id="scLast" style="margin:0">${last ? `Last scan ${day(last.at)}` : 'No saved scans yet.'}</p>
    <p class="muted small" style="margin:0">Pictures stay on this phone.</p>
    ${minor ? '<p class="small plan-short" style="margin:0">Under 18: check any product with a parent or carer.</p>' : ''}`;
  $('#scIntro').hidden = !!(pending || viewing || poor || manual);
  $('#scGuide').innerHTML = `${guideHTML('face')}<button type="button" class="linkbtn small" data-sc="back">Use the back camera</button>`;
  $('#scCam').hidden = !scan;
  renderResult(); renderType(); renderRecs(); renderWorry(); renderIngr(); renderHistory();
  await renderPatterns();
  // Arrived from the Skin page's "Scan face" button: open the camera straight away (the tap was the request).
  const intent = globalThis.__qkScanIntent;
  if (intent?.kind === 'face' && Date.now() - intent.at < 4000 && $('#skincheck')?.classList.contains('on')) { globalThis.__qkScanIntent = null; startScan('front'); }
}

/* ---------- Result: poor scan, unsaved good scan, or a saved scan opened from History ---------- */
function renderResult() {
  const el = $('#scResult');
  if (manual) {
    el.hidden = false;
    el.innerHTML = `<p class="small" role="status" id="scManual" style="margin:0">${esc(manual)}</p>
      <p class="small" style="margin:0">You can still answer the skin questions below. They set your skin type without a photo.</p>
      <div class="btn-row"><button type="button" class="cta" data-sc="manual">Answer the questions</button><button type="button" class="ghost" data-sc="front">Try the camera again</button></div>`;
    return;
  }
  if (poor) {
    el.hidden = false;
    el.innerHTML = `<p class="small" role="status" id="scPoor" style="margin:0"><b>${esc(poor.text)}</b></p>
      <p class="muted small" style="margin:0">Nothing was saved.</p>
      <button type="button" class="cta" data-sc="front" id="scRetake">Retake</button>${fallbackHTML('sc')}`;
    return;
  }
  const item = pending ? { zones: pending.outcome.zones, withheld: pending.outcome.withheld, at: pending.at, light: pending.outcome.light } : viewing;
  if (!item) { el.hidden = true; el.innerHTML = ''; return; }
  el.hidden = false;
  const areas = SC.workAreas(item.zones), prev = fairBefore(item), un = SC.unreadViews(item.zones), on = SC.VIEWS.filter(v => !un.includes(v)), pic = !!pending;
  if (page != null && pending && areas[page]) { el.innerHTML = storyHTML(areas, prev, item); return drawMap(item); }
  el.innerHTML = `<div class="sc-map"><canvas id="scCanvas" aria-label="Your scan"></canvas><p class="muted small" id="scNoPhoto" hidden style="margin:0">Photo not kept.</p>
      ${pic ? `<div class="sc-views" id="scView" role="group" aria-label="Views">${[{ id: 'photo', label: 'Photo' }, { id: 'all', label: 'All' }, ...on].map(v => `<button type="button" class="chip ${view === v.id ? 'on' : ''}" data-sc="view" data-view="${v.id}" aria-pressed="${view === v.id}">${FX.TINT[v.id] ? `<i style="background:rgb(${FX.TINT[v.id]})"></i>` : ''}${esc(v.label)}</button>`).join('')}</div>` : ''}</div>
    <div class="card-head"><b id="scHead" tabindex="-1">${esc(SC.heading(item.zones))}</b><span class="muted small">${pending ? '' : day(item.at)}</span></div>
    <div class="sc-areas" id="scSummary">${areas.map(a => areaHTML(a, prev, item)).join('')}</div>
    ${unreadHTML(item)}
    <button type="button" class="cta" data-sc="routine" id="scRoutine">My routine</button>
    ${pending ? `<div class="btn-row"><button type="button" class="ghost" data-sc="save" id="scSave">Save</button><button type="button" class="ghost" data-sc="front" id="scRetake2">Scan again</button><button type="button" class="ghost" data-sc="discard">Discard</button></div>
      <label class="check small"><input type="checkbox" id="scKeepNow" ${keepChecked() ? 'checked' : ''}> Keep the photo too</label>`
      : `<div class="btn-row"><button type="button" class="ghost" data-sc="close">Close</button><button type="button" class="linkbtn del" data-sc="del" data-id="${item.id}">Delete this scan</button></div>`}
    ${LIMIT}`;
  drawMap(item);
}
const RING = 2 * Math.PI * 19;
const ringSVG = a => `<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="19" class="sc-ring0"/><circle cx="24" cy="24" r="19" class="sc-ring1" style="stroke:rgb(${FX.TINT[a.sign]});stroke-dasharray:${(RING * a.value / 100).toFixed(1)} ${RING.toFixed(1)}"/></svg>`;
/** One finding: the member's own picture lit for this sign only, its name, where and how much. */
function storyHTML(areas, prev, item) {
  const a = areas[page], ch = changeText(a, prev, item);
  return `<div class="sc-map"><canvas id="scCanvas" aria-label="Your scan: ${esc(a.name.toLowerCase())}"></canvas><p id="scNoPhoto" hidden></p></div>
    <button type="button" class="sc-one" id="scStory" data-area="${a.sign}" data-group="${a.group}" aria-label="${esc(`${page + 1} of ${areas.length}. ${a.name}, ${a.where.toLowerCase()}: ${a.word.toLowerCase()}${ch ? `. ${ch}` : ''}`)}">${ringSVG(a)}<span><b>${esc(a.name)}</b><span class="muted">${esc(a.where)}</span></span><span class="sc-word">${esc(a.word)}${ch ? `<span class="muted small">${ch}</span>` : ''}</span></button>
    <button type="button" class="cta" data-sc="next" id="scNext">Next</button>
    <div class="sc-nav"><button type="button" class="linkbtn" data-sc="prev"${page ? '' : ' disabled'}>Back</button><span class="muted small" aria-hidden="true">${page + 1} of ${areas.length}</span><button type="button" class="linkbtn" data-sc="skip">Skip</button></div>
    ${unreadHTML(item)}
    ${LIMIT}`;
}
/** Next, back or straight to the summary (to = null). */
function turn(to) {
  const areas = pending ? SC.workAreas(pending.outcome.zones) : [];
  page = to != null && areas[to] ? to : null; view = page == null ? 'all' : areas[page].sign;
  renderResult(); $(page == null ? '#scHead' : '#scStory')?.focus({ preventScroll: true }); // never an action button: a second Enter must not leave the scan
}
const unreadHTML = item => { const un = SC.unreadViews(item.zones); return un.length ? `<p class="muted small" id="scUnread" style="margin:0">Not read in this light: ${esc(un.map(v => v.label.toLowerCase()).join(', '))}.</p>` : ''; };
const LIMIT = `<p class="muted small" id="scLimit" style="margin:0">Skin surface only. Worried about a spot? <button type="button" class="linkbtn small" data-sc="worry">Check here</button></p>`;
function changeText(a, prev, item) {
  const was = prev ? SC.groupValue(prev.zones, a.group, a.sign) : null;
  return was == null || !K.signComparable(a.sign, prev.zones, item.zones) ? '' : { 'less visible': 'Less than before', 'more visible': 'More than before', 'about the same': 'Same as before' }[K.changeWord(a.sign, a.value - was, prev.zones, item.zones)];
}
function areaHTML(a, prev, item) {
  const ch = changeText(a, prev, item);
  return `<button type="button" class="sc-area" data-area="${a.sign}" data-group="${a.group}" aria-label="${esc(`${a.name}, ${a.where.toLowerCase()}: ${a.word.toLowerCase()}`)}">
    ${ringSVG(a)}
    <b>${esc(a.name)}</b><span class="muted small">${esc(a.where)}</span><span class="small sc-word">${esc(a.word)}</span>${ch ? `<span class="muted small sc-was">${ch}</span>` : ''}</button>`;
}
/** The last saved scan that is fair to compare with (similar light, camera and coverings), or null. */
function fairBefore(cur) {
  const prev = SC.comparableBefore(st().checks, cur.id ? cur : { ...cur, at: cur.at || Date.now() });
  return prev && CMP.comparable(CMP.fromFace(prev), CMP.fromFace(cur)).ok ? prev : null;
}
/** One area: the illustrated layer it usually sits in. Never drawn on or beside the member's own picture. */
function openArea(sign, group) {
  closeArea(); const w = WHERE[sign], a = SC.VIEWS.find(v => v.id === sign), G = SC.groupById(group), el = $('#scLayer'); if (!w || !a || !el) return;
  areaOpen = sign; el.hidden = false;
  el.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(a.label)}"><div class="card-head"><b>${esc(a.label)} · ${esc(G?.label || '')}</b><button type="button" class="linkbtn" data-sc="layerClose" id="scLayerClose">Close</button></div>
    <div id="scBlock"></div><p style="margin:0"><b>${esc(w.layer)}</b> <span class="muted">${esc(w.line)}</span></p><p class="muted small" style="margin:0" id="scBlockNote">Drawing of typical skin, not yours.</p></div>`;
  block = showLayer($('#scBlock'), sign); $('#scLayerClose')?.focus?.();
}
async function drawMap(item) {
  const cv = $('#scCanvas'); if (!cv) return;
  let img = pending ? pending.canvas : null, bm = null;
  if (!img && item.photo) { try { const b = await getPhoto(item.id); if (b) img = bm = await createImageBitmap(b); } catch { img = null; } }
  if (cv !== $('#scCanvas')) { bm?.close?.(); return; } // the screen changed while the photo loaded
  if (!img) { cv.hidden = true; $('#scNoPhoto').hidden = false; return; }
  // Cropped to the face so the member sees their skin, not the room.
  const R = pending?.rect || { x: 0, y: 0, w: 1, h: 1 }, W = 720, H = Math.round(W * (R.h * img.height) / (R.w * img.width)); cv.width = W; cv.height = H; cv.hidden = false;
  const c = document.createElement('canvas'); c.width = Math.round(R.w * img.width); c.height = Math.round(R.h * img.height); c.getContext('2d').drawImage(img, -R.x * img.width, -R.y * img.height); bm?.close?.();
  const ids = view === 'photo' || !pending ? [] : view === 'all' ? SC.workAreas(item.zones).map(a => a.sign) : [view];
  FX.drawStill(cv.getContext('2d'), { img: c, W, H, layers: ids.map(id => (pending.pics[id] ||= FX.tintLayer(pending.maps, id))), rect: { x: 0, y: 0, w: 1, h: 1 } });
  P.wipeVisuals({ canvases: [c] }); cv.classList.toggle('mirror', !!pending && pending.facing !== 'back');
  let x0 = null; cv.onpointerdown = e => { x0 = e.clientX; }; cv.onpointerup = e => { if (x0 == null || !pending) return; const d = e.clientX - x0; x0 = null; if (Math.abs(d) < 30) return; if (page != null) return turn(d < 0 ? page + 1 : Math.max(0, page - 1)); const o = [...document.querySelectorAll('#scView [data-view]')].map(b => b.dataset.view); view = o[(o.indexOf(view) + (d < 0 ? 1 : o.length - 1)) % o.length]; renderResult(); };
}

/* ---------- Skin type: the questionnaire alone ---------- */
function renderType() {
  const b = BP.beauty(X.S).skin, t = BP.skinType(X.S), a = X.draftQuiz || b.answers || {};
  const q = C.QUIZ.map(Q => `<fieldset class="sc-q"><legend class="small"><b>${esc(Q.q)}</b></legend><div class="chip-wrap">${Q.a.map(A => `<button type="button" class="chip ${a[Q.id] === A.v ? 'on' : ''}" data-quiz="${Q.id}|${A.v}" aria-pressed="${a[Q.id] === A.v}">${esc(A.label)}</button>`).join('')}</div></fieldset>`).join('');
  $('#scType').innerHTML = `<div class="card-head"><b>Your skin type</b><span class="muted small">${t.type ? (t.source === 'chosen' ? 'your choice' : 'from your answers') : '5 questions'}</span></div>
    ${t.type ? `<p style="margin:0" id="scTypeNow"><b>${t.source === 'suggested' ? 'Suggested: ' : ''}${esc(C.TYPES[t.type])}${t.sensitive ? ', sensitive' : ''}</b></p><p class="muted small" style="margin:0">Why: ${esc(t.why.join('; '))}.</p>` : '<p class="muted small" style="margin:0">Answer 5 questions for a suggested type.</p>'}
    <p class="muted small" style="margin:0">From your answers only. The camera scan never changes it.</p>
    <details ${t.type ? '' : 'open'} id="scQuizBox"><summary class="linkbtn small">${t.type ? 'Answer again' : 'Questions'}</summary>${q}<button type="button" class="cta" data-sc="quizSave">See my suggested type</button></details>
    ${t.type ? `<div class="stack" style="gap:4px"><span class="small">Not right? Choose your own:</span><div class="chip-wrap">${Object.entries(C.TYPES).map(([k, v]) => `<button type="button" class="chip ${t.type === k ? 'on' : ''}" data-type="${k}">${v}</button>`).join('')}<button type="button" class="chip ${t.sensitive ? 'on' : ''}" data-type="sensitive">Sensitive</button></div></div>` : ''}`;
}

/* ---------- Suggestions: from saved, good-quality scans only ---------- */
function recContext() {
  const t = BP.skinType(X.S), c = saved().slice(-1)[0];
  return { type: t.type, sensitive: t.sensitive, typeWhy: t.why, concerns: c ? C.concernsFrom(c.zones) : {}, pregnant: BP.isPregnant(X.S), minor: BP.isMinor(X.S), rx: BP.routineAnswers(X.S).rx, held: heldActives(BP.conditions(X.S)) };
}
function renderRecs() {
  const ctx = recContext(), r = BP.forPlanning(C.recommend(ctx), X.S), sponsored = r.ingredients.flatMap(i => productsFor(i.id)).find(p => p.sponsored);
  const lc = saved().slice(-1)[0], extra = C.skinPlan(lc ? K.faceScores(lc.zones) : {}, lc ? K.faceCounts(lc.zones) : {}, { minor: ctx.minor });
  $('#scRecs').innerHTML = `<div class="card-head"><b>Your skin plan</b><span class="muted small">care, food, habits, moves</span></div>
    <div class="lp-part" data-lppart="care"><div class="lp-head"><span class="lp-icon" aria-hidden="true">✦</span><b>Care</b><span class="muted small">ingredients, not brands</span></div>
    <span class="eyebrow">Every day</span>${r.routine.map(evidenceCard).join('')}
    ${r.ingredients.length ? `<span class="eyebrow">For what your scan or answers showed</span>${r.ingredients.map(evidenceCard).join('')}` : `<p class="muted small" style="margin:0">${lc ? 'Nothing in your last saved scan or answers called for more than the basics.' : 'Save a scan and answer the questions to see ingredient suggestions.'}</p>`}
    ${r.notes.map(n => `<p class="small" style="margin:0">${esc(n)}</p>`).join('')}
    ${sponsoredSlot(ctx.minor ? null : sponsored)}
    <p class="muted small" style="margin:0">Try one new product at a time.</p></div>
    ${planHTML(holdActivity(extra, (() => { try { return X.gate?.() ?? null; } catch { return null; } })()), { id: 'scx', title: 'Food, habits and moves', lead: lc ? 'Picked for what your last saved scan showed.' : 'The basics. Save a scan to fit these to your skin.' }).replace('class="card lp-plan"', 'class="lp-plan lp-inner"')}
    <p class="small" style="margin:0" id="scAlways"><b>${esc(C.ALWAYS)}</b></p>`;
}

/* ---------- Patterns with the rest of the app (saved, good-quality scans only) ---------- */
async function renderPatterns() {
  const el = $('#scPatterns'), checks = saved();
  if (checks.length < PT.MIN.checks) { el.innerHTML = `<div class="card-head"><b>Your patterns</b></div><p class="muted small" style="margin:0">Shows after ${PT.MIN.checks} saved scans over ${PT.MIN.days} days. You have ${checks.length}.</p>`; return; }
  const rowsIn = checks.map(c => ({ at: c.at, values: { ...K.faceScores(c.zones), ...K.faceCounts(c.zones) } }));
  const keys = [...new Set(rowsIn.flatMap(r => [0, 1, 2].map(i => PT.dayKey(r.at - i * 864e5))))];
  const rows = PT.readingRows(rowsIn, PT.lifestyleDays(X.S, X.N, keys)), links = PT.patternLinks(rows, PATTERN_SIGNS);
  let cyc = null; try { const tags = await X.cycleTags?.(rows.map(r => r.key)); cyc = tags ? PT.cyclePattern(rows, tags, PATTERN_SIGNS.filter(s => ['breakouts', 'shine'].includes(s.id))) : null; } catch { cyc = null; }
  const byFactor = {}; for (const l of links) (byFactor[l.factor] ||= []).push(l);
  el.innerHTML = `<div class="card-head"><b>Your patterns</b><span class="muted small">your own records</span></div>
    ${cyc ? `<div class="stack ev-card" id="scCycle" style="gap:4px"><b class="small">Cycle</b>${cyc.lines.map(l => `<p class="small" style="margin:0">${esc(l.text)}</p>`).join('')}<p class="muted small" style="margin:0">${esc(cyc.basis)}</p><p class="small" style="margin:0">${esc(cyc.note)}</p><p class="muted small" style="margin:0">${esc(cyc.source)}</p></div>` : ''}
    ${Object.entries(byFactor).map(([f, ls]) => { const F = PT.FACTORS[f]; return `<div class="stack ev-card" data-factor="${f}" style="gap:4px"><b class="small">${esc(F.label)}</b>${ls.map(l => `<p class="small" style="margin:0">${esc(l.text)}</p>`).join('')}<details><summary class="linkbtn small">More</summary><p class="muted small" style="margin:0">${esc(ls[0].basis)}</p><p class="small" style="margin:0">${esc(F.note)}</p></details></div>`; }).join('') || '<p class="muted small" style="margin:0">Not enough logged water, food, training or sleep around your scan days to compare yet.</p>'}`;
}

/* ---------- Worries ---------- */
function renderWorry() {
  const w = st().worries, msgs = C.escalation(w);
  $('#scWorry').innerHTML = `<div class="card-head"><b>Anything worrying you?</b></div>
    ${C.WORRIES.map(x => `<label class="check small"><input type="checkbox" data-worry="${x.id}" ${w[x.id] ? 'checked' : ''}> ${esc(x.label)}</label>`).join('')}
    ${msgs.length ? `<div class="stack plan-short" id="scSeeDoctor" style="gap:4px"><b>See a dermatologist or doctor</b>${msgs.map(m => `<p class="small" style="margin:0">${esc(m)}</p>`).join('')}</div>` : ''}
    <p class="small" style="margin:0"><b>${esc(C.ALWAYS)}</b></p>`;
}

/* ---------- Ingredient checker ---------- */
// The checker's own questions about your skin (QK, 2026-12-10: more personal). Type, sensitive and pregnancy come
// from the skin profile; these three are asked here. Halal is off until the user turns it on.
const ING_PREFS = [['itchy', 'Gets dry, itchy patches'], ['darkMarks', 'Marks stay a long time'], ['halal', 'Check halal']];
const ingPrefs = () => (st().ingPrefs ||= {});
function ingWho() {
  const t = BP.skinType(X.S), pf = ingPrefs(), sk = BP.beauty(X.S).skin || {};
  // "Breaks out easily" only from the person's own answer (Skin routine), never from red spots counted in a photo (19 Dec 2026).
  const saysBreakouts = [].concat(sk.routine?.answers?.concerns || []).includes('breakouts');
  return { sensitive: t.sensitive, type: t.type, pregnant: BP.isPregnant(X.S), trying: BP.avoidsProducts(X.S) && !BP.isPregnant(X.S), breakoutProne: saysBreakouts, itchy: !!pf.itchy, darkMarks: !!pf.darkMarks, halal: pf.halal === true };
}
function ingForLine(w) {
  const bits = [w.type && C.TYPES[w.type], w.sensitive && 'sensitive', w.breakoutProne && 'breaks out easily (your answer)', w.itchy && 'itchy patches', w.darkMarks && 'marks that stay', w.pregnant && 'pregnant or breastfeeding', w.trying && 'trying for a baby', w.halal && 'halal'].filter(Boolean);
  return bits.length ? `Checking for: ${bits.join(', ')}.` : 'Answer the skin-type questions above so the check fits your skin.';
}
function renderIngr() {
  const pf = ingPrefs();
  $('#scIngr').innerHTML = `<div class="card-head"><b>Check a product's ingredients</b></div>
    <p class="muted small" style="margin:0">Paste the list from the pack.</p>
    <div class="chip-wrap" id="scIngPrefs" role="group" aria-label="About your skin">${ING_PREFS.map(([k, l]) => `<button type="button" class="chip ${pf[k] ? 'on' : ''}" aria-pressed="${!!pf[k]}" data-sc="ingPref" data-pref="${k}">${l}</button>`).join('')}</div>
    <p class="muted small" id="scIngFor" style="margin:0">${esc(ingForLine(ingWho()))}</p>
    <textarea id="scIngText" rows="4" placeholder="Aqua, Glycerin, Niacinamide, Parfum..." aria-label="Ingredient list">${esc(X.ingText || '')}</textarea>
    <button type="button" class="ghost" data-sc="ingCheck">Check</button><div id="scIngOut" class="stack" style="gap:4px">${X.ingOut || ''}</div>`;
}
function ingResult(text) {
  const r = BP.checkForPlanning(C.checkIngredients, text, ingWho(), X.S); // trying for a baby: retinoid conflict applies, never called pregnant
  if (!r.count) return `<p class="muted small" style="margin:0">${esc(r.note)}</p>`;
  const rows = r.flags.map(f => `<div class="ev-card ${f.relevant ? 'sc-flag-hot' : ''}" data-flag="${f.group}"><b class="small">${esc(f.label)}${f.relevant ? ' · relevant to you' : ''}</b><p class="small" style="margin:0">${esc(f.matched.join(', '))}</p><p class="muted small" style="margin:0">${esc(f.why)}</p></div>`).join('');
  return `<p class="small" style="margin:0">${r.count} ingredients read. ${r.flags.length ? `${r.flags.length} to know about:` : 'None of the listed irritants or pore-cloggers found.'}</p>${rows}
    ${r.uvFilters.length ? `<p class="small" style="margin:0">Contains UV filters (${esc(r.uvFilters.slice(0, 4).join(', '))}). Check the SPF number and "broad spectrum" on the pack.</p>` : ''}
    ${r.sunNotes.map(n => `<p class="small" style="margin:0">${esc(n)}</p>`).join('')}
    ${BP.isMinor(X.S) ? '<p class="small plan-short" style="margin:0">Under 18: check this product with a parent or carer.</p>' : ''}<p class="muted small" style="margin:0">${esc(r.note)}</p>`;
}

/* ---------- History: saved scans only; older failed-quality checks are never shown or used ---------- */
function renderHistory() {
  const all = st().checks, xs = saved(), old = all.length - xs.length, rev = xs.slice().reverse();
  const row = c => `<div class="row sc-hrow"><span class="small">${day(c.at)}: ${esc(SC.shortLine(c.zones))}</span><span class="btn-row"><button type="button" class="linkbtn small" data-sc="open" data-id="${c.id}">View</button><button type="button" class="linkbtn small del" data-sc="del" data-id="${c.id}">Delete</button></span></div>`;
  const ss = CMP.fairSince(K.sinceStart(xs));
  $('#scHistory').innerHTML = `<div class="card-head"><b>Your scans</b><span class="muted small">${xs.length} saved on this phone</span></div>
    ${rev.slice(0, 6).map(row).join('') + (rev.length > 6 ? `<details id="scAll"><summary class="linkbtn small">All ${rev.length} scans, back to your first</summary>${rev.slice(6).map(row).join('')}</details>` : '') || '<p class="muted small" style="margin:0">None yet.</p>'}
    ${thenNowHTML(thenNow(ss), ss && !ss.fairLight ? 'Your earlier scans were in different light, so there is no fair then-and-now yet. Use the same spot and time of day.' : '')}
    ${old ? `<p class="muted small" style="margin:0">${old} older check${old === 1 ? '' : 's'} taken in poor light ${old === 1 ? 'is' : 'are'} not shown or used.</p>` : ''}
    <details><summary class="linkbtn small">What a scan can and cannot see</summary><ul class="sk-list">${K.CAN_SEE.cant.map(x => `<li class="small">${esc(x)}</li>`).join('')}</ul></details>
    ${all.some(c => c.photo) ? '<button type="button" class="linkbtn" data-sc="delPhotos">Delete kept photos (keep the numbers)</button>' : ''}
    ${all.length ? '<button type="button" class="linkbtn del" data-sc="wipe">Delete all my skin scans</button>' : ''}`;
  thenNowPhotos(thenNow(ss));
}
/** The two kept photos side by side, only when she kept both. Loaded from this phone; nothing is fetched. */
async function thenNowPhotos(m) {
  if (!m || !m.then.photo || !m.now.photo) return;
  try { const [a, b] = await Promise.all([getPhoto(m.then.id), getPhoto(m.now.id)]), box = $('#pgPhotos'); if (!a || !b || !box) return;
    const ua = URL.createObjectURL(a), ub = URL.createObjectURL(b);
    box.innerHTML = `<img src="${ua}" alt="Your photo on ${esc(m.then.date)}"><img src="${ub}" alt="Your photo on ${esc(m.now.date)}">`; box.hidden = false;
    for (const im of box.querySelectorAll('img')) im.onload = () => URL.revokeObjectURL(im.src);
  } catch { /* the photos are optional: the numbers above still show */ }
}

/* ---------- Taking a scan ---------- */
const frame = (src, w, h, maxSide = MAX_SIDE) => { const k = Math.min(1, maxSide / Math.max(w, h)), c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k); c.getContext('2d', { willReadFrequently: true }).drawImage(src, 0, 0, c.width, c.height); return c; };
const pixels = c => c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height);
const say = t => { const m = $('#scCamMsg'); if (m && m.textContent !== t) m.textContent = t; };
const progress = f => { const p = $('#scProgress'); if (p) { p.setAttribute('aria-valuenow', String(Math.round(100 * f))); p.style.setProperty('--p', `${Math.round(100 * f)}%`); } };
const calm = () => !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
// One turn through the views takes this long; the scan ends after a full turn and enough clear looks [J].
const VIEW_MS = 1400, KEEP_LOOKS = 3;

async function startScan(facing) {
  stopScan(); dropPending(); closeArea(); SC.holdScan(null); poor = null; viewing = null; manual = null; view = 'all'; renderResult();
  cam ||= P.cameraSession({ onEnded: () => interrupt('Camera access ended. Nothing was saved.') });
  const v = $('#scVideo'); $('#scCam').hidden = false; say('Starting camera…'); progress(0);
  document.body.classList.add('sc-live'); chips([], null); $('#scClearLive').textContent = SC.CLEAR_FACE;
  let stream;
  try {
    if (!provider().onDevice) throw Object.assign(new Error('no model'), { code: 'nomodel' });
    stream = await cam.start({ video: { facingMode: facing === 'back' ? 'environment' : 'user', width: { ideal: 1280 }, height: { ideal: 960 } }, audio: false });
  } catch (e) {
    stopScan();
    manual = e?.code === 'nomodel' ? 'Face scanning is not available on this phone.' : 'Camera not available. Allow camera access in Settings to scan.';
    if (ended({ ok: false, why: manual, noCamera: true })) return;
    return renderResult();
  }
  if (!stream) return; // the person left while the permission prompt was open: the stream was already stopped
  const my = cam.generation;
  v.srcObject = stream; v.classList.toggle('mirror', facing !== 'back');
  try { await v.play(); } catch { /* autoplay blocked: frames still arrive on most phones */ }
  if (!cam.current(my)) return;
  scan = { facing, looks: [], prev: null, busy: false, lm: null, mesh: null, good: false, layer: null, view: null, picked: false, t0: performance.now(), first: 0, last: 0, timer: setInterval(tick, 90) };
  requestAnimationFrame(paint);
  stopper = P.autoStop(why => interrupt(why === 'timeout' ? 'The scan timed out. Nothing was saved.' : 'Scan stopped when the app went to the background. Nothing was saved.'), { ms: SC.FACE_SCAN.timeoutMs });
  say('Fit your face in the oval.');
}
/** Camera off; every captured frame cleared. Safe to call any time. */
function stopScan() {
  if (scan) { clearInterval(scan.timer); P.wipeVisuals({ canvases: [...scan.looks.map(l => l.canvas), scan.layer?.pic] }); scan = null; }
  stopper?.dispose(); stopper = null;
  cam?.stop();
  P.wipeVisuals({ videos: [$('#scVideo')], canvases: [$('#scFx')] });
  document.body.classList.remove('sc-live');
  const el = $('#scCam'); if (el) el.hidden = true;
}
/** Background, timeout or the camera taken away: stop, clear the unsaved result too, and say so once. */
function interrupt(text) {
  stopScan(); dropPending(); closeArea(); P.wipeVisuals({ canvases: [$('#scCanvas')] });
  if (ended({ ok: false, why: text })) return;
  poor = { text }; renderResult();
}
/** The live drawing: every screen frame, from the newest landmarks and the newest reading. */
function paint() {
  const a = scan, v = $('#scVideo'), cv = $('#scFx'); if (!a || !cv) return;
  const now = performance.now(); if (now - (a.drawn || 0) < 30) return void requestAnimationFrame(paint); a.drawn = now; // 30 a second is plenty
  const d = Math.min(1.5, globalThis.devicePixelRatio || 1), W = Math.round(cv.clientWidth * d), H = Math.round(cv.clientHeight * d);
  if (W && H && v?.videoWidth) {
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    if (a.lm && !a.mesh) a.mesh = FX.buildMesh(a.lm);
    FX.drawLive(cv.getContext('2d'), { W, H, vw: v.videoWidth, vh: v.videoHeight, lm: a.lm, mesh: a.mesh, layer: a.layer, t: performance.now() - a.t0, good: a.good, still: calm() });
  }
  requestAnimationFrame(paint);
}
/** The live view buttons: only views that were really read in this light. */
function chips(ids, on) {
  const el = $('#scLiveViews'); if (!el) return; const key = ids.join() + '|' + on; if (el.dataset.k === key) return; el.dataset.k = key;
  el.innerHTML = SC.VIEWS.filter(v => ids.includes(v.id)).map(v => `<button type="button" class="chip ${v.id === on ? 'on' : ''}" data-sc="live" data-view="${v.id}" aria-pressed="${v.id === on}"><i style="background:rgb(${FX.TINT[v.id]})"></i>${esc(v.label)}</button>`).join('');
}
/** Which view is lit now: the member's pick, or the next one in turn. */
function light(a) {
  const L = a.looks[a.looks.length - 1] || a.live; if (!L) return;
  const ids = SC.VIEWS.map(v => v.id).filter(id => !SC.unreadViews(L.zones).some(u => u.id === id)); if (!ids.length) { a.layer = null; return chips([], null); }
  if (!a.picked || !ids.includes(a.view)) a.view = ids[Math.floor((performance.now() - a.first) / VIEW_MS) % ids.length];
  chips(ids, a.view);
  if (a.layer?.id === a.view && a.layer.of === L) return;
  P.wipeVisuals({ canvases: [a.layer?.pic] }); a.layer = { id: a.view, of: L, pic: FX.tintLayer(L.maps, a.view), rect: L.rect, lm: L.lm };
}
/** The face and a little round it, as its own picture, so the pixel work skips the room. Landmarks and outlines follow. */
async function readFace(full, lm) {
  const xs = lm.map(p => p.x), ys = lm.map(p => p.y), px = 0.03, x = Math.max(0, Math.min(...xs) - px), y = Math.max(0, Math.min(...ys) - px), w = Math.min(1, Math.max(...xs) + px) - x, h = Math.min(1, Math.max(...ys) + px) - y;
  const X0 = Math.round(x * full.width), Y0 = Math.round(y * full.height), cw = Math.max(8, Math.round(w * full.width)), ch = Math.max(8, Math.round(h * full.height)), c = document.createElement('canvas'); c.width = cw; c.height = ch;
  c.getContext('2d', { willReadFrequently: true }).drawImage(full, -X0, -Y0);
  try {
    const r = await provider().analyse(pixels(c), lm.map(p => ({ x: (p.x * full.width - X0) / cw, y: (p.y * full.height - Y0) / ch, z: p.z })), { maps: true });
    return { ...r, polygons: Object.fromEntries(Object.entries(r.polygons || {}).map(([k, pg]) => [k, pg.map(p => ({ x: p.x + X0, y: p.y + Y0 }))])), rect: { x: X0 / full.width, y: Y0 / full.height, w: cw / full.width, h: ch / full.height } };
  } finally { P.wipeVisuals({ canvases: [c] }); }
}
async function tick() {
  if (!scan || scan.busy || !cam?.live) return;
  const v = $('#scVideo'); if (!v?.videoWidth) return;
  const active = scan, my = cam.generation; active.busy = true;
  try {
    // Live guidance on a small frame: face, distance, centre, pose, movement and light, one instruction at a time.
    const small = frame(v, v.videoWidth, v.videoHeight, 320), lm = await provider().landmarks(small, 'VIDEO', performance.now());
    if (scan !== active || !cam.current(my)) return P.wipeVisuals({ canvases: [small] });
    const now = performance.now(); active.lm = lm; if (!lm) active.good = false; else light(active);
    if (now - active.last < SC.FACE_SCAN.minGapMs + 100) return P.wipeVisuals({ canvases: [small] }); // the mesh moves every tick; the skin is read a few times a second
    active.last = now;
    const q = SC.frameQuality({ lm, img: pixels(small), prev: active.prev, sharp: false });
    const still = !!active.prev; // the first look has nothing to compare with, so it can never count as "holding still"
    active.prev = { thumb: q.thumb }; P.wipeVisuals({ canvases: [small] });
    if (lm) stopper?.touch();
    active.good = q.ok;
    if (!q.ok) return say(q.reason.text);
    if (!still) return say('Scanning. Hold still.');
    // Enough clear looks: hold the picture steady until every view has had its turn, then finish by itself.
    if (active.looks.length >= KEEP_LOOKS) { const f = Math.min(1, (now - active.first) / (VIEW_MS * SC.VIEWS.length)); progress(f); if (f >= 1) return finish(active); return say('Scanning. Hold still.'); }
    // A usable moment: score a full-size frame, after the same checks plus sharpness and the repeated-frame test.
    const full = frame(v, v.videoWidth, v.videoHeight), img = pixels(full), lmF = await provider().landmarks(full, 'IMAGE');
    const drop = () => P.wipeVisuals({ canvases: [full] });
    if (scan !== active || !cam.current(my)) return drop();
    const qF = SC.frameQuality({ lm: lmF, img, sharp: true }), lastLook = active.looks[active.looks.length - 1], at = performance.now();
    if (!qF.ok) { drop(); active.good = false; return say(qF.reason.text); }
    if (lastLook && (SC.isRepeat(lastLook.sig, qF.sig) || at - lastLook.at < SC.FACE_SCAN.minGapMs)) return drop();
    const r = await readFace(full, lmF);
    if (scan !== active || !cam.current(my)) return drop();
    if (r.grainLevel === 'heavy') { drop(); active.good = false; return say(K.GRAIN_TEXT.retake); } // 25 Dec 2026: grain is not skin
    if (!active.first) active.first = at;
    active.looks.push({ at, sig: qF.sig, light: r.light, zones: r.zones, polygons: r.polygons, maps: r.maps, rect: r.rect, lm: lmF, canvas: full });
    progress(Math.min(0.9, (at - active.first) / (VIEW_MS * SC.VIEWS.length))); say('Scanning. Hold still.'); light(active);
  } catch {
    if (scan === active) interrupt('Face tracking could not run. Try again after the app has loaded.');
  } finally { active.busy = false; }
}
function finish(active) {
  const outcome = SC.aggregate(active.looks), L = outcome.ok ? active.looks[outcome.frame] : null;
  active.looks = active.looks.filter(l => l !== L); // the shown frame is kept for the result; the rest are cleared below
  const facing = active.facing; stopScan();
  if (!outcome.ok) poor = outcome.reason;
  else {
    // A sign withheld from the combined reading is not lit on the finished picture either.
    for (const w of outcome.withheld) { const m = L.maps.layers[w.sign], k = L.maps.ids.indexOf(w.zone); if (m) for (let i = 0; i < m.length; i++) if (L.maps.zoneOf[i] === k) m[i] = 0; }
    pending = { outcome, canvas: L.canvas, maps: L.maps, rect: L.rect, pics: {}, facing, at: Date.now() }; keepNow = null;
    const first = SC.workAreas(outcome.zones)[0]; page = first ? 0 : null; view = first ? first.sign : 'all';
  }
  if (ended(outcome.ok ? { ok: true } : { ok: false, why: outcome.reason?.text, refused: true })) return;
  renderSkinCheck().then(() => $('#scResult').scrollIntoView?.({ block: 'start' }));
}
/** The scan's numbers for the routine: the saved record, or this unsaved one held in memory only. */
function toRoutine() {
  if (pending) SC.holdScan(X.S, SC.toCheck(pending.outcome, { id: `now${pending.at}`, at: pending.at, provider: provider().id }));
  else SC.holdScan(null);
  document.querySelector('#skincheck [data-go="skinroutine"]')?.click();
}
function storeCheck(check) {
  const s = st(); s.checks.push(check);
  for (const old of K.thin(s.checks, MAX_CHECKS)) if (old.photo) delPhoto(old.id).catch(() => { old.photoOrphan = true; });
  X.persist();
}
async function saveScan() {
  if (!pending || !SC.canSave(pending.outcome)) return; // a poor scan has no path to here
  const s = st(), keep = keepChecked() && !!$('#scKeepNow')?.checked, check = SC.toCheck(pending.outcome, { id: Date.now(), at: pending.at, provider: provider().id });
  s.keepPhotos = keep; keepNow = null;
  let photoNote = '';
  if (keep) {
    try { const blob = await new Promise(res => pending.canvas.toBlob(res, 'image/jpeg', 0.8)); if (!blob) throw new Error('no blob'); await putPhoto(check.id, blob); check.photo = true; check.polygons = pending.outcome.polygons; }
    catch { photoNote = ' The photo could not be kept; the numbers were saved.'; }
  }
  storeCheck(check); dropPending(); viewing = check;
  await renderSkinCheck();
  X.toast('Scan saved on this phone.' + photoNote);
}

/* ---------- Events ---------- */
async function onClick(e) {
  const t = e.target.closest('[data-sc],[data-area],[data-quiz],[data-type]'); if (!t) return;
  const s = st(), act = t.dataset.sc;
  if (act === 'front' || act === 'back') return startScan(act);
  if (act === 'stop') { stopScan(); if (ended({ closed: true })) return; return renderSkinCheck(); }
  if (act === 'live') { if (scan) { scan.view = t.dataset.view; scan.picked = true; light(scan); } return; }
  if (act === 'view') { view = t.dataset.view; return renderResult(); }
  if (act === 'next') return turn(page + 1);
  if (act === 'prev') return turn(page - 1);
  if (act === 'skip') return turn(null);
  if (act === 'routine') return toRoutine();
  if (act === 'layerClose') return closeArea();
  if (act === 'worry') { const m = $('#scMore'); if (m) m.open = true; return $('#scWorry')?.scrollIntoView?.({ block: 'start' }); }
  if (t.dataset.area) return openArea(t.dataset.area, t.dataset.group);
  if (act === 'save') return saveScan();
  if (act === 'discard') { dropPending(); SC.holdScan(null); P.wipeVisuals({ canvases: [$('#scCanvas')] }); renderSkinCheck(); return X.toast('Discarded. Nothing was saved.'); }
  if (act === 'close') { viewing = null; return renderSkinCheck(); }
  if (act === 'manual') { const m = $('#scMore'), q = $('#scQuizBox'); if (m) m.open = true; if (q) { q.open = true; q.scrollIntoView?.({ block: 'start' }); } return; }
  if (act === 'open') { stopScan(); dropPending(); poor = null; manual = null; viewing = s.checks.find(c => String(c.id) === t.dataset.id) || null; renderSkinCheck(); return $('#scResult').scrollIntoView?.({ block: 'start' }); }
  if (act === 'del') {
    const c = s.checks.find(x => String(x.id) === t.dataset.id); if (!c) return;
    if (typeof confirm === 'function' && !confirm(`Delete the scan of ${day(c.at)} from this phone?`)) return;
    if (c.photo) { try { await delPhoto(c.id); } catch { return X.toast('The photo could not be deleted, so the scan was kept. Try again.'); } }
    s.checks = s.checks.filter(x => x !== c); if (viewing === c) viewing = null; X.persist(); await renderSkinCheck(); return X.toast('Scan deleted.');
  }
  if (t.dataset.quiz) { const [q, v] = t.dataset.quiz.split('|'); X.draftQuiz = { ...(X.draftQuiz || BP.beauty(X.S).skin.answers || {}), [q]: v }; renderType(); $('#scQuizBox').open = true; return; }
  if (act === 'quizSave') {
    const a = X.draftQuiz || BP.beauty(X.S).skin.answers || {}, sug = C.suggestType(a); // answers only (19 Dec 2026)
    if (!sug) return X.toast('Answer the first four questions first.');
    BP.setSkinAnswers(X.S, a, sug); delete BP.beauty(X.S).skin.chosen; X.draftQuiz = null; X.persist(); renderType(); renderRecs(); return X.toast(`Suggested: ${C.TYPES[sug.type]}${sug.sensitive ? ', sensitive' : ''}`);
  }
  if (t.dataset.type) {
    const cur = BP.skinType(X.S);
    if (t.dataset.type === 'sensitive') BP.chooseSkinType(X.S, cur.type || 'normal', !cur.sensitive); else BP.chooseSkinType(X.S, t.dataset.type, cur.sensitive);
    X.persist(); renderType(); renderRecs(); return;
  }
  if (act === 'ingPref') { const pf = ingPrefs(), k = t.dataset.pref; pf[k] = !pf[k]; X.persist(); if (X.ingText) X.ingOut = ingResult(X.ingText); renderIngr(); return; }
  if (act === 'ingCheck') { X.ingText = $('#scIngText').value; X.ingOut = ingResult(X.ingText); $('#scIngOut').innerHTML = X.ingOut; return; }
  if (act === 'delPhotos' && (typeof confirm !== 'function' || confirm('Delete every kept scan photo from this phone? The numbers stay.'))) {
    const withPhoto = s.checks.filter(c => c.photo), r = await P.deleteAll(withPhoto.map(c => () => delPhoto(c.id).then(() => { c.photo = false; delete c.polygons; })));
    X.persist(); await renderSkinCheck();
    return X.toast(r.ok ? 'Kept photos deleted. The numbers stay.' : `${r.failed} photo${r.failed === 1 ? '' : 's'} could not be deleted. Try again.`);
  }
  if (act === 'wipe' && (typeof confirm !== 'function' || confirm('Delete all your skin scans (and any kept photos) from this phone?'))) {
    stopScan(); dropPending();
    const r = await P.deleteAll(s.checks.filter(c => c.photo).map(c => () => delPhoto(c.id)));
    if (!r.ok) { await renderSkinCheck(); return X.toast(`${r.failed} photo${r.failed === 1 ? '' : 's'} could not be deleted, so nothing was removed. Try again.`); }
    s.checks = []; viewing = null; SC.holdScan(null); BP.wipe(X.S, 'skin'); s.worries = {}; X.persist(); await renderSkinCheck(); X.toast('Skin scans deleted.');
  }
}
async function onChange(e) {
  const s = st();
  if (e.target.id === 'scKeepNow') { keepNow = !!e.target.checked; if (!keepNow && s.keepPhotos) { s.keepPhotos = false; X.persist(); } return; }
  if (e.target.dataset.worry) { s.worries[e.target.dataset.worry] = e.target.checked; BP.setConcerns(X.S, 'skin', s.worries); X.persist(); return renderWorry(); }
}
