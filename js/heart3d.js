// Anatomical 3D heart for the pulse check (prototype, OFF unless the heartIllustration flag is on).
//
// What it is: a real human heart shape from BodyParts3D (models/heart/heart.glb, built by tools/build-heart.mjs), lit and
// moved by a tiny WebGL renderer. Each pulse beat the live beat finder confirms (js/heartbeat.js) plays one cardiac
// cycle: the top chambers (atria) squeeze first, then the main chambers (ventricles), then everything relaxes.
// What it is not: an image of the user's heart. The camera sees blood volume in a fingertip, nothing else. The label
// says so (HEART_LABEL), and the motion only follows beat timing; it shows nothing about how anyone's heart works.
//
// Timing and size of the motion (sources, then the drawing choices marked [J]):
// - Atria contract before the ventricles; the PR interval, the delay between them, is 0.12-0.20 s in adults
//   (Guyton & Hall, Textbook of Medical Physiology, 14th ed., 2021, ch. 9 and 11). We use 0.12 s [J: lower end, so the
//   cycle fits fast heart rates].
// - Ventricular ejection lasts about a third of the beat at rest (Weissler et al. 1968, Circulation 37:149,
//   doi:10.1161/01.CIR.37.2.149), reused from js/heartbeat.js squeeze().
// - Healthy ventricles shorten about 20% along their length (global longitudinal strain about -19.7%; Yingchoncharoen
//   et al. 2013, J Am Soc Echocardiogr 26:185, doi:10.1016/j.echo.2012.10.008). We draw 9% length and 11% width
//   [J: smaller than real, so the model stays readable and never looks like a measurement].
//
// BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International.
// Changes: models/heart/MODIFICATIONS.md.
import { HEART_LABEL, squeeze, mountHeart } from './heartbeat.js';

export const HEART_URL = 'models/heart/heart.glb';
export const HEART_ATTRIBUTION = 'BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International';
export const PR_MS = 120;
export const SHORTEN = Object.freeze({ length: 0.09, width: 0.11, atrium: 0.12, twistRad: 0.07 });

// Tissue colours (sRGB) [J], matched by eye to photographs of fresh adult hearts (17 Dec 2026, QK: "more realistic"):
// dark red-brown muscle; the aorta and pulmonary trunk pale cream-pink (large artery walls are pale, not red); the vena
// cava dark blue-purple; coronary arteries pale pink tubes and cardiac veins dark purple, half in yellow groove fat.
const TISSUE = {
  muscle: [0.37, 0.115, 0.10], artery: [0.86, 0.66, 0.58], pulmonary: [0.80, 0.58, 0.56], vein: [0.36, 0.25, 0.42],
  coronaryArtery: [0.74, 0.40, 0.36], coronaryVein: [0.32, 0.19, 0.36],
};

/** One cycle `ms` after a beat: { a: atrium squeeze 0..1, v: ventricle squeeze 0..1 }. */
export function cycle(ms, gapMs = 1000) {
  const pr = Math.min(PR_MS, 0.15 * gapMs), aDur = Math.min(220, 0.3 * gapMs); // [J] atrial kick: quick in, quick out
  const a = ms < 0 || ms > aDur ? 0 : ms < aDur * 0.35 ? ms / (aDur * 0.35) : 1 - (ms - aDur * 0.35) / (aDur * 0.65);
  return { a, v: squeeze(ms - pr, gapMs - pr) };
}

/** GLB → { meshes: { name: { pos, nrm, beat, idx } }, copyright }. Same reader as js/skeleton3d.js parseGLB, plus _BEAT. */
export function parseHeartGLB(buf) {
  const dv = new DataView(buf);
  if (dv.getUint32(0, true) !== 0x46546c67 || dv.getUint32(4, true) !== 2) throw new Error('Not a glTF 2.0 binary.');
  const jsonLen = dv.getUint32(12, true);
  const json = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, jsonLen)));
  const binStart = 20 + jsonLen + 8;
  const typed = { 5126: Float32Array, 5123: Uint16Array, 5125: Uint32Array }, size = { SCALAR: 1, VEC2: 2, VEC3: 3 };
  const read = i => { const a = json.accessors[i], v = json.bufferViews[a.bufferView]; return new typed[a.componentType](buf, binStart + (v.byteOffset || 0) + (a.byteOffset || 0), a.count * size[a.type]); };
  const meshes = {};
  for (const n of json.nodes) { const p = json.meshes[n.mesh].primitives[0]; meshes[n.name] = { pos: read(p.attributes.POSITION), nrm: read(p.attributes.NORMAL), beat: read(p.attributes._BEAT), fat: p.attributes._FAT != null ? read(p.attributes._FAT) : null, ao: p.attributes._AO != null ? read(p.attributes._AO) : null, idx: read(p.indices) }; }
  return { meshes, copyright: json.asset?.copyright || '' };
}

/** Apex, long axis (apex → base) and atrial centre, measured from the muscle mesh. */
export function heartFrame(muscle) {
  const { pos, beat } = muscle; let ca = [0, 0, 0], na = 0;
  for (let v = 0; v < pos.length / 3; v++) if (beat[2 * v + 1] > 0.5) { for (let k = 0; k < 3; k++) ca[k] += pos[3 * v + k]; na++; }
  ca = ca.map(x => x / na);
  let apex = null, far = -1;
  for (let v = 0; v < pos.length / 3; v++) if (beat[2 * v] > 0.5) { const d = Math.hypot(pos[3 * v] - ca[0], pos[3 * v + 1] - ca[1], pos[3 * v + 2] - ca[2]); if (d > far) { far = d; apex = [pos[3 * v], pos[3 * v + 1], pos[3 * v + 2]]; } }
  const axis = [ca[0] - apex[0], ca[1] - apex[1], ca[2] - apex[2]].map(x => x / far);
  return { apex, axis, atrium: ca, length: far };
}

/** Where a vertex sits when squeezed (same maths as the vertex shader; used by the tests). */
export function deform(p, w, s, f) {
  const r = [p[0] - f.apex[0], p[1] - f.apex[1], p[2] - f.apex[2]];
  const along = r[0] * f.axis[0] + r[1] * f.axis[1] + r[2] * f.axis[2];
  const rad = [r[0] - along * f.axis[0], r[1] - along * f.axis[1], r[2] - along * f.axis[2]];
  const pv = [0, 1, 2].map(k => f.apex[k] + f.axis[k] * along * (1 - SHORTEN.length * s.v) + rad[k] * (1 - SHORTEN.width * s.v));
  const pa = [0, 1, 2].map(k => f.atrium[k] + (p[k] - f.atrium[k]) * (1 - SHORTEN.atrium * s.a));
  return [0, 1, 2].map(k => p[k] + w[0] * (pv[k] - p[k]) + w[1] * (pa[k] - p[k]));
}

const VS = `
attribute vec3 aPos; attribute vec3 aNrm; attribute vec2 aBeat; attribute float aFat; attribute float aAO;
uniform mat4 uProj; uniform mat3 uRot; uniform vec3 uApex; uniform vec3 uAxis; uniform vec3 uAtr; uniform vec2 uS; uniform vec4 uK; uniform float uLen;
varying vec3 vN; varying vec3 vP; varying vec3 vObj; varying float vFat; varying float vAO;
vec3 twist(vec3 v, vec3 ax, float ang) { float c = cos(ang), s = sin(ang); return v * c + cross(ax, v) * s + ax * dot(ax, v) * (1.0 - c); }
void main() {
  vec3 r = aPos - uApex; float along = dot(r, uAxis); vec3 rad = r - along * uAxis;
  rad = twist(rad, uAxis, uK.w * uS.y * along / uLen);
  vec3 pv = uApex + uAxis * along * (1.0 - uK.x * uS.y) + rad * (1.0 - uK.y * uS.y);
  vec3 pa = uAtr + (aPos - uAtr) * (1.0 - uK.z * uS.x);
  vec3 p = aPos + aBeat.x * (pv - aPos) + aBeat.y * (pa - aPos);
  vec3 wp = uRot * p; vP = wp; vN = uRot * aNrm; vObj = aPos; vFat = aFat; vAO = aAO;
  gl_Position = uProj * vec4(wp, 1.0);
}`;
const FS = `
precision mediump float;
uniform vec3 uCol; uniform float uWet; uniform float uPulse; uniform float uEye; uniform float uMuscle;
varying vec3 vN; varying vec3 vP; varying vec3 vObj; varying float vFat; varying float vAO;
float h(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float n3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z); }
vec3 lin(vec3 c) { return pow(c, vec3(2.2)); }
void main() {
  vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(vec3(0.0, 0.0, uEye) - vP);
  // Studio lights [J]: warm key from upper left, cool fill from the right, a back light for the rim.
  vec3 L1 = normalize(vec3(-0.5, 0.75, 0.6)), L2 = normalize(vec3(0.8, -0.1, 0.5)), L3 = normalize(vec3(0.3, 0.4, -0.9));
  float grain = n3(vObj * 260.0) * 0.6 + n3(vObj * 700.0) * 0.4;                 // muscle fibre mottling
  float lump = n3(vObj * 330.0) * 0.65 + n3(vObj * 900.0) * 0.35;                 // fat is lobular, not smooth
  float fat = uMuscle * smoothstep(0.3, 0.85, vFat + 0.35 * (lump - 0.5));       // yellow groove fat
  vec3 muscleCol = lin(uCol) * (0.8 + 0.35 * grain);
  vec3 fatCol = lin(vec3(0.95, 0.80, 0.45)) * (0.82 + 0.3 * lump);
  vec3 base = mix(muscleCol, fatCol, fat);
  float ao = mix(0.22, 1.0, vAO);                                                // baked crease shadows
  float wrap = uMuscle > 0.5 ? 0.35 : 0.15;                                      // soft tissue lets light wrap round
  float d1 = max((dot(N, L1) + wrap) / (1.0 + wrap), 0.0), d2 = max(dot(N, L2), 0.0) * 0.35;
  float ndv = max(dot(N, V), 0.0), fres = 0.04 + 0.96 * pow(1.0 - ndv, 5.0);
  vec3 sss = lin(vec3(0.55, 0.06, 0.04)) * pow(1.0 - ndv, 2.5) * (1.0 - fat) * uMuscle * 0.6;   // red light through the edges
  vec3 rim = vec3(0.9, 0.85, 0.8) * pow(max(dot(N, L3), 0.0), 2.0) * pow(1.0 - ndv, 3.0) * 0.5;
  // Wet surface: a sharp highlight and a broad sheen, broken up where the film is thin [J].
  float film = 0.6 + 0.4 * n3(vObj * 120.0), w = uWet * (1.0 + 0.6 * fat);
  float spec = (pow(max(dot(N, normalize(L1 + V)), 0.0), 110.0) * 1.6 + pow(max(dot(N, normalize(L1 + V)), 0.0), 18.0) * 0.08
              + pow(max(dot(N, normalize(L2 + V)), 0.0), 60.0) * 0.5) * w * film * (0.5 + fres * 4.0);
  vec3 c = base * (0.10 * ao + (d1 * 1.25 + d2) * mix(0.55, 1.0, vAO)) + sss * ao + rim * ao + vec3(spec) * vAO;
  c *= 1.0 + 0.18 * uPulse;
  c = c * (2.51 * c + 0.03) / (c * (2.43 * c + 0.59) + 0.14);                    // filmic tone curve (ACES fit)
  gl_FragColor = vec4(pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2)), 1.0);
}`;

function persp(fovY, aspect, near, far) { const f = 1 / Math.tan(fovY / 2), nf = 1 / (near - far); return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0]); }
function rotY(a, tilt) { const c = Math.cos(a), s = Math.sin(a), ct = Math.cos(tilt), st = Math.sin(tilt); // Ry then Rx (column-major)
  return new Float32Array([c, s * st, -s * ct, 0, ct, st, s, -c * st, c * ct]); }

// ---- Time (the "4D" part, QK 17 Dec 2026: "make the heart bigger and 4D"; same sense as js/anatomy-4d.js) ----

/** Words for what the drawing is doing `ms` after a beat (follows cycle(): atria, then ventricles, then rest). */
export function phaseAt(ms, gapMs = 1000) {
  const pr = Math.min(PR_MS, 0.15 * gapMs), sys = Math.min(0.33 * (gapMs - pr), 320);
  return ms < pr ? 'Top chambers squeeze' : ms < pr + sys ? 'Main chambers squeeze' : 'Relax and refill';
}

/** Beats (ms, ascending) inside the last `windowMs` before `now`, as 0..1 positions across the strip (1 = now). */
export function beatTicks(beats, now, windowMs = 10000) {
  return beats.filter(b => b <= now && b > now - windowMs).map(b => 1 - (now - b) / windowMs);
}

/** Replay of recorded beats at recording time `t`: { ms since the last beat, gap to the next, index }. */
export function replayAt(beats, t) {
  if (!beats.length) return { ms: -1, gap: 1000, index: -1 };
  let i = -1; for (let k = 0; k < beats.length && beats[k] <= t; k++) i = k;
  if (i < 0) return { ms: -1, gap: beats.length > 1 ? beats[1] - beats[0] : 1000, index: -1 };
  const gap = i + 1 < beats.length ? beats[i + 1] - beats[i] : i > 0 ? beats[i] - beats[i - 1] : 1000;
  return { ms: t - beats[i], gap, index: i };
}

/** CSS size of the heart [J]: as big as fits the phone width, up to `max` px. */
export function heartSize(viewW = globalThis.innerWidth || 390, max = 280) { return Math.max(150, Math.min(max, Math.round(viewW * 0.72))); }

/**
 * Mounts the 3D heart in `el`. Returns { beat(gapMs), replay(beatsMs), stop(), ready: Promise<boolean> } like mountHeart in
 * js/heartbeat.js (which it falls back to without WebGL or the model).
 * - Live: each beat() plays one cycle; a caption names the phase and a strip shows the last 10 s of beats.
 * - replay(beats): plays the recorded beat times again, with play/pause, a scrubber and quarter speed.
 * - Drag to turn the heart; the slow sway comes back a few seconds after letting go.
 */
export function mountHeart3D(el, { reducedMotion = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches, url = HEART_URL, size = heartSize() } = {}) {
  if (!el) return { beat() {}, replay() {}, stop() {}, ready: Promise.resolve(false) };
  el.innerHTML = `<canvas class="hb-3d" style="width:${size}px;height:${size}px" role="img" aria-label="3D model of a human heart that moves with each pulse beat. Drag to turn it."></canvas>
    <p class="hb-phase" aria-live="off"></p><canvas class="hb-strip" style="width:${size}px;height:28px" aria-hidden="true"></canvas>
    <div class="hb-replay" hidden><button type="button" class="ghost hb-play">Pause</button><input type="range" class="hb-scrub" min="0" max="1000" value="0" aria-label="Move through your recorded beats"><button type="button" class="ghost hb-speed">¼ speed</button></div>
    <p class="hb-label muted small">${HEART_LABEL}</p><p class="hb-credit muted">Heart model: BodyParts3D, © DBCLS, CC BY 4.0</p>`;
  el.hidden = false;
  const canvas = el.querySelector('.hb-3d'), strip = el.querySelector('.hb-strip'), phaseEl = el.querySelector('.hb-phase');
  const dpr = Math.min(globalThis.devicePixelRatio || 1, 2); canvas.width = canvas.height = Math.round(size * dpr);
  strip.width = Math.round(size * dpr); strip.height = Math.round(28 * dpr);
  const gl = canvas.getContext('webgl', { antialias: true, alpha: true, premultipliedAlpha: true });
  let fallback = null, stopped = false, raf = 0, beatAt = -1e9, gap = 1000, draw = () => {};
  const live = [], t0 = performance.now(); // live beat times (ms since mount) for the strip
  let rep = null; // { beats, dur, t, speed, playing, last }
  const toFlat = () => { if (stopped || fallback) return; strip.hidden = true; phaseEl.hidden = true; fallback = mountHeart(el, { reducedMotion }); };
  if (!gl) { toFlat(); return { beat: g => fallback?.beat(g), replay() {}, stop: () => fallback?.stop(), ready: Promise.resolve(false) }; }

  // Turning by touch: yaw/tilt follow the finger; the sway fades out while held and back in 3 s after release [J].
  let yaw = 0.35, tilt = 0.12, drag = null, lastTouch = -1e9, sway = reducedMotion ? 0 : 1;
  canvas.style.touchAction = 'none';
  canvas.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY }; lastTouch = performance.now(); canvas.setPointerCapture?.(e.pointerId); });
  canvas.addEventListener('pointermove', e => { if (!drag) return; yaw += (e.clientX - drag.x) * 0.012; tilt = Math.max(-1.2, Math.min(1.2, tilt + (e.clientY - drag.y) * 0.012)); drag = { x: e.clientX, y: e.clientY }; lastTouch = performance.now(); });
  const up = () => { drag = null; lastTouch = performance.now(); };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);

  const sctx = strip.getContext('2d');
  const drawStrip = (ticks, cur) => {
    if (!sctx) return; const W = strip.width, H = strip.height; sctx.clearRect(0, 0, W, H);
    sctx.fillStyle = 'rgba(255,255,255,.12)'; sctx.fillRect(0, H / 2 - dpr / 2, W, dpr);
    for (const x of ticks) { sctx.fillStyle = `rgba(230,60,70,${0.35 + 0.65 * x})`; sctx.fillRect(Math.round(x * (W - 2 * dpr)), 3 * dpr, 2 * dpr, H - 6 * dpr); }
    if (cur != null) { sctx.fillStyle = 'rgba(255,255,255,.85)'; sctx.fillRect(Math.round(cur * (W - dpr)), 0, dpr, H); }
  };

  const ready = (async () => {
    const buf = await (await fetch(url)).arrayBuffer();
    if (stopped) return false;
    const { meshes } = parseHeartGLB(buf), frame = heartFrame(meshes.muscle);
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    gl.useProgram(prog);
    const U = n => gl.getUniformLocation(prog, n), A = n => gl.getAttribLocation(prog, n);
    const uint = gl.getExtension('OES_element_index_uint');
    const parts = Object.entries(meshes).map(([name, m]) => {
      const vb = k => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, m[k], gl.STATIC_DRAW); return b; };
      const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.idx, gl.STATIC_DRAW);
      const big = m.idx instanceof Uint32Array; if (big && !uint) return null;
      if (!m.fat) m.fat = new Float32Array(m.pos.length / 3);
      if (!m.ao) m.ao = new Float32Array(m.pos.length / 3).fill(1);
      return { name, pos: vb('pos'), nrm: vb('nrm'), beat: vb('beat'), fat: vb('fat'), ao: vb('ao'), ib, n: m.idx.length, type: big ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT };
    }).filter(Boolean);
    const attr = (loc, b, n) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, n, gl.FLOAT, false, 0, 0); };
    gl.uniform3fv(U('uApex'), frame.apex); gl.uniform3fv(U('uAxis'), frame.axis); gl.uniform3fv(U('uAtr'), frame.atrium); gl.uniform1f(U('uLen'), frame.length);
    gl.uniform4f(U('uK'), reducedMotion ? 0 : SHORTEN.length, reducedMotion ? 0 : SHORTEN.width, reducedMotion ? 0 : SHORTEN.atrium, reducedMotion ? 0 : SHORTEN.twistRad);
    gl.enable(gl.DEPTH_TEST); gl.clearColor(0, 0, 0, 0);
    const DIST = 0.30; let lastPhase = ''; gl.uniform1f(U('uEye'), DIST);
    draw = () => {
      if (stopped) return;
      const now = performance.now(); let ms, g;
      if (rep) { // replaying the recording
        const dt = Math.min(100, now - rep.last); rep.last = now;
        if (rep.playing) { rep.t += dt * rep.speed; if (rep.t > rep.dur) rep.t = rep.beats[0]; rep.scrub.value = String(Math.round(1000 * rep.t / rep.dur)); }
        const r = replayAt(rep.beats, rep.t); ms = r.ms < 0 ? 1e9 : r.ms; g = r.gap;
        drawStrip(beatTicks(rep.beats, rep.t + 5000, 10000), 0.5);
      } else { ms = now - beatAt; g = gap; drawStrip(beatTicks(live, now - t0), null); }
      const s = cycle(ms, g), ph = ms > g * 1.6 ? '' : phaseAt(ms, g);
      if (ph !== lastPhase) { phaseEl.textContent = ph; lastPhase = ph; }
      if (!reducedMotion) sway += ((drag || now - lastTouch < 3000 ? 0 : 1) - sway) * 0.03;
      const y = yaw + sway * 0.45 * Math.sin((now - t0) / 2600);
      gl.viewport(0, 0, canvas.width, canvas.height); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniformMatrix3fv(U('uRot'), false, rotY(y, tilt));
      gl.uniform2f(U('uS'), s.a, s.v); gl.uniform1f(U('uPulse'), reducedMotion ? s.v : 0);
      for (const p of parts) {
        attr(A('aPos'), p.pos, 3); attr(A('aNrm'), p.nrm, 3); attr(A('aBeat'), p.beat, 2); attr(A('aFat'), p.fat, 1); attr(A('aAO'), p.ao, 1);
        gl.uniform3fv(U('uCol'), TISSUE[p.name] || TISSUE.muscle); gl.uniform1f(U('uWet'), p.name === 'muscle' ? 0.6 : 0.45); gl.uniform1f(U('uMuscle'), p.name === 'muscle' ? 1 : 0);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, p.ib); gl.drawElements(gl.TRIANGLES, p.n, p.type, 0);
      }
      raf = requestAnimationFrame(draw);
    };
    // camera: move the model back along -Z (the projection looks down -Z)
    const T = persp(0.62, 1, 0.05, 2); T[14] = T[10] * -DIST + T[14]; T[15] = DIST; // proj × translate(0, 0, -DIST)
    gl.uniformMatrix4fv(U('uProj'), false, T);
    draw();
    return true;
  })().catch(() => { toFlat(); return false; });

  const onVis = () => { if (document.hidden) cancelAnimationFrame(raf); else if (!fallback && !stopped) { cancelAnimationFrame(raf); if (rep) rep.last = performance.now(); raf = requestAnimationFrame(draw); } };
  document.addEventListener('visibilitychange', onVis);
  return {
    ready,
    beat(gapMs = 1000) { if (fallback) return fallback.beat(gapMs); const now = performance.now(); if (now - beatAt < 250) return; beatAt = now; gap = gapMs; live.push(now - t0); if (live.length > 200) live.shift(); },
    /** Play recorded beat times (ms, ascending, at least 2) again, with controls. */
    replay(beats) {
      if (fallback || !beats || beats.length < 2) return false;
      const b = beats.map(x => x - beats[0]), box = el.querySelector('.hb-replay'), scrub = box.querySelector('.hb-scrub');
      const play = box.querySelector('.hb-play'), speed = box.querySelector('.hb-speed');
      rep = { beats: b, dur: b[b.length - 1] + 400, t: 0, speed: 1, playing: !reducedMotion, last: performance.now(), scrub };
      box.hidden = false; play.textContent = rep.playing ? 'Pause' : 'Play';
      play.onclick = () => { rep.playing = !rep.playing; play.textContent = rep.playing ? 'Pause' : 'Play'; };
      speed.onclick = () => { rep.speed = rep.speed === 1 ? 0.25 : 1; speed.textContent = rep.speed === 1 ? '¼ speed' : 'Normal speed'; };
      scrub.oninput = () => { rep.t = rep.dur * Number(scrub.value) / 1000; };
      return true;
    },
    stop() { stopped = true; cancelAnimationFrame(raf); document.removeEventListener('visibilitychange', onVis); if (fallback) fallback.stop(); else { el.hidden = true; el.innerHTML = ''; } gl.getExtension('WEBGL_lose_context')?.loseContext(); },
  };
}
