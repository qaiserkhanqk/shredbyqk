// A small line chart of one blood test over time, with the lab's own range shaded (research, 2026-12-09: "each test gets
// a small line chart with the lab's own range shaded"; no "optimal zones" of Shred's own). Shown from the second result.
// Pure: returns an SVG string. tests/labs.test.mjs.
import { marker, trend, rangeFor, show, dayKey } from './bloods.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const short = at => new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: '2-digit' });

/** The numbers behind the chart: points in the display unit and the band (the latest lab range, else the typical one). */
export function chartData(log = [], id, sex, unit) {
  const m = marker(id); if (!m) return null;
  const pts = trend(log, id); if (pts.length < 2) return null;
  const u = unit || pts[pts.length - 1].unit || m.units[0];
  const withLab = [...pts].reverse().find(e => e.lo != null || e.hi != null), r = rangeFor(withLab || pts[pts.length - 1], sex);
  return {
    unit: u, source: r.source,
    points: pts.map(e => ({ at: e.at, day: dayKey(e.at), v: show(m, u, e.si) })),
    lo: r.lo != null ? show(m, u, r.lo) : null, hi: r.hi != null ? show(m, u, r.hi) : null,
  };
}

/** The chart as SVG. Returns '' when there are fewer than two results. */
export function chartSVG(log, id, sex, { w = 320, h = 120, unit } = {}) {
  const d = chartData(log, id, sex, unit); if (!d) return '';
  const m = marker(id), padL = 6, padR = 6, padT = 10, padB = 22;
  const vs = d.points.map(p => p.v).concat([d.lo, d.hi].filter(v => v != null));
  let yMin = Math.min(...vs), yMax = Math.max(...vs); const span = (yMax - yMin) || Math.abs(yMax) || 1; yMin -= span * 0.15; yMax += span * 0.15;
  const t0 = d.points[0].at, t1 = d.points[d.points.length - 1].at, ts = (t1 - t0) || 1;
  const X = at => padL + (w - padL - padR) * (at - t0) / ts, Y = v => padT + (h - padT - padB) * (1 - (v - yMin) / (yMax - yMin));
  const band = d.lo != null || d.hi != null
    ? `<rect class="bc-band" x="${padL}" y="${Y(d.hi ?? yMax).toFixed(1)}" width="${w - padL - padR}" height="${(Y(d.lo ?? yMin) - Y(d.hi ?? yMax)).toFixed(1)}" rx="4"></rect>` : '';
  const line = d.points.map((p, i) => `${i ? 'L' : 'M'}${X(p.at).toFixed(1)},${Y(p.v).toFixed(1)}`).join(' ');
  const out = p => (d.lo != null && p.v < d.lo) || (d.hi != null && p.v > d.hi);
  const dots = d.points.map(p => `<circle class="bc-dot${out(p) ? ' out' : ''}" cx="${X(p.at).toFixed(1)}" cy="${Y(p.v).toFixed(1)}" r="4"><title>${esc(short(p.at))}: ${p.v} ${esc(d.unit)}</title></circle>`).join('');
  const rangeTxt = d.lo != null && d.hi != null ? `${d.lo}–${d.hi}` : d.hi != null ? `up to ${d.hi}` : d.lo != null ? `${d.lo} and above` : '';
  const label = `${m.name} over time: ${d.points.map(p => `${p.v} on ${short(p.at)}`).join(', ')}.${rangeTxt ? ` Shaded: ${d.source === 'lab' ? 'your lab\'s' : 'the typical'} range, ${rangeTxt} ${d.unit}.` : ''}`;
  return `<svg class="bc" viewBox="0 0 ${w} ${h}" width="100%" role="img" aria-label="${esc(label)}" data-bc="${esc(id)}">${band}<path class="bc-line" d="${line}" fill="none"></path>${dots}`
    + `<text class="bc-t" x="${padL}" y="${h - 6}">${esc(short(t0))}</text><text class="bc-t" x="${w - padR}" y="${h - 6}" text-anchor="end">${esc(short(t1))}</text></svg>`;
}
