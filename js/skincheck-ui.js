// Skin check screen (Longevity > Skin check): guided selfie with live light/angle checks, the zone map, what it
// reads, skin-type questions, routine and ingredient suggestions with their evidence, the user's own patterns, the
// product ingredient checker and "see a doctor" questions. Logic: js/skincheck.js (pixels), js/skincare.js (type,
// suggestions, checker), js/beauty/ (shared with hair: profile, patterns, evidence cards). Face model: js/skinface.js.
// Everything runs on the phone. Only numbers are stored (S.skinCheck); a photo is kept only if the user turns that
// on, in IndexedDB 'shred_skin' (wiped by "Delete all my data"). Photos are not put in the backup file.
import * as K from './skincheck.js';
import * as C from './skincare.js';
import * as BP from './beauty/profile.js';
import * as PT from './beauty/patterns.js';
import { evidenceCard, sponsoredSlot, productsFor } from './beauty/evidence.js';
import { provider } from './skinface.js';
import { planHTML } from './longevity-plan.js';

let X = null, cam = null, last = null; // last: { check, image (canvas), polygons } for the check just taken
const $ = q => document.querySelector(q);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const day = t => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
const st = () => { const s = (X.S.skinCheck ||= {}); s.checks ||= []; s.keepPhotos ??= false; s.worries ||= {}; return s; };
// A check is a few hundred bytes without its photo, so years fit; past the limit the history is thinned, never the start.
const MAX_CHECKS = 400, MAX_SIDE = 1280;
const PATTERN_SIGNS = K.SIGNS.filter(s => ['breakouts', 'pores', 'shine', 'redness'].includes(s.id));

/* ---------- Photo storage (only when the user turns it on) ---------- */
const db = () => new Promise((res, rej) => { const r = indexedDB.open('shred_skin', 1); r.onupgradeneeded = () => r.result.createObjectStore('photos'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
const idb = async (mode, fn) => { const d = await db(); try { return await new Promise((res, rej) => { const t = d.transaction('photos', mode), q = fn(t.objectStore('photos')); t.oncomplete = () => res(q?.result); t.onerror = () => rej(t.error); }); } finally { d.close(); } };
const putPhoto = (id, blob) => idb('readwrite', s => s.put(blob, 'chk' + id));
const getPhoto = id => idb('readonly', s => s.get('chk' + id));
const delPhoto = id => idb('readwrite', s => s.delete('chk' + id)).catch(() => {});

export function initSkinCheck(x) {
  X = x;
  const root = $('#skincheck');
  root.addEventListener('click', onClick);
  root.addEventListener('change', onChange);
}
/** Leaving the screen stops the camera. */
export function leaveSkinCheck() { stopCam(); }

/* ---------- Render ---------- */
export async function renderSkinCheck() {
  const s = st(), minor = BP.isMinor(X.S);
  $('#scIntro').innerHTML = `<div class="card-head"><b>Take a skin check</b><span class="muted small">on this phone only</span></div>
    <p class="small" style="margin:0">Clean face, no make-up, facing a window.</p>
    <div class="btn-row"><button class="cta" type="button" data-sc="front">Front camera</button><button class="ghost" type="button" data-sc="back">Back camera (sharper)</button></div>
    <label class="ghost sk-file">Choose a photo<input type="file" id="scFile" accept="image/*" hidden></label>
    <label class="check small"><input type="checkbox" id="scKeep" ${s.keepPhotos ? 'checked' : ''}> Keep my check photos on this phone (off: only the numbers are kept)</label>
    <details><summary class="linkbtn small">More</summary><p class="small" style="margin:0">A photo of your face, read on this phone. It maps your forehead, cheeks, nose, chin and under-eyes and scores what the camera can see. A cosmetic record for comparing your own photos.</p>${canSeeHTML()}</details>`;
  $('#scCam').hidden = !cam;
  renderResult(); renderType(); renderRecs(); renderWorry(); renderIngr(); renderHistory();
  await renderPatterns();
  if (minor) $('#scIntro').insertAdjacentHTML('beforeend', '<p class="small plan-short" style="margin:0">You are under 18: the questions and routine tips are for you too. Check any product with a parent or carer before you buy or use it.</p>');
}
const canSeeHTML = () => `<div class="stack" style="gap:6px"><b class="small">It can see</b><ul class="sk-list">${K.CAN_SEE.can.map(x => `<li class="small">${esc(x)}</li>`).join('')}</ul>
  <b class="small">It can't see</b><ul class="sk-list">${K.CAN_SEE.cant.map(x => `<li class="small">${esc(x)}</li>`).join('')}</ul>
  <b class="small">For the clearest photo</b><ul class="sk-list">${K.CAN_SEE.tips.map(x => `<li class="small">${esc(x)}</li>`).join('')}</ul>
  <p class="muted small" style="margin:0">The scores use fixed rules on the photo's pixels, not a dermatologist's check.</p></div>`;

function latest() { const xs = st().checks; return xs[xs.length - 1] || null; }

function renderResult() {
  const c = last?.check || latest(), el = $('#scResult');
  if (!c) { el.hidden = true; return; }
  el.hidden = false;
  const fs = K.faceScores(c.zones), fc = K.faceCounts(c.zones), sum = K.summary(c.zones), tr = K.trend(st().checks);
  const bar = s => fs[s.id] == null ? '' : `<div class="lg-dom sc-sign" data-sign="${s.id}"><span>${esc(s.label)}</span><div class="bar"><i style="width:${fs[s.id]}%"></i></div><b>${s.counted ? `${fc[s.id] ?? 0}` : fs[s.id]}</b></div>`;
  el.innerHTML = `<div class="card-head"><b>Your skin check</b><span class="muted small">${day(c.at)}${c.lightOk === false ? ' · light not ideal' : ''}</span></div>
    <div class="sc-map"><canvas id="scCanvas" aria-label="Your photo with the face zones. Tap a zone to see its readings."></canvas>${last?.image || c.photo ? '' : '<p class="muted small" id="scNoPhoto">Photo not kept: numbers only.</p>'}</div>
    <div id="scZone" class="stack" style="gap:4px"><p class="muted small" style="margin:0">Tap a zone on the photo, or a zone name, to see its readings.</p>
      <div class="chip-wrap">${K.ZONES.filter(z => c.zones[z.id]).map(z => `<button type="button" class="chip" data-zone="${z.id}">${esc(z.label)}</button>`).join('')}</div></div>
    <div class="stack" id="scSummary" style="gap:4px"><span class="eyebrow">Most noticeable in this photo</span>${sum.map(x => `<p class="small" style="margin:0">${esc(x.text)}</p>`).join('')}</div>
    <div class="lg-doms" id="scBars">${K.SIGNS.map(bar).join('')}</div>
    <details><summary class="linkbtn small">More</summary><p class="muted small" style="margin:4px 0 0">Each score is 0 to 100: how visible that sign is in this photo, compared with the rest of your own face. Small dark dots and small red spots show the number counted. Light, angle and camera change the numbers.</p></details>
    ${c.lightOk === false ? '<p class="small plan-short" style="margin:0">The light or angle in this photo was not ideal, so it is not used for comparisons.</p>' : ''}
    <div class="stack" id="scTrend" style="gap:4px"><span class="eyebrow">Compared with last time</span>${trendHTML(tr)}</div>
    <div class="stack" id="scSince" style="gap:4px"><span class="eyebrow">Since your first check</span>${sinceHTML(K.sinceStart(st().checks))}</div>
    ${habitsHTML(C.habitsFor(fs, fc))}`;
  drawMap(c);
}
// One small line per sign from the first check to now. Lower means less visible.
function spark(points) {
  const w = 120, h = 28, t0 = points[0].at, t1 = points[points.length - 1].at || t0 + 1, span = Math.max(1, t1 - t0);
  const xy = points.map(p => `${Math.round((p.at - t0) / span * (w - 4)) + 2},${Math.round(h - 2 - p.v / 100 * (h - 4))}`).join(' ');
  const [lx, ly] = xy.split(' ').pop().split(',');
  return `<svg class="sc-spark" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><polyline points="${xy}" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><circle cx="${lx}" cy="${ly}" r="2.5" fill="currentColor"/></svg>`;
}
// Food and everyday habits for the signs that stood out (score 50+), with where each comes from.
function habitsHTML(hs) {
  if (!hs.length) return '';
  const label = id => K.SIGNS.find(x => x.id === id)?.label.toLowerCase() || id;
  return `<div class="stack" id="scHabits" style="gap:6px"><span class="eyebrow">Food and habits worth trying</span>
    ${hs.map(h => `<div class="stack" data-habit="${h.id}" style="gap:2px"><p class="small" style="margin:0">${esc(h.text)}</p><span class="muted small">For: ${esc(h.for.map(label).join(', '))}</span></div>`).join('')}
    <details><summary class="linkbtn small">Where this comes from</summary>${hs.map(h => `<p class="muted small" style="margin:4px 0 0">${esc(h.source)}</p>`).join('')}</details>
    <p class="muted small" style="margin:0">These are patterns from studies, not a promise. ${esc(C.ALWAYS)}</p></div>`;
}
function sinceHTML(ss) {
  if (!ss) return '<p class="muted small" style="margin:0">Your first check is your starting point. From your second check on, every sign gets a line from where you started to now.</p>';
  const sp = Object.fromEntries(ss.series.map(x => [x.id, x.points]));
  return `<p class="muted small" style="margin:0">${day(ss.base.at)} to ${day(ss.cur.at)}: ${ss.days} days, ${ss.count} checks. Lower is less visible.</p>
    ${ss.rows.map(r => `<div class="sc-since-row" data-sign="${r.id}"><span class="small">${esc(r.label)}: ${r.start} → ${r.now} <span class="muted">(${esc(r.word)})</span></span>${sp[r.id] ? spark(sp[r.id]) : ''}</div>`).join('')}
    <p class="muted small" style="margin:0">${esc(ss.note)}</p>`;
}
function trendHTML(tr) {
  if (!tr || (!tr.prev && !tr.note)) return '<p class="muted small" style="margin:0">After your next check in similar light, changes show here.</p>';
  if (!tr.prev) return `<p class="muted small" style="margin:0">${esc(tr.note)}</p>`;
  return `<p class="muted small" style="margin:0">Against ${day(tr.prev.at)} (similar light).</p>${tr.rows.map(r => `<p class="small" style="margin:0">${esc(r.label)}: ${r.before} → ${r.now} <span class="muted">(${esc(r.word)})</span></p>`).join('')}<p class="muted small" style="margin:0">${esc(tr.note)}</p>`;
}
const zoneColour = z => { const v = Math.max(0, ...Object.values(z?.scores || {}).filter(x => x != null)); return v >= 75 ? '255,120,90' : v >= 50 ? '255,190,80' : v >= 25 ? '120,200,255' : '120,230,160'; };
async function drawMap(c) {
  const cv = $('#scCanvas'); if (!cv) return;
  let img = last?.check === c ? last.image : null, polys = last?.check === c ? last.polygons : c.polygons;
  if (!img && c.photo) { try { const b = await getPhoto(c.id); if (b) img = await createImageBitmap(b); } catch { img = null; } }
  if (!img || !polys) { cv.hidden = true; return; }
  const w = 360, h = Math.round(img.height / img.width * w), k = w / img.width; cv.width = w; cv.height = h; cv.hidden = false;
  const g = cv.getContext('2d'); g.drawImage(img, 0, 0, w, h);
  for (const z of K.ZONES) {
    const pg = polys[z.id]; if (!pg || !c.zones[z.id]) continue;
    g.beginPath(); pg.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p.x * k, p.y * k)); g.closePath();
    const col = zoneColour(c.zones[z.id]); g.fillStyle = `rgba(${col},.28)`; g.fill(); g.strokeStyle = `rgba(${col},.95)`; g.lineWidth = 2; g.stroke();
  }
  cv.onclick = e => { const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) * w / r.width / k, y = (e.clientY - r.top) * h / r.height / k; const hit = K.ZONES.find(z => polys[z.id] && K.inPoly(x, y, polys[z.id])); if (hit) showZone(hit.id); };
}
function showZone(id) {
  const c = last?.check || latest(), z = c?.zones?.[id], name = K.ZONES.find(x => x.id === id)?.label || id;
  const box = $('#scZoneDetail') || (() => { $('#scZone').insertAdjacentHTML('beforeend', '<div id="scZoneDetail" class="stack" style="gap:4px"></div>'); return $('#scZoneDetail'); })();
  if (!z?.scores) { box.innerHTML = `<b class="small">${esc(name)}</b><p class="muted small" style="margin:0">Not enough skin was visible here (hair, glasses or shadow).</p>`; return; }
  box.innerHTML = `<b class="small">${esc(name)}</b>${K.SIGNS.filter(s => z.scores[s.id] != null).map(s => `<p class="small" style="margin:0">${esc(s.label)}: <b>${s.counted ? `${z.counts?.[s.id] ?? 0} counted` : `${z.scores[s.id]}/100`}</b> <span class="muted">${esc(K.level(z.scores[s.id]))}</span></p>`).join('')}`;
}

/* ---------- Skin type ---------- */
function renderType() {
  const b = BP.beauty(X.S).skin, t = BP.skinType(X.S), a = X.draftQuiz || b.answers || {};
  const q = C.QUIZ.map(Q => `<fieldset class="sc-q"><legend class="small"><b>${esc(Q.q)}</b></legend><div class="chip-wrap">${Q.a.map(A => `<button type="button" class="chip ${a[Q.id] === A.v ? 'on' : ''}" data-quiz="${Q.id}|${A.v}" aria-pressed="${a[Q.id] === A.v}">${esc(A.label)}</button>`).join('')}</div></fieldset>`).join('');
  $('#scType').innerHTML = `<div class="card-head"><b>Your skin type</b><span class="muted small">${t.type ? (t.source === 'chosen' ? 'your choice' : 'suggested') : '5 questions'}</span></div>
    ${t.type ? `<p style="margin:0" id="scTypeNow"><b>${t.source === 'suggested' ? 'Suggested: ' : ''}${esc(C.TYPES[t.type])}${t.sensitive ? ', sensitive' : ''}</b></p><p class="muted small" style="margin:0">Why: ${esc(t.why.join('; '))}.</p>` : '<p class="muted small" style="margin:0">Answer 5 questions for a suggested type.</p>'}
    <details ${t.type ? '' : 'open'} id="scQuizBox"><summary class="linkbtn small">${t.type ? 'Answer again' : 'Questions'}</summary>${q}<button type="button" class="cta" data-sc="quizSave">See my suggested type</button></details>
    ${t.type ? `<div class="stack" style="gap:4px"><span class="small">Not right? Choose your own:</span><div class="chip-wrap">${Object.entries(C.TYPES).map(([k, v]) => `<button type="button" class="chip ${t.type === k ? 'on' : ''}" data-type="${k}">${v}</button>`).join('')}<button type="button" class="chip ${t.sensitive ? 'on' : ''}" data-type="sensitive">Sensitive</button></div></div>` : ''}`;
}

/* ---------- Recommendations ---------- */
function recContext() {
  const t = BP.skinType(X.S), c = latest();
  return { type: t.type, sensitive: t.sensitive, typeWhy: t.why, concerns: c && c.lightOk !== false ? C.concernsFrom(c.zones) : {}, pregnant: BP.isPregnant(X.S), minor: BP.isMinor(X.S) };
}
function renderRecs() {
  const ctx = recContext(), r = BP.forPlanning(C.recommend(ctx), X.S), sponsored = r.ingredients.flatMap(i => productsFor(i.id)).find(p => p.sponsored);
  const lc = latest(), okc = lc && lc.lightOk !== false, extra = C.skinPlan(okc ? K.faceScores(lc.zones) : {}, okc ? K.faceCounts(lc.zones) : {}, { minor: ctx.minor });
  $('#scRecs').innerHTML = `<div class="card-head"><b>Your skin plan</b><span class="muted small">care, food, habits, moves</span></div>
    <div class="lp-part" data-lppart="care"><div class="lp-head"><span class="lp-icon" aria-hidden="true">✦</span><b>Care</b><span class="muted small">ingredients, not brands</span></div>
    <span class="eyebrow">Every day</span>${r.routine.map(evidenceCard).join('')}
    ${r.ingredients.length ? `<span class="eyebrow">For what your check or answers showed</span>${r.ingredients.map(evidenceCard).join('')}` : `<p class="muted small" style="margin:0">${latest() ? 'Nothing in your last check or answers called for more than the basics.' : 'Take a check and answer the questions to see ingredient suggestions.'}</p>`}
    ${r.notes.map(n => `<p class="small" style="margin:0">${esc(n)}</p>`).join('')}
    ${sponsoredSlot(ctx.minor ? null : sponsored)}
    <p class="muted small" style="margin:0">Try one new product at a time.</p></div>
    ${planHTML({ ...extra }, { id: 'scx', title: 'Food, habits and moves', lead: okc ? 'Picked for what your last check showed.' : 'The basics. Take a check to fit these to your skin.' }).replace('class="card lp-plan"', 'class="lp-plan lp-inner"')}
    <p class="small" style="margin:0" id="scAlways"><b>${esc(C.ALWAYS)}</b></p>`;
}

/* ---------- Patterns with the rest of the app ---------- */
async function renderPatterns() {
  const el = $('#scPatterns'), checks = st().checks.filter(c => c.lightOk !== false);
  if (checks.length < PT.MIN.checks) { el.innerHTML = `<div class="card-head"><b>Your patterns</b></div><p class="muted small" style="margin:0">Shows after ${PT.MIN.checks} checks over ${PT.MIN.days} days. You have ${checks.length}.</p>`; return; }
  const rowsIn = checks.map(c => ({ at: c.at, values: { ...K.faceScores(c.zones), ...K.faceCounts(c.zones) } }));
  const keys = [...new Set(rowsIn.flatMap(r => [0, 1, 2].map(i => PT.dayKey(r.at - i * 864e5))))];
  const rows = PT.readingRows(rowsIn, PT.lifestyleDays(X.S, X.N, keys)), links = PT.patternLinks(rows, PATTERN_SIGNS);
  let cyc = null; try { const tags = await X.cycleTags?.(rows.map(r => r.key)); cyc = tags ? PT.cyclePattern(rows, tags, PATTERN_SIGNS.filter(s => ['breakouts', 'shine'].includes(s.id))) : null; } catch { cyc = null; }
  const byFactor = {}; for (const l of links) (byFactor[l.factor] ||= []).push(l);
  el.innerHTML = `<div class="card-head"><b>Your patterns</b><span class="muted small">your own records</span></div>
    ${cyc ? `<div class="stack ev-card" id="scCycle" style="gap:4px"><b class="small">Cycle</b>${cyc.lines.map(l => `<p class="small" style="margin:0">${esc(l.text)}</p>`).join('')}<p class="muted small" style="margin:0">${esc(cyc.basis)}</p><p class="small" style="margin:0">${esc(cyc.note)}</p><p class="muted small" style="margin:0">${esc(cyc.source)}</p></div>` : ''}
    ${Object.entries(byFactor).map(([f, ls]) => { const F = PT.FACTORS[f]; return `<div class="stack ev-card" data-factor="${f}" style="gap:4px"><b class="small">${esc(F.label)}</b>${ls.map(l => `<p class="small" style="margin:0">${esc(l.text)}</p>`).join('')}<details><summary class="linkbtn small">More</summary><p class="muted small" style="margin:0">${esc(ls[0].basis)}</p><p class="small" style="margin:0">${esc(F.note)}</p><p class="muted small" style="margin:0">Source: ${esc(F.source)}</p></details></div>`; }).join('') || '<p class="muted small" style="margin:0">Not enough logged water, food, training or sleep around your check days to compare yet.</p>'}`;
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
  const t = BP.skinType(X.S), latestC = latest(), fc = latestC ? K.faceCounts(latestC.zones) : {}, pf = ingPrefs();
  return { sensitive: t.sensitive, type: t.type, pregnant: BP.isPregnant(X.S), trying: BP.avoidsProducts(X.S) && !BP.isPregnant(X.S), breakoutProne: (fc.breakouts || 0) >= 3, itchy: !!pf.itchy, darkMarks: !!pf.darkMarks, halal: pf.halal === true };
}
function ingForLine(w) {
  const bits = [w.type && C.TYPES[w.type], w.sensitive && 'sensitive', w.breakoutProne && 'breaks out easily', w.itchy && 'itchy patches', w.darkMarks && 'marks that stay', w.pregnant && 'pregnant or breastfeeding', w.trying && 'trying for a baby', w.halal && 'halal'].filter(Boolean);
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

/* ---------- History ---------- */
function renderHistory() {
  const xs = st().checks;
  $('#scHistory').innerHTML = `<div class="card-head"><b>Your checks</b><span class="muted small">${xs.length} on this phone</span></div>
    ${(() => { const row = c => `<p class="small" style="margin:0">${day(c.at)}: ${esc(K.summary(c.zones)[0].text)}${c.lightOk === false ? ' <span class="muted">(light not ideal)</span>' : ''}</p>`, rev = xs.slice().reverse();
      return rev.slice(0, 6).map(row).join('') + (rev.length > 6 ? `<details id="scAll"><summary class="linkbtn small">All ${rev.length} checks, back to your first</summary>${rev.slice(6).map(row).join('')}</details>` : ''); })() || '<p class="muted small" style="margin:0">None yet.</p>'}
    <p class="muted small" style="margin:0">Kept on this phone only.</p>
    ${xs.length ? '<button type="button" class="linkbtn del" data-sc="wipe">Delete all my skin checks</button>' : ''}`;
}

/* ---------- Taking a check ---------- */
async function startCam(facing) {
  stopCam();
  const v = $('#scVideo'); $('#scCam').hidden = false; $('#scCamMsg').textContent = 'Starting the camera…'; $('#scSnap').disabled = true;
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing === 'back' ? 'environment' : 'user', width: { ideal: 1280 }, height: { ideal: 960 } }, audio: false });
    v.srcObject = stream; v.classList.toggle('mirror', facing !== 'back'); await v.play();
    cam = { stream, facing, good: 0, timer: null, busy: false, auto: facing === 'back' };
    $('#scAuto').checked = cam.auto;
    $('#scCamTip').textContent = facing === 'back' ? 'Back camera: ask someone to hold the phone, or prop it up. It takes the photo by itself once everything is ready.' : 'Fit your face in the oval. The button turns on when the light and angle are right.';
    cam.timer = setInterval(tick, 200);
  } catch { $('#scCamMsg').textContent = 'The camera could not start. Allow camera access in Settings, or choose a photo instead.'; }
}
function stopCam() { if (!cam) return; clearInterval(cam.timer); cam.stream?.getTracks().forEach(t => t.stop()); const v = $('#scVideo'); if (v) v.srcObject = null; cam = null; const el = $('#scCam'); if (el) el.hidden = true; }
const frame = (src, w, h, maxSide = MAX_SIDE) => { const k = Math.min(1, maxSide / Math.max(w, h)), c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k); c.getContext('2d').drawImage(src, 0, 0, c.width, c.height); return c; };
async function tick() {
  if (!cam || cam.busy) return; const v = $('#scVideo'); if (!v.videoWidth) return;
  cam.busy = true;
  try {
    const small = frame(v, v.videoWidth, v.videoHeight, 320), lm = await provider().landmarks(small, 'VIDEO', performance.now());
    const pose = K.poseCheck(lm, small.width, small.height), light = lm ? K.lightCheck(K.lightStats(small.getContext('2d').getImageData(0, 0, small.width, small.height), lm)) : { ok: false, issues: [] };
    const issues = [...pose.issues, ...light.issues.filter(i => i.id !== 'noface')], ok = pose.ok && light.ok;
    cam.good = ok ? cam.good + 1 : 0;
    $('#scChecks').innerHTML = [['Face found', !pose.issues.some(i => i.id === 'noface')], ['Distance', !pose.issues.some(i => ['far', 'close'].includes(i.id))], ['Centred', !pose.issues.some(i => i.id === 'centre')], ['Facing the camera', !pose.issues.some(i => ['tilt', 'turn', 'pitch'].includes(i.id))], ['Light', light.ok]].map(([t, y]) => `<li class="small ${y ? 'ok' : 'hot'}">${y ? '✓' : '•'} ${t}</li>`).join('');
    $('#scCamMsg').textContent = ok ? (cam.good >= 3 ? 'Ready. Hold still.' : 'Nearly there. Hold still.') : issues[0]?.text || 'Fit your face in the oval.';
    $('#scSnap').disabled = cam.good < 3;
    if (cam.auto && cam.good >= 8) await capture();
  } catch { $('#scCamMsg').textContent = 'The face model could not load on this phone. Choose a photo instead.'; }
  finally { if (cam) cam.busy = false; }
}
async function capture() {
  const v = $('#scVideo'); if (!v?.videoWidth) return;
  const c = frame(v, v.videoWidth, v.videoHeight); stopCam(); await analyse(c, 'camera');
}
async function analyse(canvas, source) {
  $('#scResult').hidden = false; $('#scResult').innerHTML = '<p class="muted small" style="margin:0" id="scBusy">Reading your photo on this phone…</p>';
  let lm = null; try { lm = await provider().landmarks(canvas, 'IMAGE'); } catch { lm = null; }
  if (!lm) { $('#scResult').innerHTML = '<p class="small" style="margin:0" id="scNoFace">No face found in that photo. Use a clear, front-on photo of your face.</p>'; return; }
  const img = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height), pose = K.poseCheck(lm, canvas.width, canvas.height);
  const r = await provider().analyse(img, lm), light = K.lightCheck(r.light), s = st();
  const check = { id: Date.now(), at: Date.now(), source, provider: provider().id, light: r.light, lightOk: light.ok && pose.ok, zones: Object.fromEntries(Object.entries(r.zones).map(([k, z]) => [k, { scores: z.scores, counts: z.counts }])) };
  if (s.keepPhotos) { try { const blob = await new Promise(res => canvas.toBlob(res, 'image/jpeg', 0.8)); await putPhoto(check.id, blob); check.photo = true; check.polygons = r.polygons; } catch { check.photo = false; } }
  s.checks.push(check); for (const old of K.thin(s.checks, MAX_CHECKS)) if (old.photo) delPhoto(old.id);
  last = { check, image: canvas, polygons: r.polygons };
  X.persist();
  if (!check.lightOk) X.toast([...pose.issues, ...light.issues][0]?.text || 'Light or angle not ideal: saved, but not used for comparisons.');
  await renderSkinCheck();
  $('#scResult').scrollIntoView?.({ block: 'start' });
}

/* ---------- Events ---------- */
async function onClick(e) {
  const t = e.target.closest('[data-sc],[data-zone],[data-quiz],[data-type]'); if (!t) return;
  const s = st(), act = t.dataset.sc;
  if (act === 'front' || act === 'back') return startCam(act);
  if (act === 'snap') return capture();
  if (act === 'stop') return stopCam();
  if (t.dataset.zone) return showZone(t.dataset.zone);
  if (t.dataset.quiz) { const [q, v] = t.dataset.quiz.split('|'); X.draftQuiz = { ...(X.draftQuiz || BP.beauty(X.S).skin.answers || {}), [q]: v }; renderType(); $('#scQuizBox').open = true; return; }
  if (act === 'quizSave') {
    const a = X.draftQuiz || BP.beauty(X.S).skin.answers || {}, c = latest(), sug = C.suggestType(a, c && c.lightOk !== false ? c.zones : null);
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
  if (act === 'wipe' && (typeof confirm !== 'function' || confirm('Delete all your skin checks (and any kept check photos) from this phone?'))) {
    await Promise.all(s.checks.filter(c => c.photo).map(c => delPhoto(c.id))); s.checks = []; last = null; BP.wipe(X.S, 'skin'); s.worries = {}; X.persist(); await renderSkinCheck(); X.toast('Skin checks deleted');
  }
}
async function onChange(e) {
  const s = st();
  if (e.target.id === 'scKeep') {
    s.keepPhotos = e.target.checked;
    if (!s.keepPhotos) { await Promise.all(s.checks.filter(c => c.photo).map(c => delPhoto(c.id))); s.checks.forEach(c => { c.photo = false; delete c.polygons; }); }
    X.persist(); return X.toast(s.keepPhotos ? 'Check photos will be kept on this phone' : 'Check photos deleted; only numbers are kept');
  }
  if (e.target.id === 'scAuto' && cam) { cam.auto = e.target.checked; return; }
  if (e.target.dataset.worry) { s.worries[e.target.dataset.worry] = e.target.checked; BP.setConcerns(X.S, 'skin', s.worries); X.persist(); return renderWorry(); }
  if (e.target.id === 'scFile' && e.target.files?.[0]) {
    try { const bm = await createImageBitmap(e.target.files[0]); await analyse(frame(bm, bm.width, bm.height), 'photo'); }
    catch { X.toast('Couldn\'t read that photo. Try another.'); }
    e.target.value = '';
  }
}
