// Living backgrounds for the app's hero cards (QK, 2026-11-30: "add more colour… the main page should have genes, the
// brain section neurons, the performance lab a proper lab"). Three scenes drawn on a canvas, no image files:
//   helix   – an amber particle double helix on near-black (Today: fitness age)
//   neurons – electric-blue neurons with signals running along them (Brain)
//   lab     – a teal lab screen: grid, scanning beam and a live trace (Performance lab)
// Any <canvas data-hero="…"> is picked up by heroScan(). A scene runs only while it's on screen and the app is in the
// front; with "reduce motion" on, it draws one still frame.
const still = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };
const TAU = Math.PI * 2;
// A small seeded random, so each scene looks the same every time it opens.
const rng = seed => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

function helix(ctx, w, h, t, st) {
  if (!st.dust) { const r = rng(7); st.dust = Array.from({ length: 140 }, () => ({ x: r(), y: r(), s: r() * 1.6 + 0.3, v: r() * 0.25 + 0.05, p: r() * TAU })); }
  const g = ctx.createRadialGradient(w * 0.62, h * 0.45, 0, w * 0.62, h * 0.45, Math.max(w, h) * 0.8);
  g.addColorStop(0, '#2a160b'); g.addColorStop(0.55, '#120a07'); g.addColorStop(1, '#060404');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'lighter';
  // Floating dust
  for (const d of st.dust) {
    const y = ((d.y - t * d.v * 0.02) % 1 + 1) % 1, a = 0.25 + 0.25 * Math.sin(t * 0.8 + d.p);
    ctx.fillStyle = `rgba(255,170,90,${a})`; ctx.beginPath(); ctx.arc(d.x * w, y * h, d.s, 0, TAU); ctx.fill();
  }
  // The helix runs diagonally across the card, bottom-left to top-right, and turns slowly.
  const ang = -0.55, cx = w * 0.6, cy = h * 0.48, L = Math.hypot(w, h) * 1.05, R = Math.max(34, Math.min(w, h) * 0.2), turns = 4.2, N = 420;
  const ca = Math.cos(ang), sa = Math.sin(ang), spin = t * 0.45;
  const pt = (u, off) => {
    const a = u * turns * TAU + spin + off, along = (u - 0.5) * L, across = Math.cos(a) * R, z = Math.sin(a);
    return { x: cx + along * ca - across * sa, y: cy + along * sa + across * ca, z };
  };
  for (let i = 0; i <= N; i++) {
    const u = i / N, A = pt(u, 0), B = pt(u, Math.PI);
    // Rungs every few steps
    if (i % 6 === 0) {
      const steps = 7;
      for (let k = 1; k < steps; k++) {
        const f = k / steps, x = A.x + (B.x - A.x) * f, y = A.y + (B.y - A.y) * f, z = A.z + (B.z - A.z) * f;
        ctx.fillStyle = `rgba(255,140,60,${0.18 + 0.22 * (z + 1) / 2})`; ctx.beginPath(); ctx.arc(x, y, 1.1, 0, TAU); ctx.fill();
      }
    }
    for (const P of [A, B]) {
      const depth = (P.z + 1) / 2, flick = 0.75 + 0.25 * Math.sin(t * 3 + i * 0.7);
      const r = 0.8 + depth * 2.2, a = (0.25 + depth * 0.75) * flick;
      ctx.fillStyle = depth > 0.6 ? `rgba(255,214,140,${a})` : `rgba(255,128,48,${a})`;
      ctx.beginPath(); ctx.arc(P.x, P.y, r, 0, TAU); ctx.fill();
      if (depth > 0.85 && i % 3 === 0) { ctx.fillStyle = `rgba(255,190,110,${0.08 * flick})`; ctx.beginPath(); ctx.arc(P.x, P.y, r * 5, 0, TAU); ctx.fill(); }
    }
  }
  ctx.globalCompositeOperation = 'source-over';
}

function neurons(ctx, w, h, t, st) {
  if (!st.cells || st.w !== w || st.h !== h) {
    const r = rng(11); st.w = w; st.h = h; st.cells = []; st.paths = [];
    const n = Math.max(4, Math.round(w * h / 26000));
    for (let c = 0; c < n; c++) {
      const sx = r() * w, sy = r() * h; st.cells.push({ x: sx, y: sy, s: 3 + r() * 4 });
      const arms = 5 + Math.floor(r() * 4);
      for (let a = 0; a < arms; a++) {
        let x = sx, y = sy, dir = r() * TAU; const pts = [[x, y]], len = 6 + Math.floor(r() * 10);
        for (let k = 0; k < len; k++) { dir += (r() - 0.5) * 0.9; const step = 7 + r() * 10; x += Math.cos(dir) * step; y += Math.sin(dir) * step; pts.push([x, y]);
          if (r() < 0.18 && k > 2) { let bx = x, by = y, bd = dir + (r() < 0.5 ? 0.9 : -0.9); const bp = [[bx, by]]; for (let q = 0; q < 4 + r() * 5; q++) { bd += (r() - 0.5) * 0.8; bx += Math.cos(bd) * 8; by += Math.sin(bd) * 8; bp.push([bx, by]); } st.paths.push({ pts: bp, w: 0.6, ph: r() }); } }
        st.paths.push({ pts, w: 1.2, ph: r() });
      }
    }
  }
  const g = ctx.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#020617'); g.addColorStop(1, '#0a1a3f');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const p of st.paths) {
    ctx.strokeStyle = 'rgba(70,130,255,0.35)'; ctx.lineWidth = p.w; ctx.beginPath();
    p.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
    // A signal travelling out along the branch
    const f = ((t * 0.35 + p.ph) % 1), i = Math.floor(f * (p.pts.length - 1)), [x, y] = p.pts[i];
    ctx.fillStyle = 'rgba(150,200,255,0.9)'; ctx.beginPath(); ctx.arc(x, y, 1.8, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(90,150,255,0.15)'; ctx.beginPath(); ctx.arc(x, y, 7, 0, TAU); ctx.fill();
  }
  for (const c of st.cells) {
    const pulse = 0.7 + 0.3 * Math.sin(t * 2 + c.x);
    const gg = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, c.s * 6); gg.addColorStop(0, `rgba(160,205,255,${0.9 * pulse})`); gg.addColorStop(0.3, `rgba(60,120,255,${0.45 * pulse})`); gg.addColorStop(1, 'rgba(20,60,200,0)');
    ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(c.x, c.y, c.s * 6, 0, TAU); ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';
}

function lab(ctx, w, h, t) {
  const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#03141a'); g.addColorStop(1, '#062a2c');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  // Measuring grid
  ctx.strokeStyle = 'rgba(80,220,210,0.08)'; ctx.lineWidth = 1;
  for (let x = 0; x < w; x += 22) { ctx.beginPath(); ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, h); ctx.stroke(); }
  for (let y = 0; y < h; y += 22) { ctx.beginPath(); ctx.moveTo(0, y + 0.5); ctx.lineTo(w, y + 0.5); ctx.stroke(); }
  ctx.globalCompositeOperation = 'lighter';
  // Live traces: force and velocity, like a force plate read-out
  const trace = (amp, freq, off, col, base) => {
    ctx.strokeStyle = col; ctx.lineWidth = 1.6; ctx.beginPath();
    for (let x = 0; x <= w; x += 3) { const u = x / w * freq + t * 0.9 + off, y = base + Math.sin(u) * amp * 0.6 + Math.sin(u * 2.3 + 1) * amp * 0.3 + Math.max(0, Math.sin(u * 0.5)) ** 8 * amp * 1.4; x ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
    ctx.stroke();
  };
  trace(h * 0.08, 9, 0, 'rgba(70,230,200,0.75)', h * 0.62);
  trace(h * 0.05, 13, 2, 'rgba(255,170,80,0.55)', h * 0.78);
  // Scanning beam
  const sx = ((t * 0.18) % 1) * w;
  const bg = ctx.createLinearGradient(sx - 60, 0, sx, 0); bg.addColorStop(0, 'rgba(60,230,210,0)'); bg.addColorStop(1, 'rgba(60,230,210,0.22)');
  ctx.fillStyle = bg; ctx.fillRect(sx - 60, 0, 60, h);
  ctx.fillStyle = 'rgba(140,255,235,0.8)'; ctx.fillRect(sx, 0, 1.5, h);
  // Corner brackets, like a capture frame
  ctx.strokeStyle = 'rgba(120,240,225,0.55)'; ctx.lineWidth = 2; const m = 12, k = 16;
  for (const [x, y, dx, dy] of [[m, m, 1, 1], [w - m, m, -1, 1], [m, h - m, 1, -1], [w - m, h - m, -1, -1]]) { ctx.beginPath(); ctx.moveTo(x, y + k * dy); ctx.lineTo(x, y); ctx.lineTo(x + k * dx, y); ctx.stroke(); }
  ctx.globalCompositeOperation = 'source-over';
}

// Behind every screen: slow sparks in the colour of the part of the app that's open (--glow-rgb on <body>).
function ambient(ctx, w, h, t, st) {
  if (!st.p || st.w !== w) { const r = rng(5); st.w = w; st.p = Array.from({ length: 70 }, () => ({ x: r() * w, y: r() * h, s: r() * 1.4 + 0.4, v: r() * 6 + 2, ph: r() * TAU })); }
  ctx.clearRect(0, 0, w, h);
  const rgb = (getComputedStyle(document.body).getPropertyValue('--glow-rgb') || '255,150,70').trim();
  for (const d of st.p) {
    const y = ((d.y - t * d.v) % h + h) % h, a = 0.18 + 0.18 * Math.sin(t * 0.9 + d.ph);
    ctx.fillStyle = `rgba(${rgb},${a})`; ctx.beginPath(); ctx.arc(d.x + Math.sin(t * 0.3 + d.ph) * 6, y, d.s, 0, TAU); ctx.fill();
  }
}
const SCENES = { helix, neurons, lab, ambient };
const live = new Set();
let raf = 0;
function frame(now) {
  raf = 0; const t = now / 1000;
  for (const s of live) draw(s, t);
  if (live.size && !document.hidden) raf = requestAnimationFrame(frame);
}
function draw(s, t) {
  const c = s.c, dpr = Math.min(2, window.devicePixelRatio || 1), w = c.clientWidth, h = c.clientHeight;
  if (!w || !h) return;
  if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
  const ctx = c.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  SCENES[s.kind](ctx, w, h, t, s.st);
}
const io = typeof IntersectionObserver === 'function' ? new IntersectionObserver(es => {
  for (const e of es) { const s = e.target.__hero; if (!s) continue; if (e.isIntersecting) live.add(s); else live.delete(s); }
  if (live.size && !raf && !still()) raf = requestAnimationFrame(frame);
}) : null;
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (!document.hidden && live.size && !raf && !still()) raf = requestAnimationFrame(frame); });

/** Start every hero canvas under `root` that isn't running yet. */
export function heroScan(root = typeof document !== 'undefined' ? document : null) {
  if (!root?.querySelectorAll) return;
  for (const c of root.querySelectorAll('canvas[data-hero]')) {
    if (c.__hero || !SCENES[c.dataset.hero]) continue;
    const s = { c, kind: c.dataset.hero, st: {} }; c.__hero = s;
    requestAnimationFrame(() => draw(s, performance.now() / 1000)); // one frame straight away (and the only one with reduced motion)
    io?.observe(c);
  }
}
export const HERO_KINDS = Object.keys(SCENES);
