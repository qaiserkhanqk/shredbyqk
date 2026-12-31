// The twin on Home is the member's own photo (QK, 27 Dec 2026: "Yes, the real me"). It stands in the middle of the rings with
// its background removed on this phone. Their pixels are never redrawn, reshaped or smoothed; colour is laid over sore, told or
// trained areas only, and every area opens its page. Cut-out rules: js/twin-cut.js. What may show: js/twin-look.js. Storage: js/twin-store.js.
//   initTwin3d(ctx)  { S(), persist, toast, openSheet, closeSheet, go, who(), rehab(), muscles(), results(), why() }  (name kept for js/app.js)
//   paintTwin()      on every Home render; cheap when nothing changed
import * as L from './twin-look.js';
import * as C from './twin-cut.js';
import * as DB from './twin-store.js';
import { openCamera, stopStream } from './camrelease.js';
import { poseStamp } from './videostep.js'; // the same tracker reads uploads, so one clock for both

let X = null, box = null, list = [], listOf = null, shown = null, shownKey = '', sigs = [], drawnKey = '';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const svg = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const ICON = { care: svg('<path d="M12 5v14M5 12h14"/>'), tummy: svg('<path d="M9 4v5c0 2-4 2-4 6a5 5 0 0 0 5 5c5 0 9-3 9-8 0-3-2-4-4-4s-2-1-2-4"/>'), drop: svg('<path d="M12 4s6 6.2 6 10.2A6 6 0 0 1 6 14.2C6 10.2 12 4 12 4z"/>'), worked: svg('<path d="M4 9v6M7 7v10M17 7v10M20 9v6M7 12h10"/>'),
  sleep: svg('<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>'), brain: svg('<path d="M12 5a3 3 0 0 0-6 1 3 3 0 0 0-1 6 3 3 0 0 0 3 5 2 2 0 0 0 4 0zM12 5a3 3 0 0 1 6 1 3 3 0 0 1 1 6 3 3 0 0 1-3 5 2 2 0 0 1-4 0z"/>'), heart: svg('<path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/>') };
const BODY = 'M50 8c7 0 11 6 11 13s-4 14-7 16v5c9 3 18 5 21 11 4 9 7 34 12 52l-5 3c-6-12-10-24-13-36-1 14 3 32 3 50-1 30-6 60-9 104h-9c0-36-1-66-4-90-3 24-4 54-4 90h-9c-3-44-8-74-9-104 0-18 4-36 3-50-3 12-7 24-13 36l-5-3c5-18 8-43 12-52 3-6 12-8 21-11v-5c-3-2-7-9-7-16S43 8 50 8z';
const OUTLINE = `<svg class="tw-outline" viewBox="0 0 100 240" aria-hidden="true"><path d="${BODY}"/></svg>`;
// Where the tags sit on the plain outline, as shares of the stage.
const FLAT = { shoulderL: [.66, .23], shoulderR: [.34, .23], elbowL: [.70, .37], elbowR: [.30, .37], handL: [.76, .46], handR: [.24, .46], hipL: [.58, .49], hipR: [.42, .49], kneeL: [.58, .70], kneeR: [.42, .70], ankleL: [.58, .92], ankleR: [.42, .92], thighL: [.59, .59], thighR: [.41, .59], shinL: [.58, .80], shinR: [.42, .80], armL: [.68, .30], armR: [.32, .30], foreL: [.73, .42], foreR: [.27, .42], neck: [.5, .17], chest: [.5, .27], upper: [.5, .33], belly: [.5, .41], head: [.5, .08] };
const make = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
const opts = () => ({ rehab: X.rehab?.() || null, muscles: X.muscles?.() || {}, results: X.results?.() || [] });
const day = t => new Date(t).toLocaleDateString(document.documentElement.lang === 'ur' ? 'ur' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
/** No photo is asked for or shown: under 18, an eating-disorder flag, or the member's own choice of the outline. */
const hidden = S => { const why = L.neutralWhy(S); return why === 'minor' || why === 'choice'; };
const blocked = S => L.minorOf(S) || (L.neutralWhy(S) === 'choice' && S.prefs?.twin?.neutral !== true);

/* ---------- Stored photos ---------- */
async function load() { const who = X.who(); if (listOf === who) return list; const l = L.minorOf(X.S()) ? [] : await DB.readPhotos(who).catch(e => { console.warn('twin photos', e); return []; }); if (X.who() !== who) return []; list = l; listOf = who; shown = null; shownKey = ''; return list; }
/** One stored photo as a canvas with a clear background, and its body places. */
async function open(p) {
  const [a, m] = await Promise.all([createImageBitmap(p.picture), createImageBitmap(p.mask)]), c = make(p.w, p.h), g = c.getContext('2d'); g.drawImage(a, 0, 0, p.w, p.h); g.globalCompositeOperation = 'destination-in'; g.drawImage(m, 0, 0, p.w, p.h); a.close?.(); m.close?.(); g.globalCompositeOperation = 'source-over';
  return { c, body: C.jointsOf(p.pts, p.w, p.h), cut: p.cut, at: p.at };
}
/** Draws the member on a canvas of the page, lit where asked. → the place of the picture inside it, as shares. */
function draw(canvas, me, signals = []) {
  const b = canvas.getBoundingClientRect(); if (!b.width || !b.height) return null; const pr = Math.min(3, devicePixelRatio || 1), W = canvas.width = Math.round(b.width * pr), H = canvas.height = Math.round(b.height * pr), g = canvas.getContext('2d'), k = Math.min(W / me.c.width, H / me.c.height), w = me.c.width * k, h = me.c.height * k, x = (W - w) / 2, y = H - h;
  g.imageSmoothingQuality = 'high'; if (!me.cut) { const s = g.createRadialGradient(W / 2, 0, 0, W / 2, 0, w * 0.42); s.addColorStop(0, 'rgba(0,0,0,.5)'); s.addColorStop(1, 'rgba(0,0,0,0)'); g.save(); g.translate(0, H - h * 0.012); g.scale(1, 0.10); g.fillStyle = s; g.fillRect(0, -W, W, W * 2); g.restore(); }
  const layer = make(W, H), q = layer.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(me.c, x, y, w, h);
  const lit = signals.flatMap(s => C.spotsOn(s, me.body, L.placeOf).filter(p => p.seen).map(p => ({ ...p, c: L.COLOUR[s.kind] }))); q.globalCompositeOperation = 'source-atop'; // colour lies on the member only, never on the space around
  for (const p of lit) { const cx = x + p.x * w, cy = y + p.y * h, r = Math.max(8, p.r * h * 1.5), rgb = p.c.map(v => Math.round(v * 255)).join(','), f = q.createRadialGradient(cx, cy, 0, cx, cy, r); f.addColorStop(0, `rgba(${rgb},.42)`); f.addColorStop(0.45, `rgba(${rgb},.26)`); f.addColorStop(1, `rgba(${rgb},0)`); q.fillStyle = f; q.fillRect(cx - r, cy - r, r * 2, r * 2); }
  if (me.cut) { q.globalCompositeOperation = 'destination-out'; const f = q.createLinearGradient(0, H - h * 0.10, 0, H); f.addColorStop(0, 'rgba(0,0,0,0)'); f.addColorStop(1, 'rgba(0,0,0,1)'); q.fillStyle = f; q.fillRect(0, H - h * 0.10, W, h * 0.10); } // a photo without legs fades out; none are drawn
  g.drawImage(layer, 0, 0); return { x: x / W, y: y / H, w: w / W, h: h / H };
}

/* ---------- Home ---------- */
export function initTwin3d(ctx) {
  X = ctx; box = document.getElementById('twinStage'); if (!box) return;
  box.innerHTML = `<button type="button" class="tw-open" id="twinOpen" aria-label="Your twin">${OUTLINE}</button><div class="tw-tags" id="twinTags"></div><button type="button" class="tw-add" id="twinAdd" hidden>Add my photo</button>`;
  box.querySelector('#twinAdd').onclick = () => openAdd(); box.querySelector('#twinOpen').onclick = () => openTwin();
  box.querySelector('#twinTags').onclick = e => { const s = sigs.find(x => x.id === e.target.closest('[data-tw3]')?.dataset.tw3); if (s) X.go(s.go); };
  new ResizeObserver(() => { if (shown) place(); }).observe(box);
}
function tags(at) {
  const t = box.querySelector('#twinTags'), prev = []; t.innerHTML = sigs.map(s => {
    let x, y; const p = at && C.spotsOn(s, shown.body, L.placeOf).filter(q => q.seen).sort((a, b) => a.x - b.x)[0]; if (p) { x = at.x + p.x * at.w; y = at.y + p.y * at.h; } else [x, y] = at ? [0.5, 0.95] : FLAT[s.spots[0][0]] || [0.5, 0.4]; // not in the photo: at its foot
    x = Math.max(0.1, Math.min(0.9, x)); y = Math.max(0.05, Math.min(0.95, y)); for (let n = 0; n < 6; n++) { const hit = prev.find(q => Math.abs(q[0] - x) < 0.34 && Math.abs(q[1] - y) < 0.15); if (!hit) break; y = hit[1] > 0.6 ? hit[1] - 0.155 : hit[1] + 0.155; } prev.push([x, y]);
    return `<button type="button" class="tw-tag" data-tw3="${esc(s.id)}" data-kind="${s.kind}" style="left:${(x * 100).toFixed(1)}%;top:${(y * 100).toFixed(1)}%" aria-label="${esc(`${s.name}. ${s.line}`)}"><i>${ICON[s.icon]}</i><span>${esc(s.name)}</span></button>`; }).join('');
}
function place() { let c = box.querySelector('#twinOpen canvas'); if (!shown) { c?.remove(); box.dataset.live = ''; return tags(null); } if (!c) { c = document.createElement('canvas'); c.className = 'tw-canvas'; box.querySelector('#twinOpen').append(c); } const at = draw(c, shown, sigs); if (at) { tags(at); box.dataset.live = '1'; } }
export function paintTwin(force = false) {
  if (!box || !X) return; const S = X.S(), next = L.onHome(L.signalsFor(S, opts())), hide = hidden(S), key = JSON.stringify([X.who(), hide, next.map(s => [s.id, s.line, s.spots])]);
  if (key === drawnKey && !force) return; drawnKey = key; sigs = next; if (listOf !== X.who()) shown = null; place();
  (async () => { const l = await load(); if (key !== drawnKey) return; const last = hide ? null : l.at(-1); box.querySelector('#twinAdd').hidden = !!l.length || hide;
    const id = last ? `${X.who()}:${last.at}` : ''; if (id !== shownKey) { const me = last ? await open(last).catch(e => { console.warn('twin photo', e); return null; }) : null; if (key !== drawnKey) return; shown = me; shownKey = id; } if (!last) { shown = null; shownKey = ''; } place(); })();
}

/* ---------- The twin's page ---------- */
const rings = () => [...document.querySelectorAll('#scoreCard .hs-metric')].filter(x => x.querySelector('.hs-name'));
const scores = () => rings().map(x => [x.querySelector('.hs-name').childNodes[0].textContent.trim(), (x.querySelector('.hs-ring')?.textContent || '').trim() || '+']);
export async function openTwin() {
  const l = await load(), S = X.S(), o = opts(), all = L.signalsFor(S, o), gaps = L.unchecked(S, o), hide = hidden(S), stop = blocked(S), tn = hide ? null : C.thenNow(l), last = hide ? null : l.at(-1), mb = l.reduce((n, p) => n + p.picture.size + p.mask.size, 0) / 1048576, sc = scores();
  X.openSheet(`<div class="stack tw-sheet" id="twinSheet"><h2 class="display h2">Your twin</h2>
    ${tn ? `<div class="tw-two"><figure><canvas data-when="then"></canvas><figcaption class="small">${esc(day(tn.then.at))}</figcaption></figure><figure><canvas data-when="now"></canvas><figcaption class="small">${esc(day(tn.now.at))}</figcaption></figure></div>` : `<div class="tw-big">${last ? '<canvas data-when="now"></canvas>' : OUTLINE}</div>`}
    ${stop || S.prefs?.twin?.neutral ? '' : `<button type="button" class="${l.length && !C.due(l) ? 'ghost full' : 'cta'}" data-twr="add">${l.length ? C.due(l) ? "Take this month's photo" : 'New photo' : 'Add my photo'}</button>`}
    ${sc.length ? `<div class="tw-scores" role="group" aria-label="My scores">${sc.map(([n, v], i) => `<button type="button" data-twscore="${i}"><b>${esc(v)}</b><span>${esc(n)}</span></button>`).join('')}</div>` : ''}
    ${all.length ? `<ul class="tw-list">${all.map(s => `<li><button type="button" data-tws="${esc(s.id)}" data-kind="${s.kind}"><i>${ICON[s.icon]}</i><span><b>${esc(s.name)}</b><span class="small">${esc(s.line)}</span></span></button></li>`).join('')}</ul>` : ''}
    ${gaps.length ? `<p class="small muted" style="margin:0">Not checked yet: ${esc(gaps.join(', '))}.</p>` : ''}
    <button type="button" class="ghost" data-twr="why">Why today?</button>
    ${stop ? '' : `<label class="small tw-neutral"><input type="checkbox" id="twNeutral" ${S.prefs?.twin?.neutral ? 'checked' : ''}> <span>Show an outline, not my photo</span></label>`}
    ${l.length ? `<p class="small muted" style="margin:0">On this phone only. <span dir="ltr">${mb.toFixed(1)} MB</span></p><button type="button" class="ghost full" data-twr="del">Delete my photos</button>` : ''}</div>`);
  const root = document.getElementById('twinSheet'); if (!root) return;
  root.onclick = e => { const q = e.target.closest('[data-twscore]'); if (q) { const m = rings()[+q.dataset.twscore]; X.closeSheet(); return m?.click(); } const s = all.find(x => x.id === e.target.closest('[data-tws]')?.dataset.tws); if (s) { X.closeSheet(); return X.go(s.go); } const k = e.target.closest('[data-twr]')?.dataset.twr; if (k === 'add') openAdd(); if (k === 'why') X.why(); if (k === 'del') askDelete(); };
  root.querySelector('#twNeutral')?.addEventListener('change', e => { (S.prefs ||= {}).twin = { ...(S.prefs.twin || {}), neutral: e.target.checked }; X.persist(); paintTwin(true); openTwin(); });
  for (const c of root.querySelectorAll('canvas[data-when]')) { const p = c.dataset.when === 'then' ? tn.then : tn?.now || last; open(p).then(me => { if (c.isConnected) draw(c, me, c.dataset.when === 'now' && !tn ? L.onHome(all) : []); }, e => console.warn('twin photo', e)); }
}
function askDelete() {
  X.openSheet('<div class="stack tw-sheet" id="twinSheet"><h2 class="display h2">Delete all your twin photos?</h2><p class="small muted" style="margin:0">They cannot be brought back.</p><div class="btn-row"><button type="button" class="ghost" data-twr="keep">Keep them</button><button type="button" class="cta" data-twr="yes">Delete</button></div></div>');
  document.getElementById('twinSheet').onclick = async e => { const k = e.target.closest('[data-twr]')?.dataset.twr; if (k === 'keep') openTwin(); if (k === 'yes') { if (await deletePhotos()) { X.closeSheet(); X.toast('Your photos are deleted.'); } } };
}
export async function deletePhotos() { try { await DB.deleteAll(X.who()); } catch (e) { console.warn(e); X.toast('Not deleted. Try again.'); return false; } list = []; shown = null; shownKey = ''; paintTwin(true); return true; }

/* ---------- Adding a photo ---------- */
export function openAdd() {
  if (blocked(X.S())) return; X.openSheet(`<div class="stack tw-sheet" id="twinSheet"><h2 class="display h2">Your photo</h2><p style="margin:0">Whole body, normal fitted clothes, good light.</p>
    <button type="button" class="cta" data-twr="cam">Take a photo</button><label class="ghost full tw-file">Choose a photo<input type="file" id="twFile" accept="image/*" hidden></label><button type="button" class="ghost full" data-twr="skip">Skip</button>
    <p class="small muted" id="twNote" role="status" style="margin:0">Your photo stays on this phone.</p></div>`);
  still().catch(() => {}); // warm up while the member picks
  const root = document.getElementById('twinSheet'); root.onclick = e => { const k = e.target.closest('[data-twr]')?.dataset.twr; if (k === 'cam') { X.closeSheet(); openCam(); } if (k === 'skip') X.closeSheet(); };
  root.querySelector('#twFile').onchange = async e => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; let b = null; try { b = await createImageBitmap(f, { imageOrientation: 'from-image' }); await review(b, b.width, b.height); } catch (x) { fail(x); } finally { b?.close?.(); } };
}
const note = t => { const n = document.getElementById('twNote'); if (n) n.textContent = t; };
const fail = e => { console.warn('twin photo', e); note('That did not work. Try another photo.'); X.toast('That did not work. Try another photo.'); };
const still = () => import('./pose.js').then(P => P.getImageLandmarker('heavy', { masks: true }));
/** Finds the member and cuts them out. A photo with bars or a lot of room around them is looked at again up close. */
async function cutOut(img, W, H) {
  const [lm, { windows }] = await Promise.all([still(), import('./twin-face.js')]); let hit = null;
  for (const [x, y, w, h] of windows(W, H).slice(0, 8)) { // [J] 8 looks at most
    const k = Math.min(1, 1440 / Math.max(w, h)), c = make(w * k, h * k); c.getContext('2d', { willReadFrequently: true }).drawImage(img, x, y, w, h, 0, 0, c.width, c.height); const r = lm.detect(c), pts = r?.landmarks?.[0], m = r?.segmentationMasks?.[0]; let mask = null; if (pts && m) mask = { w: m.width, h: m.height, d: Float32Array.from(m.getAsFloat32Array()) }; r?.segmentationMasks?.forEach(q => q.close?.()); if (mask) { hit = { c, pts, mask }; break; } await new Promise(ok => setTimeout(ok));
  }
  if (!hit) return { why: 'none' }; const { c, pts, mask } = hit, w = c.width, h = c.height, rgba = c.getContext('2d').getImageData(0, 0, w, h); let m = mask.d;
  if (mask.w !== w || mask.h !== h) { m = new Float32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) m[y * w + x] = mask.d[Math.min(mask.h - 1, Math.floor(y * mask.h / h)) * mask.w + Math.min(mask.w - 1, Math.floor(x * mask.w / w))]; }
  const why = C.problem(pts, w, h, C.lightOf(rgba.data, m)); if (C.HARD.includes(why)) return { why }; const a = C.sharpen(C.cleanMask(m, w, h), rgba.data, w, h), b = C.boxOf(a, w, h); if (!b || b.h < 200) return { why: 'none' };
  C.wipe(rgba.data, a, w, h); const pic = make(w, h); pic.getContext('2d').putImageData(rgba, 0, 0); const al = new ImageData(w, h); for (let i = 0; i < a.length; i++) al.data[i * 4 + 3] = Math.round(a[i] * 255); const mk = make(w, h); mk.getContext('2d').putImageData(al, 0, 0); c.width = c.height = 1; return { why, pic, mk, b, pts, w, h };
}
const blob = (c, type, q) => new Promise((ok, no) => c.toBlob(b => (b ? ok(b) : no(new Error('no picture'))), type, q));
async function pack(r, flip) {
  const k = Math.min(1, C.TALL / r.b.h), w = Math.round(r.b.w * k), h = Math.round(r.b.h * k), part = s => { const c = make(w, h), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; if (flip) { g.translate(w, 0); g.scale(-1, 1); } g.drawImage(s, r.b.x, r.b.y, r.b.w, r.b.h, 0, 0, w, h); return c; };
  return { at: Date.now(), w, h, cut: r.b.cut || r.why === 'feet', pts: C.pointsIn(r.pts, r.w, r.h, r.b, flip), picture: await blob(part(r.pic), 'image/jpeg', 0.92), mask: await blob(part(r.mk), 'image/png') };
}
async function review(img, W, H) {
  const who = X.who(); if (!document.getElementById('twNote')) X.openSheet('<div class="stack tw-sheet" id="twinSheet"><h2 class="display h2">Your photo</h2><p id="twNote" role="status" style="margin:0"></p></div>'); note('Cutting out the background…'); await new Promise(ok => setTimeout(ok, 60));
  const r = await cutOut(img, W, H); if (X.who() !== who) return; if (C.HARD.includes(r.why)) { X.toast(C.SAY[r.why]); openAdd(); note(C.SAY[r.why]); return; } let flip = false, p = await pack(r, flip);
  X.openSheet(`<div class="stack tw-sheet" id="twinSheet"><h2 class="display h2">Use this photo?</h2><div class="tw-big"><canvas></canvas></div>${r.why ? `<p role="status" style="margin:0">${esc({ feet: 'Your feet are not in the picture.', head: 'Your head is cut off.', sides: 'Your arms are cut off.', far: 'You are a bit far away.', turned: 'You are not facing the camera.' }[r.why])}</p>` : ''}
    <button type="button" class="cta" data-twr="use">Use this photo</button><div class="btn-row"><button type="button" class="ghost" data-twr="again">Take again</button><button type="button" class="ghost" data-twr="flip">Swap left and right</button></div></div>`);
  const root = document.getElementById('twinSheet'), show = async () => { const me = await open(p); const c = root.querySelector('canvas'); if (c?.isConnected) draw(c, me); }; await show();
  root.onclick = async e => { const k = e.target.closest('[data-twr]')?.dataset.twr; if (k === 'again') return openAdd(); if (k === 'flip') { flip = !flip; p = await pack(r, flip); return show(); } if (k !== 'use') return; if (X.who() !== who || blocked(X.S())) return X.closeSheet();
    try { await DB.savePhoto(who, p); await DB.deleteFace(who); } catch (x) { console.warn(x); return X.toast('Not saved. Free some space and try again.'); } listOf = null; X.closeSheet(); paintTwin(true); X.toast('Your twin is ready.'); };
}

/* ---------- The guided camera ---------- */
let cam = null;
export function closeCam() { const c = cam; cam = null; if (!c) return; clearTimeout(c.timer); stopStream(c.stream); document.removeEventListener('visibilitychange', c.onHide); removeEventListener('keydown', c.onKey); c.el.remove(); }
async function openCam(facing = 'user') {
  closeCam(); const el = document.createElement('div'); el.id = 'twCam'; el.className = 'tw-cam'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Take a photo');
  el.innerHTML = `<video playsinline muted autoplay></video><svg class="tw-guide" viewBox="0 0 100 240" aria-hidden="true"><path d="${BODY}"/></svg><p class="tw-say" role="status">Stand the phone up and step back.</p><b class="tw-count" aria-live="assertive"></b><div class="tw-bar"><button type="button" class="ghost" data-c="x">Close</button><button type="button" class="cta" data-c="go">Take it</button><button type="button" class="ghost" data-c="turn">Turn camera</button></div>`;
  document.body.append(el); const me = cam = { el, stream: null, timer: 0, ok: 0, left: 0, facing, onHide: () => { if (document.hidden) closeCam(); }, onKey: e => { if (e.key === 'Escape') closeCam(); } }, say = t => { const s = el.querySelector('.tw-say'); if (s.textContent !== t) s.textContent = t; }, video = el.querySelector('video'), count = el.querySelector('.tw-count');
  document.addEventListener('visibilitychange', me.onHide); addEventListener('keydown', me.onKey); el.querySelector('[data-c="x"]').focus();
  el.onclick = e => { const k = e.target.closest('[data-c]')?.dataset.c; if (k === 'x') closeCam(); if (k === 'turn') openCam(facing === 'user' ? 'environment' : 'user'); if (k === 'go') { me.forced = true; me.left = me.left || 5; } };
  try { me.stream = await openCamera(navigator.mediaDevices, { width: { ideal: 1920 }, height: { ideal: 1080 } }, facing, () => cam === me); } catch (e) { console.warn('twin camera', e); if (cam === me) { closeCam(); X.toast('The camera did not open. Choose a photo instead.'); openAdd(); } return; }
  if (!me.stream || cam !== me) return; me.stream.getVideoTracks()[0]?.addEventListener('ended', () => { if (cam === me) closeCam(); }); video.srcObject = me.stream; video.classList.toggle('mirror', facing === 'user'); await video.play().catch(() => {});
  let live = null; import('./pose.js').then(P => P.getVideoLandmarker()).then(l => { live = l; }, e => console.warn('twin guide', e)); // without it the button still takes the photo
  const small = make(1, 1), look = () => { const w = video.videoWidth, h = video.videoHeight; if (!live || !w) return null; const k = 480 / Math.max(w, h); if (small.width !== Math.round(w * k)) { small.width = Math.round(w * k); small.height = Math.round(h * k); } const g = small.getContext('2d', { willReadFrequently: true }); g.drawImage(video, 0, 0, small.width, small.height); const p = live.detectForVideo(small, poseStamp())?.landmarks?.[0]; if (!p) return 'none';
    const x0 = Math.max(0, Math.min(p[11].x, p[12].x)) * small.width, y0 = Math.max(0, p[11].y) * small.height, bw = Math.max(4, Math.abs(p[11].x - p[12].x) * small.width), bh = Math.max(4, Math.min(0.99, p[23].y) * small.height - y0), d = g.getImageData(x0, y0, bw, bh).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114; return C.problem(p, small.width, small.height, s / (d.length / 4) / 255); };
  let last = performance.now(); const tick = async () => { if (cam !== me) return; let why = null; try { why = look(); } catch (e) { console.warn('twin guide', e); live = null; } const now = performance.now(), dt = (now - last) / 1000; last = now;
    if (why !== null) { say(C.SAY[why]); me.ok = why === '' ? me.ok + dt : 0; if (!me.left && me.ok > 1) me.left = 5; if (why && !me.forced) me.left = 0; } // the count starts by itself: the member is too far away to press
    if (me.left) { me.left = Math.max(0, me.left - dt); count.textContent = me.left ? Math.ceil(me.left) : ''; if (!me.left) return shoot(); } else count.textContent = ''; me.timer = setTimeout(tick, 220); };
  const shoot = async () => { const w = video.videoWidth, h = video.videoHeight; if (!w) { me.timer = setTimeout(tick, 300); return; } const c = make(w, h); c.getContext('2d').drawImage(video, 0, 0); closeCam(); try { await review(c, w, h); } catch (e) { fail(e); openAdd(); } finally { c.width = c.height = 1; } };
  tick();
}
