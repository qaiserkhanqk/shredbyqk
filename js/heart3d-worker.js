// Draws the 3D pulse-check heart off the main thread (17 Dec 2026). js/heart3d.js mountHeart3D hands this worker the
// heart canvas and the beat strip (OffscreenCanvas) and then only sends small messages: a beat, a drag, a replay, a
// pause. Drawing here means the WebGL work, shader compiling included, can never hold up the camera samples that
// js/vitals.js reads on the main thread: with drawing on the main thread, software WebGL stalled it for seconds and HRV
// readings came back empty. Frames are also paced by their measured cost (framePace) so a hot phone stays cool.
//
// Messages in:  init {canvas, strip, url, size, dpr, reducedMotion} · beat {gap} · replay {beats} · play {on}
//               speed {v} · scrub {f 0..1} · turn {dx, dy} · release · pause {on} · cam {ratio} (camera guard, see camPace)
// Messages out: ready {ok} · tick {phase, scrub, stats} (on change, at most 8 a second; at least 1 a second) · flat
import { parseHeartGLB, heartFrame, cycle, phaseAt, beatTicks, replayAt, framePace, camPace, SHORTEN, TISSUE, VS, FS, persp, rotY } from './heart3d.js';

let gl, canvas, strip, sctx, size, dpr, reducedMotion, parts, U, A, render, raf = 0, paused = false, stopped = false;
const t0 = performance.now();
let beatAt = -1e9, gap = 1000; const live = [];
let rep = null; // { beats, dur, t, speed, playing, last }
// Studio illustrative mode (20 Dec 2026, js/studio-4d.js heartAdapter): the page sends { t 0..1, yaw, tilt, zoom } and
// the heart is drawn once per message at that phase of one 1-second cycle. No pulse, no sway, no timer: playback is
// independent of any heartbeat, and camera and time come from the page. Classic never sends these messages.
let illus = null;
let yaw = 0.35, tilt = 0.12, holding = false, lastTouch = -1e9, sway = 1;
const pace = { load: 0, interval: 1000 / 30, scale: 1, frames: 0, flat: false, loops: 0, cam: camPace(undefined, NaN) };
let lastDraw = -1e9, lastPost = 0, sent = { phase: null, scrub: null };
// Frames are scheduled with a timer at the paced interval. (Worker requestAnimationFrame fired only once in headless
// Chromium and is missing on older iOS; the worker sets its own rate anyway.)
const nextFrame = (f, ms = 16) => setTimeout(f, ms);
const cancelFrame = id => clearTimeout(id);

function drawStrip(ticks, cur) {
  if (!sctx) return; const W = strip.width, H = strip.height; sctx.clearRect(0, 0, W, H);
  sctx.fillStyle = 'rgba(255,255,255,.12)'; sctx.fillRect(0, H / 2 - dpr / 2, W, dpr);
  for (const x of ticks) { sctx.fillStyle = `rgba(230,60,70,${0.35 + 0.65 * x})`; sctx.fillRect(Math.round(x * (W - 2 * dpr)), 3 * dpr, 2 * dpr, H - 6 * dpr); }
  if (cur != null) { sctx.fillStyle = 'rgba(255,255,255,.85)'; sctx.fillRect(Math.round(cur * (W - dpr)), 0, dpr, H); }
}

async function init(m) {
  ({ canvas, strip, size, dpr, reducedMotion } = m); sway = reducedMotion ? 0 : 1;
  gl = canvas.getContext('webgl', { antialias: true, alpha: true, premultipliedAlpha: true });
  canvas.addEventListener?.('webglcontextlost', e => { e.preventDefault(); stopped = true; cancelFrame(raf); postMessage({ type: 'lost' }); });
  if (m.illustrative) illus = { t: 0, yaw, tilt, zoom: 1 };
  sctx = strip?.getContext('2d');
  if (!gl) return postMessage({ type: 'ready', ok: false });
  const buf = await (await fetch(m.url)).arrayBuffer();
  const { meshes } = parseHeartGLB(buf), frame = heartFrame(meshes.muscle);
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  gl.useProgram(prog);
  const uc = {}, ac = {}; // locations looked up once, not every frame
  U = n => n in uc ? uc[n] : (uc[n] = gl.getUniformLocation(prog, n)); A = n => n in ac ? ac[n] : (ac[n] = gl.getAttribLocation(prog, n));
  const uint = gl.getExtension('OES_element_index_uint');
  parts = Object.entries(meshes).map(([name, mm]) => {
    const vb = k => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, mm[k], gl.STATIC_DRAW); return b; };
    const big = mm.idx instanceof Uint32Array; if (big && !uint) return null;
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mm.idx, gl.STATIC_DRAW);
    if (!mm.fat) mm.fat = new Float32Array(mm.pos.length / 3);
    if (!mm.ao) mm.ao = new Float32Array(mm.pos.length / 3).fill(1);
    return { name, pos: vb('pos'), nrm: vb('nrm'), beat: vb('beat'), fat: vb('fat'), ao: vb('ao'), ib, n: mm.idx.length, type: big ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT };
  }).filter(Boolean);
  const attr = (loc, b, n) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, n, gl.FLOAT, false, 0, 0); };
  gl.uniform3fv(U('uApex'), frame.apex); gl.uniform3fv(U('uAxis'), frame.axis); gl.uniform3fv(U('uAtr'), frame.atrium); gl.uniform1f(U('uLen'), frame.length);
  gl.uniform4f(U('uK'), reducedMotion ? 0 : SHORTEN.length, reducedMotion ? 0 : SHORTEN.width, reducedMotion ? 0 : SHORTEN.atrium, reducedMotion ? 0 : SHORTEN.twistRad);
  gl.enable(gl.DEPTH_TEST); gl.clearColor(0, 0, 0, 0);
  const DIST = 0.30; gl.uniform1f(U('uEye'), DIST);
  const T = persp(0.62, 1, 0.05, 2); T[14] = T[10] * -DIST + T[14]; T[15] = DIST; // proj × translate(0, 0, -DIST)
  gl.uniformMatrix4fv(U('uProj'), false, T);
  render = now => {
    let ms, g, scrub = null;
    if (illus) { ms = illus.t * 1000; g = 1000; } // Studio: one illustrative cycle at the page's phase
    else if (rep) { // replaying the recording
      const dt = Math.min(300, now - rep.last); rep.last = now;
      if (rep.playing) { rep.t += dt * rep.speed; if (rep.t > rep.dur) rep.t = 0; }
      const r = replayAt(rep.beats, rep.t); ms = r.ms < 0 ? 1e9 : r.ms; g = r.gap; scrub = Math.round(1000 * rep.t / rep.dur);
      drawStrip(beatTicks(rep.beats, rep.t + 5000, 10000), 0.5);
    } else { ms = now - beatAt; g = gap; drawStrip(beatTicks(live, now - t0), null); }
    const s = cycle(ms, g), phase = ms > g * 1.6 ? '' : phaseAt(ms, g);
    if (!reducedMotion && !illus) sway += ((holding || now - lastTouch < 3000 ? 0 : 1) - sway) * 0.03;
    const y = illus ? illus.yaw : yaw + sway * 0.45 * Math.sin((now - t0) / 2600);
    gl.viewport(0, 0, canvas.width, canvas.height); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniformMatrix3fv(U('uRot'), false, rotY(y, illus ? illus.tilt : tilt));
    if (illus) { const T = persp(0.62 / Math.max(0.85, Math.min(2.2, illus.zoom || 1)), 1, 0.05, 2); T[14] = T[10] * -0.30 + T[14]; T[15] = 0.30; gl.uniformMatrix4fv(U('uProj'), false, T); }
    gl.uniform2f(U('uS'), s.a, s.v); gl.uniform1f(U('uPulse'), reducedMotion ? s.v : 0);
    for (const p of parts) {
      attr(A('aPos'), p.pos, 3); attr(A('aNrm'), p.nrm, 3); attr(A('aBeat'), p.beat, 2); attr(A('aFat'), p.fat, 1); attr(A('aAO'), p.ao, 1);
      gl.uniform3fv(U('uCol'), TISSUE[p.name] || TISSUE.muscle); gl.uniform1f(U('uWet'), p.name === 'muscle' ? 0.6 : 0.45); gl.uniform1f(U('uMuscle'), p.name === 'muscle' ? 1 : 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, p.ib); gl.drawElements(gl.TRIANGLES, p.n, p.type, 0);
    }
    // Tell the page what to show when it changed (at most 8 times a second), and the pacing at least once a second.
    if (!illus && ((((phase !== sent.phase || (scrub != null && Math.abs(scrub - (sent.scrub ?? -99)) >= 4)) && now - lastPost > 125) || now - lastPost > 1000))) {
      lastPost = now; sent = { phase, scrub }; postMessage({ type: 'tick', phase, scrub, stats: { ...pace } });
    }
  };
  postMessage({ type: 'ready', ok: true });
  if (illus) { render(performance.now()); return; } // drawn on request only
  raf = nextFrame(loop);
}

function loop() {
  if (stopped || paused || pace.flat) return;
  const now = performance.now(); pace.loops++;
  lastDraw = now; render(now); gl.finish(); // finish: time what the frame really cost
  const t = now;
  const cost = performance.now() - t; pace.frames++;
  pace.load = pace.frames === 1 ? cost : pace.load * 0.7 + cost * 0.3;
  const next = framePace(pace.load);
  if (next.flat && pace.frames >= 3) { pace.flat = true; postMessage({ type: 'flat', stats: { ...pace } }); return; } // too slow for 3D
  pace.interval = Math.min(1000, Math.max(next.interval, (1000 / 30) * pace.cam.slow)); // the slower of: own cost, camera guard
  if (next.scale !== pace.scale) { pace.scale = next.scale; canvas.width = canvas.height = Math.max(64, Math.round(size * dpr * next.scale)); }
  raf = nextFrame(loop, Math.max(4, pace.interval - (performance.now() - now)));
}

self.onmessage = ({ data: m }) => {
  switch (m.type) {
    case 'init': init(m).catch(() => postMessage({ type: 'ready', ok: false })); break;
    case 'beat': { const now = performance.now(); if (now - beatAt < 250) break; beatAt = now; gap = m.gap; live.push(now - t0); if (live.length > 200) live.shift(); break; }
    case 'replay': { const b = m.beats.map(x => x - m.beats[0]); rep = { beats: b, dur: b[b.length - 1] + 400, t: 0, speed: 1, playing: !reducedMotion, last: performance.now() }; break; }
    case 'cam': pace.cam = camPace(pace.cam, m.ratio); break;
    case 'play': if (rep) rep.playing = m.on; break;
    case 'speed': if (rep) rep.speed = m.v; break;
    case 'scrub': if (rep) rep.t = rep.dur * m.f; break;
    case 'turn': yaw += m.dx * 0.012; tilt = Math.max(-1.2, Math.min(1.2, tilt + m.dy * 0.012)); holding = true; lastTouch = performance.now(); break;
    case 'release': holding = false; lastTouch = performance.now(); break;
    case 'pause': paused = m.on; if (!paused && render && !stopped) { cancelFrame(raf); if (rep) rep.last = performance.now(); raf = nextFrame(loop); } break;
    case 'illus': if (illus && render && !stopped) { illus = { t: +m.t || 0, yaw: +m.yaw || 0, tilt: +m.tilt || 0, zoom: +m.zoom || 1 }; render(performance.now()); } break;
    case 'lose': gl?.getExtension('WEBGL_lose_context')?.loseContext(); break; // Studio test hook: memory pressure
    case 'probe': if (illus && render && !stopped) { // Studio test hook: a checksum of the drawn pixels, read in the same task as the draw
      render(performance.now()); const w = Math.min(96, canvas.width), h = Math.min(96, canvas.height), px = new Uint8Array(w * h * 4);
      gl.readPixels((canvas.width - w) >> 1, (canvas.height - h) >> 1, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
      let sum = 0, lit = 0; for (let i = 0; i < px.length; i += 4) { sum = (sum * 31 + px[i] + 7 * px[i + 1] + 13 * px[i + 2]) >>> 0; if (px[i + 3]) lit++; }
      postMessage({ type: 'probe', sum, lit });
    } break;
    case 'stop': stopped = true; cancelFrame(raf); gl?.getExtension('WEBGL_lose_context')?.loseContext(); close(); break;
  }
};
