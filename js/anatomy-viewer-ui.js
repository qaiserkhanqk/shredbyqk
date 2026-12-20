// The shared anatomy viewer sheet (Connected coaching brief §6, 17 Dec 2026). Opened from inside a feature (an exercise
// in Daily Gym, the active rehab plan), never from a tab of its own. Loaded with import() only when someone opens it,
// so start-up is unchanged. Display only: it reads the bundled BodyParts3D model and the person's logged sets for
// "My progress"; it writes nothing and feeds no measurement, score, plan or rule (tests/anatomy-isolation.test.mjs).
//
// Draws with the existing renderer (js/skeleton3d.js createRenderer) on a still reference pose. Only redraws when
// something changes (no animation loop), and gives the GPU back on close (destroy → loseContext).
import { createRenderer, loadSkeleton, solveFromAngles, cameraFor, toScreen, deviceLod, parseGLB, ATTRIBUTION } from './skeleton3d.js';
import { loadMuscles } from './muscles3d.js';
import { ensureCss, esc } from './move-ui.js';
import { structures, search, openFor, infoFor, pick, samples, applyMat, KINDS, REVIEW } from './anatomy-viewer.js';
import { ORGAN_FLAGS, ORGAN_ASSETS, canShow, RESULT_LINKS, savedOrganResults } from './organs.js';
import { loadOrgans, organOf } from './organs3d.js';
import { guideFor, planChipFor, planMessage, SOURCES as GUT_SOURCES } from './gutguide.js';
const REGION_ORDER = ['head and neck', 'shoulder girdle', 'trunk', 'upper arm', 'forearm', 'hand', 'pelvis and hip', 'thigh', 'lower leg', 'foot'];

const TAP_PX = 8;          // [J] a pointer that moves less than this between down and up is a tap, not a drag
const ZOOM = [0.8, 4];     // [J] zoom limits (framing only)
const ZOOM_LARGE = [0.8, 7]; // [J] the larger viewer lets you go closer, for small parts such as the menisci
const PITCH = [-40, 70];   // [J] orbit limits so the body never flips upside down

/**
 * Open the viewer. ctx: as openFor (js/anatomy-viewer.js). opts: { doc, S, lib, fetchFn, onClose, flags }. Returns { close }.
 * flags: js/organs.js ORGAN_FLAGS (organViews is OFF). Only with organViews on, and only for organs marked available, is
 * there an Organs button and is the organ file fetched; otherwise the sheet is exactly as before the organ layer.
 */
export function openAnatomy(ctx, { doc = globalThis.document, S = {}, lib = {}, fetchFn = globalThis.fetch, onClose, flags = ORGAN_FLAGS, onGut = null, onPlan = null, large = false, reduced = !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches } = {}) {
  ensureCss(doc);
  doc.querySelector('.av-sheet')?.__avClose?.();
  const start = openFor(ctx), list = structures();
  const organList = Object.keys(ORGAN_ASSETS).filter(o => o !== 'muscle' && canShow(o, flags)), organsOn = organList.length > 0;
  // 18 Dec 2026: organs are parts you can select (tap or list), each with what it does and, for the gut, which foods help.
  const organItems = organList.map(o => ({ id: 'organ:' + o, name: ORGAN_ASSETS[o].name, layer: 'organ', region: 'organs', organ: o }));
  const gut = ctx.feature === 'gut' && organsOn;
  if (gut) Object.assign(start, { title: 'Your gut', layer: 'combined', focus: 'W:lumbar', zoom: 2.1, targets: null, isolate: null, select: organList.includes(ctx.organ) ? 'organ:' + ctx.organ : null, note: 'Reference anatomy, not a picture of your organs.' });
  const st = { layer: start.layer, alpha: 1, sel: start.select, isolate: !!start.isolate, yaw: 0, pitch: 8, zoom: start.zoom || 1, pan: [0, 0], q: '', organs: gut };
  let focusAt = null, startFocus = null; // the joint the camera looks at (rehab), set once the pose is solved
  const ac = new AbortController(), on = (el, ev, fn, o = {}) => el.addEventListener(ev, fn, { ...o, signal: ac.signal });
  const back = doc.activeElement;
  const el = doc.createElement('div');
  el.className = 'av-sheet' + (large ? ' av-large' : ''); el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'avTitle');
  // What the selected part does (and, for the gut, foods that help with "Add to my plan"). In the larger viewer it sits
  // above the folded tools, never inside them, so it is visible as soon as a part is selected (18 Dec 2026 fix).
  const info = '<p class="av-turn muted small" aria-live="polite"></p><section class="av-info" aria-live="polite"></section>';
  el.innerHTML = `
    <div class="av-head"><div><span class="av-kind">${esc(KINDS[start.kind])}</span><h2 id="avTitle">${esc(start.title)}</h2></div>
      <button type="button" class="av-close" data-av="close" aria-label="Close the anatomy viewer">Close</button></div>
    <div class="av-stage"><canvas class="av-canvas" width="720" height="900" role="img" aria-label="3D reference anatomy. Drag to turn, pinch or scroll to zoom, two fingers or Shift-drag to move, tap a part to select it. With the keyboard: arrow keys turn and tilt, plus and minus zoom."></canvas>
      <p class="av-fallback" role="status" hidden></p>${large ? '<span class="av-label" aria-hidden="true" hidden></span>' : ''}</div>
    ${large ? `<div class="av-row av-views" role="group" aria-label="Viewpoint">${VIEWS.map(([k, w]) => `<button type="button" data-av="view" data-view="${k}" aria-pressed="${k === 'front'}">${w}</button>`).join('')}
      <button type="button" data-av="full" aria-pressed="false">Full screen</button><button type="button" data-av="report" aria-pressed="false">Report view</button></div>
    ${info}<details class="av-tools"><summary>Layers, zoom and search</summary>` : ''}
    <div class="av-row" role="group" aria-label="Layers">
      ${[['combined', 'Both'], ['muscles', 'Muscles'], ['bones', 'Bones']].map(([k, w]) => `<button type="button" data-av="layer" data-layer="${k}" aria-pressed="${st.layer === k}">${w}</button>`).join('')}
      ${organsOn ? `<button type="button" data-av="organs" aria-pressed="${gut}">Organs</button>` : ''}
      <label class="av-see">See-through <input type="range" min="0" max="85" value="0" data-av="see" aria-label="Make the muscles see-through to show the bones"></label></div>
    <div class="av-row" role="group" aria-label="View">
      <button type="button" data-av="isolate" aria-pressed="${st.isolate}">Show only the selected part</button>
      <button type="button" data-av="zin" aria-label="Zoom in">Zoom +</button><button type="button" data-av="zout" aria-label="Zoom out">Zoom −</button>
      <button type="button" data-av="turnl" aria-label="Turn the model 15 degrees to the left">Turn ◀</button><button type="button" data-av="turnr" aria-label="Turn the model 15 degrees to the right">Turn ▶</button>
      <button type="button" data-av="reset">Reset view</button></div>
    ${large ? '' : info}
    <label class="av-search">${organsOn ? 'Find a muscle, bone or organ' : 'Find a muscle or bone'} <input type="search" data-av="q" autocomplete="off" placeholder="e.g. glutes, knee, deltoid"></label>
    <ul class="av-list" aria-label="Parts you can select"></ul>${large ? '</details>' : ''}
    <p class="av-note">${esc(start.note)} ${large ? 'Double-tap a part to show it on its own. ' : ''}Cross-sections and cut-away slices are not available in this viewer. ${esc(REVIEW.note)}</p>
    ${organsOn ? `<p class="av-note av-organ-note"${gut ? '' : ' hidden'}>Organs: ${esc(organList.map(o => ORGAN_ASSETS[o].name.toLowerCase()).join(', '))}. Reference anatomy, not a picture of your organs; the muscles turn see-through so the organs show. Tap an organ to see what it does.</p>` : ''}
    <p class="av-credit">${esc(ATTRIBUTION)}</p>`;
  doc.body.appendChild(el);
  const $ = s => el.querySelector(s), cv = $('.av-canvas'), fb = $('.av-fallback');
  let r3 = null, sk = null, mglb = null, sol = null, raf = 0, dead = false;
  const centres = {}; // structure id → { pts: rest-space sample points, mat }
  // Larger viewer: the canvas fills its box (about three quarters of the height), so its pixel size follows the box and the
  // camera's aspect follows the canvas. Capped at 2x device pixels to spare the GPU on small phones.
  const fit = () => { if (!large || !cv.clientWidth) return; const k = Math.min(2, globalThis.devicePixelRatio || 1), w = Math.round(cv.clientWidth * k), h = Math.round(cv.clientHeight * k); if (w && h && (w !== cv.width || h !== cv.height)) { cv.width = w; cv.height = h; draw(); } };
  const ro = large && globalThis.ResizeObserver ? new ResizeObserver(fit) : null; ro?.observe(cv);
  const fallback = text => { fb.hidden = false; fb.textContent = text; cv.hidden = true; };

  function draw() {
    if (raf || dead) return;
    raf = globalThis.requestAnimationFrame(() => {
      raf = 0; if (!r3 || !sol || dead) return;
      const cam = camera(), sel = list.find(s => s.id === st.sel);
      const muscleSel = sel?.layer === 'muscle' ? sel.id : null, boneSel = sel?.layer === 'bone' ? sel.id : null;
      // The exercise's group stays lit until the person picks another part; the opening joint isolates as a whole.
      const targets = start.targets && (!sel || st.sel === start.select) ? start.targets : muscleSel ? { main: [muscleSel], also: [] } : null;
      const isolate = st.isolate ? (start.isolate && (!sel || start.isolate.includes(st.sel)) ? start.isolate : boneSel ? [boneSel] : null) : null;
      if (large) globalThis.queueMicrotask?.(placeLabel);
      r3.draw(sol, cam, { layer: st.layer, muscleAlpha: st.isolate && muscleSel ? 0.35 : st.alpha, targets, isolate, highlight: boneSel ? [boneSel] : [], ...(organsOn ? { organs: st.organs, organFocus: st.organs ? organItems.find(o => o.id === st.sel)?.organ || null : null } : {}) });
    });
  }
  const camera = () => {
    const f = focusAt || [0, 0.85, 0], t = [f[0] + st.pan[0], f[1] + st.pan[1], f[2]];
    return cameraFor({ yaw: st.yaw, pitch: st.pitch, zoom: st.zoom, target: t, aspect: cv.width / cv.height, dist: 4.2 });
  };

  // Do not read a private result until the person asks for it. Keep it out of the canvas and report view.
  function addBloodResults(organ) {
    if (st.report || !Object.values(RESULT_LINKS).some(link => link.organs.includes(organ))) return;
    const fold = doc.createElement('details'), title = doc.createElement('summary'), rows = doc.createElement('div');
    fold.setAttribute('data-av-records', '');
    title.textContent = 'My saved blood results';
    fold.append(title, rows);
    fold.ontoggle = () => {
      rows.replaceChildren();
      if (!fold.open || !fold.isConnected || dead || st.report || st.sel !== 'organ:' + organ) return;
      const results = savedOrganResults(organ, S?.longevity?.bloods, { flags });
      if (!results.length) { rows.textContent = 'No confirmed results to show.'; return; }
      for (const r of results) {
        const line = doc.createElement('p'), origin = doc.createElement('small');
        line.textContent = r.name + ' · ' + r.q + r.value + ' ' + r.unit;
        origin.className = 'av-muted';
        origin.textContent = r.date + ' · ' + r.source;
        line.append(doc.createElement('br'), origin);
        rows.append(line);
      }
    };
    $('.av-info').append(fold);
  }

  function renderInfo() {
    const oi = organItems.find(o => o.id === st.sel);
    if (oi) {
      const g = guideFor(oi.organ, S); // leaves out foods Nutrition keeps out for this person (19 Dec 2026)
      const planChip = id => planChipFor(S, id);
      $('.av-info').innerHTML = `<h3>${esc(oi.name)}</h3><p class="av-muted">Organ · reference anatomy</p>
        ${g ? `<details open><summary>What it does</summary><p>${esc(g.does)}</p><p class="av-muted">Textbook summary (${esc(GUT_SOURCES.openstax.cite)}).</p></details>
        ${g.foods.length || g.tips.length ? `<details open><summary>Foods that help</summary>${g.foods.length ? `<div class="av-foods">${g.foods.map(f => (onPlan && planChip(f.id) ? `<button type="button" data-av="plan" data-food="${esc(f.id)}" aria-label="Add ${esc(f.name)} to my diet plan">${esc(f.name)} <span aria-hidden="true">+</span></button>` : `<span>${esc(f.name)}</span>`)).join('')}</div>${onPlan && g.foods.some(f => planChip(f.id)) ? '<p class="av-muted">Tap a food with + to add it to your diet plan.</p>' : ''}<p class="av-muted" id="avPlanMsg" role="status" aria-live="polite">${esc(st.planMsg || '')}</p>` : ''}
          ${g.tips.map(t => `<p>${esc(t.text)} ${t.source.doi ? `<a href="https://doi.org/${esc(t.source.doi)}" target="_blank" rel="noopener" class="av-muted">${esc(t.source.cite.split('.')[0])}</a>` : `<span class="av-muted">${esc(t.source.cite.split(',')[0])}</span>`}</p>`).join('')}
          ${onGut ? '<button type="button" data-av="gut">Open the gut guide</button>' : ''}</details>` : '<p class="av-muted">No food advice for this organ: if it bothers you, a doctor is the right person to ask.</p>'}
        <p class="av-muted">${esc(g.note)}</p>` : '<p class="av-muted">Reference anatomy, not a picture of your organs.</p>'}`;
      addBloodResults(oi.organ);
      return;
    }
    const i = st.sel && infoFor(st.sel, { S, lib });
    $('.av-info').innerHTML = !i ? '<p class="av-muted">Tap a part, or pick one from the list below.</p>' : `
      <h3>${esc(i.name)}</h3><p class="av-muted">${esc(i.kind)} · ${esc(i.region)}</p>
      <details open><summary>What it does</summary><p>${esc(i.does || 'Not described yet.')}</p><p class="av-muted">Plain-language summary, ${esc(i.review)} by a physiotherapist.</p></details>
      ${i.progress ? `<details><summary>My progress</summary><p>${esc(i.progress)}</p></details>` : ''}
      ${i.todo.length ? `<details><summary>What can I do?</summary><p>Exercises in the library that train this group: ${i.todo.map(esc).join(', ')}.</p></details>` : ''}`;
  }
  function renderList() {
    // 17 Dec 2026: 99 muscles. With no search the list follows the layer and is grouped by body region (bones first), so
    // nothing falls off the end; muscles are listed once (left side), the right side is picked on the body.
    const item = s => `<li><button type="button" data-av="pick" data-id="${esc(s.id)}" aria-pressed="${s.id === st.sel}">${esc(s.name)}</button></li>`;
    if (!st.q) {
      const organHead = organsOn && st.organs ? '<li class="av-region" role="presentation">Organs</li>' + organItems.map(item).join('') : '';
      const show = s => (s.layer === 'bone' ? st.layer !== 'muscles' : st.layer !== 'bones' && s.side === 'L');
      $('.av-list').innerHTML = REGION_ORDER.map(rg => { const xs = list.filter(s => s.region === rg && show(s)).sort((a, b) => (a.layer === b.layer ? 0 : a.layer === 'bone' ? -1 : 1));
        return xs.length ? `<li class="av-region" role="presentation">${esc(rg[0].toUpperCase() + rg.slice(1))}</li>` + xs.map(item).join('') : ''; }).join('');
      if (organHead) $('.av-list').insertAdjacentHTML('afterbegin', organHead);
      return;
    }
    const r = search(st.q, list), qo = st.q.trim().toLowerCase();
    const orgs = organsOn && qo ? organItems.filter(o => o.name.toLowerCase().includes(qo) || o.organ.includes(qo) || (/gut|bowel|colon|digest|intestine/.test(qo) && /intestine|stomach/.test(o.organ))) : [];
    $('.av-list').innerHTML = orgs.map(item).join('') + r.found.slice(0, 120).map(item).join('')
      + r.missing.map(m => `<li class="av-missing">${esc(m)}: not in the bundled model, so it can't be shown.</li>`).join('')
      + (!r.found.length && !r.missing.length ? '<li class="av-muted">Nothing matches.</li>' : '');
  }
  function select(id) { st.sel = id; st.planMsg = ''; renderInfo(); renderList(); if (large) frame(id); draw(); }
  // Larger viewer (viewerLarge, 18 Dec 2026): frame the selected part, move smoothly unless reduced motion, name it on
  // the canvas inside the stage's edges.
  function centroid(id) { const c = centres[id]; if (!c?.pts.length) return null; const w = c.pts.map(q => applyMat(c.mat, q)); return [0, 1, 2].map(i => w.reduce((a, p) => a + p[i], 0) / w.length); }
  let tween = 0;
  function moveTo(to) {
    if (tween) globalThis.cancelAnimationFrame?.(tween), (tween = 0);
    const from = { yaw: st.yaw, pitch: st.pitch, zoom: st.zoom, f: focusAt || [0, 0.85, 0] }, goal = { yaw: to.yaw ?? st.yaw, pitch: to.pitch ?? st.pitch, zoom: to.zoom ?? st.zoom, f: to.f || from.f };
    const set = k => { st.yaw = from.yaw + (goal.yaw - from.yaw) * k; st.pitch = from.pitch + (goal.pitch - from.pitch) * k; st.zoom = from.zoom + (goal.zoom - from.zoom) * k; focusAt = from.f.map((v, i) => v + (goal.f[i] - v) * k); };
    if (to.pan) st.pan = to.pan;
    if (reduced || !globalThis.requestAnimationFrame) { set(1); return draw(); }
    const t0 = globalThis.performance?.now?.() ?? Date.now(), D = 320; // [J] focus transition length
    const step = () => { const k = Math.min(1, ((globalThis.performance?.now?.() ?? Date.now()) - t0) / D), e = 1 - (1 - k) ** 3; set(e); draw(); tween = k < 1 ? globalThis.requestAnimationFrame(step) : 0; };
    tween = globalThis.requestAnimationFrame(step);
  }
  function frame(id) { const c = centroid(id); if (c) moveTo({ f: c, zoom: Math.max(st.zoom, FRAME_ZOOM), pan: [0, 0] }); }
  function placeLabel() {
    const lab = el.querySelector('.av-label'); if (!lab) return;
    const sel = [...list, ...organItems].find(s => s.id === st.sel), c = sel && centroid(sel.id), px = c && toScreen(camera().vp, c, cv.width, cv.height);
    if (!px || st.report) { lab.hidden = true; return; }
    const b = cv.getBoundingClientRect(), sx = b.width / cv.width, M = 8; // keep the label inside the stage's edges
    lab.textContent = sel.name; lab.hidden = false;
    const w = lab.offsetWidth || 120, h = lab.offsetHeight || 28;
    lab.style.left = Math.round(clamp(px[0] * sx - w / 2, M, b.width - w - M)) + 'px';
    lab.style.top = Math.round(clamp(px[1] * sx - h - 14, M, b.height - h - M)) + 'px';
  }

  // Pointer: drag turns, Shift-drag or two fingers moves, pinch or wheel zooms, a tap selects.
  const zoomRange = () => (large ? ZOOM_LARGE : ZOOM);
  const pts = new Map(); let down = null, pinch0 = null, lastTap = null;
  // Zoom towards a screen point (pinch centre or mouse), so the part under the fingers stays under them (18 Dec 2026).
  // PX_WORLD is the same screen-to-model scale the pan uses (0.002 per pixel at zoom 1).
  const PX_WORLD = 0.002, zoomAt = (z, x, y) => {
    const r = cv.getBoundingClientRect(), ox = x - (r.left + r.width / 2), oy = y - (r.top + r.height / 2), z0 = st.zoom, z1 = clamp(z, ...zoomRange());
    st.pan = [st.pan[0] + ox * PX_WORLD * (1 / z0 - 1 / z1), st.pan[1] - oy * PX_WORLD * (1 / z0 - 1 / z1)]; st.zoom = z1;
  };
  on(cv, 'pointerdown', e => { try { cv.setPointerCapture?.(e.pointerId); } catch { /* pointer already gone */ } pts.set(e.pointerId, [e.clientX, e.clientY]); down = { x: e.clientX, y: e.clientY, moved: 0, shift: e.shiftKey };
    if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch0 = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), z: st.zoom, c: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }; } });
  on(cv, 'pointermove', e => {
    const p = pts.get(e.pointerId); if (!p || !down) return;
    const dx = e.clientX - p[0], dy = e.clientY - p[1]; pts.set(e.pointerId, [e.clientX, e.clientY]); down.moved += Math.abs(dx) + Math.abs(dy);
    if (pts.size === 2 && pinch0) {
      const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      zoomAt(pinch0.z * d / (pinch0.d || 1), c[0], c[1]); st.pan = [st.pan[0] - (c[0] - pinch0.c[0]) * PX_WORLD / st.zoom, st.pan[1] + (c[1] - pinch0.c[1]) * PX_WORLD / st.zoom]; pinch0.c = c;
    } else if (down.shift) st.pan = [st.pan[0] - dx * 0.003 / st.zoom, st.pan[1] + dy * 0.003 / st.zoom];
    else { st.yaw -= dx * 0.5; st.pitch = clamp(st.pitch + dy * 0.3, ...PITCH); }
    draw();
  });
  const up = e => {
    pts.delete(e.pointerId); if (pts.size < 2) pinch0 = null;
    if (down && down.moved < TAP_PX && !pts.size && sol) {
      const b = cv.getBoundingClientRect(), x = (e.clientX - b.left) * cv.width / b.width, y = (e.clientY - b.top) * cv.height / b.height;
      const id = pick(projected(), x, y, { maxPx: 44 * cv.width / Math.max(1, b.width) });
      if (id) {
        const t = Date.now();
        if (large && lastTap && lastTap.id === id && t - lastTap.t < DOUBLE_MS) { st.isolate = true; el.querySelector('[data-av="isolate"]')?.setAttribute('aria-pressed', 'true'); lastTap = null; }
        else lastTap = { id, t };
        select(id);
      }
    }
    if (!pts.size) down = null;
  };
  on(cv, 'pointerup', up); on(cv, 'pointercancel', e => { pts.delete(e.pointerId); down = null; pinch0 = null; });
  on(cv, 'wheel', e => { e.preventDefault(); zoomAt(st.zoom * (e.deltaY < 0 ? 1.1 : 0.9), e.clientX, e.clientY); draw(); }, { passive: false });
  cv.tabIndex = 0;
  on(cv, 'keydown', e => {
    const k = { ArrowLeft: () => (st.yaw += 10), ArrowRight: () => (st.yaw -= 10), ArrowUp: () => (st.pitch = clamp(st.pitch - 6, ...PITCH)), ArrowDown: () => (st.pitch = clamp(st.pitch + 6, ...PITCH)),
      '+': () => (st.zoom = clamp(st.zoom * 1.15, ...zoomRange())), '=': () => (st.zoom = clamp(st.zoom * 1.15, ...zoomRange())), '-': () => (st.zoom = clamp(st.zoom / 1.15, ...zoomRange())) }[e.key];
    if (k) { e.preventDefault(); k(); draw(); }
  });
  // The parts visible in this layer, projected to canvas pixels, nearest first.
  function projected() {
    const cam = camera(), out = [], show = st.layer === 'bones' ? 'bone' : st.layer === 'muscles' ? 'muscle' : null;
    for (const s of [...list, ...(st.organs ? organItems : [])]) {
      if (show && s.layer !== show && s.layer !== 'organ') continue;
      const c = centres[s.id]; if (!c) continue;
      for (const q of c.pts) {
        const w = applyMat(c.mat, q), px = toScreen(cam.vp, w, cv.width, cv.height); if (!px) continue;
        out.push({ id: s.id, x: px[0], y: px[1], depth: Math.hypot(w[0] - cam.eye[0], w[1] - cam.eye[1], w[2] - cam.eye[2]) - (s.layer === 'muscle' && st.layer === 'combined' ? 0.05 : 0) - (s.layer === 'organ' ? 0.08 : 0) });
      }
    }
    return out;
  }

  on(el, 'click', e => {
    const b = e.target.closest('[data-av]'); if (!b) return;
    const a = b.dataset.av;
    if (a === 'close') return close();
    if (a === 'layer') { st.layer = b.dataset.layer; el.querySelectorAll('[data-av="layer"]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); renderList(); }
    if (a === 'isolate') { st.isolate = !st.isolate; b.setAttribute('aria-pressed', String(st.isolate)); }
    if (a === 'organs') { st.organs = !st.organs; b.setAttribute('aria-pressed', String(st.organs)); const n = $('.av-organ-note'); if (n) n.hidden = !st.organs; if (!st.organs && st.sel?.startsWith('organ:')) { st.sel = null; renderInfo(); } renderList(); }
    if (a === 'plan') { const c = planChipFor(S, b.dataset.food); if (c && onPlan) { st.planMsg = planMessage(onPlan(c.meal, c.chip), c.label); renderInfo(); el.querySelector(`[data-av=plan][data-food="${b.dataset.food}"]`)?.focus(); } return; }
    if (a === 'gut') { const o = organItems.find(x => x.id === st.sel)?.organ; close(); return onGut?.(o); }
    if (a === 'zin') st.zoom = clamp(st.zoom * 1.2, ...zoomRange());
    if (a === 'zout') st.zoom = clamp(st.zoom / 1.2, ...zoomRange());
    if (a === 'turnl' || a === 'turnr') { st.yaw += a === 'turnl' ? 15 : -15; const d = Math.round((((st.yaw % 360) + 540) % 360) - 180); $('.av-turn').textContent = d ? `Turned ${Math.abs(d)}° ${d > 0 ? 'left' : 'right'} of the front view.` : 'Front view.'; } // keyboard and screen-reader turning (17 Dec 2026)
    if (a === 'reset') focusAt = startFocus, Object.assign(st, { yaw: 0, pitch: 8, zoom: start.zoom || 1, pan: [0, 0], alpha: 1, layer: start.layer, isolate: !!start.isolate, sel: start.select }) && ($('[data-av="see"]').value = 0, el.querySelectorAll('[data-av="layer"]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.layer === st.layer))), renderInfo(), renderList());
    if (a === 'pick') return select(b.dataset.id);
    if (a === 'view') { const v = VIEWS.find(x => x[0] === b.dataset.view); el.querySelectorAll('[data-av="view"]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); $('.av-turn').textContent = v[1] + ' view.'; return moveTo({ yaw: v[2], pitch: v[3] }); }
    if (a === 'full') { const f = !el.classList.contains('av-full'); el.classList.toggle('av-full', f); b.setAttribute('aria-pressed', String(f)); try { f ? el.requestFullscreen?.().catch(() => {}) : doc.fullscreenElement && doc.exitFullscreen?.(); } catch {} }
    if (a === 'report') { st.report = !st.report; el.classList.toggle('av-report', st.report); b.setAttribute('aria-pressed', String(st.report)); b.textContent = st.report ? 'Back to controls' : 'Report view'; if (st.sel?.startsWith('organ:')) renderInfo(); }
    draw();
  });
  on(el, 'input', e => {
    const t = e.target;
    if (t.dataset.av === 'see') { st.alpha = 1 - Number(t.value) / 100; draw(); }
    if (t.dataset.av === 'q') { st.q = t.value; renderList(); }
  });
  on(el, 'keydown', e => { if (e.key === 'Escape') close(); });
  on(cv, 'webglcontextlost', e => { e.preventDefault(); r3 = null; fallback('The 3D view stopped (the device needed the graphics memory). The list and the facts below still work. Close and reopen to try again.'); });

  function close() {
    if (dead) return; dead = true; ac.abort(); ro?.disconnect(); if (raf) globalThis.cancelAnimationFrame?.(raf); if (tween) globalThis.cancelAnimationFrame?.(tween);
    try { r3?.destroy(); } catch {}
    r3 = null; el.remove(); back?.focus?.(); onClose?.();
  }
  el.__avClose = close;
  renderInfo(); renderList(); $('.av-close').focus();

  // Load the model after the sheet is on screen. Bones first; muscles follow on capable devices.
  (async () => {
    try {
      const lod = deviceLod();
      sk = await loadSkeleton({ fetchFn, lod }); if (dead) return;
      try { r3 = createRenderer(cv, sk.glb); } catch { r3 = null; }
      if (!r3) return fallback('3D needs WebGL 2, which this device or browser does not offer. The list and the facts below still work.');
      sol = solveFromAngles(sk.manifest, { a: {} }); sol.estimated.clear(); // a still reference pose: nothing is "held"
      if (start.focus) focusAt = start.focus.startsWith('W:') ? sol.W[start.focus.slice(2)] || null : sol.joints[start.focus] || null;
      startFocus = focusAt;
      for (const [name, m] of Object.entries(sk.glb.segments)) { const pts = samples(m.pos); if (pts.length && sol.mats[name]) centres[name] = { pts, mat: sol.mats[name] }; }
      draw();
      mglb = await loadMuscles({ fetchFn, lod: sk.lod || lod, parse: parseGLB }); if (dead || !r3) return;
      r3.addMuscles(mglb);
      for (const [name, m] of Object.entries(mglb.segments || {})) { const pts = samples(m.pos), seg = m.segs?.[0]; if (pts.length && seg && sol.mats[seg]) centres[name] = { pts, mat: sol.mats[seg] }; }
      draw();
      if (organsOn) { // organ layer (organViews on): only the organs marked available
        const oglb = await loadOrgans({ fetchFn, lod: sk.lod || lod, parse: parseGLB }); if (dead || !r3) return;
        r3.addOrgans({ ...oglb, segments: Object.fromEntries(Object.entries(oglb.segments).filter(([n]) => organList.includes(organOf(n)))) });
        for (const [name, m] of Object.entries(oglb.segments || {})) { // tap targets: an organ's meshes share one id
          const o = organOf(name), seg = m.segs?.[0], pts = samples(m.pos); if (!organList.includes(o) || !pts.length || !seg || !sol.mats[seg]) continue;
          const id = 'organ:' + o; centres[id] = centres[id] && centres[id].mat === sol.mats[seg] ? { ...centres[id], pts: [...centres[id].pts, ...pts] } : centres[id] || { pts, mat: sol.mats[seg] };
        }
        draw();
      }
    } catch { if (!dead && !r3) fallback('The anatomy model could not be loaded. The list and the facts below still work.'); }
  })();
  return { close, state: st, projected: () => projected(), focus: () => focusAt }; // projected: for tests (tap targets on screen)
}
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
// Larger viewer: [key, words, yaw, pitch]. Side is the body's right side; angled is a three-quarter front view.
const VIEWS = [['front', 'Front', 0, 8], ['side', 'Side', -90, 6], ['back', 'Back', 180, 8], ['oblique', 'Angled', -40, 12]];
const DOUBLE_MS = 350;  // [J] two taps on the same part within this time show it on its own
const FRAME_ZOOM = 1.9; // [J] zoom used when a part is framed
