// Articulated knee drawing (QK's laboratory brief §11, 18 Dec 2026). Replaces the two-line hinge in knee education with a
// side view in which the thigh bone rolls and glides back on the shin bone and the kneecap slides down its groove as the
// knee bends. Educational only: it is drawn from the bend angle the person chooses, never from their camera, and it never
// turns a bend into a healing percentage or a finding. Behind proto flag kneeModel (off) until a physiotherapist reviews it.
//
// Geometry is illustrative [J]: the roll-back (ROLL px per degree) and the kneecap's travel (PATELLA_TRAVEL) follow the
// qualitative pattern described in standard texts (femoral roll-back with flexion; patella tracking distally in the
// trochlear groove), not measured values. Colours: js/twin/tokens.js TISSUE.
import { TISSUE } from './tokens.js';

export const KNEE_MAX = 140;      // [J] range drawn, degrees of bend from straight
const ROLL = 0.09;                // [J] tibia shift forward relative to the femur, px per degree (femoral roll-back)
const PATELLA_TRAVEL = 0.62;      // [J] kneecap angle along the condyle per degree of bend
const C = [100, 150], R = 26;     // femoral condyle centre and radius in the 200 x 300 drawing; anterior is to the right

const rad = d => d * Math.PI / 180;
/** Tibia-frame point → drawing point for a bend of `deg` degrees. */
export function tibiaPoint([x, y], deg) {
  const t = rad(deg), dx = x + ROLL * deg - C[0], dy = y - C[1];
  return [C[0] + dx * Math.cos(t) - dy * Math.sin(t), C[1] + dx * Math.sin(t) + dy * Math.cos(t)];
}
/** Kneecap centre for a bend of `deg` degrees (on the front of the condyle, sliding down as the knee bends). */
export function patellaAt(deg) {
  const a = rad(-25 + PATELLA_TRAVEL * deg); // -25°: just above the front of the condyle when straight
  return [C[0] + (R + 8) * Math.cos(a), C[1] + (R + 8) * Math.sin(a), 90 + (-25 + PATELLA_TRAVEL * deg)];
}

/** The SVG for a knee bent `deg` degrees. side: 'L' | 'R' (named in the label only; a side view looks the same). */
export function kneeSvg(deg = 0, { side = '', title = true } = {}) {
  const d = Math.max(0, Math.min(KNEE_MAX, Math.round(+deg || 0)));
  const T = p => tibiaPoint(p, d).map(v => v.toFixed(1)).join(','), path = pts => pts.map(T).join(' ');
  const [px, py, pr] = patellaAt(d), tub = tibiaPoint([121, 204], d), pLow = [px + 4 * Math.cos(rad(pr)), py + 11 * Math.sin(rad(pr)) + 4];
  const col = k => TISSUE[k].color, sideWord = side === 'L' ? 'Left' : side === 'R' ? 'Right' : '';
  const label = `${sideWord ? sideWord + ' knee' : 'Knee'}, side view, bent ${d} degrees. The thigh bone rolls and glides back on the shin bone and the kneecap slides down its groove. Educational drawing, not your knee.`;
  return `<svg viewBox="-70 0 270 300" role="img" aria-label="${label}" data-knee="${d}" xmlns="http://www.w3.org/2000/svg">${title ? `<title>${label}</title>` : ''}
  <path d="M84 8 L116 8 L118 120 Q126 132 124 150 L76 150 Q74 132 82 120 Z" fill="${col('bone')}"/>
  <circle cx="${C[0]}" cy="${C[1]}" r="${R}" fill="${col('bone')}"/>
  <path d="M${C[0] - R + 2} ${C[1] + 6} A ${R - 2} ${R - 2} 0 0 0 ${C[0] + R - 2} ${C[1] + 6}" fill="none" stroke="${col('cartilage')}" stroke-width="3"/>
  <polygon points="${path([[72, 178], [128, 178], [126, 196], [118, 206], [116, 292], [86, 292], [84, 206], [74, 196]])}" fill="${col('bone')}"/>
  <polyline points="${path([[74, 177], [126, 177]])}" fill="none" stroke="${col('cartilage')}" stroke-width="3"/>
  <polygon points="${path([[75, 176], [90, 176], [75, 170]])}" fill="${col('meniscus')}" stroke="#7d8a84" stroke-width=".6"/>
  <polygon points="${path([[110, 176], [125, 176], [125, 170]])}" fill="${col('meniscus')}" stroke="#7d8a84" stroke-width=".6"/>
  <line x1="94" y1="146" x2="${T([110, 177]).split(',')[0]}" y2="${T([110, 177]).split(',')[1]}" stroke="${col('ligament')}" stroke-width="3.2" stroke-linecap="round"/>
  <line x1="106" y1="142" x2="${T([88, 180]).split(',')[0]}" y2="${T([88, 180]).split(',')[1]}" stroke="${col('ligament')}" stroke-width="3.2" stroke-linecap="round" opacity=".8"/>
  <path d="M118 40 Q${(px + 128) / 2} ${(py + 40) / 2 + 20} ${px.toFixed(1)} ${(py - 10).toFixed(1)}" fill="none" stroke="${col('tendon')}" stroke-width="5" stroke-linecap="round"/>
  <line x1="${pLow[0].toFixed(1)}" y1="${pLow[1].toFixed(1)}" x2="${tub[0].toFixed(1)}" y2="${tub[1].toFixed(1)}" stroke="${col('tendon')}" stroke-width="5" stroke-linecap="round"/>
  <ellipse cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" rx="7" ry="13" transform="rotate(${(pr - 90).toFixed(1)} ${px.toFixed(1)} ${py.toFixed(1)})" fill="${col('bone')}" stroke="${col('cartilage')}" stroke-width="1.5"/>
  </svg>`;
}

/** Legend entries (every colour in the drawing is named). */
export const KNEE_LEGEND = Object.freeze([
  ['bone', 'Thigh bone (femur), shin bone (tibia), kneecap (patella)'],
  ['cartilage', 'Joint cartilage'],
  ['meniscus', 'Menisci (cushions on the shin bone)'],
  ['ligament', 'Cruciate ligaments (front, ACL; back, PCL, fainter)'],
  ['tendon', 'Quadriceps and patellar tendons'],
].map(([k, words]) => ({ color: TISSUE[k].color, words })));

export const KNEE_NOTE = 'Educational drawing of a typical knee, moved by the slider, not by your camera. It does not show your knee, measure healing or replace your physio\'s assessment.';
