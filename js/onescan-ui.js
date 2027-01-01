// One Scan screen (31 Dec 2026): one start button, the voice leads, one result, one Save. Rules: js/onescan.js.
// Stand (front, then side) with the phone propped up and the front camera on, so the person sees the screen → pick the
// phone up for the face → the top of the head with the back camera. Face and hair are the app's own scans, borrowed
// (scanFaceFor, scanHairFor), one camera at a time. Pictures of the standing part are read and wiped at once; only
// numbers wait for Save. Leaving, signing out or closing clears everything that was not saved.
import * as OS from './onescan.js';
import * as P from './scanprivacy.js';
import { toPx } from './angles.js';
import { setupIssue, SetupGate } from './cam-setup.js';
import { videoLight } from './camrelease.js';
import { getVideoLandmarker, getImageLandmarker, dropLandmarker, closeLandmarker, drawPose } from './pose.js';
import { liveSkeletonFlag } from './live-skeleton-flags.js';
import { toGrid, buildBodyMesh, drawBodyMesh, MESH } from './bodymesh.js';
import { SCAN } from './theme.js';

// X: { S, on(), hairOn(), face(), hair(), body(), savePosture(f, sd), say(text), hush(), toast(text), readFrames? }
let X = null, scan = null, run = null, look = null, cam = null, stopper = null, posture = null, busy = false, turn = 0;
const $ = q => document.querySelector(q), esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const say = t => { try { X.say(t); } catch { /* the words are on screen too */ } };
const nameOf = id => OS.PARTS.find(p => p.id === id);

export function initOneScan(x) { X = x; $('#onescan').addEventListener('click', onClick); }
/** Leaving the screen, sign-out or switching person: cameras off, unsaved readings and pictures gone. */
export function leaveOneScan() {
  if (!X) return; turn++; if (scan) X.hush?.(); stopStand(); posture = null;
  if (scan) { loaded.face?.dropFaceScan(); loaded.hair?.dropHairScan(); }
  scan = null; busy = false; const r = $('#osResult'); if (r) { r.innerHTML = ''; r.hidden = true; }
}
const loaded = { face: null, hair: null };

export function renderOneScan() {
  const ok = OS.allowed(X.S, X.on()), live = !!scan && !OS.next(scan);
  $('#osIntro').hidden = live;
  $('#osIntro').innerHTML = !ok ? '<p class="small" style="margin:0" id="osOff">One Scan is for adults.</p>'
    : `<ol class="steps"><li>Stand the phone up at hip height, screen facing you.</li><li>Step back about 2 metres. Fitted clothes, good light.</li><li>Follow the voice.</li></ol>
      <button type="button" class="cta" data-os="start" id="osStart">Start</button><p class="muted small" style="margin:0">Pictures stay on this phone.</p>`;
  renderResult();
}

/* ---------- Running the parts ---------- */
async function start() {
  if (!OS.allowed(X.S, X.on())) return renderOneScan();
  leaveOneScan(); scan = OS.create({ hair: X.hairOn() }); go();
}
/** Runs the next part, or shows the result. `mine` stops an answer that arrives after the person has left. */
async function go() {
  const id = scan && OS.next(scan), mine = turn; if (!scan) return;
  if (!id) { say('All done.'); return renderOneScan(); }
  const done = r => { if (mine !== turn || !scan) return; OS.settle(scan, id, document.hidden ? { ...r, halt: true } : r); go(); }; // in the background: no next camera
  $('#osResult').hidden = true;
  if (id === 'stand') return stand(done);
  try {
    const m = await (id === 'face' ? X.face() : X.hair()); if (mine !== turn) return; loaded[id] = m;
    if (id === 'face') { say(posture ? 'Good. Now pick up the phone and hold it in front of your face.' : 'Hold the phone in front of your face.'); await m.scanFaceFor($('#osHost'), done); }
    else await m.scanHairFor($('#osHost'), OS.HAIR_STOPS, done); // it speaks its own first line
  } catch (e) { console.warn('one scan', id, e); done({ ok: false, why: 'This part could not open. Try again.' }); }
}

/* ---------- Standing: front, then side ---------- */
const show = t => { const m = $('#osSay'); if (m && m.textContent !== t) m.textContent = t; };
function cue(a, text, now = performance.now()) { show(text); if (OS.speakNow(text, a.said, now)) { say(text); a.said = { text, at: now }; } }
async function stand(done) {
  posture = null; stopStand();
  const end = r => { stopStand(); done(r); };
  cam ||= P.cameraSession({ onEnded: () => run?.end({ ok: false, why: 'Camera access ended.' }) });
  $('#osCam').hidden = false; document.body.classList.add('sc-live'); show('Starting camera…');
  const off = why => { stopStand(); done({ ok: false, why, noCamera: true }); };
  let stream, lm;
  try { stream = await cam.start({ video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 960 } }, audio: false }); }
  catch { return off('Camera not available. Allow camera access in Settings.'); }
  if (!stream) return;
  const v = $('#osVideo'), my = cam.generation; v.srcObject = stream; try { await v.play(); } catch { /* frames still arrive */ }
  look = { grid: null, at: 0, bones: null, noBones: !liveSkeletonFlag('scan') }; bones(look); // with the tracker, not after it: the front view is over in seconds
  // The tracker that also gives the person's outline; the ordinary one if this phone can't run it (then no blue lines).
  try { lm = await getVideoLandmarker(undefined, { masks: true }).catch(() => getVideoLandmarker()); } catch { if (cam.current(my)) { stopStand(); done({ ok: false, why: 'Body tracking could not start. Try again.' }); } return; }
  if (!cam.current(my)) { if ($('#osCam').hidden) closeLandmarker(lm); return; } // a newer start is using it
  run = { look, lm, end, view: 'front', gate: new SetupGate(), read: {}, tries: 0, said: null, front: 0, since: performance.now(), busy: false, timer: 0 };
  stopper = P.autoStop(() => run?.end({ ok: false, why: 'Stopped when you left the app.' }), {}); // the app went to the background
  if (!X.readFrames) getImageLandmarker('heavy', { masks: true }).catch(() => {}); // ready before the person holds still; a failure is told in take()
  steps(); cue(run, 'Face the phone'); run.timer = setInterval(tick, 66);
}
const steps = () => { const el = $('#osDots'); if (el && run) el.innerHTML = [['front', 'Front'], ['side', 'Side']].map(([k, t]) => `<span class="${run.read[k] ? 'done' : run.view === k ? 'now' : ''}">${t}</span>`).join(''); };
function grab(v, max = 1280) { const k = Math.min(1, max / Math.max(v.videoWidth, v.videoHeight)), c = document.createElement('canvas'); c.width = Math.round(v.videoWidth * k); c.height = Math.round(v.videoHeight * k); c.getContext('2d', { willReadFrequently: true }).drawImage(v, 0, 0, c.width, c.height); return c; }
async function tick() {
  const a = run, v = $('#osVideo'); if (!a || a.busy || !v?.videoWidth) return; a.busy = true;
  try {
    const now = performance.now(), w = v.videoWidth, h = v.videoHeight;
    if (now - a.since > OS.STAND.viewMs) return a.end({ ok: false, why: 'I couldn\'t see your whole body clearly.' });
    let px; try { px = see(a, v, now); } catch { await dropLandmarker(a.lm); return a.end({ ok: false, why: 'Body tracking stopped. Try again.' }); }
    const g = a.gate.push(setupIssue({ px, w, h, view: a.view, seenView: OS.seenAs(a.view, px, a.front), joints: OS.jointsFor(a.view, px), light: videoLight(v)?.issue }), now);
    a.good = !g.issue; cue(a, g.say, now);
    if (!g.ready) a.okAt = null; else a.okAt ??= now;
    if (!g.ready || !a.look.bones?.active) a.bonesAt = null; else a.bonesAt ??= now;
    if (g.ready && OS.lookReady(a.look, now - a.okAt, a.bonesAt == null ? 0 : now - a.bonesAt)) await take(a, v);
  } finally { a.busy = false; }
}
/** Reads this view from a few pictures, with the posture check's own refusals (stanceProblem), then moves on. */
async function take(a, v) {
  const shots = []; let front = 0;
  try {
    for (let i = 0; i < OS.STAND.frames && run === a; i++) { shots.push(grab(v)); await new Promise(r => setTimeout(r, OS.STAND.gapMs)); if (run === a) try { see(a, v, performance.now()); } catch { /* the reading below has its own check */ } }
    if (run !== a) return;
    clearLook(a); await new Promise(r => setTimeout(r, 30)); if (run !== a) return; // reading holds the screen up: no old lines left on a person who moves
    const B = await X.body(), r = await (X.readFrames || B.landmarksFromFrames)(shots); if (run !== a) return;
    const px = r.lms ? toPx(r.lms, r.w, r.h) : null, no = px ? B.stanceProblem(px, a.view) || (OS.seenAs(a.view, px, a.front) === 'front' ? 'Turn side-on' : null) : 'Step into the picture';
    if (no) { a.gate = new SetupGate(); if (++a.tries >= OS.STAND.tries) return a.end({ ok: false, why: no }); a.said = null; return cue(a, no); }
    front = OS.breadth(px); a.read[a.view] = B.analyse(px, a.view, r.mask, r.w, r.h);
  } catch (e) { console.warn('one scan posture', e); return a.end({ ok: false, why: 'Your posture could not be read. Try again.' }); }
  finally { P.wipeVisuals({ canvases: shots }); }
  if (a.read.side) { posture = a.read; return a.end({ ok: true }); }
  Object.assign(a, { front, view: 'side', gate: new SetupGate(), tries: 0, said: null, okAt: null, bonesAt: null, since: performance.now() }); steps(); cue(a, 'Turn side-on');
}
/* ---------- The look: blue lines on the body, X-ray bones under them. Drawn from the reading, never part of it. ---------- */
const calm = () => !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
/** Bones come when their files have loaded. Without them the lines stay, and the scan is the same. */
async function bones(L) {
  if (L.noBones) return;
  try { const m = await import('./live-skeleton-ui.js'); if (look !== L) return;
    L.bones = m.createLiveLayer({ els: { media: $('#osCam'), overlay: $('#osFx'), viewport: $('#osCam'), tags: $('#osCam .sc-foot') }, path: 'scan', fixed: 'skeleton', cover: true, reduceMotion: calm() }); }
  catch (e) { L.noBones = true; console.warn('one scan skeleton', e?.message || e); }
}
/** One picture: the joints for the checks (returned), then the drawing. Only the tracker may throw. */
function see(a, v, now) {
  const w = v.videoWidth, h = v.videoHeight, r = a.lm.detectForVideo(v, now), lms = r.landmarks?.[0], px = lms ? toPx(lms, w, h) : null, L = a.look, m = L.noMask ? null : r.segmentationMasks?.[0];
  if (px) px.world = r.worldLandmarks?.[0]; // the skeleton's depth and scale; the checks don't read it
  try {
    if (!px) { L.grid = null; L.bones?.clear(); }
    else { if (m) { L.grid = toGrid(m.getAsFloat32Array(), m.width, m.height, now - L.at < MESH.staleMs ? L.grid : null); L.at = now; } L.bones?.push(px, now, { w, h }); }
    draw(a, px, w, h, now);
  } catch (e) { L.noMask = true; clearLook(a); console.warn('one scan drawing', e?.message || e); } finally { for (const q of r.segmentationMasks || []) try { q.close?.(); } catch { /* freed */ } }
  return px;
}
function draw(a, px, w, h, now) {
  const c = $('#osFx'); if (!c) return; if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } const g = c.getContext('2d'); g.clearRect(0, 0, w, h); if (!px) return;
  const L = a.look, mesh = L.grid && now - L.at < MESH.staleMs ? buildBodyMesh(L.grid, px, w, h) : null;
  if (mesh) drawBodyMesh(g, mesh, { W: w, H: h, t: now, good: !!a.good, still: calm() });
  else if (L.noBones || L.bones?.failed || (L.noMask && !L.bones)) drawPose(g, px, { color: `rgb(${SCAN})` }); // neither look works on this phone: plain lines still show they are seen
}
function clearLook(a) { a.look.grid = null; a.look.bones?.clear(); const c = $('#osFx'); c?.getContext('2d').clearRect(0, 0, c.width, c.height); }
/** Camera off, picture and drawing cleared. Safe to call any time. */
function stopStand() {
  look?.bones?.destroy(); look = null; if (run) { clearInterval(run.timer); closeLandmarker(run.lm); } run = null; stopper?.dispose(); stopper = null; cam?.stop();
  P.wipeVisuals({ videos: [$('#osVideo')], canvases: [$('#osFx')] }); document.body.classList.remove('sc-live'); const el = $('#osCam'); if (el) el.hidden = true;
}

/* ---------- Result ---------- */
const WORD = { ready: 'Ready', saving: 'Saving…', saved: 'Saved' };
function renderResult() {
  const el = $('#osResult'); if (!scan || OS.next(scan)) { el.hidden = true; return; }
  const left = OS.ready(scan).length;
  el.hidden = false;
  el.innerHTML = `<h2 class="h2" style="margin:0" tabindex="-1" id="osHead">Your scan</h2>${scan.map(p => `<div class="row" data-part="${p.id}"><span><b>${nameOf(p.id).name}</b>${p.why ? `<br><span class="muted small">${esc(p.why)}</span>` : ''}</span>${p.state === 'again' ? `<button type="button" class="ghost" data-os="again" data-id="${p.id}" aria-label="Scan ${nameOf(p.id).name.toLowerCase()}">${p.why ? 'Scan again' : 'Scan'}</button>` : p.state === 'saved' ? `<button type="button" class="linkbtn" data-go="${nameOf(p.id).go}" aria-label="See ${nameOf(p.id).name.toLowerCase()}">Saved · See it</button>` : `<span class="small">${WORD[p.state]}</span>`}</div>`).join('')}
    <div id="osPlan"></div>
    ${left ? `<button type="button" class="cta" data-os="save" id="osSave"${busy ? ' disabled' : ''}>Save</button><button type="button" class="linkbtn" data-os="drop">Discard</button>` : `<button type="button" class="ghost" data-os="new">New scan</button>`}`;
}
async function save() {
  if (busy || !scan) return; busy = true; const mine = turn; renderResult();
  const had = scan.some(p => p.id === 'stand' && p.state === 'ready');
  const r = await OS.saveAll(scan, {
    stand: async () => { if (!posture) return { ok: false }; X.savePosture(posture.front, posture.side); posture = null; return { ok: true }; },
    face: () => loaded.face.saveFaceScan(), hair: () => loaded.hair.saveHairScan(),
  });
  if (mine !== turn) return; busy = false; renderOneScan();
  if (had) X.planned?.($('#osPlan')); // correctives that joined the workouts, with the usual notice
  X.toast(r.left ? 'Some parts couldn\'t be saved. Try again.' : 'Saved on this phone.');
}
async function onClick(e) {
  if (e.target.closest('#scCam')) return void loaded.face?.faceTap(e);
  if (e.target.closest('#slCam')) return void loaded.hair?.hairTap(e);
  const t = e.target.closest('[data-os]'); if (!t) return; const act = t.dataset.os;
  if (act === 'start' || act === 'new') return start();
  if (act === 'close') return $('#osCam').hidden ? undefined : run ? run.end({ closed: true }) : (stopStand(), OS.settle(scan || [], 'stand', { closed: true }), go());
  if (act === 'again') { if (!busy && OS.again(scan, t.dataset.id)) go(); return; }
  if (act === 'save') return save();
  if (act === 'drop') { leaveOneScan(); renderOneScan(); return X.toast('Discarded. Nothing was saved.'); }
}
