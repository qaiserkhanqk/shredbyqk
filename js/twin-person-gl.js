// Draws the member's twin (js/twin-body.js) with WebGL 2 as a real-looking person in studio light: their build, their face and
// their skin colour. QK, 27 Dec 2026: "highly realistic", "the exact mirror of the client", never a cartoon, never a glowing body.
// Skin lets light through a little (it reddens where light turns to shade), cloth has folds, hair shines along its strands,
// and the main light casts shadows. See-through background. It holds nothing after destroy().
import { normalsOf } from './twin-body.js';
export const MAX_GLOW = 8;
export const PICTURES = Object.freeze({ skinM: 'skin-m.webp', skinW: 'skin-w.webp', wearM: 'wear-m.webp', wearW: 'wear-w.webp', short: 'hair-short.webp', tied: 'hair-tied.webp', long: 'hair-long.webp', lashes: 'lashes.webp', brows: 'brows.webp', shoes: 'shoes.webp', eye: 'eye.webp' });
export const BASE = Object.freeze({ m: [0.83, 0.595, 0.48], w: [0.78, 0.558, 0.438] }); // what the skin pictures come out as once lit, measured so arms and neck match a photo's own tone [J]
const K = { skin: 0, top: 1, bottom: 2, shoes: 3, eyes: 4, brows: 5, hair: 6 };
const VS = `#version 300 es
in vec3 aPos; in vec3 aNrm; in vec2 aUV; in vec3 aFace; uniform mat4 uVP,uLP; uniform float uYaw; out vec3 vN,vP,vO,vF; out vec2 vT; out vec4 vL;
void main(){ float c=cos(uYaw), s=sin(uYaw); mat3 R=mat3(c,0.,-s, 0.,1.,0., s,0.,c); vec3 p=R*aPos; vP=p; vO=aPos; vN=R*aNrm; vF=aFace; vT=aUV; vL=uLP*vec4(p+vN*.0025,1.); gl_Position=uVP*vec4(p,1.); }`;
const FD = `#version 300 es
precision mediump float; in vec2 vT; uniform sampler2D uA; uniform int uK; void main(){ if(uK>=5&&texture(uA,vT).a<.5) discard; }`;
const FS = `#version 300 es
precision highp float; precision highp sampler2DShadow; in vec3 vN,vP,vO,vF; in vec2 vT; in vec4 vL; out vec4 o;
uniform sampler2D uA,uTex; uniform sampler2DShadow uS; uniform vec3 uEye,uKey,uTone,uTint; uniform int uK,uN,uPass; uniform float uHasFace,uSoft,uHolo,uCut; uniform vec4 uG[${MAX_GLOW}]; uniform vec3 uGC[${MAX_GLOW}];
float shade(){ vec3 p=vL.xyz/vL.w*.5+.5; float t=0.; for(int i=0;i<12;i++){ float a=float(i)*2.4, r=sqrt((float(i)+.5)/12.)*uSoft; t+=texture(uS,vec3(p.xy+vec2(cos(a),sin(a))*r,p.z-.0012)); } return t/12.; }
float ggx(float nh,float r){ float a=r*r, d=nh*nh*(a*a-1.)+1.; return a*a/(3.1416*d*d); }
vec3 tangentN(vec3 N,vec2 xy,float k){ vec3 px=dFdx(vP), py=dFdy(vP); vec2 tx=dFdx(vT), ty=dFdy(vT); vec3 T=normalize(px*ty.y-py*tx.y+1e-7), B=normalize(cross(N,T))*sign(tx.x*ty.y-tx.y*ty.x+1e-9); return normalize(N+(T*xy.x+B*xy.y)*k); }
vec3 undo(vec3 y){ y=min(y,vec3(.97)); vec3 a=2.51-2.43*y, b=.59*y-.03; return (b+sqrt(b*b+.56*a*y))/(2.*a); } // the last step's curve, backwards
const vec3 LR=vec3(2.20,2.14,2.08); // the light on a face turned to the front: a photo is taken back through it, so it is not lit twice
float n21(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
void main(){
  vec4 t=texture(uA,vT); vec3 V=normalize(uEye-vP), N=normalize(vN); if(uK==4&&t.a<.5) discard; if(uK>=5){ if(uPass==0&&t.a<.55) discard; if(uPass==1&&(t.a>=.55||t.a<.03)) discard; if(!gl_FrontFacing) N=-N; }
  vec3 alb,sp=vec3(.03); float rough=.5, ao=1., spk=1.; vec3 wrap=vec3(.12); float sheen=0.;
  if(uK==0){ alb=t.rgb*uTone; wrap=vec3(.42,.20,.12); rough=.46; float l=dot(t.rgb,vec3(.33)); vec2 d=vec2(dFdx(l),dFdy(l)); vec3 px=dFdx(vP),py=dFdy(vP); N=normalize(N-(px*d.x/max(dot(px,px),1e-9)+py*d.y/max(dot(py,py),1e-9))*.0016); if(uHasFace>.5){ vec3 f=undo(texture(uTex,vF.xy).rgb)/(LR*.5332); alb=mix(alb,f,vF.z); spk=mix(1.,.45,vF.z); } }
  else if(uK==1||uK==2){ vec2 m=(t.rg*2.-1.)*vec2(1.,-1.); N=tangentN(N,m,uK==1?1.1:1.25); ao=mix(.35,1.,t.b); float w=n21(floor(vT*1400.)); alb=uTint*(.93+.14*w); rough=.85; sp=vec3(.02); sheen=.10; wrap=vec3(.2); }
  else if(uK==3){ alb=t.rgb*uTint; rough=.6; }
  else if(uK==4){ alb=uHasFace>.5&&vF.z>.5?undo(texture(uTex,vF.xy).rgb)/(LR*.5332):t.rgb*.92; rough=.12; sp=vec3(.03); }
  else { alb=uTint*(t.r*t.r*3.6+.12); rough=.5; wrap=vec3(.25); }
  float nl=dot(N,uKey), sh=shade(), up=.5+.5*N.y; vec3 H=normalize(uKey+V); float nv=max(dot(N,V),1e-3), nh=max(dot(N,H),0.);
  vec3 key=vec3(1.,.955,.90)*2.35, dif=clamp((nl+wrap)/(1.+wrap),0.,1.); dif*=dif*.35+.65; vec3 shc=uK==0?pow(vec3(sh),vec3(.62,.92,1.05)):vec3(sh);
  vec3 F2=normalize(vec3(.85,.25,.55)), R1=normalize(vec3(.75,.45,-.75)), R2=normalize(vec3(-.8,.4,-.65));
  vec3 L=key*dif*shc+vec3(.80,.90,1.)*.50*clamp((dot(N,F2)+.4)/1.4,0.,1.)+mix(vec3(.20,.17,.16),vec3(.46,.50,.57),up)*.75; L*=ao; if(uHasFace>.5&&(uK==0||uK==4)) L=mix(L,mix(LR,L,.5),vF.z);
  vec3 c=alb*L*.62;
  float fr=pow(1.-nv,5.); vec3 F=sp+(1.-sp)*fr*(1.-rough*.7);
  if(uK==6){ vec3 T=normalize(cross(N,vec3(0.,0.,1.))+vec3(0.,1.,0.)*.8+(t.r-.45)*N*.7); float a=dot(T,H), s1=pow(sqrt(max(0.,1.-a*a)),70.), s2=pow(sqrt(max(0.,1.-pow(a+.12,2.))),22.); c+=(vec3(.10)*s1+uTint*.9*s2)*t.r*(.25+.75*sh)*max(nl+.3,0.)*1.5; }
  else if(uK!=5){ float s=ggx(nh,rough)*.75+(uK==0?ggx(nh,.28)*.18:0.); c+=F*s*key*max(nl,0.)*sh*.30*spk; }
  float r1=pow(max(dot(N,R1),0.),1.3), r2=pow(max(dot(N,R2),0.),1.3); c+=(alb*.75+sp*3.)*(r1*vec3(.62,.78,1.)+r2*vec3(.9,.85,.8)*.7)*(.25+1.4*pow(1.-nv,2.2))*ao; c+=sheen*fr*uTint;
  if(uK==4){ vec3 e=normalize(vec3(-.35,.5,.8)); c+=smoothstep(.985,.996,dot(reflect(-V,N),e))*.9; c*=.72+.28*sh; }
  for(int i=0;i<uN;i++){ float q=length(vO-uG[i].xyz)/uG[i].w, g=exp(-q*q*2.); c=mix(c,uGC[i]*uGC[i]*(.35+.65*dot(L,vec3(.33))),g*.58); }
  c*=.86; c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); c=pow(clamp(c,0.,1.),vec3(1./2.2)); if(uHolo>.5){ float l=dot(c,vec3(.30,.59,.11)), e=pow(1.-nv,2.6), e2=pow(1.-nv,1.3); l=smoothstep(.01,.86,l); vec3 b=mix(mix(vec3(.012,.055,.115),vec3(.055,.31,.52),smoothstep(0.,.50,l)),vec3(.70,.95,1.),smoothstep(.50,1.05,l)); c=mix(b,c*vec3(.55,.80,1.),.10); if(uK!=6&&uK!=5) c+=vec3(.35,.85,1.)*(e*1.1+e2*.16); if(uK==6) c=mix(c,vec3(.02,.09,.16),.35)+vec3(.35,.85,1.)*e*.5; vec2 q=vec2(vO.x*170.+floor(vO.y*330.)*.37,vO.y*330.); float n=n21(floor(q)); c+=vec3(.25,.75,1.)*step(.972,n)*(.10+.35*e2); c*=.93+.07*step(.5,fract(vO.y*420.)); c=clamp(c,0.,1.); } float a=uK>=5&&uPass==1?t.a:1.; if(uHolo>.5&&uK<5){ float j=smoothstep(uCut-.040,uCut+.016,vO.y); c=mix(vec3(.03,.15,.28),c,j); a*=j; } o=vec4(c*a,a); }`;
const FG = `#version 300 es
precision highp float; in vec3 vO; out vec4 o; uniform vec4 uFoot; void main(){ float a=0.; for(int i=0;i<2;i++){ vec2 q=(vO.xz-(i==0?uFoot.xy:uFoot.zw))/vec2(.10,.17); a+=.75*exp(-dot(q,q)*1.4); } vec2 w=vO.xz/vec2(.42,.36); a=min(.85,a+.30*exp(-dot(w,w)*1.6)); o=vec4(0.,0.,0.,a); }`;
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
const ortho = (dir, c, r) => { const z = dir, l = Math.hypot(z[0], z[2]), x = [z[2] / l, 0, -z[0] / l], y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]], d = a => a[0] * c[0] + a[1] * c[1] + a[2] * c[2], n = 1.6; return [x[0] / r, y[0] / r, -z[0] / n, 0, x[1] / r, y[1] / r, -z[1] / n, 0, x[2] / r, y[2] / r, -z[2] / n, 0, -d(x) / r, -d(y) / r, d(z) / n, 1]; };
const KEY = (v => { const l = Math.hypot(...v); return v.map(x => x / l); })([-0.55, 0.72, 0.80]), SM = 1024;
const lin = c => c.map(v => v ** 2.2), LR = [2.20, 2.14, 2.08];
/** The skin colour that looks like c once lit (the shader's undo). */
export const unlit = c => lin(c).map((y0, i) => { const y = Math.min(y0, 0.97), a = 2.51 - 2.43 * y, b = 0.59 * y - 0.03; return (b + Math.sqrt(b * b + 0.56 * a * y)) / (2 * a) / (LR[i] * 0.5332); });

/** Hair in a photo is mostly shine: black hair photographs as mid grey. This takes the shine off, so black hair stays black and grey stays grey [J]. */
export const unshine = c => { const l = lin(c), y = l[0] * 0.3 + l[1] * 0.59 + l[2] * 0.11, k = (0.35 * y) / (y + 0.1); return l.map(v => Math.max(0.0015, v * k)); };
/** pics: { name in PICTURES: image }. */
export function createTwinRenderer(canvas, body, pics) {
  const gl = canvas.getContext?.('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true }); if (!gl) return null;
  const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
  const ATTR = [['aPos', 3], ['aNrm', 3], ['aUV', 2], ['aFace', 3]], prog = (v, f) => { const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, v)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, f)); ATTR.forEach(([n], i) => gl.bindAttribLocation(p, i, n)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[n] = gl.getUniformLocation(p, n); } return { p, u }; };
  const P = prog(VS, FS), D = prog(VS, FD), F = prog(VS, FG), part = n => body.parts.find(p => p.id === n);
  const mesh = (idx) => { const vao = gl.createVertexArray(), buf = {}; gl.bindVertexArray(vao); ATTR.forEach(([n, k], i) => { buf[n] = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf[n]); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, k, n === 'aUV' ? gl.UNSIGNED_SHORT : gl.FLOAT, n === 'aUV', 0, 0); }); const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW); return { vao, fill: (n, d) => { gl.bindBuffer(gl.ARRAY_BUFFER, buf[n]); gl.bufferData(gl.ARRAY_BUFFER, d, gl.DYNAMIC_DRAW); } }; };
  const M = mesh(body.idx), none = new Float32Array(body.points * 3); M.fill('aUV', body.uv); M.fill('aFace', none);
  const floor = mesh(new Uint16Array([0, 1, 2, 0, 2, 3])); floor.fill('aPos', new Float32Array([-0.8, 0.001, -0.8, -0.8, 0.001, 0.8, 0.8, 0.001, 0.8, 0.8, 0.001, -0.8])); floor.fill('aNrm', new Float32Array(12)); floor.fill('aUV', new Uint16Array(8)); floor.fill('aFace', new Float32Array(12));
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  const load = (img, colour) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.texImage2D(gl.TEXTURE_2D, 0, colour ? gl.SRGB8_ALPHA8 : gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4); return t; };
  const tex = {}; for (const [n, i] of Object.entries(pics)) tex[n] = load(i, /^skin|eye|shoes/.test(n));
  const depth = gl.createTexture(), dfb = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, depth); gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, SM, SM, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.bindFramebuffer(gl.FRAMEBUFFER, dfb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  let joints = null, photo = null, dead = false; const bind = (n, t, loc) => { gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(gl.TEXTURE_2D, t); if (loc) gl.uniform1i(loc, n); };
  return {
    gl,
    setShape({ pos, joints: j }) { M.fill('aPos', pos); M.fill('aNrm', normalsOf(pos, body.idx, body.weld)); joints = j; },
    /** face: { uv: Float32Array (u, v, how much), picture } or null. */
    setFace(face) { if (photo) { gl.deleteTexture(photo); photo = null; } M.fill('aFace', face ? face.uv : none); if (face) photo = load(face.picture, true); },
    /** style: { women, skin, hair: colour, wear: 'short' | 'tied' | 'long' | 'none' } colours 0 to 1. focus: { y, r } what the shadow covers. */
    draw({ view, yaw = 0, glows = [], style = {}, focus = { y: 0.88, r: 1.02 } }) {
      if (dead || !joints || !canvas.width || !canvas.height) return; const w = style.women === 1, base = lin(BASE[w ? 'w' : 'm']), tone = style.skin ? unlit(style.skin).map((v, i) => v / base[i]) : [1, 1, 1], hair = style.hair ? unshine(style.hair) : lin([0.13, 0.095, 0.075]), g = glows.slice(0, MAX_GLOW), LP = ortho(KEY, [0, focus.y, 0], focus.r);
      const list = [[w ? 'skinW' : 'skinM', K.skin, tex[w ? 'skinW' : 'skinM'], [1, 1, 1]], [w ? 'womensBottom' : 'mensBottom', K.bottom, tex[w ? 'wearW' : 'wearM'], [0.028, 0.032, 0.040]], [w ? 'womensTop' : 'mensTop', K.top, tex[w ? 'wearW' : 'wearM'], style.top || (w ? [0.055, 0.17, 0.17] : [0.30, 0.32, 0.34])], ['shoes', K.shoes, tex.shoes, [1, 1, 1]], ['eyes', K.eyes, tex.eye, [1, 1, 1]], ...(style.wear === 'scarf' ? [['scarf', K.top, tex.wearW, style.scarf || [0.035, 0.045, 0.075]]] : [])].filter(x => part(x[0]) && (!style.holo || [K.skin, K.eyes].includes(x[1]) || x[0] === 'scarf')), fine = [...(photo ? [] : [['brows', K.brows, tex.brows, hair]]), ['lashes', K.brows, tex.lashes, [0.008, 0.006, 0.005]], ...(style.wear && !['none', 'scarf'].includes(style.wear) ? [[{ short: 'hairShort', tied: 'hairTied', long: 'hairLong' }[style.wear], K.hair, tex[style.wear], hair]] : [])];
      const go = (Q, [n, k, t, tint], pass = 0) => { const p = part(n); gl.uniform1i(Q.u.uK, k); bind(0, t, Q.u.uA); if (Q === P) { gl.uniform3fv(Q.u.uTint, tint); gl.uniform1i(Q.u.uPass, pass); } gl.drawElements(gl.TRIANGLES, p.i[1], gl.UNSIGNED_SHORT, p.i[0] * 2); };
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND); gl.bindVertexArray(M.vao);
      gl.bindFramebuffer(gl.FRAMEBUFFER, dfb); gl.viewport(0, 0, SM, SM); gl.clear(gl.DEPTH_BUFFER_BIT); gl.useProgram(D.p); gl.uniformMatrix4fv(D.u.uVP, false, LP); gl.uniform1f(D.u.uYaw, yaw); for (const x of [...list, ...fine.filter(f => f[1] === K.hair)]) go(D, x);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); if (!style.holo) { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); }
      if (!style.holo) { gl.useProgram(F.p); gl.bindVertexArray(floor.vao); gl.uniformMatrix4fv(F.u.uVP, false, view.vp); gl.uniform1f(F.u.uYaw, yaw); gl.uniform4f(F.u.uFoot, joints.ankleL[0], joints.ankleL[2] + 0.05, joints.ankleR[0], joints.ankleR[2] + 0.05); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0); gl.depthMask(true); gl.disable(gl.BLEND); }
      gl.useProgram(P.p); gl.bindVertexArray(M.vao); const u = P.u; gl.uniformMatrix4fv(u.uVP, false, view.vp); gl.uniformMatrix4fv(u.uLP, false, LP); gl.uniform1f(u.uYaw, yaw); gl.uniform3fv(u.uEye, view.eye); gl.uniform3fv(u.uKey, KEY); gl.uniform3fv(u.uTone, tone); gl.uniform1f(u.uHasFace, photo ? 1 : 0); gl.uniform1f(u.uHolo, style.holo ? 1 : 0); gl.uniform1f(u.uCut, style.cut || 0); gl.uniform1f(u.uSoft, 0.0055 / focus.r); gl.uniform1i(u.uN, g.length); if (g.length) { gl.uniform4fv(u.uG, new Float32Array(g.flatMap(x => [...x.at, x.r]))); gl.uniform3fv(u.uGC, new Float32Array(g.flatMap(x => x.colour))); }
      bind(1, photo || tex.eye, u.uTex); bind(2, depth, u.uS);
      if (style.holo) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); } for (const x of [...list, ...fine]) go(P, x); gl.enable(gl.BLEND); gl.depthMask(false); for (const x of fine) go(P, x, 1); gl.depthMask(true); gl.disable(gl.BLEND);
    },
    destroy() { dead = true; try { gl.getExtension('WEBGL_lose_context')?.loseContext(); } catch { /* already gone */ } },
  };
}
