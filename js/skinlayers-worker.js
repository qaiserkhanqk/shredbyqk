// Draws the 3D skin / scalp block off the main thread (18 Dec 2026), like js/heart3d-worker.js does for the heart.
// js/skinlayers.js showLayer hands over the canvas (OffscreenCanvas) and then only sends small messages.
// Drawing happens only when something changes (a drag, a mode change, the hair-cycle animation), so a still block costs
// nothing; animated frames are paced by their own measured cost and by the camera guard (camPace).
//
// Messages in:  init {canvas, kind, w, h, dpr, reducedMotion} · turn {dx, dy} · mode {mode, playing} · tone {tone} · focus {part}
//               play {on} · scrub {f 0..1} · pause {on} · redraw · cam {ratio} · stop
// Messages out: ready {ok} · frame {labels, caption, scrub, stats} (after drawn frames, at most ~30 a second) · flat
import { buildTissue, layers, cyclePhase, HAIR_CYCLE, MAT, LAYER_ID, TONES, VS, FS, persp, rot, mul3 } from './skinlayers.js';
import { camPace } from './heart3d.js';

let gl, canvas, W, H, dpr, reducedMotion, T, L, parts = [], ghosts = [], U, A, center, eye, proj, stopped = false, paused = false;
let yaw = -0.62, tilt = 0.5, mode = 'block', playing = true, tone = TONES.medium;
let lift = [0, 0, 0, 0], liftTo = [0, 0, 0, 0], cyc = { t: 0, last: 0 }, intro = 0, timer = 0, dirty = true;
const FLAT_MS = 400;
const pace = { load: 0, interval: 1000 / 30, frames: 0, scale: 1, flat: false, cam: null }; // cam: null until a camera reports; then the heart's guard, which starts cautious
const t0 = performance.now();

function upload(name, m, layer = -1) {
  const vb = (data, loc, n) => ({ b: (() => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); return b; })(), loc, n });
  const big = m.idx instanceof Uint32Array; if (big && !gl.getExtension('OES_element_index_uint')) return null;
  const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.idx, gl.STATIC_DRAW);
  return { name, layer, mat: MAT[name] ?? 0, demo: /^d[A-Z]/.test(name) ? 1 : 0, attrs: [vb(m.pos, A('aPos'), 3), vb(m.nrm, A('aNrm'), 3), vb(m.ext, A('aExt'), 4)], ib, n: m.idx.length, type: big ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT };
}

/** The removed quarter (x>0, z>0) of each layer as a faint box, so the cut-away still shows where the tissue was. */
function ghostBox(top, bot, h) {
  const p = [], n = [], e = [], idx = []; const x0 = 0, x1 = h, z0 = 0, z1 = h;
  const F = [[[x1, bot, z0], [x1, top, z0], [x1, top, z1], [x1, bot, z1], [1, 0, 0]], [[x0, bot, z1], [x1, bot, z1], [x1, top, z1], [x0, top, z1], [0, 0, 1]], [[x0, top, z0], [x0, top, z1], [x1, top, z1], [x1, top, z0], [0, 1, 0]]];
  for (const [a, b, c, d, nn] of F) { const o = p.length / 3; for (const q of [a, b, c, d]) { p.push(...q); n.push(...nn); e.push(0, 0, 0, 0); } idx.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  return { pos: new Float32Array(p), nrm: new Float32Array(n), ext: new Float32Array(e), idx: new Uint16Array(idx) };
}

const LIFT_APART = [0.9, 0.45, 0, -0.7]; // [J] mm, scaled by the block size: epidermis up, fat down
/** Height change of a point at depth y (mirrors liftAt in the vertex shader), for placing labels. */
function liftAtY(y) {
  const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const dd = [-L.epidermis[1], -L.papillary[1], -L.reticular[1]];
  const k1 = sm(dd[0] - 0.02, dd[0] + 0.02, -y), k2 = sm(dd[1] - 0.04, dd[1] + 0.04, -y), k3 = sm(dd[2] - 0.05, dd[2] + 0.05, -y);
  const m = (x, z, t) => x + (z - x) * t; return m(m(m(lift[0], lift[1], k1), lift[2], k2), lift[3], k3);
}

async function init(m) {
  ({ canvas, w: W, h: H, dpr, reducedMotion } = m); playing = !reducedMotion; intro = reducedMotion ? 0 : 1;
  gl = canvas.getContext('webgl', { antialias: true, alpha: true, premultipliedAlpha: true });
  if (!gl) return postMessage({ type: 'ready', ok: false });
  T = buildTissue(m.kind); L = layers(T.spec);
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  gl.useProgram(prog);
  const uc = {}, ac = {};
  U = n => n in uc ? uc[n] : (uc[n] = gl.getUniformLocation(prog, n)); A = n => n in ac ? ac[n] : (ac[n] = gl.getAttribLocation(prog, n));
  parts = Object.entries(T.meshes).map(([k, mm]) => upload(k, mm, k in LAYER_ID ? LAYER_ID[k] : -1)).filter(Boolean);
  const h = T.spec.block / 2;
  ghosts = ['epidermis', 'papillary', 'reticular', 'fat'].map(k => upload(k, ghostBox(L[k][0], L[k][1], h), LAYER_ID[k]));
  const sp = T.spec, depth = -L.bottom;
  center = [0, (L.bottom + sp.hairAbove * 0.5) / 2, 0];
  const r = 0.5 * Math.hypot(sp.block * Math.SQRT2, depth + sp.hairAbove * 0.6), fov = 0.55;
  eye = r / Math.sin(fov / 2) * 0.86; // [J] a little closer than a full fit: the hair tips may touch the edge
  proj = persp(fov, W / H, eye * 0.2, eye * 3);
  const P = new Float32Array(proj); P[14] = P[10] * -eye + P[14]; P[15] = eye; // proj × translate(0, 0, -eye)
  gl.uniformMatrix4fv(U('uProj'), false, P); gl.uniform1f(U('uEye'), eye); gl.uniform3fv(U('uC'), center);
  gl.uniform4f(U('uDepth'), -L.epidermis[1], -L.papillary[1], -L.reticular[1], 0);
  gl.uniform3f(U('uBlock'), h + 1e-4, sp.corneum, L.bottom - 1e-3); gl.uniform2f(U('uRete'), sp.rete.amp, sp.rete.period);
  const d = T.demo; gl.uniform3fv(U('uFolTop'), d.top); gl.uniform3fv(U('uFolDir'), d.dir); gl.uniform3fv(U('uFolUp'), d.up);
  gl.uniform1f(U('uFocus'), -1);
  // WebGL can be lost (GPU reset, memory pressure): switch to the flat drawing rather than a blank card.
  canvas.addEventListener?.('webglcontextlost', e => { e.preventDefault(); stopped = true; clearTimeout(timer); postMessage({ type: 'flat', why: 'WebGL context lost', stats: { ...pace } }); });
  gl.enable(gl.DEPTH_TEST); gl.clearColor(0, 0, 0, 0); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  postMessage({ type: 'ready', ok: true });
  schedule(0);
}

function bind(p) { for (const a of p.attrs) { if (a.loc < 0) continue; gl.bindBuffer(gl.ARRAY_BUFFER, a.b); gl.enableVertexAttribArray(a.loc); gl.vertexAttribPointer(a.loc, a.n, gl.FLOAT, false, 0, 0); } gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, p.ib); }

/** One frame. Returns true while something is still moving (so another frame is wanted). */
function render(now) {
  let moving = false, caption = null, scrub = null, grow = [1, T.demo.bulge, 1];
  for (let i = 0; i < 4; i++) { const d = liftTo[i] - lift[i]; if (Math.abs(d) > 1e-3) { lift[i] += d * 0.18; moving = true; } else lift[i] = liftTo[i]; }
  if (intro > 0) { intro = Math.max(0, intro - 0.02); moving = true; }
  if (mode === 'cycle') {
    const dt = Math.min(200, now - cyc.last); cyc.last = now;
    if (playing && !reducedMotion) { cyc.t = (cyc.t + dt) % HAIR_CYCLE.loopMs; moving = true; }
    const ph = cyclePhase(cyc.t); grow = [ph.k, T.demo.bulge, Math.max(0.02, ph.hairK)]; caption = ph.caption; scrub = Math.round(1000 * cyc.t / HAIR_CYCLE.loopMs);
  }
  const y = yaw + (reducedMotion ? 0 : 0.5 * (intro * intro));
  const R = rot(y, tilt);
  gl.viewport(0, 0, canvas.width, canvas.height); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.uniformMatrix3fv(U('uRot'), false, R); gl.uniform4fv(U('uLift'), lift); gl.uniform3fv(U('uTone'), tone); gl.uniform3fv(U('uGrow'), grow);
  gl.disable(gl.BLEND); gl.depthMask(true); gl.uniform1f(U('uAlpha'), 1);
  for (const p of parts) { gl.uniform1f(U('uMat'), p.mat); gl.uniform1f(U('uLayer'), p.layer); gl.uniform1f(U('uDemo'), mode === 'cycle' ? p.demo : 0); bind(p); gl.drawElements(gl.TRIANGLES, p.n, p.type, 0); }
  // Faint ghost of the removed quarter, back to front (fat first, epidermis last) [J]
  gl.enable(gl.BLEND); gl.depthMask(false); gl.uniform1f(U('uAlpha'), mode === 'apart' ? 0.05 : 0.09); gl.uniform1f(U('uDemo'), 0); gl.uniform1f(U('uMat'), 0);
  for (const p of [...ghosts].reverse()) { gl.uniform1f(U('uLayer'), p.layer); bind(p); gl.drawElements(gl.TRIANGLES, p.n, p.type, 0); }
  gl.depthMask(true); gl.disable(gl.BLEND);
  return { moving, caption, scrub, labels: labels(R, grow) };
}

/** Screen positions (0..1) of the label anchors, and whether each faces the viewer. */
function labels(R, grow) {
  const P = proj, d = T.demo;
  return T.anchors.map(a => {
    let p = a.p;
    if (mode === 'cycle' && ['bulb', 'follicle'].includes(a.id)) { const r = [p[0] - d.top[0], p[1] - d.top[1], p[2] - d.top[2]], al = r[0] * d.dir[0] + r[1] * d.dir[1] + r[2] * d.dir[2];
      if (al > d.bulge) { const na = d.bulge + (al - d.bulge) * grow[0]; p = [d.top[0] + d.dir[0] * na, d.top[1] + d.dir[1] * na, d.top[2] + d.dir[2] * na]; } }
    const lifted = [p[0] - center[0], p[1] + liftAtY(a.p[1]) - center[1], p[2] - center[2]];
    const w = mul3(R, lifted), z = w[2] - eye, wn = mul3(R, a.n);
    const facing = wn[0] * -w[0] + wn[1] * -w[1] + wn[2] * (eye - w[2]) > 0;
    return { x: 0.5 + (P[0] * w[0] / -z) / 2, y: 0.5 - (P[5] * w[1] / -z) / 2, facing };
  });
}

function schedule(ms) { if (timer || stopped) return; timer = setTimeout(loop, ms); }
function loop() {
  timer = 0; if (stopped || paused || pace.flat) return;
  const t = performance.now(), f = render(t); gl.finish();
  const cost = performance.now() - t; pace.frames++; pace.load = pace.frames === 1 ? cost : pace.load * 0.7 + cost * 0.3;
  // Unlike the heart, nothing here competes with a camera and frames are drawn only on demand, so a slow phone first
  // gets half resolution and only drops to the flat drawing when a frame takes over FLAT_MS even then [J].
  if (pace.load > 40 && pace.scale === 1) { pace.scale = 0.5; canvas.width = Math.round(W * dpr * 0.5); canvas.height = Math.round(H * dpr * 0.5); pace.frames = 0; dirty = true; }
  else if (pace.load > FLAT_MS && pace.frames >= 3) { pace.flat = true; postMessage({ type: 'flat', stats: { ...pace } }); return; }
  // Animated frames: at most 30 a second and spaced at least twice their own cost (it runs in a worker, and no camera
  // shares this page), slowed further by the camera guard if it is ever used during a measurement [J].
  pace.interval = Math.min(1000, Math.max(1000 / 30, pace.load * 2, (1000 / 30) * (pace.cam?.slow ?? 1)));
  postMessage({ type: 'frame', labels: f.labels, caption: f.caption, scrub: f.scrub, stats: { ...pace } });
  if (pace.frames) dirty = false;
  if (f.moving || dirty) schedule(Math.max(4, pace.interval - (performance.now() - t)));
}
const poke = () => { dirty = true; schedule(0); };

self.onmessage = ({ data: m }) => {
  switch (m.type) {
    case 'init': init(m).catch(e => postMessage({ type: 'ready', ok: false, err: String(e?.message || e).slice(0, 300) })); break;
    case 'turn': yaw += m.dx * 0.012; tilt = Math.max(-0.2, Math.min(1.3, tilt + m.dy * 0.01)); intro = 0; poke(); break;
    case 'mode': mode = m.mode; if (typeof m.playing === 'boolean') playing = m.playing; liftTo = mode === 'apart' ? LIFT_APART.map(x => x * (T ? T.spec.block / 5 : 1)) : [0, 0, 0, 0]; cyc.last = performance.now(); poke(); break;
    case 'tone': tone = m.tone; poke(); break;
    case 'focus': if (gl) gl.uniform1f(U('uFocus'), m.part); poke(); break;
    case 'play': playing = m.on; cyc.last = performance.now(); poke(); break;
    case 'scrub': cyc.t = HAIR_CYCLE.loopMs * m.f; poke(); break;
    case 'redraw': poke(); break;
    case 'cam': pace.cam = camPace(pace.cam || undefined, m.ratio); break;
    case 'pause': paused = m.on; if (!paused && gl) { cyc.last = performance.now(); poke(); } break;
    case 'stop': stopped = true; clearTimeout(timer); gl?.getExtension('WEBGL_lose_context')?.loseContext(); close(); break;
  }
};
