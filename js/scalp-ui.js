// Scalp scanner screen (prototype, flag `scalpScanner`, OFF by default). Opened from the Hair screen's photo card.
// Logic in js/scalp.js. Photos stay on this phone: pictures in this phone's own storage (IndexedDB 'shred_scalp'),
// never uploaded, never in the backup file; the app store keeps only dates, light readings, the person's answers and
// the two photo estimates (S.beauty.hair.scalp). "Delete all my data" clears both (js/app.js APP_DBS).
import * as SC from './scalp.js';
import * as H from './hair.js';
import { beauty, isMinor } from './beauty/profile.js';
import { readProtoFlags } from './proto-flags.js';
import { SEE_WHO } from './beauty/focus.js';
import { planHTML, resultHTML } from './longevity-plan.js';

let X = null, view = 'crown', picked = false, cam = null, shot = null, cmp = { a: null, b: null, mode: 'slide' }, urls = [];
const $ = q => document.querySelector(q);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const day = t => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const W = 600, Hh = 800, AW = 240, AH = 320; // saved picture (3:4) and the size every estimate is read at
const st = () => { const h = beauty(X.S).hair; h.scalp ||= {}; h.scalp.scans ||= []; h.scalp.setup ||= {}; return h.scalp; };
export const scannerOn = () => !!readProtoFlags().scalpScanner;

/* ---------- This phone's picture storage ---------- */
const db = () => new Promise((res, rej) => { const r = indexedDB.open('shred_scalp', 1); r.onupgradeneeded = () => r.result.createObjectStore('photos'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
const tx = async (mode, fn) => { const d = await db(); try { return await new Promise((res, rej) => { const t = d.transaction('photos', mode), out = fn(t.objectStore('photos')); t.oncomplete = () => res(out?.result); t.onerror = () => rej(t.error); }); } finally { d.close(); } };
const put = (id, blob) => tx('readwrite', s => s.put(blob, id));
const get = id => tx('readonly', s => s.get(id));
const wipe = () => tx('readwrite', s => s.clear());
async function urlOf(id) { try { const b = await get(id); if (!b) return ''; const u = URL.createObjectURL(b); urls.push(u); return u; } catch { return ''; } }
const freeUrls = () => { urls.forEach(u => URL.revokeObjectURL(u)); urls = []; };

export function initScalp(x) {
  X = x;
  const el = $('#scalp'); el.addEventListener('click', onClick); el.addEventListener('change', onChange); el.addEventListener('input', onInput);
}
export function leaveScalp() { stopCam(); shot = null; ratingsNow = {}; const r = $('#spReview'); if (r) r.hidden = true; } // an unsaved photo is dropped on leaving

/* ---------- Drawing ---------- */
const GUIDE = {
  circle: '<circle cx="150" cy="200" r="88" class="sp-g"/>',
  parting: '<line x1="150" y1="70" x2="150" y2="330" class="sp-g sp-dash"/>',
  hairline: '<path d="M40 190 Q150 110 260 190" class="sp-g"/>',
  temple: '<path d="M80 250 Q120 160 220 130" class="sp-g"/>',
};
const guideSVG = v => `<svg class="sp-guide" viewBox="0 0 300 400" aria-hidden="true">${GUIDE[v.guide]}${v.measure.length ? '<rect x="75" y="125" width="150" height="150" class="sp-box"/>' : ''}</svg>`;

export async function renderScalp() {
  freeUrls();
  const on = scannerOn(), kid = isMinor(X.S);
  $('#spOff').hidden = on && !kid; $('#spMain').hidden = !on || kid;
  $('#spOff').innerHTML = kid ? '<p class="small" style="margin:0">The scalp scanner is for adults. Your Hair page has tips for you.</p>'
    : '<p class="small" style="margin:0" id="spOffText">The scalp scanner is a prototype and is switched off.</p>';
  if (!on || kid) return stopCam();
  await reread();
  const s = st(), pl = SC.plan(s.scans, s.setup.focus || 'both');
  if (!picked && pl.views.length) view = pl.views[0]; // open on the first photo due
  const v = SC.viewById(view), names = ids => ids.map(id => SC.viewById(id).short.toLowerCase()).join(', ');
  $('#spIntro').innerHTML = `<div class="card-head"><b>Photos the same way each time</b><span class="muted small">prototype</span></div>
    <div class="hr-q"><span class="small"><b>What do you want to track?</b></span><div class="chips-wrap" role="group" aria-label="What do you want to track">${Object.entries(SC.FOCUS).map(([id, f]) => `<button type="button" class="mchip${(s.setup.focus || 'both') === id ? ' on' : ''}" aria-pressed="${(s.setup.focus || 'both') === id}" data-spfocus="${id}">${esc(f.label)}</button>`).join('')}</div>
    <p class="muted small" style="margin:0">Those photos once a month; the others every 3 months so nothing is missed.</p></div>
    <p class="small" style="margin:0" id="spPlan">${pl.views.length ? `<b>Due now: ${pl.views.length} photo${pl.views.length === 1 ? '' : 's'}</b> (${esc(names(pl.views))})${pl.full && !s.scans.length ? '. The first time takes all five, as your starting point.' : '.'}` : '<b>Nothing due.</b> Your next photos are due next month.'} Each one is taken by itself once it is sharp, well lit, held still and lined up with last time.</p>
    <details class="small"><summary class="linkbtn small">Keep them comparable</summary><ul class="sk-list">${SC.SAME_EVERY_TIME.map(x => `<li class="small">${esc(x)}</li>`).join('')}</ul><p class="muted small" style="margin:4px 0 0">Source: ${esc(SC.SRC.imaging)}</p></details>
    <div class="hr-q"><span class="small"><b>Your hair against your scalp</b></span><div class="chips-wrap" role="group" aria-label="Your hair against your scalp">${[['darker', 'Hair darker than scalp'], ['lighter', 'Hair lighter than scalp'], ['same', 'They look alike']].map(([id, t]) => `<button type="button" class="mchip${s.setup.tone === id ? ' on' : ''}" aria-pressed="${s.setup.tone === id}" data-sptone="${id}">${t}</button>`).join('')}</div>
    <p class="muted small" style="margin:0">Used only to tell hair from scalp in the photo.</p></div>
    <p class="muted small" style="margin:0">Photos stay on this phone. They are not uploaded and not in the backup file.</p>`;

  $('#spViews').innerHTML = `<div class="card-head"><b>Choose a view</b></div><div class="sp-views" role="group" aria-label="Views">${SC.VIEWS.map(x => { const l = SC.latestOf(s.scans, x.id), d = pl.views.includes(x.id);
    return `<button type="button" class="mchip${x.id === view ? ' on' : ''}" aria-pressed="${x.id === view}" data-spview="${x.id}">${esc(x.short)} <span class="muted">${d ? 'due' : l ? day(l.at).replace(/ \d{4}$/, '') : 'new'}</span></button>`; }).join('')}</div>`;

  const last = SC.latestOf(s.scans, view), ghost = last ? await urlOf(last.id) : '';
  $('#spCapture').innerHTML = `<div class="card-head"><b>${esc(v.title)}</b><span class="muted small">${last ? `last ${day(last.at)}` : 'first photo'}</span></div>
    <ol class="small" style="margin:0;padding-left:18px">${v.how.map(x => `<li>${esc(x)}</li>`).join('')}</ol>
    <div class="sp-cam" id="spCam"><video id="spVideo" playsinline muted></video>${ghost ? `<img class="sp-ghost" id="spGhost" src="${ghost}" alt="">` : ''}${guideSVG(v)}<div class="sp-count" id="spCount" hidden></div></div>
    <ul class="sp-checks" id="spChecks"><li class="small">• Camera off</li></ul>
    <p class="small" style="margin:0" id="spCamMsg">${ghost ? 'The faint picture is your last photo. Line up with it.' : 'Start the camera and fit the guide.'}</p>
    <div class="row" style="gap:8px;flex-wrap:wrap"><button type="button" class="ghost" data-spcam="back">Back camera</button><button type="button" class="ghost" data-spcam="front">Front camera</button>
      <label class="check"><input type="checkbox" id="spAuto" checked> Take it by itself when ready (with voice)</label>
      <label class="check"><input type="checkbox" id="spTimer"> 5-second timer when I tap</label></div>
    <button type="button" class="cta" id="spSnap" data-spsnap disabled>Take photo</button>
    <label class="linkbtn sk-file small">Choose a photo instead<input type="file" id="spFile" accept="image/*" hidden></label>`;
  if (!shot) $('#spReview').hidden = true;
  await renderCompare(); renderFlags(); renderHistory(); renderPlan();
}

/* ---------- Camera ---------- */
async function startCam(facing) {
  stopCam();
  const vEl = $('#spVideo'); $('#spCamMsg').textContent = 'Starting the camera…';
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing === 'back' ? 'environment' : 'user', width: { ideal: 1280 }, height: { ideal: 960 } }, audio: false });
    vEl.srcObject = stream; vEl.classList.toggle('mirror', facing !== 'back'); await vEl.play();
    cam = { stream, facing, timer: setInterval(tick, 400), busy: false, ok: false, prev: null, last: null, readyN: 0, taking: false };
    const g = $('#spGhost'); if (g) { try { await g.decode?.(); const c = crop(g, g.naturalWidth, g.naturalHeight, AW, AH); cam.last = SC.thumb(pixels(c), AW, AH); } catch { /* no line-up check */ } }
    $('#spCamMsg').textContent = facing === 'back' ? 'Back camera: a helper holds the phone, or use the timer.' : 'Front camera: you can see yourself; hold the phone where the guide fits.';
  } catch { $('#spCamMsg').textContent = 'The camera could not start. Allow camera access in Settings, or choose a photo instead.'; }
}
function stopCam() { if (!cam) return; clearInterval(cam.timer); cam.stream?.getTracks().forEach(t => t.stop()); const v = $('#spVideo'); if (v) v.srcObject = null; cam = null; }
/** The part of the frame the person sees (3:4, like the guide), drawn at w × h. */
function crop(src, sw, sh, w, h, mirror = false) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), k = Math.max(w / sw, h / sh), dw = sw * k, dh = sh * k;
  if (mirror) { g.translate(w, 0); g.scale(-1, 1); }
  g.drawImage(src, (w - dw) / 2, (h - dh) / 2, dw, dh); return c;
}
const pixels = c => c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
/** Read saved photos again when the reading rules have changed since they were saved, so no retake is needed. */
let rereading = null;
function reread() {
  return (rereading ||= (async () => {
    const s = st(), old = s.scans.filter(x => (x.rv || 0) < SC.RULES); let changed = false;
    for (const sc of old) {
      try {
        const b = await get(sc.id); if (!b) continue;
        const img = await createImageBitmap(b), small = crop(img, img.width, img.height, AW, AH), data = pixels(small), tone = s.setup.tone || 'darker';
        const est = SC.estimate(data, AW, AH, sc.view, tone), skin = SC.scalpSkin(data, AW, AH, sc.view, tone);
        sc.measures = { share: est.share ?? null, width: est.width ?? null }; sc.estWhy = est.why ?? null;
        sc.skin = skin.why == null ? { flakes: skin.flakes ?? null, shine: skin.shine ?? null, red: skin.red ?? null } : null; sc.skinWhy = skin.why ?? null;
        sc.rv = SC.RULES; changed = true;
      } catch { /* leave it as saved */ }
    }
    if (changed) X.persist();
  })().finally(() => { rereading = null; }));
}
function tick() {
  if (!cam || cam.busy) return; const v = $('#spVideo'); if (!v?.videoWidth) return;
  cam.busy = true;
  try {
    const c = crop(v, v.videoWidth, v.videoHeight, AW, AH, cam.facing !== 'back'), px = pixels(c), q = SC.quality(px, AW, AH, SC.firstOf(st().scans, view), { view, tone: st().setup.tone || 'darker' });
    const th = SC.thumb(px, AW, AH), move = SC.motion(th, cam.prev), align = SC.alignment(th, cam.last), r = SC.readiness(q, move, align); cam.prev = th;
    const has = id => q.issues.some(i => i.id === id);
    cam.ok = q.ok;
    $('#spChecks').innerHTML = [['Sharp', !has('blur')], ['Light', !has('dark') && !has('bright')], ['Same light as your first photo', !has('different') && !has('colour')], ['Held still', move <= SC.CUT.stillMax],
      ...(cam.last ? [['Lined up with last time', align >= SC.CUT.alignMin]] : [])].map(([t, y]) => `<li class="small ${y ? 'ok' : 'hot'}">${y ? '✓' : '•'} ${t}</li>`).join('');
    if (!$('#spCount') || $('#spCount').hidden) $('#spCamMsg').textContent = r.why;
    $('#spSnap').disabled = false;
    // Take it by itself once every check has passed on a few looks in a row.
    cam.readyN = r.ready ? cam.readyN + 1 : 0;
    if (cam.readyN >= SC.CUT.readyTicks && $('#spAuto')?.checked && !cam.taking) snap(true);
  } finally { if (cam) cam.busy = false; }
}
const say = t => { try { const u = new SpeechSynthesisUtterance(t); u.lang = 'en-GB'; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch { /* no voice on this phone */ } };
const wait = ms => new Promise(r => setTimeout(r, ms));
async function snap(auto = false) {
  const v = $('#spVideo'); if (!cam || !v?.videoWidth || cam.taking) return;
  cam.taking = true; const btn = $('#spSnap'); btn.disabled = true;
  if (auto) say('Hold still');
  else if ($('#spTimer')?.checked) {
    const box = $('#spCount'); box.hidden = false; say('Hold still');
    for (let n = 5; n >= 1; n--) { box.textContent = n; if (n <= 3) say(String(n)); await wait(1000); if (!cam) return; }
    box.hidden = true;
  }
  // Take a short burst and keep the sharpest frame (a hand-held phone wobbles).
  let best = null;
  for (let i = 0; i < 5; i++) { const c = crop(v, v.videoWidth, v.videoHeight, W, Hh, cam.facing !== 'back'), small = crop(c, W, Hh, AW, AH), sh = SC.sharpness(SC.toGrey(pixels(small), AW, AH), AW, AH); if (!best || sh > best.sh) best = { c, sh }; await wait(120); }
  if (auto || $('#spTimer')?.checked) say('Done');
  stopCam(); await review(best.c, auto ? 'auto' : 'camera');
}

/* ---------- Review a photo: what it shows and your plan, straight away (QK 18 Dec 2026) ---------- */
// The result no longer waits for "Save": saving only keeps the photo for next month's comparison. With no answer yet to
// "your hair against your scalp", the photo is read as dark hair on a lighter scalp (most people the app serves) and the
// question sits right here so a wrong guess is one tap to fix.
let ratingsNow = {};
async function review(canvas, source) {
  const s = st(), tone = s.setup.tone || 'darker', small = crop(canvas, canvas.width, canvas.height, AW, AH), data = pixels(small), q = SC.quality(data, AW, AH, SC.firstOf(s.scans, view), { view, tone });
  const est = q.ok ? SC.estimate(data, AW, AH, view, tone) : null;
  const skin = q.ok ? SC.scalpSkin(data, AW, AH, view, tone) : null;
  if (!shot || shot.canvas !== canvas) ratingsNow = {};
  shot = { canvas, q, est, skin, source, url: shot?.canvas === canvas ? shot.url : canvas.toDataURL('image/jpeg', 0.85) };
  const v = SC.viewById(view), el = $('#spReview'); el.hidden = false;
  const toneRow = `<div class="hr-q" id="spToneNow"><span class="small"><b>Your hair against your scalp</b>${s.setup.tone ? '' : ' <span class="muted">(we guessed: change it if wrong)</span>'}</span><div class="chips-wrap">${[['darker', 'Hair darker'], ['lighter', 'Hair lighter'], ['same', 'They look alike']].map(([k, l]) => `<button type="button" class="mchip${tone === k ? ' on' : ''}" aria-pressed="${tone === k}" data-sptonenow="${k}">${l}</button>`).join('')}</div></div>`;
  el.innerHTML = `<div class="card-head"><b>Your scalp photo</b><span class="muted small">${esc(v.short)}</span></div>
    <div class="sp-shot"><img src="${shot.url}" alt="The photo you just took">${guideSVG(v)}</div>
    ${q.issues.length ? `<ul class="sk-list" id="spIssues">${q.issues.map(i => `<li class="small ${i.stop ? 'hot' : ''}" data-issue="${i.id}">${esc(i.text)}</li>`).join('')}</ul>` : '<p class="small ok" style="margin:0" id="spGood">✓ Sharp and well lit.</p>'}
    ${q.ok ? `${toneRow}
      ${v.measure.length ? (est.share != null ? `<div class="sp-est" id="spEst"><span class="eyebrow">Photo estimates</span><p class="small" style="margin:0">Scalp showing in the box: <b>${est.share}%</b></p>${est.width != null ? `<p class="small" style="margin:0">Parting width: <b>${est.width}%</b> of the box</p>` : ''}${est.why ? `<p class="muted small" style="margin:0">${esc(SC.WHY[est.why])}</p>` : ''}<p class="muted small" style="margin:0">${esc(SC.ESTIMATE_NOTE)}</p></div>` : `<p class="muted small" style="margin:0" id="spNoEst">${esc(SC.WHY[est.why] || '')}</p>`) : `<p class="muted small" style="margin:0" id="spNoEst">${esc(SC.WHY.none)}</p>`}
      ${skinLine(skin)}` : '<p class="small" style="margin:0">Retake for the photo readings. Your plan from your answers is below meanwhile.</p>'}
    <span class="eyebrow">Your scalp today (tap any)</span><div class="chips-wrap" role="group" aria-label="Your scalp today">${SC.RATINGS.map(r => `<button type="button" class="mchip${ratingsNow[r.id] ? ' on' : ''}" aria-pressed="${!!ratingsNow[r.id]}" data-sprate="${r.id}">${esc(r.label)}</button>`).join('')}</div>
    <div class="stack" id="spNow"></div>
    ${q.ok ? `<span class="eyebrow">Save it to compare next month</span>
      <label class="field">Days since you last washed your hair<input id="spWash" type="number" inputmode="numeric" min="0" max="14" step="1" value="${SC.latestOf(s.scans, view)?.wash ?? ''}"></label>
      ${view === 'parting' ? `<label class="field">How you made the parting<select id="spPart"><option value="centre">Centre, with a comb</option><option value="side">To the side</option></select></label>` : ''}
      <span class="eyebrow">Since your last photos, have you noticed…</span><div class="stack" style="gap:4px">${SC.FLAG_QS.map(f => `<label class="check"><input type="checkbox" data-spflag="${f.id}"> ${esc(f.q)}</label>`).join('')}</div>
      <div class="row" style="gap:8px"><button type="button" class="cta" data-spsave>Save photo</button><button type="button" class="ghost" data-spretake>Retake</button></div>`
      : '<button type="button" class="cta" data-spretake>Retake</button>'}
    <p class="muted small" style="margin:0">Sharpness: ${esc(SC.SRC.sharp)}. Light: same rules as your skin and hair photos.</p>`;
  renderNow();
  el.scrollIntoView?.({ block: 'start' });
}
/** What this photo shows in plain words, the short "start with" list, and the full plan, from this photo and the ticks. */
function renderNow() {
  const el = $('#spNow'); if (!el || !shot) return;
  const old = $('#spResultPlan'); if (old) old.hidden = true; // one plan on screen at a time
  const s = st(), ro = SC.readout(view, shot.q?.ok ? shot.est : null, shot.q?.ok ? shot.skin : null, ratingsNow);
  const prof = beauty(X.S).hair.profile || {};
  const plan = SC.scalpPlan({ ratings: ratingsNow, skin: shot.q?.ok && shot.skin && !shot.skin.why ? shot.skin : null }, prof, { region: H.regionOf({ shopsIn: X.S.profile?.shopsIn, city: X.S.prefs?.prayer?.city }), minor: isMinor(X.S), hasDish: id => !!X.N?.DISH?.[id] });
  const first = SC.startWith(plan);
  el.innerHTML = `<div class="sp-now" id="spReadout"><span class="eyebrow">What your photo shows</span>
      ${ro.lines.map(l => `<div class="sp-line" data-ro="${l.id}"><span class="small">${esc(l.label)}</span><b class="small">${esc(l.word)}</b></div>`).join('')}
      <p class="small" style="margin:4px 0 0"><b>${esc(ro.summary)}</b></p></div>
    ${first.length ? `<div class="sp-now" id="spFirst"><span class="eyebrow">Start with</span><ol class="sk-list">${first.map(c => `<li class="small"><b>${esc(c.title)}.</b> ${esc(String(c.body || c.text || '').split(/(?<=[.!?])\s/)[0])}</li>`).join('')}</ol></div>` : ''}
    ${planHTML(plan, { id: 'spNow', title: 'Your full scalp plan', lead: 'From this photo, what you ticked and your Hair page answers.' })}`;
}

const skinLine = sk => !sk ? '' : sk.why ? `<p class="muted small" style="margin:0" id="spSkinWhy">${esc(SC.SKIN_WHY[sk.why] || '')}</p>`
  : `<div class="sp-est" id="spSkin"><span class="eyebrow">Scalp skin in this photo</span>
    <p class="small" style="margin:0">Specks that look like flakes: <b>${sk.flakes}</b> per 1000 scalp pixels</p>
    <p class="small" style="margin:0">Shine: <b>${sk.shine}%</b> of the scalp${sk.red != null ? ` · Redness reading: <b>${sk.red}</b>` : ''}</p>
    <p class="muted small" style="margin:0">For comparing with your own later photos taken the same way. ${esc(SC.ESTIMATE_NOTE.split('.')[0])}.</p></div>`;

/* ---------- Your result and your plan (js/longevity-plan.js) ---------- */
function renderPlan() {
  const s = st(), el = $('#spResultPlan'); if (!el) return;
  el.hidden = !!shot;
  const withSkin = s.scans.filter(x => x.skin).sort((a, b) => a.at - b.at), last = withSkin[withSkin.length - 1] || null;
  const latest = [...s.scans].sort((a, b) => a.at - b.at).pop() || null;
  if (!latest) { el.innerHTML = ''; return; }
  const prev = last ? withSkin.slice(0, -1).filter(x => x.view === last.view).pop() : null;
  const ch = Object.fromEntries((prev ? SC.skinChange(prev, last) : []).map(c => [c.id, c.text.replace(/^[^:]+: /, '')]));
  const crown = SC.latestOf(s.scans, 'crown'), part = SC.latestOf(s.scans, 'parting');
  const tiles = [
    crown?.measures?.share != null && { id: 'crownShare', label: 'Scalp showing, crown', value: crown.measures.share, unit: '%' },
    part?.measures?.width != null && { id: 'partWidth', label: 'Parting width', value: part.measures.width, unit: '% of box' },
    last?.skin?.flakes != null && { id: 'flakes', label: 'Flake-like specks', value: last.skin.flakes, unit: 'per 1000', change: ch.flakes },
    last?.skin?.shine != null && { id: 'shine', label: 'Shine', value: last.skin.shine, unit: '%', change: ch.shine },
    !last && ['far', 'framing'].includes(latest.skinWhy) && { id: 'closeup', label: 'Flakes and shine', value: 'Need a close-up', state: latest.skinWhy === 'far' ? 'Your photos were taken from arm\'s length' : 'Bedding or clothes were in the circle' },
  ].filter(Boolean);
  const hair = H; const prof = beauty(X.S).hair.profile || {};
  const recentFlags = s.scans.filter(x => Date.now() - x.at < 60 * 864e5).flatMap(x => x.flags || []);
  const plan = SC.scalpPlan({ ...latest, skin: last?.skin || null }, prof, { region: hair.regionOf({ shopsIn: X.S.profile?.shopsIn, city: X.S.prefs?.prayer?.city }), minor: isMinor(X.S), hasDish: id => !!X.N?.DISH?.[id], flags: [...new Set(recentFlags)] });
  el.innerHTML = resultHTML(tiles, { id: 'sp', title: 'Your scalp today', note: 'From your photos, compared only with your own earlier photos taken the same way.' })
    + planHTML(plan, { id: 'sp', title: 'Your scalp plan', lead: 'Built from your photos, what you ticked and your Hair page answers.' });
}

async function save() {
  const s = st(); if (!shot?.q?.ok) return;
  const ratings = Object.fromEntries(SC.RATINGS.map(r => [r.id, !!ratingsNow[r.id]]));
  if (!s.setup.tone) s.setup.tone = 'darker';
  const flags = [...document.querySelectorAll('[data-spflag]:checked')].map(i => i.dataset.spflag);
  const id = `s${Date.now()}`, blob = await new Promise(r => shot.canvas.toBlob(r, 'image/jpeg', 0.85));
  try { await put(id, blob); } catch { return X.toast('Couldn\'t save the photo on this phone. Check there is free space.'); }
  s.scans.push(SC.record({ id, view, q: shot.q, measures: shot.est || {}, skin: shot.skin, wash: $('#spWash')?.value, partSide: $('#spPart')?.value || null, ratings, flags }));
  // Red flags also go into the hair profile, so the Hair page shows the same doctor card.
  if (flags.length) { const h = beauty(X.S).hair; h.profile ||= {}; for (const f of flags) if (![].concat(h.profile.other || []).includes(f)) h.profile = H.toggle(h.profile, 'other', f); }
  X.persist(); shot = null; $('#spReview').hidden = true;
  cmp = { a: null, b: null, mode: cmp.mode };
  const next = SC.plan(s.scans, s.setup.focus || 'both').views[0]; if (next) { view = next; picked = false; }
  await renderScalp();
  $('#spResultPlan')?.scrollIntoView?.({ block: 'start' });
  X.toast(flags.length ? 'Saved. Please read the doctor note below.' : next ? `Saved. Next: ${SC.viewById(next).short.toLowerCase()}.` : 'Saved. All photos for this month are done.');
}

/* ---------- Compare ---------- */
async function renderCompare() {
  const s = st(), xs = s.scans.filter(x => x.view === view).sort((a, b) => a.at - b.at), el = $('#spCompare');
  if (xs.length < 2) { el.innerHTML = `<div class="card-head"><b>Compare</b></div><p class="muted small" style="margin:0" id="spCmpNeed">After two photos of this view, slide between them here.${xs.length ? ' One saved so far.' : ''}</p>`; return; }
  const a = xs.find(x => x.id === cmp.a) || SC.pastFor(s.scans, view), b = xs.find(x => x.id === cmp.b) || xs[xs.length - 1];
  const [ua, ub] = await Promise.all([urlOf(a.id), urlOf(b.id)]), c = SC.comparable(a, b), ch = SC.change(a, b);
  const opts = sel => xs.map(x => `<option value="${x.id}" ${x.id === sel.id ? 'selected' : ''}>${day(x.at)}</option>`).join('');
  el.innerHTML = `<div class="card-head"><b>Compare</b><span class="muted small">${esc(SC.viewById(view).short)}</span></div>
    <div class="row" style="gap:8px"><label class="field" style="flex:1">Earlier<select id="spA">${opts(a)}</select></label><label class="field" style="flex:1">Later<select id="spB">${opts(b)}</select></label></div>
    <div class="row" style="gap:8px"><button type="button" class="mchip${cmp.mode === 'slide' ? ' on' : ''}" aria-pressed="${cmp.mode === 'slide'}" data-spmode="slide">Slider</button><button type="button" class="mchip${cmp.mode === 'side' ? ' on' : ''}" aria-pressed="${cmp.mode === 'side'}" data-spmode="side">Side by side</button></div>
    ${cmp.mode === 'slide' ? `<div class="sp-slide" id="spSlide"><img src="${ub}" alt="Later photo, ${day(b.at)}"><img class="sp-top" id="spTop" src="${ua}" alt="Earlier photo, ${day(a.at)}" style="clip-path:inset(0 50% 0 0)"><span class="sp-div" id="spDiv" style="left:50%"></span><span class="sp-tag sp-l">${day(a.at)}</span><span class="sp-tag sp-r">${day(b.at)}</span></div>
      <input type="range" id="spRange" min="0" max="100" value="50" aria-label="Slide between the earlier and later photo">`
      : `<div class="sk-pair" id="spSide"><figure><img src="${ua}" alt="Earlier photo, ${day(a.at)}"><figcaption class="muted small">${day(a.at)}</figcaption></figure><figure><img src="${ub}" alt="Later photo, ${day(b.at)}"><figcaption class="muted small">${day(b.at)}</figcaption></figure></div>`}
    ${c.ok ? '<p class="small ok" style="margin:0" id="spCmpOk">✓ Taken the same way: fair to compare.</p>' : `<div id="spCmpWarn"><p class="small hot" style="margin:0">Not taken the same way, so differences may be the photo, not your hair:</p><ul class="sk-list">${c.reasons.map(r => `<li class="small">${esc(r)}</li>`).join('')}</ul></div>`}
    ${ch.length ? `<div class="sp-est" id="spChange"><span class="eyebrow">Photo estimates</span>${ch.map(x => `<p class="small" style="margin:0" data-change="${x.id}">${esc(x.text)}</p>`).join('')}<p class="muted small" style="margin:0">${esc(SC.ESTIMATE_NOTE)}</p>
      <details class="small"><summary class="linkbtn small">How these are worked out</summary><p class="muted small" style="margin:4px 0">The app splits the box into darker and lighter parts (${esc(SC.SRC.otsu)}) and counts the scalp part, like the hair-coverage share in ${esc(SC.SRC.coverage)}. The parting is the place clinicians watch: ${esc(SC.SRC.parting)}. "About the same" bands are our judgement.</p></details></div>` : ''}
    <p class="small" style="margin:0">${esc(SC.CHANGE_NOTE)}</p>`;
}

/* ---------- Doctor lines and history ---------- */
function renderFlags() {
  const s = st(), recent = s.scans.filter(x => Date.now() - x.at < 60 * 864e5).flatMap(x => x.flags || []), lines = SC.flagLines([...new Set(recent)]), el = $('#spFlags');
  el.hidden = !lines.length;
  el.innerHTML = lines.length ? `<div class="card-head"><b>Please see a doctor about this</b></div><ul class="sk-list">${lines.map(l => `<li class="small" data-flag="${l.id}">${esc(l.text)}</li>`).join('')}</ul>
    <p class="small" style="margin:0">${esc(SEE_WHO)}</p><p class="small" style="margin:0">Take your photos with you. <button type="button" class="linkbtn" data-sphair>See your Hair page</button></p>` : '';
}
function renderHistory() {
  const s = st(), n = s.scans.length;
  $('#spHistory').innerHTML = `<div class="card-head"><b>Your scalp photos</b><span class="muted small">${n} on this phone</span></div>
    ${n ? `${SC.VIEWS.map(v => { const k = s.scans.filter(x => x.view === v.id).length; return k ? `<p class="small" style="margin:0">${esc(v.short)}: ${k} photo${k === 1 ? '' : 's'}, last ${day(SC.latestOf(s.scans, v.id).at)}</p>` : ''; }).join('')}
      <button type="button" class="linkbtn del" data-spwipe>Delete all my scalp photos</button>` : '<p class="muted small" style="margin:0">None yet.</p>'}
    <details class="small" id="spDoctorFold"><summary class="linkbtn small">When to see a doctor</summary><ul class="sk-list">${['patches', 'sudden', 'scalpSore', 'hairline', 'long'].map(k => `<li class="small">${esc(H.DOCTOR_LINES[k])}</li>`).join('')}</ul><p class="small" style="margin:0">${esc(SEE_WHO)}</p></details>
    <p class="muted small" style="margin:0">For your own tracking. Not a medical test.</p>`;
}

/* ---------- Events ---------- */
async function onClick(e) {
  const t = e.target, s = () => st();
  const tone = t.closest('[data-sptone]'); if (tone) { s().setup.tone = tone.dataset.sptone; X.persist(); return renderScalp(); }
  const fo = t.closest('[data-spfocus]'); if (fo) { stopCam(); s().setup.focus = fo.dataset.spfocus; picked = false; shot = null; X.persist(); return renderScalp(); }
  const vw = t.closest('[data-spview]'); if (vw) { stopCam(); view = vw.dataset.spview; picked = true; shot = null; cmp = { a: null, b: null, mode: cmp.mode }; return renderScalp(); }
  const c = t.closest('[data-spcam]'); if (c) return startCam(c.dataset.spcam);
  if (t.closest('[data-spsnap]')) return snap();
  if (t.closest('[data-spsave]')) return save();
  if (t.closest('[data-spretake]')) { shot = null; $('#spReview').hidden = true; $('#spResultPlan').hidden = false; return; }
  const r = t.closest('[data-sprate]'); if (r) { const on = r.getAttribute('aria-pressed') !== 'true'; r.setAttribute('aria-pressed', on); r.classList.toggle('on', on); ratingsNow[r.dataset.sprate] = on; return renderNow(); }
  const tn = t.closest('[data-sptonenow]'); if (tn && shot) { s().setup.tone = tn.dataset.sptonenow; X.persist(); return review(shot.canvas, shot.source); }
  const m = t.closest('[data-spmode]'); if (m) { cmp.mode = m.dataset.spmode; return renderCompare(); }
  if (t.closest('[data-sphair]')) return X.go?.('hair');
  if (t.closest('[data-spwipe]')) {
    if (typeof confirm === 'function' && !confirm('Delete all your scalp photos from this phone? This cannot be undone.')) return;
    try { await wipe(); } catch {} s().scans = []; X.persist(); renderScalp(); return X.toast('Scalp photos deleted.');
  }
}
async function onChange(e) {
  const t = e.target;
  if (t.id === 'spFile' && t.files?.[0]) {
    try { stopCam(); const img = await createImageBitmap(t.files[0]); await review(crop(img, img.width, img.height, W, Hh), 'file'); }
    catch { X.toast('Couldn\'t read that photo. Try again.'); }
    t.value = '';
  }
  if (t.id === 'spA') { cmp.a = t.value; return renderCompare(); }
  if (t.id === 'spB') { cmp.b = t.value; return renderCompare(); }
}
function onInput(e) { if (e.target.id === 'spRange') { const top = $('#spTop'); if (top) top.style.clipPath = `inset(0 ${100 - +e.target.value}% 0 0)`; const d = $('#spDiv'); if (d) d.style.left = `${+e.target.value}%`; } }
/** For "Delete all my data" and tests. */
export async function deleteScalpPhotos() { try { await wipe(); } catch {} }
