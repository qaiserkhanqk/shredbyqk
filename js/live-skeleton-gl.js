// Live skeleton over the camera: the drawing (live skeleton brief, 26 Dec 2026). A transparent WebGL2 picture laid over
// the camera picture, in the camera picture's own pixels: no backdrop, no floor, no orbit (js/skeleton3d.js keeps those
// for the replay and is unchanged). Display only.
// Bones and muscles: BodyParts3D, © The Database Center for Life Science, CC BY 4.0 (models/skeleton/).
//
// Like an X-ray, nothing hides anything: bones cross and add up, with the person showing through. A joint the camera
// cannot see is not drawn at all (js/live-skeleton.js).
import { pixelProjection, LIVE_SEGS } from './live-skeleton.js';

// The look is an X-ray (QK, 26 Dec 2026, from a reel they sent: "I wanted it like this"), in place of the solid ivory of
// the first drawing: bright thin edges, see-through middles, bones showing through each other, the real person under it.
// Parts made of many bones one behind another would add up to plain white, so each layer there is fainter [J].
const THIN = { head: 0.3, neck: 0.65, lumbar: 0.8, torso: 0.85 };
export const LIVE_COLORS = Object.freeze({ bone: [0.80, 0.91, 1.0], edge: [0.97, 0.99, 1.0], main: [1.0, 0.52, 0.27], also: [0.86, 0.50, 0.34] }); // cold white, warm copper
const HEAD = `#version 300 es
precision highp float;`;
const TAIL = `vW = w.xyz; vN = mat3(m) * aNrm; gl_Position = uVP * w; }`;
const BVS = `${HEAD}
in vec3 aPos; in vec3 aNrm; uniform mat4 uM[3]; uniform mat4 uVP; out vec3 vN; out vec3 vW; invariant gl_Position;
void main(){ mat4 m = uM[0]; vec4 w = m * vec4(aPos, 1.0); ${TAIL}`;
const MVS = `${HEAD}
in vec3 aPos; in vec3 aNrm; in vec2 aSeg; in float aW; uniform mat4 uM[3]; uniform mat4 uVP; out vec3 vN; out vec3 vW; invariant gl_Position;
void main(){ mat4 m = uM[int(aSeg.x + 0.5)] * aW + uM[int(aSeg.y + 0.5)] * (1.0 - aW); vec4 w = m * vec4(aPos, 1.0); ${TAIL}`;
const FS = `${HEAD}
in vec3 vN; in vec3 vW; uniform vec3 uBase; uniform vec3 uEdge; uniform float uAlpha; uniform float uGlow; out vec4 o;
void main(){
  float a = uAlpha;
  float nz = abs(normalize(vN).z), rim = pow(1.0 - nz, 1.7);   // the camera looks straight along z
  float d = (0.13 + 0.80 * rim) * a * (1.0 + 0.35 * uGlow);     // more bone along the line of sight at the edges
  vec3 c = mix(uBase, uEdge, rim * 0.8);
  o = vec4(c * d, d * 0.62);                                    // light added, the picture under it only a little darker
}`;

/**
 * Make the picture. glb: parseGLB of the bones. Returns null without WebGL2; throws when the shaders cannot be built
 * (the caller then keeps the ordinary lines). opts.contextAttributes is for tests.
 */
export function createLiveRenderer(canvas, glb, { onLost = null } = {}) {
  const gl = canvas.getContext?.('webgl2', { alpha: true, premultipliedAlpha: true, antialias: true, depth: true, stencil: false, preserveDrawingBuffer: false, powerPreference: 'default' });
  if (!gl) return null;
  let dead = false; const made = { buffers: [], vaos: [], programs: [], shaders: [] };
  const lost = e => { e.preventDefault?.(); if (dead) return; dead = true; onLost?.(); };
  canvas.addEventListener?.('webglcontextlost', lost);
  const program = vs => {
    const p = gl.createProgram(); made.programs.push(p);
    for (const [t, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, FS]]) { const s = gl.createShader(t); made.shaders.push(s); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error('live skeleton shader: ' + gl.getShaderInfoLog(s)); gl.attachShader(p, s); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('live skeleton program: ' + gl.getProgramInfoLog(p));
    const L = {}; return { p, u: n => (n in L ? L[n] : (L[n] = gl.getUniformLocation(p, n))) };
  };
  const upload = (prog, m, attrs) => {
    const vao = gl.createVertexArray(); made.vaos.push(vao); gl.bindVertexArray(vao);
    for (const [name, data, size] of attrs) {
      const loc = gl.getAttribLocation(prog.p, name), b = gl.createBuffer(); made.buffers.push(b); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      if (loc >= 0) { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0); }
    }
    const ib = gl.createBuffer(); made.buffers.push(ib); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.idx, gl.STATIC_DRAW); gl.bindVertexArray(null);
    return { vao, n: m.idx.length, type: m.idx instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, segs: m.segs };
  };
  const release = () => { for (const b of made.buffers) gl.deleteBuffer(b); for (const v of made.vaos) gl.deleteVertexArray(v); for (const p of made.programs) gl.deleteProgram(p); for (const s of made.shaders) gl.deleteShader(s); for (const k in made) made[k].length = 0; };
  let B, M = null; const bones = {}, muscles = {};
  try { B = program(BVS); for (const n of LIVE_SEGS) { const m = glb.segments[n]; if (m) bones[n] = upload(B, m, [['aPos', m.pos, 3], ['aNrm', m.nrm, 3]]); } }
  catch (e) { release(); canvas.removeEventListener?.('webglcontextlost', lost); throw e; }
  const MM = new Float32Array(48);
  // A muscle that ends on a hand, a foot or the neck follows the part next to it when that end is not on show.
  const stand = { handL: 'forearmL', handR: 'forearmR', footL: 'shankL', footR: 'shankR', neck: 'torso', head: 'torso' };
  const begin = (pr, f, vp) => { gl.useProgram(pr.p); gl.uniformMatrix4fv(pr.u('uVP'), false, vp); gl.uniform3fv(pr.u('uEdge'), LIVE_COLORS.edge); };
  return {
    gl, get lost() { return dead || gl.isContextLost(); },
    addMuscles(mglb, names) { if (dead) return 0; M ||= program(MVS); for (const n of names) { const m = mglb.segments[n]; if (m?.slots && !muscles[n]) muscles[n] = upload(M, m, [['aPos', m.pos, 3], ['aNrm', m.nrm, 3], ['aSeg', m.slots, 2], ['aW', m.wt, 1]]); } return Object.keys(muscles).length; },
    clear() { if (dead) return; gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); },
    /** frame: js/live-skeleton.js push(). size: the camera picture. only: parts to show (null: all). targets: { main, also } muscle names. */
    draw(frame, { w, h, only = null, emph = [], targets = null, alpha = 0.88 } = {}) {
      if (dead) return 0;
      gl.viewport(0, 0, canvas.width, canvas.height); gl.colorMask(true, true, true, true); gl.depthMask(true); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const names = Object.keys(frame.segs).filter(n => bones[n] && (!only || only.includes(n))); if (!names.length) return 0;
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); // an X-ray: both sides of every bone add up
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      const vp = pixelProjection(w, h, frame.scale); begin(B, frame, vp); gl.uniform3fv(B.u('uBase'), LIVE_COLORS.bone);
      for (const n of names) {
        const s = frame.segs[n], on = emph.includes(n); MM.set(s.mat, 0); gl.uniformMatrix4fv(B.u('uM'), false, MM);
        gl.uniform1f(B.u('uAlpha'), s.alpha * (THIN[n] || 1) * (on ? Math.min(1, alpha + 0.12) : alpha)); gl.uniform1f(B.u('uGlow'), on ? 1 : 0);
        gl.bindVertexArray(bones[n].vao); gl.drawElements(gl.TRIANGLES, bones[n].n, bones[n].type, 0);
      }
      if (targets && M) {
        begin(M, frame, vp); gl.uniform1f(M.u('uGlow'), 0); gl.uniform3fv(M.u('uEdge'), [1, 0.80, 0.62]);
        const list = [['main', 0.62], ['also', 0.4]].flatMap(([k, a]) => (targets[k] || []).map(n => [n, a, LIVE_COLORS[k]])).filter(([n]) => muscles[n] && muscles[n].segs.every(s => names.includes(s) || names.includes(stand[s])));
        for (const [n, a, colour] of list) {
          const m = muscles[n], own = m.segs.map(s => (frame.segs[s] ? s : stand[s])); for (let i = 0; i < 3; i++) MM.set(frame.segs[own[i] || own[0]].mat, i * 16);
          gl.uniformMatrix4fv(M.u('uM'), false, MM); gl.uniform3fv(M.u('uBase'), colour); gl.uniform1f(M.u('uAlpha'), a * Math.min(...own.map(s => frame.segs[s].alpha)));
          gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.n, m.type, 0);
        }
      }
      gl.bindVertexArray(null); return names.length;
    },
    /** Give the graphics memory back. Safe to call twice and after a lost context. */
    destroy() { canvas.removeEventListener?.('webglcontextlost', lost); if (!dead) { try { release(); gl.getExtension('WEBGL_lose_context')?.loseContext(); } catch {} } dead = true; },
  };
}
