// Shared interaction for the five design prototypes: springs, press, tilt + parallax cards, drag-to-rotate,
// swipe decks, tab navigation (same five tabs as the app) and a reduced-motion version.
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/* ---------- reduced motion: the phone's setting, or the switch on each prototype ---------- */
const mq = matchMedia('(prefers-reduced-motion: reduce)');
export const reduced = () => document.documentElement.classList.contains('rm');
export function initMotionSwitch(btn) {
  const saved = localStorage.getItem('dopt_motion');
  const set = on => { document.documentElement.classList.toggle('rm', on); if (btn) { btn.setAttribute('aria-pressed', String(on)); btn.textContent = on ? 'Motion: reduced' : 'Motion: full'; } dispatchEvent(new Event('motionchange')); };
  set(saved ? saved === 'reduced' : mq.matches);
  btn?.addEventListener('click', () => { const on = !reduced(); localStorage.setItem('dopt_motion', on ? 'reduced' : 'full'); set(on); });
}

/* ---------- a critically-damped-ish spring ---------- */
export class Spring {
  constructor(v = 0, { k = 170, c = 22 } = {}) { this.v = v; this.to = v; this.vel = 0; this.k = k; this.c = c; }
  set(to) { this.to = to; } snap(v) { this.v = this.to = v; this.vel = 0; }
  step(dt) { if (reduced()) { this.v = this.to; this.vel = 0; return false; } const a = this.k * (this.to - this.v) - this.c * this.vel; this.vel += a * dt; this.v += this.vel * dt; const moving = Math.abs(this.vel) > 1e-3 || Math.abs(this.to - this.v) > 1e-3; if (!moving) this.v = this.to; return moving; }
}

/* ---------- tilt + parallax on cards ([data-tilt]); children with data-depth float above ---------- */
export function initTilt(root = document, max = 7) {
  for (const el of $$('[data-tilt]', root)) {
    if (el._tilt) continue; el._tilt = true;
    const sx = new Spring(0, { k: 220, c: 18 }), sy = new Spring(0, { k: 220, c: 18 }), sp = new Spring(1, { k: 380, c: 20 });
    let raf = 0, last = 0;
    const paint = () => {
      const deep = $$('[data-depth]', el);
      el.style.transform = `perspective(900px) rotateX(${sy.v}deg) rotateY(${sx.v}deg) scale(${sp.v})`;
      el.style.setProperty('--gx', `${50 + sx.v * 5}%`); el.style.setProperty('--gy', `${50 - sy.v * 5}%`);
      for (const d of deep) d.style.transform = `translate3d(${sx.v * +d.dataset.depth * 0.9}px, ${-sy.v * +d.dataset.depth * 0.9}px, ${+d.dataset.depth * 2}px)`;
    };
    const loop = t => { const dt = Math.min(0.032, (t - (last || t)) / 1000 || 0.016); last = t; const m = [sx.step(dt), sy.step(dt), sp.step(dt)].some(Boolean); paint(); raf = m ? requestAnimationFrame(loop) : 0; if (!m) last = 0; };
    const go = () => { if (!raf) raf = requestAnimationFrame(loop); };
    const move = e => { if (reduced()) return; const r = el.getBoundingClientRect(); const m = +el.dataset.tilt || max; sx.set(((e.clientX - r.left) / r.width - 0.5) * 2 * m); sy.set(-((e.clientY - r.top) / r.height - 0.5) * 2 * m); go(); };
    el.addEventListener('pointerdown', e => { sp.set(reduced() ? 1 : 0.975); move(e); go(); });
    el.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' || e.buttons) move(e); });
    const out = () => { sx.set(0); sy.set(0); sp.set(1); go(); };
    el.addEventListener('pointerup', out); el.addEventListener('pointercancel', out); el.addEventListener('pointerleave', out);
  }
}

/* ---------- drag to rotate (with inertia) and tap, on a 3D canvas ---------- */
export function orbit(el, { onRotate, onTap, yaw = 0, pitch = 10, minPitch = -10, maxPitch = 40 }) {
  const st = { yaw, pitch, vy: 0, vp: 0, dragging: false };
  let x0 = 0, y0 = 0, lx = 0, ly = 0, moved = 0, raf = 0;
  const spin = () => {
    raf = 0; if (st.dragging || reduced()) return;
    st.vy *= 0.93; st.vp *= 0.9; st.yaw += st.vy; st.pitch = Math.max(minPitch, Math.min(maxPitch, st.pitch + st.vp));
    onRotate(st); if (Math.abs(st.vy) > 0.02 || Math.abs(st.vp) > 0.02) raf = requestAnimationFrame(spin);
  };
  el.style.touchAction = 'pan-y';
  el.addEventListener('pointerdown', e => { st.dragging = true; x0 = lx = e.clientX; y0 = ly = e.clientY; moved = 0; st.vy = st.vp = 0; el.setPointerCapture(e.pointerId); });
  el.addEventListener('pointermove', e => {
    if (!st.dragging) return;
    const dx = e.clientX - lx, dy = e.clientY - ly; lx = e.clientX; ly = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
    st.yaw += dx * 0.5; st.pitch = Math.max(minPitch, Math.min(maxPitch, st.pitch + dy * 0.25)); st.vy = dx * 0.5; st.vp = dy * 0.2; onRotate(st);
  });
  const up = e => { if (!st.dragging) return; st.dragging = false; if (moved < 8) onTap?.(e); else if (!raf) raf = requestAnimationFrame(spin); };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  el.tabIndex = 0;
  el.addEventListener('keydown', e => { const k = { ArrowLeft: -15, ArrowRight: 15 }[e.key]; if (k) { st.yaw += k; onRotate(st); e.preventDefault(); } if (e.key === 'Enter' || e.key === ' ') { onTap?.(e); e.preventDefault(); } });
  return st;
}

/* ---------- navigation: the app's five tabs; the board opens from Home ---------- */
export function initNav({ onShow } = {}) {
  const show = id => {
    $$('.screen').forEach(s => s.classList.toggle('on', s.id === id));
    const tab = id === 'board' ? 'home' : id;
    $$('.tabs [data-tab]').forEach(b => { const on = b.dataset.tab === tab; b.classList.toggle('on', on); if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    scrollTo({ top: 0, behavior: 'instant' }); onShow?.(id); history.replaceState(null, '', '#/' + id);
  };
  $$('.tabs [data-tab]').forEach(b => b.addEventListener('click', () => {
    const id = b.dataset.tab; if (['longevity', 'mind'].includes(id)) return toast(`${b.textContent.trim()} isn't part of this sample. Home, Training, Nutrition and the leaderboard are.`);
    show(id);
  }));
  document.addEventListener('click', e => { const g = e.target.closest('[data-go]'); if (g) show(g.dataset.go); });
  const start = location.hash.replace(/^#\/?/, '');
  show(['home', 'train', 'food', 'board'].includes(start) ? start : 'home');
  return show;
}

export function toast(msg) {
  let t = $('#toast'); if (!t) { t = document.createElement('div'); t.id = 'toast'; t.setAttribute('role', 'status'); document.body.append(t); }
  t.textContent = msg; t.classList.add('on'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('on'), 2600);
}

/** The bottom tab bar, as in the app: Training · Nutrition · Home · Longevity · Mind. */
export const TABS = `<nav class="tabs" aria-label="Main">
  <button type="button" data-tab="train"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6.5 6.5v11M17.5 6.5v11M3 9v6M21 9v6M6.5 12h11"/></svg>Training</button>
  <button type="button" data-tab="food"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 11h16a8 8 0 0 1-16 0z"/><path d="M9 7c0-1.5 1-2 1-3.5M14 7c0-1.5 1-2 1-3.5"/></svg>Nutrition</button>
  <button type="button" data-tab="home" class="tab-home"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/></svg>Home</button>
  <button type="button" data-tab="longevity"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 3c0 6 10 6 10 12s-10 6-10 6"/><path d="M17 3c0 6-10 6-10 12s10 6 10 6"/><path d="M8.5 7h7M8.5 17h7"/></svg>Longevity</button>
  <button type="button" data-tab="mind"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4a3 3 0 0 0-3 3 3 3 0 0 0-2 5 3 3 0 0 0 2 5 3 3 0 0 0 3 3h1V4z"/><path d="M15 4a3 3 0 0 1 3 3 3 3 0 0 1 2 5 3 3 0 0 1-2 5 3 3 0 0 1-3 3h-1V4z"/></svg>Mind</button>
</nav>`;

/** Apply a palette as CSS custom properties. */
export function applyPalette(p) {
  const r = document.documentElement.style;
  for (const [k, v] of Object.entries(p)) if (typeof v === 'string' && v.startsWith('#')) r.setProperty('--' + k.replace(/[A-Z]/g, m => '-' + m.toLowerCase()), v);
  document.documentElement.dataset.mode = p.mode;
  const meta = document.querySelector('meta[name="theme-color"]'); if (meta) meta.content = p.bg;
}

/** A frame loop for springs that stops by itself. tick(dt) returns true while still moving. */
export function animate(tick) {
  let raf = 0, last = 0;
  const loop = t => { const dt = Math.min(0.032, last ? (t - last) / 1000 : 0.016); last = t; if (tick(dt)) raf = requestAnimationFrame(loop); else { raf = 0; last = 0; } };
  return () => { if (!raf) raf = requestAnimationFrame(loop); };
}
