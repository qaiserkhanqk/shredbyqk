// Screens for the movement brief (15 Dec 2026). Every screen here sits behind a runtime switch that ships off
// (moveFlag(), defaults from MOVEMENT_FLAGS in js/move-contract.js) and is loaded only when a screen needs it.
//
//  • Anatomical viewer: the generated articulated skeleton from js/anatomy-rig.js on a charcoal stage. Illustrative only.
//  • Replay: source timestamps drive the clock (0.25× / 0.5× / 1×, frame step, scrub). Frames are shown as recorded;
//    nothing drawn here is counted or measured. Switching views keeps the clock, counts and timers.
//  • Cards: rest-timer review line, plan-change preview (Accept / Keep original / Edit / Undo), rehab results
//    ("What could we check? / What's my next step? / When do I check again?"), athlete receipt, coach queue and
//    coach workspace (findings jump to their instant; "Inspect turn" events with ambiguity marked).
//
// Plain words, text labels on every control (no colour-only cues), reduced motion respected (no autoplay), logical CSS
// properties so right-to-left layouts mirror. No raw degrees on athlete screens.
import { moveFlag, setMoveFlag } from './move-contract.js';
import { atlasOn } from './proto-flags.js';
export { moveFlag, setMoveFlag };
import { BONES, segmentLengths, fitRig, viewLabel } from './anatomy-rig.js';
import { createRenderer, solvePose, cameraFor, facingDeg, focusOf, measureProportions, slowFrames, lighterLod, saveLod, INSPECT, measureLine, toScreen, parseGLB, REGIONS, regionFocus, jointPaths, matchFrame, heldWords, STICK, fitView } from './skeleton3d.js';
import { DATA_TYPES, dataTypeOf, bendLabel, bendFromJoint, bendSeries, tracedSide, squatPhases, repAt, PHASE_WORDS, JOINT_NAMES, unsureFrames, elapsedWords } from './anatomy-4d.js';
import { musclesFor, muscleNote, loadMuscles } from './muscles3d.js';
import { poseTimeline, rigTimeline, coverage, HOLD_MS } from './replay-pose.js';

export const UI_VERSION = 'move-ui-1';
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** Load the screen styles once, only when a movement screen first opens (keeps start-up untouched). */
export function ensureCss(doc = globalThis.document, href = 'css/move.css') {
  if (!doc || doc.querySelector(`link[data-move-css]`)) return;
  const l = doc.createElement('link'); l.rel = 'stylesheet'; l.href = href; l.dataset.moveCss = '1'; doc.head.appendChild(l);
}

/* ------------------------------ Replay clock (pure) ------------------------------ */
export const SPEEDS = [0.25, 0.5, 1];
/**
 * Plays recorded frames by their own source timestamps (ms). Never invents a frame: show() is always a recorded one.
 * tick(dtMs) advances source time by dt × speed. Changing the view never touches the clock.
 */
export class ReplayClock {
  // 18 Dec 2026 (V300 audit, phase 5): unrecorded stretches. opts.breaks[i] marks frame i as the first after frames the
  // set buffer dropped (gapBefore); a jump in the timestamps longer than holdMs is a gap too. Inside a gap, more than
  // holdMs after the last recorded frame (the same hold rule as js/replay-pose.js), `gap` says so: the viewer then
  // shows "no recording here" instead of presenting the earlier pose as the current movement. The clock time itself
  // keeps running in source time, so the original timestamps and alignment are kept.
  constructor(times, { holdMs = HOLD_MS, breaks = null } = {}) {
    this.times = [...times]; this.i = 0; this.t = this.times[0] ?? 0; this.speed = 1; this.playing = false;
    this.holdMs = holdMs; this.breaks = this.times.map((_, i) => !!breaks?.[i]);
  }
  /** Is there no recording between frame j and frame j + 1? */
  isBreak(j) { return j >= 0 && j + 1 < this.length && (this.times[j + 1] - this.times[j] > this.holdMs || this.breaks[j + 1]); }
  /** The unrecorded stretch at source time ms, or null: { from, to, ms (its length), next (index of the next recorded frame) }. */
  gapAt(ms) {
    let j = 0; while (j + 1 < this.length && this.times[j + 1] <= ms) j++;
    if (!this.isBreak(j) || ms - this.times[j] <= this.holdMs || ms >= this.times[j + 1]) return null;
    return { from: this.times[j], to: this.times[j + 1], ms: this.times[j + 1] - this.times[j], next: j + 1 };
  }
  get gap() { return this.gapAt(this.t); }
  /** Skip to the next recorded part. Returns the new frame index, or null when not in a gap. */
  skipGap() { const g = this.gap; return g ? this.seekIndex(g.next) : null; }
  /** Recorded parts as [first index, last index] pairs, in order. */
  segments() { const out = []; let a = 0; for (let j = 0; j < this.length; j++) if (j === this.length - 1 || this.isBreak(j)) { out.push([a, j]); a = j + 1; } return out; }
  get length() { return this.times.length; }
  get duration() { return this.length ? this.times[this.length - 1] - this.times[0] : 0; }
  setSpeed(s) { if (SPEEDS.includes(s)) this.speed = s; return this.speed; }
  play() { if (this.loop && (this.t < this.loop[0] || this.t >= this.loop[1])) this.seekTime(this.loop[0]); else if (!this.loop && this.i >= this.length - 1) this.seekIndex(0); this.playing = true; }
  pause() { this.playing = false; }
  seekIndex(i) { this.i = Math.max(0, Math.min(this.length - 1, i)); this.t = this.times[this.i]; return this.i; }
  step(d) { this.pause(); return this.seekIndex(this.i + d); }
  scrub(frac) { const target = this.times[0] + Math.max(0, Math.min(1, frac)) * this.duration; return this.seekTime(target); }
  seekTime(ms) { let j = 0; while (j + 1 < this.length && this.times[j + 1] <= ms) j++; this.i = j; this.t = ms; return j; }
  /** Loop a stretch [t0, t1] of source time (a rep or a phase); null plays the whole recording once. */
  setLoop(range) { this.loop = range && range[1] > range[0] ? [range[0], range[1]] : null; return this.loop; }
  tick(dtMs) {
    if (!this.playing || !this.length) return this.i;
    if (this.loop) { let t = this.t + dtMs * this.speed; if (t > this.loop[1] || t < this.loop[0]) t = this.loop[0]; return this.seekTime(t); }
    const j = this.seekTime(this.t + dtMs * this.speed);
    if (j >= this.length - 1) this.playing = false;
    return j;
  }
}

/* ------------------------------ Skeleton renderer ------------------------------ */
export const PALETTE = { stage: '#080A0E', stage2: '#11141C', bone: '#EDE6D6', boneDim: 'rgba(237,230,214,0.32)', joint: '#F6F1E6', hi: '#C9CFD8', shadow: 'rgba(0,0,0,0.45)', text: '#E9EAEC' };
const WIDTH = { skull: 0, ribcage: 0, pelvis: 9, femurL: 9, femurR: 9, tibiaL: 7, tibiaR: 7, humerusL: 7, humerusR: 7, forearmL: 5.5, forearmR: 5.5, handL: 4, handR: 4, footL: 5, footR: 5, clavicleL: 4, clavicleR: 4, scapulaL: 6, scapulaR: 6, cervicalSpine: 5, thoracicSpine: 6, lumbarSpine: 7 };
/** Which landmark each selectable joint is (for the lime highlight). */
export const JOINTS = { kneeL: 25, kneeR: 26, hipL: 23, hipR: 24, elbowL: 13, elbowR: 14, shoulderL: 11, shoulderR: 12, ankleL: 27, ankleR: 28 };

/**
 * Turn the recorded 2D (or 3D, when frames carry z) pose to a requested yaw for display. With no depth, only the
 * recorded view is shown truly; other angles are flattened estimates and labelled so.
 */
export function project(px, { yawDeg = 0, zoom = 1, cx = 0, cy = 0, w = 360, h = 480 } = {}) {
  const pts = px.filter(Boolean), mx = pts.reduce((s, p) => s + p.x, 0) / (pts.length || 1), my = pts.reduce((s, p) => s + p.y, 0) / (pts.length || 1);
  const ys = pts.map(p => p.y), span = Math.max(1, Math.max(...ys) - Math.min(...ys)), k = (h * 0.78 / span) * zoom;
  const a = yawDeg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  return px.map(p => p && { ...p, x: w / 2 + cx + ((p.x - mx) * c + ((p.z ?? 0) * span) * s) * k, y: h / 2 + cy + (p.y - my) * k });
}

/** Draw one fitted rig. ctx: a 2D canvas context. Bones not seen are dimmed (held), never invented. */
export function drawSkeleton(ctx, rig, px, { w = 360, h = 480, highlight = null, label = '' } = {}) {
  const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, PALETTE.stage2); g.addColorStop(1, PALETTE.stage);
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  const feet = [px[29], px[30], px[31], px[32]].filter(Boolean), gy = feet.length ? Math.max(...feet.map(p => p.y)) + 6 : h * 0.92;
  ctx.fillStyle = PALETTE.shadow; ctx.beginPath(); ctx.ellipse(w / 2, Math.min(h - 8, gy), w * 0.22, 9, 0, 0, Math.PI * 2); ctx.fill(); // ground shadow
  ctx.lineCap = 'round';
  for (const b of BONES) {
    const r = rig.bones[b.name]; if (!r) continue;
    ctx.strokeStyle = r.estimated ? PALETTE.boneDim : PALETTE.bone; ctx.lineWidth = WIDTH[b.name] || 5;
    if (b.name === 'skull') { const d = Math.hypot(r.to.x - r.from.x, r.to.y - r.from.y); ctx.fillStyle = r.estimated ? PALETTE.boneDim : PALETTE.bone; ctx.beginPath(); ctx.ellipse(r.from.x, r.from.y - d * 0.2, Math.max(9, d * 0.55), Math.max(11, d * 0.7), 0, 0, Math.PI * 2); ctx.fill(); continue; }
    if (b.name === 'ribcage') { ctx.lineWidth = 2.5; for (let i = 1; i <= 5; i++) { const t = i / 6, x = r.from.x + (r.to.x - r.from.x) * t, y = r.from.y + (r.to.y - r.from.y) * t; ctx.beginPath(); ctx.ellipse(x, y, 18 - i, 5, 0, Math.PI * 0.1, Math.PI * 0.9); ctx.stroke(); } continue; }
    ctx.beginPath(); ctx.moveTo(r.from.x, r.from.y); ctx.lineTo(r.to.x, r.to.y); ctx.stroke();
  }
  for (const [name, i] of Object.entries(JOINTS)) {
    const p = px[i]; if (!p) continue;
    const on = highlight === name;
    ctx.fillStyle = on ? PALETTE.hi : PALETTE.joint; ctx.beginPath(); ctx.arc(p.x, p.y, on ? 7 : 3.5, 0, Math.PI * 2); ctx.fill();
    if (on) { ctx.strokeStyle = PALETTE.hi; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(p.x, p.y, 13, 0, Math.PI * 2); ctx.stroke(); }
  }
  if (label) { ctx.fillStyle = PALETTE.text; ctx.font = '600 13px system-ui, sans-serif'; ctx.fillText(label, 12, 22); }
}

/**
 * Mount the viewer + replay into `root`. frames: [{ t (source ms), px, w? , a? }]. opts: { recordedView: 'side'|'front'|'back',
 * video (url or null, only when replay is permitted), reduceMotion, onFrame, skeleton, solve, inspect, muscles,
 * movement ('squat' gives phase buttons), dataType (see js/anatomy-4d.js DATA_TYPES), mirrored, paths, compare }.
 * Returns a controller { clock, setView, destroy, ... }. The view presets, layers and speed change only the drawing.
 *
 * Default state (QK master brief rev 3, 17 Dec 2026): a composed muscles-and-bones figure in neutral colours on a
 * graphite studio, the whole movement in frame, no highlight, no measurement and no arc. Everything else is on request:
 * Muscles / Bones / Combined, see-through, exercise targets (with a neutral legend), a thin measurement line with its
 * number outside the body, close-ups, paths and comparison. One clock (source timestamps) drives the anatomy, the
 * video, the angle trace and its cursor, the phase loop and the time readout.
 */
let CMP_ID = 0;
/**
 * One line on what each part of the replay is (V300 audit, phase 5, 18 Dec 2026): reference anatomy, what was
 * measured, what is estimated and what is not measured at all. Never implies the phone saw bones, muscle activity or
 * anything under the skin.
 */
export function keyWords(dtype) {
  const ref = 'Bones and muscles: a reference model, the same for everyone, not your own.';
  const not = 'Not measured: your own bones, what your muscles were doing, and anything under the skin.';
  if (dtype === 'demo') return `${ref} Movement: made up for this demo; nothing here was measured. ${not}`;
  if (dtype === 'angles') return `${ref} Measured: the joint angles the server worked out from the video. Angles it did not send are dimmed and not measured. Estimated: how the body is posed around those angles. ${not}`;
  if (dtype === 'twoView') return `${ref} Measured: joint positions from two calibrated cameras. Estimated: the parts neither camera saw, dimmed. ${not}`;
  return `${ref} Measured: the joint points the camera tracked. Estimated: depth and the turned views, worked out from one camera. ${not}`;
}
/**
 * The replay as a time-indexed table (V300 audit, phase 5): for when 3D drawing is not available, and for anyone who
 * prefers text. Recorded frames only (at most `maxRows`, evenly spread, never interpolated); unrecorded stretches are
 * their own rows. Values are bend from straight in degrees, as recorded; a missing angle stays "not measured".
 */
export function anglesTable(frames, { breaks = null, maxRows = 120, dtype = 'flat', T0 = frames?.[0]?.t ?? 0 } = {}) {
  const F = frames || []; if (F.length < 2) return null;
  const cols = [['knee', 'L'], ['knee', 'R'], ['hip', 'L'], ['hip', 'R']].map(([j, sd]) => ({ j, sd, s: bendSeries(F, j, sd) })).filter(c => c.s.some(p => p.v != null));
  if (!cols.length) return null;
  const clock = new ReplayClock(F.map(f => f.t), { breaks }), every = Math.max(1, Math.ceil(F.length / maxRows));
  const sec = t => ((t - T0) / 1000).toFixed(2), cell = v => (v == null ? 'not measured' : `about ${Math.round(v)}°`);
  const src = dtype === 'angles' ? 'angles sent by the server' : dtype === 'demo' ? 'made-up demo movement' : dtype === 'twoView' ? 'two calibrated cameras' : 'estimated from the camera\'s points, one camera';
  let rows = '';
  for (let i = 0; i < F.length; i++) {
    const brk = i > 0 && clock.isBreak(i - 1);
    if (brk) rows += `<tr class="mv-gaprow"><th scope="row">${sec(F[i - 1].t)}–${sec(F[i].t)} s</th><td colspan="${cols.length}">No recording here (${((F[i].t - F[i - 1].t) / 1000).toFixed(2)} s). Nothing is drawn or measured for this part.</td></tr>`;
    if (i % every && !brk && i !== F.length - 1) continue;
    rows += `<tr data-t="${F[i].t}"><th scope="row">${sec(F[i].t)} s</th>${cols.map(c => `<td>${cell(c.s[i].v)}</td>`).join('')}</tr>`;
  }
  return `<table class="mv-table mv-angles-table"><caption>Joint bend over time (0° = straight), ${esc(src)}. Recorded frames only${every > 1 ? `, one row in every ${every}` : ''}; nothing is filled in.</caption>
  <thead><tr><th scope="col">Time</th>${cols.map(c => `<th scope="col">${c.sd === 'L' ? 'Left' : 'Right'} ${JOINT_NAMES[c.j].toLowerCase()} bend</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table>`;
}
const MEASURE_INK = 'rgba(226,222,212,0.85)', MEASURE_SOFT = 'rgba(226,222,212,0.45)';
export function mountViewer(root, frames, opts = {}) {
  const doc = root.ownerDocument; ensureCss(doc);
  // One live viewer per root (brief §9): a remount without destroy() tears the old one down first, and every
  // listener below is registered with this controller so destroy() removes them all. `dead` stops a pending
  // animation frame or a muscle download that finishes after destroy from touching anything.
  root.__mvDestroy?.();
  const ac = new AbortController(), on = (el, ev, fn, o = {}) => el.addEventListener(ev, fn, { ...o, signal: ac.signal });
  let dead = false;
  const recorded = opts.recordedView || 'side';
  const clock = new ReplayClock(frames.map(f => f.t), { breaks: frames.map(f => !!f.gapBefore) }), lengths = segmentLengths(frames.map(f => ({ px: project(f.px || []) })));
  const T0 = frames[0]?.t ?? 0, T1 = frames.at(-1)?.t ?? 0;
  let view = recorded, yaw = 0, zoom = 1, rig = null, raf = 0, last = 0, drag = null;
  const yawFor = v => (v === recorded ? 0 : v === 'side' ? (recorded === 'front' ? 90 : -90) : v === 'front' ? (recorded === 'side' ? -90 : 180) : (recorded === 'side' ? 90 : 180));
  const dtype = dataTypeOf(frames, { dataType: opts.dataType }), unsure = unsureFrames(frames);
  // Explicit gap boundaries: a jump in the timestamps longer than a pose may be held, or frames the set buffer dropped.
  const gapAt = i => { const d = i > 0 ? frames[i].t - frames[i - 1].t : 0; return d > HOLD_MS || frames[i]?.gapBefore ? d : 0; }, cover = coverage(frames);
  root.classList.add('mv-viewer');
  root.innerHTML = `
    <div class="mv-stage">${opts.video ? `<video class="mv-video" src="${esc(opts.video)}" muted playsinline preload="metadata" aria-label="Original video"></video>` : ''}
      <canvas class="mv-canvas" width="360" height="480" role="img" aria-label="Skeleton replay"></canvas>
      <p class="mv-label" aria-live="polite"></p><p class="mv-type">${esc(DATA_TYPES[dtype])}</p>
      <p class="mv-unsure" role="status" hidden>Tracking unsure here: drawn greyed, not as fact.</p>
      <div class="mv-gapnow" hidden><p class="mv-gaphead">No recording here</p><p class="mv-gaptext" role="status" aria-live="polite"></p><button type="button" data-act="skipgap">Skip to the next recorded part</button></div></div>
    <div class="mv-controls" role="group" aria-label="Replay controls">
      <button type="button" data-act="play" aria-label="Play">Play</button>
      <button type="button" data-act="back" aria-label="Previous frame">◀ Frame</button>
      <button type="button" data-act="fwd" aria-label="Next frame">Frame ▶</button>
      <label class="mv-scrub">Time <input type="range" min="0" max="1000" value="0" data-act="scrub" aria-label="Scrub through the recording"></label>
      <span class="mv-time" aria-live="off">0.00 s</span>
    </div>
    <div class="mv-controls" role="group" aria-label="Speed and view">
      ${SPEEDS.map(s => `<button type="button" data-speed="${s}" aria-pressed="${s === 1}">${s}×</button>`).join('')}
      <button type="button" data-act="zin" aria-label="Zoom in">Zoom +</button><button type="button" data-act="zout" aria-label="Zoom out">Zoom −</button><button type="button" data-act="reset">Reset</button>
      <button type="button" data-act="turnl" aria-label="Turn the body 15 degrees to the left">Turn ◀</button><button type="button" data-act="turnr" aria-label="Turn the body 15 degrees to the right">Turn ▶</button>
      ${['front', 'side', 'back'].map(v => `<button type="button" data-view="${v}" aria-pressed="${v === recorded}">${v === 'back' ? 'Rear' : v[0].toUpperCase() + v.slice(1)}</button>`).join('')}
    </div>
    <p class="mv-note">Illustrative skeleton fitted to the camera's points. It is not a scan of your bones.</p>`;
  if (cover.partial) root.querySelector('.mv-stage').insertAdjacentHTML('afterend', `<p class="mv-cover muted small" role="note">Partial coverage: ${esc(((cover.spanMs - cover.keptMs) / 1000).toFixed(1))} s in the middle of this set was not kept (memory limit). The start and the end are here; nothing is drawn for the missing part.</p>`);
  // 18 Dec 2026 (V300 audit, phase 5): a long set may be kept at a lower frame rate after its first 20 s (js/move-contract.js).
  if (cover.thinned) root.querySelector('.mv-stage').insertAdjacentHTML('afterend', `<p class="mv-cover mv-thin muted small" role="note">To stay within memory, this set after its first 20 seconds is kept at about ${esc(String(Math.round(1000 / cover.everyMs)))} frames a second instead of 15. Nothing is filled in between frames.</p>`);
  // What each part of the picture is (V300 audit, phase 5): reference anatomy, measured, estimated and not measured.
  root.querySelector('.mv-note').insertAdjacentHTML('afterend', `<p class="mv-key muted small">${esc(keyWords(dtype))}</p>`);
  const ctl = () => root.querySelectorAll('.mv-controls')[1];
  // Anatomical 3D skeleton (js/skeleton3d.js) when the bones are loaded and WebGL2 works; otherwise the 2D drawing.
  let cv = root.querySelector('.mv-canvas'), r3 = null, sol = null, tl = null, rigTl = null, rigKey = '', pitch = 8, face = 0, prop = null, insp = null, musc = null, fit = null;
  // 17 Dec 2026 (brief §9): close-up region, movement paths, a matched comparison and the selfie mirror. All drawing only.
  let region = null, paths = null, cmp = null, cmpSol = null, ovCtx = null, mirrored = !!opts.mirrored, trace = null, phases = null, loopSel = null;
  let lost = false, alt = null; // lost: the WebGL context was taken back; alt: the table of angles (<details>)
  const noGl = text => { if (alt) alt.open = true; const w = root.querySelector('.mv-nogl') || para('mv-why mv-nogl', '', false); w.hidden = false; w.textContent = text; };
  const overlay = () => { if (ovCtx) return ovCtx; const ov = doc.createElement('canvas'); ov.className = 'mv-arc'; ov.width = 720; ov.height = 960; ov.setAttribute('aria-hidden', 'true'); root.querySelector('.mv-stage').appendChild(ov); return (ovCtx = ov.getContext('2d')); };
  const row = (key, label) => { let r = root.querySelector(`.mv-controls[data-row="${key}"]`); if (!r) { r = doc.createElement('div'); r.className = 'mv-controls'; r.dataset.row = key; r.setAttribute('role', 'group'); r.setAttribute('aria-label', label); root.querySelector('.mv-note').before(r); } return r; };
  const addBtn = (act, text, pressed = false, extra = {}, where = ['more', 'Close-up and comparison']) => { const b = doc.createElement('button'); b.type = 'button'; b.dataset.act = act; b.setAttribute('aria-pressed', String(pressed)); b.textContent = text; Object.assign(b.dataset, extra); row(...where).appendChild(b); return b; };
  const para = (cls, text = '', hidden = true) => { const t = doc.createElement('p'); t.className = cls; t.setAttribute('aria-live', 'polite'); t.hidden = hidden; t.textContent = text; root.querySelector('.mv-note').before(t); return t; };
  const solve = opts.solve || solvePose; // opts.solve: solveFromAngles for the Performance Lab's server estimate
  if (atlasOn()) { // QK Atlas staging (js/proto-flags.js): reference anatomy beside the replay; pauses the replay first
    const atlas = addBtn('atlas-reference', 'Explore reference anatomy');
    atlas.removeAttribute('aria-pressed');
    on(atlas, 'click', e => {
      e.stopPropagation();
      clock.pause();
      draw();
      import('./atlas-v2/host.js').then(m => {
        if (!dead) return m.present(0, {record: {title: 'Source replay · independent of the demo',
          metrics: [{label: 'Source frames', text: String(frames.length)}]}});
      }).catch(e => console.warn('Atlas unavailable', e));
    });
  }
  if (opts.skeleton) {
    const c3 = doc.createElement('canvas');
    c3.className = 'mv-canvas mv-canvas3d'; c3.width = 720; c3.height = 960; c3.setAttribute('role', 'img'); c3.setAttribute('aria-label', '3D anatomy replay. Drag to turn it, pinch to zoom.');
    try { r3 = createRenderer(c3, opts.skeleton.glb); } catch { r3 = null; }
    if (r3) {
      cv.replaceWith(c3); cv = c3; root.classList.add('mv-3d');
      // The device can take the graphics memory back (V300 audit, phase 5): stop drawing, say so, open the table.
      on(c3, 'webglcontextlost', e => { e.preventDefault(); lost = true; clock.pause(); root.classList.add('mv-lost'); noGl('The 3D view stopped (the device needed the graphics memory). The time readout and the table of angles still work. Close and reopen the replay to try again.'); draw(); });
      // Display-only proportions: the body scan's (or tape's) when given, else estimated from this set's own points.
      prop = opts.proportions === false ? null : (opts.bodyScale || measureProportions(opts.skeleton.manifest, frames));
      // Every pose comes from one chronological resolution (js/replay-pose.js, 17 Dec 2026): the framing pass below and
      // every frame drawn later read the same poses, so a frame looks the same however it is reached.
      tl = poseTimeline(opts.skeleton.manifest, frames.length ? frames : [{ t: 0, px: [] }], { solve, scale: prop?.scale });
      face = facingDeg(tl.at(0));
      // One framing for the whole recording: every frame's feet, hands and head in view; the camera never chases a rep.
      fit = fitView(tl.values(), { aspect: cv.width / cv.height });
      ctl().insertAdjacentHTML('beforeend', '<button type="button" data-view="oblique" aria-pressed="false">Oblique</button>');
      // Layers: Combined / Muscles / Bones. The whole-body muscle set loads on capable hardware without a toggle; on
      // the lightest detail level, or if it fails, the bones carry on and the reason is said.
      musc = { layer: 'bones', loaded: false, loading: false, alpha: 1, targets: false, pick: opts.muscles?.length ? musclesFor(opts.muscles) : null };
      const lr = ['layer', 'Layers'];
      for (const [k, w] of [['combined', 'Combined'], ['muscles', 'Muscles'], ['bones', 'Bones']]) addBtn('layer', w, false, { layer: k }, lr);
      const sl = doc.createElement('label'); sl.className = 'mv-scrub mv-see'; sl.innerHTML = 'See-through <input type="range" min="0" max="85" value="0" data-act="seethrough" aria-label="Muscle see-through, to show the bones underneath">'; row(...lr).appendChild(sl);
      if (musc.pick?.groups.main.length) musc.tbtn = addBtn('targets', 'Show exercise targets', false, {}, lr);
      musc.text = para('mv-muscles');
      // Measurement (opts.inspect: the joint and the range the rep counter or the check measured). Off by default:
      // a thin neutral line along the bones with the number outside the body, and the same words in a readout.
      // Side (brief §9): a confirmed side is used as given. Rehab (requireSide) never guesses: with no confirmed side
      // the measurement is withheld and the reason shown. Elsewhere the nearer limb is used and the text says so.
      const given = opts.inspect?.side === 'L' || opts.inspect?.side === 'R' ? opts.inspect.side : null;
      if (opts.inspect && !given && opts.inspect.requireSide && INSPECT[opts.inspect.joint]) {
        para('mv-inspect', `Which ${INSPECT[opts.inspect.joint].name.toLowerCase()} was measured isn't confirmed, so the measurement is not drawn.`, false);
      } else if (opts.inspect && INSPECT[opts.inspect.joint] && ((Number.isFinite(opts.inspect.lo) && Number.isFinite(opts.inspect.hi)) || opts.inspect.perFrame)) {
        const J0 = tl.at(0).joints, jn = opts.inspect.joint;
        const near = (J0[jn + 'L']?.[2] ?? 0) >= (J0[jn + 'R']?.[2] ?? 0) ? 'L' : 'R';
        insp = { ...opts.inspect, on: false, side: given || near, guessed: !given };
        const b0 = bendFromJoint(insp.hi), b1 = bendFromJoint(insp.lo); // joint angles (180° = straight) → bend from straight
        insp.label = insp.perFrame ? null : (insp.label || bendLabel(jn, b0 === b1 || !Number.isFinite(b0) ? { at: b1, about: !!insp.about } : { lo: b0, hi: b1, about: !!insp.about }));
        insp.btn = addBtn('measure', `Measure ${INSPECT[jn].name.toLowerCase()}`, false, {}, lr);
        const sideW = insp.side === 'L' ? 'left' : 'right';
        insp.baseText = (opts.inspect.text || (insp.label ? `${bendLabel(jn, { lo: b0, hi: b1, when: 'this set' })}, from the rep counter's measurements. The line shows where it is measured; the body shows this moment.` : '')) + (insp.guessed ? ` Drawn on the ${sideW} side, the one nearer the camera.` : '');
        insp.text = para('mv-inspect', insp.baseText);
      }
      // Close-up: the camera moves in on one region and follows it as the body moves (reference anatomy, not a scan).
      addBtn('region', 'Whole body', true, { region: '' });
      for (const [k, R] of Object.entries(REGIONS)) addBtn('region', R.name, false, { region: k });
      if (insp) addBtn('region', `${insp.side === 'L' ? 'Left' : 'Right'} ${INSPECT[insp.joint].name.toLowerCase()}`, false, { region: 'joint' });
      // Movement paths (opts.paths: joint keys). Points from held or not-measured parts leave a gap.
      if (opts.paths?.length) paths = { keys: opts.paths, on: false, data: null, btn: addBtn('paths', 'Show paths') };
      // Matched comparison (opts.compare: { frames, label }): a dashed outline at the same share of its movement.
      if (opts.compare?.frames?.length > 1 && !opts.compare.disabled) cmp = { ...opts.compare, on: false, btn: addBtn('compare', `Compare with ${opts.compare.label || 'earlier'}`) };
      else if (opts.compare?.disabled) { // shown, switched off, with the reason (brief §6): never a mismatched overlay
        const b = addBtn('compare-off', `Compare with ${opts.compare.label || 'earlier'}`); b.disabled = true; b.removeAttribute('aria-pressed'); b.setAttribute('aria-describedby', 'mvCmpWhy' + (++CMP_ID));
        para('mv-why', `Comparison is off: ${[].concat(opts.compare.disabled).join(' ')}`, false).id = 'mvCmpWhy' + CMP_ID;
      }
      for (const t of opts.notes || []) para('mv-why', t, false);
      if (paths || cmp) { const t = para('mv-muscles'); (paths || cmp).legend = t; if (paths && cmp) cmp.legend = t; }
      const ill = tl.at(0).illustrative;
      root.querySelector('.mv-note').innerHTML = (opts.note ? esc(opts.note) : 'Anatomical skeleton turned to follow the camera’s points. Bone shapes are a reference model, not a scan of your bones.') + (prop ? ' ' + prop.note : '')
        + (ill?.size ? ' Arms are illustrative: no shoulder angles were sent, so they hang straight down.' : '')
        + ' <span class="mv-credit mv-credit-b"><span class="mv-credit-what">Bones</span>: BodyParts3D, © The Database Center for Life Science, <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a> (simplified).</span>';
    }
  }
  // Linked angle trace under the viewer (one clock): bend from straight at the measured joint, or the knee.
  {
    const joint = insp?.joint || opts.trace?.joint || 'knee', side = insp?.side || opts.trace?.side || tracedSide(frames, joint);
    const series = bendSeries(frames, joint, side).map((p, i) => (gapAt(i) ? { ...p, gap: true } : p));
    const holes = clock.segments().slice(1).map(([a]) => [frames[a - 1].t, frames[a].t]); // unrecorded stretches, shaded
    if (series.filter(p => p.v != null).length >= 8) {
      const src = dtype === 'angles' ? 'server angles' : 'from the camera points, picture only';
      trace = { joint, side, series, ...traceSvg(series, { unsure: unsure.spans.map(([a, b]) => [frames[a].t, frames[b].t]), gaps: holes, label: `${JOINT_NAMES[joint]} bend over time, ${side === 'L' ? 'left' : 'right'} (${src}). 0° = straight.` }) };
      const box = doc.createElement('div'); box.className = 'mv-trace'; box.innerHTML = trace.html; root.querySelector('.mv-stage').after(box); trace.el = box.querySelector('svg'); trace.cursor = box.querySelector('.mv-cursor');
      if (/squat/i.test(opts.movement || '') || opts.phases) {
        phases = squatPhases(series);
        const pr = ['phase', 'Reps and phases'];
        if (phases.reps.length) {
          addBtn('loop', 'Whole recording', true, { loop: '' }, pr);
          phases.reps.forEach(r => addBtn('loop', `Rep ${r.rep}`, false, { loop: `rep:${r.rep}` }, pr));
          for (const k of ['descent', 'bottom', 'ascent']) addBtn('loop', PHASE_WORDS[k], false, { loop: `phase:${k}` }, pr);
        } else row(...pr).insertAdjacentHTML('beforeend', `<p class="mv-why">Phases: ${esc(phases.reason)}</p>`);
      }
    }
  }
  // Time-indexed table of the angles (V300 audit, phase 5): always offered, closed; opened when 3D is not available.
  const tblHtml = anglesTable(frames, { breaks: frames.map(f => !!f.gapBefore), dtype, T0 });
  if (tblHtml) { alt = doc.createElement('details'); alt.className = 'mv-alt'; alt.innerHTML = `<summary>Angles over time as a table</summary><div class="mv-scroll" role="region" aria-label="Angles over time" tabindex="0">${tblHtml}</div>`; (root.querySelector('.mv-trace') || root.querySelector('.mv-stage')).after(alt); }
  if (opts.skeleton && !r3) noGl('3D drawing is not available on this device, so this is the flat drawing.' + (alt ? ' The angles are also listed as a table below.' : ''));
  // Selfie camera: the replay is shown mirrored, as the person saw themselves. Display only: left and right in every
  // number and sentence stay the body's own (the measurement never sees the mirror, tests/move-contract Q01).
  if (opts.mirrored != null) { const b = addBtn('mirror', 'Mirror view', mirrored); b.setAttribute('aria-label', 'Show the replay mirrored, as you saw yourself'); }
  root.classList.toggle('mv-mirrored', mirrored);
  const ctx = r3 ? null : cv.getContext?.('2d'), lab = root.querySelector('.mv-label'), tm = root.querySelector('.mv-time'), sc = root.querySelector('[data-act="scrub"]'), playBtn = root.querySelector('[data-act="play"]');
  const badge = root.querySelector('.mv-unsure'), vid = root.querySelector('.mv-video');
  const turnNote = doc.createElement('p'); turnNote.className = 'mv-turn muted small'; turnNote.setAttribute('aria-live', 'polite'); root.querySelector('.mv-note').before(turnNote);
  const camNow = () => {
    // Zoom aims at the selected region or the measured joint, not the body centre, so a zoomed knee stays in view.
    const rf = region === 'joint' && insp ? { target: sol.joints[insp.joint + insp.side], zoom: 2.4 } : regionFocus(sol, region);
    const aim = rf?.target || (insp && sol.joints[insp.joint + insp.side]) || (trace && sol.joints[trace.joint + trace.side]) || focusOf(sol), base = fit?.target || focusOf(sol);
    const k = rf ? 1 : Math.max(0, Math.min(1, (zoom - 1) / 0.8));
    const target = aim ? base.map((v, i) => v + (aim[i] - v) * k) : base;
    return cameraFor({ yaw, pitch, zoom: zoom * (rf?.zoom || 1), aspect: cv.width / cv.height, target, dist: fit?.dist || 3.9 });
  };
  let heldP = null; const heldPara = () => heldP || (heldP = (() => { const t = doc.createElement('p'); t.className = 'mv-held muted small'; t.setAttribute('aria-live', 'polite'); (root.querySelector('.mv-trace') || root.querySelector('.mv-stage')).after(t); return t; })());
  // Unrecorded stretches (V300 audit, phase 5): the earlier pose is not shown as the current movement. The picture,
  // paths, measurement line and comparison are hidden; a plain panel says so and offers to skip to the next recorded part.
  const gapBox = root.querySelector('.mv-gapnow'), gapText = gapBox.querySelector('.mv-gaptext'), skipBtn = gapBox.querySelector('[data-act="skipgap"]');
  const secs = t => `${((t - T0) / 1000).toFixed(2)} s`;
  let gapShown = null;
  const showGap = g => {
    root.classList.toggle('mv-gap-now', !!g); gapBox.hidden = !g;
    const key = g ? g.next : null; if (key === gapShown) return; gapShown = key; // announced once per gap, not every frame
    gapText.textContent = g ? `No movement was recorded for ${(g.ms / 1000).toFixed(2)} s, from ${secs(g.from)} to ${secs(g.to)}. Nothing is drawn or measured for this part.` : '';
    if (g) skipBtn.textContent = `Skip to the next recorded part (${secs(g.to)})`;
  };
  const tableRows = () => alt?.querySelectorAll('tbody tr[data-t]') || [];
  let curRow = null;
  const markRow = t => { let r = null; for (const x of tableRows()) { if (+x.dataset.t <= t) r = x; else break; } if (r === curRow) return; curRow?.removeAttribute('aria-current'); curRow = r; r?.setAttribute('aria-current', 'time'); };
  const draw = () => {
    const f = frames[clock.i]; if (!f) return;
    const g = clock.gap; showGap(g);
    if (g) {
      if (ovCtx) ovCtx.clearRect(0, 0, ovCtx.canvas.width, ovCtx.canvas.height);
      if (!r3 && ctx) { const gr = ctx.createLinearGradient?.(0, 0, 0, cv.height); if (gr) { gr.addColorStop(0, PALETTE.stage2); gr.addColorStop(1, PALETTE.stage); ctx.fillStyle = gr; } else ctx.fillStyle = PALETTE.stage; ctx.fillRect(0, 0, cv.width, cv.height); }
      if (heldP) heldP.hidden = true;
      if (insp?.on) { insp.drawn = null; insp.hiddenWhy = 'Not recorded at this moment, so no line is drawn.'; insp.text.textContent = insp.baseText + ' ' + insp.hiddenWhy; }
      badge.hidden = true; lab.textContent = 'No recording here' + (mirrored ? ' · Mirrored, as you saw yourself' : '');
      tm.textContent = elapsedWords(clock.t, T0, T1);
      sc.value = String(clock.duration ? Math.round((clock.t - T0) / clock.duration * 1000) : 0);
      if (trace) { const x = trace.X(clock.t); trace.cursor.setAttribute('x1', x); trace.cursor.setAttribute('x2', x); }
      markRow(-Infinity);
      if (vid && Number.isFinite(vid.duration || NaN)) { const want = (clock.t - T0) / 1000; if (Math.abs((vid.currentTime || 0) - want) > 0.04) try { vid.currentTime = want; } catch {} }
      playBtn.textContent = clock.playing ? 'Pause' : 'Play'; playBtn.setAttribute('aria-label', clock.playing ? 'Pause' : 'Play');
      opts.onFrame?.(clock.i, f, { gap: g });
      return;
    }
    let text; const bad = unsure.flags[clock.i];
    if (lost) text = 'The 3D view stopped';
    else if (r3) {
      sol = tl.at(clock.i); // chronological, never the last frame drawn
      const near = Math.abs(((yaw % 360) + 540) % 360 - 180) < 15; // within 15° of the recording camera
      text = opts.labelText || (near ? 'Recorded view' : 'Estimated view (one camera)');
      const cam = camNow();
      r3.draw(sol, cam, { isolate: null, layer: musc.loaded ? musc.layer : 'bones', muscleAlpha: musc.alpha,
        targets: musc.targets && musc.pick ? { main: musc.pick.main, also: musc.pick.also } : null, unsure: bad });
      if (ovCtx) ovCtx.clearRect(0, 0, ovCtx.canvas.width, ovCtx.canvas.height);
      if (insp?.on) drawMeasure(cam, f);
      if (paths?.on) drawPaths(cam);
      if (cmp?.on) drawCompare(cam);
      if (opts.heldLabel) { const hw = heldWords(sol), hp = heldPara(), lw = heldWords({ estimated: sol.lapsed }); hp.hidden = !hw.length; hp.textContent = hw.length ? `Held or not measured: ${hw.join(', ')}.${lw.length ? ` Not measured for longer than ${(HOLD_MS / 1000).toFixed(2)} s, so not held: ${lw.join(', ')}.` : ''}` : ''; } // under the picture, never over the body
      if (region) text += ` · Close-up: ${(region === 'joint' ? `${insp.side === 'L' ? 'left' : 'right'} ${INSPECT[insp.joint].name}` : REGIONS[region].name).toLowerCase()}`;
    } else if (!r3) {
      const view2 = { yawDeg: yaw, zoom, w: cv.width, h: cv.height }, px = project(f.px || [], view2);
      // Held bones come from the chronological pass for this view, never from the frame drawn last.
      if (!rigTl || rigKey !== `${yaw}|${zoom}`) { rigKey = `${yaw}|${zoom}`; rigTl = rigTimeline(frames, { fit: (q, prev) => fitRig(q, lengths, prev), project: i => project(frames[i].px || [], view2) }); }
      rig = rigTl.at(clock.i);
      text = viewLabel(recorded, view) + (yaw && view === recorded ? ' (turned)' : '');
      if (ctx) drawSkeleton(ctx, rig, px, { w: cv.width, h: cv.height, highlight: null, label: text });
    }
    if (bad) text += ' · Tracking unsure here';
    const gap = gapAt(clock.i); if (gap) text += ` · Gap: ${(gap / 1000).toFixed(2)} s not recorded just before this frame`;
    badge.hidden = !bad;
    if (mirrored) text += ' · Mirrored, as you saw yourself';
    lab.textContent = text; tm.textContent = elapsedWords(f.t, T0, T1);
    sc.value = String(clock.duration ? Math.round((f.t - T0) / clock.duration * 1000) : 0);
    if (trace) { const x = trace.X(f.t); trace.cursor.setAttribute('x1', x); trace.cursor.setAttribute('x2', x); }
    markRow(f.t);
    if (vid && Number.isFinite(vid.duration || NaN)) { const want = (f.t - T0) / 1000; if (Math.abs((vid.currentTime || 0) - want) > 0.04) try { vid.currentTime = want; } catch {} }
    playBtn.textContent = clock.playing ? 'Pause' : 'Play'; playBtn.setAttribute('aria-label', clock.playing ? 'Pause' : 'Play');
    opts.onFrame?.(clock.i, f, { gap: null });
  };
  // Frame pacing on the 3D skeleton: if playback runs slow, the next replay loads a lighter level (js/skeleton3d.js).
  const gaps = [];
  const pace = dt => { if (!r3 || !dt || slowSaved) return; gaps.push(dt); if (gaps.length > 60) gaps.shift(); if (slowFrames(gaps)) { const next = lighterLod(opts.skeleton.lod || 'high'); if (next) saveLod(next); r3.setPbr?.(false); slowSaved = true; } };
  let slowSaved = false;
  const loop = now => { if (dead) return; const dt = last ? now - last : 0; last = now; pace(dt); clock.tick(dt); draw(); raf = clock.playing ? (doc.defaultView.requestAnimationFrame(loop)) : 0; if (!clock.playing) last = 0; };
  const start = () => { clock.play(); last = 0; if (!raf) raf = doc.defaultView.requestAnimationFrame(loop); };
  const press = (sel, test) => root.querySelectorAll(sel).forEach(x => x.setAttribute('aria-pressed', String(test(x))));
  function setLoop(key) {
    loopSel = key || null; let range = null;
    if (loopSel?.startsWith('rep:')) { const r = phases.reps[+loopSel.slice(4) - 1]; range = r && [r.from, r.to]; }
    else if (loopSel?.startsWith('phase:')) { const ri = Math.max(0, repAt(phases.reps, clock.t)), r = phases.reps[ri]; range = r && r.phases[loopSel.slice(6)]; }
    clock.setLoop(range); if (range) clock.seekTime(range[0]);
    press('[data-act="loop"]', x => (x.dataset.loop || null) === loopSel);
    if (trace) { trace.el.querySelector('.mv-loop')?.setAttribute('hidden', ''); if (range) showLoop(range); }
  }
  function showLoop([a, b]) { const r = trace.el.querySelector('.mv-loop'); r.removeAttribute('hidden'); r.setAttribute('x', trace.X(a)); r.setAttribute('width', Math.max(2, trace.X(b) - trace.X(a))); }
  on(root, 'click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const a = b.dataset.act;
    if (a === 'play') { if (clock.playing) clock.pause(); else start(); }
    else if (a === 'back') clock.step(-1); else if (a === 'fwd') clock.step(1);
    else if (a === 'skipgap') { clock.skipGap(); draw(); playBtn.focus(); return; } // keyboard focus stays on the controls
    else if (a === 'zin') zoom = Math.min(4, zoom * 1.25); else if (a === 'zout') zoom = Math.max(0.5, zoom / 1.25);
    else if (a === 'turnl' || a === 'turnr') { yaw += (a === 'turnl' ? 15 : -15) * (mirrored ? -1 : 1); turned(); } // keyboard and screen-reader turning (brief §6)
    else if (a === 'reset') { zoom = 1; pitch = 8; yaw = r3 ? 0 : yawFor(view); }
    else if (b.dataset.speed) { clock.setSpeed(+b.dataset.speed); press('[data-speed]', x => +x.dataset.speed === clock.speed); }
    else if (b.dataset.view) setView(b.dataset.view);
    else if (a === 'layer' && musc) { setLayer(b.dataset.layer); return; }
    else if (a === 'targets' && musc) { musc.targets = !musc.targets; b.setAttribute('aria-pressed', String(musc.targets)); b.textContent = musc.targets ? 'Hide exercise targets' : 'Show exercise targets'; if (musc.targets && !musc.loaded) { setLayer('combined'); return; } note(); }
    else if (a === 'measure' && insp) { insp.on = !insp.on; b.setAttribute('aria-pressed', String(insp.on)); insp.text.hidden = !insp.on; }
    else if (a === 'region') { region = b.dataset.region || null; press('[data-act="region"]', x => (x.dataset.region || null) === region); }
    else if (a === 'mirror') { mirrored = !mirrored; b.setAttribute('aria-pressed', String(mirrored)); root.classList.toggle('mv-mirrored', mirrored); }
    else if (a === 'paths' && paths) { paths.on = !paths.on; b.setAttribute('aria-pressed', String(paths.on)); b.textContent = paths.on ? 'Hide paths' : 'Show paths'; if (paths.on && !paths.data) paths.data = jointPaths(opts.skeleton.manifest, frames, paths.keys, { poses: i => tl.at(i) }); legend(); }
    else if (a === 'compare' && cmp) { cmp.on = !cmp.on; b.setAttribute('aria-pressed', String(cmp.on)); cmpSol = null; legend(); }
    else if (a === 'loop' && phases) setLoop(b.dataset.loop);
    draw();
  });
  on(sc, 'input', () => { clock.pause(); clock.scrub(+sc.value / 1000); draw(); });
  root.querySelector('[data-act="seethrough"]') && on(root.querySelector('[data-act="seethrough"]'), 'input', e => { musc.alpha = 1 - (+e.target.value) / 100; if (musc.layer !== 'combined' && musc.loaded) setLayer('combined'); else draw(); });
  // Scrubbing the trace scrubs the replay (same clock).
  if (trace) {
    let tdrag = false; const at = e => { const r = trace.el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * trace.w; clock.pause(); clock.seekTime(trace.T(x)); draw(); };
    on(trace.el, 'pointerdown', e => { tdrag = true; trace.el.setPointerCapture?.(e.pointerId); at(e); });
    on(trace.el, 'pointermove', e => { if (tdrag) at(e); });
    ['pointerup', 'pointercancel'].forEach(ev => on(trace.el, ev, () => { tdrag = false; }));
  }
  // Orbit with one finger or the mouse; pinch (two fingers) or the wheel zooms towards the selected region or joint.
  const pts = new Map(); let pinch = null;
  on(cv, 'pointerdown', e => { pts.set(e.pointerId, [e.clientX, e.clientY]); cv.setPointerCapture?.(e.pointerId);
    if (pts.size === 2) { const [p, q] = [...pts.values()]; pinch = { d: Math.hypot(p[0] - q[0], p[1] - q[1]), zoom }; drag = null; } else drag = { x: e.clientX, y: e.clientY, yaw, pitch }; });
  on(cv, 'pointermove', e => {
    if (pts.has(e.pointerId)) pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pinch && pts.size === 2 && r3) { const [p, q] = [...pts.values()]; zoom = Math.max(0.5, Math.min(4, pinch.zoom * Math.hypot(p[0] - q[0], p[1] - q[1]) / Math.max(1, pinch.d))); draw(); return; }
    if (drag) { yaw = drag.yaw - (e.clientX - drag.x) * 0.5 * (mirrored ? -1 : 1); if (r3) pitch = Math.max(-10, Math.min(60, drag.pitch + (e.clientY - drag.y) * 0.3)); draw(); } });
  on(cv, 'wheel', e => { if (!r3) return; e.preventDefault(); zoom = Math.max(0.5, Math.min(4, zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1))); draw(); }, { passive: false });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => on(cv, ev, e => { pts.delete(e.pointerId); if (pts.size < 2) pinch = null; drag = null; }));
  on(root, 'keydown', e => { if (e.target?.matches?.('input')) return; if (e.key === 'ArrowRight') { clock.step(1); draw(); } else if (e.key === 'ArrowLeft') { clock.step(-1); draw(); } });
  // Spoken after a Turn button: how far the body is turned from the recording camera (the label is a live region).
  function turned() { const d = Math.round((((yaw % 360) + 540) % 360) - 180); turnNote.textContent = d ? `Turned ${Math.abs(d)}° ${d > 0 ? 'left' : 'right'} of the recording camera.` : 'Facing the recording camera.'; }
  function legend() {
    const t = (paths || cmp)?.legend; if (!t) return;
    const parts = [];
    if (paths?.on) parts.push('Pale lines: where each joint travelled during the recording. Gaps are parts that were held or not measured.');
    if (cmp?.on) parts.push(`Dashed outline: ${cmp.label || 'the earlier recording'}, matched by how far through the movement each one is, not by clock time.`);
    t.hidden = !parts.length; t.textContent = parts.join(' ');
  }
  // Thin neutral line along the measured bones, a small ring at the joint and the number OUTSIDE the silhouette.
  function drawMeasure(cam, f) {
    const g = overlay(), W = g.canvas.width, H = g.canvas.height, line = measureLine(sol, insp.joint, insp.side); if (!line) return;
    // The measured side only, and only when its own limb was seen in this frame: never a held or neutral limb, and
    // never the other (nearer) leg. The readout says why nothing is drawn (17 Dec 2026, brief §6).
    const unseen = INSPECT[insp.joint].segs(insp.side).filter(k => sol.estimated?.has(k) && !(k === 'pelvis' && dtype === 'angles'));
    const sideW = `${insp.side === 'L' ? 'Left' : 'Right'} ${INSPECT[insp.joint].name.toLowerCase()}`;
    if (unseen.length || (insp.perFrame && !Number.isFinite(f?.a?.[insp.joint + insp.side]))) { insp.drawn = null; insp.hiddenWhy = `${sideW} not seen at this moment, so no line is drawn.`; insp.text.textContent = insp.baseText + ' ' + insp.hiddenWhy; return; }
    if (insp.hiddenWhy) { insp.hiddenWhy = null; insp.text.textContent = insp.baseText; }
    const s = line.map(p => toScreen(cam.vp, p, W, H)); if (s.some(p => !p)) return;
    g.save(); g.lineWidth = 2; g.strokeStyle = MEASURE_INK; g.beginPath(); g.moveTo(...s[0]); g.lineTo(...s[1]); g.lineTo(...s[2]); g.stroke();
    g.beginPath(); g.arc(s[1][0], s[1][1], 5, 0, 2 * Math.PI); g.stroke();
    // label: beyond the body's outline on the side with more room, level with the joint
    const body = Object.values(sol.joints).concat([add3(sol.W.head, [0, 0.12, 0])]).map(p => toScreen(cam.vp, p, W, H)).filter(Boolean);
    const lx = Math.min(...body.map(p => p[0])) - 34, rx = Math.max(...body.map(p => p[0])) + 34;
    let label = insp.label;
    if (insp.perFrame) { const v = f?.a?.[insp.joint + insp.side]; label = Number.isFinite(v) ? bendLabel(insp.joint, { at: v, when: 'now' }) : `${JOINT_NAMES[insp.joint]} bend now: not measured`; }
    g.font = '600 22px system-ui, sans-serif'; const tw = g.measureText(label).width;
    // Outside the silhouette: beside the body on the side with room, else above the head or below the feet.
    const top = Math.min(...body.map(p => p[1])), bot = Math.max(...body.map(p => p[1]));
    let x, y, ax, ay;
    if (W - rx >= tw + 12 || lx >= tw + 12) { const right = W - rx >= lx; x = right ? rx : lx - tw; y = Math.max(40, Math.min(H - 30, s[1][1])); ax = right ? x - 6 : x + tw + 6; ay = y - 8; }
    else if (top >= 60) { x = (W - tw) / 2; y = Math.max(36, top - 24); ax = null; }
    else { x = (W - tw) / 2; y = Math.min(H - 12, bot + 50); ax = null; }
    x = Math.max(8, Math.min(W - tw - 8, x));
    if (ax != null) { g.strokeStyle = MEASURE_SOFT; g.lineWidth = 1.5; g.beginPath(); g.moveTo(s[1][0], s[1][1]); g.lineTo(ax, ay); g.stroke(); }
    g.fillStyle = 'rgba(14,16,20,0.78)'; g.fillRect(x - 6, y - 30, tw + 12, 36);
    g.fillStyle = '#ECE8DE';
    if (mirrored) { g.setTransform(-1, 0, 0, 1, W, 0); g.fillText(label, W - x - tw, y - 4); } else g.fillText(label, x, y - 4); // keep the words readable in a mirrored drawing
    g.restore(); insp.drawn = label;
  }
  function drawPaths(cam) {
    const g = overlay(), W = g.canvas.width, H = g.canvas.height;
    g.save(); g.lineWidth = 2.5; g.strokeStyle = 'rgba(214,222,232,0.7)';
    for (const k of paths.keys) {
      const pts2 = paths.data?.[k] || []; g.beginPath(); let pen = false;
      for (const q of pts2) { if (q?.gap) pen = false; const s = q && !q.est ? toScreen(cam.vp, q.p, W, H) : null; if (!s) { pen = false; continue; } if (pen) g.lineTo(...s); else { g.moveTo(...s); pen = true; } }
      g.stroke();
      const now = pts2[clock.i]; const s = now && !now.est ? toScreen(cam.vp, now.p, W, H) : null;
      if (s) { g.beginPath(); g.arc(s[0], s[1], 5, 0, 2 * Math.PI); g.fillStyle = 'rgb(236,232,222)'; g.fill(); }
    }
    g.restore();
  }
  function drawCompare(cam) {
    const j = matchFrame(frames, clock.i, cmp.frames); if (j < 0) return;
    cmp.tl ||= poseTimeline(opts.skeleton.manifest, cmp.frames, { solve: cmp.solve || solve, scale: prop?.scale });
    cmpSol = cmp.tl.at(j); // the earlier recording resolved in its own order too
    const g = overlay(), W = g.canvas.width, H = g.canvas.height;
    g.save(); g.setLineDash([10, 8]); g.lineWidth = 3; g.strokeStyle = 'rgba(237,230,214,0.75)';
    for (const [a, b] of STICK) { const pa = cmpSol.joints[a], pb = cmpSol.joints[b]; const sa = pa && toScreen(cam.vp, pa, W, H), sb = pb && toScreen(cam.vp, pb, W, H); if (!sa || !sb) continue; g.beginPath(); g.moveTo(...sa); g.lineTo(...sb); g.stroke(); }
    g.restore();
  }
  function note() {
    if (!musc) return;
    const bits = [];
    if (musc.failed) bits.push('The muscles could not load. The skeleton still works.');
    else if (musc.loading) bits.push('Loading muscles…');
    else if (musc.loaded && musc.layer !== 'bones') bits.push(`Muscles: ${musc.count} reference muscles over the bones, in neutral colours (not every muscle is in the model yet). Not measured from your movement.`);
    if (musc.targets && musc.pick) bits.push('Legend: brighter red = ' + muscleNote(musc.pick).replace(/^Main: /, 'main target: ').replace('. Also:', '; deep red = also:') + ' Muted = other muscles.');
    musc.text.hidden = !bits.length; musc.text.textContent = bits.join(' ');
    const cr = root.querySelector('.mv-credit-what'); if (cr) cr.textContent = musc.loaded ? 'Bones and muscles' : 'Bones';
  }
  async function setLayer(k) {
    musc.layer = k; press('[data-act="layer"]', x => x.dataset.layer === k);
    if (k !== 'bones' && !musc.loaded && !musc.loading) await loadMusc(); else { note(); draw(); }
  }
  async function loadMusc() {
    musc.loading = true; musc.failed = false; note();
    try {
      const glb = await (opts.loadMuscles || (lod => loadMuscles({ lod, parse: parseGLB })))(opts.skeleton?.lod || 'high');
      if (dead) return; // the viewer was closed while the muscles were loading
      musc.count = r3.addMuscles(glb); if (!musc.count) throw new Error('no muscle meshes');
      musc.loaded = true;
    } catch { if (dead) return; musc.failed = true; musc.layer = 'bones'; press('[data-act="layer"]', x => x.dataset.layer === 'bones'); }
    musc.loading = false; note(); draw();
  }
  // 3D: the recording camera is yaw 0; front / side / rear / oblique are worked out from which way the body faces.
  const yaw3 = v => (v === 'front' ? face : v === 'side' ? face - 90 : v === 'oblique' ? face - 45 : face + 180);
  function setView(v) { view = v; yaw = r3 ? (v === recorded ? 0 : yaw3(v)) : yawFor(v); press('[data-view]', x => x.dataset.view === v); draw(); }
  if (r3 && opts.startView) setView(opts.startView); else draw(); // startView: e.g. side-on for a server replay
  // Muscles by default on capable hardware (not on the lightest level, which is for weak phones).
  if (musc) { if (opts.muscleLayer === 'bones' || (opts.skeleton?.lod === 'low' && !opts.muscleLayer)) setLayer('bones'); else musc.ready = setLayer(opts.muscleLayer || 'combined'); }
  if (opts.autoplay && !opts.reduceMotion) start(); // reduced motion: the person presses Play
  root.__mvDestroy = destroy;
  return { clock, setView, draw, get view() { return view; }, get is3d() { return !!r3; }, get proportions() { return prop; }, get region() { return region; }, get mirrored() { return mirrored; },
    get paths() { return paths && { on: paths.on, keys: paths.keys }; }, get compare() { return cmp && { on: cmp.on }; },
    get muscles() { return musc && { layer: musc.layer, loaded: musc.loaded, failed: !!musc.failed, alpha: musc.alpha, targets: musc.targets, count: musc.count || 0, groups: musc.pick?.groups || null, ready: musc.ready }; },
    get measure() { return insp && { on: insp.on, joint: insp.joint, side: insp.side, label: insp.label, drawn: insp.drawn || null, hiddenWhy: insp.hiddenWhy || null }; },
    get yaw() { return yaw; }, poseAt: i => (tl ? tl.at(i) : null),
    get trace() { return trace && { joint: trace.joint, side: trace.side, values: trace.series.map(p => p.v) }; }, get phases() { return phases; }, get loop() { return loopSel; },
    get dataType() { return dtype; }, get unsure() { return unsure; }, get zoom() { return zoom; }, get fit() { return fit; }, camera: () => (r3 && sol ? camNow() : null),
    setLayer: k => (musc ? setLayer(k) : null), setLoop: k => { if (phases) { setLoop(k); draw(); } },
    setOrbit(y, p) { yaw = y; if (p != null) pitch = p; draw(); }, setZoom(z) { zoom = z; draw(); }, destroy };
  function destroy() {
    if (dead) return; dead = true;
    if (raf) doc.defaultView.cancelAnimationFrame(raf); raf = 0; clock.pause?.();
    ac.abort();
    const v = root.querySelector('.mv-video'); if (v) { try { v.pause(); v.removeAttribute('src'); v.load(); } catch {} }
    try { r3?.destroy?.(); } catch {}
    root.innerHTML = ''; root.classList.remove('mv-viewer', 'mv-3d', 'mv-mirrored');
    if (root.__mvDestroy === destroy) delete root.__mvDestroy;
  }
}
const add3 = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

/** Small linked angle trace (SVG): the series, greyed "tracking unsure" spans, gaps for unmeasured frames, a cursor. */
// 18 Dec 2026 (V300 audit, phase 5): gaps ([[t0, t1]], unrecorded stretches) are shaded and labelled "Not recorded",
// and the line never crosses them.
export function traceSvg(series, { unsure = [], gaps = [], label = 'Angle over time', w = 600, h = 96 } = {}) {
  const t0 = series[0].t, t1 = series.at(-1).t, vals = series.map(p => p.v).filter(v => v != null), lo = Math.min(0, ...vals), hi = Math.max(...vals, lo + 10);
  const X = t => (8 + (t - t0) / Math.max(1, t1 - t0) * (w - 16)).toFixed(1), Y = v => (h - 14 - (v - lo) / (hi - lo) * (h - 26)).toFixed(1);
  const T = x => t0 + Math.max(0, Math.min(1, (x - 8) / (w - 16))) * (t1 - t0);
  let d = '', pen = false; for (const p of series) { if (p.gap) pen = false; if (p.v == null) { pen = false; continue; } d += `${pen ? 'L' : 'M'}${X(p.t)},${Y(p.v)}`; pen = true; }
  const html = `<svg class="mv-curve mv-tracesvg" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label)}${gaps.length ? ` ${gaps.length} part${gaps.length > 1 ? 's were' : ' was'} not recorded and ${gaps.length > 1 ? 'are' : 'is'} left blank.` : ''} Drag along it to move the replay.">
    <rect class="mv-loop" y="2" height="${h - 14}" x="0" width="0" hidden/>
    ${unsure.map(([a, b]) => `<rect class="mv-unsure-span" x="${X(a)}" y="2" width="${Math.max(3, X(b) - X(a))}" height="${h - 14}"><title>Tracking unsure here</title></rect>`).join('')}
    ${gaps.map(([a, b]) => `<rect class="mv-gap" x="${X(a)}" y="2" width="${Math.max(3, X(b) - X(a))}" height="${h - 14}"><title>Not recorded</title></rect>`).join('')}
    <path class="mv-line-path" d="${d}"/><line class="mv-cursor" x1="8" x2="8" y1="2" y2="${h - 12}"/>
    <text x="10" y="${h - 2}">${esc(label)}</text><text x="${w - 8}" y="12" text-anchor="end">${Math.round(hi)}°</text></svg>`;
  return { html, X: t => +X(t), T, w };
}

/* ------------------------------ Cards ------------------------------ */
/** Rest-timer review: one line, Watch replay / Continue. Never blocks the rest timer. */
export const setReviewCard = (review, picks = []) => `<section class="mv-card" aria-label="Set review">
  <p class="mv-line">${esc(review.text)}</p>
  ${picks.length ? `<div class="mv-actions">${picks.map(p => `<button type="button" data-replay="${p.rep}">Watch ${esc(p.why)} rep</button>`).join('')}<button type="button" data-act="continue">Continue</button></div>` : ''}
</section>`;

/** Plan-change preview: before and after, the reasons, and Accept / Keep original / Edit (then Undo once accepted). */
export function planPreviewCard(p, { accepted = false } = {}) {
  if (!p) return '';
  if (p.kind === 'ask') return `<section class="mv-card" aria-label="One question"><p class="mv-line">${esc(p.question)}</p><div class="mv-actions">${p.options.map(o => `<button type="button" data-answer="${esc(o)}">${esc(o)}</button>`).join('')}</div></section>`;
  const fmt = x => `${x.kg} kg × ${x.reps}`;
  return `<section class="mv-card" aria-label="Suggested change">
  <h3 class="mv-h">${accepted ? 'Changed for the next set' : 'Suggested for the next set'}</h3>
  <dl class="mv-diff"><dt>Planned</dt><dd>${esc(fmt(p.from))}</dd><dt>${accepted ? 'Now' : 'Suggested'}</dt><dd>${esc(fmt(p.to))}</dd></dl>
  ${p.why?.length ? `<p class="mv-why">Why: ${esc(p.why.join(', '))}.</p>` : ''}
  <div class="mv-actions">${accepted ? '<button type="button" data-plan="undo">Undo</button>' : '<button type="button" data-plan="accept">Accept</button><button type="button" data-plan="keep" class="mv-default">Keep original</button><button type="button" data-plan="edit">Edit</button>'}</div>
</section>`;
}

/**
 * Rehab results. checks: [{ name, side, status: 'checked'|'not-checked', words (plain result), reason? , retry? }]
 * next: string, recheckOn: string (date words). Never shows a tear, damage or a prediction.
 */
export const rehabResultsCard = ({ checks = [], next = '', recheckOn = '' }) => `<section class="mv-card" aria-label="Your check">
  <h3 class="mv-h">What could we check?</h3>
  <ul class="mv-list">${checks.map(c => `<li class="${c.status === 'checked' ? '' : 'mv-missing'}"><b>${esc(c.name)}${c.side ? ` (${esc(c.side)})` : ''}:</b> ${c.status === 'checked' ? esc(c.words) : `Not checked. ${esc(c.reason || '')}`}${c.view3d ? ` <button type="button" data-view3d="${esc(c.view3d)}" aria-expanded="false">View in 3D</button><div class="mv-r3d" data-r3d="${esc(c.view3d)}" hidden></div>` : ''}${c.retry ? ` <button type="button" data-retry="${esc(c.retry)}">Try again</button> <button type="button" data-skip="${esc(c.retry)}">Skip this check</button>` : ''}</li>`).join('')}</ul>
  <h3 class="mv-h">What's my next step?</h3><p>${esc(next)}</p>
  <h3 class="mv-h">When do I check again?</h3><p>${esc(recheckOn)}</p>
</section>`;

/**
 * The results page data from a real rehab movement check. results: S.rehab.intake.results; findings: screenFindings();
 * names: { testId: display name }. A skipped test is "Not checked" with its reason and Try again; a measured one shows
 * the finding written for it (or "Recorded. This is your starting point."). Nothing is invented for a missing test.
 */
export function rehabResultsData({ results = [], findings = [], names = {}, now = Date.now(), recheckDays = 7, has3d = [] } = {}) {
  const sideW = s => (s === 'L' ? 'left' : s === 'R' ? 'right' : '');
  const checks = results.map(r => {
    const name = names[r.test] || r.test, side = sideW(r.side);
    if (r.skipped) return { name, side, status: 'not-checked', reason: r.reason === 'pain' ? 'Too painful to do today.' : 'You couldn’t get into position.', retry: `${r.test}|${r.side || ''}` };
    const f = findings.find(x => x.test === r.test && !x.skipped && (x.side ? x.side === r.side : true));
    const key = `${r.test}|${r.side || ''}`;
    return { name, side, status: 'checked', words: f?.text || 'Recorded. This is your starting point.', ...(has3d.includes(key) ? { view3d: key } : {}) };
  });
  const missed = checks.some(c => c.status !== 'checked');
  const when = new Date(now + recheckDays * 864e5).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  return { checks, next: missed ? 'Your plan is next. It starts gently where we could not check.' : 'Your plan is next, set from these checks.', recheckOn: `${when}, at your weekly check-in.` };
}

/**
 * The joint to measure in the 3D replay of one rehab camera check, and the words for it. Shows the number the check
 * already measured (rec.value, from js/rom.js); it measures nothing itself. One wording everywhere (17 Dec 2026, QK
 * master brief rev 3): bend from straight, "Knee bend: about 112° (0° = straight)". lo/hi stay the joint's own angle
 * (180° = straight) for the viewer. Off until the person asks (no measurement drawn by default). null for checks the
 * 3D view can't place (shoulder, ankle, trunk, counts): those still get the plain replay.
 *
 * 17 Dec 2026 (brief §6): the record is checked BEFORE any number conversion, and nothing is drawn unless all of these
 * hold: a real angle (a number, finite, 0° to 180°; a genuine 0° is kept; null, '', spaces, true/false, numeric text,
 * NaN and Infinity are refused), a test this view can place, units in degrees, a recording-quality level that is not
 * poor (rec.level, or the 0–100 rec.quality score), a camera recording (rec.method 'camera' and ctx.frames, at least
 * two frames). A side that is not 'L' or 'R' is not guessed: the viewer withholds the line and says why.
 */
export const ROM_INSPECT_TESTS = Object.freeze(['kneeFlexion', 'kneeExtension', 'hipFlexion']);
export function romInspectWhy(test, rec, { frames = null } = {}) {
  if (!ROM_INSPECT_TESTS.includes(test)) return 'not a joint this view can place';
  if (!rec || typeof rec !== 'object') return 'no record';
  const raw = rec.value; // checked as it was stored, before any conversion
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return 'no measured angle';
  if (raw < 0 || raw > 180) return 'angle out of range';
  if (rec.test != null && rec.test !== test) return 'record is for a different test';
  if (!(rec.units === 'deg' || (typeof rec.units === 'string' && rec.units.startsWith('°')))) return 'units not in degrees'; // '°', '° short of straight'
  const q = typeof rec.level === 'string' ? rec.level : typeof rec.quality === 'number' && Number.isFinite(rec.quality) ? (rec.quality >= 80 ? 'good' : rec.quality >= 50 ? 'fair' : 'poor') : null;
  if (q !== 'good' && q !== 'fair') return q === 'poor' ? 'recording quality too low' : 'recording quality unknown';
  if (rec.method !== 'camera') return 'not a camera recording';
  if (!Array.isArray(frames) || frames.length < 2) return 'no recording to draw on';
  return null;
}
export function romInspect(test, rec, ctx = {}) {
  if (romInspectWhy(test, rec, ctx)) return null;
  const v = rec.value, side = rec.side === 'L' || rec.side === 'R' ? rec.side : undefined;
  const tail = ' Camera angles are estimates, not clinical measurements. The body shows this moment.';
  const at = (joint, label, text) => ({ joint, side, requireSide: true, lo: 180 - v, hi: 180, about: true, label, text: text + tail });
  if (test === 'kneeFlexion') return at('knee', bendLabel('knee', { at: v, about: true }), `${bendLabel('knee', { at: v, about: true, when: 'this check' })}, at its deepest.`);
  if (test === 'kneeExtension') return at('knee', bendLabel('knee', { at: v, about: true }), `${bendLabel('knee', { at: v, about: true, when: 'at its straightest' })} this check: that much short of straight.`);
  if (test === 'hipFlexion') return at('hip', bendLabel('hip', { at: v, about: true }), `${bendLabel('hip', { at: v, about: true, when: 'this check' })}, measured from the trunk line.`);
  return null;
}

/**
 * The athlete's receipt in the real Performance Lab screen, built from athleteView() (approved versions only).
 * athletePayload (js/pair-session.js) decides what may be shown: only athlete lines for this athlete, no degrees.
 * Each finding gives its sentence and why it matters; a line with a raw angle is dropped by the payload, not reworded.
 */
export function athleteReceiptHtml({ view, me, payload, reviewing, now = Date.now() }) {
  if (!me) return '';
  const day = t => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
  let out = view?.waiting ? athleteReceiptCard({ status: reviewing }) : '';
  const latest = view?.reports?.[0];
  if (latest) {
    const lines = latest.findings.flatMap(f => [f.text, f.matters].filter(Boolean)).map(text => ({ audience: 'athlete', text }));
    const pl = payload({ id: latest.testId, athleteId: latest.athleteId, status: 'delivered' }, { assessmentId: latest.testId, lines }, { viewer: { athleteId: me.id } });
    if (pl.status === 'ready' && !pl.lines.length) pl.lines.push('Your coach’s notes and drills are below.');
    out += athleteReceiptCard(pl, { retest: latest.retestAt ? (latest.retestAt <= now ? `Due now (${day(latest.retestAt)})` : day(latest.retestAt)) : '' });
  }
  return out;
}

/** What the athlete gets. Before approval only the status; after, plain lines from the redacted payload. */
export const athleteReceiptCard = (payload, { retest = '', coachMessage = '' } = {}) => payload.status !== 'ready'
  ? `<section class="mv-card" aria-label="Your assessment"><p class="mv-line">${esc(payload.status)}</p></section>`
  : `<section class="mv-card" aria-label="Your assessment"><h3 class="mv-h">Your assessment</h3>
  <ul class="mv-list">${payload.lines.map(l => `<li>${esc(l)}</li>`).join('')}</ul>
  ${coachMessage ? `<p><b>From your coach:</b> ${esc(coachMessage)}</p>` : ''}${retest ? `<p><b>Next check:</b> ${esc(retest)}</p>` : ''}</section>`;

const STATUS_WORDS = { 'ready-for-review': 'Awaiting review', 'needs-retake': 'Needs a new recording', processing: 'Processing', queued: 'Queued', uploading: 'Uploading', failed: 'Failed: try again', approved: 'Approved', delivered: 'Sent to athlete', restricted: 'Clinical restriction' };
const NEXT = { 'ready-for-review': 'Review', 'needs-retake': 'Request retake', failed: 'Retry', approved: 'Send', restricted: 'Read restriction' };
/** Squad queue. rows: [{ id, athlete, team, position, test, date, status, quality ('complete'|'partial'|'missing'), retestDue }] */
// Wrapped in its own sideways-scrolling box (18 Dec 2026): the table is wider than a phone, and unwrapped it widened the
// whole coach page and the preview page (pushing the replay trace off screen).
export const coachQueueTable = rows => `<div class="mv-scroll" role="region" aria-label="Squad assessments, scrolls sideways" tabindex="0"><table class="mv-table"><caption>Squad assessments</caption>
  <thead><tr><th scope="col">Athlete</th><th scope="col">Team · position</th><th scope="col">Test</th><th scope="col">Date</th><th scope="col">Status</th><th scope="col">Data</th><th scope="col">Retest due</th><th scope="col">Next</th></tr></thead>
  <tbody>${rows.map(r => `<tr data-id="${esc(r.id)}"><td>${esc(r.athlete)}</td><td>${esc(r.team)} · ${esc(r.position)}</td><td>${esc(r.test)}</td><td>${esc(r.date)}</td><td>${esc(STATUS_WORDS[r.status] || r.status)}</td><td>${esc({ complete: 'Complete', partial: 'Partial: some measures withheld', missing: 'Missing' }[r.quality] || r.quality)}</td><td>${esc(r.retestDue || '–')}</td><td>${NEXT[r.status] ? `<button type="button" data-next="${esc(r.id)}">${NEXT[r.status]}</button>` : ''}</td></tr>`).join('')}</tbody></table></div>`;

/**
 * An angle-time curve as SVG. series: [{ t (ms), v (deg or null) }]. Gaps (null) are drawn as gaps and shaded, never
 * joined. baseline: optional same-protocol earlier series, dashed. events: [{ name, t, confidence }].
 */
export function angleCurve(series, { baseline = null, events = [], label = 'Angle', unit = '°', w = 520, h = 180 } = {}) {
  const all = [...series, ...(baseline || [])].filter(p => p.v != null);
  if (!all.length) return `<p class="mv-missing">No ${esc(label.toLowerCase())} could be measured in this recording.</p>`;
  const t0 = series[0].t, t1 = series[series.length - 1].t, lo = Math.min(...all.map(p => p.v)), hi = Math.max(...all.map(p => p.v));
  const X = t => 40 + (t - t0) / Math.max(1, t1 - t0) * (w - 50), Y = v => h - 24 - (v - lo) / Math.max(1, hi - lo) * (h - 40);
  const path = s => { let d = '', pen = false; for (const p of s) { if (p.v == null) { pen = false; continue; } d += `${pen ? 'L' : 'M'}${X(p.t).toFixed(1)},${Y(p.v).toFixed(1)}`; pen = true; } return d; };
  const gaps = []; let g0 = null; for (const p of series) { if (p.v == null && g0 == null) g0 = p.t; if (p.v != null && g0 != null) { gaps.push([g0, p.t]); g0 = null; } } if (g0 != null) gaps.push([g0, t1]);
  return `<svg class="mv-curve" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label)} over time${gaps.length ? `, ${gaps.length} part${gaps.length > 1 ? 's' : ''} not measured` : ''}">
  ${gaps.map(([a, b]) => `<rect class="mv-gap" x="${X(a)}" y="8" width="${Math.max(2, X(b) - X(a))}" height="${h - 32}"><title>Not measured</title></rect>`).join('')}
  ${baseline ? `<path class="mv-base" d="${path(baseline)}"/>` : ''}<path class="mv-line-path" d="${path(series)}"/>
  ${events.filter(e => e.t != null).map(e => `<g class="mv-ev ${e.confidence === 'ambiguous' ? 'mv-amb' : ''}" data-t="${e.t}"><line x1="${X(e.t)}" x2="${X(e.t)}" y1="8" y2="${h - 24}"/><text x="${X(e.t) + 3}" y="18">${esc(e.name)}${e.confidence === 'ambiguous' ? ' ?' : ''}</text></g>`).join('')}
  <text x="4" y="${Y(hi) + 4}">${Math.round(hi)}${unit}</text><text x="4" y="${Y(lo) + 4}">${Math.round(lo)}${unit}</text></svg>`;
}

const EV_WORDS = { approach: 'Approach', penultimate: 'Second-last step', plant: 'Plant', maxKneeBend: 'Deepest knee bend', redirection: 'Turn', pushOff: 'Push-off', exit: 'Exit' };
/** Coach workspace for one assessment: findings that jump to their instant, inspect-turn events, quality gates. */
export const coachWorkspace = ({ athlete, test, findings = [], events = [], gates = [], cannot = [] }) => `<section class="mv-card" aria-label="Assessment workspace">
  <h3 class="mv-h">${esc(athlete)} · ${esc(test)}</h3>
  ${gates.length ? `<p class="mv-why">Withheld: ${gates.map(g => `${esc(g.key)} (${esc(g.reason)})`).join('; ')}.</p>` : ''}
  <h4 class="mv-h4">Findings</h4><ul class="mv-list">${findings.map(f => `<li>${esc(f.text)} <button type="button" data-jump="${f.t}">Show at ${(f.t / 1000).toFixed(2)} s</button> <span class="mv-q">Quality: ${esc(f.quality)}</span></li>`).join('') || '<li>No findings beyond what is listed as withheld.</li>'}</ul>
  ${events.length ? `<h4 class="mv-h4">Inspect turn</h4><ol class="mv-list">${events.map(e => `<li>${esc(EV_WORDS[e.name] || e.name)}: ${e.t == null ? 'not detected' : `${(e.t / 1000).toFixed(2)} s, ${e.side === 'L' ? 'left' : e.side === 'R' ? 'right' : 'side unknown'}${e.confidence === 'ambiguous' ? ' — unclear, please check' : ''}${e.provenance === 'manual' ? ' (corrected by coach)' : ''}`}${e.t != null ? ` <button type="button" data-jump="${e.t}">Show</button>` : ''} <button type="button" data-correct="${esc(e.name)}">Correct</button></li>`).join('')}</ol>` : ''}
  ${cannot.length ? `<h4 class="mv-h4">What this cannot tell us</h4><ul class="mv-list">${cannot.map(c => `<li>${esc(c)}</li>`).join('')}</ul>` : ''}
  <div class="mv-actions"><button type="button" data-coach="draft">Save draft</button><button type="button" data-coach="approve-some">Approve selected changes</button><button type="button" data-coach="apply">Approve and apply</button><button type="button" data-coach="report-only">Send report only</button><button type="button" data-coach="retake">Request retake</button><button type="button" data-coach="refer">Refer for professional review</button></div>
</section>`;
