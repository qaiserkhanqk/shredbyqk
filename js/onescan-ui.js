// One Scan screen (31 Dec 2026): one start button, the voice leads, one result, one Save. Rules: js/onescan.js.
// Heart first, sitting: the app's own fingertip pulse check (js/vitals.js), borrowed like the face and hair scans (1 Jan 2027).
// Stand (front, then side) with the phone propped up and the front camera on, so the person sees the screen → once a month
// the Biomechanics Scan moves, same camera, same clock, coach and reading as on its own page (1 Jan 2027) → pick the
// phone up for the face → the top of the head with the back camera. Face and hair are the app's own scans, borrowed
// (scanFaceFor, scanHairFor), one camera at a time. Pictures of the standing part are read and wiped at once; only
// numbers wait for Save. Leaving, signing out or closing clears everything that was not saved.
import * as OS from './onescan.js';
import * as P from './scanprivacy.js';
import { toPx, viewOf } from './angles.js';
import { analyseBodyMap } from './bodymap.js';
import { BodyMapClock } from './bmclock.js';
import { BodyMapCoach, BM_STEP, BM_TIMES, BM_SECS } from './bmcoach.js';
import { setupIssue, SetupGate } from './cam-setup.js';
import { videoLight } from './camrelease.js';
import { getVideoLandmarker, getImageLandmarker, dropLandmarker, closeLandmarker, drawPose } from './pose.js';
import { liveSkeletonFlag } from './live-skeleton-flags.js';
import { toGrid, buildBodyMesh, drawBodyMesh, MESH } from './bodymesh.js';
import { SCAN } from './theme.js';

// X: { S, on(), hairOn(), heart(title), saveHeart(reading), face(), hair(), body(), savePosture(f, sd), movesDue(), movesOpen(), saveMoves(map, why), showMoves(), twin: { can(), has(), read(canvas), keep(read) }, wholeDone(), learn: { on(), teaching(), fair(), note(scan, parts), clear() }, say(text), hush(), toast(text), readFrames? }
let X = null, scan = null, run = null, look = null, cam = null, stopper = null, posture = null, moves = null, busy = false, turn = 0, twinYes = false, points = null, fresh = [], fitTick = false, fitYes = false, pulse = null, pulseOpen = false, greet = ''; // greet: said once as the standing part opens after the heart; pulse: { at, bpm, source }, waiting for Save; twinYes: ticked for this face picture only, never remembered; points, fresh: for marking only; fitTick, fitYes: the physio's yes to the moves, for one scan of one person
const $ = q => document.querySelector(q), esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const say = t => { try { X.say(t); } catch { /* the words are on screen too */ } };
const nameOf = id => OS.PARTS.find(p => p.id === id);

export function initOneScan(x) { X = x; $('#onescan').addEventListener('click', onClick); }
/** Leaving the screen, sign-out or switching person: cameras off, unsaved readings and pictures gone. */
export function leaveOneScan() {
  if (!X) return; turn++; if (scan) X.hush?.(); stopStand(); closePulse(); greet = ''; posture = moves = points = pulse = null; twinYes = fitTick = fitYes = false; fresh = []; X.learn?.clear();
  if (scan) { loaded.face?.dropFaceScan(); loaded.hair?.dropHairScan(); }
  scan = null; busy = false; const r = $('#osResult'); if (r) { r.innerHTML = ''; r.hidden = true; }
}
const loaded = { face: null, hair: null };
/** Its screen sits over the whole app: leaving the scan has to close it, and its camera with it. */
function closePulse() { if (!pulseOpen) return; pulseOpen = false; $('#tpCancel')?.click(); $('#mCancel')?.click(); for (const q of ['#measure', '#tapPulse']) { const el = $(q); if (el) el.hidden = true; } }
/** Never while marking somebody else: that check keeps a short log of each try on this phone. */
const heartOn = () => !!X.heart && !teaching();
/** Asked when the scan starts and again just before the moves. Anything but a clear yes leaves them out. */
/** The fair test: somebody else, whose health the app cannot check. Only the physio's tick lets the moves in; with no tick, or outside the fair test, they stay out. */
const forTest = () => { try { return X.learn?.teaching() === true && X.learn.fair?.() === true; } catch { return false; } };
const movesOpen = () => { if (forTest()) return fitYes === true; try { return X.movesOpen?.() === true; } catch { return false; } };
const movesTodo = () => !!scan?.some(p => p.id === 'moves' && p.state === 'todo');
const movesOn = () => { if (forTest()) return fitYes === true; try { return X.movesDue?.() === true && movesOpen(); } catch { return false; } };

const teaching = () => X.learn?.teaching() === true; // somebody else is in front of the phone: nothing goes into the owner's own record
export function renderOneScan() {
  const ok = OS.allowed(X.S, X.on()), live = !!scan && !OS.next(scan), test = forTest(), mv = ok && !live && (test || movesOn());
  $('#osIntro').hidden = live;
  $('#osIntro').innerHTML = !ok ? '<p class="small" style="margin:0" id="osOff">One Scan is for adults.</p>'
    : `<ol class="steps">${heartOn() ? '<li>Sit down and rest. Lay a fingertip over the back camera for your pulse. Tap Cancel to skip it.</li>' : ''}<li>${heartOn() ? 'Then stand' : 'Stand'} the phone up at hip height, screen facing you.</li><li>${mv ? 'Clear some space and step back 2 to 3' : 'Step back about 2'} metres. Fitted clothes, good light.</li><li>Follow the voice.${mv ? `${test ? ' Then' : ' This month:'} a minute of slow squats and bends. Stop if anything hurts. Skip any time.` : ''}</li></ol>
      ${teaching() ? '<p style="margin:0" id="osAsk">Ask them first. They must be 18 or over and agree in writing.</p>' : ''}${test ? '<label class="check"><input type="checkbox" data-os="fit" id="osFit"> <span>They agreed in writing to the moves, and the physio says they are fine today</span></label><p class="muted small" style="margin:0">Leave it off for pregnancy, pain, an injury, a heart condition, dizziness, age 65 or over, or a doctor\'s limit. The moves are then left out.</p>' : ''}<button type="button" class="cta" data-os="start" id="osStart">Start</button><p class="muted small" style="margin:0">Pictures stay on this phone${teaching() ? ' unless you export them' : ''}.</p>`;
  renderResult();
}

/* ---------- Running the parts ---------- */
async function start() {
  if (!OS.allowed(X.S, X.on())) return renderOneScan();
  const fit = fitTick; leaveOneScan(); fitYes = fit; scan = OS.create({ hair: X.hairOn(), moves: movesOn(), heart: heartOn() }); fresh = scan.map(p => p.id); go();
}
/** Runs the next part, or shows the result. `mine` stops an answer that arrives after the person has left. */
async function go() {
  const id = scan && OS.next(scan), mine = turn; if (!scan) return;
  if (!id) { say('All done.'); renderOneScan(); return offerMarks(); }
  if (id === 'moves' && !movesOpen()) { OS.leaveOut(scan, id); X.toast('No moves today.'); return go(); }
  const done = (r, part = id) => { if (mine !== turn || !scan) return; OS.settle(scan, part, document.hidden ? { ...r, halt: true } : r); go(); }; // in the background: no next camera
  $('#osResult').hidden = true;
  if (id === 'heart') {
    pulse = null; say('Sit down and rest. Lay a fingertip over the back camera.'); pulseOpen = true; let r = null;
    try { r = await X.heart('Sit still · 30 seconds'); } catch (e) { console.warn('one scan heart', e); } if (mine !== turn) return; pulseOpen = false;
    if (r?.bpm > 0) pulse = { at: Date.now(), bpm: r.bpm, source: r.source === 'taps' ? 'taps' : 'camera' };
    greet = `${pulse ? 'Good. Now' : 'Now'} stand the phone up at hip height and step back.`;
    return done(pulse ? { ok: true } : { skipped: true }); // it says on its own screen why there was no reading
  }
  if (id === 'stand' || id === 'moves') return stand(done, id);
  try {
    const m = await (id === 'face' ? X.face() : X.hair()); if (mine !== turn) return; loaded[id] = m;
    if (id === 'face') { twinYes = false; say(posture || moves ? 'Good. Now pick up the phone and hold it in front of your face.' : 'Hold the phone in front of your face.'); await m.scanFaceFor($('#osHost'), done); }
    else if (teaching()) m.newPerson?.();
    if (id === 'hair') await m.scanHairFor($('#osHost'), OS.HAIR_STOPS, done); // it speaks its own first line
  } catch (e) { console.warn('one scan', id, e); done({ ok: false, why: 'This part could not open. Try again.' }); }
}

/* ---------- Standing: front, then side ---------- */
const show = t => { const m = $('#osSay'); if (m && m.textContent !== t) m.textContent = t; };
function cue(a, text, now = performance.now()) { show(text); if (OS.speakNow(text, a.said, now)) { say(text); a.said = { text, at: now }; } }
/** id 'stand': front and side, then the moves if they are on. id 'moves': the moves alone (Scan again). */
async function stand(done, id) {
  if (id === 'stand') posture = null; if (movesTodo()) moves = null; stopStand(); // standing again alone keeps moves already read
  const end = r => { const part = run?.id || id; stopStand(); done(r, part); };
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
  // With moves to come, the same tracker size as the Biomechanics Scan's own page.
  const size = movesTodo() ? 'full' : undefined;
  try { lm = await getVideoLandmarker(size, { masks: true }).catch(() => getVideoLandmarker(size)); } catch { if (cam.current(my)) { stopStand(); done({ ok: false, why: 'Body tracking could not start. Try again.' }); } return; }
  if (!cam.current(my)) { if ($('#osCam').hidden) closeLandmarker(lm); return; } // a newer start is using it
  run = { id, look, lm, end, view: id === 'moves' ? 'side' : 'front', gate: new SetupGate(), read: {}, tries: 0, said: greet ? { text: greet, at: performance.now() } : null, front: 0, since: performance.now(), busy: false, timer: 0 };
  if (greet) { say(greet); greet = ''; }
  stopper = P.autoStop(() => run?.end({ ok: false, why: 'Stopped when you left the app.' }), {}); // the app went to the background
  if (!X.readFrames && id === 'stand') getImageLandmarker('heavy', { masks: true }).catch(() => {}); // ready before the person holds still; a failure is told in take()
  steps(); cue(run, id === 'moves' ? 'Turn side-on' : 'Face the phone'); run.timer = setInterval(tick, 66);
}
const steps = () => { const el = $('#osDots'), a = run; if (!el || !a) return; const mv = a.id === 'moves' || movesTodo();
  const row = a.id === 'moves' && !a.read.side ? [] : [['front', 'Front', a.read.front], ['side', 'Side', a.read.side]].map(([k, t, done]) => [t, done ? 'done' : a.view === k ? 'now' : '']);
  if (mv) row.push([a.coach ? `Moves ${Math.max(0, a.step) + 1} of ${BM_TIMES.length}` : 'Moves', a.id === 'moves' ? 'now' : '']);
  el.innerHTML = row.map(([t, c]) => `<span class="${c}">${t}</span>`).join(''); };
function grab(v, max = 1280) { const k = Math.min(1, max / Math.max(v.videoWidth, v.videoHeight)), c = document.createElement('canvas'); c.width = Math.round(v.videoWidth * k); c.height = Math.round(v.videoHeight * k); c.getContext('2d', { willReadFrequently: true }).drawImage(v, 0, 0, c.width, c.height); return c; }
async function tick() {
  const a = run, v = $('#osVideo'); if (!a || a.busy || !v?.videoWidth) return; a.busy = true;
  try {
    const now = performance.now(), w = v.videoWidth, h = v.videoHeight;
    if (!a.coach && now - a.since > OS.STAND.viewMs) return a.end({ ok: false, why: 'I couldn\'t see your whole body clearly.' });
    let px; try { px = see(a, v, now); } catch { await dropLandmarker(a.lm); return a.end({ ok: false, why: 'Body tracking stopped. Try again.' }); }
    if (a.coach) return movesTick(a, px, now, w, h);
    const g = a.gate.push(setupIssue({ px, w, h, view: a.view, seenView: a.id === 'moves' ? px && viewOf(px) : OS.seenAs(a.view, px, a.front), joints: OS.jointsFor(a.view, px), light: videoLight(v)?.issue }), now);
    a.good = !g.issue; cue(a, g.say, now);
    if (a.id === 'moves') { if (g.ready) startMoves(a); return; }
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
    if (no) { a.gate = new SetupGate(); if (++a.tries >= OS.STAND.tries) return a.end({ ok: false, why: no, refused: true }); a.said = null; return cue(a, no); }
    front = OS.breadth(px); (a.points ||= {})[a.view] = { w: r.w, h: r.h, p: px.slice(0, 33).map(q => [Math.round(q.x), Math.round(q.y), Math.round((q.v ?? 1) * 100) / 100]) }; a.read[a.view] = B.analyse(px, a.view, r.mask, r.w, r.h);
  } catch (e) { console.warn('one scan posture', e); return a.end({ ok: false, why: 'Your posture could not be read. Try again.' }); }
  finally { P.wipeVisuals({ canvases: shots }); }
  if (a.read.side) { // the standing result is settled here, before any move: nothing later can take it away
    posture = a.read; points = a.points; OS.settle(scan, 'stand', { ok: true, halt: document.hidden });
    if (OS.next(scan) === 'moves') { if (movesOpen()) return startMoves(a); OS.leaveOut(scan, 'moves'); }
    return a.end({ ok: true });
  }
  Object.assign(a, { front, view: 'side', gate: new SetupGate(), tries: 0, said: null, okAt: null, bonesAt: null, since: performance.now() }); steps(); cue(a, 'Turn side-on');
}
/* ---------- The monthly moves: the Biomechanics Scan's own steps, on the camera that is already running ---------- */
function startMoves(a) {
  Object.assign(a, { id: 'moves', frames: [], clock: new BodyMapClock(), coach: new BodyMapCoach(), step: -1, good: true, note: 0, label: '' });
  clearInterval(a.timer); a.timer = setInterval(tick, 33); $('#osSkip').hidden = false;
  say('Good. Stay side-on, standing still. A few slow moves are next. Stop if anything hurts.');
}
function movesTick(a, px, now, w, h) {
  const ck = a.clock.tick(now, !!px), last = a.step === BM_TIMES.length - 1; a.good = !!px;
  if (!px) { if (ck.pause) { show('Come back into view'); say('Paused. I need to see your whole body.'); } if (a.clock.giveUp(now, last)) endMoves(a, last ? null : 'lost'); return; }
  a.frames.push({ t: now, px: [...px] }); // joint points only, in memory, gone when this part ends
  const i = BM_TIMES.filter(x => ck.el >= x[0]).length - 1, key = BM_TIMES[i][1], [line, label] = BM_STEP[key];
  if (i !== a.step || ck.resume) { const fresh = i !== a.step; a.step = i; a.label = label; a.note = 0; steps(); if (ck.resume) say(`Carrying on. ${line || 'Stand still, side-on.'}`); else if (fresh && line) say(line); }
  const ev = a.coach.frame(px, key, ck.el, w, h);
  if (ev) { say(ev.say); if (ev.count) a.label = `${label} · ${ev.count}`; else { show(ev.say); a.note = now + OS.STAND.sayGapMs; } }
  if (now >= a.note) show(a.label);
  if (ck.el >= BM_SECS) endMoves(a);
}
/** why: null at the end | 'lost' out of view | 'button' Skip. What was measured counts only if the reading itself is complete enough. */
function endMoves(a, why = null) {
  const b = analyseBodyMap(a.frames || []); a.frames = [];
  if (b.ok) { moves = { map: b, why }; return a.end({ ok: true }); }
  a.end(why === 'button' ? { skipped: true } : { ok: false, why: b.issues[0], refused: why === null });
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
  look?.bones?.destroy(); look = null; if (run) { run.frames = null; clearInterval(run.timer); closeLandmarker(run.lm); } run = null; stopper?.dispose(); stopper = null; cam?.stop();
  P.wipeVisuals({ videos: [$('#osVideo')], canvases: [$('#osFx')] }); document.body.classList.remove('sc-live'); const el = $('#osCam'), sk = $('#osSkip'); if (el) el.hidden = true; if (sk) sk.hidden = true; const d = $('#osDots'); if (d) d.innerHTML = ''; // the next camera never opens on the last run's step
}

/* ---------- Result ---------- */
const WORD = { ready: 'Ready', saving: 'Saving…', saved: 'Saved' };
/** Asked every time, never ticked for them. Only while the face picture is still here and unsaved. */
const twinAsk = () => { try { return !teaching() && OS.ready(scan).includes('face') && X.twin?.can() === true && !!loaded.face?.faceFrame?.(); } catch { return false; } };
const TWIN = '<label class="row" id="osTwin" style="justify-content:flex-start;gap:12px;min-height:56px"><input type="checkbox" data-os="twin"><canvas width="112" height="112" aria-hidden="true" style="width:56px;height:56px;border-radius:50%"></canvas><span><b></b><br><span class="muted small">Kept only on this phone. Delete it any time on your Twin\'s page.</span></span></label>';
function paintTwinAsk() {
  const el = $('#osTwin'), src = el && loaded.face.faceFrame(); if (!src) return; const s = Math.min(src.width, src.height), c = el.querySelector('canvas');
  c.getContext('2d').drawImage(src, (src.width - s) / 2, (src.height - s) / 2, s, s, 0, 0, 112, 112);
  el.querySelector('b').textContent = X.twin.has() ? 'Use this as my Twin\'s new face' : 'Put my face on my Twin'; const i = el.querySelector('input'); i.checked = twinYes; i.disabled = busy;
}
/** For coaches who switched on "Teach the app": what each new part said goes to the marking button, before anything is cleared. */
function offerMarks() {
  if (!X.learn?.on()) return; const out = {}, got = id => fresh.includes(id) && scan.find(p => p.id === id); let p;
  if ((p = got('stand'))) { if (p.state === 'ready' && posture) out.posture = { ...posture, points }; else if (p.refused) out.posture = { refused: true }; }
  if (forTest() && (p = got('moves'))) { if (p.state === 'ready' && moves) out.moves = { map: moves.map }; else if (p.refused) out.moves = { refused: true }; }
  if ((p = got('face'))) { if (p.state === 'ready') out.face = { areas: loaded.face?.faceAreas?.(), canvas: loaded.face?.faceFrame?.() }; else if (p.refused) out.face = { refused: true }; }
  if ((p = got('hair'))) { if (p.state === 'ready') out.hair = { shots: loaded.hair?.hairShots?.() }; else if (p.refused) out.hair = { refused: true }; }
  fresh = []; try { X.learn.note(scan, out); } catch (e) { console.warn('one scan marking', e); }
}
function renderResult() {
  const el = $('#osResult'); if (!scan || OS.next(scan)) { el.hidden = true; return; }
  const left = OS.ready(scan).length;
  el.hidden = false;
  el.innerHTML = `<h2 class="h2" style="margin:0" tabindex="-1" id="osHead">Your scan</h2>${scan.map(p => `<div class="row" data-part="${p.id}"><span><b>${nameOf(p.id).name}</b>${p.why ? `<br><span class="muted small">${esc(p.why)}</span>` : ''}</span>${p.state === 'again' && p.id === 'heart' && !OS.rested(scan) ? '<span class="muted small">Later, once you have rested</span>' : p.id === 'heart' && p.state === 'ready' ? `<span class="small">${pulse?.bpm} bpm</span>` : p.state === 'again' ? `<button type="button" class="ghost" data-os="again" data-id="${p.id}" aria-label="Scan ${nameOf(p.id).name.toLowerCase()}">${p.why ? 'Scan again' : 'Scan'}</button>` : p.state === 'saved' && p.id === 'moves' ? '<button type="button" class="linkbtn" data-os="map" aria-label="See movement">Saved · See it</button>' : p.state === 'saved' ? `<button type="button" class="linkbtn" data-go="${nameOf(p.id).go}" aria-label="See ${nameOf(p.id).name.toLowerCase()}">Saved · See it</button>` : `<span class="small">${WORD[p.state]}</span>`}</div>`).join('')}
    ${twinAsk() ? TWIN : ''}<div id="osPlan"></div>
    ${teaching() ? '<button type="button" class="ghost" data-os="new">Next person</button>' : left ? `<button type="button" class="cta" data-os="save" id="osSave"${busy ? ' disabled' : ''}>Save</button><button type="button" class="linkbtn" data-os="drop">Discard</button>` : `<button type="button" class="ghost" data-os="new">New scan</button>`}`;
  paintTwinAsk();
}
async function save() {
  if (busy || !scan || teaching()) return; busy = true; const mine = turn; renderResult();
  const had = id => scan.some(p => p.id === id && p.state === 'ready'), stood = had('stand'), moved = had('moves');
  const want = twinYes && twinAsk(); let given = false;
  const saveFace = async () => { // the small Twin picture is made before the scan's own picture is cleared, and stored only once the scan is
    let read = null; if (want) try { read = await X.twin.read(loaded.face.faceFrame()); } catch (e) { console.warn('one scan twin', e); }
    if (mine !== turn) return { ok: false }; const r = await loaded.face.saveFaceScan();
    if (r?.ok && read?.kept) try { given = await X.twin.keep(read) === true; } catch (e) { console.warn('one scan twin', e); } return r; };
  const r = await OS.saveAll(scan, {
    heart: async () => { if (!pulse || !X.saveHeart(pulse)) return { ok: false }; pulse = null; return { ok: true }; },
    stand: async () => { if (!posture) return { ok: false }; X.savePosture(posture.front, posture.side); posture = null; return { ok: true }; },
    moves: async () => { if (!moves) return { ok: false }; X.saveMoves(moves.map, moves.why); moves = null; return { ok: true }; },
    face: saveFace, hair: () => loaded.hair.saveHairScan(),
  });
  if (mine !== turn) return; busy = false; if (given) twinYes = false; renderOneScan();
  if (stood && scan.some(p => p.id === 'stand' && p.state === 'saved')) X.wholeDone?.(); // [J] the standing part is the scan: its one reminder rests for a month
  if (stood || moved) X.planned?.($('#osPlan'), moved); // correctives that joined the workouts, with the usual notice
  X.toast(r.left ? 'Some parts couldn\'t be saved. Try again.' : want ? given ? 'Saved. Your Twin has your face.' : X.twin.has() ? 'Saved. Your Twin\'s face has not changed.' : 'Saved. No face picture was added to your Twin.' : 'Saved on this phone.');
}
async function onClick(e) {
  if (e.target.closest('#scCam')) return void loaded.face?.faceTap(e);
  if (e.target.closest('#slCam')) return void loaded.hair?.hairTap(e);
  const t = e.target.closest('[data-os]'); if (!t) return; const act = t.dataset.os;
  if (act === 'start' || act === 'new') return start();
  if (act === 'close') return $('#osCam').hidden ? undefined : run ? run.end({ closed: true }) : (stopStand(), OS.settle(scan || [], (scan && OS.next(scan)) || 'stand', { closed: true }), go());
  if (act === 'skip') return run?.coach ? endMoves(run, 'button') : undefined;
  if (act === 'map') return X.showMoves?.();
  if (act === 'again') { if (t.dataset.id === 'heart' && !OS.rested(scan)) return; if (!busy && OS.again(scan, t.dataset.id)) { fresh = [t.dataset.id]; go(); } return; }
  if (act === 'twin') { twinYes = t.checked === true; return; }
  if (act === 'fit') { fitTick = t.checked === true; return; }
  if (act === 'save') return save();
  if (act === 'drop') { leaveOneScan(); renderOneScan(); return X.toast('Discarded. Nothing was saved.'); }
}
