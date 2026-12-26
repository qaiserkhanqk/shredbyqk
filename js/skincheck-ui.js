// Face scan screen (Longevity > Skin > Scan face). QK final brief §5, 19 Dec 2026.
// Flow: Scan face → the camera opens (permission asked here, in context) → one live instruction at a time → progress
// counts only usable, non-repeated frames → at least three frames are combined (js/skinscan.js) → a poor scan gives one
// reason and Retake, and nothing else → a good scan shows your own capture with subtle zone outlines, a toggle to the
// original, tap a zone for one observation, its limit and one safe next step → Save, Discard or Retake. Nothing is kept
// unless the person taps Save; keeping the photo is a separate tick at that moment.
// Also on this screen: skin-type questions (your answers only, never the camera), routine and ingredient suggestions
// from saved scans, patterns, the ingredient checker, "see a doctor" questions and the scan history with delete.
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
import { evidenceCard, sponsoredSlot, productsFor } from './beauty/evidence.js';
import { provider } from './skinface.js';
import { planHTML, holdActivity } from './longevity-plan.js';
import { guideHTML, thenNow, thenNowHTML } from './photo-guide.js'; // 23 Dec 2026: the written photo guide and the then-and-now view

let X = null, cam = null, scan = null, stopper = null;
// pending: a good scan waiting for Save / Discard ({ outcome, canvas, at }); poor: { text } of a failed scan;
// viewing: a saved check opened from History; view: 'zones' | 'original'; manual: camera unavailable.
let pending = null, poor = null, viewing = null, view = 'zones', manual = null, zoneOpen = null;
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
  stopScan();
  dropPending();
  poor = null; viewing = null; manual = null; zoneOpen = null; view = 'zones';
  P.wipeVisuals({ canvases: [$('#scCanvas')] });
  const r = $('#scResult'); if (r) { r.innerHTML = ''; r.hidden = true; }
}
function dropPending() { if (pending) P.wipeVisuals({ canvases: [pending.canvas] }); pending = null; }

/* ---------- Render ---------- */
export async function renderSkinCheck() {
  const s = st(), minor = BP.isMinor(X.S), last = saved().slice(-1)[0];
  $('#scIntro').innerHTML = `<div class="card-head"><b>Scan face</b><span class="muted small">on this phone</span></div>
    <p class="small" id="scLast" style="margin:0">${last ? `Last scan ${day(last.at)}: ${esc(SC.resultLines(last.zones)[0])}` : 'No saved scans yet.'}</p>
    <button class="cta" type="button" data-sc="front" id="scStart">Scan face</button>
    <p class="muted small" style="margin:0">Your camera opens next. Frames are checked on this phone and cleared when you leave. Nothing is kept unless you tap Save.</p>
    <div class="btn-row sc-links"><button type="button" class="linkbtn small" data-sc="back">Use the back camera</button><button type="button" class="linkbtn small" data-go="skinroutine">Routine</button><button type="button" class="linkbtn small" data-sc="history">History</button></div>
    ${guideHTML('face')}
    ${minor ? '<p class="small plan-short" style="margin:0">You are under 18: the questions and routine tips are for you too. Check any product with a parent or carer before you buy or use it.</p>' : ''}`;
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
  const zonesShown = K.ZONES.filter(z => item.zones[z.id]?.scores), withheldZones = K.ZONES.filter(z => !item.zones[z.id]?.scores);
  el.innerHTML = `<div class="card-head"><b>${pending ? 'Your scan' : `Scan of ${day(item.at)}`}</b><span class="muted small">${pending ? 'Not saved yet' : 'Saved on this phone'}</span></div>
    <div class="sc-map"><canvas id="scCanvas" aria-label="Your scan. Tap a zone to see what it shows."></canvas><p class="muted small" id="scNoPhoto" hidden style="margin:0">Photo not kept: numbers only.</p></div>
    <div class="chip-wrap" id="scView" role="group" aria-label="Picture"><button type="button" class="chip ${view === 'zones' ? 'on' : ''}" data-sc="view" data-view="zones" aria-pressed="${view === 'zones'}">Zones</button><button type="button" class="chip ${view === 'original' ? 'on' : ''}" data-sc="view" data-view="original" aria-pressed="${view === 'original'}">Original</button></div>
    <div class="stack" id="scSummary" style="gap:2px">${SC.resultLines(item.zones).map(l => `<p class="small" style="margin:0">${esc(l)}</p>`).join('')}</div>
    <div id="scZone" class="stack" style="gap:4px"><div class="chip-wrap">${zonesShown.map(z => `<button type="button" class="chip ${zoneOpen === z.id ? 'on' : ''}" data-zone="${z.id}">${esc(z.label)}</button>`).join('')}</div>
      ${withheldZones.length ? `<p class="muted small" style="margin:0">Not shown (not steady across the frames): ${esc(withheldZones.map(z => z.label).join(', '))}.</p>` : ''}
      <div id="scZoneDetail" class="stack" style="gap:2px"></div></div>
    <div class="stack" id="scTrend" style="gap:2px">${compareHTML(item)}</div>
    <p class="muted small" id="scLimit" style="margin:0">${esc(SC.SCAN_LIMIT)}</p>
    ${pending ? `<label class="check small"><input type="checkbox" id="scKeepNow" ${keepChecked() ? 'checked' : ''}> Also keep the photo on this phone</label>
      <div class="btn-row"><button type="button" class="cta" data-sc="save" id="scSave">Save</button><button type="button" class="ghost" data-sc="discard">Discard</button><button type="button" class="ghost" data-sc="front">Retake</button></div>`
      : `<div class="btn-row"><button type="button" class="ghost" data-sc="close">Close</button><button type="button" class="linkbtn del" data-sc="del" data-id="${item.id}">Delete this scan</button></div>`}`;
  if (zoneOpen) showZone(zoneOpen);
  drawMap(item);
}
// Same-view comparison: only with an earlier saved scan in similar light, dated.
function compareHTML(cur) {
  const prev = SC.comparableBefore(st().checks, cur.id ? cur : { ...cur, at: cur.at || Date.now() });
  if (!prev) return '<p class="muted small" style="margin:0">No earlier saved scan in similar light to compare with.</p>';
  const fair = CMP.comparable(CMP.fromFace(prev), CMP.fromFace(cur)); // camera, phone, make-up and filters, where recorded
  if (!fair.ok) return CMP.blockedHTML(fair.reasons, { id: 'scCmpBlocked', retake: 'data-sc="front"', pick: 'data-sc="history"' });
  const a = K.faceScores(prev.zones), b = K.faceScores(cur.zones);
  const rows = K.SIGNS.filter(s => !s.counted && a[s.id] != null && b[s.id] != null && K.signComparable(s.id, prev.zones, cur.zones)).map(s => { const d = b[s.id] - a[s.id]; return `${s.label} ${K.changeWord(s.id, d, prev.zones, cur.zones)}`; });
  return `<p class="small" style="margin:0">Against ${day(prev.at)} (similar light): ${esc(rows.join(', ') || 'nothing to compare')}.</p><p class="muted small" style="margin:0">Light, angle and camera move these too; under 8 points counts as about the same.</p>`;
}
async function drawMap(item) {
  const cv = $('#scCanvas'); if (!cv) return;
  let img = pending ? pending.canvas : null, polys = pending ? pending.outcome.polygons : item.polygons, bm = null;
  if (!img && item.photo) { try { const b = await getPhoto(item.id); if (b) img = bm = await createImageBitmap(b); } catch { img = null; } }
  if (cv !== $('#scCanvas')) { bm?.close?.(); return; } // the screen changed while the photo loaded
  if (!img || !polys) { cv.hidden = true; $('#scNoPhoto').hidden = false; $('#scView').hidden = true; bm?.close?.(); return; }
  const w = 360, h = Math.round(img.height / img.width * w), k = w / img.width; cv.width = w; cv.height = h; cv.hidden = false;
  const g = cv.getContext('2d'); g.drawImage(img, 0, 0, w, h); bm?.close?.();
  if (view === 'zones') for (const z of K.ZONES) {
    const pg = polys[z.id]; if (!pg || !item.zones[z.id]?.scores) continue;
    g.beginPath(); pg.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p.x * k, p.y * k)); g.closePath();
    if (zoneOpen === z.id) { g.fillStyle = 'rgba(255,255,255,.14)'; g.fill(); }
    g.strokeStyle = zoneOpen === z.id ? 'rgba(255,255,255,.95)' : 'rgba(255,255,255,.55)'; g.lineWidth = zoneOpen === z.id ? 2 : 1.25; g.stroke();
  }
  cv.onclick = e => { const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) * w / r.width / k, y = (e.clientY - r.top) * h / r.height / k; const hit = K.ZONES.find(z => polys[z.id] && item.zones[z.id]?.scores && K.inPoly(x, y, polys[z.id])); if (hit) { zoneOpen = hit.id; renderResult(); } };
}
function showZone(id) {
  const item = pending ? { zones: pending.outcome.zones } : viewing, box = $('#scZoneDetail'); if (!item || !box) return;
  const n = SC.zoneNote(id, item.zones[id]), name = K.ZONES.find(x => x.id === id)?.label || id;
  box.innerHTML = `<b class="small">${esc(name)}</b><p class="small" style="margin:0">${esc(n.observation)}</p><p class="muted small" style="margin:0">${esc(n.limit)}</p><p class="small" style="margin:0"><b>Next:</b> ${esc(n.next)}</p>`;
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
  return { type: t.type, sensitive: t.sensitive, typeWhy: t.why, concerns: c ? C.concernsFrom(c.zones) : {}, pregnant: BP.isPregnant(X.S), minor: BP.isMinor(X.S) };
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
    ${Object.entries(byFactor).map(([f, ls]) => { const F = PT.FACTORS[f]; return `<div class="stack ev-card" data-factor="${f}" style="gap:4px"><b class="small">${esc(F.label)}</b>${ls.map(l => `<p class="small" style="margin:0">${esc(l.text)}</p>`).join('')}<details><summary class="linkbtn small">More</summary><p class="muted small" style="margin:0">${esc(ls[0].basis)}</p><p class="small" style="margin:0">${esc(F.note)}</p><p class="muted small" style="margin:0">Source: ${esc(F.source)}</p></details></div>`; }).join('') || '<p class="muted small" style="margin:0">Not enough logged water, food, training or sleep around your scan days to compare yet.</p>'}`;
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
  const row = c => `<div class="row sc-hrow"><span class="small">${day(c.at)}: ${esc(SC.resultLines(c.zones)[0])}</span><span class="btn-row"><button type="button" class="linkbtn small" data-sc="open" data-id="${c.id}">View</button><button type="button" class="linkbtn small del" data-sc="del" data-id="${c.id}">Delete</button></span></div>`;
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
const progress = n => { const p = $('#scProgress'); if (p) { p.textContent = `Clear frames: ${n} of ${SC.FACE_SCAN.frames}`; p.style.setProperty('--p', `${Math.round(100 * n / SC.FACE_SCAN.frames)}%`); } };

async function startScan(facing) {
  stopScan(); dropPending(); poor = null; viewing = null; manual = null; zoneOpen = null; view = 'zones'; renderResult();
  cam ||= P.cameraSession({ onEnded: () => interrupt('Camera access ended. Nothing was saved.') });
  const v = $('#scVideo'); $('#scCam').hidden = false; say('Starting camera…'); progress(0);
  $('#scCam').scrollIntoView?.({ block: 'start' });
  let stream;
  try {
    if (!provider().onDevice) throw Object.assign(new Error('no model'), { code: 'nomodel' });
    stream = await cam.start({ video: { facingMode: facing === 'back' ? 'environment' : 'user', width: { ideal: 1280 }, height: { ideal: 960 } }, audio: false });
  } catch (e) {
    stopScan();
    manual = e?.code === 'nomodel' ? 'Face scanning is not available on this phone.' : 'Camera not available. Allow camera access in Settings to scan.';
    return renderResult();
  }
  if (!stream) return; // the person left while the permission prompt was open: the stream was already stopped
  const my = cam.generation;
  v.srcObject = stream; v.classList.toggle('mirror', facing !== 'back');
  try { await v.play(); } catch { /* autoplay blocked: frames still arrive on most phones */ }
  if (!cam.current(my)) return;
  scan = { facing, looks: [], prev: null, busy: false, timer: setInterval(tick, 250) };
  stopper = P.autoStop(why => interrupt(why === 'timeout' ? 'The scan timed out. Nothing was saved.' : 'Scan stopped when the app went to the background. Nothing was saved.'), { ms: SC.FACE_SCAN.timeoutMs });
  say('Fit your face in the oval.');
}
/** Camera off; every captured frame cleared. Safe to call any time. */
function stopScan() {
  if (scan) { clearInterval(scan.timer); P.wipeVisuals({ canvases: scan.looks.map(l => l.canvas) }); scan = null; }
  stopper?.dispose(); stopper = null;
  cam?.stop();
  P.wipeVisuals({ videos: [$('#scVideo')] });
  const el = $('#scCam'); if (el) el.hidden = true;
}
/** Background, timeout or the camera taken away: stop, clear the unsaved result too, and say so once. */
function interrupt(text) {
  stopScan(); dropPending(); P.wipeVisuals({ canvases: [$('#scCanvas')] });
  poor = { text }; renderResult();
}
async function tick() {
  if (!scan || scan.busy || !cam?.live) return;
  const v = $('#scVideo'); if (!v?.videoWidth) return;
  const active = scan, my = cam.generation; active.busy = true;
  try {
    // Live guidance on a small frame: face, distance, centre, pose, movement and light, one instruction at a time.
    const small = frame(v, v.videoWidth, v.videoHeight, 320), lm = await provider().landmarks(small, 'VIDEO', performance.now());
    if (scan !== active || !cam.current(my)) return;
    const q = SC.frameQuality({ lm, img: pixels(small), prev: active.prev, sharp: false });
    active.prev = { thumb: q.thumb }; P.wipeVisuals({ canvases: [small] });
    stopper?.touch();
    if (!q.ok) return say(q.reason.text);
    // A usable moment: score a full-size frame, after the same checks plus sharpness and the repeated-frame test.
    const full = frame(v, v.videoWidth, v.videoHeight), img = pixels(full), lmF = await provider().landmarks(full, 'IMAGE');
    if (scan !== active || !cam.current(my)) { P.wipeVisuals({ canvases: [full] }); return; }
    const qF = SC.frameQuality({ lm: lmF, img, sharp: true }), lastLook = active.looks[active.looks.length - 1], now = performance.now();
    if (!qF.ok) { P.wipeVisuals({ canvases: [full] }); return say(qF.reason.text); }
    if (lastLook && (SC.isRepeat(lastLook.sig, qF.sig) || now - lastLook.at < SC.FACE_SCAN.minGapMs)) { P.wipeVisuals({ canvases: [full] }); return; }
    const r = await provider().analyse(img, lmF);
    if (scan !== active || !cam.current(my)) { P.wipeVisuals({ canvases: [full] }); return; }
    if (r.grainLevel === 'heavy') { P.wipeVisuals({ canvases: [full] }); return say(K.GRAIN_TEXT.retake); } // 25 Dec 2026: grain is not skin
    active.looks.push({ at: now, sig: qF.sig, light: r.light, zones: r.zones, polygons: r.polygons, canvas: full });
    progress(active.looks.length); say(active.looks.length < SC.FACE_SCAN.frames ? 'Good. Hold still.' : 'Checking…');
    if (active.looks.length >= SC.FACE_SCAN.frames) finish(active);
  } catch {
    if (scan === active) interrupt('Face tracking could not run. Try again after the app has loaded.');
  } finally { active.busy = false; }
}
function finish(active) {
  const outcome = SC.aggregate(active.looks);
  const show = outcome.ok ? active.looks[outcome.frame].canvas : null;
  active.looks = active.looks.filter(l => l.canvas !== show); // the shown frame is kept for the result; the rest are cleared below
  stopScan();
  if (!outcome.ok) { poor = outcome.reason; P.wipeVisuals({ canvases: [show] }); }
  else { pending = { outcome, canvas: show, at: Date.now() }; keepNow = null; }
  renderResult();
  $('#scResult').scrollIntoView?.({ block: 'start' });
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
  s.checks.push(check);
  for (const old of K.thin(s.checks, MAX_CHECKS)) if (old.photo) delPhoto(old.id).catch(() => { old.photoOrphan = true; });
  X.persist(); dropPending(); zoneOpen = null;
  await renderSkinCheck();
  X.toast('Scan saved on this phone.' + photoNote);
}

/* ---------- Events ---------- */
async function onClick(e) {
  const t = e.target.closest('[data-sc],[data-zone],[data-quiz],[data-type]'); if (!t) return;
  const s = st(), act = t.dataset.sc;
  if (act === 'front' || act === 'back') return startScan(act);
  if (act === 'stop') { stopScan(); return renderResult(); }
  if (act === 'view') { view = t.dataset.view === 'original' ? 'original' : 'zones'; return renderResult(); }
  if (act === 'save') return saveScan();
  if (act === 'discard') { dropPending(); P.wipeVisuals({ canvases: [$('#scCanvas')] }); renderResult(); return X.toast('Discarded. Nothing was saved.'); }
  if (act === 'close') { viewing = null; zoneOpen = null; return renderResult(); }
  if (act === 'history') return $('#scHistory')?.scrollIntoView?.({ block: 'start' });
  if (act === 'manual') { const q = $('#scQuizBox'); if (q) { q.open = true; q.scrollIntoView?.({ block: 'start' }); } return; }
  if (act === 'open') { stopScan(); dropPending(); poor = null; manual = null; zoneOpen = null; viewing = s.checks.find(c => String(c.id) === t.dataset.id) || null; renderResult(); return $('#scResult').scrollIntoView?.({ block: 'start' }); }
  if (act === 'del') {
    const c = s.checks.find(x => String(x.id) === t.dataset.id); if (!c) return;
    if (typeof confirm === 'function' && !confirm(`Delete the scan of ${day(c.at)} from this phone?`)) return;
    if (c.photo) { try { await delPhoto(c.id); } catch { return X.toast('The photo could not be deleted, so the scan was kept. Try again.'); } }
    s.checks = s.checks.filter(x => x !== c); if (viewing === c) viewing = null; X.persist(); await renderSkinCheck(); return X.toast('Scan deleted.');
  }
  if (t.dataset.zone) { zoneOpen = t.dataset.zone; return renderResult(); }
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
    s.checks = []; viewing = null; BP.wipe(X.S, 'skin'); s.worries = {}; X.persist(); await renderSkinCheck(); X.toast('Skin scans deleted.');
  }
}
async function onChange(e) {
  const s = st();
  if (e.target.id === 'scKeepNow') { keepNow = !!e.target.checked; if (!keepNow && s.keepPhotos) { s.keepPhotos = false; X.persist(); } return; }
  if (e.target.dataset.worry) { s.worries[e.target.dataset.worry] = e.target.checked; BP.setConcerns(X.S, 'skin', s.worries); X.persist(); return renderWorry(); }
}
