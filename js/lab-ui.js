// QK Athlete Biomechanics Lab screen: two videos of the same movement → a 3D skeleton, measurements and a report.
// Everything runs on this device: videos are read here and never uploaded. Maths: lab3d.js.
import { getVideoLandmarker } from './pose.js';
import { clipStamps } from './videostep.js';
import { SKELETON } from './angles.js';
import * as lab from './lab3d.js';
import * as b3 from './body3d.js';
import { col } from './theme.js';
import { offerServer3D } from './server3d-ui.js';
import { server3dReady } from './server3d.js';
import * as fz from './fuse3d.js';
import { pickTracker } from './arlive.js';
import { DEEP_CONFIG } from './deep-config.js';
import * as cal from './lab3d-calib.js';
import { twoPhone, PAIR_PLACES, readPairClip, pairError, pairLags, pairTilts } from './lab-twophone.js';
import { moveFlag } from './move-contract.js';
import * as OWN from './owner.js';
import { isStudio } from './studio-shell.js';

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let ctx; // { S, persist, toast, say, cloud: () => Cloud|null }
let squad = [], squadPin = null; // coach's athletes, when signed in as a coach, and the session they were loaded in (js/owner.js)
let cur = null; // { rec, rep, meta }
let sideFile = null; // the side-on video of the last analysis (for the optional server 3D analysis)
let view = { yaw: -35, i: 0, playing: false, raf: 0 };
let apple = { available: false, lidar: false };
let shared = null; // the shared anatomy viewer (js/move-ui.js) when the anatomyViewer switch is on; the 2D canvas is the fallback // Apple 3D pose (iPhone app, iOS 17+): first choice when present

export function initLab(c) {
  ctx = c;
  $('#labPreset').innerHTML = Object.entries(lab.PRESETS).map(([k, p]) => `<option value="${k}">${esc(p.name)}</option>`).join('');
  $('#labPreset').onchange = () => { $('#labArmWrap').hidden = $('#labPreset').value !== 'bowling'; };
  $('#labGo').onclick = () => run().catch(e => { console.error(e); status(`Couldn't analyse: ${e.message}`); $('#labGo').disabled = false; });
  $('#labPlay').onclick = () => { view.playing = !view.playing; $('#labPlay').textContent = view.playing ? 'Pause' : 'Play'; if (view.playing) loop(); };
  $('#labScrub').oninput = e => { view.i = +e.target.value; view.playing = false; $('#labPlay').textContent = 'Play'; draw(); };
  $('#labCsv').onclick = () => { if (!cur) return; download(`${slug(cur.meta.athlete)}-${cur.meta.preset}-3d.csv`, lab.toCSV(cur.rec, cur.rep), 'text/csv'); };
  $('#labPrint').onclick = () => window.print();
  const cv = $('#labCanvas'); let drag = null;
  cv.onpointerdown = e => { drag = e.clientX; cv.setPointerCapture(e.pointerId); };
  cv.onpointermove = e => { if (drag == null) return; view.yaw += (e.clientX - drag) * 0.5; drag = e.clientX; draw(); };
  cv.onpointerup = () => { drag = null; };
  window.__qkLab = { // test hooks: landmark frames straight in (optionally with a side video for the server), and the instant series
    analyse: (views, opts = {}) => { sideFile = opts.sideFile || null; return show(views, opts); },
    current: () => cur && { t: cur.inst?.t, series: cur.inst?.series, engine: cur.inst?.engine, fused: !!cur.fused },
  };
  // The shared tracker table (js/tracker-table.js) decides; "Use standard tracking" in Settings turns Apple 3D off here too.
  b3.body3dAvailable().then(a => { apple = a; if (pickTracker({ screen: 'lab3d', support: { supported: a.available }, prefs: ctx.S?.prefs }).tracker === 'arkit') addRecordButton(); });
  initPair();
  $('#labSquad').onchange = () => { const a = squad.find(x => x.id === $('#labSquad').value); if (a) { $('#labName').value = a.name; if (a.height_cm) $('#labHeight').value = a.height_cm; } };
}

export async function renderLab() {
  if (!ctx) return;
  deepLink();
  const p = ctx.S.profile || {};
  // Signed in as a coach: pick the squad athlete; results are saved to them for the squad dashboard.
  const cloud = ctx.cloud?.();
  if (cloud?.signedIn) {
    try {
      const pin = OWN.pin(cloud), me = await pin.cloud.me();
      if (me?.role === 'coach') { squad = await pin.cloud.athletes(); squadPin = pin; $('#labSquad').innerHTML = '<option value="">Not in the squad (just this phone)</option>' + squad.map(a => `<option value="${esc(a.id)}">${esc(a.name)}${a.team ? ' · ' + esc(a.team) : ''}</option>`).join(''); $('#labSquadWrap').hidden = false; }
    } catch {}
  }
  if (!$('#labName').value) $('#labName').value = p.name || '';
  if (!$('#labHeight').value && p.heightCm) $('#labHeight').value = p.heightCm;
  drawHistory();
}

const status = t => { $('#labStatus').textContent = t; $('#labStatus').hidden = !t; };
const slug = s => String(s || 'athlete').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
function download(name, text, type) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); }

/**
 * Read a video file frame by frame with the pose model.
 * QK's iPhone, 2026-12-09: two videos went to 96% and the screen then stopped responding. 96% was the last progress
 * line of the first video (it updated every 10 frames). The read waited on each seek with no time limit, and WebKit
 * can leave a seek near the end of a file (or the first load of a second, unplayed video) unanswered, so the upload
 * waited for ever. Now: each step has a time limit, the read stops short of the very end, the video is released
 * before the next one is opened (two phone videos and the large model at once can run out of memory), and the whole
 * read has a limit with a clear message.
 */
export const LAB_LIMITS = { loadMs: 15000, seekMs: 4000, perVideoMs: 180000 };
async function framesOf(file, lm, label, { hz = 30, maxSec = 20, idx = 1, of = 1 } = {}) {
  const v = document.createElement('video');
  v.muted = true; v.playsInline = true; v.preload = 'auto';
  v.setAttribute('muted', ''); v.setAttribute('playsinline', '');
  const url = URL.createObjectURL(file);
  const release = () => { try { v.pause(); v.removeAttribute('src'); v.load(); } catch {} URL.revokeObjectURL(url); };
  const who = of > 1 ? `Video ${idx} of ${of} (${label.toLowerCase()})` : label;
  try {
    v.src = url; v.load();
    const loaded = await new Promise(ok => {
      const t = setTimeout(() => ok(false), LAB_LIMITS.loadMs);
      v.onloadeddata = () => { clearTimeout(t); ok(true); };
      v.onerror = () => { clearTimeout(t); ok('error'); };
      // A phone may not load a video that hasn't been played: a muted play-and-pause starts it.
      v.play().then(() => v.pause(), () => {});
    });
    if (loaded === 'error') throw new Error(`${label}: this video format can't be read here. Try MP4.`);
    if (!loaded) throw new Error(`${label}: the phone didn't open this video within ${LAB_LIMITS.loadMs / 1000} seconds. Try a shorter clip (under 10 seconds), or tick "Faster analysis".`);
    v.pause();
    const full = Number.isFinite(v.duration) ? v.duration : maxSec;
    const dur = Math.min(full - 0.05, maxSec), out = [], t0 = performance.now();
    let misses = 0, n = 0, board = null, boardTries = 0; const stamp = clipStamps();
    const total = Math.max(1, Math.floor(dur * hz));
    for (let t = 0; t < dur; t += 1 / hz, n++) {
      if (performance.now() - t0 > LAB_LIMITS.perVideoMs) throw new Error(`${who}: reading took longer than ${LAB_LIMITS.perVideoMs / 60000} minutes, so it was stopped. Use shorter clips (under 10 seconds), or tick "Faster analysis", and try again.`);
      const sought = await seekTo(v, t, LAB_LIMITS.seekMs);
      if (!sought) { if (++misses >= 3) break; continue; } // the phone stopped answering near the end: use what was read
      misses = 0;
      const r = lm.detectForVideo(v, stamp(t * 1000));
      if (r?.landmarks?.[0]) out.push({ t, lm: r.landmarks[0].map(p => ({ x: p.x, y: p.y, v: p.visibility ?? 1 })) });
      // The optional printed board: looked for in a few frames of the first 2 seconds.
      if (!board && t < 2 && boardTries < 5 && n % Math.max(1, Math.round(hz / 2)) === 0) { boardTries++; board = boardIn(v); }
      status(`${who}: ${Math.min(100, Math.round((n + 1) / total * 100))}%`);
      if (n % 5 === 4) await new Promise(r2 => setTimeout(r2, 0)); // let the screen update
    }
    if (out.length < hz) throw new Error(`${label}: no athlete found. The whole body should be in view the whole time.`);
    return { frames: out, w: v.videoWidth, h: v.videoHeight, board };
  } finally { release(); }
}
/** Look for the printed board in the frame on screen. Corners in video pixels, or null. */
let boardCanvas;
function boardIn(v) {
  try {
    const W = v.videoWidth, H = v.videoHeight; if (!W || !H) return null;
    const k = Math.min(1, 960 / Math.max(W, H)), w = Math.round(W * k), h = Math.round(H * k);
    boardCanvas ||= document.createElement('canvas'); boardCanvas.width = w; boardCanvas.height = h;
    const g = boardCanvas.getContext('2d', { willReadFrequently: true }); g.drawImage(v, 0, 0, w, h);
    const d = g.getImageData(0, 0, w, h).data, grey = new Uint8Array(w * h);
    for (let i = 0; i < grey.length; i++) grey[i] = (d[i * 4] * 77 + d[i * 4 + 1] * 150 + d[i * 4 + 2] * 29) >> 8;
    const c = cal.detectBoard(grey, w, h);
    return c ? { corners: c.map(p => ({ x: p.x / k, y: p.y / k })), w: W, h: H } : null;
  } catch (e) { console.warn('board', e); return null; }
}
/** Seek and wait, at most ms. false when the browser never confirmed the seek. */
function seekTo(v, t, ms) {
  return new Promise(ok => {
    const done = r => { clearTimeout(timer); v.removeEventListener('seeked', on); ok(r); };
    const on = () => done(true), timer = setTimeout(() => done(false), ms);
    v.addEventListener('seeked', on);
    try { v.currentTime = t; } catch { done(false); }
  });
}
// The clap is found from the sound track. Reading the sound of a large phone video can take very long or run out of
// memory on a phone, so big files and slow decodes are skipped: the videos are then lined up by the movement.
const CLAP_MAX_BYTES = 150 * 1024 * 1024, CLAP_MS = 15000;
async function clapOf(file) {
  if (file.size > CLAP_MAX_BYTES) return null;
  const work = (async () => {
    try {
      const ac = new (window.AudioContext || window.webkitAudioContext)();
      const buf = await ac.decodeAudioData(await file.arrayBuffer()); ac.close?.()?.catch?.(() => {});
      return lab.clapTime(buf.getChannelData(0), buf.sampleRate);
    } catch { return null; }
  })();
  return Promise.race([work, new Promise(ok => setTimeout(() => ok(null), CLAP_MS))]);
}

const NAMES = { sideR: 'Right-side video', sideL: 'Left-side video', front: 'Front video', back: 'Back video' };
async function run() {
  const slots = [...document.querySelectorAll('.lab-cams input[type=file]')].filter(i => i.files[0]).map(i => ({ pos: i.dataset.pos, file: i.files[0] }));
  const sideSlot = slots.find(s => /^side/.test(s.pos));
  let appleNote = '';
  // First choice on an iPhone with iOS 17+: Apple 3D pose on the side-on video (one camera is enough).
  if (apple.available && sideSlot && sideSlot.file.size <= b3.MAX_NATIVE_BYTES) {
    $('#labGo').disabled = true;
    try {
      const id = await b3.sendFile(sideSlot.file, f => status(`Preparing the video for Apple 3D pose: ${Math.round(f * 100)}%`));
      sideFile = sideSlot.file; // also the one the optional server analysis would use
      const done = await runApple(id);
      if (done) { $('#labGo').disabled = false; return; }
      appleNote = 'Apple 3D pose couldn\'t follow the body in this video, so the 2D camera method was used. ';
    } catch (e) { console.warn('Apple 3D pose', e); appleNote = 'Apple 3D pose didn\'t work on this video, so the 2D camera method was used. '; }
    $('#labGo').disabled = false;
  }
  if (!sideSlot || !slots.some(s => s.pos === 'front' || s.pos === 'back')) { status(''); return ctx.toast(`${appleNote}${apple.available ? 'Add a side-on video.' : 'Add at least one side-on video and one front or back video.'}${appleNote ? ' The 2D method needs a front or back video too.' : ''}`); }
  // Side camera first: it sets the scale and the clock the others are lined up to.
  slots.sort((a, b) => (/^side/.test(b.pos) ? 1 : 0) - (/^side/.test(a.pos) ? 1 : 0));
  sideFile = slots[0].file;
  $('#labGo').disabled = true; status('Loading the precise pose model…');
  const lm = await getVideoLandmarker($('#labFast').checked ? 'full' : 'heavy');
  const views = [];
  for (const [i, s] of slots.entries()) views.push({ pos: s.pos, ...(await framesOf(s.file, lm, NAMES[s.pos], { idx: i + 1, of: slots.length })) });
  status(`Lining the ${views.length} videos up…`);
  const claps = [];
  for (const s of slots) claps.push(await clapOf(s.file)); // one at a time: two decoded sound tracks at once can run a phone out of memory
  await show(views, { claps, note: appleNote });
  $('#labGo').disabled = false;
}

/* ---------- Two paired phones (iPhone app) ---------- */
function initPair() {
  const opts = list => list.map(([v, t]) => `<option value="${v}">${esc(t)}</option>`).join('');
  $('#labPairMe').innerHTML = opts(PAIR_PLACES.me); $('#labPairHelper').innerHTML = opts(PAIR_PLACES.helper);
  if (!twoPhone()) {
    $('#labPairPlaces').hidden = true; $('#labPairBtns').hidden = true;
    $('#labPairNote').textContent = 'Two-phone recording (one button records both phones) works in the Shred iPhone app. Here, film with two cameras and load both videos below.';
    return;
  }
  const busy = on => { $('#labPairHost').disabled = on; $('#labPairJoin').disabled = on; $('#labGo').disabled = on; };
  const fail = e => { status(''); const m = pairError(e); if (m) ctx.toast(m); };
  $('#labPairJoin').onclick = async () => {
    busy(true);
    try { await twoPhone().join(); ctx.toast('Video sent to the main phone. The report is on that phone.'); } catch (e) { fail(e); }
    busy(false);
  };
  $('#labPairHost').onclick = async () => {
    busy(true);
    try { await runPair(); } catch (e) { console.error(e); fail(e); }
    busy(false);
  };
}
async function runPair() {
  const P = twoPhone();
  const r = await P.host({ myPos: $('#labPairMe').value, helperPos: $('#labPairHelper').value, maxSeconds: 20 });
  const files = [];
  try {
    for (const [i, c] of [r.main, r.helper].entries()) files.push(await readPairClip(P, c.id, { onProgress: f => status(`Opening video ${i + 1} of 2: ${Math.round(f * 100)}%`) }));
  } finally { for (const c of [r.main, r.helper]) { try { await P.discard({ id: c.id }); } catch {} } }
  sideFile = files[0];
  status('Loading the precise pose model…');
  const lm = await getVideoLandmarker($('#labFast').checked ? 'full' : 'heavy');
  const views = [];
  for (const [i, c] of [r.main, r.helper].entries()) views.push({ pos: c.pos, ...(await framesOf(files[i], lm, NAMES[c.pos] || 'Video', { idx: i + 1, of: 2 })) });
  const sync = pairLags(r);
  let claps = null;
  if (!sync) { status('Lining the 2 videos up…'); claps = []; for (const f of files) claps.push(await clapOf(f)); }
  await show(views, { claps, lags: sync?.lags || null, syncText: sync?.text || '', tilts: pairTilts(r), note: 'Recorded on two paired phones. ' });
}

/* ---------- Apple 3D pose (one camera) ---------- */
/** Analyse a clip already on the native side. Returns false when Apple's pose couldn't follow the body. */
async function runApple(id, { recorded = false } = {}) {
  status('Apple 3D pose: reading the video…');
  // A clip recorded here is kept long enough to read it back when server 3D is switched on and agreed to.
  const keep = recorded && server3dReady({ profile: ctx.S.profile, setting: ctx.S.labServer3d, uid: (c => (c?.signedIn ? c.uid : null))(ctx.cloud?.()) }); // this account's yes only (20 Dec 2026)
  const raw = await b3.analyseClip(id, { keep, onProgress: e => status(`Apple 3D pose: ${Math.min(100, Math.round((e.done / Math.max(1, e.of)) * 100))}%`) });
  if (recorded) {
    sideFile = null;
    if (keep) { try { sideFile = await b3.readClip(id); } catch (e) { console.warn('read recorded clip', e); } await b3.discardClip(id); }
  }
  const heightM = (parseFloat($('#labHeight').value) || ctx.S.profile?.heightCm || 175) / 100;
  const out = b3.process(raw, { heightM });
  if (!out.ok) return false;
  await showApple(out, heightM);
  return true;
}
function addRecordButton() {
  if ($('#labRec3d')) return;
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'ghost'; b.id = 'labRec3d';
  b.textContent = apple.lidar ? 'Record with Apple 3D (LiDAR)' : 'Record with Apple 3D';
  $('#labGo').insertAdjacentElement('beforebegin', b);
  const p = document.createElement('p'); p.className = 'muted small'; p.id = 'labAppleNote'; p.style.margin = '0';
  p.textContent = 'This iPhone can use Apple 3D pose: one side-on video is enough. Rotations need the two-camera method.';
  $('#labStatus').insertAdjacentElement('beforebegin', p);
  b.onclick = async () => {
    b.disabled = true;
    try {
      const r = await b3.nativeBody3D().record({ maxSeconds: 10 });
      if (!(await runApple(r.id, { recorded: true }))) { status(''); ctx.toast('Apple 3D pose couldn\'t follow the body. Film side-on with the whole body in view.'); }
    } catch (e) { status(''); if (!/cancel/i.test(String(e?.message || e))) ctx.toast(`Couldn't record: ${e?.message || e}`); }
    b.disabled = false;
  };
}
async function showApple(out, heightM) {
  const preset = $('#labPreset').value;
  const rep = lab.report(out.rec, { preset, bowlArm: $('#labArm').value, series: out.series, keys: b3.SINGLE_CAMERA_KEYS });
  const meta = { athlete: $('#labName').value.trim() || 'Athlete', preset, heightCm: Math.round(heightM * 100), cameras: 1, athleteId: $('#labSquad').value || null, engine: b3.ENGINE.apple };
  const inst = { engine: 'apple', t: out.frames.map(f => f.t), series: out.series, angles: out.angles, scaling: fz.scalingInput(out, Math.round(heightM * 100)) };
  return present(out.rec, rep, meta, `${out.rec.info.duration.toFixed(1)} s analysed at ${out.rec.info.hz} frames a second. ${b3.engineLine(out)}`, out.angles, inst);
}

/**
 * Sync, reconstruct, report and draw. views: [{ pos, frames, w, h, board? }] (first = side camera).
 * opts.lags + opts.syncText: the videos are already lined up (two paired phones' clocks). opts.tilts: each phone's
 * gravity tilt ({ tiltDeg, rollDeg } or null).
 */
async function show(views, { claps = null, note = '', lags = null, syncText = '', tilts = [] } = {}) {
  const S = ctx.S, preset = $('#labPreset').value, heightM = (parseFloat($('#labHeight').value) || S.profile?.heightCm || 175) / 100;
  let how;
  if (lags) how = syncText || 'Synced by the phones\' clocks';
  else {
    const sy = lab.syncAll(views, { claps: claps && claps.every(c => c != null) ? claps : null });
    lags = sy.lags;
    const lagTxt = sy.lags.slice(1).map((l, i) => `${NAMES[views[i + 1].pos].replace(' video', '')} ${l >= 0 ? '+' : ''}${l.toFixed(2)} s`).join(', ');
    how = sy.how === 'clap' ? `Synced by the clap (${lagTxt})` : `Synced by the movement (${lagTxt}; match ${Math.round(sy.r * 100)}%)${sy.r < 0.8 ? '. Weak match: clap at the start next time.' : ''}`;
  }
  // Camera set-up measured from the still pose (or the printed board); the old assumed-90° method when that fails.
  const lagged = views.map((v, i) => ({ ...v, lag: lags[i] }));
  const boards = views.map(v => v.board || null);
  let rec;
  try { rec = cal.reconstructCalibrated(lagged, { heightM, tilts, boards }); } catch (e) { console.warn('calibration', e); rec = lab.reconstructMulti(lagged, { heightM }); }
  how += `. ${cal.calibLine(rec.info.calib) || 'Camera set-up: assumed 90° apart and level (not measured).'}`;
  const rep = lab.report(rec, { preset, bowlArm: $('#labArm').value });
  const athleteId = $('#labSquad').value || null;
  const meta = { athlete: $('#labName').value.trim() || 'Athlete', preset, heightCm: Math.round(heightM * 100), cameras: views.length, athleteId, engine: b3.ENGINE.camera2d };
  const inst = { engine: 'camera2d', t: rec.frames.map(f => f.t), series: rep.series, angles: null, scaling: fz.scalingInput(null, meta.heightCm) };
  return present(rec, rep, meta, `${note}${views.length} cameras. ${how} · ${rec.info.duration.toFixed(1)} s analysed in 3D at ${rec.info.hz} frames a second. Engine: ${b3.ENGINE.camera2d}.`, null, inst);
}

/**
 * The notes under the table. "Nothing stands out" only when every measurement was made (13 Dec 2026 review,
 * movement.md): a joint a camera never saw is listed as not measured, never folded into an all-clear.
 */
export function flagsHTML(flags, notMeasured = []) {
  const miss = notMeasured?.length ? `<p class="fa-note low" style="margin:0">Not measured: ${esc(notMeasured.join(', '))}. A camera couldn't see ${notMeasured.length > 1 ? 'these joints' : 'this joint'} clearly, so there is no number or left/right comparison for ${notMeasured.length > 1 ? 'them' : 'it'}. Film again with the whole body in view of both phones.</p>` : '';
  if (flags.length) return flags.map(x => `<p class="fa-note low" style="margin:0">${esc(x)}</p>`).join('') + miss;
  return miss || '<p class="fa-note great" style="margin:0">Nothing stands out. Left and right match within 10°.</p>';
}

/** The camera set-up was measured (from the body or the printed board), not assumed. Pure. */
export const calibPassed = calib => !!calib && calib.method !== 'assumed' && !!cal.calibLine(calib);
/** Studio: show why there is no 3D result and how to retake, instead of the table and the viewer. */
function withhold(calib, syncText, rep) {
  cur = null; shared?.destroy?.(); shared = null; document.getElementById('labViewer3d')?.remove();
  status(''); $('#labResult').hidden = false; $('#labSync').textContent = syncText;
  const cv = $('#labCanvas'), row = $('#labPlay')?.parentElement; if (cv) cv.hidden = true; if (row) row.hidden = true;
  $('#labTitle').textContent = 'No 3D result: camera set-up not measured';
  $('#labTable').dataset.engine = 'withheld';
  $('#labTable').innerHTML = `<div class="card stack st-withheld" id="labWithheld"><span class="st-eyebrow">Result withheld</span>
    <p style="margin:0"><b>The app could not measure where the two phones were, so it shows no 3D angles.</b> Guessing the set-up would give numbers that look exact and are not.</p>
    <p class="small" style="margin:0"><b>Retake:</b> start with 2 seconds standing still, arms slightly out, whole body in both phones' view. A printed board in view also works.</p>
    ${calib?.note ? `<p class="st-note" style="margin:0">${esc(calib.note)}</p>` : ''}</div>`;
  $('#labFlags').innerHTML = '';
  ctx.say?.('No 3D result: the camera set-up could not be measured. Stand still for 2 seconds at the start and film again.', { priority: 'high' });
  $('#labResult').scrollIntoView({ behavior: 'smooth', block: 'start' });
  return { ...rep, withheld: true };
}

/** Save, report and draw. conf: per-measurement confidence (Apple 3D pose only). inst: the instant engine's series
 * (for combining with the server result later, js/fuse3d.js). */
async function present(rec, rep, meta, syncText, conf = null, inst = null) {
  const S = ctx.S, athleteId = meta.athleteId;
  // QK Studio (20 Dec 2026, brief §06): a two-camera test whose set-up could not be measured shows no 3D result at all,
  // only the reason and a retake. Nothing is saved, so a guessed geometry never reaches the history or the squad.
  if (isStudio() && meta.cameras >= 2 && !calibPassed(rec.info?.calib)) return withhold(rec.info?.calib, syncText, rep);
  cur = { rec, rep, meta, conf, inst, syncText, fused: null };
  const sum = lab.summary(rep, meta);
  (S.lab ||= []).push(sum); if (S.lab.length > 60) S.lab.splice(0, S.lab.length - 60); ctx.persist();
  cur.histAt = sum.at;
  let saved = '';
  if (athleteId) { try { if (!squadPin) throw new Error('not signed in'); await squadPin.cloud.saveLabTest(athleteId, sum); saved = ' Saved to the squad dashboard.'; } catch (e) { saved = ` Not saved to the squad (${OWN.isStale(e) ? 'the account changed' : e.message}); kept on this phone.`; } } // only with the session the squad list came from
  status(''); $('#labResult').hidden = false; $('#labSync').textContent = `${syncText}${saved}`;
  const f = v => (v == null || !Number.isFinite(v) ? '–' : `${Math.round(v)}°`);
  $('#labTable').dataset.engine = meta.engine;
  $('#labTable').innerHTML = `<div class="lab-row head"><span>Measurement</span><span>Min</span><span>Max</span><span>${esc(rep.key?.label || 'Range')}</span></div>` +
    rep.rows.map(r => r.measured === false
      ? `<div class="lab-row" data-measured="0"><span>${esc(r.name)}</span><span class="muted small">not measured</span><span></span><span></span></div>`
      : `<div class="lab-row"><span>${esc(r.name)}${conf?.[r.key] ? `<br><span class="muted small">${conf[r.key].estimate ? 'rough estimate, ' : ''}${esc(b3.CONFIDENCE_WORDS[conf[r.key].level])}</span>` : ''}</span><span>${f(r.min)}</span><span>${f(r.max)}</span><span><b>${rep.key ? f(r.at) : f(r.range)}</b></span></div>`).join('');
  $('#labFlags').innerHTML = flagsHTML(rep.flags, rep.notMeasured);
  $('#labTitle').textContent = `${meta.athlete} · ${rep.preset}`;
  $('#labScrub').max = rec.frames.length - 1; view.i = rep.key?.i ?? 0; $('#labScrub').value = view.i; draw(); drawHistory(); mountShared(cur).catch(() => {});
  ctx.say?.(`3D analysis ready for ${meta.athlete}. ${rep.flags.length ? `${rep.flags.length} thing${rep.flags.length > 1 ? 's' : ''} to look at.` : rep.notMeasured?.length ? 'Some joints were not measured, so check the notes.' : 'Nothing stands out.'}`, { priority: 'high' });
  const mine = cur;
  offerServer3D(ctx, { file: sideFile, preset: meta.preset, heightCm: meta.heightCm, athlete: meta.athlete, arm: $('#labArm').value,
    scaling: inst?.scaling, auto: !!inst, onResult: inst ? result => cur === mine && showFused(result) : null });
  $('#labResult').scrollIntoView({ behavior: 'smooth', block: 'start' });
  return rep;
}

/**
 * The server result arrived: combine it with the instant result, angle by angle (js/fuse3d.js), and replace the
 * table in place. Returns true when shown (the server card then shows one line instead of its own table).
 */
function showFused(result) {
  if (!cur?.inst) return false;
  const names = { ...lab.METRICS, ...Object.fromEntries((result?.summary?.rows || []).map(r => [r.k, r.name])) };
  const A = fz.instantInput(cur.inst), B = fz.serverInput(result);
  if (!B.t.length) return false;
  const fused = fz.fuse(A, B, { names, keyIndex: cur.rep.key?.i ?? null });
  const rep = fz.fusedReport(fused, { order: cur.rep.rows.map(r => r.key), keyLabel: cur.rep.key?.label || null, preset: cur.rep.preset, otherFlags: cur.rep.flags });
  if (!rep.rows.length) return false;
  cur.fused = { fused, rep };
  const f = v => (v == null || !Number.isFinite(v) ? '–' : `about ${Math.round(v)}°`);
  const tag = r => r.flag ? '<span class="fa-note low lab-disagree" style="display:inline-block;margin:2px 0 0">Engines disagree</span>' : '';
  $('#labTable').dataset.engine = fused.engine;
  $('#labTable').innerHTML = `<div class="lab-row head"><span>Measurement</span><span>Min</span><span>Max</span><span>${esc(rep.key || 'Range')}</span></div>` +
    rep.rows.map(r => `<div class="lab-row fused" data-k="${esc(r.key)}" data-src="${esc(r.sources.join(','))}"${r.flag ? ' data-flag="1"' : ''}><span>${esc(r.name)}<br><span class="muted small">${esc(r.note)}</span>${tag(r)}</span><span>${f(r.min)}</span><span>${f(r.max)}</span><span><b>${rep.key ? f(r.at) : f(r.range)}</b></span></div>`).join('');
  $('#labFlags').innerHTML = flagsHTML(rep.flags, cur.rep.notMeasured);
  const lagTxt = Number.isFinite(fused.sync.lag) ? ` Lined up in time by ${fused.sync.signal || 'the movement'} (${fused.sync.lag >= 0 ? '+' : ''}${fused.sync.lag.toFixed(2)} s).` : '';
  $('#labSync').textContent = `Engine: ${fused.engine}. The on-phone result was combined with the server's, angle by angle, giving more weight to whichever is more reliable for that angle.${lagTxt}${cur.inst.scaling?.source === 'lidar' ? ' The server sized the body from the phone\'s LiDAR measurements.' : ''} Estimates from one camera, not a medical test.`;
  // History: the instant entry becomes the combined one (same test, better estimate).
  const S = ctx.S, i = (S.lab || []).findIndex(h => h.at === cur.histAt);
  const entry = { ...(i >= 0 ? S.lab[i] : lab.summary(cur.rep, cur.meta)), engine: fused.engine,
    rows: rep.rows.map(r => ({ k: r.key, min: Number.isFinite(r.min) ? Math.round(r.min) : null, max: Number.isFinite(r.max) ? Math.round(r.max) : null, /* never 0 for a missing value (13 Dec 2026 review) */ at: r.at == null || !Number.isFinite(r.at) ? null : Math.round(r.at), src: r.sources, ...(r.flag ? { disagree: true } : {}) })), flags: rep.flags };
  if (i >= 0) S.lab[i] = entry; else (S.lab ||= []).push(entry);
  ctx.persist(); drawHistory();
  ctx.say?.(`Server result added. ${rep.rows.filter(r => r.flag).length ? 'The two engines disagree on some angles.' : 'The two engines agree.'}`);
  return true;
}

/**
 * Lab frames for the shared viewer (17 Dec 2026, QK master brief rev 3): the reconstruction's own points in metres
 * (y up) become world points; times become milliseconds. Nothing is added or smoothed.
 */
export function labFrames(rec) {
  return rec.frames.map(f => ({ t: Math.round(f.t * 1000), w: f.P.map(p => [p.x, -p.y, -p.z]), px: f.P.map(p => ({ x: p.x * 400, y: -p.y * 400, z: -p.z * 400, v: p.v ?? 1 })) }));
}
/** Route the lab result through the shared anatomy viewer where the data allow; keep the 2D drawing otherwise. */
async function mountShared(mine) {
  shared?.destroy?.(); shared = null;
  const cv = $('#labCanvas'), row = $('#labPlay')?.parentElement;
  const flat = () => { cv.hidden = false; if (row) row.hidden = false; document.getElementById('labViewer3d')?.remove(); };
  if (!moveFlag('anatomyViewer') || !mine?.rec?.frames?.length || !mine.rec.frames[0].P) return flat();
  const [K, U] = await Promise.all([import('./skeleton3d.js'), import('./move-ui.js')]);
  const skeleton = await K.loadSkeleton(); if (cur !== mine) return;
  let box = document.getElementById('labViewer3d'); if (!box) { box = document.createElement('div'); box.id = 'labViewer3d'; cv.before(box); }
  const knee = mine.rep.rows.find(r => r.key === 'kneeL' && r.measured !== false && Number.isFinite(r.min) && Number.isFinite(r.max));
  // 20 Dec 2026: an assumed set-up also writes a calibLine ("assumed 90° apart … not measured"), so a non-empty line
  // alone labelled unmeasured geometry "Two-camera 3D". Only a measured set-up earns that label now.
  const calibrated = mine.meta.cameras >= 2 && calibPassed(mine.rec.info?.calib);
  shared = U.mountViewer(box, labFrames(mine.rec), { skeleton, recordedView: 'front', reduceMotion: true, movement: mine.meta.preset,
    dataType: calibrated ? 'twoView' : 'estimated', labelText: calibrated ? 'Two-camera 3D' : 'Estimated 3D',
    inspect: knee ? { joint: 'knee', side: 'L', lo: 180 - knee.max, hi: 180 - knee.min, text: `Left knee bend in this test: ${Math.round(knee.min)}° to ${Math.round(knee.max)}° (0° = straight), from the table above.` } : null,
    // 18 Dec 2026 (V300 audit, phase 5): in an unrecorded stretch the readout says so instead of the last frame's angles.
    onFrame: (i, f, s) => { view.i = i; if (s?.gap) $('#labNow').textContent = 'No recording at this moment: nothing is measured here.'; else nowText(); } });
  if (!shared.is3d) { shared.destroy(); shared = null; return flat(); }
  cv.hidden = true; if (row) row.hidden = true;
  shared.clock.seekIndex(view.i); shared.draw();
}

/* ---------- 3D viewer: drag to turn, play or scrub through the movement ---------- */
function draw() {
  if (!cur) return;
  if (shared) { nowText(); return; }
  const cv = $('#labCanvas'), g = cv.getContext('2d'), W = cv.width = cv.clientWidth * devicePixelRatio, H = cv.height = cv.clientHeight * devicePixelRatio;
  const fr = cur.rec.frames[view.i], P = fr.P, y = (view.yaw * Math.PI) / 180, pitch = 0.18;
  const pr = p => { const x = p.x * Math.cos(y) + p.z * Math.sin(y), z = -p.x * Math.sin(y) + p.z * Math.cos(y); return { u: W / 2 + x * H * 0.42, v: H * 0.92 - (p.y * Math.cos(pitch) + z * Math.sin(pitch)) * H * 0.42, d: z }; };
  g.clearRect(0, 0, W, H);
  g.strokeStyle = getComputedStyle(document.body).getPropertyValue('--line') || col('line'); g.lineWidth = 1;
  for (let k = -1; k <= 1; k += 0.5) { const a = pr({ x: k, y: 0, z: -1 }), b = pr({ x: k, y: 0, z: 1 }), c = pr({ x: -1, y: 0, z: k }), d = pr({ x: 1, y: 0, z: k }); g.beginPath(); g.moveTo(a.u, a.v); g.lineTo(b.u, b.v); g.moveTo(c.u, c.v); g.lineTo(d.u, d.v); g.stroke(); }
  g.lineCap = 'round'; g.lineWidth = Math.max(3, W / 160);
  const Q = P.map(pr);
  for (const [a, b] of SKELETON) { const left = [11, 13, 15, 23, 25, 27, 29, 31].includes(a); g.strokeStyle = left ? col('accent') : col('info'); g.beginPath(); g.moveTo(Q[a].u, Q[a].v); g.lineTo(Q[b].u, Q[b].v); g.stroke(); }
  g.fillStyle = col('text'); for (let i = 11; i < 33; i++) { g.beginPath(); g.arc(Q[i].u, Q[i].v, g.lineWidth * 0.8, 0, 7); g.fill(); }
  nowText();
}
function nowText() {
  const fr = cur.rec.frames[view.i], m = cur.rep.series[view.i]; if (!fr || !m) return;
  const a = v => (Number.isFinite(v) ? `${Math.round(v)}°` : '–');
  $('#labNow').textContent = `${fr.t.toFixed(2)} s · knee bend about ${a(m.kneeL)} / ${a(m.kneeR)} (0° = straight) · trunk about ${a(m.trunkLean)}${Number.isFinite(m.separation) ? ` · separation about ${a(m.separation)}` : ''}`;
}
function loop() { if (!view.playing || !cur) return; view.i = (view.i + 1) % cur.rec.frames.length; $('#labScrub').value = view.i; draw(); view.raf = setTimeout(() => requestAnimationFrame(loop), 1000 / 30); }

function drawHistory() {
  const H = (ctx.S.lab || []).slice().reverse();
  $('#labHistory').hidden = !H.length;
  $('#labHistory').innerHTML = `<span class="eyebrow">Earlier tests</span>` + H.slice(0, 12).map(h => `<div class="lab-row"><span><b>${esc(h.athlete)}</b> · ${esc(h.preset)}</span><span class="muted small">${new Date(h.at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</span><span class="muted small">${h.flags.length} flag${h.flags.length === 1 ? '' : 's'}</span></div>`).join('');
}

/** Deep analysis hook (js/deep-ui.js): when the server is switched on, point to it from the Lab (one card, no other change). */
function deepLink() {
  const root = document.getElementById('lab'); if (!root || root.querySelector('#labDeepLink')) return;
  if (!(DEEP_CONFIG.feature && DEEP_CONFIG.endpoint)) return;
  const el = document.createElement('div'); el.className = 'card stack'; el.id = 'labDeepLink';
  el.innerHTML = '<p class="small" style="margin:0"><b>Deep analysis (test).</b> Send the same two videos to the analysis server for joint-angle estimates with an expected error per angle. Your coach reviews them first.</p><div class="btn-row"><button type="button" class="ghost" data-go="perflab">Open Deep analysis</button></div>';
  root.querySelector('.page-head')?.after(el);
}
