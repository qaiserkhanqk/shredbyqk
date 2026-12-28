// Drawn hair and scalp for the live scalp scanner's tests and pictures: canvas painting only, no real person.
export function draw(g, W, H, view, { skin = [205, 160, 135], hair = [38, 28, 24], specks = true, seed = 3, dx = 0, part = 0.05 } = {}) {
  let s = seed; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, rgb = (c, k = 1) => `rgb(${c.map(v => Math.round(Math.min(255, v * k))).join()})`;
  g.fillStyle = rgb(hair); g.fillRect(0, 0, W, H); const edge = view === 'front' || view.startsWith('temple');
  const strands = (n, f) => { for (let i = 0; i < n; i++) { const k = 0.7 + r() * 1.7; g.strokeStyle = rgb(hair, k); g.lineWidth = W / 500 * (0.8 + r()); g.beginPath(); f(); g.stroke(); } };
  if (edge) { g.fillStyle = rgb(skin); g.beginPath(); if (view === 'front') g.ellipse(W / 2 + dx, H * 1.02, W * 0.85, H * 0.5, 0, 0, 7); else g.ellipse((view === 'templeL' ? 0.1 : 0.9) * W + dx, H * 0.75, W * 0.62, H * 0.42, 0, 0, 7); g.fill();
    strands(900, () => { const x = r() * W, y = r() * H * 0.5; g.moveTo(x, y); g.quadraticCurveTo(x + W * 0.03, y - H * 0.08, x + (r() - 0.5) * W * 0.1, y - H * 0.2); }); return; }
  if (view === 'parting') { const m = W / 2 + dx; g.fillStyle = rgb(skin); g.beginPath(); for (let y = 0; y <= H; y += 8) g.lineTo(m - W * part * (0.85 + r() * 0.3), y); for (let y = H; y >= 0; y -= 8) g.lineTo(m + W * part * (0.85 + r() * 0.3), y); g.fill();
    strands(2600, () => { const y = r() * H, side = r() < 0.5 ? -1 : 1, x = m + side * W * (part + r() * 0.5); g.moveTo(x, y); g.quadraticCurveTo(x + side * W * 0.1, y + H * 0.02, x + side * W * 0.22, y + H * 0.06); });
    if (specks) for (let i = 0; i < 46; i++) { g.fillStyle = 'rgb(250,250,248)'; g.beginPath(); g.arc(m + (r() - 0.5) * W * part * 1.4, r() * H, W / 170, 0, 7); g.fill(); } return; }
  strands(3200, () => { const a = r() * 6.28, q = r() * W * 0.7, x = W / 2 + dx + Math.cos(a) * q, y = H / 2 + Math.sin(a) * q; g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a + 0.5) * W * 0.07, y + Math.sin(a + 0.5) * W * 0.07, x + Math.cos(a + 0.9) * W * 0.16, y + Math.sin(a + 0.9) * W * 0.16); });
  g.fillStyle = rgb(skin); g.beginPath(); for (let i = 0; i < 26; i++) { const a = i / 26 * 6.28, q = W * (0.05 + r() * 0.045); g.lineTo(W / 2 + dx + Math.cos(a) * q, H / 2 + Math.sin(a) * q); } g.fill();
}
