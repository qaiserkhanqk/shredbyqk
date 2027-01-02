// Scalp scanner screen (prototype, flag `scalpScanner`, OFF by default). Opened from the Hair screen's photo card.
// Logic in js/scalp.js. Photos stay on this phone: pictures in this phone's own storage (IndexedDB 'shred_scalp'),
// never uploaded, never in the backup file; the app store keeps only dates, light readings, the person's answers and
// the two photo estimates (S.beauty.hair.scalp). "Delete all my data" clears both (js/app.js APP_DBS).
import * as SC from './scalp.js';
import * as H from './hair.js';
import { foodRules } from './hair-foods.js'; // food allergies and diet (1 Jan 2027)
import { beauty, isMinor } from './beauty/profile.js';
import { readProtoFlags } from './proto-flags.js';
import { SEE_WHO } from './beauty/focus.js';
import { planHTML, resultHTML } from './longevity-plan.js';
import * as P from './scanprivacy.js';
import * as CMP from './skin-compare.js'; // 23 Dec 2026: one guard for every photo comparison (view, light, quality, camera, coverings)
import { fallbackHTML } from './skin-entry.js'; // 23 Dec 2026: an unreadable photo never reassures; Log manually and Get help beside Retake
import * as FS from './skinscan.js'; // raw-pixel repeated-frame test, shared with the face scan // camera session, auto-stop and clean-up shared with the face scan (QK final brief §5, 19 Dec 2026)
import * as SL from './scalplive.js'; // 27 Dec 2026: the live scanner is the front door; one photo at a time is behind "More"
import * as LU from './scalplive-ui.js';
import { lookup } from './ur-cards.js';
import { getLang } from './food-ur.js';
const tr = t => (getLang() === 'ur' && lookup(t)) || t; // the voice speaks the language the member chose
import { guideHTML } from './photo-guide.js'; // 23 Dec 2026: light, distance and framing, before the camera opens

let X = null, view = 'crown', picked = false, cam = null, shot = null, session = null, stopper = null, cmp = { a: null, b: null, mode: 'slide' }, urls = [];
const $ = q => document.querySelector(q);
const gateNow = () => { try { return X.gate?.() ?? null; } catch { return null; } }; // today's safety decision; not readable = no activity card (audit A06)
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const day = t => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const W = 600, Hh = 800, AW = 240, AH = 320; // saved picture (3:4) and the size every estimate is read at
const st = () => { const h = beauty(X.S).hair; h.scalp ||= {}; h.scalp.scans ||= []; h.scalp.setup ||= {}; return h.scalp; };
export const scannerOn = () => !!readProtoFlags().scalpScanner;

/* ---------- This phone's picture storage ---------- */
const db = () => new Promise((res, rej) => { const r = indexedDB.open('shred_scalp', 1); r.onupgradeneeded = () => r.result.createObjectStore('photos'); r.onsuccess = () => { r.result.onversionchange = () => r.result.close(); /* let go when a restore or "Delete all my data" needs the store */ res(r.result); }; r.onerror = () => rej(r.error); });
const tx = async (mode, fn) => { const d = await db(); try { return await new Promise((res, rej) => { const t = d.transaction('photos', mode), out = fn(t.objectStore('photos')); t.oncomplete = () => res(out?.result); t.onerror = () => rej(t.error); }); } finally { d.close(); } };
const put = (id, blob) => tx('readwrite', s => s.put(blob, id));
const get = id => tx('readonly', s => s.get(id));
const wipe = () => tx('readwrite', s => s.clear());
async function urlOf(id) { try { const b = await get(id); if (!b) return ''; const u = URL.createObjectURL(b); urls.push(u); return u; } catch { return ''; } }
const freeUrls = () => { P.wipeVisuals({ urls }); urls = []; };

export function initScalp(x) {
  X = x;
  const el = $('#scalp'); el.addEventListener('click', onClick); el.addEventListener('change', onChange); el.addEventListener('input', onInput);
}
/** Leaving, signing out or switching person: camera off; the unsaved photo, its canvas, previews and object URLs cleared. */
export function leaveScalp() {
  giveBack();
  LU.stopScalpLive(); LU.dropResult(); liveRatings = {}; liveWhy = '';
  stopCam(); dropShot(); ratingsNow = {}; freeUrls();
  const r = $('#spReview'); if (r) { r.innerHTML = ''; r.hidden = true; }
  P.wipeVisuals({ images: [...document.querySelectorAll('#scalp img')] });
}
function dropShot() { if (shot) P.wipeVisuals({ canvases: [shot.canvas] }); shot = null; }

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
  // Opens straight on "Scan scalp" (QK final brief §5, 19 Dec 2026): the newest result, one button, the routine and
  // history one tap away. The hair-against-scalp answer is asked here because scalp skin is not read without it.
  const now = SC.skinNow(s.scans);
  $('#spIntro').innerHTML = `<button type="button" class="cta" data-splive id="spStart">Scan scalp</button>
    <div class="chips-wrap" role="group" aria-label="Who holds the phone">${[['alone', 'On my own'], ['helper', 'Someone is helping']].map(([id, t]) => `<button type="button" class="mchip${(s.setup.who || 'alone') === id ? ' on' : ''}" aria-pressed="${(s.setup.who || 'alone') === id}" data-spwho="${id}">${t}</button>`).join('')}</div>
    <p class="muted small" style="margin:0" id="spHow">Turn the sound up. A voice guides you.</p>
    <p class="muted small" style="margin:0">Pictures stay on this phone.</p>
    ${liveWhy ? `<p class="small" role="status" id="spLiveWhy" style="margin:0">${esc(liveWhy)}</p>` : ''}
    <p class="muted small" id="spLast" style="margin:0">${now.scan ? `Last scan ${day(now.scan.at)}` : 'No saved scans yet.'}</p>`;
  $('#spIntro').hidden = !!LU.scalpResult();
  $('#spSetup').innerHTML = `<b>One photo at a time</b><p class="small" style="margin:0" id="spDue">${pl.views.length ? `Due now: ${esc(names(pl.views))}.` : 'Nothing due this month.'}</p>
    <div class="hr-q"><span class="small"><b>Your hair against your scalp</b></span><div class="chips-wrap" role="group" aria-label="Your hair against your scalp">${[['darker', 'Hair darker than scalp'], ['lighter', 'Hair lighter than scalp'], ['same', 'They look alike']].map(([id, t]) => `<button type="button" class="mchip${s.setup.tone === id ? ' on' : ''}" aria-pressed="${s.setup.tone === id}" data-sptone="${id}">${t}</button>`).join('')}</div></div>
    <div class="chips-wrap" role="group" aria-label="What do you want to track">${Object.entries(SC.FOCUS).map(([id, f]) => `<button type="button" class="mchip${(s.setup.focus || 'both') === id ? ' on' : ''}" aria-pressed="${(s.setup.focus || 'both') === id}" data-spfocus="${id}">${esc(f.label)}</button>`).join('')}</div>
    ${guideHTML('scalp', { open: false })}`;
  renderLive(); renderCare();

  $('#spViews').innerHTML = `<div class="card-head"><b>Choose a view</b></div><div class="sp-views" role="group" aria-label="Views">${SC.VIEWS.map(x => { const l = SC.latestOf(s.scans, x.id), d = pl.views.includes(x.id);
    return `<button type="button" class="mchip${x.id === view ? ' on' : ''}" aria-pressed="${x.id === view}" data-spview="${x.id}">${esc(x.short)} <span class="muted">${d ? 'due' : l ? day(l.at).replace(/ \d{4}$/, '') : 'new'}</span></button>`; }).join('')}</div>`;

  const last = SC.latestOf(s.scans, view), ghost = last ? await urlOf(last.id) : '';
  $('#spCapture').innerHTML = `<div class="card-head"><b>${esc(v.title)}</b><span class="muted small">${last ? `last ${day(last.at)}` : 'first photo'}</span></div>
    <ol class="small" style="margin:0;padding-left:18px">${v.how.map(x => `<li>${esc(x)}</li>`).join('')}</ol>
    <div class="sp-cam" id="spCam"><video id="spVideo" playsinline muted></video>${ghost ? `<img class="sp-ghost" id="spGhost" src="${ghost}" alt="">` : ''}${guideSVG(v)}<div class="sp-count" id="spCount" hidden></div></div>
        <p class="small" style="margin:0" id="spCamMsg">${ghost ? 'The faint picture is your last photo. Line up with it.' : 'Start the camera and fit the guide.'}</p>
    <div class="row" style="gap:8px;flex-wrap:wrap"><button type="button" class="ghost" data-spcam="back">Back camera</button><button type="button" class="ghost" data-spcam="front">Front camera</button>
      <label class="check"><input type="checkbox" id="spAuto" checked> Take it by itself when ready (with voice)</label>
      <label class="check"><input type="checkbox" id="spTimer"> 5-second timer when I tap</label></div>
    <button type="button" class="cta" id="spSnap" data-spsnap disabled>Take photo</button>
    <label class="linkbtn sk-file small">Choose a photo instead<input type="file" id="spFile" accept="image/*" hidden></label>`;
  if (!shot) $('#spReview').hidden = true;
  await renderCompare(); renderFlags(); renderHistory(); renderPlan();
  // Arrived from the Hair page's "Scan scalp" button: open the camera straight away (the tap was the request).
  const intent = globalThis.__qkScanIntent;
  if (intent?.kind === 'scalp' && Date.now() - intent.at < 4000 && $('#scalp')?.classList.contains('on')) { globalThis.__qkScanIntent = null; $('#spStart')?.click(); }
}

/* ---------- Live scan: result, save and routine (27 Dec 2026) ---------- */
let liveRatings = {}, liveWhy = '';
const beforeOf = v => { const b = SC.latestOf(st().scans, v), sh = LU.scalpResult()?.shots.find(x => x.view === v); return b && sh && SC.comparable(b, { view: v, light: { mean: sh.q.light.mean }, cast: sh.q.cast }).ok && Date.now() - b.at > 7 * 864e5 ? b : null; }; // [J] a week apart at least
function startLive() {
  stopCam(); dropShot(); $('#spReview').hidden = true; liveWhy = ''; liveRatings = {};
  return LU.startScalpLive({ setup: st().setup, persist: () => X.persist(), before: beforeOf, tr, onResult: (r, why) => { liveWhy = r ? '' : why || 'No clear picture this time. Try more light, or ask someone to help.'; if (why === undefined && !r && !LU.scalpLiveOn()) { /* closed or nothing taken */ } renderScalp().then(() => { if (r) $('#spFound')?.scrollIntoView?.({ block: 'start' }); }); } });
}
function renderLive() {
  const el = $('#spFound'), r = LU.scalpResult(); el.hidden = !r; if (!r) { el.innerHTML = ''; return; }
  const flags = [].concat(beauty(X.S).hair.profile?.other || []);
  el.innerHTML = `${LU.resultHTML()}
    <span class="eyebrow">Your scalp today</span><div class="chips-wrap" role="group" aria-label="Your scalp today">${SC.RATINGS.map(x => `<button type="button" class="mchip${liveRatings[x.id] ? ' on' : ''}" aria-pressed="${!!liveRatings[x.id]}" data-spliverate="${x.id}">${esc(x.label)}</button>`).join('')}</div>
    <span class="eyebrow">Noticed any of these?</span><div class="stack" style="gap:2px" id="spLiveFlags">${SC.FLAG_QS.map(f => `<label class="check"><input type="checkbox" data-spliveflag="${f.id}" ${flags.includes(f.id) ? 'checked' : ''}> ${esc(f.q)}</label>`).join('')}</div>
    <div id="spLiveDoctor" role="alert"></div>
    <button type="button" class="cta" data-spcare id="spCareBtn">My hair routine</button>
    <div class="btn-row"><button type="button" class="ghost" data-splivesave id="spLiveSave">Save</button><button type="button" class="ghost" data-splive>Scan again</button><button type="button" class="ghost" data-splivedrop>Discard</button></div>
    <p class="muted small" style="margin:0" id="spLimit">Skin surface only. This cannot count hairs.</p>`;
  LU.drawResult(); liveDoctor();
}
/** A ticked warning sign shows its doctor line straight away, right under the tick. */
function liveDoctor() { const el = $('#spLiveDoctor'); if (el) el.innerHTML = SC.flagLines([...document.querySelectorAll('[data-spliveflag]:checked')].map(i => i.dataset.spliveflag)).map(l => `<p class="small" style="margin:0" data-spdoc="${l.id}"><b>${esc(l.text)}</b></p>`).join(''); }
/** Hair routine: two short tick lists from the same plan rules as before. Doctor lines come first and are never folded. */
function carePlan() {
  const s = st(), r = LU.scalpResult(), latest = [...s.scans].sort((a, b) => a.at - b.at).pop() || null, prof = H.withTold(beauty(X.S).hair.profile || {}, X.S);
  const read = r?.shots.filter(x => x.skin && !x.skin.why).sort((a, b) => (b.skin.flakes ?? 0) - (a.skin.flakes ?? 0))[0];
  const now = r ? { ratings: liveRatings, skin: read?.skin || null } : latest ? { ...latest, skin: SC.skinNow(s.scans).skin } : null;
  const flags = [...new Set(s.scans.filter(x => Date.now() - x.at < 60 * 864e5).flatMap(x => x.flags || []))];
  return SL.routine(SC.scalpPlan(now, prof, { region: H.regionOf({ shopsIn: X.S.profile?.shopsIn, city: X.S.prefs?.prayer?.city }), minor: isMinor(X.S), hasDish: id => !!X.N?.DISH?.[id], ...foodRules(X.S, prof.diet), flags, gate: gateNow() }));
}
function renderCare() {
  const el = $('#spCare'), s = st(), on = LU.scalpResult() || s.scans.length; el.hidden = !on; if (!on) { el.innerHTML = ''; return; }
  const c = carePlan(), k = H.dayKey(Date.now()), done = s.done?.[k] || [];
  const list = (name, xs) => { const n = xs.filter(x => done.includes(x.id)).length; return xs.length ? `<div class="card-head"><b>${name}</b><span class="muted small">${n} of ${xs.length}</span></div><div class="sc-bar" aria-hidden="true" style="--p:${Math.round(100 * n / xs.length)}%"></div>
    <div class="sr-ticks">${xs.map(x => `<div class="sl-step"><label class="check"><input type="checkbox" data-spdone="${esc(x.id)}" ${done.includes(x.id) ? 'checked' : ''}> <span>${esc(x.title)}</span></label><details class="small"><summary class="linkbtn small">How</summary><p class="small" style="margin:4px 0 0">${esc(x.text || x.body || '')}</p></details></div>`).join('')}</div>` : ''; };
  el.innerHTML = `${c.doctor.length ? `<div class="card lp-doctor" id="spCareDoctor" role="alert">${c.doctor.map(d => `<p class="small" style="margin:0"><b>${esc(d)}</b></p>`).join('')}</div>` : ''}<h2 class="h2" style="margin:0">My hair routine</h2>${list('Wash day', c.wash)}${list('Every day', c.daily)}
    <button type="button" class="linkbtn small" data-sphair id="spMoreHair">Tell us more about your hair</button>`;
}
/* ---------- One Scan (js/onescan-ui.js) borrows this camera for its hair part, 31 Dec 2026 ---------- */
let lent = null;
/** The camera box goes back to this page. */
function giveBack() { const g = lent; lent = null; if (g) { LU.stopScalpLive(); g.home.insertBefore(g.box, g.before); } return g; }
/** Runs the live scan inside `host`. done({ ok } | { ok: false, why } | { closed }). The result waits, unsaved, for saveHairScan. */
export function scanHairFor(host, stops, done) {
  stopCam(); dropShot(); liveRatings = {}; liveWhy = ''; giveBack();
  const box = $('#slCam'); lent = { box, home: box.parentNode, before: box.nextSibling }; host.append(box);
  return LU.startScalpLive({ setup: st().setup, persist: () => X.persist(), before: beforeOf, tr, stops, onResult: (r, why) => { if (giveBack()) done(r ? { ok: true } : why ? { ok: false, why, noCamera: /^Camera not available/.test(why), refused: /^No clear picture/.test(why) } : { closed: true }); } });
}
export const hairTap = e => !!lent && LU.onLiveClick(e);
export const dropHairScan = () => { giveBack(); LU.dropResult(); };
export const saveHairScan = () => storeLive();
/** Somebody else is next: the answer about hair against scalp is asked again. */
export const newPerson = () => { st().setup = {}; };
/** The unsaved pictures and readings, for marking (js/clip-mark-ui.js). */
export const hairShots = () => LU.scalpResult()?.shots || null;
/** Saves every picture of this scan, each as its own view, in the format the month-by-month comparison already reads. */
async function saveLive() {
  const r = await storeLive(); if (r.gone) return; if (!r.ok) return X.toast(r.why);
  await renderScalp(); X.toast('Saved on this phone.'); $('#spCare')?.scrollIntoView?.({ block: 'start' });
}
async function storeLive() {
  const r = LU.scalpResult(); if (!r) return { ok: false, gone: true }; const s = st(), at = Date.now(), flags = SC.FLAG_QS.map(f => f.id).filter(id => [].concat(beauty(X.S).hair.profile?.other || []).includes(id)), made = [], ids = [];
  try {
    for (const x of r.shots) { const id = `s${at}${x.view}`, blob = await new Promise(ok => x.canvas.toBlob(ok, 'image/jpeg', 0.85)); if (!blob) throw new Error('no picture'); await put(id, blob); ids.push(id);
      made.push({ ...SC.record({ id, at, view: x.view, q: x.q, measures: x.est || {}, skin: x.skin, ratings: Object.fromEntries(SC.RATINGS.map(q => [q.id, !!liveRatings[q.id]])), flags, lens: 'back', device: phoneMark() }), method: 'live' }); }
  } catch { for (const id of ids) await tx('readwrite', o => o.delete(id)).catch(() => {}); return { ok: false, why: 'Couldn\'t save on this phone. Check there is free space.' }; }
  if (LU.scalpResult() !== r) { for (const id of ids) await tx('readwrite', o => o.delete(id)).catch(() => {}); return { ok: false, gone: true }; } // left or signed out while saving
  s.scans.push(...made); X.persist(); LU.dropResult(); return { ok: true };
}

/* ---------- Camera ---------- */
async function startCam(facing) {
  stopCam();
  session ||= P.cameraSession({ onEnded: () => { stopCam(); dropShot(); const m = $('#spCamMsg'); if (m) m.textContent = 'Camera access ended. Nothing was saved.'; } });
  const vEl = $('#spVideo'); $('#spCamMsg').textContent = 'Starting the camera…';
  let stream;
  try { stream = await session.start({ video: { facingMode: facing === 'back' ? 'environment' : 'user', width: { ideal: 1280 }, height: { ideal: 960 } }, audio: false }); }
  catch { $('#spCamMsg').textContent = 'Camera not available. Allow camera access in Settings, or choose a photo instead.'; return; }
  if (!stream) return; // left the screen while the permission prompt was open: already stopped
  const my = session.generation;
  vEl.srcObject = stream; vEl.classList.toggle('mirror', facing !== 'back');
  try { await vEl.play(); } catch { /* frames still arrive */ }
  if (!session.current(my)) return;
  cam = { facing, timer: setInterval(tick, 400), busy: false, ok: false, prev: null, last: null, readyN: 0, taking: false };
  stopper = P.autoStop(why => { stopCam(); dropShot(); const m = $('#spCamMsg'); if (m) m.textContent = why === 'timeout' ? 'The camera timed out. Nothing was saved.' : 'Camera stopped when the app went to the background. Nothing was saved.'; const r = $('#spReview'); if (r) r.hidden = true; }, { ms: 90000 }); // [J] 90 s without a photo
  const g = $('#spGhost'); if (g) { try { await g.decode?.(); const c = crop(g, g.naturalWidth, g.naturalHeight, AW, AH); cam.last = SC.thumb(pixels(c), AW, AH); P.wipeVisuals({ canvases: [c] }); } catch { /* no line-up check */ } }
  $('#spCamMsg').textContent = facing === 'back' ? 'Back camera: a helper holds the phone, or tick the 5-second timer.' : 'Front camera: hold the phone where the guide fits.';
}
function stopCam() {
  if (cam) clearInterval(cam.timer); cam = null;
  stopper?.dispose(); stopper = null;
  session?.stop();
  P.wipeVisuals({ videos: [$('#spVideo')] });
}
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
        const img = await createImageBitmap(b), small = crop(img, img.width, img.height, AW, AH), data = pixels(small), tone = s.setup.tone || null;
        const est = SC.estimate(data, AW, AH, sc.view, tone || 'darker'), skin = tone ? SC.scalpSkin(data, AW, AH, sc.view, tone) : { why: 'tone' }; // no guessed tone (19 Dec 2026)
        img.close?.(); P.wipeVisuals({ canvases: [small] });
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
    void has; stopper?.touch(); P.wipeVisuals({ canvases: [c] }); // one live instruction at a time (below), no checklist (19 Dec 2026)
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
    for (let n = 5; n >= 1; n--) { box.textContent = n; if (n <= 3) say(String(n)); await wait(1000); if (!cam) { box.hidden = true; return; } }
    box.hidden = true;
  }
  // Take a short burst and keep the sharpest frame (a hand-held phone wobbles).
  let best = null;
  // Repeated frames (a frozen camera feed) are dropped: identical frames are one frame of evidence. Same raw-pixel test
  // as the face scan (js/skinscan.js isRepeat, threshold [J]).
  const burst = [];
  for (let i = 0; i < 5; i++) {
    if (!cam) break;
    const c = crop(v, v.videoWidth, v.videoHeight, W, Hh, cam.facing !== 'back'), small = crop(c, W, Hh, AW, AH), px = pixels(small), sig = FS.signature(px, AW, AH), sh = SC.sharpness(SC.toGrey(px, AW, AH), AW, AH);
    P.wipeVisuals({ canvases: [small] });
    if (burst.some(b => FS.isRepeat(sig, b.sig))) P.wipeVisuals({ canvases: [c] });
    else { const f = { c, sh, sig }; burst.push(f); if (!best || sh > best.sh) best = f; }
    await wait(120);
  }
  if (!cam || !best) { for (const b of burst) P.wipeVisuals({ canvases: [b.c] }); return; }
  for (const b of burst) if (b !== best) P.wipeVisuals({ canvases: [b.c] });
  if (burst.length < 2) { stopCam(); P.wipeVisuals({ canvases: [best.c] }); return poorShot('The camera picture did not change. Close other camera apps and try again.'); }
  if (auto || $('#spTimer')?.checked) say('Done');
  stopCam(); await review(best.c, auto ? 'auto' : 'camera');
}

/* ---------- Review a photo (QK final brief §5, 19 Dec 2026) ---------- */
// A poor photo gives one reason and Retake, and nothing else: no reading, no plan, nothing to save.
// A usable photo shows what is visible in a few words. Scalp skin is read only once the person has said how their hair
// looks against their scalp (no guessing). Nothing is kept unless they tap Save.
let ratingsNow = {};
// 19 Dec 2026 (journey brief, additional paths). The red-flag answers in the review are health answers, not part of the
// photo: a tick shows the hair page's doctor line at once and goes into the hair profile at once (as Save already did),
// so the doctor note never depends on saving, discarding or retaking the photo. flagsAdded remembers which ticks this
// review added, so an untick removes only those, never an answer given on the Hair page.
const flagsAdded = new Set();
// A mark for this phone, made once and kept on it: lets the comparison guard see that two photos came from different
// phones. It is a random word, not a device identifier, and names nobody.
const phoneMark = () => { try { let v = localStorage.getItem('shred_phone_mark_v1'); if (!v) { v = Math.random().toString(36).slice(2, 8); localStorage.setItem('shred_phone_mark_v1', v); } return v; } catch { return null; } };
const flagsTicked = () => [...document.querySelectorAll('[data-spflag]:checked')].map(i => i.dataset.spflag);
function flagNow(id, on) {
  const h = beauty(X.S).hair; h.profile ||= {};
  const has = [].concat(h.profile.other || []).includes(id);
  if (on && !has) { h.profile = H.toggle(h.profile, 'other', id); flagsAdded.add(id); }
  if (!on && has && flagsAdded.has(id)) { h.profile = H.toggle(h.profile, 'other', id); flagsAdded.delete(id); }
  X.persist();
}
// Unsaved answers in the review (wash days, parting, red-flag ticks) are read before it is drawn again for a tone
// change, and put back afterwards: changing the tone never loses them.
const reviewDraft = () => ({ wash: $('#spWash')?.value, part: $('#spPart')?.value, flags: flagsTicked() });
function restoreDraft(d) {
  if (!d) return;
  if ($('#spWash') && d.wash != null) $('#spWash').value = d.wash;
  if ($('#spPart') && d.part) $('#spPart').value = d.part;
  for (const id of d.flags || []) { const b = document.querySelector(`[data-spflag="${id}"]`); if (b) b.checked = true; }
  renderNow();
}
function poorShot(text) {
  dropShot(); const el = $('#spReview'); el.hidden = false;
  el.innerHTML = `<p class="small" role="status" id="spPoor" style="margin:0"><b>${esc(text)}</b></p><p class="muted small" style="margin:0">Nothing was saved.</p><button type="button" class="cta" data-spretake id="spRetake">Retake</button>${fallbackHTML('sp')}`;
  const rp = $('#spResultPlan'); if (rp) rp.hidden = false;
  el.scrollIntoView?.({ block: 'start' });
}
async function review(canvas, source) {
  const s = st(), tone = s.setup.tone || null, small = crop(canvas, canvas.width, canvas.height, AW, AH), data = pixels(small), q = SC.quality(data, AW, AH, SC.firstOf(s.scans, view), { view, tone: tone || 'darker' });
  if (!q.ok) { P.wipeVisuals({ canvases: [small, canvas] }); return poorShot((q.issues.find(i => i.stop) || q.issues[0]).text); }
  const est = SC.estimate(data, AW, AH, view, tone || 'darker'); // kept with the scan for like-for-like checks; never shown as a number
  const skin = tone ? SC.scalpSkin(data, AW, AH, view, tone) : { why: 'tone' };
  P.wipeVisuals({ canvases: [small] });
  if (!shot || shot.canvas !== canvas) { ratingsNow = {}; flagsAdded.clear(); }
  shot = { canvas, q, est, skin, source, url: shot?.canvas === canvas ? shot.url : canvas.toDataURL('image/jpeg', 0.85) };
  const v = SC.viewById(view), el = $('#spReview'); el.hidden = false;
  const toneRow = `<div class="hr-q" id="spToneNow"><span class="small"><b>Your hair against your scalp</b>${tone ? '' : ' <span class="muted">(needed to read scalp skin)</span>'}</span><div class="chips-wrap">${[['darker', 'Hair darker'], ['lighter', 'Hair lighter'], ['same', 'They look alike']].map(([k, l]) => `<button type="button" class="mchip${tone === k ? ' on' : ''}" aria-pressed="${tone === k}" data-sptonenow="${k}">${l}</button>`).join('')}</div></div>`;
  const notes = q.issues.filter(i => !i.stop).slice(0, 1); // at most one "next time" note
  el.innerHTML = `<div class="card-head"><b>Your scalp photo</b><span class="muted small">${esc(v.short)} · not saved yet</span></div>
    <div class="sp-shot"><img src="${shot.url}" alt="The photo you just took">${guideSVG(v)}</div>
    ${notes.map(i => `<p class="muted small" style="margin:0" data-issue="${i.id}">${esc(i.text)}</p>`).join('')}
    ${toneRow}
    ${skinLine(skin)}
    <span class="eyebrow">Your scalp today (tap any)</span><div class="chips-wrap" role="group" aria-label="Your scalp today">${SC.RATINGS.map(r => `<button type="button" class="mchip${ratingsNow[r.id] ? ' on' : ''}" aria-pressed="${!!ratingsNow[r.id]}" data-sprate="${r.id}">${esc(r.label)}</button>`).join('')}</div>
    <div class="stack" id="spNow"></div>
    <span class="eyebrow">Keep it to compare next month?</span>
    <label class="field">Days since you last washed your hair<input id="spWash" type="number" inputmode="numeric" min="0" max="14" step="1" value="${SC.latestOf(s.scans, view)?.wash ?? ''}"></label>
    ${view === 'parting' ? `<label class="field">How you made the parting<select id="spPart"><option value="centre">Centre, with a comb</option><option value="side">To the side</option></select></label>` : ''}
    <span class="eyebrow">In this photo</span><div class="stack" style="gap:4px" id="spTold">${[['covering', 'Something covers the scalp (cap, scarf, hair fibres, powder)'], ['filter', 'A filter or beauty mode was on'], ['wet', 'My hair is wet']].map(([k, l]) => `<label class="check"><input type="checkbox" data-sptold="${k}"> ${l}</label>`).join('')}</div>
    <span class="eyebrow">Since your last photos, have you noticed…</span><div class="stack" style="gap:4px">${SC.FLAG_QS.map(f => `<label class="check"><input type="checkbox" data-spflag="${f.id}"> ${esc(f.q)}</label>`).join('')}</div>
    <div class="row" style="gap:8px;flex-wrap:wrap"><button type="button" class="cta" data-spsave>Save photo</button><button type="button" class="ghost" data-spdiscard>Discard</button><button type="button" class="ghost" data-spretake>Retake</button></div>
    <p class="muted small" style="margin:0">${esc(SC.SPECKS_LIMIT)} No reading here measures hair density, loss or regrowth.</p>`;
  renderNow();
  el.scrollIntoView?.({ block: 'start' });
}
/** What this photo shows in plain words, the short "start with" list, and the plan. Photo pixels never add a product. */
function renderNow() {
  const el = $('#spNow'); if (!el || !shot) return;
  const old = $('#spResultPlan'); if (old) old.hidden = true; // one plan on screen at a time
  const ro = SC.readout(view, null, shot.skin, ratingsNow);
  const prof = H.withTold(beauty(X.S).hair.profile || {}, X.S);
  const ticked = flagsTicked(), lines = SC.flagLines(ticked);
  const plan = SC.scalpPlan({ ratings: ratingsNow, skin: shot.skin && !shot.skin.why ? shot.skin : null }, prof, { region: H.regionOf({ shopsIn: X.S.profile?.shopsIn, city: X.S.prefs?.prayer?.city }), minor: isMinor(X.S), hasDish: id => !!X.N?.DISH?.[id], ...foodRules(X.S, prof.diet), flags: ticked, gate: gateNow() });
  const first = SC.startWith(plan);
  el.innerHTML = `${lines.length ? `<div class="card lp-doctor" id="spDoctorNow" role="alert">${lines.map(l => `<p class="small" style="margin:0" data-spdoc="${l.id}"><b>${esc(l.text)}</b></p>`).join('')}</div>` : ''}<div class="sp-now" id="spReadout"><span class="eyebrow">What is visible in this photo</span>
      ${ro.lines.map(l => `<div class="sp-line" data-ro="${l.id}"><span class="small">${esc(l.label)}</span><b class="small">${esc(l.word)}</b></div>${l.note ? `<p class="small" style="margin:0" data-ronote="${l.id}">${esc(l.note)}</p>` : ''}`).join('')}
      <p class="small" style="margin:4px 0 0"><b>${esc(ro.summary)}</b></p></div>
    ${first.length ? `<div class="sp-now" id="spFirst"><span class="eyebrow">Start with</span><ol class="sk-list">${first.map(c => `<li class="small"><b>${esc(c.title)}.</b> ${esc(String(c.body || c.text || '').split(/(?<=[.!?])\s/)[0])}</li>`).join('')}</ol></div>` : ''}
    ${planHTML(plan, { id: 'spNow', title: 'Your full scalp plan', lead: 'From what you ticked and your Hair page answers. The photo only adds a look-again step.' })}`;
}

const skinLine = sk => !sk || !sk.why ? '' : `<p class="muted small" style="margin:0" id="spSkinWhy">${esc(SC.SKIN_WHY[sk.why] || '')}</p>`;

/* ---------- Your result and your plan (js/longevity-plan.js) ---------- */
function renderPlan() {
  const s = st(), el = $('#spResultPlan'); if (!el) return;
  el.hidden = !!shot;
  const latest = [...s.scans].sort((a, b) => a.at - b.at).pop() || null;
  if (!latest) { el.innerHTML = ''; return; }
  // The newest crown or parting scan only. If it could not be read, say so; an older reading is never shown in its place.
  const now = SC.skinNow(s.scans), prev0 = SC.skinBefore(s.scans, now.scan), prev = prev0 && CMP.merge(SC.comparable(prev0, now.scan), CMP.comparable(CMP.fromScalp(prev0), CMP.fromScalp(now.scan))).ok ? prev0 : null, // 23 Dec 2026: no "since" line from a pair that is not fair to compare
    ro = SC.readout(now.scan?.view || view, null, now.skin || (now.why ? { why: now.why } : null), {});
  const ch = Object.fromEntries((prev ? SC.skinChange(prev, now.scan) : []).map(c => [c.id, `${c.text.replace(/^[^:]+: /, '').replace(/\.$/, '')} since ${day(prev.at)}`]));
  const tiles = [
    ...ro.lines.filter(l => ['flakes', 'shine', 'tone'].includes(l.id)).map(l => ({ id: l.id, label: l.label, value: l.word, change: ch[l.id] })),
    ['far', 'framing'].includes(now.why) && { id: 'closeup', label: 'Specks and shine', value: 'Need a close-up', state: now.why === 'far' ? 'Your newest photo was taken from arm\'s length' : 'Bedding or clothes were in the circle' },
  ].filter(Boolean);
  const prof = H.withTold(beauty(X.S).hair.profile || {}, X.S);
  const recentFlags = s.scans.filter(x => Date.now() - x.at < 60 * 864e5).flatMap(x => x.flags || []);
  const plan = SC.scalpPlan({ ...latest, skin: now.skin || null }, prof, { region: H.regionOf({ shopsIn: X.S.profile?.shopsIn, city: X.S.prefs?.prayer?.city }), minor: isMinor(X.S), hasDish: id => !!X.N?.DISH?.[id], ...foodRules(X.S, prof.diet), flags: [...new Set(recentFlags)], gate: gateNow() });
  el.innerHTML = resultHTML(tiles, { id: 'sp', title: now.scan ? `Your scalp, ${day(now.scan.at)}` : 'Your scalp', note: 'What was visible in your newest crown or parting photo, compared only with an earlier photo of the same view.' })
    + planHTML(plan, { id: 'sp', title: 'Your scalp plan', lead: 'Built from what you ticked and your Hair page answers.' });
}

async function save() {
  const s = st(); if (!shot?.q?.ok) return;
  const ratings = Object.fromEntries(SC.RATINGS.map(r => [r.id, !!ratingsNow[r.id]]));
  const flags = [...document.querySelectorAll('[data-spflag]:checked')].map(i => i.dataset.spflag);
  const id = `s${Date.now()}`, blob = await new Promise(r => shot.canvas.toBlob(r, 'image/jpeg', 0.85));
  if (!blob) return X.toast('Couldn\'t save the photo on this phone. Try again.');
  try { await put(id, blob); } catch { return X.toast('Couldn\'t save the photo on this phone. Check there is free space.'); }
  s.scans.push({ ...SC.record({ id, view, q: shot.q, measures: shot.est || {}, skin: shot.skin, wash: $('#spWash')?.value, partSide: $('#spPart')?.value || null, ratings, flags, lens: shot.source === 'file' ? null : facing, device: phoneMark(), ...Object.fromEntries(['covering', 'filter', 'wet'].map(k => [k, !!document.querySelector(`[data-sptold="${k}"]`)?.checked])) }), method: shot.source || null }); // method: 'auto' | 'camera' | 'file' (23 Dec 2026)
  // Red flags also go into the hair profile, so the Hair page shows the same doctor card.
  if (flags.length) { const h = beauty(X.S).hair; h.profile ||= {}; for (const f of flags) if (![].concat(h.profile.other || []).includes(f)) h.profile = H.toggle(h.profile, 'other', f); }
  X.persist(); dropShot(); $('#spReview').hidden = true;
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
  const [ua, ub] = await Promise.all([urlOf(a.id), urlOf(b.id)]), c = CMP.merge(SC.comparable(a, b), CMP.comparable(CMP.fromScalp(a), CMP.fromScalp(b))), ch = c.ok ? SC.skinChange(a, b) : []; // words only; no scalp-showing or width numbers (19 Dec 2026)
  const opts = sel => xs.map(x => `<option value="${x.id}" ${x.id === sel.id ? 'selected' : ''}>${day(x.at)}</option>`).join('');
  el.innerHTML = `<div class="card-head"><b>Compare</b><span class="muted small">${esc(SC.viewById(view).short)}</span></div>
    <div class="row" style="gap:8px"><label class="field" style="flex:1">Earlier<select id="spA">${opts(a)}</select></label><label class="field" style="flex:1">Later<select id="spB">${opts(b)}</select></label></div>
    <div class="row" style="gap:8px"><button type="button" class="mchip${cmp.mode === 'slide' ? ' on' : ''}" aria-pressed="${cmp.mode === 'slide'}" data-spmode="slide">Slider</button><button type="button" class="mchip${cmp.mode === 'side' ? ' on' : ''}" aria-pressed="${cmp.mode === 'side'}" data-spmode="side">Side by side</button></div>
    ${!c.ok ? '' : cmp.mode === 'slide' ? `<div class="sp-slide" id="spSlide"><img src="${ub}" alt="Later photo, ${day(b.at)}"><img class="sp-top" id="spTop" src="${ua}" alt="Earlier photo, ${day(a.at)}" style="clip-path:inset(0 50% 0 0)"><span class="sp-div" id="spDiv" style="left:50%"></span><span class="sp-tag sp-l">${day(a.at)}</span><span class="sp-tag sp-r">${day(b.at)}</span></div>
      <input type="range" id="spRange" min="0" max="100" value="50" aria-label="Slide between the earlier and later photo">`
      : `<div class="sk-pair" id="spSide"><figure><img src="${ua}" alt="Earlier photo, ${day(a.at)}"><figcaption class="muted small">${day(a.at)}</figcaption></figure><figure><img src="${ub}" alt="Later photo, ${day(b.at)}"><figcaption class="muted small">${day(b.at)}</figcaption></figure></div>`}
    ${c.ok ? '<p class="small ok" style="margin:0" id="spCmpOk">✓ Taken the same way: fair to compare.</p>' : CMP.blockedHTML(c.reasons, { id: 'spCmpWarn', retake: 'data-spretake', pick: 'data-sppick' })}${c.note ? `<p class="muted small" style="margin:0" id="spCmpSameDay">${esc(c.note)}</p>` : ''}
    ${ch.length ? `<div class="sp-est" id="spChange"><span class="eyebrow">What changed in view</span>${ch.map(x => `<p class="small" style="margin:0" data-change="${x.id}">${esc(x.text)}</p>`).join('')}<p class="muted small" style="margin:0">${esc(SC.SPECKS_LIMIT)} Light, wash day and styling change these too.</p></div>` : ''}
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
  if (LU.onLiveClick(e)) return;
  if (t.closest('[data-splive]')) return startLive();
  const who = t.closest('[data-spwho]'); if (who) { s().setup.who = who.dataset.spwho; X.persist(); return renderScalp(); }
  const lr = t.closest('[data-spliverate]'); if (lr) { liveRatings[lr.dataset.spliverate] = !liveRatings[lr.dataset.spliverate]; renderLive(); return renderCare(); }
  if (t.closest('[data-spcare]')) return $('#spCare')?.scrollIntoView?.({ block: 'start', behavior: 'smooth' });
  if (t.closest('[data-splivesave]')) return saveLive();
  if (t.closest('[data-splivedrop]')) { LU.dropResult(); liveRatings = {}; await renderScalp(); return X.toast('Discarded. Nothing was saved.'); }
  const tone = t.closest('[data-sptone]'); if (tone) { s().setup.tone = tone.dataset.sptone; X.persist(); return renderScalp(); }
  const fo = t.closest('[data-spfocus]'); if (fo) { stopCam(); s().setup.focus = fo.dataset.spfocus; picked = false; dropShot(); X.persist(); return renderScalp(); }
  const vw = t.closest('[data-spview]'); if (vw) { stopCam(); view = vw.dataset.spview; picked = true; dropShot(); cmp = { a: null, b: null, mode: cmp.mode }; return renderScalp(); }
  const c = t.closest('[data-spcam]'); if (c) { if (c.hasAttribute('data-sptimer')) { const tm = $('#spTimer'); if (tm) tm.checked = true; $('#spCapture')?.scrollIntoView?.({ block: 'start' }); } return startCam(c.dataset.spcam); }
  if (t.closest('[data-sphist]')) return $('#spHistory')?.scrollIntoView?.({ block: 'start' });
  if (t.closest('[data-spsnap]')) return snap();
  if (t.closest('[data-spsave]')) return save();
  if (t.closest('[data-sppick]')) { const a = $('#spA'); a?.scrollIntoView?.({ block: 'center' }); return a?.focus?.(); }
  if (t.closest('[data-spretake]')) { dropShot(); $('#spReview').hidden = true; $('#spResultPlan').hidden = false; return startCam(cam?.facing || 'back'); }
  if (t.closest('[data-spdiscard]')) { dropShot(); $('#spReview').hidden = true; $('#spResultPlan').hidden = false; return X.toast('Discarded. Nothing was saved.'); }
  const r = t.closest('[data-sprate]'); if (r) { const on = r.getAttribute('aria-pressed') !== 'true'; r.setAttribute('aria-pressed', on); r.classList.toggle('on', on); ratingsNow[r.dataset.sprate] = on; return renderNow(); }
  const tn = t.closest('[data-sptonenow]'); if (tn && shot) { const d = reviewDraft(); s().setup.tone = tn.dataset.sptonenow; X.persist(); await review(shot.canvas, shot.source); return restoreDraft(d); }
  const m = t.closest('[data-spmode]'); if (m) { cmp.mode = m.dataset.spmode; return renderCompare(); }
  if (t.closest('[data-sphair]')) return X.go?.('hair');
  if (t.closest('[data-spwipe]')) {
    if (typeof confirm === 'function' && !confirm('Delete all your scalp photos from this phone? This cannot be undone.')) return;
    // Only a wipe that worked is reported as done; otherwise the list stays and the person is told (19 Dec 2026).
    try { await wipe(); LU.dropResult(); } catch { return X.toast('Your scalp photos could not be deleted. Nothing was removed. Try again.'); }
    s().scans = []; X.persist(); renderScalp(); return X.toast('Scalp photos deleted.');
  }
}
async function onChange(e) {
  const t = e.target;
  if (t.id === 'spFile' && t.files?.[0]) {
    try { stopCam(); const img = await createImageBitmap(t.files[0]); await review(crop(img, img.width, img.height, W, Hh), 'file'); }
    catch { X.toast('Couldn\'t read that photo. Try again.'); }
    t.value = '';
  }
  if (t.dataset?.spliveflag) { flagNow(t.dataset.spliveflag, t.checked); liveDoctor(); return renderCare(); }
  if (t.dataset?.spdone) { const sc = st(), k = H.dayKey(Date.now()), d = ((sc.done ||= {})[k] ||= []); sc.done[k] = t.checked ? [...new Set([...d, t.dataset.spdone])] : d.filter(x => x !== t.dataset.spdone); for (const o of Object.keys(sc.done).sort().slice(0, -60)) delete sc.done[o]; X.persist(); renderCare(); return $(`[data-spdone="${t.dataset.spdone}"]`)?.focus(); }
  if (t.dataset?.spflag) { flagNow(t.dataset.spflag, t.checked); return renderNow(); }
  if (t.id === 'spA') { cmp.a = t.value; return renderCompare(); }
  if (t.id === 'spB') { cmp.b = t.value; return renderCompare(); }
}
function onInput(e) { if (e.target.id === 'spRange') { const top = $('#spTop'); if (top) top.style.clipPath = `inset(0 ${100 - +e.target.value}% 0 0)`; const d = $('#spDiv'); if (d) d.style.left = `${+e.target.value}%`; } }
/** For "Delete all my data" and tests. */
export async function deleteScalpPhotos() { await wipe(); } // rejects on failure so the caller can say so
