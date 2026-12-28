// The app's colours for canvas drawings and SVG built in JS. Canvas can't read CSS custom properties, so this reads
// them from :root (css/styles.css) once and hands out plain colour strings. The fallbacks are the same values, for
// Node tests and for drawing before the stylesheet has loaded. Change a colour in styles.css, not here.
const FALLBACK = {
  ink: '#060708', night: '#0A0B0D', 'night-2': '#121417', surface: '#15171A', 'surface-2': '#1D2024', 'surface-3': '#262A2F',
  line: '#2B2F35', 'line-strong': '#4B5159', text: '#E9EAEC', 'text-2': '#B6BBC2', muted: '#8E949C',
  accent: '#CDB68A', 'on-accent': '#121009', z1: '#E2D4B4', z2: '#CDB68A', z3: '#9E8A66',
  good: '#8CC49F', warn: '#D9A05F', bad: '#E0837D', info: '#97AFD0',
  'accent-rgb': '205,182,138', 'z1-rgb': '226,212,180', 'z3-rgb': '158,138,102', 'good-rgb': '140,196,159', 'warn-rgb': '217,160,95',
  'bad-rgb': '224,131,125', 'info-rgb': '151,175,208', 'text-rgb': '233,234,236', 'ink-rgb': '6,7,8', 'surface-rgb': '21,23,26', 'hi-rgb': '255,255,255',
};
let cache = null;
function read() {
  if (cache) return cache;
  const out = { ...FALLBACK };
  try {
    const cs = getComputedStyle(document.documentElement);
    for (const k of Object.keys(FALLBACK)) { const v = cs.getPropertyValue('--' + k).trim(); if (v) out[k] = v; }
    if (cs.getPropertyValue('--accent').trim()) cache = out; // keep only once the stylesheet is in
  } catch { /* no document (Node tests) */ }
  return out;
}
/** The scan look, one blue for every camera scan: fine lines and small dots on points the camera really tracks (QK, 27 Dec 2026). */
export const SCAN = '70,205,255';
/** A theme colour by token name, e.g. col('accent'), col('text-2'). */
export const col = name => read()[name] ?? FALLBACK.text;
/** A theme colour with alpha, from its "-rgb" triplet: rgba('accent', .3). Names: accent z1 z3 good warn bad info text ink surface hi. */
export const rgba = (name, a) => `rgba(${read()[name + '-rgb'] ?? FALLBACK['text-rgb']},${a})`;
