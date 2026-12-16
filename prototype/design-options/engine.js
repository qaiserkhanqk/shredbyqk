// Small WebGL2 engine for the design prototypes (16 Dec 2026). No library: the app already draws its anatomical
// skeleton with plain WebGL2 (js/skeleton3d.js), so the prototypes reuse its GLB reader and pose solver and add simple
// shapes (torus, sphere, box, rod). Transparent canvas, so each direction's own background shows through.
// Renders only when something changes (call stage.dirty()), and stops when off screen or the tab is hidden.
let SK = null; // the app's skeleton code (js/skeleton3d.js), loaded only when a skeleton is shown

const VS = `#version 300 es
in vec3 aPos; in vec3 aNrm; uniform mat4 uModel; uniform mat4 uVP; out vec3 vN; out vec3 vW;
void main(){ vec4 w = uModel * vec4(aPos,1.0); vW = w.xyz; vN = mat3(uModel) * aNrm; gl_Position = uVP * w; }`;
const FS = `#version 300 es
precision highp float; in vec3 vN; in vec3 vW; uniform vec3 uEye; uniform vec3 uBase; uniform vec3 uRim; uniform float uAlpha;
uniform float uGloss; uniform float uEmit; uniform float uAmb; out vec4 o;
void main(){
  vec3 n = normalize(vN); vec3 v = normalize(uEye - vW); if (dot(n,v) < 0.0) n = -n;
  vec3 key = normalize(vec3(-0.45, 0.8, 0.55)), fill = normalize(vec3(0.7, 0.25, 0.45));
  float wk = max((dot(n,key)+0.25)/1.25, 0.0), wf = max((dot(n,fill)+0.4)/1.4, 0.0), hemi = 0.5 + 0.5*n.y;
  vec3 h = normalize(key + v); float spec = pow(max(dot(n,h),0.0), mix(18.0, 90.0, uGloss)) * mix(0.12, 0.55, uGloss);
  float rim = pow(1.0 - max(dot(n,v),0.0), 3.0);
  vec3 c = uBase * (uAmb + 0.66*wk + 0.2*wf + 0.16*hemi) + vec3(spec) + rim * uRim * 0.45 + uBase * uEmit;
  o = vec4(c * uAlpha, uAlpha);
}`;
const SVS = `#version 300 es
in vec2 aP; uniform mat4 uVP; uniform vec3 uC; uniform float uR; out vec2 vP; void main(){ vP = aP; gl_Position = uVP * vec4(aP.x*uR+uC.x, uC.y, aP.y*uR+uC.z, 1.0); }`;
const SFS = `#version 300 es
precision highp float; in vec2 vP; uniform float uK; out vec4 o; void main(){ float a = smoothstep(1.0, 0.0, length(vP)) * uK; o = vec4(0.0,0.0,0.0,a); }`;

/* ---------- maths (column-major 4×4) ---------- */
export const M = {
  I: () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
  mul(a, b) { const o = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; },
  T: (x, y, z) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1],
  S: (x, y = x, z = x) => [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1],
  RY: a => { const c = Math.cos(a), s = Math.sin(a); return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]; },
  RX: a => { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]; },
  RZ: a => { const c = Math.cos(a), s = Math.sin(a); return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; },
  chain: (...ms) => ms.reduce((a, b) => M.mul(a, b)),
  persp(fov, asp, n, f) { const t = 1 / Math.tan(fov / 2); return [t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]; },
  look(e, c, u) {
    const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const nrm = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const z = nrm(sub(e, c)), x = nrm(crs(u, z)), y = crs(z, x);
    return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1];
  },
};
export const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
/** Orbit camera: yaw/pitch in degrees around a target. */
export function orbitCam({ yaw = 0, pitch = 10, dist = 4, target = [0, 0, 0], fov = 32, aspect = 1 }) {
  const a = yaw * Math.PI / 180, b = pitch * Math.PI / 180;
  const eye = [target[0] + dist * Math.sin(a) * Math.cos(b), target[1] + dist * Math.sin(b), target[2] + dist * Math.cos(a) * Math.cos(b)];
  return { eye, vp: M.mul(M.persp(fov * Math.PI / 180, aspect, 0.05, 40), M.look(eye, target, [0, 1, 0])) };
}

/* ---------- geometry: { pos, nrm, idx } ---------- */
function grid(nu, nv, f) { // f(u,v) → [p, n], u,v in 0..1
  const pos = [], nrm = [], idx = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const [p, n] = f(i / nu, j / nv); pos.push(...p); nrm.push(...n); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  return { pos: new Float32Array(pos), nrm: new Float32Array(nrm), idx: new Uint16Array(idx) };
}
/** Torus in the XY plane facing +Z; arc from a0 to a1 (fraction of a turn, starting at 12 o'clock, clockwise). */
export const torus = (R = 1, r = 0.12, a0 = 0, a1 = 1, nu = 96, nv = 20) => grid(Math.max(4, Math.round(nu * (a1 - a0))), nv, (u, v) => {
  const t = Math.PI / 2 - (a0 + (a1 - a0) * u) * 2 * Math.PI, p = v * 2 * Math.PI;
  const c = [Math.cos(t), Math.sin(t), 0], n = [c[0] * Math.cos(p), c[1] * Math.cos(p), Math.sin(p)];
  return [[c[0] * R + n[0] * r, c[1] * R + n[1] * r, n[2] * r], n];
});
export const sphere = (r = 1, nu = 40, nv = 24) => grid(nu, nv, (u, v) => {
  const t = u * 2 * Math.PI, p = v * Math.PI, n = [Math.sin(p) * Math.cos(t), Math.cos(p), Math.sin(p) * Math.sin(t)];
  return [n.map(x => x * r), n];
});
/** Rounded-looking box: a superellipsoid, so edges catch the light. */
export const box = (w = 1, h = 1, d = 1, e = 0.18) => grid(32, 20, (u, v) => {
  const t = u * 2 * Math.PI - Math.PI, p = v * Math.PI - Math.PI / 2;
  const sg = (x, k) => Math.sign(x) * Math.abs(x) ** k, ce = Math.cos(p), se = Math.sin(p), ct = Math.cos(t), st = Math.sin(t);
  const x = sg(ce, e) * sg(ct, e), y = sg(se, e), z = sg(ce, e) * sg(st, e);
  const n = [sg(ce, 2 - e) * sg(ct, 2 - e) / w, sg(se, 2 - e) / h, sg(ce, 2 - e) * sg(st, 2 - e) / d], l = Math.hypot(...n) || 1;
  return [[x * w / 2, y * h / 2, z * d / 2], n.map(q => q / l)];
});
/** Cylinder along +Y, height 1, radius 1. */
export const rod = (nu = 18) => grid(nu, 1, (u, v) => { const t = u * 2 * Math.PI; return [[Math.cos(t), v, Math.sin(t)], [Math.cos(t), 0, Math.sin(t)]]; });
/** Model matrix placing a unit rod between points a and b with radius r. */
export function rodBetween(a, b, r) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...d) || 1e-6, y = d.map(v => v / L);
  const ref = Math.abs(y[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const x = [y[1] * ref[2] - y[2] * ref[1], y[2] * ref[0] - y[0] * ref[2], y[0] * ref[1] - y[1] * ref[0]], lx = Math.hypot(...x); x.forEach((v, i) => x[i] = v / lx);
  const z = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
  return [x[0] * r, x[1] * r, x[2] * r, 0, y[0] * L, y[1] * L, y[2] * L, 0, z[0] * r, z[1] * r, z[2] * r, 0, a[0], a[1], a[2], 1];
}

/* ---------- stage ---------- */
/**
 * stage = makeStage(canvas, draw): draw(t) returns { cam, items:[{mesh, model, color, alpha, gloss, emit}], shadows:[{c:[x,y,z], r, k}] }.
 * Returns null without WebGL2 (the page shows its flat fallback).
 */
export function makeStage(canvas, frame, { rim = [0.6, 0.65, 0.75], amb = 0.18, maxDpr = 2 } = {}) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true });
  if (!gl) return null;
  const prog = (vs, fs) => {
    const p = gl.createProgram();
    for (const [t, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); }
    gl.linkProgram(p); return p;
  };
  const P = prog(VS, FS), S = prog(SVS, SFS), L = {}, U = (p, n) => (L[n + (p === S ? 's' : '')] ??= gl.getUniformLocation(p, n));
  const svao = gl.createVertexArray(); gl.bindVertexArray(svao);
  const sb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, sb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const sl = gl.getAttribLocation(S, 'aP'); gl.enableVertexAttribArray(sl); gl.vertexAttribPointer(sl, 2, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(null);
  const mesh = g => {
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    for (const [name, data] of [['aPos', g.pos], ['aNrm', g.nrm]]) {
      const loc = gl.getAttribLocation(P, name), b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 3, gl.FLOAT, false, 0, 0);
    }
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, g.idx, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return { vao, n: g.idx.length, type: g.idx instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT };
  };
  let need = true, raf = 0, visible = true, anim = 0, last = 0;
  const times = [];
  const size = () => {
    const dpr = Math.min(maxDpr, devicePixelRatio || 1), w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  };
  function render(t) {
    raf = 0; if (!visible || document.hidden) return;
    const t0 = performance.now(); size();
    const { cam, items = [], shadows = [] } = frame(t, canvas.width / Math.max(1, canvas.height));
    gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (shadows.length) {
      gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(S); gl.uniformMatrix4fv(U(S, 'uVP'), false, cam.vp); gl.bindVertexArray(svao);
      for (const s of shadows) { gl.uniform3fv(U(S, 'uC'), s.c); gl.uniform1f(U(S, 'uR'), s.r); gl.uniform1f(U(S, 'uK'), s.k ?? 0.35); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    }
    gl.enable(gl.DEPTH_TEST); gl.useProgram(P);
    gl.uniformMatrix4fv(U(P, 'uVP'), false, cam.vp); gl.uniform3fv(U(P, 'uEye'), cam.eye); gl.uniform3fv(U(P, 'uRim'), rim); gl.uniform1f(U(P, 'uAmb'), amb);
    const solid = items.filter(i => (i.alpha ?? 1) >= 1), glass = items.filter(i => (i.alpha ?? 1) < 1);
    const one = i => {
      gl.uniformMatrix4fv(U(P, 'uModel'), false, i.model); gl.uniform3fv(U(P, 'uBase'), i.color); gl.uniform1f(U(P, 'uAlpha'), i.alpha ?? 1);
      gl.uniform1f(U(P, 'uGloss'), i.gloss ?? 0.3); gl.uniform1f(U(P, 'uEmit'), i.emit ?? 0);
      gl.bindVertexArray(i.mesh.vao); gl.drawElements(gl.TRIANGLES, i.mesh.n, i.mesh.type, 0);
    };
    gl.disable(gl.BLEND); solid.forEach(one);
    if (glass.length) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); glass.forEach(one); gl.depthMask(true); }
    gl.bindVertexArray(null);
    times.push(performance.now() - t0); if (times.length > 60) times.shift();
    if (need || anim > t) { need = false; raf = requestAnimationFrame(render); }
  }
  const kick = () => { if (!raf) raf = requestAnimationFrame(render); };
  new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible) kick(); }).observe(canvas);
  document.addEventListener('visibilitychange', kick);
  addEventListener('resize', () => { need = true; kick(); });
  return {
    gl, mesh,
    dirty() { need = true; kick(); },
    /** Keep animating for ms milliseconds (springs, autoplay). */
    run(ms) { anim = Math.max(anim, performance.now() + ms); kick(); },
    stats: () => ({ msPerFrame: times.length ? +(times.reduce((a, b) => a + b, 0) / times.length).toFixed(2) : null }),
    destroy() { try { gl.getExtension('WEBGL_lose_context')?.loseContext(); } catch {} },
  };
}

/* ---------- the app's anatomical skeleton ---------- */
const BASE = new URL('../../', import.meta.url).href;
/** Load the bundled BodyParts3D skeleton (light level: 78k triangles) and upload it to a stage. */
export async function loadSkeletonInto(stage, lod = 'low') {
  SK ??= await import('../../js/skeleton3d.js');
  const manifest = await (await fetch(BASE + 'models/skeleton/manifest.json')).json();
  const file = lod === 'high' ? 'models/skeleton/skeleton.glb' : manifest.lods[lod].file;
  const glb = SK.parseGLB(await (await fetch(BASE + file)).arrayBuffer());
  const meshes = Object.fromEntries(Object.entries(glb.segments).map(([k, m]) => [k, stage.mesh(m)]));
  return { manifest, meshes };
}
/** A squat at depth d (0 standing … 1 bottom), as joint angles for the app's own pose solver. Display only. */
export function squatPose(manifest, d) {
  const a = { hipL: 95 * d, hipR: 95 * d, kneeL: 110 * d, kneeR: 110 * d, ankleL: 28 * d, ankleR: 28 * d, trunkLean: 38 * d, elbowL: 10, elbowR: 10 };
  const sol = SK.solveFromAngles(manifest, { a });
  sol.estimated = new Set();
  return sol;
}
export const ATTRIBUTION = 'Skeleton: BodyParts3D, © The Database Center for Life Science, CC BY 4.0';
