// Live scalp scanner: camera screen, voice, result and hair routine (27 Dec 2026). Rules: js/scalplive.js.
// Opened by js/scalp-ui.js, which owns saving and this phone's picture storage. Nothing is kept unless Save is tapped;
// pictures and readings of an unsaved scan are cleared on leaving, on sign-out and when the app goes to the background.
import * as SC from './scalp.js';
import * as SL from './scalplive.js';
import * as FS from './skinscan.js';
import * as P from './scanprivacy.js';
import { cover } from './skinfx.js';
import { showLayer, WHERE } from './skinlayers.js';

const $ = q => document.querySelector(q), esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const W = 600, H = 800, AW = 240, AH = 320, BLUE = '#46CDFF';
let steps = SL.STEPS; // One Scan asks for fewer stops (x.stops)
let run = null, session = null, stopper = null, result = null, X = null, block = null; // X: { setup, tr, before, onResult, persist }

/* ---------- Voice, buzz and tone: the phone may be out of sight ---------- */
let audio = null;
function speak(t) { try { const say = X?.tr?.(t) || t, u = new SpeechSynthesisUtterance(say); u.lang = say !== t ? 'ur-PK' : 'en-GB'; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch { /* no voice: the tones and buzz still work */ } }
function beep(hz = 880, ms = 120) { try { if (!audio) return; const o = audio.createOscillator(), g = audio.createGain(); o.frequency.value = hz; g.gain.value = 0.12; o.connect(g); g.connect(audio.destination); o.start(); o.stop(audio.currentTime + ms / 1000); } catch { /* no sound */ } }
const buzz = p => { try { navigator.vibrate?.(p); } catch { /* not on this phone */ } };
const show = t => { const m = $('#slSay'); if (m && m.textContent !== t) m.textContent = t; };

/** The part of the frame that is judged and kept: 3:4, from the middle. */
function crop(src, sw, sh, w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const k = Math.max(w / sw, h / sh); c.getContext('2d', { willReadFrequently: true }).drawImage(src, (w - sw * k) / 2, (h - sh * k) / 2, sw * k, sh * k); return c; }
const pixels = c => c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height).data;

export const scalpLiveOn = () => !!run;
export const scalpResult = () => result;

/** Opens the camera. x: see X above. Resolves once it is running (or has said why not). */
export async function startScalpLive(x) {
  stopScalpLive(); dropResult(); X = x; steps = x.stops ? SL.STEPS.filter(s => x.stops.includes(s.view)) : SL.STEPS;
  $('#slCam').hidden = false; document.body.classList.add('sc-live'); $('#slAsk').hidden = true; show('Starting camera…'); drawDots();
  try { audio ||= new (globalThis.AudioContext || globalThis.webkitAudioContext)(); audio.resume?.(); } catch { audio = null; }
  session ||= P.cameraSession({ onEnded: () => close('Camera access ended. Nothing was saved.') });
  let stream; try { stream = await session.start({ video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 960 } }, audio: false }); }
  catch { return close('Camera not available. Allow camera access in Settings.'); }
  if (!stream) return;
  const v = $('#slVideo'), my = session.generation; v.srcObject = stream; try { await v.play(); } catch { /* frames still arrive */ }
  if (!session.current(my)) return;
  run = { i: 0, shots: [], prev: null, busy: false, ready: 0, said: null, stepAt: 0, live: null, t0: performance.now(), timer: 0 };
  stopper = P.autoStop(why => close(why === 'timeout' ? 'The camera timed out. Nothing was saved.' : 'Stopped when you left the app. Nothing was saved.'), { ms: 60000 });
  requestAnimationFrame(paint);
  if (!X.setup.tone) return askTone(); // one tap, once ever: without it hair cannot be told from scalp
  begin();
}
function askTone() {
  show(''); const el = $('#slAsk'); el.hidden = false;
  el.innerHTML = `<b>Is your hair darker than your scalp?</b><div class="btn-row">${[['darker', 'Yes'], ['lighter', 'No, lighter'], ['same', 'About the same']].map(([k, t]) => `<button type="button" class="ghost" data-sl="tone" data-v="${k}">${t}</button>`).join('')}</div>`;
}
function begin() { if (!run) return; $('#slAsk').hidden = true; run.timer = setInterval(tick, 330); step(0); }
function step(i) {
  const s = steps[i]; if (!s) return finish();
  Object.assign(run, { i, ready: 0, prev: null, live: null, said: null, stepAt: performance.now() }); drawDots();
  const t = X.setup.who === 'helper' ? s.helper : s.alone; show(t); speak(t);
}
function drawDots() { const el = $('#slDots'); if (el) el.innerHTML = steps.map((s, i) => `<span class="${run && run.shots.some(x => x.view === s.view) ? 'done' : run && i === run.i ? 'now' : ''}">${esc(s.name)}</span>`).join(''); }

async function tick() {
  const a = run, v = $('#slVideo'); if (!a || a.busy || !v?.videoWidth) return; a.busy = true;
  try {
    const s = steps[a.i], tone = X.setup.tone, c = crop(v, v.videoWidth, v.videoHeight, AW, AH), d = pixels(c); P.wipeVisuals({ canvases: [c] });
    const q = SL.judge(d, AW, AH, s.view, tone), here = SL.headHere(d, AW, AH, s.view, tone), th = SC.thumb(d, AW, AH), move = SC.motion(th, a.prev); a.prev = th;
    const m = here && q.ok ? SL.scalpMask(d, AW, AH, s.view, tone) : null; a.live = m && !m.why ? m : null;
    const now = performance.now(), k = SL.cue({ q, here, move }); if (now - a.stepAt < s.wait) return; // time to get into place
    show(k.text); if (here) stopper?.touch();
    if (SL.speakNow(k.id, a.said, now)) { speak(k.text); a.said = { id: k.id, at: now }; }
    a.ready = k.ready ? a.ready + 1 : 0; if (k.ready) beep(660 + a.ready * 110, 80);
    if (a.ready >= SL.LIVE.readyTicks) { await take(a, s, v, tone); if (run === a) next(a); }
    else if (now - a.stepAt > SL.LIVE.skipMs) { speak('Skipping this one.'); next(a); }
  } finally { a.busy = false; }
}
function next(a) { if (run === a) step(a.i + 1); }
/** Three quick frames; the sharpest that still passes is kept. A camera feed that never changes is refused. */
async function take(a, s, v, tone) {
  let best = null; const sigs = [];
  for (let n = 0; n < 3 && run === a; n++) {
    const big = crop(v, v.videoWidth, v.videoHeight, W, H), small = crop(big, W, H, AW, AH), d = pixels(small), q = SL.judge(d, AW, AH, s.view, tone), sig = FS.signature(d, AW, AH); P.wipeVisuals({ canvases: [small] });
    const again = sigs.some(z => FS.isRepeat(sig, z)); sigs.push(sig);
    if (!q.ok || again || (best && q.sharp <= best.q.sharp)) P.wipeVisuals({ canvases: [big] }); else { if (best) P.wipeVisuals({ canvases: [best.canvas] }); best = { view: s.view, canvas: big, q, d }; }
    await new Promise(r => setTimeout(r, 110));
  }
  if (run !== a || !best || sigs.length < 2 || sigs.slice(1).every(z => FS.isRepeat(z, sigs[0]))) { if (best) P.wipeVisuals({ canvases: [best.canvas] }); return; }
  const { d } = best; delete best.d;
  best.est = SC.estimate(d, AW, AH, s.view, tone); best.skin = SC.scalpSkin(d, AW, AH, s.view, tone); const m = SL.scalpMask(d, AW, AH, s.view, tone); best.mask = m.why ? null : m;
  a.shots.push(best); beep(1320, 160); buzz(60);
}
function finish() {
  const shots = run.shots; run.shots = []; stopCam();
  if (!shots.length) return X.onResult(null, 'No clear picture this time. Try more light, or ask someone to help.');
  speak('All done.'); buzz([60, 60, 60]); result = { shots, at: Date.now(), view: (shots.find(s => s.mask) || shots[0]).view, outline: true }; X.onResult(result);
}
function close(why) { stopCam(); const cb = X?.onResult; cb?.(null, why); }
function stopCam() {
  if (run) { clearInterval(run.timer); P.wipeVisuals({ canvases: run.shots.map(s => s.canvas) }); } run = null; stopper?.dispose(); stopper = null; session?.stop();
  try { globalThis.speechSynthesis?.cancel(); } catch { /* none */ }
  P.wipeVisuals({ videos: [$('#slVideo')], canvases: [$('#slFx')] }); document.body.classList.remove('sc-live'); const el = $('#slCam'); if (el) el.hidden = true;
}
export const stopScalpLive = stopCam;
export function dropResult() { closeLayer(); if (result) P.wipeVisuals({ canvases: [...result.shots.map(s => s.canvas), $('#slPic')] }); result = null; const el = $('#spFound'); if (el) { el.innerHTML = ''; el.hidden = true; } }

/** Taps inside the camera screen. */
export function onLiveClick(e) {
  const t = e.target.closest('[data-sl]'); if (!t) return false; const k = t.dataset.sl;
  if (k === 'close') close(); else if (k === 'skip' && run?.timer) next(run); else if (k === 'tone') { X.setup.tone = t.dataset.v; X.persist(); begin(); }
  else if (k === 'view' && result) { result.view = t.dataset.v; X.onResult(result); } else if (k === 'outline' && result) { result.outline = !result.outline; X.onResult(result); }
  else if (k === 'area') openLayer(t.dataset.layer, t.dataset.name); else if (k === 'layerClose') closeLayer(); else return false;
  return true;
}

/* ---------- Drawing ---------- */
/** The scalp that was told apart from hair, tinted with a bright edge, and the parting's width as thin bars. */
function outline(g, m, x0, y0, k) {
  const { box: b, mask, rows } = m; g.fillStyle = `${BLUE}47`; g.beginPath(); const edge = [];
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) {
    const i = y * b.w + x; if (!mask[i]) continue; const px = x0 + (b.x + x) * k, py = y0 + (b.y + y) * k; g.rect(px, py, k + 0.5, k + 0.5);
    if (!x || !y || x === b.w - 1 || y === b.h - 1 || !mask[i - 1] || !mask[i + 1] || !mask[i - b.w] || !mask[i + b.w]) edge.push(px, py);
  }
  g.fill(); g.fillStyle = `${BLUE}F2`; g.beginPath(); for (let i = 0; i < edge.length; i += 2) g.rect(edge[i], edge[i + 1], k, k); g.fill();
  g.strokeStyle = '#FFFFFFF2'; g.lineWidth = Math.max(1.5, k * 0.8); g.beginPath();
  for (const [y, a, z] of rows.filter((_, i) => i % 12 === 6)) { const py = y0 + (b.y + y) * k, xa = x0 + (b.x + a) * k, xz = x0 + (b.x + z) * k; g.moveTo(xa, py); g.lineTo(xz, py); g.moveTo(xa, py - 4 * k); g.lineTo(xa, py + 4 * k); g.moveTo(xz, py - 4 * k); g.lineTo(xz, py + 4 * k); }
  g.stroke();
}
function paint() {
  const a = run, v = $('#slVideo'), cv = $('#slFx'); if (!a || !cv) return; requestAnimationFrame(paint);
  const now = performance.now(); if (now - (a.drawn || 0) < 40) return; a.drawn = now;
  const d = Math.min(1.5, globalThis.devicePixelRatio || 1), cw = Math.round(cv.clientWidth * d), ch = Math.round(cv.clientHeight * d); if (!cw || !v?.videoWidth) return;
  if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; }
  const g = cv.getContext('2d'), C = cover(v.videoWidth, v.videoHeight, cw, ch), w3 = Math.min(v.videoWidth, v.videoHeight * 0.75), k = w3 * C.k / AW, x0 = cw / 2 - AW * k / 2, y0 = ch / 2 - AH * k / 2, r = SC.BOX * AW * k / 2 * 1.42;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches; g.clearRect(0, 0, cw, ch);
  g.fillStyle = '#06070880'; g.beginPath(); g.rect(0, 0, cw, ch); g.moveTo(cw / 2 + r, ch / 2); g.arc(cw / 2, ch / 2, r, 0, 7, true); g.fill('evenodd');
  if (a.live) outline(g, a.live, x0, y0, k);
  g.lineWidth = 3 * d; g.strokeStyle = '#FFFFFF59'; g.beginPath(); g.arc(cw / 2, ch / 2, r, 0, 7); g.stroke();
  const f = a.ready / SL.LIVE.readyTicks; g.lineCap = 'round'; g.strokeStyle = `${BLUE}F2`; g.beginPath();
  if (f > 0) g.arc(cw / 2, ch / 2, r, -Math.PI / 2, -Math.PI / 2 + f * 2 * Math.PI); else if (!still) { const t = now / 700; g.arc(cw / 2, ch / 2, r, t, t + 0.9); } g.stroke();
}
export function drawResult() {
  const cv = $('#slPic'), s = result?.shots.find(x => x.view === result.view); if (!cv || !s) return; cv.width = W; cv.height = H; const g = cv.getContext('2d'); g.drawImage(s.canvas, 0, 0);
  if (result.outline && s.mask) outline(g, s.mask, 0, 0, W / AW);
}
const ICON = '<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="19" class="sc-ring0"/><path d="M12 19v10M36 19v10M12 24h24" stroke="rgb(70,205,255)" stroke-width="3" stroke-linecap="round" fill="none" transform="rotate(90 24 24)"/></svg>';
/** The top of the result: own picture with the outline, and the areas. The rest is drawn by js/scalp-ui.js. */
export function resultHTML() {
  const areas = SL.found(result.shots, X.before), s = result.shots.find(x => x.view === result.view), C = 2 * Math.PI * 19, read = result.shots.some(x => x.skin && !x.skin.why);
  return `<div class="sc-map"><canvas id="slPic" role="img" aria-label="${esc(SL.STEPS.find(z => z.view === result.view).name)}"></canvas>
      <div class="sc-views" id="slViews" role="group" aria-label="Views">${result.shots.map(x => `<button type="button" class="chip ${x.view === result.view ? 'on' : ''}" data-sl="view" data-v="${x.view}" aria-pressed="${x.view === result.view}">${esc(SL.STEPS.find(z => z.view === x.view).name)}</button>`).join('')}${s.mask ? `<button type="button" class="chip" data-sl="outline" aria-pressed="${result.outline}">${result.outline ? 'Hide outline' : 'Show outline'}</button>` : ''}</div></div>
    <b>${areas.some(a => a.value != null) ? 'Areas to work on' : read ? 'Nothing stood out' : 'Scalp skin not read this time'}</b>
    ${areas.length ? `<div class="sc-areas" id="slAreas">${areas.map(a => `<button type="button" class="sc-area" data-sl="area" data-layer="${a.layer}" data-name="${esc(a.name)}" data-id="${a.id}">${a.value == null ? ICON : `<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="19" class="sc-ring0"/><circle cx="24" cy="24" r="19" class="sc-ring1" style="stroke:rgb(90,215,255);stroke-dasharray:${(C * a.value / 100).toFixed(1)} ${C.toFixed(1)}"/></svg>`}<b>${esc(a.name)}</b><span class="muted small">${esc(a.where)}</span><span class="small sc-word">${esc(a.word)}</span></button>`).join('')}</div>` : ''}
    ${areas.some(a => a.id === 'specks') ? `<p class="muted small" style="margin:0" id="slSpecks">Specks can be flakes, dust or product.</p>` : ''}`;
}
function openLayer(id, name) {
  closeLayer(); const w = WHERE[id], el = $('#slLayer'); if (!w || !el) return; el.hidden = false;
  el.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(name)}"><div class="card-head"><b>${esc(name)}</b><button type="button" class="linkbtn" data-sl="layerClose">Close</button></div><div id="slBlock"></div><p style="margin:0"><b>${esc(w.layer)}</b> <span class="muted">${esc(w.line)}</span></p><p class="muted small" style="margin:0">Drawing of a typical scalp, not yours.</p></div>`;
  block = showLayer($('#slBlock'), id); el.querySelector('[data-sl]')?.focus();
}
function closeLayer() { block?.stop(); block = null; const el = $('#slLayer'); if (el) { el.hidden = true; el.innerHTML = ''; } }
