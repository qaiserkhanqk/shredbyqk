// "Your lifts" on the plan page: enter a recent hard set, see 12 weeks of weights, and where each lift could get to (QK,
// 29 Dec 2026). Pure HTML from numbers worked out in js/loadplan.js and js/strengthforecast.js. Tests: tests/lifts-card.test.mjs.
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/** A shaded range with its middle line: now, 4, 8 and 12 weeks. */
export function rangeChart(f, { toUnit = x => x, unit = 'kg', name = '' } = {}) {
  const P = [{ w: 0, mid: f.now, low: f.now, high: f.now }, ...f.points].map(p => ({ w: p.w, mid: toUnit(p.mid), low: toUnit(p.low), high: toUnit(p.high) }));
  const lo = Math.floor(Math.min(...P.map(p => p.low)) / 5) * 5, hi = Math.ceil(Math.max(...P.map(p => p.high)) / 5) * 5, X = w => 40 + w / 12 * 300, Y = v => 12 + (1 - (v - lo) / (hi - lo || 1)) * 104, pt = (w, v) => `${X(w).toFixed(1)} ${Y(v).toFixed(1)}`, last = P[P.length - 1];
  return `<svg viewBox="0 0 360 140" role="img" aria-label="${esc(name)}: now about ${Math.round(P[0].mid)} ${unit}, likely ${Math.round(last.low)} to ${Math.round(last.high)} ${unit} in 12 weeks">${[lo, (lo + hi) / 2, hi].map(v => `<line x1="40" x2="340" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}" style="stroke:var(--line)"/><text x="34" y="${(Y(v) + 4).toFixed(1)}" text-anchor="end" font-size="10" style="fill:var(--muted)">${Math.round(v * 10) / 10}</text>`).join('')}
    <path d="M${P.map(p => pt(p.w, p.high)).join(' L')} L${[...P].reverse().map(p => pt(p.w, p.low)).join(' L')} Z" style="fill:var(--z2)" fill-opacity=".25"/><path d="M${P.map(p => pt(p.w, p.mid)).join(' L')}" fill="none" style="stroke:var(--z2)" stroke-width="3" stroke-linecap="round"/>
    ${P.map(p => `<text x="${X(p.w).toFixed(1)}" y="134" text-anchor="middle" font-size="10" style="fill:var(--muted)">${p.w ? p.w + ' wk' : 'Now'}</text>`).join('')}</svg>`;
}
const down = v => Math.floor(v / 2.5 + 1e-9) * 2.5, up = v => Math.ceil(v / 2.5 - 1e-9) * 2.5;
const WHY = { data: 'Log 3 weeks of hard sets to see where this could go.', missed: 'Train a few more weeks to see where this could go.', falling: 'Down lately. Keep logging.' };

/** o: { lifts: [{ ex, scheme, max }], weeks: loadplan.ahead(), forecasts: [{ ex, f }], told(ex), unit, name(ex), fmt(kg), toUnit(kg) } */
export function liftsCardHTML({ lifts, weeks, forecasts = [], told, unit, name, fmt, toUnit }) {
  const rows = lifts.map(r => { const t = told(r.ex), n = esc(name(r.ex)); return `<div class="know-row" data-know="${esc(r.ex)}"><span>${n}</span><label class="field"><input type="number" inputmode="decimal" min="0" placeholder="${unit}" value="${t ? +toUnit(t.kg).toFixed(1) : ''}" aria-label="${n} weight (${unit})" data-kk></label><span class="muted">×</span><label class="field"><input type="number" inputmode="numeric" min="1" max="10" placeholder="reps" value="${t ? t.reps : ''}" aria-label="${n} reps" data-kr></label></div>`; }).join('');
  const table = weeks.length ? `<details class="ob-know" id="liftWeeks"><summary>Your next 12 weeks</summary><div class="wk-table"><table class="small"><thead><tr><th scope="col">Week</th>${weeks.map(w => `<th scope="col">${esc(name(w.ex))}<br><span class="muted">${w.sets} × ${w.reps}</span></th>`).join('')}</tr></thead><tbody>${weeks[0].weeks.map((x, i) => `<tr><th scope="row">${x.n}${x.easy ? ' <span class="muted">easy</span>' : ''}</th>${weeks.map(w => `<td>${esc(fmt(w.weeks[i].kg))}</td>`).join('')}</tr>`).join('')}</tbody></table></div><p class="muted small" style="margin:0">Changes as you log.</p></details>` : '';
  // The same reason for every lift is said once, not once a lift.
  const why = [...new Set(forecasts.filter(x => !x.f.ok && WHY[x.f.why]).map(x => x.f.why))], one = why.length === 1 && forecasts.every(x => !x.f.ok);
  const graph = one ? `<p class="small muted" style="margin:0" data-fc="all">${WHY[why[0]]}</p>` : forecasts.map(({ ex, f }) => { const n = esc(name(ex)); if (!f.ok) return WHY[f.why] ? `<p class="small muted" style="margin:0" data-fc="${esc(ex)}"><b>${n}</b>: ${WHY[f.why]}</p>` : ''; const p = f.points[2];
    return `<div data-fc="${esc(ex)}"><p class="small" style="margin:0"><b>${n}</b>: around ${down(toUnit(p.low))} to ${up(toUnit(p.high))} ${unit} in 12 weeks</p>${rangeChart(f, { toUnit, unit, name: name(ex) })}</div>`; }).join('');
  return `<div class="season" id="myLifts"><span class="eyebrow">Your lifts</span><p class="small" style="margin:0">A hard set you did lately. No need to test your max.</p>${rows}<button type="button" class="ghost" data-liftssave>Fill in my weights</button>${table}${graph ? `<span class="eyebrow">Where this could go</span>${graph}${forecasts.some(x => x.f.ok) ? '<p class="muted small" style="margin:0">If you train as planned. An estimate of your best single, not a promise. Some people stay the same.</p>' : ''}` : ''}</div>`;
}
/** What they typed: { list: [{ ex, kg, reps }] } in their unit, or { bad: message, list: [] }. A row left empty is skipped. */
export function readLifts(box) {
  const list = [];
  for (const row of box?.querySelectorAll('[data-know]') || []) { const a = row.querySelector('[data-kk]').value, b = row.querySelector('[data-kr]').value, kg = parseFloat(a), reps = Number(b); if (!a && !b) continue;
    if (row.querySelector('[data-kk]').defaultValue === a && row.querySelector('[data-kr]').defaultValue === b) continue; // not touched: an older entry (sign-up takes up to 20 reps) must not stop a new one
    if (!(kg > 0 && kg <= 1100)) return { bad: 'Check the weight.', list: [] };
    if (!(Number.isInteger(reps) && reps >= 1 && reps <= 10)) return { bad: 'Use a set of 1 to 10 reps.', list: [] };
    list.push({ ex: row.dataset.know, kg, reps }); }
  return { list };
}
