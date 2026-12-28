// Shared design tokens for the twin, the anatomy viewer and the new lab surfaces (QK's laboratory brief §3, 18 Dec 2026).
// Graphite backgrounds, restrained emerald, soft lime, warm natural anatomy colours. Scoped: these are applied only inside
// the twin page (its shadow root) and the anatomy sheet when viewerLarge is on, never to the rest of the app.
//
// Clash recorded (docs/twin/LAB-REPORT.md §3): QK picked "1 · Science · Helix Lab" (blue-grey, pale blue accent) in the
// design options of 16-17 Dec and has not yet given the go-ahead to restyle the app. The brief asks for graphite,
// emerald and lime. Both are dark and calm; they differ in accent hue. So the brief's colours stay on the twin and
// anatomy surfaces only, and the app keeps its current look until QK decides.
//
// Every text colour here is checked at WCAG AA (4.5:1) on every surface in tests/twin-lab.test.mjs.
export const LAB = Object.freeze({
  bg: '#101412', surface: '#171C1A', surface2: '#1F2523', line: '#2C3431',
  text: '#ECEFEA', text2: '#C0C8C2', muted: '#98A29B',
  emerald: '#4DBE93', lime: '#CFE38A', onAccent: '#08170F',
  good: '#8FD3AE', warn: '#E2C07F', bad: '#EBA09A',
});

// Tissue colours (§5): natural, not fluorescent. Used for legends and 2D drawings; the 3D renderer keeps its own
// materials (js/skeleton3d.js) and is not changed by this file.
export const TISSUE = Object.freeze({
  bone: { color: '#E9DFC9', name: 'Bone' },
  cartilage: { color: '#D9E2E4', name: 'Cartilage' },
  muscle: { color: '#9C3B34', name: 'Muscle' },
  tendon: { color: '#E6E1D6', name: 'Tendon' },
  ligament: { color: '#C9B48C', name: 'Ligament' },
  meniscus: { color: '#CFD6D2', name: 'Meniscus' },
  artery: { color: '#B8443C', name: 'Artery' },
  vein: { color: '#4A6FA5', name: 'Vein' },
  nerve: { color: '#E3C35A', name: 'Nerve' },
  fat: { color: '#E8CF8F', name: 'Fat' },
  brain: { color: '#D8B4A6', name: 'Brain tissue' },
  synovial: { color: '#9FB7C9', name: 'Joint fluid' },
});

/** CSS custom properties for a scope (a shadow root's :host, or a class). */
export function labCss(scope = ':host') {
  return `${scope}{--lab-bg:${LAB.bg};--lab-surface:${LAB.surface};--lab-surface2:${LAB.surface2};--lab-line:${LAB.line};--lab-text:${LAB.text};--lab-text2:${LAB.text2};--lab-muted:${LAB.muted};--lab-emerald:${LAB.emerald};--lab-lime:${LAB.lime};--lab-on:${LAB.onAccent};--lab-good:${LAB.good};--lab-warn:${LAB.warn};--lab-bad:${LAB.bad}}`;
}

/** WCAG relative-luminance contrast ratio between two #rrggbb colours. */
export function contrast(a, b) {
  const L = h => { const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  const [x, y] = [L(a), L(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05);
}
