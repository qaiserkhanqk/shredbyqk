// The member's twin at the centre of Home (QK, 27 Dec 2026). The four daily rings stand on its left, the four long-term
// ones on its right (js/scoreview.js draws them); today's one decision follows underneath. It is a digital human: the member's own
// face and build, their muscles and bones, and red on an injured place. Drawing: js/twin-human-gl.js, js/twin-body.js, js/twin-person-gl.js,
// js/twin-face.js. What may show: js/twin-look.js. Home never waits for it: a drawn outline or the last still picture is
// there at once, the 3D twin comes when the phone is idle, and it stops whenever it is off screen.
//   initTwin3d(ctx)  { S(), persist, toast, openSheet, closeSheet, go, who(), rehab(), muscles(), results(), why() }
//   paintTwin()      on every Home render; cheap when nothing changed
import * as L from './twin-look.js';
import * as V from './twin-motion.js';
import { previewOn } from './ownerpreview.js';

let X = null, box = null, T = null, G = null, F = null, H = null, body = null, shell = null, human = null, start = null, pics = null, loading = null, failed = false, shot = '', sheet = null;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const svg = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const ICON = { care: svg('<path d="M12 5v14M5 12h14"/>'), tummy: svg('<path d="M9 4v5c0 2-4 2-4 6a5 5 0 0 0 5 5c5 0 9-3 9-8 0-3-2-4-4-4s-2-1-2-4"/>'), drop: svg('<path d="M12 4s6 6.2 6 10.2A6 6 0 0 1 6 14.2C6 10.2 12 4 12 4z"/>'), worked: svg('<path d="M4 9v6M7 7v10M17 7v10M20 9v6M7 12h10"/>'),
  sleep: svg('<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>'), brain: svg('<path d="M12 5a3 3 0 0 0-6 1 3 3 0 0 0-1 6 3 3 0 0 0 3 5 2 2 0 0 0 4 0zM12 5a3 3 0 0 1 6 1 3 3 0 0 1 1 6 3 3 0 0 1-3 5 2 2 0 0 1-4 0z"/>'), heart: svg('<path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/>') };
const OUTLINE = '<svg class="tw-outline" viewBox="0 0 100 240" aria-hidden="true"><path d="M50 8c7 0 11 6 11 13s-4 14-7 16v5c9 3 18 5 21 11 4 9 7 34 12 52l-5 3c-6-12-10-24-13-36-1 14 3 32 3 50-1 30-6 60-9 104h-9c0-36-1-66-4-90-3 24-4 54-4 90h-9c-3-44-8-74-9-104 0-18 4-36 3-50-3 12-7 24-13 36l-5-3c5-18 8-43 12-52 3-6 12-8 21-11v-5c-3-2-7-9-7-16S43 8 50 8z"/></svg>';
const calm = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true, weak = () => (navigator.deviceMemory && navigator.deviceMemory <= 3) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2);
const make = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const opts = () => ({ rehab: X.rehab?.() || null, muscles: X.muscles?.() || {}, results: X.results?.() || [] });
const HAIR = [['short', 'Short hair'], ['swept', 'Swept up'], ['tied', 'Tied back'], ['long', 'Long hair'], ['none', 'No hair'], ['scarf', 'Headscarf']];
/** The member's choice, or a first guess by the saved sex. A photo cannot prove there is no hair, so nobody starts bald. */
const wearOf = S => { const w = S.prefs?.twin?.wear; return HAIR.some(h => h[0] === w) ? w : S.profile?.sex === 'female' ? 'tied' : 'short'; };
const styleOf = (S, m) => ({ women: m.sex === 'female' ? 1 : 0, wear: wearOf(S) === 'swept' ? 'short' : wearOf(S), ...(face?.look?.skin ? { skin: face.look.skin } : {}), ...(face?.look?.hair ? { hair: face.look.hair } : {}) });

async function engine() {
  if (body) return true; if (failed) return false;
  loading ||= (async () => { [T, G, F, H] = await Promise.all([import('./twin-body.js'), import('./twin-person-gl.js'), import('./twin-face.js'), import('./twin-human-gl.js')]); const get = async f => { const r = await fetch(new URL(`../models/twin/${f}`, import.meta.url)); if (!r.ok) throw new Error(f); return r; }, img = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' };
    const [b, sb, hb, ...i] = await Promise.all([...['person.bin', 'shell.bin', 'human.bin'].map(f => get(f).then(r => r.arrayBuffer())), ...Object.entries(G.PICTURES).map(async ([k, f]) => [k, await createImageBitmap(await (await get(f)).blob(), img)])]); pics = Object.fromEntries(i); shell = H.parseShell(sb); await breathe(); human = H.parseHuman(hb); await breathe(); start = T.pointsFor(shell, { women: 0, size: 0, waist: 0, old: 0, muscle: human.base['m.muscle'] }); await breathe(); body = T.parseBody(b); })();
  try { await loading; return true; } catch (e) { console.warn('twin', e); failed = true; return false; } finally { loading = null; }
}
/** Lets the phone answer a tap or a scroll between two pieces of heavy work. */
const breathe = () => (globalThis.scheduler?.yield ? scheduler.yield() : new Promise(ok => setTimeout(ok)));
/** One drawn twin on a canvas. Holds its own WebGL context; destroy() frees it. How it turns: js/twin-motion.js. */
function actor(canvas, onFrame) {
  const r = H.createDigitalTwin(canvas, { person: body, shell, human }, pics); if (!r) return null;
  let J = null, view = null, focus, seen = true, raf = 0, last = 0, pr = Math.min(weak() ? 1 : 2, devicePixelRatio || 1), style = {}, glows = [], lit = new Map(), gone = false, guard = 0; const m = V.createMotion({ calm: calm() || weak() });
  const size = () => { const b = canvas.getBoundingClientRect(); if (!b.width) return false; const w = Math.round(b.width * pr), h = Math.round(b.height * pr); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } const top = J.head[1] + 0.21, fov = 23.5; const near = m.near, k = near * near * (3 - 2 * near), mix = (a, b) => a + (b - a) * k, all = Math.max(top * 1.04, (J.handL[0] * 2 + 0.36) * h / w) / 2 / Math.tan(fov * Math.PI / 360) + 0.12; view = G.viewOf({ target: mix(top / 2 - 0.01, J.head[1] - 0.02), dist: mix(all, 1.25), rise: mix(0.10, 0.03), fov, aspect: w / h }); focus = { y: mix(0.88, J.head[1]), r: mix(1.02, 0.42) }; return true; };
  const paint = (yaw = m.yaw) => { if (gone || !J || !size()) return; r.draw({ view, yaw, glows, lit, style, focus, time: performance.now() / 1000 }); onFrame?.(view, yaw, J); };
  const visible = () => !gone && seen && !document.hidden && canvas.isConnected;
  const tick = t => { raf = 0; if (!visible()) return; let more = true; if (t - last > 30) { last = t; const was = m.still; more = m.step(t); const a = performance.now(); paint(); m.cost(performance.now() - a); if (m.still && !was) { pr = 1; paint(); more = m.dragging; } } if (more) raf = requestAnimationFrame(tick); };
  // The guard: if the phone stops giving frames in the middle of a turn, the twin is put to the front once and left there.
  const wake = () => { if (gone) return; m.wake(performance.now()); if (!raf) raf = requestAnimationFrame(tick); clearTimeout(guard); guard = setTimeout(() => { if (!visible() || m.dragging || !raf) return; cancelAnimationFrame(raf); raf = 0; m.settle(); paint(); }, V.MOVE_S * 1000 + 1500); };
  const io = new IntersectionObserver(e => { seen = e.at(-1).isIntersecting; if (seen) wake(); }); io.observe(canvas); const vis = () => { if (!document.hidden) wake(); }; document.addEventListener('visibilitychange', vis);
  let from = 0; canvas.addEventListener('pointerdown', e => { from = e.clientX; m.grab(e.clientX); }); const up = () => { if (!m.dragging) return; m.drop(); wake(); }; addEventListener('pointerup', up); addEventListener('pointercancel', up);
  const move = e => { if (!m.dragging) return; if (Math.abs(e.clientX - from) > 6) canvas.dataset.moved = '1'; if (canvas.dataset.moved) { m.pull(e.clientX); wake(); } }; addEventListener('pointermove', move);
  canvas.addEventListener('webglcontextlost', () => { gone = true; canvas.dispatchEvent(new Event('twinlost')); });
  return { close(on, now) { m.close(on, now); paint(); wake(); }, hold(a) { m.hold(a); paint(); }, set(p) { if (p.points) { J = r.setShape(p.points); r.setFace(p.face || null); } if (p.style) style = p.style; if (p.glows) glows = p.glows; if (p.lit) lit = p.lit; if ('back' in p) m.back(p.back); paint(); wake(); }, still: () => { const g = glows, l = lit; glows = []; lit = new Map(); paint(0); const c = make(canvas.width, canvas.height); c.getContext('2d').drawImage(canvas, 0, 0); glows = g; lit = l; paint(); return c; },
    destroy() { gone = true; clearTimeout(guard); cancelAnimationFrame(raf); io.disconnect(); document.removeEventListener('visibilitychange', vis); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); removeEventListener('pointermove', move); r.destroy(); } };
}
/* ---------- The member's body and face ---------- */
let face = null, faceOf = null, facePic = null;
/** A member who added a whole photo on 27 Dec 2026 keeps it: their face is taken from it, on this phone, once. */
async function faceFromPhoto(DB, who) { const p = (await DB.readPhotos(who)).at(-1); if (!p?.picture) return null; F ||= await import('./twin-face.js'); const b = await createImageBitmap(p.picture); try { const r = await findFace(b); if (r.bad || !r.kept) return null; await DB.saveFace(who, r.kept); return r.kept; } finally { b.close?.(); } }
async function loadFace() {
  const who = X.who(); if (faceOf === who) return; face = facePic = null; if (L.minorOf(X.S())) { faceOf = who; return; }
  try { F ||= await import('./twin-face.js'); /* a saved face is read before the 3D engine is loaded */ const DB = await import('./twin-store.js'); let f = await DB.readFace(who); if (!f?.picture) f = await faceFromPhoto(DB, who); if (f?.picture) { const b = await createImageBitmap(f.picture); facePic = make(F.TEX, F.TEX); facePic.getContext('2d').drawImage(b, 0, 0, F.TEX, F.TEX); b.close?.(); face = f; } } catch (e) { console.warn('twin face', e); } faceOf = who;
}
// QK, 27 Dec 2026: the twin is the member, never a stranger. So there is no 3D person until their own photo is on it.
const mine = () => !!facePic;
async function dressed(m) { const s = { ...T.shapeFor(body, m), muscle: human.base['m.muscle'] }, pts = T.pointsFor(body, s); await breathe(); if (!face) return null; const f = F.fit(body, pts, face.at, { swept: wearOf(X.S()) === 'swept' }); await breathe(); const points = await H.shapeOf({ shell, human }, { pos: f.pos, joints: f.joints, skin: T.pointsFor(shell, s), start }, breathe); return facePic && { points, face: { uv: f.uv, picture: facePic } }; }
const shown = list => ({ lit: L.litOf(list), back: list.some(s => s.kind === 'care' && L.BEHIND.includes(s.id)) }), lights = (list, J) => L.glowsOf(list).flatMap(s => L.spotsOf(s, J).map(p => ({ ...p, colour: L.COLOUR[s.kind] })));

/* ---------- Home ---------- */
let act = null, sigs = [], drawnKey = '';
const backdrop = () => { const c = document.createElement('canvas'); c.className = 'tw-back'; c.setAttribute('aria-hidden', 'true'); requestAnimationFrame(() => c.isConnected && H.drawBackdrop(c)); return c; };
const idle = f => (globalThis.requestIdleCallback ? requestIdleCallback(f, { timeout: 2500 }) : setTimeout(f, 300));
export function initTwin3d(ctx) { X = ctx; box = document.getElementById('twinStage'); if (!box) return; box.innerHTML = `<button type="button" class="tw-open" id="twinOpen" aria-label="Your twin">${OUTLINE}</button><div class="tw-tags" id="twinTags"></div><button type="button" class="tw-add" id="twinAdd" hidden>Add my photo</button>`; box.querySelector('#twinAdd').onclick = () => openTwin(); box.querySelector('#twinOpen').onclick = () => { const c = box.querySelector('.tw-canvas'); if (c?.dataset.moved) { delete c.dataset.moved; return; } openTwin(); }; box.querySelector('#twinTags').onclick = e => { const s = sigs.find(x => x.id === e.target.closest('[data-tw3]')?.dataset.tw3); if (s) X.go(s.go); }; }
// Without 3D the tags still sit in the right place: the same points on a plain body, as shares of the stage.
const FLAT = { shoulderL: [.66, .23], shoulderR: [.34, .23], elbowL: [.70, .37], elbowR: [.30, .37], handL: [.76, .46], handR: [.24, .46], hipL: [.58, .49], hipR: [.42, .49], kneeL: [.58, .70], kneeR: [.42, .70], ankleL: [.58, .92], ankleR: [.42, .92], thighL: [.59, .59], thighR: [.41, .59], shinL: [.58, .80], shinR: [.42, .80], armL: [.68, .30], armR: [.32, .30], foreL: [.73, .42], foreR: [.27, .42], neck: [.5, .17], chest: [.5, .27], upper: [.5, .33], belly: [.5, .41], head: [.5, .08] };
function tags() {
  const t = box.querySelector('#twinTags'); const at = L.spread(sigs.map(s => FLAT[s.spots[0][0]] || [.5, .4])); t.innerHTML = sigs.map((s, i) => { const [x, y] = at[i]; return `<button type="button" class="tw-tag" data-tw3="${esc(s.id)}" data-kind="${s.kind}" style="left:${x * 100}%;top:${y * 100}%" aria-label="${esc(`${s.name}. ${s.line}`)}"><i>${ICON[s.icon]}</i><span>${esc(s.name)}</span></button>`; }).join('');
}
function follow(view, yaw, J) { const t = box.querySelector('#twinTags'); const put = []; for (const s of sigs) { const el = t.querySelector(`[data-tw3="${CSS.escape(s.id)}"]`); if (!el) continue; const p = L.spotsOf(s, J).map(q => G.onPicture(view.vp, q.at, yaw)).sort((a, b) => b.front - a.front)[0]; put.push([el, [Math.max(.16, Math.min(.84, p.x + (p.x >= .5 ? .2 : -.2))), p.y]]); /* beside the place, never over it */ } L.spread(put.map(q => q[1])).forEach(([x, y], i) => { put[i][0].style.left = `${(x * 100).toFixed(1)}%`; put[i][0].style.top = `${(y * 100).toFixed(1)}%`; }); }
export function paintTwin(force = false) {
  if (!box || !X) return; const S = X.S(), o = opts(), next = L.onHome(L.signalsFor(S, o)), b = L.bodyFor(S), key = JSON.stringify([X.who(), b, wearOf(S), next.map(s => [s.id, s.line, s.spots])]);
  if (key === drawnKey && !force) return; drawnKey = key; sigs = next; tags(); const now = key;
  const first = !act; if (first) lastStill(key);
  idle(async () => { if (now !== drawnKey) return; await loadFace(); if (now !== drawnKey) return; const add = box.querySelector('#twinAdd'); add.hidden = mine() || b.neutral === 'minor'; if (!mine()) { act?.destroy(); act = null; for (const q of ['canvas', '.tw-still']) box.querySelectorAll(q).forEach(x => x.remove()); box.dataset.live = ''; tags(); return; } if (!(await engine()) || now !== drawnKey) return; const t0 = performance.now();
    if (!act) { const c = document.createElement('canvas'); c.className = 'tw-canvas'; c.addEventListener('twinlost', () => { act = null; box.querySelectorAll('canvas').forEach(x => x.remove()); box.dataset.live = ''; }); box.querySelector('#twinOpen').append(backdrop(), c); try { act = actor(c, follow); } catch (e) { console.warn('twin', e); } if (!act) { box.querySelectorAll('canvas').forEach(x => x.remove()); failed = true; return; } }
    const d = await dressed(b.m); if (now !== drawnKey || !act || !d) return; act.set({ ...d, style: styleOf(S, b.m), glows: lights(sigs, d.points.joints), ...shown(sigs) }); box.dataset.live = '1'; box.dataset.ms = Math.round(performance.now() - t0); keepStill(key); });
}
async function lastStill(key) { try { const s = await (await import('./twin-store.js')).readStill(X.who()); if (!s?.picture || s.key !== still(key) || box.dataset.live) return; const u = URL.createObjectURL(s.picture), i = new Image(); i.className = 'tw-still'; i.alt = ''; i.onload = () => { URL.revokeObjectURL(u); box.querySelector('.tw-still')?.remove(); if (!box.dataset.live) box.querySelector('#twinOpen').append(i); }; i.src = u; } catch { /* the outline is enough */ } }
const still = key => { const [who, b, wear] = JSON.parse(key); return JSON.stringify(['digital', who, b, wear]); }; // 'digital': a still kept from an older look is never shown again
function keepStill(key) { if (shot === still(key)) return; const c = act?.still(), who = X.who(); if (!c?.width) return; shot = still(key); c.toBlob(async p => { if (!p || shot !== still(key)) return; try { await (await import('./twin-store.js')).saveStill(who, { key: still(key), picture: p }); } catch { /* full or private: drawn again next time */ } }, 'image/webp', 0.85); }

/* ---------- The twin's own page ---------- */
const day = at => new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
// The scores on the twin's page are the rings beside it on Home, read from there, so the two can never disagree.
const rings = () => [...document.querySelectorAll('#scoreCard .hs-metric')].filter(x => x.querySelector('.hs-name'));
const scores = () => rings().map(x => [x.querySelector('.hs-name').childNodes[0].textContent.trim(), (x.querySelector('.hs-ring')?.textContent || '').trim() || '+']);
export function openTwin(first = '') {
  const S = X.S(), o = opts(), all = L.signalsFor(S, o), gaps = L.unchecked(S, o), tn = L.thenNow(S), b = L.bodyFor(S), minor = L.minorOf(S), set = S.prefs?.twin || {}, wear = wearOf(S);
  X.openSheet(`<div class="stack tw-sheet" id="twinSheet"><h2 class="display h2">Your twin</h2><div class="tw-big">${face ? '<canvas></canvas>' : OUTLINE}</div>
    ${face ? `<div class="chip-wrap" role="group" aria-label="View"><button type="button" class="mchip" data-twview="face" aria-pressed="false">Face</button><button type="button" class="mchip on" data-twview="body" aria-pressed="true">Front</button><button type="button" class="mchip" data-twview="back" aria-pressed="false">Back</button></div>` : ''}
    ${scores().length ? `<div class="tw-scores" role="group" aria-label="My scores">${scores().map(([n, v], i) => `<button type="button" data-twscore="${i}"><b>${esc(v)}</b><span>${esc(n)}</span></button>`).join('')}</div>` : ''}
    ${tn && face ? `<label class="tw-time small"><span>${esc(day(tn.then.at))}</span><input type="range" id="twTime" min="0" max="1" step="1" value="1" aria-label="Then and now"><span>${esc(day(tn.now.at))}</span></label>` : ''}
    ${all.length ? `<ul class="tw-list">${all.map(s => `<li><button type="button" data-tws="${esc(s.id)}" data-kind="${s.kind}"><i>${ICON[s.icon]}</i><span><b>${esc(s.name)}</b><span class="small">${esc(s.line)}</span></span></button>${s.ask ? `<div class="chip-wrap" role="group" aria-label="${esc(s.name)}">${[['L', 'Left'], ['R', 'Right'], ['', 'Both']].map(([k, n]) => `<button type="button" class="mchip ${(s.side || '') === k ? 'on' : ''}" aria-pressed="${(s.side || '') === k}" data-twside="${esc(s.id)}" data-side="${k}">${n}</button>`).join('')}</div>` : ''}</li>`).join('')}</ul>` : ''}
    ${gaps.length ? `<p class="small muted" style="margin:0">Not checked yet: ${esc(gaps.join(', '))}.</p>` : ''}
    <div class="btn-row"><button type="button" class="ghost" data-tws="#hurt">Something hurts</button><button type="button" class="ghost" data-tws="#why">Why today?</button></div>
    ${minor ? '' : `<div class="btn-row"><label class="${face ? 'ghost' : 'cta'} tw-file">${face ? 'Change my photo' : 'Add my photo'}<input type="file" id="twFile" accept="image/*" hidden></label>${face ? '<button type="button" class="ghost" data-tws="#del">Delete my face</button>' : ''}</div><p class="small muted" id="twFaceNote" role="status" style="margin:0">Your face stays on this phone.</p>${face ? '' : '<p class="small muted" style="margin:0">Use a clear photo of your face, looking straight.</p>'}`}
    ${face ? `<div class="chip-wrap" role="group" aria-label="Hair">${HAIR.map(([k, n]) => `<button type="button" class="mchip ${wear === k ? 'on' : ''}" aria-pressed="${wear === k}" data-twwear="${k}">${n}</button>`).join('')}</div>` : ''}
    ${minor || b.neutral === 'stage' ? '' : `<label class="small tw-neutral"><input type="checkbox" id="twNeutral" ${set.neutral ? 'checked' : ''}> <span>Use a neutral body</span></label>`}
    <p class="small muted" style="margin:0">A likeness, not a scan.</p></div>`);
  const root = document.getElementById('twinSheet'), pref = p => { (S.prefs ||= {}).twin = { ...(S.prefs.twin || {}), ...p }; X.persist(); paintTwin(); openTwin(); };
  const look = v => { root.querySelectorAll('[data-twview]').forEach(b => { const on = b.dataset.twview === v; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); }); sheet?.hold(v === 'back' ? Math.PI : 0); sheet?.close(v === 'face'); };
  root.onclick = e => { const v = e.target.closest('[data-twview]')?.dataset.twview; if (v) return look(v); const q = e.target.closest('[data-twscore]'); if (q) { const m = rings()[+q.dataset.twscore]; X.closeSheet(); return m?.click(); } const sd = e.target.closest('[data-twside]'); if (sd) return pref({ sides: { ...(X.S().prefs?.twin?.sides || {}), [sd.dataset.twside]: sd.dataset.side } }); const w = e.target.closest('[data-twwear]'); if (w) return pref({ wear: w.dataset.twwear }); const k = e.target.closest('[data-tws]')?.dataset.tws; if (!k) return; if (k === '#why') return X.why(); if (k === '#hurt') { X.closeSheet(); X.go('progress'); return void setTimeout(() => { const c = document.getElementById('painChips'); for (let d = c?.closest('details'); d; d = d.parentElement.closest('details')) d.open = true; c?.scrollIntoView({ block: 'center' }); }, 350); /* the one list the workouts read too */ } if (k === '#del') return removeFace(); const s = all.find(x => x.id === k); X.closeSheet(); if (s) X.go(s.go); };
  root.querySelector('#twNeutral')?.addEventListener('change', e => pref({ neutral: e.target.checked })); root.querySelector('#twFile')?.addEventListener('change', e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) addFace(f); });
  const drawn = !!face; sheet?.destroy(); sheet = null; idle(async () => { await loadFace(); if (!mine()) return; if (!drawn) { if (root.isConnected) openTwin(first); return; } /* opened before the saved face was read */ if (!root.isConnected || !(await engine())) return root.querySelector('.tw-big')?.remove(); const c = root.querySelector('.tw-big canvas'); if (!c?.isConnected) return; c.before(backdrop()); try { sheet = actor(c); } catch (e) { console.warn('twin', e); } if (!sheet) return root.querySelector('.tw-big').remove();
    let asked = 0; const show = async m => { const n = ++asked, d = await dressed(m); if (n !== asked || !d || !sheet) return; /* a newer choice, or the page is closed */ sheet.set({ ...d, style: styleOf(X.S(), m), glows: lights(L.onHome(all), d.points.joints), ...shown(L.onHome(all)) }); }; show(b.m); if (first === 'face' && face) look('face'); const t = root.querySelector('#twTime'); if (t) t.oninput = () => { sheet?.hold(0.7); show(+t.value ? tn.now.m : tn.then.m); }; // both from the same angle, or the turn hides the change
    const mo = new MutationObserver(() => { if (!root.isConnected || document.getElementById('rsheet')?.hidden) { mo.disconnect(); sheet?.destroy(); sheet = null; } }); mo.observe(document.getElementById('rsheet'), { attributes: true, childList: true, subtree: true }); });
}
/* ---------- The face: found, fitted and kept on this phone ---------- */
const SAY = { none: 'No face found. Try again in good light.', small: 'Come a little closer.', turned: 'Look straight at the camera.' };
/** → { bad } or { kept: the small crop and where its face points are }. The photo itself is not kept. */
async function findFace(bmp) {
  const draw = ([x, y, w, h]) => { const k = Math.min(1, 1280 / Math.max(w, h)), c = make(Math.round(w * k), Math.round(h * k)); c.getContext('2d').drawImage(bmp, x, y, w, h, 0, 0, c.width, c.height); return c; }, { provider } = await import('./skinface.js'), p = provider(); if (!p.onDevice) throw new Error('not on this phone');
  const hit = await F.locate(bmp.width, bmp.height, draw, c => p.landmarks(c, 'IMAGE')), c = hit?.canvas, bad = hit ? F.problem(hit.points, c.width, c.height) : 'none'; if (bad) return { bad };
  const k = F.crop(c, hit.points, c.width, c.height, make), picture = await new Promise(ok => k.canvas.toBlob(ok, 'image/webp', 0.9)); c.width = c.height = 1; return { kept: picture && { picture, at: k.at, look: k.look, saved: Date.now() } };
}
/* One Scan (js/onescan-ui.js) may offer its face picture, 1 Jan 2027: read first, kept only after the member's yes. Adults only. */
export const canTakeFace = () => !!X && !L.minorOf(X.S()) && !previewOn() /* somebody else's view: their face never lands on the owner's Twin */, hasFace = () => mine();
/** A canvas → { who, kept } | { bad }. Nothing is stored here. */
export async function readFaceFrom(canvas) { if (!canvas?.width || !canTakeFace()) return { bad: 'none' }; const who = X.who(); F ||= await import('./twin-face.js'); const r = await findFace(canvas); return r.kept ? { who, kept: r.kept } : { bad: r.bad || 'none' }; }
/** Stores what readFaceFrom gave, for the same person only. → true when it is stored. */
export async function keepFace({ who, kept } = {}) { if (!kept || !canTakeFace() || X.who() !== who) return false; await (await import('./twin-store.js')).saveFace(who, kept); faceOf = null; shot = ''; loadFace().then(() => paintTwin(true)); return true; }
export async function addFace(file) {
  const note = t => { const n = document.getElementById('twFaceNote'); if (n) n.textContent = t; }; if (L.minorOf(X.S())) return false; const who = X.who(); note('Making your twin…'); let bmp = null;
  try { if (!(await engine())) throw new Error('engine'); bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); const { bad, kept } = await findFace(bmp); if (bad) { note(SAY[bad]); X.toast(SAY[bad]); return false; } if (!kept || X.who() !== who) return false; // another account signed in meanwhile
    await (await import('./twin-store.js')).saveFace(who, kept); faceOf = null; shot = ''; await loadFace(); paintTwin(true); openTwin('face'); return true;
  } catch (e) { console.warn('twin face', e); note('That did not work. Your twin has not changed.'); X.toast('That did not work. Your twin has not changed.'); return false; } finally { bmp?.close?.(); }
}
export async function removeFace() { try { await (await import('./twin-store.js')).deleteAll(X.who()); } catch (e) { console.warn(e); X.toast('Not deleted. Try again.'); return false; } face = facePic = null; faceOf = X.who(); shot = ''; box?.querySelector('.tw-still')?.remove(); paintTwin(true); openTwin(); X.toast('Your face is deleted.'); return true; }
