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
export function orbit(el, { onRotate, onTap, onPinch, onRelease, yaw = 0, pitch = 10, minPitch = -10, maxPitch = 40 }) {
  const pts = new Map(); let pd0 = 0;
  const gap = () => { const [a, b] = [...pts.values()]; return Math.hypot(a.x - b.x, a.y - b.y) || 1; };
  const st = { yaw, pitch, vy: 0, vp: 0, dragging: false };
  let x0 = 0, y0 = 0, lx = 0, ly = 0, moved = 0, raf = 0;
  const spin = () => {
    raf = 0; if (st.dragging || reduced()) return;
    st.vy *= 0.93; st.vp *= 0.9; st.yaw += st.vy; st.pitch = Math.max(minPitch, Math.min(maxPitch, st.pitch + st.vp));
    onRotate(st); if (Math.abs(st.vy) > 0.02 || Math.abs(st.vp) > 0.02) raf = requestAnimationFrame(spin);
  };
  el.style.touchAction = 'pan-y';
  el.addEventListener('pointerdown', e => { pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (pts.size === 2 && onPinch) { pd0 = gap(); moved = 99; return; } st.dragging = true; x0 = lx = e.clientX; y0 = ly = e.clientY; moved = 0; st.vy = st.vp = 0; el.setPointerCapture(e.pointerId); });
  el.addEventListener('pointermove', e => {
    if (pts.has(e.pointerId)) pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 2 && onPinch) { onPinch(gap() / pd0); pd0 = gap(); return; }
    if (!st.dragging) return;
    const dx = e.clientX - lx, dy = e.clientY - ly; lx = e.clientX; ly = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
    st.yaw += dx * 0.5; st.pitch = Math.max(minPitch, Math.min(maxPitch, st.pitch + dy * 0.25)); st.vy = dx * 0.5; st.vp = dy * 0.2; onRotate(st);
  });
  const up = e => { pts.delete(e.pointerId); if (!st.dragging) return; if (pts.size) return; st.dragging = false; if (moved < 8) onTap?.(e); else if (onRelease) onRelease(st); else if (!raf) raf = requestAnimationFrame(spin); };
  if (onPinch) { // Safari's own pinch events (iPhone), so the page itself doesn't zoom
    let g = 1; el.addEventListener('gesturestart', e => { e.preventDefault(); g = 1; });
    el.addEventListener('gesturechange', e => { e.preventDefault(); onPinch(e.scale / g); g = e.scale; });
    el.addEventListener('wheel', e => { if (!e.ctrlKey) return; e.preventDefault(); onPinch(Math.exp(-e.deltaY * 0.01)); }, { passive: false });
  }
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

/* ---------- light haptics: the native app's Haptics plugin if present, else vibrate (Android); iPhone Safari has none ---------- */
export function haptic(kind = 'light') {
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return; // only after the first touch
  try {
    const H = window.Capacitor?.Plugins?.Haptics;
    if (H) return kind === 'select' ? H.selectionChanged?.() : H.impact?.({ style: kind === 'medium' ? 'MEDIUM' : 'LIGHT' });
    navigator.vibrate?.(kind === 'medium' ? 14 : 6);
  } catch {}
}

/* ---------- a bottom sheet: drag it down or tap outside to close ---------- */
export function openSheet(html, { label = 'Details' } = {}) {
  closeSheet();
  const wrap = document.createElement('div'); wrap.className = 'sheet-wrap';
  wrap.innerHTML = `<div class="sheet-bg"></div><div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(label)}"><div class="grab" aria-hidden="true"></div>
    <button type="button" class="sheet-x" aria-label="Close">×</button><div class="sheet-body">${html}</div></div>`;
  document.body.append(wrap);
  const sh = $('.sheet', wrap), prev = document.activeElement;
  const y = new Spring(1, { k: 260, c: 26 });
  let raf = 0, last = 0, closing = false;
  const paint = () => { sh.style.transform = `translateY(${y.v * 100}%)`; wrap.style.setProperty('--fade', String(Math.max(0, 1 - y.v))); };
  const loop = t => { const dt = Math.min(0.032, (t - (last || t)) / 1000 || 0.016); last = t; const m = y.step(dt); paint(); if (m) raf = requestAnimationFrame(loop); else { raf = 0; last = 0; if (closing) { wrap.remove(); prev?.focus?.(); } } };
  const go = () => { if (!raf) raf = requestAnimationFrame(loop); };
  const close = () => { closing = true; y.set(1.05); go(); };
  wrap._close = close; y.set(0); go(); haptic('light');
  $('.sheet-bg', wrap).onclick = close; $('.sheet-x', wrap).onclick = close; $('.sheet-x', wrap).focus();
  wrap.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
  let y0 = null, h = 1;
  sh.addEventListener('pointerdown', e => { if (e.target.closest('button, a, input')) return; y0 = e.clientY; h = sh.offsetHeight; sh.setPointerCapture(e.pointerId); });
  sh.addEventListener('pointermove', e => { if (y0 == null) return; y.snap(Math.max(0, (e.clientY - y0) / h)); paint(); });
  const up = e => { if (y0 == null) return; const d = (e.clientY - y0) / h; y0 = null; if (d > 0.25) close(); else { y.set(0); go(); } };
  sh.addEventListener('pointerup', up); sh.addEventListener('pointercancel', up);
  return { close, el: sh };
}
export const closeSheet = () => $('.sheet-wrap')?._close?.();

/* ---------- a small trend line (SVG), labelled with first and last values ---------- */
export function sparkline(vals, { w = 300, h = 70, unit = '', lowerIsBetter = false, labels = [] } = {}) {
  const lo = Math.min(...vals), hi = Math.max(...vals), sp = hi - lo || 1, n = vals.length;
  const X = i => 8 + i * (w - 16) / (n - 1), Y = v => 8 + (h - 22) * (1 - (v - lo) / sp);
  const d = vals.map((v, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(v).toFixed(1)}`).join(' ');
  const up = vals[n - 1] >= vals[0], good = lowerIsBetter ? !up : up;
  return `<svg class="spark" viewBox="0 0 ${w} ${h}" width="100%" role="img" aria-label="Trend from ${vals[0]}${unit} to ${vals[n - 1]}${unit}">
    <path d="${d} L${X(n - 1)} ${h - 14} L${X(0)} ${h - 14} Z" fill="var(--accent)" opacity=".12"/>
    <path d="${d}" fill="none" stroke="var(--accent)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" pathLength="1" class="draw"/>
    ${vals.map((v, i) => `<circle cx="${X(i)}" cy="${Y(v)}" r="${i === n - 1 ? 4 : 2.2}" fill="${i === n - 1 ? 'var(--text)' : 'var(--accent)'}"/>`).join('')}
    ${labels.length ? `<text x="${X(0)}" y="${h - 2}" class="sl">${esc(labels[0])}</text><text x="${X(n - 1)}" y="${h - 2}" text-anchor="end" class="sl">${esc(labels[1])}</text>` : ''}
  </svg><p class="tiny" style="margin-top:4px;color:var(--${good ? 'good' : 'warn'})">${up ? '▲ Up' : '▼ Down'} ${Math.abs(+(vals[n - 1] - vals[0]).toFixed(1))}${unit}${labels.length ? ` since ${esc(labels[0])}` : ''}</p>`;
}

/* ---------- pull down at the top of a screen to refresh ---------- */
export function pullToRefresh(screen, onRefresh) {
  const tip = document.createElement('div'); tip.className = 'ptr'; tip.setAttribute('aria-hidden', 'true'); tip.innerHTML = '<i></i><span>Pull to refresh</span>';
  screen.prepend(tip);
  let y0 = null, d = 0, busy = false;
  const set = v => { d = v; tip.style.height = `${v}px`; tip.style.opacity = String(Math.min(1, v / 60)); tip.classList.toggle('ready', v > 70); $('span', tip).textContent = v > 70 ? 'Let go to refresh' : 'Pull to refresh'; };
  screen.addEventListener('touchstart', e => { if (!busy && scrollY <= 0 && screen.classList.contains('on')) y0 = e.touches[0].clientY; }, { passive: true });
  screen.addEventListener('touchmove', e => { if (y0 == null) return; const dy = e.touches[0].clientY - y0; if (dy <= 0) return set(0); set(Math.min(110, dy * 0.5)); }, { passive: true });
  screen.addEventListener('touchend', async () => {
    if (y0 == null) return; y0 = null;
    if (d > 70) { busy = true; haptic('medium'); tip.classList.add('busy'); $('span', tip).textContent = 'Refreshing…'; set(54); await onRefresh(); tip.classList.remove('busy'); busy = false; }
    tip.style.transition = 'height .35s var(--spring), opacity .25s'; set(0); setTimeout(() => tip.style.transition = '', 400);
  });
  return () => onRefresh(); // for a keyboard / button refresh
}

/** Expand or collapse a row's details (aria-expanded on the row). */
export function wireExpand(root, sel, render) {
  root.addEventListener('click', e => {
    const row = e.target.closest(sel); if (!row || e.target.closest('.set, .add, a')) return;
    const open = row.getAttribute('aria-expanded') !== 'true';
    root.querySelectorAll(`${sel}[aria-expanded="true"]`).forEach(r => { if (r !== row) { r.setAttribute('aria-expanded', 'false'); r.nextElementSibling?.classList.contains('more') && r.nextElementSibling.remove(); } });
    row.setAttribute('aria-expanded', String(open));
    if (open) { row.insertAdjacentHTML('afterend', `<div class="more">${render(row)}</div>`); haptic('select'); }
    else if (row.nextElementSibling?.classList.contains('more')) row.nextElementSibling.remove();
  });
  root.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches(sel)) { e.preventDefault(); e.target.click(); } });
  root.querySelectorAll(sel).forEach(r => { r.tabIndex = 0; r.setAttribute('role', 'button'); r.setAttribute('aria-expanded', 'false'); });
}
