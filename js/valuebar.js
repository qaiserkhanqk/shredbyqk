// Shared "value against a target" component (QK UX & retention master brief, 16 Dec 2026, P0 §3–4).
// One labelled value, its target and unit, and a bar whose decorative fill is capped at 100%. The exact numbers are
// never clipped, shortened or shrunk: the value may break onto a second line only between "consumed /" and
// "target unit", and the target keeps its unit (non-breaking space). Numbers sit in <bdi> so Urdu (RTL) never
// reorders "185/160". Above target reads "25 g above", never a negative "left".
// Pure: no DOM, so it can be unit-tested and reused by any constrained card.
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const defaultFmt = v => Math.round(+v || 0).toLocaleString('en-GB');

/** Fill width for the bar: 0–100, decorative only. Missing, zero or non-finite targets give no fill. */
export function fillPct(value, target) {
  const v = +value, t = +target;
  if (!Number.isFinite(v) || !Number.isFinite(t) || t <= 0 || v <= 0) return 0;
  return Math.min(100, Math.round(v / t * 1000) / 10);
}

/** Where the value stands against its target: { state: 'none'|'under'|'met'|'above', diff } (diff ≥ 0, rounded). */
export function standing(value, target, fmt = defaultFmt) {
  const v = +value || 0, t = +target;
  if (!Number.isFinite(t) || t <= 0) return { state: 'none', diff: 0 };
  const d = Math.round(v - t);
  if (fmt(Math.abs(d)) === fmt(0)) return { state: 'met', diff: 0 };
  return d > 0 ? { state: 'above', diff: d } : { state: 'under', diff: -d };
}

/** HTML for one value row: label, "value/target unit" and a capped bar. Screen readers get one plain sentence. */
export function valueBar({ label, value, target, unit = '', fmt = defaultFmt, cls = '' }) {
  const hasT = Number.isFinite(+target) && +target > 0, u = unit ? ' ' + esc(unit) : '';
  const st = standing(value, target, fmt);
  const said = `${label}: ${fmt(value)}${unit ? ' ' + unit : ''}${hasT ? ` of ${fmt(target)}${unit ? ' ' + unit : ''}${st.state === 'above' ? `, ${fmt(st.diff)} above` : ''}` : ''}`;
  return `<div class="vt${cls ? ' ' + cls : ''}" role="group" aria-label="${esc(said)}"><div class="vt-row" aria-hidden="true"><span class="vt-l">${esc(label)}</span>`
    + `<span class="vt-v data"><bdi>${fmt(value)}</bdi>${hasT ? `<span class="vt-of">/<wbr><bdi>${fmt(target)}</bdi>${u}</span>` : u}</span></div>`
    + `<i class="vt-track" aria-hidden="true"><b style="width:${fillPct(value, target)}%"></b></i></div>`;
}
