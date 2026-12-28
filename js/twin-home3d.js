// The member's twin at the centre of Home (QK, 27 Dec 2026). The four daily rings stand on its left, the four long-term
// ones on its right (js/scoreview.js draws them); today's one decision follows underneath. Drawing: js/twin-body*.js,
// js/twin-face.js. What may show: js/twin-look.js. Home never waits for it: a drawn outline or the last still picture is
// there at once, the 3D twin comes when the phone is idle, and it stops whenever it is off screen.
//   initTwin3d(ctx)  { S(), persist, toast, openSheet, closeSheet, go, who(), rehab(), muscles(), results(), why() }
//   paintTwin()      on every Home render; cheap when nothing changed
import * as L from './twin-look.js';

let X = null, box = null, T = null, G = null, F = null, body = null, loading = null, failed = false, shot = '', sheet = null;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const svg = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const ICON = { care: svg('<path d="M12 5v14M5 12h14"/>'), tummy: svg('<path d="M9 4v5c0 2-4 2-4 6a5 5 0 0 0 5 5c5 0 9-3 9-8 0-3-2-4-4-4s-2-1-2-4"/>'), drop: svg('<path d="M12 4s6 6.2 6 10.2A6 6 0 0 1 6 14.2C6 10.2 12 4 12 4z"/>'), worked: svg('<path d="M4 9v6M7 7v10M17 7v10M20 9v6M7 12h10"/>'),
  sleep: svg('<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>'), brain: svg('<path d="M12 5a3 3 0 0 0-6 1 3 3 0 0 0-1 6 3 3 0 0 0 3 5 2 2 0 0 0 4 0zM12 5a3 3 0 0 1 6 1 3 3 0 0 1 1 6 3 3 0 0 1-3 5 2 2 0 0 1-4 0z"/>'), heart: svg('<path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/>') };
const OUTLINE = '<svg class="tw-outline" viewBox="0 0 100 240" aria-hidden="true"><path d="M50 8c7 0 11 6 11 13s-4 14-7 16v5c9 3 18 5 21 11 4 9 7 34 12 52l-5 3c-6-12-10-24-13-36-1 14 3 32 3 50-1 30-6 60-9 104h-9c0-36-1-66-4-90-3 24-4 54-4 90h-9c-3-44-8-74-9-104 0-18 4-36 3-50-3 12-7 24-13 36l-5-3c5-18 8-43 12-52 3-6 12-8 21-11v-5c-3-2-7-9-7-16S43 8 50 8z"/></svg>';
// 27 Dec 2026, QK turned the drawn 3D twin down ("a cheap cartoon… it did not capture my face"). Until the twin made from the
// member's own photos is ready, Home and the twin's page show the plain outline with its lit areas. Nothing sets this in the
// app; tests/twin-on-home-ui.cjs does, so the drawn code stays covered until the photo twin replaces it.
const drawn = () => globalThis.__twinDrawn === true;
const calm = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true, weak = () => (navigator.deviceMemory && navigator.deviceMemory <= 3) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2);
const make = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const opts = () => ({ rehab: X.rehab?.() || null, muscles: X.muscles?.() || {}, results: X.results?.() || [] });
const wearOf = S => { const w = S.prefs?.twin?.wear; return ['short', 'long', 'scarf', 'none'].includes(w) ? w : S.profile?.sex === 'female' ? 'long' : 'short'; };

async function engine() {
  if (body) return true; if (failed) return false;
  loading ||= (async () => { [T, G, F] = await Promise.all([import('./twin-body.js'), import('./twin-body-gl.js'), import('./twin-face.js')]); const r = await fetch(new URL('../models/twin/body.bin', import.meta.url)); if (!r.ok) throw new Error('body file'); body = T.parseBody(await r.arrayBuffer()); })();
  try { await loading; return true; } catch (e) { console.warn('twin', e); failed = true; return false; } finally { loading = null; }
}
/** One drawn twin on a canvas. Holds its own WebGL context; destroy() frees it. */
function actor(canvas, onFrame) {
  const r = G.createTwinRenderer(canvas, body); if (!r) return null;
  let J = null, view = null, yaw = 0, drag = null, seen = true, raf = 0, slow = 0, last = 0, still = calm(), pr = 1, look = {}, wear = null, glows = [], gone = false, held = null, restAt = 0;
  const size = () => { const b = canvas.getBoundingClientRect(); if (!b.width) return false; pr = Math.min(weak() ? 1 : 2, devicePixelRatio || 1); const w = Math.round(b.width * pr), h = Math.round(b.height * pr); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } const top = J.head[1] + 0.21, fov = 23.5; view = G.viewOf({ target: top / 2 - 0.01, dist: Math.max(top * 1.04, (J.handL[0] * 2 + 0.36) * h / w) / 2 / Math.tan(fov * Math.PI / 360) + 0.12, rise: 0.10, fov, aspect: w / h }); return true; };
  const paint = t => { if (gone || !J || !size()) return; r.draw({ view, yaw, time: still ? 0 : t / 1000, look, glows, wear: wear === 'none' ? null : wear }); onFrame?.(view, yaw, J); };
  const tick = t => { raf = 0; if (gone || !seen || document.hidden || !canvas.isConnected) return; if (t - last > 30) { const d = t - last; last = t; if (!drag && held != null) yaw = held; else if (!drag && !still) yaw = t > restAt ? (Math.abs(yaw) < 0.03 ? 0 : yaw * 0.88) : Math.sin(t / 2600) * 0.42; const a = performance.now(); paint(t); if (performance.now() - a > 45 || (d > 140 && d < 1000)) slow++; else slow = Math.max(0, slow - 1); if (slow > 12) still = true; } const rest = !drag && held == null && t > restAt && Math.abs(yaw) < 0.04; if ((!still || drag) && !rest) raf = requestAnimationFrame(tick); };
  // 27 Dec 2026: it sways for about 5 seconds after Home opens or a touch, then rests facing forward. Swaying all day cost battery; 5 s follows WCAG 2.2, 2.2.2 (movement that starts by itself).
  const wake = () => { restAt = performance.now() + 5000; if (!raf && !gone) raf = requestAnimationFrame(tick); };
  const io = new IntersectionObserver(e => { seen = e.at(-1).isIntersecting; if (seen) wake(); }); io.observe(canvas); const vis = () => { if (!document.hidden) wake(); }; document.addEventListener('visibilitychange', vis);
  canvas.addEventListener('pointerdown', e => { drag = { x: e.clientX, yaw, moved: false }; }); const up = () => { drag = null; }; addEventListener('pointerup', up); addEventListener('pointercancel', up);
  const move = e => { if (!drag) return; const d = e.clientX - drag.x; if (Math.abs(d) > 6) drag.moved = canvas.dataset.moved = '1'; if (drag.moved) { yaw = drag.yaw + d / 90; if (still) paint(0); wake(); } }; addEventListener('pointermove', move);
  canvas.addEventListener('webglcontextlost', () => { gone = true; canvas.dispatchEvent(new Event('twinlost')); });
  return { hold(a) { held = yaw = a; }, set(p) { if (p.points) { r.setShape(p.points); J = p.points.joints; r.setFace(p.face || null); } if (p.look) look = p.look; if (p.wear) wear = p.wear; if (p.glows) glows = p.glows; paint(performance.now()); wake(); }, still: () => { const y = yaw; yaw = 0; const g = glows; glows = []; paint(0); const c = make(canvas.width, canvas.height); c.getContext('2d').drawImage(canvas, 0, 0); yaw = y; glows = g; return c; },
    destroy() { gone = true; cancelAnimationFrame(raf); io.disconnect(); document.removeEventListener('visibilitychange', vis); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); removeEventListener('pointermove', move); r.destroy(); } };
}
/* ---------- The member's body and face ---------- */
let face = null, faceOf = null, facePic = null;
async function loadFace() {
  const who = X.who(); if (faceOf === who) return; face = facePic = null; if (L.minorOf(X.S())) { faceOf = who; return; }
  try { const f = await (await import('./twin-store.js')).readFace(who); if (f?.picture) { const b = await createImageBitmap(f.picture); facePic = make(F.TEX, F.TEX); facePic.getContext('2d').drawImage(b, 0, 0, F.TEX, F.TEX); b.close?.(); face = f; } } catch (e) { console.warn('twin face', e); } faceOf = who;
}
const NEUTRAL = { skin: [0.72, 0.56, 0.46], hair: [0.10, 0.08, 0.07] };
function dressed(m) {
  const pts = T.pointsFor(body, T.shapeFor(body, m)), look = { ...NEUTRAL, lip: m.sex === 'female' ? 0.75 : 0.5, ...(face?.look || {}) }, n = facePic ? { canvas: facePic, at: face.at } : F.neutral(body, pts, look, make), f = F.fit(body, pts, n.at);
  return { points: { pos: f.pos, joints: f.joints }, face: { uv: f.uv, picture: n.canvas }, look };
}
const lights = (list, J) => list.flatMap(s => L.spotsOf(s, J).map(p => ({ ...p, colour: L.COLOUR[s.kind] })));

/* ---------- Home ---------- */
let act = null, sigs = [], drawnKey = '';
const idle = f => (globalThis.requestIdleCallback ? requestIdleCallback(f, { timeout: 2500 }) : setTimeout(f, 300));
export function initTwin3d(ctx) { X = ctx; box = document.getElementById('twinStage'); if (!box) return; box.innerHTML = `<button type="button" class="tw-open" id="twinOpen" aria-label="Your twin">${OUTLINE}</button><div class="tw-tags" id="twinTags"></div>`; box.querySelector('#twinOpen').onclick = () => { const c = box.querySelector('canvas'); if (c?.dataset.moved) { delete c.dataset.moved; return; } openTwin(); }; box.querySelector('#twinTags').onclick = e => { const s = sigs.find(x => x.id === e.target.closest('[data-tw3]')?.dataset.tw3); if (s) X.go(s.go); }; }
// Without 3D the tags still sit in the right place: the same points on a plain body, as shares of the stage.
const FLAT = { shoulderL: [.66, .23], shoulderR: [.34, .23], elbowL: [.70, .37], elbowR: [.30, .37], handL: [.76, .46], handR: [.24, .46], hipL: [.58, .49], hipR: [.42, .49], kneeL: [.58, .70], kneeR: [.42, .70], ankleL: [.58, .92], ankleR: [.42, .92], thighL: [.59, .59], thighR: [.41, .59], shinL: [.58, .80], shinR: [.42, .80], armL: [.68, .30], armR: [.32, .30], foreL: [.73, .42], foreR: [.27, .42], neck: [.5, .17], chest: [.5, .27], upper: [.5, .33], belly: [.5, .41], head: [.5, .08] };
function tags() {
  const t = box.querySelector('#twinTags'); t.innerHTML = sigs.map((s, i) => { const [x, y] = FLAT[s.spots[0][0]] || [.5, .4]; return `<button type="button" class="tw-tag" data-tw3="${esc(s.id)}" data-kind="${s.kind}" style="left:${x * 100}%;top:${y * 100}%" aria-label="${esc(`${s.name}. ${s.line}`)}"><i>${ICON[s.icon]}</i><span>${esc(s.name)}</span></button>`; }).join('');
}
function follow(view, yaw, J) { const t = box.querySelector('#twinTags'); let prev = []; for (const s of sigs) { const el = t.querySelector(`[data-tw3="${CSS.escape(s.id)}"]`); if (!el) continue; const p = L.spotsOf(s, J).map(q => G.onPicture(view.vp, q.at, yaw)).sort((a, b) => b.front - a.front)[0]; let y = p.y; for (const q of prev) if (Math.abs(q[0] - p.x) < .3 && Math.abs(q[1] - y) < .075) y = q[1] + .075; prev.push([p.x, y]); el.style.left = `${(p.x * 100).toFixed(1)}%`; el.style.top = `${(y * 100).toFixed(1)}%`; } }
export function paintTwin(force = false) {
  if (!box || !X) return; const S = X.S(), o = opts(), next = L.onHome(L.signalsFor(S, o)), b = L.bodyFor(S), key = JSON.stringify([X.who(), b, wearOf(S), next.map(s => [s.id, s.line, s.spots])]);
  if (key === drawnKey && !force) return; drawnKey = key; sigs = next; tags(); if (!drawn()) return; const mine = key;
  const first = !act; if (first) lastStill(key);
  idle(async () => { if (mine !== drawnKey || !(await engine())) return; await loadFace(); if (mine !== drawnKey) return; const t0 = performance.now();
    if (!act) { const c = document.createElement('canvas'); c.className = 'tw-canvas'; c.addEventListener('twinlost', () => { act = null; c.remove(); box.dataset.live = ''; }); box.querySelector('#twinOpen').append(c); try { act = actor(c, follow); } catch (e) { console.warn('twin', e); } if (!act) { c.remove(); failed = true; return; } }
    const d = dressed(b.m); act.set({ ...d, wear: wearOf(S), glows: lights(sigs, d.points.joints) }); box.dataset.live = '1'; box.dataset.ms = Math.round(performance.now() - t0); keepStill(key); });
}
async function lastStill(key) { try { const s = await (await import('./twin-store.js')).readStill(X.who()); if (!s?.picture || s.key !== still(key) || box.dataset.live) return; const u = URL.createObjectURL(s.picture), i = new Image(); i.className = 'tw-still'; i.alt = ''; i.onload = () => { URL.revokeObjectURL(u); box.querySelector('.tw-still')?.remove(); if (!box.dataset.live) box.querySelector('#twinOpen').append(i); }; i.src = u; } catch { /* the outline is enough */ } }
const still = key => { const [who, b, wear] = JSON.parse(key); return JSON.stringify([who, b, wear]); };
function keepStill(key) { if (shot === still(key)) return; const c = act?.still(), who = X.who(); if (!c?.width) return; shot = still(key); c.toBlob(async p => { if (!p || shot !== still(key)) return; try { await (await import('./twin-store.js')).saveStill(who, { key: still(key), picture: p }); } catch { /* full or private: drawn again next time */ } }, 'image/webp', 0.85); }

/* ---------- The twin's own page ---------- */
const day = at => new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
export function openTwin() {
  const S = X.S(), o = opts(), all = L.signalsFor(S, o), gaps = L.unchecked(S, o), tn = L.thenNow(S), b = L.bodyFor(S), minor = L.minorOf(S), set = S.prefs?.twin || {}, wear = wearOf(S);
  X.openSheet(`<div class="stack tw-sheet" id="twinSheet"><h2 class="display h2">Your twin</h2><div class="tw-big">${drawn() ? '<canvas></canvas>' : OUTLINE}</div>
    ${drawn() && tn ? `<label class="tw-time small"><span>${esc(day(tn.then.at))}</span><input type="range" id="twTime" min="0" max="1" step="1" value="1" aria-label="Then and now"><span>${esc(day(tn.now.at))}</span></label>` : ''}
    ${all.length ? `<ul class="tw-list">${all.map(s => `<li><button type="button" data-tws="${esc(s.id)}" data-kind="${s.kind}"><i>${ICON[s.icon]}</i><span><b>${esc(s.name)}</b><span class="small">${esc(s.line)}</span></span></button></li>`).join('')}</ul>` : ''}
    ${gaps.length ? `<p class="small muted" style="margin:0">Not checked yet: ${esc(gaps.join(', '))}.</p>` : ''}
    <button type="button" class="ghost" data-tws="#why">Why today?</button>
    ${minor || !drawn() ? '<div id="twOld"></div>' : `<div class="btn-row"><label class="${face ? 'ghost' : 'cta'} tw-file">${face ? 'Change my face' : 'Add my face'}<input type="file" id="twFile" accept="image/*" capture="user" hidden></label>${face ? '<button type="button" class="ghost" data-tws="#del">Delete my face</button>' : ''}</div><p class="small muted" id="twFaceNote" role="status" style="margin:0">Your face stays on this phone.</p>`}
    ${!drawn() ? '' : `<div class="chip-wrap" role="group" aria-label="Hair">${[['short', 'Short hair'], ['long', 'Long hair'], ['scarf', 'Headscarf'], ['none', 'No hair']].map(([k, n]) => `<button type="button" class="mchip ${wear === k ? 'on' : ''}" aria-pressed="${wear === k}" data-twwear="${k}">${n}</button>`).join('')}</div>`}
    ${minor || !drawn() || b.neutral === 'stage' ? '' : `<label class="small tw-neutral"><input type="checkbox" id="twNeutral" ${set.neutral ? 'checked' : ''}> <span>Use a neutral body</span></label>`}
    ${drawn() ? '<p class="small muted" style="margin:0">A likeness, not a scan.</p>' : ''}</div>`);
  const root = document.getElementById('twinSheet'), pref = p => { (S.prefs ||= {}).twin = { ...(S.prefs.twin || {}), ...p }; X.persist(); paintTwin(); openTwin(); };
  root.onclick = e => { const w = e.target.closest('[data-twwear]'); if (w) return pref({ wear: w.dataset.twwear }); const k = e.target.closest('[data-tws]')?.dataset.tws; if (!k) return; if (k === '#why') return X.why(); if (k === '#del') return removeFace(); const s = all.find(x => x.id === k); X.closeSheet(); if (s) X.go(s.go); };
  root.querySelector('#twNeutral')?.addEventListener('change', e => pref({ neutral: e.target.checked })); root.querySelector('#twFile')?.addEventListener('change', e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) addFace(f); });
  if (!drawn()) { savedFace(root); return; }
  sheet?.destroy(); sheet = null; idle(async () => { if (!root.isConnected || !(await engine())) return root.querySelector('.tw-big')?.remove(); await loadFace(); const c = root.querySelector('.tw-big canvas'); if (!c?.isConnected) return; try { sheet = actor(c); } catch (e) { console.warn('twin', e); } if (!sheet) return root.querySelector('.tw-big').remove();
    const show = m => { const d = dressed(m); sheet.set({ ...d, wear: wearOf(X.S()), glows: lights(all, d.points.joints) }); }; show(b.m); const t = root.querySelector('#twTime'); if (t) t.oninput = () => { sheet?.hold(0.7); show(+t.value ? tn.now.m : tn.then.m); }; // both from the same angle, or the turn hides the change
    const mo = new MutationObserver(() => { if (!root.isConnected || document.getElementById('rsheet')?.hidden) { mo.disconnect(); sheet?.destroy(); sheet = null; } }); mo.observe(document.getElementById('rsheet'), { attributes: true, childList: true, subtree: true }); });
}
/** A face saved for the drawn twin can still be deleted while that twin is off. */
async function savedFace(root) { try { const f = await (await import('./twin-store.js')).readFace(X.who()), at = root.querySelector('#twOld'); if (f && at) at.innerHTML = '<button type="button" class="ghost" data-tws="#del">Delete my face</button>'; } catch (e) { console.warn('twin face', e); } }
/* ---------- The face: found, fitted and kept on this phone ---------- */
const SAY = { none: 'No face found. Try again in good light.', small: 'Come a little closer.', turned: 'Look straight at the camera.' };
export async function addFace(file) {
  const note = t => { const n = document.getElementById('twFaceNote'); if (n) n.textContent = t; }; if (L.minorOf(X.S())) return false; const who = X.who(); note('Making your twin…'); let bmp = null;
  try { if (!(await engine())) throw new Error('engine'); bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); const k = Math.min(1, 1280 / Math.max(bmp.width, bmp.height)), c = make(Math.round(bmp.width * k), Math.round(bmp.height * k)); c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    const { provider } = await import('./skinface.js'), p = provider(); if (!p.onDevice) throw new Error('not on this phone'); const pts = await p.landmarks(c, 'IMAGE'), bad = F.problem(pts, c.width, c.height); if (bad) { note(SAY[bad]); return false; }
    const kept = F.crop(c, pts, c.width, c.height, make), picture = await new Promise(ok => kept.canvas.toBlob(ok, 'image/webp', 0.9)); c.width = c.height = 1; if (!picture || X.who() !== who) return false; // another account signed in meanwhile
    await (await import('./twin-store.js')).saveFace(who, { picture, at: kept.at, look: kept.look, saved: Date.now() }); faceOf = null; shot = ''; await loadFace(); paintTwin(true); openTwin(); return true;
  } catch (e) { console.warn('twin face', e); note('That did not work. Your twin has not changed.'); return false; } finally { bmp?.close?.(); }
}
export async function removeFace() { try { await (await import('./twin-store.js')).deleteFace(X.who()); } catch (e) { console.warn(e); X.toast('Not deleted. Try again.'); return false; } face = facePic = null; faceOf = X.who(); shot = ''; box?.querySelector('.tw-still')?.remove(); paintTwin(true); openTwin(); X.toast('Your face is deleted.'); return true; }
