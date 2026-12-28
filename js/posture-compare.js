// Two posture dates side by side (27 Dec 2026). Pure: no DOM, no storage. Reads S.scans; no photo is ever kept.
// Until now a posture scan kept only what it noted (the finding titles). From this version it also keeps its few numbers
// (numbersOf, saved as `m` on the same record), so two dates can be compared. Dates from before that have no numbers, and
// the comparison says so and shows what was noted instead: a number is never worked out backwards.
// Tests: tests/posture-compare.test.mjs.

// key, the label js/bodyscan.js analyse() gives it, the view, the unit, decimals, [word when plus, word when minus],
// and `same`: a smaller difference reads "about the same". bodyscan.js has no measured repeat error, so every `same` is
// a product choice [J]: 3° for the level lines (the scan's own line for noting one), about 5 for the rest, because a
// phone moved, a turned foot or a different top shifts them by about that much. It hides changes; it never claims one.
export const MEASURES = Object.freeze([
  { k: 'sh', label: 'Shoulder tilt', view: 'front', unit: '°', dp: 1, sided: true, words: ['left lower', 'right lower'], same: 3 },
  { k: 'hp', label: 'Hip tilt', view: 'front', unit: '°', dp: 1, sided: true, words: ['left lower', 'right lower'], same: 3 },
  { k: 'lk', label: 'Left knee alignment', view: 'front', unit: '%', dp: 1, words: ['in', 'out'], same: 4 },
  { k: 'rk', label: 'Right knee alignment', view: 'front', unit: '%', dp: 1, words: ['in', 'out'], same: 4 },
  { k: 'ws', label: 'Weight shift', view: 'front', unit: '%', dp: 0, sided: true, words: ['to the left', 'to the right'], same: 6 },
  { k: 'hd', label: 'Head position', view: 'side', unit: '%', dp: 0, words: ['forward', 'back'], same: 5 },
  { k: 'nk', label: 'Neck angle from vertical', view: 'side', unit: '°', dp: 0, words: ['forward', 'back'], same: 5 },
  { k: 'sv', label: 'Shoulders vs hips', view: 'side', unit: '%', dp: 0, words: ['forward', 'back'], same: 5 },
  { k: 'kn', label: 'Knee angle', view: 'side', unit: '°', dp: 0, same: 5 },
  { k: 'ha', label: 'Hips vs ankles', view: 'side', unit: '%', dp: 0, words: ['forward', 'back'], same: 5 },
  { k: 'ub', label: 'Upper-back curve (outline)', view: 'side', unit: '%', dp: 0, same: 5 },
  { k: 'lb', label: 'Lower-back curve (outline)', view: 'side', unit: '%', dp: 0, same: 5 },
]);
const BY_LABEL = new Map(MEASURES.map(m => [m.label, m]));
const fin = v => typeof v === 'number' && Number.isFinite(v);

/** The numbers to keep from one or more analyse() results: { sh: 4.2, lk: -1.3, ... }, or null. The level lines and the
 *  weight shift are printed without a side, so their sign comes from analyse()'s `sides` (left is plus). */
export function numbersOf(...results) {
  const m = {};
  for (const r of results) for (const [label, text] of r?.metrics || []) {
    const d = BY_LABEL.get(label), n = String(text).match(/\d+(?:\.\d+)?/); if (!d || !n) continue;
    if (d.sided && !r.sides?.[d.k]) continue; // no side known: a tilt could read as its own mirror, so it is not kept
    const minus = d.sided ? r.sides[d.k] === 'right' : d.words && new RegExp(`\\b${d.words[1]}\\b`).test(text);
    m[d.k] = (minus ? -1 : 1) * Number(n[0]) || 0;
  }
  return Object.keys(m).length ? m : null;
}

const dayOf = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const viewsOf = v => (v === 'both' ? ['front', 'side'] : ['front', 'side'].includes(v) ? [v] : []);
/** Posture results by day, oldest first: a retake replaces the same view's earlier one, and a front and a side photo of
 *  one day make one result. { day, at, views, m, noted }. Body-fat entries (no view) are not posture results. */
export function postureDays(scans = [], now = Date.now()) {
  const days = new Map();
  for (const s of [...(Array.isArray(scans) ? scans : [])].filter(x => fin(x?.at) && x.at <= now && viewsOf(x.view).length).sort((a, b) => a.at - b.at)) {
    const k = dayOf(s.at), vs = viewsOf(s.view), d = days.get(k) || { day: k, at: s.at, parts: [] };
    d.at = s.at; d.parts = [...d.parts.filter(p => !p.views.every(v => vs.includes(v))), { views: vs, m: s.m || null, noted: (s.findings || []).map(String) }];
    days.set(k, d);
  }
  return [...days.values()].map(d => {
    const m = {};
    for (const p of d.parts) for (const x of MEASURES) if (p.views.includes(x.view)) { delete m[x.k]; if (fin(p.m?.[x.k])) m[x.k] = p.m[x.k]; }
    return { day: d.day, at: d.at, views: ['front', 'side'].filter(v => d.parts.some(p => p.views.includes(v))), m, noted: [...new Set(d.parts.flatMap(p => p.noted))] };
  });
}
const share = (a, b) => a.views.some(v => b.views.includes(v));
/** The newest result and the earlier ones it can be put beside (the same view taken), newest first; null with fewer than two. */
export function choices(scans, now = Date.now()) {
  const ds = postureDays(scans, now), latest = ds[ds.length - 1]; if (!latest) return null;
  const earlier = ds.slice(0, -1).filter(d => share(d, latest)).reverse();
  return earlier.length ? { latest, earlier } : null;
}
const words = (d, v) => `${Math.abs(v).toFixed(d.dp)}${d.unit}${d.words && Math.abs(v) > 0 ? ` ${v > 0 ? d.words[0] : d.words[1]}` : ''}`;
/**
 * The newest result beside an earlier day (default: the one before it).
 * @returns {{ from, to, rows: [{ k, label, from, to, diff, same }], noted: null | { from, to } }} | null
 * `noted` is filled when there is no number to compare on both days: then the days' own notes are shown.
 */
export function compare(scans, day = null, now = Date.now()) {
  const c = choices(scans, now); if (!c) return null;
  const a = c.earlier.find(d => d.day === day) || c.earlier[0], b = c.latest;
  const rows = MEASURES.filter(d => fin(a.m[d.k]) && fin(b.m[d.k])).map(d => {
    const gap = Math.abs(b.m[d.k] - a.m[d.k]), same = gap < d.same;
    return { k: d.k, label: d.label, from: words(d, a.m[d.k]), to: words(d, b.m[d.k]), diff: same ? 'About the same' : `${gap.toFixed(d.dp)}${d.unit} difference`, same };
  });
  return { from: a, to: b, rows, noted: rows.length ? null : { from: a.noted, to: b.noted } };
}
