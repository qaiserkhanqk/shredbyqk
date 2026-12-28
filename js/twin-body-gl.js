// Draws the member's twin (js/twin-body.js) with WebGL 2: one mesh, soft studio light, a fitted training suit, the
// member's own face when there is one, and glowing areas. See-through background. It holds nothing after destroy().
import { normalsOf } from './twin-body.js';
export const MAX_GLOW = 8;
const VS = `#version 300 es
in vec3 aPos; in vec3 aNrm; in vec3 aFace; in float aPart; uniform mat4 uVP; uniform float uYaw; out vec3 vN; out vec3 vP; out vec3 vO; out vec3 vF; flat out int vK;
void main(){ float c=cos(uYaw), s=sin(uYaw); mat3 R=mat3(c,0.,-s, 0.,1.,0., s,0.,c); vec3 p=R*aPos; vP=p; vO=aPos; vN=R*aNrm; vF=aFace; vK=int(aPart+.5); gl_Position=uVP*vec4(p,1.); }`;
const FS = `#version 300 es
precision highp float; in vec3 vN; in vec3 vP; in vec3 vO; in vec3 vF; flat in int vK; out vec4 o;
uniform vec3 uEye,uSkin,uHair,uSuit,uIris,uScarf,uLine; uniform vec3 uEyes[2]; uniform sampler2D uTex; uniform float uHasFace,uTime; uniform int uN; uniform vec4 uG[${MAX_GLOW}]; uniform vec3 uGC[${MAX_GLOW}];
vec3 lin(vec3 c){return pow(c,vec3(2.2));}
void main(){
  vec3 V=normalize(uEye-vP), N=normalize(vN); if(dot(N,V)<0.) N=-N;
  vec3 K=normalize(vec3(-.55,.75,.8)), L=normalize(vec3(.9,.25,.55)), B=normalize(vec3(.35,.5,-1.));
  float k=dot(N,K), f=max(dot(N,L),0.), rim=pow(1.-max(dot(N,V),0.),3.), back=max(dot(N,B),0.);
  vec3 c; float spec=0.;
  if(vK==0){ c=lin(uSuit); float arm=smoothstep(.25,.55,vF.x), leg=(1.-arm)*(1.-smoothstep(uLine.x-.006,uLine.x+.006,vO.y)), shoe=1.-smoothstep(uLine.y-.004,uLine.y+.004,vO.y), sole=1.-smoothstep(.016,.020,vO.y); c=mix(c,c*.42,leg); c=mix(c,vec3(.55,.56,.58),shoe); c=mix(c,vec3(.03),sole); float trim=smoothstep(uLine.z-.004,uLine.z,vO.y)*(1.-smoothstep(uLine.z+.006,uLine.z+.010,vO.y))+(1.-arm)*.9*exp(-pow((vO.y-uLine.x)/.0045,2.)); c=mix(c,vec3(.52,.40,.20),clamp(trim,0.,1.)); float w=clamp((k+.25)/1.25,0.,1.); vec3 H=normalize(K+V); spec=pow(max(dot(N,H),0.),18.)*.07;
    c=c*(.26+1.25*w)+c*f*.45+vec3(.62,.72,.95)*(rim*.24+back*rim*.8)*.6+spec; }
  else if(vK==1||vK==2){
    vec3 a=lin(uSkin); if(vK==1&&uHasFace>.5) a=mix(a,lin(texture(uTex,vF.xy).rgb),vF.z);
    if(vK==2){ vec3 e=vO.x>0.?uEyes[0]:uEyes[1]; float d=length(vO.xy-e.xy); a=mix(lin(uIris),vec3(.72,.70,.68),smoothstep(.0052,.0062,d)); a=mix(vec3(.01),a,smoothstep(.0020,.0028,d)); }
    vec3 w=clamp((vec3(k)+vec3(.45,.28,.22))/vec3(1.45,1.28,1.22),0.,1.); vec3 H=normalize(K+V); spec=pow(max(dot(N,H),0.),vK==2?90.:22.)*(vK==2?.6:.07);
    c=a*(.17+1.02*w)+a*f*.28+vec3(.9,.8,.7)*rim*.10+vec3(.62,.72,.95)*back*rim*.35+spec; }
  else if(vK<5){ float s=.5+.5*sin(vF.x*620.+sin(vF.y*7.)*2.); s=mix(s,.5+.5*sin(vF.x*233.+1.7),.5); vec3 H=normalize(K+V); c=lin(uHair)*(.55+.75*s)*(.35+.95*max(k,0.)+f*.3)+lin(uHair+.25)*pow(max(dot(N,H),0.),10.)*(.10+.25*s)+vec3(.62,.72,.95)*rim*.08; }
  else { c=lin(uScarf); float w=clamp((k+.3)/1.3,0.,1.); float s=.5+.5*sin(vF.y*40.+vF.x*18.); c=c*(.22+1.0*w)*(.88+.12*s)+c*f*.3+vec3(.62,.72,.95)*rim*.14; }
  float beat=.86+.14*sin(uTime*2.2);
  for(int i=0;i<uN;i++){ float d=length(vO-uG[i].xyz)/uG[i].w; float g=exp(-d*d*1.6)*beat; vec3 q=lin(uGC[i]); c=mix(c,q*1.05,g*.80)+q*g*(.22+rim*.9); }
  c=c/(1.+c*.18); o=vec4(pow(c,vec3(1./2.2)),1.);
}`;
const persp = (fov, asp, n, f) => { const t = 1 / Math.tan(fov / 2); return [t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]; };
const mul = (a, b) => { const o = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
/** Looking at a height from the front, a little above or below it. */
export function viewOf({ target = 0.86, dist = 4.3, rise = 0.12, fov = 24, aspect = 0.7 } = {}) {
  const e = [0, target + rise, dist], z = [0, rise, dist], l = Math.hypot(...z), Z = z.map(v => v / l), Y = [0, Z[2], -Z[1]]; // X is always sideways
  const view = [1, 0, 0, 0, 0, Y[1], Z[1], 0, 0, Y[2], Z[2], 0, 0, -(Y[1] * e[1] + Y[2] * e[2]), -(Z[1] * e[1] + Z[2] * e[2]), 1];
  return { eye: e, vp: mul(persp(fov * Math.PI / 180, aspect, 0.1, 20), view) };
}
/** A point on the body → where it is on the picture (0 to 1), turned by yaw, and whether it faces the member. */
export function onPicture(vp, p, yaw = 0) { const c = Math.cos(yaw), s = Math.sin(yaw), q = [c * p[0] + s * p[2], p[1], -s * p[0] + c * p[2]], w = vp[3] * q[0] + vp[7] * q[1] + vp[11] * q[2] + vp[15]; return { x: ((vp[0] * q[0] + vp[4] * q[1] + vp[8] * q[2] + vp[12]) / w + 1) / 2, y: (1 - (vp[1] * q[0] + vp[5] * q[1] + vp[9] * q[2] + vp[13]) / w) / 2, front: q[2] }; }

export function createTwinRenderer(canvas, body) {
  const gl = canvas.getContext?.('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true }); if (!gl) return null;
  const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
  const P = gl.createProgram(); gl.attachShader(P, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(P, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(P); if (!gl.getProgramParameter(P, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(P));
  const U = n => gl.getUniformLocation(P, n), u = Object.fromEntries(['uVP', 'uYaw', 'uEye', 'uSkin', 'uHair', 'uSuit', 'uIris', 'uScarf', 'uLine', 'uEyes', 'uTex', 'uHasFace', 'uTime', 'uN', 'uG', 'uGC'].map(n => [n, U(n)]));
  const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
  const buf = {}; for (const [n, k] of [['aPos', 3], ['aNrm', 3], ['aFace', 3], ['aPart', 1]]) { const l = gl.getAttribLocation(P, n); buf[n] = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf[n]); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, k, gl.FLOAT, false, 0, 0); }
  const fill = (n, d) => { gl.bindBuffer(gl.ARRAY_BUFFER, buf[n]); gl.bufferData(gl.ARRAY_BUFFER, d, gl.DYNAMIC_DRAW); };
  const part = new Float32Array(body.points); body.parts.forEach((p, i) => part.fill(i, p.v[0], p.v[0] + p.v[1])); fill('aPart', part); const plain = new Float32Array(body.points * 3); for (let i = 0; i < body.points; i++) { plain[i * 3] = body.strands[i * 2] / 255; plain[i * 3 + 1] = body.strands[i * 2 + 1] / 255; } fill('aFace', plain);
  const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, body.idx, gl.STATIC_DRAW);
  let tex = null, joints = null, dead = false; const WEAR = ['short', 'long', 'scarf'];
  return {
    gl,
    setShape({ pos, joints: j }) { fill('aPos', pos); fill('aNrm', normalsOf(pos, body.idx)); joints = j; },
    /** face: { uv: Float32Array (u, v, how much), picture } or null for the neutral head. */
    setFace(face) { if (tex) { gl.deleteTexture(tex); tex = null; } { const a = plain.slice(); if (face) { const [from, n] = body.parts.find(p => p.id === 'skin').v; a.set(face.uv.subarray(from * 3, (from + n) * 3), from * 3); } fill('aFace', a); } if (!face) return; tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, face.picture); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); },
    draw({ view, yaw = 0, time = 0, look = {}, glows = [], wear = null }) {
      if (dead || !joints) return; gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST);
      gl.useProgram(P); gl.bindVertexArray(vao); gl.uniformMatrix4fv(u.uVP, false, view.vp); gl.uniform1f(u.uYaw, yaw); gl.uniform3fv(u.uEye, view.eye); gl.uniform1f(u.uTime, time);
      gl.uniform3fv(u.uSkin, look.skin || [0.72, 0.56, 0.46]); gl.uniform3fv(u.uHair, look.hair || [0.10, 0.08, 0.07]); gl.uniform3fv(u.uSuit, look.suit || [0.23, 0.25, 0.30]); gl.uniform3fv(u.uIris, look.iris || [0.24, 0.15, 0.09]); gl.uniform3fv(u.uScarf, look.scarf || [0.42, 0.36, 0.33]); gl.uniform3fv(u.uLine, [joints.belly[1] - 0.02, joints.ankleL[1] + 0.012, joints.neck[1] + 0.012]);
      gl.uniform3fv(u.uEyes, [...joints.eyeL, ...joints.eyeR]);
      gl.uniform1f(u.uHasFace, tex ? 1 : 0); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(u.uTex, 0);
      const g = glows.slice(0, MAX_GLOW); gl.uniform1i(u.uN, g.length); if (g.length) { gl.uniform4fv(u.uG, new Float32Array(g.flatMap(x => [...x.at, x.r]))); gl.uniform3fv(u.uGC, new Float32Array(g.flatMap(x => x.colour))); }
      body.parts.forEach((p, i) => { if (WEAR.includes(p.id) && p.id !== wear) return; gl.drawElements(gl.TRIANGLES, p.i[1], gl.UNSIGNED_SHORT, p.i[0] * 2); });
    },
    destroy() { dead = true; try { gl.getExtension('WEBGL_lose_context')?.loseContext(); } catch { /* already gone */ } },
  };
}
