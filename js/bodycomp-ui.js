// Body composition screen (#bodycomp), opened from the Longevity "Body composition" tile (QK 2026-12-11). Logic in
// js/bodycomp.js. Loaded lazily by js/app.js the first time the screen opens. Measuring stays on the body scan screen
// (tape or device body fat) and weigh-ins on Nutrition or Apple Health; this screen only shows them together.
import { bodyComp } from './bodycomp.js';
import { ARROWS, ago } from './biology.js';
import * as WU from './whtr-ui.js'; // 23 Dec 2026: the waist tape step and the waist-to-height card

const $ = q => document.querySelector(q);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const arrow = d => d ? `<span class="bio-arrow" aria-label="${ARROWS[d][1]}">${ARROWS[d][0]}</span>` : '';

const tile = (title, x, val, unit, sub) => `<div class="card bio-tile" data-bc="${esc(title)}" style="cursor:default">
  <span class="bio-top"><b>${esc(title)}</b>${x ? arrow(x.dir) : ''}</span>
  ${x ? `<span class="bio-val"><span class="num">${esc(val)}</span> <span class="small">${esc(unit)}</span></span>` : '<span class="bio-val muted small">Not checked yet</span>'}
  <span class="muted small bio-sub">${esc(x ? [sub, ago(x.at)].filter(Boolean).join(' · ') : '')}</span></div>`;

function line(pts, key, label) {
  if (pts.length < 2) return '';
  const W = 320, H = 90, v = pts.map(p => p[key]), lo = Math.min(...v), hi = Math.max(...v), rg = Math.max(0.5, hi - lo);
  const X = i => (8 + i * (W - 16) / (pts.length - 1)).toFixed(1), Y = x => (H - 10 - (x - lo) / rg * (H - 20)).toFixed(1);
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}" style="width:100%;height:auto;color:var(--accent)">
    <polyline fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" points="${pts.map((p, i) => `${X(i)},${Y(p[key])}`).join(' ')}"/></svg>`;
}

export function renderBodyComp(S, ctx = {}) {
  const root = $('#bcRoot'); if (!root) return;
  const b = bodyComp(S);
  const t = b.trend30, change = t ? (t.kg === 0 ? `About the same over ${t.days} days` : `${t.kg > 0 ? 'Up' : 'Down'} ${Math.abs(t.kg)} kg over ${t.days} days`) : null;
  root.innerHTML = `<div class="bio-grid" id="bcTiles">
      ${tile('Weight', b.weight, b.weight?.kg, 'kg', b.weight?.health ? 'From Apple Health' : null)}
      ${tile('Body fat', b.bodyFat, b.bodyFat?.pct, '%', b.bodyFat ? (b.bodyFat.from === 'health' ? 'From Apple Health' : b.bodyFat.from === 'device' ? 'Scale or scan' : 'Tape method, ±3–4%') : null)}
      ${tile('Fat-free mass', b.ffm, b.ffm?.kg, 'kg', 'Everything but fat')}
      ${tile('Waist', b.waist, b.waist?.cm, 'cm', null)}
    </div>
    ${WU.cardHtml(S)}
    ${b.muscle || b.water ? `<div class="card"><div class="kv" id="bcDevice">${b.muscle ? `<span>Muscle mass (your device)</span><span>${b.muscle.kg} kg</span>` : ''}${b.water ? `<span>Body water (your device)</span><span>${b.water.pct}%</span>` : ''}</div></div>` : ''}
    <div class="card stack" id="bcTrend">
      <div class="card-head" style="margin:0"><div><span class="eyebrow">Trend</span><h2 class="display h2">Weight</h2></div></div>
      ${b.series.length >= 2 ? line(b.series, 'kg', 'Your recent weigh-ins') : '<p class="muted small" style="margin:0">Two weigh-ins and the line appears here.</p>'}
      ${change ? `<p class="small" style="margin:0" id="bcChange">${esc(change)}</p>` : ''}
      ${b.bfSeries.length >= 2 ? `<div class="card-head" style="margin:0"><div><span class="eyebrow">Trend</span><h2 class="display h2">Body fat</h2></div></div>${line(b.bfSeries, 'pct', 'Your body-fat entries')}` : ''}
    </div>
    <div class="btn-row"><button type="button" class="ghost" id="bcMeasure" data-go="scan" data-scrollto="#calcBf">Measure body fat</button><button type="button" class="ghost" id="bcWeigh" data-go="food" data-scrollto="#foodWeight">Log a weigh-in</button></div>
    <p class="muted small" style="margin:0">Weigh-ins come from Nutrition, or from a smart scale through Apple Health. Patterns from your own readings. Not a diagnosis.</p>`;
  WU.bind(root, S, ctx, () => renderBodyComp(S, ctx));
}
